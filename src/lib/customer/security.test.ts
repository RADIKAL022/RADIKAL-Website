import { describe, expect, it } from 'vitest';

import { normalizedEmail, oneTimeCode, readJsonBody, validEmail } from './security';

describe('customer authentication security helpers', () => {
  it('normalizes and validates account email addresses', () => {
    expect(normalizedEmail('  Person@Example.com ')).toBe('person@example.com');
    expect(validEmail('person@example.com')).toBe(true);
    expect(validEmail('not-an-email')).toBe(false);
  });

  it('generates six-digit one-time codes, including leading zeroes', () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      expect(oneTimeCode()).toMatch(/^\d{6}$/);
    }
  });

  it('reads a JSON object and refuses oversized or non-object bodies', async () => {
    const post = (body: string) => new Request('https://radikal.co', { method: 'POST', body });
    await expect(readJsonBody(post('{"a":1}'))).resolves.toEqual({ a: 1 });
    await expect(readJsonBody(post('[1]'))).resolves.toBe('invalid');
    await expect(readJsonBody(post('{"a":"' + 'x'.repeat(50) + '"}'), 20)).resolves.toBe(
      'too_large',
    );
  });
});
