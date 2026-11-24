const isMac = /Mac|iPhone|iPad/i.test(`${navigator.platform} ${navigator.userAgent}`);
const commandName = "start-element-selection";
const defaultShortcut = "Alt+Shift+P";
const themes = ["glass", "dark", "light", "vice"];
const settingDefaults = { theme: "glass", tooltipDelay: "500", autoOpenInbox: false, screenshot: true };

async function loadSettings() {
  try {
    return { ...settingDefaults, ...(await browser.storage.local.get(settingDefaults)) };
  } catch {
    return { ...settingDefaults };
  }
}

// Popup tooltips: a delay in milliseconds, or "off".
function applyTooltipDelay(value) {
  const root = document.documentElement;
  if (value === "off") {
    root.dataset.tooltips = "off";
    return;
  }
  delete root.dataset.tooltips;
  root.style.setProperty("--tooltip-delay", `${Number(value) >= 0 ? Number(value) : 500}ms`);
}

function formatShortcut(shortcut) {
  return shortcut.split("+").map((key) => {
    if (isMac && key === "Alt") return "Option";
    if (isMac && key === "Ctrl") return "Command";
    if (isMac && key === "MacCtrl") return "Control";
    if (!isMac && key === "MacCtrl") return "Ctrl";
    return key;
  }).join(" + ");
}

const namedKeys = {
  Space: "Space", Comma: "Comma", Period: "Period", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown",
  Insert: "Insert", Delete: "Delete", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
};

// Turns a keydown event into a Firefox command shortcut, or null while it is incomplete or unsupported.
function shortcutFromEvent(event) {
  let key = namedKeys[event.code];
  if (!key && /^Key[A-Z]$/.test(event.code)) key = event.code.slice(3);
  if (!key && /^Digit[0-9]$/.test(event.code)) key = event.code.slice(5);
  if (!key && /^F([1-9]|1[0-2])$/.test(event.code)) key = event.code;
  if (!key) return null;
  const modifiers = [];
  if (event.ctrlKey) modifiers.push(isMac ? "MacCtrl" : "Ctrl");
  if (event.metaKey && isMac) modifiers.push("Command");
  if (event.altKey) modifiers.push("Alt");
  if (!modifiers.length) return null;
  if (event.shiftKey) modifiers.push("Shift");
  return [...modifiers, key].join("+");
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = themes.includes(theme) ? theme : "glass";
}

// Mirrors the choice to the local Inbox so its page uses the same theme; skipped silently when Inbox access or the server is missing.
function pushTheme(theme) {
  fetch("http://127.0.0.1:4321/api/theme", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme }),
  }).catch(() => {});
}

async function loadTheme() {
  try {
    const { theme } = await browser.storage.local.get({ theme: "glass" });
    applyTheme(theme);
    pushTheme(document.documentElement.dataset.theme);
    return document.documentElement.dataset.theme;
  } catch {
    applyTheme("glass");
    return "glass";
  }
}

async function saveTheme(theme) {
  applyTheme(theme);
  await browser.storage.local.set({ theme: document.documentElement.dataset.theme });
  pushTheme(document.documentElement.dataset.theme);
}
