import {
  type CmsField,
  imageField,
  linkField,
  markdownField,
  selectField,
  stringField,
  textField,
  urlField,
} from './fields.ts';
import { SECTION_BLOCKS } from './sections.ts';

export interface CmsConfigInput {
  /** Public origin, e.g. `https://radikal.co`: "View Live" links point here. */
  siteUrl: string;
}

/**
 * Builds the Decap CMS configuration. The result is written to `public/admin/config.yml` at
 * build time by `scripts/generate-cms-config.ts`; content and media requests stay on the admin
 * origin.
 */
export function buildCmsConfig({ siteUrl }: CmsConfigInput) {
  return {
    backend: {
      name: 'proxy',
      proxy_url: '/api/cms/proxy',
    },
    locale: 'en',
    site_url: siteUrl,
    display_url: siteUrl,
    logo_url: '/images/radikal-logo.png',
    media_library: { name: 'radikal' },
    media_folder: 'public/images/cms',
    public_folder: '/images/cms',
    slug: { encoding: 'ascii', clean_accents: true, sanitize_replacement: '-' },
    // A tuple, so each collection keeps its own shape (files vs folder) for callers and tests.
    // The order is the order of the sidebar. public/admin/enhance.js adds task-focused group
    // headings by collection name.
    collections: [
      // Start here
      pagesCollection(),
      pricesCollection(),
      siteCollection(),
      // Home & shop
      pageFileCollection(
        'home',
        'Home page',
        'Hero, Get the Bag, production story and the other home page copy.',
        [['home', 'Home page', 'home']],
      ),
      ...shopCollections(),
      // Stories & impact
      lookbookCollection(),
      pageFileCollection(
        'testimonials',
        'Testimonials',
        'Customer quotes live in the "We Hear You\'ve Been Talking…" section of the Home page. Use real quotes only.',
        [['home', 'Home page (open the quotes section)', 'home']],
      ),
      pageFileCollection(
        'impact',
        'Our Impact page',
        'Pillars, MAPOU, goals, SDGs, business model, initiatives, squad and Get Involved.',
        [['our-impact', 'Our Impact page', 'our-impact']],
      ),
      voiceCollection(),
      voiceCategoriesCollection(),
      // Help & legal
      pageFileCollection('faqs', 'FAQs', 'Questions and answers.', [['faq', 'FAQs', 'faq']]),
      pageFileCollection('shipping', 'Shipping & returns', 'Shipping page sections.', [
        ['shipping', 'Shipping & returns', 'shipping'],
      ]),
      pageFileCollection('legal', 'Terms & privacy', 'The legal pages.', [
        ['terms', 'Terms of use', 'terms-and-conditions'],
        ['privacy', 'Privacy & cookies', 'privacy-policy'],
      ]),
      pageFileCollection('careers', 'Careers', 'Careers page text and openings.', [
        ['careers', 'Careers', 'careers'],
      ]),
      pageFileCollection(
        'contactTopics',
        'Contact form topics',
        'The contact page, including the options in the topic dropdown.',
        [['contact', 'Contact page', 'contact']],
      ),
      // Structure
      navCollection(),
      footerCollection(),
    ] as const,
  };
}

const NAV_FIELDS = ['header', 'menu', 'shopMenu'];
const FOOTER_FIELDS = ['footer'];

/** Brand name, contact details, social links and everything else shared by every page. */
function siteCollection() {
  return siteFileCollection(
    'settings',
    'Site settings & contact',
    'Brand name, logo, contact details, social links, cookie notice and search settings.',
    siteFields().filter((field) => ![...NAV_FIELDS, ...FOOTER_FIELDS].includes(field.name)),
  );
}

function navCollection() {
  return siteFileCollection(
    'nav',
    'Main menu',
    'The top navigation, its dropdowns and the shop panel.',
    siteFields().filter((field) => NAV_FIELDS.includes(field.name)),
  );
}

function footerCollection() {
  return siteFileCollection(
    'footer',
    'Footer',
    'Footer columns, links, newsletter text and credits.',
    siteFields().filter((field) => FOOTER_FIELDS.includes(field.name)),
  );
}

/** One sidebar entry that edits part of content/site.json (the file keeps every other key). */
function siteFileCollection(name: string, label: string, description: string, fields: CmsField[]) {
  return {
    name,
    label,
    description,
    files: [{ name, label, file: 'content/site.json', format: 'json', fields }],
  };
}

