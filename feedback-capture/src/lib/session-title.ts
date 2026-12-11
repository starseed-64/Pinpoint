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

/**
 * The chat Pinpoint just opened: created in this project's folder since the launch, and not among the chats that
 * already existed. When two chats qualify, the right one is unknowable, so none is renamed rather than the wrong one.
 */
export function findNewSession(sessions: SessionSummary[], startedAt: number, directory = projectDirectory, known: ReadonlySet<string> = new Set()) {
  const candidates = sessions.filter((session) => !known.has(session.resource)
    && Date.parse(session.createdAt ?? "") >= startedAt - 5000
    && (session.workingDirectories ?? []).some((uri) => samePath(uri, directory)));
  return candidates.length === 1 ? candidates[0] : undefined;
}

async function connectedEndpoints() {
  if (process.env.PINPOINT_CODE_COMMAND && process.env.PINPOINT_NAME_SESSIONS !== "1") return [];
  for (const command of codeCommands()) {
    const endpoints = await endpointsOf(command);
    if (endpoints.length > 0) return endpoints;
  }
  return [];
}

/** The chats that exist before Pinpoint opens one, so a chat the user opens at the same moment is never renamed. */
export async function existingSessions(): Promise<Set<string>> {
  const known = new Set<string>();
  for (const entry of await connectedEndpoints()) {
    try {
      await withHost(entry, async (call) => {
        const { items } = await call("listSessions", {}) as { items?: SessionSummary[] };
        for (const session of items ?? []) known.add(session.resource);
      });
    } catch (error) {
      console.warn("Pinpoint could not list existing agent chats.", error instanceof Error ? error.message : error);
    }
  }
  return known;
}

/**
 * VS Code names a new chat itself and replaces any name given in the request a moment later, and `code chat` has no
 * title option. This asks the local agent host to apply the name the way a manual rename does, and keeps it for a
 * short while so the generated title cannot win. Best effort: failures leave VS Code's own title.
 */
export async function nameAgentSession(title: string, startedAt: number, known: ReadonlySet<string> = new Set()): Promise<boolean> {
  for (const entry of await connectedEndpoints()) {
    try {
      if (await withHost(entry, (call) => keepName(call, title, startedAt, known))) return true;
    } catch (error) {
      console.warn("Pinpoint could not name the agent chat.", error instanceof Error ? error.message : error);
    }
  }
  return false;
}

type Call = (method: string, params: unknown) => Promise<any>;

async function withHost<T>(entry: Endpoint, use: (call: Call) => Promise<T>) {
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
  socket.onclose = () => { for (const request of pending.values()) request.reject(new Error("The agent host connection closed.")); pending.clear(); };
  const call: Call = (method, params) => new Promise((resolveCall, rejectCall) => {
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
    return await use(call);
  } finally {
    socket.onclose = null;
    socket.close();
  }
}

async function keepName(call: Call, title: string, startedAt: number, known: ReadonlySet<string>) {
  let clientSeq = 0;
  let chosen: string | undefined;
  const deadline = Date.now() + watchMs;
  while (Date.now() < deadline) {
    const { items } = await call("listSessions", {}) as { items?: SessionSummary[] };
    // Once a chat is chosen, only that chat is ever renamed, even if another one appears later.
    const session = chosen ? items?.find((item) => item.resource === chosen) : findNewSession(items ?? [], startedAt, projectDirectory, known);
    if (session) {
      chosen = session.resource;
      if (session.title !== title) await call("dispatchAction", { channel: session.resource, clientSeq: ++clientSeq, action: { type: "session/titleChanged", title } });
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, pollMs));
  }
  return chosen !== undefined;
}
