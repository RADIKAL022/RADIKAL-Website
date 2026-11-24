import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ContentImage } from '@/components/ui/ContentImage';
import { Heading } from '@/components/ui/Heading';
import { Markdown } from '@/components/ui/Markdown';
import { Section } from '@/components/ui/Section';

import type { SectionProps } from './types';

/**
 * A prompt to act, with an optional photo above. `banner` centres a heading, text and button;
 * `statement` shows the heading as a very large word-mark with the text and button underneath.
 */
export function CallToAction({ section, headingLevel, headingId }: SectionProps<'callToAction'>) {
  const statement = section.style === 'statement';
  return (
    <Section tone={section.tone} anchor={section.anchor} labelledBy={headingId} spacing="large">
      <Container
        className={
          statement ? 'flex flex-col gap-10' : 'flex flex-col items-center gap-6 text-center'
        }
      >
        {section.image ? (
          <ContentImage
            image={section.image}
            sizes="(min-width: 768px) 50vw, 100vw"
            frame="aspect-[4/3] w-full md:w-1/2"
            className="rounded-card"
          />
        ) : null}
        <Heading
          level={headingLevel}
          size={statement ? 'statement' : 'h2'}
          id={headingId}
          className={statement ? 'text-center' : ''}
        >
          {section.heading}
        </Heading>
        <div
          className={
            statement
              ? 'flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between'
              : 'flex flex-col items-center gap-6'
          }
        >
          {section.body ? (
            <Markdown source={section.body} tone={section.tone} className="max-w-prose" />
          ) : null}
          <Button link={section.button} tone={section.tone} context={section.heading} />
        </div>
      </Container>
    </Section>
  );
}
