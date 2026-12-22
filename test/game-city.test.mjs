// The game's city: whatever the plan, the seed and the environment, nothing overlaps, everything can be walked to, the
// hauler gets everywhere it's needed, and it looks like a town that grew, not like a grid.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { TILE, SURFACE, THING_SIZES, LOT, SITE, PROPS, BIOME_NAMES, buildingSolid } = await import(join(PV, "city-kit.js"));
const model = await import(join(PV, "world-model.js"));
const { planCity } = await import(join(PV, "city-plan.js"));
const { buildState } = await import(join(PV, "server.mjs"));

// More seeds for a long look: CITY_SEEDS=40 node --test test/game-city.test.mjs
const SEEDS = Number(process.env.CITY_SEEDS ?? 4);
const seeds = (count) => Array.from({ length: Math.max(1, Math.round((SEEDS * count) / 4)) }, (_, k) => 1000 + k * 7919);

// ---------------------------------------------------------------- plans

// A plan with these milestones; each is a list of lanes, each lane a list of its tasks' waves. null: nothing planned yet.
function planOf(milestones, title = "A test plan") {
  let next = 0;
  return {
    plan: { title, status: "Approved" },
    inFlight: [],
    milestones: milestones.map((lanes, m) => {
      const id = `M${String(m + 1).padStart(2, "0")}`;
      const tasks = [];
      const objectives = (lanes ?? [[], []]).map((waves, o) => {
        const objective = `O${String(o + 1).padStart(2, "0")}`;
        const taskIds = waves.map((wave) => {
          const taskId = `T${String((next += 1)).padStart(3, "0")}`;
          tasks.push({ id: taskId, title: `Task ${taskId}`, wave, objective, status: "TODO" });
          return taskId;
        });
        return { id: objective, key: `${id}/${objective}`, title: `Objective ${o + 1}`, taskIds };
      });
      return { id, title: `Milestone ${m + 1}`, status: lanes ? "Approved" : "Draft", mode: "full", objectives, tasks };
    }),
  };
}

const waves = (count, from) => Array.from({ length: count }, (_, k) => from + Math.floor(k / 2));
const example = await buildState(join(PV, "example"), { example: true });
const PLANS = {
  one: planOf([[[1]]]),
  example,
  seven: planOf(Array.from({ length: 7 }, (_, m) => Array.from({ length: 4 }, (_, o) => waves(4 + ((m + o) % 3), 1 + o)))),
  twelve: planOf(Array.from({ length: 12 }, () => Array.from({ length: 5 }, (_, o) => waves(5, 1 + o)))),
  staked: planOf([null, null, null]),
  mixed: planOf([[waves(9, 1), waves(1, 1), waves(17, 2)], null, [waves(2, 1)], null, null]),
};

// ---------------------------------------------------------------- what must hold in every city

const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function near(boxes) {
  // only boxes in the same 256 px square, or the next one, can touch
  const cells = new Map();
  const found = [];
  for (const box of boxes) {
    const seen = new Set();
    for (let y = Math.floor(box.y / 256); y <= Math.floor((box.y + box.h) / 256); y += 1) for (let x = Math.floor(box.x / 256); x <= Math.floor((box.x + box.w) / 256); x += 1) {
      const key = `${x},${y}`;
      if (!cells.has(key)) cells.set(key, []);
      for (const other of cells.get(key)) {
        if (seen.has(other)) continue;
        seen.add(other);
        if (hits(box, other)) found.push([box, other]);
      }
      cells.get(key).push(box);
    }
  }
  return found;
}

