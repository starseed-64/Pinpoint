/** @typedef {{design:string, layout:number, palette:number}} Appearance */
/** @typedef {{name:string,retired?:boolean,replacedBy?:number,bg:string,panel:string,fg:string,muted:string,line:string,accent:string,on:string,soft:string,scheme:string}} Palette */
/** @typedef {{id:string,number:string,name:string,position:string,intro:string,typography:string,geometry:string,hierarchy:string,strongest:string,risk:string,themes:Palette[],layouts:{name:string,w:number,h:number,fluid?:boolean,description:string,tradeoff:string,records?:boolean}[]}} World */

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
      { retired:true, replacedBy:0, name:"Velvet / Pink", bg:"#231723", panel:"#302031", fg:"#fff2fc", muted:"#d1b3ca", line:"#65435d", accent:"#ff83cf", on:"#3d102b", soft:"#45283e", scheme:"dark" },
      { name:"Porcelain", bg:"#f4f3f6", panel:"#ffffff", fg:"#24212d", muted:"#6c6071", line:"#cec8d5", accent:"#a80068", on:"#ffffff", soft:"#eadfe8", scheme:"light" },
    ],
    layouts: [
      { name:"The compact", w:380, h:234, description:"Wordmark and gear on top. Queue count on the left, live connection and page on the right, with Add Pin and Send Queue To Agent beneath.", tradeoff:"No recent-fix list in the popup. Click the count to review every fix in the full Queue." },
    ],
  },
  {
    id:"relay", number:"02", name:"Relay", position:"Same clear layout. A sharper green personality.",
    intro:"The green finalist brings the open-manifest reference into the same compact composition as Vector. Acid green, monospace figures, a small manifest masthead, and dark dispatch controls give it a distinct voice.",
    typography:"Monospace, slashed-zero numerals, and bold uppercase action labels.",
    geometry:"The same 24px rounded shell and two-column grid, with firmer green-theme controls and an inset keyline.",
    hierarchy:"Batch count and context share one row. Capture and handoff share the next. The entire Queue remains one click away.",
    strongest:"Preserves the green reference's unmistakable character without the tall list or oversized footprint.",
    risk:"Uppercase monospace labels need room. Both action targets retain comfortable padding and visible focus.",
    feeling:"Purposeful, technical, confident", best:"Batch-first developer workflows", compromise:"More demanding visual density", start:"B / Concrete–Orange",
    themes:[
      { name:"Chalk / Green", bg:"#edf1dc", panel:"#f8fce8", fg:"#23311c", muted:"#57644b", line:"#b2bea0", accent:"#2a4222", on:"#f3fbdc", soft:"#dde6c9", scheme:"light" },
      { retired:true, replacedBy:3, name:"Night / Acid", bg:"#151d15", panel:"#202b1c", fg:"#f1f8df", muted:"#b5c5a1", line:"#50613f", accent:"#e7f967", on:"#202b12", soft:"#303e25", scheme:"dark" },
      { retired:true, replacedBy:0, name:"Acid / Ink", bg:"#eff767", panel:"#f8fbb5", fg:"#20271c", muted:"#586133", line:"#9ca34a", accent:"#20271c", on:"#f6f9c4", soft:"#d5df55", scheme:"light" },
      { name:"Phosphor", bg:"#060b07", panel:"#0c150d", fg:"#b8ffc9", muted:"#72c487", line:"#1f4a2a", accent:"#39ff6a", on:"#031006", soft:"#10241a", scheme:"dark" },
    ],
    layouts:[
      { name:"The compact", w:380, h:234, description:"The same reference layout as Vector, with an open-manifest masthead, monospace Queue count, live page context, and two dispatch controls.", tradeoff:"The recent-fix list moves out of the popup. Open the Queue from the large count to review the full batch." },
    ],
  },
  {
    id:"tally", number:"03", name:"Tally", position:"One big number. Two clearly different actions.",
    intro:"A count-first popup: the Queue number is the hero, the wordmark and settings frame it, and two full-width actions finish the surface. Five Send Queue To Agent button styles make it obvious which action captures and which one hands off.",
    typography:"System sans with a very large, light, tabular count and compact, bold action labels.",
    geometry:"A 24px rounded shell, softly rounded full-width controls, and a centered column with generous air around the count.",
    hierarchy:"The count opens the Queue. Add new Element captures. Send Queue To Agent is styled differently from capture, so the two never read as the same button.",
    strongest:"The clearest hierarchy of the three: the size of the Queue is visible from across the room, and the two actions can no longer be confused.",
    risk:"Without the recent-fix list, the count carries the Queue. Its hover, tooltip, and keyboard focus keep it discoverable as the way into the full Queue.",
    themes:[
      { name:"Ink / Hot Pink", bg:"#121217", panel:"#1c1b24", fg:"#f6f5fb", muted:"#a9a6bb", line:"#3a3846", accent:"#ff0aa8", on:"#18030f", soft:"#2d1a31", scheme:"dark" },
      { name:"Paper / Pink", bg:"#f8f5f9", panel:"#ffffff", fg:"#1e1a24", muted:"#665e70", line:"#d5ccdb", accent:"#c4007f", on:"#ffffff", soft:"#f5dceb", scheme:"light" },
      { retired:true, replacedBy:0, name:"Graphite / Lime", bg:"#121411", panel:"#1c211a", fg:"#f3f8ec", muted:"#b0bba5", line:"#3a4433", accent:"#c8ff3d", on:"#162000", soft:"#27301f", scheme:"dark" },
    ],
    layouts: [
      { name:"Solid pair", w:340, h:322, fluid:true, description:"Both actions share the solid accent fill, exactly as drawn: Add new Element above Send Queue To Agent.", tradeoff:"The two buttons are identical in weight. Only the icon and label tell them apart." },
      { name:"Outline send", w:340, h:322, fluid:true, description:"Add new Element stays solid. Send Queue To Agent becomes an accent outline, so capture is the loud action and handoff the deliberate one.", tradeoff:"The outline is lighter in weight, which suits a step you take once per batch." },
      { name:"Soft send", w:340, h:322, fluid:true, description:"Send Queue To Agent uses a soft accent tint with accent text: related to capture, clearly secondary.", tradeoff:"Quiet and cohesive, but the least emphatic of the five." },
      { name:"Inverse send", w:340, h:322, fluid:true, description:"Send Queue To Agent flips to the page foreground: white on dark, ink on light. It is the strongest contrast to the accent capture button.", tradeoff:"Neutral and bold. It reads as the final step and ignores the brand color." },
      { name:"Panel send", w:340, h:322, fluid:true, description:"Send Queue To Agent sits on a raised panel with a hairline border and a small accent arrow badge.", tradeoff:"The most refined option. The badge carries the color, so the label stays calm." },
    ],
  },
  {
    id:"minimal", number:"04", name:"Minimal", position:"The number on the left. Two actions on the right.",
    intro:"A calm, balanced composition: the Queue count and its status on the left, a stack of two full-width actions on the right, and the shortcut as a quiet footnote.",
    typography:"System sans with a very large, light, tabular count and compact, bold action labels.",
    geometry:"The shared 24px shell, softly rounded 14px controls, and a two-column body that leaves generous room around the count.",
    hierarchy:"The count opens the Queue. Add Pin captures an element. Send Queue To Agent hands the batch over, directly beneath it.",
    strongest:"The most balanced use of a wide popup: everything is visible at once with no empty gutters.",
    risk:"Two stacked buttons make the right column the visual weight of the popup; the count must stay large enough to lead.",
    themes:[
      { name:"Ink / Hot Pink", bg:"#121217", panel:"#1c1b24", fg:"#f6f5fb", muted:"#a9a6bb", line:"#3a3846", accent:"#f02aa6", on:"#18030f", soft:"#2d1a31", scheme:"dark" },
      { name:"Paper / Pink", bg:"#f8f5f9", panel:"#ffffff", fg:"#1e1a24", muted:"#665e70", line:"#d5ccdb", accent:"#c4007f", on:"#ffffff", soft:"#f5dceb", scheme:"light" },
      { retired:true, replacedBy:0, name:"Slate / Mint", bg:"#10151a", panel:"#19212a", fg:"#eef5f7", muted:"#9fb0ba", line:"#33424d", accent:"#5eead4", on:"#06231f", soft:"#1f2e36", scheme:"dark" },
    ],
    layouts: [
      { name:"Count and stack", w:380, h:236, fluid:true, description:"Logo and gear on top. The Queue count and status on the left, Add Pin above Send Queue To Agent on the right, and the shortcut beneath.", tradeoff:"No recent-fix list in the popup. Click the count to review every fix in the full Queue." },
    ],
  },
];

