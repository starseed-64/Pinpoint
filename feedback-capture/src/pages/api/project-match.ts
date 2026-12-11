import { access, readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { APIRoute } from "astro";
import { isTrustedRequest } from "../../lib/agent.ts";
import { projectDirectory } from "../../lib/inbox.ts";

export const prerender = false;
const headers = { "Cache-Control": "no-store" };
const missing = (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT";

export const GET: APIRoute = async ({ request }) => {
  if (!isTrustedRequest(request)) return Response.json({ error: "Use the Pinpoint add-on to match a project." }, { status: 403, headers });
  const page = new URL(request.url).searchParams.get("page");
  if (!page || page.length > 8192) return Response.json({ error: "A local file address is required." }, { status: 400, headers });
  let path: string;
  try {
    const url = new URL(page);
    if (url.protocol !== "file:") return Response.json({ matched: false }, { headers });
    if (url.hostname) return Response.json({ error: "The local file address must be on this computer." }, { status: 400, headers });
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
      for (const rel of [".github/skills/pinpoint/SKILL.md", ".agents/skills/pinpoint/SKILL.md"]) {
        const skill = join(directory, rel);
        try {
          const content = await readFile(skill, "utf8");
          const frontmatter = content.match(/^---\r?\n([\s\S]*?)^---\s*$/m)?.[1] ?? "";
          const valid = /^name:\s*pinpoint\s*$/m.test(frontmatter);
          return Response.json({ matched: resolve(directory) === root && valid }, { headers });
        } catch (error) {
          if (!missing(error)) throw error;
        }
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
