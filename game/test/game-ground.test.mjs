// The ground (city-ground.js and ground-*.js) and the map of view 1 (city-map.js, map-*.js). Houses and what stands in the
// streets have tests of their own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const art = await load("world-art.js");
const kit = await load("city-kit.js");
const ground = await load("city-ground.js");
const map = await load("city-map.js");
const signs = await load("map-signs.js");
const { routeOf, ROUTES } = await load("world-map.js");
const { buildWorld } = await load("world-model.js");
const { BIOME_NAMES, CHUNK, SURFACE: S, TILE } = kit;
const { w: VW, h: VH } = art.VIEW;

const task = (id, wave) => ({ id, title: id, wave, objective: "O01", status: "TODO" });
const PLAN = { plan: { title: "Map" }, inFlight: [], milestones: [["M01", ["T001", "T002"]], ["M02", ["T003"]], ["M03", []]].map(([id, ids]) => ({ id, title: id, mode: "light", objectives: [], tasks: ids.map((t, k) => task(t, k + 1)) })) };
const worlds = new Map();
const real = (biome, visit = false) => {
  const key = `${biome}:${visit}`;
  if (!worlds.has(key)) worlds.set(key, buildWorld(PLAN, null, { biome, seed: 5, visit }));
  return worlds.get(key);
};

// A small land with every surface in it, many beside each other, so these tests don't depend on how a world is planned.
function land(biome, seed = 7) {
  const [tilesW, tilesH] = [72, 64];
  const surface = new Uint8Array(tilesW * tilesH).fill(S.GROUND);
  const high = new Uint8Array(tilesW * tilesH);
  const fill = (x, y, w, h, code, level = null) => { for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) if (i >= 0 && j >= 0 && i < tilesW && j < tilesH) { surface[j * tilesW + i] = code; if (level !== null) high[j * tilesW + i] = level; } };
  fill(0, 0, tilesW, 3, S.EDGE);
  fill(0, 0, 3, tilesH, S.EDGE);
  // hills in the north: two terraces, a way up through both, snow on top
  fill(3, 3, 34, 9, S.HIGH, 1);
  fill(3, 3, 30, 4, S.SNOWCAP, 2);
  fill(3, 7, 30, 2, S.CLIFF, 2);
  fill(3, 12, 34, 3, S.CLIFF, 1);
  fill(16, 5, 2, 14, S.PATH);
  // the sea in the south and east, a beach before it, an island in it
  fill(0, 52, tilesW, 12, S.WATER);
  fill(3, 49, 60, 3, S.BEACH);
  fill(30, 55, 7, 5, S.BEACH);
  fill(32, 56, 3, 3, S.GROUND);
  fill(62, 3, 10, 61, S.WATER);
  // streets with their pavement, a crossing, a river and its bridge
  fill(3, 40, 59, 4, S.WATER);
  fill(38, 6, 6, 43, S.WALK);
  fill(39, 6, 4, 43, S.ROAD);
  fill(4, 30, 56, 4, S.ROAD);
  fill(39, 40, 4, 4, S.BRIDGE);
  fill(39, 35, 4, 2, S.CROSSING);
  fill(3, 45, 59, 3, S.RAIL);
  fill(8, 34, 12, 5, S.PARK);
  fill(6, 20, 9, 8, S.PLAZA);
  fill(46, 8, 14, 10, S.SITE);
  fill(20, 20, 4, 4, S.LOT);
  fill(24, 21, 10, 2, S.ALLEY);
  fill(24, 24, 7, 5, S.FIELD);
  fill(32, 24, 5, 5, S.GARDEN);
  for (let i = 0; i < 9; i += 1) fill(46 + i, 20 + i, 2, 1, S.PATH);
  return {
    seed, biome, empty: false, tilesW, tilesH, w: tilesW * TILE, h: tilesH * TILE, spawn: { x: 600, y: 500 }, solid: [], surface, high, props: [], buildings: [],
    things: [{ kind: "gate", x: 440, y: 440, w: 60, h: 60 }, { kind: "charter", x: 120, y: 400, w: 100, h: 90, state: "staked" }],
    streets: [{ name: "Main", points: [[656, 96], [656, 784]], width: 64 }, { name: null, points: [[64, 512], [700, 512], [960, 512]], width: 64 }],
    site: { x: 46 * TILE, y: 8 * TILE },
    wayout: { ring: { x: 700, y: 560, rx: 56, ry: 47 } },
    exits: [
      { route: "highway", kind: "road", to: "neon", side: 0, name: "The highway", at: { x: 940, y: 480 }, arrive: { x: 900, y: 500, dir: 4 } },
      { route: "mountain-portal", kind: "portal", to: "rift", side: 3, name: "The hidden door", at: { x: 240, y: 90 }, arrive: { x: 240, y: 120, dir: 2 } },
    ],
    spots: [{ id: "town:market:1", kind: "market", name: "The market", x: 96, y: 320, w: 144, h: 128 }, { id: "woods", kind: "woods", name: "Badger's wood", x: 700, y: 300, w: 160, h: 120 }, { id: "town:tanks:2", kind: "tanks", name: "tanks", x: 0, y: 0, w: 16, h: 16 }],
    yards: [
      { milestoneId: "M01", title: "Core", stage: "approved", staked: false, sign: { x: 300, y: 300 }, rect: { x: 312, y: 280, w: 220, h: 120 }, lots: [{ taskId: "T001", x: 328, y: 296, wave: 1 }], plots: [] },
      { milestoneId: "M02", title: "A district with quite a long name for a small map", stage: "draft", staked: true, sign: { x: 560, y: 600 }, rect: { x: 300, y: 560, w: 200, h: 70 }, lots: [], plots: [{ x: 310, y: 562, w: 64, h: 64 }] },
    ],
  };
}
const chunkOf = (world, cx, cy) => {
  const s = art.gridSurface(CHUNK, CHUNK);
  ground.paintCityChunk(s, world, cx, cy);
  return s;
};
const mapOf = (world, info) => {
  const s = art.gridSurface(VW, VH);
  map.paintCityMap(s, world, info);
  return s;
};

