import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { firefox } from "playwright";

const fixture = `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8"><title>Capture fixture</title></head>
  <body>
    <div id="big" style="width:900px;height:500px;background:#eee">Big block</div>
    <form action="/activated"><button id="submit" data-testid="submit" type="submit">Submit</button></form>
    <a id="link" href="/activated">Follow link</a>
    <script>
      window.activationEvents = [];
      for (const element of document.querySelectorAll("button, a")) {
        for (const name of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
          element.addEventListener(name, () => window.activationEvents.push(name));
        }
      }
    </script>
  </body>
</html>`;

let projectRoot;
let server;
let browser;
let baseUrl;

before(async () => {
  projectRoot = await mkdtemp(join(tmpdir(), "pinpoint-browser-test-"));
  process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
  process.env.ASTRO_NODE_AUTOSTART = "disabled";
  const { handler } = await import("../../dist/server/entry.mjs");
  server = createServer((request, response) => {
    const pathname = request.url?.split("?")[0];
    if (pathname === "/capture-fixture" || pathname === "/activated") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(pathname === "/capture-fixture" ? fixture : "<h1>Activated</h1>");
    } else {
      handler(request, response);
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  browser = await firefox.launch({ headless: true });
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    try {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
      }
    } finally {
      if (projectRoot) await rm(projectRoot, { recursive: true, force: true });
    }
  }
});

beforeEach(async () => {
  const response = await fetch(`${baseUrl}/api/feedback?all=1`, { method: "DELETE" });
  assert.equal(response.status, 200);
});

