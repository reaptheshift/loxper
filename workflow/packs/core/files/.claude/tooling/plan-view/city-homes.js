// Loxper city: where people live. Houses along the streets, each on a plot of its own with a yard: a way from the street
// to the door, a hedge or a fence around, behind the house a shed, a bed of vegetables, the washing. Pure and
// deterministic; works on any board of city-board.js.
//
//   layHomes(board, style, seed, { within, centre })          plots along all streets that are there
//   homesPiece(seed, key, style, { houses, shape })           a few houses along small streets of their own, as a piece
//
// In this view every front faces south. So there are three kinds of plot: north of a street (the front to the street, the
// yard behind), beside a street that runs up and down (the house at the back, the yard before it), and south of a street
// (its back to the street, the yard before it). A street's plots end where the next street's begin.

import { TILE, SURFACE, PROPS } from "./city-kit.js";
import { doorOf, houseFoot } from "./city-houses.js";
import { hashString } from "./world-art.js";
import { BUILT, Board, DRESS, FLOOR, FREE, KEEP, SIZES, WAY, WET, YARD, blob, building, covers, dice, footOf, pave, piece, prop, putProp, smooth } from "./city-board.js";

const { ROAD, WALK, PLAZA, PARK, ALLEY, BRIDGE, CLIFF, RAIL, GARDEN, PATH, FIELD, LOT } = SURFACE;

// ---------------------------------------------------------------- how people live in each place

// kinds: what stands outside the centre · row: how often houses stand wall to wall, and how many · front, back, side:
// tiles before, behind and beside the house · border: what closes a yard · ground: what a yard is · things: what's in it,
// `many` of them for every ten open tiles · gap: how often a plot is left out, and what's there instead · cliff: rows of
// rock behind the house (cut into the mountain) · deep: how far from its street a plot goes at most · fill: houses as high
// as their plot is deep, wall to wall · court: what lies behind them is a paved yard, not a garden.
export const HOMES = {
  meadow: {
    kinds: { house: 9, hut: 0.7, shop: 0.4, hall: 0.2, farm: 0.9 }, row: [0.06, 2, 2], front: [1, 2, 2], back: [3, 5], side: [1, 3], deep: 11,
    border: { hedge: 5, fence: 5, none: 0.6 }, ground: GARDEN, way: PATH, many: 2.4,
    things: { bed: 5, shed: 3, line: 2.4, kennel: 1.2, tree: 4, table: 1.4, play: 1, well: 0.5, pile: 1, flowers: 4, bush: 1 }, once: ["shed", "kennel", "well", "play", "table", "line"],
    before: { flowers: 5, bush: 2, pot: 2 }, gap: 0.07, green: { tree: 5, bigtree: 2, flowers: 3, bench: 1, bush: 2 },
  },
  sand: {
    kinds: { house: 8, hut: 2, shop: 0.7, hall: 0.2, farm: 0.7, block: 0.3 }, row: [0.5, 2, 4], front: [0, 0, 0, 1], back: [3, 4], side: [1, 2], deep: 9,
    border: { hedge: 1 }, ground: GARDEN, way: PATH, many: 2,
    things: { pot: 6, tree: 3, bed: 1.4, table: 2.4, line: 3, pile: 1, shed: 0.8, well: 0.8, kennel: 0.2, barrel: 1.4 }, once: ["shed", "kennel", "well", "table"],
    before: { pot: 4, bush: 1 }, gap: 0.05, green: { tree: 4, rock: 1, pot: 2, bush: 2 },
  },
  snow: {
    kinds: { house: 8, hut: 2, hall: 0.25, shop: 0.2, farm: 1.4, block: 0.2 }, row: [0, 1, 1], front: [1, 2, 2, 3], back: [3, 6], side: [2, 4], deep: 12,
    border: { fence: 4, none: 5, hedge: 0.6 }, ground: GARDEN, way: PATH, many: 2,
    things: { pile: 6, shed: 4, tree: 5, bigtree: 1.4, kennel: 2, table: 0.6, line: 0.8, snowman: 1, bush: 1, barrel: 1 }, once: ["shed", "kennel", "table", "line", "snowman"],
    before: { bush: 3, pile: 1.4, snowman: 0.6 }, gap: 0.2, green: { tree: 6, bigtree: 4, rock: 1 },
  },
  neon: {
    kinds: { shop: 2.4, tower: 4, block: 6, house: 1.4, hall: 0.8, mega: 0.8 }, row: [0.92, 2, 5], front: [0], back: [0, 3], side: [1, 2], deep: 15, fill: true,
    border: { none: 1 }, ground: ALLEY, way: ALLEY, many: 1.9,
    things: { vending: 3, bin: 4, crates: 2.4, crate: 2, barrel: 2, planter: 1.6, bench: 1, lamp: 1 }, once: ["bench", "planter", "lamp"],
    before: { bin: 2, planter: 1 }, gap: 0.03, green: { vending: 2, planter: 3, bench: 2, tree: 3, lamp: 1, bin: 1 }, court: true,
  },
  rust: {
    kinds: { house: 9, hut: 0.8, shop: 0.8, hall: 0.6, block: 0.9, farm: 0.3 }, row: [0.86, 3, 6], front: [0, 0, 1], back: [3, 4], side: [1, 2], deep: 9,
    border: { fence: 1 }, ground: GARDEN, way: PATH, many: 2.6,
    things: { shed: 5, pile: 4, line: 4, barrel: 3, crate: 2, kennel: 1, bed: 2, tree: 0.6, crates: 1 }, once: ["shed", "kennel", "line"],
    before: { barrel: 1, pot: 2, bin: 2 }, gap: 0.05, green: { pile: 2, barrel: 3, tree: 2, rock: 2, crates: 2 },
  },
  harbor: {
    kinds: { house: 8, shop: 1, hut: 1.2, hall: 0.5, block: 0.5, farm: 0.7 }, row: [0.5, 2, 4], front: [0, 1, 1], back: [3, 4], side: [1, 2], deep: 10,
    border: { fence: 5, hedge: 1.4 }, ground: GARDEN, way: PATH, many: 2.2,
    things: { line: 3, crates: 2, barrel: 3, pot: 2, shed: 2.4, bed: 1.6, pile: 1, table: 2, tree: 1.4, kennel: 0.8, crate: 2 }, once: ["shed", "kennel", "table", "line"],
    before: { pot: 3, flowers: 2, barrel: 1 }, gap: 0.05, green: { tree: 3, bench: 2, crates: 1, flowers: 2, bollard: 1 },
  },
  orbit: {
    kinds: { house: 7, hut: 3, hall: 0.8, shop: 0.3, farm: 1.3, block: 0.4, tower: 0.2 }, row: [0.2, 2, 3], front: [1, 1, 2], back: [2, 4], side: [1, 2], deep: 9,
    border: { hedge: 2, none: 3 }, ground: GARDEN, way: WALK, many: 2.2,
    things: { bed: 6, pot: 3, shed: 2.4, tree: 2, table: 1, barrel: 2, crate: 2, solar: 0.5 }, once: ["shed", "table", "solar"],
    before: { pot: 2, crate: 1 }, gap: 0.12, green: { rock: 4, crates: 1, crate: 1, solar: 1 },
  },
  cave: {
    kinds: { house: 6, hut: 5, hall: 0.2, shop: 0.3, farm: 0.8, block: 0.5 }, row: [0.4, 2, 3], front: [1, 1, 2], back: [0, 0], side: [1, 2], deep: 8, cliff: 2,
    border: { fence: 2, none: 3 }, ground: GARDEN, way: PATH, many: 3,
    things: { pot: 4, bed: 5, pile: 3, barrel: 2, table: 1.6, line: 2, glowshroom: 1.4, kennel: 0.4 }, once: ["table", "line", "kennel", "glowshroom"],
    before: { pot: 5, barrel: 1, pile: 1, bed: 1 }, gap: 0.1, green: { glowshroom: 4, rock: 2, stalagmite: 2 },
  },
  rift: {
    kinds: { house: 7, hut: 3, shop: 0.3, tower: 0.5, farm: 0.9, hall: 0.3 }, row: [0.08, 2, 2], front: [1, 2, 3], back: [2, 5], side: [1, 4], deep: 10,
    border: { hedge: 3, none: 2 }, ground: GARDEN, way: PATH, many: 2.2,
    things: { pot: 3, bed: 3, tree: 3, table: 2, flowers: 4, kennel: 0.8, line: 1, glowshroom: 1.6, mirror: 0.4, bush: 2 }, once: ["table", "line", "kennel", "mirror"],
    before: { flowers: 4, pot: 2 }, gap: 0.22, green: { tree: 3, glowshroom: 2, floater: 1, rock: 2, flowers: 2 },
  },
};
export const homeOf = (style) => HOMES[style.name] ?? HOMES.meadow;

