import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ProductPageView } from '@/components/shop/ProductPageView';
import { JsonLd } from '@/components/ui/JsonLd';
import { getShop, getSite } from '@/lib/content/runtime-loader';
import { breadcrumbJsonLd, buildPageMetadata } from '@/lib/seo';
import { getSiteUrl } from '@/lib/site-url';

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const shop = await getShop();
  const product = shop.products.find((item) => item.id === id);
  if (!product) return {};
  return buildPageMetadata({
    site: await getSite(),
    page: {
      seo: {
        title: product.name,
        description: product.sample
          ? shop.defaults.sampleListing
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
  const shop = await getShop();
  const site = await getSite();
  const product = shop.products.find((item) => item.id === id);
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
