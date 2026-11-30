export class UnlockServiceValidationError extends Error {}

const MAX_SHORT = 120;
const MAX_DESC = 1500;

export interface UnlockServiceInput {
  device: string;
  title: string;
  priceUsdCents: number;
  description: string;
  requiresOwnershipProof: boolean;
  active: boolean;
  order: number;
}

// Wording we will not list, because it describes bypassing an active
// Activation Lock / iCloud lock rather than a legitimate unlock. Caught here
// so it can never reach the catalogue, whoever types it.
const BLOCKED = /\b(bypass|icloud\s*lock|activation\s*lock|passcode\s*bypass|hello\s*screen|frp\s*bypass|unlock\s*stolen|blacklist\s*remov)/i;

export function parseUnlockServiceInput(input: unknown): UnlockServiceInput {
  if (typeof input !== 'object' || input === null) {
    throw new UnlockServiceValidationError('Request body must be a JSON object');
  }
  const b = input as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  const device = text(b.device).replace(/\s+/g, ' ');
  const title = text(b.title).replace(/\s+/g, ' ');
  const description = text(b.description);
  const priceDollars = typeof b.priceUsd === 'number' ? b.priceUsd : Number(b.priceUsd);
  const requiresOwnershipProof = b.requiresOwnershipProof !== false;
  const active = b.active !== false;
  const order = Number.isFinite(Number(b.order)) ? Math.trunc(Number(b.order)) : 0;

  if (!device || device.length > MAX_SHORT) throw new UnlockServiceValidationError('Enter the device (up to 120 characters).');
  if (!title || title.length > MAX_SHORT) throw new UnlockServiceValidationError('Enter the service title (up to 120 characters).');
  if (description.length > MAX_DESC) throw new UnlockServiceValidationError(`Description must be ${MAX_DESC} characters or fewer.`);
  if (!Number.isFinite(priceDollars) || priceDollars < 0 || priceDollars > 100000) {
    throw new UnlockServiceValidationError('Enter a valid USD price.');
  }
  if (BLOCKED.test(`${device} ${title} ${description}`)) {
    throw new UnlockServiceValidationError(
      'This service cannot be listed: it describes bypassing an active Activation Lock or iCloud lock. List only legitimate unlocks done with the owner’s proof.'
    );
  }

  return {
    device,
    title,
    priceUsdCents: Math.round(priceDollars * 100),
    description,
    requiresOwnershipProof,
    active,
    order,
  };
}

export function formatServiceUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}
