import { describe, expect, it } from 'vitest';
import { ADMIN_SESSION_MS, adminSessionExpiresAt, isAdminSessionExpired } from './adminSessionLimit';

const verifiedAt = 1_800_000_000; // seconds, as Supabase gives it
const methods = [
  { method: 'password', timestamp: verifiedAt - 60 },
  { method: 'totp', timestamp: verifiedAt },
];

describe('admin session limit', () => {
  it('runs from the moment the authenticator code was accepted', () => {
    expect(adminSessionExpiresAt(methods)).toBe(verifiedAt * 1000 + ADMIN_SESSION_MS);
    expect(isAdminSessionExpired(methods, verifiedAt * 1000 + ADMIN_SESSION_MS - 1)).toBe(false);
    expect(isAdminSessionExpired(methods, verifiedAt * 1000 + ADMIN_SESSION_MS)).toBe(true);
  });
  it('counts a session with no code time as expired', () => {
    expect(isAdminSessionExpired([{ method: 'password', timestamp: verifiedAt }])).toBe(true);
    expect(isAdminSessionExpired(['totp'])).toBe(true);
    expect(isAdminSessionExpired(null)).toBe(true);
  });
});
