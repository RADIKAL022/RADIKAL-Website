import 'server-only';

export const CMS_IMAGE_PREFIX = 'cms/';
const keyPattern = /^cms\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.(?:jpg|png|webp|gif|avif)$/;

export function isCmsImageKey(key: string): boolean {
  return keyPattern.test(key);
}

export function imageFormat(bytes: Uint8Array) {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: 'jpg', type: 'image/jpeg' };
  }
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) {
    return { extension: 'png', type: 'image/png' };
  }
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    return { extension: 'webp', type: 'image/webp' };
  }
  if (['GIF87a', 'GIF89a'].includes(ascii(0, 6))) {
    return { extension: 'gif', type: 'image/gif' };
  }
  if (ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12))) {
    return { extension: 'avif', type: 'image/avif' };
  }
  return null;
}

export function mediaEntry(object: { key: string; size: number; uploaded: Date }) {
  return {
    path: `public/images/${object.key}`,
    url: `/images/${object.key}`,
    size: object.size,
    uploaded: object.uploaded.toISOString(),
  };
}
