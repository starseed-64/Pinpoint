<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="feedback-capture/extension/pinbox-logo-light.png">
    <img src="feedback-capture/extension/pinbox-logo-dark.png" alt="Pinpoint" width="280">
  </picture>
</p>

<h3 align="center">Pin it. Queue it. Fix it.</h3>

**Pinpoint lets you click things on your website, say what should change, and hand the whole list to your AI coding agent with one button.**

1. **Pin** – click any element on your page and type what you want changed.
2. **Queue** – repeat as often as you like. Every fix waits in a list.
3. **Fix** – press **Send Queue To Agent**. VS Code opens an agent chat that already knows what to do. Nothing to copy, nothing to paste.

<p>
  <img src="docs/images/popup-dark.png" alt="The Pinpoint popup" width="296">
  <img src="docs/images/inbox.png" alt="The Pinpoint Queue" width="520">
</p>

## What you need

| | Why | Get it |
|---|---|---|
| **Firefox** | Pinpoint is a Firefox add-on | [firefox.com](https://www.mozilla.org/firefox/) |
| **VS Code + GitHub Copilot** | The agent that makes the edits | [code.visualstudio.com](https://code.visualstudio.com/) |
| **Node.js** (v22.23.4 or newer) | Runs Pinpoint's small local Queue | [nodejs.org](https://nodejs.org/) (download the LTS installer) |

## Set up in 3 steps (macOS)

1. **Download.** Click **Code → Download ZIP** at the top of this page and unzip it. To edit your own website, follow [Use it on your own project](#use-it-on-your-own-project) first.
2. **Double-click `Pinpoint.command`.** It installs everything it needs and opens Firefox for you. The first run takes a few minutes. If macOS says the file is from an unidentified developer, right-click it, choose **Open**, then **Open** again. Leave the Terminal window open; it is the Queue.
3. **Add the extension to Firefox.** The launcher opens Firefox's add-on page and highlights `manifest.json` in Finder:
   1. Click **Load Temporary Add-on…**
   2. Pick the highlighted `manifest.json`
   3. Click the puzzle-piece icon in Firefox and pin **Pinpoint** to the toolbar

That's it. There is **no skill to install** and **no command to type**: Pinpoint sets up its agent instructions in your project by itself.

> **Good to know:** Firefox removes temporary add-ons when it quits. Next time, run `Pinpoint.command` again and repeat step 3 (about 10 seconds). For an add-on that stays installed, see [Make it permanent](docs/ADVANCED.md#load-the-firefox-extension-locally).

<details>
<summary><b>Windows or Linux</b></summary>

Open a terminal in the unzipped folder and run:

```sh
npm --prefix feedback-capture ci
npm --prefix feedback-capture run build
npm --prefix feedback-capture start
```

Keep that window open, then load `feedback-capture/extension/manifest.json` in Firefox via `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**.

</details>

## Using Pinpoint

1. Open your website in Firefox and click the **Pinpoint** toolbar button (or press **Option + Shift + P** on Mac, **Alt + Shift + P** elsewhere).
2. Click **Select Element**, click something on the page, and describe the change. Press **Save to Queue**. A pink highlight shows what you are working on.
3. Repeat for as many things as you like. **Queue (N Fixes)** shows everything you've saved, with screenshots.
4. Press **Send Queue To Agent**. VS Code opens your project and starts an agent chat with your fixes loaded.
5. The agent walks you through each fix and lets you choose which to apply. When it is done, finished fixes leave the Queue.

The green **Agent is Connected** badge in the popup means the Queue is running. If it says **Agent is Offline**, hover over it for the fix (usually: run `Pinpoint.command` again).

### Changed your mind? History has your back

Scroll to **History Fixes** at the bottom of the Queue (or press **History** next to the send button). Every sent batch is kept. Roll back a whole batch or a single fix and your agent will undo just that change and leave the rest alone. **Clear History** deletes every saved batch (snapshots, screenshots and change receipts), after two separate confirmations: a first dialog, then a second where you type `DELETE`. Your current Queue and your project files are never touched.

## Use it on your own project

Pinpoint saves your notes and screenshots in a `Pinpoint/` folder **next to the Pinpoint files**, and the agent edits the project that folder lives in. So:

1. Copy the `feedback-capture` folder and `Pinpoint.command` into the **root of your website project** (skip `node_modules`, `dist` and `.astro` if present).
2. Double-click `Pinpoint.command` there.
3. Optional: add `/Pinpoint/` to that project's `.gitignore` to keep notes out of Git.

Only one Queue can run at a time (port 4321). If the launcher says the port is busy, close the other Pinpoint Terminal window first.

## Troubleshooting

| Problem | Fix |
|---|---|
| Popup says **Agent is Offline** | Run `Pinpoint.command` and keep its Terminal window open. |
| Send opened nothing, but says the request was **copied** | VS Code's `code` command isn't installed. In VS Code open the Command Palette (⌘⇧P) and run **Shell Command: Install 'code' command in PATH**, then try again. Until then, paste into a Copilot chat in Agent mode. |
| The Copilot chat opened but did not start | Check you are signed in to GitHub Copilot in VS Code, and that Agent mode is available. Then press Send again. |
| The extension vanished after restarting Firefox | Temporary add-ons are removed on quit. Load `manifest.json` again (step 3). |
| macOS blocks `Pinpoint.command` | Right-click → **Open** → **Open**. |
| "Port 4321 is responding…" | Another Queue is already running. Close its Terminal window (**Ctrl + C**) and start again. |

## Privacy

Everything stays on your computer. The extension talks only to the Queue on `127.0.0.1`, and sending to the agent just opens VS Code with a short request. Your agent then reads the local notes under its own permissions. Other websites cannot trigger the handoff.

## More

- [Advanced setup, permanent install and developer commands](docs/ADVANCED.md)
- [Runtime and API notes](feedback-capture/README.md)
- [Design system](docs/STYLEGUIDE.md)

Pinpoint lives at [starseed-64/Pinpoint](https://github.com/starseed-64/Pinpoint). The product was called TouchUp in earlier versions. If your project still has a `TouchUp/` folder of fixes, Pinpoint moves it to `Pinpoint/` automatically on the next start, and replaces the old `touchup` agent skill with the `pinpoint` one. The name and artwork have not been independently trademark-cleared.
