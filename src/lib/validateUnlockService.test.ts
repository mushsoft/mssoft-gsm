import { describe, expect, it } from 'vitest';
import { formatServiceUsd, parseUnlockServiceInput, UnlockServiceValidationError } from './validateUnlockService';

const ok = { device: ' iPhone 16 ', title: 'Network / Carrier  Unlock', priceUsd: 100, description: 'Official IMEI unlock.' };

describe('parseUnlockServiceInput', () => {
  it('tidies a valid service and prices it in cents', () => {
    const v = parseUnlockServiceInput(ok);
    expect(v.device).toBe('iPhone 16');
    expect(v.title).toBe('Network / Carrier Unlock');
    expect(v.priceUsdCents).toBe(10000);
    expect(v.requiresOwnershipProof).toBe(true);
    expect(parseUnlockServiceInput({ ...ok, priceUsd: 49.5 }).priceUsdCents).toBe(4950);
  });

  it('rejects bad input', () => {
    expect(() => parseUnlockServiceInput(null)).toThrow(UnlockServiceValidationError);
    expect(() => parseUnlockServiceInput({ ...ok, device: '' })).toThrow();
    expect(() => parseUnlockServiceInput({ ...ok, title: '' })).toThrow();
    expect(() => parseUnlockServiceInput({ ...ok, priceUsd: -5 })).toThrow();
  });

  it('refuses activation-lock bypass wording wherever it appears', () => {
    expect(() => parseUnlockServiceInput({ ...ok, title: 'iPhone 16 Bypass Full Signal' })).toThrow(/legitimate/);
    expect(() => parseUnlockServiceInput({ ...ok, description: 'Removes the iCloud lock without the owner.' })).toThrow();
    expect(() => parseUnlockServiceInput({ ...ok, title: 'FRP bypass' })).toThrow();
  });

  it('formats the price', () => {
    expect(formatServiceUsd(10000)).toBe('$100');
    expect(formatServiceUsd(4950)).toBe('$49.50');
  });
});
