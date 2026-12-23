// Loxper city: what the ground's painters know about a world, worked out once and kept: its surfaces as they're painted,
// how deep the water is, where streets, rails and footpaths run, which field or garden a tile belongs to. And the one
// question everything else asks: which surface does this pixel belong to? Pure: no DOM.
//
//   factsOf(world)               everything above
//   classBlock(facts, tx, ty)    the surface of each of a tile's 256 pixels, and how much water is around it
//   classAt(facts, x, y)         the surface at one world pixel

import { BIOMES, PROPS, SURFACE, TILE } from "./city-kit.js";
import { hash8, reachOf, smoothInto } from "./pixel-kit.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE, BEACH, CLIFF, HIGH, SNOWCAP, RAIL, FIELD, GARDEN, PATH } = SURFACE;
export const CODES = 32; // room for every surface code
const KNOWN = new Set(Object.values(SURFACE));
const NATURE = [GROUND, PARK, WATER, EDGE, BEACH, CLIFF, HIGH, SNOWCAP];
const isNature = new Uint8Array(CODES);
for (const c of NATURE) isNature[c] = 1;
const isRoad = new Uint8Array(CODES);
for (const c of [ROAD, CROSSING, BRIDGE]) isRoad[c] = 1;

const FACTS = new WeakMap();

export function factsOf(world) {
  const known = FACTS.get(world);
  if (known) return known;
  const biome = BIOMES[world?.biome] ?? BIOMES.meadow;
  const w = Math.max(1, world.tilesW || Math.ceil((world.w || TILE) / TILE));
  const h = Math.max(1, world.tilesH || Math.ceil((world.h || TILE) / TILE));
  const source = world.surface?.length === w * h ? world.surface : new Uint8Array(w * h);
  const code = Uint8Array.from(source, (c) => (KNOWN.has(c) ? c : GROUND));
  const facts = { biome, w, h, code, seed: (world.seed ?? 0) | 0, blocks: new Map() };
  facts.at = (tx, ty) => code[(ty < 0 ? 0 : ty >= h ? h - 1 : ty) * w + (tx < 0 ? 0 : tx >= w ? w - 1 : tx)];
  endOfTheWorld(facts);
  squareBridges(facts);
  paveStubs(code, w, h);
  joinSteps(code, w, h);
  facts.mixed = mixedTiles(facts);
  facts.under = whatLiesUnder(facts);
  // from the shore outwards; beyond the world's rim the water goes on
  facts.depth = reachOf(w, h, (i) => code[i] !== WATER && code[i] !== BRIDGE, 18);
  facts.inland = reachOf(w, h, (i) => code[i] !== EDGE, 9);
  const has = new Uint8Array(CODES);
  for (let i = 0; i < code.length; i += 1) has[code[i]] = 1;
  facts.has = has;
  // the port's quays are concrete, but only as far as the town goes: how far away the nearest pavement is
  facts.paved = biome.name === "harbor" ? reachOf(w, h, (i) => code[i] === WALK || code[i] === PLAZA || code[i] === CROSSING || code[i] === SLAB || code[i] === LOT || code[i] === ALLEY, 9) : null;
  facts.sandy = has[BEACH] ? reachOf(w, h, (i) => code[i] === BEACH, 4) : null;
  facts.rocky = has[CLIFF] ? reachOf(w, h, (i) => code[i] === CLIFF, 4) : null;
  facts.terrace = world.high?.length === w * h ? world.high : null;
  facts.ramps = has[CLIFF] ? rampsOf(facts) : null;
  facts.faceOf = has[CLIFF] ? facesOf(facts) : null;
  facts.inRock = has[CLIFF] ? reachOf(w, h, (i) => code[i] !== CLIFF, 5) : null;
  facts.spans = spansOf(facts);
  facts.squares = areasOf(facts, PLAZA).filter((a) => a.count >= 9);
  facts.squareOf = areaMap(facts, facts.squares, PLAZA);
  facts.parks = areasOf(facts, PARK).filter((a) => a.count >= 24);
  facts.fields = areasOf(facts, FIELD);
  facts.fieldOf = areaMap(facts, facts.fields, FIELD);
  facts.gardens = has[GARDEN] ? gardensOf(facts, world) : [];
  facts.gardenOf = has[GARDEN] ? gardenMap(facts) : null;
  facts.paths = facts.parks.map((park) => footpath(park, facts, world)).filter(Boolean);
  facts.lines = streetLines(world, facts);
  facts.rails = has[RAIL] ? railLines(facts) : [];
  facts.boards = has[RAIL] && has[ROAD] ? boardsOf(facts) : null;
  facts.springs = has[CLIFF] && has[WATER] ? springsOf(facts) : [];
  FACTS.set(world, facts);
  return facts;
}

