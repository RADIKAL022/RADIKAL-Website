# Architecture and decisions

## D1/R2 storage on `dev`

Published site settings, pages, shop data and articles are validated documents in D1. Public pages and the preview read them at request time. Decap sends edits to a same-origin adapter that enforces the editor session and checks document revisions before publishing. R2 stores new uploads. See [storage setup](D1-R2-STORAGE.md).

The sections below describe the preceding Git-backed architecture and retain the original design rationale.

Each decision lists the choice, the reason and the trade-off.

## Rendering

- **Next.js App Router, every page statically generated.** `generateStaticParams` lists the files
  in `content/pages`; `dynamicParams = false` turns any other path into the static 404. _Why:_
  fastest possible pages, nothing to run per request, nothing to attack. _Trade-off:_ a content
  change needs a rebuild (about a minute on Cloudflare), which the CMS triggers through a commit.
- **Server Components by default.** Only two client islands: the header menu (`MainMenu`) and the
  gallery viewer (`GalleryLightbox`). _Why:_ minimal JavaScript, better Core Web Vitals.
- **Routes are thin.** `src/app/**` only wires metadata and renders `ContentPage`; all logic is in
  `src/lib` and components.

## Content

- **JSON files in the repository, not a database.** _Why:_ free, versioned (every edit is a commit
  that can be reverted), works with Decap's GitHub backend. _Trade-off:_ no real-time editing.
- **zod schemas are the single source of truth** (`src/lib/content/schemas.ts`). Types are
  inferred (`src/types/content.ts`); the loader validates every file at build time and reports
  `file: path.to.field: message`. _Why:_ a bad CMS edit fails the build instead of shipping a
  broken page; Cloudflare keeps the previous deployment.
- **Blank optional fields are "not set".** Decap saves cleared fields as `""` or `{src:"",alt:""}`;
  `opt()` normalises those to `undefined` instead of failing. A half-filled image (picture without
  description) still fails.
- **Pages are ordered lists of typed sections** (`type` + props). `SectionRenderer` maps `type` to a
  component through `SECTION_REGISTRY`, typed `{ [K in SectionType]: SectionComponent<K> }`, so the
  registry is exhaustive at compile time. Decap mirrors this with a variable-type list (`types`,
  `typeKey: type`), so editors add, remove and reorder sections.
- **First section heading = the page's only h1**, enforced by a schema refinement. _Why:_ the Wix
  site had several h1s per page; SEO and accessibility want one.
- **Markdown subset, parsed in-house** (`src/lib/markdown.ts`): paragraphs, lists, links, bold,
  italic. Output is a tree rendered as React elements; unsafe link schemes are dropped. _Why:_ no
  HTML injection possible, no dependency. The Decap editor is restricted to the same features.
- **Images use fixed-ratio frames with `next/image fill`.** _Why:_ editors never type pixel sizes,
  there is no layout shift, and next/image serves AVIF/WebP at the right width. `imageFit:
contain` exists for diagrams and logos.
- **Media originals kept at full resolution**, EXIF/GPS metadata stripped. _Trade-off:_ a few large
  files in the repository (≈16 MB total).

## CMS (Decap)

- **Decap CMS 3.18.0 from unpkg, exact version + Subresource Integrity.** _Why:_ the bundle is
  ~5 MB and only needed at `/admin`; SRI guarantees the CDN cannot change it. Upgrading = change the
  version and hash in `public/admin/index.html` and the CSP test.
- **Config generated at build time** (`scripts/generate-cms-config.ts` → `public/admin/config.yml`,
  git-ignored) from `GITHUB_REPO` and `NEXT_PUBLIC_SITE_URL`. The output is JSON, which is valid
  YAML, so no YAML library is needed. _Why:_ moving the repository or domain is a configuration
  change.
- **Field builders mirror the schemas** (`src/lib/cms/fields.ts`): same required flags, length
  limits (as patterns), URL rule. `src/lib/cms/config.test.ts` walks both trees and fails if any
  content value has no CMS field, or the CMS writes an unknown key.
