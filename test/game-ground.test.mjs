// The city's fabric (city-ground.js): the ground in chunks, houses, street furniture and the map of view 1.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const load = (file) => import(pathToFileURL(join(PV, file)).href);
const art = await load("world-art.js");
const kit = await load("city-kit.js");
const ground = { ...(await load("city-ground.js")), ...(await load("city-props.js")), ...(await load("city-houses.js")), ...(await load("city-map.js")) };
const { buildWorld } = await load("world-model.js");
const { BIOME_NAMES, BUILDING_KINDS, CHUNK, PROPS, SITE, SURFACE: S, TILE } = kit;

const task = (id, wave) => ({ id, title: id, wave, objective: "O01", status: "TODO" });
const PLAN = { plan: { title: "Map" }, inFlight: [], milestones: [["M01", ["T001", "T002"]], ["M02", ["T003"]], ["M03", []]].map(([id, ids]) => ({ id, title: id, mode: "light", objectives: [], tasks: ids.map((t, k) => task(t, k + 1)) })) };

// A small city with every surface in it, so these tests don't depend on how the layout is planned.
function town(biome, seed = 7) {
  const [tilesW, tilesH] = [64, 56];
  const surface = new Uint8Array(tilesW * tilesH).fill(S.GROUND);
  const fill = (x, y, w, h, code) => { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) if (i >= 0 && j >= 0 && i < tilesW && j < tilesH) surface[j * tilesW + i] = code; };
  fill(0, 0, tilesW, 3, S.EDGE);
  fill(0, 0, 3, tilesH, S.EDGE);
  fill(0, tilesH - 7, tilesW, 7, S.EDGE);
  fill(tilesW - 4, 0, 4, tilesH, S.EDGE);
  fill(3, 40, 57, 5, S.WATER);
  fill(28, 6, 5, 43, S.WALK);
  fill(29, 6, 3, 43, S.ROAD);
  fill(4, 30, 56, 3, S.ROAD);
  fill(29, 40, 3, 5, S.BRIDGE);
  fill(29, 34, 3, 2, S.CROSSING);
  fill(8, 34, 12, 5, S.PARK);
  fill(6, 20, 10, 8, S.PLAZA);
  fill(36, 8, SITE.w / TILE, SITE.h / TILE - 2, S.SITE);
  fill(8, 6, 4, 4, S.LOT);
  fill(13, 8, 14, 2, S.ALLEY);
  const props = [];
  const kinds = Object.keys(PROPS);
  kinds.forEach((kind, i) => props.push({ kind, x: 60 + (i % 9) * 90, y: 150 + Math.floor(i / 9) * 150, w: PROPS[kind].w, h: PROPS[kind].h, variant: i % 4, seed: i * 977, flip: i % 2 === 1 }));
  const buildings = BUILDING_KINDS.map((kind, i) => ({ id: `b${i}`, kind, x: 70 + i * 110, y: 340, w: [48, 64, 56, 104][i], h: [60, 64, 128, 80][i], floors: [2, 1, 5, 1][i], variant: i, seed: i * 31 + 5 }));
  const lots = [{ taskId: "T001", x: 128, y: 96, wave: 1 }];
  return {
    seed, biome, empty: false, tilesW, tilesH, w: tilesW * TILE, h: tilesH * TILE, spawn: { x: 480, y: 500 }, solid: [], things: [{ kind: "gate", x: 440, y: 440, w: 60, h: 60 }, { kind: "charter", x: 120, y: 400, w: 100, h: 90, state: "staked" }], surface, props, buildings,
    streets: [{ name: "Main", points: [[488, 96], [488, 784]], width: 48 }, { name: null, points: [[64, 504], [700, 504], [960, 504]], width: 48 }],
    site: { x: 36 * TILE, y: 8 * TILE },
    yards: [
      { milestoneId: "M01", title: "Core", stage: "approved", staked: false, rect: { x: 112, y: 80, w: 320, h: 120 }, lots, plots: [] },
      { milestoneId: "M02", title: "A district with quite a long name for a small map", stage: "draft", staked: true, rect: { x: 560, y: 560, w: 200, h: 70 }, lots: [], plots: [{ x: 570, y: 562, w: 64, h: 64 }] },
    ],
  };
}
const chunkOf = (world, cx, cy) => {
  const s = art.gridSurface(CHUNK, CHUNK);
  ground.paintCityChunk(s, world, cx, cy);
  return s;
};
// Paints a drawable on a sheet with room around it: what falls outside its box is a mistake.
function painted(d, room = 12) {
  const s = art.gridSurface(d.w + room * 2, d.h + room * 2);
  d.paint(art.offsetSurface(s, room, room));
  let inside = 0;
  let outside = 0;
  for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) if (s.data[y * s.w + x] >>> 24) x >= room && y >= room && x < room + d.w && y < room + d.h ? (inside += 1) : (outside += 1);
  return { inside, outside, print: art.hashString(s.data.join()) };
}

