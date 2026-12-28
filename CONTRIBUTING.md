# Contributing to OnlyBins

[AGENTS.md](AGENTS.md) is the authoritative development policy for human and AI contributors. [PREVIEW-SETUP.md](PREVIEW-SETUP.md) is the environment and device-testing runbook. This file defines the evidence needed to release, not a separate set of implementation rules.

## Change workflow

1. Start from current `main` on a descriptive branch. Inspect existing code, instructions and tests before changing anything. Keep the diff focused; do not add paid services or change production resources without approval.
2. Record the affected journeys, SEO surfaces, data/infrastructure, cost and rollback implications. Add tests for changed behaviour and preserve existing tests.
3. Install with `bun install --frozen-lockfile` (Node 22 for CI). Run the checks below. Use only fixtures/mocks for automated local tests: do not start production-connected services or run test writes against real users.
4. Open a draft PR using the checklist. If an isolated preview is authorised, verify its exact revision, Supabase Testing project, R2 preview binding, separate auth/push settings and preview noindex before any integration test. Follow the preview runbook. A preview hostname alone does not prove isolation.
5. Record results, skipped checks and reasons, known limitations and release/rollback steps in the PR. Fix failures or obtain an explicit owner decision on any pre-existing limitation; never misrepresent a skipped or failed check.
6. Request approval for the exact reviewed revision. **Merging into main triggers production deployment.** No merge, production deploy, database/Edge Function change, notification or IndexNow state change without explicit approval of that operation. Re-review after changes to the candidate.

## Automated release gate

Run these for application, configuration, schema, dependency and test changes. For genuinely documentation-only changes, the PR checklist may record integration checks as not applicable; CI still runs on PRs into main.

| Check | Command / workflow |
| --- | --- |
| Code quality | `bun run lint --max-warnings 0` (existing Code quality workflow; includes formatting) |
| Type safety | `bun run typecheck` |
| Default full regression suite | `bun run test` without preview or precise-pin overrides |
| Both build modes | `WORKERS_CI_BRANCH=main ONLYBINS_ISOLATED_TEST=0 VITE_ONLYBINS_ISOLATED_TEST=false bun run build`; then `WORKERS_CI_BRANCH=ci/isolated-validation ONLYBINS_ISOLATED_TEST=1 VITE_ONLYBINS_ISOLATED_TEST=true bun run build` |
| Isolated regression suite | `WORKERS_CI_BRANCH=ci/isolated-validation ONLYBINS_ISOLATED_TEST=1 VITE_ONLYBINS_ISOLATED_TEST=true bun run test` |
| Offline image maintenance | Install Pillow using the pinned version in SEO validation, then `python scripts/test-photo-maintenance.py` (mock database/bucket; no credentials) |

These are builds and tests, not deployments. GitHub Actions runs Code quality and SEO validation on PRs targeting main and pushes to main. The latter retains production-mode and isolated-mode checks without contacting a live application by default.

The detailed HTTP and Chromium preview smoke tests are retained in SEO validation. After this workflow is on the default branch, use Actions → SEO validation → Run workflow, select the non-main candidate branch, enter the exact isolated Cloudflare branch preview origin and confirm isolation. The job refuses non-preview origins, checks the deployed SHA and tests against that preview only. The historical SEO branch trigger is retained. Do not run live smoke tests on production or fork PRs. If the preview is unavailable or lacks representative test fixtures, record the limitation rather than passing the smoke gate.

## Risk-based preview evidence

Select the affected areas; for broad or cross-cutting releases, test all. Record devices, roles, relevant fixture IDs (not personal data), expected/actual outcomes and candidate SHA. Use the existing tests under `src/test` and SQL acceptance files; the table supplements rather than duplicates the preview runbook.

| Area | Required evidence when affected |
| --- | --- |
| Core journeys | Guest, unverified and verified member, ordinary and admin roles; sign-in/out, upload/crop/location, moderation/withdrawal, Discover/back/failed vote, Speed Dating limits and retries, live rankings, past winners, achievements, account/profile/passport, maps, share, admin. |
| Mobile and PWA | Small phone viewport (320–390px), larger screen, touch and keyboard, reduced motion/enlarged text; no overflow or blocked primary actions; native sharing, installed-app launch/updates, stale chunks and service worker as relevant. Actual device checks where platform behaviour matters. |
| Search and media | Raw HTML/status/headers before JavaScript; canonical/meta/structured data, image sitemap and approved-only URLs, noindex/private/404/503, eligible versus thin collection pages, SSR links/filter/paging/back, R2 variants/dimensions/ETags and withdrawn content, sharing preview; check IndexNow queue/leases/enable-state without submitting URLs. See [SEO release](database/seo/RELEASE.md) and [search discovery](docs/search-and-ai-discovery.md). |
| Data and permissions | Review schema changes, server-side auth/RLS (negative tests for cross-user and anonymous access), constraints and retry/race handling. Rehearse ordered additive migrations; compare before/after counts and history. Use rollback-only SQL tests against Testing, never production. |
| Notifications | Preferences/permissions, self-test on isolated admin device, tap destination, deduplication, failures/retries and receipt/display history; separately verify scheduler/auth and dispatch with mocks or isolated SQL. See the Admin push reliability section of PREVIEW-SETUP.md. |
| Performance/reliability | Compare representative baseline and candidate loads, image/thumbnail bytes, request counts, mobile layout shift, cache/recovery and Worker errors; investigate regressions rather than inventing a pass threshold. No unapproved extra paid dependencies or polling. |

Use `database/seo/verify-release.sql`, `preview-rehearsal.sql`, `preview-journeys.sql` and `database/engagement/tests/admin_push_reliability.sql` as described in the SEO release runbook for relevant cross-cutting changes. These are not generic production migration scripts.

## Before release and rollback

For any application/infrastructure release, record the approved commit plus known-good Git and Cloudflare Worker versions, isolated and production binding checks, affected DB migrations/Edge Functions/secrets, backup and restoration approach, order of changes and post-release smoke checks. Check compatibility with the previous Worker and ensure additive schema/history and real user content survive rollback. Use the relevant release runbooks, including [R2 cutover](docs/r2-cutover.md) and [SEO release](database/seo/RELEASE.md), rather than relying on reverting Git alone. Pause on incorrect permissions, data loss, broken core functions, excessive errors or misrouted notifications. Obtain separate approval for destructive recovery, production test writes, live sends or IndexNow changes.

After an approved release, verify production read-only first, compare core signals against the preceding release, and report any incomplete checks. Never claim search rankings, indexing or delivery success without evidence.

## Repository enforcement

The intended required checks for `main` are `ESLint and formatting`, `production-build` and `validate`. Once the new workflow has passed on a PR, the owner can configure a GitHub branch protection rule/ruleset to require PRs and these checks, prevent force pushes/deletion and require current-branch checks before merging. Do not make `preview-smoke` universally required: it is an explicitly isolated integration check and skips ordinary PRs. The PR checklist and owner approval remain necessary even with required CI. Do not change repository protection settings without separate approval.
