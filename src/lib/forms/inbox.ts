/** What signed-in editors see on /team-inbox: problems, orders, contact messages and newsletter addresses. */
import { z } from 'zod';

import type { CustomerDatabase } from '@/lib/customer/runtime';
import { readJsonBody } from '@/lib/customer/security';
import { type ProblemCode, PROBLEMS } from '@/lib/problems';

const LIMIT = 200;

export interface InboxMessage {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}

export interface InboxSubscriber {
  email: string;
  createdAt: string;
}

export interface InboxOrder {
  id: string;
  createdAt: string;
  customerName: string;
  email: string;
  address: string;
  subtotalMinor: number;
  items: string;
  /** Null for an order that never went to PayPal. */
  payment: string | null;
}

export interface InboxProblem {
  code: ProblemCode;
  message: string;
  occurrences: number;
  lastAt: string;
}

export interface InboxDonation {
  id: string;
  createdAt: string;
  program: string;
  amountMinor: number;
  status: string;
  test: number;
  monthly: number;
  cancelledAt: string | null;
}

export interface Inbox {
  problems: InboxProblem[];
  donations: InboxDonation[];
  orders: InboxOrder[];
  messages: InboxMessage[];
  subscribers: InboxSubscriber[];
}

const removal = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('message'), id: z.string().min(1).max(64) }),
  z.object({ kind: z.literal('problem'), id: z.string().min(1).max(64) }),
  z.object({ kind: z.literal('subscriber'), id: z.string().min(1).max(254) }),
]);

async function rows<T>(db: CustomerDatabase, query: string): Promise<T[]> {
  return (await db.prepare(query).all<T>()).results;
}

export async function readInbox(db: CustomerDatabase): Promise<Inbox> {
  const [donations, problems, orders, messages, subscribers] = await Promise.all([
    // Unfinished attempts are left out: nothing was given.
    rows<InboxDonation>(
      db,
      `SELECT id, created_at AS createdAt, program, amount_minor AS amountMinor, status,
         environment = 'sandbox' AS test, monthly, cancelled_at AS cancelledAt
       FROM donations WHERE status <> 'created' ORDER BY created_at DESC LIMIT ${LIMIT}`,
    ),
    rows<Omit<InboxProblem, 'message'>>(
      db,
      'SELECT code, occurrences, last_at AS lastAt FROM system_problems ORDER BY last_at DESC',
    ),
    rows<InboxOrder>(
      db,
      `SELECT o.id, o.created_at AS createdAt, o.customer_name AS customerName,
         o.contact_email AS email, o.subtotal_minor AS subtotalMinor,
         o.shipping_address || ', ' || o.shipping_city ||
           CASE WHEN o.shipping_region = '' THEN '' ELSE ', ' || o.shipping_region END ||
           CASE WHEN o.shipping_postal_code = '' THEN '' ELSE ' ' || o.shipping_postal_code END ||
           ', ' || o.shipping_country AS address,
         (SELECT group_concat(i.product_name || ' x ' || i.quantity, '; ')
            FROM customer_order_items i WHERE i.order_id = o.id) AS items,
         (SELECT p.status || ' $' || printf('%.2f', p.amount_minor / 100.0) ||
              CASE p.environment WHEN 'sandbox' THEN ' (test)' ELSE '' END
            FROM order_payments p WHERE p.order_id = o.id) AS payment
       FROM customer_orders o ORDER BY o.created_at DESC LIMIT ${LIMIT}`,
    ),
    rows<InboxMessage>(
      db,
      `SELECT id, name, email, topic, message, created_at AS createdAt
       FROM contact_messages ORDER BY created_at DESC LIMIT ${LIMIT}`,
    ),
    // People who used the newsletter box, plus confirmed accounts that ticked the same choice.
    rows<InboxSubscriber>(
      db,
      `SELECT email, MIN(createdAt) AS createdAt FROM (
         SELECT email, created_at AS createdAt FROM newsletter_subscribers
         UNION ALL
         SELECT email, created_at AS createdAt FROM customer_accounts
           WHERE marketing_opt_in = 1 AND email_verified_at IS NOT NULL
       ) GROUP BY email ORDER BY createdAt DESC`,
    ),
  ]);
  return {
    problems: problems.map((problem) => ({
      ...problem,
      message: PROBLEMS[problem.code],
    })),
    donations,
    orders,
    messages,
    subscribers,
  };
}

export async function handleInboxRequest(
  request: Request,
  db: CustomerDatabase,
): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (request.method === 'GET') return Response.json(await readInbox(db), { headers });

  const body = await readJsonBody(request);
  const parsed = typeof body === 'string' ? null : removal.safeParse(body);
  if (!parsed?.success) {
    return Response.json({ error: 'Nothing was removed.' }, { status: 400, headers });
  }
  const { kind, id } = parsed.data;
  if (kind === 'problem') {
    await db.batch([db.prepare('DELETE FROM system_problems WHERE code = ?').bind(id)]);
  } else if (kind === 'message') {
    await db.batch([db.prepare('DELETE FROM contact_messages WHERE id = ?').bind(id)]);
  } else {
    await db.batch([
      db.prepare('DELETE FROM newsletter_subscribers WHERE email = ?').bind(id),
      db.prepare('UPDATE customer_accounts SET marketing_opt_in = 0 WHERE email = ?').bind(id),
    ]);
  }
  return new Response(null, { status: 204, headers });
}
