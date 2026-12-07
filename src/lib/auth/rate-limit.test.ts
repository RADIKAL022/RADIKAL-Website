import { describe, expect, it } from 'vitest';

import { clientKey, createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows up to the limit per window, then resets', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('a', 10)).toBe(true);
    expect(limiter.allow('a', 20)).toBe(false);
    expect(limiter.allow('b', 20)).toBe(true);
    expect(limiter.allow('a', 1000)).toBe(true);
  });

  it('never stores more than maxKeys addresses', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 2 });
    limiter.allow('a', 0);
    limiter.allow('b', 0);
    limiter.allow('c', 0);
    // "a" was evicted, so it starts a fresh window.
    expect(limiter.allow('a', 1)).toBe(true);
  });
});

describe('clientKey', () => {
  it('uses the first forwarded address, then x-real-ip', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '203.0.113.1, 10.0.0.1' }))).toBe(
      '203.0.113.1',
    );
    expect(clientKey(new Headers({ 'x-real-ip': '203.0.113.2' }))).toBe('203.0.113.2');
    expect(clientKey(new Headers())).toBe('unknown');
  });
});
