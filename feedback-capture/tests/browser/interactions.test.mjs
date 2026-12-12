import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { chmod, mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { firefox } from "playwright";
import { designWorlds, mainWorlds, mainAppearances, activePalettes, curatedDefault } from "../../extension/designs.mjs";
import { queueReadyMessage } from "../../extension/confirmation.mjs";

const manifest = JSON.parse(await readFile(new URL("../../extension/manifest.json", import.meta.url), "utf8"));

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
let codeLog;
let codeFail;
let server;
let browser;
let baseUrl;

before(async () => {
  projectRoot = await mkdtemp(join(tmpdir(), "pinpoint-browser-test-"));
  process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
  process.env.ASTRO_NODE_AUTOSTART = "disabled";
  await mkdir(join(projectRoot, ".github/skills/pinpoint"), { recursive: true });
  await writeFile(join(projectRoot, ".github/skills/pinpoint/SKILL.md"), "---\nname: pinpoint\n---\n");
  await writeFile(join(projectRoot, "index.html"), fixture);
  // A stand-in for VS Code's `code` command: records what Pinpoint would launch and never opens a real editor.
  codeLog = join(projectRoot, "code.log");
  codeFail = join(projectRoot, "code.fail");
  const fakeCode = join(projectRoot, "fake-code");
  await writeFile(fakeCode, `#!/bin/sh\nprintf '%s\\n' "$*" >> "${codeLog}"\n[ -f "${codeFail}" ] && exit 1\nexit 0\n`);
  await chmod(fakeCode, 0o755);
  process.env.PINPOINT_CODE_COMMAND = fakeCode;
  process.env.PINPOINT_CODE_DELAY_MS = "0";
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
  browser = await firefox.launch({ headless: true, firefoxUserPrefs: {
    "media.navigator.streams.fake": true,
    "media.navigator.permission.disabled": true,
  } });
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

const codeCalls = async () => (await readFile(codeLog, "utf8").catch(() => "")).split("\n").filter(Boolean);
const chatCalls = async () => (await codeCalls()).filter((call) => call.startsWith("chat "));

beforeEach(async () => {
  await rm(codeLog, { force: true });
  await rm(codeFail, { force: true });
  await rm(join(projectRoot,"Pinpoint",".pinpoint-confirmation.json"),{force:true});
  const response = await fetch(`${baseUrl}/api/feedback?all=1`, { method: "DELETE" });
  assert.equal(response.status, 200);
  await rm(join(projectRoot,"Pinpoint",".pinpoint-history"),{recursive:true,force:true});
  const theme = await fetch(`${baseUrl}/api/theme`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme: "dark" }) });
  assert.equal(theme.status, 200);
  const appearance = await fetch(`${baseUrl}/api/appearance`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ design:"classic",layout:0,palette:0 }) });
  assert.equal(appearance.status, 200);
});

async function newPage(t) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(5_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.route(`${baseUrl}/extension/*`, async (route) => {
    const filename = new URL(route.request().url()).pathname.split("/").at(-1);
    const contentType = filename.endsWith(".css") ? "text/css"
      : /\.(?:m?js)$/.test(filename) ? "text/javascript"
      : filename.endsWith(".png") ? "image/png"
      : filename.endsWith(".svg") ? "image/svg+xml" : "text/html";
    await route.fulfill({
      contentType,
      body: await readFile(new URL(`../../extension/${filename}`, import.meta.url)),
    });
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

async function capturePage(t, settings = {}) {
  const page = await newPage(t);
  await page.goto(`${baseUrl}/capture-fixture`);
  const projectId = createHash("sha256").update(join(projectRoot, "Pinpoint")).digest("hex");
  await page.evaluate(([collectorUrl, settings, manifest, projectId, fileUrl]) => {
    const listeners = new Set();
    const storageListeners = new Set();
    window.captureMessages = [];
    window.captureUrl = fileUrl;
    window.captureSettings = { ...settings, queueSites: { [collectorUrl]: { projectId } } };
    window.openedTabs = [];
    window.browser = {
      permissions: { contains: async () => true },
      commands: { onCommand: { addListener() {} } },
      scripting: {
        insertCSS: async ({ css }) => {
          const style = document.createElement("style");
          style.id = "test-selection-cursor";
          style.textContent = css;
          document.documentElement.append(style);
        },
        removeCSS: async () => document.getElementById("test-selection-cursor")?.remove(),
      },
      storage: {
        local: {
          get: async defaults => ({ ...defaults, ...window.captureSettings }),
          set: async values => {
            const changes = {};
            for (const [key, newValue] of Object.entries(values)) {
              changes[key] = { oldValue: window.captureSettings[key], newValue };
            }
            Object.assign(window.captureSettings, values);
            for (const listener of storageListeners) listener(changes, "local");
          },
        },
        onChanged: { addListener: listener => storageListeners.add(listener), removeListener: listener => storageListeners.delete(listener) },
      },
      tabs: {
        create: async (tab) => window.openedTabs.push(tab),
        captureVisibleTab: async () => {
          window.captureOverlayState = {
            outline: getComputedStyle(window.captureShadow.querySelector(".outline")).display,
            panelHidden: window.captureShadow.querySelector(".panel").hidden,
          };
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
        getManifest: () => manifest,
        getURL: (name) => `${collectorUrl}/extension/${name}`,
        onInstalled: { addListener() {} },
        onMessage: {
          addListener: (listener) => listeners.add(listener),
          removeListener: (listener) => listeners.delete(listener),
        },
        sendMessage: async (message) => {
          window.captureMessages.push(message);
          for (const listener of listeners) {
            const result = listener(message, { tab: { id: 1, url: window.captureUrl }, url: window.captureUrl });
            if (result !== undefined) return await result;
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
  }, [baseUrl, settings, manifest, projectId, pathToFileURL(join(projectRoot, "index.html")).href]);
  for (const filename of ["inbox.js", "background.js", "content.js"]) {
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

test("a fix saved without its screenshot says so on the confirmation card, and a normal save does not", async (t) => {
  for (const failing of [false, true]) {
    const page = await capturePage(t, { screenshot: true });
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (failing) await page.evaluate(() => { window.browser.tabs.captureVisibleTab = async () => { throw new Error("Capture blocked"); }; });
    await page.locator("#submit").click();
    await (await captureControl(page, "textarea")).fill(failing ? "Without picture" : "With picture");
    await (await captureControl(page, ".save")).click();
    await page.waitForFunction(() => window.captureShadow.querySelector(".done").hasAttribute("data-show"));
    assert.equal(await (await captureControl(page, ".done-note")).textContent(), failing ? "Saved without a screenshot" : "");
  }
});

test("voice is absent from the add-on and old settings never start the microphone", async (t) => {
  const page = await capturePage(t, { screenshot: false, voiceInput: true });
  await page.evaluate(() => {
    window.microphoneRequests=0;
    navigator.mediaDevices.getUserMedia = () => { window.microphoneRequests++; throw new Error("Unexpected microphone access"); };
  });
  await page.locator("#submit").click();
  await page.waitForFunction(() => !window.captureShadow.querySelector(".panel").hidden);
  assert.equal(await page.evaluate(() => window.captureShadow.querySelector("#voice-input, .voice-action, #voice-status")),null);
  assert.equal(await page.evaluate(() => window.microphoneRequests),0);
  assert.equal(await (await captureControl(page, ".save")).isDisabled(), false);
  await (await captureControl(page, "textarea")).fill("Typing still works.");
  await (await captureControl(page, ".cancel")).click();
  const popup=await popupPage(t,true,"popup.html",{voiceInput:true});
  await popup.locator("#open-settings").click();
  assert.equal(await popup.locator("#voice-input").count(),0);
  const settings=await popupPage(t,true,"options.html",{voiceInput:true});
  assert.equal(await settings.locator("#voice-input, #voice-title").count(),0);
  assert.equal(await settings.locator("#screenshot-title").count(),1);
});

// Preserve the original interface's behavior checks for explicitly saved legacy settings.
async function popupPage(t, access = true, filename = "popup.html", stored = {appearance:{design:"classic",layout:0,palette:0}}) {
  const page = await newPage(t);
  const target = await page.context().newPage();
  await target.route(`${baseUrl}/extension/confirmation.mjs`, route => route.fulfill({
    contentType: "text/javascript", path: fileURLToPath(new URL("../../extension/confirmation.mjs", import.meta.url)),
  }));
  await target.goto(`${baseUrl}/capture-fixture`);
  page.confirmationTarget = target;
  await page.exposeFunction("showOnWebsite", colors => target.evaluate(async colors => {
    const { showQueueReady } = await import("/extension/confirmation.mjs");
    showQueueReady(colors);
  }, colors));
  const project = { projectId: createHash("sha256").update(join(projectRoot, "Pinpoint")).digest("hex"), projectRoot, kitDirectory: process.cwd(), platform: process.platform };
  await page.addInitScript(([collectorUrl, access, manifest, stored, project, fileUrl]) => {
    window.openedTabs = [];
    window.calls = { request: 0, executeScript: 0, messages: [], update: [], reset: 0, options: 0 };
    window.stored = { queueSites: { "https://example.test": project }, ...stored };
    window.activeUrl = fileUrl;
    window.shortcut = manifest.commands["start-element-selection"].suggested_key.default;
    window.feedbackRequests = [];
    window.copiedBrief = "";
    window.clipboardFailure = false;
    window.close = () => { window.popupClosed = true; };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          if (window.clipboardFailure) throw new Error("Clipboard unavailable");
          window.copiedBrief = text;
        },
      },
    });
    window.queueAccess = access;
    window.browser = {
      permissions: { contains: async () => window.queueAccess, request: async () => { window.calls.request += 1; window.queueAccess = true; return true; } },
      commands: {
        getAll: async () => [{ name: "start-element-selection", shortcut: window.shortcut }],
        update: async (details) => { window.calls.update.push(details); window.shortcut = details.shortcut; },
        reset: async () => { window.calls.reset += 1; window.shortcut = manifest.commands["start-element-selection"].suggested_key.default; },
      },
      storage: { local: { get: async (defaults) => ({ ...defaults, ...window.stored }), set: async (values) => Object.assign(window.stored, values), clear: async () => { window.stored = {}; }, remove: async (keys) => { for (const key of Array.isArray(keys) ? keys : [keys]) delete window.stored[key]; } } },
      runtime: { getManifest: () => manifest, openOptionsPage: async () => { window.calls.options += 1; } },
      tabs: {
        create: async (tab) => window.openedTabs.push(tab),
        query: async () => [{ id: 1, url: window.activeUrl }],
        sendMessage: async (tabId, message) => { window.calls.messages.push({ tabId, message }); return { started: true }; },
      },
      scripting: { executeScript: async ({ func, args, files }) => {
        if (func) {
          if (window.confirmationFailure) throw new Error("Page blocked injection");
          await window.showOnWebsite(args[0]);
        } else if (files.includes("content.js")) window.calls.executeScript += 1;
      } },
    };
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (typeof input === "string" && input.includes("/api/feedback")) window.feedbackRequests.push(input);
      return nativeFetch(typeof input === "string" ? input.replace("http://127.0.0.1:4321", collectorUrl) : input, init);
    };
  }, [baseUrl, access, manifest, stored, project, pathToFileURL(join(projectRoot, "index.html")).href]);
  await page.goto(`${baseUrl}/extension/${filename}`);
  if (filename === "popup.html") await page.waitForFunction(() => document.querySelector("#connection-status").textContent !== "Checking…");
  await page.waitForFunction(() => document.querySelector("[data-theme-status]").textContent !== "");
  await page.locator("#design-choice").waitFor({ state:"attached" });
  return page;
}

test("the design studio builds every layout and palette with working actions and persistent settings", async (t) => {
  const saved = await fetch(`${baseUrl}/api/feedback`, { method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:{url:"https://example.test"},element:{tag:"button",selector:"#test"},comment:"A real queued fix."}) });
  assert.equal(saved.status,201);
  const page = await popupPage(t);
  const layoutFailures=[];
  for (const world of designWorlds) {
    for (let layout=0;layout<world.layouts.length;layout++) {
      for (const {index:palette} of activePalettes(world)) {
        await page.locator("#open-settings").click();
        await page.locator("#design-choice").selectOption(world.id);
        if (world.layouts.length > 1) await page.locator("#layout-choice").selectOption(String(layout));
        await page.locator(`input[name="design-palette"][value="${palette}"]`).check();
        await page.locator("#close-settings").click();
        await page.waitForFunction(([design,layout,palette])=>window.stored.appearance?.design===design&&window.stored.appearance.layout===layout&&window.stored.appearance.palette===palette,[world.id,layout,palette]);
        const issues = await page.locator(".p").evaluate(root=>{
          const bounds=root.getBoundingClientRect();
          return {
            overflow:root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1,
            clipped:[...root.querySelectorAll("button")].filter(button=>{
              if (!button.getClientRects().length) return false;
              const b=button.getBoundingClientRect();
              return b.left<bounds.left-1||b.top<bounds.top-1||b.right>bounds.right+1||b.bottom>bounds.bottom+1||button.scrollWidth>button.clientWidth+1;
            }).map(button=>button.getAttribute("aria-label")||button.textContent),
          };
        });
        if (issues.overflow || issues.clipped.length) layoutFailures.push({design:`${world.name}/${layout}/${palette}`,...issues,dimensions:await page.locator(".p").evaluate(root=>({width:root.clientWidth,scrollWidth:root.scrollWidth,height:root.clientHeight,scrollHeight:root.scrollHeight}))});
        const gear=await page.locator('[data-action="settings"]').first().evaluate(button=>{
          const box=button.getBoundingClientRect();
          const shape=button.querySelector("svg path").getBBox();
          return {button:Math.abs(box.width-box.height),shape:Math.abs(shape.width-shape.height)};
        });
        assert(gear.button<=.5&&gear.shape<=.1,`${world.name}/${layout}/${palette} keeps a square gear`);
        assert.equal(await page.locator("#connection-status").textContent(),"Queue Connected");
        assert.equal(await page.locator('[data-action="send"]').first().getAttribute("aria-label"),"Send Queue");
        const logo=page.locator(".p .brand-logo, .p .vector-rail img");
        if(await logo.count()) assert.equal(await logo.first().evaluate(image=>image.complete&&image.naturalWidth>0),true);
        const pinCalls=await page.evaluate(()=>window.calls.executeScript);
        await page.locator('[data-action="pin"]').first().click();
        await page.waitForFunction(before=>window.calls.executeScript===before+1,pinCalls);
        await page.locator("#send-to-agent").click();
        await page.confirmationTarget.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
        assert.equal(await page.evaluate(()=>window.copiedBrief),"/pinpoint");
        assert.deepEqual(await chatCalls(), [], "the extension never opens a new chat");
      }
    }
  }
  assert.deepEqual(layoutFailures,[]);
  const stored = await page.evaluate(()=>window.stored.appearance);
  const reopened = await popupPage(t,true,"popup.html",{appearance:stored});
  const lastWorld = designWorlds.at(-1);
  assert.equal(await reopened.locator(".p").getAttribute("data-world"),lastWorld.id);
  assert.equal(await reopened.locator("html").evaluate(root=>getComputedStyle(root).getPropertyValue("--bg")),activePalettes(lastWorld).at(-1).theme.bg);
  await page.route("**/api/feedback?count=1",route=>route.fulfill({contentType:"application/json",body:JSON.stringify({count:9999999})}));
  for (const world of designWorlds) for (let layout=0;layout<world.layouts.length;layout++) {
    await page.evaluate(async appearance=>{await saveAppearance(appearance);await refreshCount();},{design:world.id,layout,palette:0});
    assert.equal(await page.locator('[data-action="queue"]').first().getAttribute("aria-label"),"Queue (9999999 fixes)");
    assert.equal(await page.locator(".p").evaluate(root=>root.scrollWidth<=root.clientWidth+1),true,`${world.name}/${layout} retains a bounded layout for large batches`);
    assert.equal(await page.locator('[data-action="queue"]').first().evaluate(button=>button.scrollWidth<=button.clientWidth+1),true,`${world.name}/${layout} retains an unclipped counter`);
    await page.setViewportSize({width:world.layouts[layout].w,height:600});
    if (await page.locator("#connection-indicator").isVisible()) await page.locator("#connection-indicator").hover();
    const help=await page.locator("#connection-help").evaluate(tip=>{
      const bounds=document.querySelector(".p").getBoundingClientRect();
      const box=tip.getBoundingClientRect();
      return {inside:box.left>=bounds.left-1&&box.right<=bounds.right+1&&box.top>=bounds.top-1&&box.bottom<=bounds.bottom+1,tip:[box.left,box.top,box.right,box.bottom],bounds:[bounds.left,bounds.top,bounds.right,bounds.bottom]};
    });
    assert.equal(help.inside,true,`${world.name}/${layout} keeps its hidden connection help inside the popup: ${JSON.stringify(help)}`);
    await page.mouse.move(0,599);
  }
});

test("Terminal matches the reference grid, retains rounded controls, and handles real workflow states", async (t) => {
  await fetch(`${baseUrl}/api/feedback`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:{url:"https://example.test"},element:{selector:"#hero"},comment:"A real handoff fixture."})});
  const page=await popupPage(t,true,"popup.html",{appearance:curatedDefault});
  await page.emulateMedia({reducedMotion:"reduce"});
  let count=5;
  await page.route("**/api/feedback?count=1",route=>route.fulfill({json:{count}}));
  await page.evaluate(()=>{
    designContext.host="a-very-long-project-name.preview.example.test";
    designContext.pageTitle="A very long page title that keeps going well past the end of the line";
  });
  let referenceGeometry;
  for (const world of mainWorlds.filter(world=>world.id==="relay")) for (const {index:palette} of activePalettes(world)) {
    await page.evaluate(async appearance=>{await saveAppearance(appearance);await refreshCount();},{design:world.id,layout:0,palette});
    for (count of [0,1,5,9999999]) {
      await page.evaluate(()=>refreshCount());
      assert.equal(await page.locator(".reference-count").getAttribute("aria-label"),`Queue (${count} fixes)`);
      assert.equal(await page.locator(".reference-count strong").textContent(),count>99?"99+":String(count).padStart(2,"0"));
      assert.equal(await page.locator(".reference-send").isDisabled(),count===0);
      assert.equal(await page.locator(".reference-host").textContent(),"A very long page title that keeps going well past the end of the line");
      const geometry=await page.locator(".reference-popup").evaluate(root=>{
        const bounds=root.getBoundingClientRect();
        const box=selector=>{const b=root.querySelector(selector).getBoundingClientRect();return {x:b.x-bounds.x,y:b.y-bounds.y,w:b.width,h:b.height};};
        const count=box(".reference-count"),context=box(".reference-context"),pin=box(".reference-pin"),send=box(".reference-send"),gear=box('[data-action="settings"]');
        return {width:bounds.width,height:bounds.height,radius:parseFloat(getComputedStyle(root).borderRadius),count,context,pin,send,gear,
          buttonRadii:[...root.querySelectorAll(".cta")].map(button=>parseFloat(getComputedStyle(button).borderRadius)),
          overflow:root.scrollWidth>root.clientWidth||root.scrollHeight>root.clientHeight,
          clipped:[...root.querySelectorAll("button")].some(button=>button.scrollWidth>button.clientWidth+1)};
      });
      assert.equal(geometry.width,400);
      assert(geometry.height>=252);
      assert.equal(geometry.radius,24);
      assert(geometry.buttonRadii.every(radius=>radius>=8));
      assert.equal(geometry.overflow,false,`${world.name}/${palette}/${count} has no overflow`);
      assert.equal(geometry.clipped,false,`${world.name}/${palette}/${count} has no clipped labels`);
      assert(Math.abs(geometry.count.x + geometry.count.w / 2 - geometry.width / 2) < 1, "Queue count is centered");
      assert(geometry.context.y>=geometry.count.y+geometry.count.h);
      assert(Math.abs(geometry.send.y-geometry.pin.y)<1);
      assert(geometry.pin.y>=geometry.context.y+geometry.context.h);
      assert(Math.abs((geometry.pin.x + geometry.send.x + geometry.send.w) / 2 - geometry.width / 2) < 1, "buttons are centered as a group");
      assert.equal(geometry.gear.w,geometry.gear.h);
      // The Queue hover box hugs the digits, so only its width follows the count; everything else stays on the grid.
      const {x:_countX,w:_countWidth,...countBox}=geometry.count;
      const comparable=[countBox,geometry.context,geometry.pin,geometry.send,geometry.gear];
      if (!referenceGeometry) referenceGeometry=comparable;
      assert.deepEqual(comparable,referenceGeometry,`${world.name}/${palette} uses exactly the same reference grid`);
    }
    count=6;
    await page.evaluate(()=>refreshCount());
    assert.equal(await page.locator(".reference-count strong").getAttribute("class"),"count-changed");
    const tabsBefore=await page.evaluate(()=>window.openedTabs.length);
    await page.locator(".reference-count").click();
    await page.waitForFunction(before=>window.openedTabs.length===before+1,tabsBefore);
    const pinsBefore=await page.evaluate(()=>window.calls.executeScript);
    await page.getByRole("button",{name:"Add Pin",exact:true}).click();
    await page.waitForFunction(before=>window.calls.executeScript===before+1,pinsBefore);
    const chatsBefore=(await chatCalls()).length;
    await page.locator(".reference-send").click();
    await page.confirmationTarget.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
    assert.equal(await page.evaluate(()=>window.copiedBrief),"/pinpoint");
    assert.equal((await chatCalls()).length,chatsBefore);
  }
  assert.equal(await page.evaluate(()=>window.feedbackRequests.some(url=>new URL(url).search==="")),false,"neither compact theme reads full saved feedback");
  let releaseCount;
  const countRequested=new Promise(resolve=>{releaseCount=resolve;});
  await page.route("**/api/feedback?count=1",route=>releaseCount(route));
  const refreshing=page.evaluate(()=>refreshCount());
  const heldCount=await countRequested;
  try {
    assert.equal(await page.locator("#connection-status").textContent(),"Checking…");
    assert.equal(await page.locator(".reference-count strong").textContent(),"?");
    assert.equal(await page.locator(".reference-send").isDisabled(),true);
  } finally {
    await heldCount.fulfill({json:{count:5}});
    await refreshing;
  }
  await page.route("**/api/feedback?health=1&details=1",route=>route.abort());
  await page.evaluate(()=>refreshCount());
  assert.equal(await page.locator("#connection-status").textContent(),"Queue Issue");
  assert.equal(await page.locator(".reference-count strong").textContent(),"?");
  assert.equal(await page.locator(".reference-send").isDisabled(),true);
  assert.equal(await page.locator("#connection-recovery").isVisible(), true, "offline recovery is visible outside the compact design");
});

