# OnlyBins — Testing and Preview Deployments

This document describes the current OnlyBins development, testing and preview deployment workflow.

Its purpose is to allow new features and fixes to be developed safely without affecting production users, photographs, votes, accounts or notifications.

## 1. Environment overview

| Component | Production | Testing |
| --- | --- | --- |
| Website | onlybins.app | Cloudflare branch preview |
| Git branch | main | Feature or fix branch |
| Cloudflare Worker | Production deployment | Preview deployment |
| Supabase project | onlybins | onlybins-media-test |
| R2 bucket | onlybins-media-production | onlybins-media-preview |
| User accounts | Real users | Dedicated test accounts |
| Bin photographs | Real submissions | Test submissions |
| Push notifications | Production delivery | Administrator self-testing |

Production and testing must remain isolated.

Never use production credentials or resources to make a preview feature work.

## 2. Creating a preview

### Using GitHub

1. Open the OnlyBins repository.
2. Ensure the main branch is up to date.
3. Create a descriptive feature or fix branch.
4. Make the required changes.
5. Commit and push the branch.
6. Open a pull request against main.
7. Wait for Cloudflare to build and deploy the preview.
8. Open the preview URL provided by Cloudflare.
9. Test the requested functionality.

Repository:

https://github.com/adamrherriott/onlybins

Application changes must not be merged until the preview has been reviewed and approved.

### Using the browser-based editor

The repository can also be edited using GitHub's browser-based VS Code editor:

https://github.dev/adamrherriott/onlybins

Always confirm the active branch before editing.

Save changes, commit them through Source Control and push the feature branch before opening a pull request.

## 3. Environment configuration

The Cloudflare configuration is maintained in wrangler.jsonc.

It defines separate production and preview settings, including:

- Supabase connection settings.
- Supabase publishable keys.
- R2 bucket bindings.
- Public VAPID keys.
- Image delivery configuration.

Sensitive credentials must remain in the appropriate secret management systems.

Do not commit private credentials to the repository.

The Vite configuration also distinguishes production from isolated testing builds.

Non-main Cloudflare CI branches use the isolated Supabase client.

The ONLYBINS_ISOLATED_TEST environment variable can explicitly enable isolated test mode.

The build configuration prevents isolated test mode from being forced onto the production main branch.

Before testing any persistent functionality, verify that the preview is connected to the correct test database and R2 bucket.

A preview URL alone is not proof of environment isolation.

## 4. Local development

Install the repository dependencies:

```sh
bun install
```

To explicitly enable isolated test mode for local development:

```sh
ONLYBINS_ISOLATED_TEST=1 bun run dev
```

Open the local URL provided by Vite.

Local development may require additional environment configuration and access to supporting Cloudflare and Supabase resources.

Do not fall back to production credentials if a local integration is unavailable.

## 5. Automated checks

Run the relevant checks before opening or merging a pull request:

```sh
bun run typecheck
bun run lint
bun run test
bun run build
```

Targeted tests may also be appropriate for individual features.

A successful build does not guarantee that database, storage, authentication or notification integrations are working.

Browser-based testing remains necessary.

Report pre-existing warnings and failures separately from newly introduced issues.

## 6. Test accounts

Use dedicated accounts in the isolated Supabase project.

Test both ordinary users and administrators where appropriate.

Depending on the feature, verify:

- Signed-out behaviour.
- Unverified account behaviour.
- Verified account behaviour.
- Ordinary user permissions.
- Administrator permissions.

Administrator access must be granted only in the intended environment.

Do not modify production account permissions to facilitate testing.

## 7. Database changes

Database schema changes should be recorded in version-controlled Supabase migrations.

Before applying a migration:

1. Confirm the target Supabase project.
2. Review the SQL and its potential effects.
3. Apply the migration to the isolated test project.
4. Verify existing and new functionality.
5. Check row-level security and permissions.
6. Document any required production deployment steps.
7. Obtain approval before applying it to production.

Avoid destructive or irreversible changes.

Where possible, use backward-compatible migrations.

Merging a GitHub pull request does not automatically guarantee that required Supabase migrations have been applied.

## 8. Image storage and moderation

Preview deployments use the separate onlybins-media-preview R2 bucket.

When testing image-related changes, verify:

