import { describe, it, expect } from 'vitest';
import { memoryRateLimit } from './memoryRateLimit';

describe('memoryRateLimit', () => {
  it('allows requests up to the limit', () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 5; i++) {
      expect(memoryRateLimit(key, 5, 60_000).allowed).toBe(true);
    }
  });

  it('blocks the request after the limit is reached', () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) memoryRateLimit(key, 3, 60_000);
    const result = memoryRateLimit(key, 3, 60_000);
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('tracks separate keys independently', () => {
    const keyA = `test-a-${Math.random()}`;
    const keyB = `test-b-${Math.random()}`;
    for (let i = 0; i < 3; i++) memoryRateLimit(keyA, 3, 60_000);
    expect(memoryRateLimit(keyA, 3, 60_000).allowed).toBe(false);
    expect(memoryRateLimit(keyB, 3, 60_000).allowed).toBe(true);
  });

  it('resets after the window elapses', async () => {
    const key = `test-${Math.random()}`;
    expect(memoryRateLimit(key, 1, 50).allowed).toBe(true);
    expect(memoryRateLimit(key, 1, 50).allowed).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(memoryRateLimit(key, 1, 50).allowed).toBe(true);
  });
});
