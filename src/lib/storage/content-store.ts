import 'server-only';

import { assertDocumentPath, validateStoredContent } from './validation';

export interface ContentDocument {
  path: string;
  raw: string;
  revision: number;
}

type D1Row = ContentDocument;

/** Structural subset of Cloudflare's D1 API used by this module. */
export interface ContentDatabase {
  prepare(query: string): {
    bind(...values: (string | number | null)[]): {
      first(): Promise<ContentDocument | null>;
      all(): Promise<{ results: ContentDocument[] }>;
    };
  };
}

export class ContentConflictError extends Error {
  constructor(path: string, expected: number | null) {
    super(
      expected === null
        ? `Content already exists at ${path}`
        : `Content at ${path} changed since revision ${expected}`,
    );
    this.name = 'ContentConflictError';
  }
}

export interface ContentStore {
  readContent(path: string): Promise<ContentDocument | null>;
  listContent(prefix: string): Promise<ContentDocument[]>;
  writeContent(path: string, raw: string, revision: number | null): Promise<ContentDocument>;
}

function rowToDocument(row: D1Row | null): ContentDocument | null {
  if (row === null) return null;
  if (
    typeof row.path !== 'string' ||
    typeof row.raw !== 'string' ||
    !Number.isInteger(row.revision)
  ) {
    throw new Error('D1 returned a malformed content document');
  }
  return { path: row.path, raw: row.raw, revision: row.revision };
}

export function createContentStore(db: ContentDatabase): ContentStore {
  return {
    async readContent(path) {
      assertDocumentPath(path);
      const row = await db
        .prepare('SELECT path, raw, revision FROM content_documents WHERE path = ?')
        .bind(path)
        .first();
      return rowToDocument(row);
    },

    async listContent(prefix) {
      if (prefix !== '' && !/^content\/(?:pages\/)?[a-z0-9-]*(?:\.json)?$/.test(prefix)) {
        throw new Error(`Unsupported content prefix "${prefix}"`);
      }
      const result = await db
        .prepare(
          'SELECT path, raw, revision FROM content_documents WHERE substr(path, 1, ?) = ? ORDER BY path',
        )
        .bind(prefix.length, prefix)
        .all();
      return result.results.map((row) => {
        const document = rowToDocument(row);
        if (document === null) throw new Error('D1 returned a null content row');
        return document;
      });
    },

    async writeContent(path, raw, revision) {
      assertDocumentPath(path);
      if (revision !== null && (!Number.isSafeInteger(revision) || revision < 1)) {
        throw new Error('Content revision must be a positive safe integer or null');
      }
      validateStoredContent(path, raw);

      const saved =
        revision === null
          ? await db
              .prepare(
                "INSERT INTO content_documents (path, raw, revision, updated_at) VALUES (?, ?, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) ON CONFLICT(path) DO NOTHING RETURNING path, raw, revision",
              )
              .bind(path, raw)
              .first()
          : await db
              .prepare(
                "UPDATE content_documents SET raw = ?, revision = revision + 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE path = ? AND revision = ? RETURNING path, raw, revision",
              )
              .bind(raw, path, revision)
              .first();

      if (saved === null) throw new ContentConflictError(path, revision);
      const document = rowToDocument(saved);
      if (document === null)
        throw new Error(`Content write succeeded but ${path} could not be read`);
      return document;
    },
  };
}
