import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreateCustomer } from '@/lib/customerAuth';
import { getClientIp, rateLimit } from '@/lib/rateLimit';
import { parseFeedbackInput } from '@/lib/validateFeedback';
import { sendFeedbackNotification } from '@/lib/email/feedbackEmails';

// Public: anyone can send feedback, signed in or not.
export async function POST(req: Request) {
  const { allowed, retryAfterSeconds } = await rateLimit(`feedback:${getClientIp(req)}`, 5, 10 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: `Too many messages. Please try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.` },
      { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
    );
  }

  const body = await req.json().catch(() => null);

  // Hidden field real visitors never see. Bots that fill it get a fake
  // success, so they have no reason to try again.
  if (body && typeof body.website === 'string' && body.website.trim()) {
    return NextResponse.json({ success: true });
  }

  const { value, error } = parseFeedbackInput(body);
  if (!value) return NextResponse.json({ success: false, error }, { status: 400 });

  const customer = await getOrCreateCustomer().catch(() => null);

  try {
    const saved = await prisma.feedback.create({ data: { ...value, customerId: customer?.id ?? null } });
    await sendFeedbackNotification({ id: saved.id, ...value, signedIn: Boolean(customer) });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Failed to save feedback', err);
    return NextResponse.json({ success: false, error: 'Could not send your message. Please try again.' }, { status: 500 });
  }
}
