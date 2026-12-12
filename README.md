# OnlyBins

**A place for bins with personality.** Upload the bins you spot, give other people's finds some Love (or Pass), and see which ones climb the Binboard.

[Try the live app](https://onlybins.lovable.app/) · [Open the Lovable project](https://lovable.dev/projects/c0eeaf52-0078-4950-9c57-ecdd2edcee2a)

OnlyBins is a responsive web app currently being developed and tested. It is a playful photo community, not a source of local recycling instructions. This repository contains the app and its Supabase schema history.

## What works today

| Area | Behaviour |
| --- | --- |
| Discover | Browse approved bins and vote **Love** or **Pass** using buttons or a swipe. Signed-in votes persist, and previously voted bins leave the unvoted queue. |
| World map | Spin or zoom the globe, search mapped places, open a cluster and follow a bin to its profile. Pins show approximate public locations. |
| Upload | Signed-in users submit a photo and details. Submissions enter moderation before appearing publicly. |
| My OnlyBins | See your submissions and their moderation status. |
| Binboard | Rank approved bins by Love votes for this week, month, year or all time (UTC periods). |
| Bin details and sharing | Open an approved bin's public page, copy/share its link, or download a square PNG card. Public social previews use a smaller photo rendition. |
| Accounts | Register, sign in, reset a password and choose a unique username. Administrators have a moderation view. |

Only approved bins appear in public details, leaderboards, sharing previews and the public photo endpoint. Pending or rejected uploads are visible only in the appropriate owner/admin flows. This is an active beta: check [roadmap.md](roadmap.md) for implementation notes and verification still outstanding.

## Tech stack

- **Frontend and server:** TypeScript, React 19, TanStack Start/Router and Vite.
- **UI:** Tailwind CSS 4, Radix UI primitives and Lucide icons.
- **Data, identity and photos:** an external Supabase project (Postgres, Auth and Storage), with row-level security and database functions for voting and aggregates.
- **Development:** Lovable, synchronised with this GitHub repository.
- **Tests and checks:** Vitest, ESLint and Prettier.

This is a TanStack Start app with server routes and functions. A static host alone is not sufficient for the public photo and server-backed features.

## Run locally

You will need Node.js and npm (or Bun), access to the connected Supabase project, and its publishable key. The repo includes a `bun.lock`; the commands below use Bun to follow that lockfile.

```sh
git clone https://github.com/adamrherriott/onlybins.git
cd onlybins
bun install
bun run dev
```

Open the local URL printed by Vite. If you prefer npm, use `npm install` and `npm run dev`; take care not to commit an unintended second lockfile.

The generated browser Supabase client in `src/integrations/supabase/client.ts` points to the connected project. The server-side public bin/photo handlers additionally read these runtime variables:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Set them in your local environment and deployment's server environment. A publishable key is designed for client use; **never put a service-role key, database password or other secret in browser code or a committed environment file**. The repository already contains a tracked `.env`; review it before adding or changing values, and keep any new secrets out of git. Use the same Supabase project configured in the generated client, or the browser and server will read different data. Cloning this repo does not create a Supabase backend: the connected project's schema, policies, Auth settings and storage must also be present.

### Useful commands

```sh
bun run dev          # development server
bun run build        # production build
bun run preview      # preview the built app
bun run lint         # ESLint
bun run test         # Vitest once
bun run test:watch   # Vitest in watch mode
bun run format       # format files with Prettier
```

The equivalent `npm run <script>` commands are declared in `package.json`.

## How the app is organised

```text
src/
  routes/                 TanStack file-based pages and API routes
    _authenticated/       Upload, My OnlyBins and moderation pages
    api/public/           Approval-checked photo endpoint
  components/             Shared interface components
  hooks/                  React hooks
  integrations/supabase/  Generated client and database types
  lib/                    Data access, voting, Binboard and sharing logic
  test/                   Test support and tests
  styles.css              Global styles and theme tokens
supabase/
  migrations/             Schema and policy history managed through Lovable
public/                   Static assets
roadmap.md                Development notes and verification status
AGENTS.md                 Repository-specific development guidance
```

Key public routes are `/` (Discover), `/map`, `/binboard` and `/bin/$id`. Account flows include `/auth` and `/reset-password`; upload, personal bins and moderation live under the route group in `src/routes/_authenticated/`. The generated `src/routeTree.gen.ts` is maintained by the router and should not be edited manually.

## World map

The dev and build scripts run `scripts/prepare-map.mjs` to split the [GeoNames](https://www.geonames.org/) data in [cities.json](https://github.com/lutangar/cities.json) by country and round coordinates to two decimals ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The map loads only the needed country files. The globe uses self-hosted [Natural Earth](https://www.naturalearthdata.com/) boundaries via world-atlas. There is no map API key, photo location extraction or device location request.

The map uses an anonymous, approval-filtered read. It matches submitted town and country names in the browser and keeps uncertain matches off the globe. Public landmark and spelling exceptions live in `src/lib/map-places.ts`. New approvals and future corrections to the same fields appear on the next map load. No coordinates are written back to the database.

An empty isolated test build shows labelled sample pins. The production map has no sample fallback. Test with an approved test bin for the full profile and return journey.

## Data and access model

- A signed-in account owns its uploads and profile; a username must be unique.
- New bins require approval before being returned by public queries or photos. Admin moderation is a privileged flow.
- Love/Pass decisions are saved through authenticated server functions. Database checks and uniqueness constraints provide the final protection against duplicate or ineligible votes.
- The Binboard reads public aggregates, rather than exposing individual votes. Its period is reflected in the URL.
- Public bin pages use server rendering for share metadata. The photo route checks approval again on every request; share images are generated as bounded JPEG renditions, while the downloadable card is assembled in the browser from the approved original.

Do not use a service-role key in frontend code or loosen row-level security to make a local preview work. Test pending and rejected content while signed out as well as signed in when changing public queries, storage or previews.

## Working on the project

You can make UI and application changes in [Lovable](https://lovable.dev/projects/c0eeaf52-0078-4950-9c57-ecdd2edcee2a) or in a local checkout. Changes to the connected branch sync between GitHub and Lovable. Keep published history intact: do not force-push or rewrite commits already shared with Lovable. Read [AGENTS.md](AGENTS.md) before contributing; it identifies generated files and the database changes that must be made through Lovable rather than by hand.

For a change, run the relevant tests and lint checks, then check the actual flow in a browser. In particular, exercise touch swipes, authentication, moderation, signed-out access and social previews when touching those areas. Some end-to-end checks require the connected Supabase project and real user sessions; passing local unit tests alone does not verify those integrations.

## Deployment

The current app is published through Lovable at [onlybins.lovable.app](https://onlybins.lovable.app/). A different host needs to support TanStack Start's server runtime, provide the server environment variables above, and connect to the correct Supabase project. Configure the new origin and password-reset redirect URLs in Supabase Auth as part of that move. Test registration, upload, moderation, voting, public photo delivery and share previews after deployment.

## Status and licence

OnlyBins is under active development. There is no licence file in this repository; please do not assume an open-source reuse licence has been granted.
