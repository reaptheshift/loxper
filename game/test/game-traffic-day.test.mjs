// Who drives when: full streets in the morning, a few at night, kinds that only the night knows, and lamps from dusk to
// dawn. They come and go by the roads out or where nobody is looking, and without a clock everything is as it always was.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { BIOME_NAMES } = await load("city-kit.js");
const { buildWorld } = await load("world-model.js");
const { createTraffic, trafficVehicle } = await load("traffic.js");
const { NIGHT_KINDS, SHAPE, TRAFFIC_KINDS, trafficDrawables, trafficSkin } = await load("traffic-art.js");
const { busyAt, curveAt, drivingAt, flownAt, restsAt } = await load("traffic-day.js");
const { GROUND, viewOf } = await load("vehicle-solids.js");
const { EFFECTS, hornOf, passing } = await load("sound-recipes.js");
const { gridSurface } = await load("world-art.js");
const { SUNS, momentOf } = await load("world-day.js");

const worlds = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed: 5, visit: true })]));
const at = (biome, hour) => ({ ...worlds[biome], time: momentOf(hour * 60, biome) });
const DT = 1 / 30;
const onRoad = (traffic) => traffic.all.filter((v) => v.layer === "road");
const count = (list, kind) => list.filter((v) => v.kind === kind && !v.off).length;
const USUAL = { usual: { car: 9, bus: 3, truck: 2, bike: 4 }, most: 30 };

test("the hours of a place: the busiest is by day, the quietest at night, and every hour adds up", () => {
  assert.equal(curveAt([[22, 0], [23, 1], [5, 1], [6, 0]], 2), 1, "over midnight");
  assert.equal(curveAt([[22, 0], [23, 1], [5, 1], [6, 0]], 22.5), 0.5);
  assert.equal(curveAt([[22, 0], [23, 1], [5, 1], [6, 0]], 14), 0);
  for (const biome of BIOME_NAMES) {
    const hours = Array.from({ length: 96 }, (_, k) => k / 4);
    const busy = hours.map((hour) => busyAt(biome, hour));
    const [most, least] = [Math.max(...busy), Math.min(...busy)];
    const peak = hours[busy.indexOf(most)];
    const calm = hours[busy.indexOf(least)];
    assert.ok(peak >= 5 && peak <= 20, `${biome}: busiest at ${peak}`);
    assert.ok(calm >= 23 || calm <= 5.5, `${biome}: quietest at ${calm}`);
    assert.ok(least < most * 0.65, `${biome}: a night is a night`);
    for (const hour of hours) {
      const { kinds, most: all } = drivingAt(biome, hour, USUAL);
      const sum = Object.values(kinds).reduce((n, k) => n + k, 0);
      assert.ok(Math.abs(sum - all) <= 1.01, `${biome}, ${hour}: ${sum.toFixed(1)} of ${all}`);
      assert.ok(Object.values(kinds).every((n) => n > 0), `${biome}, ${hour}`);
    }
  }
  assert.ok(busyAt("neon", 1) > busyAt("meadow", 1) * 3, "the neon city doesn't sleep");
  assert.ok(busyAt("sand", 14.5) < 0.4 && busyAt("sand", 19) > 1.1, "nobody drives in the heat, everybody at sunset");
  const buses = (hour) => drivingAt("rust", hour, USUAL).kinds.bus ?? 0;
  for (const shift of [6, 14, 22]) assert.ok(buses(shift) > buses(10) * 1.5, `the foundry's buses at ${shift}`);
  assert.ok(!drivingAt("meadow", 1, USUAL).kinds.bus, "no bus by night but the night bus");
});

test("the night has its own: each at its hours and never at noon", () => {
  for (const biome of BIOME_NAMES) for (const kind of NIGHT_KINDS[biome]) {
    const hours = Array.from({ length: 48 }, (_, k) => k / 2).filter((hour) => (drivingAt(biome, hour, USUAL).kinds[kind] ?? 0) >= 1);
    assert.ok(hours.length >= 5 && hours.length <= 26, `${biome}, ${kind}: ${hours}`);
    assert.ok(hours.every((hour) => hour < 10 || hour > 17), `${biome}, ${kind}: ${hours}`);
    assert.ok(!TRAFFIC_KINDS[biome].includes(kind), "it isn't one of the day's");
    for (const hour of [hours[0], hours.at(-1)]) assert.ok(count(onRoad(createTraffic(at(biome, hour))), kind) >= 1, `${biome} at ${hour}: a ${kind} is on the road`);
    assert.equal(count(onRoad(createTraffic(at(biome, 12.5))), kind), 0, `${biome}: no ${kind} at noon`);
  }
});

