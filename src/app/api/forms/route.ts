import { customerRuntime } from '@/lib/customer/runtime';
import { handleFormRequest } from '@/lib/forms/handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  try {
    return await handleFormRequest(request, await customerRuntime());
  } catch {
    console.error('[forms] D1 is unavailable.');
    return Response.json(
      { error: 'This form is temporarily unavailable. Please try again later.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
