// Loxper world: what shines in the dark, and the pools of light it throws on the ground. Pure: no DOM.
//
// A picture says itself where its lights are: whoever paints a lamp calls halo(), whoever paints a window calls pane(), and
// while somebody listens (listen()) both are written down. So one painting gives everything the hour needs:
//
//   by day            the lamps are off: dull glass, no light in the air (where the sun shines; a fire always burns)
//   in the dark       the picture, what shines of it on its own (`glow`) and its pools on the ground (`light`)
//   in the caves      it's the other way round: lamps by day, and at night they go down and the crystals take over
//
// No world.time: the picture as it is, nothing else.

import { BIOMES } from "./city-kit.js";
import { blit, halo as softLight } from "./pixel-kit.js";
import { gridSurface, mix, parseColor } from "./world-art.js";

// ---------------------------------------------------------------- the ear

const PROBE = "#00000000"; // "painted" where a light is: leaves no mark, but comes through every offset to the picture itself
let heard = null; // the lights of the picture that's being painted now
let quiet = false; // by day there's no light in the air
let spot = null;

/** While somebody listens, this grid tells where on it a light is. For pictures made on a grid of their own first. */
export function answer(g) {
  if (!heard || g.answers) return g;
  const { px } = g;
  g.answers = true;
  g.px = (x, y, color) => (color === PROBE ? void (spot = [x, y]) : px(x, y, color));
  return g;
}
/** Paints on g and writes its lights down in g.lights: [{ x, y, r | w and h, color, amount }], in its own px. */
export function listen(g, paint, { dull = false } = {}) {
  const before = [heard, quiet];
  [heard, quiet] = [[], dull];
  const { px } = g;
  try {
    paint(answer(g));
    g.lights = heard;
  } finally {
    Object.assign(g, { px, answers: false });
    [heard, quiet] = before;
  }
  return g;
}
/** The picture is turned round after its lights were written down: so are they. */
export function turnLights(g) {
  for (const light of heard ?? []) light.x = g.w - light.x - (light.w ?? 0);
}
const FIRE = /^#ff[6-9a][0-9a-f][0-3][0-9a-f]$/i; // the colour of a flame: nobody puts it out in the morning
function tell(g, light) {
  if (!heard) return;
  spot = null;
  g.px(light.x, light.y, PROBE);
  if (spot) heard.push({ ...light, x: spot[0], y: spot[1], fire: light.fire ?? FIRE.test(light.color) });
}
/** Light in the air around a lamp or a sign: pixel-kit's halo, for pictures that know the hour. */
export function halo(g, x, y, r, color, amount = 0.28) {
  tell(g, { x, y, r, color, amount });
  if (!quiet || FIRE.test(color)) softLight(g, x, y, r, color, amount);
}
/** The same for a painter with a soft light of its own. → is it burning now? always: also by day (a status lamp). */
export function lightAt(g, x, y, r, color, amount = 0.28, always = false) {
  tell(g, { x, y, r, color, amount, ...(always && { fire: true }) });
  return !quiet || always || FIRE.test(color);
}
/** Says that a window is here: x, y, w, h of its glass, in the colour it's painted in. warm: its colour with a lamp behind it. */
export const pane = (g, x, y, w, h, color, warm = null) => {
  if (Math.max(...rgb(color).slice(0, 3)) > 150) tell(g, { x, y, w, h, color, home: true, warm }); // a dark one has nobody behind it
};
/**
 * Says that a whole part of the picture shines by itself, more or less (k: 0 to 1): a screen, a goods counter under its
 * lamps; vivid: only what has that much colour in it, so a mushroom's cap shines and its stem doesn't.
 */
export const shineAt = (g, x, y, w, h, color, { k = 0.7, vivid = 0, power = 0.3, fire } = {}) => tell(g, { x, y, w, h, color, k, vivid, power, fire });

// ---------------------------------------------------------------- what shines, and how it looks when it doesn't

