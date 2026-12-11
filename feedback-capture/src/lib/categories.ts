// Fix categories offered for new notes; the extension keeps matching copies in shared.js and content.js.
export const categories = [
  { name: "Layout", summary: "Overlap, clipping, spacing, alignment" },
  { name: "Text", summary: "Typos, truncation, contrast, overflow" },
  { name: "Media", summary: "Blurry, missing or wrongly sized images" },
  { name: "Interaction", summary: "Clicks, focus, keyboard, hover, popups" },
  { name: "Performance", summary: "Slowness or memory growth" },
] as const;

// Types from earlier versions stay on existing notes but are not offered for new ones.
export const retiredCategories = ["Design", "Bug", "Logic"] as const;
