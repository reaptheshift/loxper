/* One screen in use. The app stands alone, or in the edge of a tablet or a phone. Expanded, there's nothing but the app, as big as it
   really is */
import { $, actions, appear, esc, say, small, store } from "./dom.js";
import { fly, view } from "./camera.js";
import { catchUp, frameCam, frameOf, lay } from "./frames.js";
import { app, DESIGNER, DEVICES, frameAddress, hear, likeOf, look, onLook, onView, redraw, tell, ui } from "./state.js";
import { wasDragged } from "./hands.js";
import { tellThem } from "./news.js";
import { chatOf, hisName, isChanging, isComing, isWriting, onRoom, whoIsOn } from "./room.js";
import { bojanOf, robot } from "./crew.js";
import { isFine, shotOf } from "./pictures.js";

const place = $(".live");
let cameFrom = null, fading = 0;
export let frame = null;
const left = new Set();
export const onLeave = (run) => left.add(run);
const sized = new Set();
export const onSize = (run) => sized.add(run);

export function use(route, device) {
  ui.openDevice = device || (ui.device === "all" ? "desktop" : ui.device);
  left.forEach((run) => run());
  if (frame) { ui.open = route; tell(frame, { go: route }); size(); return redraw(); }
  ui.open = route; place.hidden = false; view.inert = true;
  place.innerHTML = `<div class="shell"><div class="device"><iframe title="${app.name}"></iframe></div></div>`;
  frame = $("iframe", place); frame.src = frameAddress(route);
  /* Its picture is there from the first moment, and the real one comes in over it */
  const f = frameOf(route, ui.openDevice); if (f && isFine(f) && !isChanging(route)) { const pic = new Image(); pic.className = "behind"; pic.alt = ""; pic.decoding = "sync"; pic.src = `/shot/${shotOf(f).src}`; frame.before(pic); }
  const mine = frame; frame.classList.add("first"); setTimeout(() => begin(mine), 4000);
  size(); appear($(".shell", place), { transform: "scale(.96)" });
  redraw();
  frame.addEventListener("load", () => { if (!ui.talking) frame?.focus(); }, { once: true });
}
const begin = (one) => { if (!one.classList.contains("first")) return; one.classList.remove("first"); setTimeout(() => one.parentElement?.querySelector(".behind")?.remove(), 250); };
export function leave() {
  if (!ui.open) return;
  const route = ui.open, device = ui.openDevice;
  left.forEach((run) => run());
  Object.assign(ui, { open: "", expanded: false });
  place.hidden = true; place.innerHTML = ""; frame = next = null; stale.clear(); view.inert = false;
  if (ui.device !== "all" && ui.device !== device) { ui.device = device; lay(); }
  catchUp(); redraw();
  const f = frameOf(route) ?? cameFrom;
  if (!f?.on) return;
  if (f !== cameFrom || !f.seen) fly(frameCam(f));
  $(".cover", f.el).focus({ preventScroll: true });
}
/* The screen in use is different now: it loads again behind the one they're looking at, and takes its place when it's there. Another screen that
   changed waits until they go to it, so nobody loses what they typed because of it */
const stale = new Set(); let next = null, nextIs = "";
const drop = () => { next?.remove(); next = null; };
export function renewLive(routes) {
  if (!frame) return;
  routes.forEach((r) => stale.add(r));
  if (!stale.has(ui.open)) return;
  drop(); next = frame.cloneNode(false); nextIs = ui.open; next.src = frameAddress(ui.open, `v=${Date.now()}&`); next.className = "next"; frame.after(next);
}
export const restyleLive = (stamp) => { if (!frame) return; for (const one of [frame, next]) if (one) tell(one, { styles: stamp }); };
function takeOver() {
  const old = frame, had = document.activeElement === old;
  next.contentWindow.scrollTo(0, old.contentWindow.scrollY);
  frame = next; next = null; stale.clear(); frame.className = "next here"; size();
  /* The old one is under it until the new one is painted */
  setTimeout(() => { old.remove(); if (frame?.classList.contains("here")) frame.className = ""; }, 200);
  if (had) frame.focus();
  if (ui.open !== nextIs) tell(frame, { go: ui.open });
  if (ui.slow) slowly();
}

