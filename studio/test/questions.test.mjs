// Planning's questions: how a round is read and saved, who may answer, how the agent hears about it, and speaking
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { SR_AND_EN } from "../app/questions/words.js";
import { askFolder, startQuestions } from "../server/ask-server.mjs";
import { asMarkdown, formatText, readRound } from "../server/questions.mjs";
import { roomOf } from "../server/requests.mjs";
import { inLatin } from "../server/voice.mjs";
import { browserOf, STUDIO } from "./help.mjs";

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), until = async (is) => { for (let i = 0; i < 60; i++) { if (await is()) return; await wait(50); } assert.fail("it never happened: " + is); };
const ROUND = { title: "The details", say: "Now how it works.", heading: "Discovery: round 1", known: ["Next.js"], questions: [
  { group: "People", ask: "Who can make an account?", options: ["Nobody", { label: "Clients may", say: "A phone number is enough" }, "Everyone"], pick: "b", why: "you said they book without one", explain: "An account keeps their things.\nWithout one it's faster." },
  { group: "People", ask: "What may the counter do?", options: ["Move a booking", "See the prices", "Cancel a day"], many: true, pick: ["a", "b"], why: "you handle the money", explain: "What they can change." },
  { group: "The day", ask: "What goes wrong on a Saturday?", example: "Two people come at ten." },
  { group: "The day", ask: "Where are the clients kept now?", options: [{ label: "In another app", words: "Which one?" }, "On paper"], explain: "So nothing is lost." },
] };
const made = []; let project, page, at, voice;
const put = (name, round) => writeFileSync(join(askFolder(project), name + ".json"), JSON.stringify(round));
const post = (way, body, headers = { origin: at }) => fetch(`${at}/api/${way}`, { method: "POST", headers, body: body instanceof Uint8Array ? body : JSON.stringify(body) }).then(async (r) => ({ code: r.status, ...(await r.json()) }));
const state = () => new Promise((ok) => { const req = http.get(at + "/api/events", (r) => r.once("data", (d) => { req.destroy(); ok(JSON.parse(String(d).slice(6))); })); req.on("error", () => {}); });
const agent = (...args) => new Promise((ok) => execFile(process.execPath, [join(STUDIO, "bin", "loxper-studio.mjs"), "ask", ...args, "--project", project], (e, out, err) => ok({ code: e?.code ?? 0, out: out.trim(), err: err.trim() })));
const listens = async (...args) => JSON.parse((await agent("wait", ...args)).out);

before(async () => {
  project = realpathSync(mkdtempSync(join(tmpdir(), "loxper-questions-"))); voice = join(project, "voice"); mkdirSync(voice); made.push(project, roomOf(askFolder(project)));
  Object.assign(process.env, { LOXPER_VOICE: voice, LOXPER_WHISPER: join(voice, "none") }); delete process.env.LOXPER_VOICE_MODEL;
  page = await startQuestions(project); at = page.address.slice(0, -1);
});
after(() => { page.close(); made.forEach((f) => rmSync(f, { recursive: true, force: true })); });

