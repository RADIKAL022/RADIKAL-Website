/**
 * The parts of PayPal's REST API the shop uses (Orders v2 and webhook verification). The buyer pays
 * on PayPal's own pages, so no card data and no PayPal script ever touches this site.
 */

import { parseTaxRates, type TaxRates } from '@/lib/shop/us';

type Env = Readonly<Record<string, string | undefined>>;

export interface PayPalConfig {
  clientId: string;
  clientSecret: string;
  environment: 'sandbox' | 'live';
  webhookId: string | null;
  shippingMinor: number;
  taxRates: TaxRates;
}

const BASE = {
  sandbox: 'https://api-m.sandbox.paypal.com',
  live: 'https://api-m.paypal.com',
} as const;

/**
 * Null means PayPal is off. Real money additionally needs a shipping fee (0 is allowed, but must be
 * written down) and a webhook, so the live mode cannot be switched on half configured.
 */
export function payPalConfig(env: Env): PayPalConfig | null {
  const clientId = env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  const environment = env.PAYPAL_ENV?.trim() === 'live' ? 'live' : 'sandbox';
  const hook = env.PAYPAL_WEBHOOK_ID?.trim() ?? '';
  const webhookId = hook === '' ? null : hook;
  const shipping = env.SHOP_SHIPPING_FLAT_CENTS?.trim() ?? '';
  if (shipping && !/^\d{1,6}$/.test(shipping)) return null;
  // Tax must be written down too: a forgotten setting would silently charge none.
  if (environment === 'live' && (!shipping || !webhookId || !env.SHOP_TAX_RATES?.trim())) {
    return null;
  }
  const taxRates = parseTaxRates(env.SHOP_TAX_RATES);
  if (!taxRates) return null;
  return {
    clientId,
    clientSecret,
    environment,
    webhookId,
    shippingMinor: Number(shipping),
    taxRates,
  };
}

export interface Capture {
  id: string;
  status: string;
  amountMinor: number;
  currency: string;
}

export type CaptureResult = { capture: Capture } | { declined: true };

export interface NewPayPalOrder {
  orderId: string;
  items: { name: string; unitPriceMinor: number; quantity: number }[];
  shippingMinor: number;
  taxMinor?: number;
  returnUrl: string;
  cancelUrl: string;
}

const dollars = (minor: number) => (minor / 100).toFixed(2);
const usd = (minor: number) => ({ currency_code: 'USD', value: dollars(minor) });

interface Link {
  rel?: string;
  href?: string;
}

export interface PayPalOrderState {
  /** CREATED or PAYER_ACTION_REQUIRED (not approved), APPROVED, COMPLETED, VOIDED. */
  status: string;
  approveUrl: string | null;
  capture: Capture | null;
}

interface OrderBody {
  id?: string;
  status?: string;
  debug_id?: string;
  links?: Link[];
  details?: { issue?: string }[];
  purchase_units?: {
    payments?: {
      captures?: {
        id?: string;
        status?: string;
        amount?: { value?: string; currency_code?: string };
      }[];
    };
  }[];
}

function captureFrom(body: OrderBody): Capture {
  const capture = body.purchase_units?.[0]?.payments?.captures?.[0];
  if (!capture?.id || !capture.status || !capture.amount?.value) {
    throw new Error('PayPal returned no capture.');
  }
  return {
    id: capture.id,
    status: capture.status,
    amountMinor: Math.round(Number(capture.amount.value) * 100),
    currency: capture.amount.currency_code ?? '',
  };
}

/** The page where the buyer approves. Only ever send the buyer to PayPal itself. */
function approveLink(body: OrderBody): string | null {
  const link = body.links?.find((l) => l.rel === 'payer-action' || l.rel === 'approve');
  if (!link?.href) return null;
  const url = new URL(link.href);
  return url.protocol === 'https:' && url.hostname.endsWith('.paypal.com') ? url.href : null;
}

