// The road out of town and who drives on it: cars, buses and motorcycles, each place's own. They keep to their lane,
// never run anybody over, and always get past in the end.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { BIOME_NAMES, SURFACE, TILE, VEHICLE_RADIUS } = await import(join(PV, "city-kit.js"));
const { buildWorld } = await import(join(PV, "world-model.js"));
const { createTraffic, kindsInTurn, laneOf, onLane, trafficVehicle } = await import(join(PV, "traffic.js"));
const { LENGTH, TRAFFIC_KINDS, trafficDrawables, trafficSkin } = await import(join(PV, "traffic-art.js"));
const { createVehicle, stepVehicle } = await import(join(PV, "vehicles.js"));
const { EFFECTS, hornOf, passing } = await import(join(PV, "sound-recipes.js"));
const { gridSurface } = await import(join(PV, "world-art.js"));

const visit = (biome, seed = 5) => buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed, visit: true });
const worlds = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, visit(biome)]));
const DT = 1 / 30;

// Drives for so many seconds. others(t): who is in the way; each(t, events): what to look at after every step.
function drive(traffic, seconds, others = () => [], each = () => {}) {
  for (let t = 0; t < seconds; t += DT) each(t, traffic.step(DT, others(t)));
}

test("the lane comes in on the right, goes round the signpost and out again, without a jump", () => {
  for (const biome of BIOME_NAMES) for (const seed of [5, 21, 77]) {
    const world = visit(biome, seed);
    const { ring, out } = world.wayout;
    const lane = laneOf(world.wayout);
    const label = `${biome}, seed ${seed}`;
    const inside = ([x, y]) => x > 0 && y > 0 && x < world.w && y < world.h;
    assert.ok(!inside(lane.points[0]) && !inside(lane.points.at(-1)), `${label}: they come from outside and leave the picture`);
    for (let k = 1; k < lane.points.length; k += 1) assert.ok(Math.hypot(lane.points[k][0] - lane.points[k - 1][0], lane.points[k][1] - lane.points[k - 1][1]) < 6, `${label}: no jump`);
    // every point inside the world is on the road, never on a pavement or in the sea
    const on = lane.points.filter(inside).map(([x, y]) => world.surface[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)]);
    assert.ok(on.filter((s) => s === SURFACE.ROAD || s === SURFACE.BRIDGE || s === SURFACE.CROSSING).length > on.length * 0.97, `${label}: on the road`);
    // right-hand traffic: whoever comes in has the middle of the road on the left
    const s = 20;
    const at = onLane(lane, s);
    const middle = out.at(-1);
    const left = (middle[0] - at.x) * Math.sin(at.angle) - (middle[1] - at.y) * Math.cos(at.angle);
    assert.ok(left > 0, `${label}: on the right side`);
    // all the way round, on every side of the signpost
    const sides = new Set(lane.points.filter(([x, y]) => Math.hypot((x - ring.x) / ring.rx, (y - ring.y) / ring.ry) < 1.35).map(([x, y]) => `${x > ring.x}${y > ring.y}`));
    assert.equal(sides.size, 4, label);
  }
});

test("two minutes on the road: all kinds, nobody drives into anybody, the buses stop", () => {
  for (const biome of BIOME_NAMES) {
    const traffic = createTraffic(worlds[biome]);
    const kinds = new Set();
    const heard = new Set();
    let most = 0;
    let gone = 0;
    let before = new Set();
    drive(traffic, 120, undefined, (t, events) => {
      for (const e of events) heard.add(e.type);
      for (const v of traffic.all) kinds.add(v.kind);
      most = Math.max(most, traffic.all.length);
      const now = new Set(traffic.all.map((v) => v.id));
      gone += [...before].filter((id) => !now.has(id)).length;
      before = now;
      for (const a of traffic.all) for (const b of traffic.all) if (a.s < b.s) assert.ok(b.s - a.s > (LENGTH[a.kind] + LENGTH[b.kind]) / 2, `${biome}, ${t.toFixed(1)} s: a ${a.kind} in a ${b.kind}`);
    });
    assert.deepEqual([...kinds].sort(), [...TRAFFIC_KINDS].sort(), biome);
    assert.ok(most >= 2 && most <= 5, `${biome}: ${most} at once`);
    assert.ok(gone >= 8, `${biome}: ${gone} have left`);
    assert.ok(!heard.has("horn"), "nobody honks at nobody");
    if (worlds[biome].wayout.stop) assert.ok(heard.has("stops") && heard.has("leaves"), `${biome}: the bus stops, and goes on`);
  }
});

test("they wait for whoever stands in the road, sound the horn, and get past", () => {
  for (const biome of BIOME_NAMES) for (const part of [0.22, 0.75]) {
    const traffic = createTraffic(worlds[biome]);
    const at = onLane(traffic.lane, traffic.lane.length * part);
    const owner = { x: at.x, y: at.y, r: 6, owner: true };
    let horns = 0;
    const past = new Set();
    drive(traffic, 60, () => [owner], (t, events) => {
      horns += events.filter((e) => e.type === "horn").length;
      // whoever was there already when the owner stepped out doesn't count
      if (t > 4) assert.ok(!traffic.hits(owner.x, owner.y, 0), `${biome} at ${part}, ${t.toFixed(1)} s: run over`);
      for (const v of traffic.all) if (v.s > traffic.lane.length * part + 60 && v.age > 4) past.add(v.id);
    });
    assert.ok(horns > 0, `${biome} at ${part}: the horn`);
    assert.ok(past.size >= 3, `${biome} at ${part}: ${past.size} got past`);
  }
});

