// Loxper world: the pictures of the ways between the places. Every way (world-map.js) is one long painting in a few layers
// that move at speeds of their own, from its first end to its other one; whoever goes back sees the same land the other way
// round. A layer is cut into pieces that are painted when they come into view. How one travels through it: journey.js.
// Pure painting: no DOM; the same way and the same size always give the same picture.

import { BIOMES } from "./city-kit.js";
import { OUTLINE, gridSurface, mix, noise, offsetSurface, text, textWidth, withAlpha } from "./world-art.js";
import { BAYER, P, ball, blend, blit, halo, hexOf, picture, poly, ramp, ring, smooth, stroke } from "./pixel-kit.js";
import { aurora, between as spotOf, darkOn, fallOn, framesAt, gradeOn, heavensOn, lampsOfHeaven, milkyWay, moonPicture, skiesAt, SPILL, starPicture, strengths, sunPicture } from "./journey-light.js";
import { propDrawable } from "./city-props.js";
import { buildingDrawable } from "./city-houses.js";

// ================================================================ the kit

export const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const ease = (k) => k * k * (3 - 2 * k);
const between = (k, from, to) => clamp((k - from) / (to - from)); // 0 before `from`, 1 after `to`
const TAU = Math.PI * 2;

// Colours along the way: fade("#a", "#b") evenly, or fade([0.2, "#a"], [0.6, "#b"]). 33 steps, dotted into each other.
const STEPS = 32;
function fade(...stops) {
  const list = stops.map((stop, i) => (Array.isArray(stop) ? stop : [stops.length > 1 ? i / (stops.length - 1) : 0, stop]));
  const hex = Array.from({ length: STEPS + 2 }, (_, n) => {
    const k = Math.min(1, n / STEPS);
    const i = list.findIndex(([at]) => at >= k);
    if (i < 0) return list.at(-1)[1];
    if (i === 0) return list[0][1];
    const [[a, from], [b, to]] = [list[i - 1], list[i]];
    return mix(from, to, (k - a) / Math.max(1e-6, b - a));
  });
  return { hex, table: Uint32Array.from(hex, P), at: (k) => hex[Math.round(clamp(k) * STEPS)] };
}
const toned = (tones, k, x, y) => {
  const level = clamp(k) * STEPS;
  const low = Math.floor(level);
  return tones.table[low + ((level - low) * 16 > BAYER[((y & 3) << 2) | (x & 3)] ? 1 : 0)];
};

/**
 * A brush for one piece of a layer: it takes the layer's own px (x from the way's beginning, y from the layer's top) and
 * paints what falls inside the piece. how: { clear: the sky itself is left out, stars and all (it's another picture) ·
 * night: whoever is up has their lamps on · noon: the day's version of what is painted by night }.
 */
function brush(grid, x0, y0 = 0, how = {}) {
  const s = offsetSurface(grid, -x0, -y0);
  const { w, h, data } = grid;
  const x1 = x0 + w;
  const y1 = y0 + h;
  return {
    ...how, grid, x0, x1, y0, y1, w, h,
    rect: s.rect,
    px: s.px,
    put(x, y, packed) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) data[(y - y0) * w + x - x0] = packed;
    },
    // a painted picture, its top left at x, y; light: { color, amount } falls on it
    stamp(p, x, y, { flip = false, light = null } = {}) {
      if (!p) return;
      x = Math.round(x);
      y = Math.round(y);
      const own = how.night && p.asleep ? p.asleep() : p;
      const image = light && light.amount > 0.03 ? lit(own, light) : own;
      const from = Math.max(x, x0);
      const to = Math.min(x + p.w, x1);
      for (let yy = Math.max(y, y0); yy < Math.min(y + p.h, y1); yy += 1) for (let xx = from; xx < to; xx += 1) {
        const value = image.data[(yy - y) * p.w + (flip ? p.w - 1 - (xx - x) : xx - x)];
        const alpha = value >>> 24;
        if (alpha === 255) data[(yy - y0) * w + xx - x0] = value;
        else if (alpha) grid.px(xx - x0, yy - y0, hexOf(value));
      }
    },
  };
}

// Pictures that come back again and again are painted once.
const album = new Map();
function kept(key, paint) {
  let p = album.get(key);
  if (!p) {
    if (album.size > 700) album.clear();
    p = paint();
    album.set(key, p);
  }
  return p;
}
export const stamp = (key, w, h, paint) => kept(key, () => {
  const p = picture(w, h);
  p.name = key;
  paint(p);
  return p;
});
// The same picture under another sky. What shines by itself (p.shines: a list of packed colours) stays as it is.
let numbered = 0;
function lit(p, { color, amount }) {
  const step = Math.round(clamp(amount) * 10);
  p.number ??= numbered += 1;
  return kept(`lit:${p.number}:${color}:${step}`, () => {
    const q = gridSurface(p.w, p.h);
    const night = P(color);
    for (let i = 0; i < p.data.length; i += 1) {
      const value = p.data[i];
      q.data[i] = value >>> 24 && !p.shines?.has(value) ? ((blend(value, night, step / 10) & 0xffffff) | (value & 0xff000000)) >>> 0 : value;
    }
    return q;
  });
}
const shining = (p, ...colors) => Object.assign(p, { shines: new Set(colors.map(P)) });

// What stands in the towns, as the towns' own painters draw it: one look of a tree, a lamp, a sight, a house.
const GLOWS = ["#ffe07a", "#fff1a8", "#ffcf4d", "#ffd873", "#ff5fa2", "#6ff0dc", "#a77bff", "#ffb54d"];
function prop(kind, place, variant = 0) {
  return kept(`prop:${kind}:${place}:${variant}`, () => {
    const d = propDrawable({ kind, x: 0, y: 0, variant, seed: 0 }, { biome: place }, 0);
    const p = gridSurface(d.w, d.h);
    d.paint(p);
    return shining(p, ...GLOWS);
  });
}
function house(kind, place, w, h, seed = 1, floors = Math.max(1, Math.round(h / 30))) {
  return kept(`house:${kind}:${place}:${w}x${h}:${seed}`, () => {
    const d = buildingDrawable({ id: `way-${kind}-${seed}`, kind, x: 0, y: 0, w, h, floors, variant: seed, seed }, { biome: place }, 0);
    const p = gridSurface(d.w, d.h);
    d.paint(p);
    p.asleep = () => kept(`asleep:${kind}:${place}:${w}x${h}:${seed}`, () => shining(byNight(p, place, seed), ...GLOWS));
    return shining(p, ...GLOWS);
  });
}
// A house at night: half of its windows are dark, the others warm.
const PANES = Object.fromEntries(Object.entries(BIOMES).map(([place, { glass }]) => [place, P(glass)]));
function byNight(p, place, seed) {
  const q = gridSurface(p.w, p.h);
  q.data.set(p.data);
  const [pane, on, off] = [PANES[place], P(place === "harbor" ? "#ffd98a" : BIOMES[place].glass), P(place === "neon" ? "#2c2658" : "#5c6a8c")];
  for (let i = 0; i < p.data.length; i += 1) {
    if (q.data[i] !== pane || (i && p.data[i - 1] === pane) || (i >= p.w && p.data[i - p.w] === pane)) continue;
    // the pane from its upper left corner
    let [w, h] = [1, 1];
    while (p.data[i + w] === pane) w += 1;
    while (p.data[i + h * p.w] === pane) h += 1;
    const color = noise(i % p.w, Math.floor(i / p.w), seed + 40) < (place === "neon" ? 0.7 : 0.55) ? on : off;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (p.data[i + y * p.w + x] === pane) q.data[i + y * p.w + x] = color;
  }
  return q;
}

// Slots along the way: one thing about every `every` px, always the same ones. reach: how far a thing sticks out.
function along(b, every, seed, reach, paint) {
  for (let i = Math.floor((b.x0 - reach) / every) - 1; i <= Math.ceil((b.x1 + reach) / every); i += 1) paint(Math.round((i + 0.1 + noise(i, seed, 1) * 0.8) * every), noise(i, seed, 2), i, noise(i, seed, 3));
}
// The same from top to bottom, for the ways that go up.
function upward(b, every, seed, reach, paint) {
  for (let i = Math.floor((b.y0 - reach) / every) - 1; i <= Math.ceil((b.y1 + reach) / every); i += 1) paint(Math.round((i + 0.1 + noise(i, seed, 1) * 0.8) * every), noise(i, seed, 2), i, noise(i, seed, 3));
}

const wave = (x, seed, long) => 0.5 + 0.5 * Math.sin(x / long + seed * 7.1) * Math.cos(x / (long * 2.3) + seed * 3.7);
// Straight slopes between peaks.
const peaks = (x, seed, long) => {
  const i = Math.floor(x / long);
  const [a, b] = [noise(i, seed, 5), noise(i + 1, seed, 5)];
  const k = x / long - i;
  return 0.2 + 0.8 * (i & 1 ? a * (1 - k) + 0.08 * k : 0.08 * (1 - k) + b * k);
};

// A sky of flat bands that melt into each other in dots.
function bands(g, stops, to = g.h, from = 0) {
  const parts = stops.length - 1;
  const packed = stops.map(P);
  for (let y = from; y < to; y += 1) {
    const at = ((y - from) / Math.max(1, to - from - 1)) * parts;
    const i = Math.min(parts - 1, Math.floor(at));
    const k = clamp((at - i - 0.25) / 0.5) * 16;
    for (let x = 0; x < g.w; x += 1) g.data[y * g.w + x] = k > BAYER[((y & 3) << 2) | (x & 3)] + 0.5 ? packed[i + 1] : packed[i];
  }
}
// The sky of a scene, unless it's painted by the hour.
const heaven = (b, stops, to) => b.clear || bands(b.grid, stops, to);
function starfield(g, many, seed, { colors = ["#ffffff", "#8d93b8", "#4a4f78"], to = g.h } = {}) {
  for (let i = 0; i < many; i += 1) {
    const [x, y, n] = [Math.floor(noise(i, seed, 7) * g.w), Math.floor(noise(i, seed, 8) * to), noise(i, seed, 9)];
    g.px(x, y, n > 0.88 ? colors[0] : n > 0.5 ? colors[1] : colors[2]);
    if (n > 0.965) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.px(x + dx, y + dy, withAlpha(colors[1], 0.7));
  }
}

function blob(s, cx, cy, rx, ry, color, low = ry) {
  for (let y = -Math.ceil(ry); y <= low; y += 1) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2));
    if (half > 0.2) s.rect(Math.round(cx - half), Math.round(cy + y), Math.max(1, Math.round(half * 2)), 1, color);
  }
}
function cloud(s, x, y, r, light, dark, seed = 1) {
  const puffsOf = [[0, 0, 1, 0.3], [-0.42, -0.2, 0.44, 0.36], [0.05, -0.36, 0.5, 0.42], [0.45, -0.14, 0.38, 0.3]].slice(0, 3 + (seed & 1));
  for (const [dx, dy, rx, ry] of puffsOf) blob(s, x + dx * r, y + dy * r, rx * r, ry * r, dark);
  for (const [dx, dy, rx, ry] of puffsOf) blob(s, x + dx * r - 1, y + dy * r - Math.max(1, r * 0.1), rx * r * 0.94, ry * r * 0.86, light);
}

// ---------------------------------------------------------------- land

/** One line of hills, trees or roofs: solid from its top edge down to `low`. shape(x) 0–1; tones and rim: fade() along the way. */
function ridge(b, k, { base, high, shape, tones, rim = null, low = b.y1 }) {
  const end = Math.min(b.y1, low);
  for (let x = b.x0; x < b.x1; x += 1) {
    const top = Math.round(base - high * shape(x));
    const at = k(x);
    for (let y = Math.max(b.y0, top); y < end; y += 1) b.put(x, y, toned(tones, at, x, y));
    if (rim) b.put(x, top, toned(rim, at, x, top));
  }
}
/** Ground with grain: tones = [base, alt, dark, light], each a fade(). top: a number or top(x). */
function soil(b, k, { top, low = b.y1, tones, seed = 1, grain = 1, rim = true }) {
  const [base, alt, dark, light] = tones;
  for (let x = b.x0; x < b.x1; x += 1) {
    const at = k(x);
    const from = Math.round(typeof top === "function" ? top(x) : top);
    for (let y = Math.max(b.y0, from); y < Math.min(b.y1, low); y += 1) {
      const n = noise(x >> 2, (y + (x % 3)) >> 1, seed);
      b.put(x, y, toned(rim && y === from ? light : n > 1 - 0.1 * grain ? alt : n < 0.03 * grain ? dark : base, at, x, y));
    }
  }
}
const groundOf = (...stops) => [0, 1, 2, 3].map((i) => fade(...stops.map(([k, place, part = "ground"]) => [k, Array.isArray(place) ? place[i] : BIOMES[place][part][i]])));

/** The road itself: rt its top edge. tones: [surface, grain, edge, line]. */
export const ROAD = 64; // four lanes, two each way
function roadway(b, k, rt, [a, grain, edge, line], { seed = 9, wet = 0 } = {}) {
  for (let x = b.x0; x < b.x1; x += 1) {
    const at = k(x);
    for (let y = rt; y < rt + ROAD; y += 1) {
      const n = noise(x >> 2, y, seed);
      b.put(x, y, toned(n > 0.88 ? grain : a, at, x, y));
    }
    b.put(x, rt - 1, toned(edge, at, x, 1));
    b.put(x, rt + ROAD, toned(edge, at, x, 1));
    b.put(x, rt + ROAD - 1, toned(grain, at, x, 1));
    for (const y of [31, 33]) b.put(x, rt + y, toned(line, at, x, 1));
    if (((x % 34) + 34) % 34 < 15) for (const y of [16, 48]) b.put(x, rt + y, toned(line, at, x, 1));
    if (wet && at > wet) for (let y = rt + 3; y < rt + ROAD - 2; y += 2) {
      const glow = noise(x >> 3, 5, 3);
      if (noise(x >> 1, y >> 3, 14) > 0.72 && glow > 0.45) b.px(x, y, withAlpha(NEONS[Math.floor(glow * 40) % 4], 0.2 * between(at, wet, 1)));
    }
  }
}
const NEONS = ["#ff5fa2", "#6ff0dc", "#a77bff", "#ffb02e"];

// Towers against the sky with some of their windows lit, thicker towards the city. big: how many px at most; density(k) 0–1.
function skyline(b, k, { base, wide, big, seed, tones, windows, density, signs = false, u }) {
  along(b, wide, seed, wide * 2, (x, n, i, m) => {
    const at = k(x);
    const d = density(at);
    if (m > d * 1.3 + 0.05) return;
    const w = Math.round(wide * (0.6 + n * 0.75));
    const h = Math.round(big * (0.25 + 0.75 * noise(i, seed, 6)) * (0.35 + 0.65 * d));
    const color = tones.at(at);
    const top = base - h;
    b.rect(x, top, w, h + 4, color);
    b.rect(x, top, 1, h, mix(color, "#c9a4ff", 0.18));
    if (i & 1) b.rect(x + 2, top - Math.round(3 * u), Math.max(2, w >> 1), Math.round(3 * u), color);
    if (noise(i, seed, 12) > 0.55) {
      b.rect(x + (w >> 1), top - Math.round(9 * u), 1, Math.round(9 * u), color);
      if (at > 0.4) b.px(x + (w >> 1), top - Math.round(9 * u), "#ff5a6a");
    }
    const share = 0.3 + 0.12 * between(at, 0.6, 1);
    for (let wy = top + 3; wy < base - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
      const lamp = noise(wx, wy, seed);
      if (lamp < share * between(at, 0.32, 0.6)) b.rect(wx, wy, 1, 2, lamp < 0.02 ? "#ff5fa2" : lamp < 0.05 ? "#6ff0dc" : windows.at(at));
    }
    if (signs && at > 0.62 && noise(i, seed, 13) > 0.5) {
      const c = NEONS[Math.abs(i) % 4];
      const sh = Math.round((7 + n * 5) * u);
      const sx = x + w - Math.round(3 * u);
      b.rect(sx - 1, top + Math.round(4 * u) - 1, Math.round(2 * u) + 2, sh + 2, withAlpha(c, 0.25));
      b.rect(sx, top + Math.round(4 * u), Math.round(2 * u), sh, c);
      for (let q = 2; q < sh - 1; q += 3) b.rect(sx + 1, top + Math.round(4 * u) + q, Math.max(1, Math.round(2 * u) - 2), 1, mix(c, "#ffffff", 0.6));
    }
  });
}

// Small trees of the middle distance, without an outline. kind: round · poplar · pine.
function farTree(b, x, y, size, [trunk, dark, light], kind = "round") {
  if (kind === "pine") {
    for (let q = 0; q < size; q += 1) {
      const half = Math.round(((q % (size / 3)) / (size / 3) + q / size) * size * 0.16);
      b.rect(x - half, y - size + q, half * 2 + 1, 1, q % (size / 3) < size / 9 ? light : dark);
    }
    return b.rect(x, y, 1, 2, trunk);
  }
  const r = kind === "poplar" ? [size * 0.16, size * 0.42] : [size * 0.34, size * 0.32];
  b.rect(x, Math.round(y - size * 0.4), Math.max(1, Math.round(size / 9)), Math.round(size * 0.4), trunk);
  blob(b, x + 0.5, y - size + r[1], r[0], r[1], dark);
  blob(b, x - r[0] * 0.25, y - size + r[1] * 0.8, r[0] * 0.6, r[1] * 0.6, light);
}

// ================================================================ the ways
//
// SCENERY[route](env) → { moods: [at…], skyDepth, skyHigh, sky(b, m), glide? (how long it takes to get going and to stop) or pace?(k, dir), pose? (where a still picture is taken),
// strips: [{ name, depth, y, h, paint(b, k, m), mood?, front?, top?(i), lift?(c, age), shift?(c), far? and at?(c) }] }
// env: { w, h, u (how big far things are), D (px the nearest layer travels) … }. b: a brush. k(x): how far along the way
// one is when x is in the middle of the screen; what stands there depends on it. m: the hour, one of the moods: a sky, and
// every layer with `mood`, melts from one mood into the next, so a slow layer doesn't show day and night side by side.
// depth: a layer's speed, 1 is the ground one travels on. front: it passes before the travellers. axis "y": the way goes
// up or down (k(y)); up: its first end is at the bottom.

export const SCENERY = {};

// ---------------------------------------------------------------- the highway: from the meadows into the night city

const farmland = groundOf([0, "meadow"], [0.38, "meadow"], [0.56, ["#4c5a48", "#53624c", "#414c44", "#6c7c5c"]], [0.72, "neon"], [1, "neon"]);
SCENERY.highway = ({ w, gy, rt, h, u }) => {
  const dusk = (k) => ({ color: "#1d1240", amount: 0.62 * between(k, 0.3, 0.66) });
  const far = { hills: fade([0, "#9cc9b2"], [0.25, "#a9bfa6"], [0.45, "#8a6f94"], [0.65, "#3b2560"], [1, "#24174a"]), rim: fade([0, "#b4d8bf"], [0.3, "#d8c39c"], [0.5, "#b07aa0"], [0.7, "#4d3178"], [1, "#2f1d5a"]) };
  const near = fade([0, "#7fb56f"], [0.28, "#8aa65f"], [0.46, "#5d5a6c"], [0.64, "#2a1f4c"], [1, "#1c1238"]);
  const nearRim = fade([0, "#9bcb82"], [0.3, "#c0b36c"], [0.5, "#80688a"], [0.7, "#3a2a66"], [1, "#2c1d54"]);
  const tone = fade([0, "#ffffff"], [0.3, "#fff0cc"], [0.48, "#f0a08c"], [0.66, "#4d2f70"], [1, "#2c1a50"]);
  const under = fade([0, "#d3e9f2"], [0.3, "#efc9a0"], [0.48, "#a4648c"], [0.66, "#371f58"], [1, "#201240"]);
  const [plain, shaded] = [fade([0, "#ffffff"], [0.46, "#f0ecf4"], [0.66, "#4d2f70"], [1, "#2c1a50"]), fade([0, "#d3e9f2"], [0.46, "#c4c0dc"], [0.66, "#371f58"], [1, "#201240"])]; // by the hour
  const heavens = { 0: ["#6db7e6", "#97d2f1", "#c9ebf4", "#eef7e6"], 0.28: ["#5f9fd0", "#a8c4d8", "#f4d7a0", "#fbe9b8"], 0.46: ["#3a3a78", "#7d4f8f", "#dc7a86", "#f9bd7c"], 0.66: ["#0b0920", "#1b1140", "#3a1c5e", "#7a2f7c"], 0.86: ["#0b0920", "#1b1140", "#3a1c5e", "#7a2f7c"] };
  return {
    moods: [0, 0.28, 0.46, 0.66, 0.86], pose: 0.32,
    suns: [[0.4, "meadow"], [0.64, "neon"]], day: () => heavens[0],
    skyDepth: 0.06, skyHigh: gy + 8,
    sky(b, m) {
      heaven(b, heavens[m]);
      if (m > 0.4 && !b.clear) starfield(b.grid, (b.w * (m > 0.6 ? 1 : 0.2)) / 4, 4, { to: gy * (m > 0.6 ? 0.7 : 0.35) });
      if (m === 0.46 && !b.clear) blob(b, w * 0.42, gy - 12 * u, 11 * u, 11 * u, "#ffe6a8");
      along(b, 62 * u, 3, 30 * u, (x, n, i) => cloud(b, x, gy * (0.14 + n * 0.34), (8 + n * 8) * u, (b.clear ? plain : tone).at(m), (b.clear ? shaded : under).at(m), i));
      ridge(b, () => m, { base: gy, high: 30 * u, shape: (x) => 0.25 + 0.75 * wave(x, 1, 21 * u), tones: far.hills, rim: far.rim });
      skyline(b, () => m + 0.08, { base: gy + 6, wide: 11 * u, big: 66 * u, seed: 21, tones: fade([0.3, "#8a7590"], [0.5, "#6a3f74"], [0.7, "#2e1c56"], [1, "#241548"]), windows: fade([0.3, "#d6b48a"], [0.7, "#8a6f4c"]), density: (at) => between(at, 0.3, 0.86), u });
    },
    strips: [
      {
        name: "mid", depth: 0.24, y: 0, h: rt, mood: true,
        paint(b, k, m) {
          ridge(b, () => m, { base: gy + 7 * u, high: 17 * u, shape: (x) => 0.3 + 0.7 * wave(x, 4, 24 * u), tones: near, rim: nearRim });
          // fields on the slopes: rows that run away from the road
          along(b, 74 * u, 8, 60 * u, (x, n, i) => {
            const at = k(x);
            if (at > 0.5) return;
            const wide = Math.round((26 + n * 22) * u);
            const [a, c] = [["#d9b64e", "#c4a03f"], ["#8a6a3c", "#7a5c33"], ["#a9c25a", "#94ae4c"]][Math.abs(i) % 3].map((color) => mix(color, dusk(m).color, dusk(m).amount * 0.8));
            for (let q = 0; q < 6 * u; q += 1) for (let p = Math.round(q * 0.9); p < wide - q * 0.5; p += 1) b.px(x + p, gy + 5 * u - q * 0.8, (p + q) % 4 < 2 ? a : c);
          });
          along(b, 13 * u, 6, 12 * u, (x, n, i, m) => {
            const at = k(x);
            if (m < between(at, 0.35, 0.62) * 1.1) return;
            const shade = dusk(m);
            const tones = (n > 0.5 ? ["#6b4a30", "#4f8f43", "#69a854"] : ["#6b4a30", "#5b9c48", "#79b45e"]).map((color) => mix(color, shade.color, shade.amount));
            farTree(b, x, gy + (4 + n * 5) * u, (8 + n * 6) * u, tones, i % 4 === 0 ? "poplar" : "round");
          });
          // farms with red roofs, a church on its hill, a windmill
          along(b, 88 * u, 12, 30 * u, (x, n, i) => {
            const at = k(x);
            if (at > 0.52) return;
            const shade = (color) => mix(color, dusk(m).color, dusk(m).amount * 0.9);
            const y = Math.round(gy + 5 * u);
            const [hw, hh] = [Math.round((9 + n * 4) * u), Math.round(6 * u)];
            if (i % 3 === 1) {
              b.rect(x, y - hh, hw, hh, shade("#f0e2c4"));
              b.rect(x - 5 * u, y - 13 * u, 5 * u, 13 * u, shade("#fff4dc"));
              for (let q = 0; q < 8 * u; q += 1) b.rect(x - 5 * u + (q * 2.5) / 8, y - 13 * u - q, Math.max(1, 5 * u - (q * 5) / 8), 1, shade("#8f3524"));
              for (let q = 0; q < 4 * u; q += 1) b.rect(x - 1, y - hh - q, hw - q, 1, shade("#b5482f"));
              b.rect(x - 3 * u, y - 10 * u, u, 2 * u, shade("#6b4226"));
            } else {
              b.rect(x, y - hh, hw, hh, shade("#f0e2c4"));
              b.rect(x + hw, y - hh, 4 * u, hh, shade("#d9c7a2"));
              for (let q = 0; q < 5 * u; q += 1) b.rect(x - 1 + q * 0.5, y - hh - q, hw + 4 * u + 2 - q, 1, shade(q < 1 ? "#8f3524" : "#c2543a"));
              for (const q of [2, 6]) b.rect(x + q * u, y - 4 * u, 2 * u, 2 * u, b.night ? (noise(i, q, 41) < 0.6 ? "#ffe07a" : shade("#5c6a8c")) : m > 0.27 ? "#ffe07a" : shade("#7a90a0"));
            }
          });
          if (b.x0 < w + 60 * u) windmill(b, Math.round(66 * u + w * 0.42), gy + 4 * u, u);
          skyline(b, k, { base: gy + 9 * u, wide: 15 * u, big: 62 * u, seed: 33, tones: fade([0.35, "#5a4a70"], [0.6, "#231742"], [1, "#1a1036"]), windows: fade([0.35, "#ffd98a"], [1, "#ffe07a"]), density: (at) => between(at, 0.42, 0.86), signs: true, u });
        },
      },
      {
        name: "near", depth: 0.66, y: 0, h: rt + 2, mood: true,
        paint(b, k, m) {
          const top = Math.round(gy + 9 * u);
          soil(b, (x) => k(x) * 0.5 + m * 0.5, { top, tones: farmland, seed: 7 });
          // what stands back from the road: farms, then sheds and shops, then the city's first streets
          along(b, 116, 41, 130, (x, n, i) => {
            const at = k(x + 40);
            const y = top + 10;
            const light = dusk(m);
            if (at < 0.4) {
              if (i % 3 === 0) b.stamp(house("farm", "meadow", 76, 62, 3 + (Math.abs(i) % 4)), x, y - 62, { light });
              else if (i % 3 === 1) b.stamp(house("house", "meadow", 48, 54, 2 + (Math.abs(i) % 5)), x + 14, y - 54, { light });
            } else if (at < 0.6) {
              const [kind, bw, bh] = [["hall", 100, 70], ["shop", 64, 58], ["house", 48, 56]][Math.abs(i) % 3];
              b.stamp(house(kind, "neon", bw, bh, 2 + (Math.abs(i) % 5)), x, y - bh, { light: { color: "#8a5f86", amount: 0.3 * between(0.7 - m, 0, 0.3) } });
            } else {
              const [kind, bw, bh] = [["tower", 56, 130], ["block", 80, 112], ["shop", 72, 60], ["tower", 60, 112], ["block", 72, 100]][Math.abs(i) % 5];
              b.stamp(house(kind, "neon", bw, bh, 1 + (Math.abs(i) % 6)), x, y - bh);
            }
          });
          along(b, 31, 42, 60, (x, n, i, m) => {
            const at = k(x + 12);
            const y = top + 12 + Math.round(m * Math.max(2, rt - top - 18));
            if (at < 0.5) b.stamp(prop(n > 0.68 ? "bigtree" : n > 0.2 ? "tree" : "bush", "meadow", Math.abs(i) % 4), x, y - (n > 0.68 ? 56 : n > 0.2 ? 40 : 16), { light: dusk(m) });
            else if (at > 0.6 && n > 0.5) b.stamp(prop(n > 0.8 ? "tree" : "bush", "neon", Math.abs(i) % 3), x, y - (n > 0.8 ? 40 : 16));
          });
          along(b, 260, 44, 80, (x, n, i) => {
            if (k(x + 30) > 0.46) b.stamp(prop("billboard", "neon", Math.abs(i) % 3), x, rt - 60);
          });
        },
      },
      {
        name: "road", depth: 1, y: rt - 26, h: h - rt + 26,
        paint(b, k) {
          const y0 = 26; // the road's top edge in this layer
          soil(b, k, { top: y0 - 8, low: y0, tones: farmland, seed: 17, rim: false });
          soil(b, k, { top: y0 + ROAD + 1, tones: farmland, seed: 18 });
          roadway(b, k, y0, [fade([0.3, "#b9a184"], [0.42, "#6d6468"], [0.6, "#2b2b36"]), fade([0.3, "#ab9376"], [0.42, "#625a60"], [0.6, "#33334a"]), fade([0.3, "#7d6850"], [0.5, "#4a4458"], [0.7, "#6b6390"]), fade([0.24, "#8f7a60"], [0.4, "#c9bfb0"], [0.7, "#8d84b8"])], { wet: 0.6 });
          along(b, 9, 51, 12, (x, n, i) => {
            const at = k(x);
            const y = i & 1 ? y0 + ROAD + 4 + Math.floor(n * Math.max(1, b.h - y0 - ROAD - 8)) : y0 - 3 - Math.floor(n * 4);
            if (at < 0.5) {
              const [c, tip] = ["#3f7a30", "#8cc665"].map((color) => mix(color, dusk(at).color, dusk(at).amount));
              for (const [dx, dy] of [[0, 0], [0, -1], [2, 0], [2, -1], [1, 0]]) b.px(x + dx, y + dy, dy ? tip : c);
              if (n > 0.66) b.px(x + 1, y - 2, ["#ffffff", "#f2c53d", "#e2609a"][Math.abs(i) % 3]);
            } else if (n > 0.7) b.rect(x, y, 2, 1, "#4a4270");
          });
          // the fence along the pasture, then the lamps of the city
          along(b, 142, 54, 90, (x, n, i) => {
            const at = k(x);
            if (at > 0.44) b.stamp(prop("lamp", "neon", Math.abs(i) % 2), x, y0 - 30);
            else if (n > 0.35) for (let q = 0; q < 5; q += 1) b.stamp(prop("fence", "meadow", 0), x + q * 16, y0 - 17, { light: dusk(at) });
          });
        },
      },
    ],
  };
};
function windmill(b, x, y, u) {
  for (let q = 0; q < 15 * u; q += 1) b.rect(Math.round(x - (2 + q / (6 * u)) * u), Math.round(y - 15 * u + q), Math.round((4 + q / (3 * u)) * u), 1, q % 5 === 4 ? "#d9c7a2" : "#f4e8cc");
  blob(b, x, y - 15 * u, 2.6 * u, 2.4 * u, "#b5482f", 0);
  for (const a of [0.5, 2.07, 3.64, 5.21]) for (let q = 2; q < 11 * u; q += 1) b.rect(Math.round(x + Math.cos(a) * q), Math.round(y - 15.5 * u + Math.sin(a) * q), Math.max(1, Math.round(u * (q > 3 * u ? 1.5 : 0.7))), Math.max(1, Math.round(u * 0.8)), "#8a5a30");
  b.rect(x - u, Math.round(y - 4 * u), 2 * u, 4 * u, "#6b4226");
}

