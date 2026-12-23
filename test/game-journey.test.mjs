// The ways between the places, travelled: every one of them, both ways round, on foot and on whatever goes there.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { gridSurface } = await import(join(PV, "world-art.js"));
const { ROUTES, pathBetween, routeOf } = await import(join(PV, "world-map.js"));
const { createJourney } = await import(join(PV, "journey.js"));
const { SCENERY, wipeOf } = await import(join(PV, "journey-art.js"));
const { RIDES } = await import(join(PV, "city-kit.js"));
const { goesOn } = await import(join(PV, "world-ways.js"));
const { normalizeCharacter } = await import(join(PV, "player-art.js"));

const rider = () => normalizeCharacter(null);
const bothWays = ROUTES.flatMap((route) => {
  const [a, b] = Object.keys(route.ends);
  return [{ route, from: a, to: b }, { route, from: b, to: a }];
});
const nameOf = ({ route, from }) => `${route.id} from ${from}`;
const trip = (leg, options = {}) => createJourney({ legs: [leg], w: 480, h: 270, rider, seed: 3, ...options });
// To its end; each(journey, t) after every step. → { t, events }
function run(journey, { dt = 1 / 30, keys = () => ({}), each = () => {}, most = 60 } = {}) {
  const events = [];
  let t = 0;
  for (; !journey.over() && t < most; t += dt) {
    events.push(...journey.step(dt, keys(t)));
    each(journey, t);
  }
  return { t, events };
}

test("every way can be travelled both ways round: whole, short and as a still picture", () => {
  assert.deepEqual(Object.keys(SCENERY).sort(), ROUTES.map((route) => route.id).sort());
  for (const leg of bothWays) {
    for (const [options, least, most] of [[{ full: true }, 12, 21.5], [{}, 2.3, 2.6], [{ still: true, full: true }, 1, 1.3]]) {
      const journey = trip(leg, options);
      let open = 0;
      const { t } = run(journey, { each(j, time) {
        assert.ok(j.opening() >= open, "it only opens");
        open = j.opening();
        if (Math.round(time * 30) % 9) return;
        const list = [...j.layers(), ...j.drawables(time)];
        assert.ok(list.length > 4, nameOf(leg));
        for (const d of list) assert.ok([d.x, d.y, d.w, d.h, d.sortY ?? 0, d.layer ?? 0].every(Number.isFinite) && (d.alpha ?? 1) >= 0 && (d.alpha ?? 1) <= 1, `${nameOf(leg)}: ${d.key} ${d.x} ${d.y}`);
      } });
      assert.ok(t >= least && t <= most, `${nameOf(leg)} ${JSON.stringify(options)}: ${t.toFixed(1)} s`);
      assert.equal(journey.place, leg.to);
      assert.equal(journey.kind, leg.route.kind);
      assert.equal(journey.steers, Boolean(options.full && !options.still));
      if (options.still) assert.equal(open, 0, "nothing moves");
    }
  }
});

test("the picture has no holes, at any size", () => {
  for (const leg of bothWays) {
    const forth = Object.keys(leg.route.ends)[0] === leg.from;
    for (const [w, h, moment] of forth ? [[320, 180, 0.3], [480, 270, 1.9]] : [[350, 500, 1.2]]) {
      const journey = trip(leg, { w, h });
      run(journey, { dt: 0.1, most: moment });
      const seen = new Uint8Array(w * h);
      for (const layer of journey.layers()) {
        if ((layer.alpha ?? 1) < 1) continue;
        const g = gridSurface(layer.w, layer.h);
        layer.paint(g);
        const [x0, y0] = [Math.round(layer.x), Math.round(layer.y)];
        for (let y = Math.max(0, -y0); y < g.h && y + y0 < h; y += 1) for (let x = Math.max(0, -x0); x < g.w && x + x0 < w; x += 1) if (g.data[y * g.w + x] >>> 24 === 255) seen[(y + y0) * w + x + x0] = 1;
      }
      assert.equal(seen.indexOf(0), -1, `${nameOf(leg)} at ${w}×${h}: a hole at ${seen.indexOf(0) % w}, ${Math.floor(seen.indexOf(0) / w)}`);
    }
  }
});

