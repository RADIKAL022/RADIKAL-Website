import { handleAdminLogin } from '@/lib/auth/admin-email-login';
import { customerRuntime } from '@/lib/customer/runtime';

export const dynamic = 'force-dynamic';

/** Editor login by emailed code (see `admin-email-login.ts`). */
export async function POST(request: Request): Promise<Response> {
  try {
    return await handleAdminLogin(request, await customerRuntime());
  } catch {
    console.error('[admin-login] D1 is unavailable.');
    return Response.json(
      { error: 'The admin login is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export function GET(): Response {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
