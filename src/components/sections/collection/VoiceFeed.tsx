'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Carousel } from '@/components/proto/Carousel';
import { Icon } from '@/components/proto/Icon';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { formatDate } from '@/lib/demo/store';
import type { Article, Voice } from '@/types/content';

const SHAPES = ['tall', 'wide', 'square', 'wide', 'tall', 'square'] as const;

export function ArticleCard({
  article,
  voice,
  index,
}: {
  article: Article;
  voice: Voice;
  index: number;
}) {
  const category = voice.categories.find((c) => c.id === article.cat);
  const href = `/article/${article.id}`;
  return (
    <article className={`a-card a-card--${SHAPES[index % SHAPES.length]}`}>
      <Link className="a-card__img" href={href} tabIndex={-1} aria-hidden="true">
        <Photo image={article.image} decorative />
      </Link>
      {category ? (
        <p className="a-card__cat">
          <Icon name={category.icon} />
          {category.label}
        </p>
      ) : null}
      <h3>
        <Link href={href}>{article.title}</Link>
      </h3>
      <p>{article.excerpt}</p>
      <p className="a-card__meta">
        {formatDate(article.date)} · {article.read} min read
        {article.sample ? (
          <>
            {' '}
            · <em>Sample</em>
          </>
        ) : null}
      </p>
    </article>
  );
}

/** Our Voice: the featured story, one carousel per category, then every story in a masonry grid. */
export function VoiceFeed({
  voice,
  intro,
  title,
  headingId,
}: {
  voice: Voice;
  intro: string | undefined;
  title: string;
  headingId: string;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const valid = (value: string | null) =>
    value && voice.categories.some((c) => c.id === value) ? value : 'all';
  const [cat, setCat] = useState(() => valid(params.get('cat')));
  const written = useRef(params.get('cat') ?? '');

  useEffect(() => {
    const current = params.get('cat') ?? '';
    if (current === written.current) return;
    written.current = current;

    setCat(valid(current || null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const choose = (next: string) => {
    written.current = next === 'all' ? '' : next;
    window.history.replaceState(null, '', pathname + (next === 'all' ? '' : `?cat=${next}`));
    setCat(next);
  };

  const featured = voice.articles.find((a) => a.featured) ?? voice.articles[0];
  const shown = voice.articles.filter((a) => cat === 'all' || a.cat === cat);
  const chips = [{ id: 'all', label: 'All stories', icon: undefined }, ...voice.categories];

  return (
    <div className="container">
      {intro ? <Rich source={intro} paragraphClass="lead journal-intro" /> : null}
      {featured ? (
        <div className="voice-featured">
          <div className="voice-featured__img">
            <Photo image={featured.image} />
          </div>
          <div>
            <h2>
              <Link href={`/article/${featured.id}`}>{featured.title}</Link>
            </h2>
            <p className="lead">{featured.excerpt}</p>
            <Link className="link-arrow" href={`/article/${featured.id}`}>
              Read the story <Icon name="arrow" />
            </Link>
          </div>
        </div>
      ) : null}
      <div className="voice-carousels">
        {voice.categories.map((category) => {
          const articles = voice.articles.filter((a) => a.cat === category.id);
          if (!articles.length) return null;
          return (
            <section className="voice-row" aria-label={category.label} key={category.id}>
              <h2 className="section-title">{category.label}</h2>
              <Carousel label={category.label} autoplay={6500} slideClassName="v-slide">
                {articles.map((article) => (
                  <article key={article.id}>
                    <Link
                      className="v-slide__img"
                      href={`/article/${article.id}`}
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      <Photo image={article.image} decorative />
                    </Link>
                    <h3>
                      <Link href={`/article/${article.id}`}>{article.title}</Link>
                    </h3>
                    <p>{article.excerpt}</p>
                    <p className="a-card__meta">
                      {formatDate(article.date)} · {article.read} min read
                    </p>
                  </article>
                ))}
              </Carousel>
            </section>
          );
        })}
      </div>
      <div className="voice-bar">
        <h2 className="section-title" id={headingId}>
          {title}
        </h2>
        <div className="filter-chips" role="group" aria-label="Filter stories by category">
          {chips.map((chip) => {
            const n =
              chip.id === 'all'
                ? voice.articles.length
                : voice.articles.filter((a) => a.cat === chip.id).length;
            return (
              <button
                key={chip.id}
                type="button"
                className="filter-chip"
                aria-pressed={cat === chip.id}
                onClick={() => {
                  choose(chip.id);
                }}
              >
                {chip.icon ? <Icon name={chip.icon} /> : null}
                <span>{chip.label}</span>
                <span className="filter-chip__n">{n}</span>
              </button>
            );
          })}
        </div>
        <p className="shop-count" aria-live="polite">
          {shown.length} {shown.length === 1 ? 'story' : 'stories'}
        </p>
      </div>
      <div className="masonry">
        {shown.map((article, index) => (
          <ArticleCard key={article.id} article={article} voice={voice} index={index} />
        ))}
      </div>
    </div>
  );
}
