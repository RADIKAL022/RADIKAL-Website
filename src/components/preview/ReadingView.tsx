import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';

import { Markdown } from '@/components/ui/Markdown';
import { SmartLink } from '@/components/ui/SmartLink';
import type { ImageData, LinkData, Page, Section, Shop, Voice } from '@/types/content';

interface ReadingViewProps {
  page: Page;
  assets: Record<string, string>;
  shop: Shop;
  voice: Voice;
  /** Wraps each section (the preview makes it clickable to edit). */
  wrap: (node: ReactNode, section: Section, index: number) => ReactNode;
}

interface ReaderPrefs {
  size: number;
  theme: 'paper' | 'sepia' | 'night';
  pictures: boolean;
}

const DEFAULT_PREFS: ReaderPrefs = { size: 1, theme: 'paper', pictures: true };
const SIZES = [0.85, 1, 1.15, 1.3, 1.5];
const STORAGE_KEY = 'rk-reader';

const PicturesContext = createContext(false);
const ReaderDataContext = createContext<Pick<ReadingViewProps, 'shop' | 'voice' | 'assets'> | null>(
  null,
);

function loadPrefs(): ReaderPrefs {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    ) as Partial<ReaderPrefs> | null;
    return { ...DEFAULT_PREFS, ...saved };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** The heading a section is listed under in "Jump to", or a plain name for sections without one. */
function sectionName(section: Section, index: number): string {
  if ('heading' in section && typeof section.heading === 'string' && section.heading) {
    return section.heading;
  }
  if (section.type === 'document') return 'Document';
  return `Section ${index + 1}`;
}

/**
 * A text-first version of the page, like a browser reader view: comfortable column, adjustable
 * text size and background, optional pictures and a "Jump to" list. Clicking text opens its field
 * in the editor, as in the full preview.
 */
