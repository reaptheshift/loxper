/* Is the app still the design somebody said yes to? Every screen is opened twice, here and in the app, on the same size and with the same
   made-up data. The pictures have to be the same pixel for pixel, and the words the same word for word. A program does it, so it costs
   nothing and never gets tired of looking */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { each, openBrowser } from "./browser.mjs";
import { difference } from "./png.mjs";
import { SIZES } from "./screens.mjs";
import { startServer } from "./server.mjs";
import { STUDIO } from "./app-folder.mjs";

/* The app's page stands still the way Studio's does: no movement, no blinking, one window high. Next's own button isn't part of it */
const STILL = fs.readFileSync(path.join(STUDIO, "frame", "frame.css"), "utf8").match(/[^]*?(?=\n\.waits)/)[0].replace(/\/\*[^]*?\*\//g, "").replaceAll("#app", "body") + "\nnextjs-portal { display: none !important; }";
const PAGE = `(document.querySelector("#app") ?? document.body)`;
const quiet = (height) => `new Promise((ok) => {
  const root = document.documentElement, style = document.head.appendChild(document.createElement("style")); style.textContent = ${JSON.stringify(STILL)};
  root.classList.add("still"); root.style.setProperty("--one-window", "${height}px"); ok(true); })`;
/* Light or dark from the first moment, whatever the app opens with */
const NIGHT = (on) => `new MutationObserver((_, o) => { if (document.documentElement) { document.documentElement.classList.toggle("dark", ${on}); o.disconnect(); } }).observe(document, { childList: true })`;
const SETTLED = `document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.complete || new Promise((ok) => { i.onload = i.onerror = ok; })))).then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))`;
/* What opens over a page stands beside it, so the words are the whole body's */
const WORDS = `document.body.innerText.split("\\n").map((l) => l.replace(/\\s+/g, " ").trim()).filter(Boolean)`;

export async function compare(folder, app, look, { at, routes = [], devices = Object.keys(SIZES), dark, to }) {
  /* How a screen loads is Studio's own drawing: the app has its own */
  const all = app.flows.flatMap((f) => f.screens.map(([r]) => r)).filter((r) => !r.startsWith("loading/")), asked = routes.length ? routes : all, unknown = asked.filter((r) => !all.includes(r));
  if (unknown.length) throw new Error(`There's no screen ${unknown.join(", ")}. The screens are: ${all.join(", ")}`);
  const wrongSize = devices.find((d) => !SIZES[d]); if (wrongSize) throw new Error(`There's no device ${wrongSize}. Choose from ${Object.keys(SIZES).join(", ")}.`);
  const home = at.replace(/\/+$/, ""), pictures = to ?? path.join(os.tmpdir(), "loxper-studio-compare"), themes = dark === undefined ? [false, true] : [dark], studio = await startServer(folder, { quiet: true, agents: false });
  try {
    if (studio.problem()) throw new Error(studio.problem());
    const reached = await fetch(`${home}/design`, { signal: AbortSignal.timeout(60000) }).catch(() => null);
    if (!reached?.ok) throw new Error(`${home}/design ${reached ? `answers with ${reached.status}` : "doesn't answer"}. Start the app first (pnpm dev), and say where it is: --at http://localhost:3000`);
    const browser = await openBrowser(), found = [];
    /* The dark is only another set of colors, so it's looked at where the layout differs the most: on a computer and on a phone.
       A screen is opened once and then stands on one size after another. By day it's opened as a phone, by night as a computer */
    const sizesFor = (night) => { const list = devices.filter((d) => !night || themes.length === 1 || ["desktop", "phone"].includes(d)).sort((a, b) => SIZES[a].width - SIZES[b].width); return night ? list.reverse() : list; };
    const jobs = themes.flatMap((night) => asked.map((route) => ({ route, night, sizes: sizesFor(night) }))).filter((j) => j.sizes.length);
    try {
      await each(jobs, async ({ route, night, sizes }) => {
        const where = (device) => ({ route, size: `${SIZES[device].width}${night ? " dark" : ""}` }), under = app.under?.[route];
        const both = async (list, work) => {
          const first = SIZES[list[0]], tabs = [];
          try {
            tabs.push(await opened(browser, `${studio.address}frame/frame.html?still=${first.height}&look=${encodeURIComponent(JSON.stringify({ ...look, dark: night }))}#/${route}`, { route, night, first }));
            tabs.push(await opened(browser, `${home}/design/${route}`, { route, night, first }, true));
            for (const device of list) { const [mine, theirs] = await Promise.all(tabs.map((tab) => shot(tab, SIZES[device], under))); await work(device, mine, theirs, mine.picture.equals(theirs.picture) ? null : difference(mine.picture, theirs.picture)); }
            return tabs[1].mistakes[0];
          } finally { await Promise.all(tabs.map((t) => t.close())); }
        };
        const again = [];
        try {
          const mistake = await both(sizes, (device, mine, theirs, pixels) => { const words = wordsBetween(mine.words, theirs.words); if (words) found.push({ ...where(device), kind: "words", what: words }); if (pixels?.count) again.push(device); });
          if (mistake) found.push({ ...where(sizes[0]), kind: "mistake", what: mistake });
          /* Now and then Chrome draws one edge differently for no reason. What's really different is still different the second time */
          if (again.length) await both(again, (device, mine, theirs, pixels) => {
            if (!pixels?.count) return;
            const file = path.join(pictures, `${route.replace(/[^\w-]+/g, "_")}.${device}${night ? ".dark" : ""}`), { box, count, heights } = pixels; fs.mkdirSync(pictures, { recursive: true });
            fs.writeFileSync(`${file}.design.png`, mine.picture); fs.writeFileSync(`${file}.app.png`, theirs.picture);
            found.push({ ...where(device), kind: "picture", count, what: `${count} pixels differ${heights[0] !== heights[1] ? `, and it's ${heights[1]} px tall instead of ${heights[0]}` : ""}${box ? `, at ${box.x}, ${box.y} (${box.width} × ${box.height})` : ""}`, files: [`${file}.design.png`, `${file}.app.png`] });
          });
        } catch (e) { found.push({ ...where(sizes[0]), kind: "mistake", what: e.message }); }
      });
    } finally { await browser.close(); }
    return { looks: jobs.reduce((n, j) => n + j.sizes.length, 0), screens: asked.length, found };
  } finally { studio.close(); }
}

async function opened(browser, address, { route, night, first: size }, app) {
  const tab = await browser.tab({ ...size, dark: night, first: app ? NIGHT(night) : "" }), id = route.split("/")[0];
  try {
    await tab.go(address);
    /* The app says which screen it shows once it's awake. The first visit to a page builds it, and that takes a while */
    if (!(await tab.until(`document.body?.dataset.at === ${JSON.stringify(id)}`, app ? 60000 : 25000))) throw new Error(tab.mistakes[0] ?? "doesn't open");
    if (app) await tab.run(quiet(size.height));
    return tab;
  } catch (e) { await tab.close(); throw e; }
}
async function shot(tab, { width, height }, under) {
  /* A field that opens with the cursor in it blinks, so the cursor leaves it, in both. And both measure by the browser's window: the app knows no other */
  await tab.resize(height, width); await tab.run(`document.activeElement?.blur(); document.documentElement.style.removeProperty("--one-vh"); document.documentElement.style.setProperty("--one-window", "${height}px"); scrollTo(0, 0); ${SETTLED}`);
  const tall = under ? height : await tab.run(`Math.ceil(Math.max(${height}, ${PAGE}.getBoundingClientRect().height))`);
  if (tall !== height) { await tab.resize(tall, width); await tab.run(SETTLED); }
  const words = await tab.run(WORDS);
  return { picture: await tab.picture(null, tall, width), words };
}
/** One entry for a screen, however many sizes it differs on: whoever repairs it needs one place and one pair of pictures */
export function report(found) {
  const same = new Map(), order = ["mistake", "words", "picture"];
  for (const f of found) { const key = `${f.route}|${f.kind}|${f.kind === "picture" ? "" : f.what}`; same.set(key, [...(same.get(key) ?? []), f]); }
  const wide = (f) => parseInt(f.size) + (f.size.endsWith("dark") ? 0.5 : 0);
  return [...same.values()].sort(([a], [b]) => a.route.localeCompare(b.route) || order.indexOf(a.kind) - order.indexOf(b.kind)).map((list) => {
    const most = list.reduce((a, b) => (b.count > a.count ? b : a)), sizes = [...list].sort((a, b) => wide(b) - wide(a)).map((f) => f.size).join(", ");
    return `  - ${most.route} (${sizes}): ${most.what}${list.length > 1 && most.files ? `, on ${most.size}` : ""}${(most.files ?? []).map((f) => `\n      ${f}`).join("")}`;
  }).join("\n");
}

/* What one has and the other doesn't, in the words themselves */
function wordsBetween(design, app) {
  const left = [...app], gone = design.filter((l) => { const i = left.indexOf(l); if (i < 0) return true; left.splice(i, 1); return false; });
  if (!gone.length && !left.length) return "";
  const say = (l) => `“${l.slice(0, 90)}”`;
  return [gone.length && `the design says ${gone.slice(0, 3).map(say).join(", ")}${gone.length > 3 ? ` and ${gone.length - 3} more` : ""}`, left.length && `the app says ${left.slice(0, 3).map(say).join(", ")}${left.length > 3 ? ` and ${left.length - 3} more` : ""}`].filter(Boolean).join(", ");
}

/** Which screens still have made-up data: they, or something they bring in, ask src/design for it */
export function connected(project) {
  const src = path.join(project, "src"), seen = new Map(), read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return null; } };
  const made = (file) => {
    if (file.startsWith("design/")) return true;
    if (seen.has(file)) return seen.get(file);
    seen.set(file, false); const text = ["", ".tsx", ".ts"].map((e) => read(path.join(src, file + e))).find((t) => t !== null) ?? "";
    const yes = [...text.matchAll(/from "(@\/|\.\.?\/)([^"]+)"/g)].some(([, start, rest]) => made(start === "@/" ? rest : path.posix.join(path.posix.dirname(file), start + rest)));
    seen.set(file, yes); return yes;
  };
  const folder = path.join(src, "components", "screens"), files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith(".tsx")).map((f) => `components/screens/${f.slice(0, -4)}`) : [];
  return { all: files, waiting: files.filter((f) => { seen.clear(); return made(f); }) };
}
