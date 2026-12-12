# New-look migration: progress report

Branch `new-look`. `dev` has everything up to the admin preview work (pushed 9 December 2026); the old home page content below is committed on `new-look` and not pushed yet. Updated 10 December 2026.

## Done

**The site replicates the static prototype (`radikal-site/`)**

- Every prototype page is a route with the prototype's layout, spacing, type (Poppins only) and palette (sage `#9DB39F`, forest `#445D4A`, cream `#FCF8EC`). Checked side by side at 1440 px and 390 px.
- Home, The Bag, Shop (filters, search, sorting), product pages, Lookbook, Our Impact, Our Voice (articles, podcast feed), About, Our Work, Get Involved, Resources, Invest, Contact, Careers, FAQs, Shipping, legal pages, media partners, credits, cart, checkout, order confirmation, login and account.
- Shop, cart, checkout, login and account are browser-only demos (no payment or accounts yet). Items waiting on the owner stay marked "pending".
- Old Wix addresses redirect to the new pages (`src/lib/redirects.ts`).
- Hadi Diab's extra pages are kept but not linked from the menus.
- The MDG section stays removed.

**Home page carries the old radikal.co home page**

- All of https://radikal.co/ is on our home page, in our style (our palette, Poppins, our buttons), after Mission & Vision: Welcome to RADIKAL (with the street-food-vendors photo), Rooting Livelihoods. Cultivating Sovereignty., The Power of the Madan Sara: The Origin (the yellow bird), Our Aspiration. Their Legacy. (Learn More), Invest in Women (Start Now), Follow us on Instagram (@radikal.coop) and Our Podcast (The Rooting Project: five posts, then Load More).
- The header and footer were left alone. Every section is editable in the admin (two new text block layouts: "One wide photo across the page" and "Large heading beside short paragraphs").
- The photos were downloaded again from radikal.co and are identical to the ones already in `public/images`, so no new files were needed.
- One photo is left out on purpose: the podcast post "Our very first guest" (a portrait in a sheer top), per the modest-photography rule. The podcast shows nine posts instead of ten.
- Nothing unapproved was added: the old home has no prices or statistics.
- The old call-to-action and social-profile blocks were restyled to use the site's own buttons and headings (their text was invisible next to the site stylesheet).

**Admin (Decap CMS at `/admin`), restyled in RADIKAL colours**

- The sidebar has every section of the prototype dashboard, in five collapsible groups:
  - Quick: Prices, Page text & photos, Site settings & contact.
  - Home & shop: Home page, Subscription bags, Products, Product page defaults, Shop categories, Partner brands.
  - Stories & impact: Lookbook, Testimonials, Our Impact page, Our Voice articles, Article categories.
  - Help & legal: FAQs, Shipping & returns, Terms & privacy, Careers, Contact form topics.
  - Structure: Main menu, Footer.
- The photo library is Decap's Media tab. Testimonials edits the quotes section of the Home page.
- Prices has its own table (all bag and product prices in one place); it saves only prices.
- Single-file sections open straight in the editor. Jumping from one entry to another reloads the editor so the right entry shows.
- The Next login page has an admin account that opens `/admin`.

**Live preview (`/cms-preview`, shown beside every editor)**

- Page-style sections preview the real page and keep click-to-edit and Reading mode.
- Shared-data sections (prices, bags, products, lookbook, articles, menu, footer, settings) are drawn inside a real page with the draft header and footer, and a "Showing" switcher chooses the view:
  - Products and Product page defaults: each product's own page (defaults appear on a sample product).
  - Our Voice articles and categories: the Our Voice page or any article page.
  - Site settings: home page, cookie notice, "Page not found", and a panel with the browser tab title, search result, contact details and screen-reader labels.
  - Main menu and Footer: home page, plus the labels panel.
- The site's live cookie notice is hidden inside previews so it no longer covers the page; the draft cookie card shows instead.
- Shared-data previews have no Reading mode and no click-to-edit; the preview bar says so.
- Reading mode was redesigned: a toolbar (reading time and word count, text size A−/A+, Paper/Sepia/Night themes, a Pictures toggle, a "Jump to" menu), the choices are remembered, collections show real lists (products with prices, articles with dates), and every part of the article is clickable to open its field.
- Subheadings now show in every text-block layout (our-story, our-values and similar).
- Every field now has a visible result in the preview. A "Page details" card at the top of each page shows the page name, search title and description, share picture and search visibility (each row opens its field). Picture descriptions show on hover (including the hero and production photos), the home Instagram posts all show with their date and link, and notices, button destinations and the other bag and settings details appear as tooltips or notes. Colour codes are drawn as colours.
- Tested by typing into every text field of all 31 pages and all 21 admin sections (nothing saved or published) and checking each change appears in the preview: nothing is missing.

**Checks (last full run)**

- Typecheck, lint, build: pass. Prettier: pass (only the ignorable `.impeccable/hook.cache.json` notice).
- Unit tests: 216 pass.
- Content parity: 412 items, 0 missing.
- Playwright end-to-end: 112 pass (includes a new test for the old-home content) (desktop and mobile, run with Edge on port 3100).

## Remaining

**Preview limits**

- Click-to-edit works only on page-style sections; shared data is shown on a stand-in page.
- Page-style sections were not re-checked field by field for live updates in this pass (they were covered by the earlier preview tests).

**Waiting on the owner (see `docs/NEW-LOOK-HANDOFF.md`)**

- Plan prices for Luxe and the pending bag terms.
- Contact email (shown as "pending").
- Legal pages: copy is pending and the pages are marked noindex.
- Real Instagram, Facebook and LinkedIn profile addresses are in place; any account not confirmed keeps the "link pending" notice.
- Footer copyright year, team names and job openings, photo rights for `public/images/`.
- Photography follows the modest-photography rule (no revealing necklines).

**Not verified**

- Mobile wrap of the Home hero title ("RADIKAL-Y") on very narrow phones.
- Production deploy target: `docs/DEPLOYMENT.md` still conflicts with the checked-in config (marked TODO there). Nothing is deployed.

**Housekeeping**

- An unintended Vercel protection-bypass secret was created earlier; it should be revoked.
- A dev server started before the latest build is stale; restart `npm run dev`.

## How to run

```powershell
npm ci
npm run admin          # local editing with dev server (Login needs no GitHub)
npm run admin:start    # local editing with production build (run npm run build first)
npm run check          # format, lint, typecheck, unit tests, build
```
