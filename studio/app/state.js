/* What the page knows: the app as its files describe it, the look as it is now, and what's open. Whoever draws something from it signs up
   with onLook or onView, and is called when it changes */
import { changesOf, lookOf, pickOf } from "/look/look.mjs";
import { kitOf, partsOf } from "/look/parts.mjs";
import { $, esc, store } from "./dom.js";

export { DEVICES, likeOf } from "/look/sizes.mjs";
export const DESIGNER = "Bojan";

const given = await fetch("/api/app").then((r) => r.json()).catch(() => ({ error: "Studio was closed." }));
if (given.error) {
  document.body.innerHTML = `<main class="broken"><h1>The app can't be shown yet</h1><pre>${esc(given.error)}</pre><p>As soon as it's fixed, it shows up here.</p></main>`;
  new EventSource("/api/events").onmessage = (e) => { if (!JSON.parse(e.data).problem) location.reload(); };
  throw new Error(given.error);
}
export const { app } = given;
/* Which of the parts are on a screen. It grows while screens are drawn */
export let uses = given.uses;
export const nowUses = (list) => { uses = list; };
export const kit = kitOf(app), parts = partsOf(kit), pick = pickOf(app), screens = app.flows.flatMap((f) => f.screens), links = app.links ?? [], under = app.under ?? {};
export const partOf = (id) => parts.find((p) => p.id === id), nameOf = (route) => screens.find(([r]) => r === route)?.[1] ?? "";
export const sample = given.sample;

/* ---- The look ---- */
export const look = lookOf(app, given.kept.changed);
export const changes = () => changesOf(app, look), untouched = () => !Object.keys(changes()).length;
const lookHearers = new Set();
export const onLook = (run) => lookHearers.add(run);
let keeping = 0, telling = 0;
export function change(values) {
  for (const [k, v] of Object.entries(values)) if (k in pick) look[k] = typeof pick[k] === "boolean" ? String(v) === "true" : typeof pick[k] === "number" ? +v : String(v);
  cancelAnimationFrame(telling); telling = requestAnimationFrame(() => lookHearers.forEach((run) => run()));
  clearTimeout(keeping); keeping = setTimeout(() => post("look", { changed: changes() }), 250);
}

/* The style guide was confirmed with this look. After that every change asks for a new yes */
let confirmed = given.kept.confirmed;
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
export const agreed = () => (!confirmed ? "" : same(confirmed, changes()) ? "yes" : "old");
export const agree = () => { confirmed = changes(); };

/* ---- What's open ---- */
export const ui = {
  device: matchMedia("(max-width: 860px)").matches ? "phone" : "desktop", // or "all"
  open: "", openDevice: "desktop", expanded: false, slow: store("slow") === true, // one screen in use
  guide: false, part: "", piece: "", // the style guide, and what's chosen in it
  talking: false, noting: false, pointing: false, full: false,
};
const viewHearers = new Set();
export const onView = (run) => viewHearers.add(run);
export const redraw = () => {
  const b = document.body.classList;
  b.toggle("using", !!ui.open); b.toggle("expanded", ui.expanded); b.toggle("guiding", ui.guide); b.toggle("talking", ui.talking); b.toggle("pointing", ui.pointing); b.toggle("full", ui.full);
  viewHearers.forEach((run) => run());
};

export const post = (way, data) => fetch("/api/" + way, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }).then((r) => r.json()).catch(() => ({ error: "Studio was closed. Your words are still here." }));
export const frameAddress = (route, more = "") => `/frame/frame.html?${more}look=${encodeURIComponent(JSON.stringify(changes()))}#/${route}`;
/* A message for a screen, and what a screen says */
export const tell = (frame, message) => frame?.contentWindow?.postMessage({ studio: "board", ...message }, location.origin);
export const hear = (run) => addEventListener("message", (e) => { if (e.origin === location.origin && e.data?.studio === "screen") run(e.data, e.source); });
document.title = `${app.name} in Loxper Studio`;
document.documentElement.lang = "en";
