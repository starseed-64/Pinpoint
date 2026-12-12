# Pinpoint: advanced setup and developer notes

New here? Start with the [README](../README.md). This page keeps the manual steps, the design-system summary and the developer commands.

Pinpoint lives in [starseed-64/Pinpoint](https://github.com/starseed-64/Pinpoint). The launcher is
`Pinpoint.command`, fixes are stored in `Pinpoint/`, the agent command is `/Pinpoint`, and the
Firefox add-on ID is `pinpoint@starseed-64.github.io`. The product used to be called TouchUp; a `TouchUp/`
folder from an older version is moved to `Pinpoint/` automatically.

## Get started

Requires Firefox 140+ or Chrome 127+, Node.js 22.23.4+, and npm 9.6.5+.

```sh
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

Open <http://127.0.0.1:4321/> for your Queue. Keep the server running.
On macOS, `Pinpoint.command` also installs dependencies, packages the extension,
builds the Queue, and guides you through temporary installation when no signed XPI is available.

### Copilot & Antigravity setup

These are instructions for Copilot or Antigravity after the user pastes the README's setup prompt.
Use the current VS Code or Antigravity workspace as the website project. Support both macOS and
Windows; keep paths with spaces safely quoted for the current shell.

1. Check that Node.js 22.23.4+ and npm 9.6.5+ are available. If missing, tell the
   user to install Node.js from <https://nodejs.org/> before continuing.
2. Download the latest **full source kit** from
   <https://github.com/starseed-64/Pinpoint/archive/refs/heads/main.zip>.
   Extract it to a new directory outside the website project. Use the current
   platform's tools (for example, PowerShell's `Invoke-WebRequest` and
   `Expand-Archive` on Windows). Never overwrite or clean an existing project.
   GitHub is the update source, not another local checkout or a cached kit.
3. In the extracted kit, run `npm --prefix feedback-capture ci`, then
   `npm --prefix feedback-capture run build`. Do not use the npm Queue package:
   it is not published yet. If either command fails, report the error.
4. From the **website project root**, run
   `node "<absolute-kit-path>/feedback-capture/scripts/cli.mjs" --local-kit start`
   (in Antigravity, run outside the terminal sandbox if needed to access the
   extracted kit and bind `127.0.0.1:4321`).
   This installs/updates `.github/skills/pinpoint/SKILL.md` (Copilot),
   `.agents/skills/pinpoint/SKILL.md` (Antigravity workspace), and — when
   `~/.gemini/config` exists — `~/.gemini/config/skills/pinpoint/SKILL.md`
   (global Antigravity skill for all projects) and starts the Queue.
   Keep the kit: the installed skill records its absolute local CLI path.
5. Verify `http://127.0.0.1:4321/api/feedback?health=1&details=1`: it must identify
   **Pinpoint**, add-on ID **pinpoint@starseed-64.github.io**, the website project's
   `projectRoot`, `projectGuard: true`, and the kit's current manifest version.
   Never claim readiness from a different project's server. Preserve Queue,
   History, receipts, screenshots, custom skill backups and website edits.
6. If an older Queue is already running on Windows, ask the owning session to
   stop it and retry. Do not kill an unknown process or select a different port.
   On Mac, the CLI can restart only its verified same-project Queue.
7. Tell the user it is ready and to retry the toolbar button. If the skill is not
   discovered in the current chat, start a new chat or explicitly read the
   installed skill. Do not process or clear any existing feedback during setup.
   Chrome users must also turn on **Allow access to file URLs** in Pinpoint's
   Details on `chrome://extensions`; remind them when they use Chrome.

The user installs the signed Firefox XPI (`Pinpoint_v<version>_Firefox.xpi`) separately from
[GitHub Releases](https://github.com/starseed-64/Pinpoint/releases/latest).
Double-click it and confirm **Add** in Firefox; if the file association does not
open Firefox, use **Add-ons and themes → gear → Install Add-on From File…**.
An unsigned ZIP is not a persistent-install XPI.

Chrome users download `Pinpoint_v<version>_Chrome.zip` from the same Release and
unzip it. In `chrome://extensions`, turn on **Developer mode**, choose
**Load unpacked**, select the unzipped folder, then open Pinpoint's **Details** and
turn on **Allow access to file URLs**. Chrome grants local Queue access at install.
Keep the folder: Chrome loads the extension from it. To update, replace the folder
with a newer ZIP and click the reload icon on Pinpoint's card.

### Load the Chrome extension locally

Run `npm --prefix feedback-capture run package:chrome`. It writes the unpacked
extension to `feedback-capture/artifacts/chrome/Pinpoint/` and the ZIP to
`feedback-capture/artifacts/Pinpoint_v<version>_Chrome.zip`. Chrome uses a
service-worker background and `extension/chrome-compat.js`; the Firefox package is
unchanged. Change the Chrome shortcut at `chrome://extensions/shortcuts`.

### Publish to the Chrome Web Store (optional)

Chrome has no separate signing step like Mozilla's. Google signs an extension when
it is published in the Chrome Web Store. Publishing removes the Developer mode
step and adds automatic updates. The **Unlisted** visibility setting keeps it out of
search, so only people with the link can install it.

1. Register once at <https://chrome.google.com/webstore/devconsole> with a Google
   account that has 2-Step Verification. Pay the one-time US$5 developer fee.
2. Build the upload: `npm --prefix feedback-capture run package:chrome`, or use
   `Pinpoint_v<version>_Chrome.zip` from GitHub Releases. Upload the ZIP as-is.
3. Choose **New item**, upload the ZIP, then complete **Store listing**. The
   description, screenshots, promo tiles and URLs are ready in
   [chrome-web-store/](chrome-web-store/LISTING.md).
4. Under **Privacy**, paste the single purpose, permission justifications, data
   answers and privacy policy URL from
   [chrome-web-store/LISTING.md](chrome-web-store/LISTING.md#privacy-practices).
5. Under **Distribution**, choose **Unlisted** (or Public) and all regions, then
   **Submit for review**. Reviews usually take a few days.
6. Once approved, link the store page in the README. Users click **Add to Chrome**,
   then still turn on **Allow access to file URLs** in Pinpoint's Details.
7. For each update, increase `version` in `extension/manifest.json`, rebuild, and
   upload the new ZIP under **Package**. Chrome updates installed copies automatically.

The store assigns a permanent Chrome extension ID. The Queue does not depend on it,
so unpacked and store installs both work with the same Queue.

### Load the Firefox extension locally

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**, then select
   `feedback-capture/extension/manifest.json`.
3. Pin **Pinpoint** in the toolbar.
4. Open your website, choose **Select Element**, and grant local Queue access
   when asked. After granting access, select again to start capture.
5. Click an element, describe the change, and choose **Save to Queue**.
6. Repeat. **Queue (N Fixes)**, below **Select Element**, opens all saved fixes.
   The compact popup has no recent-fix preview or View all link.

The default selection shortcut is **Option + Shift + P** on macOS and
**Alt + Shift + P** on Windows/Linux. Upgrading an earlier Pinpoint release moves
its former default shortcut to P; other custom shortcuts are preserved.

A temporary add-on disappears when Firefox restarts. For persistent installation,
build `Pinpoint_v<version>.zip` with `npm --prefix feedback-capture run package:firefox`,
submit v1.0 as a **new add-on** in [Mozilla Add-ons](https://addons.mozilla.org/developers/),
and install the returned signed XPI. The new stable ID is
`pinpoint@starseed-64.github.io`; do not submit it as an update to an older
Pinpoint/PointFix entry or rename an older signed package.

Firefox treats v1.0 as a separate add-on. Its settings and permissions do not
transfer automatically; grant local Queue access again and disable the older
add-on to avoid duplicate shortcuts. Project Queue files, History, receipts and
screenshots remain unchanged. Update and restart your own verified Queue from
the matching v1.0 source kit; installing the add-on alone does not update it.

### Connect your coding agent

Nothing to install by hand. When the Queue starts, Pinpoint
copies its skill to `.github/skills/pinpoint/SKILL.md` in the **website project**
(an existing custom copy is saved once as `SKILL.previous.md`).

**Send Queue** in the popup or Queue copies `/pinpoint`. Paste it into your existing
project chat and send it. The skill snapshots the current Queue, applies clear fixes, asks about
unclear ones, verifies changes, and removes only completed notes. If copying fails, type the
command yourself. Copying alone does not submit or clear fixes.
The popup checks the local Queue, not a live agent conversation. It shows
recovery instructions for missing access, an unreachable Queue, another service,
a different remembered project, or other errors. Clicking the status retries only;
it cannot start the service. Use the separate access button if Firefox requires
permission. When switching projects, explicitly choose the new Queue.

The popup requests clipboard-write permission to copy the command.
It never reads your clipboard. Technical details: [runtime documentation](../feedback-capture/README.md).

## Use Pinpoint with another website project

On macOS, open `Pinpoint.command` from the kit and choose the website project.
The launcher installs the skill there and offers to restart a verified Queue from
the same kit when needed. For the manual commands above, copy `feedback-capture/`
into the project root first.

Notes and optional screenshots are stored in `Pinpoint/` **inside the website
project**. Add `/Pinpoint/` to that project's `.gitignore` if feedback should remain local.
`FEEDBACK_PROJECT_ROOT` can point the server at a different website project.

New notes use `Fix-<project>-<DD-MM-YYYY>-<NNN>.md`, for example
`Fix-Pinpoint-24-11-2026-001.md`. The project name comes from the website project
folder, not the product name. Spaces become hyphens; Unicode letters and case
are preserved. Numbers start at 001 for each project/local-calendar day and grow
past 999. Removing or clearing fixes never reuses a reserved number. Existing
timestamp-named notes and their screenshots remain readable without renaming.

Only one Queue can use port 4321 at a time. The launcher verifies product,
add-on ID, project, and version; it never stops a different service for you.
The extension checks the product and retained add-on ID. The Queue resolves local
file paths and symlinks before matching them to its project and verifies that the
project has the Pinpoint skill installed. Nested repositories or skills cannot be
mistaken for the parent project. The Queue checks the project ID on extension
requests, so a service change between checking and saving cannot send a fix to a
different project.

An HTTP/HTTPS address, including `localhost`, cannot automatically prove which filesystem
project serves it, so unlisted web pages stay inactive in the extension. To allow
Pinpoint on a project's `http://` or `https://` URLs (such as `http://localhost:3000` or
a deployed site), create `.pinpoint-sites.json` at the project root with a JSON array of
allowed origins (for example `["http://localhost:3000", "https://your-app.example.com"]`,
or `{ "origins": [...] }`). Both the allowlisted origin and a valid installed Pinpoint
skill are required for matching. The skill file
does not prove Copilot has loaded the skill. Only one project's Queue can run on
port 4321; switch the running Queue before working on another project. An older
Queue must be rebuilt and restarted before automatic file and site matching is available.

If you still see the old name or colors, open `Pinpoint.command`, select the
website project and approve the restart if prompted, then refresh
<http://127.0.0.1:4321/>. Installing the extension ZIP does **not** replace the
separately running Queue server. This kit keeps its existing `Pinpoint/` notes;
feedback belonging to the original Pinpoint project remains untouched.

## The Pinpoint design system

The [styleguide](STYLEGUIDE.md) describes the current interface:

- **Minimal** uses a narrow count-first popup and pink accents.
- **Terminal** uses a compact green, monospace interface with page and Queue context.
- Both interfaces offer light and dark colors with one fixed, solid frame.
  Choose them under **Settings → Themes**; the Queue follows the selected appearance.
- **Add Pin** starts visual selection, with a pin cursor and a 25%-opacity highlight.
- **Send Queue** copies the command; paste it into the current agent chat.
  **Almost Done** stays on the website until **X**. Its Soft Surface animation
  shows click → paste → **SEND**, using **⌘ + V** on Mac or **Ctrl + V** on Windows.
  **Do not show next time** is reversible in **More settings**.
- The popup reports local Queue issues and gives recovery steps; it does not check agent-chat connectivity.

The capture form sits beside the selected element, choosing another side when
space is tight, and follows scrolling and resizing. In small viewports it stays
inside the window and scrolls internally. The original screenshot framing is
retained; screenshots are taken before the form or translucent highlight appears.
Earlier release archives are preserved.

<p>
  <img src="images/popup-minimal-current.png" alt="Minimal popup" width="232">
</p>

![The Pinpoint Queue with example fixes](images/queue-current.png)

The full-page Queue retains editing, categories, screenshots, removal, and the
explicit clear-confirmation dialog. Feedback is entered beside the selected page
element rather than duplicated inside the popup.

## For developers

The Queue package is released separately to npm so the Pinpoint skill can start
it from the current workspace:

1. Add an npm publish token as the repository Actions secret `NPM_TOKEN`.
2. Ensure `feedback-capture/package.json` and `extension/manifest.json` have the
   same version.
3. Push a tag named `queue-v<version>` (for example, `queue-v0.1.38`).

The publishing workflow runs the unit tests, builds the server package, checks
the tag/version match, and publishes it publicly. Until that package is
published, users need the full source kit; once its skill is installed, Copilot
can start the Queue using that kit.
Once published, install the Firefox add-on and copy
`feedback-capture/skills/pinpoint/SKILL.md` into the website project's
`.github/skills/pinpoint/SKILL.md`, then ask Copilot to start Pinpoint. The
skill launches the latest package from that project. Windows supports starting
a stopped Queue; it will not automatically stop an older running Queue.

```sh
npm --prefix feedback-capture run dev          # Live reload on localhost
npm --prefix feedback-capture test             # API, capture, launcher, packaging
npm --prefix feedback-capture run check        # Astro / TypeScript
npm --prefix feedback-capture run test:browser # Build + isolated Firefox UI tests
npm --prefix feedback-capture run lint:firefox
npm --prefix feedback-capture run package:firefox
```

Install Playwright Firefox if the browser runner reports that it is missing:

```sh
cd feedback-capture
npx playwright install firefox
npm run icons:generate
```

The original supplied PNGs are kept in `feedback-capture/assets/branding/`.
`icons:generate` trims only transparent wordmark padding, copies the supplied
48px/96px icons unchanged, and generates 16px/32px/128px icons from the master
without stretching it. It does not change the extension version.

See the [runtime documentation](../feedback-capture/README.md) for storage, API,
testing, signing, and launcher details.

## Privacy and project independence

The extension sends notes only to the loopback Queue at `127.0.0.1:4321`.
It does not send website content to a remote service. **Send Queue** copies a short
command; your coding agent reads the local notes under its own permissions after you send it.

The v1.0 release starts a new add-on identity, `pinpoint@starseed-64.github.io`.
Earlier releases remain in Git history, but their signed packages belong to
their original add-on IDs. Submit v1.0 to a new Mozilla entry, not an older
Pinpoint/PointFix entry. The brand name and supplied artwork have not been
independently trademark-cleared.
