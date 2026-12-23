// Loxper city: the fabric. Pure painting of the ground, streets, water, squares, street furniture and houses, in seven
// environments, and view 1 (the city as a small map). Everything is computed from world coordinates and the world's
// seed, so two pieces of ground painted apart always meet without a seam. No DOM, no network.
//
//   paintCityChunk(s, world, cx, cy)                     one CHUNK px square of still ground, at (0, 0)
//   paintCityRect(s, world, x, y, w, h)                  any piece of it (what paintCityChunk uses)
//   buildingDrawable(building, world, t, { faded })      a house, shop, tower or hall
//   propDrawable(prop, world, t)                         a piece of street furniture
//   paintCityMap(s, world, info)                         view 1, as big as VIEW

import { BIOMES, CHUNK, PROPS, SITE, SURFACE, TILE } from "./city-kit.js";
import { INK, OUTLINE, STATUS_COLOR, STATUS_LABEL, VIEW, box, createRandom, gridSurface, hashString, mix, outlinedText, paintFx, parseColor, shade, text, textWidth, withAlpha } from "./world-art.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE } = SURFACE;
const biomeOf = (world) => BIOMES[world?.biome] ?? BIOMES.meadow;

// ---------------------------------------------------------------- numbers: hashes, noise, packed colours

// The same hash everywhere, as an integer 0-255 (a float would cost more in the inner loops).
function hash8(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 8) & 255;
}

// Smooth noise 0-1: a hash on a grid of `cell` px, eased between the corners.
function smooth(x, y, cell, seed) {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  let fx = x / cell - gx;
  let fy = y / cell - gy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash8(gx, gy, seed);
  const b = hash8(gx + 1, gy, seed);
  const c = hash8(gx, gy + 1, seed);
  const d = hash8(gx + 1, gy + 1, seed);
  return (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy) / 255;
}

// smooth() for a whole box at once: the grid's corners are read once per cell.
function smoothField(x0, y0, w, h, cell, seed) {
  const out = new Float32Array(w * h);
  const gx0 = Math.floor(x0 / cell);
  const cols = Math.floor((x0 + w - 1) / cell) - gx0 + 2;
  const top = new Float64Array(cols);
  const low = new Float64Array(cols);
  let row = null;
  for (let y = 0; y < h; y += 1) {
    const gy = Math.floor((y0 + y) / cell);
    if (gy !== row) {
      for (let k = 0; k < cols; k += 1) {
        top[k] = hash8(gx0 + k, gy, seed);
        low[k] = hash8(gx0 + k, gy + 1, seed);
      }
      row = gy;
    }
    let fy = (y0 + y) / cell - gy;
    fy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < w; x += 1) {
      const wx = x0 + x;
      const gx = Math.floor(wx / cell);
      let fx = wx / cell - gx;
      fx = fx * fx * (3 - 2 * fx);
      const k = gx - gx0;
      const a = top[k];
      const b = top[k + 1];
      const c = low[k];
      out[y * w + x] = (a + (b - a) * fx + (c - a + (a - b - c + low[k + 1]) * fx) * fy) / 255;
    }
  }
  return out;
}

// A 4×4 ordered pattern (0-15): how one tone turns into the next, as on a 16-bit screen.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Colours as one number, bytes R, G, B, A in memory order: what gridSurface keeps in `data`.
const packed = new Map();
function P(color) {
  let value = packed.get(color);
  if (value === undefined) {
    const [r, g, b] = parseColor(color);
    value = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    packed.set(color, value);
  }
  return value;
}
const hexes = new Map();
function hexOf(value) {
  let hex = hexes.get(value);
  if (!hex) {
    const byte = (shift) => ((value >>> shift) & 255).toString(16).padStart(2, "0");
    hex = `#${byte(0)}${byte(8)}${byte(16)}${value >>> 24 === 255 ? "" : byte(24)}`;
    if (hexes.size > 20000) hexes.clear();
    hexes.set(value, hex);
  }
  return hex;
}
// p towards q; amount 0-1.
function blend(p, q, amount) {
  const k = (amount * 256) | 0;
  const j = 256 - k;
  const rb = (((p & 0xff00ff) * j + (q & 0xff00ff) * k) >>> 8) & 0xff00ff;
  const g = (((p & 0xff00) * j + (q & 0xff00) * k) >>> 8) & 0xff00;
  return (0xff000000 | rb | g) >>> 0;
}
const BLACK = 0xff000000;

// The cell of a running bond: -1 on a joint, else a number 0-255 for that stone.
function slab(x, y, w, h, shift, seed) {
  const row = Math.floor(y / h);
  const xx = x + (row & 1 ? shift : 0);
  const col = Math.floor(xx / w);
  if (y - row * h === h - 1 || xx - col * w === w - 1) return -1;
  return hash8(col, row, seed);
}

// ---------------------------------------------------------------- what is known about a world, worked out once

const FACTS = new WeakMap();
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function factsOf(world) {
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
const wide = new Float64Array(16);
const tight = new Float64Array(16);

function classAt(facts, x, y, wander = null) {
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
const tones = (...colors) => colors.map(P);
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

// Copies packed pixels to any surface, a run of one colour at a time.
function blit(s, data, w, h, x, y, { flip = false, alpha = 1 } = {}) {
  for (let j = 0; j < h; j += 1) {
    let from = 0;
    while (from < w) {
      const value = data[j * w + from];
      let to = from + 1;
      while (to < w && data[j * w + to] === value) to += 1;
      if (value >>> 24) {
        const hex = alpha < 1 ? hexOf(((value & 0xffffff) | (Math.round((value >>> 24) * alpha) << 24)) >>> 0) : hexOf(value);
        s.rect(flip ? x + w - to : x + from, y + j, to - from, 1, hex);
      }
      from = to;
    }
  }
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
const ICE = tones("#e6f4fb", "#ffffff", "#7fb0d0", "#5f94b8");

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

// ---------------------------------------------------------------- the picture kit: shaded shapes with one dark outline

// Three tones of a colour: shadows lean to violet, light to warm yellow, as on the crew.
const ramp = (color, dark = 0.34, light = 0.3) => [mix(color, "#1c1236", dark), color, mix(color, "#fff4d0", light)];

// A picture in memory. part(paint) paints something on its own sheet and lays it down with an outline around it.
function picture(w, h) {
  const g = gridSurface(w, h);
  g.part = (paint, { outline = OUTLINE } = {}) => {
    const l = gridSurface(w, h);
    paint(l);
    const { data } = l;
    const line = P(outline);
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1) {
        const i = y * w + x;
        if (data[i] >>> 24) {
          if (data[i] >>> 24 === 255) g.data[i] = data[i];
          else g.px(x, y, hexOf(data[i]));
        } else if ((x && data[i - 1] >>> 24 > 200) || (x < w - 1 && data[i + 1] >>> 24 > 200) || (y && data[i - w] >>> 24 > 200) || (y < h - 1 && data[i + w] >>> 24 > 200)) g.data[i] = line;
      }
    return g;
  };
  return g;
}

// The soft shadow something throws on the ground around its feet.
function groundShadow(g, cx, cy, rx, ry, amount = 0.3) {
  const color = withAlpha(OUTLINE, amount);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) g.px(x, y, color);
}

// A round thing lit from the top left; rough > 0 breaks the tones into leaves or stone.
function ball(l, cx, cy, rx, ry, [dk, md, lt], rough = 0, seed = 0) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      let lum = -dx * 0.5 - dy * 0.74;
      if (rough) lum += (hash8(x >> 1, (y + (x & 1)) >> 1, seed) / 255 - 0.5) * rough;
      l.px(x, y, lum > 0.4 ? lt : lum > -0.3 ? md : dk);
    }
}
// An upright cylinder: posts, trunks, barrels, chimneys.
function tube(l, x, y, w, h, [dk, md, lt]) {
  l.rect(x, y, w, h, md);
  if (w > 2) l.rect(x + (w > 5 ? 1 : 0), y, Math.max(1, Math.round(w * 0.2)), h, lt);
  l.rect(x + w - Math.max(1, Math.round(w * 0.28)), y, Math.max(1, Math.round(w * 0.28)), h, dk);
}
// A block seen from above and in front: its top face and its front.
function block(l, x, y, w, h, top, [dk, md, lt]) {
  l.rect(x, y, w, top, lt);
  l.rect(x, y + top, w, h - top, md);
  l.rect(x, y + h - 1, w, 1, dk);
  l.rect(x + w - 1, y + top, 1, h - top, dk);
}
function poly(l, points, color) {
  const top = Math.floor(Math.min(...points.map((p) => p[1])));
  const low = Math.ceil(Math.max(...points.map((p) => p[1])));
  for (let y = top; y < low; y += 1) {
    const xs = [];
    for (let i = 0; i < points.length; i += 1) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const from = Math.round(xs[i]);
      l.rect(from, y, Math.max(0, Math.round(xs[i + 1]) - from), 1, color);
    }
  }
}
function stroke(l, x0, y0, x1, y1, color, thick = 1) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= steps; i += 1) l.rect(Math.round(x0 + ((x1 - x0) * i) / steps - (thick - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / steps - (thick - 1) / 2), thick, thick, color);
}
function ring(l, cx, cy, rx, ry, color, thick = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1 && (dx / Math.max(0.1, rx - thick)) ** 2 + (dy / Math.max(0.1, ry - thick)) ** 2 > 1) l.px(x, y, color);
    }
}
// Light in the air around a lamp or a sign, in two soft steps.
function halo(g, cx, cy, radius, color, amount = 0.28) {
  for (let y = Math.floor(cy - radius); y <= cy + radius; y += 1)
    for (let x = Math.floor(cx - radius); x <= cx + radius; x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius;
      if (d < 1) g.px(x, y, withAlpha(color, Math.round((d < 0.45 ? amount : d < 0.75 ? amount * 0.55 : amount * 0.25) * 20) / 20));
    }
}

const WOODEN = ramp("#8a5a30");
const DARKWOOD = ramp("#5f3f28");
const IRON = ramp("#4a4f5a");
const STEEL = ramp("#9aa1ad");
const SNOW = ["#b9cbe0", "#eef3f9", "#ffffff"];

// ---------------------------------------------------------------- trees

// A leafy crown of several balls on a trunk.
function leafTree(g, { cx, feet, crown, rx, ry, leaves, trunk = DARKWOOD, trunkW = 4, seed = 1, fruit = null, birch = false }) {
  groundShadow(g, cx + 1, feet - 2, rx * 0.8, 3.5);
  g.part((l) => {
    tube(l, Math.round(cx - trunkW / 2), Math.round(crown), trunkW, Math.round(feet - crown) - 1, trunk);
    l.px(Math.round(cx - trunkW / 2) - 1, feet - 2, trunk[1]);
    l.px(Math.round(cx + trunkW / 2), feet - 2, trunk[0]);
    if (birch) for (let y = Math.round(crown) + 1; y < feet - 2; y += 3) l.rect(Math.round(cx - trunkW / 2) + ((y >> 1) & 1), y, 2, 1, "#4a4450");
  });
  g.part((l) => {
    const n = 5;
    ball(l, cx, crown - ry * 0.05, rx * 0.9, ry * 0.9, leaves, 0.7, seed);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + seed;
      ball(l, cx + Math.cos(a) * rx * 0.46, crown - ry * 0.1 + Math.sin(a) * ry * 0.42, rx * 0.54, ry * 0.54, leaves, 0.75, seed + i);
    }
    // the light gathers at the top left, the underside stays dark
    ball(l, cx - rx * 0.26, crown - ry * 0.42, rx * 0.48, ry * 0.42, [leaves[1], leaves[1], leaves[2]], 0.8, seed + 9);
    if (fruit) for (let i = 0; i < 7; i += 1) {
      const a = i * 2.4 + seed;
      const d = 0.25 + ((i * 37) % 50) / 80;
      l.rect(Math.round(cx + Math.cos(a) * rx * d), Math.round(crown + Math.sin(a) * ry * d), 2, 2, fruit);
    }
  });
}

// A conifer: tiers of branches, each hanging over the next, snow on them where it snows.
function pineTree(g, { cx, feet, top, half, tiers, needles, snow = false, lean = 0, trunk = DARKWOOD }) {
  groundShadow(g, cx + 1, feet - 2, half * 0.8, 3.2);
  g.part((l) => tube(l, cx - 2, feet - 8, 4, 7, trunk));
  const height = feet - 6 - top;
  for (let i = tiers - 1; i >= 0; i -= 1) {
    const from = top + (height * i * 0.8) / tiers;
    const to = top + (height * (i + 1.25)) / (tiers + 0.25);
    const reach = half * (0.42 + (0.58 * (i + 1)) / tiers);
    g.part((l) => {
      const rows = Math.round(to - from);
      for (let k = 0; k < rows; k += 1) {
        const y = Math.round(from + k);
        const drift = lean * (1 - (y - top) / height);
        const w = Math.max(1, (reach * (k + 1)) / rows);
        for (let x = Math.round(cx + drift - w); x < Math.round(cx + drift + w); x += 1) {
          const side = (x + 0.5 - cx - drift) / w;
          if (k >= rows - 2 && hash8(x >> 1, i, 7) % 3 === 0) continue; // ragged tips
          let color = side < -0.35 ? needles[2] : side > 0.35 || k > rows - 3 ? needles[0] : needles[1];
          if (snow && (k < rows * 0.42 || (side < 0.1 && k < rows * 0.75 && hash8(x >> 1, y >> 1, 3) > 90))) color = side > 0.45 ? SNOW[0] : side < -0.2 ? SNOW[2] : SNOW[1];
          l.px(x, y, color);
        }
      }
    });
  }
}

// A date palm: a ringed trunk that leans, a fan of drooping fronds.
function palmTree(g, { cx, feet, top, lean, reach, leaves, dates = true }) {
  groundShadow(g, cx, feet - 2, 8, 3);
  const at = (k) => cx + lean * (1 - k) ** 1.6;
  g.part((l) => {
    for (let y = top; y < feet - 1; y += 1) {
      const k = (y - top) / (feet - top);
      const x = Math.round(at(k));
      const w = k > 0.86 ? 5 : 4;
      l.rect(x - 2, y, w, 1, (y - top) % 4 === 3 ? "#5f3f28" : "#a5743f");
      l.px(x - 2, y, "#c99355");
      l.px(x + w - 3, y, "#7a5230");
    }
  });
  const hx = at(0);
  const fronds = [[-1, 0.1], [1, 0.12], [-0.86, -0.5], [0.88, -0.45], [-0.4, -0.85], [0.45, -0.85], [-0.72, 0.5], [0.72, 0.55]];
  fronds.forEach(([dx, dy], i) => g.part((l) => {
    const n = Math.round(reach * 1.2);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const x = Math.round(hx + dx * reach * t);
      const y = Math.round(top + dy * reach * 0.62 * t + t * t * reach * 0.62);
      const thick = t < 0.15 ? 2 : t < 0.7 ? 4 : 2;
      l.rect(x, y - 1, 1, thick, leaves[1]);
      l.px(x, y - 1, leaves[2]);
      if (k % 2) l.rect(x, y + thick - 2, 1, 2, leaves[0]);
    }
  }));
  if (dates) g.part((l) => {
    ball(l, hx - 2, top + 4, 2.4, 2.6, ramp("#b5622f"));
    ball(l, hx + 3, top + 4, 2.2, 2.4, ramp("#b5622f"));
  });
}

function bareTree(g, { cx, feet, top, bark, snow = false, scrap = null }) {
  groundShadow(g, cx, feet - 2, 8, 3);
  g.part((l) => {
    tube(l, cx - 2, top + 12, 4, feet - top - 13, bark);
    l.px(cx - 3, feet - 2, bark[1]);
    l.px(cx + 2, feet - 2, bark[0]);
    const limbs = [[0, 14, -9, 4], [0, 12, 8, 2], [0, 17, 11, 11], [-5, 8, -5, 0], [-9, 5, -13, 7], [4, 7, 5, -1], [8, 3, 13, 5], [0, 12, 0, 3], [0, 18, -10, 15]];
    for (const [ax, ay, ex, ey] of limbs) stroke(l, cx + ax, top + ay, cx + ex, top + ey, bark[ax < 0 ? 2 : 1], ay > 11 ? 2 : 1);
    if (snow) for (const [, , ex, ey] of limbs) l.rect(cx + ex - 1, top + ey - 1, 3, 1, SNOW[2]);
  });
  if (scrap) scrap(g, cx, top);
}

const TREE_LOOKS = { meadow: 6, sand: 5, snow: 5, neon: 5, rust: 4, harbor: 5, orbit: 4 };
function treeArt(g, b, look, frame, big) {
  const w = g.w;
  const h = g.h;
  const cx = w / 2;
  const feet = h - 1;
  const k = big ? 1.5 : 1;
  switch (b.name) {
    case "sand":
      if (look === 4) return leafTree(g, { cx, feet, crown: 15 * k, rx: 12 * k, ry: 9 * k, leaves: ramp("#8b9a52"), trunk: ramp("#8a6a48"), trunkW: big ? 6 : 4, seed: 4 });
      return palmTree(g, { cx: cx + (look & 1 ? 2 : -1), feet, top: Math.round((9 + (look & 1) * 3) * k), lean: [-3, 3, -5, 2][look] * k, reach: (13 + (look >> 1)) * k, leaves: ramp(["#5f8f3a", "#6f9a42", "#4f8540", "#7a9a45"][look]), dates: look !== 2 });
    case "snow":
      if (look === 4) return bareTree(g, { cx, feet, top: big ? 8 : 4, bark: ramp("#8f8a92"), snow: true });
      return pineTree(g, { cx, feet, top: big ? 3 : 2 + look, half: (12 - (look & 1) * 2) * k, tiers: big ? 5 : 3 + (look & 1), needles: ramp(["#3f6f52", "#35604f", "#4a7a52", "#2f5a58"][look]), snow: true });
    case "neon": {
      if (look >= 3) {
        leafTree(g, { cx, feet: feet - 5, crown: 15 * k, rx: 11 * k, ry: 10 * k, leaves: ramp(look === 3 ? "#2f6f70" : "#5a3f8a"), trunk: ramp("#3b3460"), trunkW: big ? 6 : 4, seed: look });
        // strings of light in the leaves, a lit planter below
        for (let i = 0; i < (big ? 16 : 9); i += 1) {
          const a = i * 2.4;
          const d = 0.3 + ((i * 29) % 60) / 90;
          g.px(Math.round(cx + Math.cos(a) * 10 * k * d), Math.round(14 * k + Math.sin(a) * 9 * k * d), ["#6ff0dc", "#ff5fa2", "#ffe07a"][(i + frame) % 3]);
        }
        g.part((l) => block(l, cx - 6 * k, feet - 7, 12 * k, 7, 2, ramp("#544b86")));
        g.rect(cx - 5 * k, feet - 3, 10 * k, 1, look === 3 ? "#6ff0dc" : "#ff5fa2");
        return g;
      }
      // a hologram: light in the shape of a tree above its projector
      const color = ["#6ff0dc", "#ff5fa2", "#9d7bff"][look];
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      const rows = Math.round(25 * k);
      for (let y = 0; y < rows; y += 1) {
        const t = y / rows;
        const half = look === 1 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 11 * k : (2 + ((t * 3) % 1) * 5 + t * 6) * k;
        for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) {
          const rim = x === Math.round(cx - half) || x === Math.round(cx + half) - 1;
          if ((y + frame) % 3 === 2 && !rim) continue;
          g.px(x, y + 2, withAlpha(color, rim ? 0.9 : (x + y) % 4 === 0 ? 0.7 : 0.34));
        }
      }
      g.rect(cx - 1, rows + 2, 2, feet - rows - 7, withAlpha(color, 0.55));
      g.part((l) => {
        ball(l, cx, feet - 4, 7 * k, 3.4, ramp("#544b86"));
        l.rect(cx - 3, feet - 6, 6, 1, color);
      });
      return g;
    }
    case "rust":
      if (look === 3) return leafTree(g, { cx, feet, crown: 16 * k, rx: 11 * k, ry: 8 * k, leaves: ramp("#7d7a35"), trunk: ramp("#5a3a24"), trunkW: big ? 6 : 4, seed: 6 });
      return bareTree(g, { cx, feet, top: big ? 10 : 5, bark: ramp(["#5a4234", "#4a3a34", "#6a4a34"][look]), scrap: (gg, x, top) => {
        // somebody hung what was lying around in its branches
        gg.part((l) => ring(l, x - 7, top + 13, 3.6, 3.6, look === 1 ? "#aab1ba" : "#c96a30", 1.6));
        gg.part((l) => {
          l.rect(x + 7, top + 12, 5, 6, look === 2 ? "#ffcf4d" : "#8b919b");
          l.rect(x + 7, top + 12, 5, 1, "#dfe4ea");
          l.rect(x + 8, top + 14, 2, 1, "#3a3f47");
        });
        gg.rect(x - 7, top + 6, 1, 4, "#2b1c12");
        gg.rect(x + 9, top + 8, 1, 4, "#2b1c12");
      } });
    case "harbor": {
      if (look >= 3) return leafTree(g, { cx, feet, crown: 14 * k, rx: 12 * k, ry: 10 * k, leaves: ramp(look === 3 ? "#5f9a5a" : "#7a9f4f"), trunk: ramp("#a89a84"), trunkW: big ? 6 : 4, seed: look * 3 });
      // a shore pine: the wind has pushed its flat crown to one side
      const leaves = ramp(["#3f7a5a", "#4a8560", "#38705c"][look]);
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      g.part((l) => {
        for (let y = Math.round(12 * k); y < feet - 1; y += 1) {
          const t = (y - 12 * k) / (feet - 12 * k);
          const x = Math.round(cx + 5 * k * (1 - t) ** 1.7 - 2 * k + (1 - t) * 2);
          l.rect(x, y, big ? 5 : 3, 1, "#7a5a44");
          l.px(x, y, "#a37c5e");
          l.px(x + (big ? 4 : 2), y, "#563c30");
        }
        stroke(l, cx + 1, 18 * k, cx - 7 * k, 13 * k, "#7a5a44", big ? 2 : 1);
      });
      for (const [dx, dy, rx, ry] of [[-6, 13, 6, 3.6], [5, 12, 9, 4.2], [1, 7, 10, 4.6]]) g.part((l) => ball(l, cx + dx * k, dy * k, rx * k, ry * k, leaves, 0.8, look + dy));
      return g;
    }
    case "orbit": {
      // a tree under glass
      const leaves = ramp(["#4fae7a", "#e08fb4", "#58b89a", "#9cc65a"][look]);
      const r = big ? 21 : 14;
      const cy = big ? 28 : 18;
      groundShadow(g, cx + 1, feet - 3, r * 0.95, 4);
      g.rect(cx - 1, cy, 3, feet - 8 - cy, "#7a5a44");
      g.part((l) => {
        ball(l, cx, cy - 2 * k, 8 * k, 7 * k, leaves, 0.8, look);
        ball(l, cx - 4 * k, cy + 2 * k, 4.6 * k, 4 * k, leaves, 0.8, look + 2);
        ball(l, cx + 5 * k, cy + 2 * k, 4.2 * k, 4 * k, leaves, 0.8, look + 4);
      });
      for (let y = Math.round(cy - r); y < feet - 5; y += 1)
        for (let x = Math.round(cx - r); x < cx + r; x += 1) {
          const dy = Math.min(0, (y + 0.5 - cy) / r);
          const d = Math.hypot((x + 0.5 - cx) / r, dy);
          if (d > 1) continue;
          if (d > 0.93) g.px(x, y, y < cy && x < cx ? "#ffffff" : "#8fa6bd");
          else g.px(x, y, withAlpha("#bfeaff", 0.2));
        }
      stroke(g, cx - r * 0.62, cy - r * 0.18, cx - r * 0.3, cy - r * 0.62, "#ffffff", big ? 2 : 1);
      g.rect(cx - r * 0.68, cy + 1, 1, 5 * k, "#e8f8ff");
      g.part((l) => {
        block(l, cx - r, feet - 8, r * 2, 8, 3, ["#8f95a6", "#c9cdd8", "#ffffff"]);
        for (let x = cx - r + 3; x < cx + r - 3; x += 6) l.rect(x, feet - 3, 3, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
      });
      return g;
    }
    default: {
      // meadow
      if (look === 5) {
        // a poplar
        groundShadow(g, cx, feet - 2, 6 * k, 3);
        g.part((l) => tube(l, cx - 2, feet - 9, 4, 8, DARKWOOD));
        return g.part((l) => {
          ball(l, cx, h * 0.42, 6.4 * k, h * 0.4, ramp("#5a9a3c"), 0.9, 3);
          ball(l, cx - 1, h * 0.3, 4 * k, h * 0.25, ["#5a9a3c", "#5a9a3c", "#93c45c"], 0.8, 5);
        });
      }
      const leaves = [ramp("#4a8f38"), ramp("#5fa03c"), ramp("#3f8044"), ramp("#d08a34"), ramp("#7cb04a")][look];
      return leafTree(g, { cx, feet, crown: (look === 4 ? 14 : 15) * k, rx: (look === 2 ? 12 : 13) * k, ry: (look === 4 ? 12 : 11.5) * k, leaves, trunk: look === 4 ? ramp("#d9d4cc") : DARKWOOD, trunkW: big ? 7 : 4, seed: look * 5 + 1, fruit: look === 1 ? "#e2443f" : null, birch: look === 4 });
    }
  }
}

// ---------------------------------------------------------------- street furniture

const FLOWER_SETS = [["#e2443f", "#ffcf4d"], ["#f6e6c8", "#ffcf4d"], ["#b98be0", "#fff1a8"], ["#ff9a1a", "#7a3a1a"]];

// Flowers scattered over a green (or other) bed.
function flowerBed(l, x, y, w, h, leaves, set, seed, tall = 2) {
  for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) if (hash8(x + i, y + j, seed) > 70) l.px(x + i, y + j, leaves[hash8(i, j, seed) % 3]);
  for (let i = 1; i < w - 1; i += 3) {
    const j = y - tall + 1 + (hash8(i, 2, seed) % (h + 1));
    const color = set[hash8(i, 4, seed) % 5 === 4 ? 1 : 0];
    l.px(x + i, j + 1, leaves[0]);
    l.px(x + i, j, color);
    l.px(x + i - 1, j, color);
    l.px(x + i, j - 1, mix(color, "#ffffff", 0.35));
    l.px(x + i + 1, j, mix(color, "#1c1236", 0.15));
  }
}

