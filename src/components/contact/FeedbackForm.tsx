'use client';

import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Send, Star } from 'lucide-react';

const inputClass =
  'w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-600 outline-none focus:border-amber-500/50 disabled:opacity-60';

export default function FeedbackForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // hidden from people, filled by bots
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message, rating: rating || null, website }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setError(data.error || 'Could not send your message. Please try again.');
        return;
      }
      setSent(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
        <div>
          <p className="text-sm font-bold text-neutral-900 dark:text-white">Thank you, your feedback has been sent.</p>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            If you asked a question, we will reply to {email}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
      <div>
        <span id="feedback-rating-label" className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-neutral-500">
          How was your experience? (optional)
        </span>
        <div className="flex gap-1" role="group" aria-labelledby="feedback-rating-label">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n === rating ? 0 : n)}
              onMouseEnter={() => setHoverRating(n)}
              onMouseLeave={() => setHoverRating(0)}
              disabled={sending}
              aria-label={`${n} star${n === 1 ? '' : 's'}`}
            >
              <Star
                className={`h-6 w-6 ${
                  n <= (hoverRating || rating) ? 'fill-amber-500 text-amber-500' : 'text-neutral-300 dark:text-neutral-700'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Your name" aria-label="Your name" autoComplete="name" disabled={sending} className={inputClass} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" maxLength={160} placeholder="Your email" aria-label="Your email" autoComplete="email" disabled={sending} className={inputClass} />
      </div>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        required
        minLength={5}
        maxLength={2000}
        rows={4}
        placeholder="Tell us what went well, what we can do better, or ask a question..."
        aria-label="Your message"
        disabled={sending}
        className={inputClass}
      />
      <input
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        name="website"
      />

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={sending}
        className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        Send Feedback
      </button>
    </form>
  );
}
