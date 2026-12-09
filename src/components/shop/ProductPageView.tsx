import { Photo } from '@/components/proto/Photo';
import { ProductCard } from '@/components/proto/ProductCard';
import { ProductDetail } from '@/components/shop/ProductDetail';
import { SmartLink } from '@/components/ui/SmartLink';
import type { Product, Shop, Site } from '@/types/content';

/**
 * The product page below the site header: shared by the real page and the CMS live preview, which
 * draws it from the draft products and "Product page defaults".
 */
export function ProductPageView({
  product,
  shop,
  site,
}: {
  product: Product;
  shop: Shop;
  site: Site;
}) {
  const related = [
    ...shop.products.filter((p) => p.id !== product.id && p.category === product.category),
    ...shop.products.filter((p) => p.id !== product.id && p.category !== product.category),
  ].slice(0, 4);
  const categoryName = shop.categories.find((c) => c.id === product.category)?.label ?? '';

  return (
    <>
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
