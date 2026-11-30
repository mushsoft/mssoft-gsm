'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';

export interface ServiceRow {
  id: string;
  device: string;
  title: string;
  priceUsdCents: number;
  description: string;
  requiresOwnershipProof: boolean;
  active: boolean;
  order: number;
}

interface Draft {
  device: string;
  title: string;
  priceUsd: string;
  description: string;
  requiresOwnershipProof: boolean;
  active: boolean;
  order: string;
}

const EMPTY: Draft = { device: '', title: '', priceUsd: '', description: '', requiresOwnershipProof: true, active: true, order: '0' };

const inputClass =
  'w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-600 outline-none focus:border-amber-500/50 disabled:opacity-60';

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

function ServiceForm({
  initial,
  submitLabel,
  onDone,
  onCancel,
}: {
  initial: Draft;
  submitLabel: string;
  onDone: (draft: Draft, reset: () => void) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await onDone(draft, () => setDraft(initial));
    setError(err);
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={draft.device} onChange={(e) => set({ device: e.target.value })} required maxLength={120} placeholder="Device, e.g. iPhone 16" disabled={busy} className={inputClass} />
        <input value={draft.title} onChange={(e) => set({ title: e.target.value })} required maxLength={120} placeholder="Service, e.g. Network / Carrier Unlock (IMEI)" disabled={busy} className={inputClass} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-400">US$</span>
          <input value={draft.priceUsd} onChange={(e) => set({ priceUsd: e.target.value })} required type="number" min="0" step="0.01" placeholder="100" disabled={busy} className={`${inputClass} pl-10`} />
        </div>
        <input value={draft.order} onChange={(e) => set({ order: e.target.value })} type="number" placeholder="Sort order (0 first)" disabled={busy} className={inputClass} />
      </div>
      <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} rows={3} maxLength={1500} placeholder="What the service does and what the customer must provide (e.g. IMEI and proof of ownership)." disabled={busy} className={inputClass} />
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <input type="checkbox" checked={draft.requiresOwnershipProof} onChange={(e) => set({ requiresOwnershipProof: e.target.checked })} disabled={busy} className="h-4 w-4 accent-amber-500" />
          Requires proof of ownership
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
          <input type="checkbox" checked={draft.active} onChange={(e) => set({ active: e.target.checked })} disabled={busy} className="h-4 w-4 accent-amber-500" />
          Active
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-600 dark:text-red-300">{error}</div>
      )}

      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400 disabled:opacity-60">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 px-4 py-2 text-xs font-bold text-neutral-600 dark:text-neutral-300">
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function UnlockServicesManager({ services }: { services: ServiceRow[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function save(url: string, method: 'POST' | 'PATCH', draft: Draft, reset?: () => void): Promise<string | null> {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: draft.device,
        title: draft.title,
        priceUsd: Number(draft.priceUsd),
        description: draft.description,
        requiresOwnershipProof: draft.requiresOwnershipProof,
        active: draft.active,
        order: Number(draft.order) || 0,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data?.success) return data?.error || 'Could not save. Please try again.';
    reset?.();
    setEditingId(null);
    router.refresh();
    return null;
  }

  async function remove(id: string) {
    if (!confirm('Delete this service?')) return;
    setDeletingId(id);
    const res = await fetch(`/api/admin/unlock-services/${id}`, { method: 'DELETE' }).catch(() => null);
    setDeletingId(null);
    if (res?.ok) router.refresh();
    else alert('Could not delete the service.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-neutral-900 dark:text-white">
          <Plus className="h-4 w-4 text-amber-500" />
          Add a service
        </h2>
        <ServiceForm initial={EMPTY} submitLabel="Add Service" onDone={(d, reset) => save('/api/admin/unlock-services', 'POST', d, reset)} />
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-900 dark:text-white">Services ({services.length})</h2>
        {services.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center text-sm text-neutral-500">
            No services yet. Add your first one above.
          </p>
        ) : (
          services.map((s) =>
            editingId === s.id ? (
              <ServiceForm
                key={s.id}
                initial={{
                  device: s.device,
                  title: s.title,
                  priceUsd: (s.priceUsdCents / 100).toString(),
                  description: s.description,
                  requiresOwnershipProof: s.requiresOwnershipProof,
                  active: s.active,
                  order: s.order.toString(),
                }}
                submitLabel="Save Changes"
                onCancel={() => setEditingId(null)}
                onDone={(d) => save(`/api/admin/unlock-services/${s.id}`, 'PATCH', d)}
              />
            ) : (
              <div key={s.id} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-amber-500">{s.device}</span>
                      {!s.active && <span className="rounded bg-neutral-500/10 px-1.5 py-0.5 text-[10px] font-bold text-neutral-500">Hidden</span>}
                      {s.requiresOwnershipProof && (
                        <span className="flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-500">
                          <ShieldCheck className="h-3 w-3" /> Proof required
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-neutral-900 dark:text-white">{s.title}</p>
                    {s.description && <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{s.description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black text-neutral-900 dark:text-white">{fmt(s.priceUsdCents)}</p>
                    <div className="mt-2 flex justify-end gap-1.5">
                      <button onClick={() => setEditingId(s.id)} className="flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5 text-[11px] font-bold text-neutral-600 dark:text-neutral-300 hover:border-amber-500/50 hover:text-amber-500">
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button onClick={() => remove(s.id)} disabled={deletingId === s.id} className="flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 px-2.5 py-1.5 text-[11px] font-bold text-neutral-600 dark:text-neutral-300 hover:border-red-500/50 hover:text-red-400 disabled:opacity-60">
                        {deletingId === s.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />} Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          )
        )}
      </div>
    </div>
  );
}
