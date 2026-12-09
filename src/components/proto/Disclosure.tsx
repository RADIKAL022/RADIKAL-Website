'use client';

import { type ReactNode, useId, useState } from 'react';

/** Open/closed state plus the ids that tie a button to the panel it opens. */
export function useDisclosure(initial = false) {
  const [open, setOpen] = useState(initial);
  const id = useId().replace(/:/g, '');
  return {
    open,
    setOpen,
    toggle: () => {
      setOpen((value) => !value);
    },
    panelId: `panel-${id}`,
  };
}

/** The panel that slides open under a button (`.acc__panel` or `.faq__a`). */
export function Panel({
  id,
  open,
  className = 'acc__panel',
  children,
}: {
  id: string;
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={className}
      id={id}
      aria-hidden={open ? 'false' : 'true'}
      inert={open ? undefined : true}
    >
      <div>{children}</div>
    </div>
  );
}
