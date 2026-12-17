/** Starting, finishing and following up PayPal payments for saved orders. */
import {
  customerAuthSecret,
  customerFromRequest,
  CustomerRequestError,
  customerRequestOriginAllowed,
  enforceRateLimit,
} from '@/lib/customer/auth';
import type { CustomerDatabase, CustomerRuntime } from '@/lib/customer/runtime';
import { readJsonBody } from '@/lib/customer/security';
import { sendCustomerEmail } from '@/lib/customer/smtp';
import { emailHtml } from '@/lib/email/template';
import { recordProblem } from '@/lib/problems';
import { taxMinor } from '@/lib/shop/us';

import {
  applyDonationCapture,
  captureDonation,
  donationPage,
  findDonation,
  setMonthlyStatus,
} from './donations';
import { type Capture, payPalClient, type PayPalConfig, payPalConfig } from './paypal';

interface PaymentRow {
  order_id: string;
  paypal_order_id: string;
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
  amount_minor: number;
  environment: string;
  contact_email: string;
}

const SELECT =
  'SELECT p.order_id, p.paypal_order_id, p.status, p.amount_minor, p.environment, o.contact_email FROM order_payments p JOIN customer_orders o ON o.id = p.order_id';
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

function json(status: number, body: unknown): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

function siteOrigin(request: Request, runtime: CustomerRuntime): string {
  const configured = runtime.env.NEXT_PUBLIC_SITE_URL?.trim();
  return new URL(configured === undefined || configured === '' ? request.url : configured).origin;
}

function redirect(url: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: url, 'Cache-Control': 'no-store' },
  });
}

