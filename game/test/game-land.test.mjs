// The game's land: whatever the seed, every way to the other places is there, on its side, and can be reached; the places
// with a name can be walked to and don't lie on each other; the roads can be driven, the boats get out to sea, and the
// animals' homes are what they're called.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { TILE, SURFACE, BIOME_NAMES, RIDES, ridesOf } = await load("city-kit.js");
const { routesFrom } = await load("world-map.js");
const { buildWorld } = await load("world-model.js");
const { landFrame } = await load("land-plan.js");
const { buildState } = await load("plan-state.mjs");

// More seeds for a long look: LAND_SEEDS=30 LAND_PLACES=snow,rift node --test test/game-land.test.mjs
const SEEDS = Number(process.env.LAND_SEEDS ?? 2);
const PLACES = process.env.LAND_PLACES?.split(",") ?? BIOME_NAMES;
const example = await buildState(join(APP, "plan", "example"), { example: true });

const { GROUND, WATER, CLIFF, HIGH, SNOWCAP, FIELD } = SURFACE;

// ---------------------------------------------------------------- the worlds everything here looks at

// Each place on a visit with a few seeds, with a plan of one's own and with nothing planned yet.
const worlds = [];
for (const place of PLACES) {
  for (let k = 0; k < SEEDS; k += 1) worlds.push(look(`${place}, seed ${31 + k * 577}`, place, buildWorld(example, null, { biome: place, visit: true, seed: 31 + k * 577 })));
  worlds.push(look(`${place}, at home`, place, buildWorld(example, null, { biome: place, seed: 5 })));
  worlds.push(look(`${place}, nothing planned`, place, buildWorld({}, null, { biome: place, seed: 5 })));
}

function look(name, place, world) {
  const { tilesW: w, tilesH: h, sea } = world;
  const at = (x, y) => Math.floor(y / TILE) * w + Math.floor(x / TILE);
  const flood = (start, open) => {
    const seen = new Uint8Array(w * h);
    if (!open(start)) return seen;
    const queue = [start];
    seen[start] = 1;
    for (let k = 0; k < queue.length; k += 1) {
      const x = queue[k] % w;
      for (const j of [x ? queue[k] - 1 : -1, x < w - 1 ? queue[k] + 1 : -1, queue[k] - w, queue[k] + w]) {
        if (j < 0 || j >= w * h || seen[j] || !open(j)) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
    return seen;
  };
  const inside = (x, y) => x >= 0 && y >= 0 && x < world.w && y < world.h;
  // the tiles of a box in px that lie in the world
  const tiles = (b) => {
    const list = [];
    for (let y = Math.floor(b.y / TILE); y * TILE < b.y + b.h; y += 1) for (let x = Math.floor(b.x / TILE); x * TILE < b.x + b.w; x += 1) if (x >= 0 && y >= 0 && x < w && y < h) list.push(y * w + x);
    return list;
  };
  return { name, place, world, at, inside, tiles, flood, ...onFoot(world), sails: (i) => Boolean(sea[i]) };
}

// Where somebody gets to from the start, with the feet the page gives them (8 × 3 px), in steps of a cell.
// → walked: the tiles they stand on; near(x, y, r): whether they come that close to a point.
function onFoot({ tilesW, tilesH, mask, spawn }) {
  const [w, h] = [tilesW * 4, tilesH * 4];
  const seen = new Uint8Array(w * h);
  const free = (i) => i > w && !(mask[i - 1] || mask[i] || mask[i + 1] || mask[i - w - 1] || mask[i - w] || mask[i - w + 1]);
  const queue = [Math.floor(spawn.y / 4) * w + Math.floor(spawn.x / 4)];
  seen[queue[0]] = 1;
  const walked = new Uint8Array(tilesW * tilesH);
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k];
    walked[(Math.floor(i / w) >> 2) * tilesW + ((i % w) >> 2)] = 1;
    for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < seen.length && !seen[j] && free(j)) {
      seen[j] = 1;
      queue.push(j);
    }
  }
  const near = (x, y, r) => {
    for (let b = -r; b <= r; b += 4) for (let a = -r; a <= r; a += 4) {
      if (Math.hypot(a, b) <= r && seen[Math.floor((y + b) / 4) * w + Math.floor((x + a) / 4)]) return true;
    }
    return false;
  };
  return { walked, near };
}

