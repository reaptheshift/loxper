// The pictures the board shows from a distance: each is taken once, only what changed is taken again, and the real screen comes in over its
// picture without moving anything
import assert from "node:assert/strict";
import { appendFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { callStudio } from "../server/agent.mjs";
import { findBrowser } from "../server/browser.mjs";
import { roomOf } from "../server/requests.mjs";
import { startServer } from "../server/server.mjs";
import { browserOf, cleanUp, projectWith } from "./help.mjs";

const chromium = browserOf(), without = !findBrowser() && "there's no Chrome, Edge or Chromium here", skip = without || (!chromium && "set LOXPER_PLAYWRIGHT"), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const open = []; after(() => { open.forEach((s) => s.close()); cleanUp(); });
async function start(app = projectWith("sample")) { const studio = await startServer(app.folder, { quiet: true }), at = studio.address.slice(0, -1); open.push(studio); return { ...app, studio, at, post: (way, body) => fetch(`${at}/api/${way}`, { method: "POST", headers: { origin: at }, body: JSON.stringify(body) }).then((r) => r.json()) }; }
const WANT = { all: "phone", first: ["phone now"], whole: true };
/* was: what there was before a save, when something has to be different now */
async function done({ post }, was) { for (const end = Date.now() + 40000; Date.now() < end; await wait(150)) { const now = await post("shots", WANT); if (!now.due.length && !(was && !others(keys(was), keys(now)).length)) return now; } throw new Error("The pictures didn't come"); }
const keys = (now) => Object.fromEntries(Object.entries(now.set).map(([id, s]) => [id, s.key])), others = (a, b) => Object.keys(a).filter((id) => a[id] !== b[id]).sort();

test("a picture is taken once, and again only when its screen or the look is different", { skip: without, timeout: 120000 }, async () => {
  const one = await start(), first = await one.post("shots", WANT); assert.ok(first.on); assert.ok(first.due.includes("phone now")); const all = await done(one); assert.deepEqual(all.lost, []); assert.equal(Object.keys(all.set).length, first.due.length);
  const { src, small, h } = all.set["phone now"]; for (const name of [src, small]) { const r = await fetch(`${one.at}/shot/${name}`); assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /^image\//); } assert.ok(h >= 800);
  for (const bad of ["../key.json", "..%2fkey.json", "nothing.png"]) assert.equal((await fetch(`${one.at}/shot/${bad}`)).status, 404);
  appendFileSync(join(one.folder, "screens/help.tsx"), '\nconsole.debug("x")\n'); const saved = await done(one, all); /* both are drawn in help.tsx */ assert.deepEqual(others(keys(all), keys(saved)), ["phone help", "phone lost"]);
  await one.post("look", { changed: { color: "#123456" } }); const green = await done(one); assert.equal(others(keys(saved), keys(green)).length, Object.keys(all.set).length);
  await one.post("look", { changed: {} }); const back = await one.post("shots", WANT); assert.deepEqual([back.due, keys(back)], [[], keys(saved)], "a look they had before is there at once");
  one.studio.close(); const again = await start(one), now = await again.post("shots", WANT); assert.deepEqual([now.due, keys(now)], [[], keys(saved)], "and so is everything when Studio opens again");
  assert.ok(readdirSync(join(roomOf(one.folder), "shots")).every((f) => !f.endsWith(".part")));
});
test("without a browser on the computer there are no pictures, and the page is told so", async () => {
  const was = process.env.LOXPER_BROWSER; process.env.LOXPER_BROWSER = "no-browser-here"; try { assert.deepEqual(await (await start()).post("shots", WANT), { on: false }); } finally { if (was === undefined) delete process.env.LOXPER_BROWSER; else process.env.LOXPER_BROWSER = was; }
});
/* Two things that made a picture differ from its screen: a list as tall as the window that scrolls by itself, on a page taller than the
   window, and a screen that says what was opened before it */
function withTraps(app) {
  const put = (file, from, to) => { const at = join(app.folder, file), text = readFileSync(at, "utf8"); assert.ok(text.includes(from), file); writeFileSync(at, text.replace(from, () => to)); };
  put("pieces/bars.tsx", "className?: string }) {\n  return (\n    <div className=\"mx-auto max-w-wide\">", "className?: string }) {\n  ((window as any).been ??= new Set()).add(location.hash)\n  return (\n    <div className=\"mx-auto max-w-wide\">");
  put("screens/help.tsx", '<PageHead title="Before you come" />', '<PageHead title="Before you come" /><div className="h-[calc(100vh-200px)] overflow-auto" ref={(el) => { if (el) el.scrollTop = 700 }}>{Array.from({ length: 40 }, (_, i) => <p key={i} className="h-12 text-h2">Row {i}, {[...((window as any).been ?? [])].filter((h) => h !== location.hash).length ? "and something was opened before" : "and nothing was opened"}</p>)}</div><div className="h-200" />');
  return app;
}
test("in a browser: pictures from a distance, and the real screen comes in over its own without a jump", { skip, timeout: 120000 }, async () => {
  const { folder, studio, post } = await start(withTraps(projectWith("sample"))), browser = await chromium.launch({ channel: process.env.LOXPER_CHANNEL ?? "chrome" }).catch(() => chromium.launch()), page = await browser.newPage({ viewport: { width: 1700, height: 1000 } }), wrong = []; page.on("pageerror", (e) => wrong.push(e.message)); page.setDefaultTimeout(20000);
  const fine = () => page.waitForFunction(() => window.studio?.hasPictures() && window.studio.frames.filter((f) => f.on).every(window.studio.isFine)), real = () => page.evaluate(() => window.studio.frames.filter((f) => f.state).map((f) => f.route));
  try {
    await page.addInitScript(() => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k.startsWith("studio hello") ? "true" : get.call(this, k); }; });
    await page.goto(studio.address); await fine(); await page.reload(); await fine(); await wait(700); assert.deepEqual(await real(), [], "from a distance nothing but pictures");
    /* The answer to "what is there" comes late, after newer news: opened for the first time, and opened again */
    await page.route("**/api/shots", async (r) => { const came = await r.fetch(); if (r.request().postDataJSON().whole) await wait(900); await r.fulfill({ response: came }); }); await page.reload(); await fine(); await wait(400); assert.deepEqual(await real(), [], "nor when the answer comes late");
    await page.evaluate(() => import("/state.js").then(({ change }) => change?.({ color: "#225588" }))); await page.reload(); await fine(); await page.unroute("**/api/shots");
    /* Over the whole board: no place is ever empty */
    assert.equal(await page.evaluate(async () => { const c = await import("/camera.js"), all = window.studio.frames.filter((f) => f.on), z = 0.3, W = c.view.clientWidth, H = c.view.clientHeight; let empty = 0; for (let y = 60; y > H - Math.max(...all.map((f) => f.y + f.h)) * z - 100; y -= 30) { c.move({ z, x: 40, y }); await new Promise((ok) => requestAnimationFrame(ok)); empty += all.filter((f) => { const l = f.x * z + c.cam.x, t = f.y * z + c.cam.y; return l < W && t < H && l + f.w * z > 0 && t + f.h * z > 0 && !f.pic && f.state !== "ready"; }).length; } return empty; }), 0);
    const tall = () => page.evaluate(() => window.studio.frameOf("help").h), before = await tall();
    for (const route of ["now", "help", "loading/tonight"]) {
      await page.evaluate(async (r) => { const c = await import("/camera.js"), f = window.studio.frameOf(r); c.stop(); c.move({ z: 1, x: 20 - f.x, y: 60 - f.y }); }, route); await page.waitForFunction((r) => { const f = window.studio.frameOf(r); return f.state === "ready" && f.large; }, route); await wait(300);
      const clip = await page.evaluate((r) => { const f = window.studio.frameOf(r), v = document.querySelector(".view").getBoundingClientRect(); f.el.style.zIndex = 99; document.querySelectorAll(".acts, .wires, .pins, .zoom, .news, .frame > p").forEach((e) => (e.style.visibility = "hidden")); const b = f.el.getBoundingClientRect(), x = Math.max(b.x, v.x), y = Math.max(b.y, v.y); return { x, y, width: Math.min(b.right, v.right) - x, height: Math.min(b.bottom, v.bottom) - y }; }, route);
      const over = await page.screenshot({ clip }); await page.evaluate((r) => window.studio.frameOf(r).el.querySelectorAll("iframe").forEach((i) => (i.style.visibility = "hidden")), route); await wait(80); const under = await page.screenshot({ clip });
      const part = await page.evaluate(async (both) => { const [a, b] = await Promise.all(both.map(async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext("2d"); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; })); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) n++; return n / (a.length / 4); }, [over.toString("base64"), under.toString("base64")]);
      assert.ok(part < 0.002, `${route}: ${(part * 100).toFixed(2)}% of the pixels are different`);
    }
    assert.ok(before > 1100); assert.equal(await tall(), before, "a list as tall as the window doesn't make its page grow");
    /* Bojan is at it: the gray shapes of that very screen, and the finished one after it. What's written without a request says so too */
    await page.evaluate(async () => { const c = await import("/camera.js"), { flowCam, rows } = await import("/frames.js"); c.move(flowCam(rows[0])); });
    const heard = callStudio(folder, "wait"); await post("ask", { words: "Calmer", where: { route: "now" } }); const item = await heard; await page.waitForFunction(() => { const f = window.studio.frameOf("now"); return f.el.matches(".changing") && f.state === "ready" && f.frame.contentDocument.querySelectorAll(".load-shapes i").length > 3 && !f.el.querySelector(".at-it").hidden; });
    const key = await page.evaluate(() => window.studio.frameOf("now").key); appendFileSync(join(item.desk, "screens/whats-on.tsx"), '\nconsole.debug("y")\n'); await callStudio(folder, "done", { id: item.id, words: "Calmer now" });
    await page.waitForFunction((was) => { const f = window.studio.frameOf("now"); return !f.el.matches(".changing, .late") && f.key !== was && window.studio.isFine(f) && !f.frame?.contentDocument.querySelector(".load-shapes:not(.gone)"); }, key);
    await wait(3100); appendFileSync(join(folder, "screens/help.tsx"), '\nconsole.debug("z")\n'); await page.waitForFunction(() => window.studio.frameOf("help").el.matches(".writing"));
    assert.deepEqual(wrong, []);
  } finally { await browser.close(); }
});
