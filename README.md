# RADIKAL website

The website of RADIKAL, rebuilt from the old Wix site as a fast, accessible static site that
Nora can edit herself at **`/admin`** (Decap CMS) without a developer.

- **Visitors** get static pages (Next.js, deployed on Cloudflare Workers): no database, no
  tracking, no third-party scripts.
- **Nora** logs in at `https://radikal.co/admin` with GitHub, edits text and pictures, presses
  **Publish**. Decap commits the change to this repository and Cloudflare redeploys within a minute
  or two.
- **Developers** get a typed content model (zod), one component per section type, and a test
  suite that checks content, links, accessibility basics, security headers and the CMS.

| Guide                                             | For                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [How to edit your website](docs/CONTENT-GUIDE.md) | Nora (non-technical, step by step)                                   |
| [Deployment and setup](docs/DEPLOYMENT.md)        | GitHub OAuth App, Cloudflare Workers Builds, domain, collaborators   |
| [Architecture](docs/ARCHITECTURE.md)              | Decisions and trade-offs                                             |
| [Contributing](CONTRIBUTING.md)                   | Workflow, conventions, adding a section type or page                 |
| [Content inventory](docs/CONTENT-INVENTORY.md)    | Everything found on the Wix site, and **what still needs the owner** |
| [Content parity](docs/CONTENT-PARITY.md)          | Every Wix item mapped to its JSON key (generated)                    |
| [Quality report](docs/QUALITY-REPORT.md)          | What was verified, how, Lighthouse scores, known limitations         |

## Run it locally

Requirements: Node 24 (see `.nvmrc`) and npm 11.

```bash
npm ci
cp .env.example .env.local   # optional locally; defaults work
npm run dev                  # http://localhost:3000
```

Edit content locally through the CMS, without GitHub (edits are saved to your working copy):

```bash
npm run admin        # Decap local backend (:8081) + dev server; open http://localhost:3000/admin, click "Login"
```

## Scripts

| Script                            | What it does                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Development server (regenerates the CMS config first)                                                |
| `npm run build`                   | Production build; every page is statically generated and all content is validated                    |
| `npm start`                       | Serve the production build                                                                           |
| `npm run lint`                    | ESLint (Next, typescript-eslint strict + type-checked, jsx-a11y strict, import order), zero warnings |
| `npm run typecheck`               | `tsc --noEmit` (strict)                                                                              |
| `npm run format` / `format:check` | Prettier                                                                                             |
| `npm test`                        | Unit tests (Vitest)                                                                                  |
| `npm run test:e2e`                | Playwright smoke + e2e tests against the production build (run `npm run build` first)                |
| `npm run content:parity`          | Re-checks the old-site content against the JSON and rewrites `docs/CONTENT-PARITY.md`                |
| `npm run cms:config`              | Writes `public/admin/config.yml` from environment variables                                          |
| `npm run cms:server`              | Decap local backend for editing without GitHub                                                       |
| `npm run admin`                   | `cms:server` and `dev` together: the local admin in one command                                      |
| `npm run check`                   | Format, lint, types, unit tests and build in one go                                                  |

## Architecture at a glance

```
            content/site.json ─┐
  content/pages/<slug>.json ───┤  read + validated with zod at build time
                               ▼  (src/lib/content: schemas → loader)
 src/app (routes only) ──► ContentPage ──► SectionRenderer ──► SECTION_REGISTRY[type]
   /, /[slug], 404,                          (first section      ├─ Hero, TextBlock, FeatureGrid
   sitemap, robots, icons                     heading = h1)      ├─ ProductionStory, CallToAction
                                                                 ├─ Donation, Gallery*, Faq
                                                                 └─ SocialProfile, Video
 src/components/ui ── Button, SmartLink, Container, Section, Heading, Card, ContentImage, Markdown
 src/components/layout ── SiteHeader + MainMenu*, SiteFooter, SkipLink        (* = client island)

 /admin (public/admin/index.html, Decap CMS 3.18.0 from unpkg, SRI-pinned)
   config.yml ◄── scripts/generate-cms-config.ts ◄── src/lib/cms (fields mirror the zod schemas)
   login: /api/auth ──► GitHub OAuth ──► /api/callback (state check, token exchange,
                                          write-permission check, postMessage to Decap)
   publish: Decap ──► commit to main on GitHub ──► Workers Builds ──► live
```

### Folder map