test("finalist buttons and icons zoom smoothly, and respect reduced motion", async (t) => {
  const page=await popupPage(t,true,"popup.html",{appearance:curatedDefault});
  await page.route("**/api/feedback?count=1",route=>route.fulfill({json:{count:5}}));
  const scaleOf=selector=>page.locator(selector).evaluate(element=>{
    const transform=getComputedStyle(element).transform;
    return transform==="none"?1:Number(transform.match(/matrix\(([^,]+)/)[1]);
  });
  for (const reducedMotion of ["no-preference","reduce"]) {
    await page.emulateMedia({reducedMotion});
    for (const appearance of mainAppearances) {
      await page.evaluate(async appearance=>{await saveAppearance(appearance);await refreshCount();},appearance);
      for (const selector of [".reference-pin",".reference-send",".reference-count",".reference-header .icon-btn"]) {
        const button=page.locator(selector);
        const icon=selector===".reference-pin"?`${selector} .target`:selector===".reference-send"?`${selector} .icon`:undefined;
        assert.equal(await scaleOf(selector),1,`${appearance.design}/${selector} rests at full size`);
        if(icon)assert.equal(await scaleOf(icon),1,`${appearance.design}/${icon} rests at full size`);
        await button.hover();
        if (reducedMotion==="no-preference") {
          await page.waitForFunction(([selector])=>getComputedStyle(document.querySelector(selector)).transform!=="none",[selector]);
          await page.waitForTimeout(300);
          const zoom=await scaleOf(selector);
          assert(zoom>1&&zoom<=1.06,`${appearance.design}/${selector} zooms only slightly (${zoom})`);
          if(icon)assert((await scaleOf(icon))>1.1,`${appearance.design}/${icon} zooms on hover`);
          if(selector===".reference-send") {
            const geometry=await page.locator(icon).evaluate(element=>{
              const style=getComputedStyle(element),matrix=new DOMMatrix(style.transform);
              return {x:matrix.e,y:matrix.f,origin:style.transformOrigin,box:style.transformBox,width:parseFloat(style.width),height:parseFloat(style.height)};
            });
            assert.deepEqual([geometry.x,geometry.y],[0,0],"the send icon zoom has no directional shift");
            assert.equal(geometry.box,"view-box","the SVG zoom is centered in its view box");
            assert.equal(geometry.origin,`${geometry.width/2}px ${geometry.height/2}px`);
          }
        } else {
          await page.waitForTimeout(300);
          assert.equal(await scaleOf(selector),1,`${appearance.design}/${selector} respects reduced motion`);
          if(icon)assert.equal(await scaleOf(icon),1,`${appearance.design}/${icon} respects reduced motion`);
        }
        const motion=await page.locator(".reference-popup").evaluate(root=>({
          infinite:root.getAnimations({subtree:true}).some(animation=>animation.effect.getTiming().iterations===Infinity),
          animations:root.getAnimations({subtree:true}).filter(animation=>animation.constructor.name==="CSSAnimation").length,
        }));
        assert.equal(motion.infinite,false);
        if (reducedMotion==="reduce") assert.equal(motion.animations,0);
        await page.mouse.move(0,599);
      }
    }
  }
});

test("popup shortcuts keep Windows key names intact and use platform-specific recording help", async (t) => {
  for (const platform of ["MacIntel","Win32"]) for (const design of ["tally","relay"]) {
    const page=await popupPage(t,true,"popup.html",{appearance:{design,layout:0,palette:0}});
    await page.addInitScript(platform=>{
      Object.defineProperty(navigator,"platform",{configurable:true,value:platform});
      Object.defineProperty(navigator,"userAgent",{configurable:true,value:platform==="MacIntel"?"Macintosh":"Windows NT"});
    },platform);
    await page.reload();
    await page.waitForFunction(()=>document.querySelector(".reference-popup")?.dataset.mode==="ready");
    const shortcut=page.locator('p[title="Keyboard shortcut"] > span:not(.design-sr)');
    const mac=platform==="MacIntel";
    assert.equal(await shortcut.textContent(),mac?"⌥ + ⇧ + P":"Alt + Shift + P");
    await page.evaluate(async()=>{
      window.shortcut="Ctrl+Shift+F12";
      await refreshShortcut();
      renderAppearancePopup();
    });
    assert.equal(await shortcut.textContent(),mac?"Command + ⇧ + F12":"Ctrl + Shift + F12");
    await page.locator("#open-settings").click();
    await page.locator("#record-shortcut").click();
    assert.equal(await page.locator("#shortcut-status").textContent(),mac?"Hold Option, Control or Command and press a key. Escape cancels.":"Hold Alt or Ctrl and press a key. Escape cancels.");
    await page.keyboard.press("p");
    assert.equal(await page.locator("#shortcut-status").textContent(),mac?"Use Option, Control or Command with a letter, number or F-key.":"Use Alt or Ctrl with a letter, number or F-key.");
  }
});

test("Minimal fits a narrow popup with stacked actions in every palette", async (t) => {
  const page=await popupPage(t,true,"popup.html",{appearance:{design:"tally",layout:0,palette:0}});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.route("**/api/feedback?count=1",route=>route.fulfill({json:{count:5}}));
  const look=selector=>page.locator(selector).evaluate(button=>{
    const style=getComputedStyle(button);
    return {background:style.backgroundColor,shadow:style.boxShadow,color:style.color};
  });
  const tally=designWorlds.find(world=>world.id==="tally");
  for (const {index:palette} of activePalettes(tally)) for (let layout=0;layout<tally.layouts.length;layout++) {
    await page.evaluate(async appearance=>{await saveAppearance(appearance);await refreshCount();},{design:"tally",layout,palette});
    assert.equal(await page.locator(".tally-count strong").textContent(),"05");
    assert.equal((await page.locator(".tally-shortcut > span:not(.design-sr)").textContent()).trim(),process.platform==="darwin"?"⌥ + ⇧ + P":"Alt + Shift + P");
    assert.equal(await page.locator(".tally-shortcut .shortcut-icon").count(),0,"the shortcut is shown without an icon");
    assert.equal(await page.locator(".tally-shortcut").evaluate((line) => { const copy = line.cloneNode(true); copy.querySelectorAll(".design-sr").forEach((node) => node.remove()); return copy.textContent.includes("Shortcut"); }),false,"the word Shortcut is not shown");
    assert.match(await page.locator(".tally-pin .target").evaluate(icon=>getComputedStyle(icon).maskImage),/select-icon\.png/,"capture uses the supplied select icon");
    assert.equal(await page.locator(".tally-pin").textContent().then(text=>text.trim()),"Add Pin");
    const strokes=await page.evaluate(()=>({send:parseFloat(getComputedStyle(document.querySelector(".tally-send .icon")).strokeWidth)*document.querySelector(".tally-send .icon").getBoundingClientRect().width/24,other:parseFloat(getComputedStyle(document.querySelector(".icon-btn .icon")).strokeWidth)}));
    assert(strokes.send>=2.2&&strokes.send<=3.4,`the send arrow is about 1px heavier (${strokes.send.toFixed(2)}px)`);
    const fit=await page.evaluate(()=>{const count=document.querySelector(".tally-count"),number=count.querySelector("strong").getBoundingClientRect(),shortcut=getComputedStyle(document.querySelector(".tally-shortcut")).color,muted=getComputedStyle(document.documentElement).getPropertyValue("--muted").trim();return {hover:count.getBoundingClientRect().width,number:number.width,labelTop:getComputedStyle(count.querySelector("span")).top,labelLeft:getComputedStyle(count.querySelector("span")).left,pinHeight:document.querySelector(".tally-pin").getBoundingClientRect().height,shortcut,muted};});
    assert(fit.hover<=fit.number+32,`the hover area hugs the count (${fit.hover}px for a ${fit.number}px number)`);
    assert.deepEqual([fit.labelTop,fit.labelLeft],["-2px","3px"],"in Queue sits 3px right and 2px up");
    assert.equal(fit.pinHeight,50,"the buttons are shorter");
    assert.notEqual(fit.shortcut,fit.muted,"the shortcut line has its own subdued colour");
    const [pin,send]=[await look(".tally-pin"),await look(".tally-send")];
    if (layout===0) assert.deepEqual(send,pin,"the solid pair matches the delivered design");
    else assert(send.background!==pin.background||send.shadow!==pin.shadow,`${tally.themes[palette].name}/${tally.layouts[layout].name}: Send looks different from capture`);
    const box=await page.locator(".reference-popup").evaluate(root=>{
      const bounds=root.getBoundingClientRect();
      const count=root.querySelector(".tally-count").getBoundingClientRect();
      const pin=root.querySelector(".tally-pin").getBoundingClientRect();
      const send=root.querySelector(".tally-send").getBoundingClientRect();
      return {overflow:root.scrollWidth>root.clientWidth||root.scrollHeight>root.clientHeight,width:bounds.width,
        stacked:pin.top>=count.bottom&&send.top>=pin.bottom,aligned:pin.left===send.left&&pin.width===send.width,
        centered:Math.abs(count.left+count.width/2-(bounds.left+bounds.width/2))<1 && Math.abs(pin.left+pin.width/2-(bounds.left+bounds.width/2))<1,
        compact:pin.width<bounds.width-60,
        clipped:[...root.querySelectorAll("button")].some(button=>button.scrollWidth>button.clientWidth+1)};
    });
    assert.deepEqual(box,{overflow:false,width:232,stacked:true,aligned:true,centered:true,compact:true,clipped:false});
  }
  await page.locator("#open-settings").click();
  await page.locator("#settings-view").waitFor({state:"visible"});
  const settingsFit=await page.locator("#settings-view").evaluate(root=>({
    overflow:root.scrollWidth>root.clientWidth+1,
    clipped:[...root.querySelectorAll(".theme-options span")].some(label=>label.scrollWidth>label.clientWidth+1),
  }));
  assert.deepEqual(settingsFit,{overflow:false,clipped:false},"settings remain usable at the narrower width");
  await page.locator("#close-settings").click();
  await page.locator(".tally-send").click();
  await page.confirmationTarget.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
  assert.equal(await page.locator("body").evaluate(root=>root.scrollWidth<=root.clientWidth+1),true,"the confirmation fits the narrow popup");
});

test("the live design playground picks real elements and saves separate fixes in every direction", async (t) => {
  const page=await newPage(t);
  await page.addInitScript(()=>{
    const attach=Element.prototype.attachShadow;
    Element.prototype.attachShadow=function(options){
      const root=attach.call(this,options);
      if(this.id==="__pinpoint-capture-host")window.captureShadow=root;
      return root;
    };
  });
  await page.goto(`${baseUrl}/design`);
  const popup=page.frameLocator("#popup");
  const settings=page.frameLocator("#settings");
  assert.equal(await page.locator("#curated-worlds button").count(),2);
  assert.equal(await page.locator("#design-archive").count(),0,"retired themes are gone");
  for(const [index,world]of designWorlds.entries()){
    await page.locator(`.world-picker [data-design="${world.id}"]`).click();
    await popup.locator(`.p[data-world="${world.id}"]`).waitFor();
    const lastPalette=activePalettes(world).at(-1).index;
    await settings.locator(`input[name="design-palette"][value="${lastPalette}"]`).check();
    await popup.locator('[data-action="pin"]').first().click();
    await page.locator(".stage-content.selecting").waitFor();
    const canvas=page.frames().find(frame=>frame.url().endsWith("/canvas.html"));
    await canvas.locator("#create-project").click();
    await canvas.waitForFunction(()=>window.captureShadow&&!window.captureShadow.querySelector(".panel").hidden);
    await canvas.waitForFunction(accent=>window.captureShadow.querySelector(".panel").style.getPropertyValue("--accent")===accent,world.themes[lastPalette].accent);
    const textarea=(await canvas.evaluateHandle(()=>window.captureShadow.querySelector("textarea"))).asElement();
    await textarea.fill(`${world.name}: Give this real element more breathing room.`);
    const save=(await canvas.evaluateHandle(()=>window.captureShadow.querySelector(".save"))).asElement();
    await save.click();
    await canvas.locator("#__pinpoint-capture-host").waitFor({state:"detached"});
    await popup.locator("#queue-label").filter({hasText:`${index+1} ${index?"Fixes":"Fix"}`}).waitFor({state:"attached"});
    const result=await(await fetch(`${baseUrl}/api/feedback`)).json();
    assert.equal(result.items.length,index+1);
    assert(result.items.some(item=>item.content.includes(`${world.name}: Give this real element`)));
  }
  assert.equal((await(await fetch(`${baseUrl}/api/appearance`)).json()).design,designWorlds.at(-1).id);
  const invalid=await fetch(`${baseUrl}/api/appearance`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({design:"quiet",layout:99,palette:0})});
  assert.equal(invalid.status,400);
});

