import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CircuitBoard,
  Clock,
  Cpu,
  KeyRound,
  Laptop,
  MessageCircle,
  MonitorSmartphone,
  Phone,
  Plug,
  ShieldCheck,
  Smartphone,
  Tablet,
  Truck,
  Wrench,
} from 'lucide-react';
import Reveal from '@/components/motion/Reveal';
import { StaggerGroup, StaggerItem } from '@/components/motion/StaggerGroup';
import type { Metadata } from 'next';
import { shareCardUrl, shareMetadata } from '@/lib/shareMetadata';

export const metadata: Metadata = shareMetadata({
  title: 'About Us',
  description:
    'MS Soft GSM in Kampala, Uganda: new and UK used phones, screens and spare parts, accessories, laptops, repair tools, unlock and flash tool credits, and repairs, with delivery across Uganda.',
  path: '/about',
  image: shareCardUrl({ title: 'About Us', subtitle: 'Phones, spares, tools and repairs in Kampala', photo: '/tips/man-repairing-phone.jpg' }),
});

// Only what the shop actually sells or does, each linking to where it lives.
const OFFERS = [
  { icon: Smartphone, title: 'Phones', blurb: 'Brand new and UK used phones from Apple, Samsung, Google Pixel, Tecno, Infinix, itel and more.', href: '/shop/phones' },
  { icon: MonitorSmartphone, title: 'Screens', blurb: 'Replacement screens for iPhone, Samsung, Tecno, Infinix and other brands, original and quality copies.', href: '/shop/screens' },
  { icon: Cpu, title: 'Spare Parts', blurb: 'Batteries, charging boards, flex cables, cameras, back glass and other repair parts.', href: '/shop/spares' },
  { icon: Plug, title: 'Accessories', blurb: 'Chargers, cables, earphones, power banks and cases.', href: '/shop/accessories' },
  { icon: Laptop, title: 'Laptops', blurb: 'Business laptops such as the HP EliteBook range.', href: '/shop/laptops' },
  { icon: Tablet, title: 'Kids Tablets', blurb: 'Learning tablets made for children.', href: '/shop/kids-tabs' },
  { icon: Wrench, title: 'Repair Tools', blurb: 'Tools and equipment for phone repair technicians.', href: '/shop/tools' },
  { icon: KeyRound, title: 'Unlock & Flash Tool Credits', blurb: 'Credits and activations for DC-Unlocker, Octoplus, NCK, Chimera, Hydra and more.', href: '/shop/unlock-tools' },
  { icon: CircuitBoard, title: 'Testpoints', blurb: 'Testpoint diagrams for technicians working on boot and flash modes.', href: '/shop/testpoints' },
  { icon: Phone, title: 'Repairs', blurb: 'Phone and computer repairs and software updates by our technicians.', href: '/contact' },
  { icon: BookOpen, title: 'Learn to Repair', blurb: 'Free repair guides, software tips and hardware tips.', href: '/learn-to-repair' },
  { icon: Building2, title: 'Wholesale', blurb: 'Trade pricing for technicians and shops buying in quantity.', href: '/wholesale' },
];

const PROMISES = [
  {
    icon: BadgeCheck,
    title: 'Clearly labelled',
    text: 'Every listing states what the item is: brand new or UK used, original or copy, and the grade where it applies.',
  },
  {
    icon: ShieldCheck,
    title: 'Tested, with warranty',
    text: 'Devices and parts are tested before dispatch. If an item arrives faulty or not as listed, contact us within 7 days. The warranty does not cover physical or liquid damage.',
  },
  {
    icon: Truck,
    title: 'Delivery across Uganda',
    text: 'Usually same day within Kampala, and 1 to 3 business days to the rest of Uganda.',
  },
  {
    icon: Clock,
    title: 'Open six days a week',
    text: 'Monday to Saturday, 9:00 AM to 7:00 PM. Orders and enquiries are handled on WhatsApp.',
  },
];

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-10 px-4 py-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 transition-colors hover:text-amber-500"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Home</span>
      </Link>

      <Reveal className="text-center">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-500">
          About MS Soft GSM
        </div>
        <h1 className="text-2xl font-black tracking-tight text-neutral-900 dark:text-white sm:text-3xl">
          Phones, Spares, Tools and Repairs in Kampala
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
          MS Soft GSM supplies phones, replacement parts, accessories and repair tools to customers and technicians
          across Uganda. We also repair phones and computers, and provide unlock and flash tool credits for repair
          professionals.
        </p>
      </Reveal>

      <section>
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          What We Offer
        </h2>
        <StaggerGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OFFERS.map(({ icon: Icon, title, blurb, href }) => (
            <StaggerItem key={title}>
              <Link
                href={href}
                className="group flex h-full gap-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 transition-colors hover:border-amber-500/40"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="flex items-center gap-1 text-sm font-bold text-neutral-900 dark:text-white">
                    {title}
                    <ArrowRight className="h-3.5 w-3.5 text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-500" />
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{blurb}</p>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      <section>
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
          How We Work
        </h2>
        <StaggerGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <StaggerItem key={title}>
              <div className="flex h-full gap-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{text}</p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
        <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
          Full delivery, grading and warranty terms are on our{' '}
          <Link href="/shipping-returns" className="font-semibold text-amber-500 hover:underline">
            Shipping, Warranty &amp; Returns
          </Link>{' '}
          page.
        </p>
      </section>

      <Reveal className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-center">
        <h2 className="text-base font-black text-neutral-900 dark:text-white">Contact Us</h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-neutral-500 dark:text-neutral-400">
          For orders, prices, wholesale or repairs, message us on WhatsApp or call. We are based in Kampala, Uganda.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`https://wa.me/256773944288?text=${encodeURIComponent('Hello MS Soft GSM, I would like to make an enquiry.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp +256 773 944 288
          </a>
          <a
            href="tel:+256755754880"
            className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 px-4 py-2 text-xs font-bold text-neutral-600 dark:text-neutral-300 transition-colors hover:border-amber-500/50 hover:text-amber-500"
          >
            <Phone className="h-3.5 w-3.5" />
            Call +256 755 754 880
          </a>
        </div>
      </Reveal>
    </main>
  );
}
