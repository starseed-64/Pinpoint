# Pinpoint

Voice input is not currently available in the add-on.

## Live design studio

Open `/design` to compare the **two final themes: Minimal and Terminal (a retro green
terminal)**. Minimal centers a very large count above stacked **Add Pin** and **Send Queue**
buttons in a narrow popup. Terminal follows the compact reference: a large count beside "in your current
Queue", the local Queue status and the page title, with two actions underneath and the
shortcut centered below them, like Minimal. Both use one solid frame; there is no frame setting.
Controls use quick, springy zooms on hover, focus and press, with a gentle
icon zoom on Add Pin and Send Queue; reduced-motion
preferences disable them. Select Element uses the supplied select icon, and saving a
fix plays a checkmark confirmation.

Each theme offers dark and bright palettes. The earlier studies have been removed.
New users start with Minimal. Old Relay layouts migrate to the compact
layout without changing their palette index; retired themes, including Vector, recover to Minimal.
Saved Classic settings remain readable for compatibility.
Choose **Settings → Themes → Interface / Color theme** in the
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
capture colors follow the selected palette. “Send Queue” copies
`/pinpoint` for pasting into your current agent chat.

## Handoff

The extension popup and Queue page's **Send Queue** copy `/pinpoint`. Paste and send
it in your existing project's agent chat; the skill snapshots the current Queue
when it processes the command. No chat opens and no batch is saved by copying
alone. If clipboard access fails, type `/pinpoint` instead. Do not clear the
Queue before the agent processes it.
Successful copying shows **Almost Done** on the website, with the Soft Surface
animation: click the Agent Session input, paste `/pinpoint`, and press **SEND**.
The shortcut automatically uses **⌘ + V** on Mac and **Ctrl + V** on Windows.
The instruction stays in two centered lines, and reduced motion shows a static
command instead. The popup stays visible until you close
it with **X**. **Do not show next time** hides future Send Queue popups for this
project; turn **Show Send Queue instructions** back on in **More settings** to
restore them. Reset all settings also restores these instructions. The command
is still copied when the popup is hidden.

History rollback adds a scoped request to the Queue without opening an agent
or changing code. Paste `/pinpoint` into your session when you are ready to
process it alongside your other fixes.

## Queue previews and History

The Queue shares the finalists' rounded surfaces, type, colors, buttons, handoff
icon, and reduced-motion-aware micro animations. Screenshot previews are at
most **420 x 240 CSS pixels**, preserve their aspect ratio, and open the full
original image when clicked. New captures store normalized selection bounds in
a private ancillary PNG chunk; the Queue draws the outline using the current
theme's highlight, without recoloring screenshot pixels. Existing PNGs without
selection metadata are labeled legacy captures and keep their original baked
outline. Recapture those to enable adaptive outlines.

**History**, beside the submission button, jumps to **History** at the
bottom. Submitted notes, page context, and screenshots survive removal or
clearing of the live Queue in `Pinpoint/.pinpoint-history/`. Repeated submission
of an identical current batch reuses its history entry.

Rollback is **agent-assisted**, not an automatic Git reset. Every copied handoff
points the agent to the included [Pinpoint workflow](./skills/pinpoint/SKILL.md)
and states its batch/rollback scope. Install that skill in the target agent as
well if explicit slash-command registration is required.
The agent records before/after source snapshots per approved fix with
`scripts/history.mjs begin` and `complete`. Only then does History label it
**Applied** and enable batch or single-fix rollback. Clicking rollback adds a
scoped fix to the Queue. When processed, the agent undoes only those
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

Double-click `../Pinpoint.command` from the kit root and choose the website project. It installs locked dependencies if needed, creates or refreshes the Pinpoint Firefox package, builds Pinpoint when sources change, and starts its production server in Firefox. Node.js 22.23.4 or newer and npm 9.6.5 or newer are required. Keep the window it opens running while you use Pinpoint.

The launcher checks `/api/feedback?health=1` before reusing a Queue and before opening a newly started one. The response identifies `app: "Pinpoint"`, `extensionId: "pinpoint@starseed-64.github.io"`, its manifest version, and a SHA-256 identifier of the resolved feedback folder, not its raw path. This is a project/version-matching check, not authentication. `FEEDBACK_PROJECT_ROOT` is included in that identity; relative values resolve from `feedback-capture/`. For a different project or outdated Queue, the launcher offers a restart only after checking that the listening process belongs to the same kit and user; it leaves unrecognized services alone. The launcher always starts on port 4321 to match the extension, even if `PORT` is set in its environment.

The extension requests additional local connection details with `health=1&details=1`.
For trusted local requests, this includes the resolved project root and kit directory.
The Queue automatically matches real local files within its project when that project
has the Pinpoint skill installed; symlink escapes and nested projects are excluded.
Extension requests include the expected project ID, which the Queue checks again at
request time. An older Queue must be rebuilt and restarted before matching works.

