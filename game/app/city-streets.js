// Loxper city: the streets between the districts. First the main streets, in the pattern the place grew in (an uneven
// round with streets across, terraces round a hall, rings, a spiral), then the small ones that cut what lies between into
// blocks a house and its yard deep, and at the end the map of it all for whoever drives (world.drive). Pure and
// deterministic; works on the planner's board (city-board.js).

import { SURFACE } from "./city-kit.js";
import { hashString } from "./world-art.js";
import { BUILT, FLOOR, FREE, LINE, WAY, WET, along, dice, findWay, pave, paveLine, smooth, soften } from "./city-board.js";
import { homeOf } from "./city-homes.js";

const { ROAD, WALK, ALLEY, BRIDGE, RAIL, PARK } = SURFACE;

// ---------------------------------------------------------------- the main streets

const BANDS = [12, 26]; // how far a street may lie from the line it was meant to follow, in tiles; more when it's built up there

// Places in the town are given as (u, v), both from -1 to 1. Where that is on the ground: a box when `round` is 0, an oval
// at 1, and nothing quite where it should be (`rough`, in tiles).
class Net {
  constructor(town, area, water) {
    const { style, seed, board } = town;
    const g = style.grid;
    const s = hashString(`${seed}|warp`) & 0xffff;
    Object.assign(this, { town, board, style, g, wide: g.wide ?? 4, d: dice(seed, "main streets"), own: new Uint8Array(board.occ.length), lines: 0 });
    this.far = new Uint8Array(board.occ.length);
    this.index = new Int16Array(board.occ.length);
    this.like = { ...style, wander: g.wander ?? 0, turn: g.turn ?? style.turn };
    this.curved = style.jog === "soft" || g.curved;
    const [x0, x1] = [area.x + g.rim, area.x + area.w - g.rim];
    const [y0, y1] = [area.y + g.rim + 2, water.quays ? water.front + 2 : area.y + area.h - g.rim];
    Object.assign(this, { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 });
    const { round = 0, rough = 0, scale = 36 } = g;
    const sway = (x, y, q) => (smooth(x, y, scale, s + q) - 0.5) * 2 * rough;
    this.at = (u, v) => {
      const x = this.cx + this.rx * u * Math.sqrt(1 - (round * v * v) / 2);
      const y = this.cy + this.ry * v * Math.sqrt(1 - (round * u * u) / 2);
      return [x + sway(x, y, 0), y + sway(x, y, 7) * (water.quays ? Math.max(0, 0.5 - v) : 0.8)];
    };
  }

