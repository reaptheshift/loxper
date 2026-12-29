// Asking anywhere in planning, talking to Bojan, and saying yes with a button. Claude Code is played by a small script that answers by what's in the question
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { cleanUp, projectWith } from "./help.mjs";

const made = [], servers = [], room = realpathSync(mkdtempSync(join(tmpdir(), "loxper-ask-"))), CLAUDE = join(room, "claude.mjs"), CALLS = join(room, "calls.jsonl"); made.push(room);
after(() => { servers.forEach((s) => s.close()); made.forEach((f) => rmSync(f, { recursive: true, force: true })); cleanUp(); });
writeFileSync(CLAUDE, `#!/usr/bin/env node
import fs from "node:fs"; const a = process.argv.slice(2);
if (a[0] !== "-p") { console.log("[]"); process.exit(0); }
let q = ""; for await (const c of process.stdin) q += c; fs.appendFileSync(${JSON.stringify(CALLS)}, JSON.stringify({ args: a, q, cwd: process.cwd() }) + "\\n");
const asked = q.split("## Their question")[1]; if (asked.includes("broken")) process.exit(1);
const say = (o) => console.log(JSON.stringify(o)), part = (text) => say({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } });
say({ type: "stream_event", event: { type: "message_start" } }); part("Yes, it's "); if (asked.includes("slowly")) await new Promise((ok) => setTimeout(ok, 600));
const words = "Yes, it's free." + (asked.includes("want") ? "\\nCHANGE: Put stalls.com into the plan." : ""); part(words.slice(10)); say({ type: "result", is_error: false, result: words });
`); chmodSync(CLAUDE, 0o755);
Object.assign(process.env, { LOXPER_CLAUDE: CLAUDE, LOXPER_CLAUDE_EVERY: "150" });
const { apart } = await import("../server/ask-ai.mjs"), { askFolder, startQuestions } = await import("../server/ask-server.mjs"), { startServer } = await import("../server/server.mjs"), { callStudio } = await import("../server/agent.mjs"), { keyFile } = await import("../server/http.mjs"), { openRequests, roomOf } = await import("../server/requests.mjs");

const skip = process.platform === "win32" && "the stand-in is a script with a first line that Windows doesn't read";
const until = async (is) => { for (let i = 0; i < 100; i++) { const got = await is(); if (got) return got; await new Promise((ok) => setTimeout(ok, 50)); } assert.fail("it never happened: " + is); };
const put = (root, rel, text) => { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); };
const eventsOf = (at) => new Promise((ok) => { const req = http.get(at + "/api/events", (r) => r.once("data", (d) => { req.destroy(); ok(JSON.parse(String(d).slice(6))); })); req.on("error", () => {}); });
const poster = (at) => (way, body, origin = at) => fetch(`${at}/api/${way}`, { method: "POST", headers: { origin }, body: JSON.stringify(body) }).then(async (r) => ({ code: r.status, ...(await r.json()) }));
const last = () => JSON.parse(readFileSync(CALLS, "utf8").trim().split("\n").at(-1));
const ROUND = { title: "The look", questions: [{ ask: "What should it feel like?", options: ["Quiet", "Loud"], pick: "a", why: "you said calm evenings", explain: "How it speaks." }] };

async function planning({ status = "🟡 Draft" } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "loxper-asks-"))), folder = askFolder(root); made.push(root, roomOf(folder), roomOf(join(root, "docs", "design", "studio")));
  put(root, "docs/plan/PLAN.md", `# Plan: Stalls\n\n**Status:** ${status}\n`); for (const id of ["M01", "M02"]) { put(root, `docs/plan/${id}_x/MILESTONE.md`, `# ${id} — Part\n\n**Status:** 🟡 Draft\n\n## Goal\nIt works.\n`); if (status !== "🟡 Draft") put(root, `docs/plan/${id}_x/T00${id[2]}_x.TODO.md`, `# T00${id[2]} — One\n\n## Goal\nIt works.\n`); }
  put(root, "docs/discovery/questions/brand-1.json", JSON.stringify(ROUND));
  const page = await startQuestions(root), at = page.address.slice(0, -1); servers.push(page);
  return { root, folder, at, state: () => eventsOf(at), post: poster(at), agent: (way, body) => callStudio(folder, way, body) };
}

