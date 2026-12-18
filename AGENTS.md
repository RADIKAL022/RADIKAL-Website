# Project context

## Project

RADIKAL's public informational website, rebuilt from Wix. Public pages read published content from Cloudflare D1. Editors use Decap CMS to publish content to D1 and upload images to R2. Donation and newsletter integrations are not implemented; see `docs/CONTENT-INVENTORY.md` for owner decisions and content gaps.

## Stack and versions

- Node.js 24 (`.nvmrc`); npm 11 or newer.
- Next.js 16.4, React 19.3, TypeScript 6, Tailwind CSS 4, Zod 4.
- Vitest 5 for unit tests; Playwright 1 for browser tests.
- Cloudflare D1 stores validated site, page, catalog and article documents. Numbered migrations are in `migrations/`. R2 stores uploaded images.
- OpenNext and Wrangler provide Cloudflare Workers support. See `docs/D1-R2-STORAGE.md` for local bindings and production cutover.

## Structure

- `content/`: original site, page, shop and editorial documents for seed and fixture use.
- `docs/`: architecture, deployment, editor guide, content inventory/parity, quality report, and Wix source crawl.
- `public/admin/`: Decap CMS page and preview/editor scripts; `config.yml` is generated and ignored.
- `public/images/`, `public/videos/`: bundled assets. New editor uploads use R2.
- `src/app/`: App Router pages, metadata routes, CMS preview, and OAuth and content/media API routes.
- `src/components/`: layout, UI primitives, page renderer, typed content sections, and CMS live preview.
- `src/lib/`: content schemas/loader, CMS config, OAuth, security headers, SEO, redirects, Markdown, and design helpers.
- `scripts/`: CMS config generation, local editor startup, and Wix content-parity check.
- `e2e/`: Playwright tests; `src/**/*.test.ts`: Vitest tests; `test/stubs/`: test-only modules.

## Commands

- Install: `npm ci` (then `npx playwright install chromium` once for browser tests).
- Development: `npm run dev`; local editor: `npm run admin`. Initialize local D1 first (see `docs/D1-R2-STORAGE.md`).
- Build: `npm run build`. Build and serve the Worker locally with `npm run start` (port 3000) or `npm run admin:start` (port 8787).
- CMS config: `npm run cms:config`; content parity: `npm run content:parity`.
- Quality: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`.
- E2E: `npm run test:e2e` builds the Worker and seeds disposable D1/R2 resources.
- Combined format, lint, type-check, unit tests, and build: `npm run check`.
- D1 migrations: `npm run db:migrate:local`. Seed via `node scripts/export-d1-content-seed.ts` and the Wrangler command in `docs/D1-R2-STORAGE.md`. The guide also documents production bindings.

## Conventions

- Follow `CONTRIBUTING.md`: strict TypeScript, no `any` or non-null assertions, schema-inferred content types, Server Components by default, and small client components for interaction.
- Keep visible copy in `content/`; use design tokens in `src/app/globals.css`, not raw colors in components.
- New section types require coordinated schema, component/registry, Decap block, and tests; see `README.md` and `docs/ARCHITECTURE.md`.
- Commit subjects use the task's required format and Conventional Commit type/scope.

## Rules never to break

- Validate editable content through `src/lib/content/schemas.ts`; keep CMS fields aligned with schemas. Invalid content must fail with a file and field path.
- In Decap, leave dropdowns with schema fallbacks optional so older entries can publish without filling new layout settings.
- The first section supplies the page's only `h1`. Preserve semantic, keyboard-accessible UI and required image descriptions.
- Render Markdown as React elements; never render CMS input as raw HTML.
- Keep OAuth state validation, fixed callback origin, GitHub write-permission checks, least-privilege headers, and secrets out of source/logs.
- The CMS preview keeps draft images visible in both the full page and Reading mode. See `docs/CONTENT-GUIDE.md`.
- Keep Page details collapsed by default while preserving the visible Page name, keyboard expansion, and metadata click-to-edit in both preview modes.
- Do not hand-edit generated `public/admin/config.yml`; edit its builder instead. Preserve existing user changes in the worktree.
- Donation buttons pay one-time gifts through PayPal when its keys are set; otherwise they are plain links. Never imply a payment happened unless PayPal confirmed it.

## Environments and deploy

- Local editing uses `npm run admin` on port 3000 with emulated D1/R2 and a loopback editor session.
- Wrangler `--env staging` targets `radikal-website-staging` and its own D1. It also binds the `radikal-media-staging` R2 bucket as `MEDIA`. See `docs/D1-R2-STORAGE.md` for migration, seed and deployment steps.
- The deployment guide says `main` deploys to the `radikal-website` Cloudflare Worker, with `radikal.co` public and `admin.radikal.co` optional. **TODO: confirm the actual provider/build setup against repository and dashboard configuration before changing or reporting deployment behavior.**
- Local environment values are documented in `.env.example`; never commit `.env` or secrets.

## Decisions and open questions

- Public reads and Decap publishing share validated D1 content. R2 stores new uploads. An emailed code grants editor sessions to the addresses in `src/lib/auth/admin-email-login.ts`; GitHub OAuth login is off unless `CMS_GITHUB_LOGIN=1`.
- Owner decisions and source-content gaps are tracked in `docs/CONTENT-INVENTORY.md` under “Needs the owner”.
- **TODO: confirm deployment configuration:** `docs/DEPLOYMENT.md` conflicts with checked-in scripts/config and remaining Vercel assumptions. Keep deployment claims provisional until reconciled.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
