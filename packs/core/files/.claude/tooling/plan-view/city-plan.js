// Loxper city: the layout. Pure and deterministic: the same plan, seed and environment always give the same city.
//
// How a city grows here (like a real one, from the middle out, never from a grid):
//   1. the project's site on its square, then the water, the rail line or the lake this environment has
//   2. the entrance square with the Gate and the road out to the other places, then the four archive buildings and the
//      depot at their own addresses
//   3. one district per milestone. A district grows its lanes one by one (each a small street or court with its
//      workshops), sets each where it fits best and joins it to the streets that are already there
//   4. parks, markets and what else the place is known for, then a few streets that close the loops
//   5. houses along every street, street furniture, trees, and wild land at the edge
// Everything a district is made of is seeded by its milestone's ID, so a plan that grows keeps the city people know.
//
// Places are counted in tiles from the site's top left corner (0, 0) until the very end, when the finished city is cut
// out and moved to the world's own corner.

import { TILE, SURFACE, THING_SIZES, LOT, SITE, PROPS, buildingSolid } from "./city-kit.js";
import { createRandom, hashString, noise } from "./world-art.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, ALLEY, BRIDGE, CROSSING, EDGE } = SURFACE;

// What a tile is taken by while the city grows. WAY: a street, stays clear. FLOOR: a square, stays open but may get
// furniture. BUILT: a building, a workshop, a sign. KEEP: open ground somebody needs (a door, a workshop's front).
const FREE = 0;
const WAY = 1;
const FLOOR = 2;
const BUILT = 3;
const WET = 4;
const KEEP = 5;
// The foot of a tree, a lamp or a bench: solid too, but its picture may hang over other furniture.
const DRESS = 6;

// The four ways to go: east, south, west, north.
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const SITE_W = SITE.w / TILE;
const SITE_H = SITE.h / TILE;
const LOT_T = LOT.w / TILE;

// ---------------------------------------------------------------- what makes each place a different town

// wander: how far a street strays from the straight way · turn: what a corner costs it · lanes: which shapes the task
// streets take · jog: lanes sway tile by tile (soft) or step aside (hard) · houses: how much of a street front is built
// up, and with what · green: trees in the open · water: the big thing the town is built around.
const STYLES = {
  meadow: {
    main: 3, side: 2, wander: 13, turn: 10, jog: "soft", lanes: { street: 4, bend: 3, court: 3 }, wide: 0.25, gaps: [1, 3], setback: [0, 0, 1, 1, 2], laneGap: 3,
    houses: 0.62, houseGap: [1, 3], kinds: { house: 7, shop: 2, hall: 0.6 }, centre: { house: 3, shop: 4, hall: 1.2, tower: 0.4 }, green: 0.3, infill: 0.02, court: PLAZA, middle: ["tree", "bigtree", "fountain"],
    water: "river", extras: ["field", "park", "market", "field", "landmark", "park", "field"], entrance: [2, 1, 0],
  },
  sand: {
    main: 3, side: 2, wander: 20, turn: 3, jog: "soft", lanes: { court: 5, bend: 3, street: 2 }, wide: 0.1, gaps: [1, 2], setback: [0, 0, 1], laneGap: 3,
    houses: 0.85, houseGap: [0, 1], kinds: { house: 8, shop: 1.5, hall: 0.4 }, centre: { house: 4, shop: 4, hall: 1, tower: 0.6 }, green: 0.07, infill: 0.22, court: PLAZA, middle: ["tree", "fountain", "tree"],
    water: "oasis", extras: ["market", "landmark", "park", "market", "ruin"], entrance: [2, 1, 3],
  },
  snow: {
    main: 3, side: 2, wander: 18, turn: 6, jog: "soft", lanes: { street: 3, bend: 4, court: 3 }, wide: 0.1, gaps: [2, 4], setback: [0, 1, 1, 2], laneGap: 4,
    houses: 0.36, houseGap: [2, 5], kinds: { house: 9, shop: 1, hall: 0.4 }, centre: { house: 4, shop: 3, hall: 1 }, green: 0.46, court: PLAZA, middle: ["bigtree", "tree", "statue"],
    water: "lake", extras: ["landmark", "park", "woods", "park", "woods"], entrance: [1, 2, 0],
  },
  neon: {
    main: 4, side: 3, wander: 3, turn: 34, jog: "hard", lanes: { street: 4, bend: 4, court: 2 }, wide: 0.5, gaps: [1, 2], setback: [0, 0, 0, 1], laneGap: 3,
    houses: 0.94, houseGap: [0, 1], kinds: { house: 3, shop: 4, tower: 3, hall: 0.7 }, centre: { shop: 3, tower: 5, hall: 1 }, green: 0.05, infill: 0.5, pavements: true, court: PLAZA, middle: ["statue", "tree", "fountain"],
    water: "canal", extras: ["market", "park", "landmark", "plaza", "market"], entrance: [2, 0, 1],
  },
  rust: {
    main: 3, side: 2, wander: 5, turn: 26, jog: "hard", lanes: { street: 5, court: 3, bend: 2 }, wide: 0.6, gaps: [1, 3], setback: [0, 1, 1], laneGap: 3,
    houses: 0.6, houseGap: [1, 3], kinds: { house: 4, shop: 2, hall: 3 }, centre: { shop: 3, hall: 4, tower: 0.6 }, green: 0.08, infill: 0.05, court: ALLEY, middle: ["statue", "crates", "tree"],
    water: "rail", extras: ["store", "pond", "landmark", "store", "park"], entrance: [2, 0, 1],
  },
  harbor: {
    main: 4, side: 2, wander: 6, turn: 22, jog: "hard", lanes: { street: 4, bend: 3, court: 3 }, wide: 0.4, gaps: [1, 2], setback: [0, 0, 1], laneGap: 3,
    houses: 0.78, houseGap: [0, 2], kinds: { house: 5, shop: 3, hall: 2 }, centre: { shop: 4, house: 2, hall: 3, tower: 0.5 }, green: 0.1, infill: 0.16, pavements: true, court: PLAZA, middle: ["fountain", "tree", "statue"],
    water: "coast", extras: ["store", "park", "store", "market", "landmark"], entrance: [2, 0, 3],
  },
  orbit: {
    main: 3, side: 2, wander: 1, turn: 44, jog: "hard", lanes: { court: 6, street: 2, bend: 2 }, wide: 0.5, gaps: [2, 3], setback: [0, 0, 1], laneGap: 4,
    houses: 0.42, houseGap: [1, 4], kinds: { house: 6, hall: 2, tower: 0.7, shop: 1 }, centre: { hall: 3, house: 3, tower: 1.5 }, green: 0.02, court: PLAZA, middle: ["fountain", "statue", "tree"],
    water: "craters", extras: ["dome", "landmark", "dome", "store", "dome"], entrance: [2, 0, 1],
  },
};

const STREET_NAMES = {
  meadow: ["Mill Street", "Bridge Road", "Orchard Lane", "Baker's Row", "Willow Way", "Miller's Lane", "Church Street", "Swan Lane", "Apple Street", "Ferry Road", "Smith's Lane", "Hay Street"],
  sand: ["Spice Street", "Well Lane", "Lantern Way", "Potter's Lane", "Palm Street", "Weaver's Row", "Caravan Road", "Copper Lane", "Fig Street", "Salt Road", "Dune Lane", "Star Alley"],
  snow: ["Pine Road", "Lift Lane", "Chimney Lane", "Sled Street", "Wolf Path", "Fir Lane", "Baker's Climb", "Ridge Road", "Ice Lane", "Woodcutter's Way", "Bell Path", "High Lane"],
  neon: ["Signal Avenue", "Canal Street", "Static Row", "Neon Lane", "Vector Street", "Night Market", "Echo Street", "Circuit Row", "Volt Street", "Pixel Lane", "Mirror Street", "Late Street"],
  rust: ["Furnace Road", "Hammer Lane", "Coal Street", "Boiler Row", "Anvil Road", "Slag Lane", "Rivet Street", "Crane Road", "Chain Lane", "Bolt Street", "Smelter Way", "Gear Lane"],
  harbor: ["Harbour Street", "Rope Lane", "Anchor Road", "Fish Street", "Sailmaker's Row", "Customs Road", "Gull Lane", "Pier Road", "Net Lane", "Lighthouse Road", "Tar Lane", "Captain's Row"],
  orbit: ["Corridor A", "Corridor B", "Ring Road", "Airlock Way", "Crater Road", "Relay Street", "Lander Road", "Corridor C", "Dust Lane", "Antenna Way", "Module Row", "Far Side Road"],
};

// ---------------------------------------------------------------- chance, always the same for the same words

