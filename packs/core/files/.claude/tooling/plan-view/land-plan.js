// Loxper land: the country around a town. Pure and deterministic: the same seed and place always give the same land.
//
// How a land is made (city-plan.js calls layLand when the town's streets and houses stand):
//   1. the big forms this place has: a mountain in terraces, the sea and its shore, craters, solid rock, the void
//   2. the ways to the other places (world-map.js), each on its own side and each a place of its own: the road and its
//      sign, the harbour, the station, the spaceport, the pit, the mouth of the ice cave, a door nobody mentions
//   3. the places with a name (land-scenes.js) and the hamlets, set down where there's room
//   4. roads and paths between all of them: they branch, meet again and lead somewhere
//   5. what grows and lies about, thicker the further one is from people, and who lives there (habitats)
//
// Everything is in the board's tiles until the very end; what layLand returns is in px on the board, like board.things.

import { TILE, SURFACE, THING_SIZES, PROPS, RIDES, ridesOf } from "./city-kit.js";
import { hashString, noise } from "./world-art.js";
import { routesFrom, GATE_SIDE } from "./world-map.js";
import { BUILT, Board, DIRS, DRESS, FLOOR, FREE, KEEP, LINE, WAY, WET, YARD, blob, blockedTiles, covers, dice, footOf, prop, putProp, setDown, smooth, unite } from "./city-board.js";
import { homesPiece, layHomes } from "./city-homes.js";
import { FINDS, PASSAGES, SCENES, Sketch, along } from "./land-scenes.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, EDGE, BEACH, CLIFF, HIGH, SNOWCAP, RAIL, FIELD, PATH } = SURFACE;

// Tiles of land beyond the town's own box: [east, south, west, north]. More where the mountain, the sea or the pyramids lie.
const MARGINS = {
  meadow: [56, 46, 60, 48],
  snow: [54, 34, 58, 54],
  neon: [56, 38, 54, 46],
  rust: [56, 40, 54, 48],
  harbor: [70, 38, 80, 44],
  sand: [66, 48, 66, 36],
  orbit: [68, 42, 56, 44],
  cave: [58, 42, 52, 44],
  rift: [58, 42, 54, 42],
};

/** How much land lies on each side of the town: { margins: [east, south, west, north] }, in tiles. */
export function landFrame({ biome, seed }) {
  const d = dice(seed, biome, "frame");
  return { margins: (MARGINS[biome] ?? MARGINS.meadow).map((margin) => margin + d.int(-2, 2)) };
}

const FAR = 1 << 29;
const DEEP = 1; // Land.water: open sea, no road crosses it

// Steps from the nearest tile that passes the test, at most `cap`.
function farFrom({ w, h }, test, cap = 250) {
  const d = new Uint8Array(w * h);
  for (let i = 0; i < d.length; i += 1) d[i] = test(i) ? 0 : cap;
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
    if (x && d[i - 1] + 1 < d[i]) d[i] = d[i - 1] + 1;
    if (y && d[i - w] + 1 < d[i]) d[i] = d[i - w] + 1;
  }
  for (let y = h - 1, i = w * h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1, i -= 1) {
    if (x < w - 1 && d[i + 1] + 1 < d[i]) d[i] = d[i + 1] + 1;
    if (y < h - 1 && d[i + w] + 1 < d[i]) d[i] = d[i + w] + 1;
  }
  return d;
}

// The same line with right angles only, as few points as it takes.
function square(points) {
  const out = [points[0]];
  const add = (p) => {
    const [a, b] = [out.at(-2), out.at(-1)];
    if (p[0] === b[0] && p[1] === b[1]) return;
    if (a && ((a[0] === b[0] && b[0] === p[0]) || (a[1] === b[1] && b[1] === p[1]))) out[out.length - 1] = p;
    else out.push(p);
  };
  points.slice(1).forEach((p, k) => {
    const last = out.at(-1);
    // the first corner lies where the road starts, the others where it ends
    if (p[0] !== last[0] && p[1] !== last[1]) add(k === 0 && points[2] && points[2][0] === p[0] ? [p[0], last[1]] : [last[0], p[1]]);
    add(p);
  });
  return out;
}

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// ---------------------------------------------------------------- the land while it grows

class Land {
  constructor(town, { biome, seed, style, frame }) {
    const { board } = town;
    Object.assign(this, { board, biome, style, settlement: town });
    this.seed = `${seed}|${biome}`;
    this.s = hashString(`${seed}|${biome}|land`) & 0xffff;
    this.d = dice(seed, biome, "land");
    this.world = board.clip(frame.world);
    this.home = frame.town;
    const n = board.w * board.h;
    this.high = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.core = new Uint8Array(n); // the middle of the streets: 1 the town's, 2 the land's; + 4 when cars go there
    this.wild = new Uint8Array(n); // how thickly it grows here, in tenths, + 1 (0: as everywhere)
    this.claim = new Uint8Array(n); // belongs to a place with a name: no other one is set down there
    this.fell = this.timber(); // what a road may clear out of its way: tile → the prop
    this.gone = new Set();
    this.near = farFrom(board, (i) => board.occ[i] !== FREE && board.occ[i] !== WET && !board.through[i]);
    this.lines = []; // the middle of every street: { width, own, points }
    this.exits = [];
    this.spots = [];
    this.habitats = [];
    this.rides = [];
    this.stops = [];
    this.sites = []; // what stands on the land and wants a road
    this.slab = null;
    this.straight = biome === "neon"; // its roads are streets that go on, everybody else's wind
    for (const street of board.streets) if (street.kind !== "rail") this.know(street.way.map(([x, y]) => [x + street.width / 2, y + street.width / 2]), street.width, false);
  }

  // The trees and bushes on open ground that the town has planted around itself.
  timber() {
    const { board } = this;
    const found = new Map();
    for (const p of board.props) {
      if (!["tree", "bigtree", "bush", "rock"].includes(p.kind)) continue;
      const { solid } = PROPS[p.kind];
      if (!solid) continue;
      const [x, y] = [Math.floor((p.x + solid.x + solid.w / 2) / TILE), Math.floor((p.y + solid.y + solid.h / 2) / TILE)];
      if (board.occAt(x, y) === DRESS && board.surfAt(x, y) === GROUND) found.set(board.at(x, y), p);
    }
    return found;
  }

  // A point of the world by its share of the width and the height.
  at(u, v) {
    return { x: Math.round(this.world.x + u * this.world.w), y: Math.round(this.world.y + v * this.world.h) };
  }

  inside(x, y, rim = 0) {
    const { x: X, y: Y, w, h } = this.world;
    return x >= X + rim && y >= Y + rim && x < X + w - rim && y < Y + h - rim;
  }

  each(fn, { x, y, w, h } = this.world) {
    this.board.each(x, y, w, h, fn);
  }

  // Tiles that stop a road, summed up, so "is this box open" is four reads.
  hard() {
    if (this.slab) return this.slab;
    const { board, world: { x: X, y: Y, w, h } } = this;
    const W = w + 1;
    const table = new Int32Array(W * (h + 1));
    const taken = new Int32Array(W * (h + 1));
    for (let y = 0; y < h; y += 1) {
      let row = 0;
      let full = 0;
      let i = board.at(X, Y + y);
      for (let k = (y + 1) * W + 1; k < (y + 2) * W; k += 1, i += 1) {
        const occ = board.occ[i];
        if (occ === BUILT || occ === WET || occ === YARD || (occ === DRESS && !this.fell.has(i))) row += 1;
        if (occ !== FREE || this.claim[i]) full += 1;
        table[k] = table[k - W] + row;
        taken[k] = taken[k - W] + full;
      }
    }
    const count = (sums) => (x, y, bw, bh) => {
      const left = x - X;
      const top = (y - Y) * W;
      if (left < 0 || top < 0 || left + bw > w || y - Y + bh > h) return 999;
      return sums[top + bh * W + left + bw] - sums[top + left + bw] - sums[top + bh * W + left] + sums[top + left];
    };
    this.slab = { hard: count(table), taken: count(taken) };
    return this.slab;
  }

  touch() {
    this.slab = null;
  }

  // ---- the ground's big forms