// ---------------------------------------------------------------- plots

const MOST_TILES = { shed: "corner", tree: "corner", bigtree: "corner", pile: "wall", bed: "back", kennel: "wall", table: "wall", pot: "wall", barrel: "wall", crate: "corner", crates: "corner", vending: "wall", bin: "wall" };

const doorAt = (house, style) => Math.floor((house.x + doorOf(house, style.name).x) / TILE);
// How high a house of each kind gets where the ground is dear.
const MOST = { house: 80, shop: 84, hall: 112, tower: 176, block: 160, mega: 240 };

class Plots {
  constructor(board, style, seed, { within = null, centre = () => false } = {}) {
    const all = { x: board.x0 + 1, y: board.y0 + 1, w: board.w - 2, h: board.h - 2 };
    const box = within ? board.clip(within) : all;
    Object.assign(this, { board, style, home: homeOf(style), salt: hashString(`${seed}|homes`) & 0xffff, centre });
    this.x0 = Math.max(box.x, all.x);
    this.y0 = Math.max(box.y, all.y);
    this.x1 = Math.min(box.x + box.w, all.x + all.w) - 1;
    this.y1 = Math.min(box.y + box.h, all.y + all.h) - 1;
    this.fence = new Uint8Array(board.occ.length);
    this.clear = new Uint8Array(board.occ.length); // ways through a yard: nothing is put there
    this.count = 0;
  }

  inside(x, y) {
    return x >= this.x0 && y >= this.y0 && x <= this.x1 && y <= this.y1;
  }

  free(x, y) {
    return this.inside(x, y) && this.board.occ[this.board.at(x, y)] === FREE;
  }

  allFree(x, y, w, h) {
    if (!this.inside(x, y) || !this.inside(x + w - 1, y + h - 1)) return false;
    const { occ } = this.board;
    for (let yy = y; yy < y + h; yy += 1) for (let i = this.board.at(x, yy), k = 0; k < w; k += 1) if (occ[i + k] !== FREE) return false;
    return true;
  }

  street(x, y) {
    const { board } = this;
    if (!board.has(x, y)) return false;
    const i = board.at(x, y);
    const surf = board.surf[i];
    return (board.occ[i] === WAY && surf !== BRIDGE && surf !== RAIL && !board.through[i]) || (board.occ[i] === FLOOR && surf !== PARK);
  }

  // Whether something that isn't a house stands right beside these rows.
  crowded(x, y, h) {
    const { board } = this;
    for (let yy = y; yy < y + h; yy += 1) if (board.occAt(x, yy) === BUILT && !board.home[board.at(x, yy)]) return true;
    return false;
  }

  // A house that fits into so many rows and columns, or null.
  pick(d, kinds, cols, rows) {
    for (const kind of [d.weighted(kinds), "house", "hut"]) {
      let [w, h] = SIZES[kind](d);
      if (this.home.fill && MOST[kind] > h && d.chance(0.86)) h = Math.min(MOST[kind], Math.max(h, rows * TILE - d.int(0, 7) * 2));
      const low = { house: 48, shop: 48, hut: 36, farm: 56, hall: 64, tower: 96, block: 96, mega: 176 }[kind];
      const lean = { house: 32, shop: 48, hut: 28, farm: 64, hall: 80, tower: 48, block: 64, mega: 96 }[kind];
      if (h > rows * TILE) h = rows * TILE;
      if (w > cols * TILE) w = cols * TILE;
      if (h >= low && w >= lean) return { kind, w: w & ~1, h: h & ~1, tw: Math.ceil(w / TILE), th: Math.ceil(h / TILE) };
    }
    return null;
  }

