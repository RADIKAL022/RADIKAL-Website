import { sectionClass } from '@/components/proto/SectionTitle';

import type { SectionProps } from './types';

/** Titled columns with short lists (the fair trade approach). Sits directly under the section above it. */
export function ColumnLists({ section, headingId }: SectionProps<'columnLists'>) {
  return (
    <section
      className={sectionClass(section.tone, 'section--joined')}
      id={section.anchor}
      aria-labelledby={headingId}
    >
      <div className="container">
        <div className="fairtrade">
          <h3 id={headingId}>{section.heading}</h3>
          <div className="fair">
            {section.groups.map((group) => (
              <div key={group.title}>
                <h4>{group.title}</h4>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
