import { describe, expect, it } from 'vitest';

import { parseTaxRates, taxMinor } from './us';

describe('US sales tax', () => {
  it('reads state rates and taxes only listed states', () => {
    const rates = parseTaxRates('NY:8.875, CA:7.25');
    expect(rates).toEqual({ NY: 8.875, CA: 7.25 });
    expect(taxMinor(4400, 'NY', rates ?? {})).toBe(391);
    expect(taxMinor(4400, 'TX', rates ?? {})).toBe(0);
    expect(parseTaxRates(undefined)).toEqual({});
  });

  it('refuses a setting it cannot read', () => {
    for (const bad of ['NY=8', 'XX:5', 'NY:80', 'ny:8']) expect(parseTaxRates(bad)).toBeNull();
  });
});
