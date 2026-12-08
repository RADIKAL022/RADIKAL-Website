import { Poppins } from 'next/font/google';

/**
 * The new-look reference uses Poppins for both headings and body copy.
 * next/font self-hosts the Latin subset and sizes fallbacks to avoid layout shift.
 */
export const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-poppins',
});
