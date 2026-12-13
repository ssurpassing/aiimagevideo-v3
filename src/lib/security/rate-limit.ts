type Bucket = {
  timestamps: number[];
  expiresAt: number;
};

const MAX_RATE_BUCKETS = 10_000;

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
 * Evicts expired buckets using each bucket's window expiry and enforces a hard cap to prevent OOM.
 */
export function checkRateLimit(
  key: string,
  options: { maxRequests: number; windowMs: number }
): RateLimitResult {
  const buckets = getBuckets();
  const now = Date.now();
  const cutoff = now - options.windowMs;

  // Prune expired entries once map grows beyond 2000 buckets
  if (buckets.size > 2000) {
    for (const [k, b] of buckets.entries()) {
      if (b.expiresAt <= now || b.timestamps.length === 0) {
        buckets.delete(k);
      }
    }
    // Hard cap: evict oldest entries (Map preserves insertion order)
    if (buckets.size >= MAX_RATE_BUCKETS) {
      let toDelete = buckets.size - Math.floor(MAX_RATE_BUCKETS * 0.8);
      for (const k of buckets.keys()) {
        buckets.delete(k);
        toDelete--;
        if (toDelete <= 0) break;
      }
    }
  }

  let bucket = buckets.get(key);
  if (bucket) {
    // Refresh insertion order for approximate LRU behavior
    buckets.delete(key);
  } else {
    bucket = { timestamps: [], expiresAt: now + options.windowMs };
  }
  buckets.set(key, bucket);

  // Prune expired timestamps outside the sliding window
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);
  bucket.expiresAt = now + options.windowMs;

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
