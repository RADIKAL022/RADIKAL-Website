'use client';

import Link from 'next/link';

import { cart, money } from '@/lib/demo/store';
import type { Product, Shop } from '@/types/content';

import { Icon } from './Icon';
import { Photo } from './Photo';
import { useToast } from './SiteProviders';

export const categoryLabel = (shop: Shop, id: string) =>
  shop.categories.find((c) => c.id === id)?.label ?? '';
export const brandLabel = (shop: Shop, id: string) =>
  shop.brands.find((b) => b.id === id)?.label ?? '';

/** Puts a product in the demonstration cart and opens the cart drawer. */
export function useAddToCart(shop: Shop) {
  const { toast, openCart } = useToast();
  return (product: Product, qty = 1) => {
    if (product.sample || !product.named) {
      toast(`${product.name} is a sample listing and cannot be ordered.`);
      return;
    }
    cart.add({
      type: 'product',
      id: product.id,
      name: product.name,
      price: product.price,
      qty,
      sample: product.sample,
      href: `/product/${product.id}`,
      image: product.image,
      meta: `${categoryLabel(shop, product.category)} · ${brandLabel(shop, product.brand)}`,
    });
    toast(
      <>
        <strong>{product.name}</strong> added to your cart.
      </>,
      { href: '/cart', label: 'View cart' },
    );
    openCart();
  };
}

/** One product in a grid: picture, category and brand, name, price and an "Add" button. */
export function ProductCard({ product, shop }: { product: Product; shop: Shop }) {
  const add = useAddToCart(shop);
  const href = `/product/${product.id}`;
  return (
    <article className="p-card">
      <Link className="p-card__media" href={href} tabIndex={-1} aria-hidden="true">
        <Photo image={product.image} className="art" />
      </Link>
      <div className="p-card__body">
        <p className="p-card__meta">
          {categoryLabel(shop, product.category)} · {brandLabel(shop, product.brand)}
        </p>
        <h3 className="p-card__title">
          <Link href={href}>{product.name}</Link>
        </h3>
        <div className="p-card__row">
          <p className="p-card__price">{money(product.price)}</p>
          <button
            className="p-card__add"
            type="button"
            aria-label={
              product.sample || !product.named
                ? `${product.name} is not available to order`
                : `Add ${product.name} to cart`
            }
            disabled={product.sample || !product.named}
            onClick={() => {
              add(product);
            }}
          >
            {product.sample || !product.named ? (
              'Preview only'
            ) : (
              <>
                Add <Icon name="plus" />
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
