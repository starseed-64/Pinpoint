import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { after, beforeEach, test } from "node:test";

const root = await mkdtemp(join(tmpdir(), "pinpoint-agent-test-"));
const project = join(root, "My Project-Café");
await mkdir(project);
const log = join(root, "code.log");
const failFlag = join(root, "code.fail");
const fake = join(root, "fake-code");
await writeFile(fake, `#!/bin/sh\nprintf '%s\\n' "$*" >> "${log}"\n[ -f "${failFlag}" ] && exit 1\nexit 0\n`);
await chmod(fake, 0o755);
process.env.FEEDBACK_PROJECT_ROOT = project;
process.env.PINPOINT_CODE_COMMAND = fake;
process.env.PINPOINT_CODE_DELAY_MS = "0";
const antigravityConfig = join(root, "agy-config");
process.env.PINPOINT_ANTIGRAVITY_CONFIG_DIR = antigravityConfig;
const { antigravitySkillPath, ensureSkill, globalAntigravitySkillPath, installedSkillPath, isTrustedRequest, launchAgent } = await import("../src/lib/agent.ts");
const { findNewSession, nameAgentSession } = await import("../src/lib/session-title.ts");
const { POST: handoff } = await import("../src/pages/api/handoff.ts");
const { POST: saveFeedback } = await import("../src/pages/api/feedback.ts");
const { agentPrompt, batchTitle, sendToAgent } = await import("../extension/handoff.mjs");
const { listHistory } = await import("../src/lib/history.ts");
after(() => rm(root, { recursive: true, force: true }));
beforeEach(async () => {
  await rm(log, { force: true });
  await rm(failFlag, { force: true });
  await rm(join(project, ".github"), { recursive: true, force: true });
  await rm(join(project, ".agents"), { recursive: true, force: true });
  await rm(antigravityConfig, { recursive: true, force: true });
  await rm(join(project, "Pinpoint"), { recursive: true, force: true });
});

const post = (body, headers = {}) => new Request("http://127.0.0.1:4321/api/handoff", { method: "POST", headers: { host: "127.0.0.1:4321", ...headers }, body: JSON.stringify(body) });
const calls = async () => (await readFile(log, "utf8").catch(() => "")).split("\n").filter(Boolean);
async function queueFix(comment = "Add breathing room") {
  const response = await saveFeedback({ request: new Request("http://127.0.0.1/api/feedback", { method: "POST", body: JSON.stringify({ page: { url: "https://example.test" }, element: { selector: "#hero" }, comment }) }) });
  assert.equal(response.status, 201);
}

test("the agent skill installs itself, stays current, and keeps a hand-edited earlier copy", async () => {
  await mkdir(antigravityConfig, { recursive: true });
  const first = await ensureSkill();
  assert.equal(first.status, "installed");
  assert.equal(first.path, installedSkillPath());
  assert.equal(await readFile(antigravitySkillPath(), "utf8"), await readFile(first.path, "utf8"));
  assert.equal(await readFile(globalAntigravitySkillPath(), "utf8"), await readFile(first.path, "utf8"));
  const installed = await readFile(first.path, "utf8");
  assert.match(installed, /^---\nname: pinpoint\n/);
  assert.match(installed, /Installed and kept up to date by Pinpoint/);
  assert.ok(installed.includes("node <local-Pinpoint-CLI> --local-kit history inspect <batch-id>"), "full kits use their local CLI without npm");
  assert.match(installed, /Do not download the npm package/);
  assert(installed.includes(JSON.stringify(join(process.cwd(), "scripts/cli.mjs"))));
  assert.equal((await ensureSkill()).status, "current");
  await writeFile(first.path, `${installed}\nA stale line from an older Pinpoint\n`);
  assert.equal((await ensureSkill()).status, "updated", "a stale managed copy is refreshed silently");
  const custom = "---\nname: pinpoint\ndescription: my own version\n---\nMy hand edits\n";
  await writeFile(first.path, custom);
  const replaced = await ensureSkill();
  assert.equal(replaced.status, "updated");
  assert.equal(await readFile(replaced.previous, "utf8"), custom, "the user's earlier copy is kept");
  assert.match(await readFile(first.path, "utf8"), /Installed and kept up to date/);
  await writeFile(first.path, custom);
  await ensureSkill();
  assert.equal(await readFile(replaced.previous, "utf8"), custom, "an existing backup is never overwritten");
});

