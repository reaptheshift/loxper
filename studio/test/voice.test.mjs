// The microphone under every place to type, on the board and beside the questions: what's said lands where it was said for. A script stands in for
// Whisper, and the browser hears its own test sound
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { readApp } from "../server/app-folder.mjs";
import { askFolder, startQuestions } from "../server/ask-server.mjs";
import { addNote } from "../server/notes.mjs";
import { roomOf } from "../server/requests.mjs";
import { startServer } from "../server/server.mjs";
import { browserOf, cleanUp, projectWith } from "./help.mjs";

const chromium = browserOf(), skip = (process.platform === "win32" && "the stand-in is a script") || (!chromium && "set LOXPER_PLAYWRIGHT"), made = [], servers = [];
let browser, board, folder;
const page = async (address) => { const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", permissions: ["microphone"] })).newPage(); p.setDefaultTimeout(6000); p.wrong = []; p.on("pageerror", (e) => p.wrong.push(e.message)); await p.addInitScript(() => localStorage.setItem("studio hello Stalls", "true")); await p.goto(address); return p; };
const onBoard = async () => { const p = await page(board.address); await p.waitForSelector(".frame:is(.ready, :has(.shot))"); return p; };
const speak = async (p, at) => { await p.click(`${at} .mic`); await p.waitForSelector(`${at} .mic.on`); await p.waitForTimeout(1300); }; // it beeps once a second
const written = (p, at) => p.waitForFunction((sel) => document.querySelector(sel)?.value, `${at} textarea`).then(() => p.inputValue(`${at} textarea`));

before(async () => {
  if (skip) return;
  const voice = realpathSync(mkdtempSync(join(tmpdir(), "loxper-voice-"))), program = join(voice, "whisper"); made.push(voice);
  writeFileSync(program, `#!${process.execPath}\nconst fs=require("fs"),a=process.argv;setTimeout(()=>fs.writeFileSync(a[a.indexOf("-of")+1]+".json",JSON.stringify({result:{language:"en"},transcription:[{text:" Make it bigger."}]})),300);`); chmodSync(program, 0o755); writeFileSync(join(voice, "model.bin"), "x");
  Object.assign(process.env, { LOXPER_VOICE: voice, LOXPER_WHISPER: program, LOXPER_VOICE_MODEL: join(voice, "model.bin") });
  folder = projectWith("sample").folder; const app = readApp(folder); for (const words of ["No account needed.", "Sold out stays visible."]) addNote(folder, app, "designer", { route: "now", words });
  board = await startServer(folder, { quiet: true }); servers.push(board);
  browser = await chromium.launch({ ...(process.env.LOXPER_CHROME && { channel: process.env.LOXPER_CHROME }), args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
});
after(async () => { await browser?.close(); servers.forEach((s) => s.close()); made.forEach((f) => rmSync(f, { recursive: true, force: true })); cleanUp(); });

test("the talk with the designer: in the panel, and in the box beside a part", { skip }, async () => {
  const p = await onBoard(); await p.click(".panel [data-do=talk]"); await speak(p, ".write"); await p.click(".write .mic.on"); assert.equal(await written(p, ".write"), "Make it bigger.");
  /* Sending in the middle of a sentence writes it down first */
  await speak(p, ".write"); await p.click(".write .send"); await p.waitForFunction(() => document.querySelector(".write textarea").value === "Make it bigger. Make it bigger."); assert.equal(await p.locator(".lines li").count(), 0); await p.fill(".write textarea", "");
  await p.locator('.frame:is(.ready, :has(.shot)) .cover[aria-label^="Use: What\'s on"]').first().click({ position: { x: 120, y: 120 } }); await speak(p, "form.box"); await p.click("form.box .mic.on"); await p.click("form.box [data-do=drop]"); assert.equal(await written(p, ".write"), "Make it bigger.", "the box was closed, so it's in the panel");
  assert.deepEqual(p.wrong, []); await p.close();
});
test("a note that isn't quite right, and a rule of one's own", { skip }, async () => {
  const p = await onBoard(); await p.click(".top [data-do=notes]"); await p.click('[data-do="noteFix:n1"]'); await speak(p, ".fix"); await p.click(".fix .mic.on"); assert.equal(await written(p, ".fix"), "Make it bigger.");
  await speak(p, ".fix"); await p.click("[data-do=noteBack]"); await p.click('[data-do="noteFix:n2"]'); await p.waitForTimeout(700); assert.equal(await p.inputValue(".fix textarea"), "", "left while it listened: it's thrown away"); assert.equal(await p.locator(".mic.on").count(), 0);
  await p.evaluate(async () => { document.querySelector("[data-do='mode:guide']").click(); (await import("/guide.js")).choose("rules"); }); await speak(p, ".new-rule"); await p.click(".new-rule .mic.on"); assert.equal(await written(p, ".new-rule"), "Make it bigger.");
  await p.click(".new-rule .main"); await p.waitForSelector('.rules li:has-text("Make it bigger.")'); assert.equal(await p.inputValue(".new-rule textarea"), ""); assert.deepEqual(p.wrong, []); await p.close();
});
test("an answer: it lands in its own question, also when they went on already", { skip }, async () => {
  const project = realpathSync(mkdtempSync(join(tmpdir(), "loxper-voice-"))); made.push(project, roomOf(askFolder(project))); mkdirSync(askFolder(project), { recursive: true });
  writeFileSync(join(askFolder(project), "start.json"), JSON.stringify({ title: "The idea", questions: [{ ask: "What is it?", example: "A box office." }, { ask: "Who is it for?", example: "Guests." }] })); const ask = await startQuestions(project); servers.push(ask);
  const p = await page(ask.address); await p.click('[data-do="start"]'); await p.fill(".question textarea", "One."); await speak(p, ".question"); await p.click('[data-do="next"]'); assert.equal(await p.textContent("h1"), "What is it?", "their sentence is written down before they go on");
  await p.waitForFunction(() => document.querySelector(".question textarea").value === "One. Make it bigger."); await speak(p, ".question"); await p.click(".question .mic.on"); await p.click('[data-do="next"]'); assert.equal(await p.textContent("h1"), "Who is it for?"); await p.waitForTimeout(900); assert.equal(await p.inputValue(".question textarea"), "");
  await p.click('[data-do="back"]'); assert.equal(await p.inputValue(".question textarea"), "One. Make it bigger. Make it bigger."); assert.deepEqual(p.wrong, []); await p.close();
});
test("on the board only the page itself may speak or ask for the microphone, and the agent is asked once", { skip }, async () => {
  const at = board.address.slice(0, -1), post = (way, headers) => fetch(`${at}/api/${way}`, { method: "POST", headers, body: "{}" });
  for (const way of ["voice", "model", "speaking"]) for (const headers of [{}, { origin: "https://example.com" }]) assert.equal((await post(way, headers)).status, 403);
  for (let i = 0; i < 2; i++) assert.equal((await post("speaking", { origin: at })).status, 200);
  const events = (await fetch(`${at}/api/events`)).body.getReader(), state = JSON.parse(new TextDecoder().decode((await events.read()).value).slice(6)); events.cancel(); assert.equal(state.items.filter((i) => i.voice).length, 1); assert.equal(state.voice.state, "ready");
});
