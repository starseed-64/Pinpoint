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
const recovery = document.getElementById("connection-recovery");
const recoveryStatus = document.getElementById("recovery-status");
const recoveryGuidance = document.getElementById("recovery-guidance");
const grantQueueAccess = document.getElementById("grant-queue-access");
const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
let inboxAccess = false;
let accessChecked = false;
let recording = false;
let queuedCount = 0;
let countRequest = 0;
const classicMarkup = mainView.innerHTML;
const designContext = { count: 0, mode: "checking", guidance: "Checking your local Queue.", shortcut: isMac ? "⌥⇧P" : defaultShortcut, shortcutHint: "", host: "Active page", pageTitle: "" };
let lastReadyCount;
let recoveryVisible = false;
let rememberedProject;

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
  connectionIndicator.title = connectionTip();
  connectionStatus.dataset.state = designContext.mode === "ready" ? "connected" : designContext.mode;
  connectionStatus.textContent = designContext.mode === "ready" ? "Queue Connected" : designContext.mode === "checking" ? "Checking…" : designContext.mode === "inactive" ? "Not a project file" : "Queue Issue";
  shortcutHint.textContent = designContext.shortcutHint;
  sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
  selectButton.disabled = designContext.mode === "inactive";
  viewQueueButton.disabled = designContext.mode === "inactive";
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

function connectionTip() {
  return designContext.mode === "ready" ? "Your local Queue is connected; agent chat is not checked." : designContext.guidance;
}

function setConnection(state, guidance) {
  designContext.mode = state === "connected" ? "ready" : state;
  designContext.guidance = `${guidance} This checks your local Queue, not a live agent chat.`;
  connectionStatus.dataset.state = state;
  connectionStatus.textContent = state === "connected" ? "Queue Connected" : state === "checking" ? "Checking…" : "Queue Issue";
  connectionHelp.textContent = `${guidance} This checks your local Queue, not a live agent chat.`;
  connectionIndicator.title = connectionTip();
}

function showRecovery(state, error) {
  if (state === "offline") recoveryVisible = true;
  recovery.hidden = !recoveryVisible || !settingsView.hidden;
  if (!recoveryVisible) return;
  grantQueueAccess.hidden = error?.kind !== "permission";
  if (state === "checking") {
    recoveryStatus.textContent = "Checking the local Queue…";
    recoveryGuidance.textContent = "Retrying the connection; this cannot start the Queue service.";
  } else if (state === "connected") {
    recoveryStatus.textContent = "Queue connected.";
    recoveryGuidance.textContent = `${rememberedProject?.projectRoot ? `Project: ${rememberedProject.projectRoot}. ` : "Project location is not available from this Queue. "}This checks the local Queue, not your agent chat.`;
  } else {
    recoveryStatus.textContent = error?.message || "Queue check failed.";
    recoveryGuidance.textContent = `${error?.guidance || "Check the local Queue and its Terminal output."} Clicking the status only retries; it cannot start the service.`;
    if (error?.kind === "project") {
      recoveryGuidance.textContent += ` Expected: ${error.expectedProject?.projectRoot || rememberedProject?.projectRoot || "previously connected project"}. Running: ${error.health?.projectRoot || "a different project (location unavailable)"}.`;
    }
    if (error?.kind === "unreachable" || error?.kind === "project" || error?.kind === "service" || error?.kind === "update") {
      if (error.kind === "update") recoveryGuidance.textContent = "Ask Copilot: “Start Pinpoint for this project.” Then retry. Your saved fixes are safe.";
      else recoveryGuidance.textContent += " Ask Copilot: “Start Pinpoint for this project.” Then retry.";
    }
  }
}

