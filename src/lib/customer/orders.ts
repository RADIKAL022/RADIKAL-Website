import { getShop } from '@/lib/content/runtime-loader';
import { emailHtml } from '@/lib/email/template';
import { payPalConfig } from '@/lib/payments/paypal';
import { recordProblem } from '@/lib/problems';
import { isUsState, isUsZip, US_COUNTRY } from '@/lib/shop/us';

import {
  type CustomerAccountRow,
  customerAuthSecret,
  customerFromRequest,
  CustomerRequestError,
  customerRequestOriginAllowed,
  enforceRateLimit,
} from './auth';
import { type CustomerDatabase, customerRuntime } from './runtime';
import { randomToken, readJsonBody } from './security';
import { sendCustomerEmail } from './smtp';

interface SubmittedItem {
  id: string;
  quantity: number;
}

interface OrderRow {
  id: string;
  status: 'demo_unpaid';
  currency: 'USD';
  subtotal_minor: number;
  shipping_minor: number | null;
  tax_minor: number | null;
  total_minor: number | null;
  contact_email: string;
  customer_name: string;
  shipping_address: string;
  shipping_city: string;
  shipping_region: string;
  shipping_postal_code: string;
  shipping_country: string;
  created_at: string;
  product_id: string | null;
  product_name: string | null;
  unit_price_minor: number | null;
  quantity: number | null;
  payment_status: string | null;
  payment_environment: string | null;
  payment_shipping_minor: number | null;
  payment_amount_minor: number | null;
  payment_tax_minor: number | null;
}

interface OrderItemSnapshot {
  productId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

interface OrderSummary {
  id: string;
  status: 'demo_unpaid';
  currency: 'USD';
  subtotalMinor: number;
  shippingMinor: number | null;
  taxMinor: number | null;
  totalMinor: number | null;
  contactEmail: string;
  customerName: string;
  shippingAddress: string;
  shippingCity: string;
  shippingRegion: string;
  shippingPostalCode: string;
  shippingCountry: string;
  createdAt: string;
  items: OrderItemSnapshot[];
  payment?: {
    status: string;
    test: boolean;
    shippingMinor: number;
    taxMinor: number;
    amountMinor: number;
  };
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'no-store');
  responseHeaders.set('X-Content-Type-Options', 'nosniff');
  return Response.json(body, {
    status,
    headers: responseHeaders,
  });
}

function containsControlCharacters(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || (code >= 127 && code <= 159);
  });
}

function text(value: unknown, key: string, maxLength: number): string {
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new CustomerRequestError(400, 'Check the order details and try again.');
  }
  const cleaned = value.trim();
  if (!cleaned || containsControlCharacters(cleaned)) {
    throw new CustomerRequestError(400, `Enter a valid ${key}.`);
  }
  return cleaned;
}

function submittedItems(value: unknown): SubmittedItem[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 30) {
    throw new CustomerRequestError(400, 'Your cart is empty or contains too many items.');
  }
  const quantities = new Map<string, number>();
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new CustomerRequestError(400, 'Your cart contains an invalid item.');
    }
    const item = entry as Record<string, unknown>;
    if (
      typeof item.id !== 'string' ||
      !/^[a-z0-9-]{1,80}$/.test(item.id) ||
      typeof item.quantity !== 'number' ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      throw new CustomerRequestError(400, 'Your cart contains an invalid item.');
    }
    const quantity = (quantities.get(item.id) ?? 0) + item.quantity;
    if (quantity > 99) throw new CustomerRequestError(400, 'Item quantity exceeds the limit.');
    quantities.set(item.id, quantity);
  }
  return Array.from(quantities, ([id, quantity]) => ({ id, quantity }));
}

function accountName(account: CustomerAccountRow): string {
  return `${account.first_name} ${account.last_name}`.trim();
}

function orderIdempotencyKey(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(value)) {
    throw new CustomerRequestError(400, 'Refresh checkout and try again.');
  }
  return value;
}

