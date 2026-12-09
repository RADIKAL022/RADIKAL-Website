import { Rich, RichInline } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { cx } from '@/lib/cx';

import type { SectionProps } from './types';

/** Mission text followed by a lettered list: the values, or the MAPOU statements. */
export function ValueList({ section, headingLevel, headingId }: SectionProps<'valueList'>) {
  const statements = section.style === 'statements';
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        {section.lead ? <Rich source={section.lead} paragraphClass="lead" /> : null}
        {section.body ? <Rich source={section.body} /> : null}
        {section.subheading ? <h3 className="sub-title">{section.subheading}</h3> : null}
        <ul className={cx('values', statements && 'values--statements')}>
          {section.items.map((item) => (
            <li key={item.letter + (item.title ?? item.body)}>
              <span className="values__letter" aria-hidden="true">
                {item.letter}
              </span>
              {statements ? (
                <p>
                  <RichInline source={item.body} />
                </p>
              ) : (
                <div>
                  {item.title ? (
                    <h4>
                      {item.title}
                      {item.subtitle ? (
                        <>
                          {' '}
                          <span>{item.subtitle}</span>
                        </>
                      ) : null}
                    </h4>
                  ) : null}
                  <Rich source={item.body} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
