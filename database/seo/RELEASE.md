# SEO and IndexNow release checklist

Do not activate until the owner approves production release and preview validation passes.

1. Verify the branch is current with main; rerun build, typecheck, tests and preview HTTP checks. Confirm test database and preview R2 bindings, and owner/admin access to pending bins.
2. Review production database schema and apply migrations 001 through 006 in order using the production Supabase migration mechanism. Verify queue permissions, trigger and nullable image dimension constraint. Do not copy test data.
3. Deploy the reviewed code with IndexNow disabled. Confirm production R2 and Supabase bindings, public sitemap and images, missing-bin 404 and existing push scheduler health.
4. Generate a random hexadecimal IndexNow key locally and configure ONLYBINS_INDEXNOW_KEY in production Worker settings only. Verify https://onlybins.app/indexnow-key.txt returns the exact key as plain text; preview must return 404. Do not commit the key.
5. Store ONLYBINS_INDEXNOW_ENABLED=1 as a Worker secret in production only. Verify the next scheduled push-batch invocation processes a legitimate queued public change. Check queue acknowledgements, retries and push delivery. HTTP 200/202 indicates acceptance, not indexing.
6. Backfill production image dimensions using the actual approved original objects in the production EU R2 bucket, with Supabase storage fallback where applicable. Read image headers (JPEG SOF, PNG IHDR or WebP VP8/VP8L/VP8X); never guess dimensions. Snapshot ID, image path and moderation status; update only matching approved rows with both dimensions null, in bounded transactions. Use only the SQL administrator helper onlybins_seo_private.fill_dimensions(id, image_path, updated_at, width, height) from 005, stop if it returns false and refresh the snapshot, and verify no status/path changes, no unintended notification or queue side effects. Leave missing/unrecognised images null and report exceptions. Never use preview fixtures or preview dimensions. Verify rendered dimensions, metadata, full/thumbnail conditional responses and mobile transitions.
7. Review whether to seed existing approved bin URLs once; obtain approval before bulk submission. Monitor Bing Webmaster Tools and Google Search Console independently (Google does not use IndexNow).

## Rollback

Disable ONLYBINS_INDEXNOW_ENABLED first. Preserve queued changes and revision history. If application rollback is needed, use the previous known-good production version and verify push delivery. Do not drop database tables or triggers without a separate reviewed migration. No preview key, production credentials or production media binding should be added to the preview.

## Monitoring

The existing weekly OnlyBins SEO report covers production search analytics, rotating URL inspections, sitemap and image delivery checks, and aggregate IndexNow queue health where accessible. Before activation, distinguish undeployed functionality from faults. Confirm the first post-release report has real data and clearly labels unavailable metrics. Do not expose service credentials or private user records.

Before merging, prove that the production schema accepts the two image columns and only service_role can claim or settle work through the public API. The main branch deploys automatically. If the scheduler fails, keep IndexNow off. For weekly checks compare the last seven full UTC days of onlybins_seo_private.indexnow_daily with scheduler runs and queue age. Separate HTTP 200 from 202, retries, and unsettled revisions. Report missing inputs as unavailable. Use a separate source for indexing coverage.

Never apply preview-only snapshot migrations to production.
