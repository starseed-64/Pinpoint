import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../extension/content.js", import.meta.url), "utf8");

class Element {
  constructor() {
    this.style = {};
    this.dataset = {};
    this.children = [];
    this.hidden = true;
    this.listeners = new Map();
    this.measurements = 0;
  }
  addEventListener(name, callback) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name).add(callback);
  }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  dispatch(name, event = {}) { for (const callback of this.listeners.get(name) ?? []) callback(event); }
  attachShadow() {
    const nodes = new Map();
    this.shadow = {
      querySelector(selector) {
        if (!nodes.has(selector)) nodes.set(selector, new Element());
        return nodes.get(selector);
      },
      contains(target) { return [...nodes.values()].includes(target); },
    };
    return this.shadow;
  }
  contains(target) { return this === target; }
  append(...children) { this.lastChild = children.at(-1); this.children.push(...children); }
  setAttribute() {}
  remove() { this.removed = true; }
  getBoundingClientRect() { this.measurements++; return { left: 1, top: 2, width: 30, height: 40 }; }
}

function capture(sendMessage = async () => {}) {
  const document = new Element();
  document.documentElement = new Element();
  document.createElement = () => new Element();
  document.hasFocus = () => true;
  const window = new Element();
  const frames = new Map();
  let frameId = 0;
  window.requestAnimationFrame = (callback) => { frames.set(++frameId, callback); return frameId; };
  window.cancelAnimationFrame = (id) => frames.delete(id);
  window.setTimeout = () => 1;
  window.clearTimeout = () => {};
  const listeners = new Set();
  const context = vm.createContext({
    window, document, HTMLElement: Element,
    ResizeObserver: class { observe() {} disconnect() {} },
    browser: {
      runtime: {
        getURL: (name) => `moz-extension://pinpoint/${name}`,
        sendMessage,
        onMessage: { addListener: (fn) => listeners.add(fn), removeListener: (fn) => listeners.delete(fn) },
      },
      storage: { local: { get: async (defaults) => defaults } },
    },
  });
  return { document, window, frames, listeners, start: () => vm.runInContext(source, context) };
}

test("Add Pin waits for its selection cursor and reports an injection failure", async () => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const app = capture(() => pending);
  app.start();
  const listener = [...app.listeners][0];
  const started = listener({ type: "START_SELECTION" });
  let settled = false;
  started.then(() => { settled = true; });
  await Promise.resolve();
  assert.equal(settled, false);
  release();
  assert.equal((await started).started, true);

  const failed = capture(async () => { throw new Error("Cursor blocked"); });
  failed.start();
  const result = await [...failed.listeners][0]({ type: "START_SELECTION" });
  assert.equal(result.started, false);
  assert.equal(result.error, "Cursor blocked");
  assert.equal(failed.document.listeners.get("pointerdown").size, 0);
});

test("Add Pin installs the cursor only after the pointer returns to the focused page", async () => {
  const messages = [];
  const app = capture(async message => { messages.push(message); });
  let focused = false;
  app.document.hasFocus = () => focused;
  app.start();
  app.document.dispatch("mousemove", { target: new Element() });
  assert.equal(messages.length, 0);
  focused = true;
  app.document.dispatch("mousemove", { target: new Element() });
  app.document.dispatch("mousemove", { target: new Element() });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].active, true);
  app.document.documentElement.children.findLast(child => child.id === "__pinpoint-capture-host").shadow.querySelector(".cancel").dispatch("click");
  app.document.dispatch("mousemove", { target: new Element() });
  assert.deepEqual(messages.map(message => message.active), [true, false]);
});

test("the shortcut installs the cursor immediately when the page already has focus", () => {
  const messages = [];
  const app = capture(async message => { messages.push(message); });
  app.start();
  app.document.dispatch("mousemove", { target: new Element() });
  assert.equal(messages.length, 1);
});

test("cancelling Add Pin before returning to the page never installs a cursor", () => {
  const messages = [];
  const app = capture(async message => { messages.push(message); });
  app.document.hasFocus = () => false;
  app.start();
  app.document.documentElement.children.at(-1).shadow.querySelector(".cancel").dispatch("click");
  app.document.hasFocus = () => true;
  app.document.dispatch("mousemove", { target: new Element() });
  assert.equal(messages.length, 0);
});

test("a deferred cursor failure stops selection and restores the cursor", async () => {
  const messages = [];
  const app = capture(async message => {
    messages.push(message);
    if (message.active) throw new Error("Cursor blocked");
  });
  app.document.hasFocus = () => false;
  app.start();
  app.document.hasFocus = () => true;
  app.document.dispatch("mousemove", { target: new Element() });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.listeners.size, 0);
  assert.deepEqual(messages.map(message => message.active), [true, false]);
});