// Where the world stops, some places simply go on: the port's sea, the void of the other side, the rock of the caves. The
// others have their own edge, but beside open sea that's sea as well.
function endOfTheWorld({ biome, w, h, code }) {
  const goesOn = { harbor: WATER, rift: WATER, cave: CLIFF }[biome.name];
  if (goesOn !== undefined) {
    for (let i = 0; i < code.length; i += 1) if (code[i] === EDGE) code[i] = goesOn;
    return;
  }
  if (!code.includes(EDGE) || !code.includes(WATER)) return;
  const depth = reachOf(w, h, (i) => code[i] !== WATER && code[i] !== EDGE, 5);
  const from = new Int32Array(w * h).fill(-1);
  let front = [];
  for (let i = 0; i < code.length; i += 1)
    if (code[i] !== EDGE) {
      from[i] = i;
      front.push(i);
    }
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= code.length || from[j] >= 0) continue;
        from[j] = from[i];
        next.push(j);
      }
    }
    front = next;
  }
  const sea = [];
  for (let i = 0; i < code.length; i += 1) if (code[i] === EDGE && from[i] >= 0 && code[from[i]] === WATER && depth[from[i]] >= 3) sea.push(i);
  for (const i of sea) code[i] = WATER;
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

// A footpath that goes on over a corner only gets the tile between, or it would be cut there.
function joinSteps(code, w, h) {
  const add = [];
  for (let y = 0; y + 1 < h; y += 1)
    for (let x = 0; x + 1 < w; x += 1) {
      const i = y * w + x;
      const [a, b, c, d] = [code[i] === PATH, code[i + 1] === PATH, code[i + w] === PATH, code[i + w + 1] === PATH];
      if (a && d && !b && !c) add.push(isNature[code[i + 1]] && code[i + 1] !== WATER && code[i + 1] !== CLIFF ? i + 1 : i + w);
      else if (b && c && !a && !d) add.push(isNature[code[i]] && code[i] !== WATER && code[i] !== CLIFF ? i : i + w + 1);
    }
  for (const i of add) if (isNature[code[i]] && code[i] !== WATER) code[i] = PATH;
}

// Tiles with something else within two tiles: only there the borders need work.
function mixedTiles({ w, h, code }) {
  const even = new Uint8Array(w * h); // the same five in a row
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const c = code[i];
      even[i] = (x < 1 || code[i - 1] === c) && (x < 2 || code[i - 2] === c) && (x > w - 2 || code[i + 1] === c) && (x > w - 3 || code[i + 2] === c) ? 1 : 0;
    }
  const mixed = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      let same = even[i];
      for (let d = -2; d <= 2 && same; d += 1) {
        if (y + d < 0 || y + d >= h) continue;
        const j = i + d * w;
        same = even[j] && code[j] === code[i] ? 1 : 0;
      }
      mixed[i] = same ? 0 : 1;
    }
  return mixed;
}

// What the land beside a street or a yard is: the nearest natural surface, for where nothing else says it.
function whatLiesUnder({ w, h, code }) {
  const under = Uint8Array.from(code, (c) => (isNature[c] && c !== WATER && c !== CLIFF ? c : 255));
  let front = [];
  for (let i = 0; i < under.length; i += 1) if (under[i] !== 255) front.push(i);
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= under.length || under[j] !== 255) continue;
        under[j] = under[i];
        next.push(j);
      }
    }
    front = next;
  }
  for (let i = 0; i < under.length; i += 1) if (under[i] === 255) under[i] = GROUND;
  return under;
}

// A gap in a rock face where one walks or drives up: the rock is to the left and to the right of it.
function rampsOf({ w, h, code }) {
  const ramps = new Uint8Array(w * h);
  const goes = (c) => c === PATH || c === ROAD || c === HIGH || c === SNOWCAP || c === GROUND || c === WALK;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (code[y * w + x] !== CLIFF) continue;
      let k = x + 1;
      while (k < w && k - x < 8 && goes(code[y * w + k])) k += 1;
      if (k - x < 2 || k - x > 7 || k >= w || code[y * w + k] !== CLIFF) continue;
      for (let i = x + 1; i < k; i += 1) ramps[y * w + i] = 1;
    }
  // one row of it is a chance, a way up is at least two tall
  const out = new Uint8Array(w * h);
  for (let i = 0; i < ramps.length; i += 1) if (ramps[i] && (ramps[i - w] || ramps[i + w])) out[i] = code[i] === ROAD ? 2 : 1;
  return out;
}