  // Terraces: levelAt(x, y) says how far up a tile lies. Never under or right behind the town. tops: what lies on each.
  hills(levelAt, { tall = 2, tops = [GROUND, HIGH, HIGH, HIGH] } = {}) {
    const { board, near, high, world: { x: X, y: Y, w, h } } = this;
    let level = new Int8Array(w * h);
    for (let y = 0, k = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, k += 1) {
      const i = board.at(X + x, Y + y);
      if (near[i] <= 6 || (board.occ[i] !== FREE && board.occ[i] !== WET)) continue;
      level[k] = Math.min(levelAt(X + x, Y + y), Math.floor((near[i] - 4) / 3), tops.length - 1);
    }
    // no thin ridges, no thin gaps: every edge has room for its face
    for (let round = 0; round < 3; round += 1) {
      const next = level.slice();
      for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
        const k = y * w + x;
        const l = level[k];
        const side = Math.max(level[k - 1], level[k + 1]);
        const upright = Math.max(level[k - w], level[k + w]);
        if (side < l || upright < l) next[k] = Math.max(0, Math.min(l, Math.min(side < l ? side : l, upright < l ? upright : l)));
        else if (Math.min(level[k - 1], level[k + 1]) > l && Math.min(level[k - w], level[k + w]) > l) next[k] = l + 1;
      }
      level = next;
    }
    const get = (x, y) => level[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const l = level[y * w + x];
      let above = 0;
      for (let r = 1; r <= tall; r += 1) above = Math.max(above, get(x, y - r));
      above = Math.max(above, get(x - 1, y), get(x + 1, y), get(x, y + 1), get(x - 1, y - 1), get(x + 1, y - 1), get(x - 1, y + 1), get(x + 1, y + 1));
      const i = board.at(X + x, Y + y);
      if (above > l) {
        if (board.occ[i] !== FREE && board.occ[i] !== WET) continue;
        board.surf[i] = CLIFF;
        board.occ[i] = BUILT;
        high[i] = above;
      } else if (l) {
        board.surf[i] = tops[l];
        board.occ[i] = FREE;
        high[i] = l;
      }
    }
    this.touch();
  }

  // Ways up: gaps in the cliffs, so that every terrace big enough to stand on can be reached, by more than one way where
  // it's wide. They lie on even tiles, where the paths look for them.
  // shy(x, y): not here, if it can be helped.
  ramps({ wide = 2, apart = 36, shy = () => false } = {}) {
    const { board, world: { x: X, y: Y, w, h } } = this;
    const { occ, surf } = board;
    // (nobody walks along the world's very edge: what only meets there needs a way up of its own)
    const [left, upper, right, bottom] = [X - board.x0 + 2, Y - board.y0 + 2, X - board.x0 + w - 3, Y - board.y0 + h - 3];
    const open = (i) => occ[i] !== BUILT && occ[i] !== WET && occ[i] !== DRESS && occ[i] !== YARD;
    const rock = (i) => occ[i] === BUILT && surf[i] === CLIFF;
    const label = new Int16Array(board.w * board.h);
    const sizes = [0];
    const queue = [];
    this.each((start, sx, sy) => {
      if (label[start] || !open(start) || sx < X + 2 || sy < Y + 2 || sx > X + w - 3 || sy > Y + h - 3) return;
      const id = sizes.length;
      sizes.push(0);
      queue.length = 0;
      queue.push(start);
      label[start] = id;
      for (let k = 0; k < queue.length; k += 1) {
        const i = queue[k];
        sizes[id] += 1;
        const x = i % board.w;
        const y = (i - x) / board.w;
        if (x > left && !label[i - 1] && open(i - 1)) label[i - 1] = id, queue.push(i - 1);
        if (x < right && !label[i + 1] && open(i + 1)) label[i + 1] = id, queue.push(i + 1);
        if (y > upper && !label[i - board.w] && open(i - board.w)) label[i - board.w] = id, queue.push(i - board.w);
        if (y < bottom && !label[i + board.w] && open(i + board.w)) label[i + board.w] = id, queue.push(i + board.w);
      }
    });
    const found = [];
    // `wide` columns of rock, up to five deep, with the same rock on both sides; from the foot (x, y) towards (dx, dy).
    // crooked: the rock may be deeper on one side, for a terrace that has no straight edge at all
    const look = (x, y, dx, dy, crooked) => {
      const i = board.at(x, y);
      const step = dx + dy * board.w;
      const side = dy ? 1 : board.w;
      if (!label[i] || !rock(i + step)) return;
      let deep = 0;
      let least = 9;
      for (let q = 0; q < wide; q += 1) {
        if (!label[i + side * q] || !rock(i + side * q + step)) return;
        let k = 1;
        while (k < 6 && rock(i + side * q + step * (k + 1))) k += 1;
        deep = Math.max(deep, k);
        least = Math.min(least, k);
      }
      if (deep > 5 || deep - least > (crooked ? 2 : 0)) return;
      const [a, b] = [label[i], label[i + step * (deep + 1)]];
      for (let q = 0; q < wide; q += 1) if (label[i + side * q + step * (deep + 1)] !== b) return;
      if (!b || (a === b && (crooked || !dy))) return;
      const wall = (at) => rock(at + step) || (crooked && rock(at + step * 2));
      if (!wall(i - side) || !wall(i + side * wide)) return;
      if (Math.min(sizes[a], sizes[b]) < 24) return;
      let even = 0; // how straight the edge runs here
      for (const q of [-3, -2, wide + 1, wide + 2]) if (rock(i + side * q + step) && label[i + side * q]) even += 1;
      const last = crooked || shy(x, y);
      found.push({ x, y, dx, dy, deep, a, b, last, rank: (last ? 100 : 0) + (crooked ? 100 : 0) + (dy ? 0 : 9) - even * 1.4 + noise(x, y, this.s) * 6 });
    };
    for (const crooked of [false, true]) {
      for (let y = Y + 8; y < Y + h - 3; y += 1) for (let x = X + 4; x < X + w - 6; x += 2) look(x, y, 0, -1, crooked);
      for (let y = Y + 4; y < Y + h - 6; y += 2) for (let x = X + 8; x < X + w - 8; x += 1) for (const dx of [-1, 1]) look(x, y, dx, 0, crooked);
    }
    found.sort((p, q) => p.rank - q.rank);
    const root = sizes.map((_, k) => k);
    const top = (k) => (root[k] === k ? k : (root[k] = top(root[k])));
    const cut = [];
    const carve = (c) => {
      for (let k = 1; k <= c.deep; k += 1) for (let q = 0; q < wide; q += 1) {
        const i = board.at(c.x + c.dx * k + (c.dy ? q : 0), c.y + c.dy * k + (c.dy ? 0 : q));
        surf[i] = PATH;
        occ[i] = KEEP;
      }
      board.keep(c.x - 1, c.y - (c.dy ? c.deep + 2 : 1), wide + 2, c.dy ? c.deep + 4 : wide + 2);
      cut.push(c);
    };
    for (const c of found) if (top(c.a) !== top(c.b)) {
      root[top(c.a)] = top(c.b);
      carve(c);
    }
    for (const c of found) if (c.dy && c.a !== c.b && !c.last && cut.length < 26 && !cut.some((o) => Math.hypot(o.x - c.x, (o.y - c.y) * 1.6) < apart)) carve(c);
    this.touch();
    return cut;
  }

  // The sea along one side of the world. reach: how far it comes in · quays: [{ t, half, reach }] stretches where the
  // shore is straight (somebody built there) · capes: [{ t, by, wide }] land that goes out into it.
  shore(side, { reach = 30, quays = [], capes = [], sand = 3.4, wave = 11, join = null } = {}) {
    const { board, near, water, s, world: { x: X, y: Y, w, h } } = this;
    const lying = side % 2 === 1;
    const at = (t) => {
      let r = reach + (smooth(t, 3, 27, s + 11) - 0.5) * wave + (smooth(t, 50, 8, s + 12) - 0.5) * 5;
      for (const cape of capes) r -= cape.by * Math.exp(-(((t - cape.t) / cape.wide) ** 2) * 1.6);
      if (join) r = join(t, r);
      for (const quay of quays) {
        const off = Math.max(0, Math.abs(t - quay.t) - quay.half);
        const pull = Math.min(1, off / 9);
        r = quay.reach + (r - quay.reach) * pull * pull * (3 - 2 * pull);
      }
      return r;
    };
    const length = lying ? w : h;
    const first = lying ? X : Y;
    const line = Array.from({ length }, (_, k) => at(first + k));
    const strip = Array.from({ length }, (_, k) => {
      const t = first + k;
      const built = quays.some((quay) => Math.abs(t - quay.t) <= quay.half);
      return built ? 0 : Math.max(1.4, sand + (smooth(t, 77, 13, s + 13) - 0.5) * sand * 1.7);
    });
    this.each((i, x, y) => {
      const t = (lying ? x - X : y - Y);
      const from = side === 1 ? Y + h - 1 - y : side === 3 ? y - Y : side === 0 ? X + w - 1 - x : x - X;
      const r = line[t];
      if (from >= r + strip[t]) return;
      if (near[i] <= 2 || (board.occ[i] !== FREE && board.occ[i] !== WET)) return;
      if (from < r) {
        board.surf[i] = WATER;
        board.occ[i] = WET;
        water[i] = DEEP;
        board.through[i] = 0;
      } else if (board.occ[i] === FREE) board.surf[i] = BEACH;
    });
    this.coast = { side, lying, at: (t) => line[clamp(Math.round(t) - first, 0, length - 1)] };
    this.touch();
    return this.coast;
  }

  // The tile where the sea begins at t (x of a shore that runs west to east, y of one that runs north to south).
  edgeOf(t) {
    const { side, at } = this.coast;
    const { x: X, y: Y, w, h } = this.world;
    const r = Math.floor(at(t));
    return side === 1 ? Y + h - r : side === 3 ? Y + r - 1 : side === 0 ? X + w - r : X + r - 1;
  }

  // An island out at sea, with a beach all around.
  isle(cx, cy, rx, ry) {
    const { board, water, s } = this;
    board.each(Math.floor(cx - rx * 1.5), Math.floor(cy - ry * 1.5), Math.ceil(rx * 3), Math.ceil(ry * 3), (i, x, y) => {
      if (!water[i]) return;
      const r = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + (smooth(x, y, 4, s + 21) - 0.5) * 0.4;
      if (r > 1.16) return;
      board.surf[i] = r > 0.8 ? BEACH : GROUND;
      board.occ[i] = FREE;
      water[i] = 0;
    });
    this.touch();
  }

  // ---- room for something

  // The best open box of w × h tiles near a point (its middle), on even tiles, `gap` tiles from everything else.
  room(w, h, { x, y, level = null, gap = 1, area = this.world, clear = 3, far = Infinity }) {
    const { board, near, high } = this;
    const { x: X, y: Y } = this.world;
    const { taken } = this.hard();
    let best = null;
    const x1 = Math.min(X + this.world.w - 2, area.x + area.w) - w;
    const y1 = Math.min(Y + this.world.h - 2, area.y + area.h) - h;
    for (let py = Math.max(Y + 2, area.y + ((area.y - Y) & 1)); py <= y1; py += 2) for (let px = Math.max(X + 2, area.x + ((area.x - X) & 1)); px <= x1; px += 2) {
      const value = Math.hypot(px + w / 2 - x, (py + h / 2 - y) * 1.15);
      if (value > far || (best && value >= best.value) || taken(px - gap, py - gap, w + gap * 2, h + gap * 2)) continue;
      const i = board.at(px + (w >> 1), py + (h >> 1));
      if (near[i] < clear + Math.min(w, h) / 2 || (level !== null && high[i] !== level)) continue;
      best = { x: px, y: py, value };
    }
    return best;
  }

  // Sets a sketch down with its corner at (x, y) and remembers what it brings.
  settle(sketch, x, y, { id, kind = null, name = null, road = 2, island = false } = {}) {
    const { board, wild } = this;
    const { w, h } = sketch;
    setDown(board, { board: sketch.board, box: { x: 0, y: 0, w, h } }, x, y);
    if (id) this.claimed({ x, y, w, h });
    // and the ground before its gates, or the next place stands in the road
    if (id) for (const gate of sketch.gates) {
      const [dx, dy] = DIRS[gate.dir];
      const [gx, gy] = [Math.floor(x + gate.x + dx * 3.5), Math.floor(y + gate.y + dy * 3.5)];
      this.claimed({ x: gx - (dx ? 3 : 2), y: gy - (dy ? 3 : 2), w: dx ? 6 : 5, h: dy ? 6 : 5 });
    }
    board.each(x, y, w, h, (i, tx, ty) => {
      const open = sketch.board.occ[(ty - y) * w + tx - x];
      if (open === FREE) wild[i] = Math.round(sketch.wild * 10) + 1;
      if (open === WAY || open === FLOOR) board.net[i] = 1;
    });
    const move = (p) => ({ ...p, x: p.x + x, y: p.y + y });
    const px = (p) => ({ ...p, x: p.x + x * TILE, y: p.y + y * TILE });
    if (name) this.spots.push({ id, kind, name, x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, ...(island && { island }) });
    for (const b of sketch.habitats) this.habitats.push(move(b));
    for (const r of sketch.rides) this.rides.push(px(r));
    for (const p of sketch.stops) this.stops.push(px({ x: p.x * TILE, y: p.y * TILE }));
    const site = { id, x, y, w, h, road, gates: sketch.gates.map(move), island };
    if (sketch.exit) site.exit = { at: px(sketch.exit.at), ask: px(sketch.exit.ask), arrive: px(sketch.exit.arrive) };
    this.sites.push(site);
    this.touch();
    return site;
  }

  claimed({ x, y, w, h }) {
    this.board.each(x, y, w, h, (i) => (this.claim[i] = 1));
    this.touch();
  }

  // One of the places with a name, near a point.
  place(key, point, { mirror = null, ...where } = {}) {
    const scene = SCENES[key];
    const [w, h] = scene.size;
    const spot = this.room(w, h, { ...point, ...where }) ?? this.room(w, h, { ...point, ...where, gap: 0, clear: 1 });
    if (!spot) return null;
    const sketch = new Sketch(this.seed, key, w, h, { mirror });
    scene.draw(sketch);
    return this.settle(sketch, spot.x, spot.y, { id: key, kind: scene.kind, name: sketch.d.pick(scene.name), road: scene.road });
  }

  // Where a way to another place begins, drawn like the others; set down at exactly (x, y).
  passage(key, route, x, y, { mirror = null, ...options } = {}) {
    const scene = PASSAGES[key];
    const [w, h] = scene.size;
    const sketch = new Sketch(this.seed, key, w, h, { mirror });
    scene.draw(sketch, options);
    const site = this.settle(sketch, x, y, { id: key, kind: scene.kind, name: scene.name?.[this.biome] ?? null, road: scene.road });
    this.leave(route, { ...site.exit, boat: null, out: null });
    site.way = route;
    return site;
  }

  leave(route, exit) {
    const way = routesFrom(this.biome).find((r) => r.route.id === route);
    this.exits.push({ route, to: way.to, side: way.side, ...exit });
  }

  // Something on an island: only boats get there.
  island(key, x, y) {
    const scene = SCENES[key];
    const [w, h] = scene.size;
    const sketch = new Sketch(this.seed, key, w, h);
    scene.draw(sketch);
    const [left, top] = [x - (w >> 1), y - (h >> 1)];
    if (!this.board.every(left + 4, top + 3, w - 8, h - 6, (occ) => occ === FREE)) return null;
    // what would stand in the water isn't there
    const wet = (p) => this.board.occAt(Math.floor((p.x + p.w / 2) / TILE) + left, Math.floor((p.y + p.h - 6) / TILE) + top) === WET;
    sketch.board.props = sketch.board.props.filter((p) => !wet(p));
    sketch.board.each(0, 0, w, h, (i, tx, ty) => {
      if (this.board.occAt(tx + left, ty + top) === WET) sketch.board.occ[i] = FREE;
    });
    return this.settle(sketch, left, top, { id: key, kind: scene.kind, name: sketch.d.pick(scene.name), road: 0, island: true });
  }

  // From the roundabout before the Gate to a place's own opening.
  fromGate(gate, width = 4) {
    const { out } = this.settlement.round;
    const goal = (x, y) => Math.abs(x - gate.x) <= 1.5 && Math.abs(y - gate.y) <= 1.5;
    return this.connect({ x: out.x + 2, y: out.y + 2, dir: out.dir }, width, { goal, end: [gate.x, gate.y] });
  }

  // A door nobody mentions: a small path that starts where one wouldn't look leads there.
  hidden(key, route, point) {
    const [w, h] = PASSAGES[key].size;
    const spot = this.room(w, h, { ...point, clear: 1, far: 18 }) ?? this.room(w, h, { ...point, clear: 0, gap: 0 });
    const site = spot && this.passage(key, route, spot.x, spot.y);
    if (site) site.hidden = true;
    return site;
  }

  // A station at the world's edge, on the east or the west side. rails: it brings its line; else it stands on the one at row `line`.
  terminal(key, route, side, { rails, line = null }) {
    const { d, home, world: { x: X, y: Y, w: W, h: H } } = this;
    const [w, h] = PASSAGES[key].size;
    const { taken } = this.hard();
    if (!rails && line !== null) {
      for (let x = side === 2 ? X + 8 : X + W - w - 8, k = 0; k < 30; k += 1, x += side === 2 ? 2 : -2) if (!taken(x, line - 9, w, 9)) return this.passage(key, route, x, line - 9, { rails, mirror: side === 2 });
    }
    const wish = home.y + home.h / 2 + d.int(-22, 22);
    for (let k = 0; k < 90; k += 1) {
      const y = Math.round(wish + (k % 2 ? 1 : -1) * ((k + 1) >> 1)) - (h >> 1);
      const x = side === 2 ? X : X + W - w;
      if (y < Y + 6 || y + h > Y + H - 6 || taken(x, y, w, h)) continue;
      return this.passage(key, route, x, y, { rails: true, mirror: side === 2 });
    }
    return null;
  }

  // The row the works' line runs on at this column, or null.
  lineAt(x) {
    const { board, world: { y: Y, h } } = this;
    for (let y = Y; y < Y + h; y += 1) if (board.surfAt(x, y) === RAIL) return y;
    return null;
  }

  // The town built its own waterfront and the sea before it. What lies to both sides of it becomes open shore. → how far
  // the sea reaches in at t, given how far it would by itself
  townsShore() {
    const { board, water, world: { x: X, y: Y, w, h } } = this;
    const front = [];
    for (let x = X; x < X + w; x += 1) {
      let y = Y + h - 1;
      while (y > Y && board.occAt(x, y) === WET) y -= 1;
      const i = board.at(x, y);
      front.push({ y: y + 1, own: board.occ[i] !== FREE && !board.through[i] });
    }
    const first = front.findIndex((f) => f.own);
    const last = front.findLastIndex((f) => f.own);
    this.each((i, x) => {
      const k = x - X;
      if (first >= 0 && k >= first && k <= last) return void (board.occ[i] === WET && (water[i] = DEEP));
      if (board.occ[i] !== WET && !(board.through[i] && board.occ[i] === WAY)) return;
      board.occ[i] = FREE;
      board.surf[i] = GROUND;
      board.through[i] = 0;
    });
    this.touch();
    return (t, r) => {
      const k = clamp(Math.round(t) - X, 0, w - 1);
      if (first < 0) return r;
      if (k >= first && k <= last) return Y + h - front[k].y;
      const from = Y + h - front[k < first ? first : last].y;
      const off = Math.min(1, (k < first ? first - k : k - last) / 16);
      return from + (r - from) * off * off * (3 - 2 * off);
    };
  }

  // Small finds in the loneliest places, so that it's worth leaving the road. ways: so many of them have a way there (in
  // the rock and over the void nobody gets anywhere else).
  finds(count, ways = 0) {
    const { board, wild, high, s, world: W, d } = this;
    const list = d.shuffle(FINDS[this.biome]);
    const lonely = farFrom(board, (i) => (board.occ[i] !== FREE && board.surf[i] !== CLIFF) || wild[i] > 0, 60);
    const spots = [];
    for (let y = W.y + 6; y < W.y + W.h - 6; y += 3) for (let x = W.x + 7; x < W.x + W.w - 7; x += 3) {
      const i = board.at(x, y);
      if (lonely[i] > 7) spots.push([Math.min(lonely[i], 24) + noise(x, y, s + 71) * 9, x, y]);
    }
    spots.sort((a, b) => b[0] - a[0]);
    const chosen = [];
    let next = 0;
    for (const [, x, y] of spots) {
      if (chosen.length >= count) break;
      if (chosen.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.2) < 17)) continue;
      // fields and ponds lie down in the plain
      const level = high[board.at(x, y)];
      const at = list.findIndex((_, k) => !level || !list[(next + k) % list.length][3]);
      if (at < 0) continue;
      const [w, h, draw] = list[(next + at) % list.length];
      const [left, top] = [x - (w >> 1), y - (h >> 1)];
      if (!board.every(left - 1, top - 1, w + 2, h + 2, (occ, i) => occ === FREE && !this.claim[i] && high[i] === level)) continue;
      const sketch = new Sketch(this.seed, `find-${chosen.length}`, w, h);
      sketch.wild = 0.4;
      draw(sketch);
      this.settle(sketch, left, top, { id: null, road: 0 });
      this.sites.pop(); // nobody built a road to it
      next += at + 1;
      chosen.push([x, y, h]);
    }
    chosen.slice(0, ways).forEach(([x, y, h]) => {
      const foot = { x, y: y - (h >> 1) + h - 1 };
      this.connect(foot, 2, { cars: false, kind: "path", surf: this.biome === "cave" ? GROUND : PATH });
    });
  }

  // The fields of the people in the villages, close together, with room to walk between them.
  fields(each = 2) {
    const { d } = this;
    this.touch();
    for (const site of this.sites.filter((s) => s.hamlet || s.id === "farm")) for (let k = 0; k < each + d.int(0, 1); k += 1) {
      const [w, h] = [d.int(5, 8) * 2, d.int(4, 5) * 2];
      const spot = this.room(w, h, { x: site.x + site.w / 2, y: site.y + site.h / 2, far: 30, clear: 1, gap: 1, level: 0 });
      if (!spot) continue;
      const sketch = new Sketch(this.seed, `field-${site.id}-${k}`, w, h);
      fieldPlot(sketch, d);
      this.settle(sketch, spot.x, spot.y, { id: null, road: 0 });
      this.sites.pop();
      this.claimed({ x: spot.x, y: spot.y, w, h });
    }
  }

  // Houses along the roads out here, where the way is long: `count` stretches of so many tiles. centre: as in the town.
  ribbons(count, { w = 26, h = 22, apart = 34, centre = undefined } = {}) {
    const { board, d, near } = this;
    this.touch();
    const points = d.shuffle(this.lines.filter((line) => line.own && line.width >= 3).flatMap((line) => line.points.filter((_, k) => k % 5 === 2)));
    const chosen = [];
    for (const [x, y] of points) {
      if (chosen.length >= count) break;
      const box = { x: Math.round(x - w / 2), y: Math.round(y - h / 2), w, h };
      if (!this.inside(box.x, box.y, 6) || !this.inside(box.x + w, box.y + h, 6) || near[board.at(Math.floor(x), Math.floor(y))] < 9) continue;
      if (chosen.some((c) => Math.hypot(c.x - x, (c.y - y) * 1.2) < apart)) continue;
      // what belongs to a place with a name, and the slopes, stay as they are
      let open = 0;
      board.each(box.x, box.y, w, h, (i) => (open += board.occ[i] === FREE && !this.claim[i] && !this.high[i] ? 1 : 0));
      if (open < w * h * 0.62) continue;
      const shut = [];
      board.each(box.x, box.y, w, h, (i) => {
        if (board.occ[i] === FREE && (this.claim[i] || this.high[i] || this.water[i])) shut.push(i), (board.occ[i] = KEEP);
      });
      const before = board.buildings.length;
      layHomes(board, this.style, `${this.seed}|ribbon|${chosen.length}`, { within: box, ...(centre && { centre }) });
      for (const i of shut) board.occ[i] = FREE;
      if (board.buildings.length === before) continue;
      this.habitats.push({ kind: "yard", ...box });
      chosen.push({ x, y });
    }
    this.touch();
  }

  // Small craters, here and there.
  craters(count) {
    const { board, d, near, s, world: W } = this;
    for (let k = 0, tries = 0; k < count && tries < count * 12; tries += 1) {
      const r = d.pick([1.8, 2.4, 2.4, 3.2, 4.2]);
      const [x, y] = [d.int(W.x + 6, W.x + W.w - 7), d.int(W.y + 6, W.y + W.h - 7)];
      const e = Math.ceil(r * 1.2) + 1;
      if (near[board.at(x, y)] < e + 3 || !board.every(x - e, y - e, e * 2 + 1, e * 2 + 1, (occ, i) => occ === FREE && board.surf[i] !== CLIFF && !this.wild[i])) continue;
      blob(board, x + 0.5, y + 0.5, r * 1.15, r, WATER, WET, s + k, 0.12);
      this.habitats.push({ kind: "crater", x: x - e - 2, y: y - e - 1, w: e * 2 + 5, h: e * 2 + 3 });
      k += 1;
    }
    this.touch();
  }

  // Something with a wheel in the river: on its right bank, where that runs straight enough.
  onRiver(key, id = key) {
    const { board, water, near, high, home, world: W } = this;
    const scene = SCENES[key];
    const [w, h] = scene.size;
    // where water ends towards the east, row by row
    const banks = Array.from({ length: W.h }, (_, k) => {
      const list = [];
      for (let x = W.x + 6; x < W.x + W.w - w - 4; x += 1) {
        const i = board.at(x, W.y + k);
        if (board.occ[i] === WET && board.occ[i + 1] !== WET && !water[i]) list.push(x);
      }
      return list;
    });
    const { taken } = this.hard();
    const wheel = scene.wheel.length + 1;
    let best = null;
    for (let y = W.y + 6; y + h < W.y + W.h - 6; y += 1) for (const x0 of banks[y - W.y + 1]) {
      const rows = banks.slice(y - W.y, y - W.y + wheel).map((list) => list.find((x) => Math.abs(x - x0) < 7));
      if (rows.some((x) => x === undefined)) continue;
      const x = Math.max(...rows) + 1;
      const middle = board.at(x + (w >> 1), y + (h >> 1));
      if (taken(x, y, w, h) || near[middle] < 8 || high[middle]) continue;
      const off = Math.max(...scene.wheel.map((row) => x - 1 - rows[row]));
      const value = off * 9 + Math.min(Math.abs(y - home.y), Math.abs(y - home.y - home.h));
      if (off < 7 && (!best || value < best.value)) best = { x, y, rows, value };
    }
    if (!best) return null;
    const { x, y, rows } = best;
    for (const row of scene.wheel) for (let tx = rows[row]; tx < x; tx += 1) board.fill(tx, y + row, 1, 1, WATER, WET);
    const sketch = new Sketch(this.seed, key, w, h, { mirror: false });
    scene.draw(sketch);
    return this.settle(sketch, x, y, { id, kind: scene.kind, name: sketch.d.pick(scene.name), road: scene.road });
  }

  // A few houses together, with a name.
  hamlet(key, name, point, { houses = 6, shape = "hamlet", kind = "hamlet", ...where } = {}) {
    const { board } = this;
    const part = homesPiece(this.seed, key, this.style, { houses, shape });
    const { box } = part;
    const [w, h] = [box.w + (box.w & 1), box.h + (box.h & 1)];
    const spot = this.room(w, h, { ...point, ...where }) ?? this.room(w, h, { ...point, ...where, gap: 0, clear: 2 });
    if (!spot) return null;
    const [ox, oy] = [spot.x - box.x, spot.y - box.y];
    setDown(board, part, ox, oy);
    board.each(spot.x, spot.y, box.w, box.h, (i, x, y) => {
      if (part.board.occAt(x - ox, y - oy) === WAY) board.net[i] = 1;
      else if (board.occ[i] === FREE) this.wild[i] = 6;
    });
    for (const street of part.board.streets) this.know(street.way.map(([x, y]) => [x + ox + street.width / 2, y + oy + street.width / 2]), street.width, true);
    this.spots.push({ id: key, kind, name, x: spot.x * TILE, y: spot.y * TILE, w: box.w * TILE, h: box.h * TILE });
    this.claimed({ x: spot.x, y: spot.y, w, h });
    this.habitats.push({ kind: "yard", x: spot.x, y: spot.y, w: box.w, h: box.h });
    const site = { id: key, x: spot.x, y: spot.y, w, h, road: 3, gates: part.mouths.map((m) => ({ x: m.x + ox + 1, y: m.y + oy + 1, dir: m.dir })), hamlet: true };
    this.sites.push(site);
    this.touch();
    return site;
  }

  // ---- streets

  know(points, width, own) {
    if (points.length < 2) return;
    const { board, core } = this;
    const dense = [];
    for (let k = 0; k < points.length; k += 1) {
      const [bx, by] = points[k];
      const [ax, ay] = points[Math.max(0, k - 1)];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let j = k ? 1 : 0; j <= (k ? steps : 0); j += 1) dense.push([ax + ((bx - ax) * j) / steps, ay + ((by - ay) * j) / steps]);
    }
    // where a square lies over a street nobody drives, so no road may end there
    const driven = ([x, y]) => {
      const i = width >= 3 && board.has(Math.floor(x), Math.floor(y)) ? board.at(Math.floor(x), Math.floor(y)) : -1;
      return i < 0 || board.occ[i] === WAY || [BRIDGE, RAIL].includes(board.surf[i]) || (board.occ[i] !== FLOOR && board.surf[i] === ROAD);
    };
    const runs = [];
    for (const p of dense) {
      const wide = driven(p) ? width : Math.min(width, 2);
      if (runs.at(-1)?.wide !== wide) runs.push({ wide, part: [] });
      runs.at(-1).part.push(p);
    }
    const longest = Math.max(0, ...runs.filter((run) => run.wide >= 3).map((run) => run.part.length));
    for (const { wide, part } of runs) {
      // (nor on the bit that's left behind the square)
      const cars = wide >= 3 && (part.length === longest || part.length > 9);
      const mark = (own ? 2 : 1) | (cars ? 4 : 0);
      for (const [x, y] of part) for (const [tx, ty] of [[Math.floor(x), Math.floor(y)], [Math.floor(x - 0.6), Math.floor(y - 0.6)]]) if (board.has(tx, ty)) core[board.at(tx, ty)] |= mark;
      this.lines.push({ width: cars ? wide : Math.min(wide, 2), own, points: part });
    }
  }

  // The nearest point in the middle of a street, for cars or for anybody.
  nearest(x, y, { cars = false, within = 5, skip = null } = {}) {
    let best = null;
    let limit = within * within;
    for (const line of this.lines) {
      if ((cars && line.width < 3) || line === skip) continue;
      for (const [px, py] of line.points) {
        const far = (px - x) ** 2 + (py - y) ** 2;
        if (far < limit) (limit = far), (best = [px, py]);
      }
    }
    return best;
  }

  // The cheapest way over open ground from a point to wherever `goal(x, y, i)` says yes, as points in tiles; it wanders
  // a little, joins what's there and keeps off the yards. hard: straight pieces and right angles instead.
  route(from, goal, { width = 2, straight = false, limit = 5200 } = {}) {
    const { board, near, world: { x: X, y: Y, w, h } } = this;
    const { hard } = this.hard();
    const gw = w >> 1;
    const gh = h >> 1;
    const turns = straight ? 4 : 1;
    this.cost ??= new Int32Array(gw * gh * 4).fill(FAR);
    this.from ??= new Int32Array(gw * gh * 4);
    this.price ??= new Int16Array(gw * gh);
    const { cost, from: came, price } = this;
    price.fill(0);
    const touched = [];
    const buckets = [];
    const start = { x: clamp(Math.floor((from.x - X) / 2), 0, gw - 1), y: clamp(Math.floor((from.y - Y) / 2), 0, gh - 1) };
    const r = width > 2 ? 2 : 1;
    const priceOf = (cx, cy) => {
      const k = cy * gw + cx;
      if (price[k]) return price[k];
      const x = X + cx * 2 + 1;
      const y = Y + cy * 2 + 1;
      const early = Math.abs(cx - start.x) + Math.abs(cy - start.y) <= 3;
      let value = -1;
      if (!hard(x - r, y - r, r * 2, r * 2) || (early && !hard(x - 1, y - 1, 2, 2))) {
        const i = board.at(x, y);
        const occ = board.occ[i];
        value = occ === WAY ? 5 : occ === FLOOR ? (width > 2 ? (early ? 60 : -1) : 34) : occ === LINE ? 16 : (occ === DRESS ? 9 : 0) + 10 + Math.floor(noise(cx >> 1, cy >> 1, this.s + 5) * (straight ? 2 : 9)) + (near[i] < 3 ? 5 : 0);
        if (cx < 2 || cy < 2 || cx > gw - 3 || cy > gh - 3) value += 20;
      }
      return (price[k] = value);
    };
    const push = (state, value, parent) => {
      if (value >= cost[state] || value > limit) return;
      if (cost[state] === FAR) touched.push(state);
      cost[state] = value;
      came[state] = parent;
      (buckets[value] ??= []).push(state);
    };
    const first = start.y * gw + start.x;
    if (straight) for (let dir = 0; dir < 4; dir += 1) push(first * 4 + dir, dir === from.dir ? 0 : 12, -1);
    else push(first, 0, -1);
    let found = -1;
    for (let value = 0; value < buckets.length && found < 0; value += 1) {
      const bucket = buckets[value];
      if (!bucket) continue;
      for (const state of bucket) {
        if (cost[state] !== value) continue;
        const cell = straight ? state >> 2 : state;
        const cx = cell % gw;
        const cy = (cell - cx) / gw;
        const x = X + cx * 2 + 1;
        const y = Y + cy * 2 + 1;
        if (value > 0 && goal(x, y, board.at(x, y))) {
          found = state;
          break;
        }
        if (straight) {
          for (let turn = 0; turn < 4; turn += 1) {
            if (turn === 2) continue;
            const dir = ((state & 3) + turn) % 4;
            const [nx, ny] = [cx + DIRS[dir][0], cy + DIRS[dir][1]];
            if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
            const step = priceOf(nx, ny);
            if (step > 0) push((ny * gw + nx) * 4 + dir, value + step + (turn ? 46 : 0), state);
          }
          continue;
        }
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const [nx, ny] = [cx + dx, cy + dy];
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const step = priceOf(nx, ny);
          if (step < 0) continue;
          if (dx && dy) {
            if (priceOf(cx, ny) < 0 || priceOf(nx, cy) < 0) continue;
            push(ny * gw + nx, value + Math.round(step * 1.41), state);
          } else push(ny * gw + nx, value + step, state);
        }
      }
    }
    const way = [];
    for (let state = found; state >= 0; state = came[state]) {
      const cell = straight ? state >> 2 : state;
      const cx = cell % gw;
      way.push([X + cx * 2 + 1, Y + ((cell - cx) / gw) * 2 + 1]);
    }
    for (const state of touched) cost[state] = FAR;
    way.touched = touched.length;
    return found < 0 || turns === 0 ? null : way.reverse();
  }

  // Makes a way of cells a line one likes to follow: through every few of its points in a curve, unless that would run
  // into something.
  soften(cells, width) {
    const { hard } = this.hard();
    const r = Math.max(0.9, width / 2 - 0.4);
    const clear = (x, y) => !hard(Math.floor(x - r + 0.5), Math.floor(y - r + 0.5), Math.round(r * 2), Math.round(r * 2));
    const marks = [];
    for (let k = 0; k < cells.length - 1; k += 4) marks.push(k);
    if (cells.length - 1 - marks.at(-1) < 3 && marks.length > 1) marks.pop();
    marks.push(cells.length - 1);
    const out = [cells[0]];
    for (let m = 1; m < marks.length; m += 1) {
      const p = [marks[Math.max(0, m - 2)], marks[m - 1], marks[m], marks[Math.min(marks.length - 1, m + 1)]].map((k) => cells[k]);
      const curve = [];
      let free = true;
      for (let j = 1; j <= 8; j += 1) {
        const t = j / 8;
        const bend = (a) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t * t * t);
        const at = [bend(0), bend(1)];
        // (right at its ends it leaves a gate or meets a street: there it can't be clear)
        const [first, last] = [cells[0], cells.at(-1)];
        if (!clear(...at) && Math.hypot(at[0] - first[0], at[1] - first[1]) > 3 && Math.hypot(at[0] - last[0], at[1] - last[1]) > 1.6) free = false;
        curve.push(at);
      }
      if (free) out.push(...curve);
      else out.push(...cells.slice(marks[m - 1] + 1, marks[m] + 1));
    }
    return out;
  }

  // Builds a street along a line: over open ground, over water as a bridge, across the works' line.
  // faint: hardly to be seen, here and there a trodden spot. known: whether other streets may end at it already.
  lay(points, width, { kind = "country", surf = width >= 3 ? ROAD : PATH, out = null, square = false, faint = false, known = true } = {}) {
    const { board } = this;
    const wet = surf === PATH ? 0.25 : 0.12;
    const cover = (x, y) => {
      if (!board.has(x, y)) return;
      const i = board.at(x, y);
      if (this.fell.has(i)) {
        this.gone.add(this.fell.get(i));
        this.fell.delete(i);
        board.occ[i] = FREE;
      }
      const occ = board.occ[i];
      if (occ === BUILT || occ === DRESS || occ === YARD) return;
      if (occ === FLOOR && (width < 3 || ![PARK, LOT, ALLEY, GROUND].includes(board.surf[i]))) return void (board.net[i] = 1);
      if (occ === FLOOR) board.surf[i] = surf;
      if ((occ === FREE || occ === KEEP) && faint) board.surf[i] = noise(x, y, this.s + 7) < 0.26 ? surf : board.surf[i];
      else if (occ === FREE || occ === KEEP) board.surf[i] = surf;
      else if (occ === WET) {
        board.surf[i] = BRIDGE;
        this.water[i] = 0;
      } else if (occ === WAY && width >= 3 && [WALK, PATH, ALLEY].includes(board.surf[i])) board.surf[i] = surf;
      if (occ !== LINE) board.occ[i] = WAY;
      board.net[i] = 1;
      board.through[i] = 0;
    };
    if (square) along(points, 0.72, (x, y, px, py) => {
      const [ax, ay] = [Math.round(px - width / 2), Math.round(py - width / 2)];
      for (let ty = ay; ty < ay + width; ty += 1) for (let tx = ax; tx < ax + width; tx += 1) cover(tx, ty);
    });
    else along(points, width / 2 + wet, cover);
    // the same line as tiles, one step at a time, and as points a tile apart (the streets' map is made of them)
    const way = [];
    const line = [points[0]];
    for (let k = 0; k < points.length; k += 1) {
      const [ax, ay] = points[Math.max(0, k - 1)];
      const [bx, by] = points[k];
      const pieces = Math.ceil(Math.hypot(bx - ax, by - ay));
      for (let j = 1; k && j <= pieces; j += 1) line.push([ax + ((bx - ax) * j) / pieces, ay + ((by - ay) * j) / pieces]);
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
    if (way.length > 1) board.streets.push({ kind, width, way, line, ...(out && { out }) });
    if (known) this.know(points, width, true);
    return points;
  }

  // A road or a path from a point to the nearest street (or to `goal`), in the way this place builds them.
  connect(from, width, { goal = null, end = null, cars = width >= 3, own = false, kind, surf, faint, first = [] } = {}) {
    const straight = this.straight && width >= 3;
    const want = (cars ? 4 : 0) | (own ? 2 : 0);
    const { core } = this;
    const near = goal ?? ((x, y, i) => {
      const mark = core[i] | core[i - 1] | core[i - this.board.w] | core[i - 1 - this.board.w];
      return mark && (mark & want) === want;
    });
    const dir = from.dir ?? 0;
    const lead = from.dir === undefined ? { x: from.x, y: from.y } : { x: from.x + DIRS[dir][0] * 2.5, y: from.y + DIRS[dir][1] * 2.5, dir };
    const cells = this.route(lead, near, { width, straight });
    if (!cells) return null;
    const last = cells.at(-1);
    const stop = end ?? (goal ? null : this.nearest(last[0], last[1], { cars, within: 6 }));
    let line;
    if (straight) {
      // corners as they are, the ends on their middles
      const off = width % 2 ? 0.5 : 0;
      line = cells.map(([x, y]) => [x + off, y + off]);
    } else line = this.soften(cells, width);
    line = [...first, [from.x, from.y], ...line];
    if (stop) line.push(stop);
    if (straight) line = square(line);
    return this.lay(line, width, { kind, surf, faint, square: straight });
  }
}

