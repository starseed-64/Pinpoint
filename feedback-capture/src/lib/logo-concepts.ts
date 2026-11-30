export type LogoMode = "dark" | "light" | "mono";
export type LogoVariant = "lockup" | "mark";
type Lettering = "round" | "square" | "fine" | "slant" | "wide";

export interface LogoConcept {
  id: string;
  name: string;
  idea: string;
  detail: string;
  fits: string;
  caution: string;
  accent: [string, string];
  lettering: Lettering;
  mark: string;
}

const line = (d: string, width = 5) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const solid = (d: string) => `<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`;
const circle = (x: number,y: number,r: number,outline = false) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${outline ? "none" : "currentColor"}"${outline ? ' stroke="currentColor" stroke-width="4"' : ""}/>`;

export const logoConcepts: LogoConcept[] = [
  {
    id:"needle-p",name:"Needle P",lettering:"round",accent:["#ff86cc","#ab176d"],
    idea:"A P that is also a pin. No extra symbol to learn.",
    detail:"The P's stem tapers into a needle; a generous negative-space bowl keeps the letter recognizable.",
    fits:"The strongest all-round masterbrand. Direct, compact, and useful as an extension icon.",
    caution:"The needle must stay blunt enough to survive at 16px.",
    mark:solid("M16 8h19c12 0 19 7 19 17S46 42 35 42H25l-4 16-5-16zm10 9v16h9c6 0 9-3 9-8s-3-8-9-8z"),
  },
  {
    id:"point-of-entry",name:"Point of Entry",lettering:"square",accent:["#a8c9ff","#3159a3"],
    idea:"A map pin resolves into a precise, square UI selection.",
    detail:"A familiar location silhouette contains a square aperture instead of a generic map dot.",
    fits:"Meridian and the promise of element-specific feedback.",
    caution:"The square aperture, rather than a round hole, is the distinctive part to protect.",
    mark:solid("M32 5C17 5 8 15 8 28c0 14 24 31 24 31s24-17 24-31C56 15 47 5 32 5zm-8 15h16v16H24z"),
  },
  {
    id:"pin-ligature",name:"Pin Ligature",lettering:"slant",accent:["#e1c0ff","#714096"],
    idea:"A lowercase p and a needle share one continuous gesture.",
    detail:"An open loop turns into a descending pin stem. The slight lean suggests a pin being placed.",
    fits:"A flowing, approachable wordmark with a recognizable standalone shorthand.",
    caution:"At small sizes the open bowl must not close up.",
    mark:line("M19 54V18h15c11 0 17 6 17 15s-6 15-17 15H20",8)+line("M19 48v10",4),
  },
  {
    id:"the-tack",name:"The Tack",lettering:"round",accent:["#ffc0a0","#a64425"],
    idea:"The purest thumbtack, reduced to three confident parts.",
    detail:"A rounded cap, flared shoulder, and long needle. The cap reads even before the whole object does.",
    fits:"A friendly product that should explain 'pin it' instantly.",
    caution:"Most literal territory; the proportions must do the branding.",
    mark:solid("M17 8h30v9h-5l-3 17 9 8v5H16v-5l9-8-3-17h-5zm12 42h6l-3 12z"),
  },
  {
    id:"offset-pins",name:"Offset Pins",lettering:"square",accent:["#c5ed97","#466324"],
    idea:"Two pins become one batch.",
    detail:"An offset pair makes collection visible without drawing a tray, list, or inbox.",
    fits:"Relay and the batch-queue differentiator.",
    caution:"Use the single front pin below 24px if a future optical master is made.",
    mark:line("M9 10h22m-17 0 2 17-8 7h27M22 35v17",4)+solid("M31 13h23v8h-4l-2 14 8 7v5H29v-5l8-7-2-14h-4zm8 37h6l-3 11z"),
  },
  {
    id:"pinned-dot",name:"Pinned Dot",lettering:"round",accent:["#ff8bcf","#aa246e"],
    idea:"Pinpoint as one round pin head and one exact point.",
    detail:"A large circular head tapers to a single vertical needle; an emphatic dot anchors the wordmark.",
    fits:"Dot, minimal interfaces, and tiny extension icons.",
    caution:"Do not add rings or small highlights; the economy is the idea.",
    mark:circle(32,23,17)+solid("M27 38h10l-5 23z"),
  },
  {
    id:"safety-loop",name:"Safety Loop",lettering:"fine",accent:["#c4d9ec","#42627d"],
    idea:"A safety pin holds loose feedback together.",
    detail:"One open loop and a sharp return form an elegant piece of small-scale engineering.",
    fits:"Quiet and a calm, crafted developer utility.",
    caution:"The loop is intentionally open; avoid reducing the stroke below the supplied weight.",
    mark:line("M44 13 19 39c-9 10-1 22 9 16l24-24c8-9 1-20-8-18L16 43",5)+solid("m12 46 12-6-4 12z"),
  },
  {
    id:"pin-in-frame",name:"Pin in Frame",lettering:"square",accent:["#94e4ea","#126a78"],
    idea:"A pin belongs to an element, not an anonymous screenshot.",
    detail:"Four selection corners surround a small pin. The center stays open and very legible.",
    fits:"Vector, Circuit, and the actual picker interaction.",
    caution:"The pin stays primary; the frame is not a scanner or camera promise.",
    mark:line("M7 23V9h14m22 0h14v14m0 18v14H43m-22 0H7V41",4)+solid("M23 15h18v7h-3l-2 12 7 6v4H21v-4l7-6-2-12h-3zm6 32h6l-3 12z"),
  },
  {
    id:"cursor-tack",name:"Cursor Tack",lettering:"slant",accent:["#b5caff","#405ab1"],
    idea:"A cursor that lands like a pin.",
    detail:"A pointer silhouette gets a broad pin head; the negative-space notch preserves the click gesture.",
    fits:"A browser-native, capture-first identity.",
    caution:"The cursor association is deliberate; avoid adding another pointer beside it.",
    mark:solid("M12 6 56 33 37 37 29 57 12 6zm10 17 9 23 4-15 13-1z")+line("M14 9 7 16",5),
  },
  {
    id:"pin-thread",name:"Pin & Thread",lettering:"fine",accent:["#e7c2a0","#8e4f2e"],
    idea:"One fine pin ties several observations into a conversation.",
    detail:"A needle passes through a continuous open thread; the loop is generous rather than ornamental.",
    fits:"Thread and a more editorial, thoughtful identity.",
    caution:"The symbol has more detail than Needle P; test the extension icon at actual size.",
    mark:line("M8 43c10 15 41 13 43-5 2-17-20-19-24-9-3 9 10 13 17 5",4)+line("M36 8 18 55",5)+circle(38,7,5),
  },
  {
    id:"paper-pierce",name:"Paper Pierce",lettering:"wide",accent:["#f2d69a","#795b26"],
    idea:"A pinned note, folded down to a single silhouette.",
    detail:"A punctured corner and folded edge make the note feel attached without becoming a document icon.",
    fits:"Specimen and contextual feedback collected with care.",
    caution:"The pin and fold must stay separated at small sizes.",
    mark:solid("M10 15h33l12 12v30H10zm8 8v26h29V31H36v-8z")+line("m20 9 12 17m-4-22 10 9",5),
  },
  {
    id:"twin-p",name:"Twin P",lettering:"square",accent:["#bce3c7","#336845"],
    idea:"Pin + point. Two P's, one exact axis.",
    detail:"Mirrored P-like loops share a descending needle, giving the name an architectural monogram.",
    fits:"A mature standalone symbol with strong app-icon potential.",
    caution:"The double-P reading is secondary; the shared pin must remain obvious.",
    mark:line("M32 57V11H20C5 11 5 32 20 32h24c15 0 15-21 0-21H32",7)+solid("m28 50 8 0-4 12z"),
  },
  {
    id:"proof-pin",name:"Proof Pin",lettering:"round",accent:["#c8eeac","#466d31"],
    idea:"The cap of a pin is also a tiny proofing tick.",
    detail:"A broad check-like pin head becomes a needle. It represents a useful observation, not an automatically completed fix.",
    fits:"A confident, progress-oriented identity with a human tone.",
    caution:"Marketing must not imply that collecting a fix already implements it.",
    mark:line("m10 24 14 13L51 9",9)+solid("M28 34h10l-5 28z"),
  },
  {
    id:"waypoint-flag",name:"Waypoint Flag",lettering:"slant",accent:["#f2bd9a","#9c492c"],
    idea:"A flag pin marks the thing worth returning to.",
    detail:"A clean pennant becomes the bowl of a P; its pole ends as the point.",
    fits:"Meridian with a more typographic, less literal map identity.",
    caution:"Keep the flag flat; fabric effects weaken the small silhouette.",
    mark:solid("M14 5h8v3h32L43 22l11 14H22v15l-4 11-4-11zm8 11v12h17l-5-6 5-6z"),
  },
  {
    id:"pin-orbit",name:"Pin Orbit",lettering:"fine",accent:["#d2beff","#7150aa"],
    idea:"Several details orbit one fixed pin.",
    detail:"An angled orbital ring wraps a central pin head; the point is the stable reference.",
    fits:"Flux and an airy, spatial brand language.",
    caution:"The orbit is abstract context, not a syncing or AI-processing indicator.",
    mark:'<ellipse cx="32" cy="31" rx="26" ry="12" transform="rotate(-32 32 31)" fill="none" stroke="currentColor" stroke-width="4"/>'+circle(32,22,10)+solid("M28 33h8l-4 27z"),
  },
  {
    id:"registration",name:"Registration",lettering:"wide",accent:["#93dcf8","#196783"],
    idea:"A pin lands at the meeting of two precise guides.",
    detail:"Four bold registration ticks locate one circular pin head and its short needle.",
    fits:"Vector and a precise, minimal developer-tool mark.",
    caution:"Do not shrink the central pin to a decorative crosshair dot.",
    mark:line("M5 31h9m36 0h9M32 5v8m0 38v8",5)+circle(32,29,11)+solid("M28 40h8l-4 15z"),
  },
  {
    id:"pinned-reply",name:"Pinned Reply",lettering:"round",accent:["#f2b1d0","#9a2c65"],
    idea:"The pin's head is a conversation.",
    detail:"A compact speech aperture sits inside a pin cap: point at something, then tell the agent why.",
    fits:"Sentence and feedback-led storytelling.",
    caution:"The speech shape is inside the pin, not another floating chat bubble.",
    mark:solid("M15 8h34v27H37l-5 26-5-26H15zm8 8v11h6v6l7-6h5V16z"),
  },
  {
    id:"keystone",name:"Keystone",lettering:"square",accent:["#f0d788","#786024"],
    idea:"The little pin that holds a larger system together.",
    detail:"An engineered pin slots into a notched bracket. Flat, strong, and distinctly tool-like.",
    fits:"Brutal, Relay, and a more industrial Pinpoint.",
    caution:"Avoid bevels and metal textures; negative space is the mechanism.",
    mark:solid("M7 20h13v9h-4v18h32V29h-4v-9h13v36H7zM24 7h16v9h-4v20l-4 9-4-9V16h-4z"),
  },
  {
    id:"pinpoint-knot",name:"Pinpoint Knot",lettering:"fine",accent:["#b9d1ff","#3a61a0"],
    idea:"Two loops meet at a pin's fixed point.",
    detail:"A continuous loop suggests gathering context; the needle gives the abstract knot a literal anchor.",
    fits:"Duet and the relationship between pinning and reviewing.",
    caution:"Do not add more loops. It should never read as a generic AI sparkle.",
    mark:line("M32 33C10 8 3 28 16 39c7 6 16-6 16-6s10-24 19-17c16 12-1 36-19 17",5)+solid("M29 36h6l-3 26z"),
  },
  {
    id:"the-pin-i",name:"The Pin-i",lettering:"round",accent:["#ff86cc","#ab176d"],
    idea:"The name becomes the symbol: the i is a pin.",
    detail:"A pin-headed stem sits inside the wordmark rhythm. The standalone icon pairs it with a compact p.",
    fits:"A wordmark-first identity and a very small, memorable browser icon.",
    caution:"Preserve the dot/stem spacing; a cramped i loses the pin analogy.",
    mark:line("M10 55V24h10c14 0 14 20 0 20H10",6)+circle(47,15,8)+solid("M43 28h8l-4 31z"),
  },
];