// ---------------------------------------------------------------- the desert road: from the foundries through a dry plain into the dunes

const dryland = groundOf([0, "rust"], [0.24, "rust"], [0.48, ["#a87444", "#9c693c", "#86572f", "#bd8a56"]], [0.72, "sand"], [1, "sand"]);
SCENERY["desert-road"] = ({ w, h, gy, rt, u }) => {
  const smoke = (k) => ({ color: "#5e2c14", amount: 0.34 * (1 - between(k, 0.1, 0.55)) });
  const heavens = { 0: ["#2c140b", "#5e2c14", "#a2541f", "#e59a45"], 0.3: ["#7a3f22", "#c0682e", "#e89a4c", "#f7c97e"], 0.54: ["#d9763c", "#eda052", "#f8c878", "#fde3aa"], 0.78: ["#e98a4e", "#f3ad62", "#f9d08a", "#fdecc0"] };
  return {
    moods: [0, 0.3, 0.54, 0.78], pose: 0.34,
    suns: [[0.2, "rust"], [0.76, "sand"]], day: (m) => heavens[m], noon: () => 0.4,
    skyDepth: 0.06, skyHigh: Math.ceil(gy + 9 * u),
    sky(b, m) {
          const k = () => m;
          heaven(b, heavens[m]);
          if (!b.clear) for (const [r, color] of [[9, "#fff0c4"], [7, "#fffbe6"]].slice(m > 0.4 ? 0 : 1)) blob(b, w * 0.44, gy * 0.42, r * u, r * u, m < 0.2 ? "#f7c46a" : m < 0.4 ? "#ffe2a0" : color);
          along(b, 40 * u, 7, 30 * u, (x, n, i) => {
            if (m < 0.5) cloud(b, x, gy * (0.12 + n * 0.3), (10 + n * 9) * u * (1 - m), mix("#6d3a20", "#d98a4a", m * 1.6), mix("#4a2413", "#b86c38", m * 1.6), i);
          });
          ridge(b, k, { base: gy, high: 20 * u, shape: (x) => 0.35 + 0.65 * wave(x, 3, 20 * u), tones: fade([0, "#7c431f"], [0.4, "#b8703c"], [0.7, "#e2a869"], [1, "#e6b074"]), rim: fade([0, "#8f5228"], [0.4, "#cc8650"], [0.7, "#f2c48c"]) });
          // flat-topped mountains in the middle of the way
          along(b, 70 * u, 31, 60 * u, (x, n) => {
            const at = k(x);
            const there = between(at, 0.18, 0.4) * (1 - between(at, 0.66, 0.85));
            if (there < 0.1) return;
            const [mw, mh] = [Math.round((22 + n * 26) * u), Math.round((14 + n * 18) * u * there)];
            const [face, side, line] = [mix("#a4552e", "#cf8a52", at), mix("#7c3d20", "#b06c3c", at), mix("#c06f3e", "#e0a066", at)];
            for (let q = 0; q < mh; q += 1) {
              const out = Math.round((q / mh) ** 2 * 6 * u);
              b.rect(x - out, gy - mh + q, mw + out * 2, 1, q === 0 ? line : Math.floor(q / (3 * u)) % 3 === 2 ? side : face);
              b.rect(x + mw - Math.round(6 * u) + out, gy - mh + q, Math.round(6 * u), 1, side);
            }
          });
          chimneys(b, k, gy + 4, u, true);
          if (m > 0.5) for (const [at, size] of [[0.62, 28], [0.74, 18], [0.55, 12]]) pyramid(b, Math.round(at * b.w), gy, size * u, m > 0.7 ? 1 : 0.55);
    },
    strips: [
      {
        name: "mid", depth: 0.26, y: 0, h: rt, mood: true,
        paint(b, k, m) {
          ridge(b, () => m, { base: gy + 7 * u, high: 13 * u, shape: (x) => 0.25 + 0.75 * wave(x, 5, 26 * u), tones: fade([0, "#5a2f18"], [0.4, "#a4683a"], [0.7, "#dcae68"], [1, "#e0b46e"]), rim: fade([0, "#7a4526"], [0.4, "#bd8250"], [0.7, "#f4d294"]) });
          chimneys(b, k, gy + 9 * u, u * 1.35, false);
          along(b, 52 * u, 14, 40 * u, (x, n, i, m) => {
            const at = k(x);
            const y = Math.round(gy + (4 + m * 4) * u);
            if (at < 0.3) sawtooth(b, x, y, n, u, i);
            else if (at < 0.62) {
              if (i % 2) pylon(b, x, y, u, mix("#4a2a1a", "#8a5a38", at)); // the old line, going nowhere
              else farRock(b, x, y, (5 + n * 6) * u, ["#8a5232", "#a86a42", "#c4875a"]);
            } else if (at < 0.86) farRock(b, x, y, (3 + n * 4) * u, ["#b08048", "#cf9c5e", "#e6bd80"]);
            else domeHouse(b, x, y, n, i, u);
          });
        },
      },
      {
        name: "near", depth: 0.66, y: 0, h: rt + 2, mood: true,
        paint(b, k, m) {
          const top = Math.round(gy + 9 * u);
          soil(b, (x) => k(x) * 0.5 + m * 0.5, { top: (x) => top + Math.round(3 * Math.sin(x / 37) * between(k(x), 0.4, 0.8)), tones: dryland, seed: 7 });
          along(b, 132, 41, 140, (x, n, i) => {
            const at = k(x + 40);
            const place = at < 0.3 ? "rust" : at > 0.8 ? "sand" : null;
            if (!place) return;
            const [kind, bw, bh] = [place === "rust" ? ["hall", 104, 76] : ["house", 44, 52], ["house", 52, 56], ["shop", 64, 60]][Math.abs(i) % 3];
            b.stamp(house(kind, place, bw, bh, 2 + (Math.abs(i) % 5)), x, top + 10 - bh);
          });
          along(b, 38, 42, 60, (x, n, i, m) => {
            const at = k(x + 12);
            const y = top + 12 + Math.round(m * Math.max(2, rt - top - 18));
            const q = Math.abs(i) % 4;
            if (at < 0.34) b.stamp(prop(["barrel", "crates", "tree", "rock"][q], "rust", q), x, y - [16, 32, 40, 16][q]);
            else if (at < 0.6) n > 0.4 && b.stamp(n > 0.72 ? deadTree(q % 3) : prop("rock", "sand", q), x, y - (n > 0.72 ? 40 : 16), { light: smoke(m) });
            else {
              const kind = n > 0.7 && at > 0.72 ? "bigtree" : n > 0.45 ? "tree" : n > 0.2 ? "bush" : "rock";
              b.stamp(prop(kind, "sand", q), x, y - { bigtree: 56, tree: 40, bush: 16, rock: 16 }[kind]);
            }
          });
          along(b, 330, 46, 160, (x) => {
            const at = k(x + 60);
            if (at > 0.52 && at < 0.84) b.stamp(caravan(), x, Math.round(top + (rt - top) * 0.62) - 32);
          });
        },
      },
      {
        name: "road", depth: 1, y: rt - 26, h: h - rt + 26,
        paint(b, k) {
          const y0 = 26;
          soil(b, k, { top: y0 - 8, low: y0, tones: dryland, seed: 17, rim: false });
          soil(b, k, { top: y0 + ROAD + 1, tones: dryland, seed: 18 });
          roadway(b, k, y0, [fade([0.1, "#3d2a1e"], [0.4, "#7a5636"], [0.7, "#c79f63"]), fade([0.1, "#47321f"], [0.4, "#6b4a2e"], [0.7, "#bb9257"]), fade([0.1, "#93602f"], [0.5, "#6a4526"], [0.8, "#8f6a3c"]), fade([0.1, "#93602f"], [0.5, "#94693e"], [0.75, "#a9814c"])]);
          // sand that has blown over the road
          along(b, 170, 57, 90, (x, n, i) => {
            if (k(x) < 0.42) return;
            const long = 40 + n * 46;
            for (let q = 0; q < 9; q += 1) for (let p = 0; p < long; p += 1) if (q < Math.sin((p / long) * Math.PI) * 9 && noise(x + p, q, 6) < 0.75) b.px(x + p + q, y0 + (i & 1 ? ROAD - 1 - q : 1 + q), q < 2 ? "#efd49a" : "#e1c07d");
          });
          along(b, 11, 51, 12, (x, n, i) => {
            const y = i & 1 ? y0 + ROAD + 4 + Math.floor(n * Math.max(1, b.h - y0 - ROAD - 8)) : y0 - 3 - Math.floor(n * 4);
            if (k(x) < 0.4) b.rect(x, y, n > 0.6 ? 4 : 2, 1, n > 0.75 ? "#8b919b" : "#a8501e");
            else if (n > 0.55) for (let q = 0; q < 7; q += 1) b.px(x + q, y + Math.round(Math.sin(q)), "#c9a160");
            else b.px(x, y, "#c9a160"), b.px(x + 1, y, "#efd49a");
          });
          along(b, 176, 54, 40, (x, n, i) => {
            const at = k(x);
            if (at < 0.36) b.stamp(prop("lamp", "rust", 0), x, y0 - 30);
            else if (at < 0.75) b.stamp(milestone(), x, y0 - 13);
            else b.stamp(prop("lamp", "sand", Math.abs(i) % 2), x, y0 - 30);
          });
        },
      },
    ],
  };
};
// clear: how well it's seen through the haze
function pyramid(b, x, base, size, clear = 1) {
  const [lit, line, dark, joint] = ["#eabb7c", "#dfae70", "#c98f56", "#bb8450"].map((color) => mix("#f0c080", color, clear));
  for (let q = 0; q < size; q += 1) {
    b.rect(x - q, base - size + q, q, 1, q % 5 === 4 ? line : lit);
    b.rect(x, base - size + q, q, 1, q % 5 === 4 ? joint : dark);
  }
}
function pylon(b, x, y, u, color) {
  for (let q = 0; q < 22 * u; q += 1) {
    const half = (q / (22 * u)) * 3 * u + 0.6;
    b.rect(x - half, y - 22 * u + q, 1, 1, color);
    b.rect(x + half, y - 22 * u + q, 1, 1, color);
    if (q % Math.round(4 * u) === 0) b.rect(x - half, y - 22 * u + q, half * 2, 1, color);
  }
  b.rect(x - 5 * u, y - 19 * u, 10 * u, Math.max(1, u * 0.7), color);
}
// A shed with a saw-tooth roof, its windows lit; a house of the bazaar.
function sawtooth(b, x, y, n, u, i) {
  const [w, h] = [Math.round((17 + n * 9) * u), Math.round((8 + n * 3) * u)];
  b.rect(x, y - h, w, h + 3, "#4a2614");
  for (let q = 0; q < w - 2; q += Math.round(5 * u)) for (let r = 0; r < 4 * u; r += 1) b.rect(x + q, y - h - r, Math.max(1, Math.round(5 * u - r * 1.25)), 1, r > 3 * u ? "#8a4a22" : "#5a2f18");
  for (let q = 2 * u; q < w - 3 * u; q += 4 * u) b.rect(x + q, y - h * 0.62, 2 * u, 2 * u, noise(q, i, 3) > 0.35 ? "#ffb54d" : "#7c431f");
}
function domeHouse(b, x, y, n, i, u) {
  const [w, h] = [Math.round((7 + n * 6) * u), Math.round((6 + n * 9) * u)];
  b.rect(x, y - h, w, h + 3, "#cf9355");
  b.rect(x, y - h, Math.max(1, u), h, "#e8b878");
  if (i % 2) blob(b, x + w / 2, y - h, w * 0.42, w * 0.5, i % 4 === 1 ? "#3d8fa0" : "#c2703f", 0);
  else for (let q = 0; q < w; q += 2 * u) b.rect(x + q, y - h - u, u, u, "#cf9355");
  b.rect(x + w / 2 - u / 2, y - h / 2, u, 2 * u, "#7a4a26");
}
// Chimneys with their smoke, while the foundries are near.
function chimneys(b, k, base, u, far) {
  along(b, 24 * u, 9, 30 * u, (x, n, i) => {
    const at = k(x);
    if (at > 0.32 || noise(i, 4, 4) < at * 2) return;
    const [w, h] = [Math.max(2, Math.round((3 + n * 2.4) * u)), Math.round((22 + n * 22) * u)];
    b.rect(x, base - h, w, h, far ? "#5a2d16" : "#3a1d10");
    b.rect(x, base - h, Math.max(1, Math.round(u * 0.8)), h, far ? "#7a4020" : "#6b3819");
    b.rect(x - 1, base - h, w + 2, Math.max(1, Math.round(1.6 * u)), "#56301a");
    if (i % 2) b.rect(x, base - h * 0.6, w, Math.max(1, Math.round(1.6 * u)), "#c96a30");
    for (let q = 0; q < 6; q += 1) blob(b, x + w / 2 + q * q * 1.1 * u, base - h - (3 + q * 3.2) * u, (1.6 + q * 0.95) * u, (1.2 + q * 0.7) * u, q > 2 ? "#7a4526" : "#5a3220");
  });
}
function farRock(b, x, y, size, [dark, base, light]) {
  for (let q = 0; q < size; q += 1) {
    const half = Math.round(size * (0.45 + 0.55 * (q / size)) * (1 - 0.12 * noise(q >> 1, x, 5)));
    b.rect(x - half, y - size + q, half * 2, 1, base);
    b.rect(x - half, y - size + q, Math.max(1, half * 0.5), 1, light);
    b.rect(x + half * 0.5, y - size + q, half * 0.5, 1, dark);
  }
}
const deadTree = (look) => stamp(`deadtree:${look}`, 32, 40, (p) => p.part((l) => {
  const [dark, base, light] = ramp("#7a5538");
  const branch = (x0, y0, x1, y1, thick) => (stroke(l, x0, y0, x1, y1, base, thick), thick > 1 && (stroke(l, x0 - 1, y0, x1, y1, light), stroke(l, x0 + 1, y0, x1, y1, dark)));
  branch(16, 37, 15 + look, 18, 4);
  branch(15 + look, 24, 6, 13, 2);
  branch(15 + look, 19, 23, 8, 2);
  branch(15 + look, 18, 14, 5, 2);
  branch(8, 15, 3, 14, 1);
  branch(21, 11, 28, 10, 1);
  branch(20, 12, 19, 4, 1);
  l.rect(12, 37, 9, 1, dark);
}));
const milestone = () => stamp("milestone", 12, 16, (p) => p.part((l) => {
  blob(l, 6, 6, 4, 4.4, "#e6d3ae");
  l.rect(2, 6, 8, 8, "#e6d3ae");
  l.rect(8, 5, 2, 9, "#b0936a");
  l.rect(4, 6, 4, 1, "#8a5a30");
  l.rect(4, 8, 3, 1, "#8a5a30");
}));
const camel = (load) => stamp(`camel:${load}`, 34, 32, (p) => p.part((l) => {
  const [dark, base, light] = ramp("#c08c50");
  for (const [x, far] of [[9, 1], [21, 1], [7, 0], [19, 0]]) l.rect(x, 19, 2, 11, far ? dark : base);
  ball(l, 14, 16, 9, 5, [dark, base, light]);
  ball(l, 13, 11, 4, 5, [dark, base, light]);
  poly(l, [[21, 13], [25, 16], [29, 9], [28, 4], [25, 4], [25, 9]], base);
  l.rect(27, 4, 5, 3, base);
  l.rect(27, 4, 4, 1, light);
  l.px(30, 5, OUTLINE);
  l.rect(4, 14, 1, 6, dark);
  const cloth = ["#c8402e", "#3d8fa0", "#d99a2e"][load];
  l.rect(9, 11, 9, 6, cloth);
  l.rect(9, 12, 9, 1, "#ffe2a0");
  l.rect(9, 16, 9, 1, mix(cloth, "#1c1236", 0.3));
  l.rect(8, 8, 4, 4, "#8a5a30");
  l.rect(15, 8, 4, 4, "#a87146");
}));
const caravan = () => stamp("caravan", 150, 32, (p) => {
  for (let i = 0; i < 3; i += 1) {
    blit(p, camel(i).data, 34, 32, 4 + i * 40, 0);
    if (i < 2) stroke(p, 34 + i * 40, 7, 46 + i * 40, 14, "#6b4226");
  }
  p.part((l) => {
    l.rect(130, 12, 8, 17, "#e8dcc4");
    l.rect(135, 13, 3, 16, "#c4b493");
    l.rect(131, 7, 6, 5, "#c68a5a");
    l.rect(130, 5, 8, 4, "#f4ecd8");
    l.rect(140, 9, 1, 20, "#6b4226");
  });
});

// ---------------------------------------------------------------- the sea: over the bay to the port, and on to the warm coast

// One band of water, from its crest at y0 down: lighter behind, deeper in front, with ripples as long as they are near.
function water(b, k, { crest, tones, size, seed, foam = size < 3 ? 0.12 : 0.3 }) {
  const [base, light, deep, white] = tones;
  const top = (x) => crest + Math.round((Math.sin(x / (size * 5.5) + seed) + Math.sin(x / (size * 2.9) + seed * 2.3)) * size * 0.32);
  const from = Math.floor(crest - size);
  for (let x = b.x0; x < b.x1; x += 1) {
    const at = k(x);
    const edge = top(x);
    for (let y = Math.max(b.y0, edge); y < b.y1; y += 1) {
      const down = y - edge;
      const n = noise(Math.floor((x + (y % 5) * 3) / (size * 1.6)), Math.floor(y / Math.max(1, size * 0.5)), seed);
      b.put(x, y, toned(down === 0 ? light : n > (size < 3 ? 0.93 : 0.9) - 0.07 / (1 + down / 8) ? light : n < 0.12 + Math.min(0.2, down / 160) ? deep : base, at, x, y));
    }
    if (edge < top(x - 1) + 1 && edge <= top(x + 2) && noise(x >> 2, seed, 4) < foam) b.put(x, edge, P(white.at(at)));
  }
  // crests that come towards you
  for (let row = 0; row < (b.y1 - from) / (size * 2.4); row += 1) along(b, size * 13, seed * 7 + row, size * 9, (x, n) => {
    const y = Math.round(crest + size * (1.8 + row * 2.4) + n * size);
    const long = Math.round(size * (2.6 + n * 5));
    const at = k(x);
    for (let q = 0; q < long; q += 1) {
      const up = Math.round(Math.sin((q / long) * Math.PI) * size * 0.45);
      b.rect(x + q, y - up, 1, Math.max(1, Math.round(size * 0.22)), light.at(at));
      b.rect(x + q, y - up + Math.max(1, Math.round(size * 0.22)), 1, Math.max(1, Math.round(size * 0.3)), deep.at(at));
      if (n > 0.6 && q > long * 0.3 && q < long * 0.7) b.rect(x + q, y - up - 1, 1, 1, white.at(at));
    }
  });
}

// spec: moods, heavens (one sky per mood), haze, water: [[at, [base, light, deep]], …], coast(b, m), shores(b, k), islands(b, k, m)
function seaScene({ w, h, gy, u }, spec) {
  const tones = [0, 1, 2].map((i) => fade(...spec.water.map(([at, list]) => [at, list[i]])));
  const paler = (amount) => [...tones.map((tone) => ({ ...fade(...tone.hex.map((color, n) => [n / STEPS, mix(color, spec.haze, amount)])) })), fade([0, spec.foam], [1, spec.foam])];
  const deep = h - gy;
  const bands4 = [[0, 0.1, 1.2, 0.42], [0.09, 0.3, 2, 0.2], [0.26, 0.6, 3.2, 0.06], [0.54, 1, 5, 0]]; // where it begins, its depth, how big its waves are, how pale
  return {
    moods: spec.moods, skyDepth: 0.05, skyHigh: gy + 6, glide: [0.1, 0.12],
    suns: spec.suns, day: (m) => spec.heavens[m], noon: spec.noon, beacons: spec.beacons,
    sky(b, m) {
      heaven(b, spec.heavens[m]);
      spec.coast(b, m);
    },
    strips: [
      ...bands4.map(([part, depth, size, pale], i) => ({
        name: `water${i}`, depth, y: Math.round(gy + deep * part) - 6, h: Math.round(deep * ((bands4[i + 1]?.[0] ?? 1) - part)) + 18, mood: depth < 0.5,
        lift: (c, age) => (i ? Math.sin(age * (1.7 - i * 0.2) + i * 1.9) * (0.4 + i * 0.6) : 0),
        paint(b, k, m) {
          water(b, depth < 0.5 ? () => m : k, { crest: 6, tones: paler(pale), size, seed: 3 + i });
          if (i === 1) spec.glitter?.(b, m);
        },
      })).flatMap((band, i) => (i === 1 ? [band, {
        name: "islands", depth: 0.34, y: 0, h: Math.round(gy + deep * 0.2) + 4, mood: true,
        paint: (b, k, m) => spec.islands(b, k, m, Math.round(gy + deep * 0.17), u),
      }] : i === 2 ? [band, {
        name: "shores", depth: 0.72, y: 0, h: Math.round(gy + deep * 0.62),
        paint: (b, k) => spec.shores(b, k, Math.round(gy + deep * 0.34)),
      }] : [band])),
    ],
  };
}
// An island: rock and beach below, what grows on top.
function island(b, x, y, wide, u, [rock, face, top, edge], grow) {
  for (let q = 0; q < wide; q += 1) {
    const high = Math.round((Math.sin((q / wide) * Math.PI) ** 0.7) * wide * 0.24 + noise(q >> 2, Math.round(wide), 3) * 2 * u);
    b.rect(x + q, y - high, 1, high + 1, q < wide * 0.36 ? face : rock);
    b.rect(x + q, y - high, 1, Math.max(1, Math.round(high * 0.4)), top);
  }
  b.rect(x - 2 * u, y, wide + 4 * u, Math.max(1, u), edge);
  grow?.((part) => [x + wide * part, y - Math.sin(part * Math.PI) ** 0.7 * wide * 0.24]);
}
// Where a lighthouse has its lamp: { X, y: in the px of its layer, depth, r }. Its beam goes round (journey.js).
const beaconAt = (x, y) => ({ X: x + 22, y: y - 68, depth: 0.72, r: 20 }); // the one on a breakwater
function farBeacons({ w, h, gy, u, D }) {
  const y = Math.round(gy + (h - gy) * 0.17);
  const [span, every] = [D * 0.34, 150 * u];
  const out = [];
  for (let i = 0; i * every < span + w; i += 2) {
    const x = Math.round((i + 0.1 + noise(i, 11, 1) * 0.8) * every);
    const at = clamp((x - w / 2) / span);
    if (at >= 0.16 && at <= 0.84) out.push({ X: x + (17 + noise(i, 11, 2) * 8) * u * 0.5, y: Math.round(y - (17 + noise(i, 11, 2) * 8) * u * 0.24 + 1.5 * u - 26 * u), depth: 0.34, r: Math.round(10 * u) });
  }
  return out;
}
function farLight(b, x, y, u, [white, red] = ["#f7f4ea", "#d94b3a"]) {
  const high = Math.round(24 * u);
  for (let q = 0; q < high; q += 1) {
    const half = (1.7 + (q / high) * 1.5) * u;
    b.rect(x - half, y - high + q, half * 2, 1, Math.floor(q / (5 * u)) % 2 ? red : white);
    b.rect(x + half * 0.4, y - high + q, half * 0.6, 1, mix(Math.floor(q / (5 * u)) % 2 ? red : white, "#2a2040", 0.24));
  }
  b.rect(x - 1.8 * u, y - high - 4 * u, 3.6 * u, 4 * u, "#ffe07a");
  b.rect(x - 0.5 * u, y - high - 4 * u, u, 4 * u, "#fffbe0");
  b.rect(x - 2.6 * u, y - high - 5 * u, 5.2 * u, Math.max(1, u), "#2c3e60");
  b.rect(x - 2.6 * u, y - high, 5.2 * u, Math.max(1, u * 0.7), "#2c3e60");
}
function palmFar(b, x, y, size, lean = 1) {
  for (let q = 0; q < size; q += 1) b.rect(x + Math.sin(q / size) * lean * size * 0.24, y - q, Math.max(1, size / 12), 1, q % 4 < 2 ? "#7a5230" : "#94683e");
  const [tx, ty] = [x + Math.sin(1) * lean * size * 0.24, y - size];
  for (const [dx, dy] of [[-1, 0.2], [-0.8, -0.5], [0.05, -0.8], [0.8, -0.5], [1, 0.2]]) for (let q = 0; q < size * 0.5; q += 1) {
    const f = q / (size * 0.5);
    b.rect(tx + dx * q, ty + dy * q * (1 - f) + f * f * size * 0.3, Math.max(1, size / 14), Math.max(1, (1 - f * 0.6) * size * 0.1), q % 3 ? "#4f7f3a" : "#78a24a");
  }
}

