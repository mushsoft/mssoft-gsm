import { ShieldCheck } from 'lucide-react';
import { requireAdminPage } from '@/lib/adminAuth';
import { prisma } from '@/lib/prisma';
import AutoRefresh from '@/components/AutoRefresh';
import AdminNav from '@/components/admin/AdminNav';
import LogoutButton from '@/components/admin/LogoutButton';
import UnlockServicesManager from '@/components/admin/UnlockServicesManager';

export default async function AdminUnlockServicesPage() {
  await requireAdminPage();

  const services = await prisma.unlockService.findMany({ orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] });

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <AutoRefresh intervalMs={15000} />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-neutral-900 dark:text-white">Unlock Services</h1>
            <p className="text-xs text-neutral-500">Legitimate unlock and software services, priced in US dollars.</p>
          </div>
        </div>
        <LogoutButton />
      </div>

      <AdminNav />

      <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-neutral-600 dark:text-neutral-300">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        <p>
          List only legitimate unlocks: official IMEI network unlock, or lock removal done through the owner proving
          the device is theirs. Wording that bypasses an active Activation Lock or iCloud lock is refused automatically.
        </p>
      </div>

      <UnlockServicesManager services={services} />
    </main>
  );
}
