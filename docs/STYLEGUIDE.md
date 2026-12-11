# Pinpoint — Signal

**Pin it. Queue it. Fix it.**

Visual feedback for your coding agent. Observant, confident, approachable, and
lightly opinionated. Use “Good catch,” not “AI magic.” Never imply the extension
itself edits or ships code.

## Mark and wordmark

Use the supplied target/cursor symbol and Pinpoint wordmark, not the earlier
Pinpoint selected-pixel mark or an experimental Brand Lab variant. Keep the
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
and **Send Queue**, followed by the shortcut hint. Select Element uses
a solid accent fill, not a muted outline, and the supplied
[select icon](../feedback-capture/extension/select-icon.png) as a current-color mask.
The Queue icon is 21px; use singular **Fix** at 1.
There is no recent-fix section, View all link, or footer sentence.
The default shortcut is **Option + Shift + P** on macOS.

One connection indicator belongs in the main popup, below the tagline.
**Queue Connected / Queue Issue** verifies only the local Queue, not an agent chat.
Show actionable recovery instructions outside the tooltip, including retry progress
and results. Clicking the status only retries; requesting localhost access is a
separate action. Keep recovery available when decorative tooltips are disabled.
Unknown counts are not shown as zero and handoff stays disabled.
During element selection, use the 32px Pinpoint target cursor with its hotspot at
the center; restore the website's cursor after selection or cancellation.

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
**Save to Queue** for capture, and **Send Queue** for the clipboard action.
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
`Fix-Pinpoint-24-11-2026-001.md`. Keep the actual project name, not a hardcoded
brand name. Daily counters survive deletion; legacy filenames remain unchanged.

## Two final themes and cohesive Queue (v0.1.27)

**Minimal** (id `tally`) and **Terminal** (the green, retro-terminal theme, id `relay`) are the
two themes; Vector was retired. Both share a 24px rounded shell, a square gear, a large
clickable Queue count, **Send Queue**, and dark and bright palettes. The gear is
26px and sits 4px higher than the logo's centre line, the Pinpoint logo sits 3px in from the
left edge, and the shortcut is the first section in both settings screens (followed by
**Themes**, which uses the same type size and weight). No theme asks for a layout choice,
so the Layout control is not shown. The send arrow is drawn 1px heavier than the other icons.
The shortcut is shown as plain text (Mac: "⌥ + ⇧ + P", Windows: "Alt + Shift + P"),
without an icon. Keep the plus separators and full Windows key names.

Terminal uses the compact 400 x 252 composition: a large count beside the three-line label
"in your / current / Queue", and to its right three lines: connection status, the current
page's title (one line, ending in an ellipsis when too long) and the shortcut. The label,
status, page and shortcut share one 12px, weight-500 style. The status tag and the prompts
are drawn by CSS. The count is sized (67px) so its digits run from the top of the
"Agent Connected" text to the bottom of the shortcut text, with the label 2px lower and the
shortcut line 2px below the page line. "Agent Connected" is informational, not a button; it
only becomes a retry button when offline. Terminal is a retro terminal: monospace
throughout, a `> PINPOINT_` prompt, `[ok]`/`[!!]` status tags, a `$` before the page,
faint scanlines and, on dark palettes, a soft phosphor glow. The words themselves never
change. Its palettes are Chalk / Green (bright) and Phosphor (dark, black with green type
and visible scanlines), which is the default.

Minimal is a 232px centered column: wordmark and gear, an 88px light count with "in Queue",
stacked **Add Pin** and **Send Queue** buttons, and the shortcut line. It shows no "Agent
Connected" line; the status only appears (and the popup grows) when the Queue is offline.
The copy button has the same accessible name as its visible label. It has one layout: both actions use the
solid accent fill, 50px tall with 14px corners. "in Queue" sits 3px right and 2px up, and
the shortcut line is a quieter tone than the other muted text. In both themes the Queue
count's hover rectangle hugs the count with equal space on its left and right. Select
Element and Add Pin use the supplied [select icon](../feedback-capture/extension/select-icon.png)
as a current-color mask; there is no plus icon. Palettes: Ink / Hot Pink and Paper / Pink.

Both themes use one solid, outlined frame. There is no frame setting; old Glass preferences
are ignored. Terminal, like Minimal, centers its shortcut below the action buttons.
**Send Queue** copies `/pinpoint` without starting a chat or clearing fixes. It uses the
same animated checkmark as saving a fix. **Almost Done** stays on the website until
**X**, with a compact Soft Surface guide underneath. The pointer fades into the
input's center, clicks, pastes `/pinpoint`, then clicks the circular ↑ control.
Show **Your Agent Session**, a neutral gray dot, a top-right **Paste** capsule
with **⌘ + V** on Mac / **Ctrl + V** on Windows, and two centered instruction
lines ending **“Then press SEND to start the Queue.”** Keep the illustrative send
control at 22.4px, 20% smaller than the initial 28px preview. These are explanatory
visuals, not a real chat input. Reduced motion shows the command without movement.
**Do not show next time** can be reversed in **More settings**.

