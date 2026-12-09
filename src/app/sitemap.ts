import type { MetadataRoute } from 'next';

import { getPage, getPageSlugs, getShop, getVoice, pathForSlug } from '@/lib/content/loader';
import { absoluteUrl, getSiteUrl } from '@/lib/site-url';

/** Every indexable content page. */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteUrl();
  const entry = (pathname: string, priority: number) => ({
    url: absoluteUrl(pathname, origin),
    changeFrequency: 'monthly' as const,
    priority,
    alternates: { languages: { en: absoluteUrl(pathname, origin) } },
  });
  return [
    ...getPageSlugs()
      .filter((slug) => !getPage(slug).seo.noindex)
      .map((slug) => {
        const pathname = pathForSlug(slug);
        return entry(pathname, pathname === '/' ? 1 : 0.7);
      }),
    ...getShop().products.map((product) => entry(`/product/${product.id}`, 0.5)),
    ...getVoice().articles.map((article) => entry(`/article/${article.id}`, 0.5)),
  ];
}
