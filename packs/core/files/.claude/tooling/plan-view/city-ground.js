// Loxper city: the ground. Pure painting of the earth, streets, water, squares, plots and the edge of the world, in every
// environment. Everything is computed from world coordinates and the world's seed, so two pieces of ground painted apart
// always meet without a seam. No DOM, no network. Houses: city-houses.js; trees and street furniture: city-props.js; the
// map: city-map.js.
//
//   paintCityChunk(s, world, cx, cy)       one CHUNK px square of still ground, at (0, 0)
//   paintCityRect(s, world, x, y, w, h)    any piece of it (what paintCityChunk uses)

import { BIOMES, CHUNK, PROPS, SITE, SURFACE, TILE } from "./city-kit.js";
import { mix, OUTLINE, shade } from "./world-art.js";
import { BAYER, BLACK, ICE, NEIGHBOURS, P, blend, blit, block, groundShadow, halo, hash8, hexOf, picture, ramp, ring, slab, smooth, smoothField, stroke, tones } from "./pixel-kit.js";
import { kept, propPicture } from "./city-props.js";
import { signColor } from "./city-houses.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE } = SURFACE;
const biomeOf = (world) => BIOMES[world?.biome] ?? BIOMES.meadow;

const FACTS = new WeakMap();

export function factsOf(world) {
  const known = FACTS.get(world);
  if (known) return known;
  const biome = biomeOf(world);
  const w = Math.max(1, world.tilesW || Math.ceil((world.w || TILE) / TILE));
  const h = Math.max(1, world.tilesH || Math.ceil((world.h || TILE) / TILE));
  const source = world.surface?.length === w * h ? world.surface : new Uint8Array(w * h);
  // The port's world ends in open water, so there its edge is simply the sea.
  const code = Uint8Array.from(source, (c) => (c === EDGE && biome.name === "harbor" ? WATER : c));
  paveStubs(code, w, h);
  const at = (tx, ty) => code[Math.max(0, Math.min(h - 1, ty)) * w + Math.max(0, Math.min(w - 1, tx))];
  // tiles with something else within two tiles: only there the borders need work
  const mixed = new Uint8Array(w * h);
  for (let ty = 0; ty < h; ty += 1)
    for (let tx = 0; tx < w; tx += 1) {
      const own = at(tx, ty);
      for (let dy = -2; dy <= 2 && !mixed[ty * w + tx]; dy += 1) for (let dx = -2; dx <= 2; dx += 1) if (at(tx + dx, ty + dy) !== own) mixed[ty * w + tx] = 1;
    }
  const facts = { biome, w, h, code, at, mixed, seed: (world.seed ?? 0) | 0 };
  facts.depth = distances(facts, (c) => c === WATER || c === BRIDGE, 4);
  facts.inland = distances(facts, (c) => c === EDGE, 9);
  facts.shining = (world.props ?? []).filter((p) => p && POOLS[biome.name]?.[p.kind] && Number.isFinite(p.x) && Number.isFinite(p.y)).map((p) => ({ kind: p.kind, x: p.x, y: p.y, w: PROPS[p.kind].w, h: PROPS[p.kind].h }));
  facts.spans = spansOf(facts);
  facts.squares = areasOf(facts, PLAZA).filter((a) => a.count >= 9);
  facts.parks = areasOf(facts, PARK).filter((a) => a.count >= 24);
  facts.paths = facts.parks.map((park) => footpath(park, facts, world)).filter(Boolean);
  facts.lines = streetLines(world, facts);
  FACTS.set(world, facts);
  return facts;
}

// A few tiles of street between two squares aren't a street: they're paved like the squares' edges, or they'd lie there
// as an oval of asphalt.
function paveStubs(code, w, h) {
  const seen = new Uint8Array(code.length);
  for (let start = 0; start < code.length; start += 1) {
    if (seen[start] || (code[start] !== ROAD && code[start] !== CROSSING)) continue;
    const part = [start];
    seen[start] = 1;
    let square = false;
    let bridge = false;
    for (let k = 0; k < part.length; k += 1) {
      const i = part[k];
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : i, x < w - 1 ? i + 1 : i, i - w, i + w]) {
        if (j < 0 || j >= code.length) continue;
        square ||= code[j] === PLAZA;
        bridge ||= code[j] === BRIDGE;
        if (!seen[j] && (code[j] === ROAD || code[j] === CROSSING)) {
          seen[j] = 1;
          part.push(j);
        }
      }
    }
    if (square && !bridge && part.length <= 34) for (const i of part) code[i] = WALK;
  }
}

// How many tiles (up to `limit`) from the nearest tile that isn't one of these; outside the world counts as inside.
function distances({ w, h, code }, inside, limit) {
  const out = new Uint8Array(w * h).fill(limit);
  let front = [];
  for (let i = 0; i < code.length; i += 1)
    if (!inside(code[i])) {
      out[i] = 0;
      front.push(i);
    }
  for (let d = 1; d < limit; d += 1) {
    const next = [];
    for (const i of front) {
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || out[ny * w + nx] <= d) continue;
        out[ny * w + nx] = d;
        next.push(ny * w + nx);
      }
    }
    front = next;
  }
  return out;
}

// Bridges and crossings: which way the traffic goes, and how far across it a tile lies.
function spansOf({ w, h, code, at }) {
  const spans = new Map();
  for (let ty = 0; ty < h; ty += 1)
    for (let tx = 0; tx < w; tx += 1) {
      const kind = code[ty * w + tx];
      if (kind !== BRIDGE && kind !== CROSSING) continue;
      const run = (dx, dy) => {
        let n = 0;
        while (n < 40 && tx + dx * (n + 1) >= 0 && ty + dy * (n + 1) >= 0 && tx + dx * (n + 1) < w && ty + dy * (n + 1) < h && at(tx + dx * (n + 1), ty + dy * (n + 1)) === kind) n += 1;
        return n;
      };
      const [west, east, north, south] = [run(-1, 0), run(1, 0), run(0, -1), run(0, 1)];
      const beyond = (dx, dy, n) => at(tx + dx * (n + 1), ty + dy * (n + 1));
      const roadish = (c) => c === ROAD || c === CROSSING || c === BRIDGE;
      let vertical;
      if (kind === BRIDGE) {
        const wetSides = (beyond(-1, 0, west) === WATER) + (beyond(1, 0, east) === WATER);
        const wetEnds = (beyond(0, -1, north) === WATER) + (beyond(0, 1, south) === WATER);
        vertical = wetSides !== wetEnds ? wetSides > wetEnds : north + south >= west + east;
      } else {
        const alongY = roadish(beyond(0, -1, north)) + roadish(beyond(0, 1, south));
        const alongX = roadish(beyond(-1, 0, west)) + roadish(beyond(1, 0, east));
        vertical = alongY !== alongX ? alongY > alongX : west + east >= north + south;
      }
      spans.set(ty * w + tx, vertical ? { vertical, from: (tx - west) * TILE, size: (west + east + 1) * TILE } : { vertical, from: (ty - north) * TILE, size: (north + south + 1) * TILE });
    }
  return spans;
}

// Connected areas of one surface: their box, middle and size (squares get a pattern around their middle).
function areasOf({ w, h, code }, kind) {
  const seen = new Uint8Array(w * h);
  const areas = [];
  for (let start = 0; start < code.length; start += 1) {
    if (code[start] !== kind || seen[start]) continue;
    const area = { x0: w, y0: h, x1: 0, y1: 0, count: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i - x) / w;
      area.count += 1;
      area.x0 = Math.min(area.x0, x);
      area.y0 = Math.min(area.y0, y);
      area.x1 = Math.max(area.x1, x);
      area.y1 = Math.max(area.y1, y);
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (code[j] === kind && !seen[j]) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    area.cx = ((area.x0 + area.x1 + 1) / 2) * TILE;
    area.cy = ((area.y0 + area.y1 + 1) / 2) * TILE;
    areas.push(area);
  }
  return areas;
}

// People walk a loop in every bigger park, and one way in. Where trees stand in the way of it, there's no path.
function footpath(park, facts, world) {
  const [rx, ry] = [((park.x1 - park.x0 + 1) * TILE) / 2, ((park.y1 - park.y0 + 1) * TILE) / 2];
  if (Math.min(rx, ry) < 44) return null;
  const inWay = (world.props ?? []).filter((p) => p && PROPS[p.kind]?.solid).map((p) => ({ x: p.x + PROPS[p.kind].w / 2, y: p.y + PROPS[p.kind].h - 6, r: PROPS[p.kind].w / 5 + 5 })).filter((p) => Math.abs(p.x - park.cx) < rx + 8 && Math.abs(p.y - park.cy) < ry + 8);
  const isPark = ([x, y]) => facts.at(Math.floor(x / TILE), Math.floor(y / TILE)) === PARK;
  const free = ([x, y]) => inWay.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > p.r ** 2);
  let best = null;
  for (const size of [0.62, 0.54, 0.7, 0.46]) for (const lean of [0, 0.4, -0.4]) {
    const loop = [];
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      const r = size * (1 + 0.1 * Math.sin(a * 3 + facts.seed % 7) + lean * 0.2 * Math.sin(a * 2));
      loop.push([park.cx + Math.cos(a) * rx * r, park.cy + Math.sin(a) * ry * r]);
    }
    const bad = loop.filter((p) => !isPark(p) || !free(p)).length;
    if (!best || bad < best.bad) best = { bad, loop };
  }
  if (best.bad > 2) return null;
  // the way in: from the loop straight to the nearest paving
  let way = null;
  for (const from of best.loop) {
    const [dx, dy] = [from[0] - park.cx, from[1] - park.cy];
    const length = Math.hypot(dx, dy) || 1;
    for (let d = 0; d < 90; d += 4) {
      const p = [from[0] + (dx / length) * d, from[1] + (dy / length) * d];
      if (!free(p)) break;
      if (isPark(p)) continue;
      const c = facts.at(Math.floor(p[0] / TILE), Math.floor(p[1] / TILE));
      if ([ROAD, WALK, PLAZA, ALLEY].includes(c) && (!way || d < way.d)) way = { d, points: [from, p] };
      break;
    }
  }
  return { x0: park.x0 * TILE, y0: park.y0 * TILE, w: rx * 2, h: ry * 2, points: [...best.loop, best.loop[0]], way: way?.points ?? [] };
}

