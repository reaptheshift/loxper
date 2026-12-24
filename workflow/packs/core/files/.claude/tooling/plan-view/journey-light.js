// Loxper world: the light of the hour on the ways between the places (journey-art.js, journey.js). The same rule as in the
// towns (world-light.js), so arriving doesn't jump: a picture is painted as by day, multiplied by the colour of the hour,
// lamps and windows cut their pools into the dark, and what shines by itself stays as it is. Here it happens in the
// pictures themselves, because a layer moves and is kept.
//
// The light changes slowly, a kept picture can't. So a picture exists only for the few hours at which the light of a place
// turns (`shades` in world-day.js, straight lines in between): the two around the hour lie on top of each other, the upper
// one as strong as the hour says. That is exactly the colour in between, and a night, or a day, needs one picture.
// Pure: no DOM, no clock; the same hour gives the same picture.

import { BIOMES } from "./city-kit.js";
import { SUNS, darkAt, gradeAt } from "./world-day.js";
import { mix, noise, parseColor, withAlpha } from "./world-art.js";
import { BAYER, P, hexOf, picture } from "./pixel-kit.js";

const TAU = Math.PI * 2;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const NONE = { multiply: [255, 255, 255], haze: [0, 0, 0], sun: [0, 0, 0] };
const blended = (a, b, k) => Object.fromEntries(Object.keys(NONE).map((part) => [part, a[part].map((v, i) => v + (b[part][i] - v) * k)]));

// ================================================================ which light falls where

// Along a way the light turns from one place's into the next one's: suns = [[how far along the way, place], …]. Three names
// are no places: "sky" is the open country and the air above it, "space" has no hour at all.
// "vale" is open country that is painted by night and by day (`noon` in its scene): the night in it is done already.
const sunOf = (name) => (name === "sky" || name === "vale" ? "meadow" : name);
const lightAt = (name, hour) => (name === "space" || (name === "vale" && nightAt(name, hour) > 0.5) ? NONE : gradeAt(sunOf(name), hour));
const nightAt = (name, hour) => (name === "space" ? 0 : darkAt(sunOf(name), hour));

/** Between which two suns one is there: [a, b, 0 to 1]. */
export function between(suns, k) {
  const i = suns.findIndex(([at]) => at >= k);
  if (i === 0) return [suns[0][1], suns[0][1], 0];
  if (i < 0) return [suns.at(-1)[1], suns.at(-1)[1], 0];
  const [[from, a], [to, b]] = [suns[i - 1], suns[i]];
  return a === b ? [a, a, 0] : [a, b, Math.round(((k - from) / Math.max(1e-6, to - from)) * 24) / 24];
}
export function gradeOn(suns, k, hour) {
  const [a, b, part] = between(suns, k);
  return part ? blended(lightAt(a, hour), lightAt(b, hour), part) : lightAt(a, hour);
}
export function darkOn(suns, k, hour) {
  const [a, b, part] = between(suns, k);
  return nightAt(a, hour) * (1 - part) + nightAt(b, hour) * part;
}

// The hours that need pictures of their own, for the places of a way: [{ hour, frame }]. frame: { id, hour, plain (nothing
// falls on it), night (most of it is dark) }. Hours whose light one can't tell apart share a frame.
const ALIKE = 30;
const shelves = new Map();
function framesOf(names) {
  const key = [...names].sort().join();
  if (shelves.has(key)) return shelves.get(key);
  const places = [...names].filter((name) => name !== "space");
  const hours = [...new Set([0, 24, ...places.flatMap((name) => SUNS[sunOf(name)].shades.map(([hour]) => hour))])].sort((a, b) => a - b);
  const frames = [];
  const list = hours.map((hour) => {
    const lights = places.map((name) => Object.values(lightAt(name, hour)).flat());
    const dark = places.reduce((sum, name) => sum + nightAt(name, hour), 0) / Math.max(1, places.length);
    const night = (names.has("vale") ? nightAt("vale", hour) : dark) > 0.5;
    let frame = frames.find((one) => one.night === night && one.lights.every((light, i) => light.reduce((sum, v, c) => sum + Math.abs(v - lights[i][c]), 0) < ALIKE));
    if (!frame) frames.push((frame = { id: frames.length, hour, night, dark, lights, plain: lights.every((light) => light.every((v, c) => v === (c < 3 ? 255 : 0))) }));
    return { hour, frame };
  });
  shelves.set(key, list);
  return list;
}
/** The pictures an hour is made of: [[frame, how much of it]], one or two. */
export function framesAt(suns, hour) {
  const list = framesOf(new Set(suns.map(([, name]) => name)));
  const i = Math.max(1, list.findIndex((one) => one.hour >= hour));
  const [a, b] = [list[i - 1], list[i]];
  const k = clamp((hour - a.hour) / (b.hour - a.hour));
  if (a.frame === b.frame || k === 0) return [[a.frame, 1]];
  return k === 1 ? [[b.frame, 1]] : [[a.frame, 1 - k], [b.frame, k]];
}
/** Shares that make one whole → how strong each picture is drawn over the ones below it. */
export function strengths(shares) {
  let below = 0;
  return shares.map((share) => {
    below += share;
    return below > 0 ? share / below : 0;
  });
}

