import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defaultAppearance, isAppearance, getAppearanceMigration } from "../../extension/designs.mjs";
import { inboxDirectory } from "./inbox.ts";

const appearancePath = resolve(inboxDirectory, ".pinpoint-appearance.json");

export async function readAppearance() {
  let stored: string;
  try {
    stored = await readFile(appearancePath, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return defaultAppearance;
    throw error;
  }
  const appearance: unknown = JSON.parse(stored);
  const migrated = getAppearanceMigration(appearance);
  if (migrated) {
    console.info("Pinpoint migrated a previous interface to the current layout.");
    await writeAppearance(migrated);
    return migrated;
  }
  if (!isAppearance(appearance)) throw new Error("The saved interface setting is invalid.");
  return appearance;
}

export async function writeAppearance(appearance: typeof defaultAppearance) {
  await mkdir(inboxDirectory, { recursive: true });
  const temporary = `${appearancePath}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(appearance), { encoding:"utf8",flag:"wx",mode:0o600 });
    await rename(temporary, appearancePath);
  } finally {
    await rm(temporary, { force:true });
  }
}
