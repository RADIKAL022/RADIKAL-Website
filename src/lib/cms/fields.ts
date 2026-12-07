/**
 * Small builders for Decap CMS field definitions. They keep labels, hints, required flags and
 * length limits consistent with the zod schemas in `src/lib/content/schemas.ts`.
 *
 * This module is also run directly by Node (scripts/generate-cms-config.ts), so it only uses
 * relative imports and type-only imports.
 */

export interface CmsField {
  name: string;
  label: string;
  widget: string;
  required?: boolean;
  hint?: string;
  default?: unknown;
  pattern?: [string, string];
  [option: string]: unknown;
}

/** A group of fields stored as one JSON object. */
export interface CmsObjectField extends CmsField {
  widget: 'object';
  fields: CmsField[];
}

/** Same rule as `hrefSchema`. */
export const HREF_PATTERN: [string, string] = [
  '^(/(?!/)\\S*|https?://\\S+|mailto:\\S+|tel:[+\\d\\-\\s()]+|#[\\w-]+)$',
  'Start with / for a page on this site (e.g. /our-story), https:// for another website, mailto: for an email or # for a section on this page',
];

interface TextOptions {
  required?: boolean;
  hint?: string;
  max: number;
}

const lengthPattern = (max: number, multiline: boolean): [string, string] => [
  multiline ? `^[\\s\\S]{1,${max}}$` : `^.{1,${max}}$`,
  `Keep this under ${max} characters`,
];

/** One-line text. */
export function stringField(name: string, label: string, options: TextOptions): CmsField {
  return {
    name,
    label,
    widget: 'string',
    required: options.required ?? true,
    pattern: lengthPattern(options.max, false),
    ...(options.hint ? { hint: options.hint } : {}),
  };
}

/** Plain multi-line text (line breaks are kept). */
export function textField(name: string, label: string, options: TextOptions): CmsField {
  return {
    name,
    label,
    widget: 'text',
    required: options.required ?? true,
    pattern: lengthPattern(options.max, true),
    ...(options.hint ? { hint: options.hint } : {}),
  };
}

/**
 * Formatted text. Only the formatting the site can display is offered (bold, italic, links,
 * headings, quotes, lists), so nothing an editor does here can break the page.
 */
export function markdownField(name: string, label: string, options: TextOptions): CmsField {
  return {
    name,
    label,
    widget: 'markdown',
    required: options.required ?? true,
    buttons: [
      'bold',
      'italic',
      'link',
      'heading-two',
      'heading-three',
      'quote',
      'bulleted-list',
      'numbered-list',
    ],
    editor_components: [],
    modes: ['rich_text', 'raw'],
    pattern: lengthPattern(options.max, true),
    hint:
      options.hint ??
      'Leave an empty line between paragraphs. In Markdown mode a heading needs a space after the #, e.g. "## Our team".',
  };
}

/** A picture plus its description for people who cannot see it. */
export function imageField(
  name: string,
  label: string,
  options: { required?: boolean; hint?: string } = {},
): CmsObjectField {
  // The whole photo may be optional (required: false = the section works without it), but once a
  // photo is there its file and description are mandatory — the schema requires them.
  const required = options.required ?? true;
  return {
    name,
    label,
    widget: 'object',
    required,
    collapsed: false,
    ...(options.hint ? { hint: options.hint } : {}),
    fields: [
      {
        name: 'src',
        label: 'Image',
        widget: 'image',
        required: true,
        choose_url: false,
        hint: 'JPG or PNG. Large photos are fine; the site resizes them automatically.',
      },
      stringField('alt', 'Image description (alt text)', {
        required: true,
        max: 250,
        hint: 'Needed whenever the photo is used. Describe what it shows for people using screen readers, e.g. "Two women talking at a street food stall".',
      }),
    ],
  };
}

/** A button or link: visible text plus where it goes. */
export function linkField(
  name: string,
  label: string,
  options: { required?: boolean; hint?: string } = {},
): CmsObjectField {
  const required = options.required ?? true;
  return {
    name,
    label,
    widget: 'object',
    required,
    collapsed: false,
    ...(options.hint ? { hint: options.hint } : {}),
    fields: [
      stringField('label', 'Text', { required, max: 80 }),
      urlField('href', 'Link to', { required }),
    ],
  };
}

/** A link target (page path, website, email). */
export function urlField(
  name: string,
  label: string,
  options: { required?: boolean; hint?: string } = {},
): CmsField {
  return {
    name,
    label,
    widget: 'string',
    required: options.required ?? true,
    pattern: HREF_PATTERN,
    hint: options.hint ?? 'e.g. /invest-in-saradi, https://example.org or mailto:info@radikal.co',
  };
}

/** Background colour of a section (values match `toneSchema`). */
export function toneField(): CmsField {
  return {
    name: 'tone',
    label: 'Background colour',
    widget: 'select',
    default: 'cream',
    options: [
      { label: 'Cream (light)', value: 'cream' },
      { label: 'Pale green', value: 'mint' },
      { label: 'Sage green', value: 'sage' },
      { label: 'Moss green (dark, white text)', value: 'moss' },
      { label: 'Forest green (darkest, white text)', value: 'forest' },
    ],
  };
}

/** Optional in-page anchor so links can jump to a section. */
export function anchorField(): CmsField {
  return {
    name: 'anchor',
    label: 'Section anchor',
    widget: 'string',
    required: false,
    pattern: ['^[a-z0-9-]*$', 'Use lowercase letters, numbers and dashes only'],
    hint: 'Advanced. Lets other links jump here with /page#anchor. Leave empty if unsure.',
  };
}

/** A choice from a fixed list. */
export function selectField(
  name: string,
  label: string,
  options: readonly { label: string; value: string }[],
  defaultValue: string,
  hint?: string,
): CmsField {
  return {
    name,
    label,
    widget: 'select',
    default: defaultValue,
    options,
    ...(hint ? { hint } : {}),
  };
}
