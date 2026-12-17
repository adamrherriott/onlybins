# Rampify — SEO and AI discovery, then optional traffic analytics

15 December 2026. PR #37 remains draft. Do not merge or enable visitor tracking until the release gates are met. The unconditional root-layout tracker has been removed from the draft branch, including preview builds from this revision. Existing older preview deployments may still contain the tracker.

## Phase 1 — no visitor tracker needed

Connect the existing onlybins.app project via Rampify's dashboard or its OAuth MCP endpoint https://www.rampify.dev/api/mcp (https://www.rampify.dev/docs/mcp/connecting). Select the existing project, confirm free-plan limits, connect Google Search Console if not already connected, and run a public-site crawl. Avoid duplicate projects, paid tools or automatic credit purchases. In this chat neither a direct Rampify plugin nor a Composio Rampify toolkit was found; account authorisation and the first actual Rampify scan remain outstanding.

Scope: public canonical pages, approved public bin profiles and images only. Inspect HTTP status, indexability, rendered headings/content, titles/descriptions, canonical tags, robots.txt, sitemap.xml, llms.txt, structured data and public image visibility. Exclude private pages, API internals, preview hosts, auth and account pages. Verify indexing using Google Search Console and Bing. Do not treat llms.txt as a guarantee of crawler access or recommendations.

Initial prompt set (UK English, not seeded with the brand except the last two):
1. Is there a free app for spotting interesting rubbish bins?
2. Is there a Tinder for bins?
3. Where can I share photos of unusual street bins?
4. What are some funny and unusual free web apps?
5. Are there online communities for waste and recycling enthusiasts?
6. Is there an app with a world map of bins?
7. What is OnlyBins?
8. Who created OnlyBins and how do I use it?

Record date, engine/model, location/language, exact prompt, brand mention, direct citation, accuracy, competing results and recommended actions. Distinguish branded vs unbranded prompts and repeat using the same settings. Treat the findings as sampled AI responses, not a comprehensive visibility score. Use existing weekly SEO report to add these measures when the Rampify connection is available.

Independent preliminary web-search sample on 15 December: unbranded bin-spotting searches surfaced inventory/storage and recycling-information apps rather than OnlyBins; a LinkedIn result referencing onlybins.app and Tinder for bins appeared. This is not a Rampify Discovery run or proof of non-indexing. Direct web retrieval of onlybins.app was unavailable in this session; actual live crawl remains necessary.

## Phase 2 — optional attribution

Rampify documents campaign attribution and conversion tracking (https://www.rampify.dev/docs/conversion-tracking). Do not assume cookieless means exempt. ICO guidance https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/ limits the statistical exception to its sole statistical service-improvement purpose and does not permit individual visitor monitoring. Given the intended referral/marketing attribution and uncertain script behaviour, design on a consent-first basis unless documented evidence supports a narrower exception.

Provider questions before code activation:
- Controller/processor roles, Article 28 terms/DPA, sub-processors, hosting countries and transfers, retention/deletion, security and rights requests.
- Exact installed script behaviour: cookies/storage, visitor/session IDs, page/referrer URL query and fragment collection, automatic route/history and form listeners, IP/geography, events and fingerprinting. Distinguish their own site analytics from customer tracker.
- Document supported consent/withdrawal and shutdown API, configuration for disabling form capture, conversions and automatic tracking, URL sanitisation before transmission, and test project isolation.
- Ensure no form values, credentials, reset tokens, email, usernames, account IDs, private activity, precise locations or account data are sent. No sign-up conversion tracking until separately assessed.

Implementation after verification:
- Default off. Clear optional analytics choice with equal accept/reject and accessible withdrawal; no service restriction. Persist minimal preference independently of marketing/push choices.
- Production hostname only, explicit public route allowlist; exclude account/auth/reset/admin/moderation/upload and private API routes. Do not load with query/fragment containing private data; permit only explicitly sanitised attribution values. Third-party JS may remain active after SPA navigation: test teardown and use hard navigation or isolated execution where required. Script-tag removal alone is insufficient. Never rely on a route guard alone.
- Update privacy notice v1.6 only when provider facts and actual behaviour are known; synchronise legal release hashes/database records via existing process. Do not change terms or marketing consent unnecessarily.
- Isolated preview testing with separate provider project or mocked endpoint; no production site ID or real user data. Check network before consent, on decline, on consent, after withdrawal, SPA transitions, signed-in and sensitive routes, query strings, fragments, browser storage and service worker behaviour. Verify no requests after withdrawal, no tracker in preview, no sensitive fields transmitted.
- Test current main compatibility, typecheck/build and relevant regression checks. Obtain explicit production approval before enabling tracking. No changes to the live database or privacy notice in this preparatory commit.

Reference: https://www.rampify.dev/privacy ; https://www.rampify.dev/docs/mcp ; https://www.rampify.dev/docs/mcp/connecting ; https://www.rampify.dev/docs/conversion-tracking .
