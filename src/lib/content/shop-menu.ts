import 'server-only';

import type { ShopMenuData } from '@/components/layout/SiteHeader';
import type { Shop, Site } from '@/types/content';

/** Counts and the featured product shown in the "Shop" menu panel. */
export function buildShopMenu(shop: Shop, site: Site): ShopMenuData {
  const featured = shop.products.find((p) => p.id === site.shopMenu.featuredProduct);
  return {
    categories: shop.categories.map((c) => ({
      id: c.id,
      label: c.label,
      count: shop.products.filter((p) => p.category === c.id).length,
    })),
    brands: shop.brands.map((b) => ({
      id: b.id,
      label: b.label,
      count: shop.products.filter((p) => p.brand === b.id).length,
    })),
    total: shop.products.length,
    lookbooks: shop.lookbooks.map((l) => ({
      id: l.id,
      title: l.title,
      image: { src: l.photo.src },
    })),
    featured: featured
      ? { id: featured.id, name: featured.name, short: featured.short ?? '', image: featured.image }
      : null,
  };
}
