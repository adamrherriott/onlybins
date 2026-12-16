# Combined Bin of the Week — preview and release

The Binboard has a third board, Bin of the Week, with Current Binboard and Past winners.
Discover loves and Speed Dating are unchanged.

- Each Discover Love: 2 points; each completed Speed Dating win: 1 point.
- Passes and losses: 0. No new per-user scoring cap; the existing Speed Dating limits and lifetime pair uniqueness still apply.
- Week: Monday 00:00 UTC to the following Monday, consistent with both existing Binboards.
- Ties: points, distinct positive voters across both activities, then actual Speed Dating win rate if every bin in the tied group has appeared. Remaining ties share the crown.
- A week without positive votes has no bin winner. All archived winners use their original scoring; no past week is recalculated.
- The existing weekly closure callback records all co-winners into a private table in the same transaction, and retains one deterministic announcement anchor for the previous winner infrastructure. Joint winners share honours; the announcement points to the public archive. An unavailable bin's saved result is retained but its public metadata is hidden. If the announcement anchor has been deleted or withdrawn, the archived public result remains but the existing admin push workflow may not be available for that week.
- Public RPCs return only approved metadata and aggregate scores, and never voter IDs.

## Preview

Apply `database/engagement/019_bin_of_the_week.sql` to OnlyBins Testing (after 018 and admin operations), then run `database/engagement/test_bin_of_the_week.sql` on testing only. It uses historical synthetic fixtures in a transaction that rolls back. Check anon/public current and archive tabs and the admin overview. The test archive may be empty without a closed test week.

## Production

Do not apply until Adam explicitly approves. Before production apply, verify the currently installed weekly close function, existing scheduled-event and badge definitions match this migration's base; preserve any intervening changes. Verify the existing weekly closure schedule calls `public.onlybins_close_previous_week()`. Apply the SQL in a single transaction then merge/deploy the reviewed app. The migration activates for the UTC week in which it is applied, without touching existing closed-week records. Do not dispatch notifications as a test.

The migration reuses the existing database, worker and archive closure. No new scheduled jobs or paid services.

## Rollback

Restore the previous frontend and the prior definitions of `onlybins_admin_private.close_week`, `public.ob_bin_honours`, `ob_engagement.pre_dating_progress`, `public.onlybins_admin_details`, `public.onlybins_queue_winner_push` and `ob_engagement.scheduled_events` from a pre-release backup/repository. Retain the private archive tables and saved results; do not delete historical data. If any combined weeks have already closed, keep the archive/awards reads that understand both scoring methods until a forward-compatible rollback has been reviewed.