const rgb = (hex) => parseColor(hex);
const pack = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const far = (value, [r, g, b]) => Math.abs((value & 255) - r) + Math.abs(((value >> 8) & 255) - g) + Math.abs(((value >> 16) & 255) - b);
const tonesOf = (() => {
  const known = new Map();
  return (color) => {
    if (!known.has(color)) known.set(color, [color, mix(color, "#ffffff", 0.3), mix(color, "#ffffff", 0.6), mix(color, "#fff6dc", 0.8), mix(color, "#1c1236", 0.16), mix(color, "#1c1236", 0.3)].map(rgb));
    return known.get(color);
  };
})();
// Every pixel that is light, and the light it belongs to. Snow on a lantern is white too, but it only shines back.
function eachLit(g, visit) {
  for (const light of g.lights) {
    const tones = tonesOf(light.color);
    const [x0, y0, x1, y1] = light.w ? [light.x, light.y, light.x + light.w, light.y + light.h] : [light.x - light.r, light.y - light.r, light.x + light.r, light.y + light.r];
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(g.h, Math.ceil(y1)); y += 1) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(g.w, Math.ceil(x1)); x += 1) {
      const value = g.data[y * g.w + x];
      if (value >>> 24 < 250 || (!light.w && Math.hypot(x + 0.5 - light.x, y + 0.5 - light.y) > light.r)) continue;
      if (light.k) {
        if (!light.vivid || Math.max(...parts(value)) - Math.min(...parts(value)) >= light.vivid) visit(y * g.w + x, value, light);
        continue;
      }
      const white = (value & 0xffffff) === 0xffffff && Math.hypot(x + 0.5 - light.x, y + 0.5 - light.y) < Math.max(3, light.r * 0.4);
      if (white || tones.some((tone) => far(value, tone) < 54)) visit(y * g.w + x, value, light);
    }
  }
}
/** What shines of a painted picture (with .lights) → a surface of the same size, or null. low: only these lights, and faint. */
function shineOf(g, { only = () => true, power = 1 } = {}) {
  const out = gridSurface(g.w, g.h);
  let any = false;
  for (const light of g.lights) if (!light.w && only(light)) {
    softLight(out, light.x, light.y, light.r, light.color, Math.min(0.5, light.amount * 1.3) * power);
    any = true;
  }
  eachLit(g, (i, value, light) => {
    if (!only(light)) return;
    // the strongest light on a pixel stays
    const alpha = Math.round(255 * (light.k ?? 1));
    if (out.data[i] >>> 24 < alpha) out.data[i] = (((light.warm ? toward(value, rgb(light.warm), 0.8) : value) & 0xffffff) | (alpha << 24)) >>> 0;
    any = true;
  });
  return any ? out : null;
}
const parts = (value) => [value & 255, (value >> 8) & 255, (value >> 16) & 255];
const toward = (value, [r, g, b], k, dim = 1) => pack(parts(value).map((c, i) => Math.round((c + ([r, g, b][i] - c) * k) * dim)));
const [GLASS, LAMP, TUBE, EMBER] = ["#6f8ea6", "#c4c2b6", "#4d4770", "#4a2f2a"].map(rgb);
/** The same picture with its lights out. off(light): which ones. */
function putOut(g, place, off) {
  eachLit(g, (i, value, light) => {
    if (light.fire || light.k || !off(light)) return;
    g.data[i] = place === "neon" ? toward(value, TUBE, 0.5) : place === "cave" ? toward(value, EMBER, 0.5) : light.w ? toward(value, GLASS, 0.74) : toward(value, LAMP, 0.62, 0.92);
  });
  return g;
}

// ---------------------------------------------------------------- the pools on the ground

/** Where a picture's lights fall. ground: the y its feet are at; look: what this kind says better itself. */
function poolsOf(g, ground, look) {
  const found = [];
  for (const { x, y, w = 0, h = 0, r = 0, color, amount = 0, power = 0.3, k = 0 } of g.lights) {
    if (!power) continue;
    const height = Math.max(0, ground - y - h);
    if (height > 34 + r * 1.6) continue; // too high up: it lights the air
    found.push(w
      ? { x: x + w / 2, y: Math.max(y + h, ground - 1), r: 14 + w * (k ? 0.7 : 1), color, power }
      : { x, y: Math.max(y, Math.min(ground - 2, y + height)), r: 12 + r * 2 + height * 0.45, color, power: Math.min(0.85, (0.2 + amount * 1.7) * (1 - height / 110)) });
  }
  found.sort((a, b) => b.power * b.r - a.power * a.r);
  const pools = [];
  for (const p of found) if (pools.length < (g.w > 90 ? 4 : 2) && !pools.some((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.3) < (q.r + p.r) * 0.3)) pools.push(p);
  return pools.map((p) => ({ ...p, r: Math.max(12, Math.min(96, Math.round((p.r * (look?.reach ?? 1)) / 4) * 4)), power: Math.min(1, p.power * (look?.power ?? 1)) }));
}