  // Stands a house with its left side at px and its feet on the bottom of row `foot`. → the column its door is in
  build(house, px, foot, d) {
    const { board } = this;
    const { kind, w, h, th } = house;
    const x = Math.floor(px / TILE);
    const tiles = Math.floor((px + w - 1) / TILE) - x + 1;
    board.each(x, foot - th + 1, tiles, th, (i) => {
      board.occ[i] = BUILT;
      board.home[i] = 1;
    });
    const done = building(kind, px, (foot + 1) * TILE - h - Math.min(th * TILE - h, d.int(0, 3)), w, h, d);
    board.buildings.push(done);
    this.count += 1;
    return doorAt(done, this.style);
  }

  // Makes the ground of a box a yard (what isn't built on already).
  ground(x, y, w, h, surf) {
    const { board } = this;
    board.each(x, y, w, h, (i) => {
      if (board.occ[i] !== FREE) return;
      board.occ[i] = YARD;
      board.surf[i] = surf;
    });
  }

  // The open ground that belongs to a house (tiles), for whoever is out in it: what's inside the fence.
  own(house, { x, y, w, h }, fenced = false, sides = "nesw") {
    const [n, e, s, west] = ["n", "e", "s", "w"].map((side) => (fenced && sides.includes(side) ? 1 : 0));
    const yard = { x: x + west, y: y + n, w: w - west - e, h: h - n - s };
    if (yard.w > 1 && yard.h > 0 && yard.w * yard.h > 3) house.yard = yard;
  }

  // The trodden way: nothing is put on it, no fence crosses it.
  way(cells, surf = this.home.way) {
    const { board } = this;
    for (const [x, y] of cells) {
      if (!board.has(x, y)) continue;
      const i = board.at(x, y);
      if (board.occ[i] !== YARD) continue;
      board.surf[i] = surf;
      this.clear[i] = 1;
    }
  }

  // Keeps cells open without a path to see.
  leave(cells) {
    const { board } = this;
    for (const [x, y] of cells) if (board.has(x, y)) this.clear[board.at(x, y)] = 1;
  }

  // One piece of a hedge or a fence, if this is open ground of a yard and no neighbour's stands right beside it.
  rail(kind, x, y, variant, beside) {
    const { board } = this;
    if (!board.has(x, y)) return;
    const i = board.at(x, y);
    if (board.occ[i] !== YARD || this.clear[i]) return;
    if (beside && this.fence[i + beside]) return;
    board.occ[i] = DRESS;
    this.fence[i] = 1;
    board.props.push({ kind, x: x * TILE, y: y * TILE, w: 16, h: 16, variant, seed: (x * 7919 + y * 104729) & 0xfffff, flip: false });
  }

  // Closes a yard: along its rim, but for the ways in.
  enclose({ x, y, w, h }, look, d, sides = "nesw") {
    if (look === "none") return;
    const { w: W } = this.board;
    const [across, up] = look === "hedge" ? ["hedge", "hedgev"] : ["fence", "fencev"];
    const variant = d.int(0, 3);
    if (sides.includes("n")) for (let xx = x; xx < x + w; xx += 1) this.rail(across, xx, y, variant, -W);
    if (sides.includes("s")) for (let xx = x; xx < x + w; xx += 1) this.rail(across, xx, y + h - 1, variant, W);
    if (sides.includes("w")) for (let yy = y; yy < y + h; yy += 1) this.rail(up, x, yy, variant, -1);
    if (sides.includes("e")) for (let yy = y; yy < y + h; yy += 1) this.rail(up, x + w - 1, yy, variant, 1);
  }

  // The posts at a gate, in place of the last piece of fence on both sides of it.
  gate(x, y, d) {
    const { board } = this;
    for (const xx of [x - 1, x + 1]) {
      if (!board.has(xx, y)) continue;
      const i = board.at(xx, y);
      if (!this.fence[i]) continue;
      const at = board.props.findLastIndex((p) => p.x === xx * TILE && p.y === y * TILE);
      if (at >= 0) board.props[at] = { ...board.props[at], kind: "gatepost", seed: d.int(0, 1e6) };
    }
  }

  // What people have in their yard: each thing where one would put it.
  furnish({ x, y, w, h }, table, count, d) {
    const { board, home } = this;
    const open = (xx, yy) => {
      const i = board.at(xx, yy);
      return board.occ[i] === YARD && !this.clear[i];
    };
    const spots = [];
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (this.inside(xx, yy) && open(xx, yy)) spots.push([xx, yy]);
    if (!spots.length) return;
    const left = { ...table };
    let placed = 0;
    for (let tries = 0; tries < count * 3 && placed < count && Object.keys(left).length; tries += 1) {
      const kind = d.weighted(left);
      const { solid } = PROPS[kind];
      const foot = solid ? footOf(kind) : { w: Math.ceil(PROPS[kind].w / TILE), h: 1 };
      const where = MOST_TILES[kind];
      let best = null;
      for (let k = 0; k < 7; k += 1) {
        const [sx, sy] = d.pick(spots);
        let ok = true;
        for (let yy = sy; yy < sy + foot.h && ok; yy += 1) for (let xx = sx; xx < sx + foot.w && ok; xx += 1) ok = this.inside(xx, yy) && open(xx, yy);
        if (!ok || (solid && !covers(board, kind, sx, sy, (occ) => occ !== BUILT && occ !== WAY && occ !== KEEP && occ !== FLOOR))) continue;
        const side = Math.min(sx - x, x + w - sx - foot.w);
        const back = sy - y;
        const value = (where === "corner" ? side * 2 + back : where === "back" ? back * 2 + side * 0.4 : where === "wall" ? side : 0) + d.next();
        if (!best || value < best.value) best = { value, x: sx, y: sy };
      }
      if (!best) continue;
      if (solid) {
        board.fill(best.x, best.y, foot.w, foot.h, null, DRESS);
        const nudge = PROPS[kind].w > 16 || kind.startsWith("v") ? 0 : 2;
        putProp(board, kind, best.x, best.y, d, { dx: d.int(-nudge, nudge), dy: d.int(-nudge, nudge) });
      } else {
        for (let xx = best.x; xx < best.x + foot.w; xx += 1) this.clear[board.at(xx, best.y)] = 1;
        board.props.push(prop(kind, best.x * TILE, (best.y + 1) * TILE - PROPS[kind].h, d));
      }
      placed += 1;
      if (home.once.includes(kind)) delete left[kind];
    }
  }