// The middle of every street as points one px apart, with the way across (nx, ny) and whether it's free of junctions:
// ruts, rails and centre lines follow it and stop where streets meet.
function streetLines(world, facts) {
  const streets = (world.streets ?? []).filter((st) => Array.isArray(st?.points) && st.points.length > 1);
  const lines = streets.map((st) => {
    let pts = st.points.map((p) => (Array.isArray(p) ? p : [p.x, p.y])).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
    // round the bends as the streets' edges are rounded (corner cutting, ends kept)
    for (let pass = 0; pass < 3 && pts.length > 2; pass += 1) {
      const out = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        if (i > 0) out.push([ax + (bx - ax) * 0.25, ay + (by - ay) * 0.25]);
        if (i + 2 < pts.length) out.push([ax + (bx - ax) * 0.75, ay + (by - ay) * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    const samples = [];
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const length = Math.hypot(bx - ax, by - ay);
      if (!length) continue;
      const ux = (bx - ax) / length;
      const uy = (by - ay) / length;
      for (let k = i ? s % 1 : 0; k < length; k += 1) samples.push({ x: ax + ux * k, y: ay + uy * k, nx: -uy, ny: ux, s: Math.round(s + k), open: true });
      s += length;
    }
    return { name: st.name, width: st.width || 32, samples };
  });
  const paved = (x, y) => {
    const c = facts.at(Math.floor(x / TILE), Math.floor(y / TILE));
    return c === ROAD || c === BRIDGE;
  };
  for (const line of lines) {
    const others = lines.filter((other) => other !== line);
    for (const p of line.samples) {
      if (!paved(p.x, p.y)) p.open = false;
    }
    // coarse test every 4 px against the other streets' middles
    for (let i = 0; i < line.samples.length; i += 4) {
      const p = line.samples[i];
      let free = true;
      for (const other of others) {
        const reach = (other.width / 2 + 14) ** 2;
        for (let k = 0; k < other.samples.length && free; k += 12) if ((other.samples[k].x - p.x) ** 2 + (other.samples[k].y - p.y) ** 2 < reach) free = false;
        if (!free) break;
      }
      if (!free) for (let k = i; k < Math.min(i + 4, line.samples.length); k += 1) line.samples[k].open = false;
    }
  }
  return lines;
}

// ---------------------------------------------------------------- which surface a pixel belongs to

// Borders are drawn by weighing the 5×5 tiles around a pixel with a soft bell. Along a straight street the border stays
// exactly on the tile's edge; corners become round and a staircase of tiles becomes a bend.
const REACH = 1.6;
const BELL = Array.from({ length: TILE }, (_, i) => {
  const f = (i + 0.5) / TILE - 0.5;
  const row = [-2, -1, 0, 1, 2].map((k) => {
    const d = Math.abs(k - f) / REACH;
    return d < 0.5 ? 0.75 - d * d : d < 1.5 ? 0.5 * (1.5 - d) ** 2 : 0;
  });
  const sum = row.reduce((total, value) => total + value, 0);
  return row.map((value) => value / sum);
});
// The same with a small reach, for narrow things: a trodden path, a workshop's plot.
const TIGHT = Array.from({ length: TILE }, (_, i) => {
  const f = (i + 0.5) / TILE;
  return [0, 0.5 * (1 - f) ** 2, 0.5 + f - f * f, 0.5 * f * f, 0];
});
// How much the borders of a surface wander (natural banks and trodden paths; a quay is straight).
const WANDER = {
  meadow: { road: 0.2, [WATER]: 0.34, [PARK]: 0.12, [LOT]: 0.3, [ALLEY]: 0.34, [EDGE]: 0.4 },
  sand: { road: 0.26, [WATER]: 0.2, [PARK]: 0.4, [LOT]: 0.3, [ALLEY]: 0.4, [EDGE]: 0.4 },
  snow: { road: 0.24, [WATER]: 0.3, [PARK]: 0.3, [LOT]: 0.34, [ALLEY]: 0.4, [EDGE]: 0.4 },
  neon: { road: 0, [WATER]: 0, [PARK]: 0, [LOT]: 0, [ALLEY]: 0, [EDGE]: 0 },
  rust: { road: 0.08, [WATER]: 0.14, [PARK]: 0.4, [LOT]: 0.24, [ALLEY]: 0.34, [EDGE]: 0.4 },
  harbor: { road: 0, [WATER]: 0, [PARK]: 0.06, [LOT]: 0, [ALLEY]: 0.1, [EDGE]: 0 },
  orbit: { road: 0, [WATER]: 0.3, [PARK]: 0, [LOT]: 0, [ALLEY]: 0.2, [EDGE]: 0.4 },
};
export const wide = new Float64Array(16);
const tight = new Float64Array(16);

export function classAt(facts, x, y, wander = null) {
  const { w, h, code, mixed, biome } = facts;
  let tx = Math.floor(x / TILE);
  let ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) {
    tx = Math.max(0, Math.min(w - 1, tx));
    ty = Math.max(0, Math.min(h - 1, ty));
    return code[ty * w + tx];
  }
  const own = code[ty * w + tx];
  // a bridge and the site's concrete are built: their edges stay straight
  if (!mixed[ty * w + tx] || own === SLAB || own === BRIDGE) return own;
  const bx = BELL[x - tx * TILE];
  const by = BELL[y - ty * TILE];
  const cx = TIGHT[x - tx * TILE];
  const cy = TIGHT[y - ty * TILE];
  wide.fill(0);
  tight.fill(0);
  for (let dy = 0; dy < 5; dy += 1) {
    const yy = Math.max(0, Math.min(h - 1, ty + dy - 2)) * w;
    for (let dx = 0; dx < 5; dx += 1) {
      const c = code[yy + Math.max(0, Math.min(w - 1, tx + dx - 2))];
      wide[c] += bx[dx] * by[dy];
      tight[c] += cx[dx] * cy[dy];
    }
  }
  const drift = (wander ?? smooth(x, y, 11, facts.seed + 23)) - 0.5;
  const soft = WANDER[biome.name];
  // streets first, then what's paved beside them, then nature (the concrete's share goes to nobody)
  const half = (1 - wide[SLAB]) / 2;
  const road = wide[ROAD] + wide[CROSSING] + wide[BRIDGE];
  const paved = wide[WALK] + wide[PLAZA];
  if (road + (paved > 0.04 ? 0 : drift * soft.road) >= half) return own === CROSSING ? own : ROAD;
  if (paved > 0 && road + paved >= half) return tight[PLAZA] > tight[WALK] || (!tight[WALK] && wide[PLAZA] > wide[WALK]) ? PLAZA : WALK;
  if (tight[LOT] + drift * soft[LOT] * 0.5 >= 0.5) return LOT;
  if (tight[ALLEY] + drift * soft[ALLEY] >= 0.5) return ALLEY;
  const land = wide[GROUND] + wide[LOT] + wide[ALLEY];
  let best = GROUND;
  let most = land;
  for (const c of [PARK, WATER, EDGE]) {
    if (!wide[c]) continue;
    const value = wide[c] + drift * soft[c];
    if (value > most) {
      most = value;
      best = c;
    }
  }
  return best;
}

// The classes of a whole box (with a margin, so edges can look around).
function classField(facts, x0, y0, w, h, wander) {
  const out = new Uint8Array(w * h);
  for (let ty = Math.floor(y0 / TILE); ty * TILE < y0 + h; ty += 1)
    for (let tx = Math.floor(x0 / TILE); tx * TILE < x0 + w; tx += 1) {
      const fromX = Math.max(tx * TILE, x0);
      const toX = Math.min((tx + 1) * TILE, x0 + w);
      const fromY = Math.max(ty * TILE, y0);
      const toY = Math.min((ty + 1) * TILE, y0 + h);
      const inside = tx >= 0 && ty >= 0 && tx < facts.w && ty < facts.h;
      if (!inside || !facts.mixed[ty * facts.w + tx]) {
        const c = facts.at(tx, ty);
        for (let y = fromY; y < toY; y += 1) out.fill(c, (y - y0) * w + fromX - x0, (y - y0) * w + toX - x0);
        continue;
      }
      for (let y = fromY; y < toY; y += 1)
        for (let x = fromX; x < toX; x += 1) {
          const i = (y - y0) * w + x - x0;
          out[i] = classAt(facts, x, y, wander[i]);
        }
    }
  return out;
}

// ---------------------------------------------------------------- what each surface looks like, per environment

// Four or more tones, picked by a value 0-1 with the ordered pattern blurring the step between two of them.
const tone = (list, value, q, spread = 0.5) => list[Math.max(0, Math.min(list.length - 1, Math.floor(value * list.length + (q / 15 - 0.5) * spread)))];

// Every painter: (x, y, v, n, r, q) → a packed colour. x, y: world px · v: slow noise (big patches) · n: quick noise
// (a stone's size) · r: a hash 0-255 per pixel · q: the ordered pattern 0-15. `at` is the square's middle, for plazas.
function surfacesOf(facts) {
  const b = facts.biome;
  const seed = facts.seed;
  const [g0, g1, g2, g3] = b.ground;
  const [p0, p1, p2, p3] = b.park;
  const [r0, r1, r2] = b.road;
  const [w0, w1, w2] = b.walk;
  const [z0, z1, z2] = b.plaza;
  const [d0, d1] = b.dirt;
  // stones in a bond: the joint, or one of a few tones per stone
  const paving = (stoneW, stoneH, shift, list, joint, salt) => {
    const stones = list.map(P);
    const gap = P(joint);
    return (x, y) => {
      const id = slab(x, y, stoneW, stoneH, shift, seed + salt);
      return id < 0 ? gap : stones[id % stones.length];
    };
  };
  const speckled = (list, dark, light, few = 6) => {
    const t = tones(...list);
    const dk = P(dark);
    const lt = P(light);
    return (x, y, v, n, r, q) => (r < few ? dk : r > 255 - few ? lt : tone(t, v * 0.72 + n * 0.28, q));
  };
  const lawn = (stripe, list, dark, light) => {
    const t = tones(...list);
    const dk = P(dark);
    const lt = P(light);
    return (x, y, v, n, r, q) => {
      if (r < 5) return dk;
      if (r > 251) return lt;
      const band = Math.floor((x + y * 0.5) / stripe) & 1;
      return tone(t, (band ? 0.36 : 0.62) + (v - 0.5) * 0.24, q, 0.7);
    };
  };

  switch (b.name) {
    case "sand": {
      const dune = tones(mix(g2, g0, 0.55), g1, g0, g0, mix(g0, g3, 0.5));
      const crest = P(mix(g0, g3, 0.7));
      const trough = P(mix(g0, g2, 0.42));
      const rut = tones(r1, mix(r0, r1, 0.5), r0, mix(r0, "#ffffff", 0.07));
      const chip = P(mix(r0, r2, 0.35));
      const flags = paving(13, 9, 6, [w0, w1, mix(w0, "#ffffff", 0.08), mix(w1, w0, 0.5)], mix(w2, w1, 0.35), 3);
      const court = paving(12, 12, 0, [z0, z1, mix(z0, "#ffffff", 0.1)], mix(z2, z1, 0.5), 5);
      const [teal, clay, cream] = tones(mix(b.roof[0], z0, 0.18), mix(b.roof2[0], z0, 0.2), mix(z0, "#ffffff", 0.35));
      const mat = tones(mix(d0, d1, 0.5), d0, mix(d0, "#ffffff", 0.08));
      return {
        // wind ripples run across the open sand, in patches
        ground: (x, y, v, n, r, q) => {
          const wave = Math.sin(y * 0.62 + Math.sin(x * 0.045 + v * 7) * 2.6 + n * 1.4);
          if (v > 0.44) {
            if (wave > 0.9) return crest;
            if (wave < -0.93) return trough;
          }
          return r < 3 ? trough : tone(dune, v * 0.8 + n * 0.2, q);
        },
        road: (x, y, v, n, r, q) => (r < 5 ? chip : tone(rut, n * 0.6 + v * 0.4, q)),
        walk: (x, y, v, n) => (n > 0.8 ? dune[2] : flags(x, y)),
        plaza: (x, y, v, n, r, q, at) => {
          const dx = Math.abs(x + 0.5 - at.cx);
          const dy = Math.abs(y + 0.5 - at.cy);
          const star = Math.min(Math.max(dx, dy), (dx + dy) * 0.7071);
          if (star < 62 && star >= 58) return teal;
          if (star < 56 && star >= 54) return cream;
          if (star < 54 && star >= 49) return (Math.floor(x / 5) + Math.floor(y / 5)) & 1 ? clay : teal;
          if (star < 49 && star >= 47) return cream;
          // a small diamond at every fourth corner of the tiles
          const mx = ((x % 24) + 24) % 24;
          const my = ((y % 24) + 24) % 24;
          if (star > 62 && Math.abs(mx - 11) + Math.abs(my - 11) < 3) return r & 1 ? teal : clay;
          return court(x, y);
        },
        park: speckled([mix(p2, p0, 0.5), p1, p0, mix(p0, p3, 0.4)], p2, p3, 9),
        lot: (x, y, v, n, r, q) => (r < 4 ? chip : tone(mat, n * 0.7 + v * 0.3, q)),
        alley: (x, y, v, n, r, q) => (r < 6 ? chip : tone(mat, n * 0.5 + v * 0.3, q)),
      };
    }
    case "snow": {
      const field = tones(mix(g2, g1, 0.5), g1, g0, g0, mix(g0, g3, 0.6), g3);
      const cold = P(g2);
      const shine = P("#ffffff");
      const setts = paving(7, 5, 3, [r0, r0, mix(r0, r1, 0.6), mix(r0, "#ffffff", 0.09)], mix(r1, r2, 0.2), 1);
      const drift = tones(mix(r0, g0, 0.28), mix(r0, g0, 0.42), mix(r0, g0, 0.55));
      const flags = paving(12, 8, 6, [w0, w1, mix(w0, "#ffffff", 0.14)], mix(w2, w1, 0.45), 3);
      const court = paving(10, 10, 5, [z0, z1, mix(z0, "#ffffff", 0.22)], mix(z2, z1, 0.35), 5);
      const ring = P(mix(b.accent, z1, 0.55));
      const trod = tones(d1, d0, mix(d0, g1, 0.5), mix(d0, g1, 0.8));
      const clod = P(mix(d1, "#6b5a4a", 0.32));
      const lawnSnow = tones(p2, p1, p0, p0, p3);
      return {
        ground: (x, y, v, n, r, q) => (r === 0 ? shine : r < 3 ? cold : tone(field, v * 0.75 + n * 0.25, q, 0.8)),
        // cleared cobbles; the snow stays where nobody drives
        road: (x, y, v, n, r, q) => (n * 0.6 + v * 0.4 > 0.63 ? tone(drift, (n * 0.6 + v * 0.4 - 0.63) * 4, q, 0.8) : setts(x, y)),
        walk: (x, y, v, n, r, q) => (n > 0.7 ? tone(drift, (n - 0.7) * 5, q, 0.8) : flags(x, y)),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if ((far > 50 && far < 53) || (far > 56 && far < 57.5)) return ring;
          if (n * 0.5 + v * 0.5 > 0.66) return tone(drift, (n * 0.5 + v * 0.5 - 0.66) * 5, q, 0.8);
          return court(x, y);
        },
        park: (x, y, v, n, r, q) => (r === 0 ? shine : r < 4 ? lawnSnow[0] : tone(lawnSnow, v * 0.7 + n * 0.3, q, 0.8)),
        lot: (x, y, v, n, r, q) => (r < 7 ? clod : tone(trod, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 5 ? clod : tone(trod, n * 0.6 + v * 0.5, q)),
      };
    }
    case "neon": {
      const plates = tones(g2, mix(g2, g0, 0.5), g0, g1);
      const seam = P(mix(g2, "#000000", 0.25));
      const lip = P(mix(g1, g3, 0.45));
      // damp asphalt takes the blue of the night, or it looks brown beside all this violet
      const damp = mix(r0, "#262a5c", 0.5);
      const asphalt = tones(mix(damp, "#000000", 0.18), damp, damp, mix(damp, r1, 0.5));
      const grit = P(mix(damp, "#ffffff", 0.11));
      const flags = paving(16, 16, 0, [w0, w0, w1, mix(w0, w2, 0.35)], mix(w2, w0, 0.25), 3);
      const court = tones(z2, mix(z0, z2, 0.45), z0, z1);
      const line = P(mix(z0, b.accent, 0.3));
      const glowA = P(mix(b.accent, z0, 0.15));
      const glowB = P(mix(b.sign, z0, 0.15));
      const haloA = P(mix(b.accent, z0, 0.72));
      const haloB = P(mix(b.sign, z0, 0.72));
      const deck = tones(mix(d1, "#000000", 0.12), d1, d0, mix(d0, w0, 0.3));
      const moss = lawn(10, [p2, p0, p1], p2, p3);
      return {
        // concrete slabs, damp and dark
        ground: (x, y, v, n, r, q) => {
          const mx = ((x % 32) + 32) % 32;
          const my = ((y % 32) + 32) % 32;
          if (mx === 31 || my === 31) return seam;
          if (mx === 0 || my === 0) return lip;
          return tone(plates, v * 0.5 + hash8(Math.floor(x / 32), Math.floor(y / 32), seed + 9) / 700 + n * 0.14, q, 0.7);
        },
        road: (x, y, v, n, r, q) => (r < 5 ? grit : tone(asphalt, v * 0.6 + n * 0.4, q)),
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if (far > 47.5 && far < 49) return glowA;
          if (far > 45 && far < 51.5) return haloA;
          if (far > 60 && far < 61.2) return glowB;
          if (far > 58 && far < 63.5) return haloB;
          const a = (((x + y) % 24) + 24) % 24;
          const c = (((x - y) % 24) + 24) % 24;
          if (!a || !c) return line;
          return tone(court, v * 0.5 + hash8(Math.floor((x + y) / 24), Math.floor((x - y) / 24), seed) / 510, q, 0.3);
        },
        park: moss,
        lot: (x, y, v, n, r) => {
          const mx = ((x % 16) + 16) % 16;
          const my = ((y % 16) + 16) % 16;
          if (mx === 15 || my === 15) return deck[0];
          if ((mx === 2 || mx === 12) && (my === 2 || my === 12)) return deck[3];
          return r < 6 ? deck[0] : hash8(x >> 4, y >> 4, seed) > 110 ? deck[1] : deck[2];
        },
        alley: (x, y, v, n, r, q) => (r < 8 ? grit : tone(asphalt, 0.2 + n * 0.6, q)),
      };
    }
    case "rust": {
      const setts = paving(6, 4, 3, [r0, r1, mix(r0, r1, 0.5), mix(r0, "#000000", 0.1)], mix(r0, "#000000", 0.26), 1);
      const cinder = tones(mix(r0, "#000000", 0.2), r0, r1);
      const flags = paving(9, 6, 4, [w0, w1, mix(w0, w2, 0.3), mix(w0, "#c96a30", 0.18)], mix(w2, "#000000", 0.18), 3);
      const brick = paving(8, 4, 4, [z0, z1, mix(z1, "#a8501e", 0.25), mix(z0, z2, 0.3)], mix(z2, "#000000", 0.12), 5);
      const steel = tones("#565b63", "#6b7079", "#7d838c");
      const slag = tones(mix(d1, "#000000", 0.18), d1, d0, mix(d0, w0, 0.3));
      const yellow = P(mix(b.accent, z2, 0.3));
      const scrub = tones(mix(g2, g0, 0.55), p2, p0, p1);
      const straw = P(p3);
      return {
        ground: speckled([mix(g2, g0, 0.4), mix(g2, g0, 0.7), g1, g0, mix(g0, g3, 0.4)], mix(g2, "#000000", 0.05), mix(g0, g3, 0.8), 4),
        road: (x, y, v, n, r, q) => (n > 0.72 ? tone(cinder, r / 255, q) : setts(x, y)),
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.max(Math.abs(x + 0.5 - at.cx), Math.abs(y + 0.5 - at.cy));
          if (far > 44 && far < 54) {
            if (far < 45 || far > 53) return steel[0];
            // chequer plate
            const k = (((x + (Math.floor(y / 3) & 1 ? 3 : 0)) % 6) + 6) % 6;
            return ((y % 3) + 3) % 3 === 1 && k < 2 ? steel[2] : steel[1];
          }
          if (far > 56 && far < 59) return (Math.floor((x + y) / 6) & 1) ? yellow : steel[0];
          return brick(x, y);
        },
        park: (x, y, v, n, r, q) => (r < 8 ? scrub[1] : r > 249 ? straw : tone(scrub, v * 0.5 + n * 0.55, q, 0.8)),
        lot: (x, y, v, n, r, q) => (r < 10 ? slag[0] : r > 250 ? slag[3] : tone(slag, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 12 ? cinder[0] : tone(slag, n * 0.5 + v * 0.3, q)),
      };
    }
    case "harbor": {
      const quay = tones(mix(g1, g2, 0.4), g1, g0, mix(g0, g3, 0.3));
      const joint = P(mix(g2, g1, 0.25));
      const lip = P(mix(g0, g3, 0.5));
      const asphalt = tones(r1, r0, r0, mix(r0, "#ffffff", 0.06));
      const grit = P(mix(r0, "#ffffff", 0.14));
      const flags = paving(12, 12, 6, [w0, w1, mix(w0, "#ffffff", 0.12)], mix(w2, w1, 0.3), 3);
      const court = paving(16, 8, 8, [z0, z1, mix(z0, "#ffffff", 0.12)], mix(z2, z1, 0.45), 5);
      const navy = P(mix(b.roof[0], z1, 0.15));
      const pale = P(mix(z0, "#ffffff", 0.55));
      const amber = tones(mix(b.accent, z1, 0.2), mix(b.accent, "#ffffff", 0.45));
      const plank = tones(mix(d1, "#000000", 0.12), d1, d0, mix(d0, "#ffffff", 0.1));
      return {
        // poured quay concrete in long bays
        ground: (x, y, v, n, r, q) => {
          const mx = ((x % 48) + 48) % 48;
          const my = ((y % 32) + 32) % 32;
          if (mx === 47 || my === 31) return joint;
          if (mx === 0 || my === 0) return lip;
          return r < 4 ? joint : tone(quay, v * 0.62 + hash8(Math.floor(x / 48), Math.floor(y / 32), seed + 9) / 900 + n * 0.12, q, 0.7);
        },
        road: (x, y, v, n, r, q) => (r < 5 ? grit : tone(asphalt, v * 0.6 + n * 0.4, q)),
        walk: (x, y) => flags(x, y),
        // a compass rose in the middle of the square
        plaza: (x, y, v, n, r, q, at) => {
          const dx = x + 0.5 - at.cx;
          const dy = y + 0.5 - at.cy;
          const ax = Math.abs(dx);
          const ay = Math.abs(dy);
          const far = Math.hypot(dx, dy);
          if (far < 64) {
            if (far > 60) return navy;
            const long = Math.min(ax, ay) * 5.2 + Math.max(ax, ay) < 58;
            const u = (ax + ay) * 0.7071;
            const k = Math.abs(ax - ay) * 0.7071;
            if (long) return (ax > ay ? dx * dy > 0 : dx * dy < 0) ? navy : pale;
            if (u + k * 4.2 < 44) return k < 0.8 ? pale : amber[ax > ay ? 0 : 1];
            if (far > 57) return pale;
          }
          return court(x, y);
        },
        park: lawn(9, [p2, p0, p1, mix(p1, p3, 0.35)], p2, p3),
        lot: (x, y, v, n, r) => {
          // timber decking
          const my = ((y % 6) + 6) % 6;
          const row = Math.floor(y / 6);
          const mx = (((x + hash8(row, 0, seed) * 3) % 40) + 40) % 40;
          if (my === 5 || mx === 39) return plank[0];
          return r < 7 ? plank[0] : plank[1 + (hash8(row, Math.floor((x + hash8(row, 0, seed) * 3) / 40), seed) % 3)];
        },
        alley: (x, y, v, n, r, q) => (r < 8 ? joint : tone(quay, 0.12 + n * 0.5, q)),
      };
    }
    case "orbit": {
      const dust = tones(mix(g2, g1, 0.45), g1, g0, g0, mix(g0, g3, 0.35));
      const dim = P(g2);
      const lit = P(g3);
      const metal = tones(mix(r0, "#000000", 0.14), r0, r1);
      const panel = (sizeX, sizeY, list, gap, shine) => {
        const t = list.map(P);
        const j = P(gap);
        const l = P(shine);
        return (x, y) => {
          const mx = ((x % sizeX) + sizeX) % sizeX;
          const my = ((y % sizeY) + sizeY) % sizeY;
          if (mx === sizeX - 1 || my === sizeY - 1) return j;
          if (mx === 0 || my === 0) return l;
          return t[hash8(Math.floor(x / sizeX), Math.floor(y / sizeY), seed) % t.length];
        };
      };
      const walkway = panel(16, 16, [w0, w0, w1], w2, mix(w0, "#ffffff", 0.35));
      const lotPlate = panel(16, 16, [mix(d0, w2, 0.45), mix(d1, w2, 0.45), mix(d0, w1, 0.4)], mix(d1, "#000000", 0.25), mix(d0, w0, 0.45));
      const white = tones(z0, z1, mix(z0, "#ffffff", 0.3));
      const seam = P(z2);
      const blue = P(b.trim);
      const orange = P(b.accent);
      const film = P(mix(r0, g1, 0.35));
      const garden = lawn(8, [p2, p0, p1], p2, p3);
      return {
        ground: (x, y, v, n, r, q) => (r < 3 ? dim : r > 253 ? lit : tone(dust, v * 0.7 + n * 0.3, q, 0.8)),
        // floor plates, two tiles long, with a dusty film
        road: (x, y, v, n, r, q) => {
          const mx = ((x % 32) + 32) % 32;
          const my = ((y % 32) + 32) % 32;
          if (mx === 31 || my === 31) return metal[0];
          if (n > 0.74 && q < 8) return film;
          return (Math.floor(x / 32) + Math.floor(y / 32)) & 1 ? metal[1] : metal[2];
        },
        walk: (x, y) => walkway(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const dx = x + 0.5 - at.cx;
          const dy = y + 0.5 - at.cy;
          const far = Math.hypot(dx, dy);
          if (far > 52 && far < 56) return blue;
          if (far > 58 && far < 60) return Math.floor((Math.atan2(dy, dx) / Math.PI) * 24 + 48) & 1 ? orange : white[2];
          // hexagon tiles
          const row = Math.floor(y / 12);
          const xx = x + (row & 1 ? 7 : 0);
          const col = Math.floor(xx / 14);
          const mx = xx - col * 14;
          const my = y - row * 12;
          if (mx === 0 || (my < 3 && Math.abs(mx - 7) >= my * 2 + 1 && Math.abs(mx - 7) <= my * 2 + 3)) return seam;
          return white[hash8(col, row, seed) % 5 > 3 ? 1 : hash8(col, row, seed) % 7 ? 0 : 2];
        },
        park: garden,
        lot: (x, y, v, n, r) => (r < 4 ? dim : lotPlate(x, y)),
        alley: (x, y, v, n, r, q) => (r < 12 ? dim : tone(dust, 0.02 + n * 0.45, q)),
      };
    }
    default: {
      // meadow
      const grass = tones(mix(g2, g0, 0.4), g0, g0, g1, g1, mix(g1, g3, 0.28));
      const dark = P(mix(g2, g0, 0.25));
      const light = P(mix(g1, g3, 0.5));
      const cobbles = paving(6, 5, 3, [r0, r0, mix(r0, r1, 0.6), mix(r0, "#ffffff", 0.08), r1], mix(r1, r2, 0.2), 1);
      const worn = tones(r1, mix(r0, r1, 0.6), mix(r0, r1, 0.3), r0);
      const flags = paving(11, 8, 5, [w0, w1, mix(w0, "#ffffff", 0.14), mix(w1, w2, 0.12)], mix(w2, w1, 0.25), 3);
      const court = paving(9, 7, 4, [z0, z1, mix(z0, "#ffffff", 0.13), mix(z1, z2, 0.14)], mix(z2, z1, 0.3), 5);
      const band = paving(5, 5, 2, [mix(z2, z1, 0.3), mix(z2, z1, 0.15), mix(z2, "#7a5a48", 0.25)], mix(z2, "#000000", 0.15), 7);
      const soil = tones(mix(d1, "#000000", 0.1), d1, d0, mix(d0, w0, 0.35));
      const rutted = P(mix(r1, r2, 0.4));
      return {
        ground: (x, y, v, n, r, q) => (r < 3 ? dark : r > 253 ? light : tone(grass, v * 0.75 + n * 0.25, q, 0.9)),
        // cobbles, trodden down to earth in places
        road: (x, y, v, n, r, q) => (n * 0.6 + v * 0.4 > 0.6 ? (r < 4 ? rutted : tone(worn, n * 0.5 + v * 0.5, q)) : cobbles(x, y)),
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if ((far > 42 && far < 48) || (far > 74 && far < 78)) return band(x, y);
          if (far > 48 && far < 74) {
            const spoke = Math.abs(((Math.atan2(y + 0.5 - at.cy, x + 0.5 - at.cx) / Math.PI) * 8 + 16.5) % 2 - 1);
            if (spoke > 0.9) return band(x, y);
          }
          return court(x, y);
        },
        park: lawn(13, [p2, p0, p1, mix(p1, p3, 0.25)], p2, p3),
        lot: (x, y, v, n, r, q) => (r < 7 ? soil[0] : r > 250 ? soil[3] : tone(soil, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 8 ? soil[0] : tone(soil, 0.1 + n * 0.55 + v * 0.3, q)),
      };
    }
  }
}

