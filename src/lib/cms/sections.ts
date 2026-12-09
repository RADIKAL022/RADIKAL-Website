import type { SectionType } from '../../types/content';
import {
  anchorField,
  type CmsField,
  imageField,
  linkField,
  markdownField,
  selectField,
  stringField,
  textField,
  toneField,
  urlField,
} from './fields.ts';

/** One entry of a Decap variable-type list (`types`). */
export interface CmsSectionType {
  name: SectionType;
  label: string;
  widget: 'object';
  summary: string;
  collapsed: boolean;
  fields: CmsField[];
}

const block = (
  name: SectionType,
  label: string,
  summary: string,
  fields: CmsField[],
): CmsSectionType => ({
  name,
  label,
  widget: 'object',
  summary,
  collapsed: true,
  fields: [...fields, toneField(), anchorField()],
});

const featureItemFields: CmsField[] = [
  stringField('label', 'Number or small label', {
    required: false,
    max: 40,
    hint: 'e.g. 01',
  }),
  stringField('title', 'Title', { max: 160 }),
  stringField('subtitle', 'Subtitle', { required: false, max: 160 }),
  markdownField('body', 'Text', { required: false, max: 3000 }),
  imageField('image', 'Photo', { required: false }),
  urlField('href', 'Title links to', { required: false }),
];

/**
 * CMS form for every section type. Keyed by `SectionType`, so adding a type to the content
 * schema without describing it here is a compile error.
 */
