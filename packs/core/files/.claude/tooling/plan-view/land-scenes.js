// Loxper land: the places with a name out in the country, each drawn on a small board of its own (a sketch) that
// land-plan.js then sets down where it belongs. A sketch says what stands there, where the road or the path comes in, which
// animals live there and what can be ridden. Pure and deterministic.

import { TILE, SURFACE, PROPS, SIGHTS, THING_SIZES } from "./city-kit.js";
import { hashString } from "./world-art.js";
import { BUILT, Board, DRESS, FLOOR, FREE, HIDES_NOTHING, KEEP, WAY, WET, blob, blockedTiles, building, covers, dice, dress, footOf } from "./city-board.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, BEACH, CLIFF, HIGH, SNOWCAP, RAIL, FIELD, PATH } = SURFACE;

// How big a house of each kind is out here: [w, h] in px.
const HOUSE = {
  house: (d) => [d.pick([40, 44, 48, 52, 56, 60]), d.int(25, 35) * 2],
  hut: (d) => [d.int(14, 20) * 2, d.int(18, 24) * 2],
  farm: (d) => [d.int(34, 47) * 2, d.int(29, 36) * 2],
  shop: (d) => [d.pick([52, 60, 64, 72]), d.int(25, 36) * 2],
  hall: (d) => [d.int(42, 62) * 2, d.int(33, 46) * 2],
  block: (d) => [d.int(33, 46) * 2, d.int(49, 66) * 2],
  tower: (d) => [d.pick([48, 56, 64]), d.int(50, 78) * 2],
};

// Every tile within `r` of a line of points (tiles, may be fractions).
export function along(points, r, fn) {
  const reach = Math.ceil(r + 0.5);
  for (let k = 0; k < points.length; k += 1) {
    const [ax, ay] = points[Math.max(0, k - 1)];
    const [bx, by] = points[k];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let j = k ? 1 : 0; j <= steps; j += 1) {
      const px = ax + ((bx - ax) * j) / steps;
      const py = ay + ((by - ay) * j) / steps;
      const x0 = Math.floor(px);
      const y0 = Math.floor(py);
      for (let y = y0 - reach; y <= y0 + reach; y += 1) for (let x = x0 - reach; x <= x0 + reach; x += 1) if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= r * r) fn(x, y, px, py);
    }
  }
}

export class Sketch {
  constructor(seed, key, w, h, { mirror = null } = {}) {
    this.w = w;
    this.h = h;
    this.board = new Board(0, 0, w, h);
    this.d = dice(seed, "sketch", key);
    this.s = hashString(`${seed}|${key}`) & 0xffff;
    const turned = this.d.chance(0.5);
    this.turned = mirror ?? turned; // drawn the other way round: every place comes in two hands
    this.gates = []; // where the road or the path comes in: { x, y, dir }, in tiles, the middle of the opening
    this.habitats = [];
    this.rides = [];
    this.stops = [];
    this.wild = 1; // how thickly it grows on what stays free here (0 not at all, 3 a thick wood)
  }

  fx(x, w = 1) {
    return this.turned ? this.w - x - w : x;
  }

  floor(x, y, w, h, surf = PLAZA, occ = FLOOR) {
    this.board.fill(this.fx(x, w), y, w, h, surf, occ);
  }

  patch(cx, cy, rx, ry, surf, rough = 0.35, occ = FLOOR) {
    blob(this.board, this.turned ? this.w - cx : cx, cy, rx, ry, surf, occ, this.s + Math.round(cx * 7 + cy * 13), rough);
  }

  // A path or a drive inside the place.
  way(points, width = 2, surf = PATH) {
    const { board } = this;
    along(points.map(([x, y]) => [this.turned ? this.w - x : x, y]), width / 2 + 0.12, (x, y) => {
      if (!board.has(x, y)) return;
      const i = board.at(x, y);
      if (board.occ[i] === BUILT || board.occ[i] === DRESS) return;
      if (board.occ[i] === WET) board.surf[i] = BRIDGE;
      else board.surf[i] = surf;
      board.occ[i] = WAY;
    });
  }

  gate(x, y, dir) {
    this.gates.push({ x: this.turned ? this.w - x : x, y, dir: this.turned && dir % 2 === 0 ? 2 - dir : dir });
  }

  // A piece of furniture with its foot on (x, y).
  put(kind, x, y, { variant = null, ...more } = {}) {
    const ok = dress(this.board, kind, this.fx(x, footOf(kind).w), y, this.d, more);
    if (ok && variant !== null) this.board.props.at(-1).variant = variant;
    return ok;
  }

  // Something big: nothing grows where it would hide it or behind it, and the row in front of it stays open.
  sight(kind, x, y, more = {}) {
    const { board } = this;
    const foot = footOf(kind);
    if (!this.put(kind, x, y, { over: true, ...more })) return false;
    const p = board.props.at(-1);
    const size = PROPS[kind];
    board.fill(this.fx(x, foot.w), y, foot.w, foot.h, null, KEEP);
    for (const r of size.solids ?? [size.solid]) blockedTiles({ x: p.x + r.x, y: p.y + r.y, w: r.w, h: r.h }, (tx, ty) => {
      if (board.has(tx, ty)) board.occ[board.at(tx, ty)] = BUILT;
    });
    board.keep(Math.floor(p.x / TILE), Math.floor(p.y / TILE), Math.ceil(p.w / TILE), Math.ceil(p.h / TILE));
    board.keep(this.fx(x, foot.w) - 1, y + foot.h, foot.w + 2, 1);
    return true;
  }

  // A house with the top left corner of its tiles at (x, y); foot: (x, y) is its bottom left one instead.
  house(kind, x, y, { size = null, foot = false } = {}) {
    const [w, h] = size ?? HOUSE[kind](this.d);
    const tw = Math.ceil(w / TILE);
    const th = Math.ceil(h / TILE);
    const top = foot ? y - th + 1 : y;
    const left = this.fx(x, tw);
    if (!this.board.every(left, top, tw, th, (occ) => occ === FREE || occ === FLOOR || occ === KEEP)) return null;
    this.board.fill(left, top, tw, th, null, BUILT);
    this.board.keep(left, top + th, tw, 1);
    this.board.buildings.push(building(kind, left * TILE + ((tw * TILE - w) >> 1), (top + th) * TILE - h, w, h, this.d));
    return { x: this.turned ? this.w - left - tw : left, y: top, w: tw, h: th };
  }

  // A fence or a hedge around a box, with openings: [x, y, how many tiles], on its rim.
  fence(x, y, w, h, { kind = "fence", gaps = [], whole = 1, posts = false } = {}) {
    const variant = this.d.int(0, 3);
    const open = new Set(gaps.flatMap(([gx, gy, n = 2]) => Array.from({ length: n }, (_, k) => (gx > x && gx < x + w - 1 ? `${gx + k},${gy}` : `${gx},${gy + k}`))));
    const set = (piece, px, py) => {
      if (!open.has(`${px},${py}`) && this.d.chance(whole)) this.put(piece, px, py, { over: true, variant });
    };
    for (let px = x; px < x + w; px += 1) for (const py of [y, y + h - 1]) set(kind, px, py);
    for (let py = y + 1; py < y + h - 1; py += 1) for (const px of [x, x + w - 1]) set(`${kind}v`, px, py);
    if (posts) for (const [gx, gy, n = 2] of gaps) if (gx > x && gx < x + w - 1) for (const px of [gx - 1, gx + n]) this.swap("gatepost", px, gy);
  }

  // Puts something in the place of what stands on this tile.
  swap(kind, x, y) {
    const { board } = this;
    const tx = this.fx(x);
    if (!board.has(tx, y)) return;
    board.props = board.props.filter((p) => {
      const solid = PROPS[p.kind].solid;
      return !solid || Math.floor((p.x + solid.x + solid.w / 2) / TILE) !== tx || Math.floor((p.y + solid.y + solid.h / 2) / TILE) !== y;
    });
    board.occ[board.at(tx, y)] = FREE;
    this.put(kind, x, y);
  }

  // Graves in rows, here and there one missing; each a little out of line, as old ones are.
  graves(x, y, cols, rows, { stepX = 2, stepY = 2, whole = 0.86, wobble = 1 } = {}) {
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (this.d.chance(whole)) this.put("grave", x + c * stepX, y + r * stepY, { dx: this.d.int(-wobble, wobble), dy: this.d.int(-wobble, wobble) });
  }

  // Furniture here and there in a box, never two on the same spot.
  strew(kinds, count, [x, y, w, h] = [0, 0, this.w, this.h], apart = 1) {
    let left = count;
    for (let tries = 0; tries < count * 9 && left > 0; tries += 1) {
      const kind = this.d.pick(kinds);
      const foot = footOf(kind);
      const px = this.d.int(x, x + w - foot.w);
      const py = this.d.int(y, y + h - foot.h);
      const tx = this.fx(px, foot.w);
      if (!this.board.every(tx - apart, py - apart, foot.w + apart * 2, foot.h + apart * 2, (occ) => occ !== DRESS && occ !== BUILT) || !covers(this.board, kind, tx, py, HIDES_NOTHING)) continue;
      if (this.put(kind, px, py, { dx: this.d.int(-3, 3), dy: this.d.int(-3, 3) })) left -= 1;
    }
  }

  // What takes one to another place (a thing of its own, world-model.js puts it there): the picture's top left tile is
  // (x, y). Right before it one is asked; whoever arrives stands a little further off.
  passage(kind, x, y) {
    const { board } = this;
    const size = THING_SIZES[kind];
    const tw = Math.ceil(size.w / TILE);
    const th = Math.ceil(size.h / TILE);
    const left = this.fx(x, tw);
    const at = { x: left * TILE + ((tw * TILE - size.w) >> 1), y: (y + th) * TILE - size.h };
    board.each(left, y, tw, th, (i) => (board.occ[i] = KEEP));
    if (kind === "cavemouth") {
      // it opens in a face of rock
      board.fill(left, y, tw, th, CLIFF, BUILT);
      board.fill(left + 2, y + th - 1, 2, 1, PATH, KEEP);
    }
    for (const r of size.solids) blockedTiles({ x: at.x + r.x, y: at.y + r.y, w: r.w, h: r.h }, (tx, ty) => board.fill(tx, ty, 1, 1, null, BUILT));
    board.each(left - 1, y + th, tw + 2, 4, (i) => {
      if (board.occ[i] === FREE || board.occ[i] === FLOOR) board.occ[i] = KEEP;
    });
    const middle = at.x + size.w / 2;
    const depth = kind === "portal" ? 30 : 26;
    const top = kind === "portal" ? at.y + 72 : kind === "station" ? at.y + size.h - 14 : at.y + size.h - 4;
    const wide = kind === "portal" ? 40 : kind === "cavemouth" ? 44 : Math.min(96, size.w - 16);
    this.exit = { at, ask: { x: middle - wide / 2, y: top, w: wide, h: depth }, arrive: { x: middle, y: top + depth + 24, dir: 2 } };
  }