test("every piece of street furniture stands in its box, in every environment", () => {
  for (const biome of BIOME_NAMES) for (const [kind, size] of Object.entries(PROPS)) for (let variant = 0; variant < 4; variant += 1) {
    const d = ground.propDrawable({ kind, x: 40, y: 50, variant, seed: variant * 1311, flip: variant % 2 === 1 }, { biome }, variant * 0.3);
    assert.deepEqual([d.x, d.y, d.w, d.h], [40, 50, size.w, size.h], `${biome} ${kind}`);
    assert.ok([0, 0.5, 1].includes(d.layer) && d.sortY >= 50 && d.sortY <= 50 + size.h, `${biome} ${kind} feet`);
    const { inside, outside } = painted(d);
    assert.ok(inside > size.w * size.h * 0.06, `${biome} ${kind} ${variant} is empty: ${inside} px`);
    assert.equal(outside, 0, `${biome} ${kind} ${variant} leaves its box`);
  }
});

test("every kind of building stands in its box, at every size the layout uses", () => {
  const sizes = { house: [[32, 48], [44, 60], [62, 72]], shop: [[48, 48], [64, 60], [80, 72]], tower: [[48, 96], [56, 128], [64, 160]], hall: [[80, 64], [104, 80], [128, 96]] };
  for (const biome of BIOME_NAMES) for (const kind of BUILDING_KINDS) for (const [i, [w, h]] of sizes[kind].entries()) for (const seed of [3, 4004]) {
    const building = { id: "b", kind, x: 100, y: 200, w, h, floors: kind === "tower" ? 3 + i : 1 + (i > 0), variant: i, seed };
    const d = ground.buildingDrawable(building, { biome }, 1);
    assert.deepEqual([d.x, d.y, d.w, d.h, d.layer], [100, 200, w, h, 1]);
    assert.ok(d.sortY > 200 + h - 6 && d.sortY <= 200 + h);
    const { inside, outside } = painted(d);
    assert.ok(inside > w * h * 0.3, `${biome} ${kind} ${w}x${h} is almost empty`);
    assert.equal(outside, 0, `${biome} ${kind} ${w}x${h} leaves its box`);
    const faded = ground.buildingDrawable(building, { biome }, 1, { faded: true });
    assert.notEqual(faded.key, d.key);
    const s = art.gridSurface(w, h);
    faded.paint(s);
    assert.ok(s.data.every((value) => value >>> 24 < 200), "faded lets the player show through");
  }
});

test("a street of ten houses has no two alike", () => {
  for (const biome of BIOME_NAMES) {
    const prints = new Set();
    for (let i = 0; i < 10; i += 1) prints.add(painted(ground.buildingDrawable({ kind: "house", w: 48, h: 60, floors: 1, variant: i % 4, seed: i * 7919 }, { biome }, 0)).print);
    assert.equal(prints.size, 10, biome);
  }
});

