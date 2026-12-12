import { notFound } from 'next/navigation';

import { SectionRenderer } from '@/components/sections/SectionRenderer';
import { JsonLd } from '@/components/ui/JsonLd';
import {
  getPage,
  getShop,
  getSite,
  getVoice,
  HOME_SLUG,
  pathForSlug,
} from '@/lib/content/runtime-loader';
import { breadcrumbJsonLd } from '@/lib/seo';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';

/** Renders the content page stored in `content/pages/<slug>.json`. */
export async function ContentPage({ slug }: { slug: string }) {
  const [site, page, shop, voice] = await Promise.all([
    getSite(),
    getPage(slug),
    getShop(),
    getVoice(),
  ]);
  if (!page) notFound();
  const origin = getSiteUrl();
  const pathname = pathForSlug(slug);

  return (
    <>
      {slug === HOME_SLUG ? null : (
        <JsonLd
          data={breadcrumbJsonLd(
            [
              { name: site.ui.breadcrumbHome, pathname: '/' },
              { name: page.title, pathname },
            ],
            origin,
          )}
        />
      )}
      <SectionRenderer
        sections={page.sections}
        context={{
          site,
          shop,
          voice,
          pageUrl: absoluteUrl(pathname, origin),
          pageTitle: page.title,
        }}
      />
    </>
  );
}
