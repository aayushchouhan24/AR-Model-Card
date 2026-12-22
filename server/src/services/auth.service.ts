import { UserModel, type IUser } from '../models/user.model.js';
import { ExperienceModel } from '../models/experience.model.js';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';
import { signToken } from '../middleware/auth.middleware.js';
import { limitsOf, planOf } from '../../../shared/plans.js';
import { monthUsage } from './usage.service.js';
import type { AuthResponse, MeResponse, User } from '../../../shared/types/index.js';

export const toUser = (u: IUser): User => ({ id: u._id.toString(), email: u.email, name: u.name, role: u.role, plan: planOf(u) });

/** Ensures the env admin exists with role admin, and gives pre-multi-tenant experiences to it. Idempotent. */
export async function seedAdmin(): Promise<void> {
  let admin = await UserModel.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
  if (!admin) {
    admin = await UserModel.create({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD, name: 'Admin', role: 'admin' });
    console.log('✅ Admin user seeded');
  } else if (admin.role !== 'admin') {
    admin.role = 'admin';
    await admin.save();
  }
  const { modifiedCount } = await ExperienceModel.updateMany({ owner: { $exists: false } }, { $set: { owner: admin._id } });
  if (modifiedCount) console.log(`✅ Assigned ${modifiedCount} legacy experience(s) to the admin`);
}

export async function signup(email: string, password: string, name: string): Promise<AuthResponse> {
  if (await UserModel.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');
  const user = await UserModel.create({ email, password, name });
  return { token: signToken(user._id.toString()), user: toUser(user) };
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const user = await UserModel.findOne({ email: email.toLowerCase() });
  if (!user || !(await user.comparePassword(password))) throw new HttpError(401, 'Invalid email or password');
  if (user.banned) throw new HttpError(403, 'This account is suspended');
  return { token: signToken(user._id.toString()), user: toUser(user) };
}

export async function me(user: IUser): Promise<MeResponse> {
  const experiences = await ExperienceModel.countDocuments({ owner: user._id });
  return { user: toUser(user), limits: limitsOf(user), usage: { experiences, ...monthUsage(user) } };
}
