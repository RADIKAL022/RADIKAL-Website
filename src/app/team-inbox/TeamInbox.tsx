'use client';

import { useCallback, useEffect, useState } from 'react';

import type { Inbox } from '@/lib/forms/inbox';

type State = { status: 'loading' | 'signedOut' | 'failed' } | { status: 'ready'; inbox: Inbox };

const when = (iso: string) => new Date(iso).toLocaleString();

async function load(): Promise<State> {
  try {
    const response = await fetch('/api/cms/inbox', { cache: 'no-store' });
    if (response.status === 401) return { status: 'signedOut' };
    if (!response.ok) return { status: 'failed' };
    return { status: 'ready', inbox: (await response.json()) as Inbox };
  } catch {
    return { status: 'failed' };
  }
}

/** Orders, messages and newsletter addresses for signed-in editors. Text is shown as text only. */
export function TeamInbox() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    void load().then(setState);
  }, []);

  const remove = useCallback(async (kind: 'message' | 'subscriber' | 'problem', id: string) => {
    if (kind !== 'problem' && !window.confirm('Delete this permanently?')) return;
    const response = await fetch('/api/cms/inbox', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id }),
    });
    if (!response.ok) window.alert('It could not be deleted. Sign in to the admin and try again.');
    setState(await load());
  }, []);

  return (
    <section className="section" aria-labelledby="inbox-title">
      <div className="container">
        <h1 id="inbox-title">Team inbox</h1>
        {state.status === 'loading' ? <p role="status">Loading…</p> : null}
        {state.status === 'signedOut' ? (
          <p>
            {/* The admin is a static page, not a Next route. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="underline" href="/admin">
              Sign in to the admin
            </a>
            , then open this page again.
          </p>
        ) : null}
        {state.status === 'failed' ? (
          <p role="alert">The inbox could not be loaded. Please try again later.</p>
        ) : null}
        {state.status === 'ready' ? (
          <div className="flex flex-col gap-10">
            {state.inbox.problems.length > 0 ? (
              <section aria-labelledby="inbox-problems">
                <h2 id="inbox-problems">Problems ({state.inbox.problems.length})</h2>
                <ul className="mt-4 flex flex-col gap-2">
                  {state.inbox.problems.map((problem) => (
                    <li key={problem.code} className="rounded-lg border p-4 wrap-anywhere">
                      <p>
                        <strong>{problem.message}</strong>
                      </p>
                      <p>
                        {problem.occurrences} times, last on {when(problem.lastAt)}
                      </p>
                      <button
                        type="button"
                        className="underline"
                        aria-label={`Clear: ${problem.message}`}
                        onClick={() => {
                          void remove('problem', problem.code);
                        }}
                      >
                        Clear
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-labelledby="inbox-donations">
              <h2 id="inbox-donations">Donations ({state.inbox.donations.length})</h2>
              <ul className="mt-4 flex flex-col gap-2">
                {state.inbox.donations.map((donation) => (
                  <li key={donation.id} className="wrap-anywhere">
                    ${(donation.amountMinor / 100).toFixed(2)} · {donation.program} ·{' '}
                    {donation.monthly ? 'every month, ' : ''}
                    {donation.cancelledAt
                      ? 'stopped'
                      : donation.monthly && donation.status === 'paid'
                        ? 'active'
                        : donation.status}
                    {donation.test ? ' (test)' : ''} · {when(donation.createdAt)}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="inbox-orders">
              <h2 id="inbox-orders">Orders ({state.inbox.orders.length})</h2>
              <p>Send an order only when it says paid without “test”. The newest 200 are shown.</p>
              <ul className="mt-4 flex flex-col gap-4">
                {state.inbox.orders.map((order) => (
                  <li key={order.id} className="rounded-lg border p-4 wrap-anywhere">
                    <p>
                      <strong>{order.customerName}</strong> ·{' '}
                      <a className="underline" href={`mailto:${order.email}`}>
                        {order.email}
                      </a>
                    </p>
                    <p>
                      {order.items} · ${(order.subtotalMinor / 100).toFixed(2)}
                    </p>
                    <p>{order.address}</p>
                    <p>PayPal: {order.payment ?? 'not used, nothing was paid'}</p>
                    <p>
                      {when(order.createdAt)} · {order.id}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="inbox-messages">
              <h2 id="inbox-messages">Messages ({state.inbox.messages.length})</h2>
              <ul className="mt-4 flex flex-col gap-4">
                {state.inbox.messages.map((message) => (
                  <li key={message.id} className="rounded-lg border p-4 wrap-anywhere">
                    <p>
                      <strong>{message.name}</strong> ·{' '}
                      <a className="underline" href={`mailto:${message.email}`}>
                        {message.email}
                      </a>{' '}
                      · {message.topic}
                    </p>
                    <p className="whitespace-pre-wrap">{message.message}</p>
                    <p>{when(message.createdAt)}</p>
                    <button
                      type="button"
                      className="underline"
                      aria-label={`Delete message from ${message.name}`}
                      onClick={() => {
                        void remove('message', message.id);
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="inbox-newsletter">
              <h2 id="inbox-newsletter">Newsletter ({state.inbox.subscribers.length})</h2>
              <p>
                Addresses typed in the footer box are not confirmed by email; account holders’ are.
              </p>
              <ul className="mt-4 flex flex-col gap-2">
                {state.inbox.subscribers.map((subscriber) => (
                  <li key={subscriber.email} className="flex flex-wrap gap-3 wrap-anywhere">
                    <span>{subscriber.email}</span>
                    <button
                      type="button"
                      className="underline"
                      aria-label={`Remove ${subscriber.email}`}
                      onClick={() => {
                        void remove('subscriber', subscriber.email);
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}
      </div>
    </section>
  );
}
