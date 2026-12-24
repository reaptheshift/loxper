// Loxper city: the ground. Pure painting of the earth, streets, water, squares, plots, hills and rocks, in every place.
// Everything is computed from world coordinates and the world's seed, so two pieces of ground painted apart always meet
// without a seam. No DOM, no network.
//
//   paintCityChunk(s, world, cx, cy)       one CHUNK px square of still ground, at (0, 0)
//   paintCityRect(s, world, x, y, w, h)    any piece of it (what paintCityChunk uses)
//
// Its parts: ground-facts.js (what is known of a world, which surface a pixel belongs to) · ground-looks.js (what each
// surface looks like in each place) · ground-water.js · ground-details.js (what lies on the ground) · ground-edge.js (where
// the world ends, light and shadow). Houses: city-houses.js; trees and street furniture: city-props.js; the map: city-map.js.

import { CHUNK, SURFACE, TILE } from "./city-kit.js";
import { mix } from "./world-art.js";
import { BAYER, BLACK, P, blend, blit, hash8, smoothField, tones } from "./pixel-kit.js";
import { between, classAt, classField, factsOf } from "./ground-facts.js";
import { BRIDGE_LOOK, KERB, SITE_FLOOR, landOf, surfacesOf, tone } from "./ground-looks.js";
import { TYRE, waterOf, WHITE } from "./ground-water.js";
import { DRIVEN, paintGroundDetails, paintPlots, paintRails, paintStreetMarks, RAISED, SOFT } from "./ground-details.js";
import { paintEdgeOfTheWorld, paintShadowsAndLight } from "./ground-edge.js";

export { classAt, factsOf };

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE, BEACH, CLIFF, HIGH, SNOWCAP, RAIL, FIELD, GARDEN, PATH } = SURFACE;

const surfaceCache = new WeakMap();
const surfacesFor = (facts) => {
  let made = surfaceCache.get(facts);
  if (!made) {
    const b = facts.biome;
    const bridge = { deck: tones(...BRIDGE_LOOK[b.name].deck), rail: tones(...BRIDGE_LOOK[b.name].rail), board: BRIDGE_LOOK[b.name].board };
    const water = waterOf(facts, bridge);
    made = {
      ...surfacesOf(facts),
      land: landOf(facts),
      kerb: KERB[b.name].map(P),
      bridge,
      water,
      foam: water.foam ?? WHITE,
      glint: water.glint ?? WHITE,
      floor: SITE_FLOOR[b.name].map(P),
      grassEdge: P(mix(b.ground[2], "#000000", 0.08)),
      parkEdge: P(mix(b.park[2], "#000000", 0.12)),
      parkLip: P(mix(b.park[1], b.park[3], 0.55)),
      paint: P({ meadow: "#e6d8bc", sand: "#f1e0b6", snow: "#eef3f9", neon: "#a8e4ff", rust: "#cdb68a", harbor: "#e8edec", orbit: "#c9e9f8", cave: "#cdb89a", rift: "#a98ae6" }[b.name]),
      soot: P(mix(b.road[0], "#000000", 0.35)),
      neonLine: P(mix(b.accent, "#1c1832", 0.25)),
      floorLight: P(mix(SITE_FLOOR[b.name][0], "#ffffff", 0.07)),
    };
    surfaceCache.set(facts, made);
  }
  return made;
};

export function paintCityChunk(s, world, cx, cy, options) {
  paintCityRect(s, world, cx * CHUNK, cy * CHUNK, CHUNK, CHUNK, options);
}

const SIDE = 14; // px around the piece whose surface is known too: enough for the highest bank
const FALL = 62; // the same above and below where rocks or islands stand: enough for the tallest face

