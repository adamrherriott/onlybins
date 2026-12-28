# OnlyBins — Development and Agent Instructions

## 1. Project overview

OnlyBins is an independent, dating-inspired social platform for sharing, discovering and voting on photographs of bins and waste infrastructure.

- Owner and creator: Adam Herriott.
- Production website: https://onlybins.app
- Repository: adamrherriott/onlybins
- Hosting: Cloudflare Workers.
- Image storage: Cloudflare R2.
- Database and authentication: Supabase.
- Frontend: React, TypeScript and TanStack Start.
- Styling: Tailwind CSS.

OnlyBins is a personal project, independent of the owner's employer.

The application is free to use, contains no advertising and is intended to remain inexpensive to operate.

Read README.md for an overview of the application. Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the release gates and evidence required for every change; use [PREVIEW-SETUP.md](PREVIEW-SETUP.md) for environment-specific procedures.

## 2. General working principles

- Inspect the current implementation before making changes.
- Do not assume that historical documentation reflects the current architecture.
- Prefer simple, maintainable solutions over unnecessary complexity.
- Reuse existing components, utilities and design patterns.
- Avoid unrelated changes and unnecessary refactoring.
- Preserve existing functionality unless explicitly instructed otherwise. Prioritise working, usable, secure functionality over SEO; improve search visibility without sacrificing the experience or exposing private data.
- Do not introduce paid services or subscriptions without approval.
- Explain important technical decisions in accessible language.
- Report blockers, limitations and assumptions honestly.
- Never claim that something has been tested unless it has actually been tested.

The owner is not a professional software developer. Provide clear, practical instructions when manual intervention is required.

Use UK English for documentation, communications and user-facing copy.

## 3. Git and development workflow

For application changes:

1. Inspect the latest main branch.
2. Create a descriptive feature or fix branch.
3. Implement the requested changes.
4. Run relevant automated checks.
5. Push the feature branch.
6. Open a pull request.
7. Deploy and verify a Cloudflare preview.
8. Provide the preview URL and a summary of changes.
9. Obtain approval before merging or deploying to production.
10. Verify the production deployment after release.

Do not merge application changes into main without the owner's explicit approval for the reviewed revision. Merging main automatically publishes the application; approval to write code, create a branch, or review a preview is not approval to merge, change production configuration, apply migrations, publish Edge Functions, activate IndexNow or send notifications. Keep pull requests in draft until release evidence is ready.

Do not force-push, rewrite shared Git history or overwrite unrelated changes.

Documentation-only changes may be committed directly to main with the owner's approval.

Use descriptive commit messages and pull request titles.

## 4. Production and testing environments

Production and testing must remain isolated.

Before making changes, confirm which environment is being used.

Testing must not:

- Write to the production database.
- Modify production user accounts.
- Use production image storage for test uploads.
- Delete or alter real user content.
- Send notifications to production subscribers.
- Expose production credentials.
- Run unapproved database migrations against production.

Do not assume that a Cloudflare preview automatically uses isolated resources. Verify its configuration.

Use dedicated test accounts and test data.

Production changes require explicit approval.

## 5. Costs and resource management

OnlyBins should remain free or as inexpensive as reasonably possible to operate.

Prefer existing infrastructure and free-tier services.

Before introducing new functionality, consider:

- Cloudflare Worker requests and execution limits.
- R2 storage and operation costs.
- Supabase database usage and egress.
- Image sizes and bandwidth.
- Third-party API limits.
- Background job frequency.
- Additional dependencies and build overhead.

Avoid unnecessary polling, duplicate requests, excessive image downloads and expensive database queries.

Do not upgrade a subscription, purchase a service or enable billable functionality without explicit approval.

Do not compromise security or reliability simply to reduce costs.

## 6. Branding and user experience

OnlyBins has an established visual identity.

Preserve the existing:

- Brand colours and theme tokens.
- Logo and iconography.
- Typography.
- Navigation patterns.
- Button styles.
- Dating-inspired personality.
- Responsive layouts.

