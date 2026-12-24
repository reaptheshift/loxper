// The houses (city-houses.js): nine places, eight kinds, and that what stops people is what they see standing there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const art = await load("world-art.js");
const { BIOME_NAMES, BIOMES, BUILDING_KINDS, ROOF_CLEAR } = await load("city-kit.js");
const { buildingDrawable, houseFoot, doorOf, signColor, glyph } = await load("city-houses.js");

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
    const [x, y] = [(i % s.w) - room, Math.floor(i / s.w) - room];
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
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) {
    const n = kind.length;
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

// The night city's writing is strokes picked by dice, and dice once drew a swastika.
test("no made-up letter is a hooked cross", () => {
  const signs = new Map();
  for (const size of [5, 7, 9]) for (let style = 0; style < 3; style += 1) for (let seed = 0; seed < 4000; seed += 1) {
    const s = art.gridSurface(size, size);
    glyph(s, 0, 0, size, seed, style, "#ffffff");
    const rows = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => s.data[y * size + x] !== 0));
    signs.set(`${size} ${style}\n${rows.map((row) => row.map((v) => (v ? "#" : ".")).join("")).join("\n")}`, rows);
  }
  assert.ok(signs.size > 100, `${signs.size} different ones`);
  const isHooked = (on) => {
    const e = on.length - 1;
    const m = e >> 1;
    const spin = (a) => a.map((row, y) => row.map((_, x) => a[e - x][y]));
    const flip = (a) => a.map((row) => [...row].reverse());
    const same = (a, b) => a.every((row, y) => row.every((v, x) => v === b[y][x]));
    const turns = [on, spin(on), spin(spin(on)), spin(spin(spin(on)))];
    if (turns.some((a) => same(a, flip(on)))) return false; // the same in a mirror: bent no way round
    if (same(on, turns[1])) return true;
    const cross = on[m].every(Boolean) && on.every((row) => row[m]);
    const right = turns.filter((a) => a[0].slice(m).every(Boolean) && !a[0][0]).length;
    const left = turns.filter((a) => a[0].slice(0, m + 1).every(Boolean) && !a[0][e]).length;
    return cross && Math.max(right, left) >= 2;
  };
  const bad = ["#.###", "#.#..", "#####", "..#.#", "###.#"].map((row) => [...row].map((v) => v === "#"));
  assert.ok(isHooked(bad) && isHooked(bad.map((row) => [...row].reverse())), "the check knows one, either way round");
  for (const [name, rows] of signs) assert.ok(!isHooked(rows), name);
});

// Lattices, mats, tiles and rugs come from dice too: four arms of one colour, bent the same way round, with nothing
// between them, straight or turned by 45 degrees. One hook missing counts.
// Somewhere in a picture, a cross whose four ends all turn the same way, straight or on its corner → where, or null.
const hooked = (data, w, h) => {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[y * w + x]);
  for (const [ux, uy, vx, vy] of [[1, 0, 0, 1], [1, 1, -1, 1]]) for (let y = 3; y < h - 3; y += 1) for (let x = 3; x < w - 3; x += 1) {
    const c = at(x, y);
    const on = (a, b) => at(x + ux * a + vx * b, y + uy * a + vy * b) === c;
    if (c >>> 24 < 128) continue;
    for (let r = 1; r < 15 && on(r, 0) && on(-r, 0) && on(0, r) && on(0, -r); r += 1) {
      if (r < 3) continue;
      const share = (a, b, da, db) => { let k = 0; for (let i = 1; i <= r; i += 1) if (on(a + da * i, b + db * i)) k += 1; return k / r; };
      let between = 0;
      for (let j = 1; j < r; j += 1) for (let i = 1; i < r; i += 1) for (const [a, b] of [[i, j], [i, -j], [-i, j], [-i, -j]]) if (on(a, b)) between += 1;
      if (between > (r - 1) ** 2 * 4 * 0.3) continue;
      const bent = (s) => [share(0, -r, s, 0), share(r, 0, 0, s), share(0, r, -s, 0), share(-r, 0, 0, -s)];
      for (const s of [1, -1]) if (bent(s).filter((v) => v > 0.7).length >= 3 && bent(-s).filter((v) => v <= 0.5).length >= 3) return `${x}, ${y}`;
    }
  }
  return null;
};

