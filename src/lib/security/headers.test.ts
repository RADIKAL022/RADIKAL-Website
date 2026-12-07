import { describe, expect, it } from 'vitest';

import { LEGACY_SLUGS, legacyRedirects } from '../redirects';
import { adminCsp, securityHeaders, siteCsp } from './headers';

describe('Content-Security-Policy', () => {
  it('site: no third-party origins, no framing, no eval in production', () => {
    const csp = siteCsp();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/https?:\/\//);
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('site: allows eval only in development (React refresh)', () => {
    expect(siteCsp({ dev: true })).toContain("'unsafe-eval'");
  });

  it('admin: allows Decap, GitHub, and local draft backups without broad sources', () => {
    const csp = adminCsp();
    expect(csp).toContain("script-src 'self' https://unpkg.com");
    expect(csp).toContain("connect-src 'self' blob: https://api.github.com");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('localhost');
    expect(csp).not.toMatch(/\s\*(\s|;|$)/);
    expect(adminCsp({ localCms: true })).toContain('http://localhost:8081');
  });
});

describe('securityHeaders', () => {
  const rules = securityHeaders();
  const find = (source: string) => rules.find((rule) => rule.source === source);

  it('sends HSTS, nosniff, referrer and permissions policies everywhere', () => {
    const keys = find('/:path*')?.headers.map((header) => header.key) ?? [];
    expect(keys).toEqual(
      expect.arrayContaining([
        'Strict-Transport-Security',
        'X-Content-Type-Options',
        'Referrer-Policy',
        'Permissions-Policy',
        'X-Frame-Options',
      ]),
    );
  });

  it('keeps /admin out of search engines and the site CSP off /admin and /api', () => {
    expect(find('/admin')?.headers).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex, nofollow',
    });
    const siteRule = rules.find((rule) =>
      rule.headers.some((header) => header.value === siteCsp()),
    );
    const matcher = new RegExp(`^${siteRule?.source ?? ''}$`);
    expect(matcher.test('/our-story')).toBe(true);
    expect(matcher.test('/admin')).toBe(false);
    expect(matcher.test('/api/auth')).toBe(false);
  });

  it('lets only this origin frame the CMS live preview; other pages refuse framing', () => {
    expect(siteCsp()).toContain("frame-ancestors 'none'");
    const preview = find('/cms-preview')?.headers ?? [];
    expect(preview).toContainEqual({
      key: 'Content-Security-Policy',
      value: siteCsp({ embeddable: true }),
    });
    expect(siteCsp({ embeddable: true })).toContain("frame-ancestors 'self'");
    expect(preview).toContainEqual({ key: 'X-Frame-Options', value: 'SAMEORIGIN' });
    expect(preview).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
    // The preview rule comes after the site rule, so its values win.
    const order = rules.map((rule) => rule.source);
    expect(order.indexOf('/cms-preview')).toBeGreaterThan(order.indexOf('/:path*'));
  });
});

describe('legacyRedirects', () => {
  it('redirects every old Wix slug permanently, with and without /radikal', () => {
    const rules = legacyRedirects();
    expect(rules).toContainEqual({
      source: '/s-projects-side-by-side',
      destination: '/our-solutions',
      permanent: true,
    });
    expect(rules).toContainEqual({
      source: '/radikal/blank-1',
      destination: '/accessibility-statement',
      permanent: true,
    });
    expect(rules).toHaveLength(Object.keys(LEGACY_SLUGS).length * 2 + 2);
  });
});