const SMALL = {
  bush(g, b, look) {
    groundShadow(g, 8, 13, 6.5, 2.4);
    switch (b.name) {
      case "sand": // an agave
        return g.part((l) => {
          const c = ramp(look & 1 ? "#6f9a6a" : "#7f9a4a");
          for (const [ex, ey] of [[2, 6], [14, 6], [4, 3], [12, 3], [8, 2], [1, 10], [15, 10]]) stroke(l, 8, 12, ex, ey, c[ex < 8 ? 2 : ex === 8 ? 1 : 0], 2);
          ball(l, 8, 11.5, 3, 2.4, c);
        });
      case "neon":
        g.part((l) => {
          const c = look & 1 ? "#ff5fa2" : "#6ff0dc";
          for (const [x, top] of [[4, 6], [7, 3], [10, 5], [12, 8]]) {
            l.rect(x, top, 2, 13 - top, mix(c, "#1f1a3a", 0.62));
            l.rect(x, top, 1, 3, c);
            l.px(x, top, "#ffffff");
          }
        });
        return halo(g, 8, 6, 7, look & 1 ? "#ff5fa2" : "#6ff0dc", 0.2);
      case "rust": // brambles grown through wire
        return g.part((l) => {
          ball(l, 8, 9.5, 6, 4.4, ramp(look & 1 ? "#6a5a2a" : "#7a5230"), 1.3, look + 2);
          ring(l, 8, 8, 6, 4, "#8b919b", 1);
          ring(l, 9, 10, 4, 3, "#6b7079", 1);
        });
      case "orbit":
        g.part((l) => ball(l, 8, 9, 4, 3.6, ramp(["#4fae7a", "#8b6fe0", "#e08fb4"][look % 3]), 0.8, look));
        for (let y = 3; y < 12; y += 1) for (let x = 2; x < 14; x += 1) if (Math.hypot(x + 0.5 - 8, Math.min(0, y - 8)) < 6) g.px(x, y, withAlpha("#bfeaff", 0.25));
        ring(g, 8, 8.5, 6, 6, withAlpha("#e8f8ff", 0.8), 1);
        return g.part((l) => block(l, 2, 11, 12, 4, 1, ["#8f95a6", "#c9cdd8", "#ffffff"]));
      default: {
        const leaves = b.name === "snow" ? ramp("#4a6f55") : b.name === "harbor" ? ramp(look & 1 ? "#6f9a62" : "#8a9a58") : ramp(["#4a8f38", "#5fa03c", "#3f8044"][look % 3]);
        g.part((l) => {
          ball(l, 5.5, 9.5, 4.5, 4, leaves, 0.8, look);
          ball(l, 10.5, 9.5, 4.5, 4, leaves, 0.8, look + 3);
          ball(l, 8, 7, 5, 4.4, leaves, 0.8, look + 5);
        });
        if (b.name === "snow") {
          for (const [x, y, w] of [[5, 3, 6], [3, 5, 5], [10, 6, 4]]) g.rect(x, y, w, 2, SNOW[2]);
          g.rect(4, 7, 3, 1, SNOW[0]);
        }
        if (look % 3 === 1 || b.name === "snow") for (const [x, y] of [[4, 10], [8, 8], [11, 10], [7, 11]]) g.rect(x, y, look === 1 ? 2 : 1, 1, b.name === "snow" ? "#c0392f" : FLOWER_SETS[look % 4][0]);
        return g;
      }
    }
  },
  rock(g, b, look) {
    groundShadow(g, 8.5, 13, 6.5, 2.4);
    const stone = ramp({ meadow: "#96938c", sand: "#c59a62", snow: "#8b95a5", neon: "#544b86", rust: "#5e4a3e", harbor: "#7b8788", orbit: "#7e8290" }[b.name]);
    g.part((l) => {
      if (look % 2) {
        ball(l, 6, 9.5, 4.6, 4.2, stone, 0.35, look);
        ball(l, 11, 10.5, 3.6, 3.2, stone, 0.35, look + 1);
      } else {
        ball(l, 8, 8.6, 6, 5, stone, 0.3, look);
        l.rect(8, 6, 1, 3, stone[0]);
        l.px(9, 9, stone[0]);
      }
    });
    if (b.name === "sand") for (let x = 3; x < 13; x += 1) if (g.get(x, 9) && g.get(x, 9) !== OUTLINE) g.px(x, 9, stone[0]);
    if (b.name === "snow") for (let x = 3; x < 12; x += 1) for (let y = 2; y < 8; y += 1) if (g.get(x, y) === OUTLINE && g.get(x, y + 1) !== OUTLINE) {
      g.rect(x, y + 1, 1, 2, SNOW[2]);
      break;
    }
    if (b.name === "meadow" || b.name === "harbor") for (const [x, y] of [[4, 11], [5, 10], [11, 11], [12, 10]]) if (g.get(x, y) !== OUTLINE) g.px(x, y, b.park[0]);
    if (b.name === "neon") { g.rect(6, 7, 3, 1, look & 1 ? "#ff5fa2" : "#6ff0dc"); g.rect(12, 3, 1, 5, "#8b919b"); }
    if (b.name === "rust") for (const [x, y] of [[6, 8], [7, 9], [9, 10]]) g.px(x, y, look & 1 ? "#ffb54d" : "#c96a30");
    if (b.name === "orbit") { g.rect(6, 7, 2, 1, stone[0]); if (look % 2) g.part((l) => poly(l, [[10, 8], [12, 2], [14, 8]], "#8b6fe0")); }
    return g;
  },
  flowers(g, b, look) {
    const set = FLOWER_SETS[look % 4];
    switch (b.name) {
      case "sand":
        return g.part((l) => {
          const c = ramp("#5f9a52");
          for (const [x, y, r] of [[5, 10, 3], [11, 11, 2.6]]) {
            ball(l, x, y, r, r + 0.8, c);
            l.px(x, y, c[0]);
            l.px(x - 1, y - 3, set[0]);
            l.px(x, y - 4, set[0]);
            l.px(x + 1, y - 3, set[0]);
          }
        });
      case "snow":
        for (const [x, y] of [[3, 9], [7, 6], [11, 10], [8, 12], [13, 6]]) {
          g.rect(x, y, 1, 3, "#5f8a5a");
          g.rect(x - 1, y - 2, 3, 2, ["#ffffff", "#9a7be0", "#6f9fe8", "#e8c24a"][look % 4]);
          g.px(x, y - 1, look % 4 ? "#ffe07a" : "#cfdbe8");
        }
        return g;
      case "neon":
        for (const [x, y, k] of [[3, 8, 0], [7, 5, 1], [11, 9, 0], [13, 4, 1]]) {
          const c = [["#ff5fa2", "#6ff0dc"], ["#9d7bff", "#ffe07a"], ["#6ff0dc", "#9d7bff"], ["#ffe07a", "#ff5fa2"]][look % 4][k];
          g.rect(x, y, 1, 6, "#2a8f88");
          for (const [dx, dy] of NEIGHBOURS) g.px(x + dx, y - 1 + dy, c);
          g.px(x, y - 1, "#ffffff");
          halo(g, x + 0.5, y - 0.5, 3.4, c, 0.24);
        }
        return g;
      case "rust": // flowers in an old tyre
        groundShadow(g, 8, 12, 7, 3);
        g.part((l) => {
          ball(l, 8, 10, 6.4, 4.4, ["#1f1c24", "#34303a", "#565260"]);
          ball(l, 8, 9, 3.8, 2.2, ["#3b2413", "#4a2e1a", "#5a3a24"]);
        });
        flowerBed(g, 5, 7, 7, 2, ramp("#7a8a3a"), set, look + 3, 3);
        return g;
      case "orbit":
        for (const [x, y] of [[4, 6], [8, 4], [12, 7]]) {
          g.part((l) => l.rect(x - 1, y + 4, 3, 5, "#d4d8e2"));
          g.rect(x, y + 1, 1, 3, "#4fae7a");
          g.rect(x - 1, y - 1, 3, 2, set[0]);
          g.px(x, y - 1, set[1]);
          g.rect(x - 1, y + 7, 3, 1, "#3d7bd9");
        }
        return g;
      default:
        flowerBed(g, 2, 6, 12, 7, ramp(b.name === "harbor" ? "#7a9a5a" : "#4a8f38"), b.name === "harbor" ? [["#8f7be0", "#c9bdf5"], ["#f2f7f8", "#ffcf4d"], ["#e08fb4", "#fff1a8"], ["#e2604d", "#ffcf4d"]][look % 4] : set, look + 11, 3);
        return g;
    }
  },
  lamp(g, b, look) {
    groundShadow(g, 8, 29.5, 4, 1.8);
    const glow = b.glow;
    const post = { meadow: IRON, sand: WOODEN, snow: ramp("#3f4a5a"), neon: ramp("#4a4478"), rust: ramp("#6b4a34"), harbor: ramp("#5f6a74"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    switch (b.name) {
      case "sand":
        g.part((l) => {
          tube(l, 5, 4, 3, 26, post);
          l.rect(4, 28, 5, 3, post[1]);
          l.rect(5, 4, 8, 2, post[1]);
        });
        g.part((l) => {
          l.rect(11, 7, 1, 2, "#b08a3a");
          l.rect(10, 9, 3, 1, "#e8c24a");
          l.rect(9, 10, 5, 5, glow);
          l.rect(9, 10, 1, 5, look & 1 ? "#c8663a" : "#3d8fa0");
          l.rect(13, 10, 1, 5, look & 1 ? "#a34f2a" : "#2d6f7e");
          l.rect(10, 15, 3, 1, "#b08a3a");
        });
        return halo(g, 11.5, 12, 6, glow, 0.2);
      case "neon": {
        const c = look & 1 ? "#ff5fa2" : "#6ff0dc";
        g.part((l) => {
          tube(l, 6, 5, 3, 25, post);
          l.rect(5, 27, 5, 4, post[1]);
          l.rect(5, 2, 9, 3, post[1]);
          l.rect(6, 4, 8, 1, c);
        });
        for (let y = 7; y < 26; y += 1) g.px(6, y, withAlpha(c, 0.8));
        for (let y = 5; y < 15; y += 1) g.rect(12 - Math.min(3, (y - 5) >> 1), y, Math.min(5, 2 + ((y - 5) >> 1)), 1, withAlpha(c, 0.24 - (y - 5) * 0.02));
        return g;
      }
      case "rust":
        g.part((l) => {
          tube(l, 6, 6, 3, 24, post);
          l.rect(5, 12, 5, 2, post[2]);
          l.rect(5, 22, 5, 2, post[2]);
          l.rect(4, 28, 7, 3, post[0]);
          l.rect(6, 4, 6, 2, post[1]);
        });
        g.part((l) => {
          l.rect(9, 6, 5, 2, "#6b7079");
          l.rect(10, 8, 3, 4, "#ffcf4d");
          l.px(11, 8, "#fff6dc");
        });
        return halo(g, 11.5, 10, 6, "#ffb54d", 0.26);
      case "harbor":
        g.part((l) => {
          tube(l, 6, 4, 3, 26, post);
          l.rect(5, 26, 5, 5, look & 1 ? "#ffcf4d" : "#c8402e");
          l.rect(5, 28, 5, 1, "#f2f7f8");
          l.rect(6, 2, 7, 2, post[2]);
          l.rect(10, 4, 5, 2, post[1]);
        });
        g.rect(11, 6, 3, 1, "#fff1a8");
        return halo(g, 12.5, 7, 4, glow, 0.2);
      case "orbit":
        g.part((l) => {
          tube(l, 7, 9, 2, 21, post);
          l.rect(4, 28, 8, 3, post[1]);
        });
        g.part((l) => ring(l, 8, 6, 5, 5, look & 1 ? "#ffd9b0" : "#c8f4ff", 1.8));
        g.rect(6, 29, 4, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
        return halo(g, 8, 6, 7, look & 1 ? "#ffc890" : "#8fe3ff", 0.24);
      default: {
        // a lantern on an iron post
        g.part((l) => {
          tube(l, 7, 11, 2, 19, post);
          l.rect(5, 28, 6, 3, post[1]);
          l.rect(6, 26, 4, 2, post[2]);
          l.rect(5, 15, 6, 1, post[1]);
        });
        g.part((l) => {
          l.rect(5, 4, 6, 7, glow);
          l.rect(5, 4, 1, 7, post[1]);
          l.rect(10, 4, 1, 7, post[0]);
          l.rect(7, 5, 2, 3, "#ffffff");
          l.rect(4, 3, 8, 1, post[1]);
          l.rect(6, 1, 4, 2, post[2]);
          l.rect(5, 11, 6, 1, post[1]);
        });
        if (b.name === "snow") {
          g.rect(4, 2, 8, 1, SNOW[2]);
          g.rect(5, 1, 6, 1, SNOW[2]);
          g.rect(5, 14, 6, 1, SNOW[1]);
        } else if (look & 1) {
          g.part((l) => ball(l, 12.5, 17.5, 2.6, 2.4, ramp("#4a8f38"), 0.8, 2));
          for (const [x, y] of [[11, 16], [13, 18], [13, 16]]) g.px(x, y, "#e2443f");
        }
        return halo(g, 8, 7, 6.5, glow, 0.16);
      }
    }
  },
  bench(g, b, look) {
    groundShadow(g, 12, 13.5, 11, 2.4);
    const wood = ramp({ meadow: ["#a8703a", "#6f8f4a"][look % 2], sand: "#d8bc88", snow: "#8a5a34", neon: "#544b86", rust: "#8a5a34", harbor: ["#3f6fb3", "#d5dde0"][look % 2], orbit: "#dfe2ea" }[b.name]);
    const legs = b.name === "orbit" ? "#8f95a6" : b.name === "sand" ? "#b08f5a" : "#3a3f47";
    g.part((l) => {
      if (b.name === "sand") {
        block(l, 2, 5, 20, 9, 4, wood);
        // a rug to sit on
        l.rect(6, 5, 12, 6, look & 1 ? "#3d8fa0" : "#b5482f");
        for (let x = 7; x < 17; x += 3) l.rect(x, 6, 1, 4, "#f1d28a");
        l.rect(6, 11, 12, 1, "#f1d28a");
        return;
      }
      if (b.name === "snow") {
        ball(l, 5, 11, 3, 3, DARKWOOD);
        ball(l, 19, 11, 3, 3, DARKWOOD);
        block(l, 1, 5, 22, 6, 3, wood);
        l.rect(1, 4, 14, 2, SNOW[2]);
        l.rect(17, 4, 5, 1, SNOW[2]);
        return;
      }
      l.rect(3, 9, 2, 6, legs);
      l.rect(19, 9, 2, 6, legs);
      if (b.name === "orbit") {
        ball(l, 12, 8, 11, 5, wood);
        l.rect(3, 9, 18, 2, "#aab0be");
        return;
      }
      // back, then seat
      l.rect(1, 2, 22, 2, wood[2]);
      l.rect(1, 5, 22, 2, wood[1]);
      l.rect(1, 8, 22, 3, wood[1]);
      l.rect(1, 8, 22, 1, wood[2]);
      l.rect(1, 11, 22, 1, wood[0]);
    });
    if (b.name === "neon") g.rect(2, 10, 20, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "rust") for (const x of [3, 11, 19]) g.rect(x, 3, 1, 1, "#ffcf4d");
    if (b.name === "orbit") g.rect(5, 6, 14, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
    return g;
  },
  bin(g, b, look, frame) {
    groundShadow(g, 8, 13.5, 5.5, 2);
    if (b.name === "rust") {
      // a drum people warm their hands at
      g.part((l) => {
        tube(l, 4, 6, 8, 9, ramp("#7d4629"));
        l.rect(4, 8, 8, 1, "#5a3018");
        l.rect(5, 11, 2, 2, "#ffb54d");
        l.rect(9, 10, 1, 2, "#ff9a1a");
      });
      const tips = [[1, 4, 2], [3, 1, 3], [2, 3, 1], [4, 2, 2]][frame];
      [5, 7, 9].forEach((x, i) => {
        g.rect(x, 5 - tips[i], 2, tips[i] + 1, "#ff9a1a");
        g.rect(x, 6 - Math.ceil(tips[i] / 2), 1, Math.ceil(tips[i] / 2), "#ffe07a");
      });
      return halo(g, 8, 5, 7, "#ff9a1a", 0.16);
    }
    const color = { meadow: "#8a5a30", sand: "#c07a4a", snow: ["#3f6f52", "#3d6aa8"][look % 2], neon: "#4a4478", harbor: ["#2f5fb3", "#3f8a5a"][look % 2], orbit: "#d4d8e2" }[b.name];
    g.part((l) => {
      if (b.name === "sand") {
        ball(l, 8, 9.5, 5, 5.2, ramp(color));
        l.rect(6, 3, 4, 2, mix(color, "#ffffff", 0.2));
        l.rect(5, 8, 7, 1, look & 1 ? "#f1d28a" : "#7a3f22");
        return;
      }
      tube(l, 4, 5, 8, 10, ramp(color));
      if (b.name === "meadow") for (let y = 7; y < 15; y += 3) l.rect(4, y, 8, 1, "#5f3f28");
      l.rect(3, 3, 10, 2, mix(color, "#ffffff", 0.22));
    });
    if (b.name === "snow") g.rect(4, 2, 8, 1, SNOW[2]);
    if (b.name === "neon") g.rect(5, 8, 6, 1, look & 1 ? "#ffe07a" : "#6ff0dc");
    if (b.name === "harbor") g.rect(6, 8, 4, 3, "#f2f7f8");
    if (b.name === "orbit") { g.rect(5, 8, 6, 3, "#8a8e9c"); g.rect(5, 13, 7, 1, look & 1 ? "#f08a3c" : "#3d7bd9"); }
    return g;
  },
  crate(g, b, look) {
    groundShadow(g, 8.5, 13.5, 7, 2);
    return oneCrate(g, b, look, 1, 1, 14, 14);
  },
  crates(g, b, look) {
    groundShadow(g, 17, 28.5, 15, 3);
    oneCrate(g, b, look + 1, 1, 14, 15, 16);
    oneCrate(g, b, look, 16, 13, 15, 17);
    oneCrate(g, b, look + 2, 8 - (look % 3) * 2, 1, 15, 15);
    if (b.name === "snow") g.rect(10 - (look % 3) * 2, 1, 11, 2, SNOW[2]);
    return g;
  },
  barrel(g, b, look) {
    groundShadow(g, 8.5, 13.5, 6, 2);
    const color = { meadow: "#9a6436", sand: "#c97f4e", snow: "#7d5230", neon: ["#5a3f8a", "#2a6f78"][look % 2], rust: ["#8f4a1c", "#5f6a74"][look % 2], harbor: ["#2f6fb3", "#c8402e"][look % 2], orbit: "#e2e5ed" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      if (b.name === "sand") {
        // an amphora
        ball(l, 8, 9.5, 4.6, 5.4, c);
        l.rect(6, 2, 4, 3, c[1]);
        l.rect(5, 1, 6, 1, c[2]);
        l.rect(4, 3, 1, 4, c[2]);
        l.rect(11, 3, 1, 4, c[0]);
        l.rect(4, 9, 8, 1, "#3d6f7e");
        return;
      }
      tube(l, 3, 3, 10, 12, c);
      l.rect(4, 2, 8, 2, c[2]);
      if (b.name === "meadow" || b.name === "snow") {
        l.rect(2, 6, 12, 5, c[1]);
        l.rect(2, 6, 2, 5, c[2]);
        l.rect(12, 6, 2, 5, c[0]);
        for (const y of [5, 11]) l.rect(2, y, 12, 1, "#4a4f5a");
      } else for (const y of [6, 10]) l.rect(3, y, 10, 1, c[0]);
      l.rect(5, 2, 6, 1, c[0]);
    });
    if (b.name === "snow") g.rect(4, 1, 8, 2, SNOW[2]);
    if (b.name === "neon") { g.rect(6, 7, 4, 3, "#ffe07a"); g.rect(7, 8, 2, 1, OUTLINE); }
    if (b.name === "rust") { g.rect(4, 8, 3, 3, "#c96a30"); g.rect(9, 4, 2, 6, mix(color, "#c96a30", 0.5)); }
    if (b.name === "orbit") { g.rect(3, 7, 10, 2, look & 1 ? "#f08a3c" : "#3d7bd9"); g.rect(7, 0, 2, 2, "#8a8e9c"); }
    return g;
  },
  hydrant(g, b, look) {
    groundShadow(g, 8, 13.5, 4.5, 1.8);
    if (b.name === "meadow") {
      // a hand pump
      return g.part((l) => {
        tube(l, 6, 4, 4, 10, ramp("#4f7a5a"));
        l.rect(5, 13, 6, 2, "#8f877d");
        l.rect(7, 2, 2, 2, "#4a4f5a");
        l.rect(9, 3, 5, 1, "#4a4f5a");
        l.rect(13, 4, 1, 4, "#4a4f5a");
        l.rect(3, 7, 3, 2, "#6b8f74");
      });
    }
    if (b.name === "sand") {
      g.part((l) => block(l, 4, 6, 8, 9, 2, ramp("#d8bc88")));
      g.rect(6, 9, 4, 4, "#3d8fa0");
      g.rect(7, 10, 2, 2, "#9fe0dc");
      return g;
    }
    const color = { snow: "#c0392f", neon: "#4a4478", rust: "#7d4629", harbor: "#d8402e", orbit: "#e2e5ed" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      tube(l, 6, 5, 5, 9, c);
      ball(l, 8.5, 4.5, 2.6, 2.6, c);
      l.rect(4, 7, 9, 3, c[1]);
      l.rect(4, 7, 9, 1, c[2]);
      l.rect(5, 13, 7, 2, c[0]);
    });
    if (b.name === "rust") g.part((l) => { ring(l, 8.5, 6.5, 4.4, 4.4, "#ffcf4d", 1.4); l.rect(5, 6, 7, 1, "#ffcf4d"); });
    if (b.name === "snow") g.rect(6, 1, 5, 2, SNOW[2]);
    if (b.name === "neon") { g.rect(7, 6, 3, 5, "#6ff0dc"); g.rect(8, 7, 1, 2, "#ffffff"); }
    if (b.name === "orbit") { g.rect(7, 8, 3, 1, "#3d7bd9"); g.rect(8, 7, 1, 3, "#3d7bd9"); }
    if (b.name === "harbor") g.rect(7, 8, 3, 1, "#f2f7f8");
    return look & 1 && b.name !== "rust" ? (g.rect(6, 12, 5, 1, "#ffcf4d"), g) : g;
  },
  planter(g, b, look) {
    groundShadow(g, 16, 13.5, 15, 2.2);
    const box3 = ramp({ meadow: "#9a6436", sand: "#cfa768", snow: "#6e4a2c", neon: "#4a4478", rust: "#8b5a34", harbor: "#c6cecd", orbit: "#d9dce6" }[b.name]);
    const leaves = ramp({ meadow: "#4a8f38", sand: "#7f9a4a", snow: "#4a6f55", neon: "#2a7f78", rust: "#7a8a3a", harbor: "#5f9a5a", orbit: "#4fae7a" }[b.name]);
    g.part((l) => {
      for (let x = 4; x < 30; x += 5) ball(l, x, 6.5, 3.6, 3.4, leaves, 0.8, look + x);
    });
    const colors = b.name === "neon" ? ["#ff5fa2", "#6ff0dc", "#ffe07a"] : b.name === "snow" ? ["#c0392f", "#ffffff", "#c0392f"] : b.name === "orbit" ? ["#f08a3c", "#e08fb4", "#ffffff"] : [["#e2443f", "#ffcf4d", "#f6e6c8"], ["#b98be0", "#f6e6c8", "#e08fb4"], ["#ff9a1a", "#e2443f", "#ffcf4d"]][look % 3];
    for (let i = 0; i < 9; i += 1) {
      const x = 3 + i * 3 + (hash8(i, look, 5) & 1);
      const y = 4 + (hash8(i, look, 6) & 3);
      g.rect(x, y, 2, 2, colors[i % 3]);
      g.px(x, y, mix(colors[i % 3], "#ffffff", 0.5));
    }
    g.part((l) => {
      block(l, 1, 8, 30, 7, 2, box3);
      if (b.name === "meadow" || b.name === "snow") for (let x = 6; x < 30; x += 6) l.rect(x, 10, 1, 5, box3[0]);
      if (b.name === "sand") for (let x = 4; x < 29; x += 5) { l.px(x + 1, 11, "#3d8fa0"); l.rect(x, 12, 3, 1, "#3d8fa0"); l.px(x + 1, 13, "#3d8fa0"); }
      if (b.name === "rust") for (let x = 3; x < 30; x += 6) l.px(x, 12, "#e8b070");
      if (b.name === "harbor") for (let x = 1; x < 31; x += 8) l.rect(x, 10, 4, 4, look & 1 ? "#2f5fb3" : "#c8402e");
    });
    if (b.name === "neon") g.rect(2, 13, 28, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(2, 12, 28, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
    if (b.name === "snow") { g.rect(2, 7, 11, 2, SNOW[2]); g.rect(18, 7, 9, 2, SNOW[2]); }
    return g;
  },
  bollard(g, b, look) {
    groundShadow(g, 8, 13, 3.6, 1.6);
    const color = { meadow: "#b0aaa0", sand: "#c9a86c", snow: "#6b7688", neon: "#4a4478", rust: "#4a4f5a", harbor: "#3f4a55", orbit: "#d9dce6" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      if (b.name === "harbor") {
        // for a ship's rope
        ball(l, 8, 5.5, 4.4, 2.4, c);
        l.rect(6, 6, 4, 6, c[1]);
        l.rect(6, 6, 1, 6, c[2]);
        l.rect(5, 11, 6, 3, c[0]);
        if (look & 1) for (const y of [8, 10]) l.rect(5, y, 6, 1, "#d8b67a");
        return;
      }
      tube(l, 6, 5, 4, 9, c);
      ball(l, 8, 5, 2.4, 2.2, c);
    });
    if (b.name === "neon") g.rect(6, 7, 4, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(6, 7, 4, 2, look & 1 ? "#f08a3c" : "#8fe3ff");
    if (b.name === "rust") for (const y of [6, 10]) g.rect(6, y, 4, 2, "#ffcf4d");
    if (b.name === "snow") g.rect(6, 2, 4, 2, SNOW[2]);
    if (look & 1 && (b.name === "meadow" || b.name === "sand" || b.name === "snow")) g.rect(6, 9, 4, 1, c[0]);
    return g;
  },
  fence(g, b, look) {
    const c = FENCE[b.name];
    switch (b.name) {
      case "sand": // a low mud wall
        return g.part((l) => {
          l.rect(0, 5, 16, 3, c[2]);
          l.rect(0, 8, 16, 6, c[1]);
          l.rect(0, 13, 16, 1, c[0]);
          l.rect(look * 4 + 2, 10, 4, 1, c[0]);
          if (look === 2) l.rect(5, 3, 5, 3, c[2]);
        });
      case "rust": // corrugated sheets, each from another roof
        return g.part((l) => {
          for (let x = 0; x < 16; x += 1) l.rect(x, 2 + ((look + (x >> 3)) % 2), 1, 12, [c[2], c[1], c[0], c[1]][x % 4]);
          l.rect(0, 5, 16, 1, "#3a3f47");
          if (look === 1) l.rect(9, 7, 5, 4, "#c96a30");
          if (look === 2) l.rect(2, 8, 4, 3, "#ffcf4d");
        });
      case "neon":
        g.part((l) => {
          l.rect(0, 7, 16, 2, c[1]);
          l.rect(0, 12, 16, 1, c[0]);
          l.rect(1, 4, 3, 10, c[2]);
          l.rect(3, 4, 1, 10, c[0]);
        });
        g.rect(0, 7, 16, 1, look === 1 ? "#ff5fa2" : "#6ff0dc");
        return g;
      case "orbit":
        g.part((l) => {
          l.rect(0, 5, 16, 2, c[2]);
          l.rect(0, 10, 16, 1, c[1]);
          l.rect(6, 4, 3, 10, c[1]);
          l.rect(6, 4, 1, 10, c[2]);
        });
        g.rect(6, 5, 3, 2, look === 1 ? "#f08a3c" : "#3d7bd9");
        return g;
      default:
        g.part((l) => {
          l.rect(0, 6, 16, 2, c[1]);
          l.rect(0, 10, 16, 2, c[1]);
          l.rect(0, 6, 16, 1, c[2]);
          if (b.name === "meadow") for (let x = 1; x < 16; x += 5) {
            l.rect(x, 4 - (look === x % 3 ? 1 : 0), 3, 11, c[1]);
            l.rect(x, 4, 1, 10, c[2]);
            l.px(x + 1, 3, c[2]);
          } else {
            l.rect(6, 3, 4, 11, c[1]);
            l.rect(6, 3, 1, 11, c[2]);
            l.rect(9, 3, 1, 11, c[0]);
          }
        });
        if (b.name === "snow") { g.rect(0, 5, 5, 1, SNOW[2]); g.rect(6, 2, 4, 2, SNOW[2]); g.rect(11, 5, 4 - look, 1, SNOW[2]); }
        if (b.name === "harbor" && look === 1) g.part((l) => ring(l, 8, 8, 4.6, 4.6, "#e2604d", 2));
        return g;
    }
  },
  fencev(g, b, look) {
    const c = FENCE[b.name];
    g.part((l) => {
      if (b.name === "sand" || b.name === "rust") {
        l.rect(5, 0, 6, 16, c[1]);
        l.rect(5, 0, 2, 16, c[2]);
        l.rect(10, 0, 1, 16, c[0]);
        if (b.name === "rust") for (let y = 1; y < 16; y += 4) l.rect(5, y, 6, 1, c[0]);
        else l.rect(7, 3 + look * 4, 3, 1, c[0]);
        return;
      }
      l.rect(7, 0, 2, 16, c[1]);
      l.rect(7, 0, 1, 16, c[2]);
      l.rect(6, 1, 4, 11, c[1]);
      l.rect(6, 1, 1, 11, c[2]);
      l.rect(9, 1, 1, 11, c[0]);
      l.rect(6, 1, 4, 2, c[2]);
    });
    if (b.name === "neon") g.rect(7, 0, 1, 16, look === 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(6, 4, 4, 2, look === 1 ? "#f08a3c" : "#3d7bd9");
    if (b.name === "snow") { g.rect(6, 0, 4, 3 + look, SNOW[2]); }
    if (b.name === "meadow" || b.name === "harbor") if (look) g.rect(7, 6 + look * 2, 2, 1, c[0]);
    return g;
  },
};
const FENCE = { meadow: ramp("#d6c2a0"), sand: ramp("#d9b982"), snow: ramp("#7d5636"), neon: ramp("#4a4478"), rust: ramp("#8a7466"), harbor: ramp("#dfe6e6", 0.3, 0.5), orbit: ["#9a9fb0", "#cfd3de", "#ffffff"] };

function oneCrate(g, b, look, x, y, w, h) {
  const top = Math.max(3, Math.round(h * 0.28));
  const n = look % 3;
  switch (b.name) {
    case "sand": // woven baskets
      g.part((l) => {
        ball(l, x + w / 2, y + h * 0.58, w / 2 - 0.5, h * 0.42, ramp(["#c9a05a", "#b5863f", "#d9b878"][n]));
        for (let j = Math.round(y + h * 0.4); j < y + h - 1; j += 2) for (let i = x + (j % 4 ? 1 : 3); i < x + w - 1; i += 4) if (l.get(i, j)) l.rect(i, j, 2, 1, "#8f6a3c");
        ball(l, x + w / 2, y + h * 0.34, w / 2 - 1, h * 0.2, ramp(["#b5622f", "#7a9a45", "#e8c24a"][n]), 1.2, look);
      });
      return g;
    case "snow":
      if (n === 1) { // split firewood
        return g.part((l) => {
          for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) {
            const cx = x + 2.6 + i * (w / 3) + (j % 2 ? 0.6 : 0);
            const cy = y + h - 3 - j * (h / 3.4);
            ball(l, cx, cy, w / 6 + 0.2, h / 6 + 0.2, ramp("#c08a54"));
            l.px(Math.round(cx), Math.round(cy), "#7d5230");
          }
        });
      }
      break;
    case "neon":
      g.part((l) => {
        block(l, x, y, w, h, top, ramp(["#4a4478", "#2f5a6a", "#6a3560"][n]));
        for (let i = x + 2; i < x + w - 2; i += 3) l.rect(i, y + top + 2, 1, h - top - 4, "#231f3a");
      });
      g.rect(x + 1, y + top, w - 2, 1, ["#6ff0dc", "#ffe07a", "#ff5fa2"][n]);
      return g;
    case "harbor":
      if (n === 1) { // a fish box on ice
        g.part((l) => {
          block(l, x, y + 1, w, h - 1, top + 2, ramp("#4f8fd0"));
          l.rect(x + 1, y + 2, w - 2, top, "#dff2fa");
          for (let i = 0; i < 3; i += 1) l.rect(x + 2 + i * 4, y + 2 + (i & 1), 3, 2, "#8fa3b0");
          l.rect(x + 3, y + top + 6, w - 6, 1, "#2f5fb3");
        });
        return g;
      }
      break;
    case "orbit":
      g.part((l) => {
        block(l, x, y, w, h, top, ["#8f95a6", "#c9cdd8", "#ffffff"]);
        l.rect(x + 2, y + top + 3, w - 5, Math.max(2, h - top - 6), ["#3d7bd9", "#f08a3c", "#5a5e6c"][n]);
        l.rect(x + 3, y + top + 4, 3, 1, "#ffffff");
      });
      return g;
    case "rust":
      g.part((l) => {
        const c = ramp(["#6b7079", "#8f4a1c", "#5a6a4a"][n]);
        block(l, x, y, w, h, top, c);
        l.rect(x + 1, y + top + 2, w - 2, 1, c[0]);
        for (const i of [x + 1, x + w - 3]) l.rect(i, y + top + 4, 2, 2, "#ffcf4d");
        l.rect(x + 5, y + top + 5, 4, 2, "#2b1c12");
      });
      return g;
    default:
  }
  const wood = ramp(b.name === "harbor" ? ["#b89a6a", "#b89a6a", "#8f7a5a"][n] : ["#b07a42", "#9a6436", "#c08f55"][n]);
  g.part((l) => {
    block(l, x, y, w, h, top, wood);
    for (let i = x + 4; i < x + w - 1; i += 5) l.rect(i, y, 1, top, wood[1]);
    l.rect(x, y + top + 1, w, 2, wood[2]);
    l.rect(x, y + h - 3, w, 2, wood[2]);
    l.rect(x, y + top, w, 1, wood[0]);
    stroke(l, x + 2, y + top + 3, x + w - 3, y + h - 4, wood[0]);
    l.rect(x, y + top, 1, h - top, wood[2]);
  });
  if (b.name === "snow") g.rect(x, y, w, top - 1, SNOW[2]);
  if (b.name === "harbor" && n === 2) g.rect(x + 4, y + top + 4, 6, 3, "#c8402e");
  return g;
}

// A round thing with a flat top seen from above: basins, tanks, bases.
function drum(l, cx, cy, rx, ry, wall, [dk, md, lt], top = lt) {
  for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
    const dx = (x + 0.5 - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = ry * Math.sqrt(1 - dx * dx);
    l.rect(x, Math.round(cy), 1, Math.round(half + wall), dx < -0.62 ? lt : dx > 0.4 ? dk : md);
    l.rect(x, Math.round(cy - half), 1, Math.max(1, Math.round(half * 2)), top);
  }
}
const word = (g, str, cx, y, color, options = {}) => text(g, str, Math.round(cx - textWidth(str, "3x5") / 2), y, color, { font: "3x5", ...options });
function wheel(l, cx, cy, r, tyre = "#2b2b36", hub = "#9aa1ad") {
  ball(l, cx, cy, r, r, [tyre, tyre, mix(tyre, "#ffffff", 0.18)]);
  ball(l, cx, cy, r * 0.45, r * 0.45, ramp(hub));
}
function spoked(l, cx, cy, r, color = "#7a4a26") {
  ring(l, cx, cy, r, r, color, 1.6);
  for (let i = 0; i < 4; i += 1) stroke(l, cx - 0.5 + Math.cos((i * Math.PI) / 4) * (r - 1), cy - 0.5 + Math.sin((i * Math.PI) / 4) * (r - 1), cx - 0.5 - Math.cos((i * Math.PI) / 4) * (r - 1), cy - 0.5 - Math.sin((i * Math.PI) / 4) * (r - 1), color);
}
// An awning: stripes that end in scallops.
function awning(l, x, y, w, h, colorA, colorB, stripe = 6) {
  for (let i = 0; i < w; i += 1) {
    const color = Math.floor(i / stripe) & 1 ? colorB : colorA;
    const inStripe = i % stripe;
    const drop = inStripe === 0 || inStripe === stripe - 1 ? 0 : 1;
    l.rect(x + i, y, 1, h + drop, color);
    l.rect(x + i, y, 1, 1, mix(color, "#ffffff", 0.35));
    l.rect(x + i, y + h - 2, 1, 2 + drop, mix(color, "#1c1236", 0.22));
  }
}

const STALL_CLOTH = {
  meadow: [["#c8402e", "#f6e6c8"], ["#4a8f5a", "#f6e6c8"], ["#e0a63a", "#fff6dc"]], sand: [["#3d8fa0", "#f1d8a4"], ["#b5482f", "#f1c25a"], ["#7a4a8a", "#f1d8a4"]],
  snow: [["#b5402f", "#ffffff"], ["#3d6aa8", "#ffffff"], ["#4a7a5a", "#ffffff"]], neon: [["#ff5fa2", "#2c2749"], ["#2a8f88", "#2c2749"], ["#6a4ad0", "#2c2749"]],
  rust: [["#8a6a4a", "#6b5238"], ["#a8501e", "#50545c"], ["#5a6a4a", "#7e7a5a"]], harbor: [["#2f5fb3", "#f2f7f8"], ["#c8402e", "#f2f7f8"], ["#e0a63a", "#f2f7f8"]], orbit: [["#3d7bd9", "#f4f6fb"], ["#f08a3c", "#f4f6fb"], ["#4fae7a", "#f4f6fb"]],
};
const GOODS = {
  meadow: [["#e2443f", "#f1a13a", "#6faf3a"], ["#e8c24a", "#c97f4e", "#f6e6c8"], ["#b98be0", "#e2443f", "#ffcf4d"]], sand: [["#e08a2a", "#b5402f", "#e8c24a"], ["#7a4a8a", "#3d8fa0", "#c8663a"], ["#c97f4e", "#8f5a3a", "#e0b070"]],
  snow: [["#b5742f", "#f6e6c8", "#c0392f"], ["#7d5230", "#ffffff", "#e8c24a"], ["#c0392f", "#4a7a5a", "#f6e6c8"]], neon: [["#ffe07a", "#ff5fa2", "#6ff0dc"], ["#ff9a6a", "#fff1a8", "#6ff0dc"], ["#9d7bff", "#ff5fa2", "#ffe07a"]],
  rust: [["#aab1ba", "#c96a30", "#6b7079"], ["#ffcf4d", "#6b7079", "#aab1ba"], ["#8b919b", "#8f4a1c", "#ffcf4d"]], harbor: [["#9fb4c4", "#f08a7a", "#7f98a8"], ["#e2604d", "#9fb4c4", "#f2f7f8"], ["#f0b08a", "#9fb4c4", "#6f8fa8"]], orbit: [["#8fe3ff", "#f08a3c", "#9cc65a"], ["#e08fb4", "#8fe3ff", "#ffffff"], ["#9cc65a", "#f08a3c", "#8b6fe0"]],
};

const BIG = {
  stall(g, b, look, frame) {
    const n = look % 3;
    const [ca, cb] = STALL_CLOTH[b.name][n];
    const goods = GOODS[b.name][n];
    const wood = b.name === "neon" ? ramp("#4a4478") : b.name === "orbit" ? ["#8f95a6", "#c9cdd8", "#ffffff"] : b.name === "rust" ? ramp("#6b7079") : b.name === "harbor" ? ramp("#b0a48c") : WOODEN;
    groundShadow(g, 25, 36.5, 22, 3);
    g.part((l) => {
      l.rect(4, 12, 2, 26, wood[1]);
      l.rect(42, 12, 2, 26, wood[0]);
      l.rect(5, 14, 38, 9, b.name === "neon" ? "#191430" : mix(wood[0], "#1c1236", 0.45));
    });
    // who sells: a head behind the counter would be somebody, so only what hangs there
    for (let i = 0; i < 6; i += 1) {
      const x = 8 + i * 6;
      g.rect(x, 15, 1, 2, "#16121f");
      g.rect(x - 1, 17, 3, 2 + (i & 1), goods[i % 3]);
    }
    g.part((l) => {
      block(l, 2, 22, 44, 16, 6, wood);
      if (b.name === "sand") {
        for (let x = 4; x < 44; x += 1) l.rect(x, 29, 1, 7 - ((x >> 1) & 1), Math.floor(x / 5) & 1 ? ca : cb);
        l.rect(4, 31, 40, 1, "#f1d28a");
      } else if (b.name !== "neon" && b.name !== "orbit") for (let x = 9; x < 44; x += 8) l.rect(x, 28, 1, 9, wood[0]);
    });
    // the counter's trays
    for (let i = 0; i < 3; i += 1) {
      const x = 4 + i * 14;
      g.rect(x, 23, 12, 4, b.name === "harbor" ? "#e6f4fa" : mix(wood[0], "#1c1236", 0.2));
      for (let k = 0; k < 4; k += 1) {
        const c = goods[(i + (b.name === "sand" ? 0 : k >> 1)) % 3];
        if (b.name === "sand") poly(g, [[x + 1, 27], [x + 6, 20], [x + 11, 27]], goods[i]);
        else if (b.name === "harbor") { g.rect(x + 1 + k * 3, 24 + (k & 1), 3, 1, c); g.px(x + 1 + k * 3, 23 + (k & 1), mix(c, "#1c1236", 0.3)); }
        else { g.rect(x + 1 + k * 3, 23, 2, 3, c); g.px(x + 1 + k * 3, 23, mix(c, "#ffffff", 0.5)); }
      }
      if (b.name === "sand") for (let k = 0; k < 4; k += 1) g.px(x + 5 - k, 21 + k, mix(goods[i], "#ffffff", 0.4));
    }
    g.part((l) => {
      if (b.name === "snow") {
        // a wooden hut's roof under snow
        poly(l, [[0, 15], [5, 3], [43, 3], [48, 15]], WOODEN[1]);
        poly(l, [[0, 12], [5, 2], [43, 2], [48, 12]], SNOW[1]);
        for (let x = 1; x < 47; x += 1) l.rect(x, 11, 1, 2 + (hash8(x >> 1, look, 3) % 3), SNOW[x % 7 === 0 ? 0 : 1]);
        l.rect(6, 2, 32, 2, SNOW[2]);
      } else awning(l, 1, 3, 46, b.name === "rust" ? 9 : 10, ca, cb, b.name === "rust" ? 11 : 6);
    });
    if (b.name === "rust") { g.rect(17, 6, 5, 4, "#50545c"); g.rect(33, 5, 4, 5, "#c9a06a"); }
    if (b.name === "neon") {
      const on = frame !== 1;
      g.part((l) => l.rect(9, 0, 30, 8, "#16121f"));
      word(g, ["RAMEN", "TEA", "SYNTH"][n], 24, 2, on ? "#ffe07a" : "#8f7a3a");
      for (const x of [3, 43]) { g.part((l) => ball(l, x + 1, 17, 2.6, 3.4, ["#c23a3a", "#ff6a4a", "#ffd08a"])); halo(g, x + 1, 17, 6, "#ff6a4a", 0.18); }
      g.rect(3, 36, 42, 1, ca);
    }
    if (b.name === "snow") { // steam from the kettle
      for (let k = 0; k < 4; k += 1) g.rect(24 + (((k + frame) >> 1) & 1) * 2 + k % 2, 19 - k * 2 - (frame & 1), 2, 1, withAlpha("#ffffff", 0.75 - k * 0.12));
    }
    if (b.name === "orbit") { g.part((l) => l.rect(16, 29, 16, 7, "#16202e")); g.rect(18, 31, 5, 1, "#8fe3ff"); g.rect(18, 33, 11, 1, "#4a90b0"); }
    return g;
  },

  fountain(g, b, look, frame) {
    const stone = { meadow: ramp("#c4b8a4"), sand: ramp("#dcc08c"), snow: ramp("#aab5c6"), neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#b9c1c1"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    const water = { snow: ["#cfe8f6", "#eaf6fc", "#a8cfe6"], neon: ["#15245a", "#6ff0dc", "#0f1a40"], rust: ["#ff8a1a", "#ffe07a", "#c9480c"], orbit: ["#4a3a8a", "#b9a0ff", "#3b2f6b"] }[b.name] ?? [b.water[0], mix(b.water[1], "#ffffff", 0.4), b.water[2]];
    groundShadow(g, 33, 46, 30, 16);
    g.part((l) => drum(l, 32, 40, 29, 15, 8, stone, stone[2]));
    // the basin
    for (let y = 27; y < 54; y += 1) for (let x = 5; x < 59; x += 1) {
      const d = ((x + 0.5 - 32) / 26) ** 2 + ((y + 0.5 - 40) / 12.4) ** 2;
      if (d > 1) continue;
      const wave = b.name === "snow" ? 0 : Math.sin(Math.sqrt(d) * 15 - frame * (Math.PI / 2));
      g.px(x, y, d > 0.9 && y < 40 ? mix(water[2], "#1c1236", 0.35) : wave > 0.78 ? water[1] : wave < -0.7 ? water[2] : water[0]);
    }
    ring(g, 32, 40, 26, 12.4, OUTLINE, 0.7);
    if (b.name === "sand") for (let i = 0; i < 18; i += 1) {
      const x = Math.round(5 + i * 3.1);
      const y = Math.round(40 + 15 * Math.sqrt(Math.max(0, 1 - ((x - 32) / 29) ** 2)) + 3);
      g.rect(x, y, 2, 2, i & 1 ? "#3d8fa0" : "#c8663a");
    }
    if (b.name === "neon" || b.name === "orbit") for (let i = 0; i < 56; i += 1) {
      const x = 4 + i;
      const y = Math.round(40 + 15 * Math.sqrt(Math.max(0, 1 - ((x - 32) / 29) ** 2)) + 4);
      g.px(x, y, b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : "#3d7bd9");
    }
    if (b.name === "rust") {
      // a crucible pours glowing metal
      g.part((l) => {
        l.rect(8, 6, 4, 34, "#50545c");
        l.rect(8, 6, 1, 34, "#8b919b");
        l.rect(8, 5, 26, 4, "#6b7079");
        l.rect(8, 5, 26, 1, "#aab1ba");
        l.rect(30, 9, 1, 4, "#aab1ba");
      });
      g.part((l) => {
        poly(l, [[21, 13], [41, 13], [38, 26], [24, 26]], "#5a3a30");
        l.rect(21, 13, 20, 2, "#ffb54d");
        poly(l, [[21, 15], [25, 15], [27, 26], [24, 26]], "#8a5a48");
      });
      for (let y = 15; y < 40; y += 1) g.rect(39 + ((y + frame) % 5 === 0 ? 1 : 0), y, 3, 1, (y + frame) % 4 ? "#ffcf4d" : "#fff1a8");
      for (let i = 0; i < 5; i += 1) g.px(36 + ((i * 7 + frame * 3) % 11), 36 - ((i * 5 + frame * 2) % 7), "#ffe07a");
      halo(g, 40, 38, 13, "#ff9a1a", 0.2);
      return g;
    }
    if (b.name === "orbit") {
      // water that floats
      g.part((l) => drum(l, 32, 38, 7, 3, 4, stone, "#8fe3ff"));
      const lift = [0, 1, 2, 1][frame];
      g.part((l) => ball(l, 32, 20 - lift, 9, 8.6, ["#5a48b0", "#8b6fe0", "#d9ccff"]), { outline: "#3b2f6b" });
      for (let i = 0; i < 4; i += 1) g.rect(27 + i * 3, 31 + ((i + frame) % 3), 1, 2, "#b9a0ff");
      ring(g, 32, 20 - lift, 14, 4, withAlpha("#8fe3ff", 0.8), 1);
      return halo(g, 32, 20, 15, "#8b6fe0", 0.14);
    }
    // two bowls on a column
    g.part((l) => { tube(l, 29, 22, 6, 18, stone); drum(l, 32, 38, 6, 2.5, 3, stone, stone[1]); });
    g.part((l) => drum(l, 32, 25, 13, 4.5, 3, stone, stone[2]));
    for (let x = 21; x < 43; x += 1) for (let y = 22; y < 29; y += 1) if (((x + 0.5 - 32) / 11) ** 2 + ((y + 0.5 - 25) / 3.2) ** 2 <= 1) g.px(x, y, (x + y + frame) % 5 ? water[0] : water[1]);
    g.part((l) => { tube(l, 30, 14, 4, 11, stone); ball(l, 32, 12.5, 3.4, 3, stone); });
    if (b.name === "harbor") g.part((l) => { l.rect(31, 1, 2, 14, "#3d4650"); l.rect(28, 5, 8, 2, "#3d4650"); ring(l, 32, 11, 5.5, 5, "#3d4650", 1.8); });
    if (b.name === "snow") {
      // frozen as it fell
      for (const [x, y, n] of [[20, 28, 9], [23, 30, 6], [27, 31, 10], [33, 31, 7], [37, 31, 11], [41, 29, 8], [43, 28, 5]]) {
        g.rect(x, y, 2, n - 2, "#dff2fb");
        g.rect(x, y + n - 2, 1, 2, "#ffffff");
        g.rect(x + 1, y, 1, n - 3, "#9cc9e4");
      }
      g.part((l) => ball(l, 32, 11, 6, 3, SNOW));
      for (let x = 20; x < 44; x += 1) if (hash8(x, 1, 4) > 60) g.rect(x, 21 + Math.round(Math.abs(x - 32) / 6), 1, 2, SNOW[2]);
      for (let i = 0; i < 26; i += 1) g.rect(6 + i * 2, Math.round(40 - 15 * Math.sqrt(Math.max(0, 1 - ((6 + i * 2 - 32) / 29) ** 2))), 2, 2, SNOW[2]);
      return g;
    }
    const drop = b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : water[1];
    for (const side of [-1, 1]) {
      // over the top, then over the bowl's lip
      for (let k = 0; k < 12; k += 1) if ((k + frame) % 4 !== 3) g.rect(32 + side * Math.round(1 + k * 0.62), Math.round(8 + (k * k) / 9), 1, 2, drop);
      for (let k = 0; k < 14; k += 1) if ((k + frame) % 4 !== 2) for (const at of [11, 7]) g.px(32 + side * (at + Math.round(k / 5)), 28 + k - (at === 7 ? 0 : 1), k > 11 ? "#ffffff" : withAlpha(drop, 0.85));
    }
    for (let i = 0; i < 4; i += 1) g.px(30 + i, 6 - ((i + frame) & 1), drop);
    if (b.name === "neon") halo(g, 32, 24, 18, drop, 0.12);
    return g;
  },

  statue(g, b, look) {
    const stone = { meadow: ramp("#b9b2a8"), sand: ramp("#d3ab6c"), snow: ramp("#a5b0c0"), neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#aab4b6"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    groundShadow(g, 17, 45, 14, 2.6);
    g.part((l) => { block(l, 3, 34, 26, 13, 4, stone); });
    g.part((l) => block(l, 7, 29, 18, 9, 3, stone));
    g.rect(11, 41, 10, 3, b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : b.name === "orbit" ? "#3d7bd9" : "#c9a24a");
    g.rect(11, 43, 10, 1, stone[0]);
    switch (b.name) {
      case "sand":
        if (look & 1) { // an obelisk
          g.part((l) => {
            poly(l, [[12, 30], [14, 6], [18, 6], [20, 30]], stone[1]);
            poly(l, [[12, 30], [14, 6], [15, 6], [15, 30]], stone[2]);
            poly(l, [[17, 6], [18, 6], [20, 30], [18, 30]], stone[0]);
            poly(l, [[14, 6], [16, 1], [18, 6]], "#ffcf4d");
          });
          for (let y = 11; y < 28; y += 4) g.rect(15, y, 2 + ((y >> 2) & 1), 1, stone[0]);
          return g;
        }
        return g.part((l) => { // a sitting cat
          ball(l, 16, 24, 6.5, 7, stone);
          tube(l, 11, 20, 3, 11, stone);
          tube(l, 16, 20, 3, 11, stone);
          ball(l, 14.5, 13, 5, 4.6, stone);
          poly(l, [[10, 10], [11, 4], [14, 9]], stone[2]);
          poly(l, [[15, 9], [18, 4], [19, 10]], stone[1]);
          l.rect(12, 13, 1, 1, "#3d8fa0");
          l.rect(16, 13, 1, 1, "#3d8fa0");
          l.rect(10, 18, 9, 1, "#ffcf4d");
        });
      case "snow": {
        // a snowman somebody dressed
        g.part((l) => { ball(l, 16, 25, 8, 6.6, SNOW); });
        g.part((l) => { ball(l, 16, 15.5, 6, 5.4, SNOW); });
        g.part((l) => { l.rect(10, 5, 12, 2, "#3a3f47"); l.rect(12, 1, 8, 5, "#3a3f47"); l.rect(12, 4, 8, 1, "#c0392f"); });
        g.rect(13, 13, 1, 2, OUTLINE);
        g.rect(18, 13, 1, 2, OUTLINE);
        g.rect(15, 15, 4, 1, "#ff9a1a");
        g.rect(11, 19, 10, 2, look & 1 ? "#3d6aa8" : "#c0392f");
        g.rect(19, 21, 2, 4, look & 1 ? "#3d6aa8" : "#c0392f");
        for (const y of [23, 26]) g.rect(15, y, 2, 1, OUTLINE);
        stroke(g, 23, 22, 28, 16, "#6e5640");
        stroke(g, 9, 22, 4, 17, "#6e5640");
        return g;
      }
      case "harbor":
        return g.part((l) => { // the anchor
          const c = ramp(look & 1 ? "#4a5560" : "#3d5f8a");
          ring(l, 16, 5, 3.4, 3.4, c[1], 1.5);
          l.rect(15, 8, 3, 20, c[1]);
          l.rect(15, 8, 1, 20, c[2]);
          l.rect(9, 11, 15, 3, c[1]);
          l.rect(9, 11, 15, 1, c[2]);
          for (let a = 0.12; a < 3.03; a += 0.05) l.rect(Math.round(15 + Math.cos(a) * 10), Math.round(18 + Math.sin(a) * 10), 3, 3, a > 1.6 ? c[1] : c[0]);
          poly(l, [[2, 21], [5, 14], [9, 21]], c[2]);
          poly(l, [[23, 21], [27, 14], [30, 21]], c[0]);
        });
      case "rust":
        return g.part((l) => { // a gear as tall as a person
          const c = ramp(look & 1 ? "#c96a30" : "#8b919b");
          for (let i = 0; i < 8; i += 1) {
            const a = (i * Math.PI) / 4;
            l.rect(Math.round(16 + Math.cos(a) * 11) - 2, Math.round(16 + Math.sin(a) * 11) - 2, 5, 5, a > 3.4 || a < 0.3 ? c[2] : c[0]);
          }
          ball(l, 16.5, 16.5, 10.6, 10.6, c);
          ball(l, 16.5, 16.5, 5, 5, [c[0], c[0], c[0]]);
          ball(l, 16.5, 16.5, 3, 3, ["#3a3f47", "#3a3f47", "#50545c"]);
        });
      case "orbit":
        g.part((l) => { // the first one here, with the flag
          ball(l, 14, 11, 5.6, 5.4, stone);
          l.rect(9, 15, 10, 9, stone[1]);
          l.rect(9, 15, 2, 9, stone[2]);
          l.rect(10, 23, 3, 7, stone[1]);
          l.rect(15, 23, 3, 7, stone[0]);
          l.rect(18, 16, 5, 3, stone[1]);
        });
        g.rect(11, 9, 7, 5, look & 1 ? "#f08a3c" : "#ffcf4d");
        g.rect(12, 10, 2, 1, "#ffffff");
        g.part((l) => { l.rect(23, 3, 1, 27, "#8f95a6"); l.rect(24, 3, 7, 5, "#3d7bd9"); l.rect(24, 5, 7, 1, "#ffffff"); });
        return g;
      default: {
        // a robot with its hammer: whoever built the first house here (in light, at night)
        const c = b.name === "neon" ? (look & 1 ? ["#8f2f62", "#ff5fa2", "#ffd0e4"] : ["#2a8f88", "#6ff0dc", "#e0fffa"]) : look & 1 ? ramp("#8fae9c") : stone;
        const draw = (l) => {
          l.rect(15, 1, 2, 3, c[1]);
          block(l, 10, 4, 12, 9, 2, c);
          block(l, 9, 14, 14, 9, 2, c);
          l.rect(11, 23, 4, 7, c[1]);
          l.rect(17, 23, 4, 7, c[0]);
          l.rect(5, 14, 4, 8, c[2]);
          l.rect(23, 9, 3, 9, c[1]);
          l.rect(22, 3, 8, 4, c[1]);
          l.rect(25, 6, 2, 6, c[0]);
        };
        if (b.name === "neon") {
          const l = gridSurface(32, 48);
          draw(l);
          for (let y = 0; y < 30; y += 1) for (let x = 0; x < 32; x += 1) if (l.get(x, y)) g.px(x, y, withAlpha(l.get(x, y), y % 3 === 2 ? 0.35 : 0.78));
          halo(g, 16, 15, 15, c[1], 0.1);
        } else g.part(draw);
        g.rect(12, 8, 2, 2, b.name === "neon" ? "#ffffff" : c[0]);
        g.rect(18, 8, 2, 2, b.name === "neon" ? "#ffffff" : c[0]);
        if (b.name === "meadow" && !(look & 1)) for (const [x, y] of [[8, 33], [9, 35], [23, 30], [24, 33], [4, 40], [5, 42]]) g.rect(x, y, 2, 2, "#6f9f4a");
        return g;
      }
    }
  },

  billboard(g, b, look, frame) {
    const n = look % 3;
    const leg = b.name === "neon" || b.name === "rust" || b.name === "harbor" ? IRON : b.name === "orbit" ? ["#8f95a6", "#c9cdd8", "#ffffff"] : WOODEN;
    groundShadow(g, 32, 53.5, 27, 2);
    g.part((l) => { tube(l, 11, 34, 4, 21, leg); tube(l, 49, 34, 4, 21, leg); if (b.name === "rust" || b.name === "harbor") { stroke(l, 14, 53, 50, 40, leg[1]); } });
    const paper = { meadow: ["#f6e6c8", "#cfe3b8", "#f3d9a0"], sand: ["#f1d8a4", "#3d8fa0", "#b5482f"], snow: ["#dfeaf5", "#3d6aa8", "#f4ead8"], neon: ["#1d1440", "#0f1f3a", "#2a0f33"], rust: ["#c9a06a", "#50545c", "#8f4a1c"], harbor: ["#2f5fb3", "#f2f7f8", "#ffcf4d"], orbit: ["#10182c", "#1a1240", "#0f2a30"] }[b.name][n];
    g.part((l) => { l.rect(2, 4, 60, 34, leg[1]); l.rect(2, 4, 60, 1, leg[2]); l.rect(4, 6, 56, 30, paper); });
    const art = {
      meadow: () => {
        [() => {
          poly(g, [[10, 32], [22, 14], [34, 32]], "#6faf5a");
          poly(g, [[24, 32], [38, 18], [52, 32]], "#4a8f4a");
          ball(g, 47, 13, 4, 4, ["#f1a13a", "#ffcf4d", "#fff1a8"]);
        }, () => { ball(g, 20, 21, 8, 8, ramp("#d8402e")); g.rect(20, 10, 2, 5, "#5f3f28"); g.rect(22, 11, 5, 2, "#4a8f38"); }, () => { poly(g, [[8, 28], [30, 14], [34, 28]], "#e8b83a"); for (const [x, y] of [[16, 25], [24, 21], [29, 25]]) g.rect(x, y, 3, 2, "#b5842a"); }][n]();
        word(g, ["RIVER FAIR", "CIDER", "CHEESE"][n], n ? 44 : 32, n ? 18 : 8, "#6b3a22");
      },
      sand: () => {
        const ink = n ? "#f8e6c2" : "#7a3f22";
        ball(g, 46, 16, 6, 6, n === 1 ? ["#ffcf4d", "#ffe07a", "#fff6dc"] : ["#e08a2a", "#ffb54d", "#ffe07a"]);
        poly(g, [[4, 36], [20, 22], [38, 36]], n ? mix(paper, "#1c1236", 0.25) : "#d8a860");
        word(g, ["BAZAAR", "OASIS", "SILK ROAD"][n], 24, 11, ink);
      },
      snow: () => {
        poly(g, [[8, 34], [24, 12], [40, 34]], n === 1 ? "#dfeaf5" : "#8fa6c4");
        poly(g, [[19, 19], [24, 12], [29, 19], [24, 22]], "#ffffff");
        poly(g, [[30, 34], [44, 20], [58, 34]], n === 1 ? "#a9c4e4" : "#b9cbe0");
        word(g, ["SKI", "HOT TEA", "SLEDS"][n], 46, 10, n === 1 ? "#ffffff" : "#b5402f");
      },
      neon: () => {
        const c = ["#ff5fa2", "#6ff0dc", "#ffe07a"][n];
        const c2 = ["#6ff0dc", "#ffe07a", "#ff5fa2"][n];
        for (let y = 7; y < 36; y += 3) g.rect(4, y, 56, 1, withAlpha(c, 0.1));
        if (n === 0) {
          ring(g, 18, 21, 9, 9, c, 2);
          g.rect(12 + frame * 3, 20, 4, 3, c2);
        } else if (n === 1) { for (let i = 0; i < 6; i += 1) g.rect(9 + i * 4, 31 - ((i * 5 + frame * 4) % 17), 3, (i * 5 + frame * 4) % 17 + 2, i & 1 ? c : c2); } else { poly(g, [[9, 30], [19, 11], [29, 30]], c); poly(g, [[14, 28], [19, 18], [24, 28]], paper); }
        word(g, ["LOOP", "PULSE", "DREAM"][n], 45, 13, frame === 2 ? "#ffffff" : c2);
        g.rect(35, 22, 6 + frame * 5, 2, c);
        g.rect(35, 27, 20 - frame * 3, 1, c2);
        for (const [x, y, w, h] of [[2, 4, 60, 1], [2, 37, 60, 1], [2, 4, 1, 34], [61, 4, 1, 34]]) g.rect(x, y, w, h, c);
      },
      rust: () => {
        const ink = n === 0 ? "#3a2412" : "#ffcf4d";
        ring(g, 17, 21, 9, 9, ink, 3);
        for (let i = 0; i < 6; i += 1) g.rect(Math.round(16 + Math.cos(i * 1.05) * 10), Math.round(20 + Math.sin(i * 1.05) * 10), 3, 3, ink);
        word(g, ["IRON", "STEEL", "SCRAP"][n], 43, 13, ink);
        word(g, ["WORKS", "BUY 2", "PAID"][n], 43, 22, ink);
        g.rect(50, 28, 9, 7, mix(paper, "#1c1236", 0.3));
        g.rect(5, 6, 6, 5, "#a8501e");
      },
      harbor: () => {
        const ink = n === 0 ? "#f2f7f8" : "#234a8e";
        for (let x = 4; x < 60; x += 1) g.rect(x, 31 + (Math.floor(x / 4) & 1), 1, 5 - (Math.floor(x / 4) & 1), n === 0 ? "#4f80d6" : "#58b0c8");
        poly(g, [[10, 26], [30, 26], [27, 31], [13, 31]], n === 2 ? "#c8402e" : "#ff9a1a");
        poly(g, [[20, 10], [20, 25], [29, 25]], n === 0 ? "#f2f7f8" : "#2f5fb3");
        word(g, ["FERRY", "FISH", "DOCK 9"][n], 45, 12, ink);
        word(g, ["10:00", "DAILY", "OPEN"][n], 45, 21, ink);
      },
      orbit: () => {
        for (let i = 0; i < 16; i += 1) g.px(6 + ((i * 23) % 52), 8 + ((i * 11) % 26), "#c9e9f8");
        ball(g, 20, 22, 9, 9, ramp(["#c8603a", "#4f80d6", "#9cc65a"][n]));
        if (n !== 1) ring(g, 20, 22, 14, 4, "#e8d8b0", 1.2);
        word(g, ["MARS", "HOME", "DOME 4"][n], 45, 13, "#8fe3ff");
        g.rect(37, 21, 16, 1, "#3d7bd9");
        word(g, ["2 DAYS", "CALL", "GREEN"][n], 45, 25, "#f4f6fb");
      },
    }[b.name];
    art();
    if (b.name === "snow") { g.rect(3, 2, 42, 3, SNOW[2]); g.rect(49, 3, 12, 2, SNOW[2]); g.rect(3, 5, 9, 1, SNOW[0]); }
    if (b.name === "neon") halo(g, 32, 21, 31, ["#ff5fa2", "#6ff0dc", "#ffe07a"][n], 0.07);
    if (b.name === "meadow" || b.name === "sand" || b.name === "harbor") for (const x of [12, 32, 52]) {
      g.rect(x, 1, 1, 3, "#3a3f47");
      g.rect(x - 1, 1, 3, 1, "#fff1a8");
    }
    return g;
  },
};

// ---------------------------------------------------------------- landmarks, boats, what's parked

Object.assign(BIG, {
  landmark(g, b, look, frame) {
    groundShadow(g, 34, 91, 26, 4.5);
    switch (b.name) {
      case "sand": {
        // a tall slender tower, tiles in bands, a gallery on top
        const c = ramp(look & 1 ? "#e4c48e" : "#dcb47a");
        const tile = look & 1 ? ["#c8663a", "#f1c25a"] : ["#3d8fa0", "#9fe0dc"];
        const band = (l, x, y, w, h) => { l.rect(x, y, w, h, tile[0]); for (let i = 0; i < w; i += 3) l.px(x + i, y + (h >> 1), tile[1]); };
        g.part((l) => { block(l, 14, 68, 36, 27, 4, c); band(l, 14, 74, 36, 3); });
        g.part((l) => { l.rect(27, 82, 10, 13, "#5a3a24"); ball(l, 32, 82, 5, 5, ["#5a3a24", "#5a3a24", "#5a3a24"]); l.rect(31, 80, 1, 15, "#7a5230"); });
        for (const x of [18, 43]) { g.rect(x, 82, 4, 7, "#4a3020"); g.rect(x + 1, 81, 2, 1, "#4a3020"); g.rect(x + 1, 84, 1, 3, "#ffcf6b"); }
        g.part((l) => { tube(l, 22, 34, 20, 36, c); band(l, 22, 38, 20, 3); band(l, 22, 62, 20, 3); });
        for (let y = 44; y < 60; y += 5) for (let x = 25; x < 40; x += 5) { g.rect(x + ((y / 5) & 1) * 2, y, 2, 3, c[0]); }
        g.part((l) => {
          l.rect(18, 30, 28, 5, c[1]);
          l.rect(18, 30, 28, 1, c[2]);
          l.rect(18, 34, 28, 1, c[0]);
          for (let x = 19; x < 46; x += 4) l.rect(x, 26, 2, 4, c[2]);
        });
        g.part((l) => { tube(l, 25, 16, 14, 14, c); for (const x of [27, 31, 35]) l.rect(x, 20, 2, 8, "#5a3a24"); });
        g.part((l) => { ball(l, 32, 14, 9, 8, ramp(tile[0])); l.rect(22, 14, 20, 3, c[1]); l.rect(22, 14, 20, 1, c[2]); });
        g.part((l) => { l.rect(31, 1, 2, 6, "#ffcf4d"); ball(l, 32, 3, 1.8, 1.8, ["#d9a13a", "#ffcf4d", "#fff1a8"]); });
        // a pennant in the desert wind
        for (let i = 0; i < 12; i += 1) g.rect(33 + i, 2 + Math.round(Math.sin(i * 0.7 + frame * 1.57) * 1), 1, Math.max(1, 4 - (i >> 2)), i & 1 ? tile[0] : mix(tile[0], "#ffffff", 0.2));
        return g;
      }
      case "snow": {
        // a lift tower: chairs pass on the cable
        const c = ramp("#5f7288");
        g.part((l) => { block(l, 18, 82, 28, 12, 4, ramp("#8b95a5")); });
        g.part((l) => {
          stroke(l, 22, 82, 29, 24, c[2], 3);
          stroke(l, 42, 82, 35, 24, c[0], 3);
          for (let y = 32; y < 80; y += 12) {
            const k = (y - 24) / 58;
            const kk = (y + 12 - 24) / 58;
            stroke(l, 29 - 7 * k, y, 35 + 7 * Math.min(1, kk), Math.min(82, y + 12), c[1], 1);
            stroke(l, 35 + 7 * k, y, 29 - 7 * Math.min(1, kk), Math.min(82, y + 12), c[1], 1);
          }
        });
        g.rect(0, 19, 64, 1, "#2b2b36");
        g.part((l) => {
          l.rect(12, 21, 40, 4, c[1]);
          l.rect(12, 21, 40, 1, c[2]);
          for (const x of [15, 24, 38, 47]) ball(l, x, 20, 2.6, 2.6, ["#2b2b36", "#4a4f5a", "#8b919b"]);
        });
        for (let i = 0; i < 2; i += 1) {
          const x = ((frame * 4 + i * 32 + look * 6) % 64) - 0;
          g.rect(x, 20, 1, 9, "#2b2b36");
          g.part((l) => {
            l.rect(x - 4, 36, 10, 2, "#c0392f");
            l.rect(x - 4, 29, 1, 8, "#4a4f5a");
            l.rect(x + 5, 29, 1, 8, "#4a4f5a");
            l.rect(x - 4, 29, 10, 1, "#4a4f5a");
            l.rect(x - 3, 31, 8, 4, "#e0604f");
          });
        }
        g.rect(13, 17, 11, 2, SNOW[2]);
        g.rect(40, 18, 12, 2, SNOW[2]);
        for (let x = 17; x < 47; x += 1) g.rect(x, 80 + (hash8(x >> 1, 2, 3) & 1), 1, 3, SNOW[2]);
        g.part((l) => { l.rect(26, 60, 12, 9, look & 1 ? "#e8c24a" : "#3d6aa8"); });
        word(g, String(look + 3), 32, 62, look & 1 ? "#3a2412" : "#ffffff");
        return g;
      }
      case "neon": {
        // a relay tower with a turning globe of light
        const a = look & 1 ? "#ff5fa2" : "#6ff0dc";
        const z = look & 1 ? "#ffe07a" : "#ff5fa2";
        const c = ramp("#3b3460");
        g.part((l) => { block(l, 12, 70, 40, 25, 5, c); for (let x = 16; x < 50; x += 8) l.rect(x, 80, 5, 8, "#1a1530"); });
        for (let x = 16, i = 0; x < 50; x += 8, i += 1) if ((i + look) % 3) g.rect(x + 1, 81, 3, 6, i & 1 ? "#ffe07a" : a);
        g.rect(12, 77, 40, 1, a);
        g.part((l) => {
          poly(l, [[22, 71], [27, 34], [37, 34], [42, 71]], c[1]);
          poly(l, [[22, 71], [27, 34], [29, 34], [26, 71]], c[2]);
          poly(l, [[38, 71], [35, 34], [37, 34], [42, 71]], c[0]);
        });
        for (let y = 38; y < 70; y += 6) g.rect(29, y, 6, 2, (y / 6 + frame) % 3 < 1 ? "#ffffff" : withAlpha(z, 0.9));
        g.part((l) => { l.rect(20, 31, 24, 4, c[2]); l.rect(20, 33, 24, 2, c[0]); });
        for (let y = 2; y < 30; y += 1) for (let x = 18; x < 46; x += 1) {
          const dx = (x + 0.5 - 32) / 13.5;
          const dy = (y + 0.5 - 16) / 13.5;
          const d = dx * dx + dy * dy;
          if (d > 1) continue;
          const lon = Math.asin(Math.max(-1, Math.min(1, dx / Math.sqrt(Math.max(0.01, 1 - dy * dy))))) + (frame * Math.PI) / 18;
          const land = smooth(Math.round(lon * 9 + 40), y, 5, 77 + look) > 0.56;
          const mesh = Math.abs((((lon * 6) / Math.PI) % 1) - 0.0) < 0.12 || y % 7 === 2;
          g.px(x, y, withAlpha(d > 0.88 ? "#ffffff" : land ? z : a, d > 0.88 ? 0.85 : land ? 0.8 : mesh ? 0.6 : 0.2));
        }
        ring(g, 32, 17, 18, 5, withAlpha(z, 0.7), 1);
        return halo(g, 32, 17, 24, a, 0.1);
      }
      case "rust": {
        // the great chimney
        const c = ramp(look & 1 ? "#9a5a38" : "#a86842");
        g.part((l) => {
          block(l, 10, 74, 44, 21, 5, ramp("#7d4629"));
          for (let y = 82; y < 94; y += 3) for (let x = 10 + ((y / 3) & 1) * 4; x < 53; x += 8) l.rect(x, y, 1, 1, "#5a3018");
        });
        g.part((l) => {
          l.rect(26, 82, 12, 13, "#2b1c12");
          l.rect(27, 84, 10, 10, ["#ff8a1a", "#ffb54d"][frame & 1]);
          l.rect(29, 87, 6, 7, "#ffe07a");
          for (let x = 28; x < 38; x += 3) l.rect(x, 83, 1, 11, "#2b1c12");
        });
        g.part((l) => {
          for (let y = 27; y < 76; y += 1) {
            const half = 7 + ((y - 27) / 49) * 4.5;
            const x0 = Math.round(32 - half);
            const w = Math.round(half * 2);
            l.rect(x0, y, w, 1, c[1]);
            l.rect(x0, y, Math.round(w * 0.2), 1, c[2]);
            l.rect(x0 + Math.round(w * 0.7), y, w - Math.round(w * 0.7), 1, c[0]);
            if (y % 3 === 0) for (let x = x0 + ((y / 3) & 1) * 3; x < x0 + w; x += 6) l.rect(x, y, 3, 1, c[0]);
          }
          for (const y of [38, 52, 66]) { const half = 8 + ((y - 27) / 49) * 4.5; l.rect(Math.round(32 - half), y, Math.round(half * 2), 2, "#3a3f47"); }
          l.rect(23, 24, 18, 4, c[2]);
          l.rect(23, 27, 18, 1, c[0]);
          l.rect(26, 24, 12, 2, "#1c120c");
        });
        for (let y = 30; y < 74; y += 4) g.rect(38, y, 3, 1, "#8b919b");
        for (let k = 0; k < 6; k += 1) {
          const age = (k + frame / 4) % 6;
          const r = 2.4 + age * 0.9;
          const x = 32 + age * 3.4;
          const y = 22 - age * 3.2;
          if (y > r - 1) ball(g, x, y, r, r * 0.8, [withAlpha("#4a3a34", 0.8 - age * 0.1), withAlpha("#6b5a50", 0.8 - age * 0.1), withAlpha("#93807a", 0.8 - age * 0.1)]);
        }
        return g;
      }
      case "harbor": {
        const red = look & 1 ? "#2f5fb3" : "#c8402e";
        const w = ramp("#e6ecec", 0.3, 0.6);
        const r = ramp(red);
        g.part((l) => { drum(l, 32, 82, 24, 7, 6, ramp("#8b9698")); });
        g.part((l) => { block(l, 40, 70, 16, 17, 6, w); l.rect(40, 70, 16, 6, r[1]); l.rect(40, 70, 16, 1, r[2]); l.rect(45, 79, 5, 8, "#4a5560"); });
        g.part((l) => {
          for (let y = 30; y < 84; y += 1) {
            const half = 8 + ((y - 30) / 54) * 4;
            const x0 = Math.round(29 - half);
            const n = Math.round(half * 2);
            const c = Math.floor((y - 30) / 11) & 1 ? w : r;
            l.rect(x0, y, n, 1, c[1]);
            l.rect(x0, y, Math.round(n * 0.22), 1, c[2]);
            l.rect(x0 + Math.round(n * 0.72), y, n - Math.round(n * 0.72), 1, c[0]);
          }
          l.rect(26, 74, 6, 10, "#3a4650");
          for (const y of [46, 60]) l.rect(28, y, 3, 5, "#3a4650");
        });
        g.part((l) => { l.rect(18, 27, 22, 4, "#4a5560"); for (let x = 18; x < 40; x += 3) l.rect(x, 24, 1, 3, "#8b9698"); });
        const lit = ["#fff1a8", "#ffffff", "#fff1a8", "#ffe07a", "#e8b84a", "#ffe07a"][frame];
        g.part((l) => { l.rect(22, 15, 14, 12, lit); for (const x of [22, 28, 35]) l.rect(x, 15, 1, 12, "#4a5560"); });
        g.part((l) => { ball(l, 29, 14, 9, 6, r); l.rect(19, 14, 20, 2, r[0]); l.rect(28, 4, 2, 4, "#4a5560"); });
        // the beam sweeps round
        const sweep = [1, 0.4, 0, -0.4, 0, 0.4][frame];
        const side = frame < 2 || frame === 5 ? 1 : -1;
        if (Math.abs(sweep) > 0) for (let i = 0; i < 26; i += 1) {
          const x = side > 0 ? 38 + i : 20 - i;
          const half = 1.5 + i * 0.22 * Math.abs(sweep);
          if (x >= 0 && x < 64) g.rect(x, Math.round(20 - half), 1, Math.round(half * 2), withAlpha("#fff1a8", Math.round((0.42 - i * 0.012) * 20) / 20));
        }
        return g;
      }
      case "orbit": {
        // the dish listens round the sky
        const c = ["#9a9fb0", "#dfe2ea", "#ffffff"];
        const stripe = look & 1 ? "#f08a3c" : "#3d7bd9";
        g.part((l) => drum(l, 32, 78, 23, 8, 9, c, "#c9cdd8"));
        for (let x = 12; x < 52; x += 7) g.rect(x, Math.round(83 + 8 * Math.sqrt(1 - ((x - 32) / 23) ** 2)) - 1, 4, 2, stripe);
        g.part((l) => { tube(l, 26, 44, 12, 34, c); l.rect(26, 56, 12, 3, stripe); l.rect(29, 64, 6, 14, "#4a4f62"); });
        g.rect(31, 68, 2, 2, "#8fe3ff");
        const a = (frame / 8) * Math.PI * 2;
        const face = Math.cos(a); // 1 towards us, -1 away
        const turn = Math.sin(a);
        const rx = 6 + Math.abs(face) * 18;
        const cx = 32 + turn * 5;
        g.part((l) => {
          ball(l, cx - turn * 3, 27, rx, 21, face > 0 ? ["#6d7286", "#8f95a6", "#b9bdc9"] : ["#aab0be", "#dfe2ea", "#ffffff"]);
          if (face >= 0) {
            ball(l, cx + turn * 1.5, 27, Math.max(2, rx - 2), 19, ["#ffffff", "#d4d8e2", "#a2a8b8"]);
            ring(l, cx + turn * 1.5, 27, Math.max(2, rx * 0.6), 11, "#b4b9c7", 1);
          }
          else { stroke(l, cx, 12, cx, 42, "#aab0be", 1); stroke(l, cx - rx * 0.7, 27, cx + rx * 0.7, 27, "#aab0be", 1); }
        });
        if (face >= -0.1) {
          g.part((l) => { stroke(l, cx, 27, cx + turn * 14, 25, "#5a5e6c", 1); ball(l, cx + turn * 15, 25, 2.4, 2.4, ["#c46a24", "#f08a3c", "#ffc890"]); });
        }
        if (frame & 1) g.rect(31, 90, 2, 2, "#ff5a4a");
        return g;
      }
      default: {
        // the windmill
        const wall = look & 1 ? ramp("#d9b48a") : ramp("#efe4cc");
        const cap = ramp(look & 1 ? "#5f7d8c" : "#b5482f");
        g.part((l) => {
          for (let y = 36; y < 94; y += 1) {
            const half = 11 + ((y - 36) / 58) * 8;
            const x0 = Math.round(32 - half);
            const n = Math.round(half * 2);
            l.rect(x0, y, n, 1, wall[1]);
            l.rect(x0, y, Math.round(n * 0.2), 1, wall[2]);
            l.rect(x0 + Math.round(n * 0.74), y, n - Math.round(n * 0.74), 1, wall[0]);
          }
          for (let y = 84; y < 94; y += 3) for (let x = 14 + ((y / 3) & 1) * 3; x < 50; x += 6) l.rect(x, y, 5, 2, y & 1 ? "#a39c92" : "#b9b2a8");
        });
        g.part((l) => { l.rect(27, 79, 10, 15, "#7a4a26"); l.rect(28, 78, 8, 1, "#7a4a26"); l.rect(31, 80, 1, 14, "#5a341a"); l.px(34, 87, "#ffcf4d"); });
        for (const [x, y] of [[22, 66], [38, 62], [29, 54]]) g.part((l) => {
          l.rect(x, y, 6, 6, "#ffe07a");
          l.rect(x + 3, y, 1, 6, "#6b4226");
          l.rect(x, y + 3, 6, 1, "#6b4226");
        });
        g.part((l) => { ball(l, 32, 34, 13, 11, cap); l.rect(18, 35, 28, 3, cap[0]); for (let x = 21; x < 44; x += 5) l.rect(x, 27, 1, 8, cap[0]); });
        // four sails, a sixth of a quarter turn per frame
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2 + (frame * Math.PI) / 12 + 0.3;
          const ux = Math.cos(a);
          const uy = Math.sin(a);
          g.part((l) => {
            const p = (along, side) => [32 + ux * along - uy * side, 33 + uy * along + ux * side];
            poly(l, [p(8, 1), p(30, 1), p(30, 7), p(8, 7)], "#fff6dc");
            for (const k of [13, 18, 23, 28]) stroke(l, ...p(k, 1), ...p(k, 6), "#c9a878");
            stroke(l, 32, 33, ...p(31, 0), "#6b4226", 2);
          });
        }
        g.part((l) => ball(l, 32.5, 33.5, 3, 3, ["#5a341a", "#8a5a30", "#c98f4e"]));
        return g;
      }
    }
  },

  boat(g, b, look, frame) {
    const n = look % 3;
    const bob = b.name === "snow" ? 0 : frame & 1;
    const y = 26 + bob;
    const hull = (l, color, x0, x1, deep, top = "#8a5a30") => {
      const c = ramp(color);
      poly(l, [[x0, y], [x1, y], [x1 - 6, y + deep], [x0 + 5, y + deep]], c[1]);
      poly(l, [[x0 + 3, y + deep - 3], [x1 - 4, y + deep - 3], [x1 - 6, y + deep], [x0 + 5, y + deep]], c[0]);
      l.rect(x0, y - 1, x1 - x0, 2, c[2]);
      l.rect(x0 + 3, y - 3, x1 - x0 - 6, 2, top);
    };
    // what it does to the water
    const wake = withAlpha(b.name === "snow" ? "#ffffff" : mix(b.water[1], "#ffffff", 0.4), 0.75);
    if (b.name !== "snow") for (let i = 0; i < 3; i += 1) {
      g.rect(4 + i * 4 + frame, 36 + i, 16 - i * 2, 1, wake);
      g.rect(36 - i * 2 - frame, 36 + i, 20 - i * 3, 1, wake);
    }
    switch (b.name) {
      case "sand":
        g.part((l) => hull(l, ["#a3502a", "#7a4a26", "#3d6f7e"][n], 4, 58, 9));
        g.part((l) => { l.rect(28, 3 + bob, 2, 22, "#7a4a26"); stroke(l, 14, 4 + bob, 44, 0 + bob, "#7a4a26", 1); });
        return g.part((l) => {
          poly(l, [[14, 5 + bob], [44, 1 + bob], [50, 22 + bob], [31, 23 + bob]], "#f8ecd0");
          poly(l, [[14, 5 + bob], [24, 4 + bob], [38, 23 + bob], [31, 23 + bob]], "#dcc79a");
          if (n) stroke(l, 27, 10 + bob, 46, 9 + bob, n === 1 ? "#c8663a" : "#3d8fa0", 2);
        });
      case "snow": // frozen in until spring
        groundShadow(g, 31, 35, 27, 3, 0.2);
        g.part((l) => hull(l, ["#b5402f", "#3d6aa8", "#5f7d5a"][n], 6, 56, 9));
        g.part((l) => {
          for (let x = 8; x < 54; x += 1) l.rect(x, 22 - Math.round(Math.sin((x - 8) / 14.6) * 5 + (hash8(x >> 2, n, 1) & 1)), 1, 6, x > 44 ? SNOW[0] : SNOW[1]);
        });
        for (let x = 10; x < 40; x += 1) g.px(x, 18 - Math.round(Math.sin((x - 8) / 14.6) * 4), SNOW[2]);
        for (let i = 0; i < 9; i += 1) g.rect(3 + i * 6, 35 + (i & 1), 7, 2, SNOW[i & 1 ? 1 : 2]);
        stroke(g, 46, 24, 58, 12, "#6e4a2c", 1);
        return g;
      case "neon": {
        const c = ["#ff5fa2", "#6ff0dc", "#ffe07a"][n];
        for (let i = 0; i < 5; i += 1) g.rect(8 + i * 2, 34 + i, 46 - i * 4, 1, withAlpha(c, 0.5 - i * 0.08));
        g.part((l) => hull(l, "#3b3460", 4, 60, 8, "#544b86"));
        g.part((l) => {
          l.rect(14, 14 + bob, 32, 9, "#4a4478");
          l.rect(12, 11 + bob, 36, 3, "#544b86");
          for (let x = 17; x < 44; x += 6) l.rect(x, 16 + bob, 4, 5, (x + n) % 4 ? "#ffe07a" : "#1a1530");
        });
        g.rect(12, 13 + bob, 36, 1, c);
        g.rect(6, y + 4, 52, 1, c);
        for (const x of [16, 24, 32, 40]) { g.rect(x, 8 + bob, 1, 3, "#16121f"); g.rect(x - 1, 6 + bob, 3, 3, x % 16 ? "#ff6a4a" : c); }
        return g;
      }
      case "rust": // a coal barge
        g.part((l) => hull(l, ["#8f4a1c", "#50545c", "#5f6a3a"][n], 2, 62, 10, "#3a3f47"));
        g.part((l) => { for (const [x, r] of [[14, 7], [24, 8], [34, 7]]) ball(l, x, 23 + bob, r, r * 0.8, ["#16121f", "#2b2b36", "#565260"], 0.9, x); });
        g.part((l) => {
          l.rect(45, 12 + bob, 12, 12, "#9a5a38");
          l.rect(44, 10 + bob, 14, 2, "#b8734c");
          l.rect(47, 15 + bob, 4, 4, "#ffb54d");
          l.rect(52, 3 + bob, 3, 8, "#3a3f47");
        });
        for (let k = 0; k < 3; k += 1) g.rect(52 - k * 3 - frame, 1 + bob - (k ? 1 : 0), 3, 2, withAlpha("#93807a", 0.7 - k * 0.2));
        return g;
      case "harbor": { // a trawler
        const c = ["#c8402e", "#2f5fb3", "#3f8a6a"][n];
        g.part((l) => { hull(l, c, 3, 61, 11, "#b0a48c"); poly(l, [[50, y - 1], [62, y - 5], [60, y + 2]], ramp(c)[1]); l.rect(8, y + 3, 44, 1, "#f2f7f8"); });
        g.part((l) => {
          l.rect(32, 13 + bob, 15, 11, "#f2f7f8");
          l.rect(46, 13 + bob, 1, 11, "#b4c0c5");
          l.rect(31, 11 + bob, 17, 2, c);
          l.rect(34, 15 + bob, 4, 4, "#58b0c8");
          l.rect(40, 15 + bob, 4, 4, "#58b0c8");
        });
        g.part((l) => { l.rect(20, 2 + bob, 2, 22, "#8f6f3f"); stroke(l, 21, 6 + bob, 9, 18 + bob, "#8f6f3f", 1); });
        stroke(g, 21, 3 + bob, 34, 12 + bob, "#3d4650");
        stroke(g, 21, 3 + bob, 5, 24 + bob, "#3d4650");
        g.part((l) => { l.rect(10, 20 + bob, 8, 4, "#ff9a1a"); ball(l, 27, 22 + bob, 2.6, 2.6, ramp("#e2604d")); });
        return g;
      }
      case "orbit": {
        const c = ["#f08a3c", "#3d7bd9", "#4fae7a"][n];
        for (let i = 0; i < 4; i += 1) g.rect(12 + i * 3, 35 + i, 38 - i * 6, 1, withAlpha("#b9a0ff", 0.6 - i * 0.12));
        g.part((l) => { ball(l, 31, 25 + bob, 27, 7, ["#9a9fb0", "#dfe2ea", "#ffffff"]); l.rect(6, 25 + bob, 50, 2, c); });
        g.part((l) => ball(l, 36, 17 + bob, 11, 8, ["#3d7bb0", "#8fe3ff", "#e8fbff"]));
        g.part((l) => { l.rect(7, 12 + bob, 3, 12, "#c9cdd8"); l.rect(4, 11 + bob, 9, 2, c); });
        return g;
      }
      default: // a rowing boat, a punt with a sail, a boat full of apples
        g.part((l) => hull(l, ["#a3502a", "#3f7a8a", "#5f8a3a"][n], 7, 56, 9, "#c99355"));
        if (n === 1) {
          g.part((l) => l.rect(30, 3 + bob, 2, 21, "#7a4a26"));
          g.part((l) => { poly(l, [[33, 4 + bob], [33, 21 + bob], [50, 21 + bob]], "#fff6dc"); poly(l, [[29, 7 + bob], [29, 21 + bob], [17, 21 + bob]], "#e2443f"); });
        }
        else {
          g.part((l) => { l.rect(20, 21 + bob, 5, 3, "#7a4a26"); l.rect(38, 21 + bob, 5, 3, "#7a4a26"); });
          stroke(g, 26, 20 + bob, 12, 35 + bob, "#6b4226", 2);
          stroke(g, 34, 20 + bob, 46, 35 + bob, "#6b4226", 2);
          if (n === 2) g.part((l) => { l.rect(26, 18 + bob, 10, 6, "#b07a42"); for (let i = 0; i < 4; i += 1) l.rect(27 + i * 2, 16 + bob + (i & 1), 2, 2, "#e2443f"); });
        }
        return g;
    }
  },

  parked(g, b, look) {
    const n = look % 3;
    groundShadow(g, 24, 28.5, 22, 2.6);
    switch (b.name) {
      case "sand":
        if (n === 1) { // a camel resting beside its load
          g.part((l) => {
            const c = ramp("#c99355");
            ball(l, 27, 20, 13, 7.5, c);
            ball(l, 27, 12.5, 5.4, 5, c);
            l.rect(9, 9, 4, 13, c[1]);
            l.rect(9, 9, 1, 13, c[2]);
            ball(l, 14, 20, 5, 4, c);
            ball(l, 8.5, 8, 5, 3, c);
            l.rect(17, 25, 18, 4, c[0]);
            l.rect(39, 17, 2, 6, c[0]);
          });
          g.rect(6, 7, 1, 1, OUTLINE);
          g.part((l) => { l.rect(21, 10, 12, 11, "#b5482f"); for (let y = 12; y < 20; y += 3) l.rect(21, y, 12, 1, "#f1c25a"); l.rect(21, 20, 12, 1, "#3d8fa0"); });
          return g;
        }
        // an old pickup with carpets on it
        g.part((l) => {
          const c = ramp(["#5f9a94", "", "#d9a24a"][n]);
          poly(l, [[20, 6], [33, 6], [38, 15], [20, 15]], c[1]);
          l.rect(20, 6, 13, 1, c[2]);
          l.rect(2, 15, 44, 9, c[1]);
          l.rect(2, 15, 44, 2, c[2]);
          l.rect(2, 22, 44, 2, c[0]);
          l.rect(2, 13, 17, 2, c[2]);
        });
        g.part((l) => { l.rect(4, 8, 14, 3, "#b5482f"); l.rect(3, 11, 16, 3, "#7a4a8a"); l.rect(4, 9, 2, 1, "#f1c25a"); l.rect(12, 9, 2, 1, "#f1c25a"); });
        poly(g, [[24, 8], [32, 8], [35, 14], [24, 14]], "#cfeef2");
        g.rect(28, 8, 1, 7, "#4f7f7a");
        g.rect(44, 17, 2, 3, "#fff1a8");
        g.rect(8, 20, 8, 1, "#a8501e");
        for (const x of [10, 37]) g.part((l) => wheel(l, x + 0.5, 25, 4.6, "#2b2b36", "#c9a878"));
        return g;
      case "snow":
        if (n === 1) { // a snowmobile
          g.part((l) => {
            l.rect(4, 22, 28, 6, "#2b2b36");
            for (let x = 6; x < 31; x += 4) l.rect(x, 26, 2, 1, "#6b7079");
            stroke(l, 30, 28, 45, 28, "#8b95a5", 2);
            stroke(l, 38, 21, 40, 27, "#8b95a5", 1);
          });
          g.part((l) => {
            poly(l, [[6, 22], [8, 16], [24, 16], [30, 11], [40, 17], [42, 22]], "#c0392f");
            poly(l, [[24, 16], [30, 11], [40, 17], [28, 17]], "#e8685a");
            l.rect(7, 14, 16, 3, "#2b2b36");
          });
          stroke(g, 30, 11, 27, 5, "#3a3f47", 2);
          poly(g, [[31, 10], [33, 4], [37, 13]], withAlpha("#dff2fb", 0.8));
          g.rect(40, 18, 2, 2, "#fff1a8");
          return g;
        }
        // a sled with logs or presents
        g.part((l) => {
          stroke(l, 3, 28, 40, 28, "#4a2e1a", 2);
          stroke(l, 40, 28, 45, 21, "#4a2e1a", 2);
          for (const x of [10, 22, 34]) l.rect(x, 22, 2, 6, "#6e4a2c");
          l.rect(5, 19, 36, 3, "#a87146");
          l.rect(5, 19, 36, 1, "#c99a6a");
        });
        if (n === 0) g.part((l) => {
          for (const [x, y] of [[10, 15], [18, 15], [26, 15], [34, 15], [14, 9], [22, 9], [30, 9]]) {
            ball(l, x + 0.5, y + 0.5, 4, 3.6, ramp("#a8703a"));
            ball(l, x + 0.5, y + 0.5, 2, 1.8, ["#e0b684", "#e0b684", "#e0b684"]);
          }
        });
        else g.part((l) => {
          l.rect(8, 9, 12, 10, "#3d6aa8");
          l.rect(13, 9, 2, 10, "#ffe07a");
          l.rect(21, 12, 9, 7, "#4a7a5a");
          l.rect(25, 12, 1, 7, "#ffffff");
          l.rect(31, 8, 8, 11, "#c0392f");
          l.rect(31, 13, 8, 1, "#ffffff");
        });
        for (let x = 9; x < 34; x += 1) if (hash8(x >> 1, n, 2) > 90) g.rect(x, n ? 8 : 5, 1, 2, SNOW[2]);
        return g;
      case "neon": {
        const [body, line] = [["#c23a78", "#ff5fa2"], ["#2a7f88", "#6ff0dc"], ["#5a4ab0", "#ffe07a"]][n];
        const c = ramp(body);
        for (let i = 0; i < 4; i += 1) g.rect(5 + i, 27 + i, 38 - i * 2, 1, withAlpha(line, 0.6 - i * 0.12));
        g.part((l) => {
          poly(l, [[9, 15], [16, 7], [31, 7], [40, 15]], c[1]);
          l.rect(16, 7, 15, 1, c[2]);
          poly(l, [[2, 24], [3, 16], [9, 14], [40, 14], [46, 18], [46, 24]], c[1]);
          l.rect(5, 15, 38, 1, c[2]);
          l.rect(2, 22, 44, 2, c[0]);
        });
        poly(g, [[12, 14], [17, 9], [23, 9], [23, 14]], "#1a2244");
        poly(g, [[25, 14], [25, 9], [30, 9], [36, 14]], "#1a2244");
        stroke(g, 14, 13, 18, 9, "#8fb4ff");
        stroke(g, 27, 13, 30, 10, "#8fb4ff");
        g.rect(43, 18, 3, 2, "#fff1a8");
        g.rect(2, 17, 2, 3, "#ff4a5a");
        g.rect(6, 20, 34, 1, line);
        for (const x of [11, 36]) g.part((l) => { wheel(l, x + 0.5, 25, 4.4, "#16121f", line); });
        return g;
      }
      case "rust": {
        const c = ramp(["#8f4a1c", "#5f6a74", "#7a7a3a"][n]);
        g.part((l) => {
          l.rect(31, 6, 11, 17, c[1]);
          l.rect(31, 6, 11, 1, c[2]);
          l.rect(41, 13, 5, 10, c[1]);
          l.rect(41, 13, 5, 1, c[2]);
          l.rect(2, 20, 44, 4, "#3a3f47");
        });
        g.part((l) => { l.rect(2, 11, 28, 10, "#6b5238"); for (let x = 5; x < 30; x += 6) l.rect(x, 11, 1, 10, "#4a3826"); l.rect(2, 11, 28, 1, "#93714e"); });
        g.part((l) => {
          ball(l, 9, 8, 5, 4, ["#50545c", "#8b919b", "#c9ced4"], 1.2, n);
          ball(l, 17, 7, 6, 4.6, ["#5a3018", "#a8501e", "#e08a4a"], 1.2, n + 2);
          ball(l, 25, 8.5, 4, 3.4, ["#3a3f47", "#6b7079", "#aab1ba"], 1.2, n + 4);
        });
        g.rect(34, 9, 6, 5, "#ffb54d");
        g.rect(34, 9, 2, 2, "#fff1a8");
        g.rect(44, 16, 2, 3, "#ffcf4d");
        g.rect(35, 17, 4, 3, mix(c[1], "#c96a30", 0.6));
        for (const x of [8, 18, 38]) g.part((l) => wheel(l, x + 0.5, 25, 4.8, "#1f1a1c", "#8a6a4a"));
        return g;
      }
      case "harbor":
        if (n === 1) { // a forklift
          g.part((l) => {
            l.rect(14, 5, 14, 2, "#3d4650");
            l.rect(14, 5, 2, 13, "#3d4650");
            l.rect(27, 5, 2, 13, "#3d4650");
            l.rect(9, 15, 22, 9, "#ffb52e");
            l.rect(9, 15, 22, 2, "#ffd98a");
            l.rect(9, 22, 22, 2, "#c97a10");
            l.rect(8, 13, 7, 8, "#e0911a");
          });
          g.part((l) => { l.rect(32, 3, 3, 23, "#4a5560"); l.rect(32, 3, 1, 23, "#8b9698"); l.rect(34, 25, 12, 2, "#4a5560"); });
          g.part((l) => { block(l, 36, 13, 11, 12, 3, ramp("#b89a6a")); });
          for (const x of [13, 27]) g.part((l) => wheel(l, x + 0.5, 25, 4, "#1f2328", "#9aa6a4"));
          return g;
        }
        g.part((l) => {
          const c = ramp(n ? "#3f8a6a" : "#f2f7f8", 0.24, 0.6);
          l.rect(2, 6, 33, 18, c[1]);
          l.rect(2, 6, 33, 2, c[2]);
          poly(l, [[35, 6], [40, 8], [46, 16], [46, 24], [35, 24]], c[1]);
          l.rect(2, 21, 44, 3, n ? c[0] : "#2f5fb3");
        });
        poly(g, [[36, 9], [39, 9], [43, 15], [36, 15]], "#58b0c8");
        g.rect(37, 10, 1, 4, "#bfe6f5");
        g.part((l) => { l.rect(8, 11, 16, 7, n ? "#f2f7f8" : "#ffcf4d"); });
        word(g, n ? "ICE" : "FISH", 16.5, 12, "#234a8e");
        g.rect(44, 18, 2, 2, "#fff1a8");
        for (const x of [10, 37]) g.part((l) => wheel(l, x + 0.5, 25, 4.4, "#1f2328", "#aab4b6"));
        return g;
      case "orbit": {
        const c = ["#f08a3c", "#3d7bd9", "#4fae7a"][n];
        g.part((l) => { l.rect(3, 16, 42, 7, "#dfe2ea"); l.rect(3, 16, 42, 1, "#ffffff"); l.rect(3, 21, 42, 2, "#9a9fb0"); l.rect(3, 18, 42, 2, c); });
        g.part((l) => ball(l, 33, 14, 9.5, 8, ["#3d7bb0", "#8fe3ff", "#e8fbff"]));
        g.part((l) => { l.rect(5, 9, 16, 7, "#c9cdd8"); l.rect(5, 9, 16, 1, "#ffffff"); l.rect(7, 11, 4, 3, "#4a4f62"); l.rect(13, 11, 4, 3, "#4a4f62"); });
        stroke(g, 8, 8, 8, 2, "#8f95a6");
        g.part((l) => ball(l, 8.5, 2.5, 1.8, 1.8, ramp("#ff5a4a")));
        for (const x of [8, 23, 39]) g.part((l) => wheel(l, x + 0.5, 25, 4.4, "#3a3f4e", "#c9cdd8"));
        return g;
      }
      default:
        if (n === 1) { // a covered wagon
          g.part((l) => { l.rect(6, 17, 34, 6, "#a8703a"); l.rect(6, 17, 34, 1, "#c99355"); l.rect(40, 20, 7, 1, "#6b4226"); });
          g.part((l) => {
            for (let x = 6; x < 40; x += 1) {
              const k = (x - 23) / 17;
              const top = Math.round(4 + k * k * 5);
              l.rect(x, top, 1, 17 - top, (x - 6) % 8 === 0 ? "#cdb994" : x > 32 ? "#d9c7a2" : "#f6ead0");
            }
          });
          for (const x of [13, 33]) g.part((l) => spoked(l, x + 0.5, 23.5, 5.6));
          return g;
        }
        g.part((l) => {
          l.rect(5, 14, 32, 8, "#a8703a");
          l.rect(5, 14, 32, 1, "#d2995c");
          l.rect(5, 18, 32, 1, "#7a4a26");
          stroke(l, 36, 19, 47, 24, "#7a4a26", 2);
          for (let x = 11; x < 36; x += 6) l.rect(x, 14, 1, 8, "#7a4a26");
        });
        g.part((l) => {
          if (n === 0) ball(l, 20, 11, 14, 6.4, ["#b5862a", "#e0b23f", "#f7dc83"], 1.1, 3);
          else for (let i = 0; i < 7; i += 1) ball(l, 8 + i * 4.4, 12 - (i & 1) * 3, 3.6, 3.4, ramp(["#e0862a", "#d86a1e"][i & 1]));
        });
        g.part((l) => spoked(l, 16.5, 22.5, 6.6));
        return g;
    }
  },
});

// ---------------------------------------------------------------- a prop as a drawable

// How many different pictures there are of each prop, and how many frames move (0 or 1: it stands still).
const ART = {
  tree: { looks: TREE_LOOKS, draw: (g, b, look, frame) => treeArt(g, b, look, frame, false), frames: { neon: 3 } },
  bigtree: { looks: TREE_LOOKS, draw: (g, b, look, frame) => treeArt(g, b, look, frame, true), frames: { neon: 3 } },
  bush: { looks: { meadow: 3, sand: 2, snow: 3, neon: 2, rust: 2, harbor: 4, orbit: 3 } },
  rock: { looks: 4 },
  flowers: { looks: 4 },
  lamp: { looks: { snow: 1, rust: 1 }, or: 2, flips: { sand: 1, neon: 1, rust: 1, harbor: 1 } },
  bench: { looks: { snow: 1, rust: 1 }, or: 2, flips: { snow: 1 } },
  bin: { looks: { meadow: 1, rust: 1 }, or: 2, frames: { rust: 4 } },
  crate: { looks: 3 },
  crates: { looks: 3, flips: 1 },
  barrel: { looks: { meadow: 1, sand: 1, snow: 1 }, or: 2 },
  hydrant: { looks: { meadow: 1, sand: 1, rust: 1 }, or: 2 },
  planter: { looks: 3, flips: { snow: 1 } },
  bollard: { looks: { rust: 1 }, or: 2 },
  fence: { looks: { orbit: 2, neon: 2, harbor: 2 }, or: 3 },
  fencev: { looks: { orbit: 2, neon: 2, rust: 1 }, or: 3 },
  stall: { looks: 3, frames: { neon: [0, 1, 0, 0], snow: 4 } },
  fountain: { looks: { meadow: 1, sand: 1, snow: 1, rust: 1, harbor: 1, orbit: 1 }, or: 2, frames: { snow: 1 }, moving: 4 },
  statue: { looks: 2 },
  billboard: { looks: 3, frames: { neon: 4 } },
  landmark: { looks: 2, frames: { meadow: 6, sand: 4, snow: 8, neon: 12, rust: 4, harbor: 6, orbit: 8 } },
  boat: { looks: 3, frames: { snow: 1 }, moving: 2, slow: 2, flips: 1 },
  parked: { looks: 3, flips: 1 },
};
const per = (value, biome, other) => (typeof value === "number" ? value : value?.[biome] ?? other);
const FRAME_RATE = 4;
const frameAt = (t, frames, slow = 1) => (frames > 1 && Number.isFinite(t) ? Math.floor((Math.max(0, t) * FRAME_RATE) / slow) % frames : 0);

function propLook(kind, biome, prop) {
  const art = ART[kind];
  const looks = per(art.looks, biome, art.or ?? 1);
  const pick = Math.abs(Math.trunc(Number(prop.variant) || 0)) + (Math.abs(Math.trunc(Number(prop.seed) || 0)) >>> 3);
  return { look: pick % looks, flip: Boolean(prop.flip && per(art.flips, biome, 0)) };
}

// A few pictures are asked for again and again (every tree of a forest): keep the painted pixels.
const pictures = new Map();
function kept(key, paint) {
  let g = pictures.get(key);
  if (!g) {
    g = paint();
    if (pictures.size > 900) pictures.clear();
    pictures.set(key, g);
  }
  return g;
}
function propPicture(kind, biome, look, frame) {
  return kept(`${kind}:${biome.name}:${look}:${frame}`, () => {
    const { w, h } = PROPS[kind];
    const g = picture(w, h);
    (ART[kind].draw ?? SMALL[kind] ?? BIG[kind])(g, biome, look, frame);
    return g;
  });
}

export function propDrawable(prop, world, t = 0) {
  const biome = biomeOf(world);
  const size = PROPS[prop?.kind] ?? { w: prop?.w || TILE, h: prop?.h || TILE, solid: null };
  const { x = 0, y = 0 } = prop ?? {};
  const base = { x, y, w: size.w, h: size.h, sortY: y + (size.solid ? size.solid.y + size.solid.h : size.h - 2), layer: 1 };
  if (!ART[prop?.kind]) return { ...base, key: `prop:none:${size.w}x${size.h}`, paint: (s) => box(s, 0, 0, size.w, size.h, "#6b7079") };
  const { kind } = prop;
  const art = ART[kind];
  const { look, flip } = propLook(kind, biome.name, prop);
  // the frames of two neighbours run apart
  const order = per(art.frames, biome.name, art.moving ?? 1); // how many frames, or which ones in which order
  const frames = Array.isArray(order) ? order.length : order;
  const step = frameAt(frames > 1 ? t + (Math.abs(Math.trunc(Number(prop.seed) || 0)) % 7) / 4 : 0, frames, art.slow);
  const frame = Array.isArray(order) ? order[step] : step;
  return {
    ...base,
    // flowers, boats and what lies flat never cover anybody
    layer: kind === "boat" || kind === "flowers" ? 0.5 : 1,
    key: `prop:${biome.name}:${kind}:${look}:${flip ? 1 : 0}:${frame}`,
    paint: (s) => {
      const g = propPicture(kind, biome, look, frame);
      blit(s, g.data, g.w, g.h, 0, 0, { flip });
    },
  };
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
// The first colour a night building's own dice throw for its signs (see neonTown).
function signColor(building, biome) {
  const random = createRandom(specOf(building, biome).id);
  random();
  return NEONS[Math.floor(random() * NEONS.length)];
}


// ---------------------------------------------------------------- houses: walls, roofs, windows

// What every builder gets: the box (w, h), floors, a die of its own (seeded), and the moment: `quick` 0-3 for smoke
// and signs, `slow` 0-1 for the window where somebody goes to bed.

// Walls. Each fills a box; under the eaves and on the right they lie in shade.
function plaster(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let i = 0; i < (w * h) / 26; i += 1) l.rect(x + (hash8(i, seed, 1) % w), y + (hash8(i, seed, 2) % h), 2, 1, hash8(i, seed, 3) & 1 ? lt : mix(md, dk, 0.3));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 2, mix(md, dk, 0.8));
}
function brickwork(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let j = 0; j < h; j += 3)
    for (let i = (j / 3) & 1 ? -3 : 0; i < w; i += 6) {
      const n = hash8(i + 9, j, seed) % 9;
      const from = Math.max(0, i);
      const to = Math.min(w, i + 5);
      if (to <= from) continue;
      if (n < 3) l.rect(x + from, y + j, to - from, 2, n === 0 ? lt : mix(md, dk, 0.42));
      if (i + 5 < w && i + 5 >= 0) l.px(x + i + 5, y + j + 1, dk);
    }
  for (let j = 2; j < h; j += 3) l.rect(x, y + j, w, 1, mix(md, dk, 0.55));
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 2, dk);
}
function logwork(l, x, y, w, h, [dk, md, lt]) {
  for (let j = 0; j < h; j += 1) l.rect(x, y + j, w, 1, [lt, md, md, dk][j % 4]);
  for (let j = 0; j < h; j += 4) for (let i = 0; i < 3; i += 1) l.rect(x + 5 + ((hash8(j, i, 7) * (w - 12)) >> 8), y + j + 1, 4, 1, mix(md, dk, 0.4));
  // the ends of the logs at both corners
  for (let j = 0; j < h - 2; j += 4) for (const ex of [x, x + w - 3]) { l.rect(ex, y + j, 3, 3, lt); l.px(ex + 1, y + j + 1, dk); }
  l.rect(x, y, w, 2, dk);
}
function boards(l, x, y, w, h, [dk, md, lt], step = 3, upright = false) {
  l.rect(x, y, w, h, md);
  if (upright) for (let i = 0; i < w; i += step) { l.rect(x + i, y, 1, h, lt); l.rect(x + i + step - 1, y, 1, h, mix(md, dk, 0.6)); }
  else for (let j = 0; j < h; j += step) l.rect(x, y + j + step - 1, w, 1, mix(md, dk, 0.6));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 1, dk);
}

// A window: frame, glass (lit from inside or holding a bit of sky), bars, a sill.
function pane(g, x, y, w, h, { frame = "#6b4226", lit = true, glass = "#ffe07a", dark = "#33415e", bars = true, sill = null } = {}) {
  g.rect(x - 1, y - 1, w + 2, h + 2, frame);
  g.rect(x, y, w, h, lit ? glass : dark);
  if (lit) {
    g.rect(x, y, w, 1, mix(glass, "#ffffff", 0.45));
    g.rect(x, y + h - 1, w, 1, mix(glass, "#e2803a", 0.28));
  } else {
    g.rect(x, y, Math.max(1, w >> 1), 1, mix(dark, "#cfe6ff", 0.55));
    g.px(x, y + 1, mix(dark, "#cfe6ff", 0.4));
  }
  if (bars && w > 3) g.rect(x + (w >> 1), y, 1, h, frame);
  if (bars && h > 5) g.rect(x, y + (h >> 1), w, 1, frame);
  if (sill) g.rect(x - 2, y + h + 1, w + 4, 1, sill);
}
function doorway(g, x, y, w, h, color, { arch = false, frame = OUTLINE, knob = "#ffcf4d", boarded = true, step = "#a39c92" } = {}) {
  const [dk, md, lt] = ramp(color);
  g.rect(x - 1, y - (arch ? 0 : 1), w + 2, h + (arch ? 0 : 1), frame);
  if (arch) g.rect(x + 1, y - 2, w - 2, 2, frame), g.rect(x, y - 1, w, 1, frame);
  g.rect(x, y, w, h, md);
  if (arch) g.rect(x + 1, y - 1, w - 2, 1, md);
  g.rect(x, y, 1, h, lt);
  if (boarded) for (let i = 3; i < w - 1; i += 3) g.rect(x + i, y, 1, h, dk);
  g.rect(x + w - 1, y, 1, h, dk);
  if (knob) g.px(x + w - 3, y + (h >> 1), knob);
  if (step) { g.rect(x - 2, y + h, w + 4, 1, step); g.rect(x - 2, y + h + 1, w + 4, 1, OUTLINE); }
}

// Where the door and the windows go: columns that fit the wall, the door in one of them.
function layout(spec, x, y, w, h, floors, { cell = 13, doorW = 9, doorH = 14, winW = 6, winH = 7, wide = 0 } = {}) {
  const cols = Math.max(1, Math.floor((w - 5) / cell));
  const step = w / cols;
  const door = cols === 1 ? 0 : cols > 2 && spec.chance(0.4) ? cols >> 1 : spec.int(0, cols - 1);
  const floorH = h / floors;
  const out = { wins: [], cols, step };
  for (let f = 0; f < floors; f += 1)
    for (let c = 0; c < cols; c += 1) {
      const cx = x + step * (c + 0.5);
      if (f === 0 && c === door) {
        out.door = { x: Math.round(cx - doorW / 2), y: y + h - doorH, w: doorW, h: doorH };
        continue;
      }
      const base = y + h - floorH * f;
      const ww = f === 0 && wide ? Math.min(wide, Math.round(step) - 5) : winW;
      out.wins.push({ x: Math.round(cx - ww / 2), y: Math.round(base - floorH / 2 - winH / 2 + (f === 0 ? 0.5 : 1)), w: ww, h: winH, floor: f, col: c });
    }
  // one door only, in a wall one column wide: a window beside it is nowhere, that's fine
  return out;
}
// Is a light on? Most are at night; one window changes its mind now and then.
const lights = (spec, i, share) => (i === spec.nightOwl && spec.blinks ? spec.slow === 0 : hash8(i, spec.salt, 31) < share * 256);

// The slope of a roof that faces us: courses of tiles, light at the ridge, dark at the eaves.
function slope(l, x, y, w, h, [dk, md, lt], { inset = 0, course = 4, tile = 5, seed = 0, kind = "tile" } = {}) {
  for (let j = 0; j < h; j += 1) {
    const cut = Math.round(inset * (1 - j / Math.max(1, h - 1)));
    const from = x + cut;
    const to = x + w - cut;
    const row = Math.floor(j / course);
    const inRow = j % course;
    for (let i = from; i < to; i += 1) {
      const u = i - x + (row & 1 ? tile >> 1 : 0);
      const col = Math.floor(u / tile);
      const n = hash8(col, row, seed);
      let color = n < 36 ? lt : n > 214 ? mix(md, dk, 0.45) : md;
      if (kind === "thatch") color = hash8(i, j >> 2, seed) > 176 ? lt : hash8(i, j >> 1, seed + 1) > 190 ? mix(md, dk, 0.55) : md;
      else if (kind === "sheet") color = i % 4 === 0 ? lt : i % 4 === 3 ? mix(md, dk, 0.7) : md;
      else if (kind === "smooth") color = smooth(i, j, 9, seed) > 0.62 ? lt : smooth(i, j * 2, 11, seed + 3) > 0.66 ? mix(md, dk, 0.5) : md;
      else if (inRow === course - 1) color = u % tile === 0 ? md : dk;
      else if (u % tile === 0) color = mix(md, dk, 0.5);
      if (j < 2) color = lt;
      else if (j > h - 3) color = dk;
      else if (i > to - 4 && color !== dk) color = mix(color, dk, 0.5);
      l.px(i, y + j, color);
    }
  }
}
// A roof whose gable faces us: two slopes that run away from us, up the picture.
function gableRoof(l, cx, front, half, rise, depth, [dk, md, lt], { seed = 0, course = 4, kind = "tile", barge = null, thick = 3 } = {}) {
  for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x += 1) {
    const off = Math.abs(x + 0.5 - cx);
    const drop = (off / half) * rise;
    const left = x < cx;
    for (let k = 0; k < depth; k += 1) {
      const row = Math.floor(off / course);
      const n = hash8(row + (left ? 0 : 50), Math.floor((k + (row & 1) * 2) / 5), seed);
      let color = left ? (n < 60 ? mix(md, lt, 0.7) : mix(md, lt, 0.28)) : n < 60 ? md : mix(md, dk, 0.45);
      if (kind !== "smooth") {
        if (Math.floor(off) % course === course - 1) color = left ? mix(md, dk, 0.35) : dk;
        else if ((k + (row & 1) * 2) % 5 === 4) color = left ? md : mix(md, dk, 0.8);
      }
      if (off < 1.2) color = lt;
      l.px(x, Math.round(front + drop) - 1 - k, color);
    }
    if (barge) for (let k = 0; k < thick; k += 1) l.px(x, Math.round(front + drop) + k, k === thick - 1 ? barge[0] : left ? barge[2] : barge[1]);
  }
}
// The wall under such a gable.
function gableWall(l, cx, front, half, rise, bottom, fill) {
  const sheet = gridSurface(l.w, l.h);
  fill(sheet, Math.round(cx - half), Math.round(front), Math.round(half * 2), Math.round(bottom - front));
  for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) {
    const top = Math.round(front + (Math.abs(x + 0.5 - cx) / half) * rise);
    for (let y = Math.max(0, top); y < bottom; y += 1) if (x >= 0 && x < l.w && y < l.h && sheet.data[y * l.w + x]) l.data[y * l.w + x] = sheet.data[y * l.w + x];
  }
}
function chimneyStack(g, x, y, w, h, tones3, { pots = 1, snow = false } = {}) {
  g.part((l) => {
    brickwork(l, x, y, w, h, tones3, x);
    l.rect(x - 1, y, w + 2, 2, tones3[2]);
    for (let i = 0; i < pots; i += 1) l.rect(x + 1 + i * 3, y - 2, 2, 2, "#b5653f");
  });
  if (snow) g.rect(x - 1, y - 1, w + 2, 2, SNOW[2]);
}
// Smoke climbs from a chimney, drifting to the right.
function smoke(g, x, y, quick, [dk, lt] = ["#8b93a3", "#dfe3ea"], size = 1) {
  for (let k = 0; k < 4; k += 1) {
    const age = k + quick / 4;
    const r = (1.2 + age * 0.55) * size;
    const cy = y - 2 - age * 3.6 * size;
    if (cy < -1) continue;
    const a = Math.round((0.72 - age * 0.15) * 20) / 20;
    if (a > 0) ball(g, x + age * 1.7 * size + Math.sin(age * 2), cy, r, r * 0.85, [withAlpha(dk, a), withAlpha(lt, a), withAlpha("#ffffff", a)]);
  }
}
function flowerBox(g, x, y, w, seed, wood = "#7a4a26") {
  g.rect(x, y + 1, w, 2, wood);
  g.rect(x, y + 3, w, 1, OUTLINE);
  for (let i = 0; i < w; i += 1) g.px(x + i, y - (hash8(i, seed, 5) & 1), i % 2 ? "#4f8f3a" : ["#e2443f", "#ffcf4d", "#f6e6c8", "#e08fb4"][hash8(i >> 1, seed, 6) & 3]);
}
// A board with a picture of what's sold here, on an arm or over the door.
const SHOP_SIGNS = {
  meadow: ["BAKERY", "BOOKS", "TOYS", "TAILOR", "CHEESE", "INN", "HERBS", "CLOCKS"], sand: ["SPICES", "RUGS", "LAMPS", "TEA", "DATES", "POTTERY", "SILK", "MAPS"], snow: ["COCOA", "SKIS", "WOOL", "INN", "BREAD", "SLEDS", "FURS", "CANDLES"],
  neon: ["RAMEN", "ARCADE", "NOODLE", "SYNTH", "24/7", "KARAOKE", "BYTES", "SUSHI"], rust: ["BOLTS", "FORGE", "TOOLS", "PARTS", "PUB", "WELDING", "GEARS", "COAL"], harbor: ["FISH", "ROPES", "SAILS", "CAFE", "CHARTS", "NETS", "BAIT", "PAINT"], orbit: ["OXYGEN", "SEEDS", "SUITS", "CAFE", "ROVERS", "LAB", "MAIL", "PLANTS"],
};
function signText(g, str, cx, y, color, maxWidth) {
  let label = str;
  while (label.length > 1 && textWidth(label, "3x5") > maxWidth) label = label.slice(0, -1);
  text(g, label, Math.round(cx - textWidth(label, "3x5") / 2), y, color, { font: "3x5" });
}

