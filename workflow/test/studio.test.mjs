// Loxper Studio is a package of its own. Here: how a project starts it, Bojan who draws in it, where it stands in
// planning, and that the workflow works without it. Studio's own tests are in ../studio/test.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { workflowFiles } from "../dist/packs.js";

const CORE = fileURLToPath(new URL("../packs/core/files", import.meta.url));
const STUDIO = fileURLToPath(new URL("../../studio", import.meta.url));
const LAUNCHER = join(CORE, ".claude/tooling/studio.mjs");
const read = (...p) => readFileSync(join(CORE, ...p), "utf8");
const start = (args, env) => {
  const { LOXPER_STUDIO: _, ...clean } = process.env;
  const res = spawnSync(process.execPath, [LAUNCHER, ...args], { encoding: "utf8", env: { ...clean, ...env } });
  return { status: res.status, text: res.stdout + res.stderr };
};
/** A stand-in for a program: it prints what it was started with, and ends with the code in EXIT. */
function standIn(name) {
  const file = join(mkdtempSync(join(tmpdir(), "loxper-studio-start-")), name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `#!/usr/bin/env node\nconsole.log("${name}", JSON.stringify(process.argv.slice(2)));\nprocess.exitCode = Number(process.env.EXIT ?? 0);\n`);
  chmodSync(file, 0o755);
  return file;
}

test("every project gets the launcher, Bojan and how a design is read", () => {
  const files = workflowFiles(["core"]);
  for (const rel of [".claude/tooling/studio.mjs", ".claude/agents/designer.md", ".claude/skills/design-quality/references/studio.md", ".claude/skills/design-quality/references/given.md"]) assert.ok(files.has(rel), rel);
});

test("Studio in LOXPER_STUDIO comes first, and gets every argument and gives back its exit code", () => {
  const folder = dirname(dirname(standIn("bin/loxper-studio.mjs")));
  const res = start(["note", "today", "Is that enough?", "--at", "main > h1"], { LOXPER_STUDIO: folder, EXIT: "3" });
  assert.equal(res.status, 3);
  assert.match(res.text, /\["note","today","Is that enough\?","--at","main > h1"\]/);
});

test("the real Studio answers through the launcher", { skip: !existsSync(join(STUDIO, "node_modules")) && "studio's packages aren't installed" }, () => {
  const res = start(["--help"], { LOXPER_STUDIO: STUDIO });
  assert.equal(res.status, 0, res.text);
  for (const command of ["format", "check", "pictures", "note", "notes", "wait", "say", "done", "ask", "plan", "ask show", "ask close"]) assert.match(res.text, new RegExp(`loxper-studio ${command}\\b`));
});

test("then a linked command, then npm; and when npm can't, planning goes on", { skip: process.platform === "win32" && "commands are .cmd files there" }, () => {
  const node = dirname(process.execPath);
  const linked = start(["check"], { PATH: [dirname(standIn("loxper-studio")), node].join(delimiter) });
  assert.match(linked.text, /loxper-studio \["check"\]/);

  const npx = dirname(standIn("npx"));
  const PATH = [npx, node].join(delimiter);
  const got = start(["format"], { PATH, EXIT: "1" });
  assert.match(got.text, /npx \["--yes","loxper-studio@[\d.]+","format"\]/);
  assert.match(got.text, /Without Studio, planning goes on/);
  assert.doesNotMatch(start(["check"], { PATH, EXIT: "1" }).text, /planning goes on/, "check ends with 1 when it found something");
});