test("only the two final themes remain; retired choices migrate persistently and new users start with Minimal", async (t) => {
  const expected = ["tally","relay"];
  const page = await popupPage(t,true,"popup.html",{appearance:{design:"tack",layout:1,palette:2}});
  await page.locator('.p[data-world="tally"]').waitFor();
  assert.deepEqual(await page.locator("#design-choice option").evaluateAll(options=>options.map(option=>option.value)),expected);
  assert.deepEqual(await page.evaluate(()=>window.stored.appearance),curatedDefault);
  await page.locator("[data-appearance-status]").filter({hasText:"previous design was retired"}).waitFor({state:"attached"});
  const fresh = await popupPage(t,true,"popup.html",{});
  await fresh.locator('.p[data-world="tally"]').waitFor();
  await writeFile(join(projectRoot,"Pinpoint",".pinpoint-appearance.json"),JSON.stringify({design:"pebble",layout:2,palette:3}));
  const response = await fetch(`${baseUrl}/api/appearance`);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),curatedDefault);
  assert.deepEqual(JSON.parse(await readFile(join(projectRoot,"Pinpoint",".pinpoint-appearance.json"),"utf8")),curatedDefault);
  const removed = await fetch(`${baseUrl}/api/appearance`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({design:"tack",layout:0,palette:0})});
  assert.equal(removed.status,400);
  const capture = await capturePage(t,{screenshot:false,appearance:{design:"pebble",layout:2,palette:3}});
  await capture.locator("#submit").click();
  await capture.waitForFunction(()=>window.captureShadow.querySelector(".panel").dataset.design==="tally");
  assert.equal(await (await captureControl(capture,".panel")).evaluate(panel=>panel.style.getPropertyValue("--accent")),mainWorlds[0].themes[0].accent);
  const previous = await popupPage(t,true,"popup.html",{appearance:{design:"relay",layout:2,palette:2}});
  await previous.locator(".reference-popup").waitFor();
  assert.deepEqual(await previous.evaluate(()=>window.stored.appearance),{design:"relay",layout:0,palette:0});
  await writeFile(join(projectRoot,"Pinpoint",".pinpoint-appearance.json"),JSON.stringify({design:"vector",layout:1,palette:2}));
  assert.deepEqual(await (await fetch(`${baseUrl}/api/appearance`)).json(),curatedDefault,"a saved Vector selection moves to Minimal");
});

test("twenty logo concepts preview in all modes with valid downloadable vector wordmarks and icons", async (t) => {
  const page = await newPage(t);
  await page.goto(`${baseUrl}/logos`);
  assert.equal(await page.locator("article.concept").count(),20);
  assert.equal(await page.locator(".concept h2").evaluateAll(headings=>new Set(headings.map(heading=>heading.textContent)).size),20);
  for (const [mode,name] of [["dark","Dark"],["light","Bright"],["mono","Monochrome"]]) {
    await page.getByRole("button",{name,exact:true}).click();
    assert.equal(await page.locator("html").getAttribute("data-mode"),mode);
    const issues = await page.locator(".concept").evaluateAll(async cards=>{
      const failures=[];
      for (const card of cards) for (const image of card.querySelectorAll("img")) {
        image.loading="eager";
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight) failures.push(image.src);
      }
      return failures;
    });
    assert.deepEqual(issues,[]);
    for (const link of await page.locator("a[data-download]").all()) {
      const response = await fetch(await link.getAttribute("href").then(href=>new URL(href,baseUrl)));
      assert.equal(response.status,200);
      assert.match(response.headers.get("content-disposition"),/attachment; filename="Pinpoint-/);
      assert.match(response.headers.get("content-type"),/image\/svg\+xml/);
      const svg = await response.text();
      assert(!/<(?:text|image|script|foreignObject)\b/.test(svg),"downloadable logos are self-contained vector paths, not fonts or raster images");
      assert(svg.includes("<title>Pinpoint"));
      assert(svg.includes('viewBox="0 0'));
      assert((await link.getAttribute("href")).includes(`mode=${mode}`));
    }
  }
  for (const width of [375,820,1440]) {
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${width}px gallery has no horizontal overflow`);
  }
  assert.equal((await fetch(`${baseUrl}/logos/not-a-logo.svg`)).status,404);
  assert.equal((await fetch(`${baseUrl}/logos/needle-p.svg?mode=bad`)).status,400);
});

test("selection shows the centered outlined Pinpoint cursor and restores the page cursor", async (t) => {
  const page = await capturePage(t, { screenshot: false });
  const button = page.locator("#submit");
  await page.waitForFunction(() => document.getElementById("test-selection-cursor"));
  await button.evaluate(element => { element.style.cursor = "pointer"; });
  const cursor = await button.evaluate(element => getComputedStyle(element).cursor);
  assert.match(cursor, /pinpoint-pointer\.png.*8 8.*crosshair/);
  const imageDetails = await page.evaluate(async () => {
    const image = new Image();
    image.src = browser.runtime.getURL("pinpoint-pointer.png");
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const pixel=(x,y)=>Array.from(pixels.slice((y*canvas.width+x)*4,(y*canvas.width+x)*4+4));
    let whitePixels = 0;
    for (let i=0;i<pixels.length;i+=4) if (pixels[i]>240 && pixels[i+1]>225 && pixels[i+2]>240 && pixels[i+3]>128) whitePixels++;
    return { size: [image.naturalWidth, image.naturalHeight], whitePixels, center:pixel(8,8), gap:pixel(8,5), corner:pixel(0,0) };
  });
  assert.deepEqual(imageDetails.size, [16, 16]);
  assert(imageDetails.whitePixels>=12,"the supplied white outline remains visible at the requested small size");
  assert(imageDetails.center[0]>240&&imageDetails.center[1]>100&&imageDetails.center[1]<160&&imageDetails.center[3]===255,"the supplied lighter pink center remains visible");
  assert.equal(imageDetails.gap[3],0,"the pointer interior stays transparent");
  assert.equal(imageDetails.corner[3],0,"no second outer outline is drawn");
  await button.click();
  await page.waitForFunction(() => !window.captureShadow.querySelector(".panel").hidden);
  await page.waitForFunction(() => !document.getElementById("test-selection-cursor"));
  assert.equal(await button.evaluate(element => getComputedStyle(element).cursor), "pointer", "selecting an element restores its original cursor");
  await (await captureControl(page, ".cancel")).click();

  const cancelled = await capturePage(t, { screenshot: false });
  await cancelled.waitForFunction(() => document.getElementById("test-selection-cursor"));
  assert.match(await cancelled.locator("#submit").evaluate(element => getComputedStyle(element).cursor), /pinpoint-pointer\.png/);
  await cancelled.keyboard.press("Escape");
  await cancelled.waitForFunction(() => !document.getElementById("test-selection-cursor"));
  assert.doesNotMatch(await cancelled.locator("#submit").evaluate(element => getComputedStyle(element).cursor), /pinpoint-pointer\.png/);
});

test("direct text inside mixed elements is highlighted, captured, and saved separately", async (t) => {
  for (const scenario of [
    { id: "brand", text: "Test Page", html: '<a id="brand" data-testid="brand" aria-label="Test Page"><span>T</span> Test Page</a>' },
    { id: "headline", text: "Just an Example", html: '<h1 id="headline" data-testid="headline">Just an Example<br><span>Hello World.</span></h1>' },
  ]) {
    const page = await capturePage(t, { screenshot: true });
    await page.evaluate(({ html }) => {
      document.body.insertAdjacentHTML("afterbegin", html);
      document.body.firstElementChild.style.cssText = "display:block;width:700px;font:32px/1.2 sans-serif;margin:20px";
    }, scenario);
    const geometry = await page.evaluate(({ id, text }) => {
      const element = document.getElementById(id);
      const node = [...element.childNodes].find(child => child.nodeType === 3 && child.textContent.trim() === text);
      const range = document.createRange();
      range.selectNodeContents(node);
      return { text: range.getBoundingClientRect().toJSON(), parent: element.getBoundingClientRect().toJSON() };
    }, scenario);

    await page.mouse.move(geometry.parent.right - 5, geometry.text.y + geometry.text.height / 2);
    await page.waitForFunction(parent => {
      const rect = window.captureShadow.querySelector(".outline").getBoundingClientRect();
      return Math.abs(rect.width - parent.width) < 1;
    }, geometry.parent);
    await page.mouse.move(geometry.text.x + geometry.text.width / 2, geometry.text.y + geometry.text.height / 2);
    await page.waitForFunction(text => {
      const rect = window.captureShadow.querySelector(".outline").getBoundingClientRect();
      return Math.abs(rect.x - text.x) < 1 && Math.abs(rect.width - text.width) < 1 && Math.abs(rect.height - text.height) < 1;
    }, geometry.text);
    await page.mouse.click(geometry.text.x + geometry.text.width / 2, geometry.text.y + geometry.text.height / 2);
    await (await captureControl(page, "textarea")).fill("Adjust this text");
    const selected = await page.evaluate(() => window.captureShadow.querySelector(".outline").getBoundingClientRect().toJSON());
    assert(Math.abs(selected.width - geometry.text.width) < 1, "the selected outline stays on the text");
    assert((await (await captureControl(page, ".target")).textContent()).includes(scenario.text), "the panel identifies the selected text");
    await page.evaluate(() => { document.body.style.minHeight = "2000px"; window.scrollTo(0, 40); });
    await page.waitForFunction(textY => {
      const rect = window.captureShadow.querySelector(".outline").getBoundingClientRect();
      return Math.abs(rect.y - (textY - 40)) < 1;
    }, geometry.text.y);
    await (await captureControl(page, ".save")).click();
    await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
    const payload = await page.evaluate(() => window.captureMessages.find(message => message.type === "SAVE_FEEDBACK").payload);
    assert.equal(payload.element.text, scenario.text);
    assert.equal(payload.element.textSelection, true);
    assert(Math.abs(payload.element.rect.width - geometry.text.width) <= 1);
    assert(Math.abs(payload.screenshotSelection.width - geometry.text.width / Math.max(360, geometry.text.width + 32)) < 0.01);
    const note = (await readdir(join(projectRoot, "Pinpoint"))).filter(name => name.endsWith(".md")).sort().at(-1);
    assert.match(await readFile(join(projectRoot, "Pinpoint", note), "utf8"), new RegExp(`\\*\\*Target:\\*\\* \\[data-testid="${scenario.id}"\\] "${scenario.text}"`));
  }
});

test("hover follows separate text nodes within one element and still selects nested elements", async (t) => {
  const page = await capturePage(t, { screenshot: false });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", '<div id="mixed" style="font:30px sans-serif">First line<br>Second line<br><span>Nested text</span></div>');
  });
  for (const text of ["First line", "Second line", "Nested text"]) {
    const bounds = await page.evaluate(text => {
      const parent = document.querySelector("#mixed");
      const node = [...parent.childNodes].find(child => child.textContent.trim() === text);
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getBoundingClientRect().toJSON();
    }, text);
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.waitForFunction(bounds => {
      const rect = window.captureShadow.querySelector(".outline").getBoundingClientRect();
      return Math.abs(rect.x - bounds.x) < 1 && Math.abs(rect.y - bounds.y) < 1 && Math.abs(rect.width - bounds.width) < 1;
    }, bounds);
  }
  await page.locator("#mixed span").click();
  await (await captureControl(page, "textarea")).fill("Adjust nested text");
  await (await captureControl(page, ".save")).click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  const element = await page.evaluate(() => window.captureMessages.find(message => message.type === "SAVE_FEEDBACK").payload.element);
  assert.equal(element.tag, "span");
  assert.equal(element.text, "Nested text");
  assert.equal(element.textSelection, undefined);
});

test("text inside a pointer-events-none child targets the child rather than its parent", async (t) => {
  const page = await capturePage(t, { screenshot: false });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("afterbegin", '<button id="mixed-button" style="font:30px sans-serif"><span style="pointer-events:none">Label</span><i>!</i></button>');
  });
  const span = page.locator("#mixed-button span");
  const bounds = await span.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.waitForFunction(bounds => {
    const rect = window.captureShadow.querySelector(".outline").getBoundingClientRect();
    return Math.abs(rect.x - bounds.x) < 1 && Math.abs(rect.width - bounds.width) < 1;
  }, bounds);
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await (await captureControl(page, "textarea")).fill("Adjust the label");
  await (await captureControl(page, ".save")).click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  const element = await page.evaluate(() => window.captureMessages.find(message => message.type === "SAVE_FEEDBACK").payload.element);
  assert.equal(element.tag, "span");
  assert.equal(element.selector, "#mixed-button > span");
  assert.equal(element.text, "Label");
});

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

test("the capture form sits beside the selection, stays on screen, and keeps a non-interactive 25% highlight", async (t) => {
  const scenarios = [
    { side: "right", width: 1100, height: 900, x: 120, y: 220, w: 160, h: 48 },
    { side: "left", width: 1100, height: 900, x: 900, y: 220, w: 160, h: 48 },
    { side: "below", width: 500, height: 900, x: 80, y: 100, w: 340, h: 48 },
    { side: "above", width: 500, height: 900, x: 80, y: 750, w: 340, h: 48 },
    { side: "cramped", width: 320, height: 300, x: 270, y: 250, w: 40, h: 24 },
    { side: "oversized", width: 1100, height: 900, x: 0, y: 0, w: 1100, h: 1100 },
  ];
  for (const scenario of scenarios) {
    const page = await capturePage(t, { screenshot: false });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: scenario.width, height: scenario.height });
    await page.evaluate(({ x, y, w, h }) => {
      document.body.style.margin = "0";
      document.querySelector("#big").style.width = "100%";
      document.querySelector("#submit").style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    }, scenario);
    await page.locator("#submit").click({ position: { x: 10, y: 10 } });
    await (await captureControl(page, "textarea")).waitForElementState("visible");
    const { target, panel, outline, color, pointerEvents } = await page.evaluate(() => {
      const outline = window.captureShadow.querySelector(".outline");
      return {
        target: document.querySelector("#submit").getBoundingClientRect().toJSON(),
        panel: window.captureShadow.querySelector(".panel").getBoundingClientRect().toJSON(),
        outline: outline.getBoundingClientRect().toJSON(),
        color: getComputedStyle(outline).backgroundColor,
        pointerEvents: getComputedStyle(outline).pointerEvents,
      };
    });
    assert(panel.x >= 15 && panel.y >= 15, `${scenario.side}: respects the top/left viewport margin`);
    assert(panel.right <= scenario.width - 15 && panel.bottom <= scenario.height - 15, `${scenario.side}: the entire form is inside the viewport`);
    for (const key of ["x", "y", "width", "height"]) assert(Math.abs(outline[key] - target[key]) < 1, `${scenario.side}: highlight tracks ${key}`);
    assert.equal(color, "rgba(247, 8, 152, 0.25)");
    assert.equal(pointerEvents, "none", "the highlight never blocks page interaction");
    if (scenario.side === "right") assert(Math.abs(panel.left - target.right - 12) < 1);
    if (scenario.side === "left") assert(Math.abs(target.left - panel.right - 12) < 1);
    if (scenario.side === "below") assert(Math.abs(panel.top - target.bottom - 12) < 1);
    if (scenario.side === "above") assert(Math.abs(target.top - panel.bottom - 12) < 1);
    if (scenario.side === "cramped") {
      const save = await captureControl(page, ".save");
      await save.scrollIntoViewIfNeeded();
      assert.equal(await save.isVisible(), true, "short viewports scroll within the form to reach its actions");
    }
    await page.keyboard.press("Escape");
    await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  }
});

test("the selected highlight and form follow nested scrolling, page scrolling, resizing, and form growth", async (t) => {
  const page = await capturePage(t, { screenshot: false });
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.evaluate(() => {
    document.body.style.height = "2000px";
    const scroller = document.querySelector("#big");
    scroller.style.cssText = "position:absolute;left:100px;top:80px;width:240px;height:520px;overflow:auto";
    const content = document.createElement("div");
    content.style.cssText = "position:relative;height:1300px";
    const target = document.querySelector("#submit");
    target.style.cssText = "position:absolute;left:20px;top:300px;width:120px;height:48px";
    content.append(target);
    scroller.replaceChildren(content);
  });
  await page.locator("#submit").click();
  await (await captureControl(page, "textarea")).fill("Keep this draft while moving around.");
  for (const change of ["nested-scroll", "page-scroll", "resize", "form-growth"]) {
    if (change === "nested-scroll") await page.locator("#big").evaluate((scroller) => { scroller.scrollTop = 80; });
    if (change === "page-scroll") await page.evaluate(() => window.scrollTo(0, 50));
    if (change === "resize") await page.setViewportSize({ width: 600, height: 500 });
    if (change === "form-growth") await (await captureControl(page, "textarea")).evaluate((note) => { note.style.height = "600px"; });
    await page.waitForFunction(() => {
      const target = document.querySelector("#submit").getBoundingClientRect();
      const outline = window.captureShadow.querySelector(".outline").getBoundingClientRect();
      const panel = window.captureShadow.querySelector(".panel").getBoundingClientRect();
      return Math.abs(outline.y - target.y) < 1 && Math.abs(outline.x - target.x) < 1
        && panel.x >= 15 && panel.y >= 15 && panel.right <= innerWidth - 15 && panel.bottom <= innerHeight - 15;
    });
    assert.equal(await (await captureControl(page, "textarea")).inputValue(), "Keep this draft while moving around.", `${change} preserves the draft`);
  }
  await page.mouse.move(580, 10);
  assert.equal(await page.evaluate(() => window.captureShadow.querySelector(".outline").getBoundingClientRect().x), await page.locator("#submit").evaluate((button) => button.getBoundingClientRect().x), "hovering elsewhere cannot change the active highlight");
  await page.keyboard.press("Escape");
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  await page.evaluate(() => window.scrollTo(0, 0));
});

test("a fix can carry a type and an element screenshot, and the Queue shows both", async (t) => {
  const page = await capturePage(t, { autoOpenInbox: true });
  await page.locator("#submit").click();
  const note = await captureControl(page, "textarea");
  await note.waitForElementState("visible");
  assert.deepEqual(await page.evaluate(() => window.captureOverlayState), { outline: "none", panelHidden: true }, "screenshots are captured before the form or translucent highlight appears");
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
  const inbox = join(projectRoot, "Pinpoint");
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
  const smallBox=await shot.boundingBox();
  assert(smallBox.width<=420&&smallBox.height<=240,"screenshots are bounded thumbnails");
  assert.equal(await inboxPage.locator(".screenshot-selection rect").getAttribute("vector-effect"),"non-scaling-stroke");
  const smallWidth=await inboxPage.locator(".screenshot-selection rect").evaluate(rect=>getComputedStyle(rect).strokeWidth);
  await page.addScriptTag({ path: fileURLToPath(new URL("../../extension/content.js", import.meta.url)) });
  await page.locator("#big").click();
  await (await captureControl(page, "textarea")).fill("Make it smaller");
  await (await captureControl(page, ".save")).click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  await inboxPage.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await inboxPage.locator(".screenshot-selection rect").nth(1).waitFor({state:"attached"});
  const widths=await inboxPage.locator(".screenshot-selection rect").evaluateAll(rects=>rects.map(rect=>getComputedStyle(rect).strokeWidth));
  assert(widths.every(width=>width===smallWidth),"small and large captures have the same screen-space outline width");
});

test("Queue screenshot previews are bounded and their selection outlines follow every finalist palette",async(t)=>{
  const page=await newPage(t);
  const images=await page.evaluate(()=>{
    return [[1600,1000],[800,1800]].map(([width,height])=>{
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const context=canvas.getContext("2d");context.fillStyle="#336699";context.fillRect(0,0,width,height);
      return canvas.toDataURL("image/png").split(",")[1];
    });
  });
  const names=[];
  for(const [index,image]of images.entries()) {
    const saved=await fetch(`${baseUrl}/api/feedback`,{method:"POST",body:JSON.stringify({page:{url:"https://example.test"},element:{selector:`#target-${index}`},comment:`Resize screenshot fixture ${index}`})});
    const {name}=await saved.json();names.push(name);
    const response=await fetch(`${baseUrl}/api/screenshot?name=${encodeURIComponent(name)}`,{method:"PUT",headers:{"Content-Type":"image/png","X-Pinpoint-Selection":JSON.stringify({x:.1,y:.15,width:.7,height:.65})},body:Buffer.from(image,"base64")});
    assert.equal(response.status,200);
  }
  const original=await readFile(join(projectRoot,"Pinpoint",names[0].replace(/\.md$/, ".png")));
  await page.goto(baseUrl);
  for(const world of mainWorlds)for(const {index:palette} of activePalettes(world)) {
    await fetch(`${baseUrl}/api/appearance`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({design:world.id,layout:0,palette})});
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    const accent=world.themes[palette].accent;
    await page.waitForFunction(accent=>getComputedStyle(document.documentElement).getPropertyValue("--accent-fill")===accent,accent);
    if(world.id==="relay")assert.match(await page.locator("body").evaluate(body=>getComputedStyle(body).fontFamily),/mono/i,"the green Queue uses the extension's monospace typography");
    for(const width of [320,620,1100]) {
      await page.setViewportSize({width,height:900});
      await page.locator("#feedback-list .fix-shot").evaluateAll(async images=>{for(const image of images){image.loading="eager";await image.decode();}});
      const previews=await page.locator("#feedback-list .fix-shot-frame").evaluateAll(frames=>frames.map(frame=>{
        const image=frame.querySelector("img"),rect=frame.querySelector("rect"),svg=frame.querySelector("svg"),box=image.getBoundingClientRect(),overlay=svg.getBoundingClientRect();
        return {width:box.width,height:box.height,stroke:getComputedStyle(rect).stroke,line:rect.getAttribute("vector-effect"),aligned:Math.abs(box.width-overlay.width)<1&&Math.abs(box.height-overlay.height)<1};
      }));
      const rgb=`rgb(${accent.slice(1).match(/../g).map(value=>parseInt(value,16)).join(", ")})`;
      for(const preview of previews) {
        assert(preview.width<=420&&preview.height<=240,`${world.id}/${palette}/${width}: bounded screenshot`);
        assert.equal(preview.stroke,rgb);
        assert.equal(preview.line,"non-scaling-stroke");
        assert.equal(preview.aligned,true,"the selection layer scales with image pixels");
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      const [history,send]=await Promise.all([page.locator("#history-link").boundingBox(),page.locator("#copy-brief").boundingBox()]);
      assert(history.x+history.width<=send.x+1,"History remains next to the submission action");
    }
  }
  assert((await readFile(join(projectRoot,"Pinpoint",names[0].replace(/\.md$/, ".png")))).equals(original),"changing themes never rewrites captured pixels");
});

