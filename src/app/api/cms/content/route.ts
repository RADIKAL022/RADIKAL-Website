import { z } from 'zod';

import { hasCmsSession } from '@/lib/auth/cms-session';
import { getStorageBindings } from '@/lib/storage/bindings';
import { ContentConflictError, createContentStore } from '@/lib/storage/content-store';
import { cmsError, readCmsBody } from '@/lib/storage/http';
import { validateStoredContent } from '@/lib/storage/validation';

const pathPattern = /^content\/(?:site\.json|shop\.json|voice\.json|pages\/[a-z0-9-]+\.json)$/;
const input = z.object({
  path: z.string().regex(pathPattern),
  raw: z.string(),
  revision: z.number().int().positive().nullable(),
});

export async function GET(request: Request): Promise<Response> {
  if (!hasCmsSession(request)) return cmsError(401, 'Sign in to the editor first.');
  const { searchParams } = new URL(request.url);
  const path = searchParams.get('path');
  const prefix = searchParams.get('prefix');
  if (
    path
      ? !pathPattern.test(path) || prefix !== null
      : !['', 'content/', 'content/pages/'].includes(prefix ?? '-')
  ) {
    return cmsError(400, 'Invalid content path or prefix.');
  }
  try {
    const { DB } = await getStorageBindings();
    const store = createContentStore(DB);
    if (path) {
      const entry = await store.readContent(path);
      return entry ? Response.json(entry) : cmsError(404, 'Content entry not found.');
    }
    return Response.json({ entries: await store.listContent(prefix ?? '') });
  } catch {
    return cmsError(503, 'Content storage is unavailable.');
  }
}

export async function PUT(request: Request): Promise<Response> {
  if (!hasCmsSession(request)) return cmsError(401, 'Sign in to the editor first.');
  const bytes = await readCmsBody(request, 1_750_000);
  if (!bytes) return cmsError(413, 'Content request is too large or empty.');
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return cmsError(400, 'Request must contain valid JSON.');
  }
  const parsed = input.safeParse(payload);
  if (!parsed.success) return cmsError(400, 'Invalid content entry or missing revision.');
  const { path, raw, revision } = parsed.data;
  try {
    validateStoredContent(path, raw);
  } catch (error) {
    return cmsError(422, error instanceof Error ? error.message : 'Invalid content.');
  }
  try {
    const { DB } = await getStorageBindings();
    return Response.json(await createContentStore(DB).writeContent(path, raw, revision));
  } catch (error) {
    if (error instanceof ContentConflictError)
      return cmsError(409, 'Someone changed this entry. Reload it before publishing.');
    return cmsError(503, 'Content storage is unavailable.');
  }
}
