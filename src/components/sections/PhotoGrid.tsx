import { Icon } from '@/components/proto/Icon';
import { PendingLink } from '@/components/proto/PendingLink';
import { Photo } from '@/components/proto/Photo';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** "We're All a Little RADIKAL": a row of photos that will become a live feed, and a follow button. */
export function PhotoGrid({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'photoGrid'>) {
  const note = section.pendingNote;
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <div className="section-head">
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
        </div>
        <div className="ig">
          {section.images.map((image) => {
            const inner = (
              <>
                <Photo image={image} />
                <span className="ig-tile__icon">
                  <Icon name="instagram" />
                </span>
              </>
            );
            return note ? (
              <PendingLink
                key={image.src}
                className="ig-tile"
                note={note}
                {...(context.previewing ? { title: `Message when clicked: ${note}` } : {})}
              >
                {inner}
              </PendingLink>
            ) : (
              <span key={image.src} className="ig-tile">
                {inner}
              </span>
            );
          })}
        </div>
        {section.button ? (
          <p style={{ marginTop: 32 }}>
            {note ? (
              <PendingLink
                className="btn"
                note={note}
                {...(context.previewing
                  ? { title: `Link: ${section.button.href}. Message when clicked: ${note}` }
                  : {})}
              >
                {section.button.label}
              </PendingLink>
            ) : (
              <SmartLink className="btn" href={section.button.href}>
                {section.button.label}
              </SmartLink>
            )}
          </p>
        ) : null}
      </div>
    </section>
  );
}