HTTP/HTTPS addresses, including `localhost`, cannot automatically prove which filesystem project serves them, so unlisted websites remain inactive. To enable Pinpoint on a project's dev server or deployed web URLs, add a `.pinpoint-sites.json` file in `<projectRoot>` containing an array of allowed origins (for example `["http://localhost:3000", "https://your-app.example.com"]`, or `{ "origins": [...] }`); the Queue matches those origins only when the project also has a valid Pinpoint skill installed. Skill installation does not prove Copilot has loaded
the skill. Only one Queue can run on port 4321; the Firefox extension itself cannot start or switch it. The
Copilot skill can launch the Queue through the Pinpoint npm package when that
package is published. Project identifiers protect against accidental mismatches,
not a malicious local service.

The source version is **1.0.1** (v1.0.1). It includes the publishable `@starseed-64/pinpoint-queue` CLI, which can start or safely update the Queue for the current project when Copilot handles `/pinpoint`. This package has **not been published yet**; the [one-paste Copilot setup](../README.md#install) uses the latest full source kit from GitHub instead. Its installed skill uses the kit's local CLI. Publishing requires the repository's `NPM_TOKEN` Actions secret and a matching `queue-v1.0.1` tag. The Firefox add-on ZIP is unsigned; load `extension/manifest.json` temporarily through Firefox's `about:debugging`, or submit it as a **new add-on** on Mozilla for persistent installation. A signed XPI must be uploaded separately to GitHub Releases. The new stable add-on ID is `pinpoint@starseed-64.github.io`.

Firefox treats v1.0 as a separate add-on: settings and permissions do not transfer automatically. Disable the older add-on to avoid duplicate shortcuts and grant local Queue access again. Your project's Queue, History, receipts and screenshots stay intact; update and restart the Queue from the matching source kit separately.

The npm Queue stores optional voice tools and models in `~/.cache/pinpoint/voice`, outside npm's replaceable package cache. The full-kit voice setup stays in its own `.voice` directory; switching to the npm Queue requires a separate voice setup. After the full-kit skill is installed, Copilot can set up its voice tools too.

When the signed XPI is missing or outdated, the launcher offers temporary installation through Firefox's debugging page and reveals `extension/manifest.json`. For permanent installation, submit v1.0 as a new unlisted Mozilla add-on; later releases update that new entry. Download the signed XPI into `feedback-capture/artifacts/`, then run `Pinpoint.command` again. Keep older add-on XPIs outside this directory: they have a different identity and must not be renamed as v1.0. The launcher names new packages `Pinpoint_v<version>_Firefox.xpi` without changing their bytes or signatures. It reveals the current XPI for installation through Firefox's Add-ons Manager. Each changed extension release needs an increasing manifest version, new signing, and installation; this does not require Mac admin rights.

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

Returned signed packages use `Pinpoint_v<version>_Firefox.xpi`, with the version read from the XPI itself. Packaging and the launcher name downloaded XPIs automatically; run `npm --prefix feedback-capture run name:firefox` to name them independently. Conflicting signed packages with the same version are reported instead of overwritten. For Chrome, run `npm --prefix feedback-capture run package:chrome` to build `feedback-capture/artifacts/Pinpoint_v<version>_Chrome.zip` and the unpacked folder at `feedback-capture/artifacts/chrome/Pinpoint/`.

3. For a permanent install in regular Firefox, submit that ZIP as an **unlisted** add-on at <https://addons.mozilla.org/developers/> and download the signed XPI. Mozilla signing is required for each release; the developer account is a one-time setup, not a macOS admin install.

4. In Firefox 140 or newer, open `about:addons`, open the gear menu, and choose **Install Add-on From File…**. Select the signed XPI. Pin Pinpoint to the toolbar. Open its **Preferences** to grant Queue access, manage themes, and change shortcuts. The default is **Option + Shift + P** on macOS, **Alt + Shift + P** elsewhere; upgrades migrate the former default T shortcut without replacing other custom shortcuts.

5. Open the website you want to report. In the popup, link it to the running Queue if prompted and confirm the displayed project path. Once linked, press the shortcut shown by Pinpoint or click **Select Element**. The pointer changes to the Pinpoint target while selection is active and returns to normal after selection or cancellation.

6. Click the target element without activating it. The capture form opens beside it, with a non-interactive 25%-opacity pink rectangle highlighting the active target. It follows page/nested scrolling and resizing, avoids covering the target when space allows, and stays within small viewports with internal scrolling. Describe the desired change and choose **Save to Queue**. Repeat for each report. Press Escape to cancel. **Queue (N Fixes)** below **Select Element** opens the full Queue; recent-fix previews and View all are removed.

7. Review saved fixes in the Queue at <http://127.0.0.1:4321/>. Returning focus refreshes the list and theme. Markdown files remain in `Pinpoint/` at the project root; multiline descriptions and blank lines are retained.

   The optional category dropdown adds a **Type** line (`Layout`, `Text`, `Media`, `Interaction` or `Performance`). The Queue retains this dropdown when editing. **More settings…** controls screenshots, opening the Queue after saving, and tooltip delay. Screenshots are on by default and share the note's full stem with a `.png` extension (PNG only, up to 4 MB), at a fixed scale with a pink outline. The Queue displays them at half their pixel size. Removing or clearing fixes deletes their screenshots too.

8. In the extension or Queue, choose **Send Queue**, then paste and send `/pinpoint` in your existing project's agent chat. The skill snapshots the current Queue, applies clear fixes, asks about unclear ones, runs focused checks, and deletes only completed notes. Copying alone does not submit or clear fixes.

   **Skip the permission prompts (one-time setup).** VS Code may ask before running terminal commands. Add this rule once under `chat.tools.terminal.autoApprove` in your VS Code *user* settings, which approves only Pinpoint's receipt helper (whether the kit sits in your project or runs from its own folder) and nothing chained after it:

   ```json
   "/^(?:FEEDBACK_PROJECT_ROOT=\"[^\"$`\\\\]*\" )?node (?:(?:\\.\\/)?feedback-capture\\/scripts\\/history\\.mjs|\"[^\"$`\\\\]*\\/scripts\\/history\\.mjs\") (?:inspect|submit|begin|complete|reverted)(?: [A-Za-z0-9_.\\/ \"-]*)?$/": true
   ```

   The popup reports the local Queue connection, not an agent chat. When it cannot connect, visible recovery instructions explain the failure. Clicking the status retries only; it cannot start the service. Allow localhost access separately when requested. An unreachable Queue may be stopped or blocked; check its Terminal before restarting it.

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

Install Playwright's dedicated Firefox and Chromium browsers once after installing npm dependencies:

```bash
npm --prefix feedback-capture exec -- playwright install firefox chromium
npm --prefix feedback-capture run test:browser
```

The browser command builds the Queue, then runs Node's test runner against headless Firefox on an ephemeral loopback port with temporary feedback storage. It covers selection, screenshot saving, retry behavior, Queue refresh/edit/removal, compact popup counts and handoff, settings, theme/logo synchronization, header spacing, and removal hover styling. Test contexts, server connections, and report folders are cleaned up afterward; your normal Queue and Firefox profile are not used.

The tests load the actual capture/background scripts with mocked WebExtension APIs. The fixed collector URL is mapped to the isolated server, and the harness retains the closed shadow root without opening it. Focus events are dispatched explicitly in headless Firefox. These tests do not cover OS-level focus, actual toolbar injection, permission prompts, native shortcut registration, signing, or installation. `npm test` also covers shortcut-upgrade decisions, API/storage behavior, packaging, and launcher identity checks.

`tests/browser/chrome.test.mjs` loads the real Chrome package (`npm run package:chrome`) in headless Chromium against its own Queue: service-worker startup, the Chrome API adapter, selection, saving a fix with its screenshot, message errors and the file-access guidance. Automation cannot click the toolbar icon, so its temporary copy uses host access instead of `activeTab`.

## Reuse In Another Project

On macOS, open `Pinpoint.command` from the kit and choose the target project. The skill installs itself into `.github/skills/pinpoint/SKILL.md` when the Queue starts, and reports are written to `Pinpoint/` in that project. Add `/Pinpoint/` to the target project's `.gitignore` if notes should stay local. For manual starts, set `FEEDBACK_PROJECT_ROOT` to the target project directory before starting the server.

The `/pinpoint` Copilot skill can be installed in the user profile to work across projects. It processes notes as a batch, asks about ambiguous items before editing, and follows the current project's conventions.

The portable skill is bundled at `feedback-capture/skills/pinpoint/SKILL.md` and installs to `.github/skills/pinpoint/SKILL.md`. It documents the compact note schema, conditional page context, ambiguity handling, and privacy boundaries.

The collector binds only to `127.0.0.1:4321`; the extension posts feedback only to that local address.

The feedback API accepts JSON bodies up to 16,000 UTF-8 bytes, including metadata, and descriptions up to 5,000 characters. It counts streamed body bytes independently of `Content-Length` and returns HTTP 413 when the byte limit is exceeded, without saving a note.

Targets retain the selected element's `data-testid` when available. Otherwise they preserve the nearest ancestor test ID and complete relative selector, or the full captured selector, with accessible labels added without losing ancestor or positional context.

Page-metadata rewrites use same-directory temporary files and atomic replacement for existing notes and the page index, preserving access permissions and cleaning up temporary files on handled failures. Rewrites run sequentially within the inbox queue so a failed operation cannot leave background rewrites running after the queue advances. This is per-file atomicity, not a transaction or a guarantee against power loss. A failed synchronization can leave a newly saved note and some updated metadata behind; the API returns an explicit error, and the next successful inbox mutation resynchronizes page context.