test("the version it asks npm for is the one in this repository", () => {
  const asked = readFileSync(LAUNCHER, "utf8").match(/loxper-studio@(\d+\.\d+)"/)[1];
  assert.equal(asked, JSON.parse(readFileSync(join(STUDIO, "package.json"), "utf8")).version.split(".").slice(0, 2).join("."));
});

test("Bojan has the design skills, only his own folder, and the commands Studio really has", () => {
  const bojan = read(".claude/agents/designer.md");
  assert.match(bojan, /^skills:\n  - design-quality\n  - app-design\n/m);
  assert.match(bojan, /You change only `docs\/design\/studio\/`/);
  assert.match(bojan, /^says: /m);
  const help = readFileSync(join(STUDIO, "bin/loxper-studio.mjs"), "utf8");
  for (const [, command] of [bojan, read(".claude/skills/design-quality/references/studio.md")].join("\n").matchAll(/studio\.mjs ([a-z]+)/g)) assert.match(help, new RegExp(`loxper-studio ${command}\\b`), command);
});

test("the crew is six everywhere it's introduced", () => {
  for (const file of ["AGENTS.md", "docs/agents/loxper/README.md", ".claude/skills/crew/SKILL.md"]) {
    const text = read(file);
    assert.match(text, /Six robots/, file);
    assert.match(text, /\*\*Bojan\*\*/, file);
    assert.doesNotMatch(text, /five (Loxper )?robots/i, file);
  }
  assert.match(read(".claude/skills/crew/SKILL.md"), /Bojan \(Bojane, Bojanu, kod Bojana\)/);
});

test("planning: the design is asked for first, the screens come after the draft and before the yes", () => {
  const intake = read(".claude/skills/discovery-questions/references/intake.md");
  assert.ok(intake.indexOf("Do you have a design for this?") < intake.indexOf("**Follow-ups**"));
  const plan = read(".claude/commands/plan-project.md");
  const at = (heading) => plan.indexOf(`\n## ${heading}`);
  assert.ok(at("1. Intake") < at("5. Write the plan") && at("5. Write the plan") < at("5b. The screens") && at("5b. The screens") < at("6. Present and approve"));
  assert.match(plan, /\| 5b\. The screens \|/, "a resumed session finds the step");
  assert.match(plan, /If Studio doesn't start[^\n]*4c, 4d and the brand sheet/, "and the workflow works without it");
  assert.match(read(".claude/skills/design-quality/references/studio.md"), /## Without Studio/);
});

test("after the owner's yes a program holds the design, and no agent draws or judges it again", () => {
  const connect = read(".claude/skills/design-quality/references/connect.md"), help = readFileSync(join(STUDIO, "bin/loxper-studio.mjs"), "utf8");
  for (const command of ["move", "compare", "connected"]) { assert.match(connect, new RegExp(`studio\\.mjs ${command}\\b`), command); assert.match(help, new RegExp(`loxper-studio ${command}\\b`), command); }
  for (const file of ["commands/implement.md", "commands/plan-milestone.md", "commands/plan-project.md", "commands/rework.md", "agents/task-verifier.md", "agents/milestone-verifier.md", "skills/ui-verification/SKILL.md"]) assert.match(read(".claude", file), /connect\.md/, file);
  assert.match(read(".claude/agents/milestone-verifier.md"), /are approved, words included: don't judge them/);
  assert.match(read(".claude/skills/design-quality/references/judge.md"), /A screen with the owner's yes isn't judged again/);
  // The seven sizes are the same everywhere, and the old sets are gone
  const sizes = read(".claude/tooling/ui-check/viewports.ts.txt"), skill = read(".claude/skills/ui-verification/SKILL.md");
  for (const [, w, h] of sizes.matchAll(/width: (\d+), height: (\d+)/g)) assert.ok(skill.includes(`${w}×${h}`), `${w}×${h}`);
  assert.equal([...sizes.matchAll(/width: \d+/g)].length, 7);
  for (const [name, content] of workflowFiles(["core", "web-app", "website"])) if (name.endsWith(".md")) assert.doesNotMatch(String(content), /--set (?:core|full)|\b(?:core|full) (?:breakpoint )?set\b/, name);
});

test("whatever calls the backend for a person gets its own verifier", () => {
  for (const file of ["AGENTS.md", ".claude/commands/plan-milestone.md"]) assert.match(read(file), /calls the backend for a person\*\*: sign up/, file);
  assert.match(read(".claude/agents/task-verifier.md"), /as somebody who may not, signed out, twice in a row/);
});

test("planning's questions: Studio understands the first round, and planning offers it once and never asks how technical somebody is", async () => {
  const { formatText, readRound } = await import("../../studio/server/questions.mjs"), skill = read(".claude/skills/discovery-questions/SKILL.md"), how = read(".claude/skills/discovery-questions/references/studio.md");
  const { wrong, round } = readRound(JSON.parse(read(".claude/skills/discovery-questions/references/start.json")));
  assert.deepEqual(wrong, []);
  assert.equal(round.save, "docs/discovery/description.md", "the description is saved word for word where planning looks for it");
  assert.ok(workflowFiles(["core"]).has(".claude/skills/discovery-questions/references/start.json"));
  for (const command of ["plan-project", "adopt-project", "plan-milestone"]) assert.match(read(`.claude/commands/${command}.md`), /`discovery-questions` → `references\/studio\.md`/, command);
  assert.match(skill, /## How technical they are\n\n\*\*Never ask it\.\*\*/);
  assert.match(how, /ask in the chat\. Nothing waits for it/);
  // Every way it's called is a command Studio has
  const help = spawnSync(process.execPath, [join(STUDIO, "bin/loxper-studio.mjs"), "--help"], { encoding: "utf8" }).stdout;
  for (const [, word] of (how + formatText()).matchAll(/`(?:node \.claude\/tooling\/studio\.mjs |loxper-studio )?ask (\w+)/g)) assert.match(help, new RegExp(`loxper-studio ask ${word}\\b`), word);
});

test("the build from Studio: its command is here, somebody else checks what the owner did, and Studio reads the check", async () => {
  const { readWall } = await import("../../studio/server/wall.mjs"), files = workflowFiles(["core"]);
  for (const rel of [".claude/commands/autopilot.md", ".claude/agents/prerequisite-verifier.md"]) assert.ok(files.has(rel), rel);
  const build = readFileSync(join(STUDIO, "server/build.mjs"), "utf8"), autopilot = read(".claude/commands/autopilot.md"), verifier = read(".claude/agents/prerequisite-verifier.md");
  assert.match(build, /\/autopilot /);
  assert.match(autopilot, /`all`/);
  assert.match(autopilot, /AskUserQuestion/, "nobody looks at that session, so a question has to show in Studio");
  assert.match(build, /"--permission-mode", "auto"/); assert.doesNotMatch(build, /"bypassPermissions"|dangerously/);
  for (const file of ["commands/autopilot.md", "commands/plan-project.md", "skills/prerequisites/SKILL.md", "skills/discovery-questions/references/studio.md"]) assert.match(read(".claude", file), /prerequisite-verifier/, file);
  assert.match(verifier, /- \*\*Checked:\*\*/);
  assert.match(readFileSync(join(CORE, "../pack.json"), "utf8"), /docs\/discovery\/questions\/\*\.answers\.json/, "what's being answered never keeps the build from starting");
  // The workflow's own example, read by Studio: every step has its sign, and the check stands next to it
  const needs = readWall(join(CORE, ".claude/tooling/plan-view/example")).plan.needs, resend = needs.find((n) => n.id === "P05");
  assert.equal(needs.length, 7);
  assert.equal(resend.steps.length, 3);
  assert.ok(resend.steps.every((s) => s.see), "what they see when it worked");
  assert.deepEqual(resend.names, ["RESEND_API_KEY"]);
  assert.equal(resend.checked.at, "2026-07-20");
  assert.deepEqual(Object.values(resend.checked.steps).map((s) => s.is), ["yes", "yes", "no"]);
});
