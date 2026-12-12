import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ContentPage } from '@/components/page/ContentPage';
import { getPage, getSite, HOME_SLUG } from '@/lib/content/runtime-loader';
import { buildPageMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

export async function generateMetadata(): Promise<Metadata> {
  const [site, page] = await Promise.all([getSite(), getPage(HOME_SLUG)]);
  if (!page) notFound();
  return buildPageMetadata({
    site,
    page,
    pathname: '/',
    origin: getSiteUrl(),
  });
}

export default function HomePage() {
  return <ContentPage slug={HOME_SLUG} />;
}
