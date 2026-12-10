import { z } from 'zod';

/**
 * Content schemas: the single source of truth for every editable piece of the site.
 * TypeScript types are inferred from these (see `src/types/content.ts`), the build fails
 * with a readable message when a JSON file does not match.
 */

export const trimmed = (max: number) =>
  z.string().trim().min(1, 'must not be empty').max(max, `must be at most ${max} characters`);

/** True for values the CMS writes when an optional field is left blank. */
export function isBlank(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (typeof value === 'object' && !Array.isArray(value)) {
    return Object.values(value).every((inner) => isBlank(inner));
  }
  return false;
}

/**
 * An optional field. A cleared field written as "" or as an object of empty strings is treated
 * as "not set" instead of failing validation.
 */
export function opt<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => (isBlank(value) ? undefined : value), schema.optional());
}

/** A link target: an internal path, an http(s) URL, or a mailto:/tel: link. */
export const hrefSchema = z
  .string()
  .trim()
  .regex(
    /^(\/(?!\/)[^\s]*|https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\-\s()]+|#[\w-]+)$/,
    'must start with "/", "https://", "http://", "mailto:", "tel:" or "#"',
  );

/** An image stored in `public/images`, with mandatory alternative text. */
export const imageSchema = z.object({
  src: z
    .string()
    .regex(/^\/images\/[\w\-./]+\.(?:jpe?g|png|webp|avif|gif|svg)$/i, 'must be a file in /images/'),
  alt: trimmed(250),
});

export const linkSchema = z.object({
  label: trimmed(80),
  href: hrefSchema,
});

/** Background colour scheme of a section; maps to design tokens in `globals.css`. */
export const toneSchema = z.enum(['cream', 'sage', 'mint', 'tan', 'moss', 'forest']);

/**
 * A dropdown with a default value. Decap can send "" while the form field was never touched (the
 * select shows empty until saved), which would fail an enum and reject the whole page — so an
 * empty value falls back to the default, exactly like leaving the dropdown alone would.
 */
export const chosen = <T extends string>(values: readonly [T, ...T[]], fallback: T) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? fallback : value),
    z.enum(values).default(fallback),
  );

/** Lightweight Markdown (paragraphs, bullet lists, links, bold, italic). */
export const markdown = (max: number) =>
  z.string().trim().min(1, 'must not be empty').max(max, `must be at most ${max} characters`);

