// Who drives through the streets, flies over the roofs and sails along the shore: each place's own. They keep to their lane,
// take turns at the crossings, never stand in each other, never run anybody over, and always get on in the end.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { BIOME_NAMES, SURFACE, TILE, VEHICLE_RADIUS } = await load("city-kit.js");
const { buildWorld } = await load("world-model.js");
const { createTraffic, kindsInTurn, trafficVehicle } = await load("traffic.js");
const { LENGTH, SHAPE, TRAFFIC_KINDS, trafficDrawables, trafficSkin } = await load("traffic-art.js");
const { LANE, netOf, pointAt } = await load("traffic-net.js");
const { GROUND, viewOf } = await load("vehicle-solids.js");
const { createVehicle, stepVehicle } = await load("vehicles.js");
const { EFFECTS, hornOf, passing } = await load("sound-recipes.js");
const { createRandom, gridSurface } = await load("world-art.js");

const visit = (biome, seed = 5) => buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed, visit: true });
const worlds = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, visit(biome)]));
const others = Object.fromEntries(["meadow", "neon", "rust", "cave"].map((biome) => [biome, visit(biome, 21)]));
const DT = 1 / 30;
const onRoad = (traffic) => traffic.all.filter((v) => v.layer === "road");

// Drives for so many seconds. others(t): who is in the way; each(t, events): what to look at after every step.
function drive(traffic, seconds, others = () => [], each = () => {}) {
  for (let t = 0; t < seconds; t += DT) each(t, traffic.step(DT, others(t)));
}

// How deep two vehicles stand in each other: their bodies, and what they pull, as boxes on the ground.
const boxes = (v) => {
  const { long, wide, tail } = SHAPE[v.kind];
  const box = (p, l) => ({ x: p.x, y: p.y / GROUND, a: viewOf(p.angle), l: l / 2, w: wide });
  return [box(v, long), ...(v.tail ?? []).map((part, k) => box(part, tail[k].long))];
};
function depth(p, q) {
  let least = Infinity;
  for (const a of [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2]) {
    const reach = (b) => Math.abs(Math.cos(b.a - a)) * b.l + Math.abs(Math.sin(b.a - a)) * b.w;
    const gap = Math.abs((q.x - p.x) * Math.cos(a) + (q.y - p.y) * Math.sin(a)) - reach(p) - reach(q);
    if (gap >= 0) return 0;
    least = Math.min(least, -gap);
  }
  return least;
}
function apart(list, label) {
  for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) {
    const [a, b] = [list[i], list[j]];
    if (Math.abs(a.x - b.x) > 230 || Math.abs(a.y - b.y) > 230) continue;
    for (const p of boxes(a)) for (const q of boxes(b)) assert.ok(depth(p, q) < 2, `${label}: a ${a.kind} (${a.id}) in a ${b.kind} (${b.id}) at ${Math.round(a.x)}, ${Math.round(a.y)}`);
  }
}

test("the lanes lie on the road, on its right side, without a jump, and every one leads on", () => {
  for (const biome of BIOME_NAMES) for (const world of [worlds[biome], others[biome]].filter(Boolean)) {
    const net = netOf(world.drive);
    const label = `${biome}, seed ${world.seed}`;
    assert.ok(net.lanes.length > 8, `${label}: ${net.lanes.length} lanes`);
    let on = 0;
    let all = 0;
    for (const p of net.paths) for (let k = 0; k < p.n; k += 1) {
      if (k) assert.ok(Math.hypot(p.x[k] - p.x[k - 1], p.y[k] - p.y[k - 1]) < 7, `${label}: no jump`);
      const surface = world.surface[Math.floor(p.y[k] / TILE) * world.tilesW + Math.floor(p.x[k] / TILE)];
      if (p.x[k] < 0 || p.y[k] < 0 || p.x[k] >= world.w || p.y[k] >= world.h) continue;
      all += 1;
      if ([SURFACE.ROAD, SURFACE.BRIDGE, SURFACE.CROSSING, SURFACE.RAIL].includes(surface)) on += 1;
    }
    assert.ok(on > all * 0.96, `${label}: ${((on / all) * 100).toFixed(1)}% on the road`);
    for (const lane of net.lanes) {
      assert.ok(lane.out || lane.ways.length, `${label}: lane ${lane.id} leads nowhere`);
      if (lane.length < 120) continue;
      // whoever drives has the other lane on the left
      const [k, twin] = [lane.n >> 1, net.paths[lane.twin]];
      const [dx, dy] = [lane.x[k + 1] - lane.x[k - 1], lane.y[k + 1] - lane.y[k - 1]];
      let best = 0;
      for (let i = 0; i < twin.n; i += 1) if (Math.hypot(twin.x[i] - lane.x[k], twin.y[i] - lane.y[k]) < Math.hypot(twin.x[best] - lane.x[k], twin.y[best] - lane.y[k])) best = i;
      assert.ok(dx * (twin.y[best] - lane.y[k]) - dy * (twin.x[best] - lane.x[k]) < 0, `${label}: lane ${lane.id} on the right`);
      assert.ok(Math.hypot(twin.x[best] - lane.x[k], twin.y[best] - lane.y[k]) > LANE, `${label}: lane ${lane.id} beside the other one`);
    }
    // the roads out: one lane goes, one comes
    assert.equal(net.outs.length, world.drive.nodes.filter((n) => n.out).length, label);
  }
});

