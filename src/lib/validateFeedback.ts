// Checks what a visitor typed into the "Send us feedback" form.

export const FEEDBACK_MAX_MESSAGE = 2000;

export interface FeedbackInput {
  name: string;
  email: string;
  rating: number | null;
  message: string;
}

export function parseFeedbackInput(input: unknown): { value?: FeedbackInput; error?: string } {
  if (typeof input !== 'object' || input === null) return { error: 'Malformed request.' };
  const b = input as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  const name = text(b.name).replace(/\s+/g, ' ');
  const email = text(b.email).toLowerCase();
  const message = text(b.message);
  const rawRating = b.rating;

  if (!name || name.length > 80) return { error: 'Please enter your name (up to 80 characters).' };
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address so we can reply.' };
  }
  if (message.length < 5) return { error: 'Please write a little more in your message.' };
  if (message.length > FEEDBACK_MAX_MESSAGE) {
    return { error: `Please keep your message under ${FEEDBACK_MAX_MESSAGE} characters.` };
  }

  let rating: number | null = null;
  if (rawRating !== undefined && rawRating !== null && rawRating !== '') {
    const n = Number(rawRating);
    if (!Number.isInteger(n) || n < 1 || n > 5) return { error: 'Rating must be from 1 to 5 stars.' };
    rating = n;
  }

  return { value: { name, email, rating, message } };
}
