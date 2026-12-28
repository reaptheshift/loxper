// The finished app wears one look, so the rules of the ways nobody chose may not be in it
import assert from "node:assert/strict";
import { test } from "node:test";
import { chosenCss, namedIn } from "../server/chosen-css.mjs";

const flat = (css) => css.replace(/\s+/g, " ").trim(), ways = ["card", "table", "btn2"];
const chosen = (css, look = { card: "line", table: "rows", btn2: "fill" }) => flat(chosenCss(css, look, ways));
test("the chosen way stays without its condition, the others go", () => {
  assert.equal(chosen('[data-card="line"] .a { x: 1; } [data-card="fill"] .a { x: 2; }'), ":root .a { x: 1; }");
  assert.equal(chosen('[data-card="line"][data-table="rows"] .a { x: 1; } [data-card="line"][data-table="lines"] .a { x: 2; }'), ":root:root .a { x: 1; }");
  assert.equal(chosen('[data-card="fill"] .a, [data-card="line"] .b { x: 1; }'), ":root .b { x: 1; }");
  assert.equal(chosen(':is([data-table="stripes"], [data-table="rows"]) .a { x: 1; }'), ":root .a { x: 1; }");
  assert.equal(chosen(':is([data-table="stripes"], [data-table="lines"]) .a { x: 1; }'), "");
});
test("what belongs to the part itself, and to the screen, stays as it is", () => {
  assert.equal(chosen('.a[data-variant="line"] { x: 1; }'), '.a[data-variant="line"] { x: 1; }');
  assert.equal(chosen('@media (max-width: 700px) { [data-card="line"] .a { x: 1; } [data-card="fill"] .a { x: 2; } }'), "@media (max-width: 700px) {:root .a { x: 1; } }");
  assert.equal(chosen('@media print { [data-card="fill"] .a { x: 2; } }'), "");
  assert.equal(chosen("@keyframes go { from { x: 1; } to { x: 2; } }"), "@keyframes go { from { x: 1; } to { x: 2; } }");
  assert.equal(chosen('.a::before { content: "} [data-card=\\"fill\\"] {"; } .b { x: url(data:a;b,{}); }'), '.a::before { content: "} [data-card=\\"fill\\"] {"; } .b { x: url(data:a;b,{}); }');
});
test("the app's own colors are read for light and dark", () => {
  const { light, dark } = namedIn(":root { --a: #111111; /* --z: no; */ --b: var(--a); } :root, .dark { --c: #333333; } .dark { --a: #222222; }");
  assert.deepEqual(light, { a: "#111111", b: "var(--a)", c: "#333333" }); assert.deepEqual(dark, { a: "#222222", b: "var(--a)", c: "#333333" });
});
