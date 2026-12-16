'use client';

import { Form } from '@/components/proto/Form';
import { Photo } from '@/components/proto/Photo';
import { Rich } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { shareUrls } from '@/lib/share';

import type { SectionProps } from './types';

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** "Make a difference": pick a frequency and an amount. Demonstration only: nothing is charged. */
export function Donation({ section, headingLevel, headingId, context }: SectionProps<'donation'>) {
  const links = shareUrls(context.pageUrl);
  const share = context.site.share;
  const formId = `invest-${headingId}`;
  const [firstTier] = section.tiers;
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
          onValid={() =>
            'Thank you. This is a design prototype, so nothing was charged or stored. Secure payments will connect to the payment platform at launch.'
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
            {section.button.href.startsWith('#') ? (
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
          {section.note ? <p className="plan-note">{section.note}</p> : null}
        </Form>
      </div>
    </section>
  );
}