/** GET tells the pages whether to offer PayPal; POST sends the buyer of one order to PayPal. */
export async function handlePaymentRequest(
  request: Request,
  runtime: CustomerRuntime,
  fetcher?: typeof fetch,
): Promise<Response> {
  const config = payPalConfig(runtime.env);
  if (request.method === 'GET') {
    return json(200, {
      paypal: config
        ? {
            test: config.environment === 'sandbox',
            shippingMinor: config.shippingMinor,
            taxRates: config.taxRates,
          }
        : null,
    });
  }
  try {
    if (!config) return json(503, { error: 'Online payment is not available yet.' });
    if (!customerRequestOriginAllowed(request, runtime.env)) {
      return json(403, { error: 'This request is not allowed.' });
    }
    const secret = customerAuthSecret(runtime.env);
    const customer = await customerFromRequest(runtime.db, request, secret);
    if (!customer) return json(401, { error: 'Sign in to pay for an order.' });
    await enforceRateLimit(runtime.db, secret, request, customer.email, 'pay');
    const body = await readJsonBody(request);
    const orderId = typeof body === 'string' ? null : body.orderId;
    if (typeof orderId !== 'string' || !/^[\w-]{10,64}$/.test(orderId)) {
      return json(400, { error: 'Choose an order to pay for.' });
    }
    // Everything charged comes from the saved order, never from the browser.
    const { results: items } = await runtime.db
      .prepare(
        'SELECT i.product_name AS name, i.unit_price_minor AS unitPriceMinor, i.quantity FROM customer_order_items i JOIN customer_orders o ON o.id = i.order_id WHERE o.id = ? AND o.customer_id = ?',
      )
      .bind(orderId, customer.id)
      .all<{ name: string; unitPriceMinor: number; quantity: number }>();
    if (items.length === 0) return json(404, { error: 'That order was not found.' });
    const existing = await runtime.db
      .prepare(`${SELECT} WHERE p.order_id = ?`)
      .bind(orderId)
      .first<PaymentRow>();
    const paid = () => json(409, { error: 'This order already has a payment.' });
    if (existing && existing.status !== 'created' && existing.status !== 'failed') return paid();
    const client = payPalClient(config, fetcher);
    // One order has one PayPal order until that one can no longer be paid. Otherwise a buyer could
    // pay twice, or approve a PayPal order this site has forgotten.
    if (existing?.status === 'created' && existing.environment === config.environment) {
      const state = await client.getOrder(existing.paypal_order_id);
      if (state?.capture) {
        await applyCapture(runtime, existing, state.capture);
        return paid();
      }
      if (state?.status === 'APPROVED') {
        const status = await capturePayment(runtime, config, existing, fetcher);
        if (status !== 'declined') return paid();
      }
      // Still open (or declined): send the buyer back to the same PayPal order.
      if (state && state.status !== 'VOIDED' && state.approveUrl) {
        return json(200, { approveUrl: state.approveUrl });
      }
    }

    const address = await runtime.db
      .prepare('SELECT shipping_region AS state FROM customer_orders WHERE id = ?')
      .bind(orderId)
      .first<{ state: string }>();
    const subtotal = items.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0);
    const tax = taxMinor(subtotal, address?.state ?? '', config.taxRates);

    const back = `${siteOrigin(request, runtime)}/order-confirmation?id=${encodeURIComponent(orderId)}`;
    const created = await client.createOrder({
      orderId,
      items,
      shippingMinor: config.shippingMinor,
      taxMinor: tax,
      returnUrl: `${siteOrigin(request, runtime)}/api/payments/paypal/return`,
      cancelUrl: `${back}&payment=cancelled`,
    });
    const amount = subtotal + config.shippingMinor + tax;
    await runtime.db.batch([
      runtime.db
        .prepare(
          `INSERT INTO order_payments (order_id, paypal_order_id, environment, shipping_minor, amount_minor, tax_minor) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET tax_minor = excluded.tax_minor, paypal_order_id = excluded.paypal_order_id, status = 'created', environment = excluded.environment, shipping_minor = excluded.shipping_minor, amount_minor = excluded.amount_minor, capture_id = NULL, updated_at = ${NOW} WHERE order_payments.status = 'failed' OR (order_payments.status = 'created' AND order_payments.paypal_order_id = ?)`,
        )
        .bind(
          orderId,
          created.id,
          config.environment,
          config.shippingMinor,
          amount,
          tax,
          existing?.paypal_order_id ?? '',
        ),
    ]);
    // Two requests at once: only the PayPal order that was saved may be paid.
    const saved = await runtime.db
      .prepare(`${SELECT} WHERE p.order_id = ?`)
      .bind(orderId)
      .first<PaymentRow>();
    if (saved?.paypal_order_id !== created.id) {
      return json(409, { error: 'A payment was just started. Please try again.' });
    }
    return json(200, { approveUrl: created.approveUrl });
  } catch (error) {
    if (error instanceof CustomerRequestError) return json(error.status, { error: error.message });
    await recordProblem(runtime.db, 'payment_failed');
    return json(502, { error: 'We could not reach PayPal. Please try again.' });
  }
}

/**
 * Writes what PayPal says about a capture. A paid order only moves on to refunded, so late or
 * repeated messages cannot undo a payment.
 */
