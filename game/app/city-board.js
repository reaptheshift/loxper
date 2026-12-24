// Loxper city: the drawing board. What the town's planner (city-plan.js) and the land's (land-plan.js) build with: a board
// of tiles, streets that find their way over it, pieces that are drawn on their own and set down where they fit, and
// furniture that never stands in anybody's way. Pure and deterministic.

import { TILE, SURFACE, THING_SIZES, LOT, SITE, PROPS } from "./city-kit.js";
import { createRandom, hashString, noise } from "./world-art.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, ALLEY, BRIDGE, CROSSING, EDGE } = SURFACE;

// What a tile is taken by while the city grows. WAY: a street, stays clear. FLOOR: a square, stays open but may get
// furniture. BUILT: a building, a workshop, a sign. KEEP: open ground somebody needs (a door, a workshop's front).
export const FREE = 0;
export const WAY = 1;
export const FLOOR = 2;
export const BUILT = 3;
export const WET = 4;
export const KEEP = 5;
// The foot of a tree, a lamp or a bench: solid too, but its picture may hang over other furniture.
export const DRESS = 6;
// The ground around somebody's house: walked on, but no street goes through it.
export const YARD = 7;
// The works' line: streets cross it, straight over, and it stays a line.
export const LINE = 8;

// The four ways to go: east, south, west, north.
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const SITE_W = SITE.w / TILE;
export const SITE_H = SITE.h / TILE;
export const LOT_T = LOT.w / TILE;

// ---------------------------------------------------------------- chance, always the same for the same words

