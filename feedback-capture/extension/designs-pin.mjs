/** @typedef {import("./designs.mjs").World} World */

/** @type {World[]} */
export const pinWorlds = [
  {
    id:"meridian", number:"22", name:"Meridian", position:"Put the fix on the map.",
    intro:"A cartographic interface for finding the exact place that needs attention. Contours, a location pin, and a compact map legend replace the dashboard metaphor.",
    typography:"Crisp sans for actions; spaced monospace for the map legend.",
    geometry:"Contour lines, a generous teardrop pin, and a useful legend. No invented latitude or longitude.",
    hierarchy:"The map pin selects an element. The legend opens the Queue. The route ends at handoff.",
    strongest:"Connects Pinpoint's name to locating a specific UI detail, not taking an anonymous screenshot.",
    risk:"The map is a metaphor, not the user's location. Contours are decorative and never request geolocation.",
    themes:[
      {name:"Night atlas",bg:"#0f2427",panel:"#18373a",fg:"#edf8ed",muted:"#a8c9bc",line:"#3e6662",accent:"#c6ef98",on:"#203316",soft:"#264b46",scheme:"dark"},
      {name:"Day atlas",bg:"#eef1e1",panel:"#fcfff4",fg:"#24372e",muted:"#506452",line:"#b5c6ae",accent:"#285d49",on:"#ffffff",soft:"#dce7cf",scheme:"light"},
      {name:"Polar chart",bg:"#e7f2fa",panel:"#fafdff",fg:"#183650",muted:"#4b667a",line:"#acc6d8",accent:"#175e96",on:"#ffffff",soft:"#d2e5f2",scheme:"light"},
    ],
    layouts:[
      {name:"Map marker",w:372,h:418,description:"A contour field with one oversized marker, then a map-legend Queue and handoff.",tradeoff:"A larger, expressive composition. The contours are illustrative."},
      {name:"Route legend",w:440,h:246,description:"An offset marker and a narrow map key divide capture from collection.",tradeoff:"A wide utility surface rather than a miniature map app."},
    ],
  },
  {
    id:"specimen", number:"25", name:"Specimen", position:"A collection of very specific observations.",
    intro:"The care of a specimen archive without the museum dust. One pinned observation, a catalog label, and a drawer-like Queue make the context feel valuable.",
    typography:"Serif display, neutral labels, and narrow catalog-style monospace.",
    geometry:"A specimen mount, a central pin point, and bordered archive drawers.",
    hierarchy:"Make an observation on the mount, review the drawer count, hand off the archive.",
    strongest:"Makes thoughtful, contextual feedback the hero rather than celebrating how many clicks were made.",
    risk:"Catalog styling must not fabricate IDs or observations. The live page and real count are the only data.",
    themes:[
      {name:"Archive night",bg:"#1d2723",panel:"#2a3830",fg:"#f4f4e8",muted:"#b8c6b2",line:"#596e58",accent:"#cfdda2",on:"#293419",soft:"#3a4b39",scheme:"dark"},
      {name:"Archive day",bg:"#ecece0",panel:"#fafbef",fg:"#303d2d",muted:"#53624a",line:"#bdc9ad",accent:"#48613d",on:"#ffffff",soft:"#dee6cd",scheme:"light"},
      {name:"Rose archive",bg:"#30242a",panel:"#423139",fg:"#faeff3",muted:"#cdb8c1",line:"#745666",accent:"#ecb4cc",on:"#3c2130",soft:"#533c49",scheme:"dark"},
    ],
    layouts:[
      {name:"Mounted observation",w:364,h:424,description:"A pin-centered specimen mount and a separate catalog drawer for the Queue.",tradeoff:"No fake specimens; the mount is an invitation to select a real element."},
      {name:"Catalog drawer",w:440,h:260,description:"A compact archive label on the left and a broad capture mount on the right.",tradeoff:"Designed to scan horizontally, not read like a dashboard."},
    ],
  },
  {
    id:"thread", number:"30", name:"Thread", position:"Every pin belongs to the same conversation.",
    intro:"A single thread joins observations without losing their context. A pin becomes a node on a continuous line, and the Queue is the place those threads meet.",
    typography:"Humanist sans, large sentence-case verbs, small numbered steps.",
    geometry:"One continuous rule, circular pin heads, and generous line spacing. No chat bubbles.",
    hierarchy:"Pin at the first node, collect at the next, hand off at the last. The line explains sequence without implying automatic processing.",
    strongest:"A legible, mature brand metaphor for batching contextual feedback.",
    risk:"The sequence is an explanation, not a progress tracker. Handoff always requires a click.",
    themes:[
      {name:"Thread after dark",bg:"#211e2c",panel:"#302b3e",fg:"#f6f0ff",muted:"#c0b5d2",line:"#67577f",accent:"#d1b3ff",on:"#35204e",soft:"#443a56",scheme:"dark"},
      {name:"Thread in daylight",bg:"#f0eaf8",panel:"#fffbff",fg:"#3b2e50",muted:"#655478",line:"#c9b8dd",accent:"#714293",on:"#ffffff",soft:"#e3d6ef",scheme:"light"},
      {name:"Terracotta thread",bg:"#f5e9dd",panel:"#fffbf2",fg:"#493126",muted:"#715343",line:"#d1b59d",accent:"#94452d",on:"#ffffff",soft:"#ebd7c3",scheme:"light"},
    ],
    layouts:[
      {name:"The thread",w:348,h:344,description:"Three generous nodes follow a vertical thread. Each node is one action.",tradeoff:"Very clear sequence; not as compact as a toolbar."},
      {name:"Running stitch",w:460,h:220,description:"A horizontal thread links a pin node, a Queue node, and the final handoff.",tradeoff:"The widest of the line-based directions."},
    ],
  },
  {
    id:"dot", number:"39", name:"Dot", position:"It starts with one little point.",
    intro:"Pinpoint reduced to its smallest possible brand ingredient: a dot. Swiss typographic order, one giant circular pin action, and a completely unambiguous Queue.",
    typography:"Strict grotesk, dramatic scale contrast, no decorative code.",
    geometry:"A circle, a baseline, and a counted set of small points. Almost no boxes.",
    hierarchy:"The one big point is capture. The smaller points represent the real batch. Send is a simple baseline.",
    strongest:"The cleanest possible Pinpoint identity. Recognizable through scale and proportion alone.",
    risk:"Minimalism cannot hide action labels. Every dot control includes readable text.",
    themes:[
      {name:"Night point",bg:"#19191c",panel:"#27272d",fg:"#f7f5fa",muted:"#beb8c8",line:"#5d5568",accent:"#ffacd9",on:"#49152f",soft:"#3b303e",scheme:"dark"},
      {name:"Day point",bg:"#f8eef3",panel:"#fffbfd",fg:"#3d2935",muted:"#6b5162",line:"#d0b5c5",accent:"#a32a6d",on:"#ffffff",soft:"#f0d7e4",scheme:"light"},
      {name:"Cobalt point",bg:"#edf0fa",panel:"#fcfdff",fg:"#253552",muted:"#506182",line:"#b9c6e0",accent:"#365ac4",on:"#ffffff",soft:"#dce3f6",scheme:"light"},
    ],
    layouts:[
      {name:"One point",w:348,h:426,description:"A giant dot is the capture target; small counted points and a Queue label balance it.",tradeoff:"Reduced to the essentials, not reduced hit targets."},
      {name:"Full stop",w:448,h:260,description:"A horizontal typographic statement punctuated by a capture dot and a Queue count.",tradeoff:"The most economical Dot layout, but wider than the original popup."},
    ],
  },
];