async function applyCapture(
  runtime: CustomerRuntime,
  payment: PaymentRow,
  capture: Capture,
): Promise<PaymentRow['status']> {
  const matches = capture.amountMinor === payment.amount_minor && capture.currency === 'USD';
  if (!matches) await recordProblem(runtime.db, 'payment_amount');
  const status =
    capture.status === 'COMPLETED' && matches
      ? 'paid'
      : ['DECLINED', 'FAILED'].includes(capture.status)
        ? 'failed'
        : 'pending';
  const changed = await runtime.db
    .prepare(
      `UPDATE order_payments SET status = ?, capture_id = ?, updated_at = ${NOW} WHERE order_id = ? AND status NOT IN ('paid', 'refunded') AND status <> ? RETURNING order_id`,
    )
    .bind(status, capture.id, payment.order_id, status)
    .first<{ order_id: string }>();
  // Only the request that changed the status sends the email, so it is sent once.
  if (changed && status === 'paid') {
    try {
      await sendCustomerEmail(runtime.env, {
        to: payment.contact_email,
        subject: `RADIKAL payment received for order ${payment.order_id}`,
        text: [
          `We received your PayPal payment of $${(payment.amount_minor / 100).toFixed(2)} USD`,
          `for order ${payment.order_id}. You can see the order in your account.`,
          ...(payment.environment === 'sandbox'
            ? ['', 'This was a PayPal test payment. No real money moved.']
            : []),
        ].join('\n'),
        html: emailHtml({
          preheader: 'We received your payment.',
          title: 'Payment received',
          paragraphs: ['Thank you. Your PayPal payment went through and your order is paid.'],
          lines: [
            { label: 'Order', value: payment.order_id },
            {
              label: 'Paid (USD)',
              value: `$${(payment.amount_minor / 100).toFixed(2)}`,
              strong: true,
            },
          ],
          ...(runtime.env.NEXT_PUBLIC_SITE_URL
            ? {
                button: {
                  label: 'View my order',
                  url: `${runtime.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')}/order-confirmation?id=${encodeURIComponent(payment.order_id)}`,
                },
              }
            : {}),
          notes:
            payment.environment === 'sandbox'
              ? ['This was a PayPal test payment. No real money moved.']
              : [],
          siteUrl: runtime.env.NEXT_PUBLIC_SITE_URL,
        }),
      });
    } catch {
      await recordProblem(runtime.db, 'order_email');
    }
  }
  return changed ? status : payment.status;
}

/** Captures an approved PayPal order that belongs to one of our orders. */
async function capturePayment(
  runtime: CustomerRuntime,
  config: PayPalConfig,
  payment: PaymentRow,
  fetcher?: typeof fetch,
): Promise<PaymentRow['status'] | 'declined'> {
  if (payment.status !== 'created') return payment.status;
  const result = await payPalClient(config, fetcher).capture(payment.paypal_order_id);
  if ('declined' in result) return 'declined';
  return applyCapture(runtime, payment, result.capture);
}

function findByPayPalOrder(db: CustomerDatabase, id: string) {
  return db.prepare(`${SELECT} WHERE p.paypal_order_id = ?`).bind(id).first<PaymentRow>();
}

/** Where PayPal sends the buyer back after they approve. */
export async function handlePaymentReturn(
  request: Request,
  runtime: CustomerRuntime,
  fetcher?: typeof fetch,
): Promise<Response> {
  const origin = siteOrigin(request, runtime);
  const config = payPalConfig(runtime.env);
  const params = new URL(request.url).searchParams;
  const token = params.get('token') ?? '';
  const subscription = params.get('subscription_id') ?? '';
  if (config && /^I-[A-Z0-9]{6,40}$/.test(subscription)) {
    const gift = await findDonation(runtime.db, subscription);
    if (gift) {
      try {
        // PayPal is asked: the address bar alone never marks a gift as active.
        const status = await payPalClient(config, fetcher).subscriptionStatus(subscription);
        await setMonthlyStatus(runtime, subscription, status);
        return redirect(donationPage(origin, gift, status === 'ACTIVE' ? 'monthly' : 'pending'));
      } catch {
        await recordProblem(runtime.db, 'payment_failed');
        return redirect(donationPage(origin, gift, 'error'));
      }
    }
  }
  const payment =
    config && /^[A-Z0-9]{8,40}$/i.test(token) ? await findByPayPalOrder(runtime.db, token) : null;
  if (config && !payment && /^[A-Z0-9]{8,40}$/i.test(token)) {
    const donation = await findDonation(runtime.db, token);
    if (donation) {
      try {
        const status = await captureDonation(runtime, config, donation, fetcher);
        const outcome = {
          paid: 'thanks',
          pending: 'pending',
          declined: 'declined',
          failed: 'declined',
          refunded: 'error',
          created: 'error',
        }[status];
        return redirect(donationPage(origin, donation, outcome));
      } catch {
        await recordProblem(runtime.db, 'payment_failed');
        return redirect(donationPage(origin, donation, 'error'));
      }
    }
  }
  if (!config || !payment) return redirect(`${origin}/account#orders`);
  const page = `${origin}/order-confirmation?id=${encodeURIComponent(payment.order_id)}`;
  try {
    const status = await capturePayment(runtime, config, payment, fetcher);
    return redirect(status === 'declined' ? `${page}&payment=declined` : page);
  } catch (error) {
    console.error(`[paypal] return failed: ${error instanceof Error ? error.message : 'unknown'}`);
    await recordProblem(runtime.db, 'payment_failed');
    return redirect(`${page}&payment=error`);
  }
}

