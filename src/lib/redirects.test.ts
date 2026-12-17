import { describe, expect, it } from 'vitest';

import { legacyRedirects } from './redirects';

describe('legacy redirects', () => {
  it('sends the retired bag page and its old aliases to the shop', () => {
    const rules = legacyRedirects();
    expect(rules).toContainEqual({ source: '/the-bag', destination: '/shop', permanent: true });
    expect(rules).toContainEqual({
      source: '/radikal/the-bag',
      destination: '/shop',
      permanent: true,
    });
  });
});