async function newPage(t) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(5_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

async function capturePage(t, settings = {}) {
  const page = await newPage(t);
  await page.goto(`${baseUrl}/capture-fixture`);
  await page.evaluate(([collectorUrl, settings]) => {
    const listeners = new Set();
    window.captureMessages = [];
    window.openedTabs = [];
    window.browser = {
      permissions: { contains: async () => true },
      commands: { onCommand: { addListener() {} } },
      storage: { local: { get: async (defaults) => ({ ...defaults, ...settings }) } },
      tabs: {
        create: async (tab) => window.openedTabs.push(tab),
        captureVisibleTab: async () => {
          const canvas = document.createElement("canvas");
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
          const context = canvas.getContext("2d");
          context.fillStyle = "#336699";
          context.fillRect(0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/png");
        },
      },
      runtime: {
        onMessage: {
          addListener: (listener) => listeners.add(listener),
          removeListener: (listener) => listeners.delete(listener),
        },
        sendMessage: async (message) => {
          window.captureMessages.push(message);
          for (const listener of listeners) {
            const result = await listener(message);
            if (result !== undefined) return result;
          }
          throw new Error("No extension message handler responded.");
        },
      },
    };
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => nativeFetch(
      typeof input === "string" ? input.replace("http://127.0.0.1:4321", collectorUrl) : input,
      init,
    );
    const attachShadow = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (init) {
      const root = attachShadow.call(this, init);
      // Retain the closed root for interaction without changing its mode.
      if (this.id === "__pinpoint-capture-host") window.captureShadow = root;
      return root;
    };
  }, [baseUrl, settings]);
  for (const filename of ["background.js", "content.js"]) {
    await page.addScriptTag({ path: fileURLToPath(new URL(`../../extension/${filename}`, import.meta.url)) });
  }
  return page;
}

async function captureControl(page, selector) {
  const handle = await page.evaluateHandle((selector) => window.captureShadow.querySelector(selector), selector);
  const element = handle.asElement();
  assert(element, `Missing capture control: ${selector}`);
  return element;
}

test("selection suppresses page gestures and native navigation; cancelling restores normal clicks", async (t) => {
  for (const selector of ["#submit", "#link"]) {
    const page = await capturePage(t);
    await page.locator(selector).click();
    const note = await captureControl(page, "textarea");
    await note.waitForElementState("visible");
    assert.equal(page.url(), `${baseUrl}/capture-fixture`);
    assert.deepEqual(await page.evaluate(() => Reflect.get(window, "activationEvents")), []);
    const cancel = await captureControl(page, ".cancel");
    await cancel.click();
    await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
    await Promise.all([
      page.waitForURL(/\/activated(?:\?|$)/),
      page.locator(selector).click(),
    ]);
  }
});

test("a fix can carry a type and an element screenshot, and the Inbox shows both", async (t) => {
  const page = await capturePage(t, { autoOpenInbox: true });
  await page.locator("#submit").click();
  const note = await captureControl(page, "textarea");
  await note.waitForElementState("visible");
  const select = await captureControl(page, "#feedback-category");
  assert.equal(await page.evaluate(() => window.captureShadow.querySelectorAll(".category").length), 0, "categories are a dropdown, not cards");
  const options = await page.evaluate(() => [...window.captureShadow.querySelectorAll("#feedback-category option")].map((option) => option.textContent));
  assert.deepEqual(options.map((text) => text.split(" – ")[0]), ["No category", "Layout", "Text", "Media", "Interaction", "Performance"]);
  assert(options.some((text) => /^Interaction – Clicks, focus, keyboard/.test(text)), "each category explains itself");
  assert.equal(await select.inputValue(), "", "no category is preselected");
  await select.selectOption("layout");
  assert.equal(await select.inputValue(), "layout");
  await note.fill("Make it round");
  await (await captureControl(page, ".save")).click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.openedTabs), [{ url: "http://127.0.0.1:4321/" }], "the Inbox opens after saving when enabled");
  const inbox = join(projectRoot, "Pinbox");
  const files = await readdir(inbox);
  const noteName = files.find((name) => name.endsWith(".md"));
  assert.equal(files.includes(noteName.replace(/\.md$/, ".png")), true, "the screenshot is saved beside the note");
  assert.equal(await readFile(join(inbox, noteName), "utf8"), `**Target:** [data-testid="submit"]\n**Type:** Layout\n**Fix:** Make it round\n`);
  const inboxPage = await newPage(t);
  await inboxPage.goto(baseUrl);
  const shot = inboxPage.locator(".fix-shot");
  await shot.waitFor();
  await inboxPage.waitForFunction(() => document.querySelector(".fix-shot")?.complete && document.querySelector(".fix-shot").naturalWidth > 0);
  assert.match(await inboxPage.locator(".feedback-item pre").textContent(), /Type: Layout/);
  assert.equal(await shot.evaluate((image) => image.style.width === `${image.naturalWidth / 2}px`), true, "screenshots are shown at a fixed scale");

  // A small element and a large one get an outline of the same width.
  const widthOf = async (file) => page.evaluate(async (base64) => {
    const image = new Image();
    await new Promise((resolve) => { image.onload = resolve; image.src = `data:image/png;base64,${base64}`; });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const row = context.getImageData(0, Math.floor(canvas.height / 2), canvas.width, 1).data;
    const pink = (x) => row[x * 4] > 200 && row[x * 4 + 1] < 90 && row[x * 4 + 2] > 90 && row[x * 4 + 2] < 200;
    let start = 0;
    while (start < canvas.width && !pink(start)) start += 1;
    let end = start;
    while (end < canvas.width && pink(end)) end += 1;
    return end - start;
  }, (await readFile(join(inbox, file))).toString("base64"));
  const smallWidth = await widthOf(noteName.replace(/\.md$/, ".png"));
  await page.addScriptTag({ path: fileURLToPath(new URL("../../extension/content.js", import.meta.url)) });
  await page.locator("#big").click();
  await (await captureControl(page, "textarea")).fill("Make it smaller");
  await (await captureControl(page, ".save")).click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  const bigName = (await readdir(inbox)).filter((name) => name.endsWith(".png") && name !== noteName.replace(/\.md$/, ".png"))[0];
  const bigWidth = await widthOf(bigName);
  assert(smallWidth >= 5 && Math.abs(smallWidth - bigWidth) <= 1, `outline widths match (${smallWidth}px and ${bigWidth}px)`);
});