// Every place a body of `size` × `size` tiles can get to from (x, y) (px): 1 on foot, 2 for the tractor.
function walk(world, x, y, size) {
  const { tilesW, tilesH, solid } = world;
  const open = new Uint8Array(tilesW * tilesH);
  for (let ty = 0; ty + size <= tilesH; ty += 1) for (let tx = 0; tx + size <= tilesW; tx += 1) {
    let free = 1;
    for (let dy = 0; dy < size; dy += 1) for (let dx = 0; dx < size; dx += 1) if (solid[(ty + dy) * tilesW + tx + dx]) free = 0;
    open[ty * tilesW + tx] = free;
  }
  const seen = new Uint8Array(tilesW * tilesH);
  const start = Math.floor(y / TILE) * tilesW + Math.floor(x / TILE);
  if (!open[start]) return seen;
  const queue = [start];
  seen[start] = 1;
  for (let k = 0; k < queue.length; k += 1) {
    const at = queue[k];
    const tx = at % tilesW;
    for (const [step, ok] of [[1, tx < tilesW - 1], [-1, tx > 0], [tilesW, true], [-tilesW, true]]) {
      const to = at + step;
      if (!ok || to < 0 || to >= open.length || !open[to] || seen[to]) continue;
      seen[to] = 1;
      queue.push(to);
    }
  }
  return seen;
}

// The sizes the painter draws (city-kit's words): width from, to, height from, to.
const HOUSE_SIZES = { house: [32, 64, 48, 72], shop: [48, 80, 48, 72], tower: [48, 64, 96, 160], hall: [80, 128, 64, 96] };

