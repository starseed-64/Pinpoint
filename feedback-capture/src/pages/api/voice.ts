import type { APIRoute } from "astro";
import { isTrustedRequest } from "../../lib/agent.ts";
import { maxVoiceBytes, transcribeVoice, voiceReady, VoiceError } from "../../lib/voice.ts";

export const prerender = false;
const headers = { "Cache-Control": "no-store" };
function failure(error: unknown) {
  console.error("Pinpoint voice input failed.", error);
  return Response.json({ error: error instanceof Error ? error.message : "Could not transcribe voice." }, {
    status: error instanceof VoiceError ? error.status : 500, headers,
  });
}

export const GET: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Use Pinpoint to check local voice." }, { status: 403, headers });
  try { return Response.json({ ready: await voiceReady() }, { headers }); }
  catch (error) { return failure(error); }
};

export const POST: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Use Pinpoint to send dictation." }, { status: 403, headers });
  if (request.headers.get("content-type")?.split(";")[0] !== "audio/wav") return Response.json({ error: "Expected WAV audio." }, { status: 415, headers });
  if (Number(request.headers.get("content-length")) > maxVoiceBytes) return Response.json({ error: "Dictation is limited to 60 seconds." }, { status: 413, headers });
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new VoiceError("No audio was supplied.", 400);
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxVoiceBytes) { await reader.cancel(); throw new VoiceError("Dictation is limited to 60 seconds.", 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    return Response.json({ text: await transcribeVoice(Buffer.concat(chunks), request.signal, new URL(request.url).searchParams.get("partial") === "1") }, { headers });
  } catch (error) { return failure(error); }
};
