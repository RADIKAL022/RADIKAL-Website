// @vitest-environment node

import { describe, expect, it } from 'vitest';

import type { CustomerRuntime } from '@/lib/customer/runtime';
import { recordProblem } from '@/lib/problems';

import { testDatabase } from '../../../test/stubs/d1';
import { handleFormRequest } from './handlers';
import { handleInboxRequest, type Inbox, readInbox } from './inbox';

const ORIGIN = 'https://radikal.example';

function runtime(): CustomerRuntime {
  return {
    db: testDatabase(),
    env: { CUSTOMER_AUTH_SECRET: 'x'.repeat(40), NEXT_PUBLIC_SITE_URL: ORIGIN },
  };
}

function post(body: unknown, origin = ORIGIN): Request {
  return new Request(`${ORIGIN}/api/forms`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const message = {
  kind: 'contact',
  name: 'Test Person',
  email: 'Person@Example.com',
  topic: 'General',
  message: 'A first line.\nA second line.',
  consent: true,
};

describe('contact form and newsletter', () => {
  it('saves a message and a subscriber once, with a normalised address', async () => {
    const env = runtime();
    expect((await handleFormRequest(post(message), env)).status).toBe(200);
    const signUp = { kind: 'newsletter', email: 'person@example.com' };
    expect((await handleFormRequest(post(signUp), env)).status).toBe(200);
    expect((await handleFormRequest(post(signUp), env)).status).toBe(200);

    const inbox = await readInbox(env.db);
    expect(inbox.messages).toMatchObject([
      { email: 'person@example.com', message: 'A first line.\nA second line.' },
    ]);
    expect(inbox.subscribers).toHaveLength(1);
  });

  it('refuses another origin, missing consent and bad addresses', async () => {
    const env = runtime();
    const statuses = await Promise.all(
      [
        post(message, 'https://elsewhere.example'),
        post({ ...message, consent: false }),
        post({ kind: 'newsletter', email: 'nobody' }),
      ].map(async (request) => (await handleFormRequest(request, env)).status),
    );
    expect(statuses).toEqual([403, 400, 400]);
    expect((await readInbox(env.db)).messages).toHaveLength(0);
  });

  it('stores nothing when the hidden field is filled in', async () => {
    const env = runtime();
    const response = await handleFormRequest(post({ ...message, website: 'spam' }), env);
    expect(response.status).toBe(200);
    expect((await readInbox(env.db)).messages).toHaveLength(0);
  });

  it('limits repeated sending from one address', async () => {
    const env = runtime();
    let last = 0;
    for (let index = 0; index < 6; index += 1) {
      last = (await handleFormRequest(post(message), env)).status;
    }
    expect(last).toBe(429);
  });

  it('counts a failure once per kind and lets an editor clear it', async () => {
    const env = runtime();
    await recordProblem(env.db, 'order_email');
    await recordProblem(env.db, 'order_email');
    expect((await readInbox(env.db)).problems).toMatchObject([
      { code: 'order_email', occurrences: 2 },
    ]);
    await handleInboxRequest(
      new Request(`${ORIGIN}/api/cms/inbox`, {
        method: 'DELETE',
        body: JSON.stringify({ kind: 'problem', id: 'order_email' }),
      }),
      env.db,
    );
    expect((await readInbox(env.db)).problems).toHaveLength(0);
  });

  it('lets an editor delete a message', async () => {
    const env = runtime();
    await handleFormRequest(post(message), env);
    const listed = await handleInboxRequest(new Request(`${ORIGIN}/api/cms/inbox`), env.db);
    const [first] = ((await listed.json()) as Inbox).messages;
    const removed = await handleInboxRequest(
      new Request(`${ORIGIN}/api/cms/inbox`, {
        method: 'DELETE',
        body: JSON.stringify({ kind: 'message', id: first?.id }),
      }),
      env.db,
    );
    expect(removed.status).toBe(204);
    expect((await readInbox(env.db)).messages).toHaveLength(0);
  });
});