// Everything that's wrong with a world, in words.
function problems(world) {
  const out = [];
  const { tilesW, tilesH, solid, surface } = world;
  const say = (ok, text) => ok || out.push(text);
  say(solid.length === tilesW * tilesH && surface.length === tilesW * tilesH && world.w === tilesW * TILE && world.h === tilesH * TILE, "the tile maps have the world's size");
  const at = (x, y) => Math.floor(y / TILE) * tilesW + Math.floor(x / TILE);
  const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= world.w && b.y + b.h <= world.h;

  const lots = world.yards.flatMap((yard) => yard.lots.map((lot) => ({ ...lot, w: LOT.w, h: LOT.h, name: `lot ${lot.taskId}`, yard })));
  const plots = world.yards.flatMap((yard) => (yard.plots ?? []).map((plot, k) => ({ ...plot, name: `plot ${yard.milestoneId}.${k}` })));
  const things = world.things.map((t) => ({ ...t, name: t.id }));
  const houses = world.buildings.map((b) => ({ ...b, name: `${b.kind} ${b.id}` }));
  const props = world.props.filter((p) => PROPS[p.kind].solid).map((p) => {
    const s = PROPS[p.kind].solid;
    return { x: p.x + s.x, y: p.y + s.y, w: s.w, h: s.h, name: `${p.kind} at ${p.x},${p.y}` };
  });
  const site = world.site ? [{ x: world.site.x, y: world.site.y, w: SITE.w, h: SITE.h, name: "the site" }] : [];
  for (const b of [...lots, ...plots, ...things, ...houses, ...site]) say(inside(b), `${b.name} is inside the world`);
  for (const [a, b] of near([...lots, ...plots, ...things, ...houses, ...props, ...site])) {
    if (a.kind === "gate" || b.kind === "gate") {
      // the arch is open: only its posts are in the way
      const gate = a.kind === "gate" ? a : b;
      const other = gate === a ? b : a;
      if (!THING_SIZES.gate.solids.some((s) => hits({ x: gate.x + s.x, y: gate.y + s.y, w: s.w, h: s.h }, other))) continue;
    }
    out.push(`${a.name} and ${b.name} overlap`);
  }
  for (const b of houses) {
    const [w0, w1, h0, h1] = HOUSE_SIZES[b.kind];
    say(b.floors >= 1 && b.w >= w0 && b.w <= w1 && b.h >= h0 && b.h <= h1, `${b.name} has a size its kind can have, not ${b.w} × ${b.h}`);
    say(solid[at(b.x + b.w / 2, buildingSolid(b).y + buildingSolid(b).h / 2)], `${b.name} is solid`);
  }
  for (const p of world.props) {
    if (p.kind !== "boat") continue;
    for (const dx of [6, p.w >> 1, p.w - 6]) say(surface[at(p.x + dx, p.y + p.h - 6)] === SURFACE.WATER, `the boat at ${p.x},${p.y} floats`);
  }

  // on foot
  const foot = walk(world, world.spawn.x, world.spawn.y - 1, 1);
  const reach = (x, y, name) => say(foot[at(x, y)], `${name} can be walked to`);
  reach(world.spawn.x, world.spawn.y - 1, "the spawn");
  for (const t of things) reach(t.x + t.w / 2, t.y + t.h + 6, `the front of ${t.name}`);
  for (const lot of lots) for (const spot of ["workSpot", "waitSpot", "lookSpot"]) {
    const { x, y } = model[spot](lot);
    reach(x, y, `the ${spot} of ${lot.taskId}`);
  }
  for (const [robot, spot] of Object.entries(world.dock)) if (robot !== "mira") reach(spot.x, spot.y, `${robot}'s place`); // she stands behind her counter
  for (const yard of world.yards) reach(yard.entrance.x, yard.entrance.y, `the entrance of ${yard.milestoneId}`);
  for (let i = 0; i < solid.length; i += 1) if (!solid[i] && !foot[i]) {
    out.push(`tile ${i % tilesW},${Math.floor(i / tilesW)} is open but nobody gets there`);
    break;
  }
  for (let i = 0; i < solid.length; i += 1) if (!solid[i] && [SURFACE.WATER, SURFACE.EDGE].includes(surface[i])) {
    out.push(`tile ${i % tilesW},${Math.floor(i / tilesW)} is water or wild land, and open`);
    break;
  }
  if (!world.site) return out;

  const s = world.site;
  reach(s.lever.x, s.lever.y, "the crane's lever");
  reach(s.plans.x + s.plans.w / 2, s.plans.y + s.plans.h + 6, "the blueprint stand");
  for (const x of [s.climb.x + 8, s.climb.x + s.climb.w / 2, s.climb.x + s.climb.w - 8]) for (const y of [s.climb.y + 8, s.climb.y + s.climb.h - 8]) reach(x, y, "the scaffold");

  // the vehicles: the bike beside the Gate, the hauler from its place to the bay and to every workshop
  const free = (x, y, w, h) => {
    for (let ty = Math.floor(y / TILE); ty * TILE < y + h; ty += 1) for (let tx = Math.floor(x / TILE); tx * TILE < x + w; tx += 1) if (solid[ty * tilesW + tx]) return false;
    return true;
  };
  say(free(world.parking.bike.x - 12, world.parking.bike.y - 10, 24, 20), "the bike's place is free");
  say(free(world.parking.hauler.x - 58, world.parking.hauler.y - 10, 74, 20), "the hauler's place is free");
  const drive = walk(world, world.parking.hauler.x - 8, world.parking.hauler.y - 8, 2);
  const near2 = (box, tiles) => {
    const far = tiles * TILE;
    for (let ty = Math.max(0, Math.floor((box.y - far) / TILE) - 1); ty * TILE <= box.y + box.h + far && ty < tilesH; ty += 1)
      for (let tx = Math.max(0, Math.floor((box.x - far) / TILE) - 1); tx * TILE <= box.x + box.w + far && tx < tilesW; tx += 1)
        if (drive[ty * tilesW + tx] && hits({ x: tx * TILE, y: ty * TILE, w: 32, h: 32 }, { x: box.x - far, y: box.y - far, w: box.w + far * 2, h: box.h + far * 2 })) return true;
    return false;
  };
  say(drive[at(s.bay.x + 8, s.bay.y + 16)], "the hauler gets to the bay");
  for (const lot of lots) say(near2(lot, 2), `the hauler gets to ${lot.taskId}`);
  say(drive[at(world.parking.bike.x - 8, world.parking.bike.y - 8)], "the hauler gets to the Gate");
  return out;
}

