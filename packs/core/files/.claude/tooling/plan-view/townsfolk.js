// Loxper world: the people who live here. They walk the pavements between doors, stalls, parks and the big build, sit on
// benches, sweep, fish, hang up washing, and each has a part of the world of their own: farmers are in the fields, somebody
// is alone at the lighthouse, and most of them are where a town is busy. They stop when they meet and talk (what they say:
// folk-voice.js), wait at the kerb, make room for the owner, jump out of the way of the bike and cheer when a piece goes
// in. They never block the owner. When there's a clock, everybody has a home and a day (folk-day.js): they walk home, go in
// and are gone until the morning. Pure: no DOM, no canvas; world-folk.js draws them.

import { SURFACE, TILE } from "./city-kit.js";
import { newGait, standStill, walkOn } from "./player-art.js";
import { createRandom, hashString } from "./world-art.js";
import { personality } from "./folk-voice.js";
import { dress } from "./folk-wear.js";
import { INDOORS, NIGHT, behindDoor, onShift, planAt, planOf } from "./folk-day.js";
import { dancesAt, doorsOf, drawn, homeNear, meetingPoints, officeFor, placesFor, suits } from "./folk-home.js";

// ---------------------------------------------------------------- finding the way

// What a step costs, by the ground: pavements first, a road only to get across.
const COST = {
  [SURFACE.WALK]: 2, [SURFACE.PLAZA]: 2, [SURFACE.CROSSING]: 2, [SURFACE.BRIDGE]: 2, [SURFACE.PATH]: 2, [SURFACE.PARK]: 3, [SURFACE.ALLEY]: 3, [SURFACE.GARDEN]: 4, [SURFACE.BEACH]: 4,
  [SURFACE.GROUND]: 5, [SURFACE.HIGH]: 5, [SURFACE.SNOWCAP]: 6, [SURFACE.LOT]: 7, [SURFACE.FIELD]: 8, [SURFACE.SITE]: 9, [SURFACE.ROAD]: 11, [SURFACE.RAIL]: 14,
};
const LEAST = 2; // what the cheapest step costs
const STREET = new Set([SURFACE.WALK, SURFACE.PLAZA, SURFACE.PARK, SURFACE.ALLEY, SURFACE.PATH]);
const TRAFFIC = new Set([SURFACE.ROAD, SURFACE.CROSSING, SURFACE.RAIL]);
const FAR = 420; // the most a way may cost
const LOOKED = 5200; // tiles looked at before a way is given up: a world has sixty thousand
const HOMEWARD = { far: 1000, looked: 22000 }; // home is worth a longer look
const RING = 32; // more than the dearest step and what it can lead away from the goal
const CELL = 4; // px, of the world's mask

export function createRouter({ tilesW: W, tilesH: H, solid, surface, mask = null }) {
  const cost = Uint8Array.from(surface, (kind, i) => (solid[i] ? 0 : COST[kind] ?? 0));
  const best = new Uint16Array(W * H);
  const from = new Int32Array(W * H);
  const seen = new Uint32Array(W * H);
  const rings = Array.from({ length: RING }, () => []);
  let round = 0;
  const open = (x, y) => !mask || mask[Math.floor(y / CELL) * W * (TILE / CELL) + Math.floor(x / CELL)] !== 1;
  const free = (x, y) => {
    const [tx, ty] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    return tx >= 0 && ty >= 0 && tx < W && ty < H && cost[ty * W + tx] > 0 && open(x, y);
  };

  // The cheapest way over the tiles, or null: [start, …, goal]. It looks towards the goal first, so a short way costs little.
  function find(start, goal, far, most) {
    if (!cost[start] || !cost[goal]) return null;
    round += 1;
    const [gx, gy] = [goal % W, Math.floor(goal / W)];
    const ahead = (tile, x) => LEAST * (Math.abs(x - gx) + Math.abs(Math.floor(tile / W) - gy));
    for (const ring of rings) ring.length = 0;
    best[start] = 0;
    from[start] = -1;
    seen[start] = round;
    const begin = ahead(start, start % W);
    if (begin > far) return null;
    rings[begin % RING].push(start);
    let looked = 0;
    for (let at = begin, empty = 0; at <= far && empty < RING; at += 1) {
      const ring = rings[at % RING];
      empty = ring.length ? 0 : empty + 1;
      while (ring.length) {
        const tile = ring.pop();
        const x = tile % W;
        const so = best[tile];
        if (so + ahead(tile, x) !== at) continue; // a cheaper way was found since
        if (tile === goal) {
          const path = [];
          for (let i = goal; i !== -1; i = from[i]) path.push(i);
          return path.reverse();
        }
        looked += 1;
        if (looked > most) return null;
        for (let side = 0; side < 4; side += 1) {
          const next = side === 0 ? (x + 1 < W ? tile + 1 : -1) : side === 1 ? (x ? tile - 1 : -1) : side === 2 ? tile + W : tile - W;
          if (next < 0 || next >= cost.length || !cost[next]) continue;
          const sum = so + cost[next];
          if (seen[next] === round && best[next] <= sum) continue;
          seen[next] = round;
          best[next] = sum;
          from[next] = tile;
          rings[(sum + ahead(next, next % W)) % RING].push(next);
        }
      }
    }
    return null;
  }

  // Is the straight line as good as the way around over the tiles? No walls on it, no worse ground, and no dearer in all:
  // a way that crosses a road mustn't become a walk along it.
  function straight(a, b, worst, price) {
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.ceil(long / 3);
    const most = ((price + LEAST) * TILE * (steps + 1)) / long;
    let sum = 0;
    for (let i = 0; i <= steps; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps - 1;
      if (!open(x, y)) return false;
      const row = Math.floor(y / TILE) * W;
      const [left, right] = [cost[row + Math.floor((x - 4) / TILE)], cost[row + Math.floor((x + 4) / TILE)]];
      if (!left || !right || left > worst || right > worst) return false;
      sum += (left + right) / 2;
      if (sum > most) return false;
    }
    return true;
  }

  const tileOf = (p) => Math.floor((p.y - 1) / TILE) * W + Math.floor(p.x / TILE);
  // A way as points to walk to. lane: how far beside the middle of the tiles this one walks, so nobody walks in a row.
  function way(a, b, lane = { x: 0, y: 0 }, { far = FAR, looked = LOOKED } = {}) {
    const tiles = find(tileOf(a), tileOf(b), far, looked);
    if (!tiles) return null;
    const points = tiles.map((i) => {
      const [x, y] = [(i % W) * TILE + 8, Math.floor(i / W) * TILE + 11];
      return open(x + lane.x, y + lane.y - 1) ? { x: x + lane.x, y: y + lane.y } : { x, y };
    });
    points[0] = { x: a.x, y: a.y };
    points[points.length - 1] = { x: b.x, y: b.y };
    const out = points.length > 1 ? [] : points; // on the same tile already
    let at = 0;
    while (at < points.length - 1) {
      let to = at + 1;
      let worst = cost[tiles[at]];
      let price = 0;
      for (let k = at + 1; k < Math.min(points.length, at + 12); k += 1) {
        worst = Math.max(worst, cost[tiles[k]]);
        price += (cost[tiles[k - 1]] + cost[tiles[k]]) / 2;
        if (k > at + 1 && straight(points[at], points[k], worst, price)) to = k;
      }
      out.push(points[to]);
      at = to;
    }
    return out;
  }

  // Every tile that can be walked to from here: 1. found: stop at the first tile it says yes to, and return that one.
  function reach(p, found = null) {
    const there = new Uint8Array(W * H);
    const start = tileOf(p);
    if (!cost[start]) return found ? null : there;
    const queue = new Int32Array(W * H);
    let [head, tail] = [0, 1];
    queue[0] = start;
    there[start] = 1;
    while (head < tail) {
      const tile = queue[head];
      head += 1;
      if (found?.(tile)) return tile;
      const x = tile % W;
      for (const next of [x + 1 < W ? tile + 1 : -1, x ? tile - 1 : -1, tile + W < W * H ? tile + W : -1, tile - W]) {
        if (next < 0 || there[next] || !cost[next]) continue;
        there[next] = 1;
        queue[tail] = next;
        tail += 1;
      }
    }
    return found ? null : there;
  }
  return { way, free, reach, tileOf, costAt: (x, y) => cost[Math.floor((y - 1) / TILE) * W + Math.floor(x / TILE)] ?? 0, groundAt: (x, y) => surface[Math.floor((y - 1) / TILE) * W + Math.floor(x / TILE)] };
}

// ---------------------------------------------------------------- how many, and how they move

// Out of how many tiles of street one person comes, and how many at most.
export const FOLK = { least: 12, most: 380, tilesEach: 12 };
// And how many of them are around the owner, on some three screens of a busy street.
const AROUND = { meadow: 14, sand: 14, snow: 13, neon: 34, rust: 17, harbor: 16, orbit: 11, cave: 13, rift: 9 };
export const CROWD = { meadow: 160, sand: 160, snow: 140, neon: 380, rust: 190, harbor: 185, orbit: 130, cave: 150, rift: 110 };