// ================================================================ light on pixels

// A light as three tables, one per channel: what becomes of 0 … 255. In the page's order: multiply, the sun, the haze.
const channel = (v, m, sun, haze) => {
  const lit = Math.min(255, ((v * m) / 255) * (255 / Math.max(1, 255 - sun)));
  return lit + haze - (lit * haze) / 255;
};
const tables = new Map();
/** A light as one list: what becomes of 0 … 255 in red, then in green, then in blue. */
export function tableOf(grade) {
  const key = Object.values(grade).flat().map(Math.round).join();
  let table = tables.get(key);
  if (!table) {
    table = new Uint8Array(768);
    for (let c = 0; c < 3; c += 1) for (let v = 0; v < 256; v += 1) table[c * 256 + v] = Math.round(channel(v, grade.multiply[c], grade.sun[c], grade.haze[c]));
    if (tables.size > 1500) tables.clear();
    tables.set(key, table);
  }
  return table;
}

// The colours of light: every place's lamps and windows, and the lamps and signs of the ways themselves.
const LIGHTS = new Set([
  ...Object.entries(BIOMES).flatMap(([name, { glow, glass }]) => (name === "harbor" ? [glow] : [glow, glass])),
  "#ffe07a", "#fff1a8", "#ffcf4d", "#ffd873", "#ff5fa2", "#6ff0dc", "#a77bff", "#ffb54d", "#ffb02e", "#ffd98a", "#ffe9a8", "#ffcf6b", "#fffbe0", "#ff5a6a", "#fff6d0", "#ff8a3c", "#ffbf5f", "#5fe0d0", "#6ab8ff", "#8affea", "#d8fff8", "#ff8ad8", "#ffb0e4", "#c8f4ff", "#ff4b3a", "#7dff8a", "#ffc46b",
].map(P));
const HASH = 1 << 14;
const slot = (v) => (v ^ (v >>> 7) ^ (v >>> 13)) & (HASH - 1);
const maybe = new Uint8Array(HASH);
for (const v of LIGHTS) maybe[slot(v)] = 1;
/** Is this px (a value of a grid's data) a light's colour? */
export const shines = (v) => maybe[slot(v)] === 1 && LIGHTS.has(v);
export const isLight = (color) => LIGHTS.has(P(color));

const CELL = 4; // px: how fine the light in the air is counted
const RINGS = [0, 0.16, 0.34, 0.55, 0.78, 1]; // a pool is a few rings, dotted into each other, as in the towns
const GAIN = 4.6;
export const SPILL = 30; // px: how far a lamp reaches; a piece looks this far beyond its edges

/**
 * The light of an hour on a painted piece (g: a gridSurface, changed in place). along(i): the light on column i, or on row
 * i when `rows`: { grade, dark }.
 */
