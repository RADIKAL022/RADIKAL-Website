export const HOME_SLUG = 'home';

export function pathForSlug(slug: string): string {
  return slug === HOME_SLUG ? '/' : `/${slug}`;
}
