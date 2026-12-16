'use client';

import {
  createContext,
  type ReactNode,
  type SubmitEvent,
  useContext,
  useId,
  useRef,
  useState,
} from 'react';

import { cx } from '@/lib/cx';

import { Icon } from './Icon';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Errors = Record<string, string>;
const ErrorContext = createContext<Errors>({});

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function messageFor(control: Control, form: HTMLFormElement): string {
  const value = (control.value || '').trim();
  const label = control.getAttribute('data-label') ?? 'This field';
  if (control instanceof HTMLInputElement && control.type === 'checkbox') {
    return control.required && !control.checked ? 'Please tick this box to continue.' : '';
  }
  if (control.required && !value) return `${label} is required.`;
  if (
    value &&
    control instanceof HTMLInputElement &&
    control.type === 'email' &&
    !EMAIL.test(value)
  ) {
    return 'Enter an email address like name@example.com.';
  }
  const min = Number(control.getAttribute('minlength') ?? 0);
  if (value && min && value.length < min) return `${label} needs at least ${min} characters.`;
  const match = control.getAttribute('data-match');
  if (match) {
    const other = form.elements.namedItem(match) as Control | null;
    if (value !== (other?.value ?? '')) return 'Passwords do not match.';
  }
  return '';
}

function controls(form: HTMLFormElement): Control[] {
  return Array.from(form.elements).filter(
    (el): el is Control =>
      (el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement) &&
      !el.disabled &&
      el.type !== 'hidden' &&
      el.type !== 'submit' &&
      el.type !== 'radio',
  );
}

type FormResult = string | { error: string };

interface FormProps {
  children: ReactNode;
  className?: string;
  id?: string;
  ariaLabel?: string;
  /** Keep the typed values after a successful submit (account details). */
  keep?: boolean;
  /** Runs after validation; returns the message to show, or `{ error }` to show a problem. */
  onValid: (form: HTMLFormElement) => FormResult | Promise<FormResult>;
  /** Class of the success message (newsletter in the footer has its own look). */
  statusClassName?: string;
}

/**
 * Validated form: shows the error under each field, focuses the first problem, and shows the
 * message `onValid` returns. A second submit is ignored while the first is still running.
 */
export function Form({
  children,
  className,
  id,
  ariaLabel,
  keep = false,
  onValid,
  statusClassName = '',
}: FormProps) {
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');
  const ref = useRef<HTMLFormElement | null>(null);
  const sending = useRef(false);

  const revalidate = (control: Control, force: boolean) => {
    const form = ref.current;
    if (!form) return;
    const name = control.name || control.id;
    if (!force && !control.value && !errors[name]) return;
    setErrors((prev) => ({ ...prev, [name]: messageFor(control, form) }));
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const next: Errors = {};
    let firstBad: Control | null = null;
    for (const control of controls(form)) {
      const message = messageFor(control, form);
      next[control.name || control.id] = message;
      if (message && !firstBad) firstBad = control;
    }
    setErrors(next);
    if (firstBad) {
      firstBad.focus();
      setStatus('');
      return;
    }
    if (sending.current) return;
    sending.current = true;
    let result: FormResult;
    try {
      result = await onValid(form);
    } finally {
      sending.current = false;
    }
    if (typeof result !== 'string') {
      setStatus('');
      setProblem(result.error);
      return;
    }
    setProblem('');
    setStatus(result);
    if (!keep) form.reset();
  };

  return (
    <ErrorContext.Provider value={errors}>
      <form
        ref={ref}
        id={id}
        className={className}
        aria-label={ariaLabel}
        noValidate
        onSubmit={(event) => {
          void submit(event);
        }}
        onBlurCapture={(event) => {
          const el = event.target as unknown as Control;
          if ('name' in el && el.type !== 'radio') revalidate(el, false);
        }}
        onInputCapture={(event) => {
          const el = event.target as unknown as Control;
          if ('name' in el && errors[el.name || el.id]) revalidate(el, true);
        }}
      >
        {children}
        {problem ? (
          <p className="field-error" role="alert">
            {problem}
          </p>
        ) : null}
        <p
          role="status"
          className={cx('form-status', status && 'is-success', statusClassName)}
          hidden={!status}
        >
          {status ? (
            <>
              <Icon name="check" />
              <span>{status}</span>
            </>
          ) : null}
        </p>
      </form>
    </ErrorContext.Provider>
  );
}

interface FieldProps {
  label: string;
  name: string;
  type?: string;
  as?: 'input' | 'select' | 'textarea';
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  hint?: string;
  /** Field name this one must equal (password confirmation). */
  match?: string;
  full?: boolean;
  srOnlyLabel?: boolean;
  placeholder?: string;
  inputMode?: 'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
  readOnly?: boolean;
  defaultValue?: string;
  children?: ReactNode;
  id?: string;
}

/** A labelled input, select or textarea with its error message. */
export function Field({
  label,
  name,
  type = 'text',
  as = 'input',
  required = false,
  minLength,
  autoComplete,
  hint,
  match,
  full = false,
  srOnlyLabel = false,
  placeholder,
  inputMode,
  readOnly,
  defaultValue,
  children,
  id,
}: FieldProps) {
  const errors = useContext(ErrorContext);
  const auto = useId();
  const fieldId = id ?? `f-${auto.replace(/:/g, '')}`;
  const error = errors[name] ?? '';
  const common = {
    id: fieldId,
    name,
    required,
    autoComplete,
    'data-label': label,
    'aria-invalid': error ? ('true' as const) : undefined,
    'aria-describedby':
      [error ? `${fieldId}-error` : '', hint ? `${fieldId}-hint` : ''].filter(Boolean).join(' ') ||
      undefined,
    ...(match ? { 'data-match': match } : {}),
  };
  return (
    <div className={cx('field', full && 'full', error && 'has-error')}>
      <label htmlFor={fieldId} className={srOnlyLabel ? 'sr-only' : undefined}>
        {label}
      </label>
      {as === 'select' ? (
        <select {...common} defaultValue={defaultValue}>
          {children}
        </select>
      ) : as === 'textarea' ? (
        <textarea
          {...common}
          minLength={minLength}
          placeholder={placeholder}
          defaultValue={defaultValue}
        />
      ) : (
        <input
          {...common}
          type={type}
          inputMode={inputMode}
          minLength={minLength}
          placeholder={placeholder}
          readOnly={readOnly}
          defaultValue={defaultValue}
        />
      )}
      {hint ? (
        <p className="field-hint" id={`${fieldId}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field-error" id={`${fieldId}-error`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A checkbox or radio button with its label; checkboxes can be required. */
export function Check({
  name,
  type = 'checkbox',
  required = false,
  value,
  defaultChecked,
  children,
}: {
  name: string;
  type?: 'checkbox' | 'radio';
  required?: boolean;
  value?: string;
  defaultChecked?: boolean;
  children: ReactNode;
}) {
  const errors = useContext(ErrorContext);
  const error = errors[name] ?? '';
  return (
    <>
      <label className="check">
        <input
          type={type}
          name={name}
          value={value}
          required={required}
          defaultChecked={defaultChecked}
          aria-invalid={error ? 'true' : undefined}
        />
        <span>{children}</span>
      </label>
      {error ? <p className="field-error">{error}</p> : null}
    </>
  );
}

/** A text field of a submitted form ("" when it is missing). */
export function formValue(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
}
