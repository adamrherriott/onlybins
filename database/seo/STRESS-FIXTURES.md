# Map stress fixtures — test only

Project: kblmoatoltkyqwkbhryp (OnlyBins Testing). Never execute fixture operations against production.
The December 2026 dataset contains 1,000 approved synthetic bins, IDs f17e0000-0000-4000-8000-000000000001 through ...001000, titles prefixed [TEST], and unique image paths stress-fixtures/<approved-source-id>/<fixture-id>. Existing preview photos are served through a preview-only redirect; no R2 objects are created for fixtures. Source removal can make a fixture photo unavailable.

The fixture distribution covers 50 countries and 200 named towns, with intentionally uneven counts and all nine categories. Locations are synthetic, not evidence of actual bins. Do not export to production or submit to search engines.

Before removal: verify the project ID, count exact fixture matches, inspect dependencies (votes, battles, cleanup jobs), and obtain approval for deletion. Use a transaction and target only rows matching both the reserved UUID prefix and stress-fixtures/ path and [TEST] title. Never delete shared source images. Remove only matching synthetic IndexNow outbox entries in the same transaction; verify original bins remain. Do not use normal media deletion workflows for these virtual paths.

For regeneration use the original named-town list or an equivalent verified gazetteer, deterministic reserved IDs, unique virtual paths referencing approved preview sources, and an existing eligible test owner. Use transaction-local moderation context, not persistent trigger or policy changes. Insert approved fixtures directly to avoid pending notifications; clear matching synthetic outbox rows before commit. Check counts, image redirects, sitemap and map. Do not claim the synthetic data represents real geography at individual bin level.

Current validation: 1,057 approved bins, 52 country strings, 204 country/city pairs, nine categories; 1,000 unique virtual paths and zero synthetic IndexNow jobs. Browser interaction and rendering performance must be tested separately from HTTP timing.