test("ten minutes of traffic: nobody stands in anybody, nobody waits for long, buses stop, and they come and go", () => {
  for (const [biome, seed] of [["neon", 5], ["meadow", 21], ["harbor", 5], ["rust", 21], ["cave", 5]]) {
    const world = (seed === 5 ? worlds : others)[biome];
    const traffic = createTraffic(world);
    const label = `${biome}, seed ${seed}`;
    const first = new Set(traffic.all.map((v) => v.id));
    const heard = new Set();
    let n = 0;
    drive(traffic, 600, undefined, (t, events) => {
      for (const e of events) heard.add(e.type);
      n += 1;
      if (n % 18) return;
      const road = onRoad(traffic);
      apart(road, `${label}, ${t.toFixed(1)} s`);
      for (const v of road) assert.ok(v.idle < 25, `${label}, ${t.toFixed(1)} s: a ${v.kind} waits for ${v.idle.toFixed(0)} s at ${Math.round(v.x)}, ${Math.round(v.y)}`);
    });
    assert.ok(!heard.has("horn"), "nobody honks at nobody");
    if (world.stops.length > 2) assert.ok(heard.has("stops") && heard.has("leaves"), `${label}: the buses stop, and go on`);
    if (traffic.net.outs.length) assert.ok(onRoad(traffic).filter((v) => !first.has(v.id)).length > 3, `${label}: others have come`);
  }
});

test("each place has as many on its streets as fit it, all its kinds, and they stay that many", () => {
  const range = { meadow: [18, 34], sand: [10, 24], snow: [10, 24], neon: [80, 130], rust: [20, 44], harbor: [22, 48], orbit: [9, 24], cave: [12, 28], rift: [8, 24] };
  for (const biome of BIOME_NAMES) for (const world of [worlds[biome], others[biome]].filter(Boolean)) {
    const traffic = createTraffic(world);
    const label = `${biome}, seed ${world.seed}`;
    const kinds = new Set(traffic.all.map((v) => v.kind));
    const [least, most] = range[biome];
    assert.ok(onRoad(traffic).length >= least && onRoad(traffic).length <= most, `${label}: ${onRoad(traffic).length} on the road`);
    const missing = TRAFFIC_KINDS[biome].filter((kind) => !kinds.has(kind) && !["fishing", "sailing", "ferry"].includes(kind));
    assert.ok(missing.length <= 1, `${label}: no ${missing}`);
    drive(traffic, 60);
    assert.ok(onRoad(traffic).length >= least * 0.8, `${label}: ${onRoad(traffic).length} after a minute`);
    if (["neon", "orbit", "rift"].includes(biome)) assert.ok(traffic.all.some((v) => v.layer === "air" && v.z > 40), `${label}: somebody flies`);
  }
});