function dice(...key) {
  const next = createRandom(hashString(key.join("|")));
  return {
    next,
    int: (low, high) => low + Math.floor(next() * (high - low + 1)),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    weighted(table) {
      const entries = Object.entries(table);
      let left = next() * entries.reduce((sum, [, weight]) => sum + weight, 0);
      for (const [name, weight] of entries) if ((left -= weight) < 0) return name;
      return entries[0][0];
    },
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

// Noise without hard edges: what rivers, woods and the edge of the world follow.
function smooth(x, y, scale, seed) {
  const fx = x / scale;
  const fy = y / scale;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const ease = (v) => v * v * (3 - 2 * v);
  const ax = ease(fx - ix);
  const ay = ease(fy - iy);
  const top = noise(ix, iy, seed) * (1 - ax) + noise(ix + 1, iy, seed) * ax;
  const bottom = noise(ix, iy + 1, seed) * (1 - ax) + noise(ix + 1, iy + 1, seed) * ax;
  return top * (1 - ay) + bottom * ay;
}

// ---------------------------------------------------------------- the drawing board

const FAR = 1 << 29;

class Board {
  constructor(x0, y0, w, h) {
    this.x0 = x0;
    this.y0 = y0;
    this.w = w;
    this.h = h;
    const n = w * h;
    this.surf = new Uint8Array(n);
    this.occ = new Uint8Array(n);
    this.net = new Uint8Array(n); // part of the streets that lead to the site
    this.zone = new Uint8Array(n); // whose district (index + 1)
    this.through = new Uint8Array(n); // runs on out of the city: the quay, the works' line
    this.dry = new Uint8Array(n); // the town's own ground, however far from its streets
    this.things = [];
    this.props = [];
    this.buildings = [];
    this.streets = [];
  }

  has(x, y) {
    return x >= this.x0 && y >= this.y0 && x < this.x0 + this.w && y < this.y0 + this.h;
  }

  at(x, y) {
    return (y - this.y0) * this.w + (x - this.x0);
  }

  occAt(x, y) {
    return this.has(x, y) ? this.occ[this.at(x, y)] : BUILT;
  }

  surfAt(x, y) {
    return this.has(x, y) ? this.surf[this.at(x, y)] : EDGE;
  }

  each(x, y, w, h, fn) {
    for (let yy = Math.max(y, this.y0); yy < Math.min(y + h, this.y0 + this.h); yy += 1)
      for (let xx = Math.max(x, this.x0); xx < Math.min(x + w, this.x0 + this.w); xx += 1) fn(this.at(xx, yy), xx, yy);
  }

  fill(x, y, w, h, surf, occ, net = false) {
    this.each(x, y, w, h, (i) => {
      if (surf !== null) this.surf[i] = surf;
      this.occ[i] = occ;
      if (net) this.net[i] = 1;
    });
  }

  // true when every tile of the box passes (a tile off the board never does)
  every(x, y, w, h, test) {
    if (x < this.x0 || y < this.y0 || x + w > this.x0 + this.w || y + h > this.y0 + this.h) return false;
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (!test(this.occ[this.at(xx, yy)], this.at(xx, yy))) return false;
    return true;
  }

  keep(x, y, w, h) {
    this.each(x, y, w, h, (i) => {
      if (this.occ[i] === FREE) this.occ[i] = KEEP;
    });
  }

  bounds(test = (occ) => occ !== FREE) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < this.occ.length; i += 1) {
      if (!test(this.occ[i], i)) continue;
      const x = i % this.w;
      const y = (i - x) / this.w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return x1 < x0 ? null : { x: x0 + this.x0, y: y0 + this.y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // The part of a box that's on the board.
  clip({ x, y, w, h }) {
    const x0 = Math.max(x, this.x0);
    const y0 = Math.max(y, this.y0);
    return { x: x0, y: y0, w: Math.max(0, Math.min(x + w, this.x0 + this.w) - x0), h: Math.max(0, Math.min(y + h, this.y0 + this.h) - y0) };
  }

  // Running sums over a part of the board, so "is this box empty" is four reads. hard: what needs room around it; any:
  // whatever is taken. A box that leaves the part isn't empty.
  sums(part) {
    const { x: x0, y: y0, w, h } = this.clip(part);
    const W = w + 1;
    const hard = new Int32Array(W * (h + 1));
    const any = new Int32Array(W * (h + 1));
    for (let y = 0; y < h; y += 1) {
      let rowHard = 0;
      let rowAny = 0;
      let i = this.at(x0, y0 + y);
      for (let k = (y + 1) * W + 1; k < (y + 2) * W; k += 1, i += 1) {
        const occ = this.occ[i];
        if (occ === BUILT || occ === FLOOR) rowHard += 1;
        if (occ !== FREE) rowAny += 1;
        hard[k] = hard[k - W] + rowHard;
        any[k] = any[k - W] + rowAny;
      }
    }
    const count = (table) => (x, y, bw, bh) => {
      const left = x - x0;
      const top = (y - y0) * W;
      if (left < 0 || top < 0 || left + bw > w || y - y0 + bh > h) return 1;
      return table[top + bh * W + left + bw] - table[top + left + bw] - table[top + bh * W + left] + table[top + left];
    };
    return { hard: count(hard), any: count(any) };
  }

  // How far every tile of a part of the board is from the streets that already lead to the site.
  reach(part) {
    const { x: x0, y: y0, w, h } = this.clip(part);
    const d = new Uint16Array(w * h).fill(9999);
    for (let y = 0, k = 0; y < h; y += 1) for (let x = 0, i = this.at(x0, y0 + y); x < w; x += 1, i += 1, k += 1) {
      let far = this.net[i] ? 0 : 9999;
      if (x && d[k - 1] + 1 < far) far = d[k - 1] + 1;
      if (y && d[k - w] + 1 < far) far = d[k - w] + 1;
      d[k] = far;
    }
    for (let y = h - 1, k = w * h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1, k -= 1) {
      if (x < w - 1 && d[k + 1] + 1 < d[k]) d[k] = d[k + 1] + 1;
      if (y < h - 1 && d[k + w] + 1 < d[k]) d[k] = d[k + w] + 1;
    }
    return (x, y) => (x >= x0 && y >= y0 && x < x0 + w && y < y0 + h ? d[(y - y0) * w + x - x0] : 9999);
  }
}

// ---------------------------------------------------------------- streets

// The cheapest way for a street `width` tiles wide from any of `starts` ({ x, y, dir? }, its top left tile) to the
// goal, as the list of its tiles. It strays a little, dislikes corners, gladly joins a street that's there, doesn't run
// right beside one, goes over water only straight (a bridge), and never through a building.
function findWay(board, starts, width, style, seed, { goal = null, limit = 4000 } = {}) {
  const { w: W, h: H, occ, net } = board;
  const size = W * H * 4;
  board.cost ??= new Int32Array(size).fill(FAR);
  board.from ??= new Int32Array(size);
  board.stray ??= new Uint8Array(W * H);
  const { cost, from, stray } = board;
  const touched = [];
  const buckets = [];
  let waiting = 0;
  const push = (state, value, parent) => {
    if (value >= cost[state] || value > limit) return;
    if (cost[state] === FAR) touched.push(state);
    cost[state] = value;
    from[state] = parent;
    (buckets[value] ??= []).push(state);
    waiting += 1;
  };
  const open = (x, y) => {
    if (x < 1 || y < 1 || x + width > W - 1 || y + width > H - 1) return false;
    for (let yy = y; yy < y + width; yy += 1) for (let xx = x; xx < x + width; xx += 1) if (occ[yy * W + xx] === BUILT || occ[yy * W + xx] === DRESS) return false;
    return true;
  };
  const wet = (x, y) => {
    for (let yy = y; yy < y + width; yy += 1) for (let xx = x; xx < x + width; xx += 1) if (occ[yy * W + xx] === WET) return true;
    return false;
  };
  // joined when a whole 2 × 2 patch of the network lies under it, so a tractor gets through
  const joined = (x, y) => {
    for (let yy = y; yy < y + width - 1; yy += 1) for (let xx = x; xx < x + width - 1; xx += 1) {
      const i = yy * W + xx;
      if (net[i] && net[i + 1] && net[i + W] && net[i + W + 1]) return true;
    }
    return false;
  };
  const beside = (x, y, dir) => {
    let near = 0;
    const cx = x + (width >> 1);
    const cy = y + (width >> 1);
    for (const off of [-2, -1, width, width + 1]) {
      const i = dir % 2 ? cy * W + x + off : (y + off) * W + cx;
      if (net[i]) near += 1;
    }
    return near;
  };
  for (const start of starts) {
    const x = start.x - board.x0;
    const y = start.y - board.y0;
    if (!open(x, y)) continue;
    for (const dir of start.dir === undefined ? [0, 1, 2, 3] : [start.dir]) push((y * W + x) * 4 + dir, start.cost ?? 0, -1);
  }
  let found = -1;
  for (let value = 0; value < buckets.length && waiting > 0 && found < 0; value += 1) {
    const bucket = buckets[value];
    if (!bucket) continue;
    for (let k = 0; k < bucket.length; k += 1) {
      const state = bucket[k];
      waiting -= 1;
      if (cost[state] !== value) continue;
      const dir = state & 3;
      const cell = state >> 2;
      const x = cell % W;
      const y = (cell - x) / W;
      if (goal ? goal(x + board.x0, y + board.y0, value) : joined(x, y)) {
        found = state;
        break;
      }
      const onWater = wet(x, y);
      for (let turn = 0; turn < 4; turn += 1) {
        if (turn === 2) continue;
        if (turn && onWater) continue;
        const nd = (dir + turn) % 4;
        const nx = x + DIRS[nd][0];
        const ny = y + DIRS[nd][1];
        if (!open(nx, ny)) continue;
        const at = ny * W + nx;
        if (!stray[at]) stray[at] = 1 + Math.floor(smooth(nx + board.x0, ny + board.y0, 5, seed) * 200);
        let step = 10 + Math.floor((stray[at] * style.wander) / 200);
        if (occ[at] === WAY || (occ[at] === FLOOR && net[at])) step = 6;
        else if (occ[at] === FLOOR) step = 24; // through a park or a market only when there's no other way
        else if (wet(nx, ny)) step = 24;
        else step += beside(nx, ny, nd) * 9;
        push(at * 4 + nd, value + step + (turn ? style.turn : 0), state);
      }
    }
  }
  const way = [];
  for (let state = found; state >= 0; state = from[state]) {
    const cell = state >> 2;
    const x = cell % W;
    way.push([x + board.x0, (cell - x) / W + board.y0]);
  }
  for (const state of touched) cost[state] = FAR;
  return found < 0 ? null : way.reverse();
}

// Paves a way: the street over open ground, a bridge over water; squares and other streets stay what they are.
function pave(board, way, width, surf, { walk = 0, zone = 0, kind = "side" } = {}) {
  for (const [x, y] of way) board.each(x, y, width, width, (i) => {
    const occ = board.occ[i];
    if (occ === FREE || (occ === KEEP && board.surf[i] === GROUND)) board.surf[i] = surf;
    else if (occ === WET) board.surf[i] = BRIDGE;
    else if (occ === WAY && board.surf[i] === WALK) board.surf[i] = surf;
    if (occ !== FLOOR) board.occ[i] = WAY;
    board.net[i] = 1;
    board.through[i] = 0;
    if (zone && !board.zone[i]) board.zone[i] = zone;
  });
  if (walk) for (const [x, y] of way) board.each(x - walk, y - walk, width + walk * 2, width + walk * 2, (i) => {
    if (board.occ[i] !== FREE) return;
    board.surf[i] = WALK;
    board.occ[i] = WAY;
  });
  if (way.length > 1) board.streets.push({ kind, width, way });
}

// ---------------------------------------------------------------- pieces of town, drawn on their own and then set down

// A piece: its board, the boxes that cover what it takes, and where a street can start from it.
function piece(board, mouths, extra = {}) {
  const box = board.bounds() ?? { x: 0, y: 0, w: 1, h: 1 };
  const boxes = [];
  let open = [];
  for (let y = box.y; y < box.y + box.h; y += 1) {
    const runs = [];
    for (let x = box.x; x < box.x + box.w; x += 1) {
      if (board.occAt(x, y) === FREE) continue;
      const start = x;
      while (x < box.x + box.w && board.occAt(x, y) !== FREE) x += 1;
      runs.push([start, x - start]);
    }
    const still = [];
    for (const [x, w] of runs) {
      const same = open.find((b) => b.x === x && b.w === w);
      if (same) {
        same.h += 1;
        still.push(same);
      } else {
        const fresh = { x, y, w, h: 1 };
        boxes.push(fresh);
        still.push(fresh);
      }
    }
    open = still;
  }
  boxes.sort((a, b) => b.w * b.h - a.w * a.h); // the big ones say no first
  return { board, box, boxes, mouths, ...extra };
}

// Copies a piece onto a bigger board and moves its lists along.
function setDown(board, part, ox, oy, zone = 0) {
  const from = part.board;
  const { box } = part;
  for (let y = box.y; y < box.y + box.h; y += 1) for (let x = box.x; x < box.x + box.w; x += 1) {
    const i = from.at(x, y);
    if (from.occ[i] === FREE) continue;
    const j = board.at(x + ox, y + oy);
    board.surf[j] = from.surf[i];
    board.occ[j] = from.occ[i];
    if (zone) board.zone[j] = zone;
  }
  const px = ox * TILE;
  const py = oy * TILE;
  for (const list of ["things", "props", "buildings"]) for (const item of from[list]) board[list].push({ ...item, x: item.x + px, y: item.y + py });
  for (const street of from.streets) board.streets.push({ ...street, way: street.way.map(([x, y]) => [x + ox, y + oy]) });
}

// The streets of a piece that just joined the city lead to the site from now on.
function joinNet(board, part, ox, oy) {
  const { box } = part;
  board.each(box.x + ox, box.y + oy, box.w, box.h, (i, x, y) => {
    const occ = part.board.occAt(x - ox, y - oy);
    if ((occ === WAY && part.board.surfAt(x - ox, y - oy) !== WALK) || occ === FLOOR) board.net[i] = 1;
  });
}

// Whatever `parts` can cover when their corners move over `area`, and `gap` tiles more.
function swept(parts, area, gap) {
  const x0 = Math.min(...parts.map((p) => p.box.x)) - gap;
  const y0 = Math.min(...parts.map((p) => p.box.y)) - gap;
  const x1 = Math.max(...parts.map((p) => p.box.x + p.box.w)) + gap;
  const y1 = Math.max(...parts.map((p) => p.box.y + p.box.h)) + gap;
  return { x: area.x + x0, y: area.y + y0, w: area.w + x1 - x0 + 1, h: area.h + y1 - y0 + 1 };
}

// The best free place for one of `parts` (the same thing in a few shapes): the lowest score wins; `gap` tiles stay free
// between it and what is built, one between it and a street.
function findPlace(board, parts, { score, area, gap = 3, step = 1 }) {
  const sums = board.sums(swept(parts, area, gap + 1));
  let best = null;
  let limit = Infinity;
  for (const part of parts) for (let y = area.y; y <= area.y + area.h; y += step) for (let x = area.x; x <= area.x + area.w; x += step) {
    const value = score(part, x, y, limit);
    if (!(value < limit)) continue;
    let ok = true;
    for (const b of part.boxes) {
      if (sums.hard(b.x + x - gap, b.y + y - gap, b.w + gap * 2, b.h + gap * 2) || sums.any(b.x + x - 1, b.y + y - 1, b.w + 2, b.h + 2)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    best = { part, x, y, value };
    limit = value;
  }
  return best;
}

// ---------------------------------------------------------------- things and furniture on a board (px)

const tilesOf = (kind) => ({ w: Math.ceil(THING_SIZES[kind].w / TILE), h: Math.ceil(THING_SIZES[kind].h / TILE) });

// Puts a thing with its feet at the bottom of its tiles, and keeps the row in front of it open.
function putThing(board, kind, x, y, extra = {}) {
  const size = THING_SIZES[kind];
  const { w, h } = tilesOf(kind);
  board.fill(x, y, w, h, null, BUILT);
  if (kind === "gate") board.fill(x + 1, y, 2, h, null, FLOOR);
  board.keep(x, y + h, w, 1);
  board.things.push({ kind, x: x * TILE + Math.floor((w * TILE - size.w) / 2), y: (y + h) * TILE - size.h, ...extra });
}

// The tiles a prop's foot needs.
const footOf = (kind) => ({ w: Math.ceil((PROPS[kind].solid?.w ?? 1) / TILE), h: Math.ceil((PROPS[kind].solid?.h ?? 1) / TILE) });

// Where a prop's picture goes so that its foot stands in the middle of its tiles, from (x, y) on; nudged by (dx, dy), but
// never out of them.
function propAt(kind, x, y, dx = 0, dy = 0) {
  const { h, solid } = PROPS[kind];
  if (!solid) return { x: x * TILE + dx, y: (y + 1) * TILE - h + dy };
  const foot = footOf(kind);
  const place = (from, tiles, size, nudge) => {
    const spare = tiles * TILE - size;
    return from * TILE + Math.max(0, Math.min(spare, Math.round(spare / 2) + nudge));
  };
  return { x: place(x, foot.w, solid.w, dx) - solid.x, y: place(y, foot.h, solid.h, dy) - solid.y };
}

function putProp(board, kind, x, y, d, { dx = 0, dy = 0 } = {}) {
  const at = propAt(kind, x, y, dx, dy);
  board.props.push({ kind, x: at.x, y: at.y, w: PROPS[kind].w, h: PROPS[kind].h, variant: d.int(0, 3), seed: Math.floor(d.next() * 1e6), flip: d.chance(0.5) });
}

// The tiles that a solid box blocks: those whose middle it covers, or the one it stands in when it's a small post.
export function blockedTiles(rect, fn) {
  let any = false;
  for (let ty = Math.floor(rect.y / TILE); ty * TILE + 8 < rect.y + rect.h; ty += 1) for (let tx = Math.floor(rect.x / TILE); tx * TILE + 8 < rect.x + rect.w; tx += 1) {
    if (tx * TILE + 8 < rect.x || ty * TILE + 8 < rect.y) continue;
    any = true;
    fn(tx, ty);
  }
  if (!any) fn(Math.floor((rect.x + rect.w / 2) / TILE), Math.floor((rect.y + rect.h / 2) / TILE));
}

// ---------------------------------------------------------------- a lane: one street or court with its workshops

const LANE_SPAN = 38;

// Walks a street from its mouth and sets workshops along it as it goes, until all have a place. In this view every
// front faces south, so a workshop stands north of a street that runs across, or on either side of one that runs up or
// down (its open sides and its front are what people use).
function growLane(seed, key, count, heading, style, { plain = false } = {}) {
  const own = dice(seed, key);
  const shape = plain ? "street" : count === 1 ? "bend" : own.weighted(style.lanes);
  const width = own.chance(style.wide) ? 3 : 2;
  const floor = own.chance(0.5) ? ROAD : ALLEY;
  const d = dice(seed, key, heading, plain);
  const board = new Board(-LANE_SPAN, -LANE_SPAN, LANE_SPAN * 2, LANE_SPAN * 2);
  let x = 0;
  let y = 0;
  let dir = heading;
  const way = [];
  const lots = [];
  const visit = () => {
    board.each(x, y, width, width, (i) => {
      if (board.occ[i] === FLOOR) return;
      board.occ[i] = WAY;
      board.surf[i] = floor;
    });
    way.push([x, y]);
  };
  const roadFits = (px, py) => board.every(px, py, width, width, (occ) => occ !== BUILT);
  visit();

  // the sign at its mouth: a post beside the first tiles
  const signSpots = heading % 2 ? [[-2, heading === 3 ? -1 : 1], [width, heading === 3 ? -1 : 1]] : [[heading === 0 ? 0 : width - 2, -2]];
  const [sx, sy] = d.pick(signSpots);
  board.fill(sx, sy, 2, 2, null, BUILT);
  board.keep(sx, sy + 2, 2, 1);
  const sign = { x: sx, y: sy };

  const setLot = (lx, ly) => {
    // one tile of air on every side; a workshop below another one leaves its front (KEEP) open
    if (!board.every(lx, ly, LOT_T, LOT_T, (occ) => occ === FREE) || !board.every(lx - 1, ly - 1, LOT_T + 2, LOT_T + 2, (occ) => occ !== BUILT)) return false;
    board.fill(lx, ly, LOT_T, LOT_T, SURFACE.LOT, BUILT);
    board.keep(lx, ly + LOT_T, LOT_T, 1);
    lots.push({ x: lx, y: ly });
    return true;
  };
  const forecourt = (px, py, w, h) => board.each(px, py, w, h, (i) => {
    if (board.occ[i] !== FREE && board.occ[i] !== KEEP) return;
    board.occ[i] = WAY;
    board.surf[i] = ALLEY;
  });
  // one workshop beside the street here, on the given side, set back a little or not
  const lotBeside = (side) => {
    const back = d.pick(style.setback);
    if (dir % 2) {
      const lx = side < 0 ? x - LOT_T - back : x + width + back;
      const ly = dir === 3 ? y - 2 : y + width - LOT_T;
      if (!board.every(side < 0 ? lx + LOT_T : x + width, ly, Math.max(1, back), LOT_T, (occ) => occ !== BUILT) || !setLot(lx, ly)) return false;
      if (back) forecourt(side < 0 ? lx + LOT_T : x + width, ly + 2, back, 2);
      return true;
    }
    const lx = dir === 0 ? x + width - LOT_T : x;
    const ly = y - LOT_T - back;
    if (!board.every(lx, y, LOT_T, 1, (occ) => occ === WAY || occ === FLOOR) || !setLot(lx, ly)) return false;
    if (back) forecourt(lx, ly + LOT_T, LOT_T, back);
    return true;
  };

  const inCourt = shape === "court" ? Math.min(count, d.int(2, 4)) : 0;
  let along = count - inCourt;
  const turnAt = shape === "bend" ? Math.max(1, Math.round(along * (0.3 + d.next() * 0.4))) : Infinity;
  let turned = false;
  const next = { [-1]: d.int(2, 3), 1: d.int(2, 5) };
  let sway = d.int(3, 6);
  const maxSteps = LANE_SPAN - 8;
  let courtBox = null;
  let middle = null;

  const go = () => {
    const [dx, dy] = DIRS[dir];
    if (roadFits(x + dx, y + dy)) {
      x += dx;
      y += dy;
      visit();
      return true;
    }
    for (const side of d.shuffle([-1, 1])) {
      if (!roadFits(x + dy * side, y + dx * side) || !roadFits(x + dy * side + dx, y + dx * side + dy)) continue;
      x += dy * side;
      y += dx * side;
      visit();
      return true;
    }
    return false;
  };
  const walkOn = (target) => {
    let step = 0;
    while (lots.length < target && step < maxSteps * 2) {
      step += 1;
      if (!go()) break;
      if (Math.abs(x) > maxSteps || Math.abs(y) > maxSteps) break;
      for (const side of d.shuffle([-1, 1])) {
        if (lots.length >= target || next[side] > step || (dir % 2 === 0 && side > 0)) continue;
        if (lotBeside(side)) next[side] = step + LOT_T + d.int(...style.gaps);
      }
      if (!turned && lots.length >= turnAt) {
        const ways = d.shuffle([(dir + 1) % 4, (dir + 3) % 4]).filter((nd) => {
          const [dx, dy] = DIRS[nd];
          for (let k = 1; k <= 7; k += 1) if (!roadFits(x + dx * k, y + dy * k)) return false;
          return true;
        });
        if (ways.length) {
          dir = ways[0];
          turned = true;
          next[-1] = step + d.int(2, 3);
          next[1] = step + d.int(2, 4);
        }
      } else if (!plain && step >= sway) {
        // a street is never quite straight
        const side = d.pick([-1, 1]);
        const far = style.jog === "hard" ? d.int(2, 3) : 1;
        const [dx, dy] = DIRS[dir];
        let moved = 0;
        while (moved < far && roadFits(x + dy * side, y + dx * side)) {
          x += dy * side;
          y += dx * side;
          visit();
          moved += 1;
        }
        sway = step + (style.jog === "hard" ? d.int(6, 10) : d.int(2, 5));
      }
    }
  };
  if (along) walkOn(along);
  if (inCourt) {
    // a small yard at the end of the street, its workshops around it and something in the middle
    const cw = d.int(6, 8);
    const ch = d.int(5, 7);
    for (let tries = 0; tries < 14 && !courtBox; tries += 1) {
      const shift = d.int(-1, 1);
      const cx = dir === 0 ? x + width : dir === 2 ? x - cw : x + (width >> 1) - (cw >> 1) + shift;
      const cy = dir === 1 ? y + width : dir === 3 ? y - ch : y + (width >> 1) - (ch >> 1) + shift;
      const room = dir === 3 || dir % 2 === 0 ? 5 : 0;
      if (tries >= 1 && board.every(cx - 5, cy - room, cw + 10, ch + room, (occ) => occ !== BUILT)) courtBox = { x: cx, y: cy, w: cw, h: ch };
      else if (!go()) break;
    }
    if (courtBox) {
      const c = courtBox;
      board.fill(c.x, c.y, c.w, c.h, style.court, FLOOR);
      // rounded corners: a yard, not a box
      for (const [px, py] of [[c.x, c.y], [c.x + c.w - 1, c.y], [c.x, c.y + c.h - 1], [c.x + c.w - 1, c.y + c.h - 1]]) if (d.chance(0.6) && board.every(px - 1, py - 1, 3, 3, (occ) => occ !== WAY)) board.fill(px, py, 1, 1, GROUND, FREE);
      const mx = c.x + (c.w >> 1);
      const my = c.y + (c.h >> 1);
      middle = { x: mx, y: my };
      const spots = [];
      for (let lx = c.x - 2; lx <= c.x + c.w - 2; lx += 1) spots.push([lx, c.y - LOT_T - d.pick([0, 0, 1]), "n"]);
      for (let ly = c.y - 2; ly <= c.y + c.h - LOT_T; ly += 1) spots.push([c.x - LOT_T - d.pick([0, 0, 1]), ly, "w"], [c.x + c.w + d.pick([0, 0, 1]), ly, "e"]);
      for (const [lx, ly, side] of d.shuffle(spots)) {
        if (lots.length >= count) break;
        if (!setLot(lx, ly)) continue;
        if (side === "n") forecourt(lx, ly + LOT_T, LOT_T, c.y - ly - LOT_T);
        else if (side === "w") forecourt(lx + LOT_T, ly + 2, c.x - lx - LOT_T, 2);
        else forecourt(c.x + c.w, ly + 2, lx - c.x - c.w, 2);
      }
    }
  }
  if (lots.length < count && !plain) {
    // whatever has no place yet goes further along
    along = count;
    turned = true;
    walkOn(count);
  }
  if (lots.length < count) return growLane(seed, `${key}+`, count, 3, style, { plain: true });
  const [dx, dy] = DIRS[dir];
  if (!courtBox) for (let k = d.int(0, 2); k > 0 && roadFits(x + dx, y + dy); k -= 1) {
    x += dx;
    y += dy;
    visit();
  }
  if (middle) {
    const kind = d.pick(style.middle.filter((k) => footOf(k).w <= 2 && footOf(k).h === 1));
    const foot = footOf(kind);
    board.fill(middle.x, middle.y, foot.w, foot.h, null, BUILT);
    putProp(board, kind, middle.x, middle.y, d);
  }
  // the yard may have taken the open row before a sign or a workshop: it stays open
  board.keep(sx, sy + 2, 2, 1);
  for (const lot of lots) board.keep(lot.x, lot.y + LOT_T, LOT_T, 1);
  board.streets.push({ kind: "lane", width, way });
  return piece(board, [{ x: 0, y: 0 }], { width, lots, sign, tail: courtBox ? null : { x, y, dir }, floor });
}

// ---------------------------------------------------------------- a district: one milestone's quarter

const byWaveThenId = (a, b) => (a.wave ?? 1) - (b.wave ?? 1) || String(a.id).localeCompare(String(b.id), "en", { numeric: true });

// A long lane is cut into streets of a handful of workshops; a street's length never changes when the lane gets more.
function streetsOf(seed, lane, count) {
  const d = dice(seed, lane.key, "streets");
  const out = [];
  let from = 0;
  while (from < count) {
    const size = d.int(4, 7);
    const rest = count - from - size;
    const take = rest > 0 && rest < 2 ? size + rest : Math.min(size, count - from);
    out.push({ key: out.length ? `${lane.key}#${out.length + 1}` : lane.key, from, count: take });
    from += take;
  }
  return out;
}

// side: where the rest of the city is, seen from here; the way in is on that side.
function growDistrict(seed, milestone, side, style) {
  const d = dice(seed, milestone.id);
  const inward = (side + 2) % 4;
  const [ix, iy] = DIRS[inward];
  const jobs = [];
  for (const lane of milestone.lanes) {
    const tasks = [...lane.tasks].sort(byWaveThenId);
    const planned = milestone.staked ? lane.plots : tasks.length;
    for (const street of streetsOf(seed, lane, planned)) {
      const part = tasks.slice(street.from, street.from + street.count);
      jobs.push({ ...street, lane, tasks: part, wave: part.length ? part.reduce((sum, t) => sum + (t.wave ?? 1), 0) / part.length : 1 });
    }
  }
  const total = jobs.reduce((sum, job) => sum + job.count, 0);
  const half = Math.ceil(26 + Math.sqrt(total) * 11);
  const board = new Board(-half, -half, half * 2, half * 2);

  // the street in, with the district's sign beside it
  const width = 3;
  const length = d.int(5, 8);
  const way = [];
  for (let k = 0; k <= length; k += 1) way.push([ix * k, iy * k]);
  pave(board, way, width, ROAD, { kind: "side" });
  const signAt = inward === 3 ? [d.pick([-3, width]), -1] : inward === 1 ? [d.pick([-3, width]), 1] : [inward === 0 ? 1 : -1, -3];
  putThing(board, "yardsign", ...signAt);
  const pattern = d.pick(["square", "street", "street", "square", "fan"]);
  const [ex, ey] = way.at(-1);
  if (pattern === "square" && !milestone.staked) {
    // a small square of its own, a little off the street's line
    const w = d.int(7, 9);
    const h = d.int(6, 7);
    const off = d.int(-2, 2);
    const qx = inward === 0 ? ex + width : inward === 2 ? ex - w : ex + 1 - (w >> 1) + off;
    const qy = inward === 1 ? ey + width : inward === 3 ? ey - h : ey + 1 - (h >> 1) + off;
    board.fill(qx, qy, w, h, PLAZA, FLOOR, true);
    const cx = qx + (w >> 1) - 1;
    const cy = qy + (h >> 1);
    const kind = d.pick(["fountain", "bigtree", "statue"]);
    const foot = footOf(kind);
    const [fx, fy] = kind === "fountain" ? [cx - 1, cy - 1] : [cx, cy];
    board.fill(fx, fy, foot.w, foot.h, null, BUILT);
    putProp(board, kind, fx, fy, d);
  }

  const lots = [];
  const lanes = new Map();
  const tails = [];
  jobs.sort((a, b) => a.wave - b.wave);
  for (const job of jobs) {
    const headings = [inward, (inward + 1) % 4, (inward + 3) % 4];
    const parts = headings.map((heading) => growLane(seed, job.key, job.count, heading, style));
    const box = board.bounds();
    const area = { x: box.x - 24, y: box.y - 24, w: box.w + 48, h: box.h + 48 };
    const near = board.reach(swept(parts, area, 1));
    const twist = hashString(`${seed}|${job.key}|place`);
    const across = pattern === "street" ? 0.35 : pattern === "fan" ? 0.1 : 0.2;
    const spot = findPlace(board, parts, {
      area,
      gap: style.laneGap,
      score(part, x, y) {
        const b = part.box;
        // nothing stands before the way in
        const front = inward === 0 ? b.x + x : inward === 1 ? b.y + y : inward === 2 ? width - (b.x + b.w + x) : width - (b.y + b.h + y);
        if (front < 1) return Infinity;
        const cx = b.x + x + b.w / 2;
        const cy = b.y + y + b.h / 2;
        const deep = Math.abs(ix ? cx : cy * 1.2);
        const aside = Math.abs(ix ? cy * 1.2 : cx);
        // a quarter, not a string of streets: how much longer and wider it gets counts
        const wide = Math.max(box.x + box.w, b.x + x + b.w) - Math.min(box.x, b.x + x);
        const high = Math.max(box.y + box.h, b.y + y + b.h) - Math.min(box.y, b.y + y);
        return near(x, y) * 1.1 + deep * 0.3 + aside * across + Math.max(wide, high * 1.4) * 0.8 + (wide * high) * 0.022 + noise(x >> 1, y >> 1, twist) * 4;
      },
    });
    if (!spot) continue; // cannot happen: the board is bigger than all lanes together (the tests watch it)
    const { part, x, y } = spot;
    for (const street of part.board.streets) street.laneKey = job.lane.key;
    setDown(board, part, x, y);
    const link = findWay(board, part.mouths.map((m) => ({ x: m.x + x, y: m.y + y })), part.width, style, hashString(`${seed}|roads`) & 0xffff);
    if (link) pave(board, link, part.width, part.floor, { kind: "side" });
    joinNet(board, part, x, y);
    part.lots.forEach((lot, row) => lots.push({ taskId: job.tasks[row]?.id ?? null, wave: job.tasks[row]?.wave ?? 1, laneKey: job.lane.key, lane: job.lane.id, x: lot.x + x, y: lot.y + y, row: job.from + row }));
    if (!lanes.has(job.lane.key)) lanes.set(job.lane.key, []);
    lanes.get(job.lane.key).push({ id: job.lane.id, box: { x: part.box.x + x, y: part.box.y + y, w: part.box.w, h: part.box.h }, sign: { x: part.sign.x + x, y: part.sign.y + y } });
    if (part.tail) tails.push({ x: part.tail.x + x, y: part.tail.y + y, dir: part.tail.dir, width: part.width });
  }
  return piece(board, [{ x: 0, y: 0, dir: side }], { lots, lanes, tails, width, sign: { x: signAt[0], y: signAt[1] } });
}


// ---------------------------------------------------------------- the pieces every city has

// A patch with an uneven rim: a green, a pond, a clearing.
function blob(board, cx, cy, rx, ry, surf, occ, seed, rough = 0.35) {
  board.each(Math.floor(cx - rx * 1.4), Math.floor(cy - ry * 1.4), Math.ceil(rx * 2.8) + 1, Math.ceil(ry * 2.8) + 1, (i, x, y) => {
    const dx = (x + 0.5 - cx) / rx;
    const dy = (y + 0.5 - cy) / ry;
    // the middle always stays: a very ragged one could come out empty
    if (Math.hypot(dx, dy) > Math.max(0.4, 1 - rough / 2 + (smooth(x + 40, y + 40, 3.2, seed) - 0.5) * rough * 2)) return;
    board.surf[i] = surf;
    board.occ[i] = occ;
  });
}

// The entrance square. The Gate, Sveta's stand, the notice board, the plan table, the checkpoint and the dock stand
// around it as they'd stand on a real one: each its own way, none in a row. `strip` is the open way across it.
const ENTRANCES = {
  // arriving from the west (from the east it's the same, mirrored)
  side: (d) => ({
    w: 21, h: 14,
    floor: [[1, 0, 17, 13], [0, 3, 21, 8], [4, 10, 12, 4]],
    things: [["gate", 1, 0], ["stand", d.int(8, 9), d.int(0, 1)], ["board", d.int(14, 15), d.int(-1, 0)], ["plantable", d.int(1, 2), 9], ["dock", d.int(6, 7), d.int(9, 10)], ["checkpoint", d.int(15, 16), d.int(8, 9)]],
    strip: { x: 1, y: 5, w: 18, h: 3 }, bike: { x: 5, y: 2 },
  }),
  // arriving from the south, through the arch
  south: (d) => ({
    w: 21, h: 15,
    floor: [[1, 1, 19, 10], [0, 4, 21, 6], [6, 9, 9, 6]],
    things: [["gate", 8, 11], ["stand", d.int(3, 4), 1], ["board", d.int(9, 10), d.int(-1, 0)], ["plantable", d.int(16, 17), d.int(2, 3)], ["dock", d.int(0, 1), 9], ["checkpoint", d.int(15, 16), d.int(8, 9)]],
    strip: { x: 2, y: 5, w: 17, h: 3 }, bike: { x: 13, y: 10 },
  }),
  // arriving from the north
  north: (d) => ({
    w: 21, h: 14,
    floor: [[2, 0, 17, 12], [0, 3, 21, 7], [5, 9, 11, 5]],
    things: [["gate", 8, 0], ["stand", d.int(2, 3), 1], ["board", d.int(15, 16), d.int(0, 1)], ["plantable", d.int(1, 2), 9], ["dock", d.int(6, 8), d.int(9, 10)], ["checkpoint", d.int(16, 17), d.int(8, 9)]],
    strip: { x: 2, y: 5, w: 17, h: 3 }, bike: { x: 13, y: 2 },
  }),
};

function entrancePiece(seed, side, visit = false) {
  const d = dice(seed, "entrance");
  const plan = ENTRANCES[side % 2 ? (side === 1 ? "south" : "north") : "side"](d);
  const mirror = side === 0 || (side % 2 === 1 && d.chance(0.5));
  const flip = (x, w) => (mirror ? plan.w - x - w : x);
  const board = new Board(-4, -4, plan.w + 8, plan.h + 8);
  for (const [x, y, w, h] of plan.floor) board.fill(flip(x, w), y, w, h, PLAZA, FLOOR);
  // on a visit nobody of the crew is here: the Gate only
  for (const [kind, x, y] of plan.things) if (!visit || kind === "gate") putThing(board, kind, flip(x, tilesOf(kind).w), y);
  const strip = { ...plan.strip, x: flip(plan.strip.x, plan.strip.w) };
  board.each(strip.x, strip.y, strip.w, strip.h, (i) => (board.occ[i] = KEEP));
  const gate = board.things[0];
  // the way from the arch to the strip stays open too
  const gx = Math.floor(gate.x / TILE) + 1;
  const gy = Math.floor(gate.y / TILE) + 3;
  for (let y = Math.min(gy, strip.y); y <= Math.max(gy, strip.y); y += 1) board.fill(gx, y, 2, 1, null, KEEP);
  const bike = { x: flip(plan.bike.x, 2), y: plan.bike.y };
  board.fill(bike.x, bike.y, 2, 2, null, KEEP);
  const mouths = [];
  if (side !== 2) mouths.push({ x: 0, y: 5, dir: 2 });
  if (side !== 0) mouths.push({ x: plan.w - 3, y: 5, dir: 0 });
  if (side !== 3) mouths.push({ x: 11 - (side === 0 ? 2 : 0), y: 0, dir: 3, cost: 25 });
  return piece(board, mouths, { strip, bike, w: plan.w, h: plan.h, arch: gx });
}

// An archive building or the depot, with the ground in front of it.
function civicPiece(kind, seed) {
  const d = dice(seed, kind);
  const { w, h } = tilesOf(kind);
  const board = new Board(-8, -8, 28, 28);
  const deep = { charter: 5, works: 4, vault: 3, cornerstone: 3, depot: 4 }[kind];
  const goods = kind === "works" || kind === "depot"; // crates and a barrel beside it
  const left = d.int(0, 2) + (goods ? 2 : 0);
  const right = d.int(0, 2);
  const floor = goods ? ALLEY : PLAZA;
  if (kind === "cornerstone") blob(board, w / 2, h + 0.5, 5.4, 4.6, PARK, FLOOR, hashString(seed + kind), 0.3);
  board.fill(-left, h, w + left + right, deep - 1, floor, FLOOR);
  board.fill(d.int(0, 1), h, w - 1, deep, floor, FLOOR);
  putThing(board, kind, 0, 0);
  board.each(0, h, w, 2, (i) => (board.occ[i] = KEEP));
  if (kind === "charter") dress(board, "statue", d.pick([-left, w + right - 2]), h + 2, d);
  if (goods) {
    dress(board, "crates", -left, h, d);
    dress(board, "barrel", w + right - 1, h, d);
  }
  if (kind === "vault") for (const x of [-1, w]) dress(board, "lamp", x, h, d);
  if (kind === "cornerstone") for (const x of [-2, w + 1]) dress(board, "tree", x, h + d.int(0, 1), d);
  const y = h + deep - 2;
  return piece(board, [{ x: 0, y, dir: 1 }, { x: w - 2, y, dir: 1 }, { x: -left, y: h + 1, dir: 2, cost: 6 }, { x: w + right - 2, y: h + 1, dir: 0, cost: 6 }]);
}

// The other places a town has. Each is drawn on its own board around (0, 0).
const PLACES = {
  park(board, d, style, seed) {
    const rx = d.int(4, 6);
    const ry = d.int(3, 5);
    blob(board, 0, 0, rx + 0.5, ry + 0.5, PARK, FLOOR, seed);
    const heart = d.pick(["fountain", "pond", "bigtree", "statue"]);
    if (heart === "pond") blob(board, 0, 0, 2.6, 1.9, WATER, WET, seed + 5, 0.2);
    else if (heart === "fountain") dress(board, "fountain", -2, -1, d);
    else dress(board, heart, 0, 0, d);
    scatter(board, d, d.int(4, 7), ["tree", "tree", "bench", "bush", "flowers", "flowers", "lamp"], { apart: 2 });
  },
  woods(board, d, style, seed) {
    blob(board, 0, 0, d.int(4, 7), d.int(3, 5), PARK, FLOOR, seed, 0.5);
    scatter(board, d, 16, ["tree", "bigtree", "tree", "rock", "bush"], { apart: 1 });
  },
  market(board, d, style) {
    const w = d.int(9, 12);
    const h = d.int(8, 10);
    board.fill(-(w >> 1), -(h >> 1), w, h, PLAZA, FLOOR);
    board.fill(-(w >> 1) + d.int(1, 3), -(h >> 1) - 1, w - 5, h + 2, PLAZA, FLOOR);
    const rows = d.shuffle([[-(w >> 1), -(h >> 1) + 1], [-(w >> 1) + 5, -(h >> 1)], [(w >> 1) - 4, 1], [-(w >> 1) + d.int(0, 1), (h >> 1) - 3]]);
    for (const [x, y] of rows.slice(0, d.int(3, 4))) dress(board, "stall", x, y + 1, d, { dx: d.int(-3, 3) });
    scatter(board, d, d.int(3, 5), ["crate", "barrel", "planter", "lamp", "crate"], { apart: 2 });
  },
  plaza(board, d, style, seed) {
    blob(board, 0, 0, d.int(5, 6), d.int(4, 5), PLAZA, FLOOR, seed, 0.2);
    dress(board, d.pick(["fountain", "statue"]), -1, -1, d);
    scatter(board, d, 5, ["bench", "lamp", "planter", "tree"], { apart: 2 });
  },
  landmark(board, d, style, seed) {
    blob(board, 0, 1, 4.6, 4.2, PARK, FLOOR, seed, 0.3);
    board.fill(-2, -4, 4, 6, null, BUILT);
    const at = { x: -2 * TILE, y: 2 * TILE - PROPS.landmark.h };
    board.props.push({ kind: "landmark", ...at, w: PROPS.landmark.w, h: PROPS.landmark.h, variant: d.int(0, 3), seed: d.int(0, 1e6), flip: false });
    scatter(board, d, 4, ["bush", "flowers", "rock", "bench"], { apart: 2 });
  },
  // a tilled field with its fence: what a town by a river ends in
  field(board, d) {
    const w = d.int(8, 13);
    const h = d.int(5, 8);
    board.fill(0, 0, w, h, SURFACE.LOT, FLOOR);
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 1) if (d.chance(0.86)) board.props.push(prop("flowers", x * TILE + d.int(-1, 1), y * TILE + d.int(0, 6), d));
    const gap = d.int(2, w - 5);
    for (let x = 0; x < w; x += 1) {
      dress(board, "fence", x, 0, d, { over: true });
      if (x < gap || x > gap + 2) dress(board, "fence", x, h - 1, d, { over: true });
    }
    for (let y = 1; y < h - 1; y += 1) for (const x of [0, w - 1]) if (d.chance(0.93)) dress(board, "fencev", x, y, d, { over: true });
    return [{ x: gap, y: h - 2, dir: 1 }];
  },
  // stacks of goods in the open: containers, pipes, supply crates
  store(board, d) {
    const w = d.int(8, 11);
    const h = d.int(6, 8);
    board.fill(0, 0, w, h, ALLEY, FLOOR);
    for (let y = 1; y < h - 2; y += 3) for (let x = d.int(0, 1); x < w - 2; x += d.int(2, 4)) if (d.chance(0.8)) dress(board, "crates", x, y, d, { dy: d.int(-6, 6) });
    for (let x = 0; x < w; x += 1) if (d.chance(0.8)) dress(board, "fence", x, 0, d);
    scatter(board, d, 4, ["barrel", "crate", "barrel", "bollard"], { apart: 1 });
    return [{ x: d.int(1, w - 3), y: h - 2, dir: 1 }];
  },
  pond(board, d, style, seed) {
    blob(board, 0, 0, d.int(5, 7), d.int(4, 5), PARK, FLOOR, seed, 0.3);
    blob(board, 0, 0, d.int(3, 5) - 0.4, 2.6, WATER, WET, seed + 3, 0.3);
    scatter(board, d, 5, ["rock", "barrel", "bush", "tree"], { apart: 2 });
  },
  ruin(board, d, style, seed) {
    blob(board, 0, 0, 5, 4, PLAZA, FLOOR, seed, 0.7);
    scatter(board, d, 9, ["rock", "rock", "statue", "rock", "bush"], { apart: 1 });
  },
  // the pool the town grew around: palms at the water, a paved ring, the first stalls
  oasis(board, d, style, seed) {
    blob(board, 0, 0, 9, 7, PLAZA, FLOOR, seed, 0.25);
    blob(board, 0, 0, 6, 4.4, PARK, FLOOR, seed + 1, 0.3);
    blob(board, 0, 0, 4.4, 2.8, WATER, WET, seed + 2, 0.35);
    for (const [x, y] of d.shuffle([[-8, -4], [5, -4], [-8, 3], [5, 3], [-2, 5]]).slice(0, 3)) dress(board, "stall", x, y, d, { dx: d.int(-3, 3) });
    scatter(board, d, 9, ["tree", "tree", "bigtree", "bush", "bench", "tree"], { apart: 1 });
  },
  // frozen from November to April
  lake(board, d, style, seed) {
    const rx = d.int(8, 10);
    blob(board, 0, 0, rx + 2.2, 7.6, PARK, FLOOR, seed, 0.25);
    blob(board, 0, 0, rx, 5.2, WATER, WET, seed, 0.4);
    scatter(board, d, 9, ["tree", "bench", "rock", "tree", "bush"], { apart: 2 });
  },
  crater(board, d, style, seed) {
    const r = d.pick([2.6, 3.4, 4.4]);
    blob(board, 0.5, 0.5, r * 1.15, r, WATER, WET, seed, 0.12);
    for (let k = 0; k < 7; k += 1) {
      const a = d.next() * Math.PI * 2;
      dress(board, "rock", Math.round(Math.cos(a) * (r * 1.15 + 1.4)), Math.round(Math.sin(a) * (r + 1.4)), d, { dx: d.int(-3, 3), dy: d.int(-3, 3) });
    }
    return [];
  },
  // a round garden under glass
  dome(board, d) {
    const r = d.pick([4.2, 5.2, 5.2, 6.2]);
    blob(board, 0.5, 0.5, r + 1.2, r + 1.2, WALK, FLOOR, 1, 0);
    blob(board, 0.5, 0.5, r, r, PARK, FLOOR, 1, 0);
    dress(board, d.pick(["bigtree", "fountain"]), -1, -1, d);
    scatter(board, d, d.int(5, 8), ["tree", "bush", "flowers", "bench", "tree"], { apart: 2 });
  },
};

const prop = (kind, x, y, d) => ({ kind, x, y, w: PROPS[kind].w, h: PROPS[kind].h, variant: d.int(0, 3), seed: d.int(0, 1e6), flip: d.chance(0.5) });

// Sets a piece of furniture with its foot on tile (x, y) if the tiles it needs are open there.
function dress(board, kind, x, y, d, { dx = 0, dy = 0, over = false } = {}) {
  const { w, h } = footOf(kind);
  if (!board.every(x, y, w, h, (occ) => occ === FREE || occ === FLOOR || (over && occ === KEEP))) return false;
  if (PROPS[kind].solid) board.fill(x, y, w, h, null, DRESS);
  putProp(board, kind, x, y, d, { dx, dy });
  return true;
}

// The tiles a prop's picture covers (a little less: a leaf over the edge is fine).
function covers(board, kind, x, y, test, inset = 5) {
  const at = propAt(kind, x, y);
  const { w, h } = PROPS[kind];
  const x0 = Math.floor((at.x + inset) / TILE);
  const y0 = Math.floor((at.y + inset) / TILE);
  const x1 = Math.floor((at.x + w - 1 - inset) / TILE);
  const y1 = Math.floor((at.y + h - 1 - Math.min(3, inset)) / TILE);
  return board.every(x0, y0, x1 - x0 + 1, y1 - y0 + 1, test);
}
const HIDES_NOTHING = (occ) => occ !== BUILT && occ !== KEEP;

// Furniture here and there on the open floor of a place, never two on the same spot, never in a tight row.
function scatter(board, d, count, kinds, { apart = 2 } = {}) {
  const spots = [];
  const box = board.bounds();
  board.each(box.x, box.y, box.w, box.h, (i, x, y) => {
    if (board.occ[i] === FLOOR) spots.push([x, y]);
  });
  let left = count;
  for (const [x, y] of d.shuffle(spots)) {
    if (!left) return;
    const kind = d.pick(kinds);
    const foot = footOf(kind);
    if (!board.every(x - apart, y - apart, foot.w + apart * 2, foot.h + apart * 2, (occ) => occ !== DRESS && occ !== BUILT) || !covers(board, kind, x, y, HIDES_NOTHING)) continue;
    if (dress(board, kind, x, y, d, { dx: d.int(-2, 2), dy: d.int(-2, 2) })) left -= 1;
  }
}

function placePiece(name, seed, key, style) {
  const d = dice(seed, name, key);
  const board = new Board(-18, -18, 36, 36);
  const mouths = PLACES[name](board, d, style, hashString(`${seed}|${name}|${key}`) & 0xffff);
  if (mouths) return piece(board, mouths);
  // from any side: the last two open tiles that way
  const out = [];
  for (let dir = 0; dir < 4; dir += 1) {
    const [dx, dy] = DIRS[dir];
    for (let k = 16; k > 0; k -= 1) {
      const x = dx * k + (dx > 0 ? -1 : 0);
      const y = dy * k + (dy > 0 ? -1 : 0);
      if (!board.every(x, y, 2, 2, (occ) => occ === FLOOR)) continue;
      out.push({ x, y, dir });
      break;
    }
  }
  return piece(board, out);
}

// ---------------------------------------------------------------- the water, the line, the coast

function layWater(board, kind, seed, square, entrance, towards) {
  const d = dice(seed, "water");
  const s = hashString(`${seed}|water`) & 0xffff;
  // The river and the canal pass between the site and a district, so there's a bridge to cross; the sea and the line lie
  // where nothing else wants to be. Never on the side the visitor comes from.
  const free = [0, 1, 2, 3].filter((x) => x !== entrance);
  const between = free.filter((x) => towards.includes(x));
  const open = free.filter((x) => !towards.slice(0, 2).includes(x) && !(kind === "coast" && x === 3));
  const side = ["river", "canal", "rail"].includes(kind) && between.length ? (between.includes(towards[0]) && d.chance(0.65) ? towards[0] : d.pick(between)) : d.pick(open.length ? open : free);
  const upright = side % 2 === 0;
  const sign = side === 0 || side === 1 ? 1 : -1;
  const edge = side === 0 ? square.x + square.w : side === 1 ? square.y + square.h : side === 2 ? square.x : square.y;
  const across = (offset) => edge + sign * offset;
  // always walked from the same far end: a bigger city sees more of the same river
  const from = -300;
  const to = 330;
  const set = (t, c, surf, occ) => {
    const x = upright ? c : t;
    const y = upright ? t : c;
    if (!board.has(x, y)) return;
    const i = board.at(x, y);
    if (board.occ[i] !== FREE && !(occ === WET && board.surf[i] === WALK)) return;
    board.surf[i] = surf;
    board.occ[i] = occ;
    if (occ === WAY) board.through[i] = 1;
  };
  if (kind === "river") {
    const width = d.int(4, 5);
    const base = d.int(5, 7);
    const phase = d.next() * 6;
    for (let t = from; t < to; t += 1) {
      const c = across(base + Math.sin(t / 11 + phase) * 2 + (smooth(t, 3, 17, s) - 0.5) * 7);
      const w = width + Math.round((smooth(t, 90, 8, s) - 0.5) * 2.4);
      for (let k = 0; k < w; k += 1) set(t, Math.round(c) + k * sign, WATER, WET);
    }
  }
  if (kind === "canal") {
    // straight pieces that step aside, a quay on both sides
    let c = d.int(4, 7);
    let until = from + d.int(14, 30);
    for (let t = from; t < to; t += 1) {
      let reach = [c, c];
      if (t >= until) {
        const step = d.pick([-1, 1]) * d.int(4, 7);
        const nextC = Math.max(3, Math.min(17, c + step));
        reach = [Math.min(c, nextC), Math.max(c, nextC)];
        c = nextC;
        until = t + d.int(18, 34);
        // the corner is as wide as the canal itself
        for (let back = 0; back < 3; back += 1) for (let k = reach[0]; k < reach[1] + 3; k += 1) set(t - back, across(k), WATER, WET);
      }
      for (let k = reach[0]; k < reach[1] + 3; k += 1) set(t, across(k), WATER, WET);
    }
    const quay = [];
    for (let i = 0; i < board.occ.length; i += 1) if (board.occ[i] === FREE) {
      const x = (i % board.w) + board.x0;
      const y = Math.floor(i / board.w) + board.y0;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => board.occAt(x + dx, y + dy) === WET)) quay.push(i);
    }
    for (const i of quay) {
      board.surf[i] = WALK;
      board.occ[i] = WAY;
      board.through[i] = 1;
    }
  }
  if (kind === "coast") {
    // a built waterfront: long straight quays that step in and out, open sea behind them
    let c = d.int(5, 7);
    let until = from + d.int(8, 20);
    const quays = [];
    for (let t = from; t < to; t += 1) {
      if (t >= until) {
        c = Math.max(4, Math.min(12, c + d.pick([-1, 1]) * d.int(2, 4)));
        until = t + d.int(12, 24);
      }
      quays.push([t, c]);
      if (t >= (upright ? board.y0 : board.x0) && t < (upright ? board.y0 + board.h : board.x0 + board.w)) for (let k = c; k < Math.max(board.w, board.h); k += 1) set(t, across(k), WATER, WET);
    }
    for (const [t, front] of quays) for (let k = front - 3; k < front; k += 1) set(t, across(k), WALK, WAY);
    // where a quay steps out, its side is a quay too
    for (let j = 1; j < quays.length; j += 1) {
      const [t, a] = quays[j - 1];
      const [, b] = quays[j];
      if (a === b) continue;
      for (let k = Math.min(a, b) - 3; k < Math.max(a, b); k += 1) for (let r = 0; r < 3; r += 1) set(a > b ? t - r : t + 1 + r, across(k), WALK, WAY);
    }
    return { side, upright, sign, across, quays };
  }
  if (kind === "rail") {
    // the works' line: dead straight past the site, the town grew along it
    const c = d.int(5, 8);
    const way = [];
    const first = upright ? board.y0 : board.x0;
    for (let t = first; t <= first + (upright ? board.h : board.w) - 3; t += 1) {
      const at = across(c) - (sign < 0 ? 2 : 0);
      way.push(upright ? [at, t] : [t, at]);
    }
    for (const [x, y] of way) {
      board.fill(x, y, 3, 3, ROAD, WAY);
      board.each(x, y, 3, 3, (i) => (board.through[i] = 1));
    }
    return { side, upright, way };
  }
  return { side, upright };
}

// ---------------------------------------------------------------- the city

// How many steps along the streets every tile is from the site's square.
function stepsFromSite(board) {
  const { w, net } = board;
  const steps = new Int32Array(net.length).fill(-1);
  const start = board.at(-1, 8);
  const queue = [start];
  steps[start] = 0;
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k];
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (j < 0 || j >= net.length || !net[j] || steps[j] >= 0) continue;
      steps[j] = steps[i] + 1;
      queue.push(j);
    }
  }
  return steps;
}

