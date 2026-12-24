// The night: what shines of everything that stands around (city-lights.js, night-dress.js) and what is only there in the
// dark (night-art.js). How bright the hour itself is belongs to game-day.test.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { gridSurface } = await load("world-art.js");
const { BIOME_NAMES, PROPS, SURFACE, TILE, THING_SIZES, buildingSolid } = await load("city-kit.js");
const { SIGHTS } = await load("sight-kit.js");
const { propDrawable } = await load("city-props.js");
const { lotDrawables, siteDrawables, thingDrawable } = await load("city-things.js");
const { momentOf } = await load("world-day.js");
const { createNight } = await load("night-art.js");
const { buildWorld } = await load("world-model.js");
const { buildState } = await load("plan-state.mjs");

const at = (hour, place) => momentOf(hour * 60, place);
const SUNNY = ["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit"];
const placesOf = (kind) => SIGHTS[kind]?.places ?? BIOME_NAMES;
const print = ({ w, h, paint }) => { const g = gridSurface(w, h); paint(g); return Buffer.from(g.data.buffer).toString("base64"); };
const state = await buildState(join(APP, "plan", "example"), { example: true });
const worlds = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, buildWorld(state, null, { biome })]));
const all = () => true;
const VIEW = { w: 480, h: 270 };
const seenFrom = (x, y) => (o) => o.x < x + VIEW.w && o.y < y + VIEW.h && o.x + o.w > x && o.y + o.h > y;

