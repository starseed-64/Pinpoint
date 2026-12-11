import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import JSZip from "jszip";

const sourceDir = resolve("extension");
const outputDir = resolve("artifacts/chrome/Pinpoint");
await rm(outputDir, { recursive: true, force: true });
await cp(sourceDir, outputDir, { recursive: true, filter: (path) => !path.endsWith(".DS_Store") });

const manifest = JSON.parse(await readFile(join(sourceDir, "manifest.json"), "utf8"));
// Chrome grants these at install, so the Queue works without a separate permission step.
manifest.host_permissions = manifest.optional_permissions;
delete manifest.optional_permissions;
manifest.background = { service_worker: "chrome-background.js" };
manifest.minimum_chrome_version = "127";
// The Queue identifies Pinpoint by this ID; Chrome ignores the Firefox-only key otherwise.
manifest.browser_specific_settings = { gecko: { id: manifest.browser_specific_settings.gecko.id } };
await writeFile(join(outputDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(join(outputDir, "chrome-background.js"), `importScripts("chrome-compat.js", "inbox.js", "background.js");\n`);

const zip = new JSZip();
async function add(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await add(path);
    else zip.file(relative(outputDir, path).replaceAll("\\", "/"), await readFile(path));
  }
}
await add(outputDir);
const zipPath = resolve(`artifacts/Pinpoint_v${manifest.version}_Chrome.zip`);
await mkdir(resolve("artifacts"), { recursive: true });
await writeFile(zipPath, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(`Chrome extension folder: ${outputDir}\nChrome extension ZIP: ${zipPath}`);
