'use client';

import Link from 'next/link';
import type { Ref } from 'react';

import { cx } from '@/lib/cx';
import type { Site } from '@/types/content';

interface CookieCardProps {
  cookie: Site['cookie'];
  className?: string | undefined;
  analytics?: Ref<HTMLInputElement> | undefined;
  marketing?: Ref<HTMLInputElement> | undefined;
  onSave?: (() => void) | undefined;
  onAcceptAll?: (() => void) | undefined;
  /** Drawn in the page flow (CMS preview) instead of fixed in the corner. */
  inFlow?: boolean | undefined;
}

/** The cookie notice card; shared by the live notice and the CMS preview of Site settings. */
export function CookieCard({
  cookie: c,
  className,
  analytics,
  marketing,
  onSave,
  onAcceptAll,
  inFlow,
}: CookieCardProps) {
  return (
    <section
      className={cx('cookie', className, inFlow && 'cookie--in-flow')}
      aria-label="Cookie preferences"
    >
      <h2 className="cookie__title">{c.title}</h2>
      <p className="cookie__text">
        {c.text} <Link href={c.privacyLink.href}>{c.privacyLink.label}</Link>.
        {c.note ? (
          <>
            {' '}
            <em>{c.note}</em>
          </>
        ) : null}
      </p>
      <form
        className="cookie__form"
        onSubmit={(event) => {
          event.preventDefault();
          onSave?.();
        }}
      >
        <label className="check">
          <input type="checkbox" checked disabled readOnly />
          <span>{c.necessary}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="analytics" ref={analytics} />
          <span>{c.analytics}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="marketing" ref={marketing} />
          <span>{c.marketing}</span>
        </label>
        <div className="cookie__actions">
          <button type="submit" className="btn btn--ghost">
            {c.save}
          </button>
          <button type="button" className="btn btn--solid" onClick={onAcceptAll}>
            {c.acceptAll}
          </button>
        </div>
      </form>
    </section>
  );
}
