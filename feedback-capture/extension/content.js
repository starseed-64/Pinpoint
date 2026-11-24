(() => {
  if (window.__touchupCapture) return;
  window.__touchupCapture = true;

  const host = document.createElement("div");
  host.id = "__touchup-capture-host";
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host { color-scheme: dark; }
      * { box-sizing:border-box; }
      .outline { position:fixed; display:none; border:2px solid #c4f76c; box-shadow:0 0 0 1px #111510; background:rgba(196,247,108,.08); border-radius:0; pointer-events:none; }
      .outline::after { content:""; position:absolute; top:-4px; right:-4px; width:7px; height:7px; background:#c4f76c; border:1px solid #111510; }
      .panel { --fg:#eff2e7; --muted:#a7afa0; --panel-bg:#1c211a; --panel-border:#394332; --field-bg:#111510; --field-border:#4a5940; --btn-bg:#252d21; --btn-hover:#313d2a; --accent:#c4f76c; --accent-hover:#d3ff8c; --accent-text:#111510; position:fixed; top:16px; right:16px; width:min(380px,calc(100vw - 32px)); padding:20px; overflow:hidden; isolation:isolate; color:var(--fg); background:var(--panel-bg); border:1px solid var(--panel-border); border-radius:10px; box-shadow:0 8px 24px rgba(0,0,0,.16); pointer-events:auto; font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
      .panel[data-theme="light"] { --fg:#192016; --muted:#526047; --panel-bg:#fff; --panel-border:#c4ceba; --field-bg:#f1f3eb; --field-border:#879777; --btn-bg:#e7ecdf; --btn-hover:#dce5d1; --accent:#365513; --accent-hover:#29420e; --accent-text:#f5faed; color-scheme:light; }
      .panel[data-theme="glass"] { --panel-bg:#222e20; --panel-border:#465840; --btn-bg:#2e3c2a; --btn-hover:#3a4b34; }
      .panel[data-theme="vice"] { --panel-bg:#2a221c; --panel-border:#594637; --btn-bg:#382d23; --btn-hover:#493a2b; --accent:#f5ca88; --accent-hover:#ffdda6; }
      .panel[hidden] { display:none; }
      .brand { display:flex; align-items:center; justify-content:space-between; color:var(--fg); font-size:12px; font-weight:600; }
      .brand-name { display:flex; align-items:center; gap:7px; font-size:15px; letter-spacing:-.4px; }
      .brand-mark { width:20px; height:20px; color:var(--accent); }
      .mode { color:var(--muted); font:10px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; }
      h2 { margin:16px 0 6px; font:600 21px/1.2 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; letter-spacing:-.02em; }
      .target { overflow:hidden; margin:0 0 14px; color:var(--muted); font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; text-overflow:ellipsis; white-space:nowrap; }
      label, .label { display:block; margin-bottom:7px; color:var(--fg); font-size:13px; font-weight:600; }
      textarea { display:block; width:100%; min-height:104px; resize:vertical; padding:10px 12px; color:var(--fg); background:var(--field-bg); border:1px solid var(--field-border); border-radius:6px; outline:none; text-shadow:none; font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
      select { display:block; width:100%; min-height:42px; margin-bottom:12px; padding:0 12px; color:var(--fg); background:var(--field-bg); border:1px solid var(--field-border); border-radius:6px; text-shadow:none; font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; cursor:pointer; }
      select option { color:#1b1b25; background:#fff; }
      select:focus-visible { border-color:var(--fg); outline:2px solid var(--fg); outline-offset:2px; }
      textarea::placeholder { color:var(--fg); opacity:.7; }
      textarea:focus-visible { border-color:var(--fg); outline:2px solid var(--fg); outline-offset:2px; }
      .actions { display:flex; justify-content:flex-end; gap:8px; margin-top:14px; }
      button { min-height:42px; padding:0 16px; color:var(--fg); background:var(--btn-bg); border:1px solid var(--panel-border); border-radius:6px; font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; cursor:pointer; transition:background-color 150ms ease; }
      button:hover { background:var(--btn-hover); }
      button:focus-visible { outline:2px solid var(--fg); outline-offset:3px; }
      .save { color:var(--accent-text); background:var(--accent); }
      .save:hover { background:var(--accent-hover); }
      .save:disabled { opacity:.7; cursor:wait; transform:none; }
      .notice { min-height:16px; margin:9px 0 0; color:var(--fg); font-size:12px; }
      @media (prefers-reduced-motion: reduce) {
        button { transition:none; }
        button:hover { transform:none; }
      }
    </style>
    <div class="outline"></div>
    <section class="panel" hidden>
      <div class="brand"><span class="brand-name"><svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 13V5h8M19 27h8v-8M5 19v8h8" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M19 5h8v8h-8z" fill="currentColor"/></svg>TouchUp</span><span class="mode">ELEMENT SELECTED</span></div>
      <h2>Good catch.</h2>
      <p class="target"></p>
      <label for="feedback-category">Category (optional)</label>
      <select id="feedback-category"><option value="">No category</option></select>
      <label for="feedback-note">Describe what to fix</label>
      <textarea id="feedback-note" maxlength="5000" placeholder="What happened, and what should change?"></textarea>
      <div class="actions"><button class="cancel" type="button">Cancel</button><button class="save" type="button">Save to Inbox</button></div>
      <p class="notice" role="status"></p>
    </section>`;
  document.documentElement.append(host);
  try {
    browser.storage.local.get({ theme: "dark" }).then(({ theme }) => {
      if (theme === "glass" || theme === "dark" || theme === "light" || theme === "vice") shadow.querySelector(".panel").dataset.theme = theme;
    }).catch(() => {});
  } catch {}

  const outline = shadow.querySelector(".outline");
  const panel = shadow.querySelector(".panel");
  const targetLabel = shadow.querySelector(".target");
  const note = shadow.querySelector("textarea");
  const categorySelect = shadow.querySelector("#feedback-category");
  const categories = [
    { value: "layout", name: "Layout", summary: "Overlap, clipping, spacing, alignment" },
    { value: "text", name: "Text", summary: "Typos, truncation, contrast, overflow" },
    { value: "media", name: "Media", summary: "Blurry, missing or wrongly sized images" },
    { value: "interaction", name: "Interaction", summary: "Clicks, focus, keyboard, hover, popups" },
    { value: "performance", name: "Performance", summary: "Slowness or memory growth" },
  ];
  for (const category of categories) {
    const option = document.createElement("option");
    option.value = category.value;
    option.textContent = `${category.name} – ${category.summary}`;
    categorySelect.append(option);
  }
  const settings = { screenshot: true };
  try {
    browser.storage.local.get(settings).then((stored) => Object.assign(settings, stored)).catch(() => {});
  } catch {}
  let screenshotData = "";
  const notice = shadow.querySelector(".notice");
  const saveButton = shadow.querySelector(".save");
  let selectedElement = null;
  let selectionGuardTimer = 0;
  let savedTimer = 0;
  let outlineFrame = 0;
  let hoveredElement = null;
  let disposed = false;
  const guardedEvents = ["mousedown", "pointerup", "mouseup", "click", "auxclick", "dblclick", "contextmenu"];

  for (const eventName of ["click", "keydown", "keypress", "keyup", "pointerdown", "pointerup", "mousedown", "mouseup"]) {
    panel.addEventListener(eventName, (event) => event.stopPropagation());
  }

  function isOverlay(target) {
    return target === host || host.contains(target) || shadow.contains(target);
  }

  function showOutline(element) {
    const rect = element.getBoundingClientRect();
    outline.style.display = "block";
    outline.style.left = `${rect.left}px`;
    outline.style.top = `${rect.top}px`;
    outline.style.width = `${rect.width}px`;
    outline.style.height = `${rect.height}px`;
  }

  function stopSelecting() {
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("pointerdown", onPagePointerDown, true);
    document.removeEventListener("mousedown", onPagePointerDown, true);
    document.removeEventListener("keydown", onEscape, true);
    document.removeEventListener("scroll", refreshOutline, true);
    window.removeEventListener("resize", refreshOutline);
    if (outlineFrame) window.cancelAnimationFrame(outlineFrame);
    outlineFrame = 0;
    hoveredElement = null;
    stopSelectionGuard();
    outline.style.display = "none";
  }

  function onMouseMove(event) {
    const element = event.target;
    if (!(element instanceof HTMLElement) || isOverlay(element) || element === hoveredElement) return;
    hoveredElement = element;
    refreshOutline();
  }

  function refreshOutline() {
    if (outlineFrame || !hoveredElement) return;
    outlineFrame = window.requestAnimationFrame(() => {
      outlineFrame = 0;
      if (hoveredElement) showOutline(hoveredElement);
    });
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    stopSelecting();
    if (savedTimer) window.clearTimeout(savedTimer);
    browser.runtime.onMessage.removeListener(onMessage);
    host.remove();
    window.__touchupCapture = false;
  }

  function stopSelectionGuard() {
    if (selectionGuardTimer) window.clearTimeout(selectionGuardTimer);
    selectionGuardTimer = 0;
    for (const eventName of guardedEvents) document.removeEventListener(eventName, guardSelectedGesture, true);
  }

  function guardSelectedGesture(event) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (["click", "auxclick", "dblclick", "contextmenu"].includes(event.type)) stopSelectionGuard();
  }

  function guardCurrentGesture() {
    stopSelectionGuard();
    for (const eventName of guardedEvents) document.addEventListener(eventName, guardSelectedGesture, true);
    selectionGuardTimer = window.setTimeout(stopSelectionGuard, 800);
  }

  function onPagePointerDown(event) {
    if (event.button !== 0) return;
    const element = event.composedPath().find((target) => target instanceof HTMLElement && !isOverlay(target));
    if (!(element instanceof HTMLElement)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    selectedElement = element;
    stopSelecting();
    guardCurrentGesture();
    document.addEventListener("keydown", onEscape, true);
    if (settings.screenshot === true) captureSelection(element).finally(() => openPanel(element));
    else openPanel(element);
  }

  function openPanel(element) {
    if (disposed) return;
    if (targetLabel) targetLabel.textContent = `${element.tagName.toLowerCase()} ${buildSelector(element)}`;
    panel.hidden = false;
    note.focus();
  }

  // Captures the visible tab before the panel opens, then crops around the element and outlines it.
  // Every picture uses the same pixels-per-page-pixel and outline width, so outlines look identical.
  async function captureSelection(element) {
    screenshotData = "";
    try {
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
      const dataUrl = await browser.runtime.sendMessage({ type: "CAPTURE_TAB" });
      const image = new Image();
      await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = dataUrl; });
      const sourceScale = image.naturalWidth / window.innerWidth;
      const region = captureRegion(rect);
      if (region.width < 1 || region.height < 1) return;
      const scale = Math.min(2, 1600 / Math.max(region.width, region.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(region.width * scale));
      canvas.height = Math.max(1, Math.round(region.height * scale));
      const context = canvas.getContext("2d");
      context.drawImage(image, region.left * sourceScale, region.top * sourceScale, region.width * sourceScale, region.height * sourceScale, 0, 0, canvas.width, canvas.height);
      const line = 6;
      context.strokeStyle = "#c4f76c";
      context.lineWidth = line;
      context.strokeRect(
        (rect.left - region.left) * scale + line / 2,
        (rect.top - region.top) * scale + line / 2,
        Math.max(1, rect.width * scale - line),
        Math.max(1, rect.height * scale - line),
      );
      screenshotData = canvas.toDataURL("image/png");
    } catch {
      screenshotData = "";
    }
  }

  // The element plus 16px of context, widened to at least 360x200 so tiny elements keep their surroundings.
  function captureRegion(rect) {
    const grow = (start, end, minimum, limit) => {
      let from = start - 16;
      let to = end + 16;
      if (to - from < minimum) {
        const middle = (from + to) / 2;
        from = middle - minimum / 2;
        to = middle + minimum / 2;
      }
      if (from < 0) { to -= from; from = 0; }
      if (to > limit) { from -= to - limit; to = limit; }
      return [Math.max(0, from), Math.min(limit, to)];
    };
    const [left, right] = grow(rect.left, rect.right, 360, window.innerWidth);
    const [top, bottom] = grow(rect.top, rect.bottom, 200, window.innerHeight);
    return { left, top, width: right - left, height: bottom - top };
  }

  function onEscape(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    cleanup();
  }

  function buildSelector(element) {
    const parts = [];
    let current = element;
    while (current && current !== document.documentElement && parts.length < 8) {
      if (current.id) {
        parts.unshift(`#${CSS.escape(current.id)}`);
        break;
      }
      let segment = current.tagName.toLowerCase();
      const testId = current.getAttribute("data-testid");
      if (testId) {
        segment += `[data-testid="${testId.replace(/["\\]/g, "\\$&")}"]`;
      } else {
        const sameTagSiblings = current.parentElement
          ? [...current.parentElement.children].filter((sibling) => sibling.tagName === current.tagName)
          : [];
        if (sameTagSiblings.length > 1) segment += `:nth-of-type(${sameTagSiblings.indexOf(current) + 1})`;
      }
      parts.unshift(segment);
      current = current.parentElement;
    }
    return parts.join(" > ");
  }

  function getElementData(element) {
    const rect = element.getBoundingClientRect();
    const attributes = {};
    for (const name of ["aria-label", "name", "role", "data-testid", "href", "type"]) {
      const value = element.getAttribute(name);
      if (value) attributes[name] = value.slice(0, 300);
    }
    return {
      tag: element.tagName.toLowerCase(),
      selector: buildSelector(element),
      text: (element.innerText || element.getAttribute("aria-label") || "").trim().slice(0, 300),
      attributes,
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  }

  shadow.querySelector(".cancel").addEventListener("click", cleanup);

  saveButton.addEventListener("click", async () => {
    const comment = note.value.trim();
    if (!comment) {
      notice.textContent = "Describe what to fix before saving.";
      note.focus();
      return;
    }
    saveButton.disabled = true;
    notice.textContent = "Saving to Inbox…";
    try {
      const result = await browser.runtime.sendMessage({
        type: "SAVE_FEEDBACK",
        payload: {
          comment,
          tag: categorySelect.value,
          screenshot: screenshotData || undefined,
          page: { url: location.href, title: document.title },
          element: getElementData(selectedElement),
        },
      });
      if (disposed) return;
      notice.textContent = `Saved to Inbox as ${result.name}`;
      saveButton.textContent = "Report Saved";
      savedTimer = window.setTimeout(cleanup, 1100);
    } catch (error) {
      if (disposed) return;
      notice.textContent = error.message ?? "Could not reach Inbox.";
      saveButton.disabled = false;
    }
  });

  function startSelecting() {
    if (disposed || !panel.hidden) return;
    panel.hidden = true;
    notice.textContent = "";
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("pointerdown", onPagePointerDown, true);
    document.addEventListener("mousedown", onPagePointerDown, true);
    document.addEventListener("keydown", onEscape, true);
    document.addEventListener("scroll", refreshOutline, true);
    window.addEventListener("resize", refreshOutline);
  }

  function onMessage(message) {
    if (message?.type === "START_SELECTION") startSelecting();
  }
  browser.runtime.onMessage.addListener(onMessage);
  startSelecting();
})();