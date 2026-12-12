const inboxUrl = "http://127.0.0.1:4321";
const themes = ["dark", "light", "vice"];

function normalizeTheme(theme) {
  return theme === "glass" ? "dark" : theme;
}

class InboxConnectionError extends Error {
  constructor(message, guidance, kind = "error", health, expectedProject, site) {
    super(message);
    this.name = "InboxConnectionError";
    this.guidance = guidance;
    this.kind = kind;
    this.health = health;
    this.expectedProject = expectedProject;
    this.site = site;
  }
}

async function probeInbox() {
  let response;
  try {
    response = await fetch(`${inboxUrl}/api/feedback?health=1&details=1`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
  } catch (error) {
    throw new InboxConnectionError(
      "Queue is unreachable.",
      error.name === "TimeoutError"
        ? "The local Queue did not respond in time. It may be stopped or blocked."
        : "The local Queue could not be reached. It may be stopped or the connection may be blocked.",
      "unreachable",
    );
  }
  if (!response.ok) {
    throw new InboxConnectionError(
      `Queue check failed (HTTP ${response.status}).`,
      `The service at ${inboxUrl} returned HTTP ${response.status}. Check its Terminal output.`,
    );
  }
  const health = await response.json().catch(() => undefined);
  const manifest = browser.runtime.getManifest();
  if (health?.app !== manifest.name || health?.extensionId !== manifest.browser_specific_settings.gecko.id
    || typeof health.projectId !== "string" || !health.projectId) {
    throw new InboxConnectionError(
      "Another service is using the Queue address. No fixes were sent.",
      `Another service or an incompatible Pinpoint is answering at ${inboxUrl}. Identify it before stopping it, then start the intended Queue.`,
      "service",
    );
  }
  return health;
}

async function verifyInbox() {
  const health = await probeInbox();
  const { queueProject } = await browser.storage.local.get({ queueProject: null });
  if (queueProject?.projectId && queueProject.projectId !== health.projectId) {
    throw new InboxConnectionError(
      "A different project's Queue is running. No fixes were sent.",
      "A different project's Queue is running. Start the intended project's Queue, or explicitly choose to use this one.",
      "project",
      health,
    );
  }
  const project = {
    projectId: health.projectId,
    ...(typeof health.projectRoot === "string" && typeof health.kitDirectory === "string"
      ? { projectRoot: health.projectRoot, kitDirectory: health.kitDirectory, platform: health.platform }
      : queueProject ?? {}),
  };
  if (JSON.stringify(project) !== JSON.stringify(queueProject)) await browser.storage.local.set({ queueProject: project });
  return health;
}

async function verifySiteInbox(pageUrl) {
  let url;
  try { url = new URL(pageUrl); } catch {
    throw new InboxConnectionError("Not a project page.", "Open a local file or allowlisted site for the project whose Queue is running.", "inactive");
  }
  const isFile = url.protocol === "file:";
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  if (!isFile && !isWeb) {
    throw new InboxConnectionError("Not a project page.", "Open a local file or allowlisted site for the project whose Queue is running.", "inactive");
  }
  if (isFile && location.protocol === "chrome-extension:" && !(await browser.extension.isAllowedFileSchemeAccess())) {
    throw new InboxConnectionError("File access is off.", "In Chrome, open Extensions, choose Pinpoint → Details and turn on “Allow access to file URLs”.", "inactive");
  }
  const health = await probeInbox();
  if (health.projectGuard !== true) {
    throw new InboxConnectionError("Queue update required.", "Update and restart the Queue before matching files to projects.", "update", health);
  }
  let response;
  try {
    response = await fetch(`${inboxUrl}/api/project-match?${new URLSearchParams({ page: url.href })}`, {
      cache: "no-store", signal: AbortSignal.timeout(3000), headers: { "X-Pinpoint-Project": health.projectId },
    });
  } catch {
    throw new InboxConnectionError("Could not check the project.", "Check that the local Queue is running and retry.", "unreachable");
  }
  if (response.status === 404) throw new InboxConnectionError("Queue update required.", "Update and restart the Queue before matching files to projects.", "update", health);
  if (!response.ok) throw new InboxConnectionError(`Project check failed (HTTP ${response.status}).`, "Check the local Queue and retry.");
  const result = await response.json();
  if (typeof result?.matched !== "boolean") throw new InboxConnectionError("Project check returned an invalid response.", "Update and restart the Queue, then retry.");
  if (!result.matched) {
    throw new InboxConnectionError(
      "Not a project page.",
      isWeb
        ? "This site is not in .pinpoint-sites.json for the running Queue's project, or the Pinpoint skill is missing."
        : "Open a file from the running Queue's project with the Pinpoint skill installed.",
      "inactive",
    );
  }
  const current = {
    projectId: health.projectId,
    ...(typeof health.projectRoot === "string" && typeof health.kitDirectory === "string"
      ? { projectRoot: health.projectRoot, kitDirectory: health.kitDirectory, platform: health.platform }
      : {}),
  };
  const { queueProject } = await browser.storage.local.get({ queueProject: null });
  if (JSON.stringify(queueProject) !== JSON.stringify(current)) await browser.storage.local.set({ queueProject: current });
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
