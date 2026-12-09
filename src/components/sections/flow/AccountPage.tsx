'use client';

import Link from 'next/link';

import { Field, Form, formValue } from '@/components/proto/Form';
import { PendingLink } from '@/components/proto/PendingLink';
import { useToast } from '@/components/proto/SiteProviders';
import { useTabs } from '@/components/proto/Tabs';
import {
  type DemoSession,
  formatDate,
  store,
  useCartItems,
  useHydrated,
  useOrders,
  useSession,
} from '@/lib/demo/store';

import { OrderLines } from './OrderConfirmation';

const KEYS = ['dashboard', 'orders', 'subscription', 'addresses', 'details'] as const;
const LABELS: Record<(typeof KEYS)[number], string> = {
  dashboard: 'Dashboard',
  orders: 'Orders',
  subscription: 'Subscription',
  addresses: 'Addresses',
  details: 'Account details',
};

function BagSummary() {
  const items = useCartItems();
  const sub = items.find((item) => item.type === 'subscription');
  if (!sub) {
    return (
      <>
        <p>No active subscription.</p>
        <Link className="btn btn--solid" href="/the-bag#subscribe">
          Choose a bag
        </Link>
      </>
    );
  }
  return (
    <>
      <p>
        <strong>{sub.name}</strong>
      </p>
      <p>{sub.meta}</p>
      <p className="muted">In your cart — not yet purchased (demo).</p>
      <Link className="btn" href="/cart">
        Go to cart
      </Link>
    </>
  );
}

function Signed({ session }: { session: DemoSession }) {
  const tabs = useTabs(KEYS, { hash: true });
  const orders = useOrders();
  const { toast } = useToast();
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
            Hello, <span>{session.name || 'friend'}</span>
            <span className="demo-flag">Demo account</span>
          </h2>
          <p>
            Signed in as <strong>{session.email}</strong> · member since{' '}
            <span>{formatDate(session.since)}</span>.
          </p>
          <div className="panel-card">
            <h3>Your bag</h3>
            <div>
              <BagSummary />
            </div>
          </div>
          <button
            className="btn btn--ghost btn--small"
            type="button"
            onClick={() => {
              store.del('session');
              toast('Signed out of the demo account.');
            }}
          >
            Sign out
          </button>
        </div>
        <div {...tabs.panel('orders')}>
          <h2 className="section-title">Orders</h2>
          <div>
            {orders.length ? (
              orders.map((order) => (
                <article className="order" key={order.id}>
                  <header>
                    <h3>Demo order {order.id}</h3>
                    <span className="muted">{formatDate(order.date)}</span>
                  </header>
                  <OrderLines order={order} />
                </article>
              ))
            ) : (
              <div className="panel-card">
                <p className="order-empty">
                  No orders yet. Orders placed through the demo checkout appear here.
                </p>
                <Link className="btn" href="/shop">
                  Shop RADIKAL
                </Link>
              </div>
            )}
          </div>
        </div>
        <div {...tabs.panel('subscription')}>
          <h2 className="section-title">Subscription</h2>
          <div className="panel-card">
            <BagSummary />
          </div>
          <div className="panel-card">
            <h3>Manage Your Bag</h3>
            <div className="btn-row">
              <PendingLink
                className="btn btn--ghost btn--small"
                note="Demo: skipping the next bag will be handled by the subscription platform at launch."
              >
                Skip next bag
              </PendingLink>
              <PendingLink
                className="btn btn--ghost btn--small"
                note="Demo: pausing will be handled by the subscription platform at launch."
              >
                Pause subscription
              </PendingLink>
              <PendingLink
                className="btn btn--ghost btn--small"
                note="Demo: cancelling will be handled by the subscription platform at launch. Renewal and cancellation terms are pending RADIKAL’s confirmation."
              >
                Cancel subscription
              </PendingLink>
            </div>
            <p className="muted" style={{ marginTop: 14 }}>
              Design demonstration. Real controls depend on the renewal and cancellation terms
              RADIKAL still has to confirm.
            </p>
          </div>
        </div>
        <div {...tabs.panel('addresses')}>
          <h2 className="section-title">Addresses</h2>
          <div className="panel-card">
            <p className="order-empty">No saved addresses.</p>
            <PendingLink
              className="btn btn--small"
              note="Address book will be provided by the e-commerce platform (prototype)."
            >
              Add an address
            </PendingLink>
          </div>
        </div>
        <div {...tabs.panel('details')}>
          <h2 className="section-title">Account Details</h2>
          <Form
            className="panel-card"
            keep
            onValid={(form) => {
              const name = formValue(new FormData(form), 'name') || session.name;
              store.set('session', { ...session, name });
              return 'Saved on this device (demo).';
            }}
          >
            <Field
              id="d-name"
              label="First name"
              name="name"
              required
              defaultValue={session.name}
            />
            <Field
              id="d-email"
              label="Email address"
              name="email"
              type="email"
              required
              readOnly
              defaultValue={session.email}
            />
            <button className="btn btn--solid" type="submit">
              Save changes
            </button>
          </Form>
        </div>
      </div>
    </div>
  );
}

/** "My Account": a demonstration area stored in this browser only. */
export function AccountPage() {
  const session = useSession();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  if (!session) {
    return (
      <div className="empty-state">
        <h2>You’re Not Signed In</h2>
        <p>Sign in to see your orders and subscription.</p>
        <Link className="btn btn--solid" href="/login">
          Login to Your Account
        </Link>
      </div>
    );
  }
  return <Signed session={session} />;
}
