// The finished screens in a real browser: every link of both apps is pressed, nothing is wider than the phone, and the board's own page
// works from the first look to a confirmed style guide. Needs LOXPER_PLAYWRIGHT=<a node_modules folder that has Playwright>
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { readApp } from "../server/app-folder.mjs";
import { addNote, readNotes } from "../server/notes.mjs";
import { startServer } from "../server/server.mjs";
import { browserOf, cleanUp, projectWith } from "./help.mjs";

const chromium = browserOf(), skip = !chromium && "set LOXPER_PLAYWRIGHT", COMPUTER = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };
let browser;
const apps = {};
before(async () => {
  if (!chromium) return;
  browser = await chromium.launch(process.env.LOXPER_CHROME ? { channel: process.env.LOXPER_CHROME } : {});
  for (const name of ["sample", "bisque"]) { const { project, folder } = projectWith(name, { workflow: true }); apps[name] = { project, folder, app: readApp(folder), studio: await startServer(folder, { quiet: true }) }; }
});
after(async () => { await browser?.close(); for (const a of Object.values(apps)) a.studio.close(); cleanUp(); });

/** Six pages at a time */
async function each(list, work) { const left = [...list], wrong = []; await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) { const one = left.shift(), said = await work(one).catch((e) => e.message.split("\n")[0]); if (said) wrong.push(`${one}: ${said}`); } })); return wrong; }
async function onPage(size, url, work) {
  const page = await browser.newPage({ viewport: size, reducedMotion: "reduce" }), errors = [];
  page.setDefaultTimeout(8000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  try { await page.goto(url); return (await work(page)) || errors[0]; } finally { await page.close(); }
}
const VALUES = { email: "nora@example.com", password: "Long-enough-12", tel: "0601234567" };

for (const name of ["sample", "bisque"]) for (const [device, size] of [["a computer", COMPUTER], ["a phone", PHONE]]) {
  test(`${name} on ${device}: every screen opens and fits`, { skip }, async () => {
    const { app, studio } = apps[name], routes = app.flows.flatMap((f) => f.screens.map(([route]) => route));
    assert.deepEqual(await each(routes, (route) => onPage(size, `${studio.address}frame/frame.html#/${route}`, async (page) => {
      await page.waitForSelector("#app > *"); await page.evaluate(() => document.fonts.ready);
      const { at, wide, words } = await page.evaluate(() => ({ at: document.body.dataset.at, wide: document.documentElement.scrollWidth - innerWidth, words: document.body.innerText.trim().length }));
      const asked = route.replace(/^loading\//, "").split("/")[0];
      return at !== asked ? `shows ${at}` : wide > 0 ? `${wide} px too wide` : words < 20 && !route.startsWith("loading/") ? "is empty" : "";
    })), []);
  });
  test(`${name} on ${device}: every link leads where its arrow says`, { skip }, async () => {
    const { app, studio } = apps[name];
    assert.deepEqual(await each(app.links.map((l) => l.join(" → ")), (line) => { const [from, sel, to] = line.split(" → "); return onPage(size, `${studio.address}frame/frame.html#/${from}`, async (page) => {
      await page.waitForSelector("#app > *");
      for (const field of await page.locator("form input:visible").all()) if (!(await field.inputValue()) && (await field.isEditable())) await field.fill(VALUES[await field.getAttribute("type")] ?? "Nora Bell");
      const press = page.locator(sel).locator("visible=true").first();
      if (!(await press.count())) return size === PHONE ? "" : "isn't there"; // on a phone some are in a menu
      await press.click();
      if (sel.includes("select-trigger")) await page.locator('[data-slot="select-item"][data-state="unchecked"]').last().click();
      return page.waitForFunction((to) => decodeURIComponent(location.hash) === "#/" + to, to, { timeout: 3000 }).then(() => "", async () => `led to ${await page.evaluate(() => location.hash)}`);
    }); }), []);
  });
}
test("the notes: a yes, a correction the designer gets as a request, and a note of one's own", { skip }, async () => {
  const { app, studio, folder } = apps.sample, note = (route, words, path) => addNote(folder, app, "designer", { route, words, path }), read = (state) => readNotes(folder).filter((n) => n.state === state);
  note("now", "No account to buy a ticket.", "[data-go='seats/bus-2045']"); note("tonight", "Sam doesn't see the money.");
  assert.equal(await onPage(COMPUTER, studio.address, async (page) => {
    await page.evaluate(() => localStorage.setItem("studio hello Stalls", "true")); await page.reload();
    await page.waitForFunction(() => window.studio?.frames?.some((f) => f.state === "ready" && f.spots), null, { timeout: 15000 });
    if ((await page.locator(".pin").count()) !== 2) return "there aren't two pins";
    await page.locator(".top [data-do=notes]").click(); await page.locator('[data-do="noteYes:n1"]').click(); await page.locator('[data-do="noteFix:n2"]').click();
    await page.locator(".notes textarea").fill("He does, for tonight."); await page.locator(".notes .fix .main").click(); await page.waitForFunction(() => !document.querySelector('[data-do^="noteYes"]'));
    await page.evaluate(() => document.querySelector('[data-do="go:now"]').click()); await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('[data-do="talk"]').click());
    await page.locator('.frame:is(.ready, :has(.shot)) .cover[aria-label^="Use: What\'s on"]').first().click({ position: { x: 120, y: 120 } }); await page.locator("form.box textarea").fill("Only on weekends."); await page.locator("form.box .keep").click(); await page.locator("form.box .says").waitFor();
  }), undefined);
  assert.equal(read("agreed")[0].id, "n1"); assert.equal(read("corrected")[0].answer, "He does, for tonight."); assert.deepEqual(read("kept").map((n) => [n.by, n.route, n.words]), [["owner", "now", "Only on weekends."]]);
});
test("the sizes: seven of them in one menu, with their pixels, by mouse and by keys", { skip }, async () => {
  assert.equal(await onPage(COMPUTER, apps.sample.studio.address, async (page) => {
    await page.evaluate(() => localStorage.setItem("studio hello Stalls", "true")); await page.reload(); await page.waitForFunction(() => window.studio?.frames);
    const now = () => page.evaluate(() => [window.studio.ui.device, document.querySelector(".size").innerText.trim(), !!document.querySelector(".menu")]);
    await page.click(".size"); const rows = await page.$$eval(".menu button", (all) => all.map((b) => `${b.querySelectorAll("svg").length} ${b.innerText.replace(/\s+/g, " ").trim()}`));
    assert.deepEqual(rows, ["1 Big desktop 1920 px", "1 Desktop 1440 px", "1 Laptop 1240 px", "1 Tablet on its side 991 px", "1 Tablet 768 px", "1 Large phone 486 px", "1 Phone 360 px", "1 All sizes Side by side"]);
    await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); assert.deepEqual(await now(), ["laptop", "1240 px", false]);
    await page.click(".size"); await page.keyboard.press("Escape"); assert.deepEqual(await now(), ["laptop", "1240 px", false]); assert.equal(await page.evaluate(() => document.activeElement.className), "size");
    await page.click(".size"); await page.mouse.click(600, 700); assert.equal((await now())[2], false, "a press outside closes it");
  }), undefined);
});
test("an email has its sizes in pixels: mail programs know no clamp", { skip }, async () => {
  assert.equal(await onPage(COMPUTER, `${apps.bisque.studio.address}frame/frame.html#/mail`, async (page) => {
    await page.waitForSelector("table h1"); const [title, ...rest] = await page.$$eval("table :is(h1, p)", (all) => all.map((el) => el.style.fontSize));
    assert.match(title, /^\d{2}px$/); assert.ok(parseInt(title) >= 24, title); for (const one of rest) assert.match(one, /^1\d(\.\d+)?px$/);
  }), undefined);
});
test("the board: it opens without mistakes, a new color is on every screen, and Confirm writes the rule", { skip }, async () => {
  const { app, studio, project, folder } = apps.sample, fresh = app.colors.find(([c]) => c !== app.look.color)[0];
  assert.equal(await onPage(COMPUTER, studio.address, async (page) => {
    await page.evaluate(() => localStorage.clear()); await page.waitForFunction(() => window.studio?.frames?.some((f) => f.state === "ready"), null, { timeout: 15000 });
    const press = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) throw new Error(`There's no ${s}`); el.click(); }, sel);
    const worn = () => page.evaluate(() => { const f = window.studio.frames.find((f) => f.state === "ready"); return getComputedStyle(f.el.querySelector("iframe").contentDocument.documentElement).getPropertyValue("--primary-deep"); }), before = await worn();
    await press(`[data-do="set:color=${fresh}"]`);
    for (let i = 0; (await worn()) === before; i++) { if (i > 30) return "the screens kept the old color"; await page.waitForTimeout(100); }
    await press('[data-do="mode:guide"]'); await page.waitForSelector("[data-do^=confirm]", { state: "attached" }); await page.waitForTimeout(800);
    await press("[data-do^=confirm]"); await page.evaluate(async () => { for (let i = 0; i < 80; i++) { if ((await (await fetch("/api/app")).json()).kept.confirmed) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error("It wasn't confirmed"); });
  }), undefined);
  const { confirmed } = JSON.parse(readFileSync(join(folder, "look.json"), "utf8")), rule = readFileSync(join(project, ".claude/rules/project/design.md"), "utf8");
  assert.equal(confirmed.color, fresh, "the new color was confirmed"); assert.ok(rule.toLowerCase().includes("how stalls looks"));
});
