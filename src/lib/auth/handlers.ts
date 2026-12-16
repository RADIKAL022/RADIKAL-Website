import { randomBytes } from 'node:crypto';

import { resolveGithubRepo } from '@/lib/github-repo';
import { resolveAdminUrl } from '@/lib/site-url';

import { cmsSessionCookie } from './cms-session';
import {
  buildAuthorizeUrl,
  type CallbackOutcome,
  createState,
  exchangeCodeForToken,
  type FetchLike,
  hasWriteAccess,
  renderCallbackPage,
  statesMatch,
} from './github-oauth';
import { clientKey, type RateLimiter } from './rate-limit';

/**
 * Request handlers for `/api/auth` and `/api/callback`, written against the standard
 * Request/Response API with injected dependencies so they can be tested end to end.
 */

export const STATE_COOKIE = 'decap_oauth_state';
const STATE_TTL_SECONDS = 600;
const CALLBACK_PATH = '/api/callback';

export interface AuthDeps {
  env: Readonly<Record<string, string | undefined>>;
  fetch: FetchLike;
  rateLimiter: RateLimiter;
}

interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  repo: string;
  /** Where the CMS runs (the site, or its own admin domain): the only origin the login answers. */
  adminOrigin: string;
  redirectUri: string;
}

function readConfig(env: AuthDeps['env']): OAuthConfig | null {
  const clientId = env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = env.GITHUB_CLIENT_SECRET?.trim();
  const repo = resolveGithubRepo(env);
  if (!clientId || !clientSecret || !repo) return null;
  const adminOrigin = resolveAdminUrl(env);
  return {
    clientId,
    clientSecret,
    repo,
    adminOrigin,
    // Fixed path on the configured origin: no user input decides where GitHub sends people.
    redirectUri: `${adminOrigin}${CALLBACK_PATH}`,
  };
}

const baseHeaders = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

function textResponse(
  status: number,
  message: string,
  extra: Readonly<Record<string, string>> = {},
): Response {
  return new Response(message, {
    status,
    headers: { ...baseHeaders, 'Content-Type': 'text/plain; charset=utf-8', ...extra },
  });
}

function stateCookie(value: string, secure: boolean, maxAge: number): string {
  return [
    `${STATE_COOKIE}=${value}`,
    `Path=${CALLBACK_PATH}`,
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

/** GET /api/auth: start the GitHub login. */
export function handleAuthRequest(request: Request, deps: AuthDeps): Response {
  if (!deps.rateLimiter.allow(`auth:${clientKey(request.headers)}`)) {
    return textResponse(429, 'Too many login attempts. Please wait a minute.', {
      'Retry-After': '60',
    });
  }
  const provider = new URL(request.url).searchParams.get('provider');
  if (provider !== null && provider !== 'github') {
    return textResponse(400, 'Unsupported login provider.');
  }
  const config = readConfig(deps.env);
  if (!config) {
    return textResponse(
      500,
      'The CMS login is not configured (GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, GITHUB_REPO).',
    );
  }
  const storage = new URL(request.url).searchParams.get('mode') === 'storage';
  // Editors normally sign in by emailed code (/api/admin-login); GitHub is opt-in.
  if (storage && deps.env.CMS_GITHUB_LOGIN !== '1') {
    return textResponse(404, 'GitHub editor login is turned off. Use the email code on /admin.');
  }
  if (
    storage &&
    (new URL(request.url).origin !== config.adminOrigin || !cmsSessionCookie(deps.env))
  ) {
    return textResponse(
      503,
      'CMS storage login requires the configured admin origin and CMS_SESSION_SECRET.',
    );
  }
  const state = storage ? `storage.${createState()}` : createState();
  const location = buildAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    state,
  });
  return new Response(null, {
    status: 302,
    headers: {
      ...baseHeaders,
      Location: location,
      'Set-Cookie': stateCookie(state, config.adminOrigin.startsWith('https:'), STATE_TTL_SECONDS),
    },
  });
}

/** GET /api/callback: finish the login and hand the token to Decap CMS. */
export async function handleCallbackRequest(request: Request, deps: AuthDeps): Promise<Response> {
  if (!deps.rateLimiter.allow(`callback:${clientKey(request.headers)}`)) {
    return textResponse(429, 'Too many login attempts. Please wait a minute.', {
      'Retry-After': '60',
    });
  }
  const config = readConfig(deps.env);
  if (!config) {
    return textResponse(500, 'The CMS login is not configured.');
  }

  const params = new URL(request.url).searchParams;
  const outcome = await resolveOutcome(request, params, config, deps.fetch);
  if (outcome.status === 'success' && params.get('state')?.startsWith('storage.')) {
    if (deps.env.CMS_GITHUB_LOGIN !== '1') {
      return textResponse(404, 'GitHub editor login is turned off. Use the email code on /admin.');
    }
    const session = cmsSessionCookie(deps.env);
    if (!session || new URL(request.url).origin !== config.adminOrigin) {
      return textResponse(503, 'CMS storage login is not configured for this origin.');
    }
    const headers = new Headers({ ...baseHeaders, Location: `${config.adminOrigin}/admin` });
    headers.append('Set-Cookie', stateCookie('', config.adminOrigin.startsWith('https:'), 0));
    headers.append('Set-Cookie', session);
    return new Response(null, { status: 303, headers });
  }
  const nonce = randomBytes(16).toString('base64');

  return new Response(renderCallbackPage({ outcome, targetOrigin: config.adminOrigin, nonce }), {
    status: outcome.status === 'success' ? 200 : 403,
    headers: {
      ...baseHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      // The state is single-use: clear it whatever the outcome.
      'Set-Cookie': stateCookie('', config.adminOrigin.startsWith('https:'), 0),
    },
  });
}

async function resolveOutcome(
  request: Request,
  params: URLSearchParams,
  config: OAuthConfig,
  fetch: FetchLike,
): Promise<CallbackOutcome> {
  if (!statesMatch(readCookie(request, STATE_COOKIE), params.get('state'))) {
    return { status: 'error', message: 'Login expired or was tampered with. Please try again.' };
  }
  const githubError = params.get('error');
  if (githubError) {
    return {
      status: 'error',
      message:
        githubError === 'access_denied' ? 'Login was cancelled.' : 'GitHub refused the login.',
    };
  }
  const code = params.get('code');
  if (!code) {
    return { status: 'error', message: 'GitHub did not return a login code.' };
  }

  const exchange = await exchangeCodeForToken({
    code,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.redirectUri,
    fetch,
  });
  if (!exchange.ok) {
    return { status: 'error', message: exchange.error };
  }
  if (!(await hasWriteAccess({ token: exchange.token, repo: config.repo, fetch }))) {
    return {
      status: 'error',
      message:
        'Your GitHub account does not have write access to the website repository. Ask the site owner to add you as a collaborator.',
    };
  }
  return { status: 'success', token: exchange.token };
}
