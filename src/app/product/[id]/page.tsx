import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Photo } from '@/components/proto/Photo';
import { ProductCard } from '@/components/proto/ProductCard';
import { ProductDetail } from '@/components/shop/ProductDetail';
import { JsonLd } from '@/components/ui/JsonLd';
import { SmartLink } from '@/components/ui/SmartLink';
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

  const related = [
    ...shop.products.filter((p) => p.id !== product.id && p.category === product.category),
    ...shop.products.filter((p) => p.id !== product.id && p.category !== product.category),
  ].slice(0, 4);
  const categoryName = shop.categories.find((c) => c.id === product.category)?.label ?? '';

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
      <header className="page-hero" data-parallax="0.15">
        <div data-parallax-layer>
          <Photo image={{ src: '/images/market-stall-portrait.jpg', alt: '' }} decorative />
        </div>
        <div className="container">
          <p className="page-hero__title">SHOP RADIKAL</p>
        </div>
      </header>
      <section
        className="section"
        style={{ paddingTop: 'clamp(28px,4vw,56px)' }}
        aria-labelledby="pdp-title"
      >
        <div className="container">
          <nav aria-label="Breadcrumb">
            <ol className="crumbs crumbs--dark">
              <li>
                <SmartLink href="/">{site.ui.breadcrumbHome}</SmartLink>
              </li>
              <li>
                <SmartLink href="/shop">Shop</SmartLink>
              </li>
              <li>
                <SmartLink href={`/shop?category=${product.category}`}>{categoryName}</SmartLink>
              </li>
              <li aria-current="page">{product.name}</li>
            </ol>
          </nav>
          <ProductDetail product={product} shop={shop} />
        </div>
      </section>
      <section className="section section--tan" aria-labelledby="rel-title">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title" id="rel-title">
              You May Also Like
            </h2>
          </div>
          <div className="p-grid">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} shop={shop} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
