import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';

import type { SectionProps } from './types';

/** Steps: how it works, the business model, numbered goals, or a list of large statements. */
export function Steps({ section, headingLevel, headingId }: SectionProps<'steps'>) {
  const { variant } = section;
  const title = section.heading ? (
    <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
      {section.heading}
    </SectionTitle>
  ) : null;

  let body;
  if (variant === 'journey') {
    body = (
      <ol className="journey" style={{ marginTop: 0 }}>
        {section.items.map((item, index) => (
          <li key={index}>
            {item.title ? <h3 className="step-title">{item.title}</h3> : null}
            <Rich source={item.text} />
          </li>
        ))}
      </ol>
    );
  } else if (variant === 'model') {
    body = (
      <ol className="model">
        {section.items.map((item, index) => (
          <li className="model__step" key={index}>
            {item.title ? <h3>{item.title}</h3> : null}
            <Rich source={item.text} />
          </li>
        ))}
      </ol>
    );
  } else if (variant === 'goals') {
    body = (
      <ol className="goals">
        {section.items.map((item, index) => (
          <li key={index}>
            <span className="goals__n" aria-hidden="true">
              {index + 1}
            </span>
            <Rich source={item.text} />
          </li>
        ))}
      </ol>
    );
  } else {
    body = (
      <ul className="its-about">
        {section.items.map((item, index) => (
          <li key={index}>{item.title ?? item.text}</li>
        ))}
      </ul>
    );
  }

  const headed = variant === 'journey' || variant === 'model';
  return (
    <section
      className={sectionClass(section.tone)}
      id={section.anchor}
      aria-labelledby={title ? headingId : undefined}
    >
      <div className="container">
        {headed && title ? <div className="section-head">{title}</div> : title}
        {body}
      </div>
    </section>
  );
}