```
content/                 Editable content (JSON). site.json + pages/<slug>.json
docs/                    Guides, inventory, parity report, quality report; source/wix = crawl data
e2e/                     Playwright tests (every route, menu, 404, redirects, headers, /admin)
public/images, videos    Media (CMS uploads go to public/images)
public/admin/            Decap CMS page; config.yml is generated (git-ignored)
scripts/                 generate-cms-config.ts, content-parity.ts (run by Node directly)
src/app/                 Routes only: layout, pages, 404, sitemap, robots, icons, api/auth, api/callback
src/components/ui/       Design-system primitives
src/components/layout/   Header, menu, footer, skip link, social icons
src/components/sections/ One component per section type + typed registry + renderer
src/components/page/     ContentPage (loads a page and renders its sections)
src/lib/content/         zod schemas (single source of truth), loader, error formatting
src/lib/cms/             Decap CMS field definitions and config builder
src/lib/auth/            GitHub OAuth handlers, rate limiting
src/lib/security/        Security headers and CSPs
src/lib/                 SEO helpers, Markdown parser, redirects, site URL, fonts, share links
src/types/               Types inferred from the schemas
test/stubs/              Test-only stand-ins
```

## The content model

- `content/site.json`: organisation name, tagline, logo, header button, main menu, contact
  details, social links, footer, share-link labels, small interface texts, 404 page, SEO defaults.
- `content/pages/<slug>.json`: one file per page (`home.json` is `/`, any other file is `/<slug>`):
  `title`, `seo` (`title`, `description`, optional `image`, `noindex`) and `sections`, an ordered
  list of typed blocks:

| `type`            | Used for                                                                               |
| ----------------- | -------------------------------------------------------------------------------------- |
| `hero`            | Large opening heading + introduction + wide photo (home)                               |
| `productionStory` | Narrative text with an editable photo mosaic                                           |
| `textBlock`       | Heading, text, optional photo (left/right/top/bottom) and button                       |
| `featureGrid`     | Lists of items: values, solutions, programmes, initiatives (cards or alternating rows) |
| `callToAction`    | Prompt to act, optionally as a huge statement ("INVEST IN WOMEN")                      |
| `donation`        | Giving levels, give button, share links                                                |
| `gallery`         | Photo grid with full-size viewer                                                       |
| `faq`             | Questions and answers                                                                  |
| `socialProfile`   | Instagram-style profile: picture, bio, links, follow buttons, optional post grid       |
| `video`           | Self-hosted video with poster and optional captions                                    |

Text fields that need formatting use a small Markdown subset (bold, italic, links, lists),
rendered as React elements (never raw HTML). A bad edit fails the build with a message naming the
file and field, e.g. `Content error in content/pages/faq.json: sections[0].items[2].question:
must not be empty`, so the live site keeps the last good version.

### Add a new page

Editors can do this in the CMS: **Pages → New page**. The page name sets the file name and URL
("Our Team" → `content/pages/our-team.json` → `/our-team`), and a new page starts with a Hero
section whose heading is required. Then link it from **Site settings → Main menu**. By hand:
create `content/pages/<slug>.json` (copy a similar page; the first section must have a heading).
Either way the page is statically generated and added to the sitemap automatically. Deleting
pages is disabled in the CMS on purpose; remove the file in git to delete one.

### Add a new section type

One schema, one component, one CMS block; TypeScript and the tests enforce the rest:

1. `src/lib/content/schemas.ts`: add a `z.object({ type: z.literal('myType'), ... })` to `sectionSchema`.
2. `src/components/sections/MyType.tsx`: the component (`SectionProps<'myType'>`), registered in `registry.ts`.
3. `src/lib/cms/sections.ts`: the Decap block in `SECTION_BLOCKS`.

`registry.ts` and `SECTION_BLOCKS` are typed as exhaustive maps, so a missing entry is a compile
error, and `config.test.ts` fails if any schema field has no CMS field.

## Dependencies (and why)

Runtime: `next`, `react`, `react-dom` (framework), `zod` (content validation and type inference),
`server-only` (guarantees the file-system content loader never reaches the browser bundle).

Development: `typescript`, `@types/*`; `tailwindcss` + `@tailwindcss/postcss` (styling with
design tokens); `eslint`, `@eslint/js`, `eslint-config-next`, `typescript-eslint`,
`eslint-plugin-jsx-a11y`, `eslint-plugin-simple-import-sort`, `eslint-config-prettier` (linting);
`prettier` + `prettier-plugin-tailwindcss` (formatting); `husky` + `lint-staged` (pre-commit);
`vitest` (unit tests); `@playwright/test` (e2e).

Deliberately not dependencies: Decap CMS is loaded from a pinned CDN URL with SRI (it is 5 MB and
only used at `/admin`); `decap-server` runs through `npx` at a pinned version because its
dependency tree has open advisories and it is a local-only tool; no Markdown, YAML, icon or
image-size library is needed (small, tested in-house code instead).

## If the site stops updating after an edit

A content edit that breaks validation makes the Cloudflare build fail; **the live site keeps the
last
good version**. Either fix the field named in the build error in the CMS and publish again, or
revert the last commit: on GitHub open **Commits**, copy the latest `content: update …` commit, and
use GitHub Desktop (**History → right-click → Revert changes in commit**) or
`git revert <sha> && git push`. Step by step for Nora:
[docs/CONTENT-GUIDE.md](docs/CONTENT-GUIDE.md#if-something-goes-wrong).
