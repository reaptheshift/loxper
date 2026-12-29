/* The panel on the right: the whole look in a few choices next to the screens, and one part at a time next to the style guide */
import { $, actions, esc, say, small } from "./dom.js";
import { icon } from "./icons.js";
import { bojanSign } from "./crew.js";
import { colorsOf, withOwnColor } from "/look/look.mjs";
import { BITS, bitsOf, withBit } from "/look/parts.mjs";
import { lum, readable } from "/look/palette.mjs";
import { withOwnRule, withoutOwnRule, withoutRule, withRuleBack } from "/look/rules.mjs";
import { app, change, changes, DESIGNER, look, onLook, onView, partOf, parts, pick, redraw, ui } from "./state.js";
import { fontPicks, group, isOwnColor, mainColors, numberOf, oneColor, onePiece, oneSize, picks, ruleLists, slides, swatchOf } from "./controls.js";
import { fillSamples, onSamples } from "./samples.js";
import { isOnScreens, now, onChoose } from "./guide.js";
import { waiting } from "./notes.js";
import { add, midway, waiting as saidFor } from "./voice.js";

const box = $(".look"), CONTROLS = { pick: picks, slide: slides, colors: mainColors, fonts: fontPicks, rules: ruleLists };
/* What a part keeps in the look, so it can go back to our pick */
const KEYS = { colors: ["color", "second", "tok", "dark"], fonts: ["font", "small", "tiny", "big", "h1", "h2", "h3", "h4", "h5", "h6"], rules: ["rules", "norules"] };
const keysOf = (part) => part.ctl.flatMap((c) => KEYS[c[0]] ?? [c[1]]), otherBits = (id) => Object.entries(bitsOf(look)).filter(([path]) => !path.startsWith(id + ".")).map((x) => x.join("=")).join();

function quickly() {
  const where = (id) => `<button type="button" class="where" data-do="where:${id}">Show where</button>`, choice = (id, key = id) => group(partOf(id).name, picks(id, partOf(id).ctl.find((c) => c[1] === key)), where(id));
  return `<header class="intro"><h2>Change the look</h2><p>${app.about?.idea ? esc(app.about.idea) + " " : ""}Whatever you change here, every screen changes with it.</p>${app.about?.why?.length ? `<button type="button" class="again" data-do="hello:2">Why we recommend this</button>` : ""}</header>
    ${group("Color", mainColors(), where("color"))}${choice("button")}${group("Letters", fontPicks(), where("font"))}${choice("shape")}
    ${parts.filter((p) => p.own && p.ctl.length).map((p) => choice(p.id, p.ctl[0][1])).join("")}
    <footer><button type="button" class="second" data-do="mode:guide">Every part, one by one</button><button type="button" class="second" data-do="lookBack" ${Object.keys(changes()).some((k) => !KEYS.rules.includes(k)) ? "" : "disabled"}>Back to our pick</button></footer>`;
}
function onePart() {
  const part = partOf(ui.part);
  if (!part) return `<header class="intro"><h2>Press any part</h2><p>What you can change about it shows up here, and it changes on every screen at once.</p></header>`;
  const bits = BITS[part.id], bit = bits?.[ui.piece], many = part.ctl.length > 1, same = keysOf(part).every((k) => look[k] === pick[k]) && otherBits(part.id) === look.bits;
  const inner = part.id === "color" && ui.piece && ui.piece !== "primary" && swatchOf(ui.piece) ? oneColor(ui.piece) : bit ? onePiece(part.id, ui.piece, bit[2], now)
    : (part.id === "font" ? `<section>${oneSize(ui.piece || "h1")}</section>` : "") + part.ctl.map((c) => (c[0] === "rules" ? ruleLists() : c[0] === "pick" && many ? group(c[2], picks(part.id, c)) : `<section>${CONTROLS[c[0]](part.id, c)}</section>`)).join("");
  return `<header class="intro"><h2>${esc(part.name)}</h2></header>
    ${bits ? `<div class="pieces" role="group" aria-label="What you're changing">${[["", ["All of it"]], ...Object.entries(bits)].map(([id, [name]]) => `<button type="button" data-do="piece:${id}" aria-pressed="${id === (bit ? ui.piece : "")}">${esc(name)}</button>`).join("")}</div>` : ""}
    ${inner}<footer>${isOnScreens(part.id) ? `<button type="button" class="second" data-do="onScreens:${part.id}">Show me on the screens</button>` : ""}<button type="button" class="second" data-do="partBack" ${same ? "disabled" : ""}>Back to our pick</button></footer>`;
}
/* Drawn again after every choice, and whoever uses the keyboard stays where they were */
export function drawLook() {
  if (box.hidden) return;
  const at = document.activeElement, inside = at && box.contains(at), again = inside && (at.dataset.do ? `[data-do="${CSS.escape(at.dataset.do)}"]` : at.dataset.slide ? `[data-slide="${at.dataset.slide}"]` : at.dataset.color ? `[data-color="${at.dataset.color}"]` : at.dataset.place ? "textarea" : ""), top = box.scrollTop, typed = $("textarea", box)?.value ?? "";
  box.innerHTML = ui.guide ? onePart() : quickly();
  const field = $("textarea", box); if (field) field.value = add(typed, saidFor("rule"));
  fillSamples(box); box.scrollTop = top;
  if (again) $(again, box)?.focus({ preventScroll: true });
}
let showing = "";
onView(() => {
  $(".panel .tabs").innerHTML = `<button type="button" data-do="look" aria-pressed="${!ui.talking && !ui.noting}">${ui.guide ? "Change it" : "Look"}</button><button type="button" data-do="talk" aria-pressed="${ui.talking}">${bojanSign()}${DESIGNER}</button>${ui.guide ? "" : `<button type="button" data-do="notes" aria-pressed="${ui.noting}">Notes${waiting().length ? `<i>${waiting().length}</i>` : ""}</button>`}<button type="button" class="shut" data-do="shut" aria-label="Close">${icon("x")}</button>`;
  box.hidden = ui.talking || ui.noting; $(".say").hidden = !ui.talking;
  const now = `${ui.guide} ${ui.talking} ${ui.noting}`;
  if (now !== showing) { showing = now; drawLook(); box.scrollTop = 0; }
});
onChoose((measured) => { if (measured && pulling) return; drawLook(); if (!measured) box.scrollTop = 0; });
onSamples(drawLook);

