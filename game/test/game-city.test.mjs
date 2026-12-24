// The game's city: whatever the plan, the seed and the environment, nothing overlaps, everything can be walked to, the
// hauler gets everywhere it's needed, and it looks like a town that grew, not like a grid.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { TILE, SURFACE, THING_SIZES, LOT, SITE, PROPS, BIOME_NAMES, VEHICLE_RADIUS } = await load("city-kit.js");
const model = await load("world-model.js");
const { planCity } = await load("city-plan.js");
const { doorOf, houseFoot } = await load("city-houses.js");
const { buildState } = await load("plan-state.mjs");

// More seeds for a long look: CITY_SEEDS=10 node --test test/game-city.test.mjs
const SEEDS = Number(process.env.CITY_SEEDS ?? 1);
const seeds = (count) => Array.from({ length: Math.max(1, Math.round(SEEDS * count)) }, (_, k) => 1000 + k * 7919);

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
const example = await buildState(join(APP, "plan", "example"), { example: true });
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
const CELL = 4; // px: the cells of the mask
const PER = TILE / CELL;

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

// Everything that can be got to from one spot of a grid.
function flood(open, wide, start) {
  const seen = new Uint8Array(open.length);
  if (!open[start]) return seen;
  const queue = [start];
  seen[start] = 1;
  for (let k = 0; k < queue.length; k += 1) {
    const at = queue[k];
    const x = at % wide;
    for (const [step, ok] of [[1, x < wide - 1], [-1, x > 0], [wide, true], [-wide, true]]) {
      const to = at + step;
      if (!ok || to < 0 || to >= open.length || !open[to] || seen[to]) continue;
      seen[to] = 1;
      queue.push(to);
    }
  }
  return seen;
}

// Where a round body of this radius gets to from `from` (px), as the game moves it: against the mask.
// → (p, far) → whether it gets within `far` px of p
function drives({ tilesW, tilesH, mask }, from, radius = VEHICLE_RADIUS.hauler) {
  const w = tilesW * PER;
  const h = tilesH * PER;
  const sum = new Int32Array((w + 1) * h); // running sums along the rows
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) sum[y * (w + 1) + x + 1] = sum[y * (w + 1) + x] + mask[y * w + x];
  const open = new Uint8Array(w * h).fill(1);
  const rows = Math.floor(radius / CELL);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (x < rows || y < rows || x >= w - rows || y >= h - rows) {
      open[y * w + x] = 0;
      continue;
    }
    for (let j = -rows; j <= rows; j += 1) {
      const reach = Math.floor(Math.sqrt(radius * radius - (j * CELL) ** 2) / CELL);
      const row = (y + j) * (w + 1);
      if (sum[row + x + reach + 1] - sum[row + x - reach]) {
        open[y * w + x] = 0;
        break;
      }
    }
  }
  const cell = (v) => Math.floor(v / CELL);
  const seen = flood(open, w, cell(from.y) * w + cell(from.x));
  return (p, far = 4) => {
    const r = Math.ceil(far / CELL);
    for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (Math.hypot(i, j) * CELL <= far && seen[(cell(p.y) + j) * w + cell(p.x) + i]) return true;
    return false;
  };
}

// The sizes the painter draws: width from, to, height from, to.
const HOUSE_SIZES = { house: [32, 112, 48, 80], shop: [48, 128, 48, 84], tower: [48, 112, 96, 176], hall: [80, 176, 64, 112], hut: [28, 72, 36, 48], farm: [64, 112, 56, 72], block: [64, 144, 96, 160], mega: [96, 176, 176, 240] };
const STREET = new Set([SURFACE.ROAD, SURFACE.BRIDGE, SURFACE.CROSSING, SURFACE.RAIL, SURFACE.ALLEY, SURFACE.PLAZA, SURFACE.WALK, SURFACE.PATH]);

