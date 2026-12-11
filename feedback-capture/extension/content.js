(() => {
  if (window.__pinpointCapture) return;
  window.__pinpointCapture = true;

  const host = document.createElement("div");
  host.id = "__pinpoint-capture-host";
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host { color-scheme: dark; }
      * { box-sizing:border-box; }
      .outline { position:fixed; display:none; border:2px solid var(--pin-color,#f70898); box-shadow:0 0 0 1px #151216; background:var(--hover-fill,rgba(247,8,152,.08)); border-radius:0; pointer-events:none; }
      .outline[data-selected] { background:var(--selected-fill,rgba(247,8,152,.25)); }
      .outline::after { content:""; position:absolute; top:-4px; right:-4px; width:7px; height:7px; background:var(--pin-color,#f70898); border:1px solid #151216; }
      .panel { --ease-snap:cubic-bezier(.2,.9,.25,1); --ease-spring:cubic-bezier(.34,1.56,.64,1); --fg:#f5f0f5; --muted:#b6aab8; --panel-bg:#211c22; --panel-border:#443848; --field-bg:#151216; --field-border:#79667f; --btn-bg:#302734; --btn-hover:#403247; --accent:#f70898; --accent-hover:#ff39b0; --accent-text:#160b12; position:fixed; top:16px; left:16px; width:min(380px,calc(100vw - 32px)); max-height:calc(100vh - 32px); padding:20px; overflow:auto; isolation:isolate; color:var(--fg); background:var(--panel-bg); border:1px solid var(--panel-border); border-radius:10px; box-shadow:0 8px 24px rgba(0,0,0,.16); pointer-events:auto; font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
      .panel[data-theme="light"] { --fg:#252125; --muted:#6b5b6d; --panel-bg:#fff; --panel-border:#d9ccd9; --field-bg:#f7f3f7; --field-border:#99869e; --btn-bg:#f0e8f0; --btn-hover:#e6d9e7; color-scheme:light; }
      .panel[data-theme="vice"] { --fg:#f7efe7; --muted:#c5b3a1; --panel-bg:#2a221c; --panel-border:#594637; --field-bg:#201914; --field-border:#806753; --btn-bg:#382d23; --btn-hover:#493a2b; --accent:#f5ca88; --accent-hover:#ffdda6; --accent-text:#201914; }
      .panel[hidden] { display:none; }
      .brand { display:flex; align-items:center; justify-content:space-between; color:var(--fg); font-size:12px; font-weight:600; }
      .brand-logo { display:block; width:132px; height:auto; }
      .mode { color:var(--muted); font:10px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; }
      h2 { margin:16px 0 6px; font:600 21px/1.2 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; letter-spacing:-.02em; }
      .target { overflow:hidden; margin:0 0 14px; color:var(--muted); font:11px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace; text-overflow:ellipsis; white-space:nowrap; }
      label, .label { display:block; margin-bottom:7px; color:var(--fg); font-size:13px; font-weight:600; }
      textarea { display:block; width:100%; min-height:104px; resize:vertical; padding:10px 12px; color:var(--fg); background:var(--field-bg); border:1px solid var(--field-border); border-radius:6px; outline:none; text-shadow:none; font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
      select { display:block; width:100%; min-height:42px; margin-bottom:12px; padding:0 12px; color:var(--fg); background:var(--field-bg); border:1px solid var(--field-border); border-radius:6px; text-shadow:none; font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; cursor:pointer; }
      select option { color:var(--fg); background:var(--field-bg); }
      select:focus-visible { border-color:var(--fg); outline:2px solid var(--fg); outline-offset:2px; }
      textarea::placeholder { color:var(--fg); opacity:.7; }
      textarea:focus-visible { border-color:var(--fg); outline:2px solid var(--fg); outline-offset:2px; }
      .actions { display:flex; justify-content:flex-end; gap:8px; margin-top:14px; }
      button { min-height:42px; padding:0 16px; color:var(--fg); background:var(--btn-bg); border:1px solid var(--panel-border); border-radius:6px; font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; cursor:pointer; }
      button:hover { background:var(--btn-hover); }
      button:focus-visible { outline:2px solid var(--fg); outline-offset:3px; }
      .save { color:var(--accent-text); background:var(--accent); }
      .save:hover { background:var(--accent-hover); }
      .save:disabled { opacity:.7; cursor:wait; transform:none; }
      .notice { min-height:16px; margin:9px 0 0; color:var(--fg); font-size:12px; }
      .panel[data-saved] > :not(.done) { opacity:0; pointer-events:none; }
      @media (prefers-reduced-motion: no-preference) {
        .panel:not([hidden]):not([data-saved]) { animation:panel-in 240ms var(--ease-spring) both; }
        @keyframes panel-in { from { opacity:0; transform:translateY(-8px) scale(.95); } to { opacity:1; transform:none; } }
        button { transition:transform 150ms var(--ease-spring),background-color 110ms var(--ease-snap),box-shadow 160ms var(--ease-snap); }
        button:hover:not(:disabled) { transform:scale(1.04); }
        button:active:not(:disabled) { transform:scale(.95); transition-duration:70ms; }
        textarea,select { transition:border-color 120ms var(--ease-snap),box-shadow 180ms var(--ease-snap),background-color 120ms var(--ease-snap); }
        textarea:focus-visible,select:focus-visible { box-shadow:0 0 0 4px color-mix(in srgb,var(--accent),transparent 78%); }
        .notice:not(:empty) { animation:notice-in 180ms var(--ease-snap) both; }
        @keyframes notice-in { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
        .panel[data-saved] > :not(.done) { transition:opacity 100ms ease-out; }
      }
      @media (prefers-reduced-motion: reduce) {
        button { transition:none; }
        button:hover { transform:none; }
      }
    </style>
    <div class="outline"></div>
    <section class="panel" hidden>
      <div class="brand"><img class="brand-logo" alt="Pinpoint" /><span class="mode">ELEMENT SELECTED</span></div>
      <h2>Good catch.</h2>
      <p class="target"></p>
      <label for="feedback-category">Category (optional)</label>
      <select id="feedback-category"><option value="">No category</option></select>
      <label for="feedback-note">Describe what to fix</label>
      <textarea id="feedback-note" maxlength="5000" placeholder="What happened, and what should change?"></textarea>
      <div class="actions"><button class="cancel" type="button">Cancel</button><button class="save" type="button">Save to Queue</button></div>
      <p class="notice" role="status"></p>
      <div class="done" hidden aria-hidden="true"></div>
    </section>`;
  document.documentElement.append(host);
  const outline = shadow.querySelector(".outline");
  const panel = shadow.querySelector(".panel");
  const brandLogo = shadow.querySelector(".brand-logo");
  let panelAppearance;
  let appearanceRequest = 0;
  const designProperties = ["--fg","--muted","--panel-bg","--panel-border","--field-bg","--field-border","--btn-bg","--btn-hover","--accent","--accent-hover","--accent-text"];
  async function applyPanelAppearance(appearance) {
    panelAppearance = appearance;
    const request = ++appearanceRequest;
    if (!appearance || appearance.design === "classic") {
      if (panel.dataset.design) {
        for (const name of designProperties) panel.style.removeProperty(name);
        for (const name of ["--pin-color","--hover-fill","--selected-fill"]) host.style.removeProperty(name);
        delete panel.dataset.design;
        panel.style.removeProperty("color-scheme");
        applyPanelTheme(panel.dataset.theme);
      }
      return;
    }
    try {
      const {isAppearance,getAppearanceMigration,appearanceTokens,getWorld} = await import(browser.runtime.getURL("designs.mjs"));
      if (request !== appearanceRequest) return;
      const migrated = getAppearanceMigration(appearance);
      if (migrated) {
        console.info("Pinpoint updated the feedback panel's previous appearance.");
        appearance = migrated;
        panelAppearance = appearance;
      }
      if (!isAppearance(appearance)) throw new Error("Unknown feedback panel palette.");
      const tokens = appearanceTokens(appearance);
      const mapping = {"--fg":"--text","--muted":"--muted","--panel-bg":"--glass-fill","--panel-border":"--glass-border","--field-bg":"--field-bg","--field-border":"--field-border","--btn-bg":"--button-fill","--btn-hover":"--button-fill-hover","--accent":"--accent-fill","--accent-hover":"--accent-fill-hover","--accent-text":"--accent-text"};
      for (const [name,token] of Object.entries(mapping)) panel.style.setProperty(name,tokens[token]);
      panel.dataset.design = appearance.design;
      const theme = getWorld(appearance).themes[appearance.palette];
      panel.style.colorScheme = theme.scheme;
      host.style.setProperty("--pin-color",theme.accent);
      const rgb = theme.accent.slice(1).match(/../g).map(channel=>parseInt(channel,16)).join(",");
      host.style.setProperty("--hover-fill",`rgba(${rgb},.08)`);
      host.style.setProperty("--selected-fill",`rgba(${rgb},.25)`);
      brandLogo.src = browser.runtime.getURL(theme.scheme === "light" ? "pinbox-logo-light.png" : "pinbox-logo-dark.png");
    } catch (error) {
      console.error("Pinpoint could not apply the feedback panel palette.",error);
      shadow.querySelector(".notice").textContent = "Your palette could not load. The default capture panel is still available.";
    }
  }
  function applyPanelTheme(theme) {
    const normalized = theme === "glass" ? "dark" : theme;
    panel.dataset.theme = ["dark", "light", "vice"].includes(normalized) ? normalized : "dark";
    brandLogo.src = browser.runtime.getURL(panel.dataset.theme === "light" ? "pinbox-logo-light.png" : "pinbox-logo-dark.png");
  }
  applyPanelTheme("dark");
  try {
    browser.storage.local.get({ theme: "dark", appearance: undefined }).then(({ theme, appearance }) => {
      applyPanelTheme(theme);
      applyPanelAppearance(appearance);
    }).catch((error) => console.error("Pinpoint could not load the feedback panel theme.", error));
  } catch (error) {
    console.error("Pinpoint could not load the feedback panel theme.", error);
  }
  function updateTheme(changes, area) {
    if (area === "local" && changes.theme) {
      applyPanelTheme(changes.theme.newValue);
      applyPanelAppearance(panelAppearance);
    }
    if (area === "local" && changes.appearance) applyPanelAppearance(changes.appearance.newValue);
  }
  browser.storage?.onChanged?.addListener(updateTheme);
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
  browser.storage.local.get(settings).then(stored => Object.assign(settings, stored)).catch(error => {
    console.error("Pinpoint could not load capture preferences.", error);
    return settings;
  });
  let screenshotData = "";
  let screenshotSelection;
  const notice = shadow.querySelector(".notice");
  const saveButton = shadow.querySelector(".save");
  let selectedElement = null;
  let selectedRange = null;
  let selectionGuardTimer = 0;
  let savedTimer = 0;
  let outlineFrame = 0;
  let hoveredElement = null;
  let hoveredRange = null;
  let disposed = false;
  let selecting = false;
  const guardedEvents = ["mousedown", "pointerup", "mouseup", "click", "auxclick", "dblclick", "contextmenu"];
  const resizeObserver = new ResizeObserver(refreshOutline);

  for (const eventName of ["click", "keydown", "keypress", "keyup", "pointerdown", "pointerup", "mousedown", "mouseup"]) {
    panel.addEventListener(eventName, (event) => event.stopPropagation());
  }

  function isOverlay(target) {
    return target === host || host.contains(target) || shadow.contains(target);
  }

  function targetAtPoint(element, event) {
    const fallback = { element, range: null };
    if (!element.children.length || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return fallback;
    const node = document.caretPositionFromPoint?.(event.clientX, event.clientY)?.offsetNode
      ?? document.caretRangeFromPoint?.(event.clientX, event.clientY)?.startContainer;
    const parent = node?.parentElement;
    if (node?.nodeType !== 3 || !(parent instanceof HTMLElement) || (parent !== element && !element.contains(parent)) || !node.textContent.trim()) return fallback;
    const range = document.createRange();
    range.selectNodeContents(node);
    const hit = [...range.getClientRects()].some(rect =>
      event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
    );
    return hit ? { element: parent, range: parent.children.length ? range : null } : fallback;
  }

  function targetRect(element, range) {
    return range && range.startContainer.isConnected && !range.collapsed
      ? range.getBoundingClientRect()
      : element.getBoundingClientRect();
  }

  function showOutline(rect) {
    outline.style.display = "block";
    outline.style.left = `${rect.left}px`;
    outline.style.top = `${rect.top}px`;
    outline.style.width = `${rect.width}px`;
    outline.style.height = `${rect.height}px`;
  }

  function positionPanel(rect) {
    if (panel.hasAttribute("data-saved")) return;
    const margin = 16;
    const gap = 12;
    // Layout size, so the opening animation's scale does not skew the placement.
    const { offsetWidth: width, offsetHeight: height } = panel;
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    const left = clamp(rect.left, 0, window.innerWidth);
    const right = clamp(rect.right, 0, window.innerWidth);
    const top = clamp(rect.top, 0, window.innerHeight);
    const bottom = clamp(rect.bottom, 0, window.innerHeight);
    // Prefer a clear side of the element; on cramped pages cover as little of it as possible.
    const candidates = [
      { x: right + gap, y: top },
      { x: left - width - gap, y: top },
      { x: left, y: bottom + gap },
      { x: left, y: top - height - gap },
    ].map(({ x, y }) => {
      x = clamp(x, margin, window.innerWidth - width - margin);
      y = clamp(y, margin, window.innerHeight - height - margin);
      const overlap = Math.max(0, Math.min(x + width, right) - Math.max(x, left))
        * Math.max(0, Math.min(y + height, bottom) - Math.max(y, top));
      return { x, y, overlap };
    });
    const best = candidates.reduce((best, candidate) => candidate.overlap < best.overlap ? candidate : best);
    panel.style.left = `${best.x}px`;
    panel.style.top = `${best.y}px`;
  }

  function stopSelecting() {
    if (selecting) {
      selecting = false;
      if (cursorRequested) {
        cursorRequested = false;
        browser.runtime.sendMessage({ type: "SELECTION_CURSOR", active: false })
          .catch(error => console.error("Pinpoint could not restore the page cursor.", error));
      }
    }
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("pointerdown", onPagePointerDown, true);
    document.removeEventListener("mousedown", onPagePointerDown, true);
    document.removeEventListener("keydown", onEscape, true);
    document.removeEventListener("scroll", refreshOutline, true);
    window.removeEventListener("resize", refreshOutline);
    resizeObserver.disconnect();
    if (outlineFrame) window.cancelAnimationFrame(outlineFrame);
    outlineFrame = 0;
    hoveredElement = null;
    hoveredRange = null;
    stopSelectionGuard();
    outline.style.display = "none";
  }

  function onMouseMove(event) {
    if (cursorPending && document.hasFocus()) {
      cursorPending = false;
      enableSelectionCursor(true);
    }
    let element = event.target;
    if (!(element instanceof HTMLElement) || isOverlay(element)) return;
    const target = targetAtPoint(element, event);
    element = target.element;
    const range = target.range;
    if (element === hoveredElement && range?.startContainer === hoveredRange?.startContainer) return;
    hoveredElement = element;
    hoveredRange = range;
    refreshOutline();
  }

  function refreshOutline() {
    if (outlineFrame || !(panel.hidden ? hoveredElement : selectedElement)) return;
    outlineFrame = window.requestAnimationFrame(() => {
      outlineFrame = 0;
      const element = panel.hidden ? hoveredElement : selectedElement;
      if (!element) return;
      const rect = targetRect(element, panel.hidden ? hoveredRange : selectedRange);
      showOutline(rect);
      if (!panel.hidden) positionPanel(rect);
    });
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    stopSelecting();
    if (savedTimer) window.clearTimeout(savedTimer);
    browser.runtime.onMessage.removeListener(onMessage);
    browser.storage?.onChanged?.removeListener(updateTheme);
    window.removeEventListener("pagehide", cleanup);
    host.remove();
    window.__pinpointCapture = false;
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
    const target = targetAtPoint(element, event);
    selectedElement = target.element;
    selectedRange = target.range;
    stopSelecting();
    guardCurrentGesture();
    document.addEventListener("keydown", onEscape, true);
    if (settings.screenshot === true) captureSelection(selectedElement).finally(() => openPanel(selectedElement));
    else openPanel(selectedElement);
  }

  function openPanel(element) {
    if (disposed) return;
    if (targetLabel) {
      const text = selectedRange?.toString().trim().slice(0, 100);
      targetLabel.textContent = `${element.tagName.toLowerCase()} ${buildSelector(element)}${text ? ` ${JSON.stringify(text)}` : ""}`;
    }
    panel.hidden = false;
    outline.dataset.selected = "";
    const rect = targetRect(element, selectedRange);
    showOutline(rect);
    positionPanel(rect);
    document.addEventListener("scroll", refreshOutline, true);
    window.addEventListener("resize", refreshOutline);
    resizeObserver.observe(element);
    resizeObserver.observe(panel);
    note.focus({ preventScroll: true });
  }

  // Captures the visible tab before the panel opens, then crops around the element and outlines it.
  // Every picture uses the same pixels-per-page-pixel and outline width, so outlines look identical.
  async function captureSelection(element) {
    screenshotData = "";
    screenshotSelection = undefined;
    try {
      const rect = targetRect(element, selectedRange);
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
      const left = Math.max(region.left,rect.left);
      const top = Math.max(region.top,rect.top);
      const right = Math.min(region.left+region.width,rect.right);
      const bottom = Math.min(region.top+region.height,rect.bottom);
      screenshotSelection = {x:(left-region.left)/region.width,y:(top-region.top)/region.height,width:(right-left)/region.width,height:(bottom-top)/region.height};
      screenshotData = canvas.toDataURL("image/png");
    } catch {
      screenshotData = "";
      screenshotSelection = undefined;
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
    const rect = targetRect(element, selectedRange);
    const attributes = {};
    for (const name of ["aria-label", "name", "role", "data-testid", "href", "type"]) {
      const value = element.getAttribute(name);
      if (value) attributes[name] = value.slice(0, 300);
    }
    return {
      tag: element.tagName.toLowerCase(),
      selector: buildSelector(element),
      text: (selectedRange ? selectedRange.toString() : element.innerText || element.getAttribute("aria-label") || "").trim().slice(0, 300),
      ...(selectedRange ? { textSelection: true } : {}),
      attributes,
      rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
  }

  shadow.querySelector(".cancel").addEventListener("click", cleanup);

  /** Shrinks the panel around its centre into a small card, then plays the checkmark. */
  function showSavedConfirmation() {
    const from = panel.getBoundingClientRect();
    const width = 224, height = 156;
    const to = { left: from.left + (from.width - width) / 2, top: from.top + (from.height - height) / 2, width, height };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollTop = 0;
    panel.setAttribute("data-saved", "");
    Object.assign(panel.style, { overflow: "hidden", maxHeight: "none", left: `${to.left}px`, top: `${to.top}px`, width: `${width}px`, height: `${height}px` });
    shadow.querySelector(".done").setAttribute("data-show", "");
    if (!reduced) {
      panel.animate(
        [{ left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` }, {}],
        { duration: 300, easing: "cubic-bezier(.3,1.25,.4,1)" },
      );
      window.setTimeout(() => {
        if (!disposed) panel.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.94)" }], { duration: 160, easing: "ease-in", fill: "forwards" });
      }, 1250);
    }
    savedTimer = window.setTimeout(cleanup, reduced ? 1200 : 1420);
  }

  saveButton.addEventListener("click", async () => {
    const comment = note.value.trim();
    if (!comment) {
      notice.textContent = "Describe what to fix before saving.";
      note.focus();
      return;
    }
    saveButton.disabled = true;
    notice.textContent = "";
    try {
      const done = shadow.querySelector(".done");
      if (!done.firstElementChild) {
        const { confirmationMarkup, confirmationStyles } = await import(browser.runtime.getURL("confirmation.mjs"));
        if (disposed) return;
        const style = document.createElement("style");
        style.textContent = confirmationStyles;
        shadow.append(style);
        const parsed = new DOMParser().parseFromString(confirmationMarkup, "text/html");
        done.append(...parsed.body.childNodes);
        done.querySelector("p").textContent = "Fix added to your Queue";
        done.hidden = false;
      }
      const saved = await browser.runtime.sendMessage({
        type: "SAVE_FEEDBACK",
        payload: {
          comment,
          tag: categorySelect.value,
          screenshot: screenshotData || undefined,
          screenshotSelection,
          page: { url: location.href, title: document.title },
          element: getElementData(selectedElement),
        },
      });
      if (disposed) return;
      notice.textContent = "";
      // The fix is saved either way; say so when the picture the user asked for is missing.
      if (settings.screenshot === true && (!screenshotData || saved?.screenshot === false)) {
        shadow.querySelector(".done-note").textContent = "Saved without a screenshot";
      }
      showSavedConfirmation();
    } catch (error) {
      if (disposed) return;
      notice.textContent = error.message ?? "Could not reach Queue.";
      saveButton.disabled = false;
    }
  });

  let cursorReady;
  let cursorPending = false;
  let cursorRequested = false;
  function enableSelectionCursor(deferred = false) {
    cursorRequested = true;
    const ready = browser.runtime.sendMessage({ type: "SELECTION_CURSOR", active: true })
      .then(() => ({ started: true }), error => {
        console.error("Pinpoint could not show the selection cursor.", error);
        if (cursorReady === ready && selecting) {
          if (deferred) cleanup();
          else stopSelecting();
        }
        return { started: false, error: error.message || "Could not show the selection cursor." };
      });
    cursorReady = ready;
    return ready;
  }

  function startSelecting() {
    if (disposed || !panel.hidden) return;
    if (selecting) return cursorReady;
    selecting = true;
    cursorPending = !document.hasFocus();
    panel.hidden = true;
    notice.textContent = "";
    // In Firefox, installing the cursor while the popup has focus can leave its arrow visible.
    cursorReady = cursorPending ? Promise.resolve({ started: true }) : enableSelectionCursor();
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("pointerdown", onPagePointerDown, true);
    document.addEventListener("mousedown", onPagePointerDown, true);
    document.addEventListener("keydown", onEscape, true);
    document.addEventListener("scroll", refreshOutline, true);
    window.addEventListener("resize", refreshOutline);
    return cursorReady;
  }

  function onMessage(message) {
    if (message?.type === "START_SELECTION") return startSelecting();
  }
  browser.runtime.onMessage.addListener(onMessage);
  window.addEventListener("pagehide", cleanup);
  startSelecting();
})();