  many(tiles, d) {
    return Math.floor((tiles / 10) * this.home.many * (0.7 + d.next() * 0.6) + d.next());
  }

  // Which houses stand here: shops along the main streets and in the centre.
  kindsAt(x, y, main, d) {
    if (this.centre(x, y)) return this.style.centre;
    if (main === 1 && d.chance(0.55)) return this.home.fill ? { shop: 5, house: 2, tower: 5, block: 6, mega: 3 } : { shop: 5, house: 2, hall: 0.4, block: this.style.centre.block * 0.35 };
    return this.home.kinds;
  }

  // ---- north of a street

  // The first free row above the street, column by column, from (x, y) to the east.
  frontLine(x, y, seen) {
    const line = [];
    for (let yy = y, xx = x; ; xx += 1) {
      const next = [0, -1, 1, -2, 2].map((step) => yy + step).find((row) => this.free(xx, row) && this.street(xx, row + 1) && !seen[this.board.at(xx, row)]);
      if (next === undefined) return line;
      yy = next;
      seen[this.board.at(xx, yy)] = 1;
      line.push(yy);
    }
  }

  // How many free rows there are above row y, over these columns.
  roomAbove(x, w, y, most) {
    for (let k = 0; k < most; k += 1) if (!this.allFree(x, y - k, w, 1)) return k;
    return most;
  }

  north() {
    const { board } = this;
    const seen = new Uint8Array(board.occ.length);
    for (let y = this.y1; y > this.y0 + 2; y -= 1) for (let x = this.x0; x <= this.x1; x += 1) {
      const i = board.at(x, y);
      if (seen[i] || board.occ[i] !== FREE || !this.street(x, y + 1)) continue;
      const line = this.frontLine(x, y, seen);
      for (let k = 0; k < line.length - 1; ) k += Math.max(1, this.plotNorth(x + k, line.slice(k), dice(this.salt, x + k, line[k])));
    }
  }

  // One plot, from the west end of a street front on. → the tiles of the street it took
  plotNorth(x, line, d) {
    const { board, home } = this;
    const street = board.at(x, line[0] + 1);
    const main = Math.max(board.main[street], board.main[street + board.w], board.main[street + board.w * 2] ?? 0) & 1;
    const centre = this.centre(x, line[0]);
    if (d.chance(home.gap)) return this.green(x, line, d);
    const shops = centre || (main && home.row[0] > 0);
    let many = d.chance(centre ? 0.7 : home.row[0]) ? d.int(home.row[1], home.row[2]) : 1;
    let side = centre ? d.int(0, 1) : d.int(...home.side);
    if (many > 1) side = Math.min(side, 2);
    const kinds = this.kindsAt(x, line[0], main, d);
    if (this.crowded(x - 1, line[0] - 5, 6)) {
      // room to walk past whatever isn't a house
      if (line.length < 4) return 0;
      this.ground(x, line[0], 1, 1, board.surf[board.at(x, line[0])]);
      return 1;
    }
    for (; many > 0; many -= 1) {
      const room = this.roomAbove(x, Math.min(line.length, 3), line[0], home.deep + 4);
      if (room < 3) return 0;
      const houses = [];
      let wide = 0;
      for (let k = 0; k < many; k += 1) {
        const house = this.pick(d, kinds, 8, Math.min(room, home.deep));
        if (!house || (k && house.w > (home.fill ? 128 : 80))) break;
        houses.push(house);
        wide += house.w;
      }
      if (!houses.length) return 0;
      let w = Math.ceil(wide / TILE) + side;
      if (w > line.length) {
        if (many > 1) continue;
        side = Math.min(side, Math.max(0, line.length - Math.ceil(wide / TILE)));
        w = Math.ceil(wide / TILE) + side;
        if (w > line.length) {
          const slim = this.pick(d, { house: 1 }, line.length, room);
          if (!slim) return 0;
          houses.splice(0, 1, slim);
          wide = slim.w;
          w = Math.min(line.length, slim.tw + (line.length > slim.tw ? 1 : 0));
          side = w - slim.tw;
        }
      }
      // in a dense city nothing is left over: the houses take it
      if (home.fill && line.length - w < 5) {
        let spare = (line.length - w + Math.max(0, side - 1)) * TILE + Math.ceil(wide / TILE) * TILE - wide;
        if (side > 1) side = 1;
        w = line.length;
        for (const house of houses) {
          const more = Math.min(spare, 32) & ~1;
          house.w += more;
          house.tw = Math.ceil(house.w / TILE);
          wide += more;
          spare -= more;
        }
        side = w - Math.ceil(wide / TILE);
      }
      // a rest that's too narrow for a house belongs to this plot
      if (line.length - w < 4 && many === 1 && !shops) {
        side += line.length - w;
        w = line.length;
      }
      const front = Math.min(...line.slice(0, w));
      const th = Math.max(...houses.map((house) => house.th));
      const deep = this.roomAbove(x, w, front, home.deep + 3);
      if (deep < th) continue;
      if (this.crowded(x + w, front - th - 2, th + 3)) {
        if (side < 1) continue;
      }
      let before = centre || shops ? 0 : d.pick(home.front);
      if (th + before > deep) before = Math.max(0, deep - th);
      const cliff = home.cliff && deep >= th + before + home.cliff ? home.cliff : 0;
      let behind = Math.min(deep - th - before, d.int(...home.back));
      if (deep - th - before - behind <= 3) behind = deep - th - before; // up to the next street
      if (!cliff && behind > 0 && behind < 3 && !centre && before < 3 && !shops && behind + before <= 3) {
        before += behind;
        behind = 0;
      }
      this.settleNorth({ x, w, front, low: line.slice(0, w), houses, th, before, behind, side, cliff, centre: shops }, d);
      return w;
    }
    return 0;
  }

