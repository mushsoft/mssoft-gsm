import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/prisma";
import { markOrderPaid, markOrderFailed } from "@/lib/orderFulfillment";
import { pawapayOutcome } from "@/lib/paymentOutcome";
import { findPawapayTopUp, handlePawapayTopUpWebhook } from "@/lib/wallet";

const VERIFY_TIMEOUT_MS = 15_000;

// pawaPay webhook: confirms payment success/failure for orders created by
// /api/checkout with paymentMethod "PAWAPAY". Mirrors the Flutterwave
// webhook's philosophy exactly — the callback body is never trusted
// directly (pawaPay retries/redelivers callbacks, and a forged POST here
// would otherwise mark any order paid); the deposit's status is always
// re-fetched from pawaPay's own Check Deposit Status endpoint before an
// order is ever marked paid.
export async function POST(req: Request) {
  const pawapayApiToken = process.env.PAWAPAY_API_TOKEN;
  if (!pawapayApiToken) {
    console.error("pawaPay webhook misconfigured: PAWAPAY_API_TOKEN is missing");
    return NextResponse.json({ success: false }, { status: 500 });
  }

  const payload = await req.json().catch(() => null);
  const depositId: unknown = payload?.depositId;

  if (typeof depositId !== "string" || !depositId) {
    return NextResponse.json({ success: false, error: "Malformed webhook payload" }, { status: 400 });
  }

  // paymentReference isn't a unique column (it also holds free-text Airtel
  // Money transaction codes an admin cross-checks by hand), so this is
  // scoped to PAWAPAY orders specifically rather than relying on a DB-level
  // uniqueness guarantee.
  const order = await prisma.order.findFirst({ where: { paymentReference: depositId, paymentMethod: "PAWAPAY" } });

  if (!order) {
    // Not an order — it may be a wallet top-up (pawaPay allows one callback
    // URL), verified the same way in src/lib/wallet.ts.
    const topUp = await findPawapayTopUp(depositId);
    if (topUp) {
      const result = await handlePawapayTopUpWebhook(topUp);
      return NextResponse.json(result.body, { status: result.status });
    }
    console.error("pawaPay webhook received for unknown deposit", { depositId });
    return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
  }

  // Cheap fast-path — the real, race-proof guard is the atomic status
  // transition inside markOrderPaid/markOrderFailed below, which is what
  // actually prevents double-processing when pawaPay redelivers this callback.
  // A FAILED order is still checked, in case the payment did go through.
  if (order.paymentStatus === "SUCCESSFUL" || order.paymentStatus === "REFUNDED") {
    return NextResponse.json({ success: true });
  }

  const base = process.env.PAWAPAY_BASE_URL || "https://api.pawapay.io";
  let statusResponse: Response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);
    try {
      statusResponse = await fetch(`${base}/v2/deposits/${depositId}`, {
        headers: { Authorization: `Bearer ${pawapayApiToken}` },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.error("pawaPay status check errored (transient, order left PENDING for retry)", { depositId, error });
    Sentry.captureException(error, { extra: { depositId, txRef: order.txRef } });
    return NextResponse.json({ success: false, error: "Verification temporarily unavailable" }, { status: 503 });
  }

  if (!statusResponse.ok) {
    console.error("pawaPay status check returned a non-2xx (transient, order left PENDING for retry)", {
      depositId,
      status: statusResponse.status,
    });
    Sentry.captureMessage("pawaPay status check returned a non-2xx", {
      level: "error",
      extra: { depositId, status: statusResponse.status },
    });
    return NextResponse.json({ success: false, error: "Verification temporarily unavailable" }, { status: 503 });
  }

  const statusData = await statusResponse.json().catch(() => null);
  const deposit = statusData?.data;

  if (!statusData || statusData.status !== "FOUND" || !deposit) {
    console.error("pawaPay status check response was malformed (transient, order left PENDING for retry)", {
      depositId,
      statusData,
    });
    Sentry.captureMessage("pawaPay status check response was malformed", { level: "error", extra: { depositId } });
    return NextResponse.json({ success: false, error: "Verification temporarily unavailable" }, { status: 503 });
  }

  // From here on the response was well-formed and authoritative.
  const outcome = pawapayOutcome(deposit, { depositId, amountUgx: order.totalAmount });

  if (outcome === "paid") {
    await markOrderPaid(order.id, { recoverFailed: true });
  } else if (outcome === "failed") {
    await markOrderFailed(order.id);
  } else if (outcome === "mismatch") {
    // Money may have moved, so leave the order alone and get a person to look.
    console.error("pawaPay payment does not match the order (needs a manual check)", { depositId, deposit });
    Sentry.captureMessage("pawaPay payment does not match the order", {
      level: "error",
      extra: { depositId, txRef: order.txRef, status: deposit.status, currency: deposit.currency, amount: deposit.amount, expected: order.totalAmount },
    });
  }
  // "pending" (ACCEPTED, PROCESSING, IN_RECONCILIATION...): wait for pawaPay's
  // next callback.

  return NextResponse.json({ success: true });
}
