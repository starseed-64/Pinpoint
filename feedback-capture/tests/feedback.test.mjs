import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { after, beforeEach, test } from "node:test";
import { chmod, mkdtemp, open, readFile, readdir, rm, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const fixtureDirectory = await mkdtemp(join(tmpdir(), "pinpoint-api-test-"));
const projectRoot = join(fixtureDirectory, "My Project-Caf\u00e9");
await fs.mkdir(projectRoot);
process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
const { GET, POST, PUT, DELETE } = await import("../src/pages/api/feedback.ts");
const { POST: openFolder } = await import("../src/pages/api/open-folder.ts");
const { GET: getTheme, PUT: putTheme } = await import("../src/pages/api/theme.ts");
const { GET: getScreenshot, PUT: putScreenshot } = await import("../src/pages/api/screenshot.ts");
const inbox = join(projectRoot, "Pinpoint");
const indexPath = join(inbox, ".pinpoint-pages.json");
const sequencePath = join(inbox, ".pinpoint-sequences.json");
after(() => rm(fixtureDirectory, { recursive: true, force: true }));
beforeEach(async () => {
  const response = await DELETE({ request: new Request("http://127.0.0.1/api/feedback?all=1", { method: "DELETE" }) });
  assert.equal(response.status, 200);
  await rm(sequencePath, { force: true });
});

async function save(url, comment = "Fix this button", element = { tag: "button", selector: "#save" }) {
  const response = await POST({
    request: new Request("http://127.0.0.1/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page: { url }, element, comment }),
    }),
  });
  assert.equal(response.status, 201);
  return (await response.json()).name;
}

function feedbackBody(bytes, comment = "Fix this button") {
  const payload = { page: { url: "https://example.com/a" }, element: { tag: "button", selector: "#save" }, comment, padding: "" };
  payload.padding = " ".repeat(bytes - Buffer.byteLength(JSON.stringify(payload)));
  return JSON.stringify(payload);
}

test("feedback accepts exactly 16,000 bytes and rejects larger bodies regardless of Content-Length", async () => {
  const accepted = await POST({
    request: new Request("http://127.0.0.1/api/feedback", { method: "POST", body: feedbackBody(16_000) }),
  });
  assert.equal(accepted.status, 201);
  const before = await readdir(inbox);
  for (const headers of [{}, { "Content-Length": "1" }]) {
    const response = await POST({
      request: new Request("http://127.0.0.1/api/feedback", { method: "POST", headers, body: feedbackBody(16_001) }),
    });
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { error: "Feedback is too large." });
  }
  assert.deepEqual(await readdir(inbox), before);
});

test("the streamed byte limit cancels oversized input before reading the rest or parsing JSON", async () => {
  let cancelled = false;
  let reads = 0;
  const body = new ReadableStream({
    pull(controller) {
      reads++;
      if (reads === 1) controller.enqueue(new Uint8Array(8_000));
      else if (reads === 2) controller.enqueue(new Uint8Array(8_001));
      else throw new Error("The oversized request should have been cancelled.");
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  const response = await POST({
    request: new Request("http://127.0.0.1/api/feedback", { method: "POST", body, duplex: "half" }),
  });
  assert.equal(response.status, 413);
  assert(cancelled);
  assert.equal(reads, 2);
  assert.deepEqual(await (await GET({ request: new Request("http://127.0.0.1/api/feedback?count=1") })).json(), { count: 0 });
});

test("streamed UTF-8 feedback retains split characters and the limit counts bytes, not characters", async () => {
  const comment = "\u{1F41B} needs fixing";
  const bytes = Buffer.from(feedbackBody(16_000, comment));
  const split = bytes.indexOf(Buffer.from("\u{1F41B}")) + 2;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, split));
      controller.enqueue(bytes.subarray(split));
      controller.close();
    },
  });
  const accepted = await POST({
    request: new Request("http://127.0.0.1/api/feedback", { method: "POST", body, duplex: "half" }),
  });
  assert.equal(accepted.status, 201);
  const { name } = await accepted.json();
  assert.equal(await readFile(join(inbox, name), "utf8"), `**Target:** #save\n**Fix:** ${comment}\n`);
  const oversized = feedbackBody(16_001, comment);
  assert(oversized.length < 16_000);
  const rejected = await POST({
    request: new Request("http://127.0.0.1/api/feedback", { method: "POST", body: oversized }),
  });
  assert.equal(rejected.status, 413);
});

