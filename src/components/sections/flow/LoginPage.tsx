'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Check, Field, Form, formValue } from '@/components/proto/Form';
import { PendingLink } from '@/components/proto/PendingLink';
import { useTabs } from '@/components/proto/Tabs';
import { checkAdminPassword, isAdminLogin } from '@/lib/demo/admin';
import { type DemoSession, store } from '@/lib/demo/store';

const KEYS = ['login', 'register'] as const;

/** Sign in or create an account. Demonstration: no password is checked and nothing is sent. */
export function LoginPage() {
  const router = useRouter();
  const tabs = useTabs(KEYS);
  const open = (session: DemoSession, message: string) => {
    store.set('session', session);
    setTimeout(() => {
      router.push('/account');
    }, 900);
    return message;
  };
  const today = () => new Date().toISOString().slice(0, 10);

  return (
    <div className="auth container">
      <div>
        <div className="tabs" role="tablist" aria-label="Account access">
          <button className="tab" {...tabs.tab('login')}>
            Sign in
          </button>
          <button className="tab" {...tabs.tab('register')}>
            Create account
          </button>
        </div>
        <div {...tabs.panel('login')}>
          <Form
            onValid={async (form) => {
              const data = new FormData(form);
              const email = formValue(data, 'email');
              if (isAdminLogin(email)) {
                if (!(await checkAdminPassword(formValue(data, 'password')))) {
                  return { error: 'That RADIKAL ADMIN password is not right.' };
                }
                setTimeout(() => {
                  // /admin is the static content manager, not a Next route, so this must be a full page load.
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                  window.location.href = '/admin';
                }, 600);
                return 'Signed in as RADIKAL ADMIN. Opening the content manager…';
              }
              return open(
                { email, name: email.split('@')[0] ?? '', since: today() },
                'Demo sign-in — no password was checked and no real account exists. Opening your demo account…',
              );
            }}
          >
            <Field
              id="li-email"
              label="Email address"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
            <Field
              id="li-pass"
              label="Password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              hint="At least 8 characters."
            />
            <Check name="remember">Keep me signed in</Check>
            <div className="btn-row" style={{ marginTop: 20 }}>
              <button className="btn btn--solid" type="submit">
                Sign in
              </button>
              <PendingLink
                className="link-arrow"
                note="Password reset will be handled by the e-commerce platform at launch — no email is sent from this prototype."
              >
                Forgot password?
              </PendingLink>
            </div>
          </Form>
        </div>
        <div {...tabs.panel('register')}>
          <Form
            onValid={(form) => {
              const data = new FormData(form);
              const email = formValue(data, 'email');
              const name = formValue(data, 'name') || (email.split('@')[0] ?? '');
              return open(
                { email, name, since: today() },
                'Demo account created on this device only — nothing was sent to a server. Opening your account…',
              );
            }}
          >
            <div className="form-grid">
              <Field
                id="re-name"
                label="First name"
                name="name"
                required
                autoComplete="given-name"
              />
              <Field id="re-last" label="Last name" name="last" autoComplete="family-name" />
              <Field
                id="re-email"
                label="Email address"
                name="email"
                type="email"
                required
                autoComplete="email"
                full
              />
              <Field
                id="re-pass"
                label="Password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <Field
                id="re-pass2"
                label="Password confirmation"
                name="password2"
                type="password"
                required
                match="password"
                autoComplete="new-password"
              />
            </div>
            <Check name="terms" required>
              I agree to the <Link href="/terms-and-conditions">Terms of Use</Link> and{' '}
              <Link href="/privacy-policy">Privacy &amp; Cookies</Link> policy
            </Check>
            <Check name="news">Keep me in the loop with new products and offers</Check>
            <button className="btn btn--solid" type="submit" style={{ marginTop: 20 }}>
              Create account
            </button>
          </Form>
        </div>
      </div>
      <aside className="auth__aside">
        <h2>Why an account?</h2>
        <p>Manage your bag subscription, track orders and save your details for faster checkout.</p>
        <p className="muted">
          Prototype: sign-in is simulated on this device only. No password is checked and nothing is
          sent to a server.
        </p>
        <Link className="link-arrow" href="/the-bag">
          About The Bag
        </Link>
      </aside>
    </div>
  );
}
