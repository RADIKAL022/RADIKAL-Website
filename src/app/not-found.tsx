import type { Metadata } from 'next';

import { NotFoundView } from '@/components/layout/NotFoundView';
import { getSite } from '@/lib/content/loader';

export function generateMetadata(): Metadata {
  return { title: getSite().notFound.title, robots: { index: false, follow: true } };
}

/** Custom 404 page; its wording is editable in Site settings. */
export default function NotFound() {
  return <NotFoundView site={getSite()} />;
}