  settleNorth({ x, w, front, low, houses, th, before, behind, side, cliff, centre }, d) {
    const { board, home } = this;
    const foot = front - before;
    const top = foot - th + 1 - behind;
    const wide = houses.reduce((sum, house) => sum + house.w, 0);
    const left = side > 0 && d.chance(0.5) ? side : 0; // the way to the yard is on the west side
    if (!side) houses.at(-1).w += w * TILE - wide; // wall to wall with whatever comes next
    let px = (x + left) * TILE;
    if (left) px = (x + w) * TILE - wide; // its east wall closes the plot
    const first = px;
    const doors = [];
    for (const house of houses) {
      const own = { ...house, th: Math.ceil(house.h / TILE) };
      doors.push(this.build(own, px, foot, d));
      px += house.w;
    }
    const surf = home.ground;
    if (cliff) {
      board.each(x, foot - th + 1 - behind, w, behind, (i, xx, yy) => {
        if (board.occ[i] !== FREE) return;
        if (yy > foot - th - cliff) {
          board.surf[i] = CLIFF;
          board.occ[i] = BUILT;
        }
      });
    }
    this.ground(x, top, w, front - top + 1, surf);
    for (let k = 0; k < w; k += 1) if (low[k] > front) this.ground(x + k, front + 1, 1, low[k] - front, surf);
    const doorways = doors.flatMap((door) => Array.from({ length: before + 2 }, (_, k) => [door, foot + 1 + k]));
    this.way(doorways);
    // beside the house to the yard behind it
    const passage = side > 0 ? (left ? [x, x + side - 1] : [x + w - side, x + w - 1]) : null;
    if (passage) {
      // it opens into the garden before the house, or straight onto the street
      const back = Math.min(2, behind);
      this.leave(Array.from({ length: back + th + (before > 1 ? before - 1 : before) }, (_, k) => [left ? passage[1] : passage[0], foot - th + 1 - back + k]));
    }
    const look = d.weighted(home.border);
    // a yard without a way past the house has a back gate to the next street
    if (behind >= 3 && look !== "none") {
      if (!passage) for (const door of doors) if (this.street(door, top - 1)) this.leave([[door, top]]);
      if (houses.length > 1) {
        // each house its own piece
        let at = first;
        for (const house of houses.slice(0, -1)) {
          at += house.w;
          const xx = Math.floor(at / TILE);
          const gate = d.int(top + 1, top + behind - 1);
          if (!passage && !this.street(xx, top - 1)) this.leave([[xx, gate]]);
          for (let yy = top; yy < top + behind; yy += 1) if (yy !== gate || this.street(xx, top - 1)) this.rail(look === "hedge" ? "hedgev" : "fencev", xx, yy, 0, 0);
          if (this.street(xx + 1, top - 1)) this.leave([[xx + 1, top]]);
        }
      }
      this.enclose({ x, y: top, w, h: behind }, look, d, "new");
    }
    // behind the house, each its own piece; or else the garden before it
    let from = x;
    board.buildings.slice(-houses.length).forEach((house, k) => {
      const to = k === houses.length - 1 ? x + w : Math.floor((house.x + house.w) / TILE) + 1;
      if (behind > 1 && !cliff) this.own(house, { x: from, y: top, w: to - from, h: behind }, look !== "none" && behind >= 3, "new");
      else if (before > 1) this.own(house, { x: from, y: foot + 1, w: to - from, h: before }, look !== "none", "s");
      else if (passage && side > 1 && k === (left ? 0 : houses.length - 1)) this.own(house, { x: passage[0], y: foot - th + 1, w: side, h: th });
      from = to;
    });
    if (look !== "none" && before >= 1) {
      this.enclose({ x, y: foot + 1, w, h: before }, look, d, "esw");
      if (passage && passage[1] > passage[0]) for (let yy = foot - th + 1; yy <= foot; yy += 1) this.rail(look === "hedge" ? "hedgev" : "fencev", left ? passage[0] : passage[1], yy, 0, left ? -1 : 1);
      for (const door of doors) this.gate(door, front, d);
    } else if (look !== "none" && passage && passage[1] > passage[0]) {
      // the gate beside a house that stands at the street
      for (let xx = passage[0]; xx <= passage[1]; xx += 1) this.rail(look, xx, foot, 0, 0);
      for (let yy = foot - th + 1; yy < foot; yy += 1) this.rail(look === "hedge" ? "hedgev" : "fencev", left ? passage[0] : passage[1], yy, 0, left ? -1 : 1);
    }
    // behind a shop its goods lie about as well
    if (behind) this.furnish({ x, y: top, w, h: behind }, centre ? { ...home.things, crates: 2.4, crate: 2, barrel: 1.6 } : home.things, Math.max(1, this.many(behind * w, d)), d);
    if (passage && side > 1) this.furnish({ x: passage[0], y: foot - th + 1, w: side, h: th }, home.things, d.int(0, 1), d);
    if (before) {
      if (before > 1) this.letterBox(doors[0], front - 1, d);
      this.furnish({ x, y: foot + 1, w, h: before }, home.before, Math.max(home.cliff ? 1 : 0, this.many(before * w, d)), d);
    }
  }

  letterBox(door, y, d) {
    const { board } = this;
    for (const x of d.shuffle([door - 1, door + 1])) {
      if (!board.has(x, y) || board.occ[board.at(x, y)] !== YARD || this.clear[board.at(x, y)]) continue;
      board.fill(x, y, 1, 1, null, DRESS);
      putProp(board, "post", x, y, d);
      return;
    }
  }

