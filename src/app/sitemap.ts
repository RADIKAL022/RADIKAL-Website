import type { MetadataRoute } from 'next';

import { getShop, getVoice, listPages, pathForSlug } from '@/lib/content/runtime-loader';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';

/** Every indexable content page. */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteUrl();
  const entry = (pathname: string, priority: number) => ({
    url: absoluteUrl(pathname, origin),
    changeFrequency: 'monthly' as const,
    priority,
    alternates: { languages: { en: absoluteUrl(pathname, origin) } },
  });
  const [pages, shop, voice] = await Promise.all([listPages(), getShop(), getVoice()]);
  return [
    ...pages
      .filter(({ page }) => !page.seo.noindex)
      .map(({ slug }) => {
        const pathname = pathForSlug(slug);
        return entry(pathname, pathname === '/' ? 1 : 0.7);
      }),
    ...shop.products
      .filter((product) => !product.sample)
      .map((product) => entry(`/product/${product.id}`, 0.5)),
    ...voice.articles
      .filter((article) => !article.sample)
      .map((article) => entry(`/article/${article.id}`, 0.5)),
  ];
}
