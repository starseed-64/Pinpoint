# Pinpoint

## Live design studio

Open `/design` to compare the **two final themes: Minimal and Terminal (a retro green
terminal)**. Minimal centers a very large count above **Add Pin** and **Send Queue** side
by side. Terminal follows the compact reference: a large count beside "in your current
Queue", the agent status, the page title and the shortcut (plain text), with two actions
underneath.
Settings also offer a **Frame**: the crisp *Outline* or a borderless, frosted *Glass* with a
soft glow and a glossy highlight.
Controls use quick, springy zooms on hover, focus and press; reduced-motion
preferences disable them. Select Element uses the supplied select icon, and saving a
fix plays a checkmark confirmation.

Each theme offers dark and bright palettes. The earlier studies have been removed.
New users start with Minimal. Old Relay layouts migrate to the compact
layout without changing their palette index; retired themes, including Vector, recover to Minimal.
Saved Classic settings remain readable for compatibility.
Choose **Settings → Themes → Interface / Color theme / Frame** in the
popup or full settings page.

Open **`/logos`** for twenty original pin-inspired Pinpoint logo concepts.
Compare dark, bright, and monochrome previews, inspect actual-size icons, and
download self-contained vector wordmarks and marks as SVGs. This is a separate
identity exploration; the current product logo is not replaced.

To experiment without adding fixes to your project's Queue, build once and run
the studio with a separate feedback root:

```sh
npm run build
PORT=4322 FEEDBACK_PROJECT_ROOT=/absolute/path/to/playground-project npm start
```

Visit `http://127.0.0.1:4322/design`. The live picker works on the included test
page and saves real Markdown fixes to that address's Queue. Browser-wide picking,
tab screenshots, and browser shortcuts require the Firefox add-on. Queue and
capture colors follow the selected palette. “Send Queue To Agent” saves an
immutable local snapshot and opens VS Code's agent chat with the request filled
in (see *One-click handoff* below); if VS Code cannot be opened it copies the
same request instead.

## One-click handoff

**Send Queue To Agent** (popup, Queue page and History rollback) posts to
`/api/handoff`. The Queue server then:

1. saves the batch (or records the rollback request),
2. installs or refreshes `.github/skills/pinpoint/SKILL.md` in the website project
   (`src/lib/agent.ts`; a custom copy is saved once as `SKILL.previous.md`),
3. runs `code <project>` and `code chat --reuse-window --mode agent --add-file <skill> "<request>"`.

If any step cannot run, the UI copies the same request (`/Pinpoint batch <id>`
plus read-and-follow instructions) and says so. Set `PINPOINT_CODE_COMMAND` to
use a different `code` binary and `PINPOINT_CODE_DELAY_MS` to change the 1500 ms
wait between opening the folder and starting the chat. Tests always point these at a fake.

The endpoint accepts requests only from loopback hosts and from extension or
same-host origins, so other websites cannot trigger a launch.

## Queue previews and History Fixes

The Queue shares the finalists' rounded surfaces, type, colors, buttons, handoff
icon, and reduced-motion-aware micro animations. Screenshot previews are at
most **420 x 240 CSS pixels**, preserve their aspect ratio, and open the full
original image when clicked. New captures store normalized selection bounds in
a private ancillary PNG chunk; the Queue draws the outline using the current
theme's highlight, without recoloring screenshot pixels. Existing PNGs without
selection metadata are labeled legacy captures and keep their original baked
outline. Recapture those to enable adaptive outlines.

**History**, beside the submission button, jumps to **History Fixes** at the
bottom. Submitted notes, page context, and screenshots survive removal or
clearing of the live Queue in `Pinpoint/.pinpoint-history/`. Repeated submission
of an identical current batch reuses its history entry.

Rollback is **agent-assisted**, not an automatic Git reset. Every copied handoff
points the agent to the included [Pinpoint workflow](./skills/pinpoint/SKILL.md)
and states its batch/rollback scope. Install that skill in the target agent as
well if explicit slash-command registration is required.
The agent records before/after source snapshots per approved fix with
`scripts/history.mjs begin` and `complete`. Only then does History label it
**Applied** and enable batch or single-fix rollback. Clicking rollback opens the agent chat
with a scoped rollback request (copied instead if VS Code is unavailable); the agent undoes only those
recorded differences, preserving the rest of the batch and unrelated work.
It marks the fix rolled back only after verification. Missing receipts or
overlapping later edits must be explained, never guessed away.

