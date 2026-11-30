import { worldsTwo, layoutsTwo } from "./designs-two.mjs";
import { pinWorlds, pinLayouts } from "./designs-pin.mjs";

/** @typedef {{design:string, layout:number, palette:number}} Appearance */
/** @typedef {{name:string,bg:string,panel:string,fg:string,muted:string,line:string,accent:string,on:string,soft:string,scheme:string}} Palette */
/** @typedef {{id:string,number:string,name:string,position:string,intro:string,typography:string,geometry:string,hierarchy:string,strongest:string,risk:string,themes:Palette[],layouts:{name:string,w:number,h:number,description:string,tradeoff:string,records?:boolean}[]}} World */

/** @type {World[]} */
const originalWorlds = [
  {
    id: "vector", number: "01", name: "Vector", position: "Small surface. A very clear point.",
    intro: "The pink finalist, rebuilt around your reference: the wordmark and a square gear above a generous Queue count, with agent status and page context alongside it. Two confident actions finish the surface.",
    typography: "Clean system sans, light tabular numerals, and compact, readable action labels.",
    geometry: "A 24px rounded shell, softly rounded controls, and a shared two-column composition.",
    hierarchy: "The count opens the Queue. Add Pin captures an element. Send hands the complete batch to the agent workflow.",
    strongest: "Matches the compact reference without losing the live count, context, settings, or handoff.",
    risk: "The count is navigation as well as a metric. Its label, tooltip, hover, and keyboard focus keep that discoverable.",
    feeling: "Precise, fast, slightly electric", best: "Brand clarity + everyday use", compromise: "Needs restraint with micro-detail", start: "A / Ink–Pink",
    themes: [
      { name:"Ink / Pink", bg:"#111116", panel:"#1b1b24", fg:"#f4f3fa", muted:"#b4b1c6", line:"#3d3b4a", accent:"#fc0aa6", on:"#210816", soft:"#342039", scheme:"dark" },
      { name:"Velvet / Pink", bg:"#231723", panel:"#302031", fg:"#fff2fc", muted:"#d1b3ca", line:"#65435d", accent:"#ff83cf", on:"#3d102b", soft:"#45283e", scheme:"dark" },
      { name:"Porcelain", bg:"#f4f3f6", panel:"#ffffff", fg:"#24212d", muted:"#6c6071", line:"#cec8d5", accent:"#a80068", on:"#ffffff", soft:"#eadfe8", scheme:"light" },
    ],
    layouts: [
      { name:"The compact", w:380, h:234, description:"Wordmark and gear on top. Queue count on the left, live connection and page on the right, with Add Pin and Send Queue To Agent beneath.", tradeoff:"No recent-fix list in the popup. Click the count to review every fix in the full Queue." },
    ],
  },
  {
    id:"relay", number:"03", name:"Relay", position:"Same clear layout. A sharper green personality.",
    intro:"The green finalist brings the open-manifest reference into the same compact composition as Vector. Acid green, monospace figures, a small manifest masthead, and dark dispatch controls give it a distinct voice.",
    typography:"Monospace, slashed-zero numerals, and bold uppercase action labels.",
    geometry:"The same 24px rounded shell and two-column grid, with firmer green-theme controls and an inset keyline.",
    hierarchy:"Batch count and context share one row. Capture and handoff share the next. The entire Queue remains one click away.",
    strongest:"Preserves the green reference's unmistakable character without the tall list or oversized footprint.",
    risk:"Uppercase monospace labels need room. Both action targets retain comfortable padding and visible focus.",
    feeling:"Purposeful, technical, confident", best:"Batch-first developer workflows", compromise:"More demanding visual density", start:"B / Concrete–Orange",
    themes:[
      { name:"Chalk / Green", bg:"#edf1dc", panel:"#f8fce8", fg:"#23311c", muted:"#57644b", line:"#b2bea0", accent:"#2a4222", on:"#f3fbdc", soft:"#dde6c9", scheme:"light" },
      { name:"Night / Acid", bg:"#151d15", panel:"#202b1c", fg:"#f1f8df", muted:"#b5c5a1", line:"#50613f", accent:"#e7f967", on:"#202b12", soft:"#303e25", scheme:"dark" },
      { name:"Acid / Ink", bg:"#eff767", panel:"#f8fbb5", fg:"#20271c", muted:"#586133", line:"#9ca34a", accent:"#20271c", on:"#f6f9c4", soft:"#d5df55", scheme:"light" },
    ],
    layouts:[
      { name:"The compact", w:380, h:234, description:"The same reference layout as Vector, with an open-manifest masthead, monospace Queue count, live page context, and two dispatch controls.", tradeoff:"The recent-fix list moves out of the popup. Open the Queue from the large count to review the full batch." },
    ],
  },
  {
    id:"flux", number:"04", name:"Flux", position:"A layer above the page. Not another page.",
    intro:"A contained material study: frosted panels, optically separated layers, and a floating control surface. The product feels like a lens placed over the website instead of an admin screen beside it.",
    typography:"Light-to-medium system sans. Air between groups. Solid, high-contrast text over every translucent layer.",
    geometry:"Frosted surfaces, soft 20px corners, orbital targeting, restrained light. No gratuitous glass on every control.",
    hierarchy:"A single floating capture object. The Queue feels attached to the same instrument.",
    strongest:"The most visually ambitious direction. Makes the relationship between the browser page and feedback tangible.",
    risk:"Blur is not a substitute for contrast. True free-floating browser chrome is not possible: all effects here stay inside an opaque popup.",
    feeling:"Spatial, fluid, quietly premium", best:"A distinctive material language", compromise:"Most contrast + implementation care", start:"A / Dusk–Ice",
    themes:[
      { name:"Dusk / Ice", bg:"#162136", panel:"#263249", fg:"#f3f7ff", muted:"#bfcee5", line:"#697d9a", accent:"#adcbff", on:"#182034", soft:"#365e76", scheme:"dark" },
      { name:"Iris / Mist", bg:"#29223d", panel:"#3c3152", fg:"#fff3ff", muted:"#d4bfe2", line:"#8a739e", accent:"#e4beff", on:"#30213e", soft:"#665078", scheme:"dark" },
      { name:"Glacier", bg:"#e8f4f7", panel:"#ffffff", fg:"#173444", muted:"#4b6471", line:"#a4bdc8", accent:"#076e7f", on:"#ffffff", soft:"#c7e4e6", scheme:"light" },
    ],
    layouts:[
      { name:"Floating dock", w:400, h:264, description:"A small atmospheric field with one shared control dock. Capture, Queue, and handoff are stations on the same instrument, not separate cards.", tradeoff:"The most buildable Flux option. The material must still work with blur disabled." },
      { name:"Orbital lens", w:344, h:400, description:"A lens-like capture control floats inside fine concentric rings. A low glass shelf carries the Queue and handoff without stealing attention.", tradeoff:"A memorable signature, but the circles use space rather than save it." },
      { name:"Context / control", w:400, h:340, description:"A page-context vignette on the left; a glass control surface on the right. The selected rectangle becomes the bridge between them.", tradeoff:"An active-page thumbnail would be an added capability; treat this as the highest-cost concept, not a free reskin." },
    ],
  },
  {
    id:"quiet", number:"06", name:"Quiet", position:"Almost nothing. Exactly enough.",
    intro:"The power-user counterargument. A native-feeling command layer, compact inspector, or low status bar removes ceremony. The mark and the behavior carry the brand; the furniture gets out of the way.",
    typography:"Native system sans at useful densities. Restrained weights. Keycaps, not decorative code everywhere.",
    geometry:"Small radii, fine separators, inset selection, minimal shadows. No hero illustration.",
    hierarchy:"Actions follow intent. Selection is immediate, the Queue is one move away, and handoff is explicit.",
    strongest:"Likely the quickest daily driver. Leaves maximum attention on the website, not the extension.",
    risk:"The least visibly ownable. It needs excellent interaction craft or it becomes a well-made generic menu.",
    feeling:"Native, calm, exact", best:"Keyboard-heavy everyday work", compromise:"Less expressive brand territory", start:"A / Graphite",
    themes:[
      { name:"Graphite", bg:"#191b1d", panel:"#222528", fg:"#edf0f2", muted:"#a7b0b6", line:"#454d53", accent:"#d6e0e6", on:"#202426", soft:"#343a3f", scheme:"dark" },
      { name:"Warm silver", bg:"#efeeeb", panel:"#faf9f7", fg:"#313532", muted:"#646960", line:"#cacdc4", accent:"#384d45", on:"#ffffff", soft:"#dcdfd7", scheme:"light" },
      { name:"Blue hour", bg:"#1d2730", panel:"#263340", fg:"#edf2f7", muted:"#b2c1cf", line:"#506477", accent:"#b8d5ed", on:"#172b39", soft:"#34495a", scheme:"dark" },
    ],
    layouts:[
      { name:"Command palette", w:384, h:320, description:"Start with intent, not a logo masthead. A searchable action list with key hints makes the extension feel like a native command layer.", tradeoff:"Search and in-popup shortcuts are new interaction work. The demo filters actions; it does not register global keys." },
      { name:"The inspector", w:336, h:424, description:"A segmented Pin / Queue control, a restrained page schematic, and a compact action footer. Familiar, but not a settings panel in disguise.", tradeoff:"Strong clarity. The page schematic is illustrative, not a live DOM preview." },
      { name:"Low profile", w:400, h:222, description:"A short horizontal status bar with a capture field and a Queue counter. No welcome copy, no large decorative area, no wasted trip.", tradeoff:"The most efficient surface. Less brand character, more muscle memory." },
    ],
  },
];