Use existing theme variables rather than introducing arbitrary colours.

Use the shared [switch component](src/components/ui/switch.tsx) for binary on/off settings, including admin controls. Its pill-shaped track is 48 × 26 CSS pixels, inside a separate 48 × 44 CSS pixel button target, with a white thumb, brand pink on and neutral grey off. Keep it right-aligned, with an accessible name, keyboard focus, disabled states and reduced-motion support. Do not override its dimensions or style switches as ordinary buttons. Use checkboxes for consent/acknowledgement and form selections, tabs for navigation, and explicit buttons for actions such as connecting a device or sending notifications. See [UI component standards](docs/ui-components.md).

The tone should be playful, cheeky and welcoming, with appropriate bin-related and dating-related humour.

Examples of established terminology:

- Love or Pass
- Discover
- Binboard
- Binfluencers
- Speed Dating
- My OnlyBins
- Bin of the Week
- Admin

Avoid generic corporate language where a more natural OnlyBins expression would work.

Maintain clarity for security, privacy, accessibility and account-related messages.

## 7. Responsive design and accessibility

OnlyBins must work across:

- Android phones.
- iPhones.
- Tablets.
- Desktop browsers.
- Chromebooks.
- Installed Progressive Web Apps.

Design mobile first, then adapt to desktop. Test narrow widths (including 320px), enlarged text, touch, keyboard and reduced motion; keep essential actions visible without avoidable scrolling, especially Discover and Speed Dating. Check navigation return restores order, position and focus where relevant. Installed Android/iOS PWA behaviour must be tested on a real supported device for changes affecting it.

Consider touch interaction, scrolling, safe areas, image proportions, keyboard navigation and accessible labels.

Avoid horizontal overflow, overlapping elements and unnecessary layout shifts.

Preserve existing swipe interactions and ensure that important actions remain accessible without gestures.

Do not rely on colour alone to communicate important information.

## 8. Database and authentication

Supabase provides PostgreSQL, authentication, database functions and access controls.

- Maintain row-level security.
- Validate permissions on the server.
- Preserve database constraints.
- Use parameterised queries.
- Do not expose service-role credentials to the browser.
- Do not weaken security policies to make a feature work.
- Preserve existing user data and account relationships.
- Verify administrative permissions for privileged operations.

Email verification is required before users can vote or upload bins.

Database changes should be recorded as version-controlled migrations where appropriate.

Test migrations in the isolated environment before applying them to production.

Prefer backward-compatible migrations and document rollback options. Reconcile affected record counts and preserve votes, scores, achievements, preferences, moderation state, ownership and historical results. Never restore a preview snapshot into production. Treat R2 writes and database transactions as separate recovery concerns.

Do not run destructive database operations without explicit approval.

Do not manually edit generated files unless the established generation workflow specifically requires it.

## 9. Images and moderation

Cloudflare R2 is used for bin image storage.

Preserve existing image compression, resizing and delivery mechanisms. Confirm the actual preview/production Supabase projects, corresponding private R2 bindings and anonymous image delivery before changing image SEO. Preserve measured dimensions/orientation, bounded thumbnails, lazy loading, cache revalidation/ETags, fallback and cleanup across stores; do not expose withdrawn photos through cached or conditional responses. Follow `database/seo/RELEASE.md` for approved-photo maintenance; never use a blanket update to backfill dimensions.

Only approved bins should appear in public:

- Discover queues.
- Bin profiles.
- Maps.
- Leaderboards.
- Social previews.
- Sharing endpoints.

Pending and rejected content must remain restricted to appropriate owner and administrator flows.

Public image delivery must continue to enforce approval checks.

Preserve existing image cleanup and deletion processes.

Test changes affecting uploads, moderation and public image delivery while signed in and signed out.

Do not accidentally expose original photo metadata or private user information.

## 10. Maps and location privacy

