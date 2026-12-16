/**
 * Routing when the content manager has its own domain (`NEXT_PUBLIC_ADMIN_URL`, e.g.
 * `https://admin.radikal.co` or a free `radikal-admin.vercel.app` domain added to the same
 * Vercel project). One deployment answers on both hosts; these rules keep them apart:
 *
 * - admin host: `/` opens the CMS, public pages redirect to the site (no duplicate content),
 *   every response carries `X-Robots-Tag: noindex` and robots.txt disallows everything;
 * - site host: `/admin` redirects to the admin host, so there is one place to log in.
 *
 * With no separate admin domain (the default) there are no extra rules and /admin works on the
 * site as before. Pure functions with relative imports only: next.config.ts imports this.
 */

interface HostCondition {
  type: 'host';
  value: string;
}

interface Redirect {
  source: string;
  destination: string;
  permanent: false;
  has?: HostCondition[];
  missing?: HostCondition[];
}

interface Rewrite {
  source: string;
  destination: string;
  has: HostCondition[];
}

interface HeaderRule {
  source: string;
  has: HostCondition[];
  headers: { key: string; value: string }[];
}

export interface AdminHostRules {
  redirects: Redirect[];
  /** Run before files and pages, so they can replace robots.txt on the admin host. */
  rewrites: Rewrite[];
  headers: HeaderRule[];
}

/** Paths the admin host must keep serving itself (the CMS, its preview, assets, login). */
const ADMIN_HOST_PATHS = [
  'admin',
  'team-inbox',
  'api',
  'cms-preview',
  '_next',
  'images',
  'videos',
  'favicon\\.ico',
  'icon\\.png',
  'apple-icon\\.png',
  'robots\\.txt',
  'admin-robots\\.txt',
];

/** File served as robots.txt on the admin host: crawl nothing. */
export const ADMIN_ROBOTS_PATH = '/admin-robots.txt';

/** The extra rules, or none when the admin is on the site's own domain. */
export function adminHostRules(siteUrl: string, adminUrl: string): AdminHostRules {
  const site = new URL(siteUrl);
  const admin = new URL(adminUrl);
  if (admin.host === site.host) return { redirects: [], rewrites: [], headers: [] };

  const onAdmin: HostCondition[] = [{ type: 'host', value: admin.hostname }];
  const keep = ADMIN_HOST_PATHS.join('|');

  return {
    redirects: [
      { source: '/', destination: '/admin', permanent: false, has: onAdmin },
      {
        source: `/:path((?!(?:${keep})(?:/|$)).+)`,
        destination: `${site.origin}/:path`,
        permanent: false,
        has: onAdmin,
      },
      {
        source: '/admin',
        destination: `${admin.origin}/admin`,
        permanent: false,
        missing: onAdmin,
      },
      // The editor's session only works on the admin host.
      {
        source: '/team-inbox',
        destination: `${admin.origin}/team-inbox`,
        permanent: false,
        missing: onAdmin,
      },
      {
        source: '/admin/:path*',
        destination: `${admin.origin}/admin`,
        permanent: false,
        missing: onAdmin,
      },
    ],
    rewrites: [{ source: '/robots.txt', destination: ADMIN_ROBOTS_PATH, has: onAdmin }],
    headers: [
      {
        source: '/:path*',
        has: onAdmin,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' }],
      },
    ],
  };
}
