export const queueReadyMessage = "Almost Done";
export function queueReadyShortcut(platform = navigator.platform) {
  return /Mac|iPhone|iPad/i.test(platform) ? "\u2318" : "Ctrl";
}
export const queueGuidanceStyles = `
  .done .queue-heading { font-size:20px; line-height:1.3; letter-spacing:-.02em; }
  .lesson { box-sizing:border-box; width:min(352px,100%); margin-top:8px; padding:16px; border:1px solid var(--line); border-radius:12px; text-align:left; }
  .lesson-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:32px; margin-bottom:12px; color:var(--muted); font:11px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
  .session-label { display:flex; align-items:center; gap:6px; white-space:nowrap; }
  .dot { width:5px; height:5px; flex:none; border-radius:50%; background:#909090; }
  .dock { display:flex; align-items:center; gap:6px; min-height:32px; padding:4px 6px; border:1px solid var(--line); border-radius:7px; background:var(--panel-bg); white-space:nowrap; font-size:10px; }
  .chord { display:inline-flex; align-items:center; gap:4px; }
  .chord kbd { display:inline-grid; place-items:center; min-width:20px; min-height:21px; padding:3px 5px; border:1px solid color-mix(in srgb,var(--fg),transparent 77%); border-radius:5px; background:var(--panel-bg); color:var(--fg); box-shadow:0 2px 0 color-mix(in srgb,var(--fg),transparent 88%); font:500 11px/1 ui-monospace,monospace; }
  .input { position:relative; display:flex; align-items:center; gap:10px; min-height:48px; padding:8px 10px; border:1px solid var(--line); border-radius:13px; background:var(--panel-bg); }
  .input-content { position:relative; flex:1; min-width:0; height:20px; }
  .placeholder { position:absolute; inset:0; color:var(--muted); font:12px/20px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; opacity:0; }
  .input code { display:block; color:var(--fg); font:600 14px/20px ui-monospace,"SFMono-Regular",Menlo,monospace; white-space:nowrap; }
  .send { display:grid; place-items:center; flex:none; width:22.4px; height:22.4px; margin-left:auto; color:var(--fg); transform-origin:center; }
  .done .send svg { display:block; width:100%; height:100%; }
  .done .caption { margin:12px 0 0; color:var(--muted); font-size:11px; font-weight:400; line-height:1.6; text-align:center; }
  .instruction-line { display:block; white-space:nowrap; }
  .pointer-track { position:absolute; top:50%; left:50%; width:0; height:0; z-index:5; pointer-events:none; opacity:0; }
  .done .pointer-glyph { position:absolute; top:-2px; left:-3px; width:20px; height:24px; filter:drop-shadow(0 1px 2px #0007); transform-origin:3px 2px; }
  .click-ring { position:absolute; top:-9px; left:-9px; width:18px; height:18px; border:1px solid var(--accent); border-radius:50%; opacity:0; }
  @media(max-width:540px) {
    .lesson { padding:12px; }
    .done .caption { font-size:clamp(9px,2.5vw,11px); }
    .lesson-heading { font-size:10px; }
  }
  @media(prefers-reduced-motion:no-preference) {
    .lesson { --cycle:7s; --ease:cubic-bezier(.16,1,.3,1); --spring:cubic-bezier(.22,1.12,.36,1); }
    .chord kbd { animation:paste-keys var(--cycle) var(--spring) infinite; }
    .input { animation:surface-focus var(--cycle) var(--ease) infinite; }
    .input code { animation:paste-text var(--cycle) var(--ease) infinite; }
    .placeholder { animation:placeholder-out var(--cycle) var(--ease) infinite; }
    .send { animation:soft-send var(--cycle) var(--spring) infinite; }
    .pointer-track { animation:pointer-travel var(--cycle) var(--ease) infinite; }
    .pointer-glyph { animation:pointer-press var(--cycle) var(--spring) infinite; }
    .click-ring { animation:focus-click var(--cycle) var(--ease) infinite; }
    .click-ring.send-click { animation:send-click var(--cycle) var(--ease) infinite; }
    @keyframes paste-keys { 0%,24%,34%,100% { transform:translateY(0) scale(1); background:var(--panel-bg); color:var(--fg); box-shadow:0 2px 0 color-mix(in srgb,var(--fg),transparent 88%); } 27%,30% { transform:translateY(1.5px) scale(.96); background:var(--accent); color:var(--accent-text); box-shadow:0 0 0 transparent; } }
    @keyframes surface-focus { 0%,16%,91%,100% { background:var(--panel-bg); border-color:var(--line); box-shadow:inset 0 0 0 transparent; } 23%,85% { background:color-mix(in srgb,var(--accent),var(--panel-bg) 96%); border-color:color-mix(in srgb,var(--accent),var(--line) 45%); box-shadow:inset 0 1px 4px #0002; } }
    @keyframes paste-text { 0%,30% { opacity:0; transform:translateY(4px) scale(.98); filter:blur(1.5px); } 35%,91% { opacity:1; transform:translateY(0) scale(1); filter:blur(0); } 98%,100% { opacity:0; transform:translateY(0) scale(1); filter:blur(0); } }
    @keyframes placeholder-out { 0%,28%,100% { opacity:.55; transform:translateY(0); } 33%,94% { opacity:0; transform:translateY(-3px); } }
    @keyframes soft-send { 0%,34%,56%,74%,100% { transform:scale(1); color:var(--fg); } 42%,53% { transform:scale(1.04); color:var(--fg); } 63%,65% { transform:scale(.88); color:var(--accent); } 70% { transform:scale(1.09); color:var(--fg); } }
    @keyframes pointer-travel { 0% { opacity:0; left:calc(50% - 16px); transform:translateY(8px); } 8%,39% { opacity:1; left:50%; transform:translate(0,0); } 56%,67% { opacity:1; left:calc(100% - 21.2px); transform:translate(0,0); } 76% { opacity:0; left:calc(100% - 13.2px); transform:translateY(8px); } 100% { opacity:0; left:50%; transform:translate(0,0); } }
    @keyframes pointer-press { 0%,15%,22%,60%,70%,100% { transform:scale(1); } 18%,64% { transform:scale(.86); } }
    @keyframes focus-click { 0%,16%,26%,100% { opacity:0; transform:scale(.3); } 18% { opacity:.65; transform:scale(.65); } 24% { opacity:0; transform:scale(1.8); } }
    @keyframes send-click { 0%,61%,75%,100% { opacity:0; transform:scale(.3); } 64% { opacity:.55; transform:scale(.7); } 72% { opacity:0; transform:scale(1.8); } }
  }`;