test("History persists submitted batches and requests a single rollback without undoing other fixes",async(t)=>{
  const page=await newPage(t);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.copiedBrief=text;}}}));
  const names=[];
  for(const comment of ["Refine the heading","Refine the button"]) {
    const response=await fetch(`${baseUrl}/api/feedback`,{method:"POST",body:JSON.stringify({page:{url:"https://example.test"},element:{selector:"#hero"},comment})});
    names.push((await response.json()).name);
  }
  await page.goto(baseUrl);
  await page.locator(".feedback-item").nth(1).waitFor();
  await page.locator(".history-empty").filter({hasText:"Paste /pinpoint into your agent chat"}).waitFor();
  await page.locator("#copy-brief").click();
  await page.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
  assert.equal(await page.evaluate(()=>window.copiedBrief),"/pinpoint");
  assert.deepEqual(await chatCalls(), [], "copying does not open a new chat");
  assert.equal((await(await fetch(`${baseUrl}/api/history`)).json()).batches.length,0,"copying does not submit a batch");
  const submitted=await fetch(`${baseUrl}/api/history`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"submit"})});
  assert.equal(submitted.status,200);
  const batches=(await(await fetch(`${baseUrl}/api/history`)).json()).batches;
  assert.equal(batches.length,1);
  const batch=batches[0];
  assert(batch.fixes.every(fix=>fix.state==="submitted"));
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await page.getByRole("link",{name:"History",exact:true}).click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),"history-title");
  await page.locator(".history-batch summary").click();
  assert.equal(await page.locator(".history-fix .rollback-button:enabled").count(),0,"submission is never mislabeled as applied");
  const history=await import("../../src/lib/history.ts");
  await mkdir(join(projectRoot,"src"),{recursive:true});
  for(const [index,name]of names.entries()) {
    const path=`src/history-fixture-${index}.txt`;
    await writeFile(join(projectRoot,path),`Before ${index}\n`);
    await history.beginFix(batch.id,name,[path]);
    await writeFile(join(projectRoot,path),`After ${index}\n`);
    await history.completeFix(batch.id,name);
  }
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await page.locator('.history-state[data-state="applied"]').nth(1).waitFor();
  await page.getByRole("button",{name:`Rollback this Fix: ${names[0]}`,exact:true}).click();
  await page.locator("#history-status").filter({hasText:"Rollback added to your Queue"}).waitFor();
  assert.equal(await page.locator("#rollback-dialog").count(),0);
  assert.equal((await history.inspectBatch(batch.id)).fixes.find(fix=>fix.name===names[0]).rollbackRequestedAt,undefined);
  let queued=(await(await fetch(`${baseUrl}/api/feedback`)).json()).items;
  assert.equal(queued.length,3,"the rollback joins both original Queue fixes");
  assert(queued.some(item=>item.content.includes(batch.id)&&item.content.includes(names[0])));
  assert.deepEqual(await chatCalls(),[],"rollback does not launch an agent");
  assert.equal(await readFile(join(projectRoot,"src/history-fixture-0.txt"),"utf8"),"After 0\n");
  assert.equal(await readFile(join(projectRoot,"src/history-fixture-1.txt"),"utf8"),"After 1\n");
  await history.requestRollback(batch.id,names[0]);
  await writeFile(join(projectRoot,"src/history-fixture-0.txt"),"Before 0\n");
  await history.markReverted(batch.id,names[0]);
  await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await page.locator('.history-state[data-state="reverted"]').waitFor();
  assert.equal(await page.locator('.history-state[data-state="applied"]').count(),1);
  await Promise.all([
    page.waitForResponse(response=>response.url().endsWith("/api/history")&&response.request().method()==="POST"),
    page.getByRole("button",{name:`Rollback all Fixes in batch ${batch.id}`,exact:true}).click(),
  ]);
  await page.locator(".feedback-item").nth(3).waitFor();
  queued=(await(await fetch(`${baseUrl}/api/feedback`)).json()).items;
  assert(queued.some(item=>item.name.startsWith("Fix-Rollback-")&&item.content.includes(names[1])));
  assert.deepEqual(await chatCalls(),[]);
  assert.equal((await history.inspectBatch(batch.id)).fixes.find(fix=>fix.name===names[1]).state,"applied");
  await fetch(`${baseUrl}/api/feedback?all=1`,{method:"DELETE"});
  await page.reload();
  await page.locator(".history-batch").waitFor();
  await page.getByText("No fixes yet",{exact:true}).waitFor();
  assert.equal(await page.locator("#history-count").textContent(),"1");
  await page.locator(".history-batch summary").click();
  assert.equal(await page.locator(".history-fix").count(),2,"removing Queue files never destroys submitted history");
});

test("Send Queue stays open until X, saves opt-out and respects reduced motion", async (t) => {
  const response = await fetch(`${baseUrl}/api/feedback`, {method:"POST",body:JSON.stringify({page:{url:"https://example.test"},element:{selector:"#hero"},comment:"Confirmation fixture"})});
  assert.equal(response.status, 201);
  const page = await newPage(t);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {configurable:true,value:{writeText:async text => {
    if (window.clipboardFailure) throw new Error("Clipboard blocked");
    window.copiedBrief = text;
  }}}));
  await page.goto(baseUrl);
  await page.locator(".feedback-item").waitFor();
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await page.getByRole("button",{name:"Send Queue",exact:true}).click();
  const confirmation = page.locator("#pinpoint-queue-confirmation");
  await page.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
  assert.equal(await page.locator(".done-disc").evaluate(node=>getComputedStyle(node).animationName),"none");
  assert.equal(await page.evaluate(()=>window.copiedBrief),"/pinpoint");
  await page.clock.runFor(60000);
  assert.equal(await confirmation.isVisible(),true);
  await page.mouse.click(5,5);
  assert.equal(await confirmation.isVisible(),true,"outside clicks do not dismiss it");
  await page.getByRole("button",{name:"Close Send Queue popup"}).click();
  assert.equal(await confirmation.count(),0);
  await page.locator("#copy-brief").click();
  await confirmation.waitFor();
  await confirmation.getByRole("switch",{name:"Do not show next time"}).check();
  await confirmation.getByText("You can show this again in More settings.").waitFor();
  await page.getByRole("button",{name:"Close Send Queue popup"}).click();
  await page.locator("#copy-brief").click();
  await page.waitForFunction(()=>!document.querySelector("#copy-brief").disabled);
  assert.equal(await confirmation.count(),0);
  const settings = await popupPage(t,true,"options.html");
  await settings.locator("#show-queue-ready").waitFor({state:"visible"});
  await settings.waitForFunction(()=>!document.querySelector("#show-queue-ready").disabled);
  assert.equal(await settings.locator("#show-queue-ready").isChecked(),false);
  await settings.locator("#show-queue-ready").check();
  await settings.waitForFunction(()=>!document.querySelector("#show-queue-ready").disabled);
  await page.locator("#copy-brief").click();
  await confirmation.waitFor();
  await page.route("**/api/confirmation",route=>route.request().method()==="PUT" ? route.fulfill({status:500,json:{error:"Could not save the popup preference. Retry."}}) : route.continue());
  await confirmation.getByRole("switch",{name:"Do not show next time"}).check();
  await confirmation.getByText("Could not save the popup preference. Retry.").waitFor();
  assert.equal(await confirmation.getByRole("switch",{name:"Do not show next time"}).isChecked(),false,"a failed write restores the switch");
  assert.deepEqual(await (await fetch(`${baseUrl}/api/confirmation`)).json(),{showQueueReady:true});
  await page.unroute("**/api/confirmation");
  await page.evaluate(()=>{window.clipboardFailure=true;});
  await page.locator("#copy-brief").click();
  await page.locator("#queue-status").filter({hasText:"Clipboard unavailable."}).waitFor();
  assert.equal(await confirmation.count(),0,"a failed repeat removes the previous success card");
  assert.equal((await(await fetch(`${baseUrl}/api/feedback`)).json()).items.length,1);
  assert.deepEqual(await chatCalls(),[]);
});

