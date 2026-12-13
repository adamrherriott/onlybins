# Preview handover

## Review links
- Bin Battles — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/battles
- Badge design review — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/badge-preview
- Public badge example — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/profile/preview_bin_2
- Collection — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/my-onlybins?section=achievements
- Notification choices — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/my-onlybins?section=communications
- Admin — https://feature-phase-1-engagement-onlybins.adamrherriott.workers.dev/admin?view=engagement

## Database and activation
Apply the numbered SQL files from database/engagement in ascending order, transactionally, after inspecting the target schema. The additional preview_push_setup.sql, preview_push_status.sql and preview-test-push function belong exclusively to OnlyBins Testing. The private schema holds raw choices, progress inputs, consent history and delivery events. Public RPCs expose the caller’s own progress, filtered public aggregates or admin-only data. The Edge Function revalidates administrator status with Supabase Auth. Revoke any preview credentials when retiring the preview.

The hourly transition is aligned to UK midnight under GMT and BST. Five-minute badge evaluation and 15-minute personalised event planning reuse the database. Cloudflare R2 stores no additional badge images. The badge family artwork and milestone counters render as inline SVG. The production sender already batches 15 devices at a time. Delivery requires a separately approved activation of ob_engagement.delivery_settings.transport. Existing device permission does not enrol an account in personalised alerts.

## Rollback and acceptance
Before a production release, make a restorable database backup and retain the previous Worker version. To pause optional automated sends, switch transport off. A send-time check also suppresses already queued personalised messages. Restore the matching prior Worker before using rollback_phase1.sql inside a transaction. The script removes Phase 1 history and consent evidence, so archive those first. It leaves the existing push queue, database extensions and other scheduled jobs in place. Retire the separate preview sender and its two named Vault entries when the test project no longer needs them.

Actual handset installation, lock-screen presentation and device notification clicks require a test handset opted into the preview. A push-service acceptance response does not prove handset delivery. Repository tests and database transaction tests cover the remaining automated paths. Do not treat stand-alone media-query emulation as a handset installation.

## Decisions for review
- Icon-based badges remain proposed artwork. Each activity has its own symbol, with a multiplier for milestones above one.
- A Wheelie Good Catch currently uses ten loves on one approved bin. Existing metadata cannot identify wheelie bins reliably. Keeping the requested ten approved wheelie uploads would require a structured field and a plan for existing uploads.
- Mixed Feelings is a hidden badge for both a love and a pass on the same UK day.
- UK calendar days govern battles, visits and streaks. The existing Binboard and weekly winner archives retain their UTC periods.
- Historical country counts normalise common UK and US spellings. More free-text country aliases can be added as real examples are found.
