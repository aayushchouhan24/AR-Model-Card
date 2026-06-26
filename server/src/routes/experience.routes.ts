import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { experienceUpload } from '../middleware/upload.middleware.js';
import * as ctrl from '../controllers/experience.controller.js';

const router = Router();

/* ── Public routes (for AR viewer) ── */
router.get('/experiences', ctrl.getPublishedExperiences);
router.get('/experiences/:slug', ctrl.getExperienceBySlug);
router.post('/experiences/:id/stats', ctrl.recordDetection);

/* ── Admin routes (JWT protected) ── */
router.get('/admin/experiences', authMiddleware, ctrl.getAllExperiences);
router.get('/admin/experiences/:id', authMiddleware, ctrl.getExperienceById);
router.post('/admin/experiences', authMiddleware, experienceUpload, ctrl.createExperience);
router.put('/admin/experiences/:id', authMiddleware, experienceUpload, ctrl.updateExperience);
router.delete('/admin/experiences/:id', authMiddleware, ctrl.deleteExperience);
router.get('/admin/stats', authMiddleware, ctrl.getStats);

export default router;
