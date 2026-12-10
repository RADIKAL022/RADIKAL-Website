import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/**
 * A prompt to act, with an optional photo above.
 * - `banner` centres a heading, text and button.
 * - `statement`: a wide photo, the heading as one very large line under it (like the old home
 *   page), then the text and the button on a row under a thin rule.
 */
export function CallToAction({ section, headingLevel, headingId }: SectionProps<'callToAction'>) {
  const statement = section.style === 'statement';
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className={statement ? 'cta cta--statement container' : 'cta container'}>
        {section.image ? (
          <figure className="cta__photo">
            <Photo image={section.image} />
          </figure>
        ) : null}
        <SectionTitle id={headingId} level={headingLevel} className="cta__title">
          {section.heading}
        </SectionTitle>
        <div className="cta__row">
          {section.body ? <Rich source={section.body} paragraphClass="cta__text" /> : null}
          <SmartLink className="btn btn--solid" href={section.button.href}>
            {section.button.label}
            <span className="sr-only">: {section.heading}</span>
          </SmartLink>
        </div>
      </div>
    </section>
  );
}
