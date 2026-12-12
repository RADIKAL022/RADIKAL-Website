'use client';

import { useId, useState } from 'react';

import { Photo } from '@/components/proto/Photo';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { useToast } from '@/components/proto/SiteProviders';
import { cx } from '@/lib/cx';
import { cart, money, store } from '@/lib/demo/store';
import type { PlanTerm, PlanTier, Shop } from '@/types/content';

import type { SectionProps } from './types';

function priceFor(tier: PlanTier, term: PlanTerm): number | null {
  return tier.prices.find((p) => p.months === term.months)?.price ?? null;
}

/** "Pick a Subscription": choose a bag, then a plan length. Demonstration only: nothing is charged. */
export function Subscription({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'subscription'>) {
  const { shop } = context;
  const { plans } = shop;
  const { toast, openCart } = useToast();
  const name = useId();
  const [tierId, setTierId] = useState(plans.tiers[0]?.id ?? '');
  const tier = plans.tiers.find((t) => t.id === tierId) ?? plans.tiers[0];
  if (!tier) return null;

  const choose = (term: PlanTerm) => {
    const price = priceFor(tier, term);
    if (price === null) {
      const list = store.get<string[]>('interest', []);
      const key = `${tier.id}-${term.months}`;
      if (!list.includes(key)) store.set('interest', [...list, key]);
      toast(
        <>
          Interest noted for the{' '}
          <strong>
            {tier.name} {term.label}
          </strong>
          . Pricing is still to be confirmed — this prototype stores the choice on this device only.
        </>,
      );
      return;
    }
    cart.add({
      type: 'subscription',
      id: `${tier.id}-${term.months}`,
      name: `${tier.name} Bag — ${term.label}`,
      price,
      qty: 1,
      meta: `${money(price)}/month, billed monthly · ${term.commitment} · A new bag ${plans.cadence}`,
      href: '/the-bag#subscribe',
      image: shop.bagImage,
    });
    toast(
      <>
        <strong>
          {tier.name} Bag, {term.label}
        </strong>{' '}
        added. Example pricing — pending confirmation.
      </>,
      { href: '/cart', label: 'View cart' },
    );
    openCart();
  };

  return (
    <section
      className={sectionClass(section.tone)}
      id={section.anchor}
      aria-labelledby={headingId}
      data-sub
    >
      <div className="container">
        <div className="section-head section-head--center">
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
          <fieldset className="tiers">
            <legend className="sr-only">Choose your bag</legend>
            {plans.tiers.map((t) => (
              <label key={t.id}>
                <input
                  type="radio"
                  name={`tier-${name}`}
                  value={t.id}
                  checked={t.id === tier.id}
                  onChange={() => {
                    setTierId(t.id);
                  }}
                />
                <span>{t.name}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className="sub-layout">
          <div className="sub-bag">
            <div className="sub-bag__art">
              <Photo image={shop.bagImage} className="art" />
            </div>
            <h3>{tier.name} Bag</h3>
            <p>
              {tier.contents} in a {tier.clutch}.
            </p>
          </div>
          <div>
            <div className="plans">
              {plans.terms.map((term, index) => (
                <PlanCard
                  key={term.months}
                  term={term}
                  tier={tier}
                  shop={shop}
                  featured={index === 1}
                  onChoose={() => {
                    choose(term);
                  }}
                />
              ))}
            </div>
            <p className="plan-note">
              *{tier.note}
              {section.note ? ` ${section.note}` : ''}
            </p>
            {context.previewing ? (
              <div
                data-preview-ui
                className="mt-6 rounded-control border border-moss/30 p-4 text-[0.9rem]"
              >
                <p className="font-semibold">Also used by this section (preview only)</p>
                <ul className="mt-2 list-disc pl-5">
                  <li>
                    Bag arrives: {plans.cadence} · Button: {plans.cta} · Interest button:{' '}
                    {plans.interestLabel} · No price yet: {plans.tbcLabel}
                  </li>
                  {plans.tiers.map((t) => (
                    <li key={t.id}>
                      {t.name}: {t.contents} in a {t.clutch}. *{t.note}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function PlanCard({
  term,
  tier,
  shop,
  featured,
  onChoose,
}: {
  term: PlanTerm;
  tier: PlanTier;
  shop: Shop;
  featured: boolean;
  onChoose: () => void;
}) {
  const { plans } = shop;
  const price = priceFor(tier, term);
  return (
    <article className={cx('plan', featured && 'is-featured')}>
      <p className="plan__ribbon">{term.label}*</p>
      {price !== null ? (
        <p className="plan__price">
          {money(price)}
          <span>/month</span>
        </p>
      ) : (
        <p className="plan__price plan__price--tbc">{plans.tbcLabel}</p>
      )}
      <p className="plan__billing">{price !== null ? (term.billing ?? '') : ''}</p>
      <p className="plan__commit">{term.commitment}</p>
      <button
        className={`btn ${price !== null ? 'btn--solid' : 'btn--ghost'}`}
        type="button"
        onClick={onChoose}
      >
        {price !== null ? plans.cta : plans.interestLabel}
      </button>
      <details className="plan__details">
        <summary>Subscription details</summary>
        <ul>
          <li>
            {tier.name} bag: {tier.contents} in a {tier.clutch}
          </li>
          <li>A new bag every six weeks</li>
          <li>
            {term.commitment}
            {term.billing ? ` ${term.billing}` : ''}
          </li>
          <li>Renewal and cancellation terms: pending RADIKAL confirmation</li>
        </ul>
      </details>
    </article>
  );
}
