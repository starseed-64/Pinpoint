import assert from "node:assert/strict";
import { test } from "node:test";
import { designWorlds, mainWorlds, mainAppearances, activePalettes, getAppearanceMigration, isAppearance, isRetiredAppearance, renderDesign } from "../extension/designs.mjs";

function luminance(hex) {
  const c = hex.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  return c[0]*.2126+c[1]*.7152+c[2]*.0722;
}
function contrast(a,b) {
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

test("design palettes retain readable body, supporting, and action text", () => {
  for (const world of designWorlds) for (const t of world.themes) {
    const pairs = [[t.fg,t.bg],[t.muted,t.bg],[t.fg,t.panel],[t.muted,t.panel],[t.on,t.accent]];
    pairs.push([t.fg,t.soft],[t.muted,t.soft]);
    for (const [fg,bg] of pairs) {
      assert(contrast(fg,bg)>=4.5,`${world.name} / ${t.name}: ${fg} on ${bg} is ${contrast(fg,bg).toFixed(2)}:1`);
    }
  }
});

test("appearance validation rejects invalid persisted settings and out-of-range choices", () => {
  for (const value of [null,{},[],{design:"missing",layout:0,palette:0},{design:"vector",layout:-1,palette:0},{design:"prism",layout:1,palette:0},{design:"tally",layout:5,palette:0},{design:"tally",layout:0,palette:3},{design:"quiet",layout:0,palette:"1"},{design:"classic",layout:1,palette:0}]) {
    assert.equal(isAppearance(value),false,JSON.stringify(value));
  }
});

test("live layouts escape external page context and saved feedback", () => {
  const payload='<img src=x onerror="alert(1)">';
  for (const world of designWorlds) for (let layout=0;layout<world.layouts.length;layout++) {
    const html=renderDesign({design:world.id,layout,palette:0},{mode:"ready",count:1,guidance:payload,shortcut:"Alt+Shift+P",host:payload,pageTitle:payload});
    assert(!html.includes(payload),`${world.name} ${layout} must not inject external markup`);
    assert(html.includes('data-action="pin"')&&html.includes('data-action="queue"')&&html.includes('data-action="send"'),`${world.name} ${layout} keeps the real workflow`);
  }
});

test("only the two final themes remain, each with a dark and a bright palette", () => {
  assert.deepEqual(designWorlds.map(world => world.id),["tally","relay"]);
  assert.deepEqual(mainAppearances.map(appearance => appearance.design),["tally","relay"]);
  for (const world of designWorlds) {
    assert.deepEqual([...new Set(activePalettes(world).map(({theme}) => theme.scheme))].sort(), ["dark", "light"], `${world.name} needs both a dark and a bright theme`);
  }
  assert.deepEqual(Object.fromEntries(designWorlds.map(world => [world.id, activePalettes(world).map(({theme}) => theme.name)])),{
    tally:["Ink / Hot Pink","Paper / Pink"],
    relay:["Chalk / Green","Phosphor"],
  });
  assert.deepEqual(designWorlds.map(world => world.name),["Minimal","Terminal"]);
  assert(designWorlds.every(world => world.layouts.length === 1), "no theme asks for a layout choice");
});

test("new pin layouts keep empty, checking, offline, and very large queues honest", () => {
  for (const world of designWorlds) for (let layout = 0; layout < world.layouts.length; layout++) {
    for (const [mode,count] of [["ready",0],["ready",1],["ready",9999999],["checking",0],["offline",3]]) {
      const html = renderDesign({design:world.id,layout,palette:0},{mode,count,guidance:"Retry connection.",shortcut:"⌥⇧P",host:"example.test",pageTitle:"Example"});
      assert.equal((html.match(/id="connection-indicator"/g)||[]).length,1,`${world.name}/${layout}: one connection indicator`);
      assert.equal((html.match(/data-action="pin"/g)||[]).length,1,`${world.name}/${layout}: one capture action`);
      assert(html.includes(`aria-label="Queue (${mode === "ready" ? count : "?"} fixes)"`),`${world.name}/${layout}: exact accessible count`);
      assert.equal(/data-action="send"[^>]* disabled/.test(html),mode !== "ready" || count === 0,`${world.name}/${layout}: handoff availability`);
      if (mode !== "ready" || !count) assert(!html.includes('class="filled"'),`${world.name}/${layout}: never invent queued points`);
    }
  }
});

test("retired selections are recognized for migration, but corrupt and unknown settings are never accepted", () => {
  for (const design of ["folio","pebble","prism","studio","ticket","island","redline","console","stack","transport","tide","tack","lapel","selvedge","aster","plunger","lodestone","ricochet","pennant","clasp","anchor","punch","crosshair","brooch","bulletin","pivot","holding","meridian","specimen","thread","dot","flux","quiet","circuit","duet","dial","sentence","brutal"]) {
    const appearance = {design,layout:0,palette:0};
    assert.equal(isAppearance(appearance),false,`${design} is not selectable`);
    assert.equal(isRetiredAppearance(appearance),true,`${design} can migrate`);
  }
  for (const value of [null,{},[],{design:"invented",layout:0,palette:0},{design:"tack",layout:4,palette:0},{design:"prism",layout:1,palette:0},{design:"pebble",layout:0,palette:4},{design:"tack",layout:0,palette:-1},{design:"tally",layout:0,palette:0}]) {
    assert.equal(isRetiredAppearance(value),false,JSON.stringify(value));
  }
});

test("Terminal keeps its compact composition and migrates previous layouts without losing color choices", () => {
  assert.deepEqual(mainWorlds.map(world=>world.id),["tally","relay"]);
  for (const world of mainWorlds.filter(world=>world.id==="relay")) {
    assert.equal(world.layouts.length,1);
    for (const layout of [1,2]) for (const {index} of activePalettes(world)) {
      assert.deepEqual(getAppearanceMigration({design:world.id,layout,palette:index}),{design:world.id,layout:0,palette:index});
    }
    for (const invalid of [{design:world.id,layout:5,palette:0},{design:world.id,layout:1,palette:99}]) {
      assert.equal(getAppearanceMigration(invalid),undefined);
    }
  }
  assert.deepEqual(getAppearanceMigration({design:"tally",layout:3,palette:1}),{design:"tally",layout:0,palette:1},"Tally's removed Send styles fall back to the solid pair");
  assert.deepEqual(getAppearanceMigration({design:"duet",layout:0,palette:1}),mainAppearances[0],"a removed theme falls back to the default");
  for (const appearance of mainAppearances.filter(appearance=>appearance.design==="relay")) {
    const html=renderDesign(appearance,{mode:"ready",count:5,guidance:"",host:"open.spotify.com",pageTitle:"Spotify",shortcut:"⌥⇧P"});
    assert(html.includes('class="reference-header"'));
    assert(html.includes('<span>PINPOINT</span><small>active session</small>'));
    assert(!html.includes("pinbox-logo-"),"Terminal retains its original masthead instead of the pink Minimal logo");
    assert(html.includes('class="reference-summary"'));
    assert(html.includes('class="reference-actions"'));
    assert(html.includes('aria-label="Add Pin"'));
    assert(html.includes('>05</strong>'));
    assert(html.includes('aria-label="Queue (5 fixes)"'));
    assert(html.includes("in your<br>current<br>Queue"), "the count label has three lines");
    assert(html.includes("<span>⌥ + ⇧ + P</span>") && !html.includes("shortcut-icon"), "the shortcut is the third line beside the count, as text only");
    assert(!/>Shortcut:/.test(html.replace(/<span class="design-sr">Shortcut: <\/span>/g,"")), "the word Shortcut is not visible");
  }
});

test("removed palettes migrate to the nearest remaining one and can no longer be selected", () => {
  for (const [design,removed,replacement] of [["relay",1,3],["relay",2,0],["tally",2,0]]) {
    assert.equal(isAppearance({design,layout:0,palette:removed}),false,`${design}/${removed} is retired`);
    assert.deepEqual(getAppearanceMigration({design,layout:0,palette:removed}),{design,layout:0,palette:replacement});
  }
  assert.deepEqual(mainAppearances.find(appearance => appearance.design === "relay"),{design:"relay",layout:0,palette:3},"Relay opens in the Phosphor terminal");
  assert.equal(getAppearanceMigration({design:"tally",layout:0,palette:0}),undefined,"valid choices are left alone");
});

test("Minimal leads with the count and keeps both actions", () => {
  const tally = designWorlds.find(world => world.id === "tally");
  for (let layout = 0; layout < tally.layouts.length; layout++) {
    const html = renderDesign({design:"tally",layout,palette:0},{mode:"ready",count:5,guidance:"",host:"example.test",pageTitle:"Example",shortcut:"⌥⇧P"});
    assert(html.includes(`tally-${String.fromCharCode(97+layout)}`));
    assert(html.includes('>05</strong>') && html.includes("in Queue"));
    assert(html.includes('aria-label="Send Queue"') && html.includes("<span>Send Queue</span>"), "the button describes the clipboard action");
    assert(/<div class="agent-connection" hidden>/.test(html), "the connected status is not shown");
    assert(html.includes('aria-label="Add Pin"') && html.includes('class="target"'), "capture uses the select icon, not a plus");
    assert(html.includes("<span>⌥ + ⇧ + P</span>") && !html.includes("shortcut-icon"), "the shortcut is text only, without an icon");
    assert(!html.includes('M12 5v14M5 12h14'), "no plus icon remains");
  }
});

test("Vector and the old Minimal are retired and fall back to the Minimal theme", () => {
  assert.equal(mainAppearances[0].design,"tally");
  for (const design of ["minimal","vector"]) {
    assert.equal(isAppearance({design,layout:0,palette:0}),false);
    assert.deepEqual(getAppearanceMigration({design,layout:0,palette:1}),mainAppearances[0]);
  }
  assert.deepEqual(getAppearanceMigration({design:"vector",layout:3,palette:2}),mainAppearances[0],"a saved Vector layout and palette are recovered too");
});

test("handoff and Queue status use the same names in every layout", () => {
  const strip = html => html.replace(/<span class="key"[^>]*>.*?<\/span>/g, "").replace(/<i>.*?<\/i>/g, "").replace(/<[^>]+>/g, "").trim();
  for (const world of designWorlds) for (let layout = 0; layout < world.layouts.length; layout++) {
    for (const [mode, status] of [["ready", "Queue Connected"], ["offline", "Queue Issue"]]) {
      const html = renderDesign({ design: world.id, layout, palette: 0 }, { mode, count: 2, guidance: "", shortcut: "⌥⇧P", host: "example.test", pageTitle: "" });
      assert(html.includes(`>${status}</span>`), `${world.name}/${layout} says ${status}`);
      assert(!/Agent Connected|Agent Offline/.test(html), `${world.name}/${layout} does not imply an agent connection`);
      for (const [, label, body] of html.matchAll(/<button[^>]*data-action="send"[^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/button>/g)) {
        assert.equal(label, "Send Queue", `${world.name}/${layout} accessible handoff name`);
        const expected = "Send Queue";
        assert(["", expected].includes(strip(body)), `${world.name}/${layout} visible handoff text is "${strip(body)}"`);
      }
    }
  }
});
