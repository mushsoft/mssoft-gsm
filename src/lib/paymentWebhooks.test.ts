// Integration tests of both payment webhooks and the checkout stock check
// against the local `prisma dev` database. Only the gateways' HTTP APIs, the
// signed-in customer and outgoing messages are faked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from './prisma';

const TEST_MARKER = 'WEBHOOK_TEST';
const oversoldAlert = vi.hoisted(() => vi.fn(async () => {}));

vi.mock('@/lib/customerAuth', () => ({ getOrCreateCustomer: async () => null }));
vi.mock('@/lib/notifications', () => ({ notifyCustomer: async () => {}, notifyCustomerById: async () => {} }));
vi.mock('@/lib/email/orderEmails', () => ({
  sendOrderReceivedEmail: async () => {},
  sendPaymentConfirmedEmail: async () => {},
  sendOversoldAlert: oversoldAlert,
}));

const flutterwave = await import('@/app/api/checkout/webhook/route');
const pawapay = await import('@/app/api/checkout/webhook/pawapay/route');
const checkout = await import('@/app/api/checkout/route');

let gatewayData: Record<string, unknown> = {};

beforeEach(() => {
  oversoldAlert.mockClear();
  vi.stubEnv('FLUTTERWAVE_SECRET_KEY', 'key');
  vi.stubEnv('FLUTTERWAVE_WEBHOOK_SECRET_HASH', 'hash');
  vi.stubEnv('PAWAPAY_API_TOKEN', 'token');
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json({ status: String(url).includes('flutterwave') ? 'success' : 'FOUND', data: gatewayData })
  );
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await prisma.order.deleteMany({ where: { customerName: TEST_MARKER } });
  await prisma.product.deleteMany({ where: { title: TEST_MARKER } });
  await prisma.coupon.deleteMany({ where: { code: { startsWith: TEST_MARKER } } });
  await prisma.walletTransaction.deleteMany({ where: { customer: { supabaseUserId: { startsWith: TEST_MARKER } } } });
  await prisma.customer.deleteMany({ where: { supabaseUserId: { startsWith: TEST_MARKER } } });
});

function createProduct(stock: number) {
  return prisma.product.create({
    data: {
      title: TEST_MARKER,
      slug: `webhook-test-${crypto.randomUUID()}`,
      description: 'test',
      price: 5000,
      stock,
      category: 'ACCESSORY',
      brand: 'Test',
      images: [],
    },
  });
}

async function createOrder(options: { stock?: number; couponCode?: string; depositId?: string } = {}) {
  const product = await createProduct(options.stock ?? 5);
  const order = await prisma.order.create({
    data: {
      customerName: TEST_MARKER,
      customerPhone: '+256700000000',
      customerEmail: 'webhook-test@example.com',
      totalAmount: 5000,
      paymentMethod: options.depositId ? 'PAWAPAY' : 'CARD',
      paymentReference: options.depositId ?? null,
      txRef: `PH-${crypto.randomUUID()}`,
      couponCode: options.couponCode ?? null,
      items: { create: [{ productId: product.id, quantity: 1, price: 5000 }] },
    },
  });
  return { order, product };
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://x/api', { method: 'POST', body: JSON.stringify(body), headers });
}

function flutterwaveSays(txRef: string, change: Record<string, unknown>) {
  gatewayData = { status: 'successful', tx_ref: txRef, currency: 'UGX', amount: 5000, ...change };
  return flutterwave.POST(post({ data: { id: 1, tx_ref: txRef } }, { 'verif-hash': 'hash' }));
}

function pawapaySays(depositId: string, status: string) {
  gatewayData = { depositId, status, currency: 'UGX', amount: '5000' };
  return pawapay.POST(post({ depositId }));
}

const statusOf = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).paymentStatus;
const stockOf = async (id: string) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

describe('Flutterwave order webhook', () => {
  it('leaves a pending payment pending, then marks it paid', async () => {
    const { order, product } = await createOrder();
    expect((await flutterwaveSays(order.txRef, { status: 'pending' })).status).toBe(200);
    expect(await statusOf(order.id)).toBe('PENDING');

    await flutterwaveSays(order.txRef, {});
    expect(await statusOf(order.id)).toBe('SUCCESSFUL');
    expect(await stockOf(product.id)).toBe(4);
  });

  it('recovers a failed order when a retry is paid, once, and takes the coupon use back', async () => {
    const coupon = await prisma.coupon.create({
      data: { code: `${TEST_MARKER}_C`, discountType: 'FIXED', value: 1000, usedCount: 1 },
    });
    const couponUses = async () => (await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).usedCount;
    const { order, product } = await createOrder({ couponCode: coupon.code });

    await flutterwaveSays(order.txRef, { status: 'failed' });
    expect(await statusOf(order.id)).toBe('FAILED');
    expect(await couponUses()).toBe(0);

    await flutterwaveSays(order.txRef, {});
    await flutterwaveSays(order.txRef, {});
    expect(await statusOf(order.id)).toBe('SUCCESSFUL');
    expect(await couponUses()).toBe(1);
    expect(await stockOf(product.id)).toBe(4);
  });

  it('does not fail, or accept, an order paid with the wrong amount', async () => {
    const { order } = await createOrder();
    expect((await flutterwaveSays(order.txRef, { amount: 100 })).status).toBe(200);
    expect(await statusOf(order.id)).toBe('PENDING');
  });

  it('never reopens a refunded order', async () => {
    const { order } = await createOrder();
    await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'REFUNDED' } });
    await flutterwaveSays(order.txRef, {});
    expect(await statusOf(order.id)).toBe('REFUNDED');
  });

  it('still rejects a bad signature', async () => {
    const { order } = await createOrder();
    const res = await flutterwave.POST(post({ data: { id: 1, tx_ref: order.txRef } }, { 'verif-hash': 'nope' }));
    expect(res.status).toBe(401);
    expect(await statusOf(order.id)).toBe('PENDING');
  });
});