// ---------------------------------------------------------------- the river town and the mountain village: gables

const PLASTERS = ["#f0e2c4", "#e9d3a0", "#ecd0bc", "#d8dcc6", "#f4eee0", "#d3b48c", "#c9d3d6"];
const MEADOW_ROOFS = [["#8f3524", "#b5482f", "#cf6548"], ["#4a6472", "#5f7d8c", "#7c9aa8"], ["#6e4a2c", "#8f6540", "#ad8255"], ["#4d6640", "#668552", "#86a56c"], ["#9a7434", "#c29a4c", "#dcb96c"], ["#7a3a3a", "#a04e48", "#bf6e62"]];
const CABINS = ["#8a5a34", "#7a4a30", "#a06e42", "#6e5a4a", "#8f4a34", "#5f6f78"];

function gableTown(g, b, spec) {
  const snowy = b.name === "snow";
  const { w, h, kind } = spec;
  const roof = snowy ? [SNOW[0], SNOW[1], SNOW[2]] : spec.pick(MEADOW_ROOFS);
  const thatch = !snowy && roof[1] === "#c29a4c";
  const wallTone = ramp(snowy ? spec.pick(CABINS) : spec.pick(PLASTERS), snowy ? 0.4 : 0.24, 0.35);
  const trim = snowy ? "#4a2e1a" : spec.pick(["#6b4226", "#6b4226", "#5a3a2a", "#4a5a4a"]);
  const beam = ramp(trim);
  const timbered = !snowy && spec.chance(0.62);
  const door = spec.pick(snowy ? ["#b5402f", "#3d6aa8", "#4a7a5a", "#c98f3a"] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#7a4a26", "#6a4a7a"]);
  const shutters = spec.pick(snowy ? ["#b5402f", "#3f6f52", "#3d6aa8"] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#c98f3a", null]);
  const share = snowy ? 0.86 : 0.6;
  const roofKind = thatch ? "thatch" : "tile";
  const stone = ramp(snowy ? "#8b95a5" : "#a39c92");
  let windowNo = 0;

  const wall = (l, x, y, ww, hh) => {
    if (snowy) logwork(l, x, y, ww, hh, wallTone);
    else plaster(l, x, y, ww, hh, wallTone, spec.salt);
    const base = Math.min(6, Math.round(hh * 0.18));
    brickwork(l, x, y + hh - base, ww, base, stone, 3);
  };
  const frameWork = (x, y, ww, hh, floors, cols, step) => {
    if (!timbered) {
      if (!snowy && floors > 1) for (let f = 1; f < floors; f += 1) g.rect(x + 1, Math.round(y + hh - (hh / floors) * f), ww - 2, 1, wallTone[0]);
      return;
    }
    const base = 5;
    for (let c = 0; c <= cols; c += 1) {
      const px = c === cols ? x + ww - 2 : Math.round(x + c * step);
      g.rect(px, y, 2, hh - base, beam[1]);
      g.rect(px, y, 1, hh - base, beam[2]);
    }
    for (let f = 0; f <= floors; f += 1) {
      const fy = f === 0 ? y + hh - base - 2 : Math.round(y + hh - (hh / floors) * f);
      if (fy >= y - 1) { g.rect(x, Math.max(y, fy), ww, 2, beam[1]); g.rect(x, Math.max(y, fy) + 1, ww, 1, beam[0]); }
    }
  };
  const brace = (x0, y0, x1, y1) => timbered && stroke(g, x0, y0, x1, y1, beam[1]);
  const windows = (list) => {
    for (const p of list) {
      const i = windowNo++;
      const lit = lights(spec, i, share);
      if (shutters && p.w <= 7 && p.h > 5) for (const sx of [p.x - 4, p.x + p.w + 1]) {
        g.rect(sx, p.y - 1, 3, p.h + 2, shutters);
        g.rect(sx, p.y + (p.h >> 1), 3, 1, mix(shutters, "#1c1236", 0.35));
      }
      pane(g, p.x, p.y, p.w, p.h, { frame: trim, lit, glass: b.glass, dark: snowy ? "#4a5f7a" : "#41586e", sill: snowy ? SNOW[2] : wallTone[2] });
      if (!snowy && p.floor > 0 && hash8(i, spec.salt, 8) > 120) flowerBox(g, p.x - 2, p.y + p.h, p.w + 4, i + spec.salt);
    }
  };
  // snow slides: a thick lip at the eaves and ice under it
  const eaves = (x, y, ww) => {
    if (!snowy) return;
    g.part((l) => {
      for (let i = 0; i < ww; i += 1) l.rect(x + i, y - 3, 1, 4 + (hash8((x + i) >> 2, spec.salt, 2) % 3), (x + i) % 9 > 6 ? SNOW[0] : i > ww - 5 ? SNOW[0] : SNOW[1]);
    });
    g.rect(x + 1, y - 3, ww - 3, 2, SNOW[2]);
    for (let i = 3; i < ww - 3; i += 4 + (hash8(i, spec.salt, 4) % 4)) {
      const n = 2 + (hash8(i, spec.salt, 5) % 4);
      const top = y + 2 + (hash8((x + i) >> 2, spec.salt, 2) % 3);
      g.rect(x + i, top, 1, n, "#dff2fb");
      g.px(x + i, top + n - 1, "#a8d4ee");
    }
  };
  const stack = (x, y, tall, always = false) => {
    chimneyStack(g, x, y, 6, tall, snowy ? stone : ramp(spec.pick(["#a86a4a", "#a39c92"])), { pots: snowy ? 0 : 1 + (spec.salt & 1), snow: snowy });
    if (spec.smokes || always) smoke(g, x + 3, y - 1, spec.quick);
  };
  const lanternAt = (x, y) => { g.rect(x, y, 3, 4, "#2b2b36"); g.rect(x + 1, y + 1, 1, 2, "#fff1a8"); };

  if (kind === "tower") return gableTower(g, b, spec, { snowy, roof, wall, wallTone, beam, timbered, door, windows, eaves, stone, frameWork, lanternAt });

  const floors = kind === "hall" ? 2 : Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = kind === "hall" ? Math.round(h * 0.5) : floors === 2 ? Math.min(38, Math.round(h * 0.54)) : Math.min(26, Math.round(h * 0.46));
  const y = h - 1 - wallH; // the wall's top; one px at the bottom is the door's step
  const x = 3;
  const ww = w - 6;
  const roofH = y;
  const front = kind === "house" && (w <= 44 ? spec.chance(0.6) : spec.chance(0.25));
  const wing = !front && w >= 50 && spec.chance(kind === "hall" ? 0.9 : 0.6);

  let plan;
  if (front) {
    // the gable faces the street
    const rise = Math.min(20, Math.round(ww * 0.38));
    const top = Math.max(roofH - rise, Math.round(roofH * 0.45));
    const depth = Math.max(8, top - 2);
    g.part((l) => gableWall(l, w / 2, top, ww / 2, rise, h - 1, wall));
    const inside = h - 1 - (top + rise);
    plan = layout(spec, x, h - 1 - inside, ww, inside, floors, {});
    frameWork(x, h - 1 - inside, ww, inside, floors, plan.cols, plan.step);
    if (timbered) {
      g.rect(Math.round(w / 2) - 1, top + 3, 2, rise - 2, beam[1]);
      brace(w / 2, top + rise - 1, w / 2 - 9, top + rise - 7 + 2);
      brace(w / 2, top + rise - 1, w / 2 + 9, top + rise - 7 + 2);
    }
    windows(plan.wins);
    windows([{ x: Math.round(w / 2) - 3, y: top + Math.round(rise * 0.52), w: 6, h: Math.max(4, Math.min(7, Math.round(rise * 0.42))), floor: 1 }]);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: spec.chance(0.5), frame: beam[0] });
    if (spec.chance(0.5)) lanternAt(plan.door.x + plan.door.w + 2, plan.door.y + 2);
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 2, depth, roof, { seed: spec.salt, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [beam[0], beam[1], beam[2]], thick: snowy ? 5 : 3 }));
    if (snowy) for (let i = 4; i < w - 4; i += 5) {
      const dy = Math.round(top + (Math.abs(i + 0.5 - w / 2) / (w / 2)) * (rise + 2)) + 5;
      g.rect(i, dy, 1, 2 + (hash8(i, spec.salt, 5) & 1), "#dff2fb");
    }
    stack(spec.chance(0.5) ? Math.round(w * 0.68) : Math.round(w * 0.18), Math.max(4, top - Math.round(depth * 0.35)), 9);
  } else {
    const inset = kind === "hall" ? 8 : spec.int(1, 7);
    g.part((l) => wall(l, x, y - 1, ww, wallH + 1));
    const shop = kind === "shop";
    plan = layout(spec, x, y, ww, wallH, floors, shop ? { cell: 20, wide: 14, doorW: 10 } : kind === "hall" ? { cell: 15, doorW: 14, doorH: 17, winH: 9 } : {});
    frameWork(x, y, ww, wallH, floors, plan.cols, plan.step);
    if (timbered && !shop) for (const p of plan.wins) if (p.floor === 0 && hash8(p.col, spec.salt, 9) > 150) brace(p.x - 3, h - 8, p.x + p.w + 2, p.y + p.h + 2);
    windows(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: kind === "hall" || spec.chance(0.35), frame: beam[0] });
    const hangSign = shop && shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy });
    if (!shop && spec.chance(0.45)) lanternAt(plan.door.x - 5, plan.door.y + 2);
    g.part((l) => {
      slope(l, 0, 0, w, roofH + 3, roof, { inset, seed: spec.salt, kind: snowy ? "smooth" : roofKind, course: thatch ? 9 : 4 });
      if (snowy) for (let i = 0; i < w * roofH / 60; i += 1) {
        const sx = hash8(i, spec.salt, 1) * w >> 8;
        const sy = 3 + ((hash8(i, spec.salt, 2) * (roofH - 4)) >> 8);
        if (l.get(sx, sy)) l.rect(sx, sy, Math.min(5, w - 5 - sx), 1, i & 1 ? SNOW[0] : SNOW[2]);
      }
    });
    if (snowy) {
      // where the snow slid off, the shingles show
      const px = spec.int(8, Math.max(9, w - 26));
      if (spec.chance(0.55)) {
        for (let j = 0; j < 7; j += 1) g.rect(px + (j % 3), roofH - 9 + j, 12 - (j % 2) * 2, 1, j % 3 === 2 ? "#4a2e1a" : "#7a5232");
        g.rect(px, roofH - 10, 12, 1, SNOW[0]);
      }
    } else { g.rect(inset + 1, 1, w - inset * 2 - 2, 1, mix(roof[2], "#ffffff", 0.3)); }
    eaves(0, roofH + 2, w);
    if (wing) {
      // a gable built onto the front
      const half = kind === "hall" ? Math.round(w * 0.17) : Math.min(15, Math.round(w * 0.24));
      const cx = kind === "hall" ? Math.round(w / 2) : spec.chance(0.5) ? half + 3 : w - half - 3;
      const rise = Math.round(half * 0.85);
      const top = Math.max(7, roofH - rise + (floors === 2 ? 2 : -1));
      g.part((l) => gableWall(l, cx, top, half - 2, rise, roofH + (floors === 2 ? 5 : 3), (sheet, ...at) => (snowy ? boards(sheet, ...at, wallTone, 4, true) : plaster(sheet, ...at, wallTone, 2))));
      if (kind === "hall") {
        g.part((l) => ball(l, cx, top + rise * 0.72, 5.4, 5.4, ["#d9c7a2", "#fff6dc", "#ffffff"]));
        g.rect(cx, Math.round(top + rise * 0.72) - 4, 1, 4, OUTLINE);
        g.rect(cx, Math.round(top + rise * 0.72), 3, 1, OUTLINE);
      }
      else windows([{ x: cx - 3, y: Math.round(top + rise * 0.5), w: 6, h: 6, floor: 1 }]);
      g.part((l) => gableRoof(l, cx, top, half, rise + 1, Math.max(6, Math.min(top - 1, Math.round(rise * 0.9))), roof, { seed: spec.salt + 1, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [beam[0], beam[1], beam[2]], thick: snowy ? 4 : 2 }));
    } else if (kind !== "hall" && roofH > 22 && w >= 40 && spec.chance(0.6)) {
      // dormers
      for (const at of w > 54 ? [0.28, 0.72] : [0.5]) {
        const cx = Math.round(w * at);
        const top = Math.round(roofH * 0.42);
        g.part((l) => plaster(l, cx - 4, top + 3, 9, 8, wallTone));
        windows([{ x: cx - 2, y: top + 5, w: 5, h: 5, floor: 1 }]);
        g.part((l) => gableRoof(l, cx + 0.5, top, 7, 5, 6, roof, { kind: "smooth", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [roof[0], roof[1], roof[2]], thick: 2 }));
      }
    }
    if (kind !== "hall" || snowy || spec.chance(0.5)) stack(Math.round(w * (spec.chance(0.5) ? 0.76 : 0.14)), Math.max(4, Math.round(roofH * 0.2)), Math.round(roofH * 0.34) + 4);
    if (kind === "hall") {
      if (!snowy) for (const at of [0.2, 0.8]) { // banners
        const bx = Math.round(w * at) - 3;
        g.part((l) => {
          l.rect(bx, y + 2, 7, 15, spec.salt & 1 ? "#e2443f" : "#3f6a8a");
          l.rect(bx + 3, y + 2, 1, 13, "#ffcf4d");
          l.rect(bx + 3, y + 16, 1, 1, "#f0e2c4");
        });
      } else balcony(g, 6, y + Math.round(wallH * 0.42), w - 12, wallTone);
    } else if (kind === "house" && snowy && floors === 2 && spec.chance(0.7)) balcony(g, 5, y + Math.round(wallH * 0.47), w - 10, wallTone);
    if (hangSign) hangSign();
  }
  // something by the wall, where there's neither door nor window
  const lean = spec.int(0, 5);
  const side = spec.chance(0.5) ? 1 : w - 11;
  const free = (from, to) => [plan.door, ...plan.wins.filter((p) => p.floor === 0)].every((p) => p.x + p.w + 1 < from || p.x - 1 > to);
  if (kind === "house" && free(side, side + 9)) {
    if (snowy && lean < 3) g.part((l) => {
      for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) {
        l.rect(side + i * 3, h - 4 - j * 3, 3, 3, "#c08a54");
        l.px(side + i * 3 + 1, h - 3 - j * 3, "#7d5230");
      }
    });
    else if (snowy) { g.part((l) => { l.rect(side + 3, h - 18, 2, 17, "#c0392f"); l.rect(side + 6, h - 18, 2, 17, "#c0392f"); }); }
    else if (lean < 2) g.part((l) => { ball(l, side + 4.5, h - 5, 4.5, 4, ramp("#4a8f38"), 0.8, spec.salt); });
    else if (lean === 2) g.part((l) => { l.rect(side + 1, h - 9, 7, 8, "#9a6436"); l.rect(side + 1, h - 7, 7, 1, "#4a4f5a"); l.rect(side + 1, h - 4, 7, 1, "#4a4f5a"); });
    // ivy
    else if (lean === 3) for (let j = 0; j < 26; j += 1) for (let i = 0; i < 5; i += 1) if (hash8(i, j, spec.salt) > 70 + j * 5) g.rect((side < 9 ? 3 : w - 8) + i, h - 3 - j, 1, 1, hash8(j, i, 3) & 1 ? "#4a8f38" : "#6faf4a");
  }
  return g;
}