// How people move in each place. pace: how quick; stay: how long they stand about; float: px off the ground in the middle
// of a step, where there's little to hold them down; hover: always that much off the ground; breath: it shows in the cold.
export const MANNERS = {
  meadow: { pace: 0.95, stay: 1 },
  sand: { pace: 0.8, stay: 1.35 },
  snow: { pace: 1.15, stay: 0.7, breath: true },
  neon: { pace: 1.25, stay: 0.7 },
  rust: { pace: 1, stay: 1 },
  harbor: { pace: 0.92, stay: 1.2 },
  orbit: { pace: 0.85, stay: 1, float: 5 },
  cave: { pace: 0.9, stay: 1.1 },
  rift: { pace: 0.8, stay: 1.3, hover: 3 },
};
const BY_AGE = { child: { pace: 1.3, stay: 0.55, range: 230 }, grown: { pace: 1, stay: 1, range: 430 }, old: { pace: 0.66, stay: 1.6, range: 250 } };

// ---------------------------------------------------------------- what there is to do

// pose: as in player-art.js; tool: what's in the hands for it (TOOLS in folk-wear.js); time: seconds, from and to; rate: steps
// of the pose a second; talks: can be spoken to by a neighbour without getting up.
export const ACTS = {
  look: { time: [4, 14], talks: true },
  wait: { time: [14, 40], talks: true },
  sit: { pose: "sit", time: [16, 50], rate: 0, talks: true },
  sweep: { pose: "sweep", tool: "broom", time: [9, 20], rate: 3 },
  hoe: { pose: "work", tool: "hoe", time: [16, 40], rate: 2.2 },
  dig: { pose: "work", tool: "pick", time: [14, 34], rate: 2.4 },
  build: { pose: "work", tool: "hammer", time: [14, 34], rate: 3 },
  mend: { pose: "work", tool: "wrench", time: [10, 24], rate: 2 },
  hang: { pose: "hang", tool: "washing", time: [8, 20], rate: 1.6 },
  fish: { tool: "rod", time: [30, 90], talks: true },
  warm: { pose: "warm", time: [14, 36], rate: 1.4, talks: true },
  mourn: { pose: "bow", time: [10, 26], rate: 0.6 },
  dance: { pose: "dance", time: [10, 30], rate: 4 },
  play: { time: [5, 14], rate: 5 },
  gaze: { time: [18, 60], talks: true },
};

// How many people belong to a named place in a town of 160, and how many of them are children and old: by its kind.
const LIFE_AT = {
  market: [13, 0.08, 0.2], square: [9, 0.2, 0.12], park: [9, 0.3, 0.3], chapel: [4, 0.1, 0.4], shrine: [2, 0, 0.4], temple: [4, 0.05, 0.35], monastery: [3, 0, 0.5], graveyard: [3, 0, 0.5],
  hamlet: [7, 0.25, 0.25], farm: [4, 0.15, 0.2], orchard: [3, 0.3, 0.2], mill: [2, 0, 0.2], greenhouse: [3, 0.1, 0.2], woods: [2, 0.1, 0.2], giantshroom: [3, 0.2, 0.2],
  castle: [3, 0.3, 0.1], ruins: [2, 0.2, 0.1], stones: [3, 0.15, 0.2], idol: [3, 0.1, 0.1], pyramids: [5, 0.15, 0.1], bones: [2, 0.3, 0], oasis: [4, 0.2, 0.2], camp: [6, 0.15, 0.2],
  lake: [4, 0.2, 0.2], waterfall: [2, 0.2, 0.1], ski: [6, 0.35, 0.05], cabin: [1, 0, 1], observatory: [2, 0.1, 0.3], pass: [2, 0, 0.1], cave: [2, 0, 0], island: [1, 0, 0],
  port: [5, 0.1, 0.15], dock: [5, 0, 0.05], lighthouse: [1, 0, 1], wreck: [2, 0.5, 0], containers: [3, 0, 0], tanks: [1, 0, 0],
  holo: [6, 0.15, 0.05], arcade: [5, 0.35, 0.03], ferris: [5, 0.35, 0.1], fair: [6, 0.35, 0.1], stadium: [7, 0.2, 0.1], flats: [5, 0.3, 0.25], servers: [2, 0, 0], serverfarm: [2, 0, 0], worksite: [5, 0, 0], tramstop: [3, 0.1, 0.2],
  station: [7, 0.08, 0.12], spaceport: [6, 0.1, 0.05], landing: [3, 0.2, 0.2], solar: [2, 0, 0], crash: [1, 0, 0], dish: [2, 0, 0.2], drill: [3, 0, 0],
  mine: [4, 0, 0.1], furnace: [4, 0, 0], gantry: [3, 0, 0], scrap: [2, 0.2, 0.1], quarry: [2, 0, 0], trains: [2, 0.4, 0.1], slag: [2, 0.5, 0], digger: [3, 0, 0],
  bigcrystal: [3, 0.15, 0.1], crystals: [3, 0.15, 0.1], eye: [2, 0.1, 0.1], stairs: [3, 0.2, 0.1], mirror: [3, 0.3, 0.1], mirrors: [3, 0.3, 0.1], arch: [2, 0.1, 0.1], gate: [2, 0.1, 0.1], clock: [3, 0.1, 0.2], clockface: [3, 0.1, 0.2],
};
const ELSEWHERE = [2, 0.12, 0.16];
// Who is there because of their work: [how many of them, the job (by place, or the same everywhere)].
const GROWER = { meadow: "farmer", sand: "date farmer", snow: "woodcutter", cave: "mushroom grower", orbit: "oxygen gardener", rift: "moment gardener", any: "gardener" };
const FISHER = { meadow: "angler", sand: "angler", harbor: "fisher", snow: "ice fisher", cave: "lake fisher", rift: "star fisher", any: "angler" };
const WORK_AT = {
  farm: [2, GROWER], greenhouse: [2, GROWER], orchard: [1, GROWER], lighthouse: [1, "lighthouse keeper"], cabin: [1, "woodcutter"], mine: [3, { cave: "miner", rust: "mechanic" }], quarry: [2, { rust: "mechanic" }],
  shrine: [1, { neon: "shrine keeper" }], graveyard: [1, { neon: "shrine keeper", sand: "tomb guide" }], pyramids: [1, "tomb guide"], pass: [1, { snow: "mountain guide" }], ski: [1, "ski teacher"],
  port: [1, { harbor: "sailor", meadow: "angler", sand: "angler" }], station: [1, { rust: "train driver", neon: "train driver" }], spaceport: [1, "rocket pilot"], temple: [1, "lamp keeper"], camp: [2, "camel driver"],
  giantshroom: [1, GROWER], dock: [3, "boat builder"], furnace: [2, "stoker"], gantry: [1, "crane driver"], digger: [1, "crane driver"], containers: [2, "dock worker"], scrap: [1, { rust: "scrap dealer", neon: "repairer" }],
  dish: [1, "radio operator"], drill: [2, "geologist"], bigcrystal: [1, "crystal cutter"], crystals: [1, { cave: "crystal cutter" }], clock: [1, "clock feeder"], stairs: [1, "stair builder"], arcade: [1, "arcade owner"], worksite: [9, "monument builder"],
  mill: [1, "miller"], solar: [1, "rover mechanic"],
};
// What is done there by whoever works there.
const LABOUR = { mine: "dig", quarry: "dig", drill: "dig", dock: "build", gantry: "mend", digger: "mend", furnace: "mend", worksite: "build", scrap: "mend", solar: "mend", farm: "hoe", greenhouse: "hoe" };
const jobIn = (jobs, biome) => (typeof jobs === "string" ? jobs : jobs?.[biome] ?? jobs?.any ?? null);

// Barrels with a fire in them, for cold hands; and where people dance in the street.
const FIRES = { neon: 6, rust: 4, snow: 4, harbor: 3, cave: 3 };
const DANCE_AT = new Set(["holo", "square", "fair", "ferris"]);

// ---------------------------------------------------------------- the places