  home(kind, x, y, w, h) {
    this.habitats.push({ kind, x: this.fx(x, w), y, w, h });
  }

  // Something to ride, in the middle of the tile (x, y).
  ride(kind, x, y, dir = 0) {
    this.rides.push({ kind, x: (this.turned ? this.w - x : x) * TILE, y: y * TILE, dir: this.turned ? (12 - dir) % 8 : dir });
    this.board.keep(this.fx(Math.floor(x) - 1, 2), Math.floor(y) - 1, 2, 2);
  }
}

const names = (kind) => SIGHTS[kind].name;

// ---------------------------------------------------------------- the same idea, everywhere its own: where the dead lie

const yardWithGraves = ({ chapel = true, ground = PARK, wall = "hedge", tree = "tree", path = ALLEY }) => (k) => {
  const { d } = k;
  k.floor(1, 2, 26, 18, ground);
  k.way([[14, 21], [14, 11]], 2, path);
  k.way([[4, 12.5], [24, 12.5]], 1, path);
  if (chapel) k.sight("chapel", 12, 6);
  else k.sight("crypt", 12, 7);
  k.sight("crypt", 21, 4);
  k.fence(1, 2, 26, 18, { kind: wall, gaps: [[13, 19, 2]], posts: true, whole: 0.97 });
  k.graves(3, 5, 4, 4);
  k.graves(18, 5, 4, 4);
  k.graves(3, 14, 5, 2);
  k.graves(17, 14, 5, 2);
  for (const [x, y] of [[2, 3], [25, 17], [2, 17], [25, 11]]) k.put(d.chance(0.6) ? tree : "bigtree", x, y);
  k.put("lamp", 11, 17);
  k.put("bench", 16, 17);
  k.strew(["flowers", "flowers", "bush"], 9, [2, 3, 24, 15], 0);
  k.gate(14, 21, 1);
  k.home("graves", 2, 3, 24, 16);
};

// ---------------------------------------------------------------- the places

