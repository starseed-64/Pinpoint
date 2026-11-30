# Pinpoint — Signal

**Pin it. Queue it. Fix it.**

Visual feedback for your coding agent. Observant, confident, approachable, and
lightly opinionated. Use “Good catch,” not “AI magic.” Never imply the extension
itself edits or ships code.

## Mark and wordmark

Use the supplied target/cursor symbol and Pinpoint wordmark, not the earlier
TouchUp selected-pixel mark or an experimental Brand Lab variant. Keep the
artwork's pink/violet color treatment intact. Do not redraw, stretch, add a
glow, or alter the letterforms.

- [Dark-surface wordmark](../feedback-capture/extension/pinbox-logo-dark.png)
- [Light-surface wordmark](../feedback-capture/extension/pinbox-logo-light.png)
- [Supplied icon master](../feedback-capture/assets/branding/pinpoint-icon.png)
- [16px extension icon](../feedback-capture/extension/pinpoint-icon-16.png)
- [128px extension icon](../feedback-capture/extension/pinpoint-icon-128.png)

The originals are preserved in [assets/branding](../feedback-capture/assets/branding/).
Runtime wordmarks remove only transparent padding, so spacing is measured from
visible artwork. Use the light-named file on Light and the dark-named file on
Dark/Ember. The supplied 48px/96px icons are used unchanged; the non-square master
is fitted proportionally into the other square sizes.

## Core colors

| Role | Color | CSS token |
| --- | --- | --- |
| Background | Near-black `#151216` | `--page-color` |
| Raised surface | Charcoal `#211C22` | `--glass-fill` |
| Signature/action | Signal pink `#F70898`, sampled from the artwork | `--accent-fill` |
| Text on pink | Deep ink `#160B12` | `--accent-text` |
| Readable pink text | `#FF74C7` | `--pink-text`, `--fix-text` |
| Primary text | `#F5F0F5` | `--text` |
| Supporting text | `#B6AAB8` | `--muted` |
| Structural border | `#443848` | `--glass-border` |

The shared [theme stylesheet](../feedback-capture/extension/theme.css) is the
source of truth for the popup, settings, and Queue. Existing token names are
retained for compatibility; surfaces stay flat rather than translucent glass.
The isolated on-page panel mirrors the palette in its closed shadow-root stylesheet
inside [content.js](../feedback-capture/extension/content.js); update both when
changing the core palette.

Use dark ink, not white text, on the signature pink action. Keep action text and
normal small text at least 4.5:1 contrast; use the lighter pink text token on dark
surfaces rather than substituting the saturated fill color.
Thin structural borders are not the sole indicator of focus, selection, or errors.

Light mode uses `#F7F3F7` pages, white surfaces, `#252125` text, the same pink
actions with dark text, and `#AD0068` for readable magenta links/context.
Remove uses dedicated rose-red hover tokens in both modes, not the brand pink.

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

296px wide. A 128px wordmark and tagline, a 22px settings gear, and three
full-width vertically stacked actions: **Select Element**, **Queue (N Fixes)**,
and **Send Queue to Agent**, followed by the shortcut hint. Select Element uses
a solid accent fill, not a muted outline, and the supplied
[circle icon](../feedback-capture/extension/circle-icon.png) as a current-color mask.
The Queue icon is 21px; use singular **Fix** at 1.
There is no recent-fix section, View all link, or footer sentence.
The default shortcut is **Option + Shift + P** on macOS.

One connection indicator belongs in the main popup, below the tagline.
**Agent is Connected / Agent is Offline** verifies only the local Queue;
the hover/focus tooltip clarifies that no live agent conversation is checked.
Offline help explains how to start `TouchUp.command` and keep its Terminal open.
Clicking the indicator retries the check or requests local access; Escape dismisses
the tooltip. Recovery help stays available even if decorative action tooltips are
disabled. Do not duplicate connection errors in another banner or in settings.
Unknown counts are not shown as zero and handoff stays disabled.

### Element selection and feedback input

