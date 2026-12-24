// What stands in the streets, in the yards and out on the land: city-props.js and the pictures it takes from tree-art.js,
// yard-art.js, sight-art.js and beyond-art.js, with their sizes in city-kit.js and sight-kit.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const art = await load("world-art.js");
const { BIOME_NAMES, PROPS } = await load("city-kit.js");
const { SIGHTS, YARD_PROPS } = await load("sight-kit.js");
const { propDrawable } = await load("city-props.js");

const placesOf = (kind) => SIGHTS[kind]?.places ?? BIOME_NAMES;
const opaque = (g, x, y) => g.data[y * g.w + x] >>> 24 === 255; // what stands; shadows and what lies flat are less
const there = (g, x, y) => g.data[y * g.w + x] >>> 24 > 110; // seen well enough to close a gap: a beam of light, not a shadow

// Every picture there is: each kind in each of its places, every look and every moment, facing both ways.
const pictures = [];
for (const kind of Object.keys(PROPS)) for (const biome of placesOf(kind)) {
  const seen = new Map();
  for (let variant = 0; variant < 24; variant += 1) for (const flip of [false, true]) for (let i = 0; i < 48; i += 1) {
    const d = propDrawable({ kind, x: 40, y: 50, variant, seed: 0, flip }, { biome }, i * 0.25);
    if (!seen.has(d.key)) seen.set(d.key, { kind, biome, flip, d });
  }
  pictures.push(...seen.values());
}
// Painted with room around it: what falls outside its box is a mistake.
const ROOM = 8;
for (const p of pictures) {
  const { d } = p;
  const sheet = art.gridSurface(d.w + ROOM * 2, d.h + ROOM * 2);
  d.paint(art.offsetSurface(sheet, ROOM, ROOM));
  p.g = art.gridSurface(d.w, d.h);
  [p.inside, p.outside] = [0, 0];
  for (let y = 0; y < sheet.h; y += 1) for (let x = 0; x < sheet.w; x += 1) {
    const value = sheet.data[y * sheet.w + x];
    if (!(value >>> 24)) continue;
    const [px, py] = [x - ROOM, y - ROOM];
    if (px >= 0 && py >= 0 && px < d.w && py < d.h) {
      p.inside += 1;
      p.g.data[py * d.w + px] = value;
    } else p.outside += 1;
  }
}

test("everything that stands around is drawn inside its box, in every place", () => {
  for (const { kind, d, inside, outside } of pictures) {
    const size = PROPS[kind];
    assert.deepEqual([d.x, d.y, d.w, d.h], [40, 50, size.w, size.h], d.key);
    assert.ok([0, 0.5, 1].includes(d.layer) && d.sortY >= 50 && d.sortY <= 50 + size.h, `${d.key}: feet`);
    assert.ok(inside > size.w * size.h * 0.06, `${d.key} is empty: ${inside} px`);
    assert.equal(outside, 0, `${d.key} leaves its box`);
  }
});

test("one key, one picture: the same key never means two, and no two keys look alike", () => {
  const prints = new Map();
  for (const { biome, kind, flip, d, g } of pictures) {
    if (flip) continue; // a symmetrical thing looks the same both ways
    const print = `${biome} ${kind} ${art.hashString(g.data.join())}`;
    assert.ok(!prints.has(print), `${d.key} and ${prints.get(print)} are the same picture`);
    prints.set(print, d.key);
  }
  // asked again, in another order, with other props around
  for (const { kind, biome, flip } of pictures.filter((_, i) => i % 7 === 0)) for (const seed of [3, 977, 40013]) {
    const d = propDrawable({ kind, x: 9, y: 9, variant: 2, seed, flip }, { biome, props: [] }, 0.5);
    const g = art.gridSurface(d.w, d.h);
    d.paint(g);
    const known = pictures.find((p) => p.d.key === d.key);
    if (known) assert.equal(art.hashString(g.data.join()), art.hashString(known.g.data.join()), d.key);
  }
});

