import type { CSSProperties, ReactNode } from 'react';

import type { HeadingLevel } from '@/components/ui/Heading';

/** Titles that the client wants in black instead of green. */
const BLACK_TITLES = /^(Mission,? Vision (&|and) Values|Our History)$/i;

interface SectionTitleProps {
  id?: string | undefined;
  level?: HeadingLevel | undefined;
  children: ReactNode;
  className?: string;
  /** Plain text of the title (to apply the black-title rule). */
  text?: string;
}

export function SectionTitle({ id, level = 2, children, className = '', text }: SectionTitleProps) {
  const Tag = level === 1 ? 'h1' : level === 3 ? 'h3' : 'h2';
  const style: CSSProperties | undefined =
    text && BLACK_TITLES.test(text.replace(/\s+/g, ' ').trim())
      ? ({ '--tc': '#000' } as CSSProperties)
      : undefined;
  return (
    <Tag id={id} className={`section-title ${className}`.trim()} style={style}>
      {children}
    </Tag>
  );
}

/** Section background classes of the design (`cream` is the plain page colour). */
export function sectionClass(tone: string, extra = ''): string {
  const base =
    tone === 'mint'
      ? 'section section--tan'
      : tone === 'tan'
        ? 'section section--sand'
        : tone === 'sage'
          ? 'section section--sage'
          : tone === 'moss'
            ? 'section section--cocoa'
            : tone === 'forest'
              ? 'section section--cocoa section--forest'
              : 'section';
  return `${base} ${extra}`.trim();
}
