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

  it('treats every JSON file in content/pages as a page editors can add to', () => {
    const pages = config.collections[1];
    expect(pages).toMatchObject({
      folder: 'content/pages',
      format: 'json',
      extension: 'json',
      create: true,
      delete: false,
      identifier_field: 'title',
    });
    const sections = pages.fields.find((field) => field.name === 'sections');
    expect(sections).toMatchObject({ widget: 'list', typeKey: 'type' });
  });

  it('logs in on the admin domain when the CMS has its own, while View Live stays on the site', () => {
    const split = buildCmsConfig({
      repo: 'radikal/radikal-website',
      branch: 'main',
      siteUrl: 'https://radikal.co',
      adminUrl: 'https://admin.radikal.co',
    });
    expect(split.backend.base_url).toBe('https://admin.radikal.co');
    expect(split.site_url).toBe('https://radikal.co');
    expect(split.display_url).toBe('https://radikal.co');
  });

  it('rejects a malformed repository name', () => {
    expect(() =>
      buildCmsConfig({ repo: 'not a repo', branch: 'main', siteUrl: 'https://x.y' }),
    ).toThrow(/owner\/name/);
  });
});
