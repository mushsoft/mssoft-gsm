import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/prisma";
import { getOrCreateCustomer } from "@/lib/customerAuth";
import { sendOrderReceivedEmail } from "@/lib/email/orderEmails";
import { markOrderFailed, orderRef } from "@/lib/orderFulfillment";
import { notifyCustomer } from "@/lib/notifications";
import { availableCheckoutMethods, type PaymentMethod } from "@/lib/paymentConfig";
import { rateLimit, getClientIp } from "@/lib/rateLimit";
import { isValidEmail } from "@/lib/validation";

type CheckoutItem = { id: string; quantity: number };

interface CheckoutRequestBody {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  paymentMethod: string;
  paymentReference: string | null;
  items: CheckoutItem[];
  couponCode: string | null;
}

const ALLOWED_PAYMENT_METHODS = ["MOBILE_MONEY", "CARD", "AIRTEL_MONEY", "PAWAPAY"];
// Airtel Money transaction codes look like "MP250101.1234.A56789" — this is
// deliberately loose (just a sane length band) since the exact format isn't
// documented and an admin visually cross-checks it against their Airtel
// Money SMS/app anyway; the point is to stop empty/garbage submissions, not
// to fully validate Airtel's code format.
const PAYMENT_REFERENCE_PATTERN = /^[A-Za-z0-9.-]{6,40}$/;
const FETCH_TIMEOUT_MS = 15_000;

class CheckoutValidationError extends Error {}

function parseCheckoutBody(body: unknown): CheckoutRequestBody {
  if (typeof body !== "object" || body === null) {
    throw new CheckoutValidationError("Request body must be a JSON object");
  }
  const b = body as Record<string, unknown>;

  const customerName = typeof b.customerName === "string" ? b.customerName.trim() : "";
  const customerPhone = typeof b.customerPhone === "string" ? b.customerPhone.trim() : "";
  const customerEmail = typeof b.customerEmail === "string" ? b.customerEmail.trim().toLowerCase() : "";
  const paymentMethod = typeof b.paymentMethod === "string" ? b.paymentMethod.trim() : "";
  const paymentReferenceRaw = typeof b.paymentReference === "string" ? b.paymentReference.trim() : "";

  if (!customerName) throw new CheckoutValidationError("customerName is required");
  if (!customerPhone) throw new CheckoutValidationError("customerPhone is required");
  if (!isValidEmail(customerEmail)) {
    throw new CheckoutValidationError("A valid customerEmail is required");
  }
  if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
    throw new CheckoutValidationError(
      `paymentMethod must be one of: ${ALLOWED_PAYMENT_METHODS.join(", ")}`
    );
  }
  if (paymentMethod === "AIRTEL_MONEY" && !PAYMENT_REFERENCE_PATTERN.test(paymentReferenceRaw)) {
    throw new CheckoutValidationError("A valid Airtel Money transaction ID is required");
  }
  const paymentReference = paymentMethod === "AIRTEL_MONEY" ? paymentReferenceRaw : null;
  if (!Array.isArray(b.items) || b.items.length === 0) {
    throw new CheckoutValidationError("items must be a non-empty array");
  }

  const lines: CheckoutItem[] = b.items.map((raw, index) => {
    if (typeof raw !== "object" || raw === null) {
      throw new CheckoutValidationError(`items[${index}] is invalid`);
    }
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    const quantity = typeof item.quantity === "number" ? item.quantity : NaN;

    if (!id) throw new CheckoutValidationError(`items[${index}].id is required`);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new CheckoutValidationError(`items[${index}].quantity must be a positive integer`);
    }

    return { id, quantity };
  });

  // One line per product, so the stock check below sees the full quantity
  // even if a request lists the same product more than once.
  const quantityById = new Map<string, number>();
  for (const line of lines) {
    quantityById.set(line.id, (quantityById.get(line.id) ?? 0) + line.quantity);
  }
  const items: CheckoutItem[] = [...quantityById].map(([id, quantity]) => ({ id, quantity }));

  const couponCode = typeof b.couponCode === "string" && b.couponCode.trim() ? b.couponCode.trim().toUpperCase() : null;

  return { customerName, customerPhone, customerEmail, paymentMethod, paymentReference, items, couponCode };
}