function showQueueFailure(error) {
  ++countRequest;
  queuedCount = 0;
  designContext.count = 0;
  sendButton.disabled = true;
  queueLabel.textContent = "Queue (?)";
  if (error.kind === "inactive") {
    recoveryVisible = false;
    recovery.hidden = true;
    designContext.mode = "inactive";
    designContext.guidance = error.guidance;
    renderAppearancePopup();
    return;
  }
  setConnection("offline", error.guidance || `${error.message || "Could not load Queue."} Check the Queue's Terminal output, then click this status to retry.`);
  showRecovery("offline", error);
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
  const formattedShortcut = formatShortcut(shortcut || defaultShortcut);
  shortcutHint.textContent = `Shortcut: ${formattedShortcut}`;
  designContext.shortcutHint = shortcutHint.textContent;
  designContext.shortcut = isMac ? formattedShortcut.replaceAll("Option", "⌥").replaceAll("Shift", "⇧") : formattedShortcut;
  recordShortcutButton.textContent = shortcut ? formattedShortcut : "Not assigned";
  const isCustom = shortcut !== defaultShortcut;
  resetShortcutButton.disabled = !isCustom;
  resetShortcutButton.textContent = isCustom ? "Reset to Default" : browser.commands.update ? "Click, then press your new keys." : "Click to change it in Chrome.";
}

async function refreshCount() {
  const request = ++countRequest;
  queuedCount = 0;
  sendButton.disabled = true;
  queueLabel.textContent = "Queue (…)";
  setConnection("checking", "Checking the connection.");
  showRecovery("checking");
  renderAppearancePopup();
  try {
    inboxAccess = await browser.permissions.contains({ origins: inboxOrigins });
  } catch (error) {
    if (request === countRequest) showQueueFailure(new InboxConnectionError("Could not check Queue access.", `Open Pinpoint settings and check ${browserName} permissions.`));
    return;
  }
  if (request !== countRequest) return;
  if (!inboxAccess) {
    showQueueFailure(new InboxConnectionError("Queue access not granted.", `Allow local Queue access in ${browserName} to count and save fixes.`, "permission"));
    return;
  }
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const health = await verifySiteInbox(tab?.url);
    rememberedProject = (await browser.storage.local.get({ queueProject: null })).queueProject;
    const response = await fetch(`${inboxUrl}/api/feedback?count=1`, { cache: "no-store", signal: AbortSignal.timeout(3000), headers: { "X-Pinpoint-Project": health.projectId } });
    if (!response.ok) throw new Error(`Could not load Queue (HTTP ${response.status}).`);
    const result = await response.json();
    if (!Number.isSafeInteger(result?.count) || result.count < 0) {
      throw new Error("Queue returned an invalid fix count.");
    }
    if (request !== countRequest) return;
    queuedCount = result.count;
    designContext.count = queuedCount;
    queueLabel.textContent = `Queue (${queuedCount} ${queuedCount === 1 ? "Fix" : "Fixes"})`;
    setConnection("connected", "Your local Queue is ready. Click this status to check again.");
    showRecovery("connected");
    sendButton.disabled = queuedCount === 0;
    renderAppearancePopup();
  } catch (error) {
    if (request !== countRequest) return;
    showQueueFailure(error);
  }
}

async function retryConnection() {
  if (designContext.mode === "ready") return;
  message.textContent = "";
  await refreshCount();
}

grantQueueAccess.addEventListener("click", async () => {
  try {
    inboxAccess = await browser.permissions.request({ origins: inboxOrigins });
    await refreshCount();
  } catch (error) {
    showQueueFailure(new InboxConnectionError("Could not request Queue access.", `Open Pinpoint settings and allow local Queue access in ${browserName}.`, "permission"));
  }
});

