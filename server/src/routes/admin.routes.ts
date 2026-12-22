import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { handle, validate } from '../lib/http.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import * as admin from '../services/admin.service.js';

const router = Router();
router.use(authMiddleware, (req: Request, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'admin') { res.status(403).json({ success: false, message: 'Admins only' }); return; }
  next();
});

const limit = z.number().int().min(0).max(1e12).nullable();
const patchSchema = z.object({
  name: z.string().trim().max(80),
  role: z.enum(['user', 'admin']),
  plan: z.enum(['free', 'pro', 'unlimited']),
  banned: z.boolean(),
  limits: z.object({ experiences: limit, scansPerMonth: limit, bandwidthPerMonth: limit }).partial(),
  resetUsage: z.boolean(),
}).partial();

router.get('/users', handle((req) => admin.listUsers(String(req.query.q ?? ''))));
router.patch('/users/:id', validate(patchSchema), handle((req) => admin.updateUser(req.user!, String(req.params.id), req.body)));
router.delete('/users/:id', handle((req) => admin.deleteUser(req.user!, String(req.params.id))));
router.get('/users/:id/experiences', handle((req) => admin.userExperiences(String(req.params.id))));

export default router;