test("the agent skill installed under the old touchup name is replaced, but a hand-made one stays", async () => {
  const legacy = join(project, ".github", "skills", "touchup", "SKILL.md");
  await mkdir(join(project, ".github", "skills", "touchup"), { recursive: true });
  await writeFile(legacy, "---\nname: touchup\n---\n<!-- Installed and kept up to date by Pinpoint. Edits here are replaced on update; copy this file to a new skill folder to customize it. -->\n");
  await ensureSkill();
  await assert.rejects(readFile(legacy, "utf8"), { code: "ENOENT" }, "Pinpoint's own old copy is removed");
  await mkdir(join(project, ".github", "skills", "touchup"), { recursive: true });
  await writeFile(legacy, "---\nname: touchup\n---\nMy own notes\n");
  await ensureSkill();
  assert.equal(await readFile(legacy, "utf8"), "---\nname: touchup\n---\nMy own notes\n", "a hand-made skill is left alone");
});

test("launching focuses this project's window, then opens an agent chat with the skill attached", async () => {
  const skill = (await ensureSkill()).path;
  const result = await launchAgent(agentPrompt("batch", "12345678-1234-1234-1234-123456789abc"), skill);
  assert.deepEqual(result, { launched: true });
  const [focus, chat] = await calls();
  assert.equal(focus, project);
  assert.match(chat, new RegExp(`^chat --reuse-window --mode agent --add-file ${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} Pinpoint Queue Session\\. Use the attached Pinpoint skill to process my saved Pinpoint batch 12345678-1234-1234-1234-123456789abc`));
  assert.equal(chat.split("\n").length, 1, "the prompt is one plain line");
});

test("launch failures and unsafe text are reported without running anything dangerous", async () => {
  await writeFile(failFlag, "");
  assert.equal((await launchAgent("Process my saved batch", "/tmp/SKILL.md")).launched, false);
  await rm(failFlag);
  await rm(log, { force: true });
  for (const unsafe of ["batch; rm -rf /", "batch $(whoami)", "batch `id`", "line\nbreak", "a|b"]) {
    const result = await launchAgent(unsafe, "/tmp/SKILL.md");
    assert.equal(result.launched, false, unsafe);
  }
  assert.equal((await launchAgent("Process my batch", '/tmp/"quote/SKILL.md')).launched, false);
  assert.deepEqual(await calls(), [], "unsafe requests never reach another program");
  process.env.PINPOINT_CODE_COMMAND = join(root, "does-not-exist");
  const missing = await launchAgent("Process my saved batch", "/tmp/SKILL.md");
  process.env.PINPOINT_CODE_COMMAND = fake;
  assert.equal(missing.launched, false);
  assert.match(missing.reason, /not found|ENOENT/i);
});

test("only the Queue page, the add-on, and non-browser tools may trigger local actions", () => {
  const request = (headers) => new Request("http://127.0.0.1:4321/api/handoff", { method: "POST", headers });
  const good = [{ host: "127.0.0.1:4321" }, { host: "127.0.0.1:4321", origin: "http://127.0.0.1:4321" }, { host: "localhost:4321", origin: "http://localhost:4321" }, { host: "127.0.0.1:4321", origin: "moz-extension://6a2f1c0e-aaaa-bbbb-cccc-111122223333" }];
  const bad = [{ host: "127.0.0.1:4321", origin: "https://evil.example" }, { host: "127.0.0.1:4321", origin: "http://127.0.0.1:9999" }, { host: "127.0.0.1:4321", origin: "null" }, { host: "evil.example:4321", origin: "http://evil.example:4321" }, { host: "evil.example", }, { host: "127.0.0.1:4321", origin: "not a url" }];
  for (const headers of good) assert.equal(isTrustedRequest(request(headers)), true, JSON.stringify(headers));
  for (const headers of bad) assert.equal(isTrustedRequest(request(headers)), false, JSON.stringify(headers));
});