// milestones: [{ id, staked, lanes: [{ id, key, tasks: [{ id, wave }], plots }] }] (plots: how many a staked lane shows)
// visit: somebody else's town, without the site, the crew and the archive; a free plot in the middle instead.
// → { tilesW, tilesH, surface, solid, props, buildings, things, districts, streets, site, spawn, strip, parking, wayout,
// plot }, in px from the world's corner. A district's `index` is its milestone's place in the list. wayout: the road out,
// { ring, out, stop, ask, arrive } (traffic.js drives on it; in `ask` the game asks where to; `arrive` is where one comes in).
export function planCity(plan) {
  // It fits the first time but for rare cases: then on a bigger board, and after that with other luck.
  let city = null;
  for (let k = 0; k < 8 && !city?.whole; k += 1) city = growCity({ ...plan, seed: k < 3 ? plan.seed : `${plan.seed}+${k}` }, 1.35 ** Math.min(k, 3)) ?? city;
  return city;
}

// The town while it grows: what stands (board) and how far it reaches (box, in tiles).
class Town {
  constructor(board, style, seed, square) {
    Object.assign(this, { board, style, seed, box: { ...square }, roadSeed: hashString(`${seed}|roads`) & 0xffff, whole: true });
  }

  // A street from any of these places to the nearest one that leads to the site; narrower when there's no room.
  connect(starts, width, { walk = 0, kind = "side", surf = ROAD, zone = 0 } = {}) {
    for (let w = width; w >= 2; w -= 1) {
      const way = findWay(this.board, starts, w, this.style, this.roadSeed);
      if (!way) continue;
      pave(this.board, way, w, surf, { walk, kind, zone });
      return true;
    }
    return false;
  }