test("extension Send Queue shows persistent two-line instructions outside the add-on", async (t) => {
  const response = await fetch(`${baseUrl}/api/feedback`, {method:"POST",body:JSON.stringify({page:{url:"https://example.test"},element:{selector:"#hero"},comment:"Confirmation fixture"})});
  assert.equal(response.status, 201);
  const page = await popupPage(t, true, "popup.html", { appearance:{design:"tally",layout:0,palette:0} });
  const target = page.confirmationTarget;
  await target.clock.install();
  await target.clock.pauseAt(new Date());
  await page.getByRole("button", { name:"Send Queue", exact:true }).click();
  const card = target.locator("#pinpoint-queue-confirmation .done");
  await card.waitFor();
  assert.equal(await page.locator("#pinpoint-queue-confirmation").count(), 0);
  assert.equal(await page.evaluate(() => window.popupClosed), true);
  const metrics = await card.evaluate(element => {
    const text = element.querySelector(".queue-heading");
    return { width: element.getBoundingClientRect().width, height: text.getBoundingClientRect().height, lineHeight: parseFloat(getComputedStyle(text).lineHeight), value: text.textContent };
  });
  assert.equal(metrics.value, queueReadyMessage);
  assert(metrics.width >= 400, `confirmation is wider than the extension (${metrics.width}px)`);
  assert(Math.abs(metrics.height - metrics.lineHeight) < 1, "Almost Done is a single-line heading");
  await card.click();
  assert.equal(await card.count(), 1, "clicking the card does not dismiss it");
  await target.clock.runFor(60000);
  assert.equal(await card.count(), 1);
  await target.mouse.click(5, 5);
  assert.equal(await card.count(), 1, "outside clicks do not dismiss the confirmation");
  await card.getByRole("switch",{name:"Do not show next time"}).check();
  await card.getByText("You can show this again in More settings.").waitFor();
  await card.getByRole("button",{name:"Close Send Queue popup"}).click();
  await page.getByRole("button",{name:"Send Queue",exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('[data-action="send"]').disabled);
  assert.equal(await card.count(),0,"opt-out still copies without showing instructions");
  assert.equal(await page.evaluate(()=>window.copiedBrief),"/pinpoint");
  await fetch(`${baseUrl}/api/confirmation`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({showQueueReady:true})});
  await page.evaluate(() => { window.confirmationFailure = true; });
  await page.getByRole("button", { name:"Send Queue", exact:true }).click();
  await page.locator("#message").filter({hasText:"Copied /pinpoint, but this page cannot show the confirmation."}).waitFor();
  assert.equal(await page.evaluate(() => window.copiedBrief), "/pinpoint");
  assert.equal(await page.locator("#pinpoint-queue-confirmation").count(), 1, "restricted pages retain a visible fallback");
});

test("Soft Surface guides Mac and Windows users with centered click, paste and send motion", async (t) => {
  for (const [platform,key] of [["MacIntel","\u2318"],["Win32","Ctrl"]]) {
    const page = await newPage(t);
    await page.addInitScript(platform => Object.defineProperty(navigator,"platform",{get:()=>platform}),platform);
    await page.goto(`${baseUrl}/capture-fixture`);
    for (const appearance of mainAppearances) {
      const palette = designWorlds.find(world=>world.id===appearance.design).themes[appearance.palette];
      await page.evaluate(async palette => {
        const { showQueueReady } = await import("/extension/confirmation.mjs");
        showQueueReady({"--panel-bg":palette.panel,"--fg":palette.fg,"--muted":palette.muted,"--line":palette.line,"--accent":palette.accent,"--accent-text":palette.on});
      },palette);
      const card = page.locator("#pinpoint-queue-confirmation .done");
      assert.equal(await card.locator(".queue-heading").textContent(),"Almost Done");
      assert.equal(await card.locator(".session-label").textContent(),"Your Agent Session");
      assert.deepEqual(await card.locator(".instruction-line").allTextContents(),[
        `Now paste this into your session with ${key} + V.`,"Then press SEND to start the Queue.",
      ]);
      assert.deepEqual(await card.locator("kbd").allTextContents(),[key,"V"]);
      for (const width of [320,960]) {
        await page.setViewportSize({width,height:800});
        const at = time => card.evaluate(async (card,time) => {
          for (const animation of card.getAnimations({subtree:true})) {animation.pause();animation.currentTime=time;}
          await new Promise(requestAnimationFrame);
        },time);
        const pointerDistance = target => card.locator(".input").evaluate((input,target) => {
          const glyph=input.querySelector(".pointer-glyph");
          const pointer=glyph.getBoundingClientRect(),scale=new DOMMatrix(getComputedStyle(glyph).transform).a;
          const box=(target==="send"?input.querySelector(".send"):input).getBoundingClientRect();
          return Math.hypot(pointer.left+3*scale-box.left-box.width/2,pointer.top+2*scale-box.top-box.height/2);
        },target);
        await at(0);
        assert.equal(await card.locator(".pointer-track").evaluate(e=>getComputedStyle(e).opacity),"0","pointer starts faded");
        assert(await pointerDistance("input")>10,"pointer moves briefly into center");
        await at(1260);
        assert(await pointerDistance("input")<1,"first click is centered");
        assert.equal(await card.locator(".input code").evaluate(e=>getComputedStyle(e).opacity),"0","click comes before paste");
        await at(2450);
        assert.equal(await card.locator(".input code").evaluate(e=>getComputedStyle(e).opacity),"1");
        assert.equal(await card.locator(".dot").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(144, 144, 144)");
        const caption = await card.locator(".caption").evaluate(e=>{
          const box=e.getBoundingClientRect(),line=parseFloat(getComputedStyle(e).lineHeight);
          return {height:box.height,line,centers:[...e.children].map(child=>{const range=document.createRange();range.selectNodeContents(child);const r=range.getBoundingClientRect();return Math.abs(r.left+r.width/2-box.left-box.width/2);})};
        });
        assert(Math.abs(caption.height-2*caption.line)<1 && caption.centers.every(d=>d<1),"exactly two centered lines");
        assert.equal(await card.evaluate(e=>e.scrollWidth<=e.clientWidth),true,`${platform}/${width}: popup fits`);
        assert(Math.abs(await card.locator(".send").evaluate(e=>parseFloat(getComputedStyle(e).width))-22.4)<.05,"send is 20% smaller");
        await at(4480);
        assert(await pointerDistance("send")<1,"last click is centered on SEND");
      }
    }
    await page.emulateMedia({reducedMotion:"reduce"});
    assert.equal(await page.locator(".input code").evaluate(e=>getComputedStyle(e).animationName),"none");
    assert.equal(await page.locator(".input code").evaluate(e=>getComputedStyle(e).opacity),"1");
    assert.equal(await page.locator(".pointer-track").evaluate(e=>getComputedStyle(e).opacity),"0");
  }
});

test("the opened Queue folder message disappears after five seconds", async (t) => {
  const page = await newPage(t);
  await page.route("**/api/open-folder", route => route.fulfill({ json:{path:"/projects/x/Pinpoint"} }));
  await page.goto(baseUrl);
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  await page.getByRole("button", { name:"Open the Queue folder", exact:true }).click();
  const status = page.locator("#queue-status");
  await status.filter({hasText:"Opened /projects/x/Pinpoint"}).waitFor();
  await page.clock.runFor(4999);
  assert.match(await status.textContent(), /Opened/);
  await page.clock.runFor(1);
  assert.equal(await status.textContent(), "");
});

test("clipboard failures show the manual command and cross-site pages cannot trigger a launch", async (t) => {
  const page = await newPage(t);
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Clipboard unavailable"); } } }));
  const saved = await fetch(`${baseUrl}/api/feedback`, { method: "POST", body: JSON.stringify({ page: { url: "https://example.test" }, element: { selector: "#hero" }, comment: "Fallback fixture" }) });
  assert.equal(saved.status, 201);
  await page.goto(baseUrl);
  await page.locator(".feedback-item").waitFor();
  await page.locator("#copy-brief").click();
  await page.locator("#queue-status").filter({ hasText: "Clipboard unavailable. Type /pinpoint into your current agent chat." }).waitFor();
  assert.equal((await (await fetch(`${baseUrl}/api/history`)).json()).batches.length,0);
  assert.equal((await (await fetch(`${baseUrl}/api/feedback`)).json()).items.length,1);
  for (const origin of ["https://evil.example", "http://127.0.0.1:9", "null"]) {
    const response = await fetch(`${baseUrl}/api/handoff`, { method: "POST", headers: { Origin: origin, "Content-Type": "text/plain" }, body: JSON.stringify({ action: "submit" }) });
    assert.equal(response.status, 403, origin);
    assert.equal((await fetch(`${baseUrl}/api/history`, { method: "POST", headers: { Origin: origin }, body: JSON.stringify({ action: "submit" }) })).status, 403, origin);
  }
  assert.deepEqual(await codeCalls(), [], "a request from another site never reaches VS Code");
});

test("fixes can be saved from local file pages, and older file routes in the index are repaired", async () => {
  const url = "file:///Users/test/My%20Site/index.html";
  await writeFile(join(projectRoot, "Pinpoint", ".pinpoint-pages.json"), JSON.stringify({ "legacy.md": "null/Users/test/My%20Site/index.html" }));
  await writeFile(join(projectRoot, "Pinpoint", "legacy.md"), "**Target:** #a\n**Fix:** old\n");
  for (const comment of ["First local fix", "Second local fix"]) {
    const response = await fetch(`${baseUrl}/api/feedback`, { method: "POST", body: JSON.stringify({ page: { url }, element: { selector: "#hero" }, comment }) });
    assert.equal(response.status, 201, await response.clone().text());
  }
  const listed = await fetch(`${baseUrl}/api/feedback`);
  assert.equal(listed.status, 200);
  assert.equal((await listed.json()).items.length, 3);
});

test("saving a fix plays a checkmark confirmation, and reduced motion shows it without animation", async (t) => {
  for (const reducedMotion of ["no-preference","reduce"]) {
    const page = await capturePage(t);
    await page.emulateMedia({ reducedMotion });
    await page.locator("#submit").click();
    await (await captureControl(page, "textarea")).fill("Make this button red");
    await page.evaluate(() => {
      window.noticeLog = [];
      new MutationObserver(() => window.noticeLog.push(window.captureShadow.querySelector(".notice").textContent)).observe(window.captureShadow.querySelector(".notice"), { childList: true, characterData: true, subtree: true });
    });
    await (await captureControl(page, ".save")).click();
    await page.waitForFunction(() => window.captureShadow.querySelector(".done[data-show]"));
    assert.deepEqual((await page.evaluate(() => window.noticeLog)).filter(Boolean), [], "no status text flashes while saving");
    const state = await page.evaluate(() => {
      const done = window.captureShadow.querySelector(".done");
      const style = getComputedStyle(done);
      return {
        display: style.display,
        animated: done.getAnimations({ subtree: true }).filter((animation) => animation.constructor.name === "CSSAnimation").length,
        text: done.textContent,
        covers: Math.abs(done.getBoundingClientRect().width - window.captureShadow.querySelector(".panel").getBoundingClientRect().width) <= 3,
      };
    });
    await page.waitForTimeout(reducedMotion === "reduce" ? 50 : 650);
    const card = await page.evaluate(() => {
      const panel = window.captureShadow.querySelector(".panel");
      const box = panel.getBoundingClientRect();
      return { width: Math.round(box.width), height: Math.round(box.height), notice: window.captureShadow.querySelector(".notice").textContent, saved: panel.hasAttribute("data-saved"), formVisible: getComputedStyle(window.captureShadow.querySelector("textarea")).opacity !== "0" };
    });
    assert.deepEqual([card.width, card.height], [224, 156], "the panel shrinks to a compact card around the checkmark");
    assert.equal(card.notice, "", "no Saved to Queue as … message is shown");
    assert.equal(card.formVisible, false, "the form fades away");
    assert.equal(state.display, "flex");
    assert.match(state.text, /Fix added to your Queue/);
    assert.equal(state.covers, true, "the confirmation covers the whole panel");
    if (reducedMotion === "reduce") assert.equal(state.animated, 0);
    else assert(state.animated >= 3, "disc, tick and ring animate");
    await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  }
});

test("removed-fix confirmation disappears after three seconds, History Fixes never gets a focus frame, and screenshots carry no highlight frame", async (t) => {
  const saved = await fetch(`${baseUrl}/api/feedback`, { method: "POST", body: JSON.stringify({ page: { url: "https://example.test" }, element: { selector: "#hero" }, comment: "Remove me soon" }) });
  assert.equal(saved.status, 201);
  const { name: savedName } = await saved.json();
  const probe = await newPage(t);
  await probe.goto(baseUrl);
  const image = await probe.evaluate(() => { const canvas = document.createElement("canvas"); canvas.width = 800; canvas.height = 500; const context = canvas.getContext("2d"); context.fillStyle = "#336699"; context.fillRect(0, 0, 800, 500); return canvas.toDataURL("image/png").split(",")[1]; });
  assert.equal((await fetch(`${baseUrl}/api/screenshot?name=${encodeURIComponent(savedName)}`, { method: "PUT", headers: { "Content-Type": "image/png", "X-Pinpoint-Selection": JSON.stringify({ x: .2, y: .2, width: .5, height: .5 }) }, body: Buffer.from(image, "base64") })).status, 200);
  const page = await newPage(t);
  await page.goto(baseUrl);
  await page.locator(".feedback-item").waitFor();
  const frame = await page.locator(".fix-shot-frame").evaluate((element) => getComputedStyle(element).borderTopColor);
  const outline = await page.locator(".screenshot-selection rect").evaluate((rect) => getComputedStyle(rect).stroke);
  const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent-fill").trim());
  assert.notEqual(frame, `rgb(${accent.slice(1).match(/../g).map((value) => parseInt(value, 16)).join(", ")})`, "the screenshot border is not the highlight colour");
  assert.notEqual(outline, "none", "only the selected element is outlined");
  await page.getByRole("link", { name: "History", exact: true }).click();
  await page.locator("#history-title").click();
  await page.locator("#history-title").selectText();
  assert.equal(await page.locator("#history-title").evaluate((title) => getComputedStyle(title).outlineStyle), "none");
  assert.equal(parseFloat(await page.locator("#history-count").evaluate((count) => getComputedStyle(count).marginLeft)) >= 12, true, "the count is spaced from History Fixes");
  await page.getByRole("button", { name: /^Remove / }).click();
  await page.locator("#queue-status").filter({ hasText: "Fix removed." }).waitFor();
  const started = Date.now();
  await page.waitForFunction(() => document.querySelector("#queue-status").textContent === "", undefined, { timeout: 5000 });
  const elapsed = Date.now() - started;
  assert(elapsed >= 2000 && elapsed <= 3800, `the confirmation lasts about three seconds (${elapsed}ms)`);
});

test("popup status uses the native hover tooltip, counts highlight like the gear, and nothing scrolls", async (t) => {
  const page = await popupPage(t, true, "popup.html", { appearance: curatedDefault });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/feedback?count=1", (route) => route.fulfill({ json: { count: 5 } }));
  for (const appearance of mainAppearances) {
    await page.evaluate(async (value) => { await saveAppearance(value); await refreshCount(); }, appearance);
    assert.equal(await page.locator("#connection-indicator").getAttribute("title"), "Your local Queue is connected; agent chat is not checked.");
    assert.equal(await page.locator("#connection-help").evaluate((help) => help.getBoundingClientRect().width <= 1), true, "no custom tooltip box exists");
    for (const selector of ['[data-action="settings"]', '[data-action="pin"]', '[data-action="send"]', '[data-action="queue"]']) {
      assert((await page.locator(selector).first().getAttribute("title")).length > 0, `${appearance.design} ${selector} has a native tooltip`);
    }
    if (appearance.design !== "relay") assert.equal(await page.locator(".p .brand-logo").evaluate((logo) => getComputedStyle(logo).marginLeft), "3px", `${appearance.design} logo is nudged 3px right`);
    const count = page.locator(".reference-count");
    const rest = await count.evaluate((button) => ({ background: getComputedStyle(button).backgroundColor, decoration: getComputedStyle(button.querySelector("span")).textDecorationLine, radius: parseFloat(getComputedStyle(button).borderRadius) }));
    await count.hover();
    const hover = await count.evaluate((button) => ({ background: getComputedStyle(button).backgroundColor, decoration: getComputedStyle(button.querySelector("span")).textDecorationLine, radius: parseFloat(getComputedStyle(button).borderRadius) }));
    assert.notEqual(hover.background, rest.background, `${appearance.design} count shows a background on hover`);
    assert.equal(hover.decoration, "none", "the Queue label is never underlined");
    assert(hover.radius >= 10, "the hover shape is a rounded rectangle");
    await page.mouse.move(0, 599);
    const scroll = await page.evaluate(() => ({ overflow: getComputedStyle(document.documentElement).overflowY, fits: document.documentElement.scrollHeight <= document.documentElement.clientHeight + 1 && document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 }));
    assert.equal(scroll.overflow, "hidden", `${appearance.design} cannot scroll`);
    assert.equal(scroll.fits, true, `${appearance.design} content fits without a scrollbar`);
  }
  for (const design of ["relay"]) {
    await page.evaluate(async (value) => { await saveAppearance(value); await refreshCount(); }, { design, layout: 0, palette: 0 });
    const metrics = await page.evaluate(() => {
      const read = (selector) => { const element = document.querySelector(selector); const before = getComputedStyle(element, "::before"); return { size: getComputedStyle(element).fontSize, weight: getComputedStyle(element).fontWeight, icon: [before.width, before.height] }; };
      return { live: read(".reference-context .live"), project: read(".reference-context .project"), button: getComputedStyle(document.querySelector(".reference-pin")).fontSize };
    });
    assert.equal(metrics.live.size, metrics.project.size, `${design}: status and page share a type size`);
    assert.equal(metrics.live.weight, metrics.project.weight, `${design}: ${JSON.stringify(metrics)}`);
    assert.equal(metrics.live.size, metrics.button, `${design}: they match the button labels`);
  }
});

test("Terminal keeps one solid frame and ignores a saved Glass preference in every theme", async (t) => {
  const page = await popupPage(t, true, "popup.html", { frame:"glass", appearance: { design: "relay", layout: 0, palette: 3 } });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/feedback?count=1", (route) => route.fulfill({ json: { count: 5 } }));
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator(".reference-popup").evaluate((root) => getComputedStyle(root).fontFamily), /mono/i);
  assert.equal(await page.locator(".reference-context .live").evaluate((live) => getComputedStyle(live, "::before").content), '"[ok]"');
  assert.equal(await page.locator(".reference-context .project").evaluate((project) => getComputedStyle(project, "::before").content), '"$"');
  assert.equal(await page.locator(".reference-manifest span").textContent(), "PINPOINT");
  assert.equal(await page.locator(".reference-manifest small").textContent(), "active session");
  assert.equal(await page.locator(".reference-popup").evaluate((root) => getComputedStyle(root, "::after").backgroundImage.includes("repeating-linear-gradient")), true, "scanlines");
  assert.equal(await page.locator("#connection-status").textContent(), "Queue Connected");
  for (const appearance of mainAppearances) {
    await page.evaluate(async (value) => { await saveAppearance(value); await refreshCount(); }, appearance);
    const frame = await page.locator(".reference-popup").evaluate((root) => ({ filter: getComputedStyle(root).backdropFilter, border: getComputedStyle(root).borderTopWidth }));
    assert.deepEqual(frame, {filter:"none",border:"1px"}, `${appearance.design} uses its fixed frame`);
    assert.equal(await page.locator('input[name="design-frame"], #frame-choice').count(), 0);
  }
});