/* While a line is pulled only the numbers move: drawing the panel again would take it out of the hand */
let pulling = false;
onLook(() => { if (!pulling) drawLook(); });
const set = (values, words = "Changed on every screen.") => { change(values); say(words); };
const setColor = (id, hex) => (id === "primary" ? { color: hex ?? pick.color } : id === "second" ? { second: hex ?? pick.second } : { tok: withOwnColor(look, (look.dark ? "dark " : "") + id, hex) });
const both = (text) => { const at = text.indexOf("="); return [text.slice(0, at), text.slice(at + 1)]; };

box.addEventListener("input", (e) => {
  const el = e.target, { slide, unit, color } = el.dataset;
  pulling = !!(slide || color);
  if (slide) { el.style.setProperty("--at", ((el.value - el.min) / (el.max - el.min)) * 100 + "%"); $("output", el.parentElement).textContent = numberOf(el.value, unit); set({ [slide]: el.value }); }
  if (color) { const shown = el.parentElement.matches(".big") ? el.parentElement : $("i", el.parentElement); shown.style.background = el.value; set(setColor(color, el.value)); }
});
box.addEventListener("change", (e) => { if (e.target.dataset.slide || e.target.dataset.color) requestAnimationFrame(() => { pulling = false; drawLook(); }); });
box.addEventListener("submit", (e) => {
  e.preventDefault();
  const field = $("textarea", e.target), rule = field.value.replace(/\s+/g, " ").trim().slice(0, 300);
  if (midway()) return;
  if (!rule) return field.focus();
  field.value = "";
  set({ rules: withOwnRule(look, rule) }, "The rule is added."); requestAnimationFrame(() => $(".new-rule textarea", box)?.focus());
});
Object.assign(actions, {
  set: (text) => { const [key, value] = both(text); set({ [key]: value }); },
  bit: (text) => { const [path, value] = both(text); set({ bits: withBit(look, path, bitsOf(look)[path] === value ? "" : value) }); },
  bitBack: (path) => set({ bits: Object.entries(bitsOf(look)).filter(([k]) => !k.startsWith(path + ".")).map((x) => x.join("=")).join() }, "Back to ours."),
  sizeBack: (id) => set({ [id]: 0 }, "Back to the scale."),
  colorBack: (id) => isOwnColor(id) && set(setColor(id), "Back to ours."),
  readable: (id) => { const [, , , on, need] = swatchOf(id), all = colorsOf(look); set(setColor(id, readable(all[id], all[on], need, lum(all[on]) < 0.18 ? 0.01 : -0.01))); },
  ruleOff: (id) => set({ norules: withoutRule(look, id) }, "Taken away."), ruleBack: (id) => set({ norules: withRuleBack(look, id) }, "Put back."), ruleDrop: (i) => set({ rules: withoutOwnRule(look, +i) }, "Taken away."),
  partBack: () => { const part = partOf(ui.part); set({ ...Object.fromEntries(keysOf(part).map((k) => [k, pick[k]])), bits: otherBits(part.id) }, "Back to our pick."); },
  /* The person's own rules aren't a choice between ours, so they stay */
  lookBack: () => set(Object.fromEntries(Object.keys(pick).filter((k) => !KEYS.rules.includes(k)).map((k) => [k, pick[k]])), "Back to our pick."),
  look: () => { ui.talking = ui.noting = false; ui.pointing = false; redraw(); if (small.matches) { document.body.classList.add("looking"); $(".shut")?.focus(); } },
  shut: () => document.body.classList.remove("looking"),
});