test("the owner always gets to the end of the road, also on the wrong side", () => {
  for (const biome of BIOME_NAMES) for (const seed of [5, 66]) for (const kind of ["bike", "hauler"]) {
    const world = visit(biome, seed);
    const { arrive, ask, out } = world.wayout;
    const traffic = createTraffic(world);
    let v = createVehicle(kind, { x: arrive.x, y: arrive.y, dir: (arrive.dir + 4) % 8 });
    // along the road, as somebody with four arrow keys would
    const nearest = () => out.reduce((best, [x, y], k) => (Math.hypot(x - v.x, y - v.y) < Math.hypot(out[best][0] - v.x, out[best][1] - v.y) ? k : best), 0);
    const steer = () => {
      const [x, y] = out[Math.min(out.length - 1, nearest() + 3)];
      const far = Math.hypot(x - v.x, y - v.y) || 1;
      return { dx: Math.round((x - v.x) / far), dy: Math.round((y - v.y) / far) };
    };
    const solid = (x, y, r) => [[-r, -r], [r, -r], [-r, r], [r, r]].some(([px, py]) => world.solid[Math.floor((y + py) / TILE) * world.tilesW + Math.floor((x + px) / TILE)] !== 0);
    let there = null;
    for (let t = 0; t < 40 && there === null; t += DT) {
      const from = { x: v.x, y: v.y };
      v = stepVehicle(v, steer(), DT, (x, y, r) => solid(x, y, r) || traffic.hits(x, y, r, from));
      traffic.step(DT, [{ x: v.x, y: v.y, r: VEHICLE_RADIUS[kind] + 2, owner: true }]);
      if (v.x > ask.x && v.x < ask.x + ask.w && v.y > ask.y && v.y < ask.y + ask.h) there = t;
    }
    assert.ok(there !== null, `${biome}, seed ${seed}, ${kind}: never got to the end of the road`);
  }
});

test("a car is solid, but whoever is touched already can always walk away", () => {
  const traffic = createTraffic(worlds.meadow, { still: true });
  const [v] = traffic.all;
  assert.ok(traffic.hits(v.x, v.y, 5));
  assert.ok(!traffic.hits(v.x, v.y, 5, { x: v.x, y: v.y }));
  assert.ok(!traffic.hits(v.x + 200, v.y, 5));
});

test("the same city has the same traffic; with reduced motion it stands; nobody starts where the owner comes in", () => {
  const run = () => {
    const traffic = createTraffic(worlds.neon);
    drive(traffic, 20);
    return JSON.stringify(traffic.all);
  };
  assert.equal(run(), run());
  for (const biome of BIOME_NAMES) for (const seed of [5, 21, 77, 300]) for (const still of [false, true]) {
    const world = visit(biome, seed);
    const traffic = createTraffic(world, { still });
    const { arrive } = world.wayout;
    assert.ok(traffic.all.length >= 1, `${biome}, seed ${seed}: somebody is on the way`);
    for (const v of traffic.all) assert.ok(Math.hypot(v.x - arrive.x, v.y - arrive.y) > 80, `${biome}, seed ${seed}`);
    if (!still) continue;
    const before = JSON.stringify(traffic.all);
    drive(traffic, 5);
    assert.equal(JSON.stringify(traffic.all), before);
  }
  const quiet = createTraffic({ biome: "sand", seed: 1 });
  quiet.step(1);
  assert.deepEqual([quiet.all, quiet.hits(1, 1, 5), quiet.drawables(0)], [[], false, []], "a world without a road has none");
});

test("never two buses in a row, never long without one", () => {
  let n = 0;
  const next = kindsInTurn(() => (n = (n * 16807 + 7) % 2147483647) / 2147483647);
  const list = Array.from({ length: 200 }, next);
  let since = 0;
  list.forEach((kind, k) => {
    assert.ok(!(kind === "bus" && list[k - 1] === "bus"));
    since = kind === "bus" ? 0 : since + 1;
    assert.ok(since <= 6);
  });
});

test("each place has its own cars and buses, seen from every side, and its own horns", () => {
  for (const kind of ["car", "bus"]) assert.equal(new Set(BIOME_NAMES.map((biome) => trafficSkin(biome, kind).name)).size, BIOME_NAMES.length, `${kind}: seven different ones`);
  for (const biome of BIOME_NAMES) for (const kind of TRAFFIC_KINDS) {
    const looks = new Set();
    for (let k = 0; k < 16; k += 1) {
      const v = trafficVehicle(biome, kind, k, { x: 100, y: 100, angle: (k / 16) * Math.PI * 2 });
      let painted = 0;
      for (const d of trafficDrawables(v, { biome, t: 0.4 })) {
        assert.ok([d.x, d.y, d.w, d.h, d.sortY].every(Number.isFinite), `${biome} ${kind}`);
        if (!d.key) continue;
        const s = gridSurface(d.w, d.h);
        d.paint(s);
        const count = s.data.reduce((sum, c) => sum + (c >>> 24 ? 1 : 0), 0);
        painted += count;
        looks.add(d.key);
      }
      assert.ok(painted > 150, `${biome} ${kind} from side ${k}: ${painted} px`);
    }
    assert.ok(looks.size >= 8, `${biome} ${kind}: ${looks.size} pictures`);
    assert.ok(EFFECTS[hornOf(biome, kind)] && EFFECTS[passing(biome, kind)], `${biome} ${kind} is heard`);
  }
  assert.ok(new Set(BIOME_NAMES.map((biome) => hornOf(biome, "bus"))).size >= 4);
  assert.ok(EFFECTS["bus-stops"] && EFFECTS["bus-leaves"]);
});