test("they wait for whoever stands in the road, sound the horn at the owner only, and get past", () => {
  for (const biome of BIOME_NAMES) for (const owner of [true, false]) {
    const traffic = createTraffic(worlds[biome]);
    // the busiest long street, somewhere in its middle, with nobody near
    const lane = traffic.net.lanes.filter((l) => l.length > 420 && !l.out && !l.comes).sort((a, b) => b.main - a.main || b.ways.length - a.ways.length || a.length - b.length)[0];
    const one = pointAt(lane, lane.length * 0.5, { r: 6, ...(owner && { owner }) });
    drive(traffic, 40, () => (traffic.hits(one.x, one.y, 90) ? [] : [one]));
    let horns = 0;
    const near = new Set();
    const past = new Set();
    drive(traffic, 100, () => [one], (t, events) => {
      horns += events.filter((e) => e.type === "horn").length;
      if (t > 4) assert.ok(!traffic.hits(one.x, one.y, 0), `${biome}, ${t.toFixed(1)} s: run over`);
      for (const v of onRoad(traffic)) {
        const far = Math.hypot(v.x - one.x, v.y - one.y);
        if (far < 60 && t < 60) near.add(v.id);
        else if (far > 150 && near.has(v.id)) past.add(v.id);
      }
    });
    assert.ok(near.size === 0 || past.size >= near.size * 0.5, `${biome}: ${past.size} of ${near.size} got past`);
    if (!owner) assert.equal(horns, 0, `${biome}: they honk at the owner only`);
    else if (near.size > 3) assert.ok(horns > 0, `${biome}: the horn`);
  }
});

test("thirty people who cross the streets: still nobody stands in anybody", () => {
  for (const biome of ["neon", "meadow", "rust"]) {
    const traffic = createTraffic(worlds[biome]);
    const random = createRandom(9);
    const { lanes } = traffic.net;
    const beside = () => {
      const lane = lanes[Math.floor(random() * lanes.length)];
      const p = pointAt(lane, random() * lane.length, {});
      return { x: p.x + (random() - 0.5) * 110, y: p.y + (random() - 0.5) * 110 };
    };
    const people = Array.from({ length: 30 }, () => ({ x: -500, y: -500, r: 5, goal: null, speed: 30 + random() * 40 }));
    let n = 0;
    drive(traffic, 120, () => people, () => {
      for (const p of people) {
        if (!p.goal || Math.hypot(p.goal.x - p.x, p.goal.y - p.y) < 3) {
          const at = p.goal && random() < 0.8 ? { x: p.x, y: p.y } : beside();
          if (traffic.hits(at.x, at.y, 60)) continue;
          const a = random() * Math.PI * 2;
          Object.assign(p, at, { goal: { x: at.x + Math.cos(a) * 130, y: at.y + Math.sin(a) * 130 } });
        }
        const far = Math.hypot(p.goal.x - p.x, p.goal.y - p.y);
        const [x, y] = [p.x + ((p.goal.x - p.x) / far) * p.speed * DT, p.y + ((p.goal.y - p.y) / far) * p.speed * DT];
        if (traffic.hits(x, y, p.r, p)) p.goal = { x: p.x * 2 - p.goal.x, y: p.y * 2 - p.goal.y };
        else Object.assign(p, { x, y });
      }
      n += 1;
      if (n % 12 === 0) apart(onRoad(traffic), biome);
    });
  }
});

