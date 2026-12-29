/* The notes on the screens, like pins on a print. Yours say what a screen can't show by itself, and the plan is made with them. The
   designer's say what was assumed or added, and wait for your yes */
import { $, actions, esc, FAST, calm, say, small } from "./dom.js";
import { onMove, world } from "./camera.js";
import { frames, measureToo, onLay, remeasure } from "./frames.js";
import { icon } from "./icons.js";
import { bojanSign } from "./crew.js";
import { asking, redrawAsk, see, write } from "./ask.js";
import { onRoom, room } from "./room.js";
import { changes, DESIGNER, nameOf, onView, post, redraw, ui } from "./state.js";
import { add, midway, voiced, waiting as saidFor } from "./voice.js";

const box = $(".notes"), number = (n) => n.id.slice(1);
export const notes = () => room.notes ?? [], waiting = () => notes().filter((n) => n.state === "open");
const WHOLE = "#app";

/* ---- The pins ---- */
const layer = document.createElement("div");
layer.className = "pins"; world.append(layer);
/* A screen says where its noted parts are, together with the buttons the arrows start from */
measureToo((f) => notes().filter((n) => n.route === f.route && n.at && n.at !== WHOLE).map((n) => n.at));
let drawn = "";
function drawPins() {
  const pins = [];
  for (const f of frames) {
    if (!f.on) continue;
    const taken = new Map();
    for (const n of notes()) {
      if (n.route !== f.route) continue;
      /* On the corner of its part. One without a part, or whose part isn't there on this device, is on the corner of the screen */
      const spot = n.at && n.at !== WHOLE && f.spots?.[n.at], x = Math.round(f.x + (spot ? Math.min(f.w, spot[0] + spot[2]) : f.w)), y = Math.round(f.y + (spot ? Math.max(0, spot[1]) : 0)), key = `${x} ${y}`, before = taken.get(key) ?? 0;
      taken.set(key, before + 1);
      pins.push(`<button type="button" class="pin ${n.state}" data-do="noteAt:${n.id}" style="left:${x}px;top:${y}px;--before:${before}" aria-label="Note ${number(n)} on ${esc(f.name)}: ${esc(n.words)}" ${n.id === at && ui.noting ? `aria-current="true"` : ""} tabindex="-1">${number(n)}</button>`);
    }
  }
  const now = pins.join("");
  if (now !== drawn) { drawn = now; layer.innerHTML = now; }
}
onLay(drawPins);

/* ---- The list ---- */
let at = "", correcting = "", problem = "";
const where = (n) => `<button type="button" class="on-screen" data-do="noteAt:${n.id}"><i>${number(n)}</i><span><b>${esc(nameOf(n.route))}</b>${n.name && n.at !== WHOLE ? `<small>${esc(n.name)}${n.text ? ` “${esc(n.text)}”` : ""}</small>` : ""}</span></button>`;
const asks = (n) => `<li data-note="${n.id}" ${n.id === at ? `class="at"` : ""}>${where(n)}<p>${esc(n.words)}</p>${n.id === correcting
  ? `<form class="fix"><textarea rows="3" data-place="note-${n.id}" aria-label="What should it be?" placeholder="What should it be?"></textarea>${voiced("note-" + n.id)}<div><button type="submit" class="main">Send</button><button type="button" class="second" data-do="noteBack">Back</button></div></form>`
  : `<div><button type="button" class="main" data-do="noteYes:${n.id}">Yes</button><button type="button" class="second" data-do="noteFix:${n.id}">Not quite</button></div>`}</li>`;
