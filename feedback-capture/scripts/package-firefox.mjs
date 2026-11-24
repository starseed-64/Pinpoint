import { rename } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { cmd } from "web-ext";

const { extensionPath } = await cmd.build({
  sourceDir: resolve("extension"),
  artifactsDir: resolve("artifacts"),
  filename: "TouchUp_v{version}.zip",
  overwriteDest: true,
}, { showReadyMessage: false });

// web-ext lowercases filenames; restore the requested release prefix.
const filename = basename(extensionPath).replace(/^touchup_v/, "TouchUp_v");
const outputPath = resolve(dirname(extensionPath), filename);
await rename(extensionPath, outputPath);
console.log(`Your web extension is ready: ${outputPath}`);
await import("./name-firefox-xpi.mjs");
