import { customerRuntime } from '@/lib/customer/runtime';
import { handleDonationRequest } from '@/lib/payments/donations';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  try {
    return await handleDonationRequest(request, await customerRuntime());
  } catch {
    console.error('[paypal] D1 is unavailable.');
    return Response.json(
      { error: 'Online giving is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
