// Loxper world: the map of the world (atlas-art.js) in the light of the hour. There is one clock and nine suns, so on the
// map it gets dark in the mountains while the meadows still have an afternoon. The land and the towns are painted as by
// day; here each px gets the light of the place it's near, as in the towns (world-day.js), the sky its colours, its sun or
// its moon, and the windows their lamps.
//
// The light turns slowly: what is lit is kept, and made again only when the hour's colours are others. Pure: no DOM, no
// clock; the same hour gives the same map.

import { gridSurface, mix, parseColor } from "./world-art.js";
import { halo } from "./pixel-kit.js";
import { darkAt, gradeAt } from "./world-day.js";
import { aurora, heavensOn, lampsOfHeaven, lightOn, moonPicture, shines, starPicture, sunPicture, tableOf } from "./journey-light.js";

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const stepped = (hour) => Math.round(hour * 20) / 20; // every three minutes of the clock
const rounded = (dark) => Math.round(dark * 40) / 40;

/** The light in a place at an hour: { grade, dark, key }. */
export function lightIn(place, hour) {
  const [grade, dark] = [gradeAt(place, stepped(hour)), rounded(darkAt(place, stepped(hour)))];
  return { grade, dark, key: `${Object.values(grade).flat()}:${dark}` };
}

// color over what is there: 0 to 1
const over = (under, r, g, b, k) => {
  const [ur, ug, ub] = [under & 255, (under >>> 8) & 255, (under >>> 16) & 255];
  return (0xff000000 | (Math.round(ub + (b - ub) * k) << 16) | (Math.round(ug + (g - ug) * k) << 8) | Math.round(ur + (r - ur) * k)) >>> 0;
};
const seen = (value, table) => ((value & 0xff000000) | (table[512 + ((value >>> 16) & 255)] << 16) | (table[256 + ((value >>> 8) & 255)] << 8) | table[value & 255]) >>> 0;
const between = (a, b, k) => over(a, b & 255, (b >>> 8) & 255, (b >>> 16) & 255, k);

/** A small picture in a light; what shines in it stays as it is. */
export function litPicture(p, { grade, dark }) {
  const table = tableOf(grade);
  const out = gridSurface(p.w, p.h);
  for (let i = 0; i < p.data.length; i += 1) {
    const value = p.data[i];
    if (!(value >>> 24)) continue;
    const to = seen(value, table);
    out.data[i] = dark > 0 && shines(value) ? ((between(to, value, dark) & 0xffffff) | (value & 0xff000000)) >>> 0 : to;
  }
  return out;
}

// ================================================================ a town at night

/** What shines in a town, and the light in the air around it: a sheet like the town's, plus `air`, three numbers a px. */
export function shining(sheet) {
  const { w, h, data } = sheet;
  let air = new Float32Array(w * h * 3);
  for (let i = 0; i < data.length; i += 1) {
    const alpha = (data[i] >>> 24) / 255;
    if (alpha) for (let c = 0; c < 3; c += 1) air[i * 3 + c] = ((data[i] >>> (c * 8)) & 255) * alpha;
  }
  // light spreads: twice the mean of seven px, along and across
  for (let pass = 0; pass < 2; pass += 1) for (const [step, many] of [[3, w], [w * 3, h]]) {
    const next = new Float32Array(air.length);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const at = step === 3 ? x : y;
      const i = (y * w + x) * 3;
      for (let q = Math.max(-3, -at); q <= Math.min(3, many - 1 - at); q += 1) for (let c = 0; c < 3; c += 1) next[i + c] += air[i + q * step + c] / 7;
    }
    air = next;
  }
  return { ...sheet, air };
}
/**
 * A town's sheet in the light of the hour. lamps: [[what shining() says of it, how much of it burns]]. Around the houses
 * the sheet holds a little light with alpha, for the ground they stand on.
 */
