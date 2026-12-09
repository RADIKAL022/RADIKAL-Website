'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { type DemoOrder, formatDate, money2, useHydrated, useOrders } from '@/lib/demo/store';

export function OrderLines({ order }: { order: DemoOrder }) {
  return (
    <>
      <ul className="co-lines">
        {order.items.map((item) => (
          <li className="co-line" key={item.key}>
            <span>
              {item.name}
              {item.qty > 1 ? ` × ${item.qty}` : ''}
            </span>
            <strong>{money2(item.price * item.qty)}</strong>
          </li>
        ))}
      </ul>
      <p className="co-total">
        <span>Subtotal</span>
        <strong>{money2(order.subtotal)}</strong>
      </p>
    </>
  );
}

/** The page after a demonstration order: shows the order saved in this browser. */
export function OrderConfirmation() {
  const id = useSearchParams().get('id');
  const orders = useOrders();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  const order = orders.find((o) => o.id === id);
  if (!order) {
    return (
      <div className="empty-state">
        <h2 className="section-title">We Can’t Find That Order</h2>
        <p>Demo orders are saved in this browser only.</p>
        <Link className="btn btn--solid" href="/shop">
          Shop RADIKAL
        </Link>
      </div>
    );
  }
  return (
    <div className="oc">
      <h2 className="section-title">Your Demo Order</h2>
      <p>
        <strong>{order.id}</strong> · <span>{formatDate(order.date)}</span>
      </p>
      <div>
        <OrderLines order={order} />
      </div>
      <p className="payment-note">
        In the live site this page confirms the real order and sends a receipt by email. Shipping
        time and cost are pending RADIKAL’s confirmation.
      </p>
      <div className="btn-row">
        <Link className="btn btn--solid" href="/account#orders">
          View in My Account
        </Link>
        <Link className="btn" href="/shop">
          Keep shopping
        </Link>
      </div>
    </div>
  );
}
