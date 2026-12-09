'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

/**
 * Tabs with arrow-key support. Each tab `key` has a button id (`tab-<key>`) and a panel id
 * (`panel-<key>`). With `hash`, the open tab follows the address ("#orders").
 */
export function useTabs(
  keys: readonly string[],
  options: { hash?: boolean; prefix?: string } = {},
) {
  const prefix = options.prefix ?? '';
  const [active, setActive] = useState(keys[0] ?? '');
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!options.hash) return;
    const fromHash = window.location.hash.replace('#', '');
    if (keys.includes(fromHash)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(fromHash);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (key: string, focus = false) => {
    setActive(key);
    if (focus) refs.current[key]?.focus();
    if (options.hash) window.history.replaceState(null, '', `#${key}`);
  };

  return {
    active,
    select,
    tab: (key: string) => ({
      role: 'tab' as const,
      type: 'button' as const,
      id: `${prefix}tab-${key}`,
      'aria-selected': active === key,
      'aria-controls': `${prefix}${key}`,
      tabIndex: active === key ? 0 : -1,
      ref: (node: HTMLButtonElement | null) => {
        refs.current[key] = node;
      },
      onClick: () => {
        select(key);
      },
      onKeyDown: (event: KeyboardEvent) => {
        const step =
          event.key === 'ArrowRight' || event.key === 'ArrowDown'
            ? 1
            : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
              ? -1
              : 0;
        if (!step) return;
        event.preventDefault();
        const index = keys.indexOf(key);
        const next = keys[(index + step + keys.length) % keys.length];
        if (next) select(next, true);
      },
    }),
    panel: (key: string) => ({
      role: 'tabpanel' as const,
      id: `${prefix}${key}`,
      'aria-labelledby': `${prefix}tab-${key}`,
      hidden: active !== key,
    }),
  };
}
