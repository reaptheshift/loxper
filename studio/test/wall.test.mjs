// The board beside the questions: what it reads from the files the workflow writes, asking to change something, the five steps, and the doors to
// the design and the game
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { askFolder, startQuestions } from "../server/ask-server.mjs";
import { readRound } from "../server/questions.mjs";
import { roomOf } from "../server/requests.mjs";
import { placeOf, readWall } from "../server/wall.mjs";
import { browserOf, cleanUp, CORE, projectWith } from "./help.mjs";

const made = [], servers = [];
after(() => { servers.forEach((s) => s.close()); made.forEach((f) => rmSync(f, { recursive: true, force: true })); cleanUp(); });
const project = () => { const p = realpathSync(mkdtempSync(join(tmpdir(), "loxper-wall-"))); made.push(p, roomOf(askFolder(p)), roomOf(join(p, "docs", "design", "studio"))); return p; };
const put = (root, rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), typeof text === "string" ? text : JSON.stringify(text)); };
const until = async (is) => { for (let i = 0; i < 80; i++) { const got = await is(); if (got) return got; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail("it never happened: " + is); };

/* The workflow's own templates, filled in: when their format changes, this fails before anybody's wall is empty */
const skip = !existsSync(CORE) && "the workflow's folder isn't here", command = (name) => readFileSync(join(CORE, "commands", name + ".md"), "utf8");
const template = (text, first) => { const at = text.indexOf("```markdown\n" + first); assert.ok(at >= 0, `the workflow has a template that starts with “${first}”`); return text.slice(at + 12, text.indexOf("\n```", at + 12)); };
const milestone = (id, title, { status = "🟡 Draft", after = "—", needs = "" } = {}) => template(command("plan-project"), "# M02 — <Name>").replace("M02 — <Name>", `${id} — ${title}`).replace("🟡 Draft", status).replace(/— \| M01 \([^)]*\)/, after).replace(/^What this milestone delivers and why.*$/m, `What ${title} is for.`).replace("- <PRD features and flows covered, with the surfaces they touch>", "- The first thing\n- The second thing").replace(/^- P01 <name>.*$/m, needs);
const small = (id, title, after = "—") => template(command("plan-milestone"), "# T016 — <Concrete").replace(/T016 — <[^>]*>/, `${id} — ${title}`).replace(/— \| T015 \([^)]*\)/, after).replace(/^One or two sentences: .*$/m, `${title}, so it works.`);
const large = (id, title) => template(command("plan-milestone"), "# T014 — <Concrete").replace(/T014 — <[^>]*>/, `${id} — ${title}`).replace(/— \| T012 \([^)]*\)/, "—");
const planOf = (root, approved = true) => put(root, "docs/plan/PLAN.md", template(command("plan-project"), "# Plan: <Project>").replace("<Project>", "Stalls").replace("🟡 Draft", approved ? "🔵 Approved" : "🟡 Draft"));

