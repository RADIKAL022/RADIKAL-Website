import { emailHtml } from '@/lib/email/template';
import { recordProblem } from '@/lib/problems';

import { type CustomerDatabase, type CustomerRuntime } from './runtime';
import {
  constantTimeEqual,
  keyedHash,
  normalizedEmail,
  oneTimeCode,
  randomToken,
  readJsonBody,
  validEmail,
} from './security';
import { sendCustomerEmail, smtpConfig } from './smtp';

// The table's original purpose name; every code is a sign-in code now.
const CODE_PURPOSE = 'verify_email';
const SESSION_COOKIE = 'radikal_customer_session';
const SESSION_HOURS = 24;
const REMEMBER_DAYS = 30;
const CODE_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 5;
/**
 * Actions that send email or store what a visitor typed get a much tighter per-address
 * allowance. A code is the only thing needed to sign in, so the daily cap also bounds how many
 * codes can ever be guessed at.
 */
const MAIL_ACTIONS = new Set([
  'register',
  'request_code',
  'contact',
  'newsletter',
  'admin_request_code',
]);
const MAILS_PER_HOUR = 5;
const MAILS_PER_DAY = 12;

export interface CustomerAccountRow {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  email_verified_at: string | null;
  marketing_opt_in: number;
  created_at: string;
}

interface AccountProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  marketingOptIn: boolean;
  createdAt: string;
}

interface Challenge {
  id: string;
  code_hash: string;
}

interface RateCount {
  attempts: number;
}

export class CustomerRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'CustomerRequestError';
    this.status = status;
  }
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  const resultHeaders = new Headers(headers);
  resultHeaders.set('Cache-Control', 'no-store');
  resultHeaders.set('X-Content-Type-Options', 'nosniff');
  return Response.json(body, { status, headers: resultHeaders });
}

export function customerAuthSecret(env: Readonly<Record<string, string | undefined>>): string {
  const value = env.CUSTOMER_AUTH_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new CustomerRequestError(
      503,
      'Customer accounts are not configured. Ask the site owner to finish setup.',
    );
  }
  return value;
}

function profile(customer: CustomerAccountRow): AccountProfile {
  return {
    id: customer.id,
    email: customer.email,
    firstName: customer.first_name,
    lastName: customer.last_name,
    emailVerified: Boolean(customer.email_verified_at),
    marketingOptIn: customer.marketing_opt_in === 1,
    createdAt: customer.created_at,
  };
}

