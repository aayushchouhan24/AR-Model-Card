import mongoose, { Schema, type Document, type Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import type { LimitOverrides, PlanName, Role } from '../../../shared/plans.js';

export interface IUser extends Document {
  _id: Types.ObjectId;
  email: string;
  password: string;
  name: string;
  role: Role;
  plan: PlanName;
  /** Banned users cannot sign in and their experiences are not served. */
  banned: boolean;
  limits: LimitOverrides;
  /** Viewer usage this calendar month; reset lazily when the month changes. */
  usage: { month: string; scans: number; bytes: number };
  /** Combined .mind of this user's published experiences, for multi-target scan mode. */
  scanPack: { url: string; fileId: string; experienceIds: Types.ObjectId[] };
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 8 },
    name: { type: String, default: '', trim: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    plan: { type: String, enum: ['free', 'pro', 'unlimited'], default: 'free' },
    banned: { type: Boolean, default: false },
    limits: {
      experiences: { type: Number, min: 0 },
      scansPerMonth: { type: Number, min: 0 },
      bandwidthPerMonth: { type: Number, min: 0 },
    },
    usage: {
      month: { type: String, default: '' },
      scans: { type: Number, default: 0 },
      bytes: { type: Number, default: 0 },
    },
    scanPack: {
      url: { type: String, default: '' },
      fileId: { type: String, default: '' },
      experienceIds: [{ type: Schema.Types.ObjectId, ref: 'Experience' }],
    },
  },
  { timestamps: true },
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.password);
};

export const UserModel = mongoose.model<IUser>('User', userSchema);
