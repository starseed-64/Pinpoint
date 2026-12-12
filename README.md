<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="feedback-capture/extension/pinbox-logo-light.png">
    <img src="feedback-capture/extension/pinbox-logo-dark.png" alt="Pinpoint" width="280">
  </picture>
</p>

<h3 align="center">Pin it. Queue it. Fix it.</h3>

<p align="center">Click any element. Say what needs to change. Send the whole batch to Antigravity or Copilot.</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#queue--history">Queue &amp; History</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<br>

<p align="center">
  <img src="docs/images/popup-minimal-current.png" alt="Pinpoint popup with three queued fixes" width="232">
</p>

<br><br>

## Install

**Mac and Windows:** Firefox 140+ or Chrome 127+, VS Code with Copilot Agent mode or Antigravity, and [Node.js 22.23.4+](https://nodejs.org/).

**1. Add the extension** from [Releases](https://github.com/starseed-64/Pinpoint/releases/latest).

**Firefox:** Download [**`Pinpoint_v1.0.1_Firefox.xpi`**](https://github.com/starseed-64/Pinpoint/releases/latest). Double-click it and confirm **Add**.

**Chrome:** Download [**`Pinpoint_v1.0.1_Chrome.zip`**](https://github.com/starseed-64/Pinpoint/releases/latest) and unzip it. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose the unzipped folder. Then open Pinpoint's **Details** and turn on **Allow access to file URLs** (for `file://` pages).

**2. Paste it once into Copilot or Antigravity.** Open your Web Application project in VS Code or Antigravity and send:

```text
Set up Pinpoint for this workspace on Mac or Windows. Follow the setup instructions at https://raw.githubusercontent.com/starseed-64/Pinpoint/main/docs/ADVANCED.md. Preserve my files, install the skill, start the Queue, and verify it is ready.
```

Copilot or Antigravity gets the latest source from GitHub, installs the skill (both for this project and globally for all Antigravity projects), and starts your local Queue. No manual skill copying or terminal commands.

<br><br>

## How it works

### 1 · Point

Open a local website file from your project—or an allowlisted `http://` / `https://` site listed in `.pinpoint-sites.json` at the project root—in Firefox or Chrome. Click **Pinpoint → Add Pin**, then click the thing you want changed. Allow Queue access if Firefox asks.

**Mac:** Option + Shift + P · **Windows:** Alt + Shift + P

<br>

### 2 · Say

Type a simple request, like **“Give this heading more space.”** Click **Save to Queue**.

![Pinpoint's feedback box beside a selected website element](docs/images/feedback-panel-current.png)

<br>

### 3 · Collect

Repeat for other changes. Click the Queue count to see the list. Your notes and optional screenshots stay in your project.

<br>

### 4 · Send

Click **Send Queue**. It copies `/pinpoint`. In your **Copilot or Antigravity session for the same project**, click the message box, paste, then press **SEND**.

**Mac:** ⌘ + V<br>
**Windows:** Ctrl + V<br>
**Or type:** `/pinpoint`.

Copilot or Antigravity reads the list and makes the changes. It asks a simple question only if something is unclear. Review its work; don't clear the Queue before it finishes.

<br><br>

## Queue & History

**Queue** is what you want changed.

![A populated Pinpoint Queue with three fixes and their screenshots](docs/images/queue-current.png)

**Local-first.** Notes and screenshots live in your project's `Pinpoint/` folder. Your coding agent's own data policies apply when it reads them. Add `/Pinpoint/` to `.gitignore` to keep feedback out of Git.

<br><br>

### History

Changes your agent has completed.

![Pinpoint History showing two completed example fixes and their screenshots](docs/images/history-current.png)

Want to undo something? Click **Rollback this Fix** or **Rollback all Fixes**. The request joins your Queue. Send `/pinpoint` again when you're ready.

<br><br>

## Troubleshooting

<details>
<summary>XPI did not open Firefox?</summary>

In Firefox, open **Add-ons and themes → gear → Install Add-on From File…** and select the downloaded XPI. This works on Mac and Windows.

</details>

<details>
<summary>Chrome extension does not activate on local HTML files?</summary>

Open `chrome://extensions`, click **Details** on Pinpoint, and turn on **Allow access to file URLs**, then reload your local page.

</details>

<details>
<summary>Chrome fails to load the extension ("Manifest file is missing or unreadable")?</summary>

Unzip `Pinpoint_v1.0.1_Chrome.zip` first and select the unzipped folder containing `manifest.json` in **Load unpacked** (not the `.zip` file itself, and not `feedback-capture/extension/` from the source repo, which is for Firefox). Keep the unzipped folder on disk because Chrome loads the extension from it.

</details>

<details>
<summary>Pinpoint shows Offline or does not match your project?</summary>

Make sure the local Queue is running on `http://127.0.0.1:4321/` for the same project folder, and that `.github/skills/pinpoint/SKILL.md` or `.agents/skills/pinpoint/SKILL.md` is present in your project root. For `http://` or `https://` sites (such as `http://localhost:3000` or a deployed preview/production URL), add a `.pinpoint-sites.json` file in your project root listing the allowed origins (for example, `["http://localhost:3000", "https://your-app.example.com"]`).

</details>

<details>
<summary>No Pinpoint pointer or hover highlight in Firefox Responsive Design Mode?</summary>

When using Firefox's Responsive Design Mode (**Tools → Browser Tools → Responsive Design Mode**, `⌥⌘M` on Mac / `Ctrl+Shift+M` on Windows), mobile device presets turn on **Touch Simulation** automatically, which suppresses mouse hover events. Click the **Touch Simulation** icon (hand/finger button) in the Responsive Design Mode toolbar to turn it off—your mobile viewport size stays the same, and the Pinpoint pointer and hover highlighting work normally.

</details>
