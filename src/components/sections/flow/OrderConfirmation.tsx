'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { CustomerOrder } from '@/lib/customer/types';
import { formatDate, money2 } from '@/lib/demo/format';

import { canPay, PayButton, paymentText, usePayPal } from './PayPal';

function minorUnits(amount: number): string {
  return money2(amount / 100);
}

export function OrderLines({ order }: { order: CustomerOrder }) {
  return (
    <>
      <ul className="co-lines">
        {order.items.map((item) => (
          <li className="co-line" key={item.productId}>
            <span>
              {item.name}
              {item.quantity > 1 ? ` × ${item.quantity}` : ''}
            </span>
            <strong>{minorUnits(item.lineTotalMinor)}</strong>
          </li>
        ))}
      </ul>
      <p className="co-total">
        <span>USD subtotal</span>
        <strong>{minorUnits(order.subtotalMinor)}</strong>
      </p>
    </>
  );
}

interface ApiResult {
  error?: string;
  order?: CustomerOrder;
}

export function OrderConfirmation() {
  const search = useSearchParams();
  const id = search.get('id');
  const emailSent = search.get('emailSent');
  const returned = search.get('payment');
  const paypal = usePayPal();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [message, setMessage] = useState(
    id ? 'Loading your order…' : 'No order number was provided.',
  );

  useEffect(() => {
    let active = true;
    if (id) {
      void fetch(`/api/orders?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
        .then(async (response) => {
          const result = (await response.json()) as ApiResult;
          if (!active) return;
          if (!response.ok) {
            setMessage(result.error ?? 'We could not load that order.');
            return;
          }
          setOrder(result.order ?? null);
          setMessage(result.order ? '' : 'We could not find that order.');
        })
        .catch(() => {
          if (active) setMessage('We could not contact the server. Please try again.');
        });
    }
    return () => {
      active = false;
    };
  }, [id]);

  if (!order) {
    return (
      <div className="empty-state">
        <h2 className="section-title">Order confirmation</h2>
        <p role="status">{message}</p>
        <Link className="btn btn--solid" href="/account">
          Go to My Account
        </Link>
      </div>
    );
  }

  return (
    <div className="oc">
      <h2 className="section-title">
        {paypal || order.payment ? 'Order Confirmation' : 'Demo Order Confirmation'}
      </h2>
      <p>
        <strong>{order.id}</strong> · <span>{formatDate(order.createdAt.slice(0, 10))}</span>
      </p>
      <div className="panel-card">
        {paypal || order.payment ? (
          <>
            <h3>Payment</h3>
            {returned && order.payment?.status !== 'paid' ? (
              <p className="field-error" role="alert">
                {returned === 'declined'
                  ? 'PayPal declined that payment method. Please try another one.'
                  : returned === 'cancelled'
                    ? 'You left PayPal before paying.'
                    : returned === 'notopened'
                      ? 'Your order is saved, but PayPal could not be opened. Please try again.'
                      : 'We could not confirm the payment. Check your PayPal account before paying again.'}
              </p>
            ) : null}
            <p className="payment-note" role="status">
              {paymentText(order)}
            </p>
            {canPay(order, paypal) ? <PayButton orderId={order.id} /> : null}
          </>
        ) : (
          <>
            <h3>Payment not connected</h3>
            <p className="payment-note">
              This is a demo order request only. No payment was taken and this is not a confirmed
              purchase. Shipping and taxes are not included; delivery availability has not been
              confirmed.
            </p>
          </>
        )}
        {emailSent === 'false' ? (
          <p className="field-error" role="alert">
            The order was saved, but we could not send its confirmation email. You can still view it
            in your account.
          </p>
        ) : null}
      </div>
      <div>
        <OrderLines order={order} />
      </div>
      <dl className="order__details">
        <div>
          <dt>Status</dt>
          <dd>{order.payment?.status ?? (paypal ? 'unpaid' : 'Demo only — unpaid')}</dd>
        </div>
        <div>
          <dt>Shipping</dt>
          <dd>{order.payment ? minorUnits(order.payment.shippingMinor) : 'Not calculated'}</dd>
        </div>
        <div>
          <dt>Sales tax</dt>
          <dd>{order.payment ? minorUnits(order.payment.taxMinor) : 'Not calculated'}</dd>
        </div>
        <div>
          <dt>Ship to</dt>
          <dd>
            {order.customerName}, {order.shippingAddress}, {order.shippingCity}
            {order.shippingRegion ? `, ${order.shippingRegion}` : ''} {order.shippingPostalCode},{' '}
            {order.shippingCountry}
          </dd>
        </div>
      </dl>
      <div className="btn-row">
        <Link className="btn btn--solid" href="/account#orders">
          View My Orders
        </Link>
        <Link className="btn" href="/shop">
          Keep shopping
        </Link>
      </div>
    </div>
  );
}