function checkAll(name, count, more = () => {}) {
  for (const biome of BIOME_NAMES) for (const seed of seeds(count)) {
    const world = model.buildWorld(PLANS[name], null, { biome, seed });
    assert.deepEqual(problems(world).slice(0, 6), [], `${name}, ${biome}, seed ${seed}`);
    assert.equal(world.biome, biome);
    assert.equal(world.yards.length, PLANS[name].milestones.length, `${name}, ${biome}, seed ${seed}: every milestone has its district`);
    const ids = world.yards.flatMap((yard) => yard.lots.map((lot) => lot.taskId)).sort();
    assert.deepEqual(ids, PLANS[name].milestones.flatMap((m) => m.tasks.map((t) => t.id)).sort(), "every task has one workshop");
    more(world, `${name}, ${biome}, seed ${seed}`);
  }
}

const sizes = {};
const measure = (name) => (world) => (sizes[name] ??= []).push([world.w, world.h]);
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

// ---------------------------------------------------------------- the guarantees

test("the example's city: nothing overlaps, everything can be reached on foot and by the hauler", () => {
  checkAll("example", 6, measure("example"));
  const [w, h] = [0, 1].map((k) => mean(sizes.example.map((size) => size[k])));
  assert.ok(w <= 2000 && h <= 1400, `about 1900 × 1300, not ${Math.round(w)} × ${Math.round(h)}`);
  for (const [wide, high] of sizes.example) assert.ok(wide <= 2500 && high <= 1800, `${wide} × ${high}`);
});

test("a plan with one task is a small town", () => {
  checkAll("one", 4, (world, label) => assert.ok(world.w <= 2000 && world.h <= 1400, `${label}: ${world.w} × ${world.h}`));
});

test("seven milestones make a real city that still has a sensible size", () => {
  checkAll("seven", 2, measure("seven"));
  const [w, h] = [0, 1].map((k) => mean(sizes.seven.map((size) => size[k])));
  assert.ok(w <= 3300 && h <= 2450, `about 3150 × 2300, not ${Math.round(w)} × ${Math.round(h)}`);
});

test("twelve milestones with 300 tasks still work", () => {
  checkAll("twelve", 1);
});

test("milestones without tasks are quarters waiting to be built: staked, fenced, with empty plots", () => {
  const fenced = [];
  checkAll("staked", 3, (world, label) => {
    for (const yard of world.yards) {
      assert.ok(yard.staked, label);
      assert.deepEqual([yard.lots, yard.lanes], [[], []]);
      assert.ok(yard.plots.length >= 2, `${label}: ${yard.milestoneId} has plots`);
      const r = yard.rect;
      const fence = world.props.filter((p) => (p.kind === "fence" || p.kind === "fencev") && p.x >= r.x - 40 && p.x <= r.x + r.w + 24 && p.y >= r.y - 40 && p.y <= r.y + r.h + 24);
      fenced.push((fence.length * TILE) / (2 * (r.w + r.h)));
      assert.ok(fenced.at(-1) > 0.15, `${label}: ${yard.milestoneId} has a fence`);
    }
  });
  assert.ok(mean(fenced) > 0.55, `${Math.round(mean(fenced) * 100)} % of the way around, streets left open`);
  checkAll("mixed", 3);
});

test("no plan is a small clearing with exactly the Gate and Sveta's stand", () => {
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const world = model.buildWorld(null, null, { biome, seed });
    assert.deepEqual(problems(world), [], `${biome}, seed ${seed}`);
    assert.ok(world.empty);
    assert.deepEqual(world.things.map((t) => t.kind).sort(), ["gate", "stand"]);
    assert.deepEqual([world.site, world.parking, world.yards], [null, null, []]);
    assert.ok(world.w >= 480 && world.h >= 270, "at least as big as the screen");
    assert.ok(world.w <= 1200 && world.h <= 900, `small, not ${world.w} × ${world.h}`);
  }
});