export function fallOn(g, along, { rows = false } = {}) {
  const { w, h, data } = g;
  const lines = Array.from({ length: rows ? h : w }, (_, i) => along(i));
  const table = lines.map((line) => (line.table ??= tableOf(line.grade)));
  const night = lines.some((line) => line.dark > 0);
  const [cw, ch] = [Math.ceil(w / CELL) + 1, Math.ceil(h / CELL) + 1];
  let air = null;
  if (night) for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const v = data[y * w + x];
    if (!shines(v)) continue;
    air ??= [0, 1, 2].map(() => new Float32Array(cw * ch));
    const c = ((y / CELL) | 0) * cw + ((x / CELL) | 0);
    for (let q = 0; q < 3; q += 1) air[q][c] += (v >>> (q * 8)) & 255;
  }
  if (air) for (const list of air) spread(list, cw, ch);
  const pool = [0, 0, 0];
  for (let y = 0; y < h; y += 1) {
    const [cy, fy] = [(y / CELL) | 0, (y % CELL) / CELL];
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const v = data[i];
      if (!(v >>> 24)) continue;
      const at = rows ? y : x;
      const to = table[at];
      let [r, gg, b] = [v & 255, (v >>> 8) & 255, (v >>> 16) & 255];
      const { dark, grade } = lines[at];
      if (dark > 0 && shines(v)) {
        const on = Math.min(1, dark * 1.2);
        (r = to[r] + (r - to[r]) * on), (gg = to[256 + gg] + (gg - to[256 + gg]) * on), (b = to[512 + b] + (b - to[512 + b]) * on);
      } else {
        let there = 0;
        if (air && dark > 0) {
          const [cx, fx] = [(x / CELL) | 0, (x % CELL) / CELL];
          const c = cy * cw + cx;
          for (let q = 0; q < 3; q += 1) {
            const list = air[q];
            pool[q] = (list[c] * (1 - fx) + list[c + 1] * fx) * (1 - fy) + (list[c + cw] * (1 - fx) + list[c + cw + 1] * fx) * fy;
          }
          there = Math.max(pool[0], pool[1], pool[2]);
        }
        const level = there ? RINGS[Math.max(0, Math.min(5, Math.floor(Math.min(1, (there * GAIN) / 255) * 5 + (BAYER[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * 0.9 + 0.5)))] * dark : 0;
        if (level > 0) {
          const { multiply: m } = grade;
          const lit = (value, q) => Math.min(255, (value * Math.min(255, m[q] + (level * 255 * pool[q]) / there)) / 255 + level * 13 * (pool[q] / there));
          (r = lit(r, 0)), (gg = lit(gg, 1)), (b = lit(b, 2));
        } else (r = to[r]), (gg = to[256 + gg]), (b = to[512 + b]);
      }
      data[i] = ((v & 0xff000000) | (Math.round(b) << 16) | (Math.round(gg) << 8) | Math.round(r)) >>> 0;
    }
  }
}
// Light spreads: three times the mean of five cells, along and across.
function spread(list, w, h) {
  const line = new Float32Array(Math.max(w, h));
  for (let pass = 0; pass < 3; pass += 1) for (const [many, long, step, next] of [[h, w, 1, w], [w, h, w, 1]]) for (let j = 0; j < many; j += 1) {
    const from = j * next;
    for (let i = 0; i < long; i += 1) {
      let sum = 0;
      for (let q = Math.max(0, i - 2); q <= Math.min(long - 1, i + 2); q += 1) sum += list[from + q * step];
      line[i] = sum / 5;
    }
    for (let i = 0; i < long; i += 1) list[from + i * step] = line[i];
  }
}

// Glass with people and a lamp behind it, each tone of it by day → by night.
const COSY = { "#4f7f96": "#a8672f", "#7fb4cc": "#f2b24e", "#bfe6f5": "#ffe39a", "#8fd0e4": "#ffe39a", "#5fa0b8": "#ffd98a", "#3d5878": "#ffcf6b" };
/** Half of the light somebody has around them who carries a lamp: k of the hour's colours is gone. */
export const softer = (grade, k) => blended(grade, NONE, k);
/** The light on what moves: { dark, key, paint(d) }: the same drawable in this light. key changes only in steps. d.cosy: its windows are lit. */
export function lightOn(grade, dark) {
  const round = (list, step) => list.map((v) => Math.min(255, Math.round(v / step) * step));
  const steps = { multiply: round(grade.multiply, 255 / 14), haze: round(grade.haze, 12), sun: round(grade.sun, 12) };
  const key = Object.values(steps).flat().map(Math.round).join("-");
  if (steps.multiply.every((v) => v === 255) && !steps.haze.some(Boolean) && !steps.sun.some(Boolean)) return { dark, key: "", paint: (d) => d };
  const table = tableOf(steps);
  const [inks, warm] = [new Map(), new Map()];
  const ink = (color, cosy) => {
    const known = cosy ? warm : inks;
    let to = known.get(color);
    if (!to) {
      const [r, g, b, a] = parseColor(color);
      to = cosy && dark > 0.25 && COSY[color] ? COSY[color] : dark > 0.25 && a === 255 && isLight(color) ? color : hexOf(((a << 24) | (table[512 + b] << 16) | (table[256 + g] << 8) | table[r]) >>> 0);
      known.set(color, to);
    }
    return to;
  };
  const under = (s, cosy) => ({ w: s.w, h: s.h, px: (x, y, color) => s.px(x, y, ink(color, cosy)), rect: (x, y, w, h, color) => s.rect(x, y, w, h, ink(color, cosy)) });
  return { dark, key, paint: (d) => ({ ...d, ...(d.key ? { key: `${d.key}@${key}${d.cosy && dark > 0.25 ? "+" : ""}` } : {}), paint: (s) => d.paint(under(s, d.cosy)) }) };
}