function balcony(g, x, y, w, tone3) {
  g.part((l) => { l.rect(x, y, w, 2, tone3[2]); l.rect(x, y + 6, w, 2, tone3[1]); for (let i = x; i < x + w; i += 3) l.rect(i, y + 2, 2, 4, tone3[1]); });
  g.rect(x + 1, y - 1, w - 2, 1, SNOW[2]);
}

// The ground floor of a shop: a big window with goods, an awning, the name.
function shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy }) {
  const [ca, cb] = spec.pick(STALL_CLOTH[b.name]);
  const goods = spec.pick(GOODS[b.name]);
  const base = y + wallH;
  for (const p of plan.wins) if (p.floor === 0) {
    const wy = base - 15;
    pane(g, p.x, wy, p.w, 10, { frame: "#4a2e1a", lit: true, glass: "#ffefb0", bars: false, sill: "#c9a878" });
    for (let i = 1; i < p.w - 2; i += 4) {
      g.rect(p.x + i, wy + 6 - (i & 1), 3, 4 + (i & 1), goods[(i >> 2) % 3]);
      g.px(p.x + i, wy + 6 - (i & 1), mix(goods[(i >> 2) % 3], "#ffffff", 0.5));
    }
  }
  const ay = base - 22;
  g.part((l) => awning(l, x - 2, ay, ww + 4, 7, ca, cb, spec.int(4, 6)));
  if (snowy) g.rect(x - 1, ay - 1, ww + 2, 2, SNOW[2]);
  const label = spec.pick(SHOP_SIGNS[b.name]);
  const sw = Math.min(ww - 4, textWidth(label, "3x5") + 8);
  const sx = Math.round(x + ww / 2 - sw / 2);
  const sy = ay - 9;
  // the caller hangs the board once the roof is on: over a low shop it covers the eaves
  return () => {
  g.part((l) => { l.rect(sx, sy, sw, 9, spec.salt & 1 ? "#6b3f22" : "#2f4a44"); l.rect(sx, sy, sw, 1, "#c9a24a"); l.rect(sx, sy + 8, sw, 1, "#c9a24a"); });
  signText(g, label, sx + sw / 2, sy + 2, "#fff1a8", sw - 4);
  };
}

