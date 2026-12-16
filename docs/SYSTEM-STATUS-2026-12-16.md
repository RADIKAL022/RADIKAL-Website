# RADIKAL website: what works and what is left (16 December 2026)

Checked on a local computer by reading the code, running the tests and using the site in a browser.
Nothing here was checked on the live site or on staging.

## Works

| Area                                                                     | Notes                                                     |
| ------------------------------------------------------------------------ | --------------------------------------------------------- |
| Pages, menus, search, shop filters, articles, 404, old-address redirects |                                                           |
| Sign-up and sign-in                                                      | By a six-digit code sent to the email. No password        |
| My account, sign out, cart                                               | The cart is kept in the visitor's browser                 |
| Checkout and order history                                               | Saved as **demo, unpaid**. No money is taken              |
| Admin: edit pages, products (price, sample or real), upload images       |                                                           |
| Donation buttons                                                         | Now open the link set in the admin (most are email links) |

## Looks like it works, but does nothing

| Area           | What happens                             |
| -------------- | ---------------------------------------- |
| Newsletter box | The address is not stored                |
| Contact form   | The message is not sent                  |
| Cookie banner  | The choice is saved, but nothing uses it |

## Not built

- Payment (PayPal).
- A screen for the team to see and manage orders. Today orders are only visible in the database.
- Stock quantities.
- Subscriptions ("Get the Bag" leads to disabled buttons).
- Sign-in with Google (future).

## Must be done before going live

1. **Production database and image storage.** The live Worker has neither (staging now has both set up). Publishing the current `dev` branch to `main` would break every page.
2. **Email provider (SMTP).** Without it nobody can sign in on a hosted site.
3. **Test on staging**, including whether pages stay within the free plan's 10 ms processing limit. This is not measured yet.
4. **Real content:** 8 of the 12 products and 5 of the 9 articles in the starting content are samples; testimonials, contact details and some answers are placeholders; legal pages are unfinished templates; the contact details need to be confirmed.
5. **Privacy:** account deletion and how long data is kept.

## To improve

- Send contact messages and newsletter sign-ups somewhere real, or hide those forms.
- Run the automatic checks on pushes to `dev`, not only on `main`.
- Editor sessions stay valid for up to 4 hours after access is removed.
- Admin: check that clearing an optional field really removes the old value.
- Two admin browser tests are not stable: the Pages search "no results" message fails, and Terms page details passes only on retry.

## Costs

| Service                      | Free allowance                                                                         | When it costs money                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Cloudflare Workers (hosting) | 100,000 requests a day, 10 ms processing per request                                   | $5 a month if a limit is passed                                                                |
| Cloudflare D1 (database)     | 5 GB, 5 million reads and 100,000 writes a day                                         | Included in the $5 plan                                                                        |
| Cloudflare R2 (images)       | 10 GB a month                                                                          | Per use above that. Activated for the account on 16 December                                   |
| Cloudflare Images (resizing) | 5,000 new sizes a month                                                                | Above that new sizes fail on the free plan                                                     |
| Email (SMTP)                 | `radikal.co` mail runs on Google, so its mailbox can send the codes: about 2,000 a day | No extra cost with the existing mailbox. A separate sending service only if this is not enough |
| Sign-in with Google (future) | No fee for basic name and email sign-in (no official price page found)                 | Needs a Google Cloud project and consent screen                                                |
| PayPal (future)              | No monthly fee for standard checkout (to confirm)                                      | A fee on each sale, which depends on the country                                               |

The domain name `radikal.co` is renewed separately. Prices change, so check them before deciding.