  // A line through (u, v) points, one point every two tiles.
  line(from, to, fn = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]) {
    const n = Math.max(6, Math.round(Math.hypot((to[0] - from[0]) * this.rx, (to[1] - from[1]) * this.ry) / 2));
    return Array.from({ length: n + 1 }, (_, k) => this.at(...fn(k / n)));
  }

  // The town's own round, from the corner in the north west on.
  round() {
    const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    return corner.flatMap((from, k) => this.line(from, corner[(k + 1) % 4]).slice(1));
  }

  guide(points, width, band) {
    const { board, far, index } = this;
    far.fill(255);
    index.fill(-1);
    const hold = (this.g.hold ?? 1.2) * (BANDS[0] / band) ** 2;
    points.forEach(([px, py], k) => {
      const [cx, cy] = [px - width / 2, py - width / 2];
      board.each(Math.floor(cx) - band, Math.floor(cy) - band, band * 2 + 2, band * 2 + 2, (i, x, y) => {
        const f = (x - cx) ** 2 + (y - cy) ** 2;
        const cost = f > band * band ? 255 : Math.min(250, Math.round(f * hold));
        if (cost < far[i]) [far[i], index[i]] = [cost, k];
      });
    });
  }

  isOwn(x, y, width) {
    const { board, own } = this;
    const i = board.at(x + (width >> 1), y + (width >> 1));
    return own[i] || own[i - 1] || own[i - board.w];
  }

  // One street along a line. start, end: "street" (from or to a main street that's there), "any" (whatever leads to the
  // site) or null (where the line begins and ends); early: from which share of the line on it may end already.
  // → its tiles, or null
  trace(points, width, { start = "street", end = "street", early = 0.9, starts = null, stop = null } = {}) {
    const { board, far, index } = this;
    const last = points.length - 1;
    const { net, w: W } = board;
    const joined = (x, y) => [0, 1].some((k) => {
      const i = board.at(x + k, y + k);
      return net[i] && net[i + 1] && net[i + W] && net[i + W + 1];
    });
    for (const band of BANDS) {
      this.guide(points, width, band);
      const from = starts ?? [];
      if (!starts) board.each(board.x0 + 1, board.y0 + 1, board.w - 6, board.h - 6, (i, x, y) => {
        if (index[i] < 0 || index[i] > (start ? 8 : 1) || (start ? !this.isOwn(x, y, width) : far[i] > 60)) return;
        from.push({ x, y, cost: far[i] + index[i] * 6 });
      });
      if (!from.length) continue;
      const goal = stop ?? ((x, y) => {
        const i = board.at(x, y);
        if (index[i] < last * early) return false;
        return end === "street" ? this.isOwn(x, y, width) : end === "any" ? joined(x, y) : index[i] >= last - 1 && far[i] <= (band > BANDS[0] ? 250 : 60);
      });
      const way = findWay(board, from, width, this.like, this.town.roadSeed, { goal, limit: 16000, floor: 40, guide: far });
      if (way) return way;
    }
    return null;
  }

  // Builds what was traced: as a curve where the place's streets curve, corner by corner elsewhere.
  build(way, width, mark, { closed = false } = {}) {
    if (!way || way.length < 3) return false;
    const { board, own, style, g } = this;
    const walk = style.pavements ? 0 : g.walk ?? 1;
    const take = (i) => (own[i] ||= mark);
    this.lines += 1;
    const middle = way.map(([x, y]) => [x + width / 2, y + width / 2]);
    // a round counts as three streets: one that ends where it starts is no use to a driver
    const parts = (list) => (closed ? [0, 1, 2].map((k) => list.slice(Math.floor((list.length * k) / 3), Math.floor((list.length * (k + 1)) / 3) + 1)) : [list]);
    if (this.curved) {
      const hold = ([x, y]) => {
        const i = board.at(Math.floor(x), Math.floor(y));
        return [WET, LINE].includes(board.occ[i]) || board.surf[i] === BRIDGE || board.surf[i] === RAIL;
      };
      for (const reach of [6, 4, 2]) {
        const line = soften(soften(middle, reach, { closed, hold }), 2, { closed, hold });
        if (closed) line.push(line[0]);
        const all = parts(line);
        if (!all.every((part) => paveLine(board, part, width, ROAD, { walk, kind: "main", mark: take }))) continue;
        return true;
      }
    }
    for (const part of parts(way)) {
      pave(board, part, width, ROAD, { kind: "main", walk });
      for (const [x, y] of part) board.each(x, y, width, width, take);
    }
    return true;
  }

  street(points, options = {}) {
    const width = this.d.chance(this.g.narrow ?? 0.4) ? 3 : this.wide;
    return this.build(this.trace(points, width, options), width, 2);
  }

  // A long line in pieces, each from where the last one ended: so it never takes a short cut to itself.
  chain(points, width, { closed = false, pieces = 4, end = null } = {}) {
    const n = points.length;
    const at = (k) => points[closed ? ((k % n) + n) % n : Math.max(0, Math.min(n - 1, k))];
    let way = [];
    let broken = false;
    let first = null;
    for (let k = 0; k < pieces; k += 1) {
      const from = Math.floor((n * k) / pieces);
      const to = Math.floor((n * (k + 1)) / pieces);
      const part = Array.from({ length: to - from + 1 }, (_, j) => at(from + j));
      const starts = way.length ? [{ x: way.at(-1)[0], y: way.at(-1)[1] }] : null;
      const last = k === pieces - 1;
      const stop = closed && last && first ? (x, y) => x === first[0] && y === first[1] : null;
      const next = this.trace(part, width, { start: null, end: last ? end : null, starts, stop });
      if (!next) {
        // built up: what there is so far, and on behind it
        this.build(way, width, 1);
        way = [];
        broken = true;
        continue;
      }
      first ??= k ? null : next[0];
      way = [...way, ...next.slice(way.length ? 1 : 0)];
      if (stop && !broken) return this.build(way.slice(0, -1), width, 1, { closed: true });
    }
    return this.build(way, width, 1);
  }
}

// Points from a to b, `range` apart; those that would fall into one of `spans` stand beside it.
function spaced(a, b, range, d, spans) {
  const out = [];
  let at = a + d.int(...range);
  while (at < b - range[0] * 0.7) {
    let put = at;
    for (const [from, to] of spans) if (put > from && put < to) put = put - from < to - put ? from : to;
    if (put - (out.at(-1) ?? a) > range[0] * 0.5 && b - put > range[0] * 0.5) out.push(put);
    at += d.int(...range);
  }
  return out;
}

