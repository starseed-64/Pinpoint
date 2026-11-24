const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];

const inboxUrl = "http://127.0.0.1:4321";

async function saveScreenshot(name, dataUrl) {
  const picture = await (await fetch(dataUrl)).arrayBuffer();
  const response = await fetch(`${inboxUrl}/api/screenshot?name=${encodeURIComponent(name)}`, {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: picture,
  });
  return response.ok;
}

async function saveFeedback({ screenshot, ...payload }) {
  const hasInboxAccess = await browser.permissions.contains({ origins: inboxOrigins });
  if (!hasInboxAccess) throw new Error("Grant Inbox access in Pinpoint settings, then try saving again.");

  const response = await fetch(`${inboxUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Could not save the report to Inbox.");

  // The note is already saved, so a failed screenshot must not fail the report.
  const screenshotSaved = typeof screenshot === "string" && screenshot.startsWith("data:image/png")
    ? await saveScreenshot(result.name, screenshot).catch(() => false)
    : false;
  try {
    const { autoOpenInbox } = await browser.storage.local.get({ autoOpenInbox: false });
    if (autoOpenInbox) await browser.tabs.create({ url: `${inboxUrl}/` });
  } catch {
    // Opening the Inbox is a convenience; the report is saved either way.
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
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
  } catch (error) {
    console.error("Pinpoint could not start element selection.", error);
  }
});