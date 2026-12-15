# My Bin Type — deployment and acceptance

The feature requires the read-only RPC in `database/engagement/016_bin_type.sql`, after Speed Dating migration 015, followed by `database/engagement/017_fussy_flirt.sql`. Apply to the isolated test database first. Do not apply to production before the combined release is approved. No new tables, vote changes, background tasks or notification changes are required.

Rollback: remove the My Bin Type frontend entry and drop the function with `drop function if exists public.ob_my_bin_type();`. Existing votes remain intact.

Acceptance checks:
- Use two dedicated test users with different Discover and Speed Dating histories. Each sees only their own totals and category aggregates, including with an admin account. No user-ID argument is accepted. Anonymous execution must be denied.
- At 0 and 19 Discover votes, return the unlock progress only, even with completed dates. At 20 votes, return the category aggregates.
- Only approved bins contribute to the category scores. Same-category dates and dates with unavailable contestants are excluded. A cross-category choice contributes one win and one loss to the two categories; the UI gives each half weight.
- At 20 or more Discover votes, 80% Pass or above gives The Fussy Flirt regardless of dating losses. Below 80%, normal category scoring applies. Confirm 49 passes do not earn the permanent badge and 50 do; existing qualifying accounts receive a historical badge without new notifications. Confirm a later personality change does not remove the badge.
- Verify that new Discover, profile and Speed Dating votes change the next result; test sparse evidence and mixed types. Existing stored votes are read, not changed.
- Verify card preview, download, copy and native sharing on desktop and phone; the card is generated locally and contains the chosen personality, not vote history.
- Run TypeScript, tests and production build; verify the isolated preview's environment and RPC grants before release.
