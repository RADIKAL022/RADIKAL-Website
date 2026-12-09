import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';

import type { SectionProps } from './types';

/** Impact stories, then the key figures and a closing paragraph. */
export function StoryList({ section, headingLevel, headingId }: SectionProps<'storyList'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        <div className="stories">
          {section.stories.map((story) => (
            <article className="story" key={story.title}>
              <h3>{story.title}</h3>
              <Rich source={story.body} />
            </article>
          ))}
        </div>
        {section.stats.length ? (
          <ul className="statstrip">
            {section.stats.map((stat) => (
              <li key={stat.value + stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {section.closing ? <Rich source={section.closing} /> : null}
      </div>
    </section>
  );
}
