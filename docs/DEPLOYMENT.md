# Deployment and setup

> This guide describes the previous Git publishing deployment. For the D1/R2 branch, use the [storage setup and cutover guide](D1-R2-STORAGE.md).

The site is a **Next.js static + SSR app deployed to Cloudflare Workers** via
[OpenNext](https://opennext.js/cloudflare) (`@opennextjs/cloudflare`). The code and content live on
**GitHub**, and editors log in to the CMS with **GitHub** through a small OAuth handler inside this
project (`/api/auth`, `/api/callback`). Deploys are automatic with **Cloudflare Workers Builds**
(Git-connected); there is no database.

Current values (change them in one place, the environment variables):

| Setting                   | Value                                                       |
| ------------------------- | ----------------------------------------------------------- |
| Repository                | `RADIKAL022/RADIKAL-Website`                                |
| Production domain         | `https://radikal.co`                                        |
| Admin (CMS) domain        | `https://admin.radikal.co`, or the site domain itself (§4b) |
| Branch the CMS commits to | `main`                                                      |

Key repo files: `wrangler.jsonc` (Worker name `radikal-website`, entry `.open-next/worker.js`,
assets binding `ASSETS`, self-reference service binding, Images binding `IMAGES`, observability on)
and `package.json` scripts (`preview` / `deploy` run `opennextjs-cloudflare build` then
`preview` / `deploy`). No KV, R2, D1 or other bindings are needed.

> **Editor login changed (16 December 2026).** Editors now sign in with an emailed code; see
> `D1-R2-STORAGE.md`. The GitHub OAuth steps below apply only with `CMS_GITHUB_LOGIN=1`.

## Go live in 10 steps (summary)

1. GitHub OAuth App: homepage `https://radikal.co`, callback `https://<admin domain>/api/callback`
   (§2). Copy the Client ID and generate a Client secret.
2. Cloudflare dashboard → **Compute (Workers) → Create → Import a Git repository** → pick
   `RADIKAL022/RADIKAL-Website` (§3). Node version: **24** (`.nvmrc` already pins it).
3. Build variables (§1): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADMIN_URL` (only if the admin has its
   own domain), `GITHUB_REPO`, `GITHUB_CLIENT_ID`. Worker **Variables and Secrets**:
   `GITHUB_CLIENT_SECRET` (§1).
4. **Deploy** (Workers Builds runs `npx opennextjs-cloudflare build` +
   `npx opennextjs-cloudflare deploy`), then open the `*.workers.dev` URL and check a few pages.
5. Workers → `radikal-website` → **Settings → Domains & Routes → Add Custom Domain** → `radikal.co`
   (+ `www.radikal.co` as a redirect or separate domain) (§4).
6. Add the admin domain the same way (`admin.radikal.co`) if you use one (§4b).
7. **Redeploy** (Deployments → Retry deployment) so the new variables and domains are used.
8. Check: `https://radikal.co/robots.txt` and `/sitemap.xml`; `https://<admin domain>/robots.txt`
   says `Disallow: /`; `https://<admin domain>/admin/config.yml` shows the right repo.
9. Add Nora as a collaborator with **Write** access (§5), then log in once at
   `https://<admin domain>` → **Login with GitHub** → edit → **Publish** → wait 1–2 minutes.
10. Google Search Console: add `radikal.co`, submit `https://radikal.co/sitemap.xml` (do **not** add
    the admin domain).

Note: the `IMAGES` binding in `wrangler.jsonc` (used by `next/image` for resizing/AVIF/WebP)
requires a **paid Workers plan** ($5/month). On the free plan, either upgrade or remove the
`images` block and let images ship as-is.

## 1. Environment variables

Split across two places in the Cloudflare dashboard; never commit them (`.env.example` lists them).

**Build variables** — Workers → `radikal-website` → **Settings → Build → Variables and Secrets**
(they are inlined into the bundle at build time, so they must exist when `opennextjs-cloudflare
build` runs; set them for Production builds, and Preview if you want to test the CMS on preview
branches):

| Name                    | Example                      | Used for                                                                                                      |
| ----------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`  | `https://radikal.co`         | Canonical URLs, sitemap, Open Graph, "View Live" links in the CMS                                             |
| `NEXT_PUBLIC_ADMIN_URL` | `https://admin.radikal.co`   | Optional. The CMS domain: CMS `base_url`, OAuth redirect and `postMessage` origin (§4b). Defaults to the site |
| `GITHUB_REPO`           | `RADIKAL022/RADIKAL-Website` | CMS backend repository and the write-permission check                                                         |
| `GITHUB_CLIENT_ID`      | `Iv1.0123…` / `Ov23…`        | GitHub OAuth App (public)                                                                                     |

**Runtime variables and secrets** — Workers → `radikal-website` → **Settings → Variables and
Secrets** (read by the Worker on every request):

| Name                   | Example | Used for                                         |
| ---------------------- | ------- | ------------------------------------------------ |
| `GITHUB_CLIENT_SECRET` | `••••`  | GitHub OAuth token exchange (mark as **Secret**) |
| `GITHUB_BRANCH`        | `main`  | Optional, defaults to `main`                     |

(`NEXT_PUBLIC_*` values above can be repeated here so runtime code sees them too; OpenNext exposes
Worker vars as `process.env`.)

If `GITHUB_REPO` is missing at build time the build still succeeds — `config.yml` is generated with
a placeholder and a warning (the hard failure only triggers on Vercel production builds, which are
not used). If `NEXT_PUBLIC_SITE_URL` is missing, sensible defaults apply but set it explicitly for
canonical URLs.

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
4. Copy the **Client ID** into Build variables as `GITHUB_CLIENT_ID`, and the **Client secret**
   into Variables and Secrets as `GITHUB_CLIENT_SECRET`, then retry the deployment.

An OAuth App has exactly one callback URL, so the CMS login works on one domain: the admin domain
(`NEXT_PUBLIC_ADMIN_URL`, or the site when that is not set). To log in somewhere else as well (for
example a preview branch URL), create a second OAuth App for that domain and set its values plus
`NEXT_PUBLIC_ADMIN_URL` for that environment.

## 3. Create the Cloudflare Worker project (Workers Builds)

1. Cloudflare dashboard → **Compute (Workers)** → **Create** → **Import a Git repository** →
   connect GitHub and choose `RADIKAL022/RADIKAL-Website` (installs the Cloudflare GitHub app).
2. Project name: `radikal-website` (matches `wrangler.jsonc`).
3. **Build command:** `npx opennextjs-cloudflare build`
   **Deploy command:** `npx opennextjs-cloudflare deploy`
   (equivalently a single deploy command `npm run deploy`, which does both).
4. **Build variables:** add the §1 build variables. Node version: `.nvmrc` (24) is used
   automatically; to be explicit, set the build variable `NODE_VERSION=24`.
5. **Deploy.** Every push to `main` (including every CMS publish) now deploys production
   automatically; non-production branches get their own preview URLs.

First deploy creates the `radikal-website` Worker. The `WORKER_SELF_REFERENCE` service binding and
the `ASSETS` static-assets binding are created/updated by wrangler on every deploy — no manual
setup. The `IMAGES` binding requires the paid plan (see note above).

## 4. Connect the domain radikal.co

1. Cloudflare dashboard → Workers → `radikal-website` → **Settings → Domains & Routes → Add →
   Custom domain** → `radikal.co`. If the domain's DNS is on Cloudflare, the route and certificate
   are set up automatically; otherwise add the domain to Cloudflare (free plan) first, or follow the
   DNS instructions shown.
2. Add `www.radikal.co` as a second custom domain or a Bulk Redirect / redirect rule to
   `radikal.co`.
3. HTTPS certificates are issued automatically by Cloudflare.
4. Make sure `NEXT_PUBLIC_SITE_URL=https://radikal.co` is set as a build variable and redeploy.

Old Wix addresses (`/investinsaradi`, `/s-projects-side-by-side`, `/blank-1`, …, and
`/radikal/<page>`) redirect permanently to the new ones (`src/lib/redirects.ts`), so links and
search rankings carry over.

## 4b. A separate domain for the content manager (optional, recommended)

One Worker serves both the site and the CMS; the admin domain is just another custom domain on the
same Worker, so there is nothing extra to deploy or pay for:

- **Subdomain:** Workers → `radikal-website` → **Settings → Domains & Routes → Add** →
  `admin.radikal.co` (DNS on Cloudflare configures itself).

Then set `NEXT_PUBLIC_ADMIN_URL` to that origin (e.g. `https://admin.radikal.co`) as a **build
variable**, make the OAuth App callback `https://admin.radikal.co/api/callback`, and **redeploy**.
What changes (`src/lib/admin-host.ts`):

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

## 6. Moving the repository to another GitHub owner/organisation

Moving is configuration only; no code changes.

1. GitHub → repository **Settings → General → Danger zone → Transfer** → the target organisation
   (GitHub redirects the old URL, but update everything below anyway).
2. Create a new OAuth App **under the organisation** (step 2 above, same URLs) and generate a secret.
   Delete the old personal OAuth App afterwards.
3. Cloudflare dashboard → Workers → `radikal-website` → **Settings → Build → Git** → **Disconnect**,
   then reconnect the repository under the new owner (re-install the Cloudflare GitHub app if asked).
4. Update the variables: `GITHUB_REPO=<org>/radikal-website`, plus the new OAuth App's
   `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
5. **Retry deployment.** Check `https://radikal.co/admin/config.yml` shows the new repo, then log
   in to `/admin` once to confirm.
6. Re-add editors as organisation members/collaborators with **Write** access.
7. Locally: `git remote set-url origin https://github.com/<org>/radikal-website.git`.

## 7. Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci` (frozen lockfile), format
check, lint, type-check, unit tests, build, Playwright smoke + admin tests, and `npm audit` for
production dependencies. Dependabot (`.github/dependabot.yml`) opens weekly grouped update PRs.

Recommended (GitHub → Settings → Branches): protect `main` with "Require status checks to pass"
for **CI / verify** on pull requests. CMS commits go straight to `main` by design (simple
publishing); if one fails validation, Workers Builds keeps serving the previous deployment.

## 8. Troubleshooting

| Symptom                                                            | Cause and fix                                                                                                                                 |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin` login popup says "not configured"                         | `GITHUB_CLIENT_ID` (build variables) or `GITHUB_CLIENT_SECRET` (Variables and Secrets) or `GITHUB_REPO` missing → add, redeploy               |
| GitHub says "redirect_uri is not associated with this application" | OAuth App callback must be exactly `https://<admin domain>/api/callback`, and `NEXT_PUBLIC_ADMIN_URL` (or `NEXT_PUBLIC_SITE_URL`) that domain |
| "Your GitHub account does not have write access"                   | Add the user as collaborator with **Write**                                                                                                   |
| Login popup closes but CMS stays on the login screen               | The CMS was opened on a different domain than `NEXT_PUBLIC_ADMIN_URL` / `NEXT_PUBLIC_SITE_URL`; use that domain                               |
| Build fails after an edit with `Content error in …`                | The message names the file and field; fix it in the CMS or revert the commit (README)                                                         |
| Too many login attempts (429)                                      | Wait a minute (10 attempts per minute per address)                                                                                            |
| Workers Builds build fails with a Node version error               | Set the build variable `NODE_VERSION=24` (matches `.nvmrc` and `engines`)                                                                     |
| Deploy fails mentioning `IMAGES` / Images binding                  | The Images binding needs a paid Workers plan — upgrade, or remove the `images` block from `wrangler.jsonc`                                    |
