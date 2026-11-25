import type { NextConfig } from 'next';

import { adminHostRules } from './src/lib/admin-host';
import { legacyRedirects } from './src/lib/redirects';
import { securityHeaders } from './src/lib/security/headers';
import { resolveAdminUrl, resolveSiteUrl } from './src/lib/site-url';

const dev = process.env.NODE_ENV === 'development';
// The Decap local backend (localhost:8081) is reachable from /admin only outside Vercel.
const localCms = process.env.VERCEL !== '1';
// Extra routing when the content manager has its own domain (NEXT_PUBLIC_ADMIN_URL).
const adminHost = adminHostRules(resolveSiteUrl(process.env), resolveAdminUrl(process.env));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Inline the (small) stylesheet so it does not block the first paint.
    inlineCss: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Photos are served at quality 60: visually clean in AVIF/WebP, ~30% lighter than the default 75.
    qualities: [60],
    // Content images are large originals; cap generated widths to what layouts need.
    deviceSizes: [360, 640, 828, 1080, 1280, 1600, 1920],
    imageSizes: [64, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  headers() {
    return Promise.resolve([...securityHeaders({ dev, localCms }), ...adminHost.headers]);
  },
  redirects() {
    return Promise.resolve([...adminHost.redirects, ...legacyRedirects()]);
  },
  rewrites() {
    return Promise.resolve({
      // On the admin domain robots.txt says "crawl nothing" (checked before pages and files).
      beforeFiles: adminHost.rewrites,
      // Decap CMS is a static page in public/admin; serve it at /admin and /admin/.
      afterFiles: [
        { source: '/admin', destination: '/admin/index.html' },
        { source: '/admin/', destination: '/admin/index.html' },
      ],
      fallback: [],
    });
  },
};

export default nextConfig;
