import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../lib/http.js';

export function errorMiddleware(err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ success: false, message: err.message });
    return;
  }
  if (err.type === 'entity.too.large' || err.type === 'entity.parse.failed') {
    res.status(400).json({ success: false, message: 'Invalid request body' });
    return;
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    res.status(400).json({ success: false, message: err.message });
    return;
  }

  console.error('Error:', err.message);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
}
