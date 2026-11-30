import type { APIRoute } from "astro";
import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { inboxDirectory, isNoteFilename, withInboxLock } from "../../lib/inbox.ts";
import { isScreenshotSelection, withScreenshotSelection } from "../../lib/screenshot.ts";

export const prerender = false;

const maxScreenshotBytes = 4_000_000;
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pathsFor(request: Request) {
  const name = new URL(request.url).searchParams.get("name") ?? "";
  if (!/^fix-/i.test(name) || !isNoteFilename(name)) return undefined;
  return { note:resolve(inboxDirectory,name),picture:resolve(inboxDirectory,name.replace(/\.md$/, ".png")) };
}

export const GET: APIRoute = async ({ request }) => {
  const paths = pathsFor(request);
  if (!paths) return Response.json({ error: "Invalid feedback filename." }, { status: 400 });
  try {
    return new Response(await readFile(paths.picture), { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "No screenshot for this fix." }, { status: 404 });
  }
};

// Stores the screenshot beside its note, as <note name>.png.
export const PUT: APIRoute = async ({ request }) => withInboxLock(async () => {
  const paths = pathsFor(request);
  if (!paths) return Response.json({ error: "Invalid feedback filename." }, { status: 400 });
  if (Number(request.headers.get("content-length") ?? 0) > maxScreenshotBytes) {
    return Response.json({ error: "The screenshot is too large." }, { status: 413 });
  }
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.byteLength > maxScreenshotBytes) return Response.json({ error: "The screenshot is too large." }, { status: 413 });
  if (bytes.byteLength < pngSignature.byteLength || !bytes.subarray(0, 8).equals(pngSignature)) {
    return Response.json({ error: "Expected a PNG image." }, { status: 400 });
  }
  let selection;
  const header = request.headers.get("x-pinpoint-selection");
  if (header) {
    try { selection=JSON.parse(header); } catch { return Response.json({error:"Invalid screenshot selection."},{status:400}); }
    if (!isScreenshotSelection(selection)) return Response.json({error:"Invalid screenshot selection."},{status:400});
  }
  try {
    await stat(paths.note);
  } catch {
    return Response.json({ error: "Feedback file not found." }, { status: 404 });
  }
  const temporaryPath = `${paths.picture}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath,selection?withScreenshotSelection(bytes,selection):bytes,{flag:"wx",mode:0o600});
    await rename(temporaryPath, paths.picture);
  } catch (error) {
    console.error("Pinpoint could not save a screenshot.", error);
    return Response.json({ error: "Could not save the screenshot." }, { status: 500 });
  } finally {
    await rm(temporaryPath, { force: true });
  }
  return Response.json({ saved: true });
});
