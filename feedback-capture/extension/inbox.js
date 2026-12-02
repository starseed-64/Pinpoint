const inboxUrl = "http://127.0.0.1:4321";
const themes = ["dark", "light", "vice"];

function normalizeTheme(theme) {
  return theme === "glass" ? "dark" : theme;
}

class InboxConnectionError extends Error {
  constructor(message, guidance) {
    super(message);
    this.name = "InboxConnectionError";
    this.guidance = guidance;
  }
}

async function verifyInbox() {
  let response;
  try {
    response = await fetch(`${inboxUrl}/api/feedback?health=1`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    throw new InboxConnectionError(
      "Queue is offline. Open Pinpoint.command to start it.",
      "Open Pinpoint.command in your project and keep its Terminal window open. Click this status to retry.",
    );
  }
  const health = response.ok ? await response.json().catch(() => undefined) : undefined;
  const manifest = browser.runtime.getManifest();
  if (health?.app !== manifest.name || health?.extensionId !== manifest.browser_specific_settings.gecko.id
    || typeof health.projectId !== "string" || !health.projectId) {
    throw new InboxConnectionError(
      "Another service is using the Queue address. Stop the old Queue and start Pinpoint.command. No fixes were sent.",
      "Another service is using the Queue address. Stop it, then open this project's Pinpoint.command. Click this status to retry.",
    );
  }
  return health;
}

async function readInboxTheme() {
  await verifyInbox();
  const response = await fetch(`${inboxUrl}/api/theme`, { cache: "no-store" });
  const result = response.ok ? await response.json() : undefined;
  const theme = normalizeTheme(result?.theme);
  if (!themes.includes(theme)) throw new Error("Queue returned an invalid theme.");
  return theme;
}