test("as many are on the road as the hour asks for", () => {
  const range = { meadow: [2, 9], sand: [3, 12], snow: [2, 8], neon: [45, 85], rust: [8, 24], harbor: [4, 14], orbit: [4, 12], cave: [4, 12], rift: [7, 18] };
  for (const biome of BIOME_NAMES) {
    const [night, morning] = [4, 8].map((hour) => onRoad(createTraffic(at(biome, hour))).length);
    const [least, most] = range[biome];
    if (biome !== "harbor") assert.ok(night >= least && night <= most, `${biome} at 4: ${night}`);
    assert.ok(onRoad(createTraffic(at(biome, 2))).length < morning * 0.95, `${biome}: ${morning} at 8`);
    const noon = onRoad(createTraffic(at(biome, 11))).length;
    const always = onRoad(createTraffic(worlds[biome])).length;
    assert.ok(Math.abs(noon - always) <= always * 0.2 + 1, `${biome}: ${noon} at 11, ${always} without a clock`);
  }
});

// Bodies as boxes on the ground.
const boxes = (v) => {
  const { long, wide, tail } = SHAPE[v.kind];
  const box = (p, l) => ({ x: p.x, y: p.y / GROUND, a: viewOf(p.angle), l: l / 2, w: wide });
  return [box(v, long), ...(v.tail ?? []).map((part, k) => box(part, tail[k].long))];
};
const meet = (p, q) => [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2].every((a) => {
  const reach = (b) => Math.abs(Math.cos(b.a - a)) * b.l + Math.abs(Math.sin(b.a - a)) * b.w;
  return Math.abs((q.x - p.x) * Math.cos(a) + (q.y - p.y) * Math.sin(a)) - reach(p) - reach(q) < -2;
});

test("from night to morning and from evening to night: nobody appears or vanishes in sight, and nobody meets", () => {
  for (const biome of BIOME_NAMES) for (const [from, to] of [[3.6, 7.4], [20.4, 24.2]]) {
    if (biome === "neon" && from > 12) continue;
    const world = at(biome, from);
    const traffic = createTraffic(world);
    const { drive } = world;
    const node = [...drive.nodes].sort((a, b) => Math.hypot(a.x - world.w / 2, a.y - world.h / 2) - Math.hypot(b.x - world.w / 2, b.y - world.h / 2))[0];
    const owner = { x: node.x + 60, y: node.y + 70, r: 6, owner: true };
    const start = onRoad(traffic).length;
    let known = new Map(traffic.all.map((v) => [v.id, v]));
    let n = 0;
    for (let clock = from * 60; clock < to * 60; clock += DT) {
      world.time = momentOf(clock, biome);
      traffic.step(DT, [owner]);
      if ((n += 1) % 6) continue;
      const now = new Map(traffic.all.map((v) => [v.id, v]));
      const edge = (v) => v.x < 170 || v.y < 170 || v.x > world.w - 170 || v.y > world.h - 170;
      for (const [one, others] of [[now, known], [known, now]]) for (const [id, v] of one) if (!others.has(id)) assert.ok(edge(v) || Math.hypot(v.x - owner.x, v.y - owner.y) > 500, `${biome}, ${world.time.text}: a ${v.kind} ${one === now ? "out of nowhere" : "into nothing"} at ${Math.round(v.x)}, ${Math.round(v.y)}`);
      known = now;
      if (n % 24) continue;
      const road = onRoad(traffic);
      for (let i = 0; i < road.length; i += 1) for (let j = i + 1; j < road.length; j += 1) {
        const [a, b] = [road[i], road[j]];
        if (Math.abs(a.x - b.x) > 230 || Math.abs(a.y - b.y) > 230) continue;
        assert.ok(!boxes(a).some((p) => boxes(b).some((q) => meet(p, q))), `${biome}, ${world.time.text}: a ${a.kind} in a ${b.kind} at ${Math.round(a.x)}, ${Math.round(a.y)}`);
      }
      for (const v of road) assert.ok(v.idle < 30, `${biome}, ${world.time.text}: a ${v.kind} waits for ${v.idle.toFixed(0)} s`);
    }
    const end = onRoad(traffic).filter((v) => !v.off).length;
    if (from < 12) assert.ok(end > start, `${biome}: ${start} at night, ${end} in the morning`);
    else if (biome !== "rust") assert.ok(end < start, `${biome}: ${start} in the evening, ${end} at night`);
  }
});

