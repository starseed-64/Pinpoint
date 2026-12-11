import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { after, beforeEach, test } from "node:test";
import { Dictation, encodeWav } from "../src/lib/dictation.mjs";

const root = await mkdtemp(join(tmpdir(), "pinpoint-voice-test-"));
process.env.PINPOINT_KIT_ROOT = root;
process.env.FEEDBACK_PROJECT_ROOT = root;
const { POST, GET } = await import("../src/pages/api/voice.ts");
const { validateVoiceAudio, maxVoiceBytes } = await import("../src/lib/voice.ts");
const python = join(root, ".voice", process.platform === "win32" ? "venv/Scripts/python.exe" : "venv/bin/python");
const wav = () => Buffer.from(encodeWav(new Float32Array(16000).fill(.2)));
const request = (audio, headers = {}, signal) => new Request("http://127.0.0.1/api/voice", {
  method: "POST", headers: { "Content-Type": "audio/wav", ...headers }, body: audio, signal,
});
after(() => rm(root, { recursive: true, force: true }));
beforeEach(async () => { await rm(join(root, ".voice"), { recursive: true, force: true }); });

async function engine(body) {
  await mkdir(join(root, ".voice/model"), { recursive: true });
  await mkdir(join(root, ".voice/venv/bin"), { recursive: true });
  await writeFile(join(root, ".voice/model/model.bin"), "fixture");
  await writeFile(python, `#!${process.execPath}\n${body}`, { mode: 0o755 });
}

test("voice accepts only bounded mono PCM recordings and trusted local requests", async () => {
  validateVoiceAudio(wav());
  const bad = wav(); bad.writeUInt16LE(2, 22);
  assert.throws(() => validateVoiceAudio(bad), /mono 16 kHz/);
  const truncated = wav().subarray(0, 500);
  assert.throws(() => validateVoiceAudio(truncated), /mono 16 kHz/);
  assert.equal((await POST({ request: request(wav(), { origin: "https://untrusted.test", host: "127.0.0.1" }) })).status, 403);
  assert.equal((await POST({ request: request(wav(), { "Content-Type": "audio/webm" }) })).status, 415);
  assert.equal((await POST({ request: request(new Uint8Array(maxVoiceBytes + 1)) })).status, 413);
});

test("voice reports missing setup and silence; valid transcripts have one text field", async () => {
  const status = await GET({ request: new Request("http://127.0.0.1/api/voice") });
  assert.deepEqual(await status.json(), { ready: false });
  const missing = await POST({ request: request(wav()) });
  assert.equal(missing.status, 503);
  assert.match((await missing.json()).error, /Ask Copilot to set up Pinpoint voice/);
  await engine('process.stdin.resume(); process.stdin.on("end", () => console.log(JSON.stringify({text:"  Make the button narrower.  "})));\n');
  const response = await POST({ request: request(wav()) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: "Make the button narrower." });
  await engine('process.stdin.resume(); process.stdin.on("end", () => console.log(JSON.stringify({text:""})));\n');
  assert.equal((await POST({ request: request(wav()) })).status, 422);
  const partial = new Request("http://127.0.0.1/api/voice?partial=1", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav() });
  assert.deepEqual(await (await POST({ request: partial })).json(), { text: "" });
});

test("cancelled transcription releases the worker slot and invalid engine output is explicit", async () => {
  await engine('process.stdin.resume(); setTimeout(() => console.log(JSON.stringify({text:"late"})), 10000);\n');
  const controller = new AbortController();
  const first = POST({ request: request(wav(), {}, controller.signal) });
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal((await POST({ request: request(wav()) })).status, 409);
  controller.abort();
  assert.equal((await first).status, 499);
  await engine('process.stdin.resume(); process.stdin.on("end", () => console.log("not json"));\n');
  assert.equal((await POST({ request: request(wav()) })).status, 502);
  assert.deepEqual((await readFile(join(root, ".voice/model/model.bin"), "utf8")), "fixture");
});

