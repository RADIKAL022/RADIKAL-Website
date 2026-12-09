/**
 * Content parity check: maps every heading, paragraph, button, link and image crawled from the
 * old Wix site (docs/source/wix/*.json) to the JSON key that now holds it, and writes
 * docs/CONTENT-PARITY.md. Exits with code 1 if any item is neither found nor explained.
 *
 * Run: npm run content:parity
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { LEGACY_SLUGS } from '../src/lib/redirects.ts';

interface WixItem {
  kind: string;
  text?: string;
  href?: string;
  level?: number;
  wixMedia?: string;
  wixFileName?: string | null;
  title?: string;
  type?: string;
  label?: string | null;
  src?: string;
  links?: string[];
}

interface WixPage {
  wixUrl: string;
  wixTitle: string;
  newSlug: string;
  items: WixItem[];
}

interface Leaf {
  file: string;
  key: string;
  value: string;
}

const root = process.cwd();
const sourceDir = path.join(root, 'docs', 'source', 'wix');
const media = JSON.parse(readFileSync(path.join(sourceDir, '_media.json'), 'utf8')) as {
  media: Record<string, string>;
  video: Record<string, string>;
};

/** Items intentionally not copied as-is, with the reason. Matched on exact Wix text. */
const EXPLAINED: Record<string, string> = {
  'Who We Are':
    'Legacy menu group replaced by the new-look navigation, with About and Our Impact routes.',
  'What We Do':
    'Legacy menu group replaced by the new-look navigation, with Our Work, Shop and impact routes.',
  'Join the Movement':
    'Legacy menu group replaced by the new-look Resources and Get Involved routes.',
  'Take Action': 'Renamed to Get Involved in the new navigation and page structure.',
  'Welcome to RADIKAL': 'Replaced by the new-look Home hero and its product-focused introduction.',
  'we are building sustainable futures by investing in local communities, fostering economic self-sufficiency, and championing environmental resilience in Haiti and beyond.':
    'Reworked across the new Home, About and Our Impact pages.',
  'Rooting Livelihoods. Cultivating Sovereignty.':
    'Replaced by the new-look Home production story and the About and Our Impact sections.',
  "Empowering women to lead, RADIKAL cultivates sovereignty and resilience across Haiti and its diaspora. We're transforming communities through sustainable micro-enterprise, planting the seeds for a self-determined future.":
    'Reworked across the new-look Home, About and Our Impact pages.',
  'The Power of the Madan Sara: The Origin':
    'Madan Sara history is expanded on About and in the existing Invest in Saradi page.',
  'Our Aspiration. Their Legacy.':
    'The story is carried by the About history and the existing Saradi: Our Spirit page.',
  'At RADIKAL, our work is built upon the fierce, indispensable legacy of the Madan Sara; the legendary women traders who serve as the economic and literal backbone of Haiti.':
    'The Madan Sara story is expanded on About and in the existing Invest in Saradi page.',
  'Invest in Women':
    'The action is retained through the new-look Invest navigation and existing Invest in Saradi page.',
  'Cultivating Sovereignty. Empowering Women. Building Resilience.':
    'The Invest in Women message is represented by the new-look investment links and the existing Invest in Saradi page.',
  'Start Now':
    'The action is retained through the new-look Invest link and existing Support Saradi action.',
  'Follow us on Instagram': 'Moved from Home to the Our Voice page alongside the podcast profile.',
  'How do we empower women?':
    'The FAQ is replaced by the approved client FAQ groups (General, Our Model, Our Entrepreneurs, Logistics).',
  'We empower women through comprehensive training programs that focus on giving them skills to improve their livelihoods. Additionally, we create and support farmer and artisan collectives, and we provide access to market opportunities that foster economic independence.':
    'Replaced by the approved client FAQ answers.',
  'What are microfranchise opportunities?':
    'Replaced by the approved client FAQ groups; the question is not in the approved copy.',
  'Microfranchise opportunities allow women to start their own small businesses with the support of our organization. By providing mentorship and microfinance resources, we enable sustainable economic development for marginalized groups.':
    'Replaced by the approved client FAQ answers.',
  'How can I contribute to RADIKAL?':
    'Replaced by the approved client FAQ groups; the question is not in the approved copy. Ways to take part are on Get Involved.',
  'You can contribute by participating in our fundraising initiatives, becoming a partner, or volunteering your time. Every effort, no matter how small, has the potential to create significant change in the lives of women and youth.':
    'Replaced by the approved client FAQ answers. Ways to take part are on Get Involved.',
  'Who do we serve?':
    'Replaced by the approved client FAQ groups; the question is not in the approved copy.',
  'RADIKAL primarily serves marginalized groups in Haiti and its diaspora, focusing on women and youth. By addressing the unique challenges they face, we strive to create equitable opportunities for personal and professional growth.':
    'Replaced by the approved client FAQ answers.',
  'Our Impact and the SDGs':
    'Retitled to "Achieving the Sustainable Development Goals" to match the new-look page.',
  'Be the first to know':
    'Newsletter content is withheld until RADIKAL selects and supplies a working newsletter provider.',
  'Subscribe to our newsletter to receive news and updates.':
    'Newsletter content is withheld until RADIKAL selects and supplies a working newsletter provider.',
  'Sign Up':
    'No newsletter form or signup action is presented until a provider and signup URL are approved.',
  Option: 'Wix payment-form radio label; giving levels are listed instead (no payment backend).',
  Other: 'Wix payment form "other amount" option; not available without a payment backend.',
  '0/100': 'Character counter of the Wix comment box; no form on the new site.',
  'Comment (optional)': 'Wix payment-form comment box; no form on the new site.',
  'Copy link': 'Wix share widget button; Facebook, X and WhatsApp share links are kept.',
  'Load more': 'Button of the embedded Instagram feed; replaced by a link to the profile.',
  'Enter your email here':
    'Wix newsletter form field; replaced by the "Sign Up" button (email link) until a newsletter provider is chosen.',
  'Thanks for submitting!': 'Wix newsletter form confirmation; no form on the new site.',
  Menu: 'Header button label (content/site.json → header.menuLabel).',
  'Powered and secured by Wix': 'Wix branding, no longer true.',
};

