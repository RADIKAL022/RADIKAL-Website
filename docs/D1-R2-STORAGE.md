# RADIKAL D1 and R2 storage

The content migration moves site settings, pages, shop data and articles to D1 and editor image uploads to R2. Decap previews unsaved edits as before. Publishing checks the schema and revision and takes effect on the public site on the next request.

## Local setup

Use Node 24 and npm 11. Install the locked dependencies with `npm ci`, then apply the local migrations with `npm run db:migrate:local`. Import the repository content once:

```powershell
$seedFile = Join-Path ([System.IO.Path]::GetTempPath()) ('radikal-seed-' + [guid]::NewGuid() + '.sql')
node scripts/export-d1-content-seed.ts | Set-Content -LiteralPath $seedFile -Encoding utf8
npx wrangler d1 execute radikal-local --env local --local --file $seedFile
Remove-Item -LiteralPath $seedFile
```

The import validates all documents and skips records already present. Existing repository images remain available at their current URLs. New images use unique R2 keys and are served under `/images/cms/`. The Decap picker searches a metadata catalog of bundled `public/images` files and R2 uploads; thumbnail and image-field URLs load directly, without transferring all media bytes as base64. Bundled images remain selectable if R2 is unavailable, while uploads still require the `MEDIA` binding. Image deletion remains disabled because uploads may already be in use.

Run `npm run admin` for development or `npm run start` for a local Cloudflare Worker build. Both open `/admin` on port 3000 by default and enable the local editor session on loopback. You can use `http://localhost:3000/admin` or `http://127.0.0.1:3000/admin`. `npm run admin:start` runs the same Worker preview on port 8787 by default. Stop the running local server before switching commands or running migrations against the same database. The browser test runner creates and seeds a separate D1/R2 environment.

## Cloudflare staging

The Wrangler `staging` environment targets `radikal-website-staging` and binds `DB` to `radikal-staging` (`950c9bce-b30a-4484-98ce-451426072045`). Nora reported that the database was created empty. The staging Worker can read and publish content after migration and import. The bundled-image picker works without R2; uploaded-image catalog entries and new uploads require the separate `MEDIA` binding.

1. Use the RADIKAL Cloudflare account and the organization repository's `dev` branch. For a Git-connected build, target `radikal-website-staging` as a separate Worker and select `dev` as its deployment branch. Confirm the staging Worker URL. Use the staging URL for both the site and `/admin`.
2. Set `NEXT_PUBLIC_SITE_URL` to that staging origin in the build and in the Worker. Leave `NEXT_PUBLIC_ADMIN_URL` unset for the same-origin admin. Set the Worker variable `GITHUB_REPO` to `RADIKAL022/RADIKAL-Website`.
3. Register a staging GitHub OAuth App with homepage set to the staging origin and callback set to `<staging-origin>/api/callback`. Set `GITHUB_CLIENT_ID` on the staging Worker. Set `GITHUB_CLIENT_SECRET` and a unique `CMS_SESSION_SECRET` (at least 32 random characters) as staging Worker secrets. Keep `CMS_LOCAL_ADMIN` unset. GitHub users who test publishing need Write access to the GitHub repository.
4. Run migration and import from the project checkout with Wrangler authenticated to the RADIKAL account. The seed validates the source documents and only inserts missing records, so it preserves edits made in staging.

```powershell
npx wrangler d1 migrations apply radikal-staging --env staging --remote
if ($LASTEXITCODE -ne 0) { throw 'Staging migration failed.' }

$seedFile = Join-Path ([System.IO.Path]::GetTempPath()) ('radikal-staging-seed-' + [guid]::NewGuid() + '.sql')
try {
  node scripts/export-d1-content-seed.ts | Set-Content -LiteralPath $seedFile -Encoding utf8
  if ($LASTEXITCODE -ne 0) { throw 'Seed export failed.' }
  npx wrangler d1 execute radikal-staging --env staging --remote --file $seedFile
  if ($LASTEXITCODE -ne 0) { throw 'Staging seed import failed.' }
} finally {
  if (Test-Path -LiteralPath $seedFile) { Remove-Item -LiteralPath $seedFile }
}

npx wrangler d1 execute radikal-staging --env staging --remote --command 'SELECT COUNT(*) AS documents FROM content_documents'
```

5. Build with `npx opennextjs-cloudflare build --env staging` and deploy with `npx opennextjs-cloudflare deploy --env staging -- --keep-vars`. The deploy flag preserves the variables configured on the staging Worker. Use those commands in staging Workers Builds or from a configured shell. Open staging and confirm the homepage, `/admin` sign-in, and a staging-only text edit appearing on the site after publishing.
6. A RADIKAL account user with billing permissions needs to reactivate [R2](https://developers.cloudflare.com/r2/get-started/). Then create the private `radikal-media-staging` bucket and confirm its exact name. Add this configuration under `env.staging` in `wrangler.jsonc`, redeploy staging, and verify uploading and serving an editor image through `/images/cms/`.

```json
"r2_buckets": [{ "binding": "MEDIA", "bucket_name": "radikal-media-staging" }]
```

The owner can share the staging URL and bucket name. Worker bindings connect to D1 and R2 without separate database or bucket keys. Local emulation runs without Cloudflare credentials. Apply these steps to staging only. The live Worker is `radikal-website` and deploys from `main`.

## Production cutover

Customer accounts, verification challenges, sessions and demo order requests are added by
`0002_customer_accounts_and_orders.sql`. Their runtime settings and non-live checkout limitations
are documented in [Customer accounts and demo orders](./COMMERCE-AUTH.md). The checked-in Wrangler
configuration currently binds D1 only for `local` and `staging`; the default production Worker
does not yet have a `DB` binding. Create and confirm a separate production database before adding
that binding or deploying customer features. Do not apply customer-data migrations to production
until the owner approves the data and backup plan.

1. Set up separate staging and production D1 and R2 resources in the organization’s Cloudflare account. Bind them as `DB` and `MEDIA` on their Workers. The checked-in `local` environment is for emulation.
2. Check which copy of the existing content is live. Export and validate the final source documents, take a backup, then apply the migration and seed the intended environment. Test the import on staging first.
3. Configure the site/admin origins and existing GitHub OAuth app. Add `CMS_SESSION_SECRET` as a Worker secret with at least 32 random characters. GitHub repository write permission grants an editor session. The browser receives a signed, HttpOnly session cookie. Keep `CMS_LOCAL_ADMIN` unset on hosted deployments.
4. Verify an authorized editor can sign in, publish and upload in staging. Verify the public site reads the same D1 database, and check a newly created route, stale revisions, the preview and R2 URLs. Keep the previous Worker deployment and source snapshot available during cutover.

The commerce plan tracks the decisions for orders, inventory, real customer accounts, and payments. The current D1 catalog stores the existing editable product and plan documents.

References: [OpenNext bindings](https://opennext.js.org/cloudflare/bindings), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [R2 Worker API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/).