// Any box of the still ground, at (0, 0) of `s`. Everything depends on world coordinates only, so boxes join.
export function paintCityRect(s, world, x0, y0, w, h, { lamps = true } = {}) {
  const direct = s.data instanceof Uint32Array && s.w === w && s.h === h;
  const out = direct ? s.data : new Uint32Array(w * h);
  const facts = factsOf(world);
  const look = surfacesFor(facts);
  const { land } = look;
  const { seed } = facts;
  const name = facts.biome.name;
  const rocky = isNear(facts, x0, y0, w, h, CLIFF, 4);
  const falls = rocky || (name === "rift" && isNear(facts, x0, y0, w, h, WATER, 1));
  const above = falls ? FALL : SIDE;
  const W = w + SIDE * 2;
  const H = h + above + (falls ? FALL : SIDE);
  const left0 = x0 - SIDE;
  const top0 = y0 - above;
  const quick = smoothField(left0, top0, W, H, 11, seed + 23);
  const slow = smoothField(x0, y0, w, h, 58, seed + 41);
  const broad = smoothField(x0, y0, w, h, 470, seed + 43);
  const parts = smoothField(x0, y0, w, h, 290, seed + 47);
  const { cls, wet } = classField(facts, left0, top0, W, H);
  const runs = facts.has[WATER] || rocky ? runsOf(cls, W, H) : null;
  const { country } = land;

  for (let j = 0; j < h; j += 1) {
    const y = y0 + j;
    const ty = Math.floor(y / TILE);
    const inRows = ty >= 0 && ty < facts.h;
    let i = (j + above) * W + SIDE;
    for (let k = 0; k < w; k += 1, i += 1) {
      const x = x0 + k;
      const c = cls[i];
      const v = slow[j * w + k];
      const n = quick[i];
      const r = hash8(x, y, seed);
      const q = BAYER[(y & 3) * 4 + (x & 3)];
      const e = n - quick[i - W - 1]; // how the ground rises towards the light
      const b = broad[j * w + k];
      const up = cls[i - W];
      const down = cls[i + W];
      const left = cls[i - 1];
      const right = cls[i + 1];
      let col;
      switch (c) {
        case WATER:
          col = look.water.pixel(cls, i, W, x, y, v, n, r, q, b, runs.up[i], wet[i], runs.down[i]);
          break;
        case CLIFF:
          col = rockPixel(facts, look, cls, runs, i, W, x, y, v, n, r, q, e);
          break;
        case ROAD:
        case CROSSING:
          col = look.road(x, y, v, n, r, q, e);
          if (name === "neon") col = lean(col, country, b, parts[j * w + k], v, q, 0.6);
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
          col = look.park(x, y, v, n, r, q, e);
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
        case FIELD: {
          const area = facts.fieldOf?.[tileOf(facts, x, y)] ?? -1;
          col = land.crops(x, y, v, n, r, q, area < 0 ? null : facts.fields[area]);
          if (up !== FIELD || left !== FIELD || down !== FIELD || right !== FIELD) col = land.furrowEnd;
          break;
        }
        case GARDEN: {
          const area = facts.gardenOf?.[tileOf(facts, x, y)] ?? -1;
          col = land.garden(x, y, v, n, r, q, area < 0 ? null : facts.gardens[area]);
          if (up !== GARDEN || left !== GARDEN) col = blend(col, WHITE, 0.14);
          else if (down !== GARDEN || right !== GARDEN) col = blend(col, BLACK, 0.26);
          break;
        }
        case RAIL:
          col = land.rail(x, y, v, n, r);
          if (up !== RAIL || left !== RAIL || down !== RAIL || right !== RAIL) col = blend(col, look.grassEdge, 0.5);
          break;
        case PATH:
          col = land.path(x, y, v, n, r, q, e);
          // it fades into the land beside it, a little hollow at its upper side
          if (up !== PATH || left !== PATH) col = blend(col, BLACK, q < 9 ? 0.24 : 0.1);
          else if (down !== PATH || right !== PATH) col = blend(col, natureOf(facts, look, country, down !== PATH ? down : right, x, y, v, n, r, q, e, b, parts[j * w + k], wet[i]), 0.55);
          else if ((cls[i - 2 * W] !== PATH || cls[i + 2 * W] !== PATH || cls[i - 2] !== PATH || cls[i + 2] !== PATH) && q < 5) col = natureOf(facts, look, country, facts.under[tileOf(facts, x, y)], x, y, v, n, r, q, e, b, parts[j * w + k], wet[i]);
          break;
        default:
          col = natureOf(facts, look, country, c, x, y, v, n, r, q, e, b, parts[j * w + k], wet[i]);
          if (c === SNOWCAP && down !== SNOWCAP) col = blend(col, land.capEdge, 0.4);
          // the grass hangs a little over what lies lower
          else if (c === GROUND && (DRIVEN[up] || DRIVEN[left] || DRIVEN[down] || DRIVEN[right] || up === ALLEY || down === ALLEY || left === ALLEY || right === ALLEY || up === LOT || down === LOT || down === BEACH)) col = blend(col, look.grassEdge, q < 10 ? 0.7 : 0.25);
          else if (RAISED[up] || RAISED[left]) col = blend(col, BLACK, 0.28);
          else if (down === WATER && c !== BEACH) col = blend(col, look.kerb[1], 0.35);
      }
      if (rocky && c !== CLIFF) {
        // at a rock's foot it's dark, and to the right of it
        if (c !== WATER) {
          if (up === CLIFF || cls[i - 2 * W] === CLIFF) col = blend(col, BLACK, 0.42);
          else if (cls[i - 5 * W] === CLIFF) col = blend(col, BLACK, 0.26);
          else if (cls[i - 9 * W] === CLIFF && q < 9) col = blend(col, BLACK, 0.16);
          else if (left === CLIFF || cls[i - 3] === CLIFF) col = blend(col, BLACK, 0.22);
          else if (cls[i - 6] === CLIFF && q < 8) col = blend(col, BLACK, 0.12);
        }
        if (inRows && facts.ramps[tileOf(facts, x, y)]) col = stepPixel(facts, look, c, x, y, r, col);
      }
      out[j * w + k] = col;
    }
  }

  const pen = {
    x0, y0, w, h, facts, look, world,
    seed,
    // the surface at a world pixel: from the field when it's near, worked out when it isn't
    at(x, y) {
      const px = x - left0;
      const py = y - top0;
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
    grain: (x, y) => quick[(y - top0) * W + x - left0],
    // true when a box of world pixels touches this piece
    near: (x, y, bw, bh) => x < x0 + w && y < y0 + h && x + bw > x0 && y + bh > y0,
  };
  paintStreetMarks(pen);
  paintRails(pen);
  paintGroundDetails(pen);
  paintPlots(pen);
  paintEdgeOfTheWorld(pen);
  paintShadowsAndLight(pen, lamps);

  if (!direct) blit(s, out, w, h, 0, 0);
}

const tileOf = (facts, x, y) => {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return (ty < 0 ? 0 : ty >= facts.h ? facts.h - 1 : ty) * facts.w + (tx < 0 ? 0 : tx >= facts.w ? facts.w - 1 : tx);
};

// Is there any of this surface in or around a box of world pixels?
function isNear(facts, x, y, w, h, kind, margin) {
  if (!facts.has[kind]) return false;
  for (let ty = Math.floor(y / TILE) - margin; ty <= Math.floor((y + h) / TILE) + margin; ty += 1) for (let tx = Math.floor(x / TILE) - 1; tx <= Math.floor((x + w) / TILE) + 1; tx += 1) if (facts.at(tx, ty) === kind) return true;
  return false;
}

// For every pixel of water or rock: how many more of it lie above and below, as far as the piece is known.
function runsOf(cls, W, H) {
  const up = new Uint8Array(W * H);
  const down = new Uint8Array(W * H);
  for (let i = 0; i < W; i += 1) up[i] = down[(H - 1) * W + i] = 255;
  for (let i = W; i < up.length; i += 1) if (cls[i] === WATER || cls[i] === CLIFF) up[i] = cls[i - W] === cls[i] ? Math.min(255, up[i - W] + 1) : 0;
  for (let i = up.length - W - 1; i >= 0; i -= 1) if (cls[i] === WATER || cls[i] === CLIFF) down[i] = cls[i + W] === cls[i] ? Math.min(255, down[i + W] + 1) : 0;
  return { up, down };
}

// The open country's colour drifts from one part to the next, in steps the ordered pattern blurs.
function lean(col, country, b, p, v, q, much = 1) {
  const blur = (v - 0.5) * 0.24 + (q - 7.5) / 150;
  const one = b + blur;
  const two = p - blur;
  const step = (value) => Math.min(4, Math.ceil(value * 15)) / 4;
  if (one > 0.56) col = blend(col, country[0][0], country[0][1] * step(one - 0.56) * much);
  else if (one < 0.44) col = blend(col, country[1][0], country[1][1] * step(0.44 - one) * much);
  if (two > 0.62) col = blend(col, country[2][0], country[2][1] * step(two - 0.62) * much);
  else if (two < 0.38) col = blend(col, country[3][0], country[3][1] * step(0.38 - two) * much);
  return col;
}

function natureOf(facts, look, country, c, x, y, v, n, r, q, e, b, p, s) {
  switch (c) {
    case BEACH: return look.land.beach(x, y, v, n, r, q, e, s);
    case HIGH: return lean(look.land.high(x, y, v, n, r, q, e), country, b, p, v, q, 0.6);
    case SNOWCAP: return look.land.cap(x, y, v, n, r, q, e);
    case PARK: return look.park(x, y, v, n, r, q, e);
    default: {
      if (c === GROUND && facts.paved) {
        const far = between(facts, facts.paved, x, y) + (v - 0.5) * 3.4 + (n - 0.5) * 1.6;
        if (far > 3.6) return far < 3.8 ? look.grassEdge : lean(look.land.salt(x, y, v, n, r, q), country, b, p, v, q, 0.7);
      }
      return lean(look.ground(x, y, v, n, r, q, e), country, b, p, v, q);
    }
  }
}

// The square a plaza pixel belongs to (its pattern grows from the middle).
const NOWHERE = { cx: -4000, cy: -4000 };
function squareAt(facts, x, y) {
  const k = facts.squareOf?.[tileOf(facts, x, y)] ?? -1;
  return k < 0 ? NOWHERE : facts.squares[k];
}

// A rock: its face where it falls towards us, its rough back above, a bright rim all around.
function rockPixel(facts, look, cls, runs, i, W, x, y, v, n, r, q, e) {
  const { land } = look;
  const up = runs.up[i];
  const down = runs.down[i];
  const cave = facts.biome.name === "cave";
  const tall = up + down + 1;
  const kind = facts.faceOf[tileOf(facts, x, y)];
  const reach = land.faceHeight + Math.round((hash8(Math.floor((x + (n - 0.5) * 10) / 11), 7, facts.seed + 31) / 255 - 0.5) * 9);
  if (kind !== 3) {
    // no taller than FALL: beyond it a piece can't know how far the rock goes on
    if ((kind === 1 && tall < FALL) || tall <= reach + 7) return land.face(x, y, up, down, v, n, r, q);
    if (down < reach) return land.face(x, y, reach - 1 - down, down, v, n, r, q);
  }
  // the brink behind the face
  if (cave) return cavePixel(facts, land, cls, i, W, x, y, up, v, n, r, q, e);
  const side = cls[i - 1] !== CLIFF || cls[i - 2] !== CLIFF;
  if (up < 2 || side) return n > 0.4 ? land.lip : land.rock[4];
  if (cls[i + 1] !== CLIFF || cls[i + 2] !== CLIFF || (kind === 3 && down < 3)) return land.rock[r < 60 ? 0 : 1];
  return land.back(x, y, v, n, r, q);
}

// The mass of rock between the caverns: dark, darker the farther in, with a clear rim where it ends.
function cavePixel(facts, land, cls, i, W, x, y, up, v, n, r, q, e) {
  const out = (d) => cls[i - d] !== CLIFF || cls[i + d] !== CLIFF || cls[i - d * W] !== CLIFF;
  if (out(1)) return land.lip;
  if (out(2)) return n > 0.42 ? land.lip : land.rock[4];
  if (out(4)) return land.rock[r < 90 ? 2 : 3];
  if (out(8)) return tone(land.rock, 0.36 + e * 4, q, 0.8);
  const far = Math.min(1, facts.inRock[tileOf(facts, x, y)] / 4);
  const crag = 0.2 + e * 3.2 + (v - 0.5) * 0.3 - far * 0.16;
  if (hash8(x, y, facts.seed + 35) === 7 && r > 150) return GEM[r & 1];
  return tone(DEEP, crag * 1.6, q, 0.9);
}
const DEEP = tones("#0c0911", "#100c17", "#15101d", "#1b1525", "#231c2f", "#2d243c");
const GEM = tones("#3f8f98", "#7a5a9a");

// Steps hewn into a way up through the rocks; for a street, a ramp with cross bars; plates with a light edge where
// people build in metal.
function stepPixel(facts, look, c, x, y, r, col) {
  const name = facts.biome.name;
  const metal = name === "neon" || name === "orbit";
  if (c === ROAD) {
    const at = ((y % 12) + 12) % 12;
    if (metal) return at < 2 ? blend(col, look.neonLine, 0.5) : col;
    return at === 0 ? blend(col, WHITE, 0.18) : at === 11 ? blend(col, BLACK, 0.3) : at > 8 ? blend(col, BLACK, 0.1) : col;
  }
  const at = ((y % 7) + 7) % 7;
  const { rock, lip } = look.land;
  if (at === 0) return metal ? look.neonLine : lip;
  if (at === 1) return blend(rock[4], col, 0.3);
  if (at === 6) return rock[0];
  if (at === 5) return rock[1];
  return blend(rock[r < 40 ? 2 : 3], col, 0.35);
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
