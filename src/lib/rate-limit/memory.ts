/**
 * A fixed-window counter kept in memory (per server instance, so best effort: serverless instances don't
 * share it). Used for search, where the CDN absorbs most repeats anyway.
 */
export function createMemoryLimiter({ limit, windowSeconds }: { limit: number; windowSeconds: number }) {
  const windowMs = windowSeconds * 1000;
  const counters = new Map<string, { windowStart: number; count: number }>();
  return {
    /** Counts a request for `key`; false when it is over the limit. */
    hit(key: string, nowMs = Date.now()): boolean {
      const windowStart = nowMs - (nowMs % windowMs);
      const entry = counters.get(key);
      if (!entry || entry.windowStart !== windowStart) {
        if (counters.size > 10_000) {
          for (const [k, v] of counters) if (v.windowStart !== windowStart) counters.delete(k);
        }
        counters.set(key, { windowStart, count: 1 });
        return true;
      }
      entry.count++;
      return entry.count <= limit;
    },
  };
}
