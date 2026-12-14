/**
 * Maps what an editor clicked in the live preview (a heading, a paragraph, a button, a picture)
 * back to the content field it came from, so the CMS can open that exact field. Pure functions,
 * no DOM: the preview passes the clicked element's visible text or image path.
 */

/** A field to open in the editor, found by its value (the editor locates the input by value). */
export interface FieldTarget {
  kind: 'text' | 'image';
  /** The stored value: matches the editor's input exactly (or the image path). */
  value: string;
  /** Visible text of the value (Markdown removed), to find it in the rich-text editor. */
  plain: string;
}

/** Keys that hold settings or link targets, never visible copy. */
const NON_TEXT_KEYS = new Set([
  'type',
  'tone',
  'anchor',
  'href',
  'src',
  'alt',
  'style',
  'presentation',
  'layout',
  'imagePosition',
  'imageFit',
  'align',
  'label', // video description: read by screen readers only (captions/links handled by key path)
]);

interface Leaf {
  key: string;
  value: string;
  /** True when the leaf sits inside an object that also has `href` (a button or link label). */
  isLinkLabel: boolean;
}

function leaves(value: unknown, key = '', inLink = false): Leaf[] {
  if (typeof value === 'string') return [{ key, value, isLinkLabel: inLink }];
  if (Array.isArray(value)) return value.flatMap((item) => leaves(item, key, inLink));
  if (value && typeof value === 'object') {
    const hasHref = 'href' in value;
    return Object.entries(value).flatMap(([childKey, child]) => leaves(child, childKey, hasHref));
  }
  return [];
}

/** Visible text of CMS Markdown: links keep their text, markers and list bullets go. */
export function plainText(markdown: string): string {
  return normalise(
    markdown
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^ {0,3}(?:[-*+]|\d+[.)])\s+(?:#{1,6}|>)\s+/gm, '')
      .replace(/^ {0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
      .replace(/(\*\*|__|\*|_)/g, ''),
  );
}

/** Lower-case, single spaces, curly quotes straightened: tolerant comparison of visible text. */
export function normalise(text: string): string {
  return text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * The text field of `section` that produced `clickedText` (visible text, screen-reader-only
 * text removed). Exact matches win; then a field that makes up most of the clicked text (a
 * label with an arrow or counter beside it); then a field containing the clicked text (one
 * paragraph of a longer Markdown field), shortest first.
 */
export function findTextField(section: unknown, clickedText: string): FieldTarget | null {
  // Same clean-up as the field values, so separators like "____" or "#" compare equal.
  const clicked = plainText(clickedText);
  if (clicked.length < 2) return null;
  const candidates = leaves(section)
    .filter((leaf) => !NON_TEXT_KEYS.has(leaf.key) || (leaf.key === 'label' && leaf.isLinkLabel))
    .map((leaf) => ({ leaf, plain: plainText(leaf.value) }))
    .filter(({ plain }) => plain.length > 0);

  const clickedCompact = clicked.replace(/\s+/g, '');
  const exact = candidates.find(({ plain }) => plain === clicked);
  const mostOf = candidates
    .filter(({ plain }) => clicked.includes(plain) && plain.length >= clicked.length * 0.6)
    .sort((a, b) => b.plain.length - a.plain.length)[0];
  const containing = candidates
    .filter(
      ({ plain }) =>
        (clicked.length >= 3 && plain.includes(clicked)) ||
        (clickedCompact.length >= 4 && plain.replace(/\s+/g, '').includes(clickedCompact)),
    )
    .sort((a, b) => a.plain.length - b.plain.length)[0];
  const hit = exact ?? mostOf ?? containing;
  return hit ? { kind: 'text', value: hit.leaf.value, plain: hit.plain } : null;
}

/** The image field of `section` whose file is `imagePath` (e.g. `/images/a.jpg`). */
export function findImageField(section: unknown, imagePath: string): FieldTarget | null {
  const hit = leaves(section).find((leaf) => leaf.key === 'src' && leaf.value === imagePath);
  return hit ? { kind: 'image', value: hit.value, plain: '' } : null;
}

/** `/images/a.jpg` from a next/image URL (`/_next/image?url=%2Fimages%2Fa.jpg&w=…`) or a path. */
export function imagePathFromSrc(src: string, base: string): string | null {
  try {
    const url = new URL(src, base);
    const path = url.pathname === '/_next/image' ? url.searchParams.get('url') : url.pathname;
    return path?.startsWith('/') ? path : null;
  } catch {
    return null;
  }
}