test("the same key always means the same picture, and another picture another key", () => {
  const check = (make, label) => {
    const byKey = new Map();
    const byPrint = new Map();
    for (const d of make) {
      const { print } = painted(d, 0);
      const at = `${print}:${d.w}x${d.h}`;
      assert.equal(byKey.get(d.key) ?? at, at, `${label}: ${d.key} has two pictures`);
      assert.equal(byPrint.get(at) ?? d.key, d.key, `${label}: ${d.key} and ${byPrint.get(at)} are the same picture`);
      byKey.set(d.key, at);
      byPrint.set(at, d.key);
    }
  };
  for (const biome of BIOME_NAMES) {
    for (const kind of Object.keys(PROPS)) {
      const all = [];
      for (let variant = 0; variant < 12; variant += 1) for (const flip of [false, true]) for (let t = 0; t < 3.2; t += 0.25) all.push(ground.propDrawable({ kind, x: 0, y: 0, variant, seed: 0, flip }, { biome }, t));
      check(all, `${biome} ${kind}`);
    }
    for (const kind of BUILDING_KINDS) for (const seed of [1, 2, 3, 12, 77]) {
      const all = [];
      for (let t = 0; t < 24; t += 0.75) for (const faded of [false, true]) all.push(ground.buildingDrawable({ kind, w: 60, h: 96, floors: 3, variant: 1, seed }, { biome }, t, { faded }));
      check(all, `${biome} ${kind} ${seed}`);
    }
  }
});

test("neighbouring chunks agree at the seam", () => {
  for (const biome of BIOME_NAMES) {
    const world = town(biome);
    const [a, b, c, d] = [chunkOf(world, 0, 0), chunkOf(world, 1, 0), chunkOf(world, 0, 1), chunkOf(world, 1, 1)];
    // the same ground painted as one piece across all four corners
    const half = CHUNK / 2;
    const whole = art.gridSurface(CHUNK, CHUNK);
    ground.paintCityRect(whole, world, half, half, CHUNK, CHUNK);
    let wrong = 0;
    for (let y = 0; y < CHUNK; y += 1) for (let x = 0; x < CHUNK; x += 1) {
      const [px, py] = [(x + half) % CHUNK, (y + half) % CHUNK];
      const from = x < half ? (y < half ? a : c) : y < half ? b : d;
      if (from.data[py * CHUNK + px] !== whole.data[y * CHUNK + x]) wrong += 1;
    }
    assert.equal(wrong, 0, `${biome}: ${wrong} px differ`);
    assert.ok(a.data.every((value) => value >>> 24 === 255), `${biome}: no holes in the ground`);
  }
});

test("the ground is the same through any surface, and for the same world twice", () => {
  const world = town("harbor");
  const direct = chunkOf(world, 1, 2);
  const s = art.gridSurface(CHUNK, CHUNK);
  ground.paintCityChunk({ w: CHUNK, h: CHUNK, px: s.px, rect: s.rect }, world, 1, 2);
  assert.deepEqual(s.data, direct.data);
  assert.deepEqual(chunkOf(town("harbor"), 1, 2).data, direct.data);
  assert.notDeepEqual(chunkOf(town("harbor", 8), 1, 2).data, direct.data, "another seed, another ground");
});

test("every environment has its own ground", () => {
  const prints = new Set(BIOME_NAMES.map((biome) => art.hashString(chunkOf(town(biome), 1, 1).data.join())));
  assert.equal(prints.size, BIOME_NAMES.length);
});

test("the map paints every environment, and marks the chosen district", () => {
  for (const biome of BIOME_NAMES) {
    const world = town(biome);
    const info = { demo: true, statuses: new Map([["T001", "BUILDING"]]), progress: new Map([["M01", { done: 1, total: 3 }]]), dots: [{ x: 300, y: 300, color: "#ff9a1a" }], pings: [{ x: 500, y: 200 }], player: { x: 480, y: 500 }, cursor: 0, title: "Demo", t: 0.1, build: { name: "Rocket", placed: 2, total: 9 } };
    const paint = (more) => {
      const s = art.gridSurface(480, 270);
      ground.paintCityMap(s, world, { ...info, ...more });
      return s;
    };
    const first = paint();
    assert.ok(first.data.every((value) => value >>> 24 === 255), `${biome}: the map fills the screen`);
    assert.deepEqual(paint().data, first.data, "what's kept isn't painted over");
    assert.notDeepEqual(paint({ cursor: 1 }).data, first.data);
    assert.notDeepEqual(paint({ build: { name: "Rocket", placed: 9, total: 9 } }).data, first.data);
  }
});

