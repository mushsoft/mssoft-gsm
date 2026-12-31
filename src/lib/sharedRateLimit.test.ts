// Integration tests of the shared limiter against the local `prisma dev`
// database.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from './prisma';
import { rateLimit } from './rateLimit';

const newKey = () => `test:${crypto.randomUUID()}`;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  vi.restoreAllMocks();
  await prisma.rateLimit.deleteMany();
});

describe('rateLimit', () => {
  it('allows up to the limit, then blocks and says when to retry', async () => {
    const key = newKey();
    for (let i = 0; i < 3; i++) expect(await rateLimit(key, 3, 60_000)).toEqual({ allowed: true, retryAfterSeconds: 0 });
    const blocked = await rateLimit(key, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(50);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
    expect((await rateLimit(newKey(), 3, 60_000)).allowed).toBe(true);
    expect(errors).not.toHaveBeenCalled();
  });

  it('keeps counting after a server restart', async () => {
    const key = newKey();
    await rateLimit(key, 1, 60_000);
    vi.resetModules();
    const restarted = await import('./rateLimit');
    expect((await restarted.rateLimit(key, 1, 60_000)).allowed).toBe(false);
    expect(errors).not.toHaveBeenCalled();
  });

  it('starts again once the window has passed, and blocked tries do not extend it', async () => {
    const key = newKey();
    await rateLimit(key, 1, 60_000);
    const before = await prisma.rateLimit.findFirstOrThrow();
    expect((await rateLimit(key, 1, 60_000)).allowed).toBe(false);
    expect((await prisma.rateLimit.findFirstOrThrow()).resetAt).toEqual(before.resetAt);

    await prisma.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1000) } });
    expect((await rateLimit(key, 1, 60_000)).allowed).toBe(true);
    expect((await rateLimit(key, 1, 60_000)).allowed).toBe(false);
  });

  it('lets exactly the limit through when requests arrive together', async () => {
    const key = newKey();
    const results = await Promise.all(Array.from({ length: 12 }, () => rateLimit(key, 5, 60_000)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(errors).not.toHaveBeenCalled();
  });

  it('stores no readable key, and clears expired rows', async () => {
    await rateLimit('login:203.0.113.9', 5, 60_000);
    expect((await prisma.rateLimit.findFirstOrThrow()).key).toMatch(/^[0-9a-f]{64}$/);

    await prisma.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1000) } });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    await rateLimit(newKey(), 5, 60_000);
    expect(await prisma.rateLimit.count()).toBe(1);
  });

  it('still limits, in memory, when the database is unavailable', async () => {
    vi.spyOn(prisma, '$queryRaw').mockRejectedValue(new Error('database down'));
    const key = newKey();
    expect((await rateLimit(key, 1, 60_000)).allowed).toBe(true);
    expect((await rateLimit(key, 1, 60_000)).allowed).toBe(false);
  });
});
