const selectButton = document.getElementById("select-element");
const inboxButton = document.getElementById("open-inbox");
const settingsButton = document.getElementById("open-settings");
const closeSettingsButton = document.getElementById("close-settings");
const mainView = document.getElementById("main-view");
const settingsView = document.getElementById("settings-view");
const message = document.getElementById("message");
const shortcutHint = document.getElementById("shortcut-hint");
const inboxCount = document.getElementById("inbox-count");
const queuePreview = document.getElementById("queue-preview");
const sendButton = document.getElementById("send-to-agent");
const sendLabel = document.getElementById("send-label");
const connectionStatus = document.getElementById("connection-status");
const recordShortcutButton = document.getElementById("record-shortcut");
const resetShortcutButton = document.getElementById("reset-shortcut");
const shortcutStatus = document.getElementById("shortcut-status");
const themeInputs = document.querySelectorAll('input[name="theme"]');
const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
let inboxAccess = false;
let accessChecked = false;
let recording = false;
let queuedCount = 0;

async function refreshShortcut() {
  let shortcut = "";
  try {
    const commands = await browser.commands.getAll();
    shortcut = commands.find((command) => command.name === commandName)?.shortcut ?? "";
  } catch {
    shortcut = defaultShortcut;
  }
  shortcutHint.textContent = `Shortcut: ${formatShortcut(shortcut || defaultShortcut)}`;
  recordShortcutButton.textContent = shortcut ? formatShortcut(shortcut) : "Not assigned";
  const isCustom = shortcut !== defaultShortcut;
  resetShortcutButton.disabled = !isCustom;
  resetShortcutButton.textContent = isCustom ? "Reset to Default" : "Click, then press your new keys.";
}