test("a strange plan is still a city", () => {
  const task = { id: "T001" };
  const odd = [
    { plan: { title: "X" }, milestones: [{ id: "M01" }, { id: "M02", tasks: [task], objectives: null }], inFlight: [{}] },
    { plan: null, milestones: [{ id: "M01", tasks: null, mode: "light" }] },
    { plan: {}, milestones: null },
    { plan: { title: null }, milestones: [null, {}, { id: "M01", mode: "full", objectives: [{ id: "O01" }, { id: "O01", taskIds: ["T001"] }], tasks: [task, { id: "T002", wave: null, objective: "O09" }] }] },
    { plan: { title: "Same again" }, milestones: [{ id: "M01", tasks: [task] }, { id: "M01", tasks: [task, { id: 7, wave: 40 }] }] },
    { milestones: [{ id: 3, tasks: [{ id: "a|b/c" }, { id: "" }] }] },
  ];
  for (const state of odd) for (const docs of [null, {}, { prerequisites: null, project: "P" }]) {
    const world = model.buildWorld(state, docs);
    assert.deepEqual(problems(world).slice(0, 5), [], JSON.stringify(state));
    model.worldSignature(state, docs);
  }
});

test("the same plan is always the same city, and one that's quick to make", () => {
  for (const biome of BIOME_NAMES) assert.deepEqual(model.buildWorld(PLANS.example, null, { biome, seed: 5 }), model.buildWorld(PLANS.example, null, { biome, seed: 5 }), biome);
  assert.notDeepEqual(model.buildWorld(PLANS.example, null, { seed: 5 }).solid, model.buildWorld(PLANS.example, null, { seed: 6 }).solid);
  // the fastest of a few runs, with room for a slow machine: about 130 ms on a laptop
  const times = Array.from({ length: 6 }, (_, k) => {
    const start = performance.now();
    model.buildWorld(PLANS.seven, null, { seed: 40 + k });
    return performance.now() - start;
  });
  assert.ok(Math.min(...times) < 600, `${Math.round(Math.min(...times))} ms`);
});

// ---------------------------------------------------------------- it looks like a town

test("workshops, houses and streets don't stand in rows and columns", () => {
  const shared = [];
  const bent = [];
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const world = model.buildWorld(PLANS.example, null, { biome, seed });
    const label = `${biome}, seed ${seed}`;
    const lots = world.yards[0].lots;
    const most = (list) => Math.max(...Object.values(list.reduce((count, v) => ({ ...count, [v]: (count[v] ?? 0) + 1 }), {})));
    assert.ok(new Set(lots.map((l) => l.x)).size >= 7, `${label}: ${new Set(lots.map((l) => l.x)).size} different x for ${lots.length} workshops`);
    assert.ok(new Set(lots.map((l) => l.y)).size >= 7, `${label}: ${new Set(lots.map((l) => l.y)).size} different y`);
    shared.push(most(lots.map((l) => l.x)), most(lots.map((l) => l.y)));
    assert.ok(Math.max(shared.at(-1), shared.at(-2)) <= 6, `${label}: ${shared.slice(-2)} workshops in one line`);
    // not everything faces one long road: streets run both ways, and most of them turn
    const long = world.streets.filter((street) => street.points.length > 1);
    const across = long.filter((s) => Math.abs(s.points[0][0] - s.points.at(-1)[0]) > Math.abs(s.points[0][1] - s.points.at(-1)[1])).length;
    assert.ok(across > 0 && across < long.length, `${label}: streets run both ways`);
    bent.push(long.filter((s) => s.points.length > 2).length / long.length);
    assert.ok(new Set(world.streets.map((s) => s.width)).size >= 2, `${label}: streets of different widths`);
    // houses in their own sizes
    assert.ok(new Set(world.buildings.map((b) => `${b.w}×${b.h}`)).size >= Math.min(8, world.buildings.length * 0.6), `${label}: houses differ`);
  }
  assert.ok(mean(shared) < 3.6, `${mean(shared).toFixed(2)} workshops share a line`);
  assert.ok(mean(bent) > 0.4, `${Math.round(mean(bent) * 100)} % of the streets bend`);
});