test("after a night's sleep it's morning at once, but whoever is in sight drives home by the road", () => {
  for (const biome of ["meadow", "harbor", "cave"]) {
    const world = at(biome, 23);
    const traffic = createTraffic(world);
    const one = onRoad(traffic).find((v) => NIGHT_KINDS[biome].includes(v.kind));
    const owner = { x: one.x + 40, y: one.y + 90, r: 6, owner: true };
    traffic.step(DT, [owner]);
    world.time = momentOf(24 * 60 + 11 * 60, biome);
    for (let t = 0; t < 1.5; t += DT) traffic.step(DT, [owner]);
    assert.ok(onRoad(traffic).length > 14, `${biome}: ${onRoad(traffic).length} in the morning`);
    assert.ok(onRoad(traffic).includes(one), `${biome}: the ${one.kind} is still there`);
    assert.ok(onRoad(traffic).every((v) => v === one || !NIGHT_KINDS[biome].includes(v.kind) || v.off || Math.hypot(v.x - owner.x, v.y - owner.y) < 700), biome);
    for (let t = 0; t < 8; t += DT) traffic.step(DT, [owner]);
    assert.ok(one.off, `${biome}: the ${one.kind} is on its way out`);
  }
  // with reduced motion nobody moves, but the hour counts too
  const world = at("meadow", 2);
  const traffic = createTraffic(world, { still: true });
  const few = onRoad(traffic).length;
  world.time = momentOf(11 * 60, "meadow");
  for (let t = 0; t < 1.5; t += DT) assert.deepEqual(traffic.step(DT, [{ x: 100, y: 100, r: 6, owner: true }]), []);
  assert.ok(onRoad(traffic).length > few * 2);
  assert.ok(onRoad(traffic).every((v) => v.speed === 0));
});

test("boats lie still at night with a lamp lit, the fishers leave at four; what flies comes and goes beyond the edge", () => {
  const sails = (biome, hour) => createTraffic(at(biome, hour)).all.filter((v) => v.layer === "sea" && !v.anchored && v.speed > 0).length;
  for (const biome of ["meadow", "harbor", "sand"]) assert.ok(sails(biome, 1) < sails(biome, 11) * 0.6, `${biome}: ${sails(biome, 1)} at 1, ${sails(biome, 11)} at 11`);
  assert.ok(restsAt("harbor", "fishing", false, 3) && !restsAt("harbor", "fishing", false, 4.6) && !restsAt("harbor", "fishing", true, 1));
  for (const biome of ["neon", "orbit", "rift"]) {
    const quiet = [4.5, 12].sort((a, b) => flownAt(biome, a) - flownAt(biome, b))[0];
    const world = at(biome, quiet);
    const traffic = createTraffic(world);
    const flying = () => traffic.all.filter((v) => v.layer === "air");
    const few = flying().length;
    let known = new Set(flying());
    world.time = momentOf(20 * 60, biome); // an hour with many
    for (let t = 0; t < 60; t += DT * 2) {
      traffic.step(DT * 2);
      for (const v of flying()) if (!known.has(v)) assert.ok(v.x < 0 || v.y < 0 || v.x > world.w || v.y > world.h, `${biome}: a flyer out of nowhere`);
      known = new Set(flying());
    }
    assert.ok(flying().length > few || biome === "orbit", `${biome}: ${few}, then ${flying().length}`);
  }
});

const from16 = (biome, kind, each) => {
  for (let k = 0; k < 16; k += 1) {
    const v = trafficVehicle(biome, kind, k, { x: 100, y: 100, angle: (k / 16) * Math.PI * 2 });
    Object.assign(v, { id: k, speed: 40, layer: ["fishing", "sailing", "ferry"].includes(kind) ? "sea" : kind === "flyer" ? "air" : "road", z: kind === "flyer" ? 60 : undefined });
    v.tail?.forEach((part, i) => Object.assign(part, { x: 100 - Math.cos(v.angle) * (i + 1) * 40, y: 100 - Math.sin(v.angle) * (i + 1) * 22, angle: v.angle, heading: v.heading, view: v.view }));
    each(v, k);
  }
};

