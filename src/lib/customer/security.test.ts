import { describe, expect, it } from 'vitest';

import {
  hashPassword,
  normalizedEmail,
  oneTimeCode,
  validEmail,
  validPassword,
  verifyPassword,
} from './security';

describe('customer authentication security helpers', () => {
  it('hashes passwords with unique salts and verifies the original value', async () => {
    const first = await hashPassword('a-long-customer-password');
    const second = await hashPassword('a-long-customer-password');

    expect(first).not.toBe(second);
    expect(first).not.toContain('a-long-customer-password');
    await expect(verifyPassword('a-long-customer-password', first)).resolves.toBe(true);
    await expect(verifyPassword('a-different-password', first)).resolves.toBe(false);
  });

  it('normalizes and validates account email and password inputs', () => {
    expect(normalizedEmail('  Person@Example.com ')).toBe('person@example.com');
    expect(validEmail('person@example.com')).toBe(true);
    expect(validEmail('not-an-email')).toBe(false);
    expect(validPassword('twelve-character')).toBe(true);
    expect(validPassword('short')).toBe(false);
  });

  it('generates six-digit one-time codes, including leading zeroes', () => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      expect(oneTimeCode()).toMatch(/^\d{6}$/);
    }
  });
});