/** @type {World[]} */
const newWorlds = [
  {
    id:"circuit", number:"08", name:"Circuit", position:"Make the workflow the interface.",
    intro:"Three connected stations form a readable path through the tool. A pin becomes a collection, and the collection becomes an explicit handoff. The connections explain rather than decorate.",
    typography:"Humanist system sans. Large verbs paired with small sequence markers.",
    geometry:"An offset node graph, fine connecting paths, and large, calm stations. No dashboard cells.",
    hierarchy:"Follow the path: select, collect, hand off. Empty and offline states are visible at the relevant station.",
    strongest:"Makes the complete mental model visible without a tutorial. The layout itself teaches batching.",
    risk:"Connectors cannot imply that feedback was processed automatically. Handoff remains a button and copies a command only.",
    themes:[
      {name:"Blueprint",bg:"#102c43",panel:"#193c56",fg:"#edf7fd",muted:"#b2cede",line:"#648b9e",accent:"#b9eff7",on:"#153444",soft:"#295068",scheme:"dark"},
      {name:"Warm wire",bg:"#f3e7d8",panel:"#fff7ea",fg:"#453429",muted:"#78604d",line:"#bba58c",accent:"#76502c",on:"#fff6e8",soft:"#e4d3bc",scheme:"light"},
      {name:"Radar",bg:"#142b23",panel:"#203d30",fg:"#eff8e8",muted:"#b6ceb8",line:"#648d70",accent:"#c6ee8c",on:"#253716",soft:"#36523a",scheme:"dark"},
    ],
    layouts:[{name:"Three stations",w:376,h:440,description:"An offset, connected path replaces navigation. Each large station performs one real job.",tradeoff:"More explanatory than minimal. The connecting line never carries essential information alone."}],
  },
  {
    id:"duet", number:"10", name:"Duet", position:"One surface. Two useful sides.",
    intro:"An interaction study, not a skin: capture on the front, review on the reverse. The Queue turns the same surface into a real, scrollable collection without opening another tab.",
    typography:"Confident sans, oversized conversational copy, almost no technical chrome.",
    geometry:"A reversible two-dimensional card, an exposed Queue tab, and an inset capture field.",
    hierarchy:"Capture owns the front. Review and handoff own the back. A clearly labeled return control always brings you home.",
    strongest:"The strongest new interaction idea. Gives every state room without making the popup larger.",
    risk:"Handoff is one step deeper. The Queue tab and back button must remain discoverable; no 3D flip or motion is required.",
    themes:[
      {name:"Mint / Cherry",bg:"#d9efe3",panel:"#f5fff7",fg:"#244638",muted:"#516e5c",line:"#94b8a2",accent:"#a72c47",on:"#fff7f9",soft:"#bdddc9",scheme:"light"},
      {name:"Lavender / Ink",bg:"#eee7fa",panel:"#fcf8ff",fg:"#3e3056",muted:"#735e86",line:"#b9a2d0",accent:"#483369",on:"#fff8ff",soft:"#ded0ee",scheme:"light"},
      {name:"Midnight / Apricot",bg:"#202a3a",panel:"#2e3a4d",fg:"#f8f2e9",muted:"#c5c6cf",line:"#738093",accent:"#f7c394",on:"#3b2b20",soft:"#414558",scheme:"dark"},
    ],
    layouts:[{name:"The reverse",w:356,h:432,records:true,description:"Pin on the front; turn to the actual Queue on the reverse. Review up to ten recent fixes, open the full Queue, or hand off the entire batch.",tradeoff:"Deliberately adds a review step before sending. The full Queue is always available from the reverse."}],
  },
];

