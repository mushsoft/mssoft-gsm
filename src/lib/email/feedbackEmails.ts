import 'server-only';
import { getEmailFrom, getResendClient, isEmailConfigured } from './resend';
import { SITE_URL, productLink } from '../siteLinks';
import { festiveEmailLine } from '../season';

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const button = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:#f59e0b;color:#000;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:13px;">${label}</a>`;

export interface ReviewRequestEmailData {
  customerName: string;
  customerEmail: string;
  orderRef: string;
  items: { title: string; slug: string }[];
}

/**
 * Sent to the customer when an admin marks their order Completed: thanks
 * them and asks them to rate what they bought, one link per product.
 */
export async function sendReviewRequestEmail(data: ReviewRequestEmailData): Promise<void> {
  if (!isEmailConfigured()) {
    console.warn('Review request email not sent (RESEND_API_KEY/EMAIL_FROM not configured):', data.orderRef);
    return;
  }

  // One row per distinct product, in case the same item appears twice.
  const seen = new Set<string>();
  const rows = data.items
    .filter((item) => !seen.has(item.slug) && seen.add(item.slug))
    .map(
      (item) => `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #e5e5e5;font-size:14px;">${escapeHtml(item.title)}</td>
          <td style="padding:10px 0;border-bottom:1px solid #e5e5e5;text-align:right;white-space:nowrap;">
            ${button(`${productLink(item.slug)}#reviews`, 'Rate this item')}
          </td>
        </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#171717;">
      <h1 style="font-size:18px;">Thank you for your order</h1>
      <p style="font-size:14px;line-height:1.5;">
        Hi ${escapeHtml(data.customerName)}, order ${escapeHtml(data.orderRef)} is complete. How did we do?
        A quick star rating helps other customers and helps us improve.
      </p>
      <table style="width:100%;border-collapse:collapse;">${rows}</table>
      <p style="margin-top:20px;font-size:14px;line-height:1.5;">
        Anything we could do better, or a problem with your order? Reply to this email or
        <a href="${SITE_URL}/contact#feedback" style="color:#d97706;font-weight:bold;">send us feedback</a>.
      </p>
      ${festiveEmailLine()}
      <p style="margin-top:24px;font-size:11px;color:#737373;">MS Soft GSM, Kampala</p>
    </div>`;

  const shopInbox = process.env.SHOP_NOTIFICATION_EMAIL;
  try {
    await getResendClient().emails.send({
      from: getEmailFrom(),
      to: data.customerEmail,
      ...(shopInbox ? { replyTo: shopInbox } : {}),
      subject: `How was your order? (${data.orderRef})`,
      html,
    });
  } catch (error) {
    // Never fail the status change this is attached to.
    console.error('Failed to send review request email', { orderRef: data.orderRef, error });
  }
}

export interface FeedbackNotificationData {
  id: string;
  name: string;
  email: string;
  rating: number | null;
  message: string;
  signedIn: boolean;
}

/** Tells the shop a visitor sent feedback. Replying goes straight to the visitor. */
export async function sendFeedbackNotification(data: FeedbackNotificationData): Promise<void> {
  const to = process.env.SHOP_NOTIFICATION_EMAIL;
  if (!to || !isEmailConfigured()) {
    console.warn('Feedback notification not sent (SHOP_NOTIFICATION_EMAIL/RESEND_API_KEY/EMAIL_FROM not configured):', data.id);
    return;
  }

  const stars = data.rating ? `${'★'.repeat(data.rating)}${'☆'.repeat(5 - data.rating)} (${data.rating}/5)` : 'No rating given';
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#171717;">
      <h1 style="font-size:18px;">New feedback</h1>
      <p style="font-size:14px;line-height:1.5;">
        <strong>${escapeHtml(data.name)}</strong> (${escapeHtml(data.email)})${data.signedIn ? ', signed in' : ''}
      </p>
      <p style="font-size:16px;color:#d97706;margin:8px 0;">${stars}</p>
      <p style="font-size:14px;line-height:1.5;background:#f5f5f5;padding:12px;border-radius:8px;white-space:pre-wrap;">${escapeHtml(data.message)}</p>
      <p style="margin-top:16px;font-size:13px;">Reply to this email to answer them directly.</p>
      <p style="margin-top:8px;">${button(`${SITE_URL}/admin/feedback`, 'Open all feedback')}</p>
    </div>`;

  try {
    await getResendClient().emails.send({
      from: getEmailFrom(),
      to,
      replyTo: data.email,
      subject: `Feedback from ${data.name}${data.rating ? ` (${data.rating}/5)` : ''}`,
      html,
    });
  } catch (error) {
    console.error('Failed to send feedback notification email', { id: data.id, error });
  }
}