// Everything that's wrong with a world, in words.
function problems(world) {
  const out = [];
  const { tilesW, tilesH, solid, mask, surface, sea } = world;
  const say = (ok, text) => ok || out.push(text);
  say(solid.length === tilesW * tilesH && surface.length === solid.length && sea.length === solid.length && mask.length === solid.length * PER * PER && world.w === tilesW * TILE && world.h === tilesH * TILE, "the tile maps have the world's size");
  const at = (x, y) => Math.floor(y / TILE) * tilesW + Math.floor(x / TILE);
  const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= world.w && b.y + b.h <= world.h;

  const lots = world.yards.flatMap((yard) => yard.lots.map((lot) => ({ ...lot, w: LOT.w, h: LOT.h, name: `lot ${lot.taskId}`, yard })));
  const plots = world.yards.flatMap((yard) => (yard.plots ?? []).map((plot, k) => ({ ...plot, name: `plot ${yard.milestoneId}.${k}` })));
  const things = world.things.map((t) => ({ ...t, name: t.id }));
  const ways = new Set(world.exits.map((exit) => exit.thing));
  const houses = world.buildings.map((b) => ({ ...b, name: `${b.kind} ${b.id}` }));
  const props = world.props.filter((p) => PROPS[p.kind].solid).flatMap((p) => (PROPS[p.kind].solids ?? [PROPS[p.kind].solid]).map((s) => ({ x: p.x + s.x, y: p.y + s.y, w: s.w, h: s.h, name: `${p.kind} at ${p.x},${p.y}` })));
  const site = world.site ? [{ x: world.site.x, y: world.site.y, w: SITE.w, h: SITE.h, name: "the site" }] : [];
  for (const b of [...lots, ...plots, ...things, ...houses, ...site]) say(inside(b), `${b.name} is inside the world`);
  for (const [a, b] of near([...lots, ...plots, ...things.filter((t) => !ways.has(t.id)), ...houses, ...props, ...site])) {
    if (a.name === b.name) continue;
    if (a.kind === "gate" || b.kind === "gate") {
      // the arch is open: only its posts are in the way
      const gate = a.kind === "gate" ? a : b;
      const other = gate === a ? b : a;
      if (!THING_SIZES.gate.solids.some((s) => hits({ x: gate.x + s.x, y: gate.y + s.y, w: s.w, h: s.h }, other))) continue;
    }
    out.push(`${a.name} and ${b.name} overlap`);
  }
  const feet = houses.flatMap((b) => houseFoot(b, world.biome).map((foot) => ({ ...foot, house: b })));
  for (const b of houses) {
    const [w0, w1, h0, h1] = HOUSE_SIZES[b.kind];
    say(b.floors >= 1 && b.w >= w0 && b.w <= w1 && b.h >= h0 && b.h <= h1, `${b.name} has a size its kind can have, not ${b.w} × ${b.h}`);
  }
  const shut = (x, y) => mask[Math.floor(y / CELL) * tilesW * PER + Math.floor(x / CELL)] === 1;
  for (const foot of feet) say(shut(foot.x + foot.w / 2, foot.y + foot.h / 2), `${foot.house.name} is solid`);
  // two houses beside each other touch, or one can walk between them; never a gap that only looks open
  for (const [a, b] of near(feet.map((f) => ({ ...f, x: f.x - 7, w: f.w + 14, foot: f })))) {
    if (a.house === b.house) continue;
    const [p, q] = a.foot.x < b.foot.x ? [a.foot, b.foot] : [b.foot, a.foot];
    const gap = q.x - p.x - p.w;
    const [top, foot] = [Math.max(p.y, q.y), Math.min(p.y + p.h, q.y + q.h)];
    if (gap < 1 || gap >= 13 || foot - top < 8) continue;
    say(q.house.x - p.house.x - p.house.w <= 1, `${gap} px between ${p.house.name} and ${q.house.name}: it looks open and isn't`);
    say(shut(p.x + p.w + gap / 2, (top + foot) / 2), `nobody slips in between ${p.house.name} and ${q.house.name}`);
  }
  for (const p of world.props) {
    if (p.kind !== "boat") continue;
    for (const dx of [6, p.w >> 1, p.w - 6]) say(surface[at(p.x + dx, p.y + p.h - 6)] === SURFACE.WATER, `the boat at ${p.x},${p.y} floats`);
  }

  // on foot
  const foot = flood(solid.map((s) => 1 - s), tilesW, at(world.spawn.x, world.spawn.y - 1));
  const reach = (x, y, name) => say(foot[at(x, y)], `${name} can be walked to`);
  reach(world.spawn.x, world.spawn.y - 1, "the spawn");
  for (const t of things) if (!ways.has(t.id)) reach(t.x + t.w / 2, t.y + t.h + 6, `the front of ${t.name}`);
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
  // what the ways are found on and what stops whoever walks say the same
  const wide = tilesW * PER;
  for (let ty = 0, i = 0; ty < tilesH; ty += 1) for (let tx = 0; tx < tilesW; tx += 1, i += 1) {
    if (solid[i]) continue;
    const c = (ty * PER + 1) * wide + tx * PER + 1;
    const shut = [c, c + 1, c + wide, c + wide + 1, ...(solid[i + 1] ? [] : [c + 2, c + 3, c + wide + 2, c + wide + 3]), ...(solid[i + tilesW] ? [] : [c + wide * 2, c + wide * 2 + 1, c + wide * 3, c + wide * 3 + 1])].some((k) => mask[k]);
    if (!shut && ![SURFACE.WATER, SURFACE.EDGE, SURFACE.CLIFF].includes(surface[i])) continue;
    out.push(`tile ${tx},${ty} is open, and one can't walk there`);
    break;
  }
  for (let i = 0; i < sea.length; i += 1) if (sea[i] && surface[i] !== SURFACE.WATER) {
    out.push(`tile ${i % tilesW},${Math.floor(i / tilesW)} is sea without water`);
    break;
  }

  // every front door, but for the huts on islands, where one needs a boat
  const cw = tilesW * PER;
  const stand = new Uint8Array(mask.length);
  for (let y = 1; y < tilesH * PER; y += 1) for (let x = 1, i = y * cw + 1; x < cw - 1; x += 1, i += 1) stand[i] = mask[i] || mask[i - 1] || mask[i + 1] || mask[i - cw] || mask[i - cw - 1] || mask[i - cw + 1] ? 0 : 1;
  const walked = flood(stand, cw, Math.floor((world.spawn.y - 1) / CELL) * cw + Math.floor(world.spawn.x / CELL));
  for (const b of houses) {
    const door = doorOf(b, world.biome);
    const [x, y] = [b.x + door.x, b.y + door.y + 6];
    let open = world.spots.some((spot) => spot.island && hits(spot, { x, y, w: 1, h: 1 }));
    for (let j = -14; j <= 14 && !open; j += 4) for (let i = -14; i <= 14 && !open; i += 4) open = Math.hypot(i, j) <= 14 && walked[Math.floor((y + j) / CELL) * cw + Math.floor((x + i) / CELL)] === 1;
    say(open, `one gets to the door of ${b.name}`);
    if (!b.yard) continue;
    const { yard } = b;
    say(inside(yard) && yard.w >= TILE && yard.h >= TILE, `the yard of ${b.name} has room`);
    let room = 0;
    for (let ty = yard.y; ty < yard.y + yard.h; ty += TILE) for (let tx = yard.x; tx < yard.x + yard.w; tx += TILE) room += foot[at(tx, ty)];
    say(room > 2, `somebody can be in the yard of ${b.name}`);
  }

  // round the signpost, and whatever is driven: every street from every other one
  const { ring } = world.wayout;
  const driven = drives(world, { x: ring.x + ring.rx, y: ring.y });
  for (let k = 0; k < 24; k += 1) {
    const turn = (k / 24) * Math.PI * 2;
    const p = { x: ring.x + Math.cos(turn) * ring.rx, y: ring.y + Math.sin(turn) * ring.ry };
    if (k % 6 === 0) reach(p.x, p.y, "the way round the signpost");
    say(driven(p, 6), `the hauler gets all the way round the signpost, also at ${k * 15}°`);
  }
  const { nodes, edges } = world.drive;
  const joined = new Map(nodes.map((_, i) => [i, []]));
  for (const { a, b, points, kind, width } of edges) {
    joined.get(a).push(b);
    joined.get(b).push(a);
    say(width >= 48 && points.length > 1, "a street one drives on is three tiles wide");
    say(points[0][0] === nodes[a].x && points[0][1] === nodes[a].y && points.at(-1)[0] === nodes[b].x && points.at(-1)[1] === nodes[b].y, `${kind} from ${a} to ${b} starts and ends on its nodes`);
    // over a kerb or the rim of a green at most
    const street = (x, y) => !solid[at(x, y)] && [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]].some(([i, j]) => STREET.has(surface[at(x + i, y + j)]));
    for (const [x, y] of points) if (x > 24 && y > 24 && x < world.w - 24 && y < world.h - 24 && !street(x, y)) {
      out.push(`cars leave the street at ${Math.round(x)},${Math.round(y)} (${kind})`);
      break;
    }
  }
  const seen = new Set([0]);
  for (const node of seen) for (const next of joined.get(node) ?? []) seen.add(next);
  say(seen.size === nodes.length, `one can drive from every street to every other one: ${seen.size} of ${nodes.length}`);
  say(edges.filter((e) => e.kind === "ring").length > 1, "the roundabout is part of it");
  say(things.filter((t) => t.kind === "wayout").length === 1, "one signpost");
  const beside = (stop) => ({ points }) => points.some(([bx, by], k) => {
    const [ax, ay] = points[Math.max(0, k - 1)];
    const long = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = long ? Math.max(0, Math.min(1, ((stop.x - ax) * (bx - ax) + (stop.y - ay) * (by - ay)) / long)) : 0;
    return Math.hypot(ax + (bx - ax) * t - stop.x, ay + (by - ay) * t - stop.y) < 48;
  });
  for (const stop of world.stops) say(edges.some(beside(stop)), "a bus gets to every stop");
  for (const [name, list] of Object.entries({ ride: world.rides, spot: world.spots, exit: world.exits.map((e) => ({ ...e, id: e.route })) })) say(new Set(list.map((o) => o.id)).size === list.length, `every ${name} has a name of its own`);
  for (const [a, b] of near(world.spots.filter((spot) => spot.id.startsWith("town:")).map((spot) => ({ ...spot, name: spot.id })))) out.push(`${a.name} and ${b.name} are in the same place on the map`);
  if (!world.parking) return out;

  // the vehicles: the bike beside the Gate, the hauler from its place to the bay and to every workshop
  const free = (x, y, w, h) => {
    for (let ty = Math.floor(y / TILE); ty * TILE < y + h; ty += 1) for (let tx = Math.floor(x / TILE); tx * TILE < x + w; tx += 1) if (solid[ty * tilesW + tx]) return false;
    return true;
  };
  say(free(world.parking.bike.x - 12, world.parking.bike.y - 10, 24, 20), "the bike's place is free");
  say(free(world.parking.hauler.x - 58, world.parking.hauler.y - 10, 74, 20), "the hauler's place is free");
  say(driven({ x: world.parking.hauler.x, y: world.parking.hauler.y }), "the hauler gets from its place to the roundabout");
  say(driven({ x: world.spawn.x, y: world.spawn.y + 24 }, 24), "the hauler gets to the Gate");
  for (const lot of lots) say(driven({ x: lot.x + LOT.w / 2, y: lot.y + LOT.h / 2 }, 78), `the hauler gets to ${lot.taskId}`);
  for (const w of world.worksites) {
    say(driven(w.drop, 24) && driven(w.stack, 24), `the hauler gets to ${w.id} and its materials`);
    // from the stack down and across to the pad nothing stands in a trailer's way
    let open = true;
    for (let y = w.stack.y; y <= w.drop.y; y += CELL) for (const dx of [-12, 0, 12]) open &&= !shut(w.stack.x + dx, y);
    for (let x = Math.min(w.stack.x, w.drop.x); x <= Math.max(w.stack.x, w.drop.x); x += CELL) for (const dy of [-8, 0, 8]) open &&= !shut(x, w.drop.y + dy);
    say(open, `the way from the materials of ${w.id} to its pad is open`);
  }
  if (!world.site) return out;

  const s = world.site;
  reach(s.lever.x, s.lever.y, "the crane's lever");
  reach(s.plans.x + s.plans.w / 2, s.plans.y + s.plans.h + 6, "the blueprint stand");
  for (const x of [s.climb.x + 8, s.climb.x + s.climb.w / 2, s.climb.x + s.climb.w - 8]) for (const y of [s.climb.y + 8, s.climb.y + s.climb.h - 8]) reach(x, y, "the scaffold");
  say(driven({ x: s.bay.x + 16, y: s.bay.y + 24 }, 20), "the hauler gets to the bay");
  return out;
}

