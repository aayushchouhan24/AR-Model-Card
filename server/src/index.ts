import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedAdmin } from './services/auth.service.js';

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
