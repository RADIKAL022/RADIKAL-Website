# Customer accounts and demo orders

## Current status

Customer accounts and demo order requests use Cloudflare D1. Email verification and password
reset use six-digit, one-time codes sent through an authenticated SMTP relay. Customer sessions
are stored server-side and delivered in an HttpOnly cookie.

Checkout requires a verified account. The server reads current catalog data from D1 and calculates
the USD subtotal from product IDs and quantities; client-supplied prices are ignored. Sample
catalog entries and subscription plans cannot be ordered. Orders are stored as
`demo_unpaid` requests with immutable product and price snapshots.

This is not a live store: no payment is processed, no stock is reserved, shipping and taxes are
unset, and an order request is not a confirmed purchase or delivery commitment. PayPal is a later
phase. Subscription billing and management are disabled until RADIKAL confirms the plan terms.

## Runtime configuration

Set these on the Cloudflare Worker. Do not commit credentials or paste them into chat.

| Setting                | Purpose                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `CUSTOMER_AUTH_SECRET` | Worker secret, at least 32 random characters; hashes one-time codes and session tokens |
| `SMTP_HOST`            | SMTP server hostname                                                                   |
| `SMTP_PORT`            | `465` for implicit TLS or `587` for STARTTLS                                           |
| `SMTP_USER`            | SMTP authentication username                                                           |
| `SMTP_PASSWORD`        | Worker secret for SMTP authentication                                                  |
| `SMTP_FROM`            | Verified sender email address                                                          |
| `SMTP_FROM_NAME`       | Optional sender display name                                                           |
| `NEXT_PUBLIC_SITE_URL` | Canonical site origin, used for links and SMTP greeting                                |
| `DB`                   | Cloudflare D1 binding containing the content and customer/order migrations             |

Cloudflare Workers block outbound SMTP on port 25. Use a provider that accepts authenticated
submission on port 465 or 587 and permits connections from the Worker runtime. The sender domain
must be verified with the provider. Set secrets with Wrangler or the Cloudflare dashboard; never
put secret values in `wrangler.jsonc` or source files.

## Local and staging setup

The local and staging Wrangler environments already define D1. Apply migration `0002_customer_accounts_and_orders.sql`
to the intended environment before testing. Stop the local site runtime before migrating its D1
database, as described in [D1/R2 storage](./D1-R2-STORAGE.md). Keep production data out of local
tests.

Use the local Worker preview or staging to validate actual SMTP delivery. The regular Next.js
development process can exercise account UI and API logic, but SMTP socket connectivity must be
verified in the Cloudflare Worker runtime. Test all of the following before inviting customers:

- Register, receive a verification code, verify it, sign in, and sign out.
- Request a password reset, use the code once, and verify existing sessions are invalidated.
- Confirm wrong, expired, reused and over-attempt codes are rejected.
- Confirm unauthenticated and cross-origin requests cannot read or create orders.
- Tamper with client prices and product IDs; server pricing and sample-product restrictions must
  still hold.
- Retry order creation with the same idempotency key and verify that it does not create duplicates.
- Confirm the confirmation page and email clearly state that the order is unpaid and demo-only.

## Production gate

Production is not ready to enable until the owner has provided and reviewed:

- A production D1 database and Worker `DB` binding, with backup and restore ownership.
- SMTP service details, verified sender domain, and successful delivery tests for verification,
  password-reset, and order emails.
- Approved products, names, descriptions, prices, availability and stock handling.
- Shipping countries, delivery rates/times, taxes, and return/refund rules.
- Subscription prices, cadence, renewals, pauses and cancellation terms, if subscriptions will
  launch.
- Privacy, retention and deletion rules for account, address and order data.
- Payment provider and production credentials before any live charges are enabled.

Do not deploy the current demo order flow as a live purchasing experience or represent demo
requests as paid orders.

## Behaviour and hosting notes

- Passwords use PBKDF2-SHA256 chained to 600,000 iterations. This needs more CPU time than the
  Workers Free plan allows (10 ms per request), so hosted customer accounts require Workers Paid.
- The Worker entry is `cloudflare-worker.js`. It passes the Cloudflare socket API to the mail code,
  because the OpenNext server bundler cannot resolve `cloudflare:sockets`.
- Verifying an email address requires both the code and the account password.
- Actions that send email are limited to 5 per address per hour.
- Email is only sent by the Worker runtime (`npm run start`), not by `npm run dev`.