// ---------------------------------------------------------------- the guarantees

const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const made = new Map();
// A world, made once however many tests look at it.
function city(plan, biome, seed, visit = false) {
  const key = `${plan}|${biome}|${seed}|${visit}`;
  if (!made.has(key)) made.set(key, model.buildWorld(plan ? PLANS[plan] : null, null, { biome, seed, visit }));
  return made.get(key);
}
// Nothing is wrong with these worlds, and `also` holds.
function checkAll(plan, count, also = () => {}, { visit = false, places = BIOME_NAMES } = {}) {
  for (const biome of places) for (const seed of seeds(count)) {
    const world = city(plan, biome, seed, visit);
    const label = `${plan ?? "no plan"}${visit ? ", a visit" : ""}: ${biome}, seed ${seed}`;
    assert.deepEqual(problems(world).slice(0, 6), [], label);
    also(world, label);
  }
}
// How big the towns were before the places became one world, in tiles: [a visit, home with the example's plan].
const BEFORE = { meadow: [103 * 55, 118 * 102], sand: [102 * 64, 152 * 92], snow: [81 * 83, 138 * 101], neon: [102 * 62, 121 * 103], rust: [109 * 52, 144 * 104], harbor: [114 * 60, 136 * 101], orbit: [111 * 69, 151 * 97] };

