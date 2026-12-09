# New-look migration: progress report

Branch `dev`. Written 9 December 2026 after the styling pass on Home and inner pages.

## Done

**Navigation and layout**

- Header: inline links with dropdowns from the large breakpoint up, full-screen menu on phones. CTA "Get the Bag" links to `/#subscribe`.
- Header sizing matches the original: 84px logo and 100px bar on desktop, 48px logo on phones.
- Footer: dark green with link columns from `footer.groups` in `content/site.json`.
- Breadcrumb under compact hero banners on inner pages (public page and CMS preview).

**Styling**

- Buttons are pills (uppercase, medium weight).
- Hero call-to-action is a pill, matching the original (a CSS rule had forced square corners).
- Home hero shows the cream logo above the title, intro at 40 characters wide.
- Text block layouts (`layout` field in the CMS):
  - `split`: default, photo beside the text.
  - `overlap`: wide photo with a cream text panel over its lower-left edge. Used for Get the Bag on Home and on The Bag page.
  - `aside`: heading in a narrow left column, lead-size paragraph on the right. Used for Mission & Vision on Home.
- Timeline rows for About history and the MAPOU letters, large spaced "M A P O U" line on Our Impact, stacked alternating layout on Get Involved.
- Production story: large statement typography and bullets styled like the original.

**Pages and content**

- Routes built with the new copy: Home, The Bag (How It Works, Bye-Bye Delivery Guilt), Our Work (initiatives and impact stories), About, Our Impact, Get Involved, Resources, Contact, Careers, Our Voice, FAQ (approved answers only).
- The Bag and Shop are only overview and preparation pages. No prices, plans or product catalogue.

**CMS**

- New fields: text block layout, hero "Show logo", breadcrumb label, footer groups. Every new field is in the Decap config and in `src/lib/content/schemas.ts`.
- Fixed: the `showLogo` checkbox blocked Publish on new pages (missing `required: false`).

**Local admin**

- `npm run admin` starts the local CMS backend and the dev server. Login on localhost does not need GitHub.
- `npm run admin:start` does the same with the production build (`npm run build` first). Added in this pass.

**Checks (last full run)**

- Typecheck, lint, Prettier: pass.
- Unit tests: 166 pass.
- Content parity: 412 items, 0 missing.
- Build: pass.
- Playwright end-to-end: 86 pass (on port 3100).

## Remaining

**Home page sections still different from the original**

- Pick a Subscription: the original shows Essential and Luxe plans with prices, billing notes and buttons. Plan prices are pending owner approval, so the app shows placeholder text only.
- We Hear You've Been Talking…: the original is a quote carousel with sample quotes. The app leaves it out. It needs real subscriber quotes, or a placeholder carousel.
- Every Migrant a Changemaker: the original text has dated statistics that the owner has not approved.
- Header: the original has search, account and cart icons. Their destination pages (search/shop, login, cart) are not built, so the icons are not added.

**Not built, waiting for owner decisions**

- Instagram grid ("We're All a Little RADIKAL"), newsletter signup, donation processing.
- Product and article pages, cart, checkout, order confirmation, login, account, media partners, lookbook, shipping, credits.

**Owner decisions (see `docs/NEW-LOOK-HANDOFF.md`)**

- Get Involved: which of the two prototype versions to use.
- Footer copyright year ("© 2035").
- Our Work statistics.
- The Bag: plan lengths, prices and cancellation terms.
- FAQ: store questions.
- Home: "Every Migrant a Changemaker" statistics.
- Team names and job openings.
- Photo rights for `public/images/`.

**Not verified**

- Mobile title wrap ("RADIKAL-Y" splitting across lines) on the Home hero.
- Mission & Vision and Get the Bag on phone widths.
- Admin Login on localhost after `npm run admin:start`: the terminal shows the backend listening, but the login click was not checked in a browser.
- Production deploy target: `docs/DEPLOYMENT.md` still conflicts with the checked-in config (marked TODO there).

**Git**

- Local commits on `dev` are not pushed. `origin` is `RADIKAL022/RADIKAL-Website`, whose `dev` branch stops at `5c07403`.
- Decision needed before pushing: the owner repo is meant to get a website-only version without the admin. See the push question in the chat.

## How to run

```powershell
npm ci
npm run admin          # local editing with dev server (Login needs no GitHub)
npm run admin:start    # local editing with production build (run npm run build first)
npm run check          # format, lint, typecheck, unit tests, build
```
