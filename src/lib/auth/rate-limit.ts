/**
 * A simple fixed-window rate limiter kept in memory. On Vercel each server instance has its own
 * memory, so this is a speed bump against scripted abuse of the login routes, not a hard quota.
 */
export interface RateLimiter {
  /** Records a hit for `key`; returns false when the key is over its limit. */
  allow(key: string, now?: number): boolean;
}

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 10_000,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}): RateLimiter {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return {
    allow(key, now = Date.now()) {
      const entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        if (hits.size >= maxKeys) {
          for (const [storedKey, stored] of hits) {
            if (stored.resetAt <= now) hits.delete(storedKey);
          }
          // Still full: drop the oldest key rather than growing without bound.
          if (hits.size >= maxKeys) {
            const oldest = hits.keys().next();
            if (!oldest.done) hits.delete(oldest.value);
          }
        }
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      entry.count += 1;
      return entry.count <= limit;
    },
  };
}

/** Best-effort client address from proxy headers. Clients cannot forge Cloudflare's header. */
export function clientKey(headers: Headers): string {
  const cloudflare = headers.get('cf-connecting-ip');
  if (cloudflare) return cloudflare;
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  return headers.get('x-real-ip') ?? 'unknown';
}