test("the example's city: nothing overlaps, everything can be reached on foot and by the hauler", () => {
  checkAll("example", 1, (world, label) => {
    const before = BEFORE[world.biome]?.[1] ?? 14000;
    assert.ok(world.tilesW * world.tilesH >= before * 4, `${label}: at least four times as big as it was, not ${world.tilesW} × ${world.tilesH}`);
    assert.ok(world.tilesW <= 380 && world.tilesH <= 270, `${label}: ${world.tilesW} × ${world.tilesH}`);
    assert.equal(world.worksites.length, world.biome === "neon" ? 3 : 0, `${label}: the monuments grow in the night city`);
  });
});

test("a plan with one task is as big a town", () => {
  checkAll("one", 1, (world, label) => assert.ok(world.tilesW <= 360 && world.tilesH <= 250, `${label}: ${world.tilesW} × ${world.tilesH}`), { places: ["sand", "rust", "orbit"] });
});

test("seven milestones make a bigger city, twelve with 300 tasks a bigger one still", () => {
  checkAll("seven", 1, (world, label) => assert.ok(world.tilesW <= 460 && world.tilesH <= 380, `${label}: ${world.tilesW} × ${world.tilesH}`), { places: ["meadow", "snow", "harbor", "cave"] });
  checkAll("twelve", 1, undefined, { places: ["neon"] });
});