test("health identifies the feedback root without creating the inbox", async () => {
  await rm(inbox, { recursive: true, force: true });
  const response = await GET({ request: new Request("http://127.0.0.1/api/feedback?health=1") });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const manifest = JSON.parse(await readFile(new URL("../extension/manifest.json", import.meta.url), "utf8"));
  assert.deepEqual(await response.json(), { app: "Pinpoint", extensionId: manifest.browser_specific_settings.gecko.id, version: manifest.version, projectId: createHash("sha256").update(inbox).digest("hex") });
  const details = await GET({ request: new Request("http://127.0.0.1/api/feedback?health=1&details=1", { headers: { host: "127.0.0.1", origin: "moz-extension://test" } }) });
  assert.deepEqual(await details.json(), { app: "Pinpoint", extensionId: manifest.browser_specific_settings.gecko.id, version: manifest.version, projectId: createHash("sha256").update(inbox).digest("hex"), projectRoot, kitDirectory: process.cwd(), platform: process.platform, projectGuard: true });
  const untrusted = await GET({ request: new Request("http://127.0.0.1/api/feedback?health=1&details=1", { headers: { host: "127.0.0.1", origin: "https://example.com" } }) });
  assert.equal(untrusted.status, 403);
  await assert.rejects(stat(inbox), { code: "ENOENT" });
});

test("targets retain identifying ancestors, positional context, and escaped test IDs", async () => {
  const cases = [
    {
      selector: "#billing > div > div:nth-of-type(2) > button:nth-of-type(1)",
      attributes: {},
      target: "#billing > div > div:nth-of-type(2) > button:nth-of-type(1)",
    },
    {
      selector: "#billing > div > button:nth-of-type(2)",
      attributes: { "aria-label": "Save" },
      target: '#billing > div > button:nth-of-type(2)[aria-label="Save"]',
    },
    {
      selector: String.raw`section[data-testid="outer"] > div[data-testid="card\"\\details"] > div > button:nth-of-type(2)`,
      attributes: { "aria-label": "Save" },
      target: String.raw`[data-testid="card\"\\details"] > div > button:nth-of-type(2)[aria-label="Save"]`,
    },
    {
      selector: '#billing > button[data-testid="save"]',
      attributes: { "data-testid": "save", "aria-label": "Save" },
      target: '[data-testid="save"]',
    },
  ];
  for (const { selector, attributes, target } of cases) {
    const name = await save("https://example.com/a", "Fix this button", { tag: "button", selector, attributes });
    assert.equal(await readFile(join(inbox, name), "utf8"), `**Target:** ${target}\n**Fix:** Fix this button\n`);
  }
});

test("legacy notes retain their captured ancestor when compacted without rewriting the original", async () => {
  const name = await save("https://example.com/a");
  const legacy = "Page: https://example.com/a\nElement: button\nSelector: `#billing > div > div > button`\n## Requested changes\nFix this button\n";
  await writeFile(join(inbox, name), legacy);
  const response = await GET({ request: new Request("http://127.0.0.1/api/feedback") });
  assert.deepEqual(await response.json(), {
    items: [{ name, content: "**Target:** #billing > div > div > button\n**Fix:** Fix this button\n" }],
  });
  assert.equal(await readFile(join(inbox, name), "utf8"), legacy);
});

