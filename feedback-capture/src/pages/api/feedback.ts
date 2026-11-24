import type { APIRoute } from "astro";
import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { categories, retiredCategories } from "../../lib/categories.ts";
import { inboxDirectory } from "../../lib/inbox.ts";

export const prerender = false;

const pageIndexPath = resolve(inboxDirectory, ".touchup-pages.json");
const maxFeedbackBytes = 16_000;
type Note = { name: string; content: string };
const noteTypes = new Set<string>(categories.map((category) => category.name));
const preservedTypes = new Set<string>([...noteTypes, ...retiredCategories]);
// A screenshot shares its note's name, with a .png extension.
const screenshotName = (noteName: string) => noteName.replace(/\.md$/, ".png");
let inboxOperation: Promise<void> = Promise.resolve();

function withInboxLock<T>(operation: () => Promise<T>) {
  const current = inboxOperation.then(operation);
  inboxOperation = current.then(() => undefined, () => undefined);
  return current;
}

function isMissingFile(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function storageError(error: unknown) {
  console.error("TouchUp could not access its feedback files.", error);
  return Response.json({ error: "Could not access the saved bugs. Check the server logs and folder permissions." }, { status: 500 });
}

// New notes carry their creation time in the filename; older notes fall back to their file time.
async function creationTime(name: string) {
  const stamped = /^fix-(\d{13})-/.exec(name);
  if (stamped) return Number(stamped[1]);
  try {
    return (await stat(resolve(inboxDirectory, name))).mtimeMs;
  } catch (error) {
    if (isMissingFile(error)) return 0;
    throw error;
  }
}

async function listFilenames() {
  try {
    const names = (await readdir(inboxDirectory)).filter((filename) => filename.endsWith(".md"));
    const times = new Map(await Promise.all(names.map(async (name) => [name, await creationTime(name)] as const)));
    return names.sort((a, b) => (times.get(b)! - times.get(a)!) || b.localeCompare(a));
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

async function readNotes(filenames: string[]) {
  const notes = await Promise.all(filenames.map(async (name) => {
    try {
      return { name, content: await readFile(resolve(inboxDirectory, name), "utf8") };
    } catch (error) {
      if (isMissingFile(error)) return undefined;
      throw error;
    }
  }));
  return notes.filter((note): note is Note => note !== undefined);
}

async function writeAtomicFile(path: string, content: string) {
  let mode: number | undefined;
  let times: { atime: Date; mtime: Date } | undefined;
  try {
    const existing = await stat(path);
    mode = existing.mode & 0o777;
    times = { atime: existing.atime, mtime: existing.mtime };
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, content, { flag: "wx", mode });
    if (mode !== undefined) await chmod(temporaryPath, mode);
    // Keep the original file time so rewriting a note never changes its position in the list.
    if (times) await utimes(temporaryPath, times.atime, times.mtime);
    await rename(temporaryPath, path);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

function normalizePageRoute(rawUrl: string) {
  const url = new URL(rawUrl);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  return `${url.origin}${pathname}`;
}

function getPageRouteFromNote(content: string) {
  const rawUrl = content.match(/^Page:\s*(https?:\/\/\S+)\s*$/m)?.[1]
    ?? content.match(/^Page:\s+.*\((https?:\/\/[^)\s]+)\)\s*$/m)?.[1]
    ?? content.match(/^- URL:\s*(https?:\/\/\S+)/m)?.[1];
  if (!rawUrl) return undefined;
  try {
    return normalizePageRoute(rawUrl);
  } catch {
    return undefined;
  }
}

async function readPageIndex(notes: Note[]) {
  let storedIndex: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(await readFile(pageIndexPath, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      storedIndex = parsed as Record<string, unknown>;
    } else {
      throw new Error("The TouchUp page index is not a JSON object.");
    }
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }

  const pageIndex: Record<string, string> = {};
  for (const note of notes) {
    const storedRoute = storedIndex[note.name];
    if (typeof storedRoute === "string" && storedRoute) {
      pageIndex[note.name] = normalizePageRoute(storedRoute);
      continue;
    }
    pageIndex[note.name] = getPageRouteFromNote(note.content) ?? "";
  }
  return pageIndex;
}

function compactText(value: string, limit: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}

function compactTarget(element: Record<string, unknown>) {
  const tag = typeof element.tag === "string" ? element.tag : "element";
  const selector = typeof element.selector === "string" ? element.selector : "";
  const attributes = element.attributes && typeof element.attributes === "object"
    ? element.attributes as Record<string, unknown>
    : {};
  const elementTestId = typeof attributes["data-testid"] === "string" ? attributes["data-testid"] : "";
  const ariaLabel = typeof attributes["aria-label"] === "string" ? attributes["aria-label"] : "";
  const testIdMatches = [...selector.matchAll(/\[data-testid="(?:\\.|[^"\\])*"\]/g)];
  const anchorMatch = testIdMatches[testIdMatches.length - 1];

  if (elementTestId) return `[data-testid=${JSON.stringify(elementTestId)}]`;
  const target = anchorMatch ? selector.slice(anchorMatch.index).trim() : selector;
  if (ariaLabel) {
    return `${target || tag}[aria-label=${JSON.stringify(ariaLabel)}]`;
  }
  return target || tag;
}

function noteField(content: string, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return content.match(new RegExp(`^(?:-\\s*)?(?:\\*\\*)?${escaped}:(?:\\*\\*)?\\s*(.*)$`, "m"))?.[1]?.trim();
}

function compactNoteContent(content: string) {
  let target = noteField(content, "Target");
  const typeLine = preservedTypes.has(noteField(content, "Type") ?? "") ? `**Type:** ${noteField(content, "Type")}\n` : "";
  const fixLabel = /^(?:-[ \t]*)?(?:\*\*)?Fix:(?:\*\*)?[ \t]*/m.exec(content);
  let fix = fixLabel ? content.slice(fixLabel.index + fixLabel[0].length).trim() : undefined;
  if (target && fix) return `**Target:** ${target}\n${typeLine}**Fix:** ${fix}\n`;
  const legacyText = noteField(content, "Text") ?? noteField(content, "Visible text") ?? "";
  const attributesValue = noteField(content, "Attributes");
  let attributes: Record<string, unknown> = {};
  if (attributesValue) {
    try {
      const parsed: unknown = JSON.parse(attributesValue);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) attributes = parsed as Record<string, unknown>;
    } catch {
      attributes = {};
    }
  }

  if (!target) {
    const selector = noteField(content, "Selector")?.replace(/^`|`$/g, "") ?? "";
    const tag = noteField(content, "Element") ?? "element";
    if (selector) target = compactTarget({ tag, selector, attributes });
  }

  if (!fix) {
    const sectionIndex = content.search(/^## Requested changes\s*$/m);
    if (sectionIndex >= 0) fix = content.slice(sectionIndex).replace(/^## Requested changes\s*/, "").trim();
  }
  if (!target || !fix) return content;

  const ariaLabel = typeof attributes["aria-label"] === "string" ? attributes["aria-label"].trim() : "";
  if (legacyText && legacyText.toLowerCase() !== ariaLabel.toLowerCase() && !target.toLowerCase().includes(legacyText.toLowerCase())) {
    target = `${target} ${JSON.stringify(compactText(legacyText, 120))}`;
  }
  return `**Target:** ${target}\n${typeLine}**Fix:** ${fix}\n`;
}

function withPageMetadata(content: string, route: string, hasMultiplePages: boolean) {
  const compacted = compactNoteContent(content);
  const withoutPageMetadata = compacted.replace(/^(?:(?:Page:|-[ \t]*(?:Page:|URL:))[^\r\n]*(?:\r?\n|$))+/, "");
  return hasMultiplePages && route ? `Page: ${route}\n${withoutPageMetadata}` : withoutPageMetadata;
}

async function syncPageMetadata(notes: Note[], pageIndex: Record<string, string>) {
  const validIndex = Object.fromEntries(notes.map(({ name }) => [name, pageIndex[name] ?? ""]));
  const hasMultiplePages = new Set(Object.values(validIndex).filter(Boolean)).size > 1;
  if (notes.length) await writeAtomicFile(pageIndexPath, JSON.stringify(validIndex));
  else await rm(pageIndexPath, { force: true });

  for (const note of notes) {
    const next = withPageMetadata(note.content, validIndex[note.name], hasMultiplePages);
    if (next !== note.content) await writeAtomicFile(resolve(inboxDirectory, note.name), next);
  }
}

export const GET: APIRoute = async ({ request }) => {
  const searchParams = new URL(request.url).searchParams;
  if (searchParams.has("health")) {
    return Response.json({
      app: "TouchUp",
      projectId: createHash("sha256").update(inboxDirectory).digest("hex"),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  return withInboxLock(async () => {
    const filenames = await listFilenames();
    if (searchParams.has("count")) {
      return Response.json({ count: filenames.length }, { headers: { "Cache-Control": "no-store" } });
    }
    const notes = await readNotes(filenames);
    const pageIndex = await readPageIndex(notes);
    const hasMultiplePages = new Set(Object.values(pageIndex).filter(Boolean)).size > 1;
    const screenshots = new Set((await readdir(inboxDirectory).catch(() => [] as string[])).filter((filename) => filename.endsWith(".png")));
    const items = notes.map(({ name, content }) => ({
      name,
      content: withPageMetadata(content, pageIndex[name], hasMultiplePages),
      ...(screenshots.has(screenshotName(name)) ? { screenshot: true } : {}),
    }));

    return Response.json({ items }, { headers: { "Cache-Control": "no-store" } });
  }).catch(storageError);
};

export const POST: APIRoute = async ({ request }) => {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxFeedbackBytes) {
    return Response.json({ error: "Feedback is too large." }, { status: 413 });
  }

  let payload: Record<string, unknown>;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing JSON body.");
    const decoder = new TextDecoder();
    let bytesRead = 0;
    let json = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytesRead += value.byteLength;
        if (bytesRead > maxFeedbackBytes) {
          await reader.cancel();
          return Response.json({ error: "Feedback is too large." }, { status: 413 });
        }
        json += decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
    const parsed: unknown = JSON.parse(json + decoder.decode());
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON object.");
    payload = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Expected a JSON feedback record." }, { status: 400 });
  }

  const page = payload.page && typeof payload.page === "object" ? payload.page as Record<string, unknown> : {};
  const element = payload.element && typeof payload.element === "object" ? payload.element as Record<string, unknown> : {};
  const comment = typeof payload.comment === "string" ? payload.comment.trim() : "";
  if (!comment || comment.length > 5000) {
    return Response.json({ error: "Add feedback (up to 5,000 characters)." }, { status: 400 });
  }
  if (typeof page.url !== "string" || typeof element.selector !== "string") {
    return Response.json({ error: "The page and selected element are required." }, { status: 400 });
  }

  let pageRoute: string;
  try {
    pageRoute = normalizePageRoute(page.url);
  } catch {
    return Response.json({ error: "The page URL is invalid." }, { status: 400 });
  }

  const filename = `fix-${Date.now()}-${randomUUID().slice(0, 8)}.md`;
  const visibleText = typeof element.text === "string" ? compactText(element.text, 120) : "";
  const attributes = element.attributes && typeof element.attributes === "object"
    ? element.attributes as Record<string, unknown>
    : {};
  const ariaLabel = typeof attributes["aria-label"] === "string" ? compactText(attributes["aria-label"], 120) : "";
  const target = compactTarget(element);
  const targetWithText = visibleText
    && visibleText.toLowerCase() !== ariaLabel.toLowerCase()
    && !target.toLowerCase().includes(visibleText.toLowerCase())
    ? `${target} ${JSON.stringify(visibleText)}`
    : target;
  const noteType = typeof payload.tag === "string" ? payload.tag.charAt(0).toUpperCase() + payload.tag.slice(1).toLowerCase() : "";
  const typeLine = noteTypes.has(noteType) ? `**Type:** ${noteType}\n` : "";
  const markdown = `Page: ${pageRoute}\n**Target:** ${targetWithText}\n${typeLine}**Fix:** ${comment}\n`;

  return withInboxLock(async () => {
    await mkdir(inboxDirectory, { recursive: true });
    const notes = await readNotes(await listFilenames());
    const pageIndex = await readPageIndex(notes);
    await writeFile(resolve(inboxDirectory, filename), markdown, { flag: "wx" });
    notes.push({ name: filename, content: markdown });
    pageIndex[filename] = pageRoute;
    await syncPageMetadata(notes, pageIndex);
    return Response.json({ name: filename }, { status: 201 });
  }).catch(storageError);
};

export const PUT: APIRoute = async ({ request }) => {
  const filename = new URL(request.url).searchParams.get("name") ?? "";
  if (!/^[\w.-]+\.md$/.test(filename)) {
    return Response.json({ error: "Invalid feedback filename." }, { status: 400 });
  }

  let fix = "";
  let nextType: string | undefined;
  try {
    const text = await request.text();
    if (Buffer.byteLength(text) > maxFeedbackBytes) {
      return Response.json({ error: "Feedback is too large." }, { status: 413 });
    }
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object" && "fix" in parsed && typeof parsed.fix === "string") fix = parsed.fix.trim();
    else throw new Error("Missing fix.");
    if ("type" in parsed && parsed.type !== undefined) {
      if (typeof parsed.type !== "string" || (parsed.type !== "" && !noteTypes.has(parsed.type))) {
        return Response.json({ error: "Unknown category." }, { status: 400 });
      }
      nextType = parsed.type;
    }
  } catch {
    return Response.json({ error: "Expected a JSON object with a fix." }, { status: 400 });
  }
  if (!fix || fix.length > 5000) {
    return Response.json({ error: "Add a fix (up to 5,000 characters)." }, { status: 400 });
  }

  return withInboxLock(async () => {
    const notes = await readNotes(await listFilenames());
    const note = notes.find((candidate) => candidate.name === filename);
    if (!note) return Response.json({ error: "Feedback file not found." }, { status: 404 });

    const pageIndex = await readPageIndex(notes);
    const compacted = compactNoteContent(note.content);
    const fixLabel = /^\*\*Fix:\*\*[ \t]*/m.exec(compacted);
    if (!fixLabel) return Response.json({ error: "This report has no fix section to edit." }, { status: 422 });

    let head = compacted.slice(0, fixLabel.index);
    if (nextType !== undefined) head = `${head.replace(/^\*\*Type:\*\*[^\n]*\n/m, "")}${nextType ? `**Type:** ${nextType}\n` : ""}`;
    note.content = `${head}${fixLabel[0]}${fix}\n`;
    await writeAtomicFile(resolve(inboxDirectory, filename), note.content);
    await syncPageMetadata(notes, pageIndex);
    return Response.json({ name: filename });
  }).catch(storageError);
};

export const DELETE: APIRoute = async ({ request }) => withInboxLock(async () => {
  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("all") === "1") {
    const filenames = await listFilenames();
    await Promise.all(filenames.map((filename) => unlink(resolve(inboxDirectory, filename))));
    const pictures = (await readdir(inboxDirectory).catch(() => [] as string[])).filter((filename) => /^fix-[\w.-]+\.png$/.test(filename));
    await Promise.all(pictures.map((filename) => rm(resolve(inboxDirectory, filename), { force: true })));
    await rm(pageIndexPath, { force: true });
    return Response.json({ deleted: filenames.length });
  }

  const filename = searchParams.get("name") ?? "";
  if (!/^[\w.-]+\.md$/.test(filename)) {
    return Response.json({ error: "Invalid feedback filename." }, { status: 400 });
  }

  try {
    await unlink(resolve(inboxDirectory, filename));
  } catch (error) {
    if (isMissingFile(error)) return Response.json({ error: "Feedback file not found." }, { status: 404 });
    throw error;
  }
  await rm(resolve(inboxDirectory, screenshotName(filename)), { force: true });

  const notes = await readNotes(await listFilenames());
  await syncPageMetadata(notes, await readPageIndex(notes));
  return new Response(null, { status: 204 });
}).catch(storageError);