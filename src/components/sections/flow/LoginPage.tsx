'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useState } from 'react';

import { Check, Field, formValue } from '@/components/proto/Form';
import { useTabs } from '@/components/proto/Tabs';

type Screen = 'login' | 'register' | 'code';

interface ApiResult {
  error?: string;
  message?: string;
  /** Returned only by a local development server that has no email provider. */
  localCode?: string;
}

export function LoginPage() {
  const router = useRouter();
  const authTabs = useTabs(['login', 'register']);
  const [screen, setScreen] = useState<Screen>('login');
  const [email, setEmail] = useState('');
  const [remember, setRemember] = useState(false);
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  function show(next: Screen) {
    setScreen(next);
    setProblem('');
    setStatus('');
  }

  async function send(action: string, values: Record<string, string | boolean>) {
    setBusy(true);
    setStatus('');
    setProblem('');
    try {
      const response = await fetch('/api/customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...values }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok) {
        setProblem(result.error ?? 'We could not complete that request.');
        return false;
      }
      setStatus(
        result.localCode
          ? `No email is set up on this computer. Your test code is ${result.localCode}.`
          : (result.message ?? 'Your request was completed.'),
      );
      return true;
    } catch {
      setProblem('We could not contact the server. Check your connection and try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function askForCode(
    event: SubmitEvent<HTMLFormElement>,
    action: 'request_code' | 'register',
  ) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const address = formValue(data, 'email').trim().toLowerCase();
    setEmail(address);
    setRemember(data.get('remember') === 'on');
    const values: Record<string, string | boolean> =
      action === 'register'
        ? {
            email: address,
            firstName: formValue(data, 'firstName'),
            lastName: formValue(data, 'lastName'),
            acceptedTerms: data.get('acceptedTerms') === 'on',
            marketingOptIn: data.get('marketingOptIn') === 'on',
          }
        : { email: address };
    if (await send(action, values)) setScreen('code');
  }

  const emailField = (id: string) => (
    <Field
      id={id}
      label="Email address"
      name="email"
      type="email"
      required
      autoComplete="email"
      defaultValue={email}
      full
    />
  );

  const notice = (
    <>
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : null}
      {status ? (
        <p className="form-status is-success" role="status">
          {status}
        </p>
      ) : null}
    </>
  );

  return (
    <div className="auth container">
      <div>
        {screen === 'code' ? (
          <div className="section-head">
            <h2 className="section-title">Enter your code</h2>
            <button
              className="link-arrow"
              type="button"
              onClick={() => {
                authTabs.select('login');
                show('login');
              }}
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <div className="tabs" role="tablist" aria-label="Account access">
            {(['login', 'register'] as const).map((key) => (
              <button
                className="tab"
                key={key}
                {...authTabs.tab(key)}
                aria-controls={`${key}-panel`}
                onClick={() => {
                  authTabs.select(key);
                  show(key);
                }}
              >
                {key === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>
        )}

        {screen === 'login' ? (
          <form
            id="login-panel"
            role="tabpanel"
            aria-labelledby="tab-login"
            onSubmit={(event) => {
              void askForCode(event, 'request_code');
            }}
          >
            <p>No password needed. We email you a code to sign in.</p>
            {emailField('li-email')}
            <Check name="remember">Keep me signed in on this device</Check>
            <div className="btn-row" style={{ marginTop: 20 }}>
              <button className="btn btn--solid" type="submit" disabled={busy}>
                {busy ? 'Sending…' : 'Email me a code'}
              </button>
            </div>
            {notice}
          </form>
        ) : null}

        {screen === 'register' ? (
          <form
            id="register-panel"
            role="tabpanel"
            aria-labelledby="tab-register"
            onSubmit={(event) => {
              void askForCode(event, 'register');
            }}
          >
            <div className="form-grid">
              <Field
                id="re-first"
                label="First name"
                name="firstName"
                required
                autoComplete="given-name"
              />
              <Field
                id="re-last"
                label="Last name"
                name="lastName"
                required
                autoComplete="family-name"
              />
              {emailField('re-email')}
            </div>
            <Check name="acceptedTerms" required>
              I agree to the <Link href="/terms-and-conditions">Terms of Use</Link> and{' '}
              <Link href="/privacy-policy">Privacy &amp; Cookies</Link> policy
            </Check>
            <Check name="marketingOptIn">Email me about new products and offers</Check>
            <button
              className="btn btn--solid"
              type="submit"
              style={{ marginTop: 20 }}
              disabled={busy}
            >
              {busy ? 'Creating account…' : 'Create account'}
            </button>
            {notice}
          </form>
        ) : null}

        {screen === 'code' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const code = formValue(data, 'code').trim();
              void send('verify_code', { email, code, remember }).then((signedIn) => {
                if (signedIn) router.push('/account');
              });
            }}
          >
            <p>Enter the six-digit code we emailed to {email}. It works for 15 minutes.</p>
            <Field
              id="sign-in-code"
              label="Sign-in code"
              name="code"
              required
              minLength={6}
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="000000"
              full
            />
            <button className="btn btn--solid" type="submit" disabled={busy}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>{' '}
            <button
              className="link-arrow"
              type="button"
              disabled={busy}
              onClick={() => {
                void send('request_code', { email });
              }}
            >
              Send a new code
            </button>
            {notice}
          </form>
        ) : null}
      </div>
      <aside className="auth__aside">
        <h2>Why an account?</h2>
        <p>Keep your details together and see order requests linked to your account.</p>
        <p className="muted">
          Orders are currently demo-only. No payment is taken, and delivery and taxes are not yet
          confirmed.
        </p>
        <Link className="link-arrow" href="/the-bag">
          About The Bag
        </Link>
      </aside>
    </div>
  );
}