export function litTown(sheet, { grade, dark }, lamps) {
  const { w, h } = sheet;
  const out = litPicture(sheet, { grade, dark: 0 });
  const table = tableOf(grade);
  for (const [{ data, air }, share] of lamps) {
    const k = share * dark;
    if (k <= 0) continue;
    for (let i = 0; i < data.length; i += 1) {
      const [r, g, b] = [air[i * 3], air[i * 3 + 1], air[i * 3 + 2]];
      const most = Math.max(r, g, b);
      if (most > 2.5) {
        const value = out.data[i];
        if (value >>> 24 === 255) {
          // it falls on walls and roofs: they get their own colours back, and a little of the lamp's
          const [level, day] = [Math.min(1, (most * 3.4) / 255) * k, sheet.data[i]];
          const lit = (c, lamp) => { const v = (day >>> (c * 8)) & 255; return Math.min(255, Math.max((value >>> (c * 8)) & 255, table[c * 256 + v] + (v * level * lamp) / most) + level * 20 * (lamp / most)); };
          out.data[i] = (0xff000000 | (Math.round(lit(2, b)) << 16) | (Math.round(lit(1, g)) << 8) | Math.round(lit(0, r))) >>> 0;
        } else {
          const alpha = Math.round(Math.min(0.5, (Math.floor((most * 9) / 255 * 5) / 5) * 0.4) * 255 * k);
          if (alpha > value >>> 24) out.data[i] = ((alpha << 24) | (Math.round((b / most) * 255) << 16) | (Math.round((g / most) * 255) << 8) | Math.round((r / most) * 255)) >>> 0;
        }
      }
      const alpha = ((data[i] >>> 24) / 255) * k;
      if (alpha > 0) out.data[i] = out.data[i] >>> 24 === 255 ? between(out.data[i], data[i], alpha) : ((data[i] & 0xffffff) | (Math.round(alpha * 255) << 24)) >>> 0;
    }
  }
  return Object.assign(out, { w, h });
}
/** A lit sheet on the map; its light lies on what is there. */
export function layLit(g, p, x, y) {
  for (let q = Math.max(0, -y); q < p.h && y + q < g.h; q += 1) for (let r = Math.max(0, -x); r < p.w && x + r < g.w; r += 1) {
    const value = p.data[q * p.w + r];
    const alpha = value >>> 24;
    if (!alpha) continue;
    const i = (y + q) * g.w + x + r;
    g.data[i] = alpha === 255 ? value : between(g.data[i], value, alpha / 255);
  }
}

// ================================================================ the land

const OPEN = ["meadow", "snow", "rust", "sand", "harbor"]; // whose light lies on hills, sea and rock
const CELL = 8;
export const DAYTIME = ["#5aa6dc", "#86c3ea", "#b4dcf2", "#e3f1ee"]; // the middle of the sky by day

// How near each place is to a corner of the cells: the light of all of them, mixed, and no line between two.
function sharesOf({ w, h }, spots) {
  const [cw, ch] = [Math.ceil(w / CELL) + 1, Math.ceil(h / CELL) + 1];
  const shares = new Float32Array(cw * ch * OPEN.length);
  for (let y = 0; y < ch; y += 1) for (let x = 0; x < cw; x += 1) {
    const near = OPEN.map((place) => 1 / ((x * CELL - spots[place].x) ** 2 + ((y * CELL - spots[place].y) * 1.9) ** 2 + (w / 14) ** 2) ** 1.6);
    const all = near.reduce((sum, v) => sum + v, 0);
    near.forEach((v, i) => (shares[(y * cw + x) * OPEN.length + i] = v / all));
  }
  return { cw, shares };
}

const kept = new WeakMap();
/**
 * The land with its ways, by the hour. land.air: what atlasLand() knows of it: sky (0: none, 1 to 4: the bands of the sky
 * in the middle, 5 to 8: of the one on the left, 9: stays as it is) · parts (1: the city's ground, 2: the hall under the
 * mountain) · ways (1: a way on the ground, 2: one in the air). spots: where the places are · lamps: [{ x, y, r, color }]
 * along the ways.
 */
