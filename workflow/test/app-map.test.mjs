// The map of an app's screens (app-design skill): the page the planner copies, and the tool that checks it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Script } from "node:vm";
import { workflowFiles } from "../dist/packs.js";

const CORE = join(import.meta.dirname, "..", "packs", "core", "files", ".claude");
const SKILL = join(CORE, "skills", "app-design");
const PAGE = join(SKILL, "references", "app-map.html");
const html = readFileSync(PAGE, "utf8");

/** Runs the tool on the page with its sample map changed. */
function check(change = (s) => s) {
  const dir = mkdtempSync(join(tmpdir(), "loxper-map-"));
  const file = join(dir, "app-map.html");
  writeFileSync(file, change(html));
  const run = spawnSync(process.execPath, [join(CORE, "tooling", "app-map.mjs"), file], { encoding: "utf8" });
  rmSync(dir, { recursive: true });
  return run;
}
const swap = (from, to) => (s) => {
  assert.ok(s.includes(from), from);
  return s.replace(from, to);
};

test("the sample map is sound, and the page needs nothing from the network", () => {
  const run = check();
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /10 screens, 4 jobs, not approved yet/);
  assert.doesNotMatch(run.stdout, /^FIX/m);
  new Script(html.match(/<script>([^]*)<\/script>/)[1]);
  assert.doesNotMatch(html.replaceAll("http://www.w3.org/2000/svg", ""), /https?:|@import|\bfetch\(/);
});

test("it names what doesn't connect", () => {
  const nowhere = check(swap('main: true, to: "new" }] },\n      { row: [{ filters', 'main: true, to: "nwe" }] },\n      { row: [{ filters'));
  assert.equal(nowhere.status, 1);
  assert.match(nowhere.stdout, /FIX +“Today”: “New booking” leads to a screen that doesn't exist: nwe/);
  assert.match(nowhere.stdout, /“Book a client who's on the phone”: there's no way from “Today” to “New booking”/);
  const lost = check(swap('nav: ["today", "clients", "numbers", "settings"]', 'nav: ["today", "clients", "numbers"]'));
  assert.match(lost.stdout, /Nothing leads to “Settings”\./);
});

test("a page without its blocks says so", () => {
  const run = check(swap("/* END MAP */", ""));
  assert.equal(run.status, 2);
  assert.match(run.stderr, /the MAP block is missing/);
});

test("every app gets the skill, with every file it names; only the web app template adds shadcn", () => {
  const skill = readFileSync(join(SKILL, "SKILL.md"), "utf8");
  const platforms = readdirSync(join(SKILL, "references", "platforms")).map((f) => f.replace(".md", ""));
  for (const p of platforms) assert.ok(skill.includes(`\`${p}\``), p);
  for (const [, rel] of skill.matchAll(/`(references\/[\w-]+\.md)`/g)) if (rel !== "references/shadcn.md" && !rel.endsWith("interface.md")) assert.ok(existsSync(join(SKILL, rel)), rel);
  const shadcn = ".claude/skills/app-design/references/shadcn.md";
  assert.ok(!workflowFiles(["core"]).has(shadcn));
  const web = workflowFiles(["core", "web-app"]);
  assert.ok(web.has(shadcn) && web.has(".claude/skills/app-design/SKILL.md") && web.has(".claude/tooling/app-map.mjs"));
});

test("sign-in, photographs and drawings have their rules in every app", () => {
  const read = (...p) => readFileSync(join(CORE, "skills", ...p), "utf8");
  assert.match(read("app-design", "references", "screens.md"), /real logo[^]*crossed-out eye/);
  assert.match(read("app-design", "references", "taste.md"), /A drawing of a real thing is right/);
  assert.match(read("design-quality", "references", "look.md"), /### With photographs, or without/);
  for (const f of [["product.md"], ["products", "marketing-site.md"], ["products", "store.md"]]) assert.match(read("discovery-questions", "references", ...f), /photographs[^?\n]*\?/);
});

test("the three dashboards to choose from run, need nothing from the network, and are named in the rules and in planning", () => {
  const page = readFileSync(join(SKILL, "references", "taste-ideas.html"), "utf8");
  new Script(page.match(/<script>([^]*)<\/script>/)[1]);
  assert.doesNotMatch(page.replaceAll("http://www.w3.org/2000/svg", ""), /https?:|@import|\bfetch\(/);
  assert.equal([...page.matchAll(/^    id: "/gm)].length, 3);
  assert.equal([...page.matchAll(/best: "/g)].length, 1);
  assert.match(page, /prefers-reduced-motion/);
  // They guess first: our suggestion is told only after a choice. And every look has a dark version.
  assert.doesNotMatch(page, /<h2>[^\n]*\.best/);
  assert.match(page, /const tell = \(\) => \{[^\n]*o\.best/);
  for (const [, id] of page.matchAll(/^    id: "([\w-]+)"/gm)) assert.ok(page.includes(`.night .${id} {`), id);
  assert.match(readFileSync(join(CORE, "commands", "plan-project.md"), "utf8"), /## 4d\. [^]*`docs\/design\/taste-ideas\.html`/);
  assert.match(readFileSync(join(SKILL, "references", "taste.md"), "utf8"), /`taste-ideas\.html`/);
  assert.ok(workflowFiles(["core"]).has(".claude/skills/app-design/references/taste-ideas.html"));
});
