import { describe, expect, it } from 'vitest';
import { flutterwaveOutcome, pawapayOutcome } from './paymentOutcome';

describe('flutterwaveOutcome', () => {
  const expected = { txRef: 'PH-1', amountUgx: 5000 };
  const tx = { status: 'successful', tx_ref: 'PH-1', currency: 'UGX', amount: 5000 };

  it.each([
    ['paid in full', {}, 'paid'],
    ['overpaid', { amount: 6000 }, 'paid'],
    ['explicitly failed', { status: 'failed' }, 'failed'],
    ['still pending', { status: 'pending' }, 'pending'],
    ['a status we do not know', { status: 'something-new' }, 'pending'],
    ['underpaid', { amount: 4999 }, 'mismatch'],
    ['wrong currency', { currency: 'USD' }, 'mismatch'],
    ['another payment', { tx_ref: 'PH-2' }, 'mismatch'],
    ['another payment that failed', { tx_ref: 'PH-2', status: 'failed' }, 'mismatch'],
  ])('%s', (_name, change, outcome) => {
    expect(flutterwaveOutcome({ ...tx, ...change }, expected)).toBe(outcome);
  });

  it('never counts as paid when we have no expected amount', () => {
    expect(flutterwaveOutcome(tx, { txRef: 'PH-1', amountUgx: null })).toBe('mismatch');
  });
});

describe('pawapayOutcome', () => {
  const expected = { depositId: 'd1', amountUgx: 5000 };
  const deposit = { depositId: 'd1', status: 'COMPLETED', currency: 'UGX', amount: '5000' };

  it.each([
    ['paid in full', {}, 'paid'],
    ['explicitly failed', { status: 'FAILED' }, 'failed'],
    ['accepted', { status: 'ACCEPTED' }, 'pending'],
    ['processing', { status: 'PROCESSING' }, 'pending'],
    ['in reconciliation', { status: 'IN_RECONCILIATION' }, 'pending'],
    ['underpaid', { amount: '4999' }, 'mismatch'],
    ['unreadable amount', { amount: 'abc' }, 'mismatch'],
    ['another deposit', { depositId: 'd2' }, 'mismatch'],
  ])('%s', (_name, change, outcome) => {
    expect(pawapayOutcome({ ...deposit, ...change }, expected)).toBe(outcome);
  });
});