// A field and what's around it: a fence, a hedge or nothing.
function fieldPlot(k, d) {
  const look = d.pick(["fence", "hedge", null, null]);
  const rim = look ? 1 : 0;
  k.wild = 0.2;
  k.floor(rim, rim, k.w - rim * 2, k.h - rim * 2, FIELD);
  if (look) k.fence(0, 0, k.w, k.h, { kind: look, gaps: [[d.int(2, k.w - 5), k.h - 1, 3]], whole: 0.9 });
  if (d.chance(0.25)) k.put("scarecrow", k.w >> 1, k.h >> 1, { over: true });
  k.home("field", 0, 0, k.w, k.h);
}

// ---------------------------------------------------------------- the ways out

const NAMES = {
  port: { meadow: ["The little harbour", "Ferry landing"], sand: ["The dhow harbour", "Salt landing"], harbor: ["West landing", "East landing"] },
  climb: { meadow: "The high pass", snow: "The lower gate" },
};
const across = (side) => (side % 2 ? "x" : "y");

// The road to another place: out to the world's edge and on, a sign beside its end.
function roadOut(land, route, shift = 0) {
  const { board, world: { x: X, y: Y, w, h }, home, settlement } = land;
  const { side } = routesFrom(land.biome).find((r) => r.route.id === route);
  const [ox, oy] = DIRS[side];
  const axis = across(side);
  const out = side === GATE_SIDE[land.biome] ? settlement.round?.out : null;
  const start = out && { x: out.x + 2, y: out.y + 2, dir: out.dir };
  const [low, high] = axis === "x" ? [X + 18, X + w - 18] : [Y + 14, Y + h - 14];
  const wish = clamp(Math.round((start?.[axis] ?? home[axis] + (axis === "x" ? home.w : home.h) / 2) + shift), low, high);
  // `deep` tiles in from the edge, `off` beside the middle
  const at = (t) => (deep, off = 0) => (side === 0 ? [X + w - deep, t + off] : side === 2 ? [X + deep, t + off] : side === 1 ? [t + off, Y + h - deep] : [t + off, Y + deep]);
  const { hard } = land.hard();
  let t = wish;
  for (let k = 0; k < 60; k += 1) {
    const tryAt = wish + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * 2;
    if (tryAt < low || tryAt > high) continue;
    const box = unite([at(tryAt)(1, -5), at(tryAt)(19, 5)].map(([x, y]) => ({ x: x - 1, y: y - 1, w: 2, h: 2 })));
    if (hard(box.x + (side === 0 ? -1 : 0), box.y + (side === 1 ? -1 : 0), box.w - (axis === "y" ? 1 : 0), box.h - (axis === "x" ? 1 : 0))) continue;
    t = tryAt;
    break;
  }
  if ((t - (axis === "x" ? X : Y)) % 2 === 0) t += 1; // on the middle of the cells the roads are looked for on
  const p = at(t);
  const last = land.lay([p(17), p(-5)], 4, { kind: "out", out: route });
  const inner = { x: p(17)[0], y: p(17)[1] };
  let whole = last;
  if (start) {
    const line = land.connect(start, 4, { goal: (x, y) => Math.abs(x - inner.x) <= 1 && Math.abs(y - inner.y) <= 1, end: [inner.x, inner.y], kind: "country" });
    if (line) whole = [...line, ...last.slice(1)];
  } else land.connect({ ...inner, dir: (side + 2) % 4 }, 4, { kind: "country" }) ?? land.connect(inner, 3);
  // the sign, on the side where it hides nothing
  const [sx, sy] = axis === "y" ? p(12, -3) : p(12, 4.5);
  const at0 = { x: Math.round(sx * TILE - 24), y: Math.round((sy + (axis === "y" ? 0.4 : 0)) * TILE - THING_SIZES.roadsign.h) };
  stand(land, "roadsign", at0);
  const ask = unite([p(8, -2), p(0, 2)].map(([x, y]) => ({ x, y, w: 0, h: 0 })));
  const [ax, ay] = p(12.5);
  land.leave(route, {
    at: at0,
    ask: { x: ask.x * TILE, y: ask.y * TILE, w: ask.w * TILE, h: ask.h * TILE },
    arrive: { x: (ax + oy) * TILE, y: (ay - ox) * TILE, dir: ((side + 2) % 4) * 2 }, // on the right of the road, as one comes in
    boat: null,
    out: whole.map(([x, y]) => [x * TILE, y * TILE]),
  });
  board.each(Math.floor(at0.x / TILE), Math.floor(at0.y / TILE), 3, 4, (i) => {
    if (board.occ[i] === FREE) board.occ[i] = KEEP;
  });
}

