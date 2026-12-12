import './globals.css';
import './prototype.css';

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SkipLink } from '@/components/layout/SkipLink';
import { SiteProviders } from '@/components/proto/SiteProviders';
import { JsonLd } from '@/components/ui/JsonLd';
import { getShop, getSite } from '@/lib/content/runtime-loader';
import { buildShopMenu } from '@/lib/content/shop-menu';
import { poppins } from '@/lib/fonts';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: site.seo.defaultTitle, template: site.seo.titleTemplate },
    description: site.seo.defaultDescription,
    applicationName: site.name,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: '#fcf8ec', // matches the cream background; metadata cannot read CSS variables
  width: 'device-width',
  initialScale: 1,
};

/**
 * Runs before the page paints: marks the page as script-enabled (so content can fade in) and, if the
 * page scripts have not started after three seconds, shows everything instead of leaving it hidden.
 */
const EARLY_SCRIPT = `document.documentElement.classList.add('js');setTimeout(function(){if(!document.documentElement.hasAttribute('data-ready'))document.documentElement.classList.add('reveal-fallback')},3000)`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [site, shop] = await Promise.all([getSite(), getShop()]);
  const origin = getSiteUrl();
  return (
    <html lang="en" className={poppins.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: EARLY_SCRIPT }} />
      </head>
      <body>
        <SiteProviders site={site}>
          <SkipLink label={site.ui.skipLink} />
          <SiteHeader site={site} shop={buildShopMenu(shop, site)} />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <SiteFooter site={site} />
        </SiteProviders>
        <JsonLd data={[organizationJsonLd(site, origin), websiteJsonLd(site, origin)]} />
      </body>
    </html>
  );
}