// A round body of radius r with its middle at (x, y) touches no wall.
function fits({ world }, x, y, r) {
  const CELL = 4;
  const wide = world.tilesW * (TILE / CELL);
  for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy += 1) for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx += 1) {
    if (!world.mask[cy * wide + cx]) continue;
    const dx = Math.max(cx * CELL - x, 0, x - cx * CELL - CELL);
    const dy = Math.max(cy * CELL - y, 0, y - cy * CELL - CELL);
    if (dx * dx + dy * dy < r * r) return false;
  }
  return true;
}

const within = (box, p) => p.x >= box.x && p.y >= box.y && p.x < box.x + box.w && p.y < box.y + box.h;
const shared = (a, b) => Math.min(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// ---------------------------------------------------------------- the ways out

test("every way to another place is there, on its own side", () => {
  for (const { name, place, world } of worlds) {
    const ways = routesFrom(place);
    assert.deepEqual(world.exits.map((e) => e.route).sort(), ways.map((r) => r.route.id).sort(), name);
    for (const { route, to, side } of ways) {
      const exit = world.exits.find((e) => e.route === route.id);
      const label = `${name}: ${route.id}`;
      assert.equal(exit.to, to, label);
      assert.equal(exit.side, side, label);
      // its thing stands in the outer third, and what lies at the world's edge does so on the right one
      const share = side % 2 ? (exit.at.y + 40) / world.h : (exit.at.x + 40) / world.w;
      if (route.kind !== "sea" || place !== "harbor") assert.ok(side === 0 || side === 1 ? share > 0.62 : share < 0.38, `${label} stands at ${share.toFixed(2)}`);
      if (["road", "climb", "sea"].includes(route.kind)) {
        const { x, y, w, h } = exit.ask;
        const gap = [world.w - x - w, world.h - y - h, x, y][side];
        assert.ok(gap <= TILE, `${label}: one leaves ${gap} px before the edge`);
      }
    }
  }
});

test("one walks to every way out, is asked there, and comes in beside it, not in it", () => {
  for (const seen of worlds) for (const exit of seen.world.exits) {
    const { world, walked, at, tiles } = seen;
    const label = `${seen.name}: ${exit.route}`;
    assert.ok(!within(exit.ask, exit.arrive), `${label}: one arrives where one is asked`);
    assert.ok(walked[at(exit.arrive.x, exit.arrive.y)], `${label}: nobody gets to where one arrives`);
    assert.ok(fits(seen, exit.arrive.x, exit.arrive.y, 7), `${label}: one arrives in a wall`);
    if (exit.kind !== "sea") assert.ok(tiles(exit.ask).some((i) => walked[i]), `${label}: nobody gets to where one is asked`);
    assert.ok(world.things.some((t) => t.id === `exit:${exit.route}`), `${label}: nothing stands there`);
  }
});

test("the boats lie in open water and get out to the edge of the world", () => {
  for (const seen of worlds) for (const exit of seen.world.exits.filter((e) => e.kind === "sea")) {
    const { world, at, tiles, flood, sails } = seen;
    const { tilesW: w } = world;
    // a round body of 10 px needs the tiles beside its own too; past the edge of the world the sea goes on
    const body = (i) => sails(i) && [i - 1, i + 1, i - w, i + w].every((j) => j < 0 || j >= w * world.tilesH || sails(j));
    const reached = flood(at(exit.boat.x, exit.boat.y), body);
    assert.ok(tiles(exit.ask).some((i) => reached[i]), `${seen.name}: ${exit.route}: the boat doesn't get out`);
  }
});

test("a road goes on past the edge, and a car fits on all of it", () => {
  for (const seen of worlds) for (const exit of seen.world.exits.filter((e) => e.kind === "road")) {
    const { world, inside } = seen;
    const label = `${seen.name}: ${exit.route}`;
    const last = exit.out.at(-1);
    assert.ok(!inside(...last), `${label} ends in the world`);
    for (const [x, y] of exit.out) if (inside(x - 24, y - 24) && inside(x + 24, y + 24)) assert.ok(fits(seen, x, y, 10), `${label} is blocked at ${Math.round(x)}, ${Math.round(y)}`);
    assert.ok(world.drive.nodes.some((n) => n.out === exit.route), `${label}: the traffic doesn't know it`);
  }
});

test("nobody mentions the hidden doors", () => {
  for (const { name, world } of worlds) for (const exit of world.exits.filter((e) => e.kind === "portal")) {
    const door = { x: exit.at.x + 24, y: exit.at.y + 60 };
    assert.ok(!world.spots.some((spot) => within(spot, door)), `${name}: ${exit.route} lies in a place with a name`);
  }
});

// ---------------------------------------------------------------- the places with a name

test("each land has its places with a name, apart from each other, and one gets there", () => {
  for (const seen of worlds) {
    const { name, world, walked, tiles } = seen;
    const own = world.spots.filter((spot) => !String(spot.id).startsWith("town:"));
    assert.ok(own.length >= 9, `${name}: only ${own.length} places`);
    assert.ok(own.filter((spot) => spot.kind === "hamlet" || spot.kind === "farm").length >= 2, `${name}: hardly anybody lives out there`);
    assert.equal(new Set(world.spots.map((spot) => spot.id)).size, world.spots.length, `${name}: two places with one ID`);
    world.spots.forEach((spot, k) => {
      assert.ok(spot.name && spot.kind, `${name}: ${spot.id} has no name`);
      // (two of the town's own are the town's business)
      const towns = (one) => String(one.id).startsWith("town:");
      for (const other of world.spots.slice(k + 1)) if (!towns(spot) || !towns(other)) assert.ok(shared(spot, other) <= 8, `${name}: ${spot.id} lies on ${other.id}`);
      const all = tiles(spot);
      const open = all.filter((i) => walked[i]).length;
      if (spot.island) assert.equal(open, 0, `${name}: ${spot.id} isn't an island`);
      else assert.ok(open >= 12 && open > all.length * 0.12, `${name}: one can't get around in ${spot.id} (${open} of ${all.length})`);
    });
  }
});

test("where the dead lie: every place has its own", () => {
  for (const { name, world } of worlds) assert.ok(world.spots.some((spot) => spot.kind === "graveyard"), name);
});

// ---------------------------------------------------------------- who and what is out there

// What each kind of home must have in it: shares of its tiles, or so many of something.
const HOMES = {
  sea: { sea: 0.9 },
  shore: { sea: 0.05, dry: 0.05 },
  pond: { wet: 0.03, open: 0.2 },
  river: { wet: 0.05, open: 0.1 },
  oasis: { wet: 0.05, open: 0.3 },
  cavelake: { wet: 0.05, open: 0.2 },
  void: { wet: 0.05 },
  wood: { open: 0.3, trees: 4 },
  graves: { open: 0.3, graves: 6 },
  peak: { high: 0.4, open: 0.4 },
  pasture: { open: 0.6 },
  dune: { open: 0.6 },
  field: { open: 0.5 },
  camp: { open: 0.4 },
  float: { open: 0.25 },
  cavern: { open: 0.3 },
  crystal: { open: 0.3 },
  square: { open: 0.3 },
  scrap: { open: 0.3 },
  rocks: { open: 0.2 },
  yard: { open: 0.15 },
};

test("hills, woods and fields can be walked all over: no rock or tree closes one off", () => {
  for (const { name, world } of worlds) for (const [what, codes] of [["high", [HIGH, SNOWCAP]], ["level", [GROUND]]]) {
    let [all, shut] = [0, 0];
    world.surface.forEach((code, i) => {
      if (!codes.includes(code)) return;
      all += 1;
      shut += world.solid[i] ? 1 : 0;
    });
    assert.ok(all < 200 || shut < all * 0.36, `${name}: nobody gets to ${Math.round((shut / all) * 100)}% of the ${what} ground`);
  }
});

test("the animals' homes are what they're called", () => {
  for (const { name, world, tiles, sails } of worlds) {
    // the town names its own: only what lies around it counts here
    const town = world.habitats.find((home) => home.kind === "street" && home.w > 50 * TILE);
    const props = (kinds, box) => world.props.filter((p) => kinds.includes(p.kind) && within(box, { x: p.x + p.w / 2, y: p.y + p.h - 4 })).length;
    for (const home of world.habitats) {
      assert.ok(home.x >= 0 && home.y >= 0 && home.x + home.w <= world.w && home.y + home.h <= world.h, `${name}: ${home.kind} leaves the world`);
      if (!HOMES[home.kind] || within(town, { x: home.x + home.w / 2, y: home.y + home.h / 2 })) continue;
      const all = tiles(home);
      const share = (test) => all.filter(test).length / all.length;
      const has = {
        sea: () => share(sails),
        dry: () => share((i) => world.surface[i] !== WATER),
        wet: () => share((i) => world.surface[i] === WATER),
        open: () => share((i) => !world.solid[i]),
        high: () => share((i) => world.high[i] > 0 || world.surface[i] === SNOWCAP),
        trees: () => props(["tree", "bigtree", "glowshroom", "giantshroom"], home),
        graves: () => props(["grave", "wallgrave"], home),
      };
      for (const [what, least] of Object.entries(HOMES[home.kind])) {
        const found = has[what]();
        assert.ok(found >= least, `${name}: ${home.kind} at ${home.x / TILE}, ${home.y / TILE} (${all.length} tiles): ${what} ${found.toFixed(2)}`);
      }
    }
  }
});

test("everything to ride stands where one gets at it", () => {
  for (const { name, place, world, near, at, sails } of worlds) {
    for (const kind of ridesOf(place)) assert.ok(world.rides.filter((ride) => ride.kind === kind).length >= 2, `${name}: fewer than two of ${kind}`);
    for (const ride of world.rides) {
      const i = at(ride.x, ride.y);
      if (RIDES[ride.kind].on === "water") assert.ok(sails(i), `${name}: ${ride.id} lies on land`);
      assert.ok(near(ride.x, ride.y, 36), `${name}: nobody gets on ${ride.id} at ${ride.x}, ${ride.y}`);
    }
  }
});

test("nothing grows on a road", () => {
  for (const { name, world } of worlds) {
    const roads = world.streets.filter((s) => ["country", "out"].includes(s.kind));
    assert.ok(roads.length > 3, `${name}: hardly a road`);
    const trees = world.props.filter((p) => ["tree", "bigtree", "rock", "bush"].includes(p.kind)).map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h - 4 }));
    for (const { points, width } of roads) for (let k = 1; k < points.length; k += 1) {
      const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
      if (Math.hypot(bx - ax, by - ay) > 200) continue;
      for (const t of trees) {
        const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const s = Math.max(0, Math.min(1, ((t.x - ax) * (bx - ax) + (t.y - ay) * (by - ay)) / l));
        assert.ok(Math.hypot(ax + (bx - ax) * s - t.x, ay + (by - ay) * s - t.y) > width / 2 - 20, `${name}: something stands on the road at ${Math.round(t.x)}, ${Math.round(t.y)}`);
      }
    }
  }
});

