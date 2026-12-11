#!/usr/bin/env node
import { createHash } from "node:crypto";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(packageRoot, "extension/manifest.json"), "utf8"));
const port = 4321;
const origin = `http://127.0.0.1:${port}`;
const projectRoot = resolve(process.cwd());
const projectId = createHash("sha256").update(resolve(projectRoot, "Pinpoint")).digest("hex");
const stateRoot = join(homedir(), ".cache", "pinpoint");
const stateKey = createHash("sha256").update(projectRoot).digest("hex");
const logFile = join(stateRoot, `${stateKey}.log`);
const localKit = process.argv[2] === "--local-kit";
const voiceDirectory = resolve(process.env.PINPOINT_VOICE_DIR || (localKit ? join(packageRoot, ".voice") : join(stateRoot, "voice")));

function say(message) {
  process.stdout.write(`${message}\n`);
}

function fail(message) {
  process.stderr.write(`Pinpoint: ${message}\n`);
  process.exitCode = 1;
}

async function queueHealth() {
  try {
    const response = await fetch(`${origin}/api/feedback?health=1&details=1`, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

export function matchingProject(health, expected = { app: manifest.name, extensionId: manifest.browser_specific_settings.gecko.id, projectId }) {
  return health?.app === expected.app
    && health.extensionId === expected.extensionId
    && health.projectId === expected.projectId;
}

function listenerPids() {
  if (process.platform !== "darwin" && process.platform !== "linux") {
    throw new Error("Automatic restart is currently supported on macOS and Linux. Close the old Queue and retry.");
  }
  try {
    return execFileSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" })
      .trim().split(/\s+/).filter(Boolean).map(Number);
  } catch (error) {
    if (error.status === 1) return [];
    throw new Error("Could not safely identify the process using the Pinpoint port. Leave it running and ask for help.");
  }
}

function processDetails(pid) {
  const command = execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8" }).trim();
  const owner = execFileSync("ps", ["-p", String(pid), "-o", "user="], { encoding: "utf8" }).trim();
  const cwd = execFileSync("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"], { encoding: "utf8" })
    .split("\n").find((line) => line.startsWith("n"))?.slice(1);
  return { command, owner, cwd };
}

export function isPinpointServer(details, username = userInfo().username) {
  if (details.owner !== username || !details.cwd) return false;
  const script = resolve(details.cwd, "scripts/start.mjs");
  if (details.command === "node scripts/start.mjs") return true;
  if (!details.command.endsWith(` ${script}`)) return false;
  const executable = details.command.slice(0, -script.length - 1);
  return executable === "node" || (isAbsolute(executable) && basename(executable) === "node");
}

async function stopVerifiedQueue(health) {
  const pids = listenerPids();
  if (pids.length !== 1) throw new Error("The old Queue is running, but Pinpoint could not identify it safely. Leave it running and ask for help.");
  const pid = pids[0];
  const details = processDetails(pid);
  const metadata = JSON.parse(readFileSync(join(details.cwd, "package.json"), "utf8"));
  if (!matchingProject(health) || !["pinpoint", "@starseed-64/pinpoint-queue"].includes(metadata.name) || !isPinpointServer(details)) {
    throw new Error("A different or unrecognized service is using Pinpoint's port. It was left untouched.");
  }
  const current = await queueHealth();
  if (JSON.stringify(current) !== JSON.stringify(health)) throw new Error("The Queue changed during the update check. Nothing was stopped; retry.");
  const currentPids = listenerPids();
  if (currentPids.length !== 1 || currentPids[0] !== pid || JSON.stringify(processDetails(pid)) !== JSON.stringify(details)) {
    throw new Error("The Queue changed during the update check. Nothing was stopped; retry.");
  }
  process.kill(pid, "SIGTERM");
  for (let attempt = 0; attempt < 30; attempt++) {
    if (!listenerPids().length) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error("The old Queue did not stop in time. Nothing else was changed.");
}

async function ensureProjectSkill() {
  process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
  const previousDirectory = process.cwd();
  try {
    process.chdir(packageRoot);
    const { ensureSkill } = await import(existsSync(join(packageRoot, "dist/cli/agent.js")) ? "../dist/cli/agent.js" : "../src/lib/agent.ts");
    const skill = await ensureSkill();
    if (skill.status !== "current") say(`Pinpoint skill ${skill.status}: ${skill.path}`);
    if (skill.previous) say(`Your earlier skill was kept as ${skill.previous}`);
  } finally {
    process.chdir(previousDirectory);
  }
}

async function startQueue() {
  if (!existsSync(join(packageRoot, "dist/server/entry.mjs"))) {
    throw new Error("This Queue package is missing its built server. Reinstall Pinpoint and try again.");
  }
  const health = await queueHealth();
  if (health && matchingProject(health) && health.projectGuard && health.version === manifest.version && health.kitDirectory === packageRoot) {
    await ensureProjectSkill();
    say(`Pinpoint Queue is already up to date for ${projectRoot}.`);
    return;
  }
  if (health) {
    if (!matchingProject(health)) throw new Error("Another project's Queue is using port 4321. It was left untouched.");
    if (process.platform === "win32") throw new Error("An older Queue is running. Stop it from the session that started it, then retry. No process was stopped.");
    await ensureProjectSkill();
    await stopVerifiedQueue(health);
    say("Updating the Queue. Saved fixes are preserved.");
  } else {
    await ensureProjectSkill();
  }

  mkdirSync(stateRoot, { recursive: true, mode: 0o700 });
  writeFileSync(logFile, "", { mode: 0o600 });
  const log = openSync(logFile, "a", 0o600);
  const child = spawn(process.execPath, [join(packageRoot, "scripts/start.mjs")], {
    cwd: packageRoot,
    detached: true,
    stdio: ["ignore", log, log],
    env: { ...process.env, FEEDBACK_PROJECT_ROOT: projectRoot, PINPOINT_VOICE_DIR: voiceDirectory, HOST: "127.0.0.1", PORT: String(port) },
  });
  let spawnError;
  child.once("error", (error) => { spawnError = error; });
  closeSync(log);
  child.unref();
  for (let attempt = 0; attempt < 40; attempt++) {
    if (spawnError) throw new Error(`Could not start the Queue: ${spawnError.message}`);
    if (child.exitCode !== null) break;
    const current = await queueHealth();
    if (matchingProject(current) && current.projectGuard && current.version === manifest.version) {
      if (child.exitCode !== null) break;
      say(`Pinpoint Queue is ready for ${projectRoot}.`);
      say("Return to the extension and retry; your saved fixes are preserved.");
      return;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  throw new Error(`The Queue did not become ready. See its startup log at ${logFile}.`);
}

async function run() {
  process.env.PINPOINT_MANAGED_PACKAGE = localKit ? "0" : "1";
  const [command = "start", ...args] = process.argv.slice(localKit ? 3 : 2);
  if (command === "history") {
    const result = spawnSync(process.execPath, [join(packageRoot, "scripts/history.mjs"), ...args], {
      cwd: projectRoot,
      env: { ...process.env, FEEDBACK_PROJECT_ROOT: projectRoot },
      stdio: "inherit",
    });
    process.exitCode = result.status ?? 1;
    return;
  }
  if (args.length) throw new Error("Run Pinpoint from the website project folder; extra arguments are not supported.");
  if (command === "setup-voice") {
    const result = spawnSync(process.execPath, [join(packageRoot, "scripts/setup-voice.mjs")], {
      cwd: packageRoot,
      env: { ...process.env, PINPOINT_VOICE_DIR: voiceDirectory },
      stdio: "inherit",
    });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    return;
  }
  if (command === "start") return startQueue();
  if (command === "status") {
    const health = await queueHealth();
    if (!matchingProject(health)) throw new Error("No Pinpoint Queue is running for this project.");
    say(`Pinpoint Queue ${health.version} is running for ${projectRoot}.`);
    return;
  }
  throw new Error(`Unknown command "${command}". Use "start", "status", "history", or "setup-voice".`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch((error) => fail(error instanceof Error ? error.message : String(error)));
}
