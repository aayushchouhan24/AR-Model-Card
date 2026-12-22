import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorMiddleware } from './middleware/error.middleware.js';
import authRoutes from './routes/auth.routes.js';
import experienceRoutes from './routes/experience.routes.js';
import adminRoutes from './routes/admin.routes.js';

const app = express();

/* ── Middleware ── */
app.set('trust proxy', 1); // Vercel / vite proxy: rate limits key on the real client IP
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
// Files go browser -> ImageKit directly, so API bodies are small JSON only.
app.use(express.json({ limit: '100kb', type: ['application/json', 'text/plain'] }));

/* ── Routes ── */
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', experienceRoutes);

/* ── Health check ── */
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'AR Studio API is running' });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, message: 'Not found' });
});

/* ── Error handler ── */
app.use(errorMiddleware);

export default app;