SCENERY.bay = (env) => {
  const { w, gy, u } = env;
  return seaScene(env, {
    moods: [0, 0.3, 0.66], haze: "#cfe9f0", foam: "#ffffff", suns: [[0.2, "meadow"], [0.8, "harbor"]], beacons: [...farBeacons(env), beaconAt(Math.round(env.D * 0.72 + w * 0.56) - 84, Math.round(gy + (env.h - gy) * 0.34) + 10)],
    heavens: { 0: ["#6db7e6", "#97d2f1", "#c9ebf4", "#eef7e6"], 0.3: ["#4fa0dc", "#7cc0ea", "#b4def2", "#e2f4f6"], 0.66: ["#6fb8da", "#9ed4e8", "#cbeaf0", "#f3f6e4"] },
    water: [[0, ["#4a8fc4", "#8cc4e6", "#3a78ac"]], [0.42, ["#2f7db4", "#6fb2da", "#235f92"]], [0.75, ["#1f6f8f", "#58b0c8", "#154f69"]], [1, ["#1f6f8f", "#58b0c8", "#154f69"]]],
    coast(b, m) {
      along(b, 54 * u, 5, 34 * u, (x, n, i) => cloud(b, x, gy * (0.2 + n * 0.42), (m === 0.3 ? 15 : 9) * (0.7 + n * 0.8) * u, "#ffffff", m === 0.3 ? "#bcdcec" : "#d3e9f2", i));
      if (m === 0) {
        ridge(b, () => 0, { base: gy + 1, high: 26 * u, shape: (x) => Math.max(0, wave(x, 1, 24 * u) * (1.2 - x / (b.w * 0.8))), tones: fade("#9cc9b2", "#9cc9b2"), rim: fade("#b4d8bf", "#b4d8bf") });
        ridge(b, () => 0, { base: gy + 1, high: 12 * u, shape: (x) => Math.max(0, 0.3 + 0.7 * wave(x, 4, 14 * u) - Math.max(0, x / b.w - 0.55) * 4), tones: fade("#7fb56f", "#7fb56f"), rim: fade("#9bcb82", "#9bcb82") });
      } else ridge(b, () => 0, { base: gy + 1, high: 9 * u, shape: (x) => Math.max(0, wave(x, m === 0.3 ? 9 : 2, 30 * u) - (m === 0.3 ? 0.72 : 0.3)) * 1.4, tones: fade("#86b3bd", "#86b3bd"), rim: fade("#a4cad0", "#a4cad0") });
      if (m === 0.66) for (let i = 0; i < 5; i += 1) harborCrane(b, b.w * (0.46 + i * 0.12) + noise(i, 3, 3) * 20, gy + 1, (0.7 + noise(i, 4, 4) * 0.5) * u, "#7ea5b2");
    },
    islands(b, k, m, y) {
      along(b, 150 * u, 11, 80 * u, (x, n, i) => {
        const at = k(x);
        if (at < 0.16 || at > 0.84) return;
        if (i % 2) island(b, x, y, (26 + n * 22) * u, u, ["#6b7a70", "#8f9c8c", "#5b9c48", "#d8eef2"], (spot) => {
          for (let q = 0; q < 6; q += 1) {
            const [tx, ty] = spot(0.2 + q * 0.12);
            farTree(b, Math.round(tx), Math.round(ty + 2 * u), (8 + noise(q, i, 3) * 5) * u, ["#5a4030", "#3f7a3a", "#62a34d"], q % 3 ? "round" : "poplar");
          }
        });
        else island(b, x, y, (17 + n * 8) * u, u, ["#5d6b70", "#7d8b90", "#8f9ca0", "#d8eef2"], (spot) => farLight(b, Math.round(spot(0.5)[0]), Math.round(spot(0.5)[1] + 1.5 * u), u));
      });
    },
    shores(b, k, y) {
      // the green shore one leaves: a beach, gardens, the last houses of the river town
      const land = Math.round(w * 0.5);
      if (b.x0 < land + 40) {
        const edge = (yy) => land + Math.round(10 * Math.sin(yy / 7) - (yy - y + 24) * 1.1);
        for (let yy = y - 24; yy < y + 34; yy += 1) {
          b.rect(b.x0, yy, Math.max(0, edge(yy) - b.x0), 1, "#e2cf98");
          b.rect(edge(yy) - 5, yy, 5, 1, "#cdb880");
          b.rect(edge(yy), yy, 4, 1, "#d8f0f6");
          const grass = edge(yy) - 26 + Math.round(3 * Math.sin(yy / 3));
          b.rect(b.x0, yy, Math.max(0, grass - b.x0), 1, noise(yy, 3, 3) > 0.5 ? "#4f8f3a" : "#58993f");
          b.rect(grass - 1, yy, 1, 1, "#73b352");
        }
        for (const [part, kind, bw, bh, seed] of [[-0.14, "house", 56, 60, 3], [0.03, "house", 48, 54, 5], [0.2, "hut", 34, 42, 2]]) b.stamp(house(kind, "meadow", bw, bh, seed), w * part, y - 8 - bh);
        for (const [part, dy, kind, v] of [[-0.08, 8, "tree", 0], [0.0, 16, "bush", 1], [0.14, -2, "bigtree", 1], [0.3, 2, "tree", 2], [0.1, 20, "flowers", 1], [0.22, 14, "bush", 2]]) b.stamp(prop(kind, "meadow", v), w * part, y + dy - { tree: 40, bigtree: 56 }[kind] || y + dy - 16);
        jetty(b, w * 0.3, y + 16, 118);
      }
      // the port: a stone quay with its cranes, sheds and lamps
      const quay = Math.round(b.span + w * 0.56);
      if (b.x1 > quay - 90) {
        breakwater(b, quay - 84, y + 10);
        for (let x = Math.max(b.x0, quay); x < b.x1; x += 1) for (let yy = y - 14; yy < y + 40; yy += 1) {
          const joint = yy > y + 4 && ((yy - y - 4) % 9 === 0 || (Math.floor(x) + (Math.floor((yy - y - 4) / 9) % 2) * 9) % 18 === 0);
          b.put(x, yy, P(yy < y + 3 ? (noise(x >> 2, yy, 3) > 0.85 ? "#a7b1b1" : "#b3bcbc") : yy < y + 5 ? "#d5dde0" : joint ? "#4a565c" : noise(x >> 1, yy, 5) > 0.8 ? "#77858a" : "#6b787e"));
        }
        for (let q = 0; q < 6; q += 1) b.stamp(house(["hall", "shop", "house"][q % 3], "harbor", [96, 60, 52][q % 3], [70, 56, 56][q % 3], 2 + q), quay + 26 + q * 88, y - 4 - [70, 56, 56][q % 3]);
        for (let q = 0; q < 6; q += 1) b.stamp(prop(["bollard", "crates", "lamp", "barrel"][q % 4], "harbor", q), quay + 8 + q * 52, y + 3 - { bollard: 16, crates: 32, lamp: 32, barrel: 16 }[["bollard", "crates", "lamp", "barrel"][q % 4]]);
      }
    },
  });
};
// Planks on posts, out into the water.
function jetty(b, x, y, long) {
  for (let q = 0; q < long; q += 22) {
    b.rect(x + q + 2, y + 6, 4, 15, OUTLINE);
    b.rect(x + q + 3, y + 6, 2, 14, "#7a5230");
    b.rect(x + q, y + 20, 8, 1, "#d8f0f6");
  }
  b.rect(x - 1, y - 1, long + 2, 9, OUTLINE);
  b.rect(x, y, long, 5, "#a8784a");
  b.rect(x, y, long, 1, "#cf9f68");
  b.rect(x, y + 5, long, 2, "#6b4326");
  for (let q = 5; q < long; q += 7) b.rect(x + q, y, 1, 5, "#7a5230");
}
function breakwater(b, x, y) {
  for (let q = 0; q < 26; q += 1) {
    const [sx, sy, r] = [x + 8 + q * 3.6, y + 4 + noise(q, 1, 3) * 9, 5 + noise(q, 2, 3) * 4];
    blob(b, sx, sy, r + 1, r * 0.8 + 1, OUTLINE);
    blob(b, sx, sy, r, r * 0.8, "#5d6b70");
    blob(b, sx - 1, sy - 1, r * 0.7, r * 0.5, "#8a989c");
  }
  b.stamp(shoreLight(), x + 2, y - 84);
}
const shoreLight = () => stamp("shorelight", 40, 92, (p) => p.part((l) => {
  for (let q = 0; q < 62; q += 1) {
    const half = 7 + (q / 62) * 4;
    const color = Math.floor(q / 12.4) % 2 ? "#d94b3a" : "#f7f4ea";
    l.rect(20 - half, 24 + q, half * 2, 1, color);
    l.rect(20 - half, 24 + q, half * 0.6, 1, mix(color, "#ffffff", 0.4));
    l.rect(20 + half * 0.4, 24 + q, half * 0.6, 1, mix(color, "#2a2040", 0.28));
  }
  l.rect(10, 21, 20, 3, "#2c3e60");
  l.rect(13, 11, 14, 10, "#ffe07a");
  l.rect(16, 11, 5, 10, "#fffbe0");
  for (const x of [13, 20, 26]) l.rect(x, 11, 1, 10, "#2c3e60");
  l.rect(11, 9, 18, 2, "#2c3e60");
  blob(l, 20, 9, 7, 5, "#c8402e", 0);
  l.rect(19, 2, 2, 3, "#2c3e60");
  l.rect(17, 74, 6, 12, "#2c3e60");
  l.rect(18, 46, 4, 5, "#3d5878");
}));
function harborCrane(b, x, base, u, color) {
  b.rect(x, base - 26 * u, 2 * u, 26 * u, color);
  b.rect(x + 9 * u, base - 26 * u, 2 * u, 26 * u, color);
  b.rect(x - 9 * u, base - 26 * u, 34 * u, 2 * u, color);
  b.rect(x + 3 * u, base - 32 * u, 2 * u, 7 * u, color);
  for (let q = 0; q < 16 * u; q += 1) b.rect(x + 4 * u + q, base - 32 * u + q * 0.4, Math.max(1, u * 0.5), Math.max(1, u * 0.5), color);
  b.rect(x - 6 * u, base - 24 * u, 1, 9 * u, color);
  b.rect(x - 7.5 * u, base - 15 * u, 4 * u, 3 * u, color);
}

SCENERY["warm-sea"] = (env) => {
  const { w, gy, u } = env;
  return seaScene(env, {
    moods: [0, 0.28, 0.52, 0.76], haze: "#f6e0b4", foam: "#fffbe8", suns: [[0.2, "harbor"], [0.78, "sand"]], beacons: [beaconAt(w * 0.3 - 26, Math.round(gy + (env.h - gy) * 0.34) + 10)], noon: (c) => -0.35 + 1.1 * between(c, 0.42, 0.56),
    heavens: { 0: ["#6fb8da", "#9ed4e8", "#cbeaf0", "#f3f6e4"], 0.28: ["#58b4d8", "#93d6de", "#d6f0dc", "#fbf0c8"], 0.52: ["#e8a070", "#f4bd80", "#fbd99a", "#fff0c4"], 0.76: ["#e98a4e", "#f3ad62", "#f9d08a", "#fdecc0"] },
    water: [[0, ["#1f6f8f", "#58b0c8", "#154f69"]], [0.35, ["#1f9aa4", "#74d8d2", "#177a88"]], [0.7, ["#3fa7a0", "#a4e6d4", "#2c7f7a"]], [1, ["#3fa7a0", "#8edccc", "#2c7f7a"]]],
    coast(b, m) {
      if (m > 0.5 && !b.clear) for (const [r, color] of [[17, "#ffe9b4"], [13, "#fff6d8"]]) blob(b, w * 0.62, gy - 9 * u, r * u, r * u, color);
      along(b, 70 * u, 5, 34 * u, (x, n, i) => m < 0.7 && cloud(b, x, gy * (0.16 + n * 0.36), (8 + n * 6) * u, m > 0.5 ? "#fff0d0" : "#ffffff", m > 0.5 ? "#eab07c" : "#cfe6ee", i));
      if (m === 0) for (let i = 0; i < 4; i += 1) harborCrane(b, b.w * (0.04 + i * 0.1), gy + 1, (0.7 + noise(i, 4, 4) * 0.5) * u, "#7ea5b2");
      if (m < 0.7) ridge(b, () => 0, { base: gy + 1, high: 8 * u, shape: (x) => Math.max(0, wave(x, 2, 30 * u) - 0.55) * 1.6, tones: fade(m > 0.5 ? "#d99a68" : "#86b3bd", "#86b3bd"), rim: null });
      else {
        ridge(b, () => 0, { base: gy + 1, high: 16 * u, shape: (x) => Math.max(0, wave(x, 3, 34 * u) * 1.1 - 0.1), tones: fade("#e6b074", "#e6b074"), rim: fade("#f4cc92", "#f4cc92") });
        along(b, 13 * u, 9, 16 * u, (x, n, i) => i % 3 && domeHouse(b, x, gy - 1 * u, n, i, u * 0.8));
      }
    },
    glitter(b, m) {
      if (m > 0.5) for (let i = 0; i < 90; i += 1) b.rect(b.x0 + Math.floor(noise(i, b.x0, 3) * b.w), 7 + Math.floor(noise(i, b.x0, 4) * (b.h - 12)), 3 + Math.floor(noise(i, 5, 5) * 7), 1, "#ffe9b4");
    },
    islands(b, k, m, y) {
      along(b, 140 * u, 11, 90 * u, (x, n, i) => {
        const at = k(x);
        if (at < 0.18 || at > 0.8) return;
        if (i % 2) island(b, x, y, (24 + n * 20) * u, u, ["#d8b070", "#efd49a", "#8aa650", "#f6f0d0"], (spot) => {
          for (let q = 0; q < 4; q += 1) palmFar(b, Math.round(spot(0.24 + q * 0.17)[0]), Math.round(spot(0.24 + q * 0.17)[1] + u), (13 + noise(q, i, 3) * 7) * u, q % 2 ? 1 : -1);
        });
        else {
          // a gate of rock that the sea has cut
          const [wide, high] = [Math.round((30 + n * 8) * u), Math.round((19 + n * 5) * u)];
          for (let q = 0; q < wide; q += 1) for (let r = 0; r < high; r += 1) {
            const hole = ((q - wide * 0.56) / (wide * 0.23)) ** 2 + ((r - high * 1.02) / (high * 0.66)) ** 2 < 1;
            const top = high * (0.12 + 0.2 * (q / wide) ** 2) + noise(q >> 2, 2, 3) * 2 * u;
            if (!hole && r > top && q > r * 0.02) b.px(x + q, y - high + r, Math.floor(r / (3 * u)) % 3 === 1 ? "#a8623a" : q < wide * 0.3 ? "#d8925c" : "#bf7848");
          }
          b.rect(x - 2 * u, y, wide + 4 * u, Math.max(1, u), "#f6f0d0");
        }
      });
    },
    shores(b, k, y) {
      if (b.x0 < w * 0.4) {
        // the end of the mole one leaves
        for (let x = Math.max(b.x0, -400); x < Math.min(b.x1, w * 0.3); x += 1) for (let yy = y - 10; yy < y + 34; yy += 1) {
          const joint = yy > y + 4 && ((yy - y - 4) % 9 === 0 || (Math.floor(x) + 720 + (Math.floor((yy - y - 4) / 9) % 2) * 9) % 18 === 0);
          b.put(x, yy, P(yy < y + 3 ? "#b3bcbc" : yy < y + 5 ? "#d5dde0" : joint ? "#4a565c" : noise(x >> 1, yy, 5) > 0.8 ? "#77858a" : "#6b787e"));
        }
        breakwater(b, w * 0.3 - 26, y + 10);
        for (const [part, kind, bw, bh, seed] of [[-0.12, "hall", 96, 70, 3], [0.1, "shop", 60, 56, 4]]) b.stamp(house(kind, "harbor", bw, bh, seed), w * part, y - 2 - bh);
        for (const [part, kind, high] of [[0.09, "crates", 32], [0.23, "lamp", 32], [0.27, "bollard", 16]]) b.stamp(prop(kind, "harbor", 1), w * part, y + 3 - high);
      }
      const land = Math.round(b.span + w * 0.54);
      if (b.x1 > land - 60) {
        const edge = (yy) => land + Math.round(9 * Math.sin(yy / 8) + (yy - y + 20) * 1.1);
        for (let yy = y - 24; yy < y + 40; yy += 1) {
          const from = Math.max(b.x0, edge(yy));
          b.rect(from, yy, Math.max(0, b.x1 - from), 1, noise(yy, 5, 3) > 0.5 ? "#e1c07d" : "#e6c888");
          b.rect(edge(yy), yy, 5, 1, "#c9a160");
          b.rect(edge(yy) - 4, yy, 4, 1, "#fffbe8");
        }
        for (let q = 0; q < 6; q += 1) b.stamp(house(["house", "shop", "tower"][q % 3], "sand", [52, 64, 48][q % 3], [56, 58, 104][q % 3], 2 + q), land + 34 + q * 66, y - 10 - [56, 58, 104][q % 3]);
        for (let q = 0; q < 7; q += 1) b.stamp(prop(["bigtree", "crates", "tree", "stall"][q % 4], "sand", q), land + 22 + q * 54, y + 10 - { bigtree: 56, crates: 32, tree: 40, stall: 40 }[["bigtree", "crates", "tree", "stall"][q % 4]]);
        jetty(b, land - 76, y + 12, 104);
      }
    },
  });
};

// ================================================================ on foot: up the mountain, down into the ice
//
// The path runs aslant, up or down to the right, and the picture goes along with it: every piece of it lies a bit higher or
// lower than the one before. Here and there it parts: a ledge along the rock behind it, up to LEDGE px higher.

const SLANT = 0.2;
const LEDGE = 36;
const ABOVE = 104; // px above the path that belong to its picture
const RAMP = 64;
export const trackOf = (route, env) => {
  const slope = route === "ice-cave" ? SLANT : -SLANT;
  const forks = (env.D > 900 ? [[0.17, 0.37], [0.5, 0.72]] : []).map((part) => part.map((at) => Math.round(env.w * 0.4 + at * env.D)));
  const y0 = Math.round(slope < 0 ? env.h * 0.86 : env.h * 0.88 - env.w * SLANT);
  const line = (x) => slope * x + 2.4 * Math.sin(x / 41) + 1.6 * Math.sin(x / 17 + 1);
  return {
    slope, forks, line, y0,
    // how high the ledge is there, 0 where there's only one path
    ledge(x) {
      const fork = forks.find(([a, b]) => x > a && x < b);
      return fork ? LEDGE * ease(clamp(Math.min(x - fork[0], fork[1] - x) / RAMP)) : 0;
    },
    // where the path is on the screen
    at: (X, cam) => Math.round(y0 + line(X) - slope * cam),
  };
};
const aslant = ({ w, h, D }, slope, depth, y0, above = ABOVE) => ({
  depth, y: y0, h: Math.ceil(SLANT * TILE + above + Math.max(h - y0, h - y0 - slope * w) + 12),
  top: (i) => Math.floor(slope * TILE * (i + (slope < 0 ? 1 : 0))) - above,
  lift: (c) => -slope * c * D * depth,
});
function boulder(b, x, y, r, [base, dark, light], snow = false) {
  blob(b, x, y, r + 1, r * 0.78 + 1, OUTLINE, r * 0.35);
  blob(b, x, y, r, r * 0.78, dark, r * 0.3);
  blob(b, x - r * 0.12, y - r * 0.08, r * 0.82, r * 0.66, base, r * 0.2);
  blob(b, x - r * 0.3, y - r * 0.28, r * 0.42, r * 0.34, snow ? "#ffffff" : light);
}
// Rock with cracks and light edges. tones: [base, dark, light] fades.
function rockFace(b, k, x, from, to, [base, dark, light], seed = 5) {
  const at = k(x);
  for (let y = Math.max(b.y0, Math.round(from)); y < Math.min(b.y1, to); y += 1) {
    const cell = noise((x + (y >> 1)) >> 3, y >> 3, seed);
    const crack = noise(x >> 1, (y + (x >> 2)) >> 2, seed + 1);
    b.put(x, y, toned(crack > 0.93 ? dark : cell > 0.7 ? light : cell < 0.25 ? dark : base, at, x, y));
  }
}

const uphill = groundOf([0, "meadow"], [0.3, "meadow"], [0.46, ["#8f9c6a", "#88955f", "#6d7a4c", "#aeb984"]], [0.62, ["#cfd8d8", "#c3ced2", "#a5b3bf", "#f1f5f8"]], [0.78, "snow"], [1, "snow"]);
SCENERY["mountain-path"] = (env) => {
  const { w, h, gy, u, D } = env;
  const track = trackOf("mountain-path", env);
  const { slope, line, ledge, y0 } = track;
  const white = (k) => between(k, 0.42, 0.7);
  const heavens = { 0: ["#6db7e6", "#97d2f1", "#c9ebf4", "#eef7e6"], 0.36: ["#7fa9cf", "#a9c8de", "#d3e2ea", "#f0efe6"], 0.68: ["#6f9fd0", "#9cc3e4", "#cfe2f0", "#f7eef0"] };
  // how much ground lies below the path: up in the clouds only a ledge of rock
  const deep = (x, at) => Math.round(34 + 22 * wave(x, 8, 31) + 260 * Math.max(1 - between(at, 0.47, 0.58), between(at, 0.9, 1)));
  const rock = [fade([0, "#8a8478"], [0.45, "#83868c"], [1, "#8f9fb4"]), fade([0, "#6a655c"], [0.45, "#62656e"], [1, "#6d7d95"]), fade([0, "#a8a294"], [0.45, "#a3a6aa"], [1, "#b9c8da"])];
  const dirt = [fade([0, "#c9a874"], [0.4, "#b39c78"], [0.62, "#c4cad2"], [1, "#cdd7e4"]), fade([0, "#b08f5e"], [0.4, "#968264"], [0.62, "#aab4c0"], [1, "#b0bfd2"]), fade([0, "#e0c492"], [0.4, "#ccb892"], [0.62, "#e6ebf0"], [1, "#f8fbff"])];
  return {
    moods: [0, 0.36, 0.68], skyDepth: 0.05, glide: [0.06, 0.08], pose: 0.6,
    suns: [[0.3, "meadow"], [0.64, "snow"]], day: (m) => heavens[m], horizon: gy,
    sky(b, m) {
      heaven(b, heavens[m], h * 0.8);
      if (!b.clear) b.rect(b.x0, h * 0.8, b.w, h, heavens[m][3]);
      along(b, 60 * u, 5, 34 * u, (x, n, i) => cloud(b, x, gy * (0.16 + n * 0.5), (m === 0.36 ? 15 : 9) * (0.7 + n * 0.7) * u, "#ffffff", ["#d3e9f2", "#c5d5e0", "#cfdcea"][[0, 0.36, 0.68].indexOf(m)], i));
      // the high mountains, nearer with every step
      const grow = m === 0 ? 0.7 : m === 0.36 ? 1 : 1.25;
      for (const [seed, long, high, tones] of [[3, 58, 58, ["#a9c4d8", "#93b2ca", "#ffffff"]], [8, 40, 38, ["#8fb0c8", "#7a9cb8", "#f2f7fb"]]]) for (let x = b.x0; x < b.x1; x += 1) {
        const at = peaks(x + 30, seed, long * u);
        const top = Math.round(gy + 8 * u - high * u * grow * at);
        const face = peaks(x + 32, seed, long * u) < at; // the side away from the light
        for (let y = Math.max(0, top); y < gy + 60 * u; y += 1) {
          const down = y - top;
          const snowy = down < high * u * grow * (0.3 + 0.12 * noise(x >> 2, seed, 3)) * at + 2;
          b.put(x, y, P(snowy ? (face ? "#d3e2f0" : tones[2]) : face ? tones[1] : tones[0]));
        }
      }
    },
    strips: [
      {
        // the land one leaves, sinking; later the clouds are down there
        name: "valley", depth: 0.12, y: Math.round(gy - 4 * u), h: Math.round(h * 0.6), mood: true,
        lift: (c) => c * 26 * u,
        paint(b, k, m) {
          if (m < 0.5) {
            ridge(b, () => m, { base: 20 * u, high: 16 * u, shape: (x) => wave(x, 1, 22 * u), tones: fade("#8fbf86", "#93aa8c"), rim: fade("#add39a", "#b3c4a6") });
            ridge(b, () => m, { base: 34 * u, high: 12 * u, shape: (x) => wave(x, 4, 17 * u), tones: fade("#7fb56f", "#7f9a78"), rim: fade("#9bcb82", "#a0b694") });
            along(b, 15 * u, 7, 10 * u, (x, n, i) => i % 3 ? farTree(b, x, (34 + n * 12) * u, (6 + n * 4) * u, ["#5a4030", "#4f8f43", "#69a854"], "round") : b.rect(x, (32 + n * 8) * u, 6 * u, 3 * u, "#f0e2c4") ?? b.rect(x - u, (30 + n * 8) * u, 8 * u, 2 * u, "#b5482f"));
          }
          if (m > 0.2) for (let row = 0; row < 4; row += 1) along(b, 26 * u, 30 + row, 40 * u, (x, n, i) => cloud(b, x, (18 + row * 13 + n * 8) * u, (17 + n * 12) * u, row ? "#ffffff" : "#f0f5fa", ["#c9d8e6", "#d6e2ec", "#dfe9f2", "#e6eef5"][row], i));
        },
      },
      {
        name: "forest", ...aslant(env, slope, 0.42, y0 - 34, 90), mood: true,
        paint(b, k, m) {
          const mood = () => (m === 0 ? 0.04 : m === 0.36 ? 0.45 : 0.9);
          const top = (x) => slope * x - (10 + 12 * wave(x, 6, 40)) * u * 0.6;
          const tones = [fade([0, "#5f9a4c"], [0.45, "#7d8f6c"], [0.9, "#c9d8e6"]), fade([0, "#558f45"], [0.45, "#738563"], [0.9, "#bccddd"]), fade([0, "#4a7f3c"], [0.45, "#65765a"], [0.9, "#a9bed2"]), fade([0, "#83bb66"], [0.45, "#a3b090"], [0.9, "#f1f6fa"])];
          soil(b, mood, { top, tones, seed: 9 });
          along(b, 17 * u, 14, 20 * u, (x, n, i, q) => {
            const pine = q > 0.62 - mood() * 0.6;
            const colors = m === 0 ? ["#5a4030", "#3f7a3a", "#5b9c48"] : m === 0.36 ? ["#4f4238", "#4d6b50", "#78937a"] : ["#4a4440", "#5f8a86", "#f4f8fc"];
            farTree(b, x, Math.round(top(x) + (3 + n * 16) * u), (13 + n * 9) * u, colors, pine ? "pine" : "round");
          });
        },
      },
      {
        // … and after a while the clouds are below
        name: "below", depth: 0.6, y: Math.round(h * 0.6), h: Math.ceil(h * 0.4), lift: (c, age) => Math.sin(age * 0.7) * 2,
        paint(b, k) {
          const there = (x) => between(k(x), 0.4, 0.52);
          const top = (x, row) => h * (0.14 + row * 0.075 + 0.4 * (1 - there(x)));
          for (let x = b.x0; x < b.x1; x += 1) if (there(x)) for (let y = Math.round(top(x, 0)); y < b.h; y += 1) b.put(x, y, P(y % 2 && x % 2 ? "#a9c2dc" : "#b4cbe2"));
          for (let row = 0; row < 4; row += 1) along(b, 40, 70 + row, 60, (x, n, i) => {
            if (!there(x)) return;
            const [cx, cy, r] = [x, top(x, row) + n * 7, 20 + n * 16 + row * 2];
            for (const [dy, scale, color] of [[5, 1, ["#a3bcd8", "#aec6de", "#b6cce2", "#bed2e6"][row]], [2, 0.97, "#d9e5f1"], [-1, 0.9, "#ffffff"]]) for (const [dx, ddy, rx, ry] of [[0, 0, 1, 0.26], [-0.45, -0.12, 0.44, 0.26], [0.1, -0.22, 0.5, 0.32], [0.5, -0.08, 0.38, 0.22]]) blob(b, cx + dx * r, cy + ddy * r + dy, rx * r * scale, ry * r * scale, color);
          });
        },
      },
      {
        name: "path", ...aslant(env, slope, 1, y0),
        paint(b, k) {
          const bank = (x) => line(x) - 9 - 6 * wave(x, 3, 23);
          // what stands behind the path; on the parting it stands on the ledge
          const back = (x) => Math.min(bank(x), line(x) - ledge(x) - 5);
          along(b, 46, 21, 70, (x, n, i, m) => {
            if (ledge(x + 20) > 0 && n < 0.55) return;
            const at = k(x + 16);
            const y = Math.round(back(x + 16)) + 5;
            const place = at + (m - 0.5) * 0.2 > 0.56 ? "snow" : "meadow";
            const kind = place === "snow" ? (n > 0.6 ? "bigtree" : "tree") : n > 0.7 ? "bigtree" : n > 0.25 ? "tree" : "bush";
            b.stamp(prop(kind, place, Math.abs(i) % 4), x, y - { bigtree: 56, tree: 40, bush: 16 }[kind], { light: place === "meadow" && at > 0.36 ? { color: "#e6eef6", amount: 0.3 * between(at, 0.36, 0.6) + (m > 0.5 ? 0.16 : 0) } : null });
          });
          // the ground: the bank, the ledge with its rock, the path, the slope below
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            const y = Math.round(line(x));
            const up = Math.round(ledge(x));
            const high = Math.round(Math.min(bank(x), y - up - 5));
            for (let yy = Math.max(b.y0, high); yy < y - up; yy += 1) b.put(x, yy, toned(yy === high ? uphill[3] : noise(x >> 2, yy >> 1, 6) > 0.82 ? uphill[1] : uphill[0], at, x, yy));
            if (up > 0) {
              rockFace(b, k, x, y - up + Math.min(6, up), y, rock);
              for (let yy = y - up; yy < y - up + Math.min(6, up); yy += 1) b.put(x, yy, toned(yy === y - up ? dirt[2] : yy === y - up + 5 ? dirt[1] : dirt[0], at, x, yy));
              if (noise(x >> 1, 3, 8) < white(at) * 0.7) for (let q = 0; q < 2 + 5 * noise(x >> 2, 9, 9); q += 1) b.put(x, y - up + 6 + q, P(q < 2 ? "#ffffff" : "#dce7f2")); // snow over the edge
            }
            for (let yy = y; yy < y + 11; yy += 1) {
              const n = noise(x >> 2, yy >> 1, 4);
              b.put(x, yy, toned(yy === y ? dirt[2] : yy > y + 8 ? dirt[1] : n > 0.86 ? dirt[1] : n < 0.08 ? dirt[2] : dirt[0], at, x, yy));
            }
          }
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            const from = Math.round(line(x)) + 11;
            const low = from + deep(x, at);
            const edge = low < b.y1 ? low - 10 - Math.round(18 * wave(x, 5, 9)) : b.y1;
            for (let yy = Math.max(b.y0, from); yy < Math.min(edge, b.y1); yy += 1) {
              const n = noise(x >> 2, (yy + (x % 3)) >> 1, 12);
              b.put(x, yy, toned(uphill[n > 0.9 ? 1 : n < 0.03 ? 2 : 0], at, x, yy));
            }
            if (low < b.y1) rockFace(b, k, x, Math.max(from, edge), low, rock, 15);
          }
          // stones that hold the path, flowers below it, then rocks and drifts
          along(b, 11, 31, 10, (x, n, i, m) => {
            const at = k(x);
            const y = Math.round(line(x)) + 11;
            if (n > 0.55) {
              const r = 2 + m * 2.4;
              blob(b, x, y + 1, r + 1, r * 0.8 + 1, OUTLINE);
              blob(b, x, y + 1, r, r * 0.8, rock[0].at(at));
              blob(b, x - 1, y, r * 0.6, r * 0.4, white(at) > m ? "#ffffff" : rock[2].at(at));
            }
          });
          along(b, 6, 32, 12, (x, n, i, m) => {
            const at = k(x);
            const y = Math.round(line(x)) + 18 + Math.round(n * 90);
            if (n * 90 > deep(x, at) - 30) return;
            if (at < 0.52) {
              b.rect(x, y, 1, 2, "#3f7a30");
              b.rect(x + 2, y - 1, 1, 3, "#4f8f3a");
              if (m > 0.6 && at < 0.4) b.rect(x + 1, y - 2, 2, 2, ["#ffffff", "#f2c53d", "#e2609a", "#8a6ad0"][Math.abs(i) % 4]);
            } else if (m > 0.7) b.rect(x, y, 3 + n * 5, 1, "#c3d2e2");
          });
          along(b, 44, 33, 40, (x, n, i, m) => {
            const at = k(x + 10);
            const y = Math.round(line(x + 12)) + 36 + Math.round(n * 74);
            if (n * 74 + 50 > deep(x, at)) return;
            if (m < 0.45) boulder(b, x, y, 6 + n * 7, [0, 1, 2].map((q) => rock[q].at(at)), at > 0.5);
            else if (at > 0.6) b.stamp(prop("tree", "snow", Math.abs(i) % 4), x, y - 40);
            else b.stamp(prop(m > 0.8 && at < 0.4 ? "flowers" : "bush", "meadow", Math.abs(i) % 4), x, y - 16);
          });
          // the old houses nobody lives in any more; the last one is under snow
          const homes = D > 900 ? [[0.03, 0], [0.42, 1], [0.86, 2]] : [[0.3, 0]];
          for (const [part, look] of homes) {
            const x = Math.round(w * 0.4 + part * D);
            if (x > b.x1 || x + 70 < b.x0) continue;
            const y = Math.round(Math.min(line(x + 60), line(x))) - 2;
            for (let xx = Math.max(b.x0, x); xx < Math.min(b.x1, x + 64); xx += 1) for (let yy = y - 3; yy < line(xx) + 1; yy += 1) b.put(xx, yy, P(yy % 5 === 0 || (xx + (Math.floor(yy / 5) & 1) * 5) % 10 === 0 ? "#5f5a54" : noise(xx >> 2, yy >> 2, 3) > 0.7 ? "#9a9488" : "#847e74"));
            b.stamp(prop("oldhouse", part > 0.6 ? "snow" : "meadow", look), x, y - 56);
          }
          // a wooden arrow where the path parts
          for (const [from, to] of track.forks) for (const x of [from - 8, to + 8]) {
            const y = Math.round(line(x)) + 1;
            b.rect(x - 1, y - 22, 4, 23, OUTLINE);
            b.rect(x, y - 21, 2, 21, "#8a5a30");
            const side = x < from ? 1 : -1;
            b.rect(x - 6, y - 21, 15, 7, OUTLINE);
            b.rect(x - 5, y - 20, 13, 5, "#c98f55");
            b.rect(side > 0 ? x + 9 : x - 7, y - 19, 1, 3, "#c98f55");
            b.rect(x - 3, y - 18, 8, 1, "#6b4326");
          }
        },
      },
      {
        // the clouds one climbs through
        name: "mist", depth: 1.4, front: true, y: 0, h,
        paint(b, k) {
          along(b, 150, 61, 130, (x, n, i, m) => {
            const at = k(x);
            const there = between(at, 0.32, 0.44) * (1 - between(at, 0.54, 0.66));
            if (there < 0.3) return;
            for (const [dx, dy, r] of [[0, 0, 60], [-46, 10, 34], [50, 8, 40]]) for (let yy = -r * 0.36; yy < r * 0.36; yy += 1) {
              const half = r * Math.sqrt(1 - (yy / (r * 0.36)) ** 2);
              for (let xx = Math.round(-half); xx < half; xx += 1) {
                const X = Math.round(x + dx + xx);
                const Y = Math.round(h * (0.2 + n * 0.62) + dy + yy);
                const edge = Math.min(1, (half - Math.abs(xx)) / 16) * 9 * there;
                if (edge > BAYER[((Y & 3) << 2) | (X & 3)]) b.put(X, Y, 0xb0ffffff);
              }
            }
          });
        },
      },
    ],
  };
};

