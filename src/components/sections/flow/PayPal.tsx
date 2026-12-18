'use client';

import { useEffect, useState } from 'react';

import type { CustomerOrder } from '@/lib/customer/types';
import { money2 } from '@/lib/demo/format';
import type { TaxRates } from '@/lib/shop/us';

export interface PayPalSettings {
  test: boolean;
  shippingMinor: number;
  taxRates?: TaxRates;
}

/** Undefined while loading; null when online payment is not set up. */
export function usePayPal(): PayPalSettings | null | undefined {
  const [settings, setSettings] = useState<PayPalSettings | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void fetch('/api/payments/paypal', { cache: 'no-store' })
      .then(async (response) => {
        const result = (await response.json()) as { paypal?: PayPalSettings | null };
        if (active) setSettings(response.ok ? (result.paypal ?? null) : null);
      })
      .catch(() => {
        // Without an answer the page behaves as if payment is not set up.
        if (active) setSettings(null);
      });
    return () => {
      active = false;
    };
  }, []);
  return settings;
}

/** Sends the buyer to PayPal for a saved order, or returns the problem to show. */
export async function goToPayPal(orderId: string): Promise<string> {
  try {
    const response = await fetch('/api/payments/paypal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });
    const result = (await response.json()) as { approveUrl?: string; error?: string };
    // The order turned out to be paid or waiting already: show its current state.
    if (response.status === 409) {
      window.location.reload();
      return '';
    }
    if (!response.ok || !result.approveUrl) return result.error ?? 'We could not reach PayPal.';
    window.location.assign(result.approveUrl);
    return '';
  } catch {
    return 'We could not contact the server. Please try again.';
  }
}

export function canPay(order: CustomerOrder, paypal: PayPalSettings | null | undefined): boolean {
  const status = order.payment?.status;
  return Boolean(paypal) && (!status || status === 'created' || status === 'failed');
}

/** One sentence saying whether the order is paid. */
export function paymentText(order: CustomerOrder): string {
  const payment = order.payment;
  if (!payment) return 'Not paid. No payment was taken.';
  const amount = money2(payment.amountMinor / 100);
  const text = {
    created: 'Not paid. The PayPal payment was not completed.',
    failed: 'Not paid. PayPal refused the payment.',
    pending: `Payment of ${amount} is waiting for PayPal to confirm it.`,
    paid: `Paid ${amount} with PayPal.`,
    refunded: 'Refunded through PayPal (fully or partly).',
  }[payment.status];
  return payment.test ? `${text} (PayPal test mode: no real money.)` : text;
}

export function PayButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <>
      <button
        className="btn btn--solid"
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setProblem('');
          void goToPayPal(orderId).then((message) => {
            if (!message) return;
            setProblem(message);
            setBusy(false);
          });
        }}
      >
        {busy ? 'Opening PayPal…' : 'Pay with PayPal'}
      </button>
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}