// ================================================================ the sky

// Four bands from above down to the horizon. `day` is the scene's own sky; a place without words of its own has the
// country's.
const SKIES = {
  meadow: {
    night: ["#060a20", "#0d163e", "#1a2b60", "#2f4880"], deep: ["#131a48", "#2f3272", "#6a5590", "#c08a94"], dawn: ["#4a68a8", "#9a9cc8", "#eab8a4", "#ffe0a8"],
    gold: ["#4f8cc8", "#9cc0d4", "#f2d8a8", "#ffe0a0"], dusk: ["#34407e", "#7a5696", "#e07c78", "#ffb56c"], late: ["#141a48", "#2c2a66", "#5c407e", "#a4627c"],
  },
  sand: {
    night: ["#070b28", "#101b4c", "#22336c", "#4a5688"], deep: ["#1a1c4c", "#4a3a74", "#a06484", "#e6a07c"], dawn: ["#7a80b4", "#d0a4a8", "#f6c494", "#fde3ac"],
    gold: ["#d07a50", "#eba05c", "#f8c47c", "#fde0a4"], dusk: ["#3c2f6a", "#8f4a74", "#dc6c58", "#fba45a"], late: ["#171646", "#3c2a64", "#7c4470", "#c46c5c"],
  },
  snow: {
    night: ["#060c22", "#0e1c40", "#1b3560", "#3a5c86"], deep: ["#1a2452", "#3f4a84", "#8478a4", "#d0a0a8"], dawn: ["#6484b8", "#a8b0d4", "#e8c4c4", "#fce0cc"],
    gold: ["#6c9ccc", "#b0c4da", "#f4d4b8", "#fce0b4"], dusk: ["#3a4484", "#7c6498", "#d4849c", "#f8b490"], late: ["#141c46", "#2c3468", "#5a5488", "#9a789a"],
  },
  neon: {
    night: ["#0b0920", "#1b1140", "#3a1c5e", "#7a2f7c"], deep: ["#17163f", "#3a2a66", "#7a4480", "#c87484"], dawn: ["#5a68a4", "#a08cb8", "#eca898", "#ffd8a8"],
    day: ["#7f93c4", "#a6a4cc", "#d0b4cc", "#f0d2c4"], gold: ["#6a78b4", "#b090b8", "#f0a890", "#ffd09a"], dusk: ["#3a3a78", "#7d4f8f", "#dc7a86", "#f9bd7c"], late: ["#14123c", "#2e1c5c", "#6a2f78", "#b84a80"],
  },
  rust: {
    night: ["#0e0a18", "#1c121f", "#3a1c1e", "#7a3a1f"], deep: ["#1f1420", "#45242a", "#8a4430", "#cc7440"], dawn: ["#4a2a24", "#8a4c34", "#d0803c", "#f4b868"],
    gold: ["#3a1a10", "#7a3c1c", "#c4682a", "#f2a850"], dusk: ["#2a1420", "#5e2828", "#b0502c", "#f08a3c"], late: ["#150d1a", "#301a22", "#682f26", "#b05a2a"],
  },
  harbor: {
    night: ["#050c22", "#0a1c40", "#153764", "#2c5a88"], deep: ["#14204c", "#2f4478", "#6c6c98", "#c0949c"], dawn: ["#5478b0", "#94a8cc", "#e0c0b0", "#fae0b4"],
  },
};
const skyOf = (name, part) => SKIES[sunOf(name)]?.[part] ?? (part === "day" ? null : SKIES.meadow[part]);