// Keeps the ground under one of the ways' things.
function stand(land, kind, at) {
  const { board } = land;
  for (const r of THING_SIZES[kind].solids) blockedTiles({ x: at.x + r.x, y: at.y + r.y, w: r.w, h: r.h }, (tx, ty) => {
    if (board.has(tx, ty)) board.occ[board.at(tx, ty)] = BUILT;
  });
  land.touch();
}

// The mountain path at the world's edge (`up`: at its top, in the north; else at its foot, in the south), under its arch.
function pathOut(land, route, x, up, houses = null) {
  const { board, settlement, world: { y: Y, h } } = land;
  const { side } = routesFrom(land.biome).find((r) => r.route.id === route);
  const cx = x + ((x - land.world.x) & 1);
  const y = (deep) => (up ? Y + deep : Y + h - deep);
  land.each((i) => {
    if (board.occ[i] === FREE) board.occ[i] = KEEP;
  }, { x: cx - 3, y: up ? Y : Y + h - 14, w: 6, h: 14 });
  land.touch();
  // past the empty houses, when there are any, and on to the nearest street: in the mountains from the Gate if it faces them
  const top = { x: cx, y: y(13), dir: up ? 1 : 3 };
  const to = (gate) => ({ goal: (gx, gy) => Math.abs(gx - gate.x) <= 1.5 && Math.abs(gy - gate.y) <= 1.5, end: [gate.x, gate.y], cars: false, kind: "path" });
  const gate = side === GATE_SIDE[land.biome] ? settlement.round?.out : null;
  const start = gate && { x: gate.x + 2, y: gate.y + 2, dir: gate.dir };
  let foot = top;
  if (houses) {
    const [a, b] = [...houses.gates].sort((p, q) => Math.hypot(p.x - top.x, p.y - top.y) - Math.hypot(q.x - top.x, q.y - top.y));
    if (land.connect(top, 2, to(a))) foot = { ...b };
    houses.gates = [];
  }
  if (start) {
    // the road ends at a place to turn round, and from there one walks
    const turn = { x: clamp(Math.round((start.x + foot.x) / 2), start.x - 12, start.x + 12), y: Math.round(start.y + DIRS[gate.dir][1] * 9) };
    const spot = land.room(12, 10, { ...turn, clear: -9, gap: 0 });
    if (spot) {
      const [tx, ty] = [spot.x + 6, spot.y + 5];
      blob(board, tx, ty, 5.4, 4, ALLEY, WAY, land.s + 61, 0.1);
      land.connect(start, 4, { goal: (gx, gy) => Math.abs(gx - tx) <= 1.5 && Math.abs(gy - ty) <= 1.5, end: [tx, ty] });
      land.connect(foot, 2, { goal: (gx, gy) => Math.abs(gx - tx) <= 1.5 && Math.abs(gy - ty) <= 1.5, end: [tx, ty], cars: false, kind: "path" }) ?? land.connect({ x: foot.x, y: foot.y }, 2, { cars: false, kind: "path" });
      land.stops.push({ x: tx * TILE, y: ty * TILE });
    }
  } else land.connect(foot, 2, { cars: false, kind: "path" }) ?? land.connect({ x: foot.x, y: foot.y }, 2, { cars: false, kind: "path" });
  land.lay([[cx, y(-2)], [cx, y(13)]], 2, { kind: "path" });
  const at = { x: cx * TILE - 32, y: up ? (Y + 6) * TILE - 60 : (Y + h - 3) * TILE - 60 };
  stand(land, "trailhead", at);
  const post = at.y + 44;
  land.leave(route, {
    at,
    ask: up ? { x: at.x + 14, y: Y * TILE, w: 36, h: post - Y * TILE + 6 } : { x: at.x + 14, y: post + 6, w: 36, h: (Y + h) * TILE - post - 6 },
    arrive: { x: cx * TILE, y: up ? at.y + 98 : at.y - 6, dir: up ? 2 : 6 },
    boat: null,
    out: null,
  });
  const [px, py] = [cx - 7, up ? Y + 1 : Y + h - 12];
  land.claimed({ x: px, y: py, w: 14, h: 11 });
  land.spots.push({ id: "pass", kind: "pass", name: NAMES.climb[land.biome], x: px * TILE, y: py * TILE, w: 14 * TILE, h: 11 * TILE });
}