// A tall one: a town house on narrow ground, or the clock tower.
function gableTower(g, b, spec, kit) {
  const { w, h } = spec;
  const { snowy, roof, wall, wallTone, beam, timbered, door, windows, eaves, stone, frameWork, lanternAt } = kit;
  const clock = spec.chance(0.55);
  if (clock) {
    // stone below, a clock, an open belfry, a steep roof
    const body = w - 14;
    const x = 7;
    const roofH = Math.round(h * 0.3);
    const masonry = snowy ? stone : ramp(spec.pick(["#b9b2a8", "#c9b594", "#a8a49c"]));
    const top = roofH + 2;
    g.part((l) => { brickwork(l, x - 3, h - 22, body + 6, 21, masonry, spec.salt); });
    g.part((l) => { brickwork(l, x, top, body, h - 20 - top, masonry, spec.salt); l.rect(x, top + 24, body, 2, masonry[2]); l.rect(x, top + 26, body, 1, masonry[0]); });
    g.rect(x - 3, h - 23, body + 6, 2, masonry[2]);
    const cx = w / 2;
    // the belfry's arches
    for (const at of [cx - 9, cx + 3]) {
      g.rect(at, top + 6, 6, 13, "#2a2438");
      g.rect(at + 1, top + 5, 4, 1, "#2a2438");
      g.part((l) => { ball(l, at + 3, top + 12, 2.4, 2.6, ["#9a6c1f", "#d9a13a", "#ffe07a"]); });
    }
    const cy = top + 36;
    g.part((l) => ball(l, cx, cy, 8, 8, ["#d9c7a2", "#fff6dc", "#ffffff"]));
    ring(g, cx, cy, 8, 8, "#c9a24a", 1.4);
    for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) g.px(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), OUTLINE);
    stroke(g, cx - 0.5, cy - 0.5, cx - 0.5, cy - 5, OUTLINE);
    stroke(g, cx - 0.5, cy - 0.5, cx + 3, cy + 1, OUTLINE);
    for (let wy = cy + 14; wy < h - 32; wy += 15) windows([{ x: Math.round(cx) - 2, y: wy, w: 5, h: 8, floor: 1 }]);
    doorway(g, Math.round(cx) - 6, h - 17, 12, 16, door, { arch: true, frame: masonry[0] });
    lanternAt(Math.round(cx) - 12, h - 14);
    g.part((l) => {
      for (let j = 0; j < roofH; j += 1) {
        const half = 1 + ((body / 2 + 3) * j) / roofH;
        for (let i = Math.round(cx - half); i < Math.round(cx + half); i += 1) {
          const s = (i + 0.5 - cx) / half;
          l.px(i, j + 5 - 0, j % 4 === 3 && !snowy ? roof[0] : s < -0.25 ? roof[2] : s > 0.3 ? roof[0] : roof[1]);
        }
      }
    });
    eaves(x - 3, roofH + 4, body + 6);
    g.part((l) => { l.rect(Math.round(cx) - 1, 0, 2, 7, "#d9a13a"); l.rect(Math.round(cx) + 1, 1, 5, 3, "#e2443f"); });
    return g;
  }
  const floors = Math.max(3, Math.min(5, spec.floors || 3));
  const rise = 16;
  const top = Math.round(h * 0.2);
  const x = 4;
  const ww = w - 8;
  g.part((l) => gableWall(l, w / 2, top, ww / 2, rise, h - 1, wall));
  const wallH = h - 1 - top - rise;
  const plan = layout(spec, x, top + rise, ww, wallH, floors, { cell: 14, winH: 8 });
  frameWork(x, top + rise, ww, wallH, floors, plan.cols, plan.step);
  if (timbered) for (let f = 1; f < floors; f += 1) for (const c of [0, plan.cols - 1]) {
    const fy = Math.round(h - 1 - (wallH / floors) * f);
    const cx = Math.round(x + plan.step * c);
    stroke(g, c ? cx + plan.step - 2 : cx + 2, fy - 2, c ? cx + plan.step - 6 : cx + 6, fy - 6, beam[1]);
  }
  windows(plan.wins);
  windows([{ x: Math.round(w / 2) - 4, y: top + 8, w: 8, h: 7, floor: 1 }]);
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: true, frame: beam[0] });
  if (snowy) for (let f = 1; f < floors; f += 1) balcony(g, x + 1, Math.round(h - 1 - (wallH / floors) * f) - 1, ww - 2, wallTone);
  g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 2, Math.max(8, top - 4), roof, { seed: spec.salt, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : beam, thick: snowy ? 5 : 3 }));
  chimneyStack(g, Math.round(w * 0.72), 5, 6, 12, snowy ? stone : ramp("#a86a4a"), { snow: snowy });
  if (spec.smokes) smoke(g, Math.round(w * 0.72) + 3, 4, spec.quick);
  return g;
}
  // a rug over the wall: broad stripes, so it never reads as a face
  const rug = (x, y, n) => {
    g.rect(x - 1, y - 1, 10, 1, wood);
    g.rect(x, y, 8, n, cloth[0]);
    for (const [at, color] of [[1, cloth[1]], [3, "#e0a63a"], [n - 4, "#e0a63a"], [n - 2, cloth[1]]]) g.rect(x + 1, y + at, 6, 1, color);
    for (let i = 1; i < 7; i += 1) g.px(x + i, y + (n >> 1) - 1 + ((i >> 1) & 1), cloth[1]);
    g.rect(x + 7, y, 1, n, mix(cloth[0], "#1c1236", 0.3));
    for (let i = 0; i < 8; i += 2) g.px(x + i, y + n, cloth[1]);
  };

// ---------------------------------------------------------------- the desert: mud walls, flat roofs, domes, cloth

const MUDS = ["#ecd3a4", "#e4c08a", "#f0dcb8", "#d9a878", "#e8c89c", "#f4ead2"];
function adobe(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const n = hash8((x + i) >> 1, y + j, seed);
    if (n < 10) l.px(x + i, y + j, mix(md, dk, 0.35));
    else if (n > 246) l.px(x + i, y + j, lt);
  }
  // the foot of the wall is worn, the corners rounded by hands and wind
  for (let i = 0; i < w; i += 1) l.rect(x + i, y + h - 3 - (hash8(i >> 2, seed, 3) & 1), 1, 4, mix(md, dk, 0.45));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
}
// A roof you can walk on: a lit floor inside a low wall.
function terrace(l, x, y, w, h, [dk, md, lt], { crenel = 0, seed = 0 } = {}) {
  l.rect(x, y, w, h, lt);
  l.rect(x + 2, y + 2, w - 4, Math.max(1, h - 4), mix(md, dk, 0.22));
  l.rect(x + 2, y + 2, w - 4, 1, mix(md, dk, 0.75));
  l.rect(x + 2, y + 2, 1, Math.max(1, h - 4), mix(md, dk, 0.55));
  for (let i = 0; i < (w * h) / 60; i += 1) l.rect(x + 3 + ((hash8(i, seed, 1) * (w - 7)) >> 8), y + 3 + ((hash8(i, seed, 2) * Math.max(1, h - 6)) >> 8), 2, 1, md);
  if (crenel) for (let i = x; i < x + w - 1; i += crenel) l.rect(i, y - 2, crenel >> 1, 2, lt);
}
function archWindow(g, x, y, w, h, { frame, lit, glass, dark, lattice }) {
  g.rect(x - 1, y, w + 2, h + 1, frame);
  g.rect(x, y - 1, w, 1, frame);
  g.rect(x, y, w, h, lit ? glass : dark);
  if (lit) g.rect(x, y, w, 1, mix(glass, "#ffffff", 0.4));
  if (lattice) for (let j = 0; j < h; j += 1) for (let i = (j & 1); i < w; i += 2) g.px(x + i, y + j, frame);
}

