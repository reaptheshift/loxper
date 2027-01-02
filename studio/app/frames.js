/* Every screen of the app, next to each other. From a distance each one is a picture (pictures.js). Close, or when somebody works with it, it's
   the real screen in a frame of its own, only standing still, which comes in over its picture */
import { $, esc, small, store } from "./dom.js";
import { bounds, cam, isGoing, move, onMove, onRest, view, world } from "./camera.js";
import { app, DESIGNER, DEVICES, frameAddress, hear, likeOf, links, look, onLook, tell, ui } from "./state.js";
import { bojanOf, bojanSign, robot } from "./crew.js";
import { icon } from "./icons.js";
import { colorsOf } from "/look/look.mjs";
import { chatOf, hisName, isChanging, isComing, isWriting, onRoom, whoIsOn } from "./room.js";
import { hasPictures, isArriving, isComingSoon, isDoing, isFine, isKnown, isNew, isRoom, needsLarge, dropLarge, onPictures, put, putLarge, shotOf, wantPictures, wantsLarge } from "./pictures.js";

/* How tall each screen was the last time, so nothing jumps while they load */
const heights = store("heights " + app.name) ?? {}, spotsKept = store("spots " + app.name) ?? {};
export const frames = app.flows.flatMap((flow, row) => flow.screens.flatMap(([route, name, kind]) => Object.entries(DEVICES).map(([device, d]) => ({
  flow, row, route, name, device, over: kind === "view", w: d.w, h: kind === "view" ? d.h : Math.max(d.h, heights[`${device} ${route}`] ?? 0), state: "", el: null, spots: spotsKept[`${device} ${route}`],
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
  el.innerHTML = `<p>${nameplate(f)}</p><div class="paper"></div><div class="at-it" aria-hidden="true" hidden></div><button type="button" class="cover" data-do="use" aria-label="Use: ${esc(f.name)}, ${DEVICES[f.device].name}"></button>
    <div class="acts"><button type="button" class="use" data-do="use" tabindex="-1">Use this screen</button><button type="button" data-do="expand" tabindex="-1" aria-label="Expand ${esc(f.name)}">${icon("full")}<span>Expand</span></button><button type="button" class="ask" data-do="askAbout" tabindex="-1" aria-label="Ask ${DESIGNER} about ${esc(f.name)}">${bojanSign()}<span>Ask ${DESIGNER}</span></button></div>`;
  world.append(el); stand(f);
}
/* A screen that isn't drawn yet stands there in gray, and light goes over it. One that's being changed turns into its own gray shapes, which
   the screen itself draws (frame/loading.ts), until the change is in */
function stand(f) {
  const coming = isComing(f.route), changing = isChanging(f.route), writing = isWriting(f.route), item = changing ? whoIsOn(f.route) : writing ? { chat: "c1" } : null, who = item ? `${chatOf(item.chat).place} ${hisName(item.chat)} ${item.now ?? ""}` : "";
  if (coming === f.coming && changing === f.changing && writing === f.writing && who === f.who) return;
  const same = f.who?.[0] === who[0]; Object.assign(f, { coming, changing, writing, who });
  /* He stands on the screen he's changing and says what he's doing there. Only the words change while he paints */
  const at = $(".at-it", f.el); at.hidden = !item; if (item && !(same && at.firstElementChild)) at.innerHTML = `<span class="paints">${robot(bojanOf(chatOf(item.chat).place), ["work", "work2"])}</span><p></p>`; if (item) at.lastElementChild.innerHTML = `<b>${hisName(item.chat)}</b> ${esc(item.now || "Working on it")}`;
  f.el.classList.toggle("coming", coming); f.el.classList.toggle("changing", changing); f.el.classList.toggle("writing", writing); f.el.style.setProperty("--turn", `${((f.col ?? 0) * 0.18).toFixed(2)}s`);
  f.el.firstElementChild.innerHTML = nameplate(f);
  const cover = $(".cover", f.el), size = DEVICES[f.device].name; cover.setAttribute("aria-label", coming ? `Not drawn yet: ${f.name}, ${size}` : `Use: ${f.name}, ${size}${item ? `. ${hisName(item.chat)} is changing it` : ""}`);
}
/* What came with new files is shown by the screen that loads now. The old one stays gray until then, so its old look never flashes */
onRoom((news) => { for (const f of frames) if (f.el) { const was = f.changing; stand(f); late(f, was && !f.changing && !!news.changed?.routes.includes(f.route)); if (was !== f.changing && f.state === "ready" && !(news.changed?.routes.includes(f.route) && !f.changing)) tell(f.frame, { gray: f.changing }); }  soonWatch(); });
/* It was being changed, and the new one isn't here yet: what's seen of the old one stays pale until then */
const late = (f, is) => { if (is) f.late = true; if (f.late && (f.state === "ready" || isFine(f))) f.late = false; f.el.classList.toggle("late", !!f.late); };
const FIRST = Object.keys(DEVICES)[0], nameplate = (f) => `${ui.device !== "all" || f.device === FIRST ? `<b>${esc(f.name)}</b>` : ""}${ui.device === "all" ? `<span>${DEVICES[f.device].name}, ${f.w} px</span>` : ""}${f.coming ? `<span class="not-yet">Not drawn yet</span>` : f.changing || f.writing ? `<span class="not-yet">Being changed</span>` : ""}`;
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
/* With pictures only a few are alive: the ones somebody is close to, points at or talks about, and the ones being changed */
const FEW = 12, CLOSE = 0.42, isClose = () => cam.z >= CLOSE, alive = () => (hasPictures() ? FEW : ALIVE);
const isHeld = (f) => f.wanted || [...kept].some((test) => test(f));
/* While somebody looks at a screen it only goes from the picture to the real one, and never back */
const needsReal = (f) => !hasPictures() || !!f.frame || isHeld(f) || f.changing || isClose() || !(isFine(f) || isArriving(f));
/** Runs when the real screen is there: at once, or as soon as it came in over its picture */
export function withReal(f, run) { f.wanted = true; if (f.state === "ready") return run(); (f.then ??= []).push(run); watch(); }
/* In sight, the ones in the middle first */
export const inSight = () => { const [x, y] = [(view.clientWidth / 2 - cam.x) / cam.z, (view.clientHeight / 2 - cam.y) / cam.z]; return frames.filter((f) => f.on && f.seen).sort((a, b) => far(a, x, y) - far(b, x, y)); };
export const isThere = (f) => f.state === "ready" || isFine(f);
/* After a change the screens nobody sees aren't measured again before the files have been still for a while: somebody who draws saves all the time */
const CALM = 8000;
let loading = 0, calmAt = 0, calming = 0;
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
  const w = view.clientWidth, h = view.clientHeight, pictures = hasPictures(); let waiting = [], real = 0; const fresh = [], sharp = pictures && needsLarge(cam.z);
  for (const f of frames) {
    if (!f.on) continue;
    const left = f.x * cam.z + cam.x, top = f.y * cam.z + cam.y, seen = left < w + AROUND && top < h + AROUND && left + f.w * cam.z > -AROUND && top + f.h * cam.z > -AROUND;
    if (seen) f.last = performance.now();
    if (seen !== f.seen) { f.seen = seen; f.el.classList.toggle("far-off", !seen); if (seen) freshen(f); }
    const away = Math.hypot(left + (f.w * cam.z) / 2 - w / 2, top + (f.h * cam.z) / 2 - h / 2);
    /* A little further than what's in sight, so it's there when somebody comes */
    f.near = sharp && left < w * 1.6 && top < h * 1.6 && left + f.w * cam.z > -w * 0.6 && top + f.h * cam.z > -h * 0.6;
    if (pictures && isNew(f)) fresh.push([seen ? away : away + 1e6, f, put]); else if (f.near && wantsLarge(f)) fresh.push([away, f, putLarge]);
    if (seen && f.state) real++;
    if (seen && !f.state && needsReal(f)) waiting.push([f.frame || isHeld(f) ? -1 : away, f]);
  }
  if (fresh.length) { fresh.sort((a, b) => a[0] - b[0]); for (const [, f, get] of fresh) { if (!isRoom()) break; get(f, soonWatch); } }
  if (!isKnown()) return;
  waiting.sort((a, b) => a[0] - b[0]);
  /* The real one only comes in while the board stands still. With pictures there's always something to see meanwhile */
  if (pictures) { const room = Math.max(0, FEW - real); waiting = isGoing() ? [] : waiting.filter(([away], i) => away < 0 || i < room); }
  /* With nothing else to do, the screens where arrows start say where their buttons are */
  const sized = ui.device === "all" ? wiresDevice.now : ui.device, doing = isDoing(sized);
  if (!waiting.length && !loading && !doing && !(pictures && (isGoing() || fresh.length)) && performance.now() > calmAt) {
    const next = frames.find((f) => f.on && !f.state && !f.measured && !f.asked && !isComingSoon(f) && f.device === (ui.device === "all" ? wiresDevice.now : ui.device) && spotsOf(f).length);
    if (next) { next.asked = true; next.last = performance.now(); waiting.push([0, next]); } else settle();
  }
  for (const [, f] of waiting) { if (loading >= AT_ONCE) break; load(f); }
}
let soonIs = 0;
const soonWatch = () => { soonIs ||= requestAnimationFrame(() => { soonIs = 0; watch(); }); };
/* What a picture knows about its screen: how tall it is, and where its buttons are */
onPictures((ids) => {
  const came = new Set(ids);
  for (const f of frames) { const shot = came.has(`${f.device} ${f.route}`) && shotOf(f); if (!shot) continue; if (spotsOf(f).every((sel) => shot.asked.includes(sel))) { f.measured = true; if (spotsOf(f).length && JSON.stringify(shot.spots) !== JSON.stringify(f.spots)) learn(f, { spots: shot.spots }); } if (Math.abs(shot.h - f.h) > 2 && !f.over) learn(f, { h: shot.h }); }
  soonWatch();
});
const askPictures = (again) => wantPictures(ui.device === "all" ? wiresDevice.now : ui.device, inSight(), again);
function load(f) {
  const frame = document.createElement("iframe");
  f.state = "loading"; loading++;
  frame.tabIndex = -1; frame.title = f.name; frame.setAttribute("aria-hidden", "true"); frame.src = frameAddress(f.route, `still=${DEVICES[f.device].h}&${isChanging(f.route) ? "gray&" : ""}`);
  if (f.frame) { f.was = f.frame; frame.className = "coming"; }
  f.frame = frame; f.el.querySelector(".paper").append(frame);
  f.wait = setTimeout(() => loaded(f), TOO_LONG);
}
function loaded(f) {
  if (f.state !== "loading") return;
  clearTimeout(f.wait); f.state = "ready"; f.el.classList.add("ready"); loading--;
  /* The new one comes in over the old one, which leaves only when nothing of it is seen anymore */
  if (f.was) { const { was } = f; f.was = null; f.frame.className = ""; setTimeout(() => was.remove(), 320); }
  /* It began or ended while this one was loading */
  if (f.changing !== f.frame.src.includes("&gray&")) tell(f.frame, { gray: !!f.changing });
  late(f); trim(); freshen(f); watch();
  const then = f.then ?? []; f.then = null; then.forEach((run) => run());
}
const letGo = (f) => { f.el.querySelectorAll("iframe").forEach((one) => one.remove()); f.frame = null; f.state = ""; f.old = false; f.plain = 0; f.wanted = false; f.el.classList.remove("ready"); };
function trim() {
  const most = alive(), lives = frames.filter((f) => f.state === "ready"), justAsked = (f) => f.asked && !f.measured && performance.now() - f.last < TOO_LONG;
  if (lives.length <= most) return;
  lives.filter((f) => !(f.on && f.seen) && !justAsked(f) && ![...kept].some((test) => test(f))).sort((a, b) => a.last - b.last).slice(0, lives.length - most).forEach(letGo);
}
/* These screens are different now, so they load again. The old one stays until the new one is there, also when it changes once more meanwhile */
export function renew(routes) {
  calmAt = performance.now() + CALM; clearTimeout(calming); calming = setTimeout(watch, CALM + 50);
  for (const f of frames) {
    if (!routes.includes(f.route)) continue;
    f.asked = f.measured = false;
    if (f.state === "loading") { clearTimeout(f.wait); loading--; f.frame.remove(); f.frame = f.was; f.was = null; if (!f.frame) letGo(f); }
    else if (f.state === "ready" && !(f.on && f.seen)) letGo(f);
    f.state = ""; f.old = false; f.plain = 0;
  }
  watch();
}
/* A screen that isn't in sight gets the new look when somebody comes to it */
const inFront = () => ui.open || ui.guide;
export const freshen = (f) => { if (!f.on || !f.seen || f.state !== "ready" || inFront()) return; if (f.old) { f.old = false; tell(f.frame, { look }); } if (f.plain) { tell(f.frame, { styles: f.plain }); f.plain = 0; } };
/* The styles are different and the screens are the same: they put the new ones on, without loading again */
export function restyle(stamp) { for (const f of frames) if (f.state) { f.plain = stamp; freshen(f); } }
export const catchUp = () => frames.forEach(freshen);
/* While a screen loads, its place already has the app's own color, and not a white one */
const ground = () => document.documentElement.style.setProperty("--paper-ground", colorsOf(look).background);
ground(); onLook(ground);
onLook(() => { frames.forEach((f) => { if (f.state) { f.old = true; freshen(f); } }); world.classList.toggle("night", look.dark); });

/* A screen in sight changes the board at once. What's learned about the others waits until all of them are measured, so the arrows and the
   rows move once and not a hundred times. It's remembered, and the next time everything stands right from the start */
const learned = new Map(); let growing = 0;
function learn(f, what) { learned.set(f, { ...learned.get(f), ...what }); if (f.seen) take([f]); }
const settle = () => { if (learned.size) take([...learned.keys()]); };
function take(some) {
  let grew = false;
  for (const f of some) { const { spots, h } = learned.get(f) ?? {}; learned.delete(f); if (spots) f.spots = spotsKept[`${f.device} ${f.route}`] = spots; if (h) { f.h = heights[`${f.device} ${f.route}`] = h; grew = true; } }
  again ||= grew; cancelAnimationFrame(growing);
  growing = requestAnimationFrame(() => { if (again) lay(); else laid.forEach((run) => run()); again = false; store("heights " + app.name, heights); store("spots " + app.name, spotsKept); });
}
let again = false;
hear((m, from) => {
  const f = frames.find((x) => x.frame?.contentWindow === from);
  if (!f) return;
  if (m.spots) { f.measured = true; if (JSON.stringify(m.spots) !== JSON.stringify(f.spots)) learn(f, { spots: m.spots }); }
  if (Math.abs(m.height - f.h) > 2 && !f.over) learn(f, { h: m.height });
  if (m.ready) { loaded(f); askSpots(f); }
});
onMove(watch); onRest(() => { trim(); dropLarge(frames); watch(); askPictures(); });
onLay(() => askPictures()); onLook(soonWatch); onRoom((news) => { if (news.back) askPictures(true); });
