import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ContentImage } from '@/components/ui/ContentImage';
import { Heading } from '@/components/ui/Heading';
import { Markdown } from '@/components/ui/Markdown';
import { Section } from '@/components/ui/Section';

import type { SectionProps } from './types';

/** A production story with editable copy and the new-look photo mosaic. */
export function ProductionStory({
  section,
  headingLevel,
  headingId,
}: SectionProps<'productionStory'>) {
  const { tone } = section;

  return (
    <Section
      tone={tone}
      anchor={section.anchor}
      labelledBy={headingId}
      className="production-story relative isolate overflow-hidden"
    >
      <Container className="production-story__content relative z-10">
        <div className="production-story__copy flex flex-col gap-6">
          <Heading level={headingLevel} id={headingId}>
            {section.heading}
          </Heading>
          {section.lead ? <p className="text-lead font-medium">{section.lead}</p> : null}
          <Markdown source={section.body} tone={tone} />
          {section.button ? (
            <Button
              link={section.button}
              tone={tone}
              context={section.heading}
              className="self-start"
            />
          ) : null}
        </div>
      </Container>
      <div className="production-story__mosaic">
        {section.images.map((image, index) => (
          <ContentImage
            key={image.src + '-' + String(index)}
            image={image}
            sizes="(min-width: 768px) 55vw, 50vw"
            frame="aspect-[3/4] md:aspect-auto md:h-full"
            className="rounded-card"
          />
        ))}
      </div>
    </Section>
  );
}
