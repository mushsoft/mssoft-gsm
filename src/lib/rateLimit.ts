import { createHash } from 'node:crypto';
import * as Sentry from '@sentry/nextjs';
import { memoryRateLimit, type RateLimitResult } from './memoryRateLimit';
import { prisma } from './prisma';

// Share of new windows that also clear out expired rows, so the table stays
// small without a scheduled job.
const CLEANUP_CHANCE = 0.01;

/**
 * Fixed-window limiter: `limit` requests per `windowMs`, keyed by a caller-
 * supplied string (route name + IP or customer id). Counts live in Postgres so
 * every server instance shares them. One upsert does the whole check, so
 * simultaneous requests can't slip past the limit, and the database's clock is
 * the only one used.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  // Hashed so the table doesn't hold a list of visitors' IP addresses.
  const id = createHash('sha256').update(key).digest('hex');
  try {
    const [row] = await prisma.$queryRaw<{ count: number; retryAfterSeconds: number }[]>`
      INSERT INTO "RateLimit" AS r ("key", "count", "resetAt")
      VALUES (${id}, 1, now() + make_interval(secs => ${windowMs / 1000}::double precision))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN r."resetAt" <= now() THEN 1 ELSE LEAST(r."count" + 1, ${limit + 1}::int) END,
        "resetAt" = CASE WHEN r."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE r."resetAt" END
      RETURNING "count", CEIL(EXTRACT(EPOCH FROM ("resetAt" - now())))::int AS "retryAfterSeconds"`;

    if (row.count === 1 && Math.random() < CLEANUP_CHANCE) {
      await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" <= now()`.catch((error) =>
        console.error('Rate limit cleanup failed', error)
      );
    }

    if (row.count <= limit) return { allowed: true, retryAfterSeconds: 0 };
    return { allowed: false, retryAfterSeconds: Math.max(1, row.retryAfterSeconds) };
  } catch (error) {
    // Don't lock everyone out because the database hiccupped, but don't drop
    // the limit either.
    console.error('Shared rate limit unavailable, using the in-memory one', error);
    Sentry.captureException(error);
    return memoryRateLimit(key, limit, windowMs);
  }
}

/** Best-effort caller IP from standard proxy headers, falling back to a shared bucket if absent. */
export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) return forwardedFor.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}
