'use client';

import { useSyncExternalStore } from 'react';

import { sendDonation } from '@/components/proto/donate';
import { Form, formValue } from '@/components/proto/Form';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { usePayPal } from '@/components/sections/flow/PayPal';
import { shareUrls } from '@/lib/share';

import type { SectionProps } from './types';

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** What the donor is told after PayPal sends them back. */
const OUTCOMES: Record<string, string> = {
  thanks: 'Thank you. Your donation was received.',
  pending: 'Thank you. PayPal is still confirming your donation.',
  cancelled: 'You left PayPal before giving. Nothing was charged.',
  declined: 'PayPal declined that payment method. Nothing was charged.',
  error:
    'We could not confirm your donation. Please check your PayPal account before trying again.',
};

const noChanges = () => () => undefined;
const readOutcome = () => new URLSearchParams(window.location.search).get('donation') ?? '';

/**
 * "Make a difference": pick an amount and give. With PayPal set up, a button whose link is an email
 * or an in-page anchor pays on PayPal; a link to another donation page is left as it is.
 */
export function Donation({ section, headingLevel, headingId, context }: SectionProps<'donation'>) {
  const links = shareUrls(context.pageUrl);
  const share = context.site.share;
  const formId = `invest-${headingId}`;
  const [firstTier] = section.tiers;
  const paypal = usePayPal();
  const returned = useSyncExternalStore(noChanges, readOutcome, () => '');
  const outcome = OUTCOMES[returned];
  const { href } = section.button;
  const payOnline =
    !context.previewing && Boolean(paypal) && (href.startsWith('#') || href.startsWith('mailto:'));
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="invest-make container">
        <div className="invest-make__intro">
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
          {section.body ? <Rich source={section.body} /> : null}
          {/* PayPal takes one-time gifts only, so no monthly choice is offered with it. */}
          {section.frequencies.length && !payOnline ? (
            <fieldset className="invest-make__freq">
              <legend className="sr-only">{section.frequencyLabel ?? 'Frequency'}</legend>
              <span className="invest-make__label">{section.frequencyLabel ?? 'Frequency'}:</span>
              {section.frequencies.map((frequency, index) => (
                <label className="check" key={frequency}>
                  <input
                    type="radio"
                    name="frequency"
                    value={slug(frequency)}
                    form={formId}
                    defaultChecked={index === 0}
                  />
                  <span>{frequency}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {section.image ? <Photo image={section.image} className="invest-make__bird" /> : null}
        </div>
        <Form
          id={formId}
          onValid={(form) =>
            payOnline
              ? sendDonation(formValue(new FormData(form), 'amount'))
              : 'Online giving is not available yet, so nothing was charged. Please contact us to give.'
          }
        >
          <div className="invest-make__label" id={`${formId}-amount`}>
            {section.amountLabel ?? 'Amount'}
          </div>
          <div className="amounts" role="radiogroup" aria-labelledby={`${formId}-amount`}>
            {section.tiers.map((tier) => (
              // eslint-disable-next-line jsx-a11y/label-has-associated-control -- the radio sits inside; its text is in the nested spans
              <label className="amount" key={tier.amount}>
                <input
                  type="radio"
                  name="amount"
                  value={tier.amount.replace(/[^\d.]/g, '')}
                  required
                  defaultChecked={tier === firstTier}
                />
                <span className="amount__box">
                  <strong data-preview-pick>{tier.amount}</strong>
                  <span>{tier.description}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="invest-make__actions">
            {/* Donation buttons are links; an in-page anchor keeps the form's validation step. */}
            {href.startsWith('#') || payOnline ? (
              <button
                className="btn btn--solid"
                type="submit"
                {...(context.previewing ? { title: `Opens: ${section.button.href}` } : {})}
              >
                {section.button.label}
              </button>
            ) : (
              <a className="btn btn--solid" href={section.button.href}>
                {section.button.label}
              </a>
            )}
            {section.showShareLinks ? (
              <div className="invest-make__share">
                {share.label}:
                <a href={links.facebook} target="_blank" rel="noopener noreferrer">
                  {share.facebook}
                </a>
                <a href={links.x} target="_blank" rel="noopener noreferrer">
                  {share.x}
                </a>
                <a href={links.whatsapp} target="_blank" rel="noopener noreferrer">
                  {share.whatsapp}
                </a>
              </div>
            ) : null}
          </div>
          {payOnline ? (
            <p className="plan-note">
              A one-time gift, paid on PayPal’s page.
              {paypal?.test ? ' PayPal test mode: no real money moves.' : ''}
            </p>
          ) : null}
          {outcome ? (
            <p
              className={
                returned === 'thanks' || returned === 'pending'
                  ? 'form-status is-success'
                  : 'field-error'
              }
              role="status"
              ref={(element) => element?.scrollIntoView({ block: 'center' })}
            >
              {outcome}
            </p>
          ) : null}
          {section.note && !payOnline ? <p className="plan-note">{section.note}</p> : null}
        </Form>
      </div>
    </section>
  );
}
