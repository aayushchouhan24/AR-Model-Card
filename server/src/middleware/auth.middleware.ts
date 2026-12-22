import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserModel, type IUser } from '../models/user.model.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: IUser;
  }
}

export const signToken = (id: string) => jwt.sign({ id }, env.JWT_SECRET, { expiresIn: '7d' });

/** Requires a valid Bearer JWT for an existing user; sets req.user. */
export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }
  try {
    const { id } = jwt.verify(header.slice(7), env.JWT_SECRET) as { id: string };
    const user = await UserModel.findById(id);
    if (!user || user.banned) throw new Error('gone');
    req.user = user;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}
