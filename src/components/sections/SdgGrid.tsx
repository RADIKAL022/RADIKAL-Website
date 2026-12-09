import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';

import type { SectionProps } from './types';

/** White or dark text, whichever reads better on the goal's colour (the same rule as the design). */
function textOn(hex: string): string {
  const c = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * (rgb[0] ?? 0) + 0.7152 * (rgb[1] ?? 0) + 0.0722 * (rgb[2] ?? 0);
  return 1.05 / (luminance + 0.05) >= 4.5 ? '#FFFFFF' : '#1F140C';
}

/** The Sustainable Development Goals RADIKAL works toward, as the official coloured tiles. */
export function SdgGrid({ section, headingLevel, headingId }: SectionProps<'sdgGrid'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
          {section.heading}
        </SectionTitle>
        {section.body ? <Rich source={section.body} paragraphClass="lead sdg-body" /> : null}
        <ul className="sdg-grid" style={{ listStyle: 'none', padding: 0 }}>
          {section.goals.map((goal) => (
            <li
              className="sdg"
              key={goal.number}
              style={{ background: goal.color, color: textOn(goal.color) }}
            >
              <span className="sdg__n">{goal.number}</span>
              <span className="sdg__name">{goal.name}</span>
              <Photo
                image={{
                  src: `/images/sdg/goal-${goal.number}.svg`,
                  alt: `Sustainable Development Goal ${goal.number}: ${goal.name}`,
                }}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
