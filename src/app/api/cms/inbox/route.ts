import { hasCmsSession } from '@/lib/auth/cms-session';
import { customerRuntime } from '@/lib/customer/runtime';
import { handleInboxRequest } from '@/lib/forms/inbox';

export const dynamic = 'force-dynamic';

async function handle(request: Request): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  // Editors only; for anything but GET this also requires the request to come from the admin.
  if (!hasCmsSession(request)) {
    return Response.json({ error: 'Sign in to the admin first.' }, { status: 401, headers });
  }
  try {
    return await handleInboxRequest(request, (await customerRuntime()).db);
  } catch {
    console.error('[inbox] D1 is unavailable.');
    return Response.json({ error: 'The inbox is unavailable.' }, { status: 503, headers });
  }
}

export function GET(request: Request): Promise<Response> {
  return handle(request);
}

export function DELETE(request: Request): Promise<Response> {
  return handle(request);
}