function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export async function POST(req: Request) {
  const { allowed, retryAfterSeconds } = await rateLimit(`checkout:${getClientIp(req)}`, 10, 10 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: `Too many checkout attempts. Try again in ${retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }

  let checkout: CheckoutRequestBody;
  try {
    checkout = parseCheckoutBody(await req.json());
  } catch (error) {
    const message = error instanceof CheckoutValidationError ? error.message : "Malformed request body";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }

  const flutterwaveSecretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  const pawapayApiToken = process.env.PAWAPAY_API_TOKEN;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
  // Also refuses gateway TEST credentials on the live site, so a sandbox
  // payment can never become a real paid order — see paymentConfig.ts.
  // Airtel Money (admin-confirmed, no gateway) is always available.
  if (!availableCheckoutMethods().includes(checkout.paymentMethod as PaymentMethod)) {
    console.error("Checkout: payment method not available (gateway not configured, or test credentials on the live site)", {
      paymentMethod: checkout.paymentMethod,
    });
    return NextResponse.json(
      { success: false, error: "This payment method isn't available right now. Please choose another." },
      { status: 400 }
    );
  }

  // Price and stock are always derived from the database — client-supplied
  // amounts are never trusted, since a tampered request body could otherwise
  // buy real products for an arbitrary price.
  const txRef = `PH-${crypto.randomUUID()}`;
  // pawaPay requires its own bare UUIDv4 "depositId" (distinct format from
  // txRef's "PH-" prefixed one) — generated upfront so it can be stored on
  // the order at creation time and reused unchanged for the payment-page
  // call below.
  const pawapayDepositId = checkout.paymentMethod === "PAWAPAY" ? crypto.randomUUID() : null;
  // Guest checkout stays fully supported — this only attaches the order to
  // an account when the request happens to carry a valid customer session.
  const customer = await getOrCreateCustomer().catch(() => null);
  let order: Prisma.OrderGetPayload<{ include: { items: { include: { product: { select: { title: true } } } } } }>;

  try {
    // Everything below — the coupon reservation and the order itself — runs
    // in one transaction so they commit or roll back together. Reserving
    // the coupon's usedCount here (not at payment confirmation) is what
    // closes the race where many concurrent checkouts could all read the
    // same not-yet-incremented usedCount and all be allowed the discount;
    // the atomic guarded UPDATE below makes each reservation serialize
    // against the others via Postgres's row lock. If the order never gets
    // paid, markOrderFailed() releases the reservation.
    order = await prisma.$transaction(async (tx) => {
      const productIds = [...new Set(checkout.items.map((item) => item.id))];
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const productById = new Map(products.map((product) => [product.id, product]));

      for (const item of checkout.items) {
        const product = productById.get(item.id);
        if (!product) {
          throw new CheckoutValidationError(`Product ${item.id} could not be found`);
        }
        if (product.price <= 0) {
          throw new CheckoutValidationError(`${product.title} has no price yet. Please ask us on WhatsApp.`);
        }
        if (product.stock < item.quantity) {
          throw new CheckoutValidationError(`${product.title} only has ${product.stock} unit(s) in stock`);
        }
      }

      const subtotal = checkout.items.reduce(
        (sum, item) => sum + productById.get(item.id)!.price * item.quantity,
        0
      );

      let discountAmount = 0;
      let appliedCouponCode: string | null = null;
      if (checkout.couponCode) {
        const reserved = await tx.coupon.updateMany({
          where: {
            code: checkout.couponCode,
            active: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          data: { usedCount: { increment: 1 } },
        });
        if (reserved.count === 0) {
          throw new CheckoutValidationError("This coupon code is not valid or has expired");
        }

        const coupon = await tx.coupon.findUniqueOrThrow({ where: { code: checkout.couponCode } });
        if (coupon.maxUses !== null && coupon.usedCount > coupon.maxUses) {
          // Lost the race for the last remaining use — throwing here rolls
          // back the increment above along with the rest of the transaction.
          throw new CheckoutValidationError("This coupon has reached its usage limit");
        }

        discountAmount =
          coupon.discountType === "PERCENT" ? Math.round(subtotal * (coupon.value / 100)) : coupon.value;
        discountAmount = Math.min(discountAmount, subtotal);
        appliedCouponCode = coupon.code;
      }

      const totalAmount = subtotal - discountAmount;

      return tx.order.create({
        data: {
          customerName: checkout.customerName,
          customerPhone: checkout.customerPhone,
          customerEmail: checkout.customerEmail,
          totalAmount,
          paymentMethod: checkout.paymentMethod,
          paymentReference: pawapayDepositId ?? checkout.paymentReference,
          txRef,
          customerId: customer?.id ?? null,
          couponCode: appliedCouponCode,
          discountAmount,
          items: {
            create: checkout.items.map((item) => ({
              productId: item.id,
              quantity: item.quantity,
              price: productById.get(item.id)!.price,
            })),
          },
        },
        include: { items: { include: { product: { select: { title: true } } } } },
      });
    });
  } catch (error) {
    if (error instanceof CheckoutValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    console.error("Checkout failed while loading products or creating the order", { txRef, error });
    Sentry.captureException(error, { extra: { txRef } });
    return NextResponse.json(
      { success: false, error: "Unable to process your order right now. Please try again." },
      { status: 500 }
    );
  }

  // The order is already committed at this point — an email failure here
  // must never surface as "checkout failed" to the customer, since that
  // would make them retry and create a duplicate order.
  await sendOrderReceivedEmail({
    customerName: checkout.customerName,
    customerEmail: checkout.customerEmail,
    txRef,
    totalAmount: order.totalAmount,
    discountAmount: order.discountAmount ?? 0,
    items: order.items.map((item) => ({ title: item.product.title, quantity: item.quantity, price: item.price })),
  }).catch((error) => console.error("Failed to send order-received email (order already created)", { txRef, error }));
  // Inbox message for logged-in customers (the email above already went out).
  await notifyCustomer(
    { customerId: order.customerId, email: checkout.customerEmail, name: checkout.customerName },
    {
      title: "Order received",
      body:
        checkout.paymentMethod === "AIRTEL_MONEY"
          ? `We've received order ${orderRef(txRef)} (UGX ${order.totalAmount.toLocaleString('en-US')}). We'll confirm your Airtel Money payment shortly.`
          : `We've received order ${orderRef(txRef)} (UGX ${order.totalAmount.toLocaleString('en-US')}). It's waiting for payment confirmation.`,
      link: "/account/orders",
    },
    { email: false }
  );

  // Airtel Money: nothing left to do here — the order sits PENDING until an
  // admin cross-checks checkout.paymentReference against their Airtel Money
  // SMS/app and clicks "Mark as Paid" (see markOrderPaid), same as any other
  // off-platform payment. No paymentUrl means the client redirects straight
  // to the order-confirmation page instead of a Flutterwave hosted page.
  if (checkout.paymentMethod === "AIRTEL_MONEY") {
    return NextResponse.json({ success: true, txRef });
  }

  // Stock is only decremented once pawaPay confirms payment via the webhook
  // (see /api/checkout/webhook/pawapay) — never at initiation, matching the
  // Flutterwave flow below.
  if (checkout.paymentMethod === "PAWAPAY") {
    try {
      const response = await fetchWithTimeout(
        `${process.env.PAWAPAY_BASE_URL || "https://api.pawapay.io"}/v2/paymentpage`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${pawapayApiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            depositId: pawapayDepositId,
            returnUrl: `${baseUrl}/order-confirmation?tx_ref=${txRef}`,
            amountDetails: { amount: String(order.totalAmount), currency: "UGX" },
            // pawaPay requires "country" or "phoneNumber" alongside
            // amountDetails — always Uganda here. phoneNumber itself is
            // deliberately omitted: Ugandan numbers come in inconsistent
            // formats (+256/0/256-prefixed) from the checkout form, and
            // pawaPay's own payment page lets the customer enter/choose
            // their number directly rather than risk rejecting a
            // well-formed order over a malformed MSISDN guess.
            country: "UGA",
            reason: "MS Soft GSM purchase",
          }),
        },
        FETCH_TIMEOUT_MS
      );

      const data = await response.json();

      if (!response.ok || data.status === "REJECTED" || !data.redirectUrl) {
        throw new Error(data?.failureReason?.failureMessage || `pawaPay rejected the payment request (${response.status})`);
      }

      return NextResponse.json({ success: true, paymentUrl: data.redirectUrl, txRef });
    } catch (error) {
      console.error("pawaPay payment page creation failed", { txRef, error });
      Sentry.captureException(error, { extra: { txRef, orderId: order.id } });
      await markOrderFailed(order.id, { notify: false }).catch((releaseError) =>
        console.error("Failed to mark order failed / release coupon after init failure", { txRef, releaseError })
      );
      return NextResponse.json(
        { success: false, error: "Unable to start payment. Please try again." },
        { status: 502 }
      );
    }
  }

  // Stock is only decremented once Flutterwave confirms payment via the
  // webhook (see /api/checkout/webhook) — never at initiation, otherwise an
  // abandoned or failed payment would still lock up real inventory.
  try {
    const response = await fetchWithTimeout(
      "https://api.flutterwave.com/v3/payments",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${flutterwaveSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tx_ref: txRef,
          amount: order.totalAmount,
          currency: "UGX",
          redirect_url: `${baseUrl}/order-confirmation?tx_ref=${txRef}`,
          customer: {
            email: checkout.customerEmail,
            phonenumber: checkout.customerPhone,
            name: checkout.customerName,
          },
          customizations: {
            title: "MS Soft GSM Purchase",
            description: "Payment for phones/spares/tools",
          },
        }),
      },
      FETCH_TIMEOUT_MS
    );

    const data = await response.json();

    if (!response.ok || data.status !== "success" || !data.data?.link) {
      throw new Error(data?.message || `Flutterwave rejected the payment request (${response.status})`);
    }

    return NextResponse.json({ success: true, paymentUrl: data.data.link, txRef });
  } catch (error) {
    console.error("Flutterwave payment initialization failed", { txRef, error });
    Sentry.captureException(error, { extra: { txRef, orderId: order.id } });
    await markOrderFailed(order.id, { notify: false }).catch((releaseError) =>
      console.error("Failed to mark order failed / release coupon after init failure", { txRef, releaseError })
    );
    return NextResponse.json(
      { success: false, error: "Unable to start payment. Please try again." },
      { status: 502 }
    );
  }
}