test("a land isn't a yard and isn't a jungle", () => {
  for (const { name, world } of worlds) {
    assert.ok(world.tilesW * world.tilesH >= 24000, `${name}: ${world.tilesW} × ${world.tilesH}`);
    assert.ok(world.props.length < 9500, `${name}: ${world.props.length} pieces`);
    if (name.startsWith("meadow") || name.startsWith("snow")) {
      assert.ok(world.high.some((level) => level >= 2), `${name}: no mountain`);
      assert.ok(world.surface.includes(CLIFF), `${name}: no cliffs`);
    }
    if (name.startsWith("meadow")) assert.ok(world.surface.includes(FIELD), `${name}: no fields`);
  }
});

test("the same seed is the same land, another seed another one", () => {
  for (const place of PLACES.slice(0, 3)) {
    const [a, b, c] = [31, 31, 32].map((seed) => buildWorld(example, null, { biome: place, visit: true, seed }));
    for (const key of ["surface", "high", "props", "exits", "spots", "habitats", "rides"]) assert.deepEqual(a[key], b[key], `${place}: ${key}`);
    assert.notDeepEqual(a.spots, c.spots);
    assert.deepEqual(landFrame({ biome: place, seed: 31 }), landFrame({ biome: place, seed: 31 }));
  }
});
