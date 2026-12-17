# PayPal checkout

Buyers pay on PayPal's own pages. No card details or PayPal scripts are on this site. It covers
one-time product orders, one-time donations and monthly gifts (PayPal subscriptions).

PayPal stays **off** until the client ID and secret are set. While it is off, checkout saves demo
orders as before.

## Turn on test mode (staging)

1. In the [PayPal developer dashboard](https://developer.paypal.com/dashboard/), open
   **Apps & Credentials** with **Sandbox** selected, and create an app (type Merchant).
2. Add a webhook to that app with the address `<site>/api/payments/paypal/webhook` and these
   events: Checkout order approved; Payment capture completed, pending, denied, declined, refunded,
   reversed. Copy the webhook ID.
3. Set the values on the staging Worker. Type each value when asked; do not send it in chat.

   ```powershell
   npx wrangler secret put PAYPAL_CLIENT_ID --env staging
   npx wrangler secret put PAYPAL_CLIENT_SECRET --env staging
   npx wrangler secret put PAYPAL_WEBHOOK_ID --env staging
   ```

4. Apply the database change `0006`, deploy, and buy something with a sandbox buyer account
   (Dashboard, **Testing Tools, Sandbox Accounts**).
5. Check: the order shows paid and test on `/team-inbox`; a payment you cancel stays unpaid; a
   refund made in the sandbox shows as refunded.

## Before real money

- Confirm shipping: set `SHOP_SHIPPING_FLAT_CENTS`. One flat fee for every order is the only rule
  built. Tax is not calculated.
- Publish real refund, shipping and terms pages, and replace sample products.
- Create a **Live** app and webhook, and set the live values with `PAYPAL_ENV` set to `live`. Live
  mode stays off if the shipping fee or webhook ID is missing.
- Make one small real purchase and refund it.

## Day to day

- Send an order only when it says **paid** without "test".
- Refunds are made in the PayPal account; the site updates from the webhook.
- **Problems** on `/team-inbox` lists failed payment steps and amounts that do not match.

## Sandbox set up on 17 December 2026

The sandbox app **RADIKAL Website** exists, with its webhook pointing at staging (webhook ID
`733071248H558491U`). Do not use or edit the other app, **Saradi Staging**: it serves another system.
Still to do on staging: deploy the latest `dev`, apply the database changes, and set the client ID,
secret and webhook ID.

## Tried against the PayPal sandbox on 17 December 2026

On a local computer: a cancelled payment stayed unpaid; two $27.00 test payments ended as paid. In
the first one, the automatic step after PayPal failed once for a reason that was not logged; pressing
**Pay with PayPal** found the payment and marked the order paid without charging again. The server now
logs PayPal's reason when this happens. Webhooks and refunds are not tried yet: they need staging.

A sandbox refund was also made, and PayPal's real refund notification moved a test order to
refunded when run through the site's code. Delivery of notifications from PayPal to the site, and
their signature check, are still untried: they need a public address (staging).

## Monthly gifts, US checkout and tax (17 December 2026)

- For monthly gifts the webhook also needs: Billing subscription activated, cancelled, suspended
  and expired. Add them to the sandbox webhook before testing on staging, and to the live one.
- The shop takes US addresses only. Sales tax: set `SHOP_TAX_RATES`, such as `NY:8.875,CA:7.25`,
  for the states RADIKAL must collect in. It is charged on the goods, not on shipping, with one rate
  per state: county and city rates are not included.
- A monthly gift shows as **active** here. Each month’s charge and any refund of it are visible
  only in the PayPal account. Live mode also needs `SHOP_TAX_RATES` to be set.
