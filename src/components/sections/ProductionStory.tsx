import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** "Our RADIKAL Production": photographs in three columns behind a tinted half, with the story. */
export function ProductionStory({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'productionStory'>) {
  const columns: (typeof section.images)[] = [];
  for (let i = 0; i < section.images.length; i += 2) columns.push(section.images.slice(i, i + 2));
  return (
    <section
      className="production"
      id={section.anchor}
      data-parallax="0.12"
      aria-labelledby={headingId}
    >
      <div className="production__photos" data-parallax-layer aria-hidden="true">
        {columns.map((column, index) => (
          <figure key={index}>
            {column.map((image) => (
              <Photo key={image.src} image={image} decorative={!context.previewing} />
            ))}
          </figure>
        ))}
      </div>
      <div className="container">
        <div className="production__text">
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
          {section.lead ? <p className="lead">{section.lead}</p> : null}
          <Rich source={section.body} listClass="its-about" />
          {section.closing ? <p className="production__close">{section.closing}</p> : null}
          {section.button ? (
            <SmartLink className="btn btn--solid" href={section.button.href}>
              {section.button.label}
            </SmartLink>
          ) : null}
        </div>
      </div>
    </section>
  );
}
