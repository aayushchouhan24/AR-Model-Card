import express, { Router } from 'express';
import { z } from 'zod';
import { handle, HttpError, rateLimit, validate } from '../lib/http.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { getStorage } from '../storage/index.js';
import * as svc from '../services/experience.service.js';
import { checkFileSize, hasAllowedExtension, limitsOf } from '../../../shared/plans.js';

const router = Router();

/* ── Schemas ── */
const fileId = z.string().trim().min(1).max(100).regex(/^[\w-]+$/);
const transform = {
  scale: z.number().min(0.01).max(20),
  rotationX: z.number().min(-360).max(360),
  rotationY: z.number().min(-360).max(360),
  rotationZ: z.number().min(-360).max(360),
  positionX: z.number().min(-10).max(10),
  positionY: z.number().min(-10).max(10),
  positionZ: z.number().min(-10).max(10),
};
const base = z.object({
  name: z.string().trim().min(1).max(80),
  ...transform,
  defaultAnimation: z.string().max(120),
  loopAnimation: z.boolean(),
  published: z.boolean(),
});
const createSchema = base.partial().extend({
  name: base.shape.name,
  files: z.object({ target: fileId, tracking: fileId, model: fileId, thumbnail: fileId.optional() }),
});
const updateSchema = base.partial().extend({
  files: z.object({ target: fileId, tracking: fileId, model: fileId, thumbnail: fileId }).partial()
    .refine((f) => !f.target === !f.tracking, 'A new target image needs its new .mind tracking file')
    .optional(),
});
const signSchema = z.object({ kind: z.enum(['target', 'tracking', 'model', 'thumbnail']), size: z.number().int().positive() });
const eventSchema = z.object({ type: z.enum(['view', 'detect']), ms: z.number().min(0).max(30 * 60_000).default(0) });

const id = (p: unknown) => String(p);

/* ── Public (viewer, share page, landing) ── */
router.get('/public/showcase', handle(() => svc.showcase()));
// Each open is charged to the owner's monthly scans; the per-IP limit stops one visitor draining that quota.
const openLimiter = rateLimit(20, 60_000, 'open');
router.get('/public/experiences/:slug', openLimiter, handle((req) => svc.openPublished(id(req.params.slug))));
router.get('/public/scan', openLimiter, handle(() => svc.globalScanPack()));
router.get('/public/scan/:ownerId', openLimiter, handle((req) => svc.scanPack(id(req.params.ownerId))));
router.post('/public/experiences/:slug/events', rateLimit(120, 60_000, 'events'), validate(eventSchema),
  handle((req) => svc.recordEvent(id(req.params.slug), req.body.type, req.body.ms)));

/* ── Signed-in ── */
router.use(['/me', '/uploads'], authMiddleware);

// Short-lived ImageKit auth so the browser uploads straight to ImageKit (bypasses the 4.5 MB function body limit).
router.post('/uploads/sign', rateLimit(60, 60_000, 'sign'), validate(signSchema), handle(async (req) => {
  const tooBig = checkFileSize(limitsOf(req.user!), req.body.kind, req.body.size);
  if (tooBig) throw new HttpError(413, tooBig);
  const sig = getStorage().signClientUpload(svc.uploadFolder(req.user!._id.toString(), req.body.kind));
  if (!sig) throw new HttpError(503, 'Uploads are not configured (IMAGEKIT_PUBLIC_KEY missing)');
  return sig;
}));

// Fallback when IMAGEKIT_PUBLIC_KEY is unset: the file passes through this function (Vercel caps a body at 4.5 MB).
const kindSchema = z.enum(['target', 'tracking', 'model', 'thumbnail']);
router.post('/uploads/proxy/:kind', rateLimit(30, 60_000, 'proxy'), express.raw({ type: () => true, limit: '4400kb' }), handle(async (req) => {
  const kind = kindSchema.parse(req.params.kind);
  const body = req.body as Buffer;
  const tooBig = checkFileSize(limitsOf(req.user!), kind, Buffer.isBuffer(body) ? body.length : 0);
  if (tooBig) throw new HttpError(413, tooBig);
  const fileName = String(req.query.name || kind).replace(/[^\w.-]/g, '_').slice(0, 80);
  if (!hasAllowedExtension(kind, fileName)) throw new HttpError(400, `Wrong file type for ${kind}`);
  const { fileId } = await getStorage().upload(body, { folder: svc.uploadFolder(req.user!._id.toString(), kind), fileName });
  return { fileId };
}));

router.get('/me/stats', handle((req) => svc.stats(req.user!)));
router.get('/me/experiences', handle((req) => svc.listOwned(req.user!)));
router.post('/me/experiences', validate(createSchema), handle(async (req, res) => {
  res.status(201);
  return svc.create(req.user!, req.body);
}));
router.get('/me/experiences/:id', handle((req) => svc.findManaged(req.user!, id(req.params.id))));
router.patch('/me/experiences/:id', validate(updateSchema), handle((req) => svc.update(req.user!, id(req.params.id), req.body)));
router.delete('/me/experiences/:id', handle((req) => svc.remove(req.user!, id(req.params.id))));
router.get('/me/experiences/:id/analytics', handle((req) => svc.analytics(req.user!, id(req.params.id))));

export default router;
