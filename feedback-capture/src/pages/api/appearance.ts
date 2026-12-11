import type { APIRoute } from "astro";
import { isAppearance } from "../../../extension/designs.mjs";
import { readAppearance, writeAppearance } from "../../lib/appearance.ts";

export const prerender = false;
const headers = { "Cache-Control": "no-store" };

export const GET: APIRoute = async () => {
  try {
    return Response.json(await readAppearance(), { headers });
  } catch (error) {
    console.error("Pinpoint could not read the interface setting.", error);
    return Response.json({ error: "Could not read the saved interface setting." }, { status: 500, headers });
  }
};

export const PUT: APIRoute = async ({ request }) => {
  const appearance: unknown = await request.json().catch(() => undefined);
  if (!isAppearance(appearance)) return Response.json({ error: "Unknown interface, layout, or palette." }, { status: 400 });
  try {
    await writeAppearance(appearance);
    return Response.json(appearance, { headers });
  } catch (error) {
    console.error("Pinpoint could not save the interface setting.", error);
    return Response.json({ error: "Could not save your interface." }, { status: 500 });
  }
};
