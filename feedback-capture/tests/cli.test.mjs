import assert from "node:assert/strict";
import { test } from "node:test";
import { isPinpointServer, matchingProject } from "../scripts/cli.mjs";

const expected = { app: "Pinpoint", extensionId: "pinpoint@starseed-64.github.io", projectId: "project-a" };

test("the queue starter only trusts the expected app, extension, and project", () => {
  const health = { ...expected, version: "0.1.32" };
  assert.equal(matchingProject(health, expected), true);
  for (const change of [{ app: "Other" }, { extensionId: "other@example.test" }, { extensionId: "pinpoint-ui-feedback@local" }, { projectId: "project-b" }]) {
    assert.equal(matchingProject({ ...health, ...change }, expected), false);
  }
  assert.equal(matchingProject(null, expected), false);
});

test("automatic restart only accepts the current user's known Queue process command", () => {
  const good = { owner: "owner", cwd: "/tmp/pinpoint/feedback-capture", command: "node scripts/start.mjs" };
  assert.equal(isPinpointServer(good, "owner"), true);
  assert.equal(isPinpointServer({ ...good, command: `${process.execPath} ${good.cwd}/scripts/start.mjs` }, "owner"), true);
  assert.equal(isPinpointServer({ ...good, owner: "other" }, "owner"), false);
  assert.equal(isPinpointServer({ ...good, command: "node unrelated.mjs" }, "owner"), false);
  assert.equal(isPinpointServer({ ...good, cwd: undefined }, "owner"), false);
});