  add(part, x, y, zone = 0) {
    setDown(this.board, part, x, y, zone);
    this.box = unite([this.box, { x: part.box.x + x, y: part.box.y + y, w: part.box.w, h: part.box.h }]);
  }

  // Sets one of `parts` (the same thing in a few shapes) near a point and joins it to the streets. The best place is near
  // its point (pull), near a street (reach), and doesn't make the town bigger than it has to be (size).
  settle(parts, point, { gap = 3, width = this.style.side, walk = 0, pull = 1, size = 0.5, reach = 0.8, zone = 0, kind = "side", surf = ROAD, step = 2, join = true } = {}) {
    const { board, box } = this;
    // wider than high, like the screen
    const extent = (w, h) => Math.max(w, h * 1.45) * 0.55 + (w + h * 1.3) * 0.25;
    const now = extent(box.w, box.h);
    // anywhere around the town, or a little out of it
    const wide = Math.max(...parts.map((p) => p.box.w)) + 14;
    const high = Math.max(...parts.map((p) => p.box.h)) + 14;
    const x0 = Math.max(board.x0 + 2, box.x - wide);
    const y0 = Math.max(board.y0 + 2, box.y - high);
    const area = { x: x0, y: y0, w: Math.min(board.x0 + board.w - 2, box.x + box.w + wide) - x0, h: Math.min(board.y0 + board.h - 2, box.y + box.h + high) - y0 };
    const near = board.reach(swept(parts, area, 1));
    const spot = findPlace(board, parts, {
      gap, step, area,
      // the cheap parts first: most places are out of the question at once
      score(part, x, y, limit) {
        const b = part.box;
        const bx = b.x + x;
        const by = b.y + y;
        let value = (extent(Math.max(box.x + box.w, bx + b.w) - Math.min(box.x, bx), Math.max(box.y + box.h, by + b.h) - Math.min(box.y, by)) - now) * size;
        if (value >= limit) return value;
        value += Math.hypot(bx + b.w / 2 - point.x, (by + b.h / 2 - point.y) * 1.2) * pull;
        if (value >= limit || !part.mouths.length) return value;
        let steps = Infinity;
        for (const p of part.mouths) steps = Math.min(steps, near(p.x + x, p.y + y));
        return value + steps * reach;
      },
    });
    if (!spot) return null;
    const { part, x, y } = spot;
    this.add(part, x, y, zone);
    if (join && part.mouths.length) {
      if (!this.connect(part.mouths.map((p) => ({ ...p, x: p.x + x, y: p.y + y })), part.width ?? width, { walk, kind, zone, surf })) this.whole = false;
      // a district's streets lead on; a park or a forecourt has things standing in the way
      if (zone) joinNet(board, part, x, y);
    }
    return spot;
  }
}

