import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ContentImage } from '@/components/ui/ContentImage';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { Heading } from '@/components/ui/Heading';
import { Markdown } from '@/components/ui/Markdown';
import { Section } from '@/components/ui/Section';
import { TONES } from '@/lib/design/tones';
import type { Tone } from '@/types/content';

import type { SectionProps } from './types';

/**
 * Heading, copy and an optional button, with an optional photo beside (left/right),
 * above (top) or below (bottom) the text. Layouts: `overlap` puts the text in a cream panel over
 * the lower part of a wide photo; `aside` puts the heading in a narrow left column with a large
 * paragraph beside it.
 */
export function TextBlock({
  section,
  headingLevel,
  headingId,
  isFirst,
}: SectionProps<'textBlock'>) {
  const { image, imagePosition, tone } = section;
  const overlap = section.layout === 'overlap' && Boolean(image);
  const aside = section.layout === 'aside' && !overlap;
  const beside =
    !overlap && !aside && image && (imagePosition === 'left' || imagePosition === 'right');
  const centered = section.align === 'center' && !beside && !overlap && !aside;
  // The overlap panel is always cream, so its text uses cream-section colours.
  const textTone: Tone = overlap ? 'cream' : tone;
  const labelledBy = section.heading ? headingId : undefined;

  const displayLine = section.display ? (
    <Container className="pb-10">
      <p className="font-display text-statement leading-none tracking-[0.35em] text-current">
        {section.display}
      </p>
    </Container>
  ) : null;

  if (aside) {
    return (
      <Section tone={tone} anchor={section.anchor} labelledBy={labelledBy}>
        {displayLine}
        <Container className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-16">
          <div className="flex flex-col gap-6">
            {section.eyebrow ? (
              <Eyebrow className={TONES[tone].muted}>{section.eyebrow}</Eyebrow>
            ) : null}
            {section.heading ? (
              <Heading level={headingLevel} id={headingId}>
                {section.heading}
              </Heading>
            ) : null}
          </div>
          <div className="flex flex-col gap-6">
            {section.subheading ? <p className="text-lead">{section.subheading}</p> : null}
            {section.body ? (
              <Markdown source={section.body} tone={tone} className="max-w-none text-lead" />
            ) : null}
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
      </Section>
    );
  }

  const text = (
    <div className={`flex flex-col gap-6 ${centered ? 'items-center text-center' : ''}`}>
      {section.eyebrow ? (
        <Eyebrow className={TONES[textTone].muted}>{section.eyebrow}</Eyebrow>
      ) : null}
      {section.heading ? (
        <Heading level={headingLevel} id={headingId}>
          {section.heading}
        </Heading>
      ) : null}
      {section.subheading ? <p className="text-lead">{section.subheading}</p> : null}
      {section.body ? (
        <Markdown source={section.body} tone={textTone} className="max-w-prose" />
      ) : null}
      {section.button ? (
        <Button
          link={section.button}
          tone={textTone}
          context={section.heading}
          className={centered ? '' : 'self-start'}
        />
      ) : null}
    </div>
  );

  const media = image ? (
    <ContentImage
      image={image}
      priority={isFirst}
      fit={section.imageFit}
      sizes={
        overlap
          ? '(min-width: 1200px) 1200px, 100vw'
          : beside
            ? '(min-width: 768px) 50vw, 100vw'
            : '(min-width: 1200px) 1200px, 100vw'
      }
      frame={
        overlap
          ? 'aspect-[4/3] md:aspect-[21/8]'
          : beside
            ? 'aspect-[4/5] md:aspect-auto md:h-full md:min-h-[28rem]'
            : 'aspect-[16/9]'
      }
      className="rounded-card"
    />
  ) : null;

  if (overlap) {
    // The panel starts over the lower edge of the photo and runs on below it, as in the prototype.
    return (
      <Section tone={tone} anchor={section.anchor} labelledBy={labelledBy}>
        {displayLine}
        <Container>
          {media}
          <div className="relative z-10 mx-4 -mt-16 rounded-card bg-cream p-8 text-forest md:mx-0 md:-mt-[12%] md:ml-[3%] md:w-[71%] md:p-12">
            {text}
          </div>
        </Container>
      </Section>
    );
  }

  return (
    <Section tone={tone} anchor={section.anchor} labelledBy={labelledBy}>
      {displayLine}
      <Container
        className={
          beside
            ? 'grid items-center gap-10 md:grid-cols-2 md:gap-16'
            : `flex flex-col gap-10 ${centered ? 'items-center' : ''}`
        }
      >
        {imagePosition === 'left' || imagePosition === 'top' ? (
          <>
            {media}
            {text}
          </>
        ) : (
          <>
            {text}
            {media}
          </>
        )}
      </Container>
    </Section>
  );
}
