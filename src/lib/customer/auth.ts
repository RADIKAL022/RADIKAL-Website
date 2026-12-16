import { type CustomerDatabase, type CustomerRuntime } from './runtime';
import {
  constantTimeEqual,
  hashPassword,
  keyedHash,
  normalizedEmail,
  oneTimeCode,
  randomToken,
  readJsonBody,
  validEmail,
  validPassword,
  verifyPassword,
} from './security';
import { sendCustomerEmail } from './smtp';

const SESSION_COOKIE = 'radikal_customer_session';
const SESSION_HOURS = 24;
const REMEMBER_DAYS = 30;
const CODE_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 5;
/** Actions that send email get a much tighter per-address allowance. */
const MAIL_ACTIONS = new Set(['register', 'resend_verification', 'forgot_password']);
const MAILS_PER_HOUR = 5;
const DUMMY_PASSWORD_HASH =
  'pbkdf2-sha256-chain$600000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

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

function rawStringValue(body: Record<string, unknown>, key: string, maxLength: number): string {
  const value = body[key];
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new CustomerRequestError(400, 'Check the information and try again.');
  }
  return value;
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
  purpose: 'verify_email' | 'reset_password',
  secret: string,
): Promise<string> {
  const code = oneTimeCode();
  const codeHash = await keyedHash(`${purpose}:${email}:${code}`, secret);
  const now = new Date();
  const expires = new Date(now.getTime() + CODE_MINUTES * 60_000).toISOString();
  const saved = await db
    .prepare(
      "INSERT INTO customer_auth_challenges (id, email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(email, purpose) DO UPDATE SET id = excluded.id, code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = excluded.created_at RETURNING id",
    )
    .bind(randomToken(18), email, purpose, codeHash, expires)
    .first<{ id: string }>();
  if (!saved) throw new Error('D1 did not create an account verification challenge.');
  return code;
}

async function sendCode(
  runtime: CustomerRuntime,
  email: string,
  purpose: 'verify_email' | 'reset_password',
  code: string,
): Promise<void> {
  const isVerification = purpose === 'verify_email';
  try {
    await sendCustomerEmail(runtime.env, {
      to: email,
      subject: isVerification ? 'Verify your RADIKAL account' : 'Your RADIKAL password reset code',
      text: [
        isVerification
          ? `Your RADIKAL email verification code is ${code}.`
          : `Your RADIKAL password reset code is ${code}.`,
        '',
        `This code expires in ${CODE_MINUTES} minutes and can be used once.`,
        isVerification
          ? 'If you did not create a RADIKAL account, you can ignore this message.'
          : 'If an account exists for this address, this code can reset its password. If you did not request it, ignore this message.',
        '',
        runtime.env.NEXT_PUBLIC_SITE_URL ?? '',
      ].join('\n'),
    });
  } catch {
    console.error('[customer] Verification or password-reset email delivery failed.');
    throw new CustomerRequestError(
      503,
      'We could not send that email. Check the email settings or try again later.',
    );
  }
}

