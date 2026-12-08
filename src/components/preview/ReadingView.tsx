import type { ReactNode } from 'react';

import { Markdown } from '@/components/ui/Markdown';
import { SmartLink } from '@/components/ui/SmartLink';
import type { LinkData, Page, Section } from '@/types/content';

interface ReadingViewProps {
  page: Page;
}

/** A text-first version of the page, like a browser reader view. */
export function ReadingView({ page }: ReadingViewProps) {
  return (
    <div className="min-h-full bg-cream px-5 py-6 sm:px-8 sm:py-8">
      <article
        aria-label={page.title}
        className="mx-auto max-w-prose space-y-10 rounded-card bg-white px-6 py-8 text-forest shadow-sm sm:px-10 sm:py-12"
      >
        {page.sections.map((section, index) => (
          <ReaderSection
            key={`${section.type}-${index}`}
            section={section}
            level={index === 0 ? 1 : 2}
          />
        ))}
      </article>
    </div>
  );
}

function ReaderSection({ section, level }: { section: Section; level: 1 | 2 }) {
  switch (section.type) {
    case 'hero':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          {section.image ? <ImageDescription text={section.image.alt} /> : null}
          {section.button ? <ReaderLink link={section.button} /> : null}
        </ReaderSectionShell>
      );
    case 'productionStory':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.lead ? <p className="font-display text-lead">{section.lead}</p> : null}
          <ReaderMarkdown source={section.body} />
          <ul className="space-y-3">
            {section.images.map((image) => (
              <li key={image.src}>
                <ImageDescription text={image.alt} />
              </li>
            ))}
          </ul>
          {section.button ? <ReaderLink link={section.button} /> : null}
        </ReaderSectionShell>
      );
    case 'textBlock':
      return (
        <ReaderSectionShell>
          {section.eyebrow ? <Eyebrow>{section.eyebrow}</Eyebrow> : null}
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          {section.subheading ? (
            <p className="font-display text-lead">{section.subheading}</p>
          ) : null}
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          {section.image ? <ImageDescription text={section.image.alt} /> : null}
          {section.button ? <ReaderLink link={section.button} /> : null}
        </ReaderSectionShell>
      );
    case 'featureGrid':
      return (
        <ReaderSectionShell>
          {section.eyebrow ? <Eyebrow>{section.eyebrow}</Eyebrow> : null}
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          {section.intro ? <ReaderMarkdown source={section.intro} /> : null}
          <ul className="space-y-8">
            {section.items.map((item, index) => (
              <li key={`${item.title}-${index}`} className="space-y-3">
                {item.label ? <Eyebrow>{item.label}</Eyebrow> : null}
                <h3 className="font-display text-h3">
                  {item.href ? <TextLink href={item.href}>{item.title}</TextLink> : item.title}
                </h3>
                {item.subtitle ? (
                  <p className="text-sm font-semibold uppercase">{item.subtitle}</p>
                ) : null}
                {item.body ? <ReaderMarkdown source={item.body} headingBase={4} /> : null}
                {item.image ? <ImageDescription text={item.image.alt} /> : null}
              </li>
            ))}
          </ul>
          {section.button ? <ReaderLink link={section.button} /> : null}
        </ReaderSectionShell>
      );
    case 'callToAction':
      return (
        <ReaderSectionShell>
          {section.image ? <ImageDescription text={section.image.alt} /> : null}
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          <ReaderLink link={section.button} />
        </ReaderSectionShell>
      );
    case 'donation':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          {section.frequencyLabel && section.frequencies.length > 0 ? (
            <p>
              {section.frequencyLabel}: {section.frequencies.join(' · ')}
            </p>
          ) : null}
          {section.amountLabel ? <Eyebrow>{section.amountLabel}</Eyebrow> : null}
          <ul className="space-y-4">
            {section.tiers.map((tier) => (
              <li key={`${tier.amount}-${tier.description}`}>
                <h3 className="font-display text-h3">{tier.amount}</h3>
                <p>{tier.description}</p>
              </li>
            ))}
          </ul>
          <ReaderLink link={section.button} />
        </ReaderSectionShell>
      );
    case 'gallery':
      return (
        <ReaderSectionShell>
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          <ul className="space-y-3">
            {section.images.map((image) => (
              <li key={image.src}>
                <ImageDescription text={image.alt} />
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'faq':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.intro ? <ReaderMarkdown source={section.intro} /> : null}
          {section.subheading ? <Eyebrow>{section.subheading}</Eyebrow> : null}
          <div className="space-y-7">
            {section.items.map((item) => (
              <section key={item.question} className="space-y-3">
                <h3 className="font-display text-h3">{item.question}</h3>
                <ReaderMarkdown source={item.answer} headingBase={4} />
              </section>
            ))}
          </div>
        </ReaderSectionShell>
      );
    case 'socialProfile':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.name ? <h3 className="font-display text-h3">{section.name}</h3> : null}
          {section.description ? (
            <p className="whitespace-pre-line">{section.description}</p>
          ) : null}
          {section.image ? <ImageDescription text={section.image.alt} /> : null}
          {section.website ? <ReaderLink link={section.website} /> : null}
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {section.links.map((link) => (
              <li key={link.href}>
                <TextLink href={link.href}>{link.label}</TextLink>
              </li>
            ))}
          </ul>
          {section.posts.some((post) => Boolean(post.caption ?? post.date)) ? (
            <ul className="space-y-6 border-t border-forest/15 pt-6">
              {section.posts.map((post, index) =>
                post.caption || post.date ? (
                  <li key={`${post.image.src}-${index}`} className="space-y-2">
                    {post.date ? <Eyebrow>{post.date}</Eyebrow> : null}
                    {post.caption ? <p className="whitespace-pre-line">{post.caption}</p> : null}
                  </li>
                ) : null,
              )}
            </ul>
          ) : null}
        </ReaderSectionShell>
      );
    case 'video':
      return (
        <ReaderSectionShell>
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          <p>{section.video.label}</p>
          <ImageDescription text={section.video.poster.alt} />
        </ReaderSectionShell>
      );
  }
}

function ReaderSectionShell({ children }: { children: ReactNode }) {
  return (
    <section className="space-y-5 border-b border-forest/15 pb-8 last:border-0">{children}</section>
  );
}

function ReaderHeading({ children, level }: { children: ReactNode; level: 1 | 2 }) {
  const Tag = level === 1 ? 'h1' : 'h2';
  const size = level === 1 ? 'text-h1' : 'text-h2';
  return <Tag className={`font-display ${size} font-normal`}>{children}</Tag>;
}

function ReaderMarkdown({ source, headingBase = 3 }: { source: string; headingBase?: 3 | 4 }) {
  return <Markdown source={source} tone="cream" headingBase={headingBase} />;
}

function ReaderLink({ link }: { link: LinkData }) {
  return (
    <p>
      <TextLink href={link.href}>{link.label}</TextLink>
    </p>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <SmartLink
      href={href}
      className="font-semibold break-all text-moss underline decoration-1 underline-offset-4"
    >
      {children}
    </SmartLink>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-eyebrow font-semibold tracking-wide text-moss uppercase">{children}</p>;
}

function ImageDescription({ text }: { text: string }) {
  return <p className="text-sm text-moss italic">{text}</p>;
}