test("save failures retain the description and allow a retry that saves one complete report", async (t) => {
  const page = await capturePage(t);
  let attempts = 0;
  await page.route(`${baseUrl}/api/feedback`, async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 500, json: { error: "Simulated Pinpoint save failure." } });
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
  await page.waitForFunction(() => window.captureShadow.querySelector(".notice").textContent === "Simulated Pinpoint save failure.");
  assert.equal(await note.inputValue(), comment);
  assert.equal(await save.isEnabled(), true);
  const count = await fetch(`${baseUrl}/api/feedback?count=1`);
  assert.deepEqual(await count.json(), { count: 0 });
  await save.click();
  await page.locator("#__pinpoint-capture-host").waitFor({ state: "detached" });
  assert.equal(attempts, 2);
  const inbox = join(projectRoot, "Pinpoint");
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
  assert.equal(await page.title(), "Pinpoint | Queue");
  assert.equal(await page.locator("#copy-brief").textContent(), "Send Queue");
  assert.equal(await page.locator(".empty-state > span:last-child").textContent(), "Use Pinpoint to select an element and describe the fix.");
  const logo = page.locator(".brand-logo");
  assert.equal(await logo.getAttribute("alt"), "Pinpoint");
  assert.equal(await page.locator(".brandline source").count(), 0);
  assert.equal(await logo.evaluate((image) => Math.round(image.getBoundingClientRect().width)), 144);
  assert.equal(await page.locator("#page-title").evaluate((heading) => getComputedStyle(heading).fontWeight), "500");
  assert.equal(await logo.evaluate((image) => image.complete && image.naturalWidth > 0), true);
  assert.equal(await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor), "rgba(0, 0, 0, 0)");
  assert.equal(await page.locator(".empty-state").evaluate((card) => getComputedStyle(card).backdropFilter), "none");
  assert.equal(await page.locator(".storage-note").evaluate((footer) => getComputedStyle(footer).color), "rgb(182, 170, 184)");
  assert.equal(await page.locator(".storage-note").evaluate((footer) => getComputedStyle(footer).borderTopWidth + getComputedStyle(footer).backgroundColor), "0pxrgba(0, 0, 0, 0)");
  assert.equal(await page.locator(".storage-note .folder-link").evaluate((code) => getComputedStyle(code).color), "rgb(255, 116, 199)");
  assert.equal(await page.locator("#copy-brief .send-icon path").getAttribute("d"),"M5 19 19 5M6 5h13v13","Queue uses the popup's handoff icon");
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
  const taglineBox = await page.locator(".brand-tagline").boundingBox();
  assert(firstCardBox.y >= taglineBox.y + taglineBox.height, "the first entry follows the brand tagline");
  assert(countBox.y < mastheadBox.y + mastheadBox.height && sendBox.y < mastheadBox.y + mastheadBox.height);
  const [headingBox] = await Promise.all([page.locator("#page-title").boundingBox()]);
  assert(countBox.x > headingBox.x + headingBox.width - 1, "the count follows the Inbox title");
  const identityBox=await page.locator(".brand-identity").boundingBox();
  assert(Math.abs((sendBox.y+sendBox.height/2)-(identityBox.y+identityBox.height/2))<=1,"submission actions align with the complete wordmark/tagline block");
  assert(Math.abs((sendBox.x + sendBox.width) - (mastheadBox.x + mastheadBox.width - 25)) <= 1, "Send to Agent is right-aligned in the rounded header");
  assert(logoBox.x < dividerBox.x && dividerBox.x < titleBox.x);
  assert.equal(await page.locator(".brand-divider").evaluate((line) => getComputedStyle(line).backgroundColor), "rgb(68, 56, 72)");
  // The status line is shown only after the folder link is used, so measure before clicking it.
  const folderRequests = [];
  await page.route("**/api/open-folder", (route) => {
    folderRequests.push(route.request().method());
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ path: "/projects/x/Pinpoint" }) });
  });
  await page.getByRole("button", { name: "Open the Queue folder", exact: true }).click();
  await page.getByText("Opened /projects/x/Pinpoint", { exact: true }).waitFor();
  assert.deepEqual(folderRequests, ["POST"]);
  assert.equal(await page.locator("#copy-brief").evaluate((button) => button.parentElement?.classList.contains("header-actions")), true, "Send to Agent sits in the header");
  assert.equal(await page.locator(".storage-note").evaluate((note) => {
    const list = document.querySelector("#feedback-list");
    return Boolean(list && (list.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING));
  }), true, "the storage note sits below the list");
  assert.equal(await page.locator(".storage-note").evaluate(note => document.querySelector("#history-fixes").compareDocumentPosition(note) & 4), 4, "the storage note comes after History Fixes");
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
  assert.equal(await page.locator(".fix-detail strong").evaluate((detail) => getComputedStyle(detail).color), "rgb(255, 116, 199)");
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
  assert.equal(await readFile(join(projectRoot, "Pinpoint", name), "utf8"), "**Target:** #checkout\n**Type:** Media\n**Fix:** Edited fix\n");
  await page.locator("#copy-brief").click();
  await page.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
  assert.equal(await page.evaluate(() => window.copiedBrief), "/pinpoint");
  assert.deepEqual(await chatCalls(), []);
  await page.locator("#clear-inbox").click();
  await page.getByText(/Copying \/pinpoint does not submit fixes/).waitFor();
  await page.getByRole("button", { name: "Keep Fixes", exact: true }).click();
  const [clearBox, fixAllBox] = await Promise.all([
    page.locator("#clear-inbox").boundingBox(),
    page.locator("#copy-brief").boundingBox(),
  ]);
  assert(clearBox.x + clearBox.width < fixAllBox.x, "Clear Inbox sits left of Send to Agent");
  const [historyBox, noteBox] = await Promise.all([page.locator("#history-fixes").boundingBox(), page.locator(".storage-note").boundingBox()]);
  assert(noteBox.y >= historyBox.y + historyBox.height, "the storage note is the very last thing on the page");
  assert(Math.abs(noteBox.y - (historyBox.y + historyBox.height) - 34) <= 1, "the storage note sits 34px below History Fixes");
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  assert(Math.abs(noteBox.x + noteBox.width / 2 - viewportWidth / 2) <= 1, "the storage note is horizontally centered");
  await page.getByRole("button", { name: `Remove ${name}`, exact: true }).click();
  await page.getByText("No fixes yet", { exact: true }).waitFor();
  assert.equal(await page.locator("#item-count").textContent(), "(0 Fixes)");
  await assert.rejects(stat(join(projectRoot, "Pinpoint", name)), { code: "ENOENT" });
});

test("the Queue follows the theme chosen in the extension and switches supplied wordmarks", async (t) => {
  const page = await newPage(t);
  await page.goto(`${baseUrl}/`);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  const darkLogo = await page.locator("#brand-logo").getAttribute("src");
  for (const theme of ["vice", "light", "dark"]) {
    const response = await fetch(`${baseUrl}/api/theme`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme }) });
    assert.equal(response.status, 200);
    await Promise.all([
      page.waitForResponse((reply) => reply.url() === `${baseUrl}/api/theme` && reply.request().method() === "GET"),
      page.evaluate(() => window.dispatchEvent(new Event("focus"))),
    ]);
    await page.waitForFunction((expected) => document.documentElement.dataset.theme === expected, theme);
    const background = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundImage);
    assert.equal(background, "none", `${theme} has a restrained flat background`);
    assert.equal((await page.locator("#brand-logo").getAttribute("src")) === darkLogo, theme !== "light", `${theme} logo`);
  }
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
});