// A point `r` tiles from the middle of the site, `turn` quarter turns from the east.
const around = (turn, r) => ({ x: SITE_W / 2 + Math.cos((turn * Math.PI) / 2) * r * 1.25, y: SITE_H / 2 + Math.sin((turn * Math.PI) / 2) * r });

// Which way each milestone's district lies, in quarter turns from the entrance: by its place in the plan, so a new one
// never moves the others, and so that the town grows wider than high.
const TURNS = {
  side: [2.15, 0.72, 3.28, 1.45, 2.6, 1.1, 2.9, 1.9, 0.5, 3.5, 1.7, 2.35, 1.25],
  front: [1, 3, 2, 1.45, 2.6, 0.6, 3.4, 2.1, 1.2, 2.85, 0.8, 1.75, 3.2], // the Gate is north or south
};

// The site on its square: more room on some sides than on others, a second square at one corner, sometimes a third below.
function laySquare(board, d, visit) {
  const left = d.int(4, 6);
  const right = d.int(4, 6);
  const top = d.int(2, 3);
  const bottom = d.int(4, 5);
  const square = { x: -left, y: -top, w: SITE_W + left + right, h: SITE_H + top + bottom };
  const w = d.int(8, 11);
  const h = d.int(6, 9);
  const corner = d.int(0, 3);
  const plazas = [square, { x: corner % 2 ? square.x + square.w - 2 : square.x - w + 2, y: corner < 2 ? square.y + d.int(1, 4) : square.y + square.h - h - d.int(0, 2), w, h }];
  if (d.chance(0.6)) plazas.push({ x: square.x + d.int(3, 12), y: square.y + square.h - 1, w: d.int(8, 13), h: d.int(3, 5) });
  for (const p of plazas) board.fill(p.x, p.y, p.w, p.h, PLAZA, FLOOR, true);
  // its free corners are cut off
  for (const [x, y, sx, sy] of [[square.x, square.y, 1, 1], [square.x + square.w - 1, square.y, -1, 1], [square.x, square.y + square.h - 1, 1, -1], [square.x + square.w - 1, square.y + square.h - 1, -1, -1]]) {
    if (plazas.slice(1).some((p) => x >= p.x - 1 && x <= p.x + p.w && y >= p.y - 1 && y <= p.y + p.h)) continue;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], ...(d.chance(0.5) ? [[2, 0], [0, 2], [1, 1]] : [])]) {
      board.fill(x + dx * sx, y + dy * sy, 1, 1, GROUND, FREE);
      board.net[board.at(x + dx * sx, y + dy * sy)] = 0;
    }
  }
  const plot = visit ? { x: d.int(4, 7), y: d.int(3, 5), w: 12, h: 8 } : null;
  const site = plot ?? { x: 0, y: 0, w: SITE_W, h: SITE_H };
  board.fill(site.x, site.y, site.w, site.h, plot ? SURFACE.LOT : SURFACE.SITE, BUILT);
  board.each(site.x, site.y, site.w, site.h, (i) => (board.net[i] = 0));
  if (plot) fencePlot(board, plot, d);
  // where the tractor waits, below the bay
  const hauler = { x: d.int(11, 13), y: SITE_H + 1 };
  board.fill(hauler.x, hauler.y, 6, 2, null, KEEP);
  return { square, plazas, hauler, plot };
}

// Where the owner's build isn't: a plot nobody has taken yet, fenced, with a sign before it.
function fencePlot(board, { x, y, w, h }, d) {
  for (let k = x; k < x + w; k += 1) for (const row of [y, y + h - 1]) board.props.push(prop("fence", k * TILE, row * TILE, d));
  for (let k = y + 1; k < y + h - 1; k += 1) for (const side of [x, x + w - 1]) board.props.push(prop("fencev", side * TILE, k * TILE, d));
  putThing(board, "plotsign", x + (w >> 1) - 1, y + h);
}

// ---- the road to the other places

const ROUND = { w: 10, h: 8 }; // the roundabout, in tiles
const OUT = { wide: 4, open: 10, reach: 28 }; // how wide the road is; how far past the roundabout one can go on it; from where on it runs straight

// Out of the entrance square to a roundabout with the signpost, and on to the edge of the world. It's there before
// anything else but the water, so nothing ever stands in its way. → false when there's no room
function layWayOut(town, door, entrance) {
  const { board, style, seed, roadSeed } = town;
  const [ex, ey] = DIRS[entrance];
  const round = new Board(-1, -1, ROUND.w + 2, ROUND.h + 2);
  const [mx, my] = [ROUND.w / 2, ROUND.h / 2];
  const island = { x: mx - 2, y: my - 2 };
  round.each(0, 0, ROUND.w, ROUND.h, (i, x, y) => {
    const [dx, dy] = [x + 0.5 - mx, y + 0.5 - my];
    if (Math.hypot(dx / mx, dy / my) >= 1.02) return; // a little more than round: the tractor needs the corners too
    const green = Math.hypot(dx / 2.3, dy / 1.6) < 1;
    round.surf[i] = green ? PARK : ROAD;
    round.occ[i] = green ? BUILT : WAY;
  });
  round.things.push({ kind: "wayout", x: island.x * TILE, y: (island.y + 4) * TILE - THING_SIZES.wayout.h });
  // where a street of this width leaves it: as far in as the island lets it
  const mouth = (dir, wide) => ({ dir, x: dir === 0 ? ROUND.w - Math.min(wide, 3) : dir === 2 ? Math.min(0, 3 - wide) : (ROUND.w - wide) >> 1, y: dir === 1 ? ROUND.h - 2 : dir === 3 ? 2 - wide : (ROUND.h - wide) >> 1 });
  const part = piece(round, []);
  const gap = 5;
  const wish = [
    { x: door.x + door.w + gap, y: door.y + door.strip.y - 2 },
    { x: door.x + door.arch + 1 - mx, y: door.y + door.h + gap },
    { x: door.x - gap - ROUND.w, y: door.y + door.strip.y - 2 },
    { x: door.x + door.arch + 1 - mx, y: door.y - gap - ROUND.h },
  ][entrance];
  const spot = findPlace(board, [part], { gap: 2, area: { x: wish.x - 14, y: wish.y - 14, w: 28, h: 28 }, score: (_, x, y) => Math.hypot(x - wish.x, y - wish.y) });
  if (!spot) return false;
  setDown(board, part, spot.x, spot.y);
  const at = (m) => ({ ...m, x: m.x + spot.x, y: m.y + spot.y });
  const link = findWay(board, [at(mouth((entrance + 2) % 4, 3))], 3, style, roadSeed);
  if (!link) return false;
  pave(board, link, 3, ROAD, { walk: 1, kind: "out" });
  joinNet(board, part, spot.x, spot.y);

  // on from there: it wanders as the place's streets do, and then straight to the edge
  const start = at(mouth(entrance, OUT.wide));
  const way = findWay(board, [start], OUT.wide, style, roadSeed, { goal: (x, y) => (x - start.x) * ex + (y - start.y) * ey >= OUT.reach });
  if (!way) return false;
  for (let [x, y] = way.at(-1); board.has(x + ex, y + ey) && board.has(x + ex + OUT.wide - 1, y + ey + OUT.wide - 1); ) way.push([(x += ex), (y += ey)]);
  way.forEach(([x, y], k) => board.each(x, y, OUT.wide, OUT.wide, (i) => {
    const occ = board.occ[i];
    if (occ === WAY || occ === BUILT || occ === FLOOR) return;
    const open = k <= OUT.open;
    board.surf[i] = occ === WET || (!open && style.water === "coast") ? BRIDGE : ROAD;
    // what lies past the end is seen, not driven; nothing crosses it
    board.occ[i] = open ? WAY : BUILT;
    board.net[i] = open ? 1 : 0;
    board.through[i] = open ? 0 : 1;
  }));
  board.streets.push({ kind: "out", width: OUT.wide, way: way.slice(0, OUT.open + 1) });

  // the bus stops on the right, before the roundabout
  const [rx, ry] = [ey, -ex]; // to the right of whoever comes in
  let stop = null;
  for (const k of [5, 6, 4, 7]) {
    const [x, y] = way[k];
    const pad = rx ? { x: rx > 0 ? x + OUT.wide : x - 3, y: y - 1, w: 3, h: 5 } : { x: x - 1, y: ry > 0 ? y + OUT.wide : y - 3, w: 5, h: 3 };
    if (!board.every(pad.x, pad.y, pad.w, pad.h, (occ) => occ === FREE)) continue;
    board.fill(pad.x, pad.y, pad.w, pad.h, WALK, WAY, true);
    const shelter = { x: pad.x + (rx ? 0 : 1), y: pad.y + (rx ? 1 : 0) };
    putThing(board, "busstop", shelter.x, shelter.y);
    stop = [x + OUT.wide / 2, y + OUT.wide / 2];
    break;
  }
  const middle = ([x, y]) => [x + OUT.wide / 2, y + OUT.wide / 2];
  const ask = unite(way.slice(OUT.open - 2, OUT.open + 6).map(([x, y]) => ({ x, y, w: OUT.wide, h: OUT.wide })));
  // one comes in on the right, before the bus stop; nearer the roundabout where the road bends back past the asking place
  const comesIn = [5, 4, 3, 2, 1, 0].map((k) => middle(way[k])).map(([x, y]) => ({ x: x + rx, y: y + ry }));
  const arrive = comesIn.find((p) => p.x < ask.x - 1 || p.y < ask.y - 1 || p.x > ask.x + ask.w + 1 || p.y > ask.y + ask.h + 1) ?? comesIn.at(-1);
  board.wayout = {
    ring: { x: spot.x + mx, y: spot.y + my, rx: 3.5, ry: 2.95 },
    out: way.map(middle),
    stop,
    ask,
    arrive: { ...arrive, dir: ((entrance + 2) % 4) * 2 },
  };
  return true;
}

