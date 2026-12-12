import { hasCmsSession } from '@/lib/auth/cms-session';
import { getStorageBindings } from '@/lib/storage/bindings';
import { cmsError, readCmsBody } from '@/lib/storage/http';
import { CMS_IMAGE_PREFIX, imageFormat, isCmsImageKey, mediaEntry } from '@/lib/storage/media';

const maxUpload = 8 * 1024 * 1024;

export async function GET(request: Request): Promise<Response> {
  if (!hasCmsSession(request)) return cmsError(401, 'Sign in to the editor first.');
  try {
    const { MEDIA } = await getStorageBindings();
    const files = [];
    let cursor: string | undefined;
    do {
      const page = await MEDIA.list({ prefix: CMS_IMAGE_PREFIX, cursor });
      files.push(...page.objects.filter((object) => isCmsImageKey(object.key)).map(mediaEntry));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
    return Response.json({ files });
  } catch {
    return cmsError(503, 'Media storage is unavailable.');
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!hasCmsSession(request)) return cmsError(401, 'Sign in to the editor first.');
  const type = request.headers.get('content-type');
  if (!type?.toLowerCase().startsWith('multipart/form-data;')) {
    return cmsError(415, 'Upload must contain an image file.');
  }
  const body = await readCmsBody(request, maxUpload + 64 * 1024);
  if (!body) return cmsError(413, 'Images must be 8 MB or smaller.');
  let file: FormDataEntryValue | null;
  try {
    file = (await new Response(body, { headers: { 'Content-Type': type } }).formData()).get('file');
  } catch {
    return cmsError(400, 'Could not read the upload.');
  }
  if (!file || typeof file === 'string') return cmsError(400, 'Choose an image file.');
  if (file.size > maxUpload) return cmsError(413, 'Images must be 8 MB or smaller.');
  const bytes = await file.arrayBuffer();
  const format = imageFormat(new Uint8Array(bytes));
  if (!format) return cmsError(415, 'Choose a JPEG, PNG, WebP, GIF or AVIF image.');
  try {
    const { MEDIA } = await getStorageBindings();
    const key = `${CMS_IMAGE_PREFIX}${crypto.randomUUID()}.${format.extension}`;
    const object = await MEDIA.put(key, bytes, { httpMetadata: { contentType: format.type } });
    return Response.json(mediaEntry(object));
  } catch {
    return cmsError(503, 'Media storage is unavailable.');
  }
}

export function DELETE(request: Request): Response {
  if (!hasCmsSession(request)) return cmsError(401, 'Sign in to the editor first.');
  return cmsError(405, 'Uploaded images may be in use and cannot be deleted from the editor.');
}
