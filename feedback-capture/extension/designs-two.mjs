/** @typedef {import("./designs.mjs").World} World */

/** @type {World[]} */
export const worldsTwo = [
  {
    id:"dial", number:"11", name:"Dial", position:"An instrument you can read at a glance.",
    intro:"The Queue becomes something you can see, not just count. A ring of tick marks fills as fixes are collected, so the state of the batch is legible before a single number is read.",
    typography:"Tight sans with large, calm numerals. Labels are short and set small.",
    geometry:"A circular control, a precise tick scale, and one quiet panel for handoff. Every tick maps to one real fix.",
    hierarchy:"The knob is the action. The ring is the status. Handoff sits below, clearly separate from capture.",
    strongest:"Turns the batch into a physical gauge. The product's main idea, collecting before sending, is visible without reading.",
    risk:"Ticks are an overview, not an exact count. The number and an accessible Queue label always carry the real value.",
    themes:[
      {name:"Graphite / Amber",bg:"#15161a",panel:"#1f2127",fg:"#f4f2ec",muted:"#b3b0a8",line:"#3a3d46",accent:"#ffb02e",on:"#2b1a00",soft:"#2c2f38",scheme:"dark"},
      {name:"Ceramic / Cobalt",bg:"#ecebe6",panel:"#f9f8f4",fg:"#1c1d22",muted:"#5d5f68",line:"#c9c8c0",accent:"#2547d0",on:"#ffffff",soft:"#dcdad3",scheme:"light"},
      {name:"Abyss / Aqua",bg:"#0b1c22",panel:"#12292f",fg:"#e9f7f6",muted:"#9fc3c4",line:"#2b4f56",accent:"#4fe3d0",on:"#04302b",soft:"#1b3b42",scheme:"dark"},
    ],
    layouts:[
      {name:"The knob",w:344,h:446,description:"A large circular capture control surrounded by a tick ring. Each lit tick is one fix in your Queue.",tradeoff:"The most expressive layout. Takes more height than a button row, and the ring is decorative at a glance."},
      {name:"Half gauge",w:376,h:364,description:"The Queue is a semicircular gauge with the count at its center. Capture and handoff are full-width rows beneath it.",tradeoff:"Reads fastest of the pair. The gauge is also the Queue button, so its hit area is large."},
    ],
  },
  {
    id:"sentence", number:"13", name:"Sentence", position:"The interface you read, not the one you hunt through.",
    intro:"Instead of arranging buttons, the popup writes a sentence and lets each verb be the control. It explains the workflow in plain language while still being completely actionable.",
    typography:"Large, relaxed text with small, confident pill controls inside it. Almost no other chrome.",
    geometry:"Text first. Pills are inline, rounded, and aligned to the text baseline. Three layout densities.",
    hierarchy:"The sentence order is the workflow: select, collect, hand off. Nothing is hidden behind a menu.",
    strongest:"The clearest first-run experience of any direction. Nobody needs a tutorial for a sentence.",
    risk:"Inline controls can look less like buttons. Pills keep clear fills, borders, and focus rings, and each one is a real button.",
    themes:[
      {name:"Paper / Ink",bg:"#f6f4ee",panel:"#fffdf8",fg:"#1d1f2b",muted:"#62657a",line:"#d4d0c4",accent:"#2a3bff",on:"#ffffff",soft:"#e5e2d8",scheme:"light"},
      {name:"Midnight / Mint",bg:"#0e1014",panel:"#171a21",fg:"#f2f4f7",muted:"#a6adbb",line:"#333845",accent:"#6ef0c0",on:"#05281c",soft:"#232834",scheme:"dark"},
      {name:"Butter / Plum",bg:"#fff0b8",panel:"#fffbe6",fg:"#2b1738",muted:"#6b5575",line:"#e0cf86",accent:"#5a1f8a",on:"#ffffff",soft:"#f3e1a0",scheme:"light"},
    ],
    layouts:[
      {name:"Mad lib",w:360,h:324,description:"One flowing paragraph. The three actions are inline pills inside a large, readable sentence.",tradeoff:"Most distinctive and most legible. Uses more height than a toolbar."},
      {name:"Three lines",w:400,h:312,description:"A typographic table. A large verb on the left, its pill control on the right, repeated for pin, Queue, and send.",tradeoff:"The most scannable. Wider than the current popup."},
      {name:"Whisper",w:392,h:150,description:"A compact, low-contrast sentence for people who have learned the workflow and want it out of the way.",tradeoff:"Smallest sentence layout. Lighter on explanation."},
    ],
  },
  {
    id:"brutal", number:"16", name:"Brutal", position:"Loud on purpose, and still easy to use.",
    intro:"A neo-brutalist take with thick outlines, hard offset shadows, and saturated flat color. The shapes are blunt, the targets are huge, and the pressed state is unmistakable.",
    typography:"Heavy grotesk, tight and uppercase for headlines. Plain sans for labels.",
    geometry:"Thick borders, hard 4px shadows, square-ish corners, and a pressed state that physically moves the control.",
    hierarchy:"Three large, color-coded blocks: pin, Queue, handoff. They are stacked or tiled, never hidden.",
    strongest:"The most memorable at a glance, with the largest, most forgiving targets in the studio.",
    risk:"High-energy styling can feel tiring. The palettes keep text at full contrast and avoid motion entirely.",
    themes:[
      {name:"Pop / Black",bg:"#ffe44d",panel:"#fffdf0",fg:"#111111",muted:"#4a4630",line:"#111111",accent:"#ff4f9a",on:"#111111",soft:"#fff3a8",scheme:"light"},
      {name:"Riot / Night",bg:"#15121f",panel:"#211c31",fg:"#f7f3ff",muted:"#b8b0cf",line:"#f7f3ff",accent:"#b6ff3c",on:"#111a05",soft:"#2d2644",scheme:"dark"},
      {name:"Mint / Violet",bg:"#b8f3d6",panel:"#f0fff8",fg:"#14122b",muted:"#46435f",line:"#14122b",accent:"#6a4cff",on:"#ffffff",soft:"#d6fae9",scheme:"light"},
    ],
    layouts:[
      {name:"Sticker stack",w:344,h:448,description:"A bold headline and three stacked blocks with hard shadows. Pin is the loudest; Queue and handoff follow.",tradeoff:"The loudest layout. It is also the easiest to hit."},
      {name:"Big count",w:408,h:276,description:"A giant square Queue tile on the left and the pin and handoff blocks on the right.",tradeoff:"Makes the batch the hero. Wider than the stacked layout."},
    ],
  },
];

