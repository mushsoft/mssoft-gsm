import Link from 'next/link';
import {
  BadgeCheck,
  GraduationCap,
  Laptop,
  Layers,
  MessageCircle,
  Package,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Store,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import AutoRefresh from '@/components/AutoRefresh';
import FeaturedProductCard from '@/components/cards/FeaturedProductCard';
import TestpointCard from '@/components/cards/TestpointCard';
import Carousel from '@/components/motion/Carousel';
import GlowOrbs from '@/components/motion/GlowOrbs';
import HeroContent from '@/components/motion/HeroContent';
import Marquee, { type MarqueeItem } from '@/components/motion/Marquee';
import { StaggerGroup, StaggerItem } from '@/components/motion/StaggerGroup';
import { TESTPOINT_TYPES } from '@/lib/testPointTypes';
import Snowfall from '@/components/seasonal/Snowfall';
import SeasonGreetingCard from '@/components/seasonal/SeasonGreetingCard';

export const metadata = {
  title: 'Phones, Spare Parts & Technician Support Uganda',
  description:
    'Genuine phones, screens, batteries, accessories and repair tools in Uganda. Instant checkout or order via WhatsApp, with fast delivery across Kampala and Uganda-wide on request.',
  alternates: { canonical: '/' },
};

// Featured products come from the live database — revalidate periodically
// instead of freezing "Latest Arrivals" and stock levels at build time.
export const revalidate = 60;

const CATEGORY_ICON: Record<string, LucideIcon> = {
  PHONE: Smartphone,
  ACCESSORY: Package,
  SPARE_PART: Layers,
  REPAIR_TOOL: Wrench,
  LAPTOP: Laptop,
};

// Only brands with real stock and a working /shop/phones?brand= filter
// (src/lib/categoryProductFilter.ts's BRAND_SLUG_MAP) get an href — the rest
// stay plain text rather than linking into a filter that doesn't exist for
// them, which would silently show "all phones" instead of being honest.
const BRAND_TICKER: MarqueeItem[] = [
  { label: 'Samsung', href: '/shop/phones?brand=samsung' },
  { label: 'Apple', href: '/shop/phones?brand=apple' },
  { label: 'Tecno', href: '/shop/phones?brand=tecno' },
  { label: 'Infinix', href: '/shop/phones?brand=infinix' },
  { label: 'Xiaomi', href: '/shop/phones?brand=redmi' },
  { label: 'itel', href: '/shop/phones?brand=itel' },
  { label: 'Vivo' },
  { label: 'Oppo' },
  { label: 'Realme' },
  { label: 'Nokia' },
  { label: 'Huawei' },
  { label: 'Honor' },
];

const WHATSAPP_PHONE = '256773944288';

function testpointCardProps(item: Prisma.TestPointGetPayload<object>) {
  const waMessage = `Hello MS Soft GSM! I have a question about this testpoint diagram:\n\n📌 *${item.title}*`;
  return {
    title: item.title,
    imageUrl: item.diagramUrl || undefined,
    brand: item.brand,
    modelName: item.modelName,
    chipset: item.chipset,
    pointTypeLabel: TESTPOINT_TYPES.find((t) => t.value === item.pointType)?.label,
    notes: item.notes,
    whatsappUrl: `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(waMessage)}`,
  };
}

// Mirrors the shop/[category] page's own CATEGORY_MAP so "View All" always
// lands on a page that actually shows more of the same products.
const PRODUCT_RAILS: { key: string; label: string; eyebrow: string; href: string; where: Prisma.ProductWhereInput }[] = [
  { key: 'phones', label: 'Phones', eyebrow: 'For the Counter', href: '/shop/phones', where: { category: 'PHONE' } },
  {
    key: 'screens',
    label: 'Screens',
    eyebrow: 'Screens & Displays',
    href: '/shop/screens',
    where: { category: 'SPARE_PART', subcategory: 'SCREEN' },
  },
  { key: 'accessories', label: 'Accessories', eyebrow: 'Everyday Carry', href: '/shop/accessories', where: { category: 'ACCESSORY' } },
  { key: 'tools', label: 'Repair Tools', eyebrow: 'For the Bench', href: '/shop/tools', where: { category: 'REPAIR_TOOL' } },
  {
    key: 'spares',
    label: 'Other Spares',
    eyebrow: 'Spare Parts',
    href: '/shop/spares',
    where: { category: 'SPARE_PART', NOT: { subcategory: 'SCREEN' } },
  },
  { key: 'kids-tabs', label: 'Kids Tabs', eyebrow: 'For the Kids', href: '/shop/kids-tabs', where: { category: 'KIDS_TAB' } },
  { key: 'laptops', label: 'Laptops', eyebrow: 'For the Office', href: '/shop/laptops', where: { category: 'LAPTOP' } },
];

interface ProductRailData {
  key: string;
  label: string;
  eyebrow: string;
  href: string;
  products: Prisma.ProductGetPayload<object>[];
}

function RailHeader({ eyebrow, title, href }: { eyebrow: string; title: string; href: string }) {
  // Not Reveal-wrapped on purpose — this renders for the very first product
  // rail right after the hero, so it's effectively above-the-fold on most
  // phones. Reveal's scroll-triggered fade starts at opacity:0 in the SSR
  // HTML itself; on a slow connection that's a visible dead gap before any
  // products show, not a nice entrance animation, which is exactly what was
  // reported here.
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500">{eyebrow}</div>
        <h2 className="mt-1 text-xl font-black tracking-tight text-neutral-900 dark:text-white sm:text-2xl">{title}</h2>
      </div>
      <Link href={href} className="shrink-0 text-xs font-bold text-amber-500 hover:underline">
        View All →
      </Link>
    </div>
  );
}

