// Gives Chrome the promise-based `browser` API Pinpoint uses in Firefox. Firefox skips this file.
if (globalThis.chrome?.runtime?.getURL?.("").startsWith("chrome-extension:") && !globalThis.pinpointChromeCompat) {
  globalThis.pinpointChromeCompat = true;
  (() => {
    const reply = "pinpointReply";
    const wrapped = new WeakMap();
    const proxy = (target, overrides) => new Proxy(target, {
      get: (object, key) => key in overrides ? overrides[key] : typeof object[key] === "function" ? object[key].bind(object) : object[key],
    });
    const failure = error => ({ [reply]: true, error: error?.message || String(error) });
    // Chrome may ignore promises returned by listeners, so every reply travels through sendResponse.
    const wrap = listener => {
      if (!wrapped.has(listener)) wrapped.set(listener, (message, sender, sendResponse) => {
        let result;
        try { result = listener(message, sender); } catch (error) { sendResponse(failure(error)); return false; }
        if (result === undefined) return false;
        Promise.resolve(result).then(value => sendResponse({ [reply]: true, value }), error => sendResponse(failure(error)));
        return true;
      });
      return wrapped.get(listener);
    };
    const unwrap = response => {
      if (!response?.[reply]) return response;
      if ("error" in response) throw new Error(response.error);
      return response.value;
    };
    const onMessage = proxy(chrome.runtime.onMessage, {
      addListener: listener => chrome.runtime.onMessage.addListener(wrap(listener)),
      removeListener: listener => chrome.runtime.onMessage.removeListener(wrap(listener)),
      hasListener: listener => chrome.runtime.onMessage.hasListener(wrap(listener)),
    });
    const api = proxy(chrome, {
      runtime: proxy(chrome.runtime, { onMessage, sendMessage: (...args) => chrome.runtime.sendMessage(...args).then(unwrap) }),
      tabs: chrome.tabs && proxy(chrome.tabs, { sendMessage: (...args) => chrome.tabs.sendMessage(...args).then(unwrap) }),
      commands: chrome.commands && proxy(chrome.commands, {
        openShortcutSettings: () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" }),
        // Chrome on Mac reports "⌥⇧P"; Pinpoint uses Firefox's "Alt+Shift+P" form everywhere.
        getAll: () => chrome.commands.getAll().then(commands => commands.map(command => ({
          ...command, shortcut: command.shortcut?.replace(/[⌃⌥⇧⌘]/g, key => `${{ "⌃": "MacCtrl", "⌥": "Alt", "⇧": "Shift", "⌘": "Command" }[key]}+`),
        }))),
      }),
    });
    Object.defineProperty(globalThis, "browser", { value: api, configurable: true, writable: true });
  })();
}