interface WebhookEvent {
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    amount?: { value?: string; currency_code?: string };
    supplementary_data?: { related_ids?: { order_id?: string; capture_id?: string } };
    links?: { rel?: string; href?: string }[];
  };
}

/**
 * PayPal's own notifications. They finish a payment when the buyer closed the tab, and report
 * payments that complete, fail or are refunded later. A non-2xx answer makes PayPal send it again.
 */
export async function handlePaymentWebhook(
  request: Request,
  runtime: CustomerRuntime,
  fetcher?: typeof fetch,
): Promise<Response> {
  const config = payPalConfig(runtime.env);
  if (!config?.webhookId) return json(503, { error: 'Not configured.' });
  const raw = await request.text();
  if (raw.length > 100_000) return json(413, { error: 'Too large.' });
  try {
    const event = JSON.parse(raw) as WebhookEvent;
    if (!(await payPalClient(config, fetcher).verifyWebhook(request.headers, raw))) {
      return json(401, { error: 'Unverified.' });
    }
    const resource = event.resource ?? {};
    const type = event.event_type ?? '';
    if (type.startsWith('BILLING.SUBSCRIPTION.') && resource.id && resource.status) {
      await setMonthlyStatus(runtime, resource.id, resource.status);
    }
    if (type === 'CHECKOUT.ORDER.APPROVED' && resource.id) {
      const payment = await findByPayPalOrder(runtime.db, resource.id);
      if (payment) await capturePayment(runtime, config, payment, fetcher);
      else {
        const donation = await findDonation(runtime.db, resource.id);
        if (donation) await captureDonation(runtime, config, donation, fetcher);
      }
    } else if (type === 'PAYMENT.CAPTURE.REFUNDED' || type === 'PAYMENT.CAPTURE.REVERSED') {
      // A refund names its capture in the "up" link; a reversal is the capture itself.
      const captureId =
        resource.links
          ?.find((l) => l.rel === 'up')
          ?.href?.split('/')
          .pop() ??
        resource.supplementary_data?.related_ids?.capture_id ??
        (type === 'PAYMENT.CAPTURE.REVERSED' ? resource.id : undefined);
      if (!captureId) await recordProblem(runtime.db, 'payment_failed');
      else {
        await runtime.db.batch([
          runtime.db
            .prepare(
              `UPDATE order_payments SET status = 'refunded', updated_at = ${NOW} WHERE capture_id = ?`,
            )
            .bind(captureId),
          runtime.db
            .prepare(
              `UPDATE donations SET status = 'refunded', updated_at = ${NOW} WHERE capture_id = ?`,
            )
            .bind(captureId),
        ]);
      }
    } else if (type.startsWith('PAYMENT.CAPTURE.') && resource.id) {
      const orderId = resource.supplementary_data?.related_ids?.order_id;
      const payment = orderId ? await findByPayPalOrder(runtime.db, orderId) : null;
      const donation = !payment && orderId ? await findDonation(runtime.db, orderId) : null;
      if (resource.status && (payment || donation)) {
        const capture = {
          id: resource.id,
          status: resource.status,
          amountMinor: Math.round(Number(resource.amount?.value) * 100),
          currency: resource.amount?.currency_code ?? '',
        };
        if (payment) await applyCapture(runtime, payment, capture);
        else if (donation) await applyDonationCapture(runtime, donation, capture);
      }
    }
    return json(200, { received: true });
  } catch {
    await recordProblem(runtime.db, 'payment_failed');
    return json(500, { error: 'Try again.' });
  }
}
