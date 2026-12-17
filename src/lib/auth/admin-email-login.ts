import { cmsRequestAllowed, cmsSessionCookie } from '@/lib/auth/cms-session';
import { CustomerRequestError, enforceRateLimit } from '@/lib/customer/auth';
import type { CustomerDatabase, CustomerRuntime } from '@/lib/customer/runtime';
import {
  constantTimeEqual,
  keyedHash,
  normalizedEmail,
  oneTimeCode,
  randomToken,
  readJsonBody,
  validEmail,
} from '@/lib/customer/security';
import { sendCustomerEmail, smtpConfig } from '@/lib/customer/smtp';
import { emailHtml } from '@/lib/email/template';
import { recordProblem } from '@/lib/problems';

/**
 * Editor login by emailed one-time code. Only the addresses below can open the admin; the list
 * lives in the code on purpose, so adding an editor is a reviewed change.
 */
export const ADMIN_EMAILS: readonly string[] = [
  'nora@radikal.co',
  'omarnabelsi12@gmail.com',
  'hadidiab33@gmail.com',
];

// The challenge table only accepts two purposes. `reset_password` is unused (sign-in is
// passwordless), so admin codes live there and can never be mixed up with shop codes.
const PURPOSE = 'reset_password';
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const SENT = 'If that address is allowed to edit the website, we sent it a six-digit code.';
const MAIL_FAILED = 'We could not send the email. Please try again later.';
const BAD_CODE = 'That code is not right or has expired. Request a new one.';

export function isAdminEmail(email: string): boolean {
  return ADMIN_EMAILS.includes(normalizedEmail(email));
}

function json(status: number, body: unknown, headers: HeadersInit = {}): Response {
  const result = new Headers(headers);
  result.set('Cache-Control', 'no-store');
  result.set('X-Content-Type-Options', 'nosniff');
  return Response.json(body, { status, headers: result });
}

function secretFrom(env: CustomerRuntime['env']): string {
  const value = env.CUSTOMER_AUTH_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new CustomerRequestError(503, 'The admin login is not configured.');
  }
  return value;
}

async function saveCode(db: CustomerDatabase, email: string, secret: string): Promise<string> {
  const code = oneTimeCode();
  const hash = await keyedHash(`admin_login:${email}:${code}`, secret);
  const expires = new Date(Date.now() + CODE_MINUTES * 60_000).toISOString();
  const saved = await db
    .prepare(
      "INSERT INTO customer_auth_challenges (id, email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(email, purpose) DO UPDATE SET id = excluded.id, code_hash = excluded.code_hash, attempts = 0, expires_at = excluded.expires_at, created_at = excluded.created_at RETURNING id",
    )
    .bind(randomToken(18), email, PURPOSE, hash, expires)
    .first<{ id: string }>();
  if (!saved) throw new Error('D1 did not save the admin sign-in code.');
  return code;
}

async function codeIsValid(
  db: CustomerDatabase,
  email: string,
  code: string,
  secret: string,
): Promise<boolean> {
  // Counting the attempt and reading the hash is one statement, so parallel guesses cannot
  // get past the limit.
  const challenge = await db
    .prepare(
      "UPDATE customer_auth_challenges SET attempts = attempts + 1 WHERE email = ? AND purpose = ? AND attempts < ? AND expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now') RETURNING id, code_hash",
    )
    .bind(email, PURPOSE, MAX_ATTEMPTS)
    .first<{ id: string; code_hash: string }>();
  if (!challenge) return false;
  const supplied = await keyedHash(`admin_login:${email}:${code}`, secret);
  if (!constantTimeEqual(supplied, challenge.code_hash)) return false;
  const used = await db
    .prepare('DELETE FROM customer_auth_challenges WHERE id = ? RETURNING id')
    .bind(challenge.id)
    .first<{ id: string }>();
  return Boolean(used);
}

/** POST /api/admin-login: `request_code` emails a code, `verify_code` opens the editor session. */
export async function handleAdminLogin(
  request: Request,
  runtime: CustomerRuntime,
): Promise<Response> {
  try {
    if (request.method !== 'POST') {
      return json(405, { error: 'Method not allowed.' }, { Allow: 'POST' });
    }
    if (!cmsRequestAllowed(request)) return json(403, { error: 'This request is not allowed.' });
    const body = await readJsonBody(request);
    if (body === 'too_large' || body === 'invalid') {
      return json(400, { error: 'Enter a valid request.' });
    }
    const secret = secretFrom(runtime.env);
    const action = body.action;
    const rawEmail = body.email;
    if (typeof rawEmail !== 'string' || rawEmail.length > 254) {
      return json(400, { error: 'Enter a valid email address.' });
    }
    const email = normalizedEmail(rawEmail);
    if (!validEmail(email)) return json(400, { error: 'Enter a valid email address.' });

    if (action === 'request_code') {
      await enforceRateLimit(runtime.db, secret, request, email, 'admin_request_code');
      // Every address gets the same answer, so the form never reveals who may log in.
      if (!isAdminEmail(email)) return json(200, { message: SENT });
      try {
        smtpConfig(runtime.env);
      } catch {
        await recordProblem(runtime.db, 'email_not_set');
        return json(503, { error: MAIL_FAILED });
      }
      const code = await saveCode(runtime.db, email, secret);
      try {
        await sendCustomerEmail(runtime.env, {
          to: email,
          subject: 'Your RADIKAL editor sign-in code',
          text: [
            `Your RADIKAL editor sign-in code is ${code}.`,
            '',
            `This code expires in ${CODE_MINUTES} minutes and can be used once.`,
            'If you did not ask for it, you can ignore this message.',
          ].join('\n'),
          html: emailHtml({
            preheader: `Your editor sign-in code is ${code}.`,
            title: 'Editor sign-in code',
            paragraphs: ['Enter this code on the admin page to edit the website.'],
            code,
            notes: [
              `The code expires in ${String(CODE_MINUTES)} minutes and can be used once.`,
              'If you did not ask for it, you can ignore this message.',
            ],
            siteUrl: runtime.env.NEXT_PUBLIC_SITE_URL,
          }),
        });
      } catch {
        await recordProblem(runtime.db, 'editor_email');
        return json(503, { error: MAIL_FAILED });
      }
      return json(200, { message: SENT });
    }

    if (action === 'verify_code') {
      await enforceRateLimit(runtime.db, secret, request, email, 'admin_verify_code');
      const code = body.code;
      if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
        return json(400, { error: 'Enter the six-digit code.' });
      }
      // Checked first, so a missing secret does not use up the code.
      const cookie = cmsSessionCookie(runtime.env);
      if (!cookie) return json(503, { error: 'The admin login is not configured.' });
      if (!isAdminEmail(email) || !(await codeIsValid(runtime.db, email, code, secret))) {
        return json(400, { error: BAD_CODE });
      }
      return json(200, { message: 'You are signed in.' }, { 'Set-Cookie': cookie });
    }

    return json(400, { error: 'Unsupported login action.' });
  } catch (error) {
    if (error instanceof CustomerRequestError) return json(error.status, { error: error.message });
    await recordProblem(runtime.db, 'account_failed');
    return json(500, { error: 'We could not complete that request. Please try again.' });
  }
}