// Where a river begins at the foot of a rock: it comes out of the face and falls. [{ x (px, its middle), y (px, the foot's
// tile), wide }].
function springsOf({ biome, w, h, code }) {
  const list = [];
  if (biome.name === "snow" || biome.name === "rift" || biome.name === "orbit") return list;
  const head = (x, y) => code[y * w + x] === WATER && code[(y - 1) * w + x] === CLIFF;
  for (let y = 1; y + 8 < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (!head(x, y) || (x > 0 && head(x - 1, y))) continue;
      let x1 = x;
      while (x1 + 1 < w && head(x1 + 1, y)) x1 += 1;
      const middle = (x + x1) >> 1;
      // a river runs on from here, between two banks; a lake or the sea beside a rock has no spring
      let runs = x1 - x < 9;
      for (let d = 2; d < 9 && runs; d += 2) {
        let [a, b] = [middle, middle];
        while (a > 0 && middle - a < 9 && code[(y + d) * w + a - 1] === WATER) a -= 1;
        while (b < w - 1 && b - middle < 9 && code[(y + d) * w + b + 1] === WATER) b += 1;
        runs = code[(y + d) * w + middle] === WATER && b - a < 9;
      }
      if (runs && !list.some((one) => Math.abs(one.x - middle * TILE) < 200 && Math.abs(one.y - y * TILE) < 200)) list.push({ x: middle * TILE + 8, y: y * TILE + 8, wide: Math.min(15, 7 + (x1 - x) * 2) });
    }
  return list;
}

// A bridge laid over a slanting street comes in steps: its missing corners are planks as well. Over the void there are no
// bridges, only narrow land.
function squareBridges({ biome, w, h, code }) {
  if (!code.includes(BRIDGE)) return;
  if (biome.name === "rift") {
    for (let i = 0; i < code.length; i += 1) if (code[i] === BRIDGE) code[i] = ROAD;
    return;
  }
  for (const { x0, y0, x1, y1, count } of areasOf({ w, h, code }, BRIDGE)) {
    const all = (x1 - x0 + 1) * (y1 - y0 + 1);
    if (count === all || count < all * 0.66) continue;
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) code[y * w + x] = BRIDGE;
  }
}

// How a rock is seen, per tile: 1, all of it is the face one looks at · 2, a face at its foot and its back above · 3, only
// its back (the lip on the far side of a terrace, whose ground lies this way). Told by how the rock runs from north to
// south and which side of it is the higher one.
function facesOf({ w, h, code, terrace }) {
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x += 1)
    for (let y = 0; y < h; y += 1) {
      if (code[y * w + x] !== CLIFF) continue;
      let end = y;
      while (end + 1 < h && code[(end + 1) * w + x] === CLIFF) end += 1;
      const north = terrace && y > 0 ? terrace[(y - 1) * w + x] : 0;
      const south = terrace && end + 1 < h ? terrace[(end + 1) * w + x] : 0;
      const long = end - y + 1;
      const kind = terrace && south > north ? 3 : end + 1 >= h ? 3 : long <= 3 ? 1 : 2;
      for (; y <= end; y += 1) out[y * w + x] = kind;
    }
  // the border wanders into the tiles around: they're told as the rock next to them
  const around = Uint8Array.from(out);
  for (let i = 0; i < out.length; i += 1) if (!out[i]) around[i] = out[i - w] || out[i + w] || out[i - 1] || out[i + 1] || 0;
  return around;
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
      let vertical;
      if (kind === BRIDGE) {
        const wetSides = (beyond(-1, 0, west) === WATER) + (beyond(1, 0, east) === WATER);
        const wetEnds = (beyond(0, -1, north) === WATER) + (beyond(0, 1, south) === WATER);
        vertical = wetSides !== wetEnds ? wetSides > wetEnds : north + south >= west + east;
      } else {
        const alongY = isRoad[beyond(0, -1, north)] + isRoad[beyond(0, 1, south)];
        const alongX = isRoad[beyond(-1, 0, west)] + isRoad[beyond(1, 0, east)];
        vertical = alongY !== alongX ? alongY > alongX : west + east >= north + south;
      }
      spans.set(ty * w + tx, vertical ? { vertical, from: (tx - west) * TILE, size: (west + east + 1) * TILE } : { vertical, from: (ty - north) * TILE, size: (north + south + 1) * TILE });
    }
  return spans;
}

// Connected areas of one surface: their box, middle and size (squares get a pattern around their middle).
function areasOf({ w, h, code, has }, kind) {
  const areas = [];
  if (has && !has[kind]) return areas;
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let start = 0; start < code.length; start += 1) {
    if (code[start] !== kind || seen[start]) continue;
    const area = { x0: w, y0: h, x1: 0, y1: 0, count: 0, tiles: [] };
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i - x) / w;
      area.count += 1;
      area.tiles.push(i);
      if (x < area.x0) area.x0 = x;
      if (y < area.y0) area.y0 = y;
      if (x > area.x1) area.x1 = x;
      if (y > area.y1) area.y1 = y;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= code.length || seen[j] || code[j] !== kind) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    area.cx = ((area.x0 + area.x1 + 1) / 2) * TILE;
    area.cy = ((area.y0 + area.y1 + 1) / 2) * TILE;
    area.id = hash8(area.x0, area.y0, 77) | (hash8(area.y1, area.x1, 78) << 8);
    areas.push(area);
  }
  return areas;
}