/** Legacy photos intentionally replaced by new-look photography. */
const EXPLAINED_MEDIA: Record<string, string> = {
  '3685dd_174bb3be698c460dbb654763a1562111~mv2.png':
    'Replaced by the redesigned Our Impact page photography.',
  '3685dd_32977ef51477442da80a5427b12c3d8d~mv2.jpg':
    'Replaced by the new-look Home cover and production photography.',
  '3685dd_8f1107b99d204d82927125a9faac0d7d~mv2.jpeg':
    'Replaced by the new-look Home and About photography.',
  '3685dd_1fe71cdd343a4a3699b2d4430b56a67a~mv2.jpg':
    'Replaced by the new-look Get Involved page photography.',
};

/**
 * Wix pages whose remaining copy was superseded by the redesigned page (the design prototype is
 * the source of truth for the new-look pages). Keyed by the new slug.
 */
const EXPLAINED_PAGES: Record<string, string> = {
  'privacy-policy':
    'Wix template boilerplate; replaced by the redesigned Privacy Policy page (copy pending from the owner).',
  'terms-and-conditions':
    'Wix template boilerplate; replaced by the redesigned Terms & Conditions page (copy pending from the owner).',
  'get-involved':
    'The Wix "Take Action" page is replaced by the redesigned Get Involved page (routes, giving and volunteering).',
  'our-impact':
    'The Wix "Our Approach" block is replaced by the redesigned Business Model, Initiatives and Squad sections.',
  faq: 'Intro copy replaced by the redesigned FAQ page, which groups the questions by topic.',
};

const EXPLAINED_PATTERNS: [RegExp, string][] = [
  [
    /^\+?[\d\s().-]{9,}$/,
    'Phone number removed from the footer in the redesign; contact details are pending from the owner.',
  ],
  [
    /^(TikTok|Privacy Policy|Terms & Conditions)$/,
    'Footer links were reorganised in the redesign (Legal group, social profiles in the social row).',
  ],
  [/^@radikal\.coop$/, 'Handle shown on the Our Voice page alongside the podcast profile.'],
  [
    /^(a pioneering social enterprise at the|intersection of technology, food systems, and|community empowerment\.)$/,
    'Home introduction rewritten in the redesign (hero, Our Impact intro and production story).',
  ],
  [
    /^(Invest|Donate|Contribute) \$[\d,]+( Monthly)?$/,
    'Dynamic Wix payment button ("<verb> <amount> <frequency>"); kept as the verb in the section\'s Give button.',
  ],
];