test("neighbouring pieces of ground agree at the seam, with rocks, sea, void and fields across it", () => {
  const half = CHUNK / 2;
  for (const biome of BIOME_NAMES) {
    const world = land(biome);
    for (const [cx, cy] of [[0, 0], [2, 0], [2, 2]]) {
      const four = [chunkOf(world, cx, cy), chunkOf(world, cx + 1, cy), chunkOf(world, cx, cy + 1), chunkOf(world, cx + 1, cy + 1)];
      // the same ground painted as one piece across all four corners
      const whole = art.gridSurface(CHUNK, CHUNK);
      ground.paintCityRect(whole, world, cx * CHUNK + half, cy * CHUNK + half, CHUNK, CHUNK);
      let wrong = 0;
      for (let y = 0; y < CHUNK; y += 1) for (let x = 0; x < CHUNK; x += 1) {
        const from = four[(x < half ? 0 : 1) + (y < half ? 0 : 2)];
        if (from.data[((y + half) % CHUNK) * CHUNK + ((x + half) % CHUNK)] !== whole.data[y * CHUNK + x]) wrong += 1;
      }
      assert.equal(wrong, 0, `${biome} at ${cx},${cy}: ${wrong} px differ`);
      assert.ok(four[0].data.every((value) => value >>> 24 === 255), `${biome}: no holes in the ground`);
    }
  }
});

test("the ground is the same through any surface, and for the same world twice", () => {
  const world = land("harbor");
  const direct = chunkOf(world, 1, 2);
  const s = art.gridSurface(CHUNK, CHUNK);
  ground.paintCityChunk({ w: CHUNK, h: CHUNK, px: s.px, rect: s.rect }, world, 1, 2);
  assert.deepEqual(s.data, direct.data);
  assert.deepEqual(chunkOf(land("harbor"), 1, 2).data, direct.data);
  assert.notDeepEqual(chunkOf(land("harbor", 8), 1, 2).data, direct.data, "another seed, another ground");
});

test("every surface looks like itself in every place, and no two places share one", () => {
  const plain = (biome, code) => {
    const world = { seed: 7, biome, tilesW: 24, tilesH: 24, w: 384, h: 384, surface: new Uint8Array(576).fill(code) };
    const s = art.gridSurface(96, 96);
    ground.paintCityRect(s, world, 144, 144, 96, 96);
    assert.ok(new Set(s.data).size > 1, `${biome} ${code}: not one flat colour`);
    return art.hashString(s.data.join());
  };
  const seen = new Map();
  // where the world ends, three places simply go on: that's their sea or their rock; the other side's bridges are land
  const same = { harbor: [S.EDGE], cave: [S.EDGE], rift: [S.EDGE, S.BRIDGE] };
  for (const biome of BIOME_NAMES) for (const [name, code] of Object.entries(S)) {
    if (same[biome]?.includes(code) || code === S.CROSSING) continue;
    const print = plain(biome, code);
    assert.equal(seen.get(print), undefined, `${biome} ${name} looks like ${seen.get(print)}`);
    seen.set(print, `${biome} ${name}`);
  }
});

