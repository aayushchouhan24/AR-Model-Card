import { decode, encode } from '@msgpack/msgpack';
import type { Types } from 'mongoose';
import { ExperienceModel } from '../models/experience.model.js';
import { UserModel } from '../models/user.model.js';
import { getStorage } from '../storage/index.js';

// Scan mode tracks at most this many targets at once; MindAR matching cost grows with every target.
export const SCAN_PACK_MAX = 10;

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

/**
 * Rebuilds the owner's combined .mind from their newest published experiences.
 * Called after anything that changes which targets are published. Never throws: scan mode is optional.
 * shortcut: two rebuilds racing can orphan one pack file in ImageKit; fine at this scale, add a lock if it shows up.
 */
export async function rebuildScanPack(ownerId: Types.ObjectId): Promise<void> {
  try {
    const user = await UserModel.findById(ownerId);
    if (!user) return;
    const storage = getStorage();
    const exps = await ExperienceModel.find({ owner: ownerId, published: true }).sort({ createdAt: -1 }).limit(SCAN_PACK_MAX);
    const old = user.scanPack?.fileId;

    let url = '';
    let fileId = '';
    if (exps.length === 1) {
      url = exps[0].trackingFileUrl; // single target: its own .mind already is the pack
    } else if (exps.length > 1) {
      const files = await Promise.all(exps.map(async (e) => {
        const r = await fetch(e.trackingFileUrl);
        if (!r.ok) throw new Error(`fetch .mind ${r.status}`);
        return new Uint8Array(await r.arrayBuffer());
      }));
      const merged = mergeMindFiles(files);
      ({ url, fileId } = await storage.upload(Buffer.from(merged), { folder: `u/${ownerId}/scan`, fileName: 'pack.mind', mimeType: 'application/octet-stream' }));
    }

    user.scanPack = { url, fileId, experienceIds: exps.map((e) => e._id) };
    await user.save();
    if (old && old !== fileId) await storage.delete(old).catch(() => {});
  } catch (err) {
    console.error('Scan pack rebuild failed:', err instanceof Error ? err.message : err);
  }
}