test("metadata rewrites replace a complete note atomically and preserve its access permissions", async () => {
  const name = await save("https://example.com/a", "First line\n\nSecond line");
  const path = join(inbox, name);
  const original = await readFile(path, "utf8");
  await chmod(path, 0o600);
  const permissions = (await stat(path)).mode & 0o777;
  const handle = await open(path, "r");
  try {
    await save("https://example.com/b");
    assert.equal(await handle.readFile("utf8"), original);
    assert.equal(await readFile(path, "utf8"), `Page: https://example.com/a\n${original}`);
    assert.equal((await stat(path)).mode & 0o777, permissions);
    assert(!(await readdir(inbox)).some((filename) => filename.endsWith(".tmp")));
  } finally {
    await handle.close();
  }
});

test("failed note rewrites preserve the original, clean up partial files, and allow a retry", async (t) => {
  const name = await save("https://example.com/a", "First line\n\nSecond line");
  const path = join(inbox, name);
  const original = await readFile(path, "utf8");
  const originalWriteFile = fs.writeFile;
  const errors = [];
  try {
    t.mock.method(fs, "writeFile", async (destination, content, options) => {
      if (destination === path || (typeof destination === "string" && destination.startsWith(`${path}.`))) {
        await originalWriteFile(destination, "Partial write", options);
        throw Object.assign(new Error("Simulated disk-full failure."), { code: "ENOSPC" });
      }
      return originalWriteFile(destination, content, options);
    });
    syncBuiltinESMExports();
    t.mock.method(console, "error", (...args) => errors.push(args));
    const response = await POST({
      request: new Request("http://127.0.0.1/api/feedback", {
        method: "POST",
        body: JSON.stringify({ page: { url: "https://example.com/b" }, element: { tag: "button", selector: "#save" }, comment: "Fix this button" }),
      }),
    });
    assert.equal(response.status, 500);
    assert.match((await response.json()).error, /Could not access/);
    assert.equal(errors.length, 1);
    assert.equal(await readFile(path, "utf8"), original);
    assert(!(await readdir(inbox)).some((filename) => filename.endsWith(".tmp")));
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  await save("https://example.com/b");
  assert.equal(await readFile(path, "utf8"), `Page: https://example.com/a\n${original}`);
});

test("multiline descriptions retain blank lines, Markdown, and context-like labels", async () => {
  const comment = "First line\n\n\nPage: keep this instruction\nText: keep this too\n- Last line";
  const name = await save("https://example.com/a?private=1#details", comment);
  const expected = `**Target:** #save\n**Fix:** ${comment}\n`;
  assert.equal(await readFile(join(inbox, name), "utf8"), expected);
  await save("https://example.com/b");
  assert.equal(await readFile(join(inbox, name), "utf8"), `Page: https://example.com/a\n${expected}`);
});

test("concurrent saves retain every route and normalize page identity", async () => {
  const names = await Promise.all([
    save("https://example.com/a/?query=1"),
    save("https://example.com/b#section"),
    save("https://example.com/a?query=2"),
  ]);
  const index = JSON.parse(await readFile(indexPath, "utf8"));
  assert.deepEqual(names.map((name) => index[name]), ["https://example.com/a", "https://example.com/b", "https://example.com/a"]);
  for (const name of names) assert((await readFile(join(inbox, name), "utf8")).startsWith(`Page: ${index[name]}\n`));
  assert(!(await readdir(inbox)).some((name) => name.endsWith(".tmp")));
});

test("filenames use the project and local date, allocate concurrent numbers, and never reuse deleted numbers", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 10, 24, 12).getTime() });
  const prefix = "Fix-My-Project-Caf\u00e9-24-11-2026-";
  assert.equal(await save("https://example.com/a"), `${prefix}001.md`);
  const names = await Promise.all(Array.from({ length: 8 }, () => save("https://example.com/a")));
  assert.deepEqual(names.sort(), Array.from({ length: 8 }, (_, index) => `${prefix}${String(index + 2).padStart(3, "0")}.md`));
  assert.equal(new Set(names).size, 8);
  await DELETE({ request: new Request("http://127.0.0.1/api/feedback?all=1", { method: "DELETE" }) });
  assert.equal(await save("https://example.com/a"), `${prefix}010.md`);
  t.mock.timers.setTime(new Date(2026, 10, 25, 12).getTime());
  assert.equal(await save("https://example.com/a"), "Fix-My-Project-Caf\u00e9-25-11-2026-001.md");
});

