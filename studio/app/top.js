/* The bar on top, and the one thing that stays when there's nothing but the app: the way back */
import { $, $$, actions, appear, small } from "./dom.js";
import { bojanSign, logo } from "./crew.js";
import { icon } from "./icons.js";
import { DOTS } from "./words.js";
import { move, stop } from "./camera.js";
import { flowCam, lay, relabel, rowInSight, wiresDevice } from "./frames.js";
import { size } from "./live.js";
import { atWork, room } from "./room.js";
import { waiting } from "./notes.js";
import { agreed, app, DESIGNER, DEVICES, nameOf, onView, redraw, ui } from "./state.js";

$(".home").innerHTML = `${logo()}<span>Studio</span>`;
$(".top h1").textContent = app.name;
const hint = () => ui.pointing ? "Press anything you want changed." : ui.open ? nameOf(ui.open) || "Press around, it works"
  : !ui.guide ? "Press a screen to use it." : { yes: "Every screen is built only from this now.", old: "Something changed since you confirmed it." }[agreed()] ?? "Press any part to change it everywhere.";
/* The sizes live behind one button: seven of them side by side made the bar cramped (the owner, 2026-12-29) */
const SIGNS = { wide: "monitor", laptop: "laptop", side: "turned", large: "phone", phone: "slim" }, sizes = $(".devices");
let choosing = false, drawn = "";
const sizeRow = (id, now) => { const d = DEVICES[id]; return `<button type="button" role="menuitemradio" aria-checked="${id === now}" tabindex="-1" data-do="device:${id}">${icon(SIGNS[id] ?? id)}<span>${d?.name ?? "All sizes"}</span><span class="px">${d ? `${d.w} px` : "Side by side"}</span></button>`; };
function drawSizes() {
  const now = ui.open ? ui.openDevice : ui.device, d = DEVICES[now], ids = [...Object.keys(DEVICES), ...(ui.open || small.matches ? [] : ["all"])];
  const html = `<button type="button" class="size" data-do="sizes" aria-haspopup="menu" aria-expanded="${choosing}" aria-label="Size: ${d ? `${d.name}, ${d.w} px` : "all sizes"}">${icon(SIGNS[now] ?? now)}<span>${d ? `${d.w} px` : "All sizes"}</span>${icon("fold")}</button>${choosing ? `<div class="menu" role="menu" aria-label="Size">${ids.map((id) => sizeRow(id, now)).join("")}</div>` : ""}`;
  /* Drawn again only when it's different, so whoever is in it with the keys stays where they are */
  if (html !== drawn) sizes.innerHTML = drawn = html;
}
function showSizes(on, back = true) {
  if (on === choosing) return;
  choosing = on; drawSizes();
  if (on) { appear($(".menu", sizes), { transform: "translateY(-6px)" }, 140); $("[aria-checked=true]", sizes)?.focus({ preventScroll: true }); } else if (back) $(".size", sizes).focus({ preventScroll: true });
}
actions.sizes = () => showSizes(!choosing);
sizes.addEventListener("keydown", (e) => {
  if (!choosing) { if (e.key === "ArrowDown" && e.target.matches(".size")) { e.preventDefault(); e.stopPropagation(); showSizes(true); } return; }
  const all = $$("[role=menuitemradio]", sizes), at = all.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[e.key];
  if (e.key === "Tab") return showSizes(false);
  if (e.key !== "Escape" && to === undefined) return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === "Escape") showSizes(false); else all.at(to % all.length).focus();
});
/* A press anywhere else closes it. A press in the app itself is in another page, and only takes the focus away */
document.addEventListener("pointerdown", (e) => { if (!sizes.contains(e.target)) showSizes(false, false); }, true);
addEventListener("blur", () => showSizes(false, false));
const button = (does, sign, text, pressed) => `<button type="button" data-do="${does}" ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${sign}<span>${text}</span></button>`;

/* The main button always says what comes next */
function next() {
  const state = agreed();
  /* Nothing is confirmed while he still draws */
  if (room.drawing || room.coming.length) return "";
  /* While something is being changed the button says so, instead of saying no after a press */
  if (ui.guide && (ui.confirming || atWork())) return `<button type="button" class="next" disabled>${ui.confirming ? "Confirming" : `${DESIGNER} is changing it`}${DOTS}</button>`;
  if (ui.guide) return state === "yes" ? `<button type="button" class="next" disabled>${icon("tick")}<span>Confirmed</span></button>` : `<button type="button" class="next" data-do="confirm">${small.matches ? "Confirm" : state ? "Confirm the changes" : "Confirm the style guide"}</button>`;
  const open = waiting().length;
  if (open && !ui.open && !ui.noting) return `<button type="button" class="next" data-do="notes">Next: ${open === 1 ? "a note" : `${open} notes`} from ${DESIGNER}</button>`;
  return state === "yes" || ui.open ? "" : `<button type="button" class="next" data-do="mode:guide">${state ? "Confirm the changes" : "Next: the style guide"}</button>`;
}
onView(() => {
  $(".hint").textContent = hint();
  $(".back").hidden = !ui.open; $(".back").innerHTML = `${icon("back")}<span>All screens</span>`;
  $(".modes").innerHTML = button("mode:screens", icon("screens"), "Screens", !ui.guide) + button("mode:guide", icon("guide"), "Style guide", ui.guide);
  sizes.hidden = ui.guide; drawSizes();
  $(".tools").innerHTML = (ui.open ? (app.loading ? button("slow", icon("waits"), "Slow connection", ui.slow) : "") + button("expand", icon("full"), "Expand") : button("full", icon("full"), "Full screen")) + next();
  $(".exit").hidden = !ui.expanded && !ui.full;
  $(".exit").innerHTML = ui.expanded ? button("point", bojanSign(), `Ask ${DESIGNER}`, ui.pointing) + button("smaller", icon("smaller"), "Make it smaller")
    : (ui.open ? button("leave", icon("back"), "All screens") : "") + button("smaller", icon("smaller"), "Exit full screen");
  $(".low").innerHTML = small.matches && ui.pointing ? `<p>Press what should change.</p>${button("point", "", "Cancel")}` : `${button("list", icon("list"), ui.guide ? "Parts" : "Screens")}${button("look", icon("tune"), "Look")}${button("talk", bojanSign(), DESIGNER)}${ui.guide ? "" : button("notes", icon("pin"), waiting().length ? `Notes ${waiting().length}` : "Notes")}`;
});
export function setDevice(device) {
  showSizes(false);
  if (ui.open) { ui.openDevice = device; size(); return redraw(); }
  const row = rowInSight();
  ui.device = device; wiresDevice.now = "desktop";
  relabel(); lay(); redraw(); stop(); move(flowCam(row));
}
actions.device = setDevice;
