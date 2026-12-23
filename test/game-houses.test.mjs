// The houses (city-houses.js): nine places, eight kinds, and that what stops people is what they see standing there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const load = (file) => import(pathToFileURL(join(PV, file)).href);
const art = await load("world-art.js");
const { BIOME_NAMES, BIOMES, BUILDING_KINDS, ROOF_CLEAR } = await load("city-kit.js");
const { buildingDrawable, houseFoot, doorOf, signColor } = await load("city-houses.js");

// The smallest, a middling and the largest box of every kind, and some odd ones between.
const SIZES = {
  house: [[32, 48], [44, 60], [52, 66], [64, 72]], shop: [[48, 48], [64, 60], [80, 72]], tower: [[48, 96], [56, 128], [64, 160]], hall: [[80, 64], [104, 80], [128, 96]],
  hut: [[28, 36], [34, 42], [40, 48]], farm: [[64, 56], [80, 64], [96, 72]], block: [[64, 96], [80, 116], [96, 136]], mega: [[96, 176], [112, 208], [128, 240]],
};
const floorsOf = (kind, n) => (kind === "tower" || kind === "block" ? 4 : kind === "mega" ? 9 : 1 + (n & 1));
const house = (kind, w, h, n, at = {}) => ({ kind, x: 0, y: 0, w, h, floors: floorsOf(kind, n), variant: n & 3, seed: n * 7919 + w, ...at });
const middle = (kind, n) => house(kind, ...SIZES[kind][1], n);
function* everyHouse(seeds) {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (const [w, h] of SIZES[kind]) for (let n = 0; n < seeds; n += 1) yield { biome, b: house(kind, w, h, n), name: `${biome} ${kind} ${w}x${h} #${n}` };
}

// A drawable painted in the middle of a larger surface: how much of it lies in its box, and how much beside it.
function painted(d, room = 12) {
  const s = art.gridSurface(d.w + room * 2, d.h + room * 2);
  d.paint(art.offsetSurface(s, room, room));
  let [inside, outside, most] = [0, 0, 0];
  s.data.forEach((v, i) => {
    const alpha = v >>> 24;
    if (!alpha) return;
    const [x, y] = [(i % s.width) - room, Math.floor(i / s.width) - room];
    if (x >= 0 && y >= 0 && x < d.w && y < d.h) inside += 1; else outside += 1;
    most = Math.max(most, alpha);
  });
  return { inside, outside, most, print: art.hashString(s.data.join()) };
}
const picture = (b, biome, t = 0) => { const s = art.gridSurface(b.w, b.h); buildingDrawable(b, { biome }, t).paint(s); return s; };

test("every kind of building stands in its box, in every place", () => {
  for (const { biome, b, name } of everyHouse(2)) {
    const d = buildingDrawable({ ...b, x: 100, y: 40 }, { biome }, 1);
    assert.deepEqual([d.x, d.y, d.w, d.h, d.layer], [100, 40, b.w, b.h, 1], name);
    const p = painted(d);
    assert.equal(p.outside, 0, `${name} paints beside its box`);
    assert.ok(p.inside > b.w * b.h * 0.3, `${name} fills ${p.inside} of ${b.w * b.h} px`);
    assert.equal(p.most, 255, name);
    assert.equal(d.sortY, Math.max(...houseFoot({ ...b, x: 100, y: 40 }, biome).map((f) => f.y + f.h)) - 1, `${name} is sorted by where its walls stand`);
  }
});

test("a house somebody walks behind is seen through", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) {
    const clear = buildingDrawable(middle(kind, 3), { biome }, 1);
    const faded = buildingDrawable(middle(kind, 3), { biome }, 1, { faded: true });
    assert.notEqual(faded.key, clear.key);
    const p = painted(faded);
    assert.ok(p.inside > 0 && p.most < 200, `${biome} ${kind}: ${p.most}`);
  }
});