const sectionBase = {
  /** Optional anchor id so other pages can link to `/page#anchor`. */
  anchor: opt(z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, numbers and dashes')),
  tone: chosen(['cream', 'sage', 'mint', 'tan', 'moss', 'forest'], 'cream'),
};

export const crumbSchema = z.object({
  label: trimmed(60),
  href: opt(hrefSchema),
});

export const heroSectionSchema = z.object({
  type: z.literal('hero'),
  ...sectionBase,
  heading: trimmed(120),
  body: opt(markdown(1500)),
  image: opt(imageSchema),
  presentation: chosen(['standard', 'cover', 'compact'], 'standard'),
  /** Shows the RADIKAL logo (light version) above the heading of a full cover hero. */
  showLogo: z.boolean().default(false),
  /** Breadcrumb levels between "Home" and the page name (e.g. "Customer Care"). */
  crumbs: z.array(crumbSchema).max(3).default([]),
  button: opt(linkSchema),
});

export const productionStorySectionSchema = z.object({
  type: z.literal('productionStory'),
  ...sectionBase,
  heading: trimmed(160),
  lead: opt(trimmed(500)),
  body: markdown(8000),
  /** Last line, set apart in the accent colour. */
  closing: opt(trimmed(200)),
  images: z.array(imageSchema).min(3).max(6),
  button: opt(linkSchema),
});

export const textBlockSectionSchema = z.object({
  type: z.literal('textBlock'),
  ...sectionBase,
  /** Large spaced letters or a word shown above the block (for example the MAPOU letters). */
  display: opt(trimmed(60)),
  eyebrow: opt(trimmed(120)),
  heading: opt(trimmed(160)),
  subheading: opt(trimmed(200)),
  /** Larger introductory sentence under the heading. */
  lead: opt(markdown(1500)),
  body: opt(markdown(8000)),
  /** Shows the text in the muted "pending" style (copy still to be supplied by RADIKAL). */
  pending: z.boolean().default(false),
  image: opt(imageSchema),
  imagePosition: chosen(['left', 'right', 'top', 'bottom'], 'right'),
  /**
   * `overlap` puts a cream text panel over the lower part of a wide photo. `aside` sets the
   * heading in a narrow left column with the text beside it in a larger size (no photo).
   * `banner` is one wide photo across the whole page width, with no text. `intro` is a large
   * heading with short paragraphs beside it (the opening of the old home page).
   */
  layout: chosen(
    ['prose', 'plain', 'list', 'split', 'overlap', 'identity', 'note', 'aside', 'banner', 'intro'],
    'prose',
  ),
  /** `contain` shows the whole image (for diagrams and logos); `cover` crops to fill. */
  imageFit: chosen(['cover', 'contain'], 'cover'),
  align: chosen(['left', 'center'], 'left'),
  button: opt(linkSchema),
  /** How the button looks: `auto` follows the layout (outlined, filled or an arrow link). */
  buttonStyle: chosen(['auto', 'solid', 'ghost', 'arrow'], 'auto'),
  /** Text shown in a small notice when the button is clicked (for links that are still pending). */
  buttonNote: opt(trimmed(300)),
  /** Caption under the photo. */
  caption: opt(trimmed(160)),
  /** Shows the bag photo (from Shop & plans) over the corner of the photo. */
  showBag: z.boolean().default(false),
});

export const featureItemSchema = z.object({
  label: opt(trimmed(40)),
  title: trimmed(160),
  subtitle: opt(trimmed(160)),
  body: opt(markdown(3000)),
  image: opt(imageSchema),
  /** Optional page the item title links to. */
  href: opt(hrefSchema),
});

export const featureGridSectionSchema = z.object({
  type: z.literal('featureGrid'),
  ...sectionBase,
  eyebrow: opt(trimmed(120)),
  heading: opt(trimmed(160)),
  intro: opt(markdown(3000)),
  layout: chosen(['grid', 'stacked', 'timeline'], 'grid'),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
  items: z.array(featureItemSchema).min(1).max(24),
  button: opt(linkSchema),
});

export const callToActionSectionSchema = z.object({
  type: z.literal('callToAction'),
  ...sectionBase,
  heading: trimmed(120),
  body: opt(markdown(800)),
  button: linkSchema,
  style: chosen(['banner', 'statement'], 'banner'),
  /** Optional photo shown above the heading. */
  image: opt(imageSchema),
});

export const donationTierSchema = z.object({
  amount: trimmed(20),
  description: trimmed(400),
});

export const donationSectionSchema = z.object({
  type: z.literal('donation'),
  ...sectionBase,
  heading: trimmed(120),
  body: opt(markdown(800)),
  frequencyLabel: opt(trimmed(40)),
  frequencies: z.array(trimmed(40)).max(4).default([]),
  amountLabel: opt(trimmed(40)),
  tiers: z.array(donationTierSchema).min(1).max(12),
  button: linkSchema,
  showShareLinks: z.boolean().default(true),
  /** Small picture under the introduction (the yellow bird). */
  image: opt(imageSchema),
  /** Small print under the form. */
  note: opt(trimmed(500)),
});

export const gallerySectionSchema = z.object({
  type: z.literal('gallery'),
  ...sectionBase,
  heading: opt(trimmed(160)),
  images: z.array(imageSchema).min(1).max(40),
});

export const faqSectionSchema = z.object({
  type: z.literal('faq'),
  ...sectionBase,
  heading: trimmed(120),
  intro: opt(markdown(1500)),
  subheading: opt(trimmed(120)),
  items: z
    .array(
      z.object({
        question: trimmed(300),
        answer: markdown(4000),
        /** Question group heading (e.g. "General"); questions with the same group sit together. */
        group: opt(trimmed(80)),
        /** Answer still to be supplied: shown in the muted "pending" style. */
        pending: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(80),
  /** Line under the list, e.g. "Still curious?" with a link. */
  closingText: opt(trimmed(120)),
  closingLink: opt(linkSchema),
});

/** One post shown in a social feed (a copy of an Instagram post, without tracking). */
export const socialPostSchema = z.object({
  image: imageSchema,
  /** Post text, shown on hover and in the full-size view. Line breaks are kept. */
  caption: opt(trimmed(2200)),
  /** Shown as written, e.g. "March 5, 2020". */
  date: opt(trimmed(40)),
  /** Takes two columns and two rows of the grid. */
  large: z.boolean().default(false),
  /** The original post (e.g. on Instagram), opened from the full-size view. */
  href: opt(hrefSchema),
});

export const socialProfileSectionSchema = z.object({
  type: z.literal('socialProfile'),
  ...sectionBase,
  heading: trimmed(120),
  name: opt(trimmed(120)),
  description: opt(trimmed(600)),
  image: opt(imageSchema),
  /** Website shown under the description as a plain link (the bio link on Instagram). */
  website: opt(linkSchema),
  links: z.array(linkSchema).min(1).max(6),
  posts: z.array(socialPostSchema).max(60).default([]),
  /** Posts shown before "Load more"; blank shows them all. */
  visiblePosts: opt(z.number().int().min(1).max(60)),
  loadMoreLabel: opt(trimmed(40)),
});

export const videoSectionSchema = z.object({
  type: z.literal('video'),
  ...sectionBase,
  heading: opt(trimmed(160)),
  body: opt(markdown(1500)),
  video: z.object({
    // New uploads land in /images (the CMS media folder); /videos holds the original file.
    src: z
      .string()
      .regex(
        /^\/(?:videos|images)\/[\w\-./]+\.(?:mp4|webm)$/i,
        'must be an .mp4 or .webm file in /videos/ or /images/',
      ),
    poster: imageSchema,
    /** Accessible name of the video, read by screen readers (like alt text). */
    label: trimmed(250),
    /** Optional WebVTT captions file (needed if the video has speech). */
    captions: opt(
      z
        .string()
        .regex(
          /^\/(?:videos|images)\/[\w\-./]+\.vtt$/i,
          'must be a .vtt file in /videos/ or /images/',
        ),
    ),
  }),
});

/* ------------------------------------------------------------------------------------------
 * Blocks of the RADIKAL prototype. Each one is a small, editable section type.
 * ---------------------------------------------------------------------------------------- */

/** History timeline: a year (or event) on the left, the story on the right. */
export const timelineSectionSchema = z.object({
  type: z.literal('timeline'),
  ...sectionBase,
  heading: trimmed(120),
  items: z
    .array(z.object({ year: trimmed(80), body: markdown(4000) }))
    .min(1)
    .max(20),
});

/** Letter list: the values (letter, title, description) or the MAPOU statements (letter, text). */
export const valueListSectionSchema = z.object({
  type: z.literal('valueList'),
  ...sectionBase,
  heading: trimmed(120),
  lead: opt(markdown(1500)),
  body: opt(markdown(3000)),
  subheading: opt(trimmed(120)),
  style: chosen(['values', 'statements'], 'values'),
  items: z
    .array(
      z.object({
        letter: trimmed(3),
        title: opt(trimmed(160)),
        subtitle: opt(trimmed(160)),
        body: markdown(1500),
      }),
    )
    .min(1)
    .max(12),
});

export const sliderItemSchema = z.object({
  title: opt(trimmed(160)),
  text: opt(markdown(2000)),
  /** A testimonial: the quote, who said it and where from. */
  quote: opt(trimmed(600)),
  name: opt(trimmed(120)),
  detail: opt(trimmed(120)),
  image: opt(imageSchema),
  bullets: z.array(trimmed(160)).max(10).default([]),
  button: opt(linkSchema),
});

/** Automatic carousel: testimonials, impact pillars (round photos) or initiatives. */
export const sliderSectionSchema = z.object({
  type: z.literal('slider'),
  ...sectionBase,
  heading: opt(trimmed(160)),
  variant: chosen(['quotes', 'pillars', 'initiatives'], 'quotes'),
  /** Milliseconds between slides. */
  autoplay: opt(z.number().int().min(2000).max(20000)),
  /** Accessible name of the carousel. */
  label: opt(trimmed(80)),
  items: z.array(sliderItemSchema).min(1).max(24),
});

export const stepItemSchema = z.object({
  title: opt(trimmed(160)),
  text: markdown(1500),
});

/** Numbered or titled steps: how it works, goals, business model, or a large statement list. */
export const stepsSectionSchema = z.object({
  type: z.literal('steps'),
  ...sectionBase,
  heading: opt(trimmed(160)),
  variant: chosen(['journey', 'model', 'goals', 'litany'], 'journey'),
  items: z.array(stepItemSchema).min(1).max(20),
});

/** Impact stories, followed by key figures and a closing paragraph. */
export const storyListSectionSchema = z.object({
  type: z.literal('storyList'),
  ...sectionBase,
  heading: trimmed(120),
  stories: z
    .array(z.object({ title: trimmed(200), body: markdown(5000) }))
    .min(1)
    .max(12),
  stats: z
    .array(z.object({ value: trimmed(20), label: trimmed(200) }))
    .max(6)
    .default([]),
  closing: opt(markdown(2000)),
});

/** List of rows: open roles, ways to support, reports. */
export const rolesSectionSchema = z.object({
  type: z.literal('roles'),
  ...sectionBase,
  heading: trimmed(120),
  items: z
    .array(
      z.object({
        title: trimmed(160),
        /** Light text after the title, e.g. "(Volunteer Consultancies)". */
        note: opt(trimmed(120)),
        tags: z.array(trimmed(80)).max(8).default([]),
        body: opt(trimmed(500)),
        /** Description or link still to be supplied: shown in the muted "pending" style. */
        pending: z.boolean().default(false),
        meta: opt(trimmed(120)),
        button: opt(linkSchema),
      }),
    )
    .min(1)
    .max(20),
});

/** Sustainable Development Goal tiles (official icons are in /images/sdg). */
export const sdgGridSectionSchema = z.object({
  type: z.literal('sdgGrid'),
  ...sectionBase,
  heading: trimmed(160),
  body: opt(markdown(1500)),
  goals: z
    .array(
      z.object({
        number: z.number().int().min(1).max(17),
        name: trimmed(80),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'a colour like #E5243B'),
      }),
    )
    .min(1)
    .max(17),
});

/** Titled columns, each with a short list (the fair trade approach). */
export const columnListsSectionSchema = z.object({
  type: z.literal('columnLists'),
  ...sectionBase,
  heading: trimmed(120),
  groups: z
    .array(z.object({ title: trimmed(120), items: z.array(trimmed(160)).min(1).max(10) }))
    .min(1)
    .max(4),
});

/** A tidy grid of photos with a button below (the Instagram teaser). */
export const photoGridSectionSchema = z.object({
  type: z.literal('photoGrid'),
  ...sectionBase,
  heading: trimmed(160),
  images: z.array(imageSchema).min(1).max(12),
  button: opt(linkSchema),
  /** Shown in a small notice when a photo or the button is clicked while the link is pending. */
  pendingNote: opt(trimmed(300)),
});

/** "Pick a Subscription": bag type switch and plan cards. Plans and prices live in Shop data. */
export const subscriptionSectionSchema = z.object({
  type: z.literal('subscription'),
  ...sectionBase,
  heading: trimmed(120),
  /** Sentence added to the pricing note under the cards. */
  note: opt(trimmed(300)),
});

/** A row of large links (Invest, Volunteer, Learn More). */
export const linkListSectionSchema = z.object({
  type: z.literal('linkList'),
  ...sectionBase,
  /** Name of the group, read by screen readers. */
  label: trimmed(60),
  items: z.array(linkSchema).min(1).max(6),
});

/** Dark strip naming the family of brands. */
export const familyBarSectionSchema = z.object({
  type: z.literal('familyBar'),
  ...sectionBase,
  title: trimmed(80),
  items: z.array(trimmed(60)).min(1).max(12),
});

/** Large photo with a text panel over it; the second row is mirrored. Optional MAPOU principles. */
export const missionRowsSectionSchema = z.object({
  type: z.literal('missionRows'),
  ...sectionBase,
  /** Large spaced letters above the first row (e.g. MAPOU). */
  display: opt(trimmed(20)),
  rows: z
    .array(
      z.object({
        heading: trimmed(200),
        body: opt(markdown(2000)),
        image: imageSchema,
        principles: z
          .array(z.object({ letter: trimmed(2), word: trimmed(60), text: trimmed(300) }))
          .max(8)
          .default([]),
      }),
    )
    .min(1)
    .max(4),
});

/** People with a short bio that opens on click. */
export const teamSectionSchema = z.object({
  type: z.literal('team'),
  ...sectionBase,
  heading: trimmed(120),
  members: z
    .array(
      z.object({
        name: trimmed(120),
        role: trimmed(120),
        image: opt(imageSchema),
        bio: opt(markdown(2000)),
      }),
    )
    .min(1)
    .max(24),
  openLabel: opt(trimmed(30)),
  emptyBio: opt(trimmed(160)),
});

/** Full-width rows with a photo, text and a button, alternating sides (Get Involved). */
export const splitRowsSectionSchema = z.object({
  type: z.literal('splitRows'),
  ...sectionBase,
  heading: trimmed(120),
  items: z
    .array(
      z.object({
        title: trimmed(160),
        body: markdown(2000),
        image: imageSchema,
        button: opt(linkSchema),
      }),
    )
    .min(1)
    .max(8),
});

/** Contact form with a details card. The form is a demonstration: nothing is sent. */
export const contactFormSectionSchema = z.object({
  type: z.literal('contactForm'),
  ...sectionBase,
  heading: trimmed(120),
  topics: z
    .array(z.object({ value: trimmed(40), label: trimmed(80) }))
    .min(1)
    .max(12),
  consent: markdown(300),
  submitLabel: trimmed(40),
  cardHeading: trimmed(80),
  details: z
    .array(
      z.object({
        label: trimmed(40),
        body: opt(markdown(600)),
        /** Text shown after the body in the muted "pending" style (e.g. "number pending"). */
        note: opt(trimmed(120)),
        /** Shows the whole entry in the muted "pending" style. */
        pending: z.boolean().default(false),
        /** Shows the social media icons instead of text. */
        socials: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(10),
});

/** Document page body: shipping, terms, privacy, photo credits. */
export const documentSectionSchema = z.object({
  type: z.literal('document'),
  ...sectionBase,
  variant: chosen(['legal', 'plain'], 'legal'),
  intro: opt(trimmed(600)),
  /** Shows the introduction in the muted "pending" style. */
  introPending: z.boolean().default(false),
  asideHeading: opt(trimmed(60)),
  asideBody: opt(markdown(800)),
  /** Shows a table of contents built from the section headings. */
  showToc: z.boolean().default(false),
  /** Label of the button that reopens the cookie choices. */
  cookieButton: opt(trimmed(60)),
  sections: z
    .array(
      z.object({
        heading: trimmed(160),
        body: opt(markdown(6000)),
        pending: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(30),
});

/** Parts of the shop and journal that are filled from the Shop and Journal data. */
export const collectionSectionSchema = z.object({
  type: z.literal('collection'),
  ...sectionBase,
  kind: chosen(
    ['catalog', 'bagInside', 'lookbooks', 'voice', 'cart', 'checkout', 'order', 'login', 'account'],
    'catalog',
  ),
  heading: opt(trimmed(160)),
  intro: opt(markdown(1500)),
});

/** Podcast block: profile, links and episode posts. */
export const podcastSectionSchema = z.object({
  type: z.literal('podcast'),
  ...sectionBase,
  heading: trimmed(120),
  name: trimmed(80),
  profile: imageSchema,
  body: markdown(1500),
  buttons: z
    .array(
      z.object({
        label: trimmed(80),
        href: hrefSchema,
        style: chosen(['solid', 'ghost'], 'solid'),
      }),
    )
    .max(3)
    .default([]),
  posts: z
    .array(z.object({ image: imageSchema, caption: trimmed(300) }))
    .max(24)
    .default([]),
});

/** Every section type a page can contain. Add new types here (and in the registry and CMS). */
export const sectionSchema = z.discriminatedUnion('type', [
  heroSectionSchema,
  productionStorySectionSchema,
  textBlockSectionSchema,
  featureGridSectionSchema,
  callToActionSectionSchema,
  donationSectionSchema,
  gallerySectionSchema,
  faqSectionSchema,
  socialProfileSectionSchema,
  videoSectionSchema,
  timelineSectionSchema,
  valueListSectionSchema,
  sliderSectionSchema,
  stepsSectionSchema,
  storyListSectionSchema,
  rolesSectionSchema,
  sdgGridSectionSchema,
  columnListsSectionSchema,
  photoGridSectionSchema,
  subscriptionSectionSchema,
  linkListSectionSchema,
  familyBarSectionSchema,
  missionRowsSectionSchema,
  teamSectionSchema,
  splitRowsSectionSchema,
  contactFormSectionSchema,
  documentSectionSchema,
  collectionSectionSchema,
  podcastSectionSchema,
]);

export const seoSchema = z.object({
  title: trimmed(70),
  description: trimmed(200),
  image: opt(imageSchema),
  noindex: z.boolean().default(false),
});

export const pageSchema = z
  .object({
    /** Short name used in breadcrumbs. */
    title: trimmed(60),
    seo: seoSchema,
    sections: z.array(sectionSchema).min(1),
  })
  .refine((page) => hasHeading(page.sections[0]), {
    error: 'the first section must have a heading (it becomes the page title, h1)',
    path: ['sections', 0, 'heading'],
  });

function hasHeading(section: z.infer<typeof sectionSchema> | undefined): boolean {
  return section !== undefined && 'heading' in section && Boolean(section.heading);
}

const menuChildSchema = z.object({
  label: trimmed(60),
  href: hrefSchema,
  /** Small icon beside the link (Our Voice categories). */
  icon: opt(z.enum(['sprout', 'pen', 'news'])),
});

export const menuItemSchema = z.object({
  label: trimmed(60),
  href: opt(hrefSchema),
  /** `home` shows only the house icon; `shop` opens the shop panel (categories, brands, lookbooks). */
  kind: chosen(['link', 'home', 'shop'], 'link'),
  /** Other pages on which this item is shown as the current one. */
  activeOn: z.array(hrefSchema).max(8).default([]),
  children: z.array(menuChildSchema).max(10).default([]),
});

export const socialLinkSchema = z.object({
  platform: z.enum(['linkedin', 'facebook', 'instagram', 'tiktok', 'youtube', 'x']),
  label: trimmed(40),
  /** Leave empty while the account is not confirmed: the icon then shows a small notice. */
  href: opt(z.url({ protocol: /^https$/ })),
});

export const footerGroupSchema = z.object({
  title: trimmed(60),
  /** Makes the column heading a large link (My Account). */
  href: opt(hrefSchema),
  links: z
    .array(linkSchema.extend({ icon: opt(z.enum(['sprout', 'pen', 'news'])) }))
    .max(12)
    .default([]),
});

export const siteSchema = z.object({
  name: trimmed(60),
  tagline: trimmed(200),
  logo: imageSchema,
  /** Light version of the logo (footer and home cover). */
  logoLight: imageSchema,
  header: z.object({
    menuLabel: trimmed(30),
    closeMenuLabel: trimmed(30),
    button: linkSchema,
    searchPlaceholder: trimmed(80),
  }),
  menu: z.array(menuItemSchema).min(1).max(12),
  /** Panel under "Shop" in the menu. */
  shopMenu: z.object({
    categoriesTitle: trimmed(40),
    allProductsLabel: trimmed(40),
    brandsTitle: trimmed(40),
    brandsNote: opt(trimmed(80)),
    lookbooksTitle: trimmed(40),
    featuredProduct: trimmed(80),
    featuredCta: trimmed(40),
  }),
  contact: z.object({
    /** Shown as written; the dialling link keeps only digits and "+". */
    phone: trimmed(40),
    email: opt(z.email()),
    /** Shown when there is no email yet. */
    emailNote: opt(trimmed(80)),
    location: trimmed(200),
  }),
  social: z.array(socialLinkSchema).max(8),
  /** Text shown when a social icon without an address is clicked. */
  socialPending: trimmed(160),
  footer: z.object({
    groups: z.array(footerGroupSchema).max(6).default([]),
    newsletter: z.object({
      title: trimmed(80),
      body: z.array(trimmed(200)).max(4),
      placeholder: trimmed(80),
      button: trimmed(40),
    }),
    copyright: trimmed(200),
    designedBy: z.object({
      text: trimmed(40),
      name: trimmed(60),
      /** Leave empty while the link is pending. */
      href: opt(hrefSchema),
      pending: opt(trimmed(160)),
    }),
    photoCredits: linkSchema,
  }),
  cookie: z.object({
    title: trimmed(40),
    text: trimmed(300),
    privacyLink: linkSchema,
    note: opt(trimmed(120)),
    necessary: trimmed(30),
    analytics: trimmed(30),
    marketing: trimmed(30),
    save: trimmed(30),
    acceptAll: trimmed(30),
  }),
  share: z.object({
    label: trimmed(60),
    facebook: trimmed(40),
    x: trimmed(40),
    whatsapp: trimmed(40),
  }),
  ui: z.object({
    skipLink: trimmed(60),
    mainNavLabel: trimmed(40),
    socialNavLabel: trimmed(40),
    galleryClose: trimmed(30),
    galleryPrevious: trimmed(30),
    galleryNext: trimmed(30),
    /** Name of the Instagram icon in a post's full-size view (read by screen readers). */
    postLink: trimmed(60),
    breadcrumbHome: trimmed(30),
    breadcrumbLabel: trimmed(40),
  }),
  notFound: z.object({
    title: trimmed(80),
    heading: trimmed(120),
    body: trimmed(400),
    button: linkSchema,
  }),
  seo: z.object({
    titleTemplate: z
      .string()
      .trim()
      .regex(/%s/, 'must contain %s where the page title goes')
      .max(80),
    defaultTitle: trimmed(70),
    defaultDescription: trimmed(200),
    shareImage: imageSchema,
  }),
});