/** A page that has its own entry in the sidebar: [file name, label, page slug]. */
function pageFileCollection(
  name: string,
  label: string,
  description: string,
  pages: [string, string, string][],
) {
  return {
    name,
    label,
    description,
    files: pages.map(([fileName, fileLabel, slug]) => ({
      name: fileName,
      label: fileLabel,
      file: `content/pages/${slug}.json`,
      format: 'json',
      fields: pageFields(),
    })),
  };
}

/**
 * Pages are a folder collection: every JSON file in `content/pages` is a page, so editors can
 * search, sort and filter them and create new pages (the file name, and so the URL, comes from
 * the page name). Deleting is disabled in the CMS so a page cannot disappear by accident.
 */
function pagesCollection() {
  return {
    name: 'pages',
    label: 'Page text & photos',
    label_singular: 'page',
    description:
      'Every page of the website. Open one to edit it, or click "New page" to add one; then link it from Main menu.',
    folder: 'content/pages',
    extension: 'json',
    format: 'json',
    create: true,
    delete: false,
    identifier_field: 'title',
    slug: '{{slug}}',
    summary: '{{title}}',
    preview_path: '{{slug}}',
    sortable_fields: ['title'],
    view_filters: [
      { label: 'Hidden from search engines', field: 'seo.noindex', pattern: true },
      { label: 'Visible in search engines', field: 'seo.noindex', pattern: false },
    ],
    fields: pageFields(),
  };
}

/** Editor hint for the donation block's Give button. */
const DONATION_BUTTON_HINT =
  'When PayPal is set up, this button takes the donor to PayPal. An email or # link here is used only while PayPal is off. A full web address (https://…) is always opened as written.';

/** Section types for Decap: the donation block's Give button gets the PayPal hint. */
const SECTION_TYPES = Object.values(SECTION_BLOCKS).map((block) =>
  block.name === 'donation'
    ? {
        ...block,
        fields: block.fields.map((field) =>
          field.name === 'button' ? { ...field, hint: DONATION_BUTTON_HINT } : field,
        ),
      }
    : block,
);

function pageFields(): CmsField[] {
  return [
    stringField('title', 'Page name', {
      max: 60,
      hint: 'Short name used in the breadcrumb (e.g. "Our Story"). For a new page it also sets the address: "Our Story" becomes /our-story.',
    }),
    {
      name: 'seo',
      label: 'Search engines and sharing',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('title', 'Title in search results', {
          max: 70,
          hint: '"| RADIKAL" is added automatically.',
        }),
        textField('description', 'Description in search results', {
          max: 200,
          hint: 'One or two sentences, ideally 120 to 160 characters.',
        }),
        imageField('image', 'Picture when shared on social media', {
          required: false,
          hint: 'Leave empty to use the default share picture from Site settings.',
        }),
        {
          name: 'noindex',
          label: 'Hide this page from search engines',
          widget: 'boolean',
          default: false,
          required: false,
        },
      ],
    },
    {
      name: 'sections',
      label: 'Page sections (top to bottom)',
      label_singular: 'section',
      widget: 'list',
      typeKey: 'type',
      collapsed: true,
      min: 1,
      hint: 'Drag sections to reorder them. Use "Add section" to add one.',
      // A new page starts with a Hero, whose required heading becomes the page title (h1).
      default: [{ type: 'hero', tone: 'cream' }],
      types: SECTION_TYPES,
    },
  ];
}

const bool = (name: string, label: string, def = false, hint?: string): CmsField => ({
  name,
  label,
  widget: 'boolean',
  required: false,
  default: def,
  ...(hint ? { hint } : {}),
});

const num = (
  name: string,
  label: string,
  min: number,
  extra: Record<string, unknown> = {},
): CmsField => ({
  name,
  label,
  widget: 'number',
  value_type: 'float',
  min,
  ...extra,
});

const idField = (name: string, label: string, hint: string): CmsField => ({
  name,
  label,
  widget: 'string',
  pattern: ['^[a-z0-9-]+$', 'Use lowercase letters, numbers and dashes only'],
  hint,
});

const ICONS = [
  { label: 'Seedling', value: 'sprout' },
  { label: 'Pen', value: 'pen' },
  { label: 'News', value: 'news' },
];