/** Removes expired rows while a session is being created, so the tables cannot grow forever. */
async function removeExpired(db: CustomerDatabase): Promise<void> {
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
  await db.batch([
    db.prepare(`DELETE FROM customer_sessions WHERE expires_at <= ${now}`),
    db.prepare(`DELETE FROM customer_auth_challenges WHERE expires_at <= ${now}`),
    db
      .prepare('DELETE FROM customer_auth_rate_limits WHERE window_started_at <= ?')
      .bind(Math.floor(Date.now() / 1000) - 86_400),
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
  purpose: 'verify_email' | 'reset_password',
  code: string,
  secret: string,
): Promise<boolean> {
  // Counting the attempt and reading the code is one statement, so parallel guesses cannot
  // slip past the limit.
  const challenge = await db
    .prepare(
      "UPDATE customer_auth_challenges SET attempts = attempts + 1 WHERE email = ? AND purpose = ? AND attempts < ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') RETURNING id, code_hash",
    )
    .bind(email, purpose, MAX_CODE_ATTEMPTS)
    .first<Challenge>();
  if (!challenge) return false;
  const supplied = await keyedHash(`${purpose}:${email}:${code}`, secret);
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
  const supportedActions = [
    'register',
    'resend_verification',
    'verify_email',
    'login',
    'update_profile',
    'change_password',
    'forgot_password',
    'reset_password',
    'logout',
  ];
  if (!supportedActions.includes(action)) {
    throw new CustomerRequestError(400, 'Unsupported account action.');
  }
  const email = action === 'logout' ? '' : requireEmail(body);
  await enforceRateLimit(runtime.db, secret, request, email, action);

  if (action === 'register') {
    const firstName = requireName(body, 'firstName');
    const lastName = requireName(body, 'lastName');
    const password = rawStringValue(body, 'password', 128);
    if (!validPassword(password)) {
      throw new CustomerRequestError(400, 'Use a password between 12 and 128 characters.');
    }
    if (body.acceptedTerms !== true) {
      throw new CustomerRequestError(400, 'Please accept the Terms and Privacy policy.');
    }
    const passwordHash = await hashPassword(password);
    // A verified account is never touched. An unverified one takes the newest details, and only
    // someone who knows that password can verify it. Both cases get the same answer, so the form
    // does not reveal who has an account.
    const saved = await runtime.db
      .prepare(
        "INSERT INTO customer_accounts (id, email, first_name, last_name, password_hash, marketing_opt_in, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(email) DO UPDATE SET first_name = excluded.first_name, last_name = excluded.last_name, password_hash = excluded.password_hash, marketing_opt_in = excluded.marketing_opt_in, updated_at = excluded.updated_at WHERE customer_accounts.email_verified_at IS NULL RETURNING id",
      )
      .bind(
        randomToken(18),
        email,
        firstName,
        lastName,
        passwordHash,
        body.marketingOptIn === true ? 1 : 0,
      )
      .first<{ id: string }>();
    const sent = {
      message:
        'We sent a six-digit verification code to your email address. If you already have an account, sign in or reset your password.',
      verificationRequired: true,
    };
    if (!saved) return json(201, sent);
    const code = await createChallenge(runtime.db, email, 'verify_email', secret);
    try {
      await sendCode(runtime, email, 'verify_email', code);
    } catch (error) {
      if (!(error instanceof CustomerRequestError)) throw error;
      return json(201, {
        message:
          'Your account was created, but the verification email was not sent. Use the resend option to try again.',
        verificationRequired: true,
        emailSent: false,
      });
    }
    return json(201, sent);
  }

  if (action === 'resend_verification') {
    const account = await runtime.db
      .prepare('SELECT id FROM customer_accounts WHERE email = ? AND email_verified_at IS NULL')
      .bind(email)
      .first<{ id: string }>();
    if (account) {
      const code = await createChallenge(runtime.db, email, 'verify_email', secret);
      // sendCode logs its own failure; answering differently would reveal the account.
      await sendCode(runtime, email, 'verify_email', code).catch(() => undefined);
    }
    return json(200, {
      message: 'If an unverified account exists for this address, a new code has been sent.',
    });
  }

  if (action === 'verify_email') {
    const code = requireCode(body);
    const password = rawStringValue(body, 'password', 128);
    const account = await runtime.db
      .prepare('SELECT password_hash FROM customer_accounts WHERE email = ?')
      .bind(email)
      .first<{ password_hash: string }>();
    const matchesPassword = await verifyPassword(
      password,
      account?.password_hash ?? DUMMY_PASSWORD_HASH,
    );
    if (
      !account ||
      !matchesPassword ||
      !(await checkChallenge(runtime.db, email, 'verify_email', code, secret))
    ) {
      throw new CustomerRequestError(
        400,
        'The code or password is not right, or the code has expired. Request a new code, or reset your password.',
      );
    }
    const verified = await runtime.db
      .prepare(
        "UPDATE customer_accounts SET email_verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE email = ? RETURNING id, email, first_name, last_name, email_verified_at, marketing_opt_in, created_at",
      )
      .bind(email)
      .first<CustomerAccountRow>();
    if (!verified) throw new CustomerRequestError(400, 'That code is invalid or expired.');
    const session = await startSession(runtime.db, verified.id, secret, false);
    return json(
      200,
      { message: 'Your email is verified.', customer: profile(verified) },
      { 'Set-Cookie': sessionCookie(session.token, session.seconds, isSecure(request)) },
    );
  }

  if (action === 'login') {
    const password = rawStringValue(body, 'password', 128);
    const account = await runtime.db
      .prepare(
        'SELECT id, email, first_name, last_name, email_verified_at, marketing_opt_in, created_at, password_hash FROM customer_accounts WHERE email = ?',
      )
      .bind(email)
      .first<CustomerAccountRow & { password_hash: string }>();
    const matchesPassword = await verifyPassword(
      password,
      account?.password_hash ?? DUMMY_PASSWORD_HASH,
    );
    if (!account || !matchesPassword) {
      throw new CustomerRequestError(401, 'Email or password is incorrect.');
    }
    if (!account.email_verified_at) {
      throw new CustomerRequestError(
        401,
        'Email or password is incorrect, or the account has not been verified. Request a new code if needed.',
      );
    }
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

  if (action === 'change_password') {
    const current = await customerFromRequest(runtime.db, request, secret);
    if (!current) throw new CustomerRequestError(401, 'Sign in to change your password.');
    const oldPassword = rawStringValue(body, 'currentPassword', 128);
    const newPassword = rawStringValue(body, 'newPassword', 128);
    if (!validPassword(newPassword)) {
      throw new CustomerRequestError(400, 'Use a password between 12 and 128 characters.');
    }
    const account = await runtime.db
      .prepare('SELECT password_hash FROM customer_accounts WHERE id = ?')
      .bind(current.id)
      .first<{ password_hash: string }>();
    if (!account || !(await verifyPassword(oldPassword, account.password_hash))) {
      throw new CustomerRequestError(400, 'Your current password is incorrect.');
    }
    const token = readCookie(request, SESSION_COOKIE);
    if (!token) throw new CustomerRequestError(401, 'Sign in to change your password.');
    const currentTokenHash = await keyedHash(`session:${token}`, secret);
    const updated = await runtime.db
      .prepare(
        "UPDATE customer_accounts SET password_hash = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? RETURNING id",
      )
      .bind(await hashPassword(newPassword), current.id)
      .first<{ id: string }>();
    if (!updated) throw new Error('D1 did not update the customer password.');
    await runtime.db
      .prepare(
        'DELETE FROM customer_sessions WHERE customer_id = ? AND token_hash != ? RETURNING token_hash',
      )
      .bind(current.id, currentTokenHash)
      .all<{ token_hash: string }>();
    return json(200, { message: 'Your password has been changed on this device.' });
  }

  if (action === 'forgot_password') {
    const account = await runtime.db
      .prepare('SELECT id FROM customer_accounts WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();
    if (account) {
      const code = await createChallenge(runtime.db, email, 'reset_password', secret);
      await sendCode(runtime, email, 'reset_password', code).catch(() => undefined);
    }
    return json(200, {
      message: 'If an account exists for this address, a password reset code has been sent.',
    });
  }

  if (action === 'reset_password') {
    const code = requireCode(body);
    const password = rawStringValue(body, 'newPassword', 128);
    if (!validPassword(password)) {
      throw new CustomerRequestError(400, 'Use a password between 12 and 128 characters.');
    }
    if (!(await checkChallenge(runtime.db, email, 'reset_password', code, secret))) {
      throw new CustomerRequestError(400, 'That code is invalid or expired. Request a new one.');
    }
    const updated = await runtime.db
      .prepare(
        "UPDATE customer_accounts SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE email = ? RETURNING id",
      )
      .bind(await hashPassword(password), email)
      .first<{ id: string }>();
    if (!updated) throw new CustomerRequestError(400, 'That code is invalid or expired.');
    await runtime.db
      .prepare('DELETE FROM customer_sessions WHERE customer_id = ? RETURNING token_hash')
      .bind(updated.id)
      .all<{ token_hash: string }>();
    return json(200, { message: 'Your password has been reset. Sign in with your new password.' });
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
    console.error('[customer] Account request failed.');
    return json(500, { error: 'We could not complete that request. Please try again.' });
  }
}