test("the owner always gets down the street, with the others and against them", () => {
  for (const biome of BIOME_NAMES) for (const [kind, way] of [["bike", 1], ["bike", -1], ["hauler", -1]]) {
    const world = worlds[biome];
    const traffic = createTraffic(world);
    const solid = (x, y, r) => [[-r, -r], [r, -r], [-r, r], [r, r]].some(([px, py]) => world.solid[Math.floor((y + py) / TILE) * world.tilesW + Math.floor((x + px) / TILE)] !== 0);
    const free = (l) => Array.from({ length: l.n }, (_, k) => k).every((k) => !solid(l.x[k], l.y[k], VEHICLE_RADIUS[kind]));
    const lane = traffic.net.lanes.filter((l) => l.length > 380 && l.length < 1400 && !l.out && !l.comes && free(l)).sort((a, b) => b.length - a.length)[0];
    assert.ok(lane, biome);
    const far = (k, v) => Math.hypot(lane.x[k] - v.x, lane.y[k] - v.y);
    let k = way > 0 ? 8 : lane.n - 9;
    let v = createVehicle(kind, { x: lane.x[k], y: lane.y[k], dir: 0 });
    let there = null;
    for (let t = 0; t < 90 && there === null; t += DT) {
      // somebody with four arrow keys, who keeps to the middle of the lane
      for (let i = Math.max(0, k - 10); i < Math.min(lane.n, k + 11); i += 1) if (far(i, v) < far(k, v)) k = i;
      const goal = Math.max(0, Math.min(lane.n - 1, k + 6 * way));
      const key = (d) => (Math.abs(d) > 4 ? Math.sign(d) : 0);
      const from = { x: v.x, y: v.y };
      v = stepVehicle(v, { dx: key(lane.x[goal] - v.x), dy: key(lane.y[goal] - v.y) }, DT, (x, y, r) => solid(x, y, r) || traffic.hits(x, y, r, from));
      traffic.step(DT, [{ x: v.x, y: v.y, r: VEHICLE_RADIUS[kind] + 2, owner: true }]);
      if (way > 0 ? k > lane.n - 9 : k < 9) there = t;
    }
    assert.ok(there !== null, `${biome}, ${kind}, ${way > 0 ? "with" : "against"} the others: stuck at ${Math.round(v.x)}, ${Math.round(v.y)} in lane ${lane.id}`);
  }
});

test("the boats stay on the water, each at its distance from the shore, and nobody meets", () => {
  let places = 0;
  for (const biome of BIOME_NAMES) {
    const world = worlds[biome];
    const traffic = createTraffic(world);
    const boats = traffic.all.filter((v) => v.layer === "sea");
    if (!boats.length) continue;
    places += 1;
    assert.ok(boats.length <= 18, `${biome}: ${boats.length} boats`);
    const start = boats.map((v) => v.x + v.y);
    for (let t = 0; t < 120; t += 1) {
      traffic.step(DT * 4);
      if (t % 10) continue;
      for (const v of boats) for (const d of [-0.5, 0, 0.5]) {
        const [x, y] = [v.x + Math.cos(v.angle) * LENGTH[v.kind] * d, v.y + Math.sin(v.angle) * LENGTH[v.kind] * d * GROUND];
        assert.equal(world.sea[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)], 1, `${biome}: a ${v.kind} on land at ${Math.round(x)}, ${Math.round(y)}`);
      }
      apart(boats, biome);
    }
    assert.ok(boats.some((v, k) => Math.abs(v.x + v.y - start[k]) > 40), `${biome}: they sail`);
  }
  assert.ok(places >= 3, `boats in ${places} places`);
});

test("a car is solid, but whoever is touched already can always walk away; who flies touches nobody", () => {
  const traffic = createTraffic(worlds.meadow, { still: true });
  const [v] = traffic.all;
  assert.ok(traffic.hits(v.x, v.y, 5));
  assert.ok(!traffic.hits(v.x, v.y, 5, { x: v.x, y: v.y }));
  assert.ok(!traffic.hits(-300, -300, 5));
  const above = createTraffic({ ...worlds.neon, drive: null }, { still: true });
  const flyer = above.all.find((one) => one.layer === "air");
  assert.ok(!above.hits(flyer.x, flyer.y, 5));
});

test("the same city has the same traffic; with reduced motion it stands; nobody starts where the owner comes in", () => {
  const run = () => {
    const traffic = createTraffic(worlds.neon);
    drive(traffic, 20, () => [{ x: 900, y: 900, r: 6, owner: true }]);
    return JSON.stringify(traffic.all);
  };
  assert.equal(run(), run());
  for (const biome of BIOME_NAMES) {
    const world = worlds[biome];
    const traffic = createTraffic(world, { still: true });
    assert.ok(traffic.all.length > 4, biome);
    for (const p of [world.spawn, ...(world.exits ?? []).map((e) => e.arrive)]) for (const v of onRoad(traffic)) assert.ok(Math.hypot(v.x - p.x, v.y - p.y) > 80, `${biome}: a ${v.kind} where the owner comes in`);
    const before = JSON.stringify(traffic.all);
    drive(traffic, 5);
    assert.equal(JSON.stringify(traffic.all), before);
    assert.ok(onRoad(createTraffic(world, { density: 0.4 })).length < onRoad(createTraffic(world)).length * 0.7, `${biome}: fewer`);
  }
  for (const nothing of [{ biome: "sand", seed: 1 }, { biome: "sand", seed: 1, drive: { nodes: [], edges: [] }, stops: [], exits: [] }]) {
    const quiet = createTraffic(nothing);
    quiet.step(1);
    assert.deepEqual([quiet.all, quiet.hits(1, 1, 5), quiet.drawables(0)], [[], false, []], "a world without a road has none");
  }
});