// The entrance square, close enough that the big build shows after a few steps. → the door ({ …piece, x, y }) or null
function layEntrance(town, d, entrance, water, visit) {
  const { board, box: square, style, seed } = town;
  const door = entrancePiece(seed, entrance, visit);
  const gap = d.int(4, 6);
  const slide = d.int(-5, 5);
  const [x, y] = [[square.x + square.w + gap, slide + 3], [slide + 2, square.y + square.h + gap], [square.x - gap - door.w, slide + 3], [slide + 2, square.y - gap - door.h]][entrance];
  const spot = findPlace(board, [door], { gap: 2, area: { x: x - 22, y: y - 22, w: 44, h: 44 }, score: (part, px, py) => Math.hypot(px - x, py - y) });
  if (!spot) return null;
  town.add(door, spot.x, spot.y);
  if (water.way) {
    // the works' line joins the town at the square
    const near = water.way.reduce((best, p) => (Math.hypot(p[0] - 12, p[1] - 9) < Math.hypot(best[0] - 12, best[1] - 9) ? p : best));
    town.connect([{ x: near[0], y: near[1] }], 3, { kind: "main" });
    for (const [wx, wy] of water.way) board.each(wx, wy, 3, 3, (i) => (board.net[i] = 1));
    board.streets.push({ kind: "rail", width: 3, way: water.way });
  }
  if (!town.connect(door.mouths.map((p) => ({ ...p, x: p.x + spot.x, y: p.y + spot.y })), style.main, { walk: 1, kind: "main" })) return null;
  joinNet(board, door, spot.x, spot.y);
  board.each(spot.x + door.strip.x, spot.y + door.strip.y, door.strip.w, door.strip.h, (i) => (board.net[i] = 1));
  return { ...door, x: spot.x, y: spot.y };
}

// The districts, each on its milestone's side of the site. → those that found a place, with where it is
function layDistricts(town, quarters) {
  const placed = [];
  quarters.forEach(({ milestone, turn, part }, index) => {
    const far = 18 + Math.max(part.box.w / 2.6, part.box.h / 2);
    const main = index < 3;
    const spot = town.settle([{ ...part, boxes: [part.box] }], around(turn, far), { width: 3, walk: main ? 1 : 0, kind: main ? "main" : "side", pull: 0.4, size: 5, zone: index + 1, step: quarters.length > 4 ? 2 : 1 });
    if (!spot) return void (town.whole = false);
    if (milestone.staked) town.board.keep(part.box.x + spot.x, part.box.y + spot.y, part.box.w, part.box.h); // nothing else is built there
    placed.push({ milestone, part, index, x: spot.x, y: spot.y });
  });
  return placed;
}

// What else the place is known for, in the room that's left.
function layExtras(town, many, more = 0) {
  const { style, seed } = town;
  const extras = 3 + more + Math.round((town.box.w * town.box.h) / 2800);
  for (let k = 0; k < extras; k += 1) {
    const name = style.extras[k % style.extras.length];
    if (name === "landmark" && k >= style.extras.length && !many) continue;
    const e = dice(seed, "place", k);
    const { box } = town;
    const outside = name === "field" || name === "woods";
    const point = outside ? { x: box.x + (e.chance(0.5) ? 0 : box.w), y: box.y + e.next() * box.h } : { x: box.x + (0.15 + e.next() * 0.7) * box.w, y: box.y + (0.15 + e.next() * 0.7) * box.h };
    town.settle([placePiece(name, seed, k, style)], point, { gap: 2, width: 2, pull: 0.45, size: outside ? 2.5 : 5, reach: 0.7, surf: e.chance(0.5) ? ALLEY : ROAD, join: name !== "woods" });
  }
  if (style.water === "craters") for (let k = 0; k < 3 + extras / 3; k += 1) {
    const e = dice(seed, "crater", k);
    const { box } = town;
    town.settle([placePiece("crater", seed, k, style)], { x: box.x + e.next() * box.w, y: box.y + e.next() * box.h }, { gap: 1, pull: 0.5, size: 4, join: false });
  }
}

function growCity({ seed, biome, milestones = [], archive = true, visit = false }, grow) {
  const own = STYLES[biome] ?? STYLES.meadow;
  // with no project to fill its streets, more people live along them, each place still in its own measure
  const style = visit ? { ...own, houses: own.houses + (1 - own.houses) * 0.45 } : own;
  const d = dice(seed, biome, "city");
  const entrance = Number(d.weighted({ [style.entrance[0]]: 3, [style.entrance[1]]: 2, [style.entrance[2]]: 1 }));
  const hand = d.chance(0.5) ? 1 : -1; // which way round everything lies
  const turns = entrance % 2 ? TURNS.front : TURNS.side;
  const quarters = milestones.map((milestone, index) => {
    const turn = entrance + hand * (turns[index] ?? (index * 1.618) % 3.4 + 0.4) + (dice(seed, milestone.id, "turn").next() - 0.5) * 0.3;
    // the way in faces the site
    return { milestone, turn, part: growDistrict(`${seed}|${biome}`, milestone, (Math.round(turn) + 10) % 4, style) };
  });

  const area = 5200 + quarters.reduce((sum, q) => sum + (q.part.box.w + 7) * (q.part.box.h + 7), 0) * 1.5;
  const half = Math.ceil((Math.sqrt(area) * 0.78 + 34) * grow);
  const board = new Board(-Math.ceil(half * 1.2) + 12, -half + 9, Math.ceil(half * 2.4), half * 2);

  // the middle: the site, the water, the way in, the archive's four buildings and the depot
  const { square, plazas, hauler, plot } = laySquare(board, d, visit);
  const town = new Town(board, style, seed, square);
  const water = layWater(board, style.water, seed, square, entrance, quarters.map((q) => (Math.round(q.turn) + 8) % 4));
  const door = layEntrance(town, d, entrance, water, visit);
  if (!door || !layWayOut(town, door, entrance)) return null;
  if (style.water === "oasis" || style.water === "lake") town.settle([placePiece(style.water, seed, "water", style)], around(water.side + d.next() * 0.6 - 0.3, 22), { pull: 0.6, size: 2.5 });
  const spin = d.next() * 0.6 - 0.3;
  const addresses = visit ? [] : [["depot", 0.62, 21], ...(archive ? [["charter", -0.66, 19], ["works", 2.45, 20], ["vault", -1.55, 21], ["cornerstone", 1.5, 20]] : [])];
  for (const [kind, turn, r] of addresses) if (!town.settle([civicPiece(kind, seed)], around(entrance + turn * hand + spin, r), { pull: 0.7, size: 3 })) town.whole = false;

  const placed = layDistricts(town, quarters);
  const { whole } = town;
  if (!whole && grow < 2) return null; // a bigger board is worth a try
  layExtras(town, milestones.length >= 6, visit ? 4 : 0);

  if (water.quays) openQuay(town, water);

  // the streets are all there: what lies along them
  const ends = closeLoops(board, placed, style, town.roadSeed);
  if (water.quays) buildPiers(board, water, seed);
  endThrough(board, water);
  paveSides(board, style, seed);
  for (const end of ends) endOf(board, end, seed);
  const { box } = town;
  lineStreets(board, style, seed, { x: box.x - 3, y: box.y - 1, w: box.w + 6, h: box.h + 3 });
  const land = landOf(board, seed);
  lightStreets(board, seed);
  dressSquares(board, seed, plazas, { x: door.x, y: door.y, w: door.w, h: door.h }, plot);
  for (const q of placed) dressDistrict(board, seed, q);
  plant(board, style.green, seed, land);
  growWild(board, biome, seed, land);
  return { ...cutOut(board, { seed, biome, door, placed, hauler, land, plot }), whole };
}

// The waterfront along the town is part of it: the quay, the ground between, and a lane down to it.
function openQuay(town, { upright, sign, across, quays }) {
  const { board, box } = town;
  const [from, to] = upright ? [box.y + 2, box.y + box.h - 2] : [box.x + 2, box.x + box.w - 2];
  const middle = (upright ? SITE_H : SITE_W) / 2;
  let lane = null;
  for (const [t, front] of quays) {
    if (t < from || t >= to) continue;
    const between = [];
    let built = false;
    for (let k = front - 1; k > front - 18 && !built; k -= 1) {
      const [x, y] = upright ? [across(k), t] : [t, across(k)];
      if (!board.has(x, y)) break;
      const i = board.at(x, y);
      if (board.occ[i] === FREE || board.surf[i] === WALK) between.push(i);
      else built = true;
    }
    if (!built) continue; // nothing of the town lies behind it here
    for (const i of between) {
      board.dry[i] = 1;
      board.through[i] = 0;
    }
    if (!lane || Math.abs(t - middle) < Math.abs(lane.t - middle)) lane = { t, front };
  }
  if (!lane) return;
  const c = Math.min(across(lane.front - 3), across(lane.front - 2));
  town.connect([upright ? { x: c, y: lane.t } : { x: lane.t, y: c }], 2, { surf: WALK });
  const sea = across(lane.front - 1);
  town.box = unite([box, upright ? { x: sea, y: lane.t, w: 1, h: 1 } : { x: lane.t, y: sea, w: 1, h: 1 }]);
}

// The works' line and the quay run on out of the city; what the town has reached of them is part of it.
function endThrough(board, { way }) {
  if (way) {
    const busy = way.map(([x, y]) => !board.every(x, y, 3, 3, (occ, i) => board.through[i]));
    for (let k = busy.indexOf(true); k <= busy.lastIndexOf(true); k += 1) if (k >= 0) board.each(...way[k], 3, 3, (i) => (board.through[i] = 0));
  }
  const near = nearness(board);
  for (let i = 0; i < near.length; i += 1) if (board.through[i] && board.surf[i] === WALK && near[i] <= 5) board.through[i] = 0;
}

// A few streets more, where the way around would be long: so there's more than one way to haul a piece.
function closeLoops(board, placed, style, seed) {
  let steps = stepsFromSite(board);
  const ends = placed.flatMap((q) => q.part.tails.map((t) => ({ ...t, x: t.x + q.x, y: t.y + q.y, zone: q.index + 1 })));
  let made = 0;
  for (const end of ends) {
    if (made >= 2 + placed.length) break;
    const here = steps[board.at(end.x, end.y)];
    if (here < 0) continue;
    const far = (x, y) => {
      for (const [px, py] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) {
        const s = steps[py * board.w + px];
        if (s < 0 || Math.abs(s - here) < 34) return false;
      }
      return true;
    };
    const way = findWay(board, [{ x: end.x, y: end.y, dir: end.dir }], 2, style, seed, { goal: (x, y) => far(x - board.x0, y - board.y0), limit: 330 });
    if (!way) continue;
    pave(board, way, 2, ROAD, { kind: "side" });
    steps = stepsFromSite(board);
    end.open = true;
    made += 1;
  }
  return ends.filter((end) => !end.open);
}

// Piers out into the sea from the quays the town has reached, with a boat or two at each.
function buildPiers(board, { upright, sign, across, quays }, seed) {
  const d = dice(seed, "piers");
  const near = nearness(board);
  let last = -99;
  for (const [t, front] of quays) {
    const c = across(front - 1);
    const [x, y] = upright ? [c, t] : [t, c];
    if (!board.has(x, y) || near[board.at(x, y)] > 4 || t - last < 11 || !d.chance(0.3)) continue;
    const long = d.int(6, 10);
    const width = d.int(2, 3);
    const box = upright ? { x: sign > 0 ? c + 1 : c - long, y: t, w: long, h: width } : { x: t, y: sign > 0 ? c + 1 : c - long, w: width, h: long };
    if (!board.every(box.x - 1, box.y - 1, box.w + 2, box.h + 2, (occ, i) => occ === WET || board.surf[i] === WALK)) continue;
    board.fill(box.x, box.y, box.w, box.h, BRIDGE, WAY);
    last = t + width;
    // boats lie alongside
    const places = upright ? [[box.x + d.int(1, Math.max(1, long - 5)), box.y + width + 2], [box.x + d.int(1, Math.max(1, long - 5)), box.y - 1]] : [[box.x + width, box.y + d.int(3, long - 1)], [box.x - 4, box.y + d.int(3, long - 1)]];
    for (const [bx, by] of places) if (d.chance(0.8)) moor(board, bx, by, d);
  }
}

// A boat with its keel on row y: only where there's water all around it.
function moor(board, x, y, d) {
  if (!board.every(x, y - 2, 4, 3, (occ) => occ === WET)) return false;
  board.props.push(prop("boat", x * TILE, (y + 1) * TILE - PROPS.boat.h, d));
  return true;
}

