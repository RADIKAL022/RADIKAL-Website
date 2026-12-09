import type { CSSProperties } from 'react';

import type { ImageData } from '@/types/content';

interface PhotoProps {
  image: ImageData;
  className?: string;
  /** Decorative pictures (behind a heading) get an empty description. */
  decorative?: boolean;
  priority?: boolean;
  style?: CSSProperties;
}

/**
 * A plain picture exactly as the design draws it (the design's CSS sizes and crops the `img`).
 * The files are already compressed JPEGs in /images, so no resizing service is involved.
 */
export function Photo({
  image,
  className,
  decorative = false,
  priority = false,
  style,
}: PhotoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={image.src}
      alt={decorative ? '' : image.alt}
      loading={priority ? undefined : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      style={style}
    />
  );
}