const dirTo = (dx, dy) => (Math.abs(dx) > Math.abs(dy) * 0.9 ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
const ROOM = 19; // px between two places
const inside = (box, x, y, by = 0) => x >= box.x - by && y >= box.y - by && x < box.x + box.w + by && y < box.y + box.h + by;

/**
 * Where people go. Each place: { x, y, dir (where they look there), kind, act (what can be done there), seat (how much
 * higher they are drawn: on the bench), spot (the named place it belongs to) | null, weight, taken }.
 */
function placesOf(world, router, random) {
  const { tilesW: W, tilesH: H, surface, solid } = world;
  const places = [];
  const fires = [];
  const start = world.spawn ?? world.wayout ?? { x: world.w / 2, y: world.h / 2 };
  const there = router.reach(start);
  const walkable = (x, y) => router.free(x, y - 1) && there[router.tileOf({ x, y })] === 1;
  const spots = (world.spots ?? []).filter((s) => s.w > 0 && s.h > 0);
  const spotAt = (x, y) => {
    let found = null;
    for (const spot of spots) if (inside(spot, x, y, 12) && (!found || spot.w * spot.h < found.w * found.h)) found = spot;
    return found;
  };
  // not on top of each other: nobody stands in somebody else's hat
  const cells = new Map();
  const crowded = (x, y, room) => {
    for (let cy = Math.floor(y / ROOM) - 1; cy <= Math.floor(y / ROOM) + 1; cy += 1) for (let cx = Math.floor(x / ROOM) - 1; cx <= Math.floor(x / ROOM) + 1; cx += 1) for (const at of cells.get(cy * 4096 + cx) ?? []) if (Math.abs(at.x - x) < room && Math.abs(at.y - y) < room * 0.7) return true;
    return false;
  };
  const add = (x, y, dir, kind, { act = null, seat = null, weight = 1, ground = COST[SURFACE.SITE], spot } = {}) => {
    [x, y] = [Math.round(x), Math.round(y)];
    if (!walkable(x, y) || router.costAt(x, y) >= ground || crowded(x, y, seat ? 12 : ROOM)) return null;
    const place = { x, y, dir, kind, act, seat, weight, spot: spot === undefined ? spotAt(x, y) : spot, taken: null };
    places.push(place);
    const cell = Math.floor(y / ROOM) * 4096 + Math.floor(x / ROOM);
    if (cells.has(cell)) cells.get(cell).push(place);
    else cells.set(cell, [place]);
    return place;
  };
  for (const b of world.buildings) {
    const sweeps = random() < 0.3;
    add(b.x + b.w / 2, b.y + b.h + 7, sweeps ? "down" : random() < 0.6 ? "down" : "up", "door", { act: sweeps ? "sweep" : null, weight: 0.8 });
    // the garden, or whatever a yard is called where it's sand or iron
    if (b.yard) for (let k = 0; k < 2; k += 1) add(b.yard.x + 8 + random() * (b.yard.w - 16), b.yard.y + 10 + random() * (b.yard.h - 12), random() < 0.7 ? "down" : "left", "yard", { act: k ? "play" : null, weight: 0.8 });
  }
  const waits = { station: 5, launch: 3, busstop: 3, pier: 3 };
  for (const t of world.things) {
    const many = waits[t.kind] ?? 1;
    for (let k = 0; k < many; k += 1) add(t.x + (t.w * (k + 0.5)) / many, t.y + t.h + 9 + (k % 2) * 5, waits[t.kind] ? "down" : "up", "thing", { act: waits[t.kind] ? "wait" : null, weight: waits[t.kind] ? 1.6 : 1 });
  }
  for (const { x, y } of world.stops ?? []) for (const dx of [-15, 2, 18]) add(x + dx, y + 6, "down", "stop", { act: "wait", weight: 1.4 });
  // around something big: whoever works on it stands beside it
  const atWork = (p) => {
    const spot = spotAt(p.x + p.w / 2, p.y + p.h - 8);
    if (!LABOUR[spot?.kind]) return;
    for (const [dx, dy, dir] of [[-9, p.h * 0.8, "right"], [p.w + 9, p.h * 0.8, "left"], [p.w * 0.25, p.h + 9, "right"], [p.w * 0.75, p.h + 9, "left"]]) add(p.x + dx, p.y + dy, dir, "job", { spot, weight: 2.4 });
  };
  const near = (p) => add(p.x + p.w / 2, p.y + p.h + 7, "up", "sight", { weight: 1.2 });
  let plays = 0;
  for (const p of world.props) {
    if (p.w >= 48 && p.kind !== "bigtree") atWork(p);
    if (p.kind === "stall") {
      for (const dx of [10, 38]) add(p.x + dx, p.y + p.h + 7, "up", "stall", { weight: 2.4 });
      add(p.x - 8, p.y + p.h - 3, "down", "stall", { weight: 1.4, act: "wait" });
    } else if (["fountain", "statue", "landmark"].includes(p.kind)) for (const [dx, dy, dir] of [[p.w * 0.3, p.h + 9, "up"], [-9, p.h * 0.7, "right"], [p.w + 9, p.h * 0.7, "left"]]) add(p.x + dx, p.y + dy, dir, "sight", { weight: 1.6 });
    else if (p.kind === "bench") for (const dx of [4, 20]) add(p.x + dx, p.y + p.h + 6, "down", "bench", { act: "sit", seat: { x: 0, y: -6 }, weight: 2 });
    else if (p.kind === "grave" || p.kind === "crypt" || p.kind === "wallgraves") add(p.x + p.w / 2, p.y + p.h + 6, "up", "grave", { act: "mourn", weight: 0.5 });
    else if (p.kind === "line") add(p.x + p.w / 2, p.y + p.h + 3, "up", "line", { act: "hang", weight: 0.8 });
    else if (p.kind === "bed") add(p.x + p.w / 2 + 2, p.y + p.h + 5, random() < 0.5 ? "left" : "right", "bed", { act: "hoe", weight: 0.5 });
    else if (p.kind === "play" || p.kind === "snowman") {
      plays += 1;
      if (plays <= 24) for (const dx of [-9, p.w + 9]) add(p.x + dx, p.y + p.h, dx < 0 ? "right" : "left", "play", { act: "play", weight: 1.2 });
    } else if (p.kind === "well" || p.kind === "table" || p.kind === "shrine" || p.w >= 64) near(p);
    else if (p.kind === "barrel" && fires.length < (FIRES[world.biome] ?? 0) && random() < 0.35) {
      const [x, y] = [p.x + p.w / 2, p.y + p.h];
      if (router.costAt(x, y + 7) > COST[SURFACE.GARDEN] || fires.some((f) => Math.hypot(f.x - x, f.y - y) < 260)) continue;
      const around = [[-17, 0, "right"], [17, 0, "left"], [0, 14, "up"]].map(([dx, dy, dir]) => add(x + dx, y + dy, dir, "fire", { act: "warm", weight: 3 })).filter(Boolean);
      if (around.length > 1) fires.push({ x, y });
    }
  }
  if (world.site) {
    const { x, y, w, h } = world.site;
    for (let i = 0; i < 12; i += 1) {
      add(x + (w * (i + 0.5)) / 12, y + h + 10, "up", "build", { weight: 1.2 });
      add(x - 10, y + (h * (i + 0.5)) / 12, "right", "build");
      add(x + w + 10, y + (h * (i + 0.5)) / 12, "left", "build");
    }
  }
  for (const [index, site] of (world.worksites ?? []).entries()) {
    const spot = spots.filter((s) => s.kind === "worksite").sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0] ?? { id: `worksite:${index}`, kind: "worksite", name: null, ...site };
    if (!spots.includes(spot)) spots.push(spot);
    for (let i = 0; i < 5; i += 1) {
      add(site.x + (site.w * (i + 0.5)) / 5, site.y + site.h + 9, "up", "pad", { act: "build", spot });
      add(site.x - 9, site.y + (site.h * (i + 0.5)) / 5, "right", "pad", { act: "build", spot });
      add(site.x + site.w + 9, site.y + (site.h * (i + 0.5)) / 5, "left", "pad", { act: "build", spot });
    }
  }

  // the ground itself: streets, fields, and every bank one can fish from or look over the water
  const open = [];
  const fields = [];
  const banks = [];
  const wet = (i) => surface[i] === SURFACE.WATER || (world.biome === "rift" && surface[i] === SURFACE.EDGE);
  for (let i = 0; i < surface.length; i += 1) {
    if (solid[i] || !there[i]) continue;
    const kind = surface[i];
    if (STREET.has(kind)) open.push(i);
    if (kind === SURFACE.FIELD) fields.push(i);
    if (TRAFFIC.has(kind) || i % 3) continue;
    const [x, y] = [i % W, Math.floor(i / W)];
    const dir = x + 3 < W && wet(i + 1) && wet(i + 2) ? "right" : x > 2 && wet(i - 1) && wet(i - 2) ? "left" : y + 2 < H && wet(i + W) ? "down" : y > 1 && wet(i - W) ? "up" : null;
    if (dir) banks.push([i, dir]);
  }
  const streets = open.length;
  const middle = (i, dx = 0) => [(i % W) * TILE + 8 + dx, Math.floor(i / W) * TILE + 11];
  const some = (list, many) => Array.from({ length: Math.min(many, list.length) }, () => list[Math.floor(random() * list.length)]);
  for (const i of some(open, Math.min(520, Math.max(90, streets / 12)))) add(...middle(i), ["down", "left", "right", "down"][Math.floor(random() * 4)], "open", { weight: 0.7 });
  for (const i of some(fields, 26)) add(...middle(i), random() < 0.5 ? "left" : "right", "field", { act: "hoe", ground: 10 });
  // enough of them where it's busy
  for (const hub of hubsOf(world, spots)) for (const i of some(open.filter((i) => Math.hypot((i % W) * TILE - hub.x, Math.floor(i / W) * TILE - hub.y) < 230), 9)) add(...middle(i), ["down", "left", "right"][Math.floor(random() * 3)], "open", { weight: 0.8 });
  const apart = [];
  for (const [i, dir] of some(banks, 160)) {
    const [x, y] = middle(i);
    if (apart.length >= 34 || apart.some((p) => Math.hypot(p.x - x, p.y - y) < 80)) continue;
    const shift = { right: [5, 0], left: [-5, 0], down: [0, 2], up: [0, -5] }[dir];
    const place = add(x + shift[0], y + shift[1], dir, "bank", { act: "fish", weight: 1.3 });
    if (place) apart.push(place);
  }
  // around every named place, so nobody there runs out of somewhere to go
  for (const spot of spots) {
    const want = Math.round((LIFE_AT[spot.kind] ?? ELSEWHERE)[0] * 3);
    const dances = world.biome === "neon" && DANCE_AT.has(spot.kind);
    for (let k = 0, found = 0; k < want * 6 && found < want; k += 1) {
      const [x, y] = [spot.x + random() * spot.w, spot.y + random() * spot.h];
      const step = dances && found < 7 && found % 2 === 0;
      if (add(x, y, ["down", "left", "right"][Math.floor(random() * 3)], step ? "floor" : "open", { spot, act: step ? "dance" : null, weight: step ? 2 : 0.8 })) found += 1;
    }
  }
  return { places, streets, spots, fires, there };
}