test("milestones without tasks are quarters waiting to be built: staked, fenced, with empty plots", () => {
  const fenced = [];
  checkAll("staked", 1, (world, label) => {
    for (const yard of world.yards) {
      assert.ok(yard.staked, label);
      assert.deepEqual([yard.lots, yard.lanes], [[], []]);
      assert.ok(yard.plots.length >= 2, `${label}: ${yard.milestoneId} has plots`);
      const r = yard.rect;
      const fence = world.props.filter((p) => (p.kind === "fence" || p.kind === "fencev") && p.x >= r.x - 40 && p.x <= r.x + r.w + 24 && p.y >= r.y - 40 && p.y <= r.y + r.h + 24);
      fenced.push((fence.length * TILE) / (2 * (r.w + r.h)));
    }
    assert.ok(mean(fenced.slice(-world.yards.length)) > 0.2, `${label}: they have a fence`);
  }, { places: ["meadow", "neon", "orbit"] });
  assert.ok(mean(fenced) > 0.4, `${Math.round(mean(fenced) * 100)} % of the way around: streets, houses and water take the rest`);
  checkAll("mixed", 1, undefined, { places: ["snow", "rust"] });
});

test("a visit is a town of its own, without the project: no site, no crew, no districts, only a free plot", () => {
  checkAll("example", 1, (world, label) => {
    const before = BEFORE[world.biome]?.[0] ?? 7000;
    assert.ok(world.tilesW * world.tilesH >= before * 4, `${label}: at least four times as big as it was`);
    assert.deepEqual([world.site, world.stand, world.yards, world.dock, world.visit, world.planned, world.empty], [null, null, [], {}, true, true, false], label);
    const ways = new Set(world.exits.map((exit) => exit.thing));
    const kinds = world.things.filter((t) => t.kind !== "busstop" && !ways.has(t.id)).map((t) => t.kind).sort();
    for (const kind of ["gate", "plotsign", "wayout"]) assert.equal(kinds.filter((k) => k === kind).length, 1, `${label}: ${kinds}`);
    assert.ok(world.parking.bike && world.parking.hauler, `${label}: there's something to ride`);
    assert.deepEqual([world.plot.w, world.plot.h], [18 * TILE, 12 * TILE], label);
    for (let y = world.plot.y; y < world.plot.y + world.plot.h; y += TILE) for (let x = world.plot.x; x < world.plot.x + world.plot.w; x += TILE) assert.equal(world.solid[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)], 0, `${label}: the plot is open ground`);
    assert.ok(world.stops.length > 1, `${label}: a bus goes there`);
    assert.ok(world.things.filter((t) => t.kind === "busstop").length > 1, `${label}: with a shelter at every stop in town`);
  }, { visit: true });
  // the project's plan changes nothing there
  assert.deepEqual(model.buildWorld(PLANS.seven, null, { biome: "meadow", seed: 1000, visit: true }), { ...city("example", "meadow", 1000, true), signature: model.worldSignature(PLANS.seven, null) });
  assert.equal(model.buildWorld(null, null, { visit: true }).planned, false, "nothing is built at home either");
});

