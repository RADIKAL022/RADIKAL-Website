import { CookieButton } from '@/components/proto/CookieButton';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { cx } from '@/lib/cx';

import type { SectionProps } from './types';

/** Long text pages: shipping, terms, privacy and photo credits. */
export function Document({ section, headingLevel, headingId }: SectionProps<'document'>) {
  const legal = section.variant === 'legal';
  const aside = Boolean(section.asideHeading) || section.showToc || Boolean(section.cookieButton);
  return (
    <section
      className={sectionClass(section.tone)}
      id={section.anchor}
      aria-label={section.sections[0]?.heading}
    >
      <div className="doc container">
        {aside ? (
          <aside className="doc__aside">
            {section.asideHeading ? <h2>{section.asideHeading}</h2> : null}
            {section.asideBody ? <Rich source={section.asideBody} /> : null}
            {section.showToc ? (
              <ol className="toc">
                {section.sections.map((item, index) => (
                  <li key={item.heading}>
                    <a href={`#s${index + 1}`}>{item.heading}</a>
                  </li>
                ))}
              </ol>
            ) : null}
            {section.cookieButton ? (
              <p style={{ marginTop: 22 }}>
                <CookieButton label={section.cookieButton} />
              </p>
            ) : null}
          </aside>
        ) : null}
        <div>
          {section.intro ? (
            <p className={cx('doc-intro', section.introPending && 'is-pending')}>{section.intro}</p>
          ) : null}
          {section.sections.map((item, index) =>
            legal ? (
              <section className="doc-section" id={`s${index + 1}`} key={item.heading}>
                <h2>{item.heading}</h2>
                {item.body ? <Rich source={item.body} pending={item.pending} /> : null}
              </section>
            ) : (
              <div key={item.heading} className={index > 0 ? 'credits-gap' : undefined}>
                <SectionTitle
                  id={index === 0 ? headingId : undefined}
                  level={index === 0 ? headingLevel : 2}
                  text={item.heading}
                  className=""
                >
                  {item.heading}
                </SectionTitle>
                {item.body ? (
                  <Rich source={item.body} pending={item.pending} listClass="credits-list" />
                ) : null}
              </div>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