export function payPalClient(config: PayPalConfig, fetcher: typeof fetch = fetch) {
  const base = BASE[config.environment];

  async function token(): Promise<string> {
    const response = await fetcher(`${base}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`${config.clientId}:${config.clientSecret}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await response.json()) as { access_token?: string };
    if (!response.ok || !body.access_token) throw new Error('PayPal sign-in failed.');
    return body.access_token;
  }

  async function call(path: string, init: { method: string; body?: string; requestId?: string }) {
    const response = await fetcher(`${base}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${await token()}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(init.requestId ? { 'PayPal-Request-Id': init.requestId } : {}),
      },
      ...(init.body === undefined ? {} : { body: init.body }),
      signal: AbortSignal.timeout(20_000),
    });
    return { response, body: (await response.json()) as OrderBody };
  }

  return {
    async createOrder(order: NewPayPalOrder): Promise<{ id: string; approveUrl: string }> {
      const itemTotal = order.items.reduce((sum, i) => sum + i.unitPriceMinor * i.quantity, 0);
      const { response, body } = await call('/v2/checkout/orders', {
        method: 'POST',
        requestId: crypto.randomUUID(),
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              custom_id: order.orderId,
              amount: {
                ...usd(itemTotal + order.shippingMinor + (order.taxMinor ?? 0)),
                breakdown: {
                  item_total: usd(itemTotal),
                  shipping: usd(order.shippingMinor),
                  tax_total: usd(order.taxMinor ?? 0),
                },
              },
              items: order.items.map((item) => ({
                name: item.name.slice(0, 127),
                quantity: String(item.quantity),
                unit_amount: usd(item.unitPriceMinor),
              })),
            },
          ],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: 'RADIKAL',
                // The address was already collected on the checkout page.
                shipping_preference: 'NO_SHIPPING',
                user_action: 'PAY_NOW',
                return_url: order.returnUrl,
                cancel_url: order.cancelUrl,
              },
            },
          },
        }),
      });
      const approveUrl = approveLink(body);
      if (!response.ok || !body.id || !approveUrl) {
        throw new Error('PayPal did not create the order.');
      }
      return { id: body.id, approveUrl };
    },

    /** A product that monthly plans hang from. */
    async createProduct(name: string): Promise<string> {
      const { response, body } = await call('/v1/catalogs/products', {
        method: 'POST',
        body: JSON.stringify({ name, type: 'SERVICE' }),
      });
      if (!response.ok || !body.id) throw new Error('PayPal did not create the product.');
      return body.id;
    },

    async createMonthlyPlan(productId: string, amountMinor: number): Promise<string> {
      const { response, body } = await call('/v1/billing/plans', {
        method: 'POST',
        body: JSON.stringify({
          product_id: productId,
          name: `Monthly gift of $${dollars(amountMinor)}`,
          billing_cycles: [
            {
              frequency: { interval_unit: 'MONTH', interval_count: 1 },
              tenure_type: 'REGULAR',
              sequence: 1,
              // Zero means until the donor cancels.
              total_cycles: 0,
              pricing_scheme: { fixed_price: usd(amountMinor) },
            },
          ],
          payment_preferences: { auto_bill_outstanding: true },
        }),
      });
      if (!response.ok || !body.id) throw new Error('PayPal did not create the plan.');
      return body.id;
    },

    async createSubscription(
      planId: string,
      customId: string,
      returnUrl: string,
      cancelUrl: string,
    ): Promise<{ id: string; approveUrl: string }> {
      const { response, body } = await call('/v1/billing/subscriptions', {
        method: 'POST',
        requestId: customId,
        body: JSON.stringify({
          plan_id: planId,
          custom_id: customId,
          application_context: {
            brand_name: 'RADIKAL',
            shipping_preference: 'NO_SHIPPING',
            user_action: 'SUBSCRIBE_NOW',
            return_url: returnUrl,
            cancel_url: cancelUrl,
          },
        }),
      });
      const approveUrl = approveLink(body);
      if (!response.ok || !body.id || !approveUrl) {
        throw new Error('PayPal did not create the subscription.');
      }
      return { id: body.id, approveUrl };
    },

    /** APPROVAL_PENDING, APPROVED, ACTIVE, SUSPENDED, CANCELLED or EXPIRED. */
    async subscriptionStatus(subscriptionId: string): Promise<string> {
      const { response, body } = await call(
        `/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`,
        { method: 'GET' },
      );
      if (!response.ok || !body.status) throw new Error('PayPal did not show the subscription.');
      return body.status;
    },

    /** Null when PayPal no longer has the order (unapproved orders expire). */
    async getOrder(payPalOrderId: string): Promise<PayPalOrderState | null> {
      const { response, body } = await call(
        `/v2/checkout/orders/${encodeURIComponent(payPalOrderId)}`,
        { method: 'GET' },
      );
      if (response.status === 404) return null;
      if (!response.ok || !body.status) throw new Error('PayPal did not show the order.');
      const captured = body.purchase_units?.[0]?.payments?.captures?.length;
      return {
        status: body.status,
        approveUrl: approveLink(body),
        capture: captured ? captureFrom(body) : null,
      };
    },

    /** Takes the money for an approved order. Safe to repeat. */
    async capture(payPalOrderId: string): Promise<CaptureResult> {
      const path = `/v2/checkout/orders/${encodeURIComponent(payPalOrderId)}`;
      const { response, body } = await call(`${path}/capture`, {
        method: 'POST',
        requestId: `capture-${payPalOrderId}`,
        body: '{}',
      });
      if (response.ok) return { capture: captureFrom(body) };
      const issue = body.details?.[0]?.issue;
      if (issue === 'INSTRUMENT_DECLINED') return { declined: true };
      if (issue === 'ORDER_ALREADY_CAPTURED') {
        const current = await call(path, { method: 'GET' });
        return { capture: captureFrom(current.body) };
      }
      // PayPal's own reason and reference, so a failure can be looked up. No personal data.
      console.error(
        `[paypal] capture refused: ${String(response.status)} ${issue ?? 'unknown'} ${body.debug_id ?? ''}`,
      );
      throw new Error('PayPal could not take the payment.');
    },

    /** Asks PayPal whether a webhook message really came from it. */
    async verifyWebhook(headers: Headers, rawEvent: string): Promise<boolean> {
      if (!config.webhookId) return false;
      const fields = {
        auth_algo: headers.get('paypal-auth-algo'),
        cert_url: headers.get('paypal-cert-url'),
        transmission_id: headers.get('paypal-transmission-id'),
        transmission_sig: headers.get('paypal-transmission-sig'),
        transmission_time: headers.get('paypal-transmission-time'),
        webhook_id: config.webhookId,
      };
      if (Object.values(fields).some((value) => !value)) return false;
      // The event goes back byte for byte: re-serialising it can break the signature.
      const { response, body } = await call('/v1/notifications/verify-webhook-signature', {
        method: 'POST',
        body: `${JSON.stringify(fields).slice(0, -1)},"webhook_event":${rawEvent}}`,
      });
      if (!response.ok) throw new Error('PayPal could not check the webhook.');
      return (body as { verification_status?: string }).verification_status === 'SUCCESS';
    },
  };
}