// The site's floor: poured concrete (steel at night, sandstone in the desert), and its warning lines.
const SITE_FLOOR = {
  meadow: ["#aba79c", "#a29e93", "#8a867b", "#e8c24a"],
  sand: ["#cdb78d", "#c4ad82", "#a68e64", "#c8663a"],
  snow: ["#b1bac8", "#a7b1c0", "#8d98a9", "#d9823a"],
  neon: ["#363c50", "#313749", "#242838", "#ffcf4d"],
  rust: ["#75695e", "#6c6156", "#534a41", "#ffcf4d"],
  harbor: ["#a4adae", "#9ba4a6", "#7f898c", "#ff9a1a"],
  orbit: ["#a3a8b6", "#9a9fae", "#7f8494", "#f08a3c"],
};
// Kerbs: [stone, its light, its shaded face]. Banks: how a shore looks from the water: height, [face, its shade, cap], kind.
const KERB = {
  meadow: ["#bfae92", "#ddceb2", "#85745a"], sand: ["#c9a86c", "#e8cf9c", "#96733f"], snow: ["#dfe6ef", "#ffffff", "#8996aa"], neon: ["#5a5290", "#7a70b8", "#1c1832"],
  rust: ["#8a7a68", "#a89683", "#33241a"], harbor: ["#c6cecd", "#e6ecea", "#4c555e"], orbit: ["#d5d9e4", "#ffffff", "#343845"],
};
const BANK = {
  meadow: { h: 5, face: ["#8c6a3c", "#6b4e2a", "#a8834e"], kind: "earth" },
  sand: { h: 6, face: ["#c09a62", "#9a7646", "#e0c08a"], kind: "steps" },
  snow: { h: 4, face: ["#a9bcd2", "#8298b2", "#ffffff"], kind: "ice" },
  neon: { h: 8, face: ["#3a3560", "#28243f", "#6a609c"], kind: "wall" },
  rust: { h: 7, face: ["#6d3c1e", "#4a2812", "#8f5630"], kind: "piles" },
  harbor: { h: 9, face: ["#8b9698", "#6b757a", "#c3cbca"], kind: "quay" },
  orbit: { h: 5, face: ["#6a6e7e", "#474a5a", "#a9adba"], kind: "earth" },
};
const BRIDGE_LOOK = {
  meadow: { deck: ["#a87a4a", "#9a6e40", "#7a5430"], rail: ["#8a5a30", "#b98550", "#5f3c1e"], board: 5 },
  sand: { deck: ["#dcc090", "#d0b280", "#b0905c"], rail: ["#cfa768", "#f0d8a4", "#9a7440"], board: 10 },
  snow: { deck: ["#8f6a48", "#83603f", "#64462c"], rail: ["#6e4a2c", "#ffffff", "#4a3018"], board: 5 },
  neon: { deck: ["#34314e", "#302c48", "#232036"], rail: ["#4a4478", "#6ff0dc", "#231f3a"], board: 16 },
  rust: { deck: ["#5c4634", "#544030", "#3c2c20"], rail: ["#6b7079", "#9aa0a8", "#3a3f47"], board: 6 },
  harbor: { deck: ["#7f888e", "#778086", "#5c656c"], rail: ["#c8402e", "#ff8a6a", "#8a2a1e"], board: 8 },
  orbit: { deck: ["#c3c7d2", "#b8bcc8", "#8a8e9c"], rail: ["#e8ebf2", "#ffffff", "#8a8e9c"], board: 16 },
};