test("a thing stands exactly where nobody can walk", () => {
  const near = 2;
  for (const { kind, d, g } of pictures) {
    const { solid, solids } = PROPS[kind];
    if (!solid) continue;
    for (const s of solids ?? [solid]) {
      // several boxes: each is compared with what stands around it only
      const [from, to] = solids ? [Math.max(0, s.x - 6), Math.min(d.w, s.x + s.w + 6)] : [0, d.w];
      let low = -1;
      let [left, right] = [d.w, -1];
      for (let y = 0; y < d.h; y += 1) for (let x = from; x < to; x += 1) {
        if (!opaque(g, x, y)) continue;
        low = y;
        // the lower half of the box: higher up a crown, a roof or an arm may reach further
        if (y < Math.round(s.y + s.h / 2) || y >= s.y + s.h) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      const off = { low: low + 1 - (s.y + s.h), left: left - s.x, right: right + 1 - (s.x + s.w) };
      assert.ok(Object.values(off).every((px) => Math.abs(px) <= near), `${d.key}: the picture and its solid box differ by ${JSON.stringify(off)}`);
    }
  }
});

test("solid boxes lie inside their pictures, and several fill the one around them", () => {
  for (const [kind, { w, h, solid, solids }] of Object.entries(PROPS)) {
    for (const s of [solid, ...(solids ?? [])].filter(Boolean)) assert.ok(s.x >= 0 && s.y >= 0 && s.w > 0 && s.h > 0 && s.x + s.w <= w && s.y + s.h <= h, kind);
    if (!solids) continue;
    const [x0, y0] = [Math.min(...solids.map((s) => s.x)), Math.min(...solids.map((s) => s.y))];
    const [x1, y1] = [Math.max(...solids.map((s) => s.x + s.w)), Math.max(...solids.map((s) => s.y + s.h))];
    assert.deepEqual(solid, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, kind);
  }
});

test("hedges and fences close around a yard without a gap, corners and gate included", () => {
  // "o" is the gate: two posts with the way in between them
  const plan = ["-----", "|...|", "|...|", "|...|", "--o.o--"];
  const [cols, rows] = [7, plan.length];
  for (const biome of BIOME_NAMES) for (const [along, across] of [["hedge", "hedgev"], ["fence", "fencev"]]) for (let variant = 0; variant < 3; variant += 1) {
    const props = [];
    plan.forEach((row, j) => [...row].forEach((c, i) => c !== "." && props.push({ kind: { "-": along, "|": across, o: "gatepost" }[c], x: 16 + i * 16, y: 16 + j * 16, variant, seed: i * 31 + j })));
    const world = { biome, props };
    const g = art.gridSurface((cols + 2) * 16, (rows + 2) * 16);
    for (const d of props.map((p) => propDrawable(p, world)).sort((a, b) => a.sortY - b.sortY)) d.paint(art.offsetSurface(g, d.x, d.y));
    // shut the gate, then try to get out from the middle of the yard
    for (let y = 80; y < 96; y += 1) for (let x = 48; x < 96; x += 1) g.px(x, y, "#000000");
    const seen = new Uint8Array(g.w * g.h);
    const todo = [[56, 56]];
    let out = null;
    while (todo.length && !out) {
      const [x, y] = todo.pop();
      if (x < 0 || y < 0 || x >= g.w || y >= g.h) out = [x, y];
      else if (!seen[y * g.w + x] && !there(g, x, y)) {
        seen[y * g.w + x] = 1;
        todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
    }
    assert.equal(out, null, `${biome} ${along} ${variant} has a gap`);
  }
});

test("a border knows its neighbours: a piece alone, in a row and at a corner are three pictures", () => {
  const key = (props, i = 0) => propDrawable(props[i], { biome: "meadow", props }).key;
  const at = (kind, x, y) => ({ kind, x, y, variant: 0 });
  for (const [along, across] of [["hedge", "hedgev"], ["fence", "fencev"]]) {
    const row = key([at(along, 16, 0), at(along, 0, 0), at(along, 32, 0)]);
    const corner = key([at(along, 16, 0), at(along, 32, 0), at(across, 16, 16)]);
    assert.notEqual(row, corner);
    // two pieces of one border always have the same look, whatever their seeds
    const look = (seed) => propDrawable({ ...at(along, 0, 0), seed }, { biome: "meadow", props: [] }).key;
    assert.equal(look(1), look(99999));
  }
  // the two posts of a gate leave the way between them open
  const posts = [at("gatepost", 0, 0), at("gatepost", 16, 0)];
  assert.equal(key(posts), key([posts[0]]));
});

test("there is something to see: several looks, slow movement, and never too many pictures", () => {
  const count = new Map();
  for (const { kind, biome, flip } of pictures) if (!flip) count.set(`${kind} ${biome}`, (count.get(`${kind} ${biome}`) ?? 0) + 1);
  for (const [name, n] of count) assert.ok(n <= 40, `${name}: ${n} pictures`);
  for (const biome of BIOME_NAMES) {
    for (const kind of ["tree", "bigtree", "rock"]) assert.ok(new Set(pictures.filter((p) => p.kind === kind && p.biome === biome).map((p) => p.d.key.split(":")[3])).size >= 8, `${biome} ${kind}`);
    assert.ok(Object.values(SIGHTS).filter((s) => s.places.includes(biome)).length >= 5, `${biome} has sights of its own`);
  }
});

test("every sight and every yard thing has its size, its places and a name", () => {
  for (const [kind, sight] of Object.entries(SIGHTS)) {
    assert.ok(sight.places.length && sight.places.every((place) => BIOME_NAMES.includes(place)), kind);
    assert.ok(sight.name === undefined || sight.name === null || [sight.name].flat().every((name) => typeof name === "string" && name), kind);
    assert.deepEqual([PROPS[kind].w, PROPS[kind].h], [sight.w, sight.h], kind);
  }
  for (const kind of Object.keys(YARD_PROPS)) assert.ok(PROPS[kind], kind);
});

test("a place has its own furniture: no two places share a picture", () => {
  const owner = new Map();
  for (const { kind, biome, flip, g, d } of pictures) {
    if (flip) continue;
    const print = `${kind} ${art.hashString(g.data.join())}`;
    assert.ok((owner.get(print) ?? biome) === biome, `${d.key} looks the same in ${owner.get(print)}`);
    owner.set(print, biome);
  }
});

test("what's written on a van reads right whichever way it stands", () => {
  const van = (flip) => pictures.find((p) => p.kind === "parked" && p.biome === "harbor" && p.flip === flip && p.d.key.startsWith("prop:harbor:parked:0:")).g;
  const [one, back] = [van(false), van(true)];
  for (let y = 12; y < 17; y += 1) for (let i = 0; i < 15; i += 1) assert.equal(back.data[y * back.w + 24 + i], one.data[y * one.w + 9 + i]);
});

test("odd input still gives a drawable", () => {
  const s = art.gridSurface(300, 200);
  for (const prop of [undefined, null, {}, { kind: "nothing", x: 1, y: 2, w: 20, h: 30 }, { kind: "tree", variant: Number.NaN, seed: Number.NaN }, { kind: "hedge" }, { kind: "gatepost", x: 0, y: 0, variant: -3, seed: -8 }, { kind: "pyramid", variant: 1.5, seed: 2.5 }])
    for (const world of [undefined, null, {}, { biome: "nowhere" }, { biome: "rift", props: null }, { biome: "cave", props: [null, {}, prop] }]) for (const t of [undefined, Number.NaN, -4, 1e9]) {
      const d = propDrawable(prop, world, t);
      assert.ok(typeof d.key === "string" && Number.isFinite(d.w) && Number.isFinite(d.sortY));
      d.paint(s);
    }
});

test("the pictures are pure: no page, no clock, no chance, only the painting modules", () => {
  const allowed = new Set(["world-art.js", "pixel-kit.js", "city-kit.js", "sight-kit.js", "sight-art.js", "yard-art.js", "tree-art.js", "beyond-art.js", "city-lights.js", "night-dress.js"]);
  for (const file of ["city-props.js", "sight-kit.js", "sight-art.js", "yard-art.js", "tree-art.js", "beyond-art.js"]) {
    const source = readFileSync(join(APP, file), "utf8");
    for (const [, from] of source.matchAll(/from "\.\/([^"]+)"/g)) assert.ok(allowed.has(from), `${file} imports ${from}`);
    assert.doesNotMatch(source, /\b(document|window|localStorage|fetch|Math\.random|Date\.now|performance)\b\s*[.(]|Math\.random/, file);
  }
});
