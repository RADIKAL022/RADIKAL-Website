import { cmsRequestAllowed, localSignInAvailable, localSignInCookie } from '@/lib/auth/cms-session';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'no-store' };

/** Tells the login screen whether to offer signing in without email (`npm run dev` only). */
export function GET(request: Request): Response {
  return Response.json({ available: localSignInAvailable(request) }, { headers });
}

export function POST(request: Request): Response {
  if (!localSignInAvailable(request) || !cmsRequestAllowed(request)) {
    return new Response(null, { status: 404, headers });
  }
  return new Response(null, {
    status: 204,
    headers: { ...headers, 'Set-Cookie': localSignInCookie() },
  });
}
