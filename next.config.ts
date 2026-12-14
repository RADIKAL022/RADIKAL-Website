import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import type { NextConfig } from 'next';

import { adminHostRules } from './src/lib/admin-host';
import { legacyRedirects } from './src/lib/redirects';
import { securityHeaders } from './src/lib/security/headers';
import { resolveAdminUrl, resolveSiteUrl } from './src/lib/site-url';

const dev = process.env.NODE_ENV === 'development';
export default async function nextConfig(): Promise<NextConfig> {
  if (dev) {
    await initOpenNextCloudflareForDev({ environment: 'local' });
  }
  // The Decap local backend (localhost:8081) is reachable from /admin only outside Vercel.
  const localCms = process.env.VERCEL !== '1';
  // Extra routing when the content manager has its own domain (NEXT_PUBLIC_ADMIN_URL).
  const adminHost = adminHostRules(resolveSiteUrl(process.env), resolveAdminUrl(process.env));

  return {
    reactStrictMode: true,
    poweredByHeader: false,
    experimental: {
      // Inline the (small) stylesheet so it does not block the first paint.
      inlineCss: true,
      // Next 16.4 Turbopack can repeatedly reload App Router iframes after an API route is
      // compiled before the browser reconnects to HMR. Keep the persistent dev cache off until
      // that upstream restart-loop regression is fixed; production builds are unaffected.
      turbopackFileSystemCacheForDev: false,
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
        // OpenNext resolves Worker assets after these rewrites, including the Decap HTML file.
        beforeFiles: [
          ...adminHost.rewrites,
          { source: '/admin', destination: '/admin/index.html' },
          { source: '/admin/', destination: '/admin/index.html' },
        ],
        afterFiles: [],
        fallback: [],
      });
    },
  };
}