The receipt helper supports existing dirty worktrees and new/deleted source
files. It refuses secret/environment files, Git internals, `Pinpoint/` storage,
symlink traversal, and source files above 4 MB. A filesystem write lock
serializes the local server and agent helper. A crashed writer leaves a visible
busy error rather than risking lost history; stop both writers before removing
the reported `.write-lock`. History is local and is not deleted by Clear Queue.

The standalone kit setup and reuse instructions are in the [project README](../README.md). This folder contains the local Pinpoint application and Firefox extension. Everything carries the Pinpoint name: the `Pinpoint.command` launcher, the `Pinpoint/` feedback folder, the `/Pinpoint` skill command and the add-on ID. A `TouchUp/` folder from an earlier version is moved to `Pinpoint/` automatically the next time the Queue or launcher starts.

## Double-click Launcher (macOS)

Double-click `../Pinpoint.command` from the kit root. It installs locked dependencies if needed, creates or refreshes the Pinpoint Firefox package, builds Pinpoint when sources change, and starts its production server in Firefox. Node.js 22.23.4 or newer and npm 9.6.5 or newer are required. Keep the Terminal window it opens running while you use Pinpoint; press **Ctrl+C** there to stop the server.

The launcher checks `/api/feedback?health=1` before reusing a Queue and before opening a newly started one. The response identifies `app: "Pinpoint"`, `extensionId: "pinpoint-ui-feedback@local"`, its manifest version, and a SHA-256 identifier of the resolved feedback folder, not its raw path. This is a project/version-matching check, not authentication. `FEEDBACK_PROJECT_ROOT` is included in that identity; relative values resolve from `feedback-capture/`. A different add-on, project, service, or outdated build on port 4321 causes the launcher to stop with instructions rather than open the wrong Queue. The launcher always starts on port 4321 to match the extension, even if `PORT` is set in its environment.

The current package is `artifacts/Pinpoint_v0.1.25.zip`. It finishes the rename from TouchUp: the launcher, notes folder, agent skill and command, and add-on ID are all Pinpoint now, with an automatic move of an old `TouchUp/` folder. (0.1.24) retires Vector (Tally is now Minimal), shows the shortcut as plain text, adds a borderless frosted Glass frame, snappier micro-animations, and a double-confirmed Clear History; and (0.1.23) keeps each agent chat named like its History entry by renaming it through the local agent host, and (0.1.21) worded the chat request so VS Code keeps the History name as its title, and (0.1.20) names each agent chat like its History entry, and (0.1.19) clears the "Opened your coding agent" confirmation after 3 seconds, and earlier (0.1.18) fine-tuned the Vector, Terminal and Tally spacing: the count is sized to the text beside it, the label and shortcut spacing, Tally's hover area, "in Queue", shortcut tone and button height. There is no bundled signed XPI. Load `extension/manifest.json` temporarily through Firefox's `about:debugging`, or submit this version through the existing Pinpoint Mozilla entry for persistent installation. The retained add-on ID is `pinpoint-ui-feedback@local`, not the original Pinpoint/PointFix ID.

When the signed XPI is missing or outdated, the launcher opens the Mozilla Add-ons developer page and reveals the current ZIP. Submit it as an unlisted update, download the signed XPI into `feedback-capture/artifacts/`, then run `Pinpoint.command` again. The launcher names new packages `Pinpoint_v<version>.xpi` without changing their bytes or signatures; historical Pinpoint manifests keep their old prefix. It reveals the current XPI for installation through Firefox's Add-ons Manager. Each changed extension release needs an increasing manifest version, new signing, and installation; this does not require Mac admin rights.

## Use Pinpoint

1. From the project root, install dependencies once, then start Pinpoint whenever you use it. Keep the server running:

```bash
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

2. Package the Firefox add-on:

```bash
npm --prefix feedback-capture run package:firefox
```

This creates `feedback-capture/artifacts/Pinpoint_v<version>.zip`, with `<version>` read directly from `extension/manifest.json`. The launcher uses the same filename automatically. Each manifest version gets its own ZIP; rebuilding that version updates only its matching ZIP.

Returned signed packages use `Pinpoint_v<version>.xpi`, with the version read from the XPI itself. Packaging and the launcher name downloaded XPIs automatically; run `npm --prefix feedback-capture run name:firefox` to name them independently. Conflicting signed packages with the same version are reported instead of overwritten.

3. For a permanent install in regular Firefox, submit that ZIP as an **unlisted** add-on at <https://addons.mozilla.org/developers/> and download the signed XPI. Mozilla signing is required for each release; the developer account is a one-time setup, not a macOS admin install.

4. In Firefox 140 or newer, open `about:addons`, open the gear menu, and choose **Install Add-on From File…**. Select the signed XPI. Pin Pinpoint to the toolbar. Open its **Preferences** to grant Queue access, manage themes, and change shortcuts. The default is **Option + Shift + P** on macOS, **Alt + Shift + P** elsewhere; upgrades migrate the former default T shortcut without replacing other custom shortcuts.

5. Open the website you want to report. Press the shortcut shown by Pinpoint to start selecting immediately, or click its toolbar icon and choose **Select Element**.

6. Click the target element without activating it. The capture form opens beside it, with a non-interactive 25%-opacity pink rectangle highlighting the active target. It follows page/nested scrolling and resizing, avoids covering the target when space allows, and stays within small viewports with internal scrolling. Describe the desired change and choose **Save to Queue**. Repeat for each report. Press Escape to cancel. **Queue (N Fixes)** below **Select Element** opens the full Queue; recent-fix previews and View all are removed.

7. Review saved fixes in the Queue at <http://127.0.0.1:4321/>. Returning focus refreshes the list and theme. Markdown files remain in `Pinpoint/` at the project root; multiline descriptions and blank lines are retained.

   The optional category dropdown adds a **Type** line (`Layout`, `Text`, `Media`, `Interaction` or `Performance`). The Queue retains this dropdown when editing. **More settings…** controls screenshots, opening the Queue after saving, and tooltip delay. Screenshots are on by default and share the note's full stem with a `.png` extension (PNG only, up to 4 MB), at a fixed scale with a pink outline. The Queue displays them at half their pixel size. Removing or clearing fixes deletes their screenshots too.

8. Choose **Send Queue To Agent** in either UI. Pinpoint opens your project in VS Code and starts an agent chat with the request and skill attached, so there is nothing to paste. If VS Code or its `code` command is missing, the same request is copied for pasting. The compatible `pinpoint` skill applies every clear fix without asking (it asks only when a fix is truly unclear), runs focused checks, and deletes only completed notes. The handoff always starts a new chat; it cannot continue an existing conversation. The new chat is named after the batch in History (for example "Pinpoint: Dec 2, 2026, 11:25 AM"): the request starts with that name, and for about 45 seconds after sending, the Queue asks VS Code's local agent host (`code agent endpoints`, over its authenticated local socket) to apply the name ("Pinpoint: " plus the History heading, e.g. "Pinpoint: Dec 2, 2026, 2:48 PM") like a manual rename, so VS Code's generated title cannot replace it. If the host is not reachable, VS Code keeps its own title.

   **Skip the permission prompts (one-time setup).** VS Code asks before running each terminal command, and Pinpoint cannot change that for a chat it opens. Add this rule once under `chat.tools.terminal.autoApprove` in your VS Code *user* settings, which approves only Pinpoint's receipt helper (whether the kit sits in your project or runs from its own folder) and nothing chained after it:

   ```json
   "/^(?:FEEDBACK_PROJECT_ROOT=\"[^\"$`\\\\]*\" )?node (?:(?:\\.\\/)?feedback-capture\\/scripts\\/history\\.mjs|\"[^\"$`\\\\]*\\/scripts\\/history\\.mjs\") (?:inspect|submit|begin|complete|reverted)(?: [A-Za-z0-9_.\\/ \"-]*)?$/": true
   ```

   **Model and permissions for the new chat.** `code chat` cannot pass either, so a Pinpoint chat starts from VS Code's defaults for new chats, not from whatever your current chat uses. Set them once in your VS Code user settings, for example `"chat.defaultModel": "GPT-6 Luna"` and `"chat.defaultConfiguration": { "mode": "interactive", "approvals": "allowAll" }`. These apply to every new chat in VS Code, not just Pinpoint's.

   To approve everything in every new chat instead, set `chat.defaultConfiguration` to `{ "mode": "autopilot", "approvals": "allowAll" }`; that applies to all your VS Code chats, not just Pinpoint's. The main popup's **Agent is Connected / Agent is Offline** indicator means the local Queue was checked, not that an agent chat is connected. Hover or keyboard-focus it for recovery instructions; click to retry or allow local access. Queue/selection connection failures update this single indicator without duplicate banners.

Themes are available only in extension settings: **Dark** (the pink default),
**Light**, and **Ember**. The Queue follows the saved choice without a picker.
Legacy Cyberpunk (`glass`) preferences normalize to Dark. Opening the extension
reads the shared saved theme instead of overwriting it with a stale browser
preference. Offline or mismatched services produce visible synchronization errors.

An extension ZIP updates only the extension. If the Queue still shows old
branding, stop the old server and start `Pinpoint.command` from this kit. Verify
both `app` and `extensionId` in health: the original project may also be named
Pinpoint. Existing Pinpoint notes stay in place; the original project's feedback
is not automatically imported.

## Fix filenames

New notes use `Fix-<project>-<DD-MM-YYYY>-<NNN>.md`, for example
`Fix-Pinpoint-24-11-2026-001.md`. The project is the basename of the resolved
`FEEDBACK_PROJECT_ROOT` (the host project root by default). Its filename-safe
slug retains case and Unicode letters/numbers, replaces spaces and unsafe
characters with hyphens, and is limited to 40 code points for portable paths.
The date uses the server's local calendar at creation.

Numbers start at 001 each project/day, grow beyond three digits, and are reserved
in `.pinpoint-sequences.json` before exclusive note creation. In-process saves
share the existing mutation lock; an exclusive-write collision advances the
number without overwriting a file. Deleting individual notes, clearing the
Queue, or restarting the server never resets reserved numbers. Failed writes
can leave gaps. Do not remove the counter file when processing feedback.

Existing timestamp/legacy notes and screenshots remain valid and are not renamed.
New notes sort by their preserved file time (numeric filenames break ties);
legacy timestamp names retain their original ordering. Edits do not reorder
notes. Do not lexically sort DD-MM-YYYY filenames to infer creation order.

Install dependencies once per project with `npm --prefix feedback-capture ci`. The Queue is local to your machine at `127.0.0.1:4321`. Use `npm --prefix feedback-capture run dev` for development with live reload.

Run `npm --prefix feedback-capture test`, `npm --prefix feedback-capture run check`, and `npm --prefix feedback-capture run lint:firefox` before rebuilding a changed release. Packaging uses the locked `web-ext` version rather than downloading the latest tool on each run.

## Browser Regression Tests

Install Playwright's dedicated Firefox browser once after installing npm dependencies:

```bash
npm --prefix feedback-capture exec -- playwright install firefox
npm --prefix feedback-capture run test:browser
```

The browser command builds the Queue, then runs Node's test runner against headless Firefox on an ephemeral loopback port with temporary feedback storage. It covers selection, screenshot saving, retry behavior, Queue refresh/edit/removal, compact popup counts and handoff, settings, theme/logo synchronization, header spacing, and removal hover styling. Test contexts, server connections, and report folders are cleaned up afterward; your normal Queue and Firefox profile are not used.

The tests load the actual capture/background scripts with mocked WebExtension APIs. The fixed collector URL is mapped to the isolated server, and the harness retains the closed shadow root without opening it. Focus events are dispatched explicitly in headless Firefox. These tests do not cover OS-level focus, actual toolbar injection, permission prompts, native shortcut registration, signing, or installation. `npm test` also covers shortcut-upgrade decisions, API/storage behavior, packaging, and launcher identity checks.

## Reuse In Another Project

Copy the `feedback-capture/` folder and `Pinpoint.command` into the target project's root. The skill installs itself into `.github/skills/pinpoint/SKILL.md` whenever the Queue starts or a batch is sent (an existing custom copy is kept as `SKILL.previous.md`). Run the launcher there to install dependencies and start the inbox. Reports are written to `Pinpoint/` next to the launcher. Add `/Pinpoint/` to the target project's `.gitignore` if notes should stay local. To save notes somewhere else, set `FEEDBACK_PROJECT_ROOT` to the target project directory before starting the server.

The `/pinpoint` Copilot skill can be installed in the user profile to work across projects. It processes notes as a batch, asks about ambiguous items before editing, and follows the current project's conventions.

The portable skill is bundled at `feedback-capture/skills/pinpoint/SKILL.md` and installs to `.github/skills/pinpoint/SKILL.md`. It documents the compact note schema, conditional page context, ambiguity handling, and privacy boundaries.

The collector binds only to `127.0.0.1:4321`; the extension posts feedback only to that local address.

The feedback API accepts JSON bodies up to 16,000 UTF-8 bytes, including metadata, and descriptions up to 5,000 characters. It counts streamed body bytes independently of `Content-Length` and returns HTTP 413 when the byte limit is exceeded, without saving a note.

Targets retain the selected element's `data-testid` when available. Otherwise they preserve the nearest ancestor test ID and complete relative selector, or the full captured selector, with accessible labels added without losing ancestor or positional context.

Page-metadata rewrites use same-directory temporary files and atomic replacement for existing notes and the page index, preserving access permissions and cleaning up temporary files on handled failures. Rewrites run sequentially within the inbox queue so a failed operation cannot leave background rewrites running after the queue advances. This is per-file atomicity, not a transaction or a guarantee against power loss. A failed synchronization can leave a newly saved note and some updated metadata behind; the API returns an explicit error, and the next successful inbox mutation resynchronizes page context.