export function size() {
  if (!frame) return;
  const { w, h } = DEVICES[ui.openDevice], phone = small.matches, bare = phone || ui.expanded || ui.full, like = likeOf(ui.openDevice), desktop = like === "desktop", EDGE = 20;
  const width = place.clientWidth, height = place.clientHeight - (phone && !ui.expanded && !ui.full ? 86 : 0), pad = bare && (desktop || phone) ? 0 : desktop ? 24 : 20, roomW = width - pad * 2, roomH = height - pad * 2;
  const shell = $(".shell", place), device = $(".device", place);
  shell.className = `shell ${like} ${pad ? "" : "bare"}`;
  if (!pad || desktop) {
    /* The size is the one they chose. Only "Desktop" with nothing around it is as wide as their own screen */
    const page = desktop ? (bare && !phone && ui.openDevice === "desktop" ? roomW : w) : phone && like === "phone" ? width : w, z = Math.min(1, roomW / page);
    shell.style.cssText = device.style.cssText = `width:${Math.min(roomW, page * z)}px;height:${roomH}px`;
    frame.style.cssText = `width:${page}px;height:${roomH / z}px;transform:scale(${z})`;
  } else {
    const whole = w + EDGE, z = Math.min(1, roomW / whole, like === "phone" && !ui.expanded ? roomH / (h + EDGE) : 9), tall = Math.min(h + EDGE, roomH / z);
    shell.style.cssText = `width:${whole * z}px;height:${tall * z}px`;
    device.style.cssText = `width:${whole}px;height:${tall}px;transform:scale(${z})`;
    frame.style.cssText = `width:${w}px;height:100%`;
  }
  const pic = $(".behind", place); if (pic) { pic.style.cssText = frame.style.cssText; pic.style.height = "auto"; pic.hidden = parseFloat(frame.style.width) !== w; }
  sized.forEach((run) => run());
}
/* He's changing this very screen: it can be used meanwhile, and the new one comes by itself */
let sign = "";
function mark() {
  const item = ui.open && isChanging(ui.open) ? whoIsOn(ui.open) : null, is = !!item || (!!ui.open && isWriting(ui.open)), chat = item?.chat ?? "c1", now = is ? `${ui.open} ${chat} ${item?.now ?? ""}` : "";
  place.classList.toggle("busy", is); if (now === sign && (!is || $(".at-live", place))) return; sign = now; $(".at-live", place)?.remove();
  if (is) place.insertAdjacentHTML("beforeend", `<div class="at-live" role="status"><span class="paints">${robot(bojanOf(chatOf(chat).place), ["work", "work2"])}</span><p><b>${hisName(chat)} is changing this screen.</b> ${esc(item?.now ?? "")}</p></div>`);
}
onRoom(mark); onView(mark);
export function expand(on) {
  if (on === ui.expanded || (on && !ui.open)) return;
  ui.expanded = on;
  redraw();
  /* The way back is one small button. It says what it is for a moment, then it steps aside */
  const exit = $(".exit"); exit.classList.remove("slim"); clearTimeout(fading);
  if (on) fading = setTimeout(() => exit.classList.add("slim"), 2600);
  size(); appear($(".shell", place), { transform: on ? "scale(.96)" : "scale(1.03)" });
  if (on) frame?.focus(); else $(".top [data-do='expand']")?.focus({ preventScroll: true });
}
export function fullScreen(on) {
  if (on === ui.full) return;
  ui.full = on; redraw();
  if (on) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  size();
  $(on ? ".exit [data-do='smaller']" : ".top [data-do='full']")?.focus({ preventScroll: true });
}
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && ui.full) fullScreen(false); });

const slowly = () => tell(frame, { slow: ui.slow });
hear((m, from) => {
  if (next && from === next.contentWindow) return void (m.ready && takeOver());
  if (!frame || from !== frame.contentWindow) return;
  if (m.at && m.at !== ui.open) { ui.open = m.at; if (next) nextIs !== m.at && drop(); redraw(); if (stale.has(m.at) && !next) renewLive([m.at]); }
  if (m.ready) begin(frame);
  if (m.ready && ui.slow) slowly();
  if (m.escape) ui.full ? fullScreen(false) : ui.expanded ? expand(false) : leave();
});
onLook(() => tell(frame, { look }));
/* A press on a screen of the board. A drag ends with a press too, and that one isn't meant */
const screenOf = (el) => el.closest(".frame")?.f;
Object.assign(actions, {
  use: (_, el) => { if (wasDragged() || ui.pointing) return; cameFrom = screenOf(el); if (isComing(cameFrom.route)) return tellThem({ title: `${DESIGNER} hasn't drawn this one yet.`, words: "It comes up here by itself." }); use(cameFrom.route, cameFrom.device); },
  expand: (_, el) => { const f = screenOf(el); if (f && wasDragged()) return; if (f) { cameFrom = f; use(f.route, f.device); } expand(!ui.expanded); },
  leave, full: () => fullScreen(true), smaller: () => (ui.expanded ? expand(false) : fullScreen(false)),
  slow: () => { ui.slow = !ui.slow; store("slow", ui.slow); slowly(); redraw(); say(ui.slow ? "Every page now loads slowly, once." : "Everything is there at once."); },
});
addEventListener("resize", size);
export const zoomOfLive = () => frame.getBoundingClientRect().width / frame.offsetWidth;
