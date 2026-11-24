import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { firefox } from "playwright";

const extension = new URL("../extension/", import.meta.url);
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const size of [16, 32, 48, 96, 128]) {
    const source = size === 16 ? "touchup-icon-small.svg" : "touchup-icon.svg";
    const svg = await readFile(new URL(source, extension), "utf8");
    const data = await page.evaluate(async ({ svg, size }) => {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Could not render the SVG icon."));
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      });
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("A 2D canvas is required to generate icons.");
      context.drawImage(image, 0, 0, size, size);
      return canvas.toDataURL("image/png").split(",")[1];
    }, { svg, size });
    const path = fileURLToPath(new URL(`touchup-icon-${size}.png`, extension));
    await writeFile(path, Buffer.from(data, "base64"));
    console.log(`Generated ${path}`);
  }
} finally {
  await browser.close();
}