function sessionCookie(token: string, expiresInSeconds: number, secure: boolean): string {
  return [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    `Max-Age=${expiresInSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

function clearSessionCookie(secure: boolean): string {
  return [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

function readCookie(request: Request, name: string): string | null {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;
  for (const part of cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}

function isSecure(request: Request): boolean {
  return new URL(request.url).protocol === 'https:';
}

export function customerRequestOriginAllowed(
  request: Request,
  env: Readonly<Record<string, string | undefined>>,
) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const requestUrl = new URL(request.url);
  let allowedOrigin = requestUrl.origin;
  const siteUrl = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowedOrigin = new URL(siteUrl).origin;
    } catch {
      return false;
    }
  }
  if (origin === allowedOrigin) return true;
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  try {
    const received = new URL(origin);
    const configured = new URL(allowedOrigin);
    return (
      received.protocol === 'http:' &&
      configured.protocol === 'http:' &&
      received.port === configured.port &&
      localHosts.has(received.hostname) &&
      localHosts.has(configured.hostname)
    );
  } catch {
    return false;
  }
}

async function requestJson(request: Request): Promise<Record<string, unknown>> {
  const body = await readJsonBody(request);
  if (body === 'too_large') throw new CustomerRequestError(413, 'Request is too large.');
  if (body === 'invalid') throw new CustomerRequestError(400, 'Enter a valid request.');
  return body;
}

function stringValue(body: Record<string, unknown>, key: string, maxLength: number): string {
  const value = body[key];
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new CustomerRequestError(400, 'Check the information and try again.');
  }
  return value.trim();
}

function requireName(body: Record<string, unknown>, key: string): string {
  const value = stringValue(body, key, 80);
  const hasControlCharacters = Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || (code >= 127 && code <= 159);
  });
  if (!value || hasControlCharacters) {
    throw new CustomerRequestError(400, 'Enter a valid name.');
  }
  return value;
}

function requireEmail(body: Record<string, unknown>): string {
  const email = normalizedEmail(stringValue(body, 'email', 254));
  if (!validEmail(email)) throw new CustomerRequestError(400, 'Enter a valid email address.');
  return email;
}

function requireCode(body: Record<string, unknown>): string {
  const code = stringValue(body, 'code', 6);
  if (!/^\d{6}$/.test(code)) throw new CustomerRequestError(400, 'Enter the six-digit code.');
  return code;
}

export async function enforceRateLimit(
  db: CustomerDatabase,
  secret: string,
  request: Request,
  email: string,
  action: string,
): Promise<void> {
  // Only Cloudflare's header is trusted; clients can write any x-forwarded-for value.
  const address = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const now = Math.floor(Date.now() / 1000);
  const mail = MAIL_ACTIONS.has(action);
  const buckets = [
    { value: `${action}:ip:${address}`, limit: 10, seconds: 60 },
    {
      value: `${action}:email:${email}`,
      limit: mail ? MAILS_PER_HOUR : 10,
      seconds: mail ? 3600 : 60,
    },
  ];
  if (mail) {
    // Forms and the editor login count separately, so none of them can use up someone's shop
    // sign-in codes.
    const shop = action === 'register' || action === 'request_code';
    const day = shop ? 'mail-day' : `${action}-day`;
    buckets.push({ value: `${day}:${email}`, limit: MAILS_PER_DAY, seconds: 86_400 });
  }
  for (const { value, limit, seconds } of buckets) {
    const key = await keyedHash(value, secret);
    const count = await db
      .prepare(
        'INSERT INTO customer_auth_rate_limits (key, window_started_at, attempts) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN window_started_at <= ? THEN 1 ELSE attempts + 1 END, window_started_at = CASE WHEN window_started_at <= ? THEN ? ELSE window_started_at END RETURNING attempts',
      )
      .bind(key, now, now - seconds, now - seconds, now)
      .first<RateCount>();
    if (!count || count.attempts > limit) {
      throw new CustomerRequestError(429, 'Too many attempts. Please wait and try again later.');
    }
  }
}

async function createChallenge(
  db: CustomerDatabase,
  email: string,
  secret: string,
): Promise<string> {
  const code = oneTimeCode();
  const codeHash = await keyedHash(`${CODE_PURPOSE}:${email}:${code}`, secret);
  const expires = new Date(Date.now() + CODE_MINUTES * 60_000).toISOString();
  const saved = await db
    .prepare(
      "INSERT INTO customer_auth_challenges (id, email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(email, purpose) DO UPDATE SET id = excluded.id, code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = excluded.created_at RETURNING id",
    )
    .bind(randomToken(18), email, CODE_PURPOSE, codeHash, expires)
    .first<{ id: string }>();
  if (!saved) throw new Error('D1 did not create a sign-in code.');
  return code;
}

const MAIL_FAILED = 'We could not send the email. Please try again later.';

/** Fails the same way for every address when email is not set up. */
async function requireMail(runtime: CustomerRuntime, request: Request): Promise<boolean> {
  if (showsCodes(runtime, request)) return false;
  try {
    smtpConfig(runtime.env);
  } catch {
    await recordProblem(runtime.db, 'email_not_set');
    throw new CustomerRequestError(503, MAIL_FAILED);
  }
  return true;
}

/** Local development only: the launcher sets this flag, and only loopback requests qualify. */
function showsCodes(runtime: CustomerRuntime, request: Request): boolean {
  return (
    runtime.env.CUSTOMER_LOG_CODES === '1' &&
    !runtime.env.SMTP_HOST &&
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname)
  );
}

async function sendCode(
  runtime: CustomerRuntime,
  request: Request,
  email: string,
  secret: string,
  send: boolean,
): Promise<{ localCode?: string }> {
  const code = await createChallenge(runtime.db, email, secret);
  // Local development without email: the screen shows the code. See `logsCodes`.
  if (!send) return { localCode: code };
  try {
    await sendCustomerEmail(runtime.env, {
      to: email,
      subject: 'Your RADIKAL sign-in code',
      text: [
        `Your RADIKAL sign-in code is ${code}.`,
        '',
        `This code expires in ${CODE_MINUTES} minutes and can be used once.`,
        'If you did not ask for it, you can ignore this message.',
        '',
        runtime.env.NEXT_PUBLIC_SITE_URL ?? '',
      ].join('\n'),
      html: emailHtml({
        preheader: `Your sign-in code is ${code}.`,
        title: 'Your sign-in code',
        paragraphs: ['Enter this code on the sign-in page to continue.'],
        code,
        notes: [
          `The code expires in ${String(CODE_MINUTES)} minutes and can be used once.`,
          'If you did not ask for it, you can ignore this message. Nobody can sign in without it.',
        ],
        siteUrl: runtime.env.NEXT_PUBLIC_SITE_URL,
      }),
    });
  } catch {
    await recordProblem(runtime.db, 'sign_in_email');
    throw new CustomerRequestError(503, MAIL_FAILED);
  }
  return {};
}

/** Removes expired rows while a session is being created, so the tables cannot grow forever. */
async function removeExpired(db: CustomerDatabase): Promise<void> {
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
  await db.batch([
    db.prepare(`DELETE FROM customer_sessions WHERE expires_at <= ${now}`),
    db.prepare(`DELETE FROM customer_auth_challenges WHERE expires_at <= ${now}`),
    db
      .prepare('DELETE FROM customer_auth_rate_limits WHERE window_started_at <= ?')
      .bind(Math.floor(Date.now() / 1000) - 2 * 86_400),
  ]);
}

async function startSession(
  db: CustomerDatabase,
  customerId: string,
  secret: string,
  remember: boolean,
): Promise<{ token: string; seconds: number }> {
  await removeExpired(db);
  const token = randomToken();
  const seconds = remember ? REMEMBER_DAYS * 24 * 60 * 60 : SESSION_HOURS * 60 * 60;
  const expires = new Date(Date.now() + seconds * 1000).toISOString();
  const tokenHash = await keyedHash(`session:${token}`, secret);
  const created = await db
    .prepare(
      "INSERT INTO customer_sessions (token_hash, customer_id, expires_at, created_at) VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) RETURNING token_hash",
    )
    .bind(tokenHash, customerId, expires)
    .first<{ token_hash: string }>();
  if (!created) throw new Error('D1 did not create the customer session.');
  return { token, seconds };
}

export async function customerFromRequest(
  db: CustomerDatabase,
  request: Request,
  secret: string,
): Promise<CustomerAccountRow | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await keyedHash(`session:${token}`, secret);
  return db
    .prepare(
      "SELECT a.id, a.email, a.first_name, a.last_name, a.email_verified_at, a.marketing_opt_in, a.created_at FROM customer_sessions s JOIN customer_accounts a ON a.id = s.customer_id WHERE s.token_hash = ? AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') AND a.email_verified_at IS NOT NULL",
    )
    .bind(tokenHash)
    .first<CustomerAccountRow>();
}

async function checkChallenge(
  db: CustomerDatabase,
  email: string,
  code: string,
  secret: string,
): Promise<boolean> {
  // Counting the attempt and reading the code is one statement, so parallel guesses cannot
  // slip past the limit.
  const challenge = await db
    .prepare(
      "UPDATE customer_auth_challenges SET attempts = attempts + 1 WHERE email = ? AND purpose = ? AND attempts < ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') RETURNING id, code_hash",
    )
    .bind(email, CODE_PURPOSE, MAX_CODE_ATTEMPTS)
    .first<Challenge>();
  if (!challenge) return false;
  const supplied = await keyedHash(`${CODE_PURPOSE}:${email}:${code}`, secret);
  if (!constantTimeEqual(supplied, challenge.code_hash)) return false;
  const consumed = await db
    .prepare('DELETE FROM customer_auth_challenges WHERE id = ? RETURNING id')
    .bind(challenge.id)
    .first<{ id: string }>();
  return Boolean(consumed);
}

async function handlePost(
  request: Request,
  runtime: CustomerRuntime,
  secret: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const action = stringValue(body, 'action', 32);
  const supportedActions = ['register', 'request_code', 'verify_code', 'update_profile', 'logout'];
  if (!supportedActions.includes(action)) {
    throw new CustomerRequestError(400, 'Unsupported account action.');
  }
  const email = action === 'logout' ? '' : requireEmail(body);
  await enforceRateLimit(runtime.db, secret, request, email, action);

  if (action === 'register') {
    const firstName = requireName(body, 'firstName');
    const lastName = requireName(body, 'lastName');
    if (body.acceptedTerms !== true) {
      throw new CustomerRequestError(400, 'Please accept the Terms and Privacy policy.');
    }
    const send = await requireMail(runtime, request);
    // A verified account is never changed here. Every case gets a code and the same answer, so
    // the form does not reveal who already has an account.
    await runtime.db
      .prepare(
        "INSERT INTO customer_accounts (id, email, first_name, last_name, marketing_opt_in, created_at, updated_at) VALUES (?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(email) DO UPDATE SET first_name = excluded.first_name, last_name = excluded.last_name, marketing_opt_in = excluded.marketing_opt_in, updated_at = excluded.updated_at WHERE customer_accounts.email_verified_at IS NULL RETURNING id",
      )
      .bind(randomToken(18), email, firstName, lastName, body.marketingOptIn === true ? 1 : 0)
      .first<{ id: string }>();
    const sent = await sendCode(runtime, request, email, secret, send);
    return json(201, { message: 'We sent a six-digit code to your email address.', ...sent });
  }

  if (action === 'request_code') {
    const send = await requireMail(runtime, request);
    const account = await runtime.db
      .prepare('SELECT id FROM customer_accounts WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();
    const sent = account ? await sendCode(runtime, request, email, secret, send) : {};
    return json(200, {
      message: 'If an account exists for this address, we sent it a six-digit code.',
      ...sent,
    });
  }

  if (action === 'verify_code') {
    const code = requireCode(body);
    const invalid = 'That code is not right or has expired. Request a new one.';
    if (!(await checkChallenge(runtime.db, email, code, secret))) {
      throw new CustomerRequestError(400, invalid);
    }
    // Entering an emailed code proves the address, so it also verifies a new account.
    const account = await runtime.db
      .prepare(
        "UPDATE customer_accounts SET email_verified_at = COALESCE(email_verified_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE email = ? RETURNING id, email, first_name, last_name, email_verified_at, marketing_opt_in, created_at",
      )
      .bind(email)
      .first<CustomerAccountRow>();
    if (!account) throw new CustomerRequestError(400, invalid);
    const session = await startSession(runtime.db, account.id, secret, body.remember === true);
    return json(
      200,
      { message: 'You are signed in.', customer: profile(account) },
      { 'Set-Cookie': sessionCookie(session.token, session.seconds, isSecure(request)) },
    );
  }

  if (action === 'update_profile') {
    const current = await customerFromRequest(runtime.db, request, secret);
    if (!current) throw new CustomerRequestError(401, 'Sign in to update your account.');
    const firstName = requireName(body, 'firstName');
    const lastName = requireName(body, 'lastName');
    const updated = await runtime.db
      .prepare(
        "UPDATE customer_accounts SET first_name = ?, last_name = ?, marketing_opt_in = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? RETURNING id, email, first_name, last_name, email_verified_at, marketing_opt_in, created_at",
      )
      .bind(firstName, lastName, body.marketingOptIn === true ? 1 : 0, current.id)
      .first<CustomerAccountRow>();
    if (!updated) throw new Error('D1 did not update the customer profile.');
    return json(200, { message: 'Your account details are saved.', customer: profile(updated) });
  }

  if (action === 'logout') {
    const token = readCookie(request, SESSION_COOKIE);
    if (token) {
      const tokenHash = await keyedHash(`session:${token}`, secret);
      await runtime.db
        .prepare('DELETE FROM customer_sessions WHERE token_hash = ? RETURNING token_hash')
        .bind(tokenHash)
        .first<{ token_hash: string }>();
    }
    return json(
      200,
      { message: 'You are signed out.' },
      { 'Set-Cookie': clearSessionCookie(isSecure(request)) },
    );
  }

  throw new CustomerRequestError(400, 'Unsupported account action.');
}

export async function handleCustomerRequest(
  request: Request,
  runtime: CustomerRuntime,
): Promise<Response> {
  try {
    const secret = customerAuthSecret(runtime.env);
    if (request.method === 'GET') {
      const customer = await customerFromRequest(runtime.db, request, secret);
      // "Nobody is signed in" is a normal answer, not an error in the visitor's console.
      return json(200, { customer: customer ? profile(customer) : null });
    }
    if (request.method !== 'POST') {
      return json(405, { error: 'Method not allowed.' }, { Allow: 'GET, POST' });
    }
    if (!customerRequestOriginAllowed(request, runtime.env)) {
      return json(403, { error: 'This request is not allowed.' });
    }
    const body = await requestJson(request);
    return await handlePost(request, runtime, secret, body);
  } catch (error) {
    if (error instanceof CustomerRequestError) {
      return json(error.status, { error: error.message });
    }
    await recordProblem(runtime.db, 'account_failed');
    return json(500, { error: 'We could not complete that request. Please try again.' });
  }
}
