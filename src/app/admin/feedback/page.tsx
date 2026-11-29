import { Mail, MessageSquare, Star } from 'lucide-react';
import { requireAdminPage } from '@/lib/adminAuth';
import { prisma } from '@/lib/prisma';
import AutoRefresh from '@/components/AutoRefresh';
import AdminNav from '@/components/admin/AdminNav';
import LogoutButton from '@/components/admin/LogoutButton';
import { formatDate } from '@/lib/formatDate';

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-3.5 w-3.5 ${n <= rating ? 'fill-amber-500 text-amber-500' : 'text-neutral-300 dark:text-neutral-700'}`} />
      ))}
    </div>
  );
}

export default async function AdminFeedbackPage() {
  await requireAdminPage();

  const feedback = await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  const rated = feedback.filter((f) => f.rating);
  const average = rated.length ? rated.reduce((sum, f) => sum + (f.rating ?? 0), 0) / rated.length : null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <AutoRefresh intervalMs={15000} />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-neutral-900 dark:text-white">Feedback</h1>
            <p className="text-xs text-neutral-500">
              {feedback.length} messages
              {average !== null && ` · average ${average.toFixed(1)} of 5 from ${rated.length} ratings`}
            </p>
          </div>
        </div>
        <LogoutButton />
      </div>

      <AdminNav />

      {feedback.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-8 text-center text-sm text-neutral-500">
          No feedback yet. Messages from the form on the Contact page appear here and in your email.
        </p>
      ) : (
        <div className="space-y-3">
          {feedback.map((f) => (
            <div key={f.id} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-neutral-900 dark:text-white">
                    {f.name}
                    {f.customerId && <span className="ml-2 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-500">Account</span>}
                  </p>
                  <p className="text-xs text-neutral-500">{f.email} · {formatDate(f.createdAt)}</p>
                </div>
                {f.rating ? <Stars rating={f.rating} /> : <span className="text-[10px] text-neutral-400">No rating</span>}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">{f.message}</p>
              <a
                href={`mailto:${f.email}?subject=${encodeURIComponent('Re: your feedback to MS Soft GSM')}`}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:border-amber-500/50 hover:text-amber-500"
              >
                <Mail className="h-3.5 w-3.5" />
                Reply by email
              </a>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