// ---------------------------------------------------------------- the town

function newPerson(town, i, seed, at, { age, job, haunts = null, range = null }) {
  const { biome, manners, random } = town;
  const who = personality(biome, i, seed, { town: town.called, age, job });
  const by = BY_AGE[age];
  const person = {
    id: `folk:${i}`, biome, ...who, ...dress(biome, who.job, seed, who), look: `${biome}:${seed}`,
    x: at.x, y: at.y, dir: at.dir, gait: newGait(), state: "stay", act: null, until: 0, since: 0, owed: 0,
    pace: (27 + random() * 17) * manners.pace * by.pace, patience: manners.stay * by.stay, lane: { x: Math.round(random() * 8 - 4), y: Math.round(random() * 4 - 2) },
    place: at, spot: at.spot, range: range ?? by.range, haunts, path: null, chat: null, social: random() * 12, hop: null, held: false,
  };
  at.taken = person.id;
  return person;
}

export function createTown(world, { count = null, voice = () => [] } = {}) {
  const random = createRandom(hashString(`${world.seed}:${world.biome}:folk`));
  const { biome } = world;
  const router = createRouter(world);
  const { places, streets, spots, fires, there } = placesOf(world, router, random);
  const wanted = count ?? (world.empty ? 5 : Math.max(FOLK.least, Math.min(CROWD[biome] ?? FOLK.most, Math.round(streets / FOLK.tilesEach))));
  const manners = MANNERS[biome] ?? MANNERS.meadow;
  const called = `${world.seed}:${biome}`;
  // people: whoever is outside; indoors: the others, who cost nothing; day: null as long as nobody says what time it is
  const town = { t: 0, frame: 0, biome, called, manners, router, places, spots, there, random, fires, people: [], indoors: [], chats: [], voice, nextMeet: 1.5, nextLook: 0, nextGather: 0.5, around: AROUND[biome] ?? 12, day: null, world };

  // nobody stands where the owner walks in
  const clear = places.filter((at) => !world.spawn || Math.hypot(at.x - world.spawn.x, at.y - world.spawn.y) > 40);
  const settle = (at, { ages = [0.13, 0.16], job = null, haunts = null, range = null } = {}) => {
    if (at.taken || town.people.length >= wanted) return null;
    const i = town.people.length;
    const seed = Math.floor(random() * 1e6);
    const roll = random();
    const age = job ? (ages[1] === 1 ? "old" : "grown") : at.kind === "play" ? "child" : roll < ages[0] ? "child" : roll > 1 - ages[1] ? "old" : "grown";
    const person = newPerson(town, i, seed, at, { age, job, haunts, range });
    begin(town, person);
    person.until = 1 + random() * (person.act ? ACTS[person.act].time[1] * 0.6 : 9);
    town.people.push(person);
    return person;
  };

  if (!world.empty) {
    // two thirds at most belong to a named place, however many of those there are
    const size = Math.min(wanted / 160, (wanted * 0.62) / Math.max(1, spots.reduce((sum, spot) => sum + (LIFE_AT[spot.kind] ?? ELSEWHERE)[0], 0)));
    const many = (n) => Math.floor(n * size + random());
    // the named places first, each with the people who belong there
    for (const spot of [...spots].sort((a, b) => hashString(`${called}:${a.id}`) - hashString(`${called}:${b.id}`))) {
      if (town.people.length > wanted * 0.7) break;
      const [often, young, old] = LIFE_AT[spot.kind] ?? ELSEWHERE;
      const here = clear.filter((at) => at.spot === spot && !at.taken);
      if (!here.length) continue;
      const alone = often === 1;
      const people = alone ? 1 : Math.max(spot.kind === "worksite" ? 3 : 1, Math.min(many(often), Math.ceil(here.length * 0.6)));
      const [workers, jobs] = WORK_AT[spot.kind] ?? [0, null];
      const labour = LABOUR[spot.kind];
      const job = jobIn(jobs, biome);
      drawn(random, here, people, (at) => at.weight).forEach((at, k) => {
        const works = Boolean(job) && k < Math.max(1, Math.min(workers, Math.ceil(people * 0.7)));
        const person = settle(at, { ages: [young, old], job: works ? job : null, range: Math.max(spot.w, spot.h) });
        if (person && works && labour && at.kind !== "bank") person.labour = labour;
      });
    }
    // those who are where their work is: in the field, by the water
    const working = (kind, share, jobs, ages) => {
      const here = clear.filter((at) => at.kind === kind && !at.taken && !LONELY.has(at.spot?.kind)); // the keeper is alone at the lighthouse
      for (const at of drawn(random, here, Math.min(Math.ceil(here.length * 0.5), many(share)), (p) => p.weight)) settle(at, { job: random() < 0.75 ? jobIn(jobs, biome) : null, ages, range: 260 });
    };
    working("field", 6, GROWER, [0, 0.2]);
    working("bank", 8, FISHER, [0.1, 0.3]);
    // and in their yards: one, two, sometimes the whole family
    const yards = clear.filter((at) => at.kind === "yard" && !at.taken && !at.spot);
    for (const at of drawn(random, yards, many(16), () => 1)) settle(at, { ages: [at.act === "play" ? 0.6 : 0.1, 0.25], range: 180 });
  }
  // everyone else is in town, and most of them where a town is busy
  const hubs = hubsOf(world, spots);
  const busy = (at) => at.weight * (0.16 + hubs.reduce((sum, hub) => sum + hub.pull * Math.exp(-Math.hypot(hub.x - at.x, hub.y - at.y) / 210), 0));
  const rest = clear.filter((at) => !at.taken && (at.spot === null || hubs.length < 3 || ["market", "square", "park"].includes(at.spot.kind)) && !["field", "bank", "bed", "yard"].includes(at.kind));
  for (const at of drawn(random, rest, wanted - town.people.length, busy)) settle(at);

  for (const p of town.people) p.haunts ??= hauntsOf(town, p);
  return town;
}
const LONELY = new Set(["lighthouse", "cabin", "worksite", "island"]);

// Where a town is busy, and how much each of these draws people.
const hubsOf = (world, spots) => [
  world.spawn && { ...world.spawn, pull: 2 },
  world.wayout && { x: world.wayout.x, y: world.wayout.y, pull: 1 },
  world.site && { x: world.site.x + world.site.w / 2, y: world.site.y + world.site.h, pull: 1.4 },
  ...(world.stops ?? []).map(({ x, y }) => ({ x, y, pull: 0.7 })),
  ...spots.filter((s) => ["market", "square", "holo", "station", "arcade"].includes(s.kind)).map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2, pull: 1 })),
].filter(Boolean);

// Everyone's own few places to go to, so the town stays as full here and as quiet there as it was.
function hauntsOf({ places, random }, p) {
  const fits = places.filter((at) => at !== p.place && Math.abs(at.x - p.x) < p.range && Math.abs(at.y - p.y) < p.range && (p.spot ? at.spot === p.spot || (!LONELY.has(p.spot.kind) && random() < 0.12) : !at.spot || random() < 0.4) && suits(p, at));
  return [...drawn(random, fits, 11, (at) => at.weight * (p.spot && at.spot === p.spot ? 3 : 1)), p.place];
}

export const findPerson = (town, id) => town?.people.find((p) => p.id === id) ?? null;

// ---------------------------------------------------------------- their day

