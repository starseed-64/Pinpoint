import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const kit = fileURLToPath(new URL("..", import.meta.url));
const directory = resolve(process.env.PINPOINT_VOICE_DIR ?? resolve(kit, ".voice"));
const candidates = process.env.PINPOINT_PYTHON
  ? [process.env.PINPOINT_PYTHON]
  : ["python3", "python3.13", "python3.12", "python3.11", "python3.10", "python"];
const python = candidates.find(command => {
  try {
    execFileSync(command, ["-c", "import sys; sys.exit(0 if (3, 10) <= sys.version_info[:2] < (3, 14) else 1)"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
});
if (!python) throw new Error("Voice needs Python 3.10-3.13. Install Python, then rerun setup:voice (or set PINPOINT_PYTHON to its path).");
await mkdir(directory, { recursive: true });
const run = (command, args) => execFileSync(command, args, { stdio: "inherit", cwd: kit });
console.log("Setting up optional local dictation. Downloading dependencies and a multilingual model (~150 MB). No audio is uploaded.");
run(python, ["-m", "venv", resolve(directory, "venv")]);
const interpreter = resolve(directory, process.platform === "win32" ? "venv/Scripts/python.exe" : "venv/bin/python");
run(interpreter, ["-m", "pip", "install", "-r", resolve(kit, "scripts/voice-requirements.txt")]);
run(interpreter, [resolve(kit, "scripts/transcribe.py"), "--setup", "--model", resolve(directory, "model")]);
console.log("Local voice components are installed, but voice input is not currently available in the add-on.");