OnlyBins supports an interactive globe, detailed local maps and individual bin location maps.

Maintain approximate public location protections.

Location information may be derived from:

- User-entered locations.
- Device location, with permission.
- Supported photograph EXIF metadata.
- Manual map pin placement.

Do not expose unnecessarily precise coordinates or private location information.

Preserve map attribution and third-party licensing requirements.

Users should only be able to amend their own bin locations. Administrators may amend locations through authorised administrative flows.

Avoid unnecessary map rendering and excessive tile requests.

Preserve manual map exploration unless a different behaviour is explicitly requested.

## 11. Voting, leaderboards and achievements

Preserve existing rules for:

- Discover Love and Pass voting.
- Speed Dating.
- Binboard rankings.
- Binfluencer rankings.
- Achievement progress.
- Bin of the Week.

Discover voting uses authenticated server functions and a security-invoker unvoted queue.

Database uniqueness and eligibility checks remain authoritative across retries, browser tabs and direct API calls.

Discover card motion should use compositor transforms and pointer axis-locking.

Advance the queue only after both the exit animation and vote save complete. Return the same card if saving fails.

Speed Dating has its own voting rules and daily limits. Do not accidentally combine its votes with ordinary Discover votes.

Binboard uses server-side aggregates rather than exposing individual votes.

Preserve UTC leaderboard periods unless explicitly instructed otherwise.

Achievements should be awarded consistently and should not be duplicated through retries or concurrent requests.

## 12. Notifications

OnlyBins supports optional web push notifications.

Preserve:

- User notification preferences.
- Device subscription management.
- VAPID configuration.
- Existing delivery safeguards.
- Rate limits.
- Administrative permissions.
- Valid notification destinations.
- Existing campaign and delivery tracking.

Do not send real notifications as part of automated testing.

Use isolated preview notifications and the administrator's own subscribed test devices.

Never send a broadcast notification without explicit approval.

Ensure notification links remain within authorised OnlyBins destinations.

When adding a notification destination, inspect frontend options, server-side validation, preview Edge Functions and service worker behaviour.

Do not assume preview and production delivery architectures are identical. Preserve admin registration/moderation alert dispatch, scheduler authentication, deduplication, leases/retries, rate limits, expiry and per-device receipt/display history. Retry explicit transient failures only as designed; do not blindly retry ambiguous transport outcomes. Provider acceptance, browser receipt and successful display are distinct; none proves a human saw it. Isolated self-tests do not verify the production scheduler.

## 13. Progressive Web App

Maintain installable PWA functionality.

When changing application navigation, authentication, caching or notifications, consider the installed app as well as ordinary browser usage.

Preserve:

- Web app manifest.
- Application icons.
- Service worker functionality.
- Installation flows.
- Notification handling.
- Existing cache and update protections.

Recover stale route-chunk failures using the existing session-guarded document reload mechanism.

Do not introduce uncontrolled reload loops or aggressive caching of private data.

## 14. Sharing and SEO

Preserve public bin profile URLs and existing sharing functionality.

Public bin details use anonymous, approval-filtered server-side reads.

Owner and administrator details must not leak into public metadata.

Maintain:

- Route-specific metadata.
- Canonical URLs.
- Open Graph previews.
- Search engine accessibility.
- Existing sitemap and robots configuration.
- Downloadable branded bin cards.
- Native sharing where supported.

Social photographs should remain bounded, proportion-preserving JPEG renditions.

Preserve approval checks on social photo requests.

Downloadable bin cards use browser canvas, existing theme tokens and fitted text.

Native link sharing should remain independent of image generation failures.

Use the current production domain, onlybins.app, in public-facing URLs.

Do not reintroduce obsolete Lovable URLs.

The five-phase SEO release is the regression baseline, not optional new work. Review `docs/search-and-ai-discovery.md`, `database/seo/RELEASE.md` and relevant existing tests before changing public routes, data, images, navigation or delivery. Preserve:

