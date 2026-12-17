import { basename } from 'node:path';

import { GET as getContent, PUT as putContent } from '@/app/api/cms/content/route';
import {
  DELETE as deleteMedia,
  GET as getMedia,
  POST as postMedia,
} from '@/app/api/cms/media/route';
import { GET as getPublicImage } from '@/app/images/cms/[key]/route';
import { hasCmsSession } from '@/lib/auth/cms-session';
import { readCmsBody } from '@/lib/storage/http';

interface ContentRecord {
  path: string;
  raw: string;
  revision: number;
}
interface MediaRecord {
  path: string;
  url: string;
  size: number;
}
interface DecapFile {
  path: string;
  label?: string;
  raw?: string;
  newPath?: string;
  revision?: number | null;
}
interface DecapAsset {
  path: string;
  content: string;
  encoding: string;
}
interface ProxyRequest {
  action?: string;
  params?: Record<string, unknown>;
}

class ProxyResponseError extends Error {
  constructor(readonly response: Response) {
    super('CMS route returned an error response.');
  }
}

const MAX_PROXY_BODY = 11 * 1024 * 1024;
const MAX_MEDIA_ITEMS = 100;
const MAX_MEDIA_BYTES = 32 * 1024 * 1024;

function errorResponse(response: Response): Promise<Response> {
  return response.json().then((body: unknown) => {
    const message =
      body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
        ? body.message
        : 'The CMS request failed.';
    return Response.json(
      { error: message },
      { status: response.status, headers: { 'Cache-Control': 'no-store' } },
    );
  });
}

