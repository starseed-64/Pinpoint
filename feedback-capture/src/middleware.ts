import type { MiddlewareHandler } from "astro";
import { createHash } from "node:crypto";
import { isLoopbackHost, isTrustedRequest } from "./lib/agent.ts";
import { inboxDirectory } from "./lib/inbox.ts";

const readOnly = new Set(["GET", "HEAD", "OPTIONS"]);
const headers = { "Cache-Control": "no-store" };
const projectId = createHash("sha256").update(inboxDirectory).digest("hex");

/**
 * Every Queue route answers only on this computer, and every change must come from the Queue page or the add-on.
 * This covers saving, editing and deleting fixes, screenshots, theme and appearance, not only handoff and History.
 */
export const onRequest: MiddlewareHandler = ({ request }, next) => {
  if (!isLoopbackHost(request)) {
    return Response.json({ error: "Pinpoint only answers requests addressed to this computer." }, { status: 403, headers });
  }
  const expectedProject = request.headers.get("X-Pinpoint-Project");
  if (expectedProject !== null && expectedProject !== projectId) {
    return Response.json({ error: "The running Queue belongs to a different project." }, { status: 409, headers });
  }
  if (!readOnly.has(request.method) && !isTrustedRequest(request)) {
    return Response.json({ error: "Use the Queue page or the Pinpoint add-on." }, { status: 403, headers });
  }
  return next();
};
