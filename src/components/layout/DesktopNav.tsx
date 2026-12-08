'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';

import { SmartLink } from '@/components/ui/SmartLink';
import type { MenuItem } from '@/types/content';

interface DesktopNavProps {
  items: MenuItem[];
  label: string;
}

const linkClass = 'rounded-sm py-2 text-sm font-medium hover:underline underline-offset-4';

/**
 * Inline navigation for wide screens: each top-level item links to its page and, when it has
 * children, a second button opens a dropdown. Escape or a click outside closes the dropdown.
 */
export function DesktopNav({ items, label }: DesktopNavProps) {
  return (
    <nav aria-label={label}>
      <ul className="flex items-center gap-5 xl:gap-7">
        {items.map((item) => (
          <NavItem key={item.label} item={item} />
        ))}
      </ul>
    </nav>
  );
}

function NavItem({ item }: { item: MenuItem }) {
  const [open, setOpen] = useState(false);
  const itemRef = useRef<HTMLLIElement>(null);
  const panelId = useId();
  const hasChildren = item.children.length > 0;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!itemRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const link = item.href ? (
    item.href.startsWith('/') ? (
      <Link
        href={item.href}
        className={linkClass}
        onClick={() => {
          setOpen(false);
        }}
      >
        {item.label}
      </Link>
    ) : (
      <SmartLink href={item.href} className={linkClass}>
        {item.label}
      </SmartLink>
    )
  ) : (
    <span className={linkClass}>{item.label}</span>
  );

  return (
    <li ref={itemRef} className="relative flex items-center gap-1">
      {link}
      {hasChildren ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`Show ${item.label} links`}
            onClick={() => {
              setOpen((value) => !value);
            }}
            className="flex size-8 items-center justify-center rounded-full hover:bg-mint"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <ul
            id={panelId}
            hidden={!open}
            className="absolute top-full left-0 z-50 mt-2 flex min-w-56 flex-col gap-1 rounded-md border border-forest/15 bg-cream p-3 shadow-lg"
          >
            {item.children.map((child) => (
              <li key={child.href}>
                {child.href.startsWith('/') ? (
                  <Link
                    href={child.href}
                    onClick={() => {
                      setOpen(false);
                    }}
                    className="block rounded-sm px-2 py-2 text-sm hover:bg-mint hover:underline"
                  >
                    {child.label}
                  </Link>
                ) : (
                  <SmartLink
                    href={child.href}
                    className="block rounded-sm px-2 py-2 text-sm hover:bg-mint hover:underline"
                  >
                    {child.label}
                  </SmartLink>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </li>
  );
}
