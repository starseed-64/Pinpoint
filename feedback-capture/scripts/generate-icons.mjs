import { copyFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { firefox } from "playwright";

const extension = new URL("../extension/", import.meta.url);
const originals = new URL("../assets/branding/", import.meta.url);
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const assets = [
    { source: "pinbox-logo-dark.png", target: "pinbox-logo-dark.png" },
    { source: "pinbox-logo-light.png", target: "pinbox-logo-light.png" },
    ...[16, 32, 128].map((size) => ({ source: "pinpoint-icon.png", target: `pinpoint-icon-${size}.png`, size })),
  ];
  for (const { source, target, size } of assets) {
    const bytes = await readFile(new URL(source, originals));
    const data = await page.evaluate(async ({ source, size }) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("A 2D canvas is required to prepare the brand artwork.");
      let left = 0, top = 0, width = canvas.width, height = canvas.height;
      if (!size) {
        // Remove transparent padding so header gaps align with the visible wordmark.
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, width, height);
        let right = -1, bottom = -1;
        left = width;
        top = height;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            if (!data[(y * width + x) * 4 + 3]) continue;
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x);
            bottom = Math.max(bottom, y);
          }
        }
        if (right < 0) throw new Error("The supplied wordmark has no visible pixels.");
        width = right - left + 1;
        height = bottom - top + 1;
      }
      canvas.width = size ?? width;
      canvas.height = size ?? height;
      const scale = size ? Math.min(size / width, size / height) : 1;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, left, top, width, height,
        (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2,
        width * scale, height * scale);
      return canvas.toDataURL("image/png").split(",")[1];
    }, { source: `data:image/png;base64,${bytes.toString("base64")}`, size });
    const path = fileURLToPath(new URL(target, extension));
    await writeFile(path, Buffer.from(data, "base64"));
    console.log(`Generated ${path}`);
  }
  for (const size of [48, 96]) {
    const name = `pinpoint-icon-${size}.png`;
    await copyFile(new URL(name, originals), new URL(name, extension));
    console.log(`Copied supplied ${name}`);
  }
} finally {
  await browser.close();
}