  // A plot nobody has built on: a tree or two, a bench.
  green(x, line, d) {
    const { board, home } = this;
    const w = Math.min(line.length, d.int(4, 7));
    const front = Math.min(...line.slice(0, w));
    const h = Math.min(this.roomAbove(x, w, front, home.deep), d.int(5, 9));
    if (w < 3 || h < 3) return 0;
    this.ground(x, front - h + 1, w, h, home.court ? ALLEY : home.cliff ? home.ground : PARK);
    for (let k = 0; k < w; k += 1) if (line[k] > front) this.ground(x + k, front + 1, 1, line[k] - front, PARK);
    this.leave(Array.from({ length: w }, (_, k) => [x + k, front]));
    this.furnish({ x, y: front - h + 1, w, h }, home.green, Math.round((w * h) / 7), d);
    return w;
  }

  // ---- south of a street: its back to the street, the yard before it

  south() {
    const { board } = this;
    const { home } = this;
    for (let y = this.y0 + 1; y <= this.y1 - 4; y += 1) for (let x = this.x0; x <= this.x1; x += 1) {
      const i = board.at(x, y);
      if (board.occ[i] !== FREE || !this.street(x, y - 1)) continue;
      const d = dice(this.salt, "south", x, y);
      let run = 0;
      while (run < 16 && this.free(x + run, y) && this.street(x + run, y - 1)) run += 1;
      if (run < 4) {
        x += Math.max(0, run - 1);
        continue;
      }
      if (d.chance(home.gap * 1.6)) {
        x += d.int(1, 3);
        continue;
      }
      const main = (board.main[i - board.w] | board.main[i - board.w * 2]) & 1;
      const kinds = this.kindsAt(x, y, main, d);
      const house = this.pick(d, kinds, Math.min(7, run - 1), 9);
      if (!house) continue;
      const side = Math.min(run - house.tw, Math.max(1, d.int(...home.side)));
      const w = house.tw + side;
      let yard = Math.max(2, Math.min(5, d.int(...home.back)));
      const gap = home.court || this.centre(x, y) ? 0 : d.pick([0, 0, 1]);
      while (yard >= 1 && !this.allFree(x, y, w, gap + house.th + yard)) yard -= 1;
      if (yard < 1 || this.crowded(x - 1, y, gap + house.th + 1) || this.crowded(x + w, y, gap + house.th + 1)) continue;
      // no narrow rest before the next street
      for (let k = 0; k < 2 && this.allFree(x, y + gap + house.th + yard, w, 1); k += 1) yard += 1;
      const left = d.chance(0.5) ? side : 0;
      const foot = y + gap + house.th - 1;
      const door = this.build(house, left ? (x + w) * TILE - house.w : x * TILE, foot, d);
      this.ground(x, y, w, gap + house.th + yard, home.ground);
      const lane = left ? x + side - 1 : x + house.tw;
      this.way(Array.from({ length: gap + house.th + 1 }, (_, k) => [lane, y + k]));
      this.way(Array.from({ length: Math.abs(door - lane) + 1 }, (_, k) => [Math.min(door, lane) + k, foot + 1]));
      const look = d.weighted(home.border);
      if (look !== "none") {
        if (yard >= 3) this.enclose({ x, y: foot + 1, w, h: yard }, look, d, "esw");
        if (side > 1) for (let yy = y; yy <= foot; yy += 1) this.rail(look === "hedge" ? "hedgev" : "fencev", left ? x : x + w - 1, yy, 0, left ? -1 : 1);
        if (gap) this.enclose({ x, y, w, h: 1 }, look, d, "n");
      }
      this.own(board.buildings.at(-1), { x, y: foot + 1, w, h: yard }, look !== "none" && yard >= 3, "esw");
      if (yard > 1) this.furnish({ x, y: foot + 2, w, h: yard - 1 }, home.things, Math.max(1, this.many((yard - 1) * w, d)), d);
      x += w - 1;
    }
  }

  // ---- beside a street that runs up and down: one house behind the other, each with its yard before it

  beside(only = false) {
    const { board, home } = this;
    for (const hand of [-1, 1]) for (let x = this.x0; x <= this.x1; x += 1) for (let y = this.y0 + 1; y <= this.y1 - 4; y += 1) {
      const i = board.at(x, y);
      if (board.occ[i] !== FREE || !this.street(x - hand, y)) continue; // hand 1: the street is in the west
      if (only && board.main[i - hand] !== 2) continue;
      const d = dice(this.salt, "beside", hand, x, y);
      let run = 0;
      while (run < 14 && this.free(x, y + run) && this.street(x - hand, y + run)) run += 1;
      if (run < 5) {
        y += Math.max(0, run - 1);
        continue;
      }
      if (d.chance(home.gap * 1.3)) {
        y += d.int(2, 4);
        continue;
      }
      const kinds = this.kindsAt(x, y, (board.main[i - hand] | board.main[i - hand * 2]) & 1, d);
      const house = this.pick(d, kinds, 7, Math.min(9, run - 1));
      if (!house) continue;
      const set = home.court || this.centre(x, y) ? 0 : d.pick([0, 0, 1]);
      let rest = home.court ? 0 : d.int(0, 2);
      let yard = Math.min(run - house.th, home.court || this.centre(x, y) ? 1 : Math.max(2, Math.min(5, d.int(...home.back))));
      if (run - house.th - yard < 5) yard = Math.min(yard + 2, run - house.th);
      const h = house.th + yard;
      const box = (w) => ({ x: hand > 0 ? x : x - w + 1, w });
      while (rest >= 0 && !this.allFree(box(set + house.tw + rest).x, y, set + house.tw + rest, h)) rest -= 1;
      if (rest < 0) {
        y += 1;
        continue;
      }
      const w = set + house.tw + rest;
      const at = box(w).x;
      if (this.crowded(at - 1, y, h) || this.crowded(at + w, y, h) || board.occAt(at, y - 1) === BUILT && !board.home[board.at(at, y - 1)]) continue;
      const px = hand > 0 ? (at + set) * TILE : (at + rest) * TILE + house.tw * TILE - house.w;
      const foot = y + house.th - 1;
      const door = this.build(house, px, foot, d);
      this.ground(at, y, w, h, home.ground);
      const from = hand > 0 ? at : door;
      const to = hand > 0 ? door : at + w - 1;
      this.way(Array.from({ length: to - from + 1 }, (_, k) => [from + k, foot + 1]));
      const look = yard >= 3 ? d.weighted(home.border) : "none";
      this.own(board.buildings.at(-1), { x: at, y: foot + 1, w, h: yard }, look !== "none", "sew");
      if (yard >= 3) {
        this.enclose({ x: at, y: foot + 1, w, h: yard }, look, d, hand > 0 ? "sew" : "swe");
        this.furnish({ x: at, y: foot + 2, w, h: yard - 1 }, home.things, Math.max(1, this.many((yard - 1) * w, d)), d);
      }
      y += h - 1;
    }
  }
}

