import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const projectRoot = await mkdtemp(join(tmpdir(), "pinpoint-security-test-"));
process.env.FEEDBACK_PROJECT_ROOT = projectRoot;
const { onRequest } = await import("../src/middleware.ts");
after(() => rm(projectRoot, { recursive: true, force: true }));

test("every Queue route rejects other websites and DNS-rebinding hosts, but allows the Queue, the add-on and local tools", async () => {
  const passed = Symbol("passed");
  const run = async (method, headers) => {
    const response = await onRequest({ request: new Request("http://127.0.0.1:4321/api/feedback?all=1", { method, headers }) }, async () => passed);
    return response === passed ? 200 : response.status;
  };
  const queue = { host: "127.0.0.1:4321", origin: "http://127.0.0.1:4321" };
  for (const method of ["POST", "PUT", "DELETE"]) {
    assert.equal(await run(method, queue), 200, `${method} from the Queue page`);
    assert.equal(await run(method, { host: "127.0.0.1:4321", origin: "moz-extension://6a2f1c0e-aaaa-bbbb-cccc-111122223333" }), 200, `${method} from the add-on`);
    assert.equal(await run(method, { host: "127.0.0.1:4321" }), 200, `${method} from curl or the CLI`);
    assert.equal(await run(method, { host: "127.0.0.1:4321", origin: "https://evil.example" }), 403, `${method} from another website`);
    assert.equal(await run(method, { host: "127.0.0.1:4321", origin: "http://127.0.0.1:9999" }), 403, `${method} from another local port`);
  }
  assert.equal(await run("GET", { host: "evil.example:4321" }), 403, "DNS rebinding cannot read fixes");
  assert.equal(await run("DELETE", { host: "evil.example:4321", origin: "http://evil.example:4321" }), 403, "DNS rebinding cannot delete fixes");
  assert.equal(await run("GET", { host: "localhost:4321" }), 200);
  assert.equal(await run("GET", { host: "127.0.0.1:4321", origin: "https://evil.example" }), 200, "reads stay unreadable cross-site without CORS headers");
});

test("a request for a different project cannot read or modify the running Queue", async () => {
  const projectId = createHash("sha256").update(join(projectRoot, "Pinpoint")).digest("hex");
  for (const path of ["/api/feedback","/api/confirmation"]) for (const method of ["GET", "POST", "PUT"]) {
    const request = id => new Request(`http://127.0.0.1:4321${path}`, { method, headers: { host: "127.0.0.1:4321", "X-Pinpoint-Project": id } });
    const passed = Symbol("passed");
    const next = async () => passed;
    assert.equal((await onRequest({ request: request("other-project") }, next)).status, 409);
    assert.equal(await onRequest({ request: request(projectId) }, next), passed);
  }
});
