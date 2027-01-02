/* The style guide's place: a frame like the screens, so its parts are the app's own */
import { $, $$, actions, say, small } from "./dom.js";
import { catchUp, frameCam, frameOf, watch, inSight, withReal } from "./frames.js";
import { cam, fly, move, stop, view } from "./camera.js";
import { frame as live, leave } from "./live.js";
import { tellThem } from "./news.js";
import { room } from "./room.js";
import { agree, changes, DESIGNER, frameAddress, hear, look, onLook, partOf, post, redraw, tell, ui, uses } from "./state.js";

const place = $(".guide");
let frame = null, ready = false, first = {};
/* A notification or a radio button may only show up after a press. Then there's no screen to go to */
export const isOnScreens = (id) => !!first[id];
/* What the chosen piece really looks like now: the guide measures it */
export let now = null;
const chosen = new Set();
export const onChoose = (run) => chosen.add(run);
export const tellGuide = (m) => ready && tell(frame, m);

/* A new one loads behind the one that's seen, and takes its place when it's there, at the same spot */
let next = null;
function open(again = false) {
  if (frame && !again) return;
  const made = document.createElement("iframe"); made.title = "The style guide"; made.src = frameAddress("", `guide=1&v=${again ? Date.now() : 1}&`);
  next?.remove(); next = null;
  if (frame) { next = made; made.className = "next"; } else { ready = false; frame = made; }
  place.append(made);
}
function takeOver() {
  const old = frame; next.contentWindow.scrollTo(0, old.contentWindow.scrollY);
  frame = next; next = null; frame.className = "next here"; setTimeout(() => { old.remove(); if (frame) frame.className = ""; }, 200);
}
export const renewGuide = () => { if (frame) ui.guide ? open(true) : (place.replaceChildren(), (frame = next = null)); };

export const restyleGuide = (stamp) => { for (const one of [frame, next]) if (one) tell(one, { styles: stamp }); };
export function showGuide(on) {
  if (on === ui.guide) return;
  if (ui.open) leave();
  stop();
  Object.assign(ui, { guide: on, pointing: false, noting: false }); place.hidden = !on; view.inert = on;
  if (on) open();
  redraw();
  if (!on) { move(cam); watch(); catchUp(); }
}
export function choose(part, piece = "", scroll = false) {
  Object.assign(ui, { part, piece }); now = null;
  tellGuide({ chosen: part, piece, to: scroll ? part : undefined, used: uses });
  chosen.forEach((run) => run());
}
/* Which part is on the page now, for the list */
const passing = (id) => { for (const a of $$(".list [data-part]")) { const yes = a.dataset.part === id; a.toggleAttribute("aria-current", yes); if (yes) a.scrollIntoView({ block: "nearest" }); } };

hear((m, from) => {
  const renewed = next && from === next.contentWindow;
  if (renewed && m.ready) takeOver();
  if (!frame || from !== frame.contentWindow) return;
  if (m.ready) { ready = true; tellGuide({ look, chosen: ui.part, piece: ui.piece, to: renewed ? undefined : ui.part || undefined, used: uses, who: DESIGNER }); }
  if (m.first) { first = m.first; chosen.forEach((run) => run(true)); }
  if (m.now !== undefined && JSON.stringify(m.now) !== JSON.stringify(now)) { now = m.now; if (!m.part) chosen.forEach((run) => run(true)); }
  if (m.part) { Object.assign(ui, { part: m.part, piece: m.piece ?? "" }); passing(m.part); chosen.forEach((run) => run()); if (small.matches) document.body.classList.add("looking"); }
  if (m.passing) passing(m.passing);
});
onLook(() => tellGuide({ look }));

/* Confirming writes the rule and the values for the agents (server/confirm.mjs) */
async function confirm() {
  if (ui.confirming) return;
  ui.confirming = true; redraw(); const answer = await post("confirm", { changed: changes() }); ui.confirming = false;
  if (!answer.error) agree();
  redraw(); tellThem(answer.error ? { bad: answer.error } : { title: "Confirmed.", words: `Every screen gets built the way it looks now. The plan goes on by itself.${room.listening ? "" : " If nothing happens there, tell your agent in VS Code: “I confirmed the design.”"}` });
}
/* "Show me where": everything a choice changes gets an outline for a moment */
let pointing = 0, showing = null;
export function showWhere(id) {
  const near = ui.open ? [] : inSight().slice(0, 12), all = () => (ui.open ? [live] : near.map((f) => f.frame)), mine = (showing = {});
  clearTimeout(pointing); if (ui.open) tell(live, { show: id }); else near.forEach((f) => withReal(f, () => showing === mine && tell(f.frame, { show: id })));
  document.body.classList.remove("looking");
  pointing = setTimeout(() => { showing = null; all().forEach((f) => tell(f, { show: "" })); }, 2200);
}
Object.assign(actions, {
  mode: (to) => showGuide(to === "guide"), confirm,
  where: showWhere,
  onScreens: (id) => { showGuide(false); const f = frameOf(first[id]); if (f) fly(frameCam(f)); setTimeout(() => showWhere(id), 600); },
  part: (id) => { if (partOf(id)) choose(id, "", true); if (small.matches) document.body.classList.remove("listing"); },
  piece: (id) => choose(ui.part, id),
});
