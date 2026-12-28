# UI component standards

## On/off switches

Use `Switch` from `src/components/ui/switch.tsx` for binary settings, whether saved immediately, saved explicitly or used only for the current session. The Radix primitive supplies native button interaction, accessible switch semantics and controlled/uncontrolled state.

- Visual track: 48 × 26 CSS pixels; white 20px thumb, pink on, neutral grey off. Thumb position also conveys state.
- Actual pointer/touch target: 48 × 44 CSS pixels. Do not enlarge the visual track to meet touch-target requirements.
- Right-align the control and centre it vertically alongside a wrapping label. Use a native label or an explicit accessible name, with a description where appropriate.
- Preserve keyboard interaction, visible focus, disabled state, high-contrast mode and reduced-motion support.
- Use `checked`, `onCheckedChange` and `disabled` to retain the original setting and mutation semantics. Do not introduce saves or permission prompts merely by changing the control's presentation.
- Scope generic button styles so they do not affect switches. The shared component owns its geometry; consumers must not override it.
- Check 320px mobile and desktop widths, larger text, both states, disabled and keyboard focus before approving a switch-related change.

### Audit inventory

| Surface | Control |
| --- | --- |
| My OnlyBins | Haptic feedback, optional push categories, quiet hours, email updates |
| Admin engagement | Individual achievement enablement and automated notification category enablement |
| Speed Dating | Play without a timer (session setting) |

These are all binary setting controls found in the application source. Signup legal and email consent and the location editor's “Save the name only, without a map pin” remain checkboxes because they are declarations or form selections. The push device Connect/Disconnect actions, explicit accept/decline/save buttons, map view selector, navigation tabs and admin action buttons retain their existing semantics.

## Buttons, forms and empty states

- Use the shared Button variants for primary, secondary, outline, ghost and destructive actions. Use explicit verb-led labels; do not rely on colour or icons alone. Keep destructive actions separate from routine saves, retaining hold-to-confirm where applicable.
- Shared buttons have minimum 44 × 44 CSS pixel targets below the medium breakpoint. Keep existing desktop density; verify bespoke controls separately. Do not shrink primary mobile actions to fit a layout. Prefer wrapping or reflow, and ensure focus is visible.
- Keep visible form labels where practical, use sentence case and align related text/icons. Right-align numerical table headings and values with tabular digits. Preserve the Fredoka/DM Sans hierarchy and existing colour tokens.
- Distinguish empty datasets, filtered no-results, loading and errors. Offer a relevant next action when useful (e.g. clear a search, reset filters, upload, or Discover); never change authentication or moderation rules. Restore focus to the search field when clearing a search.
- Use restrained motion to communicate actual state changes. The switch thumb stretches slightly for 200ms on a state change, not on initial render. The track, thumb resting size and hit area are unchanged; reduced-motion users see immediate state changes. Do not introduce speculative success animations for unconfirmed mutations.

Review changes at 320px, 390px, desktop and enlarged text; check touch, focus, disabled states and reduced motion, including core Discover and Speed Dating actions. Test local fixtures first, then the isolated preview. See CONTRIBUTING.md for release evidence.

## Loading and navigation

- Use PhotoImage for stable, size-reserved list and gallery photos. It renders the real image and alt text during SSR, preserves the supplied URL, dimensions and lazy-loading policy, and briefly reveals a delayed successful load. Cached photos and reduced-motion preferences skip the effect. No extra placeholder request, timer-based progress, or hidden server-rendered content.
- Keep active Discover and Speed Dating photos and linked bin-profile motion on their existing specialised paths. Do not delay voting, change the queue order, or prefetch additional photos.
- Warm only allowlisted public route code after deliberate hover or focus; never run loaders, private requests or auth checks speculatively. Skip offline, Save-Data and slow connections. Do not prefetch all collection pages or extend approval-sensitive cache freshness; real pagination and navigation remain unchanged.
- Skeletons reserve the content's actual geometry and contain no fake interactive controls. A successful same-filter leaderboard read can stay visible on refresh failure with an explicit retry; never show another filter's results as current. Keep mutations and permission failures under their existing safeguards.

## Interaction feedback

- Animate an intentional collection sort or a confirmed My Bins deletion with a short (200ms) positional transition of surviving items. Do not animate every keystroke, first render, unrelated updates, pagination or wholesale dataset changes. Preserve real DOM and tab order; skip off-screen or excessive travel and reduced motion. Never retain a deleted item as a visual ghost.
- Keep hold-to-confirm and server authorisation intact. Remove an owned bin from its cached list only after the deletion endpoint resolves, including its existing photo-cleanup warning; always revalidate affected data. Leave failed/pending deletions visible. On confirmation, move focus from the removed row to a neighbouring bin link or the My Bins heading; do not steal focus from another control. Cancel returns focus to the original action.
- Keep the Info menu a native disclosure with a short reveal from the trigger, and immediate closing. Preserve native semantics and existing public links. Do not add duplicate achievement celebrations, fake upload progress, or a second toast system: the existing confirmed achievement reveal, upload stages and Sonner notifications already cover these cases.