// size: [w, h] in tiles · road: how wide the way to it is (3 and more: cars go there, 2: a path) · name: what it's called
// (one of these) · draw: what's there.
export const SCENES = {
  // ---- the river town
  farm: {
    size: [42, 28], kind: "farm", road: 3, name: ["Miller's farm", "The old barn", "Weber's farm", "Four Winds farm"],
    draw(k) {
      const { d } = k;
      k.wild = 0.5;
      k.patch(20, 13, 9.5, 6, ALLEY, 0.25);
      k.way([[20.5, 28], [20.5, 15]], 3, ROAD);
      k.sight("barn", 21, 7);
      k.house("farm", 12, 9, { foot: true });
      k.put("well", 14, 12);
      k.put("pile", 12, 16);
      k.put("shed", 25, 15);
      k.put("table", 16, 15);
      // the fields
      k.floor(1, 2, 10, 9, FIELD);
      k.floor(1, 13, 10, 12, FIELD);
      k.floor(24, 20, 16, 7, FIELD);
      k.sight("scarecrow", 5, 6);
      k.sight("scarecrow", 30, 23);
      k.fence(0, 1, 12, 25, { gaps: [[11, 11, 3], [0, 11, 2]], whole: 0.94 });
      // the meadow with its fence
      k.floor(29, 2, 12, 15, PARK);
      k.fence(28, 1, 14, 17, { gaps: [[28, 9, 3]], whole: 0.97 });
      k.put("bigtree", 37, 4);
      k.put("haystack", 38, 13);
      k.put("haystack", 25, 11);
      k.put("haystack", 15, 19);
      k.put("haystack", 17, 21);
      k.strew(["flowers", "bush", "flowers"], 5, [30, 3, 9, 12]);
      k.home("pasture", 29, 3, 12, 14);
      k.home("field", 1, 13, 10, 12);
      k.home("field", 24, 20, 16, 7);
      k.home("yard", 13, 10, 14, 8);
      k.ride("pickup", 23, 14, 0);
      k.ride("horse", 26.5, 13, 4);
      k.gate(20.5, 28, 1);
      k.stops.push({ x: 20.5, y: 27 });
      if (d.chance(0.5)) k.put("play", 13, 18);
    },
  },
  churchyard: { size: [28, 21], kind: "graveyard", road: 2, name: ["St. Elijah's", "The old churchyard", "St. Anna's"], draw: yardWithGraves({}) },
  stones: {
    size: [24, 20], kind: "stones", road: 2, name: names("menhir"),
    draw(k) {
      k.wild = 2.4;
      k.patch(12, 10, 9.5, 7, PARK, 0.3);
      const count = k.d.int(9, 11);
      for (let n = 0; n < count; n += 1) {
        const a = (n / count) * Math.PI * 2 + 0.2;
        if (Math.abs(Math.cos(a)) < 0.16 && Math.sin(a) > 0) continue; // the way in
        k.sight("menhir", Math.round(11.5 + Math.cos(a) * 6.6), Math.round(9.5 + Math.sin(a) * 4.6));
      }
      k.put("rock", 11, 9);
      k.put("rock", 12, 9, { over: true });
      k.way([[12, 20], [12, 13]], 1);
      k.strew(["flowers", "flowers", "rock", "bush"], 9, [4, 4, 16, 13]);
      k.gate(12, 20, 1);
      k.home("wood", 1, 1, 22, 6);
    },
  },
  castle: {
    size: [26, 17], kind: "castle", road: 2, name: names("keep"),
    draw(k) {
      k.wild = 0.6;
      k.patch(13, 11, 11, 5.4, PLAZA, 0.5);
      k.sight("keep", 8, 6);
      // what's left of the wall
      for (const [x, y] of [[2, 8], [3, 8], [2, 10], [2, 11], [3, 13], [5, 14], [7, 14], [16, 14], [18, 14], [20, 13], [22, 11], [22, 9], [21, 8]]) if (k.d.chance(0.82)) k.put(k.d.pick(["rock", "pile", "rock"]), x, y);
      k.way([[12, 17], [12.5, 11]], 2);
      k.put("bigtree", 4, 10);
      k.put("statue", 18, 11);
      k.strew(["rock", "bush", "flowers", "rock"], 8, [2, 10, 22, 5]);
      k.gate(12, 17, 1);
      k.home("rocks", 1, 9, 24, 7);
    },
  },
  oldwood: {
    size: [46, 30], kind: "woods", road: 2, name: ["The old wood", "The fox wood", "Badger's wood"],
    draw(k) {
      k.wild = 3;
      k.patch(13, 10, 6, 4.4, PARK, 0.4);
      k.patch(33, 9, 5.4, 4, PARK, 0.4);
      k.patch(32, 21, 6.4, 4.6, PARK, 0.4);
      k.patch(32, 21.5, 3.6, 2.2, WATER, 0.4, WET);
      k.way([[16, 30], [15, 25], [18, 20], [15, 15], [13, 11]], 1);
      k.way([[14, 10], [19, 8], [25, 11], [32, 9]], 1);
      k.way([[34, 11], [38, 15], [36, 18]], 1);
      k.way([[18, 20], [23, 22], [27, 20]], 1);
      k.sight("treehouse", 33, 8);
      k.put("pile", 10, 9);
      k.put("bench", 14, 8);
      k.put("bench", 28, 17);
      k.put("shed", 9, 11);
      k.strew(["flowers", "flowers", "rock", "bush"], 14, [8, 6, 32, 20]);
      k.gate(16, 30, 1);
      k.home("wood", 1, 1, 22, 14);
      k.home("wood", 1, 16, 20, 13);
      k.home("wood", 24, 1, 21, 13);
      k.home("pond", 27, 17, 11, 9);
    },
  },
  orchard: {
    size: [28, 20], kind: "orchard", road: 2, name: ["The apple orchard", "The plum orchard", "Grandfather's orchard"],
    draw(k) {
      k.wild = 0.4;
      k.floor(1, 1, 26, 18, PARK);
      k.fence(1, 1, 26, 18, { gaps: [[13, 18, 2]], posts: true, whole: 0.96 });
      for (let y = 4; y < 17; y += 3) for (let x = 4; x < 19; x += 3) if (x !== 13 && k.d.chance(0.94)) k.put("tree", x, y, { variant: 1 });
      for (let x = 20; x < 26; x += 2) k.sight("hive", x, 4);
      k.put("shed", 22, 8);
      k.put("table", 21, 12);
      k.put("crate", 20, 14);
      k.put("crate", 21, 14, { dx: 2 });
      k.way([[14, 20], [14, 4]], 2);
      k.strew(["flowers"], 12, [2, 2, 24, 16], 0);
      k.gate(14, 20, 1);
      k.home("yard", 19, 6, 8, 11);
    },
  },
  oldhouses: {
    size: [28, 13], kind: "ruins", road: 2, name: names("oldhouse"),
    draw(k) {
      k.wild = 0.6;
      k.way([[0, 10], [9, 10.5], [19, 9.5], [28, 10]], 2);
      const y = () => k.d.int(5, 6);
      k.sight("oldhouse", 2, y());
      k.sight("oldhouse", 9, y() - 1);
      k.sight("oldhouse", 16, y());
      if (k.d.chance(0.7)) k.sight("oldhouse", 23, y() - 1);
      k.put("well", 14, 7);
      k.put("pile", 7, 8);
      k.graves(21, 12, 2, 1);
      k.strew(["fence", "rock", "bush", "fence", "tree"], 10, [1, 7, 26, 5]);
      k.gate(0, 10, 2);
      k.gate(28, 10, 0);
      k.home("rocks", 1, 7, 26, 6);
    },
  },
  // wheel: the rows where its wheel hangs into the river on the left
  watermill: {
    size: [18, 14], kind: "mill", road: 2, name: names("watermill"), wheel: [1, 2, 3, 4, 5, 6],
    draw(k) {
      k.wild = 0.5;
      k.turned = false;
      k.sight("watermill", 0, 5);
      k.patch(9, 10, 7, 3, ALLEY, 0.3);
      k.put("pile", 9, 7);
      k.put("crates", 11, 7);
      k.put("bigtree", 14, 4);
      k.put("bench", 6, 11);
      k.way([[18, 11], [6, 10]], 2);
      k.gate(18, 11, 0);
    },
  },
  // the same with a small yard, where the bank is narrow
  smallmill: {
    size: [12, 9], kind: "mill", road: 2, name: names("watermill"), wheel: [1, 2, 3, 4, 5, 6],
    draw(k) {
      k.wild = 0.4;
      k.turned = false;
      k.sight("watermill", 0, 5);
      k.patch(6, 7.5, 5, 1.6, ALLEY, 0.2);
      k.put("pile", 8, 5);
      k.put("crates", 9, 3);
      k.way([[12, 7], [5, 7]], 2);
      k.gate(12, 7, 0);
    },
  },

  lighthouse: {
    size: [16, 12], kind: "lighthouse", road: 2, name: ["The lighthouse", "The old light"],
    draw(k) {
      k.wild = 0.15;
      k.patch(8, 8, 6, 3.4, PARK, 0.3);
      k.sight("lighthouse", 7, 7);
      k.house("hut", 11, 8, { foot: true });
      k.put("bench", 3, 9);
      k.put("lamp", 5, 7);
      k.strew(["rock", "rock", "flowers"], 5, [1, 5, 14, 6]);
      k.way([[8, 12], [8, 10]], 2);
      k.gate(8, 12, 1);
    },
  },
  wreck: {
    size: [20, 12], kind: "wreck", road: 2, name: names("wreck"),
    draw(k) {
      k.wild = 0.1;
      k.sight("wreck", 5, 5);
      k.put("crate", 3, 8);
      k.put("barrel", 15, 8);
      k.put("crates", 16, 5);
      k.strew(["rock", "crate", "rock"], 6, [1, 4, 18, 7]);
      k.gate(10, 12, 1);
      k.home("shore", 1, 5, 18, 7);
    },
  },
  islet: {
    size: [18, 12], kind: "island", road: 0, name: ["Goat island", "The far island", "Nobody's island", "Turtle island"],
    draw(k) {
      k.wild = 0.8;
      k.patch(9, 6, 6, 3.6, GROUND, 0.4);
      k.house("hut", 7, 5, { foot: true });
      k.put("table", 11, 6);
      k.put("crates", 5, 6);
      k.put("barrel", 12, 4);
      k.put("tree", 4, 4);
      k.put("tree", 13, 7);
      k.strew(["rock", "bush"], 5, [2, 2, 14, 8]);
      k.home("shore", 1, 1, 16, 10);
    },
  },

  // ---- the mountain village
  monastery: {
    size: [34, 22], kind: "monastery", road: 2, name: names("monastery"),
    draw(k) {
      k.wild = 1;
      k.floor(5, 9, 24, 10, PLAZA);
      k.sight("monastery", 11, 6);
      k.fence(4, 5, 26, 15, { kind: "hedge", gaps: [[16, 19, 2]], posts: true });
      k.way([[17, 22], [17, 11]], 2, WALK);
      for (const y of [12, 16]) for (const x of [14, 19]) k.put("lamp", x, y);
      k.graves(6, 13, 3, 3);
      k.put("statue", 24, 13);
      k.put("well", 23, 16);
      k.put("bench", 21, 12);
      k.put("bed", 25, 10);
      k.put("bed", 25, 11);
      for (const [x, y] of [[2, 5], [31, 6], [2, 12], [31, 14], [2, 18], [31, 19]]) k.put("bigtree", x, y);
      k.gate(17, 22, 1);
      k.home("graves", 5, 12, 8, 7);
    },
  },
  slope: {
    size: [26, 40], kind: "ski", road: 3, name: ["The ski lift", "The long run"],
    draw(k) {
      k.wild = 1.6;
      for (let y = 5; y < 34; y += 1) k.floor(Math.round(9 + Math.sin(y / 6) * 2), y, 13, 1, SNOWCAP);
      // the lift goes straight up beside the run
      for (let y = 4; y < 36; y += 6) k.sight("pylon", 5, y);
      k.sight("cabin", 12, 3);
      k.floor(3, 34, 21, 4, WALK);
      k.house("shop", 15, 33, { foot: true });
      k.put("bench", 8, 36);
      k.put("stall", 20, 35);
      k.put("lamp", 11, 36);
      k.put("snowman", 23, 32);
      for (const y of [12, 18, 24, 29]) for (const x of [7, 21]) k.put("fencev", x + Math.round(Math.sin(y / 6) * 2), y);
      k.way([[13, 40], [13, 36]], 3, ROAD);
      k.gate(13, 40, 1);
      k.ride("snowmobile", 6, 37.5, 0);
      k.ride("snowmobile", 9.5, 37.5, 0);
      k.home("peak", 9, 6, 12, 20);
    },
  },
  icelake: {
    size: [38, 26], kind: "lake", road: 2, name: ["The frozen lake", "Mirror lake", "The still lake"],
    draw(k) {
      k.wild = 1.5;
      k.patch(19, 13, 17, 11, PARK, 0.2);
      k.patch(20, 12, 13, 7.6, WATER, 0.35, WET);
      // the ice holds at one side: a way out to the fishing hole
      k.way([[11, 26], [11, 21], [15, 18], [15, 12]], 2);
      k.sight("igloo", 3, 9);
      k.sight("igloo", 5, 15);
      k.sight("igloo", 32, 18);
      k.put("bench", 21, 22);
      k.put("barrel", 17, 21);
      k.put("snowman", 9, 20);
      k.put("pile", 7, 19);
      k.strew(["rock", "tree", "bush", "rock"], 11, [2, 3, 34, 21]);
      k.gate(11, 26, 1);
      k.home("pond", 5, 3, 30, 19);
    },
  },
  cabin: {
    size: [26, 18], kind: "cabin", road: 2, name: names("cabin"),
    draw(k) {
      k.wild = 2.6;
      k.patch(13, 11, 9, 5, GROUND, 0.35);
      k.sight("cabin", 10, 7);
      k.put("pile", 15, 8);
      k.put("pile", 17, 8);
      k.put("pile", 16, 10);
      k.put("shed", 5, 8);
      k.put("kennel", 7, 12);
      k.put("kennel", 5, 13);
      k.put("table", 12, 13);
      k.way([[13, 18], [13, 10]], 2);
      k.gate(13, 18, 1);
      k.ride("dogsled", 18, 14, 0);
      k.home("wood", 1, 1, 24, 6);
      k.home("yard", 5, 9, 15, 7);
    },
  },
  snowyard: { size: [28, 21], kind: "graveyard", road: 2, name: ["The white churchyard", "The climbers' rest"], draw: yardWithGraves({ wall: "fence", ground: GROUND, path: WALK }) },
  observatory: {
    size: [20, 14], kind: "observatory", road: 2, name: names("observatory"),
    draw(k) {
      k.wild = 0.3;
      k.patch(10, 9, 8, 4, WALK, 0.2);
      k.sight("observatory", 7, 5);
      k.put("bench", 13, 10);
      k.put("lamp", 6, 10);
      k.strew(["rock", "rock"], 5, [1, 8, 18, 5]);
      k.gate(10, 14, 1);
      k.way([[10, 14], [10, 9]], 2);
      k.home("peak", 1, 7, 18, 7);
    },
  },
  waterfall: {
    size: [22, 14], kind: "waterfall", road: 2, name: names("icefall"),
    draw(k) {
      k.wild = 1;
      k.patch(11, 9.5, 8.5, 3.6, WATER, 0.3, WET);
      k.sight("icefall", 8, 3, {});
      k.way([[11, 14], [10, 12.4]], 2);
      k.put("bench", 15, 13);
      k.strew(["rock", "rock", "bush"], 7, [1, 5, 20, 8], 0);
      k.gate(11, 14, 1);
      k.home("rocks", 1, 4, 20, 10);
    },
  },

  // ---- the night city
  stadium: {
    size: [46, 32], kind: "stadium", road: 3, name: ["The night stadium", "The Volt arena"],
    draw(k) {
      k.wild = 0.5;
      k.floor(3, 6, 40, 14, PLAZA);
      k.sight("stadium", 17, 8);
      k.floor(3, 20, 40, 9, ALLEY);
      for (const y of [21, 25]) for (let x = 4; x < 41; x += 4) if (Math.abs(x - 22) > 3 && k.d.chance(0.72)) k.put("parked", x, y);
      k.way([[23, 32], [23, 17]], 4, ROAD);
      k.put("billboard", 4, 10);
      k.put("billboard", 37, 10);
      for (const x of [13, 32]) k.sight("vending", x, 15);
      for (const x of [14, 31]) k.sight("vending", x, 15);
      for (const x of [6, 10, 34, 38]) k.put("lamp", x, 18);
      k.put("stall", 8, 13);
      k.put("stall", 35, 13);
      k.strew(["bin", "bench", "planter"], 8, [4, 13, 38, 5]);
      k.gate(23, 32, 1);
      k.stops.push({ x: 23, y: 30 });
      k.ride("hovercar", 12, 19.5, 0);
      k.home("square", 4, 13, 38, 6);
      k.home("roof", 16, 1, 14, 8);
    },
  },
  arcade: {
    size: [30, 20], kind: "arcade", road: 3, name: ["The arcade", "Insert Coin"],
    draw(k) {
      k.wild = 0.4;
      k.floor(1, 6, 28, 11, PLAZA);
      k.sight("arcade", 11, 7);
      k.house("shop", 3, 9, { foot: true });
      k.house("shop", 22, 9, { foot: true });
      for (let x = 7; x < 11; x += 1) k.sight("vending", x, 10);
      k.put("stall", 21, 12);
      k.put("stall", 4, 13);
      k.put("lamp", 10, 14);
      k.put("lamp", 19, 14);
      k.strew(["bench", "planter", "bin", "crate"], 7, [2, 11, 26, 5]);
      k.way([[15, 20], [15, 13]], 3, ROAD);
      k.gate(15, 20, 1);
      k.ride("hoverboard", 18, 11.5, 0);
      k.ride("hoverboard", 13, 12, 4);
      k.home("square", 2, 11, 26, 6);
    },
  },
  holosquare: {
    size: [30, 24], kind: "square", road: 3, name: ["Hologram square", "The square of ghosts"],
    draw(k) {
      k.wild = 0.3;
      k.floor(2, 6, 26, 15, PLAZA);
      k.floor(5, 5, 20, 17, PLAZA);
      k.sight("holo", 13, 13);
      for (const [x, y] of [[9, 9], [20, 9], [9, 17], [20, 17]]) k.put("lamp", x, y);
      for (const [x, y] of [[10, 12], [18, 12], [10, 16], [18, 16]]) k.put("bench", x, y);
      for (const x of [2, 9, 17, 23]) k.house(k.d.pick(["shop", "shop", "house"]), x, 5, { foot: true });
      k.put("stall", 3, 12);
      k.put("stall", 24, 11);
      k.put("stall", 24, 16);
      k.put("planter", 4, 18);
      k.strew(["planter", "bin", "statue"], 5, [3, 9, 24, 11]);
      k.way([[15, 24], [15, 19]], 3, ROAD);
      k.gate(15, 24, 1);
      k.home("square", 3, 8, 24, 13);
    },
  },
  servers: {
    size: [34, 24], kind: "servers", road: 3, name: ["The cold servers", "Block zero"],
    draw(k) {
      k.wild = 0.3;
      k.floor(1, 2, 32, 20, ALLEY);
      for (const y of [6, 13]) for (const x of [4, 14, 24]) k.sight("serverfarm", x, y);
      k.fence(1, 2, 32, 20, { gaps: [[15, 21, 4]] });
      for (const x of [3, 12, 22, 31]) k.put("lamp", x, 18);
      k.put("crates", 28, 18);
      k.put("barrel", 26, 19);
      k.way([[17, 24], [17, 18]], 3, ROAD);
      k.gate(17, 24, 1);
      k.home("scrap", 2, 16, 14, 5);
    },
  },
  scrapyard: {
    size: [32, 20], kind: "scrap", road: 3, name: ["The scrapyard", "Dead machines"],
    draw(k) {
      k.wild = 0.7;
      k.patch(16, 10, 15, 8.6, ALLEY, 0.25);
      for (const [x, y] of [[4, 5], [11, 4], [22, 4], [26, 9], [3, 12]]) k.sight("scrapheap", x, y, { dx: k.d.int(-4, 4) });
      k.fence(0, 1, 32, 18, { gaps: [[14, 18, 4]], whole: 0.86 });
      for (const [x, y] of [[10, 10], [18, 8], [20, 13]]) k.put("parked", x, y);
      k.strew(["crate", "barrel", "crates", "bin", "barrel"], 11, [2, 4, 28, 13]);
      k.way([[16, 20], [16, 11]], 3, ROAD);
      k.gate(16, 20, 1);
      k.home("scrap", 2, 3, 28, 14);
    },
  },
  shrine: {
    size: [26, 20], kind: "graveyard", road: 2, name: ["The small shrine", "The garden of names"],
    draw(k) {
      k.wild = 2;
      k.floor(2, 3, 22, 15, PARK);
      k.sight("shrine", 11, 5);
      k.way([[13, 20], [13, 8]], 2, WALK);
      k.graves(4, 6, 3, 5);
      k.graves(17, 6, 3, 5);
      k.fence(2, 3, 22, 15, { kind: "hedge", gaps: [[12, 17, 2]], posts: true });
      for (const y of [9, 13]) for (const x of [10, 15]) k.put("lamp", x, y);
      for (const [x, y] of [[8, 4], [18, 4], [3, 15], [22, 14]]) k.put("tree", x, y);
      k.strew(["flowers", "bush"], 8, [3, 5, 20, 12], 0);
      k.gate(13, 20, 1);
      k.home("graves", 3, 5, 20, 12);
    },
  },
  flats: {
    size: [38, 26], kind: "flats", road: 3, name: ["The flats", "The sky blocks", "Block nine"],
    draw(k) {
      k.wild = 0.5;
      k.floor(1, 8, 36, 15, ALLEY);
      for (const x of [1, 8, 15, 22, 29]) k.house("block", x, 9, { foot: true });
      k.house("block", 1, 20, { foot: true });
      k.house("block", 31, 20, { foot: true });
      k.floor(12, 13, 13, 7, PARK);
      k.put("play", 14, 15);
      k.put("tree", 22, 15);
      k.put("tree", 13, 18);
      k.put("bench", 18, 14);
      k.put("table", 18, 17);
      for (const x of [9, 26]) k.put("lamp", x, 12);
      for (const x of [9, 13, 21, 25]) if (k.d.chance(0.75)) k.put("parked", x, 21);
      k.way([[19, 26], [19, 23]], 3, ROAD);
      k.gate(19, 26, 1);
      k.stops.push({ x: 19, y: 24.5 });
      k.home("street", 8, 11, 22, 12);
      k.home("roof", 2, 2, 30, 5);
    },
  },
  funfair: {
    size: [30, 22], kind: "fair", road: 3, name: ["The night wheel", "The funfair"],
    draw(k) {
      k.wild = 0.3;
      k.floor(2, 7, 26, 12, PLAZA);
      k.sight("ferris", 12, 9);
      for (const [x, y] of [[4, 10], [4, 14], [22, 9], [23, 14]]) k.put("stall", x, y);
      for (const [x, y] of [[9, 12], [20, 12], [9, 17], [20, 17]]) k.put("lamp", x, y);
      k.sight("vending", 20, 10);
      k.strew(["bench", "planter", "bin"], 6, [3, 11, 24, 7]);
      k.way([[15, 22], [15, 14]], 3, ROAD);
      k.gate(15, 22, 1);
      k.home("square", 3, 12, 24, 7);
    },
  },

  // ---- the foundry town
  slag: {
    size: [38, 24], kind: "slag", road: 3, name: ["The slag heaps", "The black hills"],
    draw(k) {
      k.wild = 0.5;
      k.patch(19, 13, 17, 9.5, LOT, 0.3);
      for (const [x, y] of [[3, 5], [13, 4], [24, 5], [29, 12], [2, 13]]) k.sight("slagheap", x, y, { dx: k.d.int(-4, 4) });
      k.floor(10, 14, 18, 2, ALLEY);
      for (const x of [12, 16, 21]) k.sight("orecart", x, 14);
      k.put("lamp", 11, 17);
      k.strew(["rock", "barrel", "rock"], 10, [2, 10, 34, 12]);
      k.way([[19, 24], [19, 16]], 3, ROAD);
      k.gate(19, 24, 1);
      k.home("scrap", 2, 3, 34, 9);
      k.home("rocks", 4, 12, 24, 9);
    },
  },
  trainyard: {
    size: [42, 24], kind: "trains", road: 3, name: names("oldtrain"),
    draw(k) {
      k.wild = 0.5;
      k.floor(1, 2, 40, 18, LOT);
      for (const y of [4, 9, 14]) k.floor(1, y, 40, 3, RAIL, KEEP);
      for (const [x, y] of [[2, 5], [11, 5], [28, 5], [6, 10], [22, 10], [31, 10], [3, 15], [13, 15], [30, 15]]) if (k.d.chance(0.88)) k.sight("oldtrain", x, y);
      k.sight("orecart", 24, 15);
      k.sight("orecart", 27, 15);
      k.put("lamp", 20, 7);
      k.put("lamp", 1, 12);
      k.strew(["barrel", "crates", "bush", "crate"], 9, [2, 17, 38, 3]);
      k.way([[21, 24], [21, 18]], 3, ROAD);
      k.gate(21, 24, 1);
      k.home("scrap", 1, 2, 40, 17);
    },
  },
  furnace: {
    size: [32, 24], kind: "furnace", road: 3, name: names("furnace"),
    draw(k) {
      k.wild = 0.3;
      k.floor(2, 7, 28, 14, ALLEY);
      k.sight("furnace", 12, 8);
      k.sight("tanks", 3, 9);
      k.sight("tanks", 23, 9);
      k.house("hall", 3, 18, { foot: true });
      for (const [x, y] of [[20, 13], [23, 13], [26, 16]]) k.put("crates", x, y);
      k.sight("orecart", 20, 17);
      for (const x of [11, 22]) k.put("lamp", x, 13);
      k.strew(["barrel", "crate", "barrel"], 6, [12, 13, 17, 7]);
      k.way([[16, 24], [16, 14]], 3, ROAD);
      k.gate(16, 24, 1);
      k.ride("steamcar", 19, 20, 0);
      k.home("scrap", 12, 14, 18, 8);
    },
  },
  miners: {
    size: [28, 20], kind: "graveyard", road: 2, name: ["The miners' rest", "The iron crosses"],
    draw(k) {
      k.wild = 0.4;
      k.floor(2, 2, 24, 15, LOT);
      k.fence(2, 2, 24, 15, { gaps: [[13, 16, 2]], posts: true, whole: 0.93 });
      k.sight("crypt", 12, 4);
      k.graves(4, 4, 4, 6);
      k.graves(17, 4, 4, 6);
      k.sight("orecart", 11, 9);
      k.put("lamp", 11, 14);
      k.put("lamp", 16, 14);
      k.put("tree", 24, 3);
      k.way([[14, 20], [14, 8]], 2, ALLEY);
      k.gate(14, 20, 1);
      k.home("graves", 3, 3, 22, 13);
    },
  },
  digger: {
    size: [30, 20], kind: "digger", road: 3, name: names("digger"),
    draw(k) {
      k.wild = 0.4;
      k.patch(15, 11, 13.5, 7.6, LOT, 0.35);
      k.sight("digger", 12, 9);
      k.put("crates", 4, 13);
      k.put("barrel", 6, 13);
      k.strew(["rock", "rock", "barrel", "pile"], 11, [2, 6, 26, 12]);
      k.way([[15, 20], [15, 14]], 3, ROAD);
      k.gate(15, 20, 1);
      k.ride("walker", 21, 15, 4);
      k.home("rocks", 2, 11, 26, 7);
    },
  },
  quarry: {
    size: [26, 18], kind: "quarry", road: 3, name: ["The quarry", "The red quarry"],
    draw(k) {
      k.wild = 0.2;
      k.floor(1, 1, 24, 15, LOT);
      k.sight("gantry", 9, 7);
      k.put("pile", 3, 4);
      k.put("pile", 5, 4);
      k.put("pile", 4, 6);
      k.put("crates", 20, 5);
      k.sight("orecart", 11, 10);
      k.sight("orecart", 19, 11);
      k.strew(["rock", "rock", "pile", "rock"], 12, [2, 2, 22, 12]);
      k.way([[13, 18], [13, 10]], 3, ROAD);
      k.gate(13, 18, 1);
      k.ride("walker", 6, 12, 0);
      k.home("rocks", 1, 1, 24, 15);
    },
  },

  // ---- the port
  containers: {
    size: [38, 26], kind: "containers", road: 3, name: names("containers"),
    draw(k) {
      k.wild = 0.3;
      k.floor(1, 3, 36, 20, LOT);
      for (const y of [6, 11, 16]) for (const x of [3, 11, 22, 30]) if (k.d.chance(0.9)) k.sight("containers", x, y);
      k.way([[19, 26], [19, 5]], 4, ROAD);
      k.fence(1, 3, 36, 20, { gaps: [[17, 22, 4]], whole: 0.96 });
      k.sight("gantry", 25, 20);
      for (const x of [4, 14]) k.put("lamp", x, 20);
      k.put("crates", 8, 20);
      k.strew(["crate", "barrel"], 5, [3, 18, 30, 4]);
      k.gate(19, 26, 1);
      k.ride("trike", 14, 19.5, 0);
      k.home("scrap", 2, 13, 14, 9);
    },
  },
  // its south side lies on the water, one comes from behind
  drydock: {
    size: [34, 22], kind: "dock", road: 3, name: names("drydock"),
    draw(k) {
      k.wild = 0.2;
      k.floor(1, 3, 32, 19, WALK);
      k.sight("drydock", 4, 13);
      k.sight("gantry", 21, 15);
      k.house("hall", 24, 7, { foot: true });
      k.house("shop", 5, 6, { foot: true });
      for (const [x, y] of [[13, 7], [30, 16]]) k.put("crates", x, y);
      for (const x of [2, 15, 19, 31]) k.put("lamp", x, 18);
      for (const x of [4, 9, 23, 28]) k.put("bollard", x, 21);
      k.strew(["barrel", "crate", "bench"], 7, [2, 17, 29, 4]);
      k.way([[17, 0], [17, 14]], 3, ROAD);
      k.gate(17, 0, 3);
      k.home("street", 2, 16, 28, 6);
    },
  },
  sailors: {
    size: [28, 21], kind: "graveyard", road: 2, name: ["The sailors' graves", "Lost at sea"],
    draw: yardWithGraves({ chapel: false, wall: "fence", path: WALK }),
  },
  tankfarm: {
    size: [30, 20], kind: "tanks", road: 3, name: ["The oil tanks", "The round tanks"],
    draw(k) {
      k.wild = 0.3;
      k.floor(1, 3, 28, 14, LOT);
      for (const [x, y] of [[4, 6], [13, 6], [22, 6], [4, 11], [22, 11]]) k.sight("tanks", x, y);
      k.fence(1, 3, 28, 14, { gaps: [[13, 16, 4]] });
      k.put("lamp", 11, 13);
      k.put("lamp", 18, 13);
      k.strew(["barrel", "barrel", "crate"], 6, [10, 10, 10, 5]);
      k.way([[15, 20], [15, 11]], 3, ROAD);
      k.gate(15, 20, 1);
      k.home("scrap", 9, 9, 12, 7);
    },
  },
  gullwood: {
    size: [40, 26], kind: "woods", road: 2, name: ["The gull wood", "The leaning pines"],
    draw(k) {
      k.wild = 2.6;
      k.patch(12, 10, 6, 4.4, PARK, 0.4);
      k.patch(29, 15, 6.4, 5, PARK, 0.4);
      k.patch(29.5, 15.5, 3.4, 2.2, WATER, 0.4, WET);
      k.way([[20, 26], [18, 20], [14, 15], [12, 11]], 1);
      k.way([[18, 19], [23, 19], [25, 17]], 1);
      k.put("bench", 13, 8);
      k.put("table", 10, 10);
      k.put("bench", 28, 19);
      k.strew(["flowers", "rock", "bush", "flowers"], 10, [6, 5, 28, 16]);
      k.gate(20, 26, 1);
      k.home("wood", 1, 1, 21, 12);
      k.home("pond", 24, 11, 11, 9);
    },
  },

  // ---- the desert
  pyramids: {
    size: [58, 42], kind: "pyramids", road: 3, name: ["The great pyramid", "The three pyramids"],
    draw(k) {
      k.wild = 0.3;
      k.floor(9, 15, 24, 5, PLAZA);
      k.sight("pyramid", 13, 10);
      k.floor(19, 20, 4, 18, PLAZA);
      k.floor(16, 28, 10, 4, PLAZA);
      k.sight("smallpyramid", 38, 8);
      k.sight("smallpyramid", 46, 13);
      k.sight("smallpyramid", 36, 17);
      for (const y of [22, 26, 32, 36]) for (const x of [17, 24]) k.sight("obelisk", x, y);
      k.sight("sphinx", 6, 27);
      k.sight("columns", 30, 27);
      k.put("statue", 9, 32);
      k.put("tree", 43, 24);
      k.sight("tent", 45, 27);
      k.put("crates", 49, 29);
      k.way([[21, 42], [21, 36]], 3, ROAD);
      k.strew(["rock", "rock", "bush"], 14, [2, 16, 54, 24]);
      k.gate(21, 42, 1);
      k.ride("camel", 27, 34, 4);
      k.ride("camel", 29.5, 35, 4);
      k.home("dune", 30, 30, 26, 11);
      k.home("rocks", 34, 11, 20, 12);
      k.home("dune", 1, 33, 15, 8);
    },
  },
  tombs: {
    size: [30, 15], kind: "graveyard", road: 2, name: ["The king's tombs", "The valley of doors"],
    draw(k) {
      k.wild = 0.3;
      for (const [x, y] of [[2, 2], [8, 1], [20, 1], [26, 3]]) k.sight("tomb", x, y);
      k.sight("idol", 13, 3);
      k.graves(4, 8, 4, 2, { stepX: 2 });
      k.graves(20, 8, 4, 2, { stepX: 2 });
      k.way([[15, 15], [15, 6.2]], 2);
      k.way([[4, 5.5], [27, 5.5]], 1);
      k.strew(["rock", "rock", "crate", "pot"], 9, [1, 5, 28, 9]);
      k.gate(15, 15, 1);
      k.home("graves", 1, 4, 28, 10);
    },
  },
  caravan: {
    size: [30, 21], kind: "camp", road: 2, name: ["The caravan camp", "The night camp"],
    draw(k) {
      k.wild = 0.2;
      k.patch(15, 10.5, 12, 7.4, LOT, 0.3);
      for (const [x, y] of [[5, 5], [12, 3], [20, 4], [25, 9], [3, 12]]) k.sight("tent", x, y, { dx: k.d.int(-3, 3), dy: k.d.int(-3, 3) });
      k.put("table", 14, 10); // the fire place, everybody sits around it
      for (const [x, y] of [[12, 9], [17, 9], [12, 12], [17, 12]]) k.put("bench", x, y);
      k.put("crates", 9, 14);
      k.put("barrel", 11, 15);
      k.put("line", 22, 13);
      k.put("tree", 1, 6);
      k.strew(["crate", "barrel", "rock", "pot"], 8, [4, 7, 22, 10]);
      k.way([[15, 21], [15, 15]], 2);
      k.gate(15, 21, 1);
      k.ride("camel", 20, 16, 4);
      k.ride("camel", 23, 16.5, 4);
      k.home("camp", 8, 7, 14, 10);
    },
  },
  oasis: {
    size: [32, 22], kind: "oasis", road: 2, name: ["The green eye", "The palm pool", "The last water"],
    draw(k) {
      k.wild = 1;
      k.patch(16, 11, 13.5, 8.6, PARK, 0.3);
      k.patch(16, 10.5, 7.6, 4.4, WATER, 0.4, WET);
      k.way([[16, 22], [16, 17]], 2);
      for (const [x, y] of [[5, 7], [7, 14], [24, 6], [26, 13], [11, 4], [20, 17], [10, 17], [3, 11], [28, 9]]) k.put(k.d.chance(0.6) ? "tree" : "bigtree", x, y, { dx: k.d.int(-3, 3) });
      k.sight("tent", 21, 16);
      k.put("bench", 13, 17);
      k.strew(["bush", "flowers", "tree", "rock"], 14, [3, 3, 26, 17]);
      k.gate(16, 22, 1);
      k.home("oasis", 3, 3, 26, 17);
      k.home("pond", 7, 5, 18, 12);
    },
  },
  bones: {
    size: [30, 18], kind: "bones", road: 2, name: names("ribs"),
    draw(k) {
      k.wild = 0.2;
      for (const [x, y] of [[3, 7], [10, 6], [17, 7], [23, 10]]) k.sight("ribs", x, y, { dy: k.d.int(-4, 4) });
      k.put("rock", 26, 13);
      k.put("rock", 27, 12);
      k.strew(["rock", "bush", "rock"], 9, [1, 9, 28, 8]);
      k.way([[14, 18], [14, 11]], 1);
      k.gate(14, 18, 1);
      k.home("dune", 1, 9, 28, 9);
    },
  },
  nowhere: {
    size: [24, 18], kind: "ruins", road: 2, name: names("arch"),
    draw(k) {
      k.wild = 0.4;
      k.patch(12, 10, 9.5, 5.6, PLAZA, 0.6);
      k.sight("arch", 8, 8);
      k.put("statue", 4, 9);
      k.put("statue", 18, 9);
      k.way([[12, 18], [12, 7]], 2);
      k.strew(["rock", "rock", "pile", "rock"], 10, [2, 6, 20, 10]);
      k.gate(12, 18, 1);
      k.home("rocks", 2, 5, 20, 11);
    },
  },
  dates: {
    size: [32, 20], kind: "farm", road: 2, name: ["The date gardens", "Yusuf's garden"],
    draw(k) {
      k.wild = 0.2;
      k.floor(1, 2, 13, 7, FIELD);
      k.floor(1, 11, 13, 7, FIELD);
      k.floor(18, 11, 13, 7, FIELD);
      k.floor(18, 2, 13, 7, PARK);
      for (let x = 19; x < 30; x += 3) for (const y of [4, 7]) k.put("tree", x, y);
      for (const x of [3, 7, 11]) k.put("tree", x, 9, {});
      k.floor(14, 0, 1, 18, WATER, WET); // the ditch
      k.way([[14, 9.5], [16, 9.5]], 1.2);
      k.put("well", 16, 3);
      k.put("shed", 16, 13);
      k.way([[16.5, 20], [16.5, 17]], 2);
      k.gate(16.5, 20, 1);
      k.home("field", 1, 11, 13, 7);
      k.home("oasis", 14, 2, 17, 7);
    },
  },

  // ---- the moon
  landing: {
    size: [28, 20], kind: "landing", road: 2, name: names("lander"),
    draw(k) {
      k.wild = 0.4;
      k.patch(14, 11, 10, 6, WALK, 0.3);
      k.sight("lander", 12, 8);
      k.sight("moonflag", 18, 10);
      k.sight("oldrover", 21, 13);
      k.put("bench", 9, 13);
      k.way([[14, 20], [14, 12]], 2);
      k.strew(["rock", "rock"], 9, [2, 4, 24, 14]);
      k.gate(14, 20, 1);
      k.home("rocks", 2, 3, 24, 15);
    },
  },
  crash: {
    size: [34, 20], kind: "crash", road: 2, name: names("crashed"),
    draw(k) {
      k.wild = 0.6;
      // the furrow it dug
      for (let x = 2; x < 24; x += 1) k.floor(x, Math.round(7 + (x / 24) * 2 + Math.sin(x) * 0.6), 1, 4, LOT);
      k.patch(23, 10, 9, 5, LOT, 0.5);
      k.sight("crashed", 17, 8);
      for (const [x, y] of [[4, 6], [9, 12], [13, 7], [28, 14]]) k.put(k.d.pick(["crates", "crate", "barrel"]), x, y);
      k.strew(["rock", "crate", "rock", "barrel"], 14, [2, 4, 30, 14]);
      k.way([[19, 20], [19, 14]], 2);
      k.gate(19, 20, 1);
      k.home("scrap", 6, 5, 26, 12);
    },
  },
  solar: {
    size: [36, 24], kind: "solar", road: 3, name: ["The solar field", "The sun catchers"],
    draw(k) {
      k.wild = 0.1;
      k.floor(1, 2, 34, 19, LOT);
      for (const y of [4, 7, 10, 13, 16]) for (const x of [3, 8, 13, 20, 25, 30]) if (k.d.chance(0.96)) k.sight("solar", x, y);
      k.way([[18.5, 24], [18.5, 3]], 3, ROAD);
      for (const y of [5, 11, 17]) k.put("lamp", 1, y);
      k.put("crates", 31, 19);
      k.gate(18.5, 24, 1);
      k.home("rocks", 1, 17, 14, 6);
    },
  },
  bigdish: {
    size: [26, 22], kind: "dish", road: 2, name: names("bigdish"),
    draw(k) {
      k.wild = 0.4;
      k.patch(13, 13, 9.5, 6, WALK, 0.1);
      k.sight("bigdish", 11, 10);
      k.house("hut", 5, 12, { foot: true });
      k.put("crates", 18, 13);
      for (const x of [8, 17]) k.put("lamp", x, 16);
      k.way([[13, 22], [13, 13]], 2);
      k.strew(["rock"], 7, [1, 5, 24, 15]);
      k.gate(13, 22, 1);
      k.ride("rover", 17.5, 17, 0);
      k.home("rocks", 1, 14, 24, 7);
    },
  },
  greenhouses: {
    size: [34, 24], kind: "farm", road: 3, name: ["The greenhouse", "The first garden"],
    draw(k) {
      k.wild = 0.2;
      k.floor(1, 3, 32, 18, WALK);
      for (const [x, y] of [[3, 6], [14, 6], [25, 6], [3, 13]]) k.sight("greenhouse", x, y);
      k.floor(23, 11, 9, 4, FIELD);
      k.floor(23, 16, 9, 4, FIELD);
      for (const x of [12, 21]) k.put("lamp", x, 11);
      k.put("barrel", 12, 14);
      k.put("barrel", 12, 16);
      k.put("bench", 19, 13);
      k.way([[17, 24], [17, 11]], 3, ROAD);
      k.gate(17, 24, 1);
      k.home("yard", 12, 10, 10, 10);
      k.home("field", 23, 11, 9, 9);
    },
  },
  plaques: {
    size: [22, 18], kind: "graveyard", road: 2, name: ["The quiet plaques", "Those who stayed"],
    draw(k) {
      k.wild = 0.3;
      k.patch(11, 9, 8.6, 6.2, PLAZA, 0.05);
      k.sight("moonflag", 10, 8);
      for (let ring = 0; ring < 2; ring += 1) for (let n = 0; n < 8 + ring * 6; n += 1) {
        const a = (n / (8 + ring * 6)) * Math.PI * 2 + 0.3;
        if (Math.abs(Math.cos(a)) < 0.22 && Math.sin(a) > 0) continue;
        k.put("grave", Math.round(10.5 + Math.cos(a) * (4 + ring * 3)), Math.round(8.5 + Math.sin(a) * (2.6 + ring * 2)));
      }
      k.way([[11, 18], [11, 11]], 2, WALK);
      k.put("lamp", 8, 14);
      k.put("lamp", 13, 14);
      k.gate(11, 18, 1);
      k.home("graves", 2, 3, 18, 12);
    },
  },
  drill: {
    size: [24, 18], kind: "drill", road: 2, name: names("drill"),
    draw(k) {
      k.wild = 0.4;
      k.patch(12, 10, 9, 5.6, LOT, 0.3);
      k.sight("drill", 11, 7);
      k.house("hut", 4, 10, { foot: true });
      k.put("crates", 16, 9);
      k.put("barrel", 18, 11);
      k.put("lamp", 8, 12);
      k.strew(["rock", "crate", "rock"], 8, [2, 5, 20, 11]);
      k.way([[12, 18], [12, 11]], 2);
      k.gate(12, 18, 1);
      k.ride("hopper", 16, 13, 4);
      k.home("rocks", 1, 11, 22, 6);
    },
  },

  // ---- under the mountain
  crystals: {
    size: [32, 24], kind: "crystals", road: 2, name: names("bigcrystal"),
    draw(k) {
      k.wild = 0.3;
      k.patch(16, 12, 14, 9.6, GROUND, 0.3);
      for (const [x, y] of [[6, 7], [12, 4], [20, 5], [25, 9], [4, 13], [24, 15], [9, 17]]) k.sight("bigcrystal", x, y, { dx: k.d.int(-4, 4), dy: k.d.int(-3, 3) });
      k.patch(15, 11, 3, 1.8, WATER, 0.3, WET);
      k.put("bench", 14, 14);
      k.strew(["rock", "stalagmite", "flowers"], 12, [4, 5, 24, 15]);
      k.way([[16, 24], [16, 15]], 2);
      k.gate(16, 24, 1);
      k.home("crystal", 3, 3, 26, 17);
    },
  },
  deeplake: {
    size: [48, 28], kind: "lake", road: 2, name: ["The lake without sky", "The black lake"],
    draw(k) {
      k.wild = 0.5;
      k.patch(24, 14, 22, 12, GROUND, 0.2);
      k.patch(25, 12, 17, 7.6, WATER, 0.4, WET);
      k.way([[24, 28], [24, 22], [17, 20], [17, 13]], 2);
      k.house("hut", 8, 20, { foot: true });
      k.house("hut", 33, 22, { foot: true });
      k.put("barrel", 12, 20);
      k.put("crate", 14, 21);
      k.put("lamp", 15, 22);
      k.put("bench", 28, 22);
      k.strew(["stalagmite", "glowshroom", "rock", "stalagmite"], 18, [3, 4, 42, 21]);
      k.gate(24, 28, 1);
      k.home("cavelake", 8, 5, 34, 15);
      k.home("cavern", 5, 18, 14, 7);
    },
  },
  mushrooms: {
    size: [40, 26], kind: "woods", road: 2, name: ["The mushroom wood", "The soft forest"],
    draw(k) {
      k.wild = 1;
      k.patch(20, 13, 18, 11, PARK, 0.25);
      for (const [x, y] of [[5, 9], [10, 6], [14, 11], [8, 16], [21, 6], [27, 9], [33, 7], [31, 15], [35, 13], [25, 18], [13, 20]]) k.sight("giantshroom", x, y, { dx: k.d.int(-5, 5), dy: k.d.int(-4, 4) });
      k.way([[20, 26], [20, 19], [17, 14], [22, 11]], 1);
      k.put("bench", 23, 12);
      k.strew(["glowshroom", "flowers", "glowshroom", "bush"], 24, [4, 4, 32, 18]);
      k.gate(20, 26, 1);
      k.home("cavern", 3, 4, 17, 17);
      k.home("cavern", 21, 4, 16, 17);
    },
  },
  sleepers: {
    size: [36, 20], kind: "graveyard", road: 2, name: names("wallgraves"),
    draw(k) {
      k.wild = 0.2;
      k.floor(3, 6, 30, 11, PLAZA);
      for (const x of [4, 11, 19, 26]) k.sight("wallgraves", x, 5);
      k.graves(6, 11, 5, 2);
      k.graves(21, 11, 5, 2);
      for (const x of [10, 17, 25]) k.put("lamp", x, 9);
      k.way([[18, 20], [18, 8]], 2, WALK);
      k.put("statue", 15, 13);
      k.gate(18, 20, 1);
      k.home("graves", 4, 8, 28, 9);
    },
  },
  temple: {
    size: [34, 22], kind: "temple", road: 2, name: names("deeptemple"),
    draw(k) {
      k.wild = 0.2;
      k.floor(5, 7, 24, 12, PLAZA);
      k.floor(8, 5, 18, 3, PLAZA);
      k.sight("deeptemple", 12, 7);
      k.sight("idol", 7, 11);
      k.sight("idol", 24, 11);
      for (const y of [13, 16]) for (const x of [13, 20]) k.put("lamp", x, y);
      k.way([[17, 22], [17, 12]], 2, WALK);
      k.strew(["stalagmite", "pot", "rock"], 8, [5, 10, 24, 8]);
      k.gate(17, 22, 1);
      k.home("cavern", 5, 11, 24, 8);
    },
  },
  oreworks: {
    size: [34, 20], kind: "mine", road: 3, name: ["The ore works", "The old seam"],
    draw(k) {
      k.wild = 0.4;
      k.floor(2, 4, 30, 13, LOT);
      k.floor(2, 8, 30, 3, RAIL, KEEP);
      for (const x of [5, 9, 24]) k.sight("orecart", x, 9);
      for (const [x, y] of [[4, 5], [12, 4], [26, 5]]) k.put("crates", x, y);
      k.house("hut", 19, 6, { foot: true });
      k.put("lamp", 16, 6);
      k.put("lamp", 7, 13);
      k.strew(["rock", "pile", "rock", "stalagmite"], 13, [2, 12, 30, 5]);
      k.way([[17, 20], [17, 12]], 3, ROAD);
      k.gate(17, 20, 1);
      k.ride("crawler", 21, 14, 0);
      k.home("cavern", 2, 11, 30, 6);
    },
  },
  shroomfarm: {
    size: [34, 22], kind: "farm", road: 3, name: ["The mushroom farm", "Old Greta's beds"],
    draw(k) {
      k.wild = 0.3;
      k.floor(2, 3, 13, 7, FIELD);
      k.floor(2, 12, 13, 7, FIELD);
      k.floor(20, 12, 12, 7, FIELD);
      k.house("farm", 21, 8, { foot: true });
      k.put("well", 28, 8);
      k.put("shed", 16, 5);
      k.floor(16, 9, 14, 2, ALLEY);
      k.way([[17.5, 22], [17.5, 9]], 3, ROAD);
      k.put("lamp", 15, 15);
      k.gate(17.5, 22, 1);
      k.ride("beetle", 23, 10, 0);
      k.home("field", 2, 12, 13, 7);
      k.home("yard", 16, 6, 15, 6);
    },
  },

  // ---- the other side
  mirrors: {
    size: [24, 18], kind: "mirrors", road: 2, name: names("mirror"),
    draw(k) {
      k.wild = 0.2;
      k.patch(12, 9, 10.4, 7, PLAZA, 0.1);
      for (let n = 0; n < 9; n += 1) {
        const a = (n / 9) * Math.PI * 2 + 0.17;
        if (Math.abs(Math.cos(a)) < 0.25 && Math.sin(a) > 0) continue;
        k.sight("mirror", Math.round(11 + Math.cos(a) * 7), Math.round(8.5 + Math.sin(a) * 4.8));
      }
      k.put("statue", 11, 8);
      k.way([[12, 18], [12, 11]], 2, WALK);
      k.gate(12, 18, 1);
      k.home("float", 2, 3, 20, 12);
    },
  },
  stairs: {
    size: [22, 20], kind: "stairs", road: 2, name: names("stairs"),
    draw(k) {
      k.patch(11, 11, 9, 7, GROUND, 0.2);
      k.sight("stairs", 9, 10);
      k.put("lamp", 7, 14);
      k.put("lamp", 14, 14);
      k.strew(["crystal", "bush", "flowers", "rock"].filter((kind) => PROPS[kind]), 7, [3, 6, 16, 11]);
      k.way([[11, 20], [11, 14]], 2);
      k.gate(11, 20, 1);
      k.home("float", 3, 7, 16, 10);
    },
  },
  watcher: {
    size: [26, 20], kind: "eye", road: 2, name: names("eye"),
    draw(k) {
      k.patch(13, 11, 11, 7.4, PARK, 0.25);
      k.sight("eye", 12, 9);
      for (const [x, y] of [[4, 7], [20, 6], [6, 14], [20, 14], [8, 5], [16, 4]]) k.sight("tendril", x, y, { dx: k.d.int(-4, 4) });
      k.put("bench", 14, 14);
      k.way([[13, 20], [13, 12]], 2);
      k.gate(13, 20, 1);
      k.home("float", 3, 9, 20, 8);
    },
  },
  lateclock: {
    size: [24, 18], kind: "clock", road: 2, name: names("clockface"),
    draw(k) {
      k.patch(12, 10, 10, 6.4, WALK, 0.05);
      k.sight("clockface", 10, 8);
      for (let n = 0; n < 12; n += 1) {
        const a = (n / 12) * Math.PI * 2;
        if (Math.abs(Math.cos(a)) < 0.1 && Math.sin(a) > 0) continue;
        k.put(n % 3 ? "pot" : "lamp", Math.round(11.5 + Math.cos(a) * 8), Math.round(9.5 + Math.sin(a) * 5));
      }
      k.way([[12, 18], [12, 11]], 2);
      k.gate(12, 18, 1);
      k.home("float", 3, 5, 18, 11);
    },
  },
  gateway: {
    size: [26, 20], kind: "gate", road: 2, name: names("arch"),
    draw(k) {
      k.patch(13, 11, 11, 7, GROUND, 0.25);
      k.floor(10, 6, 6, 12, WALK);
      k.sight("arch", 10, 8);
      for (const [x, y] of [[4, 8], [20, 9], [5, 14], [20, 15]]) k.sight("door", x, y);
      k.way([[13, 20], [13, 5]], 2, WALK);
      k.strew(["bush", "flowers", "rock"], 7, [3, 5, 20, 12]);
      k.gate(13, 20, 1);
      k.home("float", 3, 5, 20, 12);
    },
  },
  shardgarden: {
    size: [28, 20], kind: "crystals", road: 2, name: ["The glass garden", "The singing glass"],
    draw(k) {
      k.patch(14, 10, 12, 7.8, PARK, 0.3);
      for (const [x, y] of [[4, 6], [10, 4], [18, 5], [22, 9], [6, 12], [19, 13]]) k.sight("bigcrystal", x, y, { dx: k.d.int(-4, 4) });
      k.strew(["glowshroom", "flowers", "bush", "glowshroom"], 13, [3, 3, 22, 14]);
      k.put("bench", 13, 9);
      k.way([[14, 20], [14, 11]], 2);
      k.gate(14, 20, 1);
      k.home("crystal", 3, 3, 22, 14);
    },
  },
  forgotten: {
    size: [26, 20], kind: "graveyard", road: 2, name: ["The graves of nobody", "Names not yet used"],
    draw(k) {
      k.patch(13, 10, 11.4, 8, PARK, 0.2);
      // they lie in a spiral, the newest in the middle
      for (let n = 0; n < 26; n += 1) {
        const a = n * 0.62;
        const r = 1.6 + n * 0.29;
        k.put("grave", Math.round(12.5 + Math.cos(a) * r * 1.12), Math.round(9.5 + Math.sin(a) * r * 0.74));
      }
      k.way([[13, 20], [13, 16]], 2, WALK);
      k.put("tree", 3, 6);
      k.put("tree", 22, 5);
      k.gate(13, 20, 1);
      k.home("graves", 3, 3, 20, 14);
    },
  },
  whale: {
    size: [28, 18], kind: "bones", road: 2, name: ["The sky whale", "The giant's bones"],
    draw(k) {
      k.patch(14, 10, 12.4, 6.6, GROUND, 0.25);
      for (const x of [4, 11, 18]) k.sight("ribs", x, 8, { dy: k.d.int(-3, 3) });
      k.sight("bigcrystal", 23, 8);
      k.strew(["bush", "flowers", "rock"], 9, [3, 5, 22, 10]);
      k.way([[14, 18], [14, 12]], 2);
      k.gate(14, 18, 1);
      k.ride("ray", 18, 13, 4);
      k.home("float", 3, 9, 22, 7);
    },
  },
};