// ---------------------------------------------------------------- small flat things on the ground

// ASCII pictures: "." is nothing, every other character a colour of that environment's list. Shared letters:
// k outline-dark, d ground dark, l ground light. Each environment has what lies around there.
const DECALS = {
  meadow: {
    colors: { r: "#e2443f", y: "#ffcf4d", w: "#fff6dc", v: "#b9a7d9", s: "#9aa0a8", t: "#c9ced4", b: "#b5742f", g: "#3a6f2c", h: "#8cc665" },
    ground: [
      ["l..l", ".ll.", ".d.."],
      ["..l..", "l.l.l", ".lll.", "..d.."],
      [".w...", "wyw.w", ".w.wy", ".g..g"],
      ["r..r.", "g.rg.", "..g.."],
      [".ts.", "tsss", "dddd"],
      ["h.h.h", ".hgh.", "hghgh", "..d.."],
      [".rw.", "rrwr", ".ww.", ".dd."],
      ["l.l....", ".d..l.l", ".....d."],
    ],
    park: [["y.y", ".g."], [".w.", "wyw", ".w."], ["v.v.v", "gvgvg", ".g.g."], ["r.y.r", ".g.g.", "g...."], ["l..l", ".dd."]],
    lot: [["bbb", ".d."], ["b....", ".bb..", "...bb"], [".ts", "ddd"], ["b.b", ".b."]],
  },
  sand: {
    colors: { s: "#a8875a", t: "#f4dfb0", w: "#f8ecd0", c: "#5f8f4a", e: "#3f6b34", b: "#8f6a3c", o: "#c8663a", p: "#e08fa0" },
    ground: [
      [".tt.", "tsss", ".ddd"],
      ["ts..", "dd.ts", "...dd"],
      [".www...", "wkwkw..", ".wwwwww", "..w.w.w"],
      ["b..b.b", ".bb.b.", "..bb..", "..dd.."],
      ["..p..", "c.c..", "ecc.c", ".eccc", "..ee.", ".dddd"],
      ["llll....", "...dllll", "......dd"],
      [".oo.", "o.do", ".dd."],
      ["d..d..", ".dd.dd", "..d..."],
    ],
    park: [["l.l.l", ".ccc.", "..e.."], ["c.c", ".e."], [".p.", "pcp", ".e."], ["ll..ll", ".d...d"]],
    lot: [["b...", ".bb.", "...b"], [".ts", "ddd"], ["o.o", ".d."]],
  },
  snow: {
    colors: { w: "#ffffff", s: "#8b95a5", t: "#b3bccb", b: "#6e5640", e: "#a9bbd0", r: "#c0392f", g: "#5f7d6a" },
    ground: [
      ["..www...", ".wwwwww.", "wwwwwwww", ".eeeeee."],
      ["ww....", "wwwww.", ".eeee."],
      ["e.e....", ".......", "...e.e.", ".......", "......e"],
      [".ww.", "wwts", "tsss", ".ee."],
      ["b..b", ".bb.", ".e.."],
      ["b.b.b", ".b.b.", "..e.."],
      ["r.r", ".g.", ".e."],
      ["ee.....", "...ee..", "......e"],
    ],
    park: [["..ww..", "wwwwww", ".eeee."], ["b.b", ".b."], ["r.r", ".g."], ["w.w", ".e."]],
    lot: [["b..", ".bb"], ["bbb.", ".bbb"], ["ee..", ".eee"], [".ts", "eee"]],
  },
  neon: {
    colors: { c: "#6ff0dc", m: "#2a8f88", p: "#ff5fa2", q: "#8f2f62", y: "#ffe07a", s: "#5b5290", n: "#14102a", w: "#b9a7d9", v: "#8b55c9" },
    ground: [
      [".c.", "mcm", "mcm", ".n."],
      ["nnnnnnnn", "ns.ns.ns", "ns.ns.ns", "nnnnnnnn"],
      ["n....nn", ".nnnn..", "......c"],
      [".y.", "y.y"],
      ["s.w.", ".n.s"],
      ["ppp.p", "..p.p", "ppp.p"],
      ["c.....", "m.c...", ".mm.mc"],
      ["..v..", ".vvv.", "v.n.v"],
      ["wwww", "wsn.", "nnnn"],
    ],
    park: [[".c.", "mcm", ".m."], ["p.p", ".q.", ".m."], ["m..m", ".mm."], [".v.v", "vv.v", ".mm."]],
    lot: [["n..n", ".nn."], ["nnnnn", "....c"], ["y.y.y", ".y.y."], ["s.s", ".n."]],
  },
  rust: {
    colors: { a: "#aab1ba", m: "#6b7079", n: "#3a3f47", o: "#c96a30", u: "#8f4a1c", y: "#ffcf4d", b: "#2b1c12", w: "#a08a4a" },
    ground: [
      [".aa.", "am.m", "m..m", ".mm."],
      ["ooooo.", "uooouu", ".uuuu."],
      ["aaaaaaa", "mmmmmmm", "nnnnnnn"],
      [".bbbb...", "bbbbbbb.", ".bbbbbbb", "..bbb..."],
      ["aa", "am", ".n"],
      ["w.w.w", ".w.w.", "..b.."],
      ["n.n.", ".n.n", "n..n"],
      ["oo...", "uoo.a", ".uu.m"],
      ["y.y.y", "bybyb"],
    ],
    park: [["w..w", ".ww.", ".b.."], ["w.w.w", ".www.", "..b.."], ["oo.", "uuo"], ["aa", "mn"]],
    lot: [["aa", "am"], [".bbb.", "bbbbb", ".bbb."], ["oo..", ".uuo"], ["n.n", ".n."]],
  },
  harbor: {
    colors: { r: "#c8a46a", q: "#8f6f3f", w: "#f2f7f8", o: "#ff9a1a", s: "#6b757a", g: "#5f8f56", h: "#8cb878", t: "#4c565c", b: "#2f5fb3", y: "#ffcf4d" },
    ground: [
      [".rrrr.", "rqqqqr", "rq..qr", "rqqqqr", ".rrrr.", "..qq.."],
      ["g.h", ".g."],
      ["h....g", ".gh.g.", "...g.."],
      [".ww.", "wwww", "w.w.", ".s.."],
      ["o.o", ".o.", "ooo", "o.o"],
      ["tttttt.", "ttttttt", ".tttttt"],
      ["w.wwww.w", "wwswwsww", "w.wwww.."],
      ["y.y.y", ".y.y."],
      ["....rr", "rrrr..", ".qqqqq"],
    ],
    park: [["w.w", ".g."], ["y.y.y", "ghghg"], ["l..l", ".dd."], [".w.", "wyw", ".w."]],
    lot: [["r...", ".rrr"], ["ttt", ".tt"], [".ww", "ww."], ["rr.rr", ".qqq."]],
  },
  orbit: {
    colors: { w: "#c3c7d3", n: "#5a5e6c", m: "#6d717e", c: "#8fe3ff", b: "#3d7bd9", v: "#8b6fe0", u: "#5c46a0", o: "#f08a3c" },
    ground: [
      ["..nnnnn...", ".nnnnnnnn.", "nnmmmmmnnw", "nmmmmmmmmw", ".mmmmmmmww", "..wwwwww.."],
      [".nnn.", "nnnnw", "nmmmw", ".www."],
      [".nn.", "nmmw", ".ww."],
      [".ww.", "wwmm", "mmnn", ".nn."],
      ["nn..nn...", "nn..nn...", ".........", "...nn..nn", "...nn..nn"],
      ["..v..", ".vvu.", "vvuuu", ".nnn."],
      ["n.n.n.n.n", ".........", "n.n.n.n.n"],
      ["o......", "ob.....", ".bbbb.b"],
    ],
    park: [["c.c", ".m."], ["v.v", ".u."], ["l..l", ".dd."], ["o.o.o", ".d.d."]],
    lot: [["n.n.n", ".n.n."], [".ww", "mmn"], ["oo", "nn"], ["b....", ".bbbb"]],
  },
};

const decalCache = new Map();
// A list of [dx, dy, packed colour] per picture, centred.
function decalsOf(biome, where) {
  const key = `${biome.name}:${where}`;
  let list = decalCache.get(key);
  if (list) return list;
  const set = DECALS[biome.name];
  const base = where === "park" ? biome.park : where === "lot" ? biome.dirt : biome.ground;
  const colors = { ...set.colors, k: OUTLINE, d: where === "lot" ? shade(base[1], -0.22) : mix(base[2], "#000000", 0.12), l: base[3] ?? base[0] };
  list = set[where].map((rows) => {
    const cells = [];
    const width = Math.max(...rows.map((r) => r.length));
    rows.forEach((row, y) => [...row].forEach((ch, x) => colors[ch] && cells.push([x - (width >> 1), y - (rows.length >> 1), P(colors[ch])])));
    return cells;
  });
  decalCache.set(key, list);
  return list;
}

// ---------------------------------------------------------------- a piece of the ground

const PAD = 12; // px around the piece whose surface is known too: enough for the highest bank
const RAISED = new Uint8Array(16);
RAISED[WALK] = 1;
RAISED[PLAZA] = 1;
const DRIVEN = new Uint8Array(16);
DRIVEN[ROAD] = 1;
DRIVEN[CROSSING] = 1;
DRIVEN[BRIDGE] = 1;
const SOFT = new Uint8Array(16); // earth, grass: no kerb between two of them
for (const c of [GROUND, PARK, LOT, ALLEY, EDGE]) SOFT[c] = 1;

const surfaceCache = new WeakMap();
const surfacesFor = (facts) => {
  let made = surfaceCache.get(facts);
  if (!made) {
    const b = facts.biome;
    const floor = SITE_FLOOR[b.name].map(P);
    const water = b.water;
    made = {
      ...surfacesOf(facts),
      kerb: KERB[b.name].map(P),
      bank: { ...BANK[b.name], colors: BANK[b.name].face.map(P) },
      bridge: { deck: BRIDGE_LOOK[b.name].deck.map(P), rail: BRIDGE_LOOK[b.name].rail.map(P), board: BRIDGE_LOOK[b.name].board },
      floor,
      water: tones(mix(water[0], water[1], 0.42), mix(water[0], water[1], 0.16), water[0], mix(water[0], water[2], 0.55), water[2]),
      foam: P(mix(water[1], "#ffffff", 0.45)),
      glint: P(mix(water[0], water[1], 0.62)),
      glintDeep: P(mix(water[2], water[1], 0.32)),
      wet: P(mix(water[2], "#000000", 0.25)),
      grassEdge: P(mix(b.ground[2], "#000000", 0.08)),
      parkEdge: P(mix(b.park[2], "#000000", 0.12)),
      parkLip: P(mix(b.park[1], b.park[3], 0.55)),
      paint: P({ meadow: "#e6d8bc", sand: "#f1e0b6", snow: "#eef3f9", neon: "#b9b4dc", rust: "#cdb68a", harbor: "#e8edec", orbit: "#c9e9f8" }[b.name]),
      soot: P(mix(b.road[0], "#000000", 0.35)),
      powder: tones(mix(water[0], water[1], 0.5), water[1], "#eaf5fb"),
      neonLine: P(mix(b.accent, "#1c1832", 0.25)),
      floorLight: P(mix(SITE_FLOOR[b.name][0], "#ffffff", 0.07)),
    };
    surfaceCache.set(facts, made);
  }
  return made;
};

export function paintCityChunk(s, world, cx, cy) {
  paintCityRect(s, world, cx * CHUNK, cy * CHUNK, CHUNK, CHUNK);
}

