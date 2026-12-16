'use client';

import Link from 'next/link';
import { type SubmitEvent, useEffect, useState } from 'react';

import { Check, Field, formValue } from '@/components/proto/Form';
import { useTabs } from '@/components/proto/Tabs';
import type { CustomerOrder, CustomerProfile } from '@/lib/customer/types';
import { formatDate } from '@/lib/demo/format';
import { cart } from '@/lib/demo/store';

import { OrderLines } from './OrderConfirmation';

const KEYS = ['dashboard', 'orders', 'subscription', 'details'] as const;
const LABELS: Record<(typeof KEYS)[number], string> = {
  dashboard: 'Dashboard',
  orders: 'Orders',
  subscription: 'The Bag',
  details: 'Account details',
};

interface ApiResult {
  error?: string;
  message?: string;
  customer?: CustomerProfile;
  orders?: CustomerOrder[];
}

function useCustomerData() {
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  async function reload() {
    setLoading(true);
    setError('');
    try {
      const accountResponse = await fetch('/api/customer', { cache: 'no-store' });
      const account = (await accountResponse.json()) as ApiResult;
      if (accountResponse.ok && !account.customer) {
        setCustomer(null);
        setSignedOut(true);
        return;
      }
      if (!accountResponse.ok) {
        setError(account.error ?? 'We could not load your account.');
        return;
      }
      const ordersResponse = await fetch('/api/orders', { cache: 'no-store' });
      const orderResult = (await ordersResponse.json()) as ApiResult;
      if (ordersResponse.status === 401) {
        setCustomer(null);
        setSignedOut(true);
        return;
      }
      if (!ordersResponse.ok) {
        setError(orderResult.error ?? 'We could not load your orders.');
        return;
      }
      setCustomer(account.customer ?? null);
      setOrders(orderResult.orders ?? []);
      setSignedOut(false);
    } catch {
      setError('We could not contact the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Load the account snapshot from the server once the component mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, []);

  return { customer, setCustomer, orders, loading, error, signedOut, reload };
}

function Signed({
  customer,
  setCustomer,
  orders,
  reload,
}: {
  customer: CustomerProfile;
  setCustomer: (customer: CustomerProfile) => void;
  orders: CustomerOrder[];
  reload: () => Promise<void>;
}) {
  const tabs = useTabs(KEYS, { hash: true });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');

  async function send(
    event: SubmitEvent<HTMLFormElement>,
    action: string,
    values: Record<string, string | boolean>,
  ) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    setProblem('');
    try {
      const response = await fetch('/api/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, email: customer.email, ...values }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok) {
        setProblem(result.error ?? 'We could not save those details.');
        return;
      }
      if (result.customer) setCustomer(result.customer);
      setNotice(result.message ?? 'Your changes are saved.');
    } catch {
      setProblem('We could not contact the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setProblem('');
    try {
      const response = await fetch('/api/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      if (!response.ok) {
        setProblem('We could not sign you out. Please try again.');
        return;
      }
      // The next person on a shared device must not inherit this cart.
      cart.clear();
      await reload();
    } catch {
      setProblem('We could not contact the server. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="account">
      <div
        className="tabs"
        role="tablist"
        aria-label="Account sections"
        aria-orientation="vertical"
      >
        {KEYS.map((key) => (
          <button className="tab" key={key} {...tabs.tab(key)}>
            {LABELS[key]}
          </button>
        ))}
      </div>
      <div>
        <div {...tabs.panel('dashboard')}>
          <h2 className="section-title">
            Hello, <span>{customer.firstName}</span>
          </h2>
          <p>
            Signed in as <strong>{customer.email}</strong> · member since{' '}
            <span>{formatDate(customer.createdAt.slice(0, 10))}</span>.
          </p>
          <p className="muted">
            {customer.emailVerified ? 'Email verified.' : 'Email verification is still pending.'}
          </p>
          <div className="panel-card">
            <h3>Recent orders</h3>
            {orders.length ? (
              <>
                <p>
                  {orders.length} {orders.length === 1 ? 'order request' : 'order requests'} on your
                  account.
                </p>
                <button
                  className="btn btn--small"
                  type="button"
                  onClick={() => {
                    tabs.select('orders');
                  }}
                >
                  View orders
                </button>
              </>
            ) : (
              <>
                <p>No order requests yet.</p>
                <Link className="btn" href="/shop">
                  Browse the shop
                </Link>
              </>
            )}
          </div>
          <div className="panel-card">
            <h3>The Bag</h3>
            <p>
              Subscription ordering and account controls are paused until RADIKAL confirms pricing
              and renewal terms.
            </p>
            <Link className="link-arrow" href="/the-bag">
              Explore The Bag
            </Link>
          </div>
          <button
            className="btn btn--ghost btn--small"
            type="button"
            disabled={busy}
            onClick={() => {
              void signOut();
            }}
          >
            Sign out
          </button>
        </div>

        <div {...tabs.panel('orders')}>
          <h2 className="section-title">Order requests</h2>
          {orders.length ? (
            <div>
              {orders.map((order) => (
                <article className="order" key={order.id}>
                  <header>
                    <h3>Demo order {order.id}</h3>
                    <span className="muted">{formatDate(order.createdAt.slice(0, 10))}</span>
                  </header>
                  <p className="payment-note">
                    Demo only — unpaid. No payment was taken; shipping and taxes are not calculated.
                  </p>
                  <OrderLines order={order} />
                  <Link className="link-arrow" href={`/order-confirmation?id=${order.id}`}>
                    View order details
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="panel-card">
              <p>No order requests yet.</p>
              <Link className="btn" href="/shop">
                Shop RADIKAL
              </Link>
            </div>
          )}
        </div>

        <div {...tabs.panel('subscription')}>
          <h2 className="section-title">The Bag</h2>
          <div className="panel-card">
            <p>
              Subscription purchases, renewals, pauses and cancellations are not available yet. No
              subscription is active on this account.
            </p>
            <p className="muted">
              RADIKAL needs to confirm billing cadence, prices, renewal notices and cancellation
              rules before this can be enabled.
            </p>
            <Link className="btn" href="/the-bag">
              View The Bag
            </Link>
          </div>
        </div>

        <div {...tabs.panel('details')}>
          <h2 className="section-title">Account details</h2>
          <form
            className="panel-card"
            onSubmit={(event) => {
              const data = new FormData(event.currentTarget);
              void send(event, 'update_profile', {
                firstName: formValue(data, 'firstName'),
                lastName: formValue(data, 'lastName'),
                marketingOptIn: data.get('marketingOptIn') === 'on',
              });
            }}
          >
            <div className="form-grid">
              <Field
                id="d-first"
                label="First name"
                name="firstName"
                required
                defaultValue={customer.firstName}
                autoComplete="given-name"
              />
              <Field
                id="d-last"
                label="Last name"
                name="lastName"
                required
                defaultValue={customer.lastName}
                autoComplete="family-name"
              />
              <Field
                id="d-email"
                label="Email address"
                name="email"
                type="email"
                required
                readOnly
                defaultValue={customer.email}
                autoComplete="email"
                full
              />
            </div>
            <Check name="marketingOptIn" defaultChecked={customer.marketingOptIn}>
              Email me about new products and offers
            </Check>
            <button className="btn btn--solid" type="submit" disabled={busy}>
              Save details
            </button>
          </form>

          <form
            className="panel-card"
            onSubmit={(event) => {
              const data = new FormData(event.currentTarget);
              if (formValue(data, 'newPassword') !== formValue(data, 'passwordConfirmation')) {
                setProblem('The new passwords do not match.');
                setNotice('');
                return;
              }
              void send(event, 'change_password', {
                currentPassword: formValue(data, 'currentPassword'),
                newPassword: formValue(data, 'newPassword'),
              });
            }}
          >
            <h3>Change password</h3>
            <Field
              id="old-password"
              label="Current password"
              name="currentPassword"
              type="password"
              required
              autoComplete="current-password"
              full
            />
            <Field
              id="new-password"
              label="New password"
              name="newPassword"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              full
            />
            <Field
              id="confirm-password"
              label="Confirm new password"
              name="passwordConfirmation"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              full
            />
            <button className="btn btn--solid" type="submit" disabled={busy}>
              Change password
            </button>
          </form>
          {problem ? (
            <p className="field-error" role="alert">
              {problem}
            </p>
          ) : null}
          {notice ? (
            <p className="form-status is-success" role="status">
              {notice}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function AccountPage() {
  const { customer, setCustomer, orders, loading, error, signedOut, reload } = useCustomerData();
  if (loading) {
    return (
      <div className="empty-state">
        <p role="status">Loading your account…</p>
      </div>
    );
  }
  if (error && !signedOut) {
    return (
      <div className="empty-state">
        <h2>We Could Not Load Your Account</h2>
        <p role="alert">{error}</p>
        <button
          className="btn btn--solid"
          type="button"
          onClick={() => {
            void reload();
          }}
        >
          Try again
        </button>
      </div>
    );
  }
  if (!customer || signedOut) {
    return (
      <div className="empty-state">
        <h2>You’re Not Signed In</h2>
        <p>Sign in to see your account and order requests.</p>
        <Link className="btn btn--solid" href="/login">
          Sign in to your account
        </Link>
      </div>
    );
  }
  return <Signed customer={customer} setCustomer={setCustomer} orders={orders} reload={reload} />;
}
