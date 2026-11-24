import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { inboxDirectory } from "./inbox.ts";

export const themes = ["glass", "dark", "light", "vice"] as const;
export type Theme = (typeof themes)[number];

const themePath = resolve(inboxDirectory, ".pinbox-theme.json");

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (themes as readonly string[]).includes(value);
}

// The extension pushes its chosen theme here so the Inbox page follows it.
export async function readTheme(): Promise<Theme> {
  try {
    const stored: unknown = JSON.parse(await readFile(themePath, "utf8"));
    const theme = stored && typeof stored === "object" ? (stored as { theme?: unknown }).theme : undefined;
    return isTheme(theme) ? theme : "glass";
  } catch {
    return "glass";
  }
}

export async function writeTheme(theme: Theme) {
  await mkdir(inboxDirectory, { recursive: true });
  await writeFile(themePath, JSON.stringify({ theme }), "utf8");
}