test("the Queue uses the Terminal wordmark and retains the Minimal logo", async (t) => {
  const page=await newPage(t);
  await page.goto(baseUrl);
  for(const [design,palette] of [["relay",3],["relay",0],["tally",0]]) {
    const response=await fetch(`${baseUrl}/api/appearance`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({design,layout:0,palette})});
    assert.equal(response.status,200);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await page.waitForFunction(expected=>document.documentElement.dataset.design===expected,design);
    assert.equal(await page.locator(".terminal-logo").isVisible(),design==="relay");
    assert.equal(await page.locator("#brand-logo").isVisible(),design!=="relay");
    if(design==="relay") {
      assert.equal(await page.locator(".terminal-logo").textContent(),"PINPOINT");
      const mark=await page.locator(".terminal-logo").evaluate(element=>({
        before:getComputedStyle(element,"::before").content,
        after:getComputedStyle(element,"::after").content,
        color:getComputedStyle(element).color,
        expected:getComputedStyle(document.documentElement).getPropertyValue("--fg").trim(),
      }));
      assert.equal(mark.before,'"> "');
      assert.equal(mark.after,'"_"');
      assert.equal(mark.color,`rgb(${mark.expected.slice(1).match(/../g).map(value=>parseInt(value,16)).join(", ")})`);
      assert.equal(await page.locator(".brand-divider").isVisible(),false);
      assert.equal(await page.locator(".brand-tagline").isVisible(),false);
      for (const width of [320,620,960]) {
        await page.setViewportSize({width,height:900});
        const baselines = await page.evaluate(() => [".terminal-logo","#page-title","#item-count"].map(selector => {
          const marker = document.createElement("span");
          marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
          document.querySelector(selector).append(marker);
          const baseline = marker.getBoundingClientRect().top;
          marker.remove();
          return baseline;
        }));
        assert(Math.max(...baselines)-Math.min(...baselines)<=1,`${width}px: Terminal logo, Queue and count share a baseline (${baselines})`);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${width}px: no Terminal overflow`);
      }
    } else {
      assert.equal(await page.locator(".brand-divider").isVisible(),true);
      assert.equal(await page.locator(".brand-tagline").isVisible(),true);
    }
  }
});

test("the compact Pinpoint popup copies the command, preserves the Queue, and handles clipboard failure", async (t) => {
  for (let index = 0; index < 4; index++) {
    const response = await fetch(`${baseUrl}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        page: { url: "https://example.test/pricing" },
        element: { tag: "button", selector: `#target-${index}` },
        comment: index === 3 ? '<img src=x onerror="alert(1)">\nKeep this as text.' : `Adjust spacing ${index}`,
      }),
    });
    assert.equal(response.status, 201);
  }
  const page = await popupPage(t);
  assert.equal(await page.locator("#queue-preview, .queue-heading, #open-inbox").count(), 0, "recent fixes and View all are removed");
  assert.equal(await page.locator("#queue-label").textContent(), "Queue (4 Fixes)");
  assert.equal(await page.locator("#send-to-agent").textContent(), "Send Queue↗");
  assert.equal(await page.evaluate(() => window.feedbackRequests.some((url) => new URL(url).search === "")), false, "the popup reads only the count, never full feedback");
  assert.equal(await page.locator(".brand-logo").evaluate((image) => image.complete && image.naturalWidth > 0), true);
  assert.equal(await page.locator("body").evaluate((body) => body.getBoundingClientRect().width), 296);
  assert.equal(await page.locator("#main-view #connection-status").count(), 1);
  assert.equal(await page.locator("#connection-status").isVisible(), true, "connection status is integrated into the main popup");
  assert.equal(await page.locator(".brand-logo").evaluate((image) => image.getBoundingClientRect().width), 128);
  assert.match(await page.locator(".select-icon").evaluate((icon) => getComputedStyle(icon).maskImage), /select-icon\.png/);
  assert.equal(await page.locator("#select-element").evaluate((button) => getComputedStyle(button).backgroundColor), await page.locator("#send-to-agent").evaluate((button) => getComputedStyle(button).backgroundColor), "Select Element has a filled, active action style");
  assert.equal(await page.locator("#view-queue .btn-icon").evaluate((icon) => icon.getBoundingClientRect().width), 21, "the Queue icon grows by exactly 1px");
  assert.equal(await page.locator("#open-settings svg").evaluate((icon) => icon.getBoundingClientRect().width), 22, "the gear is larger than its former 17px");
  assert.equal(await page.locator("#open-settings svg path").evaluate((shape) => { const box = shape.getBBox(); return Math.abs(box.width - box.height) < .1; }), true, "the Classic gear is exactly as wide as it is tall");
  assert.match(await page.locator("#shortcut-hint").textContent(), /(?:Option|Alt) \+ Shift \+ P/);
  assert.equal(await page.locator(".brand-tagline").textContent(), "Pin it. Queue it. Fix it.");
  assert.equal(await page.getByText("One batch. Your agent makes the edits.", { exact: true }).count(), 0);
  const select = page.getByRole("button", { name: "Select Element", exact: true });
  const viewQueue = page.getByRole("button", { name: "Queue (4 Fixes)", exact: true });
  const selectBox = await select.boundingBox();
  const queueBox = await viewQueue.boundingBox();
  const sendBox = await page.locator("#send-to-agent").boundingBox();
  assert.deepEqual([selectBox.x, selectBox.width], [queueBox.x, queueBox.width]);
  assert.deepEqual([selectBox.x, selectBox.width], [sendBox.x, sendBox.width]);
  assert(queueBox.y >= selectBox.y + selectBox.height + 8, "Queue follows Select Element vertically");
  assert(sendBox.y >= queueBox.y + queueBox.height + 8, "Send follows Queue vertically");
  assert.equal(await page.locator("body").evaluate((body) => body.scrollWidth <= body.getBoundingClientRect().width), true, "the compact popup must not overflow");
  assert.equal(await page.locator(".primary-actions .button").evaluateAll((buttons) => buttons.every((button) => button.scrollWidth <= button.clientWidth)), true, "both action labels fit without clipping");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  await page.locator("#send-to-agent").click();
  await page.confirmationTarget.getByRole("status").filter({hasText:queueReadyMessage}).waitFor();
  assert.equal(await page.locator("#pinpoint-queue-confirmation").count(), 0, "the confirmation appears on the website, not in the extension");
  assert.equal(await page.evaluate(() => window.popupClosed), true);
  assert.equal(await page.evaluate(() => window.copiedBrief), "/pinpoint");
  assert.equal((await chatCalls()).length, 0, "the extension does not launch a new chat");
  assert.equal((await (await fetch(`${baseUrl}/api/history`)).json()).batches.length, 0, "a batch is created when the agent processes the Queue");
  assert.equal((await (await fetch(`${baseUrl}/api/feedback`)).json()).items.length, 4, "copying does not remove notes");
  await page.evaluate(() => { window.clipboardFailure = true; });
  await page.locator("#send-to-agent").click();
  await page.locator("#message").filter({ hasText: "Clipboard unavailable. Type /pinpoint into your current agent chat." }).waitFor();
  assert.equal(await page.locator("#pinpoint-queue-confirmation").count(), 0, "clipboard failure never shows success");
  await page.evaluate(() => { window.clipboardFailure = false; });
  await page.locator("#select-element").click();
  await page.waitForFunction(() => window.calls.executeScript === 1);
  assert.deepEqual(await page.evaluate(() => [window.calls.request, window.calls.executeScript]), [0, 1], "selection starts without re-requesting Inbox access");
  assert.deepEqual(await page.evaluate(() => window.calls.messages.at(-1)), { tabId:1, message:{type:"START_SELECTION"} });

  assert.deepEqual(await page.evaluate(() => window.openedTabs), []);
  await viewQueue.click();
  await page.waitForFunction(() => window.openedTabs.length === 1);
  assert.deepEqual(await page.evaluate(() => window.openedTabs), [{ url: "http://127.0.0.1:4321/" }], "the counted Queue button opens the verified local page");

  await page.locator("#open-settings").click();
  await page.locator("#settings-view").waitFor({ state: "visible" });
  assert.equal(await page.locator("#main-view").isHidden(), true);
  assert.equal(await page.locator("#settings-view #connection-status").count(), 0, "settings do not duplicate the main status");
  assert.deepEqual(await page.locator("#settings-view").evaluate((view) => [...view.querySelectorAll("legend, h2")].map((heading) => heading.textContent)), ["Shortcut", "Themes", "Color theme", "Theme"], "the shortcut comes first, then design and color choices");
  assert.equal(await page.locator("#settings-view").isVisible(), true);
  await page.getByRole("radio", { name: "Light" }).check();
  await page.getByText("Theme synced with Queue.", { exact: true }).waitFor();
  await page.waitForFunction(() => window.stored.theme === "light");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
  assert.match(await page.locator(".brand-logo").getAttribute("src"), /pinbox-logo-light\.png$/);
  assert.deepEqual(await page.evaluate(() => { const { queueProject, queueSites, ...settings } = window.stored; return settings; }), { appearance:{design:"classic",layout:0,palette:0}, theme: "light" });
  await page.getByRole("radio", { name: "Ember" }).check();
  await page.waitForFunction(() => window.stored.theme === "vice");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "vice");
  assert.deepEqual(await page.evaluate(() => { const { queueProject, queueSites, ...settings } = window.stored; return settings; }), { appearance:{design:"classic",layout:0,palette:0}, theme: "vice" });
  assert.equal(await page.getByRole("radio", { name: "Cyberpunk" }).count(), 0);
  await page.getByRole("radio", { name: "Dark", exact: true }).check();
  await page.waitForFunction(() => window.stored.theme === "dark");
  assert.match(await page.locator(".brand-logo").getAttribute("src"), /pinbox-logo-dark\.png$/);
  assert.equal(await page.locator("#shortcut-status").textContent(), "");
  assert.equal(await page.locator("#reset-shortcut").textContent(), "Click, then press your new keys.");
  assert.equal(await page.locator("#reset-shortcut").isDisabled(), true);
  await page.locator("#more-settings").click();
  await page.waitForFunction(() => window.calls.options === 1);
  await page.evaluate(() => applyTooltipDelay("off"));
  assert.equal(await page.evaluate(() => document.documentElement.dataset.tooltips), "off");
  assert.equal(await page.locator("#select-element").evaluate((button) => getComputedStyle(button, "::after").display), "none");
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
  assert.equal(await page.evaluate(() => window.shortcut), "Alt+Shift+P");
  await page.locator("#record-shortcut").click();
  await page.keyboard.press("KeyQ");
  assert.match(await page.locator("#shortcut-status").textContent(), process.platform === "darwin" ? /Use Option, Control or Command/ : /Use Alt or Ctrl/);
  await page.keyboard.press("Escape");
  await page.locator("#close-settings").click();
  assert.equal(await page.locator("#main-view").isVisible(), true);
  assert.equal(await page.evaluate(() => Math.round(document.body.getBoundingClientRect().height) === Math.round(document.querySelector(".card").getBoundingClientRect().height)), true, "the popup shrinks back to its content after leaving settings");
});

test("the popup never enables handoff for empty, invalid, unavailable, or unpermitted queues", async (t) => {
  const page = await popupPage(t);
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
  assert.equal(await page.locator("#queue-label").textContent(), "Queue (0 Fixes)");
  assert.equal(await page.locator("#queue-status").count(), 0, "there is no redundant Queue message");
  for (const count of [undefined, -1, 1.5, "5"]) {
    await page.route(`${baseUrl}/api/feedback?count=1`, (route) => route.fulfill({ json: { count } }));
    await page.evaluate(() => refreshCount());
    assert.equal(await page.locator("#connection-status").textContent(), "Queue Issue");
    assert.match(await page.locator("#connection-help").textContent(), /invalid fix count/);
    assert.equal(await page.locator("#queue-label").textContent(), "Queue (?)", "unknown is never misreported as an empty queue");
    assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
    await page.unroute(`${baseUrl}/api/feedback?count=1`);
  }
  await page.route(`${baseUrl}/api/feedback?count=1`, (route) => route.fulfill({ status: 503, json: { error: "Unavailable" } }));
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator("#recovery-guidance").textContent(), /Terminal output/);
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
  const withoutAccess = await popupPage(t, false);
  assert.match(await withoutAccess.locator("#recovery-status").textContent(), /access not granted/);
  assert.equal(await withoutAccess.locator("#send-to-agent").isDisabled(), true);
  await withoutAccess.evaluate(() => { window.browser.permissions.request = async () => false; });
  await withoutAccess.locator("#view-queue").click();
  await withoutAccess.locator("#select-element").click();
  assert.equal(await withoutAccess.locator("#message").textContent(), "", "declined permissions keep one recovery status, not another banner");
  assert.match(await withoutAccess.locator("#recovery-status").textContent(), /access not granted/);
  await withoutAccess.locator("#connection-indicator").click();
  await withoutAccess.locator("#recovery-status").filter({ hasText: "access not granted" }).waitFor();
  assert.equal(await withoutAccess.evaluate(() => window.calls.request), 0, "retry does not request permissions");
  await withoutAccess.evaluate(() => { window.browser.permissions.request = async () => { window.calls.request += 1; window.queueAccess = true; return true; }; });
  await withoutAccess.locator("#grant-queue-access").click();
  await withoutAccess.locator("#connection-status").filter({ hasText: "Queue Connected" }).waitFor();
  assert.equal(await withoutAccess.evaluate(() => window.calls.request), 1, "the separate button requests access");
});

test("offline actions show visible recovery and a working retry", async (t) => {
  const page = await popupPage(t);
  await page.evaluate(() => Object.defineProperty(navigator, "platform", { value:"MacIntel", configurable:true }));
  await page.route(`${baseUrl}/api/feedback?health=1&details=1`, (route) => route.abort());
  await page.evaluate(() => refreshCount());
  const status = page.locator("#connection-status");
  assert.equal(await status.textContent(), "Queue Issue");
  assert.equal(await status.isVisible(), true);
  assert.equal(await page.locator("#connection-recovery").isVisible(), true);
  assert.match(await page.locator("#recovery-status").textContent(), /unreachable/);
  assert.match(await page.locator("#recovery-guidance").textContent(), /may be stopped.*only retries.*cannot start/i);
  assert.match(await page.locator("#recovery-guidance").textContent(), /Ask Copilot.*Start Pinpoint/);
  for (const id of ["view-queue", "select-element"]) {
    await page.locator(`#${id}`).click();
    assert.equal(await page.locator("#message").textContent(), "", "an offline click never repeats the status in a second banner");
    assert.equal(await status.textContent(), "Queue Issue");
  }
  assert.deepEqual(await page.evaluate(() => [window.openedTabs.length, window.calls.executeScript]), [0, 0]);
  await page.unroute(`${baseUrl}/api/feedback?health=1&details=1`);
  await page.locator("#connection-indicator").click();
  await status.filter({ hasText: "Queue Connected" }).waitFor();
  assert.match(await page.locator("#recovery-status").textContent(), /Queue connected/);
  assert.equal(await page.locator("#queue-label").textContent(), "Queue (0 Fixes)");
  assert.equal(await page.locator("#message").textContent(), "");
});

test("local project files and allowlisted sites match automatically and unrelated pages stay inactive", async (t) => {
  const page = await popupPage(t);
  const initialProject = await page.evaluate(() => window.stored.queueProject);
  assert.equal(await page.locator("#connection-status").textContent(), "Queue Connected");
  await page.evaluate(async () => { window.activeUrl = "https://new-site.test/first"; await refreshCount(); });
  assert.equal(await page.locator("#connection-status").textContent(), "Not a project page");
  assert.equal(await page.locator("#connection-recovery").isVisible(), false);
  assert.equal(await page.locator("#select-element").isDisabled(), true);
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
  await page.evaluate(async url => { window.stored.queueSites[url] = window.stored.queueProject; window.activeUrl = url; await refreshCount(); }, `${baseUrl}/`);
  assert.equal(await page.locator("#connection-status").textContent(), "Not a project page", "a stored website link cannot make the Queue page eligible");
  assert.equal(await page.locator("#connection-recovery").isVisible(), false);
  await writeFile(join(projectRoot, ".pinpoint-sites.json"), JSON.stringify(["https://new-site.test"]));
  try {
    await page.evaluate(async () => { window.activeUrl = "https://new-site.test/first"; await refreshCount(); });
    assert.equal(await page.locator("#connection-status").textContent(), "Queue Connected");
    assert.equal(await page.locator("#select-element").isDisabled(), false);
  } finally {
    await rm(join(projectRoot, ".pinpoint-sites.json"), { force: true });
  }
  await page.evaluate(async fileUrl => { window.activeUrl = fileUrl; await refreshCount(); }, pathToFileURL(join(projectRoot, "index.html")).href);
  assert.equal(await page.locator("#connection-status").textContent(), "Queue Connected");
  assert.deepEqual(await page.evaluate(() => window.stored.queueProject), initialProject);
});

test("changing to an unrelated file blocks saving even if selection was already open", async (t) => {
  const page = await capturePage(t, { screenshot: false });
  await page.evaluate(() => { window.captureUrl = "file:///unrelated/index.html"; });
  await page.locator("#submit").click();
  const note = await captureControl(page, "textarea");
  await note.fill("Do not send this to another project");
  await (await captureControl(page, ".save")).click();
  await page.waitForFunction(() => window.captureShadow.querySelector(".notice").textContent.includes("Not a project page"));
  assert.equal(await note.inputValue(), "Do not send this to another project");
  assert.equal((await (await fetch(`${baseUrl}/api/feedback?count=1`)).json()).count, 0);
});

test("a Queue service failure is distinguished from a missing permission or wrong service", async (t) => {
  const page = await popupPage(t);
  await page.route("**/api/feedback?health=1&details=1", route => route.fulfill({ status: 503, body: "unavailable" }));
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator("#recovery-status").textContent(), /HTTP 503/);
  assert.equal(await page.locator("#grant-queue-access").isVisible(), false);
});

test("a project-match service failure remains visible", async (t) => {
  const page = await popupPage(t);
  await page.route("**/api/project-match?*", route => route.fulfill({ status: 503, body: "unavailable" }));
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator("#recovery-status").textContent(), /HTTP 503/);
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
});

test("an older Queue without project details offers Copilot recovery", async (t) => {
  const page = await popupPage(t);
  await page.evaluate(() => Object.defineProperty(navigator, "platform", { value:"MacIntel", configurable:true }));
  await page.evaluate(async () => {
    const { queueProject } = window.stored;
    await browser.storage.local.set({ queueProject: { projectId: queueProject.projectId }, queueSites: { "https://example.test": { projectId: queueProject.projectId } } });
    rememberedProject = window.stored.queueProject;
  });
  await page.route("**/api/feedback?health=1&details=1", route => route.abort());
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator("#recovery-guidance").textContent(), /Ask Copilot.*Start Pinpoint.*retry/i);
});

test("an older Queue cannot accept website matches without the project guard", async (t) => {
  const page = await popupPage(t);
  await page.evaluate(() => Object.defineProperty(navigator, "platform", { value:"MacIntel", configurable:true }));
  const projectId = await page.evaluate(() => window.stored.queueProject.projectId);
  await page.route("**/api/feedback?health=1&details=1", route => route.fulfill({ json: {
    app: manifest.name, extensionId: manifest.browser_specific_settings.gecko.id, projectId, version: "0.1.32",
  } }));
  await page.evaluate(() => refreshCount());
  assert.match(await page.locator("#recovery-status").textContent(), /update required/i);
  const guidance = await page.locator("#recovery-guidance").textContent();
  assert.match(guidance, /Ask Copilot.*Start Pinpoint.*saved fixes are safe/);
  assert(guidance.length <= 160, "the update notice stays short and actionable");
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
});

test("the settings page stores every preference and can reset them all", async (t) => {
  await fetch(`${baseUrl}/api/confirmation`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({showQueueReady:false})});
  const page = await popupPage(t, true, "options.html");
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
  await page.getByRole("radio", { name: "Ember" }).check();
  assert.deepEqual(await page.evaluate(() => { const { queueProject, queueSites, ...settings } = window.stored; return settings; }), { appearance:{design:"classic",layout:0,palette:0}, tooltipDelay: "off", autoOpenInbox: true, screenshot: false, theme: "vice" });

  const project = await page.evaluate(() => window.stored.queueProject);
  const sites = await page.evaluate(() => window.stored.queueSites);
  await page.locator("#reset-all").click();
  await page.waitForFunction(() => document.querySelector("#reset-status").textContent.startsWith("All settings"));
  assert.equal(await page.locator("#show-queue-ready").isChecked(),true);
  assert.deepEqual(await (await fetch(`${baseUrl}/api/confirmation`)).json(),{showQueueReady:true});
  assert.deepEqual(await page.evaluate(() => [window.stored, window.calls.reset]), [{ queueProject: project, queueSites: sites }, 1]);
  assert.equal(await page.locator("#tooltip-delay").inputValue(), "500");
  assert.equal(await page.locator("#include-screenshot").isChecked(), true);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
});