A 2px pink keyline, dark outer edge, and one solid corner pixel preserve visibility
on both dark and light sites. Do not round the selected element into a different
shape. While writing a fix, retain a 25%-opacity signal-pink rectangle over the
selected element, with no pointer interception or effect on the page itself.
The on-page note panel uses the same surfaces, typography, field borders,
and pink action as the popup, including the supplied light/dark wordmark.

Anchor the capture form 12px beside the selection, preferring right, then left,
below, and above where space allows. Keep a 16px viewport margin and minimize
overlap when no side fits. Follow scrolling, resizing, and form growth without
losing the draft. Short viewports scroll inside the panel. Keep the existing
contextual screenshot framing; capture before adding the form or translucent
highlight. Screenshots use the same pink keyline at a consistent scale.

### Queue and settings

Carry the same wordmark, thin dividers, charcoal surfaces, compact queue cards,
pink context markers, and primary action. Keep edit/remove/clear actions explicit.
Never use brand color alone to imply that changes have already been applied.
Use **fix/fixes** for queued requests, **Queue** throughout the UI,
**Save to Queue** for capture, and **Send Queue to Agent** for the handoff.
Popup and Queue share the `.agent-button` styling and trailing **↗** icon.
Place the tagline 6px below the wordmark, without a horizontal rule below the
Queue masthead. Match both visible gaps around the vertical separator: 22px
on desktop and 14px on mobile. Remove turns rose-red on hover and keyboard focus.
Use sans-serif for the user's description, monospace only for selectors,
filenames, and counts. Use the same 6px corners on editors and action controls.

Themes exist only in extension settings: **Dark** (pink default), **Light**, and
**Ember** (stored ID `vice`). The retired Cyberpunk `glass` ID is recognized as
an alias for Dark. The Queue reads the saved setting on focus; it has no theme
selector. Never overwrite the shared theme just because a popup opens.
Check both the product name and retained add-on ID before synchronizing with
a local service: the original project can also be named Pinpoint.

New filenames connect a fix to its host project and creation date:
`Fix-TouchUp-24-11-2026-001.md`. Keep the actual project name, not a hardcoded
brand name. Daily counters survive deletion; legacy filenames remain unchanged.

## Two main themes and cohesive Queue (v0.1.12)

**Vector / Pink** and **Relay / Green** are the two main directions. Both use the
approved 380 x 234 reference composition: brand and square gear, then a large
clickable Queue count beside connection/page context, then **Add Pin** and
**Send Queue To Agent**. The shell has 24px corners; action corners are 11px in
Vector and 8px in Relay. Vector uses light sans numerals and pink fills. Relay
uses a small open-manifest masthead, monospace/slashed-zero numerals, uppercase
labels, and dark controls on acid green. Both also have dark and bright palettes.

The count, plus, handoff arrow, and settings gear have brief gesture-driven
micro animations; only a changed count gets the count-arrival motion. Nothing
loops or delays an action. Reduced-motion mode disables these animations and
transitions. Neither compact popup fetches recent fixes: the count opens the
full Queue instead. Long page hosts truncate visually but retain their title.

The eleven earlier retained directions remain in a collapsed archive in
`/design` and an **Earlier studies** settings group. Across the two finalists and
archive there are 25 layouts and 39 palettes. New users start with Vector.
Previously saved Vector/Relay layout indices 1 and 2 migrate to the compact
layout while preserving the palette index; their palettes now consistently
express pink or green. Recognized retired designs migrate to Vector.
These upgrades never touch fixes. Corrupt or unknown settings still report
errors. Classic is not offered in the picker; its renderer and neutral Queue
tokens remain for explicitly saved legacy settings and compatibility.

The pin-inspired systems retain gesture-driven micro animations for hover,
keyboard focus, and press. They respect `prefers-reduced-motion`; none loop,
flash, or delay actions. Decorative points represent real Queue counts with
explicit visual caps, not invented data or completion progress.

Every popup layout uses the same product language: the status reads **Agent
Connected** or **Agent Offline**, and the handoff reads **Send Queue To Agent**
(icon-only handoff controls expose the same accessible name). The settings gear is
drawn on an exact square, eight-fold symmetric grid; its button is always square.

