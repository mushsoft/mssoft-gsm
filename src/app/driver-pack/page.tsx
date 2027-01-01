import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Cpu,
  ShieldCheck,
  Usb,
  CheckCircle2,
  Smartphone,
  MonitorCheck,
  TriangleAlert,
  MessageCircle,
} from 'lucide-react';
import type { Metadata } from 'next';
import { shareCardUrl, shareMetadata } from '@/lib/shareMetadata';

const DOWNLOAD_URL = '/downloads/MS-Soft-GSM-Driver-Pack.exe';
const VERSION = '1.1.0';
const SIZE = '98 MB';

export const metadata: Metadata = shareMetadata({
  title: 'Phone Driver Pack',
  description:
    'Free MS Soft GSM Phone Driver Pack for Windows: one installer with ADB, Fastboot, the universal USB driver, the WinUSB/libusb flashing driver, and the Samsung, Qualcomm, Oppo and Unisoc (SPD) USB drivers.',
  path: '/driver-pack',
  image: shareCardUrl({
    title: 'Phone Driver Pack',
    subtitle: 'All phone & flashing USB drivers, one click',
  }),
});

const INCLUDES = [
  {
    icon: Smartphone,
    title: 'ADB & Fastboot',
    detail: 'Google platform-tools, added to your PATH so adb and fastboot work from any folder.',
  },
  {
    icon: Usb,
    title: 'Universal USB driver',
    detail: 'The Google interface driver that connects many Android phones for ADB and Fastboot.',
  },
  {
    icon: Cpu,
    title: 'USB flashing driver (WinUSB / libusb)',
    detail: 'For MediaTek and Qualcomm flashing tools that use WinUSB or libusb.',
  },
  {
    icon: Smartphone,
    title: 'Samsung USB driver',
    detail: 'Version 1.9.5.0, for connecting Samsung Galaxy phones to your PC.',
  },
  {
    icon: Cpu,
    title: 'Qualcomm USB driver',
    detail: 'For Qualcomm phones in EDL (9008) mode. Its own setup window opens for you to click through.',
  },
  {
    icon: Cpu,
    title: 'Oppo, Realme & OnePlus flashing driver',
    detail: 'For Qualcomm and MediaTek models. Not in Recommended: choose Everything, or tick it under Choose drivers.',
  },
  {
    icon: Usb,
    title: 'Unisoc / Spreadtrum (SPD) driver',
    detail: 'For phones with Unisoc or Spreadtrum chips. An older driver that some newer PCs may refuse.',
  },
  {
    icon: ShieldCheck,
    title: 'Apple Mobile Device driver',
    detail: 'Optional. Choose Everything, or tick it, to download iTunes from Apple. Needs internet.',
  },
];

const STEPS = [
  'Download the installer and run it as administrator (right-click, then Run as administrator).',
  'Pick Recommended, or Choose drivers to tick exactly the ones you want.',
  'If the Qualcomm setup window opens, click through it to finish. The pack then carries on.',
  'Check the summary. SUCCESS means installed, FAILED means it did not install, and SKIPPED means the pack has no driver for that entry (for example MediaTek VCOM, Huawei or Vivo).',
  'Connect the phone in the mode your tool asks for (ADB, Fastboot, Download, BROM or EDL).',
];

const sectionClass = 'space-y-3';
const headingClass = 'flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white';
const bodyClass = 'text-sm leading-relaxed text-neutral-600 dark:text-neutral-400';

export default function DriverPackPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <Link
        href="/learn-to-repair/software-tips?topic=Flashing"
        className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 transition-colors hover:text-amber-500"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Flashing Guides</span>
      </Link>

      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
          <Cpu className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-black text-neutral-900 dark:text-white">MS Soft GSM Phone Driver Pack</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            All the phone &amp; flashing USB drivers your PC needs, in one installer.
          </p>
        </div>
      </div>

      {/* Download card */}
      <div className="space-y-5 rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/5 to-transparent p-6 dark:border-amber-500/20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-bold text-neutral-900 dark:text-white">Free download for Windows</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Version {VERSION} · {SIZE} · Windows 10 &amp; 11 (64-bit)
            </p>
          </div>
          <a
            href={DOWNLOAD_URL}
            download
            className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-neutral-950 shadow-lg transition-all hover:bg-amber-400"
          >
            <Download className="h-5 w-5" />
            <span>Download the Driver Pack</span>
          </a>
        </div>
        <p className="flex items-start gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <MonitorCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          Installs the drivers one at a time and shows SUCCESS, FAILED or SKIPPED for each. On Windows 7 SP1 or 8 the installer opens, but some of the newer drivers may not install.
        </p>
      </div>

      {/* What it installs */}
      <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className={sectionClass}>
          <h2 className={headingClass}>
            <CheckCircle2 className="h-4 w-4 text-amber-500" />
            What it sets up
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {INCLUDES.map((item) => (
              <div
                key={item.title}
                className="flex flex-col gap-1 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                  <item.icon className="h-4 w-4 text-amber-500" />
                  {item.title}
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className={sectionClass}>
          <h2 className={headingClass}>
            <Smartphone className="h-4 w-4 text-amber-500" />
            How to use it
          </h2>
          <ol className="space-y-2">
            {STEPS.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm text-neutral-600 dark:text-neutral-400">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className={sectionClass}>
          <h2 className={headingClass}>
            <TriangleAlert className="h-4 w-4 text-amber-500" />
            First-run note
          </h2>
          <p className={bodyClass}>
            Because the installer itself is not code-signed, Windows SmartScreen may show a blue
            &quot;Windows protected your PC&quot; box the first time. Click{' '}
            <strong className="text-neutral-800 dark:text-neutral-200">More info</strong>, then{' '}
            <strong className="text-neutral-800 dark:text-neutral-200">Run anyway</strong>. The bundled
            drivers are digitally signed by their makers, and Windows may still ask you to confirm some of them. The pack never disables Windows
            driver signature enforcement and never bypasses security or activation locks.
          </p>
        </div>

        <div className={sectionClass}>
          <h2 className={headingClass}>
            <MessageCircle className="h-4 w-4 text-amber-500" />
            Need a hand?
          </h2>
          <p className={bodyClass}>
            New to flashing? Start with our free{' '}
            <Link
              href="/learn-to-repair/software-tips?topic=Flashing"
              className="font-semibold text-amber-500 hover:underline"
            >
              Phone Flashing &amp; Chipset guides
            </Link>
            , or message us on WhatsApp{' '}
            <a
              href="https://wa.me/256773944288"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-500 hover:underline"
            >
              +256 773 944 288
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
