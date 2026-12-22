import { Types } from 'mongoose';
import { DailyStatModel, ExperienceModel, type IExperience } from '../models/experience.model.js';
import { UserModel, type IUser } from '../models/user.model.js';
import { getStorage } from '../storage/index.js';
import { HttpError } from '../lib/http.js';
import { globalPack, rebuildScanPack } from './scan-pack.service.js';
import { checkFileSize, hasAllowedExtension, limitsOf, type FileKind } from '../../../shared/plans.js';
import { chargeOpen } from './usage.service.js';
import type { ExperienceAnalytics, ExperiencePayload, ScanPack, UploadedFiles } from '../../../shared/types/index.js';

/** ImageKit folder a user's uploads of one kind must live in. */
export const uploadFolder = (userId: string, kind: FileKind) => `u/${userId}/${kind}`;

const FIELD: Record<FileKind, { url: keyof IExperience; id: keyof IExperience }> = {
  target: { url: 'targetImageUrl', id: 'targetImageFileId' },
  tracking: { url: 'trackingFileUrl', id: 'trackingFileFileId' },
  model: { url: 'modelFileUrl', id: 'modelFileFileId' },
  thumbnail: { url: 'thumbnailUrl', id: 'thumbnailFileId' },
};

/**
 * Checks that each uploaded fileId exists in ImageKit inside this user's folder for that kind and fits the plan.
 * Returns verified URLs. On any failure, deletes the files the client just uploaded (they are useless now).
 */
async function verifyFiles(user: IUser, files: UploadedFiles) {
  const storage = getStorage();
  const limits = limitsOf(user);
  const entries = Object.entries(files).filter(([, id]) => id) as [FileKind, string][];
  const out: Partial<Record<FileKind, { url: string; fileId: string; size: number }>> = {};
  try {
    await Promise.all(entries.map(async ([kind, fileId]) => {
      const d = await storage.details(fileId);
      if (!d || !d.filePath.startsWith(`/ar-studio/${uploadFolder(user._id.toString(), kind)}/`)) throw new HttpError(400, `Unknown ${kind} upload`);
      if (!hasAllowedExtension(kind, d.filePath)) throw new HttpError(400, `Wrong file type for ${kind}`);
      const tooBig = checkFileSize(limits, kind, d.size);
      if (tooBig) throw new HttpError(413, tooBig);
      out[kind] = { url: d.url, fileId: d.fileId, size: d.size };
    }));
  } catch (err) {
    // only delete files that really are this user's; a foreign fileId must never be deleted
    await Promise.allSettled(Object.values(out).map((f) => storage.delete(f!.fileId)));
    throw err;
  }
  return out;
}

/** Loads an experience the user may manage (owner, or admin). */
export async function findManaged(user: IUser, id: string): Promise<IExperience> {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(404, 'Experience not found');
  const exp = await ExperienceModel.findById(id);
  if (!exp || (user.role !== 'admin' && !exp.owner?.equals(user._id))) throw new HttpError(404, 'Experience not found');
  return exp;
}

export function listOwned(user: IUser) {
  return ExperienceModel.find({ owner: user._id }).sort({ createdAt: -1 });
}

export async function create(user: IUser, input: ExperiencePayload): Promise<IExperience> {
  const count = await ExperienceModel.countDocuments({ owner: user._id });
  const max = limitsOf(user).experiences;
  if (count >= max) throw new HttpError(403, `Your plan allows ${max} experience${max === 1 ? '' : 's'}. Delete one to create another.`);
  const files = await verifyFiles(user, input.files ?? {});
  const { files: _f, ...fields } = input;
  const doc: Record<string, unknown> = { ...fields, owner: user._id, fit: 'auto' };
  const sizes = { target: 0, tracking: 0, model: 0 };
  for (const [kind, f] of Object.entries(files) as [FileKind, { url: string; fileId: string; size: number }][]) {
    doc[FIELD[kind].url] = f.url;
    doc[FIELD[kind].id] = f.fileId;
    if (kind in sizes) sizes[kind as keyof typeof sizes] = f.size;
  }
  doc.sizes = sizes;
  let exp: IExperience;
  try {
    exp = await ExperienceModel.create(doc);
  } catch (err) {
    await Promise.allSettled(Object.values(files).map((f) => getStorage().delete(f!.fileId)));
    throw err;
  }
  if (exp.published) await rebuildScanPack(user._id);
  return exp;
}

export async function update(user: IUser, id: string, input: ExperiencePayload): Promise<IExperience> {
  const exp = await findManaged(user, id);
  const files = await verifyFiles(user, input.files ?? {});
  const replaced: string[] = [];
  for (const [kind, f] of Object.entries(files) as [FileKind, { url: string; fileId: string; size: number }][]) {
    const oldId = exp.get(FIELD[kind].id) as string;
    if (oldId) replaced.push(oldId);
    exp.set(FIELD[kind].url, f.url);
    exp.set(FIELD[kind].id, f.fileId);
    if (kind !== 'thumbnail') exp.set(`sizes.${kind}`, f.size);
  }
  const { files: _f, ...fields } = input;
  const wasPublished = exp.published;
  exp.set(fields);
  await exp.save();
  await Promise.allSettled(replaced.map((fid) => getStorage().delete(fid)));
  if (wasPublished !== exp.published || (exp.published && files.tracking)) await rebuildScanPack(exp.owner);
  return exp;
}

