import type { Metadata } from 'next';

import { NotFoundView } from '@/components/layout/NotFoundView';
import { getSite } from '@/lib/content/runtime-loader';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSite()).notFound.title, robots: { index: false, follow: true } };
}

/** Custom 404 page; its wording is editable in Site settings. */
export default async function NotFound() {
  return <NotFoundView site={await getSite()} />;
}
