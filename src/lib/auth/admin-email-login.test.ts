import { beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { to: string; text: string }[] = [];
vi.mock('@/lib/customer/smtp', () => ({
  smtpConfig: () => ({}),
  sendCustomerEmail: (_env: unknown, message: { to: string; text: string }) => {
    sent.push(message);
    return Promise.resolve();
  },
}));
vi.mock('@/lib/auth/cms-session', () => ({
  cmsRequestAllowed: (request: Request) => request.headers.get('origin') === 'https://radikal.co',
  cmsSessionCookie: () => 'radikal_cms_session=signed; Path=/api/cms; HttpOnly',
}));

import { handleAdminLogin, isAdminEmail } from './admin-email-login';

interface Row {
  id: string;
  code_hash: string;
  attempts: number;
}

/** Just enough of D1 for the rate limiter and the one-time code table. */
function fakeDb() {
  const challenges = new Map<string, Row>();
  return {
    challenges,
    prepare(sql: string) {
      let args: (string | number | null)[] = [];
      const statement = {
        bind(...values: (string | number | null)[]) {
          args = values;
          return statement;
        },
        first<T>(): Promise<T | null> {
          if (sql.includes('customer_auth_rate_limits')) {
            return Promise.resolve({ attempts: 1 } as T);
          }
          if (sql.startsWith('INSERT INTO customer_auth_challenges')) {
            challenges.set(String(args[1]), {
              id: String(args[0]),
              code_hash: String(args[3]),
              attempts: 0,
            });
            return Promise.resolve({ id: String(args[0]) } as T);
          }
          if (sql.startsWith('UPDATE customer_auth_challenges')) {
            const row = challenges.get(String(args[0]));
            if (!row || row.attempts >= 5) return Promise.resolve(null);
            row.attempts += 1;
            return Promise.resolve({ id: row.id, code_hash: row.code_hash } as T);
          }
          if (sql.startsWith('DELETE FROM customer_auth_challenges')) {
            for (const [email, row] of challenges) {
              if (row.id === args[0]) {
                challenges.delete(email);
                return Promise.resolve({ id: row.id } as T);
              }
            }
            return Promise.resolve(null);
          }
          return Promise.resolve(null);
        },
        all: () => Promise.resolve({ results: [] }),
      };
      return statement;
    },
    batch: () => Promise.resolve([]),
  };
}

const env = { CUSTOMER_AUTH_SECRET: 'a-customer-secret-that-is-long-enough-123', SMTP_HOST: 'x' };

function post(body: unknown, origin = 'https://radikal.co') {
  return new Request('https://radikal.co/api/admin-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  sent.length = 0;
});

describe('admin email login', () => {
  it('only lists the editor addresses, ignoring case and spaces', () => {
    expect(isAdminEmail(' Nora@Radikal.co ')).toBe(true);
    expect(isAdminEmail('omarnabelsi12@gmail.com')).toBe(true);
    expect(isAdminEmail('hadidiab33@gmail.com')).toBe(true);
    expect(isAdminEmail('someone@else.com')).toBe(false);
  });

  it('emails a code to an allowed address and signs in with it once', async () => {
    const db = fakeDb();
    const runtime = { db, env } as never;
    const requested = await handleAdminLogin(
      post({ action: 'request_code', email: 'nora@radikal.co' }),
      runtime,
    );
    expect(requested.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe('nora@radikal.co');
    const code = /is (\d{6})\./.exec(sent[0]?.text ?? '')?.[1] ?? '';

    const wrong = await handleAdminLogin(
      post({ action: 'verify_code', email: 'nora@radikal.co', code: '000000' }),
      runtime,
    );
    expect(wrong.status).toBe(400);

    const ok = await handleAdminLogin(
      post({ action: 'verify_code', email: 'nora@radikal.co', code }),
      runtime,
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toContain('radikal_cms_session=');

    const again = await handleAdminLogin(
      post({ action: 'verify_code', email: 'nora@radikal.co', code }),
      runtime,
    );
    expect(again.status).toBe(400);
  });

  it('sends nothing for other addresses but answers the same way', async () => {
    const runtime = { db: fakeDb(), env } as never;
    const allowed = await handleAdminLogin(
      post({ action: 'request_code', email: 'nora@radikal.co' }),
      runtime,
    );
    sent.length = 0;
    const other = await handleAdminLogin(
      post({ action: 'request_code', email: 'stranger@example.com' }),
      runtime,
    );
    expect(sent).toHaveLength(0);
    expect(other.status).toBe(allowed.status);
    expect(await other.json()).toEqual(await allowed.json());
  });

  it('refuses a request from another origin and a non-POST request', async () => {
    const runtime = { db: fakeDb(), env } as never;
    const foreign = await handleAdminLogin(
      post({ action: 'request_code', email: 'nora@radikal.co' }, 'https://evil.example'),
      runtime,
    );
    expect(foreign.status).toBe(403);
    const get = await handleAdminLogin(new Request('https://radikal.co/api/admin-login'), runtime);
    expect(get.status).toBe(405);
  });
});
