/**
 * Bounded sliding-window rate limiter for local server routes.
 * Prunes stale timestamps and caps distinct keys to prevent memory growth.
 */
export function createSlidingWindowRateLimiter({
  maxRequests = 12,
  windowMs = 60_000,
  maxKeys = 512,
  now = () => Date.now()
} = {}) {
  const limit = Math.max(1, Math.trunc(Number(maxRequests) || 12));
  const windowSize = Math.max(1, Math.trunc(Number(windowMs) || 60_000));
  const keyCap = Math.max(1, Math.trunc(Number(maxKeys) || 512));
  const buckets = new Map();

  function pruneExpired(cutoff) {
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter(ts => ts > cutoff);
      if (fresh.length) buckets.set(key, fresh);
      else buckets.delete(key);
    }
  }

  function consume(rawKey = "unknown") {
    const key = String(rawKey || "unknown").slice(0, 128);
    const current = Number(now());
    const cutoff = current - windowSize;
    const recent = (buckets.get(key) || []).filter(ts => ts > cutoff);

    if (recent.length >= limit) {
      buckets.set(key, recent);
      const oldest = recent[0] ?? current;
      const retryAfterMs = Math.max(1000, oldest + windowSize - current);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000)
      };
    }

    if (!buckets.has(key) && buckets.size >= keyCap) {
      pruneExpired(cutoff);
      if (buckets.size >= keyCap) {
        const firstKey = buckets.keys().next().value;
        if (firstKey !== undefined) buckets.delete(firstKey);
      }
    }

    recent.push(current);
    buckets.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, limit - recent.length),
      retryAfterSeconds: 0
    };
  }

  return Object.freeze({
    consume,
    size: () => buckets.size
  });
}
