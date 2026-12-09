'use client';

import { store } from '@/lib/demo/store';

/** Reopens the cookie choices (the visitor's earlier choice is forgotten on this device). */
export function CookieButton({ label }: { label: string }) {
  return (
    <button
      className="btn btn--ghost btn--small"
      type="button"
      onClick={() => {
        store.del('cookies');
        window.dispatchEvent(new Event('rk:cookies-reopen'));
      }}
    >
      {label}
    </button>
  );
}
