'use client';

import type { ReactNode } from 'react';

import { cx } from '@/lib/cx';

import { Panel, useDisclosure } from './Disclosure';
import { Icon } from './Icon';

/** One question of the FAQ: the question is a button, the answer slides open below it. */
export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const { open, toggle, panelId } = useDisclosure();
  return (
    <div className={cx('faq', open && 'is-open')}>
      <h3 className="faq__q">
        <button type="button" aria-expanded={open} aria-controls={panelId} onClick={toggle}>
          <span>{title}</span>
          <Icon name="plus" className="faq__icon" />
        </button>
      </h3>
      <Panel id={panelId} open={open} className="faq__a">
        {children}
      </Panel>
    </div>
  );
}

/** One row of the product page's accordion (Description, Ingredients, …). */
export function AccordionItem({
  title,
  defaultOpen = false,
  children,
}: {
  title: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const { open, toggle, panelId } = useDisclosure(defaultOpen);
  return (
    <div className={cx('acc__item', open && 'is-open')}>
      <button
        className="acc__btn"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        {title}
        <Icon name="plus" />
      </button>
      <Panel id={panelId} open={open}>
        {children}
      </Panel>
    </div>
  );
}