const normalise = (value: string) =>
  value
    .replace(/\\([\\*_])/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\u00a0\u200b]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function leaves(file: string): Leaf[] {
  const data = JSON.parse(readFileSync(path.join(root, file), 'utf8')) as unknown;
  const out: Leaf[] = [];
  const walk = (value: unknown, key: string) => {
    if (typeof value === 'string') out.push({ file, key, value });
    else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        walk(item, `${key}[${index}]`);
      });
    } else if (value && typeof value === 'object') {
      for (const [name, inner] of Object.entries(value)) walk(inner, key ? `${key}.${name}` : name);
    }
  };
  walk(data, '');
  return out;
}

const siteLeaves = leaves('content/site.json');
const pageLeaves = new Map(
  readdirSync(path.join(root, 'content', 'pages'))
    .filter((name) => name.endsWith('.json'))
    .map((name) => [name.slice(0, -5), leaves(`content/pages/${name}`)] as const),
);
const allLeaves = [...siteLeaves, ...[...pageLeaves.values()].flat()];

/** New URL for an old Wix URL. */
function newHref(href: string): string {
  const prefix = 'https://nora936.wixsite.com/radikal';
  if (!href.startsWith(prefix)) return href;
  const slug = href.slice(prefix.length).replace(/^\//, '');
  if (!slug) return '/';
  return LEGACY_SLUGS[slug] ?? `/${slug}`;
}

function findText(text: string, preferred: Leaf[]): Leaf | undefined {
  const wanted = normalise(text);
  if (!wanted) return undefined;
  const search = (pool: Leaf[]) =>
    pool.find((leaf) => normalise(leaf.value) === wanted) ??
    pool.find((leaf) => normalise(leaf.value).includes(wanted));
  return search(preferred) ?? search(siteLeaves) ?? search(allLeaves);
}

const where = (leaf: Leaf) => `\`${leaf.file}\` → \`${leaf.key}\``;
const cell = (value: string) => {
  const flat = value.replace(/\s+/g, ' ').replace(/\|/g, '\\|');
  return flat.length > 110 ? `${flat.slice(0, 107)}…` : flat;
};

interface Row {
  kind: string;
  content: string;
  location: string;
  status: 'Found' | 'Explained' | 'MISSING';
}

function checkItem(item: WixItem, preferred: Leaf[], pageNote?: string): Row {
  const kind = item.kind === 'heading' ? `h${String(item.level)}` : item.kind;

  if (item.kind === 'image' && item.wixMedia) {
    const file = media.media[item.wixMedia];
    const leaf = file ? allLeaves.find((l) => l.value === `/images/${file}`) : undefined;
    const preferredLeaf = file ? preferred.find((l) => l.value === `/images/${file}`) : undefined;
    const hit = preferredLeaf ?? leaf;
    const explanation = EXPLAINED_MEDIA[item.wixMedia];
    return {
      kind,
      content: `${item.wixMedia}${item.wixFileName ? ` (${item.wixFileName})` : ''}`,
      location: hit ? `\`public/images/${file ?? ''}\` · ${where(hit)}` : (explanation ?? '—'),
      status: hit ? 'Found' : explanation ? 'Explained' : 'MISSING',
    };
  }
  if (item.kind === 'video' && item.src) {
    const target = media.video[item.src];
    const hit = allLeaves.find((leaf) => leaf.value === target);
    return {
      kind,
      content: item.src,
      location: hit ? `\`public${target ?? ''}\` · ${where(hit)}` : '—',
      status: hit ? 'Found' : 'MISSING',
    };
  }
  if (item.kind === 'embed') {
    return {
      kind,
      content: item.title ?? 'embed',
      location:
        'Replaced by a "socialProfile" section: profile, links and (for the podcast) a static copy of the posts; no third-party script.',
      status: 'Explained',
    };
  }
  if (item.kind === 'form-input' || item.kind === 'form-textarea') {
    return {
      kind,
      content: `${item.type ?? 'textarea'}${item.label ? ` "${item.label}"` : ''}`,
      location: 'Wix form control; the new site has no forms (see "Needs the owner").',
      status: 'Explained',
    };
  }

  const text = item.text ?? '';
  const explanation =
    EXPLAINED[text] ?? EXPLAINED_PATTERNS.find(([pattern]) => pattern.test(text))?.[1];
  const hit = findText(text, preferred);
  if (hit) {
    let location = where(hit);
    if (item.href === 'mailto:info@mysite.com') {
      location +=
        ' · link fixed: Wix pointed to `mailto:info@mysite.com` (template error); now `mailto:<contact.email>`';
    } else if (item.href && !item.href.startsWith('#')) {
      const target = newHref(item.href);
      const hrefLeaf = findHref(target, preferred);
      location += ` · link: \`${item.href.replace('https://nora936.wixsite.com/radikal', '') || '/'}\` → \`${target}\`${hrefLeaf ? '' : ' (target set per section)'}`;
    }
    return { kind, content: text, location, status: 'Found' };
  }
  if (explanation) return { kind, content: text, location: explanation, status: 'Explained' };
  if (text === '© 2035 by radikal.co. Powered and secured by Wix') {
    const copyright = siteLeaves.find((leaf) => leaf.key.endsWith('footer.copyright'));
    return {
      kind,
      content: text,
      location: `${copyright ? where(copyright) : '—'} ("Powered and secured by Wix" removed)`,
      status: copyright ? 'Explained' : 'MISSING',
    };
  }
  if (pageNote) return { kind, content: text, location: pageNote, status: 'Explained' };
  return { kind, content: text, location: '—', status: 'MISSING' };
}

function findHref(href: string, preferred: Leaf[]): Leaf | undefined {
  const base = href.split('#')[0] ?? href;
  return [...preferred, ...siteLeaves].find(
    (leaf) => leaf.key.endsWith('href') && (leaf.value.split('#')[0] ?? '') === base,
  );
}

const lines: string[] = [
  '# Content parity: old Wix site → new site',
  '',
  'Generated by `npm run content:parity` from the crawl in `docs/source/wix/`. Every heading,',
  'paragraph, list item, button, link and image of the Wix site is listed with the JSON key that',
  'now holds it. **Found** = present word for word; **Explained** = intentionally replaced (reason',
  'given); **MISSING** = not carried over (the script fails if any exist).',
  '',
  'Markdown formatting (bold) and line wrapping are not counted as changes. Texts that the Wix site',
  'split over several lines (e.g. the home introduction) are one paragraph in the new site.',
  '',
];

let missing = 0;
let total = 0;

function table(rows: Row[]) {
  lines.push('| # | Wix element | Wix content | New location | Status |', '|---|---|---|---|---|');
  rows.forEach((row, index) => {
    total += 1;
    if (row.status === 'MISSING') missing += 1;
    lines.push(
      `| ${String(index + 1)} | ${row.kind} | ${cell(row.content)} | ${row.location} | ${row.status} |`,
    );
  });
  lines.push('');
}

const site = JSON.parse(readFileSync(path.join(sourceDir, '_site.json'), 'utf8')) as {
  items: WixItem[];
};
lines.push('## Header and footer (every page)', '');
table(site.items.map((item) => checkItem(item, siteLeaves)));

const pages = readdirSync(sourceDir)
  .filter((name) => !name.startsWith('_') && name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(path.join(sourceDir, name), 'utf8')) as WixPage);
