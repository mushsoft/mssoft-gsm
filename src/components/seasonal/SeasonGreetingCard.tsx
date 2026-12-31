import { PartyPopper, Sparkles } from 'lucide-react';
import { isFestiveOn, FESTIVE_GREETING, FESTIVE_SUBNOTE } from '@/lib/season';

// A small, warm New Year card for the homepage. Server component.
export default function SeasonGreetingCard() {
  if (!isFestiveOn()) return null;

  const whatsapp = `https://wa.me/256773944288?text=${encodeURIComponent(
    'Happy New Year MS Soft GSM! I would like to make an order.'
  )}`;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-linear-to-br from-amber-500/15 via-white to-amber-500/10 p-6 text-center dark:via-neutral-900 sm:p-8">
      <div className="pointer-events-none absolute -right-6 -top-6 text-amber-500/20">
        <PartyPopper className="h-28 w-28" />
      </div>
      <div className="pointer-events-none absolute -bottom-6 -left-6 text-amber-500/20">
        <Sparkles className="h-24 w-24" />
      </div>
      <div className="relative">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
          <Sparkles className="h-3 w-3" />
          New Year Wishes
        </div>
        <h2 className="text-xl font-black tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
          {FESTIVE_GREETING}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
          {FESTIVE_SUBNOTE}
        </p>
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-500"
        >
          Order on WhatsApp
        </a>
      </div>
    </section>
  );
}