test("borders between two surfaces are natural: they don't run along the tiles", () => {
  for (const [biome, a, b] of [["meadow", S.GROUND, S.WATER], ["sand", S.GROUND, S.BEACH], ["snow", S.HIGH, S.SNOWCAP], ["cave", S.GROUND, S.WATER], ["rift", S.GROUND, S.WATER], ["meadow", S.GROUND, S.PATH]]) {
    const surface = new Uint8Array(400).fill(a);
    for (let y = 10; y < 20; y += 1) surface.fill(b, y * 20, y * 20 + 20);
    const facts = ground.factsOf({ seed: 3, biome, tilesW: 20, tilesH: 20, w: 320, h: 320, surface });
    const rows = [];
    for (let x = 40; x < 280; x += 1) {
      let y = 100;
      while (y < 220 && ground.classAt(facts, x, y) !== b) y += 1;
      rows.push(y);
    }
    assert.ok(Math.max(...rows) - Math.min(...rows) >= 3, `${biome} ${a}/${b}: ${Math.min(...rows)}–${Math.max(...rows)}`);
    assert.ok(rows.every((y) => Math.abs(y - 160) < 24), `${biome} ${a}/${b}: never far from where the tiles change`);
  }
});

test("a river comes out of the rock it starts at, and a slanting bridge gets all its planks", () => {
  const surface = new Uint8Array(40 * 40).fill(S.GROUND);
  const fill = (x, y, w, h, code) => { for (let j = y; j < y + h; j += 1) surface.fill(code, j * 40 + x, j * 40 + x + w); };
  fill(0, 8, 40, 3, S.CLIFF);
  fill(18, 11, 5, 29, S.WATER);
  fill(14, 24, 9, 3, S.BRIDGE);
  fill(18, 27, 6, 1, S.BRIDGE);
  const facts = ground.factsOf({ seed: 3, biome: "meadow", tilesW: 40, tilesH: 40, w: 640, h: 640, surface });
  assert.equal(facts.springs.length, 1);
  assert.ok(Math.abs(facts.springs[0].x - 328) < 24);
  const planks = [24, 25, 26, 27].map((y) => facts.code.slice(y * 40 + 14, y * 40 + 24).filter((c) => c === S.BRIDGE).length);
  assert.deepEqual(planks, [10, 10, 10, 10]);
});

test("the map lists what can be chosen: districts, the signpost, the ways out, the places with a name", () => {
  const world = land("meadow");
  const ids = (info) => map.mapStops(world, info).map((stop) => stop.id);
  assert.deepEqual(ids({}), ["M01", "M02", "wayout", "exit:highway", "town:market:1", "woods"], "a place without a name of its own isn't listed");
  assert.deepEqual(ids({ found: new Set(["mountain-portal"]) }), ["M01", "M02", "wayout", "exit:highway", "exit:mountain-portal", "town:market:1", "woods"]);
  for (const stop of map.mapStops(world, {})) assert.ok(Number.isFinite(stop.x) && Number.isFinite(stop.y) && stop.label && ["yard", "signpost", "exit", "spot"].includes(stop.kind), stop.id);
  // a hidden door isn't on the picture either
  const at = { cursor: 0, t: 0 };
  assert.notDeepEqual(mapOf(world, at).data, mapOf(world, { ...at, found: ["mountain-portal"] }).data);
});

test("every real place has its ways out on the map, the hidden ones only once they're found", () => {
  const hidden = ROUTES.filter((route) => route.hidden).map((route) => route.id);
  for (const biome of BIOME_NAMES) {
    const world = real(biome, true);
    const ways = (found) => map.mapStops(world, { found }).filter((stop) => stop.kind === "exit").map((stop) => stop.route);
    assert.deepEqual(ways(new Set()), world.exits.map((exit) => exit.route).filter((id) => !routeOf(id).hidden), biome);
    assert.deepEqual(ways(new Set(hidden)), world.exits.map((exit) => exit.route), biome);
    const names = map.mapStops(world, {}).filter((stop) => stop.kind === "spot").map((stop) => stop.label);
    assert.equal(new Set(names).size, names.length, `${biome}: no name twice`);
    for (const stop of map.mapStops(world, {})) if (stop.kind === "spot") assert.ok(signs.SIGN_NAMES.includes(signs.signOf(stop.spot.kind, biome)), stop.spot.kind);
  }
});