export const confirmationMarkup = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle class="done-ring" cx="26" cy="26" r="24"/><circle class="done-disc" cx="26" cy="26" r="24"/><path class="done-tick" d="M15 27.5 22.5 35 37.5 18.5"/></svg><p></p><small class="done-note"></small>';
export const confirmationStyles = `
  .done { position:absolute; inset:0; z-index:3; display:none; flex-direction:column; align-items:center; justify-content:center; gap:12px; border-radius:inherit; background:var(--panel-bg); color:var(--fg); text-align:center; }
  .done[data-show] { display:flex; }
  .done svg { width:64px; height:64px; flex:none; overflow:visible; }
  .done-disc { fill:var(--accent); transform-origin:26px 26px; }
  .done-tick { fill:none; stroke:var(--accent-text); stroke-width:3.4; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:34; stroke-dashoffset:0; }
  .done-ring { fill:none; stroke:var(--accent); stroke-width:1.5; opacity:0; transform-origin:26px 26px; }
  .done p { margin:0; font:600 15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
  .done small { margin-top:-6px; color:var(--muted); font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; }
  .done small:empty { display:none; }
  @media (prefers-reduced-motion:no-preference) {
    .done[data-show] { animation:done-in 120ms both; }
    .done[data-show] .done-disc { animation:done-disc 340ms 120ms cubic-bezier(.2,.9,.25,1.25) both; }
    .done[data-show] .done-tick { animation:done-tick 260ms 270ms cubic-bezier(.65,0,.35,1) both; }
    .done[data-show] .done-ring { animation:done-ring 520ms 300ms ease-out both; }
    @keyframes done-in { from { opacity:0; } to { opacity:1; } }
    @keyframes done-disc { 0% { transform:scale(.3); opacity:0; } 60% { transform:scale(1.12); opacity:1; } 100% { transform:scale(1); } }
    @keyframes done-tick { from { stroke-dashoffset:34; } to { stroke-dashoffset:0; } }
    @keyframes done-ring { 0% { transform:scale(1); opacity:.55; } 100% { transform:scale(1.55); opacity:0; } }
  }`;

