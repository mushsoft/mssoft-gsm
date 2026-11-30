// How long an admin stays signed in. The clock starts when the
// authenticator code is accepted; after this the admin must sign in again
// with password and code, however active they have been.
export const ADMIN_SESSION_HOURS = 2;
export const ADMIN_SESSION_MS = ADMIN_SESSION_HOURS * 60 * 60 * 1000;

// Shape of Supabase's getAuthenticatorAssuranceLevel().currentAuthenticationMethods.
type AuthMethod = string | { method: string; timestamp: number };

/**
 * When this session's admin sign in expires (ms since epoch), taken from the
 * time the authenticator code was verified. Supabase signs that time into
 * the session token, so it cannot be changed by the browser, and it stays
 * the same when the token is refreshed. Null when no timestamp is present,
 * which callers treat as expired.
 */
export function adminSessionExpiresAt(methods: readonly AuthMethod[] | null | undefined): number | null {
  const totp = (methods ?? []).find(
    (m): m is { method: string; timestamp: number } => typeof m === 'object' && m !== null && m.method === 'totp'
  );
  if (!totp || !Number.isFinite(totp.timestamp)) return null;
  return totp.timestamp * 1000 + ADMIN_SESSION_MS;
}

export function isAdminSessionExpired(methods: readonly AuthMethod[] | null | undefined, now = Date.now()): boolean {
  const expiresAt = adminSessionExpiresAt(methods);
  return expiresAt === null || now >= expiresAt;
}