test("walls stop people where the picture has walls, two px off at most", () => {
  for (const { biome, b, name } of everyHouse(8)) {
    const { data } = picture(b, biome);
    const foot = houseFoot(b, biome);
    const ground = Math.max(...foot.map((f) => f.y + f.h));
    // the lowest painted and the lowest solid px of every column
    const columns = Array.from({ length: b.w }, (_, x) => x);
    const seen = columns.map((x) => { for (let y = b.h - 1; y >= 0; y -= 1) if (data[y * b.w + x] >>> 24 === 255) return y + 1; return 0; });
    const solid = columns.map((x) => Math.max(0, ...foot.filter((f) => x >= f.x && x < f.x + f.w).map((f) => f.y + f.h)));
    const near = (v) => v > ground - 10; // at the foot: a roof's edge or a sign higher up is no wall
    const [left, right] = [solid.findIndex(Boolean), solid.findLastIndex(Boolean)];
    assert.ok(Math.abs(left - seen.findIndex(near)) <= 2, `${name}: left ${left}, painted ${seen.findIndex(near)}`);
    assert.ok(Math.abs(right - seen.findLastIndex(near)) <= 2, `${name}: right ${right}, painted ${seen.findLastIndex(near)}`);
    for (let x = left + 2; x <= right - 2; x += 1) {
      // where two walls meet, the step between them may be a column or two to the side
      const off = Math.min(...[0, -1, 1, -2, 2].map((k) => Math.abs(seen[x] - solid[x + k])));
      assert.ok(off <= 2, `${name}: at ${x} painted down to ${seen[x]}, solid to ${solid[x]}`);
    }
  }
});

test("people can walk behind every house, and its walls stay in its box", () => {
  for (const { biome, b, name } of everyHouse(12)) {
    const foot = houseFoot({ ...b, x: 320, y: 160 }, biome);
    assert.ok(foot.length > 0, name);
    for (const f of foot) {
      assert.ok(f.y - 160 >= ROOF_CLEAR, `${name}: solid from ${f.y - 160}`);
      assert.ok(f.w > 0 && f.h > 0 && f.x >= 320 && f.x + f.w <= 320 + b.w && f.y + f.h <= 160 + b.h, `${name}: ${JSON.stringify(f)}`);
      assert.ok([f.x, f.y, f.w, f.h].every(Number.isInteger), name);
    }
  }
});

test("the way to a door ends in front of it, not in a wall", () => {
  for (const { biome, b, name } of everyHouse(12)) {
    const { x, y } = doorOf(b, biome);
    const foot = houseFoot(b, biome);
    assert.ok(Number.isInteger(x) && Number.isInteger(y) && y <= b.h, `${name}: ${x}, ${y}`);
    const under = foot.filter((f) => x >= f.x && x < f.x + f.w);
    assert.ok(under.length > 0, `${name}: no wall behind the door at ${x}`);
    const bottom = Math.max(...under.map((f) => f.y + f.h));
    assert.ok(y >= bottom && y - bottom <= 3, `${name}: the door's foot at ${y}, the wall's at ${bottom}`);
    assert.deepEqual(doorOf({ ...b, x: 900, y: 700 }, biome), { x, y }, `${name}: a door belongs to the box, wherever it stands`);
  }
});

test("two houses in a hundred alike at most, and ten in a street all differ", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) {
    const prints = Array.from({ length: kind === "mega" ? 10 : 100 }, (_, n) => art.hashString(picture(middle(kind, n), biome).data.join()));
    assert.equal(new Set(prints.slice(0, 10)).size, 10, `${biome} ${kind}: two of ten alike`);
    assert.ok(new Set(prints).size >= prints.length * 0.98, `${biome} ${kind}: ${new Set(prints).size} of ${prints.length} differ`);
  }
});

test("the same key always means the same picture, and another key another one", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (const n of [1, 6]) {
    const pictures = new Map();
    for (let t = 0; t < 24; t += 0.75) {
      const d = buildingDrawable(middle(kind, n), { biome }, t);
      const { print } = painted(d, 0);
      assert.equal(pictures.get(d.key) ?? print, print, `${d.key} at ${t}`);
      pictures.set(d.key, print);
    }
    assert.equal(new Set(pictures.values()).size, pictures.size, `${biome} ${kind}: two keys for one picture`);
  }
});

test("a house keeps its look: the same data, the same house, drawn again after many others", () => {
  const first = new Map();
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) first.set(`${biome} ${kind}`, painted(buildingDrawable(middle(kind, 5), { biome }, 2), 0).print);
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) assert.equal(painted(buildingDrawable({ ...middle(kind, 5) }, { biome }, 2), 0).print, first.get(`${biome} ${kind}`), `${biome} ${kind}`);
});

