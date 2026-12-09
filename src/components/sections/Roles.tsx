import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** A list of rows: open roles, ways to support, reports. */
export function Roles({ section, headingLevel, headingId }: SectionProps<'roles'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        <ul className="roles">
          {section.items.map((item) => (
            <li key={item.title}>
              <h3>
                {item.title}
                {item.note ? (
                  <>
                    {' '}
                    <span>{item.note}</span>
                  </>
                ) : null}
              </h3>
              {item.tags.length ? (
                <ul className="roles__sub">
                  {item.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              ) : null}
              {item.body ? (
                <p className={item.pending ? 'is-pending' : undefined}>{item.body}</p>
              ) : null}
              {item.meta ? (
                <span className={item.pending ? 'is-pending' : undefined}>{item.meta}</span>
              ) : null}
              {item.button ? (
                <SmartLink className="btn btn--small" href={item.button.href}>
                  {item.button.label}
                </SmartLink>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
