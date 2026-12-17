'use client';

import { useState } from 'react';

import { AccordionItem } from '@/components/proto/DisclosureItems';
import { Icon, type IconName } from '@/components/proto/Icon';
import { Photo } from '@/components/proto/Photo';
import { brandLabel, categoryLabel, useAddToCart } from '@/components/proto/ProductCard';
import { RichInline } from '@/components/proto/Rich';
import { SmartLink } from '@/components/ui/SmartLink';
import { money } from '@/lib/demo/store';
import type { Product, Shop } from '@/types/content';

/** Icons of the promises list, in the order the promises are written. */
const PROMISE_ICONS: IconName[] = ['leaf', 'box', 'bag', 'heart'];

/** Typographic label tile: stands in for a packshot (the gallery's alternate view). */
function LabelTile({ product, category }: { product: Product; category: string }) {
  const words = product.name.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (`${current} ${word}`.trim().length > 13) {
      lines.push(current.trim());
      current = word;
    } else {
      current += ` ${word}`;
    }
  }
  lines.push(current.trim());
  const y0 = 230 - (lines.length - 1) * 21;
  return (
    <svg
      className="art"
      viewBox="0 0 400 500"
      role="img"
      aria-label={`${product.name} label`}
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="400" height="500" fill="#EEF0E1" />
      <text
        x="200"
        y="120"
        textAnchor="middle"
        fontFamily="Poppins, Arial, sans-serif"
        fontSize="13"
        letterSpacing="7"
        fill="#445D4A"
      >
        RADIKAL
      </text>
      {lines.map((line, index) => (
        <text
          key={index}
          x="200"
          y={y0 + index * 42}
          textAnchor="middle"
          fontFamily="Poppins, Arial, sans-serif"
          fontSize="34"
          fontWeight="500"
          fill="#445D4A"
        >
          {line}
        </text>
      ))}
      <rect x="0" y="340" width="400" height="160" fill="#445D4A" />
      <text
        x="200"
        y="428"
        textAnchor="middle"
        fontFamily="Poppins, Arial, sans-serif"
        fontSize="13"
        letterSpacing="4"
        fill="#FCF8EC"
      >
        {category.toUpperCase()}
      </text>
    </svg>
  );
}

interface View {
  key: string;
  label: string;
  node: React.ReactNode;
  thumb: React.ReactNode;
}

function Gallery({ product, shop }: { product: Product; shop: Shop }) {
  const [index, setIndex] = useState(0);
  const category = categoryLabel(shop, product.category) || 'RADIKAL';
  const views: View[] = [
    {
      key: 'photo',
      label: product.image.alt,
      node: <Photo image={product.image} className="art" />,
      thumb: <Photo image={product.image} className="art" decorative />,
    },
    {
      key: 'detail',
      label: 'Detail',
      node: (
        <Photo
          image={{ ...product.image, alt: `${product.name}, detail` }}
          className="art art--zoom"
        />
      ),
      thumb: <Photo image={product.image} className="art art--zoom" decorative />,
    },
    {
      key: 'life',
      label: product.photo.alt || 'Photograph',
      node: <Photo image={product.photo} />,
      thumb: <Photo image={product.photo} decorative />,
    },
    {
      key: 'label',
      label: 'Label',
      node: <LabelTile product={product} category={category} />,
      thumb: <LabelTile product={product} category={category} />,
    },
  ];
  const current = views[index] ?? views[0];
  if (!current) return null;
  return (
    <div className="gallery">
      <div className="gallery__thumbs">
        {views.map((view, i) => (
          <button
            key={view.key}
            type="button"
            className="thumb"
            aria-label={`Show ${view.label}`}
            aria-current={i === index ? 'true' : 'false'}
            onClick={() => {
              setIndex(i);
            }}
          >
            {view.thumb}
          </button>
        ))}
      </div>
      <div className="gallery__main" aria-live="polite" data-index={index}>
        {current.node}
      </div>
      <p className="caption gallery__caption">{current.label}</p>
    </div>
  );
}