const settled = (n) => `<li data-note="${n.id}" ${n.id === at ? `class="at"` : ""}>${where(n)}<p>${esc(n.words)}</p>${n.answer ? `<p class="fixed"><b>You:</b> ${esc(n.answer)}</p>` : ""}${n.by === "owner" ? `<button type="button" class="drop" data-do="noteDrop:${n.id}" aria-label="Take note ${number(n)} away">${icon("x")}</button>` : `<button type="button" class="undo" data-do="noteFix:${n.id}">${n.answer ? "Say it again" : "Not quite after all"}</button>`}</li>`;
function draw() {
  box.hidden = !ui.noting;
  if (!ui.noting) return;
  const open = notes().filter((n) => n.state === "open" || n.id === correcting), rest = notes().filter((n) => !open.includes(n)), typing = $("textarea", box), wrote = typing === document.activeElement && [typing.selectionStart, typing.selectionEnd], top = box.scrollTop, had = box.contains(document.activeElement) ? document.activeElement.dataset.do : "";
  box.innerHTML = `<header class="intro"><h2>${open.length ? `Is this right?` : "Notes"}</h2><p>${open.length ? `${DESIGNER} had to decide these alone. Your answers go into the plan.` : "Point at a part and write what the screen can't show, like who may see it. It goes into the plan."}</p></header>
    ${problem ? `<p class="oops" role="alert">${esc(problem)}</p>` : ""}${open.length ? `<ul>${open.map(asks).join("")}</ul>` : ""}
    ${rest.length ? `${open.length ? "<h3>In the plan</h3>" : ""}<ul>${rest.map(settled).join("")}</ul>` : ""}
    <button type="button" class="second" data-do="point" aria-pressed="${ui.pointing}">${icon("point")}${ui.pointing ? "Press a part of a screen" : "Point at a part"}</button>`;
  const field = $("textarea", box), same = field && typing?.dataset.place === field.dataset.place;
  if (field) field.value = add(same ? typing.value : "", saidFor(field.dataset.place));
  box.scrollTop = top;
  if (same && wrote) { field.focus({ preventScroll: true }); field.setSelectionRange(...wrote); }
  if (had) box.querySelector(`[data-do="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
}
const drawAll = () => { draw(); drawPins(); };
onView(drawAll);
let known = "";
onRoom(() => {
  const now = JSON.stringify(notes());
  if (now === known) return;
  const before = known ? JSON.parse(known) : null; known = now;
  remeasure(); redraw();
  /* A new one lands on its part, so it's seen where it is */
  const fresh = before && notes().find((n) => !before.some((o) => o.id === n.id));
  if (fresh && !calm.matches) for (const pin of layer.querySelectorAll(`[data-do="noteAt:${fresh.id}"]`)) pin.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: FAST });
});

async function wanted(way, data) { const answer = await post(way, data); problem = answer.error ?? ""; if (problem) draw(); return !problem; }
/* After an answer the next open one is ready for the keyboard */
const goOn = () => { at = waiting()[0]?.id ?? ""; draw(); (box.querySelector(at ? `[data-do="noteYes:${at}"]` : ".second"))?.focus({ preventScroll: true }); if (at) $(".at", box)?.scrollIntoView({ block: "nearest" }); };
box.addEventListener("submit", async (e) => {
  e.preventDefault();
  const field = $("textarea", e.target), words = field.value.trim(), id = correcting;
  if (midway()) return;
  if (!words) return field.focus();
  $(".main", e.target).disabled = true;
  if (await wanted("noteAnswer", { id, words, look: changes() })) { correcting = ""; say(`${DESIGNER} has it.`); goOn(); } else { const again = $("textarea", box); if (again) again.value = words; }
});
box.addEventListener("keydown", (e) => { if (e.target.matches("textarea") && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } if (e.key === "Escape" && correcting) { e.stopPropagation(); actions.noteBack(); } });

function openNotes(id = "") {
  at = id || waiting()[0]?.id || "";
  Object.assign(ui, { noting: true, talking: false });
  if (small.matches) document.body.classList.add("looking");
  redraw(); requestAnimationFrame(() => $(".at", box)?.scrollIntoView({ block: "nearest" }));
}
Object.assign(actions, {
  notes: () => { ui.pointing = false; openNotes(); if (at) goTo(at); },
  noteAt: (id, el) => { openNotes(id); if (!el.closest(".pins")) { document.body.classList.remove("looking"); goTo(id); } },
  noteYes: async (id, el) => { el.disabled = true; if (await wanted("noteAnswer", { id })) { say("Kept for the plan."); goOn(); } },
  noteFix: (id) => { correcting = at = id; draw(); $("textarea", box).focus(); },
  noteBack: () => { const id = correcting; correcting = ""; draw(); box.querySelector(`[data-do="noteFix:${id}"]`)?.focus(); },
  noteDrop: async (id, el) => { el.disabled = true; if (await wanted("noteDrop", { id })) say("Taken away."); },
  /* What was typed beside a part stays there as a note, and nothing is asked of the designer */
  keep: async () => {
    const words = asking.words.trim(), { target } = asking;
    if (midway() || !words || !target?.route) return;
    asking.problem = "";
    write(""); redrawAsk();
    const answer = await post("note", { words, route: target.route, path: target.path, name: target.name, text: target.text });
    if (answer.error) { write(words); asking.problem = answer.error; } else { asking.kept = answer.id; say("Kept as a note. It goes into the plan."); }
    redrawAsk();
  },
});
const goTo = (id) => { const n = notes().find((x) => x.id === id); if (n) see({ where: { route: n.route, path: n.at || WHOLE } }); };