test("existing sequences beyond 999 and legacy notes retain their names, order, and screenshot associations", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 10, 24, 12).getTime() });
  await fs.mkdir(inbox, { recursive: true });
  const legacy = "fix-1690000000000-abcd1234.md";
  const existing = "Fix-My-Project-Caf\u00e9-24-11-2026-999.md";
  const content = "**Target:** #old\n**Fix:** Keep this fix\n";
  await writeFile(join(inbox, legacy), content);
  await writeFile(join(inbox, legacy.replace(/\.md$/, ".png")), pngBytes);
  await writeFile(join(inbox, existing), content);
  const next = await save("https://example.com/a");
  assert.equal(next, "Fix-My-Project-Caf\u00e9-24-11-2026-1000.md");
  for (const name of [existing, next]) await fs.utimes(join(inbox, name), new Date(), new Date());
  const items = await listItems();
  assert.deepEqual(items.map((item) => item.name), [next, existing, legacy]);
  assert.equal(items.find((item) => item.name === legacy).screenshot, true);
  assert.equal(await readFile(join(inbox, existing), "utf8"), content);
  assert.equal(await readFile(join(inbox, legacy), "utf8"), content);
  const shot = await getScreenshot({ request: new Request(`http://127.0.0.1/api/screenshot?name=${legacy}`) });
  assert.equal(shot.status, 200);
});

test("an exclusive-write collision advances the sequence without overwriting the competing note", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 10, 24, 12).getTime() });
  const colliding = join(inbox, "Fix-My-Project-Caf\u00e9-24-11-2026-001.md");
  const content = "**Target:** #other\n**Fix:** Another writer's fix\n";
  const originalWriteFile = fs.writeFile;
  let inserted = false;
  try {
    t.mock.method(fs, "writeFile", async (destination, data, options) => {
      if (destination === colliding && !inserted) {
        inserted = true;
        await originalWriteFile(destination, content, { flag: "wx" });
      }
      return originalWriteFile(destination, data, options);
    });
    syncBuiltinESMExports();
    assert.equal(await save("https://example.com/a"), "Fix-My-Project-Caf\u00e9-24-11-2026-002.md");
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.equal(inserted, true);
  assert.equal(await readFile(colliding, "utf8"), content);
});

test("a corrupt sequence index fails explicitly without creating a duplicate and recovers after repair", async (t) => {
  const first = await save("https://example.com/a");
  const originalIndex = await readFile(sequencePath, "utf8");
  const errors = [];
  t.mock.method(console, "error", (...args) => errors.push(args));
  await writeFile(sequencePath, "{broken");
  const response = await POST({ request: new Request("http://127.0.0.1/api/feedback", {
    method: "POST",
    body: JSON.stringify({ page: { url: "https://example.com/a" }, element: { selector: "#save" }, comment: "Keep it safe" }),
  }) });
  assert.equal(response.status, 500);
  assert.match((await response.json()).error, /Could not access/);
  assert.equal(errors.length, 1);
  assert.deepEqual((await listItems()).map((item) => item.name), [first]);
  await writeFile(sequencePath, originalIndex);
  assert.match(await save("https://example.com/a"), /-002\.md$/);
});