test("a microphone granted after cancellation is stopped and never begins recording", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let grant, stopped = 0;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: () => new Promise(resolve => { grant = resolve; }) } } });
  const originalContext = globalThis.AudioContext;
  globalThis.AudioContext = class {};
  try {
    const states = [];
    const dictation = new Dictation({ onState: state => states.push(state), onText: () => assert.fail("cancelled recording inserted text"), transcribe: () => assert.fail("cancelled recording sent audio") });
    const starting = dictation.start();
    await dictation.cancel();
    grant({ getTracks: () => [{ stop: () => { stopped++; } }] });
    await starting;
    assert.equal(stopped, 1);
    assert.deepEqual(states, ["starting", "idle"]);
  } finally {
    Object.defineProperty(globalThis, "navigator", original);
    if (originalContext) globalThis.AudioContext = originalContext;
    else delete globalThis.AudioContext;
  }
});

test("live windows revise the current transcript and retain completed speech across boundaries", async () => {
  const originalOffline = globalThis.OfflineAudioContext;
  const originalReader = globalThis.FileReader;
  globalThis.OfflineAudioContext = class {
    constructor(_channels, length) { this.length = length; this.destination = {}; }
    createBuffer(_channels, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    createBufferSource() { return { connect() {}, start() {} }; }
    async startRendering() { return { getChannelData: () => new Float32Array(this.length) }; }
  };
  globalThis.FileReader = class {
    readAsDataURL() { this.result = "data:audio/wav;base64,AA=="; this.onload(); }
  };
  try {
    const outputs = [];
    const responses = ["Make it", "Make it blue", "with a border"];
    const dictation = new Dictation({ onState() {}, onText: (text, previous) => outputs.push([text, previous]), transcribe: async () => responses.shift() });
    Object.assign(dictation, {
      state: "recording", sampleRate: 16000, frames: 16000, windowStart: 0,
      lastProcessed: 0, boundary: 0, committed: "", partial: "", displayed: "",
      chunks: [{ start: 0, samples: new Float32Array(144000) }],
    });
    await dictation.processAudio();
    dictation.frames = dictation.boundary = 128000;
    await dictation.processAudio();
    dictation.frames = 144000;
    await dictation.processAudio();
    assert.deepEqual(outputs, [
      ["Make it", ""],
      ["Make it blue", "Make it"],
      ["Make it blue with a border", "Make it blue"],
    ]);
    let started;
    const entered = new Promise(resolve => { started = resolve; });
    let resolveTranscript;
    dictation.transcribe = () => {
      started();
      return new Promise(resolve => { resolveTranscript = resolve; });
    };
    dictation.frames += 16000;
    dictation.chunks.push({ start: 144000, samples: new Float32Array(16000) });
    const pending = dictation.processAudio();
    await entered;
    const cancelled = dictation.cancel();
    resolveTranscript("late words");
    await Promise.all([pending, cancelled]);
    assert.equal(outputs.length, 3, "cancelled transcription must not add text");
  } finally {
    globalThis.OfflineAudioContext = originalOffline;
    globalThis.FileReader = originalReader;
  }
});

test("a blocked audio context does not leave the microphone running", async () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const originalContext = globalThis.AudioContext;
  const originalTimeout = globalThis.setTimeout;
  let stopped = false, closed = false;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => { stopped = true; } }] }) },
  } });
  globalThis.AudioContext = class {
    state = "suspended";
    resume() { return new Promise(() => {}); }
    async close() { closed = true; }
  };
  globalThis.setTimeout = callback => originalTimeout(callback, 0);
  try {
    let message;
    const dictation = new Dictation({ onState: (_state, text) => { message = text; }, onText() {}, transcribe() {} });
    await dictation.start();
    assert.equal(dictation.state, "error");
    assert.match(message, /Audio could not start/);
    assert(stopped && closed);
  } finally {
    Object.defineProperty(globalThis, "navigator", originalNavigator);
    globalThis.setTimeout = originalTimeout;
    if (originalContext) globalThis.AudioContext = originalContext;
    else delete globalThis.AudioContext;
  }
});
