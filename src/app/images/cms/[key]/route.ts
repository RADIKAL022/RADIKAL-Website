import { getStorageBindings } from '@/lib/storage/bindings';
import { isCmsImageKey } from '@/lib/storage/media';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
): Promise<Response> {
  const { key } = await params;
  const objectKey = `cms/${key}`;
  if (!isCmsImageKey(objectKey)) return new Response(null, { status: 404 });

  try {
    const { MEDIA } = await getStorageBindings();
    const object = await MEDIA.get(objectKey);
    if (!object) return new Response(null, { status: 404 });
    const headers = new Headers({
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: object.httpEtag,
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': String(object.size),
      'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    });
    if (
      request.headers
        .get('if-none-match')
        ?.split(',')
        .map((tag) => tag.trim())
        .includes(object.httpEtag)
    ) {
      await object.body.cancel();
      headers.delete('content-length');
      return new Response(null, { status: 304, headers });
    }
    return new Response(object.body, { headers });
  } catch {
    return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