const glyphs = {
  P:{width:35,d:"M5 54V10h14c20 0 20 25 0 25H5"},
  i:{width:14,d:"M7 29v25"},
  n:{width:33,d:"M5 54V29m0 12c0-17 23-17 23 0v13"},
  p:{width:35,d:"M5 68V29m0 12c0-18 25-18 25 0s-25 18-25 0"},
  o:{width:35,d:"M30 41c0-18-25-18-25 0s25 18 25 0"},
  t:{width:25,d:"M11 17v29q0 12 10 7M3 30h19"},
};

function lettering(concept: LogoConcept,ink: string,accent: string) {
  let x = 4;
  const width = concept.lettering === "fine" ? 4.2 : concept.lettering === "square" ? 7 : 6;
  const gap = concept.lettering === "wide" ? 7 : 2;
  const cap = concept.lettering === "square" ? "square" : "round";
  const letters = [..."Pinpoint"].map((char,index) => {
    const glyph = glyphs[char as keyof typeof glyphs];
    const color = concept.id === "the-pin-i" && char === "i" ? accent : ink;
    const dot = char === "i" ? concept.id === "the-pin-i"
      ? `<path d="M1 14h12v5H9L7 25l-2-6H1z" fill="${accent}" stroke="none"/>`
      : `<circle cx="7" cy="16" r="${width/2+1}" fill="${color}" stroke="none"/>` : "";
    const item = `<g transform="translate(${x} 0)" data-letter="${index}">${dot}<path d="${glyph.d}" stroke="${color}"/></g>`;
    x += glyph.width+gap;
    return item;
  }).join("");
  return {svg:`<g fill="none" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"${concept.lettering === "slant" ? ' transform="translate(9 0) skewX(-8)"' : ""}>${letters}</g>`,width:x+8};
}

export function logoSVG(concept: LogoConcept,mode: LogoMode = "dark",variant: LogoVariant = "lockup") {
  const ink = mode === "dark" ? "#f7f3f5" : "#242128";
  const accent = mode === "mono" ? ink : concept.accent[mode === "dark" ? 0 : 1];
  const mark = `<g color="${accent}">${concept.mark}</g>`;
  const word = lettering(concept,ink,accent);
  const width = variant === "mark" ? 64 : 116+word.width*1.35+22;
  const height = variant === "mark" ? 64 : 128;
  const body = variant === "mark" ? mark : `<g transform="translate(18 24) scale(1.15)">${mark}</g><g transform="translate(116 18) scale(1.35)">${word.svg}</g>`;
  const label = `Pinpoint — ${concept.name}`.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[char]!));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>`;
}