test("each environment is another kind of place, not only another colour", () => {
  const share = (biome, test) => mean(seeds(4).map((seed) => {
    const world = model.buildWorld(PLANS.example, null, { biome, seed });
    return test(world);
  }));
  const count = (code) => (world) => world.surface.reduce((sum, c) => sum + (c === code ? 1 : 0), 0) / world.surface.length;
  const towers = (world) => world.buildings.filter((b) => b.kind === "tower").length;
  const houses = (world) => (world.buildings.length / (world.w * world.h)) * 1e6;
  const bridges = (world) => world.surface.filter((c) => c === SURFACE.BRIDGE).length;
  assert.ok(share("neon", towers) > share("snow", towers) + 3, "towers stand in the night city");
  assert.ok(share("neon", houses) > share("snow", houses) * 1.5, "the night city is dense, the village isn't");
  assert.ok(share("harbor", count(SURFACE.WATER)) > 0.12, "the port has the sea");
  // a waterfront people use: piers they can walk out on (a tile that isn't solid can be reached), boats beside them
  assert.ok(share("harbor", (world) => world.surface.filter((c, i) => c === SURFACE.BRIDGE && !world.solid[i]).length) > 25, "the port has piers");
  assert.ok(share("harbor", (world) => world.props.filter((p) => p.kind === "boat").length) >= 3, "and boats");
  assert.ok(share("meadow", bridges) > 4, "the river town has bridges");
  assert.ok(share("rust", (world) => world.streets.filter((s) => s.kind === "rail").length) === 1, "the foundry town has its line");
  assert.equal(share("orbit", bridges), 0, "nobody bridges a crater");
});

test("wave 1 stands nearer to a district's entrance than the last wave", () => {
  const gaps = [];
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const { yards } = model.buildWorld(PLANS.example, null, { biome, seed });
    const [yard] = yards;
    const away = (wave) => mean(yard.lots.filter((l) => l.wave === wave).map((l) => Math.hypot(l.x + 32 - yard.entrance.x, l.y + 32 - yard.entrance.y)));
    gaps.push(away(yard.waves) - away(1));
  }
  assert.ok(gaps.filter((gap) => gap > 0).length >= gaps.length * 0.75, `${gaps.filter((gap) => gap > 0).length} of ${gaps.length}`);
  assert.ok(mean(gaps) > 60, `${Math.round(mean(gaps))} px further on average`);
});

test("the big build shows soon after arriving", () => {
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const { site, spawn } = model.buildWorld(PLANS.example, null, { biome, seed });
    const dx = Math.max(site.x - spawn.x, spawn.x - site.x - SITE.w, 0);
    const dy = Math.max(site.y - spawn.y, spawn.y - site.y - SITE.h, 0);
    assert.ok(Math.hypot(dx, dy) < 620, `${biome}, seed ${seed}: ${Math.round(Math.hypot(dx, dy))} px from the Gate to the site`);
  }
});

// ---------------------------------------------------------------- growing

const places = (world, id) => {
  const yard = world.yards.find((y) => y.milestoneId === id);
  return Object.fromEntries(yard.lots.map((lot) => [lot.taskId, [lot.x - yard.entrance.x, lot.y - yard.entrance.y]]));
};

test("when a milestone gets its tasks, the ones that were there keep their streets", () => {
  const before = planOf([[waves(4, 1), waves(5, 2), waves(3, 3)], [waves(4, 1), waves(4, 2)], null, null]);
  const after = structuredClone(before);
  const later = planOf([[waves(4, 1), waves(5, 2), waves(3, 3)], [waves(4, 1), waves(4, 2)], [waves(5, 1), waves(6, 2)], null]);
  after.milestones[2] = later.milestones[2];
  let stayed = 0;
  let all = 0;
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const [a, b] = [before, after].map((state) => model.buildWorld(state, null, { biome, seed }));
    for (const id of ["M01", "M02"]) {
      assert.deepEqual(places(b, id), places(a, id), `${biome}, seed ${seed}: ${id} looks the same inside`);
      const from = (world) => {
        const yard = world.yards.find((y) => y.milestoneId === id);
        return [yard.entrance.x - world.site.x, yard.entrance.y - world.site.y];
      };
      all += 1;
      if (from(a).every((v, k) => Math.abs(v - from(b)[k]) <= 64)) stayed += 1;
    }
    const gate = (world) => [world.spawn.x - world.site.x, world.spawn.y - world.site.y];
    assert.deepEqual(gate(b), gate(a), `${biome}, seed ${seed}: the Gate stays where it was`);
  }
  assert.ok(stayed / all > 0.8, `${stayed} of ${all} districts stand where they stood`);
});

