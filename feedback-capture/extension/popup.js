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
const designContext = { count: 0, mode: "checking", guidance: "Checking your local Queue.", shortcut: "⌥⇧P", shortcutHint: "", host: "Active page", pageTitle: "", fixes: [], loadingRecords: false };
let recordsRequest = 0;
let recordsDesign = "";
let lastReadyCount;

function renderAppearancePopup() {
  if (!designLibrary) return;
  const action = mainView.contains(document.activeElement) ? document.activeElement?.closest("[data-action]")?.dataset.action : undefined;
  const search = mainView.querySelector("[data-command-filter]");
  const searchFocused = document.activeElement === search;
  const query = search?.value || "";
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
  showDuetFace(false);
  const newSearch = mainView.querySelector("[data-command-filter]");
  if (newSearch) { newSearch.value = query; filterCommands(query); }
  if (searchFocused) newSearch?.focus();
  else if (action) mainView.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
  const world = designLibrary.getWorld(currentAppearance);
  const light = world ? world.themes[currentAppearance.palette].scheme === "light" : document.documentElement.dataset.theme === "light";
  for (const logo of mainView.querySelectorAll(".brand-logo")) logo.src = light ? "pinbox-logo-light.png" : "pinbox-logo-dark.png";
}

function showDuetFace(focus = true) {
  const front = mainView.querySelector(".duet-front");
  const back = mainView.querySelector(".duet-back");
  if (!front || !back) return;
  const reviewing = mainView.dataset.review === "true";
  front.hidden = reviewing;
  back.hidden = !reviewing;
  if (focus) mainView.querySelector(reviewing ? '[data-action="return"]' : '[data-action="queue"]')?.focus();
}

async function refreshRecords() {
  const request = ++recordsRequest;
  if (!designLibrary?.getWorld(currentAppearance)?.layouts[currentAppearance.layout]?.records) return;
  designContext.loadingRecords = true;
  designContext.recordsError = "";
  renderAppearancePopup();
  try {
    await verifyInbox();
    const response = await fetch(`${inboxUrl}/api/feedback`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    const result = await response.json();
    if (!response.ok || !Array.isArray(result.items) || result.items.some(item => typeof item.content !== "string")) {
      throw new Error("Could not read the Queue preview. Try opening the full Queue.");
    }
    if (request !== recordsRequest) return;
    designContext.fixes = result.items.slice(0, 10).map(item => ({
      text: /\*{0,2}Fix:\*{0,2}\s*([\s\S]*)/.exec(item.content)?.[1]?.trim() || item.name,
      type: /\*{0,2}Type:\*{0,2}[ \t]*(.*)/.exec(item.content)?.[1]?.trim() || "Fix",
    }));
  } catch (error) {
    if (request !== recordsRequest) return;
    designContext.recordsError = error.message || "Could not read your Queue. Retry from the connection status.";
  }
  if (request !== recordsRequest) return;
  designContext.loadingRecords = false;
  renderAppearancePopup();
}

function filterCommands(query) {
  let first;
  for (const button of mainView.querySelectorAll(".command-row")) {
    button.hidden = !`${button.textContent} ${button.getAttribute("aria-label")}`.toLowerCase().includes(query.toLowerCase().trim());
    if (!first && !button.hidden && !button.disabled) first = button;
    button.toggleAttribute("data-active", button === first);
  }
  const list = mainView.querySelector(".command-list");
  if (list) {
    let empty = mainView.querySelector(".command-empty");
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "command-empty";
      empty.setAttribute("role", "status");
      empty.textContent = "No matching actions. Try Pin, Queue, or Send.";
      list.after(empty);
    }
    empty.hidden = [...list.querySelectorAll(".command-row")].some(button => !button.hidden);
  }
}
mainView.addEventListener("input", event => {
  if (event.target.matches("[data-command-filter]")) filterCommands(event.target.value);
});
mainView.addEventListener("focusin", event => {
  const focused = event.target.closest(".command-row");
  if (focused) for (const button of mainView.querySelectorAll(".command-row")) button.toggleAttribute("data-active", button === focused);
});
mainView.addEventListener("keydown", event => {
  const search = mainView.querySelector("[data-command-filter]");
  if (!search) return;
  const rows = [...mainView.querySelectorAll(".command-row")].filter(button => !button.hidden && !button.disabled);
  if (event.target === search && event.key === "Escape") {
    event.preventDefault();
    search.value = "";
    filterCommands("");
  } else if (event.target === search && event.key === "Enter") {
    event.preventDefault();
    rows[0]?.click();
  } else if (["ArrowDown", "ArrowUp"].includes(event.key) && (event.target === search || rows.includes(event.target))) {
    event.preventDefault();
    const index = rows.indexOf(event.target);
    const next = index === -1 ? event.key === "ArrowDown" ? 0 : rows.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
    rows[next]?.focus();
  }
});
document.addEventListener("appearancechange", () => {
  renderAppearancePopup();
  const key = `${currentAppearance.design}:${currentAppearance.layout}`;
  if (recordsDesign !== key) { recordsDesign = key; refreshRecords(); }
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
    refreshRecords();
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

async function openQueue(full = false) {
  if (!full && currentAppearance.design === "duet") {
    mainView.dataset.review = "true";
    showDuetFace();
    refreshRecords();
    return;
  }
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
    connection: retryConnection, "full-queue": () => openQueue(true),
    return: () => { mainView.dataset.review = "false"; showDuetFace(); },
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
  if (!recording && !mainView.hidden && currentAppearance.design === "quiet" && currentAppearance.layout === 0
    && !event.altKey && !event.ctrlKey && !event.metaKey && !event.target.matches("input,textarea,select,button")) {
    if (event.key.toLowerCase() === "p") { event.preventDefault(); selectElement(); return; }
    if (event.key.toLowerCase() === "q") { event.preventDefault(); openQueue(); return; }
  }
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
