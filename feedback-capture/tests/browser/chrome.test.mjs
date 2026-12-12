import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright";

let projectRoot;
let extensionDir;
let server;
let context;
let worker;

before(async () => {
  projectRoot = await mkdtemp(join(tmpdir(), "pinpoint-chrome-test-"));
  process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
  process.env.ASTRO_NODE_AUTOSTART = "disabled";
  await mkdir(join(projectRoot, ".github/skills/pinpoint"), { recursive: true });
  await writeFile(join(projectRoot, ".github/skills/pinpoint/SKILL.md"), "---\nname: pinpoint\n---\n");
  await writeFile(join(projectRoot, "index.html"), '<!doctype html><title>Chrome fixture</title><h1 id="headline" style="margin:40px">Fix this headline</h1>');
  const { handler } = await import("../../dist/server/entry.mjs");
  server = createServer(handler);
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });

  await promisify(execFile)(process.execPath, ["scripts/package-chrome.mjs"]);
  extensionDir = join(projectRoot, "extension");
  await cp("artifacts/chrome/Pinpoint", extensionDir, { recursive: true });
  // Talk to this test's Queue instead of a real one on 4321.
  const inbox = join(extensionDir, "inbox.js");
  await writeFile(inbox, (await readFile(inbox, "utf8")).replace("http://127.0.0.1:4321", `http://127.0.0.1:${server.address().port}`));
  // shortcut: automation cannot click the toolbar icon, which grants activeTab to real users, so this copy gets host access instead.
  const manifestPath = join(extensionDir, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  manifest.host_permissions.push("<all_urls>");
  await writeFile(manifestPath, JSON.stringify(manifest));

  context = await chromium.launchPersistentContext(join(projectRoot, "profile"), {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`],
  });
  worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
});

after(async () => {
  await context?.close();
  if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
  if (projectRoot) await rm(projectRoot, { recursive: true, force: true });
});

async function clickInClosedShadow(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await page.waitForTimeout(300).then(() => cdp.send("DOM.getDocument", { depth: -1, pierce: true }));
  const find = (node) => node.localName && node.attributes && matches(node) ? node : [...(node.children ?? []), ...(node.shadowRoots ?? [])].map(find).find(Boolean);
  const matches = (node) => selector(Object.fromEntries(node.attributes.reduce((pairs, value, index, all) => index % 2 ? pairs : [...pairs, [value, all[index + 1]]], [])), node.localName);
  const node = find(root);
  assert(node, "the capture control exists");
  let model;
  for (let attempt = 0; !model && attempt < 50; attempt++) {
    ({ model } = await cdp.send("DOM.getBoxModel", { backendNodeId: node.backendNodeId }).catch(() => ({})));
    if (!model) await page.waitForTimeout(100);
  }
  assert(model, "the capture control is visible");
  const [x1, y1, , , x2, y2] = model.content;
  await page.mouse.click((x1 + x2) / 2, (y1 + y2) / 2);
}

test("Chrome loads Pinpoint as a service worker and explains file access", async () => {
  // Command-line extensions start with file access on, and toggling it disables them, so simulate Chrome's answer.
  const error = await worker.evaluate(async () => {
    const allowed = chrome.extension.isAllowedFileSchemeAccess;
    chrome.extension.isAllowedFileSchemeAccess = async () => false;
    try { return await verifySiteInbox("file:///index.html").then(() => "", error => error.guidance); }
    finally { chrome.extension.isAllowedFileSchemeAccess = allowed; }
  });
  assert.match(error, /Allow access to file URLs/);
  // Chrome leaves suggested keys unassigned on some Linux runners, so simulate the Mac answer everywhere.
  const shortcut = await worker.evaluate(async () => {
    const getAll = chrome.commands.getAll;
    chrome.commands.getAll = async () => [{ name: "start-element-selection", shortcut: "⌥⇧P" }];
    try { return (await browser.commands.getAll()).find((command) => command.name === "start-element-selection").shortcut; }
    finally { chrome.commands.getAll = getAll; }
  });
  assert.equal(shortcut, "Alt+Shift+P", "Chrome's Mac symbols use Pinpoint's shortcut format");

  await writeFile(join(projectRoot, ".pinpoint-sites.json"), JSON.stringify(["https://cooper.alex-kielwein.com", "http://localhost:3000"]));
  try {
    const matched = await worker.evaluate(async () => {
      const allowed = chrome.extension.isAllowedFileSchemeAccess;
      chrome.extension.isAllowedFileSchemeAccess = async () => false;
      try {
        const ok = await verifySiteInbox("http://localhost:3000/tasks");
        const rejected = await verifySiteInbox("https://example.com/").then(() => "", error => error.message);
        return { projectGuard: ok.projectGuard, rejected };
      } finally {
        chrome.extension.isAllowedFileSchemeAccess = allowed;
      }
    });
    assert.deepEqual(matched, { projectGuard: true, rejected: "Not a project page." });
  } finally {
    await rm(join(projectRoot, ".pinpoint-sites.json"), { force: true });
  }
});

test("Chrome saves a fix with its screenshot through the Queue", async () => {

  const page = await context.newPage();
  await page.goto(pathToFileURL(join(projectRoot, "index.html")).href);
  await page.bringToFront();
  const started = await worker.evaluate(async (url) => {
    const [tab] = await browser.tabs.query({ url });
    await verifySiteInbox(tab.url);
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ["chrome-compat.js", "content.js"] });
    return browser.tabs.sendMessage(tab.id, { type: "START_SELECTION" });
  }, page.url());
  assert.notEqual(started?.started, false);

  await page.locator("#headline").click();
  await clickInClosedShadow(page, (attributes, name) => name === "textarea");
  await page.keyboard.type("Make the headline bolder");
  await clickInClosedShadow(page, (attributes) => attributes.class === "save");
  await page.waitForFunction(() => !document.getElementById("__pinpoint-capture-host"));
  const files = await readdir(join(projectRoot, "Pinpoint"));
  const note = files.find((name) => name.endsWith(".md"));
  assert.match(await readFile(join(projectRoot, "Pinpoint", note), "utf8"), /Make the headline bolder/);
  assert(files.includes(note.replace(/\.md$/, ".png")), "the screenshot was captured and saved");

  const saved = await worker.evaluate(async (url) => {
    const [tab] = await browser.tabs.query({ url });
    const [{ result }] = await browser.scripting.executeScript({
      target: { tabId: tab.id },
      func: async () => {
        const failure = await browser.runtime.sendMessage({ type: "SET_QUEUE_READY", show: "yes" }).then(() => "", error => error.message);
        await browser.runtime.sendMessage({ type: "SET_QUEUE_READY", show: false });
        return failure;
      },
    });
    return result;
  }, page.url());
  assert.match(saved, /Cannot save the popup preference/, "listener errors reach the sender");
  assert.deepEqual(JSON.parse(await readFile(join(projectRoot, "Pinpoint", ".pinpoint-confirmation.json"), "utf8")), { showQueueReady: false });
});