export function litLand(land, hour, { spots, lamps = [] }) {
  const { w, h, air } = land;
  const at = stepped(hour);
  const last = kept.get(land);
  if (last?.at === at) return last.g;
  const lights = Object.fromEntries([...OPEN, "neon", "cave", "rift"].map((place) => [place, lightIn(place, at)]));
  const sky = heavensOn([[0, "meadow"]], 0, at, DAYTIME);
  const key = `${sky}|${Object.values(lights).map((light) => light.key).join("|")}`;
  if (last?.key === key) return (last.at = at), last.g;

  const g = last?.g ?? gridSurface(w, h);
  const { cw, shares } = last?.near ?? sharesOf(land, spots);
  const tables = [null, tableOf(lights.neon.grade), tableOf(lights.cave.grade)];
  const darks = [lights.rust.dark, lights.neon.dark, lights.cave.dark];
  const alien = tableOf(lights.rift.grade);
  const bands = [0, ...sky.map((color) => { const [r, gg, b] = parseColor(color); return (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0; })];
  const six = OPEN.map((place) => [...lights[place].grade.multiply, ...lights[place].grade.haze]);
  const cells = new Float32Array((shares.length / OPEN.length) * 6);
  for (let i = 0; i < cells.length / 6; i += 1) for (let p = 0; p < OPEN.length; p += 1) for (let c = 0; c < 6; c += 1) cells[i * 6 + c] += shares[i * OPEN.length + p] * six[p][c];
  const [row, m] = [new Float32Array(cw * 6), new Float32Array(6)];
  for (let y = 0; y < h; y += 1) {
    const [cy, fy] = [(y / CELL) | 0, (y % CELL) / CELL];
    for (let i = 0; i < row.length; i += 1) row[i] = cells[cy * cw * 6 + i] * (1 - fy) + cells[(cy + 1) * cw * 6 + i] * fy;
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const value = land.data[i];
      const way = air.ways[i];
      const up = air.sky[i];
      if (way === 2 || up === 9 || (up && way)) {
        g.data[i] = value;
        continue;
      }
      if (up) {
        g.data[i] = up < 5 ? bands[up] : seen(value, alien);
        continue;
      }
      const part = air.parts[i];
      let to;
      if (part) to = seen(value, tables[part]);
      else {
        const [cx, fx] = [((x / CELL) | 0) * 6, (x % CELL) / CELL];
        for (let c = 0; c < 6; c += 1) m[c] = row[cx + c] * (1 - fx) + row[cx + 6 + c] * fx;
        const lit = (c) => { const v = (((value >>> (c * 8)) & 255) * m[c]) / 255; return Math.round(v + m[c + 3] - (v * m[c + 3]) / 255); };
        to = (0xff000000 | (lit(2) << 16) | (lit(1) << 8) | lit(0)) >>> 0;
      }
      // a way can still be followed at night
      g.data[i] = way ? between(to, value, 0.3) : darks[part] > 0 && shines(value) ? between(to, value, darks[part]) : to;
    }
  }
  for (const { x, y, r, color, place = "meadow" } of lamps) {
    const { dark } = lights[place];
    if (dark < 0.25) continue;
    halo(g, x, y, r, color, 0.5 * dark);
    g.px(x, y, "#fff6d0");
  }
  kept.set(land, { at, key, g, near: { cw, shares } });
  return g;
}

// ================================================================ the sky

