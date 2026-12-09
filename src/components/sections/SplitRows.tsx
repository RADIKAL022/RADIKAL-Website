import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SmartLink } from '@/components/ui/SmartLink';

import type { SectionProps } from './types';

/** Rows with a photo, a short text and a button; the photo alternates sides. */
export function SplitRows({ section, headingLevel, headingId }: SectionProps<'splitRows'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="container">
        <div className="section-head">
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
        </div>
        <div className="involve">
          {section.items.map((item) => (
            <article className="involve__card" key={item.title}>
              <div className="involve__photo">
                <Photo image={item.image} />
              </div>
              <div className="involve__body">
                <h3>{item.title}</h3>
                <Rich source={item.body} />
                {item.button ? (
                  <SmartLink className="btn btn--solid btn--small" href={item.button.href}>
                    {item.button.label}
                  </SmartLink>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
