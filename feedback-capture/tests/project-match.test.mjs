import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

const temporary = await mkdtemp(join(tmpdir(), "pinpoint-project-match-"));
const root = join(temporary, "project");
const other = join(temporary, "project-other");
await mkdir(join(root, "pages"), { recursive: true });
await mkdir(other);
await writeFile(join(root, "pages", "index.html"), "page");
await writeFile(join(other, "index.html"), "other");
process.env.FEEDBACK_PROJECT_ROOT = root;
const { GET } = await import("../src/pages/api/project-match.ts");
after(() => rm(temporary, { recursive: true, force: true }));

const check = async (page, origin = "moz-extension://pinpoint") => {
  const url = new URL("http://127.0.0.1:4321/api/project-match");
  url.searchParams.set("page", page);
  return GET({ request: new Request(url, { headers: { host: "127.0.0.1:4321", origin } }) });
};
const matches = async path => (await (await check(pathToFileURL(path).href)).json()).matched;

test("only real files in the running project with its installed skill match", async () => {
  const file = join(root, "pages", "index.html");
  assert.equal(await matches(file), false);
  await mkdir(join(root, ".github/skills/pinpoint"), { recursive: true });
  const skill = join(root, ".github/skills/pinpoint/SKILL.md");
  await writeFile(skill, "---\nname: another-skill\n---\nname: pinpoint\n---\n");
  assert.equal(await matches(file), false);
  await writeFile(skill, "---\nname: pinpoint\n---\n");
  assert.equal(await matches(file), true);
  assert.equal(await matches(join(other, "index.html")), false, "sibling prefixes are not project membership");
  assert.equal(await matches(join(root, "missing.html")), false);
  await symlink(other, join(root, "escape"), process.platform === "win32" ? "junction" : "dir");
  assert.equal(await matches(join(root, "escape", "index.html")), false, "symlinks cannot escape the project");
  await mkdir(join(root, "pages", ".git"));
  assert.equal(await matches(file), false, "nested repositories do not inherit another project's Queue");
  await rm(join(root, "pages", ".git"), { recursive: true });
  await mkdir(join(root, "pages", ".github/skills/pinpoint"), { recursive: true });
  await writeFile(join(root, "pages", ".github/skills/pinpoint/SKILL.md"), "---\nname: pinpoint\n---\n");
  assert.equal(await matches(file), false, "nested projects use their own Queue");
});

test("websites and untrusted origins cannot claim a project match", async () => {
  assert.deepEqual(await (await check("https://example.com/")).json(), { matched: false });
  assert.equal((await check(pathToFileURL(join(root, "pages/index.html")).href, "https://example.com")).status, 403);
  for (const page of ["file://remote-host/index.html", "file://192.0.2.1/index.html"]) {
    const response = await check(page);
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "The local file address must be on this computer." });
  }
});

test("Send Queue preferences persist, validate input and report corrupt storage", async () => {
  const { GET:read, PUT:save } = await import("../src/pages/api/confirmation.ts");
  const request = (body, origin = "moz-extension://pinpoint") => new Request("http://127.0.0.1:4321/api/confirmation", {
    method:"PUT", headers:{ host:"127.0.0.1:4321",origin,"Content-Type":"application/json" }, body:JSON.stringify(body),
  });
  assert.deepEqual(await (await read()).json(),{ showQueueReady:true });
  assert.equal((await save({ request:request({ showQueueReady:"false" }) })).status,400);
  assert.equal((await save({ request:request({ showQueueReady:false },"https://example.com") })).status,403);
  assert.equal((await save({ request:request({ showQueueReady:false }) })).status,200);
  assert.deepEqual(await (await read()).json(),{ showQueueReady:false });
  await writeFile(join(root,"Pinpoint",".pinpoint-confirmation.json"),'{"showQueueReady":"wrong"}');
  assert.equal((await read()).status,500);
  assert.equal((await save({ request:request({ showQueueReady:true }) })).status,200);
  assert.deepEqual(await (await read()).json(),{ showQueueReady:true });
});