test("no plan is a clearing: the Gate, Sveta's stand, and the land with the ways to the other places", () => {
  checkAll(null, 1, (world, label) => {
    assert.ok(world.empty);
    const kinds = world.things.map((t) => t.kind);
    for (const kind of ["gate", "stand", "wayout"]) assert.equal(kinds.filter((k) => k === kind).length, 1, `${label}: ${kinds}`);
    assert.deepEqual([world.site, world.parking, world.yards], [null, null, []], label);
    assert.ok(world.exits.length > 0, `${label}: one can go somewhere else`);
    assert.ok(world.tilesW <= 240 && world.tilesH <= 190, `${label}: smaller than a town, not ${world.tilesW} × ${world.tilesH}`);
  });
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
  for (const state of odd) for (const docs of [null, { prerequisites: null, project: "P" }]) {
    const world = model.buildWorld(state, docs);
    if (!docs) assert.deepEqual(problems(world).slice(0, 5), [], JSON.stringify(state));
    model.worldSignature(state, docs);
  }
});

test("the same plan is always the same city, and one that's quick to make", () => {
  for (const biome of ["meadow", "neon", "harbor", "cave"]) assert.deepEqual(model.buildWorld(PLANS.example, null, { biome, seed: 1000 }), city("example", biome, 1000), biome);
  assert.notDeepEqual(model.buildWorld(PLANS.example, null, { biome: "meadow", seed: 8919 }).solid, city("example", "meadow", 1000).solid);
  // the fastest of a few runs, with room for a slow machine: about 250 ms on a laptop
  const times = Array.from({ length: 4 }, (_, k) => {
    const start = performance.now();
    model.buildWorld(PLANS.seven, null, { biome: "neon", seed: 40 + k });
    return performance.now() - start;
  });
  assert.ok(Math.min(...times) < 900, `${Math.round(Math.min(...times))} ms`);
});

// ---------------------------------------------------------------- it looks like a town

const towns = (biome, visit = true) => seeds(1).map((seed) => city("example", biome, seed, visit));

