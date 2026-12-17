import { describe, expect, it } from 'vitest';

import type { Section, Site } from '@/types/content';

import { isBagHref, visibleSections, withoutSubscriptionLinks } from './subscription-visibility';

const link = (label: string, href: string) => ({ label, href });

const site = {
  header: { button: link('Get the Bag', '/the-bag#subscribe') },
  menu: [
    { label: 'Shop', href: '/shop', kind: 'shop', activeOn: [], children: [] },
    {
      label: 'The Bag',
      href: '/the-bag',
      kind: 'link',
      activeOn: [],
      children: [link('How it works', '/the-bag#how-it-works')],
    },
    {
      label: 'Our Impact',
      href: '/our-impact',
      kind: 'link',
      activeOn: [],
      children: [link('Bag', '/the-bag'), link('About Us', '/about')],
    },
  ],
  footer: {
    groups: [
      { title: 'The Bag', links: [link('Subscribe now', '/the-bag#subscribe')] },
      { title: 'Customer Care', links: [link('FAQs', '/faq'), link('Bag FAQ', '/the-bag#faq')] },
      { title: 'My Account', href: '/account', links: [] },
    ],
  },
} as unknown as Site;

describe('subscription visibility', () => {
  it('recognises links to the retired bag page only', () => {
    expect(isBagHref('/the-bag')).toBe(true);
    expect(isBagHref('/the-bag#subscribe')).toBe(true);
    expect(isBagHref('/the-bag?from=menu')).toBe(true);
    expect(isBagHref('/shop')).toBe(false);
    expect(isBagHref('/the-bags-review')).toBe(false);
    expect(isBagHref(undefined)).toBe(false);
  });

  it('removes bag links from the menu and footer, and drops emptied columns', () => {
    const filtered = withoutSubscriptionLinks(site);
    expect(filtered.menu.map((item) => item.label)).toEqual(['Shop', 'Our Impact']);
    expect(filtered.menu[1]?.children.map((child) => child.href)).toEqual(['/about']);
    expect(filtered.footer.groups.map((group) => group.title)).toEqual([
      'Customer Care',
      'My Account',
    ]);
    expect(filtered.footer.groups[0]?.links.map((link) => link.href)).toEqual(['/faq']);
  });

  it('does not change the site data it was given', () => {
    withoutSubscriptionLinks(site);
    expect(site.menu).toHaveLength(3);
    expect(site.footer.groups).toHaveLength(3);
  });

  it('renders no subscription sections and keeps the others in order', () => {
    const sections = [
      { type: 'hero', heading: 'Hello' },
      { type: 'subscription', heading: 'Pick a subscription' },
      { type: 'textBlock', heading: 'After' },
    ] as unknown as Section[];
    expect(visibleSections(sections).map((section) => section.type)).toEqual(['hero', 'textBlock']);
  });
});
