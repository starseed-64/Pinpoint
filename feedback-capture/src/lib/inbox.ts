import { resolve } from "node:path";

export const projectDirectory = resolve(process.env.FEEDBACK_PROJECT_ROOT ?? resolve(process.cwd(), ".."));
// Keep the existing storage folder and agent handoff compatible with earlier installations.
export const inboxDirectory = resolve(projectDirectory, "TouchUp");
let inboxOperation: Promise<void> = Promise.resolve();

export function withInboxLock<T>(operation: () => Promise<T>) {
  const current = inboxOperation.then(operation);
  inboxOperation = current.then(() => undefined, () => undefined);
  return current;
}

export function isNoteFilename(name: string) {
  return /^[\p{L}\p{N}_.-]+\.md$/u.test(name);
}