test("a key always means the same picture, so the page may keep it", () => {
  const sizes = new Map();
  for (const leg of bothWays) for (const full of [true, false]) {
    const mine = new Map(); // the scenery belongs to one journey, what moves to all of them
    run(trip(leg, { full }), { dt: 0.1, each(j, t) {
      for (const [kept, list] of [[mine, j.layers()], [sizes, j.drawables(t)]]) for (const { key, w, h } of list) {
        if (key === null) continue;
        assert.equal(typeof key, "string");
        assert.equal(kept.get(key) ?? `${w}×${h}`, `${w}×${h}`, key);
        kept.set(key, `${w}×${h}`);
      }
    } });
  }
});

test("the same seed and the same keys give the same trip; another seed other people", () => {
  const keys = (t) => ({ dx: Math.sign(Math.sin(t * 2)), dy: Math.sign(Math.cos(t * 3)), boost: t % 5 > 4 });
  const seen = (leg, seed) => {
    const out = [];
    const { events } = run(trip(leg, { full: true, seed, vehicle: leg.route.kind === "sea" ? "boat" : null }), { keys, each: (j, t) => out.push(j.drawables(t).map((d) => `${d.key}@${d.x},${d.y}`).join()) });
    return JSON.stringify([out, events]);
  };
  for (const leg of bothWays.filter((_, i) => i % 2 === 0)) {
    assert.equal(seen(leg, 1), seen(leg, 1), nameOf(leg));
    if (leg.route.kind !== "cave") assert.notEqual(seen(leg, 1), seen(leg, 2), nameOf(leg));
  }
});

test("steering moves them, there's something to pick up, and a bump only takes a moment", () => {
  for (const leg of bothWays) {
    const vehicle = leg.route.kind === "sea" ? "boat" : null;
    let [found, bumps] = [0, 0];
    for (const [i, keys] of [(t) => ({ dx: 0, dy: Math.floor(t) % 2 ? 1 : -1 }), (t) => ({ dx: Math.floor(t / 2) % 2 ? 1 : -1, dy: 0 }), () => ({ dx: 1, dy: 1 }), () => ({})].entries()) {
      const journey = trip(leg, { full: true, vehicle, seed: i + 1 });
      const { t, events } = run(journey, { keys });
      assert.ok(t < 24, `${nameOf(leg)}: ${t.toFixed(1)} s, nobody gets stuck`);
      found += journey.found();
      bumps += events.filter((e) => e.type === "bump").length;
      assert.equal(events.filter((e) => e.type === "collect").length, journey.found());
      for (const e of events) assert.ok(typeof e.type === "string" && (e.type === "leg" || (Number.isFinite(e.x) && Number.isFinite(e.y))), JSON.stringify(e));
    }
    assert.ok(found > 6, `${nameOf(leg)}: ${found} found`);
    assert.ok(bumps > 0, `${nameOf(leg)}: something's in the way`);
  }
});

test("Shift is faster, and a glimpse can't be steered", () => {
  for (const id of ["highway", "bay", "rocket", "mountain-portal"]) {
    const leg = bothWays.find((one) => one.route.id === id);
    const slow = run(trip(leg, { full: true, vehicle: "boat" })).t;
    const fast = run(trip(leg, { full: true, vehicle: "boat" }), { keys: () => ({ boost: true }) }).t;
    assert.ok(fast < slow * 0.8, `${id}: ${fast.toFixed(1)} and ${slow.toFixed(1)}`);
    const [a, b] = [trip(leg), trip(leg)];
    run(a, { most: 1.5 });
    run(b, { most: 1.5, keys: () => ({ dx: 1, dy: 1, boost: true }) });
    assert.deepEqual(a.drawables(1).map((d) => [d.key, d.x, d.y]), b.drawables(1).map((d) => [d.key, d.x, d.y]));
    assert.equal(b.found(), 0);
  }
});