// For every tile the area it belongs to, one tile beyond the area's edge as well (rounded borders reach over it).
function areaMap({ w, h, code }, areas, kind) {
  if (!areas.length) return null;
  const map = new Int32Array(w * h).fill(-1);
  areas.forEach((area, k) => area.tiles.forEach((i) => (map[i] = k)));
  const spread = [];
  for (const [k, area] of areas.entries())
    for (const i of area.tiles) for (const j of [i - w - 1, i - w, i - w + 1, i - 1, i + 1, i + w - 1, i + w, i + w + 1]) if (j >= 0 && j < code.length && code[j] !== kind && map[j] < 0) spread.push([j, k]);
  for (const [j, k] of spread) if (map[j] < 0) map[j] = k;
  for (const area of areas) delete area.tiles;
  return map;
}

// A garden is a house's yard; where no house says so, a patch that hangs together.
function gardensOf(facts, world) {
  const list = [];
  for (const b of world.buildings ?? []) {
    const yard = b?.yard;
    if (yard && Number.isFinite(yard.x + yard.y) && yard.w > 0 && yard.h > 0) list.push({ x: yard.x, y: yard.y, w: yard.w, h: yard.h, id: hash8(Math.round(yard.x), Math.round(yard.y), facts.seed + 71) });
  }
  return list;
}
function gardenMap(facts) {
  const { w, h, code, gardens } = facts;
  const map = new Int32Array(w * h).fill(-1);
  gardens.forEach((yard, k) => {
    for (let ty = Math.floor(yard.y / TILE); ty * TILE < yard.y + yard.h; ty += 1) for (let tx = Math.floor(yard.x / TILE); tx * TILE < yard.x + yard.w; tx += 1) if (tx >= 0 && ty >= 0 && tx < w && ty < h) map[ty * w + tx] = k;
  });
  for (const area of areasOf(facts, GARDEN)) {
    const loose = area.tiles.filter((i) => map[i] < 0);
    if (!loose.length) continue;
    for (const i of loose) map[i] = gardens.length;
    gardens.push({ x: area.x0 * TILE, y: area.y0 * TILE, w: (area.x1 - area.x0 + 1) * TILE, h: (area.y1 - area.y0 + 1) * TILE, id: area.id & 255 });
  }
  const spread = [];
  for (let i = 0; i < code.length; i += 1) if (map[i] < 0) for (const j of [i - 1, i + 1, i - w, i + w]) if (map[j] >= 0) spread.push([i, map[j]]);
  for (const [i, k] of spread) map[i] = k;
  return map;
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
    if (!best.bad) break;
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

// ---------------------------------------------------------------- lines: streets and rails

const STRIDE = 64; // a line is kept in pieces of this many points, each with its box, so a chunk only looks at its own

// The middle of a line as points one px apart, with the way across (nx, ny: to the right of who walks along it).
function lineOf(points, width, extra = {}, rounds = 3) {
  let pts = points;
  // round the bends as the streets' edges are rounded (corner cutting, ends kept)
  for (let pass = 0; pass < rounds && pts.length > 2; pass += 1) {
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
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i += 1) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  const room = Math.ceil(total) + 2;
  const line = { ...extra, width, n: 0, x: new Float32Array(room), y: new Float32Array(room), nx: new Float32Array(room), ny: new Float32Array(room), open: new Uint8Array(room), parts: [], stops: [] };
  let left = 0;
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const length = Math.hypot(bx - ax, by - ay);
    if (!length) continue;
    const ux = (bx - ax) / length;
    const uy = (by - ay) / length;
    let k = left;
    for (; k < length && line.n < room; k += 1) {
      line.x[line.n] = ax + ux * k;
      line.y[line.n] = ay + uy * k;
      line.nx[line.n] = -uy;
      line.ny[line.n] = ux;
      line.open[line.n] = 1;
      line.n += 1;
    }
    left = k - length;
  }
  for (let from = 0; from < line.n; from += STRIDE) {
    const part = { from, to: Math.min(line.n, from + STRIDE), x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (let i = part.from; i < part.to; i += 1) {
      part.x0 = Math.min(part.x0, line.x[i]);
      part.y0 = Math.min(part.y0, line.y[i]);
      part.x1 = Math.max(part.x1, line.x[i]);
      part.y1 = Math.max(part.y1, line.y[i]);
    }
    line.parts.push(part);
  }
  return line;
}

// Ruts, tram rails and centre lines follow the middle of a street and stop where streets meet.
function streetLines(world, facts) {
  const clean = (points) => points.map((p) => (Array.isArray(p) ? p : [p?.x, p?.y])).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  const streets = (world.streets ?? []).filter((st) => Array.isArray(st?.points)).map((st) => ({ name: st.name, width: st.width || 32, points: clean(st.points) })).filter((st) => st.points.length > 1);
  const lines = streets.map((st) => lineOf(st.points, st.width, { name: st.name }));
  // which streets pass near a place, in cells of 32 px
  const CELL = 32;
  const cols = Math.ceil((facts.w * TILE) / CELL) + 1;
  const near = new Map();
  lines.forEach((line, id) => {
    for (let i = 0; i < line.n; i += 8) {
      const key = Math.floor(line.y[i] / CELL) * cols + Math.floor(line.x[i] / CELL);
      const list = near.get(key);
      if (!list) near.set(key, [id, i]);
      else list.push(id, i);
    }
  });
  lines.forEach((line, id) => {
    for (let i = 0; i < line.n; i += 4) {
      const [x, y] = [line.x[i], line.y[i]];
      const c = facts.at(Math.floor(x / TILE), Math.floor(y / TILE));
      let open = c === ROAD || c === BRIDGE;
      const [cx, cy] = [Math.floor(x / CELL), Math.floor(y / CELL)];
      for (let gy = cy - 2; gy <= cy + 2 && open; gy += 1) for (let gx = cx - 2; gx <= cx + 2 && open; gx += 1) {
        const list = near.get(gy * cols + gx);
        if (!list) continue;
        for (let k = 0; k < list.length; k += 2) {
          if (list[k] === id) continue;
          const other = lines[list[k]];
          const j = list[k + 1];
          // two that run on in one direction are one street with two names
          if ((other.x[j] - x) ** 2 + (other.y[j] - y) ** 2 < (other.width / 2 + 14) ** 2 && Math.abs(other.nx[j] * line.ny[i] - other.ny[j] * line.nx[i]) > 0.35) {
            open = false;
            break;
          }
        }
      }
      if (!open) line.open.fill(0, i, Math.min(i + 4, line.n));
    }
    line.stops = stopsOf(line, facts);
  });
  return lines;
}

// Where traffic waits: at the end of a free stretch, when the street goes on into a junction or over a crossing.
function stopsOf(line, facts) {
  const stops = [];
  const paved = (i) => i >= 0 && i < line.n && isRoad[facts.at(Math.floor(line.x[i] / TILE), Math.floor(line.y[i] / TILE))];
  let from = -1;
  for (let i = 0; i <= line.n; i += 1) {
    const open = i < line.n && line.open[i];
    if (open && from < 0) from = i;
    if (open || from < 0) continue;
    const long = i - from;
    if (long >= 72) {
      if (paved(i + 10)) stops.push({ at: i - 4, way: 1, long });
      if (paved(from - 10)) stops.push({ at: from + 4, way: -1, long });
    }
    from = -1;
  }
  return stops;
}

// The railway's middle, found from its tiles: along each stretch, from one end to the other, always in the middle of the
// bed. Where a street crosses it, the line goes on.
function railLines(facts) {
  const { w, h, code } = facts;
  const lines = [];
  for (const area of areasOf(facts, RAIL)) {
    if (area.count < 6) continue;
    const inside = new Set(area.tiles);
    const farthest = (start) => {
      const before = new Map([[start, -1]]);
      let last = start;
      let front = [start];
      while (front.length) {
        const next = [];
        for (const i of front) {
          last = i;
          const x = i % w;
          for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (inside.has(j) && !before.has(j)) {
            before.set(j, i);
            next.push(j);
          }
        }
        front = next;
      }
      return { last, before };
    };
    const one = farthest(area.tiles[0]).last;
    const { last, before } = farthest(one);
    const way = [];
    for (let i = last; i >= 0; i = before.get(i)) way.push(i);
    // to the middle of the bed: the mean of the rail tiles around
    const middle = way.map((i) => {
      const [tx, ty] = [i % w, Math.floor(i / w)];
      let [sx, sy, n] = [0, 0, 0];
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const [x, y] = [tx + dx, ty + dy];
        if (x < 0 || y < 0 || x >= w || y >= h || !inside.has(y * w + x)) continue;
        sx += x + 0.5;
        sy += y + 0.5;
        n += 1;
      }
      return [(sx / n) * TILE, (sy / n) * TILE, n];
    });
    // a platform may eat into the bed: there the track goes straight on between where the bed is whole
    const most = middle.filter((p) => p[2] >= 15).length > middle.length / 2 ? 15 : 13;
    const whole = middle.map((p, i) => (p[2] >= most ? i : -1)).filter((i) => i >= 0);
    if (whole.length > 3) {
      for (let k = 0; k + 1 < whole.length; k += 1) for (let i = whole[k] + 1; i < whole[k + 1]; i += 1) {
        const f = (i - whole[k]) / (whole[k + 1] - whole[k]);
        const [p, q] = [middle[whole[k]], middle[whole[k + 1]]];
        middle[i] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      }
      middle.splice(whole.at(-1) + 1);
      middle.splice(0, whole[0]);
    }
    // and smooth, the ends drawn out to the bed's ends
    const soft = middle.map((_, i) => {
      const part = middle.slice(Math.max(0, i - 4), i + 5);
      return [part.reduce((t, p) => t + p[0], 0) / part.length, part.reduce((t, p) => t + p[1], 0) / part.length];
    });
    if (soft.length < 4) continue;
    const thin = soft.filter((_, i) => i === 0 || i === soft.length - 1 || i % 3 === 0);
    lines.push({ points: thin, area });
  }
  // the ends reach on as far as the bed does, over a street to the next stretch, and out of the world
  return lines.map(({ points }) => {
    const reach = (p, q) => {
      const length = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      const [ux, uy] = [(p[0] - q[0]) / length, (p[1] - q[1]) / length];
      let end = p;
      let gap = 0;
      for (let d = 4; d < 160; d += 4) {
        const at = [p[0] + ux * d, p[1] + uy * d];
        const [tx, ty] = [Math.floor(at[0] / TILE), Math.floor(at[1] / TILE)];
        if (tx < 0 || ty < 0 || tx >= w || ty >= h) return [at[0] + ux * 24, at[1] + uy * 24];
        const c = code[ty * w + tx];
        if (c === RAIL) { end = at; gap = 0; } else if (isRoad[c] || c === WALK || c === PATH) gap += 4;
        else break;
        if (gap > 90) break;
      }
      return end;
    };
    const first = reach(points[0], points[1]);
    const last = reach(points[points.length - 1], points[points.length - 2]);
    return lineOf([first, ...points, last], 28);
  });
}

