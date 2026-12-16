import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface CustomerStatement {
  bind(...values: (string | number | null)[]): CustomerStatement;
  first<T>(): Promise<T | null>;
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- Call sites supply D1 result row shapes.
  all<T>(): Promise<{ results: T[] }>;
}

export interface CustomerDatabase {
  prepare(query: string): CustomerStatement;
  batch(statements: CustomerStatement[]): Promise<unknown[]>;
}

export interface CustomerRuntime {
  db: CustomerDatabase;
  env: Readonly<Record<string, string | undefined>>;
}

export async function customerRuntime(): Promise<CustomerRuntime> {
  const { env } = await getCloudflareContext({ async: true });
  const bindings = env as Record<string, unknown>;
  const db = bindings.DB;
  if (
    typeof db !== 'object' ||
    db === null ||
    !('prepare' in db) ||
    typeof db.prepare !== 'function' ||
    !('batch' in db) ||
    typeof db.batch !== 'function'
  ) {
    throw new Error('Customer services require the configured Cloudflare D1 DB binding.');
  }
  const settings: Record<string, string | undefined> = { ...process.env };
  for (const [name, value] of Object.entries(bindings)) {
    if (typeof value === 'string') settings[name] = value;
  }
  return { db: db as CustomerDatabase, env: settings };
}
