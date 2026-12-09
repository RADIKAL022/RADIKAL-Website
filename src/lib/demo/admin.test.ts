import { describe, expect, it } from 'vitest';

import { checkAdminPassword, isAdminLogin } from './admin';

describe('RADIKAL ADMIN demo sign-in', () => {
  it('recognises the admin account by the part before the @, in any case', () => {
    expect(isAdminLogin('radikal-admin@gmail.com')).toBe(true);
    expect(isAdminLogin('  RADIKAL-Admin@example.org')).toBe(true);
    expect(isAdminLogin('radikal@gmail.com')).toBe(false);
    expect(isAdminLogin('someone@radikal-admin.com')).toBe(false);
  });

  it('rejects a wrong or empty password', async () => {
    expect(await checkAdminPassword('')).toBe(false);
    expect(await checkAdminPassword('password123')).toBe(false);
  });
});
