# OnlyBins 💕

### Finally, somewhere to send unsolicited bin pics.

**Tinder for bins. Because every bin deserves a little love.**

OnlyBins is a playful global community celebrating the weird, wonderful and surprisingly photogenic world of bins, recycling containers and waste infrastructure.

**Spot. Snap. Share. Swipe.**

🌍 **[Visit OnlyBins](https://onlybins.app)**

---

## What is OnlyBins?

OnlyBins was created by Adam Herriott, a Chartered Resource & Waste Manager, as an independent personal project combining a passion for waste and recycling with a slightly questionable sense of humour.

It is free to use, contains no advertising and is not affiliated with Adam's employer.

It's not a dating app. It's not a recycling directory. It's a dating-inspired social platform for people who appreciate a good bin.

## Features

| Feature | Description |
| --- | --- |
| 💕 Discover | Swipe or vote Love or Pass on bins from around the world. |
| 🌍 World Bin Map | Explore an interactive globe and detailed local maps showing approximate bin locations. |
| 💘 Speed Dating | Choose between two competing bins in five seconds, with up to 20 match-ups and three second chances per day. Untimed play is available. |
| 📸 Upload | Submit photographs, descriptions, categories and locations of your favourite bins. |
| 🏆 Binboard | Discover the most popular bins across weekly, monthly, yearly and all-time leaderboards. |
| ⭐ Binfluencers | Bin Lover rewards uploads, Discover and Speed Dating engagement and popularity; Love Shared counts votes cast in both modes. Most Loved and Most Bins retain their original scoring. |
| 🥇 Achievements | Unlock badges and milestones as you explore, vote and contribute. |
| 📍 Bin Profiles | View individual bin photographs, descriptions, scores, honours and location maps. |
| 👑 Bin of the Week | Celebrate the standout bins from the OnlyBins community. |
| 🔔 Notifications | Receive optional push notifications about achievements, activity and community updates. |
| Haptic feedback | Optional, subtle vibration for confirmed votes, uploads and achievement unlocks on supported devices; switch off in My OnlyBins → Notifications. |
| 👤 My OnlyBins | Manage your account, profile picture, submissions, achievements and notification preferences. |
| 📱 Installable App | Install OnlyBins on compatible mobile and desktop devices as a Progressive Web App. |
| 💌 Sharing | Share bin profiles, downloadable bin cards, achievements and personalised passport cards. |
| 💗 Loved Bins | Private collection of bins you have loved in Discover. |
| 💘 My Bin Type | Unlock your bin personality after 20 Discover votes. |
| 🛂 Bin Passport | Earn country stamps from approved uploads, explore your own globe and collect geographical achievements. |
| 🎉 Easter eggs | Discover hidden surprises and seasonal messages. |
| 📰 Press & media | Learn about OnlyBins and contact hello@onlybins.app for media enquiries. |

Live leaderboards remember the last viewed order on the same device, separately for each account, board, period and sort. Current rows slide into their new positions on a subsequent visit or refresh; new calendar periods start fresh. The public ranking order is stored locally, not sent to the server. Admin rankings remember order only for the tab session. Reduced-motion preferences disable the animation, and past winners remain static. Score counters similarly show changes from last-viewed values, without sending local history to the server. Approved bin profiles show all-time Discover Loves, Passes and Speed Dating wins; only aggregate counts are returned.

Speed Dating starts only when the member presses **Start speed dating**. Both card backgrounds drain in five seconds after the photos load; backgrounding the app pauses the countdown. On expiry, a member can save the pairing with one of three daily second chances or miss the date. With no chances left, the date is automatically ghosted. Missed pairings use one daily slot without affecting votes, bin exposure or rankings. The new timing badges use foreground decision time; untimed votes still score normally. The existing haptics switch and reduced-motion preferences apply.

The three timed-dating database scripts in `database/engagement/021_timed_speed_dating.sql`, `022_timed_dating_admin.sql` and `023_five_second_dates.sql` must be applied in order before releasing the new frontend. They are backward-compatible with the live, untimed client. Refresh the test preview after the five-second change. The client measures foreground timing for this non-competitive game; the server enforces tokens, second chances, the daily cap and eligibility.

## Community and moderation

OnlyBins is designed to be a fun, welcoming community.

- Users must be aged 18 or over.
- Email verification is required before voting or uploading.
- Submitted bins are moderated before appearing publicly.
- Public bin locations are approximate to protect privacy.
- Users can manage their own submissions and notification preferences.
- Administrators have access to moderation, community statistics and notification management.

OnlyBins is intended for entertainment and community engagement, not as a source of local recycling or waste disposal instructions.

## Brand identity

The [OnlyBins Brand Book v2.1 (December 2026)](https://drive.google.com/file/d/1x-ljLmqXjuMJOh_3lyOa-HpIDYcxHyJV/view?usp=drivesdk) defines brand language, logo variants, colours and type. The original outlined logo masters are stored in `public/brand/`; shared taglines and card colours live in `src/lib/brand.ts`. Keep Fredoka for display and DM Sans for interface text. See `docs/brand-alignment.md` for implementation and preview acceptance checks.

## Technology

OnlyBins is built using a modern web application architecture.

| Area | Technology |
| --- | --- |
| Language | TypeScript |
| Frontend | React 19 |
| Application framework | TanStack Start |
| Routing | TanStack Router |
| Data fetching | TanStack Query |
| Build tooling | Vite |
| Styling | Tailwind CSS 4 |
| UI components | Radix UI |
| Icons | Lucide |
| Hosting | Cloudflare Workers |
| Image storage | Cloudflare R2 |
| Database | Supabase / PostgreSQL |
| Authentication | Supabase Auth |
| Maps | OpenLayers, OpenStreetMap, D3 Geo and Natural Earth |
| Location data | GeoNames and EXIF metadata |
| Notifications | Web Push, VAPID and service workers |
| Charts | Recharts |
| Testing | Vitest |
| Code quality | ESLint and Prettier |
| Version control | GitHub |

## Application architecture

OnlyBins uses a server-backed architecture rather than a purely static website.

Cloudflare provides application hosting, image storage and delivery. Supabase provides authentication, relational data, database functions and access controls.

The application includes:

- Server-side rendering and route metadata.
- Approval-checked public image delivery.
- Image compression and thumbnail generation.
- Database-backed voting and leaderboards.
- Row-level security and authenticated server functions.
- Installable PWA functionality.
- Web push notification delivery.
- Separate production and testing environments.

## Repository structure

```text
src/
  routes/                 Application pages and API routes
  components/             Shared interface components
  hooks/                  React hooks
  integrations/supabase/  Supabase clients and database types
  lib/                    Application and server-side logic
  test/                   Tests and test support
  styles.css              Global styles and brand theme

supabase/
  migrations/             Database schema and policy history
  functions/              Supabase Edge Functions

public/                   Static assets and service workers
scripts/                  Build and supporting scripts
AGENTS.md                 Development policy
CONTRIBUTING.md           Release gates and contribution checklist
roadmap.md                Development notes
```

Generated files, including the TanStack route tree, should not be edited manually.

## Local development

Local development requires Node.js and a compatible package manager.

The repository includes a Bun lockfile.

```sh
git clone https://github.com/adamrherriott/onlybins.git
cd onlybins
bun install
bun run dev
```

Open the local development URL provided by Vite.

A fully functioning local environment also requires appropriately configured Supabase and Cloudflare resources.

Cloning the repository does not automatically create a working backend.

Use the isolated testing environment when developing features that interact with authentication, uploads, voting, notifications or other persistent data.

## Development commands

```sh
bun run dev
bun run build
bun run preview
bun run typecheck
bun run lint
bun run test
bun run test:watch
bun run format
```

Equivalent npm scripts are available in package.json. To automatically fix source formatting, run `bun run lint --fix`. The Code quality GitHub Actions workflow checks lint and formatting on pull requests and pushes to main without deploying the app.

## Development workflow

Follow [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) for permanent development guardrails, CI and release evidence. See [PREVIEW-SETUP.md](PREVIEW-SETUP.md) for isolated preview procedures.

Changes should normally follow this process:

1. Start from the latest main branch.
2. Create a separate feature or fix branch.
3. Implement the changes.
4. Run relevant tests and code quality checks.
5. Commit and push the branch.
6. Open a pull request.
7. Review the Cloudflare preview deployment.
8. Test functionality on desktop and mobile.
9. Merge into main once approved.
10. Verify the production deployment.

Do not force-push or rewrite shared Git history.

Database migrations, Edge Functions and infrastructure changes may require separate deployment steps.

## Environments

### Production

https://onlybins.app

The production environment serves real users and their content.

### Testing

An isolated testing environment is used for feature development and verification.

Test deployments should use separate database resources, image storage, notification credentials and appropriate access controls.

Never assume that a preview is isolated without checking its configuration.

Do not use production user data or send broadcast notifications as part of routine feature testing.

## Maps and location privacy

OnlyBins includes an interactive world globe, detailed local maps and individual bin profile maps.

Location information can be supplied manually or obtained from supported device location and photograph metadata.

Public locations are deliberately approximate.

Mapping resources include:

- [OpenStreetMap](https://www.openstreetmap.org/copyright)
- [OpenLayers](https://openlayers.org/)
- [GeoNames](https://www.geonames.org/)
- [Natural Earth](https://www.naturalearthdata.com/)
- [cities.json](https://github.com/lutangar/cities.json)

Relevant attribution and third-party licensing requirements must be retained.

## Security and privacy

- Keep secrets, service-role keys and private credentials out of source code.
- Store sensitive configuration in the appropriate environment secret management systems.
- Maintain row-level security and server-side authorisation.
- Never bypass moderation or approval checks for public content.
- Preserve approximate public location protections.
- Verify administrative permissions on the server.
- Test notification changes using subscribed test devices before broadcasting.
- Keep production and testing environments separate.

Only approved bins should appear in public profiles, maps, leaderboards and sharing previews.

## Deployment

OnlyBins is hosted on Cloudflare and deployed from GitHub.

Feature branches and pull requests are used to preview changes before production deployment.

The main branch is the production deployment source.

Backend changes may also require separate Supabase migrations, Edge Function deployments or Cloudflare configuration changes.

A successful application build does not guarantee that all backend integrations are working. Relevant end-to-end checks should be completed before and after deployment.

## Roadmap

OnlyBins is under active development.

Potential future improvements include:

- Additional achievements and community challenges.
- Expanded personalised notifications.
- New ways to discover and compare bins.
- Further performance and accessibility improvements.
- Dedicated Android and iOS applications.
- Continued improvements to maps, analytics and administration.
- Admin page content editor for About, Press and FAQs, with preview before publishing.

Future features are subject to change.

## Support and contact

Have a question, spotted a bug or want to talk rubbish?

- General enquiries: hello@onlybins.app
- Technical support: support@onlybins.app
- Website: https://onlybins.app

OnlyBins is free to use. Voluntary support helps keep this independent project running.

## Licence

OnlyBins is an independent personal project.

No open-source reuse licence is granted unless explicitly provided in a separate licence file.

Third-party software and mapping resources remain subject to their respective licences.

---

**OnlyBins — there's plenty more bins in the sea.** 💕