test("one more task leaves the other streets of its milestone alone", () => {
  const before = planOf([[waves(4, 1), waves(5, 2), waves(3, 3)]]);
  const after = structuredClone(before);
  after.milestones[0].tasks.push({ id: "T099", title: "One more", wave: 4, objective: "O03", status: "TODO" });
  let same = 0;
  let all = 0;
  for (const biome of BIOME_NAMES) for (const seed of seeds(4)) {
    const [a, b] = [before, after].map((state) => places(model.buildWorld(state, null, { biome, seed }), "M01"));
    for (const task of before.milestones[0].tasks.filter((t) => t.objective !== "O03")) {
      all += 1;
      if (String(a[task.id]) === String(b[task.id])) same += 1;
    }
  }
  assert.ok(same / all > 0.8, `${same} of ${all} workshops stay where they were`);
});

// ---------------------------------------------------------------- the environment, the signature, the pieces it exports

test("the environment: asked for, else the blueprint's, else neon for the example, else by the plan's title", () => {
  const state = planOf([[[1]]], "Some shop");
  assert.equal(model.buildWorld(state, null, { biome: "rust", blueprint: { scene: "sand" } }).biome, "rust");
  assert.equal(model.buildWorld(state, null, { blueprint: { scene: "sand" } }).biome, "sand");
  assert.equal(model.buildWorld(state, null, { biome: "nowhere", blueprint: { scene: "sand" } }).biome, "sand");
  assert.equal(model.buildWorld(example, null).biome, "neon");
  assert.equal(model.buildWorld(example, null, { blueprint: { scene: "orbit" } }).biome, "orbit");
  const own = model.buildWorld(state, null, { blueprint: { scene: "nowhere" } }).biome;
  assert.equal(model.buildWorld(state, null).biome, own);
  assert.ok(BIOME_NAMES.includes(own));
  assert.ok(new Set(Array.from({ length: 30 }, (_, k) => model.buildWorld({ plan: { title: `Plan ${k}` } }, null).biome)).size >= 5, "titles spread over the environments");
});

test("the signature changes with what the city is made from, and only then", () => {
  const sign = (change) => {
    const state = structuredClone(PLANS.example);
    change(state);
    return model.worldSignature(state, null);
  };
  const same = sign(() => {});
  assert.equal(sign((s) => (s.milestones[0].tasks[0].status = "DONE")), same, "a task that moves on doesn't rebuild the city");
  assert.equal(sign((s) => (s.inFlight = [{ taskId: "T001", role: "implementer" }])), same);
  for (const change of [(s) => (s.plan.title = "Another"), (s) => (s.example = false), (s) => s.milestones[0].tasks.pop(), (s) => (s.milestones[0].tasks[0].wave = 9), (s) => s.milestones.pop(), (s) => (s.plan = null)]) assert.notEqual(sign(change), same, String(change));
});

test("view 2 can still draw a yard as waves and rows", () => {
  const { yards } = model.buildWorld(PLANS.mixed, null, { seed: 3 });
  for (const yard of yards) for (const lane of yard.lanes) {
    const lots = yard.lots.filter((lot) => lot.laneKey === lane.key);
    assert.equal(new Set(lots.map((lot) => `${lot.wave}/${lot.row}`)).size, lots.length, "one cell each");
    assert.ok(lots.every((lot) => lot.row < lane.rows));
  }
});

test("a city without an archive has no archive buildings", () => {
  const kinds = (archive) => planCity({ seed: "s", biome: "meadow", milestones: [], archive }).things.map((t) => t.kind);
  for (const kind of ["charter", "works", "vault", "cornerstone"]) {
    assert.ok(kinds(true).includes(kind));
    assert.ok(!kinds(false).includes(kind));
  }
});
