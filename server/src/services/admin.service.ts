import { Types } from 'mongoose';
import { UserModel, type IUser } from '../models/user.model.js';
import { ExperienceModel } from '../models/experience.model.js';
import { HttpError } from '../lib/http.js';
import { limitsOf, planOf } from '../../../shared/plans.js';
import type { AdminUser, AdminUserPatch } from '../../../shared/types/index.js';
import { monthUsage } from './usage.service.js';
import * as experiences from './experience.service.js';
import { rebuildGlobalPack } from './scan-pack.service.js';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toAdminUser(u: IUser, count: number): AdminUser {
  const o = u.limits ?? {};
  return {
    id: u._id.toString(), email: u.email, name: u.name, role: u.role, plan: planOf(u), banned: !!u.banned,
    overrides: { experiences: o.experiences ?? undefined, scansPerMonth: o.scansPerMonth ?? undefined, bandwidthPerMonth: o.bandwidthPerMonth ?? undefined },
    limits: limitsOf(u), usage: { experiences: count, ...monthUsage(u) }, createdAt: (u as unknown as { createdAt: Date }).createdAt?.toISOString() ?? '',
  };
}

async function withCounts(users: IUser[]) {
  const counts = await ExperienceModel.aggregate<{ _id: Types.ObjectId; n: number }>([
    { $match: { owner: { $in: users.map((u) => u._id) } } }, { $group: { _id: '$owner', n: { $sum: 1 } } },
  ]);
  const by = new Map(counts.map((c) => [c._id.toString(), c.n]));
  return users.map((u) => toAdminUser(u, by.get(u._id.toString()) ?? 0));
}

export async function listUsers(q = '') {
  const filter = q.trim() ? { $or: [{ email: new RegExp(escape(q.trim()), 'i') }, { name: new RegExp(escape(q.trim()), 'i') }] } : {};
  return withCounts(await UserModel.find(filter).sort({ createdAt: -1 }).limit(200));
}

async function find(id: string) {
  const u = Types.ObjectId.isValid(id) ? await UserModel.findById(id) : null;
  if (!u) throw new HttpError(404, 'User not found');
  return u;
}

export async function updateUser(admin: IUser, id: string, patch: AdminUserPatch): Promise<AdminUser> {
  const u = await find(id);
  const self = u._id.equals(admin._id);
  if (self && (patch.role === 'user' || patch.banned)) throw new HttpError(400, 'You cannot demote or ban your own account');
  if (patch.name !== undefined) u.name = patch.name;
  if (patch.role) u.role = patch.role;
  if (patch.plan) u.plan = patch.plan;
  if (patch.banned !== undefined) u.banned = patch.banned;
  for (const [k, v] of Object.entries(patch.limits ?? {})) u.set(`limits.${k}`, v === null ? undefined : v);
  if (patch.resetUsage) u.usage = { month: '', scans: 0, bytes: 0 };
  await u.save();
  if (patch.banned !== undefined) await rebuildGlobalPack(); // a ban takes their targets out of /scan
  const [row] = await withCounts([u]);
  return row;
}

/** Deletes a user with all of their experiences and files. */
export async function deleteUser(admin: IUser, id: string): Promise<void> {
  const u = await find(id);
  if (u._id.equals(admin._id)) throw new HttpError(400, 'You cannot delete your own account');
  for (const e of await ExperienceModel.find({ owner: u._id }, { _id: 1 })) await experiences.remove(admin, e._id.toString());
  await u.deleteOne();
}

export async function userExperiences(id: string) {
  const u = await find(id);
  return ExperienceModel.find({ owner: u._id }).sort({ createdAt: -1 });
}