// ---------------------------------------------------------------- where the ways to the other places begin

export const PASSAGES = {
  // rails: whether the line begins here; otherwise the town's own runs past below the platform
  station: {
    size: [34, 12], road: 3, kind: "station", name: { neon: "Central station", rust: "The station" },
    draw(k, { rails }) {
      k.wild = 0.2;
      k.floor(1, 6, 31, 3, PLAZA);
      if (rails) k.floor(4, 9, 30, 3, RAIL, KEEP);
      k.passage("station", 11, 1);
      k.house(rails ? "shop" : "hall", 21, 5, { foot: true });
      k.house("shop", 4, 5, { foot: true });
      for (const x of [9, 19, 28]) k.put("lamp", x, 6);
      k.put("bench", 23, 7);
      k.put("bench", 6, 7);
      k.put("crates", 27, 7);
      k.put("bin", 20, 7);
      k.gate(0, 7.5, 2);
    },
  },
  spaceport: {
    size: [46, 34], road: 3, kind: "spaceport", name: { neon: "The spaceport" },
    draw(k) {
      k.wild = 0.1;
      k.floor(2, 3, 42, 27, LOT);
      k.patch(17, 18, 11, 8, PLAZA, 0.04);
      k.passage("launch", 13, 7);
      k.fence(2, 3, 42, 27, { gaps: [[21, 29, 4]] });
      k.house("hall", 33, 11, { foot: true });
      k.house("hall", 33, 19, { foot: true });
      k.floor(31, 12, 11, 2, ALLEY);
      for (const [x, y] of [[4, 7], [4, 10], [5, 13]]) k.put("crates", x, y);
      for (const [x, y] of [[7, 7], [8, 7], [7, 9], [8, 9]]) k.put("barrel", x, y);
      for (const [x, y] of [[8, 15], [26, 15], [10, 25], [25, 25], [30, 20], [41, 21]]) k.put("lamp", x, y);
      for (const x of [31, 36]) k.put("parked", x, 24);
      k.put("billboard", 6, 27);
      k.way([[23, 34], [23, 27]], 4, ROAD);
      k.gate(23, 34, 1);
      k.ride("hovercar", 29, 27, 0);
      k.home("square", 26, 21, 16, 7);
    },
  },
  landingfield: {
    size: [42, 32], road: 3, kind: "spaceport", name: { orbit: "The landing field" },
    draw(k) {
      k.wild = 0.1;
      k.patch(14, 19, 11.4, 8, PLAZA, 0.04);
      k.patch(33, 7.5, 6, 4, PLAZA, 0.04);
      k.passage("launch", 10, 8);
      k.house("hall", 28, 17, { foot: true });
      k.put("crates", 36, 16);
      k.put("barrel", 38, 16);
      k.put("barrel", 38, 18);
      k.sight("oldrover", 32, 7);
      for (const [x, y] of [[4, 14], [24, 14], [5, 25], [23, 25]]) k.put("lamp", x, y);
      k.floor(27, 19, 13, 6, WALK);
      k.way([[42, 22], [21, 22]], 4, ROAD);
      k.strew(["rock"], 6, [1, 1, 24, 8]);
      k.gate(42, 22, 0);
      k.ride("rover", 30, 24.5, 0);
      k.home("rocks", 1, 1, 26, 8);
    },
  },
  pithead: {
    size: [42, 30], road: 3, kind: "mine", name: { rust: "The old pit" },
    draw(k) {
      k.wild = 0.3;
      k.patch(21, 16, 19, 12.4, LOT, 0.2);
      k.passage("minelift", 18, 7);
      k.sight("pitwheel", 27, 11);
      k.sight("slagheap", 4, 7);
      k.sight("slagheap", 34, 6);
      k.sight("slagheap", 3, 17);
      k.floor(8, 14, 9, 2, RAIL, KEEP);
      for (const x of [9, 13]) k.sight("orecart", x, 14);
      k.house("hall", 29, 22, { foot: true });
      for (const [x, y] of [[16, 19], [26, 19]]) k.put("lamp", x, y);
      k.put("crates", 25, 22);
      k.strew(["rock", "barrel", "pile", "rock"], 9, [6, 18, 30, 8]);
      k.way([[21, 30], [21, 18]], 3, ROAD);
      k.gate(21, 30, 1);
      k.home("scrap", 3, 14, 14, 11);
    },
  },
  minehall: {
    size: [34, 22], road: 3, kind: "mine", name: { cave: "The lift hall" },
    draw(k) {
      k.wild = 0.3;
      k.floor(3, 6, 28, 13, LOT);
      k.passage("minelift", 18, 3);
      k.floor(3, 12, 13, 2, RAIL, KEEP);
      for (const x of [5, 9]) k.sight("orecart", x, 12);
      k.house("hut", 26, 9, { foot: true });
      for (const [x, y] of [[16, 8], [24, 8], [10, 17]]) k.put("lamp", x, y);
      k.put("crates", 27, 12);
      k.strew(["rock", "crate", "stalagmite", "rock"], 9, [4, 7, 26, 11]);
      k.way([[0, 16], [20, 16]], 3, ROAD);
      k.gate(0, 16, 2);
      k.ride("crawler", 25, 16, 4);
      k.home("cavern", 3, 14, 26, 5);
    },
  },
  // in the caves: the light at the end, and the ice that came in with it
  icehall: {
    size: [30, 20], road: 3, kind: "cave", name: { cave: "The ice gate" },
    draw(k) {
      k.wild = 0.4;
      k.floor(4, 6, 20, 11, GROUND);
      k.patch(13, 12, 10.5, 6, GROUND, 0.3);
      k.passage("cavemouth", 9, 2);
      k.patch(6, 14, 3, 1.7, WATER, 0.3, WET);
      k.put("lamp", 7, 8);
      k.put("lamp", 17, 8);
      k.put("crates", 19, 9);
      k.strew(["rock", "stalagmite", "rock"], 8, [4, 8, 20, 9]);
      k.way([[30, 12], [13, 12]], 3, ROAD);
      k.gate(30, 12, 0);
      k.home("cavern", 5, 8, 18, 9);
    },
  },
  // in the mountains: before the mouth; the cliff it opens in is land-plan's
  icemouth: {
    size: [26, 13], road: 2, kind: "cave", name: { snow: "The ice cave" },
    draw(k) {
      k.wild = 0.5;
      k.turned = false;
      k.patch(13, 6, 9, 4.4, SNOWCAP, 0.35);
      k.passage("cavemouth", 10, 0);
      k.patch(5, 4, 2.6, 1.6, WATER, 0.3, WET);
      k.put("lamp", 8, 6);
      k.put("lamp", 17, 6);
      k.put("crates", 19, 5);
      k.put("bench", 6, 8);
      k.strew(["rock", "rock"], 5, [2, 6, 22, 5]);
      k.way([[13, 13], [13, 7]], 2);
      k.gate(13, 13, 1);
      k.home("rocks", 3, 5, 20, 7);
    },
  },
  // nobody speaks of these: no name, no sign
  hiddendoor: {
    size: [16, 12], road: 1, kind: null,
    draw(k) {
      k.wild = 3;
      k.patch(8, 8, 5, 3.4, SNOWCAP, 0.3);
      k.passage("portal", 5, 1);
      k.put("rock", 3, 7);
      k.put("rock", 12, 8);
      k.gate(8, 12, 1);
    },
  },
  blackstone: {
    size: [20, 14], road: 1, kind: null,
    draw(k) {
      k.wild = 0.2;
      k.patch(10, 9, 8, 4, LOT, 0.1);
      k.passage("portal", 8, 1);
      k.sight("monolith", 4, 7);
      k.sight("monolith", 15, 8);
      k.strew(["rock"], 6, [2, 4, 16, 9]);
      k.gate(10, 14, 1);
    },
  },
  voiddoor: {
    size: [24, 16], road: 2, kind: null,
    draw(k) {
      k.patch(12, 9.5, 10, 6, PLAZA, 0.15);
      k.passage("portal", 9, 2);
      for (const [x, y] of [[4, 8], [18, 7]]) k.sight("door", x, y);
      k.put("lamp", 7, 11);
      k.put("lamp", 16, 11);
      k.strew(["flowers", "bush", "rock"], 5, [3, 8, 18, 6]);
      k.way([[24, 11], [12, 11]], 2, WALK);
      k.gate(24, 11, 0);
    },
  },
  fardoor: {
    size: [24, 16], road: 1, kind: null,
    draw(k) {
      k.patch(12, 9.5, 8, 5, GROUND, 0.4);
      k.passage("portal", 9, 2);
      for (const [x, y] of [[5, 9], [18, 9]]) k.sight("monolith", x, y); // the same stones as on the moon
      k.put("lamp", 7, 11);
      k.put("lamp", 16, 11);
      k.strew(["flowers", "bush", "rock"], 5, [3, 8, 18, 6]);
      k.gate(12, 16, 1);
    },
  },
};

