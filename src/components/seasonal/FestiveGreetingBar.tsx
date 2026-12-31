'use client';

import { useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { PartyPopper, X } from 'lucide-react';
import { isFestiveOn, FESTIVE_GREETING } from '@/lib/season';

// A thin festive strip under the header. Hidden on the admin and studio areas,
// and once a visitor closes it (remembered on their device). Change the key when
// the greeting changes, so people who closed the last one see the new one.
const DISMISS_KEY = 'new-year-bar-2027-dismissed';

const subscribeToNothing = () => () => {};

function wasDismissedBefore(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export default function FestiveGreetingBar() {
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  // Counts as dismissed on the server, so it never flashes up for someone who
  // already closed it.
  const dismissedBefore = useSyncExternalStore(subscribeToNothing, wasDismissedBefore, () => true);

  if (!isFestiveOn() || closed || dismissedBefore) return null;
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/studio')) return null;

  function dismiss() {
    setClosed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="relative overflow-hidden bg-linear-to-r from-amber-500 via-amber-400 to-amber-500 text-black">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-10 py-2 text-center text-xs font-semibold sm:text-sm">
        <PartyPopper className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{FESTIVE_GREETING}</span>
      </div>
      <button
        onClick={dismiss}
        aria-label="Close New Year greeting"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-black/70 transition-colors hover:bg-black/10 hover:text-black"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