test("the signpost is on every map: it can be chosen and clicked, and so can the districts", () => {
  for (const biome of BIOME_NAMES) for (const visit of [false, true]) {
    const world = buildWorld(PLAN, null, { biome, seed: 5, visit });
    const label = `${biome}${visit ? ", on a visit" : ""}`;
    const paint = (cursor, more = {}) => {
      const s = art.gridSurface(480, 270);
      ground.paintCityMap(s, world, { cursor, t: 0.4, visiting: visit ? { here: "Here", home: "in the night city" } : null, ...more });
      return s;
    };
    const way = world.yards.length; // the cursor counts it after the last district
    assert.notDeepEqual(paint(way).data, paint(way + 1).data, `${label}: chosen, it lights up`);
    assert.notDeepEqual(paint(way, { cars: [{ x: world.wayout.arrive.x, y: world.wayout.arrive.y, long: true }] }).data, paint(way).data, `${label}: the traffic is on the map`);
    const found = new Set();
    for (let y = 0; y < 270; y += 2) for (let x = 0; x < 480; x += 2) found.add(ground.mapSpot(world, x, y));
    assert.deepEqual([...found].filter((spot) => spot !== null).sort((a, b) => a - b), Array.from({ length: way + 1 }, (_, k) => k), label);
    // the owner's pin on the signpost: the label looks for another place, and a click finds it there
    const { ring } = world.wayout;
    const spots = (player) => {
      let n = 0;
      for (let y = 0; y < 270; y += 1) for (let x = 0; x < 480; x += 1) n += ground.mapSpot(world, x, y, player) === way ? x * 7 + y : 0;
      return n;
    };
    assert.notEqual(spots({ x: ring.x, y: ring.y + 90 }), spots(null), label);
  }
});

test("odd worlds don't break the painting", () => {
  const worlds = [
    {},
    { biome: "atlantis", tilesW: 20, tilesH: 20 },
    { biome: "neon", tilesW: 20, tilesH: 20, w: 320, h: 320, surface: new Uint8Array(3), yards: null, props: null, buildings: null, streets: null, site: null, things: null },
    { biome: "snow", seed: NaN, tilesW: 20, tilesH: 20, surface: new Uint8Array(400).fill(S.WATER), yards: [{ rect: null }, {}], streets: [{ points: [[1, 2]] }, { points: [[NaN, 1], [2, 3]] }, {}], props: [{ kind: "tree" }, { kind: "ufo", x: 3, y: 4, w: 10, h: 10 }], buildings: [{ kind: "castle", x: NaN, y: 0 }] },
    { ...town("rust"), surface: new Uint8Array(64 * 56).fill(200) },
  ];
  for (const world of worlds) {
    const s = art.gridSurface(CHUNK, CHUNK);
    for (const [cx, cy] of [[0, 0], [-1, 3], [40, 40]]) ground.paintCityChunk(s, world, cx, cy);
    const map = art.gridSurface(480, 270);
    ground.paintCityMap(map, world, {});
    ground.paintCityMap(map, world, { cursor: 9, dots: [{}], pings: [{ x: NaN, y: 1 }], player: {}, build: {}, t: NaN });
    ground.paintCityMap(map, world);
    for (const prop of world.props ?? []) painted(ground.propDrawable(prop, world, NaN));
    for (const b of world.buildings ?? []) painted(ground.buildingDrawable(b, world));
  }
  for (const odd of [undefined, null, {}, { kind: "tree", variant: NaN, seed: "x" }]) painted(ground.propDrawable(odd, { biome: "meadow" }, 1));
  for (const odd of [undefined, null, {}, { kind: "tower", w: NaN, h: -4, floors: 900, seed: "x" }]) painted(ground.buildingDrawable(odd, { biome: "sand" }, 1));
});

test("a chunk is painted fast enough to walk on", () => {
  for (const biome of BIOME_NAMES) {
    const world = town(biome);
    chunkOf(world, 0, 0);
    const from = performance.now();
    for (let i = 1; i < 9; i += 1) chunkOf(world, i % 4, Math.floor(i / 4));
    const each = (performance.now() - from) / 8;
    // ~10 ms on a laptop; the limit leaves room for a busy build machine
    assert.ok(each < 120, `${biome}: ${each.toFixed(1)} ms a chunk`);
  }
});

test("the file keeps to the rules: imports only its neighbours", () => {
  const source = readFileSync(join(PV, "city-ground.js"), "utf8");
  const imports = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
  assert.deepEqual(imports.sort(), ["./city-kit.js", "./world-art.js"]);
});