test("save failures retain the description and allow a retry that saves one complete report", async (t) => {
  const page = await capturePage(t);
  let attempts = 0;
  await page.route(`${baseUrl}/api/feedback`, async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 500, json: { error: "Simulated Pinbox save failure." } });
    } else {
      await route.continue();
    }
  });
  await page.locator("#submit").click();
  const comment = "First line\n\nSecond line";
  const note = await captureControl(page, "textarea");
  const save = await captureControl(page, ".save");
  await note.fill(comment);
  await save.click();
  await page.waitForFunction(() => window.captureShadow.querySelector(".notice").textContent === "Simulated Pinbox save failure.");
  assert.equal(await note.inputValue(), comment);
  assert.equal(await save.isEnabled(), true);
  const count = await fetch(`${baseUrl}/api/feedback?count=1`);
  assert.deepEqual(await count.json(), { count: 0 });
  await save.click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  assert.equal(attempts, 2);
  const inbox = join(projectRoot, "Pinbox");
  const notes = (await readdir(inbox)).filter((name) => name.endsWith(".md"));
  assert.equal(notes.length, 1);
  assert.equal(await readFile(join(inbox, notes[0]), "utf8"), `**Target:** [data-testid="submit"]\n**Fix:** ${comment}\n`);
});

test("the inbox reacts to focus events, preserves multiline text, and removes the report from disk", async (t) => {
  const page = await newPage(t);
  await page.addInitScript(() => {
    window.copiedBrief = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text) => { window.copiedBrief = text; } },
    });
  });
  await page.goto(baseUrl);
  await page.getByText("No fixes yet", { exact: true }).waitFor();
  assert.equal(await page.locator("#item-count").textContent(), "(0 Fixes)");
  assert.equal(await page.title(), "Pinbox | Inbox");
  assert.equal(await page.locator("#copy-brief").textContent(), "Send to Agent");
  assert(parseFloat(await page.locator("#copy-brief").evaluate((button) => getComputedStyle(button).fontSize)) >= 16);
  assert.equal(await page.locator(".empty-state > span:last-child").textContent(), "Use Pinpoint to select an element and describe the fix.");
  const logo = page.locator(".brand-logo");
  assert.equal(await logo.getAttribute("alt"), "Pinpoint");
  assert.equal(await page.locator(".brandline source").count(), 0);
  assert.equal(await logo.evaluate((image) => Math.round(image.getBoundingClientRect().width)), 220);
  assert.equal(await page.locator("#page-title").evaluate((heading) => getComputedStyle(heading).fontWeight), "500");
  assert.match(await logo.getAttribute("src"), /pinbox-logo-dark/);
  assert.equal(await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor), "rgba(0, 0, 0, 0)");
  assert.match(await page.locator(".empty-state").evaluate((card) => getComputedStyle(card).backdropFilter), /blur\(20px\)/);
  assert.equal(await page.locator(".storage-note").evaluate((footer) => getComputedStyle(footer).color), "rgb(255, 255, 255)");
  assert.equal(await page.locator(".storage-note").evaluate((footer) => getComputedStyle(footer).borderTopWidth + getComputedStyle(footer).backgroundColor), "0pxrgba(0, 0, 0, 0)");
  assert.equal(await page.locator(".storage-note .folder-link").evaluate((code) => getComputedStyle(code).color), "rgb(255, 224, 240)");
  assert.equal(await page.locator("#copy-brief svg.send-icon").count(), 1, "Send to Agent has a send icon");
  assert.equal(await page.locator(".storage-note").textContent(), "All reported fixes are locally stored here inside your project folder");
  const [countBox, sendBox] = await Promise.all([page.locator("#item-count").boundingBox(), page.locator("#copy-brief").boundingBox()]);
  const [logoBox, dividerBox, titleBox, mastheadBox, firstCardBox] = await Promise.all([
    page.locator(".brand-logo").boundingBox(),
    page.locator(".brand-divider").boundingBox(),
    page.locator("#page-title").boundingBox(),
    page.locator(".masthead").boundingBox(),
    page.locator(".empty-state").boundingBox(),
  ]);
  assert(mastheadBox.y + mastheadBox.height <= firstCardBox.y);
  assert(Math.abs(firstCardBox.y - (mastheadBox.y + mastheadBox.height) - 36) <= 1, "first entry sits 36px below the line");
  assert(countBox.y < mastheadBox.y + mastheadBox.height && sendBox.y < mastheadBox.y + mastheadBox.height);
  const [headingBox] = await Promise.all([page.locator("#page-title").boundingBox()]);
  assert(countBox.x > headingBox.x + headingBox.width - 1, "the count follows the Inbox title");
  assert(Math.abs((sendBox.y + sendBox.height / 2) - (logoBox.y + logoBox.height / 2)) <= 12, "Send to Agent is vertically centred in the header");
  assert(Math.abs((sendBox.x + sendBox.width) - (mastheadBox.x + mastheadBox.width - 42)) <= 1, "Send to Agent is right-aligned in the header");
  assert(logoBox.x < dividerBox.x && dividerBox.x < titleBox.x);
  assert.equal(await page.locator(".brand-divider").evaluate((line) => getComputedStyle(line).backgroundColor), "rgba(255, 255, 255, 0.2)");
  assert.equal(await page.locator(".brand-logo").evaluate((image) => getComputedStyle(image).top), "-5px");
  // The status line is shown only after the folder link is used, so measure before clicking it.
  const folderRequests = [];
  await page.route("**/api/open-folder", (route) => {
    folderRequests.push(route.request().method());
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ path: "/projects/x/Pinbox" }) });
  });
  await page.getByRole("button", { name: "Open the Inbox folder", exact: true }).click();
  await page.getByText("Opened /projects/x/Pinbox", { exact: true }).waitFor();
  assert.deepEqual(folderRequests, ["POST"]);
  assert.equal(await page.locator("#copy-brief").evaluate((button) => button.parentElement?.classList.contains("header-actions")), true, "Send to Agent sits in the header");
  assert.equal(await page.locator(".storage-note").evaluate((note) => {
    const list = document.querySelector("#feedback-list");
    return Boolean(list && (list.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING));
  }), true, "the storage note sits below the list");
  const comment = "First line\n\nSecond line";
  const response = await fetch(`${baseUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page: { url: "https://example.com/checkout" }, element: { tag: "button", selector: "#checkout" }, comment }),
  });
  assert.equal(response.status, 201);
  const { name } = await response.json();
  await Promise.all([
    page.waitForResponse((response) => response.url() === `${baseUrl}/api/feedback` && response.request().method() === "GET"),
    page.evaluate(() => window.dispatchEvent(new Event("focus"))),
  ]);
  await page.locator(".feedback-item").waitFor();
  assert.equal(await page.locator(".feedback-item pre").textContent(), `Target: #checkout\nFix: ${comment}`);
  assert.equal(await page.locator(".item-number").textContent(), "Fix 1:", "a single fix is Fix 1");
  const [firstLine, secondLine] = await Promise.all([page.locator(".feedback-item .note-line").nth(0).boundingBox(), page.locator(".feedback-item .note-line").nth(1).boundingBox()]);
  assert(secondLine.y - (firstLine.y + firstLine.height) >= 12, "Target and Fix have room between them");
  assert(Number(await page.locator(".item-number").evaluate((number) => getComputedStyle(number).fontWeight)) >= 700);
  assert.equal(await page.locator(".item-title").textContent(), `Fix 1:${name}`);
  assert(Number(await page.locator(".item-heading code").evaluate((name) => getComputedStyle(name).fontWeight)) >= 700);
  assert.equal(await page.locator(".fix-detail").evaluate((detail) => getComputedStyle(detail).color), "rgb(255, 102, 178)");
  assert.equal(await page.locator("#item-count").textContent(), "(1 Fix)");
  const secondResponse = await fetch(`${baseUrl}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page: { url: "https://example.com/checkout" }, element: { tag: "a", selector: "#newer" }, comment: "Newer fix" }),
  });
  assert.equal(secondResponse.status, 201);
  const { name: newerName } = await secondResponse.json();
  await Promise.all([
    page.waitForResponse((response) => response.url() === `${baseUrl}/api/feedback` && response.request().method() === "GET"),
    page.evaluate(() => window.dispatchEvent(new Event("focus"))),
  ]);
  await page.locator(".feedback-item").nth(1).waitFor();
  assert.deepEqual(await page.locator(".item-title").allTextContents(), [`Fix 2:${newerName}`, `Fix 1:${name}`], "the newest fix is listed first and carries the highest number");
  await page.getByRole("button", { name: `Remove ${newerName}`, exact: true }).click();
  await page.locator(".feedback-item").nth(1).waitFor({ state: "detached" });
  await page.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
  const editor = page.getByRole("textbox", { name: `Fix for ${name}`, exact: true });
  assert.equal(await editor.inputValue(), comment);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await editor.fill("Edited fix");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(await editor.inputValue(), "Edited fix");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await page.locator(".feedback-item pre").textContent(), `Target: #checkout\nFix: ${comment}`);
  await page.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
  assert.equal(await page.getByRole("combobox", { name: "Category" }).inputValue(), "");
  await page.getByRole("combobox", { name: "Category" }).selectOption("Media");
  await editor.fill("Edited fix");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Fix updated.", { exact: true }).waitFor();
  assert.equal(await page.locator(".feedback-item pre").textContent(), "Target: #checkout\nType: Media\nFix: Edited fix");
  assert.equal(await readFile(join(projectRoot, "Pinbox", name), "utf8"), "**Target:** #checkout\n**Type:** Media\n**Fix:** Edited fix\n");
  await page.locator("#copy-brief").click();
  await page.getByText("/Pinpoint command copied.", { exact: false }).waitFor();
  assert.equal(await page.evaluate(() => window.copiedBrief), "/Pinpoint");
  const [clearBox, fixAllBox] = await Promise.all([
    page.locator("#clear-inbox").boundingBox(),
    page.locator("#copy-brief").boundingBox(),
  ]);
  assert(clearBox.x + clearBox.width < fixAllBox.x, "Clear Inbox sits left of Send to Agent");
  const [lastCardBox, noteBox] = await Promise.all([page.locator(".feedback-item").last().boundingBox(), page.locator(".storage-note").boundingBox()]);
  assert(Math.abs(noteBox.y - (lastCardBox.y + lastCardBox.height) - 34) <= 1, "the storage note sits 34px below the last entry");
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  assert(Math.abs(noteBox.x + noteBox.width / 2 - viewportWidth / 2) <= 1, "the storage note is horizontally centered");
  await page.getByRole("button", { name: `Remove ${name}`, exact: true }).click();
  await page.getByText("No fixes yet", { exact: true }).waitFor();
  assert.equal(await page.locator("#item-count").textContent(), "(0 Fixes)");
  await assert.rejects(stat(join(projectRoot, "Pinbox", name)), { code: "ENOENT" });
});