function snapshot(row: OrderRow): OrderSummary {
  const result: OrderSummary = {
    id: row.id,
    status: row.status,
    currency: row.currency,
    subtotalMinor: row.subtotal_minor,
    shippingMinor: row.shipping_minor,
    taxMinor: row.tax_minor,
    totalMinor: row.total_minor,
    contactEmail: row.contact_email,
    customerName: row.customer_name,
    shippingAddress: row.shipping_address,
    shippingCity: row.shipping_city,
    shippingRegion: row.shipping_region,
    shippingPostalCode: row.shipping_postal_code,
    shippingCountry: row.shipping_country,
    createdAt: row.created_at,
    items: [],
  };
  if (row.payment_status !== null) {
    result.payment = {
      status: row.payment_status,
      test: row.payment_environment === 'sandbox',
      shippingMinor: row.payment_shipping_minor ?? 0,
      taxMinor: row.payment_tax_minor ?? 0,
      amountMinor: row.payment_amount_minor ?? 0,
    };
  }
  if (
    row.product_id !== null &&
    row.product_name !== null &&
    row.unit_price_minor !== null &&
    row.quantity !== null
  ) {
    result.items.push({
      productId: row.product_id,
      name: row.product_name,
      unitPriceMinor: row.unit_price_minor,
      quantity: row.quantity,
      lineTotalMinor: row.unit_price_minor * row.quantity,
    });
  }
  return result;
}

function appendOrderRow(orders: Map<string, OrderSummary>, row: OrderRow): void {
  const current = orders.get(row.id);
  if (current) {
    if (
      row.product_id !== null &&
      row.product_name !== null &&
      row.unit_price_minor !== null &&
      row.quantity !== null
    ) {
      current.items.push({
        productId: row.product_id,
        name: row.product_name,
        unitPriceMinor: row.unit_price_minor,
        quantity: row.quantity,
        lineTotalMinor: row.unit_price_minor * row.quantity,
      });
    }
    return;
  }
  orders.set(row.id, snapshot(row));
}

async function findOrder(
  db: CustomerDatabase,
  customerId: string,
  id: string,
): Promise<OrderSummary | null> {
  const rows = await db
    .prepare(
      'SELECT o.id, o.status, o.currency, o.subtotal_minor, o.shipping_minor, o.tax_minor, o.total_minor, o.contact_email, o.customer_name, o.shipping_address, o.shipping_city, o.shipping_region, o.shipping_postal_code, o.shipping_country, o.created_at, i.product_id, i.product_name, i.unit_price_minor, i.quantity, p.status AS payment_status, p.environment AS payment_environment, p.shipping_minor AS payment_shipping_minor, p.amount_minor AS payment_amount_minor, p.tax_minor AS payment_tax_minor FROM customer_orders o LEFT JOIN customer_order_items i ON i.order_id = o.id LEFT JOIN order_payments p ON p.order_id = o.id WHERE o.customer_id = ? AND o.id = ? ORDER BY i.product_name',
    )
    .bind(customerId, id)
    .all<OrderRow>();
  const orders = new Map<string, OrderSummary>();
  rows.results.forEach((row) => {
    appendOrderRow(orders, row);
  });
  return orders.get(id) ?? null;
}

async function listOrders(db: CustomerDatabase, customerId: string): Promise<OrderSummary[]> {
  const rows = await db
    .prepare(
      'SELECT o.id, o.status, o.currency, o.subtotal_minor, o.shipping_minor, o.tax_minor, o.total_minor, o.contact_email, o.customer_name, o.shipping_address, o.shipping_city, o.shipping_region, o.shipping_postal_code, o.shipping_country, o.created_at, i.product_id, i.product_name, i.unit_price_minor, i.quantity, p.status AS payment_status, p.environment AS payment_environment, p.shipping_minor AS payment_shipping_minor, p.amount_minor AS payment_amount_minor, p.tax_minor AS payment_tax_minor FROM customer_orders o LEFT JOIN customer_order_items i ON i.order_id = o.id LEFT JOIN order_payments p ON p.order_id = o.id WHERE o.customer_id = ? ORDER BY o.created_at DESC, i.product_name',
    )
    .bind(customerId)
    .all<OrderRow>();
  const orders = new Map<string, OrderSummary>();
  rows.results.forEach((row) => {
    appendOrderRow(orders, row);
  });
  return Array.from(orders.values());
}

/**
 * A repeated key returns the saved order only for the same request; a changed cart or address
 * must not be reported as saved.
 */
function replay(order: OrderSummary, items: SubmittedItem[], shipping: unknown): Response {
  const address = (typeof shipping === 'object' && shipping !== null ? shipping : {}) as Record<
    string,
    unknown
  >;
  const same = (value: unknown, saved: string) =>
    typeof value === 'string' && value.trim() === saved;
  const unchanged =
    items.length === order.items.length &&
    items.every(({ id, quantity }) =>
      order.items.some((item) => item.productId === id && item.quantity === quantity),
    ) &&
    same(address.name, order.customerName) &&
    same(address.address, order.shippingAddress) &&
    same(address.city, order.shippingCity) &&
    same(address.region, order.shippingRegion) &&
    same(address.postalCode, order.shippingPostalCode) &&
    order.shippingCountry === US_COUNTRY;
  if (!unchanged) {
    return json(409, {
      error:
        'An earlier version of this demo order was already saved. Check your account, then submit again if you want a second one.',
    });
  }
  return json(200, { order, emailSent: null, alreadyCreated: true });
}

