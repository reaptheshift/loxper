// Screens that aren't drawn yet and screens being changed stand on the board in gray, and a save moves only what it really changed
import assert from "node:assert/strict";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { readApp } from "../server/app-folder.mjs";
import { openChanges } from "../server/changed.mjs";
import { comingIn, drawnIn } from "../server/coming.mjs";
import { keyFile } from "../server/http.mjs";
import { startServer } from "../server/server.mjs";
import { readWall } from "../server/wall.mjs";
import { browserOf, cleanUp, projectWith } from "./help.mjs";

/* The board as it is on a computer without Chrome: every screen is the real one. With pictures: pictures.test.mjs */
process.env.LOXPER_BROWSER = "no-browser-here";
const chromium = browserOf(), skip = !chromium && "set LOXPER_PLAYWRIGHT", GRAY = (name, as = "list") => `import { Coming } from "@/components/coming"\nimport { GuestPage } from "@/pieces/bars"\nexport function ${name}() { return <GuestPage><Coming as="${as}" /></GuestPage> }\n`;
let studio, folder, project, at, heard = [], ears; const file = (name) => join(folder, "screens", name), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const until = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(40)) { const got = test(); if (got) return got; } return null; };
const post = (way, body) => fetch(`${at}/api/${way}`, { method: "POST", headers: { origin: at }, body: JSON.stringify(body) }).then((r) => r.json());
const agent = (way, body = {}) => fetch(`${at}/agent/${way}`, { method: "POST", headers: { "x-studio-key": JSON.parse(readFileSync(keyFile(folder), "utf8")).token }, body: JSON.stringify(body) }).then((r) => r.json());
before(async () => {
  ({ folder, project } = projectWith("sample")); studio = await startServer(folder, { quiet: true }); at = studio.address.slice(0, -1); ears = new AbortController();
  const reader = (await fetch(at + "/api/events", { signal: ears.signal })).body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
  (async () => { for (;;) { const { value, done } = await reader.read(); if (done) return; rest += value; const parts = rest.split("\n\n"); rest = parts.pop(); for (const p of parts) if (p.startsWith("data: ")) heard.push(JSON.parse(p.slice(6))); } })().catch(() => {});
  await wait(400);
});
after(() => { ears.abort(); studio.close(); cleanUp(); });

