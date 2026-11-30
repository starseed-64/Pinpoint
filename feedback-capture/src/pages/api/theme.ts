import type { APIRoute } from "astro";
import { isTheme, normalizeTheme, readTheme, writeTheme } from "../../lib/theme.ts";

export const prerender = false;

const noStore = { "Cache-Control": "no-store" };

export const GET: APIRoute = async () => Response.json({ theme: await readTheme() }, { headers: noStore });

export const PUT: APIRoute = async ({ request }) => {
  const body: unknown = await request.json().catch(() => undefined);
  const theme = normalizeTheme(body && typeof body === "object" ? (body as { theme?: unknown }).theme : undefined);
  if (!isTheme(theme)) return Response.json({ error: "Unknown theme." }, { status: 400 });
  try {
    await writeTheme(theme);
    return Response.json({ theme });
  } catch (error) {
    console.error("Pinpoint could not save the theme.", error);
    return Response.json({ error: "Could not save the theme." }, { status: 500 });
  }
};