test("count and listing do not rewrite notes or metadata; externally deleted notes disappear", async () => {
  const first = await save("https://example.com/a");
  const second = await save("https://example.com/b");
  await unlink(join(inbox, second));
  const paths = [join(inbox, first), indexPath];
  const before = await Promise.all(paths.map(async (path) => ({ content: await readFile(path, "utf8"), mtime: (await stat(path)).mtimeMs })));
  const count = await GET({ request: new Request("http://127.0.0.1/api/feedback?count=1") });
  assert.deepEqual(await count.json(), { count: 1 });
  const response = await GET({ request: new Request("http://127.0.0.1/api/feedback") });
  const { items } = await response.json();
  assert.equal(items.length, 1);
  assert(!items[0].content.startsWith("Page:"));
  const afterRead = await Promise.all(paths.map(async (path) => ({ content: await readFile(path, "utf8"), mtime: (await stat(path)).mtimeMs })));
  assert.deepEqual(afterRead, before);
});

test("deleting the other page removes redundant page context without truncating the remaining fix", async () => {
  const first = await save("https://example.com/a", "First\nSecond");
  const second = await save("https://example.com/b");
  const response = await DELETE({ request: new Request(`http://127.0.0.1/api/feedback?name=${second}`, { method: "DELETE" }) });
  assert.equal(response.status, 204);
  assert.equal(await readFile(join(inbox, first), "utf8"), "**Target:** #save\n**Fix:** First\nSecond\n");
});

test("a corrupt index produces an explicit error without rewriting notes; the queue recovers", async () => {
  const name = await save("https://example.com/a");
  const original = await readFile(join(inbox, name), "utf8");
  await writeFile(indexPath, "{broken");
  const count = await GET({ request: new Request("http://127.0.0.1/api/feedback?count=1") });
  assert.deepEqual(await count.json(), { count: 1 });
  const originalError = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args);
  try {
    const response = await GET({ request: new Request("http://127.0.0.1/api/feedback") });
    assert.equal(response.status, 500);
    assert.match((await response.json()).error, /Could not access/);
    assert.equal(errors.length, 1);
    assert.equal(await readFile(join(inbox, name), "utf8"), original);
  } finally {
    console.error = originalError;
  }
  await writeFile(indexPath, JSON.stringify({ [name]: "https://example.com/a" }));
  assert.equal((await GET({ request: new Request("http://127.0.0.1/api/feedback") })).status, 200);
});

test("reading an empty inbox does not create its directory", async () => {
  await rm(inbox, { recursive: true, force: true });
  const response = await GET({ request: new Request("http://127.0.0.1/api/feedback") });
  assert.deepEqual(await response.json(), { items: [] });
  const count = await GET({ request: new Request("http://127.0.0.1/api/feedback?count=1") });
  assert.deepEqual(await count.json(), { count: 0 });
  await assert.rejects(stat(inbox), { code: "ENOENT" });
});

test("editing a fix rewrites only the fix text, keeps page context, and rejects invalid edits", async () => {
  const first = await save("https://example.com/a", "Original fix");
  const second = await save("https://example.com/b", "Other fix");
  const edit = (name, body) => PUT({
    request: new Request(`http://127.0.0.1/api/feedback?name=${encodeURIComponent(name)}`, { method: "PUT", body: typeof body === "string" ? body : JSON.stringify(body) }),
  });

  const response = await edit(first, { fix: "  Line one\n\nLine two  " });
  assert.equal(response.status, 200);
  assert.equal(await readFile(join(inbox, first), "utf8"), "Page: https://example.com/a\n**Target:** #save\n**Fix:** Line one\n\nLine two\n");
  assert.match(await readFile(join(inbox, second), "utf8"), /\*\*Fix:\*\* Other fix\n$/);

  for (const body of [{ fix: "   " }, { fix: "x".repeat(5001) }, { other: "x" }, "not json"]) {
    assert.equal((await edit(first, body)).status, 400);
  }
  assert.equal((await edit("../escape.md", { fix: "x" })).status, 400);
  assert.equal((await edit("fix-missing.md", { fix: "x" })).status, 404);
  assert.match(await readFile(join(inbox, first), "utf8"), /Line one/);
});

