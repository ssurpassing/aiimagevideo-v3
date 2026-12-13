type CacheEntry<T> = {
  value: T;
  freshUntil: number;
  staleUntil: number;
  revalidating?: Promise<T>;
};

const globalCache = globalThis as unknown as {
  __v3SwrCache?: Map<string, CacheEntry<unknown>>;
};

function store(): Map<string, CacheEntry<unknown>> {
  if (!globalCache.__v3SwrCache) {
    globalCache.__v3SwrCache = new Map();
  }
  return globalCache.__v3SwrCache;
}

/**
 * Stale-While-Revalidate in-memory server cache.
 * - Fresh hit: returns in <1ms without touching Postgres.
 * - Stale hit: returns cached value in <1ms AND refreshes silently in background.
 * - Miss or forceFresh: fetches live and populates cache.
 */
export async function getSwrCached<T>(
  key: string,
  opts: { ttlMs: number; staleMs?: number; forceFresh?: boolean },
  fetcher: () => Promise<T>
): Promise<T> {
  const map = store();
  const now = Date.now();
  const existing = map.get(key) as CacheEntry<T> | undefined;

  if (!opts.forceFresh && existing) {
    if (now < existing.freshUntil) {
      return existing.value;
    }
    if (now < existing.staleUntil) {
      if (!existing.revalidating) {
        existing.revalidating = fetcher()
          .then((fresh) => {
            const t = Date.now();
            map.set(key, {
              value: fresh,
              freshUntil: t + opts.ttlMs,
              staleUntil: t + opts.ttlMs + (opts.staleMs ?? opts.ttlMs * 3),
            });
            return fresh;
          })
          .catch(() => existing.value)
          .finally(() => {
            const cur = map.get(key);
            if (cur) cur.revalidating = undefined;
          });
      }
      return existing.value;
    }
  }

  const value = await fetcher();
  const t = Date.now();
  map.set(key, {
    value,
    freshUntil: t + opts.ttlMs,
    staleUntil: t + opts.ttlMs + (opts.staleMs ?? opts.ttlMs * 3),
  });
  return value;
}

export function invalidateSwrPrefix(prefix: string) {
  const map = store();
  for (const key of map.keys()) {
    if (key.startsWith(prefix)) {
      map.delete(key);
    }
  }
}
