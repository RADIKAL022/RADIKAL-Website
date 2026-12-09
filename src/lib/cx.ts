/**
 * Joins class names, skipping anything falsy: `cx('nav-item', open && 'is-open')`.
 * Used instead of template strings because the Tailwind prettier plugin trims the space in front
 * of a conditional class inside a template (`nav-item${open ? ' is-open' : ''}` loses it).
 */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
