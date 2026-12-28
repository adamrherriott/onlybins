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
