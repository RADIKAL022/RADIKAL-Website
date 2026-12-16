/** Saves what visitors send through the contact form and the newsletter box. Nothing is emailed. */
import { z } from 'zod';

import {
  customerAuthSecret,
  CustomerRequestError,
  customerRequestOriginAllowed,
  enforceRateLimit,
} from '@/lib/customer/auth';
import type { CustomerRuntime } from '@/lib/customer/runtime';
import { randomToken, readJsonBody, validEmail } from '@/lib/customer/security';

const email = z
  .string()
  .max(254)
  .transform((value) => value.trim().toLowerCase())
  .refine(validEmail, 'Enter a valid email address.');

// Control characters are refused, except the line breaks and tabs of a message.
const line = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^\P{Cc}*$/u);

const submission = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('newsletter'),
    email,
  }),
  z.object({
    kind: z.literal('contact'),
    email,
    name: line(120),
    topic: line(120),
    message: z
      .string()
      .trim()
      .min(10)
      .max(4000)
      .regex(/^(?:\P{Cc}|[\n\r\t])*$/u),
    consent: z.literal(true),
  }),
]);

const THANKS = {
  contact: 'Thank you. Your message has reached the RADIKAL team.',
  newsletter: 'Thank you. Your address is on the list.',
};

function json(status: number, body: unknown): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function handleFormRequest(
  request: Request,
  runtime: CustomerRuntime,
): Promise<Response> {
  try {
    if (!customerRequestOriginAllowed(request, runtime.env)) {
      return json(403, { error: 'This request is not allowed.' });
    }
    const body = await readJsonBody(request);
    if (body === 'too_large') return json(413, { error: 'Your message is too long.' });
    const parsed = body === 'invalid' ? null : submission.safeParse(body);
    if (body === 'invalid' || !parsed?.success) {
      return json(400, { error: 'Check the information and try again.' });
    }
    const data = parsed.data;
    // A field people never see. Automated senders fill it in; they get the usual answer.
    if (typeof body.website === 'string' && body.website !== '') {
      return json(200, { message: THANKS[data.kind] });
    }
    const secret = customerAuthSecret(runtime.env);
    await enforceRateLimit(runtime.db, secret, request, data.email, data.kind);
    const statement =
      data.kind === 'contact'
        ? runtime.db
            .prepare(
              'INSERT INTO contact_messages (id, name, email, topic, message) VALUES (?, ?, ?, ?, ?)',
            )
            .bind(randomToken(18), data.name, data.email, data.topic, data.message)
        : runtime.db
            .prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)')
            .bind(data.email);
    await runtime.db.batch([statement]);
    return json(200, { message: THANKS[data.kind] });
  } catch (error) {
    if (error instanceof CustomerRequestError) return json(error.status, { error: error.message });
    console.error('[forms] Could not save a form submission.');
    return json(500, { error: 'We could not send this. Please try again later.' });
  }
}
