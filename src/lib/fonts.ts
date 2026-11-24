import { Fraunces, Nunito_Sans } from 'next/font/google';

/**
 * The Wix site used "Fraunces 120pt Light" for headings and "Avenir LT 35 Light" for body copy.
 * Fraunces is a free Google font; Nunito Sans is the closest free match for Avenir.
 * next/font self-hosts both and sizes fallbacks to avoid layout shift.
 */
export const fraunces = Fraunces({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400'],
  display: 'swap',
  variable: '--font-fraunces',
});

export const nunitoSans = Nunito_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '600'],
  display: 'swap',
  variable: '--font-nunito-sans',
});
