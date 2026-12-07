/**
 * HTTP security headers, applied in `next.config.ts`.
 *
 * Three policies:
 * - the public site: static pages, no third-party scripts or embeds;
 * - `/admin`: Decap CMS, which loads its bundle from unpkg (pinned + SRI) and talks to the
 *   GitHub API;
 * - `/api/*`: the OAuth routes, which set their own CSP per response (nonce-based).
 */

export const DECAP_CDN_ORIGIN = 'https://unpkg.com';

interface Header {
  key: string;
  value: string;
}

interface HeaderRule {
  source: string;
  headers: Header[];
}

type Directives = Record<string, readonly string[]>;

/** Serialises CSP directives into a header value. */
export function serializeCsp(directives: Directives): string {
  return Object.entries(directives)
    .map(([name, values]) => (values.length > 0 ? `${name} ${values.join(' ')}` : name))
    .join('; ');
}

/**
 * CSP for public pages. `'unsafe-inline'` for scripts is required because every page is
 * statically generated: Next.js inlines its hydration data, and nonces would force dynamic
 * rendering. Risk is low: there is no user-generated HTML (CMS Markdown is rendered as React
 * elements) and no third-party script is allowed. `embeddable` lets pages of this origin frame
 * the page (only the CMS live preview at `/cms-preview` uses it); everything else refuses framing.
 */
export function siteCsp({ dev = false, embeddable = false } = {}): string {
  return serializeCsp({
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'media-src': ["'self'"],
    'connect-src': ["'self'", ...(dev ? ['ws:'] : [])],
    'frame-src': ["'none'"],
    'frame-ancestors': [embeddable ? "'self'" : "'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'manifest-src': ["'self'"],
    ...(dev ? {} : { 'upgrade-insecure-requests': [] }),
  });
}

/**
 * CSP for Decap CMS at `/admin`: only what Decap needs. Its bundle comes from unpkg (exact
 * version, SRI-checked); it calls the GitHub REST/GraphQL API, shows avatars and repository
 * images from GitHub, uses inline styles (emotion), `blob:` previews and an `about:blank`
 * preview iframe. `localhost:8081` is the local `decap-server`, allowed only in builds that are
 * not Vercel deployments (local development, local production builds, CI).
 */
export function adminCsp({ localCms = false } = {}): string {
  return serializeCsp({
    'default-src': ["'self'"],
    'script-src': ["'self'", DECAP_CDN_ORIGIN],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      'https://avatars.githubusercontent.com',
      'https://raw.githubusercontent.com',
    ],
    'media-src': ["'self'", 'blob:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      'blob:',
      'https://api.github.com',
      ...(localCms ? ['http://localhost:8081'] : []),
    ],
    'frame-src': ["'self'", 'blob:'],
    'child-src': ["'self'", 'blob:'],
    'worker-src': ["'self'", 'blob:'],
    'frame-ancestors': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  });
}

/** Headers shared by every response. */
export function baseHeaders(): Header[] {
  return [
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value:
        'accelerometer=(), autoplay=(self), camera=(), display-capture=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=(), browsing-topics=()',
    },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  ];
}

/** All header rules for `next.config.ts`. Later rules override earlier ones per key. */
export function securityHeaders({ dev = false, localCms = false } = {}): HeaderRule[] {
  return [
    { source: '/:path*', headers: baseHeaders() },
    {
      // Every route except /admin and /api.
      source: '/((?!admin|api/).*)',
      headers: [
        { key: 'Content-Security-Policy', value: siteCsp({ dev }) },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      ],
    },
    {
      // The CMS live preview: framed by /admin (same origin only), never indexed or cached.
      source: '/cms-preview',
      headers: [
        { key: 'Content-Security-Policy', value: siteCsp({ dev, embeddable: true }) },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    },
    {
      source: '/admin/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: adminCsp({ localCms }) },
        // Decap opens the GitHub login in a popup and needs to keep a handle on it.
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    },
    {
      source: '/admin',
      headers: [
        { key: 'Content-Security-Policy', value: adminCsp({ localCms }) },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    },
    {
      source: '/api/:path*',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ],
    },
  ];
}
