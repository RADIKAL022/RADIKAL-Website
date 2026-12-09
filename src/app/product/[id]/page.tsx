import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ProductPageView } from '@/components/shop/ProductPageView';
import { JsonLd } from '@/components/ui/JsonLd';
import { getShop, getSite } from '@/lib/content/loader';
import { breadcrumbJsonLd, buildPageMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

/** Only products in the shop data exist; anything else is a static 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return getShop().products.map((product) => ({ id: product.id }));
}

function findProduct(id: string) {
  return getShop().products.find((product) => product.id === id);
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = findProduct(id);
  if (!product) return {};
  return buildPageMetadata({
    site: getSite(),
    page: {
      seo: {
        title: product.name,
        description: product.sample
          ? getShop().defaults.sampleListing
          : (product.short ?? 'RADIKAL product details.'),
        image: product.image,
        noindex: product.sample,
      },
    },
    pathname: `/product/${product.id}`,
    origin: getSiteUrl(),
  });
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const shop = getShop();
  const site = getSite();
  const product = findProduct(id);
  if (!product) notFound();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: site.ui.breadcrumbHome, pathname: '/' },
            { name: 'Shop', pathname: '/shop' },
            { name: product.name, pathname: `/product/${product.id}` },
          ],
          getSiteUrl(),
        )}
      />
      <ProductPageView product={product} shop={shop} site={site} />
    </>
  );
}