test("the format's own example is a right one, and a wrong round is explained in words", () => {
  assert.deepEqual(readRound(JSON.parse(formatText().match(/```json\n([\s\S]*?)```/)[1])).wrong, []);
  const { wrong } = readRound({ title: "x", save: "../out.md", questions: [{ ask: "a", options: ["1"], pick: "d", colour: 1 }, { ask: "", options: ["1", "2"], pick: ["a", "b"], why: "y", explain: "z" }] });
  for (const said of ["save has to be a .md file in docs/", "“colour” isn't part", "question 1: it needs 2 to 6 options", "question 1: pick is a letter", "question 1: a pick needs why", "question 1: explain is missing", "question 2: ask is missing", "question 2: more than one pick"]) assert.ok(wrong.some((w) => w.includes(said)), said);
  assert.ok(readRound([]).wrong.length && readRound({ title: "x", questions: [null] }).wrong.length);
});
test("the saved file is the one the workflow reads: ★, ← chosen, and their words word for word", () => {
  const { round } = readRound(ROUND), text = asMarkdown(round, { 1: { picks: ["b"], taken: true }, 2: { picks: [], own: true, words: "Only move them,\nnothing else" }, 3: { unsure: true }, 4: { picks: ["a"], words: "Fresha" } }, "2026-12-29");
  assert.match(text, /^# Discovery: round 1\n\n_Captured: 2026-12-29, in Studio_\n_Already decided \(not asked\): Next\.js_\n_★ taken for all of these at once, without looking at each: 1_\n\n## People\n/);
  assert.match(text, /- \(b\) Clients may ★ ← chosen\n/); assert.match(text, /← custom:\n> Only move them,\n> nothing else\n/); assert.match(text, /Saturday\?\*\*\n← doesn't know yet\n/); assert.match(text, /- \(a\) In another app ← chosen\n[^]*← and in their words:\n> Fresha\n$/);
});
test("a whole round: a mistake goes back to the agent, a question is answered, and the answers land in the project", async () => {
  assert.equal((await state()).round, null, "it waits for the first round");
  put("round-1", { title: "x", questions: [] });
  assert.match((await listens()).problem, /round-1\.json isn't shown yet:\n- questions is empty/);
  put("round-1", ROUND); await until(async () => (await state()).name === "round-1");
  const hears = listens(); await until(async () => (await state()).listening);
  await post("ask", { at: { round: "round-1", question: "1" }, words: "Do they need a password?" });
  const asked = await hears; assert.deepEqual([asked.about, asked.words], ["1. Who can make an account?", "Do they need a password?"]);
  assert.equal((await agent("done", asked.id, "No, a phone number is enough.")).code, 0); assert.equal((await state()).chat[0].answer, "No, a phone number is enough.");
  assert.match((await agent("done", asked.id, "Again")).err, /answered already/);

  assert.deepEqual((await post("send", { name: "round-1" })).missing, ["1", "2", "3", "4"], "nothing is sent half finished");
  await post("answers", { name: "round-1", answers: { 1: { picks: ["b", "c", "z"] }, 2: { picks: ["b", "a"], taken: true }, 3: { words: "Two come at ten" }, 4: { picks: [], own: true, words: "Everywhere" }, 9: { words: "not a question" } } });
  const kept = (await state()).answers; assert.deepEqual(kept[1].picks, ["b"], "one answer where one is asked for"); assert.deepEqual(kept[2].picks, ["a", "b"]); assert.equal(kept[9], undefined);
  const sent = listens(); assert.equal((await post("send", { name: "round-1" })).ok, true);
  const got = await sent; assert.equal(got.answered, "round-1"); assert.equal(got.answers[1], "b: Clients may ★"); assert.equal(got.answers[4], "Everywhere"); assert.deepEqual(got.asked, ["1: Do they need a password?"]);
  assert.match(readFileSync(join(project, got.file), "utf8"), /> Two come at ten/);
  assert.equal((await post("answers", { name: "round-1", answers: { 1: { picks: ["a"] } } })).code, 409, "what was sent stays as it was sent");

  await agent("say", "Writing the plan"); assert.deepEqual([(await state()).doing, (await state()).look], ["Writing the plan", false]);
  await agent("show", "The plan is there. Read it."); assert.deepEqual([(await state()).doing, (await state()).look], ["The plan is there. Read it.", true], "now there's something to look at");
  writeFileSync(join(project, "docs", "discovery", "mine.md"), "Mine.\n");
  put("round-2", { title: "One more", save: "docs/discovery/mine.md", questions: [{ ask: "Right?", read: [{ title: "People", list: ["Clients"] }] }] });
  await until(async () => (await state()).name === "round-2"); assert.deepEqual([(await state()).doing, (await state()).look], ["", false], "new questions end it");
  await post("answers", { name: "round-2", answers: { 1: { picks: ["a"] } } }); await post("send", { name: "round-2" });
  assert.match(readFileSync(join(project, "docs", "discovery", "mine.md"), "utf8"), /^Mine\.\n\n# One more\n[^]*← confirmed\n$/, "a file that was there is kept");
});
test("only this page may answer, and only the agent may listen", async () => {
  for (const headers of [{}, { origin: "https://example.com" }, { origin: "null" }]) for (const way of ["answers", "send", "ask", "change", "voice", "model"]) assert.equal((await post(way, {}, headers)).code, 403);
  for (const way of ["wait", "close", "done"]) assert.equal((await fetch(`${at}/agent/${way}`, { method: "POST", headers: { origin: at } })).status, 403);
  assert.equal(await new Promise((ok) => http.get({ host: "127.0.0.1", port: page.port, path: "/", headers: { host: "example.com" } }, (r) => { r.resume(); ok(r.statusCode); })), 403);
  for (const path of ["/docs/discovery/round-1.md", "/../server/voice.mjs", "/%2e%2e/package.json"]) assert.equal((await fetch(at + path)).status, 404);
});
test("speaking: what's missing is said, and what's heard is written down and thrown away", { skip: process.platform === "win32" && "the stand-in is a script" }, async () => {
  const wav = Buffer.alloc(64); wav.write("RIFF", 0); wav.write("WAVE", 8);
  assert.equal((await state()).voice.state, "no program"); assert.match((await agent("voice")).out, /whisper-cli: missing[^]*only after the owner said yes/);
  assert.match((await post("voice", wav)).error, /isn't ready/);
  const seen = join(voice, "seen"), program = join(voice, "whisper"); process.env.LOXPER_WHISPER = program;
  writeFileSync(program, `#!${process.execPath}\nconst fs=require("fs"),a=process.argv,to=a[a.indexOf("-of")+1];fs.writeFileSync(${JSON.stringify(seen)},a[a.indexOf("-f")+1]);fs.writeFileSync(to+".json",JSON.stringify({result:{language:"sr"},transcription:[{text:" Клијенти закажу"},{text:" сами. [BLANK_AUDIO]"}]}));`); chmodSync(program, 0o755);
  assert.equal((await state()).voice.state, "no model"); writeFileSync(join(voice, "ggml-large-v3-turbo-q5_0.bin"), "x"); assert.equal((await state()).voice.state, "ready");
  assert.equal((await post("voice", wav)).words, "Klijenti zakažu sami."); assert.equal(existsSync(readFileSync(seen, "utf8")), false, "the recording is gone");
  assert.match((await post("voice", new Uint8Array(100))).error, /isn't a recording/); assert.equal(inLatin("Њега Џеп љут"), "Njega Džep ljut");
});
test("the page says the same things in both languages", () => { const [en, sr] = SR_AND_EN; assert.deepEqual(Object.keys(sr), Object.keys(en)); const same = (a, b, at) => { assert.equal(typeof b, typeof a, at); if (a && typeof a === "object") { assert.deepEqual(Object.keys(b), Object.keys(a), at); for (const k in a) same(a[k], b[k], `${at}.${k}`); } }; same(en, sr, "words"); });
test("the crew's talk is there in both languages, for every place", async () => { const { TALKS } = await import("../app/questions/talks.js"), kinds = Object.values(TALKS); assert.equal(kinds.length, 2); assert.deepEqual(Object.keys(kinds[1]), Object.keys(kinds[0])); for (const lang of kinds) for (const [at, list] of Object.entries(lang)) assert.ok(list.length > 2, at); });

const chromium = browserOf();
test("in a browser: a tap stays where it is, all questions are seen with what we recommend, and it's sent", { skip: !chromium && "set LOXPER_PLAYWRIGHT" }, async () => {
  put("round-3", ROUND); await until(async () => (await state()).name === "round-3");
  const browser = await chromium.launch(process.env.LOXPER_CHROME ? { channel: process.env.LOXPER_CHROME } : {});
  try {
    const wide = await browser.newPage(); await wide.goto(at + "/"); await wide.click('[data-do="start"]');
    for (const [width, height] of [[1190, 800], [1280, 720], [1280, 844], [1440, 900], [1920, 1080]]) { await wide.setViewportSize({ width, height }); await wide.waitForTimeout(120); const [ends, starts, top] = await wide.evaluate(() => [Math.max(...[...document.querySelectorAll(".options, .foot button")].map((e) => e.getBoundingClientRect().right)), document.querySelector(".board").getBoundingClientRect().left, document.querySelector(".board").getBoundingClientRect().top]); assert.ok(starts > 0 && ends < starts && top >= 0, `${width} × ${height}: the wall beside the question covers nothing (${ends}, ${starts}, ${top})`); }
    await wide.close();
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 780 }]) {
      const p = await browser.newPage({ viewport, reducedMotion: "reduce" }), wrong = []; p.setDefaultTimeout(8000); p.on("pageerror", (e) => wrong.push(e.message)); p.on("console", (m) => m.type() === "error" && wrong.push(m.text()));
      const title = () => p.textContent("h1"), first = viewport.width > 1000, fits = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing is wider than the page");
      await p.goto(at + "/"); await p.waitForSelector("h1");
      if (first) {
        assert.equal(await title(), "The details"); await p.click('[data-do="list"]'); assert.equal(await title(), "Not answered yet"); assert.equal(await p.locator(".waiting li").count(), 4); assert.match(await p.textContent(".waiting li"), /Who can make an account\?\s*Clients may\s+you said they book without one/); assert.match(await p.textContent(".foot .main"), /Take all 2/);
        await p.click('[data-do="take:1"]'); assert.match(await p.textContent(".foot .main"), /Take our recommendation/); await p.click('[data-do="picks"]'); assert.match(await p.textContent(".foot .main"), /2 questions left/); await until(async () => { const a = (await state()).answers; return a[2]?.taken && !a[1].taken; }); await p.click('[data-do="go:0"]'); assert.match(await p.textContent(".option .ours"), /We recommend this: you said they book without one/);
        await p.click('[data-do="help"]'); assert.match(await p.textContent(".lines"), /An account keeps their things/); await p.keyboard.press("Escape"); assert.equal(await p.isHidden(".help"), true);
        await p.click('[data-do="choose:c"]'); await p.waitForTimeout(400); assert.match(await title(), /account/, "nobody is sent on from what they just chose"); await p.keyboard.press("Enter"); assert.match(await title(), /What may the counter do/);
        await p.keyboard.press("b"); await p.keyboard.press("c"); await p.keyboard.press("ArrowRight"); assert.match(await title(), /Saturday/); await p.keyboard.type("Two come"); await until(async () => (await state()).answers[3]?.words === "Two come");
      } else { assert.match(await title(), /Where are the clients/, "it goes on where they stopped"); await fits(); await p.click('[data-do="list"]'); await fits(); await p.click('[data-do="go:3"]'); await p.click('[data-do="choose:a"]'); await p.fill("textarea", "Fresha"); await p.click('[data-do="next"]'); assert.equal(await title(), "Your answers"); await p.click('[data-do="send"]'); await p.waitForFunction(() => !document.querySelector(".rows")); }
      assert.deepEqual(wrong, []); await p.close();
    }
  } finally { await browser.close(); }
  const saved = readFileSync(join(project, "docs", "discovery", "round-3.md"), "utf8"); assert.match(saved, /\(c\) Everyone ← chosen/); assert.match(saved, /> Fresha/); assert.deepEqual(readdirSync(askFolder(project)).filter((f) => f.endsWith(".new")), []);
});
test("closing it says goodbye on the page, and then says how to open it again", async () => {
  assert.equal((await agent("close", "I'm writing the plan now.")).code, 0); await wait(900);
  const later = await agent("wait"); assert.equal(later.code, 1); assert.match(later.err, /aren't open\. Open them: loxper-studio ask/);
});