export default async function HomePage() {
  // Sequential, not Promise.all — concurrent Prisma queries over the shared
  // pooled connection have triggered a Postgres protocol error in this
  // environment (see adminDashboard.ts).
  // Each rail is a "latest N" preview with its own "View all" link to the
  // full category page — previously fetched with no limit at all, which on
  // a category with hundreds of products (Phones ran to 65+ slides) meant
  // shipping the whole catalog's worth of cards/images in a single scroller
  // no phone visitor was ever going to scroll through.
  const RAIL_PREVIEW_LIMIT = 12;

  const productRails: ProductRailData[] = [];
  for (const rail of PRODUCT_RAILS) {
    const products = await prisma.product
      .findMany({ where: rail.where, orderBy: { createdAt: 'desc' }, take: RAIL_PREVIEW_LIMIT })
      .catch((error) => {
        // A caught failure here silently renders as "no products in this
        // category" rather than an error page — logging it is the only way
        // to tell that apart from a genuinely empty category, especially
        // since this page is ISR-cached (revalidate = 60) and would
        // otherwise serve a blank rail to visitors for up to a minute.
        console.error(`Homepage: failed to load "${rail.label}" rail`, error);
        return [];
      });
    if (products.length > 0) {
      productRails.push({ key: rail.key, label: rail.label, eyebrow: rail.eyebrow, href: rail.href, products });
    }
  }

  const latestTestpoints = await prisma.testPoint
    .findMany({ orderBy: { createdAt: 'desc' }, take: RAIL_PREVIEW_LIMIT })
    .catch((error) => {
    console.error('Homepage: failed to load testpoints rail', error);
    return [];
  });

  // Real aggregate only — shows nothing until genuine reviews exist rather
  // than a fabricated/empty-looking trust badge.
  const reviewStats = await prisma.review
    .aggregate({ _count: { _all: true }, _avg: { rating: true } })
    .catch(() => null);
  const reviewCount = reviewStats?._count._all ?? 0;
  const averageRating = reviewStats?._avg.rating;

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const localBusinessJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'MS Soft GSM',
    url: baseUrl,
    telephone: '+256755754880',
    image: `${baseUrl}/opengraph-image`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Kampala Centre Point, AC 19, opposite ABSA Bank',
      addressLocality: 'Kampala',
      addressCountry: 'UG',
    },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '09:00',
      closes: '19:00',
    },
    sameAs: [
      'https://www.tiktok.com/@mushsoft',
      'https://www.instagram.com/mush_soft',
      'https://www.threads.net/@mush_soft',
      'https://x.com/mushpro_ug',
    ],
  };

  return (
    <main data-page="home" className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <Snowfall />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
      />
      <AutoRefresh intervalMs={10000} />
      {/* Hero */}
      {/* No overflow-hidden here: the search suggestions dropdown must be
          able to extend below the hero. GlowOrbs clips its own glow. */}
      <div className="relative z-10 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-linear-to-br from-white via-white to-neutral-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-950 p-5 sm:p-8 lg:p-14">
        <GlowOrbs />
        <HeroContent />
      </div>

      <SeasonGreetingCard />

      <Marquee items={BRAND_TICKER} />

      {/* Real aggregate rating — only once genuine reviews exist, never a
          placeholder/invented count. */}
      {reviewCount > 0 && averageRating != null && (
        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-600 dark:text-neutral-300">
          <span className="text-amber-500">★</span>
          <span>{averageRating.toFixed(1)} average</span>
          <span className="text-neutral-400 dark:text-neutral-600">·</span>
          <span className="text-neutral-500 dark:text-neutral-400">
            {reviewCount} customer review{reviewCount === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {/* Why shop with us */}
      <section aria-labelledby="why-us">
        <div className="mb-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500">Why MS Soft GSM</div>
          <h2 id="why-us" className="mt-1 text-xl font-black tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
            Reasons technicians and customers trust us
          </h2>
        </div>
        <StaggerGroup className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: 'Tested, with warranty', blurb: 'Warranty on every sale. Physical and liquid damage not covered.' },
            { icon: BadgeCheck, title: 'Genuine & quality parts', blurb: 'Original or quality copy, clearly labelled on each listing.' },
            { icon: Store, title: 'A real Kampala shop', blurb: 'Visit us at Centre Point, AC 19, opposite ABSA Bank.' },
            { icon: Truck, title: 'Fast delivery', blurb: 'Across Kampala, and Uganda-wide on request.' },
            { icon: MessageCircle, title: 'Real technician support', blurb: 'A technician replies on WhatsApp, not a chatbot.' },
            { icon: GraduationCap, title: 'Free repair guidance', blurb: 'Guides and tips in our Learn to Repair hub.' },
          ].map(({ icon: Icon, title, blurb }) => (
            <StaggerItem key={title}>
              <div className="flex h-full items-start gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/60 p-4 transition-colors hover:border-neutral-300 dark:hover:border-neutral-700">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-500">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-neutral-900 dark:text-white sm:text-sm">{title}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">{blurb}</div>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      {/* Technician Lane CTA — not Reveal-wrapped; it sits directly above the
          first product rail, so scroll-triggered fade-in read as a dead gap
          before any products appeared (see RailHeader's comment above). */}
      <div className="overflow-hidden rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 sm:p-8">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-500">Technician Lane</div>
            <h2 className="mt-1 text-xl font-black tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
              Buying in bulk, or fixing a board?
            </h2>
            <p className="mt-2 max-w-md text-sm text-neutral-600 dark:text-neutral-400">
              Get the right testpoint diagram, wholesale pricing, or a second pair of eyes on a stubborn
              fault. Talk to a real technician, not a chatbot.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <a
              href={`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent('Hello! I have a technician question / bulk order.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500"
            >
              <MessageCircle className="h-3.5 w-3.5 fill-current" />
              WhatsApp the Bench
            </a>
            <a
              href={`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(
                "Hi, I'd like to ask a technician about a phone/laptop issue."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-2.5 text-xs font-bold text-neutral-700 dark:text-neutral-200 transition-colors hover:border-amber-500/50 hover:text-amber-500"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              Ask a Technician
            </a>
          </div>
        </div>
      </div>

      {/* Latest Arrivals, grouped by category — Phones first, then Testpoints, then the rest */}
      {productRails.find((r) => r.key === 'phones') && (
        <ProductRail rail={productRails.find((r) => r.key === 'phones')!} />
      )}

      {latestTestpoints.length > 0 && (
        <div>
          <RailHeader eyebrow="Diagram Library" title="Latest in Testpoints" href="/shop/testpoints" />
          <Carousel>
            {latestTestpoints.map((item) => (
              <TestpointCard key={item.id} {...testpointCardProps(item)} />
            ))}
          </Carousel>
        </div>
      )}

      {productRails
        .filter((r) => r.key !== 'phones')
        .map((rail) => (
          <ProductRail key={rail.key} rail={rail} />
        ))}
    </main>
  );
}

function ProductRail({ rail }: { rail: ProductRailData }) {
  return (
    <div>
      <RailHeader eyebrow={rail.eyebrow} title={`Latest in ${rail.label}`} href={rail.href} />
      <Carousel slideClassName="w-48 sm:w-56 lg:w-72">
        {rail.products.map((product) => (
          <FeaturedProductCard key={product.id} product={product} fallbackIcon={CATEGORY_ICON[product.category] ?? Package} />
        ))}
      </Carousel>
    </div>
  );
}