/** Fills the fronts of all streets with houses and their yards. → how many houses */
export function layHomes(board, style, seed, options = {}) {
  const plots = new Plots(board, style, seed, options);
  plots.beside(true); // the streets that were made for it
  plots.north();
  plots.south();
  plots.beside();
  return plots.count;
}

/** Two houses beside each other touch, or somebody fits between them: a gap that's neither goes to one of the two. */
export function closeGaps(board, style) {
  // where a house's walls begin, seen from the north: above that is only its roof
  const top = (b) => Math.min(...houseFoot(b, style.name).map((foot) => foot.y));
  const own = [...board.buildings].sort((a, b) => a.x - b.x);
  const rows = new Map();
  for (const b of own) for (let y = Math.floor(b.y / 64); y <= Math.floor((b.y + b.h) / 64); y += 1) {
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push(b);
  }
  for (const row of rows.values()) row.forEach((b, k) => {
    for (let j = k + 1; j < row.length && row[j].x < b.x + b.w + 14; j += 1) {
      const next = row[j];
      const gap = next.x - b.x - b.w;
      if (gap < 1 || gap > 13 || top(next) >= b.y + b.h || top(b) >= next.y + next.h) continue;
      // one of the two takes it, over its whole height: whichever has nobody else there
      const strip = { x: b.x + b.w, w: gap };
      const [x0, x1] = [strip.x, strip.x + gap - 1].map((px) => Math.floor(px / TILE));
      const house = [b, next].find((one) => {
        for (let y = Math.floor(one.y / TILE); y <= Math.floor((one.y + one.h - 1) / TILE); y += 1) for (let x = x0; x <= x1; x += 1) if (board.occAt(x, y) === BUILT && !board.home[board.at(x, y)]) return false; // a workshop
        for (let y = Math.floor(one.y / 64); y <= Math.floor((one.y + one.h) / 64); y += 1) if (rows.get(y).some((c) => c !== b && c !== next && c.x < strip.x + strip.w && strip.x < c.x + c.w && c.y < one.y + one.h && one.y < c.y + c.h)) return false;
        return true;
      });
      if (!house) continue;
      const [y0, y1] = [house.y, house.y + house.h - 1].map((px) => Math.floor(px / TILE));
      // what stood in the gap goes, and nobody misses it there
      let stands = false;
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) stands ||= board.occAt(x, y) === DRESS;
      if (stands) board.props = board.props.filter((p) => {
        const foot = PROPS[p.kind].solid;
        return !foot || p.x + foot.x >= strip.x + gap || p.x + foot.x + foot.w <= strip.x || p.y + foot.y >= house.y + house.h || p.y + foot.y + foot.h <= house.y;
      });
      house.w += gap;
      if (house === next) house.x -= gap;
      // its door may have moved a little
      const door = doorAt(house, style);
      for (let y = Math.floor((house.y + house.h + 3) / TILE), k = 0; k < 3 && board.occAt(door, y) === YARD; y += 1, k += 1) board.surf[board.at(door, y)] = homeOf(style).way;
      board.each(x0, y0, x1 - x0 + 1, y1 - y0 + 1, (i) => {
        if (board.occ[i] === WAY || board.occ[i] === FLOOR) return;
        board.occ[i] = BUILT;
        board.home[i] = 1;
      });
    }
  });
}

// ---------------------------------------------------------------- a few houses on their own: a piece to set down anywhere