// Any box of the still ground, at (0, 0) of `s`. Everything depends on world coordinates only, so boxes join.
export function paintCityRect(s, world, x0, y0, w, h) {
  const direct = s.data instanceof Uint32Array && s.w === w && s.h === h;
  const out = direct ? s.data : new Uint32Array(w * h);
  const facts = factsOf(world);
  const look = surfacesFor(facts);
  const seed = facts.seed;
  const W = w + PAD * 2;
  const H = h + PAD * 2;
  const quick = smoothField(x0 - PAD, y0 - PAD, W, H, 11, seed + 23);
  const slow = smoothField(x0, y0, w, h, 58, seed + 41);
  const cls = classField(facts, x0 - PAD, y0 - PAD, W, H, quick);

  for (let j = 0; j < h; j += 1) {
    const y = y0 + j;
    let i = (j + PAD) * W + PAD;
    for (let k = 0; k < w; k += 1, i += 1) {
      const x = x0 + k;
      const c = cls[i];
      const v = slow[j * w + k];
      const n = quick[i];
      const r = hash8(x, y, seed);
      const q = BAYER[(y & 3) * 4 + (x & 3)];
      const up = cls[i - W];
      const down = cls[i + W];
      const left = cls[i - 1];
      const right = cls[i + 1];
      let col;
      switch (c) {
        case WATER:
          col = waterPixel(facts, look, cls, i, W, x, y, v, n, r, q);
          break;
        case ROAD:
        case CROSSING:
          col = look.road(x, y, v, n, r, q);
          if (c === CROSSING) col = crossingPixel(facts, look, x, y, r, col);
          if (RAISED[up]) col = look.kerb[2];
          else if (RAISED[cls[i - 2 * W]]) col = blend(col, look.soot, 0.55);
          else if (RAISED[left]) col = blend(col, look.soot, 0.4);
          else if (SOFT[up] || SOFT[left]) col = blend(col, look.soot, q < 9 ? 0.45 : 0.25);
          else if (SOFT[down] || SOFT[right]) col = blend(col, look.soot, q < 5 ? 0.4 : 0.12);
          break;
        case BRIDGE:
          col = bridgePixel(facts, look, x, y, r);
          break;
        case WALK:
        case PLAZA: {
          col = c === WALK ? look.walk(x, y, v, n, r, q) : look.plaza(x, y, v, n, r, q, squareAt(facts, x, y));
          // a kerbstone along the street, a thin edge towards the grass
          const near = DRIVEN[up] || DRIVEN[down] || DRIVEN[left] || DRIVEN[right];
          const next = near ? 0 : DRIVEN[cls[i - 2 * W]] || DRIVEN[cls[i + 2 * W]] || DRIVEN[cls[i - 2]] || DRIVEN[cls[i + 2]];
          if (near || next) {
            const along = DRIVEN[up] || DRIVEN[down] || DRIVEN[cls[i - 2 * W]] || DRIVEN[cls[i + 2 * W]] ? x : y;
            col = ((along % 9) + 9) % 9 === 0 ? blend(look.kerb[0], look.kerb[2], 0.55) : (near ? DRIVEN[down] || DRIVEN[right] : DRIVEN[up] || DRIVEN[cls[i - 2 * W]] || DRIVEN[cls[i - 2]]) ? look.kerb[1] : look.kerb[0];
          } else if (c === PLAZA && (up === WALK || down === WALK || left === WALK || right === WALK)) col = blend(col, look.kerb[2], 0.5);
          else if (SOFT[down] || SOFT[right]) col = blend(col, look.kerb[2], 0.75);
          else if (SOFT[up] || SOFT[left]) col = blend(col, look.kerb[2], 0.35);
          break;
        }
        case PARK:
          col = look.park(x, y, v, n, r, q);
          if (up !== PARK || left !== PARK) col = look.parkLip;
          else if (down !== PARK || right !== PARK) col = look.parkEdge;
          break;
        case SLAB:
          col = sitePixel(facts, look, x, y, v, n, r, q);
          break;
        case LOT:
          col = look.lot(x, y, v, n, r, q);
          if (up !== LOT || left !== LOT) col = blend(col, BLACK, 0.2);
          else if (down !== LOT || right !== LOT) col = blend(col, look.kerb[1], 0.18);
          break;
        case ALLEY:
          col = look.alley(x, y, v, n, r, q);
          if (up !== ALLEY || left !== ALLEY) col = blend(col, BLACK, 0.18);
          break;
        default:
          col = look.ground(x, y, v, n, r, q);
          // the grass hangs a little over what lies lower
          if (c === GROUND && (DRIVEN[up] || DRIVEN[left] || DRIVEN[down] || DRIVEN[right] || up === ALLEY || down === ALLEY || left === ALLEY || right === ALLEY || up === LOT || down === LOT)) col = blend(col, look.grassEdge, q < 10 ? 0.7 : 0.25);
          else if (RAISED[up] || RAISED[left]) col = blend(col, BLACK, 0.28);
          else if (down === WATER) col = blend(col, look.kerb[1], 0.35);
      }
      out[j * w + k] = col;
    }
  }

  const pen = {
    x0, y0, w, h, facts, look, world,
    seed,
    // the surface at a world pixel: from the field when it's near, worked out when it isn't
    at(x, y) {
      const px = x - x0 + PAD;
      const py = y - y0 + PAD;
      return px >= 0 && py >= 0 && px < W && py < H ? cls[py * W + px] : classAt(facts, x, y);
    },
    px(x, y, color) {
      if (x >= x0 && y >= y0 && x < x0 + w && y < y0 + h) out[(y - y0) * w + x - x0] = color;
    },
    wash(x, y, color, amount) {
      if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return;
      const i = (y - y0) * w + x - x0;
      out[i] = blend(out[i], color, amount);
    },
    // the same soft noise the borders wander with, 0-1
    grain: (x, y) => quick[(y - y0 + PAD) * W + x - x0 + PAD],
    // true when a box of world pixels touches this piece
    near: (x, y, bw, bh) => x < x0 + w && y < y0 + h && x + bw > x0 && y + bh > y0,
  };
  paintStreetMarks(pen);
  paintGroundDetails(pen);
  paintPlots(pen);
  paintEdgeOfTheWorld(pen);
  paintShadowsAndLight(pen);

  if (!direct) blit(s, out, w, h, 0, 0);
}


// The square a plaza pixel belongs to (its pattern grows from the middle).
const NOWHERE = { cx: -4000, cy: -4000 };
function squareAt(facts, x, y) {
  let best = NOWHERE;
  let least = Infinity;
  for (const a of facts.squares) {
    if (x < a.x0 * TILE - TILE || y < a.y0 * TILE - TILE || x > (a.x1 + 2) * TILE || y > (a.y1 + 2) * TILE) continue;
    const d = Math.abs(x - a.cx) + Math.abs(y - a.cy);
    if (d < least) {
      least = d;
      best = a;
    }
  }
  return best;
}

// A field with one number per tile, read between the tiles, so nothing it decides shows steps.
function between(facts, field, x, y) {
  const fx = (x + 0.5) / TILE - 0.5;
  const fy = (y + 0.5) / TILE - 0.5;
  const tx = Math.floor(fx);
  const ty = Math.floor(fy);
  const ax = fx - tx;
  const ay = fy - ty;
  const { w, h } = facts;
  const left = tx < 0 ? 0 : tx >= w ? w - 1 : tx;
  const right = tx + 1 < 0 ? 0 : tx + 1 >= w ? w - 1 : tx + 1;
  const top = (ty < 0 ? 0 : ty >= h ? h - 1 : ty) * w;
  const low = (ty + 1 < 0 ? 0 : ty + 1 >= h ? h - 1 : ty + 1) * w;
  return (field[top + left] * (1 - ax) + field[top + right] * ax) * (1 - ay) + (field[low + left] * (1 - ax) + field[low + right] * ax) * ay;
}
// How deep the water is here, 0 at the shore, 1 in the middle of a wide river.
const depthAt = (facts, x, y) => between(facts, facts.depth, x, y) / 3.2;

function waterPixel(facts, look, cls, i, W, x, y, v, n, r, q) {
  const { bank } = look;
  // the shore to the north shows its face, the others only their edge
  let k = 1;
  while (k <= bank.h + 2 && cls[i - k * W] === WATER) k += 1;
  if (k <= bank.h) {
    const above = cls[i - k * W];
    if (above === BRIDGE) return archPixel(look, x, k, r);
    return bankPixel(look, bank, x, y, k, n, r);
  }
  if (k === bank.h + 1) return look.wet;
  const edge = cls[i - 1] !== WATER || cls[i + 1] !== WATER || cls[i + W] !== WATER;
  if (edge) return cls[i + W] !== WATER ? look.wet : blend(look.wet, bank.colors[1], 0.35);
  const nearEdge = k === bank.h + 2 || cls[i - 2] !== WATER || cls[i + 2] !== WATER || cls[i + 2 * W] !== WATER || cls[i - 3] !== WATER || cls[i + 3] !== WATER;
  const deep = depthAt(facts, x, y);
  if (nearEdge && n > 0.36) return k === bank.h + 2 || r > 60 ? look.foam : look.glint;
  // still ripples: short strokes, longer where it's deep
  const row = Math.floor(y / 5);
  const cell = Math.floor((x + hash8(row, 3, facts.seed) * 4) / 34);
  const start = hash8(cell, row, facts.seed + 5);
  const along = x + hash8(row, 3, facts.seed) * 4 - cell * 34 - (start >> 3) * 0.6;
  if (start > 96 && y - row * 5 === (start & 3) && along > 0 && along < 5 + (start & 7)) return deep > 0.62 ? look.glintDeep : look.glint;
  if (start > 200 && y - row * 5 === (start & 3) + 1 && along > 3 && along < 7 + (start & 7)) return deep > 0.62 ? look.water[4] : look.water[3];
  if (facts.biome.name === "snow") return icePixel(facts, look, x, y, v, n, r, q, deep);
  if (facts.biome.name === "rust") {
    // oil on the water: thin bands of colour that follow the noise
    const swirl = Math.sin(v * 26 + n * 5);
    if (v > 0.52 && swirl > 0.86) return blend(look.water[2], OIL[Math.floor(v * 90) % OIL.length], 0.3);
  }
  return tone(look.water, deep * 0.8 + (v - 0.5) * 0.3 + (n - 0.5) * 0.08, q, 0.8);
}
const OIL = tones("#8f6fb0", "#5f8fa8", "#a8a04a", "#b0705a");

// The mountain river is frozen: cracks, scratches of skates, snow blown over it.
function icePixel(facts, look, x, y, v, n, r, q, deep) {
  const crack = Math.abs(smooth(x, y, 37, facts.seed + 77) - 0.5);
  if (crack < 0.011) return ICE[1];
  if (crack < 0.022 && r & 1) return ICE[2];
  if (v * 0.6 + n * 0.4 > 0.7) return tone(look.powder, (v * 0.6 + n * 0.4 - 0.7) * 6, q, 0.9);
  if ((x + y * 3 + (hash8(Math.floor(x / 40), Math.floor(y / 14), facts.seed) & 63)) % 61 === 0 && n > 0.4) return ICE[0];
  return tone(look.water, 0.1 + deep * 0.62 + (v - 0.5) * 0.3, q, 0.9);
}

function bankPixel(look, bank, x, y, k, n, r) {
  const [face, dark, cap] = bank.colors;
  const low = k >= bank.h - 1;
  switch (bank.kind) {
    case "steps": // cut stone, two courses
      if (k === 1) return cap;
      if (k === 4) return dark;
      return ((x + (k > 4 ? 7 : 0)) % 14 + 14) % 14 === 0 ? dark : low ? blend(face, dark, 0.5) : face;
    case "wall": // a canal wall with a line of light
      if (k === 1) return cap;
      if (k === 3) return ((x % 26) + 26) % 26 < 18 ? look.neonLine : dark;
      return ((x % 32) + 32) % 32 === 0 ? dark : k > 5 ? blend(face, dark, 0.6) : face;
    case "piles": // sheet piling
      if (k === 1) return cap;
      return [dark, face, face, cap, face, dark][((x % 6) + 6) % 6] === cap && k > 4 ? face : [dark, face, face, cap, face, dark][((x % 6) + 6) % 6];
    case "quay": {
      if (k <= 2) return k === 1 ? cap : blend(cap, face, 0.5);
      const m = ((x % 48) + 48) % 48;
      // old tyres hang on the wall
      if (m >= 20 && m <= 26 && k >= 3 && k <= 8) {
        const d = Math.hypot(m - 23, (k - 5.5) * 1.15);
        if (d < 3.4 && d > 1.2) return TYRE[d > 2.6 ? 0 : 1];
      }
      return m === 0 ? dark : k > 6 ? blend(face, dark, 0.8) : k > 4 && r < 40 ? dark : face;
    }
    case "ice":
      return k <= 2 ? cap : k === 3 ? face : dark;
    default: // a cut bank of earth, stones in it
      if (k === 1) return cap;
      if (hash8(x >> 1, k >> 1, 5) > 226) return blend(cap, WHITE, 0.25);
      return low ? dark : n > 0.55 ? face : blend(face, dark, 0.4);
  }
}
const WHITE = P("#ffffff");
const TYRE = tones("#16121f", "#2b2b36");

// The side of a bridge above the water: arches in shadow.
function archPixel(look, x, k, r) {
  const { rail, deck } = look.bridge;
  if (k === 1) return rail[2];
  if (k <= 3) return r < 30 ? rail[2] : rail[0];
  const m = Math.abs((((x % 32) + 32) % 32) - 16);
  return m < 11 - (k < 6 ? (6 - k) * 2 : 0) ? look.wet : blend(deck[2], rail[2], 0.5);
}

function crossingPixel(facts, look, x, y, r, col) {
  const span = facts.spans.get(Math.floor(y / TILE) * facts.w + Math.floor(x / TILE));
  if (!span) return col;
  // bars run with the traffic, side by side across the street
  const across = (span.vertical ? x : y) - span.from;
  const along = span.vertical ? y : x;
  const inTile = ((along % TILE) + TILE) % TILE;
  if (across < 2 || across >= span.size - 2 || inTile < 1 || inTile > 14) return col;
  const bar = ((across - 2) % 8 + 8) % 8;
  return bar < 5 ? (r < 34 ? blend(col, look.paint, 0.4) : look.paint) : col;
}

function bridgePixel(facts, look, x, y, r) {
  const span = facts.spans.get(Math.floor(y / TILE) * facts.w + Math.floor(x / TILE));
  const { deck, rail, board } = look.bridge;
  const vertical = span?.vertical ?? true;
  const across = span ? (vertical ? x : y) - span.from : 8;
  const size = span?.size ?? 48;
  const along = vertical ? y : x;
  const post = ((along % 16) + 16) % 16;
  if (vertical) {
    // two rails seen from above, posts every tile
    const edge = Math.min(across, size - 1 - across);
    if (edge < 4) {
      const outer = across < size / 2 ? edge : 3 - edge;
      if (post < 4) return outer === 0 || post === 0 ? rail[1] : outer === 3 || post === 3 ? rail[2] : rail[0];
      return edge === 0 || edge === 3 ? rail[2] : outer === 1 ? rail[1] : rail[0];
    }
    if (across === 4 || across === 5) return blend(deck[1], BLACK, 0.3);
  } else {
    if (across < 6) return across === 0 ? rail[1] : post < 3 ? rail[across > 4 ? 2 : 0] : across === 1 ? rail[0] : across === 5 ? rail[2] : blend(deck[2], BLACK, 0.25);
    if (across < 8) return blend(deck[1], BLACK, 0.25);
    if (across > size - 5) return across === size - 4 ? rail[1] : across === size - 1 ? rail[2] : rail[0];
  }
  const m = ((along % board) + board) % board;
  if (m === board - 1) return deck[2];
  const id = hash8(Math.floor(along / board), board > 9 ? Math.floor(across / 12) : 0, 11);
  if (board > 9 && across % 12 === 11) return deck[2];
  return r < 12 ? deck[2] : deck[id & 1];
}

