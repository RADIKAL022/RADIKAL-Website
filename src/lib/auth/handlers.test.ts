import { describe, expect, it, vi } from 'vitest';

import type { FetchLike } from './github-oauth';
import { type AuthDeps, handleAuthRequest, handleCallbackRequest, STATE_COOKIE } from './handlers';
import { createRateLimiter } from './rate-limit';

const SITE = 'https://radikal.co';
const env = {
  GITHUB_CLIENT_ID: 'client-id',
  GITHUB_CLIENT_SECRET: 'client-secret',
  GITHUB_REPO: 'radikal/radikal-website',
  NEXT_PUBLIC_SITE_URL: SITE,
};
const TOKEN = 'gho_secret_token_value';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Fake GitHub: token exchange and repository permissions. */
function githubFetch(options: {
  token?: Response;
  repo?: Response;
  throws?: boolean;
}): FetchLike & ReturnType<typeof vi.fn> {
  return vi.fn((input: string) => {
    if (options.throws) return Promise.reject(new Error('network down'));
    if (input.startsWith('https://github.com/login/oauth/access_token')) {
      return Promise.resolve(options.token ?? json({ access_token: TOKEN }));
    }
    if (input === 'https://api.github.com/repos/radikal/radikal-website') {
      return Promise.resolve(options.repo ?? json({ permissions: { push: true } }));
    }
    return Promise.resolve(new Response('not found', { status: 404 }));
  }) as FetchLike & ReturnType<typeof vi.fn>;
}

function deps(overrides: Partial<AuthDeps> = {}): AuthDeps {
  return {
    env,
    fetch: githubFetch({}),
    rateLimiter: createRateLimiter({ limit: 100, windowMs: 60_000 }),
    ...overrides,
  };
}

function startLogin(d: AuthDeps = deps()) {
  const response = handleAuthRequest(
    new Request(`${SITE}/api/auth?provider=github&site_id=radikal.co&scope=repo`),
    d,
  );
  const location = new URL(response.headers.get('location') ?? '');
  const cookie = response.headers.get('set-cookie') ?? '';
  const state = location.searchParams.get('state') ?? '';
  return { response, location, cookie, state };
}

function callback(query: string, cookieState: string | null, d: AuthDeps = deps()) {
  const headers = new Headers();
  if (cookieState !== null) headers.set('cookie', `other=1; ${STATE_COOKIE}=${cookieState}`);
  return handleCallbackRequest(new Request(`${SITE}/api/callback?${query}`, { headers }), d);
}

