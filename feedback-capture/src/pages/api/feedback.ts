import type { APIRoute } from "astro";
import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, readdir, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { categories, retiredCategories } from "../../lib/categories.ts";
import { isTrustedRequest } from "../../lib/agent.ts";
import { inboxDirectory, isNoteFilename, legacyInboxNotice, projectDirectory, withInboxLock } from "../../lib/inbox.ts";
import { readScreenshotSelection } from "../../lib/screenshot.ts";
import manifest from "../../../extension/manifest.json" with { type: "json" };

export const prerender = false;

const pageIndexPath = resolve(inboxDirectory, ".pinpoint-pages.json");
const sequencePath = resolve(inboxDirectory, ".pinpoint-sequences.json");
const maxFeedbackBytes = 16_000;
type Note = { name: string; content: string };
const noteTypes = new Set<string>(categories.map((category) => category.name));
const preservedTypes = new Set<string>([...noteTypes, ...retiredCategories]);
// A screenshot shares its note's name, with a .png extension.
const screenshotName = (noteName: string) => noteName.replace(/\.md$/, ".png");

function isMissingFile(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function storageError(error: unknown) {
  console.error("Pinpoint could not access its feedback files.", error);
  return Response.json({ error: "Could not access the saved fixes. Check the server logs and folder permissions." }, { status: 500 });
}

// Legacy timestamp names retain their creation time; sequential names use the preserved file time.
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
    return names.sort((a, b) => (times.get(b)! - times.get(a)!) || b.localeCompare(a, undefined, { numeric: true }));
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

async function createNote(markdown: string, filenames: string[]) {
  const projectName = Array.from(basename(projectDirectory).normalize("NFC").replace(/[^\p{L}\p{N}_.-]+/gu, "-")).slice(0, 40).join("");
  if (!projectName) throw new Error("Cannot derive a project name from FEEDBACK_PROJECT_ROOT.");
  const now = new Date();
  const date = [now.getDate(), now.getMonth() + 1, now.getFullYear()].map((part) => String(part).padStart(2, "0")).join("-");
  const prefix = `Fix-${projectName}-${date}-`;
  const sequences: Record<string, number> = {};
  try {
    const stored: unknown = JSON.parse(await readFile(sequencePath, "utf8"));
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) throw new Error("The Pinpoint sequence index is not a JSON object.");
    for (const [day, value] of Object.entries(stored)) {
      if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("The Pinpoint sequence index contains an invalid counter.");
      sequences[day] = value;
    }
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
  let sequence = sequences[date] ?? 0;
  for (const name of filenames) {
    if (!name.startsWith(prefix)) continue;
    const match = /^(\d+)\.md$/.exec(name.slice(prefix.length));
    if (!match) continue;
    const value = Number(match[1]);
    if (!Number.isSafeInteger(value)) throw new Error("An existing fix has an invalid sequence number.");
    sequence = Math.max(sequence, value);
  }
  while (true) {
    sequence++;
    if (!Number.isSafeInteger(sequence)) throw new Error("The daily fix sequence is exhausted.");
    const name = `${prefix}${String(sequence).padStart(3, "0")}.md`;
    // Reserve the number before creating the note; deletion never frees a number.
    await writeAtomicFile(sequencePath, JSON.stringify({ ...sequences, [date]: sequence }));
    try {
      await writeFile(resolve(inboxDirectory, name), markdown, { flag: "wx" });
      return name;
    } catch (error) {
      if (!(error instanceof Error) || !("code" in error) || error.code !== "EEXIST") throw error;
    }
  }
}

function normalizePageRoute(rawUrl: string) {
  // Routes saved by earlier versions for file:// pages look like "null/Users/…" because file URLs have an opaque origin.
  const url = new URL(rawUrl.startsWith("null/") ? `file:///${rawUrl.slice(5)}` : rawUrl);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.origin === "null" ? `${url.protocol}//${pathname}` : `${url.origin}${pathname}`;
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
      throw new Error("The Pinpoint page index is not a JSON object.");
    }
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }

  const pageIndex: Record<string, string> = {};
  for (const note of notes) {
    const storedRoute = storedIndex[note.name];
    if (typeof storedRoute === "string" && storedRoute) {
      try {
        pageIndex[note.name] = normalizePageRoute(storedRoute);
        continue;
      } catch {
        // A damaged index entry must not make every other fix unreadable; fall back to the note itself.
      }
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
    if (searchParams.has("details") && !isTrustedRequest(request)) {
      return Response.json({ error: "Use the Queue page or the Pinpoint add-on." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({
      app: manifest.name,
      extensionId: manifest.browser_specific_settings.gecko.id,
      version: manifest.version,
      projectId: createHash("sha256").update(inboxDirectory).digest("hex"),
      ...(searchParams.has("details") ? { projectRoot: projectDirectory, kitDirectory: process.cwd(), platform: process.platform, projectGuard: true } : {}),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  return withInboxLock(async () => {
    if (searchParams.has("count")) {
      // The popup only needs a number, so skip reading every file's timestamp for sorting.
      const count = await readdir(inboxDirectory).then((names) => names.filter((name) => name.endsWith(".md")).length, (error) => {
        if (isMissingFile(error)) return 0;
        throw error;
      });
      return Response.json({ count }, { headers: { "Cache-Control": "no-store" } });
    }
    const filenames = await listFilenames();
    const notes = await readNotes(filenames);
    const pageIndex = await readPageIndex(notes);
    const hasMultiplePages = new Set(Object.values(pageIndex).filter(Boolean)).size > 1;
    const screenshots = new Set((await readdir(inboxDirectory).catch(() => [] as string[])).filter((filename) => filename.endsWith(".png")));
    const items = await Promise.all(notes.map(async ({ name, content }) => {
      let selection;
      if (screenshots.has(screenshotName(name))) {
        try {
          selection = await readScreenshotSelection(resolve(inboxDirectory,screenshotName(name)));
        } catch (error) {
          if (!isMissingFile(error)) throw error;
        }
      }
      return {
        name,content:withPageMetadata(content,pageIndex[name],hasMultiplePages),
        ...(screenshots.has(screenshotName(name)) ? {screenshot:true,...(selection ? {selection} : {})} : {}),
      };
    }));

    return Response.json({ items, ...(legacyInboxNotice ? { notice: legacyInboxNotice } : {}) }, { headers: { "Cache-Control": "no-store" } });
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

  const visibleText = typeof element.text === "string" ? compactText(element.text, 120) : "";
  const attributes = element.attributes && typeof element.attributes === "object"
    ? element.attributes as Record<string, unknown>
    : {};
  const ariaLabel = typeof attributes["aria-label"] === "string" ? compactText(attributes["aria-label"], 120) : "";
  const target = compactTarget(element);
  const targetWithText = visibleText
    && (element.textSelection === true || (
      visibleText.toLowerCase() !== ariaLabel.toLowerCase()
      && !target.toLowerCase().includes(visibleText.toLowerCase())
    ))
    ? `${target} ${JSON.stringify(visibleText)}`
    : target;
  const noteType = typeof payload.tag === "string" ? payload.tag.charAt(0).toUpperCase() + payload.tag.slice(1).toLowerCase() : "";
  const typeLine = noteTypes.has(noteType) ? `**Type:** ${noteType}\n` : "";
  const markdown = `Page: ${pageRoute}\n**Target:** ${targetWithText}\n${typeLine}**Fix:** ${comment}\n`;

  return withInboxLock(async () => {
    await mkdir(inboxDirectory, { recursive: true });
    const notes = await readNotes(await listFilenames());
    const pageIndex = await readPageIndex(notes);
    const filename = await createNote(markdown, notes.map((note) => note.name));
    notes.push({ name: filename, content: markdown });
    pageIndex[filename] = pageRoute;
    await syncPageMetadata(notes, pageIndex);
    return Response.json({ name: filename }, { status: 201 });
  }).catch(storageError);
};

export const PUT: APIRoute = async ({ request }) => {
  const filename = new URL(request.url).searchParams.get("name") ?? "";
  if (!isNoteFilename(filename)) {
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
    if (!fixLabel) return Response.json({ error: "This note has no fix section to edit." }, { status: 422 });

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
    const pictures = (await readdir(inboxDirectory).catch(() => [] as string[])).filter((filename) => /^fix-[\p{L}\p{N}_.-]+\.png$/iu.test(filename));
    await Promise.all(pictures.map((filename) => rm(resolve(inboxDirectory, filename), { force: true })));
    await rm(pageIndexPath, { force: true });
    return Response.json({ deleted: filenames.length });
  }

  const filename = searchParams.get("name") ?? "";
  if (!isNoteFilename(filename)) {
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