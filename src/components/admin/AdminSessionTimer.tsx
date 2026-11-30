'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Clock } from 'lucide-react';

// The sign in pages themselves have no full session to time.
const SKIP = new Set(['/admin/login', '/admin/mfa-setup', '/admin/mfa-verify']);
const WARN_MS = 10 * 60 * 1000;
const EXPIRED_URL = '/admin/login?expired=1';

/**
 * Sends the admin back to the login page the moment their sign in runs out
 * (the server refuses everything after that anyway), with a warning bar in
 * the last 10 minutes so unsaved work can be saved first.
 */
export default function AdminSessionTimer() {
  const pathname = usePathname();
  const skip = !pathname || SKIP.has(pathname);
  // Expiry on this device's clock: the server's time is used to correct
  // for a phone or PC whose clock is wrong.
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (skip) return;
    let cancelled = false;
    fetch('/api/admin/session', { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          window.location.assign(EXPIRED_URL);
          return;
        }
        const data = await res.json().catch(() => null);
        if (!cancelled && data?.success && typeof data.expiresAt === 'number') {
          setExpiresAt(data.expiresAt + (Date.now() - data.now));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [skip, pathname]);

  useEffect(() => {
    if (skip || expiresAt === null) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= expiresAt) window.location.assign(EXPIRED_URL);
    };
    tick();
    const id = window.setInterval(tick, 15_000);
    // A phone that slept through the expiry checks as soon as it wakes.
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [skip, expiresAt]);

  if (skip || expiresAt === null) return null;
  const left = expiresAt - now;
  if (left > WARN_MS || left <= 0) return null;

  const minutes = Math.max(1, Math.ceil(left / 60_000));
  return (
    <div className="no-print print:hidden fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 border-t border-amber-500/40 bg-amber-500 px-4 py-2 text-center text-xs font-bold text-black">
      <Clock className="h-4 w-4 shrink-0" />
      Your admin session ends in {minutes} minute{minutes === 1 ? '' : 's'}. Save your work, then sign in again.
    </div>
  );
}
