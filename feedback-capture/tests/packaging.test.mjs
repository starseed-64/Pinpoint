import assert from "node:assert/strict";
import { exec, execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import JSZip from "jszip";

const run = promisify(exec);
const extensionId = JSON.parse(await readFile(new URL("../extension/manifest.json", import.meta.url), "utf8")).browser_specific_settings.gecko.id;

test("feedback stays ignored without excluding the portable Pinpoint agent skill", async () => {
  const root = await mkdtemp(join(tmpdir(), "pinpoint-skill-packaging-"));
  try {
    await promisify(execFile)("git", ["init", "--quiet", root]);
    await copyFile(new URL("../../.gitignore", import.meta.url), join(root, ".gitignore"));
    await promisify(execFile)("git", ["-C", root, "check-ignore", "Pinpoint/fix-example.md"]);
    await assert.rejects(promisify(execFile)("git", ["-C", root, "check-ignore", "feedback-capture/skills/pinpoint/SKILL.md"]), { code: 1 });
    const skill = await readFile(new URL("../skills/pinpoint/SKILL.md", import.meta.url), "utf8");
    assert.match(skill, /name: pinpoint/);
    assert.match(skill, /\/Pinpoint/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("packaging follows manifest version changes and preserves older release ZIPs", async () => {
  const root = await mkdtemp(join(tmpdir(), "pinpoint-packaging-test-"));
  try {
    const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
    await writeFile(join(root, "package.json"), JSON.stringify({
      private: true,
      scripts: { "package:firefox": packageJson.scripts["package:firefox"] },
    }));
    await mkdir(join(root, "scripts"));
    await copyFile(new URL("../scripts/package-firefox.mjs", import.meta.url), join(root, "scripts", "package-firefox.mjs"));
    await copyFile(new URL("../scripts/name-firefox-xpi.mjs", import.meta.url), join(root, "scripts", "name-firefox-xpi.mjs"));
    await symlink(fileURLToPath(new URL("../node_modules/", import.meta.url)), join(root, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    await cp(new URL("../extension/", import.meta.url), join(root, "extension"), { recursive: true });
    const manifestPath = join(root, "extension", "manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const originalVersion = manifest.version;
    const nextVersion = originalVersion.split(".");
    nextVersion[nextVersion.length - 1] = String(Number(nextVersion.at(-1)) + 1);
    const versions = [originalVersion, nextVersion.join(".")];
    for (const version of versions) {
      manifest.version = version;
      await writeFile(manifestPath, JSON.stringify(manifest));
      await run("npm run package:firefox", { cwd: root });
      const filenames = await readdir(join(root, "artifacts"));
      assert(filenames.includes(`Pinpoint_v${version}.zip`));
      const archive = await JSZip.loadAsync(await readFile(join(root, "artifacts", `Pinpoint_v${version}.zip`)));
      assert.equal(JSON.parse(await archive.file("manifest.json").async("string")).version, version);
      assert(!filenames.includes("pinpoint-web-ui-feedback.zip"));
    }
    assert.deepEqual((await readdir(join(root, "artifacts"))).sort(), versions.map((version) => `Pinpoint_v${version}.zip`).sort());
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("XPI naming uses the signed manifest and preserves bytes without overwriting a conflicting release", async () => {
  const root = await mkdtemp(join(tmpdir(), "pinpoint-xpi-test-"));
  try {
    await mkdir(join(root, "extension"));
    await mkdir(join(root, "artifacts"));
    await mkdir(join(root, "scripts"));
    const manifest = JSON.parse(await readFile(new URL("../extension/manifest.json", import.meta.url), "utf8"));
    await writeFile(join(root, "extension", "manifest.json"), JSON.stringify(manifest));
    await copyFile(new URL("../scripts/name-firefox-xpi.mjs", import.meta.url), join(root, "scripts", "name-firefox-xpi.mjs"));
    await symlink(fileURLToPath(new URL("../node_modules/", import.meta.url)), join(root, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    const archive = new JSZip();
    archive.file("manifest.json", JSON.stringify({ ...manifest, version: "1.0.0" }));
    archive.file("META-INF/test-signature", "unchanged bytes");
    const bytes = await archive.generateAsync({ type: "nodebuffer" });
    const source = join(root, "artifacts", "downloaded-addon.xpi");
    const destination = join(root, "artifacts", "Pinpoint_v1.0.0_Firefox.xpi");
    await writeFile(source, bytes);
    const name = () => promisify(execFile)(process.execPath, ["scripts/name-firefox-xpi.mjs"], { cwd: root });
    await name();
    assert((await readFile(destination)).equals(bytes));
    assert.deepEqual(await readdir(join(root, "artifacts")), ["Pinpoint_v1.0.0_Firefox.xpi"]);
    await writeFile(source, bytes);
    await name();
    assert.deepEqual(await readdir(join(root, "artifacts")), ["Pinpoint_v1.0.0_Firefox.xpi"]);
    archive.file("META-INF/test-signature", "different bytes");
    const conflicting = await archive.generateAsync({ type: "nodebuffer" });
    await writeFile(source, conflicting);
    await assert.rejects(name(), (error) => error.stderr.includes("already contains a different package"));
    assert((await readFile(destination)).equals(bytes));
    assert((await readFile(source)).equals(conflicting));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

async function launcherFixture() {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pinpoint-launcher-test-")));
  try {
    const capture = join(root, "feedback-capture");
    const bin = join(root, "bin");
    const tools = join(capture, "node_modules", ".bin");
    await mkdir(join(capture, "extension"), { recursive: true });
    await mkdir(join(capture, "artifacts"));
    await mkdir(tools, { recursive: true });
    await mkdir(bin);
    await copyFile(new URL("../../Pinpoint.command", import.meta.url), join(root, "Pinpoint.command"));
    const version = "1.0.10";
    const manifest = JSON.parse(await readFile(new URL("../extension/manifest.json", import.meta.url), "utf8"));
    await writeFile(join(capture, "extension", "manifest.json"), JSON.stringify({ ...manifest, version }));
    const zip = join(capture, "artifacts", `Pinpoint_v${version}.zip`);
    await writeFile(zip, "test package");
    for (const name of ["astro", "web-ext"]) await writeFile(join(tools, name), "", { mode: 0o755 });
    await writeFile(join(bin, "npm"), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$PINPOINT_TEST_LOG"\nif [ "$1" = "--version" ]; then printf "9.6.5\\n"; fi\n', { mode: 0o755 });
    await writeFile(join(bin, "open"), '#!/bin/sh\nprintf "open %s\\n" "$*" >> "$PINPOINT_TEST_LOG"\n', { mode: 0o755 });
    await writeFile(join(bin, "curl"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    await writeFile(join(bin, "sleep"), "#!/bin/sh\nexec /bin/sleep 0.05\n", { mode: 0o755 });
    const log = join(root, "commands.log");
    await writeFile(join(bin, "osascript"), '#!/bin/sh\nprintf "dialog %s\\n" "$*" >> "$PINPOINT_TEST_LOG"\nif [ -n "$PINPOINT_TEST_PROJECT" ]; then printf "%s\\n" "$PINPOINT_TEST_PROJECT"; fi\nexit "${PINPOINT_TEST_DIALOG_RESULT:-0}"\n', { mode: 0o755 });
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, PINPOINT_TEST_LOG: log, FEEDBACK_PROJECT_ROOT: root };
    const launch = (overrides = {}) => promisify(execFile)("bash", [join(root, "Pinpoint.command")], {
      env: { ...env, ...overrides },
      timeout: 30_000,
    });
    return { root, bin, zip, log, launch };
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}

test("the launcher selects the manifest-versioned ZIP and builds without a signed extension", { skip: process.platform === "win32" }, async () => {
  const { root, zip, log, launch } = await launcherFixture();
  try {
    const { stdout } = await launch();
    assert(stdout.includes("Load Temporary Add-on"), "unsigned installs are guided through Firefox's temporary load");
    assert(await stat(zip).then(() => true, () => false), "the versioned ZIP is still prepared");
    const commands = await readFile(log, "utf8");
    assert(commands.includes("run build"));
    assert(commands.includes("start"));
    assert(!commands.includes("run package:firefox"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the launcher reuses only the requested project's Pinpoint and add-on identity", { skip: process.platform === "win32" }, async (t) => {
  const cases = [
    { name: "matching project", matches: true },
    { name: "matching relative feedback-root override", matches: true, feedbackRoot: "reports" },
    { name: "another Pinpoint add-on for the same project", matches: false, sameProject: true, extensionId: "pointfix-ui-feedback@local" },
    { name: "the pre-v1 Pinpoint add-on for the same project", matches: false, sameProject: true, extensionId: "pinpoint-ui-feedback@local" },
    { name: "an outdated Pinpoint build for this project", matches: false, sameProject: true, version: "1.0.9" },
    { name: "another project's Pinpoint", matches: false },
    { name: "an unrelated HTTP service", matches: false, health: "<html>Not Pinpoint</html>" },
    { name: "an older Pinpoint without health support", matches: false, health: "" },
  ];
  for (const scenario of cases) {
    await t.test(scenario.name, async () => {
      const { root, bin, log, launch } = await launcherFixture();
      try {
        const inbox = resolve(root, "feedback-capture", scenario.feedbackRoot ?? "..", "Pinpoint");
        const health = scenario.health ?? JSON.stringify({
          app: "Pinpoint",
          extensionId: scenario.extensionId ?? extensionId,
          version: scenario.version ?? "1.0.10",
          projectId: createHash("sha256").update(scenario.matches || scenario.sameProject ? inbox : `${inbox}-other`).digest("hex"),
        });
        await writeFile(join(bin, "curl"), `#!/bin/sh
case "$*" in
  *"/api/feedback?health=1"*)
    if [ -z "$PINPOINT_TEST_HEALTH" ]; then exit 22; fi
    printf '%s\\n' "$PINPOINT_TEST_HEALTH"
    ;;
esac
exit 0
`, { mode: 0o755 });
        const env = { PINPOINT_TEST_HEALTH: health };
        if (scenario.feedbackRoot) env.FEEDBACK_PROJECT_ROOT = scenario.feedbackRoot;
        if (scenario.matches) {
          const { stdout } = await launch(env);
          assert.match(stdout, /already running for this project/);
        } else {
          await assert.rejects(launch(env), (error) => {
            assert.equal(error.code, 1);
            assert.match(error.stdout, /Stop the existing service/);
            return true;
          });
        }
        const commands = await readFile(log, "utf8");
        assert.equal(commands.includes("open -a Firefox http://127.0.0.1:4321/"), scenario.matches);
        assert(!commands.includes("run build"));
        assert(!commands.includes(`--prefix ${join(root, "feedback-capture")} start`));
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    });
  }
});

test("the launcher asks for a website project when opened normally", { skip: process.platform === "win32" }, async () => {
  const { root, bin, log, launch } = await launcherFixture();
  try {
    const project = join(root, "My Website");
    await mkdir(project);
    const health = JSON.stringify({ app: "Pinpoint", extensionId, version: "1.0.10", projectId: createHash("sha256").update(join(project, "Pinpoint")).digest("hex") });
    await writeFile(join(bin, "curl"), '#!/bin/sh\nprintf "%s\\n" "$PINPOINT_TEST_HEALTH"\n', { mode: 0o755 });
    const { stdout } = await launch({ FEEDBACK_PROJECT_ROOT: "", PINPOINT_TEST_PROJECT: project, PINPOINT_TEST_HEALTH: health });
    assert.match(stdout, /already running for this project/);
    assert.match(await readFile(log, "utf8"), /choose folder/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("the voice launcher reports that voice is unavailable without installing anything", { skip: process.platform === "win32" }, async () => {
  const { root, bin, log } = await launcherFixture();
  try {
    const script = join(root, "Set Up Pinpoint Voice.command");
    await copyFile(new URL("../../Set Up Pinpoint Voice.command", import.meta.url), script);
    const env = { ...process.env, PATH:`${bin}:${process.env.PATH}`, PINPOINT_TEST_LOG:log };
    await promisify(execFile)("bash", [script], { env });
    const commands = await readFile(log, "utf8");
    assert(commands.includes("Voice input is not currently available"));
    assert(!commands.includes("run setup:voice"));
  } finally {
    await rm(root, { recursive:true, force:true });
  }
});

test("the launcher only restarts its verified Queue after confirmation", { skip: process.platform === "win32" }, async (t) => {
  for (const scenario of [
    { name:"confirmed", dialog:0, sameKit:true, stopped:true },
    { name:"absolute node path", dialog:0, sameKit:true, stopped:true, command:"node-path" },
    { name:"cancelled", dialog:1, sameKit:true, stopped:false },
    { name:"another kit", dialog:0, sameKit:false, stopped:false },
    { name:"unrecognized executable", dialog:0, sameKit:true, stopped:false, command:"other-path" },
  ]) await t.test(scenario.name, async () => {
    const { root, bin, log, launch } = await launcherFixture();
    const child = spawn("sleep", ["30"]);
    const exited = new Promise(resolve => child.once("exit", resolve));
    try {
      const capture = join(root, "feedback-capture");
      const health = JSON.stringify({ app:"Pinpoint", extensionId, version:"1.0.9", projectId:createHash("sha256").update(join(root,"Pinpoint")).digest("hex") });
      await writeFile(join(bin, "curl"), '#!/bin/sh\nif kill -0 "$PINPOINT_TEST_PID" 2>/dev/null; then case "$*" in *"health=1"*) printf "%s\\n" "$PINPOINT_TEST_HEALTH";; esac; exit 0; fi\nexit 7\n', { mode: 0o755 });
      await writeFile(join(bin, "lsof"), '#!/bin/sh\ncase "$*" in *"-d cwd"*) printf "n%s\\n" "$PINPOINT_TEST_CWD";; *) kill -0 "$PINPOINT_TEST_PID" 2>/dev/null && printf "%s\\n" "$PINPOINT_TEST_PID";; esac\n', { mode: 0o755 });
      await writeFile(join(bin, "ps"), '#!/bin/sh\ncase "$*" in *"user="*) id -un;; *) printf "%s\\n" "$PINPOINT_TEST_COMMAND";; esac\n', { mode: 0o755 });
      const command = scenario.command === "node-path" ? `${process.execPath} ${capture}/scripts/start.mjs`
        : scenario.command === "other-path" ? `/tmp/not-node ${capture}/scripts/start.mjs` : "node scripts/start.mjs";
      const env = { PINPOINT_TEST_PID:String(child.pid), PINPOINT_TEST_CWD:scenario.sameKit ? capture : `${capture}-other`, PINPOINT_TEST_HEALTH:health, PINPOINT_TEST_DIALOG_RESULT:String(scenario.dialog), PINPOINT_TEST_COMMAND:command };
      if (scenario.stopped) {
        await launch(env);
        await exited;
        const commands = await readFile(log, "utf8");
        assert.match(commands, /Restart Queue/);
        assert(commands.includes("run build"));
        assert(commands.includes(`--prefix ${capture} start`));
      } else {
        await assert.rejects(launch(env), { code:1 });
        assert.equal(child.exitCode, null, "the running process is not stopped");
        const commands = await readFile(log, "utf8");
        assert(!commands.includes("run build"));
        assert(!commands.includes(`--prefix ${capture} start`));
      }
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill();
      await exited;
      await rm(root, { recursive:true, force:true });
    }
  });
});

test("the launcher waits for project health before opening and uses the extension's fixed port", { skip: process.platform === "win32" }, async () => {
  const { root, bin, log, launch } = await launcherFixture();
  try {
    const started = join(root, "started");
    const opened = join(root, "opened");
    const health = JSON.stringify({ app: "Pinpoint", extensionId, version: "1.0.10", projectId: createHash("sha256").update(join(root, "Pinpoint")).digest("hex") });
    await writeFile(join(bin, "npm"), `#!/bin/sh
printf '%s\\n' "$*" >> "$PINPOINT_TEST_LOG"
if [ "$1" = "--version" ]; then printf '9.6.5\\n'; fi
if [ "$3" = "start" ]; then
  printf '%s\\n' "$PORT" > "$PINPOINT_TEST_STARTED"
  for attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    if [ -f "$PINPOINT_TEST_OPENED" ]; then exit 0; fi
    /bin/sleep 0.5
  done
  exit 1
fi
`, { mode: 0o755 });
    await writeFile(join(bin, "curl"), `#!/bin/sh
if [ ! -f "$PINPOINT_TEST_STARTED" ]; then exit 7; fi
case "$*" in
  *"/api/feedback?health=1"*) printf '%s\\n' "$PINPOINT_TEST_HEALTH" ;;
  *) exit 22 ;;
esac
`, { mode: 0o755 });
    await writeFile(join(bin, "open"), `#!/bin/sh
printf "open %s\\n" "$*" >> "$PINPOINT_TEST_LOG"
case "$*" in
  *"http://127.0.0.1:4321/"*) printf 'opened\\n' > "$PINPOINT_TEST_OPENED" ;;
esac
`, { mode: 0o755 });
    await launch({ PORT: "9876", PINPOINT_TEST_STARTED: started, PINPOINT_TEST_OPENED: opened, PINPOINT_TEST_HEALTH: health });
    assert.equal(await readFile(started, "utf8"), "4321\n");
    assert.equal(await readFile(opened, "utf8"), "opened\n");
    assert((await readFile(log, "utf8")).includes("run build"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
