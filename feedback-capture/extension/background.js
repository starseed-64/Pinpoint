const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
const cursorUpdates = new Map();
const cursorFiles = ["pinpoint-pointer.png","pinpoint-pointer-terminal.png","pinpoint-pointer-terminal-light.png"];
function selectionCursorCss(filename) {
  return `:root, :root * { cursor: url("${browser.runtime.getURL(filename)}") 8 8, crosshair !important; }`;
}

function updateSelectionCursor(tabId, active) {
  const previous = cursorUpdates.get(tabId) ?? Promise.resolve();
  const update = previous.catch(error => console.error("Pinpoint cursor update failed.", error)).then(async () => {
    if (!active) {
      // Firefox can suspend the background while picking; remove every exact theme rule.
      for (const filename of cursorFiles) await browser.scripting.removeCSS({ target:{ tabId }, css:selectionCursorCss(filename), origin:"USER" });
      return;
    }
    const { appearance } = await browser.storage.local.get({ appearance:{ design:"tally",layout:0,palette:0 } });
    const filename = appearance?.design === "relay" ? (appearance.palette === 0 ? "pinpoint-pointer-terminal-light.png" : "pinpoint-pointer-terminal.png") : "pinpoint-pointer.png";
    const css = selectionCursorCss(filename);
    await browser.scripting.insertCSS({ target:{ tabId }, css, origin:"USER" });
  });
  const tracked = update.finally(() => {
    if (cursorUpdates.get(tabId) === tracked) cursorUpdates.delete(tabId);
  });
  cursorUpdates.set(tabId, tracked);
  return tracked;
}

async function saveScreenshot(name, dataUrl, selection, projectId) {
  const picture = await (await fetch(dataUrl)).arrayBuffer();
  const response = await fetch(`${inboxUrl}/api/screenshot?name=${encodeURIComponent(name)}`, {
    method: "PUT",
    headers: { "Content-Type": "image/png", "X-Pinpoint-Project": projectId,...(selection ? {"X-Pinpoint-Selection":JSON.stringify(selection)} : {}) },
    body: picture,
  });
  return response.ok;
}

async function saveFeedback({ screenshot, screenshotSelection, ...payload }, sender) {
  const hasInboxAccess = await browser.permissions.contains({ origins: inboxOrigins });
  if (!hasInboxAccess) throw new Error("Grant Queue access in Pinpoint settings, then try saving again.");
  const health = await verifySiteInbox(sender.tab?.url ?? sender.url);

  const response = await fetch(`${inboxUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Pinpoint-Project": health.projectId },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Could not save the fix to Queue.");

  // The note is already saved, so a failed screenshot must not fail the report.
  const screenshotSaved = typeof screenshot === "string" && screenshot.startsWith("data:image/png")
    ? await saveScreenshot(result.name, screenshot, screenshotSelection, health.projectId).catch(() => false)
    : false;
  try {
    const { autoOpenInbox } = await browser.storage.local.get({ autoOpenInbox: false });
    if (autoOpenInbox) await browser.tabs.create({ url: `${inboxUrl}/` });
  } catch {
    // Opening the Queue is a convenience; the report is saved either way.
  }
  return { ...result, screenshot: screenshotSaved };
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "SELECTION_CURSOR") {
    if (!Number.isInteger(sender.tab?.id) || typeof message.active !== "boolean") {
      return Promise.reject(new Error("Cannot update the cursor without a tab."));
    }
    return updateSelectionCursor(sender.tab.id, message.active);
  }
  if (message?.type === "SET_QUEUE_READY") {
    if (typeof message.show !== "boolean" || !sender?.tab?.url) return Promise.reject(new Error("Cannot save the popup preference without a valid page."));
    return (async () => {
      const health = await verifySiteInbox(sender.tab.url);
      // Chrome service workers cannot import(); mirrors saveQueueReadyPreference in confirmation.mjs.
      const response = await fetch(`${inboxUrl}/api/confirmation`, {
        method:"PUT", headers:{ "Content-Type":"application/json", "X-Pinpoint-Project": health.projectId },
        body:JSON.stringify({ showQueueReady: message.show }),
      });
      const result = await response.json();
      if (!response.ok || result.showQueueReady !== message.show) throw new Error(result.error || "Could not save the Send Queue popup preference.");
    })();
  }
  if (message?.type === "SAVE_FEEDBACK") return saveFeedback(message.payload, sender);
  if (message?.type === "CAPTURE_TAB") return browser.tabs.captureVisibleTab(sender?.tab?.windowId, { format: "png" });
  return undefined;
});

browser.commands.onCommand.addListener(async (command, tab) => {
  if (command !== "start-element-selection" || !tab?.id) return;

  try {
    const hasInboxAccess = await browser.permissions.contains({ origins: inboxOrigins });
    if (!hasInboxAccess) {
      await browser.runtime.openOptionsPage();
      return;
    }
    await verifySiteInbox(tab.url);
    const theme = await readInboxTheme();
    await browser.storage.local.set({ theme });
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["chrome-compat.js", "content.js"] });
    const result = await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
    if (result?.started === false) throw new Error(result.error);
  } catch (error) {
    console.error("Pinpoint could not start element selection.", error);
    try {
      await browser.action.openPopup();
    } catch (popupError) {
      console.error("Pinpoint could not open its connection recovery popup.", popupError);
      await browser.storage.local.set({ queueShortcutIssue: `${error.message || "Could not start selection."} Return to the website and click the Pinpoint toolbar icon for recovery.` });
      await browser.runtime.openOptionsPage();
    }
  }
});

browser.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  if (reason !== "update" || !/^0\.1\.[0-3]$/.test(previousVersion ?? "")) return;
  try {
    const command = (await browser.commands.getAll()).find((command) => command.name === "start-element-selection");
    if (command?.shortcut === "Alt+Shift+T") {
      await browser.commands.update({ name: command.name, shortcut: "Alt+Shift+P" });
    }
  } catch (error) {
    console.error("Pinpoint could not update the default shortcut. Change it in extension settings.", error);
  }
});