// What world-light.js asks of whoever shines.
function contract(d, name) {
  if (d.glow) {
    assert.ok(d.glow.key && typeof d.glow.paint === "function", `${name}: glow`);
    assert.ok(d.key, `${name} shines but has no key`);
  }
  for (const { x, y, r, color, power } of d.light ?? []) {
    assert.ok(Number.isFinite(x) && Number.isFinite(y), `${name}: a pool nowhere`);
    assert.ok(r >= 12 && r <= 110, `${name}: a pool of ${r} px`);
    assert.ok(power >= 0 && power <= 1, `${name}: power ${power}`);
    assert.match(color, /^#[0-9a-f]{6}$/i, name);
  }
}
const everyProp = (hour, visit) => {
  for (const kind of Object.keys(PROPS)) for (const biome of placesOf(kind)) for (let variant = 0; variant < 4; variant += 1) for (const t of [0, 0.5]) {
    visit(propDrawable({ kind, x: 40, y: 50, variant, seed: 0, flip: variant === 3 }, { biome, ...(hour !== null && { time: at(hour, biome) }) }, t), kind, biome);
  }
};
const furniture = (world, time, t = 0) => {
  const w = { ...world, time };
  return [
    ...world.things.map((thing) => thingDrawable(thing, w, { state: thing.state, t, extra: thing.extra })),
    ...world.yards.flatMap((yard) => yard.lots).slice(0, 6).flatMap((lot, i) => lotDrawables(lot, w, { status: ["TODO", "BUILDING", "DONE"][i % 3], progress: 0.5, inFlight: i % 3 === 1, at: i % 3 === 2 ? "bench" : "none", kind: "piece" }, t)),
    ...siteDrawables(w, { complete: false, name: "X", placed: 1, total: 4 }, t),
  ];
};

test("without a time nothing knows of the night: no glow, no light, the pictures as they were", () => {
  everyProp(null, (d, kind, biome) => {
    assert.ok(!d.glow && !d.light, `${kind} in ${biome}`);
    assert.doesNotMatch(d.key, /:(out|homes|low|n\d)/, `${kind} in ${biome}`);
  });
  for (const biome of BIOME_NAMES) for (const d of furniture(worlds[biome], undefined)) assert.ok(!d.glow && !d.light, `${d.key} in ${biome}`);
  assert.deepEqual(createNight(worlds.meadow).drawables(all, 3), []);
});

test("in the dark everything that shines says so the way the light wants it", () => {
  const shines = new Map(BIOME_NAMES.map((biome) => [biome, new Set()]));
  everyProp(20.9, (d, kind, biome) => {
    contract(d, `${kind} in ${biome}`);
    if (d.glow) shines.get(biome).add(kind);
  });
  for (const [biome, kinds] of shines) {
    assert.ok(kinds.has("lamp") && kinds.has("stall") && kinds.has("fountain"), `${biome}: a lamp, a stall and a fountain shine`);
    assert.ok(kinds.size >= 10, `${biome} is dark: ${[...kinds]}`);
  }
  for (const biome of BIOME_NAMES) {
    const list = furniture(worlds[biome], at(23, biome));
    list.forEach((d) => contract(d, `${d.key} in ${biome}`));
    assert.ok(list.filter((d) => d.glow).length > 6, `${biome}: signs and workshops are seen at night`);
    if (biome === "neon") { // its streets are painted lit, a pool of light wouldn't be seen
      assert.ok(list.every((d) => !d.light), "no pools in the night city");
      continue;
    }
    const flood = list.filter((d) => d.key?.includes(":light:")).flatMap((d) => d.light ?? []);
    const { build } = worlds[biome].site;
    assert.ok(flood.length >= 2 && flood.every((l) => l.x > build.x - 20 && l.x < build.x + build.w + 20), `${biome}: the lamps of the site are turned on the build`);
  }
});

test("by day the lamps are off where the sun shines, and on in the caves", () => {
  const lamp = (biome, hour) => propDrawable({ kind: "lamp", x: 48, y: 48, variant: 0, seed: 0 }, { biome, time: at(hour, biome) }, 0);
  for (const biome of SUNNY.filter((name) => name !== "neon")) {
    const [today, noon, night] = [propDrawable({ kind: "lamp", x: 48, y: 48, variant: 0, seed: 0 }, { biome }, 0), lamp(biome, 12), lamp(biome, 21)];
    assert.match(noon.key, /:out$/, biome);
    assert.ok(!noon.glow && !noon.light, `${biome}: no light at noon`);
    assert.notEqual(print(noon), print(today), `${biome}: its glass is dull by day`);
    assert.ok(night.glow && night.light?.length, `${biome}: it's lit at night`);
  }
  assert.doesNotMatch(lamp("cave", 12).key, /:(out|low)/);
  // they don't all come on in the same moment
  const lit = (hour) => Array.from({ length: 40 }, (_, i) => propDrawable({ kind: "lamp", x: i * 48, y: 96, variant: 0, seed: 0 }, { biome: "meadow", time: at(hour, "meadow") }, 0)).filter((d) => d.glow).length;
  const some = Array.from({ length: 30 }, (_, i) => lit(19 + i * 0.1));
  assert.ok(some.some((n) => n > 4 && n < 36), "one after another");
  assert.equal(some[0], 0);
  assert.equal(lit(23), 40);
  // a workshop still says how its task stands, also at noon
  const shed = (status) => lotDrawables({ ...worlds.meadow.yards[0].lots[0] }, { ...worlds.meadow, time: at(12, "meadow") }, { status }, 0)[0];
  assert.notEqual(print(shed("BUILDING")), print(shed("REVIEW")));
});

test("one key, one picture, also for what shines", () => {
  const known = new Map();
  const check = (key, d, name) => {
    const picture = print(d);
    assert.equal(known.get(key) ?? picture, picture, `${name}: ${key} means two pictures`);
    known.set(key, picture);
  };
  for (const hour of [12, 20.9]) everyProp(hour, (d, kind) => {
    check(d.key, d, kind);
    if (d.glow) check(`glow:${d.glow.key}`, { ...d, paint: d.glow.paint }, kind);
  });
  for (const biome of BIOME_NAMES) {
    const night = createNight(worlds[biome]);
    for (const t of [0, 1.7]) for (const d of night.drawables(all, t, at(22.5, biome)).slice(0, 260)) {
      check(d.key, d, biome);
      if (d.glow) check(`glow:${d.glow.key}`, { ...d, paint: d.glow.paint }, biome);
    }
  }
});

const KINDS = { // what the design promises of every place
  meadow: ["cord", "fire", "beam", "glimmer", "wisp", "water"], sand: ["cord", "fire", "carpet", "sky", "wisp"], snow: ["aurora", "cord", "fire", "beside", "wisp"],
  neon: ["cord", "carp", "globe", "search", "steam", "barrel", "wisp"], rust: ["cord", "barrel", "weld", "sparks", "wisp"], harbor: ["beam", "glimmer", "cord", "fire", "wisp"],
  orbit: ["meteor", "beside", "wisp"], cave: ["threads", "spores", "glimmer", "cord", "wisp"], rift: ["stars", "spores", "cord", "wisp"],
};
const kindOf = (d) => (d.glow?.key ?? d.key).split(":")[1];

test("every place has its own night, and it's gone by day", () => {
  for (const biome of BIOME_NAMES) {
    const night = createNight(worlds[biome]);
    const kinds = new Set();
    for (let t = 0; t < 30; t += 1.3) for (const d of night.drawables(all, t, at(21.9, biome))) kinds.add(kindOf(d));
    for (const kind of KINDS[biome]) assert.ok(kinds.has(kind), `${biome}: no ${kind}, only ${[...kinds]}`);
    assert.deepEqual(night.drawables(all, 3, at(12, biome)), [], `${biome} at noon`);
  }
});

test("the same seed gives the same night, and a still one keeps still", () => {
  const plain = (list) => list.map(({ paint, glow, ...d }) => ({ ...d, glow: glow?.key }));
  for (const biome of BIOME_NAMES) {
    const time = at(22.5, biome);
    assert.deepEqual(plain(createNight(worlds[biome]).drawables(all, 5.2, time)), plain(createNight(worlds[biome]).drawables(all, 5.2, time)), biome);
    const still = createNight(worlds[biome], { still: true });
    assert.deepEqual(plain(still.drawables(all, 0, time)), plain(still.drawables(all, 77.7, time)), `${biome} moves`);
  }
});

test("the night comes and goes in quarters", () => {
  for (const biome of BIOME_NAMES) {
    const night = createNight(worlds[biome]);
    const steps = new Set();
    let before = 0;
    for (let hour = 15; hour < 23; hour += 0.1) {
      const list = night.drawables(all, 3, at(hour, biome));
      for (const d of list) steps.add(d.alpha ?? 1);
      const most = Math.max(0, ...list.map((d) => d.alpha ?? 1));
      assert.ok(most - before <= 0.5, `${biome} at ${hour.toFixed(1)}: it pops up`);
      before = most;
    }
    assert.ok([...steps].every((a) => [0.25, 0.5, 0.75, 1].includes(a)), `${biome}: ${[...steps]}`);
    assert.ok(steps.size > 1, `${biome} doesn't fade`);
  }
});

test("what's in the picture is found by it, and it's never too much", () => {
  for (const biome of BIOME_NAMES) {
    const world = worlds[biome];
    const night = createNight(world);
    const time = at(22.5, biome);
    const every = night.drawables(all, 4.4, time);
    every.forEach((d) => contract(d, `${kindOf(d)} in ${biome}`));
    for (let y = 0; y + VIEW.h < world.h; y += 540) for (let x = 0; x + VIEW.w < world.w; x += 720) {
      const near = seenFrom(x, y);
      const here = night.drawables(near, 4.4, time);
      const ids = new Set(here.map((d) => `${d.glow?.key ?? d.key}@${d.x},${d.y}`));
      for (const d of every) if (near(d)) assert.ok(ids.has(`${d.glow?.key ?? d.key}@${d.x},${d.y}`), `${biome}: ${kindOf(d)} at ${d.x},${d.y} is missing from the picture at ${x},${y}`);
      const pools = here.flatMap((d) => d.light ?? []).length;
      assert.ok(here.length <= 40 && pools <= 26, `${biome} at ${x},${y}: ${here.length} drawables, ${pools} pools`);
    }
  }
});

test("nothing new stands in the way: not on streets, paths or water, not at a door, not in what's solid", () => {
  const { GROUND, PARK, BEACH, HIGH, SNOWCAP, PLAZA } = SURFACE;
  const open = new Set([GROUND, PARK, BEACH, HIGH, SNOWCAP, PLAZA]);
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  let count = 0;
  for (const biome of BIOME_NAMES) {
    const world = worlds[biome];
    const solid = [
      ...world.props.flatMap((p) => (PROPS[p.kind]?.solid ? [{ x: p.x + PROPS[p.kind].solid.x, y: p.y + PROPS[p.kind].solid.y, w: PROPS[p.kind].solid.w, h: PROPS[p.kind].solid.h }] : [])),
      ...world.things.flatMap((o) => THING_SIZES[o.kind].solids.map((s) => ({ x: o.x + s.x, y: o.y + s.y, w: s.w, h: s.h }))),
    ];
    for (const box of createNight(world).standing()) {
      count += 1;
      for (let y = box.y; y < box.y + box.h; y += TILE) for (let x = box.x; x < box.x + box.w; x += TILE) assert.ok(open.has(world.surface[(y / TILE) * world.tilesW + x / TILE]), `${biome}: on surface ${world.surface[(y / TILE) * world.tilesW + x / TILE]} at ${x},${y}`);
      for (const b of world.buildings) {
        const s = buildingSolid(b);
        assert.ok(!hit(box, { x: s.x, y: s.y, w: s.w, h: s.h + 20 }), `${biome}: at the door of ${b.id}`);
      }
      for (const s of solid) assert.ok(!hit(box, s), `${biome}: in something solid at ${box.x},${box.y}`);
    }
  }
  assert.ok(count > 100, `only ${count} things stand there at night`);
});

test("odd worlds don't trouble it", () => {
  for (const world of [undefined, {}, { biome: "meadow" }, { biome: "nowhere", surface: [], w: 0, h: 0 }, { biome: "snow", surface: new Uint8Array(400), tilesW: 20, tilesH: 20, w: 320, h: 320 }]) {
    const night = createNight(world);
    assert.ok(Array.isArray(night.drawables(all, NaN, at(23, "meadow"))));
    assert.ok(Array.isArray(night.standing()));
  }
});

test("the night is plain painting: no page, no clock, no dice of its own", () => {
  for (const file of ["city-lights.js", "night-dress.js", "night-art.js"]) assert.doesNotMatch(readFileSync(join(APP, file), "utf8"), /\b(document|window|localStorage|fetch|Date\.now|performance)\b\s*[.(]|Math\.random/, file);
});
