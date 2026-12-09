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
          {section.closing ? <p className="font-semibold">{section.closing}</p> : null}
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
          {section.lead ? <ReaderMarkdown source={section.lead} /> : null}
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
                {item.group ? <Eyebrow>{item.group}</Eyebrow> : null}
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
    case 'timeline':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <ul className="space-y-6">
            {section.items.map((item) => (
              <li key={item.year} className="space-y-2">
                <h3 className="font-display text-h3">{item.year}</h3>
                <ReaderMarkdown source={item.body} headingBase={4} />
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'valueList':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.lead ? <ReaderMarkdown source={section.lead} /> : null}
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          {section.subheading ? <Eyebrow>{section.subheading}</Eyebrow> : null}
          <ul className="space-y-5">
            {section.items.map((item) => (
              <li key={`${item.letter}-${item.title ?? ''}`} className="space-y-2">
                <h3 className="font-display text-h3">
                  {item.letter}
                  {item.title ? ` ${item.title}` : ''}
                  {item.subtitle ? ` ${item.subtitle}` : ''}
                </h3>
                <ReaderMarkdown source={item.body} headingBase={4} />
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'slider':
      return (
        <ReaderSectionShell>
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          <ul className="space-y-6">
            {section.items.map((item, index) => (
              <li key={`${item.title ?? item.quote ?? ''}-${index}`} className="space-y-2">
                {item.title ? <h3 className="font-display text-h3">{item.title}</h3> : null}
                {item.quote ? (
                  <blockquote className="font-display text-lead">{item.quote}</blockquote>
                ) : null}
                {item.name ? (
                  <p className="font-semibold">
                    {item.name}
                    {item.detail ? `, ${item.detail}` : ''}
                  </p>
                ) : null}
                {item.text ? <ReaderMarkdown source={item.text} headingBase={4} /> : null}
                {item.bullets.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-5">
                    {item.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                ) : null}
                {item.image ? <ImageDescription text={item.image.alt} /> : null}
                {item.button ? <ReaderLink link={item.button} /> : null}
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'steps':
      return (
        <ReaderSectionShell>
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          <ol className="list-decimal space-y-4 pl-5">
            {section.items.map((item, index) => (
              <li key={`${item.title ?? ''}-${index}`} className="space-y-1">
                {item.title ? <h3 className="font-display text-h3">{item.title}</h3> : null}
                <ReaderMarkdown source={item.text} headingBase={4} />
              </li>
            ))}
          </ol>
        </ReaderSectionShell>
      );
    case 'storyList':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.stories.map((story) => (
            <section key={story.title} className="space-y-2">
              <h3 className="font-display text-h3">{story.title}</h3>
              <ReaderMarkdown source={story.body} headingBase={4} />
            </section>
          ))}
          {section.stats.length > 0 ? (
            <ul className="space-y-1">
              {section.stats.map((stat) => (
                <li key={stat.label}>
                  <strong>{stat.value}</strong> {stat.label}
                </li>
              ))}
            </ul>
          ) : null}
          {section.closing ? <ReaderMarkdown source={section.closing} /> : null}
        </ReaderSectionShell>
      );
    case 'roles':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <ul className="space-y-5">
            {section.items.map((item) => (
              <li key={item.title} className="space-y-1">
                <h3 className="font-display text-h3">
                  {item.title}
                  {item.note ? ` ${item.note}` : ''}
                </h3>
                {item.tags.length > 0 ? <p>{item.tags.join(' · ')}</p> : null}
                {item.body ? <p>{item.body}</p> : null}
                {item.meta ? <p className="text-sm text-moss">{item.meta}</p> : null}
                {item.button ? <ReaderLink link={item.button} /> : null}
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'sdgGrid':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          <ul className="space-y-1">
            {section.goals.map((goal) => (
              <li key={goal.number}>
                Goal {goal.number}: {goal.name}
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'columnLists':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.groups.map((group) => (
            <section key={group.title} className="space-y-2">
              <h3 className="font-display text-h3">{group.title}</h3>
              <ul className="list-disc space-y-1 pl-5">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </ReaderSectionShell>
      );
    case 'photoGrid':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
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
    case 'subscription':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.note ? <p>{section.note}</p> : null}
          <p className="text-sm text-moss">The subscription plans are chosen on the page itself.</p>
        </ReaderSectionShell>
      );
    case 'linkList':
      return (
        <ReaderSectionShell>
          <Eyebrow>{section.label}</Eyebrow>
          <ul className="space-y-2">
            {section.items.map((link) => (
              <li key={link.href}>
                <TextLink href={link.href}>{link.label}</TextLink>
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'familyBar':
      return (
        <ReaderSectionShell>
          <Eyebrow>{section.title}</Eyebrow>
          <p>{section.items.join(' · ')}</p>
        </ReaderSectionShell>
      );
    case 'missionRows':
      return (
        <ReaderSectionShell>
          {section.display ? <Eyebrow>{section.display}</Eyebrow> : null}
          {section.rows.map((row) => (
            <section key={row.heading} className="space-y-2">
              <ReaderHeading level={2}>{row.heading}</ReaderHeading>
              {row.body ? <ReaderMarkdown source={row.body} /> : null}
              {row.principles.length > 0 ? (
                <ul className="space-y-1">
                  {row.principles.map((item) => (
                    <li key={item.letter + item.word}>
                      <strong>
                        {item.letter} {item.word}:
                      </strong>{' '}
                      {item.text}
                    </li>
                  ))}
                </ul>
              ) : null}
              <ImageDescription text={row.image.alt} />
            </section>
          ))}
        </ReaderSectionShell>
      );
    case 'team':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <ul className="space-y-5">
            {section.members.map((member) => (
              <li key={member.name} className="space-y-1">
                <h3 className="font-display text-h3">{member.name}</h3>
                <p className="text-sm font-semibold uppercase">{member.role}</p>
                {member.bio ? <ReaderMarkdown source={member.bio} headingBase={4} /> : null}
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'splitRows':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.items.map((item) => (
            <section key={item.title} className="space-y-2">
              <h3 className="font-display text-h3">{item.title}</h3>
              <ReaderMarkdown source={item.body} headingBase={4} />
              <ImageDescription text={item.image.alt} />
              {item.button ? <ReaderLink link={item.button} /> : null}
            </section>
          ))}
        </ReaderSectionShell>
      );
    case 'contactForm':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <p>{section.topics.map((topic) => topic.label).join(' · ')}</p>
          <h3 className="font-display text-h3">{section.cardHeading}</h3>
          <ul className="space-y-2">
            {section.details.map((detail) => (
              <li key={detail.label}>
                <strong>{detail.label}</strong>
                {detail.body ? <ReaderMarkdown source={detail.body} headingBase={4} /> : null}
                {detail.note ? <p className="text-sm text-moss">{detail.note}</p> : null}
              </li>
            ))}
          </ul>
        </ReaderSectionShell>
      );
    case 'document':
      return (
        <ReaderSectionShell>
          {section.intro ? <p className="font-display text-lead">{section.intro}</p> : null}
          {section.asideBody ? <ReaderMarkdown source={section.asideBody} /> : null}
          {section.sections.map((part) => (
            <section key={part.heading} className="space-y-2">
              <ReaderHeading level={2}>{part.heading}</ReaderHeading>
              {part.body ? <ReaderMarkdown source={part.body} /> : null}
            </section>
          ))}
        </ReaderSectionShell>
      );
    case 'collection':
      return (
        <ReaderSectionShell>
          {section.heading ? <ReaderHeading level={level}>{section.heading}</ReaderHeading> : null}
          {section.intro ? <ReaderMarkdown source={section.intro} /> : null}
          <p className="text-sm text-moss">
            This part of the page (products, stories or account) is interactive and shows on the
            live page.
          </p>
        </ReaderSectionShell>
      );
    case 'podcast':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <h3 className="font-display text-h3">{section.name}</h3>
          <ReaderMarkdown source={section.body} />
          <ul className="space-y-1">
            {section.buttons.map((button) => (
              <li key={button.href}>
                <TextLink href={button.href}>{button.label}</TextLink>
              </li>
            ))}
          </ul>
          <ul className="space-y-2">
            {section.posts.map((post) => (
              <li key={post.caption}>{post.caption}</li>
            ))}
          </ul>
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
