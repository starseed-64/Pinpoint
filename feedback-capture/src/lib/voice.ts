import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { resolve } from "node:path";

export const maxVoiceBytes = 44 + 16_000 * 2 * 60;
const kit = resolve(process.env.PINPOINT_KIT_ROOT ?? process.cwd());
const voiceDirectory = resolve(process.env.PINPOINT_VOICE_DIR ?? resolve(kit, ".voice"));
const python = resolve(voiceDirectory, process.platform === "win32" ? "venv/Scripts/python.exe" : "venv/bin/python");
const model = resolve(voiceDirectory, "model");
let busy = false;

export class VoiceError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export function validateVoiceAudio(audio: Buffer) {
  if (audio.length < 46 || audio.length > maxVoiceBytes
    || audio.toString("ascii", 0, 4) !== "RIFF" || audio.toString("ascii", 8, 12) !== "WAVE"
    || audio.toString("ascii", 12, 16) !== "fmt " || audio.readUInt32LE(16) !== 16
    || audio.readUInt16LE(20) !== 1 || audio.readUInt16LE(22) !== 1 || audio.readUInt32LE(24) !== 16_000
    || audio.readUInt32LE(28) !== 32_000 || audio.readUInt16LE(32) !== 2 || audio.readUInt16LE(34) !== 16
    || audio.toString("ascii", 36, 40) !== "data" || audio.readUInt32LE(40) !== audio.length - 44
    || audio.readUInt32LE(4) !== audio.length - 8 || (audio.length - 44) % 2) {
    throw new VoiceError("Expected mono 16 kHz PCM WAV audio, up to 60 seconds.", 400);
  }
}

export async function voiceReady() {
  try {
    await Promise.all([access(python), access(resolve(model, "model.bin"))]);
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return false;
    throw error;
  }
}

export async function transcribeVoice(audio: Buffer, signal: AbortSignal, allowEmpty = false) {
  validateVoiceAudio(audio);
  if (!await voiceReady()) throw new VoiceError("Ask Copilot to set up Pinpoint voice, then try again.", 503);
  if (signal.aborted) throw new VoiceError("Dictation was cancelled.", 499);
  if (busy) throw new VoiceError("Another dictation is being transcribed. Please retry shortly.", 409);
  busy = true;
  try {
    return await new Promise<string>((resolveText, rejectText) => {
      const child = spawn(python, [resolve(kit, "scripts/transcribe.py"), "--model", model], {
        stdio: ["pipe", "pipe", "pipe"], windowsHide: true,
        env: { ...process.env, HF_HUB_OFFLINE: "1", HF_HUB_DISABLE_TELEMETRY: "1" },
      });
      let output = "", errors = "";
      let failure: VoiceError | undefined;
      let killTimer: ReturnType<typeof setTimeout> | undefined;
      const stop = (error: VoiceError) => {
        failure ??= error;
        child.kill();
        killTimer ??= setTimeout(() => child.kill("SIGKILL"), 1000);
      };
      const abort = () => stop(new VoiceError("Dictation was cancelled.", 499));
      const timer = setTimeout(() => stop(new VoiceError("Local transcription timed out. Try a shorter recording.", 504)), 120_000);
      const cleanup = () => {
        clearTimeout(timer);
        clearTimeout(killTimer);
        signal.removeEventListener("abort", abort);
      };
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
      child.stdout.on("data", data => {
        output += data.toString();
        if (output.length > 64_000) stop(new VoiceError("Local transcription returned too much text.", 502));
      });
      child.stderr.on("data", data => { errors = (errors + data.toString()).slice(-2000); });
      child.stdin.on("error", error => { console.error("Pinpoint could not send audio to its local transcriber.", error.message); });
      child.once("error", error => { cleanup(); rejectText(new VoiceError(`Could not start local transcription: ${error.message}`, 503)); });
      child.once("close", code => {
        cleanup();
        if (failure) return rejectText(failure);
        if (code !== 0) {
          console.error("Pinpoint local transcription failed.", errors);
          return rejectText(new VoiceError("Local transcription failed. Open the voice setup again or try a shorter recording.", 502));
        }
        try {
          const result: unknown = JSON.parse(output);
          if (!result || typeof result !== "object" || !("text" in result) || typeof result.text !== "string") throw new Error("Invalid transcript.");
          if (!result.text.trim() && !allowEmpty) return rejectText(new VoiceError("No speech was detected. Try again or type your fix.", 422));
          resolveText(result.text.trim());
        } catch (error) {
          console.error("Pinpoint could not read its local transcript.", error);
          rejectText(new VoiceError("Local transcription returned an invalid response.", 502));
        }
      });
      child.stdin.end(audio);
    });
  } finally { busy = false; }
}
