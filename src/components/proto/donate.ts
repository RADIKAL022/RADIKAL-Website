/** Starts a donation on PayPal, in the shape `Form`'s `onValid` returns. */
export async function sendDonation(
  amount: string,
  monthly: boolean,
): Promise<string | { error: string }> {
  const failed = { error: 'We could not reach PayPal. Please try again.' };
  try {
    const response = await fetch('/api/donations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // The page the donor is on, so PayPal can send them back to it.
        program: window.location.pathname.split('/')[1] ?? '',
        amountMinor: Math.round(Number(amount) * 100),
        monthly,
      }),
    });
    const result = (await response.json()) as { approveUrl?: string; error?: string };
    if (!response.ok || !result.approveUrl) {
      return result.error ? { error: result.error } : failed;
    }
    window.location.assign(result.approveUrl);
    return 'Opening PayPal…';
  } catch {
    return failed;
  }
}
