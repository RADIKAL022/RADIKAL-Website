'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { CartLine } from '@/components/proto/CartLine';
import { useToast } from '@/components/proto/SiteProviders';
import { cart, cartCount, cartSubtotal, money2, useCartItems, useHydrated } from '@/lib/demo/store';

export function EmptyCart({ message, titleId }: { message: string; titleId?: string }) {
  return (
    <div className="empty-state">
      <h2 className="section-title" id={titleId}>
        Your Cart Is Empty
      </h2>
      <p>{message}</p>
      <div className="btn-row" style={{ justifyContent: 'center' }}>
        <Link className="btn btn--solid" href="/the-bag#subscribe">
          Get the Bag
        </Link>
        <Link className="btn" href="/shop">
          Shop RADIKAL
        </Link>
      </div>
    </div>
  );
}

/** The cart page: every line, a summary, and the way on to the demonstration checkout. */
export function CartPage({ headingId }: { headingId: string }) {
  const items = useCartItems();
  const hydrated = useHydrated();
  const router = useRouter();
  const { toast } = useToast();
  const count = cartCount(items);
  const subtotal = money2(cartSubtotal(items));
  const hasSubscription = items.some((item) => item.type === 'subscription');

  if (!hydrated) return null;
  if (items.length === 0) {
    return (
      <EmptyCart message="Start with the bag, or browse the shop." titleId="cart-empty-title" />
    );
  }
  return (
    <div className="cart-page">
      <div>
        <div className="shop-toolbar">
          <h2 className="section-title" id={headingId}>
            Items
          </h2>
          <p className="shop-count">
            {count} {count === 1 ? 'item' : 'items'}
          </p>
        </div>
        <ul className="cart-page__lines">
          {items.map((item) => (
            <CartLine key={item.key} item={item} />
          ))}
        </ul>
        <p style={{ marginTop: 20 }}>
          <button
            className="btn btn--ghost btn--small"
            type="button"
            onClick={() => {
              cart.clear();
              toast('Cart cleared.');
            }}
          >
            Clear cart
          </button>{' '}
          <Link className="link-arrow" href="/shop" style={{ marginLeft: 16 }}>
            Continue shopping
          </Link>
        </p>
      </div>
      <aside className="summary" aria-labelledby="sum-title">
        <h2 id="sum-title">Summary</h2>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{subtotal}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>Calculated at checkout</dd>
          </div>
          <div className="total">
            <dt>Estimated total</dt>
            <dd>{subtotal}</dd>
          </div>
        </dl>
        {hasSubscription ? (
          <p className="summary__note">
            Subscription shown at its first monthly payment. Example pricing pending RADIKAL’s
            confirmation; renewal terms pending.
          </p>
        ) : null}
        <button
          className="btn btn--solid"
          type="button"
          onClick={() => {
            router.push('/checkout');
          }}
        >
          Proceed to Checkout
        </button>
        <p className="summary__note">
          Prototype: checkout will connect to the e-commerce platform before launch.
        </p>
      </aside>
    </div>
  );
}
