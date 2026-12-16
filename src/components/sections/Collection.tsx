import Link from 'next/link';
import { Suspense } from 'react';

import { Photo } from '@/components/proto/Photo';
import { ProductCard } from '@/components/proto/ProductCard';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { cx } from '@/lib/cx';
import { money } from '@/lib/demo/format';

import { Catalog } from './collection/Catalog';
import { VoiceFeed } from './collection/VoiceFeed';
import { AccountPage } from './flow/AccountPage';
import { CartPage } from './flow/CartPage';
import { CheckoutPage } from './flow/CheckoutPage';
import { LoginPage } from './flow/LoginPage';
import { OrderConfirmation } from './flow/OrderConfirmation';
import type { SectionProps } from './types';

/** Parts of the shop and journal filled from the Shop and Our Voice data. */
export function Collection({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'collection'>) {
  const { shop, voice } = context;
  const tone = sectionClass(section.tone);
  const title = section.heading ?? '';

  if (section.kind === 'catalog') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={headingId}
        style={{ paddingTop: 'clamp(48px,6vw,80px)' }}
      >
        <div className="container">
          <Suspense fallback={null}>
            <Catalog shop={shop} title={title || 'All Products'} headingId={headingId} />
          </Suspense>
        </div>
      </section>
    );
  }

  const flowPadding = { paddingTop: 'clamp(48px,6vw,80px)' };
  if (section.kind === 'cart') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby="cart-title"
        style={flowPadding}
      >
        <div className="container">
          <CartPage headingId="cart-title" shop={shop} />
        </div>
      </section>
    );
  }
  if (section.kind === 'checkout') {
    return (
      <section className={tone} id={section.anchor} aria-label="Checkout" style={flowPadding}>
        <div className="container">
          <CheckoutPage shop={shop} />
        </div>
      </section>
    );
  }
  if (section.kind === 'order') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-label="Order confirmation"
        style={flowPadding}
      >
        <div className="container">
          <Suspense fallback={null}>
            <OrderConfirmation />
          </Suspense>
        </div>
      </section>
    );
  }
  if (section.kind === 'login') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-label="Sign in or register"
        style={flowPadding}
      >
        <LoginPage />
      </section>
    );
  }
  if (section.kind === 'account') {
    return (
      <section className={tone} id={section.anchor} aria-label="Account" style={flowPadding}>
        <div className="container">
          <AccountPage />
        </div>
      </section>
    );
  }

  if (section.kind === 'voice') {
    return (
      <section
        className={tone}
        id={section.anchor}
        aria-labelledby={headingId}
        style={{ paddingTop: 'clamp(56px,7vw,100px)' }}
      >
        <Suspense fallback={null}>
          <VoiceFeed
            voice={voice}
            intro={section.intro}
            title={title || 'All Stories'}
            headingId={headingId}
          />
        </Suspense>
      </section>
    );
  }

  if (section.kind === 'bagInside') {
    return (
      <section className={tone} id={section.anchor} aria-labelledby={headingId}>
        <div className="container">
          <div className="section-head">
            <SectionTitle id={headingId} level={headingLevel} text={title}>
              {title}
            </SectionTitle>
            {section.intro ? <Rich source={section.intro} /> : null}
          </div>
          <div className="p-grid">
            {shop.products
              .filter((p) => p.named)
              .map((product) => (
                <ProductCard key={product.id} product={product} shop={shop} />
              ))}
          </div>
        </div>
      </section>
    );
  }

  // lookbooks
  return (
    <section className={tone} id={section.anchor} aria-label={title || 'Looks'}>
      <div className="container">
        {shop.lookbooks.map((look, index) => (
          <article
            className={cx('look', index % 2 === 1 && 'look--flip')}
            id={look.id}
            key={look.id}
          >
            <div className="look__main">
              <Photo image={look.photo} />
            </div>
            <div className="look__side">
              <div className="look__second">
                <Photo image={look.photo2} />
              </div>
              <h2 className="section-title">{look.title}</h2>
              <p className="pending">{look.text}</p>
              <ul className="look__products">
                {look.products.map((id) => {
                  const product = shop.products.find((p) => p.id === id);
                  if (!product) return null;
                  return (
                    <li key={id}>
                      <Link href={`/product/${id}`}>
                        <Photo image={product.image} className="art" />
                        <strong>{product.name}</strong>
                        <span>{money(product.price)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
