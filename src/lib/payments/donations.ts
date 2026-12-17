/** One-time donations paid on PayPal's pages. No account is needed to give. */
import {
  customerAuthSecret,
  CustomerRequestError,
  customerRequestOriginAllowed,
  enforceRateLimit,
} from '@/lib/customer/auth';
import type { CustomerDatabase, CustomerRuntime } from '@/lib/customer/runtime';
import { randomToken, readJsonBody } from '@/lib/customer/security';
import { recordProblem } from '@/lib/problems';

import { type Capture, payPalClient, type PayPalConfig, payPalConfig } from './paypal';

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
/** A donor chooses the amount; these only stop mistakes and nonsense. */
const MIN_MINOR = 100;
const MAX_MINOR = 2_500_000;

/** PayPal wants a product and a plan per amount; each is made once and remembered. */
async function monthlyPlan(
  runtime: CustomerRuntime,
  config: PayPalConfig,
  amountMinor: number,
  fetcher?: typeof fetch,
): Promise<string> {
  const client = payPalClient(config, fetcher);
  const account = `${config.environment}:${config.clientId.slice(-12)}`;
  const remembered = async (key: string, create: () => Promise<string>) => {
    const find = () =>
      runtime.db
        .prepare('SELECT paypal_id FROM paypal_plans WHERE key = ?')
        .bind(key)
        .first<{ paypal_id: string }>();
    const existing = await find();
    if (existing) return existing.paypal_id;
    const id = await create();
    await runtime.db.batch([
      runtime.db
        .prepare('INSERT OR IGNORE INTO paypal_plans (key, paypal_id) VALUES (?, ?)')
        .bind(key, id),
    ]);
    return (await find())?.paypal_id ?? id;
  };
  const product = await remembered(`${account}:product`, () =>
    client.createProduct('Monthly gift to RADIKAL'),
  );
  return remembered(`${account}:${String(amountMinor)}`, () =>
    client.createMonthlyPlan(product, amountMinor),
  );
}

export interface Donation {
  id: string;
  paypal_order_id: string;
  program: string;
  amount_minor: number;
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
}

const SELECT = 'SELECT id, paypal_order_id, program, amount_minor, status FROM donations';

export function findDonation(db: CustomerDatabase, payPalOrderId: string) {
  return db.prepare(`${SELECT} WHERE paypal_order_id = ?`).bind(payPalOrderId).first<Donation>();
}

/** The page a donor came from; `program` is checked when the donation is created. */
export function donationPage(origin: string, donation: Donation, outcome: string): string {
  return `${origin}/${donation.program}?donation=${outcome}#make-a-difference`;
}

function json(status: number, body: unknown): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function handleDonationRequest(
  request: Request,
  runtime: CustomerRuntime,
  fetcher?: typeof fetch,
): Promise<Response> {
  const config = payPalConfig(runtime.env);
  try {
    if (!config) return json(503, { error: 'Online giving is not available yet.' });
    if (!customerRequestOriginAllowed(request, runtime.env)) {
      return json(403, { error: 'This request is not allowed.' });
    }
    const body = await readJsonBody(request);
    const { program, amountMinor, monthly } =
      typeof body === 'string' ? ({} as Record<string, unknown>) : body;
    if (
      typeof program !== 'string' ||
      !/^[a-z0-9][a-z0-9-]{0,59}$/.test(program) ||
      typeof amountMinor !== 'number' ||
      !Number.isInteger(amountMinor) ||
      amountMinor < MIN_MINOR ||
      amountMinor > MAX_MINOR
    ) {
      return json(400, { error: 'Choose an amount to give.' });
    }
    const address = request.headers.get('cf-connecting-ip') ?? 'unknown';
    await enforceRateLimit(
      runtime.db,
      customerAuthSecret(runtime.env),
      request,
      `donor:${address}`,
      'donate',
    );
    const site = runtime.env.NEXT_PUBLIC_SITE_URL?.trim() ?? '';
    const origin = new URL(site === '' ? request.url : site).origin;
    const id = randomToken(18);
    const returnUrl = `${origin}/api/payments/paypal/return`;
    // No #anchor here: PayPal appends its own query after it. The page scrolls to the message.
    const cancelUrl = `${origin}/${program}?donation=cancelled`;
    const created =
      monthly === true
        ? await payPalClient(config, fetcher).createSubscription(
            await monthlyPlan(runtime, config, amountMinor, fetcher),
            id,
            returnUrl,
            cancelUrl,
          )
        : await payPalClient(config, fetcher).createOrder({
            orderId: id,
            items: [{ name: 'Donation to RADIKAL', unitPriceMinor: amountMinor, quantity: 1 }],
            shippingMinor: 0,
            returnUrl,
            cancelUrl,
          });
    await runtime.db.batch([
      runtime.db
        .prepare(
          'INSERT INTO donations (id, paypal_order_id, program, amount_minor, environment, monthly) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(id, created.id, program, amountMinor, config.environment, monthly === true ? 1 : 0),
    ]);
    return json(200, { approveUrl: created.approveUrl });
  } catch (error) {
    if (error instanceof CustomerRequestError) return json(error.status, { error: error.message });
    await recordProblem(runtime.db, 'payment_failed');
    return json(502, { error: 'We could not reach PayPal. Please try again.' });
  }
}

/** Records what PayPal says. A paid gift only moves on to refunded. */
export async function applyDonationCapture(
  runtime: CustomerRuntime,
  donation: Donation,
  capture: Capture,
): Promise<Donation['status']> {
  const matches = capture.amountMinor === donation.amount_minor && capture.currency === 'USD';
  if (!matches) await recordProblem(runtime.db, 'payment_amount');
  const status =
    capture.status === 'COMPLETED' && matches
      ? 'paid'
      : ['DECLINED', 'FAILED'].includes(capture.status)
        ? 'failed'
        : 'pending';
  await runtime.db.batch([
    runtime.db
      .prepare(
        `UPDATE donations SET status = ?, capture_id = ?, updated_at = ${NOW} WHERE id = ? AND status NOT IN ('paid', 'refunded')`,
      )
      .bind(status, capture.id, donation.id),
  ]);
  return status;
}

export async function captureDonation(
  runtime: CustomerRuntime,
  config: PayPalConfig,
  donation: Donation,
  fetcher?: typeof fetch,
): Promise<Donation['status'] | 'declined'> {
  if (donation.status !== 'created') return donation.status;
  const result = await payPalClient(config, fetcher).capture(donation.paypal_order_id);
  if ('declined' in result) return 'declined';
  return applyDonationCapture(runtime, donation, result.capture);
}

/** Records what became of a monthly gift. PayPal collects it every month until cancelled. */
export async function setMonthlyStatus(
  runtime: CustomerRuntime,
  subscriptionId: string,
  status: string,
): Promise<void> {
  if (status === 'ACTIVE') {
    await runtime.db.batch([
      runtime.db
        .prepare(
          `UPDATE donations SET status = 'paid', cancelled_at = NULL, updated_at = ${NOW} WHERE paypal_order_id = ? AND monthly = 1`,
        )
        .bind(subscriptionId),
    ]);
  } else if (['CANCELLED', 'SUSPENDED', 'EXPIRED'].includes(status)) {
    await runtime.db.batch([
      runtime.db
        .prepare(
          `UPDATE donations SET cancelled_at = ${NOW}, updated_at = ${NOW} WHERE paypal_order_id = ? AND monthly = 1`,
        )
        .bind(subscriptionId),
    ]);
  }
}
