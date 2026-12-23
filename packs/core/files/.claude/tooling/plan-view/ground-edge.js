// Loxper city: where the world ends, and what light and shadow do to the ground. Forests, blocks of flats, heaps, dunes and
// crater walls beyond the last tile; the shadows of houses and rocks; pools of light, and at night their reflections in the
// wet street. Draws through the pen of city-ground.js. Pure.

import { PROPS, SURFACE, TILE } from "./city-kit.js";
import { mix } from "./world-art.js";
import { BAYER, BLACK, P, blend, block, groundShadow, hash8, picture, ramp, ring, smoothField, stroke, tones } from "./pixel-kit.js";
import { between, CODES } from "./ground-facts.js";
import { kept, propPicture } from "./city-props.js";
import { signColor } from "./city-houses.js";

const { GROUND, ROAD, WALK, PLAZA, WATER, ALLEY, BRIDGE, CROSSING, EDGE, CLIFF } = SURFACE;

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

export function paintEdgeOfTheWorld(pen) {
  const { facts, x0, y0, w, h, seed } = pen;
  const name = facts.biome.name;
  if (!facts.has[EDGE]) return; // sea, rock or the void go on by themselves
  let here = false;
  for (let ty = Math.floor((y0 - 8) / TILE); ty <= Math.floor((y0 + h + 80) / TILE) && !here; ty += 1) for (let tx = Math.floor((x0 - 48) / TILE); tx <= Math.floor((x0 + w + 48) / TILE); tx += 1) if (facts.at(tx, ty) === EDGE) {
    here = true;
    break;
  }
  if (!here) return;
  if (name === "sand") return paintDunes(pen);
  if (name === "orbit") return paintCraterRim(pen);

  const style = BEYOND[name] ?? BEYOND.meadow;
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

const SHADOW = { meadow: 0.26, sand: 0.26, snow: 0.2, neon: 0.42, rust: 0.32, harbor: 0.26, orbit: 0.4, cave: 0.42, rift: 0.3 };
const SHADE = { snow: "#4a6796", sand: "#6b3a1c", rift: "#2a1258" };
// What shines on the ground around it, and how far (px).
const POOLS = {
  neon: { reach: 36, lamp: "#8fe9ff", billboard: "#ff5fa2", stall: "#ffb45a", landmark: "#9d7bff", holo: "#6ff0dc", arcade: "#ff5fa2", vending: "#6ff0dc", tramstop: "#ffe07a", shrine: "#ff8a5a" },
  orbit: { reach: 34, lamp: "#cfeaff", greenhouse: "#7fe0b0" },
  cave: { reach: 62, lamp: "#ffa84a", stall: "#ffb45a", fountain: "#5fe0d0", landmark: "#ffb45a", glowshroom: "#5fe0d0", giantshroom: "#5fe0d0", bigcrystal: "#7fd8ff", idol: "#ffb45a", wallgraves: "#ffb45a" },
  rift: { reach: 40, lamp: "#a8fff0", bigcrystal: "#ff9ad8", glowshroom: "#8affea", fountain: "#ffb0e0", eye: "#ffcf4d", monolith: "#8a62ff" },
};
/** How much of the lamps' light lies on the ground there, 0 to 1. In the caves the lamps go down at night; elsewhere they come on. */
export const lampsAt = (name, dark) => (POOLS[name] ? (name === "cave" ? 1 - dark : dark) : 1);
// The light that falls out of a door: [colour, how far, how strong].
const DOORS = { orbit: ["#bfe6ff", 15, 0.16], cave: ["#ffb45a", 24, 0.34], rift: ["#c8fff4", 16, 0.2] };

const lit = new WeakMap();
// Everything that shines, once per world.
function lightsOf(world, name) {
  let list = lit.get(world);
  if (list) return list;
  const pools = POOLS[name];
  list = [];
  if (pools) for (const p of world.props ?? []) {
    const size = p && pools[p.kind] && PROPS[p.kind];
    if (size && Number.isFinite(p.x) && Number.isFinite(p.y)) list.push({ x: p.x + size.w / 2, y: p.y + size.h - 5, reach: Math.max(pools.reach, size.w * 0.8), color: P(pools[p.kind]), wide: Math.min(20, size.w * 0.5) });
  }
  lit.set(world, list);
  return list;
}

export function paintShadowsAndLight(pen, lamps = true) {
  const { facts, world } = pen;
  const name = facts.biome.name;
  const night = name === "neon";
  const dark = SHADE[name] ? P(SHADE[name]) : BLACK;
  const amount = SHADOW[name];
  const shade = (x, y, k) => {
    const c = pen.at(x, y);
    if (c !== WATER && c !== CLIFF) pen.wash(x, y, dark, amount * k);
  };
  const door = DOORS[name];
  for (const b of world.buildings ?? []) {
    const { x, y, w, h } = b ?? {};
    if (!(w > 0 && h > 0) || !pen.near(x - 40, y, w + 80, h + (night ? 84 : 34))) continue;
    const foot = Math.round(y + h);
    const right = Math.round(x + w) - 2;
    const high = b.kind === "tower" || b.kind === "block" || b.kind === "mega";
    const long = b.kind === "mega" ? 26 : high ? 15 : b.kind === "hall" ? 11 : 8;
    const tall = Math.round(Math.min(h * 0.6, b.kind === "mega" ? 90 : high ? 60 : name === "orbit" ? 24 : 34));
    // the sun stands at the top left: the shadow falls to the right and a little towards us
    for (let k = 0; k < long; k += 1) for (let yy = foot - tall + k * 2; yy < foot + 2 - (k > long - 3 ? 1 : 0); yy += 1) shade(right + k, yy, 1);
    for (let xx = Math.round(x) + 2; xx < right; xx += 1) { shade(xx, foot, 1.3); shade(xx, foot + 1, 0.8); }
    if (!lamps || (!night && !door)) continue;
    // light falls out of the door and the shop windows onto the street
    const color = P(night ? signColor(b, facts.biome) : door[0]);
    const reach = night ? 28 : door[1];
    const strength = night ? (b.kind === "house" || b.kind === "hut" ? 0.3 : 0.42) : door[2];
    const middle = x + w / 2;
    for (let dy = 1; dy < reach; dy += 1) {
      const half = w * (night ? 0.42 : 0.3) + dy * 0.5;
      for (let xx = Math.round(middle - half); xx < middle + half; xx += 1) {
        const side = Math.abs(xx - middle) / half;
        const k = (1 - dy / reach) * (side > 0.8 ? 0.5 : 1);
        if (BAYER[((foot + dy) & 3) * 4 + (xx & 3)] < k * 19) pen.wash(xx, foot + dy, color, strength * k);
      }
    }
    if (night) reflect(pen, middle, foot, w * 0.36, high ? 84 : 58, color, high ? 0.8 : 0.62);
  }
  for (const { x, y, reach, color, wide } of lamps ? lightsOf(world, name) : []) {
    if (night && pen.near(x - 14, y, 28, 60)) reflect(pen, x, y + 4, wide * 0.4 + 2, 46, color, 0.6);
    const rx = reach;
    const ry = rx * 0.6;
    if (!pen.near(x - rx, y - ry, rx * 2, ry * 2)) continue;
    for (let py = Math.max(pen.y0, Math.floor(y - ry)); py < Math.min(pen.y0 + pen.h, y + ry); py += 1)
      for (let px = Math.max(pen.x0, Math.floor(x - rx)); px < Math.min(pen.x0 + pen.w, x + rx); px += 1) {
        const d = ((px + 0.5 - x) / rx) ** 2 + ((py + 0.5 - y) / ry) ** 2;
        if (d >= 1) continue;
        const k = 1 - d + (BAYER[(py & 3) * 4 + (px & 3)] / 16 - 0.5) * 0.3;
        pen.wash(px, py, color, k > 0.72 ? 0.3 : k > 0.5 ? 0.22 : k > 0.22 ? 0.13 : 0.06);
      }
  }
}

// A light stands on its head in the wet street: strands of its colour that run towards us, torn by the puddles.
const MIRROR = new Float32Array(CODES);
for (const [code, much] of [[ROAD, 1], [CROSSING, 1], [WALK, 0.42], [PLAZA, 0.5], [GROUND, 0.55], [ALLEY, 0.8], [WATER, 0.9], [BRIDGE, 0.8]]) MIRROR[code] = much;
function reflect(pen, cx, foot, half, long, color, much) {
  const from = Math.max(pen.x0, Math.floor(cx - half));
  const to = Math.min(pen.x0 + pen.w, Math.ceil(cx + half));
  for (let x = from; x < to; x += 1) {
    const strand = hash8(x >> 1, foot, 17) / 255;
    if (strand < 0.3) continue;
    const reach = long * (0.45 + strand * 0.55) * (1 - (Math.abs(x + 0.5 - cx) / half) * 0.4);
    for (let y = Math.max(pen.y0, foot + 2); y < Math.min(pen.y0 + pen.h, foot + reach); y += 1) {
      const k = MIRROR[pen.at(x, y)];
      if (!k || hash8(x >> 2, y >> 1, 19) < 70) continue;
      pen.wash(x, y, color, Math.min(0.62, much * k * strand * (1 - (y - foot) / reach)));
    }
  }
}