// A small harbour where the shore is straight: a quay, jetties, the ferryman's hut, houses that look at the water, and
// the road that comes down between them. `t`: its middle along the shore.
function harbour(land, route, t, { half = 14, name, id = "port", asks = null, houses = 6 }) {
  const { board, water, coast, world: { x: X, y: Y, w, h } } = land;
  const d = dice(land.seed, "harbour", id);
  const edge = land.edgeOf(t);
  const south = coast.side === 1;
  // along the shore from a, `b` tiles out to sea (below 0: inland)
  const box = (a, b, la, lb) => (south ? { x: a, y: edge + b, w: la, h: lb } : coast.side === 2 ? { x: edge - b - lb + 1, y: a, w: lb, h: la } : { x: edge + b, y: a, w: lb, h: la });
  const spot = (a, b) => (south ? { x: a, y: edge + b } : coast.side === 2 ? { x: edge + 1 - b, y: a } : { x: edge + b, y: a });
  const fill = (r, surf, occ) => board.each(r.x, r.y, r.w, r.h, (i) => {
    if (board.occ[i] === BUILT && surf !== null) return;
    if (surf !== null) board.surf[i] = surf;
    board.occ[i] = occ;
    if (occ === WAY) board.net[i] = 1;
    if (surf === BRIDGE) water[i] = 0;
  });
  // the ground behind the quay belongs to it
  const whole = box(t - half, -4, half * 2, 4);
  fill(whole, WALK, FLOOR);
  fill(box(t - half, -2, half * 2, 1), null, WAY);
  // the jetties: the ferry's with a head, two small ones
  const small = half - 4;
  fill(box(t - 1, -1, 3, 10), BRIDGE, WAY);
  fill(box(t - 5, 8, 11, 2), BRIDGE, WAY);
  fill(box(t + small, 0, 2, d.int(5, 7)), BRIDGE, WAY);
  fill(box(t - small - 1, 0, 2, d.int(5, 7)), BRIDGE, WAY);
  land.touch();
  const middle = [t + 0.5, t + 0.5];
  const road = south ? { x: middle[0], y: edge - 3, dir: 3 } : { x: spot(0, -3).x, y: middle[1], dir: coast.side === 2 ? 0 : 2 };
  const inland = south ? [road.x, edge - 13] : [spot(0, -13).x, road.y];
  // the hut beside the way down to the jetty
  const hut = south ? { x: (t + 3) * TILE, y: (edge - 4) * TILE - 56 + 4 } : { x: coast.side === 2 ? (edge + 5) * TILE : (edge - 8) * TILE, y: (t - 1) * TILE - 56 };
  stand(land, "pier", hut);
  board.each(Math.floor(hut.x / TILE), Math.floor(hut.y / TILE), 4, 5, (i) => {
    if (board.occ[i] === FREE) board.occ[i] = KEEP;
  });
  const down = land.lay([[road.x, road.y], inland], 3, { kind: "country", known: false });
  // the houses
  const kinds = land.biome === "harbor" ? ["shop", "house", "hut", "hut"] : ["house", "shop", "hut", "house"];
  const put = (kind, x, y) => {
    const size = { house: [d.int(20, 28) * 2, d.int(25, 32) * 2], shop: [d.int(26, 34) * 2, d.int(25, 33) * 2], hut: [d.int(15, 20) * 2, d.int(19, 24) * 2] }[kind];
    const tw = Math.ceil(size[0] / TILE);
    const th = Math.ceil(size[1] / TILE);
    if (!board.every(x, y - th, tw, th, (occ) => occ === FREE) || !board.every(x, y, tw, 1, (occ) => occ !== BUILT && occ !== WET)) return 0;
    board.fill(x, y - th, tw, th, null, BUILT);
    board.keep(x, y, tw, 1);
    board.buildings.push({ kind, x: x * TILE + ((tw * TILE - size[0]) >> 1), y: y * TILE - size[1], w: size[0], h: size[1], floors: size[1] >= 62 ? 2 : 1, variant: d.int(0, 3), seed: d.int(0, 1e6) });
    return tw;
  };
  let left = houses;
  if (south) for (const [from, to] of [[t - half, t - 3], [t + 8, t + half + 2]]) for (let x = from; x < to && left > 0; ) {
    const wide = put(d.pick(kinds), x, edge - 4 - d.pick([0, 0, 1]));
    if (wide) left -= 1;
    x += wide ? wide + d.int(1, 2) : 1;
  }
  else for (let y = t - half + 5, k = 0; y < t + half && left > 0; y += 7) for (const deep of [-5, -10]) {
    if (Math.abs(y - t) < 7 && y >= t - 6 && y - t < 6) continue;
    const at = spot(0, deep);
    if (put(d.pick(kinds), at.x + (k++ % 2), y)) left -= 1;
  }
  // what lies about on a quay, never before a house: its door may be anywhere in its front
  const doorless = (x, y, wide) => board.every(x - 1, y - 1, wide + 2, 1, (occ) => occ !== BUILT);
  const goods = land.biome === "harbor" ? ["fishracks", "crates", "barrel", "crate", "bollard"] : ["crates", "barrel", "crate", "crates", "bench"];
  for (let k = 0, tries = 0; k < 7 && tries < 60; tries += 1) {
    const a = d.int(t - half, t + half - 3);
    if ([t - small - 1, t - 0.5, t + small].some((jetty) => Math.abs(a - jetty) < 3)) continue; // the way onto the jetties
    const r = box(a, d.pick([-4, -1]), 2, 1);
    const kind = d.pick(goods);
    const foot = footOf(kind);
    if (!board.every(r.x, r.y, foot.w, foot.h, (occ, i) => occ === FLOOR && board.surf[i] === WALK) || !board.every(r.x - 1, r.y, foot.w + 2, 1, (occ) => occ !== DRESS) || !doorless(r.x, r.y, foot.w)) continue;
    board.fill(r.x, r.y, foot.w, foot.h, null, DRESS);
    putProp(board, kind, r.x, r.y, d);
    k += 1;
  }
  for (const a of [t - half + 1, t - 4, t + 5, t + half - 2]) {
    const r = box(a, -4, 1, 1);
    if (board.occAt(r.x, r.y) !== FLOOR || !doorless(r.x, r.y, 1)) continue;
    board.fill(r.x, r.y, 1, 1, null, DRESS);
    putProp(board, "lamp", r.x, r.y, d);
  }
  // boats at the jetties: some to look at, some to take
  const px = (a, b) => {
    const p = spot(a, b);
    return { x: p.x * TILE, y: p.y * TILE };
  };
  const seaward = south ? 2 : coast.side === 2 ? 4 : 0;
  for (const [a, b] of [[t + small - 5, 1], [t - small + 2, 2]]) {
    const r = box(a, b, 4, 3);
    if (board.every(r.x, r.y, 4, 3, (occ) => occ === WET)) board.props.push(prop("boat", r.x * TILE, (r.y + 2) * TILE + 8 - PROPS.boat.h, d));
  }
  land.rides.push({ kind: "boat", ...px(t - 2.8, 5), dir: seaward }, { kind: "boat", ...px(t + small + 3.7, 3), dir: seaward });
  if (ridesOf(land.biome).includes("jetski")) for (const b of [1.6, 4.6]) land.rides.push({ kind: "jetski", ...px(t - small - 2, b), dir: seaward }); // beside the jetty, in reach of it
  // what shows the way in and out
  for (const [a, b] of [[t - 7, 14], [t + 9, 14], [t - 8, 21], [t + 10, 21]]) {
    const r = spot(a, b);
    if (land.inside(r.x, r.y, 2) && board.occAt(r.x, r.y) === WET && water[board.at(r.x, r.y)]) board.props.push(prop("buoy", r.x * TILE, (r.y + 1) * TILE - PROPS.buoy.h, d));
  }
  const arrive = px(t + 0.5, 2.5);
  const boat = px(t + 4.6, 5);
  land.leave(route, { at: hut, ask: asks, arrive: { ...arrive, dir: (seaward + 4) % 8 }, boat: { ...boat, dir: seaward }, out: null });
  const all = unite([box(t - half, -11, half * 2, 11), box(t - 5, 0, 11, 10)]);
  const seen = board.clip(all);
  land.claimed({ x: seen.x - 1, y: seen.y, w: seen.w + 2, h: seen.h });
  land.spots.push({ id, kind: "port", name, x: seen.x * TILE, y: seen.y * TILE, w: seen.w * TILE, h: seen.h * TILE });
  land.habitats.push({ kind: "shore", ...box(t + half + 2, -4, 14, 7) }, { kind: "shore", ...box(t - half - 16, -4, 14, 7) });
  if (X + w > 0 && Y + h > 0) land.sites.push({ id, x: seen.x, y: seen.y, w: seen.w, h: seen.h, road: 3, gates: [{ x: inland[0], y: inland[1], dir: road.dir }], island: false, own: down });
}

// The strip of open sea at the world's edge that a boat sails into, in px.
function openSea(land, side) {
  const { world: { x: X, y: Y, w, h } } = land;
  const deep = 6;
  if (side === land.coast.side) {
    const b = side === 1 ? { x: X + 1, y: Y + h - deep, w: w - 2, h: deep } : side === 2 ? { x: X, y: Y + 1, w: deep, h: h - 2 } : { x: X + w - deep, y: Y + 1, w: deep, h: h - 2 };
    return { x: b.x * TILE, y: b.y * TILE, w: b.w * TILE, h: b.h * TILE };
  }
  // the sea lies below, one sails out sideways
  const x = side === 2 ? X : X + w - deep;
  let top = Y;
  for (let k = 0; k < deep; k += 1) top = Math.max(top, land.edgeOf(x + k));
  return { x: x * TILE, y: (top + 1) * TILE, w: deep * TILE, h: (Y + h - top - 1) * TILE };
}

// ---------------------------------------------------------------- roads and paths between all of it

function network(land) {
  const { home, settlement } = land;
  const middle = { x: home.x + home.w / 2, y: home.y + home.h / 2 };
  const far = (p) => Math.hypot(p.x - middle.x, (p.y - middle.y) * 1.3);
  // where the cars go first, the nearest to the town first
  const sites = land.sites.filter((site) => !site.island && !site.hidden && site.gates.length).sort((a, b) => b.road - a.road || far(a) - far(b));
  for (const site of sites) {
    const gates = [...site.gates].sort((a, b) => far(a) - far(b));
    const ways = site.hamlet ? gates.slice(0, 2) : site.id === "oldhouses" ? gates : gates.slice(0, 1);
    for (const gate of ways) {
      const cars = site.road >= 3;
      const done = land.connect(gate, Math.max(2, site.road), { cars, kind: cars ? "country" : "path" }) ?? land.connect(gate, 2, { cars: false, kind: "path" }) ?? land.connect({ x: gate.x, y: gate.y }, 2, { cars: false, kind: "path" });
      site.joined = Boolean(done) || site.joined;
    }
    if (site.own) land.know(site.own, 3, true);
  }
  // the town's other streets go on into the land
  for (const mouth of settlement.mouths ?? []) {
    const from = { x: mouth.x + mouth.width / 2, y: mouth.y + mouth.width / 2, dir: mouth.dir };
    if (settlement.round && Math.hypot(from.x - settlement.round.out.x - 2, from.y - settlement.round.out.y - 2) < 4) continue;
    if (!land.lines.some((line) => line.own && line.points.some(([x, y]) => Math.hypot(x - from.x, y - from.y) < 5))) land.connect(from, 3, { own: true });
  }
  // and neighbours visit each other: a second way, where it makes a round of it
  const turn = (site) => Math.atan2(site.y + site.h / 2 - middle.y, site.x + site.w / 2 - middle.x);
  const round = sites.filter((site) => site.joined).sort((a, b) => turn(a) - turn(b));
  let loops = 0;
  for (let k = 0; k < round.length && loops < 7; k += 1) {
    const [a, b] = [round[k], round[(k + 1) % round.length]];
    const [from, to] = [a.gates.at(-1), b.gates[0]];
    const direct = Math.hypot(from.x - to.x, from.y - to.y);
    if (direct > 95 || direct < 14) continue;
    if (visit(land, from, to, Math.min(a.road, b.road) >= 3 ? 3 : 2)) loops += 1;
  }
  // last the trails one hardly sees
  for (const site of land.sites.filter((s) => s.hidden)) for (const gate of site.gates) land.connect(gate, 2, { cars: false, kind: "path", faint: true });
}

// From one place straight to another: only what isn't a street yet is built.
function visit(land, from, to, width) {
  const { core, board } = land;
  const straight = land.straight && width >= 3;
  const cells = land.route({ x: from.x, y: from.y }, (x, y) => Math.abs(x - to.x) <= 2 && Math.abs(y - to.y) <= 2, { width, straight });
  if (!cells) return false;
  const known = ([x, y]) => {
    const i = board.at(x, y);
    const all = [i, i - 1, i - board.w, i - 1 - board.w];
    return all.some((j) => core[j]) || all.every((j) => board.occ[j] === WAY || board.occ[j] === FLOOR);
  };
  let run = [];
  let built = false;
  const finish = () => {
    if (run.length > 7) {
      const cars = width >= 3;
      const [a, b] = [land.nearest(...run[0], { cars, within: 6 }), land.nearest(...run.at(-1), { cars, within: 6 })];
      if (a && b) {
        const off = straight && width % 2 ? 0.5 : 0;
        const line = straight ? square([a, ...run.map(([x, y]) => [x + off, y + off]), b]) : [a, ...land.soften(run, width), b];
        land.lay(line, width, { kind: width >= 3 ? "country" : "path", square: straight });
        built = true;
      }
    }
    run = [];
  };
  for (const cell of cells) if (known(cell)) finish();
  else run.push(cell);
  finish();
  return built;
}

// ---------------------------------------------------------------- where there's nothing around