test("a plan written with the workflow's templates hangs on the wall, with objectives and without them", { skip }, () => {
  const root = project(); assert.equal(readWall(root).plan, null);
  planOf(root, false); put(root, "docs/plan/M01_base/MILESTONE.md", milestone("M01", "The base")); let { plan } = readWall(root);
  assert.deepEqual([plan.title, plan.approved, plan.milestones[0].state], ["Stalls", false, "later"]); assert.deepEqual(plan.milestones[0].has, ["The first thing", "The second thing"]); assert.equal(plan.milestones[0].say, "What The base is for.");

  planOf(root); put(root, "docs/plan/M01_base/MILESTONE.md", milestone("M01", "The base", { status: "🔵 Approved (locked)" }));
  put(root, "docs/plan/M01_base/O01_seats/OBJECTIVE.md", template(command("plan-milestone"), "# M02/O01 — <Name>").replace("M02/O01 — <Name>", "M01/O01 — The seats")); put(root, "docs/plan/M01_base/O01_seats/T001_room.DONE.md", large("T001", "The room is drawn")); put(root, "docs/plan/M01_base/O01_seats/T002_seat.TODO.md", large("T002", "A seat is held"));
  put(root, "docs/plan/M02_site/MILESTONE.md", milestone("M02", "The website", { status: "🔵 Approved", needs: "- P02 The address" })); put(root, "docs/plan/M02_site/T003_home.TODO.md", small("T003", "The first page")); put(root, "docs/plan/M02_site/T004_way.TODO.md", small("T004", "How to get there", "T003 (the layout)"));
  put(root, "docs/plan/M03_monday/MILESTONE.md", milestone("M03", "Monday", { status: "🔵 Approved", after: "M01 (tickets)" })); put(root, "docs/plan/M03_monday/T005_list.TODO.md", small("T005", "The list"));
  put(root, "docs/plan/M04_launch/MILESTONE.md", milestone("M04", "Launch")); put(root, "docs/plan/M04_launch/T006_live.TODO.md", small("T006", "Go live"));
  put(root, "docs/plan/PREREQUISITES.md", "# Prerequisites\n\n### P01 — Payments\n- [x] Provided\n- **Needed by:** M02 (T003)\n\n### P02 — The cinema's address\n- [ ] Provided\n- **Needed by:** M02 (T003)\n");
  ({ plan } = readWall(root)); const [one, two, three, four] = plan.milestones;
  assert.deepEqual(plan.milestones.map((m) => m.state), ["work", "ready", "waits", "yours"], "being built, can be built, waits for another one, waits for a yes");
  assert.deepEqual(one.objectives, [{ id: "O01", title: "The seats" }]); assert.deepEqual(one.tasks.map((x) => [x.id, x.objective, x.state]), [["T001", "O01", "built"], ["T002", "O01", "todo"]]);
  assert.deepEqual(two.objectives, [], "a small project has tasks right under its milestone"); assert.deepEqual(two.tasks.map((x) => [x.id, x.objective, x.title, x.after]), [["T003", "", "The first page", []], ["T004", "", "How to get there", ["T003"]]]); assert.equal(two.tasks[0].say, "The first page, so it works.");
  assert.deepEqual([two.needs, three.waits, three.needs, four.needs], [["P02"], ["M01"], [], []], "only what isn't there yet");
  assert.deepEqual(plan.needs.map((n) => [n.id, n.name, n.done, n.by]), [["P01", "Payments", true, ["M02"]], ["P02", "The cinema's address", false, ["M02"]]]);
});
test("what's needed from them: every step with its sign, a guide in its parts, what the check found, and whether the build can start", { skip }, () => {
  const root = project(), form = template(readFileSync(join(CORE, "skills", "prerequisites", "SKILL.md"), "utf8"), "# Prerequisites: <Project>"); planOf(root); put(root, "docs/plan/M01_base/MILESTONE.md", milestone("M01", "The base", { status: "🔵 Approved" })); put(root, "docs/plan/M01_base/T001_a.TODO.md", small("T001", "The first page")); put(root, "docs/plan/M01_base/T002_b.TODO.md", small("T002", "The second page", "T001 (the layout)"));
  put(root, "docs/plan/PREREQUISITES.md", form); assert.deepEqual(readWall(root).plan.needs.map((n) => [n.id, n.done, n.steps.map((s) => s.text.slice(0, 8)), n.steps[0].see, n.checked]), [["P01", false, ["Sign up ", "Copy the"], "", null]], "the workflow's own template is read, and what isn't filled in doesn't show");
  const item = (id, name, more) => `### ${id} — ${name}\n- [ ] Provided\n- **For:** the emails (Tech.md § 4, Resend)\n${more}\n- **Needed by:** M01 (T002)\n- **Lead time:** none\n\n`;
  const key = item("P01", "Resend account and API key", "- **Steps:**\n  1. Sign up at https://resend.com. → you see: the overview\n  2. Copy the key into `.env.local`. → you see: `RESEND_API_KEY=` with the key after it\n- **Goes to:** `RESEND_API_KEY` in `.env.local`; later the preview's secrets\n- **Checked:** 2026-12-29 · 1 yes · 2 no: `RESEND_API_KEY` in `.env.local` is still empty");
  put(root, "docs/plan/PREREQUISITES.md", key + item("P02", "The domain", "- **Steps:** **Guide:** [P02 The domain](guides/P02_domain.md)"));
  put(root, "docs/plan/guides/P02_domain.md", "# P02 — The domain\n\n## What this is and why\nIt's the address.\n\n## Part 1 — In Resend\n1. Click **Domains**.\n2. Click **Add**.\n   ```\n   A=\n   ```\n**You'll see:** a warning.\n**Done when:** three records are on the screen.\n\n## Part 2 — At your registrar\n1. Copy each one.\n**Done when:** they're the same.\n");
  const { needs, start } = readWall(root).plan, [one, two] = needs;
  assert.deepEqual([one.what, one.names, one.where], ["the emails", ["RESEND_API_KEY"], ".env.local"]); assert.deepEqual(one.steps, [{ text: "Sign up at https://resend.com.", see: "the overview", part: "" }, { text: "Copy the key into .env.local.", see: "RESEND_API_KEY= with the key after it", part: "" }]);
  assert.deepEqual(one.checked, { at: "2026-12-29", steps: { 1: { is: "yes", say: "" }, 2: { is: "no", say: "RESEND_API_KEY in .env.local is still empty" } } });
  assert.deepEqual(two.steps, [{ text: "Click Domains.", see: "", part: "In Resend" }, { text: "Click Add.", see: "three records are on the screen.", part: "" }, { text: "Copy each one.", see: "they're the same.", part: "At your registrar" }]);
  assert.deepEqual(start, { run: "all", milestones: 1, tasks: 2, first: 1, waits: { plan: false, needs: ["P01", "P02"], tasks: [], yes: [] } });
  /* One milestone after another: only what the next one needs is in its way */
  put(root, "docs/plan/M02_more/MILESTONE.md", milestone("M02", "More")); assert.deepEqual(readWall(root).plan.start.waits.tasks, ["M02"]); put(root, "docs/plan/PLAN.md", "# Plan: Stalls\n\n**Status:** 🔵 Approved · **Build:** milestone by milestone\n"); assert.deepEqual([readWall(root).plan.start.run, readWall(root).plan.start.waits.tasks], ["M01", []]);
  /* A task that a robot has in its hands, in a copy of its own */
  mkdirSync(join(root, ".claude", "worktrees", "T001"), { recursive: true }); assert.deepEqual(readWall(root).plan.milestones[0].tasks.map((x) => [x.is, x.state]), [["now", "work"], ["todo", "todo"]]);
});
test("the plan's documents are read for people: the workflow's own templates give nothing, and its filled-in example gives all three", { skip }, () => {
  const root = project(), docs = join(root, "docs"), from = (at) => cpSync(at, join(docs, "constitution"), { recursive: true });
  from(join(CORE, "..", "docs", "constitution")); assert.deepEqual(readWall(root).docs, [], "a template isn't a document yet");
  from(join(CORE, "tooling", "plan-view", "example", "docs", "constitution")); const there = readWall(root).docs; assert.deepEqual(there.map((d) => d.id), ["prd", "tech", "db"]);
  for (const d of there) { assert.ok(d.parts.length, d.id); assert.match(d.file, /^docs\/constitution\//); for (const p of d.parts) assert.ok(p.title && (p.text.length || p.list.length || p.rows.length), `${d.id}: ${p.title}`); assert.doesNotMatch(JSON.stringify(d.parts), /TBD|\`\`\`|<[A-Z]/); }
});
test("every answer has its place: from the question, from the round, or from the round's name", () => {
  const round = (more) => readRound({ title: "x", questions: [{ ask: "a", example: "b" }, { ask: "c", example: "d", for: "M03/O02" }], ...more }), places = (name, more) => placeOf(name, round(more).round).questions.map((q) => q.for);
  assert.deepEqual(places("round-1"), ["", "M03/O02"]); assert.deepEqual(places("m02"), ["M02", "M03/O02"]); assert.deepEqual(places("m02-o01"), ["M02/O01", "M03/O02"]); assert.deepEqual(places("m02", { for: "M04" }), ["M04", "M03/O02"]);
  assert.match(round({ for: "the counter" }).wrong.join(), /for/);
  const step = (name, more) => placeOf(name, round(more).round).step; assert.deepEqual([step("start"), step("round-1"), step("m02")], ["idea", "rules", "build"]);
  const named = readRound({ title: "x", questions: [{ ask: "a", example: "b", paper: "data", short: "A held seat" }] }); assert.deepEqual([named.wrong, named.round.questions[0].paper, named.round.questions[0].short], [[], "data", "A held seat"]); assert.match(readRound({ title: "x", questions: [{ ask: "a", example: "b", paper: "wall" }] }).wrong.join(), /paper/);
});

const ONE = { title: "How it works", questions: [{ group: "The seats", ask: "How long is a seat held?", options: ["5 minutes", "10 minutes"], pick: "b", why: "your guests take their time", explain: "Nobody else can take it." }] }, TWO = { title: "The counter", questions: [{ group: "Tonight", ask: "What is seen first?", options: ["The list", "A search"], explain: "It's the first thing." }, { group: "Tonight", ask: "What goes wrong?", example: "The same seat twice." }] };
async function started({ sample = false } = {}) {
  const root = sample ? projectWith("sample").project : project(); if (sample) made.push(roomOf(askFolder(root)));
  put(root, "docs/plan/PLAN.md", "# Plan: Stalls\n\n**Status:** 🔵 Approved · **Default mode:** light\n"); for (const [id, title] of [["M01", "Tickets"], ["M02", "The counter"]]) put(root, `docs/plan/${id}_x/MILESTONE.md`, `# ${id} — ${title}\n\n**Status:** 🟡 Draft · **Depends on:** —\n\n## Goal\nIt works.\n`);
  put(root, "docs/discovery/questions/round-1.json", ONE); put(root, "docs/discovery/questions/round-1.answers.json", { answers: { 1: { picks: ["b"] } }, talk: [], sent: "2026-12-28T10:00:00Z", read: true, file: "docs/discovery/round-1.md" }); put(root, "docs/discovery/questions/m02.json", TWO);
  const page = await startQuestions(root); servers.push(page); return { root, page, at: page.address.slice(0, -1) };
}
const state = (at) => new Promise((ok) => { const req = http.get(at + "/api/events", (r) => r.once("data", (d) => { req.destroy(); ok(JSON.parse(String(d).slice(6))); })); req.on("error", () => {}); });
const door = (at, name, from) => new Promise((ok) => http.get(at + name, { headers: from ? { "sec-fetch-site": from } : {} }, (r) => { r.resume(); ok([r.statusCode, r.headers.location ?? ""]); }));

test("an earlier answer can be asked to change, and only this page opens the doors", async () => {
  const { root, page, at } = await started({ sample: true }), post = (body, headers = { origin: at }) => fetch(at + "/api/change", { method: "POST", headers, body: JSON.stringify(body) }).then(async (r) => [r.status, await r.json()]);
  assert.equal((await post({ round: "round-1", question: "1", words: "15" }, { origin: "https://example.com" }))[0], 403); assert.ok((await post({ round: "round-9", question: "1", words: "15" }))[1].error); assert.ok((await post({ round: "round-1", question: "1", words: " " }))[1].error);
  assert.equal((await post({ round: "round-1", question: "1", words: "15 minutes" }))[1].ok, true);
  const asked = (await state(at)).talk.find((t) => t.change); assert.deepEqual([asked.words, asked.key, asked.change.answered, asked.change.file], ["15 minutes", "round-1/1", "10 minutes", "docs/discovery/round-1.md"]);
  put(root, "docs/plan/PREREQUISITES.md", "# Prerequisites\n\n### P02 — The address\n- [ ] Provided\n- **Needed by:** M02\n"); await until(async () => (await fetch(at + "/api/wall").then((r) => r.json())).plan.needs.length);
  assert.ok((await post({ doc: "prd", words: "x" }))[1].error, "there's no such document yet"); assert.ok((await post({ need: "P09", words: "x" }))[1].error);
  for (const [body, key, about] of [[{ doc: "ms" }, "doc:ms", "the plan"], [{ need: "P02" }, "need:P02", "needed from them"], [{ milestone: "M01" }, "m:M01", "M01"]]) { assert.equal((await post({ ...body, words: "Look at this" }))[1].ok, true); const got = (await state(at)).talk.findLast((t) => t.key === key); assert.equal(got.change.about, about); assert.ok(got.change.next); }
  put(root, "docs/discovery/questions/m02-o01.json", TWO); await until(async () => (await state(at)).name === "m02-o01"); assert.ok((await state(at)).talk.some((t) => t.id === asked.id), "it goes along to the next round");
  for (const name of ["/design", "/game"]) for (const from of ["", "cross-site", "same-site"]) assert.equal((await door(at, name, from))[0], 403); assert.equal((await door(at, "/design.png", "cross-site"))[0], 404);
  const [code, where] = await door(at, "/design", "same-origin"); assert.equal(code, 302); assert.match(where, /^http:\/\/127\.0\.0\.1:\d+\//); assert.match(await (await fetch(where)).text(), /<title>Loxper Studio/); assert.deepEqual(await door(at, "/design", "same-origin"), [302, where], "the one that's open is used");
  assert.notEqual((await door(at, "/game", "same-origin"))[0], 302, "a project without the game has no door to it");
  page.close(); await until(async () => !(await fetch(where).catch(() => null)));
});

const chromium = browserOf();
test("in a browser: the board shows only the open step, earlier ones open again, and what's new comes by itself", { skip: !chromium && "set LOXPER_PLAYWRIGHT" }, async () => {
  const { root, at } = await started(), browser = await chromium.launch(process.env.LOXPER_CHROME ? { channel: process.env.LOXPER_CHROME } : {});
  const plan = (status) => put(root, "docs/plan/PLAN.md", `# Plan: Stalls\n\n**Status:** ${status} · **Default mode:** light\n`);
  try {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 780 }]) {
      const p = await browser.newPage({ viewport, reducedMotion: "reduce" }), wrong = [], big = viewport.width > 1000, title = () => p.textContent("h1"), here = () => p.textContent(".path [aria-current]"); p.setDefaultTimeout(8000); p.on("pageerror", (e) => wrong.push(e.message)); p.on("console", (m) => m.type() === "error" && wrong.push(m.text()));
      await p.goto(at + "/"); await p.waitForSelector("h1");
      if (big) {
        assert.match(await here(), /The build/); await p.click('[data-do="start"]'); assert.match(await p.textContent(".plate h2"), /M02 The counter/); assert.equal(await p.locator(".board .slot").count(), 1, "the one they decide now"); await p.click('[data-do="choose:b"]'); assert.match(await p.textContent(".board .facts .now"), /A search/);
        await p.click('[data-do="step:rules"]'); assert.match(await here(), /How it works/); assert.equal(await title(), "What you decided"); assert.equal(await p.locator(".board .paper").count(), 4, "four papers"); assert.equal(await p.locator(".board .stop").count(), 0, "no milestones among the answers");
        await p.click('.row:has-text("10 minutes")'); assert.match(await title(), /How long is a seat held\?/); await p.fill(".stage textarea", "15 minutes"); await p.click('[data-do="sendChange"]'); await until(async () => (await state(at)).talk.some((t) => t.change && t.words === "15 minutes"));
        await p.click('[data-do="step:build"]'); assert.match(await title(), /What is seen first/, "they're back where they were");
        assert.match(await p.textContent(".still"), /Play/, "it stands still for somebody who asked their computer for less motion"); for (const now of [/Pause/, /Play/]) { await p.click('[data-do="still"]'); await p.reload(); await p.waitForSelector(".still span"); assert.match(await p.textContent(".still"), now, "it stays as they left it"); }
        const places = await p.evaluate(() => [...document.querySelectorAll("textarea")].map((f) => f.dataset.place && document.querySelectorAll(`.voice[data-place="${f.dataset.place}"]`).length)); assert.ok(places.every((n) => n === 1), "a microphone for every place to type");
        put(root, "docs/plan/PREREQUISITES.md", "# Prerequisites\n\n### P01 — Payments\n- [ ] Provided\n- **Needed by:** M01\n"); await p.waitForSelector('.path [data-do="needs"]'); await p.click('.path [data-do="needs"]'); assert.match(await p.textContent(".howto"), /Payments/); await p.click('[data-do="did:P01"]'); await until(async () => (await state(at)).talk.some((t) => t.key === "need:P01"));
      } else { assert.ok(await p.isHidden(".board")); await p.click(".to-board"); assert.ok(await p.isVisible(".board")); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing is wider than the page"); await p.click(".to-text"); assert.ok(await p.isHidden(".board")); }
      assert.deepEqual(wrong, []); await p.close();
    }
    /* Nobody is asked now: the plan is read as a draft, and after the yes the milestones are there */
    plan("🟡 Draft"); put(root, "docs/discovery/questions/m02.answers.json", { answers: { 1: { picks: ["a"] }, 2: { words: "It does." } }, talk: [], sent: "2026-12-28T12:00:00Z", read: true, file: "docs/discovery/m02.md" });
    const again = await startQuestions(root); servers.push(again); const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" }); p.setDefaultTimeout(8000); await p.goto(again.address);
    await p.waitForSelector('[data-do="doc:ms"]'); assert.match(await p.textContent(".path [aria-current]"), /The plan/); assert.match(await p.textContent(".board"), /M01 Tickets/);
    plan("🔵 Approved"); put(root, "docs/plan/M03_monday/MILESTONE.md", "# M03 — Monday\n\n**Status:** 🟡 Draft · **Depends on:** —\n\n## Goal\nIt works.\n"); await p.waitForSelector('.board .stop:has-text("Monday")'); assert.match(await p.textContent(".path [aria-current]"), /The build/);
  } finally { await browser.close(); }
});