test("one handoff call saves the batch, installs the skill, and opens the agent; failures fall back to copyable text", async () => {
  assert.equal((await handoff({ request: post({ action: "submit" }) })).status, 400, "an empty Queue cannot be sent");
  await queueFix();
  assert.equal((await handoff({ request: post({ action: "submit" }, { origin: "https://evil.example" }) })).status, 403);
  assert.deepEqual(await calls(), [], "a rejected request launches nothing");
  const response = await handoff({ request: post({ action: "submit" }, { origin: "moz-extension://abc" }) });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.launched, true);
  assert.equal(result.count, 1);
  assert.match(result.batchId, /^[a-f0-9-]{36}$/);
  assert.equal(result.fallbackText, undefined);
  assert.equal(await readFile(installedSkillPath(), "utf8").then((text) => text.includes("name: pinpoint")), true);
  assert.equal((await calls()).length, 2);
  const batch = (await listHistory()).find((entry) => entry.id === result.batchId);
  assert.ok((await calls()).at(-1).includes(` ${batchTitle(batch.submittedAt)}. This chat is named after that date and time. Use the attached Pinpoint skill`), "the chat is titled like the batch in History");
  assert.equal((await handoff({ request: post({ action: "rollback", batchId: result.batchId }) })).status, 409, "nothing applied means nothing to roll back");

  await writeFile(failFlag, "");
  const failed = await (await handoff({ request: post({ action: "submit" }) })).json();
  assert.equal(failed.launched, false);
  assert.equal(failed.batchId, result.batchId, "retrying an unchanged Queue reuses its saved batch");
  assert.match(failed.fallbackText, new RegExp(`^/Pinpoint batch ${result.batchId}\\n\\nRead and follow`));
  assert.equal((await handoff({ request: post({ action: "other" }) })).status, 400);
  assert.equal((await handoff({ request: post({ action: "rollback", batchId: "not-a-uuid" }) })).status, 400);
});

test("every screen reports the same outcome and uses the clipboard only when VS Code cannot be opened", async () => {
  const original = globalThis.fetch;
  const reply = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });
  const copied = [];
  const clipboard = async (text) => { copied.push(text); };
  try {
    globalThis.fetch = reply({ batchId: "a".repeat(8) + "-1111-2222-3333-" + "b".repeat(12), count: 2, launched: true });
    const opened = await sendToAgent("http://x", { action: "submit" }, clipboard);
    assert.equal(opened.launched, true);
    assert.match(opened.message, /Opened your coding agent in VS Code with 2 fixes\. Nothing to paste\./);
    assert.deepEqual(copied, []);
    globalThis.fetch = reply({ batchId: "a".repeat(8) + "-1111-2222-3333-" + "b".repeat(12), count: 1, launched: false, reason: "not found", fallbackText: "/Pinpoint batch x" });
    const fallback = await sendToAgent("http://x", { action: "submit" }, clipboard);
    assert.equal(fallback.copied, true);
    assert.deepEqual(copied, ["/Pinpoint batch x"]);
    assert.match(fallback.message, /paste it into your agent chat/);
    const blocked = await sendToAgent("http://x", { action: "submit" }, async () => { throw new Error("denied"); });
    assert.match(blocked.message, /Copy this into your agent chat: \/Pinpoint batch x/);
    globalThis.fetch = reply({ error: "There are no fixes to submit." }, 400);
    await assert.rejects(sendToAgent("http://x", { action: "submit" }, clipboard), /no fixes to submit/);
  } finally {
    globalThis.fetch = original;
  }
});

test("only an unambiguous new chat in this project is renamed, never one that already existed", async () => {
  const folder = pathToFileURL(project).href;
  const launch = Date.parse("2026-12-02T10:00:00Z");
  const sessions = [
    { resource: "ahp-session:/old", title: "Old", createdAt: "2026-12-02T09:00:00Z", workingDirectories: [folder] },
    { resource: "ahp-session:/other-project", title: "Other", createdAt: "2026-12-02T10:00:01Z", workingDirectories: ["file:///somewhere/else"] },
    { resource: "ahp-session:/first", title: "First", createdAt: "2026-12-02T10:00:01Z", workingDirectories: [folder] },
    { resource: "ahp-session:/newest", title: "Newest", createdAt: "2026-12-02T10:00:03Z", workingDirectories: [folder] },
  ];
  assert.equal(findNewSession(sessions, launch, project), undefined, "two new chats in the folder: renaming either could be wrong");
  assert.equal(findNewSession(sessions, launch, project, new Set(["ahp-session:/first"]))?.resource, "ahp-session:/newest", "a chat that existed before launch is never chosen");
  assert.equal(findNewSession(sessions.slice(0, 3), launch, project)?.resource, "ahp-session:/first");
  assert.equal(findNewSession(sessions.slice(0, 2), launch, project), undefined);
  assert.equal(await nameAgentSession("Dec 2, 2026, 10:00 AM", launch), false, "skipped while a fake code command is configured");
});
