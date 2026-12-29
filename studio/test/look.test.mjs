// A look is worked out from a few choices. Whatever somebody picks, people have to be able to read it
import assert from "node:assert/strict";
import { test } from "node:test";
import { changesOf, colorsOf, cornersOf, DEFAULTS, lookOf, SIZES, sizeOf, withOwnColor } from "../look/look.mjs";
import { contrast } from "../look/palette.mjs";
import { SWATCHES, bitsCss, kitOf, partsOf, withBit } from "../look/parts.mjs";
import { valuesCss } from "../look/values.mjs";
import { readApp } from "../server/app-folder.mjs";
import { APPS } from "./help.mjs";

const MAINS = ["#2275b5", "#b0304c", "#111111", "#f5d90a", "#00a86b", "#7a5cff", "#ff6a00", "#8a8f98", "#c9f27b", "#003049"];
test("every main color, every gray, light and dark: words can be read on what they stand on", () => {
  const read = SWATCHES.flatMap(([, list]) => list).filter(([, , , on]) => on), wrong = [];
  for (const color of MAINS) for (const tone of ["cool", "pure", "warm"]) for (const dark of [false, true]) {
    const c = colorsOf({ ...DEFAULTS, color, tone, dark });
    for (const [name, , , on, need] of read) if (contrast(c[name], c[on]) < need - 0.05) wrong.push(`${color} ${tone} ${dark ? "dark" : "light"}: ${name} on ${on} is ${contrast(c[name], c[on]).toFixed(2)}, not ${need}`);
    for (const [name, on] of [["secondary-foreground", "raised"], ["second-foreground", "second"]]) if (contrast(c[name], c[on]) < 4.2) wrong.push(`${color} ${tone} ${dark}: ${name} on ${on}`);
  }
  assert.deepEqual(wrong, []);
});
test("a quiet button inside a panel is never as dark as the panel", () => {
  for (const color of MAINS) for (const tone of ["cool", "pure", "warm"]) { const c = colorsOf({ ...DEFAULTS, color, tone, dark: true }); assert.ok(contrast(c.raised, c.popover) > 1.15, `${color} ${tone}`); }
});
test("nothing is smaller than 14 pixels, and headings never pass each other", () => {
  for (const ratio of [1.125, 1.2, 1.25, 1.333]) for (const text of [15, 17, 20]) for (const phone of [false, true]) {
    const size = (n) => sizeOf({ ...DEFAULTS, ratio, text }, n, phone), all = SIZES.filter((n) => n !== "h6").map(size); // H6 is as small as small text
    assert.ok(Math.min(size("h6"), ...all) >= 14, `${ratio} ${text}`);
    assert.deepEqual(all, [...all].sort((a, b) => b - a), `${ratio} ${text} ${phone}`);
  }
});
test("what isn't a choice never gets into a look, and only what was changed is kept", () => {
  const app = readApp(APPS.sample), look = lookOf(app, { color: "#123456", text: "17", nothing: 1, crowd: "seats" });
  assert.equal(look.color, "#123456"); assert.equal(look.text, 16, "a size is a number"); assert.ok(!("nothing" in look)); assert.equal(look.crowd, "seats", "the app's own choice");
  assert.deepEqual(changesOf(app, look), { color: "#123456", crowd: "seats" });
  assert.equal(colorsOf(lookOf(app, { tok: "card=red;}body{display:none" })).card, colorsOf(lookOf(app)).card, "only a real color is taken");
  assert.equal(bitsCss({ bits: "button.main.size=9px;} body{display:none},nothing.x.size=h2,constructor.name.size=h2" }), "", "only what the list knows");
  assert.match(bitsCss({ bits: withBit({ bits: "" }, "button.main.size", "h4") }), /font-size: var\(--size-h4\)/);
});
test("one color somebody picked stays, and the others are still worked out", () => {
  const look = { ...DEFAULTS, tok: withOwnColor(DEFAULTS, "card", "#abcdef") };
  assert.equal(colorsOf(look).card, "#abcdef"); assert.notEqual(colorsOf({ ...look, dark: true }).card, "#abcdef", "the dark one is picked by itself");
});
test("the values have both versions, and every corner of the look", () => {
  const app = readApp(APPS.bisque), look = lookOf(app), css = valuesCss(app, look);
  assert.match(css, /^:root \{\n {2}color-scheme: light;/); assert.match(css, /:root\.dark, \.dark \{\n {2}color-scheme: dark;/);
  assert.ok(css.includes(`--radius-card: ${cornersOf(look).card}px`)); assert.doesNotMatch(css, /undefined|NaN/);
});
test("a part has one name and one place, and the app's own ways come first", () => {
  for (const at of Object.values(APPS)) { const parts = partsOf(kitOf(readApp(at))), ids = parts.map((p) => p.id); assert.equal(new Set(ids).size, ids.length); for (const p of parts) assert.ok(p.sel || p.everywhere, p.id); }
  assert.equal(partsOf(kitOf(readApp(APPS.sample))).find((p) => p.id === "button").ctl[0][3][0][0], "ticket");
});
