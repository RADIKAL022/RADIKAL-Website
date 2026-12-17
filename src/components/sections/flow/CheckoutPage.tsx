'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useEffect, useMemo, useRef, useState } from 'react';

import { Check, Field, formValue } from '@/components/proto/Form';
import { money2 } from '@/lib/demo/format';
import { cart, useCartItems, useHydrated } from '@/lib/demo/store';
import { taxMinor, US_COUNTRY, US_STATES } from '@/lib/shop/us';
import type { Shop } from '@/types/content';

import { EmptyCart } from './CartPage';
import { goToPayPal, usePayPal } from './PayPal';

interface CustomerResult {
  customer?: {
    email: string;
    firstName: string;
    lastName: string;
  };
  error?: string;
}

interface OrderResult {
  order?: { id: string };
  error?: string;
  message?: string;
  emailSent?: boolean;
}

export function CheckoutPage({ shop }: { shop: Shop }) {
  const items = useCartItems();
  const hydrated = useHydrated();
  const router = useRouter();
  const idempotencyKey = useRef('');
  const paypal = usePayPal();
  const [state, setState] = useState('');
  const [customer, setCustomer] = useState<CustomerResult['customer'] | null>(null);
  const [accountState, setAccountState] = useState<
    'loading' | 'signed-in' | 'signed-out' | 'error'
  >('loading');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch('/api/customer', { cache: 'no-store' })
      .then(async (response) => {
        const result = (await response.json()) as CustomerResult;
        if (!active) return;
        if (response.ok && !result.customer) {
          setAccountState('signed-out');
          return;
        }
        if (!response.ok || !result.customer) {
          setAccountState('error');
          setProblem(result.error ?? 'We could not verify your account.');
          return;
        }
        setCustomer(result.customer);
        setAccountState('signed-in');
      })
      .catch(() => {
        if (active) {
          setAccountState('error');
          setProblem('We could not contact the server. Please try again.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    cart.syncPrices(shop.products);
  }, [shop.products]);

  const pricedItems = useMemo(
    () =>
      items.map((item) => {
        const product = shop.products.find((candidate) => candidate.id === item.id);
        return { item, product, price: product?.price ?? item.price };
      }),
    [items, shop.products],
  );
  const subtotal = pricedItems.reduce(
    (total, entry) => total + Math.round(entry.price * 100) * entry.item.qty,
    0,
  );
  const unavailable = pricedItems.some(
    ({ item, product }) => item.type !== 'product' || !product || product.sample || !product.named,
  );

  // The server works this out again from the saved order; this is what the buyer sees.
  const tax = taxMinor(subtotal, state, paypal?.taxRates ?? {});

  async function placeOrder(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem('');
    if (accountState !== 'signed-in' || !customer) {
      setProblem('Sign in to your account before creating an order request.');
      return;
    }
    if (unavailable) {
      setProblem('Remove sample or unavailable items before continuing.');
      return;
    }
    const data = new FormData(event.currentTarget);
    setBusy(true);
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          items: items.map((item) => ({ id: item.id, quantity: item.qty })),
          shipping: {
            name: formValue(data, 'name'),
            address: formValue(data, 'address'),
            city: formValue(data, 'city'),
            region: formValue(data, 'region'),
            postalCode: formValue(data, 'postalCode'),
            country: US_COUNTRY,
          },
          confirmedDemo: data.get('demoConsent') === 'on',
        }),
      });
      const result = (await response.json()) as OrderResult;
      if (response.status === 401) {
        setAccountState('signed-out');
        setProblem('Your session ended. Sign in again to place the order.');
        return;
      }
      // An earlier attempt was saved with different details; a new submit is a new order.
      if (response.status === 409) idempotencyKey.current = '';
      if (!response.ok || !result.order) {
        setProblem(result.error ?? 'We could not record your order request.');
        return;
      }
      idempotencyKey.current = '';
      cart.clear();
      let notOpened = '';
      if (paypal) {
        if (!(await goToPayPal(result.order.id))) return;
        // The order page says so and offers to try again.
        notOpened = '&payment=notopened';
      }
      const emailStatus = `${result.emailSent === false ? '&emailSent=false' : ''}${notOpened}`;
      router.push(`/order-confirmation?id=${encodeURIComponent(result.order.id)}${emailStatus}`);
    } catch {
      setProblem(
        'We could not contact the server. Your order was not confirmed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!hydrated) return null;
  if (items.length === 0) return <EmptyCart message="Add something to your cart to check out." />;
  if (accountState === 'loading') {
    return (
      <div className="empty-state">
        <p role="status">Checking your account…</p>
      </div>
    );
  }
  if (accountState === 'signed-out') {
    return (
      <div className="empty-state">
        <h2 className="section-title">Sign in to continue</h2>
        <p>You need a verified RADIKAL account to create an order request.</p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link className="btn btn--solid" href="/login">
            Sign in or create an account
          </Link>
          <Link className="btn" href="/cart">
            Back to cart
          </Link>
        </div>
      </div>
    );
  }
  if (accountState === 'error') {
    return (
      <div className="empty-state">
        <h2 className="section-title">Checkout unavailable</h2>
        <p role="alert">{problem}</p>
        <Link className="btn" href="/cart">
          Back to cart
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <form
        id="checkout-form"
        onSubmit={(event) => {
          void placeOrder(event);
        }}
      >
        <h2 className="section-title">Contact</h2>
        <p>{customer?.email}</p>

        <h2 className="section-title" style={{ marginTop: 36 }}>
          Shipping details
        </h2>
        <p className="muted">
          Saved with this order only. Shipping destinations and delivery have not been confirmed.
        </p>
        <div className="form-grid">
          <Field
            id="co-name"
            label="Full name"
            name="name"
            required
            autoComplete="name"
            defaultValue={`${customer?.firstName ?? ''} ${customer?.lastName ?? ''}`.trim()}
            full
          />
          <Field
            id="co-addr"
            label="Street address"
            name="address"
            required
            autoComplete="street-address"
            full
          />
          <Field id="co-city" label="City" name="city" required autoComplete="address-level2" />
          <div className="field">
            <label htmlFor="co-region">State</label>
            <select
              id="co-region"
              name="region"
              required
              autoComplete="address-level1"
              data-label="State"
              value={state}
              onChange={(event) => {
                setState(event.target.value);
              }}
            >
              <option value="">Choose your state</option>
              {US_STATES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <Field
            id="co-zip"
            label="ZIP code"
            name="postalCode"
            required
            autoComplete="postal-code"
            inputMode="numeric"
          />
          <p className="field-hint full">We ship within the United States only.</p>
        </div>

        <h2 className="section-title" style={{ marginTop: 36 }}>
          Payment
        </h2>
        <p className="payment-note">
          {paypal
            ? `You pay on PayPal’s own page. No card details are entered on this site.${paypal.test ? ' PayPal test mode: no real money moves.' : ''}`
            : 'Payment is not connected yet. This creates a demo-only order request; no payment is taken, no shipping or tax is calculated, and this is not a confirmed purchase.'}
        </p>
        <div style={{ marginTop: 20 }}>
          <Check name="demoConsent" required>
            {paypal ? (
              <>
                I agree to the <Link href="/terms-and-conditions">Terms of Use</Link>.
              </>
            ) : (
              'I understand this is a demo order request, not a purchase or shipping confirmation.'
            )}
          </Check>
        </div>
        {unavailable ? (
          <p className="field-error" role="alert">
            Sample listings and subscription plans cannot be ordered. Remove them from your cart to
            continue.
          </p>
        ) : null}
        {problem ? (
          <p className="field-error" role="alert">
            {problem}
          </p>
        ) : null}
        <button
          className="btn btn--solid"
          type="submit"
          style={{ marginTop: 22 }}
          disabled={busy || unavailable || paypal === undefined}
        >
          {busy ? 'Saving…' : paypal ? 'Continue to PayPal' : 'Create demo order request'}
        </button>
      </form>

      <aside className="summary" aria-labelledby="co-sum-title">
        <h2 id="co-sum-title">Order summary</h2>
        <ul className="co-lines">
          {pricedItems.map(({ item, price }) => (
            <li className="co-line" key={item.key}>
              <span>
                {item.name}
                {item.qty > 1 ? ` × ${item.qty}` : ''}
                {item.meta ? <small>{item.meta}</small> : null}
              </span>
              <strong>{money2((Math.round(price * 100) * item.qty) / 100)}</strong>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>{paypal ? 'Subtotal (USD)' : 'Preview subtotal (USD)'}</dt>
            <dd>{money2(subtotal / 100)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{paypal ? money2(paypal.shippingMinor / 100) : 'Not calculated'}</dd>
          </div>
          <div>
            <dt>Sales tax</dt>
            <dd>{paypal ? (state ? money2(tax / 100) : 'Choose a state') : 'Not calculated'}</dd>
          </div>
          <div className="total">
            <dt>{paypal ? 'Total to pay' : 'Final total'}</dt>
            <dd>
              {paypal ? money2((subtotal + paypal.shippingMinor + tax) / 100) : 'Not available'}
            </dd>
          </div>
        </dl>
        <p className="summary__note">
          {paypal
            ? 'Prices and tax are checked again before payment.'
            : 'The server rechecks catalog prices when saving. Shipping and taxes remain unknown until RADIKAL confirms its policies.'}
        </p>
        <Link className="link-arrow" href="/cart">
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
