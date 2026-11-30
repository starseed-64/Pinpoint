import type { APIRoute } from "astro";
import { logoConcepts, logoSVG } from "../../lib/logo-concepts.ts";

export const prerender = false;
export const GET: APIRoute = ({params,url}) => {
  const concept = logoConcepts.find(item => item.id === params.id);
  if (!concept) return new Response("Logo concept not found.",{status:404});
  const mode = url.searchParams.get("mode") || "dark";
  const variant = url.searchParams.get("variant") || "lockup";
  if (!["dark","light","mono"].includes(mode) || !["mark","lockup"].includes(variant)) {
    return new Response("Unknown logo mode or variant.",{status:400});
  }
  const svg = logoSVG(concept,mode as "dark"|"light"|"mono",variant as "lockup"|"mark");
  return new Response(svg,{headers:{
    "Content-Type":"image/svg+xml; charset=utf-8",
    "Content-Disposition":`${url.searchParams.has("download") ? "attachment" : "inline"}; filename="Pinpoint-${concept.id}-${variant}-${mode}.svg"`,
    "Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff",
  }});
};
