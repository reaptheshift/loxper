// One Studio for an app, and its conversations in a real browser: three Bojans side by side, each seen on the screen he's changing
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { callStudio } from "../server/agent.mjs";
import { keyFile } from "../server/http.mjs";
import { startServer } from "../server/server.mjs";
import { browserOf, cleanUp, projectWith, STUDIO } from "./help.mjs";

/* The board as it is on a computer without Chrome: every screen is the real one. With pictures: pictures.test.mjs */
process.env.LOXPER_BROWSER = "no-browser-here";
const chromium = browserOf(), skip = !chromium && "set LOXPER_PLAYWRIGHT", BIN = join(STUDIO, "bin", "loxper-studio.mjs"), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
after(cleanUp);

test("one Studio for an app: a second one gives the link of the first and ends, and one that's gone doesn't stand in the way", { timeout: 60000 }, async () => {
  const { folder } = projectWith("sample"), started = [];
  const start = () => new Promise((ok, no) => { const child = spawn(process.execPath, [BIN, "--app", folder]); started.push(child); let said = ""; child.stdout.on("data", (d) => { said += d; if (/Loxper Studio: http\S+/.test(said)) ok({ child, at: said.match(/http\S+/)[0] }); }); child.on("exit", () => no(new Error(said))); });
  try {
    const first = await start(), heard = callStudio(folder, "wait");
    const second = spawnSync(process.execPath, [BIN, "--app", folder], { encoding: "utf8", timeout: 20000 });
    assert.equal(second.status, 0, second.stderr); assert.match(second.stdout, /open already/); assert.ok(second.stdout.includes(first.at), second.stdout);
    await fetch(`${first.at}api/ask`, { method: "POST", headers: { origin: first.at.slice(0, -1) }, body: JSON.stringify({ words: "Calmer" }) }); assert.equal((await heard).words, "Calmer", "the agent still hears the first one");
    /* The computer went off in the middle: the note of the first one is still there, and nobody answers */
    const key = readFileSync(keyFile(folder), "utf8"); first.child.removeAllListeners("exit"); const gone = new Promise((ok) => first.child.on("exit", ok)); first.child.kill("SIGKILL"); await gone; writeFileSync(keyFile(folder), key);
    assert.ok((await start()).at);
  } finally { for (const c of started) { c.removeAllListeners("exit"); c.kill("SIGKILL"); } }
});

test("in a browser: three conversations side by side, one that waits goes to another Bojan, and new styles start no screen again", { skip, timeout: 90000 }, async () => {
  const { folder } = projectWith("sample"), studio = await startServer(folder, { quiet: true }), got = [], wrong = []; let on = true;
  const browser = await chromium.launch({ channel: process.env.LOXPER_CHANNEL ?? "chrome" }).catch(() => chromium.launch()), page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  (async () => { while (on) try { got.push(await callStudio(folder, "wait")); } catch { return; } })();
  const send = async (chat, words) => { await page.fill(`[data-chat="${chat}"] textarea`, words); await page.keyboard.press("Enter"); }, handed = async (n) => { for (let i = 0; i < 100 && got.length < n; i++) await wait(50); assert.equal(got.length, n); };
  try {
    page.on("pageerror", (e) => wrong.push(e.message)); page.setDefaultTimeout(10000); await page.addInitScript(() => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k.startsWith("studio hello") ? "true" : get.call(this, k); }; });
    await page.goto(studio.address); await page.waitForFunction(() => window.studio?.frames.filter((f) => f.on && f.seen).every((f) => f.state === "ready")); await page.click('.tabs [data-do="talk"]');
    await send("c1", "One"); await handed(1); await send("c1", "Two"); await page.click('[data-do^="another:"]'); await handed(2); await page.click('[data-do="newChat"]'); await send("c3", "Three"); await handed(3);
    assert.deepEqual(got.map((i) => i.chat), ["c1", "c2", "c3"]); assert.equal(await page.locator("[data-chat]:visible").count(), 3); assert.equal(await page.locator('[data-do="newChat"]:visible').count(), 0, "three at most");
    /* He's seen where he works, with what he's doing */
    await callStudio(folder, "say", { id: got[1].id, words: "Quieter lines" }); appendFileSync(join(got[1].desk, "screens/help.tsx"), "\nconsole.debug(1)\n");
    await page.waitForFunction(() => window.studio.frames.find((f) => f.on && f.route === "help").el.querySelector(".at-it")?.textContent.includes("Quieter lines"));
    /* What he finished in the styles comes to every screen, and none of them starts again */
    await page.evaluate(() => { for (const f of window.studio.frames) if (f.on && f.frame?.contentWindow) f.frame.contentWindow.stayed = true; });
    appendFileSync(join(got[2].desk, "look.css"), "\nbody { outline: 7px solid rgb(1, 2, 3); }\n"); await callStudio(folder, "done", { id: got[2].id, words: "Three is done" });
    const styled = () => page.waitForFunction(() => { const open = window.studio.frames.filter((f) => f.on && f.seen && f.state === "ready"); return open.length && open.every((f) => f.frame.contentWindow.getComputedStyle(f.frame.contentDocument.body).outlineWidth === "7px"); });
    const stayed = () => page.evaluate(() => window.studio.frames.filter((f) => f.on && f.state === "ready").map((f) => !!f.frame.contentWindow.stayed)); await styled(); assert.ok((await stayed()).every(Boolean));
    /* The ones out of sight take them when somebody comes to them */
    await page.click('[data-do="everything"]'); await page.waitForFunction(() => window.studio.frames.filter((f) => f.on && f.seen).every((f) => f.state === "ready")); await styled();
    /* In a narrow window they stand behind tabs, one at a time */
    await page.setViewportSize({ width: 1100, height: 800 }); await page.waitForFunction(() => [...document.querySelectorAll("[data-chat]")].filter((e) => e.offsetWidth).length === 1);
    assert.deepEqual(wrong, []);
  } finally { on = false; await browser.close(); studio.close(); }
});
