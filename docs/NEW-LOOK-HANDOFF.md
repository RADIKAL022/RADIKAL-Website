# New-look handoff

Last updated Tuesday, 8 December 2026. Read this file first. `NEW-LOOK-PAGE-INVENTORY.md` holds route and owner decisions.

## Status

All work below is **uncommitted** on `dev`. Do not commit or push without the owner's approval.

| Check                                           | Result                          |
| ----------------------------------------------- | ------------------------------- |
| `npm run typecheck`                             | Pass                            |
| `npm test`                                      | 165 passed                      |
| `npm run lint` and `npm run format:check`       | Pass (`radikal-site/` excluded) |
| `npm run content:parity`                        | 412 items, 0 missing            |
| `npm run build`                                 | Pass                            |
| `E2E_PORT=3100 npm run test:e2e -- --workers=2` | 86 passed                       |

## Ordered tasks: all done

0. **Checks:** `radikal-site/` excluded from Prettier and ESLint.
1. **Header:** inline links with dropdowns from `lg` up (`src/components/layout/DesktopNav.tsx`). Full-screen menu below `lg`. Button reads "Get the Bag" and links to `/#subscribe`.
2. **Footer:** dark green, with link columns from `footer.groups` (schema, CMS and `content/site.json`). Logo inverted for dark green.
3. **Inner heroes:** `compact` layout on every inner page. Visible breadcrumb (Home / page name), shared by the public page and the CMS preview through `pageTitle` in the section context.
4. **The Bag:** How It Works (4 steps) and Bye-Bye Delivery Guilt. No prices, plan lengths or sample counts.
5. **FAQ:** approved client groups (General, Our Model, Our Entrepreneurs, Logistics). Pending answers and the store groups are left out.
6. **Our Work:** prototype initiatives and the four impact stories. Statistics left out until approved.
7. **Section styling:**
   - About history is a **timeline** (year beside each entry), with the prototype's years and text.
   - About MAPOU and Our Impact MAPOU are **letter rows** (`timeline` layout with a label).
   - Our Impact mission has a large spaced **"M A P O U"** line (`display` field on text blocks).
   - Get Involved alternates photo and text (`stacked` layout).

- **Also:** FAQ answers no longer overflow at 320px. The header button stays on one line on phones.

## Owner decisions still needed

- **Get Involved:** the prototype has two versions. The site uses the "Your Funds / Your Skills / Your Presence / Your Time" version. The other version ("Join Our Team", "Ways to Invest", "Other Ways to Support") is not used. Confirm which one is right.
- **Footer copyright** reads "© 2035 by radikal.co." This comes from the original Wix footer. Confirm the correct year.
- **Our Work statistics** (2,500+ vendors, 45 towns, 50%, 75%): approve before publication.
- **The Bag:** plan lengths (3, 6 or 12 months), prices and cancellation terms.
- **FAQ:** the store questions (Orders & Shipping, The Bag, Our Impact) need approved answers.
- **Home** "Every Migrant a Changemaker" section (it has dated statistics).
- **Team names and job openings** (CFO, MEARLA Director, Fellows) and the Our Squad section.
- **Photo rights** for the images in `public/images/`.

## Routes not built (waiting for owner decisions)

Product and article pages, Cart, Checkout, Order confirmation, Login, Account, Media Partners, Lookbook, Shipping, Credits. See `NEW-LOOK-PAGE-INVENTORY.md`.

## Notes

- Full-page screenshots show blank bands because sections fade in on scroll. Check by scrolling in a real window.
- Your `:3000` server runs an older build. Rebuild and restart it to see these changes.
- `E2E_PORT=3100 npm run build` builds the same `.next` folder your `:3000` server uses. Restart that server after the build.
