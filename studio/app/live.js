/* One screen in use. The app stands alone, or in the edge of a tablet or a phone. Expanded, there's nothing but the app, as big as it
   really is */
import { $, actions, appear, say, small, store } from "./dom.js";
import { fly, view } from "./camera.js";
import { catchUp, frameCam, frameOf, lay } from "./frames.js";
import { app, DEVICES, frameAddress, hear, likeOf, look, onLook, redraw, tell, ui } from "./state.js";
import { wasDragged } from "./hands.js";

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
  size(); appear($(".shell", place), { transform: "scale(.96)" });
  redraw();
  frame.addEventListener("load", () => { if (!ui.talking) frame?.focus(); }, { once: true });
}
export function leave() {
  if (!ui.open) return;
  const route = ui.open, device = ui.openDevice;
  left.forEach((run) => run());
  Object.assign(ui, { open: "", expanded: false });
  place.hidden = true; place.innerHTML = ""; frame = null; view.inert = false;
  if (ui.device !== "all" && ui.device !== device) { ui.device = device; lay(); }
  catchUp(); redraw();
  const f = frameOf(route) ?? cameFrom;
  if (!f?.on) return;
  if (f !== cameFrom || !f.seen) fly(frameCam(f));
  $(".cover", f.el).focus({ preventScroll: true });
}
/* The files changed: the same page again, with a new address so nothing old is kept */
export const renewLive = () => { if (frame) frame.src = frameAddress(ui.open, `v=${Date.now()}&`); };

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
  sized.forEach((run) => run());
}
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
  if (!frame || from !== frame.contentWindow) return;
  if (m.at && m.at !== ui.open) { ui.open = m.at; redraw(); }
  if (m.ready && ui.slow) slowly();
  if (m.escape) ui.full ? fullScreen(false) : ui.expanded ? expand(false) : leave();
});
onLook(() => tell(frame, { look }));
/* A press on a screen of the board. A drag ends with a press too, and that one isn't meant */
const screenOf = (el) => el.closest(".frame")?.f;
Object.assign(actions, {
  use: (_, el) => { if (wasDragged() || ui.pointing) return; cameFrom = screenOf(el); use(cameFrom.route, cameFrom.device); },
  expand: (_, el) => { const f = screenOf(el); if (f && wasDragged()) return; if (f) { cameFrom = f; use(f.route, f.device); } expand(!ui.expanded); },
  leave, full: () => fullScreen(true), smaller: () => (ui.expanded ? expand(false) : fullScreen(false)),
  slow: () => { ui.slow = !ui.slow; store("slow", ui.slow); slowly(); redraw(); say(ui.slow ? "Every page now loads slowly, once." : "Everything is there at once."); },
});
addEventListener("resize", size);
export const zoomOfLive = () => frame.getBoundingClientRect().width / frame.offsetWidth;
