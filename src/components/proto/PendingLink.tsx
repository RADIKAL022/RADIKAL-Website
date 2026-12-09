'use client';

import type { ReactNode } from 'react';

import { useToast } from './SiteProviders';

/** A link whose target is not confirmed yet: clicking shows a short notice instead. */
export function PendingLink({
  note,
  className,
  children,
  ariaLabel,
}: {
  note: string;
  className?: string | undefined;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const { toast } = useToast();
  return (
    // eslint-disable-next-line jsx-a11y/anchor-is-valid -- looks like a link; shows a notice until the real address is known
    <a
      href="#"
      className={className}
      aria-label={ariaLabel}
      onClick={(event) => {
        event.preventDefault();
        toast(note);
      }}
    >
      {children}
    </a>
  );
}