const LEAP = 30; // minutes: more than that at once is a trip, or a game that was loaded
const DOORSTEP = 0.45; // seconds in the doorway
const AT_DOOR = new Set(["door", "into", "out"]);

// The first time somebody says what time it is: everyone gets a home, a place to work, and the night its own people.
function startDays(town) {
  town.doors = doorsOf(town.world, town.router, town.there);
  town.meet = meetingPoints(town, town.world);
  town.size = town.people.length;
  for (const p of town.people) {
    p.anchor = { x: p.place.x, y: p.place.y };
    p.base = p.place;
    p.daily = p.haunts;
    p.lives = homeNear(town, p.anchor);
    if (!onShift(p, town.biome)) continue;
    // a shift works together and lives around its works, so the streets there are full of them three times a day; a third
    // of it is inside, behind the gate
    const { works } = town.meet;
    const at = works[p.seed % Math.max(1, works.length)];
    if (!at) continue;
    p.lives.who -= 1;
    const way = town.random() * 6.3;
    const lives = homeNear(town, { x: at.x + Math.cos(way) * 420, y: at.y + Math.sin(way) * 420 });
    Object.assign(p, { works: at.spot, labour: LABOUR[at.spot.kind] ?? null, gate: p.seed % 9 < 3 ? at.door : null, lives, anchor: { x: lives.x, y: lives.y }, daily: null });
  }
  if (town.world.empty) return;
  for (const night of NIGHT[town.biome] ?? []) {
    const [job, often, , , what] = night;
    for (let many = Math.floor((often * town.size) / 160 + town.random()); many > 0; many -= 1) {
      const start = town.places[Math.floor(town.random() * town.places.length)];
      const at = placesFor(town, { age: "grown", job, anchor: start, id: `folk:${town.people.length}` }, what, true).find((place) => !place.taken) ?? town.places.find((place) => !place.taken);
      if (!at) return;
      const old = what !== "dig" && what !== "ski" && town.random() < 0.25;
      const p = newPerson(town, town.people.length, Math.floor(town.random() * 1e6), at, { age: old ? "old" : "grown", job });
      Object.assign(p, { night, anchor: { x: at.x, y: at.y }, base: null, daily: null, lives: homeNear(town, at), labour: what === "dig" ? "dig" : null });
      if (what === "asleep") Object.assign(p, { pace: p.pace * 0.6, patience: 0.2 });
      town.people.push(p);
    }
  }
}

// What the plan says now, and until when. True when it's something else than before.
function turnOver(town, p) {
  const { day, hour, clock } = town.day;
  if (p.planned !== day) Object.assign(p, { plan: planOf(p, town.biome, day), planned: day });
  const now = planAt(p.plan, hour);
  p.turn = clock + (now.until - hour) * 60;
  const what = now.what === "work" && p.gate ? "office" : now.what;
  if (what === p.what) return false;
  p.what = what;
  if (what === "office") p.office ??= p.gate ?? (p.lives && officeFor(town, p.lives));
  p.haunts = INDOORS.has(what) ? [] : asEver(p) ? p.daily : placesFor(town, p, what);
  return true;
}
// Work, and a walk through town, are where they always were.
const asEver = (p) => Boolean(p.daily) && (p.what === "work" ? !p.works : p.what === "town" && !p.spot);
const doorFor = (p) => (p.what === "office" ? p.office : INDOORS.has(p.what) ? p.lives : null) ?? null;

// Everybody at once where this hour has them. unseen: only whoever has something else to do by now, and only where the
// owner doesn't see it (when nothing may move on the screen).
function arrange(town, player, unseen = false) {
  const seen = (at) => player && Math.abs(at.x - player.x) < SEEN.x && Math.abs(at.y - player.y) < SEEN.y;
  const { clock } = town.day;
  if (!unseen) for (const chat of [...town.chats]) endChat(town, chat);
  const everyone = [...town.people, ...town.indoors];
  const moves = everyone.filter((p) => !p.held && !(unseen && (clock < p.turn || (!p.inside && seen(p)))));
  for (const p of moves) {
    if (p.place) p.place.taken = null;
    p.place = null;
  }
  for (const p of moves) {
    turnOver(town, p);
    p.inside = doorFor(p);
    if (!p.inside) {
      const free = (at) => !at.taken && !(unseen && seen(at)) && !(player && Math.hypot(at.x - player.x, at.y - player.y) < 40);
      const at = (asEver(p) && free(p.base) ? p.base : null) ?? p.haunts.find(free) ?? placesFor(town, p, "town").find(free) ?? town.places.find((place) => free(place) && suits(p, place) && Math.hypot(place.x - p.lives?.x, place.y - p.lives?.y) < 900);
      if (at) takePlace(town, p, at);
      else p.inside = p.lives;
    }
    if (p.inside) stayIn(town, p);
  }
  town.people = everyone.filter((p) => !p.inside);
  town.indoors = everyone.filter((p) => p.inside);
  town.arranged = clock;
}
function takePlace(town, p, at) {
  at.taken = p.id;
  Object.assign(p, { x: at.x, y: at.y, place: at });
  rest(town, p, 0);
  begin(town, p);
  Object.assign(p, { fall: 0, owed: 0, until: town.t + town.random() * (p.until - town.t) });
}
function stayIn(town, p) {
  if (p.place) p.place.taken = null;
  rest(town, p, 0);
  Object.assign(p, { state: "in", place: null, x: p.inside.x, y: p.inside.y, woken: false, fall: 0, owed: 0 });
}

function keepTime(town, { clock, day, hour }, { player, still }) {
  const before = town.day?.clock;
  town.day = { clock, day, hour };
  town.still = Boolean(still);
  if (before === undefined) startDays(town);
  if (before === undefined || Math.abs(clock - before) > LEAP) arrange(town, player);
  else if (still && clock - town.arranged >= LEAP) arrange(town, player, true);
}

// Whoever has something to do now comes out; not all at once through the same door.
function comeOut(town) {
  const { clock } = town.day;
  let out = false;
  for (const p of town.indoors) {
    if (clock < p.turn || atDoor(town, p.inside) > 2) continue;
    const door = p.inside;
    turnOver(town, p);
    if (doorFor(p) === door) continue; // and that's in there as well
    Object.assign(p, beforeDoor(town, p, door), { inside: null, state: "out", dir: "down", since: town.t, until: town.t + DOORSTEP, goal: door });
    town.people.push(p);
    out = true;
  }
  if (out) town.indoors = town.indoors.filter((p) => p.inside);
}
const atDoor = (town, door) => town.people.reduce((sum, p) => sum + (p.goal === door && AT_DOOR.has(p.state) ? 1 : 0), 0);
// A little to the left or the right, so two who live there don't stand in each other.
function beforeDoor(town, p, door) {
  const x = door.x + [0, -7, 7][p.seed % 3];
  return town.router.free(x, door.y - 1) ? { x, y: door.y } : { x: door.x, y: door.y };
}

const wayTo = (town, p, door) => town.router.way(p, beforeDoor(town, p, door), p.lane, HOMEWARD);
const long = (from, path) => path.reduce(([sum, last], at) => [sum + Math.hypot(at.x - last.x, at.y - last.y), at], [0, from])[0];
// Home, or into the office. No way there: then around the corner, when nobody looks.
function goIn(town, p, player) {
  let door = doorFor(p);
  let path = wayTo(town, p, door);
  if (path && p.what === "in" && !p.moved && long(p, path) > 2 * Math.hypot(door.x - p.x, door.y - p.y) + 400) {
    // next door by the bird, half a day on foot around the rocks: they move to the first house they come to, once
    p.moved = true;
    const free = new Map(town.doors.filter((d) => d !== door && d.who < d.rooms).map((d) => [town.router.tileOf(d), d]));
    const other = free.get(town.router.reach(p, (tile) => free.has(tile)));
    const shorter = other && wayTo(town, p, other);
    if (shorter && long(p, shorter) < long(p, path) * 0.8) [door, path] = [other, shorter];
    p.lives.who -= 1;
    door.who += 1;
    p.lives = door;
  }
  if (path) {
    if (p.place) p.place.taken = null;
    Object.assign(p, { fall: liftOf(town, p), state: "walk", path, goal: door, place: null, since: town.t, act: null, seat: null, waits: 0, hurry: 1.25 });
  } else if (!(player && Math.abs(p.x - player.x) < SEEN.x && Math.abs(p.y - player.y) < SEEN.y)) p.inside = door;
  else rest(town, p, 4 + town.random() * 4);
}
// A step further at the door: they stand before it, go in, and are gone.
function throughDoor(town, p) {
  if (town.t < p.until) return;
  if (p.state === "door") Object.assign(p, { state: "into", since: town.t, until: town.t + DOORSTEP });
  else if (p.state === "into") p.inside = p.goal;
  else rest(town, p, 0.2 + town.random() * 0.8);
}

