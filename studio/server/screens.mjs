/* The finished screens in a real browser: pictures of them for whoever draws or judges, and a check that every one opens, fits, and that
   every link leads where its arrow says */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { each, openBrowser } from "./browser.mjs";
import { comingIn } from "./coming.mjs";
import { startServer } from "./server.mjs";
import { lookOf } from "../look/look.mjs";
import { DEVICES, likeOf } from "../look/sizes.mjs";

export const SIZES = Object.fromEntries(Object.entries(DEVICES).map(([id, d]) => [id, { width: d.w, height: d.h }]));
const LOADING = "loading/";
const routesOf = (app) => app.flows.flatMap((f) => f.screens.map(([route]) => route));
const wordsFor = (look) => encodeURIComponent(JSON.stringify(look));
const READY = `!!document.querySelector("#app > *") && document.fonts.ready.then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))`;

/* A slow computer gets more time. A page that already complained doesn't: it won't come */
const opened = async (tab) => (await tab.until(READY)) || (!tab.mistakes.length && (await tab.until(READY, 25000)));

/* A Studio of its own, that nobody else sees, and a browser. Both are gone afterwards */
async function withStudio(folder, work) {
  const studio = await startServer(folder, { quiet: true, agents: false });
  try {
    if (studio.problem()) throw new Error(studio.problem());
    const browser = await openBrowser();
    try { return await work(browser, studio.address); } finally { await browser.close(); }
  } finally { studio.close(); }
}

/* With `press`, the screen as it is after these buttons were pressed, one after another: a question, a menu, a message */
export function pictures(folder, app, changed, { routes, devices, dark, to, press = [] }) {
  const all = routesOf(app), asked = routes.length ? routes : all, unknown = asked.filter((r) => !all.includes(r.replace(LOADING, "")) && !all.includes(r)); // how a screen loads can always be seen
  if (unknown.length) throw new Error(`There's no screen ${unknown.join(", ")}. The screens are: ${all.join(", ")}`);
  const wrong = devices.find((d) => !SIZES[d]);
  if (wrong) throw new Error(`There's no device ${wrong}. Choose from ${Object.keys(SIZES).join(", ")}.`);
  const look = { ...changed, dark: dark ?? lookOf(app, changed).dark };
  fs.mkdirSync(to, { recursive: true });
  return withStudio(folder, async (browser, address) => {
    const jobs = devices.flatMap((device) => asked.map((route) => ({ route, device, file: path.join(to, `${route.replace(/[^\w-]+/g, "_")}.${device}${press.length ? ".pressed" : ""}${look.dark ? ".dark" : ""}.png`) })));
    await each(jobs, async (job) => {
      const size = SIZES[job.device], tab = await browser.tab({ ...size, dark: look.dark });
      try {
        await tab.go(`${address}frame/frame.html?${press.length ? "" : `still=${size.height}&`}look=${wordsFor(look)}#/${job.route}`);
        if (!(await opened(tab))) throw new Error(`${job.route} didn't open${tab.mistakes[0] ? `: ${tab.mistakes[0]}` : ""}`);
        /* Pictures that come a little later */
        await tab.until(`[...document.images].every((i) => i.complete)`, 4000);
        if (press.length) { for (const sel of press) await pressOn(tab, job.route, sel); return await tab.picture(job.file); }
        /* What opens over a page belongs to one window, however long the page behind it is */
        if (app.under?.[job.route]) return await tab.picture(job.file);
        job.tall = await tab.run(`Math.ceil(Math.max(${size.height}, document.getElementById("app").getBoundingClientRect().height))`);
        /* The window is made as tall as the page, so what's fixed to its bottom is at the bottom and not in the middle */
        await tab.resize(job.tall); await tab.run("new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))");
        await tab.picture(job.file, job.tall);
      } finally { await tab.close(); }
    });
    const sheets = asked.length > 1 && !press.length ? await each(devices, (device) => together(browser, jobs.filter((j) => j.device === device), app, path.join(to, `all.${device}${look.dark ? ".dark" : ""}.png`)), 1) : [];
    return { files: jobs.map((j) => j.file), sheets };
  });
}
/* All of them next to each other, small: whether one hand drew them is seen only this way */
async function together(browser, jobs, app, file) {
  const wide = { desktop: 460, tablet: 300, phone: 210 }[likeOf(jobs[0].device)], gap = 24, inRow = Math.max(1, Math.min(jobs.length, Math.floor((1960 - gap) / (wide + gap)))), page = file.replace(/png$/, "html");
  const names = new Map(app.flows.flatMap((f) => f.screens)), html = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:${gap}px;width:${inRow * (wide + gap) - gap}px;display:grid;grid-template-columns:repeat(${inRow},${wide}px);gap:${gap}px;align-items:start;background:#dcdcde;font:14px sans-serif}figure{margin:0}figcaption{height:22px}div{max-height:${wide * 2.3}px;overflow:hidden}img{display:block;width:100%}</style>${jobs.map((j) => `<figure><figcaption>${html(names.get(j.route) ?? "Loading")} · ${html(j.route)}</figcaption><div><img src="${pathToFileURL(j.file).href}"></div></figure>`).join("")}`);
  const width = inRow * (wide + gap) + gap, tab = await browser.tab({ width, height: 900 });
  try { await tab.go(pathToFileURL(page).href); await tab.until(`document.images.length === ${jobs.length} && [...document.images].every((i) => i.complete && i.naturalWidth)`); await tab.picture(file, await tab.run("document.documentElement.scrollHeight")); } finally { await tab.close(); fs.rmSync(page); }
  return file;
}

