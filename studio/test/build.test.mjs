// The button that starts the build: who may press it, when it works, what it runs, and what the page says afterwards. Claude Code is played by a small script
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { roomOf } from "../server/requests.mjs";
import { browserOf } from "./help.mjs";

const made = [], servers = [], room = realpathSync(mkdtempSync(join(tmpdir(), "loxper-claude-"))), CLAUDE = join(room, "claude.mjs"), CALLS = join(room, "calls.jsonl"), IS = join(room, "is.json");
made.push(room); after(() => { servers.forEach((s) => s.close()); made.forEach((f) => rmSync(f, { recursive: true, force: true })); });
writeFileSync(CLAUDE, `#!/usr/bin/env node
import fs from "node:fs"; const a = process.argv.slice(2), is = JSON.parse(fs.readFileSync(${JSON.stringify(IS)}, "utf8"));
if (a[0] === "--version") console.log("2.1.350 (Claude Code)");
else if (a[0] === "agents") console.log(JSON.stringify([{ id: "abcd1234", kind: "background", ...is }]));
else { fs.appendFileSync(${JSON.stringify(CALLS)}, JSON.stringify({ args: a, cwd: process.cwd(), nested: !!process.env.CLAUDECODE, settings: JSON.parse(fs.readFileSync(a[a.indexOf("--settings") + 1], "utf8")) }) + "\\n"); if (is.refuses) { console.error(is.refuses); process.exit(1); } console.log("\\u001b[2mbackgrounded · abcd1234 · the build\\u001b[0m\\n  claude attach abcd1234"); }
`); chmodSync(CLAUDE, 0o755);
const plays = (is) => writeFileSync(IS, JSON.stringify(is)); plays({ status: "busy", state: "working" });
Object.assign(process.env, { LOXPER_CLAUDE: CLAUDE, LOXPER_CLAUDE_EVERY: "150", CLAUDECODE: "1" });
const { askFolder, startQuestions } = await import("../server/ask-server.mjs");
const put = (root, rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
const until = async (is) => { for (let i = 0; i < 100; i++) { const got = await is(); if (got) return got; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail("it never happened: " + is); };
const git = (root, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd: root, stdio: "ignore" });
const need = (ok) => `# Prerequisites\n\n### P01 — Resend account and API key\n- [${ok ? "x" : " "}] Provided\n- **For:** the emails\n- **Steps:**\n  1. Sign up at https://resend.com. → you see: the overview\n  2. Copy the key. → you see: the key\n- **Goes to:** \`RESEND_API_KEY\` in \`.env.local\`\n- **Checked:** 2026-12-29 · 1 yes · 2 ${ok ? "yes" : "no: the key is still empty"}\n- **Needed by:** M01 (T001)\n`;
async function project() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "loxper-build-"))); made.push(root, roomOf(askFolder(root)));
  put(root, "docs/plan/PLAN.md", "# Plan: Stalls\n\n**Status:** 🔵 Approved\n"); put(root, "docs/plan/PREREQUISITES.md", need(false)); put(root, ".claude/commands/autopilot.md", "x"); put(root, ".gitignore", "docs/discovery/questions/*.answers.json\n");
  for (const [id, title, after] of [["M01", "Tickets", "—"], ["M02", "The counter", "M01"], ["M03", "The website", "M01"]]) { put(root, `docs/plan/${id}_x/MILESTONE.md`, `# ${id} — ${title}\n\n**Status:** 🔵 Approved · **Depends on:** ${after}\n\n## Goal\nIt works.\n`); put(root, `docs/plan/${id}_x/T00${id[2]}_a.TODO.md`, `# T00${id[2]} — ${title} opens\n\n**Depends on:** —\n\n## Goal\nIt opens for everybody.\n\n## Done when\n- [ ] It opens on a phone\n`); }
  git(root, "init", "-q"); git(root, "add", "-A"); git(root, "commit", "-qm", "x");
  const page = await startQuestions(root); servers.push(page); return { root, page, at: page.address.slice(0, -1) };
}
const state = (at) => new Promise((ok) => { const req = http.get(at + "/api/events", (r) => r.once("data", (d) => { req.destroy(); ok(JSON.parse(String(d).slice(6)).build); })); req.on("error", () => {}); });
const press = (at, way = "build", origin = at) => fetch(at + "/api/" + way, { method: "POST", headers: { origin }, body: "{}" }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
const calls = () => (existsSync(CALLS) ? readFileSync(CALLS, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []), skip = process.platform === "win32" && "the stand-in is a script with a first line that Windows doesn't read";

test("it starts only from this page, only when nothing is in the way, and once", { skip }, async () => {
  const { root, page, at } = await project();
  assert.equal((await press(at, "build", "https://example.com")).status, 403); assert.match((await press(at)).error, /in the way/, "something is still needed from them");
  put(root, "docs/plan/PREREQUISITES.md", need(true)); assert.match((await press(at)).error, /git/, "a build starts from what's saved"); git(root, "commit", "-qam", "y"); assert.deepEqual(calls(), [], "nothing was run until now");
  assert.match((await press(at, "attach")).error, /Nothing/);
  plays({ refuses: "Workspace not trusted. Run claude once." }); assert.match((await press(at)).error, /not trusted/, "what Claude Code says is said on"); assert.equal((await state(at)).is, "");
  plays({ status: "busy", state: "working" }); assert.equal((await press(at)).ok, true); const { args, cwd, nested, settings } = calls().at(-1);
  assert.deepEqual([args[0], args.at(-1), cwd, nested, settings], ["--bg", "/autopilot all", root, false, { worktree: { bgIsolation: "none" } }]); assert.equal(args[args.indexOf("--permission-mode") + 1], "auto", "nobody has to sit next to it and press yes"); assert.ok(!args.some((a) => /bypass|dangerous/i.test(a)), "and never without any check");
  assert.match((await press(at)).error, /already/); assert.deepEqual(await state(at), { is: "works", waits: "", id: "abcd1234", can: true });
  plays({ status: "waiting", waitingFor: "input needed", state: "blocked" }); await until(async () => (await state(at)).is === "waits");
  page.close(); const again = await startQuestions(root); servers.push(again); await until(async () => (await state(again.address.slice(0, -1))).is === "waits"); plays({ status: "idle", state: "done" }); await until(async () => (await state(again.address.slice(0, -1))).is === "over");
});

const chromium = browserOf();
test("in a browser: the list before the build, the steps with what was found, the map, the table, and the button", { skip: skip || (!chromium && "set LOXPER_PLAYWRIGHT") }, async () => {
  plays({ status: "busy", state: "working" }); const { root, at } = await project(), browser = await chromium.launch(process.env.LOXPER_CHROME ? { channel: process.env.LOXPER_CHROME } : {});
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), wrong = [], title = () => p.textContent("h1"); p.setDefaultTimeout(8000); p.on("pageerror", (e) => wrong.push(e.message)); p.on("console", (m) => m.type() === "error" && !/409/.test(m.text()) && wrong.push(m.text()));
    await p.goto(at + "/"); await p.waitForSelector(".before"); assert.match(await title(), /Before the build can start/); assert.ok(await p.isDisabled('[data-do="build"]')); assert.equal(await p.locator(".before .ok").count(), 3);
    assert.equal(await p.locator(".map > ul").count(), 2); assert.equal(await p.locator(".map > ul").nth(1).locator(".stop").count(), 2, "what's built at the same time stands under each other");
    await p.click('.before [data-do="needs"]'); assert.ok(await p.isVisible('.howto [aria-label="Resend"]')); assert.match(await p.textContent(".how .no"), /the key is still empty/); assert.equal(await p.getAttribute(".how a", "href"), "https://resend.com"); assert.match(await p.textContent(".names"), /RESEND_API_KEY/);
    put(root, "docs/plan/PREREQUISITES.md", need(true)); await p.waitForSelector(".howto .done"); git(root, "commit", "-qam", "y"); await p.click('[data-do="step:build"]'); assert.match(await title(), /Ready to build/); assert.match(await p.getAttribute('a[href^="vscode:"]', "href"), /prompt=%2Fautopilot%20all$/);
    await p.click('[data-do="open:M03"]'); assert.match(await p.textContent(".tasks"), /The website opens/); await p.click('[data-do="task:T003"]'); assert.match(await p.textContent(".tasks .more"), /It opens for everybody.*It opens on a phone/s);
    await p.click('[data-do="build"]'); await p.waitForSelector(".command"); assert.match(await title(), /being built/); assert.equal(await p.textContent(".command code"), "claude attach abcd1234");
    plays({ status: "waiting", state: "blocked" }); await p.waitForSelector('h1:has-text("question for you")'); assert.deepEqual(wrong, []);
    await p.setViewportSize({ width: 390, height: 780 }); await p.click(".to-board"); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.ok(await p.isVisible(".tasks"));
  } finally { await browser.close(); }
});