/**
 * @typedef {{
 * context:{mode:string,count:number,host:string,pageTitle:string,shortcut:string},
 * logo:()=>string,gear:()=>string,live:()=>string,
 * pin:(content?:string,cls?:string)=>string,
 * queue:(world:unknown,content?:string,cls?:string)=>string,
 * send:(world?:unknown,content?:string,cls?:string)=>string,
 * pad:()=>string,n:()=>string,key:(text?:string)=>string,
 * icon:(name:string)=>string,sendName:string,escapeHTML:(value:unknown)=>string
 * }} PinHelpers
 */

/** @param {PinHelpers} h */
export function pinLayouts(h) {
  const {context,logo,gear,live,pin,queue,send,pad,key,icon,sendName,escapeHTML} = h;
  const pinMark = '<svg class="pin-mark" viewBox="0 0 32 40" aria-hidden="true"><path d="M10 3h12l-2 12 6 6v3H6v-3l6-6z"/><path class="pin-stem" d="M16 24v13"/></svg>';
  const head = () => `<header class="p-head">${logo()}${live()}${gear()}</header>`;
  const caption = text => `<span class="pin-caption">${text}</span>`;
  const title = text => `<h3 class="pin-title">${text}</h3>`;
  const host = () => `<span class="pin-host" title="${escapeHTML(context.pageTitle)}">${escapeHTML(context.host)}</span>`;
  const mark = () => `<span class="pin-stud" aria-hidden="true"></span>`;
  const action = (body,cls) => pin(body,`pin-capture ${cls}`);
  const count = (label = "in your Queue",cls = "") => queue(null,`<strong>${pad()}</strong><span>${label}</span>${icon("chevron")}`,`pin-count ${cls}`);
  const handoff = (cls = "") => send(null,`${sendName}${icon("arrow")}`,`cta pin-send ${cls}`);
  const dots = (total,cls = "") => `<span class="pin-dots ${cls}" aria-hidden="true">${Array.from({length:total},(_,i) => `<i class="${context.mode === "ready" && i < context.count ? "filled" : ""}"></i>`).join("")}</span>`;
  return {
    "meridian-a": () => `${head()}<div class="map-field"><div class="map-contours" aria-hidden="true"></div>${host()}${action(`<span class="map-marker">${pinMark}</span><strong>Pin this spot</strong>${key()}`,"map-capture")}</div><div class="map-legend">${count("pinned in Queue")}${handoff()}</div>`,
    "meridian-b": () => `${head()}<div class="map-route"><div class="map-contours" aria-hidden="true"></div>${action(`<span class="map-marker">${pinMark}</span><strong>Pin a spot</strong>`,"map-capture")}<div class="map-key">${caption("YOUR NEXT DESTINATION")}${host()}${count("fixes on the map")}${handoff()}</div></div>`,
    "specimen-a": () => `${head()}<div class="specimen-mount">${host()}${action(`${mark()}${caption("AN OBSERVATION WORTH KEEPING")}${title("Particular.<br><em>On purpose.</em>")}<span class="pin-invitation">${pinMark}Pin an element</span>`,"specimen-object")}</div><div class="specimen-drawer">${count("observations in Queue")}${handoff()}</div>`,
    "specimen-b": () => `${head()}<div class="specimen-catalog"><div>${caption("PINPOINT / FIELD ARCHIVE")}${host()}${count("observations in Queue")}${handoff()}</div>${action(`${mark()}${title("A good<br><em>eye.</em>")}<span class="pin-invitation">${pinMark}Pin an element</span>`,"specimen-object")}</div>`,
    "thread-a": () => `${head()}<div class="thread-line"><div class="thread-node">${caption("01 / NOTICE")}${action(`${pinMark}<strong>Pin the detail.</strong>${key()}`,"thread-capture")}</div><div class="thread-node">${caption("02 / KEEP THE CONTEXT")}${count("fixes in your Queue")}</div><div class="thread-node">${caption("03 / HAND IT OVER")}${handoff()}</div></div>`,
    "thread-b": () => `${head()}<div class="thread-run"><div class="thread-node">${caption("01 / PIN")}${action(`${pinMark}<strong>Pin it.</strong>`,"thread-capture")}</div><div class="thread-node">${caption("02 / COLLECT")}${count("in Queue")}</div><div class="thread-node">${caption("03 / HAND OFF")}${handoff()}</div></div>`,
    "dot-a": () => `${head()}<div class="dot-composition">${caption("A SMALL POINT. A BETTER INTERFACE.")}${action(`<span class="dot-disc">${pinMark}</span><strong>Pin it.</strong>${key()}`,"dot-capture")}</div><div class="dot-baseline">${dots(5)}${count("in Queue")}${handoff()}</div>`,
    "dot-b": () => `${head()}<div class="dot-stop">${action(`<span class="dot-disc">${pinMark}</span><strong>Pin it.</strong>`,"dot-capture")}<div>${title("One good<br>point.")}${count("in your Queue")}${handoff()}</div></div>`,
  };
}