export function hideQueueReady() {
  document.getElementById("pinpoint-queue-confirmation")?.remove();
}
export async function readQueueReadyPreference(baseUrl = "", projectId = "") {
  const response = await fetch(`${baseUrl}/api/confirmation`, { cache:"no-store", headers: projectId ? { "X-Pinpoint-Project": projectId } : {} });
  const result = await response.json();
  if (!response.ok || typeof result.showQueueReady !== "boolean") throw new Error(result.error || "Could not read the Send Queue popup preference.");
  return result.showQueueReady;
}
export async function saveQueueReadyPreference(showQueueReady, baseUrl = "", projectId = "") {
  const response = await fetch(`${baseUrl}/api/confirmation`, {
    method:"PUT", headers:{ "Content-Type":"application/json", ...(projectId ? { "X-Pinpoint-Project": projectId } : {}) },
    body:JSON.stringify({ showQueueReady }),
  });
  const result = await response.json();
  if (!response.ok || result.showQueueReady !== showQueueReady) throw new Error(result.error || "Could not save the Send Queue popup preference.");
}
export function confirmationColors() {
  const tokens = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries({
    "--panel-bg":["--panel","--glass-fill"], "--fg":["--fg","--text"], "--muted":["--muted"],
    "--accent":["--accent","--accent-fill"], "--accent-text":["--on","--accent-text"], "--line":["--line","--glass-border"],
  }).map(([target, sources]) => [target, sources.map(source => tokens.getPropertyValue(source).trim()).find(Boolean) || ""]));
}
export function showQueueReady(colors = confirmationColors(), savePreference = saveQueueReadyPreference) {
  hideQueueReady();
  const host = document.createElement("div");
  host.id = "pinpoint-queue-confirmation";
  host.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;pointer-events:none";
  const root = host.attachShadow({ mode:"open" });
  const style = document.createElement("style");
  style.textContent = `${confirmationStyles}
    .done { position:relative; box-sizing:border-box; width:min(480px,calc(100vw - 24px)); max-height:calc(100dvh - 24px); overflow-y:auto; min-height:min(354px,calc(100dvh - 24px)); padding:36px 20px 54px; border:1px solid var(--line); border-radius:20px; box-shadow:0 8px 24px #0003; pointer-events:auto; }
    .done p { max-width:100%; }
    .close { position:absolute; top:10px; right:10px; display:grid; place-items:center; width:32px; height:32px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--fg); font:24px/1 Arial,sans-serif; cursor:pointer; }
    .close:hover { background:color-mix(in srgb,var(--fg),transparent 90%); }
    .close:focus-visible,.preference input:focus-visible { outline:2px solid var(--fg); outline-offset:2px; }
    .preference { position:absolute; bottom:16px; right:20px; display:flex; align-items:center; gap:8px; font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif; cursor:pointer; }
    .preference input { margin:0; width:16px; height:16px; accent-color:var(--accent); }
    @media(max-width:540px) { .done { padding-inline:12px; } }
    ${queueGuidanceStyles}`;
  const card = document.createElement("div");
  card.className = "done";
  card.dataset.show = "";
  card.setAttribute("role", "status");
  const parsed = new DOMParser().parseFromString(confirmationMarkup, "text/html");
  card.append(...parsed.body.childNodes);
  card.querySelector("p").className = "queue-heading";
  card.querySelector("p").textContent = queueReadyMessage;
  const key = queueReadyShortcut();
  const guidance = new DOMParser().parseFromString(`
    <div class="lesson">
      <div class="lesson-heading"><span class="session-label"><span class="dot" aria-hidden="true"></span>Your Agent Session</span><span class="dock"><span>Paste</span><span class="chord"><kbd>${key}</kbd><span>+</span><kbd>V</kbd></span></span></div>
      <div class="input" role="img" aria-label="Click your agent's input, paste /pinpoint with ${key} + V, then press SEND.">
        <div class="input-content"><span class="placeholder" aria-hidden="true">Message your agent...</span><code aria-hidden="true">/pinpoint</code></div>
        <span class="send" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M12 17V7m-4 4 4-4 4 4" fill="none" stroke="var(--panel-bg)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <span class="pointer-track" aria-hidden="true"><span class="click-ring"></span><span class="click-ring send-click"></span><svg class="pointer-glyph" viewBox="0 0 20 24"><path d="M3 2v16l4.2-4.4 3.5 7 3-1.5-3.6-7H17z" fill="#fff" stroke="#15141c" stroke-width="1" stroke-linejoin="round"/></svg></span>
      </div>
      <p class="caption"><span class="instruction-line">Now paste this into your session with ${key} + V.</span><span class="instruction-line">Then press SEND to start the Queue.</span></p>
    </div>`, "text/html");
  card.insertBefore(guidance.body.firstElementChild, card.querySelector(".done-note"));
  const close = document.createElement("button");
  close.className = "close";
  close.type = "button";
  close.textContent = "\u00d7";
  close.setAttribute("aria-label", "Close Send Queue popup");
  close.addEventListener("click", hideQueueReady);
  const preference = document.createElement("label");
  preference.className = "preference";
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.setAttribute("role", "switch");
  preference.append(toggle, "Do not show next time");
  toggle.addEventListener("change", async () => {
    toggle.disabled = true;
    try {
      await savePreference(!toggle.checked);
      card.querySelector(".done-note").textContent = toggle.checked ? "You can show this again in More settings." : "";
    } catch (error) {
      console.error("Pinpoint could not save the Send Queue popup preference.", error);
      toggle.checked = !toggle.checked;
      card.querySelector(".done-note").textContent = error instanceof Error ? error.message : "Could not save the popup preference. Retry.";
    } finally { toggle.disabled = false; }
  });
  card.append(close, preference);
  for (const [target, value] of Object.entries(colors)) {
    if (value) host.style.setProperty(target, value);
  }
  root.append(style, card);
  document.body.append(host);
}