// Under the mountain everything that isn't used is rock; on the other side it's the void. What's left is halls and
// passages, or islands and bridges.
function closeIn(land, { surf, occ, hall = 4, way = 2.4 }) {
  const { board, s, wild, high } = land;
  const { occ: taken } = board;
  const rooms = farFrom(board, (i) => taken[i] !== FREE && taken[i] !== WAY && taken[i] !== WET && !(taken[i] === BUILT && board.surf[i] === CLIFF), 40);
  const ways = farFrom(board, (i) => taken[i] === WAY, 40);
  const open = (i, x, y) => rooms[i] <= 1.4 + smooth(x, y, 6, s + 31) * hall || (way > 0 && ways[i] <= 0.6 + smooth(x, y, 5, s + 32) * way) || (wild[i] > 0 && rooms[i] <= 6 && surf !== WATER);
  // the way in from a gate stays, however far from everything its place lies
  const door = new Set();
  for (const { gates } of land.sites) for (const gate of gates) {
    const [dx, dy] = DIRS[gate.dir];
    for (let k = -2; k < 6; k += 1) for (const q of [-1, 0]) door.add(board.at(Math.floor(gate.x - dx * k + (dy ? q : 0)), Math.floor(gate.y - dy * k + (dx ? q : 0))));
  }
  const shut = [];
  land.each((i, x, y) => {
    if (door.has(i)) return;
    if ((taken[i] === FREE || (taken[i] === WET && surf === CLIFF && rooms[i] > 5 && ways[i] > 4)) && !open(i, x, y)) shut.push(i);
  });
  for (const i of shut) {
    board.surf[i] = surf;
    taken[i] = occ;
    if (surf === CLIFF) high[i] = 1;
  }
  if (surf === WATER) land.each((i) => {
    // a path with nothing under it is a bridge
    if (taken[i] === WAY && board.net[i] && rooms[i] > 5) board.surf[i] = BRIDGE;
  });
  land.touch();
}

// ---------------------------------------------------------------- what grows and lies about

// woods: from which value of the slow noise on it's a wood (above 1: never) · thick: how many of its tiles have
// something on them · open: the same outside the woods.
const PLANTS = {
  meadow: { woods: 0.56, thick: 0.3, open: 0.045, wood: ["tree", "tree", "bigtree", "tree", "bush", "bigtree"], field: ["flowers", "bush", "flowers", "tree", "rock", "flowers"], high: ["rock", "tree", "bush", "bigtree", "rock"], top: ["rock"], shore: ["rock", "bush"], thin: { high: 0.12, top: 0.05, shore: 0.03 } },
  snow: { woods: 0.5, thick: 0.31, open: 0.045, wood: ["tree", "bigtree", "tree", "tree", "bigtree", "rock"], field: ["bush", "rock", "tree", "bigtree"], high: ["tree", "rock", "bigtree", "tree"], top: ["rock", "rock", "tree"], shore: ["rock"], thin: { high: 0.15, top: 0.045, shore: 0.03 } },
  sand: { woods: 0.8, thick: 0.1, open: 0.022, wood: ["tree", "bush", "tree", "rock"], field: ["rock", "bush", "rock", "rock"], high: ["rock", "rock", "bush"], top: ["rock"], shore: ["rock", "bush", "tree"], thin: { high: 0.05, top: 0.04, shore: 0.03 } },
  neon: { woods: 0.76, thick: 0.13, open: 0.03, wood: ["tree", "bush", "tree", "rock"], field: ["rock", "crate", "bush", "barrel", "crates"], high: ["rock"], top: ["rock"], shore: ["rock"], thin: { high: 0.04, top: 0.04, shore: 0.03 } },
  rust: { woods: 0.7, thick: 0.15, open: 0.04, wood: ["tree", "rock", "bush", "tree"], field: ["rock", "barrel", "rock", "bush", "pile"], high: ["rock", "rock", "bush", "tree"], top: ["rock"], shore: ["rock"], thin: { high: 0.08, top: 0.05, shore: 0.03 } },
  harbor: { woods: 0.6, thick: 0.27, open: 0.04, wood: ["tree", "tree", "bigtree", "bush", "tree"], field: ["bush", "rock", "flowers", "tree", "bush"], high: ["tree", "rock", "bush"], top: ["rock"], shore: ["rock", "bush"], thin: { high: 0.12, top: 0.05, shore: 0.035 } },
  orbit: { woods: 0.72, thick: 0.1, open: 0.03, wood: ["rock", "rock", "crater"], field: ["rock"], high: ["rock"], top: ["rock"], shore: ["rock"], thin: { high: 0.05, top: 0.05, shore: 0.03 } },
  cave: { woods: 0.5, thick: 0.15, open: 0.06, wood: ["glowshroom", "stalagmite", "glowshroom", "bush", "rock"], field: ["stalagmite", "rock", "rock", "flowers"], high: ["rock"], top: ["rock"], shore: ["rock"], thin: { high: 0.06, top: 0.06, shore: 0.05 } },
  rift: { woods: 0.55, thick: 0.16, open: 0.06, wood: ["tree", "glowshroom", "tendril", "tree", "bush"], field: ["flowers", "bush", "rock", "flowers", "tree"], high: ["rock"], top: ["rock"], shore: ["rock"], thin: { high: 0.06, top: 0.06, shore: 0.05 } },
};

// Can one still get round it? The open tiles around a thing's foot must be one piece, or it closes a passage between two
// rocks. Only asked where there's a wall beside it, or `always` (a terrace is narrow everywhere).
function passable(board, x, y, foot, always) {
  const shut = (o) => o === BUILT || o === WET || o === DRESS || o === YARD;
  const ring = [];
  for (let k = -1; k < foot.w; k += 1) ring.push([k, -1]);
  for (let k = -1; k < foot.h; k += 1) ring.push([foot.w, k]);
  for (let k = foot.w; k >= 0; k -= 1) ring.push([k, foot.h]);
  for (let k = foot.h; k >= 0; k -= 1) ring.push([-1, k]);
  let [walls, pieces] = [0, 0];
  let before = shut(board.occAt(x - 1, y));
  for (const [dx, dy] of ring) {
    const o = board.occAt(x + dx, y + dy);
    if (o === BUILT || o === WET) walls += 1;
    if (before && !shut(o)) pieces += 1;
    before = shut(o);
  }
  return pieces < 2 || !(always || walls);
}

function grow(land) {
  const { board, near, wild, biome, s, home } = land;
  const { occ, surf, w: W } = board;
  const plants = PLANTS[biome] ?? PLANTS.meadow;
  const inTown = (x, y) => x >= home.x && y >= home.y && x < home.x + home.w && y < home.y + home.h;
  const free = (o) => o !== BUILT && o !== KEEP && o !== WAY && o !== WET && o !== LINE && o !== YARD;
  const kindsOf = (list) => list.filter((kind) => PROPS[kind]);
  const table = Object.fromEntries(["wood", "field", "high", "top", "shore"].map((zone) => [zone, kindsOf(plants[zone])]));
  let count = 0;
  land.each((i, x, y) => {
    if (occ[i] !== FREE || occ[i - 1] === DRESS || (near[i] < 4 && inTown(x, y))) return;
    const roll = noise(x, y, s + 41);
    if (roll > 0.4) return;
    let zone = "field";
    let much = plants.open * (0.25 + 2.6 * smooth(x, y, 11, s + 44) ** 2);
    const ground = surf[i];
    if (ground === BEACH) (zone = "shore"), (much = plants.thin.shore);
    else if (ground === HIGH) (zone = "high"), (much = plants.thin.high);
    else if (ground === SNOWCAP) (zone = "top"), (much = plants.thin.top);
    if (ground === GROUND || ground === PARK || ground === HIGH) {
      const slow = smooth(x, y, 25, s + 42) * 0.68 + smooth(x, y, 9, s + 43) * 0.32;
      const lone = Math.min(1, near[i] / 14);
      const dense = clamp((slow - plants.woods + (lone - 0.6) * 0.12) * 9, 0, 1);
      const forced = wild[i] > 21 ? 1 : dense;
      if (forced > 0.25) {
        zone = ground === HIGH ? "high" : "wood";
        much = Math.max(much, plants.thick * forced);
      }
    }
    if (wild[i]) much *= Math.min(1.25, (wild[i] - 1) / 10);
    if (roll >= much) return;
    const d = dice(s, x, y);
    let kind = d.pick(table[zone].length ? table[zone] : table.field);
    if (kind === "flowers" && occ[i] !== FREE) return;
    const foot = footOf(kind);
    if (foot.w > 1 && !board.every(x, y, foot.w, foot.h, (o) => o === FREE)) kind = table.field[0];
    if (PROPS[kind].h > 16 ? !covers(board, kind, x, y, free) : occ[i + 1] === DRESS) return;
    if (occ[i - W] === DRESS && PROPS[kind].solid) return;
    if (PROPS[kind].solid && !passable(board, x, y, footOf(kind), ground === HIGH || ground === SNOWCAP)) return;
    if (PROPS[kind].solid) board.fill(x, y, footOf(kind).w, footOf(kind).h, null, DRESS);
    putProp(board, kind, x, y, d, { dx: d.int(-4, 4), dy: d.int(-3, 3) });
    count += 1;
  });
  return count;
}

// ---------------------------------------------------------------- what stands about to be ridden

// Two of every kind this place has, at the least: the places with a name bring some, the rest stand where a road comes
// into one. And each on free ground (or water): what's in its way moves it a step aside.
function parked(land) {
  const { board, water, d, biome } = land;
  const here = land.rides.filter((ride) => RIDES[ride.kind]?.places.includes(biome));
  const gates = d.shuffle(land.sites.filter((site) => !site.island && !site.hidden && site.road >= 2).flatMap((site) => site.gates.slice(0, 1)));
  for (const kind of ridesOf(biome)) {
    if (RIDES[kind].on === "water") continue;
    for (let k = here.filter((ride) => ride.kind === kind).length; k < 2 && gates.length; k += 1) {
      const gate = gates.pop();
      const [dx, dy] = DIRS[gate.dir];
      here.push({ kind, x: (gate.x + dx * 2 - dy * 3.5) * TILE, y: (gate.y + dy * 2 + dx * 3.5) * TILE, dir: d.pick([0, 4]) });
    }
  }
  const steps = [];
  for (let y = -7; y <= 7; y += 1) for (let x = -7; x <= 7; x += 1) steps.push([x, y]);
  steps.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const set = [];
  for (const ride of here) {
    const [tx, ty] = [Math.round(ride.x / TILE), Math.round(ride.y / TILE)];
    const sails = RIDES[ride.kind].on === "water";
    const fits = (occ, i) => (sails ? occ === WET && water[i] === DEEP : occ === FREE || occ === FLOOR || occ === KEEP || (occ === WAY && land.core[i] < 4));
    // what floats lies beside a jetty, close enough to step over to
    const moored = (x, y) => {
      for (let j = -3; j < 3; j += 1) for (let i = -3; i < 3; i += 1) {
        if ([WAY, FLOOR].includes(board.occAt(x + i, y + j)) && Math.hypot(Math.max(i, 0, -i - 1), Math.max(j, 0, -j - 1)) < 1.8) return true;
      }
      return false;
    };
    const step = steps.find(([x, y]) => land.inside(tx + x, ty + y, 3) && (!sails || moored(tx + x, ty + y)) && board.every(tx + x - 1, ty + y - 1, 2, 2, fits) && !set.some((o) => Math.hypot(o.x / TILE - tx - x, o.y / TILE - ty - y) < 3));
    if (!step) continue;
    const still = step[0] === 0 && step[1] === 0;
    set.push({ ...ride, x: still ? Math.round(ride.x) : (tx + step[0]) * TILE, y: still ? Math.round(ride.y) : (ty + step[1]) * TILE });
    if (!sails) board.keep(tx + step[0] - 1, ty + step[1] - 1, 2, 2);
  }
  land.rides = set;
}

// ---------------------------------------------------------------- who lives where

// Looks over the land in boxes and says what each would be a home for; the places with a name have said so themselves.
function animalsHomes(land) {
  const { board, biome, water, near, world: { x: X, y: Y, w, h }, habitats } = land;
  const [bw, bh] = [15, 9];
  const trees = new Uint8Array(board.w * board.h);
  for (const p of board.props) if (TREES.has(p.kind)) {
    const tx = Math.floor((p.x + p.w / 2) / TILE);
    const ty = Math.floor((p.y + p.h - 4) / TILE);
    if (board.has(tx, ty)) trees[board.at(tx, ty)] = 1;
  }
  const found = new Map();
  const add = (kind, box) => (found.get(kind) ?? found.set(kind, []).get(kind)).push(box);
  for (let y = Y + 2; y + bh <= Y + h - 1; y += bh) for (let x = X + 2; x + bw <= X + w - 1; x += bw) {
    let [wood, sea, wet, sand, high, rock, ground, used, town] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    board.each(x, y, bw, bh, (i) => {
      const code = board.surf[i];
      wood += trees[i];
      if (water[i]) sea += 1;
      else if (code === WATER) wet += 1;
      else if (code === BEACH) sand += 1;
      else if (code === HIGH || code === SNOWCAP) high += 1;
      else if (code === CLIFF) rock += 1;
      else if (code === GROUND || code === PARK || code === LOT) ground += 1;
      if (board.occ[i] === BUILT && code !== CLIFF) used += 1;
      if (near[i] < 3) town += 1;
    });
    const box = { x, y, w: bw, h: bh };
    const all = bw * bh;
    if (town > all * 0.3) continue;
    if (sea >= all) add("sea", box);
    else if (sea > all * 0.12 && sand + ground > all * 0.3) add("shore", box);
    else if (wet > all * 0.1 && ground > all * 0.35) add(biome === "rift" ? "void" : biome === "cave" ? "cavelake" : biome === "sand" ? "oasis" : biome === "orbit" ? "crater" : wet > all * 0.3 ? "river" : "pond", box);
    else if (wet >= all * 0.97 && biome === "rift") add("void", box);
    else if (rock > all * 0.12 && biome !== "cave" && ground + high > all * 0.4) add("rocks", box);
    else if (high > all * 0.75) add("peak", box);
    else if (wood > 9 && ground > all * 0.6) add("wood", box);
    else if (used === 0 && ground > all * 0.9) add({ sand: "dune", orbit: "crater", cave: "cavern", rift: "float", meadow: "pasture", snow: "rocks", neon: "scrap" }[biome] ?? "field", box);
    else if (biome === "cave" && ground > all * 0.45) add("cavern", box);
    else if (biome === "rift" && ground > all * 0.4) add("float", box);
  }
  const d = dice(land.seed, "homes");
  const free = (a) => !habitats.some((b) => a.kind === b.kind && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
  for (const [kind, boxes] of found) {
    let left = kind === "pasture" ? 3 : 7;
    for (const box of d.shuffle(boxes)) if (left && free({ kind, ...box })) {
      habitats.push({ kind, ...box });
      left -= 1;
    }
  }
}

const TREES = new Set(["tree", "bigtree", "glowshroom", "giantshroom"]);
const trees = (board, b) => board.props.filter((p) => {
  if (!TREES.has(p.kind)) return false;
  const [x, y] = [(p.x + p.w / 2) / TILE, (p.y + p.h - 4) / TILE];
  return x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
}).length;

// The ground one can get around on: the biggest piece of it.
function mainland(land) {
  const { board } = land;
  const label = new Int32Array(board.w * board.h);
  const shut = new Uint8Array(board.w * board.h).fill(1);
  land.each((i) => {
    if (![BUILT, WET, DRESS, YARD].includes(board.occ[i])) shut[i] = 0;
  });
  let [best, most] = [0, 0];
  let id = 0;
  land.each((start) => {
    if (label[start] || shut[start]) return;
    id += 1;
    const queue = [start];
    label[start] = id;
    for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, board.w, -board.w]) {
      const i = queue[k] + step;
      if (label[i] || shut[i]) continue;
      label[i] = id;
      queue.push(i);
    }
    if (queue.length > most) [best, most] = [id, queue.length];
  });
  return label.map((k) => (k === best ? 1 : 0));
}

