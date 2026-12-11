// Only the local playground serves this adapter; it is never packaged in the add-on.
(() => {
  const key = "pinpoint-live-playground-settings";
  const listeners = new Set();
  const messageListeners = new Set();
  const voiceRequests = new Map();
  const defaults = { appearance:{design:"tally",layout:0,palette:0}, screenshot:false };
  const manifest = JSON.parse(document.getElementById("preview-manifest").textContent);
  const read = () => {
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) throw new Error("Playground settings are invalid. Clear this site's saved data to reset them.");
    return { ...defaults, ...stored };
  };
  const notify = changes => {
    for (const listener of listeners) listener(changes, "local");
  };
  window.addEventListener("storage", event => {
    if (event.key !== key) return;
    const before = event.oldValue ? JSON.parse(event.oldValue) : defaults;
    const after = event.newValue ? JSON.parse(event.newValue) : defaults;
    const changes = {};
    for (const name of new Set([...Object.keys(before),...Object.keys(after)])) {
      if (JSON.stringify(before[name]) !== JSON.stringify(after[name])) changes[name] = { oldValue:before[name],newValue:after[name] };
    }
    notify(changes);
  });
  const actualFetch = window.fetch.bind(window);
  const previewProject = actualFetch("/api/feedback?health=1&details=1", { cache: "no-store" }).then(async response => {
    if (!response.ok) throw new Error("Could not identify the playground Queue.");
    const { projectId, projectRoot, kitDirectory, platform } = await response.json();
    if (!projectId || !projectRoot || !kitDirectory) throw new Error("The playground Queue did not identify its project.");
    return { projectId, projectRoot, kitDirectory, platform };
  });
  const localURL = value => typeof value === "string" ? value.replace("http://127.0.0.1:4321",location.origin) : value;
  window.fetch = (input, init) => typeof input === "string" && input.includes("/api/project-match?")
    ? Promise.resolve(Response.json({ matched:true }))
    : actualFetch(localURL(input), init);
  const tellParent = (type,detail = {}) => {
    if (parent !== window) parent.postMessage({type,...detail},location.origin);
  };
  const openTab = async ({url}) => {
    const opened = window.open(localURL(url), "_blank");
    if (!opened) throw new Error("Allow popups for this local playground to open the full Queue.");
    opened.opener = null;
    return {url:localURL(url)};
  };
  const canvasAPI = () => {
    const api = parent.document.getElementById("canvas")?.contentWindow?.PinpointPreview;
    if (!api) throw new Error("Open this interface from the design playground to select an element.");
    return api;
  };
  window.browser = {
    storage:{
      local:{
        get:async wanted => {
          const project = await previewProject;
          const stored = read();
          return {...wanted,...stored,queueProject:project,queueSites:{...stored.queueSites,[location.origin]:project}};
        },
        set:async values => {
          if (values.screenshot === true) throw new Error("Tab screenshots require the Firefox add-on.");
          const before = read();
          localStorage.setItem(key,JSON.stringify({...before,...values}));
          notify(Object.fromEntries(Object.entries(values).map(([name,newValue])=>[name,{oldValue:before[name],newValue}])));
        },
        clear:async () => {
          const before = read();
          localStorage.removeItem(key);
          notify(Object.fromEntries(Object.keys(before).map(name=>[name,{oldValue:before[name],newValue:defaults[name]}])));
        },
        remove:async names => {
          const before = read();
          const next = {...before};
          const removed = Array.isArray(names) ? names : [names];
          for (const name of removed) delete next[name];
          localStorage.setItem(key,JSON.stringify(next));
          notify(Object.fromEntries(removed.map(name => [name,{oldValue:before[name],newValue:defaults[name]}])));
        },
      },
      onChanged:{addListener:listener=>listeners.add(listener),removeListener:listener=>listeners.delete(listener)},
    },
    permissions:{contains:async()=>true,request:async()=>true},
    commands:{
      getAll:async()=>[{name:"start-element-selection",shortcut:"Alt+Shift+P"}],
      update:async()=>{throw new Error("Browser-wide shortcuts require the Firefox add-on.");},
      reset:async()=>{},
      openShortcutSettings:async()=>{throw new Error("Open shortcut settings in the Firefox add-on.");},
    },
    tabs:{
      query:async()=>[{id:1,url:"file:///preview/canvas.html",title:"Morrow — a little more room for good work"}],
      sendMessage:async(_tab,message)=>{
        if (message?.type !== "START_SELECTION") throw new Error("Unsupported playground action.");
        await canvasAPI().startSelection();
        tellParent("pinpoint-select");
      },
      create:openTab,
    },
    scripting:{executeScript:async({files,func,args})=>{
      if (func) return canvasAPI().showQueueReady(args[0]);
      // The Chrome adapter is a no-op here; only the picker needs loading.
      const scripts=files.filter(file=>file!=="chrome-compat.js");
      if (!scripts.length) return;
      if (scripts.length !== 1 || scripts[0] !== "content.js") throw new Error("Only the Pinpoint picker runs in this playground.");
      await canvasAPI().loadPicker();
    }},
    runtime:{
      getManifest:()=>manifest,
      getURL:name=>`${location.origin}/design-assets/${name}`,
      openOptionsPage:async()=>tellParent("pinpoint-settings"),
      onMessage:{addListener:listener=>messageListeners.add(listener),removeListener:listener=>messageListeners.delete(listener)},
      sendMessage:async message => {
        if (message.type === "SELECTION_CURSOR") {
          document.getElementById("__pinpoint-preview-cursor")?.remove();
          if (message.active) {
            const style = document.createElement("style");
            style.id = "__pinpoint-preview-cursor";
            const { appearance } = read();
            const filename = appearance.design === "relay" ? (appearance.palette === 0 ? "pinpoint-pointer-terminal-light.png" : "pinpoint-pointer-terminal.png") : "pinpoint-pointer.png";
            style.textContent = `:root, :root * { cursor: url("${location.origin}/design-assets/${filename}") 8 8, crosshair !important; }`;
            document.documentElement.append(style);
          }
          return;
        }
        if (message.type === "VOICE_READY") {
          const response = await actualFetch("/api/voice", { cache:"no-store" });
          if (!response.ok) throw new Error("Local voice is unavailable. Update and restart Queue.");
          return response.json();
        }
        if (message.type === "CANCEL_VOICE") {
          voiceRequests.get(message.id)?.abort();
          return;
        }
        if (message.type === "TRANSCRIBE_VOICE") {
          const controller = new AbortController();
          voiceRequests.set(message.id, controller);
          try {
            const audio = await (await actualFetch(message.audio)).arrayBuffer();
            const response = await actualFetch(`/api/voice${message.partial === true ? "?partial=1" : ""}`, { method:"POST", headers:{"Content-Type":"audio/wav"}, body:audio, signal:controller.signal });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Local transcription failed.");
            return result;
          } finally { voiceRequests.delete(message.id); }
        }
        if (message.type !== "SAVE_FEEDBACK") throw new Error("Tab screenshots require the Firefox add-on.");
        const {screenshot,...payload} = message.payload;
        const response = await actualFetch("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not save this fix.");
        tellParent("pinpoint-saved");
        return {...result,screenshot:false};
      },
    },
  };
  window.PinpointPreview = {
    showQueueReady:async colors=>{
      const { showQueueReady } = await import("/design-assets/confirmation.mjs");
      showQueueReady(colors);
    },
    loadPicker:async()=>{
      const script = document.createElement("script");
      script.src = "/design-assets/content.js";
      await new Promise((resolve,reject)=>{
        script.onload=resolve;script.onerror=()=>reject(new Error("Could not load the real element picker."));
        document.head.append(script);
      });
      script.remove();
    },
    startSelection:async()=>{
      if (!messageListeners.size) throw new Error("The element picker did not start. Reload the playground and retry.");
      for (const listener of messageListeners) listener({type:"START_SELECTION"});
    },
  };
  window.addEventListener("message",async event=>{
    if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "pinpoint-set-design") return;
    try { await saveAppearance(event.data.appearance); }
    catch(error) { tellParent("pinpoint-preview-error",{message:error.message}); }
  });
  document.addEventListener("appearancechange",()=>tellParent("pinpoint-design",{appearance:currentAppearance}));
  window.close = () => {};
  document.addEventListener("DOMContentLoaded",()=>{
    const screenshots = document.getElementById("include-screenshot");
    if (screenshots) { screenshots.disabled=true;screenshots.title="Tab screenshots require the Firefox add-on."; }
    const record = document.getElementById("record-shortcut");
    if (record) { record.disabled=true;record.title="Browser-wide shortcuts require the Firefox add-on."; }
    if (location.pathname.endsWith("/popup.html")) {
      const observer = new ResizeObserver(()=>{
        const bounds = document.body.getBoundingClientRect();
        tellParent("pinpoint-popup-size",{width:Math.ceil(bounds.width),height:Math.ceil(bounds.height)});
      });
      observer.observe(document.body);
    }
  });
})();
