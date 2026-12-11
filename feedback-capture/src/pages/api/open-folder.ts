import type { APIRoute } from "astro";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { inboxDirectory } from "../../lib/inbox.ts";

export const prerender = false;

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function openInFileManager(directory: string) {
  const [command, args] = process.platform === "darwin"
    ? ["open", [directory]]
    : process.platform === "win32"
      ? ["explorer.exe", [directory]]
      : ["xdg-open", [directory]];
  return new Promise<void>((resolveOpen, rejectOpen) => {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    child.once("error", rejectOpen);
    child.once("spawn", () => {
      child.unref();
      resolveOpen();
    });
  });
}

// Opens only this project's Pinpoint folder; the path never comes from the request.
export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Open the folder from the Queue page." }, { status: 403 });
  }
  try {
    await mkdir(inboxDirectory, { recursive: true });
    await openInFileManager(inboxDirectory);
    return Response.json({ path: inboxDirectory });
  } catch (error) {
    console.error("Pinpoint could not open its folder.", error);
    return Response.json({ error: "Could not open the folder. Open it manually.", path: inboxDirectory }, { status: 500 });
  }
};
