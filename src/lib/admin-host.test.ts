import { describe, expect, it } from 'vitest';

import { adminHostRules } from './admin-host';
import { resolveAdminUrl } from './site-url';

/** The path-to-regexp source of the "public pages leave the admin host" rule, as a RegExp. */
function publicPathPattern(source: string): RegExp {
  const inner = /^\/:path\((.*)\)$/.exec(source)?.[1] ?? '';
  return new RegExp(`^/${inner}$`);
}

describe('adminHostRules', () => {
  it('adds nothing when the admin is on the site itself', () => {
    expect(adminHostRules('https://radikal.co', 'https://radikal.co')).toEqual({
      redirects: [],
      rewrites: [],
      headers: [],
    });
  });

  const rules = adminHostRules('https://radikal.co', 'https://admin.radikal.co');
  const onAdmin = [{ type: 'host', value: 'admin.radikal.co' }];

  it('opens the CMS at the root of the admin domain', () => {
    expect(rules.redirects).toContainEqual({
      source: '/',
      destination: '/admin',
      permanent: false,
      has: onAdmin,
    });
  });

  it('sends public pages on the admin domain to the site (no duplicate content)', () => {
    const rule = rules.redirects.find((r) => r.destination === 'https://radikal.co/:path');
    expect(rule?.has).toEqual(onAdmin);
    const pattern = publicPathPattern(rule?.source ?? '');
    for (const page of ['/our-story', '/faq', '/sitemap.xml', '/administration']) {
      expect(pattern.test(page), page).toBe(true);
    }
    for (const kept of [
      '/admin',
      '/admin/config.yml',
      '/api/auth',
      '/cms-preview',
      '/robots.txt',
    ]) {
      expect(pattern.test(kept), kept).toBe(false);
    }
    expect(pattern.test('/_next/image')).toBe(false);
    expect(pattern.test('/images/a.jpg')).toBe(false);
  });

  it('sends /admin on the site to the admin domain', () => {
    expect(rules.redirects).toContainEqual({
      source: '/admin',
      destination: 'https://admin.radikal.co/admin',
      permanent: false,
      missing: onAdmin,
    });
  });

  it('keeps everything on the admin domain out of search engines', () => {
    expect(rules.headers[0]).toMatchObject({ source: '/:path*', has: onAdmin });
    expect(rules.headers[0]?.headers[0]?.value).toContain('noindex');
    expect(rules.rewrites).toEqual([
      { source: '/robots.txt', destination: '/admin-robots.txt', has: onAdmin },
    ]);
  });
});

describe('resolveAdminUrl', () => {
  it('uses NEXT_PUBLIC_ADMIN_URL, else the site', () => {
    expect(
      resolveAdminUrl({
        NEXT_PUBLIC_ADMIN_URL: 'https://radikal-admin.vercel.app/',
        NEXT_PUBLIC_SITE_URL: 'https://radikal.co',
      }),
    ).toBe('https://radikal-admin.vercel.app');
    expect(resolveAdminUrl({ NEXT_PUBLIC_SITE_URL: 'https://radikal.co' })).toBe(
      'https://radikal.co',
    );
  });
});