const PATTERNS = {
  // a round, and streets across it; some end at another one
  grid(net, square) {
    const { d, g, cx, cy, rx, ry } = net;
    net.chain(net.round(), net.wide, { closed: true, pieces: 6 });
    const some = () => {
      if (!d.chance(g.tee ?? 0.35)) return {};
      return { early: 0.42 };
    };
    const lay = (from, to) => net.street(d.chance(0.5) ? net.line(from, to) : net.line(to, from), some());
    for (const y of spaced(cy - ry, cy + ry, g.rows, d, [[square.y - 6, square.y + square.h + 4]])) lay([-1, (y - cy) / ry], [1, (y - cy) / ry]);
    for (const x of spaced(cx - rx, cx + rx, g.cols, d, [[square.x - 7, square.x + square.w + 5]])) lay([(x - cx) / rx, -1], [(x - cx) / rx, 1]);
  },

  // terraces round a hall: streets out of the middle, and others that bend around it
  terraces(net, square) {
    const { d } = net;
    net.chain(net.round(), net.wide, { closed: true, pieces: 6 });
    const hall = [square.x + square.w / 2, square.y + square.h / 2];
    const ray = (a, s) => polar(net, hall, a, s);
    const spokes = [-2.75, -2.05, -1.1, -0.42, 0.62, 1.62, 2.5].map((a) => a + (d.next() - 0.5) * 0.24);
    for (const a of spokes) net.street(sampled((t) => ray(a + Math.sin(t * 3) * 0.12, 1 - t * 0.74), 34), { end: "any", early: 0.6 });
    for (const [s, from, to] of [[0.52, spokes[0], spokes[3]], [0.76, spokes[0], spokes[3]], [0.66, spokes[4], spokes[6]]]) {
      net.street(sampled((t) => ray(from + (to - from) * t, s + Math.sin(t * 7 + s * 9) * 0.025), 70));
    }
  },

  // rings and what joins them
  rings(net, square, gate) {
    const { d, town } = net;
    net.chain(net.round(), net.wide, { closed: true, pieces: 6 });
    const middle = [square.x + square.w / 2, square.y + square.h / 2];
    const { round } = town;
    // the inner ring is open where the Gate is: both its ends lie on the road out
    const door = [round.x + round.w / 2 + Math.cos(gate) * 10, round.y + round.h / 2 + Math.sin(gate) * 9];
    const s = 0.6;
    const arc = sampled((t) => polar(net, middle, gate + 0.36 + t * (Math.PI * 2 - 0.72), s), 110);
    net.build(joinAll(net, [door, ...arc.slice(2, -2), door]), net.wide, 2);
    for (let k = 0; k < 6; k += 1) {
      const a = gate + 0.62 + (k * (Math.PI * 2 - 1.24)) / 5;
      net.street(sampled((t) => polar(net, middle, a, 1 - t * (k % 2 ? 0.44 : 0.7)), 34), { end: k % 2 ? "street" : "any", early: 0.4 });
    }
  },

  // one street that winds outwards, and a few that don't care
  spiral(net, square, gate) {
    const { d } = net;
    const middle = [square.x + square.w / 2, square.y + square.h / 2];
    const hand = d.pick([-1, 1]);
    const turns = 1.86;
    const start = gate + hand * 0.55;
    const points = sampled((t) => polar(net, middle, start + hand * t * turns * Math.PI * 2, 0.4 + 0.6 * Math.min(1, t * 1.12)), 230);
    net.chain(points, net.wide, { pieces: 9 });
    // its outer end meets itself again
    for (let k = 0; k < 5; k += 1) {
      const a = gate + 0.5 + k * 1.18 + (d.next() - 0.5) * 0.4;
      net.street(sampled((t) => polar(net, middle, a + t * hand * 0.35, 1 - t * 0.72), 34), { end: "any", early: d.pick([0.3, 0.55, 0.55]) });
    }
  },
};

const sampled = (fn, n) => Array.from({ length: n + 1 }, (_, k) => fn(k / n));

// The point at an angle, `s` of the way from the middle to the town's round.
function polar(net, [mx, my], a, s) {
  const [u, v] = [Math.cos(a), Math.sin(a)];
  // the round lies on the rim of the (u, v) box
  const k = 1 / Math.max(Math.abs(u), Math.abs(v));
  const [x, y] = net.at(u * k, v * k);
  return [mx + (x - mx) * s, my + (y - my) * s];
}

// A line in pieces that starts and ends at a street that's there.
function joinAll(net, points) {
  const n = points.length;
  let way = [];
  const pieces = 6;
  for (let k = 0; k < pieces; k += 1) {
    const part = points.slice(Math.floor((n * k) / pieces), Math.floor((n * (k + 1)) / pieces) + 1);
    const next = net.trace(part, net.wide, { start: null, end: k === pieces - 1 ? "any" : null, early: k === pieces - 1 ? 0.7 : 0.9, starts: way.length ? [{ x: way.at(-1)[0], y: way.at(-1)[1] }] : null });
    if (!next) return way;
    way = [...way, ...next.slice(way.length ? 1 : 0)];
  }
  return way;
}

/**
 * The main streets of a town. area: its box; square: the site's square, which they go round; gate: the way the Gate lies,
 * as an angle. → { own: a mark on every tile of theirs (1: the round), lines: how many there are }
 */
export function layMainStreets(town, area, square, water, gate) {
  const net = new Net(town, area, water);
  PATTERNS[net.g.pattern ?? "grid"](net, square, gate);
  return { own: net.own, lines: net.lines };
}