// ---------------------------------------------------------------- by the hour

const SUNNY = new Set(["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit"]);
const isLamp = (color) => { const [r, g, b] = rgb(color); return r > 200 && g > 125 && b < r * 0.85; }; // not a crystal, not a red cap
/** Whether light on the ground is seen there: the night city's picture is never darkened, its streets are painted lit. */
export const hasPools = (place) => place !== "neon";
/** A lamp's colour as it falls on the ground: on snow it takes more colour, or the pool is only white. */
export const onGround = (place, color) => { if (place !== "snow" || !isLamp(color)) return color; const [r, g, b] = rgb(color); return `#${[r, g * 0.78, b * 0.42].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`; };
const hash = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

/**
 * How a thing's lights are now: "" (as painted), "out" (all of them), "homes" (only the windows are dark: people sleep),
 * "low" (the caves at night). n: anything of its own, so a street's lamps don't come on all at once.
 */
export function lightsNow(world, n = 0) {
  const { dark = 0, hour = 12 } = world.time;
  const place = world.biome;
  const own = hash(n);
  if (place === "cave") return dark > 0.3 + own * 0.4 && own > 0.3 ? "low" : "";
  if (!SUNNY.has(place)) return "";
  if (dark <= 0.1 + own * 0.3) return place === "neon" && own < 0.22 ? "" : "out"; // a sign or two nobody switched off
  const bed = place === "neon" || place === "rust" || place === "orbit" ? 26 : 21.8 + own * 2.6;
  const late = hour < 12 ? hour + 24 : hour;
  return late > bed && late < 28 + own * 1.6 ? "homes" : "";
}

const known = new Map();
function keep(key, make) {
  let value = known.get(key);
  if (value === undefined) {
    value = make();
    if (known.size > 1400) known.clear();
    known.set(key, value);
  }
  return value;
}

/**
 * A drawable by the hour: with its lamps out, or with `glow` and `light`.
 * picture(how): its picture, made with listen(); how: "" as it is, "dull" without light in the air, "night" with what's lit
 * for the night (only asked for with dress) ·
 * lampsOnly: by day only its lamps and windows go out, its signals stay · ground: the y of its feet in the picture ·
 * n: a number of its own · look: { pools, reach, power } · flip: shown mirrored · seen: 0 to 1, how much of all of it is seen
 * in the dark (a sign somebody has to read)
 */