const curatedOrder = ["meridian","specimen","thread","dot","vector","relay","flux","quiet","circuit","duet","dial","sentence","brutal"];
export const designWorlds = [...originalWorlds, ...newWorlds, ...worldsTwo, ...pinWorlds]
  .sort((a,b) => curatedOrder.indexOf(a.id) - curatedOrder.indexOf(b.id));
export const mainAppearances = Object.freeze([
  Object.freeze({design:"vector",layout:0,palette:0}),
  Object.freeze({design:"relay",layout:0,palette:2}),
]);
export const mainWorlds = designWorlds.filter(world => mainAppearances.some(appearance => appearance.design === world.id));
export const curatedDefault = mainAppearances[0];
const retiredDesigns = new Set(["folio","pebble","prism","studio","ticket","island","redline","console","stack","transport","tide","tack","lapel","selvedge","aster","plunger","lodestone","ricochet","pennant","clasp","anchor","punch","crosshair","brooch","bulletin","pivot","holding"]);

/** Recognize removed, previously valid choices without accepting corrupt settings. */
export function isRetiredAppearance(value) {
  if (!value || typeof value !== "object") return false;
  const {design,layout,palette} = value;
  const maxLayout = ["folio","pebble","island"].includes(design) ? 2 : ["prism","studio"].includes(design) ? 0 : 1;
  return retiredDesigns.has(design) && Number.isInteger(layout) && layout >= 0 && layout <= maxLayout
    && Number.isInteger(palette) && palette >= 0 && palette <= (design === "pebble" ? 3 : 2);
}

