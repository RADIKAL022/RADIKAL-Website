import { Carousel } from '@/components/proto/Carousel';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';
import { cx } from '@/lib/cx';

import type { SectionProps } from './types';

/** Automatic carousels: testimonials, impact pillars (round photos) and initiatives. */
export function Slider({ section, headingLevel, headingId }: SectionProps<'slider'>) {
  const { variant } = section;
  const label = section.label ?? section.heading ?? 'Slides';
  const heading = section.heading ? (
    <div className={cx('section-head', variant === 'quotes' && 'section-head--center')}>
      <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
        {section.heading}
      </SectionTitle>
    </div>
  ) : null;

  let carousel;
  if (variant === 'quotes') {
    carousel = (
      <Carousel
        label={label}
        autoplay={section.autoplay ?? 7000}
        controls="center"
        slideClassName="quotes__slide"
      >
        {section.items.map((item, index) => (
          <figure key={index}>
            <span className="quotes__mark" aria-hidden="true">
              “
            </span>
            <blockquote className="quotes__text">{item.quote ?? item.text}</blockquote>
            <figcaption className="quotes__who">
              {item.name}
              {item.detail ? <span>{item.detail}</span> : null}
            </figcaption>
          </figure>
        ))}
      </Carousel>
    );
  } else if (variant === 'pillars') {
    carousel = (
      <Carousel
        label={label}
        autoplay={section.autoplay ?? 6000}
        showStatus
        className="pillars"
        slideClassName="pillar"
      >
        {section.items.map((item, index) => (
          <article key={index}>
            <div className="pillar__fig">
              <div className="pillar__photo">
                {item.image ? <Photo image={item.image} /> : null}
              </div>
            </div>
            {item.title ? <h3>{item.title}</h3> : null}
            {item.text ? <Rich source={item.text} /> : null}
          </article>
        ))}
      </Carousel>
    );
  } else {
    carousel = (
      <Carousel label={label} autoplay={section.autoplay ?? 6500} slideClassName="init">
        {section.items.map((item, index) => (
          <article key={index}>
            <div className="init__photo">{item.image ? <Photo image={item.image} /> : null}</div>
            <div className="init__body">
              {item.title ? <h3>{item.title}</h3> : null}
              {item.text ? <Rich source={item.text} /> : null}
              {item.bullets.length ? (
                <ul className="init__list">
                  {item.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
              {item.button ? (
                <SmartLink className="btn btn--small" href={item.button.href}>
                  {item.button.label}
                </SmartLink>
              ) : null}
            </div>
          </article>
        ))}
      </Carousel>
    );
  }

  return (
    <section
      className={sectionClass(section.tone)}
      id={section.anchor}
      aria-labelledby={section.heading ? headingId : undefined}
    >
      <div className="container">
        {heading}
        {carousel}
      </div>
    </section>
  );
}
