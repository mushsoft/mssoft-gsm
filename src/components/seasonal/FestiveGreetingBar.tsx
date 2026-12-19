'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Gift, X } from 'lucide-react';
import { FESTIVE_ENABLED, FESTIVE_GREETING } from '@/lib/season';

// A thin festive strip under the header. Hidden on the admin and studio areas,
// and once a visitor closes it (remembered on their device for the season).
const DISMISS_KEY = 'festive-bar-2026-dismissed';

export default function FestiveGreetingBar() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) !== '1') setShow(true);
    } catch {
      setShow(true);
    }
  }, []);

  if (!FESTIVE_ENABLED || !show) return null;
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/studio')) return null;

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="relative overflow-hidden bg-linear-to-r from-red-700 via-red-600 to-emerald-700 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-10 py-2 text-center text-xs font-semibold sm:text-sm">
        <Gift className="h-4 w-4 shrink-0 text-amber-300" />
        <span>{FESTIVE_GREETING}</span>
      </div>
      <button
        onClick={dismiss}
        aria-label="Close holiday greeting"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