// When a place's sky looks how. They all begin and end with the night.
const turns = new Map();
function turnsOf(name) {
  if (!turns.has(name)) {
    const { light: [rises, up], dark: [sets, down] } = SUNS[sunOf(name)];
    const [morning, evening] = [up - rises, down - sets];
    turns.set(name, [[0, "night"], [rises - 0.1, "night"], [rises + morning * 0.35, "deep"], [rises + morning * 0.8, "dawn"], [up + 1.2, "day"], [sets - 1.4, "day"], [sets, "gold"], [sets + evening * 0.42, "dusk"], [sets + evening * 0.75, "late"], [down + 0.1, "night"], [24, "night"]]);
  }
  return turns.get(name);
}
function heavenAt(name, hour, day) {
  const list = turnsOf(name);
  const i = Math.max(1, list.findIndex(([at]) => at >= hour));
  const [[from, a], [to, b]] = [list[i - 1], list[i]];
  const colors = (part) => skyOf(name, part) ?? day;
  const k = clamp((hour - from) / (to - from));
  return colors(a).map((color, n) => (a === b ? color : mix(color, colors(b)[n], k)));
}
/** The sky's four colours at k of the way; day: how it looks there by day. */
export function heavensOn(suns, k, hour, day) {
  const [a, b, part] = between(suns, k);
  const [one, two] = [heavenAt(a, hour, day), heavenAt(b, hour, day)];
  return one.map((color, i) => (part ? mix(color, two[i], part) : color));
}
/** Like framesAt(), for the sky: [[hour, how much of it]]. */
export function skiesAt(suns, hour) {
  const names = [...new Set(suns.map(([, name]) => name))].filter((name) => name !== "space");
  const hours = [...new Set(names.flatMap((name) => turnsOf(name).map(([at]) => at)))].sort((a, b) => a - b);
  // from the last sunset to the first sunrise it's one and the same night
  const [first, last] = [Math.min(...names.map((name) => turnsOf(name)[1][0])), Math.max(...names.map((name) => turnsOf(name)[9][0]))];
  if (hour <= first || hour >= last) return [[0, 1]];
  const i = hours.findIndex((at) => at >= hour);
  const [a, b] = [hours[i - 1], hours[i]];
  const still = names.every((name) => ["day", "night"].some((part) => [a, b].every((at) => partAt(name, at) === part)));
  if (still) return [[a, 1]];
  const k = (hour - a) / (b - a);
  return k <= 0 ? [[a, 1]] : k >= 1 ? [[b, 1]] : [[a, 1 - k], [b, k]];
}
// The word for an hour that is one of the turns, or lies between two of the same.
function partAt(name, hour) {
  const list = turnsOf(name);
  const i = list.findIndex(([at]) => at >= hour);
  return list[i][0] === hour ? list[i][1] : list[i - 1][1] === list[i][1] ? list[i][1] : null;
}

/**
 * Where the sun and the moon are: { sun, moon }, each { x, y, low } (0 to 1 of the sky's width and height; y above 1 is
 * under the horizon; low: 1 at the horizon, 0 high up), or null. noon: how high the sun gets (y), where the scene shows it.
 */
export function lampsOfHeaven(name, hour, noon = -0.35) {
  const { light: [rises, up], dark: [sets, down] } = SUNS[sunOf(name)];
  const [from, to] = [(rises + up) / 2 - 0.4, (sets + down) / 2 + 0.2];
  const arc = (part, high) => ({ x: 0.84 - 0.68 * part, y: 1.12 - (1.12 - high) * Math.sin(part * Math.PI) ** 0.8, low: clamp(1 - Math.sin(part * Math.PI) * 1.7) });
  const day = (hour - from) / (to - from);
  const [evening, morning] = [(sets + down) / 2 - 0.3, (rises + up) / 2 + 0.5];
  const night = (((hour - evening) % 24) + 24) % 24 / (24 - evening + morning);
  return { sun: day > 0 && day < 1 ? arc(day, noon) : null, moon: night < 1 ? arc(night, 0.2) : null };
}

// ---------------------------------------------------------------- what hangs in it, as pictures