export async function remove(user: IUser, id: string): Promise<void> {
  const exp = await findManaged(user, id);
  const fileIds = [exp.targetImageFileId, exp.trackingFileFileId, exp.modelFileFileId, exp.thumbnailFileId].filter(Boolean);
  await exp.deleteOne();
  await DailyStatModel.deleteMany({ experience: exp._id });
  await Promise.allSettled(fileIds.map((fid) => getStorage().delete(fid)));
  if (exp.published) await rebuildScanPack(exp.owner);
}

/* ── Public ── */

const openBytes = (e: IExperience) => (e.sizes?.target ?? 0) + (e.sizes?.tracking ?? 0) + (e.sizes?.model ?? 0);

/** A published experience for the viewer; charges the open to its owner's monthly limits first. */
export async function openPublished(slug: string) {
  const exp = await ExperienceModel.findOne({ slug, published: true });
  if (!exp) throw new HttpError(404, 'Experience not found');
  await chargeOpen(exp.owner, openBytes(exp));
  return exp;
}

/** Published experiences of admin accounts: the landing-page showcase. */
export async function showcase() {
  const admins = await UserModel.find({ role: 'admin' }, { _id: 1 });
  return ExperienceModel.find({ owner: { $in: admins.map((a) => a._id) }, published: true }).sort({ createdAt: -1 }).limit(24);
}

export async function scanPack(ownerId: string): Promise<ScanPack> {
  if (!Types.ObjectId.isValid(ownerId)) throw new HttpError(404, 'Not found');
  const user = await UserModel.findById(ownerId);
  if (!user) throw new HttpError(404, 'Not found');
  const ids = user.scanPack?.experienceIds ?? [];
  if (user.banned) throw new HttpError(404, 'Not found');
  return packOf(user.scanPack?.url || null, ids);
}

/**
 * Pack entries carry no model URL: the viewer opens an experience (GET /public/experiences/:slug) when its
 * target is first detected, which is when the owner is charged a scan and the model's bytes.
 */
async function packOf(packUrl: string | null, ids: Types.ObjectId[]): Promise<ScanPack> {
  const exps = await ExperienceModel.find({ _id: { $in: ids }, published: true });
  const byId = new Map(exps.map((e) => [e._id.toString(), e]));
  return {
    packUrl,
    experiences: ids.map((i) => {
      const e = byId.get(i.toString())?.toJSON();
      return e ? { ...e, modelFileUrl: '' } : null;
    }) as ScanPack['experiences'],
  };
}

/** The universal scanner: newest published experiences from every owner in good standing. */
export async function globalScanPack(): Promise<ScanPack> {
  const { url, experienceIds } = await globalPack();
  return packOf(url || null, experienceIds);
}

const today = () => new Date().toISOString().slice(0, 10);

/** Records a viewer event. `detect` carries how long the target stayed tracked. */
export async function recordEvent(slug: string, type: 'view' | 'detect', ms = 0): Promise<void> {
  const inc = type === 'view' ? { viewCount: 1 } : { detectionCount: 1, totalDetectionTime: ms };
  const exp = await ExperienceModel.findOneAndUpdate({ slug, published: true }, { $inc: inc }, { projection: { _id: 1 } });
  if (!exp) throw new HttpError(404, 'Experience not found');
  const dinc = type === 'view' ? { views: 1 } : { detections: 1, trackedMs: ms };
  await DailyStatModel.updateOne({ experience: exp._id, day: today() }, { $inc: dinc }, { upsert: true });
}

export async function analytics(user: IUser, id: string, days = 14): Promise<ExperienceAnalytics> {
  const exp = await findManaged(user, id);
  const from = new Date(Date.now() - (days - 1) * 86400_000).toISOString().slice(0, 10);
  const rows = await DailyStatModel.find({ experience: exp._id, day: { $gte: from } }).lean();
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const daily = Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.now() - (days - 1 - i) * 86400_000).toISOString().slice(0, 10);
    const r = byDay.get(day);
    return { day, views: r?.views ?? 0, detections: r?.detections ?? 0, trackedMs: r?.trackedMs ?? 0 };
  });
  return {
    views: exp.viewCount,
    detections: exp.detectionCount,
    avgTrackedMs: exp.detectionCount ? exp.totalDetectionTime / exp.detectionCount : 0,
    daily,
  };
}

export async function stats(user: IUser) {
  const [s] = await ExperienceModel.aggregate([
    { $match: { owner: user._id } },
    { $group: { _id: null, experiences: { $sum: 1 }, views: { $sum: { $ifNull: ['$viewCount', 0] } }, detections: { $sum: '$detectionCount' }, time: { $sum: '$totalDetectionTime' } } },
  ]);
  return {
    totalExperiences: s?.experiences ?? 0,
    totalViews: s?.views ?? 0,
    totalDetections: s?.detections ?? 0,
    avgDetectionTime: s?.detections ? s.time / s.detections : 0,
  };
}
