import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** The podcast: its profile, where to listen, and the latest episode posts. */
export function Podcast({ section, headingLevel, headingId }: SectionProps<'podcast'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        <div className="podcast__head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={section.profile.src} alt={section.profile.alt} width={64} height={64} />
          <div>
            <h3>{section.name}</h3>
            <Rich source={section.body} />
            {section.buttons.length ? (
              <p className="podcast__links">
                {section.buttons.map((button) => (
                  <SmartLink
                    key={button.href}
                    className={`btn btn--${button.style} btn--small`}
                    href={button.href}
                  >
                    {button.label}
                  </SmartLink>
                ))}
              </p>
            ) : null}
          </div>
        </div>
        {section.posts.length ? (
          <ul className="podcast__grid">
            {section.posts.map((post) => (
              <li key={post.image.src}>
                <figure>
                  <Photo image={post.image} />
                  <figcaption>{post.caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