/** The product page: gallery, price, add to cart, promises and the details accordion. */
export function ProductDetail({ product, shop }: { product: Product; shop: Shop }) {
  const add = useAddToCart(shop);
  const [qty, setQty] = useState('1');
  const { defaults } = shop;
  const clamp = (n: number) => Math.max(1, Math.min(99, n));
  const step = (by: number) => {
    setQty(String(clamp((parseInt(qty, 10) || 1) + by)));
  };
  const short = product.sample ? defaults.sampleListing : (product.short ?? '');
  const description = product.sample
    ? defaults.sampleListing
    : `${product.short ?? ''} ${defaults.descriptionPending}`.trim();
  const brand = brandLabel(shop, product.brand);

  return (
    <div className="pdp">
      <div>
        <Gallery product={product} shop={shop} />
      </div>
      <div className="pdp__info">
        <p className="pdp__meta">
          {categoryLabel(shop, product.category)} · {brand}
        </p>
        <h1 id="pdp-title">{product.name}</h1>
        <p className="pdp__price">
          <span>{money(product.price)}</span>
          <small>Sample price</small>
        </p>
        <p className="lead">{short}</p>
        {product.sample || !product.named ? (
          <p className="sample-box">This listing is for preview only and cannot be ordered.</p>
        ) : null}
        {product.sample || !product.named ? null : (
          <div className="pdp__buy">
            <div className="qty" role="group" aria-label="Quantity">
              <button
                className="qty__btn"
                type="button"
                aria-label="Decrease quantity"
                onClick={() => {
                  step(-1);
                }}
              >
                <Icon name="minus" />
              </button>
              <input
                className="qty__input"
                id="pdp-qty"
                type="number"
                min={1}
                max={99}
                value={qty}
                inputMode="numeric"
                aria-label="Quantity"
                onChange={(event) => {
                  setQty(event.target.value);
                }}
                onBlur={() => {
                  setQty(String(clamp(parseInt(qty, 10) || 1)));
                }}
              />
              <button
                className="qty__btn"
                type="button"
                aria-label="Increase quantity"
                onClick={() => {
                  step(1);
                }}
              >
                <Icon name="plus" />
              </button>
            </div>
            <button
              className="btn btn--solid"
              type="button"
              onClick={() => {
                add(product, clamp(parseInt(qty, 10) || 1));
              }}
            >
              Add to Cart
            </button>
          </div>
        )}
        <p className="uproot-note">
          <Icon name="root" />
          <span>
            <RichInline source={defaults.uprootNote} />
          </span>
        </p>
        <ul className="promises">
          {defaults.promises.map((promise, index) => (
            <li key={promise}>
              <Icon name={PROMISE_ICONS[index % PROMISE_ICONS.length] ?? 'leaf'} />
              <span>{promise}</span>
            </li>
          ))}
        </ul>
        <div className="acc">
          <AccordionItem title="Description" defaultOpen>
            <p>{description}</p>
            <p className="muted">Size: {defaults.sizePending}</p>
          </AccordionItem>
          <AccordionItem title="Ingredients">
            <p className="is-pending">
              {product.ingredientNote
                ? `${product.ingredientNote} — full ingredient list pending.`
                : 'Ingredient list pending — RADIKAL to supply.'}
            </p>
          </AccordionItem>
          <AccordionItem title="How to Use">
            <p className="is-pending">Directions pending — RADIKAL to supply.</p>
          </AccordionItem>
          <AccordionItem title="Made By">
            <p>{brand} — a women-owned enterprise in Haiti. Partner name and story pending.</p>
          </AccordionItem>
          <AccordionItem title="Packaging & Shipping">
            <p>
              Produced with zero waste, filled in biodegradable paper packaging, shipped in reusable
              straw bags and kept snug in dried banana leaves. Shipping rates pending — see{' '}
              <SmartLink href="/shipping">Shipping</SmartLink>.
            </p>
          </AccordionItem>
        </div>
      </div>
    </div>
  );
}