// Every street a car fits into is joined to the others: a piece that lies on its own gets a street to the rest.
export function joinStreets(town) {
  const { board, style, roadSeed, round } = town;
  const { occ, surf, w: W, h: H } = board;
  const drivable = (i) => occ[i] === WAY && surf[i] !== WALK && !board.through[i];
  const open = (i) => {
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 3; x += 1) if (!drivable(i + y * W + x)) return false;
    return true;
  };
  const part = new Int32Array(occ.length);
  const spread = (start, id) => {
    const queue = [start];
    part[start] = id;
    for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, W, -W]) {
      const j = queue[k] + step;
      if (part[j] || !open(j)) continue;
      part[j] = id;
      queue.push(j);
    }
    return queue;
  };
  const parts = [];
  for (let y = 2; y < H - 4; y += 1) for (let x = 2; x < W - 4; x += 1) {
    const i = y * W + x;
    if (!part[i] && open(i)) parts.push(spread(i, parts.length + 1));
  }
  const main = part[board.at(round.out.x, round.out.y)] || part[board.at(round.out.x + 1, round.out.y + 1)];
  if (!main) return;
  const like = { ...style, wander: Math.min(style.wander, 8) };
  const alone = parts.filter((tiles) => part[tiles[0]] !== main && tiles.length > 14).sort((a, b) => b.length - a.length);
  for (const tiles of alone) {
    const starts = tiles.filter((_, k) => k % 5 === 0).map((i) => ({ x: (i % W) + board.x0, y: Math.floor(i / W) + board.y0 }));
    const way = findWay(board, starts, 3, like, roadSeed, { goal: (x, y) => part[board.at(x, y)] === main, limit: 2600, floor: 60 });
    if (!way) continue;
    pave(board, way, 3, ROAD, { kind: tiles.length > 90 ? "main" : "side", walk: style.pavements ? 0 : 1 });
    for (const i of tiles) part[i] = main;
    for (const [x, y] of way) part[board.at(x, y)] = main;
  }
}

// ---------------------------------------------------------------- the small streets

// Where a town goes on: inside its round, and here and there a little beyond.
function builtUp(town, area, own) {
  const { board, style, seed } = town;
  const { w: W } = board;
  const salt = hashString(`${seed}|rim`) & 0xffff;
  const open = new Uint8Array(board.occ.length).fill(1);
  const queue = [];
  const out = (i) => {
    if (!open[i] || own[i] === 1) return;
    open[i] = 0;
    queue.push(i);
  };
  board.each(area.x, area.y, area.w, area.h, (i, x, y) => {
    if (x === area.x || y === area.y || x === area.x + area.w - 1 || y === area.y + area.h - 1) out(i);
  });
  const inside = (i) => {
    const x = (i % W) + board.x0;
    const y = Math.floor(i / W) + board.y0;
    return x >= area.x && y >= area.y && x < area.x + area.w && y < area.y + area.h;
  };
  for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, W, -W]) if (inside(queue[k] + step)) out(queue[k] + step);
  // a round that doesn't close holds nothing
  const broken = queue.length > area.w * area.h * 0.8;
  for (const i of queue) if (broken || smooth((i % W) + board.x0, Math.floor(i / W) + board.y0, 24, salt) < (style.grid.beyond ?? 0.4)) open[i] = 1;
  return open;
}

/** Cuts the open ground between the main streets into blocks: streets from west to east, a house and a yard apart. */
export function layLanes(town, area, own) {
  const { board, style, seed } = town;
  const g = style.grid;
  const { occ, w: W } = board;
  const [least, most] = g.deep ?? [homeOf(style).deep - 2, homeOf(style).deep];
  const salt = town.roadSeed ^ 0x2f1;
  const x0 = Math.max(area.x, board.x0 + 2);
  const y0 = Math.max(area.y, board.y0 + 2);
  const x1 = Math.min(area.x + area.w, board.x0 + board.w - 2);
  const y1 = Math.min(area.y + area.h, board.y0 + board.h - 3);
  const town0 = builtUp(town, area, own);
  const usable = (i) => occ[i] === FREE && town0[i];
  const below = new Int16Array(x1 - x0);
  const ways = [];
  const free = (x, y, h) => {
    if (!board.has(x, y) || !board.has(x, y + h - 1)) return false;
    for (let k = 0, i = board.at(x, y); k < h; k += 1, i += W) if (!usable(i)) return false;
    return true;
  };
  uprights(town, area, usable);
  for (let y = y1 - 1; y > y0 + 5; y -= 1) {
    for (let x = x0; x < x1; x += 1) below[x - x0] = usable(board.at(x, y)) ? below[x - x0] + 1 : 0;
    for (let a = x0; a < x1; a += 1) {
      const d = dice(salt, "lane", a, y);
      const width = d.chance(g.broad ?? 0.4) ? 3 : 2;
      if (below[a - x0] < least + width) continue;
      let b = a;
      while (b < x1 && below[b - x0] >= least + width - (b > a ? 3 : 0) && b - a < (g.most ?? 64)) b += 1;
      const long = b - a;
      if (long < (g.least ?? 12)) {
        a = b;
        continue;
      }
      const sorted = [...below.subarray(a - x0, b - x0)].sort((p, q) => p - q);
      if (sorted[long >> 1] < most + width && !d.chance(0.34)) {
        a = b;
        continue;
      }
      // room for houses north of it, or it isn't worth a street
      let room = 0;
      for (let x = a; x < b; x += 1) if (free(x, y - 6, 6)) room += 1;
      if (room < long * 0.5) {
        a = b;
        continue;
      }
      if (g.skip && d.chance(g.skip)) {
        // left as it is: a wood, a field, the open
        for (let x = a; x < b; x += 1) below[x - x0] = -8;
        a = b;
        continue;
      }
      // it sways, and where the place is built in terraces it bends around the middle
      const bend = g.bow ? (x) => g.bow * Math.min(1, ((x - 12) / 60) ** 2) * (y < 9 ? 1 : -1) : () => 0;
      const sway = g.sway ?? 0;
      const mid = bend((a + b) / 2);
      const want = (x) => y - Math.round(smooth(x, y, 11, salt) * sway * 2 - bend(x) + mid);
      const way = [];
      let yy = Math.min(y, want(a));
      if (!free(a, yy, width)) yy = y;
      for (let x = a; x + width <= b; x += 1) {
        const step = Math.sign(want(x) - yy);
        way.push([x, yy]);
        if (step && x + width < b && x > a) {
          let ok = true;
          for (let k = 0; k < width + 1 && ok; k += 1) ok = free(x + k, yy + step, width);
          if (ok) way.push([x, (yy += step)]);
        }
        if (x + width < b && !free(x + width, yy, width)) break;
      }
      if (way.length > 6 && joinEnds(town, way, width)) {
        layLane(board, way, width, g.lane ?? ROAD, sway > 0);
        ways.push({ way, width });
      }
      for (let x = a; x < b; x += 1) below[x - x0] = 0;
      a = b;
    }
  }
  // and lanes across, from one to the next, so nobody walks a long way round
  for (const { way } of ways) {
    const d = dice(salt, "across", ...way[0]);
    for (let k = d.int(...g.across); k < way.length - 6; k += d.int(...g.across)) {
      const [x, yy] = way[k];
      const up = [];
      let y = yy - 1;
      while (up.length < most + 9 && board.has(x, y) && [0, 1].every((s) => occ[board.at(x + s, y)] === FREE)) {
        up.push([x, y]);
        y -= 1;
      }
      const there = [0, 1].every((s) => {
        const o = board.has(x + s, y) ? board.at(x + s, y) : -1;
        return o >= 0 && occ[o] === WAY && board.surf[o] !== BRIDGE;
      });
      if (there && up.length >= 4 && [-1, 2].every((s) => up.every(([ux, uy]) => occ[board.at(ux + s, uy)] === FREE))) pave(board, up, 2, g.alley ?? ALLEY, { kind: "alley" });
    }
  }
  return ways;
}

