/* Every screen of the app, next to each other. Each one is the real screen in a frame of its own, only standing still */
import { esc, small, store } from "./dom.js";
import { bounds, cam, move, onMove, onRest, view, world } from "./camera.js";
import { app, DESIGNER, DEVICES, frameAddress, hear, likeOf, links, look, onLook, tell, ui } from "./state.js";
import { bojanSign } from "./crew.js";
import { icon } from "./icons.js";

/* How tall each screen was the last time, so nothing jumps while they load */
const heights = store("heights " + app.name) ?? {};
export const frames = app.flows.flatMap((flow, row) => flow.screens.flatMap(([route, name, kind]) => Object.entries(DEVICES).map(([device, d]) => ({
  flow, row, route, name, device, over: kind === "view", w: d.w, h: kind === "view" ? d.h : Math.max(d.h, heights[`${device} ${route}`] ?? 0), state: "", el: null,
}))));
export const shown = () => frames.filter((f) => ui.device === "all" || f.device === ui.device);
export const frameOf = (route, device) => shown().find((f) => f.route === route && (!device || f.device === device));

/* ---- Where they stand ---- */

/* Between the screens there's room for the arrows: beside them, and in a strip above each row */
const ROOM = { desktop: [320, 190, 120], tablet: [260, 160, 100], phone: [190, 120, 66] }, room = (n) => ROOM[likeOf(ui.device)][n];
export const gap = () => room(0), strip = () => room(1), NAME = 330;
const label = () => room(2), INNER = 180, BETWEEN = 200;
export const headHeight = () => NAME + strip() + label();
export const rows = app.flows.map((flow) => ({ flow, y: 0 }));
export let columns = [];
const names = app.flows.map((flow) => { const el = document.createElement("div"); el.className = "flow-name"; el.innerHTML = `<h2>${esc(flow.name)}</h2><p>${esc(flow.say)}</p>`; world.append(el); return el; });
const laid = new Set();
export const onLay = (run) => laid.add(run);

export function lay() {
  const { device } = ui, side = gap(), w = DEVICES[device]?.w ?? DEVICES.desktop.w, steady = nearest(), was = steady && [steady.x, steady.y];
  let y = 0, widest = 0;
  columns = []; frames.forEach((f) => (f.on = false));
  rows.forEach((row, i) => {
    const mine = shown().filter((f) => f.row === i);
    let x = side, before = side, tall = 0;
    names[i].style.cssText = `--w:${w}px;transform:translate(${side}px,${y}px)`;
    row.y = y; y += headHeight();
    mine.forEach((f, j) => {
      if (!f.el) make(f);
      const next = mine[j + 1], together = device === "all" && next?.route === f.route;
      Object.assign(f, { on: true, x, y, col: j });
      columns[j] = [x, before];
      f.el.style.cssText = `width:${f.w}px;height:${f.h}px;transform:translate(${x}px,${y}px)`;
      before = together ? INNER : side; x += f.w + before; tall = Math.max(tall, f.h);
      if (!next && !columns[j + 1]) columns[j + 1] = [x, before];
    });
    y += tall + BETWEEN; widest = Math.max(widest, x);
  });
  for (const f of frames) if (f.el) f.el.hidden = !f.on;
  Object.assign(bounds, { w: widest, h: y - BETWEEN });
  /* What somebody is looking at stays in its place when something above it grew */
  if (steady?.on && was[1] !== undefined) move({ z: cam.z, x: cam.x + (was[0] - steady.x) * cam.z, y: cam.y + (was[1] - steady.y) * cam.z });
  laid.forEach((run) => run()); watch();
}
const nearest = () => { const [x, y] = [(view.clientWidth / 2 - cam.x) / cam.z, (view.clientHeight / 2 - cam.y) / cam.z]; return frames.filter((f) => f.on).sort((a, b) => far(a, x, y) - far(b, x, y))[0]; };
const far = (f, x, y) => Math.hypot(Math.max(f.x - x, 0, x - f.x - f.w), Math.max(f.y - y, 0, y - f.y - f.h));

