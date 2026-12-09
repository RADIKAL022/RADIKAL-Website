import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { ArticleCard } from '@/components/sections/collection/VoiceFeed';
import { JsonLd } from '@/components/ui/JsonLd';
import { SmartLink } from '@/components/ui/SmartLink';
import { getSite, getVoice } from '@/lib/content/loader';
import { cx } from '@/lib/cx';
import { formatDate } from '@/lib/demo/format';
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
  const list = voice.articles;
  const index = list.findIndex((a) => a.id === id);
  const article = list[index];
  if (!article) notFound();

  const category = voice.categories.find((c) => c.id === article.cat);
  const categoryHref = `/our-voice?cat=${article.cat}`;
  const previous = list[(index - 1 + list.length) % list.length] ?? article;
  const next = list[(index + 1) % list.length] ?? article;
  const related = list
    .filter((a) => a.id !== article.id)
    .sort((a, b) => Number(b.cat === article.cat) - Number(a.cat === article.cat))
    .slice(0, 3);
  const note = article.sample
    ? voice.sampleNote
    : voice.basedOnNote.replace('{source}', article.basedOn ?? '');

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: site.ui.breadcrumbHome, pathname: '/' },
            { name: 'Our Voice', pathname: '/our-voice' },
            { name: article.title, pathname: `/article/${article.id}` },
          ],
          getSiteUrl(),
        )}
      />
      <article>
        <header className="page-hero" data-parallax="0.15">
          <div data-parallax-layer>
            <Photo image={article.image} decorative />
          </div>
          <div className="container">
            <p className="page-hero__title">Our Voice</p>
            <p>
              <SmartLink className="page-hero__cat" href={categoryHref}>
                {category?.label}
              </SmartLink>
            </p>
          </div>
        </header>
        <header className="article-head container">
          <nav aria-label="Breadcrumb">
            <ol className="crumbs crumbs--dark">
              <li>
                <SmartLink href="/">{site.ui.breadcrumbHome}</SmartLink>
              </li>
              <li>
                <SmartLink href="/our-voice">Our Voice</SmartLink>
              </li>
              <li>
                <SmartLink href={categoryHref}>{category?.label}</SmartLink>
              </li>
            </ol>
          </nav>
          <h1>{article.title}</h1>
          <p className="article-meta">
            <span>{formatDate(article.date)}</span>
            <span aria-hidden="true">·</span>
            <span>{article.read} min read</span>
          </p>
          <p className="caption">{article.image.alt}</p>
        </header>
        <p className={cx('note-box', article.sample && 'is-sample')}>
          <span>{note}</span>
        </p>
        <div className="container">
          <div className="article-body">
            <Rich source={article.body} headingTag="h2" headingClass="" />
          </div>
        </div>
        <nav className="article-nav container" aria-label="More stories">
          <SmartLink href={`/article/${previous.id}`}>
            <span>← Previous story</span>
            <strong>{previous.title}</strong>
          </SmartLink>
          <SmartLink href={`/article/${next.id}`}>
            <span>Next story →</span>
            <strong>{next.title}</strong>
          </SmartLink>
        </nav>
      </article>
      <section className="section section--tan" aria-labelledby="rel-title">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title" id="rel-title">
              Keep Reading
            </h2>
            <p>
              <SmartLink className="link-arrow" href="/our-voice">
                All stories
              </SmartLink>
            </p>
          </div>
          <div className="related-3">
            {related.map((item, k) => (
              <ArticleCard key={item.id} article={item} voice={voice} index={k} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
