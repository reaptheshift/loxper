// The game is a package of its own. Here: the choice to follow a build in it, what a project gets then, switching
// later, and starting it. The game's own tests are in ../game/test.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const PACKS = fileURLToPath(new URL("../packs", import.meta.url));
const LAUNCHER = ".claude/tooling/game.mjs";
const FILES = [".claude/skills/game/SKILL.md", ".claude/skills/project-build/SKILL.md", LAUNCHER];
const ENV = {
  ...process.env,
  LOXPER_SKIP_UPDATE_CHECK: "1",
  LOXPER_VSCODE: "none",
  LOXPER_BUILDS: join(tmpdir(), "loxper-no-builds"),
  GIT_AUTHOR_NAME: "Loxper test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Loxper test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};
delete ENV.LOXPER_GAME;
const start = (file, args, cwd, env = {}) => {
  const res = spawnSync(process.execPath, [file, ...args], { cwd, encoding: "utf8", env: { ...ENV, ...env } });
  return { status: res.status, text: res.stdout + res.stderr };
};
const cli = (args, cwd) => start(CLI, args, cwd);
const git = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: ENV }).stdout.trim();
const scratch = () => mkdtempSync(join(tmpdir(), "loxper-game-"));
const manifestOf = (project) => JSON.parse(readFileSync(join(project, ".loxper/manifest.json"), "utf8"));
const has = (project) => FILES.filter((rel) => existsSync(join(project, rel)));

function project(...args) {
  const dir = scratch();
  const res = cli(["app", "--extensions", "none", "--yes", ...args], dir);
  assert.equal(res.status, 0, res.text);
  return join(dir, "app");
}
const commit = (dir) => (git(dir, "add", "-A"), git(dir, "commit", "-qm", "x"));

test("the terminal is the default, and nothing of the game comes along", () => {
  const app = project();
  assert.equal(manifestOf(app).follow, "terminal");
  assert.deepEqual(has(app), []);
  const viewer = readdirSync(join(app, ".claude/tooling/plan-view"));
  assert.deepEqual(viewer.filter((name) => !/^(overview|tech-icons|server|example|README)/.test(name)), [], "only the plan overview");
});

test("the workflow never needs the game: its files name it only behind the game skill", () => {
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  for (const file of walk(join(PACKS, "core/files/.claude")).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /tooling\/game\.mjs|project-build|blueprint\.json/, file);
  }
});

test("--follow game adds the launcher and two skills, and says so in the manifest", () => {
  const app = project("--follow", "game");
  assert.equal(manifestOf(app).follow, "game");
  assert.deepEqual(has(app), FILES);
  for (const rel of FILES) assert.ok(manifestOf(app).files[rel], `${rel} is tracked, so update and remove know it`);
  assert.match(cli(["update", "--yes"], app).text, /Already up to date/);
});

test("an existing project can choose it too", () => {
  const dir = scratch();
  writeFileSync(join(dir, "main.py"), "print(1)\n");
  git(dir, "init", "-q", "-b", "main");
  commit(dir);
  const res = cli([".", "--extensions", "none", "--follow", "game", "--yes"], dir);
  assert.equal(res.status, 0, res.text);
  assert.deepEqual(has(dir), FILES);
});

test("update --follow switches both ways, and an update keeps the choice", () => {
  const app = project();
  const look = cli(["update", "--follow", "game", "--dry-run", "--yes"], app);
  assert.match(look.text, /in the game, from now on/);
  assert.deepEqual(has(app), []);

  assert.equal(cli(["update", "--follow", "game", "--yes"], app).status, 0);
  assert.equal(manifestOf(app).follow, "game");
  assert.deepEqual(has(app), FILES);
  commit(app);
  assert.match(cli(["update", "--yes"], app).text, /Already up to date/);
  assert.equal(manifestOf(app).follow, "game");

  appendFileSync(join(app, FILES[1]), "\nOurs is always a ship.\n");
  commit(app);
  assert.equal(cli(["update", "--follow", "terminal", "--agents", "4", "--yes"], app).status, 0);
  assert.equal(manifestOf(app).follow, "terminal");
  assert.equal(manifestOf(app).agents, 4);
  assert.deepEqual(has(app), [FILES[1]], "what the owner edited stays");
});

test("a project from before the question follows in the terminal, and its copy of the game goes", () => {
  const app = project();
  const file = join(app, ".loxper/manifest.json");
  const { follow: _, ...older } = manifestOf(app);
  const world = ".claude/tooling/plan-view/world.js";
  writeFileSync(join(app, world), "// the game, as projects used to hold it\n");
  const sum = spawnSync(process.execPath, ["-e", `process.stdout.write(require("crypto").createHash("sha256").update(require("fs").readFileSync(${JSON.stringify(join(app, world))})).digest("hex"))`], { encoding: "utf8" }).stdout;
  writeFileSync(file, JSON.stringify({ ...older, files: { ...older.files, [world]: sum } }));
  commit(app);
  const res = cli(["update", "--yes"], app);
  assert.equal(res.status, 0, res.text);
  assert.match(res.text, /update --follow game/, "it says how to get the game");
  assert.equal(existsSync(join(app, world)), false);
  assert.equal(manifestOf(app).follow, "terminal");
});

test("anything else isn't a way to follow", () => {
  const dir = scratch();
  const res = cli(["app", "--follow", "tv", "--yes"], dir);
  assert.equal(res.status, 1);
  assert.match(res.text, /--follow takes game or terminal/);
  assert.equal(existsSync(join(dir, "app")), false);
});

// ---- The launcher ----

const launcher = join(PACKS, "game/files", LAUNCHER);

test("the launcher starts the copy in LOXPER_GAME, with everything it was given", () => {
  const game = scratch();
  mkdirSync(join(game, "bin"));
  writeFileSync(join(game, "bin/loxper-game.mjs"), "console.log(JSON.stringify(process.argv.slice(2))); process.exit(3);\n");
  const res = start(launcher, ["blueprint", "check", "a file.json"], game, { LOXPER_GAME: game });
  assert.equal(res.text.trim(), '["blueprint","check","a file.json"]');
  assert.equal(res.status, 3, "the game's own exit code");
});

test("without a copy here, npx gets the game; when it can't, the owner reads what to do", { skip: process.platform === "win32" && "the stand-in for npx is a shell script" }, () => {
  const bin = scratch();
  writeFileSync(join(bin, "npx"), '#!/bin/sh\necho "npx $*"\nexit 1\n');
  chmodSync(join(bin, "npx"), 0o755);
  const res = start(launcher, ["--example"], bin, { PATH: [bin, "/usr/bin", "/bin"].join(delimiter) });
  assert.match(res.text, /^npx --yes loxper-game@0\.1 --example\n/);
  assert.match(res.text, /check the internet connection/);
  assert.equal(res.status, 1);
});

test("the launcher asks npm for the version the game has", (t) => {
  const file = join(dirname(PACKS), "..", "game", "package.json");
  if (!existsSync(file)) return t.skip("the game's folder isn't here");
  const { version, name } = JSON.parse(readFileSync(file, "utf8"));
  const [, asked] = readFileSync(launcher, "utf8").match(/const PACKAGE = "loxper-game@([\d.]+)"/);
  assert.equal(name, "loxper-game");
  assert.ok(`${version}.`.startsWith(`${asked}.`), `${version} isn't ${asked}: raise PACKAGE in the launcher`);
});
