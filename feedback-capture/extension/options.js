const currentShortcut = document.getElementById("current-shortcut");
const shortcutMessage = document.getElementById("shortcut-message");
const changeShortcutButton = document.getElementById("change-shortcut");
const inboxAccessStatus = document.getElementById("inbox-access-status");
const grantInboxAccessButton = document.getElementById("grant-inbox-access");
const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
browser.storage.local.get({ queueShortcutIssue: "" }).then(({ queueShortcutIssue }) => {
  document.getElementById("queue-shortcut-issue").textContent = queueShortcutIssue;
  if (queueShortcutIssue) return browser.storage.local.remove("queueShortcutIssue");
}).catch(error => console.error("Pinpoint could not show the shortcut recovery message.", error));
browser.permissions.contains({ origins: inboxOrigins }).then((hasAccess) => {
  inboxAccessStatus.textContent = hasAccess
    ? "Queue access is enabled."
    : "Grant access so Pinpoint can save and count fixes in Queue.";
  grantInboxAccessButton.textContent = hasAccess ? "Queue Access Enabled" : "Grant Queue Access";
  grantInboxAccessButton.disabled = hasAccess;
}).catch(() => {
  inboxAccessStatus.textContent = "Could not check Queue access.";
});

grantInboxAccessButton.addEventListener("click", async () => {
  inboxAccessStatus.textContent = "";
  try {
    const granted = await browser.permissions.request({ origins: inboxOrigins });
    inboxAccessStatus.textContent = granted
      ? "Queue access is enabled."
      : "Access was not granted. Pinpoint cannot save fixes without it.";
    if (granted) {
      grantInboxAccessButton.textContent = "Queue Access Enabled";
      grantInboxAccessButton.disabled = true;
      await loadTheme();
    }
  } catch {
    inboxAccessStatus.textContent = `${browserName} could not request Queue access. Try again from these settings.`;
  }
});

browser.commands.getAll().then((commands) => {
  const shortcut = commands.find((command) => command.name === "start-element-selection")?.shortcut;
  currentShortcut.textContent = shortcut ? formatShortcut(shortcut) : "Not assigned";
}).catch(() => {
  currentShortcut.textContent = "Unavailable";
  shortcutMessage.textContent = `Could not read the shortcut. You can still change it in ${browserName} settings.`;
});

changeShortcutButton.addEventListener("click", async () => {
  shortcutMessage.textContent = "";
  try {
    await browser.commands.openShortcutSettings();
  } catch {
    shortcutMessage.textContent = browserName === "Chrome" ? "Open chrome://extensions/shortcuts to change it." : "Open Firefox Add-ons and choose Manage Extension Shortcuts.";
  }
});

const themeInputs = document.querySelectorAll('input[name="theme"]');
loadTheme().then((theme) => {
  for (const input of themeInputs) input.checked = input.value === theme;
});
for (const input of themeInputs) {
  input.addEventListener("change", () => {
    if (input.checked) saveTheme(input.value).catch(themeError);
  });
}


const tooltipDelaySelect = document.getElementById("tooltip-delay");
const autoOpenInput = document.getElementById("auto-open-inbox");
const screenshotInput = document.getElementById("include-screenshot");
const resetAllButton = document.getElementById("reset-all");
const resetStatus = document.getElementById("reset-status");
const confirmationInput = document.getElementById("show-queue-ready");
const confirmationStatus = document.getElementById("confirmation-setting-status");
async function saveConfirmationPreference(show) {
  const health = await verifyInbox();
  const { saveQueueReadyPreference } = await import("./confirmation.mjs");
  await saveQueueReadyPreference(show, inboxUrl, health.projectId);
}
async function loadConfirmationPreference() {
  try {
    const health = await verifyInbox();
    const { readQueueReadyPreference } = await import("./confirmation.mjs");
    confirmationInput.checked = await readQueueReadyPreference(inboxUrl, health.projectId);
    confirmationInput.disabled = false;
    confirmationStatus.textContent = "";
  } catch (error) {
    console.error("Pinpoint could not read the Send Queue popup preference.", error);
    confirmationStatus.textContent = error.message || "Could not read the popup preference. Start the Queue and reload settings.";
  }
}
confirmationInput.addEventListener("change", async () => {
  confirmationInput.disabled = true;
  try {
    await saveConfirmationPreference(confirmationInput.checked);
    confirmationStatus.textContent = "";
  } catch (error) {
    console.error("Pinpoint could not save the Send Queue popup preference.", error);
    confirmationInput.checked = !confirmationInput.checked;
    confirmationStatus.textContent = error.message || "Could not save the popup preference. Retry.";
  } finally { confirmationInput.disabled = false; }
});
loadConfirmationPreference();

function showSettings(settings) {
  tooltipDelaySelect.value = settings.tooltipDelay;
  autoOpenInput.checked = settings.autoOpenInbox === true;
  screenshotInput.checked = settings.screenshot === true;
  for (const input of themeInputs) input.checked = input.value === document.documentElement.dataset.theme;
}

function bindSetting(element, key, read) {
  element.addEventListener("change", () => {
    browser.storage.local.set({ [key]: read(element) }).catch((error) => {
      console.error("Pinpoint could not save a setting.", error);
      resetStatus.textContent = "Could not save the setting. Try again.";
    });
  });
}

bindSetting(tooltipDelaySelect, "tooltipDelay", (element) => element.value);
bindSetting(autoOpenInput, "autoOpenInbox", (element) => element.checked);
bindSetting(screenshotInput, "screenshot", (element) => element.checked);
loadSettings().then(showSettings);

resetAllButton.addEventListener("click", async () => {
  try {
    const library = await designReady;
    await saveAppearance(library.curatedDefault);
    await saveConfirmationPreference(true);
    confirmationInput.checked = true;
    const stored = await browser.storage.local.get(null);
    await browser.storage.local.remove(Object.keys(stored).filter((key) => !["queueProject", "queueSites"].includes(key)));
    await applyAppearance(library.curatedDefault);
    await browser.commands.reset?.(commandName);
    applyTheme(settingDefaults.theme);
    pushTheme(settingDefaults.theme).catch(themeError);
    showSettings(settingDefaults);
    resetStatus.textContent = "All settings were reset to their defaults.";
    browser.commands.getAll().then((commands) => {
      const shortcut = commands.find((command) => command.name === commandName)?.shortcut;
      currentShortcut.textContent = shortcut ? formatShortcut(shortcut) : "Not assigned";
    }).catch(() => {});
  } catch {
    resetStatus.textContent = "Could not reset the settings. Try again.";
  }
});
