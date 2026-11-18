# OnlyBins

- [x] Approved-bin sharing: signed-out copy/share links, 1080px square PNG downloads, approval-checked originals and small JPEG social photos; initial-HTML titles/photos, real hidden-bin denial, phone layout and download-failure/link recovery verified. Device share-sheet payload tested; physical device sheet and live messaging previews await publishing.

- [x] Real Binboard: weekly/monthly/yearly/all-time UTC Love totals, deterministic ties and public aggregates; rollback-only scoring/privacy checks, public filters/refresh, ranked photos/detail links, empty-state and mobile checks passed.

- [x] Discover drag: live finger/mouse tracking, tilt, snap-back, shared vote exits and save-failure recovery; phone-emulated slow/reversing/short/both-direction gestures, vertical scrolling, mouse drag and simulated save timing/failure checks passed. Real signed-in vote checks remain blocked below.

- [x] Stage 1: Brand, navigation, Discover, Upload, Binboard and My OnlyBins with labelled demo content and local interface state; mobile/desktop checks and seven tests passed.
- [ ] Stage 2: Authentication, unique usernames, persistent profiles, real uploads, database storage and administrator moderation — schema/security plan approved; blocked until the existing external Supabase project is connected in Settings → General → External Supabase. Then verify RLS and explain secure first-administrator setup. Do not implement voting, leaderboards or sharing.
- [ ] Stage 3: Persistent voting and leaderboards — awaits Stage 2 and approval.
- [x] Discover voting: saved Love/Pass decisions, swipe/buttons, unvoted queue and database safeguards; unit tests and rollback-only database security checks passed. Leaderboards excluded.
- [ ] Discover signed-in refresh/swipe verification — blocked by external unmanaged Supabase session; requires a signed-in user to test in the preview.
- [ ] Stage 4: Public profiles, sharing and final testing — awaits preceding stages and approval.