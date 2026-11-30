const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];

async function saveScreenshot(name, dataUrl, selection) {
  const picture = await (await fetch(dataUrl)).arrayBuffer();
  const response = await fetch(`${inboxUrl}/api/screenshot?name=${encodeURIComponent(name)}`, {
    method: "PUT",
    headers: { "Content-Type": "image/png",...(selection ? {"X-Pinpoint-Selection":JSON.stringify(selection)} : {}) },
    body: picture,
  });
  return response.ok;
}

async function saveFeedback({ screenshot, screenshotSelection, ...payload }) {
  const hasInboxAccess = await browser.permissions.contains({ origins: inboxOrigins });
  if (!hasInboxAccess) throw new Error("Grant Queue access in Pinpoint settings, then try saving again.");
  await verifyInbox();

  const response = await fetch(`${inboxUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Could not save the fix to Queue.");

  // The note is already saved, so a failed screenshot must not fail the report.
  const screenshotSaved = typeof screenshot === "string" && screenshot.startsWith("data:image/png")
    ? await saveScreenshot(result.name, screenshot, screenshotSelection).catch(() => false)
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
  if (message?.type === "SAVE_FEEDBACK") return saveFeedback(message.payload);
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
    const theme = await readInboxTheme();
    await browser.storage.local.set({ theme });
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
  } catch (error) {
    console.error("Pinpoint could not start element selection.", error);
    await browser.runtime.openOptionsPage();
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