test("whatever is chosen lights up, and a click on it finds it again: the whole map and the closer one", () => {
  for (const biome of ["meadow", "harbor", "neon", "rift"]) {
    const world = real(biome);
    const found = new Set(ROUTES.map((route) => route.id));
    const stops = map.mapStops(world, { found });
    const none = mapOf(world, { found, cursor: -1, t: 0, at: world.spawn });
    for (const zoom of map.MAP_ZOOMS) for (let cursor = 0; cursor < stops.length; cursor += zoom === 1 ? 2 : 5) {
      const info = { found, cursor, zoom, t: 0 };
      if (zoom === 1) assert.notDeepEqual(mapOf(world, info).data, none.data, `${biome}: ${stops[cursor].id} lights up`);
      const hits = new Set();
      for (let y = 20; y < VH - 20; y += 8) for (let x = 3; x < VW; x += 8) {
        const hit = map.mapSpot(world, x, y, null, info);
        if (hit !== null) hits.add(hit);
      }
      assert.ok(hits.has(cursor), `${biome} zoom ${zoom}: ${stops[cursor].label} can be clicked`);
      assert.ok([...hits].every((hit) => hit >= 0 && hit < stops.length));
    }
  }
});

test("the closer map is centred where it's told, and says what lies at a point", () => {
  const world = real("sand");
  const at = { x: 2400, y: 1600 };
  const middle = map.mapPoint(world, VW / 2, 18 + (VH - 37) / 2, { zoom: 2, at });
  assert.ok(Math.hypot(middle.x - at.x, middle.y - at.y) < 24, JSON.stringify(middle));
  assert.notDeepEqual(mapOf(world, { zoom: 2, at, t: 0 }).data, mapOf(world, { zoom: 2, at: { x: 600, y: 600 }, t: 0 }).data);
  // never past the world's edge
  const corner = map.mapPoint(world, 0, 18, { zoom: 2, at: { x: -9000, y: -9000 } });
  assert.ok(Math.abs(corner.x) < 24 && Math.abs(corner.y) < 24, JSON.stringify(corner));
});

test("the arrows go to the next stop in their direction", () => {
  const world = real("meadow");
  const stops = map.mapStops(world, {});
  const highway = stops.findIndex((stop) => stop.route === "highway");
  assert.notEqual(map.mapNext(world, { cursor: highway }, -1, 0), highway);
  const reached = new Set([0]);
  for (let edge = [0]; edge.length; ) {
    const next = [];
    for (const cursor of edge) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = map.mapNext(world, { cursor }, dx, dy);
      if (!reached.has(to)) { reached.add(to); next.push(to); }
    }
    edge = next;
  }
  assert.equal(reached.size, stops.length, `not reached: ${stops.filter((_, i) => !reached.has(i)).map((stop) => stop.label)}`);
  assert.equal(map.mapNext({ yards: [] }, {}, 1, 0), 0);
});

test("the map paints every environment, and what changes on it changes the picture", () => {
  for (const biome of BIOME_NAMES) {
    const world = land(biome);
    const info = { demo: true, statuses: new Map([["T001", "BUILDING"]]), progress: new Map([["M01", { done: 1, total: 3 }]]), dots: [{ x: 300, y: 300, color: "#ff9a1a" }], pings: [{ x: 500, y: 200 }], player: { x: 480, y: 500 }, cursor: 0, title: "Demo", t: 0.1, build: { name: "Rocket", placed: 2, total: 9 } };
    for (const zoom of map.MAP_ZOOMS) {
      const paint = (more) => mapOf(world, { ...info, zoom, at: { x: 500, y: 400 }, ...more });
      const first = paint();
      assert.ok(first.data.every((value) => value >>> 24 === 255), `${biome}: the map fills the screen`);
      assert.deepEqual(paint().data, first.data, "what's kept isn't painted over");
      for (const more of [{ cursor: 1 }, { build: { name: "Rocket", placed: 9, total: 9 } }, { cars: [{ x: 600, y: 512, long: true }] }, { boats: [{ x: 500, y: 420 }] }, { rides: [{ kind: "horse", x: 560, y: 400 }] }]) assert.notDeepEqual(paint(more).data, first.data, `${biome} ${Object.keys(more)[0]}`);
    }
  }
});

test("the map follows the window's size", () => {
  try {
    for (const [w, h] of [[640, 360], [400, 300]]) {
      Object.assign(art.VIEW, { w, h });
      const s = art.gridSurface(w, h);
      map.paintCityMap(s, real("snow"), { cursor: 3, t: 0 });
      assert.ok(s.data.every((value) => value >>> 24 === 255), `${w}×${h}`);
    }
  } finally {
    Object.assign(art.VIEW, { w: VW, h: VH });
  }
});

