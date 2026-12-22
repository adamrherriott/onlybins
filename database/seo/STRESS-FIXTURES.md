# Test catalogue and stress fixtures

In OnlyBins Testing the everyday catalogue uses a one-off copy of the 73 public bins approved on 22 December 2026. One pre-existing pending test bin remains. A single test owner holds the snapshot. No account data, live votes or exact map pins were copied. The snapshot does not synchronise later withdrawals. Refresh or remove affected preview copies when public content is withdrawn.

The previous approved catalogue, including the 1,000 stress fixtures, is hidden. The private pre_snapshot_dec22 table records previous IDs and statuses. The preview_dec22 table records the seed data. The original preview media is retained. Use an isolated database for stress runs or a rollback-only simulation. Do not bulk approve hidden rows through the app, which can dispatch notifications and award achievements. The seed batch in the test outbox was paused by setting its next attempt to infinity.

# Map stress fixtures — test only

Project: kblmoatoltkyqwkbhryp (OnlyBins Testing). Never execute fixture operations against production.
The archived December 2026 dataset contains 1,000 synthetic bins, IDs f17e0000-0000-4000-8000-000000000001 through ...001000, titles prefixed [TEST], and unique image paths stress-fixtures/<approved-source-id>/<fixture-id>. Existing preview photos are served through a preview-only redirect; no R2 objects are created for fixtures. Source removal can make a fixture photo unavailable.

The fixture distribution covers 50 countries and 200 named towns, with intentionally uneven counts and all nine categories. Locations are synthetic, not evidence of actual bins. Do not export to production or submit to search engines.

Before removal: verify the project ID, count exact fixture matches, inspect dependencies (votes, battles, cleanup jobs), and obtain approval for deletion. Use a transaction and target only rows matching both the reserved UUID prefix and stress-fixtures/ path and [TEST] title. Never delete shared source images. Remove only matching synthetic IndexNow outbox entries in the same transaction; verify original bins remain. Do not use normal media deletion workflows for these virtual paths.

For regeneration use the original named-town list or an equivalent verified gazetteer, deterministic reserved IDs, unique virtual paths referencing approved preview sources, and an existing eligible test owner. Use transaction-local moderation context, not persistent trigger or policy changes. Insert approved fixtures directly to avoid pending notifications; clear matching synthetic outbox rows before commit. Check counts, image redirects, sitemap and map. Do not claim the synthetic data represents real geography at individual bin level.

The last active stress catalogue contained 1,058 approved rows, including 1,000 synthetic bins. Counts can change. The HTTP checks sample the first, middle and last stress records when present. The browser chooses a real city and the largest available type, then exercises paging when there are more than 24 cards. Empty, small and multi-page fixture cases are also covered by unit tests. Use the actual query results for each run.