// ---------------------------------------------------------------- the ice cave: from the snow through blue ice down to the lanterns

const downhill = [fade([0, "#e7edf5"], [0.1, "#cfe4f2"], [0.2, "#8cc8e4"], [0.42, "#5b8fb8"], [0.58, "#4a4466"], [1, "#4b4058"]), fade([0, "#dde5ef"], [0.1, "#bcd9ec"], [0.2, "#78b8da"], [0.42, "#4c7ea8"], [0.58, "#41395a"], [1, "#443b50"]), fade([0, "#c9d4e3"], [0.1, "#a3c8e0"], [0.2, "#5a9cc6"], [0.42, "#3b6690"], [0.58, "#2e2844"], [1, "#2d2637"]), fade([0, "#ffffff"], [0.1, "#f4fcff"], [0.2, "#d8f4ff"], [0.42, "#9ad4ec"], [0.58, "#6f6690"], [1, "#6e5f7c"])];
const trodden = [fade([0, "#cdd7e4"], [0.12, "#c4e2f0"], [0.4, "#7fb4d0"], [0.58, "#66587a"], [1, "#7d6e63"]), fade([0, "#b0bfd2"], [0.12, "#a4cee4"], [0.4, "#6499ba"], [0.58, "#544866"], [1, "#6a5c52"]), fade([0, "#f8fbff"], [0.12, "#f0fcff"], [0.4, "#b8e4f4"], [0.58, "#8a7ca4"], [1, "#a8957f"])];
// Clear ice in big slanting facets, with a gleam here and there.
function facets(b, k, x, from, to, [base, alt, dark, light], seed = 3) {
  const at = k(x);
  for (let y = Math.max(b.y0, Math.round(from)); y < Math.min(b.y1, to); y += 1) {
    const [p, q] = [(x + y * 0.5) / 26, (x - y * 0.8) / 34];
    const [i, j] = [Math.floor(p), Math.floor(q)];
    const n = noise(i, j, seed);
    const rim = p - i < 0.045 || q - j < 0.035;
    b.put(x, y, toned(rim ? (n > 0.5 ? light : dark) : n > 0.68 ? alt : n < 0.24 ? dark : base, at, x, y));
  }
}
SCENERY["ice-cave"] = (env) => {
  const { w, h, D, u } = env;
  const { slope, line, ledge, y0 } = trackOf("ice-cave", env);
  const from = Math.round(w * 0.3); // where the roof of ice begins
  const roof = (x) => line(x) - 142 - 14 * wave(x, 2, 37) + (x < from + 60 ? -1.6 * (from + 60 - x) : 0);
  const glows = ["#5fe0d0", "#a77bff", "#6ab8ff", "#ff9ad0"];
  return {
    moods: [0, 0.14, 0.44, 0.7], skyDepth: 0.05, glide: [0.06, 0.08], pose: 0.62,
    suns: [[0.06, "snow"], [0.22, "cave"]], day: () => ["#6f9fd0", "#9cc3e4", "#cfe2f0", "#f7eef0"], open: (m) => m === 0, horizon: h * 0.55,
    sky(b, m) {
      heaven(b, { 0: ["#6f9fd0", "#9cc3e4", "#cfe2f0", "#f7eef0"], 0.14: ["#1c5a8c", "#2f7cb0", "#4f9fcc", "#2a6a9c"], 0.44: ["#15182e", "#1d2a4c", "#24406a", "#1a2240"], 0.7: ["#120d1c", "#1c1428", "#2c2036", "#1c1428"] }[m]);
      if (m === 0) for (let x = b.x0; x < b.x1; x += 1) {
        const at = peaks(x + 30, 3, 58 * u);
        for (let y = Math.max(0, Math.round(h * 0.62 - 66 * u * at)); y < h; y += 1) b.put(x, y, P(peaks(x + 32, 3, 58 * u) < at ? "#93b2ca" : "#c4d8e8"));
      }
      else if (m === 0.14) for (let i = 0; i < 6; i += 1) for (let q = 0; q < h; q += 1) b.rect(b.w * (0.08 + i * 0.17) - q * 0.3 + noise(i, 3, 3) * 20, q, (8 + noise(i, 4, 4) * 16) * u * 0.7, 1, withAlpha("#c8f0ff", 0.14));
      else along(b, 34 * u, 5, 40 * u, (x, n, i, q) => {
        // halls further in, with something that shines
        const y = h * (0.2 + q * 0.6);
        blob(b, x, y, (14 + n * 14) * u, (8 + n * 6) * u, m === 0.44 ? "#101427" : "#0d0914");
        for (let c = 0; c < 7; c += 1) b.rect(x + (noise(i, c, 7) - 0.5) * 24 * u, y + (noise(i, c, 8) - 0.3) * 9 * u, 1 + (c & 1), 1 + (c & 1), m === 0.44 ? glows[c % 3] : c % 3 ? "#ffbf5f" : glows[c % 4]);
      });
    },
    strips: [
      {
        name: "wall", ...aslant(env, slope, 0.46, y0 - 26, Math.ceil(y0 + w * SLANT)),
        paint(b, k) {
          const start = from * 0.46 + 20;
          const tones = [fade([0, "#7cc4e4"], [0.22, "#4a9ac8"], [0.42, "#34608e"], [0.58, "#332c4c"], [1, "#372c40"]), fade([0, "#a2dcf2"], [0.22, "#62b4da"], [0.42, "#4274a4"], [0.58, "#3d355a"], [1, "#41344a"]), fade([0, "#58a8d0"], [0.22, "#3580b0"], [0.42, "#264a74"], [0.58, "#262039"], [1, "#281f31"]), fade([0, "#e4fbff"], [0.22, "#b4ecff"], [0.42, "#6fb0d4"], [0.58, "#57497a"], [1, "#584760"])];
          // open halls in the wall, so one sees further in: 1 open, 2 its rim
          const hall = (x, y) => {
            const i = Math.floor(x / 190);
            if (noise(i, 8, 8) < 0.3 || k(i * 190 + 95) < 0.4) return 0;
            const [cx, cy, rx, ry] = [i * 190 + 95 + (noise(i, 1, 9) - 0.5) * 50, slope * (i * 190 + 95) - 62 - noise(i, 2, 9) * 40, 46 + noise(i, 3, 9) * 34, 30 + noise(i, 4, 9) * 24];
            const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (noise(x >> 3, y >> 3, 6) - 0.5) * 0.24;
            return d < 1 ? 1 : d < 1.16 ? 2 : 0;
          };
          for (let x = Math.max(b.x0, Math.round(start)); x < b.x1; x += 1) {
            const at = k(x);
            const entry = (x - start) / 60;
            if (at < 0.5) facets(b, k, x, b.y0 + (entry < 1 ? (1 - entry) ** 2 * 200 : 0), b.y1, tones, 6);
            else rockFace(b, k, x, b.y0, b.y1, [tones[0], tones[2], tones[1]], 6);
            if (entry > 1) for (let y = b.y0; y < b.y1; y += 1) {
              const open = hall(x, y);
              if (open) b.put(x, y, open === 1 ? 0 : toned(tones[3], at, x, y));
            }
          }
          // what the ice has kept
          for (const [part, kind] of D > 900 ? [[0.13, "mammoth"], [0.32, "ship"]] : [[0.2, "mammoth"]]) {
            const x = Math.round((w * 0.5 + part * D) * 0.46);
            if (x + 90 > b.x0 && x - 10 < b.x1) b.stamp(frozen(kind), x, slope * x - 74);
          }
          // crystals, then glowing mushrooms, then doors in the rock with somebody at home
          along(b, 30, 11, 50, (x, n, i, q) => {
            const at = k(x + 10);
            const y = Math.round(slope * x - 16 - q * 74);
            if (at > 0.36 && at < 0.74 && n > 0.35) b.stamp(gems(Math.abs(i) % 3, 8 + (Math.abs(i) % 3) * 4), x, y - 12, { light: { color: "#241c38", amount: 0.24 } });
            else if (at > 0.74 && n > 0.45) b.stamp(homeInRock(Math.abs(i) % 4), x, y - 20);
          });
          along(b, 64, 13, 60, (x, n, i, q) => {
            const at = k(x + 20);
            if (at > 0.46 && at < 0.98) b.stamp(prop(n > 0.6 ? "giantshroom" : "glowshroom", "cave", Math.abs(i) % 3), x, slope * x - (n > 0.6 ? 80 : 40) + 14 + q * 6, { light: { color: "#241c38", amount: 0.36 } });
          });
        },
      },
      {
        name: "roof", ...aslant(env, slope, 1, y0, Math.ceil(y0 + w * SLANT + 6)),
        paint(b, k) {
          for (let x = Math.max(b.x0, from - 40); x < b.x1; x += 1) {
            const at = k(x);
            const low = roof(x);
            if (at < 0.46) facets(b, k, x, b.y0, low, downhill, 21);
            else rockFace(b, k, x, b.y0, low, [downhill[1], downhill[2], downhill[0]], 22);
            for (let q = 0; q < 3; q += 1) b.put(x, Math.round(low) - q, toned(q ? downhill[2] : downhill[3], at, x, q));
          }
          // icicles, stone teeth, lanterns on chains
          along(b, 13, 23, 20, (x, n) => {
            if (x < from + 20) return;
            const at = k(x);
            const y = Math.round(roof(x));
            const long = Math.round(8 + n * n * 40);
            const half = 2 + n * 4;
            for (let d = 0; d < long; d += 1) {
              const r = half * (1 - d / long);
              b.rect(x - r - 1, y + d, r * 2 + 2, 1, OUTLINE);
              b.rect(x - r, y + d, r * 2, 1, at < 0.46 ? "#7cc8ea" : downhill[1].at(at));
              b.rect(x - r, y + d, Math.max(1, r * 0.7), 1, at < 0.46 ? "#e4fbff" : downhill[3].at(at));
            }
          });
          along(b, 118, 24, 30, (x, n) => {
            if (k(x) < 0.6) return;
            const y = Math.round(roof(x)) - 2;
            const long = Math.round(18 + n * 26);
            for (let q = 0; q < long; q += 1) b.rect(x + ((q >> 1) % 2), y + q, 1, 1, "#1a1420");
            halo(b, x, y + long + 5, 30, "#ffbf5f", 0.34);
            b.stamp(lantern(), x - 6, y + long - 2);
          });
        },
      },
      {
        name: "path", ...aslant(env, slope, 1, y0),
        paint(b, k) {
          along(b, 52, 25, 70, (x, n, i, q) => {
            const at = k(x + 16);
            const y = Math.round(line(x + 16) - ledge(x + 16)) + 2;
            if (at < 0.07) return void (x < from && b.stamp(prop(n > 0.5 ? "bigtree" : "tree", "snow", Math.abs(i) % 4), x, y - (n > 0.5 ? 56 : 40)));
            if (at > 0.42) {
              const kind = at > 0.9 && q > 0.5 ? "lamp" : n > 0.72 ? "giantshroom" : n > 0.4 ? "glowshroom" : q > 0.4 ? "gems" : "stalagmite";
              halo(b, x + 16, y - 12, 26, at > 0.9 ? "#ffbf5f" : glows[Math.abs(i) % 3], 0.2);
              if (kind === "gems") b.stamp(gems(Math.abs(i) % 3, 16), x, y - 34);
              else b.stamp(prop(kind, "cave", Math.abs(i) % 4), x, y - { giantshroom: 80, glowshroom: 40, stalagmite: 32, lamp: 32 }[kind]);
            } else if (n > 0.3) iceSpike(b, x, y, 16 + n * 26, 5 + q * 5);
          });
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            const y = Math.round(line(x));
            const up = Math.round(ledge(x));
            const bank = Math.round(4 + 3 * wave(x, 3, 19));
            for (let yy = Math.max(b.y0, y - up - bank); yy < y - up; yy += 1) b.put(x, yy, toned(yy === y - up - bank ? downhill[3] : downhill[1], at, x, yy));
            if (up > 0) {
              if (at < 0.46) facets(b, k, x, y - up + Math.min(5, up), y, downhill, 9);
              else rockFace(b, k, x, y - up + Math.min(5, up), y, [downhill[1], downhill[2], downhill[0]], 9);
              for (let yy = y - up; yy < y - up + Math.min(5, up); yy += 1) b.put(x, yy, toned(yy === y - up ? trodden[2] : trodden[0], at, x, yy));
            }
            for (let yy = y; yy < y + 11; yy += 1) {
              const n = noise(x >> 2, yy >> 1, 4);
              b.put(x, yy, toned(yy === y ? trodden[2] : yy > y + 8 || n > 0.88 ? trodden[1] : n < 0.08 ? trodden[2] : trodden[0], at, x, yy));
            }
            if (at < 0.1) for (let yy = Math.max(b.y0, y + 11); yy < b.y1; yy += 1) {
              const n = noise(x >> 2, yy >> 1, 12);
              b.put(x, yy, toned(downhill[n > 0.9 ? 1 : n < 0.03 ? 2 : 0], at, x, yy));
            }
            else if (at < 0.46) facets(b, k, x, y + 11, b.y1, [downhill[1], downhill[0], downhill[2], downhill[3]], 14);
            else rockFace(b, k, x, y + 11, b.y1, [downhill[1], downhill[2], downhill[0]], 14);
          }
          along(b, 22, 27, 30, (x, n, i, q) => {
            const at = k(x);
            const y = Math.round(line(x)) + 26 + Math.round(n * 90);
            if (at < 0.1) return n < 0.5 ? boulder(b, x, y, 4 + n * 9, ["#9fb0c6", "#7d8fa8", "#ffffff"], true) : undefined;
            if (at < 0.42) {
              b.rect(x, y, 3, 1, "#ffffff");
              b.rect(x + 1, y - 1, 1, 3, "#ffffff");
            } else if (q > 0.6) boulder(b, x, y, 5 + n * 6, [downhill[0], downhill[2], downhill[3]].map((tone) => tone.at(at)));
            else if (q > 0.3) b.stamp(n > 0.5 ? gems(Math.abs(i) % 3, 10) : prop("glowshroom", "cave", Math.abs(i) % 4), x, y - (n > 0.5 ? 22 : 40));
          });
        },
      },
      {
        name: "teeth", depth: 1.45, front: true, y: 0, h,
        paint(b, k) {
          along(b, 420, 28, 60, (x, n) => {
            const at = k(x);
            if (at < 0.2 || at > 0.94) return;
            const long = h * (0.3 + n * 0.3);
            const [dark, edge] = at < 0.46 ? ["#1f527e", "#5fb0dc"] : ["#120d1a", "#2f2540"];
            for (let q = 0; q < long; q += 1) {
              const r = 22 * (1 - q / long) ** 1.2 + noise(q >> 3, 3, 3) * 2;
              b.rect(x - r, q, r * 2, 1, dark);
              b.rect(x - r, q, 2, 1, edge);
            }
          });
        },
      },
    ],
  };
};
// A handful of crystals growing out of the rock.
const GEMS = [["#1f8f8a", "#5fe0d0", "#d8fff8"], ["#6a4ab0", "#a77bff", "#ece0ff"], ["#2f6ab8", "#6ab8ff", "#e4f4ff"], ["#b0622e", "#ffb54d", "#fff1c8"], ["#b03a7c", "#ff8ad8", "#ffe4f6"]];
const gems = (look, size) => stamp(`gems:${look}:${size}`, size * 2 + 8, size * 2 + 4, (p) => {
  const [dark, base, light] = GEMS[look];
  const [cx, low] = [size + 4, p.h - 2];
  halo(p, cx, low - size * 0.6, size, base, 0.22);
  p.part((l) => {
    for (const [dx, lean, long] of [[-0.55, -0.42, 0.95], [0.55, 0.4, 1.05], [0.05, 0.06, 1.75]]) {
      const x = cx + dx * size * 0.6;
      const [tx, ty] = [x + lean * size * long * 0.6, low - size * long];
      const half = Math.max(1.5, size * 0.2);
      poly(l, [[x - half, low], [tx - half, ty + half * 1.8], [tx, ty], [tx + half, ty + half * 1.8], [x + half, low]], base);
      poly(l, [[x + half * 0.2, low], [tx + half * 0.2, ty + half], [tx + half, ty + half * 1.8], [x + half, low]], dark);
      poly(l, [[x - half, low], [tx - half, ty + half * 1.8], [tx, ty], [tx - half * 0.3, ty + half * 2], [x - half * 0.4, low]], light);
    }
  });
});
function iceSpike(b, x, y, high, half) {
  for (let q = 0; q < high; q += 1) {
    const r = half * (q / high);
    b.rect(x - r - 1, y - high + q, r * 2 + 2, 1, OUTLINE);
    b.rect(x - r, y - high + q, r * 2, 1, "#5fb4dc");
    b.rect(x - r, y - high + q, Math.max(1, r * 0.8), 1, "#c8f2ff");
    b.rect(x - r * 0.1, y - high + q, 1, 1, "#ffffff");
  }
}
const lantern = () => stamp("lantern", 13, 18, (p) => p.part((l) => {
  l.rect(5, 2, 3, 2, "#4a3a2a");
  l.rect(3, 4, 7, 2, "#7a5230");
  l.rect(3, 6, 7, 7, "#ffcf6b");
  l.rect(5, 7, 3, 5, "#fff6d0");
  l.rect(3, 13, 7, 2, "#7a5230");
}));
// A door or a window in the rock, far off, with light behind it.
const homeInRock = (look) => stamp(`rockhome:${look}`, 40, 34, (p) => {
  halo(p, 20, 22, 18, "#ffbf5f", 0.3);
  p.part((l) => {
    l.rect(6, 27, 28, 3, "#7a5230");
    if (look % 2) {
      blob(l, 20, 16, 7, 7, "#a8917a", 0);
      l.rect(13, 16, 14, 11, "#a8917a");
      blob(l, 20, 17, 5, 5, "#ffd28a", 0);
      l.rect(15, 17, 10, 10, "#ffbf5f");
      l.rect(19, 13, 2, 14, "#8a5a30");
    } else {
      blob(l, 12, 17, 4, 4, "#ffd28a", 0);
      l.rect(8, 17, 8, 5, "#ffbf5f");
      l.rect(22, 13, 9, 14, "#8a5a30");
      l.rect(23, 14, 7, 13, look ? "#b0622e" : "#3f7a72");
      l.rect(28, 20, 1, 2, "#ffcf4d");
    }
  });
  for (let q = 0; q < 6; q += 1) p.rect(7 + q * 5, 30, 1, 3, "#5a3a20");
});
// Deep in the ice: an old animal, an old ship. Seen through it, so they have the ice's colours.
const frozen = (kind) => stamp(`frozen:${kind}`, 92, 66, (p) => {
  const [deep, mid, pale] = ["#1f5c8c", "#2c74a6", "#a4e0f6"];
  if (kind === "mammoth") {
    blob(p, 46, 30, 27, 17, deep);
    blob(p, 70, 24, 13, 13, deep);
    blob(p, 68, 13, 8, 6, deep);
    for (const x of [24, 36, 54, 64]) p.rect(x, 40, 8, 22, x === 36 || x === 54 ? mid : deep);
    stroke(p, 80, 28, 84, 50, deep, 5);
    stroke(p, 84, 50, 90, 52, deep, 4);
    for (let q = 0; q < 16; q += 1) p.rect(76 + q * 0.9, 36 + Math.sin(q / 5) * 7, 2, 2, pale);
    for (let q = 0; q < 26; q += 1) p.rect(20 + q * 2, 42 + noise(q, 3, 3) * 7, 1, 5, deep);
    p.rect(75, 20, 2, 2, pale);
    stroke(p, 20, 26, 16, 42, deep, 2);
  } else {
    poly(p, [[8, 40], [84, 36], [74, 58], [20, 60]], deep);
    p.rect(8, 40, 76, 2, pale);
    for (let q = 0; q < 4; q += 1) stroke(p, 14 + q, 45 + q * 4, 78 - q * 2, 42 + q * 4, mid);
    stroke(p, 44, 40, 48, 4, deep, 3);
    stroke(p, 28, 14, 66, 12, deep, 2);
    poly(p, [[30, 15], [64, 13], [58, 32], [36, 30]], mid);
    stroke(p, 84, 36, 90, 26, deep, 3);
  }
  for (let q = 0; q < 5; q += 1) for (let r = 0; r < 60; r += 1) if (r % 9 < 7) p.px(8 + q * 20 + r * 0.3, 62 - r, withAlpha("#e4fbff", 0.34));
});

// ---------------------------------------------------------------- the rocket line: out of the night city, into the morning, to the Moon

