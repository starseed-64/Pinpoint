# TouchUp — The Final Pixel

**Spot it. Queue it. Fix it.**

Visual feedback for your coding agent. Observant, confident, approachable, and
lightly opinionated. Use “Good catch,” not “AI magic.” Never imply the extension
itself edits or ships code.

## Mark and wordmark

Three selection corners and one solid pixel form the standalone mark. Keep at least
one quarter of its width clear around it. Do not add a cursor, glow, gradient,
mascot, or decorative spark.

- [Dark-surface wordmark](../feedback-capture/extension/touchup-logo-dark.svg)
- [Light-surface wordmark](../feedback-capture/extension/touchup-logo-light.svg)
- [128px icon master](../feedback-capture/extension/touchup-icon.svg)
- [Optical 16px master](../feedback-capture/extension/touchup-icon-small.svg)
- [Selection glyph](../feedback-capture/extension/touchup-mark.svg)

The wordmark uses live system typography in SVG. Confirm a licensed, outlined
cross-platform wordmark before final brand registration or commercial rollout.

## Core colors

| Role | Color | CSS token |
| --- | --- | --- |
| Background | Charcoal `#111510` | `--page-color` |
| Raised surface | `#1C211A` | `--glass-fill` |
| Signature/action | Acid lime `#C4F76C` | `--accent-fill`, `--pink-text` |
| Text on lime | Charcoal `#111510` | `--accent-text` |
| Primary text | Chalk `#EFF2E7` | `--text` |
| Supporting text | Sage `#A7AFA0` | `--muted` |
| Structural border | `#394332` | `--glass-border` |

The shared [theme stylesheet](../feedback-capture/extension/theme.css) is the
source of truth for the popup, settings, and Inbox. Existing CSS token names are
retained for compatibility; they no longer imply a glass or pink visual style.
The isolated on-page panel mirrors the palette in its closed shadow-root stylesheet
inside [content.js](../feedback-capture/extension/content.js); update both when
changing the core palette.

Dark text on lime is approximately 14.8:1 contrast. Chalk on charcoal is 16.3:1;
supporting sage on the raised surface is 7.2:1. Do not put white text on lime.
Thin structural borders are not the sole indicator of focus, selection, or errors.

Light mode uses `#F1F3EB` pages, white surfaces, `#192016` text, and dark green
`#365513` primary actions. Never use bright lime for text on a light page.

## Typography and geometry

- UI: `-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`.
- Element context and counts: `"SFMono-Regular", Consolas, "Liberation Mono", monospace`.
- Regular body, semibold labels; no futuristic display type or novelty monospace paragraphs.
- An 8px spacing rhythm, with 4px for tight relationships.
- 6px control corners; 8–10px cards/panels; 1px structural borders.
- At least 42–44px action heights. Visible keyboard focus, reduced-motion support.
- No scale-on-hover, glass blobs, decorative gradients, or ambient glows.

## Working UI applications

### Popup

348px wide. Wordmark, real connection status, settings access, outlined selection
action, keyboard shortcut, three newest numbered queue cards, and one lime
**Send to agent** action. The button count covers the entire queue; **View all**
opens the full Inbox. An empty, unavailable, or invalid queue must not display
success-shaped sample cards or an enabled send action.

### Element selection and feedback input

A 2px lime keyline, dark outer edge, and one solid corner pixel preserve visibility
on both dark and light sites. Do not round the selected element into a different
shape. The on-page note panel uses the same surfaces, typography, field borders,
and lime action as the popup.

Keep input beside the selected element: that is an intentional adaptation of the
presentation to the existing capture workflow, not a second draft stored in the popup.
Screenshots use the same lime selection accent at a consistent scale.

### Inbox and settings

Carry the same wordmark, thin dividers, charcoal surfaces, compact queue cards,
lime feedback text, and primary action. Keep edit/remove/clear actions explicit.
Never use brand color alone to imply that changes have already been applied.

The theme picker retains four working choices: **Dark** (default), **Light**,
**Sage** (stored ID `glass`), and **Ember** (stored ID `vice`). Saved IDs are
retained so theme synchronization and existing preferences remain compatible.
All four are restrained, flat variants of this identity.

## Assets and validation

Run `npm --prefix feedback-capture run icons:generate` to regenerate the checked-in
PNG icon sizes. Then run the browser tests and Firefox lint. Check 16px icons at
actual size, not only enlarged.

The original [TouchUp brand board](images/touchup-brand-board.png) is included as
the visual reference. Product screenshots in this folder are generated from the
working UI, with synthetic feedback fixtures rather than anyone's real reports.
