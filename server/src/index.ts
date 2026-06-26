import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { seedAdmin } from './services/auth.service.js';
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

/* ── Start ── */
async function start() {
  await connectDB();
  await seedAdmin();

  app.listen(env.PORT, () => {
    console.log(`🚀 AR Studio API running on http://localhost:${env.PORT}`);
    console.log(`   Environment: ${env.NODE_ENV}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

/* ── Graceful shutdown ── */
async function shutdown() {
  console.log('\nShutting down...');
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