// Where the rocket stands on the ground, and where it flies: the y of its engines.
export const padOf = (h) => ({ pad: h - Math.round(clamp(h * 0.155, 28, 42)), fly: Math.max(150, Math.round(h * 0.73)) });
const NIGHT = ["#0b0920", "#1b1140", "#3a1c5e", "#8a357f"];
SCENERY.rocket = (env) => {
  const { w, h, u } = env;
  const { pad } = padOf(h);
  const mid = w / 2;
  const cloudy = (k, from, to) => between(k, from, from + 0.05) * (1 - between(k, to - 0.05, to));
  return {
    up: true, moods: [0, 0.17, 0.33, 0.47], skyDepth: 0.02, pose: 0.66,
    suns: [[0.1, "neon"], [0.2, "sky"], [0.4, "sky"], [0.5, "space"], [0.86, "space"], [0.95, "orbit"]], open: (m) => m < 0.4,
    day: (m) => (m === 0.33 ? ["#070a20", "#142a68", "#2f6ab8", "#a4dcf4"] : ["#5fa8dc", "#8ccaf0", "#c4e6f4", "#f0f2e4"]), horizon: h * 0.8,
    // three seconds on the pad, then faster and faster; it comes down gently
    pace: (k, dir) => (dir > 0 ? (k < 0.15 ? 0 : glideOf((k - 0.15) / 0.85, 0.4, 0.3)) : k < 0.07 ? 0 : glideOf((k - 0.07) / 0.93, 0.3, 0.42)),
    sky(b, m) {
      heaven(b, { 0: NIGHT, 0.17: ["#1a2560", "#4a4a98", "#c06a90", "#ffbf7a"], 0.33: ["#070a20", "#142a68", "#2f6ab8", "#a4dcf4"], 0.47: ["#05040d", "#07070f", "#0a0a18", "#05040d"] }[m]);
      if (!b.clear) starfield(b.grid, (b.w * h) / (m === 0.47 ? 330 : m === 0.17 ? 1600 : 700), 6, { to: h * { 0: 0.7, 0.17: 0.3, 0.33: 0.5, 0.47: 1 }[m] });
      if (m === 0.17 && !b.clear) for (const [r, color] of [[17, withAlpha("#ffe9b4", 0.35)], [11, "#fff3cc"]]) blob(b, w * 0.78, h * 0.86, r * u, r * u, color);
      if (m === 0.47) for (let i = 0; i < 260; i += 1) {
        // the milky way
        const along = noise(i, 1, 40) * b.w;
        b.rect(along, h * 0.75 - along * 0.42 + (noise(i, 2, 40) + noise(i, 3, 40) - 1) * 34 * u, 1, 1, ["#3a3f70", "#5a5390", "#8d93b8", "#4a3a6e"][i % 4]);
      }
    },
    strips: [
      {
        name: "city", depth: 0.3, axis: "y",
        paint(b) {
          const low = b.span + h;
          if (b.y1 < low - h) return;
          const flat = { ...b, x0: 0, x1: w };
          for (const [base, wide, big, seed, color] of [[low - 34, 15 * u, 92 * u, 21, "#2a1b50"], [low - 20, 21 * u, 74 * u, 33, "#1c1238"]]) skyline(flat, () => 1, { base, wide, big, seed, tones: fade(color, color), windows: fade("#ffe07a", "#ffe07a"), density: () => 0.95, signs: base > low - 30, u });
          b.rect(0, low - 21, w, 24, "#150e2b");
        },
      },
      {
        // clouds with the light of the city from below, then with the morning on them
        name: "clouds", depth: 0.62, axis: "y",
        paint(b, k) {
          upward(b, 15 * u, 41, 60 * u, (y, n, i, q) => {
            const at = k(y);
            if (cloudy(at, 0.1, 0.4) < q) return;
            const [light, dark] = at < 0.2 ? ["#5a3f80", "#3a2560"] : at < 0.29 ? ["#ffd9b8", "#b87aa0"] : ["#ffffff", "#a9c8e8"];
            cloud(b, n * w, y, (22 + q * 34) * u * 0.8, light, dark, i);
          });
        },
      },
      {
        name: "pad", depth: 1, axis: "y",
        paint(b) {
          const low = b.span + h;
          const y = low - h + pad;
          if (b.y1 < y - 190) return;
          // the tower that lets go of the rocket
          const x = Math.round(mid - 62);
          for (let q = 0; q < 172; q += 1) {
            b.rect(x, y - q, 3, 1, "#554c86");
            b.rect(x + 17, y - q, 3, 1, "#3a3462");
            b.rect(x + ((q * 17) / 14) % 17, y - q, 2, 1, "#443d70");
            b.rect(x + 17 - (((q * 17) / 14) % 17), y - q, 2, 1, "#443d70");
            if (q % 14 === 0) b.rect(x, y - q, 20, 1, "#6a61a0");
          }
          for (const q of [46, 92, 138]) {
            b.rect(x + 18, y - q - 4, 22, 6, OUTLINE);
            b.rect(x + 18, y - q - 3, 21, 4, "#8a83b8");
            b.rect(x + 18, y - q - 3, 21, 1, "#e4e4f5");
            b.rect(x + 37, y - q - 3, 2, 4, "#ff5fa2");
          }
          halo(b, x + 10, y - 176, 14, "#ff5fa2", 0.5);
          b.rect(x + 8, y - 180, 4, 7, "#ff5fa2");
          b.stamp(sign("ORBIT", "#6ff0dc"), x - 40, y - 128);
          // floodlights
          for (const side of [-1, 1]) {
            const fx = Math.round(mid + side * w * 0.36);
            b.rect(fx, y - 66, 3, 66, "#3a3462");
            b.rect(fx - 8, y - 74, 19, 9, OUTLINE);
            for (let q = 0; q < 3; q += 1) b.rect(fx - 6 + q * 6, y - 72, 4, 5, "#fff6d0");
            halo(b, fx + 1, y - 70, 26, "#fff1a8", 0.3);
            for (let q = 0; q < 66; q += 1) b.rect(side > 0 ? fx - 6 - q * 1.5 : fx + 6 + q * 0.5, y - 68 + q, q + 2, 1, withAlpha("#fff1a8", 0.09));
          }
          // the ground, and the platform with its lamps
          b.rect(0, y + 9, w, 60, "#231d42");
          for (let q = 0; q < w; q += 1) for (let r = 0; r < 34; r += 1) if (noise(q >> 2, r, 5) > 0.86) b.px(q, y + 11 + r, "#2e2858");
          for (let q = 0; q < w; q += 26) b.rect(q, y + 27, 13, 2, "#8d84b8");
          b.rect(mid - 49, y - 1, 98, 14, OUTLINE);
          b.rect(mid - 48, y, 96, 5, "#8a83b8");
          b.rect(mid - 48, y, 96, 1, "#e4e4f5");
          b.rect(mid - 48, y + 5, 96, 7, "#3a3462");
          for (let q = 0; q < 12; q += 1) b.rect(mid - 46 + q * 8, y + 7, 4, 3, q % 2 ? "#ffcf4d" : "#16121f");
          b.rect(mid - 22, y, 44, 5, "#1a1530");
          for (const [part, kind, v] of [[0.08, "lamp", 0], [0.2, "tree", 1], [0.92, "lamp", 1], [0.8, "bush", 2]]) b.stamp(prop(kind, "neon", v), w * part, y + 24 - { lamp: 32, tree: 40, bush: 16 }[kind]);
        },
      },
      {
        name: "wisps", depth: 1.35, axis: "y", front: true,
        paint(b, k) {
          upward(b, 210, 47, 60, (y, n, i, q) => {
            const at = k(y);
            if (at < 0.1 || at > 0.38) return;
            const [cx, rx] = [q * w, (60 + n * 60) * u * 0.6];
            for (let yy = -rx * 0.26; yy < rx * 0.26; yy += 1) {
              const half = rx * Math.sqrt(1 - (yy / (rx * 0.26)) ** 2);
              for (let xx = Math.round(-half); xx < half; xx += 1) {
                const [X, Y] = [Math.round(cx + xx), Math.round(y + yy)];
                if (Math.min(1, (half - Math.abs(xx)) / 22) * 8 > BAYER[((Y & 3) << 2) | (X & 3)]) b.put(X, Y, at < 0.2 ? 0x90a07a7a : 0xa0ffffff);
              }
            }
          });
        },
      },
      {
        // the Moon's ground, coming up from below in the last part of the way
        name: "moon", depth: 0.02, y: h, h: 158, suns: [[0, "orbit"]],
        lift: (c) => -(h - pad + 110) * ease(between(c, 0.87, 1)),
        paint(b) {
          const top = (x) => 100 + 7 * wave(x, 2, 23) - 9 * wave(x, 5, 60);
          ridge(b, () => 0, { base: 104, high: 24, shape: (x) => wave(x, 8, 34), tones: fade("#6d717e", "#6d717e"), rim: fade("#8b8f9c", "#8b8f9c") });
          for (const [part, kind, bw, bh, seed] of [[0.06, "house", 60, 56, 2], [0.8, "hall", 88, 60, 3], [0.24, "hut", 40, 42, 4], [0.99, "house", 56, 56, 5]]) b.stamp(house(kind, "orbit", bw, bh, seed), w * part - 20, 110 - bh);
          soil(b, () => 0, { top, tones: ["#8b8f9c", "#838794", "#6d717e", "#a6aab6"].map((color) => fade(color, color)), seed: 5 });
          along(b, 36, 9, 30, (x, n, i) => {
            const y = 114 + (Math.abs(i) % 3) * 9 + n * 5;
            const r = 4 + n * 8;
            blob(b, x, y, r, r * 0.4, "#6d717e");
            blob(b, x + 1, y + 1, r * 0.8, r * 0.28, "#5a5e6b");
            b.rect(x - r * 0.6, y - r * 0.4 - 1, r * 1.2, 1, "#a6aab6");
          });
          const x = Math.round(mid);
          b.rect(x - 49, 109, 98, 13, OUTLINE);
          b.rect(x - 48, 110, 96, 5, "#d4d8e2");
          b.rect(x - 48, 110, 96, 1, "#ffffff");
          b.rect(x - 48, 115, 96, 6, "#6b7079");
          for (let q = 0; q < 12; q += 1) b.rect(x - 46 + q * 8, 116, 4, 3, q % 2 ? "#f08a3c" : "#3d4150");
          for (const q of [-46, 43]) halo(b, x + q, 108, 12, "#7dd3fc", 0.5), b.rect(x + q, 106, 3, 4, "#c8f4ff");
        },
      },
    ],
  };
};
const sign = (label, color) => stamp(`sign:${label}:${color}`, 34, 15, (p) => {
  halo(p, 17, 7, 15, color, 0.3);
  p.part((l) => l.rect(2, 2, 30, 11, "#17132b"));
  for (const y of [2, 12]) p.rect(2, y, 30, 1, color);
  for (const x of [2, 31]) p.rect(x, 2, 1, 11, color);
  text(p, label, 17 - Math.floor(textWidth(label, "3x5") / 2), 5, "#ffffff", { font: "3x5" });
});
// Pulls away and slows down again: how far one is after a part k of the time, with a and b of it to get going and to stop.
export function glideOf(k, a = 0.12, b = 0.12) {
  const all = 1 - a / 2 - b / 2;
  const at = k < a ? (k * k) / (2 * a) : k < 1 - b ? k - a / 2 : all - ((1 - k) * (1 - k)) / (2 * b);
  return at / all;
}

// ---------------------------------------------------------------- in space

// The Earth or the Moon with radius r, as much of it as a view of w × h can show: its top is in the middle of the picture's
// upper edge, less 6 px of air. The light comes from the upper left; on the dark side the cities are lit.
const LANDS = [["#2f6ab8", "#255a9e", "#4a8fd4"], ["#4f8f43", "#3f7a3a", "#7ab05a"], ["#c9a868", "#a98a50", "#e2c88c"]].map((list) => list.map(P));
export function globe(kind, r, w, h) {
  const half = Math.round(Math.min(r + 6, w * (r > w * 0.6 ? 0.66 : 0.8)));
  const high = Math.round(Math.min(2 * r + 12, r > w * 0.6 ? h * (kind === "moon" ? 0.74 : 0.62) : h));
  return stamp(`globe:${kind}:${Math.round(r)}:${half}x${high}`, half * 2, high, (p) => {
    const cy = r + 6;
    const night = P("#0a0c22");
    const late = kind === "earth-night"; // the Sun is behind it: a thin ring of air, and the cities
    const craters = kind === "moon" ? Array.from({ length: 30 }, (_, i) => {
      const a = noise(i, 1, 8) * TAU;
      const z = 0.15 + 0.85 * Math.sqrt(noise(i, 2, 8));
      const d = Math.sqrt(1 - z * z);
      return [Math.cos(a) * d, Math.sin(a) * d, z, 0.03 + noise(i, 3, 8) ** 2 * 0.13];
    }) : [];
    const gray = ["#8b8f9c", "#a6aab6", "#c6cad5", "#6d717e", "#5a5e6b", "#e6e9f0"].map(P);
    const [cloudy, air] = [P("#ffffff"), P("#8fd0ff")];
    const detail = Math.max(1.6, 46 / Math.sqrt(r)); // far off, the lands are drawn in bigger strokes
    const wide = r > 90 ? 2 : 1; // px that share one look at the lands: near by, that's enough
    let [land, veil, dry] = [0, 0, 0];
    let row = [];
    for (let y = 0; y < high; y += 1) for (let x = 0; x < half * 2; x += 1) {
      const nx = (x + 0.5 - half) / r;
      const ny = (y + 0.5 - cy) / r;
      if (x === 0) row = craters.filter(([, cyy, , size]) => Math.abs(ny - cyy) < size * 1.5);
      const d2 = nx * nx + ny * ny;
      const dots = BAYER[((y & 3) << 2) | (x & 3)] / 16;
      if (d2 >= 1) {
        const out = (Math.sqrt(d2) - 1) * r;
        if (kind !== "moon" && out < 6 && (1 - out / 6) * (0.75 - nx * 0.5 - ny * 0.5) > dots) p.data[y * p.w + x] = out < 1.6 ? 0xe0ffd890 : 0x70ffb060;
        continue;
      }
      const nz = Math.sqrt(1 - d2);
      const sun = late ? -0.2 - nx * 0.3 - ny * 0.3 - nz : -nx * 0.55 - ny * 0.42 + nz * 0.62;
      const [u, v] = [nx * (1 + 0.7 * d2), ny * (1 + 0.4 * d2)]; // the lands get narrower towards the edge
      let color;
      if (kind !== "moon") {
        if (x % wide === 0) {
          land = smooth(u * 118 + 198, v * 150 + 270, 58, 3) * 0.68 + smooth(u * 118 + 198, v * 150 + 270, 19, 4) * 0.32;
          veil = smooth(u * 130 + v * 60 + 300, v * 290 + 510, 40, 9) * 0.65 + smooth(u * 118 + 198, v * 340 + 600, 14, 10) * 0.35;
          dry = land < 0.53 ? 0 : smooth(u * 118 + 198, v * 150 + 270, 34, 7);
        }
        const wet = land < 0.53;
        color = LANDS[wet ? 0 : dry > 0.6 ? 2 : 1][land > 0.62 || (wet && land < 0.36) ? 1 : (wet ? land > 0.49 : land < 0.56) ? 2 : 0];
        if (Math.abs(ny) > 0.86 + dots * 0.06) color = cloudy;
        if (veil > 0.62 + dots * 0.03) color = blend(color, cloudy, 0.85);
        if (sun < 0.12 - dots * 0.14) color = !wet && sun < 0 && noise(Math.floor((u * 118) / detail), Math.floor((v * 150) / detail), 12) > (late ? 0.8 : 0.88) ? P("#ffcf6b") : blend(color, night, sun < -0.14 ? 0.9 : 0.62);
        else if (d2 > 0.86 + dots * 0.08) color = blend(color, air, 0.42);
        if (late && d2 > 0.95 - dots * 0.05 && nx + ny < 0.5) color = blend(color, air, 0.5);
      } else {
        if (x % wide === 0) land = smooth(u * 130 + 400, v * 130 + 400, 52, 5) * 0.7 + smooth(u * 130 + 400, v * 130 + 400, 17, 6) * 0.3;
        color = gray[land > 0.6 ? 0 : land > 0.4 ? 1 : 2];
        for (const [cx, cyy, cz, size] of row) {
          const near = 1 - (nx * cx + ny * cyy + nz * cz);
          if (near > size * size) continue;
          const lee = nx - cx + ny - cyy < 0;
          color = near > size * size * 0.8 ? (lee ? gray[3] : gray[5]) : lee ? gray[4] : gray[3];
          break;
        }
        if (sun < 0.1 - dots * 0.16) color = blend(color, night, sun < -0.16 ? 0.88 : 0.55);
      }
      p.data[y * p.w + x] = color;
    }
  });
}
const SATELLITE = (look) => stamp(`satellite:${look}`, 48, 30, (p) => p.part((l) => {
  for (const x of [2, 32]) {
    l.rect(x, 9, 14, 11, look ? "#2f5fb3" : "#3a3f8a");
    for (let q = 0; q < 14; q += 4) l.rect(x + q, 9, 1, 11, "#a7c8ff");
    l.rect(x, 14, 14, 1, "#a7c8ff");
  }
  l.rect(16, 13, 16, 3, "#8a8fa0");
  l.rect(19, 7, 10, 15, look ? "#ffcf4d" : "#e4e8f0");
  l.rect(27, 7, 2, 15, look ? "#c8902a" : "#9aa1ad");
  l.rect(19, 12, 10, 1, "#6b7079");
  blob(l, 24, 4, 5, 3, "#ffffff", 0);
  l.rect(23, 4, 2, 4, "#9aa1ad");
  l.px(24, 24, "#ff5a6a");
}));
const SPACEROCK = (look) => stamp(`spacerock:${look}`, 34, 30, (p) => p.part((l) => {
  const r = [13, 10, 8][look];
  for (let q = 0; q < 26; q += 1) {
    const a = (q / 26) * TAU;
    blob(l, 17 + Math.cos(a) * r * 0.4, 15 + Math.sin(a) * r * 0.36, r * (0.55 + noise(q, look, 3) * 0.14), r * (0.5 + noise(q, look, 4) * 0.14), "#7a6a72");
  }
  blob(l, 17 - r * 0.24, 15 - r * 0.26, r * 0.62, r * 0.5, "#9a8890");
  blob(l, 17 - r * 0.4, 15 - r * 0.45, r * 0.3, r * 0.2, "#c4b0b4");
  for (const [x, y, s] of [[0.3, 0.1, 0.2], [-0.2, 0.3, 0.16], [0.1, -0.35, 0.12]]) blob(l, 17 + x * r, 15 + y * r, s * r, s * r * 0.8, "#54464e");
}));
const BALLOON = (look) => stamp(`balloon:${look}`, 34, 46, (p) => p.part((l) => {
  const [a, c] = [["#ff5fa2", "#ffcf4d"], ["#6ff0dc", "#3d6ad9"]][look % 2];
  for (let y = -15; y <= 16; y += 1) {
    const half = y < 4 ? 15 * Math.sqrt(1 - (y / 15.5) ** 2) : 15 * (1 - (y - 4) / 17);
    for (let x = Math.round(-half); x < half; x += 1) l.px(17 + x, 17 + y, Math.floor((x / Math.max(1, half) + 1) * 2.5) % 2 ? a : x > half * 0.5 ? mix(c, "#1c1236", 0.25) : c);
  }
  l.rect(14, 38, 7, 5, "#8a5a30");
  l.rect(14, 33, 1, 5, "#5a3a20");
  l.rect(20, 33, 1, 5, "#5a3a20");
}));
export const inTheWay = (kind, look) => ({ satellite: SATELLITE, spacerock: SPACEROCK, balloon: BALLOON })[kind](look);

// A small rocket of somebody else's, nose up.
export const otherRocket = (look, frame) => stamp(`otherrocket:${look}:${frame}`, 24, 62, (p) => {
  const [hull, trim] = [["#f4f6fa", "#f08a3c"], ["#ffcf4d", "#2f5fb3"], ["#c8402e", "#ffffff"], ["#6ff0dc", "#8b55c9"]][look % 4];
  for (let q = 0; q < 18 + frame * 4; q += 1) p.rect(12 - 3 * (1 - q / 26), 41 + q, Math.max(1, 6 * (1 - q / 26)), 1, q < 6 ? "#ffffff" : q < 13 ? "#ffe07a" : "#ff8a3c");
  p.part((l) => {
    poly(l, [[7, 30], [3, 41], [8, 40]], trim);
    poly(l, [[17, 30], [21, 41], [16, 40]], mix(trim, "#1c1236", 0.3));
    for (let y = 4; y < 41; y += 1) {
      const half = y < 16 ? 5 * Math.sin(((y - 3) / 13) * (Math.PI / 2)) : 5;
      l.rect(12 - half, y, half * 2, 1, y < 12 ? trim : hull);
      l.rect(12 + half * 0.4, y, half * 0.6, 1, mix(y < 12 ? trim : hull, "#1c1236", 0.28));
    }
    l.rect(10, 18, 4, 4, "#8fe3ff");
    l.rect(7, 30, 10, 2, trim);
  });
});
// Something round with small lights, and somebody in it who waves. frame 0–3.
export const saucer = (frame) => stamp(`saucer:${frame}`, 64, 44, (p) => {
  halo(p, 32, 34, 20, "#7dff8a", 0.24);
  p.part((l) => {
    blob(l, 32, 20, 14, 14, "#bff4ff", 0);
    blob(l, 32, 25, 28, 8, "#8d95b8");
    blob(l, 32, 23, 27, 6, "#c6cad5");
    blob(l, 28, 21, 16, 2.4, "#ffffff");
    blob(l, 32, 32, 12, 4, "#6b7098");
  });
  blob(p, 32, 20, 12, 12, "#2f4a6a", 0);
  // the one inside
  blob(p, 32, 14, 6, 5, "#7dd87a");
  p.rect(29, 17, 7, 4, "#5fb85c");
  for (const x of [28, 33]) p.rect(x, 12, 3, 4, "#16121f"), p.px(x + 2, 12, "#ffffff");
  p.rect(31, 17, 2, 1, "#2f6a34");
  for (const x of [28, 36]) p.rect(x, 7, 1, 3, "#7dd87a"), p.px(x, 6, "#ffcf4d");
  const up = frame % 2 ? -3 : 0;
  stroke(p, 36, 19, 41, 15 + up, "#7dd87a", 2);
  p.rect(41, 12 + up, 3, 3, "#7dd87a");
  blob(p, 26, 13, 2, 4, withAlpha("#ffffff", 0.35));
  for (let q = 0; q < 6; q += 1) p.rect(10 + q * 8, 26 + (q === 0 || q === 5 ? -1 : 1), 3, 2, (q + frame) % 3 === 0 ? "#fff6a8" : (q + frame) % 3 === 1 ? "#ff8ad8" : "#7dff8a");
});
export const spaceStation = (frame) => stamp(`station:${frame}`, 150, 74, (p) => {
  p.part((l) => {
    for (const x of [4, 104]) for (const y of [8, 42]) {
      l.rect(x, y, 42, 20, "#2f4a9a");
      for (let q = 0; q < 42; q += 7) l.rect(x + q, y, 1, 20, "#8fb0f0");
      l.rect(x, y + 10, 42, 1, "#8fb0f0");
      l.rect(x, y, 42, 1, "#ffcf4d");
    }
    l.rect(24, 34, 102, 4, "#8a8fa0");
    l.rect(24, 34, 102, 1, "#e4e8f0");
    l.rect(24, 28, 3, 14, "#8a8fa0");
    l.rect(123, 28, 3, 14, "#8a8fa0");
    l.rect(52, 26, 46, 20, "#e8ebf2");
    l.rect(52, 26, 46, 4, "#ffffff");
    l.rect(52, 41, 46, 5, "#aab0be");
    blob(l, 52, 36, 5, 10, "#d4d8e2");
    blob(l, 98, 36, 5, 10, "#aab0be");
    l.rect(68, 12, 14, 48, "#d4d8e2");
    l.rect(78, 12, 4, 48, "#aab0be");
    blob(l, 75, 12, 7, 6, "#f08a3c", 0);
    blob(l, 75, 60, 7, 6, "#8a8fa0");
  });
  for (let q = 0; q < 5; q += 1) p.rect(55 + q * 9, 33, 5, 5, q === frame ? "#fff6d0" : "#8fe3ff");
  p.rect(74, 4, 2, 3, frame % 2 ? "#ff5a6a" : "#7a2a3a");
});

// ---------------------------------------------------------------- the night train: suburbs, a valley on arches, the furnaces

