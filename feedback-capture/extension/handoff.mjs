const commandPattern = /^\/Pinpoint (?:batch [a-f0-9-]{36}|rollback [a-f0-9-]{36}(?: [\p{L}\p{N}_.-]+\.md)?)$/u;

/** The text a person can paste into any agent chat if Pinpoint cannot open one automatically. */
export function handoffText(command) {
  if (typeof command !== "string" || !commandPattern.test(command)) {
    throw new Error("The agent handoff command is invalid. Reload Queue and retry.");
  }
  const task = command.startsWith("/Pinpoint rollback ")
    ? "Undo only the requested recorded differences. Preserve other fixes and later edits; mark each fix rolled back only after verification."
    : "Process only this saved batch. Record each approved fix's source files before editing, complete its before/after receipt after checks, and preserve unrelated work.";
  return `${command}\n\nRead and follow .github/skills/pinpoint/SKILL.md, .agents/skills/pinpoint/SKILL.md, or feedback-capture/skills/pinpoint/SKILL.md in this project. ${task}`;
}

/** The heading History shows for a submitted batch, so the agent chat can carry the same name. */
export function batchTitle(submittedAt, locale) {
  const options = { dateStyle: "medium", timeStyle: "short" };
  const date = new Date(submittedAt);
  let text;
  try {
    text = date.toLocaleString(typeof locale === "string" && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale) ? locale : undefined, options);
  } catch {
    text = date.toLocaleString(undefined, options);
  }
  return text.replace(/[\u202f\u00a0]/g, " ");
}

// VS Code titles a new chat from its first message; leading with the name and saying so keeps it from being replaced by a generic summary.
const titleNote = " This chat is named after that date and time.";

/** The single-line request Pinpoint opens in the agent chat itself; plain words, no slash command to mistype. */
export function agentPrompt(kind, batchId, fixName, title) {
  const lead = title ? `${title}.${titleNote}` : "Pinpoint Queue Session.";
  if (!/^[a-f0-9-]{36}$/.test(batchId)) throw new Error("The batch ID is invalid.");
  if (kind === "batch") {
    return `${lead} Use the attached Pinpoint skill to process my saved Pinpoint batch ${batchId}. Apply every fix without asking for approval, ask me only when a fix is truly unclear, and record a change receipt for each one.`;
  }
  if (fixName !== undefined && !/^[\p{L}\p{N}_.-]+\.md$/u.test(fixName)) throw new Error("The fix filename is invalid.");
  return `${title ? `Rollback ${lead}` : lead} Use the attached Pinpoint skill to roll back ${fixName ? `fix ${fixName} from` : "the applied fixes in"} Pinpoint batch ${batchId}. Undo only the recorded changes and keep everything else.`;
}

/**
 * Sends the Queue (or a rollback) to the coding agent through the local Queue server.
 * Resolves with what happened so every screen can say the same thing; falls back to the clipboard.
 * @param {string} baseUrl
 * @param {Record<string, unknown>} body
 * @param {(text: string) => Promise<unknown>} writeClipboard
 */
export async function sendToAgent(baseUrl, body, writeClipboard) {
  const response = await fetch(`${baseUrl}/api/handoff`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale: globalThis.navigator?.language, ...body }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.batchId !== "string" || !Number.isSafeInteger(result.count)) {
    throw new Error(result.error || "Could not save the batch. Nothing was sent; retry.");
  }
  const noun = result.count === 1 ? "fix" : "fixes";
  if (result.launched) {
    return { launched: true, copied: false, ...result, message: body.action === "rollback"
      ? `Opened your coding agent in VS Code to roll back ${result.count} ${noun}. Nothing to paste.`
      : `Opened your coding agent in VS Code with ${result.count} ${noun}. Nothing to paste.` };
  }
  try {
    await writeClipboard(result.fallbackText);
    return { launched: false, copied: true, ...result, message: `Your batch is saved, but VS Code could not be opened automatically (${result.reason}). The request is copied — paste it into your agent chat.` };
  } catch {
    return { launched: false, copied: false, ...result, message: `Your batch is saved, but VS Code could not be opened and the clipboard is unavailable. Copy this into your agent chat: ${result.fallbackText}` };
  }
}