test("odd worlds don't break the painting", () => {
  const list = [
    {},
    { biome: "atlantis", tilesW: 20, tilesH: 20 },
    { biome: "neon", tilesW: 20, tilesH: 20, w: 320, h: 320, surface: new Uint8Array(3), yards: null, props: null, buildings: null, streets: null, site: null, things: null, exits: null, spots: null, rides: null },
    { biome: "snow", seed: NaN, tilesW: 20, tilesH: 20, surface: new Uint8Array(400).fill(S.WATER), yards: [{ rect: null }, {}], streets: [{ points: [[1, 2]] }, { points: [[NaN, 1], [2, 3]] }, {}], props: [{ kind: "tree" }, { kind: "ufo", x: 3, y: 4, w: 10, h: 10 }], buildings: [{ kind: "castle", x: NaN, y: 0 }], exits: [{ route: "nowhere", kind: "teleport", at: { x: 5, y: 5 } }, {}], spots: [{ kind: "x" }, null] },
    { ...land("rust"), surface: new Uint8Array(72 * 64).fill(200) },
    { ...land("cave"), surface: new Uint8Array(72 * 64).fill(S.CLIFF) },
    { ...land("rift"), surface: new Uint8Array(72 * 64).fill(S.RAIL), high: new Uint8Array(4) },
  ];
  for (const world of list) {
    const s = art.gridSurface(CHUNK, CHUNK);
    for (const [cx, cy] of [[0, 0], [-1, 3], [40, 40]]) ground.paintCityChunk(s, world, cx, cy);
    const sheet = art.gridSurface(VW, VH);
    for (const zoom of [1, 2, 7]) {
      map.paintCityMap(sheet, world, { zoom });
      map.paintCityMap(sheet, world, { zoom, cursor: 9, at: { x: NaN }, dots: [{}], pings: [{ x: NaN, y: 1 }], player: {}, build: {}, t: NaN });
      map.mapSpot(world, 100, 100, null, { zoom });
    }
    map.paintCityMap(sheet, world);
    map.mapNext(world, { cursor: 3 }, 1, 0);
  }
});

test("the big worlds are painted fast enough to drive through, and the map opens at once", () => {
  for (const biome of ["meadow", "cave", "rift"]) {
    const world = buildWorld(PLAN, null, { biome, seed: 6 });
    let from = performance.now();
    ground.factsOf(world);
    mapOf(world, {});
    const opened = performance.now() - from;
    // about 100 ms on a laptop; the limits leave room for a busy build machine
    assert.ok(opened < 1000, `${biome}: ${opened.toFixed(0)} ms until the map is there`);
    from = performance.now();
    const row = Math.floor(world.spawn.y / CHUNK);
    for (let cx = 0; cx < 12; cx += 1) chunkOf(world, cx, row);
    const each = (performance.now() - from) / 12;
    assert.ok(each < 80, `${biome}: ${each.toFixed(1)} ms a chunk`);
  }
});

test("the files keep to the rules: imports only their neighbours", () => {
  const PURE = ["./city-kit.js", "./pixel-kit.js", "./world-art.js"];
  const GROUND = ["./ground-details.js", "./ground-edge.js", "./ground-facts.js", "./ground-looks.js", "./ground-water.js"];
  const allowed = {
    "pixel-kit.js": ["./world-art.js"], "ground-facts.js": PURE, "ground-looks.js": [...PURE, ...GROUND], "ground-water.js": [...PURE, ...GROUND], "ground-details.js": [...PURE, ...GROUND],
    "ground-edge.js": [...PURE, ...GROUND, "./city-props.js", "./city-houses.js"], "city-ground.js": [...PURE, ...GROUND],
    "map-signs.js": PURE, "map-land.js": [...PURE, ...GROUND], "city-map.js": [...PURE, ...GROUND, "./map-land.js", "./map-signs.js", "./world-map.js"],
  };
  for (const [file, may] of Object.entries(allowed)) {
    const source = readFileSync(join(APP, file), "utf8");
    for (const [, from] of source.matchAll(/^(?:import|export) .*from "([^"]+)"/gm)) assert.ok(may.includes(from), `${file} imports ${from}`);
    assert.doesNotMatch(source, /\bdocument\.|\bwindow\.|\bfetch\(|Math\.random|Date\.now/, `${file} stays pure`);
  }
});
