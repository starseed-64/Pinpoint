let selectButton = document.getElementById("select-element");
let viewQueueButton = document.getElementById("view-queue");
let settingsButton = document.getElementById("open-settings");
const closeSettingsButton = document.getElementById("close-settings");
const mainView = document.getElementById("main-view");
const settingsView = document.getElementById("settings-view");
let message = document.getElementById("message");
let shortcutHint = document.getElementById("shortcut-hint");
let queueLabel = document.getElementById("queue-label");
let sendButton = document.getElementById("send-to-agent");
let connectionStatus = document.getElementById("connection-status");
let connectionIndicator = document.getElementById("connection-indicator");
let connectionHelp = document.getElementById("connection-help");
const recordShortcutButton = document.getElementById("record-shortcut");
const resetShortcutButton = document.getElementById("reset-shortcut");
const shortcutStatus = document.getElementById("shortcut-status");
const themeInputs = document.querySelectorAll('input[name="theme"]');
const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
let inboxAccess = false;
let accessChecked = false;
let recording = false;
let queuedCount = 0;
let countRequest = 0;
const classicMarkup = mainView.innerHTML;
const designContext = { count: 0, mode: "checking", guidance: "Checking your local Queue.", shortcut: "⌥⇧P", shortcutHint: "", host: "Active page", pageTitle: "" };
let lastReadyCount;

function renderAppearancePopup() {
  if (!designLibrary) return;
  const action = mainView.contains(document.activeElement) ? document.activeElement?.closest("[data-action]")?.dataset.action : undefined;
  const text = message.textContent;
  replaceMarkup(mainView, currentAppearance.design === "classic" ? classicMarkup : designLibrary.renderDesign(currentAppearance, designContext));
  const newCount = mainView.querySelector(".reference-count strong");
  if (newCount && lastReadyCount !== undefined && lastReadyCount !== designContext.count && designContext.mode === "ready") {
    newCount.classList.add("count-changed");
  }
  if (designContext.mode === "ready") lastReadyCount = designContext.count;
  for (const [action, id] of [["pin", "select-element"], ["queue", "view-queue"], ["send", "send-to-agent"], ["settings", "open-settings"]]) {
    const button = mainView.querySelector(`[data-action="${action}"]`);
    if (button) button.id = id;
  }
  selectButton = document.getElementById("select-element");
  viewQueueButton = document.getElementById("view-queue");
  settingsButton = document.getElementById("open-settings");
  message = document.getElementById("message");
  shortcutHint = document.getElementById("shortcut-hint");
  queueLabel = document.getElementById("queue-label");
  sendButton = document.getElementById("send-to-agent");
  connectionStatus = document.getElementById("connection-status");
  connectionIndicator = document.getElementById("connection-indicator");
  connectionHelp = document.getElementById("connection-help");
  message.textContent = text;
  queueLabel.textContent = designContext.mode === "ready" ? `Queue (${queuedCount} ${queuedCount === 1 ? "Fix" : "Fixes"})` : "Queue (?)";
  connectionHelp.textContent = designContext.guidance;
  connectionStatus.dataset.state = designContext.mode === "ready" ? "connected" : designContext.mode;
  connectionStatus.textContent = currentAppearance.design === "classic"
    ? designContext.mode === "ready" ? "Agent is Connected" : designContext.mode === "checking" ? "Checking…" : "Agent is Offline"
    : designContext.mode === "ready" ? "Agent Connected" : designContext.mode === "checking" ? "Checking…" : "Agent Offline";
  shortcutHint.textContent = designContext.shortcutHint;
  sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
  document.body.style.width = currentAppearance.design === "classic" ? "" : `${designLibrary.getWorld(currentAppearance).layouts[currentAppearance.layout].w}px`;
  bindMainActions();
  if (action) mainView.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
  const world = designLibrary.getWorld(currentAppearance);
  const light = world ? world.themes[currentAppearance.palette].scheme === "light" : document.documentElement.dataset.theme === "light";
  for (const logo of mainView.querySelectorAll(".brand-logo")) logo.src = light ? "pinbox-logo-light.png" : "pinbox-logo-dark.png";
}