/* What somebody would type, so a form lets them through */
const FILL = `for (const el of document.querySelectorAll("form input, form textarea")) {
  if (!el.offsetParent || el.value || el.readOnly || el.disabled || ["checkbox", "radio", "file", "hidden"].includes(el.type)) continue;
  const value = { email: "nora@example.com", password: "Long-enough-12", tel: "0601234567", number: "2" }[el.type] ?? "Nora Bell";
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true }));
}`;
const middleOf = (sel, last) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== "hidden"; }).at(${last ? -1 : 0}); if (!el) return null; el.scrollIntoView({ block: "center", behavior: "instant" }); const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`;

async function pressOn(tab, route, sel) {
  await tab.until(`!!document.querySelector(${JSON.stringify(sel)})`, 2000);
  const spot = await tab.run(middleOf(sel));
  if (!spot) throw new Error(`There's no ${sel} to press on ${route}.`);
  await tab.press(...spot); await new Promise((ok) => setTimeout(ok, 600)); // what opens has arrived by then
}

/** Everything that's wrong, one line each. An empty list is a yes. A screen that isn't drawn yet only has to open and fit: its buttons come with it */
export const tryScreens = (folder, app, changed) => withStudio(folder, async (browser, address) => {
  const wrong = [], later = comingIn(folder, app), at = `${address}frame/frame.html?look=${wordsFor(changed)}#/`, on = (devices, list) => devices.flatMap((device) => list.map((one) => [device, one]));
  const inTab = async (device, name, route, work) => {
    const tab = await browser.tab(SIZES[device]);
    try { await tab.go(at + route); const said = (await opened(tab)) ? await work(tab) : "doesn't open"; if (said || tab.mistakes.length) wrong.push(`${name} (${device}): ${said || tab.mistakes[0]}`); }
    catch (e) { wrong.push(`${name} (${device}): ${e.message}`); } finally { await tab.close(); }
  };
  /* Every screen has to fit on every size. Where the buttons lead is the same on all of them, but on a phone some are in a menu */
  await each(on(Object.keys(SIZES), routesOf(app)), ([device, route]) => inTab(device, route, route, async (tab) => {
    const { shows, wide, words, cut } = await tab.run(`({ shows: document.body.dataset.at, wide: document.documentElement.scrollWidth - innerWidth, words: document.body.innerText.trim().length, cut: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.getAttribute("src"))[0] })`), asked = route.replace(LOADING, "").split("/")[0];
    return shows !== asked ? `app.tsx has no screen for it, it shows ${shows}` : wide > 0 ? `${wide} px wider than the window` : cut ? `the picture ${cut.slice(0, 80)} isn't there` : words < 20 && !route.startsWith(LOADING) && !later.includes(route) ? "is empty" : "";
  }));
  await each(on(["desktop", "phone"], (app.links ?? []).filter(([from]) => !later.includes(from))), ([device, [from, sel, to]]) => inTab(device, `${from} → ${to}`, from, async (tab) => {
    await tab.run(FILL);
    const spot = await tab.run(middleOf(sel));
    if (!spot) return device === "phone" ? "" : `there's no ${sel} on it`; // on a phone some are in a menu
    await tab.press(...spot);
    if (sel.includes("select-trigger")) { const choice = `[data-slot="select-item"][data-state="unchecked"]`; await tab.until(`!!document.querySelector('${choice}')`, 2000); const other = await tab.run(middleOf(choice, true)); if (other) await tab.press(...other); }
    return (await tab.until(`decodeURIComponent(location.hash) === ${JSON.stringify("#/" + to)}`, 6000)) ? "" : `the press led to ${await tab.run("location.hash")}`;
  }));
  return wrong.sort();
});
