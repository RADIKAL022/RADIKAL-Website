import Image from 'next/image';
import Link from 'next/link';

import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { ContentImage } from '@/components/ui/ContentImage';
import { Heading } from '@/components/ui/Heading';
import { Markdown } from '@/components/ui/Markdown';
import { Section } from '@/components/ui/Section';

import type { SectionProps } from './types';

/** Opening band: large heading beside an introduction, optionally followed by a wide photo. */
export function Hero({ section, headingLevel, headingId, isFirst, context }: SectionProps<'hero'>) {
  if (section.presentation === 'cover' || section.presentation === 'compact') {
    const compact = section.presentation === 'compact';
    return (
      <section
        id={section.anchor}
        aria-labelledby={headingId}
        className={`hero-cover relative isolate flex items-center overflow-hidden bg-forest text-cream ${compact ? 'min-h-[min(60vh,560px)]' : 'min-h-[min(86vh,820px)]'}`}
      >
        {section.image ? (
          <div className="absolute inset-0 z-0" role="img" aria-label={section.image.alt}>
            <ContentImage
              image={{ src: section.image.src, alt: '' }}
              sizes="100vw"
              frame="h-full w-full"
              priority={isFirst}
            />
          </div>
        ) : null}
        <div aria-hidden="true" className="hero-cover__shade absolute inset-0 z-0" />
        <Container
          className={`relative z-10 w-full ${compact ? 'py-16 sm:py-20 lg:py-24' : 'py-24 sm:py-32 lg:py-40'}`}
        >
          <div className="max-w-5xl">
            {compact && isFirst ? (
              <nav aria-label={context.site.ui.breadcrumbLabel} className="mb-6 text-sm text-cream">
                <ol className="flex flex-wrap items-center gap-2">
                  <li>
                    <Link href="/" className="underline-offset-4 hover:underline">
                      {context.site.ui.breadcrumbHome}
                    </Link>
                  </li>
                  <li aria-hidden="true" className="opacity-70">
                    /
                  </li>
                  <li aria-current="page" className="opacity-90">
                    {context.pageTitle}
                  </li>
                </ol>
              </nav>
            ) : null}
            {section.showLogo ? (
              <Image
                src={context.site.logo.src}
                alt={context.site.logo.alt}
                width={216}
                height={180}
                className="mb-8 h-32 w-auto object-contain brightness-0 invert sm:h-40"
              />
            ) : null}
            <Heading
              level={headingLevel}
              size="h1"
              id={headingId}
              className="max-w-[16ch] text-cream"
            >
              {section.heading}
            </Heading>
            {section.body ? (
              <div className="mt-6 max-w-[40ch] text-cream">
                <Markdown source={section.body} tone="forest" />
              </div>
            ) : null}
            {section.button ? (
              <Button
                link={section.button}
                tone="sage"
                context={section.heading}
                className="hero-cover__cta mt-5"
              />
            ) : null}
          </div>
        </Container>
      </section>
    );
  }

  return (
    <Section tone={section.tone} anchor={section.anchor} labelledBy={headingId} spacing="none">
      <Container className="grid gap-8 py-16 sm:py-24 md:grid-cols-2 md:items-center md:gap-16">
        <Heading level={headingLevel} size="h1" id={headingId}>
          {section.heading}
        </Heading>
        {section.body ? (
          <div className="max-w-md md:border-b md:border-current md:pb-8">
            <Markdown source={section.body} tone={section.tone} />
          </div>
        ) : null}
      </Container>
      {section.image ? (
        <ContentImage
          image={section.image}
          sizes="100vw"
          frame="aspect-[4/3] sm:aspect-[16/9] lg:aspect-[21/9]"
          priority={isFirst}
        />
      ) : null}
    </Section>
  );
}