- Anonymous SSR public discovery, unique page titles/descriptions, canonical production URLs, escaped factual JSON-LD, Open Graph and Twitter cards, approved-only sitemap (including images and true modification dates), robots/llms.txt and noindex on private, missing, error and preview responses; actual 404/503 statuses where required. Never rely on noindex as access control.
- Eligible country, city and category collections, thin-collection noindex, bounded and stable pagination, SSR internal links from Discover, map and profiles, search/filter/sort, return navigation and accessibility. Review every new route for indexability, canonical, sitemap inclusion, sharing and internal links.
- R2 full and thumbnail delivery, approval-aware conditional caching, correct image attributes, lazy loading, recovery from failed photos, bounded requests, public/private cache separation and mobile performance.
- IndexNow durable outbox, revisions, leases, retries, batching and acknowledgement, independent push dispatch and scheduler safeguards. Preserve the current operator-controlled enable state; no automatic activation, key publication or bulk seeding. Preview must never submit to IndexNow. Do not infer indexing or rankings from submission receipts.
- Existing preview, offline, SQL rehearsal and monitoring checks. Keep `database/seo/RELEASE.md` and its rollback/monitoring procedures authoritative; do not remove coverage merely because a release has shipped.

## 15. Secrets and infrastructure

Never commit private credentials.

This includes:

- Supabase service-role keys.
- Database passwords.
- Cloudflare API tokens.
- R2 private credentials.
- VAPID private keys.
- Scheduler secrets.
- Email service credentials.
- Third-party API secrets.

Use the appropriate environment variable and secret management systems.

Do not print secret values in logs, documentation, screenshots or responses.

Preserve existing infrastructure configuration unless changes are necessary and approved.

Lovable-originated dependencies or generated files may remain in the repository. Do not remove them merely because of their name without checking whether the application still depends on them.

## 16. Testing and verification

Run relevant checks using the existing package scripts:

- bun run typecheck
- bun run lint
- bun run test
- bun run build

Use targeted tests where appropriate, then the full applicable release gate in CONTRIBUTING.md. Add regression tests for bugs, changed contracts and new behaviour. Do not skip, weaken, suppress or delete existing checks simply to obtain a green result. Keep automated tests credential-free and local/mocked by default; live integration checks must use a verified isolated preview at the reviewed revision.

A successful build does not prove that an integration works.

Depending on the change, manually verify:

- Desktop and mobile layouts.
- Signed-in and signed-out behaviour.
- Authentication and email verification.
- Voting and leaderboard updates.
- Upload and moderation.
- Map behaviour.
- Public image delivery.
- Notification delivery and destinations.
- Installed PWA behaviour.
- Administrative permissions.

Report pre-existing test failures separately from newly introduced failures.

Do not conceal warnings or failures.

## 17. Documentation

Keep relevant documentation up to date when features or infrastructure change.

Important files include:

- README.md
- AGENTS.md
- PREVIEW-SETUP.md
- roadmap.md

Do not document planned functionality as completed.

Remove or clearly identify obsolete deployment instructions.

Keep implementation notes consistent with the actual codebase.

Do not include private credentials or unnecessary infrastructure identifiers in documentation.

## 18. Completing a task

When reporting completed work, include:

- What changed.
- Why it changed.
- Files affected.
- Tests performed and their results.
- Preview URL, where applicable.
- Any required manual actions.
- Potential costs or resource implications.
- Known limitations or outstanding issues.
- Whether production has been changed.

Distinguish between implementation, deployment and successful verification.

If production approval is outstanding, stop at the preview stage (or earlier if no deployment was authorised). Record the known-good Worker version, corresponding Git revision, database/media compatibility, backup and recovery plan before production changes. Consult the relevant runbooks rather than assuming a Git revert restores database, R2, secrets, Edge Functions or scheduled jobs.

OnlyBins should remain fun, secure, affordable and easy to maintain.
