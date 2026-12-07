/**
 * Where the site's repository lives. Only environment variables hold the owner and name, so
 * moving the repository (e.g. to the RADIKAL organisation) is a configuration change.
 *
 * Order: `GITHUB_REPO`, then Vercel's automatic `VERCEL_GIT_REPO_OWNER`/`VERCEL_GIT_REPO_SLUG`.
 * Used by the OAuth routes and by scripts/generate-cms-config.ts (so: relative imports only).
 */
export function resolveGithubRepo(
  env: Readonly<Record<string, string | undefined>>,
): string | null {
  const explicit = env.GITHUB_REPO?.trim();
  if (explicit) return explicit;
  const owner = env.VERCEL_GIT_REPO_OWNER?.trim();
  const slug = env.VERCEL_GIT_REPO_SLUG?.trim();
  return owner && slug ? `${owner}/${slug}` : null;
}

/** Branch Decap commits to. */
export function resolveGithubBranch(env: Readonly<Record<string, string | undefined>>): string {
  const branch = env.GITHUB_BRANCH?.trim();
  if (branch) return branch;
  return 'main';
}
