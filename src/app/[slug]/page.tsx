import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ContentPage } from '@/components/page/ContentPage';
import { getPage, getSite, pathForSlug } from '@/lib/content/runtime-loader';
import { buildPageMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [site, page] = await Promise.all([getSite(), getPage(slug)]);
  if (!page) notFound();
  return buildPageMetadata({
    site,
    page,
    pathname: pathForSlug(slug),
    origin: getSiteUrl(),
  });
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  return <ContentPage slug={slug} />;
}
