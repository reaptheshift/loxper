/* Pointing at what should change. The screen itself draws the outline around the part, because only it knows where the part is */
import { actions, small } from "./dom.js";
import { cam, fly, onRest, view } from "./camera.js";
import { askCam, frames, keepAlive, withReal } from "./frames.js";
import { isDragging, wasDragged } from "./hands.js";
import { frame as live, onLeave } from "./live.js";
import { BITS, SWATCHES } from "/look/parts.mjs";
import { asking, redrawAsk } from "./ask.js";
import { DEVICES, hear, nameOf, onLook, onView, partOf, redraw, tell, ui } from "./state.js";
import { sizeName } from "./controls.js";
import { onChoose } from "./guide.js";

keepAlive((f) => asking.target?.f === f);
const inside = (f, e) => { const v = view.getBoundingClientRect(); return [(e.clientX - v.left - cam.x) / cam.z - f.x, (e.clientY - v.top - cam.y) / cam.z - f.y]; };
const frameAt = (el) => el.closest?.(".frame")?.f;

/* ---- The part under the mouse ---- */
let soon = 0, last = null;
/* From a distance it's a picture. The real screen comes when the mouse rests on it, and then it knows its parts */
let reaching = 0;
const reach = (f) => { clearTimeout(reaching); reaching = setTimeout(() => { if (ui.pointing && last?.[0] === f) withReal(f, () => { if (ui.pointing && last?.[0] === f) { f.aimed = true; tell(f.frame, { aim: inside(f, last[1]), zoom: cam.z }); } }); }, 80); };
const stopAiming = (but) => frames.forEach((f) => { if (f.aimed && f !== but) { tell(f.frame, { aim: null }); f.aimed = false; } });
view.addEventListener("pointermove", (e) => {
  if (!ui.pointing || isDragging() || e.pointerType !== "mouse") return;
  last = [frameAt(e.target), e];
  soon ||= requestAnimationFrame(() => { soon = 0; const [f, at] = last; stopAiming(f); if (ui.pointing && f && f.state !== "ready") return reach(f); if (ui.pointing && f) { f.aimed = true; tell(f.frame, { aim: inside(f, at), zoom: cam.z }); } });
});
view.addEventListener("pointerleave", () => stopAiming());

/* ---- The part that was chosen ---- */
let from = null;
const frameOfTarget = () => (asking.target?.live ? live : asking.target?.f?.frame);
function forget() { tell(frameOfTarget(), { unpick: 1 }); Object.assign(asking, { target: null, sent: "", kept: "", unheard: false }); }
export function dropTarget() { forget(); redrawAsk(); }
const pick = (f, message) => { if (asking.target?.f && asking.target.f !== f) tell(asking.target.f.frame, { unpick: 1 }); from = f; withReal(f, () => { if (from === f) tell(f.frame, { ...message, zoom: cam.z }); }); };
view.addEventListener("click", (e) => {
  const f = ui.pointing && !wasDragged() && e.target.closest(".cover") && frameAt(e.target);
  if (f) pick(f, e.detail ? { pick: inside(f, e) } : { whole: 1 });
});
hear((m, source) => {
  if (m.stopPointing && ui.pointing) return actions.point();
  if (!m.picked) return;
  const onLive = !!live && source === live.contentWindow, f = onLive ? null : frames.find((x) => x.frame?.contentWindow === source);
  if (!onLive && !f) return;
  if (f && f !== from) return;
  const route = onLive ? ui.open : f.route;
  Object.assign(asking, { sent: "", kept: "", unheard: false, target: { f, live: onLive, route, screen: nameOf(route) || "This screen", device: DEVICES[onLive ? ui.openDevice : f.device].name, ...m.picked } });
  if (small.matches) { Object.assign(ui, { pointing: false, talking: true, noting: false }); document.body.classList.add("looking"); redraw(); }
  redrawAsk();
});
/* In the style guide what's chosen there is what's talked about */
function takePart() {
  const part = partOf(ui.part), { piece } = ui;
  if (!part) return dropTarget();
  const name = !piece ? "" : part.id === "color" ? SWATCHES.flatMap(([, list]) => list).find(([id]) => id === piece)?.[1] : part.id === "font" ? sizeName(piece) : BITS[part.id]?.[piece]?.[0];
  Object.assign(asking, { sent: "", kept: "", unheard: false, target: { part: part.id, kit: part.id, name: name ? `${part.name}: ${name}` : part.name, screen: "Everywhere in the app", text: "" } });
  redrawAsk();
}
onChoose((measured) => { if (!measured && ui.guide) takePart(); });

/* A screen that moves away or gets bigger keeps its outline the same thickness */
onRest(() => { if (asking.target?.f) tell(asking.target.f.frame, { reframe: 1, zoom: cam.z }); });
onLook(() => setTimeout(() => tell(frameOfTarget(), { reframe: 1 }), 80));
onLeave(() => { if (asking.target?.live) dropTarget(); });

let was = false, wasGuide = false;
onView(() => {
  tell(live, { pointing: ui.pointing });
  if (was && !ui.pointing) stopAiming();
  if (ui.guide !== wasGuide) { wasGuide = ui.guide; if (ui.guide) takePart(); else if (asking.target?.part) dropTarget(); }
  was = ui.pointing;
});
hear((m, source) => { if (m.ready && ui.pointing && live && source === live.contentWindow) tell(live, { pointing: true }); });
Object.assign(actions, {
  point: () => {
    ui.pointing = !ui.pointing && !ui.guide;
    if (!ui.pointing && !ui.talking) forget();
    if (small.matches) document.body.classList.toggle("looking", !ui.pointing && ui.talking);
    redraw(); redrawAsk();
  },
  askAbout: (_, el) => {
    const f = frameAt(el);
    if (!f || wasDragged()) return;
    ui.pointing = true; redraw();
    const to = askCam(f);
    if (cam.z < to.z * 0.9) fly(to);
    pick(f, { whole: 1 });
  },
  wider: () => tell(frameOfTarget(), { bigger: 1, zoom: asking.target.live ? 1 : cam.z }),
  drop: () => { dropTarget(); if (!ui.talking && ui.pointing) actions.point(); },
});
