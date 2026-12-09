import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ArticlePageView } from '@/components/sections/collection/ArticlePageView';
import { JsonLd } from '@/components/ui/JsonLd';
import { getSite, getVoice } from '@/lib/content/loader';
import { breadcrumbJsonLd, buildPageMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

interface ArticlePageProps {
  params: Promise<{ id: string }>;
}

/** Only articles in the journal data exist; anything else is a static 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return getVoice().articles.map((article) => ({ id: article.id }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { id } = await params;
  const article = getVoice().articles.find((a) => a.id === id);
  if (!article) return {};
  return buildPageMetadata({
    site: getSite(),
    page: {
      seo: {
        title: `${article.title} | Our Voice`,
        description: article.excerpt,
        image: article.image,
        noindex: article.sample,
      },
    },
    pathname: `/article/${article.id}`,
    origin: getSiteUrl(),
  });
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { id } = await params;
  const site = getSite();
  const voice = getVoice();
  if (!voice.articles.some((a) => a.id === id)) notFound();
  const article = voice.articles.find((a) => a.id === id);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: site.ui.breadcrumbHome, pathname: '/' },
            { name: 'Our Voice', pathname: '/our-voice' },
            { name: article?.title ?? '', pathname: `/article/${id}` },
          ],
          getSiteUrl(),
        )}
      />
      <ArticlePageView articleId={id} site={site} voice={voice} />
    </>
  );
}