test("workshops, houses and streets don't stand in rows and columns", () => {
  const shared = [];
  const bent = [];
  const STRAIGHT = ["neon", "rust"]; // a city of blocks, and rows of workers' houses
  for (const biome of BIOME_NAMES) towns(biome, false).forEach((world, k) => {
    const label = `${biome}, town ${k + 1}`;
    const lots = world.yards[0].lots;
    const most = (list) => Math.max(...Object.values(list.reduce((count, v) => ({ ...count, [v]: (count[v] ?? 0) + 1 }), {})));
    assert.ok(new Set(lots.map((l) => l.x)).size >= 7, `${label}: ${new Set(lots.map((l) => l.x)).size} different x for ${lots.length} workshops`);
    assert.ok(new Set(lots.map((l) => l.y)).size >= 7, `${label}: ${new Set(lots.map((l) => l.y)).size} different y`);
    shared.push(most(lots.map((l) => l.x)), most(lots.map((l) => l.y)));
    assert.ok(Math.max(shared.at(-1), shared.at(-2)) <= 6, `${label}: ${shared.slice(-2)} workshops in one line`);
    // not everything faces one long road: streets run both ways, and in most places they turn
    const long = world.streets.filter((street) => street.points.length > 1);
    const across = long.filter((s) => Math.abs(s.points[0][0] - s.points.at(-1)[0]) > Math.abs(s.points[0][1] - s.points.at(-1)[1])).length;
    assert.ok(across > long.length * 0.2 && across < long.length * 0.85, `${label}: streets run both ways, ${across} of ${long.length} from west to east`);
    if (!STRAIGHT.includes(biome)) bent.push(long.filter((s) => s.points.length > 2).length / long.length);
    assert.ok(new Set(world.streets.map((s) => s.width)).size >= 2, `${label}: streets of different widths`);
    // houses in their own sizes
    assert.ok(new Set(world.buildings.map((b) => `${b.kind} ${b.w}×${b.h}`)).size >= 40, `${label}: houses differ`);
  });
  assert.ok(mean(shared) < 3.6, `${mean(shared).toFixed(2)} workshops share a line`);
  assert.ok(mean(bent) > 0.4, `${Math.round(mean(bent) * 100)} % of the streets bend`);
});

test("people live there: houses of many kinds along the streets, many with a yard", () => {
  for (const biome of BIOME_NAMES) towns(biome).forEach((world, k) => {
    const label = `${biome}, town ${k + 1}`;
    const { buildings, surface, tilesW, tilesH } = world;
    assert.ok(buildings.length >= (biome === "neon" ? 280 : 90), `${label}: ${buildings.length} houses`);
    assert.ok(new Set(buildings.map((b) => b.kind)).size >= 4, `${label}: ${[...new Set(buildings.map((b) => b.kind))]}`);
    const yards = buildings.filter((b) => b.yard);
    assert.ok(yards.length >= buildings.length * 0.3, `${label}: ${yards.length} yards for ${buildings.length} houses`);
    // nobody lives far from a street
    const near = buildings.filter((b) => {
      for (let ty = Math.max(0, Math.floor(b.y / TILE) - 5); ty <= Math.min(tilesH - 1, Math.floor((b.y + b.h) / TILE) + 8); ty += 1) for (let tx = Math.max(0, Math.floor(b.x / TILE) - 6); tx <= Math.min(tilesW - 1, Math.floor((b.x + b.w) / TILE) + 6); tx += 1) if (STREET.has(surface[ty * tilesW + tx])) return true;
      return false;
    });
    assert.ok(near.length >= buildings.length * 0.95, `${label}: ${near.length} of ${buildings.length} houses are at a street`);
    assert.ok(new Set(world.streets.map((street) => street.name)).size > 10, `${label}: the streets have names`);
    // cars pass each other on the main streets, and there's a whole net of them
    assert.ok(world.streets.filter((street) => street.kind === "main" && street.width >= 4 * TILE).length >= 5, `${label}: wide main streets`);
    assert.ok(world.drive.edges.length >= 30, `${label}: ${world.drive.edges.length} pieces of street to drive on`);
  });
});

test("the pubs and the bakery say what they are", async () => {
  const { landmarks } = await load("folk-day.js");
  const at = (biome) => landmarks(model.buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed: 5, visit: true }));
  const town = at("meadow");
  assert.equal(town.pub.sign, "INN");
  assert.equal(town.bakery.sign, "BAKERY");
  assert.equal(at("rust").pub.sign, "PUB");
  assert.equal(at("rift").pub?.sign, undefined, "on the other side nobody says so");
});

test("nothing solid stands in a lane, whatever the place", () => {
  for (const biome of BIOME_NAMES) {
    const { drive, props } = model.buildWorld({ plan: { title: "Anywhere" }, milestones: [] }, null, { biome, seed: 21, visit: true });
    const road = drive.edges.filter((edge) => edge.kind !== "ring").flatMap(({ points }) => points.slice(1).flatMap(([bx, by], k) => {
      const [ax, ay] = points[k];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 8) || 1;
      return Array.from({ length: steps + 1 }, (_, i) => [ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps]);
    }));
    assert.ok(road.length > 500, biome);
    for (const p of props) for (const r of PROPS[p.kind].solid ? PROPS[p.kind].solids ?? [PROPS[p.kind].solid] : []) {
      const [x, y] = [p.x + r.x, p.y + r.y];
      const at = road.find(([rx, ry]) => Math.hypot(Math.max(x - rx, 0, rx - x - r.w), Math.max(y - ry, 0, ry - y - r.h)) < 22);
      assert.equal(at, undefined, `${biome}: a ${p.kind} at ${p.x},${p.y} stands in the way of the cars`);
    }
  }
});

