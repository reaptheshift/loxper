/* A picture of every screen, for the board. From a distance a hundred pictures are nothing for a browser, and a hundred running pages are a lot.
   They're taken in the background with the browser that's already here, of the very pages the board would open, at the same size, and without
   loss, so a screen doesn't move when the real one takes the picture's place. Each is kept under what it was made of: a screen whose files and
   look are the same needs no new one, also after Studio was closed. Without a browser the board shows the real screens, as it did before */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { changesOf, lookOf } from "../look/look.mjs";
import { DEVICES } from "../look/sizes.mjs";
import { STUDIO } from "./app-folder.mjs";
import { findBrowser, openBrowser } from "./browser.mjs";
import { filesOf, wordOf } from "./coming.mjs";
import { readNotes } from "./notes.mjs";
import { roomOf } from "./requests.mjs";

const AT_ONCE = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 3))), IDLE = 45000, KEPT = 6000, WEEKS = 14 * 86400000;
/* Without loss, and quick to make. Only a screen full of photographs is too heavy that way, and there nobody sees the difference */
const EXACT = { format: "png", optimizeForSpeed: true }, LIGHT = { format: "webp", quality: 92 }, HEAVY = 1500000;
/* Each screen has a small one too. It's always on the board, and the large one only where somebody is near: a hundred large ones at once are a gigabyte */
const SMALL = 0.25;
const sum = (...parts) => { const h = createHash("sha256"); for (const p of parts) h.update(typeof p === "string" ? p : JSON.stringify(p)).update("\0"); return h.digest("hex").slice(0, 24); };
/* Studio itself draws in every screen, so another Studio means other pictures */
let itself = "";
const studioIs = () => (itself ||= sum(...["frame", "parts", "look", "server/bundle.mjs"].flatMap((at) => { const full = path.join(STUDIO, at); return fs.statSync(full).isFile() ? [fs.readFileSync(full, "utf8")] : fs.readdirSync(full, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort().map((f) => f + fs.readFileSync(f, "base64")); })));
/* Letters start to load when the page is laid out for the first time, so that's asked for first */
const READY = `document.getElementById("app")?.childElementCount && document.body.offsetHeight >= 0 && document.fonts.status === "loaded" && [...document.images].every((i) => i.complete)`;
const PAINTED = "new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))";
/* The same that a screen tells the board about its buttons (frame/start.tsx) */
const spotsIn = (list) => `Object.fromEntries(${JSON.stringify(list)}.flatMap((sel) => { let all = []; try { all = [...document.querySelectorAll(sel)]; } catch {} const r = all.map((el) => el.getBoundingClientRect()).find((r) => r.width && r.height); return r ? [[sel, [r.x + scrollX, r.y + scrollY, r.width, r.height]]] : []; }))`;

export function openShots(folder, { look, send }) {
  const at = path.join(roomOf(folder), "shots"), fileOf = (name) => path.join(at, name), factsOf = (key) => path.join(at, key + ".json");
  let address = "", now = null, want = null, browser = null, off = false, busy = false, closed = false, soon = 0, idle = 0, flushing = 0, calmAt = 0, said = 0, falls = 0;
  const keys = new Map(), ready = new Map(), due = new Set(), lost = new Map(), tried = new Map(), taking = new Set(); let news = { set: {}, due: [], lost: [] };
  const can = () => !off && !closed && !!findBrowser(), changedNow = () => changesOf(now.app, lookOf(now.app, look())), worn = () => JSON.stringify(changedNow()); // said the same way as the page says it

  /* ---- Which picture is the right one ---- */
  const routes = () => now.app.flows.flatMap((f) => f.screens ?? []), splitId = (id) => [id.slice(0, id.indexOf(" ")), id.slice(id.indexOf(" ") + 1)];
  function built(app, { reach }, prints) {
    const screens = filesOf(folder), filesFor = (route) => { const one = screens.get(wordOf(route)), list = one ? (one.also ?? [one.file]) : ["app.tsx"]; return [...new Set(list.flatMap((f) => [...reach(f)]))].sort(); };
    const own = new Map((app.flows.flatMap((f) => f.screens ?? [])).map(([route]) => [route, filesFor(route)])), used = new Set([...own.values()].flat());
    /* What can change any screen: the styles, the letters, pictures nobody brings in by name, and what the app says about itself */
    const { flows: _, links: __, about: ___, under: ____, ...info } = app, shared = [...prints].filter(([f]) => /\.(css|woff2)$|^app\.tsx$/.test(f) || (/\.(jpg|png|webp|svg)$/.test(f) && !used.has(f))).sort();
    now = { app, prints, own, base: sum(studioIs(), info, shared) }; calmAt = Date.now() + 1500; refresh();
  }
  const keyOf = (id, wears) => { const [device, route] = splitId(id); return sum(now.base, wears, device, route, (now.own.get(route) ?? []).map((f) => [f, now.prints.get(f)])); };
  const factsFor = (key) => { try { const facts = JSON.parse(fs.readFileSync(factsOf(key), "utf8")); const t = new Date(); for (const name of [facts.src, facts.small]) fs.utimesSync(fileOf(name), t, t); fs.utimesSync(factsOf(key), t, t); return facts; } catch { return null; } };
  function refresh() {
    if (!now || !want || !can()) return;
    const wears = worn(), known = new Set(routes().map(([r]) => r)), ids = new Set([...(DEVICES[want.all] ? [...known].map((r) => `${want.all} ${r}`) : []), ...want.first].filter((id) => { const [d, r] = splitId(id); return DEVICES[d] && known.has(r); }));
    for (const id of [...keys.keys()]) if (!ids.has(id)) { keys.delete(id); ready.delete(id); due.delete(id); }
    for (const id of ids) {
      const key = keyOf(id, wears); if (keys.get(id) === key && (ready.has(id) || due.has(id) || lost.get(id) === key)) continue;
      keys.set(id, key); ready.delete(id); due.delete(id); const facts = factsFor(key);
      if (facts) { ready.set(id, { key, ...facts }); news.set[id] = ready.get(id); } else if (lost.get(id) === key) news.lost.push(id); else { due.add(id); news.due.push(id); }
    }
    flush(); if (due.size && !busy) later(250);
  }
  /* Whoever asks again meanwhile doesn't put it off */
  const later = (ms) => { soon ||= setTimeout(() => { soon = 0; work(); }, ms); soon.unref?.(); };
  /* What's new goes out together, a few times a second and not once for every screen. It's numbered: the page asks for everything one way and hears
     the news another way, so the older of the two can come second */
  const flush = () => { flushing ||= setTimeout(() => { flushing = 0; const all = news; news = { set: {}, due: [], lost: [] }; if (closed || !now) return; for (const id of all.due) delete all.set[id]; for (const id of Object.keys(all.set)) if (!ready.has(id)) delete all.set[id]; send({ on: can(), n: ++said, look: worn(), ...all, due: all.due.filter((id) => due.has(id)) }); }, 120); flushing.unref?.(); };
  const whole = () => (now && can() ? { on: true, whole: true, n: said, look: worn(), set: Object.fromEntries(ready), due: [...due], lost: [...keys.keys()].filter((id) => lost.get(id) === keys.get(id)) } : { on: false });

  /* ---- Taking them ---- */
  const next = () => {
    const free = [...due].filter((id) => !taking.has(id)), first = want.first.find((id) => free.includes(id));
    /* Somebody who draws saves all the time: what nobody sees waits until the files are still for a moment */
    return first ?? (Date.now() < calmAt ? null : free[0]);
  };
  async function work() {
    if (busy || closed || !due.size) return;
    busy = true; clearTimeout(idle);
    try {
      if (!browser || browser.gone()) { const one = await openBrowser(); if (closed) return one.kill(); browser = one; }
      await Promise.all(Array.from({ length: AT_ONCE }, async () => { let tab = null; try { for (let id; !closed && (id = next()); ) { taking.add(id); try { tab = await take(id, tab); } finally { taking.delete(id); } } } finally { await tab?.close(); } }));
    } catch (e) { if (!closed && (!browser || browser.gone())) { browser = null; if (++falls > 2) { off = true; send({ on: false }); } } } finally {
      busy = false;
      if (!closed) { if (due.size && !off) later(Math.max(100, calmAt - Date.now())); else { idle = setTimeout(() => { const b = browser; browser = null; b?.close(); }, IDLE); idle.unref(); } }
    }
  }
  let opens = 0;
  async function take(id, tab) {
    const key = keys.get(id), [device, route] = splitId(id), size = DEVICES[device], changed = changedNow(), dark = !!lookOf(now.app, changed).dark, over = routes().find(([r]) => r === route)?.[2] === "view", light = `${device} ${dark}`;
    if (tab && tab.light !== light) { await tab.close(); tab = null; }
    try {
      tab ??= Object.assign(await browser.tab({ width: size.w, height: size.h, dark }), { light });
      const asked = [...(now.app.links ?? []).filter(([from]) => from === route).map(([, sel]) => sel), ...readNotes(folder).filter((n) => n.route === route && n.at && n.at !== "#app").map((n) => n.at)];
      if (tab.tall !== size.h) { await tab.resize(size.h); tab.tall = size.h; }
      /* Opened from the start every time, as the board does it. Going from one to the next inside the page is a little quicker, but what one
         screen changed in the app's data would be seen in the next */
      const time = ++opens; await tab.go(`${address}frame/frame.html?shot=${time}&still=${size.h}&look=${encodeURIComponent(JSON.stringify(changed))}#/${route}`);
      if (!(await tab.until(`location.search.includes("shot=${time}&") && ${READY}`, 15000))) throw new Error("It didn't open");
      await tab.run(`Promise.race([Promise.allSettled([...document.images].map((i) => i.decode())), new Promise((ok) => setTimeout(ok, 1200))]).then(() => document.fonts.ready).then(() => true)`);
      const h = over ? size.h : await tab.run(`Math.ceil(Math.max(${size.h}, document.getElementById("app").getBoundingClientRect().height))`);
      if (h !== size.h) { await tab.resize(h); tab.tall = h; }
      await tab.run(PAINTED); const spots = asked.length ? await tab.run(spotsIn(asked)) : {}; let bytes = await tab.picture(null, h, size.w, EXACT), src = key + ".png"; const small = key + "-s.png", little = await tab.picture(null, h, size.w, EXACT, SMALL);
      if (bytes.length > HEAVY) { bytes = await tab.picture(null, h, size.w, LIGHT); src = key + ".webp"; }
      /* The files or the look changed meanwhile: it may show something in between, and the right one is due already */
      if (closed || keys.get(id) !== key) return tab;
      fs.mkdirSync(at, { recursive: true, mode: 0o700 }); const facts = { src, small, h: Math.min(h, 16000), spots, asked };
      for (const [name, what] of [[small, little], [src, bytes]]) { fs.writeFileSync(fileOf(name) + ".part", what); fs.renameSync(fileOf(name) + ".part", fileOf(name)); } fs.writeFileSync(factsOf(key), JSON.stringify(facts));
      due.delete(id); ready.set(id, { key, ...facts }); news.set[id] = ready.get(id); falls = 0; flush(); return tab;
    } catch (e) {
      if (browser?.gone() ?? true) throw e;
      if (process.env.LOXPER_SHOTS) console.error(`${id}: ${e.message}`);
      /* Once more in a fresh tab. One that can't be taken then isn't tried again until something about it changes, and the board shows the real screen */
      if (keys.get(id) === key) { if (tried.get(id) !== key) tried.set(id, key); else { due.delete(id); lost.set(id, key); news.lost.push(id); flush(); } }
      await tab?.close(); return null;
    }
  }
  /* Nobody needs the ones from weeks ago */
  try { const old = fs.readdirSync(at).map((f) => [path.join(at, f), fs.statSync(path.join(at, f)).mtimeMs]).sort((a, b) => b[1] - a[1]); old.forEach(([f, t], i) => { if (i >= KEPT || Date.now() - t > WEEKS) fs.rmSync(f, { force: true }); }); } catch { /* there are none yet */ }

  return {
    built, lookChanged: () => refresh(), opened: (where) => { address = where; },
    /* A page says which size it shows all screens in, and which ones somebody looks at now. Until one does, no browser is started */
    ask({ all, first, whole: everything }) { const list = (Array.isArray(first) ? first : []).filter((id) => typeof id === "string").slice(0, 400); want = { all: typeof all === "string" ? all : "", first: list }; refresh(); return everything ? whole() : { ok: true }; },
    file(name) { const key = name.match(/^\/shot\/([a-f0-9]{24}(?:-s)?\.(?:png|webp))$/)?.[1]; try { return key && fs.readFileSync(fileOf(key)); } catch { return null; } },
    close() { closed = true; clearTimeout(soon); clearTimeout(idle); clearTimeout(flushing); browser?.kill(); browser = null; },
  };
}