Tooltips are the native hover tooltips on every control. The status reads "Your local
Queue is connected; agent chat is not checked." when connected, and the recovery advice when offline.
Saved selections of removed palettes or themes move to the nearest remaining one (Vector
and the earlier Minimal move to the new Minimal).

Hovering the Queue count draws the same rounded highlight as the gear; the label is
never underlined. The popup never shows a scrollbar.

The capture panel has a **Voice input** switch below the description, mirrored in
both settings screens. It remembers the choice and automatically starts dictation
on subsequent selections. A small **Finish dictation** control and a non-looping
recording dot indicate microphone use. Starting, recording, transcription, errors,
and completion have explicit live-region status text. Saving is disabled while
dictation is pending, so it cannot discard spoken feedback; the description remains
editable. Errors restore typed-input saving. Voice defaults off; no audio is sent
outside the computer, and no recording is kept after transcription.

Saving a fix shrinks the capture panel around its centre into a small card (a quick
spring, about 300ms) while the form fades out, then plays an animated checkmark (a disc
that zooms in, a drawn tick and one soft ring) and a brief "Fix added to your Queue" before
the card fades away. No "Saved to Queue as …" message is shown.

Motion is one snappy language, defined as shared easing tokens: `--ease-snap`
(`cubic-bezier(.2,.9,.25,1)`, fast out of the gate), `--ease-spring`
(`cubic-bezier(.34,1.56,.64,1)`, a hair of overshoot) and `--ease-out`
(`cubic-bezier(.16,1,.3,1)`). Buttons zoom to 104% on hover and focus and press in to 95%
(70ms); the gear turns, the send arrow nudges and the pin icon tips on hover; the count
pops in when it changes; the capture panel springs open; messages, dialogs, new Queue
cards and views ease in, and removed cards slide out. Everything settles in about 150-300ms,
nothing loops or delays an action, and reduced-motion mode removes all of it, including the
checkmark's animation. No compact popup fetches recent fixes; the count opens the full Queue.

Retired themes (Vector, the earlier studies and every older exploration) are gone. Previously
saved Relay layout indices 1 and 2 migrate to the compact layout while keeping the palette
index. These upgrades never touch fixes. Corrupt or unknown settings still report errors.
New users start with Minimal. Classic is not offered in the picker; its renderer and neutral
Queue tokens remain for explicitly saved legacy settings.

On the Queue page, "Fix removed." and "Fix updated." disappear after three seconds,
screenshots carry no highlight frame (only the selected element is outlined), and
History never shows a focus frame. The storage note is the last line on the page.

Every popup layout uses the same product language: the status reads **Queue
Connected** or **Queue Issue**, and the clipboard action reads **Send Queue**
(icon-only handoff controls expose the same accessible name). The settings gear is
drawn on an exact square, eight-fold symmetric grid; its button is always square.

The shared [design module](../feedback-capture/extension/designs.mjs) owns palette
data, validated selections, color-token mapping, and live popup compositions;
[its stylesheet](../feedback-capture/extension/designs.css) holds the three themes'
geometry and type systems. The core rules above continue to govern
Classic. Supplied wordmarks and icons are unchanged. Supporting, body, and
colored-button text must each measure at least 4.5:1 contrast.
Compact numeric badges show `99+` above 99; their accessible labels and tooltips
retain the exact count. The Queue and handoff continue to include every fix.

The extension persists the current interface/layout/palette locally. Queue color
synchronization uses `/api/appearance` and the local
`Pinpoint/.pinpoint-appearance.json` setting. It does not rename or rewrite fixes.
The capture panel follows palette changes without rebuilding or losing a draft.
Layouts with a Queue preview read actual feedback, never synthetic recents.
Duet reviews the ten most recent fixes in place and retains an explicit route
to the full Queue. Sending copies `/pinpoint` for the user to paste into their existing
agent chat; the agent snapshots the Queue when it processes the command.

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
**Clear History** (beside the History heading, shown only when batches exist)
deletes every batch, snapshot, screenshot and receipt. It takes two confirmations: a
first dialog, then a second step where the word DELETE must be typed before the
final button enables. Escape or Cancel at either step changes nothing, and the API
rejects a request without an explicit confirmation. There is no divider line above the
section; its spacing from the Queue above is kept.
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
not anyone's real reports. The older Pinpoint brand board is historical, not the
source for the current icon or wordmark.
