import * as Sentry from '@sentry/nextjs';
import { prisma } from './prisma';
import { sendOversoldAlert, sendPaymentConfirmedEmail } from './email/orderEmails';
import { notifyCustomer } from './notifications';

// Shared by the Flutterwave webhook (automatic) and the admin "Mark as
// Paid"/"Mark as Failed" actions (manual, e.g. cash/in-person payments or
// cancelling a stuck order) so the atomic status-transition + stock/coupon
// logic never drifts between paths.
//
// The status transition itself is the concurrency guard: `updateMany` with
// `paymentStatus: 'PENDING'` in the WHERE clause only ever affects a row
// once — a second concurrent call (Flutterwave webhook retry racing an
// admin click, or two webhook deliveries for the same payment) sees
// `count === 0` and becomes a safe no-op instead of double-decrementing
// stock, double-sending emails, or double-touching the coupon. Everything
// happens inside one interactive transaction so the guard and its
// consequences (stock decrement, coupon release) commit or roll back
// together — never partially applied.

// options.recoverFailed: also accept a FAILED order. Only for the webhooks,
// after the gateway itself confirmed the money arrived (the customer retried
// on the same payment page, or an earlier answer was wrong).
export async function markOrderPaid(
  orderId: string,
  options: { recoverFailed?: boolean } = {}
): Promise<{ transitioned: boolean }> {
  // Products that were sold to someone else before this payment arrived.
  const oversold: { title: string; short: number }[] = [];
  const order = await prisma.$transaction(async (tx) => {
    const updateResult = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: 'PENDING' },
      data: { paymentStatus: 'SUCCESSFUL' },
    });
    let recovered = false;
    if (updateResult.count === 0 && options.recoverFailed) {
      const recovery = await tx.order.updateMany({
        where: { id: orderId, paymentStatus: 'FAILED' },
        data: { paymentStatus: 'SUCCESSFUL' },
      });
      recovered = recovery.count > 0;
    }
    if (updateResult.count === 0 && !recovered) return null;

    const fullOrder = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { include: { product: true } } },
    });

    // Sequential, not Promise.all — concurrent Prisma queries over the
    // shared pooled connection have triggered a Postgres protocol error in
    // this environment (see ReviewsSection.tsx, adminDashboard.ts).
    for (const item of fullOrder.items) {
      const product = await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
      // The customer has already paid, so the order stands. Stock is left
      // negative on purpose: it's how many are owed, and a refund's restock
      // brings it back to the right number.
      if (product.stock < 0) {
        oversold.push({ title: product.title, short: Math.min(item.quantity, -product.stock) });
      }
    }

    // markOrderFailed gave this order's coupon use back; take it again.
    if (recovered && fullOrder.couponCode) {
      await tx.coupon.update({ where: { code: fullOrder.couponCode }, data: { usedCount: { increment: 1 } } });
    }

    return fullOrder;
  });

  if (!order) return { transitioned: false };

  if (oversold.length > 0) {
    console.error('Paid order needs more stock than the shop has', { orderId, oversold });
    Sentry.captureMessage('Paid order needs more stock than the shop has', {
      level: 'warning',
      extra: { orderId, txRef: order.txRef, oversold },
    });
    await sendOversoldAlert({ txRef: order.txRef, items: oversold });
  }

  // The order is already committed as paid at this point — an email
  // failure here (Resend hiccup, bad key) must never look like the payment
  // itself failed. Log and move on.
  await sendPaymentConfirmedEmail({
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    txRef: order.txRef,
    totalAmount: order.totalAmount,
    discountAmount: order.discountAmount ?? undefined,
    items: order.items.map((item) => ({ title: item.product.title, quantity: item.quantity, price: item.price })),
  }).catch((error) =>
    console.error('Failed to send payment-confirmed email (order already marked paid)', { orderId, error })
  );
  // Inbox message only — the payment-confirmed email above already went out.
  await notifyCustomer(
    { customerId: order.customerId, email: order.customerEmail, name: order.customerName },
    {
      title: 'Payment confirmed',
      body: `We've received your payment of UGX ${order.totalAmount.toLocaleString('en-US')} for order ${orderRef(order.txRef)} and are preparing it.`,
      link: '/account/orders',
    },
    { email: false }
  );

  return { transitioned: true };
}

// Short, readable order reference for messages ("PH-1a2b3c4d").
export function orderRef(txRef: string): string {
  return txRef.slice(0, 11).toUpperCase();
}

// Releases a coupon reservation made at checkout time (see /api/checkout)
// when an order that used it never ends up paid — an abandoned or declined
// payment shouldn't permanently burn a limited-use code.
// options.notify: false when the customer is still on the checkout page and
// already sees the failure (e.g. the payment page couldn't be started).
export async function markOrderFailed(orderId: string, options: { notify?: boolean } = {}): Promise<{ transitioned: boolean }> {
  const order = await prisma.$transaction(async (tx) => {
    const updateResult = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: 'PENDING' },
      data: { paymentStatus: 'FAILED' },
    });
    if (updateResult.count === 0) return null;

    const failed = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (failed.couponCode) {
      await tx.coupon.update({ where: { code: failed.couponCode }, data: { usedCount: { decrement: 1 } } });
    }
    return failed;
  });

  if (!order) return { transitioned: false };
  if (options.notify !== false) {
    await notifyCustomer(
      { customerId: order.customerId, email: order.customerEmail, name: order.customerName },
      {
        title: 'Payment not completed',
        body: `We couldn't confirm payment for order ${orderRef(order.txRef)}, so it hasn't gone through. If money left your account, message us with the transaction ID and we'll sort it out. Otherwise you can place the order again any time.`,
        link: '/account/orders',
      }
    );
  }
  return { transitioned: true };
}

// Admin-only: reverses a confirmed payment. Restocks the items (mirroring
// the decrement markOrderPaid applied) but deliberately does NOT release
// the coupon reservation — the discount was genuinely redeemed once, a
// later refund doesn't retroactively free up that use.
export async function markOrderRefunded(orderId: string): Promise<{ transitioned: boolean }> {
  const order = await prisma.$transaction(async (tx) => {
    const updateResult = await tx.order.updateMany({
      where: { id: orderId, paymentStatus: 'SUCCESSFUL' },
      data: { paymentStatus: 'REFUNDED' },
    });
    if (updateResult.count === 0) return null;

    const fullOrder = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });

    for (const item of fullOrder.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    return fullOrder;
  });

  if (!order) return { transitioned: false };
  await notifyCustomer(
    { customerId: order.customerId, email: order.customerEmail, name: order.customerName },
    {
      title: 'Order refunded',
      body: `Order ${orderRef(order.txRef)} has been refunded (UGX ${order.totalAmount.toLocaleString('en-US')}).`,
      link: '/account/orders',
    }
  );
  return { transitioned: true };
}