- Photograph selection and camera uploads.
- Image compression and resizing.
- Crop and zoom functionality.
- Upload permissions.
- Pending moderation status.
- Approval and rejection.
- Public photograph delivery.
- Thumbnail generation.
- Image deletion and cleanup.
- Social sharing previews.

Only approved bins should be publicly accessible.

Test public access while signed out as well as signed in.

Never upload test photographs to production storage.

## 9. Maps and location testing

When changing map or location functionality, test:

- World globe rendering.
- Local map rendering.
- Manual zooming and navigation.
- Map pin selection.
- Individual bin profile maps.
- Device location permissions.
- Supported photograph EXIF location extraction.
- Manual location selection.
- Approximate public location accuracy.
- User and administrator editing permissions.

Some devices and file selection methods remove photograph location metadata.

Missing EXIF location information should not prevent a user from manually choosing a location.

Preserve public location privacy and mapping attribution.

## 10. Push notification testing

Preview notifications use a dedicated Supabase Edge Function:

supabase/functions/preview-test-push/index.ts

This function is designed for explicit administrator self-testing in the isolated environment.

It does not support broadcast or scheduler delivery modes.

It checks:

- The intended isolated Supabase project.
- The HTTP request method.
- The authenticated user.
- Email verification.
- Administrator permissions.
- Notification title and message length.
- Allowed notification destinations.
- The administrator's own device subscriptions.

Preview VAPID credentials are separate from production credentials.

Do not use production notification credentials or subscriptions for preview testing.

### Testing on a device

1. Open the Cloudflare preview on the intended test device.
2. Sign in using a verified test administrator account.
3. Open My OnlyBins.
4. Enable push notifications.
5. Open Admin.
6. Find Send a push notification.
7. Select the notification destination.
8. Select My subscribed devices.
9. Review and confirm the notification.
10. Check that the notification arrives.
11. Tap it and verify that the intended page opens.

On compatible iPhones and iPads, web push may require the app to be installed on the Home Screen.

The preview subscription must belong to the preview origin being tested.

Leave at least one minute between test sends to respect existing sending restrictions.

### Notification destinations

Current standard notification destinations include:

- Discover
- Map
- Speed Dating
- Upload
- Binboard
- Binfluencers
- My OnlyBins
- My Achievements

Other supported notification types may link directly to individual bin profiles.

When adding or changing a destination, inspect:

- src/components/push-send.tsx
- src/lib/push.functions.ts
- supabase/functions/preview-test-push/index.ts
- public/push-sw.js

Check the relevant database validation and routing behaviour.

Preview and production notification delivery are not identical.

## 11. Deploying preview Edge Functions

Changes to a Supabase Edge Function may require a separate deployment.

The preview-test-push function imports shared delivery logic from:

src/lib/push-delivery.ts

It also uses its associated deno.json configuration.

When deploying the function, preserve the repository-relative file structure and include all required dependencies.

Editing index.ts directly in the Supabase dashboard may fail if the dashboard cannot resolve the shared relative import.

If this occurs, deploy the complete function bundle using the Supabase CLI or an authorised Supabase integration that supports multi-file deployments.

Do not remove required imports or weaken authentication checks to resolve a bundling error.

After deployment:

1. Confirm the function is active.
2. Confirm the intended version has been deployed.
3. Verify that the authentication configuration is unchanged unless deliberately amended.
4. Test using an authorised administrator's subscribed preview device.

The preview-test-push function is not required in production.

## 12. Progressive Web App testing

Where relevant, test both ordinary browser usage and the installed Progressive Web App.

Check:

- Installation.
- Application icons.
- Navigation.
- Authentication persistence.
- Service worker behaviour.
- Notification delivery.
- Notification destination links.
- Application updates.
- Recovery from stale cached assets.

An installed app may behave differently from an ordinary browser tab.

Test mobile and desktop layouts where possible.

## 13. Feature verification checklist

Select the checks relevant to the proposed change.

