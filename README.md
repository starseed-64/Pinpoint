<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="_Logos/Logo_Pinbox_white.png">
    <img src="_Logos/Logo_Pinbox_dark.png" alt="Pinpoint" width="360">
  </picture>
</p>

<h3 align="center">Point at anything on a web page. Say what to change. Your AI assistant does the rest.</h3>

<p align="center">
  <img alt="Firefox 140+" src="https://img.shields.io/badge/Firefox-140%2B-ff7139?logo=firefoxbrowser&logoColor=white">
  <img alt="Works with GitHub Copilot" src="https://img.shields.io/badge/GitHub%20Copilot-skill%20included-8b00ff?logo=githubcopilot&logoColor=white">
  <img alt="100% local" src="https://img.shields.io/badge/privacy-100%25%20local-2ea44f">
  <img alt="No coding needed" src="https://img.shields.io/badge/coding-not%20required-ff1493">
</p>

<p align="center">
  <img src="docs/images/inbox.png" alt="The Pinpoint Inbox with three saved fixes" width="780">
</p>

---

## ✨ What is Pinpoint?

Ever looked at a website and thought *"this button should be green"* or *"that logo is a bit too low"*?

**Pinpoint lets you click on the thing, write one sentence, and hand the whole list to your AI assistant**, which then changes the code for you. No screenshots, no long explanations, no copying selectors by hand.

|   | You | Pinpoint |
|---|-----|----------|
| 🎯 | Click the part of the page that bothers you | Remembers exactly which element it is |
| ✍️ | Write what should change | Saves it as a small note on **your own computer** |
| 📬 | Open your **Inbox** and press **Send to Agent** | Gives your AI assistant a ready-made to-do list |
| ✅ | Choose which fixes to apply | The AI makes the changes and tidies up the notes |

> 🔒 **Private by design.** Everything stays on your computer. Pinpoint never sends your page content to any server.

---

## 🧭 How it works

```mermaid
flowchart LR
    A["🎯 1. Click an element<br/>on any web page"] --> B["✍️ 2. Describe the fix<br/>in one sentence"]
    B --> C["📬 3. Fix lands in your<br/>local Inbox"]
    C --> D["🤖 4. Press Send to Agent,<br/>paste into your AI chat"]
    D --> E["✅ 5. Pick fixes to apply.<br/>The AI edits your code"]
```

---

## 🧰 What you need (one time)

