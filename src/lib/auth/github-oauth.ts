import { randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * GitHub OAuth building blocks for Decap CMS. Pure functions with injectable `fetch`, so every
 * branch (state mismatch, GitHub errors, missing write access) is unit-tested without network.
 */

export const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
export const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
export const GITHUB_API_URL = 'https://api.github.com';

/** Decap needs `repo` to commit to the repository (public or private). */
export const OAUTH_SCOPE = 'repo';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A random, URL-safe value for the OAuth `state` parameter (CSRF protection). */
export function createState(): string {
  return randomBytes(32).toString('base64url');
}

/** Constant-time comparison of two state values. */
export function statesMatch(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function buildAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('scope', OAUTH_SCOPE);
  url.searchParams.set('state', params.state);
  url.searchParams.set('allow_signup', 'false');
  return url.toString();
}

export type ExchangeResult = { ok: true; token: string } | { ok: false; error: string };

/** Trades the one-time `code` for an access token. */
export async function exchangeCodeForToken(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetch: FetchLike;
}): Promise<ExchangeResult> {
  let response: Response;
  try {
    response = await params.fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: params.clientId,
        client_secret: params.clientSecret,
        code: params.code,
        redirect_uri: params.redirectUri,
      }),
    });
  } catch {
    return { ok: false, error: 'Could not reach GitHub. Please try again.' };
  }
  if (!response.ok) {
    return { ok: false, error: `GitHub rejected the login (HTTP ${response.status}).` };
  }
  const body = (await response.json().catch(() => null)) as {
    access_token?: unknown;
    error_description?: unknown;
  } | null;
  if (body && typeof body.access_token === 'string' && body.access_token) {
    return { ok: true, token: body.access_token };
  }
  const reason =
    body && typeof body.error_description === 'string'
      ? body.error_description
      : 'GitHub did not return an access token.';
  return { ok: false, error: reason };
}

/**
 * True only when the token's user can push (write) to `repo`. Anyone can complete GitHub's
 * login, so this is what actually restricts the CMS to collaborators.
 */
export async function hasWriteAccess(params: {
  token: string;
  repo: string;
  fetch: FetchLike;
}): Promise<boolean> {
  try {
    const response = await params.fetch(`${GITHUB_API_URL}/repos/${params.repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${params.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'radikal-website-cms-auth',
      },
    });
    if (!response.ok) return false;
    const body = (await response.json().catch(() => null)) as {
      permissions?: { push?: unknown; admin?: unknown };
    } | null;
    return body?.permissions?.push === true || body?.permissions?.admin === true;
  } catch {
    return false;
  }
}

export type CallbackOutcome =
  { status: 'success'; token: string } | { status: 'error'; message: string };

/**
 * The message Decap CMS expects from the login popup, per its documented handshake:
 * `authorization:github:success:{"token":"…","provider":"github"}` or the `error` variant.
 */
export function decapMessage(outcome: CallbackOutcome): string {
  if (outcome.status === 'success') {
    return `authorization:github:success:${JSON.stringify({ token: outcome.token, provider: 'github' })}`;
  }
  return `authorization:github:error:${JSON.stringify({ message: outcome.message, provider: 'github' })}`;
}

/** Makes a value safe to embed in an inline <script> as a JavaScript literal. */
function scriptLiteral(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replaceAll(String.fromCharCode(0x2028), '\\u2028')
    .replaceAll(String.fromCharCode(0x2029), '\\u2029');
}

/**
 * HTML for the popup's last page. It announces itself to the CMS window (`authorizing:github`),
 * waits for the CMS to answer from the expected origin, then sends the result to that origin
 * only. Nothing is sent to any other window or origin.
 */
export function renderCallbackPage(params: {
  outcome: CallbackOutcome;
  targetOrigin: string;
  nonce: string;
}): string {
  const message = scriptLiteral(decapMessage(params.outcome));
  const origin = scriptLiteral(params.targetOrigin);
  const text =
    params.outcome.status === 'success'
      ? 'Logged in. You can close this window.'
      : 'Login failed. You can close this window and try again.';
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>RADIKAL CMS login</title></head>
<body>
<p>${text}</p>
<script nonce="${params.nonce}">
(function () {
  var origin = ${origin};
  var message = ${message};
  if (!window.opener) return;
  function receive(event) {
    if (event.origin !== origin) return;
    window.removeEventListener('message', receive);
    window.opener.postMessage(message, origin);
  }
  window.addEventListener('message', receive);
  window.opener.postMessage('authorizing:github', origin);
})();
</script>
</body>
</html>`;
}
