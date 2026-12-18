'use client';

import { useState, useSyncExternalStore } from 'react';

import { sendDonation } from '@/components/proto/donate';
import { Form, formValue } from '@/components/proto/Form';
import { Icon } from '@/components/proto/Icon';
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

type Tone = 'success' | 'info' | 'error';

/** What the donor is told after PayPal sends them back. */
const OUTCOMES: Record<string, { tone: Tone; title: string; text: string }> = {
  thanks: {
    tone: 'success',
    title: 'Thank you for your gift',
    text: 'Your donation was received. PayPal emails you the receipt.',
  },
  pending: {
    tone: 'success',
    title: 'Thank you, almost done',
    text: 'PayPal is still confirming your donation. There is no need to give again.',
  },
  monthly: {
    tone: 'success',
    title: 'Thank you for giving every month',
    text: 'Your monthly gift is set up. You can stop it at any time in your PayPal account.',
  },
  cancelled: {
    tone: 'info',
    title: 'Your donation was not completed',
    text: 'You left PayPal before giving, so nothing was charged. You can try again below.',
  },
  declined: {
    tone: 'error',
    title: 'That payment method was declined',
    text: 'Nothing was charged. Please try again with another card or account.',
  },
  error: {
    tone: 'error',
    title: 'We could not confirm your donation',
    text: 'Please check your PayPal account before trying again.',
  },
};

/** Removes PayPal's return details, so reloading does not show the message again. */
function forgetOutcome() {
  window.history.replaceState(null, '', window.location.pathname);
}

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
  const [dismissed, setDismissed] = useState(false);
  const outcome = dismissed ? undefined : OUTCOMES[returned];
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
          {section.frequencies.length ? (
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
              ? sendDonation(
                  formValue(new FormData(form), 'amount'),
                  formValue(new FormData(form), 'frequency') === 'monthly',
                )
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
          {outcome ? (
            <div
              className={`donate-status donate-status--${outcome.tone}`}
              role="status"
              ref={(element) => element?.scrollIntoView({ block: 'center' })}
            >
              <span className="donate-status__mark" aria-hidden="true">
                {outcome.tone === 'success' ? <Icon name="check" /> : '!'}
              </span>
              <div>
                <p className="donate-status__title">{outcome.title}</p>
                <p>{outcome.text}</p>
              </div>
              <button
                className="donate-status__close"
                type="button"
                aria-label="Dismiss this message"
                onClick={() => {
                  setDismissed(true);
                  forgetOutcome();
                }}
              >
                ×
              </button>
            </div>
          ) : null}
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
              Paid on PayPal’s page. A monthly gift repeats until you cancel it in PayPal.
              {paypal?.test ? ' PayPal test mode: no real money moves.' : ''}
            </p>
          ) : null}
          {section.note && !payOnline ? <p className="plan-note">{section.note}</p> : null}
        </Form>
      </div>
    </section>
  );
}