The shared [design module](../feedback-capture/extension/designs.mjs) owns palette
data, validated selections, color-token mapping, and live popup compositions;
[Dial, Sentence, and Brutal](../feedback-capture/extension/designs-two.mjs) and
[the four pin-inspired systems](../feedback-capture/extension/designs-pin.mjs)
live beside it.
[Design styles](../feedback-capture/extension/designs.css) and
[its companion](../feedback-capture/extension/designs-two.css), and
[pin-inspired styles](../feedback-capture/extension/designs-pin.css) intentionally explore
different geometry and type systems; the core rules above continue to govern
Classic. Supplied wordmarks and icons are unchanged. Supporting, body, and
colored-button text must each measure at least 4.5:1 contrast.
Compact numeric badges show `99+` above 99; their accessible labels and tooltips
retain the exact count. The Queue and handoff continue to include every fix.

The extension persists the current interface/layout/palette locally. Queue color
synchronization uses `/api/appearance` and the local
`TouchUp/.pinpoint-appearance.json` setting. It does not rename or rewrite fixes.
The capture panel follows palette changes without rebuilding or losing a draft.
Layouts with a Queue preview read actual feedback, never synthetic recents.
Duet reviews the ten most recent fixes in place and retains an explicit route
to the full Queue. Sending snapshots a batch and opens the agent chat in VS Code with the
request filled in; the clipboard is only the fallback.

The Queue and compact extension share
[action components and motion](../feedback-capture/extension/components.css).
Use the same arrow, action radii, 46px primary target height, theme fills, and
hover/press feedback. Queue surfaces use 24px header and 20px list-card corners;
Relay carries its monospace type through the page.

Screenshot previews must never exceed 420 x 240 CSS pixels and must retain the
image's aspect ratio. A non-scaling SVG stroke uses `--accent-fill` for the
selected-element outline. Selection bounds live in a CRC-protected private PNG
chunk (`piNt`), so one atomic file contains unchanged image pixels and metadata.
Legacy captures cannot be recolored reliably; identify them instead of changing
all image colors or guessing which pixels were the outline.

**History** is next to the top handoff action and scrolls/focuses **History
Fixes** at the bottom, respecting reduced motion. Submitted batch snapshots
are immutable and independent of Queue deletion. Show honest per-fix states:
awaiting agent, in progress, applied, no code change, and rolled back.
Submission and rollback requests are not completion signals. A batch or fix
rollback opens the agent chat with a scoped request and requires before/after change
receipts; the UI itself never resets Git or overwrites project files.

`/design` serves the actual extension HTML, CSS, and scripts through a small,
browser-only adapter. Its test page uses the real picker and feedback API.
The adapter is not included in the add-on; browser-wide selection, screenshots,
and global shortcuts require Firefox. Fixes save into the Queue served by that
address. Use an isolated `FEEDBACK_PROJECT_ROOT` when evaluating designs so
test feedback never enters a working project's Queue.

## Logo concept gallery

`/logos` presents twenty original Pinpoint identities, each with a pin or pin
analogy, a custom vector wordmark, actual-size icon previews, rationale, and
trade-offs. Dark, bright, and monochrome modes update both previews and SVG
downloads. All lettering is vector paths, so downloads have no font dependency.
The [concept registry](../feedback-capture/src/lib/logo-concepts.ts) is the source
for both gallery previews and `/logos/<id>.svg` exports.

The gallery does not change the supplied product logo or extension icon.
Concepts are not trademark-cleared. Refine the chosen icon for optical sizes
before adopting it in a release.

## Assets and validation

Run `npm --prefix feedback-capture run icons:generate` to regenerate the checked-in
PNG icon sizes. Then run the browser tests and Firefox lint. Check 16px icons at
actual size, not only enlarged.

Current product screenshots use the working UI with synthetic feedback fixtures,
not anyone's real reports. The older TouchUp brand board is historical, not the
source for the current icon or wordmark.
