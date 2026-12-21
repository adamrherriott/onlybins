# SEO and IndexNow release checklist

Do not activate until the owner approves production release and preview validation passes.

1. Verify the branch is current with main; rerun build, typecheck, tests and preview HTTP checks. Confirm test database and preview R2 bindings, and owner/admin access to pending bins.
2. Review production database schema and apply migrations 001, 002, 003 and 004 in order using the production Supabase migration mechanism. Verify queue permissions, trigger and nullable image dimension constraint. Do not copy test data.
3. Deploy the reviewed code with IndexNow disabled. Confirm production R2 and Supabase bindings, public sitemap and images, missing-bin 404 and existing push scheduler health.
4. Generate a random hexadecimal IndexNow key locally and configure ONLYBINS_INDEXNOW_KEY in production Worker settings only. Verify https://onlybins.app/indexnow-key.txt returns the exact key as plain text; preview must return 404. Do not commit the key.
5. Set ONLYBINS_INDEXNOW_ENABLED=1 in production only. Verify the next scheduled push-batch invocation processes a legitimate queued public change. Check queue acknowledgements, retries and push delivery. HTTP 200/202 indicates acceptance, not indexing.
6. Backfill production image dimensions using the actual approved original objects in the production EU R2 bucket, with Supabase storage fallback where applicable. Read image headers (JPEG SOF, PNG IHDR or WebP VP8/VP8L/VP8X); never guess dimensions. Snapshot ID, image path and moderation status; update only matching approved rows with both dimensions null, in bounded transactions. Use the reviewed moderation guard bypass only if required, and verify no status/path changes, no unintended notification or queue side effects. Leave missing/unrecognised images null and report exceptions. Never use preview fixtures or preview dimensions. Verify rendered dimensions, metadata, full/thumbnail conditional responses and mobile transitions.
7. Review whether to seed existing approved bin URLs once; obtain approval before bulk submission. Monitor Bing Webmaster Tools and Google Search Console independently (Google does not use IndexNow).

## Rollback

Disable ONLYBINS_INDEXNOW_ENABLED first. Preserve queued changes and revision history. If application rollback is needed, use the previous known-good production version and verify push delivery. Do not drop database tables or triggers without a separate reviewed migration. No preview key, production credentials or production media binding should be added to the preview.

## Monitoring

The existing weekly OnlyBins SEO report covers production search analytics, rotating URL inspections, sitemap and image delivery checks, and aggregate IndexNow queue health where accessible. Before activation, distinguish undeployed functionality from faults. Confirm the first post-release report has real data and clearly labels unavailable metrics. Do not expose service credentials or private user records.
