// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import type { CustomerRuntime } from '@/lib/customer/runtime';
import { keyedHash } from '@/lib/customer/security';

import { testDatabase } from '../../../test/stubs/d1';
import { handlePaymentRequest, handlePaymentReturn, handlePaymentWebhook } from './checkout';
import { handleDonationRequest } from './donations';
import { payPalConfig } from './paypal';

const sent: string[] = [];
vi.mock('@/lib/customer/smtp', () => ({
  smtpConfig: () => ({}),
  sendCustomerEmail: (_env: unknown, message: { subject: string }) => {
    sent.push(message.subject);
    return Promise.resolve();
  },
}));

const ORIGIN = 'https://radikal.example';
const SECRET = 'x'.repeat(40);
const ORDER = 'order-000000000001';
const env = {
  CUSTOMER_AUTH_SECRET: SECRET,
  NEXT_PUBLIC_SITE_URL: ORIGIN,
  PAYPAL_CLIENT_ID: 'client',
  PAYPAL_CLIENT_SECRET: 'secret',
  PAYPAL_WEBHOOK_ID: 'WH1',
  SHOP_SHIPPING_FLAT_CENTS: '500',
};

/** A signed-in customer with one saved order of two items at $22.00. */
async function setup(): Promise<CustomerRuntime> {
  const db = testDatabase();
  await db.batch([
    db.prepare(
      "INSERT INTO customer_accounts (id, email, first_name, last_name, email_verified_at) VALUES ('c1', 'buyer@example.com', 'A', 'B', '2026-01-01T00:00:00Z')",
    ),
    db
      .prepare(
        "INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, 'c1', '2999-01-01T00:00:00Z')",
      )
      .bind(await keyedHash('session:token', SECRET)),
    db
      .prepare(
        "INSERT INTO customer_orders (id, customer_id, idempotency_key, subtotal_minor, contact_email, customer_name, shipping_address, shipping_city, shipping_region, shipping_postal_code, shipping_country) VALUES (?, 'c1', 'key-0000000000000001', 4400, 'buyer@example.com', 'A B', '1 St', 'City', '', '', 'Jordan')",
      )
      .bind(ORDER),
    db
      .prepare(
        "INSERT INTO customer_order_items (order_id, product_id, product_name, unit_price_minor, quantity) VALUES (?, 'scrub', 'Scrub', 2200, 2)",
      )
      .bind(ORDER),
  ]);
  return { db, env };
}

/** PayPal's answers; `captured` is the amount it says it took. */
function payPal(captured = '49.00', verification = 'SUCCESS') {
  const bodies: string[] = [];
  const fetcher = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (typeof init?.body === 'string') bodies.push(init.body);
    if (url.endsWith('/oauth2/token')) return Promise.resolve(Response.json({ access_token: 't' }));
    if (url.endsWith('/verify-webhook-signature')) {
      return Promise.resolve(Response.json({ verification_status: verification }));
    }
    if (url.endsWith('/capture')) {
      return Promise.resolve(
        Response.json({
          purchase_units: [
            {
              payments: {
                captures: [
                  {
                    id: 'CAP1',
                    status: 'COMPLETED',
                    amount: { value: captured, currency_code: 'USD' },
                  },
                ],
              },
            },
          ],
        }),
      );
    }
    if (url.includes('/v1/billing/subscriptions/')) {
      return Promise.resolve(Response.json({ status: 'ACTIVE' }));
    }
    if (init?.method === 'GET') {
      return Promise.resolve(
        Response.json({
          status: 'PAYER_ACTION_REQUIRED',
          links: [{ rel: 'payer-action', href: 'https://www.sandbox.paypal.com/checkoutnow' }],
        }),
      );
    }
    if (url.includes('/v1/catalogs/products'))
      return Promise.resolve(Response.json({ id: 'PROD1' }));
    if (url.includes('/v1/billing/plans')) return Promise.resolve(Response.json({ id: 'P-PLAN1' }));
    if (url.endsWith('/v1/billing/subscriptions')) {
      return Promise.resolve(
        Response.json({
          id: 'I-SUB000001',
          links: [{ rel: 'approve', href: 'https://www.sandbox.paypal.com/subscribe' }],
        }),
      );
    }
    return Promise.resolve(
      Response.json({
        id: 'PAYPAL0001',
        links: [{ rel: 'payer-action', href: 'https://www.sandbox.paypal.com/checkoutnow' }],
      }),
    );
  });
  return { fetcher, bodies };
}