describe('GET /api/auth', () => {
  it('redirects to GitHub with client_id, repo scope and a random state', () => {
    const { response, location, state } = startLogin();
    expect(response.status).toBe(302);
    expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(location.searchParams.get('client_id')).toBe('client-id');
    expect(location.searchParams.get('scope')).toBe('repo');
    expect(location.searchParams.get('redirect_uri')).toBe(`${SITE}/api/callback`);
    expect(state).toMatch(/^[\w-]{43}$/);
    expect(startLogin().state).not.toBe(state);
  });

  it('stores the state in a short-lived, httpOnly, secure cookie', () => {
    const { cookie, state } = startLogin();
    expect(cookie).toContain(`${STATE_COOKIE}=${state}`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=600');
    expect(cookie).toContain('Path=/api/callback');
  });

  it('ignores any redirect target supplied by the caller (no open redirect)', () => {
    const response = handleAuthRequest(
      new Request(`${SITE}/api/auth?provider=github&redirect_uri=https://evil.example`),
      deps(),
    );
    const location = new URL(response.headers.get('location') ?? '');
    expect(location.searchParams.get('redirect_uri')).toBe(`${SITE}/api/callback`);
  });

  it('rejects other providers', () => {
    const response = handleAuthRequest(new Request(`${SITE}/api/auth?provider=gitlab`), deps());
    expect(response.status).toBe(400);
  });

  it('fails clearly when not configured', () => {
    const response = handleAuthRequest(new Request(`${SITE}/api/auth`), deps({ env: {} }));
    expect(response.status).toBe(500);
  });

  it('rate limits repeated attempts from one address', () => {
    const d = deps({ rateLimiter: createRateLimiter({ limit: 2, windowMs: 60_000 }) });
    const request = () =>
      handleAuthRequest(
        new Request(`${SITE}/api/auth`, { headers: { 'x-forwarded-for': '203.0.113.7' } }),
        d,
      );
    expect(request().status).toBe(302);
    expect(request().status).toBe(302);
    expect(request().status).toBe(429);
  });
});

describe('admin on its own domain (NEXT_PUBLIC_ADMIN_URL)', () => {
  const ADMIN = 'https://admin.radikal.co';
  const adminEnv = { ...env, NEXT_PUBLIC_ADMIN_URL: ADMIN };

  it('sends GitHub back to the admin domain', () => {
    const { location } = startLogin(deps({ env: adminEnv }));
    expect(location.searchParams.get('redirect_uri')).toBe(`${ADMIN}/api/callback`);
  });

  it('hands the token only to the admin domain', async () => {
    const d = deps({ env: adminEnv });
    const { state } = startLogin(d);
    const html = await (await callback(`code=abc&state=${state}`, state, d)).text();
    expect(html).toContain(`var origin = "${ADMIN}"`);
    expect(html).not.toContain(`var origin = "${SITE}"`);
  });
});

describe('GET /api/callback', () => {
  it('completes the Decap handshake for a collaborator with write access', async () => {
    const fetch = githubFetch({});
    const d = deps({ fetch });
    const { state } = startLogin(d);
    const response = await callback(`code=abc&state=${state}`, state, d);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("postMessage('authorizing:github', origin)");
    expect(html).toContain(
      `authorization:github:success:{\\"token\\":\\"${TOKEN}\\",\\"provider\\":\\"github\\"}`,
    );
    // Messages go to the site origin only, never to "*".
    expect(html).toContain(`var origin = "${SITE}"`);
    expect(html).not.toMatch(/postMessage\([^)]*['"]\*['"]/);
    expect(html).toContain('if (event.origin !== origin) return;');

    const tokenCall = fetch.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(tokenCall[1].body as string)).toMatchObject({
      client_id: 'client-id',
      client_secret: 'client-secret',
      code: 'abc',
    });
    const repoCall = fetch.mock.calls[1] as [string, RequestInit];
    expect(new Headers(repoCall[1].headers).get('authorization')).toBe(`Bearer ${TOKEN}`);
  });

  it('sends a nonce-based CSP, clears the state cookie and is never cached', async () => {
    const { state } = startLogin();
    const response = await callback(`code=abc&state=${state}`, state);
    const csp = response.headers.get('content-security-policy') ?? '';
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce).toBeTruthy();
    expect(await response.text()).toContain(`<script nonce="${nonce ?? ''}">`);
    expect(csp).toContain("default-src 'none'");
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['missing state cookie', 'code=abc&state=abc', null],
    ['missing state parameter', 'code=abc', 'abc'],
    ['different state', 'code=abc&state=abc', 'xyz'],
    ['state of a different length', 'code=abc&state=abcd', 'abc'],
  ])('refuses the login on %s without contacting GitHub', async (_name, query, cookie) => {
    const fetch = githubFetch({});
    const response = await callback(query, cookie, deps({ fetch }));
    const html = await response.text();
    expect(response.status).toBe(403);
    expect(html).toContain('authorization:github:error:');
    expect(html).toContain('expired or was tampered with');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reports a cancelled login', async () => {
    const response = await callback('error=access_denied&state=s1', 's1');
    expect(await response.text()).toContain('Login was cancelled.');
  });

  it('reports a missing code', async () => {
    const response = await callback('state=s1', 's1');
    expect(await response.text()).toContain('did not return a login code');
  });

  it('reports a failed token exchange', async () => {
    const fetch = githubFetch({
      token: json({ error: 'bad_verification_code', error_description: 'The code is wrong.' }),
    });
    const response = await callback('code=old&state=s1', 's1', deps({ fetch }));
    expect(response.status).toBe(403);
    expect(await response.text()).toContain('The code is wrong.');
  });

  it('reports an HTTP error from GitHub and network failures', async () => {
    const httpError = await callback(
      'code=x&state=s1',
      's1',
      deps({ fetch: githubFetch({ token: new Response('', { status: 502 }) }) }),
    );
    expect(await httpError.text()).toContain('HTTP 502');
    const offline = await callback(
      'code=x&state=s1',
      's1',
      deps({ fetch: githubFetch({ throws: true }) }),
    );
    expect(await offline.text()).toContain('Could not reach GitHub');
  });

  it.each([
    ['read-only access', json({ permissions: { push: false, pull: true } })],
    ['no access (404)', new Response('', { status: 404 })],
    ['a malformed response', new Response('not json')],
  ])('refuses users with %s and never returns their token', async (_name, repo) => {
    const response = await callback(
      'code=x&state=s1',
      's1',
      deps({ fetch: githubFetch({ repo }) }),
    );
    const html = await response.text();
    expect(response.status).toBe(403);
    expect(html).toContain('does not have write access');
    expect(html).not.toContain(TOKEN);
  });

  it('escapes the message so it cannot break out of the script', async () => {
    const fetch = githubFetch({
      token: json({ error_description: '</script><script>alert(1)</script>' }),
    });
    const html = await (await callback('code=x&state=s1', 's1', deps({ fetch }))).text();
    expect(html).not.toContain('</script><script>alert(1)');
  });

  it('is rate limited', async () => {
    const d = deps({ rateLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }) });
    await callback('state=s1', 's1', d);
    expect((await callback('state=s1', 's1', d)).status).toBe(429);
  });
});

describe('D1/R2 editor login', () => {
  it('sets an HttpOnly editor session and redirects without exposing the GitHub token', async () => {
    const d = deps({
      env: {
        ...env,
        CMS_GITHUB_LOGIN: '1',
        CMS_SESSION_SECRET: 'test-secret-for-the-editor-session-123456',
      },
    });
    const start = handleAuthRequest(new Request(`${SITE}/api/auth?mode=storage`), d);
    expect(start.status).toBe(302);
    const state = new URL(start.headers.get('location') ?? '').searchParams.get('state') ?? '';
    const response = await callback(`code=abc&state=${state}`, state, d);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${SITE}/admin`);
    expect(response.headers.getSetCookie()).toEqual([
      expect.stringContaining('Max-Age=0'),
      expect.stringMatching(
        /^radikal_cms_session=.*; Path=\/api\/cms; HttpOnly; SameSite=Strict; Max-Age=14400; Secure$/,
      ),
    ]);
    expect(await response.text()).not.toContain(TOKEN);
  });

  it('keeps the GitHub editor session off unless it is switched on', () => {
    const d = deps({
      env: { ...env, CMS_SESSION_SECRET: 'test-secret-for-the-editor-session-123456' },
    });
    expect(handleAuthRequest(new Request(`${SITE}/api/auth?mode=storage`), d).status).toBe(404);
  });
});
