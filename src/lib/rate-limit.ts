interface Bucket {
  count: number;
  resetAt: number;
}

declare global {
  var __drosgraphRateLimits: Map<string, Bucket> | undefined;
}

const buckets: Map<string, Bucket> =
  globalThis.__drosgraphRateLimits ?? (globalThis.__drosgraphRateLimits = new Map());

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    // Периодическая уборка, чтобы карта не росла бесконечно.
    if (buckets.size > 2000) {
      for (const [existingKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(existingKey);
      }
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  current.count += 1;
  if (current.count > limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