- **Site settings is a files collection; Pages is a folder collection** over `content/pages`, so
  editors can create pages (file name from the page name, starter Hero section), search, sort and
  filter them. Deleting is disabled in the CMS: a missing page is a git operation, never a
  mis-click. Simple publishing (no editorial workflow), `local_backend: true` for editing without
  GitHub (`npm run admin`).
- **Visual editing.** The Decap preview pane frames `/cms-preview`, a noindex page that renders
  the entry with the site's real `SectionRenderer` (inside the real header and footer), so what
  editors see is the page itself, not an approximation. `public/admin/preview.js` (plain script on
  Decap's `CMS`/`h`/`createClass` globals) posts the entry on every change; the page validates it
  with `pageSchema` (last valid version stays up, with readable issues) and swaps in `blob:` URLs
  for pictures not saved yet. In edit mode, each section gets an overlay button: clicking it asks
  the editor to open that list item (located by Decap's `SortableListItem` labels); focusing a
  section's fields frames it in the preview. Desktop renders at 1280 px scaled to fit, Mobile at
  390 px. The toolbar switches between edit and reading modes; reading mode shows a simplified
  article in the same preview pane and keeps the editor split in place. It preserves text,
  links, photos, alternative text and captions while hiding site navigation and interactive controls. Messages are
  typed in
  `src/lib/preview/protocol.ts` and accepted from the same origin only; `/cms-preview`
  is the one route whose CSP allows framing, and only by this origin (`frame-ancestors 'self'`,
  `X-Frame-Options: SAMEORIGIN`). _Why not a custom editor:_ Decap keeps Git-based publishing,
  validation, media and auth for free; the visual layer on top gives the "click what you want to
  change" feel of a page builder without a second content system.
- **Admin look.** `admin.css` follows `radikal-site/admin/` with its ivory workspace, forest actions,
  sage borders, white flat panels, compact fields and pill buttons. The control and preview panes
  share the ivory canvas and use a thin divider; the preview toolbar and section cards use the same
  white surfaces. `preview.css` carries a copy of the palette into Decap's iframe. The Poppins-first
  system font stack falls back locally, so the admin CSP stays self-only. Styles target Decap's
  emotion component labels (and fall back to Decap's look if a label changes); a branded loading
  screen covers the ~5 MB bundle download. No inline scripts, so the admin CSP is unchanged.
- These modules are executed directly by Node (built-in type stripping in Node 24), so they use relative
  imports with `.ts` extensions (`allowImportingTsExtensions`).

## Admin on its own domain

- `NEXT_PUBLIC_ADMIN_URL` (optional) moves the content manager to another domain of the same
  Cloudflare Worker (a subdomain such as `admin.radikal.co`). It drives the CMS `base_url` and the
  OAuth redirect and `postMessage` origin; "View Live" keeps pointing at `NEXT_PUBLIC_SITE_URL`.
- `src/lib/admin-host.ts` adds host-based rules only when the two hosts differ: the admin host
  opens the CMS at `/`, redirects public pages to the site, sends `X-Robots-Tag: noindex` on
  every response and serves a "Disallow: /" robots.txt; the site redirects `/admin` to it.
  _Why one project, not two:_ one build, one set of secrets, and the live preview
  (`/cms-preview`) stays same-origin with the CMS on either host.

## Authentication (GitHub OAuth for Decap)

- `/api/auth`: rate-limited; builds the authorize URL with `client_id`, `scope=repo`, a 256-bit
  random `state` and a **fixed** `redirect_uri` (configured origin + `/api/callback`, never taken
  from the request: no open redirect). The state goes in an `HttpOnly; SameSite=Lax; Secure`
  cookie scoped to `/api/callback`, valid 10 minutes.
- `/api/callback`: rate-limited; compares state in constant time, clears the cookie, exchanges the
  code, then calls `GET /repos/{GITHUB_REPO}` and **refuses unless `permissions.push` (or admin) is
  true**. _Why:_ anyone can finish GitHub's login; only collaborators may edit.
- The response is Decap's documented handshake: the popup sends `authorizing:github` to the opener,
  waits for the CMS to answer **from the configured site origin**, then posts
  `authorization:github:success:{"token","provider"}` (or the `error` variant) to that origin
  only. The page has a nonce-based CSP, `no-store`, and every value is escaped for script context.
- Tokens are never logged or stored server-side. Handlers take injected `fetch`/`env`/rate limiter,
  so all branches are unit-tested.
- _Trade-off:_ the rate limiter is in memory per serverless instance: a speed bump, not a quota.

## Security headers (`src/lib/security/headers.ts`)

- All responses: HSTS (2 years, preload), `nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, CORP.
- Site CSP: `default-src 'self'`, no third-party origins, `frame-ancestors 'none'`,
  `object-src 'none'`, `upgrade-insecure-requests`. `script-src` includes `'unsafe-inline'`
  because statically generated Next.js pages inline their hydration data and nonces would force
  dynamic rendering. Risk accepted: no user-generated HTML, no third-party scripts.
- `/admin` CSP: only `https://unpkg.com` (SRI-pinned bundle) for scripts, `https://api.github.com`
  for GitHub data, `blob:` in `connect-src` for Decap's local draft backups, GitHub avatar/raw
  hosts for images, and `blob:` for previews and uploads; COOP
  `same-origin-allow-popups` so the login popup can report back; `noindex`, `no-store`.
  `http://localhost:8081` (Decap local backend) is added only when the build is **not** on
  Cloudflare.
- `/api/*`: `noindex`, `no-store`; the callback sets its own nonce CSP.

## SEO

- Metadata API per page: title template, description, canonical, `hreflang` (`en` and
  `x-default`, the site is English-only like the Wix site), Open Graph and Twitter cards with the
  page or default share image.
- `sitemap.xml` (indexable pages only), `robots.txt` (disallows `/admin` and `/api/`), JSON-LD
  `Organization` and `WebSite` on every page, `BreadcrumbList` on subpages.
- Old Wix URLs redirect with 308 (`src/lib/redirects.ts`), including the `/radikal/` prefix.
- Clean URLs replace Wix's generated ones (`/s-projects-side-by-side` → `/our-solutions`,
  `/blank-1` → `/accessibility-statement`). _Trade-off:_ redirects needed, but the new URLs describe
  the pages.

## Design system

- Tokens defined once in `src/app/globals.css` (`@theme`): five colours from the Wix site, fonts,
  type scale, container widths, radii. The default Tailwind palette is removed
  (`--color-*: initial`), so raw colours cannot creep in.
- `src/lib/design/tones.ts` maps each section background to text, button and link colours in one
  place; every pairing meets WCAG AA (lowest: pale green on moss, 5.6:1).
- Fonts via `next/font` (self-hosted, `display: swap`, metric-matched fallbacks): Fraunces (the
  Wix heading font) and Nunito Sans (closest free match to Avenir Light).
- Accessibility: skip link, landmarks, one h1, visible focus ring, native `<dialog>` for menu and
  gallery (focus trap, Escape, focus return), `<details>` for FAQ, `prefers-reduced-motion`
  respected, videos never autoplay.

## Testing

- **Vitest**: schemas and error messages, loader against the real content (media exist, unique
  SEO, internal links resolve), Markdown parser, SEO helpers, section registry and CMS field parity,
  OAuth handlers (state, errors, write-permission refusal, escaping, rate limit), headers, redirects.
- **Playwright** against the production build: every route on desktop and mobile (200, one h1,
  landmarks, title/description/canonical, no console errors, no broken images or internal links,
  anchors exist), 320 px without horizontal scroll, menu and gallery keyboard behaviour, skip link,
  404, redirects, headers, robots/sitemap, JSON-LD, and `/admin` with the Decap local backend
  including a publish round-trip whose saved JSON must pass the schema.
- `npm run content:parity` re-checks the old site's content against the JSON.
