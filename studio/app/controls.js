/* What can be changed, as buttons and lines to pull. Each function gives the HTML of one kind of control; panel.js puts them together and
   listens to them */
import { esc } from "./dom.js";
import { icon } from "./icons.js";
import { colorsOf, ownColors, sizeOf } from "/look/look.mjs";
import { BIT_COLORS, BIT_SIZES, bitsOf, SIGN_SIZES, SWATCHES, WEIGHTS } from "/look/parts.mjs";
import { contrast } from "/look/palette.mjs";
import { ownRules, rulesOf, takenAway } from "/look/rules.mjs";
import { app, look, pick } from "./state.js";
import { sampleBox } from "./samples.js";
import { voiced } from "./voice.js";

export const group = (name, inner, more = "") => `<section><header><h3>${esc(name)}</h3>${more}</header>${inner}</section>`;
const chip = (does, on, inner, label = "") => `<button type="button" data-do="${esc(does)}" aria-pressed="${!!on}" ${label ? `aria-label="${esc(label)}" title="${esc(label)}"` : ""}>${inner}</button>`;
const quiet = (does, text) => `<button type="button" class="second" data-do="${esc(does)}">${esc(text)}</button>`;
export const numberOf = (n, unit = "") => String(+(+n).toFixed(2)) + (unit && unit !== "%" ? " " : "") + unit;
const farOf = (value, min, max) => ((value - min) / (max - min)) * 100;

/* One of a few ways. Small samples stand three in a row; ones with words in them need more room */
const SMALL = ["check", "radio", "ring", "high", "tone", "ratio", "shape", "place", "veil", "wait", "scroll"];
export const picks = (part, [, key, , list, size]) => `<div class="opts ${size === "wide" ? "one" : list.length === 3 && SMALL.includes(key) ? "three" : ""}">${list.map(([value, name, note]) => chip(`set:${key}=${value}`, String(look[key]) === String(value), `${sampleBox(part, key, value, size)}<b>${esc(name)}</b>${String(pick[key]) === String(value) ? `<em>Our pick</em>` : ""}${note ? `<small>${esc(note)}</small>` : ""}`)).join("")}</div>`;
export const slider = (key, name, value, min, max, step, unit) => `<label class="slide"><span>${esc(name)}<output>${numberOf(value, unit)}</output></span><input type="range" data-slide="${key}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${value}" style="--at:${farOf(value, min, max)}%"></label>`;
export const slides = (_, [, key, name, min, max, step, unit]) => slider(key, name, look[key], min, max, step, unit);