export const railOf = (h) => Math.round(h * 0.82); // the y of the rails
export const ROOF = 45; // px from there up to the roof of a carriage
const VALLEY = [0.36, 0.63];
SCENERY["night-train"] = (env) => ({ ...trainScene(env, NIGHTLY), byDay: trainScene(env, DAILY) });
// The open country between the city and the furnaces has two versions, because by day a valley is more than a lit night.
const NIGHTLY = {
  far: { 0.27: ["#16264a", "#2c4676"], 0.6: ["#3f2018", "#7a3c22"] }, mid: { 0.27: "#122040", 0.6: "#2c1814" }, rim: "#8fa0ff", hills: ["#17294c", "#1c3158", "#152647"], glint: "#a8c4ff",
  bends: ["#34578f", "#8fb4e8"], hut: ["#0f1c38", "#27406e", "#ffd98a", "#ffb54d"], village: ["#1a2a4c", "#24365c", "#ffd98a"], tree: ["#101a30", "#16284a", "#22406a"],
  land: [["#1c2a44", "#33261f"], ["#20304c", "#3a2b22"], ["#142036", "#241a17"], ["#33507a", "#5a4030"]], river: ["#6f9ad0", "#1a3560", "#244a80"], leaves: [["#0c1836", 0.68], ["#2a140c", 0.66]],
  stone: [["#4a5a7c", "#6a5a52"], ["#33425f", "#4a3d3a"], ["#7a8fb8", "#927c6c"]], bush: "#0a1226",
};
const DAILY = {
  far: { 0.27: ["#93b4c8", "#bcd4dc"], 0.6: ["#b09070", "#ccae88"] }, mid: { 0.27: "#7fa67c", 0.6: "#a08c5c" }, rim: "#ffffff", hills: ["#86b468", "#73a458", "#64964c"], glint: "#f4ffd8",
  bends: ["#5fa8d8", "#d4eef8"], hut: ["#f0e2c8", "#c8603e", "#5f8fa8", "#5f8fa8"], village: ["#efe0c6", "#b8543a", "#5f8fa8"], tree: ["#6b4a2a", "#3f7a3a", "#6ba650"],
  land: [["#5b9446", "#9a8850"], ["#69a250", "#a8945a"], ["#477c38", "#7c6c40"], ["#8cc062", "#c0ac70"]], river: ["#b4e2f2", "#3578ac", "#4a94c8"], leaves: [["#ffffff", 0], ["#8a5a30", 0.18]],
  stone: [["#a2a0a8", "#a08c7c"], ["#807e8a", "#7a685c"], ["#cac8ce", "#c4ac94"]], bush: "#2f6230",
};
function trainScene(env, tint) {
  const { w, h, gy, u } = env;
  const rail = railOf(h);
  const valley = (k) => between(k, VALLEY[0] - 0.05, VALLEY[0] + 0.05) * (1 - between(k, VALLEY[1] - 0.05, VALLEY[1] + 0.05));
  const heavens = { 0: ["#0b0920", "#1b1140", "#3a1c5e", "#7a2f7c"], 0.27: ["#070a1e", "#0f1a3c", "#1d3260", "#35507e"], 0.6: ["#120c18", "#331a22", "#6b3322", "#b0602c"], 0.8: ["#2c140b", "#5e2c14", "#a2541f", "#e59a45"] };
  const land = [["#231d42", "#6b4022", "#7a4a26"], ["#2a234f", "#744728", "#8a5630"], ["#18142e", "#4f2f1a", "#5a341a"], ["#3a3266", "#96623a", "#a8703e"]].map(([city, forge, end], i) => fade([0, city], [0.3, tint.land[i][0]], [0.6, tint.land[i][1]], [0.8, forge], [1, end]));
  return {
    moods: [0, 0.27, 0.6, 0.8], skyDepth: 0.05, skyHigh: gy + 12, glide: [0.1, 0.12], pose: 0.5,
    suns: [[0.14, "neon"], [0.28, "vale"], [0.54, "vale"], [0.78, "rust"]], rides: [[0, "vale"]], day: (m) => ({ 0.6: ["#7f9cb8", "#b4b8b4", "#e0c8a0", "#f4d8a0"], 0.8: heavens[0.8] })[m] ?? ["#6db7e6", "#97d2f1", "#c9ebf4", "#eef7e6"],
    sky(b, m) {
      heaven(b, heavens[m]);
      if (m < 0.7 && !b.clear) starfield(b.grid, (b.w * (m === 0.27 ? 1.4 : 0.6)) / 4, 5, { to: gy * (m === 0.6 ? 0.4 : 0.8) });
      if (m === 0.27 && !b.clear) {
        halo(b, w * 0.66, gy * 0.34, 34 * u, "#cfe4ff", 0.2);
        blob(b, w * 0.66, gy * 0.34, 11 * u, 11 * u, "#e8f0ff");
        for (const [dx, dy, r] of [[-4, -2, 3], [3, 3, 2.4], [2, -5, 1.6]]) blob(b, w * 0.66 + dx * u, gy * 0.34 + dy * u, r * u, r * u * 0.9, "#c2d0ea");
      }
      along(b, 66 * u, 7, 30 * u, (x, n, i) => m > 0.5 && cloud(b, x, gy * (0.16 + n * 0.3), (12 + n * 9) * u, m < 0.7 ? "#4a2a26" : "#6d3a20", m < 0.7 ? "#2a1a20" : "#4a2413", i));
      if (m === 0) skyline(b, () => 0.9, { base: gy + 8, wide: 11 * u, big: 72 * u, seed: 21, tones: fade("#241548", "#241548"), windows: fade("#8a6f4c", "#8a6f4c"), density: () => 0.9, u });
      else ridge(b, () => 0, { base: gy + 6, high: (m === 0.27 ? 34 : 20) * u, shape: (x) => (m === 0.27 ? peaks(x, 4, 36 * u) : 0.3 + 0.7 * wave(x, 3, 22 * u)), tones: fade((tint.far[m] ?? ["#7c431f"])[0], "#000000"), rim: fade((tint.far[m] ?? ["", "#a45c2c"])[1], "#000000") });
      if (m >= 0.6) chimneys(b, () => 0, gy + 8, u, true);
    },
    strips: [
      {
        name: "mid", depth: 0.24, y: 0, h, mood: true, // seen through the arches too
        paint(b, k, m) {
          const color = { 0: "#1c1238", 0.8: "#4a2614", ...tint.mid }[m];
          ridge(b, () => 0, { base: gy + 9 * u, high: 11 * u, shape: (x) => 0.3 + 0.7 * wave(x, 4, 24 * u), tones: fade(color, color), rim: fade(mix(color, tint.rim, 0.16), "#000000") });
          skyline(b, k, { base: gy + 10 * u, wide: 13 * u, big: 50 * u, seed: 33, tones: fade([0, "#1a1036"], [1, "#1a1036"]), windows: fade("#ffe07a", "#ffe07a"), density: (at) => 0.86 - 1.2 * between(at, 0.02, 0.32), signs: false, u });
          // the valley by moonlight: lines of hills, a village down there, the river's bends
          if (m === 0.27) {
            for (const [low, high, seed, tone] of [[24, 9, 11, tint.hills[0]], [36, 11, 13, tint.hills[1]], [50, 12, 17, tint.hills[2]]]) ridge(b, () => 0, { base: gy + low * u, high: high * u, shape: (x) => 0.2 + 0.8 * wave(x, seed, 19 * u), tones: fade(tone, tone), rim: fade(mix(tone, tint.glint, 0.2), tone) });
            for (let i = 0; i < 9; i += 1) for (let x = b.x0; x < b.x1; x += 1) if (noise(x >> 2, i, 9) > 0.35 && wave(x + i * 30, 5, 40) > 0.45) b.put(x, Math.round(gy + (28 + i * 3) * u + 4 * u * Math.sin(x / (21 * u) + i * 0.3)), P(tint.bends[i % 3 ? 0 : 1]));
            along(b, 9 * u, 19, 10 * u, (x, n, i, q) => {
              if (k(x) < 0.26 || k(x) > 0.7 || n < 0.4) return;
              const y = Math.round(gy + (18 + q * 30) * u);
              b.rect(x, y, 5 * u, 3 * u, tint.hut[0]);
              for (let r = 0; r < 2 * u; r += 1) b.rect(x - u + r, y - r, 7 * u - r * 2, 1, tint.hut[1]);
              b.rect(x + u, y + u, u, u, tint.hut[2]);
              if (q > 0.5) b.rect(x + 3 * u, y + u, u, u, tint.hut[3]);
            });
          }
          along(b, 17 * u, 16, 24 * u, (x, n, i, q) => {
            const at = k(x);
            if (at > 0.24 && at < 0.62) {
              // villages asleep: a few windows, dark trees
              if (q > 0.72) {
                b.rect(x, gy + (4 + n * 5) * u, 7 * u, 4 * u, tint.village[0]);
                for (let r = 0; r < 3 * u; r += 1) b.rect(x - u + r, gy + (4 + n * 5) * u - r, 9 * u - r * 2, 1, tint.village[1]);
                b.rect(x + 2 * u, gy + (5.4 + n * 5) * u, 1.6 * u, 1.4 * u, tint.village[2]);
              } else farTree(b, x, gy + (9 + n * 5) * u, (8 + n * 6) * u, tint.tree, q > 0.4 ? "pine" : "round");
            } else if (at > 0.68) sawtooth(b, x, gy + (9 + n * 3) * u, n, u, i);
          });
          // furnaces with their mouths open: the glow climbs the smoke
          along(b, 86 * u, 18, 60 * u, (x, n, i) => {
            if (k(x) < 0.66) return;
            const y = Math.round(gy + 11 * u);
            const [fw, fh] = [Math.round(15 * u), Math.round((24 + n * 10) * u)];
            halo(b, x + fw / 2, y - 6 * u, Math.round(26 * u), "#ff8a3c", 0.4);
            for (let q = 0; q < fh; q += 1) {
              const half = (0.32 + 0.2 * Math.max(0, q / fh - 0.35)) * fw;
              b.rect(x + fw / 2 - half, y - fh + q, half * 2, 1, q % 7 === 0 ? "#6b3819" : "#3a1d10");
              b.rect(x + fw / 2 - half, y - fh + q, Math.max(1, u), 1, "#8a4a22");
            }
            blob(b, x + fw / 2, y - 3 * u, 4.4 * u, 5 * u, "#ff8a3c", 3 * u);
            blob(b, x + fw / 2, y - 2 * u, 3 * u, 3.4 * u, "#ffe07a", 2 * u);
            for (let q = 0; q < 7; q += 1) blob(b, x + fw / 2 + q * q * 0.8 * u, y - fh - (2 + q * 4) * u, (2 + q * 1.1) * u, (1.6 + q * 0.8) * u, q < 2 ? "#c9602a" : q < 4 ? "#7a3c22" : "#55301f");
          });
        },
      },
      {
        name: "near", depth: 0.58, y: 0, h, mood: true,
        paint(b, k, m) {
          const top = (x) => Math.round(gy + 12 * u + valley(k(x)) * (h - gy - 12 * u - h * 0.09) + 2 * wave(x, 3, 30));
          soil(b, (x) => k(x) * 0.6 + m * 0.4, { top, tones: land, seed: 7 });
          // the river at the bottom of the valley
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            const deep = between(at, 0.43, 0.46) * (1 - between(at, 0.54, 0.57));
            if (deep) for (let y = Math.round(top(x) + 4 + (1 - deep) * 20); y < h; y += 1) b.put(x, y, P(tint.river[noise(x >> 3, y, 4) > 0.8 ? 0 : noise(x >> 2, y, 5) > 0.7 ? 1 : 2]));
          }
          along(b, 92, 41, 130, (x, n, i, q) => {
            const at = k(x + 40);
            const y = top(x + 30) + 8;
            if (at < 0.3) {
              const [kind, bw, bh] = [["block", 72, 88], ["house", 48, 56], ["shop", 60, 58], ["block", 64, 76]][Math.abs(i) % 4];
              if (q > at) b.stamp(house(kind, "neon", bw, bh, 1 + (Math.abs(i) % 6)), x, y - bh);
            } else if (at > 0.7) {
              const [kind, bw, bh] = [["hall", 100, 72], ["house", 48, 54], ["tower", 48, 96], ["hall", 88, 66]][Math.abs(i) % 4];
              b.stamp(house(kind, "rust", bw, bh, 1 + (Math.abs(i) % 5)), x, y - bh, { light: { color: "#2a120a", amount: 0.3 } });
            }
          });
          // a second street, nearer to the track
          along(b, 118, 44, 90, (x, n, i, q) => {
            const at = k(x + 40);
            if ((at > 0.29 && at < 0.72) || rail - gy - 12 * u < 40) return;
            const y = Math.round(top(x + 30) + (rail - top(x + 30)) * 0.7);
            const place = at < 0.5 ? "neon" : "rust";
            const [kind, bw, bh] = [["house", 48, 48], ["shop", 60, 50], ["hut", 36, 42]][Math.abs(i) % 3];
            b.stamp(house(kind, place, bw, bh, 3 + (Math.abs(i) % 5)), x, y - bh);
            for (let r = 0; r < 4; r += 1) b.stamp(prop("fence", place, 0), x + bw + 2 + r * 16, y - 16);
            if (q > 0.4) b.stamp(prop(q > 0.7 ? "barrel" : "crates", place, 1), x - 30, y - (q > 0.7 ? 16 : 32));
          });
          along(b, 25, 42, 60, (x, n, i, q) => {
            const at = k(x + 12);
            const y = top(x + 14) + 10 + q * Math.max(12, (rail - gy - 12 * u - 14) * (1 - valley(at)));
            if (at > 0.3 && at < 0.7) {
              const kind = n > 0.6 ? "bigtree" : n > 0.2 ? "tree" : "bush";
              if (at < 0.44 || at > 0.56) b.stamp(prop(kind, "meadow", Math.abs(i) % 4), x, y - { bigtree: 56, tree: 40, bush: 16 }[kind], { light: (([color, amount]) => ({ color, amount }))(tint.leaves[at < 0.6 ? 0 : 1]) });
            } else if (n > 0.62) b.stamp(prop(q > 0.5 ? "tree" : "lamp", at < 0.5 ? "neon" : "rust", Math.abs(i) % 3), x, y - (q > 0.5 ? 40 : 32));
          });
        },
      },
      {
        name: "track", depth: 1, y: rail - 104, h: h - rail + 104,
        paint(b, k) {
          const y0 = 104;
          const stone = [["#4a4270", "#8a5a3c"], ["#3a3462", "#624028"], ["#6a61a0", "#b07a50"]].map(([city, forge], i) => fade([0, city], [0.4, tint.stone[i][0]], [0.6, tint.stone[i][1]], [1, forge]));
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            const over = at > VALLEY[0] && at < VALLEY[1];
            // the bed of stones, on arches where the land falls away
            for (let y = y0 + 4; y < y0 + 11; y += 1) b.put(x, y, toned(noise(x >> 1, y, 5) > 0.66 ? stone[2] : noise(x >> 1, y, 6) > 0.7 ? stone[1] : stone[0], at, x, y));
            if (over) {
              const part = ((x % 88) + 88) % 88;
              const pier = part < 15;
              const arch = Math.sqrt(Math.max(0, 1 - ((part - 51.5) / 36.5) ** 2)) * 30;
              for (let y = y0 + 11; y < b.h; y += 1) {
                const open = !pier && y > y0 + 48 - arch;
                if (open) continue;
                const joint = (y - y0) % 7 === 0 || (x + (Math.floor((y - y0) / 7) % 2) * 6) % 12 === 0;
                b.put(x, y, toned(y < y0 + 14 ? stone[2] : pier && part < 3 ? stone[2] : joint || (pier && part > 11) ? stone[1] : stone[0], at, x, y));
              }
            } else for (let y = y0 + 11; y < b.h; y += 1) b.put(x, y, toned(land[noise(x >> 2, y >> 1, 18) > 0.88 ? 1 : 0], at, x, y));
          }
          // sleepers, rails
          for (let x = Math.floor(b.x0 / 9) * 9; x < b.x1; x += 9) b.rect(x, y0 + 2, 5, 3, "#2a1c1c");
          b.rect(b.x0, y0, b.w, 1, "#c8d0e0");
          b.rect(b.x0, y0 + 1, b.w, 1, "#5a6072");
          // the poles that hold the wire
          b.rect(b.x0, y0 - 92, b.w, 1, withAlpha("#0c0a18", 0.8));
          along(b, 156, 52, 30, (x) => {
            const at = k(x);
            const color = at < 0.5 ? "#2c2749" : "#3a2418";
            b.rect(x - 1, y0 - 101, 5, 106, OUTLINE);
            b.rect(x, y0 - 100, 3, 104, color);
            b.rect(x, y0 - 100, 1, 104, mix(color, "#ffffff", 0.25));
            b.rect(x, y0 - 97, 20, 2, color);
            for (let q = 0; q < 12; q += 1) b.rect(x + q, y0 - 84 - q, 1, 2, color);
            b.rect(x + 16, y0 - 95, 2, 3, "#a29cc8");
          });
        },
      },
      {
        name: "bushes", depth: 1.5, front: true, y: rail + 8, h: h - rail - 8,
        paint(b, k) {
          along(b, 70, 61, 60, (x, n, i) => {
            const at = k(x);
            if (at > VALLEY[0] - 0.04 && at < VALLEY[1] + 0.04) return;
            const color = at < 0.3 ? "#0e0a20" : at < 0.6 ? tint.bush : "#1c0f08";
            const r = 12 + n * 20;
            for (let q = 0; q < 4; q += 1) blob(b, x + q * r * 0.6, b.h + 4 - noise(i, q, 3) * r * 0.5, r * 0.5, r * 0.6, color);
          });
        },
      },
    ],
  };
}
// The train of the night line, seen from the side, going right: its nose, or one of its carriages. It stands on the last row.
export const carriage = (kind, look = 0) => stamp(`carriage:${kind}:${look}`, 150, 52, (p) => {
  const [white, pale, gray, dark] = ["#ffffff", "#e4e4f5", "#bdbbdd", "#8a83b8"];
  const end = kind === "nose" ? 150 : 147;
  p.part((l) => {
    for (let y = 6; y < 45; y += 1) {
      const right = kind === "nose" ? 146 - 44 * Math.max(0, 1 - ((y - 4) / 37) ** 0.62) - (y > 38 ? (y - 38) * 1.2 : 0) : end;
      const left = y < 9 ? 3 + 9 - y : 3;
      l.rect(left, y, right - left, 1, y < 9 ? white : y < 15 ? pale : y < 34 ? "#d2d0ea" : y < 39 ? gray : dark);
    }
    l.rect(10, 45, kind === "nose" ? 112 : 130, 3, "#2c2749");
  });
  p.rect(4, 33, kind === "nose" ? 134 : 142, 2, "#ff5fa2");
  p.rect(4, 35, kind === "nose" ? 137 : 142, 1, "#c23f86");
  for (let x = 12; x < (kind === "nose" ? 92 : 138); x += 16) {
    const i = (x - 12) / 16;
    if (i % 4 === 3) {
      p.rect(x, 14, 11, 24, dark);
      p.rect(x + 1, 15, 4, 22, gray);
      p.rect(x + 6, 15, 4, 22, gray);
      p.rect(x + 2, 17, 2, 8, "#ffe07a");
      p.rect(x + 7, 17, 2, 8, "#ffe07a");
      continue;
    }
    p.rect(x, 15, 13, 12, "#4a4470");
    p.rect(x + 1, 16, 11, 10, "#ffe07a");
    p.rect(x + 1, 16, 11, 2, "#fff6d0");
    const who = noise(i, look, 5);
    if (who > 0.35) {
      const [hair, coat] = [["#43281c", "#8a4a2c", "#d8b04a", "#2a2430"][Math.floor(who * 37) % 4], ["#a8326a", "#3d6aa8", "#3f7a5a", "#5a3f86"][Math.floor(who * 53) % 4]];
      p.rect(x + 4, 18, 5, 3, hair);
      p.rect(x + 4, 20, 5, 3, "#e8b088");
      p.rect(x + 3, 23, 7, 3, coat);
    }
  }
  if (kind === "nose") {
    poly(p, [[100, 14], [112, 15], [128, 24], [102, 25]], "#17132b");
    poly(p, [[102, 15], [110, 16], [115, 20], [103, 21]], "#3d6a9a");
    p.rect(138, 31, 5, 3, "#fff8dc");
    halo(p, 141, 32, 9, "#fff8dc", 0.5);
  } else {
    p.rect(147, 14, 3, 28, "#2c2749");
    p.rect(20, 3, 26, 4, "#8a83b8");
    p.rect(20, 3, 26, 1, "#bdbbdd");
    if (look % 2) stroke(p, 96, 6, 106, 0, "#4a4470"), stroke(p, 106, 0, 116, 6, "#4a4470"), p.rect(98, 0, 16, 1, "#a29cc8");
  }
  for (const x of kind === "nose" ? [20, 34, 96, 110] : [18, 32, 106, 120]) {
    blob(p, x, 47, 5, 4.4, OUTLINE);
    blob(p, x, 47, 3.6, 3.2, "#6b6390");
    blob(p, x, 47, 1.4, 1.2, "#e4e4f5");
  }
});
// A bridge for signals over the track: its lamps hang low. The gap under them is as high as somebody who ducks.
export const signalBridge = (h, on) => stamp(`signals:${h}:${on}`, 30, h, (p) => {
  p.part((l) => {
    l.rect(4, 0, 4, h, "#4a4458");
    l.rect(4, 0, 1, h, "#7a7490");
    l.rect(4, 4, 22, 3, "#4a4458");
    l.rect(13, 7, 10, 24, "#1a1628");
    l.rect(15, 9, 6, 5, on ? "#4a1a24" : "#ff5a4a");
    l.rect(15, 16, 6, 5, "#4a3a18");
    l.rect(15, 23, 6, 5, on ? "#7dff8a" : "#1a3a22");
  });
  halo(p, 18, on ? 25 : 11, 9, on ? "#7dff8a" : "#ff5a4a", 0.4);
});

// ---------------------------------------------------------------- the old mine: a cart along the seams, then the cage up to the foundries

// Two ways in one: until PIT the cart rolls to the right, then the cage goes up its shaft.
const PIT = 0.64;
export const mineOf = ({ w, h, D }) => {
  const far = [Math.round(D * 0.72), Math.round(D * 0.28)]; // px: along the rails, up the shaft
  const floor = Math.round(h * 0.76);
  const end = far[0] + w / 2; // where the shaft is
  return {
    PIT, far, floor, end,
    rolled: (c) => clamp(c / PIT),
    raised: (c) => clamp((c - PIT) / (1 - PIT)),
    // the rails go up and down a little, and lie flat at the shaft
    rails: (x) => floor + (12 * Math.sin(x / 83) + 6 * Math.sin(x / 37 + 2)) * ease(clamp((end - 150 - x) / 160)) * ease(clamp((x - w * 0.1) / 120)),
  };
};
SCENERY["old-mine"] = (env) => {
  const { w, h, u } = env;
  const mine = mineOf(env);
  const { far, floor, end, rails, rolled, raised } = mine;
  const hall = 104; // px from the rails to the roof
  const rock = [fade([0, "#463b52"], [0.5, "#453940"], [1, "#4e3b2c"]), fade([0, "#3a3045"], [0.5, "#382e35"], [1, "#402f23"]), fade([0, "#54485f"], [0.5, "#53464b"], [1, "#5e4837"])];
  const edge = fade([0, "#75658a"], [0.5, "#74626a"], [1, "#84684e"]);
  const dim = fade([0, "#312839"], [0.5, "#30272d"], [1, "#36281e"]);
  const sink = (depth) => (c) => raised(c) * far[1] * depth;
  const roof = (x) => rails(x) - hall - 10 * wave(x, 3, 29);
  const glows = ["#5fe0d0", "#a77bff", "#ffb54d"];
  const post = (b, x, y, high, lamp) => {
    b.rect(x - 1, y - high, 8, high, OUTLINE);
    b.rect(x, y - high, 6, high, "#7a5230");
    b.rect(x, y - high, 2, high, "#a8784a");
    for (let q = 6; q < high; q += 13) b.rect(x + 2 + (q % 3), y - high + q, 2, 1, "#5a3a20");
    if (!lamp) return;
    halo(b, x + 3, y - high * 0.6, 24, "#ffcf6b", 0.3);
    b.stamp(lantern(), x - 3, y - high * 0.6 - 8);
  };
  return {
    moods: [0, 0.8], skyDepth: 0.02, pose: 0.3,
    suns: [[0.5, "cave"], [0.8, "rust"]], day: () => ["#2c140b", "#5e2c14", "#a2541f", "#e59a45"], open: (m) => m > 0, horizon: h * 0.74, rides: [[0.9, "cave"], [0.97, "rust"]],
    // the rails, a stop to change, the shaft
    pace: (k, dir) => {
      const [first, part] = dir > 0 ? [PIT, 0.64] : [1 - PIT, 0.36];
      return k < part ? first * glideOf(k / part, dir > 0 ? 0.08 : 0.2, dir > 0 ? 0.14 : 0.16) : first + (1 - first) * glideOf((k - part) / (1 - part), dir > 0 ? 0.2 : 0.1, dir > 0 ? 0.16 : 0.1);
    },
    sky(b, m) {
      if (m) {
        heaven(b, ["#2c140b", "#5e2c14", "#a2541f", "#e59a45"], Math.round(h * 0.74));
        ridge(b, () => 0, { base: h * 0.74, high: 22 * u, shape: (x) => 0.35 + 0.65 * wave(x, 3, 20 * u), tones: fade("#7c431f", "#7c431f"), rim: fade("#8f5228", "#8f5228") });
        chimneys(b, () => 0, Math.round(h * 0.74), u, true);
        return;
      }
      bands(b.grid, ["#0d0a14", "#17111f", "#211829", "#140f1b"]);
      along(b, 30 * u, 5, 40 * u, (x, n, i, q) => {
        const y = h * (0.12 + q * 0.6);
        for (let c = 0; c < 8; c += 1) b.rect(x + (noise(i, c, 7) - 0.5) * 34 * u, y + (noise(i, c, 8) - 0.3) * 13 * u, 1 + (c & 1), 1 + (c & 1), glows[(c + Math.abs(i)) % 3]);
      });
    },
    strips: [
      {
        // big halls, with crystals as high as houses and the lamps of other galleries
        name: "halls", depth: 0.3, suns: [[0, "cave"]], far: far[0], at: rolled, lift: sink(0.3), y: 0, h,
        paint(b, k) {
          ridge(b, k, { base: h * 0.86, high: h * 0.34, shape: (x) => wave(x, 6, 40), tones: fade("#221a2c", "#241a1c"), rim: fade("#3b3048", "#3d2c26") });
          along(b, 74, 12, 80, (x, n, i, q) => {
            const y = h * (0.5 + q * 0.2);
            if (n < 0.5) b.stamp(gems(Math.abs(i) % 3, 24), x, y, { light: { color: "#17111f", amount: 0.32 } });
            else {
              // a gallery on posts
              b.rect(x, y, 62, 3, "#5a3d26");
              for (let p = 0; p < 62; p += 15) b.rect(x + p, y, 2, 40, "#4a3120");
              for (let p = 0; p < 38; p += 4) b.rect(x + 20, y + p, 7, 1, "#6b4a2c");
              b.rect(x + 40, y - 5, 3, 5, "#ffcf6b");
              halo(b, x + 41, y - 3, 12, "#ffcf6b", 0.35);
            }
          });
          ridge(b, k, { base: 0, high: -h * 0.24, shape: () => 1, tones: fade("#17111f", "#1a1216"), low: 0 });
        },
      },
      {
        name: "wall", depth: 0.62, suns: [[0, "cave"]], far: far[0], at: rolled, lift: sink(0.62), y: 0, h,
        paint(b, k) {
          const open = (x, y) => {
            const i = Math.floor(x / 150);
            if (noise(i, 5, 5) < 0.42) return 0;
            const d = ((x - i * 150 - 75) / (44 + noise(i, 6, 5) * 26)) ** 2 + ((y - floor + 52) / (36 + noise(i, 7, 5) * 10)) ** 2 + (noise(x >> 3, y >> 3, 6) - 0.5) * 0.2;
            return d < 1 ? 1 : d < 1.14 ? 2 : 0;
          };
          for (let x = b.x0; x < b.x1; x += 1) {
            const at = k(x);
            rockFace(b, k, x, 0, h, [rock[1], dim, rock[1]], 8);
            for (let y = 0; y < h; y += 1) {
              const hole = open(x, y);
              if (hole) b.put(x, y, hole === 1 ? 0 : toned(edge, at, x, y));
            }
          }
          // seams of ore, aslant through the rock
          along(b, 128, 14, 130, (x, n, i) => {
            const [dark, base, light] = GEMS[[3, 0, 1, 3, 4][Math.abs(i) % 5]];
            for (let q = 0; q < 120; q += 1) {
              const y = Math.round(floor - 100 + n * 40 + q * 0.42 + 5 * Math.sin(q / 9));
              if (open(x + q, y)) continue;
              if (noise(q >> 1, i, 7) > 0.35) b.rect(x + q, y, 2, 2, noise(q, i, 8) > 0.75 ? light : base);
              if (noise(q >> 2, i, 9) > 0.6) b.rect(x + q, y + 3, 2, 1, dark);
            }
          });
        },
      },
      {
        name: "gallery", depth: 1, suns: [[0, "cave"]], far: far[0], at: rolled, lift: sink(1), y: 0, h,
        paint(b, k) {
          for (let x = b.x0; x < b.x1; x += 1) {
            const line = Math.round(rails(x));
            if (Math.abs(x - end) > 27) rockFace(b, k, x, 0, roof(x), rock, 21);
            for (let q = 0; q < 3; q += 1) b.put(x, Math.round(roof(x)) - q, toned(q ? rock[1] : edge, k(x), x, q));
            rockFace(b, k, x, line + 4, h, rock, 22);
          }
          along(b, 17, 23, 16, (x, n) => {
            if (Math.abs(x - end) < 34) return;
            const y = Math.round(roof(x)) - 1;
            const long = Math.round(3 + n * n * 17);
            for (let q = 0; q < long; q += 1) b.rect(x - (1 - q / long) * 3, y + q, (1 - q / long) * 6, 1, rock[n > 0.5 ? 0 : 1].at(k(x)));
          });
          // timber that holds the roof
          for (let x = Math.floor((b.x0 - 90) / 132) * 132; x < b.x1; x += 132) {
            if (x < w * 0.02 || Math.abs(x + 34 - end) < 96) continue;
            const y = Math.round(Math.max(rails(x), rails(x + 62))) + 3;
            const high = hall + 6;
            post(b, x, y, high, (x / 132) % 2 === 0);
            post(b, x + 62, y, high, false);
            b.rect(x - 7, y - high - 2, 83, 9, OUTLINE);
            b.rect(x - 6, y - high - 1, 81, 7, "#8a5a30");
            b.rect(x - 6, y - high - 1, 81, 2, "#b8834e");
          }
          // stones, tools, heaps of what shines
          along(b, 58, 25, 50, (x, n, i, q) => {
            const y = Math.round(rails(x + 16)) + 4;
            if (Math.abs(x + 16 - end) < 60) return;
            if (n > 0.72) b.stamp(gems(Math.abs(i) % 5, 12), x, y - 26);
            else if (n > 0.42) b.stamp(prop(k(x) < 0.3 && q > 0.5 ? "glowshroom" : "stalagmite", "cave", Math.abs(i) % 3), x, y - (k(x) < 0.3 && q > 0.5 ? 40 : 32));
            else for (let r = 0; r < 5; r += 1) boulder(b, x + 6 + r * 6, y - (r % 2) * 5, 5, [r % 3 ? rock[0].at(k(x)) : "#c98a3a", rock[1].at(k(x)), r % 3 ? rock[2].at(k(x)) : "#ffe07a"]);
          });
          // sleepers and rails
          for (let x = Math.floor(b.x0 / 11) * 11 - 11; x < b.x1; x += 11) {
            if (x > end + 24) break;
            const y = Math.round(rails(x + 3));
            b.rect(x, y + 3, 7, 4, OUTLINE);
            b.rect(x, y + 3, 7, 3, "#6b4326");
          }
          for (let x = b.x0; x < Math.min(b.x1, end + 26); x += 1) {
            const y = Math.round(rails(x));
            b.rect(x, y + 1, 1, 1, "#c8cdd6");
            b.rect(x, y + 2, 1, 1, "#5a5f6b");
          }
          along(b, 36, 27, 30, (x, n, i) => {
            const y = Math.round(rails(x)) + 20 + n * 36;
            boulder(b, x, y, 4 + n * 6, [rock[0], rock[1], rock[2]].map((tone) => tone.at(k(x))));
          });
        },
      },
      {
        // the mountain cut open, with the shaft in the middle
        name: "shaft", depth: 1, suns: [[0.72, "cave"], [0.8, "rust"]], axis: "y", up: true, far: far[1], at: raised, shift: (c) => (1 - rolled(c)) * far[0],
        paint(b) {
          const [mid, top, low] = [Math.round(w / 2), Math.round(h * 0.74), b.span + floor - hall - 4];
          const earth = [["#6b4022", "#5f381d", "#784a29"], ["#4e3b2c", "#443326", "#594534"], ["#453940", "#3b3037", "#50434a"], ["#574538", "#4c3c31", "#635043"]].map((list) => list.map((color) => fade(color, color)));
          for (let y = Math.max(b.y0, top); y < Math.min(b.y1, low); y += 1) {
            // it comes in from the right, beside the roof of the gallery: a torn edge, no straight one
            const edge = Math.round(7 * Math.sin(y / 23) + 4 * Math.sin(y / 7)) + 12 + Math.floor(noise(3, y >> 2, 37) * 5);
            b.rect(edge - 2, y, 2, 1, "#2a1c18");
            for (let x = edge; x < w; x += 1) {
              const layer = Math.floor((y - top + 9 * Math.sin(x / 47) + 5 * Math.sin(x / 19)) / 64);
              const tones = earth[Math.min(3, Math.max(0, layer <= 0 ? 0 : 1 + ((layer - 1) % 3)))];
              const cell = noise((x + (y >> 1)) >> 3, y >> 3, 31);
              const line = Math.floor((y + 1 - top + 9 * Math.sin(x / 47) + 5 * Math.sin(x / 19)) / 64) !== layer;
              b.put(x, y, toned(tones[line ? 1 : cell > 0.72 ? 2 : cell < 0.24 ? 1 : 0], 0, x, y));
            }
          }
          // what lies in the earth
          upward(b, 46, 41, 60, (y, n, i, q) => {
            if (y < top + 30 || y > low - 50) return;
            const side = i % 2 ? w * (0.06 + n * 0.24) : w * (0.66 + n * 0.22);
            const what = Math.abs(i) % 6;
            if (what === 0) b.stamp(fossil(), side, y - 20);
            else if (what === 1) {
              // a side gallery, with a lamp
              b.rect(side - 8, y - 15, 78, 30, "#1c1418");
              blob(b, side - 8, y, 9, 15, "#1c1418");
              for (const x of [0, 52]) b.rect(side + x, y - 15, 4, 30, "#7a5230");
              b.rect(side - 4, y - 17, 66, 4, "#8a5a30");
              halo(b, side + 28, y - 6, 22, "#ffcf6b", 0.4);
              b.rect(side + 26, y - 13, 4, 6, "#ffe9a8");
              b.stamp(prop("orecart", "rust", 0), side + 12, y - 9);
            } else if (what === 2) b.stamp(gems(Math.floor(n * 5), 18), side, y - 20);
            else if (what === 3) for (let r = 0; r < 60; r += 1) b.rect(side + r * 1.3, y + 9 * Math.sin(r / 8) + r * 0.2, 2, 2, r % 5 ? "#ffcf4d" : "#fff1a8");
            else if (what === 4) {
              blob(b, side + 20, y, 20, 9, "#241a1c");
              b.stamp(chest(), side + 8, y - 9);
            } else for (let r = 0; r < 4; r += 1) boulder(b, side + r * 15, y + (r % 2) * 9, 6 + noise(i, r, 3) * 5, ["#7a6a60", "#54463e", "#a8958a"]);
          });
          // the shaft: rails for the cage, a ladder, lamps
          for (let y = Math.max(b.y0, top - 2); y < Math.min(b.y1, low + 8); y += 1) {
            b.rect(mid - 30, y, 60, 1, OUTLINE);
            b.rect(mid - 28, y, 56, 1, y % 26 < 2 ? "#33251c" : "#17101a");
            for (const x of [-28, 24]) b.rect(mid + x, y, 4, 1, y % 13 === 0 ? "#5a3a20" : "#8a5a30");
            if (y % 6 === 0) b.rect(mid - 22, y, 8, 1, "#6b4a2c");
          }
          for (let y = Math.floor(b.y0 / 74) * 74 - 74; y < b.y1; y += 74) if (y > top + 10 && y < low) for (const x of [-34, 32]) halo(b, mid + x, y, 18, "#ffcf6b", 0.35), b.rect(mid + x - 1, y - 3, 4, 6, "#ffe9a8");
          // up in the air: the town, the wheel over the pit
          if (b.y0 < top + 40) {
            for (const [part, kind, bw, bh, seed] of [[0.02, "hall", 100, 72, 2], [0.76, "house", 52, 56, 3], [0.88, "hall", 96, 70, 4]]) b.stamp(house(kind, "rust", bw, bh, seed), w * part, top + 2 - bh);
            b.stamp(prop("slagheap", "rust", 0), w * 0.24, top - 68);
            b.stamp(prop("pitwheel", "rust", 0), mid - 40, top - 108);
            b.rect(0, top, mid - 30, 3, "#8a5630");
            b.rect(mid + 30, top, w, 3, "#8a5630");
            b.rect(mid - 34, top - 3, 68, 5, OUTLINE);
            b.rect(mid - 33, top - 2, 66, 3, "#8a5a30");
          }
        },
      },
    ],
  };
};
const fossil = () => stamp("fossil", 70, 40, (p) => {
  const [bone, dark] = ["#e6d8bc", "#a8957a"];
  for (let q = 0; q < 46; q += 1) p.rect(4 + q, 20 - Math.sin(q / 15) * 9, 2, 3, q % 4 === 3 ? dark : bone);
  for (let q = 0; q < 7; q += 1) for (let r = 0; r < 12 - Math.abs(q - 3) * 2; r += 1) p.rect(16 + q * 4 + r * 0.25, 22 - Math.sin((12 + q * 4) / 15) * 9 + r, 1, 1, bone);
  blob(p, 56, 13, 9, 6, bone);
  p.rect(58, 17, 10, 3, bone);
  p.rect(56, 11, 3, 3, "#33251c");
  for (let q = 0; q < 4; q += 1) p.rect(59 + q * 2, 20, 1, 2, "#ffffff");
  for (const x of [20, 40]) stroke(p, x, 26, x + 3, 36, bone, 2);
});
const chest = () => stamp("chest", 26, 18, (p) => p.part((l) => {
  l.rect(3, 8, 20, 8, "#8a5a30");
  l.rect(3, 3, 20, 5, "#a8784a");
  l.rect(5, 7, 16, 2, "#ffe07a");
  l.rect(12, 8, 3, 4, "#ffcf4d");
  for (const x of [3, 21]) l.rect(x, 3, 2, 13, "#c9a050");
}));
// The cart they ride in, as the rails lean: tilt −2 … 2. Its wheels stand on the last row but one.
export const mineCart = (tilt, wheel) => stamp(`minecart:${tilt}:${wheel}`, 48, 40, (p) => p.part((l) => {
  const at = (x) => Math.round(((x - 24) * tilt) / 9);
  for (let x = 5; x < 43; x += 1) {
    const inset = x < 9 ? (9 - x) * 3 : x > 38 ? (x - 38) * 3 : 0;
    const y = 17 + at(x);
    l.rect(x, y, 1, 15 - Math.min(9, inset), x < 8 ? "#a8784a" : x > 39 ? "#5a3a20" : x % 8 === 0 ? "#5f3f28" : "#8a5a30");
    l.rect(x, y, 1, 3, "#7a828f");
    l.rect(x, y, 1, 1, "#c8cdd6");
    if (inset < 3) l.rect(x, y + 12, 1, 2, "#5a5f6b");
  }
  for (const x of [14, 33]) {
    blob(l, x, 34 + at(x), 4.4, 4.2, "#4a4f5a");
    blob(l, x, 34 + at(x), 2, 2, "#9aa1ad");
    l.rect(x + (wheel ? 2 : -3), 34 + at(x), 1, 1, "#c8cdd6");
  }
}));
export const pitCage = () => stamp("pitcage", 56, 92, (p) => {
  p.part((l) => {
    poly(l, [[6, 26], [28, 14], [50, 26]], "#8a5a30");
    l.rect(4, 26, 48, 4, "#b8834e");
    l.rect(4, 82, 48, 6, "#7a5230");
    l.rect(4, 82, 48, 1, "#b8834e");
    for (const x of [4, 48]) l.rect(x, 30, 4, 52, "#7a828f"), l.rect(x, 30, 1, 52, "#b4bcc8");
    l.rect(27, 0, 2, 16, "#5a5f6b");
  });
  halo(p, 28, 38, 20, "#ffcf6b", 0.4);
  p.rect(26, 30, 4, 7, "#ffe9a8");
});
// In front of whoever stands in the cage.
export const cageBars = () => stamp("cagebars", 56, 92, (p) => {
  for (let x = 12; x < 48; x += 8) p.rect(x, 66, 1, 16, "#5a5f6b");
  p.rect(6, 65, 44, 2, "#7a828f");
  p.rect(6, 65, 44, 1, "#c8cdd6");
});
// A beam that hangs low, and the lamp somebody forgot on it.
export const lowBeam = (high) => stamp(`lowbeam:${high}`, 40, high, (p) => {
  p.part((l) => {
    for (const x of [8, 28]) l.rect(x, 0, 2, high - 12, "#5a5f6b");
    l.rect(2, high - 14, 36, 10, "#a8784a");
    l.rect(2, high - 14, 36, 3, "#cf9f68");
    l.rect(2, high - 6, 36, 2, "#6b4326");
  });
  for (let q = 0; q < 5; q += 1) for (let r = 0; r < 6; r += 1) p.rect(5 + q * 7 + r * 0.6, high - 11 + r, 3, 1, "#ffcf4d");
});

