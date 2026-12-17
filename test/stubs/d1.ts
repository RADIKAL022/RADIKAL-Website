import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import type { CustomerDatabase, CustomerStatement } from '@/lib/customer/runtime';

/** The real migrations on an in-memory SQLite, behind the parts of D1 the code uses. */
export function testDatabase(): CustomerDatabase {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').sort()) {
    sqlite.exec(readFileSync(`migrations/${file}`, 'utf8'));
  }
  const statement = (
    query: string,
    values: (string | number | null)[] = [],
  ): CustomerStatement => ({
    bind: (...next) => statement(query, next),
    first: <T>() => Promise.resolve((sqlite.prepare(query).get(...values) ?? null) as T | null),
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- D1 row shape.
    all: <T>() => Promise.resolve({ results: sqlite.prepare(query).all(...values) as T[] }),
  });
  return {
    prepare: (query) => statement(query),
    // `all` also runs writes.
    batch: (statements) => Promise.all(statements.map((item) => item.all())),
  };
}