function sitePixel(facts, look, x, y, v, n, r, q) {
  const [base, alt, joint, warn] = look.floor;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const inside = (dx, dy) => facts.at(tx + dx, ty + dy) === SLAB;
  const ix = x - tx * TILE;
  const iy = y - ty * TILE;
  const edge = Math.min(inside(-1, 0) ? 99 : ix, inside(1, 0) ? 99 : 15 - ix, inside(0, -1) ? 99 : iy, inside(0, 1) ? 99 : 15 - iy);
  if (edge === 0) return blend(joint, BLACK, 0.45);
  if (edge < 5 && edge > 1) return Math.floor((x + y) / 6) & 1 ? (r < 26 ? blend(warn, joint, 0.5) : warn) : TYRE[1];
  const mx = ((x % 48) + 48) % 48;
  const my = ((y % 48) + 48) % 48;
  if (mx === 47 || my === 47) return joint;
  if (mx === 0 || my === 0) return blend(base, WHITE, 0.14);
  if (r < 5) return joint;
  // darker where many feet and wheels went
  return tone([alt, base, base, look.floorLight], v * 0.7 + n * 0.3, q, 0.7);
}

// ---------------------------------------------------------------- what lies on the ground (drawn over it, by world px)

// Walks the cells of a grid that can reach this piece: fn(x, y, a, b) with a point inside the cell and two hashes.
function cells(pen, size, reach, salt, fn) {
  const gx0 = Math.floor((pen.x0 - reach) / size);
  const gx1 = Math.floor((pen.x0 + pen.w + reach) / size);
  const gy0 = Math.floor((pen.y0 - reach) / size);
  const gy1 = Math.floor((pen.y0 + pen.h + reach) / size);
  for (let gy = gy0; gy <= gy1; gy += 1)
    for (let gx = gx0; gx <= gx1; gx += 1) {
      const a = hash8(gx, gy, pen.seed + salt);
      const b = hash8(gy, gx, pen.seed + salt + 1);
      const jx = hash8(gx, gy, pen.seed + salt + 2);
      const jy = hash8(gx, gy, pen.seed + salt + 3);
      fn(gx * size + Math.floor((jx * size) / 256), gy * size + Math.floor((jy * size) / 256), a, b);
    }
}
const stamp = (pen, list, x, y) => {
  for (const [dx, dy, color] of list) pen.px(x + dx, y + dy, color);
};
const sameAround = (pen, x, y, reach, c) => pen.at(x, y) === c && pen.at(x - reach, y) === c && pen.at(x + reach, y) === c && pen.at(x, y - reach) === c && pen.at(x, y + reach) === c;

// Ruts, rails and centre lines follow the street and stop where streets meet.
const MARKS = {
  meadow: { rut: 0.12, rutAt: 7, line: null },
  sand: { rut: 0.14, rutAt: 7, line: null },
  snow: { rut: 0.2, rutAt: 6, line: null },
  neon: { rut: 0, line: { on: 9, off: 9, half: 1, color: "#6ff0dc", halo: 0.22 } },
  rust: { rut: 0, rails: true },
  harbor: { rut: 0.1, rutAt: 9, line: { on: 10, off: 10, half: 1, color: "#e9c04a", halo: 0 } },
  orbit: { rut: 0, line: { on: 3, off: 13, half: 1, color: "#8fe3ff", halo: 0.3 } },
};

function paintStreetMarks(pen) {
  const { facts, look } = pen;
  const style = MARKS[facts.biome.name];
  const color = style.line ? P(style.line.color) : 0;
  const rail = tones("#3a3f47", "#9aa0a8", "#2a1c12");
  for (const line of facts.lines) {
    const wide = line.width >= 44;
    for (const p of line.samples) {
      if (p.x < pen.x0 - 14 || p.y < pen.y0 - 14 || p.x > pen.x0 + pen.w + 14 || p.y > pen.y0 + pen.h + 14) continue;
      const onRoad = (off) => {
        const x = Math.floor(p.x + p.nx * off);
        const y = Math.floor(p.y + p.ny * off);
        const c = pen.at(x, y);
        return c === ROAD ? [x, y] : null;
      };
      if (style.rut) {
        // where wheels go, on both sides of the middle
        const at = wide ? [-13, -13 + style.rutAt, 13 - style.rutAt, 13] : [-4, 4];
        for (const off of at) {
          const spot = onRoad(off + Math.sin(p.s / 47) * 1.3);
          if (spot && hash8(p.s >> 2, off, 3) > 60) pen.wash(spot[0], spot[1], look.soot, style.rut * (p.open ? 1 : 0.6));
        }
      }
      if (style.rails && wide) {
        for (const off of [-6, 6]) {
          const spot = onRoad(off);
          if (spot) {
            pen.px(spot[0], spot[1], rail[1]);
            const under = onRoad(off + 1);
            if (under) pen.px(under[0], under[1], rail[0]);
          }
        }
        if (p.s % 7 < 2) for (let off = -9; off <= 9; off += 1) {
          const spot = onRoad(off);
          if (spot && Math.abs(Math.abs(off) - 6) > 1) pen.wash(spot[0], spot[1], rail[2], 0.55);
        }
      }
      if (style.line && wide && p.open && p.s % (style.line.on + style.line.off) < style.line.on) {
        for (const off of [0, 1]) {
          const spot = onRoad(off);
          if (spot && hash8(spot[0], spot[1], 9) > 22) pen.px(spot[0], spot[1], color);
        }
        if (style.line.halo) for (const off of [-2, -1, 2, 3]) {
          const spot = onRoad(off);
          if (spot) pen.wash(spot[0], spot[1], color, style.line.halo * (off === -1 || off === 2 ? 1 : 0.45));
        }
      }
    }
  }
}

const DECAL_CHANCE = { meadow: 150, sand: 104, snow: 100, neon: 96, rust: 128, harbor: 74, orbit: 118 };

// The parks' footpaths: trodden earth, gravel, lit slabs.
const TROD = { meadow: "#b89a68", sand: "#dcc08a", snow: "#b9c6d6", neon: "#33507a", rust: "#8f6c48", harbor: "#cdc4a8", orbit: "#c3c8d4" };
function paintFootpaths(pen) {
  const { facts, look, seed } = pen;
  const name = facts.biome.name;
  const color = P(TROD[name]);
  for (const path of facts.paths) {
    if (!pen.near(path.x0 - 8, path.y0 - 8, path.w + 16, path.h + 16)) continue;
    const dots = new Set(); // every pixel once, however often the line passes it
    for (const line of [path.points, path.way]) for (let i = 0; i + 1 < line.length; i += 1) {
      const [[ax, ay], [bx, by]] = [line[i], line[i + 1]];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5);
      for (let k = 0; k <= steps; k += 1) {
        const x = ax + ((bx - ax) * k) / steps;
        const y = ay + ((by - ay) * k) / steps;
        if (!pen.near(x - 5, y - 5, 10, 10)) continue;
        for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) {
          const [px, py] = [Math.floor(x) + dx, Math.floor(y) + dy];
          if ((px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 < 7 + smooth(px, py, 6, seed + 91) * 9 && pen.near(px, py, 1, 1)) dots.add(py * 65536 + px);
        }
      }
    }
    for (const at of dots) {
      const y = Math.floor(at / 65536);
      const x = at - y * 65536;
      if (pen.at(x, y) !== PARK) continue;
      const n = hash8(x, y, seed + 92);
      pen.wash(x, y, color, n > 200 ? 0.62 : 0.84);
      if (n < 9) pen.wash(x, y, look.parkEdge, 0.5);
    }
  }
}

function paintGroundDetails(pen) {
  paintFootpaths(pen);
  const { facts, look } = pen;
  const name = facts.biome.name;
  const ground = decalsOf(facts.biome, "ground");
  const park = decalsOf(facts.biome, "park");
  const lot = decalsOf(facts.biome, "lot");
  // puddles and patches first: things lie on them
  cells(pen, 72, 26, 201, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (name === "neon" || name === "harbor" || name === "rust") {
      const wet = name === "neon" ? 176 : 76;
      if (a < wet && (c === ROAD || c === ALLEY || c === GROUND) && sameAround(pen, x, y, 7, c)) paintPuddle(pen, x, y, 7 + (b & 7), 3 + (b >> 6), c, b);
    }
    if ((name === "harbor" || name === "neon" || name === "rust") && a > 200 && c === ROAD) paintPatch(pen, x, y, 8 + (b & 7), 5 + (b >> 6), c);
  });
  if (name === "neon" || name === "harbor" || name === "rust" || name === "orbit") cells(pen, 84, 20, 231, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (a < 110 && (c === ROAD || c === GROUND || c === SLAB)) paintCrack(pen, x, y, c, b);
  });
  // tufts, stones, flowers, bolts: a few, never on a border
  cells(pen, 25, 8, 261, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (c === GROUND && a < DECAL_CHANCE[name] && sameAround(pen, x, y, 6, GROUND)) stamp(pen, ground[b % ground.length], x, y);
    else if (c === PARK && a < 128 && sameAround(pen, x, y, 5, PARK)) stamp(pen, park[b % park.length], x, y);
    else if ((c === LOT || c === ALLEY) && a < 84 && sameAround(pen, x, y, 5, c)) stamp(pen, lot[b % lot.length], x, y);
  });
  // grass blades: short light and dark strokes that make a lawn read as grass
  if (name === "meadow" || name === "harbor") cells(pen, 9, 3, 291, (x, y, a) => {
    const c = pen.at(x, y);
    if ((c !== GROUND && c !== PARK) || (name === "harbor" && c === GROUND) || a > 130) return;
    const tint = a & 1 ? look.parkLip : look.grassEdge;
    pen.wash(x, y, tint, 0.55);
    pen.wash(x, y + 1, tint, 0.35);
    if (a & 2) pen.wash(x + 1, y + 1, tint, 0.3);
  });
  paintManholes(pen);
  paintShoreLife(pen);
  // weeds in the joints where a street meets the grass
  if (name === "meadow" || name === "harbor" || name === "sand") cells(pen, 13, 6, 321, (x, y, a, b) => {
    if (a > 150) return;
    const c = pen.at(x, y);
    if (!DRIVEN[c] && !RAISED[c]) return;
    if (c === BRIDGE || c === CROSSING) return;
    if (!SOFT[pen.at(x - 3, y)] && !SOFT[pen.at(x + 3, y)] && !SOFT[pen.at(x, y - 3)] && !SOFT[pen.at(x, y + 3)]) return;
    const tint = b & 1 ? look.parkLip : look.grassEdge;
    if (name === "sand") {
      pen.px(x, y, look.kerb[1]);
      pen.px(x + 1, y, look.kerb[0]);
      pen.px(x + 1, y + 1, look.kerb[2]);
      return;
    }
    pen.px(x, y, tint);
    pen.px(x + 2, y, tint);
    pen.px(x + 1, y + 1, look.grassEdge);
    pen.px(x + 1, y - (b & 1), tint);
  });
  // snow heaped along the cleared streets
  if (name === "snow") cells(pen, 11, 10, 341, (x, y, a, b) => {
    const c = pen.at(x, y);
    if (!SOFT[c]) return;
    const by = DRIVEN[pen.at(x, y + 5)] || RAISED[pen.at(x, y + 5)] || DRIVEN[pen.at(x, y - 4)] || RAISED[pen.at(x, y - 4)] || DRIVEN[pen.at(x - 5, y)] || RAISED[pen.at(x - 5, y)] || DRIVEN[pen.at(x + 5, y)] || RAISED[pen.at(x + 5, y)];
    if (!by || a > 210) return;
    const rx = 4 + (b & 3);
    const ry = 2 + (b >> 7);
    for (let dy = -ry; dy <= ry; dy += 1)
      for (let dx = -rx; dx <= rx; dx += 1) {
        const d = (dx / (rx + 0.4)) ** 2 + (dy / (ry + 0.4)) ** 2;
        if (d > 1) continue;
        const tint = dy === ry || (dy > 0 && d > 0.7) ? HEAP[2] : dy < 0 || dx < -1 ? HEAP[0] : HEAP[1];
        pen.px(x + dx, y + dy, tint);
      }
  });
}
const HEAP = tones("#ffffff", "#eaf0f7", "#b3c4d8");

// A flat pool. At night it holds the lights of the city.
function paintPuddle(pen, x, y, rx, ry, c, b) {
  const { look, facts } = pen;
  const name = facts.biome.name;
  const night = name === "neon";
  const water = night ? P("#1a2150") : name === "rust" ? P("#2a2119") : blend(look.water[2], look.soot, 0.3);
  const color = night ? NEON_LIGHTS[b & 3] : 0;
  for (let dy = -ry - 1; dy <= ry + 1; dy += 1)
    for (let dx = -rx - 2; dx <= rx + 2; dx += 1) {
      const wob = (smooth(x + dx, y + dy, 6, pen.seed + 55) - 0.5) * 0.7;
      const d = (dx / rx) ** 2 + (dy / ry) ** 2 + wob;
      if (d > 1 || pen.at(x + dx, y + dy) !== c) continue;
      if (d > 0.78) pen.wash(x + dx, y + dy, dy < 0 ? BLACK : WHITE, dy < 0 ? 0.35 : 0.16);
      else {
        pen.wash(x + dx, y + dy, water, night ? 0.75 : 0.6);
        if (night) {
          // one sign, upside down and washed out: wide at the top, gone at the bottom
          const from = (dy + ry) / (ry * 2);
          const off = Math.abs(dx + 0.5 - rx * 0.1);
          if (off < rx * 0.5 * (1 - from * 0.5) && dy < ry * 0.6) pen.wash(x + dx, y + dy, color, (off < rx * 0.25 ? 0.42 : 0.2) * (1 - from * 0.8));
        } else if (dy === -Math.floor(ry / 2) && dx > -rx / 2 && dx < rx / 4) pen.wash(x + dx, y + dy, WHITE, 0.45);
      }
    }
}

