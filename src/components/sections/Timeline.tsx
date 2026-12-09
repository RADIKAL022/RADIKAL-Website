import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';

import type { SectionProps } from './types';

/** History: the year or event on the left, what happened on the right. */
export function Timeline({ section, headingLevel, headingId }: SectionProps<'timeline'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        <ol className="timeline">
          {section.items.map((item) => (
            <li key={item.year}>
              <h3 className="timeline__year">{item.year}</h3>
              <div>
                <Rich source={item.body} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