function mudTown(g, b, spec) {
  const { w, h, kind } = spec;
  const wall = ramp(spec.pick(MUDS), 0.27, 0.42);
  const accent = spec.pick([b.roof, b.roof, b.roof2, ["#d9a24a", "#b07a2a", "#f1c97a"], ["#6a8f5a", "#4d6f42", "#8fb47a"]]);
  const dome = [accent[1], accent[0], accent[2]];
  const wood = "#7a4a26";
  const door = spec.pick(["#2d6f7e", "#3d8fa0", "#a34f2a", "#6b4a8a", "#5a7a4a"]);
  const cloth = spec.pick(STALL_CLOTH.sand);
  const glassOf = (i, share = 0.5) => ({ frame: wall[0], lit: lights(spec, i, share), glass: b.glass, dark: "#4a3a3a" });
  let no = 0;
  const windowsOf = (list, lattice = 0.4) => {
    for (const p of list) { const i = no++; archWindow(g, p.x, p.y, p.w, p.h, { ...glassOf(i), lattice: p.floor > 0 && hash8(i, spec.salt, 9) < lattice * 256 }); }
  };
  const beams = (x, y, ww) => { for (let i = x + 4; i < x + ww - 3; i += 6) { g.rect(i, y, 2, 2, wood); g.px(i, y + 2, wall[0]); } };
  const tiles = (x, y, ww) => {
    g.rect(x, y, ww, 3, accent[0]);
    for (let i = x + 1; i < x + ww - 1; i += 4) { g.px(i + 1, y, accent[2]); g.rect(i, y + 1, 3, 1, accent[2]); g.px(i + 1, y + 2, accent[2]); }
  };
  const cupola = (cx, base, rx, ry, colors = dome) => {
    g.part((l) => {
      l.rect(Math.round(cx - rx), base - 2, Math.round(rx * 2), 4, wall[1]);
      l.rect(Math.round(cx - rx), base - 2, Math.round(rx * 2), 1, wall[2]);
      for (let y = Math.floor(base - 2 - ry); y < base - 2; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - base + 2) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const lum = -dx * 0.55 - dy * 0.6;
        l.px(x, y, lum > 0.62 ? colors[2] : lum > -0.02 ? colors[1] : colors[0]);
      }
    });
    // ribs, and a golden knob
    for (const k of [-0.5, 0, 0.5]) for (let y = Math.round(base - 2 - ry * Math.sqrt(1 - (k * 0.7) ** 2)); y < base - 2; y += 2) g.px(Math.round(cx + k * rx * Math.sqrt(Math.max(0, 1 - ((y - base + 2) / ry) ** 2)) - 0.5), y, colors[0]);
    g.part((l) => { l.rect(Math.round(cx) - 1, Math.round(base - ry - 6), 1, 4, "#d9a13a"); l.rect(Math.round(cx) - 2, Math.round(base - ry - 5), 3, 2, "#ffcf4d"); });
  };
  const roofLife = (x, y, ww, hh) => {
    // what people keep on their roofs
    const what = spec.int(0, 5);
    if (what === 0 && ww > 26) { // washing on a line
      g.rect(x + 3, y - 3, 1, hh, wood); g.rect(x + ww - 5, y - 3, 1, hh, wood); g.rect(x + 3, y - 2, ww - 8, 1, "#f8ecd0");
      for (let i = 0; i < (ww - 14) / 6; i += 1) g.rect(x + 6 + i * 6, y - 1, 4, 5 - (i & 1), ["#f8ecd0", cloth[0], "#3d8fa0", "#e0a63a"][(i + spec.salt) & 3]);
    } else if (what === 1) for (let i = 0; i < 3; i += 1) g.part((l) => ball(l, x + 7 + i * 6, y + 3, 2.6, 3, ramp(["#b5622f", "#c97f4e", "#8f5a3a"][i])));
    else if (what === 2) g.part((l) => { l.rect(x + 5, y, ww >> 1, 6, cloth[0]); for (let i = 0; i < ww >> 1; i += 4) l.rect(x + 5 + i, y, 2, 6, cloth[1]); });
    // a wind catcher
    else if (what === 3) g.part((l) => {
      l.rect(x + ww - 14, y - 4, 8, 10, wall[1]);
      l.rect(x + ww - 14, y - 4, 8, 1, wall[2]);
      for (const i of [0, 3, 6]) l.rect(x + ww - 13 + i, y - 2, 1, 5, "#5a3a24");
    });
    else if (what === 4) for (const i of [6, 11]) g.part((l) => { l.rect(x + i, y + 2, 4, 3, "#b5622f"); ball(l, x + i + 2, y, 2.6, 2.4, ramp("#6f9a42"), 0.8, i); });
  };
  const rug = (x, y, n) => {
    const field = mix(cloth[0], "#1c1236", 0.12);
    g.rect(x - 1, y - 1, 10, 1, wood);
    g.rect(x, y, 8, n, field);
    for (const ry of [y, y + n - 1]) g.rect(x, ry, 8, 1, cloth[0]);
    for (let j = 1; j < n - 1; j += 2) { g.px(x, y + j, cloth[1]); g.px(x + 7, y + j, cloth[1]); }
    for (let j = 2; j < n - 2; j += 1) {
      const half = 3 - Math.abs(((j - 2) % 6) - 3);
      if (half > 0) g.rect(x + 4 - half, y + j, half * 2, 1, (j - 2) % 6 === 3 ? "#ffe07a" : cloth[1]);
    }
    for (let i = 0; i < 8; i += 2) g.px(x + i, y + n, cloth[1]);
  };
  const bare = (plan, from, to) => [plan.door, ...plan.wins].every((p) => p.x + p.w + 2 < from || p.x - 2 > to);

  if (kind === "tower") {
    if (spec.chance(0.36)) {
      // a slender round tower with a gallery, on a square foot
      const cx = w / 2;
      const r = Math.min(13, Math.round(w * 0.22));
      const foot = Math.round(h * 0.26);
      const deck = Math.round(h * 0.34);
      const headH = deck - 27;
      g.part((l) => { adobe(l, 4, h - foot, w - 8, foot - 1, wall, spec.salt); terrace(l, 4, h - foot - 6, w - 8, 9, wall, { crenel: 6, seed: spec.salt }); });
      g.part((l) => {
        tube(l, Math.round(cx - r), deck, r * 2, h - foot - deck + 1, wall);
        for (let y = deck + 9; y < h - foot - 4; y += 13) {
          l.rect(Math.round(cx - r), y, r * 2, 2, accent[1]);
          l.rect(Math.round(cx - r), y, r, 1, accent[2]);
          l.rect(Math.round(cx + r * 0.4), y, Math.round(r * 0.6), 2, accent[0]);
        }
      });
      for (let y = deck + 14, i = 0; y < h - foot - 9; y += 13, i += 1) archWindow(g, Math.round(cx) - 2 + (i & 1 ? 3 : -3), y, 3, 6, glassOf(i));
      g.part((l) => tube(l, Math.round(cx - r + 4), deck - 16, r * 2 - 8, 14, wall));
      for (const at of [-4, 1]) {
        g.rect(Math.round(cx) + at, deck - 13, 3, 9, spec.slow && spec.blinks ? "#4a3020" : b.glass);
        g.px(Math.round(cx) + at + 1, deck - 14, "#4a3020");
      }
      g.part((l) => {
        tube(l, Math.round(cx - r - 3), deck - 3, r * 2 + 6, 5, wall);
        for (let i = Math.round(cx - r - 3); i < cx + r + 3; i += 3) l.rect(i, deck - 7, 1, 4, wall[2]);
        l.rect(Math.round(cx - r - 3), deck - 8, r * 2 + 6, 1, wall[2]);
      });
      cupola(cx, deck - 14, r - 2, Math.max(8, Math.min(r + 1, headH)));
      doorway(g, Math.round(cx) - 5, h - 18, 11, 16, door, { arch: true, frame: wall[0] });
      for (const sx of [9, w - 14]) archWindow(g, sx, h - 17, 5, 8, { ...glassOf(sx), lattice: true });
      tiles(5, h - foot + 3, w - 10);
      return g;
    }
    // a tall house of mud with white lace around its windows, or a wind tower
    const roofH = 12;
    const bodyY = spec.chance(0.5) ? 22 : 10;
    const x = 4;
    const ww = w - 8;
    if (bodyY > 12) {
      g.part((l) => { adobe(l, x + 8, 6, ww - 16, 24, wall, 4); terrace(l, x + 8, 2, ww - 16, 7, wall, { crenel: 5 }); });
      for (let i = x + 11; i < x + ww - 11; i += 5) g.rect(i, 12, 3, 8, "#4a3020");
    }
    g.part((l) => {
      adobe(l, x, bodyY + roofH - 2, ww, h - 1 - bodyY - roofH + 2, wall, spec.salt);
      terrace(l, x, bodyY, ww, roofH, wall, { crenel: 6, seed: spec.salt });
    });
    const floors = Math.max(3, spec.floors || 4);
    const wy = bodyY + roofH;
    const plan = layout(spec, x, wy, ww, h - 1 - wy, floors, { cell: 12, winW: 5, winH: 8, doorW: 11, doorH: 16 });
    const lace = mix(wall[2], "#ffffff", 0.5);
    for (let f = 1; f < floors; f += 1) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      for (let i = x + 1; i < x + ww - 2; i += 1) g.px(i, fy + ((i >> 1) & 1), lace);
      g.rect(x + 1, fy + 3, ww - 3, 1, wall[0]);
    }
    for (const p of plan.wins) {
      g.rect(p.x - 2, p.y - 2, p.w + 4, 1, lace);
      g.rect(p.x - 2, p.y - 1, 1, p.h + 2, lace);
      g.rect(p.x + p.w + 1, p.y - 1, 1, p.h + 2, lace);
    }
    windowsOf(plan.wins, 0.3);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: true, frame: wall[0] });
    tiles(x, bodyY + roofH, ww);
    const rugAt = [x + 4, x + ww - 13, Math.round(w / 2) - 4].find((at) => bare(plan, at, at + 7));
    if (rugAt !== undefined) rug(rugAt, bodyY + roofH + 6, 18);
    return g;
  }
  if (kind === "hall") {
    // the caravanserai: a great arch between two wings, domes over it
    const roofH = Math.round(h * 0.3);
    const wingY = roofH + 2;
    g.part((l) => { adobe(l, 1, wingY + 8, w - 2, h - 10 - wingY, wall, spec.salt); terrace(l, 1, wingY, w - 2, 11, wall, { crenel: 6, seed: spec.salt }); });
    const cx = w / 2;
    const pw = Math.round(w * 0.32);
    cupola(w * 0.17, wingY + 6, 11, 11);
    cupola(w * 0.83, wingY + 6, 11, 11);
    cupola(cx, wingY + 2, Math.min(20, pw * 0.5), Math.min(wingY - 6, 19), spec.chance(0.5) ? [b.roof2[1], b.roof2[0], b.roof2[2]] : dome);
    g.part((l) => { adobe(l, Math.round(cx - pw / 2), wingY - 1, pw, h - wingY, wall, 7); l.rect(Math.round(cx - pw / 2), wingY - 1, pw, 2, wall[2]); });
    tiles(Math.round(cx - pw / 2) + 1, wingY + 3, pw - 2);
    g.part((l) => {
      const aw = pw - 14;
      const top = wingY + 14;
      l.rect(Math.round(cx - aw / 2), top + 6, aw, h - 1 - top - 6, "#5a3a24");
      ball(l, cx, top + 7, aw / 2, 7, ["#5a3a24", "#5a3a24", "#5a3a24"]);
    }, { outline: accent[0] });
    const dw = pw - 20;
    g.rect(Math.round(cx - dw / 2), h - 19, dw, 18, "#ffcf6b");
    g.rect(Math.round(cx - dw / 2), h - 19, dw, 4, "#e08a3a");
    for (const side of [-1, 1]) for (let k = 0; k < 2; k += 1) {
      const ax = Math.round(cx + side * (pw / 2 + 9 + k * 13)) - 4;
      if (ax < 4 || ax > w - 13) continue;
      g.rect(ax - 1, h - 21, 10, 20, wall[0]);
      g.rect(ax, h - 20, 8, 19, k ^ (spec.salt & 1) ? "#5a3a24" : door);
      g.rect(ax + 1, h - 22, 6, 2, wall[0]);
      if (k ^ (spec.salt & 1)) g.rect(ax + 1, h - 9, 6, 6, GOODS.sand[spec.salt % 3][k]);
      else g.rect(ax + 4, h - 20, 1, 19, mix(door, "#1c1236", 0.4));
    }
    beams(3, wingY + 13, Math.round(cx - pw / 2) - 4);
    beams(Math.round(cx + pw / 2) + 1, wingY + 13, Math.round(w / 2 - pw / 2) - 6);
    return g;
  }
  // houses and shops: one or two blocks, stepped, often with a dome
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const shop = kind === "shop";
  const stepped = floors === 2 || (w >= 44 && spec.chance(0.5));
  const lowTop = Math.round(h * (stepped ? 0.46 : 0.3));
  const deck = Math.round(Math.min(18, h * 0.24));
  if (stepped) {
    // the upper room stands back on one side of the terrace
    const uw = Math.round((w - 4) * (0.48 + spec.next() * 0.16));
    const ux = spec.chance(0.5) ? 2 : w - 2 - uw;
    const uy = lowTop - 14;
    const top = Math.max(spec.chance(0.45) ? 15 : 3, uy - 14);
    g.part((l) => { adobe(l, ux, top + 6, uw, lowTop - top + 2, wall, 5); terrace(l, ux, top, uw, 9, wall, { crenel: spec.chance(0.4) ? 5 : 0 }); });
    if (top > 12) cupola(ux + uw / 2, top + 5, Math.min(10, uw * 0.36), Math.min(top - 3, 9));
    windowsOf([{ x: ux + 5, y: lowTop - 9 + 2, w: 5, h: 7, floor: 1 }, ...(uw > 26 ? [{ x: ux + uw - 11, y: lowTop - 9 + 2, w: 5, h: 7, floor: 1 }] : [])], 0.5);
    g.part((l) => {
      adobe(l, 1, lowTop + deck - 4, w - 2, h - lowTop - deck + 3, wall, spec.salt);
      terrace(l, 1, lowTop, w - 2, deck, wall, { crenel: spec.chance(0.3) ? 6 : 0, seed: spec.salt });
    });
    const freeX = ux === 2 ? ux + uw + 1 : 3;
    if (w - uw > 18) roofLife(freeX, lowTop + 4, w - uw - 5, deck - 4);
  } else {
    const hasDome = spec.chance(0.6);
    g.part((l) => {
      adobe(l, 1, lowTop + deck - 6, w - 2, h - lowTop - deck + 5, wall, spec.salt);
      terrace(l, 1, lowTop, w - 2, deck, wall, { crenel: spec.chance(0.35) ? 5 : 0, seed: spec.salt });
    });
    if (hasDome) cupola(w / 2 + (w > 40 ? spec.int(-7, 7) : 0), lowTop + 9, Math.min(15, w * 0.32), Math.min(lowTop + 3, 15), spec.chance(0.5) ? dome : [wall[0], wall[1], wall[2]]);
    else roofLife(3, lowTop + 4, w - 6, deck - 4);
  }
  const wy = lowTop + deck;
  const plan = layout(spec, 1, wy, w - 2, h - 1 - wy, 1, { cell: shop ? 20 : 14, winW: 6, winH: 8, doorW: 10, doorH: 15 });
  windowsOf(plan.wins, 0.2);
  doorway(g, plan.door.x, Math.max(wy + 2, plan.door.y), plan.door.w, Math.min(plan.door.h, h - 3 - wy), door, { arch: true, frame: wall[0], boarded: spec.chance(0.5) });
  beams(2, wy + 1, w - 4);
  if (shop) {
    const ay = h - 25;
    for (const p of plan.wins) {
      g.rect(p.x - 5, h - 14, 16, 12, wall[0]);
      g.rect(p.x - 4, h - 13, 14, 5, "#4a3020");
      const goods = spec.pick(GOODS.sand);
      for (let i = 0; i < 3; i += 1) poly(g, [[p.x - 5 + i * 5, h - 6], [p.x - 2.5 + i * 5, h - 12], [p.x + i * 5, h - 6]], goods[i]);
      g.rect(p.x - 5, h - 6, 16, 2, "#a5743f");
    }
    // cloth stretched over the street on two poles
    g.part((l) => {
      for (let i = 0; i < w - 4; i += 1) {
        const sag = Math.round(Math.sin((i / (w - 5)) * Math.PI) * 3);
        l.rect(2 + i, ay + sag, 1, 7, Math.floor(i / 6) & 1 ? cloth[1] : cloth[0]);
        l.px(2 + i, ay + sag + 6, mix(Math.floor(i / 6) & 1 ? cloth[1] : cloth[0], "#1c1236", 0.3));
      }
    });
    g.rect(2, ay, 1, 24, wood);
    g.rect(w - 3, ay, 1, 24, wood);
  } else {
    if (spec.chance(0.55)) { // an awning over the door
      const ax = plan.door.x - 4;
      const ay = Math.max(wy + 1, plan.door.y - 7);
      g.part((l) => { for (let i = 0; i < plan.door.w + 8; i += 1) l.rect(ax + i, ay, 1, 5, Math.floor(i / 3) & 1 ? cloth[1] : cloth[0]); });
    }
    const rugAt = [4, w - 13, plan.door.x - 11, plan.door.x + 13].find((at) => at > 2 && at < w - 11 && bare(plan, at, at + 7));
    if (rugAt !== undefined && h - wy > 22) rug(rugAt, wy + 4, 15);
    if (spec.chance(0.6)) g.part((l) => {
      const px = plan.door.x > w / 2 ? 5 : w - 6;
      ball(l, px, h - 4.5, 3.2, 3.6, ramp("#b5622f"));
      l.rect(Math.round(px) - 1, h - 10, 3, 2, "#c97f4e");
    });
  }
  if (spec.chance(0.4)) tiles(1, wy - 2, w - 2);
  return g;
}

// ---------------------------------------------------------------- the night city: slabs, lit windows, signs

const NEONS = ["#ff5fa2", "#6ff0dc", "#ffe07a", "#9d7bff", "#ff8a5a", "#7dff9a"];
const GLYPHS = [["###", "#.#", "###"], ["#.#", "###", "..#"], ["###", ".#.", "#.#"], ["#..", "###", "#.#"], [".#.", "###", ".#."], ["##.", ".##", "##."], ["#.#", "#.#", "###"]];

function neonTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const wall = ramp(spec.pick(["#3b3460", "#2f3a5e", "#46305e", "#2b3f52", "#4a3350", "#353a4a"]), 0.4, 0.2);
  const top = [mix(wall[0], "#0c0a1a", 0.3), wall[1], mix(wall[2], "#ffffff", 0.06)];
  const c1 = spec.pick(NEONS);
  let c2 = spec.pick(NEONS);
  if (c2 === c1) c2 = NEONS[(NEONS.indexOf(c1) + 2) % NEONS.length];
  const flick = quick === 1; // a tired tube
  let no = 0;
  const slab3 = (x, y, ww, roofD, bottom) => g.part((l) => {
    l.rect(x, y + roofD, ww, bottom - y - roofD, wall[1]);
    l.rect(x, y + roofD, 1, bottom - y - roofD, wall[2]);
    l.rect(x + ww - 3, y + roofD, 3, bottom - y - roofD, wall[0]);
    l.rect(x, y, ww, roofD, mix(top[0], wall[1], 0.45));
    l.rect(x, y, ww, 1, top[2]);
    l.rect(x, y, 1, roofD, top[2]);
    l.rect(x + ww - 1, y, 1, roofD, wall[0]);
    l.rect(x, y + roofD - 1, ww, 1, top[2]);
    l.rect(x, y + roofD, ww, 1, wall[0]);
  });
  // rows of windows: some offices never sleep
  const grid = (x, y, ww, hh, { cw = 4, ch = 3, gx = 3, gy = 4, share = 0.5 } = {}) => {
    const cols = Math.max(1, Math.floor((ww + gx) / (cw + gx)));
    const rows = Math.max(1, Math.floor((hh + gy) / (ch + gy)));
    const ox = x + Math.floor((ww - (cols * (cw + gx) - gx)) / 2);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
      const i = no++;
      const on = lights(spec, i, share);
      const tint = hash8(i, spec.salt, 12);
      const color = tint < 170 ? "#ffe07a" : tint < 215 ? mix(c1, "#ffffff", 0.35) : "#bfe6ff";
      const px = ox + c * (cw + gx);
      const py = y + r * (ch + gy);
      g.rect(px, py, cw, ch, on ? color : "#1a1733");
      if (on) {
        g.rect(px, py + ch - 1, cw, 1, mix(color, "#c2603a", 0.35));
        if (tint % 7 === 0) g.rect(px + 1, py + 1, 1, ch - 1, "#5a4a3a");
      } else g.px(px, py, "#3a3766");
    }
  };
  const tube1 = (x, y, ww, hh, color, on = true) => { g.rect(x, y, ww, hh, on ? mix(color, "#ffffff", 0.25) : mix(color, "#1a1733", 0.65)); };
  // an upright sign with characters nobody here can read, but everybody understands
  const upright = (x, y, hh, color, on = true) => {
    g.part((l) => { l.rect(x, y, 7, hh, "#14102a"); });
    for (const [rx, ry, rw, rh] of [[x, y, 7, 1], [x, y + hh - 1, 7, 1], [x, y, 1, hh], [x + 6, y, 1, hh]]) g.rect(rx, ry, rw, rh, on ? color : mix(color, "#14102a", 0.6));
    for (let k = 0; k * 5 + 7 < hh; k += 1) {
      const glyph = GLYPHS[(spec.salt + k * 3) % GLYPHS.length];
      glyph.forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && g.px(x + 2 + i, y + 3 + k * 5 + j, on ? "#ffffff" : mix(color, "#14102a", 0.4))));
    }
    if (on) halo(g, x + 3.5, y + hh / 2, hh * 0.55, color, 0.1);
  };
  const roofStuff = (x, y, ww, d) => {
    const items = spec.int(1, ww > 40 ? 4 : 2);
    for (let i = 0; i < items; i += 1) {
      const px = x + 3 + Math.floor(((i + 0.2 + spec.next() * 0.5) / items) * (ww - 16));
      const what = spec.int(0, 5);
      if (what === 0) g.part((l) => {
        block(l, px, y + d - 11, 10, 9, 3, ramp("#5f5a80"));
        l.rect(px + 2, y + d - 6, 6, 1, "#2a2546");
        l.rect(px + 2, y + d - 4, 6, 1, "#2a2546");
      });
      else if (what === 1) g.part((l) => {
        l.rect(px + 1, y + d - 4, 1, 3, "#8b919b");
        l.rect(px + 7, y + d - 4, 1, 3, "#8b919b");
        tube(l, px, y + d - 13, 9, 9, ramp("#6a5a50"));
        ball(l, px + 4.5, y + d - 13, 4.5, 2, ramp("#7a6a60"));
      });
      else if (what === 2) {
        g.rect(px + 3, y + d - 16, 1, 14, "#8b87b0");
        g.rect(px + 1, y + d - 13, 5, 1, "#8b87b0");
        g.rect(px + 2, y + d - 10, 3, 1, "#8b87b0");
        g.rect(px + 3, y + d - 17, 1, 1, quick & 1 ? "#ff4a5a" : "#7a2a3a");
      }
      else if (what === 3) g.part((l) => { ball(l, px + 5, y + d - 8, 4.5, 4, ramp("#a9a5c9")); l.rect(px + 4, y + d - 5, 2, 3, "#5f5a80"); });
      else if (what === 4) {
        g.part((l) => l.rect(px, y + d - 5, 11, 3, "#2f6a5a"));
        for (let k = 0; k < 5; k += 1) g.rect(px + 1 + k * 2, y + d - 7 - (k & 1), 1, 3, k & 1 ? "#4fae7a" : "#2f8f7a");
      }
      else g.part((l) => { l.rect(px, y + d - 10, 9, 8, wall[2]); l.rect(px + 2, y + d - 7, 4, 5, "#14102a"); });
    }
  };
  const hologram = (cx, cy, r, color) => {
    const what = spec.int(0, 2);
    for (let y = Math.max(0, Math.round(cy - r)); y < cy + r; y += 1) for (let x = Math.max(0, Math.round(cx - r)); x < Math.min(w, cx + r); x += 1) {
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      let hit;
      if (what === 0) hit = Math.abs(dx * dx + (dy * 1) ** 2 - 0.6) < 0.24; // a ring
      else if (what === 1) hit = Math.abs(dy) < 0.55 * Math.max(0, 0.85 - Math.abs(dx)) || (dx > 0.55 && Math.abs(dy) < (dx - 0.5) * 1.1); // a fish
      else hit = Math.abs(dx) + Math.abs(dy) < 0.85; // a diamond
      if (hit && (y + quick) % 3 !== 2) g.px(x, y, withAlpha(y + quick & 1 ? color : mix(color, "#ffffff", 0.4), 0.8));
    }
    halo(g, cx, cy, r * 1.25, color, 0.12);
  };
  const street = (x, y, ww, hh) => {
    // the ground floor: glass, light, a door that slides
    const doorAt = spec.chance(0.5) ? x + ww - 14 : x + 3;
    g.rect(x + 1, y, ww - 3, hh, "#14102a");
    const warm = spec.pick(["#ffd98a", "#ffc0d8", "#c8fff4", "#fff1a8"]);
    for (let i = x + 2; i < x + ww - 7; i += 8) if (Math.abs(i - doorAt) > 7 || i + 7 < doorAt) {
      g.rect(i, y + 2, 7, hh - 5, warm);
      g.rect(i, y + 2, 7, 2, mix(warm, "#ffffff", 0.6));
      g.rect(i + 1 + (hash8(i, spec.salt, 3) & 3), y + hh - 8, 2, 5, mix(warm, "#1c1236", 0.62));
      g.rect(i + 5, y + hh - 6, 1, 3, mix(warm, "#1c1236", 0.5));
    }
    g.rect(doorAt, y + 1, 10, hh - 1, "#2a2546");
    g.rect(doorAt + 1, y + 2, 8, hh - 3, mix(warm, "#5fa8c8", 0.45));
    g.rect(doorAt + 5, y + 2, 1, hh - 3, "#2a2546");
    g.rect(doorAt, y, 10, 1, c2);
  };

  if (kind === "tower") {
    const roofD = 9;
    const setbacks = h > 118 ? 2 : spec.chance(0.6) ? 1 : 0;
    let x = 3;
    let ww = w - 6;
    const crown = spec.int(0, 2);
    const head = 12;
    // from the top down: each block a little wider than the one above
    const blocks = [];
    let y = head;
    for (let i = 0; i <= setbacks; i += 1) {
      const cut = (setbacks - i) * 5;
      const part = i === setbacks ? h - 1 : Math.round(head + ((h - head) * (i + 1) * (0.62 / (setbacks + 1))));
      blocks.push({ x: x + cut, y, ww: ww - cut * 2, bottom: part + (i === setbacks ? 0 : roofD) });
      y = part;
    }
    if (crown === 0) { g.rect(Math.round(w / 2) - 1, 1, 2, head + 2, "#8b87b0"); g.rect(Math.round(w / 2) - 1, 0, 2, 2, quick & 1 ? "#ff4a5a" : "#7a2a3a"); }
    for (const [i, bl] of blocks.entries()) {
      slab3(bl.x, bl.y, bl.ww, roofD, bl.bottom);
      if (i === 0) { if (crown === 1) hologram(w / 2, 10, 10, c1); else if (crown === 2) roofStuff(bl.x, bl.y, bl.ww, roofD); }
      tube1(bl.x, bl.y + roofD - 1, bl.ww, 1, c1, i > 0 || !flick);
      const lower = i === blocks.length - 1;
      const gy = bl.y + roofD + 4;
      grid(bl.x + 4, gy, bl.ww - 9, (lower ? h - 22 : bl.bottom - roofD - 2) - gy, spec.style === 0 ? { cw: 3, ch: 4, gx: 2, gy: 3, share: 0.55 } : spec.style === 1 ? { cw: bl.ww - 11, ch: 2, gx: 0, gy: 4, share: 0.62 } : { cw: 5, ch: 4, gx: 3, gy: 4, share: 0.48 });
    }
    // a column of light down one corner
    const edge = spec.chance(0.5) ? 4 : w - 7;
    const last = blocks[blocks.length - 1];
    for (let yy = last.y + roofD + 1; yy < h - 18; yy += 1) if ((yy + quick * 3) % 12 !== 0) g.px(edge, yy, c2);
    if (spec.chance(0.7)) upright(edge < 9 ? w - 12 : 6, last.y + roofD + 6, Math.min(37, h - 34 - last.y), c2, !flick);
    street(3, h - 16, w - 6, 15);
    tube1(3, h - 18, w - 6, 2, c1);
    return g;
  }
  const shop = kind === "shop";
  const roofD = Math.round(h * (kind === "hall" ? 0.3 : 0.32));
  const y0 = kind === "hall" ? 8 : 6;
  slab3(1, y0, w - 2, roofD, h - 1);
  roofStuff(2, y0, w - 4, roofD);
  if (kind === "hall") {
    // the arena: a wide front, a moving band of light, a sign the size of a house
    const label = spec.pick(["ARENA", "MEGAPLEX", "SKY MALL", "TERMINAL"]);
    const sw = textWidth(label) + 14;
    const sx = Math.round(w / 2 - sw / 2);
    const sy = y0 + roofD - 7;
    street(2, h - 18, w - 4, 17);
    for (let i = 0; i < w - 6; i += 1) g.rect(3 + i, h - 21, 1, 2, ((i >> 2) + quick) & 1 ? c1 : c2);
    grid(7, y0 + roofD + 8, w - 15, h - 30 - y0 - roofD, { cw: 6, ch: 4, gx: 3, gy: 3, share: 0.5 });
    g.part((l) => l.rect(sx, sy, sw, 15, "#14102a"));
    for (const [rx, ry, rw, rh] of [[sx, sy, sw, 1], [sx, sy + 14, sw, 1], [sx, sy, 1, 15], [sx + sw - 1, sy, 1, 15]]) g.rect(rx, ry, rw, rh, c2);
    text(g, label, sx + 7, sy + 4, flick ? mix(c1, "#14102a", 0.45) : mix(c1, "#ffffff", 0.35));
    halo(g, w / 2, sy + 7, 26, c1, 0.09);
    return g;
  }
  const label = spec.pick(SHOP_SIGNS.neon);
  if (shop) {
    street(2, h - 17, w - 4, 16);
    const sy = h - 28;
    grid(6, y0 + roofD + 3, w - 14, sy - y0 - roofD - 5, { cw: 5, ch: 4, gx: 3, gy: 3, share: 0.5 });
    g.part((l) => l.rect(3, sy, w - 6, 9, "#14102a"));
    g.rect(3, sy + 8, w - 6, 1, c1);
    g.rect(3, sy, w - 6, 1, c1);
    signText(g, label, w / 2 - (spec.chance(0.5) ? 5 : 0), sy + 2, flick ? mix(c1, "#14102a", 0.4) : "#ffffff", w - 14);
    halo(g, w / 2, sy + 4, w * 0.4, c1, 0.1);
    if (spec.chance(0.6)) upright(w - 9, y0 + roofD + 2, 24, c2, quick !== 2);
    if (spec.chance(0.5)) { // lanterns
      for (let i = 8; i < w - 8; i += 10) { g.rect(i, h - 18, 1, 2, "#16121f"); g.rect(i - 1, h - 16, 3, 3, "#ff6a4a"); g.px(i, h - 15, "#ffd08a"); }
    }
    return g;
  }
  // flats: windows with lives behind them, balconies, machines
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wy = y0 + roofD;
  const plan = layout(spec, 1, wy, w - 2, h - 1 - wy, floors, { cell: 12, winW: 7, winH: 6, doorW: 9, doorH: 14 });
  for (const p of plan.wins) {
    const i = no++;
    const on = lights(spec, i, 0.62);
    const color = hash8(i, spec.salt, 4) > 60 ? "#ffe07a" : mix(c1, "#ffffff", 0.3);
    pane(g, p.x, p.y, p.w, p.h, { frame: "#1c1832", lit: on, glass: color, dark: "#1d1b3c", bars: hash8(i, 2, spec.salt) > 128 });
    if (p.floor > 0 && hash8(i, spec.salt, 5) > 130) {
      g.part((l) => { l.rect(p.x - 2, p.y + p.h + 1, p.w + 4, 2, wall[2]); });
      g.rect(p.x - 1, p.y + p.h - 2, 1, 3, wall[2]);
      g.rect(p.x + p.w, p.y + p.h - 2, 1, 3, wall[2]);
    }
    else if (hash8(i, spec.salt, 6) > 170) { g.part((l) => { l.rect(p.x + 1, p.y + p.h + 1, 6, 4, "#8b87b0"); l.rect(p.x + 2, p.y + p.h + 2, 3, 2, "#4a4668"); }); }
  }
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, mix(c2, "#2a2546", 0.55), { frame: "#14102a", boarded: false, knob: c1, step: "#544b86" });
  g.rect(plan.door.x - 2, plan.door.y - 3, plan.door.w + 4, 1, flick ? mix(c1, "#14102a", 0.5) : c1);
  tube1(1, wy - 1, w - 2, 1, c2);
  // pipes and cables down the wall
  const pipe = spec.chance(0.5) ? 3 : w - 7;
  g.rect(pipe, wy + 1, 2, h - wy - 2, "#544b86");
  g.rect(pipe + 1, wy + 1, 1, h - wy - 2, "#231f3a");
  if (spec.chance(0.6)) upright(pipe < 9 ? w - 9 : 2, wy - 8, Math.min(27, h - wy - 10), c1, !flick);
  return g;
}

// ---------------------------------------------------------------- the foundry town: brick, iron sheet, pipes, smoke

const BRICKS = ["#9a5a38", "#a86442", "#8a4e34", "#b07048", "#7f5040"];
const SHEETS = [["#50545c", "#6b7079", "#8b919b"], ["#843c14", "#a8501e", "#c96a30"], ["#4a5a52", "#647a6e", "#86a092"], ["#5a4a42", "#776458", "#9a8676"], ["#6a5a2a", "#8f7d3f", "#b5a35c"]];

function foundryTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const wall = ramp(spec.pick(BRICKS), 0.36, 0.26);
  const roof = spec.pick(SHEETS);
  const iron = ramp("#4a4f5a");
  const lit = (i, share = 0.7) => ({ frame: "#2f2a2c", lit: lights(spec, i, share), glass: b.glass, dark: "#3a3f4a" });
  let no = 0;
  const panes = (list) => { for (const p of list) { pane(g, p.x, p.y, p.w, p.h, { ...lit(no++), sill: wall[2] }); g.rect(p.x - 1, p.y - 2, p.w + 2, 1, wall[0]); } };
  const pipeV = (x, y0, y1) => {
    g.rect(x - 1, y0, 4, y1 - y0, OUTLINE);
    g.rect(x, y0, 2, y1 - y0, "#8b919b");
    g.rect(x + 1, y0, 1, y1 - y0, "#50545c");
    for (let y = y0 + 3; y < y1 - 1; y += 9) { g.rect(x - 1, y, 4, 2, "#aab1ba"); g.rect(x - 1, y + 2, 4, 1, OUTLINE); }
  };
  const patches = (x, y, ww, hh) => {
    for (let i = 0; i < 3; i += 1) if (spec.chance(0.6)) {
      const px = x + 3 + spec.int(0, Math.max(1, ww - 18));
      const py = y + 2 + spec.int(0, Math.max(1, hh - 11));
      const c = spec.pick(SHEETS);
      for (let k = 0; k < 11; k += 1) g.rect(px + k, py, 1, 7, c[[2, 1, 1, 0][k % 4]]);
      g.rect(px, py + 6, 11, 1, c[0]);
      g.px(px + 1, py + 1, "#dfe4ea");
      g.px(px + 9, py + 1, "#dfe4ea");
    }
  };
  const tallStack = (x, y, sw, bottom, size = 1.2) => {
    g.part((l) => {
      brickwork(l, x, y, sw, bottom - y, wall, 9);
      l.rect(x - 1, y, sw + 2, 3, wall[2]);
      l.rect(x, y + 6, sw, 2, "#3a3f47");
      l.rect(x + 2, y, sw - 4, 1, "#1c120c");
    });
    if (spec.smokes) smoke(g, x + sw / 2, y, quick, ["#5a4a44", "#8f7f78"], size);
  };
  const gear = (cx, cy, r, color) => {
    g.part((l) => {
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 + (quick * Math.PI) / 16;
        l.rect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3, color);
      }
      ball(l, cx + 0.5, cy + 0.5, r, r, ramp(color));
    });
    ball(g, cx + 0.5, cy + 0.5, r * 0.42, r * 0.42, [wall[0], wall[0], wall[1]]);
  };
  const roller = (x, y, dw, dh, open) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#2b1c12");
    if (open) { // the furnace inside
      g.rect(x, y, dw, dh, "#5a2410");
      g.rect(x + 2, y + 5, dw - 4, dh - 5, ["#ff8a1a", "#ff9a2a", "#ffa83a", "#ff9a2a"][quick]);
      g.rect(x + 5, y + 9, dw - 10, dh - 9, "#ffd35c");
      g.rect(x, y, dw, 5, "#6b7079");
      for (let j = 1; j < 5; j += 2) g.rect(x, y + j, dw, 1, "#50545c");
      halo(g, x + dw / 2, y + dh - 3, dw * 0.85, "#ff9a1a", 0.14);
    } else { g.rect(x, y, dw, dh, "#6b7079"); for (let j = 2; j < dh; j += 3) g.rect(x, y + j, dw, 1, "#50545c"); g.rect(x, y, dw, 1, "#8b919b"); g.rect(x + (dw >> 1) - 2, y + dh - 3, 4, 1, "#2b1c12"); }
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 3, (i >> 1) & 1 ? "#ffcf4d" : "#2b1c12");
  };
  // sawteeth: each a slope of sheet and a face of glass
  const teeth = (x, y, ww, hh, n) => {
    const tw = ww / n;
    g.part((l) => {
      for (let k = 0; k < n; k += 1) for (let i = Math.round(x + k * tw); i < Math.round(x + (k + 1) * tw); i += 1) {
        const u = (i - (x + k * tw)) / tw;
        const top = Math.round(y + (1 - u) * hh * 0.62);
        const glass = u > 0.8;
        for (let j = top; j < y + hh; j += 1) l.px(i, j, glass ? (j - top < 2 ? roof[2] : (j - top) % 6 === 5 ? "#3a3f47" : i % 3 === 0 ? "#6f98a8" : j < y + hh * 0.5 ? "#cfeaf2" : "#9fd3e4") : j - top < 1 ? roof[2] : (i + k) % 4 === 0 ? roof[2] : (i + k) % 4 === 3 ? mix(roof[1], roof[0], 0.6) : roof[1]);
      }
    });
    for (let k = 1; k < n; k += 1) g.rect(Math.round(x + k * tw), y + 2, 1, hh - 2, OUTLINE);
  };

  if (kind === "hall") {
    const roofH = Math.round(h * 0.36);
    const y = 12;
    const wy = y + roofH;
    tallStack(spec.chance(0.5) ? 7 : w - 17, 6, 10, wy, 1.3);
    if (w > 100) tallStack(Math.round(w * 0.42), 11, 8, wy, 1);
    g.part((l) => brickwork(l, 2, wy - 1, w - 4, h - wy, wall, spec.salt));
    teeth(1, y + 6, w - 2, roofH - 4, Math.max(3, Math.round(w / 28)));
    g.rect(2, wy + 3, w - 4, 2, wall[2]);
    g.rect(2, wy + 5, w - 4, 1, wall[0]);
    const dw = Math.min(30, Math.round(w * 0.27));
    const dx = Math.round(w / 2 - dw / 2);
    roller(dx, h - 23, dw, 22, spec.chance(0.7));
    gear(Math.round(w / 2), wy + 8, 7, "#ffcf4d");
    for (const side of [0, 1]) {
      const x0 = side ? dx + dw + 7 : 7;
      const room = side ? w - 7 - x0 : dx - 7 - x0;
      const n = Math.max(1, Math.floor(room / 13));
      for (let i = 0; i < n; i += 1) {
        const wx = Math.round(x0 + (room / n) * (i + 0.5) - 4);
        const o = lit(no++, 0.8);
        g.part((l) => { l.rect(wx, wy + 11, 8, h - wy - 20, o.lit ? "#ffb54d" : "#46505e"); });
        for (let j = 0; j < h - wy - 20; j += 4) g.rect(wx, wy + 11 + j, 8, 1, "#2f2a2c");
        g.rect(wx + 3, wy + 11, 1, h - wy - 20, "#2f2a2c");
        g.rect(wx, wy + 11, 8, 1, o.lit ? "#ffe0a0" : "#7f93a8");
      }
    }
    pipeV(4, wy + 6, h - 1);
    g.rect(6, wy + 8, dx - 6, 1, OUTLINE);
    return g;
  }
  if (kind === "tower") {
    if (spec.style === 0) {
      // the water tower: a tank on iron legs, a hut under it
      const r = w / 2 - 3;
      const tankH = Math.round(h * 0.36);
      const ty = 16;
      g.part((l) => {
        for (const [x0, x1] of [[w * 0.26, 7], [w * 0.74, w - 8]]) stroke(l, x0, ty + tankH, x1, h - 3, iron[1], 3);
        stroke(l, w / 2, ty + tankH, w / 2, h - 3, iron[0], 4);
      });
      for (let y = ty + tankH + 12; y < h - 14; y += 18) {
        g.rect(10, y, w - 20, 1, "#8b919b");
        stroke(g, 12, y, w - 12, y + 17, "#50545c");
        stroke(g, w - 12, y, 12, y + 17, "#50545c");
      }
      g.part((l) => {
        for (let x = Math.round(w / 2 - r); x < w / 2 + r; x += 1) {
          const dx = (x + 0.5 - w / 2) / r;
          const low = Math.sqrt(1 - dx * dx) * 5;
          l.rect(x, ty, 1, Math.round(tankH + low), dx < -0.6 ? roof[2] : dx > 0.45 ? roof[0] : roof[1]);
        }
      });
      for (const y of [ty + 8, ty + tankH - 8]) for (let x = Math.round(w / 2 - r); x < w / 2 + r; x += 1) {
        const dx = (x + 0.5 - w / 2) / r;
        g.px(x, Math.round(y + Math.sqrt(1 - dx * dx) * 4), roof[0]);
      }
      g.part((l) => {
        for (let j = 0; j < 14; j += 1) {
          const half = (r + 1) * (j / 13);
          for (let x = Math.round(w / 2 - half); x < w / 2 + half; x += 1) l.px(x, 4 + j, (x + 0.5 - w / 2) / half < -0.2 ? "#9aa0a8" : (x + 0.5 - w / 2) / half > 0.4 ? "#4a4f5a" : "#6b7079");
        }
        l.rect(Math.round(w / 2) - 1, 0, 2, 5, "#8b919b");
      });
      signText(g, spec.pick(["No 4", "RUST", "H2O", "WORKS"]), w / 2, ty + Math.round(tankH / 2), "#fff1d0", r * 2 - 8);
      g.part((l) => {
        brickwork(l, Math.round(w / 2) - 11, h - 24, 22, 23, wall, 2);
        l.rect(Math.round(w / 2) - 13, h - 27, 26, 4, roof[1]);
        l.rect(Math.round(w / 2) - 13, h - 27, 26, 1, roof[2]);
      });
      doorway(g, Math.round(w / 2) - 5, h - 15, 9, 14, "#3a3f47", { frame: "#2b1c12" });
      return g;
    }
    // a tall works building with a tank on top
    const top = 22;
    const roofD = 9;
    g.part((l) => {
      brickwork(l, 4, top + roofD - 1, w - 8, h - top - roofD, wall, spec.salt);
      l.rect(3, top, w - 6, roofD, mix(wall[0], "#3a3f47", 0.5));
      l.rect(3, top, w - 6, 2, wall[2]);
      l.rect(3, top + roofD - 1, w - 6, 2, wall[2]);
    });
    g.part((l) => { tube(l, 9, 8, 16, 18, roof); l.rect(8, 7, 18, 3, roof[2]); for (const x of [10, 23]) l.rect(x, 26, 1, 3, "#3a3f47"); });
    tallStack(w - 18, 9, 8, top + 7, 1.1);
    const floors = Math.max(3, spec.floors || 4);
    const wy = top + roofD + 2;
    const plan = layout(spec, 4, wy, w - 8, h - 1 - wy, floors, { cell: 14, winW: 8, winH: 9, doorW: 12, doorH: 15 });
    for (let f = 1; f < floors; f += 1) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      g.rect(5, fy, w - 10, 1, wall[0]);
      g.rect(5, fy - 1, w - 10, 1, wall[2]);
    }
    panes(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, "#50545c", { frame: "#2b1c12" });
    pipeV(spec.chance(0.5) ? 6 : w - 10, wy - 4, h - 1);
    // the outside stairs
    for (let f = 1; f < floors; f += 1) if (spec.chance(0.5)) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      g.part((l) => l.rect(8, fy + 1, w - 18, 2, "#8b919b"));
    }
    return g;
  }
  const shop = kind === "shop";
  const floors = shop ? 1 : Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(38, Math.round(h * 0.55)) : Math.round(h * (shop ? 0.52 : 0.46));
  const y = h - 1 - wallH;
  if (shop) {
    g.part((l) => brickwork(l, 2, y - 1, w - 4, wallH + 1, wall, spec.salt));
    teeth(1, 4, w - 2, y - 2, Math.max(2, Math.round(w / 32)));
    const dw = Math.round(w * 0.38);
    const left = spec.chance(0.5);
    roller(left ? 7 : w - 7 - dw, h - 19, dw, 18, spec.chance(0.35));
    const rest = left ? 12 + dw : 5;
    const room = w - dw - 17;
    pane(g, rest + 1, h - 17, Math.max(7, Math.min(12, room - 12)), 9, { ...lit(no++, 0.8), bars: true });
    doorway(g, rest + Math.max(9, Math.min(14, room - 10)), h - 15, 8, 14, spec.pick(["#3a5a5a", "#7d4629", "#50545c"]), { frame: "#2b1c12" });
    g.part((l) => {
      l.rect(5, y + 2, w - 10, 9, "#2b2420");
      for (let i = 5; i < w - 5; i += 1) if (((i + y) >> 2) & 1) { l.px(i, y + 2, "#ffcf4d"); l.px(i, y + 10, "#ffcf4d"); }
    });
    signText(g, spec.pick(SHOP_SIGNS.rust), w / 2, y + 4, "#ffcf4d", w - 16);
    if (spec.chance(0.5)) gear(w - 10, y - 2, 5, "#aab1ba");
    return g;
  }
  const front = spec.chance(w < 46 ? 0.55 : 0.25);
  if (front) {
    const rise = Math.min(16, Math.round(w * 0.28));
    const top = Math.max(12, y - rise);
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, h - 1, (sheet, ...at) => brickwork(sheet, ...at, wall, spec.salt)));
    const inside = h - 1 - top - rise;
    const plan = layout(spec, 3, h - 1 - inside, w - 6, inside, floors, { winW: 6, winH: 8 });
    panes(plan.wins);
    panes([{ x: Math.round(w / 2) - 3, y: top + 7, w: 6, h: 5 }]);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, spec.pick(["#3a5a5a", "#50545c", "#7a3a2a", "#8f7d3f"]), { frame: wall[0] });
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 1, Math.max(8, top - 3), roof, { seed: spec.salt, course: 4, barge: ["#2f2a2c", "#50545c", "#8b919b"], thick: 2 }));
    chimneyStack(g, Math.round(w * 0.7), Math.max(5, top - 9), 7, 13, wall, { pots: 2 });
    if (spec.smokes) smoke(g, Math.round(w * 0.7) + 3, Math.max(5, top - 9) - 1, quick, ["#5a4a44", "#8f7f78"]);
    pipeV(spec.chance(0.5) ? 4 : w - 7, y + 4, h - 1);
    return g;
  }
  g.part((l) => brickwork(l, 3, y - 1, w - 6, wallH + 1, wall, spec.salt));
  const plan = layout(spec, 3, y, w - 6, wallH, floors, { winW: 6, winH: 8 });
  if (floors === 2) { g.rect(4, Math.round(h - 1 - wallH / 2), w - 8, 1, wall[2]); g.rect(4, Math.round(h - wallH / 2), w - 8, 1, wall[0]); }
  panes(plan.wins);
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, spec.pick(["#3a5a5a", "#50545c", "#7a3a2a", "#8f7d3f"]), { frame: wall[0] });
  const flat = spec.chance(0.35);
  if (flat) {
    g.part((l) => {
      l.rect(1, 9, w - 2, y - 6, mix(wall[0], "#3a3f47", 0.55));
      l.rect(1, 9, w - 2, 2, wall[2]);
      l.rect(1, y, w - 2, 3, wall[1]);
      l.rect(1, y, w - 2, 1, wall[2]);
    });
    g.part((l) => {
      const tx = spec.int(4, Math.max(5, w - 26));
      tube(l, tx, 3, 15, Math.max(10, y - 9), ramp("#7d5230"));
      for (let j = 7; j < y - 6; j += 6) l.rect(tx, j, 15, 1, "#3a3f47");
      ball(l, tx + 7.5, 4, 7.5, 3, roof);
    });
  } else {
    g.part((l) => slope(l, 0, 6, w, y - 3, roof, { inset: spec.int(0, 5), seed: spec.salt, kind: "sheet" }));
    patches(4, 9, w - 8, y - 10);
    // streaks of rust
    for (let i = 0; i < 2; i += 1) if (spec.chance(0.7)) g.rect(4 + spec.int(0, w - 14), 8 + spec.int(0, 3), 2, Math.max(4, y - 13), mix(roof[1], "#8f4a1c", 0.45));
  }
  chimneyStack(g, spec.chance(0.5) ? w - 13 : 6, 4, 7, Math.max(10, Math.round(y * 0.55)), wall, { pots: 2 });
  if (spec.smokes) smoke(g, (spec.salt & 1 ? w - 10 : 10), 3, quick, ["#5a4a44", "#8f7f78"]);
  if (spec.chance(0.6)) pipeV(plan.door.x > w / 2 ? 5 : w - 8, y + 4, h - 1);
  return g;
}

