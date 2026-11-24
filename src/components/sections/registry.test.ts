import { describe, expect, it } from 'vitest';
import type { z } from 'zod';

import { buildCmsConfig } from '@/lib/cms/config';
import { SECTION_BLOCKS } from '@/lib/cms/sections';
import { sectionSchema } from '@/lib/content/schemas';

import { SECTION_REGISTRY } from './registry';

const schemaTypes = sectionSchema.options.map((option) => option.shape.type.value).sort();

describe('section registry', () => {
  it('has exactly one component per section type in the schema', () => {
    expect(Object.keys(SECTION_REGISTRY).sort()).toEqual(schemaTypes);
    for (const component of Object.values(SECTION_REGISTRY)) {
      expect(typeof component).toBe('function');
    }
  });

  it('has exactly one CMS block per section type', () => {
    expect(Object.keys(SECTION_BLOCKS).sort()).toEqual(schemaTypes);
  });

  it.each(sectionSchema.options.map((option) => [option.shape.type.value, option] as const))(
    'CMS block "%s" offers a field for every schema field',
    (type, option) => {
      const schemaKeys = Object.keys((option as z.ZodObject).shape)
        .filter((key) => key !== 'type')
        .sort();
      const cmsKeys = SECTION_BLOCKS[type].fields.map((field) => field.name).sort();
      expect(cmsKeys).toEqual(schemaKeys);
    },
  );
});

describe('buildCmsConfig', () => {
  const config = buildCmsConfig({
    repo: 'radikal/radikal-website',
    branch: 'main',
    siteUrl: 'https://radikal.co',
    pages: [
      { slug: 'home', title: 'Home' },
      { slug: 'faq', title: 'FAQ' },
    ],
  });

  it('uses the GitHub backend with the self-hosted auth endpoint', () => {
    expect(config.backend).toMatchObject({
      name: 'github',
      repo: 'radikal/radikal-website',
      branch: 'main',
      base_url: 'https://radikal.co',
      auth_endpoint: 'api/auth',
    });
    expect(config).not.toHaveProperty('publish_mode');
    expect(config.local_backend).toBe(true);
    expect(config.media_folder).toBe('public/images');
    expect(config.public_folder).toBe('/images');
  });

  it('maps each page to its JSON file with a variable-type section list', () => {
    const pages = config.collections[1];
    expect(pages?.files.map((file) => file.file)).toEqual([
      'content/pages/home.json',
      'content/pages/faq.json',
    ]);
    const sections = pages?.files[0]?.fields.find((field) => field.name === 'sections');
    expect(sections).toMatchObject({ widget: 'list', typeKey: 'type' });
  });

  it('rejects a malformed repository name', () => {
    expect(() =>
      buildCmsConfig({ repo: 'not a repo', branch: 'main', siteUrl: 'https://x.y', pages: [] }),
    ).toThrow(/owner\/name/);
  });
});
