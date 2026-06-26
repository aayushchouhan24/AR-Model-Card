import jwt from 'jsonwebtoken';
import { AdminModel } from '../models/admin.model.js';
import { env } from '../config/env.js';

export async function seedAdmin(): Promise<void> {
  const existing = await AdminModel.findOne({ email: env.ADMIN_EMAIL });
  if (!existing) {
    await AdminModel.create({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
    console.log(`✅ Admin seeded: ${env.ADMIN_EMAIL}`);
  }
}

export async function loginAdmin(email: string, password: string): Promise<{ token: string; admin: { id: string; email: string } }> {
  const admin = await AdminModel.findOne({ email: email.toLowerCase() });
  if (!admin) {
    throw new Error('Invalid credentials');
  }

  const isMatch = await admin.comparePassword(password);
  if (!isMatch) {
    throw new Error('Invalid credentials');
  }

  const token = jwt.sign({ id: admin._id.toString() }, env.JWT_SECRET, { expiresIn: '7d' });

  return {
    token,
    admin: { id: admin._id.toString(), email: admin.email },
  };
}
