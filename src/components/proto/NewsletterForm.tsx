'use client';

import { sendForm } from '@/lib/forms/send';

import { Field, Form, formValue } from './Form';

/** "Stay In The Loop" sign-up in the footer. */
export function NewsletterForm({ placeholder, button }: { placeholder: string; button: string }) {
  return (
    <Form
      className="loop__form"
      onValid={(form) => {
        const data = new FormData(form);
        return sendForm({
          kind: 'newsletter',
          email: formValue(data, 'email'),
          website: formValue(data, 'website'),
        });
      }}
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
      <div hidden>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="btn" type="submit">
        {button}
      </button>
    </Form>
  );
}