test("opening the Inbox folder is refused unless the request comes from the Inbox page itself", async () => {
  for (const headers of [{}, { Host: "127.0.0.1:4321" }, { Host: "127.0.0.1:4321", Origin: "https://evil.example" }]) {
    const response = await openFolder({ request: new Request("http://127.0.0.1:4321/api/open-folder", { method: "POST", headers }) });
    assert.equal(response.status, 403);
  }
});

test("the chosen theme is stored for the Inbox page and unknown themes are rejected", async () => {
  assert.deepEqual(await (await getTheme({})).json(), { theme: "dark" });
  const put = (body) => putTheme({ request: new Request("http://127.0.0.1/api/theme", { method: "PUT", headers: { "Content-Type": "application/json" }, body }) });
  assert.equal((await put(JSON.stringify({ theme: "vice" }))).status, 200);
  assert.deepEqual(await (await getTheme({})).json(), { theme: "vice" });
  for (const body of [JSON.stringify({ theme: "neon" }), "not json", JSON.stringify({})]) assert.equal((await put(body)).status, 400);
  assert.deepEqual(await (await getTheme({})).json(), { theme: "vice" });
  assert.equal((await put(JSON.stringify({ theme: "glass" }))).status, 200);
  assert.deepEqual(await (await getTheme({})).json(), { theme: "dark" }, "legacy Cyberpunk requests migrate to Pinpoint Dark");
  await writeFile(join(inbox, ".pinpoint-theme.json"), JSON.stringify({ theme: "glass" }));
  assert.deepEqual(await (await getTheme({})).json(), { theme: "dark" }, "saved Cyberpunk preferences remain readable");
});

const pngBytes = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("not a real picture")]);
const listItems = async () => (await (await GET({ request: new Request("http://127.0.0.1/api/feedback") })).json()).items;