export const designWorlds = originalWorlds;
export const mainAppearances = Object.freeze([
  Object.freeze({design:"vector",layout:0,palette:0}),
  Object.freeze({design:"relay",layout:0,palette:3}),
  Object.freeze({design:"tally",layout:0,palette:0}),
  Object.freeze({design:"minimal",layout:0,palette:0}),
]);
export const mainWorlds = designWorlds.filter(world => mainAppearances.some(appearance => appearance.design === world.id));
export const curatedDefault = mainAppearances[0];
const retiredDesigns = new Set(["folio","pebble","prism","studio","ticket","island","redline","console","stack","transport","tide","tack","lapel","selvedge","aster","plunger","lodestone","ricochet","pennant","clasp","anchor","punch","crosshair","brooch","bulletin","pivot","holding","meridian","specimen","thread","dot","flux","quiet","circuit","duet","dial","sentence","brutal"]);

/** Recognize removed, previously valid choices without accepting corrupt settings. */
export function isRetiredAppearance(value) {
  if (!value || typeof value !== "object") return false;
  const {design,layout,palette} = value;
  const maxLayout = ["prism","studio"].includes(design) ? 0 : ["folio","pebble","island","meridian","specimen","thread","dot","flux","quiet","dial","sentence","brutal"].includes(design) ? 2 : 1;
  return retiredDesigns.has(design) && Number.isInteger(layout) && layout >= 0 && layout <= maxLayout
    && Number.isInteger(palette) && palette >= 0 && palette <= (design === "pebble" ? 3 : 2);
}

