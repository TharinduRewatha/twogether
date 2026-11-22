/**
 * Simple in-memory sliding-window rate limiter. Good for a single instance;
 * for horizontally scaled deployments swap the store for Redis/Upstash
 * (same interface) — see docs/DEPLOYMENT.md.
 */
type Bucket = { hits: number[] };
const g = globalThis as unknown as { __rl?: Map<string, Bucket> };
const store: Map<string, Bucket> = g.__rl ?? (g.__rl = new Map());

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterMs: number } {
  const now = Date.now();
  const bucket = store.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    store.set(key, bucket);
    return { ok: false, retryAfterMs: windowMs - (now - bucket.hits[0]) };
  }
  bucket.hits.push(now);
  store.set(key, bucket);
  if (store.size > 50_000) {
    for (const [k, b] of store) if (!b.hits.length || now - b.hits[b.hits.length - 1] > 3_600_000) store.delete(k);
  }
  return { ok: true, retryAfterMs: 0 };
}

export const LIMITS = {
  auth: { limit: 10, windowMs: 15 * 60_000 },
  email: { limit: 5, windowMs: 60 * 60_000 },
  action: { limit: 40, windowMs: 10_000 },
  write: { limit: 60, windowMs: 60_000 },
  upload: { limit: 20, windowMs: 60 * 60_000 },
  chat: { limit: 30, windowMs: 30_000 },
} as const;
