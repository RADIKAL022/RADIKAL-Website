/** The shop ships within the United States only, and adds sales tax by the buyer's state. */

export const US_STATES: readonly (readonly [code: string, name: string])[] = [
  ['AL', 'Alabama'],
  ['AK', 'Alaska'],
  ['AZ', 'Arizona'],
  ['AR', 'Arkansas'],
  ['CA', 'California'],
  ['CO', 'Colorado'],
  ['CT', 'Connecticut'],
  ['DE', 'Delaware'],
  ['DC', 'District of Columbia'],
  ['FL', 'Florida'],
  ['GA', 'Georgia'],
  ['HI', 'Hawaii'],
  ['ID', 'Idaho'],
  ['IL', 'Illinois'],
  ['IN', 'Indiana'],
  ['IA', 'Iowa'],
  ['KS', 'Kansas'],
  ['KY', 'Kentucky'],
  ['LA', 'Louisiana'],
  ['ME', 'Maine'],
  ['MD', 'Maryland'],
  ['MA', 'Massachusetts'],
  ['MI', 'Michigan'],
  ['MN', 'Minnesota'],
  ['MS', 'Mississippi'],
  ['MO', 'Missouri'],
  ['MT', 'Montana'],
  ['NE', 'Nebraska'],
  ['NV', 'Nevada'],
  ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'],
  ['NM', 'New Mexico'],
  ['NY', 'New York'],
  ['NC', 'North Carolina'],
  ['ND', 'North Dakota'],
  ['OH', 'Ohio'],
  ['OK', 'Oklahoma'],
  ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'],
  ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'],
  ['SD', 'South Dakota'],
  ['TN', 'Tennessee'],
  ['TX', 'Texas'],
  ['UT', 'Utah'],
  ['VT', 'Vermont'],
  ['VA', 'Virginia'],
  ['WA', 'Washington'],
  ['WV', 'West Virginia'],
  ['WI', 'Wisconsin'],
  ['WY', 'Wyoming'],
];

export const US_COUNTRY = 'United States';

export const isUsState = (code: string) => US_STATES.some(([state]) => state === code);

export const isUsZip = (zip: string) => /^\d{5}(-\d{4})?$/.test(zip);

/** Percent by state, e.g. `{ NY: 8.875 }`. A state that is not listed is not taxed. */
export type TaxRates = Readonly<Partial<Record<string, number>>>;

/**
 * Reads `SHOP_TAX_RATES`, written like `NY:8.875,CA:7.25`. Null means it cannot be trusted, so no
 * payment may be taken with it.
 */
export function parseTaxRates(value: string | undefined): TaxRates | null {
  const rates: Record<string, number> = {};
  for (const entry of (value ?? '').split(',')) {
    if (!entry.trim()) continue;
    const match = /^\s*([A-Z]{2})\s*:\s*(\d{1,2}(?:\.\d{1,3})?)\s*$/.exec(entry);
    const state = match?.[1];
    const rate = Number(match?.[2]);
    if (!state || !isUsState(state) || rate > 20) return null;
    rates[state] = rate;
  }
  return rates;
}

/** Tax on the goods, rounded to the cent. Shipping is not taxed. */
export function taxMinor(subtotalMinor: number, state: string, rates: TaxRates): number {
  return Math.round((subtotalMinor * (rates[state] ?? 0)) / 100);
}