/** Upgrade removed layouts and palettes without losing a saved finalist's color choice.
 * @param {unknown} value
 * @returns {Appearance|undefined}
 */
export function getAppearanceMigration(value) {
  if (isRetiredAppearance(value)) return curatedDefault;
  if (!value || typeof value !== "object") return undefined;
  const {design,layout,palette} = value;
  const world = designWorlds.find(world => world.id === design);
  if (!world || !Number.isInteger(palette) || palette < 0 || palette >= world.themes.length) return undefined;
  const compact = world.layouts.length === 1;
  if (compact && [1,2].includes(layout)) return {design,layout:0,palette:world.themes[palette].retired ? world.themes[palette].replacedBy : palette};
  if (Number.isInteger(layout) && layout >= 0 && layout < world.layouts.length && world.themes[palette].retired) return {design,layout,palette:world.themes[palette].replacedBy};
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
    && Number.isInteger(palette) && palette >= 0 && palette < world.themes.length && !world.themes[palette].retired);
}

/** The palettes people can choose, with their stable indices. */
export const activePalettes = world => world.themes.map((theme,index) => ({theme,index})).filter(({theme}) => !theme.retired);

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
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
const target = '<span class="target" aria-hidden="true"></span>';
const sendName = "Send Queue To Agent";

export function renderDesign(appearance, context) {
  const world = getWorld(appearance);
  if (!world) return "";
  const palette = () => world.themes[appearance.palette];
  const logo = () => `<img class="logo brand-logo" src="pinbox-logo-${palette().scheme === "light" ? "light" : "dark"}.png" alt="Pinpoint" width="104" height="25">`;
  const gear = () => `<button class="icon-btn" type="button" data-action="settings" aria-label="Settings" title="Settings">${icon("gear")}</button>`;
  const n = () => context.mode === "ready" ? context.count > 99 ? "99+" : String(context.count) : "?";
  const pad = () => context.mode === "ready" ? context.count > 99 ? "99+" : String(context.count).padStart(2,"0") : "?";
  const connectionTip = () => context.mode === "ready" ? "Your local Queue is connected to your Agent" : context.guidance;
  // Tally and Minimal stay clean: the status only appears when the Queue needs attention.
  const quietStatus = ["tally","minimal"].includes(world.id) && context.mode !== "offline";
  const live = () => {
    const tip = escapeHTML(connectionTip());
    const label = context.mode === "ready" ? "Agent Connected" : context.mode === "checking" ? "Checking…" : "Agent Offline";
    // A connected agent is only informational; the status becomes a retry button when something is wrong.
    const [open, close] = context.mode === "ready"
      ? [`<span id="connection-indicator" class="live" aria-describedby="connection-help" title="${tip}">`, "</span>"]
      : [`<button id="connection-indicator" class="live" type="button" data-action="connection" aria-describedby="connection-help" title="${tip}">`, "</button>"];
    return `<div class="agent-connection"${quietStatus ? " hidden" : ""}>${open}<span id="connection-status" role="status" aria-live="polite">${label}</span>${close}<p id="connection-help" role="tooltip">${escapeHTML(context.guidance)}</p></div>`;
  };
  const queue = (_world, content, cls = "plain") => `<button class="${cls}" type="button" data-action="queue" aria-label="Queue (${context.mode === "ready" ? context.count : "?"} fixes)" title="${context.mode === "ready" ? `${context.count} fixes in Queue` : "Queue count unavailable"}">${content || `${icon("queue")}Queue <b>${n()}</b>`}</button>`;
  const pin = (content = `${target}Select Element`, cls = "cta", label = "Select Element") => `<button class="${cls}" type="button" data-action="pin" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}">${content}</button>`;
  const send = (_world, content = `${sendName} ${icon("arrow")}`, cls = "cta") => `<button class="${cls}" type="button" data-action="send" aria-label="${sendName}" title="${sendName}"${context.mode !== "ready" || !context.count ? " disabled" : ""}>${content}</button>`;
  const compact = () => `<header class="reference-header">${world.id === "relay" ? '<div class="reference-manifest"><span>PINPOINT</span><small>OPEN MANIFEST</small></div>' : logo()}${gear()}</header><div class="reference-summary">${queue(null,`<strong class="${context.mode === "ready" && context.count > 99 ? "is-capped" : ""}">${pad()}</strong><span>in your<br>Queue</span>`,"reference-count")}<div class="reference-context">${live()}<span class="project" title="${escapeHTML(`${context.host} — ${context.pageTitle}`)}"><span class="reference-host">${escapeHTML(context.pageTitle || context.host)}</span></span></div></div><div class="reference-actions">${pin(`${target}<span>Add Pin</span>`,"cta reference-pin pinpoint-action pinpoint-pin","Add Pin")}${send(null,`${icon("arrow")}<span>${sendName}</span>`,"cta reference-send pinpoint-action pinpoint-send")}</div>`;
  const shortcutLabel = () => /\+/.test(context.shortcut) ? context.shortcut.split("+").map(part => part.trim()).join(" + ") : Array.from(context.shortcut).join(" + ");
  const shortcutLine = cls => `<p class="${cls}">Shortcut: <span>${escapeHTML(shortcutLabel())}</span></p>`;
  const countBody = () => `<strong class="${context.mode === "ready" && context.count > 99 ? "is-capped" : ""}">${pad()}</strong><span>in Queue</span>`;
  const actions = cls => `${pin(`${target}<span>Add Pin</span>`,`cta reference-pin ${cls}-pin pinpoint-action pinpoint-pin`,"Add Pin")}${send(null,`${icon("arrow")}<span>Send Queue</span>`,`cta reference-send ${cls}-send pinpoint-action pinpoint-send`)}`;
  const tally = () => `<header class="reference-header">${logo()}${gear()}</header><div class="tally-summary">${queue(null,countBody(),"reference-count tally-count")}${live()}</div><div class="tally-actions">${actions("tally")}</div>${shortcutLine("tally-shortcut")}`;
  const minimal = () => `<header class="reference-header">${logo()}${gear()}</header><div class="minimal-body"><div class="minimal-summary">${queue(null,countBody(),"reference-count minimal-count")}${live()}</div><div class="minimal-actions">${actions("minimal")}</div></div>${shortcutLine("minimal-shortcut")}`;
  const layouts = {
    "vector-a": compact,
    "relay-a": compact,
    "tally-a": tally, "tally-b": tally, "tally-c": tally, "tally-d": tally, "tally-e": tally,
    "minimal-a": minimal,
  };
  const letter = String.fromCharCode(97+appearance.layout);
  const layout = world.layouts[appearance.layout];
  return `<div class="p ${world.id}-${letter}${mainWorlds.includes(world) ? " reference-popup" : ""}" data-world="${world.id}" data-mode="${context.mode}" data-scheme="${palette().scheme}" style="width:${layout.w}px;min-height:${layout.h}px${layout.fluid ? "" : `;height:${layout.h}px`}">${layouts[`${world.id}-${letter}`](world)}</div><span class="design-sr" id="queue-label"></span><p id="shortcut-hint" class="design-sr"></p><p id="message" role="status" aria-live="polite"></p>`;
}
