import type { NextFunction, Request, Response } from 'express';
import { buildBilingualError } from '../i18n/translations.ts';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Simple in-memory per-IP rate limiter for AI intake endpoints.
 * Automatically prunes expired buckets so memory stays bounded.
 */
export function createIpRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();
  const { windowMs, maxRequests } = options;

  function prune(now: number) {
    if (buckets.size < 200) return;
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }

  function middleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    prune(now);

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = buckets.get(ip);

    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000),
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        code: 'RATE_LIMITED',
        ...buildBilingualError('INTAKE_RATE_LIMITED', {
          seconds: retryAfterSeconds,
        }),
        retryAfterSeconds,
      });
      return;
    }

    existing.count += 1;
    next();
  }

  return {
    middleware,
    reset: () => buckets.clear(),
  };
}
