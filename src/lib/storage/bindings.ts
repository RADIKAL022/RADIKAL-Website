import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

import type { ContentDatabase } from './content-store';

interface MediaObjectSummary {
  key: string;
  size: number;
  uploaded: Date;
}
type MediaObject = MediaObjectSummary & {
  body: ReadableStream<Uint8Array>;
  httpEtag: string;
  httpMetadata?: { contentType?: string };
};

interface MediaBucket {
  get(key: string): Promise<MediaObject | null>;
  list(options: { prefix: string; cursor?: string }): Promise<{
    objects: MediaObjectSummary[];
    truncated: boolean;
    cursor?: string;
  }>;
  put(
    key: string,
    value: ArrayBuffer,
    options: { httpMetadata: { contentType: string } },
  ): Promise<MediaObjectSummary>;
}

interface StorageBindings {
  DB: ContentDatabase;
  MEDIA: MediaBucket;
}

/** Returns the local or Worker D1 and R2 bindings available to this request. */
export async function getStorageBindings(): Promise<StorageBindings> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as StorageBindings;
}
