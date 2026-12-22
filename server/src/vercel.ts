// Vercel serverless entry: reuse one Mongo connection per warm instance.
import type { IncomingMessage, ServerResponse } from 'node:http';
import app from './app.js';
import { connectDB } from './config/db.js';
import { seedAdmin } from './services/auth.service.js';

let ready: Promise<void> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  ready ??= connectDB().then(seedAdmin).catch((err) => { ready = null; throw err; });
  await ready;
  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