/** A link to the order, when the site knows its own address. */
function orderButton(env: Readonly<Record<string, string | undefined>>, id: string) {
  const site = env.NEXT_PUBLIC_SITE_URL;
  return site
    ? {
        button: {
          label: 'View my order',
          url: `${site.replace(/\/$/, '')}/order-confirmation?id=${encodeURIComponent(id)}`,
        },
      }
    : {};
}

async function createOrder(
  db: CustomerDatabase,
  customer: CustomerAccountRow,
  body: Record<string, unknown>,
  runtimeEnv: Readonly<Record<string, string | undefined>>,
): Promise<Response> {
  const idempotencyKey = orderIdempotencyKey(body.idempotencyKey);
  const existing = await db
    .prepare('SELECT id FROM customer_orders WHERE customer_id = ? AND idempotency_key = ?')
    .bind(customer.id, idempotencyKey)
    .first<{ id: string }>();
  const submitted = submittedItems(body.items);
  if (existing) {
    const order = await findOrder(db, customer.id, existing.id);
    if (!order) throw new Error('D1 found an order without its snapshot.');
    return replay(order, submitted, body.shipping);
  }

  const shop = await getShop();
  const items = submitted.map(({ id, quantity }) => {
    const product = shop.products.find((candidate) => candidate.id === id);
    if (!product || product.sample || !product.named) {
      throw new CustomerRequestError(
        400,
        'One or more items are samples or are not available for demo checkout.',
      );
    }
    const unitPriceMinor = Math.round(product.price * 100);
    if (!Number.isSafeInteger(unitPriceMinor) || unitPriceMinor < 0) {
      throw new Error(`Catalog price for ${id} is not a valid USD amount.`);
    }
    return {
      id,
      name: product.name,
      unitPriceMinor,
      quantity,
    };
  });
  const subtotalMinor = items.reduce(
    (total, item) => total + item.unitPriceMinor * item.quantity,
    0,
  );
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor <= 0) {
    throw new CustomerRequestError(400, 'The cart total is invalid.');
  }
  const shipping = body.shipping;
  if (typeof shipping !== 'object' || shipping === null || Array.isArray(shipping)) {
    throw new CustomerRequestError(400, 'Enter the shipping details for this demo order.');
  }
  const address = shipping as Record<string, unknown>;
  const customerName = text(address.name, 'name', 160);
  const shippingAddress = text(address.address, 'street address', 200);
  const shippingCity = text(address.city, 'city', 100);
  const shippingRegion = text(address.region, 'state', 2);
  if (!isUsState(shippingRegion)) {
    throw new CustomerRequestError(
      400,
      'Choose a US state. We ship within the United States only.',
    );
  }
  const shippingPostalCode = text(address.postalCode, 'ZIP code', 10);
  if (!isUsZip(shippingPostalCode)) throw new CustomerRequestError(400, 'Enter a valid ZIP code.');
  const shippingCountry = US_COUNTRY;
  const id = randomToken(18);

  const statements = [
    db
      .prepare(
        "INSERT INTO customer_orders (id, customer_id, idempotency_key, status, currency, subtotal_minor, contact_email, customer_name, shipping_address, shipping_city, shipping_region, shipping_postal_code, shipping_country, created_at) VALUES (?, ?, ?, 'demo_unpaid', 'USD', ?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
      )
      .bind(
        id,
        customer.id,
        idempotencyKey,
        subtotalMinor,
        customer.email,
        customerName,
        shippingAddress,
        shippingCity,
        shippingRegion,
        shippingPostalCode,
        shippingCountry,
      ),
    ...items.map((item) =>
      db
        .prepare(
          'INSERT INTO customer_order_items (order_id, product_id, product_name, unit_price_minor, quantity) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(id, item.id, item.name, item.unitPriceMinor, item.quantity),
    ),
  ];
  try {
    await db.batch(statements);
  } catch (error) {
    const prior = await db
      .prepare('SELECT id FROM customer_orders WHERE customer_id = ? AND idempotency_key = ?')
      .bind(customer.id, idempotencyKey)
      .first<{ id: string }>();
    if (!prior) throw error;
    const order = await findOrder(db, customer.id, prior.id);
    if (!order) throw new Error('D1 found an order without its snapshot.');
    return replay(order, submitted, body.shipping);
  }

  const order = await findOrder(db, customer.id, id);
  if (!order) throw new Error('D1 did not return the newly-created order.');
  const online = payPalConfig(runtimeEnv) !== null;
  let emailSent = true;
  try {
    const lines = items
      .map((item) => `${item.name} x ${item.quantity} — $${(item.unitPriceMinor / 100).toFixed(2)}`)
      .join('\n');
    await sendCustomerEmail(runtimeEnv, {
      to: customer.email,
      subject: online ? `RADIKAL order ${id}` : `RADIKAL demo order ${id}`,
      text: [
        `Hello ${accountName(customer)},`,
        '',
        online
          ? `We saved order ${id}. It is not paid until PayPal confirms; you get a second email then.`
          : `We recorded demo order ${id}. No payment was taken and this is not a confirmed purchase.`,
        '',
        lines,
        '',
        `USD subtotal: $${(subtotalMinor / 100).toFixed(2)}`,
        online
          ? 'Shipping, and sales tax where it applies, are added at payment.'
          : 'Shipping and taxes are not included. Availability and delivery have not been confirmed.',
      ].join('\n'),
      html: emailHtml({
        preheader: online ? 'We saved your order.' : 'We recorded your demo order.',
        title: online ? 'We saved your order' : 'Demo order recorded',
        paragraphs: [
          `Hello ${accountName(customer)},`,
          online
            ? `Order ${id} is saved. It is not paid until PayPal confirms; you get a second email then.`
            : `Demo order ${id} is recorded. No payment was taken and this is not a confirmed purchase.`,
        ],
        lines: [
          ...items.map((item) => ({
            label: item.quantity > 1 ? `${item.name} × ${String(item.quantity)}` : item.name,
            value: `$${((item.unitPriceMinor * item.quantity) / 100).toFixed(2)}`,
          })),
          { label: 'Subtotal (USD)', value: `$${(subtotalMinor / 100).toFixed(2)}`, strong: true },
        ],
        ...orderButton(runtimeEnv, id),
        notes: [
          online
            ? 'Shipping, and sales tax where it applies, are added at payment.'
            : 'Shipping and taxes are not included. Availability and delivery have not been confirmed.',
        ],
        siteUrl: runtimeEnv.NEXT_PUBLIC_SITE_URL,
      }),
    });
  } catch {
    emailSent = false;
    await recordProblem(db, 'order_email');
  }
  return json(201, {
    order,
    emailSent,
    message: emailSent
      ? 'Order saved. No payment was taken yet.'
      : 'Order saved, but the confirmation email could not be sent.',
  });
}