function make(f) {
  const el = (f.el = document.createElement("div"));
  el.className = `frame ${f.device}`; el.f = f;
  el.innerHTML = `<p>${nameplate(f)}</p><div class="paper"></div><button type="button" class="cover" data-do="use" aria-label="Use: ${esc(f.name)}, ${DEVICES[f.device].name}"></button>
    <div class="acts"><button type="button" class="use" data-do="use" tabindex="-1">Use this screen</button><button type="button" data-do="expand" tabindex="-1" aria-label="Expand ${esc(f.name)}">${icon("full")}<span>Expand</span></button><button type="button" class="ask" data-do="askAbout" tabindex="-1" aria-label="Ask ${DESIGNER} about ${esc(f.name)}">${bojanSign()}<span>Ask ${DESIGNER}</span></button></div>`;
  world.append(el);
}
const FIRST = Object.keys(DEVICES)[0], nameplate = (f) => `${ui.device !== "all" || f.device === FIRST ? `<b>${esc(f.name)}</b>` : ""}${ui.device === "all" ? `<span>${DEVICES[f.device].name}, ${f.w} px</span>` : ""}`;
export const relabel = () => frames.forEach((f) => { if (f.el) f.el.firstElementChild.innerHTML = nameplate(f); });

/* ---- Where to look from ---- */
export function flowCam(row) {
  const w = view.clientWidth, head = headHeight(), phone = small.matches, { device } = ui;
  const like = likeOf(device), one = DEVICES[device]?.w, sizes = Object.values(DEVICES);
  /* In sight at first: two screens of a computer, three of a tablet, four of a phone. With all sizes, one screen on every one of them */
  const wide = device === "all" ? sizes.reduce((sum, d) => sum + d.w, (sizes.length - 1) * INNER) : { desktop: one * 2 + 320, tablet: one * 3 + 520, phone: phone ? one * 1.6 : one * 4 + 570 }[like];
  const z = Math.min(0.8, (w - (phone ? 56 : 120)) / wide), over = Math.min(head * z, (strip() + label()) * z + (phone ? 96 : { phone: 112, tablet: 80, desktop: 62 }[like]));
  return { z, x: (phone ? 28 : 72) - gap() * z, y: 20 - (row.y + head) * z + over };
}
export function frameCam(f) {
  const w = view.clientWidth, h = view.clientHeight, z = Math.min(0.9, (w - 90) / f.w, Math.max((h - 150) / f.h, (h - 150) / (DEVICES[f.device].h * 1.25)));
  return { z, x: (w - f.w * z) / 2 - f.x * z, y: Math.max(76, (h - f.h * z) / 2) - f.y * z };
}
/* Close enough to press its parts, with room for the box beside it */
export function askCam(f) {
  const w = view.clientWidth - 420, h = view.clientHeight - 60, z = Math.min(0.9, w / f.w, h / Math.min(f.h, DEVICES[f.device].h));
  return { z, x: 28 + Math.max(0, (w - f.w * z) / 2) - f.x * z, y: 48 - f.y * z };
}
export const rowInSight = () => rows.findLast((r) => r.y * cam.z + cam.y < view.clientHeight * 0.45) ?? rows[0];

/* ---- Only what's in sight is drawn ---- */

/* So many load at the same time, and so many stay alive. The ones nobody has seen for the longest are let go */
const AT_ONCE = 3, ALIVE = 40, AROUND = 200, TOO_LONG = 4000;
let loading = 0;
const kept = new Set();
/* What must not be let go: the screen somebody is talking about */
export const keepAlive = (test) => kept.add(test);
export const wiresDevice = { now: "desktop" };
/* What has to be measured on a screen: the buttons its arrows start from, and whatever else signs up (notes.js) */
const alsoMeasured = new Set();
export const measureToo = (parts) => alsoMeasured.add(parts);
const spotsOf = (f) => [...links.filter(([from]) => from === f.route).map(([, sel]) => sel), ...[...alsoMeasured].flatMap((parts) => parts(f))];
const askSpots = (f) => { const spots = spotsOf(f); if (spots.length) tell(f.frame, { spots }); };
export const remeasure = () => { for (const f of frames) if (f.state === "ready") askSpots(f); laid.forEach((run) => run()); };