// ---------------------------------------------------------------- the port: painted boards, sheet roofs, containers

const PAINTS = ["#d5dde0", "#c8402e", "#2f6fa8", "#e0b84a", "#4f8f7a", "#e8a07a", "#7f93a8", "#f0ead8"];

function portTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const paint = spec.pick(PAINTS);
  const wall = ramp(paint, 0.3, 0.38);
  const roof = spec.pick([[b.roof[1], b.roof[0], b.roof[2]], [b.roof2[1], b.roof2[0], b.roof2[2]], ["#4a5560", "#66727c", "#8b979f"], ["#3f6a5a", "#578a74", "#7cac96"], ["#8a6a3a", "#b08d52", "#d0b074"]]);
  const white = "#f2f7f8";
  const trim = paint === "#d5dde0" || paint === "#f0ead8" ? "#2f5fb3" : white;
  const door = spec.pick(["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#4a5560"]);
  let no = 0;
  const glazed = (i, share = 0.34) => ({ frame: trim, lit: lights(spec, i, share), glass: "#ffe9a8", dark: "#3f6f8a" });
  const panes = (list, share) => { for (const p of list) pane(g, p.x, p.y, p.w, p.h, { ...glazed(no++, share), sill: trim }); };
  const lifeRing = (cx, cy) => {
    g.part((l) => ring(l, cx, cy, 4.4, 4.4, "#e2604d", 2));
    for (const [dx, dy] of [[0, -3.5], [0, 3], [-3.5, 0], [3, 0]]) g.rect(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), 1, 1, white);
  };
  const floats = (x, y) => {
    g.rect(x, y, 8, 1, "#8f6f3f");
    for (let j = 1; j < 9; j += 1) for (let i = (j & 1); i < 8; i += 2) g.px(x + i, y + j, "#c8a46a");
    for (const [i, c] of [[1, "#e2604d"], [4, "#ffcf4d"], [6, "#2f5fb3"]]) g.part((l) => ball(l, x + i + 0.5, y + 9.5, 1.6, 1.8, ramp(c)));
  };
  const seams = (x, y, ww, hh, inset = 0) => g.part((l) => { // a sheet roof that falls towards us
    for (let j = 0; j < hh; j += 1) {
      const cut = Math.round(inset * (1 - j / hh));
      for (let i = x + cut; i < x + ww - cut; i += 1) {
        const m = (i - x) % 5;
        l.px(i, y + j, j < 2 ? roof[2] : j > hh - 3 ? roof[0] : m === 0 ? roof[2] : m === 4 ? mix(roof[1], roof[0], 0.75) : j % 13 === 12 ? mix(roof[1], roof[0], 0.35) : roof[1]);
      }
    }
  });
  const container = (x, y, cw, ch, color, tag) => g.part((l) => {
    const c = ramp(color, 0.32, 0.25);
    l.rect(x, y, cw, 4, c[2]);
    l.rect(x, y + 4, cw, ch - 4, c[1]);
    for (let i = x + 1; i < x + cw - 1; i += 3) l.rect(i, y + 6, 1, ch - 8, c[0]);
    l.rect(x, y + 4, cw, 1, c[0]);
    l.rect(x + cw - 1, y + 4, 1, ch - 4, c[0]);
    l.rect(x, y + ch - 1, cw, 1, c[0]);
    if (tag) { l.rect(x + 4, y + 8, textWidth(tag, "3x5") + 4, 7, c[1]); text(l, tag, x + 6, y + 9, white, { font: "3x5" }); }
  });

  if (kind === "tower") {
    if (spec.style === 0) {
      // boxes from everywhere, as high as the crane reaches
      const colors = ["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#7f93a8", "#d5dde0", "#e07a3a"];
      const rows = Math.max(4, Math.floor((h - 16) / 19));
      const rh = (h - 14) / rows;
      const tags = ["LX 04", "MAERA", "NORD", "KITO", "OSLO", "77-B"];
      for (let r = rows - 1; r >= 0; r -= 1) {
        const y = Math.round(h - 1 - (r + 1) * rh);
        const split = hash8(r, spec.salt, 3) > 150 && r < rows - 1;
        const shift = r === rows - 1 ? spec.int(0, 8) : 0;
        if (split) {
          container(2, y, (w >> 1) - 3, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 1) % 7], null);
          container((w >> 1) + 1, y, (w >> 1) - 3, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 2) % 7], null);
        }
        else container(2 + shift, y, w - 4 - shift, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 1) % 7], tags[hash8(r, spec.salt, 4) % tags.length]);
      }
      // somebody lives in the lowest one
      doorway(g, 6, h - 14, 8, 13, "#4a5560", { frame: OUTLINE });
      pane(g, w - 20, h - 12, 11, 6, glazed(no++, 0.9));
      g.part((l) => {
        l.rect(w - 6, 12, 1, h - 14, "#8b9698");
        l.rect(w - 3, 12, 1, h - 14, "#8b9698");
        for (let y = 14; y < h - 3; y += 4) l.rect(w - 6, y, 4, 1, "#c3cbca");
      });
      return g;
    }
    // the harbour master's tower
    const cx = w / 2;
    const headY = 14;
    const base = h - 30;
    g.part((l) => { boards(l, Math.round(cx) - 11, headY + 20, 22, h - 1 - headY - 20, ramp(white, 0.24, 0.5), 7); });
    for (let y = headY + 34, k = 0; y < base - 6; y += 15, k += 1) {
      g.rect(Math.round(cx) - 11, y - 7, 22, 4, k & 1 ? "#c8402e" : roof[1]);
      panes([{ x: Math.round(cx) - 3, y, w: 6, h: 6 }]);
    }
    g.part((l) => {
      boards(l, 3, base, w - 6, 29, wall, 3);
      l.rect(2, base - 5, w - 4, 6, roof[1]);
      l.rect(2, base - 5, w - 4, 1, roof[2]);
      l.rect(2, base, w - 4, 1, roof[0]);
    });
    const plan = layout(spec, 3, base, w - 6, 29, 1, { winW: 7, winH: 8, doorH: 16 });
    panes(plan.wins, 0.5);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    // glass all round, a gallery, the aerials
    g.part((l) => {
      l.rect(5, headY + 17, w - 10, 4, "#8b9698");
      l.rect(5, headY + 17, w - 10, 1, white);
      for (let x = 6; x < w - 5; x += 4) l.rect(x, headY + 13, 1, 4, "#c3cbca");
    });
    g.part((l) => {
      l.rect(9, headY + 4, w - 18, 13, "#58b0c8");
      for (let x = 9; x < w - 9; x += 7) l.rect(x, headY + 4, 1, 13, white);
      l.rect(9, headY + 4, w - 18, 2, "#bfe6f5");
    });
    for (let x = 12; x < w - 12; x += 7) stroke(g, x, headY + 14, x + 3, headY + 8, "#dff2fa");
    g.part((l) => { l.rect(6, headY - 2, w - 12, 6, roof[1]); l.rect(6, headY - 2, w - 12, 2, roof[2]); l.rect(6, headY + 3, w - 12, 1, roof[0]); });
    g.rect(Math.round(cx) - 1, 1, 1, headY - 3, "#4a5560");
    g.rect(Math.round(cx) - 5 + quick, 6, 9 - quick * 2, 2, white); // the radar turns
    g.rect(Math.round(cx) - 1, 0, 1, 2, quick & 1 ? "#ff5a4a" : "#8a2a1e");
    return g;
  }
  if (kind === "hall") {
    // a warehouse on the quay: numbers as tall as a man, doors as wide as a truck
    const roofH = Math.round(h * 0.46);
    const wy = roofH;
    const metal = spec.chance(0.6);
    g.part((l) => (metal ? boards(l, 3, wy - 1, w - 6, h - wy, wall, 4, true) : brickwork(l, 3, wy - 1, w - 6, h - wy, ramp("#a05a44"), spec.salt)));
    if (spec.chance(0.5)) { // an arched roof
      g.part((l) => {
        for (let i = 0; i < w; i += 1) {
          const lift = Math.round(Math.sqrt(1 - ((i + 0.5 - w / 2) / (w / 2)) ** 2) * 13);
          for (let j = 16 - lift; j < roofH + 2; j += 1) l.px(i, j, i % 6 === 0 ? roof[2] : i % 6 === 5 ? mix(roof[1], roof[0], 0.7) : j < 18 - lift ? roof[2] : j > roofH - 1 ? roof[0] : i > w * 0.8 ? mix(roof[1], roof[0], 0.4) : roof[1]);
        }
      });
      for (const at of [0.25, 0.5, 0.75]) g.part((l) => {
        l.rect(Math.round(w * at) - 6, Math.round(roofH * 0.42), 12, 8, "#9fd3e4");
        l.rect(Math.round(w * at) - 6, Math.round(roofH * 0.42), 12, 1, white);
      });
    } else { seams(0, 5, w, roofH - 2, spec.int(0, 6)); for (const at of [0.2, 0.5, 0.8]) g.part((l) => { l.rect(Math.round(w * at) - 4, 2, 8, 9, "#8b979f"); l.rect(Math.round(w * at) - 5, 1, 10, 3, "#c3cbca"); }); }
    const n = w > 104 ? 3 : 2;
    for (let k = 0; k < n; k += 1) {
      const dw = Math.min(24, Math.round(w / n) - 12);
      const dx = Math.round(((k + 0.5) * w) / n - dw / 2);
      g.rect(dx - 1, h - 23, dw + 2, 22, OUTLINE);
      const open = k === spec.salt % n;
      g.rect(dx, h - 22, dw, 21, open ? "#2a3440" : "#9aa6a8");
      if (open) {
        g.rect(dx, h - 22, dw, 4, "#9aa6a8");
        g.part((l) => { l.rect(dx + 3, h - 10, 8, 9, "#b89a6a"); l.rect(dx + 11, h - 8, 8, 7, "#9a7a4a"); l.rect(dx + 5, h - 15, 7, 6, "#4f8fd0"); });
      }
      else for (let j = 2; j < 21; j += 3) g.rect(dx, h - 22 + j, dw, 1, "#7f8c90");
      for (let i = 0; i < dw; i += 1) g.px(dx + i, h - 24, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
      text(g, String(((spec.salt + k) % 9) + 1), dx + (dw >> 1) - 2, wy + 5, metal ? trim : white);
    }
    return g;
  }
  const shop = kind === "shop";
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(40, Math.round(h * 0.57)) : Math.round(h * 0.48);
  const y = h - 1 - wallH;
  const upright = spec.chance(0.4);
  const gable = !shop && spec.chance(0.45);
  const plan = layout(spec, 3, y, w - 6, wallH, floors, shop ? { cell: 20, wide: 14, doorW: 10 } : { winW: 7, winH: 7 });
  if (gable) {
    const rise = Math.min(13, Math.round(w * 0.24));
    const top = Math.max(12, y - rise);
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, h - 1, (sheet, ...at) => boards(sheet, ...at, wall, 3, upright)));
    panes(plan.wins.map((p) => ({ ...p, y: Math.max(p.y, top + rise + 3) })));
    // a round window up there
    g.part((l) => ball(l, w / 2, top + rise * 0.62, 3.6, 3.6, ["#3f6f8a", "#58b0c8", "#dff2fa"]), { outline: trim });
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 1, Math.max(8, top - 2), roof, { seed: spec.salt, course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
  } else {
    g.part((l) => boards(l, 3, y - 1, w - 6, wallH + 1, wall, 3, upright));
    for (const x of [3, w - 5]) g.rect(x, y, 2, wallH, trim);
    if (floors === 2) g.rect(4, Math.round(h - 1 - wallH / 2), w - 8, 1, trim);
    panes(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    seams(0, spec.int(2, 5), w, y - 1, spec.int(0, 3));
    if (spec.chance(0.6)) { // a stove pipe with its hat
      const px = spec.chance(0.5) ? w - 13 : 8;
      g.part((l) => { tube(l, px, 3, 4, Math.round(y * 0.5), ramp("#8b979f")); l.rect(px - 1, 1, 6, 2, "#4a5560"); });
      if (spec.smokes) smoke(g, px + 2, 2, quick);
    } else g.part((l) => { l.rect(Math.round(w * 0.3), Math.round(y * 0.4), 9, 6, "#9fd3e4"); l.rect(Math.round(w * 0.3), Math.round(y * 0.4), 9, 1, white); });
  }
  if (shop) {
    const [ca, cb] = spec.pick(STALL_CLOTH.harbor);
    const goods = spec.pick(GOODS.harbor);
    for (const p of plan.wins) if (p.floor === 0) {
      pane(g, p.x, h - 16, p.w, 9, { frame: trim, lit: true, glass: "#dff2fa", bars: false });
      for (let i = 1; i < p.w - 2; i += 4) {
        g.rect(p.x + i, h - 10 - ((i >> 2) & 1), 3, 2, goods[(i >> 2) % 3]);
        g.px(p.x + i + 3, h - 10 - ((i >> 2) & 1), goods[(i >> 2) % 3]);
      }
    }
    g.part((l) => awning(l, 1, h - 24, w - 2, 7, ca, cb, 5));
    const label = spec.pick(SHOP_SIGNS.harbor);
    const sw = textWidth(label, "3x5") + 10;
    g.part((l) => { l.rect(Math.round(w / 2 - sw / 2), h - 34, sw, 9, "#234a8e"); l.rect(Math.round(w / 2 - sw / 2), h - 34, sw, 1, "#ffcf4d"); });
    signText(g, label, w / 2, h - 32, white, sw - 2);
  } else {
    const spot = plan.door.x > w / 2 ? 9 : w - 11;
    const free = !plan.wins.some((p) => p.floor === 0 && Math.abs(p.x + p.w / 2 - spot) < 8);
    if (free && spec.chance(0.5)) lifeRing(spot, h - 12);
    else if (free) floats(spot - 4, h - 16);
    else if (spec.chance(0.6)) g.part((l) => { const px = plan.door.x > w / 2 ? 1 : w - 9; l.rect(px, h - 7, 8, 6, "#4f8fd0"); l.rect(px, h - 7, 8, 2, "#dff2fa"); });
  }
  return g;
}

// ---------------------------------------------------------------- the moon base: white shells, portholes, airlocks

function moonBase(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const shell = spec.pick([["#a3a9b9", "#dde1ea", "#ffffff"], ["#a3a9b9", "#dde1ea", "#ffffff"], ["#a89f94", "#e4dccf", "#fffaf0"], ["#8f9bb0", "#c9d4e4", "#f4f9ff"]]);
  const stripe = spec.pick(["#3d7bd9", "#f08a3c", "#4fae7a", "#c8503a", "#8b6fe0", "#e0b23f"]);
  const metal = ramp("#6d7286");
  const glass = ["#3d7bb0", "#8fe3ff", "#e8fbff"];
  let no = 0;
  const port = (cx, cy, r = 3) => {
    const on = lights(spec, no++, 0.62);
    g.part((l) => ball(l, cx, cy, r, r, on ? ["#e0a63a", "#ffe07a", "#fffbe0"] : ["#1f2f4a", "#2f4a6e", "#8fb4d8"]), { outline: shell[0] });
  };
  const airlock = (x, y, dw, dh) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#4a4f62");
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 2, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
    g.rect(x, y, dw, dh, stripe);
    g.rect(x, y, 1, dh, mix(stripe, "#ffffff", 0.4));
    g.rect(x + (dw >> 1), y, 1, dh, mix(stripe, "#1c1236", 0.5));
    g.rect(x + 2, y + 3, dw - 4, 3, "#c8f4ff");
    g.rect(x + dw + 1, y + 6, 1, 2, quick & 1 ? "#7dff9a" : "#3f8a5a");
    g.rect(x - 3, y + dh, dw + 6, 1, "#c9cdd8");
  };
  const feet = (list) => { for (const x of list) g.part((l) => { l.rect(x, h - 6, 3, 4, "#6d7286"); l.rect(x - 1, h - 3, 5, 2, "#8f95a6"); }); };
  const solar = (x, y, sw, sh) => g.part((l) => {
    l.rect(x, y, sw, sh, "#1f3f8a");
    for (let i = x; i < x + sw; i += 5) l.rect(i, y, 1, sh, "#8fb4ff");
    for (let j = y + 4; j < y + sh; j += 5) l.rect(x, j, sw, 1, "#4f74c8");
    stroke(l, x + 2, y + sh - 2, x + 7, y, "#5f8ae0");
  });
  const aerial = (x, y, tall) => {
    g.rect(x, y - tall, 1, tall, "#8f95a6");
    g.rect(x - 2, y - tall + 2, 5, 1, "#8f95a6");
    g.rect(x, y - tall - 1, 1, 2, quick & 1 ? "#ff5a4a" : "#7a2a2a");
  };
  const dish = (x, y) => g.part((l) => { l.rect(x + 3, y + 4, 2, 6, "#8f95a6"); ball(l, x + 4, y + 2.5, 5, 3.6, shell); l.px(x + 4, y + 1, stripe); });
  // a lying capsule: round on top, seams across, light on its shoulder
  const capsule = (x, y, cw, ch, seams = 12) => g.part((l) => {
    for (let i = 0; i < cw; i += 1) {
      const end = Math.min(i + 0.5, cw - i - 0.5);
      const cut = end < 7 ? Math.round(7 - Math.sqrt(Math.max(0, 49 - (7 - end) ** 2))) : 0;
      for (let j = cut; j < ch - Math.min(cut, 3); j += 1) {
        const v = j / ch;
        let c = v < 0.2 ? shell[2] : v < 0.58 ? shell[1] : v < 0.8 ? mix(shell[1], shell[0], 0.45) : shell[0];
        if (i % seams === seams - 1 && v > 0.04) c = mix(c, shell[0], 0.8);
        if (i > cw - 5) c = mix(c, shell[0], 0.5);
        l.px(x + i, y + j, c);
      }
    }
  });
  const domeOf = (cx, base, rx, ry, clear, plants) => {
    if (plants) {
      for (let i = 0; i < rx / 3; i += 1) g.part((l) => ball(l, cx - rx * 0.7 + i * (rx * 1.4) / Math.max(1, rx / 3 - 1), base - ry * 0.28 - (i & 1) * 2, 3.4, 4, ramp(["#4fae7a", "#7cc45a", "#3f9a78"][i % 3]), 0.8, i));
    }
    for (let y = Math.floor(base - ry); y < base; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
      const dx = (x + 0.5 - cx) / rx; const dy = (y + 0.5 - base) / ry; const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const rim = ((Math.abs(dx) + 1.5 / rx) ** 2 + (Math.abs(dy) + 1.5 / ry) ** 2) > 1;
      const lum = -dx * 0.55 - dy * 0.5;
      const lon = Math.abs(((dx / Math.sqrt(Math.max(0.02, 1 - dy * dy))) * 3 + 9) % 1);
      const mesh = lon < 0.09 || Math.abs(dy + 0.5) < 0.05;
      if (clear) g.px(x, y, rim ? "#e8f8ff" : mesh ? withAlpha("#dff6ff", 0.7) : withAlpha(lum > 0.6 ? "#ffffff" : "#8fe3ff", lum > 0.6 ? 0.5 : 0.26));
      else g.px(x, y, rim ? OUTLINE : mesh ? shell[0] : lum > 0.5 ? shell[2] : lum > -0.05 ? shell[1] : shell[0]);
    }
    if (clear) for (let a = 0; a <= 60; a += 1) {
      const t = Math.PI + (a / 60) * Math.PI;
      g.px(Math.round(cx + Math.cos(t) * (rx + 0.6) - 0.5), Math.round(base + Math.sin(t) * (ry + 0.6) - 0.5), OUTLINE);
    }
  };

  if (kind === "tower") {
    const cx = w / 2;
    const rings = Math.max(3, Math.min(6, Math.round((h - 44) / 20)));
    const top = 26;
    const rh = (h - 12 - top) / rings;
    g.part((l) => drum(l, cx, h - 14, w / 2 - 2, 6, 6, metal, "#a9adba"));
    for (let i = rings - 1; i >= 0; i -= 1) {
      const y = Math.round(top + i * rh);
      const half = Math.round(w / 2 - 7 - (rings - 1 - i === 0 ? 0 : spec.style === 0 ? (i & 1) * 4 : 2));
      g.part((l) => { drum(l, cx, y, half, 5, Math.round(rh) - 1, shell, shell[2]); });
      const band = y + Math.round(rh * 0.5);
      if (i % 2 === (spec.salt & 1)) for (let x = Math.round(cx - half); x < cx + half; x += 1) {
        const dx = (x + 0.5 - cx) / half;
        g.rect(x, Math.round(band + 5 * Math.sqrt(1 - dx * dx)), 1, 2, dx > 0.4 ? mix(stripe, "#1c1236", 0.3) : stripe);
      }
      else for (let k = -1; k <= 1; k += 1) port(cx + k * half * 0.56, band + 4 - Math.abs(k) * 1, 2.6);
    }
    // a ring of glass at the top where you see everything
    g.part((l) => { drum(l, cx, 20, w / 2 - 4, 6, 6, glass, shell[2]); for (let x = 6; x < w - 5; x += 6) l.rect(x, 20, 1, 12, "#dfe6f2"); });
    g.part((l) => ball(l, cx, 15.5, w / 2 - 12, 7, shell));
    aerial(Math.round(cx), 9, 7);
    g.rect(Math.round(cx - (w / 2 - 5)), 24, 1, 1, "#ffffff");
    airlock(Math.round(cx) - 5, h - 18, 10, 15);
    return g;
  }
  if (kind === "hall") {
    if (spec.style === 0) {
      // the greenhouse: a long glass vault over beds
      const base = h - 15;
      g.part((l) => { block(l, 2, base - 4, w - 4, 18, 6, shell); });
      for (let i = 0; i < Math.floor((w - 16) / 8); i += 1) g.part((l) => ball(l, 11 + i * 8, base - 10 - (hash8(i, spec.salt, 2) & 7), 4.6, 6, ramp(["#4fae7a", "#7cc45a", "#3f9a78", "#e08fb4"][hash8(i, spec.salt, 1) & 3]), 0.8, i));
      for (let i = 3; i < w - 3; i += 1) {
        const u = (i + 0.5 - w / 2) / (w / 2 - 3);
        const topY = Math.round(base - 2 - (h - 26) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 4)));
        for (let y = Math.max(4, topY); y < base - 2; y += 1) {
          const rib = (i - 3) % 16 === 0;
          const rail = (y - 4) % 14 === 0;
          g.px(i, y, y === Math.max(4, topY) ? "#ffffff" : rib ? "#dfe6f2" : rail ? withAlpha("#dfe6f2", 0.65) : withAlpha(y < h * 0.35 ? "#dff6ff" : "#8fe3ff", 0.27));
        }
        g.px(i, Math.max(4, topY) - 1, OUTLINE);
      }
      for (let k = 0; k < 3; k += 1) stroke(g, 12 + k * 32, h * 0.42, 20 + k * 32, h * 0.2, withAlpha("#ffffff", 0.75), 2);
      airlock(Math.round(w / 2) - 7, h - 18, 14, 17);
      for (const x of [8, w - 24]) { g.rect(x, h - 9, 16, 3, stripe); g.rect(x, h - 9, 16, 1, mix(stripe, "#ffffff", 0.4)); }
      return g;
    }
    // the hangar: a ribbed vault with a door for ships
    const cy = h - 2;
    g.part((l) => {
      for (let i = 1; i < w - 1; i += 1) {
        const u = (i + 0.5 - w / 2) / (w / 2 - 1);
        const topY = Math.round(cy - (h - 14) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)));
        for (let y = topY; y < cy; y += 1) {
          const v = (y - topY) / (cy - topY);
          l.px(i, y, i % 14 === 0 ? shell[2] : i % 14 === 13 ? shell[0] : v < 0.12 ? shell[2] : u > 0.55 ? mix(shell[1], shell[0], 0.6) : v > 0.5 ? mix(shell[1], shell[0], 0.25) : shell[1]);
        }
      }
    });
    solar(Math.round(w * 0.14), Math.round(h * 0.3), Math.round(w * 0.2), 13);
    solar(Math.round(w * 0.66), Math.round(h * 0.3), Math.round(w * 0.2), 13);
    dish(Math.round(w / 2) - 4, 3);
    const dw = Math.round(w * 0.44);
    const dx = Math.round(w / 2 - dw / 2);
    const dy = h - 34;
    g.part((l) => { l.rect(dx - 3, dy - 3, dw + 6, 36, "#4a4f62"); });
    for (let i = 0; i < dw + 6; i += 1) g.rect(dx - 3 + i, dy - 3, 1, 3, ((i >> 2) & 1) ? "#ffcf4d" : "#2b2b36");
    const open = spec.salt & 1;
    for (let k = 0; k < 4; k += 1) {
      const pw = dw / 4;
      g.rect(Math.round(dx + k * pw), dy, Math.round(pw), 33, open && (k === 1 || k === 2) ? "#16202e" : k & 1 ? shell[1] : mix(shell[1], shell[0], 0.3));
      g.rect(Math.round(dx + k * pw), dy, 1, 33, shell[0]);
    }
    if (open) { g.part((l) => { ball(l, w / 2, h - 11, dw * 0.2, 6, [stripe, "#dde1ea", "#ffffff"]); ball(l, w / 2, h - 15, 4, 4, glass); }); }
    text(g, String((spec.salt % 9) + 1), Math.round(dx + dw * 0.08), dy + 5, stripe);
    for (let i = 0; i < 3; i += 1) g.rect(dx + dw + 6, dy + 4 + i * 6, 2, 3, i === quick % 3 ? "#7dff9a" : "#3f5a4a");
    return g;
  }
  const shop = kind === "shop";
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const isDome = !shop && spec.style === 1;
  if (isDome) {
    const cx = w / 2;
    const base = h - 9;
    const rx = w / 2 - 2;
    const ry = Math.min(h - 18, Math.round(w * 0.72));
    g.part((l) => drum(l, cx, base - 1, rx, 5, 3, metal, "#a9adba"));
    domeOf(cx, base, rx, ry, false);
    for (const [u, v] of w > 44 ? [[-0.52, 0.42], [0.52, 0.42], [0, 0.66]] : [[-0.45, 0.46], [0.45, 0.46]]) port(cx + u * rx, base - v * ry, 3);
    airlock(Math.round(cx) - 5, h - 17, 10, 14);
    aerial(Math.round(cx), base - ry + 1, 7);
    if (spec.chance(0.5)) dish(Math.round(cx + rx * 0.3), Math.max(1, base - ry - 2));
    return g;
  }
  const ch = Math.min(Math.round(h * 0.56), 34);
  const y = h - 5 - ch;
  feet([5, Math.round(w / 2) - 1, w - 9]);
  if (floors === 2 && !shop) {
    const uw = Math.round(w * (0.55 + spec.next() * 0.2));
    const ux = spec.chance(0.5) ? 3 : w - 3 - uw;
    const uh = Math.min(y - 4, 24);
    capsule(ux, y - uh + 6, uw, uh, 14);
    for (let i = 0; i < Math.floor(uw / 14); i += 1) port(ux + 8 + i * 14, y - uh * 0.42 + 4, 2.8);
    if (spec.chance(0.6)) solar(ux === 3 ? ux + uw + 1 : 3, y - 9, Math.max(8, w - uw - 9), 11);
    aerial(ux + 5, y - uh + 6, 5);
  } else {
    const extra = spec.int(0, 3);
    if (extra === 0 || shop) solar(6, y - 13, Math.round((w - 14) * 0.6), 13), dish(w - 14, y - 9);
    else if (extra === 1) domeOf(w / 2, y + 5, Math.min(15, w * 0.32), Math.min(18, y + 1), true, true);
    else if (extra === 2) {
      g.part((l) => { for (const x of [7, 18]) { tube(l, x, y - 11, 9, 14, shell); ball(l, x + 4.5, y - 11, 4.5, 3, shell); l.rect(x, y - 5, 9, 2, stripe); } });
      dish(w - 15, y - 8);
    }
    else { dish(Math.round(w * 0.3), y - 8); aerial(w - 9, y + 2, 13); }
  }
  capsule(1, y, w - 2, ch, spec.pick([12, 15, 18]));
  const sy = y + Math.round(ch * 0.62);
  g.rect(3, sy, w - 6, 3, stripe);
  g.rect(3, sy + 2, w - 6, 1, mix(stripe, "#1c1236", 0.35));
  const doorX = shop ? (spec.chance(0.5) ? 8 : w - 19) : spec.pick([8, w - 18, Math.round(w / 2) - 5]);
  if (shop) {
    const gx = doorX < w / 2 ? doorX + 16 : 7;
    const gw = w - 32;
    g.part((l) => { l.rect(gx, h - 23, gw, 15, "#16202e"); l.rect(gx + 1, h - 22, gw - 2, 13, "#bff0ff"); l.rect(gx + 1, h - 22, gw - 2, 2, "#ffffff"); });
    const goods = spec.pick(GOODS.orbit);
    for (let i = gx + 3; i < gx + gw - 4; i += 5) { g.rect(i, h - 14, 3, 5, goods[(i >> 1) % 3]); g.rect(i, h - 15, 3, 1, "#ffffff"); }
    const label = spec.pick(SHOP_SIGNS.orbit);
    const sw = Math.min(w - 8, textWidth(label, "3x5") + 8);
    g.part((l) => l.rect(Math.round(w / 2 - sw / 2), y + 2, sw, 9, "#10182c"));
    g.rect(Math.round(w / 2 - sw / 2), y + 10, sw, 1, stripe);
    signText(g, label, w / 2, y + 4, "#8fe3ff", sw - 2);
  } else {
    const n = Math.floor((w - 8) / 13);
    for (let i = 0; i < n; i += 1) { const px = 4 + ((w - 8) / n) * (i + 0.5); if (Math.abs(px - doorX - 5) > 10) port(px, y + ch * 0.38, 3); }
  }
  airlock(doorX, h - 19, 10, 16);
  return g;
}

// ---------------------------------------------------------------- a building as a drawable

const ARCHITECTS = { gable: gableTown, snowgable: gableTown, dome: mudTown, flat: neonTown, sawtooth: foundryTown, shed: portTown, module: moonBase };
const HOUSE_SIZE = { house: [48, 60], shop: [64, 60], tower: [56, 120], hall: [104, 80] };
// quick: moves four times a second (smoke, signs, beacons) · slow: how many moments a window's light has
const LIFE = {
  meadow: { smokes: 0.4, quick: () => false }, snow: { smokes: 0.62, quick: () => false }, sand: { smokes: 0, quick: () => false }, neon: { smokes: 0, quick: () => true, slowly: 2 },
  rust: { smokes: 0.5, quick: (spec) => spec.kind === "hall" }, harbor: { smokes: 0.3, quick: (spec) => spec.kind === "tower" && spec.style !== 0 }, orbit: { smokes: 0, quick: () => true, slowly: 2 },
};

// Everything that decides how a building looks, from its plain data. The same data always gives the same house.
function specOf(building, biome) {
  const kind = HOUSE_SIZE[building?.kind] ? building.kind : "house";
  const size = HOUSE_SIZE[kind];
  const whole = (value, other, least, most) => (Number.isFinite(value) ? Math.max(least, Math.min(most, Math.round(value))) : other);
  const w = whole(building?.w, size[0], 28, 320);
  const h = whole(building?.h, size[1], 40, 320);
  const floors = whole(building?.floors, 1, 1, 12);
  const id = hashString(`${biome.name}:${kind}:${Math.trunc(Number(building?.variant) || 0)}:${Math.trunc(Number(building?.seed) || 0)}`);
  return { kind, w, h, floors, id };
}

