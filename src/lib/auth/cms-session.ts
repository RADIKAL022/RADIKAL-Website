import 'server-only';

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { getCloudflareContext } from '@opennextjs/cloudflare';

import { resolveAdminUrl } from '@/lib/site-url';

const SESSION = 'radikal_cms_session';
const TTL = 60 * 60 * 4;

function signature(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function cmsSessionCookie(env: Readonly<Record<string, string | undefined>>, clear = false) {
  const secret = env.CMS_SESSION_SECRET?.trim();
  if (!clear && (!secret || secret.length < 32)) return null;
  const expires = String(Math.floor(Date.now() / 1000) + TTL);
  const payload = `${expires}.${randomBytes(16).toString('base64url')}`;
  const value = clear || !secret ? '' : `${payload}.${signature(payload, secret)}`;
  const secure = resolveAdminUrl(env).startsWith('https:') ? '; Secure' : '';
  return `${SESSION}=${value}; Path=/api/cms; HttpOnly; SameSite=Strict; Max-Age=${clear ? 0 : TTL}${secure}`;
}

function requestEnv(): Readonly<Record<string, string | undefined>> {
  try {
    const env = getCloudflareContext().env as Record<string, unknown>;
    const settings = { ...process.env };
    for (const name of [
      'CMS_LOCAL_ADMIN',
      'CMS_SESSION_SECRET',
      'NEXT_PUBLIC_ADMIN_URL',
      'NEXT_PUBLIC_SITE_URL',
    ]) {
      const value = env[name];
      if (typeof value === 'string') settings[name] = value;
    }
    return settings;
  } catch {
    return process.env;
  }
}

function isLoopback(url: URL): boolean {
  return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

function allowedOrigin(request: Request, env: Readonly<Record<string, string | undefined>>) {
  const url = new URL(request.url);
  const adminOrigin = resolveAdminUrl(env);
  const admin = new URL(adminOrigin);
  // Wrangler can present a different loopback hostname than the browser used.
  const localEditor =
    env.CMS_LOCAL_ADMIN === '1' && isLoopback(url) && isLoopback(admin) && url.port === admin.port;
  if (url.origin !== adminOrigin && !localEditor) return false;
  const requestOrigin = request.headers.get('origin');
  if (
    requestOrigin !== null &&
    requestOrigin !== adminOrigin &&
    !(localEditor && requestOrigin === url.origin)
  ) {
    return false;
  }
  return ['GET', 'HEAD'].includes(request.method) || requestOrigin !== null;
}

export function cmsRequestAllowed(request: Request): boolean {
  return allowedOrigin(request, requestEnv());
}

export function hasCmsSession(request: Request): boolean {
  const env = requestEnv();
  if (!allowedOrigin(request, env)) return false;
  const url = new URL(request.url);
  if (env.CMS_LOCAL_ADMIN === '1' && isLoopback(url)) {
    return true;
  }

  const secret = env.CMS_SESSION_SECRET?.trim();
  const value = request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION}=`))
    ?.slice(SESSION.length + 1);
  if (!secret || secret.length < 32 || !value) return false;
  const match = /^(\d{10})\.([\w-]{22})\.([\w-]{43})$/.exec(value);
  if (!match) return false;
  const [, expires, nonce, digest] = match;
  if (!expires || !nonce || !digest) return false;
  if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  return timingSafeEqual(
    Buffer.from(digest),
    Buffer.from(signature(`${expires}.${nonce}`, secret)),
  );
}