export const SECTION_BLOCKS: Readonly<Record<SectionType, CmsSectionType>> = {
  hero: block('hero', 'Hero (large opening heading)', '{{fields.heading}}', [
    stringField('heading', 'Heading', { max: 120 }),
    markdownField('body', 'Introduction', { required: false, max: 1500 }),
    imageField('image', 'Hero photo', { required: false }),
    {
      name: 'showLogo',
      label: 'Show the RADIKAL logo above the heading (full cover only)',
      widget: 'boolean',
      default: false,
      required: false,
    },
    {
      ...selectField(
        'presentation',
        'Hero layout',
        [
          { label: 'Standard (heading above photo)', value: 'standard' },
          { label: 'Full image cover', value: 'cover' },
          { label: 'Compact cover (inner pages)', value: 'compact' },
        ],
        'standard',
      ),
      required: false,
    },
    linkField('button', 'Button', { required: false }),
  ]),
  productionStory: block(
    'productionStory',
    'Production story with photo mosaic',
    '{{fields.heading}}',
    [
      stringField('heading', 'Heading', { max: 160 }),
      stringField('lead', 'Lead sentence', { required: false, max: 500 }),
      markdownField('body', 'Text', { max: 8000 }),
      {
        name: 'images',
        label: 'Mosaic photos',
        label_singular: 'photo',
        widget: 'list',
        summary: '{{fields.alt}}',
        min: 3,
        max: 6,
        fields: imageField('image', 'Photo').fields,
      },
      linkField('button', 'Button', { required: false }),
    ],
  ),
  textBlock: block(
    'textBlock',
    'Text block (with optional photo and button)',
    '{{fields.heading}}',
    [
      stringField('display', 'Large letters or word above the block (optional)', {
        required: false,
        max: 60,
      }),
      stringField('eyebrow', 'Small label above the heading', {
        required: false,
        max: 120,
      }),
      stringField('heading', 'Heading', {
        required: false,
        max: 160,
        hint: 'The first section of a page must have a heading: it becomes the page title.',
      }),
      stringField('subheading', 'Subheading', { required: false, max: 200 }),
      markdownField('body', 'Text', { required: false, max: 8000 }),
      imageField('image', 'Photo', { required: false }),
      selectField(
        'imagePosition',
        'Photo position',
        [
          { label: 'Right of the text', value: 'right' },
          { label: 'Left of the text', value: 'left' },
          { label: 'Above the text', value: 'top' },
          { label: 'Below the text', value: 'bottom' },
        ],
        'right',
      ),
      selectField(
        'layout',
        'Layout',
        [
          { label: 'Side by side (default)', value: 'split' },
          { label: 'Text panel over a wide photo', value: 'overlap' },
          { label: 'Heading beside a large paragraph (no photo)', value: 'aside' },
        ],
        'split',
      ),
      selectField(
        'imageFit',
        'Photo display',
        [
          { label: 'Fill the frame (may crop edges)', value: 'cover' },
          { label: 'Show the whole picture (for diagrams and logos)', value: 'contain' },
        ],
        'cover',
      ),
      selectField(
        'align',
        'Text alignment',
        [
          { label: 'Left', value: 'left' },
          { label: 'Centred (only without a side photo)', value: 'center' },
        ],
        'left',
      ),
      linkField('button', 'Button', { required: false }),
    ],
  ),
  featureGrid: block(
    'featureGrid',
    'List of items (values, solutions, initiatives…)',
    '{{fields.heading}}',
    [
      stringField('eyebrow', 'Small label above the heading', {
        required: false,
        max: 120,
      }),
      stringField('heading', 'Heading', { required: false, max: 160 }),
      markdownField('intro', 'Introduction', { required: false, max: 3000 }),
      selectField(
        'layout',
        'Layout',
        [
          { label: 'Cards side by side', value: 'grid' },
          { label: 'One per row, photos alternating left and right', value: 'stacked' },
          { label: 'Timeline (heading beside each text)', value: 'timeline' },
        ],
        'grid',
      ),
      {
        name: 'columns',
        label: 'Cards per row on wide screens',
        widget: 'number',
        value_type: 'int',
        min: 2,
        max: 4,
        default: 3,
      },
      {
        name: 'items',
        label: 'Items',
        label_singular: 'item',
        widget: 'list',
        summary: '{{fields.title}}',
        min: 1,
        max: 24,
        fields: featureItemFields,
      },
      linkField('button', 'Button below the list', { required: false }),
    ],
  ),
  callToAction: block('callToAction', 'Call to action', '{{fields.heading}}', [
    imageField('image', 'Photo above', { required: false }),
    stringField('heading', 'Heading', { max: 120 }),
    markdownField('body', 'Text', { required: false, max: 800 }),
    linkField('button', 'Button'),
    selectField(
      'style',
      'Style',
      [
        { label: 'Centred banner', value: 'banner' },
        { label: 'Very large statement heading', value: 'statement' },
      ],
      'banner',
    ),
  ]),
  donation: block('donation', 'Donation levels', '{{fields.heading}}', [
    stringField('heading', 'Heading', { max: 120 }),
    markdownField('body', 'Text', { required: false, max: 800 }),
    stringField('frequencyLabel', 'Frequency label', {
      required: false,
      max: 40,
      hint: 'e.g. Frequency',
    }),
    {
      name: 'frequencies',
      label: 'Frequencies',
      widget: 'list',
      required: false,
      default: [],
      max: 4,
      field: stringField('frequency', 'Frequency', { max: 40 }),
      hint: 'e.g. One time, Monthly',
    },
    stringField('amountLabel', 'Amount label', {
      required: false,
      max: 40,
      hint: 'e.g. Amount',
    }),
    {
      name: 'tiers',
      label: 'Giving levels',
      label_singular: 'giving level',
      widget: 'list',
      summary: '{{fields.amount}}',
      min: 1,
      max: 12,
      fields: [
        stringField('amount', 'Amount', { max: 20, hint: 'e.g. $250' }),
        textField('description', 'What it funds', { max: 400 }),
      ],
    },
    linkField('button', 'Give button', {
      hint: 'Where people go to give, e.g. your payment page or mailto:info@radikal.co',
    }),
    {
      name: 'showShareLinks',
      label: 'Show share links (Facebook, X, WhatsApp)',
      widget: 'boolean',
      default: true,
    },
  ]),
  gallery: block('gallery', 'Photo gallery', '{{fields.heading}}', [
    stringField('heading', 'Heading', { required: false, max: 160 }),
    {
      name: 'images',
      label: 'Photos',
      label_singular: 'photo',
      widget: 'list',
      summary: '{{fields.alt}}',
      min: 1,
      max: 40,
      fields: imageField('image', 'Photo').fields,
    },
  ]),
  faq: block('faq', 'Questions and answers', '{{fields.heading}}', [
    stringField('heading', 'Heading', { max: 120 }),
    markdownField('intro', 'Introduction', { required: false, max: 1500 }),
    stringField('subheading', 'Small label', { required: false, max: 120 }),
    {
      name: 'items',
      label: 'Questions',
      label_singular: 'question',
      widget: 'list',
      summary: '{{fields.question}}',
      min: 1,
      max: 50,
      fields: [
        stringField('question', 'Question', { max: 200 }),
        markdownField('answer', 'Answer', { max: 3000 }),
      ],
    },
  ]),
  socialProfile: block('socialProfile', 'Social account or podcast', '{{fields.heading}}', [
    stringField('heading', 'Heading', { max: 120 }),
    stringField('name', 'Account name', { required: false, max: 120 }),
    textField('description', 'Description', { required: false, max: 600 }),
    imageField('image', 'Profile picture', { required: false }),
    linkField('website', 'Website link under the description', {
      required: false,
      hint: 'Shown as a plain link, like the link in an Instagram bio.',
    }),
    {
      name: 'links',
      label: 'Buttons',
      label_singular: 'button',
      widget: 'list',
      summary: '{{fields.label}}',
      hint: 'A button that links to instagram.com gets the Instagram icon automatically.',
      min: 1,
      max: 6,
      fields: linkField('link', 'Button').fields,
    },
    {
      name: 'posts',
      label: 'Posts',
      label_singular: 'post',
      widget: 'list',
      summary: '{{fields.date}} {{fields.caption}}',
      hint: 'Copies of your Instagram posts, newest first. Visitors can open each one to read it.',
      required: false,
      max: 60,
      fields: [
        imageField('image', 'Picture'),
        textField('caption', 'Post text', { required: false, max: 2200 }),
        stringField('date', 'Date', {
          required: false,
          max: 40,
          hint: 'Shown as written, e.g. March 5, 2020',
        }),
        {
          name: 'large',
          label: 'Show large',
          widget: 'boolean',
          required: false,
          default: false,
          hint: 'Takes the space of four normal posts. One large post per five looks best.',
        },
        urlField('href', 'Link to the post on Instagram', {
          required: false,
          hint: 'Open the post on Instagram and copy its address, e.g. https://www.instagram.com/p/B7NBtbspX7w/',
        }),
      ],
    },
    {
      name: 'visiblePosts',
      label: 'Posts shown before "Load more"',
      widget: 'number',
      value_type: 'int',
      min: 1,
      max: 60,
      required: false,
      hint: 'Leave empty to show all posts.',
    },
    stringField('loadMoreLabel', '"Load more" button text', {
      required: false,
      max: 40,
      hint: 'e.g. Load More',
    }),
  ]),
  // No field-level media_folder anywhere: once any field in a collection has one, Decap's picker
  // for that entry lists only those folders, and every image field showed "No assets found".
  video: block('video', 'Video', '{{fields.heading}}', [
    stringField('heading', 'Heading', { required: false, max: 160 }),
    markdownField('body', 'Text', { required: false, max: 1500 }),
    {
      name: 'video',
      label: 'Video',
      widget: 'object',
      collapsed: false,
      fields: [
        {
          name: 'src',
          label: 'Video file (MP4)',
          widget: 'file',
          choose_url: false,
          hint: 'Keep videos short and under 20 MB so the page stays fast.',
        },
        imageField('poster', 'Cover image shown before the video plays'),
        stringField('label', 'Video description (for screen readers)', { max: 250 }),
        {
          name: 'captions',
          label: 'Captions file (.vtt, optional)',
          widget: 'file',
          required: false,
          choose_url: false,
          hint: 'Needed if people speak in the video, so deaf and hard-of-hearing visitors can follow.',
        },
      ],
    },
  ]),
};
