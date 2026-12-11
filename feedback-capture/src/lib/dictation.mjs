/** Firefox has no supported SpeechRecognition API. Record locally and send only to the local Queue. */
export function encodeWav(samples) {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  const text = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  text(0, "RIFF"); view.setUint32(4, bytes.byteLength - 8, true);
  text(8, "WAVE"); text(12, "fmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => {
    const value = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, value * (value < 0 ? 32768 : 32767), true);
  });
  return bytes;
}

export async function audioDataUrl(bytes) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not prepare your recording."));
    reader.readAsDataURL(new Blob([bytes], { type: "audio/wav" }));
  });
}

export class Dictation {
  constructor({ onState, onText, transcribe }) {
    this.onState = onState;
    this.onText = onText;
    this.transcribe = transcribe;
    this.generation = 0;
    this.state = "idle";
    this.chunks = [];
    this.pending = null;
  }

  update(state, message) {
    this.state = state;
    this.onState(state, message);
  }

  async start() {
    if (this.state === "starting" || this.state === "recording" || this.state === "transcribing") return;
    const generation = ++this.generation;
    this.update("starting", "Allow microphone access to dictate.");
    try {
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.AudioContext) {
        throw new Error("Microphone input needs a secure page (HTTPS, localhost or a local file). You can still type.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }, video: false });
      if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      this.context = new AudioContext();
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Audio could not start. Click Start dictation to retry, or type your fix.")), 5000);
        this.context.resume().then(() => { clearTimeout(timer); resolve(); }, error => { clearTimeout(timer); reject(error); });
      });
      if (generation !== this.generation) return;
      this.source = this.context.createMediaStreamSource(stream);
      // ScriptProcessor works in Firefox content scripts without loading an external AudioWorklet.
      this.processor = this.context.createScriptProcessor(4096, 1, 1);
      this.mute = this.context.createGain();
      this.mute.gain.value = 0;
      this.chunks = [];
      this.frames = 0;
      this.sampleRate = this.context.sampleRate;
      this.windowStart = 0;
      this.lastProcessed = 0;
      this.boundary = 0;
      this.silentFrames = 0;
      this.committed = "";
      this.partial = "";
      this.displayed = "";
      this.processor.onaudioprocess = event => {
        if (this.state !== "recording") return;
        const input = event.inputBuffer.getChannelData(0);
        const remaining = Math.floor(this.context.sampleRate * 60) - this.frames;
        if (remaining <= 0) { void this.finish(); return; }
        const chunk = input.slice(0, remaining);
        this.chunks.push({ start: this.frames, samples: chunk });
        this.frames += chunk.length;
        const energy = chunk.reduce((sum, sample) => sum + sample * sample, 0) / chunk.length;
        this.silentFrames = energy < 0.000025 ? this.silentFrames + chunk.length : 0;
        const duration = this.frames - this.windowStart;
        if (!this.boundary && duration >= this.context.sampleRate * 8 && this.silentFrames >= this.context.sampleRate * 0.35) {
          this.boundary = this.frames - this.silentFrames;
        }
        if (!this.boundary && duration >= this.context.sampleRate * 15) this.boundary = this.frames;
        if (!this.pending && (this.boundary || this.frames - this.lastProcessed >= this.context.sampleRate * (this.lastProcessed === this.windowStart ? 0.5 : 0.7))) {
          void this.processAudio();
        }
      };
      this.source.connect(this.processor);
      this.processor.connect(this.mute);
      this.mute.connect(this.context.destination);
      this.timer = setTimeout(() => { void this.finish(); }, 60_000);
      stream.getAudioTracks().forEach(track => { track.onended = () => { if (this.state === "recording") void this.finish(); }; });
      this.update("recording", "Listening. Your words appear as you speak; finish dictation before saving.");
    } catch (error) {
      if (generation !== this.generation) return;
      await this.release();
      const message = error.name === "NotAllowedError"
        ? "Microphone access was denied. Allow it for this page, then try again; typing still works."
        : error.name === "NotFoundError" ? "No microphone found. Connect one or type your fix." : error.message;
      this.update("error", message || "Could not start the microphone.");
    }
  }

  async release() {
    clearTimeout(this.timer);
    if (this.processor) this.processor.onaudioprocess = null;
    this.source?.disconnect(); this.processor?.disconnect(); this.mute?.disconnect();
    this.stream?.getTracks().forEach(track => { track.onended = null; track.stop(); });
    this.stream = undefined;
    const context = this.context;
    this.context = undefined;
    this.source = this.processor = this.mute = undefined;
    if (context && context.state !== "closed") await context.close();
  }

  async finish() {
    if (this.state !== "recording") return;
    const generation = this.generation;
    this.sampleRate = this.context.sampleRate;
    this.update("transcribing", "Transcribing locally. You can keep editing your description.");
    try {
      await this.release();
      if (this.frames < this.sampleRate / 4) throw new Error("That recording was too short. Speak for a moment and try again.");
      if (this.pending) await this.pending;
      while (generation === this.generation && (this.boundary || (this.frames > this.lastProcessed && this.frames - this.windowStart >= this.sampleRate / 4))) {
        await this.processAudio(true);
      }
      if (generation !== this.generation) return;
      if (!this.displayed) throw new Error("No speech was detected. Try again or type your fix.");
      this.chunks = [];
      this.update("idle", "Dictation added. Review your description before saving.");
    } catch (error) {
      if (generation === this.generation) this.update("error", error.message || "Could not transcribe. Try again or type your fix.");
    }
  }

  async processAudio(finishing = false) {
    if (this.pending) return this.pending;
    const generation = this.generation;
    const sampleRate = this.sampleRate || this.context.sampleRate;
    const start = this.windowStart;
    const end = this.boundary || this.frames;
    if (end <= start) return;
    const job = async () => {
      const offline = new OfflineAudioContext(1, Math.ceil((end - start) * 16000 / sampleRate), 16000);
      const buffer = offline.createBuffer(1, end - start, sampleRate);
      for (const chunk of this.chunks) {
        const from = Math.max(start, chunk.start);
        const to = Math.min(end, chunk.start + chunk.samples.length);
        if (to > from) buffer.getChannelData(0).set(chunk.samples.subarray(from - chunk.start, to - chunk.start), from - start);
      }
      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.connect(offline.destination);
      source.start();
      const rendered = await offline.startRendering();
      if (generation !== this.generation) return;
      const audio = await audioDataUrl(encodeWav(rendered.getChannelData(0)));
      if (generation !== this.generation) return;
      const text = await this.transcribe(audio);
      if (generation !== this.generation) return;
      if (text.trim()) this.partial = text.trim();
      const transcript = [this.committed, this.partial].filter(Boolean).join(" ");
      if (transcript && transcript !== this.displayed) {
        this.onText(transcript, this.displayed);
        this.displayed = transcript;
      }
      this.lastProcessed = end;
      if (this.boundary === end) {
        this.committed = transcript;
        this.partial = "";
        this.windowStart = end;
        this.boundary = 0;
        this.silentFrames = 0;
      }
    };
    this.pending = job();
    try {
      await this.pending;
    } catch (error) {
      if (generation !== this.generation) return;
      if (finishing) throw error;
      if (this.state === "transcribing") return;
      await this.release();
      this.chunks = [];
      this.update("error", error.message || "Could not transcribe. Try again or type your fix.");
    } finally {
      this.pending = null;
    }
  }

  async cancel() {
    ++this.generation;
    this.chunks = [];
    this.update("idle", "");
    await this.release();
    if (this.pending) {
      try { await this.pending; } catch (error) {
        if (error?.name !== "AbortError" && !/cancel/i.test(error?.message || "")) console.error("Pinpoint could not stop transcription.", error);
      }
    }
    this.sampleRate = undefined;
  }
}
