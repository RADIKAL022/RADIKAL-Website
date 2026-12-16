import { handleCustomerRequest } from '@/lib/customer/auth';
import { customerRuntime } from '@/lib/customer/runtime';

export const dynamic = 'force-dynamic';

async function handle(request: Request): Promise<Response> {
  try {
    return await handleCustomerRequest(request, await customerRuntime());
  } catch {
    console.error('[customer] D1 customer service is unavailable.');
    return Response.json(
      { error: 'Customer accounts are temporarily unavailable. Please try again later.' },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      },
    );
  }
}

export function GET(request: Request): Promise<Response> {
  return handle(request);
}

export function POST(request: Request): Promise<Response> {
  return handle(request);
}
