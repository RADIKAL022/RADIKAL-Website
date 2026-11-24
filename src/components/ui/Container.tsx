import type { ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  /** `content` for page-width layouts, `prose` for comfortable reading width. */
  width?: 'content' | 'prose';
  className?: string;
}

/** Centres content horizontally with the site's standard side gutters. */
export function Container({ children, width = 'content', className = '' }: ContainerProps) {
  const max = width === 'prose' ? 'max-w-prose' : 'max-w-content';
  return (
    <div className={`mx-auto w-full ${max} px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>
  );
}
