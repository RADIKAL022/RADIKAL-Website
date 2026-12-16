import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { pageSchema, sectionSchema, siteSchema } from '@/lib/content/schemas';

import { buildCmsConfig } from './config';
import type { CmsField } from './fields';
import { SECTION_BLOCKS } from './sections';

/** Strips optional/default/preprocess wrappers to reach the underlying schema. */
function unwrap(schema: z.ZodType): z.ZodType {
  let current = schema;
  for (;;) {
    const def = current._zod.def as { type: string; innerType?: z.ZodType; out?: z.ZodType };
    if ((def.type === 'optional' || def.type === 'default') && def.innerType) {
      current = def.innerType;
    } else if (def.type === 'pipe' && def.out) {
      current = def.out;
    } else {
      return current;
    }
  }
}

/**
 * Lists every editable leaf path in a zod schema and in the matching Decap fields, so the
 * test fails if content exists that the CMS cannot edit (or the CMS writes unknown keys).
 */
function schemaPaths(schema: z.ZodType, prefix = ''): string[] {
  const inner = unwrap(schema);
  const def = inner._zod.def as {
    type: string;
    shape?: Record<string, z.ZodType>;
    element?: z.ZodType;
  };
  if (def.type === 'object' && def.shape) {
    return Object.entries(def.shape).flatMap(([key, value]) =>
      schemaPaths(value, prefix ? `${prefix}.${key}` : key),
    );
  }
  if (def.type === 'array' && def.element) {
    const element = unwrap(def.element)._zod.def as { type: string };
    return element.type === 'object' ? schemaPaths(def.element, `${prefix}[]`) : [`${prefix}[]`];
  }
  return [prefix];
}

function cmsPaths(fields: readonly CmsField[], prefix = ''): string[] {
  return fields.flatMap((field) => {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    const nested = field.fields as CmsField[] | undefined;
    if (field.widget === 'object' && nested) return cmsPaths(nested, path);
    if (field.widget === 'list' && nested) return cmsPaths(nested, `${path}[]`);
    if (field.widget === 'list') return [`${path}[]`];
    return [path];
  });
}

const config = buildCmsConfig({
  siteUrl: 'https://radikal.co',
});

const pagesCollection = config.collections.find((collection) => collection.name === 'pages');
if (!pagesCollection || !('fields' in pagesCollection)) throw new Error('pages collection missing');

describe('CMS fields cover the whole content model', () => {
  it('site settings, main menu and footer together: one CMS field per site.json value', () => {
    const fields = ['settings', 'nav', 'footer'].flatMap((name) => {
      const collection = config.collections.find((entry) => entry.name === name);
      return (collection && 'files' in collection ? collection.files[0]?.fields : undefined) ?? [];
    });
    expect(cmsPaths(fields).sort()).toEqual(schemaPaths(siteSchema).sort());
  });

  it('pages: title and SEO fields match the page schema', () => {
    const fields = pagesCollection.fields.filter((field) => field.name !== 'sections');
    const expected = schemaPaths(pageSchema).filter((path) => !path.startsWith('sections'));
    expect(cmsPaths(fields).sort()).toEqual(expected.sort());
  });

  it.each(sectionSchema.options.map((option) => [option.shape.type.value, option] as const))(
    'section "%s": every nested field is editable',
    (type, option) => {
      const expected = schemaPaths(option).filter((path) => path !== 'type');
      expect(cmsPaths(SECTION_BLOCKS[type].fields).sort()).toEqual(expected.sort());
    },
  );
});

describe('generated config', () => {
  it('opens the admin on the Pages collection', () => {
    expect(config.collections[0].name).toBe('pages');
  });

  it('uses the dynamic category widget for Our Voice articles', () => {
    const voice = config.collections.find((collection) => collection.name === 'voice');
    if (!voice || !('files' in voice)) throw new Error('voice collection missing');
    const articles = voice.files[0]?.fields.find((field) => field.name === 'articles');
    const articleFields = articles?.fields as CmsField[] | undefined;
    const category = articleFields?.find((field) => field.name === 'cat');

    expect(category).toMatchObject({
      label: 'Category (short name)',
      widget: 'voiceCategory',
      default: 'blog',
      required: false,
      hint: 'Options come from the Article categories collection.',
    });
  });

  it('allows existing text blocks to leave defaulted layout fields unset', () => {
    const choices = SECTION_BLOCKS.textBlock.fields.filter((field) => field.widget === 'select');
    expect(choices.map(({ name, required }) => [name, required])).toEqual([
      ['imagePosition', false],
      ['layout', false],
      ['imageFit', false],
      ['align', false],
      ['buttonStyle', false],
      ['tone', false],
    ]);
  });

  it('leaves the hero layout optional so new pages can use its schema default', () => {
    const presentation = SECTION_BLOCKS.hero.fields.find((field) => field.name === 'presentation');
    expect(presentation).toMatchObject({ default: 'standard', required: false });
  });

  it('keeps fields inside optional images optional', () => {
    const seo = pagesCollection.fields.find((field) => field.name === 'seo');
    const image = seo?.fields as CmsField[] | undefined;
    const shareImage = image?.find((field) => field.name === 'image');
    const imageChildren = Array.isArray(shareImage?.fields)
      ? (shareImage.fields as CmsField[])
      : [];

    expect(shareImage?.required).toBe(false);
    expect(imageChildren.map((field) => field.required)).toEqual([false, false]);
  });

  it('is plain JSON (and therefore valid YAML for Decap)', () => {
    expect(JSON.parse(JSON.stringify(config))).toEqual(config);
  });

  it('never includes secrets', () => {
    const text = JSON.stringify(config);
    expect(text).not.toMatch(/client_secret|GITHUB_CLIENT_SECRET/i);
  });

  it('uses the same-origin D1/R2 proxy backend without local Git storage', () => {
    expect(config.backend).toEqual({
      name: 'proxy',
      proxy_url: '/api/cms/proxy',
    });
    expect(config).not.toHaveProperty('local_backend');
  });
});