test("the Inbox page follows the theme chosen in the extension", async (t) => {
  const page = await newPage(t);
  await page.goto(`${baseUrl}/`);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "glass");
  const darkLogo = await page.locator("#brand-logo").getAttribute("src");
  for (const theme of ["vice", "light", "glass"]) {
    const response = await fetch(`${baseUrl}/api/theme`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme }) });
    assert.equal(response.status, 200);
    await Promise.all([
      page.waitForResponse((reply) => reply.url() === `${baseUrl}/api/theme` && reply.request().method() === "GET"),
      page.evaluate(() => window.dispatchEvent(new Event("focus"))),
    ]);
    await page.waitForFunction((expected) => document.documentElement.dataset.theme === expected, theme);
    const background = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundImage);
    assert.equal(background.includes("gradient"), theme !== "light", `${theme} page background`);
    assert.equal((await page.locator("#brand-logo").getAttribute("src")) === darkLogo, theme !== "light", `${theme} logo`);
  }
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "glass");
});

test("the extension popup has three centered actions, one divider, a Fix count, and settings", async (t) => {
  const page = await newPage(t);
  const popupHtml = await readFile(new URL("../../extension/popup.html", import.meta.url), "utf8");
  const themeCss = await readFile(new URL("../../extension/theme.css", import.meta.url), "utf8");
  const popupCss = await readFile(new URL("../../extension/popup.css", import.meta.url), "utf8");
  await page.setContent(popupHtml
    .replace(/<link[^>]+\.css[^>]*>/g, "")
    .replace(/<script[^>]+><\/script>/g, ""));
  await page.addStyleTag({ content: `${themeCss}\n${popupCss}`.replaceAll('url("select-icon.png")', `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Ccircle cx='5' cy='5' r='5'/%3E%3C/svg%3E")`) });
  await page.evaluate(() => {
    window.openedTabs = [];
    window.calls = { request: 0, executeScript: 0, update: [], reset: 0, options: 0 };
    window.stored = {};
    window.shortcut = "Alt+Shift+P";
    window.close = () => {};
    window.browser = {
      permissions: { contains: async () => true, request: async () => { window.calls.request += 1; return true; } },
      commands: {
        getAll: async () => [{ name: "start-element-selection", shortcut: window.shortcut }],
        update: async (details) => { window.calls.update.push(details); window.shortcut = details.shortcut; },
        reset: async () => { window.calls.reset += 1; window.shortcut = "Alt+Shift+P"; },
      },
      storage: { local: { get: async (defaults) => ({ ...defaults, ...window.stored }), set: async (values) => Object.assign(window.stored, values) } },
      runtime: { openOptionsPage: async () => { window.calls.options += 1; } },
      tabs: {
        create: (tab) => window.openedTabs.push(tab),
        query: async () => [{ id: 1 }],
        sendMessage: async () => {},
      },
      scripting: { executeScript: async () => { window.calls.executeScript += 1; } },
    };
    window.fetch = async () => ({ ok: true, json: async () => ({ count: 2 }) });
  });
  for (const file of ["shared.js", "popup.js"]) {
    await page.addScriptTag({ path: fileURLToPath(new URL(`../../extension/${file}`, import.meta.url)) });
  }
  await page.getByText("2 Fixes saved in Inbox", { exact: true }).waitFor();

  assert.equal(await page.locator(".eyebrow").count(), 0);
  assert.equal(await page.locator(".brand-logo").getAttribute("alt"), "Pinpoint");
  assert.equal(await page.locator(".brand-logo").getAttribute("src"), "pinbox-logo-dark.png");
  assert.equal(await page.locator(".brand-logo").evaluate((image) => Math.round(image.getBoundingClientRect().width)), 190);
  assert.equal(await page.locator("#inbox-count").evaluate((count) => getComputedStyle(count).color), "rgb(255, 255, 255)");
  assert.equal(await page.locator("#inbox-count").evaluate((count) => {
    const style = getComputedStyle(count);
    return `${style.backgroundColor}|${style.borderTopWidth}|${style.paddingTop}`;
  }), "rgba(0, 0, 0, 0)|0px|0px");
  assert.equal(await page.locator(".card").evaluate((card) => {
    const style = getComputedStyle(card);
    return `${style.borderTopWidth}|${style.marginTop}|${style.borderTopLeftRadius}|${style.backgroundColor}|${Math.round(card.getBoundingClientRect().width)}`;
  }), "0px|0px|0px|rgba(0, 0, 0, 0)|292");
  assert.equal(await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return `${style.borderTopWidth}|${getComputedStyle(document.body).borderTopWidth}`;
  }), "0px|0px");

  const actions = ["#select-element", "#open-inbox", "#open-settings"];
  for (const id of actions) {
    assert.equal((await page.locator(id).textContent()).trim(), "");
    assert.equal(await page.locator(`${id} .btn-icon`).count(), 1);
    const [buttonBox, iconBox] = await Promise.all([page.locator(id).boundingBox(), page.locator(`${id} .btn-icon`).boundingBox()]);
    assert(Math.abs((iconBox.x + iconBox.width / 2) - (buttonBox.x + buttonBox.width / 2)) <= 0.5, `${id} icon is horizontally centered`);
    assert(Math.abs((iconBox.y + iconBox.height / 2) - (buttonBox.y + buttonBox.height / 2)) <= 0.5, `${id} icon is vertically centered`);
  }
  for (const id of actions) assert.equal(await page.locator(id).getAttribute("title"), null, `${id} has no native tooltip next to the custom one`);
  assert.equal(await page.locator("#select-element").getAttribute("data-tooltip"), "Select an Element to fix");
  assert.equal(await page.locator("#open-inbox").evaluate((button) => {
    const style = getComputedStyle(button, "::after");
    return `${style.backgroundColor}|${style.backgroundImage.replace(/\s+/g, " ")}`;
  }), "rgb(122, 42, 214)|linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.5)), none", "the Glass tooltip is opaque violet under a 50% black shade");
  assert.equal(await page.locator("#open-inbox").getAttribute("data-tooltip"), "Open Inbox");
  assert.equal(await page.locator("#open-settings").getAttribute("data-tooltip"), "Settings");
  const boxes = await Promise.all(actions.map((id) => page.locator(id).boundingBox()));
  assert(boxes.every((box) => box.y === boxes[0].y && box.width === boxes[0].width), "the three actions form one equal row");
  assert(boxes[1].x > boxes[0].x + boxes[0].width && boxes[2].x > boxes[1].x + boxes[1].width);

  const mainDividers = page.locator("#main-view .divider");
  assert.equal(await mainDividers.count(), 1, "one line separates the logo from the count");
  assert.equal(await mainDividers.evaluate((line) => {
    const css = getComputedStyle(line);
    return `${css.height}|${css.backgroundColor}|${Math.round(line.getBoundingClientRect().width)}`;
  }), "1px|rgba(255, 255, 255, 0.2)|244");
  const [logoBox, dividerBox, countBox] = await Promise.all([
    page.locator(".brand-logo").boundingBox(),
    mainDividers.boundingBox(),
    page.locator("#inbox-count").boundingBox(),
  ]);
  assert.equal(await page.locator(".description").count(), 0, "the popup no longer repeats the instruction text");
  assert.equal(Math.round(dividerBox.y - (logoBox.y + logoBox.height)), 16, "the line is 16px below the logo");
  assert.equal(dividerBox.y + dividerBox.height + 16, countBox.y, "the count is 16px below the line");
  assert.equal(Math.round(boxes[0].y - (countBox.y + countBox.height)), 16, "the buttons are 16px below the count");

  const cardBox = await page.locator(".card").boundingBox();
  assert(Math.abs((logoBox.x + logoBox.width / 2) - (cardBox.x + cardBox.width / 2)) <= 1, "logo is centered");
  await page.locator("#select-element").hover();
  await page.waitForTimeout(150);
  assert.equal(await page.locator("#select-element").evaluate((button) => getComputedStyle(button, "::after").opacity), "0", "the tooltip waits before appearing");
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#select-element"), "::after").opacity === "1", null, { timeout: 4000 });

  await page.locator("#select-element").click();
  assert.deepEqual(await page.evaluate(() => [window.calls.request, window.calls.executeScript]), [0, 1], "selection starts without re-requesting Inbox access");

  assert.deepEqual(await page.evaluate(() => window.openedTabs), []);
  await page.locator("#open-inbox").click();
  assert.deepEqual(await page.evaluate(() => window.openedTabs), [{ url: "http://127.0.0.1:4321/" }]);

  await page.locator("#open-settings").click();
  assert.equal(await page.locator("#main-view").isHidden(), true);
  assert.deepEqual(await page.locator("#settings-view").evaluate((view) => [...view.querySelectorAll("legend, h2")].map((heading) => heading.textContent)), ["UI Theme", "Shortcut"], "themes come before the shortcut");
  assert.equal(await page.locator("#settings-view").isVisible(), true);
  await page.getByRole("radio", { name: "Light" }).check();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
  assert.deepEqual(await page.evaluate(() => window.stored), { theme: "light" });
  await page.getByRole("radio", { name: "Vice City" }).check();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "vice");
  assert.deepEqual(await page.evaluate(() => window.stored), { theme: "vice" });
  await page.getByRole("radio", { name: "Glass" }).check();
  assert.equal(await page.locator("#shortcut-status").textContent(), "");
  assert.equal(await page.locator("#reset-shortcut").textContent(), "Click, then press your new keys.");
  assert.equal(await page.locator("#reset-shortcut").isDisabled(), true);
  await page.locator("#more-settings").click();
  await page.waitForFunction(() => window.calls.options === 1);
  await page.evaluate(() => applyTooltipDelay("off"));
  assert.equal(await page.evaluate(() => document.documentElement.dataset.tooltips), "off");
  assert.equal(await page.locator("#open-settings").evaluate((button) => getComputedStyle(button, "::after").display), "none");
  await page.evaluate(() => applyTooltipDelay("500"));
  assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue("--tooltip-delay")), "500ms");
  await page.locator("#record-shortcut").click();
  await page.keyboard.press("Alt+Shift+KeyQ");
  await page.waitForFunction(() => window.calls.update.length === 1);
  assert.deepEqual(await page.evaluate(() => window.calls.update), [{ name: "start-element-selection", shortcut: "Alt+Shift+Q" }]);
  await page.waitForFunction(() => document.querySelector("#reset-shortcut").textContent === "Reset to Default");
  await page.locator("#reset-shortcut").click();
  await page.waitForFunction(() => document.querySelector("#reset-shortcut").textContent === "Click, then press your new keys.");
  assert.equal(await page.evaluate(() => window.calls.reset), 1);
  await page.locator("#record-shortcut").click();
  await page.keyboard.press("KeyQ");
  assert.match(await page.locator("#shortcut-status").textContent(), /Use Option, Control or Command/);
  await page.keyboard.press("Escape");
  await page.locator("#close-settings").click();
  assert.equal(await page.locator("#main-view").isVisible(), true);
  assert.equal(await page.evaluate(() => Math.round(document.body.getBoundingClientRect().height) === Math.round(document.querySelector(".card").getBoundingClientRect().height)), true, "the popup shrinks back to its content after leaving settings");
});

