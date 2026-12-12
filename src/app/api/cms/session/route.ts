import { cmsRequestAllowed, cmsSessionCookie, hasCmsSession } from '@/lib/auth/cms-session';

export function GET(request: Request): Response {
  const authenticated = hasCmsSession(request);
  return Response.json({ authenticated }, { status: authenticated ? 200 : 401 });
}

export function DELETE(request: Request): Response {
  if (!cmsRequestAllowed(request)) return new Response(null, { status: 403 });
  const cookie = cmsSessionCookie(process.env, true);
  return new Response(null, { status: 204, headers: cookie ? { 'Set-Cookie': cookie } : {} });
}
