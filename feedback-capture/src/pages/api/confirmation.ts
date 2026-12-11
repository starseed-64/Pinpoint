import type { APIRoute } from "astro";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { inboxDirectory, withInboxLock } from "../../lib/inbox.ts";
import { isTrustedRequest } from "../../lib/agent.ts";

export const prerender = false;
const path = resolve(inboxDirectory, ".pinpoint-confirmation.json");
const headers = { "Cache-Control": "no-store" };
function failure(error: unknown) {
  console.error("Pinpoint could not access the Send Queue popup preference.", error);
  return Response.json({ error: "Could not access the Send Queue popup preference. Retry." }, { status: 500, headers });
}
export const GET: APIRoute = async () => withInboxLock(async () => {
  try {
    const stored: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!stored || typeof stored !== "object" || !("showQueueReady" in stored) || typeof stored.showQueueReady !== "boolean") {
      throw new Error("The Send Queue popup preference is invalid.");
    }
    return Response.json({ showQueueReady: stored.showQueueReady }, { headers });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return Response.json({ showQueueReady: true }, { headers });
    throw error;
  }
}).catch(failure);

export const PUT: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Use the Queue page or the Pinpoint add-on." }, { status: 403, headers });
  const body: unknown = await request.json().catch(() => undefined);
  if (!body || typeof body !== "object" || !("showQueueReady" in body) || typeof body.showQueueReady !== "boolean") {
    return Response.json({ error: "Expected a Send Queue popup preference." }, { status: 400, headers });
  }
  const preference = { showQueueReady: body.showQueueReady };
  return withInboxLock(async () => {
    await mkdir(inboxDirectory, { recursive: true });
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(preference), { flag: "wx" });
      await rename(temporary, path);
    } finally { await rm(temporary, { force: true }); }
    return Response.json(preference, { headers });
  }).catch(failure);
};
