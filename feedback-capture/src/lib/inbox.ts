import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";

export const projectDirectory = resolve(process.env.FEEDBACK_PROJECT_ROOT ?? resolve(process.cwd(), ".."));
export const inboxDirectory = resolve(projectDirectory, "Pinpoint");

/** Earlier versions were called TouchUp and kept fixes in TouchUp/. Move them to Pinpoint/ once, never overwriting anything. */
function migrateLegacyInbox() {
  try {
    const legacy = resolve(projectDirectory, "TouchUp");
    if (existsSync(legacy) && !existsSync(inboxDirectory)) renameSync(legacy, inboxDirectory);
    for (const [from, to] of [[".touchup-pages.json", ".pinpoint-pages.json"], [".touchup-theme.json", ".pinpoint-theme.json"]]) {
      const old = resolve(inboxDirectory, from);
      const next = resolve(inboxDirectory, to);
      if (existsSync(old) && !existsSync(next)) renameSync(old, next);
    }
  } catch (error) {
    console.warn("Pinpoint could not move its fixes from the old TouchUp folder. Rename TouchUp/ to Pinpoint/ by hand.", error instanceof Error ? error.message : error);
  }
}
migrateLegacyInbox();
let inboxOperation: Promise<void> = Promise.resolve();

export function withInboxLock<T>(operation: () => Promise<T>) {
  const current = inboxOperation.then(operation);
  inboxOperation = current.then(() => undefined, () => undefined);
  return current;
}

export function isNoteFilename(name: string) {
  return /^[\p{L}\p{N}_.-]+\.md$/u.test(name);
}
