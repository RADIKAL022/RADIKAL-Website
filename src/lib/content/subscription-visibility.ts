import type { Section, Site } from '@/types/content';

/** The retired subscription bag page. Visitors are redirected away from it (see `redirects.ts`). */
const BAG_PATH = '/the-bag';

/** True for a link to the retired bag page, with or without a `#hash` or `?query`. */
export function isBagHref(href: string | undefined): boolean {
  if (!href) return false;
  const path = href.split(/[?#]/)[0] ?? '';
  return path === BAG_PATH || path.startsWith(`${BAG_PATH}/`);
}

/**
 * Removes bag links from the shared site data, so old published content that still names the
 * bag cannot show it in the header, menu or footer. A footer column that only held bag links
 * is dropped with them.
 */
export function withoutSubscriptionLinks(site: Site): Site {
  const menu = site.menu
    .filter((item) => !isBagHref(item.href))
    .map((item) => ({
      ...item,
      children: item.children.filter((child) => !isBagHref(child.href)),
    }));
  const groups = site.footer.groups.flatMap((group) => {
    if (isBagHref(group.href)) return [];
    const links = group.links.filter((link) => !isBagHref(link.href));
    if (links.length === 0 && group.links.length > 0 && !group.href) return [];
    return [{ ...group, links }];
  });
  return { ...site, menu, footer: { ...site.footer, groups } };
}

/** Sections a visitor sees. The subscription section renders nothing; its schema stays for old content. */
export function visibleSections(sections: readonly Section[]): Section[] {
  return sections.filter((section) => section.type !== 'subscription');
}
