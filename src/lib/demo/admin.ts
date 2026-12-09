/**
 * The RADIKAL ADMIN account on the demo sign-in form (as in the design's dashboard login): signing
 * in with it opens the content manager at /admin. Only the SHA-256 hash of "USERNAME\nPASSWORD" is
 * kept here. This is a convenience, not security: the content manager asks for its own login
 * (the local backend while editing on this computer, GitHub once the site is live).
 */
const ADMIN_USER = 'RADIKAL-ADMIN';
const ADMIN_HASH = 'a7d579055023ff164555136568a6bd988c4782a119d3dc27f07b02c559d82c44';

/** True when the email is the admin account: the part before the @ is RADIKAL-ADMIN. */
export function isAdminLogin(email: string): boolean {
  return (email.split('@')[0] ?? '').trim().toUpperCase() === ADMIN_USER;
}

/** Checks the password for the admin account without keeping it anywhere. */
export async function checkAdminPassword(password: string): Promise<boolean> {
  if (typeof crypto === 'undefined' || !('subtle' in crypto)) return false;
  const bytes = new TextEncoder().encode(`${ADMIN_USER}\n${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
  return hex === ADMIN_HASH;
}