// ---------------------------------------------------------------- small finds, for whoever leaves the road

// No names, no way to them: a few things together that tell something. [w, h, draw, only down in the plain]
const lone = (tree) => [8, 6, (k) => {
  k.put(tree, 3, 3);
  k.put("bench", 5, 4);
  k.strew(["flowers", "flowers", "rock"], 4, [1, 2, 6, 4], 0);
}];
const camp = [9, 7, (k) => {
  k.patch(4.5, 3.8, 3, 2, ALLEY, 0.4);
  k.put("pile", 2, 2);
  k.put("table", 4, 3);
  k.put("crate", 7, 4);
  k.put("barrel", 1, 4);
}];
const wayside = [7, 6, (k) => {
  k.put("grave", 3, 3);
  k.put("flowers", 2, 4);
  k.put("flowers", 4, 4);
  k.put("bigtree", 4, 2);
  k.put("bench", 1, 3);
}];
const stack = (...kinds) => [9, 6, (k) => {
  k.patch(4.5, 3.2, 3.8, 2, LOT, 0.4);
  kinds.forEach((kind, n) => k.put(kind, 1 + (n % 3) * 2 + k.d.int(0, 1), 2 + Math.floor(n / 3) * 2));
}];
const pool = (...around) => [13, 9, (k) => {
  k.patch(6.5, 4.5, 5.6, 3.6, PARK, 0.3);
  k.patch(6.5, 4.4, 3.6, 2, WATER, 0.4, WET);
  k.strew(around, 8, [1, 1, 11, 7], 0);
  k.home("pond", 1, 1, 11, 7);
}, true];
const single = (kind, w, h, ...around) => [w, h, (k) => {
  const foot = footOf(kind);
  k.sight(kind, (w - foot.w) >> 1, h - foot.h - 1);
  k.strew(around, 4, [0, 1, w, h - 1], 0);
}];
const plot = (w, h, look = "fence") => [w, h, (k) => {
  k.floor(1, 1, w - 2, h - 2, FIELD);
  k.fence(0, 0, w, h, { kind: look, gaps: [[3, h - 1, 2]], whole: 0.85 });
  k.home("field", 1, 1, w - 2, h - 2);
}, true];