test("the line that asks for a change is never part of the answer, also while it's being written", () => {
  assert.deepEqual(apart("Free.\nCHANGE: Take it."), { words: "Free.", change: "Take it." }); for (const half of ["C", "CHAN", "CHANGE: Ta"]) assert.equal(apart("Free.\n" + half).words, "Free.");
  assert.deepEqual(apart("I'd CHANGE: nothing here.\nReally."), { words: "I'd CHANGE: nothing here.\nReally.", change: "" });
});
test("a question gets its answer right away, with where they are, by a helper that can only read", { skip }, async () => {
  const { root, state, post } = await planning();
  assert.equal((await post("ask", { words: "x" }, "https://example.com")).code, 403); assert.match((await post("ask", { words: " " })).error, /Nothing/);
  await post("ask", { words: "Is it free? slowly", at: { round: "brand-1", question: "1" } }); const [half] = await until(async () => { const { chat } = await state(); return chat[0]?.answer && chat; }); assert.deepEqual([half.state, half.answer], ["thinking", "Yes, it's"], "word by word");
  const [item] = await until(async () => { const { chat } = await state(); return chat[0].state === "answered" && chat; }); assert.deepEqual([item.answer, item.where, item.round, item.change], ["Yes, it's free.", "1. What should it feel like?", "brand-1", ""]);
  const { args, q, cwd } = last(), after = (name) => args[args.indexOf(name) + 1]; assert.equal(cwd, root); assert.equal(after("--tools"), "Read,Grep,Glob,WebSearch,WebFetch"); assert.match(after("--disallowedTools"), /\.env/); assert.ok(args.includes("--strict-mcp-config") && !args.join(" ").includes("bypass")); assert.match(q, /a\) Quiet \(recommended\)/);
  await post("ask", { words: "And then?", at: { step: "plan" } }); await until(async () => (await state()).chat[1]?.state === "answered"); assert.match(last().q, /They: Is it free\? slowly\nYou: Yes, it's free\./, "it remembers what was said");
});
test("what they decided while asking goes to the agent only after a press, once", { skip }, async () => {
  const { state, post, agent } = await planning(); await post("ask", { words: "I want it, is it free?", at: { step: "plan" } });
  const item = await until(async () => { const { chat } = await state(); return chat[0].state === "answered" && chat[0]; }); assert.deepEqual([item.answer, item.change], ["Yes, it's free.", "Put stalls.com into the plan."]); assert.equal((await state()).talk.length, 0);
  const hears = agent("wait"); assert.equal((await post("pass", { id: item.id })).ok, true); const got = await hears; assert.deepEqual([got.words, got.about], ["Put stalls.com into the plan.", "something they decided while asking"]); assert.equal((await post("pass", { id: item.id })).code, 409);
});
test("when Claude Code can't answer, the agent that plans gets the question", { skip }, async () => {
  const { state, post, agent } = await planning(), hears = agent("wait"); await post("ask", { words: "It's broken", at: { step: "plan" } });
  const got = await hears; assert.equal(got.words, "It's broken"); await agent("done", { id: got.id, words: "Here it is." }); assert.equal((await state()).chat[0].answer, "Here it is.");
});
test("the plan is approved with a button, once, and the agent hears it as their yes", { skip }, async () => {
  const { root, post, agent } = await planning(); assert.equal((await post("yes", { plan: true }, "https://example.com")).code, 403); assert.equal((await post("yes", { milestone: "M01" })).code, 409, "a draft has no milestones to say yes to");
  const hears = agent("wait"); assert.equal((await post("yes", { plan: true })).ok, true); const got = await hears; assert.deepEqual([got.words, got.about, got.approves], ["approved", "their yes", "the plan"]); assert.match(got.next, /before the screens/); assert.equal((await post("yes", { plan: true })).code, 409, "it waits for the agent already");
  await agent("done", { id: got.id, words: "Thank you." }); put(root, "docs/plan/PLAN.md", "# Plan: Stalls\n\n**Status:** 🟡 Draft · **Yes:** 2026-12-29, before the screens\n"); assert.equal((await post("yes", { plan: true })).code, 409, "it's written down");
});
test("a milestone's tasks are approved one by one or all at once", { skip }, async () => {
  const { post, agent } = await planning({ status: "🔵 Approved" }); let hears = agent("wait"); assert.equal((await post("yes", { milestone: "M02" })).ok, true); let got = await hears; assert.equal(got.approves, "M02"); assert.match(got.next, /plan-milestone/); await agent("done", { id: got.id, words: "Good." });
  hears = agent("wait"); assert.equal((await post("yes", { milestone: "all" })).ok, true); got = await hears; assert.match(got.approves, /M01/); assert.equal((await post("yes", { milestone: "M09" })).code, 409);
});
test("the page knows that Bojan draws, that it can be looked at, and that it's confirmed", { skip }, async () => {
  const { root, state, agent } = await planning(), folder = join(root, "docs", "design", "studio"); assert.equal((await state()).design.is, "");
  await agent("draws", {}); assert.equal((await state()).design.is, "draws"); put(root, "docs/design/studio/studio.json", JSON.stringify({ name: "Stalls", flows: [{ name: "Buying", screens: [["home", "Home"]] }] })); await new Promise((ok) => setTimeout(ok, 500)); assert.equal((await state()).design.is, "draws", "a file isn't a finished design");
  mkdirSync(dirname(keyFile(folder)), { recursive: true }); writeFileSync(keyFile(folder), JSON.stringify({ port: 1, token: "x", pid: 1 })); await until(async () => (await state()).design.is === "yours"); rmSync(keyFile(folder)); assert.equal((await state()).design.is, "yours", "it stays theirs when that page is closed");
  put(root, "docs/design/style.json", JSON.stringify({ confirmed: "2026-12-29" })); await until(async () => (await state()).design.is === "yes");
});
test("Bojan answers a question by himself, and a wish for a change goes to the agent with what he said", { skip }, async () => {
  const { folder } = projectWith("sample"), studio = await startServer(folder, { quiet: true }), at = studio.address.slice(0, -1), post = poster(at), items = async () => (await eventsOf(at)).items; servers.push(studio);
  assert.deepEqual([(await eventsOf(at)).listening, (await eventsOf(at)).talks], [false, true]);
  await post("ask", { words: "What am I looking at?", where: { route: "now", screen: "What's on", name: "The seat" } }); const [one] = await until(async () => { const all = await items(); return all[0]?.state === "answered" && all; }); assert.equal(one.answer, "Yes, it's free."); assert.match(last().q, /You are Bojan[^]*They point at “The seat”[^]*on the screen “What's on”/);
  await post("ask", { words: "I want it bigger" }); const two = await until(async () => { const all = await items(); return all[1]?.state === "asked" && all[1]; }); assert.deepEqual([two.said, two.answer], ["Yes, it's free.", ""]);
  const got = await callStudio(folder, "wait"); assert.deepEqual([got.id, got.words, got.said], [two.id, "I want it bigger", "Yes, it's free."], "the question before it isn't work for anybody");
  await callStudio(folder, "done", { id: got.id, words: "Bigger now.", look: { text: 18 } }); assert.equal((await items())[1].state, "done");
});
test("what was asked while Studio closed isn't lost", () => {
  const { folder } = projectWith("sample"), never = { answer: () => new Promise(() => {}) }, requests = openRequests(folder, () => {}, never); requests.ask({ words: "Why blue?" }); assert.equal(requests.state().items[0].state, "heard");
  let got; openRequests(folder, () => {}, never).wait((item) => (got = item)); assert.equal(got.words, "Why blue?");
});
test("the design's page has nobody who listens: the agent that waits at the questions hears about it, once", { skip }, async () => {
  const { root, agent } = await planning(), { folder: from } = projectWith("sample"), folder = join(root, "docs", "design", "studio"); (await import("node:fs")).cpSync(from, folder, { recursive: true });
  const studio = await startServer(folder, { quiet: true }), at = studio.address.slice(0, -1); servers.push(studio); const hears = agent("wait");
  await poster(at)("ask", { words: "I want it bigger" }); const got = await hears; assert.deepEqual([got.about, got.words], ["the design", "I want it bigger"]); assert.match(got.next, /loxper-studio wait/);
  let again = null; agent("wait").then((g) => (again = g), () => {}); await new Promise((ok) => setTimeout(ok, 600)); assert.equal(again, null, "it isn't told twice"); assert.equal((await callStudio(folder, "wait")).words, "I want it bigger");
});
test("the board says that Bojan is still drawing, and never because of a change that was asked for", { skip }, async () => {
  const { folder } = projectWith("sample"), studio = await startServer(folder, { quiet: true }), at = studio.address.slice(0, -1), draws = async () => (await eventsOf(at)).drawing, quiet = () => new Promise((ok) => setTimeout(ok, 400)), file = join(folder, "screens", "help.tsx"), was = readFileSync(file, "utf8"); servers.push(studio);
  await quiet(); assert.equal(await draws(), false); const waits = callStudio(folder, "wait"); await poster(at)("ask", { words: "I want it bigger" }); const { id } = await waits;
  writeFileSync(file, was + "\n// one\n"); await quiet(); await callStudio(folder, "done", { id, words: "Done." }); await quiet(); assert.equal(await draws(), false, "that was the change"); await poster(at)("undo", { id }); await quiet(); assert.equal(await draws(), false, "that was the undo");
  assert.ok((await poster(at)("confirm", { changed: {} })).code === 200); await quiet(); assert.equal(await draws(), false, "that was their yes"); assert.ok(existsSync(join(folder, "ready")));
  await new Promise((ok) => setTimeout(ok, 2600)); writeFileSync(file, was + "\n// more\n"); await until(draws);
});
