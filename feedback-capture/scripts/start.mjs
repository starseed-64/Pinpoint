import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
process.env.HOST = "127.0.0.1";
process.env.PORT ??= "4321";

// Install the agent skill into the website project, so nobody has to copy it by hand.
try {
  const { ensureSkill } = await import(existsSync(new URL("../dist/cli/agent.js", import.meta.url)) ? "../dist/cli/agent.js" : "../src/lib/agent.ts");
  const skill = await ensureSkill();
  if (skill.status !== "current") console.log(`Pinpoint agent skill ${skill.status}: ${skill.path}`);
  if (skill.previous) console.log(`Your earlier copy was kept as ${skill.previous}`);
} catch (error) {
  console.warn("Pinpoint could not install its agent skill automatically. Install feedback-capture/skills/pinpoint/SKILL.md in your project before using /pinpoint.", error.message);
}

await import("../dist/server/entry.mjs");