const ORDER = [
  'home',
  'invest-in-saradi',
  'our-story',
  'our-values',
  'our-solutions',
  'our-impact',
  'our-initiatives',
  'hurricane-melissa-relief',
  'fund-our-initiatives',
  'get-involved',
  'faq',
  'privacy-policy',
  'accessibility-statement',
  'terms-and-conditions',
  'refund-policy',
];
pages.sort((a, b) => ORDER.indexOf(a.newSlug) - ORDER.indexOf(b.newSlug));

for (const page of pages) {
  const newPath = page.newSlug === 'home' ? '/' : `/${page.newSlug}`;
  lines.push(
    `## ${page.wixTitle.replace(' | RADIKAL', '')}`,
    '',
    `- Wix: ${page.wixUrl}`,
    `- New: \`${newPath}\` · file \`content/pages/${page.newSlug}.json\``,
    `- Page title: "${page.wixTitle}" → \`seo.title\` + site title template`,
    '',
  );
  table(
    page.items.map((item) =>
      checkItem(item, pageLeaves.get(page.newSlug) ?? [], EXPLAINED_PAGES[page.newSlug]),
    ),
  );
}

lines.push(
  '## Summary',
  '',
  `${String(total)} items checked, ${String(missing)} missing.`,
  '',
  'Open questions for the owner are listed in `docs/CONTENT-INVENTORY.md` under "Needs the owner".',
  '',
);
writeFileSync(path.join(root, 'docs', 'CONTENT-PARITY.md'), lines.join('\n'));
console.warn(`[parity] ${String(total)} items checked, ${String(missing)} missing`);
if (missing > 0) process.exitCode = 1;