test("it can be skipped after the first second, and the blinds cover the whole width", () => {
  const journey = trip(bothWays[0], { full: true, w: 470 });
  const covered = (open) => journey.slats(open).reduce((sum, { w }) => sum + w, 0);
  assert.ok(covered(0) >= 470);
  assert.equal(covered(1), 0);
  assert.ok(covered(0.5) < covered(0.1));
  run(journey, { most: 0.5 });
  assert.equal(journey.skip(), false, "the key that got them in is still down");
  run(journey, { most: 1 });
  assert.equal(journey.skip(), true);
  journey.step(0.02);
  assert.ok(journey.opening() > 0 && !journey.over());
  assert.ok(run(journey).t < 0.5);
  const still = trip(bothWays[0], { still: true });
  still.skip();
  assert.ok(still.over());
});

test("several ways in a row: each its own picture, and what they ride goes as far as it can", () => {
  const legs = pathBetween("meadow", "orbit", new Set());
  assert.ok(legs.length > 1);
  const long = [{ route: "bay", from: "meadow", to: "harbor" }, { route: "warm-sea", from: "harbor", to: "sand" }, { route: "desert-road", from: "sand", to: "rust" }, { route: "night-train", from: "rust", to: "neon" }];
  const journey = createJourney({ legs: long, w: 480, h: 270, rider, vehicle: "jetski", seed: 4 });
  const engines = [];
  const { t, events } = run(journey, { each: (j) => j.sound() && engines.at(-1) !== j.sound().engine && engines.push(j.sound().engine) });
  assert.ok(Math.abs(t - long.length * 2.4) < 0.4, `${t} s`);
  assert.deepEqual(engines, ["jetski", "bike", "train"], "the water scooter stays at the beach");
  assert.deepEqual(events.filter((e) => e.type === "leg").map((e) => e.to), ["sand", "rust", "neon"]);
  assert.equal(journey.place, "neon");
  const skipped = createJourney({ legs, w: 480, h: 270, rider, seed: 4 });
  skipped.step(0.1);
  skipped.skip();
  assert.equal(skipped.leg, legs.length - 1);
  assert.equal(skipped.place, "orbit");
  assert.ok(run(skipped).t < 0.5);
});

test("everything one can ride is seen on the ways it can take", () => {
  for (const kind of ["bike", "hauler", ...Object.keys(RIDES)]) {
    const water = goesOn(kind) === "water";
    for (const id of water ? ["bay"] : ["highway", "mountain-path"]) {
      const leg = bothWays.find((one) => one.route.id === id);
      const journey = trip(leg, { vehicle: kind, load: [] });
      run(journey, { most: 1.2 });
      assert.ok(journey.drawables(1).length > 3, `${kind} on ${id}`);
      const { engine, speed, air } = journey.sound();
      assert.ok([kind, "climb"].includes(engine), `${kind} on ${id}: ${engine}`);
      assert.ok(speed >= 0 && speed <= 1 && air >= 0 && air <= 1);
    }
  }
});

test("a whole crossing says which keys there are, a glimpse and a still picture don't", () => {
  const written = (options) => {
    const journey = trip({ route: routeOf("old-mine"), from: "cave", to: "rust" }, options);
    run(journey, { most: 2.5 });
    return journey.drawables(2.5).filter((d) => d.key?.startsWith("trip:keys:")).length;
  };
  assert.equal(written({ full: true }), 2);
  assert.equal(written({}), 0);
  assert.equal(written({ still: true, full: true }), 0);
  const { title, age, life } = trip(bothWays[0], { full: true }).words();
  assert.equal(title, "The highway");
  assert.ok(age === 0 && life <= 3.2);
  assert.ok(wipeOf("highway", 180));
});