test("a type is saved on the note, survives edits and page sync, and unknown types are ignored", async () => {
  const post = async (tag, url) => {
    const response = await POST({ request: new Request("http://127.0.0.1/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page: { url }, element: { tag: "a", selector: "#a" }, comment: "Change it", tag }),
    }) });
    assert.equal(response.status, 201);
    return (await response.json()).name;
  };
  const typed = await post("layout", "https://example.com/a");
  const untyped = await post("nonsense", "https://example.com/b");
  const content = async (name) => (await listItems()).find((item) => item.name === name).content;
  assert.equal(await content(typed), "Page: https://example.com/a\n**Target:** #a\n**Type:** Layout\n**Fix:** Change it\n");
  assert.doesNotMatch(await content(untyped), /Type:/);
  const edit = await PUT({ request: new Request(`http://127.0.0.1/api/feedback?name=${typed}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fix: "Edited" }) }) });
  assert.equal(edit.status, 200);
  assert.match(await content(typed), /\*\*Type:\*\* Layout\n\*\*Fix:\*\* Edited\n$/);
  await post("performance", "https://example.com/c");
  assert.equal(await post("bug", "https://example.com/d").then(content).then((text) => /Type:/.test(text)), false, "retired categories are not accepted for new notes");
  assert.match(await readFile(join(inbox, typed), "utf8"), /\*\*Type:\*\* Layout/);
});

test("a fix's category can be changed or cleared while editing, and unknown categories are rejected", async () => {
  const name = await save("https://example.com/a", "Original");
  const edit = (body) => PUT({ request: new Request(`http://127.0.0.1/api/feedback?name=${name}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  const read = () => readFile(join(inbox, name), "utf8");
  assert.equal((await edit({ fix: "Reworded", type: "media" })).status, 400, "category values are the capitalised names");
  assert.equal((await edit({ fix: "Reworded", type: "Logic" })).status, 400, "retired categories cannot be chosen");
  assert.equal((await edit({ fix: "Reworded", type: "Interaction" })).status, 200);
  assert.equal(await read(), "**Target:** #save\n**Type:** Interaction\n**Fix:** Reworded\n");
  assert.equal((await edit({ fix: "Again" })).status, 200);
  assert.match(await read(), /\*\*Type:\*\* Interaction\n\*\*Fix:\*\* Again\n$/, "editing only the fix keeps the category");
  assert.equal((await edit({ fix: "Again", type: "Performance" })).status, 200);
  assert.equal(await read(), "**Target:** #save\n**Type:** Performance\n**Fix:** Again\n");
  assert.equal((await edit({ fix: "Again", type: "" })).status, 200);
  assert.equal(await read(), "**Target:** #save\n**Fix:** Again\n");
});

test("the extension offers the same categories as the Inbox", async () => {
  const { categories } = await import("../src/lib/categories.ts");
  for (const file of ["extension/content.js"]) {
    const source = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
    for (const { name, summary } of categories) {
      assert(source.includes(`name: "${name}", summary: "${summary}"`), `${file} lists ${name}: ${summary}`);
    }
    assert.doesNotMatch(source, /name: "Logic"/);
  }
});

test("screenshots are stored beside their note, listed, validated, and removed with it", async () => {
  const name = await save("https://example.com/a", "With picture");
  const other = await save("https://example.com/a", "Without picture");
  const put = (target, body) => putScreenshot({ request: new Request(`http://127.0.0.1/api/screenshot?name=${target}`, { method: "PUT", headers: { "Content-Type": "image/png" }, body }) });
  assert.equal((await put(name, "plain text")).status, 400);
  assert.equal((await put("fix-0-missing.md", pngBytes)).status, 404);
  assert.equal((await put("../escape.md", pngBytes)).status, 400);
  assert.equal((await put(name, Buffer.concat([pngBytes, Buffer.alloc(4_000_001)]))).status, 413);
  assert.equal((await put(name, pngBytes)).status, 200);
  const items = await listItems();
  assert.deepEqual(items.map((item) => [item.name, item.screenshot === true]).sort(), [[name, true], [other, false]].sort());
  const served = await getScreenshot({ request: new Request(`http://127.0.0.1/api/screenshot?name=${name}`) });
  assert.equal(served.headers.get("content-type"), "image/png");
  assert((Buffer.from(await served.arrayBuffer())).equals(pngBytes));
  assert.equal((await getScreenshot({ request: new Request(`http://127.0.0.1/api/screenshot?name=${other}`) })).status, 404);
  const remove = await DELETE({ request: new Request(`http://127.0.0.1/api/feedback?name=${name}`, { method: "DELETE" }) });
  assert.equal(remove.status, 204);
  assert.deepEqual((await readdir(inbox)).filter((file) => file.endsWith(".png")), []);
  await put(other, pngBytes);
  await DELETE({ request: new Request("http://127.0.0.1/api/feedback?all=1", { method: "DELETE" }) });
  assert.deepEqual((await readdir(inbox)).filter((file) => file.endsWith(".png")), []);
});

test("fixes list newest first, legacy notes order by file time, and edits never change the order", async () => {
  const oldest = join(inbox, "fix-zzzzzzzz.md");
  await fs.mkdir(inbox, { recursive: true });
  await writeFile(oldest, "**Target:** #old\n**Fix:** Legacy\n");
  const past = new Date(Date.now() - 60_000);
  await fs.utimes(oldest, past, past);
  const first = await save("https://example.com/a", "First");
  await new Promise((resolve) => setTimeout(resolve, 5));
  const second = await save("https://example.com/a", "Second");
  const names = async () => (await (await GET({ request: new Request("http://127.0.0.1/api/feedback") })).json()).items.map((item) => item.name);

  assert.deepEqual(await names(), [second, first, "fix-zzzzzzzz.md"]);
  for (const name of ["fix-zzzzzzzz.md", first]) {
    const response = await PUT({ request: new Request(`http://127.0.0.1/api/feedback?name=${name}`, { method: "PUT", body: JSON.stringify({ fix: "Edited" }) }) });
    assert.equal(response.status, 200);
  }
  assert.deepEqual(await names(), [second, first, "fix-zzzzzzzz.md"]);
});