// A small street: a curve where the place's streets sway, else as it is.
function layLane(board, way, width, surf, curved) {
  const line = curved ? soften(way.map(([x, y]) => [x + width / 2, y + width / 2]), 3) : null;
  if (!line || !paveLine(board, line, width, surf, { kind: "side" })) pave(board, way, width, surf, { kind: "side" });
}

// Streets up and down through the widest blocks, from one main street to the next, with houses on both sides.
function uprights(town, area, usable) {
  const { board, style } = town;
  const g = style.grid;
  const { occ, w: W } = board;
  const street = (i) => occ[i] === WAY && !board.through[i] && ![BRIDGE, RAIL].includes(board.surf[i]);
  for (let k = 0; k < (g.up ?? 0); k += 1) {
    const d = dice(town.seed, "up", k);
    const width = d.chance(g.broad ?? 0.4) ? 3 : 2;
    const x = d.int(area.x + 16, area.x + area.w - 18);
    const y = d.int(area.y + 16, area.y + area.h - 18);
    if (!usable(board.at(x, y))) continue;
    const ends = [-1, 1].map((step) => {
      let yy = y;
      while (Array.from({ length: width }, (_, s) => board.at(x + s, yy + step)).every((i) => usable(i))) yy += step;
      return Array.from({ length: width }, (_, s) => board.at(x + s, yy + step)).every(street) ? yy : null;
    });
    if (ends.includes(null) || ends[1] - ends[0] < 14 || ends[1] - ends[0] > 46) continue;
    // room for a house and its yard on both sides, almost all the way
    let room = 0;
    for (let yy = ends[0]; yy <= ends[1]; yy += 1) {
      let open = 0;
      for (let q = 1; q <= 9; q += 1) open += (usable(board.at(x, yy) - q) ? 1 : 0) + (usable(board.at(x, yy) + width - 1 + q) ? 1 : 0);
      if (open > 16) room += 1;
    }
    if (room < (ends[1] - ends[0]) * 0.8) continue;
    const way = [];
    for (let yy = ends[0]; yy <= ends[1] - width + 1; yy += 1) way.push([x, yy]);
    pave(board, way, width, g.lane ?? ROAD, { kind: "side" });
    for (const [wx, wy] of way) for (let s = 0; s < width; s += 1) for (let t = 0; t < width; t += 1) board.main[(wy + t - board.y0) * W + wx + s - board.x0] = 2;
  }
}