const album = new Map();
const kept = (key, w, h, paint) => {
  if (!album.has(key)) {
    const p = picture(w, h);
    p.name = key;
    paint(p);
    if (album.size > 90) album.clear();
    album.set(key, p);
  }
  return album.get(key);
};
const disc = (p, cx, cy, r, color, amount = 1) => {
  for (let y = Math.floor(cy - r); y <= cy + r; y += 1) for (let x = Math.floor(cx - r); x <= cx + r; x += 1) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) p.px(x, y, amount < 1 ? withAlpha(color, amount) : color);
};
// Rings of light around it, dotted, thinner and thinner.
const corona = (p, c, from, to, color, amount) => {
  for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w; x += 1) {
    const far = (Math.hypot(x + 0.5 - c, y + 0.5 - c) - from) / (to - from);
    if (far < 0 || far >= 1) continue;
    const step = Math.floor((1 - far) * 4 + (BAYER[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * 0.9) / 4;
    if (step > 0) p.px(x, y, withAlpha(color, step * amount));
  }
};
/** The Sun, r px; low 0 to 1: how near it is to the horizon, redder and with more light around it. */
export function sunPicture(r, low) {
  const step = Math.round(low * 5) / 5;
  const size = Math.round(r * 6) + 2;
  return kept(`sun:${r}:${step}`, size, size, (p) => {
    const c = size / 2;
    const [edge, face] = [mix("#ffeec0", "#ff8a4c", step), mix("#fffbe6", "#ffd48a", step)];
    corona(p, c, r, r * 3, mix("#fff1c8", "#ffb070", step), 0.2 + step * 0.16);
    disc(p, c, c, r, edge);
    disc(p, c, c, r * 0.82, face);
  });
}
/** The Moon, r px, as it looks on that day: eight nights from one full moon to the next. */
export function moonPicture(r, day) {
  const phase = (((day - 1) % 8) + 8) % 8;
  const age = [0.42, 0.5, 0.58, 0.68, 0.78, 0.18, 0.26, 0.34][phase]; // 0.5: full. There's no night without a moon
  const size = Math.round(r * 5) + 2;
  return kept(`moon:${r}:${phase}`, size, size, (p) => {
    const c = size / 2;
    corona(p, c, r, r * 2.5, "#cfe0ff", 0.26 - Math.abs(age - 0.5) * 0.4);
    disc(p, c, c, r, "#26345c");
    for (let y = Math.floor(c - r); y <= c + r; y += 1) for (let x = Math.floor(c - r); x <= c + r; x += 1) {
      const [dx, dy] = [(x + 0.5 - c) / r, (y + 0.5 - c) / r];
      if (dx * dx + dy * dy > 1) continue;
      // it fills from the right, and wanes from there too
      if ((age <= 0.5 ? dx : -dx) / Math.sqrt(Math.max(1e-6, 1 - dy * dy)) < Math.cos(age * TAU)) continue;
      const spot = [[-0.36, -0.2, 0.28], [0.28, 0.3, 0.22], [0.16, -0.5, 0.15], [-0.1, 0.5, 0.13]].some(([a, b2, q]) => (dx - a) ** 2 + (dy - b2) ** 2 < q * q);
      p.px(x, y, spot ? "#c4d2ec" : "#eef4ff");
    }
  });
}
/** Stars for a sky of w × h. part 0: those that stand still, 1: those that twinkle. */
export const starPicture = (w, h, part, many = 1) => kept(`stars:${w}x${h}:${part}:${many}`, w, h, (p) => {
  const count = Math.round(((w * h) / (part ? 900 : 420)) * many);
  for (let i = 0; i < count; i += 1) {
    const [x, y, n] = [Math.floor(noise(i, part, 71) * w), Math.floor(noise(i, part, 72) ** 1.35 * h), noise(i, part, 73)];
    // near the horizon the air swallows them
    if (noise(i, part, 74) < (y / h) ** 3) continue;
    p.px(x, y, part ? "#ffffff" : n > 0.8 ? "#ffffff" : n > 0.45 ? "#a9b4dc" : "#6a76a8");
    if (part && n > 0.72) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + dx, y + dy, withAlpha(n > 0.9 ? "#ffe6c0" : "#b8c8ff", 0.6));
  }
});
/** The milky way, aslant over a sky of w × h. */
export const milkyWay = (w, h) => kept(`milky:${w}x${h}`, w, h, (p) => {
  for (let i = 0; i < w * 1.1; i += 1) {
    const x = noise(i, 1, 75) * w;
    const y = h * (0.82 - (x / w) * 0.72) + (noise(i, 2, 75) + noise(i, 3, 75) - 1) * h * 0.2;
    p.px(x, y, ["#3d4a86", "#56609c", "#8d9ac8", "#5a4a8a"][i % 4]);
  }
});
/** Northern lights over a sky of w × h; look 0 to 2: three curtains that take turns. */
export const aurora = (w, h, look) => kept(`aurora:${w}x${h}:${look}`, w, h, (p) => {
  const [low, top] = [["#5ff0b0", "#6a7bff"], ["#7affc8", "#b478ff"], ["#4fe0c8", "#5f9aff"]][look];
  for (let fold = 0; fold < 2; fold += 1) for (let x = 0; x < w; x += 1) {
    const [a, seed] = [x / w, look * 2.1 + fold * 1.7];
    const foot = h * (0.5 + fold * 0.14 + 0.13 * Math.sin(a * 7 + seed) + 0.05 * Math.sin(a * 19 + seed * 3));
    const long = h * (0.3 + 0.12 * Math.sin(a * 11 + seed * 2)) * (0.7 + 0.5 * noise(x >> 1, look, 76));
    const bright = 0.55 + 0.45 * Math.sin(a * 5.5 + seed * 1.3);
    if (bright < 0.12) continue;
    for (let q = 0; q < long; q += 1) {
      const part = q / long; // from its foot upwards
      const strong = bright * (part < 0.08 ? part / 0.08 : (1 - part) ** 1.6) * (0.75 + 0.25 * noise(x >> 1, look, 77));
      const step = Math.floor(strong * 6 + BAYER[(((foot - q) & 3) << 2) | (x & 3)] / 16) / 6;
      if (step > 0) p.px(x, Math.round(foot - q), withAlpha(mix(low, top, part), step * 0.5));
    }
  }
});

