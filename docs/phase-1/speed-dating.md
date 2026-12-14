# Speed Dating preview

Speed Dating replaces the weekly head-to-head on the existing engagement preview. Open /speed-dating, the Speed Dating tab on /binboard, or Admin → Engagement. The previous /battles and /#battle links still work. Public rankings disclose bin totals. Individual choices and the weekly battle archive are available to administrators.

## Dates and rankings

The database offers one outstanding date per verified member. UK midnight starts a fresh allowance and leaves the member’s lifetime pair history intact. An admin change takes effect for everyone at the following UK midnight. The allowed range is 1–100. Dirty Twenty recognises 20 actual dates in one day. Commitment Issues follows the allowance in force on each of seven consecutive UK dates.

The selector favours bins outside the member’s three most recent dates, then lower lifetime exposure. It chooses from unseen partners, favours different categories, places and upload dates, and flips the two sides at random. A row lock on each contestant protects voting during moderation. A per-member transaction lock, a server-issued offer token and unique constraints protect the daily allowance and each unordered pair. Completed dates alone count as appearances. Serving a new pair requires one database call after a vote and two on-demand photos.

The public board ranks bins with at least three appearances by (wins + 2) / (appearances + 4). Four starting observations at 50% temper noisy early results while keeping the ranking intelligible on a small site. A bin with one win from one appearance is provisional. Ties favour appearances, then wins, then ascending bin ID. The displayed percentage is actual wins divided by appearances. Weekly, monthly and yearly periods follow the existing UTC Binboard. The weekly job records one winner or no qualifier for each completed week with votes. Its archive and achievement are independent of Bin of the Week. Later deletions cannot rewrite the archived result.

The agreed Speed Dating versions of Serial Dater and Bin Around the Block have their own IDs and criteria. Existing Discover and upload achievements with the same names keep their original criteria and earned dates. Dirty Twenty and Most Eligible Bin show repeat counts. Push reuses the existing device subscriptions, explicit categories, quiet hours and transport switch. The historical battle and contestant preference keys retain their stored consent. The weekly invitation and winner messages use these keys. No individual date triggers a vote notification.

## Release and rollback

1. Review the engagement preview and its database acceptance tests. Production release requires Adam’s approval and a verified restore point. Reconcile the separate map PR before merging the engagement work.
2. Record the existing Worker version and job configuration. Install any missing Phase 1 prerequisites 001–014 in sequence, then apply 015_speed_dating.sql in one transaction. All new raw records are private. The migration retains all historical ballots and achievements and switches off the weekly generator.
3. Deploy the reviewed commit with the production bindings through the existing release pipeline. Smoke-test the legacy link, voting, public board and admin archive. Leave personalised push at the previously authorised transport setting.
4. If needed, restore the previous Worker version and execute rollback_speed_dating.sql in a single transaction. The rollback restores prior functions, preference labels and scheduling, disables Speed Dating entry points, and retains new ballots, honours and achievement evidence. A rollback to a pre-Phase-1 Worker can leave dormant Phase 1 tables in place. A later reactivation needs a forward migration against that retained schema.
5. Run the SQL test files in rolled-back transactions on OnlyBins Testing only. They change fixture state, simulate weekly closure and exercise the existing notification queue.

The release reuses PostgreSQL, pg_cron, the existing Worker, R2 photos and push delivery. Additional usage comes from date records, SQL calls, existing photo reads, and opted-in push. No new paid service is required.
