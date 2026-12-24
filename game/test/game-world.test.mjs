// One connected world: the ways between the places, who travels on what, and moving on foot where there's little weight.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { ROUTES, PLACES, ROUTE_KINDS, THING_OF_ROUTE, GATE_SIDE, routesFrom, routeOf, pathBetween, otherEnd } = await load("world-map.js");
const ways = await load("world-ways.js");
const { stepOnFoot, settle, MOVES } = await load("world-walk.js");
const { buildWorld } = await load("world-model.js");
const { neighboursOf } = await load("world-guest.js");
const { BIOME_NAMES, THING_SIZES, RIDES, ridesOf } = await load("city-kit.js");

test("nine places, all of them connected, every way on a side of its own", () => {
  assert.deepEqual(Object.keys(PLACES).sort(), [...BIOME_NAMES].sort());
  for (const place of BIOME_NAMES) {
    const out = routesFrom(place);
    assert.ok(out.length >= 2, `${place} has ${out.length} way(s)`);
    assert.equal(new Set(out.map(({ side }) => side)).size, out.length, `${place}: two ways on one side`);
    assert.ok(GATE_SIDE[place] in [0, 1, 2, 3]);
    for (const other of BIOME_NAMES) {
      const legs = pathBetween(place, other);
      if (place === other) assert.equal(legs.length, 0);
      else {
        assert.ok(legs.length >= 1 && legs.length <= 5, `${place} → ${other}`);
        assert.equal(legs[0].from, place);
        assert.equal(legs.at(-1).to, other);
        legs.forEach((leg, i) => i && assert.equal(leg.from, legs[i - 1].to));
      }
    }
  }
  for (const route of ROUTES) {
    assert.ok(ROUTE_KINDS.includes(route.kind));
    assert.ok(THING_SIZES[THING_OF_ROUTE[route.kind]], `${route.id} begins at something`);
  }
});

test("a hidden way isn't used before it's found, unless there's no other", () => {
  const ids = (legs) => legs.map(({ route }) => route.id);
  assert.ok(!ids(pathBetween("snow", "orbit", new Set())).some((id) => routeOf(id).hidden));
  assert.deepEqual(ids(pathBetween("snow", "orbit", new Set(["mountain-portal", "black-stone"]))), ["mountain-portal", "black-stone"]);
  assert.ok(pathBetween("meadow", "rift", new Set()).length, "the map still gets there");
});

test("what they travel on: nobody goes to the moon on a motorbike", () => {
  for (const kind of ["rail", "rocket", "cave", "mine", "portal"]) for (const riding of [null, "bike", "hauler", "boat", "hovercar"]) assert.equal(ways.travelsOn(kind, riding), null, `${kind} on ${riding}`);
  assert.equal(ways.travelsOn("road", null), "bike");
  assert.equal(ways.travelsOn("road", "buggy"), "buggy");
  assert.equal(ways.travelsOn("road", "boat"), "bike");
  assert.equal(ways.travelsOn("sea", "bike"), null, "a passenger on the ferry");
  assert.equal(ways.travelsOn("sea", "jetski"), "jetski");
  assert.equal(ways.travelsOn("climb", "hovercar"), null);
  const legs = pathBetween("sand", "meadow", new Set());
  assert.equal(ways.endsOn(legs, "buggy"), legs.at(-1).route.kind === "road" ? "bike" : null, "the buggy stays behind");
});

const exit = (route, kind, to, x) => ({ route, kind, to, thing: `exit:${route}`, verb: routeOf(route).verb, ask: { x, y: 0, w: 40, h: 40 }, arrive: { x: x + 20, y: 80, dir: 1 }, boat: kind === "sea" ? { x: x + 20, y: 20, dir: 2 } : null });
const world = { biome: "neon", exits: [exit("highway", "road", "meadow", 0), exit("rocket", "rocket", "orbit", 100)], spots: [{ id: "wood", name: "The wood", x: 0, y: 100, w: 400, h: 300 }, { id: "tomb", name: "The tomb", x: 50, y: 150, w: 60, h: 40 }] };

test("the way one stands at: its words, and where one comes in", () => {
  assert.equal(ways.exitAt(world, { x: 120, y: 20 }).route, "rocket");
  assert.equal(ways.exitAt(world, { x: 60, y: 20 }), null);
  assert.equal(ways.labelOf(world.exits[1]), "fly to the moon base");
  assert.ok(ways.asksByItself(world.exits[0]) && !ways.asksByItself(world.exits[1]));
  assert.equal(ways.labelOf({ ...exit("mountain-portal", "portal", "rift", 0) }), "step through?", "nobody knows where it goes");
  const port = { exits: [exit("bay", "sea", "meadow", 0)] };
  assert.equal(ways.comesIn(port, "bay", "boat").y, 20, "in the boat, on the water");
  assert.equal(ways.comesIn(port, "bay", null).y, 80, "off the ferry, on the jetty");
  assert.equal(ways.comesIn(port, "rocket"), null);
  for (const route of ROUTES) for (const place of Object.keys(route.ends)) assert.match(ways.labelOf({ route: route.id, to: otherEnd(route, place) }, new Set([route.id])), /^[a-z].*(to the|the other side)/);
});

test("the ferry takes them from the jetty, and nowhere else", () => {
  const coast = { exits: [exit("bay", "sea", "harbor", 0), exit("highway", "road", "meadow", 200)] };
  assert.equal(ways.ferryAt(coast, { x: 30, y: 90 })?.route, "bay");
  assert.equal(ways.ferryAt(coast, { x: 20, y: 120 }), null, "too far from the jetty");
  assert.equal(ways.ferryAt(coast, { x: 220, y: 80 }), null, "no ferry on the road");
  assert.equal(ways.ferryAt(coast, null), null);
});

