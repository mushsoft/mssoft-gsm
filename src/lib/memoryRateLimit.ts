// In-memory rate limiter. Each server instance counts on its own and forgets
// everything when it restarts, and Vercel runs several instances, so this is
// only a rough cap. Use rateLimit() from ./rateLimit for anything that matters;
// this one is its fallback when the database can't be reached.

interface Bucket {
  count: number;
  windowStart: number;
}

const buckets = new Map<string, Bucket>();

// Periodic sweep so the Map doesn't grow unbounded over the process
// lifetime — buckets older than 10 minutes are stale for any window size
// used in this app.
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;
let lastSweep = Date.now();
function sweepIfDue() {
  const now = Date.now();
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (now - bucket.windowStart > SWEEP_INTERVAL_MS) buckets.delete(key);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Fixed-window limiter: `limit` requests per `windowMs`, keyed by caller-
 * supplied string (route name + IP). Returns whether this call is allowed.
 */
export function memoryRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  sweepIfDue();
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now - bucket.windowStart >= windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count < limit) {
    bucket.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const retryAfterSeconds = Math.ceil((bucket.windowStart + windowMs - now) / 1000);
  return { allowed: false, retryAfterSeconds };
}
