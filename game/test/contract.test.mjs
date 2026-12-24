// The game reads files the workflow writes. These tests take the workflow's own templates (../workflow/) and read them
// with the game: when one side changes the format, they fail here, before anybody's plan shows up empty. Without the
// workflow's folder next to this one there's nothing to compare, and they're skipped.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { differences } from "../scripts/sync-plan.mjs";

const PACKS = join(import.meta.dirname, "..", "..", "workflow", "packs");
const skip = !existsSync(PACKS) && "the workflow's folder isn't here";
const load = (file) => import(pathToFileURL(join(import.meta.dirname, "..", "app", file)).href);
const core = (file) => readFileSync(join(PACKS, "core", "files", file), "utf8");

/** The first line of a workflow file that holds every one of these. */
function lineWith(file, ...parts) {
  const line = core(file).split("\n").find((l) => parts.every((part) => l.includes(part)));
  assert.ok(line, `${file} has a line with ${parts.join(" and ")}`);
  return line.trim();
}

test("the plan overview and the sample plan are the workflow's own", { skip }, () => {
  assert.deepEqual(differences(), { write: [], remove: [] }, "run: pnpm sync");
});

test("a plan written with the workflow's templates reads without a warning", { skip }, async () => {
  const milestoneCommand = ".claude/commands/plan-milestone.md";
  const projectCommand = ".claude/commands/plan-project.md";
  const plan = lineWith(projectCommand, "**Status:**", "**Default mode:**").replace("light | full", "full");
  const milestone = lineWith(projectCommand, "**Mode:**", "**Depends on:**").replace("light | full", "full").replace(/— \| M01.*$/, "—");
  const objective = lineWith(milestoneCommand, "⚪ Planned", "**Depends on:**").replace(/— \| .*$/, "—");
  const task = lineWith(milestoneCommand, "**Objective:**", "**Depends on:**", "**Verify:**");
  const ui = lineWith(milestoneCommand, "**UI task:**");
  const taskFile = (id, dependsOn, verify, isUi) =>
    `# ${id} — A task\n\n${task.replace(/— \| T\d+ \([^)]*\)/, dependsOn).replace("yes | no", verify)}\n${ui.replace("yes | no", isUi)}\n`;

  const root = mkdtempSync(join(tmpdir(), "loxper-contract-"));
  const write = (rel, text) => (mkdirSync(dirname(join(root, rel)), { recursive: true }), writeFileSync(join(root, rel), text));
  const folder = "docs/plan/M01_first/O01_base";
  write("docs/plan/PLAN.md", `# Plan: A project\n\n${plan}\n`);
  write("docs/plan/M01_first/MILESTONE.md", `# M01 — The first\n\n${milestone}\n`);
  write(`${folder}/OBJECTIVE.md`, `# O01 — The base\n\n${objective}\n`);
  write(`${folder}/T001_one.QA.md`, taskFile("T001", "—", "no", "no"));
  write(`${folder}/T002_two.REVIEW.md`, taskFile("T002", "T001 (the table)", "yes", "yes"));

  const { buildState } = await load("plan-state.mjs");
  const state = await buildState(root);
  assert.deepEqual(state.warnings.filter((w) => !/git worktree/.test(w)), []);
  assert.equal(state.plan.defaultMode, "full");
  const [m01] = state.milestones;
  assert.deepEqual([m01.id, m01.mode, m01.status, m01.objectives[0].status], ["M01", "full", "Draft", "Planned"]);
  assert.deepEqual(m01.waves, [["T001"], ["T002"]]);
  const two = m01.tasks.find((t) => t.id === "T002");
  assert.deepEqual([two.status, two.verify, two.kind], ["REVIEW", true, "ui"]);
});

test("every status of the workflow has its place", { skip }, async () => {
  const row = lineWith("AGENTS.md", "| Statuses |");
  const inWorkflow = new Set([...row.matchAll(/`([A-Z]+)`/g)].map(([, status]) => status));
  const source = readFileSync(join(import.meta.dirname, "..", "app", "plan-state.mjs"), "utf8");
  const inGame = JSON.parse(source.match(/const TASK_STATUSES = (\[[^\]]*\])/)[1]);
  assert.deepEqual([...inWorkflow].sort(), [...inGame].sort());
});

test("who works where: the file the workflow keeps in the shared checkout puts a robot at the task", { skip }, async () => {
  const skill = readFileSync(join(PACKS, "game", "files", ".claude", "skills", "game", "SKILL.md"), "utf8");
  const example = JSON.parse(skill.match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.match(skill, /`\.evidence\/agents\.json`/);
  const root = mkdtempSync(join(tmpdir(), "loxper-contract-"));
  mkdirSync(join(root, "docs/plan/M01_first"), { recursive: true });
  mkdirSync(join(root, ".evidence"));
  writeFileSync(join(root, "docs/plan/PLAN.md"), "# Plan: A\n");
  writeFileSync(join(root, "docs/plan/M01_first/MILESTONE.md"), "# M01 — A\n");
  writeFileSync(join(root, `docs/plan/M01_first/${example.agents[0].task}_a.TODO.md`), `# ${example.agents[0].task} — A\n`);
  writeFileSync(join(root, ".evidence/agents.json"), JSON.stringify(example));
  const { buildState } = await load("plan-state.mjs");
  assert.deepEqual((await buildState(root)).inFlight.map((a) => [a.taskId, a.role]), [["T004", "implementer"]]);
});

test("the agents and the QA report are where the game looks for them", { skip }, async () => {
  const { readAgentModels } = await load("game-agents.mjs");
  const models = await readAgentModels(join(PACKS, "core", "files", ".claude", "agents"));
  assert.deepEqual(Object.keys(models).sort(), ["bram", "mendel", "nixie", "toma"]);
  for (const [who, { model }] of Object.entries(models)) assert.ok(model, `${who}'s agent file names a model`);
  lineWith(".claude/agents/qa-tester.md", "`.evidence/<run ID>/<milestone>/qa/QA.md`");
  lineWith(".claude/agents/qa-tester.md", "fix in the run");
});
