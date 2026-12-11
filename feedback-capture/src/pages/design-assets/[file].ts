import type { APIRoute } from "astro";
import manifest from "../../../extension/manifest.json";
import preview from "../../lib/design-preview.js?raw";
import canvas from "../../lib/design-canvas.html?raw";

export const prerender = false;
const text = import.meta.glob<string>("../../../extension/*.{html,css,js,mjs,svg}", { eager: true, query: "?raw", import: "default" });
const images = import.meta.glob<string>("../../../extension/*.png", { eager: true, query: "?url", import: "default" });

export const GET: APIRoute = ({ params }) => {
  const name = params.file || "";
  const key = `../../../extension/${name}`;
  if (images[key]) return new Response(null, { status: 302, headers: { Location: images[key] } });
  let body = name === "preview.js" ? preview : name === "canvas.html" ? canvas : text[key];
  if (body === undefined) return new Response("Not found", { status: 404 });
  const type = name.endsWith(".css") ? "text/css" : name.endsWith(".svg") ? "image/svg+xml" : /\.(?:m?js)$/.test(name) ? "text/javascript" : "text/html";
  if (name.endsWith(".html")) {
    body = body.replace("<head>", `<head><script id="preview-manifest" type="application/json">${JSON.stringify(manifest).replaceAll("<", "\\u003c")}</script><script src="/design-assets/preview.js"></script>`);
  }
  return new Response(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
};