test("an island: off the boat and about, no way there on foot, and nobody is left behind", () => {
  const port = buildWorld({ plan: { title: "x" }, milestones: [] }, null, { biome: "harbor", seed: 5, visit: true });
  const isles = port.spots.filter((spot) => spot.island);
  assert.ok(isles.length);
  for (const isle of isles) {
    let [open, landing] = [0, 0];
    for (let ty = isle.y / 16; ty < (isle.y + isle.h) / 16; ty += 1) for (let tx = isle.x / 16; tx < (isle.x + isle.w) / 16; tx += 1) {
      assert.ok(port.solid[ty * port.tilesW + tx], "townspeople find no way here");
      const [x, y] = [tx * 16 + 8, ty * 16 + 8];
      if (port.mask[Math.floor(y / 4) * port.tilesW * 4 + Math.floor(x / 4)]) continue;
      open += 1;
      if ([[32, 0], [-32, 0], [0, 32], [0, -32]].some(([dx, dy]) => port.sea[Math.floor((y + dy) / 16) * port.tilesW + Math.floor((x + dx) / 16)])) landing += 1;
    }
    assert.ok(open > 60 && landing > 10, `${isle.name}: ${open} tiles to walk on, ${landing} to land at`);
    const jetty = ways.offTheIsland(port, { x: isle.x + isle.w / 2, y: isle.y + isle.h / 2 });
    assert.ok(port.exits.some((exit) => exit.kind === "sea" && exit.arrive === jetty));
  }
  assert.equal(ways.offTheIsland(port, port.spawn), port.spawn);
});

test("the smallest place with a name wins, and hidden doors are found close by", () => {
  assert.equal(ways.spotAt(world, { x: 70, y: 160 }).id, "tomb");
  assert.equal(ways.spotAt(world, { x: 300, y: 300 }).id, "wood");
  assert.equal(ways.spotAt(world, { x: 900, y: 0 }), null);
  const snow = { biome: "snow", exits: [exit("mountain-portal", "portal", "rift", 0), exit("ice-cave", "cave", "cave", 100)] };
  assert.deepEqual(ways.foundNear(snow, { x: 20, y: 120 }, new Set()).map((e) => e.route), ["mountain-portal"]);
  assert.equal(ways.foundNear(snow, { x: 20, y: 120 }, new Set(["mountain-portal"])).length, 0);
  assert.equal(ways.foundNear(snow, { x: 20, y: 400 }, new Set()).length, 0);
});

const walk = (place, seconds, input, { p = { x: 0, y: 0 }, blocked = () => false } = {}) => {
  let feet = 0;
  let high = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const step = stepOnFoot(p, input, 1 / 60, { place, blocked });
    if (step.foot !== null) feet += 1;
    high = Math.max(high, p.walk.z);
  }
  return { p, feet, high };
};

test("on foot: steps on the ground, hops on the moon, floating on the other side", () => {
  const right = { dx: 1, dy: 0, boost: false };
  const ground = walk("meadow", 2, right);
  assert.ok(Math.abs(ground.p.x - MOVES.ground.walk * 2) < 3 && ground.high === 0 && ground.feet >= 5);
  const moon = walk("orbit", 2, right);
  assert.ok(moon.high > 5 && moon.high < 12, `hops ${moon.high} px high`);
  assert.ok(moon.feet >= 1 && moon.feet <= 4, `${moon.feet} landings in two seconds`);
  assert.ok(walk("orbit", 2, { ...right, boost: true }).high > moon.high + 4, "running leaps higher");
  const rift = walk("rift", 2, right);
  assert.ok(rift.high > 4 && rift.feet === 0, "nobody hears a step");
  for (const place of ["orbit", "rift"]) {
    const { p } = walk(place, 1.5, right);
    const from = p.x;
    walk(place, 0.4, { dx: 0, dy: 0 }, { p });
    assert.ok(p.x - from > 6, `${place}: nobody stops at once`);
    walk(place, 4, { dx: 0, dy: 0 }, { p });
    const rest = p.x;
    walk(place, 1, { dx: 0, dy: 0 }, { p });
    assert.equal(p.x, rest, `${place}: but they do stop`);
    settle(p);
    assert.deepEqual([p.walk.vx, p.walk.z, p.moving], [0, 0, false]);
  }
});

test("a wall holds in every way of moving", () => {
  for (const place of ["meadow", "orbit", "rift"]) for (const boost of [false, true]) {
    const { p } = walk(place, 3, { dx: 1, dy: 1, boost }, { blocked: (x) => x > 50 });
    assert.ok(p.x <= 50 && p.x > 44, `${place}: stopped at ${p.x}`);
    assert.ok(p.y > 100, `${place}: slides along it`);
  }
});

test("every place has its own rides, and other projects live in the places they were built in", () => {
  for (const place of BIOME_NAMES) assert.ok(ridesOf(place).length >= 2, place);
  for (const [kind, ride] of Object.entries(RIDES)) assert.ok(["land", "water", "air"].includes(ride.on) && ride.radius >= 5, kind);
  const there = neighboursOf([{ id: "a", biome: "snow", updatedAt: "2026-01-02" }, { id: "b", biome: "snow", updatedAt: "2026-03-02" }, { id: "c", biome: "sand", updatedAt: "2026-01-01", here: true }]);
  assert.equal(there.get("snow").id, "b");
  assert.equal(there.has("sand"), false, "this project isn't its own neighbour");
});
