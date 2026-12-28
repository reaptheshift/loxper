/* The bar on top, and the one thing that stays when there's nothing but the app: the way back */
import { $, actions, small } from "./dom.js";
import { bojanSign, logo } from "./crew.js";
import { icon } from "./icons.js";
import { move, stop } from "./camera.js";
import { flowCam, lay, relabel, rowInSight, wiresDevice } from "./frames.js";
import { size } from "./live.js";
import { waiting } from "./notes.js";
import { agreed, app, DESIGNER, DEVICES, nameOf, onView, redraw, ui } from "./state.js";

$(".home").innerHTML = `${logo()}<span>Studio</span>`;
$(".top h1").textContent = app.name;
const hint = () => ui.pointing ? "Press anything you want changed." : ui.open ? nameOf(ui.open) || "Press around, it works"
  : !ui.guide ? "Press a screen to use it." : { yes: "Every screen is built only from this now.", old: "Something changed since you confirmed it." }[agreed()] ?? "Press any part to change it everywhere.";
const button = (does, sign, text, pressed) => `<button type="button" data-do="${does}" ${pressed === undefined ? "" : `aria-pressed="${pressed}"`}>${sign}<span>${text}</span></button>`;

/* The main button always says what comes next */
function next() {
  const state = agreed();
  if (ui.guide) return state === "yes" ? `<button type="button" class="next" disabled>${icon("tick")}<span>Confirmed</span></button>` : `<button type="button" class="next" data-do="confirm">${small.matches ? "Confirm" : state ? "Confirm the changes" : "Confirm the style guide"}</button>`;
  const open = waiting().length;
  if (open && !ui.open && !ui.noting) return `<button type="button" class="next" data-do="notes">Next: ${open === 1 ? "a note" : `${open} notes`} from ${DESIGNER}</button>`;
  return state === "yes" || ui.open ? "" : `<button type="button" class="next" data-do="mode:guide">${state ? "Confirm the changes" : "Next: the style guide"}</button>`;
}
onView(() => {
  const devices = [...Object.entries(DEVICES).map(([id, d]) => [id, d.name]), ...(ui.open || small.matches ? [] : [["all", "All three"]])], device = ui.open ? ui.openDevice : ui.device;
  $(".hint").textContent = hint();
  $(".back").hidden = !ui.open; $(".back").innerHTML = `${icon("back")}<span>All screens</span>`;
  $(".modes").innerHTML = button("mode:screens", icon("screens"), "Screens", !ui.guide) + button("mode:guide", icon("guide"), "Style guide", ui.guide);
  $(".devices").hidden = ui.guide;
  $(".devices").innerHTML = devices.map(([id, name]) => `<button type="button" data-do="device:${id}" aria-pressed="${device === id}" aria-label="${name}" title="${name}">${icon(id)}</button>`).join("");
  $(".tools").innerHTML = (ui.open ? (app.loading ? button("slow", icon("waits"), "Slow connection", ui.slow) : "") + button("expand", icon("full"), "Expand") : button("full", icon("full"), "Full screen")) + next();
  $(".exit").hidden = !ui.expanded && !ui.full;
  $(".exit").innerHTML = ui.expanded ? button("point", bojanSign(), `Ask ${DESIGNER}`, ui.pointing) + button("smaller", icon("smaller"), "Make it smaller")
    : (ui.open ? button("leave", icon("back"), "All screens") : "") + button("smaller", icon("smaller"), "Exit full screen");
  $(".low").innerHTML = small.matches && ui.pointing ? `<p>Press what should change.</p>${button("point", "", "Cancel")}` : `${button("list", icon("list"), ui.guide ? "Parts" : "Screens")}${button("look", icon("tune"), "Look")}${button("talk", bojanSign(), DESIGNER)}${ui.guide ? "" : button("notes", icon("pin"), waiting().length ? `Notes ${waiting().length}` : "Notes")}`;
});
export function setDevice(device) {
  if (ui.open) { ui.openDevice = device; size(); return redraw(); }
  const row = rowInSight();
  ui.device = device; wiresDevice.now = "desktop";
  relabel(); lay(); redraw(); stop(); move(flowCam(row));
}
actions.device = setDevice;
