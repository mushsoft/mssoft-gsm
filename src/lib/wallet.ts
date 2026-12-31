import 'server-only';
import * as Sentry from '@sentry/nextjs';
import type { WalletTransaction } from '@prisma/client';
import { prisma } from './prisma';
import { notifyCustomerById } from './notifications';
import { getPawapayDeposit, verifyFlutterwaveTransaction } from './paymentGateways';
import { flutterwaveOutcome, pawapayOutcome, type PaymentOutcome } from './paymentOutcome';
import { formatUsdCents } from './walletAmounts';

// Customer wallet: a prepaid USD balance (cents) for unlock-tool purchases.
//
// The balance on Customer.walletBalanceCents only ever changes inside the
// same DB transaction that moves a WalletTransaction to COMPLETED, and only
// if that row was not COMPLETED yet — the same atomic guard markOrderPaid uses —
// so a gateway redelivering its webhook, or an admin approving while a
// webhook arrives, can never credit a top-up twice.

// options.recoverFailed: also accept a FAILED top-up. Only for the webhooks,
// after the gateway itself confirmed the money arrived.
export async function completeTopUp(id: string, options: { recoverFailed?: boolean } = {}): Promise<{ transitioned: boolean }> {
  const topUp = await prisma.$transaction(async (tx) => {
    const moved = await tx.walletTransaction.updateMany({
      where: { id, type: 'TOPUP', status: options.recoverFailed ? { in: ['PENDING', 'FAILED'] } : 'PENDING' },
      // A note on a recovered top-up is the old failure reason.
      data: { status: 'COMPLETED', completedAt: new Date(), ...(options.recoverFailed ? { note: null } : {}) },
    });
    if (moved.count === 0) return null;
    const row = await tx.walletTransaction.findUniqueOrThrow({ where: { id } });
    await tx.customer.update({
      where: { id: row.customerId },
      data: { walletBalanceCents: { increment: row.amountCents } },
    });
    return row;
  });
  if (!topUp) return { transitioned: false };

  await notifyCustomerById(topUp.customerId, {
    title: 'Wallet top-up received',
    body: `${formatUsdCents(topUp.amountCents)} has been added to your MS Soft GSM wallet.`,
    link: '/account/wallet',
  });
  return { transitioned: true };
}

// options.notify: false when the customer is still on the page and already
// sees the failure (e.g. the payment page couldn't be started).
export async function failTopUp(id: string, note?: string, options: { notify?: boolean } = {}): Promise<{ transitioned: boolean }> {
  const moved = await prisma.walletTransaction.updateMany({
    where: { id, type: 'TOPUP', status: 'PENDING' },
    data: { status: 'FAILED', completedAt: new Date(), ...(note ? { note } : {}) },
  });
  if (moved.count === 0) return { transitioned: false };

  if (options.notify !== false) {
    const topUp = await prisma.walletTransaction.findUnique({ where: { id } });
    if (topUp) {
      await notifyCustomerById(topUp.customerId, {
        title: 'Wallet top-up not completed',
        body: `Your ${formatUsdCents(topUp.amountCents)} top-up couldn't be confirmed, so nothing was added to your wallet. If money left your account, message us with the transaction ID and we'll sort it out.`,
        link: '/account/wallet',
      });
    }
  }
  return { transitioned: true };
}

// ---- Gateway webhooks ---------------------------------------------------
// Called from the existing /api/checkout/webhook endpoints (the gateways
// only allow one callback URL each), after they've recognised the payment
// as a wallet top-up rather than an order. Return what the endpoint should
// respond with: 503 asks the gateway to retry later.

export interface WebhookResult {
  status: number;
  body: Record<string, unknown>;
}

const ok: WebhookResult = { status: 200, body: { success: true } };
const retryLater: WebhookResult = {
  status: 503,
  body: { success: false, error: 'Verification temporarily unavailable' },
};

async function applyTopUpOutcome(topUp: WalletTransaction, outcome: PaymentOutcome, gatewayAnswer: object): Promise<WebhookResult> {
  if (outcome === 'paid') {
    await completeTopUp(topUp.id, { recoverFailed: true });
  } else if (outcome === 'failed') {
    await failTopUp(topUp.id);
  } else if (outcome === 'mismatch') {
    // Money may have moved, so leave the top-up alone and get a person to look.
    console.error('Payment does not match the wallet top-up (needs a manual check)', { txRef: topUp.txRef, gatewayAnswer });
    Sentry.captureMessage('Payment does not match the wallet top-up', {
      level: 'error',
      extra: { txRef: topUp.txRef, expectedUgx: topUp.amountUgx },
    });
  }
  // 'pending': wait for the gateway's next call.
  return ok;
}

export async function handleFlutterwaveTopUpWebhook(txRef: string, transactionId: string | number): Promise<WebhookResult> {
  const topUp = await prisma.walletTransaction.findUnique({ where: { txRef } });
  if (!topUp || topUp.type !== 'TOPUP') {
    console.error('Flutterwave webhook received for unknown wallet top-up', { txRef });
    return { status: 404, body: { success: false, error: 'Top-up not found' } };
  }
  // FAILED is still checked: a retry on the same payment page may be paid.
  if (topUp.status === 'COMPLETED') return ok;

  const verification = await verifyFlutterwaveTransaction(transactionId);
  if (verification.kind === 'transient') {
    console.error('Flutterwave verify inconclusive for wallet top-up (left PENDING for retry)', { txRef, reason: verification.reason });
    Sentry.captureMessage('Flutterwave verify inconclusive for wallet top-up', { level: 'error', extra: { txRef, reason: verification.reason } });
    return retryLater;
  }

  const tx = verification.data;
  return applyTopUpOutcome(topUp, flutterwaveOutcome(tx, { txRef: topUp.txRef, amountUgx: topUp.amountUgx }), tx);
}

export async function handlePawapayTopUpWebhook(topUp: WalletTransaction): Promise<WebhookResult> {
  if (topUp.status === 'COMPLETED') return ok;
  const depositId = topUp.paymentReference!;

  const verification = await getPawapayDeposit(depositId);
  if (verification.kind === 'transient') {
    console.error('pawaPay status inconclusive for wallet top-up (left PENDING for retry)', { depositId, reason: verification.reason });
    Sentry.captureMessage('pawaPay status inconclusive for wallet top-up', { level: 'error', extra: { depositId, reason: verification.reason } });
    return retryLater;
  }

  const deposit = verification.data;
  return applyTopUpOutcome(topUp, pawapayOutcome(deposit, { depositId, amountUgx: topUp.amountUgx }), deposit);
}

export function findPawapayTopUp(depositId: string) {
  return prisma.walletTransaction.findFirst({
    where: { paymentReference: depositId, paymentMethod: 'PAWAPAY', type: 'TOPUP' },
  });
}

// Wallet top-up references start with this, so the shared Flutterwave
// webhook can tell them apart from order references ("PH-...").
export const TOPUP_TX_REF_PREFIX = 'WT-';

// Which top-up methods may be offered lives with the checkout's rules.
export { availableTopUpMethods } from './paymentConfig';
export type { PaymentMethod as TopUpPaymentMethod } from './paymentConfig';
