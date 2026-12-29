/* The list on the left. In Screens: a flow, the pages someone goes through in it, and under a page what opens on it. The page you're at
   also says where it leads. In the style guide: every part, with its own sign */
import { $, actions, esc, small } from "./dom.js";
import { hasIcon, icon } from "./icons.js";
import { fly, onMove } from "./camera.js";
import { flowCam, frameCam, frameOf, rowInSight, rows } from "./frames.js";
import { leave, use } from "./live.js";
import { tellGuide } from "./guide.js";
import { isComing, onRoom, room } from "./room.js";
import { app, kit, links, nameOf, onView, ui, under } from "./state.js";

const list = $(".list"), folded = new Set();
let at = "";
export const signOf = ({ face, sign }) => (face ? `<span class="who"><img src="/app/${esc(face)}" alt=""></span>` : `<span class="who">${icon(hasIcon(sign) ? sign : "screens")}</span>`);
const leadsTo = (route) => [...new Set(links.filter(([from, , to]) => from === route && under[to] !== route && to !== under[route]).map((l) => l[2]))];

function page([route, name]) {
  const here = route === at, out = here ? leadsTo(route) : [];
  return `<li><button type="button" data-do="go:${esc(route)}" class="${under[route] ? "deep" : ""} ${isComing(route) ? "not-yet" : ""}" ${here ? `aria-current="true"` : ""}>${esc(name)}${isComing(route) ? `<span class="sr">, not drawn yet</span>` : ""}</button>${out.length ? `<div class="leads"><p>Leads to</p>${out.map((to) => `<button type="button" data-do="go:${esc(to)}">${icon("next")}${esc(nameOf(to))}</button>`).join("")}</div>` : ""}</li>`;
}
function flow(f) {
  const shut = folded.has(f.id);
  return `<section class="${shut ? "shut" : ""}"><h2 data-flow="${esc(f.id)}"><button type="button" data-do="flow:${esc(f.id)}">${signOf(f)}<span>${esc(f.name)}</span></button><button type="button" class="fold" data-do="fold:${esc(f.id)}" aria-expanded="${!shut}" aria-label="${esc(f.name)}: ${shut ? "show" : "hide"} its pages">${icon("fold")}</button></h2>${shut ? "" : `<ul>${f.screens.map(page).join("")}</ul>`}</section>`;
}
const group = (g, i) => `<section class="parts"><h2><button type="button" data-do="group:${i}">${esc(g.group)}</button></h2><ul>${g.list.map((p) => `<li><button type="button" data-do="part:${p.id}" data-part="${p.id}" ${ui.part === p.id ? "aria-current" : ""}>${icon(p.sign ?? (hasIcon(p.id) ? p.id : "own"))}<span>${esc(p.name)}</span></button></li>`).join("")}</ul></section>`;

export function drawList() {
  const top = list.scrollTop, had = list.contains(document.activeElement) ? document.activeElement.dataset.do : "";
  list.setAttribute("aria-label", ui.guide ? "Parts" : "Screens");
  list.innerHTML = ui.guide ? kit.map(group).join("") : app.flows.map(flow).join("");
  list.scrollTop = top; marked = "";
  if (had) list.querySelector(`[data-do="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
  markFlow();
}
/* Which page the list stands at */
export function standAt(route) {
  if (route === at) return;
  at = route;
  const flow = app.flows.find((f) => f.screens.some(([r]) => r === route));
  if (flow) folded.delete(flow.id);
  if (!ui.guide) { drawList(); $("[aria-current]", list)?.scrollIntoView({ block: "nearest" }); }
}
let marked = "";
function markFlow() {
  const id = ui.open || ui.guide ? "" : rowInSight().flow.id;
  if (id === marked) return;
  marked = id;
  for (const h of list.querySelectorAll("h2[data-flow]")) h.classList.toggle("on", h.dataset.flow === id);
}
let mode = null;
onView(() => { if (mode !== ui.guide) { mode = ui.guide; drawList(); list.scrollTop = 0; } if (ui.open) standAt(ui.open); markFlow(); });
onMove(markFlow);
let later = "";
onRoom(() => { const now = room.coming.join(); if (now === later) return; later = now; if (!ui.guide) drawList(); });

export function goTo(route) {
  document.body.classList.remove("listing"); standAt(route);
  if (ui.open) return use(route, ui.openDevice);
  const f = frameOf(route);
  if (f) fly(frameCam(f));
}
Object.assign(actions, {
  go: goTo,
  flow: (id) => { if (ui.open) leave(); standAt(""); document.body.classList.remove("listing"); fly(flowCam(rows.find((r) => r.flow.id === id))); },
  fold: (id) => { folded.has(id) ? folded.delete(id) : folded.add(id); drawList(); },
  group: (i) => tellGuide({ to: kit[i].list[0].id }),
  list: () => { document.body.classList.add("listing"); if (small.matches) $("button", list)?.focus({ preventScroll: true }); },
});
