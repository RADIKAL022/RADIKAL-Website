'use client';

import { Field, Form } from './Form';

/** "Stay In The Loop" sign-up in the footer (demonstration: nothing is stored). */
export function NewsletterForm({ placeholder, button }: { placeholder: string; button: string }) {
  return (
    <Form
      className="loop__form"
      onValid={() =>
        'Thank you! This is a prototype, so your address was not stored — sign-ups will connect to RADIKAL’s email platform at launch.'
      }
    >
      <Field
        id="loop-email"
        label="Email address"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder={placeholder}
        srOnlyLabel
      />
      <button className="btn" type="submit">
        {button}
      </button>
    </Form>
  );
}
