import { Router } from 'express';
import { z } from 'zod';
import { handle, rateLimit, validate } from '../lib/http.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import * as auth from '../services/auth.service.js';

const router = Router();
const limiter = rateLimit(10, 60_000, 'auth');

const email = z.string().trim().toLowerCase().email().max(254);
const signupSchema = z.object({ email, password: z.string().min(8, 'At least 8 characters').max(128), name: z.string().trim().max(80).default('') });
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

router.post('/signup', limiter, validate(signupSchema), handle((req) => auth.signup(req.body.email, req.body.password, req.body.name)));
router.post('/login', limiter, validate(loginSchema), handle((req) => auth.login(req.body.email, req.body.password)));
router.get('/me', authMiddleware, handle((req) => auth.me(req.user!)));

export default router;
