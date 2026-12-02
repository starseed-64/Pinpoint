import type { APIRoute } from "astro";
import { bundledSkillPath, ensureSkill, installedSkillPath, isTrustedRequest, launchAgent, writeRequestFile } from "../../lib/agent.ts";
import { HistoryError, inspectBatch, isBatchId, requestRollback, submitBatch } from "../../lib/history.ts";
import { isNoteFilename } from "../../lib/inbox.ts";
import { agentPrompt, agentRequest, batchTitle, handoffText } from "../../../extension/handoff.mjs";

export const prerender = false;
const headers = { "Cache-Control": "no-store" };

function failure(error: unknown) {
  console.error("Pinpoint could not hand off to the agent.", error);
  return Response.json({ error: error instanceof Error ? error.message : "Could not hand off to the agent." }, { status: error instanceof HistoryError ? error.status : 500, headers });
}

// One call saves the batch, makes sure the agent skill is installed, and opens the agent with the request running.
export const POST: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Send from the Queue page or the Pinpoint add-on." }, { status: 403, headers });
  let payload: unknown;
  try {
    const text = await request.text();
    if (Buffer.byteLength(text) > 2048) return Response.json({ error: "Handoff request is too large." }, { status: 413, headers });
    payload = JSON.parse(text);
  } catch {
    return Response.json({ error: "Expected a handoff action." }, { status: 400, headers });
  }
  if (!payload || typeof payload !== "object" || !("action" in payload)) return Response.json({ error: "Expected a handoff action." }, { status: 400, headers });
  try {
    const locale = "locale" in payload && typeof payload.locale === "string" ? payload.locale : undefined;
    let batchId: string, count: number, command: string, prompt: string, request: string, inlinePrompt: string;
    if (payload.action === "submit") {
      const batch = await submitBatch();
      batchId = batch.id;
      count = batch.fixes.length;
      command = `/TouchUp batch ${batchId}`;
      const title = batchTitle(batch.submittedAt, locale);
      prompt = agentPrompt("batch", batchId, undefined, title);
      request = agentRequest("batch", batchId);
      inlinePrompt = agentPrompt("batch", batchId, undefined, title, true);
    } else if (payload.action === "rollback" && "batchId" in payload && isBatchId(payload.batchId)) {
      const name = "name" in payload ? payload.name : undefined;
      if (name !== undefined && (typeof name !== "string" || !isNoteFilename(name))) return Response.json({ error: "Invalid history fix." }, { status: 400, headers });
      const result = await requestRollback(payload.batchId, name);
      batchId = payload.batchId;
      count = result.count;
      command = result.command;
      const title = batchTitle((await inspectBatch(batchId)).submittedAt, locale);
      prompt = agentPrompt("rollback", batchId, name, title);
      request = agentRequest("rollback", batchId, name);
      inlinePrompt = agentPrompt("rollback", batchId, name, title, true);
    } else {
      return Response.json({ error: "Unknown handoff action." }, { status: 400, headers });
    }
    let skillFile: string;
    try {
      skillFile = (await ensureSkill()).path;
    } catch (error) {
      console.error("Pinpoint could not install its agent skill; attaching the bundled copy instead.", error);
      skillFile = await bundledSkillPath().catch(() => installedSkillPath());
    }
    let requestFile: string | undefined;
    try {
      requestFile = await writeRequestFile(batchId, request);
    } catch (error) {
      console.error("Pinpoint could not save the request file; sending the request in the chat instead.", error);
    }
    const launch = await launchAgent(requestFile ? prompt : inlinePrompt, skillFile, requestFile);
    return Response.json({
      batchId,
      count,
      launched: launch.launched,
      ...(launch.launched ? {} : { reason: launch.reason, fallbackText: handoffText(command) }),
    }, { headers });
  } catch (error) {
    return failure(error);
  }
};
