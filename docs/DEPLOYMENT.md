# Deployment and setup

The site runs on **Vercel** (free Hobby plan is enough), the code and content live on **GitHub**,
and editors log in to the CMS with **GitHub** through a small OAuth handler inside this project
(`/api/auth`, `/api/callback`). No Netlify, no database, no paid service.

Current values (change them in one place, the environment variables):

| Setting                   | Value                                                                |
| ------------------------- | -------------------------------------------------------------------- |
| Repository                | `Hadi20Diab/radikal-website` (will move to the RADIKAL organisation) |
| Production domain         | `https://radikal.co`                                                 |
| Admin (CMS) domain        | `https://admin.radikal.co`, or a free `*.vercel.app` domain (§4b)    |
| Branch the CMS commits to | `main`                                                               |

## Go live in 10 steps (summary)

1. GitHub OAuth App: homepage `https://radikal.co`, callback `https://<admin domain>/api/callback`
   (§2). Copy the Client ID and generate a Client secret.
2. <https://vercel.com/new> → import `radikal-website` → Next.js preset, Node **24.x** (§3).
3. Environment variables (Production): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADMIN_URL` (only if
   the admin has its own domain), `GITHUB_REPO`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (§1).
4. **Deploy**, then open the `*.vercel.app` URL and check a few pages.
5. Domains → add `radikal.co` (+ `www.radikal.co` redirecting to it) and set the DNS records (§4).
6. Domains → add the admin domain (`admin.radikal.co` with a `CNAME` to `cname.vercel-dns.com`,
   or a free one such as `radikal-admin.vercel.app`) (§4b).
7. **Redeploy** (Deployments → ⋯ → Redeploy) so the variables and domains are used.
8. Check: `https://radikal.co/robots.txt` and `/sitemap.xml`; `https://<admin domain>/robots.txt`
   says `Disallow: /`; `https://<admin domain>/admin/config.yml` shows the right repo.
9. Add Nora as a collaborator with **Write** access (§5), then log in once at
   `https://<admin domain>` → **Login with GitHub** → edit → **Publish** → wait 1–2 minutes.
10. Google Search Console: add `radikal.co`, submit `https://radikal.co/sitemap.xml` (do **not** add
    the admin domain).

## 1. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables** (Production; also Preview if
you want to test the CMS on preview URLs). Never commit them; `.env.example` lists them.

| Name                    | Example                      | Used for                                                                                                      |
| ----------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`  | `https://radikal.co`         | Canonical URLs, sitemap, Open Graph, "View Live" links in the CMS                                             |
| `NEXT_PUBLIC_ADMIN_URL` | `https://admin.radikal.co`   | Optional. The CMS domain: CMS `base_url`, OAuth redirect and `postMessage` origin (§4b). Defaults to the site |
| `GITHUB_REPO`           | `Hadi20Diab/radikal-website` | CMS backend repository and the write-permission check                                                         |
| `GITHUB_CLIENT_ID`      | `Iv1.0123…` / `Ov23…`        | GitHub OAuth App                                                                                              |
| `GITHUB_CLIENT_SECRET`  | `••••`                       | GitHub OAuth App (server-side only, marked _Sensitive_)                                                       |
| `GITHUB_BRANCH`         | `main`                       | Optional, defaults to `main`                                                                                  |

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
   - **Authorization callback URL:** `https://<admin domain>/api/callback`, i.e.
     `https://admin.radikal.co/api/callback` with a separate admin domain, or
     `https://radikal.co/api/callback` without one
3. **Register application**, then **Generate a new client secret**.
4. Copy the **Client ID** and the **Client secret** into Vercel as `GITHUB_CLIENT_ID` and
   `GITHUB_CLIENT_SECRET`, then redeploy (Deployments → ⋯ → Redeploy).

An OAuth App has exactly one callback URL, so the CMS login works on one domain: the admin domain
(`NEXT_PUBLIC_ADMIN_URL`, or the site when that is not set). To log in somewhere else as well (for
example a preview deployment), create a second OAuth App for that domain and set its values plus
`NEXT_PUBLIC_ADMIN_URL` for that Vercel environment.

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

## 4b. A separate domain for the content manager (optional, recommended)

One Vercel project serves both the site and the CMS; the admin domain is just another domain on
the same project, so there is nothing extra to deploy or pay for. Either:

- **Subdomain:** Vercel → Project → **Settings → Domains → Add** `admin.radikal.co`; at the DNS
  provider add `CNAME`, host `admin`, value `cname.vercel-dns.com`.
- **Free domain:** Vercel → Project → **Settings → Domains → Add** `radikal-admin.vercel.app` (any
  free `*.vercel.app` name that is available). No DNS needed.

Then set `NEXT_PUBLIC_ADMIN_URL` to that origin (e.g. `https://admin.radikal.co`), make the OAuth
App callback `https://admin.radikal.co/api/callback`, and **redeploy**. What changes
(`src/lib/admin-host.ts`):

| On the admin domain                                                          | On the site                                           |
| ---------------------------------------------------------------------------- | ----------------------------------------------------- |
| `/` opens the CMS                                                            | `/admin` redirects to the admin domain                |
| public pages redirect to the site (no duplicate copy of the site)            | pages, sitemap and robots.txt as before               |
| every response sends `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` | `/admin`, `/api`, `/cms-preview`: noindex             |
| `robots.txt` is `Disallow: /`                                                | robots.txt disallows `/admin`, `/api`, `/cms-preview` |

So the admin has no search presence: it is never in the sitemap, never linked from the site, and
every admin response is marked noindex (also the admin page itself, by `<meta name="robots">`).

## 5. Give Nora (or anyone) editing access

The CMS only lets in GitHub users with **write** access to the repository; everyone else is
refused after logging in.

1. Nora creates a free GitHub account (<https://github.com/signup>) if she has none.
2. Repository → **Settings → Collaborators** (organisation: **Settings → Collaborators and teams**)
   → **Add people** → her username → role **Write**.
3. She accepts the email invitation, then opens the admin (`https://admin.radikal.co`, or
   `https://radikal.co/admin` without an admin domain) → **Login with GitHub** → **Authorize**.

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

| Symptom                                                            | Cause and fix                                                                                                                                 |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin` login popup says "not configured"                         | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` or `GITHUB_REPO` missing in Vercel → add, redeploy                                                 |
| GitHub says "redirect_uri is not associated with this application" | OAuth App callback must be exactly `https://<admin domain>/api/callback`, and `NEXT_PUBLIC_ADMIN_URL` (or `NEXT_PUBLIC_SITE_URL`) that domain |
| "Your GitHub account does not have write access"                   | Add the user as collaborator with **Write**                                                                                                   |
| Login popup closes but CMS stays on the login screen               | The CMS was opened on a different domain than `NEXT_PUBLIC_ADMIN_URL` / `NEXT_PUBLIC_SITE_URL`; use that domain                               |
| Build fails after an edit with `Content error in …`                | The message names the file and field; fix it in the CMS or revert the commit (README)                                                         |
| Too many login attempts (429)                                      | Wait a minute (10 attempts per minute per address)                                                                                            |