/** @param {any} h shared helper functions from the registry */
export function layoutsTwo(h) {
  const {context,logo,gear,live,pin,queue,send,pad,key,icon,target} = h;
  const ready = () => context.mode === "ready";
  const lit = total => ready() ? Math.min(context.count,total) : 0;
  const ticks = (total,count) => Array.from({length:total},(_,i) => `<i class="${i < count ? "on" : ""}" style="--i:${i}"></i>`).join("");
  return {
    "dial-a": () => `<header class="p-head">${logo()}${live()}${gear()}</header><div class="dial-stage"><div class="dial-ring" aria-hidden="true">${ticks(48,lit(48))}</div>${pin(`${target}<strong>Select Element</strong>${key()}`,"dial-knob")}</div><div class="dial-foot">${queue(null,`<strong>${pad()}</strong><span>in your Queue</span>${icon("chevron")}`,"dial-queue")}${send(null,undefined,"cta dial-send")}</div>`,
    "dial-b": () => `<header class="p-head">${logo()}${live()}${gear()}</header>${queue(null,`<span class="dial-arc" aria-hidden="true">${ticks(41,lit(41))}</span><strong>${pad()}</strong><span class="dial-caption">fixes in your Queue</span>`,"dial-gauge")}<div class="dial-foot">${pin(`${target}<span>Select Element</span>${key()}`)}${send(null,undefined,"cta dial-send")}</div>`,

    "sentence-a": () => `<header class="p-head">${logo()}${live()}${gear()}</header><p class="sentence">First, ${pin(`${target}<span>Select Element</span>`,"pill pill-main")} on any page. Then your ${queue(null,`<b>${pad()}</b> ${context.count === 1 && ready() ? "fix" : "fixes"}`,"pill")} wait in the Queue. When it's time, ${send(null,undefined,"pill pill-main")}</p><p class="sentence-foot">Pin it. Queue it. Fix it. ${key()}</p>`,
    "sentence-b": () => `<header class="p-head">${logo()}${live()}${gear()}</header><div class="sentence-rows"><div><h3>Pin</h3>${pin(`${target}<span>Select Element</span>`,"pill pill-main")}</div><div><h3>Queue</h3>${queue(null,`<b>${pad()}</b> ${context.count === 1 && ready() ? "fix" : "fixes"} ${icon("chevron")}`,"pill")}</div><div><h3>Send</h3>${send(null,undefined,"pill pill-main")}</div></div>`,
    "sentence-c": () => `<header class="p-head">${logo()}${live()}${gear()}</header><p class="sentence sentence-small">${pin(`${target}<span>Select Element</span>`,"pill pill-main")} then ${queue(null,`<b>${pad()}</b> ${context.count === 1 && ready() ? "fix" : "fixes"}`,"pill")} <span class="chain">then ${send(null,undefined,"pill pill-main")}</span></p>`,

    "brutal-a": () => `<header class="p-head">${logo()}${live()}${gear()}</header><h3 class="brutal-title">Pin it.<br>Queue it.<br><mark>Fix it.</mark></h3><div class="brutal-stack">${pin(`${target}<span>Select Element</span>`,"brutal-block brutal-pin")}${queue(null,`<span>Queue</span><strong>${pad()}</strong>`,"brutal-block brutal-queue")}${send(null,undefined,"brutal-block brutal-send")}</div>`,
    "brutal-b": () => `<header class="p-head">${logo()}${live()}${gear()}</header><div class="brutal-grid">${queue(null,`<strong>${pad()}</strong><span>${context.count === 1 && ready() ? "fix" : "fixes"} in Queue</span>`,"brutal-block brutal-tile")}<div class="brutal-side">${pin(`${target}<span>Select Element</span>`,"brutal-block brutal-pin")}${send(null,undefined,"brutal-block brutal-send")}</div></div>`,
  };
}
