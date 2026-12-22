import type { Types } from 'mongoose';
import { UserModel, type IUser } from '../models/user.model.js';
import { HttpError } from '../lib/http.js';
import { currentMonth, limitsOf } from '../../../shared/plans.js';
import type { Usage } from '../../../shared/types/index.js';

// Experiences made before sizes were stored: assume a typical open.
const LEGACY_OPEN_BYTES = 2 * 1024 * 1024;

/** This month's counters; a stale month reads as zero. */
export function monthUsage(user: Pick<IUser, 'usage'>): Omit<Usage, 'experiences'> {
  const month = currentMonth();
  const u = user.usage;
  return u?.month === month ? { month, scans: u.scans, bytes: u.bytes } : { month, scans: 0, bytes: 0 };
}

/**
 * Charges one viewer open to the owner, or refuses it when the owner is banned or over their monthly limits.
 * Called before the viewer gets any file URLs, so a refused open downloads nothing.
 * shortcut: check-then-increment is not atomic, so bursts can overshoot a limit by a few opens; fine for quotas this size.
 */
export async function chargeOpen(ownerId: Types.ObjectId | undefined, bytes: number): Promise<void> {
  const owner = ownerId && (await UserModel.findById(ownerId));
  if (!owner || owner.banned) throw new HttpError(404, 'Experience not found');
  const limits = limitsOf(owner);
  const used = monthUsage(owner);
  if (used.scans >= limits.scansPerMonth || used.bytes >= limits.bandwidthPerMonth) {
    throw new HttpError(429, 'This experience has reached its monthly scan limit. Ask its owner to upgrade, or try next month.');
  }
  const charge = bytes > 0 ? bytes : LEGACY_OPEN_BYTES;
  const month = used.month;
  // new month: start the counters over
  await UserModel.updateOne({ _id: owner._id, 'usage.month': { $ne: month } }, { $set: { usage: { month, scans: 0, bytes: 0 } } });
  await UserModel.updateOne({ _id: owner._id }, { $inc: { 'usage.scans': 1, 'usage.bytes': charge } });
}