test("a late cursor failure does not dismiss an already selected fix", async () => {
  let rejectCursor;
  const app = capture(message => message.active
    ? new Promise((_, reject) => { rejectCursor = reject; })
    : Promise.resolve());
  let focused = false;
  app.document.hasFocus = () => focused;
  app.start();
  focused = true;
  app.document.dispatch("mousemove", { target: new Element() });
  const target = new Element();
  app.document.dispatch("pointerdown", {
    button: 0, composedPath: () => [target],
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  rejectCursor(new Error("Cursor blocked"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.listeners.size, 1);
  assert.equal(app.document.documentElement.children.at(-1).removed, undefined);
});

test("cancel and restart do not retain a detached capture listener or document handlers", () => {
  const app = capture();
  for (let i = 0; i < 3; i++) {
    app.start();
    for (const listener of app.listeners) listener({ type: "START_SELECTION" });
    assert.equal(app.listeners.size, 1);
    assert.equal(app.document.listeners.get("pointerdown").size, 1);
    app.document.documentElement.children.findLast(child => child.id === "__pinpoint-capture-host").shadow.querySelector(".cancel").dispatch("click");
    assert.equal(app.listeners.size, 0);
    for (const listeners of app.document.listeners.values()) assert.equal(listeners.size, 0);
    assert.equal(app.window.listeners.get("resize").size, 0);
  }
});

test("hovering measures at most once per frame and ignores unchanged targets", () => {
  const app = capture();
  app.start();
  const first = new Element();
  const second = new Element();
  app.document.dispatch("mousemove", { target: first });
  app.document.dispatch("mousemove", { target: second });
  assert.equal(app.frames.size, 1);
  for (const callback of app.frames.values()) callback();
  app.frames.clear();
  assert.equal(first.measurements, 0);
  assert.equal(second.measurements, 1);
  app.document.dispatch("mousemove", { target: second });
  assert.equal(app.frames.size, 0);
  app.document.dispatch("scroll");
  assert.equal(app.frames.size, 1);
  app.document.documentElement.children.findLast(child => child.id === "__pinpoint-capture-host").shadow.querySelector(".cancel").dispatch("click");
  assert.equal(app.frames.size, 0);
});

test("the Pinpoint upgrade migrates the former default shortcut without replacing custom shortcuts", async (t) => {
  const background = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  const cases = [
    { reason: "update", previousVersion: "0.1.3", shortcut: "Alt+Shift+T", migrate: true },
    { reason: "update", previousVersion: "0.1.1", shortcut: "Alt+Shift+Q", migrate: false },
    { reason: "update", previousVersion: "0.1.4", shortcut: "Alt+Shift+T", migrate: false },
    { reason: "install", shortcut: "Alt+Shift+P", migrate: false },
  ];
  for (const scenario of cases) {
    await t.test(`${scenario.reason} ${scenario.previousVersion ?? ""} ${scenario.shortcut}`, async () => {
      let installed;
      const updates = [];
      const browser = {
        runtime: {
          getURL: (name) => `moz-extension://pinpoint/${name}`,
          onMessage: { addListener() {} },
          onInstalled: { addListener: (callback) => { installed = callback; } },
        },
        commands: {
          onCommand: { addListener() {} },
          getAll: async () => [{ name: "start-element-selection", shortcut: scenario.shortcut }],
          update: async (details) => updates.push({ ...details }),
        },
      };
      vm.runInNewContext(background, { browser, console });
      await installed(scenario);
      assert.deepEqual(updates, scenario.migrate ? [{ name: "start-element-selection", shortcut: "Alt+Shift+P" }] : []);
    });
  }
});

test("cursor injection uses user origin and removes it after a pending insertion", async () => {
  const background = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  let onMessage, release;
  const pending = new Promise(resolve => { release = resolve; });
  const calls = [];
  let appearance = { design:"tally", palette:0 };
  const browser = {
    storage: { local:{ get: async () => ({ appearance }) } },
    runtime: {
      getURL: name => `moz-extension://pinpoint/${name}`,
      onMessage: { addListener: fn => { onMessage = fn; } },
      onInstalled: { addListener() {} },
    },
    commands: { onCommand: { addListener() {} } },
    scripting: {
      insertCSS: async options => { calls.push(["insert", options]); await pending; },
      removeCSS: async options => { calls.push(["remove", options]); },
    },
  };
  vm.runInNewContext(background, { browser, console });
  const insert = onMessage({ type: "SELECTION_CURSOR", active: true }, { tab: { id: 8 } });
  const remove = onMessage({ type: "SELECTION_CURSOR", active: false }, { tab: { id: 8 } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].origin, "USER");
  assert.equal(calls[0][1].target.tabId, 8);
  assert.match(calls[0][1].css, /pinpoint-pointer\.png.*8 8.*!important/);
  release();
  await Promise.all([insert, remove]);
  assert.equal(calls[1][0], "remove");
  assert.equal(calls[1][1].css, calls[0][1].css);
  for (const [palette,filename] of [[3,"pinpoint-pointer-terminal.png"],[0,"pinpoint-pointer-terminal-light.png"]]) {
    appearance = { design:"relay", palette };
    await onMessage({ type:"SELECTION_CURSOR",active:true },{ tab:{ id:8 } });
    const installed = calls.at(-1)[1].css;
    assert(installed.includes(filename));
    appearance = { design:"tally", palette:0 };
    await onMessage({ type:"SELECTION_CURSOR",active:false },{ tab:{ id:8 } });
    assert(calls.slice(-3).some(([action,options])=>action==="remove"&&options.css===installed),"removal includes the exact installed theme cursor");
  }
  vm.runInNewContext(background, { browser, console });
  await onMessage({ type:"SELECTION_CURSOR",active:false },{ tab:{ id:8 } });
  assert.equal(calls.at(-1)[0],"remove","cursor cleanup still runs after the background restarts");
  await assert.rejects(onMessage({ type: "SELECTION_CURSOR", active: true }, {}), /without a tab/);
  await assert.rejects(onMessage({ type:"SET_QUEUE_READY",show:false },{}),/valid page/);
});
