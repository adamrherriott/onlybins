# Bin Passport release

Apply `database/engagement/018_bin_passport.sql` after 016 and 017, on the isolated test database only until the combined release is approved. It adds a private country/alias catalogue, an approved-only public read RPC, extends the existing badge progress function without replacing the voting/date metrics, and backfills passport awards as historical (no new push notifications).

Checklist convention: 193 UN members plus two observer states, with UN M49 geographical assignments and the Americas split into North America (including Central America/Caribbean) and South America. See https://unstats.un.org/unsd/methodology/m49/ and https://www.un.org/en/about-us/non-member-states. Other supported areas are bonus stamps; the list is a game convention rather than a political status statement. Antarctica is a separate bonus and required for the all-seven award only. Current approved uploads determine visible stamps, whilst earned badges remain permanent. Dates use moderation approval history when complete; otherwise the earliest known submission date is labelled accordingly.

Acceptance checks:
- Check exactly 195 required countries, region totals 54/48/44/23/12/14 and unique codes and aliases.
- UK, Great Britain, England and GB should collapse to one stamp. Test known map overrides and unrecognised text, territories and accents.
- Test approved/pending/rejected/hidden/deleted uploads; only approved bins appear in passport, counts and personalised map. Test logged-out and admin viewers and that RPC returns no account IDs, storage paths, coordinates or private moderation data.
- Validate the first stamp, all six, continent completion, world completion and Antarctica/all-seven thresholds using isolated seeded test data. Ensure historical badges do not generate fresh notifications; test future badge unlocks with isolated test notification devices only.
- Test stamps, map filtering, manual zoom, empty passport map (never sample or production bins), share card and navigation on mobile and desktop. Check old routes, voting, badge sharing, TypeScript/lint/tests/build.
- Check RPC and table grants and database advisors before live rollout; no database has been modified by this branch-only implementation.