export function watch() {
  const w = view.clientWidth, h = view.clientHeight, waiting = [];
  for (const f of frames) {
    if (!f.on) continue;
    const left = f.x * cam.z + cam.x, top = f.y * cam.z + cam.y, seen = left < w + AROUND && top < h + AROUND && left + f.w * cam.z > -AROUND && top + f.h * cam.z > -AROUND;
    if (seen) f.last = performance.now();
    if (seen !== f.seen) { f.seen = seen; f.el.classList.toggle("far-off", !seen); if (seen) freshen(f); }
    if (seen && !f.state) waiting.push([Math.hypot(left + (f.w * cam.z) / 2 - w / 2, top + (f.h * cam.z) / 2 - h / 2), f]);
  }
  /* With nothing else to do, the screens where arrows start say where their buttons are */
  if (!waiting.length && !loading) {
    const next = frames.find((f) => f.on && !f.state && !f.spots && !f.asked && f.device === (ui.device === "all" ? wiresDevice.now : ui.device) && spotsOf(f).length);
    if (next) { next.asked = true; next.last = performance.now(); waiting.push([0, next]); }
  }
  waiting.sort((a, b) => a[0] - b[0]);
  for (const [, f] of waiting) { if (loading >= AT_ONCE) break; load(f); }
}
function load(f) {
  const frame = document.createElement("iframe");
  f.state = "loading"; loading++;
  frame.tabIndex = -1; frame.title = f.name; frame.setAttribute("aria-hidden", "true"); frame.src = frameAddress(f.route, `still=${DEVICES[f.device].h}&`);
  if (f.frame) { f.was = f.frame; frame.className = "coming"; }
  f.frame = frame; f.el.querySelector(".paper").append(frame);
  f.wait = setTimeout(() => loaded(f), TOO_LONG);
}
function loaded(f) {
  if (f.state !== "loading") return;
  clearTimeout(f.wait); f.state = "ready"; f.el.classList.add("ready"); loading--;
  if (f.was) { f.was.remove(); f.was = null; f.frame.className = ""; }
  trim(); freshen(f); watch();
}
const letGo = (f) => { f.frame?.remove(); f.frame = null; f.state = ""; f.old = false; f.el.classList.remove("ready"); };
function trim() {
  const alive = frames.filter((f) => f.state === "ready"), justAsked = (f) => f.asked && !f.spots && performance.now() - f.last < TOO_LONG;
  if (alive.length <= ALIVE) return;
  alive.filter((f) => !(f.on && f.seen) && !justAsked(f) && ![...kept].some((test) => test(f))).sort((a, b) => a.last - b.last).slice(0, alive.length - ALIVE).forEach(letGo);
}
/* Something in the app's files changed: every screen loads again, and the old one stays until the new one is there */
export function renew() {
  for (const f of frames) {
    if (f.state === "loading") { clearTimeout(f.wait); loading--; f.was?.remove(); f.was = null; letGo(f); }
    else if (f.state === "ready" && !(f.on && f.seen)) letGo(f);
    f.state = ""; f.old = false;
  }
  watch();
}
/* A screen that isn't in sight gets the new look when somebody comes to it */
const inFront = () => ui.open || ui.guide;
export const freshen = (f) => { if (f.old && f.on && f.seen && f.state === "ready" && !inFront()) { f.old = false; tell(f.frame, { look }); } };
export const catchUp = () => frames.forEach(freshen);
onLook(() => { frames.forEach((f) => { if (f.state) { f.old = true; freshen(f); } }); world.classList.toggle("night", look.dark); });

let growing = 0;
hear((m, from) => {
  const f = frames.find((x) => x.frame?.contentWindow === from);
  if (!f) return;
  if (m.spots) { f.spots = m.spots; laid.forEach((run) => run()); }
  if (Math.abs(m.height - f.h) > 2 && !f.over) {
    f.h = heights[`${f.device} ${f.route}`] = m.height;
    cancelAnimationFrame(growing); growing = requestAnimationFrame(() => { lay(); store("heights " + app.name, heights); });
  }
  if (m.ready) { loaded(f); askSpots(f); }
});
onMove(watch); onRest(trim);
