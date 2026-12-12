import { spawn } from "node:child_process";
import { access, mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { projectDirectory } from "./inbox.ts";

const marker = "<!-- Installed and kept up to date by Pinpoint. Edits here are replaced on update; copy this file to a new skill folder to customize it. -->";
const missing = (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT";

export type SkillStatus = { path: string; status: "installed" | "updated" | "current"; previous?: string };

/** Where the bundled skill lives, wherever the Queue was started from. */
function bundledSkillCandidates() {
  const here = dirname(fileURLToPath(import.meta.url));
  return [
    resolve(process.cwd(), "skills/pinpoint/SKILL.md"),
    resolve(process.cwd(), "feedback-capture/skills/pinpoint/SKILL.md"),
    resolve(here, "../../skills/pinpoint/SKILL.md"),
    resolve(here, "../../../skills/pinpoint/SKILL.md"),
  ];
}

export async function bundledSkillPath() {
  for (const candidate of bundledSkillCandidates()) {
    try {
      await access(candidate);
      return candidate;
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  throw new Error("The bundled Pinpoint agent skill is missing. Re-download the kit.");
}

export const installedSkillPath = () => resolve(projectDirectory, ".github/skills/pinpoint/SKILL.md");
export const antigravitySkillPath = () => resolve(projectDirectory, ".agents/skills/pinpoint/SKILL.md");

function antigravityConfigDir() {
  const override = process.env.PINPOINT_ANTIGRAVITY_CONFIG_DIR;
  if (override !== undefined) return override || undefined;
  return resolve(homedir(), ".gemini/config");
}

export const globalAntigravitySkillPath = () => {
  const configDir = antigravityConfigDir();
  return configDir ? resolve(configDir, "skills/pinpoint/SKILL.md") : undefined;
};

function withMarker(skill: string, bundled: string) {
  const frontmatter = /^---\r?\n[\s\S]*?\r?\n---\r?\n/.exec(skill);
  if (!frontmatter) throw new Error("The bundled agent skill has no frontmatter.");
  let instructions = skill.slice(frontmatter[0].length);
  if (process.env.PINPOINT_MANAGED_PACKAGE !== "1") {
    const cli = JSON.stringify(resolve(dirname(bundled), "../../scripts/cli.mjs"));
    instructions = instructions.replaceAll("npx --yes @starseed-64/pinpoint-queue@latest", "node <local-Pinpoint-CLI> --local-kit");
    instructions = `\nThis skill was installed by a full Pinpoint kit. Its local CLI path is ${cli} (a JSON string). In every command below, replace \`<local-Pinpoint-CLI>\` with that path, decoded and safely quoted for the current terminal shell. Do not download the npm package. If the kit has moved or is missing, explain the error and ask the user to reopen the latest kit.\n${instructions}`;
  }
  return `${skill.slice(0, frontmatter[0].length)}${marker}\n${instructions}`;
}

/** The skill used to be called touchup. Drop the copy Pinpoint itself installed, so only one skill answers. */
async function removeLegacySkill() {
  const legacy = resolve(projectDirectory, ".github/skills/touchup/SKILL.md");
  try {
    if (!(await readFile(legacy, "utf8")).includes(marker)) return;
    await rm(legacy);
    await rmdir(dirname(legacy));
  } catch {
    // Nothing to remove, or the folder holds other files that stay.
  }
}

async function syncSkillFile(path: string, wanted: string): Promise<SkillStatus> {
  let existing: string | undefined;
  try {
    existing = await readFile(path, "utf8");
  } catch (error) {
    if (!missing(error)) throw error;
  }
  if (existing === wanted) return { path, status: "current" };
  await mkdir(dirname(path), { recursive: true });
  let previous: string | undefined;
  if (existing !== undefined && !existing.includes(marker)) {
    previous = resolve(dirname(path), "SKILL.previous.md");
    await writeFile(previous, existing, { flag: "wx", mode: 0o644 }).catch((error) => {
      // An earlier backup is more valuable than a newer one.
      if (!(error instanceof Error && "code" in error && error.code === "EEXIST")) throw error;
    });
  }
  await writeFile(path, wanted, { mode: 0o644 });
  return { path, status: existing === undefined ? "installed" : "updated", ...(previous ? { previous } : {}) };
}

/**
 * Keeps the agent skill installed in the website project (for Copilot and Antigravity),
 * and globally for Antigravity when ~/.gemini/config exists, so the user never copies it by hand.
 * A hand-edited or older unmarked copy is kept beside it as SKILL.previous.md before it is replaced.
 */
export async function ensureSkill(): Promise<SkillStatus> {
  await removeLegacySkill();
  const bundled = await bundledSkillPath();
  const wanted = withMarker(await readFile(bundled, "utf8"), bundled);
  const primary = await syncSkillFile(installedSkillPath(), wanted);
  await syncSkillFile(antigravitySkillPath(), wanted);
  const globalConfig = antigravityConfigDir();
  const globalSkill = globalAntigravitySkillPath();
  if (globalConfig && globalSkill) {
    try {
      await access(globalConfig);
      await syncSkillFile(globalSkill, wanted);
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  return primary;
}

export function codeCommands() {
  const override = process.env.PINPOINT_CODE_COMMAND;
  if (override) return [override];
  const home = process.env.HOME ?? "";
  return process.platform === "darwin"
    ? ["code", "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code", `${home}/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code`]
    : process.platform === "win32"
      ? ["code.cmd", `${process.env.LOCALAPPDATA ?? ""}\\Programs\\Microsoft VS Code\\bin\\code.cmd`]
      : ["code", "/usr/bin/code", "/snap/bin/code"];
}

type RunResult = { ok: true } | { ok: false; reason: string; notFound?: boolean };

function run(command: string, args: string[]): Promise<RunResult> {
  return new Promise((resolveRun) => {
    let settled = false;
    const finish = (result: RunResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveRun(result);
    };
    // Arguments are fixed text, UUIDs, and validated paths; .cmd shims need a shell on Windows only.
    const shell = process.platform === "win32" && /\.cmd$/i.test(command);
    const child = spawn(shell ? `"${command}"` : command, shell ? args.map((argument) => `"${argument}"`) : args, { stdio: "ignore", windowsHide: true, shell, cwd: projectDirectory });
    const timer = setTimeout(() => {
      child.kill();
      finish({ ok: false, reason: "VS Code did not respond in time." });
    }, 20_000);
    child.once("error", (error) => finish({ ok: false, reason: error.message, notFound: "code" in error && error.code === "ENOENT" }));
    child.once("close", (code) => finish(code === 0 ? { ok: true } : { ok: false, reason: `VS Code exited with code ${code}.` }));
  });
}

async function runWithAnyCommand(args: string[]) {
  let last: RunResult = { ok: false, reason: "VS Code's `code` command was not found.", notFound: true };
  for (const command of codeCommands()) {
    last = await run(command, args);
    if (last.ok || !last.notFound) return { ...last, command };
  }
  return { ...last, command: "" };
}

const safeText = /^[\p{L}\p{N} .,:_-]+$/u;
const safePath = (value: string) => value.length > 0 && !/["\r\n`$%^&|<>]/.test(value);

/**
 * Opens an agent chat with the prompt already filled in and running, in the VS Code window for this project.
 * Resolves with a reason instead of throwing, so callers can offer the clipboard fallback.
 */
export async function launchAgent(prompt: string, skillFile: string): Promise<{ launched: true } | { launched: false; reason: string }> {
  if (!safeText.test(prompt) || !safePath(skillFile) || !safePath(projectDirectory)) {
    return { launched: false, reason: "The request contains characters Pinpoint will not pass to another program." };
  }
  // Focus (or open) this project's window first, then give VS Code time to finish loading it; a chat opened mid-reload can fail to start.
  const focus = await runWithAnyCommand([projectDirectory]);
  if (!focus.ok) return { launched: false, reason: focus.reason };
  await new Promise((resolveDelay) => setTimeout(resolveDelay, Number(process.env.PINPOINT_CODE_DELAY_MS ?? 3500)));
  const chat = await runWithAnyCommand(["chat", "--reuse-window", "--mode", "agent", "--add-file", skillFile, prompt]);
  return chat.ok ? { launched: true } : { launched: false, reason: chat.reason };
}

const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** True when the Host header names this computer (or is absent), which blocks DNS-rebinding hosts. */
export function isLoopbackHost(request: Request) {
  const host = request.headers.get("host") ?? "";
  return !host || loopback.has(host.replace(/:\d+$/, ""));
}

/**
 * Local actions must come from the Queue page or the Pinpoint add-on, never from another website.
 * Browsers always send Origin on cross-site POSTs; tools without a browser (curl, the CLI) send none.
 */
export function isTrustedRequest(request: Request) {
  if (!isLoopbackHost(request)) return false;
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "moz-extension:" || url.protocol === "chrome-extension:" || (url.protocol === "http:" && url.host === host);
  } catch {
    return false;
  }
}