// A home keeps what its name promises: a shore reaches into the sea, and what lives by water has some.
function trueHomes(land) {
  const { board, water, world: { x: X, y: Y, w, h } } = land;
  const share = (b, test) => {
    let n = 0;
    board.each(b.x, b.y, b.w, b.h, (i) => { if (test(i)) n += 1; });
    return n / (b.w * b.h);
  };
  // the part of a box that's in the world
  const clip = (b) => {
    const [x, y] = [Math.max(X, b.x), Math.max(Y, b.y)];
    return { ...b, x, y, w: Math.min(X + w, b.x + b.w) - x, h: Math.min(Y + h, b.y + b.h) - y };
  };
  const main = mainland(land);
  const REACH = 10;
  land.habitats = land.habitats.map(clip).filter((home) => home.w > 2 && home.h > 2).map((home) => {
    const sea = (b) => share(b, (i) => water[i] && board.surf[i] === WATER);
    if (home.kind === "wood" && trees(board, home) < 5) return { ...home, kind: land.biome === "meadow" ? "pasture" : "rocks" };
    if (home.kind !== "shore" || sea(home) >= 0.12) return home;
    // the side with the most sea beside it
    const [best] = [{ w: home.w + REACH }, { h: home.h + REACH }, { x: home.x - REACH, w: home.w + REACH }, { y: home.y - REACH, h: home.h + REACH }]
      .map((more) => clip({ ...home, ...more })).sort((p, q) => sea(q) - sea(p));
    return sea(best) >= 0.05 ? best : { ...home, kind: "rocks" };
  }).filter((home) => {
    if (["pond", "river", "oasis", "cavelake"].includes(home.kind) && share(home, (i) => board.surf[i] === WATER) < 0.04) return false;
    // what got walled in, or hangs in the void on its own, is nobody's home
    return ["sea", "void", "shore", "roof", "street"].includes(home.kind) || share(home, (i) => main[i]) >= 0.2;
  });
}

// ---------------------------------------------------------------- each place's own land

const oval = (x, y, o, power = 2) => Math.abs((x - o.x) / o.rx) ** power + Math.abs((y - o.y) / o.ry) ** power;

// A mountain along the north, `step` rows to each terrace, highest around `peak`; it falls off to both sides. dale: { x }
// where a river comes out of it, so there's level ground on both banks.
function northern(land, { peak, wide = 44, first = 8, step = 11, shelves = [], levels = 3, dale = null }) {
  const { home, s } = land;
  return (x, y) => {
    for (const o of shelves) if (oval(x, y, o, o.power ?? 3) + (smooth(x, y, 5, s + 51) - 0.5) * (o.rough ?? 0.3) < 1 && !(o.south !== undefined && y > o.south)) return o.level;
    const up = home.y - y + (smooth(x, y, 17, s + 52) - 0.5) * 13 + (smooth(x, y, 7, s + 53) - 0.5) * 4 - Math.max(0, Math.abs(x - peak) - wide) * 0.42 - (dale ? 19 * Math.exp(-(((x - dale.x) / 18) ** 4)) : 0);
    return up < first ? 0 : Math.min(levels, 1 + Math.floor((up - first) / step));
  };
}

// Rock around a valley that opens to the south: → levelAt for the box { x, y, w, h } inside
function valley(land, box, { level = 2, thick = 11 } = {}) {
  const { s } = land;
  const outer = { x: box.x + box.w / 2, y: box.y + box.h / 2 - 3, rx: box.w / 2 + thick + 3, ry: box.h / 2 + thick + 1 };
  return (x, y) => {
    if (x >= box.x - 3 && x < box.x + box.w + 3 && y >= box.y - 5) return 0; // (the face at its back takes a few rows)
    return oval(x, y, outer, 3) + (smooth(x, y, 6, s + 54) - 0.5) * 0.3 > 1 || y > box.y + box.h - 2 ? 0 : level;
  };
}

const HAMLETS = {
  meadow: ["Upper Mill", "Lindenau", "Brezje", "Three Oaks", "Goose Green"], snow: ["Zimovac", "Under the Peak", "Hinterberg", "The Last Houses"],
  sand: ["Bir Salma", "Clay Village", "Tamar", "The Well Houses"],   neon: ["Lowside", "Block Seven", "Old Signal", "Drip Town", "Nightshift", "The Underpass", "Cable End", "Kabelstadt"],
  rust: ["Ash Row", "Kohlheim", "Hammerfield", "Cinder End", "Rudnik"], harbor: ["Net End", "Gull Village", "Rakovac", "Tar Cove", "Klippdorf"],
  orbit: ["Habitat Two", "The Outpost", "Little Vostok", "Dust Village"], cave: ["Lantern Hollow", "Deep Home", "Kamenica", "Under Stairs"],
  rift: ["Almost Home", "The Tilted Houses", "Evergone", "Elsewhere"],
};

// A place along the southern shore as near to x as may be, `off` tiles from where the river comes out.
function beside(land, x, off) {
  const { board, world: W } = land;
  const y = W.y + W.h - 32;
  let mouth = null;
  for (let tx = W.x; tx < W.x + W.w && mouth === null; tx += 1) if (board.occAt(tx, y) === WET) mouth = tx + 2;
  if (mouth === null || Math.abs(x - mouth) >= off) return x;
  return x < mouth && mouth - off > W.x + W.w * 0.3 ? mouth - off : mouth + off;
}

// The highest of a few.
const either = (...levels) => (x, y) => {
  let top = 0;
  for (const level of levels) top = Math.max(top, level(x, y));
  return top;
};
// A table of rock standing by itself.
const mesa = (land, o) => (x, y) => (oval(x, y, o, o.power ?? 3) + (smooth(x, y, 5, land.s + 55) - 0.5) * (o.rough ?? 0.4) < 1 && !(o.south !== undefined && y > o.south) ? o.level : 0);