/** Upgrade removed layouts without losing a saved finalist's color choice. */
export function getAppearanceMigration(value) {
  if (isRetiredAppearance(value)) return curatedDefault;
  if (!value || typeof value !== "object") return undefined;
  const {design,layout,palette} = value;
  const world = mainWorlds.find(world => world.id === design);
  if (world && [1,2].includes(layout) && Number.isInteger(palette) && palette >= 0 && palette < world.themes.length) {
    return {design,layout:0,palette};
  }
}
/** @type {Readonly<Appearance>} */
export const defaultAppearance = Object.freeze({design:"classic",layout:0,palette:0});

/** @param {unknown} value @returns {value is Appearance} */
export function isAppearance(value) {
  if (!value || typeof value !== "object") return false;
  const {design,layout,palette} = value;
  if (design === "classic") return layout === 0 && palette === 0;
  const world = designWorlds.find(world => world.id === design);
  return Boolean(world && Number.isInteger(layout) && layout >= 0 && layout < world.layouts.length
    && Number.isInteger(palette) && palette >= 0 && palette < world.themes.length);
}

/** @param {Appearance} appearance */
export const getWorld = appearance => designWorlds.find(world => world.id === appearance.design);

/** @param {string} color */
function luminance(color) {
  const channels = color.slice(1).match(/../g).map(channel => parseInt(channel,16)/255)
    .map(channel => channel <= .04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4);
  return channels[0]*.2126 + channels[1]*.7152 + channels[2]*.0722;
}

