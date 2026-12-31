import type { FlutterwaveTransaction, PawapayDeposit } from './paymentGateways';

// What a gateway's own verify/status API told us about a payment, shared by
// the order and wallet top-up webhooks.
//
//  - paid:     the money arrived, in full and in UGX.
//  - failed:   the gateway explicitly says this attempt failed. Not always the
//              end: Flutterwave lets a customer try again on the same payment
//              page, so a later attempt can still turn out paid.
//  - pending:  no final answer yet, or a status we don't recognise. Never
//              treated as failed; the gateway calls back when it settles.
//  - mismatch: money may have moved, but the reference, currency or amount
//              isn't what we asked for. A person has to look at it, so the
//              customer must not be told that nothing was charged.
export type PaymentOutcome = 'paid' | 'failed' | 'pending' | 'mismatch';

function coversAmount(paid: number, expectedUgx: number | null): boolean {
  return expectedUgx !== null && Number.isFinite(paid) && paid >= expectedUgx;
}

export function flutterwaveOutcome(
  tx: FlutterwaveTransaction,
  expected: { txRef: string; amountUgx: number | null }
): PaymentOutcome {
  if (tx.tx_ref !== expected.txRef) return 'mismatch';
  if (tx.status === 'successful') {
    const inFull = tx.currency === 'UGX' && typeof tx.amount === 'number' && coversAmount(tx.amount, expected.amountUgx);
    return inFull ? 'paid' : 'mismatch';
  }
  return tx.status === 'failed' ? 'failed' : 'pending';
}

export function pawapayOutcome(
  deposit: PawapayDeposit,
  expected: { depositId: string; amountUgx: number | null }
): PaymentOutcome {
  if (deposit.depositId !== expected.depositId) return 'mismatch';
  if (deposit.status === 'COMPLETED') {
    const inFull = deposit.currency === 'UGX' && coversAmount(Number(deposit.amount), expected.amountUgx);
    return inFull ? 'paid' : 'mismatch';
  }
  return deposit.status === 'FAILED' ? 'failed' : 'pending';
}
