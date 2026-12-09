'use client';

import Link from 'next/link';

import { cx } from '@/lib/cx';
import { cart, type CartItem, money2 } from '@/lib/demo/store';

import { Icon } from './Icon';
import { useToast } from './SiteProviders';

/** One cart row, shared by the cart drawer and the cart page. */
export function CartLine({ item, compact = false }: { item: CartItem; compact?: boolean }) {
  const { toast } = useToast();
  const subscription = item.type === 'subscription';
  return (
    <li className={cx('cart-line', compact && 'cart-line--compact')}>
      <Link className="cart-line__media" href={item.href} tabIndex={-1} aria-hidden="true">
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="art" src={item.image.src} alt={item.image.alt} loading="lazy" />
        ) : null}
      </Link>
      <div className="cart-line__info">
        <Link className="cart-line__name" href={item.href}>
          {item.name}
        </Link>
        <p className="cart-line__meta">
          {item.meta ?? ''}
          {item.sample ? ' · Sample listing' : ''}
        </p>
        <p className="cart-line__unit">
          {subscription ? `${money2(item.price)}/month` : `${money2(item.price)} each`}
        </p>
      </div>
      {subscription ? (
        <p className="cart-line__fixed">Qty 1</p>
      ) : (
        <div className="qty" role="group" aria-label={`Quantity for ${item.name}`}>
          <button
            type="button"
            className="qty__btn"
            aria-label="Decrease quantity"
            onClick={() => {
              cart.setQty(item.key, item.qty - 1);
            }}
          >
            <Icon name="minus" />
          </button>
          <input
            className="qty__input"
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            value={item.qty}
            aria-label="Quantity"
            onChange={(event) => {
              cart.setQty(item.key, Number(event.target.value));
            }}
          />
          <button
            type="button"
            className="qty__btn"
            aria-label="Increase quantity"
            onClick={() => {
              cart.setQty(item.key, item.qty + 1);
            }}
          >
            <Icon name="plus" />
          </button>
        </div>
      )}
      <p className="cart-line__total">{money2(item.price * item.qty)}</p>
      <button
        type="button"
        className="cart-line__remove"
        onClick={() => {
          cart.remove(item.key);
          toast(`${item.name} removed from your cart.`);
        }}
      >
        <Icon name="trash" />
        <span>Remove</span>
      </button>
    </li>
  );
}