test("what moves on a house moves slowly, in a few pictures", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (let n = 0; n < 4; n += 1) {
    const keys = [];
    for (let t = 0; t < 36; t += 1 / 16) keys.push(buildingDrawable(middle(kind, n), { biome }, t).key);
    assert.ok(new Set(keys).size <= 16, `${biome} ${kind}: ${new Set(keys).size} pictures`);
    for (let from = 0; from + 16 < keys.length; from += 16) {
      const changes = keys.slice(from, from + 16).filter((key, i, all) => i && key !== all[i - 1]).length;
      assert.ok(changes <= 4, `${biome} ${kind}: ${changes} changes in a second`);
    }
  }
});

test("megatowers stand in the night city only; elsewhere they are towers", () => {
  const key = (kind, biome) => buildingDrawable(house(kind, 112, 208, 2, { floors: 9 }), { biome }, 0).key;
  for (const biome of BIOME_NAMES) (biome === "neon" ? assert.notEqual : assert.equal)(key("mega", biome), key("tower", biome), biome);
});

test("the night city's houses light the street in the colour of their signs", () => {
  const colors = Array.from({ length: 40 }, (_, n) => signColor(middle("shop", n), "neon"));
  assert.ok(colors.every((c) => /^#[0-9a-f]{6}$/i.test(c)), colors.join());
  assert.ok(new Set(colors).size >= 3, [...new Set(colors)].join());
});

test("a place can be given by its name, its colours or its world", () => {
  const b = middle("house", 4);
  assert.deepEqual(houseFoot(b, BIOMES.harbor), houseFoot(b, "harbor"));
  assert.deepEqual(houseFoot(b, { biome: "harbor" }), houseFoot(b, "harbor"));
  assert.deepEqual(doorOf(b, BIOMES.cave), doorOf(b, "cave"));
});

test("odd buildings don't break the painting", () => {
  const odd = [undefined, null, {}, { kind: "tower", w: NaN, h: -4, floors: 900, seed: "x" }, { kind: "castle", x: NaN, y: 0 }, { kind: "mega", w: 9999, h: 9999 }, { kind: "hut", w: 1, h: 1 }];
  for (const biome of [...BIOME_NAMES, "nowhere", undefined]) for (const b of odd) for (const t of [0, NaN, -3]) {
    const d = buildingDrawable(b, { biome }, t);
    d.paint(art.gridSurface(d.w, d.h));
    assert.ok(houseFoot(b, biome).length > 0);
    assert.ok(Number.isFinite(doorOf(b, biome).x) && Number.isFinite(doorOf(b, biome).y));
  }
});

// About 1-3 ms a house and 6 a megatower on a laptop; the limits leave room for a busy machine.
test("a new house is drawn within a frame, and asking where it stands costs next to nothing", () => {
  const spent = (list) => { const from = performance.now(); for (const [b, biome] of list) buildingDrawable(b, { biome }, 0).paint(art.gridSurface(b.w, b.h)); return (performance.now() - from) / list.length; };
  const kinds = BUILDING_KINDS.filter((kind) => kind !== "mega");
  const each = spent(BIOME_NAMES.flatMap((biome) => kinds.flatMap((kind) => [501, 502, 503].map((n) => [middle(kind, n), biome]))));
  assert.ok(each < 18, `${each.toFixed(1)} ms a house`);
  const mega = spent(Array.from({ length: 12 }, (_, n) => [middle("mega", 600 + n), "neon"]));
  assert.ok(mega < 60, `${mega.toFixed(1)} ms a megatower`);
  const from = performance.now();
  for (const biome of BIOME_NAMES) for (let n = 0; n < 200; n += 1) { houseFoot(middle("house", n), biome); doorOf(middle("shop", n), biome); }
  const ask = (performance.now() - from) / (BIOME_NAMES.length * 400);
  assert.ok(ask < 0.4, `${ask.toFixed(3)} ms a question`);
});

test("the houses use only their neighbours and nothing of the browser", () => {
  const source = readFileSync(join(PV, "city-houses.js"), "utf8");
  const from = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
  assert.ok(from.length > 0 && from.every((f) => ["./world-art.js", "./city-kit.js"].includes(f)), from.join());
  assert.doesNotMatch(source, /\b(document|window|Math\.random|Date\.now|fetch)\b\(?/);
});