// Whether a street reaches the others with one of its ends; one that stops short goes on to the next.
function joinEnds(town, way, width) {
  const { board, style } = town;
  const street = (x, y) => board.has(x, y) && board.occ[board.at(x, y)] === WAY && !board.through[board.at(x, y)] && ![BRIDGE, RAIL].includes(board.surfAt(x, y));
  let joined = 0;
  const links = [];
  const mine = new Set(way.flatMap(([wx, wy]) => [wy * 4096 + wx, (wy + 1) * 4096 + wx + 1]));
  for (const [[x, y], dir] of [[way[0], 2], [way.at(-1), 0]]) {
    const beside = dir === 0 ? x + width : x - 1;
    if ([0, 1].every((k) => street(beside, y + k))) {
      joined += 1;
      continue;
    }
    const goal = (gx, gy) => street(gx, gy) && street(gx + 1, gy + 1) && !mine.has(gy * 4096 + gx);
    const link = findWay(board, [{ x, y, dir }], width, style, town.roadSeed, { goal, limit: 260, floor: 40, within: { x: x - 16, y: y - 14, w: 32 + width, h: 28 + width } });
    if (link) links.push(link);
  }
  if (!joined && !links.length) return false;
  for (const link of links) if (link.length > 1) layLane(board, link, width, style.grid.lane ?? ROAD, style.jog === "soft");
  return true;
}

// ---------------------------------------------------------------- the streets as a map to drive by

