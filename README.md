<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="feedback-capture/extension/touchup-logo-light.svg">
    <img src="feedback-capture/extension/touchup-logo-dark.svg" alt="TouchUp" width="280">
  </picture>
</p>

<h3 align="center">Spot it. Queue it. Fix it.</h3>
<p align="center">Visual feedback for your coding agent. A little cheeky. Extremely useful. Effortlessly visual.</p>

TouchUp lets you point at elements on your website, describe the changes, and collect
them in a local queue. Send the batch to your coding agent with the `/TouchUp` command.
The agent makes the edits; the extension supplies the context.

This is an independent project: [starseed-64/TouchUp](https://github.com/starseed-64/TouchUp).
The Firefox extension is not yet Mozilla-signed.

## Get started

Requires Firefox 140+, Node.js 22.23.4+, and npm 9.6.5+.

```sh
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

Open <http://127.0.0.1:4321/> for your Inbox. Keep the server running.
On macOS, `TouchUp.command` also installs dependencies, packages the extension,
builds the Inbox, and guides you through persistent installation.

### Load the Firefox extension locally

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**, then select
   `feedback-capture/extension/manifest.json`.
3. Pin **TouchUp** in the toolbar.
4. Open your website, choose **Select an element**, and grant local Inbox access
   when asked. After granting access, select again to start capture.
5. Click an element, describe the change, and choose **Save to Inbox**.
6. Repeat. The popup previews the three newest notes; **View all** opens the full Inbox.

The default selection shortcut is **Option + Shift + T** on macOS and
**Alt + Shift + T** on Windows/Linux, separate from the source extension's shortcut.

A temporary add-on disappears when Firefox restarts. For persistent installation,
build `TouchUp_v0.1.0.zip` with `npm --prefix feedback-capture run package:firefox`,
submit it as an unlisted add-on through [Mozilla Add-ons](https://addons.mozilla.org/developers/),
and install the returned signed XPI. This project has its own add-on identity;
signed packages from another product cannot be renamed and reused.

### Connect your coding agent

Copy `feedback-capture/skills/touchup/SKILL.md` to `.github/skills/touchup/SKILL.md`
inside the **website project** whose code should be edited. Run the Inbox for that
project as described below, so its notes live beside the code.

**Send to agent** in the popup or **Send to Agent** in the Inbox copies `/TouchUp`.
Paste it into your agent chat. The skill presents each requested fix for selection,
implements the chosen fixes, verifies them, and removes only completed notes.
Copying the command does not submit work to a chat or edit code automatically.

The popup requests clipboard-write permission only to copy this handoff command.
It never reads your clipboard.

## Use TouchUp with another website project

Copy `feedback-capture/` and `TouchUp.command` into that project's root, excluding
`node_modules/`, `dist/`, `.astro/`, and `artifacts/`. Install the skill as above.
Launch `TouchUp.command` there, or use the three npm commands from that root.

Notes and optional screenshots are stored in `TouchUp/` **inside the website
project**. Add `/TouchUp/` to that project's `.gitignore` if feedback should remain local.
`FEEDBACK_PROJECT_ROOT` can point the server at a different website project.

Only one Inbox can use port 4321 at a time. The launcher checks the product and
project identity and refuses to reuse a different service; it never stops it for you.

## The TouchUp design system

The [styleguide](docs/STYLEGUIDE.md) carries the **Final Pixel** identity into the
working interface, not just the logo:

- Charcoal `#111510`, acid lime `#C4F76C`, chalk `#EFF2E7`, and muted sage `#A7AFA0`.
- Dark-first, compact controls, thin borders, restrained shadows, and no gradients.
- The standalone selected-pixel mark at 16, 32, 48, 96, and 128 pixels.
- A 348px popup with real queued-feedback cards and a lime **Send to agent** button.
- A precise selection outline, matching on-page feedback input, branded Inbox,
  and settings page.
- Optional **Light**, **Sage**, and **Ember** themes; **Dark** is the default.

<p>
  <img src="docs/images/popup-dark.png" alt="TouchUp popup with numbered feedback cards and a Send to agent button" width="348">
  <img src="docs/images/popup-light.png" alt="TouchUp popup in the accessible light theme" width="348">
</p>

![The TouchUp Inbox](docs/images/inbox.png)

The full-page Inbox retains editing, categories, screenshots, removal, and the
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

The SVG masters are checked in beside the extension source. `icons:generate`
rebuilds the five PNG sizes without changing the product or extension version.
The 16px master is optically simplified.

See the [runtime documentation](feedback-capture/README.md) for storage, API,
testing, signing, and launcher details.

## Privacy and project independence

The extension sends notes only to the loopback Inbox at `127.0.0.1:4321`.
It does not send website content to a remote service. **Send to agent** copies only
the command; your chosen coding agent reads the local notes under its own permissions.

This project was derived from [Pinpoint](https://github.com/starseed-64/Pinpoint),
source revision `d30d99d61ba2ce054ee64c2087a1d9bcbdbfc06d`. The original project
and its feedback remain untouched. Its feedback data, Git history, and signed
releases were not copied. TouchUp has its own GitHub repository and a distinct
Firefox add-on ID. The name and concept mark are not trademark-cleared.
