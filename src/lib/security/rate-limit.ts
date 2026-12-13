type Bucket = {
  timestamps: number[];
};

const globalRateLimiter = globalThis as unknown as {
  __v3RateBuckets?: Map<string, Bucket>;
};

function getBuckets() {
  if (!globalRateLimiter.__v3RateBuckets) {
    globalRateLimiter.__v3RateBuckets = new Map();
  }
  return globalRateLimiter.__v3RateBuckets;
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
};

/**
 * In-memory sliding-window rate limiter designed for persistent Node standalone servers.
 */
export function checkRateLimit(
  key: string,
  options: { maxRequests: number; windowMs: number }
): RateLimitResult {
  const buckets = getBuckets();
  const now = Date.now();
  const cutoff = now - options.windowMs;

  // Periodic lightweight cleanup to keep memory bounded
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] < now - 86_400_000) {
        buckets.delete(k);
      }
    }
  }

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  // Prune expired timestamps outside the sliding window
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= options.maxRequests) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: Math.max(0, options.maxRequests - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}