// The middle of a street, a point for about every tile.
const middle = (street) => {
  if (!street.line) return street.way.map(([x, y]) => [x + street.width / 2, y + street.width / 2]);
  const out = [street.line[0]];
  for (let k = 1; k < street.line.length; k += 1) {
    const [ax, ay] = out.at(-1);
    const [bx, by] = street.line[k];
    const far = Math.hypot(bx - ax, by - ay);
    if (far < 0.7 && k < street.line.length - 1) continue;
    const n = Math.max(1, Math.round(far));
    for (let j = 1; j <= n; j += 1) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  return out;
};
const SNAP = 2.4; // tiles

// Corners become curves; the ends stay.
function rounded(points, reach = 3) {
  const even = [points[0]];
  for (let k = 1; k < points.length; k += 1) {
    const [ax, ay] = points[k - 1];
    const [bx, by] = points[k];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let j = 1; j <= n; j += 1) even.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  const out = even.map((p, i) => {
    const r = Math.min(reach, i, even.length - 1 - i);
    let x = 0;
    let y = 0;
    for (let k = i - r; k <= i + r; k += 1) {
      x += even[k][0];
      y += even[k][1];
    }
    return [x / (2 * r + 1), y / (2 * r + 1)];
  });
  [out[0], out[out.length - 1]] = [points[0], points.at(-1)];
  // straight pieces need no points in between
  return out.filter((p, i) => {
    if (!i || i === out.length - 1) return true;
    const [a, b] = [out[i - 1], out[i + 1]];
    return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6;
  });
}

/**
 * Everything three tiles wide or wider, as a graph in tiles: a node wherever two streets meet, an edge from one node to
 * the next. A street that runs along another for a while counts once. ring: the roundabout ({ x, y, rx, ry }).
 */
export function driveGraph(board, ring) {
  const { w: W, occ, surf } = board;
  const nodes = [];
  const lines = []; // { points, width, kind, cuts: [{ at, node }] }
  const cells = new Map(); // tile → [line, index]
  const put = (line, from = 0) => {
    for (let k = from; k < lines[line].points.length; k += 1) {
      const [x, y] = lines[line].points[k];
      const key = Math.floor(y) * 8192 + Math.floor(x);
      if (!cells.has(key)) cells.set(key, [line, k]);
    }
  };
  const street = (x, y) => {
    const [bx, by] = [Math.floor(x), Math.floor(y)];
    if (!board.has(bx, by)) return true;
    const i = board.at(bx, by);
    return occ[i] === WAY || occ[i] === LINE || (occ[i] === FLOOR && surf[i] !== PARK);
  };
  // whether a car stays on the street from one point straight to another
  const clear = (ax, ay, bx, by) => {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
    for (let k = 1; k < n; k += 1) if (!street(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n)) return false;
    return true;
  };
  // the nearest point of a street that's in the graph already; join: one can drive straight to it
  const nearest = ([x, y], reach, not = -1, join = false) => {
    let best = null;
    const r = Math.ceil(reach);
    for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) {
      const at = cells.get((Math.floor(y) + j) * 8192 + Math.floor(x) + i);
      if (!at || at[0] === not) continue;
      const [px, py] = lines[at[0]].points[at[1]];
      const far = Math.hypot(px - x, py - y);
      if (far <= reach && (!best || far < best.far) && (!join || clear(x, y, px, py))) best = { line: at[0], k: at[1], far };
    }
    return best;
  };
  const nodeAt = (x, y) => {
    let best = -1;
    let far = SNAP;
    nodes.forEach((n, i) => {
      const f = Math.hypot(n.x - x, n.y - y);
      if (f < far && !n.ring) [best, far] = [i, f];
    });
    if (best >= 0) return best;
    nodes.push({ x, y });
    return nodes.length - 1;
  };
  const open = ([x, y]) => {
    const bx = Math.floor(x);
    const by = Math.floor(y);
    if (!board.has(bx, by)) return true; // on past the edge of the world
    const i = (by - board.y0) * W + bx - board.x0;
    return occ[i] === WAY || surf[i] === BRIDGE || surf[i] === RAIL || (occ[i] !== FLOOR && surf[i] === ROAD);
  };
  const add = (points, street) => {
    if (points.length < 3) return;
    const id = lines.length;
    lines.push({ points, width: street.width, kind: street.kind, soft: Boolean(street.line), out: null, cuts: [] });
    for (const end of [0, points.length - 1]) {
      const hit = nearest(points[end], SNAP + 0.6, id, true);
      if (!hit) continue;
      const [x, y] = lines[hit.line].points[hit.k];
      const node = nodeAt(x, y);
      lines[hit.line].cuts.push({ at: hit.k, node });
      lines[id].cuts.push({ at: end, node });
    }
    put(id);
    return id;
  };
  if (ring) {
    // eight points round the signpost, driven one way: east, north, west, south
    const points = Array.from({ length: 33 }, (_, k) => {
      const a = -(k / 32) * Math.PI * 2;
      return [ring.x + Math.cos(a) * ring.rx, ring.y + Math.sin(a) * ring.ry];
    });
    lines.push({ points, width: 3, kind: "ring", cuts: [], ring: true });
    put(0);
  }
  const wide = board.streets.filter((street) => street.width >= 3 && street.kind !== "rail" && (street.line ?? street.way).length > 1);
  const rank = { main: 0, out: 0, road: 1 };
  wide.sort((a, b) => (rank[a.kind] ?? 2) - (rank[b.kind] ?? 2));
  for (const one of wide) {
    const points = middle(one);
    // the parts of it that no other street has yet, and that aren't a square
    let part = [];
    const flush = (last) => {
      if (part.length > 2) {
        const id = add(part, one);
        if (id !== undefined && last && one.out) lines[id].out = one.out;
      }
      part = [];
    };
    points.forEach((p, k) => {
      const taken = nearest(p, 1.45);
      if (taken || !open(p)) {
        // it starts and ends on the other street, also when its own first steps are over somebody's fence
        const from = taken && (street(...p) ? p : lines[taken.line].points[taken.k]);
        if (taken && part.length > 2) part.push(from);
        flush(false);
        part = taken ? [from] : [];
        return;
      }
      part.push(p);
    });
    flush(true);
  }
  // a road that ends at a farmyard or a works' ground goes on over it to the street on the other side
  const yard = (x, y) => board.has(Math.floor(x), Math.floor(y)) && (surf[board.at(Math.floor(x), Math.floor(y))] === ALLEY || surf[board.at(Math.floor(x), Math.floor(y))] === ROAD);
  for (let id = 0, all = lines.length; id < all; id += 1) for (const end of [0, lines[id].points.length - 1]) {
    const line = lines[id];
    if (line.ring || line.out || line.cuts.some((c) => c.at === end)) continue;
    const [x, y] = line.points[end];
    const hit = nearest([x, y], 14, id, true);
    if (!hit || lines[hit.line].ring) continue;
    const to = lines[hit.line].points[hit.k];
    const n = Math.ceil(Math.hypot(to[0] - x, to[1] - y));
    const points = Array.from({ length: n + 1 }, (_, k) => [x + ((to[0] - x) * k) / n, y + ((to[1] - y) * k) / n]);
    if (!points.every((p) => yard(...p))) continue;
    const [a, b] = [nodeAt(x, y), nodeAt(...to)];
    line.cuts.push({ at: end, node: a });
    lines[hit.line].cuts.push({ at: hit.k, node: b });
    if (a !== b) lines.push({ points, width: 3, kind: line.kind, soft: true, out: null, cuts: [{ at: 0, node: a }, { at: n, node: b }] });
  }
  // two streets that found only each other get a way over to the rest, where the ground between is open to cars
  for (let tries = 0; tries < 12; tries += 1) {
    const root = lines.map((_, k) => k);
    const top = (k) => (root[k] === k ? k : (root[k] = top(root[k])));
    const owner = new Map();
    lines.forEach((line, k) => line.cuts.forEach(({ node }) => (owner.has(node) ? (root[top(k)] = top(owner.get(node))) : owner.set(node, k))));
    const size = new Map();
    lines.forEach((line, k) => size.set(top(k), (size.get(top(k)) ?? 0) + line.points.length));
    const biggest = [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
    let best = null;
    lines.forEach((line, k) => top(k) !== biggest && !line.ring && line.points.forEach(([x, y], at) => {
      for (let j = -9; j <= 9; j += 1) for (let i = -9; i <= 9; i += 1) {
        const hit = cells.get((Math.floor(y) + j) * 8192 + Math.floor(x) + i);
        if (!hit || top(hit[0]) === top(k) || lines[hit[0]].ring) continue;
        const [px, py] = lines[hit[0]].points[hit[1]];
        const far = Math.hypot(px - x, py - y);
        if (far < 9 && (!best || far < best.far) && clear(x, y, px, py)) best = { far, line: k, at, to: hit[0], k: hit[1] };
      }
    }));
    if (!best) break;
    const [from, to] = [lines[best.line].points[best.at], lines[best.to].points[best.k]];
    const [a, b] = [nodeAt(...from), nodeAt(...to)];
    lines[best.line].cuts.push({ at: best.at, node: a });
    lines[best.to].cuts.push({ at: best.k, node: b });
    const n = Math.max(1, Math.ceil(best.far));
    if (a !== b) lines.push({ points: Array.from({ length: n + 1 }, (_, k) => [from[0] + ((to[0] - from[0]) * k) / n, from[1] + ((to[1] - from[1]) * k) / n]), width: 3, kind: lines[best.line].kind, soft: true, out: null, cuts: [{ at: 0, node: a }, { at: n, node: b }] });
  }
  // cut every line at its nodes
  const edges = [];
  for (const line of lines) {
    const last = line.points.length - 1;
    if (line.ring) {
      const cuts = line.cuts.map((c) => ({ at: c.at % last, node: c.node })).sort((a, b) => a.at - b.at).filter((c, i, all) => !i || c.node !== all[i - 1].node);
      if (!cuts.length) continue;
      if (cuts.length === 1) {
        const at = (cuts[0].at + (last >> 1)) % last;
        nodes.push({ x: line.points[at][0], y: line.points[at][1] });
        cuts.push({ at, node: nodes.length - 1 });
        cuts.sort((a, b) => a.at - b.at);
      }
      cuts.forEach((c, i) => {
        const next = cuts[(i + 1) % cuts.length];
        const points = [];
        for (let k = c.at; ; k = (k + 1) % last) {
          points.push(line.points[k]);
          if (k === next.at && points.length > 1) break;
        }
        edges.push({ a: c.node, b: next.node, width: line.width, kind: "ring", points });
      });
      continue;
    }
    for (const end of [0, last]) if (!line.cuts.some((c) => c.at === end)) {
      const [x, y] = line.points[end];
      nodes.push({ x, y, ...(end === last && line.out ? { out: line.out } : {}) });
      line.cuts.push({ at: end, node: nodes.length - 1 });
    }
    line.cuts.sort((a, b) => a.at - b.at);
    for (let i = 1; i < line.cuts.length; i += 1) {
      const [p, q] = [line.cuts[i - 1], line.cuts[i]];
      if (p.node === q.node) continue;
      if (p.at === q.at) {
        // two nodes at the same point of it: the line goes on from the one to the other
        edges.push({ a: p.node, b: q.node, width: line.width, kind: line.kind, soft: true, points: [p, q].map(({ node }) => [nodes[node].x, nodes[node].y]) });
        continue;
      }
      edges.push({ a: p.node, b: q.node, width: line.width, kind: line.kind, soft: line.soft, points: line.points.slice(p.at, q.at + 1) });
    }
  }
  return tidy(nodes, edges, street);
}

// The same place counts once, an edge starts and ends exactly on its nodes, and what hangs on nothing is left out.
// street: whether a car may be there.
function tidy(nodes, edges, street) {
  const seen = new Set();
  let list = edges.filter((e) => {
    const key = `${Math.min(e.a, e.b)}|${Math.max(e.a, e.b)}|${Math.round(e.points.length / 6)}`;
    if (seen.has(key) && e.kind !== "ring") return false;
    seen.add(key);
    return true;
  });
  const degree = () => {
    const count = new Map();
    for (const e of list) for (const n of [e.a, e.b]) count.set(n, (count.get(n) ?? 0) + 1);
    return count;
  };
  // short stubs that lead nowhere
  for (let again = true; again; ) {
    const count = degree();
    const before = list.length;
    list = list.filter((e) => e.kind === "ring" || e.points.length > 5 || [e.a, e.b].every((n) => count.get(n) > 1 || nodes[n].out));
    again = list.length !== before;
  }
  // the biggest part that hangs together
  const group = new Map();
  let best = null;
  for (const e of list) {
    if (group.has(e.a)) continue;
    const part = new Set([e.a]);
    const queue = [e.a];
    for (let k = 0; k < queue.length; k += 1) for (const f of list) for (const [n, m] of [[f.a, f.b], [f.b, f.a]]) if (n === queue[k] && !part.has(m)) {
      part.add(m);
      queue.push(m);
    }
    for (const n of part) group.set(n, part);
    if (!best || part.size > best.size) best = part;
  }
  list = list.filter((e) => best?.has(e.a));
  // a sharp corner is cut only as far as the street is wide
  const curve = (points, reach) => {
    for (let r = reach; r > 0; r -= 1) {
      const line = rounded(points, r);
      if (line.every(([x, y]) => street(x, y))) return line;
    }
    return points;
  };
  const used = [...new Set(list.flatMap((e) => [e.a, e.b]))].sort((a, b) => a - b);
  const index = new Map(used.map((n, i) => [n, i]));
  return {
    nodes: used.map((n) => nodes[n]),
    edges: list.map((e) => {
      const points = e.points.map((p) => [...p]);
      points[0] = [nodes[e.a].x, nodes[e.a].y];
      points[points.length - 1] = [nodes[e.b].x, nodes[e.b].y];
      return { a: index.get(e.a), b: index.get(e.b), width: e.width, kind: e.kind, points: e.kind === "ring" ? points : curve(points, e.soft ? 1 : 3) };
    }),
  };
}