test("a screen with <Coming> isn't drawn yet, and only that one of its file", () => {
  const app = readApp(folder), was = readFileSync(file("help.tsx"), "utf8"); assert.deepEqual(comingIn(folder, app), []);
  assert.deepEqual(drawnIn(folder, app, "screens/help.tsx"), ["help", "lost"]);
  writeFileSync(file("help.tsx"), was.replace(/export function NotHere\(\) \{[^]*$/, 'export function NotHere() { return <GuestPage><Coming /></GuestPage> }\n').replace("import {", 'import { Coming } from "@/components/coming"\nimport {'));
  assert.deepEqual(comingIn(folder, app), ["lost"]); writeFileSync(file("help.tsx"), `/* <Coming> was here */\n${was}`); assert.deepEqual(comingIn(folder, app), [], "a note about it isn't it");
  writeFileSync(file("help.tsx"), was);
});
test("a save says which screens it changed: none, one file's, everyone who uses a piece, or all", async () => {
  await wait(900); const news = async (work, some = true) => { heard = []; work(); await until(() => heard.some((h) => (some ? h.changed : "changed" in h))); await wait(500); return heard.map((h) => h.changed).filter(Boolean); };
  assert.deepEqual(await news(() => appendFileSync(file("help.tsx"), "\n/* a note */\n"), false), [], "a note in the code changes nothing");
  const [one, ...more] = await news(() => appendFileSync(file("door.tsx"), '\nconsole.debug("one")\n')); assert.ok(one.routes.length && one.routes.every((r) => r.startsWith("door")), one.routes.join()); assert.equal(one.guide, false); assert.equal(more.length, 0);
  const [piece] = await news(() => appendFileSync(join(folder, "pieces", "ticket.tsx"), '\nconsole.debug("piece")\n')); assert.ok(piece.routes.includes("ticket")); assert.ok(!piece.routes.includes("help"));
  const [look] = await news(() => appendFileSync(join(folder, "look.css"), "\n.nothing-here { color: red; }\n")), all = readApp(folder).flows.flatMap((f) => f.screens).length; assert.deepEqual(look, { routes: [], guide: false, styles: true }, "new styles alone load nothing again"); writeFileSync(join(folder, "fonts.css"), readFileSync(join(folder, "fonts.css"), "utf8").replace("300 800", "300 700")); assert.equal((await until(() => heard.find((h) => h.changed?.guide)))?.changed.routes.length, all, "other letters are on every screen");
});
test("a file saved while another one is being built counts for both builds, and the rest stands still", () => {
  const mine = projectWith("sample").folder, app = readApp(mine), changes = openChanges(mine), add = (name) => appendFileSync(join(mine, "screens", name), "// more\n"), built = (text) => changes.built(app, { files: new Map([["/built/app.js", Buffer.from(text)]]), reach: (f) => new Set([f]) }), words = () => [...new Set(changes.take()?.routes.map((r) => r.split("/")[0]))];
  changes.begins(); built("0"); add("door.tsx"); changes.begins(); add("pay.tsx"); built("1"); assert.deepEqual(words(), ["pay", "door"]);
  changes.begins(); built("2"); assert.deepEqual(words(), ["pay"]); changes.begins(); built("2"); assert.equal(changes.take(), null);
});
test("while a screen is still to come nothing is confirmed, and planning says how many are drawn", async () => {
  const was = readFileSync(file("pay.tsx"), "utf8"); heard = []; writeFileSync(file("pay.tsx"), GRAY("Pay", "form"));
  assert.ok(await until(() => heard.some((h) => h.coming?.length))); const { coming } = heard.at(-1); assert.ok(coming.every((r) => r.startsWith("pay")));
  assert.match((await post("confirm", { changed: {} })).error, /isn't drawn yet/);
  const { design } = readWall(project); assert.equal(design.coming, coming.length); assert.ok(design.flows.some((f) => f.coming.length === 1 && f.screens.includes(f.coming[0])));
  writeFileSync(file("pay.tsx"), was); assert.ok(await until(() => heard.at(-1).coming.length === 0));
});
test("a change is made on the screen it was asked for, and on those whose files are written meanwhile", async () => {
  await wait(700); const waits = agent("wait"); await post("ask", { words: "Calmer", where: { route: "now" } }); const { id } = await waits;
  assert.deepEqual((await until(() => heard.at(-1).works.length && heard.at(-1))).works, ["now"]);
  appendFileSync(file("help.tsx"), '\nconsole.debug("two")\n'); assert.ok(await until(() => heard.at(-1).works.length === 3)); assert.deepEqual(heard.at(-1).works, ["now", "help", "lost"]);
  assert.ok(!(await agent("done", { id, words: "Calmer" })).error); assert.ok(await until(() => heard.at(-1).works.length === 0));
});
test("in a browser: nothing blinks when a file is saved, and what's still to come or being changed is gray", { skip, timeout: 90000 }, async () => {
  const browser = await chromium.launch({ channel: process.env.LOXPER_CHANNEL ?? "chrome" }).catch(() => chromium.launch()), page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), wrong = [];
  try {
    page.on("pageerror", (e) => wrong.push(e.message)); await page.addInitScript(() => { try { localStorage.setItem("studio hello Stalls", "true"); } catch { /* fine */ } });
    await page.goto(studio.address); /* with its first way in, which is a soft one */ const ready = () => page.waitForFunction(() => window.studio?.frames.filter((f) => f.on && f.seen).every((f) => f.state === "ready")); await ready(); await wait(500);
    /* Every place that had a screen in it has one that's fully seen, at every picture the browser paints */
    const look = (sel) => page.evaluate((sel) => { window.gaps = 0; window.looks = 0; const places = [...document.querySelectorAll(sel)].filter((p) => p.querySelector("iframe")); const step = () => { window.looks++; for (const p of places) if (![...p.querySelectorAll("iframe")].some((i) => getComputedStyle(i).opacity === "1")) window.gaps++; window.looking = requestAnimationFrame(step); }; step(); }, sel), looked = () => page.evaluate(() => { cancelAnimationFrame(window.looking); return [window.gaps, window.looks > 20]; });
    await look(".frame:not(.far-off) .paper"); for (let i = 0; i < 3; i++) { appendFileSync(join(folder, "look.css"), `\n.nothing-${i} { color: red; }\n`); await wait(i ? 1500 : 250); } await ready(); await wait(500); assert.deepEqual(await looked(), [0, true], "the board");
    await page.evaluate(() => window.studio.frames.find((f) => f.on && f.route === "now").el.querySelector(".cover").click()); await wait(1200); const old = await page.evaluate(() => window.studio.live().src);
    await look(".live .device"); appendFileSync(file("whats-on.tsx"), '\nconsole.debug("three")\n'); await page.waitForFunction((was) => window.studio.live().src !== was, old); await wait(500); assert.deepEqual(await looked(), [0, true], "the screen in use"); assert.equal(await page.locator(".live iframe").count(), 1);
    const same = await page.evaluate(() => window.studio.live().src); appendFileSync(file("help.tsx"), '\nconsole.debug("four")\n'); await wait(1200); assert.equal(await page.evaluate(() => window.studio.live().src), same, "another screen changed, and this one stays as they left it");
    await page.click('[data-do="leave"]');
    const waits = agent("wait"); await post("ask", { words: "Calmer", where: { route: "now" } }); const { id } = await waits;
    await page.waitForSelector(".frame.changing iframe"); const shapes = () => page.evaluate(() => window.studio.frames.find((f) => f.on && f.route === "now").frame.contentDocument.querySelectorAll(".load-shapes i").length); await wait(600); assert.ok((await shapes()) > 3);
    await agent("done", { id, words: "It's calm already", onlyWords: true }); await page.waitForFunction(() => !document.querySelector(".frame.changing")); await wait(600); assert.equal(await shapes(), 0);
    const seats = readFileSync(file("seats.tsx"), "utf8"); writeFileSync(file("seats.tsx"), GRAY("ChooseSeats", "cards")); await page.waitForSelector(".frame.coming"); await page.waitForFunction(() => window.studio.frames.find((f) => f.on && f.route.startsWith("seats")).frame?.contentDocument.querySelector("[data-coming=cards]"));
    assert.match(await page.locator(".frame.coming > p").first().innerText(), /Not drawn yet/); assert.equal(await page.locator(".list .not-yet").count(), 1);
    writeFileSync(file("seats.tsx"), seats); await page.waitForFunction(() => !document.querySelector(".frame.coming")); assert.deepEqual(wrong, []);
  } finally { await browser.close(); }
});