function siteFields(): CmsField[] {
  return [
    stringField('name', 'Organisation name', { max: 60 }),
    textField('tagline', 'Tagline', {
      max: 200,
      hint: 'Used by search engines to describe the organisation.',
    }),
    imageField('logo', 'Logo (dark, used in the header)'),
    imageField('logoLight', 'Logo (light, used in the footer and on the home cover)'),
    {
      name: 'header',
      label: 'Header',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('menuLabel', 'Menu button text', { max: 30 }),
        stringField('closeMenuLabel', 'Close menu button text', { max: 30 }),
        linkField('button', 'Header button'),
        stringField('searchPlaceholder', 'Search box hint', { max: 80 }),
      ],
    },
    {
      name: 'menu',
      label: 'Main menu',
      label_singular: 'menu item',
      widget: 'list',
      summary: '{{fields.label}}',
      collapsed: true,
      max: 12,
      fields: [
        stringField('label', 'Text', { max: 60 }),
        urlField('href', 'Link to', {
          required: false,
          hint: 'Leave empty if this item only groups the links below.',
        }),
        selectField(
          'kind',
          'What it is',
          [
            { label: 'Normal link or group', value: 'link' },
            { label: 'Home (shows only a house icon)', value: 'home' },
            { label: 'Shop (opens the shop panel)', value: 'shop' },
          ],
          'link',
        ),
        {
          name: 'activeOn',
          label: 'Also highlighted on these pages',
          widget: 'list',
          required: false,
          default: [],
          max: 8,
          field: urlField('page', 'Page', { hint: 'e.g. /the-bag' }),
        },
        {
          name: 'children',
          label: 'Links in this group',
          label_singular: 'link',
          widget: 'list',
          required: false,
          default: [],
          summary: '{{fields.label}}',
          max: 10,
          fields: [
            ...linkField('link', 'Link').fields,
            selectField(
              'icon',
              'Small icon (optional)',
              [{ label: 'None', value: '' }, ...ICONS],
              '',
            ),
          ],
        },
      ],
    },
    {
      name: 'shopMenu',
      label: 'Shop panel in the menu',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('categoriesTitle', 'Categories heading', { max: 40 }),
        stringField('allProductsLabel', '"All products" link', { max: 40 }),
        stringField('brandsTitle', 'Brands heading', { max: 40 }),
        stringField('brandsNote', 'Note under the brands', { required: false, max: 80 }),
        stringField('lookbooksTitle', 'Lookbooks heading', { max: 40 }),
        stringField('featuredProduct', 'Featured product (its id from Shop and plans)', {
          max: 80,
        }),
        stringField('featuredCta', 'Featured product button', { max: 40 }),
      ],
    },
    {
      name: 'contact',
      label: 'Contact details',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('phone', 'Phone', { max: 40 }),
        {
          name: 'email',
          label: 'Email',
          widget: 'string',
          required: false,
          pattern: ['^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$', 'Enter a valid email address'],
          hint: 'Leave empty while the address is not confirmed; the note below is shown instead.',
        },
        stringField('emailNote', 'Note shown when there is no email', { required: false, max: 80 }),
        stringField('location', 'Location', { max: 200 }),
      ],
    },
    {
      name: 'social',
      label: 'Social media links',
      label_singular: 'social link',
      widget: 'list',
      summary: '{{fields.label}}',
      collapsed: true,
      max: 8,
      fields: [
        {
          name: 'platform',
          label: 'Platform (sets the icon)',
          widget: 'select',
          options: ['linkedin', 'facebook', 'instagram', 'tiktok', 'youtube', 'x'],
        },
        stringField('label', 'Name (read by screen readers)', { max: 40 }),
        {
          name: 'href',
          label: 'Profile address',
          widget: 'string',
          required: false,
          pattern: ['^https://\\S+$', 'Must start with https://'],
          hint: 'Leave empty while the account is not confirmed: the icon then shows a small notice.',
        },
      ],
    },
    stringField('socialPending', 'Notice shown when an icon without an address is clicked', {
      max: 160,
    }),
    {
      name: 'footer',
      label: 'Footer',
      widget: 'object',
      collapsed: true,
      fields: [
        {
          name: 'newsletter',
          label: 'Newsletter box',
          widget: 'object',
          collapsed: true,
          fields: [
            stringField('title', 'Heading', { max: 80 }),
            {
              name: 'body',
              label: 'Lines of text',
              widget: 'list',
              max: 4,
              field: stringField('line', 'Line', { max: 200 }),
            },
            stringField('placeholder', 'Email field hint', { max: 80 }),
            stringField('button', 'Button text', { max: 40 }),
          ],
        },
        {
          name: 'groups',
          label: 'Link columns',
          label_singular: 'column',
          widget: 'list',
          summary: '{{fields.title}}',
          required: false,
          default: [],
          max: 6,
          fields: [
            stringField('title', 'Column heading', { max: 60 }),
            urlField('href', 'Make the heading a large link to', { required: false }),
            {
              name: 'links',
              label: 'Links',
              label_singular: 'link',
              widget: 'list',
              summary: '{{fields.label}}',
              required: false,
              default: [],
              max: 12,
              fields: [
                ...linkField('link', 'Link').fields,
                selectField(
                  'icon',
                  'Small icon (optional)',
                  [{ label: 'None', value: '' }, ...ICONS],
                  '',
                ),
              ],
            },
          ],
        },
        stringField('copyright', 'Copyright line', { max: 200 }),
        {
          name: 'designedBy',
          label: '"Designed by" credit',
          widget: 'object',
          collapsed: true,
          fields: [
            stringField('text', 'Lead-in text', { max: 40 }),
            stringField('name', 'Name', { max: 60 }),
            urlField('href', 'Link to', {
              required: false,
              hint: 'Leave empty while the link is not ready.',
            }),
            stringField('pending', 'Notice shown when clicked without a link', {
              required: false,
              max: 160,
            }),
          ],
        },
        linkField('photoCredits', 'Photo credits link'),
      ],
    },
    {
      name: 'cookie',
      label: 'Cookie banner',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('title', 'Heading', { max: 40 }),
        textField('text', 'Text', { max: 300 }),
        linkField('privacyLink', 'Privacy link'),
        stringField('note', 'Small note', { required: false, max: 120 }),
        stringField('necessary', 'Necessary cookies label', { max: 30 }),
        stringField('analytics', 'Analytics label', { max: 30 }),
        stringField('marketing', 'Marketing label', { max: 30 }),
        stringField('save', 'Save button', { max: 30 }),
        stringField('acceptAll', 'Accept all button', { max: 30 }),
      ],
    },
    {
      name: 'share',
      label: 'Share links (on donation sections)',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('label', 'Name of the share list (read by screen readers)', { max: 60 }),
        stringField('facebook', 'Facebook link text', { max: 40 }),
        stringField('x', 'X (Twitter) link text', { max: 40 }),
        stringField('whatsapp', 'WhatsApp link text', { max: 40 }),
      ],
    },
    {
      name: 'ui',
      label: 'Small interface texts',
      widget: 'object',
      collapsed: true,
      hint: 'Mostly read by screen readers and keyboard users.',
      fields: [
        stringField('skipLink', '"Skip to content" link', { max: 60 }),
        stringField('mainNavLabel', 'Name of the main menu', { max: 40 }),
        stringField('socialNavLabel', 'Name of the social links list', { max: 40 }),
        stringField('galleryClose', 'Gallery: close button', { max: 30 }),
        stringField('galleryPrevious', 'Gallery: previous button', { max: 30 }),
        stringField('galleryNext', 'Gallery: next button', { max: 30 }),
        stringField('postLink', 'Posts: name of the Instagram link', { max: 60 }),
        stringField('breadcrumbHome', 'Name of the home page in breadcrumbs', { max: 30 }),
        stringField('breadcrumbLabel', 'Breadcrumb label (read by screen readers)', { max: 40 }),
      ],
    },
    {
      name: 'notFound',
      label: '"Page not found" page',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('title', 'Browser tab title', { max: 80 }),
        stringField('heading', 'Heading', { max: 120 }),
        textField('body', 'Text', { max: 400 }),
        linkField('button', 'Button'),
      ],
    },
    {
      name: 'seo',
      label: 'Search engine defaults',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('titleTemplate', 'Title pattern', {
          max: 80,
          hint: '%s is replaced by each page title, e.g. "%s | RADIKAL".',
        }),
        stringField('defaultTitle', 'Default title', { max: 70 }),
        textField('defaultDescription', 'Default description', { max: 200 }),
        imageField('shareImage', 'Default picture when shared on social media'),
      ],
    },
  ];
}

