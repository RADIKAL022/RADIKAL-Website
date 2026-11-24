import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ContentImage } from '@/components/ui/ContentImage';
import { Heading } from '@/components/ui/Heading';
import { Section } from '@/components/ui/Section';

import type { SectionProps } from './types';

/**
 * A social account or podcast: heading, profile name and description, and links to follow or
 * listen. Replaces the third-party Instagram feed widgets of the old site (no tracking scripts).
 */
export function SocialProfile({ section, headingLevel, headingId }: SectionProps<'socialProfile'>) {
  const { tone } = section;
  return (
    <Section tone={tone} anchor={section.anchor} labelledBy={headingId}>
      <Container className="flex flex-col gap-8">
        <Heading level={headingLevel} id={headingId}>
          {section.heading}
        </Heading>
        <div className="flex flex-col gap-6 border-t border-current/40 pt-8 sm:flex-row sm:items-start">
          {section.image ? (
            <ContentImage
              image={section.image}
              sizes="96px"
              frame="size-24 shrink-0"
              fit="contain"
              className="rounded-full bg-white"
            />
          ) : null}
          <div className="flex flex-1 flex-col gap-3">
            {section.name ? <p className="font-display text-h3">{section.name}</p> : null}
            {section.description ? (
              <p className="max-w-prose whitespace-pre-line">{section.description}</p>
            ) : null}
            <ul className="mt-2 flex flex-wrap gap-4">
              {section.links.map((link) => (
                <li key={link.href}>
                  <Button link={link} tone={tone} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </Section>
  );
}