test("no pattern on a house makes one either", () => {
  for (const turned of [false, true]) {
    const s = art.gridSurface(24, 24);
    const dot = (a, b) => s.rect(12 + (turned ? a - b : a), 12 + (turned ? a + b : b), 1, 1, "#ffffff");
    for (let i = -4; i <= 4; i += 1) { dot(i, 0); dot(0, i); }
    for (let i = 0; i <= 4; i += 1) { dot(i, -4); dot(4, i); dot(-i, 4); dot(-4, -i); }
    assert.ok(hooked(s.data, 24, 24), "the check knows one");
  }
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (let n = 0; n < (biome === "neon" ? 16 : 5); n += 1) {
    const b = middle(kind, n);
    assert.equal(hooked(picture(b, biome).data, b.w, b.h), null, `${biome} ${kind} #${n}`);
  }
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

// ---- the hours (world.time)

const { darkAt } = await load("world-day.js");
const at = (biome, hour, more = {}) => ({ biome, ...more, time: { hour, dark: darkAt(biome, hour) } });
const ofGlow = (b, world, t = 0) => { const d = buildingDrawable(b, world, t); const s = art.gridSurface(d.w, d.h); d.glow?.paint(s); return s.data; };
const bright = (b, world) => ofGlow(b, world).reduce((n, v) => n + (v >>> 24 > 200), 0);
const brightness = (kind, biome, hour, many = 24) => { let sum = 0; for (let n = 0; n < many; n += 1) sum += bright(middle(kind, n), at(biome, hour)); return sum / many; };

test("without a clock it's an ordinary day: nothing shines, and the picture is the one it always was", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) {
    const b = middle(kind, 11);
    const d = buildingDrawable(b, { biome }, 2);
    assert.equal(d.glow ?? d.light, undefined, `${biome} ${kind}`);
    const print = painted(d).print;
    buildingDrawable(b, at(biome, 22), 2).paint(art.gridSurface(b.w, b.h)); // a night in between changes nothing
    const again = buildingDrawable(b, { biome, time: undefined }, 2);
    assert.deepEqual([again.key, painted(again).print], [d.key, print], `${biome} ${kind}`);
  }
});

test("at every hour a key means one picture, and so does the key of what shines", () => {
  for (const biome of BIOME_NAMES) for (const kind of ["house", "shop", "hall", biome === "neon" ? "mega" : "block"]) {
    const b = middle(kind, 21);
    const seen = [new Map(), new Map()];
    for (const hour of [1.5, 5.2, 12, 18.4, 20.3, 23]) for (const t of [0, 0.6]) {
      const d = buildingDrawable(b, at(biome, hour), t);
      assert.equal(Boolean(d.glow || d.light) && darkAt(biome, hour) === 0, false, `${biome} ${kind} shines at ${hour}, in daylight`);
      for (const [i, one] of [d, d.glow && { ...d, ...d.glow }].entries()) {
        if (!one) continue;
        const p = painted(one);
        assert.equal(p.outside, 0, `${biome} ${kind} at ${hour} paints beside its box`);
        assert.equal(seen[i].get(one.key) ?? p.print, p.print, `${biome} ${kind} at ${hour}: ${one.key}`);
        seen[i].set(one.key, p.print);
      }
    }
    for (const known of seen) assert.equal(new Set(known.values()).size, known.size, `${biome} ${kind}: two keys for one picture`);
  }
});

test("a house has a handful of pictures in a day, and the same hour always gives the same one", () => {
  for (const biome of BIOME_NAMES) {
    let sum = 0;
    for (const kind of ["house", "shop", "block"]) for (let n = 0; n < 4; n += 1) {
      const b = middle(kind, 40 + n);
      const keys = Array.from({ length: 96 }, (_, i) => buildingDrawable(b, at(biome, i / 4), 0).key);
      sum += new Set(keys).size;
      assert.ok(new Set(keys).size <= 20, `${biome} ${kind}: ${new Set(keys).size}`);
      assert.equal(buildingDrawable(b, at(biome, 20.25), 0).key, keys[81]);
    }
    assert.ok(sum / 12 < 11, `${biome}: ${(sum / 12).toFixed(1)} pictures a house and day`);
  }
});

test("windows light up one by one at dusk, most are dark by one, and a few people are up before the sun", () => {
  for (const [biome, ...hours] of [["meadow", 19.5, 21.3, 2.5], ["harbor", 19.5, 21.3, 2.5], ["snow", 16.2, 19, 2.5]]) {
    const [dusk, evening, night] = hours.map((hour) => brightness("house", biome, hour));
    assert.ok(dusk < evening && night < evening * 0.6, `${biome}: ${[dusk, evening, night].map(Math.round)}`);
  }
  let early = 0;
  for (let n = 0; n < 120; n += 1) early += bright(middle("house", n), at("meadow", 5.3)) > bright(middle("house", n), at("meadow", 3.5));
  assert.ok(early >= 8 && early <= 40, `${early} of 120 up at five`);
});

test("shops shut in the evening; the pub stays open, the baker is up at four, the bazaar goes on until eleven", () => {
  assert.ok(brightness("shop", "snow", 17) > brightness("shop", "snow", 19.5) * 1.3);
  assert.ok(brightness("shop", "sand", 21.5) > brightness("shop", "sand", 24 - 0.1) * 1.3);
  const street = Array.from({ length: 12 }, (_, n) => ({ ...middle("shop", 60 + n), x: n * 90, y: 100 }));
  const world = { buildings: street, spots: [{ kind: "market", x: 200, y: 120, w: 60, h: 60 }] };
  const lit = (hour) => { const moment = { ...world, ...at("meadow", hour) }; return street.map((b) => bright(b, moment)); };
  const [evening, four] = [lit(23.8), lit(4.3)];
  assert.ok(evening.indexOf(Math.max(...evening)) >= 0 && evening.filter((n) => n > Math.max(...evening) * 0.6).length <= 5, `open at midnight: ${evening}`);
  assert.ok(Math.max(...four) > 60 && four.filter((n) => n > Math.max(...four) * 0.6).length <= 4, `open at four: ${four}`);
});