/** Shop products, plans and journal articles: shared lists that several pages read. */
/** One sidebar entry that edits part of a data file (the file keeps every other key as it is). */
function dataFileCollection(
  name: string,
  label: string,
  description: string,
  file: string,
  fields: CmsField[],
) {
  return {
    name,
    label,
    description,
    files: [{ name, label, file, format: 'json', fields }],
  };
}

/** The shop's data lives in one file; each sidebar entry edits one part of it. */
function shopCollections() {
  const all = shopFields();
  const part = (...names: string[]) => all.filter((field) => names.includes(field.name));
  const file = 'content/shop.json';
  return [
    dataFileCollection(
      'bags',
      'Subscription bags',
      'The bags people can subscribe to, their plan lengths and wording.',
      file,
      part('bagImage', 'plans'),
    ),
    dataFileCollection(
      'products',
      'Products',
      'Every product in the shop: name, picture, short text and price.',
      file,
      part('products'),
    ),
    dataFileCollection(
      'productDefaults',
      'Product page defaults',
      'Wording shared by every product page.',
      file,
      part('defaults'),
    ),
    dataFileCollection(
      'shopCategories',
      'Shop categories',
      'The categories products are filed under.',
      file,
      part('categories'),
    ),
    dataFileCollection(
      'brands',
      'Partner brands',
      'The brands products are shown under.',
      file,
      part('brands'),
    ),
  ];
}

