'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, type SubmitEvent, useState } from 'react';

import { Check, Field, formValue } from '@/components/proto/Form';
import { useTabs } from '@/components/proto/Tabs';

type Screen = 'login' | 'register' | 'verify' | 'forgot' | 'reset';

interface ApiResult {
  error?: string;
  emailSent?: boolean;
  message?: string;
}

export function LoginPage() {
  const router = useRouter();
  const authTabs = useTabs(['login', 'register']);
  const [screen, setScreen] = useState<Screen>('login');
  const [email, setEmail] = useState('');
  // Kept only in memory, so the verify step does not ask for it again straight after sign-up.
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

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
      if (result.emailSent === false) {
        setProblem(
          result.message ?? 'Your account was created, but the verification email was not sent.',
        );
      } else {
        setStatus(result.message ?? 'Your request was completed.');
      }
      return true;
    } catch {
      setProblem('We could not contact the server. Check your connection and try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(
    event: SubmitEvent<HTMLFormElement>,
    action: string,
    values: Record<string, string | boolean>,
    onSuccess?: () => void,
  ) {
    event.preventDefault();
    if (await send(action, values)) onSuccess?.();
  }

  async function signIn(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const address = formValue(data, 'email').trim().toLowerCase();
    const password = formValue(data, 'password');
    setEmail(address);
    await submit(
      event,
      'login',
      {
        email: address,
        password,
        remember: data.get('remember') === 'on',
      },
      () => {
        router.push('/account');
      },
    );
  }

  const emailField = (id: string, label = 'Email address') => (
    <Field
      id={id}
      label={label}
      name="email"
      type="email"
      required
      autoComplete="email"
      defaultValue={email}
      full
    />
  );

  const notice = (content?: ReactNode) => (
    <>
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : null}
      {status ? (
        <p className="form-status is-success" role="status">
          {content ?? status}
        </p>
      ) : null}
    </>
  );

  const screenTitle: Record<Screen, string> = {
    login: 'Sign in',
    register: 'Create your account',
    verify: 'Verify your email',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  };

  return (
    <div className="auth container">
      <div>
        {screen === 'login' || screen === 'register' ? (
          <div className="tabs" role="tablist" aria-label="Account access">
            <button
              className="tab"
              {...authTabs.tab('login')}
              aria-controls="login-panel"
              onClick={() => {
                authTabs.select('login');
                setScreen('login');
                setProblem('');
                setStatus('');
              }}
            >
              Sign in
            </button>
            <button
              className="tab"
              {...authTabs.tab('register')}
              aria-controls="register-panel"
              onClick={() => {
                authTabs.select('register');
                setScreen('register');
                setProblem('');
                setStatus('');
              }}
            >
              Create account
            </button>
          </div>
        ) : (
          <div className="section-head">
            <h2 className="section-title">{screenTitle[screen]}</h2>
            <button
              className="link-arrow"
              type="button"
              onClick={() => {
                authTabs.select('login');
                setScreen('login');
                setProblem('');
                setStatus('');
              }}
            >
              Back to sign in
            </button>
          </div>
        )}

        {screen === 'login' ? (
          <form
            id="login-panel"
            role="tabpanel"
            aria-labelledby="tab-login"
            onSubmit={(event) => {
              void signIn(event);
            }}
          >
            {emailField('li-email')}
            <Field
              id="li-pass"
              label="Password"
              name="password"
              type="password"
              required
              minLength={12}
              autoComplete="current-password"
              hint="At least 12 characters."
              full
            />
            <Check name="remember">Keep me signed in on this device</Check>
            <div className="btn-row" style={{ marginTop: 20 }}>
              <button className="btn btn--solid" type="submit" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
              <button
                className="link-arrow"
                type="button"
                onClick={() => {
                  setScreen('forgot');
                  setProblem('');
                  setStatus('');
                }}
              >
                Forgot password?
              </button>
              <button
                className="link-arrow"
                type="button"
                onClick={() => {
                  setScreen('verify');
                  setProblem('');
                  setStatus('Enter your email address and request a new verification code.');
                }}
              >
                Resend verification code
              </button>
            </div>
            {notice()}
          </form>
        ) : null}

        {screen === 'register' ? (
          <form
            id="register-panel"
            role="tabpanel"
            aria-labelledby="tab-register"
            onSubmit={(event) => {
              const data = new FormData(event.currentTarget);
              const address = formValue(data, 'email').trim().toLowerCase();
              setEmail(address);
              if (formValue(data, 'password') !== formValue(data, 'passwordConfirmation')) {
                setProblem('The passwords do not match.');
                setStatus('');
                return;
              }
              setNewPassword(formValue(data, 'password'));
              void submit(
                event,
                'register',
                {
                  email: address,
                  firstName: formValue(data, 'firstName'),
                  lastName: formValue(data, 'lastName'),
                  password: formValue(data, 'password'),
                  acceptedTerms: data.get('acceptedTerms') === 'on',
                  marketingOptIn: data.get('marketingOptIn') === 'on',
                },
                () => {
                  setScreen('verify');
                },
              );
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
              <Field
                id="re-pass"
                label="Password"
                name="password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                hint="Use at least 12 characters."
                full
              />
              <Field
                id="re-pass2"
                label="Confirm password"
                name="passwordConfirmation"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                full
              />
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
            {notice()}
          </form>
        ) : null}

        {screen === 'verify' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const address = formValue(data, 'email').trim().toLowerCase();
              setEmail(address);
              void submit(
                event,
                'verify_email',
                {
                  email: address,
                  code: formValue(data, 'code'),
                  password: formValue(data, 'password'),
                },
                () => {
                  router.push('/account');
                },
              );
            }}
          >
            <p>Enter the six-digit code we emailed to the address below.</p>
            {emailField('verify-email')}
            <Field
              id="verify-password"
              label="Your account password"
              name="password"
              type="password"
              required
              minLength={12}
              autoComplete="current-password"
              defaultValue={newPassword}
              full
            />
            <Field
              id="verify-code"
              label="Verification code"
              name="code"
              required
              minLength={6}
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="000000"
              full
            />
            <button className="btn btn--solid" type="submit" disabled={busy}>
              {busy ? 'Verifying…' : 'Verify email'}
            </button>{' '}
            <button
              className="link-arrow"
              type="button"
              disabled={busy}
              onClick={(event) => {
                const data = event.currentTarget.form
                  ? new FormData(event.currentTarget.form)
                  : new FormData();
                const address = formValue(data, 'email').trim().toLowerCase();
                setEmail(address);
                void send('resend_verification', { email: address });
              }}
            >
              Send a new code
            </button>
            {notice()}
          </form>
        ) : null}

        {screen === 'forgot' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const address = formValue(data, 'email').trim().toLowerCase();
              setEmail(address);
              void submit(event, 'forgot_password', { email: address }, () => {
                setScreen('reset');
              });
            }}
          >
            <p>We’ll email you a code if an account exists for the address.</p>
            {emailField('forgot-email')}
            <button className="btn btn--solid" type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Send reset code'}
            </button>
            {notice()}
          </form>
        ) : null}

        {screen === 'reset' ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void submit(
                event,
                'reset_password',
                {
                  email,
                  code: formValue(data, 'code'),
                  newPassword: formValue(data, 'newPassword'),
                },
                () => {
                  setScreen('login');
                  setStatus('Password reset. Sign in with your new password.');
                },
              );
            }}
          >
            <p>Enter the code sent to {email} and choose a new password.</p>
            <Field
              id="reset-code"
              label="Reset code"
              name="code"
              required
              minLength={6}
              autoComplete="one-time-code"
              inputMode="numeric"
              placeholder="000000"
              full
            />
            <Field
              id="reset-password"
              label="New password"
              name="newPassword"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              full
            />
            <button className="btn btn--solid" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Reset password'}
            </button>
            {notice()}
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
