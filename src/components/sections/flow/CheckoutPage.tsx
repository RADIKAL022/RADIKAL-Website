'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Check, Field, Form, formValue } from '@/components/proto/Form';
import {
  cart,
  cartSubtotal,
  type DemoOrder,
  money2,
  store,
  useCartItems,
  useHydrated,
} from '@/lib/demo/store';

import { EmptyCart } from './CartPage';

/** Demonstration checkout: records a sample order in this browser only. No payment, nothing is sent. */
export function CheckoutPage() {
  const items = useCartItems();
  const hydrated = useHydrated();
  const router = useRouter();
  const subtotal = money2(cartSubtotal(items));

  if (!hydrated) return null;
  if (items.length === 0) return <EmptyCart message="Add something to your cart to check out." />;

  return (
    <div className="cart-page">
      <Form
        id="checkout-form"
        ariaLabel="Checkout details"
        onValid={(form) => {
          const current = cart.items();
          if (!current.length) return 'Your cart is empty, so there is nothing to order.';
          const id = `DEMO-${String(Date.now()).slice(-6)}`;
          const data = new FormData(form);
          const order: DemoOrder = {
            id,
            date: new Date().toISOString().slice(0, 10),
            items: current,
            subtotal: cartSubtotal(current),
            email: formValue(data, 'email'),
            name: formValue(data, 'name'),
          };
          store.set('orders', [order, ...store.get<DemoOrder[]>('orders', [])]);
          cart.clear();
          setTimeout(() => {
            router.push(`/order-confirmation?id=${id}`);
          }, 800);
          return `Demo order ${id} created. No payment was taken. Opening your confirmation…`;
        }}
      >
        <h2 className="section-title">Contact</h2>
        <Field
          id="co-email"
          label="Email address"
          name="email"
          type="email"
          required
          autoComplete="email"
        />

        <h2 className="section-title" style={{ marginTop: 36 }}>
          Shipping Address
        </h2>
        <div className="form-grid">
          <Field id="co-name" label="Full name" name="name" required autoComplete="name" full />
          <Field
            id="co-addr"
            label="Address"
            name="address"
            required
            autoComplete="street-address"
            full
          />
          <Field id="co-city" label="City" name="city" required autoComplete="address-level2" />
          <Field
            id="co-region"
            label="State / region"
            name="region"
            autoComplete="address-level1"
          />
          <Field id="co-zip" label="Postal code" name="zip" required autoComplete="postal-code" />
          <Field
            id="co-country"
            label="Country"
            name="country"
            as="select"
            autoComplete="country-name"
          >
            <option>United States</option>
            <option>Canada</option>
            <option>Haiti</option>
            <option>Other (shipping regions pending)</option>
          </Field>
        </div>

        <h2 className="section-title" style={{ marginTop: 36 }}>
          Delivery
        </h2>
        <Check name="delivery" type="radio" value="standard" defaultChecked>
          Standard delivery{' '}
          <span className="muted">(rate and time pending: RADIKAL to supply)</span>
        </Check>

        <h2 className="section-title" style={{ marginTop: 36 }}>
          Payment
        </h2>
        <p className="payment-note">
          Payment is handled by the e-commerce platform at launch. This design does not ask for card
          details, and no payment is taken.
        </p>

        <div style={{ marginTop: 20 }}>
          <Check name="terms" required>
            I understand this is a design demonstration (no real order). Policies:{' '}
            <Link href="/terms-and-conditions">Terms of Use</Link>,{' '}
            <Link href="/privacy-policy">Privacy &amp; Cookies</Link>.
          </Check>
        </div>
        <button className="btn btn--solid" type="submit" style={{ marginTop: 22 }}>
          Place demo order
        </button>
      </Form>

      <aside className="summary" aria-labelledby="co-sum-title">
        <h2 id="co-sum-title">Order Summary</h2>
        <ul className="co-lines">
          {items.map((item) => (
            <li className="co-line" key={item.key}>
              <span>
                {item.name}
                {item.qty > 1 ? ` × ${item.qty}` : ''}
                {item.meta ? <small>{item.meta}</small> : null}
              </span>
              <strong>{money2(item.price * item.qty)}</strong>
            </li>
          ))}
        </ul>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{subtotal}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>Pending</dd>
          </div>
          <div className="total">
            <dt>Estimated total</dt>
            <dd>{subtotal}</dd>
          </div>
        </dl>
        <p className="summary__note">
          Subscriptions show the first monthly payment. Example pricing and renewal terms are
          pending RADIKAL’s confirmation.
        </p>
        <Link className="link-arrow" href="/cart">
          Edit cart
        </Link>
      </aside>
    </div>
  );
}
