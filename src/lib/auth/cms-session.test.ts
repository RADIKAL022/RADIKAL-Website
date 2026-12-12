import { afterEach, describe, expect, it, vi } from 'vitest';

import { cmsSessionCookie, hasCmsSession } from './cms-session';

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