// Mended asphalt: a darker square with a bright seam.
function paintPatch(pen, x, y, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy += 1)
    for (let dx = -rx; dx <= rx; dx += 1) {
      if (pen.at(x + dx, y + dy) !== c) continue;
      const seam = Math.abs(dx) === rx || Math.abs(dy) === ry;
      pen.wash(x + dx, y + dy, seam ? BLACK : pen.look.soot, seam ? 0.3 : 0.28);
    }
}

function paintCrack(pen, x, y, c, b) {
  let cx = x;
  let cy = y;
  const steps = 8 + (b & 15);
  for (let i = 0; i < steps; i += 1) {
    const h = hash8(x + i, y - i, pen.seed + 7);
    cx += b & 16 ? (h & 3 ? 1 : 0) : (h & 3) - 1 > 0 ? 1 : 0;
    cy += h & 4 ? 1 : h & 8 ? 0 : b & 32 ? 1 : -1;
    if (pen.at(cx, cy) !== c) return;
    pen.wash(cx, cy, BLACK, 0.4);
    if (h & 16) pen.wash(cx + 1, cy, BLACK, 0.2);
    if (!(h & 224)) pen.wash(cx, cy + 1, WHITE, 0.12);
  }
}

// Iron covers in the street, one in a while.
function paintManholes(pen) {
  const name = pen.facts.biome.name;
  if (name === "sand" || name === "snow" || name === "meadow") return;
  const iron = name === "orbit" ? tones("#2c2f3c", "#6d7286", "#8f95aa") : name === "neon" ? tones("#14121f", "#45435a", "#5d5a78") : tones("#1e1a1c", "#5a5a60", "#7a7b82");
  for (const line of pen.facts.lines) {
    const offset = hash8(line.samples.length, 5, pen.seed);
    for (let i = 60 + offset; i < line.samples.length; i += 260) {
      const p = line.samples[i];
      if (!p.open) continue;
      const side = (i >> 3) & 1 ? 1 : -1;
      const x = Math.floor(p.x + (p.nx * line.width * side) / 4);
      const y = Math.floor(p.y + (p.ny * line.width * side) / 4);
      if (!pen.near(x - 6, y - 5, 12, 10) || !sameAround(pen, x, y, 6, ROAD)) continue;
      for (let dy = -4; dy <= 4; dy += 1)
        for (let dx = -5; dx <= 5; dx += 1) {
          const d = (dx / 5.4) ** 2 + (dy / 4.4) ** 2;
          if (d > 1) continue;
          pen.px(x + dx, y + dy, d > 0.68 ? (dy > 1 ? iron[2] : iron[0]) : (dx + 20) % 3 === 0 || (dy + 20) % 3 === 0 ? iron[0] : iron[1]);
        }
    }
  }
}

// Reeds and lilies in the river, weed at the quay, lights in the canal.
function paintShoreLife(pen) {
  const { facts, look } = pen;
  const name = facts.biome.name;
  if (name === "meadow" || name === "sand") cells(pen, 15, 14, 361, (x, y, a, b) => {
    if (pen.at(x, y) !== WATER || pen.at(x, y - 9) !== WATER) return;
    const deep = depthAt(facts, x, y);
    if (deep < 0.3 && a < 92 && pen.at(x, y + 6) !== WATER) {
      // a clump of reeds
      for (let i = 0; i < 4; i += 1) {
        const tall = 5 + ((b >> i) & 3);
        for (let k = 0; k < tall; k += 1) pen.px(x + i * 2 - 3 + (k > 4 ? (i & 1) * 1 : 0), y + 3 - k, k > tall - 3 && i % 2 === 0 ? REED[2] : REED[(i + (k >> 1)) & 1]);
      }
    } else if (name === "meadow" && deep > 0.16 && deep < 0.6 && a > 212 && sameAround(pen, x, y, 6, WATER)) {
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -3; dx <= 3; dx += 1) if ((dx / 3.4) ** 2 + (dy / 2.3) ** 2 <= 1 && !(dx > 0 && dy === 0)) pen.px(x + dx, y + dy, dy > 0 ? LILY[1] : LILY[0]);
      if (b & 1) {
        pen.px(x - 1, y - 1, LILY[2]);
        pen.px(x, y - 1, LILY[3]);
        pen.px(x, y - 2, LILY[2]);
      }
    }
  });
  if (name === "neon") cells(pen, 17, 16, 381, (x, y, a, b) => {
    if (a > 150 || pen.at(x, y) !== WATER) return;
    const color = NEON_LIGHTS[b & 3];
    const tall = 8 + (b >> 4);
    for (let k = 0; k < tall; k += 1) {
      if (hash8(k, b, 3) < 80) continue;
      const reach = 1 + ((hash8(k, a, 4) >> 5) & 1);
      for (let dx = -reach; dx <= reach; dx += 1) if (pen.at(x + dx, y + k) === WATER && pen.at(x + dx, y + k - 9) === WATER) pen.wash(x + dx, y + k, color, 0.5 * (1 - k / tall) * (dx ? 0.6 : 1));
    }
  });
  if (name === "orbit") cells(pen, 23, 6, 391, (x, y, a) => {
    if (a > 150 || !sameAround(pen, x, y, 5, WATER)) return;
    pen.px(x, y, look.foam);
    for (const [dx, dy] of NEIGHBOURS) pen.wash(x + dx, y + dy, look.glint, 0.6);
  });
}
const REED = tones("#4a7a34", "#6f9c48", "#7a4a26");
const LILY = tones("#5f9f45", "#3f7a34", "#f6c6d8", "#ffe07a");
const NEON_LIGHTS = tones("#ff5fa2", "#6ff0dc", "#ffe07a", "#8b6fe0");

// ---------------------------------------------------------------- the plots: workshops, staked districts, the site's bay

function paintPlots(pen) {
  const { facts, look, world } = pen;
  const name = facts.biome.name;
  for (const yard of world.yards ?? []) {
    for (const lot of yard.lots ?? []) {
      if (!pen.near(lot.x - 2, lot.y - 2, 68, 68)) continue;
      paintLotFloor(pen, lot, name, look);
    }
    for (const plot of yard.plots ?? []) if (pen.near(plot.x - 4, plot.y - 12, 76, 84)) paintStakedPlot(pen, plot);
  }
  if (world.site) paintSiteLines(pen, world.site);
}

// A workshop's floor: worn pale in front of the bench where everybody stands, its corners marked in the local way.
function paintLotFloor(pen, lot, name, look) {
  const worn = name === "neon" || name === "orbit" ? look.kerb[1] : look.paint;
  for (let dy = 26; dy < 64; dy += 1)
    for (let dx = 2; dx < 62; dx += 1) {
      const d = ((dx - 32) / 29) ** 2 + ((dy - 50) / 13) ** 2 + (smooth(lot.x + dx, lot.y + dy, 7, pen.seed + 3) - 0.5) * 0.5;
      if (d < 1 && BAYER[((lot.y + dy) & 3) * 4 + ((lot.x + dx) & 3)] < (1 - d) * 22) pen.wash(lot.x + dx, lot.y + dy, worn, 0.13);
    }
  const mark = (x, y, color) => pen.px(lot.x + x, lot.y + y, color);
  for (const [cx, cy, sx, sy] of [[1, 1, 1, 1], [62, 1, -1, 1], [1, 62, 1, -1], [62, 62, -1, -1]]) {
    if (name === "neon" || name === "orbit" || name === "harbor") {
      const color = name === "neon" ? look.neonLine : name === "orbit" ? P("#3d7bd9") : P("#e9c04a");
      for (let k = 0; k < 8; k += 1) {
        mark(cx + sx * k, cy, color);
        mark(cx, cy + sy * k, color);
      }
    } else {
      // corner stones
      for (let k = 0; k < 3; k += 1) {
        const at = (dx, dy) => {
          mark(cx + sx * dx, cy + sy * dy, look.kerb[0]);
          mark(cx + sx * dx + 1, cy + sy * dy, look.kerb[0]);
          mark(cx + sx * dx, cy + sy * dy + 1, look.kerb[2]);
          mark(cx + sx * dx + 1, cy + sy * dy + 1, look.kerb[2]);
          mark(cx + sx * dx, cy + sy * dy, look.kerb[1]);
        };
        at(k * 4, 0);
        if (k) at(0, k * 4);
      }
    }
  }
}

// A district without tasks yet: every plot measured out, with pegs at its corners and a string between them.
function paintStakedPlot(pen, plot) {
  const string = P("#f6e6c8");
  const [x0, y0, x1, y1] = [plot.x + 3, plot.y + 5, plot.x + (plot.w || 64) - 4, plot.y + (plot.h || 64) - 4];
  for (let k = -6; k <= 6; k += 1) for (const s of [1, -1]) for (const wide of [0, 1]) pen.wash(((x0 + x1) >> 1) + k + wide, ((y0 + y1) >> 1) + k * s, string, hash8(k, s, 9) > 70 ? 0.5 : 0.2);
  const rope = (x, y) => {
    pen.wash(x, y + 2, BLACK, 0.24);
    pen.px(x, y, string);
  };
  for (let x = x0; x <= x1; x += 1) for (const y of [y0, y1]) rope(x, y - 3 + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 2));
  for (let y = y0; y <= y1; y += 1) for (const x of [x0, x1]) rope(x, y - 3);
  let i = 0;
  for (const y of [y0, y1]) for (const x of [x0, x1]) {
    for (let k = -6; k <= 1; k += 1) for (let dx = -1; dx <= 2; dx += 1) pen.px(x + dx, y + k, dx < 0 || dx > 1 ? OUTLINE_P : k < -3 ? PEG[2 + (i & 1)] : PEG[dx]);
    for (const dx of [0, 1]) { pen.px(x + dx, y - 7, OUTLINE_P); pen.px(x + dx, y + 2, OUTLINE_P); }
    i += 1;
  }
}
const OUTLINE_P = P(OUTLINE);
const PEG = tones("#a8703a", "#7a4a26", "#e2443f", "#f6e6c8");

// Where a loaded trailer stops, and the way from there to the steps.
function paintSiteLines(pen, site) {
  const bay = { x: site.x + SITE.bay.x, y: site.y + SITE.bay.y, w: SITE.bay.w, h: SITE.bay.h };
  if (!pen.near(site.x, site.y, SITE.w, SITE.h)) return;
  const warn = pen.look.floor[3];
  for (let dy = 0; dy < bay.h; dy += 1)
    for (let dx = 0; dx < bay.w; dx += 1) {
      const x = bay.x + dx;
      const y = bay.y + dy;
      if (pen.at(x, y) !== SLAB) continue;
      const edge = Math.min(dx, dy, bay.w - 1 - dx, bay.h - 1 - dy);
      const corner = (dx < 16 || dx > bay.w - 17) && (dy < 16 || dy > bay.h - 17);
      if (edge < 2 && (corner || ((dx + dy) >> 2) & 1)) pen.wash(x, y, warn, hash8(x, y, 5) < 40 ? 0.45 : 0.9);
      else if (edge >= 5 && edge < 9 && !corner) continue;
      else if (edge >= 6 && (((x + y) % 14) + 14) % 14 < 3) pen.wash(x, y, warn, 0.16);
    }
}

// ---------------------------------------------------------------- where the world ends

// How many tiles into the edge a pixel lies, without steps: 0 at the last ground one can walk on.
const rimAt = (facts, x, y) => between(facts, facts.inland, x, y);

// Lays a painted picture on the ground, sunk towards one colour the farther away it is.
function plant(pen, g, x, y, { flip = false, into = BLACK, sink = 0 } = {}) {
  const from = Math.max(0, pen.y0 - y);
  const to = Math.min(g.h, pen.y0 + pen.h - y);
  const left = Math.max(0, pen.x0 - x);
  const right = Math.min(g.w, pen.x0 + pen.w - x);
  for (let j = from; j < to; j += 1)
    for (let i = left; i < right; i += 1) {
      const value = g.data[j * g.w + (flip ? g.w - 1 - i : i)];
      const alpha = value >>> 24;
      if (!alpha) continue;
      const color = sink ? blend(value | 0xff000000, into, sink) : (value | 0xff000000) >>> 0;
      if (alpha > 250) pen.px(x + i, y + j, color);
      else pen.wash(x + i, y + j, color, alpha / 255);
    }
}

// What stands out there: how close together, how the floor darkens, which pictures.
const BEYOND = {
  meadow: { cell: [21, 17], floor: "#23492c", dark: 0.62, into: "#1f4430", sink: [0.2, 0.62], from: 0.7, pick: (b, a, c) => [c > 226 ? "bigtree" : "tree", [0, 2, 0, 5, 2, 1, 4, 2][a & 7]] },
  snow: { cell: [23, 19], floor: "#8fa9c6", dark: 0.4, into: "#7e9abb", sink: [0.12, 0.5], from: 0.7, pick: (b, a, c) => [c > 226 ? "bigtree" : "tree", a & 3] },
  neon: { cell: [36, 27], floor: "#0c0a1c", dark: 0.8, into: "#0d0b1e", sink: [0.1, 0.66], from: 1.3, pick: (b, a) => ["blocks", a % 7] },
  rust: { cell: [58, 38], floor: "#2f1d14", dark: 0.55, into: "#33211a", sink: [0, 0.4], from: 1.2, pick: (b, a) => ["heap", a % 6] },
};