const pay = () =>
  new Request(`${ORIGIN}/api/payments/paypal`, {
    method: 'POST',
    headers: { Origin: ORIGIN, Cookie: 'radikal_customer_session=token' },
    body: JSON.stringify({ orderId: ORDER }),
  });
const back = () => new Request(`${ORIGIN}/api/payments/paypal/return?token=PAYPAL0001`);
const hook = (event: unknown) =>
  new Request(`${ORIGIN}/api/payments/paypal/webhook`, {
    method: 'POST',
    headers: {
      'paypal-auth-algo': 'a',
      'paypal-cert-url': 'b',
      'paypal-transmission-id': 'c',
      'paypal-transmission-sig': 'd',
      'paypal-transmission-time': 'e',
    },
    body: JSON.stringify(event),
  });
const status = async (runtime: CustomerRuntime) =>
  (await runtime.db.prepare('SELECT status FROM order_payments').first<{ status: string }>())
    ?.status;

describe('PayPal checkout', () => {
  it('is off without keys, and real money needs shipping and a webhook', () => {
    expect(payPalConfig({})).toBeNull();
    expect(payPalConfig({ ...env, PAYPAL_ENV: 'live', PAYPAL_WEBHOOK_ID: '' })).toBeNull();
    expect(payPalConfig({ ...env, PAYPAL_ENV: 'live', SHOP_SHIPPING_FLAT_CENTS: '' })).toBeNull();
    expect(payPalConfig(env)?.environment).toBe('sandbox');
  });

  it('charges the saved amount and marks the order paid once', async () => {
    sent.length = 0;
    const runtime = await setup();
    const { fetcher, bodies } = payPal();
    const started = await handlePaymentRequest(pay(), runtime, fetcher);
    expect(await started.json()).toEqual({
      approveUrl: 'https://www.sandbox.paypal.com/checkoutnow',
    });
    expect(bodies.join('')).toContain('"value":"49.00"');

    const first = await handlePaymentReturn(back(), runtime, fetcher);
    expect(first.headers.get('location')).toBe(`${ORIGIN}/order-confirmation?id=${ORDER}`);
    await handlePaymentReturn(back(), runtime, fetcher);
    expect(await status(runtime)).toBe('paid');
    expect(sent).toHaveLength(1);
    // A paid order cannot be paid a second time.
    expect((await handlePaymentRequest(pay(), runtime, fetcher)).status).toBe(409);
  });

  it('keeps one PayPal order however often the buyer presses pay', async () => {
    const runtime = await setup();
    const { fetcher } = payPal();
    await handlePaymentRequest(pay(), runtime, fetcher);
    const again = await handlePaymentRequest(pay(), runtime, fetcher);
    expect(await again.json()).toEqual({
      approveUrl: 'https://www.sandbox.paypal.com/checkoutnow',
    });
    const created = fetcher.mock.calls.filter(
      ([url, init]) =>
        typeof url === 'string' && url.endsWith('/v2/checkout/orders') && init?.method === 'POST',
    );
    expect(created).toHaveLength(1);
  });

  it('does not call a different amount paid', async () => {
    const runtime = await setup();
    const { fetcher } = payPal('1.00');
    await handlePaymentRequest(pay(), runtime, fetcher);
    await handlePaymentReturn(back(), runtime, fetcher);
    expect(await status(runtime)).toBe('pending');
  });

  it('accepts only verified webhooks, and a refund is final', async () => {
    const runtime = await setup();
    const { fetcher } = payPal();
    await handlePaymentRequest(pay(), runtime, fetcher);
    const approved = { event_type: 'CHECKOUT.ORDER.APPROVED', resource: { id: 'PAYPAL0001' } };
    const forged = payPal('49.00', 'FAILURE').fetcher;
    expect((await handlePaymentWebhook(hook(approved), runtime, forged)).status).toBe(401);
    expect(await status(runtime)).toBe('created');

    await handlePaymentWebhook(hook(approved), runtime, fetcher);
    expect(await status(runtime)).toBe('paid');
    await handlePaymentWebhook(
      hook({
        event_type: 'PAYMENT.CAPTURE.REFUNDED',
        resource: {
          id: 'REF1',
          links: [{ rel: 'up', href: 'https://api.paypal.com/v2/payments/captures/CAP1' }],
        },
      }),
      runtime,
      fetcher,
    );
    await handlePaymentReturn(back(), runtime, fetcher);
    expect(await status(runtime)).toBe('refunded');
  });

  it('takes a one-time donation without an account and returns the donor to the page', async () => {
    const runtime = await setup();
    const { fetcher, bodies } = payPal('350.00');
    const give = (body: unknown, origin = ORIGIN) =>
      new Request(`${ORIGIN}/api/donations`, {
        method: 'POST',
        headers: { Origin: origin },
        body: JSON.stringify(body),
      });
    const gift = { program: 'invest-in-saradi', amountMinor: 35_000 };
    const refused = await Promise.all(
      [
        give(gift, 'https://elsewhere.example'),
        give({ ...gift, amountMinor: 50 }),
        give({ ...gift, program: '../account' }),
      ].map(async (request) => (await handleDonationRequest(request, runtime, fetcher)).status),
    );
    expect(refused).toEqual([403, 400, 400]);

    const started = await handleDonationRequest(give(gift), runtime, fetcher);
    expect(started.status).toBe(200);
    expect(bodies.join('')).toContain('"value":"350.00"');
    const returned = await handlePaymentReturn(back(), runtime, fetcher);
    expect(returned.headers.get('location')).toBe(
      `${ORIGIN}/invest-in-saradi?donation=thanks#make-a-difference`,
    );
    const saved = await runtime.db
      .prepare('SELECT status, amount_minor FROM donations')
      .first<{ status: string; amount_minor: number }>();
    expect(saved).toEqual({ status: 'paid', amount_minor: 35_000 });
  });

  it('sets up a monthly gift once per amount and records when it stops', async () => {
    const runtime = await setup();
    const { fetcher } = payPal();
    const give = () =>
      new Request(`${ORIGIN}/api/donations`, {
        method: 'POST',
        headers: { Origin: ORIGIN },
        body: JSON.stringify({ program: 'invest-in-saradi', amountMinor: 35_000, monthly: true }),
      });
    expect((await handleDonationRequest(give(), runtime, fetcher)).status).toBe(200);
    const back = new Request(`${ORIGIN}/api/payments/paypal/return?subscription_id=I-SUB000001`);
    const returned = await handlePaymentReturn(back, runtime, fetcher);
    expect(returned.headers.get('location')).toBe(
      `${ORIGIN}/invest-in-saradi?donation=monthly#make-a-difference`,
    );
    await handlePaymentWebhook(
      hook({
        event_type: 'BILLING.SUBSCRIPTION.CANCELLED',
        resource: { id: 'I-SUB000001', status: 'CANCELLED' },
      }),
      runtime,
      fetcher,
    );
    const saved = await runtime.db
      .prepare('SELECT status, monthly, cancelled_at AS stopped FROM donations')
      .first<{ status: string; monthly: number; stopped: string | null }>();
    expect(saved?.status).toBe('paid');
    expect(saved?.stopped).not.toBeNull();
    const plans = fetcher.mock.calls.filter(
      ([url]) => typeof url === 'string' && url.endsWith('/v1/billing/plans'),
    );
    expect(plans).toHaveLength(1);
  });
});
