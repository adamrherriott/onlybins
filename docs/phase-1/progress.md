# Phase 1 development record

Preview only. Baseline on 13 December 2026 at 15:22 GMT, measured from production using aggregate SELECTs. 21 profiles, 61 approved bins, 440 Discover votes, 4 push subscriptions across 3 accounts. Distinct voters or uploaders on the current UK day / trailing 7 / trailing 30 calendar days were 0 / 8 / 16. Exact-day signup cohorts with a complete observation day returned to vote or upload at D1 4/21, D7 2/20, D30 no mature cohort. Browsing, sessions and notification opens were not measured by those queries. No daily cap requested.

| Stage | Design and acceptance |
|---|---|
| 1A | Private battle schedule, unique ballots, filtered public result RPCs, London calendar boundaries, retryable scheduler, archive and admin controls. Reuse approved bin photos, account verification, TanStack Query and the existing dashboard. |
| 1B | Versioned catalogue and unique durable awards. Derive progress from attributable events, announce new awards once and suppress historical individual pushes. Use public profile surfaces and canvas sharing. Review artwork before finalising. |
| 1C | Keep browser subscription and purpose consent separate. Voluntary affirmative choices, timestamped wording, digest and quiet hours. Keep upload moderation status factual when treated as a service message. |
| 1D | Reuse push batching and device invalidation. Unique logical event and per-device delivery records, check eligibility again at send, opt-out and quiet-hour handling. Preview sends only to deliberately enrolled test devices. |
| 1E | Aggregate usage by London calendar day. Separate action-based baseline from visits measured prospectively. Cohort denominators exclude incomplete days. Separate push-service acceptance from delivery and clicks. Monitor database time, deliveries and Worker calls before enabling jobs. |
| 1F | Verify role boundaries, duplicate/concurrent votes, ties, empty weeks, removed bins, DST, delivery, mobile and PWA. Review rollback, preview bindings and production approval. |

## Open dependencies

Test database initially has zero approved bins. Requires clearly identified test-only contestants. Source category taxonomy lacks a wheelie-bin classification, so the ten-wheelie badge needs a reliable attribute or a different rule. Historical snapshots and historical activity may be incomplete. Do not infer wheelie bins from titles or visits from logins.

## Consent sources
- https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-direct-marketing-using-electronic-mail/key-concepts-for-direct-marketing-using-electronic-mail/
- https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/consent/how-should-we-obtain-record-and-manage-consent/

## Work log
- Matched the repository tree to main. Confirmed the test project and preview R2 bucket. Removed the production map override on this branch and added a server-side test project check.
- Installed battle RPCs on OnlyBins Testing, created three non-login fixture owners and three sample-photo contestants, and verified seeding queued no push campaigns. Scheduled an hourly SQL transition aligned to both UK midnight offsets. The first competition closes at 00:00 GMT on Monday 14 December.
- Added Discover voting and the compact results state, the Binboard battle archive, profile honours using the existing weekly winners archive, and admin scheduling controls. Initial TypeScript check passed.
- OnlyBins Testing now has 26 badge definitions, retrospective de-duplication and a five-minute award evaluation. Photo taxonomy lacks wheelie bins, so “A Wheelie Good Catch” currently unlocks at ten loves on a single bin, pending owner review.
- Added separate opt-in controls and consent history, quiet hours, digest frequency, optional notification event generation and a disabled-by-default transport switch. Historical awards skip individual messages. Existing subscribers start with no Phase 1 choices.
- Battle preview verified at 390px and 1366px, both photos decoded. Network destinations included the test project, the preview origin and Google Fonts. Existing regression suite passed 189 tests before adding push choices.
- Added admin engagement charts, retention denominators, battle participation, badge catalogue, award records, notification copy preview, timings, category controls and delivery outcomes. Preview push transport remains disabled.
- A rolled-back acceptance run exercised verified and unverified votes, duplicate retries, hidden results, zero votes, joint winners, withdrawals, DST weeks, role checks, quiet hours, retrospective award deduplication, opt-outs and dashboard aggregates. Fixed three database naming collisions caught by those checks.
- Hosted browser round trip passed with a short-lived verified QA account. Uploaded a real photo, approved it through Moderation, then deleted it through My Bins. Exercised Discover, the map, both leaderboards, public badges, account preferences, and collapsed battle results. Desktop and mobile guest views passed.
- Test-only self-push uses a separately generated VAPID key held in OnlyBins Testing. The isolated Edge Function verifies the account and admin role on every call, targets that admin’s own subscriptions, and shares the delivery code with the Worker. General automated delivery remains off. No production secret is required in the preview Worker.
- Private ballot data stays separate from Discover. Frozen anonymous totals preserve published results after account erasure. Transaction-only tests exercised the real queue with two fictitious devices and one excluded account. No service-provider request was made in those tests.
- Verified an actual Discover love persisted and immediately awarded Love at First Swipe. A 900 × 600 branded PNG downloaded from My OnlyBins. Added an open, preview-only review sheet with six icons at real profile size.
- The preview admin self-test independently verified the caller and correctly reported zero subscribed devices. The installed-app manifest and notification service worker are available at the preview origin. OS installation and physical handset delivery remain outstanding.
- Build, TypeScript and all 197 tests passed. The repository baseline had 1,422 lint findings. After correcting formatting on changed lines, 1,410 pre-existing formatting findings remained. Transactional acceptance and rollback rehearsals passed on OnlyBins Testing. No automated campaigns were released.

- December review changed the navigation specification. Bin Battles has a permanent destination and appears in Discover after the authenticated queue runs out. Replaced cropped battle thumbnails with full photographs.
- Badges use family artwork with numbered milestones on profiles, review sheets and share cards. Progress uses the brand pink. The device permission control precedes optional alerts. Consent wording v2 adds an explicit combined device connection and all-categories choice. A device connection alone preserves existing choices.
- Confirmed the 14 December midnight UK handover on the isolated preview. The previous result is archived and the next matchup is active. The additional Battles navigation item now uses the bottom bar through 1,199px to keep account controls inside the viewport.
- Moved Battles after Map, aligned both contestants’ titles, locations and voting controls, and confined the historical results archive to Admin → Engagement. Members can still see the active match tally after voting. Lightened the badge artwork strokes. Notifications now puts device connection first and folds alert types, timing and email into three mobile-friendly rows.