- [ ] Correct isolated database.
- [ ] Correct isolated image storage.
- [ ] Cloudflare preview build successful.
- [ ] Desktop layout.
- [ ] Mobile layout.
- [ ] Signed-out behaviour.
- [ ] Authentication and verification.
- [ ] Discover voting.
- [ ] Speed Dating.
- [ ] Binboard rankings.
- [ ] Binfluencer rankings.
- [ ] Achievements and badges.
- [ ] Upload and moderation.
- [ ] World map and location selection.
- [ ] Bin profile maps.
- [ ] Sharing and social previews.
- [ ] Push notification delivery.
- [ ] Notification destination links.
- [ ] Installed PWA behaviour.
- [ ] Administrator permissions.
- [ ] No unintended production changes.
- [ ] No unexpected additional costs.

Not every change requires every check.

## 14. Production deployment

Once the preview has been tested and approved:

1. Confirm the pull request has passed its required checks.
2. Identify any separate database or infrastructure changes.
3. Confirm the appropriate deployment order.
4. Obtain explicit approval to release the change.
5. Merge the pull request into main.
6. Wait for Cloudflare to complete the production deployment.
7. Open https://onlybins.app.
8. Verify the updated functionality.
9. Check for unexpected errors or regressions.

For notification changes, send a test to the administrator's own subscribed production devices before sending a wider broadcast.

Never assume successful preview testing guarantees successful production operation.

## 15. Troubleshooting

| Problem | First checks |
| --- | --- |
| Preview build fails | Cloudflare build logs, dependencies and TypeScript errors |
| Preview shows production data | Stop testing and inspect environment configuration |
| Login fails | Test project, account verification and Auth redirect settings |
| Images fail to load | R2 binding, image permissions and approval checks |
| Map location unavailable | Device permissions, EXIF availability and manual location selection |
| Push notification does not arrive | Subscription origin, permissions, VAPID configuration and Edge Function status |
| Notification opens wrong page | Destination validation, route configuration and service worker |
| Edge Function fails to bundle | Shared imports, file structure and deno.json |
| Changes do not appear | Active branch, deployment status and cached application assets |
| Installed app behaves differently | Service worker, application update and cache behaviour |

Investigate the underlying cause before changing security settings or infrastructure.

## 16. Rollback and recovery

If a production deployment introduces a significant regression:

- Stop further deployments.
- Identify the affected functionality.
- Review the relevant logs.
- Consider reverting the application commit or restoring a known working deployment.
- Assess database compatibility before rolling back application code.
- Obtain approval before destructive recovery actions.

Do not assume that reverting GitHub code reverses database migrations, Edge Function deployments or infrastructure changes.

## 17. Security and cost controls

OnlyBins is an independent, low-cost personal project.

Use existing infrastructure wherever practical.

Do not introduce paid services, increase subscription tiers or enable unnecessary scheduled jobs without approval.

Do not expose credentials, private user data or production content during testing.

Keep test and production resources separate.

Refer to AGENTS.md for wider development, security and operational requirements.

---

The objective is simple: test safely, deploy confidently and keep the bins rolling.

## Admin push reliability

Apply `20261219220000_admin_push_reliability.sql` to the isolated test database first.
The migration is backwards-compatible with the old worker. It extends admin-only
campaign history to 30 days; regular campaigns remain at seven days.
Admin alerts use a 24-hour TTL, high urgency, and up to three retries for explicit
transient failures. Ambiguous transport outcomes are not resent automatically.
The receipt endpoint accepts a per-device random capability; it records browser
receipt and successful resolution of showNotification, not whether a person saw
the notification. Old records have no receipt telemetry.

Run `database/engagement/tests/admin_push_reliability.sql` against the isolated
database (it rolls back synthetic data). Unit tests mock all provider requests.
The preview manual self-test uses a separate Edge Function and does not exercise
the production scheduler. It sends only to the signed-in verified admin's own
subscriptions and records the same receipt and display telemetry. The receipt
route relays only a random per-device capability to that isolated function; it
does not need a service-role secret on the preview Worker. Deploy the updated
preview-test-push function from the same revision to OnlyBins Testing only,
including the shared delivery dependency. Confirm that an isolated device's
self-test appears as received and displayed in Admin alert history, and that
notification tap-through works. Explicit transient failures in self-tests are
recorded as failed rather than scheduled for a retry (preview has no scheduler).
Do not run the production scheduler or use production credentials from the preview.

Production rollout: apply the migration before deploying the approved worker.
Rolling back the worker leaves the additive database fields intact; do not drop
them or delete audit history as part of an application rollback.