export function byHour(d, world, { picture, ground = d.h - 2, n = 0, look = null, flip = false, dress = "", lampsOnly = false, seen = 0 }) {
  if (!world?.time || !d.key) return d;
  const { dark = 0 } = world.time;
  const place = world.biome;
  const lights = keep(`has:${d.key}`, () => picture("").lights.length > 0);
  const rim = place === "rift" && dark > 0; // over there everything has an edge of light at night
  if (!lights && !rim && !dress && !seen) return d;
  const now = lightsNow(world, n);
  if (now === "out" && !lights && !seen) return d;
  const night = dress && now !== "out" && dark > 0;
  const off = lights && { out: lampsOnly ? (light) => light.home || isLamp(light.color) || light.color === BIOMES[place]?.glow : () => true, homes: (light) => light.home, low: (light) => !light.k && isLamp(light.color) }[now];
  const at = `${d.key}${night ? `:n${dress}` : ""}${now && `:${now}`}`;
  const how = night ? "night" : "";
  const out = off || night ? {
    ...d,
    key: at,
    paint: (s) => copyTo(s, off ? keep(`off:${at}`, () => putOut(copyOf(picture(now === "out" ? "dull" : how)), place, off)) : picture(how), flip),
  } : d;
  if (dark <= 0) return out;
  const shown = keep(`night:${at}`, () => {
    const g = picture(how);
    const lit = off ? { ...g, lights: g.lights.filter((light) => light.fire || !off(light)) } : g;
    const shine = lit.lights.length ? shineOf(lit) : null;
    return { shine: rim ? rimOf(g, shine) : seen ? readable(g, shine, seen) : shine, pools: poolsOf(lit, ground, look) };
  });
  const pools = hasPools(place) ? look?.pools ?? shown.pools : [];
  if (!shown.shine) return out;
  return {
    ...out,
    glow: { key: at, paint: (s) => copyTo(s, shown.shine, flip) },
    ...(pools.length && { light: pools.map((p) => ({ ...p, color: onGround(place, p.color), x: d.x + (flip ? d.w - p.x : p.x), y: d.y + p.y })) }),
  };
}
// One picture onto a surface: straight over where that's a grid of the same size.
function copyTo(s, g, flip) {
  if (!s.data || s.w !== g.w || s.h !== g.h) return blit(s, g.data, g.w, g.h, 0, 0, { flip });
  for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
    const value = g.data[y * g.w + x];
    if (value >>> 24) s.data[y * g.w + (flip ? g.w - 1 - x : x)] = value;
  }
}
const copyOf = (g) => {
  const copy = gridSurface(g.w, g.h);
  copy.data.set(g.data);
  copy.lights = g.lights;
  return copy;
};
// A sign in the dark: all of it is seen, more or less.
function readable(g, shine, k) {
  const out = shine ?? gridSurface(g.w, g.h);
  const alpha = Math.round(255 * k);
  g.data.forEach((value, i) => {
    if (value >>> 24 > 200 && out.data[i] >>> 24 < alpha) out.data[i] = ((value & 0xffffff) | (alpha << 24)) >>> 0;
  });
  return out;
}
// The other side at night: the line round everything is light.
function rimOf(g, shine) {
  const out = shine ?? gridSurface(g.w, g.h);
  const solid = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.data[y * g.w + x] >>> 24 > 200;
  for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
    const i = y * g.w + x;
    if (out.data[i] >>> 24 > 200 || !solid(x, y) || (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) continue;
    out.px(x, y, y < g.h * 0.5 ? "#c9b4ff99" : "#8f7cf088");
  }
  return out;
}

const lately = new Map(); // one drawable is asked for its picture two or three times in a row
/** For a thing whose painter paints on whatever it's given: the same by the hour. more: as for byHour(). */
export function thingByHour(d, world, more = {}) {
  if (!world?.time || !d.key) return d;
  const picture = (how) => {
    const key = `${how}:${d.key}`;
    let g = lately.get(key);
    if (!g) {
      g = listen(gridSurface(d.w, d.h), d.paint, { dull: how === "dull" });
      if (lately.size > 24) lately.delete(lately.keys().next().value);
      lately.set(key, g);
    }
    return g;
  };
  return byHour(d, world, { picture, lampsOnly: true, n: d.x * 7 + d.y * 13, ground: Math.min(d.h - 2, d.sortY - d.y), ...more });
}
/** What is only there at night: its picture, what shines of it and its pools, lit whenever it's there. */
export function alight(d, { ground = d.h - 2, look } = {}) {
  const shown = keep(`alight:${d.key}`, () => { const g = listen(gridSurface(d.w, d.h), d.paint); return { shine: g.lights.length ? shineOf(g) : null, pools: poolsOf(g, ground, look) }; });
  const pools = look?.pools ?? shown.pools;
  return {
    ...d,
    ...(shown.shine && { glow: { key: d.key, paint: (s) => copyTo(s, shown.shine, false) } }),
    ...(pools.length && { light: pools.map((p) => ({ ...p, x: d.x + p.x, y: d.y + p.y })) }),
  };
}
/** Something that has to be seen at any hour (an arrow, a mark on the ground): all of it shines. */
export const bright = (d, world) => (world?.time?.dark > 0 && d.key ? { ...d, glow: { key: d.key, paint: d.paint } } : d);

// ---------------------------------------------------------------- for whoever has no lights written down

const reachOf = (biome) => { const b = BIOMES[biome] ?? BIOMES.meadow; return [b.glow, b.glass, "#fff1a8", "#ffe07a"].map(rgb); };
/** The light-coloured part of a picture → a surface of the same size, or null when nothing of it shines. */
export function shining(w, h, paint, biome, { colors = null, reach = 60 } = {}) {
  const from = gridSurface(w, h);
  paint(from);
  const out = gridSurface(w, h);
  const tones = colors ?? reachOf(biome);
  let any = false;
  from.data.forEach((value, i) => {
    if (value >>> 24 <= 200 || !tones.some((tone) => far(value, tone) < reach)) return;
    out.data[i] = value;
    any = true;
  });
  return any ? out : null;
}