test("the night city is brightest at night, and by day its signs are off", () => {
  const colourful = (hour) => { let sum = 0; for (let n = 0; n < 10; n += 1) for (const kind of ["tower", "block", "mega"]) { const b = middle(kind, n); const s = art.gridSurface(b.w, b.h); buildingDrawable(b, at("neon", hour), 0).paint(s); for (const v of s.data) { const c = [v & 255, (v >>> 8) & 255, (v >>> 16) & 255]; sum += v >>> 24 === 255 && Math.max(...c) > 200 && Math.max(...c) - Math.min(...c) > 70; } } return sum; };
  const [noon, night, five] = [13, 23, 5].map(colourful);
  assert.ok(night > noon * 1.6 && night > five * 1.15 && five > noon * 0.9, `${[noon, night, five]}`);
});

test("chimneys smoke in the morning and the evening, and all night in the snow", () => {
  const smoking = (biome, hour) => { let many = 0; for (let n = 0; n < 40; n += 1) { const b = middle("house", n); many += new Set([0, 0.25, 0.5, 0.75].map((t) => buildingDrawable(b, at(biome, hour), t).key)).size > 1; } return many; };
  const [morning, noon, evening, night] = [7, 13, 19, 2].map((hour) => smoking("meadow", hour));
  assert.ok(morning > noon * 1.5 && evening > noon * 1.5 && night <= 4, `the river town: ${[morning, noon, evening, night]}`);
  assert.ok(smoking("snow", 2) >= 24, `the snow at night: ${smoking("snow", 2)}`);
});

test("smoke rises above a house, and the house stays where it stands", () => {
  let risen = 0;
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (const hour of [7, 19, 23]) {
    const b = { ...middle(kind, 31), x: 60, y: 90 };
    const d = buildingDrawable(b, at(biome, hour), 0);
    assert.deepEqual([d.x, d.w, d.y + d.h, d.sortY], [b.x, b.w, b.y + b.h, buildingDrawable(b, { biome }, 0).sortY], `${biome} ${kind} at ${hour}`);
    assert.ok(d.y <= b.y && d.y >= b.y - 48, `${biome} ${kind}: ${b.y - d.y} px of sky, the page looks 48 px down for a house`);
    risen += d.y < b.y;
  }
  assert.ok(risen > 20, `${risen} with smoke above them`);
});

test("light falls in front of a house: few pools, near it, as the page wants them", () => {
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (let n = 0; n < 5; n += 1) {
    const b = { ...middle(kind, n), x: 300, y: 200 };
    const list = buildingDrawable(b, at(biome, 21.5), 0).light ?? [];
    assert.ok(list.length <= 2, `${biome} ${kind}: ${list.length}`);
    for (const { x, y, r, color, power } of list) {
      assert.ok(r >= 12 && r <= 110 && power > 0 && power <= 1 && /^#[0-9a-f]{6}$/.test(color), JSON.stringify({ r, power, color }));
      assert.ok(x >= b.x && x <= b.x + b.w && y > b.y + b.h - 14 && y < b.y + b.h + 14, `${biome} ${kind} #${n}: ${x},${y}`);
    }
  }
});

test("no light makes a hooked cross either, and an hour costs next to nothing", () => {
  for (const biome of ["neon", "rift", "sand"]) for (const kind of BUILDING_KINDS) for (const hour of [13, 23]) {
    const b = middle(kind, 7);
    const s = art.gridSurface(b.w, b.h);
    buildingDrawable(b, at(biome, hour), 0).paint(s);
    assert.equal(hooked(s.data, b.w, b.h), null, `${biome} ${kind} at ${hour}`);
  }
  const street = Array.from({ length: 40 }, (_, n) => middle("house", n));
  for (const b of street) buildingDrawable(b, at("meadow", 21), 0);
  const from = performance.now();
  for (let i = 0; i < 100; i += 1) for (const b of street) buildingDrawable(b, at("meadow", 21), i / 60);
  const each = (performance.now() - from) / 100;
  assert.ok(each < 6, `${each.toFixed(2)} ms for a street of forty`); // about 0.1 on a laptop
});

test("the houses use only their neighbours and nothing of the browser", () => {
  const source = readFileSync(join(APP, "city-houses.js"), "utf8");
  const from = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
  assert.ok(from.length > 0 && from.every((f) => ["./world-art.js", "./city-kit.js", "./pixel-kit.js", "./city-props.js", "./world-day.js", "./folk-day.js"].includes(f)), from.join());
  assert.doesNotMatch(source, /\b(document\.|window\.|localStorage|Math\.random|Date\.now|fetch\()/);
});