test("the night's own kinds: seen from every side, inside their pictures, with a name, and heard", () => {
  for (const biome of BIOME_NAMES) for (const kind of NIGHT_KINDS[biome]) {
    const pictures = new Set();
    from16(biome, kind, (v, k) => {
      for (const d of trafficDrawables(v, { biome, t: 0.4 })) {
        assert.ok([d.x, d.y, d.w, d.h, d.sortY].every(Number.isFinite), `${biome} ${kind}`);
        if (!d.key) continue;
        const s = gridSurface(d.w, d.h);
        d.paint(s);
        pictures.add(d.key);
        if (!d.key.includes("shadow")) for (let y = 0; y < d.h; y += 1) for (const x of [0, d.w - 1]) assert.ok(s.data[y * d.w + x] >>> 24 < 200, `${biome} ${kind} from side ${k}: cut off at the edge`);
        if (d.key.startsWith("body")) for (let x = 0; x < d.w; x += 1) for (const y of [0, d.h - 1]) assert.ok(s.data[y * d.w + x] >>> 24 < 200, `${biome} ${kind} from side ${k}: cut off above or below`);
      }
    });
    assert.ok(pictures.size >= 8, `${biome} ${kind}`);
    assert.ok(trafficSkin(biome, kind).name.length > 3 && !TRAFFIC_KINDS[biome].some((other) => trafficSkin(biome, other).name === trafficSkin(biome, kind).name), `${biome} ${kind}: a name of its own`);
    assert.ok(EFFECTS[hornOf(biome, kind)] && EFFECTS[passing(biome, kind)], `${biome} ${kind} is heard`);
  }
});

test("everybody drives with lights from dusk to dawn, two pools of light at most, and with none by day or without a clock", () => {
  for (const biome of BIOME_NAMES) {
    const [sunUp, sunDown] = [SUNS[biome].light[1], SUNS[biome].dark[0]];
    const [day, night] = [momentOf(((sunUp + sunDown) / 2) * 60, biome), momentOf(23.5 * 60, biome)];
    assert.ok(day.dark < 0.05 && night.dark > 0.5, biome);
    for (const kind of [...TRAFFIC_KINDS[biome], ...NIGHT_KINDS[biome]]) {
      const lit = new Map();
      let hidden = 0; // a lantern on the far side doesn't show, only its light
      from16(biome, kind, (v) => {
        for (const time of [null, day]) for (const d of trafficDrawables(v, { biome, t: 0.4, time })) assert.ok(!d.glow && !d.light, `${biome} ${kind}: lights by day`);
        const list = trafficDrawables(v, { biome, t: 0.4, time: night });
        const pools = list.flatMap((d) => d.light ?? []);
        assert.ok(pools.length <= 2 && (pools.length || kind === "flyer"), `${biome} ${kind}: ${pools.length} pools`);
        for (const p of pools) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.r >= 12 && p.r <= 110 && p.power > 0 && p.power <= 1, `${biome} ${kind}: ${JSON.stringify(p)}`);
          assert.match(p.color, /^#[0-9a-f]{6}$/);
        }
        let shines = 0;
        for (const d of list) if (d.glow) {
          assert.ok(typeof d.glow.key === "string" && d.key !== null);
          const s = gridSurface(d.w, d.h);
          d.glow.paint(s);
          const look = Buffer.from(s.data.buffer).toString("base64");
          assert.equal(lit.get(d.glow.key) ?? look, look, `${biome} ${kind}: ${d.glow.key}`);
          lit.set(d.glow.key, look);
          shines += s.data.reduce((sum, c) => sum + (c >>> 24 ? 1 : 0), 0);
        }
        if (shines <= 5) hidden += 1;
      });
      assert.ok(hidden <= 8, `${biome} ${kind}: nothing shines from ${hidden} sides`);
    }
  }
});

test("whoever brakes shows it: the lights at the back get brighter", () => {
  const world = at("meadow", 23);
  const traffic = createTraffic(world);
  const v = onRoad(traffic).find((one) => one.kind === "car");
  const seen = new Set();
  for (let t = 0; t < 60; t += DT) {
    traffic.step(DT);
    seen.add(v.brakes);
  }
  assert.deepEqual([...seen].sort(), [false, true]);
  const glow = (brakes) => {
    const car = Object.assign(trafficVehicle("meadow", "car", 1, { x: 100, y: 100, angle: -Math.PI / 2 }), { id: 1, brakes });
    const d = trafficDrawables(car, { biome: "meadow", time: world.time }).find((one) => one.light);
    const s = gridSurface(d.w, d.h);
    d.glow.paint(s);
    return [Buffer.from(s.data.buffer).toString("base64"), d.light.length];
  };
  assert.notEqual(glow(true)[0], glow(false)[0]);
  assert.ok(glow(true)[1] > glow(false)[1], "and throw some red on the road");
});
