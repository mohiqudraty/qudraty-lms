import { AppError } from './errors';

interface RateLimitBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateLimitBucket>();

/**
 * In-memory sliding-window rate limiter for auth and sensitive endpoints.
 * Throws AppError('RATE_LIMITED', ..., 429) when limit is exceeded.
 * For multi-instance horizontal production deployments, back this with Redis INCR/EXPIRE.
 */
export function enforceRateLimit(input: {
  key: string;
  maxRequests: number;
  windowMs: number;
  now?: number;
}): { remaining: number; resetAtMs: number } {
  const now = input.now ?? Date.now();
  const cutoff = now - input.windowMs;

  if (buckets.size > 5000) {
    buckets.clear();
  }

  const bucket = buckets.get(input.key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= input.maxRequests) {
    throw new AppError(
      'RATE_LIMITED',
      'Too many requests. Please wait before trying again.',
      429,
    );
  }

  bucket.timestamps.push(now);
  buckets.set(input.key, bucket);

  return {
    remaining: Math.max(0, input.maxRequests - bucket.timestamps.length),
    resetAtMs: (bucket.timestamps[0] ?? now) + input.windowMs,
  };
}

export function resetRateLimits(): void {
  buckets.clear();
}

/**
 * Verifies same-origin for cookie-authenticated mutating Route Handlers (CSRF protection).
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  if (!origin) return; // Non-browser / same-origin server calls without Origin header

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    throw new AppError('FORBIDDEN', 'Invalid Origin header.', 403);
  }

  const requestHost = (request.headers.get('host') ?? '').toLowerCase();
  const appUrlHost = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').host.toLowerCase();
    } catch {
      return '';
    }
  })();

  if (originHost !== requestHost && originHost !== appUrlHost) {
    throw new AppError('FORBIDDEN', 'Cross-origin state-changing request rejected.', 403);
  }
}
