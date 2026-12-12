import { shopSchema, voiceSchema } from '../content/data-schemas.ts';
import { parseContent } from '../content/parse.ts';
import { pageSchema, siteSchema } from '../content/schemas.ts';

export function assertDocumentPath(path: string): void {
  if (
    path !== 'content/site.json' &&
    path !== 'content/shop.json' &&
    path !== 'content/voice.json' &&
    !/^content\/pages\/[a-z0-9-]+\.json$/.test(path)
  ) {
    throw new Error(`Unsupported content path "${path}"`);
  }
}

/** Validate without rewriting raw JSON, preserving forward-compatible unknown fields. */
export function validateStoredContent(path: string, raw: string): void {
  assertDocumentPath(path);
  let data: unknown;
  try {
    data = JSON.parse(raw) as unknown;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Content error in ${path}: invalid JSON (${reason})`);
  }

  if (path === 'content/site.json') parseContent(siteSchema, data, path);
  else if (path === 'content/shop.json') parseContent(shopSchema, data, path);
  else if (path === 'content/voice.json') parseContent(voiceSchema, data, path);
  else parseContent(pageSchema, data, path);
}