/** What hangs in the middle of the sky, behind the mountains: stars, northern lights, the sun, the moon, a falling star. */
export function paintHeavens(g, land, { hour, day = 1, t = 0, still = false }) {
  const { w, h, air } = land;
  const horizon = air.horizon;
  const [from, wide] = [w * 0.2, w * 0.54];
  const hang = (p, x0, y0, k) => {
    for (let y = Math.max(0, -y0); y < p.h && y0 + y <= horizon; y += 1) for (let x = Math.max(0, -x0); x < p.w && x0 + x < w; x += 1) {
      const value = p.data[y * p.w + x];
      const i = (y0 + y) * w + x0 + x;
      if (value >>> 24 && air.sky[i] && air.sky[i] < 5 && !air.ways[i]) g.data[i] = between(g.data[i], value, Math.min(1, ((value >>> 24) / 255) * k));
    }
  };
  const dark = darkAt("meadow", hour);
  if (dark > 0) {
    const [x, high] = [Math.round(from), horizon + 1];
    const many = Math.round(wide);
    hang(starPicture(many, high, 0, 2), x, 0, dark);
    hang(starPicture(many, high, 1, 1.4), x, 0, dark * (still ? 0.8 : 0.55 + 0.45 * Math.sin(t * 1.7)));
    if (!still && t % 23 < 0.7) {
      const part = (t % 23) / 0.7;
      const turn = Math.floor(t / 23);
      const [sx, sy] = [from + wide * (0.35 + ((turn * 0.37) % 0.5)) - part * 34, 3 + ((turn * 7) % 9) + part * 13];
      for (let q = 0; q < 9; q += 1) hang({ w: 1, h: 1, data: [0xffffffff] }, Math.round(sx + q * 1.6), Math.round(sy - q * 0.6), (1 - q / 9) * Math.sin(part * Math.PI));
    }
  }
  // there's only a strip of sky over the mountains: they rise into it quickly and stay in it for most of their way
  const { sun, moon } = lampsOfHeaven("meadow", hour);
  const size = h > 190 ? 6 : 5;
  const lamp = (p, { x }, k) => {
    const part = (0.84 - x) / 0.68; // 0 to 1 of its way, from the east to the west
    const [cx, cy] = [w * (0.7 - 0.49 * part), size + 3 + (horizon - size) * Math.abs(part * 2 - 1) ** 7];
    hang(p, Math.round(cx - p.w / 2), Math.round(cy - p.h / 2), k);
  };
  if (moon) lamp(moonPicture(size - 1, day), moon, clamp(0.25 + dark));
  if (sun) lamp(sunPicture(size, sun.low), sun, 1);
  // over the mountain village, which has its night early
  const cold = darkAt("snow", hour);
  if (cold > 0.3 && dark > 0) {
    const [look, part] = still ? [0, 0] : [Math.floor(t / 7) % 3, clamp(((t / 7) % 1) * 3 - 2)];
    const [many, high] = [Math.round(w * 0.4), Math.round(horizon * 1.15)];
    const k = Math.min(cold, dark) * 1.9;
    hang(aurora(many, high, look), Math.round(w * 0.2), -4, k * (1 - part));
    if (part) hang(aurora(many, high, (look + 1) % 3), Math.round(w * 0.2), -4, k * part);
  }
}


// ================================================================ a place seen from the side

const UNDER_THE_SKY = new Set(["meadow", "sand", "snow", "neon", "rust", "harbor"]);
// What is something else at night: a low sun is the moon, a far window has a lamp in it.
const TURNS = { sand: { "#fff0c4": "#7f90c4", "#fffbe6": "#e8efff", "#7a4a26": "#ffcf6b" } };
/**
 * One of the scenes a build is shown in (build-scenes.js) in the light of an hour. paint(surface): the scene's painter; it
 * paints its sky first, so its first four colours are the sky's, from above down.
 */
export function sceneByHour(g, place, hour, paint) {
  const { grade, dark } = lightIn(place, hour);
  let lit = null;
  lightOn(grade, dark).paint({ paint: (s) => (lit = s) }).paint(g);
  const open = UNDER_THE_SKY.has(place);
  const bands = new Map();
  if (open) {
    const first = (color) => bands.size < 4 && !bands.has(color) && bands.set(color, null);
    paint({ w: g.w, h: g.h, px: (x, y, color) => first(color), rect: (x, y, w, h, color) => first(color) });
    const day = [...bands.keys()];
    heavensOn([[0, place]], 0, stepped(hour), day).forEach((color, i) => bands.set(day[i], color));
  }
  // no air, no hour: the Earth and the stars over the Moon stay as they are
  const free = place === "orbit" ? Math.round(g.h * 0.6) : 0;
  const turns = TURNS[place] ?? {};
  const to = (y, color) => bands.get(color) ?? (y < free ? color : turns[color] && dark ? mix(color, turns[color], dark) : null);
  const under = {
    w: g.w, h: g.h,
    px: (x, y, color) => { const own = to(y, color); own ? g.px(x, y, own) : lit.px(x, y, color); },
    rect: (x, y, w, h, color) => { const own = to(y, color); own ? g.rect(x, y, w, h, own) : lit.rect(x, y, w, h, color); },
  };
  paint(under);
  if (open && dark && place !== "neon") { // it has stars of its own
    const sky = new Set([...bands.values()].map((color) => { const [r, gg, b] = parseColor(color); return (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0; }));
    const stars = starPicture(g.w, Math.round(g.h * 0.6), 0, 2.4);
    for (let i = 0; i < stars.data.length; i += 1) if (stars.data[i] >>> 24 && sky.has(g.data[i])) g.data[i] = between(g.data[i], stars.data[i], dark);
  }
  return g;
}