function forwardedRequest(
  request: Request,
  pathname: string,
  method: string,
  body?: BodyInit,
): Request {
  const headers = new Headers();
  const cookie = request.headers.get('cookie');
  const origin = request.headers.get('origin');
  // The session check compares the origin with the address the browser asked for.
  const host = request.headers.get('host');
  if (host) headers.set('host', host);
  if (cookie) headers.set('cookie', cookie);
  if (origin) headers.set('origin', origin);
  if (body !== undefined) headers.set('content-type', 'application/json');
  return new Request(new URL(pathname, request.url), {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
}

async function readContent(request: Request, path: string): Promise<ContentRecord> {
  const response = await getContent(
    forwardedRequest(request, `/api/cms/content?path=${encodeURIComponent(path)}`, 'GET'),
  );
  if (!response.ok) throw new ProxyResponseError(response);
  return (await response.json()) as ContentRecord;
}

async function listContent(request: Request, prefix: string): Promise<ContentRecord[]> {
  const response = await getContent(
    forwardedRequest(request, `/api/cms/content?prefix=${encodeURIComponent(prefix)}`, 'GET'),
  );
  if (!response.ok) throw new ProxyResponseError(response);
  const body = (await response.json()) as { entries?: ContentRecord[] };
  return body.entries ?? [];
}

async function writeContent(
  request: Request,
  record: { path: string; raw: string; revision: number | null },
): Promise<ContentRecord> {
  const response = await putContent(
    forwardedRequest(request, '/api/cms/content', 'PUT', JSON.stringify(record)),
  );
  if (!response.ok) throw new ProxyResponseError(response);
  return (await response.json()) as ContentRecord;
}

function mergeJson(original: unknown, updated: unknown): unknown {
  if (
    original &&
    updated &&
    typeof original === 'object' &&
    typeof updated === 'object' &&
    !Array.isArray(original) &&
    !Array.isArray(updated)
  ) {
    const merged: Record<string, unknown> = { ...original };
    for (const [key, value] of Object.entries(updated)) {
      Object.defineProperty(merged, key, {
        value: Object.hasOwn(merged, key) ? mergeJson(merged[key], value) : value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return merged;
  }
  return updated;
}

async function mergeSharedFile(
  request: Request,
  path: string,
  raw: string,
  revision: number | null,
): Promise<string> {
  if (!['content/site.json', 'content/shop.json', 'content/voice.json'].includes(path)) return raw;
  let edited: unknown;
  try {
    edited = JSON.parse(raw) as unknown;
  } catch {
    throw new Error('The edited content is not valid JSON.');
  }
  try {
    const current = await readContent(request, path);
    if (current.revision !== revision) {
      throw new ProxyResponseError(
        Response.json(
          { message: 'Someone changed this entry. Reload it before publishing.' },
          { status: 409 },
        ),
      );
    }
    return JSON.stringify(mergeJson(JSON.parse(current.raw) as unknown, edited), null, 2);
  } catch (error) {
    if (error instanceof ProxyResponseError && error.response.status === 404 && revision === null) {
      return raw;
    }
    throw error;
  }
}

async function listMedia(request: Request): Promise<MediaRecord[]> {
  const response = await getMedia(forwardedRequest(request, '/api/cms/media', 'GET'));
  if (!response.ok) throw new ProxyResponseError(response);
  const body = (await response.json()) as { files?: MediaRecord[] };
  return body.files ?? [];
}

async function listMediaCatalog(request: Request) {
  const bundled = await import('@/lib/storage/bundled-media.json');
  let uploaded: MediaRecord[] = [];
  try {
    uploaded = await listMedia(request);
  } catch (error) {
    // Bundled public images remain selectable when optional R2 storage is not bound.
    if (!(error instanceof ProxyResponseError) || error.response.status !== 503) throw error;
  }
  const files = [
    // Absolute paths bypass Decap's media_folder basename conversion, preserving nested URLs.
    ...bundled.default.map((path) => ({ path, url: path, size: 0 })),
    ...uploaded,
  ];
  return files.map((file) => ({
    id: file.path,
    name: basename(file.path),
    path: file.path,
    url: file.url,
    displayURL: file.url,
    size: file.size,
  }));
}

async function uploadMedia(request: Request, path: string, content: string): Promise<MediaRecord> {
  if (!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(path)) {
    throw new Error('Invalid image filename.');
  }
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  if (bytes.byteLength > 8 * 1024 * 1024) throw new Error('Images must be 8 MB or smaller.');
  const extension = path.split('.').pop()?.toLowerCase();
  const contentType =
    extension === 'jpg' || extension === 'jpeg'
      ? 'image/jpeg'
      : extension === 'png'
        ? 'image/png'
        : extension === 'webp'
          ? 'image/webp'
          : extension === 'gif'
            ? 'image/gif'
            : 'image/avif';
  const form = new FormData();
  form.set('file', new File([bytes], basename(path), { type: contentType }));
  const internal = forwardedRequest(request, '/api/cms/media', 'POST');
  const response = await postMedia(new Request(internal, { body: form }));
  if (!response.ok) throw new ProxyResponseError(response);
  return (await response.json()) as MediaRecord;
}

function mediaDetails(media: MediaRecord) {
  return {
    id: media.path,
    name: basename(media.path),
    path: media.path,
    size: media.size,
    url: media.url,
    displayURL: media.url,
  };
}

/** Decap 3.18's persistMedia contract still requires the just-uploaded file as base64. */
async function mediaWithBytes(request: Request, media: MediaRecord) {
  const key = media.path.replace(/^public\/images\/cms\//, '');
  if (!key || key.includes('/') || key === media.path)
    throw new Error('Invalid stored image path.');
  const response = await getPublicImage(new Request(new URL(media.url, request.url)), {
    params: Promise.resolve({ key }),
  });
  if (!response.ok) throw new Error('Could not load the stored image.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return { ...mediaDetails(media), content: btoa(binary), encoding: 'base64' };
}

async function handleAction(request: Request, body: ProxyRequest): Promise<Response> {
  const params = body.params ?? {};
  switch (body.action ?? '') {
    case 'entriesByFolder': {
      const folder = params.folder;
      if (typeof folder !== 'string' || !['content/pages', 'content'].includes(folder)) {
        return Response.json([], { headers: { 'Cache-Control': 'no-store' } });
      }
      const records = await listContent(request, `${folder.replace(/\/$/, '')}/`);
      return Response.json(
        records.map((record) => ({
          file: { path: record.path },
          data: record.raw,
          revision: record.revision,
        })),
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    case 'entriesByFiles': {
      const files = params.files;
      if (!Array.isArray(files))
        return Response.json({ error: 'Invalid file list.' }, { status: 400 });
      const entries = await Promise.all(
        files.map(async (item) => {
          if (!item || typeof item !== 'object' || !('path' in item)) {
            throw new Error('Invalid file path.');
          }
          const file = item as { path: unknown; label?: unknown };
          if (typeof file.path !== 'string') throw new Error('Invalid file path.');
          const record = await readContent(request, file.path);
          return {
            file: {
              path: record.path,
              label: typeof file.label === 'string' ? file.label : undefined,
            },
            data: record.raw,
            revision: record.revision,
          };
        }),
      );
      return Response.json(entries, { headers: { 'Cache-Control': 'no-store' } });
    }
    case 'getEntry': {
      if (typeof params.path !== 'string')
        return Response.json({ error: 'Invalid content path.' }, { status: 400 });
      try {
        const record = await readContent(request, params.path);
        return Response.json(
          { file: { path: record.path }, data: record.raw, revision: record.revision },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      } catch (error) {
        if (error instanceof ProxyResponseError && error.response.status === 404) {
          return Response.json(
            { file: { path: params.path }, data: '', revision: null },
            { headers: { 'Cache-Control': 'no-store' } },
          );
        }
        throw error;
      }
    }
    case 'persistEntry': {
      const files = params.dataFiles;
      const assets = params.assets;
      if (!Array.isArray(files) || files.length !== 1 || !Array.isArray(assets)) {
        return Response.json(
          { error: 'Only one content entry can be published at a time.' },
          { status: 400 },
        );
      }
      const file = files[0] as DecapFile;
      if (typeof file.path !== 'string' || typeof file.raw !== 'string' || file.newPath) {
        return Response.json(
          { error: 'Renaming content files is not supported by this editor.' },
          { status: 400 },
        );
      }
      const revision = file.revision;
      if (
        revision !== null &&
        (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1)
      ) {
        return Response.json({ error: 'Reload the entry before publishing.' }, { status: 409 });
      }
      let raw = file.raw;
      for (const value of assets) {
        const asset = value as DecapAsset;
        if (
          asset.encoding !== 'base64' ||
          typeof asset.path !== 'string' ||
          typeof asset.content !== 'string'
        ) {
          return Response.json({ error: 'Invalid image data.' }, { status: 400 });
        }
        const stored = await uploadMedia(request, asset.path, asset.content);
        const publicPath = asset.path.replace(/^public\//, '/');
        raw = raw.split(publicPath).join(stored.url).split(asset.path).join(stored.path);
      }
      const mergedRaw = await mergeSharedFile(request, file.path, raw, revision ?? null);
      const saved = await writeContent(request, {
        path: file.path,
        raw: mergedRaw,
        revision: revision ?? null,
      });
      return Response.json({
        files: [{ file: { path: saved.path }, path: saved.path, revision: saved.revision }],
      });
    }
    case 'getMediaCatalog': {
      return Response.json(await listMediaCatalog(request), {
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    case 'getMedia': {
      const files = await listMedia(request);
      if (
        files.length > MAX_MEDIA_ITEMS ||
        files.reduce((total, file) => total + file.size, 0) > MAX_MEDIA_BYTES
      ) {
        return Response.json(
          {
            error:
              'The media library is too large to open at once. Select an image by entering its URL.',
          },
          { status: 413 },
        );
      }
      const content = [];
      for (const file of files) content.push(await mediaWithBytes(request, file));
      return Response.json(content, { headers: { 'Cache-Control': 'no-store' } });
    }
    case 'persistMedia': {
      const asset = params.asset as DecapAsset | undefined;
      if (!asset) {
        return Response.json({ error: 'Invalid image data.' }, { status: 400 });
      }
      if (
        asset.encoding !== 'base64' ||
        typeof asset.path !== 'string' ||
        typeof asset.content !== 'string'
      ) {
        return Response.json({ error: 'Invalid image data.' }, { status: 400 });
      }
      const stored = await uploadMedia(request, asset.path, asset.content);
      return Response.json(await mediaWithBytes(request, stored));
    }
    case 'deleteFiles': {
      const paths = params.paths;
      if (!Array.isArray(paths) || !paths.every((path) => typeof path === 'string')) {
        return Response.json({ error: 'Invalid media path list.' }, { status: 400 });
      }
      const response = deleteMedia(forwardedRequest(request, '/api/cms/media', 'DELETE'));
      return errorResponse(response);
    }
    default:
      return Response.json({ error: 'Unsupported CMS operation.' }, { status: 400 });
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!hasCmsSession(request))
    return Response.json({ error: 'Sign in to the editor first.' }, { status: 401 });
  const bytes = await readCmsBody(request, MAX_PROXY_BODY);
  if (!bytes) return Response.json({ error: 'CMS request is too large.' }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return Response.json({ error: 'CMS request must be valid JSON.' }, { status: 400 });
  }
  try {
    return await handleAction(request, body as ProxyRequest);
  } catch (error) {
    if (error instanceof ProxyResponseError) return errorResponse(error.response);
    return Response.json(
      { error: error instanceof Error ? error.message : 'The CMS request failed.' },
      { status: 400 },
    );
  }
}
