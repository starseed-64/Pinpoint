# Chrome Web Store listing

Copy each block into the matching field of the Chrome Web Store dashboard.

## Store listing

**Summary** (taken from the manifest)

> Pin it. Queue it. Fix it. Visual feedback for your coding agent, stored locally.

**Description**

```text
Point at anything on your website, say what to fix, and let your coding agent fix it all at once.

1. Press Option + Shift + P (Mac) or Alt + Shift + P (Windows).
2. Click an element and describe the change.
3. Repeat for every nitpick. Each fix is saved with a screenshot.
4. Type /pinpoint in GitHub Copilot and press Send. Your agent applies the whole Queue.

Everything stays on your computer. Pinpoint saves fixes to a local Queue in your project and contacts no external servers.

Setup takes one prompt in Copilot: https://github.com/starseed-64/Pinpoint
For local file:// pages, turn on "Allow access to file URLs" in Pinpoint's Details.
```

**Category:** Developer Tools  
**Language:** English

**Images** (all in this folder)

| Field | File |
| --- | --- |
| Store icon (128×128) | `feedback-capture/extension/pinpoint-icon-128.png` |
| Screenshots (1280×800) | `screenshot-1-select.png`, `screenshot-2-queue.png`, `screenshot-3-history.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560, optional) | `promo-marquee-1400x560.png` |

**Homepage URL:** `https://github.com/starseed-64/Pinpoint`  
**Support URL:** `https://github.com/starseed-64/Pinpoint/issues`

## Privacy practices

**Single purpose**

```text
Pinpoint lets a developer select elements on their own website, describe changes, and save those notes to a local Queue that their coding agent applies.
```

**Permission justifications**

| Permission | Justification |
| --- | --- |
| `activeTab` | Lets the user select an element on the current tab after clicking Pinpoint or pressing its shortcut. Pinpoint has no access to other tabs. |
| `scripting` | Injects the element picker into the current tab when the user starts a selection. |
| `storage` | Saves the user's theme and preferences. |
| `clipboardWrite` | Copies the /pinpoint command so the user can paste it into their coding agent. |
| Host permission `http://127.0.0.1/*`, `http://localhost/*` | Sends notes and screenshots to the Pinpoint Queue running on the user's own computer. No remote hosts are contacted. |

**Remote code:** No, I am not using remote code.

**Data usage:** Select **Website content**, since screenshots and notes are taken from the page.
They are stored only on the user's computer and are never sent to the developer
or third parties. Tick all three certifications: not sold, not used for unrelated
purposes, not used for creditworthiness.

**Privacy policy URL:** `https://github.com/starseed-64/Pinpoint/blob/main/PRIVACY.md`