/** The door the owner stands before, when there's somebody behind it; or null. */
export function doorNear(town, { x, y }) {
  if (!town?.day || !town.indoors.length) return null;
  const door = town.doors.find((d) => Math.abs(d.x - x) < 10 && y > d.y - 12 && y < d.y + 14);
  return door && town.indoors.some((p) => p.inside === door) ? door : null;
}
/** Somebody knocks: a grown-up if there's one opens and stays until the talk is over. → the person, held, or null. */
export function knock(town, id, player) {
  const [p] = town?.indoors.filter((q) => q.inside.id === id).sort((a, b) => (a.age === "child") - (b.age === "child")) ?? [];
  if (!p) return null;
  const door = p.inside;
  // in the doorway, or beside it when the owner stands there
  const spots = [[0, -5], [13, 0], [-13, 0], [0, 0]].map(([dx, dy]) => ({ x: door.x + dx, y: door.y + dy })).filter((at) => town.router.free(at.x, at.y - 1));
  const { x, y } = spots.find((s) => Math.hypot(s.x - player.x, s.y - player.y) > 11) ?? door;
  town.indoors = town.indoors.filter((q) => q !== p);
  town.people = [...town.people, p];
  Object.assign(p, { x, y, inside: null, woken: behindDoor(p, town.biome, town.day.hour) });
  return hold(town, p.id, player);
}

// ---------------------------------------------------------------- what they do

const ROUTES_A_FRAME = 1;
const MEET = 30; // px
const TALK_GAP = 17; // px between two who talk
const SEEN = { x: 330, y: 240 }; // px from the owner: whoever is further away isn't on the screen, and moves in longer steps
const EVERY = 6; // frames, for them

/**
 * One moment. now: { player: { x, y, moving, dir } | null, vehicle: { x, y, vx, vy } | null, traffic: [{ x, y, angle, speed,
 * layer }], still (nobody moves), time: { clock, day, hour } | null (as world.time) }. Returns what happened: { type: "jump", person } | { type: "meet", chat } | { type: "say",
 * person, text }.
 */
export function stepTown(town, dt, now = {}) {
  const events = [];
  const time = Math.min(0.1, Math.max(0, dt));
  town.t += time;
  town.frame += 1;
  if (now.time) keepTime(town, now.time, now);
  if (now.still) return events;
  const { player } = now;
  if (player) {
    // just come into this world, or from its other end: they've been here all along
    if (!town.centre || Math.hypot(player.x - town.centre.x, player.y - town.centre.y) > 700) for (let k = 0; k < 24 && gather(town, player, true); k += 1);
    town.centre = { x: player.x, y: player.y };
  }
  if (now.vehicle) dodge(town, now.vehicle, events);
  else if (player?.moving) giveWay(town, player);
  let routes = ROUTES_A_FRAME;
  if (town.day && town.frame % 12 === 0) comeOut(town);
  const { people } = town;
  const clock = town.day?.clock ?? -Infinity;
  let gone = false;
  for (let i = 0; i < people.length; i += 1) {
    const p = people[(i + town.frame) % people.length]; // each has the first turn once
    if (p.held) continue;
    let step = time;
    if (player && (Math.abs(p.x - player.x) > SEEN.x || Math.abs(p.y - player.y) > SEEN.y)) {
      p.owed += time;
      if ((i + town.frame + town.frame) % EVERY) continue;
      step = Math.min(0.6, p.owed);
    }
    p.owed = 0;
    if (clock >= p.turn && p.state === "walk") rest(town, p, 0); // it's time for something else, wherever they were going
    if (AT_DOOR.has(p.state)) throughDoor(town, p);
    else if (p.state === "walk") walk(town, p, step, now);
    else if (p.state === "hop" || p.state === "aside") {
      const [x, y] = [p.x + p.hop.x * step, p.y + p.hop.y * step];
      if (town.router.free(x, y - 1)) Object.assign(p, { x, y });
      if (p.state === "aside") p.gait = walkOn(p.gait, Math.hypot(p.hop.x, p.hop.y) * step, "walk");
      if (town.t >= p.until) rest(town, p, 0.8 + town.random() * 1.2);
    } else if (p.state === "come") approach(town, p, step);
    else if ((p.state === "stay" || p.state === "cheer") && (town.t >= p.until || (clock >= p.turn && p.state === "stay")) && routes > 0) {
      routes -= 1;
      setOut(town, p, player);
    }
    if (p.inside) gone = true;
  }
  if (gone) {
    const inside = people.filter((p) => p.inside);
    for (const p of inside) stayIn(town, p);
    town.indoors.push(...inside);
    town.people = people.filter((p) => !p.inside);
  }
  if (player && town.t >= town.nextLook) {
    // whoever stands about looks at the owner coming past
    town.nextLook = town.t + 0.3;
    for (const p of town.people) if (p.state === "stay" && !p.held && p.what !== "asleep" && (!p.act || p.act === "look" || p.act === "wait") && Math.abs(p.x - player.x) < 34 && Math.hypot(p.x - player.x, p.y - player.y) < 34) p.dir = dirTo(player.x - p.x, player.y - p.y);
  }
  if (player && town.t >= town.nextGather) {
    town.nextGather = town.t + 0.5;
    gather(town, player);
  }
  if (town.t >= town.nextMeet) {
    town.nextMeet = town.t + 0.45;
    meet(town, events, player);
  }
  for (const chat of [...town.chats]) converse(town, chat, events);
  return events;
}

// A town of three hundred is still a few to a street. So whoever has no place of their own is where the owner is: they come
// out of a door around the corner, never on the screen, and only as many as there are places for them.
const BOX = { x: 420, y: 290 };
const SCREEN = { x: 268, y: 178 };
function gather(town, player, unseen = false) {
  const within = (at, box) => Math.abs(at.x - player.x) < box.x && Math.abs(at.y - player.y) < box.y;
  const here = town.places.filter((at) => within(at, BOX));
  const known = town.people.reduce((sum, p) => sum + (within(p, BOX) ? 1 : 0), 0);
  // as many fewer as are out at this hour, but somebody always is
  const around = town.day ? Math.ceil(town.around * Math.min(1, town.people.length / town.size)) : town.around;
  if (known >= Math.min(around, here.length * 0.45)) return false;
  const open = here.filter((at) => !at.taken && (unseen ? Math.hypot(at.x - player.x, at.y - player.y) > 44 : !within(at, SCREEN)) && ["door", "open", "stop", "sight"].includes(at.kind));
  if (!open.length) return false;
  let from = null;
  let far = 900;
  for (const p of town.people) {
    if ((p.spot && !p.night) || p.held || p.chat || (p.state !== "stay" && p.state !== "walk")) continue;
    if (town.day && (p.goal || p.works || !["town", "work", "hub", "party", "beat", "shade"].includes(p.what))) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d > far) [from, far] = [p, d];
  }
  if (!from) return false;
  const at = open[Math.floor(town.random() * open.length)];
  if (from.place) from.place.taken = null;
  at.taken = from.id;
  Object.assign(from, { x: at.x, y: at.y, place: at, dir: at.dir });
  rest(town, from, town.random() * 2);
  from.haunts = hauntsOf(town, from);
  if (town.day) {
    // and they live around here, or they'd be on their way home all evening
    if (from.lives) from.lives.who -= 1;
    Object.assign(from, { anchor: { x: at.x, y: at.y }, base: at, daily: from.night ? null : from.haunts, lives: homeNear(town, at), office: null });
  }
  return true;
}

function rest(town, p, seconds) {
  p.fall = liftOf(town, p); // stopped in the middle of a step: down from there
  p.gait = standStill(p.gait);
  Object.assign(p, { state: "stay", until: town.t + seconds, since: town.t, path: null, goal: null, act: null, seat: null, waits: 0, hurry: 1 });
}

// Where they are now, there's something to do.
function begin(town, p) {
  const { place } = p;
  // a hammer and a spanner need something to work on; the ground is everywhere
  let act = p.labour && (!town.day || p.what === "work" || p.what === "dig") && (["job", "pad"].includes(place.kind) || (place.kind === "open" && ["dig", "hoe"].includes(p.labour))) ? p.labour : place.act;
  if (act && (act === "play" ? p.age !== "child" : p.age === "child" && !["sit", "wait", "dance"].includes(act))) act = null;
  if (act === "fish" && !/fisher|angler/.test(p.job) && hashString(`${p.id}:fish`) % 3) act = "look"; // most people only look at the water
  if (act === "sit" && town.random() < 0.08) act = null;
  if (town.day) act = byHour(town, p, act);
  const [least, most] = ACTS[act ?? "look"].time;
  p.dir = act === "gaze" ? ["up", "up", "left", "right"][p.seed % 4] : place.dir;
  Object.assign(p, { act, seat: act === "sit" ? place.seat : null, until: town.t + (least + town.random() * (most - least)) * p.patience });
}

