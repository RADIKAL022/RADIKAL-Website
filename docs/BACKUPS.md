# Database backups

The site stores its content and customer data in Cloudflare D1. This page explains how to make a backup, how to restore, and where to keep the files.

Exports contain customer personal data. Keep them private.

## Status

Production is not set up yet. Only the `local` and `staging` databases can be backed up with the script below. Before the production database is used, set up its backups and test a restore.

## How to back up

Run one of these from the project folder:

```sh
npm run db:backup -- local
npm run db:backup -- staging
```

- `local` exports the local development database.
- `staging` exports the staging database from Cloudflare. It needs Cloudflare login.
- Any other value is rejected.

The file is written to `backups/<database>-<UTC time>.sql`, for example `backups/radikal-staging-2026-12-17T09-30-00Z.sql`. The `backups/` folder is ignored by Git.

## How to restore

### Option 1: Time Travel (remote databases only)

Cloudflare keeps D1 history for a limited time:

- Workers Free plan: the last 7 days.
- Workers Paid plan: the last 30 days.

Find the restore point, then restore:

```sh
node node_modules/wrangler/bin/wrangler.js d1 time-travel info radikal-staging --env staging --timestamp 2026-12-17T09:30:00Z
node node_modules/wrangler/bin/wrangler.js d1 time-travel restore radikal-staging --env staging --timestamp 2026-12-17T09:30:00Z
```

You can also use `--bookmark=<BOOKMARK>` with a bookmark from `info`. Time Travel acts on remote databases. Time Travel is not documented for local databases.

### Option 2: From an exported file

Use this when the time is outside the Time Travel period, or when you need a copy of the data. The file creates tables and inserts rows. Running it on a database that already has these tables can fail or duplicate rows, so restore into an empty database or drop the tables first. Test on staging first.

```sh
node node_modules/wrangler/bin/wrangler.js d1 execute radikal-staging --env staging --remote --file backups/radikal-staging-<UTC time>.sql
```

For a local database, use `--local` instead of `--remote`. Do not restore into production without a written plan.

## Where to keep the files

- The `backups/` folder is ignored by Git. Move copies you want to keep out of the project folder, and never into shared public folders.
- Store them in an encrypted location that only the team can access, such as an encrypted drive or a password-protected company storage area.
- Delete old backups when they are no longer needed, following the data-retention rules.
- Do not send backups by email or chat.

## Reference

- [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [D1 import and export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