function lookbookCollection() {
  return dataFileCollection(
    'lookbooks',
    'Lookbook',
    'The picture stories on the Lookbook page.',
    'content/shop.json',
    shopFields().filter((field) => field.name === 'lookbooks'),
  );
}

function voiceCategoriesCollection() {
  return dataFileCollection(
    'voiceCategories',
    'Article categories',
    'The filters on Our Voice.',
    'content/voice.json',
    voiceFields().filter((field) => field.name === 'categories'),
  );
}

function voiceCollection() {
  return dataFileCollection(
    'voice',
    'Our Voice articles',
    'The stories, blog posts and news shown on Our Voice.',
    'content/voice.json',
    voiceFields().filter((field) => field.name !== 'categories'),
  );
}

/**
 * "Prices": every price on the site in one place, as in the design's dashboard. It edits the same
 * file as Products and Subscription bags but shows only the prices; names are shown for context.
 */
function pricesCollection() {
  // Both fields use the table widgets in public/admin/prices.js.
  const fields: CmsField[] = [
    {
      name: 'plans',
      label: 'Subscription bags (price per month)',
      widget: 'priceTable',
    },
    { name: 'products', label: 'Shop products', widget: 'productPrices' },
  ];
  return dataFileCollection(
    'prices',
    'Prices',
    'Every price on the site in one place: subscription bags and shop products.',
    'content/shop.json',
    fields,
  );
}

