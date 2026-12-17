import { customerRuntime } from '@/lib/customer/runtime';
import { handlePaymentWebhook } from '@/lib/payments/checkout';

export const dynamic = 'force-dynamic';

async function handle(request: Request): Promise<Response> {
  try {
    return await handlePaymentWebhook(request, await customerRuntime());
  } catch {
    console.error('[paypal] D1 is unavailable.');
    return Response.json(
      { error: 'Payment is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