// ---------------------------------------------------------------- through a portal: pieces of every place, loose in a sky that isn't one

// A picture upside down.
const upsideDown = (p) => kept(`turned:${(p.number ??= numbered += 1)}`, () => {
  const q = gridSurface(p.w, p.h);
  for (let y = 0; y < p.h; y += 1) q.data.set(p.data.subarray(y * p.w, (y + 1) * p.w), (p.h - 1 - y) * p.w);
  q.shines = p.shines;
  return q;
});
// A piece of a place, torn out: a bit of its ground with what stood on it.
const PIECES = [["meadow", "house", 48, 54, "tree"], ["neon", "tower", 48, 96, "lamp"], ["sand", "house", 48, 52, "bigtree"], ["harbor", "shop", 56, 54, "bollard"], ["rust", "hall", 72, 60, "barrel"], ["snow", "house", 48, 54, "tree"], ["cave", "hut", 36, 42, "glowshroom"], ["orbit", "house", 52, 52, "lamp"]];
const piece = (look) => kept(`piece:${look}`, () => {
  const [place, kind, bw, bh, by] = PIECES[look % PIECES.length];
  const [pw, ph] = [bw + 46, bh + 48];
  const p = picture(pw, ph);
  const ground = BIOMES[place].ground;
  p.part((l) => {
    for (let x = 2; x < pw - 2; x += 1) {
      const part = x / pw;
      const deep = Math.sin(part * Math.PI) ** 0.6 * 34 + noise(x >> 2, look, 3) * 7;
      for (let y = 0; y < deep; y += 1) l.rect(x, bh + 4 + y, 1, 1, y < 4 ? ground[y === 0 ? 3 : 0] : noise(x >> 2, y >> 2, look) > 0.7 ? "#5a4a68" : part < 0.4 ? "#6f5c80" : "#443552");
    }
  });
  const g = house(kind, place, bw, bh, 2 + look);
  blit(p, g.data, g.w, g.h, 6, 7);
  const q = prop(by, place, 1);
  blit(p, q.data, q.w, q.h, bw + 8, bh + 8 - q.h);
  return p;
});
// Where the air is torn, light comes in.
const tear = (look, size) => stamp(`tear:${look}:${size}`, 44, size + 12, (p) => {
  const [color, light] = [["#ff8ad8", "#fff0fa"], ["#8affea", "#f0fffb"], ["#ffcf4d", "#fffbe6"], ["#c8ff6a", "#fbffee"]][look % 4];
  for (let ring = 3; ring >= 0; ring -= 1) for (let y = 0; y < size; y += 1) {
    const half = Math.sin((y / size) * Math.PI) * (2.5 + noise(y >> 2, look, 3) * 5);
    const bend = 5 * Math.sin(y / 11 + look);
    const wide = half + ring * 3.2;
    p.rect(22 + bend - wide, 6 + y, wide * 2, 1, ring === 0 ? light : withAlpha(color, [0, 0.8, 0.3, 0.14][ring]));
  }
});
function portalScene(env, start) {
  const { w, h, u } = env;
  const heavens = {
    0: start === "snow" ? ["#6f9fd0", "#9cc3e4", "#cfe2f0", "#f7eef0"] : ["#05040d", "#07070f", "#0a0a18", "#101024"],
    0.13: ["#070414", "#150a34", "#2c1260", "#5a1f86"], 0.4: ["#081a2c", "#0f4a56", "#2f9a86", "#d8f08a"], 0.68: ["#1a0d3a", "#3a2266", "#8a3f9c", "#ff9ad0"],
  };
  // what they turn into once the night's colour lies on them: violet and deep green, not mud
  const late = { 0.13: ["#0a0626", "#1c1054", "#3a1f9a", "#7a3ce0"], 0.4: ["#06162c", "#0c3a66", "#1f7a9a", "#4fe0d0"], 0.68: ["#160c40", "#36248a", "#8a4ad0", "#ff9af0"] };
  const from = BIOMES[start].ground.map((color) => fade(color, color));
  const to = BIOMES.rift.ground.map((color) => fade(color, color));
  const y0 = Math.round(h * 0.76);
  return {
    moods: [0, 0.13, 0.4, 0.68], skyDepth: 0.05, glide: [0.12, 0.14], pose: 0.52,
    suns: [[0.06, start], [0.2, "rift"]], day: () => heavens[0], open: (m) => m === 0 && start === "snow", horizon: h * 0.6,
    sky(b, m) {
      heaven(b, (b.night && late[m]) || heavens[m]);
      if (m === 0) {
        if (start === "orbit") {
          starfield(b.grid, (b.w * h) / 330, 6);
          b.stamp(globe(b.night ? "earth-night" : "earth", w * 0.09, w, h), w * 0.62, h * 0.1);
        } else for (let x = b.x0; x < b.x1; x += 1) {
          const at = peaks(x + 30, 3, 58 * u);
          for (let y = Math.max(0, Math.round(h * 0.7 - 66 * u * at)); y < h; y += 1) b.put(x, y, P(peaks(x + 32, 3, 58 * u) < at ? "#93b2ca" : "#c4d8e8"));
        }
        return;
      }
      // rings around something that can't be seen, and stars that fall towards it
      const [cx, cy] = [b.w * 0.56, h * 0.42];
      const inks = { 0.13: ["#a77bff", "#ff8ad8", "#6ab8ff"], 0.4: ["#ff5fa2", "#fff6a8", "#8affea"], 0.68: ["#ffcf4d", "#ffd0ec", "#8affea"] }[m];
      for (let i = 0; i < 5; i += 1) for (let a = 0; a < TAU; a += 1.1 / ((i + 1.4) * 30 * u)) {
        const r = (i + 1.4) * 30 * u + 5 * u * Math.sin(a * 3 + i * 2);
        if (noise(Math.floor(a * 9), i, 5) > 0.5) b.px(Math.round(cx + Math.cos(a + i) * r * 1.5), Math.round(cy + Math.sin(a + i) * r * 0.8), withAlpha(inks[i % 3], 0.5));
      }
      for (let i = 0; i < 420; i += 1) {
        const [a, r] = [i * 0.31 + noise(i, 1, 4) * 0.4, 6 * u + (i / 420) ** 0.8 * b.w * 0.75];
        const [x, y] = [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.62)];
        b.rect(x, y, noise(i, 2, 4) > 0.9 ? 2 : 1, 1, i % 7 ? withAlpha(inks[i % 3], 0.75) : "#ffffff");
      }
    },
    strips: [
      {
        name: "stairs", depth: 0.3, y: 0, h,
        paint(b, k) {
          along(b, 150, 11, 90, (x, n, i, q) => {
            const at = k(x);
            if (at < 0.12 || at > 0.97) return;
            const y = Math.round(h * (0.12 + n * 0.6));
            const color = mix(["#5a4a9a", "#3f8a86", "#9a4a86"][Math.abs(i) % 3], "#1a0d3a", 0.3);
            const light = mix(color, "#ffffff", 0.35);
            if (i % 2) for (let s = 0; s < 11; s += 1) {
              // stairs that lead nowhere
              const [sx, sy] = [x + s * 8, y + (q > 0.5 ? s : -s) * 5 + (s > 5 ? (q > 0.5 ? -(s - 5) : s - 5) * 10 : 0)];
              b.rect(sx, sy, 9, 4, color);
              b.rect(sx, sy, 9, 1, light);
              b.rect(sx + 2, sy + 4, 1, 5 + (s % 3) * 4, withAlpha(color, 0.5));
            } else {
              // a clock that goes its own way
              const r = 16 + n * 12;
              ring(b, x, y, r, r, light, 2);
              ring(b, x, y, r - 3, r - 3, color, 1);
              for (let c = 0; c < 12; c += 1) b.rect(x + Math.cos((c / 12) * TAU) * (r - 6) - 1, y + Math.sin((c / 12) * TAU) * (r - 6) - 1, 2, 2, light);
              stroke(b, x, y, x + Math.cos(i * 2.3) * r * 0.6, y + Math.sin(i * 2.3) * r * 0.6, light, 2);
              stroke(b, x, y, x + Math.cos(i * 1.1) * r * 0.4, y + Math.sin(i * 1.1) * r * 0.4, "#ffcf4d", 2);
            }
          });
        },
      },
      {
        name: "pieces", depth: 0.6, y: 0, h,
        paint(b, k) {
          const tint = (at) => ({ color: at < 0.36 ? "#3a1f7a" : at < 0.62 ? "#1f7a74" : "#8a3f9c", amount: 0.36 });
          along(b, 190, 21, 120, (x, n, i) => {
            const at = k(x + 50);
            if (at < 0.13 || at > 0.95) return;
            const p = piece(Math.abs(i * 3) % 8);
            const over = i % 3 === 1;
            b.stamp(over ? upsideDown(p) : p, x, over ? h * (0.02 + n * 0.2) : h * (0.3 + n * 0.26), { light: tint(at), flip: n > 0.5 });
          });
          along(b, 47, 22, 20, (x, n, i, q) => {
            const at = k(x);
            if (at < 0.1 || at > 0.97) return;
            boulder(b, x, h * (0.08 + q * 0.84), 3 + n * 6, ["#7a5ab0", "#4a3280", "#c8a8ff"]);
          });
        },
      },
      {
        // the ground one leaves, and the one where one lands: both break off
        name: "ends", depth: 1, y: 0, h,
        paint(b, k) {
          const shore = (x) => y0 + 3 * Math.sin(x / 21);
          for (const [edge, side, tones, place] of [[w * 0.78, 1, from, start], [b.span + w * 0.2, -1, to, "rift"]]) {
            for (let x = b.x0; x < b.x1; x += 1) {
              const inland = side * (edge - x);
              if (inland < 0) continue;
              const top = Math.round(shore(x));
              const deep = Math.min(h, top + 8 + inland * 0.9 + noise(x >> 2, 3, 3) * 9);
              for (let y = top; y < deep; y += 1) {
                const n = noise(x >> 2, (y + (x % 3)) >> 1, 7);
                b.put(x, y, y > deep - 12 || y > top + 34 ? P(noise(x >> 2, y >> 2, 5) > 0.6 ? "#4a3a68" : "#3a2c56") : toned(tones[y === top ? 3 : n > 0.9 ? 1 : n < 0.04 ? 2 : 0], 0, x, y));
              }
              if (inland < 40 && noise(x, 9, 9) > 0.6) for (let q = 0; q < 3; q += 1) b.rect(x + side * (6 + noise(x, q, 3) * 40), top + noise(x, q, 4) * 60 - 10, 2, 2, "#8f7cc4");
            }
            const list = place === "rift" ? [["bigcrystal", 0.72, 64], ["tendril", 0.56, 64], ["glowshroom", 0.9, 40], ["bigcrystal", 1.04, 64]] : place === "snow" ? [["bigtree", -0.04, 56], ["tree", 0.07, 40], ["tree", 0.5, 40]] : [["moonflag", 0.05, 32], ["oldrover", 0.16, 40]];
            for (const [kind, part, high] of list) {
              const x = place === "rift" ? b.span + w * part : w * part;
              if (x > b.x0 - 90 && x < b.x1) b.stamp(prop(kind, place, 1), x, shore(x + 14) + 3 - high);
            }
            // the door itself: two stones, light between them
            const gx = Math.round(place === "rift" ? b.span + w * 0.42 : w * 0.3);
            if (gx > b.x0 - 80 && gx < b.x1 + 10) b.stamp(standingDoor(place), gx, shore(gx + 34) + 5 - 100);
          }
        },
      },
      {
        name: "tears", depth: 1.35, front: true, y: 0, h,
        paint(b, k) {
          along(b, 260, 41, 40, (x, n, i, q) => {
            const at = k(x);
            if (at < 0.16 || at > 0.9) return;
            const size = Math.round(h * (0.2 + n * 0.34));
            b.stamp(tear(Math.abs(i), size), x - 22, q < 0.5 ? h * 0.02 : h * 0.96 - size);
          });
        },
      },
    ],
  };
}
const standingDoor = (place) => stamp(`standingdoor:${place}`, 70, 104, (p) => {
  const [dark, base, light] = place === "orbit" ? ["#0a0a12", "#1c1c2a", "#4a4a66"] : place === "snow" ? ["#5a6a84", "#8a9ab4", "#e4ecf6"] : ["#8f7cc4", "#d8c8f5", "#ffffff"];
  halo(p, 35, 58, 34, "#ff8ad8", 0.4);
  for (let y = -38; y <= 40; y += 1) for (let x = -17; x <= 17; x += 1) if ((x / 17) ** 2 + Math.max(0, -y / 38) ** 2 < 1) {
    const turn = Math.sin(Math.hypot(x, y) / 4 - Math.atan2(y, x) * 2);
    p.rect(35 + x, 60 + y, 1, 1, turn > 0.5 ? "#ffffff" : turn > -0.1 ? "#ffb0e4" : turn > -0.6 ? "#a77bff" : "#5a2f9a");
  }
  p.part((l) => {
    for (const x of [8, 52]) {
      l.rect(x, 32, 10, 70, base);
      l.rect(x, 32, 3, 70, light);
      l.rect(x + 8, 32, 2, 70, dark);
      for (let q = 0; q < 5; q += 1) l.rect(x + 3 + (q % 2) * 2, 42 + q * 12, 3, 5, "#8affea");
    }
    for (let q = 0; q < 44; q += 1) {
      const a = Math.PI * (q / 43);
      blob(l, 35 - Math.cos(a) * 22, 32 - Math.sin(a) * 21, 6, 5, q % 11 === 10 ? dark : q < 20 ? light : base);
    }
  });
  p.rect(33, 5, 5, 5, "#ffcf4d");
});
SCENERY["mountain-portal"] = (env) => portalScene(env, "snow");
SCENERY["black-stone"] = (env) => portalScene(env, "orbit");
// A door that drifts by. open 0 … 2: somebody has a look.
export const looseDoor = (look, open) => stamp(`loosedoor:${look}:${open}`, 44, 56, (p) => {
  const color = ["#c8402e", "#2f8f86", "#ffcf4d", "#8b55c9", "#3d6ad9"][look % 5];
  if (open) halo(p, 20, 30, 24, "#fff1c8", 0.5);
  p.part((l) => {
    l.rect(6, 4, 28, 48, "#e4dcfb");
    l.rect(6, 4, 28, 2, "#ffffff");
    l.rect(9, 7, 22, 45, open ? "#fff1c8" : color);
    if (open) {
      l.rect(9, 7, 22, 45, "#ffe07a");
      l.rect(12, 9, 16, 43, "#fff6d8");
      const wide = open === 1 ? 14 : 7;
      poly(l, [[31, 7], [31 + wide * 0.7, 10], [31 + wide * 0.7, 55], [31, 52]], color);
    } else {
      for (const y of [11, 30]) l.rect(12, y, 16, 15, mix(color, "#1c1236", 0.22)), l.rect(12, y, 16, 1, mix(color, "#ffffff", 0.35));
      l.rect(26, 28, 3, 3, "#fff1a8");
    }
  });
});
export const looseCube = (look, frame) => stamp(`loosecube:${look}:${frame}`, 26, 26, (p) => p.part((l) => {
  const [dark, base, light] = [["#a8326a", "#ff7ac0", "#ffd0ec"], ["#167a7c", "#3fd6c8", "#d0fff6"], ["#a8791a", "#ffcf4d", "#fff6c8"]][look % 3];
  const a = (frame / 6) * (TAU / 4);
  const at = (q) => [13 + Math.cos(a + q * (TAU / 4)) * 9, 9 + Math.sin(a + q * (TAU / 4)) * 4.4];
  const points = [0, 1, 2, 3].map(at);
  for (let q = 0; q < 4; q += 1) {
    const [p0, p1] = [points[q], points[(q + 1) % 4]];
    if ((p0[1] + p1[1]) / 2 > 9) poly(l, [p0, p1, [p1[0], p1[1] + 9], [p0[0], p0[1] + 9]], (p0[0] + p1[0]) / 2 < 13 ? base : dark);
  }
  poly(l, points, light);
}));

// ================================================================ from a painting to layers

const TILE = 256; // px: how long a piece of a layer is
const AHEAD = 72; // px: this far outside the view a piece is there already, so it's painted before it's needed
const MELT = 0.09; // one mood turns into the next within this part of the way

// Paints into any surface; a painting needs one in memory.
const onGrid = (s, paint) => {
  if (s.data?.length === s.w * s.h) return paint(s);
  const g = gridSurface(s.w, s.h);
  paint(g);
  return blit(s, g.data, g.w, g.h, 0, 0);
};

/** Where things lie in a view of w × h, for each kind of way. */
export function viewOf(kind, w, h) {
  const gy = Math.round(h * (kind === "sea" ? 0.4 : 0.52));
  return { w, h, gy, rt: Math.round(h * 0.6), u: clamp(gy / 72, 1.2, 2.4) };
}

/**
 * A scene at c (0: its first end, 1: its other one) → { back, front, hung }: pictures for the page, those behind the travellers
 * and those before them, and the sun and the moon in it: { lamp, x, low, up, amount }. when: { hour, day }, or null: then it's the hour the scene was painted at. There may be two hours
 * in it, and two moods: they lie on top of each other, each as strong as it's near.
 */
export function piecesOf(scene, env, name, c, age = 0, when = null) {
  const { w, h, D } = env;
  const id = `way:${name}:${w}x${h}:${D}`;
  const back = [];
  const front = [];
  const hung = [];
  const { moods } = scene;
  const now = Math.max(0, moods.findLastIndex((at) => c >= at));
  const next = now + 1 < moods.length ? clamp(1 - (moods[now + 1] - c) / MELT) : 0; // how much of the next mood is there
  const shades = next > 0.02 ? [[now, 1 - next], [now + 1, next]] : [[now, 1]];
  // the same hour of the same way always looks like this
  const mark = (frame) => (!frame || (frame.plain && !scene.byDay) ? "" : `@${frame.id}`);
  const at = (frame) => (frame && !frame.night && scene.byDay) || scene;
  back.push(...skyOf(scene, env, id, c, shades, age, when, mark, at, hung));
  scene.strips.forEach((strip, n) => {
    const { depth, axis = "x", up = scene.up } = strip;
    const span = (strip.far ?? D) * depth;
    const long = axis === "y" ? h : w;
    const way = strip.at ? strip.at(c) : c; // a way in two parts: how much of this one is done
    const off = Math.round((up ? 1 - way : way) * span);
    const lift = Math.round(strip.lift?.(c, age) ?? 0); // a way that climbs, or the swell of the sea
    const shift = Math.round(strip.shift?.(c) ?? 0);
    const k = (px) => {
      const part = clamp((px - long / 2) / span);
      return up ? 1 - part : part;
    };
    const suns = strip.suns ?? scene.suns;
    const frames = when ? framesAt(suns, when.hour) : [[null, 1]];
    const looks = (strip.mood ? shades : [[-1, 1]]).flatMap(([mood, share]) => frames.map(([frame, part]) => ({ mood, frame, share: share * part })));
    const alphas = strengths(looks.map((look) => look.share));
    for (let i = Math.floor((off - AHEAD) / TILE); i * TILE < off + long + AHEAD; i += 1) {
      const from = i * TILE - off;
      const top = strip.top?.(i) ?? 0; // a way that climbs: every piece starts at its own height
      const box = axis === "y" ? { x: shift, y: from, w, h: TILE } : { x: from, y: strip.y + top + lift, w: TILE, h: strip.h };
      if (box.y > h + AHEAD || box.y + box.h < -AHEAD || box.x > w + AHEAD) continue;
      looks.forEach(({ mood, frame }, q) => {
        const m = moods[mood];
        // far things have the light of the hour everywhere at once; haze lies where the place is that makes it
        const lightThere = frame && !frame.plain && ((px) => {
          const here = k(px);
          return lightLine(suns, strip.mood ? (depth < 0.5 ? m : (m + here) / 2) : here, here, frame.hour);
        });
        (strip.front ? front : back).push({
          key: `${id}:${strip.name}:${i}:${mood}${mark(frame)}`, ...box, alpha: alphas[q],
          paint: (s) => inLight(s, axis === "y" ? [0, i * TILE] : [i * TILE, top], axis, frame, lightThere, (b) => {
            b.span = span;
            at(frame).strips[n].paint(b, k, m);
          }),
        });
      });
    }
  });
  return { back, front, hung };
}

// A piece whose upper left corner is px `x`, `y` of its layer, painted, and then the light of the hour on it. Lamps shine
// over its edges, so it's painted with a bit more on both sides.
function inLight(s, [x, y], axis, frame, light, paint) {
  const how = { night: Boolean(frame?.night) };
  if (!light) return onGrid(s, (g) => paint(brush(g, x, y, how)));
  return onGrid(s, (g) => {
    const [mx, my] = !frame.night && !(frame.dark > 0) ? [0, 0] : axis === "y" ? [0, SPILL] : [SPILL, 0];
    const big = mx || my ? gridSurface(g.w + mx * 2, g.h + my * 2) : g;
    paint(brush(big, x - mx, y - my, how));
    fallOn(big, axis === "y" ? (i) => light(y - my + i) : (i) => light(x - mx + i), { rows: axis === "y" });
    if (big !== g) for (let row = 0; row < g.h; row += 1) g.data.set(big.data.subarray((row + my) * big.w + mx, (row + my) * big.w + mx + g.w), row * g.w);
  });
}
// { grade, dark } at a spot, worked out once: by: what decides how dark it is, there: what decides the haze.
const lightLines = new Map();
function lightLine(suns, by, there, hour) {
  const [p, q] = [Math.round(by * 96), Math.round(there * 96)];
  const key = `${suns.join()}|${hour}|${p}|${q}`;
  let line = lightLines.get(key);
  if (!line) {
    const [one, two] = [gradeOn(suns, p / 96, hour), gradeOn(suns, q / 96, hour)];
    line = { grade: { multiply: one.multiply, haze: two.haze, sun: two.sun }, dark: darkOn(suns, p / 96, hour) };
    if (lightLines.size > 6000) lightLines.clear();
    lightLines.set(key, line);
  }
  return line;
}