// Where a street goes over the rails: the bed's tiles with street on both sides. 1 the track runs west to east · 2 north to south.
function boardsOf({ w, h, code }) {
  const boards = new Uint8Array(w * h);
  let any = false;
  const mark = (x, y, dx, dy, way) => {
    const at = (n) => (x + dx * n < 0 || y + dy * n < 0 || x + dx * n >= w || y + dy * n >= h ? -1 : code[(y + dy * n) * w + x + dx * n]);
    if (!isRoad[Math.max(0, at(-1))]) return;
    let n = 0;
    while (n < 5 && at(n) === RAIL) n += 1;
    if (!n || n > 4 || !isRoad[Math.max(0, at(n))]) return;
    any = true;
    for (let k = 0; k < n; k += 1) boards[(y + dy * k) * w + x + dx * k] = way;
  };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (code[y * w + x] === RAIL) {
    mark(x, y, 0, 1, 1);
    mark(x, y, 1, 0, 2);
  }
  return any ? boards : null;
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
// The same with a small reach, for narrow things: a trodden path, a workshop's plot, a garden.
const TIGHT = Array.from({ length: TILE }, (_, i) => {
  const f = (i + 0.5) / TILE;
  return [0, 0.5 * (1 - f) ** 2, 0.5 + f - f * f, 0.5 * f * f, 0];
});
// What a row of five tiles adds to each of the 16 pixels across, for each of the 32 ways a surface can lie in the row.
const rowsOf = (bell) => Array.from({ length: 32 }, (_, bits) => Float32Array.from({ length: TILE }, (__, x) => bell[x].reduce((sum, value, k) => sum + ((bits >> k) & 1 ? value : 0), 0)));
const BELL_ROWS = rowsOf(BELL);
const TIGHT_ROWS = rowsOf(TIGHT);

// How much the borders of a surface wander (natural banks and trodden paths; a quay is straight). `road` beside a
// pavement never does; `track` is a street without one, out on the land. `land`: how far two kinds of open country reach
// into each other.
const WANDER = {
  meadow: { road: 0.2, track: 0.24, water: 0.34, park: 0.12, lot: 0.3, alley: 0.34, edge: 0.4, path: 0.16, garden: 0.06, field: 0.12, land: 0.62, cliff: 0.18, beach: 0.3 },
  sand: { road: 0.26, track: 0.34, water: 0.24, park: 0.4, lot: 0.3, alley: 0.4, edge: 0.4, path: 0.18, garden: 0.08, field: 0.1, land: 0.66, cliff: 0.14, beach: 0.34 },
  snow: { road: 0.24, track: 0.34, water: 0.3, park: 0.3, lot: 0.34, alley: 0.4, edge: 0.4, path: 0.18, garden: 0.14, field: 0.2, land: 0.7, cliff: 0.18, beach: 0.34 },
  neon: { road: 0, track: 0, water: 0, park: 0, lot: 0, alley: 0, edge: 0, path: 0.05, garden: 0, field: 0, land: 0.24, cliff: 0, beach: 0.12 },
  rust: { road: 0.08, track: 0.26, water: 0.2, park: 0.4, lot: 0.24, alley: 0.34, edge: 0.4, path: 0.18, garden: 0.1, field: 0.12, land: 0.6, cliff: 0.2, beach: 0.3 },
  harbor: { road: 0, track: 0.1, water: 0, park: 0.06, lot: 0, alley: 0.1, edge: 0, path: 0.14, garden: 0.04, field: 0.08, land: 0.5, cliff: 0.18, beach: 0.3 },
  orbit: { road: 0, track: 0.04, water: 0.3, park: 0, lot: 0, alley: 0.2, edge: 0.4, path: 0.16, garden: 0, field: 0, land: 0.5, cliff: 0.2, beach: 0.3 },
  cave: { road: 0.24, track: 0.32, water: 0.34, park: 0.44, lot: 0.3, alley: 0.4, edge: 0.4, path: 0.18, garden: 0.16, field: 0.14, land: 0.6, cliff: 0.3, beach: 0.3 },
  rift: { road: 0.04, track: 0.12, water: 0.26, park: 0.3, lot: 0.06, alley: 0.2, edge: 0.4, path: 0.1, garden: 0.05, field: 0.05, land: 0.5, cliff: 0.16, beach: 0.3 },
};
// A trodden path: one tile wide it's a little narrower than its tile (the small bell), wider ones slant without steps (the
// big one).
const PATH_THIN = 0.6;
const PATH_WIDE = 0.45;

const bit = (...list) => list.reduce((bits, c) => bits | (1 << c), 0);
const ROADS = bit(ROAD, CROSSING, BRIDGE);
const PAVED = bit(WALK, PLAZA);
const WETS = bit(WATER, BRIDGE);
const around = new Uint8Array(25);
const pool = Array.from({ length: 22 }, () => new Float32Array(256));
const quickBox = new Float32Array(256);
const midBox = new Float32Array(256);

function weigh(out, rows, bell, group) {
  out.fill(0);
  for (let row = 0; row < 5; row += 1) {
    let bits = 0;
    for (let k = 0; k < 5; k += 1) bits |= ((group >>> around[row * 5 + k]) & 1) << k;
    if (!bits) continue;
    const line = rows[bits];
    for (let y = 0; y < 16; y += 1) {
      const much = bell[y][row];
      if (much) for (let x = 0; x < 16; x += 1) out[y * 16 + x] += line[x] * much;
    }
  }
  return out;
}

// One tile's 256 pixels: cls (which surface) and wet (how much water is around, 0-255: 128 on the shore). Kept, because
// the pieces of ground and their margins ask for the same tiles again and again.
const PLAINS = Array.from({ length: CODES }, (_, c) => ({ cls: new Uint8Array(256).fill(c), wet: new Uint8Array(256).fill(c === WATER ? 255 : 0) }));
export function classBlock(facts, tx, ty) {
  const { w, h, code, mixed, blocks } = facts;
  if (tx < 0 || ty < 0 || tx >= w || ty >= h) return PLAINS[facts.at(tx, ty)];
  const tile = ty * w + tx;
  const own = code[tile];
  if (!mixed[tile]) return PLAINS[own];
  const known = blocks.get(tile);
  if (known) return known;
  let mask = 0;
  for (let dy = 0; dy < 5; dy += 1) for (let dx = 0; dx < 5; dx += 1) mask |= 1 << (around[dy * 5 + dx] = facts.at(tx + dx - 2, ty + dy - 2));
  const cls = new Uint8Array(256);
  const wet = new Uint8Array(256);
  const block = { cls, wet };
  const water = mask & WETS ? weigh(pool[0], BELL_ROWS, BELL, WETS) : null;
  if (water) for (let k = 0; k < 256; k += 1) wet[k] = Math.min(255, water[k] * 256);
  // a bridge and the site's concrete are built: their edges stay straight
  if (own === SLAB || own === BRIDGE) cls.fill(own);
  else {
    const soft = WANDER[facts.biome.name];
    const wide = (slot, group) => (mask & group ? weigh(pool[slot], BELL_ROWS, BELL, group) : null);
    const tight = (slot, group) => (mask & group ? weigh(pool[slot], TIGHT_ROWS, TIGHT, group) : null);
    const slabs = wide(1, bit(SLAB));
    const road = wide(2, ROADS);
    const paved = wide(3, PAVED);
    const plaza = mask & bit(PLAZA) && mask & bit(WALK) ? tight(4, bit(PLAZA)) : null;
    const walk = plaza ? tight(5, bit(WALK)) : null;
    const rail = tight(6, bit(RAIL));
    const path = wide(7, bit(PATH));
    const near = path ? tight(21, bit(PATH)) : null;
    const garden = tight(8, bit(GARDEN));
    const field = tight(9, bit(FIELD));
    const lot = tight(10, bit(LOT));
    const alley = tight(11, bit(ALLEY));
    const nature = [];
    let slot = 12;
    for (const c of NATURE) {
      if (!(mask & bit(c))) continue;
      const push = c === WATER ? [soft.water, 0] : c === PARK ? [soft.park, 0] : c === EDGE ? [soft.edge, 0] : c === CLIFF ? [soft.cliff, soft.cliff * 0.6] : c === BEACH ? [0.1, soft.beach] : c === HIGH ? [soft.land * 0.4, soft.land * 0.6] : c === SNOWCAP ? [soft.land * -0.25, soft.land * -0.4] : [0, 0];
      nature.push({ c, share: wide(slot, c === GROUND ? bit(GROUND, LOT, ALLEY) : bit(c)), quick: push[0], mid: push[1] });
      slot += 1;
    }
    const lay = paved ? soft.road : soft.track;
    // two kinds of open country meet in tufts and splashes, not along a line
    const torn = mask & bit(HIGH, SNOWCAP) ? soft.land * 0.6 : mask & bit(BEACH) && !(mask & bit(WATER)) ? soft.beach * 0.7 : 0;
    const fallback = facts.under[tile];
    smoothInto(quickBox, tx * TILE, ty * TILE, 16, 16, 11, facts.seed + 23);
    smoothInto(midBox, tx * TILE, ty * TILE, 16, 16, 27, facts.seed + 29);
    for (let k = 0; k < 256; k += 1) {
      const drift = quickBox[k] - 0.5;
      // streets first, then what's paved beside them, then what's laid out, then nature (the concrete's share goes to nobody)
      const half = slabs ? (1 - slabs[k]) / 2 : 0.5;
      const driven = road ? road[k] : 0;
      const flags = paved ? paved[k] : 0;
      if (road && driven + (flags > 0.04 ? 0 : drift * lay) >= half) {
        cls[k] = own === CROSSING ? own : ROAD;
        continue;
      }
      if (flags > 0 && driven + flags >= half) {
        cls[k] = plaza ? (plaza[k] > walk[k] ? PLAZA : WALK) : mask & bit(PLAZA) ? PLAZA : WALK;
        continue;
      }
      if (rail && rail[k] + drift * 0.16 >= 0.5) {
        cls[k] = RAIL;
        continue;
      }
      if (path && Math.max(path[k] - PATH_WIDE, near[k] - PATH_THIN) + (drift + midBox[k] - 0.5) * soft.path >= 0) {
        cls[k] = PATH;
        continue;
      }
      // what the path leaves over is shared by its neighbours
      const rest = near ? (1 - near[k]) / 2 : 0.5;
      if (garden && garden[k] + drift * soft.garden >= rest) cls[k] = GARDEN;
      else if (field && field[k] + drift * soft.field >= rest) cls[k] = FIELD;
      else if (lot && lot[k] + drift * soft.lot * 0.5 >= rest) cls[k] = LOT;
      else if (alley && alley[k] + drift * soft.alley >= rest) cls[k] = ALLEY;
      else {
        const sway = midBox[k] - 0.5 + (torn ? (hash8((tx * 16 + (k & 15)) >> 1, (ty * 16 + (k >> 4)) >> 1, facts.seed + 37) / 255 - 0.5) * torn : 0);
        let best = fallback;
        let most = 0.02;
        for (let j = 0; j < nature.length; j += 1) {
          const { c, share, quick, mid } = nature[j];
          if (share[k] < 0.004) continue;
          const value = share[k] + drift * quick + sway * mid;
          if (value > most) {
            most = value;
            best = c;
          }
        }
        cls[k] = best;
      }
    }
  }
  if (blocks.size > 6000) blocks.clear();
  blocks.set(tile, block);
  return block;
}

export function classAt(facts, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return classBlock(facts, tx, ty).cls[(y - ty * TILE) * 16 + x - tx * TILE];
}

// The surfaces of a whole box: { cls, wet }, one byte per pixel.
export function classField(facts, x0, y0, w, h) {
  const cls = new Uint8Array(w * h);
  const wet = new Uint8Array(w * h);
  for (let ty = Math.floor(y0 / TILE); ty * TILE < y0 + h; ty += 1)
    for (let tx = Math.floor(x0 / TILE); tx * TILE < x0 + w; tx += 1) {
      const block = classBlock(facts, tx, ty);
      const fromX = Math.max(tx * TILE, x0);
      const toX = Math.min((tx + 1) * TILE, x0 + w);
      const fromY = Math.max(ty * TILE, y0);
      const toY = Math.min((ty + 1) * TILE, y0 + h);
      const flat = block === PLAINS[block.cls[0]];
      for (let y = fromY; y < toY; y += 1) {
        const to = (y - y0) * w - x0;
        if (flat) {
          cls.fill(block.cls[0], to + fromX, to + toX);
          if (block.wet[0]) wet.fill(255, to + fromX, to + toX);
          continue;
        }
        const from = (y - ty * TILE) * 16 - tx * TILE;
        for (let x = fromX; x < toX; x += 1) {
          cls[to + x] = block.cls[from + x];
          wet[to + x] = block.wet[from + x];
        }
      }
    }
  return { cls, wet };
}

// A field with one number per tile, read between the tiles, so nothing it decides shows steps.
export function between(facts, field, x, y) {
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