document.addEventListener("appearancechange", () => {
  renderAppearancePopup();
});

function setConnection(state, guidance) {
  designContext.mode = state === "connected" ? "ready" : state;
  designContext.guidance = `${guidance} This checks your local Queue, not a live agent chat.`;
  connectionStatus.dataset.state = state;
  const agent = currentAppearance.design === "classic" ? "Agent is" : "Agent";
  connectionStatus.textContent = state === "connected" ? `${agent} Connected` : state === "checking" ? "Checking…" : `${agent} Offline`;
  connectionHelp.textContent = `${guidance} This checks your local Queue, not a live agent chat.`;
}

function showQueueFailure(error) {
  ++countRequest;
  queuedCount = 0;
  designContext.count = 0;
  sendButton.disabled = true;
  queueLabel.textContent = "Queue (?)";
  setConnection("offline", error.guidance || `${error.message || "Could not load Queue."} Open TouchUp.command, then click this status to retry.`);
  renderAppearancePopup();
}

function showActionError(error) {
  if (error instanceof InboxConnectionError) showQueueFailure(error);
  else message.textContent = error.message || "Something went wrong. Try again.";
}

async function refreshShortcut() {
  let shortcut = "";
  try {
    const commands = await browser.commands.getAll();
    shortcut = commands.find((command) => command.name === commandName)?.shortcut ?? "";
  } catch {
    shortcut = defaultShortcut;
  }
  shortcutHint.textContent = `Shortcut: ${formatShortcut(shortcut || defaultShortcut)}`;
  designContext.shortcutHint = shortcutHint.textContent;
  designContext.shortcut = formatShortcut(shortcut || defaultShortcut).replaceAll("Option", "⌥").replaceAll("Shift", "⇧").replaceAll(" + ", "");
  recordShortcutButton.textContent = shortcut ? formatShortcut(shortcut) : "Not assigned";
  const isCustom = shortcut !== defaultShortcut;
  resetShortcutButton.disabled = !isCustom;
  resetShortcutButton.textContent = isCustom ? "Reset to Default" : "Click, then press your new keys.";
}

async function refreshCount() {
  const request = ++countRequest;
  queuedCount = 0;
  sendButton.disabled = true;
  queueLabel.textContent = "Queue (…)";
  setConnection("checking", "Checking the connection.");
  renderAppearancePopup();
  if (!inboxAccess) {
    queueLabel.textContent = "Queue (?)";
    setConnection("offline", "Grant Queue access so Pinpoint can reach your local fixes. Click this status to allow access and retry.");
    renderAppearancePopup();
    return;
  }
  try {
    await verifyInbox();
    const response = await fetch(`${inboxUrl}/api/feedback?count=1`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error("Could not load Queue.");
    const result = await response.json();
    if (!Number.isSafeInteger(result?.count) || result.count < 0) {
      throw new Error("Queue returned an invalid fix count.");
    }
    if (request !== countRequest) return;
    queuedCount = result.count;
    designContext.count = queuedCount;
    queueLabel.textContent = `Queue (${queuedCount} ${queuedCount === 1 ? "Fix" : "Fixes"})`;
    setConnection("connected", "Your local Queue is ready. Click this status to check again.");
    sendButton.disabled = queuedCount === 0;
    renderAppearancePopup();
  } catch (error) {
    if (request !== countRequest) return;
    showQueueFailure(error);
  }
}

async function retryConnection() {
  message.textContent = "";
  try {
    if (!inboxAccess) inboxAccess = await browser.permissions.request({ origins: inboxOrigins });
    await refreshCount();
  } catch (error) {
    showQueueFailure(error);
  }
}

async function sendQueue() {
  if (!queuedCount) return;
  message.textContent = "";
  sendButton.disabled = true;
  try {
    await verifyInbox();
    const { sendToAgent } = await import("./handoff.mjs");
    const result = await sendToAgent(inboxUrl, { action: "submit" }, (text) => navigator.clipboard.writeText(text));
    message.textContent = result.message;
  } catch (error) {
    showActionError(error);
  } finally {
    sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
  }
}

browser.permissions.contains({ origins: inboxOrigins })
  .then((hasAccess) => { inboxAccess = hasAccess; })
  .catch(() => { inboxAccess = false; })
  .then(() => { accessChecked = true; refreshCount(); });

refreshShortcut();
loadTheme();
loadSettings().then((settings) => applyTooltipDelay(settings.tooltipDelay));
browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (tab?.url) designContext.host = new URL(tab.url).hostname || "Active page";
  designContext.pageTitle = tab?.title || "Your active page";
  renderAppearancePopup();
}).catch(error => console.error("Pinpoint could not read active-page context.", error));