test("each environment is another kind of place, not only another colour", () => {
  const share = (biome, test) => mean(towns(biome).map(test));
  const count = (code) => (world) => world.surface.reduce((sum, c) => sum + (c === code ? 1 : 0), 0) / world.surface.length;
  const high = (world) => world.buildings.filter((b) => ["tower", "block", "mega"].includes(b.kind)).length;
  const houses = (world) => world.buildings.length;
  const bridges = (world) => world.surface.filter((c) => c === SURFACE.BRIDGE).length;
  assert.ok(share("neon", high) > 60 && share("snow", high) < 5, `towers and blocks stand in the night city: ${share("neon", high)}, and ${share("snow", high)} in the mountains`);
  assert.ok(share("neon", houses) > share("snow", houses) * 1.5, "the night city is dense, the village isn't");
  assert.ok(share("harbor", count(SURFACE.WATER)) > 0.12, "the port has the sea");
  // a waterfront people use: piers they can walk out on (a tile that isn't solid can be reached), boats beside them
  assert.ok(share("harbor", (world) => world.surface.filter((c, i) => c === SURFACE.BRIDGE && !world.solid[i]).length) > 25, "the port has piers");
  assert.ok(share("harbor", (world) => world.props.filter((p) => p.kind === "boat").length) >= 3, "and boats");
  assert.ok(share("meadow", bridges) > 4, "the river town has bridges");
  assert.ok(share("rust", (world) => world.streets.filter((s) => s.kind === "rail").length) >= 1, "the foundry town has its line");
  const hedges = (world) => world.props.filter((p) => p.kind.startsWith("hedge")).length;
  assert.ok(share("meadow", hedges) > share("neon", hedges) * 5, `hedges round the gardens by the river, not in the night city: ${share("meadow", hedges)}, ${share("neon", hedges)}`);
});

test("wave 1 stands nearer to a district's entrance than the last wave", () => {
  const gaps = [];
  for (const biome of BIOME_NAMES) for (const { yards } of towns(biome, false)) {
    const [yard] = yards;
    const away = (wave) => mean(yard.lots.filter((l) => l.wave === wave).map((l) => Math.hypot(l.x + 32 - yard.entrance.x, l.y + 32 - yard.entrance.y)));
    gaps.push(away(yard.waves) - away(1));
  }
  assert.ok(gaps.filter((gap) => gap > 0).length >= gaps.length * 0.75, `${gaps.filter((gap) => gap > 0).length} of ${gaps.length}`);
  assert.ok(mean(gaps) > 60, `${Math.round(mean(gaps))} px further on average`);
});

test("the big build shows soon after arriving", () => {
  for (const biome of BIOME_NAMES) for (const { site, spawn } of towns(biome, false)) {
    const dx = Math.max(site.x - spawn.x, spawn.x - site.x - SITE.w, 0);
    const dy = Math.max(site.y - spawn.y, spawn.y - site.y - SITE.h, 0);
    assert.ok(Math.hypot(dx, dy) < 620, `${biome}: ${Math.round(Math.hypot(dx, dy))} px from the Gate to the site`);
  }
});

// ---------------------------------------------------------------- growing

const GROWING = ["meadow", "neon", "harbor", "cave", "rift"];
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
  for (const biome of GROWING) for (const seed of seeds(1)) {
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
  for (const biome of GROWING) for (const seed of seeds(1)) {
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
  const own = (title, blueprint) => model.ownPlace({ plan: { title } }, null, blueprint);
  assert.equal(model.ownPlace(example, null), "neon");
  assert.equal(model.ownPlace(example, null, { scene: "orbit" }), "orbit");
  assert.equal(own("Some shop", { scene: "nowhere" }), own("Some shop"));
  assert.equal(model.buildWorld(state, null).biome, own("Some shop"));
  assert.ok(BIOME_NAMES.every((biome) => Array.from({ length: 200 }, (_, k) => own(`Plan ${k}`)).includes(biome)), "titles spread over the environments");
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