const SHAPES = {
  // one, two or three streets, a lane across
  rows(board, d, style, seed, houses) {
    const count = houses <= 7 ? 1 : houses <= 18 ? 2 : 3;
    const long = Math.max(12, Math.min(40, Math.round((houses / count) * 3.4) + d.int(-1, 2)));
    const pitch = homeOf(style).deep + 2;
    const ways = [];
    for (let k = 0; k < count; k += 1) ways.push(lane(board, d.int(-2, 2), k * pitch + d.int(-1, 0), long + d.int(-3, 3), 2, seed + k, style.jog === "hard" ? 0 : 1.4));
    if (count > 1) {
      const across = d.int(Math.round(long * 0.3), Math.round(long * 0.7));
      for (let k = 1; k < count; k += 1) {
        const [ax, ay] = ways[k - 1].find(([x]) => x >= across) ?? ways[k - 1].at(-1);
        const by = (ways[k].find(([x]) => x >= ax) ?? ways[k].at(-1))[1];
        pave(board, Array.from({ length: by - ay + 1 }, (_, j) => [ax, ay + j]), 2, ROAD);
      }
    }
    return ways.flatMap((way) => [{ x: way[0][0], y: way[0][1], dir: 2 }, { x: way.at(-1)[0], y: way.at(-1)[1], dir: 0 }]);
  },
  // a lane that winds, with a green in the middle of it
  hamlet(board, d, style, seed, houses) {
    const long = Math.max(14, houses * 3 + d.int(0, 5));
    const way = lane(board, 0, 0, long, 2, seed, 5);
    const [mx, my] = way[Math.floor(way.length * (0.35 + d.next() * 0.3))];
    blob(board, mx, my + 5, 4.6, 3.4, PARK, FLOOR, seed, 0.3);
    board.each(mx - 1, my + 1, 2, 3, (i) => {
      if (board.occ[i] === FREE) board.surf[i] = PATH;
      if (board.occ[i] === FREE) board.occ[i] = WAY;
    });
    const heart = d.pick(["well", "bigtree", "well", "bench"]);
    const foot = footOf(heart);
    board.fill(mx - 1, my + 5, foot.w, foot.h, null, DRESS);
    putProp(board, heart, mx - 1, my + 5, d);
    return [{ x: way[0][0], y: way[0][1], dir: 2 }, { x: way.at(-1)[0], y: way.at(-1)[1], dir: 0 }];
  },
  // one farm: the house, its yard with everything in it, the kitchen garden
  farm(board, d, style) {
    const home = homeOf(style);
    const plots = new Plots(board, style, String(d.next()));
    const house = plots.pick(d, { farm: 1 }, 6, 5) ?? plots.pick(d, { house: 1 }, 6, 5);
    const w = d.int(15, 19);
    const h = house.th + d.int(8, 10);
    const at = d.int(2, w - house.tw - 5);
    const door = plots.build(house, at * TILE, house.th, d);
    plots.ground(0, 0, w, h, GARDEN);
    plots.own(board.buildings.at(-1), { x: 1, y: house.th + 1, w: w - 2, h: h - house.th - 2 });
    const gate = Math.min(w - 4, Math.max(2, door + d.int(-2, 2)));
    plots.way(Array.from({ length: h - house.th - 3 }, (_, k) => [door, house.th + 1 + k]));
    plots.way(Array.from({ length: Math.abs(door - gate) + 2 }, (_, k) => [Math.min(door, gate) + k, h - 3]));
    plots.way([[gate, h - 2], [gate + 1, h - 2], [gate, h - 1], [gate + 1, h - 1]]);
    // the kitchen garden: beds in rows on the side with more room
    const [bx, bw] = at > w - at - house.tw ? [1, at - 2] : [at + house.tw + 1, w - at - house.tw - 2];
    if (home.things.bed) for (let y = 3; y < house.th + 3; y += 2) for (let x = bx; x + 1 < bx + bw; x += 2) {
      board.props.push(prop("bed", x * TILE, y * TILE, d));
      plots.leave([[x, y], [x + 1, y]]);
    }
    const look = home.border.hedge > (home.border.fence ?? 0) ? "hedge" : "fence";
    plots.enclose({ x: 0, y: 0, w, h }, look, d);
    plots.furnish({ x: 1, y: house.th + 1, w: w - 2, h: h - house.th - 2 }, { ...home.things, shed: 6, well: 3 }, d.int(6, 9), d);
    pave(board, [[gate, h], [gate, h + 1]], 2, home.way === PATH ? PATH : ROAD);
    return [{ x: gate, y: h, dir: 1 }];
  },
  // houses around a green
  ring(board, d, style, seed, houses) {
    const rx = Math.max(6, Math.min(13, 4 + houses * 0.55));
    const ry = Math.max(4.5, rx * 0.68);
    const way = ellipse(rx, ry);
    pave(board, way, 2, ROAD);
    blob(board, 1, 1, rx - 1.6, ry - 1.4, PARK, FLOOR, seed, 0.1);
    const plots = new Plots(board, style, String(seed));
    board.each(-20, -20, 42, 42, (i) => {
      if (board.occ[i] === FLOOR) board.occ[i] = YARD;
    });
    plots.furnish({ x: Math.ceil(-rx) + 2, y: Math.ceil(-ry) + 2, w: Math.floor(rx * 2) - 3, h: Math.floor(ry * 2) - 3 }, { ...plots.home.green, bench: 2, well: 0.6 }, d.int(5, 8), d);
    const west = way.reduce((a, b) => (b[0] < a[0] ? b : a));
    const east = way.reduce((a, b) => (b[0] > a[0] ? b : a));
    const low = way.reduce((a, b) => (b[1] > a[1] ? b : a));
    return [{ x: west[0], y: west[1], dir: 2 }, { x: east[0], y: east[1], dir: 0 }, { x: low[0], y: low[1], dir: 1 }];
  },
};

// A lane from (x, y) to the east, swaying by `sway` tiles. → its way
function lane(board, x, y, long, width, seed, sway) {
  const way = [[x, y]];
  let yy = y;
  for (let k = 1; k < long; k += 1) {
    const want = y + Math.round((smooth(k, seed % 97, 9, seed) - 0.5) * 2 * sway);
    const step = Math.sign(want - yy);
    way.push([x + k, yy]);
    if (step) way.push([x + k, (yy += step)]);
  }
  pave(board, way, width, ROAD);
  return way;
}

/** The tiles of a round street, one after the other, back to its start. */
export function ellipse(rx, ry, cx = 0, cy = 0) {
  const way = [];
  for (let a = 0; a <= 720; a += 1) {
    const x = Math.round(cx + Math.cos((a / 360) * Math.PI) * rx);
    const y = Math.round(cy + Math.sin((a / 360) * Math.PI) * ry);
    const last = way.at(-1);
    if (last && last[0] === x && last[1] === y) continue;
    if (last && last[0] !== x && last[1] !== y) way.push([x, last[1]]);
    way.push([x, y]);
  }
  return way;
}

/**
 * About `houses` houses along small streets of their own, to be set down like any other piece. shape: "rows" (a quarter),
 * "hamlet" (a winding lane with a green), "farm" (one house, a big yard), "ring" (around a green).
 */
export function homesPiece(seed, key, style, { houses = 8, shape = "rows" } = {}) {
  const d = dice(seed, key, shape, "homes");
  const salt = hashString(`${seed}|${key}|${shape}`) & 0xffff;
  const board = new Board(-34, -30, 96, 84);
  const mouths = SHAPES[shape](board, d, style, salt, houses);
  if (shape !== "farm") {
    const box = board.bounds((occ) => occ === WAY || occ === FLOOR);
    const reach = homeOf(style).deep;
    layHomes(board, style, salt, { within: { x: box.x - (shape === "rows" ? 1 : 8), y: box.y - reach, w: box.w + (shape === "rows" ? 2 : 16), h: box.h + reach * 2 - 1 } });
  }
  return piece(board, mouths, { width: 2 });
}
