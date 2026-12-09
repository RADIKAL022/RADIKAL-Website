import { Photo } from '@/components/proto/Photo';
import { Rich, RichInline } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { cx } from '@/lib/cx';

import type { SectionProps } from './types';

/** Large photo with a text panel; the second row is mirrored and can list the MAPOU principles. */
export function MissionRows({ section, headingLevel, headingId }: SectionProps<'missionRows'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        {section.display ? (
          <p className="mapou-word" aria-hidden="true">
            {Array.from(section.display).map((letter, index) => (
              <span key={index}>{letter}</span>
            ))}
          </p>
        ) : null}
        {section.rows.map((row, index) => {
          const flip = index % 2 === 1;
          return (
            <div className={cx('mission-row', flip && 'mission-row--flip')} key={row.heading}>
              <div className="mission-row__photo" data-reveal={flip ? 'right' : 'left'}>
                <Photo image={row.image} />
              </div>
              <div className="mission-row__panel" data-reveal={flip ? 'left' : 'right'}>
                {index === 0 ? (
                  <SectionTitle id={headingId} level={headingLevel} text={row.heading}>
                    {row.heading}
                  </SectionTitle>
                ) : (
                  <h3>
                    <RichInline source={row.heading} />
                  </h3>
                )}
                {row.body ? <Rich source={row.body} /> : null}
                {row.principles.length ? (
                  <ul className="mapou">
                    {row.principles.map((item) => (
                      <li key={item.letter + item.word}>
                        <span className="mapou__letter" aria-hidden="true">
                          {item.letter}
                        </span>
                        <span>
                          <span className="mapou__word">{item.word}</span>
                          <span className="mapou__text">{item.text}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