const LANDS = {
  meadow(land) {
    const { board, d, home, world: W } = land;
    // the river comes down a dale of its own, and what else is on the mountain keeps away from it
    let river = null;
    for (let x = W.x; x < W.x + W.w && river === null; x += 1) if (board.occAt(x, home.y - 18) === WET) river = x + 4;
    const clear = (x, off) => river === null || Math.abs(x - river - 6) > off;
    const passes = Array.from({ length: 30 }, (_, k) => land.at(0.5 + ((k % 2 ? 1 : -1) * k) / 100, 0).x).filter((x) => clear(x, 22));
    const pass = passes.length ? d.pick(passes.slice(0, 14)) : land.at(0.5, 0).x;
    const hand = pass < W.x + W.w / 2 ? 1 : -1;
    const castle = { x: hand > 0 ? W.x + W.w - d.int(28, 34) : W.x + d.int(36, 42), y: home.y - 17, rx: 17, ry: 11.5, level: 2, rough: 0.2 };
    const sides = [-hand * d.int(18, 26), hand * d.int(18, 26), -hand * 46, hand * 46].map((off) => pass + off);
    const houses = { x: sides.find((x) => clear(x, 40) && Math.abs(x - castle.x) > 44) ?? sides[0], y: home.y - 19, rx: 21, ry: 10.6, level: 1, rough: 0.2 };
    const summit = { x: pass, y: W.y + 5, rx: 15, ry: 9, level: 3 };
    land.hills(northern(land, { peak: pass, shelves: [castle, houses, summit], dale: river && { x: river + 6 } }), { tops: [GROUND, HIGH, HIGH, SNOWCAP] });
    const port = beside(land, land.at(0.42 + d.next() * 0.2, 0).x, 26);
    const cape = port < W.x + W.w / 2 ? W.x + W.w - d.int(26, 40) : W.x + d.int(22, 34);
    land.shore(1, { reach: 30, quays: [{ t: port, half: 17, reach: 30 }], capes: [{ t: cape, by: 13, wide: 11 }] });
    const isle = { x: Math.round((port + cape) / 2) + d.int(-6, 6), y: W.y + W.h - 14 };
    land.isle(isle.x, isle.y, 11, 6.4);
    land.ramps();
    roadOut(land, "highway", d.int(-18, 18));
    harbour(land, "bay", port, { name: d.pick(NAMES.port.meadow), asks: openSea(land, 1) });
    land.place("castle", castle, { level: 2, far: 9, clear: 1 }) ?? land.place("castle", castle, { clear: 1, far: 40 });
    const empty = land.place("oldhouses", houses, { level: 1, far: 9, clear: 1 }) ?? land.place("oldhouses", houses, { clear: 1, far: 30 });
    pathOut(land, "mountain-path", pass, true, empty);
    land.island("islet", isle.x, isle.y);
    land.place("lighthouse", { x: cape, y: land.edgeOf(cape) - 8 }, { far: 16, clear: 1 });
    land.onRiver("watermill") ?? land.onRiver("smallmill", "watermill");
    const zones = d.shuffle([[0.1, 0.38], [0.1, 0.64], [0.91, 0.38], [0.91, 0.68]]);
    ["farm", "oldwood", "stones", "orchard"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    land.place("churchyard", land.at(...d.pick([[0.2, 0.76], [0.8, 0.76]])));
    hamlets(land, [[0.12, 0.5, 7, "hamlet"], [0.9, 0.52, 6, "hamlet"], [0.88, 0.26, 5, "ring"], [0.15, 0.78, 1, "farm"]]);
  },

  snow(land) {
    const { d, home, world: W } = land;
    const hand = d.chance(0.5) ? 1 : -1;
    const u = (t) => (hand > 0 ? t : 1 - t);
    const cloister = { ...land.at(u(0.34 + d.next() * 0.08), 0), y: home.y - 26, rx: 25, ry: 16, level: 2, power: 4, rough: 0.15 };
    const dome = { ...land.at(u(0.68 + d.next() * 0.08), 0), y: W.y + 14, rx: 15, ry: 9.6, level: 3, rough: 0.2 };
    const secret = { ...land.at(u(0.1 + d.next() * 0.05), 0), y: W.y + 11, rx: 13, ry: 9, level: 3, rough: 0.2 };
    const mouth = { x: W.x + W.w - d.int(29, 33), y: home.y + d.int(24, 54) };
    const cliff = { x: mouth.x + 13, y: mouth.y - 6, rx: 15, ry: 11, level: 2, power: 4, rough: 0.35, south: mouth.y + 1 };
    const pass = land.at(u(0.44 + d.next() * 0.12), 0).x;
    const low = [[-1, 21], [1, 20]].map(([side, off]) => mesa(land, { x: pass + side * off, y: W.y + W.h - 9, rx: 13, ry: 7.5, level: 1 }));
    land.hills(either(northern(land, { peak: cloister.x, wide: 70, first: 7, step: 12, shelves: [cloister, dome, secret] }), mesa(land, cliff), ...low), { tall: 3, tops: [GROUND, HIGH, SNOWCAP, SNOWCAP] });
    land.ramps({ shy: (x, y) => Math.abs(x - cliff.x) < 13 && Math.abs(y - mouth.y) < 8 });
    land.passage("icemouth", "ice-cave", mouth.x, mouth.y, { mirror: false });
    land.place("monastery", cloister, { level: 2, far: 9, clear: 1 }) ?? land.place("monastery", cloister, { clear: 1, far: 50 });
    land.place("observatory", dome, { level: 3, far: 10, clear: 1 }) ?? land.place("observatory", dome, { clear: 1, far: 40 });
    land.hidden("hiddendoor", "mountain-portal", secret);
    const empty = land.place("oldhouses", { x: pass - 18, y: home.y + home.h + 7 }, { level: 0, far: 60, clear: 1 });
    pathOut(land, "mountain-path", pass, false, empty);
    land.place("waterfall", { x: (cloister.x + dome.x) / 2, y: home.y - 8 }, { clear: 1, far: 70 });
    const slopes = hand > 0 ? [0.1, 0.9] : [0.9, 0.1];
    land.place("slope", land.at(slopes[0], 0.5), { clear: 1 });
    land.place("icelake", land.at(slopes[d.chance(0.5) ? 0 : 1], 0.84));
    land.place("cabin", land.at(slopes[1], 0.32));
    land.place("snowyard", land.at(...d.pick([[0.24, 0.9], [0.78, 0.9], [0.9, 0.7]])));
    hamlets(land, [[0.1, 0.74, 5, "hamlet"], [0.9, 0.6, 5, "hamlet"], [0.7, 0.88, 4, "hamlet"]]);
  },

  neon(land) {
    const { d } = land;
    roadOut(land, "highway", d.int(-14, 14));
    land.terminal("station", "night-train", 0, { rails: true });
    const pad = land.room(46, 34, { ...land.at(0.34 + d.next() * 0.32, 0.1), clear: 1 });
    if (pad) land.passage("spaceport", "rocket", pad.x, pad.y);
    const zones = d.shuffle([[0.1, 0.24], [0.1, 0.78], [0.9, 0.22], [0.9, 0.78]]);
    ["stadium", "scrapyard", "servers", "flats"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    const along = d.shuffle([[0.24, 0.92], [0.42, 0.92], [0.6, 0.92], [0.78, 0.92], [0.2, 0.1], [0.8, 0.1]]);
    ["arcade", "shrine", "holosquare", "funfair"].forEach((key, k) => land.place(key, land.at(...along[k])));
    hamlets(land, [[0.08, 0.5, 9, "rows"], [0.92, 0.5, 9, "rows"], [0.5, 0.92, 8, "rows"], [0.2, 0.08, 8, "rows"]]);
  },

  rust(land) {
    const { d, home, world: W } = land;
    const line = land.lineAt(W.x + 20);
    const pit = land.at(0.3 + d.next() * 0.4, 0.1);
    const bowl = d.chance(0.5) ? { x: W.x + W.w - 36, y: home.y + home.h - d.int(20, 30), w: 26, h: 18 } : { x: W.x + 10, y: home.y + home.h - d.int(20, 30), w: 26, h: 18 };
    const hills = [[0.06, 0.08, 15, 9], [0.95, 0.1, 17, 10], [0.5, 0.97, 16, 6]].map(([u, v, rx, ry]) => mesa(land, { ...land.at(u, v), rx, ry, level: 1 + d.int(0, 1), rough: 0.6 }));
    land.hills(either(valley(land, bowl), ...hills), { tall: 3 });
    land.ramps();
    roadOut(land, "desert-road", d.int(-20, 20));
    land.terminal("station", "night-train", 2, { rails: false, line });
    const head = land.room(42, 30, { ...pit, clear: 1 });
    if (head) land.passage("pithead", "old-mine", head.x, head.y);
    land.place("quarry", { x: bowl.x + 13, y: bowl.y + 9 }, { far: 10, clear: 1, gap: 0 });
    if (line !== null) land.place("trainyard", { x: W.x + W.w - 26, y: line + 16 }, { clear: 1 }) ?? land.place("trainyard", { x: W.x + W.w - 26, y: line - 14 });
    const zones = d.shuffle([[0.09, 0.72], [0.9, 0.62], [0.1, 0.16], [0.9, 0.14], [0.28, 0.93], [0.74, 0.93]]);
    ["slag", "furnace", "digger", "scrapyard", "miners"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    hamlets(land, [[0.08, 0.52, 8, "rows"], [0.92, 0.44, 8, "rows"], [0.36, 0.93, 6, "rows"]]);
  },

  harbor(land) {
    const { d, world: W } = land;
    // from west to east: the dock, a landing, the town, a landing, the cape with its light
    const [west, east] = [W.x + d.int(53, 56), W.x + W.w - d.int(44, 47)];
    const [dock, cape] = [W.x + 20, W.x + W.w - 14];
    const coast = land.townsShore();
    const hill = land.at(d.chance(0.5) ? 0.2 : 0.8, 0.05);
    land.hills(either(mesa(land, { ...hill, rx: 34, ry: 14, level: 1, rough: 0.8 }), mesa(land, { x: hill.x + d.int(-6, 6), y: hill.y - 2, rx: 21, ry: 9, level: 2, rough: 0.6 })), { tall: 2 });
    land.shore(1, { reach: 40, wave: 9, quays: [{ t: dock, half: 18, reach: 36 }, { t: west, half: 14, reach: 40 }, { t: east, half: 14, reach: 40 }], capes: [{ t: cape, by: 9, wide: 9 }], join: coast });
    const isles = [land.at(0.34 + d.next() * 0.08, 0), land.at(0.62 + d.next() * 0.1, 0)];
    if (d.chance(0.5)) isles.reverse();
    land.isle(isles[0].x, W.y + W.h - 12, 12, 6);
    land.isle(isles[1].x, W.y + W.h - 12, 13, 7);
    land.ramps();
    harbour(land, "bay", west, { id: "port-west", name: NAMES.port.harbor[0], asks: openSea(land, 2), houses: 4 });
    harbour(land, "warm-sea", east, { id: "port-east", name: NAMES.port.harbor[1], asks: openSea(land, 0), houses: 4 });
    land.fromGate(land.sites.at(-2).gates[0]);
    land.island("islet", isles[0].x, W.y + W.h - 12);
    land.island("wreck", isles[1].x, W.y + W.h - 12);
    land.place("drydock", { x: dock, y: land.edgeOf(dock) - 11 }, { clear: 1, gap: 0 });
    land.place("lighthouse", { x: cape, y: land.edgeOf(cape) - 7 }, { clear: 1, gap: 0 });
    const zones = d.shuffle([[0.1, 0.22], [0.9, 0.22], [0.1, 0.5], [0.9, 0.5]]);
    ["containers", "gullwood", "tankfarm", "sailors"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    hamlets(land, [[0.36, 0.08, 6, "hamlet"], [0.62, 0.08, 6, "hamlet"], [0.5, 0.1, 4, "ring"]]);
  },

  sand(land) {
    const { d, home, world: W } = land;
    const port = land.at(0, 0.4 + d.next() * 0.22).y;
    const south = d.chance(0.5);
    const kings = { x: south ? W.x + W.w - 48 : W.x + d.int(62, 74), y: home.y - 23, w: 30, h: 15 }; // (clear of the beach)
    const rocks = [[0.4, 0.04, 14, 7], [0.93, 0.44, 11, 8], [0.3, 0.97, 13, 6]].map(([u, v, rx, ry]) => mesa(land, { ...land.at(u, v), rx, ry, level: 1 + d.int(0, 1), rough: 0.7 }));
    land.hills(either(valley(land, kings), ...rocks), { tall: 3 });
    land.shore(2, { reach: 31, sand: 5.4, quays: [{ t: port, half: 15, reach: 31 }] });
    land.ramps();
    roadOut(land, "desert-road", d.int(-16, 16));
    harbour(land, "warm-sea", port, { name: d.pick(NAMES.port.sand), asks: openSea(land, 2), houses: 6 });
    land.place("tombs", { x: kings.x + 15, y: kings.y + 7 }, { far: 12, clear: 1, gap: 0 }) ?? land.place("tombs", land.at(0.6, 0.06));
    land.place("pyramids", land.at(0.84, 0.82), { clear: 1 }) ?? land.place("pyramids", land.at(0.5, 0.86), { clear: 0 });
    land.place("wreck", { x: W.x + 42, y: port + (port < W.y + W.h / 2 ? 44 : -44) }, { clear: 1, gap: 0, far: 60 });
    const zones = d.shuffle([[0.9, 0.24], [0.88, 0.5], [0.3, 0.92], [0.5, 0.92], [0.2, 0.2]]);
    ["oasis", "caravan", "bones", "nowhere", "dates"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    hamlets(land, [[0.2, 0.86, 7, "hamlet"], [0.92, 0.36, 6, "ring"], [0.76, 0.08, 5, "hamlet"]]);
  },

  orbit(land) {
    const { d, home, world: W } = land;
    const pit = { x: W.x + W.w - 32, y: home.y + d.int(36, 74), rx: 28, ry: 22 };
    const ring = (x, y) => {
      const r = Math.hypot((x - pit.x) / pit.rx, (y - pit.y) / pit.ry) + (smooth(x, y, 7, land.s + 56) - 0.5) * 0.12;
      return r > 0.58 && r < 1 ? 1 : 0;
    };
    const rocks = [[0.5, 0.04, 20, 8], [0.08, 0.08, 14, 9], [0.4, 0.97, 15, 6], [0.93, 0.95, 16, 9]].map(([u, v, rx, ry]) => mesa(land, { ...land.at(u, v), rx, ry, level: 1 + d.int(0, 1), rough: 0.7 }));
    land.hills(either(ring, ...rocks), { tall: 2 });
    land.ramps({ apart: 30, shy: (x, y) => Math.abs(y - pit.y) < 26 && x > pit.x - 33 && x < pit.x + 3 });
    const field = land.room(42, 32, { x: W.x + 25, y: land.settlement.round.out.y, clear: 1 });
    if (field) land.fromGate(land.passage("landingfield", "rocket", field.x, field.y, { mirror: false }).gates[0]);
    land.hidden("blackstone", "black-stone", { x: pit.x, y: pit.y });
    const zones = d.shuffle([[0.12, 0.16], [0.1, 0.84], [0.88, 0.16], [0.86, 0.86]]);
    ["solar", "greenhouses", "crash", "bigdish"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    const along = d.shuffle([[0.32, 0.08], [0.66, 0.08], [0.34, 0.92], [0.62, 0.92]]);
    ["landing", "plaques", "drill"].forEach((key, k) => land.place(key, land.at(...along[k])));
    hamlets(land, [[0.5, 0.92, 5, "ring"], [0.24, 0.9, 5, "hamlet"], [0.76, 0.1, 4, "rows"]]);
    land.craters(16);
  },

  cave(land) {
    const { d, world: W } = land;
    const gate = land.room(30, 20, { x: W.x + 17, y: land.settlement.round.out.y, clear: 1 });
    if (gate) land.fromGate(land.passage("icehall", "ice-cave", gate.x, gate.y, { mirror: false }).gates[0]);
    const lift = land.room(34, 22, { ...land.at(0.92, 0.34 + d.next() * 0.3), clear: 1 });
    if (lift) land.passage("minehall", "old-mine", lift.x, lift.y, { mirror: false });
    const zones = d.shuffle([[0.12, 0.14], [0.36, 0.09], [0.64, 0.09], [0.88, 0.14]]);
    ["temple", "crystals", "sleepers", "oreworks"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    land.place("deeplake", land.at(d.chance(0.5) ? 0.2 : 0.8, 0.9));
    const along = d.shuffle([[0.1, 0.76], [0.48, 0.92], [0.92, 0.8]]);
    ["mushrooms", "shroomfarm"].forEach((key, k) => land.place(key, land.at(...along[k])));
    hamlets(land, [[0.94, 0.66, 6, "hamlet"], [0.06, 0.36, 5, "ring"], [0.4, 0.92, 6, "hamlet"]]);
  },

  rift(land) {
    const { d, world: W } = land;
    const gate = land.room(24, 16, { x: W.x + 15, y: land.settlement.round.out.y, clear: 1 });
    if (gate) land.fromGate(land.passage("voiddoor", "mountain-portal", gate.x, gate.y, { mirror: false }).gates[0], 3);
    land.hidden("fardoor", "black-stone", { x: W.x + W.w - 14, y: W.y + d.int(12, 40) });
    const zones = d.shuffle([[0.1, 0.16], [0.3, 0.09], [0.52, 0.09], [0.74, 0.1], [0.9, 0.5], [0.88, 0.8], [0.66, 0.92], [0.42, 0.92], [0.18, 0.9]]);
    ["stairs", "mirrors", "watcher", "lateclock", "gateway", "shardgarden", "forgotten", "whale"].forEach((key, k) => land.place(key, land.at(...zones[k])));
    hamlets(land, [[0.1, 0.72, 5, "hamlet"], [0.92, 0.66, 5, "ring"], [0.5, 0.92, 4, "hamlet"]]);
  },
};

// The small villages, each near its point; the ones that find no room aren't built.
function hamlets(land, list) {
  list.forEach(([u, v, houses, shape]) => village(land, land.at(u, v), houses, shape));
}

function village(land, point, houses, shape, where = {}) {
  land.names ??= land.d.shuffle(HAMLETS[land.biome]);
  land.villages ??= 0;
  const name = land.names[land.villages % land.names.length];
  const site = land.hamlet(`hamlet-${land.villages + 1}`, name, point, { houses, shape, kind: shape === "farm" ? "farm" : "hamlet", ...where });
  if (site) land.villages += 1;
  return site;
}

// More of them where nothing else is.
function moreVillages(land, count, houses, shape) {
  const { board, claim, world: W } = land;
  for (let k = 0; k < count; k += 1) {
    const far = farFrom(board, (i) => claim[i] > 0 || (board.occ[i] !== FREE && !board.through[i]), 90);
    let best = null;
    for (let y = W.y + 12; y < W.y + W.h - 12; y += 4) for (let x = W.x + 18; x < W.x + W.w - 18; x += 4) {
      const value = far[board.at(x, y)];
      if (!best || value > best.value) best = { x, y, value };
    }
    if (best.value < 11 || ![houses, 7, 5].some((many) => village(land, best, many, shape, { far: 26 }))) return;
  }
}

// ---------------------------------------------------------------- the whole land

// What makes the open country lived in: villages where nothing else is (moreVillages), stretches of houses along the
// roads (Land.ribbons), fields per village, small finds, and how many of those have a way to them.
const LIFE = {
  meadow: { ribbons: [3, { w: 24, h: 18 }], fields: 2, finds: 18 },
  snow: { ribbons: [2, { w: 22, h: 18 }], finds: 16 },
  sand: { ribbons: [2, { w: 24, h: 18 }], fields: 1, finds: 20 },
  neon: { villages: [4, 14, "rows"], ribbons: [22, { w: 34, h: 32, apart: 22 }], finds: 24 },
  rust: { villages: [1, 9, "rows"], ribbons: [6, { w: 28, h: 22, apart: 30 }], fields: 1, finds: 24 },
  harbor: { ribbons: [5, { w: 26, h: 20 }], fields: 2, finds: 18 },
  orbit: { ribbons: [3, { w: 24, h: 18 }], finds: 20 },
  cave: { ribbons: [4, { w: 24, h: 18 }], fields: 1, finds: 13, ways: 13 },
  rift: { ribbons: [2, { w: 20, h: 16 }], finds: 12, ways: 7 },
};

/**
 * Lays the land around a town that's already on the board. → { exits, spots, habitats, rides, stops } in px on the
 * board, `high` in its tiles.
 */
export function layLand(town, options) {
  const land = new Land(town, options);
  const { ribbons, fields = 0, finds, ways = 0, villages = null } = LIFE[land.biome] ?? LIFE.meadow;
  (LANDS[land.biome] ?? LANDS.meadow)(land);
  if (villages) moreVillages(land, ...villages);
  network(land);
  if (fields) land.fields(fields);
  land.ribbons(...ribbons);
  land.finds(finds, ways);
  parked(land);
  if (land.biome === "cave") closeIn(land, { surf: CLIFF, occ: BUILT });
  if (land.biome === "rift") closeIn(land, { surf: WATER, occ: WET, way: 0 });
  grow(land);
  if (land.gone.size) land.board.props = land.board.props.filter((p) => !land.gone.has(p));
  animalsHomes(land);
  trueHomes(land);
  const box = (b) => ({ ...b, x: b.x * TILE, y: b.y * TILE, w: b.w * TILE, h: b.h * TILE });
  const used = new Map();
  const rides = land.rides.map((ride) => {
    used.set(ride.kind, (used.get(ride.kind) ?? 0) + 1);
    return { id: `land:${ride.kind}:${used.get(ride.kind)}`, ...ride };
  });
  return { exits: land.exits, spots: land.spots, habitats: land.habitats.map(box), rides, stops: land.stops, high: land.high };
}