export function ReadingView({ page, assets, shop, voice, wrap }: ReadingViewProps) {
  const [prefs, setPrefs] = useState<ReaderPrefs>(loadPrefs);
  const [minutes, setMinutes] = useState(1);
  const [words, setWords] = useState(0);
  const articleRef = useRef<HTMLElement>(null);

  const update = (change: Partial<ReaderPrefs>) => {
    setPrefs((previous) => {
      const next = { ...previous, ...change };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage can be blocked; the choice then lasts until the preview reloads.
      }
      return next;
    });
  };

  useEffect(() => {
    const text = articleRef.current?.textContent ?? '';
    const count = text.split(/\s+/).filter(Boolean).length;
    setWords(count);
    setMinutes(Math.max(1, Math.round(count / 200)));
  }, [page, prefs.pictures]);

  const sizeIndex = Math.max(0, SIZES.indexOf(prefs.size));
  const jump = (index: number) => {
    articleRef.current
      ?.querySelector(`[data-preview-section="${String(index)}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <ReaderDataContext.Provider value={{ shop, voice, assets }}>
      <PicturesContext.Provider value={prefs.pictures}>
        <div className="reader" data-reader-theme={prefs.theme}>
          <div className="reader__bar" role="toolbar" aria-label="Reading options" data-preview-ui>
            <span className="reader__meta">
              {minutes} min read · {words} words
            </span>
            <span className="reader__group" role="group" aria-label="Text size">
              <button
                type="button"
                aria-label="Smaller text"
                disabled={sizeIndex === 0}
                onClick={() => {
                  update({ size: SIZES[Math.max(0, sizeIndex - 1)] ?? 1 });
                }}
              >
                A−
              </button>
              <button
                type="button"
                aria-label="Larger text"
                disabled={sizeIndex === SIZES.length - 1}
                onClick={() => {
                  update({ size: SIZES[Math.min(SIZES.length - 1, sizeIndex + 1)] ?? 1 });
                }}
              >
                A+
              </button>
            </span>
            <span className="reader__group" role="group" aria-label="Background">
              {(['paper', 'sepia', 'night'] as const).map((theme) => (
                <button
                  key={theme}
                  type="button"
                  aria-pressed={prefs.theme === theme}
                  onClick={() => {
                    update({ theme });
                  }}
                >
                  {theme === 'paper' ? 'Paper' : theme === 'sepia' ? 'Sepia' : 'Night'}
                </button>
              ))}
            </span>
            <button
              type="button"
              className="reader__toggle"
              aria-pressed={prefs.pictures}
              onClick={() => {
                update({ pictures: !prefs.pictures });
              }}
            >
              Pictures
            </button>
            <label className="reader__jump">
              <span>Jump to</span>
              <select
                value=""
                onChange={(event) => {
                  if (event.target.value !== '') jump(Number(event.target.value));
                }}
              >
                <option value="">Choose a section…</option>
                {page.sections.map((section, index) => (
                  <option key={`${section.type}-${index}`} value={index}>
                    {index + 1}. {sectionName(section, index)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <article
            ref={articleRef}
            aria-label={page.title}
            className="reader__article mx-auto max-w-prose space-y-10 rounded-card px-6 py-8 shadow-sm sm:px-10 sm:py-12"
            style={{ zoom: prefs.size }}
          >
            {page.sections.map((section, index) =>
              wrap(<ReaderSection section={section} level={index === 0 ? 1 : 2} />, section, index),
            )}
          </article>
        </div>
      </PicturesContext.Provider>
    </ReaderDataContext.Provider>
  );
}

function ReaderSection({ section, level }: { section: Section; level: 1 | 2 }) {
  const shop = useContext(ReaderDataContext)?.shop;
  switch (section.type) {
    case 'hero':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          {section.body ? <ReaderMarkdown source={section.body} /> : null}
          {section.image ? <ReaderImage image={section.image} /> : null}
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
                <ReaderImage image={image} />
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
          {section.image ? <ReaderImage image={section.image} caption={section.caption} /> : null}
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
                {item.image ? <ReaderImage image={item.image} /> : null}
              </li>
            ))}
          </ul>
          {section.button ? <ReaderLink link={section.button} /> : null}
        </ReaderSectionShell>
      );
    case 'callToAction':
      return (
        <ReaderSectionShell>
          {section.image ? <ReaderImage image={section.image} /> : null}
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
                <ReaderImage image={image} />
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
          {section.image ? <ReaderImage image={section.image} /> : null}
          {section.website ? <ReaderLink link={section.website} /> : null}
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {section.links.map((link) => (
              <li key={link.href}>
                <TextLink href={link.href}>{link.label}</TextLink>
              </li>
            ))}
          </ul>
          {section.posts.length > 0 ? (
            <ul className="space-y-6 border-t border-forest/15 pt-6">
              {section.posts.map((post, index) => (
                <li key={`${post.image.src}-${index}`} className="space-y-2">
                  {post.date ? <Eyebrow>{post.date}</Eyebrow> : null}
                  <ReaderImage image={post.image} caption={post.caption} />
                </li>
              ))}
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
          <ReaderImage image={section.video.poster} />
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
                {item.image ? <ReaderImage image={item.image} /> : null}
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
                <ReaderImage image={image} />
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
          {shop ? <ReaderImage image={shop.bagImage} /> : null}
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
              <ReaderImage image={row.image} />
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
                {member.image ? <ReaderImage image={member.image} /> : null}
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
              <ReaderImage image={item.image} />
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
          <CollectionList kind={section.kind} />
        </ReaderSectionShell>
      );
    case 'podcast':
      return (
        <ReaderSectionShell>
          <ReaderHeading level={level}>{section.heading}</ReaderHeading>
          <ReaderImage image={section.profile} />
          <h3 className="font-display text-h3">{section.name}</h3>
          <ReaderMarkdown source={section.body} />
          <ul className="space-y-1">
            {section.buttons.map((button) => (
              <li key={button.href}>
                <TextLink href={button.href}>{button.label}</TextLink>
              </li>
            ))}
          </ul>
          <ul className="space-y-6">
            {section.posts.map((post, index) => (
              <li key={`${post.image.src}-${index}`}>
                <ReaderImage image={post.image} caption={post.caption} />
              </li>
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

/** A picture's description, or the picture itself when "Pictures" is on. */
function ReaderImage({ image, caption = image.alt }: { image: ImageData; caption?: string }) {
  const pictures = useContext(PicturesContext);
  const local = useContext(ReaderDataContext)?.assets[image.src];
  if (!pictures) return <p className="text-sm text-moss italic">{image.alt}</p>;
  return (
    <figure className="space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={local?.startsWith('blob:') ? local : image.src}
        alt={image.alt}
        className="mx-auto max-h-[40rem] w-full rounded-card object-contain"
        loading="lazy"
      />
      <figcaption className="text-sm text-moss italic">{caption}</figcaption>
    </figure>
  );
}

/** What the interactive part of a page holds, as a plain list (products, stories, looks). */
function CollectionList({ kind }: { kind: string }) {
  const data = useContext(ReaderDataContext);
  if (!data) return null;
  const { shop, voice } = data;
  if (kind === 'catalog') {
    return (
      <ul className="space-y-1">
        {shop.products.map((product) => (
          <li key={product.id}>
            <ReaderImage image={product.image} />
            <strong>{product.name}</strong> · ${product.price}
            {product.short ? <span> — {product.short}</span> : null}
          </li>
        ))}
      </ul>
    );
  }
  if (kind === 'voice') {
    return (
      <ul className="space-y-3">
        {voice.articles.map((article) => (
          <li key={article.id}>
            <ReaderImage image={article.image} />
            <strong>{article.title}</strong>
            <span className="block text-sm text-moss">
              {article.date} · {article.read} min read
            </span>
            <span>{article.excerpt}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (kind === 'lookbooks') {
    return (
      <ul className="space-y-2">
        {shop.lookbooks.map((look) => (
          <li key={look.id}>
            <strong>{look.title}</strong>
            <ReaderImage image={look.photo} caption={look.text} />
            <ReaderImage image={look.photo2} />
          </li>
        ))}
      </ul>
    );
  }
  if (kind === 'bagInside') return <ReaderImage image={shop.bagImage} />;
  return (
    <p className="text-sm text-moss">
      This part of the page (cart, checkout or account) is interactive and shows on the live page.
    </p>
  );
}