function shopFields(): CmsField[] {
  const listOf = (
    name: string,
    label: string,
    singular: string,
    summary: string,
    fields: CmsField[],
    extra: Record<string, unknown> = {},
  ): CmsField => ({
    name,
    label,
    label_singular: singular,
    widget: 'list',
    summary,
    collapsed: true,
    fields,
    ...extra,
  });
  return [
    listOf(
      'categories',
      'Product categories',
      'category',
      '{{fields.label}}',
      [
        idField(
          'id',
          'Short name (no spaces)',
          'Used inside links like /shop?category=bags. Do not change once products use it.',
        ),
        stringField('label', 'Name shown', { max: 40 }),
      ],
      { min: 1, max: 12 },
    ),
    listOf(
      'brands',
      'Brands',
      'brand',
      '{{fields.label}}',
      [
        idField('id', 'Short name (no spaces)', 'Do not change once products use it.'),
        stringField('label', 'Name shown', { max: 60 }),
      ],
      { min: 1, max: 20 },
    ),
    imageField('bagImage', 'Picture of the subscription bag'),
    {
      name: 'plans',
      label: 'Subscription plans',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('cadence', 'How often a bag arrives', { max: 40 }),
        stringField('cta', 'Add-to-cart button', { max: 40 }),
        stringField('interestLabel', 'Register-interest button', { max: 40 }),
        stringField('tbcLabel', 'Text shown when a price is not set', { max: 60 }),
        listOf(
          'terms',
          'Plan lengths',
          'length',
          '{{fields.label}}',
          [
            num('months', 'Months', 1, { value_type: 'int', max: 36 }),
            stringField('label', 'Name shown', { max: 40 }),
            stringField('billing', 'Billing note', { required: false, max: 40 }),
            stringField('commitment', 'Commitment text', { max: 80 }),
          ],
          { min: 1, max: 6 },
        ),
        listOf(
          'tiers',
          'Bags you can subscribe to',
          'bag',
          '{{fields.name}}',
          [
            idField('id', 'Short name (no spaces)', 'e.g. everyday'),
            stringField('name', 'Name', { max: 40 }),
            stringField('contents', 'What is inside', { max: 160 }),
            stringField('clutch', 'Clutch line', { max: 120 }),
            stringField('note', 'Note under the plan cards', { max: 300 }),
            listOf(
              'prices',
              'Monthly price per plan length',
              'price',
              '{{fields.months}} months: {{fields.price}}',
              [
                num('months', 'Plan length in months', 1, { value_type: 'int', max: 36 }),
                num('price', 'Monthly price (US dollars)', 0),
              ],
              { required: false, default: [], collapsed: false },
            ),
          ],
          { min: 1, max: 4 },
        ),
      ],
    },
    listOf(
      'products',
      'Products',
      'product',
      '{{fields.name}}',
      [
        idField(
          'id',
          'Short name for the address',
          'The product page is /product/this-name. Do not change once the product is live.',
        ),
        stringField('name', 'Name', { max: 80 }),
        stringField('category', 'Category (short name)', { max: 40 }),
        stringField('brand', 'Brand (short name)', { max: 60 }),
        num('price', 'Price (US dollars)', 0),
        num('order', 'Position (higher is newer)', 1, { value_type: 'int' }),
        bool('featured', 'Featured'),
        bool('named', 'Named in RADIKAL copy (not a sample)'),
        bool('sample', 'Sample listing only'),
        stringField('short', 'Short description', { required: false, max: 300 }),
        stringField('ingredientNote', 'Ingredients note', { required: false, max: 200 }),
        imageField('image', 'Product picture'),
        imageField('photo', 'Lifestyle photo (third in the gallery)'),
      ],
      { min: 1, max: 200 },
    ),
    {
      name: 'defaults',
      label: 'Product page texts',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('sizePending', 'Size not set', { max: 80 }),
        stringField('descriptionPending', 'Description not set', { max: 300 }),
        stringField('sampleListing', 'Sample listing note', { max: 300 }),
        stringField('uprootNote', 'Uproot note', { max: 400 }),
        {
          name: 'promises',
          label: 'Promises',
          widget: 'list',
          max: 8,
          field: stringField('promise', 'Promise', { max: 160 }),
        },
      ],
    },
    listOf(
      'lookbooks',
      'Lookbooks',
      'lookbook',
      '{{fields.title}}',
      [
        idField('id', 'Short name (no spaces)', 'Used in /lookbook#name.'),
        stringField('title', 'Title', { max: 80 }),
        imageField('photo', 'Photo'),
        imageField('photo2', 'Second photo'),
        stringField('text', 'Text', { max: 400 }),
        {
          name: 'products',
          label: 'Products shown (short names)',
          widget: 'list',
          min: 1,
          max: 6,
          field: stringField('product', 'Product', { max: 80 }),
        },
      ],
      { required: false, default: [], max: 12 },
    ),
  ];
}

function voiceFields(): CmsField[] {
  return [
    {
      name: 'categories',
      label: 'Categories',
      label_singular: 'category',
      widget: 'list',
      summary: '{{fields.label}}',
      collapsed: true,
      min: 1,
      max: 8,
      fields: [
        idField('id', 'Short name (no spaces)', 'Do not change once articles use it.'),
        stringField('label', 'Name shown', { max: 60 }),
        selectField('icon', 'Icon', ICONS, 'pen'),
      ],
    },
    {
      name: 'articles',
      label: 'Articles',
      label_singular: 'article',
      widget: 'list',
      summary: '{{fields.title}}',
      collapsed: true,
      min: 1,
      max: 200,
      fields: [
        idField('id', 'Short name for the address', 'The article is /article/this-name.'),
        {
          name: 'cat',
          label: 'Category (short name)',
          widget: 'voiceCategory',
          required: false,
          default: 'blog',
          hint: 'Options come from the Article categories collection.',
        },
        stringField('title', 'Title', { max: 160 }),
        {
          name: 'date',
          label: 'Date (YYYY-MM-DD)',
          widget: 'string',
          pattern: ['^\\d{4}-\\d{2}-\\d{2}$', 'Use a date like 2020-10-12'],
        },
        num('read', 'Minutes to read', 1, { value_type: 'int', max: 60 }),
        imageField('image', 'Picture'),
        bool('featured', 'Show as the featured story'),
        bool('sample', 'Sample article (shows the sample notice)'),
        stringField('basedOn', 'Where the text comes from', { required: false, max: 200 }),
        textField('excerpt', 'Short summary', { max: 400 }),
        markdownField('body', 'Article', { max: 20000 }),
      ],
    },
    textField('sampleNote', 'Notice under sample articles', { max: 300 }),
    textField('basedOnNote', 'Notice under articles based on a source', {
      max: 300,
      hint: 'Write {source} where the source name should appear.',
    }),
  ];
}