test("the settings page stores every preference and can reset them all", async (t) => {
  const page = await newPage(t);
  const html = await readFile(new URL("../../extension/options.html", import.meta.url), "utf8");
  const themeCss = await readFile(new URL("../../extension/theme.css", import.meta.url), "utf8");
  const optionsCss = await readFile(new URL("../../extension/options.css", import.meta.url), "utf8");
  await page.setContent(html.replace(/<link[^>]+\.css[^>]*>/g, "").replace(/<script[^>]+><\/script>/g, ""));
  await page.addStyleTag({ content: `${themeCss}\n${optionsCss}` });
  await page.evaluate(() => {
    window.stored = {};
    window.resets = 0;
    window.browser = {
      permissions: { contains: async () => true, request: async () => true },
      commands: { getAll: async () => [{ name: "start-element-selection", shortcut: "Alt+Shift+P" }], reset: async () => { window.resets += 1; }, openShortcutSettings: async () => {} },
      storage: { local: { get: async (defaults) => ({ ...defaults, ...window.stored }), set: async (values) => Object.assign(window.stored, values), clear: async () => { window.stored = {}; } } },
    };
    window.fetch = async () => ({ ok: true });
  });
  for (const file of ["shared.js", "options.js"]) await page.addScriptTag({ path: fileURLToPath(new URL(`../../extension/${file}`, import.meta.url)) });
  await page.waitForFunction(() => document.querySelector("#tooltip-delay").value === "500");
  assert.equal(await page.locator("#auto-open-inbox").isChecked(), false);
  assert.equal(await page.locator("#include-screenshot").isChecked(), true, "screenshots are on by default");
  assert.equal(await page.locator("#tooltip-delay").inputValue(), "500");
  assert.equal(await page.locator("#default-shortcut, .shortcut-defaults").count(), 0, "only the current shortcut is shown");
  assert.equal(await page.locator(".open-inbox").count(), 0);
  assert.equal(await page.locator('input[name="outline"]').count(), 0);

  await page.locator("#tooltip-delay").selectOption("off");
  await page.locator("#auto-open-inbox").check();
  await page.locator("#include-screenshot").uncheck();
  await page.getByRole("radio", { name: "Vice City" }).check();
  assert.deepEqual(await page.evaluate(() => window.stored), { tooltipDelay: "off", autoOpenInbox: true, screenshot: false, theme: "vice" });

  await page.locator("#reset-all").click();
  await page.waitForFunction(() => document.querySelector("#reset-status").textContent.startsWith("All settings"));
  assert.deepEqual(await page.evaluate(() => [window.stored, window.resets]), [{}, 1]);
  assert.equal(await page.locator("#tooltip-delay").inputValue(), "500");
  assert.equal(await page.locator("#include-screenshot").isChecked(), true);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "glass");
});
