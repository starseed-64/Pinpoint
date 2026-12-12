import { access, readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { APIRoute } from "astro";
import { isTrustedRequest } from "../../lib/agent.ts";
import { projectDirectory } from "../../lib/inbox.ts";

export const prerender = false;
const headers = { "Cache-Control": "no-store" };
const missing = (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT";

async function checkPinpointSkill(directory: string): Promise<boolean | null> {
  let found = false;
  for (const rel of [".github/skills/pinpoint/SKILL.md", ".agents/skills/pinpoint/SKILL.md"]) {
    const skill = join(directory, rel);
    try {
      const content = await readFile(skill, "utf8");
      found = true;
      const frontmatter = content.match(/^---\r?\n([\s\S]*?)^---\s*$/m)?.[1] ?? "";
      if (/^name:\s*pinpoint\s*$/m.test(frontmatter)) return true;
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  return found ? false : null;
}

async function readAllowedSiteOrigins(root: string): Promise<Set<string>> {
  const allowed = new Set<string>();
  try {
    const raw = await readFile(join(root, ".pinpoint-sites.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { origins?: unknown }).origins)
        ? (parsed as { origins: unknown[] }).origins
        : [];
    for (const item of list) {
      if (typeof item !== "string" || !item.trim()) continue;
      try {
        const parsedUrl = new URL(item.trim());
        if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
          allowed.add(parsedUrl.origin.toLowerCase());
        }
      } catch {
        // Ignore malformed entries
      }
    }
  } catch (error) {
    if (!missing(error)) throw error;
  }
  return allowed;
}

export const GET: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Use the Pinpoint add-on to match a project." }, { status: 403, headers });
  const page = new URL(request.url).searchParams.get("page");
  if (!page || page.length > 8192) return Response.json({ error: "A page address is required." }, { status: 400, headers });

  let url: URL;
  try {
    url = new URL(page);
  } catch {
    return Response.json({ error: "The page address is invalid." }, { status: 400, headers });
  }

  // Allow explicitly allowlisted http(s) origins configured in <projectRoot>/.pinpoint-sites.json
  if (url.protocol === "http:" || url.protocol === "https:") {
    try {
      const root = await realpath(projectDirectory);
      const allowedOrigins = await readAllowedSiteOrigins(root);
      if (!allowedOrigins.has(url.origin.toLowerCase())) {
        return Response.json({ matched: false }, { headers });
      }
      return Response.json({ matched: (await checkPinpointSkill(root)) === true }, { headers });
    } catch (error) {
      console.error("Pinpoint could not match the project site.", error);
      return Response.json({ error: "Could not check the local project. Check file permissions and retry." }, { status: 500, headers });
    }
  }

  let path: string;
  if (url.protocol !== "file:") return Response.json({ matched: false }, { headers });
  if (url.hostname) return Response.json({ error: "The local file address must be on this computer." }, { status: 400, headers });
  try {
    path = fileURLToPath(url);
  } catch {
    return Response.json({ error: "The local file address is invalid." }, { status: 400, headers });
  }

  try {
    const root = await realpath(projectDirectory);
    let file: string;
    try { file = await realpath(path); } catch (error) {
      if (missing(error)) return Response.json({ matched: false }, { headers });
      throw error;
    }
    const within = relative(root, file);
    if (!within || within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within) || !(await stat(file)).isFile()) {
      return Response.json({ matched: false }, { headers });
    }
    for (let directory = dirname(file); ; directory = dirname(directory)) {
      const skillState = await checkPinpointSkill(directory);
      if (skillState !== null) {
        return Response.json({ matched: resolve(directory) === root && skillState }, { headers });
      }
      if (directory === root) break;
      try {
        await access(join(directory, ".git"));
        return Response.json({ matched: false }, { headers });
      } catch (error) {
        if (!missing(error)) throw error;
      }
    }
    return Response.json({ matched: false }, { headers });
  } catch (error) {
    console.error("Pinpoint could not match the local project.", error);
    return Response.json({ error: "Could not check the local project. Check file permissions and retry." }, { status: 500, headers });
  }
};