describe('pawaPay order webhook', () => {
  it('waits on ACCEPTED, fails on FAILED, and recovers on COMPLETED', async () => {
    const depositId = crypto.randomUUID();
    const { order } = await createOrder({ depositId });
    await pawapaySays(depositId, 'ACCEPTED');
    expect(await statusOf(order.id)).toBe('PENDING');
    await pawapaySays(depositId, 'FAILED');
    expect(await statusOf(order.id)).toBe('FAILED');
    await pawapaySays(depositId, 'COMPLETED');
    expect(await statusOf(order.id)).toBe('SUCCESSFUL');
  });
});

describe('wallet top-up webhooks', () => {
  async function createTopUp(paymentMethod: string, paymentReference: string | null = null) {
    const id = crypto.randomUUID();
    const customer = await prisma.customer.create({
      data: { supabaseUserId: `${TEST_MARKER}-${id}`, email: `webhook-test-${id}@example.com` },
    });
    return prisma.walletTransaction.create({
      data: {
        customerId: customer.id,
        type: 'TOPUP',
        amountCents: 125,
        amountUgx: 5000,
        usdRate: 4000,
        paymentMethod,
        paymentReference,
        txRef: `WT-${id}`,
      },
    });
  }
  const read = (id: string) => prisma.walletTransaction.findUniqueOrThrow({ where: { id }, include: { customer: true } });

  it('Flutterwave: waits, fails, then credits a paid retry exactly once', async () => {
    const topUp = await createTopUp('CARD');
    await flutterwaveSays(topUp.txRef, { status: 'pending' });
    expect((await read(topUp.id)).status).toBe('PENDING');
    await flutterwaveSays(topUp.txRef, { status: 'failed' });
    expect((await read(topUp.id)).status).toBe('FAILED');
    await flutterwaveSays(topUp.txRef, {});
    await flutterwaveSays(topUp.txRef, {});
    const row = await read(topUp.id);
    expect(row.status).toBe('COMPLETED');
    expect(row.customer.walletBalanceCents).toBe(125);
  });

  it('pawaPay: waits on ACCEPTED, then credits', async () => {
    const depositId = crypto.randomUUID();
    const topUp = await createTopUp('PAWAPAY', depositId);
    await pawapaySays(depositId, 'ACCEPTED');
    expect((await read(topUp.id)).status).toBe('PENDING');
    await pawapaySays(depositId, 'COMPLETED');
    expect((await read(topUp.id)).customer.walletBalanceCents).toBe(125);
  });
});

describe('stock', () => {
  const buy = (items: { id: string; quantity: number }[]) =>
    checkout.POST(
      post({
        customerName: TEST_MARKER,
        customerPhone: '+256700000000',
        customerEmail: 'webhook-test@example.com',
        paymentMethod: 'AIRTEL_MONEY',
        paymentReference: 'MP123456',
        items,
      })
    );

  it('checks the total when a product is listed twice', async () => {
    const product = await createProduct(3);
    const line = { id: product.id, quantity: 2 };
    expect((await buy([line, line])).status).toBe(400);

    expect((await buy([line, { ...line, quantity: 1 }])).status).toBe(200);
    const items = await prisma.orderItem.findMany({ where: { productId: product.id } });
    expect(items.map((item) => item.quantity)).toEqual([3]);
  });

  it('keeps both payments for the last item and alerts the shop', async () => {
    const { order, product } = await createOrder({ stock: 0 });
    await flutterwaveSays(order.txRef, {});
    expect(await statusOf(order.id)).toBe('SUCCESSFUL');
    expect(await stockOf(product.id)).toBe(-1);
    expect(oversoldAlert).toHaveBeenCalledWith({ txRef: order.txRef, items: [{ title: TEST_MARKER, short: 1 }] });
  });

  it('sends no alert when there was enough stock', async () => {
    const { order } = await createOrder({ stock: 1 });
    await flutterwaveSays(order.txRef, {});
    expect(oversoldAlert).not.toHaveBeenCalled();
  });
});
