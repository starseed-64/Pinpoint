import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { encodeWav } from "../src/lib/dictation.mjs";

const exec = promisify(execFile);
const source = fileURLToPath(new URL("..", import.meta.url));

async function unusedPort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

test("the packaged command starts, repairs the skill, handles conflicts, updates, and processes history", {
  skip: process.platform === "win32",
  timeout: 180_000,
}, async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pinpoint-cli-test-")));
  const project = join(root, "website");
  const otherProject = join(root, "other-website");
  const port = await unusedPort();
  const origin = `http://127.0.0.1:${port}`;
  const env = { ...process.env, HOME: root, PINPOINT_VOICE_DIR: join(root, "voice"), PORT: String(port) };
  const packages = [];
  const run = (binary, args, cwd = project, environment = env) => exec(process.execPath, [binary, ...args], { cwd, env: environment, timeout: 30_000 });

  async function buildPackage(version) {
    const kit = join(root, `source-${version}`);
    const extracted = join(root, `installed-${version}`, "node_modules", "@starseed-64");
    await mkdir(kit);
    await mkdir(extracted, { recursive: true });
    for (const name of ["extension", "scripts", "skills", "src", "astro.config.mjs", "tsconfig.json", "package.json"]) {
      await cp(join(source, name), join(kit, name), { recursive: true });
    }
    await symlink(join(source, "node_modules"), join(kit, "node_modules"), "dir");
    const manifestFile = join(kit, "extension/manifest.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    manifest.version = version;
    await writeFile(manifestFile, JSON.stringify(manifest));
    const packageFile = join(kit, "package.json");
    const metadata = JSON.parse(await readFile(packageFile, "utf8"));
    metadata.version = version;
    await writeFile(packageFile, JSON.stringify(metadata));
    const cliFile = join(kit, "scripts/cli.mjs");
    const cli = await readFile(cliFile, "utf8");
    assert(cli.includes("const port = 4321;"));
    await writeFile(cliFile, cli.replace("const port = 4321;", `const port = ${port};`));
    await exec("npm", ["run", "build"], { cwd: kit, env, timeout: 90_000 });
    const packed = await exec("npm", ["pack", "--ignore-scripts", "--pack-destination", root], { cwd: kit, env, timeout: 30_000 });
    await exec("tar", ["-xzf", join(root, packed.stdout.trim()), "-C", extracted], { timeout: 30_000 });
    const installed = join(extracted, "pinpoint-queue");
    await rename(join(extracted, "package"), installed);
    await symlink(join(source, "node_modules"), join(installed, "node_modules"), "dir");
    for (const name of ["setup-voice.mjs", "transcribe.py", "voice-requirements.txt"]) {
      assert((await readFile(join(installed, "scripts", name))).length > 0);
    }
    const binary = join(root, `pinpoint-${version}`);
    await symlink(join(installed, "scripts/cli.mjs"), binary);
    packages.push(installed);
    return binary;
  }

  try {
    await mkdir(project);
    await mkdir(otherProject);
    await mkdir(join(root, "voice/model"), { recursive: true });
    await mkdir(join(root, "voice/venv/bin"), { recursive: true });
    await writeFile(join(root, "voice/model/model.bin"), "fixture");
    await writeFile(join(root, "voice/venv/bin/python"), `#!${process.execPath}
const fs = require("node:fs");
if (!fs.existsSync(process.argv[2])) process.exit(1);
process.stdin.resume();
process.stdin.on("end", () => console.log(JSON.stringify({ text: "voice works" })));
`, { mode: 0o755 });
    const old = await buildPackage("0.1.37");
    const current = await buildPackage("0.1.38");
    const started = await run(old, ["start"]);
    assert.match(started.stdout, /Queue is ready/);
    const health = async () => (await fetch(`${origin}/api/feedback?health=1&details=1`)).json();
    assert.equal((await health()).version, "0.1.37");
    const skill = join(project, ".github/skills/pinpoint/SKILL.md");
    assert.match(await readFile(skill, "utf8"), /@starseed-64\/pinpoint-queue@latest history/);
    await rm(skill);
    assert.match((await run(old, ["start"])).stdout, /already up to date/);
    assert.match(await readFile(skill, "utf8"), /name: pinpoint/);

    await assert.rejects(run(current, ["start"], otherProject), error => /Another project's Queue/.test(error.stderr));
    assert.equal((await health()).version, "0.1.37");

    const saved = await fetch(`${origin}/api/feedback`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ page: { url: "https://example.test/" }, element: { selector: "#hero" }, comment: "Keep this fix" }),
    });
    assert.equal(saved.status, 201);
    const batch = JSON.parse((await run(old, ["history", "submit"])).stdout);
    assert(batch.id);

    const bin = join(root, "race-bin");
    const counter = join(root, "lsof-calls");
    const lsof = (await exec("which", ["lsof"])).stdout.trim();
    await mkdir(bin);
    await writeFile(join(bin, "lsof"), `#!${process.execPath}
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const result = spawnSync(${JSON.stringify(lsof)}, process.argv.slice(2), { encoding: "utf8" });
if (result.status !== 0) { process.stderr.write(result.stderr || "lsof failed"); process.exit(result.status || 1); }
let output = result.stdout;
if (process.argv.includes("-sTCP:LISTEN")) {
  const file = ${JSON.stringify(counter)};
  const count = fs.existsSync(file) ? Number(fs.readFileSync(file, "utf8")) + 1 : 1;
  fs.writeFileSync(file, String(count));
  if (count === 2) output = String(Number(output.trim()) + 1) + "\\n";
}
process.stdout.write(output);
`, { mode: 0o755 });
    await assert.rejects(run(current, ["start"], project, { ...env, PATH: `${bin}:${env.PATH}` }), error => /Queue changed during the update check/.test(error.stderr));
    assert.equal((await health()).version, "0.1.37");

    const updated = await run(current, ["start"]);
    assert.match(updated.stdout, /Updating the Queue/);
    assert.equal((await health()).version, "0.1.38");
    assert.equal((await (await fetch(`${origin}/api/feedback?count=1`)).json()).count, 1);
    assert.equal(JSON.parse((await run(current, ["history", "inspect", batch.id])).stdout).id, batch.id);
    assert.deepEqual(await (await fetch(`${origin}/api/voice`)).json(), { ready: true });
    const voice = await fetch(`${origin}/api/voice`, {
      method: "POST",
      headers: { "content-type": "audio/wav" },
      body: encodeWav(new Float32Array(1600).fill(.2)),
    });
    assert.deepEqual(await voice.json(), { text: "voice works" });

    const twin = join(root, "other-install/node_modules/@starseed-64/pinpoint-queue");
    await mkdir(join(root, "other-install/node_modules/@starseed-64"), { recursive: true });
    await cp(packages[1], twin, { recursive: true, filter: path => path !== join(packages[1], "node_modules") });
    await symlink(join(source, "node_modules"), join(twin, "node_modules"), "dir");
    packages.push(twin);
    const twinBinary = join(root, "pinpoint-twin");
    await symlink(join(twin, "scripts/cli.mjs"), twinBinary);
    assert.match((await run(twinBinary, ["start"])).stdout, /Updating the Queue/);
    assert.equal((await health()).kitDirectory, twin);

    await symlink(join(root, "voice"), join(packages[0], ".voice"), "dir");
    const localEnv = { ...env };
    delete localEnv.PINPOINT_VOICE_DIR;
    assert.match((await run(old, ["--local-kit", "start"], project, localEnv)).stdout, /Updating the Queue/);
    const localSkill = await readFile(skill, "utf8");
    assert.match(localSkill, /node <local-Pinpoint-CLI> --local-kit history inspect/);
    assert(localSkill.includes(JSON.stringify(join(packages[0], "scripts/cli.mjs"))));
    assert.equal(JSON.parse((await run(old, ["--local-kit", "history", "inspect", batch.id], project, localEnv)).stdout).id, batch.id);
    assert.deepEqual(await (await fetch(`${origin}/api/voice`)).json(), { ready: true });
  } finally {
    try {
      const { stdout } = await exec("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
      for (const pid of stdout.trim().split(/\s+/).filter(Boolean)) {
        const command = (await exec("ps", ["-p", pid, "-o", "command="])).stdout.trim();
        if (packages.some(kit => command.endsWith(` ${join(kit, "scripts/start.mjs")}`))) {
          process.kill(Number(pid), "SIGTERM");
          for (let attempt = 0; attempt < 30; attempt++) {
            try { process.kill(Number(pid), 0); } catch { break; }
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        }
      }
    } catch (error) {
      if (error.code !== 1) throw error;
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
});