// ================================================================ lamps on what moves

/** A pool of light, seen from the side or on the ground (flat): five rings, dotted into each other. */
export const poolPicture = (r, color, flat = 1) => kept(`pool:${r}:${color}:${flat}`, r * 2, Math.round(r * 2 * flat), (p) => {
  for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w; x += 1) {
    const far = Math.hypot((x + 0.5 - r) / r, (y + 0.5 - p.h / 2) / (p.h / 2));
    const step = RINGS[Math.max(0, Math.min(5, Math.floor((1 - far) * 5 + (BAYER[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * 0.9 + 0.5)))];
    if (far < 1 && step) p.px(x, y, withAlpha(color, step * 0.42));
  }
});
/** What a lamp throws ahead, to the right: it is at (0, h / 2), or lower where the road climbs (slope: px up for each px). */
export const beamPicture = (long, wide, color = "#fff1c0", slope = 0) => kept(`beam:${long}:${wide}:${color}:${slope.toFixed(2)}`, long, wide + Math.ceil(Math.abs(slope) * long), (p) => {
  for (let x = 0; x < long; x += 1) {
    const [part, half] = [x / long, 1.5 + (wide / 2 - 1.5) * (x / long) ** 0.8];
    const mid = wide / 2 + (slope > 0 ? slope * (long - x) : -slope * x);
    for (let y = Math.floor(mid - half); y <= mid + half; y += 1) {
      const off = Math.abs(y + 0.5 - mid) / half;
      const step = Math.floor((1 - part) ** 1.1 * (1 - off * 0.6) * 5 + (BAYER[((y & 3) << 2) | (x & 3)] / 16 - 0.5) * 0.9) / 5;
      if (off < 1 && step > 0) p.px(x, y, withAlpha(color, step * 0.5));
    }
  }
});
/** A light on water: rows of short strokes below it, wider and fainter the further down. frame 0 to 3. */
export const glitterPicture = (wide, long, color, frame) => kept(`glitter:${wide}:${long}:${color}:${frame}`, wide, long, (p) => {
  for (let y = 0; y < long; y += 2) {
    const [part, turn] = [y / long, noise(y, frame, 81)];
    const half = (0.16 + 0.34 * part) * wide * (0.45 + 0.55 * turn);
    for (let q = 0; q < 2 + part * 3; q += 1) {
      const n = noise(y, q * 7 + frame, 82);
      const x = wide / 2 + (n * 2 - 1) * half;
      const many = Math.max(1, Math.round((1 - part * 0.5) * (1 + noise(q, y, 83) * wide * 0.14)));
      p.rect(Math.round(x - many / 2), y, many, 1, withAlpha(color, (1 - part) ** 0.7 * (0.35 + 0.5 * noise(y, q, 84))));
    }
  }
});