// Pavements along the driven streets (everywhere in a big city, along the main street elsewhere), and the places to
// cross the wide ones.
function paveSides(board, style, seed) {
  const { occ, surf, w: W } = board;
  if (style.pavements) {
    const add = [];
    for (let i = W; i < occ.length - W; i += 1) if (occ[i] === FREE && [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1].some((j) => surf[j] === ROAD && occ[j] === WAY && !board.through[j])) add.push(i);
    for (const i of add) {
      surf[i] = WALK;
      occ[i] = WAY;
    }
  }
  for (const street of board.streets) {
    if (street.kind !== "main" || street.width < 3) continue;
    let next = dice(seed, "crossing", ...street.way[0]).int(2, 5);
    for (let k = 2; k < street.way.length - 2; k += 1) {
      if (k < next) continue;
      const upright = street.way[k][0] === street.way[k - 1][0];
      const straight = [k - 1, k, k + 1, k + 2].every((j) => street.way[j] && street.way[k - 2][upright ? 0 : 1] === street.way[j][upright ? 0 : 1]);
      if (!straight) continue;
      const cells = [];
      let ends = 0;
      for (const j of [k, k + 1]) for (let q = -1; q <= street.width; q += 1) {
        const [x, y] = street.way[j];
        const i = board.at(upright ? x + q : x, upright ? y : y + q);
        if (q < 0 || q === street.width) ends += surf[i] === WALK ? 1 : 0;
        else cells.push(i);
      }
      if (ends < 3 || !cells.every((i) => surf[i] === ROAD)) continue;
      for (const i of cells) surf[i] = CROSSING;
      next = k + 13;
    }
  }
}

// A street that leads nowhere leads to something.
function endOf(board, end, seed) {
  const d = dice(seed, "end", end.x, end.y);
  const [dx, dy] = DIRS[end.dir];
  const kind = d.pick(["bigtree", "statue", "bench", "crates", "tree", "planter"]);
  const wide = footOf(kind).w;
  const x = end.x + (dx > 0 ? end.width : dx < 0 ? -wide : Math.floor((end.width - wide) / 2));
  const y = end.y + (dy > 0 ? end.width + (PROPS[kind].h > 24 ? 1 : 0) : dy < 0 ? -1 : Math.floor(end.width / 2));
  if (covers(board, kind, x, y, (occ) => occ === FREE || occ === WAY)) dress(board, kind, x, y, d);
}

// ---------------------------------------------------------------- houses

const SIZES = {
  house: (d) => [d.pick([32, 36, 40, 44, 46, 48, 52, 56, 60, 62]), d.int(24, 36) * 2],
  shop: (d) => [d.pick([48, 52, 56, 60, 64, 70, 76, 80]), d.int(24, 36) * 2],
  tower: (d) => [d.pick([48, 52, 56, 60, 64]), d.int(48, 80) * 2],
  hall: (d) => [d.int(40, 64) * 2, d.int(32, 48) * 2],
};

const building = (kind, x, y, w, h, d) => ({ kind, x, y, w, h, floors: kind === "tower" ? Math.max(3, Math.round((h - 20) / 22)) : h >= 62 ? 2 : 1, variant: d.int(0, 3), seed: d.int(0, 1e6) });

// Fills the street fronts. In this view a front faces south: the north side of a street shows its fronts, beside a
// street that runs up and down the houses stand one behind the other, and the south side shows its roofs.
function lineStreets(board, style, seed, within) {
  const { w: W, h: H, occ, surf } = board;
  const left = within.x - board.x0;
  const top = within.y - board.y0;
  const s = hashString(`${seed}|houses`) & 0xffff;
  const street = (i) => (occ[i] === WAY && surf[i] !== BRIDGE && !board.through[i]) || (occ[i] === FLOOR && surf[i] !== PARK);
  const clear = (x, y, w, h) => {
    if (x < left || y < top || x + w > left + within.w || y + h > top + within.h) return false; // the town doesn't sprawl
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (occ[yy * W + xx] !== FREE) return false;
    return true;
  };
  const put = (x, y, kind, w, h, tw, th, d) => {
    const spareX = tw * TILE - w;
    const spareY = th * TILE - h;
    for (let yy = y; yy < y + th; yy += 1) for (let xx = x; xx < x + tw; xx += 1) occ[yy * W + xx] = BUILT;
    // the row before its door stays open
    for (let xx = x; xx < x + tw; xx += 1) if (occ[(y + th) * W + xx] === FREE) occ[(y + th) * W + xx] = KEEP;
    board.buildings.push(building(kind, (x + board.x0) * TILE + Math.floor(spareX * d.next()), (y + board.y0) * TILE + spareY - Math.min(spareY, d.int(0, 4)), w, h, d));
  };
  const centre = (x, y) => Math.hypot(x + board.x0 - 12, (y + board.y0 - 9) * 1.3) < 34;
  // one house with its feet on row y - 1, its left side at x (or its right side, when `right`)
  const build = (x, y, right, d) => {
    const kinds = centre(x, y) ? style.centre : style.kinds;
    for (const kind of [d.weighted(kinds), "house", "house"]) {
      const [w, h] = SIZES[kind](d);
      const tw = Math.ceil(w / TILE);
      const th = Math.ceil(h / TILE);
      const x0 = right ? x - tw + 1 : x;
      if (!clear(x0, y - th, tw, th) ) continue;
      let open = 0;
      for (let xx = x0; xx < x0 + tw; xx += 1) {
        const o = occ[y * W + xx];
        if (o === BUILT || o === DRESS || o === WET) open = -99;
        if (street(y * W + xx)) open += 1;
      }
      if (open < 0) continue;
      return { x: x0, y: y - th, kind, w, h, tw, th, open };
    }
    return null;
  };
  // the fronts
  for (let y = 4; y < H - 4; y += 1) for (let x = 4; x < W - 4; x += 1) {
    const i = y * W + x;
    if (occ[i - W] !== FREE || !street(i)) continue;
    const d = dice(s, x + board.x0, y + board.y0);
    if (!d.chance(style.houses)) {
      x += d.int(2, 4);
      continue;
    }
    const back = d.chance(0.28) ? 1 : 0; // some stand back from the street
    const house = build(x, y - back, false, d);
    if (!house || house.open + (back ? 9 : 0) < house.tw - 1) continue;
    put(house.x, house.y, house.kind, house.w, house.h, house.tw, house.th, d);
    x += house.tw - 1 + d.int(...style.houseGap);
  }
  // beside the streets that run up and down, and the backs on the south side
  for (let y = 4; y < H - 4; y += 1) for (let x = 4; x < W - 4; x += 1) {
    const i = y * W + x;
    if (occ[i] !== FREE) continue;
    const west = street(i + 1);
    const east = street(i - 1);
    const above = street(i - W);
    if (!west && !east && !above) continue;
    const d = dice(s, "side", x + board.x0, y + board.y0);
    if (!d.chance(style.houses * (above ? 0.5 : 0.34))) continue;
    const kinds = centre(x, y) ? style.centre : style.kinds;
    const kind = above && d.chance(0.6) ? "house" : d.weighted(kinds);
    const [w, h] = SIZES[kind](d);
    const tw = Math.ceil(w / TILE);
    const th = Math.ceil(h / TILE);
    const x0 = west && !east ? x - tw + 1 : x;
    const y0 = y + (above && d.chance(0.4) ? 1 : 0);
    if (!clear(x0, y0, tw, th)) continue;
    let front = true;
    for (let xx = x0; xx < x0 + tw; xx += 1) if ([BUILT, DRESS, WET].includes(occ[(y0 + th) * W + xx])) front = false;
    if (!front) continue;
    put(x0, y0, kind, w, h, tw, th, d);
  }
  // the insides of the blocks, where the town is dense: always with a way through between two houses
  if (style.infill) for (let y = 4; y < H - 4; y += 1) for (let x = 4; x < W - 4; x += 1) {
    if (occ[y * W + x] !== FREE) continue;
    const d = dice(s, "yard", x + board.x0, y + board.y0);
    if (!d.chance(style.infill)) continue;
    const kind = d.weighted(centre(x, y) ? style.centre : style.kinds);
    for (const [w, h] of [SIZES[kind](d), SIZES.house(d)]) {
      const tw = Math.ceil(w / TILE);
      const th = Math.ceil(h / TILE);
      if (!clear(x, y, tw, th) || !clear(x - 1, y, 1, th + 1) || !clear(x, y + th, tw + 1, 1)) continue;
      put(x, y, h > 72 && kind === "tower" ? "tower" : w >= 80 && kind === "hall" ? "hall" : h <= 72 && w <= 64 ? "house" : kind, w, h, tw, th, d);
      break;
    }
  }
}

// ---------------------------------------------------------------- street furniture

// Lamps along the streets, now on one side, now on the other.
function lightStreets(board, seed) {
  const d = dice(seed, "furniture");
  const { occ, surf } = board;
  const lit = [];
  for (const street of board.streets) {
    if (street.kind === "rail") continue;
    const own = dice(seed, "lamps", street.way[0][0], street.way[0][1]);
    let side = own.pick([0, 1]);
    for (let k = own.int(2, 5); k < street.way.length - 1; k += (street.kind === "lane" ? 9 : 7) + own.int(-1, 2)) {
      const [x, y] = street.way[k];
      const upright = x === street.way[k - 1][0];
      // beside the street or on its pavement, on this side or else on the other
      const spots = [side, 1 - side].flatMap((q) => [0, 1].map((out) => (upright ? [q ? x + street.width + out : x - 1 - out, y] : [x, q ? y + street.width + out : y - 1 - out])));
      side = 1 - side;
      for (const [lx, ly] of spots) {
        if (!board.has(lx, ly)) continue;
        const i = board.at(lx, ly);
        const pavement = occ[i] === WAY && surf[i] === WALK;
        if (occ[i] !== FREE && !pavement) continue;
        if (pavement && !upright && ly === y - 1 && board.occAt(lx, ly - 1) === BUILT) continue; // not before a door
        if (lit.some(([ax, ay]) => Math.abs(ax - lx) + Math.abs(ay - ly) <= 5) || !covers(board, "lamp", lx, ly, HIDES_NOTHING)) continue;
        occ[i] = DRESS;
        putProp(board, "lamp", lx, ly, d);
        lit.push([lx, ly]);
        break;
      }
    }
  }
}

// The site's square, the ones beside it and the entrance: furniture at the rim, room to walk and drive around each.
function dressSquares(board, seed, plazas, door, plot) {
  const { surf } = board;
  const put = (area, count, kinds, d) => {
    const spots = [];
    board.each(area.x, area.y, area.w, area.h, (i, x, y) => {
      if (board.occ[i] === FLOOR && surf[i] === PLAZA && (plot || x < -2 || y < -2 || x > SITE_W + 1 || y > SITE_H + 1)) spots.push([x, y]);
    });
    let left = count;
    for (const [x, y] of d.shuffle(spots)) {
      if (!left) return;
      const kind = d.pick(kinds);
      const foot = footOf(kind);
      if (!board.every(x - 2, y - 2, foot.w + 4, foot.h + 4, (occ, i) => (occ === FLOOR || occ === FREE || occ === KEEP) && surf[i] !== ROAD) || !covers(board, kind, x, y, HIDES_NOTHING)) continue;
      if (dress(board, kind, x, y, d, { dx: d.int(-2, 2), dy: d.int(-2, 2) })) left -= 1;
    }
  };
  const d = dice(seed, "square");
  // without a build in its middle the square is the market
  if (plot) {
    put(plazas[0], 1, ["fountain"], d);
    put(plazas[0], 1, ["statue"], d);
    put(plazas[0], 7, ["stall"], d);
    put(plazas[0], 12, ["tree", "bench", "planter", "bench", "tree", "crates", "flowers", "bigtree"], d);
  }
  put(plazas[1], 1, [d.pick(["fountain", "statue", "fountain"])], d);
  put(plazas[1], 3, ["stall", "bench", "planter", "stall"], d);
  put(plazas[0], 9, ["lamp", "bench", "tree", "planter", "lamp", "tree", "flowers", "bin"], d);
  if (plazas[2]) put(plazas[2], 3, ["stall", "tree", "bench"], d);
  put(door, plot ? 11 : 7, ["lamp", "bench", "tree", "planter", "flowers", plot ? "stall" : "lamp"], dice(seed, "door"));
}

// Crates, barrels and bushes beside a district's workshops; around one that waits to be built, a fence with gaps.
function dressDistrict(board, seed, { milestone, part, x: ox, y: oy }) {
  if (!milestone.staked) {
    for (const lot of part.lots) {
      const d = dice(seed, milestone.id, lot.laneKey, lot.row);
      const x = lot.x + ox;
      const y = lot.y + oy;
      for (const [px, py] of d.shuffle([[x - 1, y], [x + LOT_T, y], [x - 1, y + 1], [x + LOT_T, y + 1]]).slice(0, d.int(0, 2))) {
        const kind = d.pick(["crate", "barrel", "crate", "bush", "bin"]);
        if (board.occAt(px, py) === FREE) dress(board, kind, px, py, d);
      }
    }
    return;
  }
  const d = dice(seed, milestone.id, "fence");
  const b = { x: part.box.x + ox, y: part.box.y + oy, w: part.box.w, h: part.box.h };
  for (let x = b.x - 1; x <= b.x + b.w; x += 1) for (const y of [b.y - 1, b.y + b.h]) if (d.chance(0.9) && board.occAt(x, y) === FREE) dress(board, "fence", x, y, d);
  for (let y = b.y; y < b.y + b.h; y += 1) for (const x of [b.x - 1, b.x + b.w]) if (d.chance(0.9) && board.occAt(x, y) === FREE) dress(board, "fencev", x, y, d);
  const sign = { x: part.sign.x + ox, y: part.sign.y + oy };
  let left = 5;
  for (let tries = 0; tries < 60 && left; tries += 1) {
    const x = d.int(b.x, b.x + b.w - 2);
    const y = d.int(b.y, b.y + b.h - 2);
    if (x > sign.x - 3 && x < sign.x + 4 && y > sign.y - 3 && y < sign.y + 6) continue; // the sign can be read
    const kind = d.pick(["crates", "crate", "barrel", "crates", "rock"]);
    if (board.every(x, y, 2, 2, (occ) => occ === KEEP) && covers(board, kind, x, y, (occ) => occ !== BUILT) && dress(board, kind, x, y, d, { over: true })) left -= 1;
  }
}

// What's parked below the streets, and what grows between the houses: more of it in some places than in others.
function plant(board, green, seed, { near, inside }) {
  const s = hashString(`${seed}|green`) & 0xffff;
  const { occ } = board;
  const list = [];
  board.each(board.x0 + 3, board.y0 + 3, board.w - 6, board.h - 6, (i, x, y) => {
    if (occ[i] === FREE && inside[i]) list.push([i, x, y]);
  });
  for (const [i, x, y] of list) {
    if (occ[i] !== FREE) continue;
    const roll = noise(x, y, s);
    const d = dice(s, x, y);
    if (near[i] <= 2 && board.occAt(x, y - 1) === WAY && roll < 0.05 && board.every(x, y, 3, 2, (occ) => occ === FREE)) {
      dress(board, "parked", x, y, d);
      continue;
    }
    if (roll >= green * (0.25 + smooth(x, y, 7, s + 1) * 1.1) * (near[i] > 3 ? 1.25 : 0.8)) continue;
    const kind = d.pick(["tree", "tree", "bigtree", "bush", "tree", "bush", "flowers", "rock"]);
    // a crown hides neither a front nor a street, and doesn't stand in the next one
    if (PROPS[kind].h > 16 && (!covers(board, kind, x, y, (occ) => HIDES_NOTHING(occ) && occ !== WAY) || !board.every(x - 1, y - 1, 3, 2, (occ) => occ !== DRESS))) continue;
    dress(board, kind, x, y, d, { dx: d.int(-3, 3), dy: d.int(-3, 3) });
  }
}