// How well the stars are seen over a place, and how much of the northern lights.
const CLEAR = { neon: 0.45, rust: 0.3, orbit: 0, space: 0, cave: 0, rift: 0 };
// The sky of a scene: in one picture as it was painted, or by the hour: the heaven, what hangs in it, and the land before it.
function skyOf(scene, env, id, c, shades, age, when, mark, at, hung) {
  const { w, h, D, gy, u } = env;
  const { moods, skyDepth = 0, suns, open = () => true } = scene;
  const high = scene.skyHigh ?? h;
  const wide = w + Math.ceil(D * skyDepth);
  const box = { x: -Math.round((scene.up ? 1 - c : c) * D * skyDepth), y: 0, w: wide, h: high };
  if (!when) {
    const alphas = strengths(shades.map(([, share]) => share));
    return shades.map(([i], q) => ({ key: `${id}:sky:${i}`, ...box, alpha: alphas[q], paint: (s) => onGrid(s, (g) => scene.sky(brush(g, 0), moods[i])) }));
  }
  const { hour, day } = when;
  const frames = framesAt(suns, hour);
  const over = strengths(frames.map(([, part]) => part));
  const land = (i, alpha, clear) => frames.map(([frame], q) => ({
    key: `${id}:${clear ? "land" : "sky"}:${i}${mark(frame)}`, ...box, alpha: alpha * over[q],
    paint: (s) => onGrid(s, (g) => {
      at(frame).sky(brush(g, 0, 0, { clear, night: frame.night }), moods[i]);
      if (!frame.plain) fallOn(g, () => lightLine(suns, moods[i], moods[i], frame.hour));
    }),
  }));
  const [seen, hidden] = [shades.filter(([i]) => open(moods[i])), shades.filter(([i]) => !open(moods[i]))];
  const first = open(moods[shades[0][0]]);
  const shut = hidden.flatMap(([i, share]) => land(i, first ? share : 1, false));
  if (!seen.length) return shut;
  const all = first ? 1 : seen[0][1]; // under an open sky, or on the way out to one
  const horizon = scene.horizon ?? gy;
  const skies = skiesAt(suns, hour);
  const looks = seen.flatMap(([i, share]) => skies.map(([turn, part]) => ({ i, turn, share: share * part })));
  const alphas = strengths(looks.map((look) => look.share));
  const out = looks.map(({ i, turn }, q) => ({
    key: `${id}:heaven:${i}:${turn.toFixed(2)}`, ...box, alpha: all * alphas[q],
    paint: (s) => onGrid(s, (g) => {
      const colors = heavensOn(suns, moods[i], turn, scene.day(moods[i]));
      bands(g, colors, Math.min(high, Math.round(horizon * 1.06)));
      if (horizon * 1.06 < high) g.rect(0, Math.round(horizon * 1.06), wide, high, colors[3]);
    }),
  }));
  // what hangs in it
  const [a, b, part] = spotOf(suns, c);
  const dark = darkOn(suns, c, hour);
  const hang = (p, x, y, alpha) => alpha > 0.02 && x < w && x + p.w > 0 && y < high && y + p.h > 0 && out.push({ key: `way:${p.name}`, x, y, w: p.w, h: p.h, alpha: Math.min(1, alpha), paint: (s) => onGrid(s, (g) => blit(g, p.data, p.w, p.h, 0, 0)) });
  const clear = (CLEAR[a] ?? 1) * (1 - part) + (CLEAR[b] ?? 1) * part;
  const up = Math.round(horizon);
  if (dark > 0) {
    hang(milkyWay(wide, up), box.x, 0, all * dark * clear * clear * 0.8);
    hang(starPicture(wide, up, 0), box.x, 0, all * dark * clear);
    hang(starPicture(wide, up, 1), box.x, 0, all * dark * clear * (0.62 + 0.38 * Math.sin(age * 1.9)));
    const north = (a === "snow" ? 1 - part : 0) + (b === "snow" ? part : 0);
    if (north > 0) for (let look = 0; look < 3; look += 1) hang(aurora(wide + 40, up, look), box.x - 20 + Math.round(16 * Math.sin(age * 0.13 + look * 2)), 0, all * dark * north * clamp(0.5 + 0.62 * Math.sin(age * 0.3 + look * 2.1)));
  }
  const [one, two] = [a, b].map((name) => lampsOfHeaven(name === "space" || name === "rift" || name === "cave" ? "sky" : name, hour, scene.noon?.(c)));
  for (const lamp of ["sun", "moon"]) {
    const [p, q] = [one[lamp] ?? two[lamp], two[lamp] ?? one[lamp]];
    if (!p) continue;
    const share = (one[lamp] ? 1 - part : 0) + (two[lamp] ? part : 0);
    const [x, y, low] = ["x", "y", "low"].map((key) => p[key] + (q[key] - p[key]) * part);
    const image = lamp === "sun" ? sunPicture(Math.round(8 * u), low) : moonPicture(Math.round(6.5 * u), day);
    hung.push({ lamp, x: w * x, low, up: y < 1, amount: all * share * (lamp === "sun" ? low : dark) });
    hang(image, Math.round(w * x - image.w / 2), Math.round(horizon * y - image.h / 2), all * share * (lamp === "sun" ? 1 : dark * 1.7));
  }
  // the land before it: two moods side by side for a moment, never both half gone
  for (const [i, share] of seen) out.push(...land(i, seen.length > 1 ? Math.min(1, share * 2) : all, true));
  return first ? [...out, ...shut] : [...shut, ...out];
}

// ================================================================ small pictures that move: things to collect, to run into, to look at

// What sparkles on the way, one kind for each kind of way. frame 0–3.
const SPARKS = {
  road: ["#ffcf4d", "#fff6c8"], climb: ["#ff8fb8", "#ffe6f0"], sea: ["#8affea", "#ffffff"], rail: ["#ffb54d", "#fff1a8"],
  rocket: ["#a7c8ff", "#ffffff"], cave: ["#5fe0d0", "#e0fff8"], mine: ["#c98aff", "#f4e0ff"], portal: ["#ff8ad8", "#ffffff"],
};
export const spark = (kind, frame) => stamp(`spark:${kind}:${frame}`, 15, 15, (p) => {
  const [color, light] = SPARKS[kind];
  const dark = mix(color, "#1c1236", 0.35);
  p.part((l) => {
    const [cx, cy] = [7, 7];
    if (kind === "road") for (const [y, half] of [[-4, 0], [-3, 0], [-2, 1], [-1, 4], [0, 3], [1, 2], [2, 3], [3, 3]]) for (let x = -half; x <= half; x += 1) !(y === 3 && Math.abs(x) < 2) && l.px(cx + x, cy + y, x > 1 ? dark : y < 0 && x < 1 ? light : color);
    else if (kind === "climb") for (const [dx, dy] of [[0, -3], [3, -1], [2, 2], [-2, 2], [-3, -1]]) blob(l, cx + dx, cy + dy, 1.6, 1.6, dy > 0 ? dark : color), blob(l, cx, cy, 1.2, 1.2, "#fff1a8");
    else if (kind === "sea") poly(l, [[3, 9], [5, 5], [7, 3], [9, 5], [12, 9], [9, 11], [5, 11]], color), l.rect(6, 5, 1, 5, dark), l.rect(9, 6, 1, 4, dark), l.rect(4, 8, 1, 2, light);
    else if (kind === "rail") l.rect(3, 5, 9, 6, "#fff1d8"), stroke(l, 3, 5, 7, 8, "#c98a5a"), stroke(l, 11, 5, 7, 8, "#c98a5a"), l.rect(6, 7, 3, 3, "#e2443f");
    else poly(l, [[7, 2], [11, 6], [7.5, 13], [3, 6]], color), poly(l, [[7, 2], [7, 12], [3, 6]], light), l.rect(8, 6, 2, 3, dark), l.rect(4, 6, 7, 1, mix(color, "#ffffff", 0.5));
  });
  // the glint that goes round
  const [gx, gy2] = [[3, 3], [11, 4], [10, 10], [4, 9]][frame];
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(gx + dx, gy2 + dy, dx || dy ? withAlpha("#ffffff", 0.75) : "#ffffff");
});
// A thing collected goes up in light. frame 0–4.
export const burst = (kind, frame) => stamp(`burst:${kind}:${frame}`, 29, 29, (p) => {
  const [color, light] = SPARKS[kind];
  const r = 3 + frame * 2.4;
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU + frame * 0.12;
    const size = frame < 2 ? 2 : 1;
    p.rect(Math.round(14 + Math.cos(a) * r), Math.round(14 + Math.sin(a) * r), size, size, i % 2 ? color : light);
  }
  if (frame < 2) blob(p, 14, 14, 3 - frame, 3 - frame, "#ffffff");
});

// What a vehicle passes behind in the middle of a road, so it comes out as the next place's: a bridge pillar, a spire of rock.
const WIPES = {
  highway: (h) => stamp(`wipe:highway:${h}`, 128, h, (p) => p.part((l) => {
    l.rect(8, 0, 112, h, "#7d7684");
    for (let y = 0; y < h; y += 1) for (let x = 8; x < 120; x += 1) {
      const n = noise(x >> 2, y >> 1, 4);
      const edge = x < 14 ? "#9f98a6" : x > 104 ? "#575064" : null;
      if (edge || n > 0.9) l.px(x, y, edge ?? "#8d8694");
      if (y % 44 === 43) l.px(x, y, "#575064");
    }
    // ivy on the country's side, paint on the city's
    for (let i = 0; i < 300; i += 1) {
      const y = Math.floor(noise(i, 3, 3) * h);
      const x = 6 + Math.floor(noise(i, 4, 3) ** 2 * (34 + 14 * Math.sin(y / 23)));
      l.rect(x, y, 3, 2, ["#3f7a30", "#5b9c48", "#2f5f2a"][i % 3]);
    }
    const y = Math.round(h * 0.34);
    for (const [x, c, r] of [[78, "#ff5fa2", 17], [96, "#6ff0dc", 11]]) ring(l, x, y + (r === 11 ? 20 : 0), r, r, c, 4);
    for (let q = 0; q < 5; q += 1) stroke(l, 62 + q * 10, y + 44, 68 + q * 10, y + 56, q % 2 ? "#ffcf4d" : "#a77bff", 3);
  })),
  "desert-road": (h) => stamp(`wipe:desert:${h}`, 128, h, (p) => p.part((l) => {
    for (let y = 0; y < h; y += 1) {
      const left = Math.round(12 + 7 * Math.sin(y / 31) + 3 * noise(y >> 2, 3, 3));
      const right = Math.round(114 + 6 * Math.sin(y / 23 + 2) + 4 * noise(y >> 2, 5, 3));
      const layer = Math.floor((y + 3 * Math.sin(y / 9)) / 11) % 4;
      const [base, light, dark] = [["#b06438", "#cc8450", "#7f4224"], ["#a4552e", "#bf7444", "#743a1e"], ["#c07a48", "#dc9c64", "#8f522e"], ["#a85c34", "#c47c4a", "#7a4022"]][layer];
      l.rect(left, y, right - left, 1, base);
      l.rect(left, y, 16 + Math.round(6 * noise(y >> 1, 7, 7)), 1, light);
      l.rect(right - 26 - Math.round(8 * noise(y >> 1, 8, 7)), y, 26, 1, dark);
      for (let i = 0; i < 6; i += 1) l.px(left + 14 + Math.floor(noise(i, y, 9) * (right - left - 40)), y, i % 2 ? dark : light);
    }
  })),
};
export const wipeOf = (route, h) => WIPES[route]?.(h) ?? null;

// ---------------------------------------------------------------- at sea

export const gull = (frame) => stamp(`gull:${frame}`, 18, 12, (p) => p.part((l) => {
  const lift = [[-4, -2], [-1, 0], [3, 2], [-1, 0]][frame];
  stroke(l, 8, 6, 3, 6 + lift[0], "#ffffff", 2);
  stroke(l, 8, 6, 13, 6 + lift[0], "#e2e8ee", 2);
  l.rect(2, 6 + lift[0], 2, 1, "#46505c");
  l.rect(13, 6 + lift[0], 2, 1, "#46505c");
  l.rect(6, 6, 6, 2, "#ffffff");
  l.rect(11, 5, 2, 2, "#ffffff");
  l.px(13, 6, "#ffb02e");
}));
// a: its angle on the way out of the water and in again, in 7 pictures
export const dolphin = (step, color = "#6f8fa8") => stamp(`dolphin:${step}:${color}`, 44, 44, (p) => p.part((l) => {
  const a = -1.05 + step * 0.35;
  const at = (x, y) => [22 + Math.cos(a) * x - Math.sin(a) * y, 22 + Math.sin(a) * x + Math.cos(a) * y];
  const shape = (points, c) => poly(l, points.map(([x, y]) => at(x, y)), c);
  shape([[-15, 0], [-19, -5], [-20, 1], [-17, 5], [-14, 2]], mix(color, "#1c1236", 0.25));
  shape([[-15, -1], [-6, -6], [4, -6.5], [11, -3], [17, -0.5], [17, 1], [11, 3], [2, 4.5], [-8, 3], [-15, 1.5]], color);
  shape([[-2, 2], [8, 1.5], [15, 1], [11, 3], [2, 4.6], [-7, 3.2]], "#dfeaf0");
  shape([[-3, -6], [-5, -11], [3, -6.4]], mix(color, "#1c1236", 0.2));
  shape([[2, 3], [-1, 8], [6, 3]], mix(color, "#1c1236", 0.25));
  shape([[-6, -5.6], [4, -6.2], [10, -3.2], [4, -4]], mix(color, "#ffffff", 0.3));
  const [ex, ey] = at(10, -1);
  l.rect(ex, ey, 1, 1, OUTLINE);
}));
export const flyingFish = (frame) => stamp(`flyingfish:${frame}`, 20, 14, (p) => p.part((l) => {
  poly(l, [[2, 6], [5, 8], [12, 5.6], [17, 7.5], [12, 10], [5, 9], [2, 11.5]], "#5fb8d8");
  l.rect(6, 9, 8, 1, "#e8fbff");
  poly(l, frame ? [[9, 7], [4, 1], [12, 6]] : [[9, 8], [5, 13], [12, 9]], "#bff0f4");
  l.px(15, 7, OUTLINE);
}));
export const splash = (frame, wide = 1) => stamp(`splash:${frame}:${wide}`, 40, 24, (p) => {
  for (let i = 0; i < 12 * wide; i += 1) {
    const a = -Math.PI * (0.12 + 0.76 * noise(i, 3, 3));
    const r = (3 + frame * 3.2) * (0.6 + noise(i, 4, 4));
    const y = 20 + Math.sin(a) * r + frame * frame * 0.7;
    if (y < 22) p.rect(Math.round(20 + Math.cos(a) * r * 1.2), Math.round(y), frame < 3 ? 2 : 1, frame < 2 ? 2 : 1, i % 3 ? "#ffffff" : "#bfe6f2");
  }
  p.rect(20 - 4 - frame * 3, 21, 8 + frame * 6, 1, withAlpha("#ffffff", 0.8 - frame * 0.15));
});
const hull = (l, x0, x1, y, high, color, { bow = 6, stern = 2 } = {}) => {
  for (let q = 0; q < high; q += 1) {
    const k = q / high;
    l.rect(x0 + stern * k, y + q, x1 - x0 - stern * k - bow * k, 1, q < 2 ? mix(color, "#ffffff", 0.35) : k > 0.66 ? mix(color, "#1c1236", 0.4) : color);
  }
};
// Boats seen from the side, their bow to the right; the water's line is the picture's bottom, less 3 px.
export const boatOf = (kind, look = 0) => stamp(`boat:${kind}:${look}`, { sail: 46, fisher: 62, dhow: 58, ferry: 196, tanker: 150 }[kind], { sail: 54, fisher: 46, dhow: 60, ferry: 84, tanker: 52 }[kind], (p) => {
  const base = p.h - 3;
  p.part((l) => {
    if (kind === "sail") {
      const sail = ["#f7f4ea", "#f2b92e", "#e2604d"][look % 3];
      hull(l, 5, 42, base - 8, 8, ["#7a3b2a", "#2f5fb3", "#f2f7f8"][look % 3], { bow: 9, stern: 4 });
      l.rect(21, 4, 2, base - 11, "#5e3a20");
      poly(l, [[24, 5], [24, base - 12], [41, base - 12]], sail);
      poly(l, [[24, 5], [24, base - 12], [30, base - 12]], mix(sail, "#ffffff", 0.45));
      poly(l, [[19, 12], [19, base - 12], [7, base - 12]], mix(sail, "#1c1236", 0.16));
      l.rect(24, 24, 11, 1, mix(sail, "#1c1236", 0.25));
    } else if (kind === "fisher") {
      const color = ["#c8402e", "#2f5fb3", "#3f8a6a"][look % 3];
      hull(l, 4, 58, base - 12, 12, color, { bow: 10, stern: 3 });
      l.rect(4, base - 6, 50, 1, "#f7f4ea");
      l.rect(14, base - 26, 18, 14, "#f2f7f8");
      l.rect(12, base - 28, 22, 3, color);
      l.rect(17, base - 23, 5, 5, "#8fd0e4");
      l.rect(24, base - 23, 5, 5, "#8fd0e4");
      l.rect(30, base - 26, 2, 14, "#b4c0c5");
      l.rect(43, 5, 2, base - 17, "#6b4326");
      stroke(l, 44, 8, 57, base - 14, "#6b4326");
      stroke(l, 44, 8, 32, base - 26, "#8a6a4a");
      for (let q = 0; q < 6; q += 1) l.rect(46 + q * 2, base - 14 - (q % 2), 2, 3, q % 2 ? "#4f9a86" : "#3a7a6a");
      l.rect(20, base - 38, 2, 10, "#6b7079");
      l.rect(22, base - 38, 6, 4, "#ffcf4d");
    } else if (kind === "dhow") {
      const sail = ["#f8ecd0", "#e08455"][look % 2];
      hull(l, 5, 52, base - 9, 9, "#7a4a26", { bow: 13, stern: 3 });
      poly(l, [[42, base - 9], [57, base - 16], [50, base - 5]], "#8f5a30");
      l.rect(3, base - 14, 8, 6, "#8f5a30");
      l.rect(5, base - 5, 38, 1, "#e6c888");
      l.rect(25, 12, 2, base - 21, "#5e3a20");
      stroke(l, 10, base - 18, 47, 5, "#5e3a20", 2);
      poly(l, [[12, base - 18], [46, 6], [45, base - 14]], sail);
      poly(l, [[12, base - 18], [46, 6], [33, base - 16]], mix(sail, "#ffffff", 0.35));
      stroke(l, 24, base - 26, 44, base - 20, mix(sail, "#1c1236", 0.18));
    } else if (kind === "tanker") {
      hull(l, 3, 146, base - 15, 15, "#5a3438", { bow: 9, stern: 2 });
      l.rect(5, base - 13, 136, 5, "#2f3a4a");
      l.rect(8, base - 34, 24, 19, "#e6ecee");
      l.rect(8, base - 36, 28, 3, "#c8402e");
      for (let q = 0; q < 3; q += 1) l.rect(11 + q * 7, base - 30, 5, 4, "#5fa0b8");
      l.rect(15, base - 46, 7, 11, "#f08a3c");
      l.rect(15, base - 46, 7, 3, "#2f3a4a");
      for (let q = 0; q < 6; q += 1) for (let r = 0; r < 2 + (q % 2); r += 1) {
        const c = ["#c8402e", "#3f8a6a", "#f2b92e", "#2f5fb3"][(q + r * 3) % 4];
        l.rect(42 + q * 16, base - 22 - r * 7, 15, 7, c);
        for (let z = 2; z < 14; z += 3) l.rect(42 + q * 16 + z, base - 21 - r * 7, 1, 5, mix(c, "#1c1236", 0.25));
      }
    } else {
      hull(l, 4, 190, base - 22, 22, "#f2f7f8", { bow: 16, stern: 3 });
      l.rect(5, base - 12, 176, 3, "#c8402e");
      for (let q = 0; q < 6; q += 1) l.rect(5 + q, base - 8 + q, 170 - q * 3, 1, "#2f5fb3");
      for (let q = 0; q < 13; q += 1) l.rect(18 + q * 11, base - 18, 5, 4, "#3d5878");
      // the cabins, the open deck in front, the bridge
      l.rect(14, base - 42, 104, 20, "#ffffff");
      l.rect(14, base - 25, 104, 3, "#b4c0c5");
      for (let q = 0; q < 9; q += 1) l.rect(20 + q * 11, base - 38, 8, 8, q % 4 === 2 ? "#ffe9a8" : "#8fd0e4");
      l.rect(10, base - 45, 114, 3, "#c8402e");
      l.rect(84, base - 60, 30, 15, "#ffffff");
      l.rect(86, base - 57, 28, 6, "#8fd0e4");
      l.rect(82, base - 62, 35, 3, "#c8402e");
      l.rect(36, base - 63, 15, 18, "#f2b92e");
      l.rect(36, base - 66, 15, 5, "#2c3e60");
      l.rect(47, base - 61, 3, 16, "#c8902a");
      l.rect(99, base - 76, 2, 15, "#6b7079");
      l.rect(101, base - 76, 8, 5, "#c8402e");
      blob(l, 68, base - 45, 7, 4, "#ff9a1a", 0);
    }
  });
  if (kind === "ferry") {
    // the rail of the open deck, where the passengers stand
    for (let q = 120; q < 188; q += 8) p.rect(q, base - 32, 1, 10, "#8d989e");
    p.rect(119, base - 32, 70, 1, "#d5dde0");
    p.rect(119, base - 28, 70, 1, "#b4c0c5");
  }
  // it lies in the water
  for (let x = 0; x < p.w; x += 1) for (let y = base - 1; y < p.h; y += 1) if (p.data[y * p.w + x] || (p.data[(base - 3) * p.w + x] && y === base)) p.data[y * p.w + x] = noise(x >> 1, y, 3) > 0.35 ? P("#e6f6fa") : 0;
});
export const floating = (kind) => stamp(`floating:${kind}`, 30, 26, (p) => {
  p.part((l) => {
    if (kind === "ice") {
      poly(l, [[4, 21], [7, 10], [11, 4], [14, 12], [19, 7], [23, 15], [26, 21]], "#7cc8ea");
      poly(l, [[6, 20], [8, 11], [11, 5], [12, 14], [11, 21]], "#e4fbff");
      poly(l, [[19, 8], [23, 15], [25, 21], [19, 21]], "#4a9ac8");
    } else if (kind === "wood") {
      l.rect(3, 15, 24, 5, "#8a5a30");
      l.rect(3, 15, 24, 1, "#b8834e");
      l.rect(3, 19, 24, 1, "#5f3f28");
      blob(l, 26, 17, 2, 2.4, "#d8a868");
      stroke(l, 12, 15, 9, 10, "#7a5030", 2);
      l.rect(17, 13, 3, 2, "#5b9c48");
    } else if (kind === "buoy") {
      poly(l, [[9, 20], [21, 20], [18, 8], [12, 8]], "#e2443f");
      l.rect(11, 13, 9, 3, "#f7f4ea");
      l.rect(10, 9, 2, 11, "#ff8070");
      l.rect(13, 4, 4, 4, "#ffcf4d");
      l.rect(14, 2, 2, 2, "#3d4650");
      l.rect(7, 19, 16, 3, "#a52f2c");
    } else {
      poly(l, [[3, 21], [6, 12], [12, 7], [18, 9], [23, 14], [27, 21]], "#6b7a80");
      poly(l, [[6, 14], [12, 7], [16, 9], [11, 17], [5, 20]], "#94a4a8");
      poly(l, [[20, 13], [24, 16], [27, 21], [18, 21]], "#4a565c");
    }
  });
  const low = kind === "wood" ? 19 : 21;
  for (let x = 2; x < 28; x += 1) if (noise(x >> 1, 2, 3) > 0.3) p.rect(x, low + (noise(x >> 2, 4, 3) > 0.5 ? 1 : 0), 1, 1, "#e6f6fa");
});

// ---------------------------------------------------------------- what carries a light, and what is only there at night

/** Where a boat has its lamps, in its own picture: [x, y, r, colour]. */
export const BOAT_LAMPS = {
  sail: [[22, 6, 7, "#fff6d0"], [9, 41, 13, "#ffd873"]], fisher: [[25, 9, 18, "#ffcf4d"], [24, 24, 12, "#ffd98a"], [51, 27, 8, "#7dff8a"]], dhow: [[7, 40, 15, "#ffb54d"], [47, 8, 7, "#fff6d0"]],
  ferry: [[104, 7, 9, "#ff5a4a"], [60, 44, 34, "#ffe9a8"], [98, 26, 18, "#ffe9a8"], [184, 56, 12, "#7dff8a"]], tanker: [[18, 6, 9, "#ff5a4a"], [20, 20, 18, "#ffe9a8"], [140, 30, 9, "#7dff8a"]],
};
/** A small lantern in the hand; a torch for the snow. */
export const handLantern = () => stamp("hand:lantern", 7, 11, (p) => p.part((l) => {
  l.rect(2, 1, 3, 1, "#8a5a30");
  l.rect(2, 2, 3, 1, "#c98a4a");
  l.rect(1, 3, 5, 5, "#ffc46b");
  l.rect(2, 4, 3, 3, "#ffe07a");
  l.rect(1, 8, 5, 1, "#8a5a30");
}));
export const torchSkier = (step) => stamp(`torchskier:${step}`, 22, 22, (p) => p.part((l) => {
  const coat = ["#e2443f", "#3d6aa8", "#3f8a6a"][step % 3];
  l.rect(3, 19, 15, 1, "#f2b92e");
  l.rect(2, 18, 2, 1, "#f2b92e");
  stroke(l, 9, 14, 7, 18, "#2c3e60", 2);
  stroke(l, 11, 14, 12, 18, "#2c3e60", 2);
  l.rect(8, 9, 5, 6, coat);
  l.rect(8, 5, 5, 4, "#e8b088");
  l.rect(8, 3, 5, 3, coat);
  stroke(l, 8, 10, 4, 8, coat, 2);
  l.rect(3, 4, 1, 6, "#8a5a30");
  l.rect(2, 1, 3, 3, "#ffb54d");
  l.rect(3, 1, 1, 2, "#fff1a8");
}));
/** A comet: its head at the lower left, its tail blown away to the upper right. */
export const comet = () => stamp("comet", 150, 84, (p) => {
  for (let i = 0; i < 1500; i += 1) {
    const far = noise(i, 1, 61) ** 1.5;
    const wide = 2 + far * 21;
    const off = (noise(i, 2, 61) + noise(i, 3, 61) - 1) * wide;
    p.px(14 + far * 132 + off * 0.45, 70 - far * 62 + off - far * far * 6, withAlpha(far < 0.12 ? "#ffffff" : i % 5 ? "#a8dcff" : "#d8c8ff", (1 - far) * 0.75));
  }
  for (const [r, color] of [[8, withAlpha("#bfe6ff", 0.35)], [5, withAlpha("#e8f8ff", 0.7)], [3, "#ffffff"]]) blob(p, 14, 70, r, r, color);
});
/** Something of the sea that shines by itself. frame 0 to 3: it opens and closes. */
export const jelly = (look, frame) => stamp(`jelly:${look}:${frame}`, 15, 18, (p) => {
  const [bell, rim] = [["#7ad8ff", "#d8f8ff"], ["#ff9ae0", "#ffe0f6"]][look % 2];
  const wide = 5 + [0, 1, 1, 0][frame];
  for (let y = 0; y < 6; y += 1) {
    const half = Math.round(wide * Math.sqrt(1 - ((5 - y) / 6) ** 2));
    p.rect(7 - half, 2 + y, half * 2 + 1, 1, withAlpha(bell, 0.55));
  }
  p.rect(7 - wide, 7, wide * 2 + 1, 1, rim);
  p.rect(5, 3, 3, 1, rim);
  for (const [q, x] of [3, 6, 8, 11].entries()) for (let y = 0; y < 8 - (q % 2) * 2; y += 1) p.px(x + Math.round(Math.sin(y * 0.8 + q + frame * 1.57)), 8 + y, withAlpha(rim, 0.7 - y * 0.08));
});