export async function handleOrderRequest(request: Request): Promise<Response> {
  let database: CustomerDatabase | null = null;
  try {
    const runtime = await customerRuntime();
    database = runtime.db;
    const secret = customerAuthSecret(runtime.env);
    const customer = await customerFromRequest(runtime.db, request, secret);
    if (!customer) return json(401, { error: 'Sign in to view or place orders.' });

    if (request.method === 'GET') {
      const id = new URL(request.url).searchParams.get('id');
      if (id) {
        const order = await findOrder(runtime.db, customer.id, id);
        if (!order) return json(404, { error: 'That order was not found.' });
        return json(200, { order });
      }
      return json(200, { orders: await listOrders(runtime.db, customer.id) });
    }
    if (request.method !== 'POST') {
      return json(405, { error: 'Method not allowed.' }, { Allow: 'GET, POST' });
    }
    if (!customerRequestOriginAllowed(request, runtime.env)) {
      return json(403, { error: 'This request is not allowed.' });
    }
    await enforceRateLimit(runtime.db, secret, request, customer.email, 'order');
    const body = await readJsonBody(request);
    if (body === 'too_large') return json(413, { error: 'Request is too large.' });
    if (body === 'invalid') return json(400, { error: 'Enter valid checkout details.' });
    if (body.confirmedDemo !== true) {
      return json(400, { error: 'Confirm that this is a demo order request, not a purchase.' });
    }
    const order = await createOrder(runtime.db, customer, body, runtime.env);
    return order;
  } catch (error) {
    if (error instanceof CustomerRequestError) return json(error.status, { error: error.message });
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
      return json(409, { error: 'This demo order has already been submitted.' });
    }
    if (database) await recordProblem(database, 'order_failed');
    else console.error('[customer] Order service failed.');
    return json(500, { error: 'We could not load or save your order. Please try again.' });
  }
}