test("never two buses in a row on the way to another place, never long without one", () => {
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

test("each place has its own kinds in several paints, seen from every side, inside their pictures, and heard", () => {
  for (const kind of ["car", "bus"]) assert.equal(new Set(BIOME_NAMES.map((biome) => trafficSkin(biome, kind).name)).size, BIOME_NAMES.length, `${kind}: a different one everywhere`);
  for (const biome of BIOME_NAMES) {
    assert.ok(TRAFFIC_KINDS[biome].length >= 5, biome);
    const names = TRAFFIC_KINDS[biome].map((kind) => trafficSkin(biome, kind).name);
    assert.equal(new Set(names).size, names.length, `${biome}: ${names}`);
    assert.ok(TRAFFIC_KINDS[biome].filter((kind) => trafficSkin(biome, kind).paints > 1).length >= 2, `${biome}: several paints`);
    const pictures = new Map();
    for (const kind of TRAFFIC_KINDS[biome]) {
      const looks = new Set();
      for (let k = 0; k < 16; k += 1) {
        const v = trafficVehicle(biome, kind, k, { x: 100, y: 100, angle: (k / 16) * Math.PI * 2 });
        v.tail?.forEach((part, i) => Object.assign(part, { x: 100 - (i + 1) * 40, y: 100, angle: v.angle, heading: v.heading, view: v.view }));
        let painted = 0;
        for (const d of trafficDrawables(v, { biome, t: 0.4 })) {
          assert.ok([d.x, d.y, d.w, d.h, d.sortY].every(Number.isFinite) && d.w < 260 && d.h < 260, `${biome} ${kind}`);
          if (!d.key) continue;
          const s = gridSurface(d.w, d.h);
          d.paint(s);
          painted += s.data.reduce((sum, c) => sum + (c >>> 24 ? 1 : 0), 0);
          looks.add(d.key);
          // whoever has the same key looks the same
          const look = Buffer.from(s.data.buffer).toString("base64");
          assert.equal(pictures.get(d.key) ?? look, look, `${biome} ${kind}: ${d.key}`);
          pictures.set(d.key, look);
          if (!d.key.includes("shadow")) for (let y = 0; y < d.h; y += 1) for (const x of [0, d.w - 1]) assert.ok(s.data[y * d.w + x] >>> 24 < 200, `${biome} ${kind} from side ${k}: cut off at the edge`);
        }
        assert.ok(painted > 150, `${biome} ${kind} from side ${k}: ${painted} px`);
      }
      assert.ok(looks.size >= 8, `${biome} ${kind}: ${looks.size} pictures`);
      assert.ok(EFFECTS[hornOf(biome, kind)] && EFFECTS[passing(biome, kind)], `${biome} ${kind} is heard`);
    }
  }
  assert.ok(new Set(BIOME_NAMES.map((biome) => hornOf(biome, "bus"))).size >= 4);
  assert.ok(EFFECTS["bus-stops"] && EFFECTS["bus-leaves"]);
});

test("the files only know their neighbours: no DOM, no network, nothing from outside", () => {
  for (const file of ["traffic.js", "traffic-net.js", "traffic-day.js", "traffic-art.js", "traffic-models.js", "traffic-night.js", "ride-art.js", "vehicles.js", "vehicle-solids.js"]) {
    const code = readFileSync(join(APP, file), "utf8");
    for (const [, from] of code.matchAll(/^(?:import|export)[^;]*? from "([^"]+)"/gm)) assert.match(from, /^\.\/[a-z-]+\.js$/, `${file}: ${from}`);
    assert.doesNotMatch(code, /\b(document|window|fetch|localStorage|Math\.random|Date\.now)\b[.(]/, file);
  }
});