async function refreshCount() {
  queuedCount = 0;
  sendButton.disabled = true;
  sendLabel.textContent = "Send to agent";
  queuePreview.replaceChildren();
  if (!inboxAccess) {
    inboxCount.textContent = "";
    connectionStatus.textContent = "Access needed";
    queuePreview.textContent = "Grant Inbox access in TouchUp settings to load your notes.";
    return;
  }
  try {
    const response = await fetch("http://127.0.0.1:4321/api/feedback", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load the queue.");
    const result = await response.json();
    if (!Array.isArray(result.items) || result.items.some((item) => !item || typeof item.name !== "string" || typeof item.content !== "string")) {
      throw new Error("Inbox returned an invalid queue.");
    }
    queuedCount = result.items.length;
    inboxCount.textContent = `${queuedCount} ${queuedCount === 1 ? "note" : "notes"}`;
    connectionStatus.textContent = "Connected";
    sendButton.disabled = queuedCount === 0;
    sendLabel.textContent = queuedCount ? `Send ${queuedCount} to agent` : "Send to agent";
    if (!queuedCount) queuePreview.textContent = "Nothing queued yet. Select an element to add your first note.";
    for (const [index, item] of result.items.slice(0, 3).entries()) {
      const card = document.createElement("article");
      card.className = "queue-card";
      const number = document.createElement("span");
      number.className = "queue-number";
      number.textContent = String(queuedCount - index).padStart(2, "0");
      const detail = document.createElement("div");
      const target = document.createElement("code");
      target.textContent = /^\*{0,2}Target:\*{0,2}[ \t]*(.*)$/m.exec(item.content)?.[1] || item.name;
      const note = document.createElement("p");
      const fix = /^\*{0,2}Fix:\*{0,2}[ \t]*/m.exec(item.content);
      note.textContent = fix ? item.content.slice(fix.index + fix[0].length).trim() : item.content;
      detail.append(target, note);
      card.append(number, detail);
      queuePreview.append(card);
    }
  } catch (error) {
    inboxCount.textContent = "";
    connectionStatus.textContent = "Offline";
    queuePreview.textContent = `${error.message || "Inbox unavailable."} Start TouchUp.command and try again.`;
  }
}

sendButton.addEventListener("click", async () => {
  if (!queuedCount) return;
  try {
    await navigator.clipboard.writeText("/TouchUp");
    message.textContent = `/TouchUp copied. Paste it into your agent chat to process ${queuedCount} ${queuedCount === 1 ? "note" : "notes"}.`;
  } catch {
    message.textContent = "Clipboard access failed. Copy /TouchUp and paste it into your agent chat.";
  }
});

browser.permissions.contains({ origins: inboxOrigins })
  .then((hasAccess) => { inboxAccess = hasAccess; })
  .catch(() => { inboxAccess = false; })
  .then(() => { accessChecked = true; refreshCount(); });

refreshShortcut();
loadTheme();
loadSettings().then((settings) => applyTooltipDelay(settings.tooltipDelay));

selectButton.addEventListener("click", async () => {
  message.textContent = "";
  try {
    // The permission prompt needs the click gesture, so it runs on its own; the page is not touched afterwards.
    if (!inboxAccess) {
      inboxAccess = await browser.permissions.request({ origins: inboxOrigins });
      if (!inboxAccess) throw new Error("Inbox access is needed to save reports. Grant it in TouchUp settings.");
      refreshCount();
      if (accessChecked) {
        message.textContent = "Inbox access granted. Click Select an Element again.";
        return;
      }
    }
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active page found.");
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
    window.close();
  } catch (error) {
    message.textContent = /host permission/i.test(error.message ?? "")
      ? "TouchUp can't select elements on this page. Firefox blocks add-ons on pages like about: and addons.mozilla.org."
      : error.message ?? "This page does not allow element selection.";
  }
});

inboxButton.addEventListener("click", () => {
  browser.tabs.create({ url: "http://127.0.0.1:4321/" });
  window.close();
});

function showView(settings) {
  stopRecording("");
  mainView.hidden = settings;
  settingsView.hidden = !settings;
  (settings ? closeSettingsButton : settingsButton).focus();
}

settingsButton.addEventListener("click", async () => {
  const theme = await loadTheme();
  for (const input of themeInputs) input.checked = input.value === theme;
  showView(true);
});
closeSettingsButton.addEventListener("click", () => showView(false));

for (const input of themeInputs) {
  input.addEventListener("change", () => {
    if (input.checked) saveTheme(input.value).catch(() => {});
  });
}

function stopRecording(status) {
  recording = false;
  recordShortcutButton.setAttribute("aria-pressed", "false");
  if (status !== undefined) shortcutStatus.textContent = status;
}

recordShortcutButton.addEventListener("click", () => {
  if (recording) {
    stopRecording("");
    return;
  }
  recording = true;
  recordShortcutButton.setAttribute("aria-pressed", "true");
  recordShortcutButton.textContent = "Press new keys…";
  shortcutStatus.textContent = "Hold Option, Control or Command and press a key. Escape cancels.";
});

document.addEventListener("keydown", async (event) => {
  if (!recording) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    stopRecording("");
    refreshShortcut();
    return;
  }
  if (["Control", "Alt", "Shift", "Meta", "AltGraph"].includes(event.key)) return;
  const shortcut = shortcutFromEvent(event);
  if (!shortcut) {
    shortcutStatus.textContent = "Use Option, Control or Command with a letter, number or F-key.";
    return;
  }
  stopRecording();
  try {
    await browser.commands.update({ name: commandName, shortcut });
    shortcutStatus.textContent = "Shortcut saved.";
  } catch {
    shortcutStatus.textContent = "Firefox did not accept that shortcut. Try another one.";
  }
  refreshShortcut();
}, true);

resetShortcutButton.addEventListener("click", async () => {
  stopRecording();
  try {
    await browser.commands.reset(commandName);
    shortcutStatus.textContent = "Shortcut reset to default.";
  } catch {
    shortcutStatus.textContent = "Could not reset the shortcut.";
  }
  refreshShortcut();
});

document.getElementById("more-settings").addEventListener("click", () => {
  browser.runtime.openOptionsPage().then(() => window.close()).catch(() => {});
});