// What nobody does in the dark, and what one does only then.
const BY_DAY = new Set(["hoe", "sweep", "hang", "play", "build"]);
function byHour(town, p, act) {
  if (p.what === "asleep") return null;
  if (p.what === "stars") return act === "sit" || act === "warm" ? act : p.job === "frog counter" ? "look" : "gaze";
  if (p.what === "party" && !act && p.age !== "child" && p.place.kind !== "door" && dancesAt(town, p.place) && town.random() < 0.55) return "dance";
  return BY_DAY.has(act) && p.what !== "work" && p.what !== "dig" && (town.day.hour < 5.5 || town.day.hour > 20.5) ? null : act;
}

function setOut(town, p, player) {
  if (town.day) {
    if (town.day.clock >= p.turn) turnOver(town, p);
    if (doorFor(p)) return goIn(town, p, player);
    if (!p.haunts.length) p.haunts = hauntsOf(town, p).filter(Boolean);
  }
  const { random } = town;
  const { haunts } = p;
  for (let k = 0; k < 5 && haunts.length; k += 1) {
    const at = haunts[Math.floor(random() * haunts.length)];
    if (at.taken || Math.hypot(at.x - p.x, at.y - p.y) < 22) continue;
    const path = town.router.way(p, at, p.lane);
    if (!path) {
      haunts.splice(haunts.indexOf(at), 1); // too far, or there's no way: not asked again
      break;
    }
    if (p.place) p.place.taken = null;
    at.taken = p.id;
    Object.assign(p, { fall: liftOf(town, p), state: "walk", path, place: at, since: town.t, act: null, seat: null, waits: 0 });
    return;
  }
  rest(town, p, 0);
  if (p.place && Math.hypot(p.place.x - p.x, p.place.y - p.y) < 6) begin(town, p); // then once more what they were doing
  else p.until = town.t + 1.5 + random() * 3;
}

// One moment towards a point; true when it's there.
function goTo(p, point, time) {
  const [dx, dy] = [point.x - p.x, point.y - p.y];
  const far = Math.hypot(dx, dy);
  const step = Math.min(far, p.pace * time);
  if (far > 0.01) {
    p.x += (dx / far) * step;
    p.y += (dy / far) * step;
    if (far > 2) p.dir = dirTo(dx, dy);
  }
  p.gait = walkOn(p.gait, step, "walk");
  return far <= step + 0.01;
}

const PATIENCE = 5; // seconds at the kerb; after that the cars wait
function walk(town, p, time, now) {
  if (now.traffic?.length && atKerb(town, p, now)) {
    if (!p.waits) p.gait = standStill(p.gait);
    p.waits += time;
    return;
  }
  // whoever has waited long enough goes all the way: it's only forgotten once they're on the road
  if (p.waits <= PATIENCE || TRAFFIC.has(town.router.groundAt(p.x, p.y))) p.waits = 0;
  if (!goTo(p, p.path[0], p.hurry > 1 ? time * p.hurry : time)) return;
  p.path.shift();
  if (p.path.length) return;
  if (p.goal) {
    // a moment for the key; nobody queues, whoever comes fourth goes straight in
    const { goal } = p;
    const crowd = atDoor(town, goal) > 2;
    rest(town, p, 0);
    Object.assign(p, { state: crowd ? "into" : "door", goal, dir: "up", until: town.t + (crowd ? DOORSTEP : 0.5 + town.random() * 0.6) });
    return;
  }
  rest(town, p, 0);
  begin(town, p);
}

// About to step onto the road while something is coming.
function atKerb(town, p, { traffic }) {
  const [dx, dy] = [p.path[0].x - p.x, p.path[0].y - p.y];
  const far = Math.hypot(dx, dy);
  if (far < 0.5 || p.waits > PATIENCE || TRAFFIC.has(town.router.groundAt(p.x, p.y))) return false;
  const [x, y] = [p.x + (dx / far) * 7, p.y + (dy / far) * 7];
  if (!TRAFFIC.has(town.router.groundAt(x, y))) return false;
  for (const v of traffic) {
    if (v.layer === "air" || v.layer === "sea" || !(v.speed > 12)) continue;
    const [ax, ay] = [x + (dx / far) * 16 - v.x, y + (dy / far) * 16 - v.y];
    if (Math.hypot(ax, ay) < 40 + v.speed * 0.8 && ax * Math.cos(v.angle) + ay * Math.sin(v.angle) > -14) return true;
  }
  return false;
}

// ---------------------------------------------------------------- two who meet

const HEAR = 560; // px from the owner: nobody hears those further away, so they only nod
const canMeet = (town, p, player) => !p.held && !p.chat && p.what !== "asleep" && (p.state === "walk" ? !p.waits : p.state === "stay" && (!p.act || ACTS[p.act].talks)) && town.t >= p.social && (!player || (Math.abs(p.x - player.x) < HEAR && Math.abs(p.y - player.y) < HEAR)) && town.router.costAt(p.x, p.y) < COST[SURFACE.GROUND] && !TRAFFIC.has(town.router.groundAt(p.x, p.y));

function meet(town, events, player) {
  const ready = town.people.filter((p) => canMeet(town, p, player)).sort((a, b) => a.x - b.x);
  for (let i = 0; i < ready.length; i += 1)
    for (let k = i + 1; k < ready.length && ready[k].x - ready[i].x <= MEET; k += 1) {
      const [a, b] = [ready[i], ready[k]];
      if (a.chat || b.chat || Math.abs(a.y - b.y) > MEET) continue;
      if (a.last === b.id && b.last === a.id) continue; // they have just spoken
      if (a.act && b.act && a.act !== "sit" && a.act !== "warm" && a.act !== "wait") continue;
      if (town.random() < 0.4) {
        a.social = town.t + 3; // a nod, no more
        continue;
      }
      startChat(town, a, b, events);
    }
}

const STAYS = ["sit", "fish", "warm"]; // they go on with it while they talk
// Can one walk straight there? They go over to each other without looking for a way.
function openLine(router, a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
  for (let i = 1; i <= steps; i += 1) if (!router.free(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps - 1)) return false;
  return true;
}
function startChat(town, a, b, events) {
  // the one who walks goes and stands beside the other
  const [comes, stays] = a.state === "walk" || (b.act && !a.act) ? [a, b] : [b, a];
  const seated = comes.act && STAYS.includes(comes.act) && STAYS.includes(stays.act) && Math.abs(comes.x - stays.x) < 34 && Math.abs(comes.y - stays.y) < 12; // side by side already
  const side = comes.x < stays.x ? -1 : 1;
  const spot = seated ? { x: comes.x, y: comes.y } : [side, -side].map((s) => ({ x: stays.x + s * TALK_GAP, y: stays.y + 1 })).find((at) => openLine(town.router, comes, at) && town.router.costAt(at.x, at.y) < COST[SURFACE.GROUND] && !TRAFFIC.has(town.router.groundAt(at.x, at.y)));
  if (!spot) return;
  const chat = { a: comes, b: stays, spot, lines: [], at: -1, until: Infinity, says: null, began: town.t };
  for (const p of [comes, stays]) {
    const { act, seat, dir } = p;
    rest(town, p, Infinity);
    Object.assign(p, { chat, state: "talk" }, STAYS.includes(act) && (p === stays || seated) ? { act, seat, dir } : null);
  }
  if (!seated) comes.state = "come";
  if (!stays.act) stays.dir = dirTo(spot.x - stays.x, 0);
  if (seated) chat.until = town.t + 0.25;
  chat.lines = town.voice(comes, stays);
  town.chats.push(chat);
  events.push({ type: "meet", chat });
}

function approach(town, p, time) {
  if (!goTo(p, p.chat.spot, time) && town.t - p.chat.began < 4) return;
  p.gait = standStill(p.gait);
  p.state = "talk";
  p.dir = dirTo(p.chat.b.x - p.x, 0);
  p.chat.until = town.t + 0.25;
}

export const lineSeconds = (text) => 1.5 + String(text).length * 0.05;

function converse(town, chat, events) {
  if (town.t < chat.until) return;
  if (chat.a.held || chat.b.held) return endChat(town, chat);
  chat.at += 1;
  const line = chat.lines[chat.at];
  if (!line) return endChat(town, chat);
  const person = line.who ? chat.b : chat.a;
  chat.says = { id: person.id, text: line.text, born: town.t };
  chat.until = town.t + lineSeconds(line.text);
  events.push({ type: "say", person, text: line.text, chat });
}

function endChat(town, chat) {
  town.chats = town.chats.filter((c) => c !== chat);
  for (const [p, other] of [[chat.a, chat.b], [chat.b, chat.a]]) {
    if (p.chat !== chat) continue;
    const social = town.t + 14 + town.random() * 30;
    if (p.state === "talk" || p.state === "come") {
      const { act, seat, dir } = p;
      rest(town, p, (act ? 6 : 0.4) + town.random() * (act ? 14 : 2.5)); // while it's still known where they were going
      if (act) Object.assign(p, { act, seat, dir });
    }
    Object.assign(p, { chat: null, last: other.id, social });
  }
}

