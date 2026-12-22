import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodSchema } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wraps an async handler: resolves to { success, data }, thrown errors go to the error middleware. */
export const handle = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).then((data) => { if (!res.headersSent) res.json({ success: true, data: data ?? null }); }, next);
  };

/** Validates req.body with zod and replaces it with the parsed value. */
export const validate = (schema: ZodSchema): RequestHandler => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) {
    res.status(400).json({ success: false, message: 'Invalid input', errors: r.error.flatten().fieldErrors });
    return;
  }
  req.body = r.data;
  next();
};

/**
 * Fixed-window rate limit keyed by IP (+ optional key).
 * shortcut: memory per serverless instance, so the real limit is per warm instance; move to the shared Redis if abused.
 */
export function rateLimit(max: number, windowMs: number, name: string): RequestHandler {
  const hits = new Map<string, { n: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = `${name}:${req.ip}`;
    let h = hits.get(key);
    if (!h || h.reset <= now) {
      if (hits.size > 10_000) hits.clear();
      h = { n: 0, reset: now + windowMs };
      hits.set(key, h);
    }
    if (++h.n > max) {
      res.setHeader('Retry-After', Math.ceil((h.reset - now) / 1000));
      res.status(429).json({ success: false, message: 'Too many requests, try again shortly' });
      return;
    }
    next();
  };
}