export const FINDS = {
  meadow: [lone("bigtree"), camp, wayside, pool("bush", "flowers", "tree", "rock"), plot(13, 9), plot(11, 8, "hedge"), stack("haystack", "haystack", "haystack"), single("menhir", 6, 5, "flowers", "rock"), pool("tree", "bush", "bench", "flowers"), plot(15, 8), single("scarecrow", 7, 6, "flowers"), stack("hive", "hive", "hive", "hive")],
  snow: [camp, wayside, single("igloo", 8, 6, "rock", "snowman"), stack("pile", "pile", "pile", "crate"), lone("bigtree"), pool("rock", "tree", "bush"), stack("snowman", "snowman", "snowman"), single("oldhouse", 9, 8, "rock", "fence")],
  sand: [camp, single("obelisk", 6, 8, "rock"), single("tent", 8, 7, "crate", "pot"), pool("tree", "bush", "tree", "rock"), single("smallpyramid", 10, 8, "rock"), stack("pot", "crate", "pot", "crates"), single("ribs", 9, 7, "rock"), wayside, single("columns", 11, 8, "rock", "rock"), single("statue", 6, 6, "rock")],
  neon: [stack("parked", "crates", "barrel"), single("billboard", 8, 7, "bin", "crate"), [13, 9, (k) => {
    k.floor(0, 1, 13, 8, ALLEY);
    for (const y of [2, 5]) for (const x of [1, 5, 9]) if (k.d.chance(0.7)) k.put("parked", x, y);
    k.put("lamp", 0, 4);
    k.put("lamp", 12, 4);
  }], [11, 8, (k) => {
    k.floor(1, 1, 9, 6, PARK);
    k.put("tree", 2, 3);
    k.put("tree", 7, 3);
    k.put("bench", 4, 4);
    k.put("lamp", 5, 2);
    k.put("bin", 8, 5);
  }], single("shrine", 8, 7, "flowers", "lamp"), stack("vending", "vending", "bin", "bench"), stack("crates", "crates", "crate", "barrel"), single("scrapheap", 8, 6, "bin", "crate")],
  rust: [stack("barrel", "barrel", "crates", "barrel"), single("slagheap", 10, 7, "rock"), single("oldtrain", 11, 6, "bush", "barrel"), single("tanks", 8, 6, "barrel"), pool("barrel", "rock", "bush", "rock"), stack("pile", "orecart", "pile"), single("scrapheap", 8, 6, "crate", "barrel"), plot(11, 8), camp],
  harbor: [stack("crates", "barrel", "crate", "bollard"), camp, pool("bush", "rock", "tree", "bush"), plot(12, 8), stack("fishracks", "fishracks", "barrel"), lone("bigtree"), wayside, [14, 10, (k) => {
    // salt pans: shallow pools in rows
    for (const x of [1, 6, 10]) for (const y of [1, 5]) k.floor(x, y, 3, 3, WATER, WET);
    k.put("pile", 4, 9);
    k.put("shed", 11, 9);
    k.home("pond", 0, 0, 14, 10);
  }], plot(10, 9, "hedge")],
  orbit: [single("oldrover", 7, 6, "rock", "crate"), stack("crates", "crate", "barrel"), single("moonflag", 5, 5, "rock"), single("solar", 8, 5, "rock"), stack("solar", "solar", "crate"), single("drill", 7, 8, "rock", "crate"), single("landmark", 8, 9, "rock"), stack("grave", "rock", "rock")],
  cave: [stack("orecart", "pile", "crate"), pool("glowshroom", "rock", "flowers"), single("bigcrystal", 7, 6, "stalagmite", "rock"), single("giantshroom", 8, 7, "glowshroom", "flowers"), camp, stack("pot", "pot", "barrel", "pot")],
  rift: [single("door", 6, 6, "flowers"), single("floater", 8, 7, "rock"), single("mirror", 6, 6, "flowers"), pool("flowers", "glowshroom", "bush"), stack("lamp", "bench", "pot"), single("clockface", 8, 7, "flowers"), single("tendril", 7, 7, "bush", "tendril")],
};