| | Requirement | Where to get it |
|---|---|---|
| 🦊 | **Firefox** 140 or newer | [firefox.com](https://www.mozilla.org/firefox/new/) |
| 🟢 | **Node.js** (the free engine that runs your Inbox). Choose the **LTS** version, 22.23.4 or newer | [nodejs.org](https://nodejs.org/) |
| 🤖 | An AI assistant that works inside your project. Pinpoint ships a skill for **GitHub Copilot in VS Code** | [Get Copilot](https://github.com/features/copilot) |
| 🍎 | **macOS** for the double-click launcher. Windows and Linux work too with two typed commands, see [Windows and Linux](#-windows-and-linux) | |

> 💡 Not sure whether Node.js is installed? Don't worry. If it is missing, the launcher opens the download page for you.

---

## 🚀 Install in 4 steps

### Step 1 · Get Pinpoint

Open the [**latest release**](https://github.com/starseed-64/Pinpoint/releases/latest) on GitHub and download two things:

- 📦 **`Pinpoint_v….xpi`**, the Firefox extension
- 🗜️ **Source code (zip)**, the Inbox and the launcher. Unzip it anywhere you like.

*(Prefer the newest code? On the [repository page](https://github.com/starseed-64/Pinpoint) choose **Code ▸ Download ZIP**.)*

### Step 2 · Add the extension to Firefox

1. Open the downloaded **`.xpi`** file with Firefox. You can drag it onto a Firefox window.
2. Click **Add** when Firefox asks for permission.
3. Click the 🧩 puzzle icon in the Firefox toolbar and choose the 📌 pin next to **Pinpoint**, so the icon is always visible.

### Step 3 · Start your Inbox

1. Inside the unzipped folder, **double-click `Pinpoint.command`**.
2. A Terminal window opens. The first start installs a few things and can take a minute or two. Wait until it says **Starting Pinbox**.
   If it asks whether the add-on is installed, press **Return** (you did that in Step 2).
3. Your Inbox opens in Firefox. **Keep the Terminal window open** while you work. Press `Ctrl + C` in it when you are done for the day.

> 🍏 **macOS says the file can't be opened?** Right-click `Pinpoint.command`, choose **Open**, then **Open** again. You only do this once.

### Step 4 · Teach your AI assistant the `/Pinpoint` command

Pinpoint stores its notes in a folder called `Pinbox/` inside **your website project**. To make the AI understand them:

1. Copy **`Pinpoint.command`** and the **`feedback-capture`** folder into the **root folder of your website project**, the same folder you open in VS Code.
2. In your project, create the folders `.github` ▸ `skills` ▸ `pinpoint`, and copy this file into it:
   `feedback-capture/skills/pinpoint/SKILL.md`  ➜  `.github/skills/pinpoint/SKILL.md`
3. Start Pinpoint from that project (Step 3) so the notes are saved inside it.

That's it. You are ready. 🎉

---

## 🎬 Using Pinpoint

### 1 · Click, describe, save

<table>
  <tr>
    <td width="300" align="center"><img src="docs/images/popup-glass.png" alt="The Pinpoint popup" width="292"></td>
    <td>
      <ol>
        <li>Open the web page you want to improve (your site, running in Firefox).</li>
        <li>Click the <b>Pinpoint icon</b> in the toolbar and press the <b>🎯 target button</b>.<br>
            <i>Shortcut: <code>Option + Shift + P</code> on Mac, <code>Alt + Shift + P</code> on Windows and Linux.</i></li>
        <li>The first time, Firefox asks to let Pinpoint talk to your Inbox. Choose <b>Allow</b>.</li>
        <li>Move the mouse over the page. The element under it gets a pink outline. <b>Click the one you want to change.</b></li>
        <li>Describe the fix in a sentence, for example <i>"Make this button green and add more space above it."</i> You can also pick a <b>Category</b> (Layout, Text, Media, Interaction or Performance) so your AI knows where to look first.</li>
        <li>Press <b>Save to Inbox</b>. Done. Repeat for as many fixes as you like.</li>
      </ol>
      <p>Changed your mind? Press <code>Esc</code> to cancel.</p>
    </td>
  </tr>
</table>

### 2 · Review your Inbox

Press the **📁 folder button** in the popup, or open <http://127.0.0.1:4321/>, to see every saved fix. The newest fix has the highest number.

- ✏️ **Edit** to reword a fix
- 🗑️ **Remove** to delete a fix
- 🧹 **Clear Inbox** to start fresh (appears after you copied the command)

### 3 · Hand it to your AI

1. Press **Send to Agent**. This copies the short command `/Pinpoint`.
2. Open your AI chat (in VS Code: **Copilot Chat**), **paste** `/Pinpoint` and press Enter.
3. The AI lists every fix and asks you, one by one, what to do: **Apply as written** or **Skip**.
4. It then edits your project and removes the notes it finished.

> 🧠 **Using a different AI tool?** Tell it: *"Read the notes in the `Pinbox/` folder and implement each requested fix."* Every note is a plain text file, so any assistant that can read your project can use them.

---

## 🎨 Make it yours

Press the **⚙️ gear button** in the popup to open the settings:

- 🎭 **UI Theme**: the same look follows you into the Inbox and the report panel.
- ⌨️ **Shortcut**: click the shortcut box, press your new keys. Use **Reset to Default** to go back.
- ➕ **More settings…** opens the full settings page:

| Setting | What it does |
|---|---|
| ⏱️ **Popup tooltips** | Choose how long the hover labels wait: instantly, 0.5 s (default), 2 s or never. |
| 📂 **Open Inbox after saving** | Opens your Inbox in a new tab every time you save a fix. |
| 📸 **Include a screenshot** | On by default. Saves a picture of the selected element (outlined) with each fix, so your AI can *see* it. Stays on your computer. |
| ♻️ **Reset all settings** | Puts everything, including the shortcut, back to the defaults. |

<table>
  <tr>
    <td align="center"><img src="docs/images/popup-glass.png" alt="Glass theme" width="190"><br><b>Glass</b></td>
    <td align="center"><img src="docs/images/popup-dark.png" alt="Dark theme" width="190"><br><b>Dark</b></td>
    <td align="center"><img src="docs/images/popup-light.png" alt="Light theme" width="190"><br><b>Light</b></td>
    <td align="center"><img src="docs/images/popup-vice.png" alt="Vice City theme" width="190"><br><b>Vice City</b> 🌴</td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/inbox-vice.png" alt="The Inbox in the Vice City theme" width="640">
</p>

**Categories**: tell your AI what kind of problem you see, so it looks in the right place.

| Category | Use it for |
|---|---|
| **Layout** | Overlap, clipping, z-index problems, broken responsive behaviour, spacing, alignment |
| **Text** | Truncation, typos, contrast, untranslated or overflowing strings |
| **Media** | Icons, images and previews that are blurry, missing or wrongly sized |
| **Interaction** | Clicks that don't register, focus and keyboard problems, drag and hover behaviour, popups that won't close |
| **Performance** | Slow injection, memory growth, page slowdowns caused by the extension |

---

## 🛟 Something not working?

| What you see | What to do |
|---|---|
| **"Inbox count unavailable"** in the popup | The Inbox is not running. Double-click `Pinpoint.command` and keep its window open. |
| **"Grant Inbox access…"** | Click the 🎯 button and choose **Allow**, or open the add-on's settings page and press **Grant Inbox Access**. |
| **Can't select anything on a page** | Firefox blocks add-ons on special pages such as `about:` pages and `addons.mozilla.org`. Try it on your own site. |
| **"Port 4321 is responding, but it is not a verified Pinbox"** | Another program (or another Pinpoint project) is using the port. Close it, or press `Ctrl + C` in the other Pinpoint Terminal, then start again. |
| **The AI doesn't know `/Pinpoint`** | Check that `SKILL.md` is at `.github/skills/pinpoint/SKILL.md` in your project, then start a new chat. |
| **The launcher says Node.js is too old or missing** | Install the **LTS** version from [nodejs.org](https://nodejs.org/) and launch again. |
| **The Inbox shows no new fix** | Click on the Inbox window. It refreshes whenever you return to it. |

---

## 🔐 Your privacy

- The extension talks **only** to your own computer (`127.0.0.1:4321`). It never contacts a remote server.
- Fixes are saved as plain text files in the `Pinbox/` folder of your project. You can read, edit or delete them any time.
- Add `/Pinbox/` to your project's `.gitignore` if you don't want them in version control.

---

## 🪟 Windows and Linux

The double-click launcher is for macOS. Everywhere else, open a terminal in the unzipped folder and run:

```sh
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

Then open <http://127.0.0.1:4321/>. Steps 2 and 4 above are the same.

---

<details>
<summary><h2>🛠️ For developers</h2></summary>

### Run from source

Install the inbox dependencies once:

```sh
npm --prefix feedback-capture ci
```

`Pinpoint.command` builds the local Pinbox when needed, starts its production server, and opens it in Firefox. It reuses a running inbox only when its project health check matches the requested feedback folder. If port 4321 belongs to another service, another project, or an older Pinbox without the health check, stop that service and relaunch; the launcher will not open an unverified inbox or stop another process for you. If `releases/` already contains the signed XPI for the manifest version, the launcher uses it directly. For live reload use `npm --prefix feedback-capture run dev`.

The extension is in `feedback-capture/extension/`. Its ZIP is generated as `feedback-capture/artifacts/Pinpoint_v<version>.zip`, using the version in its manifest (currently `Pinpoint_v1.1.16.zip`):

```sh
npm --prefix feedback-capture run package:firefox
```

Firefox requires Mozilla signing for persistent installation. Submit the ZIP to Mozilla Add-ons as an unlisted add-on, save the returned XPI in `feedback-capture/artifacts/`, then run `npm --prefix feedback-capture run name:firefox` (or the launcher) to name it `Pinpoint_v<version>.xpi` using the signed archive's own manifest, and install it from Firefox's Add-ons Manager. Naming preserves the XPI's bytes and signature; it does not sign a package or replace a different signed release. Older signed builds are historical artifacts.

The Inbox refreshes when its window regains focus. Multiline descriptions are preserved. Feedback requests are limited to 16,000 UTF-8 bytes including JSON metadata, and descriptions to 5,000 characters; oversized bodies are rejected even without an accurate `Content-Length`. Listing or counting reports never rewrites files; saving and removing reports synchronize page metadata. The chosen UI theme is mirrored to the Inbox through `PUT /api/theme` and stored in `Pinbox/.pinbox-theme.json`.

### Validate changes

```sh
npm --prefix feedback-capture test
npm --prefix feedback-capture run check
npm --prefix feedback-capture run lint:firefox
npm --prefix feedback-capture run build
```

Browser interaction checks use a dedicated Firefox install and isolated storage and port, never your regular profile:

```sh
npm --prefix feedback-capture exec -- playwright install firefox
npm --prefix feedback-capture run test:browser
```

Extension messaging and permissions are mocked there; toolbar installation and real permission prompts stay outside this suite.

### Add Pinpoint to a Copilot project

Copy `Pinpoint.command` and `feedback-capture/` into the target project root, and `feedback-capture/skills/pinpoint/SKILL.md` to `.github/skills/pinpoint/SKILL.md`. Bug reports are written to `Pinbox/` next to `Pinpoint.command`. The `/pinpoint` skill handles the `/Pinpoint` handoff command and processes the notes with explicit per-note choices. The extension never submits work into a Copilot conversation itself; **Send to Agent** only copies `/Pinpoint`.

### Publish a release

Every GitHub release must be the Mozilla-signed XPI, with the tag matching the manifest version.

1. Bump `version` in `feedback-capture/extension/manifest.json`, then run `npm --prefix feedback-capture run package:firefox`.
2. Submit the ZIP to Mozilla for signing, save the returned XPI in `feedback-capture/artifacts/`, and run `npm --prefix feedback-capture run name:firefox`.
3. Run `npm --prefix feedback-capture run release:prepare`. It verifies the signature and version, commits the XPI as `releases/Pinpoint_v<version>.xpi`, and tags `v<version>`.
4. Run `git push origin main --follow-tags`. The Release workflow rejects a tag whose version or signature does not match, and otherwise publishes the GitHub release with the XPI attached.

</details>
