# Pinpoint: advanced setup and developer notes

New here? Start with the [README](../README.md). This page keeps the manual steps, the design-system summary and the developer commands.

Pinpoint lives in [starseed-64/Pinpoint](https://github.com/starseed-64/Pinpoint). The launcher is
`Pinpoint.command`, fixes are stored in `Pinpoint/`, the agent command is `/Pinpoint`, and the
Firefox add-on ID is `pinpoint-ui-feedback@local`. The product used to be called TouchUp; a `TouchUp/`
folder from an older version is moved to `Pinpoint/` automatically.

## Get started

Requires Firefox 140+, Node.js 22.23.4+, and npm 9.6.5+.

```sh
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

Open <http://127.0.0.1:4321/> for your Queue. Keep the server running.
On macOS, `Pinpoint.command` also installs dependencies, packages the extension,
builds the Queue, and guides you through persistent installation.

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
submit it through the existing Pinpoint entry in [Mozilla Add-ons](https://addons.mozilla.org/developers/),
and install the returned signed XPI. The retained ID is
`pinpoint-ui-feedback@local`; do not submit this update to the original
Pinpoint/PointFix add-on entry or rename another product's signed package.

### Connect your coding agent

Nothing to install by hand. When the Queue starts, and again each time you send a batch, Pinpoint
copies its skill to `.github/skills/pinpoint/SKILL.md` in the **website project**
(an existing custom copy is saved once as `SKILL.previous.md`).

**Send Queue To Agent** in the popup or Queue saves the batch, then opens VS Code's agent chat
for that project with the request filled in and the skill attached. There is nothing to paste.
The skill presents each requested fix for selection, implements the chosen fixes, verifies them,
and removes only completed notes. If VS Code or its `code` command cannot be found, the same request
is copied to your clipboard instead and the message tells you to paste it into your agent chat.
The main popup's **Agent is Connected / Agent is Offline** indicator checks
the local Queue service, not a live agent conversation.
Hover or focus it for help; click it to retry or grant local Queue access.

The popup requests clipboard-write permission only for that fallback.
It never reads your clipboard. Technical details: [runtime documentation](../feedback-capture/README.md).

## Use Pinpoint with another website project

Copy `feedback-capture/` and `Pinpoint.command` into that project's root, excluding
`node_modules/`, `dist/`, `.astro/`, and `artifacts/`. Install the skill as above.
Launch `Pinpoint.command` there, or use the three npm commands from that root.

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
The extension checks the product and retained add-on ID before reading,
opening, saving, or synchronizing themes, including when another service is
also named Pinpoint.

If you still see the old name or colors, stop the old Queue in its Terminal
window with **Ctrl+C**, then run this project's `Pinpoint.command` and refresh
<http://127.0.0.1:4321/>. Installing the extension ZIP does **not** replace the
separately running Queue server. This kit keeps its existing `Pinpoint/` notes;
feedback belonging to the original Pinpoint project remains untouched.

## The Pinpoint design system

The [styleguide](STYLEGUIDE.md) carries the supplied identity into the
working interface:

- Near-black `#151216`, raised charcoal `#211C22`, and signature pink `#F70898`.
- Dark-first, compact controls, thin borders, restrained shadows, and no gradients.
- Supplied light/dark wordmarks and target/cursor extension icons.
- A compact 296px popup with three vertically stacked actions and a 128px wordmark.
- A filled **Select Element** action using the supplied select icon.
- A pink selection outline and 25%-opacity selected-element highlight, matching on-page feedback input, branded Queue,
  and settings page.
- **Dark** (default), **Light**, and **Ember**, selected only in extension settings.
- Saved Cyberpunk (`glass`) preferences migrate to the new Pinpoint Dark theme.
- Shared theme and handoff-button styling; theme synchronization failures are
  reported in settings. The Queue follows settings without its own theme picker.
- Equal visible gaps around the Queue header separator and a rose-red Remove hover.

The capture form sits beside the selected element, choosing another side when
space is tight, and follows scrolling and resizing. In small viewports it stays
inside the window and scrolls internally. The original screenshot framing is
retained; screenshots are taken before the form or translucent highlight appears.
Earlier release archives are preserved.

<p>
  <img src="images/popup-dark.png" alt="Narrow Pinpoint popup with three stacked actions and connection status" width="296">
  <img src="images/popup-light.png" alt="Pinpoint popup using the supplied light-theme wordmark" width="296">
  <img src="images/popup-settings.png" alt="Pinpoint settings with themes and shortcut controls" width="296">
</p>

[Offline status and recovery help](images/popup-offline.png).

![The Pinpoint Queue](images/inbox.png)

The full-page Queue retains editing, categories, screenshots, removal, and the
explicit clear-confirmation dialog. Feedback is entered beside the selected page
element rather than duplicated inside the popup.

## For developers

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
It does not send website content to a remote service. **Send Queue To Agent** only opens
VS Code with a short request; your coding agent reads the local notes under its own permissions.

This repository continues the earlier Pinpoint releases (v1.1.x, kept in the Git history)
and was developed as Pinpoint before taking the Pinpoint name. It retains the Pinpoint add-on
ID `pinpoint-ui-feedback@local`, so a signed build must be submitted to that Mozilla entry, not
the older Pinpoint/PointFix one. The brand name and supplied artwork have not been
independently trademark-cleared.
