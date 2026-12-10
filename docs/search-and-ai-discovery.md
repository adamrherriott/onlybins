# Search and AI discovery

Initial technical pass: 10 December 2026.

## Aim and search intent

The first aim is to make the official OnlyBins app easy to identify when someone searches for its name after seeing a post, hearing a podcast or receiving a shared bin link. Relevant discovery searches include “OnlyBins app”, “bin spotting app”, “bin photos” and “Tinder for bins”. These are initial audience hypotheses, not measured keyword volumes or guaranteed ranking positions.

The public content explains that OnlyBins is a free community for photographing and rating bins. It distinguishes the app from waste collection businesses with similar names and from actual dating services. The app's playful voice remains visible alongside that explanation.

## Implemented

- OnlyBins titles, descriptions, author attribution, canonical URLs and social preview metadata. Removed the Lovable author and social-account references.
- A server-rendered anonymous homepage gallery. Its response contains approved bin links and a public introduction before JavaScript runs. The signed-in voting flow remains separate.
- A linked `/about` page with a factual explanation, usage instructions and common questions.
- WebSite and WebApplication JSON-LD on the homepage, AboutPage data on the About page, and public photo metadata on approved bin profiles. User-submitted text is escaped before embedding JSON-LD. No invented ratings, reviews or affiliations.
- `/sitemap.xml`, generated from anonymous, approval-filtered reads. It includes public static pages and approved bin URLs, paginates through Supabase results and uses real content modification dates. Failures return 503 rather than an incomplete successful sitemap.
- Updated `robots.txt` with the sitemap URL. Public pages and approved photos remain accessible under the existing allow-all crawler policy, including AI search crawlers. No account access controls were changed.
- `noindex` response headers on account and admin routes, internal endpoints, preview hosts and error responses. Unavailable bin pages also retain their `noindex` metadata, including owner-only submissions.
- A short `/llms.txt` reference to official public content. This is an optional convenience for tools that use it; it is not a Google indexing requirement or a guarantee of AI citations.
- Anonymous homepage thumbnails use the existing approval-checked thumbnail endpoint, avoiding original-size gallery photo downloads.

## Verification

- Unit and existing application tests cover metadata, canonical URLs, script escaping, anonymous data projection, approval filtering, sitemap pagination, private route headers and preview exclusions.
- Raw HTTP checks with a local database fixture verify that the homepage gallery and explanation are present without JavaScript, approved bin pages have metadata, pending submissions do not leak into HTML or the sitemap, private pages have `noindex`, and unknown routes return 404.
- Production and preview hostnames are tested separately: public production pages remain eligible for indexing and preview responses are excluded.
- Build and lint checks run before release. The repository's pre-existing TypeScript diagnostics are compared with the baseline so this work adds none.

## Measurement and outstanding account setup

Cloudflare's current bot configuration was checked: the AI search and general crawler blocking settings were disabled, and managed robots.txt was off. These settings were not changed.

Cloudflare Web Analytics exists but its ruleset is disabled. Optional visitor analytics remains off, consistent with the current Privacy Notice. Do not report edge request totals as human visits: images, API requests and bots can all contribute.

Google Search Console and Bing Webmaster Tools were not connected during implementation. Creating those authenticated connections requires the owner's explicit approval and authorisation. Until connected, do not claim verified indexing, search impressions, clicks, average position or a ranking improvement. Public search samples are not a substitute for the owner's reports.

After the connections are authorised:

1. Confirm the exact property and ownership for `onlybins.app`.
2. Submit `https://onlybins.app/sitemap.xml` to both services.
3. Inspect the homepage, About page and a representative approved bin URL. Check Google-selected canonical, crawl eligibility and rendered content.
4. Record the latest complete 28-day period as the baseline. Review shorter windows separately while the site is new; recent days may be incomplete.
5. Compare equal periods and separate branded searches from broader bin spotting searches. Review web and image search separately.

| Measure | Source | What it tells us |
| --- | --- | --- |
| Indexed public pages and exclusions | Search Console and Bing | Whether the site is being discovered and whether exclusions are appropriate |
| Impressions, clicks and click-through rate | Search Console and Bing | How often people see and choose the site in search |
| Average position by query and page | Search Console and Bing | Direction of change for particular searches; not a universal fixed rank |
| Landing pages, devices and countries | Search Console and Bing | Which content reaches the intended audience |
| Image search impressions and clicks | Search Console | Whether bin photos attract relevant visitors |
| AI referral visits | Visitor analytics, if later enabled with an updated notice | Visits with an identifiable referrer; not every AI visit carries one |
| Verified sign-ups, votes and approved uploads | Existing app aggregate reports | Whether increased discovery produces useful participation |

## Editorial follow-up

Encourage members to give photos useful captions and broad place names as well as jokes. Link to the official app and relevant bin profiles in the community posts already being published. Add useful new material when there is a real topic or feature to explain; avoid large sets of thin location pages, keyword stuffing, paid ranking guarantees or manufactured backlinks.

Rankings, inclusion in AI answers and referral traffic are decisions made by search and AI services. The work improves eligibility, clarity and discoverability; results require measurement over time.

## Primary guidance

- [Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google guidance on AI search features](https://developers.google.com/search/docs/appearance/ai-features)
- [Google site names](https://developers.google.com/search/docs/appearance/site-names)
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [OpenAI crawler guidance](https://developers.openai.com/api/docs/bots)