// ---------------------------------------------------------------- the owner

const HOP = 27; // px, how far a jump goes
const ASIDE = [[1, 0], [-1, 0], [0.8, 0.6], [-0.8, 0.6], [0.8, -0.6], [-0.8, -0.6], [0, 1], [0, -1]]; // [to the side, along]: the best first
// Out of the way of something fast.
function dodge(town, { x, y, vx, vy }, events) {
  const speed = Math.hypot(vx, vy);
  if (speed < 36) return;
  const [ux, uy] = [vx / speed, vy / speed];
  const reach = 22 + speed * 0.2;
  for (const p of town.people) {
    if (p.state === "hop" || Math.abs(p.x - x) > reach + 20 || Math.abs(p.y - y) > reach + 20) continue;
    const [dx, dy] = [p.x - x, p.y - y];
    const ahead = dx * ux + dy * uy;
    const beside = dx * -uy + dy * ux;
    if (ahead < -8 || ahead > reach || Math.abs(beside) > 19) continue;
    if (p.chat) endChat(town, p.chat);
    const side = beside === 0 ? 1 : Math.sign(beside);
    const slow = town.manners.float ? 2.4 : 1; // just as far, but it takes longer to come down
    // to the side if they can, else wherever they get furthest: there may be a bench or a wall in the way
    let [hop, most] = [{ x: 0, y: 0 }, 0];
    for (const [s, on] of ASIDE) {
      const [gx, gy] = [-uy * s * side + ux * on, ux * s * side + uy * on];
      let far = 0;
      while (far < HOP && town.router.free(p.x + gx * (far + 1), p.y + gy * (far + 1) - 1)) far += 1;
      if (far > most) [hop, most] = [{ x: (gx * 120) / slow, y: (gy * 120) / slow }, far];
      if (most >= HOP) break;
    }
    Object.assign(p, { fall: liftOf(town, p), state: "hop", hop, until: town.t + 0.24 * slow, since: town.t, path: null, act: null, seat: null, held: false, dir: dirTo(-dx, -dy) });
    events.push({ type: "jump", person: p });
  }
}

// The owner walks into somebody who stands about: a step to the side, and they go through.
function giveWay(town, player) {
  for (const p of town.people) {
    const [dx, dy] = [p.x - player.x, p.y - player.y];
    if (Math.abs(dx) > 10 || Math.abs(dy) > 8 || p.state !== "stay" || p.held || (p.act && p.act !== "look" && p.act !== "wait")) continue;
    const along = player.dir === "left" || player.dir === "right";
    const side = (along ? dy : dx) < 0 ? -1 : 1;
    const hop = [side, -side].map((s) => (along ? { x: 0, y: s * 42 } : { x: s * 42, y: 0 })).find((g) => town.router.free(p.x + g.x * 0.3, p.y + g.y * 0.3 - 1));
    if (hop) Object.assign(p, { fall: liftOf(town, p), state: "aside", hop, until: town.t + 0.3, since: town.t, act: null, dir: dirTo(-dx, -dy) });
  }
}

// The owner speaks to someone: they stop, turn around and stay until it's over. Whoever sits, stays seated.
export function hold(town, id, player) {
  const p = findPerson(town, id);
  if (!p) return null;
  if (p.chat) endChat(town, p.chat);
  const { act, seat, dir } = p;
  rest(town, p, 2);
  p.held = true;
  if (act === "sit") Object.assign(p, { act, seat, dir });
  else if (player) p.dir = dirTo(player.x - p.x, player.y - p.y);
  return p;
}
export function release(town, id) {
  const p = findPerson(town, id);
  if (!p?.held) return;
  p.held = false;
  p.social = town.t + 10;
  const { act, seat } = p;
  rest(town, p, 1 + town.random() * 2);
  if (act === "sit") Object.assign(p, { act, seat, until: town.t + 5 + town.random() * 10 });
  if (!town.still || !doorFor(p)) return;
  // nothing may move: then they are simply back inside
  p.inside = doorFor(p);
  stayIn(town, p);
  town.people = town.people.filter((q) => q !== p);
  town.indoors.push(p);
}

/** How much of somebody is there, 0 to 1: less and less as they go in at a door. */
export const fadeOf = (town, p) => Math.max(0, Math.min(1, p.state === "into" ? 1 - (town.t - p.since) / DOORSTEP : p.state === "out" ? (town.t - p.since) / DOORSTEP : 1));

// A piece went in: everyone around the build sees it.
export function cheer(town, { x, y }, reach = 300, seconds = 2.2) {
  const seen = town.people.filter((p) => !p.held && p.state !== "hop" && !AT_DOOR.has(p.state) && p.what !== "asleep" && Math.hypot(p.x - x, p.y - y) < reach);
  for (const p of seen) {
    if (p.chat) endChat(town, p.chat);
    rest(town, p, seconds + town.random());
    Object.assign(p, { state: "cheer", dir: "down" });
  }
  return seen;
}

// How far off the ground someone is, in px: only where there's little to hold them down.
export function liftOf(town, p, { still = false } = {}) {
  const { float = 0, hover = 0 } = town.manners;
  if ((!float && !hover) || still) return 0;
  const since = town.t - p.since;
  if (hover) return p.act === "sit" ? 0 : hover + Math.round(Math.sin(town.t * 1.1 + (p.seed % 13)) * 1.2);
  const arc = (part) => Math.abs(Math.sin(Math.PI * part));
  let up = 0;
  if (p.state === "walk" || p.state === "come") {
    // 0 as a foot comes down; lower over the first and the last step, so nobody starts or stops in the air
    let [left, from] = [0, p];
    for (const point of p.state === "come" ? [p.chat.spot] : p.path) {
      left += Math.hypot(point.x - from.x, point.y - from.y);
      if (left > 10) break;
      from = point;
    }
    const ease = p.waits ? 0 : Math.min(1, since / 0.4, left / 10);
    up = float * ease * arc((p.gait.at - 1) / 2);
  } else if (p.state === "hop") up = float * 2.4 * arc(Math.min(1, since / Math.max(0.01, p.until - p.since)));
  else if (p.state === "cheer") up = float * 1.4 * arc(since * 0.8);
  return Math.round(Math.max(up, (p.fall ?? 0) - since * 24));
}

// What someone looks like right now, for paintCharacter: { pose, dir, step } and tool, when their hands are busy with one.
export function poseOf(town, p, { still = false } = {}) {
  const own = hashString(p.id) % 11;
  const act = p.act ? ACTS[p.act] : null;
  if (still) return { pose: act?.pose === "sit" ? "sit" : "stand", dir: p.dir, step: 0 };
  if (p.state === "door") return { pose: "stand", dir: "up", step: 0 };
  if (p.state === "into" || p.state === "out") return { pose: "walk", dir: p.dir, step: Math.floor((town.t - p.since) * 8) % 4 };
  if (p.what === "asleep" && !p.held) return { pose: "sleepwalk", dir: p.dir, step: p.state === "walk" && !p.waits ? p.gait.step : 0 };
  if (p.state === "walk" && p.waits) return { pose: "stand", dir: p.dir, step: 0 };
  if (p.state === "walk" || p.state === "come" || p.state === "aside") return { pose: "walk", dir: p.dir, step: p.gait.step };
  if (p.state === "hop") return { pose: "cheer", dir: p.dir, step: 1 };
  if (p.state === "cheer") return { pose: "cheer", dir: "down", step: Math.floor((town.t - p.since) * 6) % 4 };
  const slow = Math.floor((town.t + own) / 0.95) % 8;
  const idle = slow === 5 ? 3 : slow % 2;
  if (p.act === "sit") return { pose: "sit", dir: p.dir, step: slow === 5 ? 3 : 0 };
  if (p.act === "fish") return { pose: "stand", dir: p.dir, step: idle, tool: "rod" };
  if (p.act === "play") {
    // up in the air, then around in a circle
    const beat = Math.floor((town.t + own) * 5);
    return beat % 24 < 10 ? { pose: "cheer", dir: "down", step: beat % 4 } : { pose: "dance", dir: ["down", "right", "down", "left"][Math.floor(beat / 6) % 4], step: beat % 4 };
  }
  if (p.act === "dance") {
    const beat = Math.floor(town.t * 4) + (own % 2) * 2; // to the same music
    return { pose: "dance", dir: ["down", "right", "down", "left"][Math.floor(beat / 8 + own) % 4], step: beat % 4 };
  }
  if (act?.pose) return { pose: act.pose, dir: p.dir, step: Math.floor((town.t + own * 0.37) * act.rate) % 4, ...(act.tool && { tool: act.tool }) };
  const talks = p.chat?.says?.id === p.id && town.t - p.chat.says.born < lineSeconds(p.chat.says.text) - 0.7;
  if (talks) return { pose: "stand", dir: p.dir, step: Math.floor(town.t * 5) % 2 }; // nods along with the words
  return { pose: "stand", dir: p.dir, step: idle };
}