export const lightOrDark = () => `<div class="seg">${chip("set:dark=false", !look.dark, `${icon("sun")}Light`)}${chip("set:dark=true", look.dark, `${icon("moon")}Dark`)}</div>`;
export function mainColors() {
  const known = app.colors.some(([c]) => c === look.color);
  return `<div class="opts hues">${app.colors.map(([hex, name]) => chip(`set:color=${hex}`, look.color === hex, `<i style="background:${hex}"></i><b>${esc(name)}</b>${hex === pick.color ? "<em>Our pick</em>" : ""}`)).join("")}
    <label class="own" ${known ? "" : "data-on"}><input type="color" data-color="primary" value="${look.color}" aria-label="Your own color"><i style="background:${known ? "var(--more)" : look.color}">${known ? icon("plus") : ""}</i><b>Your own</b></label></div>${lightOrDark()}`;
}
export const fontPicks = () => `<div class="fonts">${app.fonts.map((f) => chip(`set:font=${f.id}`, look.font === f.id, `<strong style="font-family:${esc(f.head)}">${esc(f.name)}</strong><em>${esc(f.why)}</em>${f.pros?.length ? `<ul>${f.pros.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}`)).join("")}</div>`;

/* One color by its name. When words can't be read in it, it says so and offers the nearest one that can be */
export const swatchOf = (id) => SWATCHES.flatMap(([, list]) => list).find(([name]) => name === id);
export const isOwnColor = (id) => (id === "second" ? look.second !== pick.second : id === "primary" ? look.color !== pick.color : !!ownColors(look)[(look.dark ? "dark " : "") + id]);
export function oneColor(id) {
  const [, name, what, on, need] = swatchOf(id), all = colorsOf(look), hex = all[id], hard = on && contrast(hex, all[on]) < need;
  return `<section><header><h3>${esc(name)}</h3></header><p>${esc(what)}${look.dark ? ", in the dark" : ""}</p><label class="big" style="background:${hex}"><input type="color" data-color="${id}" value="${hex}" aria-label="${esc(name)}"><span style="color:${contrast(hex, "#ffffff") > 3 ? "#fff" : "#111113"}">Choose</span></label>
    ${hard ? `<p class="hard">People will have a hard time reading this.</p>${quiet("readable:" + id, "Make it readable")}` : ""}${isOwnColor(id) ? quiet("colorBack:" + id, "Back to ours") : ""}${quiet("piece:", "All colors")}</section>`;
}

/* A size on its own. It comes from the scale until someone moves it */
const LARGEST = { big: 88, h1: 64, h2: 48, h3: 40, h4: 32, h5: 28 }, SIZE_NAMES = { big: "The big one", text: "Text", small: "Small", tiny: "Tiny" };
export const sizeName = (id) => SIZE_NAMES[id] ?? id.toUpperCase();
export const oneSize = (id) => slider(id, `Size of ${SIZE_NAMES[id]?.toLowerCase() ?? id.toUpperCase()}`, sizeOf(look, id), 14, LARGEST[id] ?? 22, 1, "px") + (look[id] && id !== "text" ? quiet("sizeBack:" + id, "Back to the scale") : "");

/* One piece inside a part. What's pressed is what it really is now, as the style guide measured it */
export function onePiece(part, piece, kind, now) {
  const path = `${part}.${piece}`, own = bitsOf(look), colors = colorsOf(look), is = (what, value, same) => (own[`${path}.${what}`] ? own[`${path}.${what}`] === String(value) : same);
  const one = (what, value, same, inner, label) => chip(`bit:${path}.${what}=${value}`, is(what, value, same), inner, label);
  const phone = now?.phone, nearest = now && WEIGHTS.toSorted((a, b) => Math.abs(a[0] - now.weight) - Math.abs(b[0] - now.weight))[0][0];
  const sizes = kind === "sign" ? SIGN_SIZES.map((n) => one("size", n, now?.size === n, `<b>${n}</b>`))
    : BIT_SIZES.map((id) => one("size", id, now?.size === sizeOf(look, id, phone) && !(id === "small" && sizeOf(look, "tiny", phone) === now.size), `<b>${sizeName(id)}</b><small>${sizeOf(look, id, phone)}</small>`));
  const chosen = BIT_COLORS.find((id) => is("color", id, now?.color === colors[id]));
  return `<section><header><h3>Size</h3></header><div class="chips">${sizes.join("")}</div></section>
    ${kind === "sign" ? "" : `<section><header><h3>How bold</h3></header><div class="chips">${WEIGHTS.map(([w, name]) => one("weight", w, nearest === w, `<b style="font-weight:${w}">${name}</b>`)).join("")}</div></section>`}
    <section><header><h3>Color</h3></header><div class="swatches">${BIT_COLORS.map((id) => one("color", id, now?.color === colors[id], `<i style="background:${colors[id]}"></i>`, swatchOf(id)[1])).join("")}</div>${chosen ? `<p class="called">${esc(swatchOf(chosen)[1])}</p>` : ""}${now?.weak ? `<p class="hard">People will have a hard time reading this.</p>` : ""}</section>
    ${Object.keys(own).some((k) => k.startsWith(path + ".")) ? quiet("bitBack:" + path, "Back to ours") : ""}`;
}

/* The rules: people add their own, and take away the ones that don't fit */
export function ruleLists() {
  const row = (text, does, back) => `<li><span>${esc(text)}</span><button type="button" data-do="${does}" aria-label="${back ? "Put back" : "Take away"}: ${esc(text)}">${icon(back ? "plus" : "x")}</button></li>`;
  const block = (name, rows, off = "") => (rows.length ? `<section><header><h3>${name}</h3></header><ul class="rules ${off}">${rows.join("")}</ul></section>` : "");
  const rules = rulesOf(app, look), kind = (k) => rules.filter((r) => r.kind === k).map((r) => row(r.rule, "ruleOff:" + r.id));
  return `<section><form class="new-rule"><textarea rows="2" data-place="rule" aria-label="Your own rule" placeholder="Never use green, it's our competitor's color"></textarea>${voiced("rule")}<button type="submit" class="main">Add this rule</button></form></section>
    ${block("Yours", ownRules(look).map((t, i) => row(t, "ruleDrop:" + i)))}${block("Always", kind("always"))}${block("Never", kind("never"))}${block("Taken away", takenAway(app, look).map((r) => row(r.rule, "ruleBack:" + r.id, true)), "off")}`;
}
