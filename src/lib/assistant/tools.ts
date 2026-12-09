import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { prisma } from '../prisma';
import { startOfEatDay } from '../eatDate';
import { hasPrice } from '../price';

// Read-only database tools the admin assistant may call. Nothing here writes,
// deletes or changes anything: the assistant can only look things up. Each
// result is kept small and bounded so a single answer never pulls the whole
// catalogue into the model.

const LOW_STOCK = 5;
const MAX_ROWS = 50;

function clampLimit(n: unknown, fallback = 20): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v) || v < 1) return fallback;
  return Math.min(Math.trunc(v), MAX_ROWS);
}

function clampDays(n: unknown, fallback = 30): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v) || v < 1) return fallback;
  return Math.min(Math.trunc(v), 365);
}

const ugx = (n: number) => (hasPrice(n) ? `UGX ${n.toLocaleString('en-US')}` : 'Ask for price');
const usd = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const ASSISTANT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_products',
    description:
      'Search the shop catalogue (phones, screens, spare parts, accessories, tools, etc). Returns matching products with price in UGX and current stock. Use this for any question about what is in stock, prices, or a specific model.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Text to match in the product title, brand or model, e.g. "iPhone 12 screen" or "Samsung battery".' },
        category: { type: 'string', enum: ['PHONE', 'ACCESSORY', 'SPARE_PART', 'REPAIR_TOOL', 'KIDS_TAB', 'LAPTOP'], description: 'Optional category filter.' },
        subcategory: { type: 'string', description: 'Optional subcategory, e.g. SCREEN, BATTERY, CHARGER.' },
        inStockOnly: { type: 'boolean', description: 'If true, only products with stock above 0.' },
        unpricedOnly: { type: 'boolean', description: 'If true, only products with no price set (shown as "Ask for price").' },
        limit: { type: 'number', description: 'Max rows, 1 to 50. Default 20.' },
      },
    },
  },
  {
    name: 'inventory_summary',
    description: 'Overall stock health: total products, how many are out of stock, how many are low (5 or fewer), and how many have no price set. Plus the lowest-stock items.',
    input_schema: { type: 'object', additionalProperties: false, properties: {} },
  },
  {
    name: 'sales_summary',
    description: 'Sales over the last N days: paid revenue in UGX, number of paid orders, number of pending orders, and the best-selling products by units. Use for "how are sales", revenue and best-seller questions.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: { days: { type: 'number', description: 'How many days back. Default 30.' } },
    },
  },
  {
    name: 'list_orders',
    description: 'Recent orders, newest first, optionally filtered by payment status or fulfillment status. Returns reference, customer, total UGX, both statuses and date.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        paymentStatus: { type: 'string', enum: ['PENDING', 'SUCCESSFUL', 'FAILED', 'REFUNDED'] },
        fulfillmentStatus: { type: 'string', enum: ['PROCESSING', 'READY', 'COMPLETED', 'CANCELLED'] },
        days: { type: 'number', description: 'Only orders from the last N days.' },
        limit: { type: 'number', description: 'Max rows, 1 to 50. Default 20.' },
      },
    },
  },
  {
    name: 'get_order',
    description: 'Full detail of one order, including the items bought, looked up by its reference (txRef) or id.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['reference'],
      properties: { reference: { type: 'string', description: 'The order reference (txRef) or id.' } },
    },
  },
  {
    name: 'tool_orders_summary',
    description: 'Software and unlock tool orders (paid from customer wallets, priced in USD): count and total USD over the last N days, broken down by status, with the most recent ones.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: { days: { type: 'number', description: 'How many days back. Default 30.' } },
    },
  },
  {
    name: 'wallet_summary',
    description: 'Customer wallet overview: total number of customers, how many have a balance, the combined wallet balance in USD, and top-ups still waiting for you to approve (with the payment method).',
    input_schema: { type: 'object', additionalProperties: false, properties: {} },
  },
  {
    name: 'list_feedback',
    description: 'Recent customer feedback from the Contact page form, newest first, with star rating and message.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: { limit: { type: 'number', description: 'Max rows, 1 to 50. Default 10.' } },
    },
  },
];