function paintedBuilding(biome, { kind, w, h, floors, id }, quick, slow) {
  const random = createRandom(id);
  const spec = {
    kind, w, h, floors, quick, slow, salt: id & 0xffff,
    next: random,
    chance: (p) => random() < p,
    int: (from, to) => from + Math.floor(random() * (to - from + 1)),
    pick: (list) => list[Math.floor(random() * list.length)],
  };
  spec.style = id % 3 === 0 ? 0 : id % 3 === 1 ? 1 : 2;
  const life = LIFE[biome.name];
  spec.smokes = ((id >>> 8) & 255) < life.smokes * 256;
  spec.nightOwl = 0;
  spec.blinks = ((id >>> 16) & 3) === 0;
  const g = picture(w, h);
  ARCHITECTS[biome.roofs](g, biome, spec);
  return { g, spec };
}

// Which moments a building really has: worked out from its pictures, so a key never changes without the picture.
const moments = new Map();
function momentsOf(biome, base, key) {
  let known = moments.get(key);
  if (known) return known;
  const life = LIFE[biome.name];
  const same = (a, b) => a.data.every((value, i) => value === b.data[i]);
  const still = paintedBuilding(biome, base, 0, 0);
  const picturesOf = [];
  const slows = still.spec.blinks ? 2 : 1;
  const quicks = still.spec.smokes || life.quick(still.spec) ? 4 : 1;
  for (let slow = 0; slow < slows; slow += 1) for (let quick = 0; quick < quicks; quick += 1) {
    const { g } = quick || slow ? paintedBuilding(biome, base, quick, slow) : still;
    const twin = picturesOf.findIndex((p) => same(p.g, g));
    picturesOf.push({ g, name: twin >= 0 ? picturesOf[twin].name : picturesOf.length });
  }
  known = { quicks, slows, pictures: picturesOf, pace: life.slowly ?? 1 };
  if (moments.size > 400) moments.clear();
  moments.set(key, known);
  return known;
}

export function buildingDrawable(building, world, t = 0, { faded = false } = {}) {
  const biome = biomeOf(world);
  const base = specOf(building, biome);
  const name = `${biome.name}:${base.kind}:${base.w}x${base.h}:${base.floors}:${base.id.toString(36)}`;
  const known = momentsOf(biome, base, name);
  const time = Number.isFinite(t) ? Math.max(0, t) + (base.id % 40) / 4 : 0;
  const quick = known.quicks > 1 ? Math.floor((time * FRAME_RATE) / known.pace) % known.quicks : 0;
  const slow = known.slows > 1 ? Math.floor(time / 9) % known.slows : 0;
  const picture1 = known.pictures[slow * known.quicks + quick];
  const { x = 0, y = 0 } = building ?? {};
  return {
    key: `building:${name}:${picture1.name}:${faded ? 1 : 0}`,
    x, y, w: base.w, h: base.h,
    sortY: y + base.h - 2,
    layer: 1,
    paint: (s) => blit(s, picture1.g.data, base.w, base.h, 0, 0, { alpha: faded ? 0.42 : 1 }),
  };
}

// ---------------------------------------------------------------- view 1: the whole city as an illustrated map

// Clearer and simpler than the real ground: at a sixth of the size only shapes and colours are left.
const MAP_LOOK = {
  meadow: { ground: ["#6fae4c", "#66a545"], road: "#e3cd9f", paved: "#efe0bf", park: "#4f9643", water: "#3f86cc", shore: "#a5d4f2", deep: "#3577ba", lot: "#a87f4e", edge: ["#2f6d3f", "#275d38"], line: "#4c7f38", site: "#b9b2a8" },
  sand: { ground: ["#e6c384", "#dfba78"], road: "#b98e55", paved: "#f6e8c0", park: "#93ab56", water: "#35a3b3", shore: "#a8e6df", deep: "#2b8d9e", lot: "#c9a062", edge: ["#d4a962", "#cb9e57"], line: "#a97f45", site: "#cdbb94" },
  snow: { ground: ["#edf2f8", "#e2eaf3"], road: "#a3b0c4", paved: "#c6d0de", park: "#d3e3f0", water: "#86c2e2", shore: "#ffffff", deep: "#74b3d6", lot: "#b9bfca", edge: ["#9db7cf", "#91adc7"], line: "#9aa9bd", site: "#a7b1c0" },
  neon: { ground: ["#251f47", "#211b40"], road: "#4c5290", paved: "#5b4f98", park: "#1f6262", water: "#2f58c4", shore: "#86b2ff", deep: "#2447a2", lot: "#4a4270", edge: ["#141029", "#110d24"], line: "#15112b", site: "#4a5164" },
  rust: { ground: ["#8a5430", "#814c2a"], road: "#33231a", paved: "#b08a62", park: "#77722f", water: "#6c7d4c", shore: "#a3b273", deep: "#5a6a40", lot: "#6b4022", edge: ["#4c2f1e", "#432919"], line: "#5a341a", site: "#8d8a86" },
  harbor: { ground: ["#a9bcb6", "#a1b5af"], road: "#5c6876", paved: "#dfe4e1", park: "#74ab5f", water: "#23789f", shore: "#9fdcec", deep: "#1b6388", lot: "#b08d5c", edge: ["#1b6388", "#195d80"], line: "#7d918b", site: "#a8adb3" },
  orbit: { ground: ["#a3a7b5", "#9a9eac"], road: "#525868", paved: "#dfe3ea", park: "#3f9a6a", water: "#41307f", shore: "#a893ee", deep: "#33256a", lot: "#7d8394", edge: ["#7c8293", "#737989"], line: "#6d7282", site: "#b9bdc8" },
};
const STAGE_TINT = { draft: "#d6bf98", approved: "#5b9bff", verified: "#2DD4BF", done: "#4ADE80" };
const MAP_TOP = 18; // the strip with the title
const MAP_FOOT = 19; // the strip that names the chosen district

const maps = new WeakMap();
// The world's place on the screen, and everything about it that never moves.
function stillMap(world) {
  let known = maps.get(world);
  if (known?.w === VIEW.w && known.h === VIEW.h) return known;
  const facts = factsOf(world);
  const [ww, wh] = [facts.w * TILE, facts.h * TILE];
  // a small world stays small: the wild around it fills the screen
  const k = Math.min(0.3, (VIEW.w - 12) / ww, (VIEW.h - MAP_TOP - MAP_FOOT - 4) / wh);
  const ox = Math.round((VIEW.w - ww * k) / 2);
  const oy = MAP_TOP + 2 + Math.round((VIEW.h - MAP_TOP - MAP_FOOT - 4 - wh * k) / 2);
  known = { w: VIEW.w, h: VIEW.h, k, X: (x) => Math.round(ox + (Number(x) || 0) * k), Y: (y) => Math.round(oy + (Number(y) || 0) * k) };
  known.picture = paintStillMap(world, facts, known, ox, oy);
  maps.set(world, known);
  return known;
}

function paintStillMap(world, facts, { k, X, Y }, ox, oy) {
  const name = facts.biome.name;
  const look = MAP_LOOK[name];
  const g = gridSurface(VIEW.w, VIEW.h);
  const { w: W, h: H } = VIEW;
  const cls = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) cls[y * W + x] = classAt(facts, Math.floor((x + 0.5 - ox) / k), Math.floor((y + 0.5 - oy) / k));
  const [ga, gb] = look.ground.map(P);
  const [ea, eb] = look.edge.map(P);
  const flat = { [ROAD]: P(look.road), [CROSSING]: P(look.road), [BRIDGE]: P(mix(look.road, "#7a4a26", 0.45)), [WALK]: P(look.paved), [PLAZA]: P(look.paved), [PARK]: P(look.park), [WATER]: P(look.water), [LOT]: P(look.lot), [ALLEY]: P(mix(look.lot, look.ground[0], 0.4)), [SLAB]: P(look.site) };
  const [shore, deep, line] = tones(look.shore, look.deep, look.line);
  const streetEdge = P(mix(look.road, OUTLINE, name === "neon" ? 0 : 0.38));
  const soft = (c) => c === GROUND || c === PARK || c === EDGE || c === LOT || c === ALLEY;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      const c = cls[i];
      const up = y ? cls[i - W] : c;
      const left = x ? cls[i - 1] : c;
      const down = y < H - 1 ? cls[i + W] : c;
      const q = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const v = smooth(x, y, 17, facts.seed + 5) + (q - 0.5) * 0.12;
      let color = c === GROUND ? (v > 0.52 ? ga : gb) : c === EDGE ? (v > 0.5 ? ea : eb) : flat[c];
      if (c === WATER) {
        if (up !== WATER || left !== WATER) color = up !== WATER && up !== BRIDGE ? line : shore;
        else if (down !== WATER || cls[i + 1] !== WATER || (y > 1 && cls[i - 2 * W] !== WATER)) color = shore;
        else if (v > 0.55) color = deep;
      } else if (c === ROAD && soft(down)) color = streetEdge;
      else if ((c === WALK || c === PLAZA) && (soft(down) || down === WATER)) color = P(mix(look.paved, OUTLINE, 0.3));
      else if (c === PARK && down !== PARK) color = P(mix(look.park, OUTLINE, 0.28));
      else if (c === EDGE && (up !== EDGE || left !== EDGE)) color = blend(ea, line, 0.5);
      g.data[i] = color;
    }

  // little pictures, from the back to the front
  const list = [];
  for (let gy = 0; gy < H / 6; gy += 1) for (let gx = 0; gx < W / 7; gx += 1) {
    const a = hash8(gx, gy, facts.seed + 77);
    const x = gx * 7 + (a & 7);
    const y = gy * 6 + ((a >> 3) & 7);
    const c = cls[Math.min(H - 1, y) * W + Math.min(W - 1, x)];
    const all = [[-3, 0], [3, 0], [0, -4]].every(([dx, dy]) => cls[Math.max(0, Math.min(H - 1, y + dy)) * W + Math.max(0, Math.min(W - 1, x + dx))] === c);
    if (!all) continue;
    if (c === EDGE && a < { meadow: 236, snow: 236, neon: 150, rust: 120, sand: 84, orbit: 60 }[name]) list.push([y, () => mapWild(g, name, look, x, y, a)]);
    else if (c === WATER && a < 74 && name !== "snow") list.push([y, () => {
      g.rect(x - 2, y, 3, 1, mix(look.water, look.shore, 0.5));
      g.px(x + 1, y - 1, mix(look.water, look.shore, 0.5));
    }]);
  }
  for (const p of world.props ?? []) {
    if (!p || (p.kind !== "tree" && p.kind !== "bigtree")) continue;
    const x = X(p.x + PROPS[p.kind].w / 2);
    const y = Y(p.y + PROPS[p.kind].h);
    if (!(x >= 0 && y >= 0 && x < W && y < H) || cls[y * W + x] === EDGE) continue;
    list.push([y, () => mapTree(g, name, x, y, hash8(x, y, 3))]);
  }
  for (const b of world.buildings ?? []) {
    if (!b) continue;
    const y = Y(b.y + b.h);
    if (Number.isFinite(b.x) && Number.isFinite(y)) list.push([y, () => mapHouse(g, facts.biome, X(b.x), y, Math.max(5, Math.round(b.w * k)), Math.max(6, Math.round(Math.min(b.h, 130) * k * 0.95)), hash8(b.seed, b.variant, 7))]);
  }
  for (const thing of world.things ?? []) {
    if (!thing || ["yardsign", "lanesign", "pad", "wayout", "plotsign"].includes(thing.kind) || !(thing.w > 0)) continue; // the signpost has its own mark
    const y = Y(thing.y + thing.h);
    const built = !["charter", "works", "vault", "cornerstone"].includes(thing.kind) || thing.state === "built";
    list.push([y, () => mapThing(g, X(thing.x), y, Math.max(6, Math.round(thing.w * k)), Math.max(5, Math.round(thing.h * k)), built, ["charter", "works", "vault", "cornerstone"].includes(thing.kind))]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (const [, paint] of list) paint();
  return g;
}

function mapTree(g, name, x, y, n) {
  const big = n > 150 ? 1 : 0;
  if (name === "snow") {
    g.rect(x, y - 1, 1, 1, "#5f3f28");
    g.rect(x - 1 - big, y - 2, 3 + big * 2, 1, "#3f6f62");
    g.rect(x - 1, y - 4, 3, 2, "#55877a");
    g.rect(x, y - 6, 1, 2, "#ffffff");
    g.px(x - 1, y - 4, "#ffffff");
    return;
  }
  if (name === "sand") {
    g.rect(x, y - 4, 1, 4, "#8a5a30");
    g.rect(x - 2, y - 5, 5, 1, "#5f8f3a");
    g.px(x - 3, y - 4, "#4f7d32");
    g.px(x + 3, y - 4, "#4f7d32");
    g.rect(x - 1, y - 6, 3, 1, "#7fae4a");
    return;
  }
  const [dk, lt] = { meadow: [["#3a7a34", "#7cbc52"], ["#2f6d3a", "#5fa04a"], ["#b5702a", "#e6a04a"]][n % 5 > 3 ? 2 : n & 1], neon: [["#2a7a78", "#6ff0dc"], ["#8a3f78", "#ff7fb8"]][n & 1], rust: ["#5a4a2a", "#8a7a3c"], harbor: ["#3f7a52", "#74ab66"], orbit: ["#3f8a6a", "#bfeaff"] }[name];
  g.rect(x, y - 1, 1, 1, "#4a3426");
  g.rect(x - 1 - big, y - 4 - big, 3 + big * 2 - 1, 3 + big, dk);
  g.rect(x - 1, y - 5 - big, 2 + big, 1, lt);
  g.rect(x - 1 - big, y - 4 - big, 2, 2, lt);
}

// What lies outside, one small sign for it: trees, dunes, blocks, heaps, ridges.
function mapWild(g, name, look, x, y, n) {
  const dark = look.edge[1];
  if (name === "meadow") {
    const lt = mix(look.edge[0], "#8fcf6a", n & 1 ? 0.3 : 0.16);
    g.rect(x - 2, y - 3, 5, 3, mix(dark, "#0f2a20", 0.35));
    g.rect(x - 2, y - 4, 4, 3, look.edge[0]);
    g.rect(x - 2, y - 4, 2, 2, lt);
    g.px(x - 1, y - 5, lt);
  } else if (name === "snow") {
    g.rect(x - 2, y - 1, 5, 1, "#4a7480");
    g.rect(x - 1, y - 3, 3, 2, "#5f8a92");
    g.rect(x, y - 5, 1, 2, "#f4f9fd");
    g.px(x - 1, y - 3, "#f4f9fd");
  } else if (name === "sand") {
    for (let i = -5; i <= 5; i += 1) {
      const yy = y - Math.round(Math.cos(i / 3.6) * 2.2);
      g.px(x + i, yy, "#f3d9a0");
      g.px(x + i, yy + 1, mix(look.line, look.edge[0], 0.45));
    }
  } else if (name === "neon") {
    const h = 5 + (n & 3);
    g.rect(x - 2, y - h, 6, h, "#1d1838");
    g.rect(x - 2, y - h, 6, 1, "#322b57");
    for (let i = 0; i < 3; i += 1) if ((n >> i) & 1) g.px(x - 1 + i * 2, y - h + 2 + (i & 1) * 2, ["#e8b85a", "#ff7fb0", "#7fe0d8"][(n + i) % 3]);
  } else if (name === "rust") {
    for (let i = 0; i < 5; i += 1) g.rect(x - i, y - 5 + i, i * 2 + 1, 1, i ? "#5c463a" : "#8a6a54");
    for (let i = 1; i < 5; i += 1) g.rect(x + 1, y - 5 + i, i, 1, "#36251c");
    if (n % 4 === 0) g.px(x, y - 2, "#ff9a3c");
  } else if (name === "orbit") {
    for (let i = -4; i <= 4; i += 1) {
      const yy = y - Math.round(Math.cos(i / 2.8) * 2);
      g.px(x + i, yy, "#c9cdd8");
      g.px(x + i, yy + 1, "#565c6c");
    }
  }
}

function mapHouse(g, b, x, foot, w, h, n) {
  const name = b.name;
  const y = foot - h;
  const roofH = Math.max(2, Math.round(h * 0.45));
  const roofs = { meadow: ["#b5482f", "#5f7d8c", "#8f6540", "#668552", "#c29a4c", "#a04e48"], sand: ["#e4c08a", "#c9663a", "#3d9fb0", "#f0dcb8"], snow: ["#ffffff", "#f4f8fc"], neon: ["#4a4180", "#3a4a78", "#5a3f78"], rust: ["#a8542a", "#6f8a80", "#7a7f88", "#5a4a4a"], harbor: ["#c8402f", "#3563b5", "#55606c", "#b08d4c", "#4f8a6c"], orbit: ["#f4f6fa", "#e6e0d2", "#dfe5f0"] }[name];
  const walls = { meadow: ["#f0e2c4", "#e9d3a0"], sand: ["#ecd3a4", "#f0dcb8"], snow: ["#8a5a34", "#7a4a30"], neon: ["#2c2650", "#26304e"], rust: ["#a8623e", "#8f4f33"], harbor: ["#f0ece0", "#c8402f", "#e0b23f", "#4a80b5"], orbit: ["#c9cdd8", "#bcc2d0"] }[name];
  const roof = roofs[n % roofs.length];
  const wall = walls[(n >> 3) % walls.length];
  const light = name === "neon" ? ["#ffe07a", "#ff7fb8", "#6ff0dc"][n % 3] : "#ffe07a";
  box(g, x - 1, y - 1, w + 2, h + 2, null, name === "neon" ? "#120e26" : OUTLINE);
  g.rect(x, y, w, h, wall);
  g.rect(x, y, w, roofH, roof);
  g.rect(x, y, w, 1, mix(roof, "#ffffff", 0.35));
  g.rect(x, y + roofH, w, 1, mix(wall, OUTLINE, 0.35));
  if (name === "sand" && n % 3 === 1) {
    g.rect(x + (w >> 1) - 1, y - 2, 3, 2, roof);
    g.px(x + (w >> 1), y - 3, "#ffcf4d");
  }
  for (let yy = y + roofH + 2; yy < foot - 1; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 3) g.rect(xx, yy, 1, 1, hash8(xx, yy, n) > 90 ? light : mix(wall, OUTLINE, 0.5));
  g.rect(x + (w >> 1), foot - 2, 1, 2, name === "neon" ? light : "#5a341a");
}

// The Gate, the archive, the depot: gold roofs, so they're found at once. Not written yet: only their outline.
function mapThing(g, x, foot, w, h, built, big) {
  const y = foot - h;
  if (!built) {
    for (let i = 0; i < w; i += 2) { g.px(x + i, y, "#f6e6c8"); g.px(x + i, foot - 1, "#f6e6c8"); }
    for (let i = 0; i < h; i += 2) { g.px(x, y + i, "#f6e6c8"); g.px(x + w - 1, y + i, "#f6e6c8"); }
    return;
  }
  box(g, x - 1, y - 1, w + 2, h + 2, "#f0e2c4", OUTLINE);
  g.rect(x, y, w, Math.max(2, Math.round(h * 0.42)), big ? "#e0a63a" : "#8b6fe0");
  g.rect(x, y, w, 1, big ? "#ffdf8a" : "#b9a7f5");
  if (big) {
    g.rect(x + (w >> 1), y - 5, 1, 4, OUTLINE);
    g.rect(x + (w >> 1) + 1, y - 5, 3, 2, "#e2443f");
    g.rect(x + (w >> 1) - 1, foot - 3, 2, 3, "#5a341a");
  }
}

// ---- what changes: districts, workshops, the build, people

const overlaps = (a, b) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;

// The signpost's mark on the map and its label, where the owner's pin (`player`) doesn't hide it: { x, y (its foot), box,
// plate }. One place for whoever paints or clicks it.
const WAY_LABEL = "OTHER PLACES";
function wayMark(world, player = null) {
  const ring = world.wayout?.ring;
  if (!ring) return null;
  const { X, Y } = stillMap(world);
  const [x, y] = [Math.max(10, Math.min(VIEW.w - 10, X(ring.x))), Math.max(MAP_TOP + 20, Math.min(VIEW.h - MAP_FOOT - 12, Y(ring.y)))];
  const w = textWidth(WAY_LABEL, "3x5") + 6;
  const pin = player && { x: X(player.x) - 7, y: Y(player.y) - 19, w: 15, h: 21 };
  const plates = [[x - (w >> 1), y + 4], [x - (w >> 1), y - 28], [x + 11, y - 11], [x - 11 - w, y - 11]].map(([px, py]) => ({ x: px, y: py, w, h: 9 }));
  const seen = (p) => p.x >= 2 && p.x + w <= VIEW.w - 2 && p.y > MAP_TOP && p.y + 10 < VIEW.h - MAP_FOOT;
  const plate = plates.find((p) => seen(p) && !(pin && overlaps(p, pin))) ?? plates.find(seen) ?? plates[0];
  return { x, y, box: { x: x - 8, y: y - 17, w: 17, h: 19 }, plate };
}

// What's at a point of the map, as the cursor counts: a district's index, the signpost after the last one, or null.
export function mapSpot(world, x, y, player = null) {
  const on = (b) => b && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  const mark = wayMark(world, player);
  if (on(mark?.box) || on(mark?.plate)) return world.yards.length;
  const { k, X, Y } = stillMap(world);
  const at = world.yards.findIndex(({ rect }) => rect && on({ x: X(rect.x), y: Y(rect.y), w: Math.max(6, Math.round(rect.w * k)), h: Math.max(6, Math.round(rect.h * k)) }));
  return at < 0 ? null : at;
}

function paintWayMark(s, { x, y, plate }, chosen, t) {
  const up = chosen ? Math.floor(t * 3) % 2 : 0;
  const rim = chosen ? "#ffffff" : OUTLINE;
  s.rect(x - 4, y, 9, 2, withAlpha(OUTLINE, 0.4));
  // a post with an arrow to either side
  box(s, x - 1, y - 16 - up, 3, 17, "#8a5a34", rim);
  for (const [side, dy, color] of [[1, -14, "#6ff0dc"], [-1, -8, "#ffcf4d"]]) {
    const at = y + dy - up;
    for (let i = 0; i < 8; i += 1) {
      const tall = i < 5 ? 5 : 5 - (i - 4) * 2 + 1;
      if (tall < 1) continue;
      const px = side > 0 ? x + i : x - i;
      s.rect(px, at - 1 + ((5 - tall) >> 1), 1, tall + 2, rim);
      s.rect(px, at + ((5 - tall) >> 1), 1, tall, color);
    }
    s.rect(side > 0 ? x + 8 : x - 8, at + 1, 1, 3, rim);
  }
  box(s, plate.x, plate.y, plate.w, plate.h, chosen ? "#fff1a8" : "#16121f", chosen ? OUTLINE : "#6ff0dc");
  text(s, WAY_LABEL, plate.x + 3, plate.y + 2, chosen ? OUTLINE : "#b8fff2", { font: "3x5" });
}

export function paintCityMap(s, world, info = {}) {
  const t = Number.isFinite(info?.t) ? info.t : 0;
  const { k, X, Y, picture: still } = stillMap(world);
  if (s.data instanceof Uint32Array && s.data.length === still.data.length && s.w === still.w) s.data.set(still.data);
  else blit(s, still.data, still.w, still.h, 0, 0);
  const yards = (world.yards ?? []).filter((yard) => yard?.rect);
  const taken = []; // where labels stand already

  // what the colours mean, only for the states that are on the map now
  const seen = new Set();
  for (const yard of yards) for (const lot of yard.lots ?? []) seen.add(info?.statuses?.get?.(lot.taskId) ?? "TODO");
  const legend = Object.keys(STATUS_COLOR).filter((status) => seen.has(status));
  if (legend.length) taken.push({ x: 4, y: MAP_TOP + 2, w: LEGEND_W, h: legend.length * 9 + 5 });

  // the site first: its label has the first choice of place
  const { site } = world;
  if (site) taken.push(...paintSiteOnMap(s, site, info?.build, { k, X, Y }));
  const mark = wayMark(world, info?.player);
  if (mark) taken.push(mark.box, mark.plate);

  const plates = [];
  yards.forEach((yard) => {
    const index = world.yards.indexOf(yard);
    const chosen = info?.cursor === index;
    const color = STAGE_TINT[yard.stage] ?? STAGE_TINT.draft;
    const [x, y] = [X(yard.rect.x), Y(yard.rect.y)];
    const [w, h] = [Math.max(6, Math.round(yard.rect.w * k)), Math.max(6, Math.round(yard.rect.h * k))];
    s.rect(x, y, w, h, withAlpha(color, chosen ? 0.24 : 0.14));
    const dashed = yard.staked || yard.stage === "draft" || !STAGE_TINT[yard.stage];
    const rim = chosen ? (Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d") : color;
    for (const [rx, ry, rw, rh, c] of [[x - 1, y - 1, w + 2, h + 2, OUTLINE], [x, y, w, h, rim]]) {
      for (let i = 0; i < rw; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx + i, ry, c); s.px(rx + i, ry + rh - 1, c); }
      for (let i = 1; i < rh - 1; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx, ry + i, c); s.px(rx + rw - 1, ry + i, c); }
    }
    for (const plot of yard.plots ?? []) {
      const [px, py] = [X(plot.x), Y(plot.y)];
      const size = Math.max(4, Math.round(64 * k) - 2);
      for (let i = 0; i < size; i += 2) for (const [dx, dy] of [[i, 0], [i, size - 1], [0, i], [size - 1, i]]) s.px(px + dx, py + dy, "#f6e6c8");
    }
    for (const lot of yard.lots ?? []) {
      const status = info?.statuses?.get?.(lot.taskId) ?? "TODO";
      const size = Math.max(4, Math.round(64 * k) - 3);
      const [lx, ly] = [X(lot.x) + 1, Y(lot.y) + 1];
      const c = STATUS_COLOR[status] ?? STATUS_COLOR.TODO;
      box(s, lx - 1, ly - 1, size + 2, size + 2, c, OUTLINE);
      s.rect(lx, ly, size, Math.max(1, size >> 2), mix(c, "#ffffff", 0.45));
      s.rect(lx + (size >> 1) - 1, ly + size - Math.max(1, size >> 1), 2, Math.max(1, size >> 1), mix(c, OUTLINE, 0.55));
      // somebody works here right now
      if ((status === "BUILDING" || status === "REWORK") && Math.floor(t * 3) % 2) box(s, lx - 2, ly - 2, size + 4, size + 4, null, "#ffffff");
    }
    const p = info?.progress?.get?.(yard.milestoneId) ?? { done: 0, total: 0 };
    plates.push({ yard, chosen, color, p, x, y, w, h });
  });

  for (const ping of info?.pings ?? []) paintFx(s, "ping", X(ping.x), Y(ping.y), t, "#ffcf4d");
  for (const car of info?.cars ?? []) {
    const wide = car.long ? 5 : 3;
    box(s, X(car.x) - (wide >> 1), Y(car.y) - 1, wide, 3, car.long ? "#ffcf4d" : "#ffffff", OUTLINE);
  }
  if (mark) paintWayMark(s, mark, info?.cursor === yards.length, t);
  // the chosen one's plate last, so nothing covers it
  for (const plate of plates.sort((a, b) => a.chosen - b.chosen)) paintPlate(s, plate, taken);
  for (const ping of info?.pings ?? []) {
    box(s, X(ping.x) - 2, Y(ping.y) - 4, 5, 8, "#ffcf4d", OUTLINE);
    s.rect(X(ping.x), Y(ping.y) - 3, 1, 3, OUTLINE);
    s.px(X(ping.x), Y(ping.y) + 1, OUTLINE);
  }
  for (const dot of info?.dots ?? []) {
    box(s, X(dot.x) - 2, Y(dot.y) - 3, 5, 6, dot.color, OUTLINE);
    s.rect(X(dot.x) - 1, Y(dot.y) - 1, 3, 1, "#eafcff");
  }
  if (info?.player && Number.isFinite(info.player.x) && Number.isFinite(info.player.y)) {
    const [px, py] = [X(info.player.x), Y(info.player.y)];
    const up = Math.floor(t * 3) % 2;
    // a pin that hops where the owner stands
    s.rect(px - 2, py, 5, 1, withAlpha(OUTLINE, 0.45));
    box(s, px - 3, py - 10 - up, 7, 7, "#e2443f", OUTLINE);
    s.rect(px - 1, py - 8 - up, 3, 3, "#ffffff");
    s.rect(px - 1, py - 4 - up, 3, 1, OUTLINE);
    s.rect(px, py - 4 - up, 1, 3, OUTLINE);
    outlinedText(s, "YOU", px - 5, py - 17 - up, "#ffffff", OUTLINE, { font: "3x5" });
  }
  paintMapFrame(s, world, info, legend, t);
}

// A district's name and how far it is; it looks for a free place around its corner.
function paintPlate(s, { yard, chosen, color, p, x, y, w, h }, taken) {
  const label = `${yard.milestoneId ?? ""} ${yard.title ?? ""}`.trim() || "?";
  const width = Math.min(textWidth(label, "3x5"), 112) + 6;
  const height = p.total ? 13 : 9;
  const inside = (box1) => ({ ...box1, x: Math.max(2, Math.min(VIEW.w - width - 2, box1.x)), y: Math.max(MAP_TOP + 1, Math.min(VIEW.h - MAP_FOOT - height - 1, box1.y)), w: width, h: height });
  const places = [[x - 1, y - height], [x + w + 1 - width, y - height], [x - 1, y + h], [x + w + 1 - width, y + h], [x + 2, y + 2], [x + 2, y + h - height - 2]].map(([px, py]) => inside({ x: px, y: py }));
  const at = places.find((place) => !taken.some((other) => overlaps(place, other))) ?? places[0];
  taken.push(at);
  box(s, at.x, at.y, width, height, chosen ? "#fff1a8" : "#16121f", chosen ? OUTLINE : color);
  text(s, label, at.x + 3, at.y + 2, chosen ? OUTLINE : mix(color, "#ffffff", 0.35), { font: "3x5", maxWidth: 113, maxLines: 1 });
  if (p.total) {
    s.rect(at.x + 3, at.y + 9, width - 6, 2, chosen ? "#b9a068" : "#3a3350");
    s.rect(at.x + 3, at.y + 9, Math.round(((width - 6) * Math.min(p.done, p.total)) / p.total), 2, chosen ? "#1f8f50" : "#4ADE80");
  }
}

// The big build: a small scaffold that fills up as pieces are placed, its name under it.
function paintSiteOnMap(s, site, build, { k, X, Y }) {
  const [x, y] = [X(site.x), Y(site.y)];
  const [w, h] = [Math.round(SITE.w * k), Math.round(SITE.h * k)];
  for (let i = 0; i < w; i += 1) for (const yy of [y, y + h - 1]) s.px(x + i, yy, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  for (let i = 0; i < h; i += 1) for (const xx of [x, x + w - 1]) s.px(xx, y + i, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  const total = Math.max(0, Number(build?.total) || 0);
  const placed = Math.max(0, Math.min(total, Number(build?.placed) || 0));
  const [cols, rows] = [7, 4];
  const [cw, ch] = [Math.max(2, Math.floor((w - 16) / cols)), Math.max(2, Math.floor((h - 14) / rows))];
  const [bx, by] = [x + ((w - cols * cw) >> 1), y + h - 6 - rows * ch];
  // the build grows from the bottom up; what's still missing is only scaffolding
  const full = total ? Math.round((placed / total) * cols * rows) : 0;
  s.rect(bx - 3, by + rows * ch, cols * cw + 6, 3, "#fff1d0");
  s.rect(bx - 3, by + rows * ch + 3, cols * cw + 6, 1, OUTLINE);
  for (let i = 0; i < cols * rows; i += 1) {
    const cx = bx + (i % cols) * cw;
    const cy = by + (rows - 1 - Math.floor(i / cols)) * ch;
    if (i < full) box(s, cx, cy, cw, ch, ["#ffcf4d", "#e0862a", "#f2b23c"][(i + Math.floor(i / cols)) % 3], "#8a4a1a");
    else {
      s.rect(cx, cy, cw, 1, withAlpha("#6b4226", 0.55));
      s.rect(cx, cy, 1, ch, withAlpha("#6b4226", 0.55));
    }
  }
  if (!build) return [{ x, y, w, h }];
  const label = String(build.name ?? "The build");
  const count = `${placed}/${total}`;
  const room = 96;
  const lw = Math.min(room, textWidth(label, "3x5")) + textWidth(count, "3x5") + 10;
  const plate = { x: Math.max(2, Math.min(VIEW.w - lw - 2, x + ((w - lw) >> 1))), y: y + h + 1, w: lw, h: 9 };
  box(s, plate.x, plate.y, plate.w, plate.h, "#ffcf4d", OUTLINE);
  text(s, label, plate.x + 3, plate.y + 2, OUTLINE, { font: "3x5", maxWidth: room + 1, maxLines: 1 });
  text(s, count, plate.x + lw - 3 - textWidth(count, "3x5"), plate.y + 2, "#7a3a12", { font: "3x5" });
  return [{ x, y, w, h }, plate];
}

// The strips above and below, and what the colours mean.
const LEGEND_W = 62;
function paintMapFrame(s, world, info, legend, t) {
  const night = "#12162a";
  s.rect(0, 0, VIEW.w, MAP_TOP - 2, withAlpha(night, 0.88));
  s.rect(0, MAP_TOP - 2, VIEW.w, 1, "#3a3266");
  text(s, info?.visiting ? "1 MAP" : "1 MILESTONES", 8, 6, "#fff1a8", { font: "3x5" });
  const help = "ARROWS CHOOSE · ENTER GO THERE · 3 WALK";
  const helpX = VIEW.w - 8 - textWidth(help, "3x5");
  text(s, help, helpX, 6, "#93a1b2", { font: "3x5" });
  if (info?.title) text(s, String(info?.visiting?.here ?? info.title), 62, 5, INK, { maxWidth: helpX - 72, maxLines: 1 });
  if (info?.demo) {
    const label = "DEMO: SIMULATED RUN";
    const w = textWidth(label, "3x5") + 8;
    box(s, VIEW.w - 6 - w, MAP_TOP + 2, w, 11, "#d9a13a", OUTLINE);
    text(s, label, VIEW.w - 2 - w, MAP_TOP + 5, OUTLINE, { font: "3x5" });
  }
  const y = VIEW.h - MAP_FOOT + 2;
  s.rect(0, y - 1, VIEW.w, 1, "#3a3266");
  s.rect(0, y, VIEW.w, VIEW.h - y, withAlpha(night, 0.88));
  legend.forEach((status, i) => {
    if (!i) s.rect(4, MAP_TOP + 2, LEGEND_W, legend.length * 9 + 5, withAlpha(night, 0.8));
    box(s, 8, MAP_TOP + 5 + i * 9, 6, 7, STATUS_COLOR[status], OUTLINE);
    text(s, status === "QA" ? "QA" : STATUS_LABEL[status] ?? status, 17, MAP_TOP + 6 + i * 9, "#c9d2de", { font: "3x5", maxWidth: LEGEND_W - 14, maxLines: 1 });
  });
  const yard = world.yards?.[info?.cursor];
  const p = (yard && info?.progress?.get?.(yard.milestoneId)) || { done: 0, total: 0 };
  const way = world.wayout && info?.cursor === (world.yards?.length ?? 0);
  const line = info?.visiting
    ? `Your build is ${info.visiting.home}. The signpost takes you there, or on.`
    : yard ? `${yard.milestoneId} ${yard.title ?? ""}${p.total ? `: ${p.done} of ${p.total} built and checked` : ": no tasks yet"}`
      : world.yards?.length ? (way ? "The road out of town: the signpost asks where you want to go." : "") : "No milestones yet. Sveta knows what comes first.";
  if (line) {
    if (yard || way) s.rect(8, y + 4, 3, 9, Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d");
    text(s, line, yard || way ? 15 : 8, y + 5, "#fff1a8", { maxWidth: VIEW.w - 24, maxLines: 1 });
  }
}
