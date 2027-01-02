/* The page is put together here: what every press and key does, and where the board starts */
import { $, actions, appear, press, say, small, store } from "./dom.js";
import { cam, everything, fly, move, stop, view, zoomAt } from "./camera.js";
import { icon } from "./icons.js";
import { app, look, onLook, post, redraw, ui } from "./state.js";
import { drawNews } from "./news.js";
import { flowCam, frameOf, frames, isThere, lay, renew, restyle, rows } from "./frames.js";
import { hasPictures, isFine } from "./pictures.js";
import { arrows, showArrows, wires } from "./wires.js";
import { onBoardKey } from "./hands.js";
import { expand, frame as live, fullScreen, leave, renewLive, restyleLive, use } from "./live.js";
import { choose, renewGuide, restyleGuide, showGuide } from "./guide.js";
import "./top.js";
import "./list.js";
import "./panel.js";
import "./talk.js";
import "./notes.js";
import "./box.js";
import { firstTime, greet, greets } from "./hello.js";
import { atWork, onRoom, room } from "./room.js";
import { asking, redrawAsk, wordsFor, write } from "./ask.js";
import { add, openVoices, voiceNews } from "./voice.js";
import { renewSamples } from "./samples.js";

$(".zoom [data-do='zoom:out']").innerHTML = icon("minus"); $(".zoom [data-do='zoom:in']").innerHTML = icon("plus"); $(".zoom [data-do=arrows]").innerHTML = icon("arrows");
const markArrows = () => $(".zoom [data-do=arrows]").setAttribute("aria-pressed", arrows);
const middle = () => [view.clientWidth / 2, view.clientHeight / 2];
Object.assign(actions, {
  zoom: (way) => fly(zoomAt(cam.z * (way === "in" ? 1.4 : 1 / 1.4), ...middle())),
  everything: () => fly(everything()),
  arrows: () => { showArrows(!arrows); markArrows(); say(arrows ? "Arrows on" : "Arrows off"); },
});

document.addEventListener("click", (e) => {
  /* Outside a list or a panel that came up on a phone: it goes away */
  if (small.matches && e.target === document.body) return document.body.classList.remove("looking", "listing", "veiled");
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) press(el.dataset.do, el, e);
});
new MutationObserver(() => { const b = document.body.classList, up = small.matches && (b.contains("looking") || b.contains("listing")); if (up !== b.contains("veiled")) b.toggle("veiled", up); }).observe(document.body, { attributeFilter: ["class"] });

document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || greets()) return;
  if (e.key === "Escape") {
    const b = document.body.classList;
    if (small.matches && (b.contains("looking") || b.contains("listing"))) return b.remove("looking", "listing");
    if (ui.pointing) return actions.point?.();
    if (ui.full) return fullScreen(false);
    if (ui.expanded) return expand(false);
    if (ui.open) return leave();
    if (ui.guide) return showGuide(false);
  }
  if (!ui.open && !ui.guide && !e.target.closest?.("input, textarea") && onBoardKey(e)) e.preventDefault();
});
onLook(() => document.body.classList.toggle("dark-look", look.dark));

const problem = $(".problem"); let stands = "";
onRoom((news) => {
  const was = problem.textContent;
  problem.hidden = !room.problem; problem.textContent = room.problem ? `This can't be shown yet. The board still has the last version that worked.\n${room.problem}` : "";
  if (room.problem && !was) appear(problem, { transform: "translateY(8px)" });
  drawNews();
  const now = `${room.drawing} ${!!room.coming.length} ${!!atWork()}`; if (now !== stands) { stands = now; redraw(); }
  if (!news.changed) return;
  const { routes, guide, styles } = news.changed, stamp = Date.now();
  renew(routes); renewLive(routes); if (guide) renewGuide();
  if (styles) { restyle(stamp); restyleLive(stamp); restyleGuide(stamp); }
  if (guide || styles) renewSamples();
});

/* The microphone. The panel and the box beside a part share their words, so what's said for one that's closed comes to them. Everything else
   waits in voice.js until its place is there again */
openVoices({
  voice: () => room.voice ?? { state: "no program" }, waits: () => room.items.some((i) => i.voice && ["asked", "working"].includes(i.state)), setUp: () => post("speaking", {}),
  land: (place, words) => { const chat = place === "box" ? asking.chat : place.startsWith("talk-") ? place.slice(5) : ""; if (!chat) return false; write(add(wordsFor(chat), words), chat); redrawAsk(); return true; },
});
onRoom(voiceNews);

/* Where it stood, for when the page starts again by itself */
const PLACE = "place " + app.name;
addEventListener("pagehide", () => store(PLACE, { at: Date.now(), cam: { ...cam }, device: ui.device, open: ui.open, openDevice: ui.openDevice, guide: ui.guide, part: ui.part, talking: ui.talking }));
const again = Date.now() - (store("again") ?? 0) < 8000, place = again && store(PLACE);
if (place) Object.assign(ui, { device: place.device });
markArrows(); lay(); wearLook(); move(place ? place.cam : flowCam(rows[0])); redraw();
if (place?.guide) { showGuide(true); choose(place.part); } else if (place?.open) use(place.open, place.openDevice);
if (place?.talking) actions.talk?.();
if (!place && firstTime()) greet();
function wearLook() { $(".world").classList.toggle("night", look.dark); document.body.classList.toggle("dark-look", look.dark); }

let sizing = 0;
addEventListener("resize", () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => { stop(); move(cam); redraw(); }); });
/* For the tests, and for whoever wants to look inside from the browser's console */
window.studio = { ui, cam, look, frames, wires, frameOf, isThere, hasPictures, isFine, live: () => live };
