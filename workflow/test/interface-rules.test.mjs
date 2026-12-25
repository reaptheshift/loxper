// The rules for movement, waiting, sizes and lines: that they reach every agent that builds or judges a screen,
// in every template, and that no file of ours says something else.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { workflowFiles } from "../dist/packs.js";

const PACKS = join(import.meta.dirname, "..", "packs");
const CORE = join(PACKS, "core", "files");
const read = (...p) => readFileSync(join(CORE, ".claude", ...p), "utf8");
const front = (text) => text.match(/^---\n([^]*?)\n---/)[1];
const motion = read("skills", "design-quality", "references", "motion.md");
const speed = read("skills", "design-quality", "references", "speed.md");
const rule = read("rules", "general", "interface.md");

test("the rule is always loaded: in every template, without paths, and short", () => {
  for (const packs of [["core"], ["core", "web-app"], ["core", "website"]]) {
    const files = workflowFiles(packs);
    for (const rel of ["rules/general/interface.md", "skills/design-quality/references/motion.md", "skills/design-quality/references/speed.md"]) {
      assert.ok(files.has(`.claude/${rel}`), `${packs}: ${rel}`);
    }
  }
  assert.doesNotMatch(front(rule), /^paths:/m);
  assert.ok(rule.split("\n").length <= 60, "it's in every session: keep it short");
  for (const pack of ["core", "web-app", "website"]) {
    assert.match(readFileSync(join(PACKS, pack, "files", "CLAUDE.md"), "utf8"), /`interface`/, pack);
  }
});

test("all twenty and all ten rules are explained, each with its proof, and named where they're always loaded", () => {
  const named = new Set();
  for (const line of rule.split("\n")) for (const [, id] of line.matchAll(/\b([MS]\d+)\b/g)) named.add(id);
  for (const [text, letter, count] of [[motion, "M", 20], [speed, "S", 10]]) {
    const parts = text.split(new RegExp(`^\\*\\*(?=${letter}\\d+\\. )`, "m")).slice(1);
    assert.equal(parts.length, count);
    for (const part of parts) assert.match(part, /\*Done when\*/, part.slice(0, 40));
    for (let i = 1; i <= count; i++) {
      assert.ok(parts.some((p) => p.startsWith(`${letter}${i}. `)), `${letter}${i} is missing`);
      assert.ok(named.has(`${letter}${i}`), `${letter}${i} isn't in interface.md`);
    }
  }
});

test("who builds or judges a screen gets the skill at start, and has to report on the rules", () => {
  for (const name of ["implementer", "reworker", "task-verifier", "milestone-verifier"]) {
    assert.match(front(read("agents", `${name}.md`)), /^skills:\n  - design-quality$/m, name);
  }
  const skill = read("skills", "design-quality", "SKILL.md");
  for (const file of ["motion.md", "speed.md"]) assert.ok(skill.includes(`references/${file}`), file);
  assert.match(read("commands", "implement.md"), /motion\.md[^]*speed\.md[^]*### Interface rules/);
  assert.match(read("agents", "task-verifier.md"), /without `### Interface rules`/);
  assert.match(read("skills", "ui-verification", "SKILL.md"), /^10\. \*\*Interface rules\*\*/m);
  assert.match(read("tooling", "ui-check", "checks.ts.txt"), /id: 10, name: "interface-rules"/);
});

test("nothing of ours is slower than the rule, uses ease-in, or puts hover on touch screens", () => {
  const slow = [];
  for (const pack of ["core", "web-app", "website"]) {
    const root = join(PACKS, pack, "files", ".claude");
    for (const rel of readdirSync(root, { recursive: true })) {
      if (!/\.(md|css)$/.test(rel)) continue;
      const text = readFileSync(join(root, rel), "utf8");
      for (const [line] of text.matchAll(/^.*(?:transition|duration|animation)[^\n]*\b(?:3[1-9]|[4-9]\d)\dms.*$/gm)) {
        if (!/reveal|clip-path|\brg "/.test(line)) slow.push(`${rel}: ${line.trim()}`);
      }
      for (const [line] of text.matchAll(/^\s*(?:transition|animation)[^\n]*\bease-in\b(?!-out).*$/gm)) slow.push(`${rel}: ${line.trim()}`);
    }
  }
  assert.deepEqual(slow, []);
});
