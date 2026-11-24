'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ImageData } from '@/types/content';

interface GalleryLightboxProps {
  images: ImageData[];
  labels: { close: string; previous: string; next: string };
  /** Load the first row with high priority (the gallery opens the page). */
  eager: boolean;
}

/**
 * Thumbnail grid that opens a full-size viewer. Uses the native <dialog> element, which traps
 * focus, closes on Escape and returns focus to the thumbnail that opened it.
 */
export function GalleryLightbox({ images, labels, eager }: GalleryLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<number | null>(null);

  const open = (index: number) => {
    setCurrent(index);
    dialogRef.current?.showModal();
  };
  const close = () => {
    dialogRef.current?.close();
  };
  const step = useCallback(
    (delta: number) => {
      setCurrent((index) =>
        index === null ? index : (index + delta + images.length) % images.length,
      );
    },
    [images.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    const onClose = () => {
      setCurrent(null);
    };
    dialog.addEventListener('keydown', onKey);
    dialog.addEventListener('close', onClose);
    return () => {
      dialog.removeEventListener('keydown', onKey);
      dialog.removeEventListener('close', onClose);
    };
  }, [step]);

  const active = current === null ? undefined : images[current];
  const controlClass =
    'min-h-11 min-w-11 rounded-control bg-cream px-4 py-2 text-forest hover:bg-mint';

  return (
    <>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {images.map((image, index) => (
          <li key={image.src}>
            <button
              type="button"
              onClick={() => {
                open(index);
              }}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-card"
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                preload={eager && index < 2}
                fetchPriority={eager && index < 2 ? 'high' : undefined}
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={active?.alt}
        className="m-auto h-full max-h-none w-full max-w-none bg-forest/95 p-4 text-cream backdrop:bg-forest/80 sm:p-8"
      >
        {active ? (
          <div className="flex h-full flex-col gap-4">
            <div className="flex justify-end">
              <button type="button" onClick={close} className={controlClass}>
                {labels.close}
              </button>
            </div>
            <div className="relative flex-1">
              <Image
                src={active.src}
                alt={active.alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
            {images.length > 1 ? (
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => {
                    step(-1);
                  }}
                  className={controlClass}
                >
                  {labels.previous}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    step(1);
                  }}
                  className={controlClass}
                >
                  {labels.next}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
