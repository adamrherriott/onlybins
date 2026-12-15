# OnlyBins brand alignment — December 2026

Reference: OnlyBins Brand Book v2.1, 15 December 2026, Marketing & Comms / Brand Guidelines.

## Approved language

- Primary public introduction: Finally, somewhere to send unsolicited bin pics.
- Discover: A little rubbish. A lot to love.
- Journey and campaign sign-off: Spot. Snap. Share. Swipe.
- Photography: Some bins deserve to be seen.
- Use OnlyBins, Love / Pass, Discover, World of bins / Map, Speed Dating, The Binboard / Binboard, Binfluencers, My OnlyBins / Account, Bin of the Week, Achievements and Admin.
- Use UK English, playful bin-centred jokes, and plain instructions for account, safety, privacy and recovery.

## Master artwork

The three assets in public/brand/ were copied from the original outlined Drive masters in 00 - Logo:

- onlybins-pink.svg: OnlyBins - source pink.svg (app header)
- onlybins-ink.svg: OnlyBins - source.svg (footer and press)
- onlybins-split.svg: OnlyBins - source blackpink.svg (generated share cards)

Only the root viewport/dimensions were tightened from the original artboard (1440 × 810) to 564 360 292 89 in source coordinates. All paths, transforms and fills are retained. Do not redraw or recolour the assets. Use the original master files for external artwork. Existing app icons and favicons remain unchanged.

Core CSS tokens already match v2.1. Preserve the intentional sharing, map and achievement palettes; use semantic CSS tokens for new UI. Display type is Fredoka; body and interface type is DM Sans. Generated cards use the same outlined split wordmark and shared palette. Passport pins remain the existing map treatment.

## Release review

This is a presentation and copy branch. No database, notification delivery, legal wording/version, account authorisation, scoring, storage, or infrastructure changes.

- [ ] Desktop and mobile header: logo not clipped, nav and account controls still fit; home link works.
- [ ] Footer: Spot. Snap. Share. Swipe.; About, Press, Terms, Privacy, Support and Contact links; copyright five-tap Easter egg still works.
- [ ] About and FAQs: all features described accurately, public/private distinction clear.
- [ ] Press: correct logo, primary tagline, updated feature list and hello@ mail link.
- [ ] Discover, map, voting, Speed Dating, account, rankings and achievements: existing behaviour unchanged.
- [ ] Bin, achievement, personality and passport share PNGs: correct master, no stretching, correct card data, no clipping, download/share works. All current cards are 1080 × 1080.
- [ ] Signed-out and signed-in header checks on narrow mobile and desktop; keyboard focus, image alt text, contrast and touch targets.
- [ ] Search metadata and llms.txt: no obsolete rating tagline; canonical production URL and indexing protections unchanged.
- [ ] Run build, typecheck, lint, and relevant tests where available; inspect preview before merging.

## Follow-up

Brand handbook v2.2 and reusable Drive inventory should be updated after the app preview is approved: new passport and Fussy Flirt badges, current share-card sizes, new account features, and approved footer/master usage. Review notification and email wording against the existing live templates separately; do not alter consent records or versioned legal copy in a brand-only change. No comprehensive visual accessibility audit has yet been completed. Admin content editing remains a future feature.
