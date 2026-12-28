## Change and impact

- What changed and why:
- Affected journeys / routes / data / infrastructure:
- Candidate SHA and preview URL (if authorised):
- Risks, cost or dependency changes:

## Release evidence

Mark a box only with evidence. For anything not applicable or not tested, explain why below. Follow [CONTRIBUTING.md](../CONTRIBUTING.md) and [AGENTS.md](../AGENTS.md).

- [ ] Based on current main; focused diff; existing behaviour and checks preserved.
- [ ] CI passed: code quality, production/default build and tests, isolated build/typecheck/tests, offline photo maintenance.
- [ ] Regression coverage added or updated where behaviour changed.
- [ ] When applicable, exact preview revision and isolated Supabase, R2 and push configuration verified; detailed preview smoke checks and relevant real-device journeys completed.
- [ ] Mobile-first usability, accessibility and installed PWA considered; core affected journeys tested across relevant roles.
- [ ] SEO baseline preserved (SSR, canonical/meta/structured data, sitemap/robots/noindex/status, eligible collections, image delivery and sharing, IndexNow state).
- [ ] Permission/privacy boundaries, moderation, data integrity and compatibility checked; notification reliability and destination checks completed where affected.
- [ ] Performance/cost reviewed against baseline; no unexpected services or production writes/sends.
- [ ] Relevant runbooks updated; deployment ordering, backup, known-good version, rollback and post-release verification recorded where needed.

### Test results / skipped checks / known limitations

<!-- Include commands, results and evidence links. Explain every relevant unchecked item. No secrets or personal data. -->

### Release and recovery plan

<!-- Include separately approved migration/function/config steps, previous Worker/Git revision, rollback compatibility, and post-release checks; or explain why not applicable. -->

### Owner approval

- [ ] Owner explicitly approved release of this exact revision (merging main automatically publishes).

Keep draft until review is ready. Do not merge, deploy, activate IndexNow, modify production data or send notifications without the relevant explicit approval.