/** @param {Appearance} appearance */
export function appearanceTokens(appearance) {
  const world = getWorld(appearance);
  if (!world) return {};
  const t = world.themes[appearance.palette];
  const contrast = (Math.max(luminance(t.accent),luminance(t.bg))+.05)/(Math.min(luminance(t.accent),luminance(t.bg))+.05);
  return {
    "--bg":t.bg,"--panel":t.panel,"--fg":t.fg,"--muted":t.muted,"--line":t.line,
    "--accent":t.accent,"--on":t.on,"--soft":t.soft,"--scheme":t.scheme,
    "--text":t.fg,"--page-color":t.bg,"--glass-fill":t.panel,"--glass-border":t.line,
    "--button-fill":t.soft,"--button-fill-hover":t.panel,"--accent-fill":t.accent,
    "--accent-fill-hover":t.accent,"--accent-text":t.on,"--pink-text":contrast >= 4.5 ? t.accent : t.fg,
    "--fix-text":t.fg,"--field-bg":t.bg,"--field-border":t.muted,"--code-bg":t.bg,
    "--solid-fill":t.panel,"--dialog-bg":t.panel,"--tooltip-fill":t.fg,"--tooltip-text":t.bg,
    "--success-text":t.fg,"--danger-text":t.scheme === "light" ? "#a71939" : "#ff9eb1",
    "--danger-fill":t.scheme === "light" ? "#fce8ec" : "#35171f",
  };
}

