/** Plain formatting helpers (safe to use in server components). */

export function money(n: number): string {
  return `$${(Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0)}`;
}

export function money2(n: number): string {
  return `$${(Math.round(n * 100) / 100).toFixed(2)}`;
}

export function formatDate(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}
