'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { Check, Field, Form } from '@/components/proto/Form';
import { RichInline } from '@/components/proto/Rich';
import { sectionClass, SectionTitle } from '@/components/proto/SectionTitle';
import { SocialLinks } from '@/components/proto/SocialLinks';
import type { SectionOf } from '@/types/content';

import type { SectionProps } from './types';

type Topic = SectionOf<'contactForm'>['topics'][number];

function MessageForm({
  topics,
  consent,
  submitLabel,
}: {
  topics: Topic[];
  consent: string;
  submitLabel: string;
}) {
  const params = useSearchParams();
  const wanted = params.get('topic');
  const initial = topics.find((t) => t.value === wanted)?.value ?? topics[0]?.value;
  return (
    <Form
      onValid={() =>
        'Thanks for reaching out. Prototype only: the message was not sent. The form will connect to RADIKAL’s inbox at launch.'
      }
    >
      <div className="form-grid">
        <Field id="c-name" label="Name" name="name" required autoComplete="name" />
        <Field
          id="c-email"
          label="Email address"
          name="email"
          type="email"
          required
          autoComplete="email"
        />
        <Field
          id="c-topic"
          label="Topic"
          name="topic"
          as="select"
          full
          {...(initial ? { defaultValue: initial } : {})}
        >
          {topics.map((topic) => (
            <option key={topic.value} value={topic.value}>
              {topic.label}
            </option>
          ))}
        </Field>
        <Field
          id="c-msg"
          label="Message"
          name="message"
          as="textarea"
          required
          minLength={10}
          full
        />
      </div>
      <Check name="consent" required>
        <RichInline source={consent} />
      </Check>
      <button className="btn btn--solid" type="submit" style={{ marginTop: 20 }}>
        {submitLabel}
      </button>
    </Form>
  );
}

/** "Send a Message" form beside a card with the address, phone and social links. Nothing is sent. */
export function ContactForm({
  section,
  headingLevel,
  headingId,
  context,
}: SectionProps<'contactForm'>) {
  return (
    <section className={sectionClass(section.tone)} id={section.anchor} aria-labelledby={headingId}>
      <div className="contact-grid container">
        <div>
          <SectionTitle id={headingId} level={headingLevel} text={section.heading}>
            {section.heading}
          </SectionTitle>
          <Suspense fallback={null}>
            <MessageForm
              topics={section.topics}
              consent={section.consent}
              submitLabel={section.submitLabel}
            />
          </Suspense>
        </div>
        <aside className="contact-card">
          <h2>{section.cardHeading}</h2>
          <dl>
            {section.details.map((detail) => (
              <div key={detail.label}>
                <dt>{detail.label}</dt>
                <dd className={detail.pending ? 'is-pending' : undefined}>
                  {detail.socials ? (
                    <span className="socials" style={{ ['--c' as string]: 'var(--cocoa)' }}>
                      <SocialLinks site={context.site} className="social social--dark" />
                    </span>
                  ) : (
                    <>
                      {detail.body ? <RichInline source={detail.body} /> : null}
                      {detail.note ? (
                        <>
                          {' '}
                          <span className="is-pending">{detail.note}</span>
                        </>
                      ) : null}
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </section>
  );
}