async function selectElement() {
  message.textContent = "";
  try {
    // The permission prompt needs the click gesture, so it runs on its own; the page is not touched afterwards.
    if (!inboxAccess) {
      inboxAccess = await browser.permissions.request({ origins: inboxOrigins });
      if (!inboxAccess) {
        await refreshCount();
        return;
      }
      refreshCount();
      if (accessChecked) {
        message.textContent = "Queue access granted. Click Select Element again.";
        return;
      }
    }
    await verifyInbox();
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active page found.");
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
    window.close();
  } catch (error) {
    if (/host permission/i.test(error.message ?? "")) {
      message.textContent = "Pinpoint can't select elements on this page. Firefox blocks add-ons on pages like about: and addons.mozilla.org.";
    } else showActionError(error);
  }
}

async function openQueue() {
  message.textContent = "";
  if (!inboxAccess) {
    await refreshCount();
    return;
  }
  try {
    await verifyInbox();
    await browser.tabs.create({ url: `${inboxUrl}/` });
    window.close();
  } catch (error) {
    showActionError(error);
  }
}

function showView(settings) {
  stopRecording("");
  mainView.hidden = settings;
  settingsView.hidden = !settings;
  (settings ? closeSettingsButton : settingsButton).focus();
}

async function openPopupSettings() {
  showView(true);
  refreshCount();
  const theme = await loadTheme();
  for (const input of themeInputs) input.checked = input.value === theme;
}
closeSettingsButton.addEventListener("click", () => showView(false));

function bindMainActions() {
  const actions = {
    pin: selectElement, queue: () => openQueue(), send: sendQueue, settings: openPopupSettings,
    connection: retryConnection,
  };
  for (const [element, action] of [[selectButton, "pin"], [viewQueueButton, "queue"], [sendButton, "send"], [settingsButton, "settings"], [connectionIndicator, "connection"]]) {
    element.dataset.action = action;
  }
  for (const button of mainView.querySelectorAll("[data-action]")) {
    button.addEventListener("click", actions[button.dataset.action]);
  }
  for (const name of ["pointerenter", "focus"]) {
    connectionIndicator.addEventListener(name, () => {
      delete connectionIndicator.parentElement.dataset.helpHidden;
      const surface = mainView.querySelector(".p");
      if (!surface) return;
      const bounds = surface.getBoundingClientRect();
      const anchor = connectionIndicator.parentElement.getBoundingClientRect();
      const tip = connectionHelp.getBoundingClientRect();
      const left = Math.max(bounds.left + 12, Math.min(anchor.left, bounds.right - tip.width - 12));
      const below = anchor.bottom + 6 + tip.height <= bounds.bottom - 12;
      const top = below ? anchor.bottom + 6 : Math.max(bounds.top + 12, anchor.top - tip.height - 6);
      connectionHelp.style.left = `${left - anchor.left}px`;
      connectionHelp.style.right = "auto";
      connectionHelp.style.top = `${top - anchor.top}px`;
      connectionHelp.toggleAttribute("data-above", !below);
    });
  }
}
bindMainActions();

for (const input of themeInputs) {
  input.addEventListener("change", () => {
    if (input.checked) saveTheme(input.value).catch(themeError);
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
  if (event.key === "Escape") connectionIndicator.parentElement.dataset.helpHidden = "";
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