type ToolResult = Record<string, unknown>;

// Each executor returns a plain object; the loop JSON-stringifies it as the
// tool result. Errors are caught by the caller and returned as tool errors.
const EXECUTORS: Record<string, (input: Record<string, unknown>) => Promise<ToolResult>> = {
  async search_products(input) {
    const limit = clampLimit(input.limit);
    const query = typeof input.query === 'string' ? input.query.trim() : '';
    const where: Record<string, unknown> = {};
    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { brand: { contains: query, mode: 'insensitive' } },
        { modelName: { contains: query, mode: 'insensitive' } },
      ];
    }
    if (typeof input.category === 'string') where.category = input.category;
    if (typeof input.subcategory === 'string') where.subcategory = input.subcategory.toUpperCase();
    if (input.inStockOnly === true) where.stock = { gt: 0 };
    if (input.unpricedOnly === true) where.price = 0;

    const rows = await prisma.product.findMany({
      where,
      orderBy: [{ stock: 'desc' }, { title: 'asc' }],
      take: limit,
      select: { title: true, brand: true, category: true, subcategory: true, price: true, stock: true, slug: true },
    });
    const total = await prisma.product.count({ where });
    return {
      shown: rows.length,
      totalMatching: total,
      note: total > rows.length ? `Showing ${rows.length} of ${total}. Narrow the query for more specific results.` : undefined,
      products: rows.map((p) => ({
        title: p.title,
        brand: p.brand,
        category: p.category,
        subcategory: p.subcategory,
        price: ugx(p.price),
        stock: p.stock,
        link: `https://www.mssoft-gsm.com/shop/product/${p.slug}`,
      })),
    };
  },

  async inventory_summary() {
    const totalProducts = await prisma.product.count();
    const outOfStock = await prisma.product.count({ where: { stock: 0 } });
    const lowStock = await prisma.product.count({ where: { stock: { gt: 0, lte: LOW_STOCK } } });
    const unpriced = await prisma.product.count({ where: { price: 0 } });
    const stockAgg = await prisma.product.aggregate({ _sum: { stock: true } });
    const lowest = await prisma.product.findMany({
      where: { stock: { lte: LOW_STOCK } },
      orderBy: { stock: 'asc' },
      take: 20,
      select: { title: true, stock: true },
    });
    return {
      totalProducts,
      totalStockUnits: stockAgg._sum.stock ?? 0,
      outOfStock,
      lowStock,
      unpriced,
      lowestStockItems: lowest.map((p) => ({ title: p.title, stock: p.stock })),
    };
  },

  async sales_summary(input) {
    const days = clampDays(input.days);
    const since = startOfEatDay(days - 1);
    const revenueAgg = await prisma.order.aggregate({ where: { paymentStatus: 'SUCCESSFUL', createdAt: { gte: since } }, _sum: { totalAmount: true } });
    const paidOrders = await prisma.order.count({ where: { paymentStatus: 'SUCCESSFUL', createdAt: { gte: since } } });
    const pendingOrders = await prisma.order.count({ where: { paymentStatus: 'PENDING' } });
    const topGroups = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: { paymentStatus: 'SUCCESSFUL', createdAt: { gte: since } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    });
    const ids = topGroups.map((g) => g.productId);
    const titles = ids.length
      ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } })
      : [];
    const titleById = new Map(titles.map((t) => [t.id, t.title]));
    return {
      periodDays: days,
      paidRevenue: ugx(revenueAgg._sum.totalAmount ?? 0),
      paidOrders,
      pendingOrders,
      bestSellers: topGroups.map((g) => ({ title: titleById.get(g.productId) ?? 'Unknown', unitsSold: g._sum.quantity ?? 0 })),
    };
  },

  async list_orders(input) {
    const limit = clampLimit(input.limit);
    const where: Record<string, unknown> = {};
    if (typeof input.paymentStatus === 'string') where.paymentStatus = input.paymentStatus;
    if (typeof input.fulfillmentStatus === 'string') where.fulfillmentStatus = input.fulfillmentStatus;
    if (input.days !== undefined) where.createdAt = { gte: startOfEatDay(clampDays(input.days) - 1) };
    const rows = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { txRef: true, customerName: true, customerPhone: true, totalAmount: true, paymentStatus: true, fulfillmentStatus: true, createdAt: true, _count: { select: { items: true } } },
    });
    return {
      shown: rows.length,
      orders: rows.map((o) => ({
        reference: o.txRef,
        customer: o.customerName,
        phone: o.customerPhone,
        total: ugx(o.totalAmount),
        payment: o.paymentStatus,
        fulfillment: o.fulfillmentStatus,
        items: o._count.items,
        date: o.createdAt.toISOString().slice(0, 10),
      })),
    };
  },

  async get_order(input) {
    const ref = typeof input.reference === 'string' ? input.reference.trim() : '';
    if (!ref) return { error: 'No reference given.' };
    const order = await prisma.order.findFirst({
      where: { OR: [{ txRef: ref }, { id: ref }] },
      include: { items: { include: { product: { select: { title: true } } } } },
    });
    if (!order) return { found: false, note: `No order matches "${ref}".` };
    return {
      found: true,
      reference: order.txRef,
      customer: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail,
      total: ugx(order.totalAmount),
      discount: order.discountAmount ? ugx(order.discountAmount) : 'none',
      payment: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      fulfillment: order.fulfillmentStatus,
      date: order.createdAt.toISOString().slice(0, 10),
      items: order.items.map((it) => ({ title: it.product.title, quantity: it.quantity, unitPrice: ugx(it.price) })),
    };
  },

  async tool_orders_summary(input) {
    const days = clampDays(input.days);
    const since = startOfEatDay(days - 1);
    const groups = await prisma.toolOrder.groupBy({
      by: ['status'],
      where: { createdAt: { gte: since } },
      _count: true,
      _sum: { totalCents: true },
    });
    const recent = await prisma.toolOrder.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { toolTitle: true, totalCents: true, status: true, createdAt: true },
    });
    const paidCents = groups.filter((g) => g.status === 'PAID' || g.status === 'COMPLETED').reduce((s, g) => s + (g._sum.totalCents ?? 0), 0);
    return {
      periodDays: days,
      paidTotal: usd(paidCents),
      byStatus: groups.map((g) => ({ status: g.status, count: g._count, total: usd(g._sum.totalCents ?? 0) })),
      recent: recent.map((t) => ({ tool: t.toolTitle, amount: usd(t.totalCents), status: t.status, date: t.createdAt.toISOString().slice(0, 10) })),
    };
  },

  async wallet_summary() {
    const totalCustomers = await prisma.customer.count();
    const withBalance = await prisma.customer.count({ where: { walletBalanceCents: { gt: 0 } } });
    const balanceAgg = await prisma.customer.aggregate({ _sum: { walletBalanceCents: true } });
    const pending = await prisma.walletTransaction.findMany({
      where: { type: 'TOPUP', status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { amountCents: true, amountUgx: true, paymentMethod: true, createdAt: true },
    });
    return {
      totalCustomers,
      customersWithBalance: withBalance,
      combinedWalletBalance: usd(balanceAgg._sum.walletBalanceCents ?? 0),
      pendingTopUps: pending.length,
      pendingTopUpDetails: pending.map((p) => ({ amount: usd(p.amountCents), paidUgx: p.amountUgx ? ugx(p.amountUgx) : 'n/a', method: p.paymentMethod ?? 'unknown', date: p.createdAt.toISOString().slice(0, 10) })),
    };
  },

  async list_feedback(input) {
    const limit = clampLimit(input.limit, 10);
    const rows = await prisma.feedback.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { name: true, rating: true, message: true, createdAt: true },
    });
    return {
      shown: rows.length,
      feedback: rows.map((f) => ({ name: f.name, rating: f.rating ?? 'none', message: f.message, date: f.createdAt.toISOString().slice(0, 10) })),
    };
  },
};

export async function runAssistantTool(name: string, input: Record<string, unknown>): Promise<string> {
  const executor = EXECUTORS[name];
  if (!executor) return JSON.stringify({ error: `Unknown tool "${name}".` });
  const result = await executor(input ?? {});
  return JSON.stringify(result);
}
