# Deployment and setup

The site runs on **Vercel** (free Hobby plan is enough), the code and content live on **GitHub**,
and editors log in to the CMS with **GitHub** through a small OAuth handler inside this project
(`/api/auth`, `/api/callback`). No Netlify, no database, no paid service.

Current values (change them in one place, the environment variables):

| Setting                   | Value                                                                |
| ------------------------- | -------------------------------------------------------------------- |
| Repository                | `Hadi20Diab/radikal-website` (will move to the RADIKAL organisation) |
| Production domain         | `https://radikal.co`                                                 |
| Branch the CMS commits to | `main`                                                               |

## 1. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production; also Preview if
you want to test the CMS on preview URLs). Never commit them; `.env.example` lists them.

| Name                   | Example                      | Used for                                                                                     |
| ---------------------- | ---------------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | `https://radikal.co`         | Canonical URLs, sitemap, Open Graph, CMS `base_url`, OAuth redirect and `postMessage` origin |
| `GITHUB_REPO`          | `Hadi20Diab/radikal-website` | CMS backend repository and the write-permission check                                        |
| `GITHUB_CLIENT_ID`     | `Iv1.0123…` / `Ov23…`        | GitHub OAuth App                                                                             |
| `GITHUB_CLIENT_SECRET` | `••••`                       | GitHub OAuth App (server-side only, marked _Sensitive_)                                      |
| `GITHUB_BRANCH`        | `main`                       | Optional, defaults to `main`                                                                 |

If `GITHUB_REPO` is missing, the build falls back to Vercel's own `VERCEL_GIT_REPO_OWNER` /
`VERCEL_GIT_REPO_SLUG`, and fails on production if neither is available. If
`NEXT_PUBLIC_SITE_URL` is missing it falls back to `VERCEL_PROJECT_PRODUCTION_URL`.

`public/admin/config.yml` is generated from these values on every build
(`scripts/generate-cms-config.ts`), so the owner and domain never appear in the code.

## 2. Create the GitHub OAuth App

1. GitHub → your avatar → **Settings → Developer settings → OAuth Apps → New OAuth App**
   (for an organisation: **Organisation settings → Developer settings → OAuth Apps**).
2. Fill in:
   - **Application name:** `RADIKAL website CMS`
   - **Homepage URL:** `https://radikal.co`
   - **Authorization callback URL:** `https://radikal.co/api/callback`
3. **Register application**, then **Generate a new client secret**.
4. Copy the **Client ID** and the **Client secret** into Vercel as `GITHUB_CLIENT_ID` and
   `GITHUB_CLIENT_SECRET`, then redeploy (Deployments → ⋯ → Redeploy).

An OAuth App has exactly one callback URL, so the CMS login works on the production domain. To use
it on another domain (for example the `*.vercel.app` URL before the domain is connected), create a
second OAuth App for that domain and set its values plus `NEXT_PUBLIC_SITE_URL` for that
environment.

## 3. Create the Vercel project

1. <https://vercel.com/new> → **Import Git Repository** → choose `radikal-website`.
2. Framework preset: **Next.js** (detected). Build command and output: defaults. Node.js version:
   **24.x** (Settings → General; matches `.nvmrc` and `engines`).
3. Add the environment variables from step 1 and **Deploy**.

Every push to `main` (including every CMS publish) now deploys production automatically; pull
requests get preview deployments.

## 4. Connect the domain radikal.co

1. Vercel → Project → **Settings → Domains → Add** `radikal.co`, then add `www.radikal.co` and
   choose to redirect it to `radikal.co`.
2. At the DNS provider for radikal.co (where the domain was registered; remove the Wix records
   first: Wix → Domains → disconnect, or delete Wix's A/CNAME records):
   - `A` record, host `@`, value `76.76.21.21`
   - `CNAME` record, host `www`, value `cname.vercel-dns.com`

   (Use the exact values Vercel shows on the Domains page if they differ.) Alternatively switch the
   nameservers to Vercel's (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`).

3. Wait for Vercel to show **Valid Configuration**; HTTPS certificates are issued automatically.
4. Make sure `NEXT_PUBLIC_SITE_URL=https://radikal.co` and redeploy.

Old Wix addresses (`/investinsaradi`, `/s-projects-side-by-side`, `/blank-1`, …, and
`/radikal/<page>`) redirect permanently to the new ones (`src/lib/redirects.ts`), so links and
search rankings carry over.

## 5. Give Nora (or anyone) editing access

The CMS only lets in GitHub users with **write** access to the repository; everyone else is
refused after logging in.

1. Nora creates a free GitHub account (<https://github.com/signup>) if she has none.
2. Repository → **Settings → Collaborators** (organisation: **Settings → Collaborators and teams**)
   → **Add people** → her username → role **Write**.
3. She accepts the email invitation, then opens `https://radikal.co/admin` → **Login with GitHub**
   → **Authorize**.

To remove access, remove the collaborator. Tokens are never stored by the site; Decap keeps the
token in the editor's browser until she logs out.

## 6. Moving the repository to the RADIKAL organisation

Moving is configuration only; no code changes.

1. GitHub → repository **Settings → General → Danger zone → Transfer** → the RADIKAL organisation
   (GitHub redirects the old URL, but update everything below anyway).
2. Create a new OAuth App **under the organisation** (step 2 above, same URLs) and generate a secret.
   Delete the old personal OAuth App afterwards.
3. Vercel → Project → **Settings → Git** → **Disconnect**, then **Connect Git Repository** →
   `radikal/radikal-website` (install the Vercel GitHub app on the organisation if asked).
4. Vercel → **Environment Variables**: set `GITHUB_REPO=<org>/radikal-website`,
   `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to the new app's values.
5. **Redeploy** production. Check `https://radikal.co/admin/config.yml` shows the new repo, then log
   in to `/admin` once to confirm.
6. Re-add editors as organisation members/collaborators with **Write** access.
7. Locally: `git remote set-url origin https://github.com/<org>/radikal-website.git`.

## 7. Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci` (frozen lockfile), format
check, lint, type-check, unit tests, build, Playwright smoke + admin tests, and `npm audit` for
production dependencies. Dependabot (`.github/dependabot.yml`) opens weekly grouped update PRs.

Recommended (GitHub → Settings → Branches): protect `main` with "Require status checks to pass"
for **CI / verify** on pull requests. CMS commits go straight to `main` by design (simple
publishing); if one fails validation, Vercel keeps serving the previous deployment.

## 8. Troubleshooting

| Symptom                                                            | Cause and fix                                                                                                          |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `/admin` login popup says "not configured"                         | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` or `GITHUB_REPO` missing in Vercel → add, redeploy                          |
| GitHub says "redirect_uri is not associated with this application" | OAuth App callback URL must be exactly `https://<domain>/api/callback`, and `NEXT_PUBLIC_SITE_URL` must be that domain |
| "Your GitHub account does not have write access"                   | Add the user as collaborator with **Write**                                                                            |
| Login popup closes but CMS stays on the login screen               | `/admin` opened on a different domain than `NEXT_PUBLIC_SITE_URL` (e.g. `www.` or `*.vercel.app`); use the main domain |
| Build fails after an edit with `Content error in …`                | The message names the file and field; fix it in the CMS or revert the commit (README)                                  |
| Too many login attempts (429)                                      | Wait a minute (10 attempts per minute per address)                                                                     |
