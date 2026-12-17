import { afterEach, describe, expect, it, vi } from 'vitest';

import { cmsSessionCookie, hasCmsSession, localSignInAvailable } from './cms-session';

const origin = 'https://editor.example';
const secret = 'a-test-only-session-secret-of-at-least-32-characters';

afterEach(() => vi.unstubAllEnvs());

describe('CMS session', () => {
  it('authorizes same-origin requests with a signed cookie and rejects invalid sessions', () => {
    vi.stubEnv('NEXT_PUBLIC_ADMIN_URL', origin);
    vi.stubEnv('CMS_SESSION_SECRET', secret);
    const cookie = cmsSessionCookie(process.env)?.split(';')[0] ?? '';
    const request = (from: string, value: string) =>
      new Request(`${origin}/api/cms/content`, {
        method: 'PUT',
        headers: { origin: from, cookie: value },
      });
    expect(hasCmsSession(request(origin, cookie))).toBe(true);
    expect(hasCmsSession(request('https://other.example', cookie))).toBe(false);
    expect(hasCmsSession(request(origin, `${cookie}x`))).toBe(false);
    expect(hasCmsSession(request(origin, ''))).toBe(false);
  });
});

it('accepts the Worker loopback alias on the configured local editor port', () => {
  vi.stubEnv('CMS_LOCAL_ADMIN', '1');
  vi.stubEnv('NEXT_PUBLIC_ADMIN_URL', 'http://127.0.0.1:8787');
  const localRequest = (port: number, origin: string) =>
    new Request(`http://localhost:${port}/api/cms/content`, {
      method: 'PUT',
      headers: { origin },
    });

  expect(hasCmsSession(localRequest(8787, 'http://127.0.0.1:8787'))).toBe(true);
  expect(hasCmsSession(localRequest(8788, 'http://127.0.0.1:8787'))).toBe(false);
  expect(hasCmsSession(localRequest(8787, 'http://localhost:8787'))).toBe(true);
  expect(hasCmsSession(localRequest(8787, 'http://localhost:8788'))).toBe(false);
  expect(hasCmsSession(localRequest(8787, 'http://other.example:8787'))).toBe(false);
});

it('offers sign-in without email only on a development server on this computer', () => {
  vi.stubEnv('CMS_LOCAL_ADMIN', '');
  vi.stubEnv('NEXT_PUBLIC_ADMIN_URL', 'http://localhost:3000');
  const request = (url: string, host: string) =>
    new Request(`${url}/api/cms/content`, {
      headers: { host, cookie: 'radikal_cms_local=1' },
    });
  const local = () => request('http://localhost:3000', 'localhost:3000');

  vi.stubEnv('NODE_ENV', 'production');
  expect(localSignInAvailable(local())).toBe(false);
  expect(hasCmsSession(local())).toBe(false);

  vi.stubEnv('NODE_ENV', 'development');
  expect(hasCmsSession(local())).toBe(true);
  const publish = (origin: string) =>
    new Request('http://localhost:3000/api/cms/content', {
      method: 'PUT',
      headers: { host: '127.0.0.1:3000', origin, cookie: 'radikal_cms_local=1' },
    });
  expect(hasCmsSession(publish('http://127.0.0.1:3000'))).toBe(true);
  expect(hasCmsSession(publish('https://evil.example'))).toBe(false);
  expect(hasCmsSession(publish('http://127.0.0.1:4000'))).toBe(false);
  expect(localSignInAvailable(request('http://localhost:3000', '192.168.1.5:3000'))).toBe(false);
  expect(localSignInAvailable(request('https://radikal.co', 'radikal.co'))).toBe(false);
});
