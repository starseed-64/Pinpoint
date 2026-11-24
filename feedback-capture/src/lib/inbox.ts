import { resolve } from "node:path";

// Each project runs its own TouchUp; its folder sits in that project's root (or FEEDBACK_PROJECT_ROOT).
export const inboxDirectory = resolve(
  process.env.FEEDBACK_PROJECT_ROOT ?? resolve(process.cwd(), ".."),
  "TouchUp",
);
