const currentShortcut = document.getElementById("current-shortcut");
const shortcutMessage = document.getElementById("shortcut-message");
const changeShortcutButton = document.getElementById("change-shortcut");
const inboxAccessStatus = document.getElementById("inbox-access-status");
const grantInboxAccessButton = document.getElementById("grant-inbox-access");
const inboxOrigins = ["http://127.0.0.1/*", "http://localhost/*"];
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
    inboxAccessStatus.textContent = "Firefox could not request Queue access. Try again from these settings.";
  }
});

browser.commands.getAll().then((commands) => {
  const shortcut = commands.find((command) => command.name === "start-element-selection")?.shortcut;
  currentShortcut.textContent = shortcut ? formatShortcut(shortcut) : "Not assigned";
}).catch(() => {
  currentShortcut.textContent = "Unavailable";
  shortcutMessage.textContent = "Could not read the shortcut. You can still change it in Firefox settings.";
});

changeShortcutButton.addEventListener("click", async () => {
  shortcutMessage.textContent = "";
  try {
    await browser.commands.openShortcutSettings();
  } catch {
    shortcutMessage.textContent = "Open Firefox Add-ons and choose Manage Extension Shortcuts.";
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
    await browser.storage.local.clear();
    applyFrame("outline");
    await applyAppearance(library.curatedDefault);
    await browser.commands.reset(commandName);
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