export function dice(...key) {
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
export function smooth(x, y, scale, seed) {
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

export const FAR = 1 << 29;

export class Board {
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
    this.home = new Uint8Array(n); // a house stands here (its neighbour may touch it)
    this.main = new Uint8Array(n); // 1: a main street, shops along it · 2: a street up and down with its houses beside it
    this.ford = new Uint8Array(n); // how a street gets over water: 0 straight over, 1 only up or down, 2 only across, 3 never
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
// right beside one, goes over water only straight (a bridge), and never through a building or a yard. within: it stays in
// this box · floor: what a tile of a square costs it, where it may cross one at all · guide: for every tile what it costs
// more to be there (255: out of the question), for a street that follows a line.
export function findWay(board, starts, width, style, seed, { goal = null, limit = 4000, within = null, floor = 6, guide = null } = {}) {
  const { w: W, h: H, occ, net, ford } = board;
  const size = W * H * 4;
  board.cost ??= new Int32Array(size).fill(FAR);
  board.from ??= new Int32Array(size);
  board.stray ??= new Uint8Array(W * H);
  board.look ??= new Uint8Array(W * H);
  const { cost, from, stray, look } = board;
  const touched = [];
  const looked = [];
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
  const left = within ? Math.max(1, within.x - board.x0) : 1;
  const top = within ? Math.max(1, within.y - board.y0) : 1;
  const right = (within ? Math.min(W - 1, within.x + within.w - board.x0) : W - 1) - width;
  const bottom = (within ? Math.min(H - 1, within.y + within.h - board.y0) : H - 1) - width;
  // What a street finds on this spot, looked up once: 0 dry · 1 water it crosses up or down only · 2 across only · 3 water
  // it can't cross · 4 either way · 5 something stands there. (Kept as one more, 0 is: not looked yet.)
  const ground = (x, y) => {
    if (x < left || y < top || x > right || y > bottom) return 5;
    const at = y * W + x;
    if (look[at]) return look[at] - 1;
    let way = 0;
    for (let yy = 0; yy < width && way < 5; yy += 1) for (let i = at + yy * W; i < at + yy * W + width; i += 1) {
      const o = occ[i];
      if (o === FREE || o === WAY) continue;
      if (o === BUILT || o === DRESS || o === YARD) {
        way = 5;
        break;
      }
      if (o !== WET && o !== LINE) continue;
      if (ford[i]) way = way === 0 || way === 4 || way === ford[i] ? ford[i] : 3;
      else way ||= 4;
    }
    look[at] = way + 1;
    looked.push(at);
    return way;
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
    if (ground(x, y) === 5 || (guide && guide[y * W + x] === 255)) continue;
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
      const onWater = ground(x, y);
      for (let turn = 0; turn < 4; turn += 1) {
        if (turn === 2) continue;
        if (turn && onWater) continue;
        const nd = (dir + turn) % 4;
        const nx = x + DIRS[nd][0];
        const ny = y + DIRS[nd][1];
        const at = ny * W + nx;
        if (guide && guide[at] === 255) continue;
        const water = ground(nx, ny);
        if (water === 5 || water === 3 || water === (nd % 2 ? 2 : 1)) continue;
        if (!stray[at]) stray[at] = 1 + Math.floor(smooth(nx + board.x0, ny + board.y0, 5, seed) * 200);
        let step = 10 + Math.floor((stray[at] * style.wander) / 200);
        if (occ[at] === WAY) step = 6;
        else if (occ[at] === FLOOR && net[at]) step = floor;
        else if (occ[at] === FLOOR) step = 24; // through a park or a market only when there's no other way
        else if (water) step = 24;
        else step += beside(nx, ny, nd) * 9;
        if (guide) step += guide[at];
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
  for (const at of looked) look[at] = 0;
  return found < 0 ? null : way.reverse();
}

// Paves a way: the street over open ground, a bridge over water; squares and other streets stay what they are.
export function pave(board, way, width, surf, { walk = 0, zone = 0, kind = "side" } = {}) {
  for (const [x, y] of way) board.each(x, y, width, width, (i) => {
    const occ = board.occ[i];
    if (occ === FREE || (occ === KEEP && board.surf[i] === GROUND)) board.surf[i] = surf;
    else if (occ === WET) board.surf[i] = BRIDGE;
    else if (occ === WAY && (board.surf[i] === WALK || (width > 2 && board.surf[i] === ALLEY))) board.surf[i] = surf;
    if (occ !== FLOOR) board.occ[i] = WAY;
    board.net[i] = 1;
    board.through[i] = 0;
    if (kind === "main") board.main[i] = 1;
    if (zone && !board.zone[i]) board.zone[i] = zone;
  });
  if (walk) for (const [x, y] of way) board.each(x - walk, y - walk, width + walk * 2, width + walk * 2, (i) => {
    if (board.occ[i] !== FREE) return;
    board.surf[i] = WALK;
    board.occ[i] = WAY;
  });
  if (way.length > 1) board.streets.push({ kind, width, way });
}

// Every tile whose middle is at most `r` tiles from a line.
export function along(line, r, fn) {
  const reach = Math.ceil(r + 0.5);
  for (let k = 0; k < line.length; k += 1) {
    const [ax, ay] = line[Math.max(0, k - 1)];
    const [bx, by] = line[k];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let j = k ? 1 : 0; j <= steps; j += 1) {
      const px = ax + ((bx - ax) * j) / steps;
      const py = ay + ((by - ay) * j) / steps;
      for (let y = Math.floor(py) - reach; y <= Math.floor(py) + reach; y += 1) for (let x = Math.floor(px) - reach; x <= Math.floor(px) + reach; x += 1) if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= r * r) fn(x, y);
    }
  }
}

// A line's tiles (the street's top left one), one step at a time.
export function tilesAlong(line, width) {
  const way = [];
  for (let k = 0; k < line.length; k += 1) {
    const [ax, ay] = line[Math.max(0, k - 1)];
    const [bx, by] = line[k];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let j = 0; j <= steps; j += 1) {
      const x = Math.round(ax + ((bx - ax) * j) / steps - width / 2);
      const y = Math.round(ay + ((by - ay) * j) / steps - width / 2);
      const last = way.at(-1);
      if (last && last[0] === x && last[1] === y) continue;
      if (last && last[0] !== x && last[1] !== y) way.push([x, last[1]]);
      way.push([x, y]);
    }
  }
  return way;
}

// Corners of a line become curves: every point moves to the middle of those around it, but for the ends and those that
// `hold` (a bridge stays straight).
export function soften(points, reach, { closed = false, hold = () => false } = {}) {
  const n = points.length;
  const room = new Int32Array(n).fill(reach);
  const near = (k) => (closed ? ((k % n) + n) % n : k);
  points.forEach((p, k) => {
    if (!closed) room[k] = Math.min(room[k], k, n - 1 - k);
    if (hold(p)) for (let j = -reach; j <= reach; j += 1) if (near(k + j) >= 0 && near(k + j) < n) room[near(k + j)] = Math.min(room[near(k + j)], Math.abs(j));
  });
  return points.map((_, k) => {
    let x = 0;
    let y = 0;
    for (let j = k - room[k]; j <= k + room[k]; j += 1) {
      x += points[near(j)][0];
      y += points[near(j)][1];
    }
    return [x / (2 * room[k] + 1), y / (2 * room[k] + 1)];
  });
}

// The same as `pave`, for a street that curves. → false when something stands in its way (then nothing is built)
export function paveLine(board, line, width, surf, { walk = 0, kind = "side", mark = null } = {}) {
  let clear = true;
  along(line, width / 2 + 0.12, (x, y) => {
    const occ = board.occAt(x, y);
    if (occ === BUILT || occ === DRESS || occ === YARD) clear = false;
  });
  if (!clear) return false;
  along(line, width / 2 + 0.12, (x, y) => {
    const i = board.at(x, y);
    const occ = board.occ[i];
    if (occ === FREE || (occ === KEEP && board.surf[i] === GROUND)) board.surf[i] = surf;
    else if (occ === WET) board.surf[i] = BRIDGE;
    else if (occ === WAY && (board.surf[i] === WALK || (width > 2 && board.surf[i] === ALLEY))) board.surf[i] = surf;
    if (occ !== FLOOR) board.occ[i] = WAY;
    board.net[i] = 1;
    board.through[i] = 0;
    if (kind === "main") board.main[i] = 1;
    mark?.(i);
  });
  if (walk) along(line, width / 2 + walk + 0.12, (x, y) => {
    if (board.occAt(x, y) !== FREE) return;
    board.surf[board.at(x, y)] = WALK;
    board.occ[board.at(x, y)] = WAY;
  });
  board.streets.push({ kind, width, way: tilesAlong(line, width), line });
  return true;
}

// ---------------------------------------------------------------- pieces of town, drawn on their own and then set down

// A piece: its board, the boxes that cover what it takes, and where a street can start from it.
export function piece(board, mouths, extra = {}) {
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
export function setDown(board, part, ox, oy, zone = 0) {
  const from = part.board;
  const { box } = part;
  for (let y = box.y; y < box.y + box.h; y += 1) for (let x = box.x; x < box.x + box.w; x += 1) {
    const i = from.at(x, y);
    if (from.occ[i] === FREE) continue;
    const j = board.at(x + ox, y + oy);
    board.surf[j] = from.surf[i];
    board.occ[j] = from.occ[i];
    board.home[j] = from.home[i];
    board.ford[j] = from.ford[i];
    if (zone) board.zone[j] = zone;
  }
  const px = ox * TILE;
  const py = oy * TILE;
  for (const list of ["things", "props", "buildings"]) for (const item of from[list]) board[list].push({ ...item, x: item.x + px, y: item.y + py, ...(item.yard && { yard: { ...item.yard, x: item.yard.x + ox, y: item.yard.y + oy } }) });
  for (const street of from.streets) board.streets.push({ ...street, way: street.way.map(([x, y]) => [x + ox, y + oy]), ...(street.line && { line: street.line.map(([x, y]) => [x + ox, y + oy]) }) });
}

// The streets of a piece that just joined the city lead to the site from now on.
export function joinNet(board, part, ox, oy) {
  const { box } = part;
  board.each(box.x + ox, box.y + oy, box.w, box.h, (i, x, y) => {
    const occ = part.board.occAt(x - ox, y - oy);
    if ((occ === WAY && part.board.surfAt(x - ox, y - oy) !== WALK) || occ === FLOOR) board.net[i] = 1;
  });
}

// Whatever `parts` can cover when their corners move over `area`, and `gap` tiles more.
export function swept(parts, area, gap) {
  const x0 = Math.min(...parts.map((p) => p.box.x)) - gap;
  const y0 = Math.min(...parts.map((p) => p.box.y)) - gap;
  const x1 = Math.max(...parts.map((p) => p.box.x + p.box.w)) + gap;
  const y1 = Math.max(...parts.map((p) => p.box.y + p.box.h)) + gap;
  return { x: area.x + x0, y: area.y + y0, w: area.w + x1 - x0 + 1, h: area.h + y1 - y0 + 1 };
}

// The best free place for one of `parts` (the same thing in a few shapes): the lowest score wins; `gap` tiles stay free
// between it and what is built, one between it and a street.
export function findPlace(board, parts, { score, area, gap = 3, step = 1 }) {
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

export const tilesOf = (kind) => ({ w: Math.ceil(THING_SIZES[kind].w / TILE), h: Math.ceil(THING_SIZES[kind].h / TILE) });

// Puts a thing with its feet at the bottom of its tiles, and keeps the row in front of it open.
export function putThing(board, kind, x, y, extra = {}) {
  const size = THING_SIZES[kind];
  const { w, h } = tilesOf(kind);
  board.fill(x, y, w, h, null, BUILT);
  if (kind === "gate") board.fill(x + 1, y, 2, h, null, FLOOR);
  board.keep(x, y + h, w, 1);
  board.things.push({ kind, x: x * TILE + Math.floor((w * TILE - size.w) / 2), y: (y + h) * TILE - size.h, ...extra });
}

// The tiles a prop's foot needs.
export const footOf = (kind) => ({ w: Math.ceil((PROPS[kind].solid?.w ?? 1) / TILE), h: Math.ceil((PROPS[kind].solid?.h ?? 1) / TILE) });

// Where a prop's picture goes so that its foot stands in the middle of its tiles, from (x, y) on; nudged by (dx, dy), but
// never out of them.
export function propAt(kind, x, y, dx = 0, dy = 0) {
  const { h, solid } = PROPS[kind];
  if (!solid) return { x: x * TILE + dx, y: (y + 1) * TILE - h + dy };
  const foot = footOf(kind);
  const place = (from, tiles, size, nudge) => {
    const spare = tiles * TILE - size;
    return from * TILE + Math.max(0, Math.min(spare, Math.round(spare / 2) + nudge));
  };
  return { x: place(x, foot.w, solid.w, dx) - solid.x, y: place(y, foot.h, solid.h, dy) - solid.y };
}

export function putProp(board, kind, x, y, d, { dx = 0, dy = 0 } = {}) {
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

// A patch with an uneven rim: a green, a pond, a clearing.
export function blob(board, cx, cy, rx, ry, surf, occ, seed, rough = 0.35) {
  board.each(Math.floor(cx - rx * 1.4), Math.floor(cy - ry * 1.4), Math.ceil(rx * 2.8) + 1, Math.ceil(ry * 2.8) + 1, (i, x, y) => {
    const dx = (x + 0.5 - cx) / rx;
    const dy = (y + 0.5 - cy) / ry;
    // the middle always stays: a very ragged one could come out empty
    if (Math.hypot(dx, dy) > Math.max(0.4, 1 - rough / 2 + (smooth(x + 40, y + 40, 3.2, seed) - 0.5) * rough * 2)) return;
    board.surf[i] = surf;
    board.occ[i] = occ;
  });
}

export const prop = (kind, x, y, d) => ({ kind, x, y, w: PROPS[kind].w, h: PROPS[kind].h, variant: d.int(0, 3), seed: d.int(0, 1e6), flip: d.chance(0.5) });

// Sets a piece of furniture with its foot on tile (x, y) if the tiles it needs are open there.
export function dress(board, kind, x, y, d, { dx = 0, dy = 0, over = false } = {}) {
  const { w, h } = footOf(kind);
  if (!board.every(x, y, w, h, (occ) => occ === FREE || occ === FLOOR || (over && occ === KEEP))) return false;
  if (PROPS[kind].solid) board.fill(x, y, w, h, null, DRESS);
  putProp(board, kind, x, y, d, { dx, dy });
  return true;
}

// The tiles a prop's picture covers (a little less: a leaf over the edge is fine).
export function covers(board, kind, x, y, test, inset = 5) {
  const at = propAt(kind, x, y);
  const { w, h } = PROPS[kind];
  const x0 = Math.floor((at.x + inset) / TILE);
  const y0 = Math.floor((at.y + inset) / TILE);
  const x1 = Math.floor((at.x + w - 1 - inset) / TILE);
  const y1 = Math.floor((at.y + h - 1 - Math.min(3, inset)) / TILE);
  return board.every(x0, y0, x1 - x0 + 1, y1 - y0 + 1, test);
}

export const HIDES_NOTHING = (occ) => occ !== BUILT && occ !== KEEP;

// Furniture here and there on the open floor of a place, never two on the same spot, never in a tight row.
export function scatter(board, d, count, kinds, { apart = 2 } = {}) {
  const spots = [];
  const box = board.bounds();
  board.each(box.x, box.y, box.w, box.h, (i, x, y) => {
    if (board.occ[i] === FLOOR) spots.push([x, y]);
  });
  let left = count;
  // as many of each as the list says: never a park full of lamps
  const deck = Array.from({ length: Math.ceil(count / kinds.length) }, () => kinds).flat();
  for (const [x, y] of d.shuffle(spots)) {
    if (!left || !deck.length) return;
    const card = d.int(0, deck.length - 1);
    const kind = deck[card];
    const foot = footOf(kind);
    if (!board.every(x - apart, y - apart, foot.w + apart * 2, foot.h + apart * 2, (occ) => occ !== DRESS && occ !== BUILT) || !covers(board, kind, x, y, HIDES_NOTHING)) continue;
    if (dress(board, kind, x, y, d, { dx: d.int(-2, 2), dy: d.int(-2, 2) })) {
      left -= 1;
      deck.splice(card, 1);
    }
  }
}

export const SIZES = {
  house: (d) => [d.pick([32, 36, 40, 44, 46, 48, 52, 56, 60, 62]), d.int(24, 36) * 2],
  shop: (d) => [d.pick([48, 52, 56, 60, 64, 70, 76, 80]), d.int(24, 36) * 2],
  tower: (d) => [d.pick([48, 52, 56, 60, 64]), d.int(48, 80) * 2],
  hall: (d) => [d.int(40, 64) * 2, d.int(32, 48) * 2],
  hut: (d) => [d.pick([28, 30, 32, 34, 36, 38, 40]), d.int(18, 24) * 2],
  farm: (d) => [d.int(32, 48) * 2, d.int(28, 36) * 2],
  block: (d) => [d.int(32, 48) * 2, d.int(48, 72) * 2],
  mega: (d) => [d.int(48, 64) * 2, d.int(88, 120) * 2],
};
const TALL = new Set(["tower", "block", "mega"]);

export const building = (kind, x, y, w, h, d) => ({ kind, x, y, w, h, floors: TALL.has(kind) ? Math.max(3, Math.round((h - 20) / 22)) : h >= 62 && kind !== "farm" ? 2 : 1, variant: d.int(0, 3), seed: d.int(0, 1e6) });

// How far every tile is from what people use (streets, squares, houses, workshops).
export function nearness(board) {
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

// The ends and the bends of a street.
export function corners(way) {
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

export function unite(boxes) {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}
