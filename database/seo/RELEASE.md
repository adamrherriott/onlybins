# IndexNow release checklist

Do not activate until the owner approves production release and preview validation passes.

1. Verify the branch is current with main; rerun build, typecheck, tests and preview HTTP checks. Confirm test database and preview R2 bindings, and owner/admin access to pending bins.
2. Review production database schema and apply migrations 001, 002 and 003 in order using the production Supabase migration mechanism. Verify queue permissions and trigger. Do not copy test data.
3. Deploy the reviewed code with IndexNow disabled. Confirm production R2 and Supabase bindings, public sitemap and images, missing-bin 404 and existing push scheduler health.
4. Generate a random hexadecimal IndexNow key locally and configure ONLYBINS_INDEXNOW_KEY in production Worker settings only. Verify https://onlybins.app/indexnow-key.txt returns the exact key as plain text; preview must return 404. Do not commit the key.
5. Set ONLYBINS_INDEXNOW_ENABLED=1 in production only. Verify the next scheduled push-batch invocation processes a legitimate queued public change. Check queue acknowledgements, retries and push delivery. HTTP 200/202 indicates acceptance, not indexing.
6. Review whether to seed existing approved bin URLs once; obtain approval before bulk submission. Monitor Bing Webmaster Tools and Google Search Console independently (Google does not use IndexNow).

## Rollback

Disable ONLYBINS_INDEXNOW_ENABLED first. Preserve queued changes and revision history. If application rollback is needed, use the previous known-good production version and verify push delivery. Do not drop database tables or triggers without a separate reviewed migration. No preview key, production credentials or production media binding should be added to the preview.
