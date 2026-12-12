import { describe, expect, it } from 'vitest';

import {
  ContentConflictError,
  type ContentDatabase,
  type ContentDocument,
  createContentStore,
} from './content-store';

function fakeDatabase(): ContentDatabase {
  const documents = new Map<string, { path: string; raw: string; revision: number }>();
  return {
    prepare(query) {
      return {
        bind(...values) {
          return {
            first(): Promise<ContentDocument | null> {
              if (query.startsWith('SELECT')) {
                return Promise.resolve(documents.get(String(values[0])) ?? null);
              }
              if (query.startsWith('INSERT')) {
                const path = String(values[0]);
                if (documents.has(path)) return Promise.resolve(null);
                const document = { path, raw: String(values[1]), revision: 1 };
                documents.set(path, document);
                return Promise.resolve(document);
              }
              if (query.startsWith('UPDATE')) {
                const [raw, path, revision] = values;
                const current = documents.get(String(path));
                if (!current || current.revision !== revision) return Promise.resolve(null);
                const document = {
                  path: String(path),
                  raw: String(raw),
                  revision: current.revision + 1,
                };
                documents.set(String(path), document);
                return Promise.resolve(document);
              }
              throw new Error(`Unexpected query: ${query}`);
            },
            all(): Promise<{ results: ContentDocument[] }> {
              if (!query.startsWith('SELECT')) throw new Error(`Unexpected query: ${query}`);
              const prefix = String(values[1]);
              return Promise.resolve({
                results: [...documents.values()]
                  .filter((document) => document.path.startsWith(prefix))
                  .sort((a, b) => a.path.localeCompare(b.path)),
              });
            },
          };
        },
      };
    },
  };
}

const validPage = JSON.stringify({
  title: 'Home',
  seo: { title: 'Home', description: 'A valid description' },
  sections: [{ type: 'hero', heading: 'Welcome' }],
  futureField: { keep: true },
});

describe('D1 content store', () => {
  it('preserves raw JSON and uses compare-and-swap revisions', async () => {
    const store = createContentStore(fakeDatabase());
    const created = await store.writeContent('content/pages/home.json', validPage, null);
    expect(created).toEqual({ path: 'content/pages/home.json', raw: validPage, revision: 1 });

    const updated = await store.writeContent('content/pages/home.json', validPage, 1);
    expect(updated.revision).toBe(2);
    await expect(
      store.writeContent('content/pages/home.json', validPage, 1),
    ).rejects.toBeInstanceOf(ContentConflictError);
    await expect(
      store.writeContent('content/pages/other.json', validPage, 1),
    ).rejects.toBeInstanceOf(ContentConflictError);
  });

  it('validates the matching content schema and canonical path', async () => {
    const store = createContentStore(fakeDatabase());
    await expect(
      store.writeContent('content/pages/home.json', JSON.stringify({ title: '' }), null),
    ).rejects.toThrow(/Content error in content\/pages\/home\.json/);
    await expect(store.readContent('../secret.json')).rejects.toThrow(/Unsupported content path/);
  });

  it('lists documents by literal prefix in stable order', async () => {
    const store = createContentStore(fakeDatabase());
    await store.writeContent('content/pages/z.json', validPage, null);
    await store.writeContent('content/pages/a.json', validPage, null);
    await expect(store.listContent('content/pages/')).resolves.toMatchObject([
      { path: 'content/pages/a.json' },
      { path: 'content/pages/z.json' },
    ]);
  });
});
