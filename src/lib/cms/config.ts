import {
  type CmsField,
  imageField,
  linkField,
  stringField,
  textField,
  urlField,
} from './fields.ts';
import { SECTION_BLOCKS } from './sections.ts';

export interface CmsConfigInput {
  /** GitHub repository as `owner/name`. */
  repo: string;
  branch: string;
  /** Public origin, e.g. `https://radikal.co`: "View Live" links point here. */
  siteUrl: string;
  /** Origin the CMS is used from (its own domain, or the site): the GitHub login runs here. */
  adminUrl?: string;
}

const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

/**
 * Builds the Decap CMS configuration. The result is written to `public/admin/config.yml` at
 * build time by `scripts/generate-cms-config.ts`, so the repository owner and domain live only
 * in environment variables.
 */
export function buildCmsConfig({ repo, branch, siteUrl, adminUrl = siteUrl }: CmsConfigInput) {
  if (!REPO_PATTERN.test(repo)) {
    throw new Error(`GITHUB_REPO must look like "owner/name", got "${repo}"`);
  }
  return {
    backend: {
      name: 'github',
      repo,
      branch,
      base_url: adminUrl,
      auth_endpoint: 'api/auth',
      commit_messages: {
        update: 'content: update {{collection}} "{{slug}}"',
        uploadMedia: 'content: upload "{{path}}"',
        deleteMedia: 'content: delete "{{path}}"',
      },
    },
    // Used only when the CMS runs on localhost with `npm run cms:server`.
    local_backend: true,
    locale: 'en',
    site_url: siteUrl,
    display_url: siteUrl,
    logo_url: '/images/radikal-logo.png',
    media_folder: 'public/images',
    public_folder: '/images',
    slug: { encoding: 'ascii', clean_accents: true, sanitize_replacement: '-' },
    // A tuple, so each collection keeps its own shape (files vs folder) for callers and tests.
    collections: [siteCollection(), pagesCollection()] as const,
  };
}

function siteCollection() {
  return {
    name: 'settings',
    label: 'Site settings',
    description: 'Logo, menu, footer, contact details and social links shared by every page.',
    editor: { preview: false },
    files: [
      {
        name: 'site',
        label: 'Site settings',
        file: 'content/site.json',
        format: 'json',
        fields: siteFields(),
      },
    ],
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
    label: 'Pages',
    label_singular: 'page',
    description:
      'Every page of the website. Open one to edit it, or click "New page" to add one; then link it from Site settings → Main menu.',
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
      types: Object.values(SECTION_BLOCKS),
    },
  ];
}

function siteFields(): CmsField[] {
  return [
    stringField('name', 'Organisation name', { max: 60 }),
    textField('tagline', 'Tagline', {
      max: 200,
      hint: 'Used by search engines to describe the organisation.',
    }),
    imageField('logo', 'Logo'),
    {
      name: 'header',
      label: 'Header',
      widget: 'object',
      collapsed: true,
      fields: [
        stringField('menuLabel', 'Menu button text', { max: 30 }),
        stringField('closeMenuLabel', 'Close menu button text', { max: 30 }),
        linkField('button', 'Header button'),
      ],
    },
    {
      name: 'menu',
      label: 'Main menu',
      label_singular: 'menu group',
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
        {
          name: 'children',
          label: 'Links in this group',
          label_singular: 'link',
          widget: 'list',
          required: false,
          default: [],
          summary: '{{fields.label}}',
          max: 10,
          fields: linkField('link', 'Link').fields,
        },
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
          pattern: ['^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$', 'Enter a valid email address'],
        },
        stringField('location', 'Location', { max: 120 }),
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
          pattern: ['^https://\\S+$', 'Must start with https://'],
        },
      ],
    },
    {
      name: 'footer',
      label: 'Footer',
      widget: 'object',
      collapsed: true,
      fields: [
        {
          name: 'groups',
          label: 'Link columns',
          label_singular: 'column',
          widget: 'list',
          summary: '{{fields.title}}',
          max: 6,
          fields: [
            stringField('title', 'Column heading', { max: 60 }),
            {
              name: 'links',
              label: 'Links',
              label_singular: 'link',
              widget: 'list',
              summary: '{{fields.label}}',
              max: 12,
              fields: linkField('link', 'Link').fields,
            },
          ],
        },
        {
          name: 'legalLinks',
          label: 'Legal links',
          label_singular: 'link',
          widget: 'list',
          summary: '{{fields.label}}',
          max: 8,
          fields: linkField('link', 'Link').fields,
        },
        stringField('copyright', 'Copyright line', { max: 200 }),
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
        stringField('legalNavLabel', 'Name of the legal links list', { max: 40 }),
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