async function sendQueue() {
  if (!queuedCount) return;
  message.textContent = "";
  sendButton.disabled = true;
  let tab;
  let showConfirmation;
  try {
    [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active page found.");
    const health = await verifySiteInbox(tab?.url);
    const { readQueueReadyPreference } = await import("./confirmation.mjs");
    showConfirmation = await readQueueReadyPreference(inboxUrl, health.projectId);
  } catch (error) {
    showActionError(error);
    sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
    return;
  }
  const { showQueueReady, hideQueueReady, confirmationColors } = await import("./confirmation.mjs");
  hideQueueReady();
  try {
    await navigator.clipboard.writeText("/pinpoint");
  } catch (error) {
    console.error("Pinpoint could not copy the command.", error);
    message.textContent = "Clipboard unavailable. Type /pinpoint into your current agent chat.";
    sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
    return;
  }
  if (!showConfirmation) {
    window.close();
    sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
    return;
  }
  try {
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["chrome-compat.js"] });
    await browser.scripting.executeScript({
      target: { tabId: tab.id },
      func: async colors => {
        const { showQueueReady } = await import(browser.runtime.getURL("confirmation.mjs"));
        showQueueReady(colors, show => browser.runtime.sendMessage({ type:"SET_QUEUE_READY", show }));
      },
      args: [confirmationColors()],
    });
    window.close();
  } catch (error) {
    console.error("Pinpoint copied the command but could not show the confirmation on this page.", error);
    message.textContent = "Copied /pinpoint, but this page cannot show the confirmation.";
    showQueueReady(undefined, async show => {
      const health = await verifySiteInbox(tab?.url);
      const { saveQueueReadyPreference } = await import("./confirmation.mjs");
      await saveQueueReadyPreference(show, inboxUrl, health.projectId);
    });
  } finally {
    sendButton.disabled = designContext.mode !== "ready" || !queuedCount;
  }
}

browser.storage.local.get({ queueProject: null })
  .then(({ queueProject }) => { rememberedProject = queueProject; })
  .catch(error => console.error("Pinpoint could not read the last Queue project.", error))
  .then(() => { accessChecked = true; refreshCount(); });

refreshShortcut();
loadTheme();
loadSettings().then((settings) => {
  applyTooltipDelay(settings.tooltipDelay);
});
browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (tab?.url) designContext.host = new URL(tab.url).hostname || "Active page";
  designContext.pageTitle = tab?.title?.trim() || designContext.host;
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
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("No active page found.");
    await verifySiteInbox(tab.url);
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["chrome-compat.js", "content.js"] });
    const result = await browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
    if (result?.started === false) throw new Error(result.error);
    window.close();
  } catch (error) {
    if (/host permission/i.test(error.message ?? "")) {
      message.textContent = browserName === "Chrome"
        ? "Pinpoint can't select elements on this page. Chrome blocks extensions on pages like chrome:// and the Chrome Web Store."
        : "Pinpoint can't select elements on this page. Firefox blocks add-ons on pages like about: and addons.mozilla.org.";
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
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    await verifySiteInbox(tab?.url);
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
  recovery.hidden = settings || !recoveryVisible;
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
  // Escape hides the classic hover help; hovering or focusing the status again shows it.
  for (const name of ["pointerenter", "focus"]) {
    connectionIndicator.addEventListener(name, () => { delete connectionIndicator.parentElement.dataset.helpHidden; });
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
  // Chrome only lets people change extension shortcuts on its own settings page.
  if (!browser.commands.update) {
    browser.commands.openShortcutSettings().then(() => window.close()).catch(() => { shortcutStatus.textContent = "Open chrome://extensions/shortcuts to change it."; });
    return;
  }
  if (recording) {
    stopRecording("");
    return;
  }
  recording = true;
  recordShortcutButton.setAttribute("aria-pressed", "true");
  recordShortcutButton.textContent = "Press new keys…";
  shortcutStatus.textContent = isMac ? "Hold Option, Control or Command and press a key. Escape cancels." : "Hold Alt or Ctrl and press a key. Escape cancels.";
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
    shortcutStatus.textContent = isMac ? "Use Option, Control or Command with a letter, number or F-key." : "Use Alt or Ctrl with a letter, number or F-key.";
    return;
  }
  stopRecording();
  try {
    await browser.commands.update({ name: commandName, shortcut });
    shortcutStatus.textContent = "Shortcut saved.";
  } catch {
    shortcutStatus.textContent = `${browserName} did not accept that shortcut. Try another one.`;
  }
  refreshShortcut();
}, true);

resetShortcutButton.addEventListener("click", async () => {
  stopRecording();
  try {
    if (!browser.commands.reset) {
      await browser.commands.openShortcutSettings();
      window.close();
      return;
    }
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