const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const paths = {
  arrow:'<path d="M5 19 19 5M6 5h13v13"/>',
  queue:'<rect x="4" y="6" width="16" height="15" rx="2"/><path d="M7 3h10M8 11h8m-8 5h5"/>',
  gear:'<path d="M9.94 4.89 10.5 2.52h3l.56 2.37 1.5.63 2.08-1.29 2.13 2.13-1.29 2.08.63 1.5 2.37.56v3l-2.37.56-.63 1.5 1.29 2.08-2.13 2.13-2.08-1.29-1.5.63-.56 2.37h-3l-.56-2.37-1.5-.63-2.08 1.29-2.13-2.13 1.29-2.08-.63-1.5-2.37-.56v-3l2.37-.56.63-1.5-1.29-2.08 2.13-2.13 2.08 1.29Z"/><circle cx="12" cy="12" r="3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
const target = '<span class="target" aria-hidden="true"></span>';
const sendName = "Send Queue To Agent";

export function recordsHTML(items, loading = false, error = "") {
  if (error) return `<li>${escapeHTML(error)}</li>`;
  if (loading) return '<li>Loading your Queue…</li>';
  if (!items.length) return '<li>No fixes yet. Pin something worth improving.</li>';
  return items.slice(0,10).map((item,index) => `<li><span>${String(index+1).padStart(2,"0")}</span><span>${escapeHTML(item.text)}</span><b>${escapeHTML(item.type)}</b></li>`).join("");
}

export function renderDesign(appearance, context) {
  const world = getWorld(appearance);
  if (!world) return "";
  const palette = () => world.themes[appearance.palette];
  const logo = () => `<img class="logo brand-logo" src="pinbox-logo-${palette().scheme === "light" ? "light" : "dark"}.png" alt="Pinpoint" width="104" height="25">`;
  const gear = () => `<button class="icon-btn" type="button" data-action="settings" aria-label="Settings">${icon("gear")}</button>`;
  const n = () => context.mode === "ready" ? context.count > 99 ? "99+" : String(context.count) : "?";
  const pad = () => context.mode === "ready" ? context.count > 99 ? "99+" : String(context.count).padStart(2,"0") : "?";
  const key = (text = context.shortcut) => `<span class="key" aria-hidden="true">${escapeHTML(text)}</span>`;
  const live = () => `<div class="agent-connection"><button id="connection-indicator" class="live" type="button" data-action="connection" aria-describedby="connection-help"><span id="connection-status" role="status" aria-live="polite">${context.mode === "ready" ? "Agent Connected" : context.mode === "checking" ? "Checking…" : "Agent Offline"}</span></button><p id="connection-help" role="tooltip">${escapeHTML(context.guidance)}</p></div>`;
  const queue = (_world, content, cls = "plain") => `<button class="${cls}" type="button" data-action="queue" aria-label="Queue (${context.mode === "ready" ? context.count : "?"} fixes)" title="${context.mode === "ready" ? `${context.count} fixes in Queue` : "Queue count unavailable"}">${content || `${icon("queue")}Queue <b>${n()}</b>`}</button>`;
  const pin = (content = `${target}Select Element`, cls = "cta", label = "Select Element") => `<button class="${cls}" type="button" data-action="pin" aria-label="${escapeHTML(label)}">${content}</button>`;
  const send = (_world, content = `${sendName} ${icon("arrow")}`, cls = "cta") => `<button class="${cls}" type="button" data-action="send" aria-label="${sendName}" title="${sendName}"${context.mode !== "ready" || !context.count ? " disabled" : ""}>${content}</button>`;
  const fixes = () => `<ul class="mini-fixes" data-records>${recordsHTML(context.fixes,context.loadingRecords,context.recordsError)}</ul>`;
  const compact = () => `<header class="reference-header">${world.id === "relay" ? '<div class="reference-manifest"><span>PINPOINT</span><small>OPEN MANIFEST</small></div>' : logo()}${gear()}</header><div class="reference-summary">${queue(null,`<strong class="${context.mode === "ready" && context.count > 99 ? "is-capped" : ""}">${pad()}</strong><span>in your<br>Queue</span>`,"reference-count")}<div class="reference-context">${live()}<span class="project" title="${escapeHTML(`${context.host} — ${context.pageTitle}`)}"><span class="reference-host">${escapeHTML(context.host)}</span></span></div></div><div class="reference-actions">${pin(`${icon("plus")}<span>Add Pin</span>`,"cta reference-pin pinpoint-action pinpoint-pin","Add Pin")}${send(null,`${icon("arrow")}<span>${sendName}</span>`,"cta reference-send pinpoint-action pinpoint-send")}</div>`;
  const layouts = {
  "vector-a": compact,
  "relay-a": compact,
  "flux-a": world => `<header class="p-head">${logo(world)}${live(world)}${gear()}</header><h3 class="p-title">Right there.</h3><p class="p-muted">Your eye. Their next edit.</p><div class="flux-dock glass">${pin(`${target}<span>Pin</span>`,"")}${queue(world,`${icon("queue")}<b>${n(world)}</b>`,"")}${send(world,icon("arrow"),"")}</div>`,
  "flux-b": world => `<header class="p-head">${logo(world)}${gear()}</header><div class="flux-orbit">${pin(target,"orb-button glass")}<span class="orb-caption">PIN AN ELEMENT · ⌥⇧P</span></div><footer class="p-foot glass">${queue(world,`${icon("queue")} ${n(world)} in orbit`)}${live(world)}${send(world,icon("arrow"))}</footer>`,
  "flux-c": world => `<header class="p-head">${logo(world)}${live(world)}${gear()}</header><div class="flux-sides"><div class="flux-context" aria-hidden="true"><div></div><strong>Good work.<br>Better details.</strong><span>The little thing</span></div><div class="flux-side-panel glass"><span class="p-meta">YOUR NEXT GOOD CATCH</span><h3 class="p-title">Keep the<br>context.</h3>${pin(`${target}Pin it`)}</div></div><footer class="p-foot">${queue(world,`${icon("queue")}Queue <b>${n(world)}</b>`)}${send(world,undefined,"plain")}</footer>`,
  "quiet-a": world => `<div class="command-search">${icon("search")}<input type="search" data-command-filter placeholder="Find an action…" aria-label="Find an action">${key("esc")}</div><p class="command-section">PINPOINT · ${escapeHTML(context.host).toUpperCase()}</p><div class="command-list">${pin(`${target}<span>Select an element</span>${key("P")}`,"command-row")}${queue(world,`${icon("queue")}<span>Open Queue <b style="margin-left:8px">${n(world)}</b></span>${key("Q")}`,"command-row")}${send(world,`${icon("arrow")}<span>${sendName}</span>${key("↵")}`,"command-row")}</div><footer class="p-foot">${logo(world)}${live(world)}${gear()}</footer>`,
  "quiet-b": world => `<header class="p-head">${logo(world)}${live(world)}${gear()}</header><div class="quiet-segments">${pin("Pin","")}${queue(world,`Queue <b>${n(world)}</b>`,"")}</div><div class="quiet-page" aria-hidden="true"><div></div><strong>Better interfaces.<br>One detail at a time.</strong><div class="quiet-selection">Selected element</div></div><p class="p-meta" style="margin:0 25px 20px">PIN IT. QUEUE IT. FIX IT.</p><footer class="p-foot">${pin(`${target}<span>Select Element</span>`,"plain")}${send(world,icon("arrow"))}</footer>`,
  "quiet-c": world => `<header class="p-head">${logo(world)}${live(world)}${gear()}</header><div class="quiet-bar">${pin(`${target}<span>Pin an element</span>${key()}`,"")}${queue(world,`<strong>${n(world)}</strong><span>Queue</span>`,"queue-square")}</div><footer class="p-foot"><span class="p-meta">PIN IT. QUEUE IT. FIX IT.</span>${send(world,undefined,"plain")}</footer>`,
};
  Object.assign(layouts, {
    "circuit-a": () => `<header class="p-head">${logo()}${live()}${gear()}</header><div class="circuit-path"><svg class="circuit-wire" viewBox="0 0 330 300" aria-hidden="true"><path d="M80 68v64q0 26 26 26h132q26 0 26 26v28q0 26-26 26H102"/></svg><span class="circuit-step step-one">01 / NOTICE</span>${pin(`${target}<strong>Pin it.</strong>`,"circuit-pin")}<span class="circuit-step step-two">02 / COLLECT</span>${queue(world,`<strong>${pad()}</strong><span>in your<br>Queue</span>${icon("chevron")}`,"circuit-queue")}<span class="circuit-step step-three">03 / HAND OFF</span>${send(world,undefined,"circuit-send")}</div><p class="circuit-caption">Your eye. One connected workflow.</p>`,
    "duet-a": () => `<header class="p-head">${logo()}${live()}${gear()}</header><div class="duet-front"><p class="p-meta">ONE GOOD CATCH AT A TIME.</p><h3>The little<br>thing that<br><em>matters.</em></h3>${pin(`${target}<span>Pin an element</span>${icon("plus")}`,"duet-pin")}${queue(world,`<span>Turn to your Queue</span><strong>${pad()}</strong>${icon("chevron")}`,"duet-tab")}</div><div class="duet-back" hidden><div class="duet-review-head"><button class="plain" data-action="return" type="button">← Back to pinning</button><button class="plain" data-action="full-queue" type="button">Full Queue ↗</button></div><h3>Your good catches. <span>${pad()}</span></h3><ul class="mini-fixes" data-records>${recordsHTML(context.fixes,context.loadingRecords,context.recordsError)}</ul>${send(world)}</div>`,
  });
  Object.assign(layouts, layoutsTwo({context,logo,gear,live,pin,queue,send,pad,n,key,icon,target,fixes,sendName,escapeHTML}));
  Object.assign(layouts, pinLayouts({context,logo,gear,live,pin,queue,send,pad,n,key,icon,sendName,escapeHTML}));
  const letter = String.fromCharCode(97+appearance.layout);
  const layout = world.layouts[appearance.layout];
  return `<div class="p ${world.id}-${letter}${pinWorlds.includes(world) ? " pin-world" : ""}${mainWorlds.includes(world) ? " reference-popup" : ""}" data-world="${world.id}" data-mode="${context.mode}" style="width:${layout.w}px;min-height:${layout.h}px;height:${layout.h}px">${layouts[`${world.id}-${letter}`](world)}</div><span class="design-sr" id="queue-label"></span><p id="shortcut-hint" class="design-sr"></p><p id="message" role="status" aria-live="polite"></p>`;
}
