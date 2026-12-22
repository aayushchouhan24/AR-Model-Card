import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorMiddleware } from './middleware/error.middleware.js';
import authRoutes from './routes/auth.routes.js';
import experienceRoutes from './routes/experience.routes.js';

const app = express();

/* ── Middleware ── */
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

/* ── Routes ── */
app.use('/api/auth', authRoutes);
app.use('/api', experienceRoutes);

/* ── Health check ── */
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'AR Studio API is running' });
});

/* ── Error handler ── */
app.use(errorMiddleware);

export default app;
