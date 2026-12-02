import { execFile } from "node:child_process";
import { Agent, WebSocket } from "undici";
import { codeCommands } from "./agent.ts";
import { projectDirectory } from "./inbox.ts";

type Endpoint = { connectionToken: string; endpoint: { type: "socket"; path: string } | { type: "tcp"; host: string; port: number } };
type SessionSummary = { resource: string; title?: string; createdAt?: string; workingDirectories?: string[] };

const pollMs = 1000;
const watchMs = 45_000;

function endpointsOf(command: string): Promise<Endpoint[]> {
  return new Promise((resolveEndpoints) => {
    execFile(command, ["agent", "endpoints"], { timeout: 10_000, maxBuffer: 1_000_000, windowsHide: true, shell: process.platform === "win32" && /\.cmd$/i.test(command) }, (error, stdout) => {
      if (error) return resolveEndpoints([]);
      try {
        const parsed = JSON.parse(stdout) as { endpoints?: Endpoint[] };
        resolveEndpoints((parsed.endpoints ?? []).filter((entry) => typeof entry.connectionToken === "string" && (entry.endpoint?.type === "socket" || entry.endpoint?.type === "tcp")));
      } catch {
        resolveEndpoints([]);
      }
    });
  });
}

const samePath = (uri: string, directory: string) => {
  try {
    const decoded = decodeURIComponent(new URL(uri).pathname).replace(/\/+$/, "");
    const wanted = directory.replaceAll("\\", "/").replace(/^\/?/, "/").replace(/\/+$/, "");
    return process.platform === "win32" || process.platform === "darwin" ? decoded.toLowerCase() === wanted.toLowerCase() : decoded === wanted;
  } catch {
    return false;
  }
};

/** The chat Pinpoint just opened: the newest one created since the launch in this project's folder. */
export function findNewSession(sessions: SessionSummary[], startedAt: number, directory = projectDirectory) {
  return sessions
    .filter((session) => Date.parse(session.createdAt ?? "") >= startedAt - 5000 && (session.workingDirectories ?? []).some((uri) => samePath(uri, directory)))
    .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""))[0];
}

/**
 * VS Code names a new chat itself and replaces any name given in the request a moment later, and `code chat` has no
 * title option. This asks the local agent host to apply the name the way a manual rename does, and keeps it for a
 * short while so the generated title cannot win. Best effort: failures leave VS Code's own title.
 */
export async function nameAgentSession(title: string, startedAt: number): Promise<boolean> {
  if (process.env.PINPOINT_CODE_COMMAND && process.env.PINPOINT_NAME_SESSIONS !== "1") return false;
  let endpoints: Endpoint[] = [];
  for (const command of codeCommands()) {
    endpoints = await endpointsOf(command);
    if (endpoints.length > 0) break;
  }
  for (const entry of endpoints) {
    try {
      if (await nameOnEndpoint(entry, title, startedAt)) return true;
    } catch (error) {
      console.warn("Pinpoint could not name the agent chat.", error instanceof Error ? error.message : error);
    }
  }
  return false;
}

async function nameOnEndpoint(entry: Endpoint, title: string, startedAt: number) {
  const token = encodeURIComponent(entry.connectionToken);
  const socket = entry.endpoint.type === "socket"
    ? new WebSocket(`ws://localhost/?tkn=${token}`, { dispatcher: new Agent({ connect: { socketPath: entry.endpoint.path } }) })
    : new WebSocket(`ws://${entry.endpoint.host}:${entry.endpoint.port}/?tkn=${token}`);
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  let nextId = 0;
  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: unknown; error?: unknown };
      const request = typeof message.id === "number" ? pending.get(message.id) : undefined;
      if (!request || message.id === undefined) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(JSON.stringify(message.error)));
      else request.resolve(message.result);
    } catch {
      // Notifications and anything else are not needed here.
    }
  };
  const closed = () => { for (const request of pending.values()) request.reject(new Error("The agent host connection closed.")); pending.clear(); };
  socket.onclose = closed;
  const call = (method: string, params: unknown) => new Promise<any>((resolveCall, rejectCall) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); rejectCall(new Error(`${method} timed out`)); }, 10_000);
    pending.set(id, { resolve: (value) => { clearTimeout(timer); resolveCall(value); }, reject: (error) => { clearTimeout(timer); rejectCall(error); } });
    socket.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
  });
  await new Promise<void>((resolveOpen, rejectOpen) => {
    socket.onopen = () => resolveOpen();
    socket.onerror = () => rejectOpen(new Error("Could not connect to the agent host."));
  });
  try {
    await call("initialize", { clientId: `pinpoint-${process.pid}-${Date.now()}`, protocolVersions: ["1.0.0"], clientInfo: { name: "pinpoint", version: "1" } });
    let clientSeq = 0;
    let found = false;
    const deadline = Date.now() + watchMs;
    while (Date.now() < deadline) {
      const { items } = await call("listSessions", {}) as { items?: SessionSummary[] };
      const session = findNewSession(items ?? [], startedAt);
      if (session) {
        found = true;
        if (session.title !== title) await call("dispatchAction", { channel: session.resource, clientSeq: ++clientSeq, action: { type: "session/titleChanged", title } });
      }
      await new Promise((resolveDelay) => setTimeout(resolveDelay, pollMs));
    }
    return found;
  } finally {
    socket.onclose = null;
    socket.close();
  }
}
