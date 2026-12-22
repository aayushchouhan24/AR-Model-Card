import { decode, encode } from '@msgpack/msgpack';
import mongoose, { Schema, type Types } from 'mongoose';
import { ExperienceModel } from '../models/experience.model.js';
import { UserModel } from '../models/user.model.js';
import { getStorage } from '../storage/index.js';

// Scan mode tracks at most this many targets at once; MindAR matching cost grows with every target.
export const SCAN_PACK_MAX = 10;
// The universal scanner (/scan) matches against this many of the newest published experiences.
// shortcut: one pack for everyone caps how many targets it can know; past this, split packs by owner or topic.
export const GLOBAL_PACK_MAX = 20;

// One document per platform-wide pack (only 'global' for now).
const PackModel = mongoose.models.Pack ?? mongoose.model('Pack', new Schema({
  key: { type: String, unique: true, required: true },
  url: { type: String, default: '' },
  fileId: { type: String, default: '' },
  experienceIds: [{ type: Schema.Types.ObjectId, ref: 'Experience' }],
}));

/**
 * A MindAR .mind file is msgpack {v, dataList: [one entry per target]}.
 * Concatenating dataLists gives one multi-target file with targets in input order.
 */
export function mergeMindFiles(files: Uint8Array[]): Uint8Array {
  const dataList: unknown[] = [];
  let v: unknown;
  for (const f of files) {
    const content = decode(f) as { v?: unknown; dataList?: unknown[] };
    if (!content?.dataList || !Array.isArray(content.dataList)) throw new Error('Not a .mind file');
    if (v !== undefined && content.v !== v) throw new Error('Mixed .mind versions; recompile the targets');
    v = content.v;
    dataList.push(...content.dataList);
  }
  return encode({ v, dataList });
}

type PackSource = { _id: Types.ObjectId; trackingFileUrl: string };

/**
 * Fetches and merges the targets' .mind files. Targets compiled by a different MindAR version than the
 * majority are left out (mixing versions makes the pack unreadable). Single target: its own file is the pack.
 */
async function buildPack(exps: PackSource[], folder: string): Promise<{ url: string; fileId: string; used: PackSource[] }> {
  if (!exps.length) return { url: '', fileId: '', used: [] };
  if (exps.length === 1) return { url: exps[0].trackingFileUrl, fileId: '', used: exps };
  const files = await Promise.all(exps.map(async (e) => {
    const r = await fetch(e.trackingFileUrl);
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    try { return { e, bytes, v: (decode(bytes) as { v?: unknown }).v }; } catch { return null; }
  }));
  const ok = files.filter((f): f is NonNullable<typeof f> => !!f);
  const votes = new Map<unknown, number>();
  ok.forEach((f) => votes.set(f.v, (votes.get(f.v) ?? 0) + 1));
  const v = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const same = ok.filter((f) => f.v === v);
  if (!same.length) return { url: '', fileId: '', used: [] };
  if (same.length === 1) return { url: same[0].e.trackingFileUrl, fileId: '', used: [same[0].e] };
  const merged = mergeMindFiles(same.map((f) => f.bytes));
  const { url, fileId } = await getStorage().upload(Buffer.from(merged), { folder, fileName: 'pack.mind', mimeType: 'application/octet-stream' });
  return { url, fileId, used: same.map((f) => f.e) };
}

/** Rebuilds the universal scanner's pack from the newest published experiences of owners in good standing. Never throws. */
export async function rebuildGlobalPack(): Promise<void> {
  try {
    const banned = await UserModel.find({ banned: true }).distinct('_id');
    const exps = await ExperienceModel.find({ published: true, owner: { $nin: banned } }).sort({ createdAt: -1 }).limit(GLOBAL_PACK_MAX);
    const old = await PackModel.findOne({ key: 'global' });
    const { url, fileId, used } = await buildPack(exps, 'scan/global');
    await PackModel.updateOne({ key: 'global' }, { url, fileId, experienceIds: used.map((e) => e._id) }, { upsert: true });
    if (old?.fileId && old.fileId !== fileId) await getStorage().delete(old.fileId).catch(() => {});
  } catch (err) {
    console.error('Global pack rebuild failed:', err instanceof Error ? err.message : err);
  }
}

/** The universal pack: target i of the .mind is experiences[i]. */
export async function globalPack(): Promise<{ url: string; experienceIds: Types.ObjectId[] }> {
  let pack = await PackModel.findOne({ key: 'global' });
  if (!pack) {
    await rebuildGlobalPack();
    pack = await PackModel.findOne({ key: 'global' });
  }
  return { url: pack?.url ?? '', experienceIds: pack?.experienceIds ?? [] };
}

/**
 * Rebuilds the owner's combined .mind from their newest published experiences.
 * Called after anything that changes which targets are published. Never throws: scan mode is optional.
 * shortcut: two rebuilds racing can orphan one pack file in ImageKit; fine at this scale, add a lock if it shows up.
 */
export async function rebuildScanPack(ownerId: Types.ObjectId): Promise<void> {
  try {
    const user = await UserModel.findById(ownerId);
    if (!user) return;
    const exps = await ExperienceModel.find({ owner: ownerId, published: true }).sort({ createdAt: -1 }).limit(SCAN_PACK_MAX);
    const old = user.scanPack?.fileId;
    const { url, fileId, used } = await buildPack(exps, `u/${ownerId}/scan`);
    user.scanPack = { url, fileId, experienceIds: used.map((e) => e._id) };
    await user.save();
    if (old && old !== fileId) await getStorage().delete(old).catch(() => {});
  } catch (err) {
    console.error('Scan pack rebuild failed:', err instanceof Error ? err.message : err);
  }
  await rebuildGlobalPack(); // whatever changed an owner's pack can change the universal one
}
