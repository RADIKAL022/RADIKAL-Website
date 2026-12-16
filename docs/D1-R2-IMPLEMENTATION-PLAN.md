# RADIKAL commerce plan: Cloudflare D1 + R2

**Status:** Nora chose Option 1 (D1 + R2) on 10 December 2026. The content storage path is implemented on `dev` and has been exercised against local D1 and R2. Hosted cutover is pending.
**Working branch:** `dev`.

## Teammate handoff

The teammate’s four commits on `origin/dev` replicated the `radikal-site/` prototype across the public site, rebuilt the admin sidebar and Prices view, made all dashboard sections editable through the CMS, and expanded the live preview to cover product and article pages, cookie notice, 404, and settings. The current report says the demo commerce and account flows are not real payments or accounts.

The commerce decision is now made: use D1 for operational product, stock, and order data, with R2 for product photos. Keep this as a direction for the next implementation phase; it is not yet a production integration.

## Implementation update (15 December 2026)

The customer-facing site now has D1-backed email/password accounts, email verification and reset
codes, server-side sessions, profile/password updates, and idempotent demo order requests. SMTP is
configured through Worker settings and Cloudflare TCP sockets. Migration
`0002_customer_accounts_and_orders.sql` creates the customer, challenge, session, rate-limit, order
and order-item tables.

The current checkout is deliberately non-live: it records `demo_unpaid` requests only, uses the
server catalog for USD subtotals, rejects sample products and subscription plans, and leaves
shipping, tax and total fields unset. It does not reserve stock or process a payment. Production
has not been configured or deployed; the production D1 binding, SMTP credentials and owner
decisions listed in [Customer accounts and demo orders](COMMERCE-AUTH.md) remain required.

## Baseline before implementation

- Page copy and shared page/site content are JSON files in `content/`. `src/lib/content/loader.ts` reads and validates these files for the site.
- Products, subscription plans, prices, and lookbooks are currently in `content/shop.json`. Decap’s Products and Prices collections edit that file.
- `src/lib/demo/store.ts` stores cart, demo orders, demo sign-in, and cookie choices in browser `localStorage`; it does not call a server.
- There are no D1/R2 bindings, database migrations, commerce API routes, or PayPal handlers on `dev`. The existing API routes are for GitHub CMS authentication.
- `origin/main` contains `wrangler.jsonc` and `open-next.config.ts`; `dev` does not. The deployment guide describes Cloudflare Workers, so reconcile the deployed setup and copy only the needed Worker wiring to `dev`; do not merge `main` wholesale.
- The older `docs/NEW-LOOK-HANDOFF.md` describes an earlier site migration. Use [D1/R2 storage](D1-R2-STORAGE.md) for the updated publishing and deployment workflow.

## Confirmed direction and pending decisions

Nora owns the Cloudflare account and billing alerts. Page copy moves to D1 together with site settings, catalog data, subscription plan descriptions and articles. The existing Decap editor remains the UI and publishes through an authenticated Worker API. Uploaded images go to R2. Existing repository JSON is the import source, and bundled design assets and existing image URLs are preserved.

The expected shop volume, backup and email ownership, subscription billing model, currency, tax, shipping, returns, inventory reservation rules and commerce roles remain open. These are independent of local content storage. They govern the subsequent operational commerce and production rollout.

D1 initially stores validated content documents at their existing logical paths, with revisions to prevent conflicting editor saves. This preserves the current data model and live preview. Operational inventory, orders, monetary amounts and payment events will have dedicated records once their rules are defined.

## Implementation phases

### 1. Bring up the Worker locally

Adapt the OpenNext and Wrangler setup from `origin/main` to `dev`. Configure local D1 and R2 bindings. Start with disposable resources, apply the migration and import the validated JSON content.

### 2. Switch the public site and CMS

Read published content from D1 on requests so updated and newly created pages appear without a deploy. Keep the public renderer and live preview shared. Route CMS publishing through server session authorization and compare revisions on writes. Use R2 for uploads, stream images through same-origin URLs and preserve existing bundled assets.

### 3. Verify a local cutover

Verify initial content, draft preview, publishing, public reads, revision conflicts, unauthorized calls and media uploads in the local Worker. Retain source JSON for repeatable import and rollback preparation.

### 4. Model operational commerce

Add catalog availability, inventory changes, immutable order-item snapshots and payment references when business rules are confirmed. Calculate totals on the server from current prices in integer minor units with explicit currency. Implement a staff authorization model for commerce writes and sensitive reads.

### 5. Replace demo checkout with PayPal server flows

Keep cart state in the browser only as a selection of IDs and quantities. The server re-reads product prices and stock, creates a pending local order, and creates the corresponding PayPal order. Use a unique `PayPal-Request-Id` when creating/capturing payment so retries do not duplicate actions.

Verify each PayPal webhook with PayPal’s signature-verification endpoint before processing it. Store webhook event IDs under a unique constraint and update the order/payment state idempotently. Handle capture success, capture denial, refunds, and retries; a thank-you page or browser redirect alone is not proof of payment. Start with PayPal sandbox only.

**Gate:** tampered client prices are ignored; duplicate requests/events do not double-charge, double-create orders, or double-decrement stock; invalid webhook signatures are rejected; order state can be reconciled with PayPal.

### 6. Backups, monitoring, and release

Document D1 backup and restore, R2 image recovery, alert ownership, webhook failure monitoring, and order-email ownership. Test restoration and payment retries in staging. Promote through the organization’s agreed branch/deploy path only after owner review; verify deployment configuration and production resources before cutover.

**Gate:** a tested restore exists, owner decisions are closed, sandbox checkout passes, and production deployment has explicit owner sign-off.

## References

- [Cloudflare OpenNext adapter](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) — current guidance for maintaining an existing OpenNext app.
- [Wrangler configuration and D1/R2 bindings](https://developers.cloudflare.com/workers/wrangler/configuration/) — environment bindings and resource configuration.
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) — versioned SQL migrations and local versus remote application.
- [D1 local development](https://developers.cloudflare.com/d1/best-practices/local-development/) — local database behavior and keeping production data out of local tests.
- [D1 batch API](https://developers.cloudflare.com/d1/worker-api/d1-database/) — multiple prepared statements committed atomically.
- [R2 from Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/) — access through Worker bindings.
- [PayPal Orders v2](https://developer.paypal.com/api/orders/v2/) and [server-side Checkout integration](https://developer.paypal.com/platforms/checkout/standard/integrate) — create and capture orders on the backend.
- [PayPal API idempotency](https://developer.paypal.com/api/make-api-requests/) and [webhook signature/idempotency guidance](https://developer.paypal.com/api/invoicing/webhooks/) — safe retries and webhook validation.
