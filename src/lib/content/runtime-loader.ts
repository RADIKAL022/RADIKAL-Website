import 'server-only';

import { cache } from 'react';

import { getStorageBindings } from '@/lib/storage/bindings';
import { createContentStore } from '@/lib/storage/content-store';

import { shopSchema, voiceSchema } from './data-schemas';
import { parseContent } from './parse';
import { pageSchema, siteSchema } from './schemas';
import { withoutSubscriptionLinks } from './subscription-visibility';

export { HOME_SLUG, pathForSlug } from './paths';

const read = cache(async (path: string) => {
  const { DB } = await getStorageBindings();
  return createContentStore(DB).readContent(path);
});

async function required(path: string): Promise<unknown> {
  const document = await read(path);
  if (!document) throw new Error(`Missing D1 content: ${path}. Import the site content first.`);
  return JSON.parse(document.raw) as unknown;
}

export const getSite = cache(async () => {
  const path = 'content/site.json';
  return withoutSubscriptionLinks(parseContent(siteSchema, await required(path), path));
});

export const getShop = cache(async () => {
  const path = 'content/shop.json';
  return parseContent(shopSchema, await required(path), path);
});

export const getVoice = cache(async () => {
  const path = 'content/voice.json';
  return parseContent(voiceSchema, await required(path), path);
});

export const getPage = cache(async (slug: string) => {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const path = `content/pages/${slug}.json`;
  const document = await read(path);
  return document ? parseContent(pageSchema, JSON.parse(document.raw) as unknown, path) : null;
});

export async function listPages() {
  const { DB } = await getStorageBindings();
  const documents = await createContentStore(DB).listContent('content/pages/');
  return documents.map(({ path, raw }) => ({
    slug: path.slice('content/pages/'.length, -'.json'.length),
    page: parseContent(pageSchema, JSON.parse(raw) as unknown, path),
  }));
}