test("an older count response cannot enable handoff after a newer request fails", async (t) => {
  const page = await popupPage(t);
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let requests = 0;
  await page.route(`${baseUrl}/api/feedback?count=1`, (route) => {
    if (++requests === 1) release(route);
    else return route.fulfill({ json: { count: -1 } });
  });
  const requested = page.waitForRequest(`${baseUrl}/api/feedback?count=1`);
  const previous = page.evaluate(() => refreshCount());
  await requested;
  const route = await held;
  try {
    await page.evaluate(() => refreshCount());
  } finally {
    await route.fulfill({ json: { count: 5 } });
    await previous;
  }
  assert.equal(await page.locator("#send-to-agent").isDisabled(), true);
  assert.equal(await page.locator("#queue-label").textContent(), "Queue (?)");
  assert.match(await page.locator("#connection-help").textContent(), /invalid fix count/);
});

test("themes are settings-only and the Queue follows them without the popup overwriting saved choices", async (t) => {
  const inbox = await newPage(t);
  await inbox.goto(baseUrl);
  assert.equal(await inbox.getByRole("combobox", { name: "Theme", exact: true }).count(), 0);
  assert.equal(await inbox.locator("#inbox-theme").count(), 0);
  const settings = await popupPage(t, true, "options.html");
  await Promise.all([
    settings.waitForResponse((response) => response.url().endsWith("/api/theme") && response.request().method() === "PUT"),
    settings.getByRole("radio", { name: "Light", exact: true }).check(),
  ]);
  const popup = await popupPage(t);
  assert.equal(await popup.evaluate(() => document.documentElement.dataset.theme), "light");
  assert.equal((await (await fetch(`${baseUrl}/api/theme`)).json()).theme, "light");
  await popup.locator("#open-settings").click();
  await Promise.all([
    popup.waitForResponse((response) => response.url().endsWith("/api/theme") && response.request().method() === "PUT"),
    popup.getByRole("radio", { name: "Ember" }).check(),
  ]);
  await inbox.evaluate(() => window.dispatchEvent(new Event("focus")));
  await inbox.waitForFunction(() => document.documentElement.dataset.theme === "vice");
  await inbox.route("**/api/theme", (route) => route.fulfill({ status: 500, json: { error: "Cannot load theme" } }));
  await inbox.evaluate(() => window.dispatchEvent(new Event("focus")));
  await inbox.getByText("Could not synchronize the theme. Your current theme is unchanged.", { exact: true }).waitFor();
  assert.equal(await inbox.evaluate(() => document.documentElement.dataset.theme), "vice", "failed synchronization preserves the current theme");
});

test("the pre-v1 Pinpoint service cannot receive fixes or themes or masquerade as this Queue", async (t) => {
  const legacyHealth = { ...(await (await fetch(`${baseUrl}/api/feedback?health=1&details=1`)).json()), extensionId: "pinpoint-ui-feedback@local" };
  const popup = await popupPage(t);
  const writes = [];
  await popup.route("**/api/**", (route) => {
    if (route.request().method() !== "GET") writes.push(route.request().url());
    if (route.request().url().includes("health=1")) return route.fulfill({ json: legacyHealth });
    return route.continue();
  });
  await popup.evaluate(() => refreshCount());
  assert.equal(await popup.locator("#send-to-agent").isDisabled(), true);
  assert.match(await popup.locator("#connection-help").textContent(), /Another service/);
  await popup.locator("#view-queue").click();
  assert.equal(await popup.locator("#message").textContent(), "");
  assert.deepEqual(await popup.evaluate(() => window.openedTabs), [], "View Queue also refuses an unrelated local service");
  await popup.locator("#open-settings").click();
  await popup.getByRole("radio", { name: "Light" }).check();
  await popup.locator("[data-theme-status]").filter({ hasText: "Another service" }).waitFor();
  assert.deepEqual(writes, [], "a theme change never writes to the old Inbox");

  const capture = await capturePage(t, { screenshot: false });
  await capture.route("**/api/feedback?health=1&details=1", (route) => route.fulfill({ json: legacyHealth }));
  await capture.locator("#submit").click();
  const note = await captureControl(capture, "textarea");
  await note.fill("Keep my fix in the panel");
  await (await captureControl(capture, ".save")).click();
  await capture.waitForFunction(() => window.captureShadow.querySelector(".notice").textContent.includes("Another service"));
  assert.equal(await note.inputValue(), "Keep my fix in the panel");
  assert.equal(await (await captureControl(capture, ".save")).isEnabled(), true);
  assert.equal((await (await fetch(`${baseUrl}/api/feedback?count=1`)).json()).count, 0);
});

test("the counted Queue button handles one fix and long counts without clipping its label", async (t) => {
  const page = await popupPage(t);
  let count = 1;
  await page.route(`${baseUrl}/api/feedback?count=1`, (route) => route.fulfill({ json: { count } }));
  for (count of [1, 12345, Number.MAX_SAFE_INTEGER]) {
    await page.evaluate(() => refreshCount());
    assert.equal(await page.locator("#queue-label").textContent(), `Queue (${count} ${count === 1 ? "Fix" : "Fixes"})`);
    assert.equal(await page.locator("#view-queue").evaluate((button) => button.scrollWidth <= button.clientWidth), true);
    assert.equal(await page.locator("#send-to-agent").textContent(), "Send Queue↗", "handoff wording does not change with the count");
  }
});

test("Clear History needs two separate confirmations and removes every batch without touching the Queue", async (t) => {
  const saved = await fetch(`${baseUrl}/api/feedback`, { method: "POST", body: JSON.stringify({ page: { url: "https://example.test/a" }, element: { selector: "#hero" }, comment: "Keep this fix in the Queue" }) });
  assert.equal(saved.status, 201);
  assert.equal((await fetch(`${baseUrl}/api/history`, { method: "POST", body: JSON.stringify({ action: "submit" }) })).status, 200);
  const batches = async () => (await (await fetch(`${baseUrl}/api/history`)).json()).batches.length;
  const page = await newPage(t);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(baseUrl);
  await page.locator(".history-batch").waitFor();
  const clear = page.locator("#clear-history");
  assert.equal(await clear.isVisible(), true);
  const dialog = page.locator("#clear-history-dialog");
  const open = async () => { await clear.click(); await dialog.getByRole("heading", { name: "Delete all History?" }).waitFor(); };
  // One click on "Keep History" changes nothing.
  await open();
  await dialog.getByRole("button", { name: "Keep History" }).click();
  await dialog.waitFor({ state: "detached" });
  assert.equal(await batches(), 1);
  // The second step needs the word DELETE, so a stray double click cannot erase anything.
  await open();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByRole("heading", { name: "Are you absolutely sure?" }).waitFor();
  const final = dialog.getByRole("button", { name: "Delete All History" });
  assert.equal(await final.isDisabled(), true);
  await dialog.getByLabel("Type DELETE to confirm").fill("delet");
  assert.equal(await final.isDisabled(), true);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.equal(await batches(), 1);
  await open();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  assert.equal(await final.isDisabled(), false);
  await final.click();
  await page.locator("#history-status").filter({ hasText: "History cleared: 1 batch deleted." }).waitFor();
  assert.equal(await batches(), 0);
  assert.equal(await clear.isHidden(), true, "nothing left to clear");
  assert.equal((await (await fetch(`${baseUrl}/api/feedback`)).json()).items.length, 1, "the Queue is untouched");
  await page.locator("#history-status").filter({ hasText: "History cleared" }).waitFor({ state: "hidden", timeout: 5000 });
});

test("Queue headers align around the separator, share the popup's handoff style, and show a red removal hover", async (t) => {
  const saved = await fetch(`${baseUrl}/api/feedback`, {
    method: "POST",
    body: JSON.stringify({ page: { url: "https://example.test/a" }, element: { selector: "#hero" }, comment: "Tighten this spacing" }),
  });
  assert.equal(saved.status, 201);
  await fetch(`${baseUrl}/api/appearance`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(curatedDefault)});
  const page = await newPage(t);
  await page.goto(baseUrl);
  await page.locator(".feedback-item").waitFor();
  assert.equal(await page.getByRole("heading", { name: "Queue", exact: true }).count(), 1);
  assert.equal(await page.locator(".masthead").evaluate((header) => getComputedStyle(header, "::after").content), "none", "there is no horizontal rule below the logo");
  for (const width of [320, 620, 960]) {
    await page.setViewportSize({ width, height: 900 });
    const [logo, divider, title, tagline] = await Promise.all([
      page.locator(".brand-logo").boundingBox(), page.locator(".brand-divider").boundingBox(),
      page.locator("#page-title").boundingBox(), page.locator(".brand-tagline").boundingBox(),
    ]);
    assert(Math.abs((divider.x - logo.x - logo.width) - (title.x - divider.x - divider.width)) <= 1, `${width}px has equal visible gaps around the separator`);
    assert(tagline.y - logo.y - logo.height >= 4 && tagline.y - logo.y - logo.height <= 8, "the tagline sits directly below the wordmark");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `${width}px has no horizontal overflow`);
  }
  const popup = await popupPage(t,true,"popup.html",{appearance:curatedDefault});
  const handoffStyle = (button) => button.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.color, style.backgroundColor, style.fontFamily, style.fontSize, style.fontWeight, style.borderRadius, style.minHeight];
  });
  assert.deepEqual(await handoffStyle(page.locator("#copy-brief")), await handoffStyle(popup.locator("#send-to-agent")));
  assert.equal(await page.locator("#copy-brief .send-icon path").getAttribute("d"),await popup.locator("#send-to-agent .icon path").getAttribute("d"));
  const remove = page.locator(".remove-item");
  const before = await remove.evaluate((button) => getComputedStyle(button).color);
  await remove.hover();
  await page.waitForTimeout(250);
  const after = await remove.evaluate((button) => getComputedStyle(button).color);
  assert.notEqual(after, before);
  const [red, green, blue] = after.match(/\d+/g).map(Number);
  assert(red > green * 1.5 && green > red * .35 && blue < red * .75, "removal uses a legible rose-red rather than the pink action color");
});

test("Tally hides the connected status, shows the copy action, and the status returns when offline", async (t) => {
  const page = await popupPage(t, true, "popup.html", { appearance: { design: "tally", layout: 0, palette: 0 } });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/feedback?count=1", (route) => route.fulfill({ json: { count: 5 } }));
  for (const design of ["tally", "relay"]) {
    await page.evaluate(async (value) => { await saveAppearance(value); await refreshCount(); }, { design, layout: 0, palette: 0 });
    const connected = await page.locator("#connection-indicator").evaluate((element) => ({ tag: element.tagName, visible: element.getClientRects().length > 0 }));
    assert.equal(connected.tag, "SPAN", `${design}: a connected status is not a button`);
    assert.equal(connected.visible, design === "relay", `${design}: status visibility`);
    const before = await page.evaluate(() => window.feedbackRequests.length);
    await page.locator("#connection-indicator").evaluate((element) => element.click());
    assert.equal(await page.evaluate(() => window.feedbackRequests.length), before, `${design}: clicking Queue Connected does nothing`);
    if (design === "tally") {
      assert.equal(await page.locator('[data-action="send"]').textContent().then((text) => text.trim()), "Send Queue");
      assert.equal(await page.locator('[data-action="send"]').getAttribute("aria-label"), "Send Queue");
    }
  }
  await page.route("**/api/feedback?health=1&details=1", (route) => route.abort());
  for (const design of ["tally"]) {
    await page.evaluate(async (value) => { await saveAppearance(value); await refreshCount(); }, { design, layout: 0, palette: 0 });
    assert.equal(await page.locator("#connection-status").isVisible(), true, `${design}: the offline status is visible`);
    assert.equal(await page.locator("#connection-indicator").evaluate((element) => element.tagName), "BUTTON", `${design}: offline status retries`);
    assert.equal(await page.locator(".reference-popup").evaluate((root) => root.scrollHeight <= root.clientHeight + 1), true, `${design}: nothing is clipped offline`);
  }
});

test("the page label shows the website title on one truncated line in the Terminal theme", async (t) => {
  const page = await popupPage(t, true, "popup.html", { appearance: curatedDefault });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/feedback?count=1", (route) => route.fulfill({ json: { count: 5 } }));
  await page.evaluate(() => { designContext.pageTitle = "Morrow — a little more room for good work, every single day of the week"; });
  await page.evaluate(async () => { await saveAppearance({ design: "relay", layout: 0, palette: 0 }); await refreshCount(); });
  const host = page.locator(".reference-host");
  assert.match(await host.textContent(), /^Morrow — a little more room/);
  const style = await host.evaluate((element) => ({ overflow: getComputedStyle(element).textOverflow, space: getComputedStyle(element).whiteSpace, clipped: element.scrollWidth > element.clientWidth, height: element.getBoundingClientRect().height }));
  assert.deepEqual([style.overflow, style.space, style.clipped], ["ellipsis", "nowrap", true]);
  assert(style.height < 24, "a single line");
  const label = await page.evaluate(() => { const read = (selector) => { const style = getComputedStyle(document.querySelector(selector)); return [style.fontSize, style.fontWeight]; }; return { count: read(".reference-count > span"), status: read(".reference-context .live"), page: read(".reference-context .project"), shortcut: read(".reference-shortcut") }; });
  assert.deepEqual([label.count, label.status, label.page, label.shortcut], [label.status, label.status, label.status, label.status], "the label, status, page and shortcut share one size and weight");
  assert.equal(await page.locator(".reference-shortcut .shortcut-icon").count(), 0, "the shortcut has no icon");
  const rhythm = await page.evaluate(() => ({ gap: getComputedStyle(document.querySelector(".reference-shortcut")).paddingTop, labelTop: getComputedStyle(document.querySelector(".reference-count > span")).top, size: getComputedStyle(document.querySelector(".reference-count strong")).fontSize, below: document.querySelector(".reference-shortcut").getBoundingClientRect().top >= document.querySelector(".reference-actions").getBoundingClientRect().bottom }));
  assert.deepEqual([rhythm.gap, rhythm.labelTop, rhythm.size, rhythm.below], ["12px", "2px", "67px", true], "the shortcut is centered below the buttons");
  assert.equal(await page.locator(".reference-popup").evaluate((root) => { const copy = root.cloneNode(true); copy.querySelectorAll(".design-sr").forEach((node) => node.remove()); return copy.textContent.includes("Shortcut"); }), false, "the word Shortcut is not shown");
});

test("the shortcut section comes first in both settings screens and Minimal is labelled plainly", async (t) => {
  const options = await popupPage(t, true, "options.html");
  const order = await options.locator("main section").evaluateAll((sections) => sections.map((section) => section.querySelector("h2, legend")?.textContent).filter(Boolean));
  assert.equal(order[0], "Element selection shortcut");
  assert.equal(await options.locator("#design-choice option").first().textContent(), "Minimal");
  const popup = await popupPage(t, true, "popup.html", { appearance: curatedDefault });
  assert.equal(await popup.locator('[data-action="settings"]').first().evaluate((gear) => Math.round(gear.getBoundingClientRect().width)), 26, "the gear is another 20% smaller");
  await popup.locator("#open-settings").click();
  assert.equal(await popup.locator("#settings-view h2, #settings-view legend").first().textContent(), "Shortcut");
  const heading = (selector) => popup.locator(selector).evaluate((element) => { const style = getComputedStyle(element); return [style.fontSize, style.fontWeight]; });
  assert.deepEqual(await heading("#shortcut-title"), await heading(".appearance-setting > legend"), "Shortcut and Themes share one text size and weight");
  const palettes = await popup.locator('input[name="design-palette"]').evaluateAll((inputs) => inputs.map((input) => input.value));
  assert.deepEqual(palettes, ["0", "1"], "Minimal offers Ink / Hot Pink and Paper / Pink only");
});
