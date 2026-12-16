'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { CartLine } from '@/components/proto/CartLine';
import { useToast } from '@/components/proto/SiteProviders';
import { cart, cartCount, money2, useCartItems, useHydrated } from '@/lib/demo/store';
import type { Shop } from '@/types/content';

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
export function CartPage({ headingId, shop }: { headingId: string; shop: Shop }) {
  const items = useCartItems();
  const hydrated = useHydrated();
  const router = useRouter();
  const { toast } = useToast();
  const count = cartCount(items);
  const subtotalMinor = items.reduce((total, item) => {
    const product = shop.products.find((candidate) => candidate.id === item.id);
    return total + Math.round((product?.price ?? item.price) * 100) * item.qty;
  }, 0);
  const subtotal = money2(subtotalMinor / 100);
  const unavailable = items.some((item) => {
    const product = shop.products.find((candidate) => candidate.id === item.id);
    return item.type !== 'product' || !product || product.sample || !product.named;
  });

  useEffect(() => {
    cart.syncPrices(shop.products);
  }, [shop.products]);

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
        {unavailable ? (
          <p className="summary__note">
            Sample products and subscription plans are not available to order. Remove them to
            continue.
          </p>
        ) : null}
        <button
          className="btn btn--solid"
          type="button"
          disabled={unavailable}
          onClick={() => {
            router.push('/checkout');
          }}
        >
          Continue to checkout
        </button>
        <p className="summary__note">
          Demo-only order requests. Sign in is required; no payment is taken. Shipping and taxes are
          not calculated.
        </p>
      </aside>
    </div>
  );
}