// How far every tile is from what people use (streets, squares, houses, workshops).
function nearness(board) {
  const { w, h, occ, through } = board;
  const d = new Uint16Array(w * h).fill(999);
  for (let i = 0; i < d.length; i += 1) if (occ[i] !== FREE && occ[i] !== WET && occ[i] !== DRESS && !through[i]) d[i] = 0;
  const pass = (i, x, y, a, b) => {
    if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) d[i] = Math.min(d[i], d[i + a + b * w] + 1);
  };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) for (const [a, b] of [[-1, 0], [0, -1]]) pass(y * w + x, x, y, a, b);
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) for (const [a, b] of [[1, 0], [0, 1]]) pass(y * w + x, x, y, a, b);
  return d;
}

// The land the town stands on: a rim of open ground around everything people use, narrower here and wider there. What
// lies beyond is wild (EDGE). The river, the quay and the works' line run on through it.
function landOf(board, seed, more = 0) {
  const s = hashString(`${seed}|edge`) & 0xffff;
  const near = nearness(board);
  const inside = new Uint8Array(board.occ.length);
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let y = 0; y < board.h; y += 1) for (let x = 0; x < board.w; x += 1) {
    const i = y * board.w + x;
    if (!board.dry[i] && near[i] > 1.6 + more + smooth(x + board.x0, y + board.y0, 6, s) * 2.8) continue;
    inside[i] = 1;
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
  }
  return { near, inside, box };
}

const RIM = 2; // tiles of wild land at the narrowest place

// What grows (or lies about) beyond the rim: thick right behind it, in patches further out.
const WILD = {
  meadow: { thick: 0.62, kinds: ["tree", "tree", "bigtree", "tree", "bush"] },
  sand: { thick: 0.2, kinds: ["rock", "rock", "tree", "bush", "rock"] },
  snow: { thick: 0.66, kinds: ["tree", "bigtree", "tree", "tree", "rock"] },
  neon: { thick: 0.12, kinds: ["tree", "rock", "bush"], houses: 0.5 },
  rust: { thick: 0.26, kinds: ["rock", "rock", "barrel", "tree", "bush"] },
  harbor: { thick: 0.05, kinds: ["rock"], boats: 0.004 },
  orbit: { thick: 0.16, kinds: ["rock"] },
};

function growWild(board, biome, seed, land) {
  const wild = WILD[biome] ?? WILD.meadow;
  const s = hashString(`${seed}|wild`) & 0xffff;
  const { occ, w: W } = board;
  const { inside, near, box } = land;
  const x0 = Math.max(4, box.x0 - RIM);
  const y0 = Math.max(4, box.y0 - RIM);
  const x1 = Math.min(W - 6, box.x1 + RIM);
  const y1 = Math.min(board.h - 6, box.y1 + RIM);
  const outside = (x, y, w, h) => board.every(x, y, w, h, (o, i) => o === FREE && !inside[i]) && x >= x0 + board.x0 && y >= y0 + board.y0 && x + w - 1 <= x1 + board.x0 && y + h - 1 <= y1 + board.y0;
  if (wild.houses) for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
    // a big city doesn't end at its last street
    const d = dice(s, "beyond", x + board.x0, y + board.y0);
    if (!d.chance(wild.houses)) continue;
    const kind = d.weighted({ tower: 3, shop: 2, hall: 1, house: 2 });
    const [w, h] = SIZES[kind](d);
    const tw = Math.ceil(w / TILE);
    const th = Math.ceil(h / TILE);
    if (!outside(x + board.x0, y + board.y0, tw + 1, th + 1)) continue;
    board.fill(x + board.x0, y + board.y0, tw, th, null, BUILT);
    board.buildings.push(building(kind, (x + board.x0) * TILE, (y + board.y0 + th) * TILE - h, w, h, d));
  }
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
    const i = y * W + x;
    if (inside[i]) continue;
    const px = x + board.x0;
    const py = y + board.y0;
    const roll = noise(px, py, s);
    if (occ[i] === WET || biome === "harbor") {
      if (wild.boats && roll < wild.boats && board.every(px - 1, py - 3, 6, 5, (o, j) => (o === WET || o === FREE) && !inside[j])) {
        const d = dice(s, px, py);
        board.props.push(prop("boat", px * TILE, (py + 1) * TILE - PROPS.boat.h, d));
        board.fill(px, py - 2, 4, 3, null, DRESS);
        continue;
      }
      if (occ[i] === WET) continue;
    }
    if (occ[i] !== FREE) continue;
    const deep = near[i] < 9 ? 1 : 0.15 + (smooth(px, py, 8, s + 1) > 0.5 ? 0.6 : 0);
    if (roll > wild.thick * deep || occ[i - 1] === DRESS) continue;
    const d = dice(s, px, py);
    const kind = d.pick(wild.kinds);
    if (!covers(board, kind, px, py, (o) => o !== BUILT && o !== KEEP && o !== WAY && o !== WET)) continue;
    dress(board, kind, px, py, d, { dx: d.int(-3, 3), dy: d.int(-3, 3) });
  }
}

// ---------------------------------------------------------------- the finished city, cut out of the board

function cutOut(board, { seed, biome, door, placed, hauler, land, plot = null }) {
  const x0 = Math.max(0, land.box.x0 - RIM);
  const y0 = Math.max(0, land.box.y0 - RIM);
  const tilesW = Math.min(board.w - 1, land.box.x1 + RIM) - x0 + 1;
  const tilesH = Math.min(board.h - 1, land.box.y1 + RIM) - y0 + 1;
  const surface = new Uint8Array(tilesW * tilesH);
  const solid = new Uint8Array(tilesW * tilesH);
  for (let y = 0; y < tilesH; y += 1) for (let x = 0; x < tilesW; x += 1) {
    const i = (y + y0) * board.w + x + x0;
    const j = y * tilesW + x;
    const wild = !land.inside[i] && board.occ[i] !== WET && !board.through[i];
    surface[j] = wild ? (biome === "harbor" ? WATER : EDGE) : board.surf[i];
    if (!land.inside[i] || surface[j] === WATER || !x || !y || x === tilesW - 1 || y === tilesH - 1) solid[j] = 1;
  }
  // from here on everything is in px from the world's own corner
  const ox = (board.x0 + x0) * TILE;
  const oy = (board.y0 + y0) * TILE;
  const move = (list) => list.map((item) => ({ ...item, x: item.x - ox, y: item.y - oy }));
  const box = (b) => ({ x: b.x * TILE - ox, y: b.y * TILE - oy, w: b.w * TILE, h: b.h * TILE });
  const site = { x: -ox, y: -oy };
  // (a boat that would hang over the edge of the world has sailed)
  const props = move(board.props).filter((p) => p.kind !== "boat" || (p.x >= 0 && p.y >= 0 && p.x + p.w <= tilesW * TILE && p.y + p.h <= tilesH * TILE));
  const buildings = move(board.buildings).map((b, index) => ({ id: `b${index + 1}`, ...b }));
  const things = move(board.things);
  const districts = placed.map((q) => {
    const at = (b) => box({ ...b, x: b.x + q.x, y: b.y + q.y });
    const lots = q.part.lots.map((lot) => ({ ...lot, x: (lot.x + q.x) * TILE - ox, y: (lot.y + q.y) * TILE - oy, seed: hashString(`${seed}|${lot.taskId ?? lot.laneKey + lot.row}`) % 1000003 }));
    const lanes = [...q.part.lanes].map(([key, streets]) => ({ id: streets[0].id, key, ...unite(streets.map((street) => at(street.box))), sign: at({ ...streets[0].sign, w: 2, h: 2 }) }));
    return { id: q.milestone.id, index: q.index, staked: Boolean(q.milestone.staked), rect: at(q.part.box), lots, lanes, sign: at({ ...q.part.sign, w: 3, h: 3 }), entrance: { x: at({ x: 0, y: 0, w: 3, h: 3 }).x + 24, y: at({ x: 0, y: 0, w: 3, h: 3 }).y + 24 } };
  });

  // what nobody walks through
  const block = (item, rects) => {
    for (const r of rects) blockedTiles({ x: item.x + r.x, y: item.y + r.y, w: r.w, h: r.h }, (tx, ty) => {
      if (tx >= 0 && ty >= 0 && tx < tilesW && ty < tilesH) solid[ty * tilesW + tx] = 1;
    });
  };
  for (const t of things) block(t, THING_SIZES[t.kind].solids);
  for (const district of districts) for (const lane of district.lanes) if (lane.id && !district.staked) block({ x: lane.sign.x, y: lane.sign.y + 8 }, THING_SIZES.lanesign.solids);
  for (const district of districts) for (const lot of district.lots) if (lot.taskId) block(lot, LOT.solids);
  for (const b of buildings) block({ x: 0, y: 0 }, [buildingSolid(b)]);
  for (const p of props) if (PROPS[p.kind].solid) block(p, [PROPS[p.kind].solid]);
  if (plot) block({ x: 0, y: 0 }, [box(plot)]);
  else if (hauler) block(site, [...SITE.solids, SITE.crane.solid, SITE.plans.solid]);

  const gate = things.find((t) => t.kind === "gate");
  const spawn = { x: gate.x + 32, y: gate.y + 58 };
  // pockets nobody can get to count as built up, so nothing is ever put there
  const seen = new Uint8Array(tilesW * tilesH);
  const queue = [Math.floor((spawn.y - 1) / TILE) * tilesW + Math.floor(spawn.x / TILE)];
  seen[queue[0]] = 1;
  for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, tilesW, -tilesW]) {
    const j = queue[k] + step;
    if (seen[j] || solid[j]) continue;
    seen[j] = 1;
    queue.push(j);
  }
  for (let j = 0; j < solid.length; j += 1) if (!seen[j]) solid[j] = 1;

  const names = dice(seed, "names").shuffle(STREET_NAMES[biome] ?? STREET_NAMES.meadow);
  let named = 0;
  const streets = board.streets.filter((street) => street.way.length > 3).map((street) => ({
    name: !street.laneKey && street.kind !== "out" && street.way.length > 9 ? names[named++] ?? null : null,
    kind: street.kind,
    laneKey: street.laneKey ?? null,
    width: street.width * TILE,
    points: corners(street.way).map(([x, y]) => [(x + street.width / 2) * TILE - ox, (y + street.width / 2) * TILE - oy]),
  }));
  const strip = box({ ...door.strip, x: door.strip.x + door.x, y: door.strip.y + door.y });
  const px = ([x, y]) => [x * TILE - ox, y * TILE - oy];
  const past = 6 * TILE; // the road is known a little further than it's seen: that's where the traffic comes from
  const { ring, out, stop, ask, arrive } = board.wayout;
  const [[rx, ry], [ax, ay]] = [px([ring.x, ring.y]), px([arrive.x, arrive.y])];
  const wayout = {
    ring: { x: rx, y: ry, rx: ring.rx * TILE, ry: ring.ry * TILE },
    out: out.map(px).filter(([x, y]) => x > -past && y > -past && x < tilesW * TILE + past && y < tilesH * TILE + past),
    stop: stop && { x: px(stop)[0], y: px(stop)[1] },
    ask: box(ask),
    arrive: { x: ax, y: ay, dir: arrive.dir },
  };
  const city = { tilesW, tilesH, surface, solid, props, buildings, things, districts, streets, site: null, spawn, strip, parking: null, wayout, plot: plot && box(plot) };
  if (!hauler) return city;
  const bike = box({ x: door.bike.x + door.x, y: door.bike.y + door.y, w: 2, h: 2 });
  const tractor = box({ ...hauler, w: 6, h: 2 });
  return {
    ...city,
    site: plot ? null : site,
    parking: { bike: { x: bike.x + 16, y: bike.y + 16, dir: spawn.x < strip.x + strip.w / 2 ? 0 : 4 }, hauler: { x: tractor.x + 74, y: tractor.y + 16, dir: 0 } },
  };
}

// Nothing is planned yet: a clearing in the wild with the Gate and Sveta, a path, and a piece of ground pegged out for
// whatever comes. (The Gate, the stand and the road out: there is nothing else to talk to.)
export function planClearing({ seed, biome }) {
  const style = STYLES[biome] ?? STYLES.meadow;
  const d = dice(seed, biome, "clearing");
  const s = hashString(`${seed}|clearing`) & 0xffff;
  const board = new Board(-48, -22, 122, 56);
  const mirror = d.chance(0.5);
  const flip = (x, w) => (mirror ? 26 - x - w : x);
  const floor = d.chance(0.5) ? ALLEY : PLAZA;
  blob(board, flip(6, 0), 4.5, 8.4, 5, floor, FLOOR, s, 0.4);
  board.fill(flip(0, 14), 3, 14, 4, floor, FLOOR);
  putThing(board, "gate", flip(0, 4), 0);
  putThing(board, "stand", flip(d.int(8, 9), 4), d.int(0, 1));
  const strip = { x: flip(0, 13), y: 4, w: 13, h: 2 };
  board.fill(strip.x, strip.y, strip.w, strip.h, null, KEEP);
  const gx = Math.floor(board.things[0].x / TILE) + 1;
  board.fill(gx, 3, 2, 2, null, KEEP);
  board.each(strip.x, strip.y, strip.w, strip.h, (i) => (board.net[i] = 1));
  layWayOut({ board, style, seed, roadSeed: s }, { x: flip(0, 14), y: 0, w: 14, h: 8, strip: { ...strip, x: 0 }, arch: 1 }, mirror ? 0 : 2);
  // the path, and the ground it leads to
  const plot = { x: flip(15 + d.int(0, 2), 10), y: 7 + d.int(0, 2), w: 10, h: 6 };
  const way = findWay(board, [{ x: flip(12, 2), y: 5 }], 2, style, s, { goal: (x, y) => x >= plot.x + 2 && x < plot.x + plot.w - 3 && y >= plot.y - 1 });
  if (way) pave(board, way, 2, ALLEY);
  const own = dice(seed, "pegs");
  board.each(plot.x + 1, plot.y + 1, plot.w - 2, plot.h - 2, (i) => {
    if (board.occ[i] === FREE) board.surf[i] = SURFACE.LOT;
  });
  for (let x = plot.x; x < plot.x + plot.w; x += 1) for (const y of [plot.y, plot.y + plot.h - 1]) if (own.chance(0.72)) dress(board, "fence", x, y, own);
  for (let y = plot.y + 1; y < plot.y + plot.h - 1; y += 1) for (const x of [plot.x, plot.x + plot.w - 1]) if (own.chance(0.72)) dress(board, "fencev", x, y, own);
  dress(board, "crates", plot.x + 2, plot.y + 3, own);
  dress(board, "barrel", plot.x + plot.w - 3, plot.y + 2, own);
  board.keep(plot.x, plot.y, plot.w, plot.h);
  // some water, some woods
  blob(board, flip(d.int(2, 6), 0), 12.5, 4.6, 2.4, WATER, WET, s + 2, 0.4);
  const land = landOf(board, seed, 3);
  lightStreets(board, seed);
  plant(board, Math.max(0.3, style.green), seed, land);
  growWild(board, biome, seed, land);
  return cutOut(board, { seed, biome, door: { x: 0, y: 0, strip }, placed: [], hauler: null, land });
}

// The ends and the bends of a street.
function corners(way) {
  const out = [way[0]];
  for (let k = 1; k < way.length - 1; k += 1) {
    const [ax, ay] = way[k - 1];
    const [bx, by] = way[k];
    const [cx, cy] = way[k + 1];
    if (bx - ax !== cx - bx || by - ay !== cy - by) out.push(way[k]);
  }
  if (way.length > 1) out.push(way.at(-1));
  return out;
}

function unite(boxes) {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}