// Dark blocks of the rest of the city, a few lights on; heaps of slag, one of them still hot inside.
const FAR = {
  blocks(look) {
    const w = 28 + ((look * 11) % 17);
    const h = 44 + ((look * 23) % 34);
    const g = picture(w, h);
    const [dk, md, lt] = ramp(["#231f42", "#1d2340", "#2a2044", "#1c2a3c"][look & 3], 0.42, 0.14);
    const roof = 9 + (look % 3) * 2;
    const top = look % 3 === 0 ? 8 : 2;
    g.part((l) => {
      l.rect(1, top, w - 2, h - top - 1, md);
      l.rect(1, top, w - 2, roof, dk);
      l.rect(1, top, w - 2, 1, lt);
      l.rect(1, top + roof - 1, w - 2, 1, lt);
      l.rect(w - 4, top + roof, 3, h - top - roof - 1, dk);
    }, { outline: "#0b0918" });
    if (top > 2) {
      g.rect(w >> 1, 0, 1, top + 3, "#4a4570");
      g.px(w >> 1, 0, "#ff4a5a");
    } else g.part((l) => block(l, 5 + (look & 3), top + 1, 8, 6, 2, [dk, md, lt]), { outline: "#0b0918" });
    for (let y = top + roof + 4, r = 0; y < h - 5; y += 6, r += 1) for (let x = 4, c = 0; x < w - 7; x += 5, c += 1) {
      const n = hash8(c, r, look * 7 + 3);
      g.rect(x, y, 3, 2, n > 206 ? ["#e8b85a", "#ff7fb0", "#7fe0d8", "#e8b85a"][n & 3] : "#151231");
    }
    return g;
  },
  heap(look) {
    const w = 60 + ((look * 13) % 26);
    const h = 34 + ((look * 7) % 13);
    const g = picture(w, h);
    const [dk, md, lt] = ramp(["#5a4538", "#4a3f3c", "#6a4a34"][look % 3], 0.45, 0.24);
    const hot = look % 3 === 1;
    const peak = 0.36 + ((look * 5) % 7) / 24;
    groundShadow(g, w / 2 + 2, h - 4, w * 0.47, 4, 0.34);
    g.part((l) => {
      for (let x = 2; x < w - 3; x += 1) {
        const u = x / w;
        const rise = u < peak ? u / peak : (1 - u) / (1 - peak);
        const top = Math.round(h - 3 - rise ** 0.82 * (h - 7) - (hash8(x >> 2, look, 4) >> 6));
        for (let y = top; y < h - 2 - (rise < 0.12 ? 1 : 0); y += 1) {
          const n = hash8((x + (y >> 1)) >> 1, y >> 1, look) / 255;
          // two ribs of tipped slag run down from the top
          const rib = Math.sin((u - peak) * 13 + (y - top) * 0.09 + look) * 0.3;
          const lum = (peak - u) * 1.1 + rib + (n - 0.5) * 0.75 - (y - top) / h / 2 + 0.16;
          l.px(x, y, lum > 0.42 ? lt : lum > -0.1 ? md : dk);
          if (hot && n > 0.86 && y > top + 3 && Math.abs(u - peak) < 0.24) l.px(x, y, n > 0.94 ? "#ffb347" : "#d2571f");
        }
      }
    });
    // somebody's beam, wheel or plate sticks out
    if (look % 3 === 0) g.part((l) => { stroke(l, w * 0.62, h - 13, w * 0.8, h - 26, "#8b919b", 2); stroke(l, w * 0.7, h - 12, w * 0.74, h - 22, "#a8542a", 2); });
    if (look % 3 === 2) { g.part((l) => ring(l, w * 0.68, h - 13, 6, 6, "#a8542a", 2.2)); g.rect(w * 0.68 - 1, h - 14, 2, 2, "#c9ced6"); }
    return g;
  },
};

function paintEdgeOfTheWorld(pen) {
  const { facts, x0, y0, w, h, seed } = pen;
  const name = facts.biome.name;
  if (name === "harbor") return; // the open sea says it already
  let here = false;
  for (let ty = Math.floor((y0 - 8) / TILE); ty <= Math.floor((y0 + h + 80) / TILE) && !here; ty += 1) for (let tx = Math.floor((x0 - 48) / TILE); tx <= Math.floor((x0 + w + 48) / TILE); tx += 1) if (facts.at(tx, ty) === EDGE) {
    here = true;
    break;
  }
  if (!here) return;
  if (name === "sand") return paintDunes(pen);
  if (name === "orbit") return paintCraterRim(pen);

  const style = BEYOND[name];
  const floor = P(style.floor);
  for (let j = 0; j < h; j += 1)
    for (let i = 0; i < w; i += 1) {
      const x = x0 + i;
      const y = y0 + j;
      if (pen.at(x, y) !== EDGE) continue;
      // darker step by step, the steps broken up
      const deep = rimAt(facts, x, y) + (pen.grain(x, y) - 0.5) * 1.3 + (BAYER[(y & 3) * 4 + (x & 3)] - 8) / 26;
      const step = deep < 0.5 ? 0 : deep < 1.2 ? 0.3 : deep < 2.1 ? 0.62 : 1;
      if (step) pen.wash(x, y, floor, step * style.dark);
    }
  const [cw, ch] = style.cell;
  const list = [];
  const reach = 84;
  for (let gy = Math.floor((y0 - 8) / ch); gy <= Math.floor((y0 + h + reach) / ch); gy += 1)
    for (let gx = Math.floor((x0 - 48) / cw); gx <= Math.floor((x0 + w + 48) / cw); gx += 1) {
      const a = hash8(gx, gy, seed + 501);
      const c = hash8(gy, gx, seed + 502);
      const x = Math.floor((gx + (gy & 1) / 2) * cw + (hash8(gx, gy, seed + 503) * cw * 0.7) / 256);
      const y = Math.floor(gy * ch + (hash8(gx, gy, seed + 504) * ch * 0.8) / 256);
      const deep = rimAt(facts, x, y);
      if (deep < style.from || facts.at(Math.floor(x / TILE), Math.floor(y / TILE)) !== EDGE) continue;
      const [kind, look] = style.pick(name, a >> 3, c);
      const g = kind === "tree" || kind === "bigtree" ? propPicture(kind, facts.biome, look, 0) : kept(`far:${kind}:${look}`, () => FAR[kind](look));
      // nothing sticks out over the ground south of it, or beside it
      const [left, right, top] = [x - g.w / 2 + 4, x + g.w / 2 - 4, y - g.h + 8].map((v) => Math.floor(v / TILE));
      if (facts.at(left, top) !== EDGE || facts.at(right, top) !== EDGE || facts.at(left, Math.floor(y / TILE)) !== EDGE || facts.at(right, Math.floor(y / TILE)) !== EDGE) continue;
      list.push({ g, x: x - (g.w >> 1), y: y - g.h, feet: y, flip: Boolean(a & 1), sink: style.sink[0] + (style.sink[1] - style.sink[0]) * Math.min(1, Math.max(0, deep - 1) / 3.4) });
    }
  list.sort((p, q) => p.feet - q.feet || p.x - q.x);
  const into = P(style.into);
  for (const { g, x, y, flip, sink } of list) if (pen.near(x, y, g.w, g.h)) plant(pen, g, x, y, { flip, into, sink: Math.round(sink * 16) / 16 });
}

// The desert goes on in dunes: a pale back, a sharp crest, a face in the shade.
function paintDunes(pen) {
  const { facts, x0, y0, w, h, seed } = pen;
  const wide = smoothField(x0, y0, w, h, 104, seed + 61);
  const bend = smoothField(x0, y0, w, h, 43, seed + 62);
  const [, , , pale] = facts.biome.ground.map(P);
  const shade = P(mix(facts.biome.ground[2], "#8a4f2a", 0.5));
  const crest = P("#fff0c4");
  for (let j = 0; j < h; j += 1)
    for (let i = 0; i < w; i += 1) {
      const x = x0 + i;
      const y = y0 + j;
      if (pen.at(x, y) !== EDGE) continue;
      const deep = rimAt(facts, x, y);
      const strength = Math.min(1, Math.max(0, deep - 0.25) / 1.8);
      if (!strength) continue;
      const phase = y / 40 + wide[j * w + i] * 4.4 + bend[j * w + i] * 0.9 + x / 210;
      const f = phase - Math.floor(phase);
      const q = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      if (f < 0.66) {
        const up = f / 0.66;
        if (up > 0.95) pen.wash(x, y, crest, 0.85 * strength);
        else if (up + (q - 0.5) * 0.24 > 0.42) pen.wash(x, y, pale, (up > 0.74 ? 0.55 : 0.3) * strength);
        // the wind draws lines along its back
        if (up < 0.9 && Math.floor(phase * 40 + bend[j * w + i] * 9) % 6 === 0) pen.wash(x, y, shade, 0.13 * strength);
      } else {
        const down = (f - 0.66) / 0.34;
        pen.wash(x, y, shade, (down + (q - 0.5) * 0.3 < 0.34 ? 0.62 : down + (q - 0.5) * 0.3 < 0.7 ? 0.42 : 0.2) * strength);
      }
    }
}

// The base lies in a crater: its rim climbs away in terraces, dark faces towards us, light on every brink.
function paintCraterRim(pen) {
  const { facts, x0, y0, w, h, seed } = pen;
  const wobble = smoothField(x0, y0, w, h, 38, seed + 71);
  const small = smoothField(x0, y0, w, h, 9, seed + 72);
  const [face, deepFace, brink, lit] = tones("#4a5160", "#343a49", "#e4e8f0", "#c3c9d6");
  const TERRACE = 1.75;
  for (let j = 0; j < h; j += 1)
    for (let i = 0; i < w; i += 1) {
      const x = x0 + i;
      const y = y0 + j;
      if (pen.at(x, y) !== EDGE) continue;
      // far out the rim is a flat, bright highland
      const rim = rimAt(facts, x, y);
      const calm = Math.max(0, Math.min(1, (8.6 - rim) / 2.2));
      const d = rim + ((wobble[j * w + i] - 0.5) * 2 + (small[j * w + i] - 0.5) * 0.35) * calm;
      if (d < 0.5) continue;
      if (rim > 8.6) { pen.wash(x, y, lit, wobble[j * w + i] + BAYER[(y & 3) * 4 + (x & 3)] / 60 > 0.62 ? 0.5 : 0.36); continue; }
      const level = Math.floor((d - 0.5) / TERRACE);
      const f = (d - 0.5) / TERRACE - level;
      // which way it climbs: north of the base we see its face, south of it only its brink
      const north = rimAt(facts, x, y - 7) - rimAt(facts, x, y + 7);
      const west = rimAt(facts, x - 7, y) - rimAt(facts, x + 7, y);
      const tall = north > 0.15 ? 0.36 : north < -0.15 ? 0.05 : 0.2;
      const q = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      if (f < tall) {
        const cut = hash8(x >> 1, level, seed + 73);
        const inShade = west > 0.2 || f / tall < 0.3 + (cut >> 7) * 0.14;
        pen.wash(x, y, inShade ? deepFace : west < -0.2 ? lit : face, west < -0.2 && !inShade ? 0.5 : cut > 210 ? 0.62 : 0.86);
      } else if (f < tall + 0.07) pen.wash(x, y, brink, 0.85);
      else {
        if (level > 0) pen.wash(x, y, lit, Math.min(0.34, level * 0.09) * (q < 0.6 ? 1 : 0.7));
        if (f > 0.86 && north < 0.1) pen.wash(x, y, deepFace, (f - 0.86) * 2.4);
      }
    }
}

// ---------------------------------------------------------------- light and shadow on the ground

const SHADOW = { meadow: 0.26, sand: 0.26, snow: 0.2, neon: 0.42, rust: 0.32, harbor: 0.26, orbit: 0.4 };
const POOLS = { neon: { lamp: "#8fe9ff", billboard: "#ff5fa2", stall: "#ffb45a", landmark: "#9d7bff" }, orbit: { lamp: "#cfeaff" } };

function paintShadowsAndLight(pen) {
  const { facts, world } = pen;
  const name = facts.biome.name;
  const dark = name === "snow" ? P("#4a6796") : name === "sand" ? P("#6b3a1c") : BLACK;
  const amount = SHADOW[name];
  const shade = (x, y, k) => { if (pen.at(x, y) !== WATER) pen.wash(x, y, dark, amount * k); };
  for (const b of world.buildings ?? []) {
    const { x, y, w, h } = b ?? {};
    if (!(w > 0 && h > 0) || !pen.near(x - 40, y, w + 80, h + 34)) continue;
    const foot = Math.round(y + h);
    const right = Math.round(x + w) - 2;
    const long = b.kind === "tower" ? 15 : b.kind === "hall" ? 11 : 8;
    const tall = Math.round(Math.min(h * 0.6, b.kind === "tower" ? 60 : name === "orbit" ? 24 : 34));
    // the sun stands at the top left: the shadow falls to the right and a little towards us
    for (let k = 0; k < long; k += 1) for (let yy = foot - tall + k * 2; yy < foot + 2 - (k > long - 3 ? 1 : 0); yy += 1) shade(right + k, yy, 1);
    for (let xx = Math.round(x) + 2; xx < right; xx += 1) { shade(xx, foot, 1.3); shade(xx, foot + 1, 0.8); }
    const pools = POOLS[name];
    if (pools) {
      // light falls out of the door and the shop windows onto the street
      const color = P(name === "neon" ? signColor(b, facts.biome) : "#bfe6ff");
      const cx = x + w / 2;
      const reach = name === "neon" ? 26 : 15;
      const strength = name === "neon" ? (b.kind === "house" ? 0.24 : 0.36) : 0.16;
      for (let dy = 1; dy < reach; dy += 1) {
        const half = w * 0.42 + dy * 0.5;
        for (let xx = Math.round(cx - half); xx < cx + half; xx += 1) {
          const side = Math.abs(xx - cx) / half;
          const k = (1 - dy / reach) * (side > 0.8 ? 0.5 : 1);
          if (BAYER[((foot + dy) & 3) * 4 + (xx & 3)] < k * 19) pen.wash(xx, foot + dy, color, strength * k);
        }
      }
    }
  }
  const pools = POOLS[name];
  if (!pools) return;
  for (const p of facts.shining) {
    const color = pools[p.kind];
    const [cx, cy] = [p.x + p.w / 2, p.y + p.h - 5];
    const rx = Math.max(34, p.w * 0.8);
    const ry = rx * 0.6;
    if (!pen.near(cx - rx, cy - ry, rx * 2, ry * 2)) continue;
    const tint = P(color);
    for (let y = Math.max(pen.y0, Math.floor(cy - ry)); y < Math.min(pen.y0 + pen.h, cy + ry); y += 1)
      for (let x = Math.max(pen.x0, Math.floor(cx - rx)); x < Math.min(pen.x0 + pen.w, cx + rx); x += 1) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
        if (d >= 1) continue;
        const k = 1 - d;
        const q = BAYER[(y & 3) * 4 + (x & 3)] / 16;
        pen.wash(x, y, tint, k + (q - 0.5) * 0.3 > 0.55 ? 0.24 : k + (q - 0.5) * 0.3 > 0.22 ? 0.14 : 0.06);
      }
  }
}
