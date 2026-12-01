const isMac = /Mac|iPhone|iPad/i.test(`${navigator.platform} ${navigator.userAgent}`);
const commandName = "start-element-selection";
const defaultShortcut = "Alt+Shift+P";
const settingDefaults = { theme: "dark", tooltipDelay: "500", autoOpenInbox: false, screenshot: true };
const designReady = import("./designs.mjs");
let currentAppearance = { design: "vector", layout: 0, palette: 0 };
let designLibrary;
let appliedDesignTokens = [];
let appearanceSync = Promise.resolve();

function replaceMarkup(element, markup) {
  // Renderers escape external text; parse templates inertly rather than using an HTML sink.
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  element.replaceChildren(...parsed.body.childNodes);
}

async function applyAppearance(appearance) {
  designLibrary = await designReady;
  if (!designLibrary.isAppearance(appearance)) throw new Error("Unknown interface, layout, or palette.");
  currentAppearance = { ...appearance };
  const root = document.documentElement;
  for (const token of appliedDesignTokens) root.style.removeProperty(token);
  const tokens = designLibrary.appearanceTokens(appearance);
  appliedDesignTokens = Object.keys(tokens);
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty(key, value);
  root.dataset.design = appearance.design;
  root.dataset.layout = String(appearance.layout);
  const world = designLibrary.getWorld(appearance);
  const scheme = world ? world.themes[appearance.palette].scheme : root.dataset.theme === "light" ? "light" : "dark";
  root.style.colorScheme = scheme;
  for (const logo of document.querySelectorAll(".brand-logo")) {
    logo.src = scheme === "light" ? "pinbox-logo-light.png" : "pinbox-logo-dark.png";
  }
  document.dispatchEvent(new CustomEvent("appearancechange"));
}

function applyFrame(frame) {
  document.documentElement.dataset.frame = frame === "glass" ? "glass" : "outline";
  document.dispatchEvent(new CustomEvent("framechange"));
}

async function loadFrame() {
  try {
    applyFrame((await browser.storage.local.get({ frame: "outline" })).frame);
  } catch (error) {
    console.error("Pinpoint could not load the frame style.", error);
    applyFrame("outline");
  }
  return document.documentElement.dataset.frame;
}

async function saveFrame(frame) {
  if (!["outline", "glass"].includes(frame)) throw new Error("Unknown frame style.");
  await browser.storage.local.set({ frame });
  applyFrame(frame);
}

async function loadAppearance() {
  await loadFrame();
  try {
    const stored = await browser.storage.local.get({ appearance: currentAppearance });
    const library = await designReady;
    const migrated = library.getAppearanceMigration(stored.appearance);
    if (migrated) {
      await browser.storage.local.set({appearance:migrated});
      await applyAppearance(migrated);
      for (const status of document.querySelectorAll("[data-appearance-status]")) {
        status.textContent = library.isRetiredAppearance(stored.appearance)
          ? "Your previous design was retired. Vector is selected; the two main themes and earlier studies are available below."
          : "Your saved layout was updated to the compact reference. Your color selection is preserved.";
      }
    } else await applyAppearance(stored.appearance);
  } catch (error) {
    console.error("Pinpoint could not load the interface.", error);
    for (const status of document.querySelectorAll("[data-appearance-status]")) {
      status.textContent = "Could not load your interface. Select one of the retained designs to save it again.";
    }
  }
  return currentAppearance;
}

async function saveAppearance(appearance) {
  const library = await designReady;
  if (!library.isAppearance(appearance)) throw new Error("Unknown interface, layout, or palette.");
  await browser.storage.local.set({ appearance });
  await applyAppearance(appearance);
  const statuses = document.querySelectorAll("[data-appearance-status]");
  for (const status of statuses) status.textContent = "";
  const sync = async () => {
    try {
      await verifyInbox();
      const response = await fetch(`${inboxUrl}/api/appearance`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appearance),
      });
      if (!response.ok) throw new Error("Restart Queue to sync the new design colors.");
      if (JSON.stringify(appearance) === JSON.stringify(currentAppearance)) {
        for (const status of statuses) status.textContent = "";
      }
    } catch (error) {
      console.error("Pinpoint could not sync the interface with Queue.", error);
      if (JSON.stringify(appearance) === JSON.stringify(currentAppearance)) {
        for (const status of statuses) status.textContent = `Saved in the add-on. ${error.message || "Queue colors could not sync; retry your selection."}`;
      }
    }
  };
  appearanceSync = appearanceSync.then(sync, sync);
  await appearanceSync;
}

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
  const normalized = normalizeTheme(theme);
  document.documentElement.dataset.theme = themes.includes(normalized) ? normalized : "dark";
  for (const logo of document.querySelectorAll(".brand-logo")) {
    logo.src = document.documentElement.dataset.theme === "light" ? "pinbox-logo-light.png" : "pinbox-logo-dark.png";
  }
  for (const input of document.querySelectorAll('input[name="theme"]')) {
    input.checked = input.value === document.documentElement.dataset.theme;
  }
  if (designLibrary) applyAppearance(currentAppearance).catch(themeError);
}

function themeStatus(message) {
  for (const status of document.querySelectorAll("[data-theme-status]")) status.textContent = message;
}

function themeError(error) {
  console.error("Pinpoint could not synchronize the theme.", error);
  themeStatus(error.message || "Could not synchronize the theme with Queue.");
}

async function pushTheme(theme) {
  await verifyInbox();
  const response = await fetch(`${inboxUrl}/api/theme`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme }),
  });
  if (!response.ok) throw new Error("Theme saved in the extension, but Queue could not save it. Try selecting it again.");
  themeStatus("Theme synced with Queue.");
}

async function loadTheme() {
  const inputs = document.querySelectorAll('input[name="theme"]');
  for (const input of inputs) input.disabled = true;
  try {
    const { theme } = await browser.storage.local.get({ theme: "dark" });
    applyTheme(theme);
  } catch (error) {
    applyTheme("dark");
    themeError(error);
  }
  try {
    if (!await browser.permissions.contains({ origins: ["http://127.0.0.1/*", "http://localhost/*"] })) {
      throw new Error("Grant Queue access to keep themes in sync.");
    }
    const theme = await readInboxTheme();
    await browser.storage.local.set({ theme });
    applyTheme(theme);
    themeStatus("Theme synced with Queue.");
  } catch (error) {
    themeError(error);
  }
  for (const input of inputs) input.disabled = false;
  return document.documentElement.dataset.theme;
}

async function saveTheme(theme) {
  const inputs = document.querySelectorAll('input[name="theme"]');
  for (const input of inputs) input.disabled = true;
  themeStatus("Saving theme…");
  try {
    applyTheme(theme);
    await browser.storage.local.set({ theme: document.documentElement.dataset.theme });
    await pushTheme(document.documentElement.dataset.theme);
  } finally {
    for (const input of inputs) input.disabled = false;
  }
}

browser.storage.onChanged?.addListener((changes, area) => {
  if (area === "local" && changes.theme) applyTheme(changes.theme.newValue);
  if (area === "local" && changes.appearance) {
    designReady.then(library => applyAppearance(changes.appearance.newValue || library.curatedDefault)).catch(themeError);
  }
});
