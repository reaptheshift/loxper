// Loxper city: the sights out on the land, painted by code. Each belongs to the places SIGHTS (sight-kit.js) names and is
// drawn for them only. Pure painting, no DOM.
//
//   SIGHT_ART[kind] = { looks, frames, slow, flips, layer, draw(g, b, look, frame) }     city-props.js makes the drawables
//
// frames: how many, or which ones in which order: two moments that look the same are one picture.
//
// What stands is painted opaque and stands exactly on its `solid` box; what lies on the ground around it (a cat's bowl, a
// path of footprints) goes through flat(), so the test that compares picture and box can tell the two apart.

import { mix, OUTLINE, text, textWidth, withAlpha } from "./world-art.js";
import { halo, pane, turnLights } from "./city-lights.js";
import { DARKWOOD, IRON, SNOW, STEEL, WOODEN, ball, block, groundShadow, hash8, hexOf, picture, poly, ramp, ring, slab, smooth, stroke, tube } from "./pixel-kit.js";

// ---------------------------------------------------------------- what the big pictures are made of

const INK = "#1c1236";
/** Five tones of a colour, dark to light: big walls and rocks need more than three. */
export const ramp5 = (color) => [mix(color, INK, 0.58), mix(color, INK, 0.32), color, mix(color, "#fff4d0", 0.24), mix(color, "#fff4d0", 0.5)];
const toneAt = (tones, v) => tones[Math.max(0, Math.min(tones.length - 1, Math.round(((v + 1) / 2) * (tones.length - 1))))];

/** Fills a polygon with a colour or with what paint(x, y) says. */
export function area(l, points, paint) {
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
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x += 1) {
      const color = typeof paint === "string" ? paint : paint(x, y);
      if (color) l.px(x, y, color);
    }
  }
}
export const fill = (l, x, y, w, h, paint) => {
  for (let j = Math.round(y); j < Math.round(y + h); j += 1) for (let i = Math.round(x); i < Math.round(x + w); i += 1) {
    const color = typeof paint === "string" ? paint : paint(i, j);
    if (color) l.px(i, j, color);
  }
};

// Surfaces: each gives a colour for a pixel, to be used with area() and fill().
export const masonry = ([dk, md, lt], seed = 1, w = 8, h = 4) => {
  const [joint, pale, dim] = [mix(md, dk, 0.62), mix(md, lt, 0.5), mix(md, dk, 0.22)];
  return (x, y) => {
    const s = slab(x, y, w, h, w >> 1, seed);
    return s < 0 ? joint : s > 232 ? lt : s > 178 ? pale : s < 46 ? dim : md;
  };
};
export const boards = ([dk, md, lt], step = 4, seed = 1, across = false) => {
  const [pale, dim] = [mix(md, lt, 0.45), mix(md, dk, 0.3)];
  return (x, y) => {
    const [a, c] = across ? [y, x] : [x, y];
    const n = hash8(Math.floor(a / step), 3, seed);
    if (((a % step) + step) % step === step - 1) return dk;
    if (hash8(a, Math.floor((c + n) / 9), seed + 5) > 236) return dim;
    return n > 180 ? pale : n < 60 ? dim : md;
  };
};
export const shingles = ([dk, md, lt], seed = 1, w = 5, h = 4) => {
  const [pale, dim] = [mix(md, lt, 0.5), mix(md, dk, 0.35)];
  return (x, y) => {
    const row = Math.floor(y / h);
    const xx = x + (row & 1 ? w >> 1 : 0) + 1000;
    const n = hash8(Math.floor(xx / w), row, seed);
    if (y - row * h === h - 1) return dk;
    if (xx % w === 0) return dim;
    return y - row * h === 0 && n > 60 ? lt : n > 200 ? pale : n < 50 ? dim : md;
  };
};
/** The same roof under snow: it slides off near the eaves, and the shingles look through. top, low: where the roof begins and ends. */
export const snowRoof = (tones, seed, top, low, left = 0.55) => {
  const under = shingles(tones, seed, 5, 4);
  return (x, y) => {
    const k = (y - top) / Math.max(1, low - top);
    const n = smooth(x, y, 6, seed + 3) * 0.7 + smooth(x, y * 2, 3, seed + 4) * 0.3;
    if (n * 0.9 + (k - left) * 1.15 > 0.86) return under(x, y);
    if (n * 0.9 + (k - left) * 1.15 > 0.8) return SNOW[0];
    return smooth(x + 2, y + 2, 5, seed) - smooth(x, y, 5, seed) > 0.12 ? SNOW[0] : n < 0.42 ? SNOW[2] : SNOW[1];
  };
};
/** Rock: light and shadow from a bumpy surface. tones: any number, dark to light; lean(x, y): −1 to 1 added on top. */
export const rocky = (tones, seed = 1, cell = 9, gain = 3.2, lean = null) => (x, y) => {
  const at = (i, j) => smooth(i, j, cell, seed) + 0.45 * smooth(i, j, Math.max(2, cell >> 1), seed + 7);
  return toneAt(tones, (at(x, y) - at(x + 2, y + 3)) * -gain + (lean ? lean(x, y) : 0));
};
/** An upright round body, wider or narrower towards the ground. surface(x, y) or tones. */
export function round(l, cx, y0, y1, r0, r1, [dk, md, lt], surface = null) {
  for (let y = y0; y < y1; y += 1) {
    const r = r0 + ((r1 - r0) * (y - y0)) / Math.max(1, y1 - y0 - 1);
    const [from, to] = [Math.round(cx - r), Math.round(cx + r)];
    for (let x = from; x < to; x += 1) {
      const k = (x + 0.5 - cx) / r;
      const base = surface ? surface(Math.round(k * (1.4 + 0.3 * k * k) * r0 * 0.7) + 200, y) : md;
      l.px(x, y, k < -0.62 ? (surface ? mix(base, lt, 0.55) : lt) : k > 0.72 ? (surface ? mix(base, dk, 0.8) : dk) : k > 0.4 && surface ? mix(base, dk, 0.38) : base);
    }
  }
}
/** Half a ball standing on its cut: domes. */
export function dome(l, cx, base, rx, ry, [dk, md, lt], surface = null) {
  for (let y = Math.floor(base - ry); y < base; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
    const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - base) / ry];
    if (dx * dx + dy * dy > 1) continue;
    const lum = -dx * 0.62 - dy * 0.52;
    const base3 = surface?.(x, y) ?? md;
    l.px(x, y, lum > 0.62 ? (surface ? mix(base3, lt, 0.6) : lt) : lum > -0.12 ? base3 : surface ? mix(base3, dk, 0.7) : dk);
  }
}
/** A round thing with a flat top seen from above: basins, tanks, bases. */
export function drum(l, cx, cy, rx, ry, wall, [dk, md, lt], top = lt) {
  for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
    const dx = (x + 0.5 - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = ry * Math.sqrt(1 - dx * dx);
    l.rect(x, Math.round(cy), 1, Math.round(half + wall), dx < -0.62 ? lt : dx > 0.4 ? dk : md);
    l.rect(x, Math.round(cy - half), 1, Math.max(1, Math.round(half * 2)), top);
  }
}
/** Something that lies on the ground and can be walked over: a hair under opaque (see above). */
export function flat(g, paint, { outline = true } = {}) {
  const l = picture(g.w, g.h);
  if (outline) l.part(paint);
  else paint(l);
  l.data.forEach((value, i) => {
    if (value >>> 24) g.px(i % g.w, Math.floor(i / g.w), withAlpha(hexOf((value | 0xff000000) >>> 0), Math.min(254, value >>> 24) / 255));
  });
}
/** Darkens (or tints) what's already painted in a box, never the ground. */
export function tint(g, x, y, w, h, color, amount) {
  for (let j = Math.max(0, Math.round(y)); j < Math.min(g.h, Math.round(y + h)); j += 1) for (let i = Math.max(0, Math.round(x)); i < Math.min(g.w, Math.round(x + w)); i += 1) {
    const value = g.data[j * g.w + i];
    if (value >>> 24 === 255) g.px(i, j, withAlpha(typeof color === "function" ? color(i, j) ?? "#00000000" : color, amount));
  }
}
/** The same for any shape. */
export function shadow(g, points, amount = 0.2, color = INK) {
  area({ px: (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.data[y * g.w + x] >>> 24 === 255 && g.px(x, y, withAlpha(color, amount)) }, points, color);
}
/** Snow on everything that faces the sky: `depth` px on each edge, fewer where the seed says so. */
export function snowed(g, { depth = 2, seed = 1, from = 0, to = 1e9, x0 = 0, x1 = 1e9, bare = 40 } = {}) {
  const src = g.data.slice();
  const solid = (x, y) => y >= 0 && src[y * g.w + x] >>> 24 === 255;
  for (let x = Math.max(0, x0); x < Math.min(g.w, x1); x += 1) for (let y = Math.max(0, from); y < Math.min(g.h, to); y += 1) {
    if (!solid(x, y) || solid(x, y - 1)) continue;
    const n = hash8(x >> 1, y >> 3, seed);
    if (n < bare) continue;
    const d = depth + (n > 190 ? 1 : 0) - (n < 90 ? 1 : 0);
    let at = y;
    while (at < y + 4 && (src[at * g.w + x] & 0xffffff) === 0x1f1216) at += 1; // the outline stays
    for (let k = 0; k < d; k += 1) if (solid(x, at + k)) g.px(x, at + k, k === d - 1 && d > 1 ? SNOW[0] : k === 0 ? SNOW[2] : SNOW[1]);
  }
}
/** Moss, ivy, rust, soot: a colour that settles in patches on what's painted. */
export function patches(g, x, y, w, h, colors, seed, amount = 0.4, cell = 6) {
  for (let j = Math.max(0, y); j < Math.min(g.h, y + h); j += 1) for (let i = Math.max(0, x); i < Math.min(g.w, x + w); i += 1) {
    const value = g.data[j * g.w + i];
    if (value >>> 24 !== 255 || (value & 0xff) + ((value >> 8) & 0xff) < 100) continue; // not on lines, not in dark openings
    const edge = Math.min(i - x, x + w - 1 - i, j - y, y + h - 1 - j);
    const n = smooth(i, j, cell, seed) + (hash8(i, j, seed) / 255 - 0.5) * 0.3 - Math.max(0, 4 - edge) * 0.09;
    if (n > 1 - amount) g.px(i, j, colors[n > 1 - amount * 0.55 ? (hash8(i >> 1, j >> 1, seed) & 1 ? 1 : 2) % colors.length : 0]);
  }
}
export const word = (g, str, cx, y, color, options = {}) => text(g, str, Math.round(cx - textWidth(str, "3x5") / 2), y, color, { font: "3x5", ...options });
/** The same word for a picture that will be shown mirrored: written backwards, so it reads right. */
export function backWord(g, str, cx, y, color) {
  const w = textWidth(str, "3x5");
  const left = Math.round(cx - w / 2);
  text({ w, h: 5, px: (i, j, c) => g.px(left + w - 1 - i, y + j, c), rect: (i, j, rw, rh, c) => g.rect(left + w - i - rw, y + j, rw, rh, c) }, str, 0, 0, color, { font: "3x5" });
}
/** Turns a finished picture to face the other way. */
export function turned(g) {
  turnLights(g);
  for (let y = 0; y < g.h; y += 1) g.data.subarray(y * g.w, (y + 1) * g.w).reverse();
  return g;
}

// Small stories.
export function glass(g, x, y, w, h, light, frame = "#4a2e1a", bars = true) {
  g.part((l) => {
    l.rect(x, y, w, h, light);
    l.rect(x, y, w, 1, mix(light, "#ffffff", 0.4));
    if (bars && w > 3) l.rect(x + (w >> 1), y, 1, h, frame);
    if (bars && h > 4) l.rect(x, y + (h >> 1), w, 1, frame);
  });
  pane(g, x, y, w, h, light);
}
export function gate(g, x, y, w, h, tones, { dark = false, arch = true } = {}) {
  g.part((l) => {
    if (arch) ball(l, x + w / 2, y + w / 2, w / 2, w / 2, dark ? ["#16121f", "#16121f", "#16121f"] : tones);
    fill(l, x, y + (arch ? w >> 1 : 0), w, h - (arch ? w >> 1 : 0), dark ? "#16121f" : boards(tones, 3, x));
    if (dark) return;
    l.rect(x + w - 2, y + Math.round(h * 0.6), 1, 2, "#ffcf4d");
  });
}
export function ladder(g, x0, y0, x1, y1, color = "#b07a42", wide = 4) {
  g.part((l) => {
    stroke(l, x0, y0, x1, y1, color, 1);
    stroke(l, x0 + wide, y0, x1 + wide, y1, mix(color, INK, 0.3), 1);
    const n = Math.floor(Math.abs(y1 - y0) / 4);
    for (let i = 1; i < n; i += 1) l.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), wide, 1, mix(color, "#fff4d0", 0.2));
  });
}
const CAT = ["#...#...", "#####..#", "#e#e#..#", ".###...#", ".######.", ".######.", ".#.#.##."];
export function cat(g, x, y, color = "#e08a3a", flip = false) {
  flat(g, (l) => CAT.forEach((row, j) => [...row].forEach((c, i) => c !== "." && l.px(x + (flip ? 7 - i : i), y + j, c === "e" ? "#b6f07a" : (i + j) % 5 === 0 ? mix(color, INK, 0.25) : color))));
}
const CROW = ["..##..", ".####b", "#####.", "###...", ".#.#.."];
export const crow = (l, x, y, flip = false) => CROW.forEach((row, j) => [...row].forEach((c, i) => c !== "." && l.px(x + (flip ? 5 - i : i), y + j, c === "b" ? "#ffcf4d" : j === 1 ? "#4a4f6a" : "#23202e")));
export function prints(g, points, color = "#1c1236", amount = 0.22) {
  points.forEach(([x, y], i) => g.rect(x + (i & 1 ? 2 : 0), y, 2, 1, withAlpha(color, amount)));
}
export function rubble(g, spots, color, seed = 1) {
  for (const [i, [x, y, r]] of spots.entries()) g.part((l) => ball(l, x, y, r, r * 0.78, ramp(hash8(i, 1, seed) > 128 ? color : mix(color, INK, 0.12)), 0.35, seed + i));
}
export function tufts(g, spots, color) {
  for (const [x, y] of spots) for (const [dx, h] of [[0, 3], [1, 5], [2, 4], [3, 2]]) g.rect(x + dx, y - h, 1, h, withAlpha(dx & 1 ? mix(color, "#fff4d0", 0.2) : mix(color, INK, 0.2), 0.99));
}
/** A flame of four frames. */
export function flame(g, x, y, frame, size = 1, glow = true) {
  const tall = [5, 7, 6, 8][frame & 3] * size;
  for (let k = 0; k < tall; k += 1) {
    const w = Math.max(1, Math.round((1 - k / tall) * 3 * size + (k === 0 ? 0 : hash8(k, frame, 3) & 1)));
    g.rect(Math.round(x - w / 2 + ((k + frame) % 3 === 0 ? 1 : 0)), y - k, w, 1, k < tall * 0.35 ? "#fff1a8" : k < tall * 0.7 ? "#ffb54d" : "#ff7a1a");
  }
  if (glow) halo(g, x, y - tall / 2, 6 + size * 4, "#ff9a1a", 0.2);
}
export function smoke(g, x, y, frame, frames, { color = "#d8d4dc", n = 5, dx = 2.2, dy = 3.4, r = 1.6, grow = 0.6 } = {}) {
  for (let k = 0; k < n; k += 1) {
    const age = k + frame / frames;
    const [cx, cy, rr] = [x + age * dx, y - age * dy, r + age * grow];
    if (cy > rr) ball(g, cx, cy, rr, rr * 0.85, [mix(color, INK, 0.25), color, mix(color, "#ffffff", 0.5)].map((c) => withAlpha(c, Math.max(0.1, 0.72 - age * (0.62 / n)))));
  }
}
export const spokes = (l, cx, cy, r, color) => {
  ring(l, cx, cy, r, r, color, 1.6);
  for (let i = 0; i < 4; i += 1) { const a = (i * Math.PI) / 4; stroke(l, cx - 0.5 + Math.cos(a) * (r - 1), cy - 0.5 + Math.sin(a) * (r - 1), cx - 0.5 - Math.cos(a) * (r - 1), cy - 0.5 - Math.sin(a) * (r - 1), color); }
};
export const plaster = (tones, seed) => (x, y) => (smooth(x, y, 7, seed) > 0.72 ? mix(tones[1], tones[0], 0.3) : hash8(x, y, seed) > 250 ? tones[0] : tones[1]);

export const SIGHT_ART = {};
const LEAVES = [ramp("#4a8f38"), ramp("#5fa03c"), ramp("#3f8044")];

// ---------------------------------------------------------------- the river town and its hills

Object.assign(SIGHT_ART, {
  barn: { looks: 2, draw(g, b, look) {
    const red = look ? ramp("#8f6a48") : ramp("#a83a2c");
    const roof = look ? ramp("#7a5a7a") : ramp("#5f6a78");
    const trim = look ? "#d8c8a8" : "#f6ead0";
    groundShadow(g, 58, 85, 53, 3);
    // the lean-to on the left, full of hay
    g.part((l) => { l.rect(5, 56, 26, 30, mix(red[0], INK, 0.5)); });
    g.part((l) => { for (const [x, y] of [[7, 77], [17, 77], [10, 69]]) { block(l, x, y, 10, 8, 2, ramp("#d9b04a")); l.rect(x + 3, y, 1, 8, "#a8842e"); l.rect(x + 7, y, 1, 8, "#a8842e"); } });
    g.part((l) => { l.rect(4, 57, 3, 29, WOODEN[1]); l.rect(4, 57, 1, 29, WOODEN[2]); });
    g.part((l) => area(l, [[2, 58], [26, 47], [34, 47], [34, 58]], shingles(roof, 3)));
    // the silo on the right
    g.part((l) => round(l, 96, 30, 86, 11.5, 11.5, ramp("#c9bda4"), masonry(ramp("#c9bda4"), 5, 7, 5)));
    g.part((l) => { for (const y of [40, 54, 68]) l.rect(85, y, 23, 1, "#5f5a5a"); });
    g.part((l) => { dome(l, 96, 31, 12, 12, roof); l.rect(84, 31, 24, 2, roof[0]); });
    g.part((l) => { ball(l, 96, 19, 2.4, 2, STEEL); });
    ladder(g, 92, 33, 92, 84, "#8b919b", 5);
    // the barn itself, its big gable towards us
    g.part((l) => area(l, [[24, 86], [24, 47], [34, 27], [55, 13], [76, 27], [86, 47], [86, 86]], boards(red, 5, 2)));
    tint(g, 78, 30, 8, 56, INK, 0.16);
    g.part((l) => {
      for (const [a, z] of [[[20, 50], [32, 25]], [[32, 25], [55, 9]], [[90, 50], [78, 25]], [[78, 25], [55, 9]]]) for (let k = 0; k < 5; k += 1) stroke(l, a[0], a[1] + k - 2, z[0], z[1] + k - 2, roof[k < 1 ? 2 : k > 3 ? 0 : 1], 2);
    });
    for (let i = 0; i < 9; i += 1) { g.rect(22 + i, 46 - i * 2, 2, 1, roof[2]); }
    // the loft: hay, a beam and its hook
    g.part((l) => { l.rect(47, 26, 17, 13, trim); l.rect(49, 28, 13, 11, "#2b1a14"); });
    for (let x = 49; x < 62; x += 1) g.rect(x, 35 - (hash8(x, 2, 5) & 1) - (x > 51 && x < 59 ? 1 : 0), 1, 5, ["#b5862a", "#e0b23f", "#f7dc83"][hash8(x, 1, 3) % 3]);
    g.rect(47, 39, 17, 1, trim);
    g.part((l) => { l.rect(54, 18, 3, 5, WOODEN[1]); });
    g.rect(55, 23, 1, 7, "#d8c09a"); g.rect(54, 30, 3, 1, "#8b919b"); g.rect(56, 31, 1, 1, "#8b919b");
    // the doors: one leaf stands open
    g.part((l) => { l.rect(38, 53, 35, 33, trim); });
    g.part((l) => { l.rect(41, 56, 14, 30, "#2b1a14"); fill(l, 56, 56, 14, 30, boards(red, 4, 8)); });
    stroke(g, 57, 57, 68, 70, trim); stroke(g, 68, 57, 57, 70, trim); g.rect(56, 70, 14, 1, trim); stroke(g, 57, 71, 68, 84, trim); stroke(g, 68, 71, 57, 84, trim);
    g.part((l) => { ball(l, 48, 80, 5, 5, ["#b5862a", "#d9a83a", "#f0cf6a"], 1.1, 9); });
    g.rect(42, 58, 1, 14, "#6b4a30"); g.rect(41, 57, 3, 1, "#8b919b");
    glass(g, 27, 60, 7, 7, look ? "#4a4048" : "#ffe07a", trim); glass(g, 76, 60, 7, 7, "#ffe07a", trim);
    g.part((l) => { spokes(l, 80.5, 80, 5.4, "#7a4a26"); });
    // the weathercock
    g.part((l) => { block(l, 50, 7, 11, 8, 2, roof); l.rect(52, 10, 7, 4, "#2b1a14"); });
    g.part((l) => { l.rect(55, 2, 1, 5, "#5f5a5a"); l.rect(52, 3, 7, 1, "#ffcf4d"); l.rect(57, 1, 2, 2, "#ffcf4d"); l.rect(52, 1, 1, 2, "#ffcf4d"); });
    tufts(g, [[2, 86], [35, 87], [74, 87], [108, 86]], b.ground[2]);
    cat(g, 28, 80, "#8f8a92");
    return g;
  } },

  chapel: { looks: 2, draw(g, b, look) {
    const snow = b.name === "snow";
    if (snow) {
      // a church of logs under a tall shingled roof, as they build them in the mountains
      const logs = ramp(look ? "#7a5236" : "#8f6238");
      const roof = ramp(look ? "#5a4a4a" : "#6a5548");
      groundShadow(g, 33, 93, 27, 2.6);
      g.part((l) => fill(l, 7, 88, 50, 6, masonry(ramp("#9aa2ae"), 3, 7, 3)));
      g.part((l) => { fill(l, 9, 62, 46, 27, boards(logs, 4, 4, true)); for (let y = 63; y < 88; y += 4) for (const x of [8, 54]) ball(l, x + 1, y + 1, 1.8, 1.8, ["#c99a6a", "#c99a6a", "#e0b684"]); });
      g.part((l) => area(l, [[2, 66], [18, 30], [46, 30], [62, 66]], snowRoof(roof, 4 + look, 30, 66)));
      shadow(g, [[40, 31], [45, 31], [60, 65], [50, 65]], 0.13);
      // the porch
      g.part((l) => { l.rect(22, 70, 20, 20, "#2b1c18"); });
      gate(g, 27, 74, 10, 16, ramp("#a8703a"));
      g.part((l) => { for (const x of [20, 41]) tube(l, x, 70, 3, 22, logs); area(l, [[16, 72], [32, 60], [48, 72]], snowRoof(roof, 9, 60, 72, 0.7)); });
      // the belfry
      g.part((l) => { fill(l, 25, 20, 14, 13, boards(logs, 3, 7)); l.rect(28, 22, 8, 8, "#20161a"); });
      g.part((l) => { ball(l, 32, 26, 2.4, 2.6, ["#a8791a", "#e8b83a", "#fff1a8"]); l.rect(29, 28, 6, 1, "#e8b83a"); });
      g.part((l) => area(l, [[21, 22], [32, 6], [43, 22]], snowRoof(roof, 12, 6, 22, 0.6)));
      g.part((l) => { l.rect(31, 0, 2, 8, "#d9a13a"); l.rect(29, 2, 6, 1, "#d9a13a"); });
      snowed(g, { depth: 1, seed: 3, from: 74, bare: 90 });
      glass(g, 12, 72, 5, 8, "#ffd873", logs[0]); glass(g, 47, 72, 5, 8, "#ffd873", logs[0]);
      halo(g, 32, 80, 13, b.glow, 0.12);
      flat(g, (l) => { ball(l, 14, 93, 6, 2, SNOW); ball(l, 53, 93, 5, 2, SNOW); }, { outline: false });
      prints(g, [[29, 91], [31, 93], [30, 95]]);
      return g;
    }
    // white walls, a small dome on its drum, a bell of its own
    const wall = ramp("#efe4cc");
    const roof = ramp(look ? "#5f7d8c" : "#b5482f");
    groundShadow(g, 33, 93, 27, 2.6);
    g.part((l) => { fill(l, 7, 56, 50, 34, plaster(wall, 4)); fill(l, 7, 87, 50, 7, masonry(ramp("#a8a196"), 6, 7, 3)); });
    tint(g, 48, 56, 9, 38, INK, 0.14);
    g.part((l) => { area(l, [[3, 60], [12, 40], [52, 40], [61, 60]], shingles(roof, 3)); });
    // the gable with the door
    g.part((l) => { area(l, [[18, 94], [18, 62], [32, 48], [46, 62], [46, 94]], plaster(wall, 8)); l.rect(18, 88, 28, 6, "#a8a196"); });
    g.part((l) => { for (let k = 0; k < 3; k += 1) { stroke(l, 15, 64 + k, 32, 46 + k, roof[k ? 1 : 2]); stroke(l, 49, 64 + k, 32, 46 + k, roof[k ? 0 : 1]); } });
    g.part((l) => { ball(l, 32, 63, 4.4, 4.4, ["#3d6aa8", "#5f9fd8", "#ffe07a"]); });
    g.rect(32, 59, 1, 8, "#6b4226"); g.rect(28, 63, 8, 1, "#6b4226");
    g.part((l) => { ball(l, 32, 78, 7, 6, ["#8a8378", "#a8a196", "#c4bcae"]); l.rect(25, 78, 14, 14, "#a8a196"); });
    gate(g, 27, 75, 10, 17, ramp("#6b4a30"));
    g.part((l) => { l.rect(23, 91, 18, 3, "#c4bcae"); l.rect(23, 91, 18, 1, "#ded6c6"); });
    // the drum and the dome
    g.part((l) => round(l, 32, 24, 43, 10, 10, wall));
    for (const x of [25, 31, 37]) g.part((l) => { l.rect(x, 30, 3, 8, "#3a4a6a"); l.rect(x, 30, 1, 3, "#8fb4d8"); });
    g.part((l) => { dome(l, 32, 26, 12, 13, roof); l.rect(20, 25, 24, 2, roof[0]); });
    for (const x of [27, 32, 37]) g.rect(x, 16 + Math.abs(x - 32) / 3, 1, 8, roof[0]);
    g.part((l) => { ball(l, 32, 12, 2, 2, ["#a8791a", "#e8b83a", "#fff1a8"]); l.rect(31, 2, 2, 10, "#e8b83a"); l.rect(28, 5, 8, 2, "#e8b83a"); l.rect(31, 2, 1, 10, "#fff1a8"); });
    // the bell under its own little roof
    g.part((l) => { l.rect(50, 40, 2, 20, WOODEN[1]); l.rect(58, 42, 2, 18, WOODEN[0]); area(l, [[47, 42], [55, 34], [63, 42]], shingles(roof, 5, 3, 3)); });
    g.part((l) => { ball(l, 55, 49, 2.6, 3, ["#a8791a", "#e8b83a", "#fff1a8"]); l.rect(52, 51, 6, 1, "#e8b83a"); });
    glass(g, 10, 66, 5, 10, "#ffe07a", "#6b4226"); glass(g, 49, 66, 5, 10, "#ffe07a", "#6b4226");
    patches(g, 7, 72, 12, 18, ["#5f8a44", "#4a7a38", "#7aa85a"], 3 + look, 0.44, 5);
    tufts(g, [[3, 94], [15, 95], [58, 94]], b.ground[2]);
    flat(g, (l) => { for (const [x, c] of [[8, "#e2443f"], [12, "#ffcf4d"], [50, "#b98be0"], [54, "#e2443f"]]) l.rect(x, 93, 2, 2, c); }, { outline: false });
    return g;
  } },

  menhir: { looks: 5, draw(g, b, look) {
    const stone = ramp5(["#8f8c86", "#98948a", "#86888a", "#9a948c", "#8c8a80"][look]);
    groundShadow(g, 9, 29, 7, 2.4);
    const shape = [[[2, 30], [3, 8], [7, 2], [12, 5], [14, 30]], [[2, 30], [2, 13], [5, 9], [13, 11], [14, 30]], [[2, 30], [5, 6], [10, 3], [13, 8], [13, 30]], [[3, 30], [1, 10], [5, 4], [10, 5], [14, 30]], [[2, 30], [3, 3], [8, 1], [12, 3], [14, 30]]][look];
    g.part((l) => area(l, shape, rocky(stone, 11 + look * 7, 6, 2.6, (x) => (x < 5 ? 0.45 : x > 10 ? -0.6 : 0))));
    if (look === 0) { ring(g, 7.5, 13, 4, 4, stone[0], 1); ring(g, 7.5, 13, 2, 2, stone[0], 1); g.rect(9, 16, 1, 5, stone[0]); }
    if (look === 2) for (const [x, y, w] of [[6, 11, 4], [6, 14, 4], [7, 17, 3], [6, 20, 4]]) { g.rect(x, y, w, 1, stone[0]); g.rect(x, y + 1, w, 1, stone[3]); }
    if (look === 4) { g.part((l) => ball(l, 8, 10, 2.6, 3, [b.ground[0], b.ground[0], b.ground[0]])); }
    patches(g, 1, 16, 14, 14, ["#6a9a48", "#58843c", "#8ab45e"], 5 + look, 0.5, 5);
    tufts(g, [[0, 31], [11, 31], [6, 32]], b.ground[2]);
    return g;
  } },

  haystack: { looks: 3, draw(g, b, look) {
    const hay = ["#a87a26", "#dcae3e", "#f5da80"];
    groundShadow(g, 17, 28, 14, 3);
    if (look === 1) { // two round bales and one on top
      for (const [x, y] of [[9.5, 23], [22.5, 23], [16, 12]]) g.part((l) => { ball(l, x, y, 6.6, 6.8, hay, 0.5, x | 0); ring(l, x, y, 4.4, 4.6, "#b8892e", 1); ring(l, x, y, 2.2, 2.4, "#b8892e", 1); });
      return g;
    }
    // a stack round its pole
    g.part((l) => l.rect(15, 1, 2, 8, WOODEN[1]));
    g.part((l) => {
      for (let y = 4; y < 30; y += 1) {
        const k = (y - 4) / 26;
        const r = 13 * Math.min(1, Math.sin(k * 1.9 + 0.12) * 1.04) - (k > 0.86 ? (k - 0.86) * 12 : 0);
        for (let x = Math.round(16 - r); x < Math.round(16 + r); x += 1) {
          const d = (x + 0.5 - 16) / r;
          const straw = hash8(x + ((y / 3) | 0), y >> 2, 5 + look) / 255 - 0.5;
          l.px(x, y, -d * 0.7 - k * 0.35 + straw * 1.1 > 0.18 ? hay[2] : -d * 0.8 - k * 0.3 + straw > -0.55 ? hay[1] : hay[0]);
        }
      }
    });
    if (look === 2) { stroke(g, 23, 6, 29, 27, "#7a4a26", 2); g.part((l) => { l.rect(20, 5, 5, 1, "#8b919b"); for (const x of [20, 22, 24]) l.rect(x, 1, 1, 4, "#aab1ba"); }); }
    else { g.part((l) => stroke(l, 6, 16, 26, 13, "#b0a08a", 1)); g.part((l) => { ball(l, 5, 19, 1.8, 2, ramp("#96938c")); ball(l, 26, 17, 1.8, 2, ramp("#96938c")); }); }
    flat(g, (l) => { for (let i = 0; i < 9; i += 1) l.rect(1 + hash8(i, 1, 4) % 28, 28 + (i % 3), 3, 1, hay[1 + (i & 1)]); }, { outline: false });
    return g;
  } },

  scarecrow: { looks: 3, frames: 2, slow: 3, draw(g, b, look, frame) {
    const coat = ramp(["#4a6a9a", "#a8503a", "#5f7a3a"][look]);
    groundShadow(g, 17, 29, 8, 2);
    g.part((l) => { tube(l, 15, 10, 3, 20, WOODEN); });
    g.part((l) => { l.rect(3, 13, 26, 2, WOODEN[1]); });
    g.part((l) => { l.rect(11, 12, 11, 12, coat[1]); l.rect(11, 12, 3, 12, coat[2]); l.rect(19, 12, 3, 12, coat[0]); for (let x = 11; x < 22; x += 3) l.rect(x, 24, 2, 1 + (x + frame) % 2, coat[1]); });
    g.part((l) => { const d = frame ? 1 : 0; l.rect(4, 12, 8, 4 + d, coat[1]); l.rect(4, 12, 8, 1, coat[2]); l.rect(21, 12, 8, 4, coat[0]); l.rect(5, 16 + d, 2, 2, coat[1]); l.rect(25, 16, 2, 2 + d, coat[0]); });
    for (const [x, y] of [[2, 13], [1, 15], [29, 12], [30, 14], [14, 25], [18, 26]]) g.rect(x, y, 2, 1, "#e8c85a");
    g.rect(14, 16, 3, 3, "#e8c24a"); g.rect(18, 20, 2, 2, "#d8402e");
    g.part((l) => ball(l, 16.5, 7.6, 4.6, 4.4, ramp("#dcc08c")));
    g.rect(14, 7, 1, 2, OUTLINE); g.rect(18, 7, 1, 2, OUTLINE); g.rect(15, 10, 4, 1, "#7a4a26");
    g.part((l) => { l.rect(9, 4, 15, 2, "#c99a3e"); l.rect(12, 1, 9, 4, "#dcae4e"); l.rect(12, 4, 9, 1, "#a8322a"); });
    if (look !== 1) g.part((l) => crow(l, 23, 6 - frame, look === 2));
    else g.part((l) => crow(l, 3, 7 + frame));
    return g;
  } },

  hive: { looks: 5, draw(g, b, look) {
    const paint = ["#e8c24a", "#6fa8d8", "#f0e4cc", "#d87a5a", "#7ab07a"][look];
    const c = ramp(paint);
    groundShadow(g, 8, 14, 6, 1.8);
    g.part((l) => { l.rect(4, 13, 2, 2, WOODEN[0]); l.rect(10, 13, 2, 2, WOODEN[0]); block(l, 3, 4, 10, 10, 1, c); l.rect(3, 8, 10, 1, c[0]); });
    g.part((l) => { l.rect(2, 2, 12, 2, "#8b919b"); l.rect(2, 2, 12, 1, "#c4cad2"); if (look % 2) l.rect(6, 0, 4, 2, "#96938c"); });
    g.rect(5, 11, 6, 1, "#2b1a14"); g.rect(5, 12, 6, 1, c[2]);
    for (const [x, y] of [[1, 9], [14, 6], [3, 0], [12, 11]]) if ((x + look) % 3) { g.px(x, y, "#ffcf4d"); g.px(x + 1, y, "#2b1a14"); }
    return g;
  } },
});

Object.assign(SIGHT_ART, {
  // nobody lives here any more: the roof sags, a window is boarded up, someone left a ladder
  oldhouse: { looks: 3, draw(g, b, look) {
    const snow = b.name === "snow";
    const wall = ramp(snow ? ["#8a7a6a", "#7d6a58", "#938574"][look] : ["#c9b894", "#b8a98a", "#c4a98c"][look]);
    const roof = ramp(snow ? "#6a5548" : ["#8a5040", "#6a6a70", "#8f6a48"][look]);
    groundShadow(g, 34, 53, 29, 2.6);
    g.part((l) => { fill(l, 5, 27, 54, 26, snow ? boards(wall, 4, 3, true) : plaster(wall, 5 + look)); if (!snow) fill(l, 5, 47, 54, 6, masonry(ramp("#8f8a82"), 2, 7, 3)); });
    // where the plaster fell off, the stones show
    if (!snow) for (const [x, y, r] of [[13, 41, 6], [50, 34, 5], [36, 46, 6]]) for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (i * i + j * j * 1.6 < r * r - (hash8(x + i, y + j, look) % 9) && y + j < 47) g.px(x + i, y + j, masonry(ramp("#a58a72"), 9, 6, 3)(x + i, y + j));
    tint(g, 50, 26, 10, 28, INK, 0.2);
    // the roof, with its back broken and a hole through which the sky looks in
    const sag = (x) => 9 + Math.round(4.5 * Math.sin(((x - 6) / 52) * Math.PI) + (hash8(x >> 2, look, 3) & 1));
    const under = snow ? snowRoof(roof, 3 + look, 9, 29, 0.6) : shingles(roof, 3 + look, 5, 4);
    g.part((l) => { for (let x = 2; x < 62; x += 1) { const t = Math.max(0, 6 - x, x - 58) * 5; for (let y = sag(Math.max(6, Math.min(57, x))) + t; y < 30 + (hash8(x >> 1, 1, look) % 3 === 0 ? 1 : 0); y += 1) l.px(x, y, under(x, y)); } });
    const hx = [38, 16, 30][look];
    g.part((l) => { area(l, [[hx, 16], [hx + 9, 15], [hx + 12, 22], [hx + 7, 26], [hx - 2, 23]], "#1d1420"); });
    for (const x of [hx + 1, hx + 5, hx + 9]) stroke(g, x, 16, x + 1, 24, WOODEN[1]);
    // chimney, half of it
    const cx = look === 1 ? 45 : 12;
    g.part((l) => { fill(l, cx, 3, 8, 13, masonry(ramp("#8f6a58"), 4, 4, 3)); l.rect(cx, 3, 3, 2, "#00000000"); });
    if (look !== 2) g.part((l) => crow(l, cx + 1, 0 - (look ? 0 : 0) + 0));
    // a door off its hinge, a boarded window, a broken one
    g.part((l) => { l.rect(27, 33, 11, 20, "#16121f"); });
    g.part((l) => area(l, [[28, 34], [35, 36], [34, 53], [28, 53]], boards(ramp(snow ? "#5f4a3a" : "#5a6a4a"), 3, 6)));
    g.part((l) => { l.rect(10, 34, 11, 10, "#1d1826"); }); g.part((l) => { stroke(l, 8, 35, 22, 41, WOODEN[1], 2); stroke(l, 9, 43, 21, 36, WOODEN[2], 2); });
    g.part((l) => { l.rect(44, 34, 10, 10, "#1d1826"); l.rect(48, 34, 1, 10, wall[0]); l.rect(44, 38, 10, 1, wall[0]); });
    poly(g, [[45, 35], [48, 35], [45, 38]], "#5f7a94"); g.part((l) => { l.rect(41, 35, 3, 11, snow ? "#6a7a5a" : "#7a4a3a"); });
    if (look !== 1) ladder(g, 55, 24, 58, 53, "#8f6a45", 3);
    if (!snow) { patches(g, look ? 40 : 4, 20, 18, 34, ["#4f8a3c", "#3f7232", "#74a850"], 8 + look, 0.5, 6); tufts(g, [[4, 54], [22, 55], [38, 54], [46, 54], [54, 55], [28, 55]], b.ground[2]); }
    else { snowed(g, { depth: 2, seed: look, from: 31, bare: 70 }); flat(g, (l) => { for (const [x, r] of [[8, 7], [24, 5], [44, 8], [58, 4]]) ball(l, x, 54, r, 2.4, SNOW); }, { outline: false }); }
    return g;
  } },

  keep: { looks: 1, frames: 4, draw(g, b, look, frame) {
    const stone = ramp("#a39c90");
    const warm = ramp("#aea28c");
    const joint = masonry(stone, 4, 9, 5);
    groundShadow(g, 82, 117, 74, 3);
    // behind: the hall's back wall with its empty windows
    g.part((l) => { area(l, [[40, 96], [40, 46], [47, 42], [52, 45], [58, 38], [66, 39], [70, 34], [80, 35], [86, 42], [92, 41], [98, 50], [106, 48], [112, 58], [112, 96]], (x, y) => mix(joint(x, y), INK, 0.24)); });
    for (const x of [56, 74, 92]) { g.part((l) => { ball(l, x + 3, 57, 3.5, 4, ["#8fc0d8", "#8fc0d8", "#b4d8e8"]); l.rect(x, 57, 7, 11, "#8fc0d8"); }); g.rect(x + 3, 53, 1, 15, stone[0]); }
    patches(g, 40, 36, 72, 24, ["#5a8a44", "#4a7a3a", "#7aa85a"], 21, 0.42, 7);
    // the great round tower on the left, whole up to its battlements
    g.part((l) => round(l, 28, 22, 118, 19, 21.5, stone, masonry(stone, 9, 8, 5)));
    g.part((l) => { round(l, 28, 14, 24, 22, 22, warm, masonry(warm, 5, 8, 5)); });
    for (let x = 7; x < 50; x += 8) g.part((l) => { block(l, x, 6, 5, 9, 2, warm); });
    for (let x = 9; x < 48; x += 6) g.rect(x, 24, 3, 2, stone[0]);
    for (const [x, y] of [[25, 38], [33, 60], [23, 82]]) { g.part((l) => { l.rect(x, y, 3, 11, "#1b1626"); }); g.rect(x - 2, y + 4, 7, 2, "#1b1626"); }
    // the flag that nobody took down
    g.part((l) => { l.rect(28, 0, 1, 16, "#6b4a30"); });
    g.part((l) => { for (let i = 0; i < 17; i += 1) l.rect(29 + i, 1 + Math.round(Math.sin(i * 0.55 - frame * 1.57) * 1.1), 1, i > 12 ? 3 + (i & 1) * 2 : 7, (i >> 2) & 1 ? "#a8322a" : "#c8402e"); });
    // the square tower on the right: lightning, or time
    const high = (x) => 48 + Math.abs(Math.round((x - 122) * 0.72)) + (hash8(x >> 2, 3, 6) % 5) - (x > 146 ? 10 : 0);
    g.part((l) => { for (let x = 116; x < 153; x += 1) for (let y = high(x); y < 118; y += 1) l.px(x, y, masonry(warm, 7, 9, 5)(x, y)); });
    tint(g, 142, 40, 12, 80, INK, 0.24);
    g.part((l) => { ball(l, 133, 78, 4.5, 5, ["#1b1626", "#1b1626", "#1b1626"]); l.rect(129, 78, 9, 10, "#1b1626"); });
    g.rect(128, 88, 11, 2, warm[2]);
    // a tree has moved in
    g.part((l) => { stroke(l, 128, 62, 131, 42, DARKWOOD[1], 2); stroke(l, 131, 48, 137, 41, DARKWOOD[1], 1); });
    g.part((l) => { ball(l, 130, 36, 10, 8, LEAVES[0], 0.8, 3); ball(l, 138, 40, 7, 6, LEAVES[0], 0.8, 5); ball(l, 124, 41, 6, 5, LEAVES[0], 0.8, 8); ball(l, 127, 33, 5, 4, [LEAVES[0][1], LEAVES[0][1], LEAVES[0][2]], 0.8, 4); });
    // the curtain wall and its gate
    g.part((l) => { area(l, [[47, 118], [47, 74], [54, 74], [54, 78], [60, 78], [60, 74], [67, 74], [67, 78], [73, 78], [73, 73], [94, 73], [94, 77], [100, 77], [104, 84], [110, 86], [118, 95], [118, 118]], joint); });
    g.part((l) => { ball(l, 84, 92, 12, 11, ["#8f887c", "#b8b0a2", "#cfc8ba"]); l.rect(72, 92, 24, 26, "#b8b0a2"); });
    g.part((l) => { ball(l, 84, 93, 9, 9, ["#1b1626", "#1b1626", "#1b1626"]); l.rect(75, 93, 18, 25, "#1b1626"); });
    // the portcullis hangs askew, daylight behind it
    for (const x of [77, 81, 85, 89]) g.rect(x, 86 + Math.abs(x - 84) / 3, 1, 14 - ((x - 77) >> 1), "#8a8f9a");
    for (const y of [91, 96]) stroke(g, 76, y, 91, y - 2, "#6b7079");
    poly(g, [[78, 118], [82, 104], [88, 104], [92, 118]], "#5f8a44"); g.rect(82, 104, 6, 1, "#8fb45e");
    g.part((l) => { area(l, [[79, 76], [89, 76], [89, 82], [84, 86], [79, 82]], "#3d6aa8"); l.rect(83, 77, 2, 7, "#ffcf4d"); l.rect(81, 79, 6, 1, "#ffcf4d"); });
    // stones that came down
    rubble(g, [[106, 112, 5], [115, 114, 4], [98, 115, 3], [111, 107, 3.4], [150, 114, 3.6]], "#a39c90", 4);
    patches(g, 6, 60, 26, 58, ["#4f8a3c", "#3f7232", "#74a850"], 31, 0.42, 8);
    patches(g, 96, 80, 58, 38, ["#4f8a3c", "#3f7232", "#74a850"], 12, 0.42, 7);
    g.part((l) => crow(l, 98, 72)); g.part((l) => crow(l, 60, 35, true));
    tufts(g, [[5, 118], [44, 119], [58, 119], [66, 118], [100, 119], [124, 119], [138, 118], [154, 119]], b.ground[2]);
    return g;
  } },

  watermill: { looks: 2, frames: 4, slow: 0.7, draw(g, b, look, frame) {
    const wall = ramp(look ? "#e4d2ae" : "#efe4cc");
    const roof = ramp(look ? "#7a5a44" : "#b5482f");
    const stone = ramp("#a29b8e");
    groundShadow(g, 56, 77, 40, 2.6);
    // the house: stone below, timber above
    g.part((l) => { fill(l, 30, 54, 60, 24, masonry(stone, 3, 8, 4)); });
    g.part((l) => { fill(l, 28, 34, 64, 21, plaster(wall, 6)); l.rect(28, 34, 64, 2, WOODEN[1]); l.rect(28, 53, 64, 2, WOODEN[1]); for (const x of [28, 43, 60, 76, 90]) l.rect(x, 34, 2, 21, WOODEN[1]); stroke(l, 45, 52, 58, 37, WOODEN[1], 2); stroke(l, 78, 37, 89, 52, WOODEN[1], 2); });
    tint(g, 80, 34, 12, 44, INK, 0.16);
    g.part((l) => { area(l, [[23, 38], [34, 12], [86, 12], [96, 38]], shingles(roof, 5, 6, 4)); l.rect(34, 11, 52, 2, roof[2]); });
    g.part((l) => { area(l, [[52, 32], [52, 24], [61, 16], [70, 24], [70, 32]], plaster(wall, 9)); }); g.part((l) => { for (let k = 0; k < 2; k += 1) { stroke(l, 50, 25 + k, 61, 14 + k, roof[2 - k]); stroke(l, 72, 25 + k, 61, 14 + k, roof[1 - k]); } });
    glass(g, 58, 23, 7, 7, "#ffe07a", WOODEN[0]);
    glass(g, 33, 40, 7, 8, "#ffe07a", WOODEN[0]); glass(g, 64, 40, 8, 8, "#ffe07a", WOODEN[0]);
    g.part((l) => { fill(l, 78, 4, 7, 14, masonry(ramp("#9a6a58"), 2, 4, 3)); l.rect(77, 3, 9, 2, "#c4bcae"); });
    smoke(g, 82, 2, frame, 4, { n: 0 });
    gate(g, 62, 60, 12, 18, ramp("#6b8a3a"));
    g.part((l) => { l.rect(59, 76, 18, 2, stone[2]); });
    g.part((l) => { ball(l, 82, 73, 4.6, 5, ramp("#e8dcc0"), 0.3, 2); ball(l, 89, 74, 3.8, 4, ramp("#dccba4"), 0.3, 4); l.rect(80, 67, 4, 2, "#a8703a"); });
    // the wheel: water falls on it from the chute
    g.part((l) => { l.rect(4, 32, 28, 3, WOODEN[1]); l.rect(4, 32, 28, 1, WOODEN[2]); l.rect(8, 35, 2, 6, WOODEN[0]); });
    g.rect(4, 31, 26, 1, "#a8dcf0");
    const [cx, cy, r] = [21, 57, 17];
    g.part((l) => {
      ring(l, cx, cy, r, r, WOODEN[1], 2.4); ring(l, cx, cy, r - 5, r - 5, WOODEN[0], 1.4);
      for (let i = 0; i < 8; i += 1) { const a = ((i + frame / 4) * Math.PI) / 4; stroke(l, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), WOODEN[i & 1 ? 1 : 2], 1); }
      for (let i = 0; i < 16; i += 1) { const a = ((i + frame / 2) * Math.PI) / 8; l.rect(Math.round(cx + Math.cos(a) * (r - 1.6)) - 1, Math.round(cy + Math.sin(a) * (r - 1.6)) - 1, 3, 3, i & 1 ? WOODEN[2] : WOODEN[0]); }
      ball(l, cx + 0.5, cy + 0.5, 3, 3, IRON);
    });
    for (let y = 33; y < 74; y += 1) { const x = 4 + Math.round(Math.sin(y * 0.1) * 1.4); if ((y + frame * 2) % 5) g.rect(x, y, 3, 1, withAlpha((y + frame) % 3 ? "#a8dcf0" : "#ffffff", 0.99)); }
    for (let i = 0; i < 10; i += 1) g.rect(3 + ((i * 7 + frame * 3) % 32), 74 + (i % 4), 4, 1, withAlpha(i & 1 ? "#ffffff" : "#a8dcf0", 0.99));
    patches(g, 30, 54, 60, 24, ["#5f8a44", "#4a7a38", "#7aa85a"], 6, 0.34, 6);
    tufts(g, [[36, 79], [48, 79], [92, 79]], b.ground[2]);
    return g;
  } },

  treehouse: { looks: 2, frames: 2, slow: 4, draw(g, b, look, frame) {
    const bark = ramp("#7a5a3c");
    const leaves = LEAVES[look ? 2 : 0];
    groundShadow(g, 33, 84, 20, 4);
    for (const [x, y, r] of [[18, 22, 15], [47, 22, 15], [32, 14, 17], [12, 34, 10], [54, 35, 9]]) g.part((l) => ball(l, x, y, r, r * 0.84, leaves, 0.8, x));
    // the trunk and its roots
    g.part((l) => area(l, [[27, 30], [38, 30], [38, 72], [42, 86], [22, 86], [26, 72]], (x, y) => (x < 29 ? bark[2] : x > 36 ? bark[0] : hash8(x >> 1, y >> 3, 2) > 190 ? bark[0] : bark[1])));
    g.part((l) => { stroke(l, 27, 46, 12, 36, bark[1], 3); stroke(l, 38, 46, 52, 37, bark[0], 3); });
    // the house in the crown
    const wood = ramp(look ? "#b5824a" : "#a8703a");
    g.part((l) => { l.rect(9, 48, 46, 4, wood[1]); l.rect(9, 48, 46, 1, wood[2]); });
    for (const x of [10, 53]) stroke(g, x, 52, x < 30 ? 25 : 39, 62, wood[0], 2);
    g.part((l) => { fill(l, 16, 28, 32, 20, boards(wood, 4, 4)); });
    g.part((l) => { area(l, [[11, 31], [32, 13], [53, 31]], shingles(ramp(look ? "#3d6a8a" : "#a8402e"), 3, 5, 3)); });
    g.part((l) => { l.rect(20, 35, 8, 13, "#3a2418"); l.rect(20, 35, 8, 2, "#c8402e"); });
    glass(g, 34, 35, 8, 7, "#ffe07a", wood[0]);
    for (let x = 9; x < 56; x += 6) if (x < 18 || x > 28) g.part((l) => { l.rect(x, 43, 2, 6, wood[2]); });
    g.rect(29, 43, 27, 1, wood[2]); g.rect(9, 43, 8, 1, wood[2]);
    // the way up, and the way down
    ladder(g, 21, 50, 23, 85, "#c99355", 5);
    const sway = frame ? 1 : 0;
    g.rect(49, 52, 1, 13, "#d8c09a"); g.part((l) => { l.rect(47 + sway, 65, 6, 5, "#6f8a9a"); l.rect(47 + sway, 65, 6, 1, "#aabcc8"); });
    g.rect(12, 52, 1, 18, "#d8c09a"); g.rect(18, 52, 1, 18, "#d8c09a"); g.part((l) => { l.rect(11, 70 - sway, 9, 2, wood[2]); });
    g.part((l) => { ball(l, 24, 18, 8, 5, leaves, 0.8, 5); ball(l, 48, 27, 7, 5, leaves, 0.8, 9); ball(l, 13, 42, 6, 4, leaves, 0.8, 7); });
    g.part((l) => { l.rect(32, 6, 1, 8, "#5f3f28"); area(l, [[33, 6], [42, 8 + sway], [33, 11]], "#ffcf4d"); });
    tufts(g, [[18, 87], [42, 87], [30, 88]], b.ground[2]);
    return g;
  } },
});

// ---------------------------------------------------------------- the mountain

Object.assign(SIGHT_ART, {
  cabin: { looks: 2, frames: 2, slow: 4, draw(g, b, look, frame) {
    const logs = ramp(look ? "#8a5a34" : "#9a6a3e");
    groundShadow(g, 34, 53, 28, 2.6);
    g.part((l) => { fill(l, 6, 48, 52, 6, masonry(ramp("#8f97a5"), 4, 7, 3)); fill(l, 6, 28, 52, 21, boards(logs, 4, 3, true)); });
    for (let y = 30; y < 48; y += 4) for (const x of [5, 58]) g.part((l) => ball(l, x + 0.5, y, 1.8, 1.8, ["#d8a870", "#d8a870", "#ecc894"]));
    tint(g, 49, 28, 10, 26, INK, 0.18);
    g.part((l) => { fill(l, 43, 3, 9, 16, masonry(ramp("#8b8f9c"), 6, 5, 4)); }); g.part((l) => { l.rect(42, 2, 11, 3, SNOW[2]); l.rect(42, 4, 11, 1, SNOW[0]); });
    g.part((l) => { area(l, [[1, 32], [12, 9], [52, 9], [63, 32]], snowRoof(ramp("#6a5040"), 8 + look, 9, 32, 0.68)); });
    shadow(g, [[46, 10], [52, 10], [62, 31], [54, 31]], 0.12);
    for (const x of [6, 14, 21, 29, 40, 47, 55]) g.rect(x, 32, 1, 2 + (hash8(x, look, 1) & 3), "#cfe8f6");
    glass(g, 11, 34, 9, 8, "#ffd873", "#4a2e1a"); glass(g, 44, 34, 9, 8, "#ffd873", "#4a2e1a");
    for (const x of [8, 21, 41, 54]) g.part((l) => l.rect(x, 33, 2, 10, look ? "#3d6aa8" : "#b5402f"));
    gate(g, 26, 33, 12, 20, ramp("#6b4226"), { arch: false }); g.part((l) => { ball(l, 32, 39, 3, 3, ["#3f6f52", "#4a7a5a", "#5f8f6a"]); ball(l, 32, 39, 1.2, 1.2, ["#6b4226", "#6b4226", "#6b4226"]); }); g.rect(31, 41, 2, 1, "#c0392f");
    // firewood under the eaves, an axe left in its block
    g.part((l) => { for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3 - (j === 2 ? 1 : 0); i += 1) { ball(l, 45 + i * 4.6 + (j & 1), 52 - j * 3.6, 2.2, 2, ramp("#d0a068")); } });
    g.part((l) => { l.rect(10, 48, 8, 6, "#8a5a34"); l.rect(10, 47, 8, 2, "#d8a870"); }); g.part((l) => { stroke(l, 14, 47, 19, 41, "#c99355"); l.rect(11, 44, 4, 3, "#aab1ba"); });
    for (const x of [15, 48]) halo(g, x, 38, 9 + frame, b.glow, 0.14 + frame * 0.05); // the fire inside
    flat(g, (l) => { ball(l, 4, 54, 5, 1.8, SNOW); ball(l, 60, 54, 5, 1.8, SNOW); }, { outline: false });
    prints(g, [[29, 54], [31, 55]], "#5f7a9a", 0.5);
    return g;
  } },

  pylon: { looks: 2, frames: 8, draw(g, b, look, frame) {
    const steel = ramp(look ? "#5f7288" : "#4f7a6a");
    groundShadow(g, 17, 76, 8, 2.4);
    g.part((l) => { block(l, 10, 66, 12, 12, 4, ramp("#8b95a5")); });
    g.part((l) => { l.rect(14, 14, 5, 54, steel[1]); l.rect(14, 14, 1, 54, steel[2]); l.rect(18, 14, 1, 54, steel[0]); });
    for (let y = 20; y < 64; y += 5) { stroke(g, 15, y, 17, y + 3, steel[0]); }
    for (let y = 24; y < 66; y += 4) g.rect(19, y, 3, 1, "#c4ccd6");
    g.rect(0, 12, 32, 1, "#2b2b36");
    g.part((l) => { l.rect(4, 13, 25, 3, steel[1]); l.rect(4, 13, 25, 1, steel[2]); for (const x of [6, 11, 21, 26]) ball(l, x + 0.5, 12.5, 2, 2, ["#2b2b36", "#4a4f5a", "#8b919b"]); });
    // a chair goes by, every other one with somebody's scarf on it
    const x = ((frame * 4 + look * 9) % 48) - 8;
    g.rect(x + 3, 13, 1, 10, "#2b2b36");
    g.part((l) => { l.rect(x, 23, 1, 9, "#4a4f5a"); l.rect(x + 7, 23, 1, 9, "#4a4f5a"); l.rect(x, 22, 8, 1, "#4a4f5a"); l.rect(x, 30, 8, 2, "#c0392f"); l.rect(x + 1, 25, 6, 4, "#e0604f"); });
    g.part((l) => { l.rect(11, 46, 10, 7, look ? "#ffcf4d" : "#3d6aa8"); }); word(g, String(look + 7), 16, 47, look ? "#3a2412" : "#ffffff");
    for (const [sx, sy, w] of [[5, 10, 7], [19, 10, 9], [13, 10, 5]]) { g.rect(sx, sy, w, 2, SNOW[2]); }
    for (let i = 9; i < 23; i += 1) g.rect(i, 65 + (hash8(i >> 1, look, 2) & 1), 1, 3, SNOW[i > 19 ? 0 : 2]);
    return g;
  } },

  icefall: { looks: 1, frames: 4, slow: 2, draw(g, b, look, frame) {
    const rock = ["#3f4658", "#56607a", "#6f7b94", "#8c98ae", "#b4bfce"];
    const ice = ["#5f94b8", "#7fb0d0", "#a8d2e8", "#d4eefa", "#ffffff"];
    groundShadow(g, 49, 90, 45, 4);
    const ridge = (x) => Math.round(9 + 9 * Math.abs((x - 48) / 48) ** 1.6 * 2.2 + smooth(x, 3, 9, 5) * 11 + (x > 35 && x < 61 ? 4 : 0));
    const half = (y) => 34 + 11 * Math.min(1, (y - 4) / 60) + smooth(3, y, 7, 8) * 3;
    g.part((l) => { for (let y = 2; y < 92; y += 1) for (let x = 0; x < 96; x += 1) if (y >= ridge(x) && Math.abs(x - 48) < Math.min(45, half(y))) l.px(x, y, rocky(rock, 5, 12, 4, (i, j) => (i < 20 ? 0.25 : i > 74 ? -0.5 : 0) - (j > 80 ? 0.2 : 0))(x, y)); });
    // the fall, frozen in curtains one before the other
    const curtain = (x0, x1, top, low, seed) => g.part((l) => {
      for (let x = x0; x < x1; x += 1) {
        const fold = Math.sin((x - x0) * 0.9 + seed) + Math.sin((x - x0) * 0.37 + seed * 2);
        const end = low + Math.round((hash8(x >> 1, seed, 4) / 255) * 9 - 3);
        for (let y = top + Math.round(Math.abs(fold)); y < end; y += 1) l.px(x, y, toneAt(ice, fold * 0.5 + (hash8(x, y >> 3, seed) / 255 - 0.5) * 0.6 + (y > end - 4 ? 0.4 : 0) - (y - top) * 0.004));
      }
    }, { outline: "#3d6a8c" });
    curtain(27, 69, 21, 70, 3); curtain(23, 40, 34, 82, 5); curtain(54, 73, 30, 80, 8); curtain(35, 61, 27, 86, 1);
    // what's left of the light behind it
    for (let y = 40; y < 74; y += 1) for (let x = 41; x < 55; x += 1) if (((x - 48) / 7) ** 2 + ((y - 57) / 17) ** 2 < 1) g.px(x, y, withAlpha("#5fc4e8", 0.28));
    // the pool in front, and one drop that still falls
    g.part((l) => { ball(l, 48, 85, 32, 6.5, ["#7fb0d0", "#a8d2e8", "#d4eefa"]); }, { outline: "#3d6a8c" });
    for (const [x0, y0, x1, y1] of [[28, 84, 42, 87], [42, 87, 50, 83], [50, 83, 70, 86], [50, 83, 55, 89]]) stroke(g, x0, y0, x1, y1, "#ffffff");
    const y = 40 + ((frame * 13) % 44);
    if (frame < 3) g.rect(63, y, 1, 3, "#ffffff"); else { g.rect(61, 85, 5, 1, "#ffffff"); g.rect(63, 82, 1, 2, "#ffffff"); }
    snowed(g, { depth: 5, seed: 7, to: 34, bare: 20 }); snowed(g, { depth: 3, seed: 9, from: 34, bare: 120 });
    for (const [x, r] of [[9, 8], [86, 9], [22, 6], [74, 6]]) g.part((l) => ball(l, x, 89, r, 3.6, SNOW), { outline: "#8fa6c0" });
    // somebody climbs here: a rope, and the ice axes left at its foot
    for (let k = 0; k < 58; k += 1) g.px(78 + Math.round(Math.sin(k * 0.12) * 1.5), 26 + k, k & 1 ? "#ff9a1a" : "#c8402e");
    g.part((l) => { stroke(l, 80, 86, 85, 78, "#c99355"); l.rect(82, 76, 6, 2, "#aab1ba"); });
    return g;
  } },

  monastery: { looks: 1, frames: [0, 1, 1, 0, 4, 4], draw(g, b, look, frame) {
    const wall = ramp("#d8cdb8");
    const stone = ramp("#9a9aa4");
    const tile = ramp("#7a5548");
    groundShadow(g, 88, 124, 84, 3);
    // the long house where the monks sleep, at the back left
    g.part((l) => { fill(l, 8, 62, 52, 40, plaster(wall, 5)); });
    g.part((l) => { fill(l, 10, 76, 48, 3, WOODEN[1]); for (let x = 12; x < 58; x += 9) l.rect(x, 79, 2, 14, WOODEN[1]); });
    for (let x = 14; x < 56; x += 9) glass(g, x, 66, 5, 7, x % 2 ? "#ffd873" : "#5f6a7a", "#4a2e1a", false);
    for (let x = 16; x < 56; x += 9) { g.rect(x, 82, 5, 9, "#4a3a34"); if (x % 2) g.rect(x + 1, 83, 3, 5, "#ffd873"); }
    g.part((l) => area(l, [[3, 65], [12, 46], [58, 46], [66, 65]], snowRoof(tile, 3, 46, 65, 0.72)));
    g.part((l) => { fill(l, 22, 40, 6, 12, masonry(tile, 2, 4, 3)); l.rect(21, 38, 8, 3, SNOW[2]); });
    // the bell tower at the right
    g.part((l) => { fill(l, 137, 36, 26, 66, masonry(ramp("#bdb2a0"), 8, 8, 5)); });
    tint(g, 156, 36, 8, 66, INK, 0.2);
    for (const y of [44, 66]) { g.part((l) => { ball(l, 150, y + 5, 6, 5, ["#2b2333", "#2b2333", "#2b2333"]); l.rect(144, y + 5, 12, 9, "#2b2333"); }); g.part((l) => l.rect(149, y + 2, 2, 12, "#c9bda8")); }
    const swing = [0, 1, 1, 0, -1, -1][frame];
    for (const x of [146, 153]) g.part((l) => { ball(l, x + 0.5 + swing, 50, 2.2, 2.6, ["#a8791a", "#e8b83a", "#fff1a8"]); });
    g.part((l) => { l.rect(135, 60, 30, 3, "#d8cdb8"); });
    g.part((l) => { area(l, [[132, 38], [150, 12], [168, 38]], snowRoof(tile, 7, 12, 38, 0.6)); });
    g.part((l) => { l.rect(149, 3, 2, 11, "#e8b83a"); l.rect(146, 6, 8, 2, "#e8b83a"); });
    // the church in the middle: three domes on their drums
    g.part((l) => { fill(l, 68, 58, 62, 46, (x, y) => (Math.floor(y / 5) % 3 === 0 ? masonry(ramp("#b0705a"), 4, 6, 5) : masonry(ramp("#dcd0b8"), 6, 9, 5))(x, y)); });
    tint(g, 118, 58, 13, 46, INK, 0.18);
    const cupola = (cx, top, r, tall) => {
      g.part((l) => round(l, cx, top + r, top + r + tall, r * 0.8, r * 0.8, wall, (x, y) => (Math.floor(y / 4) % 3 === 0 ? "#b0705a" : "#e4d9c2")));
      for (const d of [-0.5, 0, 0.5]) g.part((l) => { const w = r > 9 ? 3 : 2; l.rect(Math.round(cx + d * r - w / 2), top + r + 3, w, tall - 5, "#3a4a6a"); });
      g.part((l) => { dome(l, cx, top + r + 1, r, r + 1, ["#7a8796", "#9aa9b8", "#c4d0dc"]); l.rect(Math.round(cx - r), Math.round(top + r), Math.round(r * 2), 2, "#6b7887"); });
      for (let x = Math.round(cx - r * 0.8); x < cx + r * 0.62; x += 1) { const y = Math.round(top + r + 1 - Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / r) ** 2)) * (r + 1)) + 1; g.rect(x, y, 1, 3 + (hash8(x >> 1, cx, 2) & 3), SNOW[x > cx + r * 0.3 ? 0 : 2]); }
      g.part((l) => { l.rect(cx - 1, top - 7, 2, 8, "#e8b83a"); l.rect(cx - 3, top - 5, 6, 2, "#e8b83a"); });
    };
    g.part((l) => area(l, [[64, 62], [74, 48], [124, 48], [134, 62]], snowRoof(tile, 11, 48, 62, 0.8)));
    cupola(77, 33, 8, 9); cupola(121, 33, 8, 9); cupola(99, 14, 14, 15);
    g.part((l) => { area(l, [[84, 104], [84, 70], [99, 56], [114, 70], [114, 104]], (x, y) => (Math.floor(y / 5) % 3 === 0 ? "#b0705a" : "#e4d9c2")); });
    g.part((l) => { for (let k = 0; k < 4; k += 1) { stroke(l, 81, 71 + k, 99, 53 + k, SNOW[k < 2 ? 2 : k === 2 ? 1 : 0]); stroke(l, 117, 71 + k, 99, 53 + k, SNOW[k < 1 ? 2 : k < 3 ? 1 : 0]); } });
    g.part((l) => ball(l, 99, 74, 5, 5, ["#c8402e", "#ffcf4d", "#ffe9a8"])); g.rect(99, 69, 1, 10, "#4a3a34"); g.rect(94, 74, 10, 1, "#4a3a34");
    gate(g, 93, 85, 12, 20, ramp("#6b4226"));
    for (const x of [73, 121]) { g.part((l) => { ball(l, x + 2, 76, 2.5, 3, ["#ffd873", "#ffd873", "#fff1a8"]); l.rect(x, 76, 5, 10, "#ffd873"); }); }
    // the wall around it all, and the gate you'd knock at
    g.part((l) => { fill(l, 6, 100, 164, 25, masonry(stone, 3, 9, 5)); });
    g.part((l) => { fill(l, 5, 95, 166, 7, SNOW[1]); l.rect(5, 95, 166, 2, SNOW[2]); l.rect(5, 101, 166, 1, SNOW[0]); });
    g.part((l) => { fill(l, 72, 86, 36, 40, masonry(ramp("#b0a898"), 5, 8, 5)); });
    g.part((l) => { area(l, [[66, 90], [90, 74], [114, 90]], snowRoof(tile, 15, 74, 90, 0.8)); });
    g.part((l) => { ball(l, 90, 107, 11, 10, ["#8a8494", "#c4bcae", "#ddd5c6"]); l.rect(79, 107, 22, 19, "#c4bcae"); });
    gate(g, 82, 99, 16, 27, ramp("#7a4a2a"));
    for (const x of [90]) g.rect(x, 100, 1, 26, "#3a2418");
    for (const y of [108, 116]) g.rect(82, y, 16, 1, "#3a3f4a");
    g.part((l) => { l.rect(88, 91, 4, 5, "#ffcf4d"); }); 
    for (const x of [67, 111]) { g.part((l) => { l.rect(x, 104, 3, 5, b.glow); l.rect(x - 1, 103, 5, 1, "#3a3f4a"); }); halo(g, x + 1.5, 106, 7, b.glow, 0.2); }
    g.part((l) => { l.rect(118, 111, 14, 3, WOODEN[2]); l.rect(120, 114, 2, 6, WOODEN[1]); l.rect(128, 114, 2, 6, WOODEN[1]); });
    snowed(g, { depth: 2, seed: 4, from: 104, bare: 110 });
    flat(g, (l) => { for (const [x, r] of [[12, 9], [40, 12], [62, 6], [130, 14], [160, 10]]) ball(l, x, 126, r, 2.6, SNOW); }, { outline: false });
    prints(g, [[86, 125], [92, 126], [88, 127]], "#5f7a9a", 0.5);
    return g;
  } },

  snowman: { looks: 5, draw(g, b, look) {
    const hue = ["#c0392f", "#3d6aa8", "#4a7a5a", "#8a5ab0", "#e0862a"][look];
    groundShadow(g, 8.5, 21.5, 6, 1.8, 0.2);
    const lean = look === 3 ? 1 : 0;
    g.part((l) => ball(l, 8, 17.5, 5.6, 4.8, SNOW), { outline: "#4a5a74" });
    g.part((l) => ball(l, 8 + lean, 9.5, 4.2, 4, SNOW), { outline: "#4a5a74" });
    if (look === 1 || look === 4) g.part((l) => { l.rect(3 + lean, 5, 10, 2, hue); ball(l, 8, 4.5, 3.8, 3.4, ramp(hue)); l.rect(7, 0, 2, 2, "#ffffff"); });
    else if (look === 2) g.part((l) => { l.rect(4, 3, 8, 3, "#8b919b"); l.rect(4, 3, 8, 1, "#c4cad2"); l.rect(11, 1, 3, 1, "#8b919b"); });
    else g.part((l) => { l.rect(3 + lean, 5, 10, 1, "#2f333d"); l.rect(5 + lean, 1, 6, 5, "#2f333d"); l.rect(5 + lean, 4, 6, 1, hue); });
    g.rect(6 + lean, 8, 1, 1, OUTLINE); g.rect(9 + lean, 8, 1, 1, OUTLINE); g.rect(7 + lean, 10, 3, 1, "#ff9a1a");
    g.rect(4 + lean, 13, 8, 1, hue); g.rect(10 + lean, 14, 2, 3, hue);
    g.px(8, 16, OUTLINE); g.px(8, 19, OUTLINE);
    stroke(g, 3, 16, 0, 12, "#6e5640"); stroke(g, 13, 16, 15, look & 1 ? 11 : 18, "#6e5640");
    return g;
  } },

  igloo: { looks: 2, draw(g, b, look) {
    const ice = ["#8fb4d0", "#dcebf6", "#ffffff"];
    groundShadow(g, 26, 29, 20, 2.4, 0.22);
    g.part((l) => { for (let y = 3; y < 30; y += 1) for (let x = 4; x < 38; x += 1) {
      const [dx, dy] = [(x + 0.5 - 20.5) / 17, Math.min(0, y - 25) / 22];
      if (dx * dx + dy * dy > 1) continue;
      const row = Math.floor(y / 5);
      const seam = y % 5 === 4 || Math.floor((x + (row & 1 ? 4 : 0) + Math.round(dx * dy * -6)) % 8) === 0;
      l.px(x, y, seam ? "#a8c8e0" : dx > 0.5 ? ice[0] : -dx * 0.6 - dy * 0.7 > 0.5 ? ice[2] : ice[1]);
    } }, { outline: "#4a6684" });
    // the way in
    g.part((l) => { ball(l, 36, 22, 9, 9, ice); l.rect(27, 22, 18, 8, ice[1]); l.rect(42, 22, 3, 8, ice[0]); }, { outline: "#4a6684" });
    g.part((l) => { ball(l, 36, 24, 5.4, 6, ["#1d2a44", "#1d2a44", "#1d2a44"]); l.rect(31, 24, 11, 6, "#1d2a44"); }, { outline: "#4a6684" });
    g.rect(33, 25, 7, 5, look ? "#8a4a2a" : "#a8622e"); g.rect(34, 26, 5, 4, "#ffb54d"); g.rect(35, 27, 3, 3, "#fff1a8"); halo(g, 36, 26, 9, "#ffb54d", 0.16);
    if (look) { g.part((l) => { l.rect(7, 13, 1, 17, WOODEN[1]); l.rect(15, 12, 1, 18, WOODEN[1]); l.rect(6, 14, 11, 1, WOODEN[2]); for (const x of [8, 11, 14]) { l.rect(x, 15, 2, 5, "#e08a6a"); l.rect(x, 19, 2, 2, "#c0563a"); } }); }
    else g.part((l) => { stroke(l, 6, 30, 11, 8, WOODEN[1]); stroke(l, 9, 30, 14, 9, "#c0392f"); });
    g.part((l) => { l.rect(20, 1, 1, 5, "#6e5640"); area(l, [[21, 1], [28, 3], [21, 5]], look ? "#3d6aa8" : "#c0392f"); });
    flat(g, (l) => { ball(l, 5, 30, 5, 1.6, SNOW); ball(l, 24, 31, 6, 1.4, SNOW); }, { outline: false });
    return g;
  } },

  observatory: { looks: 1, frames: [0, 1, 0, 0], slow: 4, draw(g, b, look, frame) {
    const stone = ramp("#a4adba");
    const metal = ramp("#7f93a8");
    groundShadow(g, 41, 85, 34, 3);
    g.part((l) => { round(l, 40, 46, 86, 27, 28.5, stone, masonry(stone, 6, 9, 5)); });
    g.part((l) => { round(l, 40, 42, 48, 30, 30, ramp("#c4ccd6")); });
    // the dome, open towards one star
    g.part((l) => dome(l, 40, 44, 29, 35, metal));
    for (const d of [-0.75, -0.45, 0.72, 0.9]) for (let y = 10; y < 41; y += 1) { const w = Math.sqrt(Math.max(0, 1 - ((y - 42) / 33) ** 2)) * 29; g.px(Math.round(40 + d * w), y, metal[0]); }
    g.part((l) => { round(l, 40, 42, 46, 30, 30, ramp("#5f7288")); });
    g.part((l) => { area(l, [[38, 40], [41, 9], [53, 13], [58, 40]], "#141a30"); });
    for (const [x, y] of [[44, 14], [49, 20], [46, 27], [52, 31], [43, 33]]) g.px(x, y, (x + frame) % 3 ? "#ffffff" : "#8fb4ff");
    g.part((l) => { area(l, [[40, 38], [56, 5], [63, 9], [52, 40]], "#e8ecf2"); area(l, [[49, 38], [61, 8], [63, 9], [52, 40]], "#9aa9b8"); });
    g.part((l) => { stroke(l, 54, 4, 64, 9, "#3d4a60", 3); }); g.rect(57, 4, 4, 1, "#8fe3ff");
    g.part((l) => { l.rect(43, 28, 9, 3, "#e8b83a"); });
    snowed(g, { depth: 4, seed: 5, to: 34, bare: 10, x1: 37 }); snowed(g, { depth: 3, seed: 8, to: 34, bare: 30, x0: 59 });
    for (let x = 11; x < 70; x += 1) g.rect(x, 43, 1, 1 + (hash8(x >> 1, 4, 4) & 1), SNOW[2]);
    // the door, steps, the lit window of who's awake at night
    g.part((l) => { area(l, [[27, 62], [36, 54], [45, 62]], SNOW[1]); }); gate(g, 31, 62, 10, 23, ramp("#3d6aa8"));
    g.part((l) => { l.rect(27, 83, 18, 3, "#c4ccd6"); l.rect(27, 83, 18, 1, "#ffffff"); });
    glass(g, 52, 58, 7, 9, "#ffd873", "#4a5a74"); glass(g, 18, 58, 6, 9, "#5f7288", "#4a5a74");
    halo(g, 55, 62, 10, b.glow, 0.18);
    g.part((l) => { tube(l, 63, 76, 2, 10, IRON); ball(l, 64, 75, 4, 2.4, ["#a8791a", "#e8b83a", "#fff1a8"]); });
    flat(g, (l) => { for (const [x, r] of [[9, 7], [22, 5], [56, 8], [72, 6]]) ball(l, x, 86, r, 2, SNOW); }, { outline: false });
    prints(g, [[34, 87], [37, 86]], "#5f7a9a", 0.5);
    return g;
  } },
});

// ---------------------------------------------------------------- the desert

const SANDSTONE = ramp("#d9ae6a");
// A pyramid with two faces to us: lit from the left. The front corner stands at `edge`.
function pyramid(g, { apex, left, right, edge, base, course, tones, seed, worn = 1, cap = null, capAt = 0, deep = 1 }) {
  const [ax, ay] = apex;
  const height = base - ay;
  const at = (k, x) => Math.round(ax + (x - ax) * k);
  g.part((l) => {
    for (let y = ay; y < base; y += 1) {
      const row = Math.floor((base - 1 - y) / course);
      const k0 = Math.min(1, (base - row * course - ay) / height); // every course as wide as its lowest line: steps
      const chip = (side) => (hash8(row, side, seed) > 200 ? worn + 1 : hash8(row, side + 4, seed) > 90 ? worn : 0);
      const smoothCap = cap && y < capAt;
      const k = smoothCap ? (y - ay + 1) / height : k0;
      const [x0, xe, x1] = [at(k, left) + (smoothCap ? 0 : chip(1)), at(k, edge), at(k, right) - (smoothCap ? 0 : chip(2))];
      // the two ends of the base lie further back
      for (let x = x0; x < x1; x += 1) {
        const lit = x < xe;
        const back = lit ? ((xe - x) / Math.max(1, edge - left)) * 6 * deep : ((x - xe) / Math.max(1, right - edge)) * 8 * deep;
        if (y > base - 1 - back) continue;
        const [dk, md, lt] = smoothCap ? cap : tones;
        const inRow = (base - 1 - y) % course;
        const wide = 9 + (hash8(row, 9, seed) % 4);
        const n = hash8(Math.floor((x + (row & 1 ? wide >> 1 : 0)) / wide), row, seed);
        const joint = !smoothCap && (x + (row & 1 ? wide >> 1 : 0)) % wide === 0;
        const body = lit ? (n > 215 ? lt : n < 40 ? mix(md, dk, 0.25) : mix(md, lt, n > 130 ? 0.35 : 0.12)) : n > 215 ? mix(dk, md, 0.55) : n < 40 ? mix(dk, INK, 0.16) : mix(dk, md, n > 130 ? 0.28 : 0.1);
        l.px(x, y, smoothCap ? (lit ? (x === xe - 1 ? "#ffffff" : lt) : md) : inRow === 0 ? mix(body, INK, 0.3) : joint ? mix(body, INK, 0.18) : inRow === course - 1 ? mix(body, "#fff4d0", lit ? 0.42 : 0.14) : body);
      }
    }
  });
}
const drift = (g, spots, color = "#e1c07d") => flat(g, (l) => { for (const [x, y, rx, ry] of spots) ball(l, x, y, rx, ry, [mix(color, INK, 0.12), color, mix(color, "#ffffff", 0.35)]); }, { outline: false });
const glyphs = (g, x, y, w, h, color, seed) => {
  for (let j = y; j + 3 <= y + h; j += 5) for (let i = x; i + 3 <= x + w; i += 5) {
    const n = hash8(i, j, seed) % 6;
    if (n === 0) { g.rect(i, j, 3, 1, color); g.rect(i + 1, j, 1, 3, color); }
    else if (n === 1) { g.rect(i, j, 1, 3, color); g.rect(i + 1, j + 2, 2, 1, color); }
    else if (n === 2) { g.rect(i, j + 1, 3, 1, color); g.px(i + 1, j, color); g.px(i + 1, j + 2, color); }
    else if (n === 3) { g.rect(i, j, 3, 1, color); g.rect(i, j + 2, 3, 1, color); }
    else if (n === 4) { g.px(i, j, color); g.px(i + 1, j + 1, color); g.px(i + 2, j, color); g.rect(i + 1, j + 2, 1, 1, color); }
    else { g.rect(i + 1, j, 1, 3, color); g.px(i, j + 2, color); g.px(i + 2, j + 2, color); }
  }
};

Object.assign(SIGHT_ART, {
  pyramid: { looks: 1, frames: 4, draw(g, b, look, frame) {
    area(g, [[150, 148], [246, 141], [255, 144], [255, 151], [200, 151]], withAlpha(INK, 0.24));
    pyramid(g, { apex: [124, 4], left: 8, right: 248, edge: 158, base: 150, course: 6, tones: ramp("#d9ae6a", 0.42, 0.34), seed: 5, worn: 2, cap: ["#c8b48a", "#cdbb98", "#f8ecd0"], capAt: 36 });
    // the last of the white casing hangs in rags under the top; the point is gold
    g.part((l) => { area(l, [[124, 4], [118, 13], [127, 13]], "#ffcf4d"); area(l, [[124, 4], [127, 13], [131, 12]], "#b5782a"); });
    for (let i = 0; i < 12; i += 1) { const x = 100 + i * 5; const y = 36 + (hash8(i, 2, 7) % 9); if (x > 96 && x < 150) g.rect(x, 36, 4, y - 34, x < 132 ? "#f1e2c0" : "#b8a684"); }
    // the way in: a porch of huge slabs, up a few steps
    g.part((l) => { area(l, [[62, 146], [66, 104], [104, 104], [108, 148]], masonry(ramp("#cfa25e"), 3, 12, 6)); });
    g.part((l) => { area(l, [[68, 106], [85, 94], [102, 106]], "#e8c88c"); l.rect(66, 104, 38, 4, "#e8c88c"); l.rect(66, 107, 38, 1, "#a87c44"); });
    g.part((l) => { l.rect(76, 114, 18, 32, "#1d1420"); l.rect(74, 112, 22, 3, "#e8c88c"); });
    glyphs(g, 69, 112, 5, 30, "#9a6e3a", 3); glyphs(g, 97, 112, 5, 30, "#9a6e3a", 6); 
    g.part((l) => { ball(l, 85, 101, 3, 2.4, ["#b5782a", "#ffcf4d", "#fff1a8"]); area(l, [[72, 99], [82, 101], [82, 103], [74, 103]], "#3d8fa0"); area(l, [[98, 99], [88, 101], [88, 103], [96, 103]], "#3d8fa0"); });
    for (let k = 0; k < 4; k += 1) g.part((l) => { l.rect(72 - k * 3, 138 + k * 3, 26 + k * 6, 3, ["#b98c50", "#cfa25e", "#dcb474", "#ecd09a"][k]); l.rect(72 - k * 3, 138 + k * 3, 26 + k * 6, 1, "#f3dcae"); });
    for (let y = 116; y < 138; y += 1) g.rect(78, y, 14, 1, withAlpha("#ff9a3a", Math.max(0, (y - 118) / 70)));
    for (const x of [64, 106]) { g.part((l) => { l.rect(x - 2, 134, 4, 13, "#a87c44"); l.rect(x - 4, 131, 8, 4, "#e8c88c"); }); flame(g, x, 130, frame + (x & 3), 1); }
    // stones that rolled down, a rope down from a hole that shouldn't be there, somebody's camp
    g.part((l) => { area(l, [[196, 102], [204, 98], [210, 106], [203, 113], [197, 110]], "#1d1420"); }); for (let y = 111; y < 142; y += 1) g.px(203 + Math.round(Math.sin(y * 0.3)), y, "#e8d2a0");
    for (const [x, y, w] of [[176, 139, 11], [190, 142, 8], [31, 139, 9]]) g.part((l) => block(l, x, y, w, 8, 3, x > 158 ? ramp("#b98c50") : SANDSTONE));
    g.part((l) => { area(l, [[210, 147], [219, 133], [229, 146]], "#f1d8a4"); area(l, [[219, 133], [229, 146], [223, 147]], "#c8663a"); });
    drift(g, [[20, 145, 14, 3], [46, 148, 16, 3], [130, 149, 18, 2.4], [240, 143, 12, 3], [166, 149, 12, 2.4]]);
    prints(g, [[82, 151], [85, 150]], "#7a4a26", 0.6);
    return g;
  } },

  smallpyramid: { looks: 4, draw(g, b, look) {
    const tones = ramp(["#d3a662", "#c99a58", "#dcb474", "#c08c56"][look], 0.42, 0.34);
    area(g, [[52, 62], [92, 57], [96, 60], [94, 63]], withAlpha(INK, 0.24));
    if (look === 2) { // steep, the kind they built further south, with a chapel before it
      pyramid(g, { apex: [48, 1], left: 11, right: 86, edge: 60, base: 62, course: 4, tones, seed: 9, worn: 0, deep: 0.6 });
      g.part((l) => { l.rect(5, 48, 20, 13, tones[1]); l.rect(4, 45, 22, 4, tones[2]); l.rect(12, 51, 7, 10, "#1d1420"); });
      g.part((l) => { block(l, 76, 50, 15, 11, 4, ramp("#b98c50")); });
      glyphs(g, 30, 42, 14, 12, "#a87c44", 4);
    } else if (look === 3) { // fallen in
      pyramid(g, { apex: [46, 4], left: 5, right: 93, edge: 58, base: 62, course: 5, tones, seed: 21, worn: 3, deep: 0.6 });
      const g2 = g; for (let y = 0; y < 24; y += 1) for (let x = 0; x < 96; x += 1) if (y < 17 + ((hash8(x >> 2, 1, 3) % 7)) ) g2.data[y * 96 + x] = 0;
      g.part((l) => { for (const [x, y] of [[33, 21], [41, 18], [50, 20], [57, 23]]) block(l, x, y, 9, 7, 3, x < 50 ? SANDSTONE : ramp("#a87c44")); });
      rubble(g, [[14, 55, 4], [24, 58, 5], [77, 57, 5]], "#c99a58", 7);
      g.part((l) => { l.rect(40, 34, 10, 9, "#1d1420"); stroke(l, 38, 44, 52, 33, tones[2], 2); });
    } else {
      pyramid(g, { apex: [look ? 44 : 48, look ? 9 : 6], left: 5, right: 91, edge: look ? 54 : 62, base: 62, course: look ? 9 : 5, tones, seed: 3 + look, worn: 1, deep: look ? 0.1 : 0.6 });
      g.part((l) => { l.rect(33, 47, 12, 14, tones[1]); l.rect(31, 45, 16, 3, tones[2]); l.rect(36, 50, 6, 11, "#1d1420"); });
      if (!look) g.part((l) => { ball(l, 39, 42, 2, 2, ["#b5782a", "#ffcf4d", "#fff1a8"]); });
    }
    drift(g, [[12, 60, 10, 2], [30, 62, 12, 1.6], [84, 59, 9, 2.4], [62, 62, 10, 1.6]]);
    return g;
  } },

  sphinx: { looks: 1, draw(g, b) {
    const s5 = ramp5("#d0a058");
    const st = ramp("#d0a058", 0.36, 0.34);
    area(g, [[70, 78], [122, 74], [127, 77], [120, 79]], withAlpha(INK, 0.24));
    const bands = (tones, seed) => (x, y) => (Math.floor((y + Math.sin(x * 0.08) * 1.6) / 3) % 3 === 0 ? mix(tones[1], tones[0], 0.24) : hash8(x >> 1, y, seed) > 236 ? tones[0] : tones[1]);
    // the back, the haunch and a hind foot
    g.part((l) => { area(l, [[46, 76], [46, 46], [56, 38], [76, 36], [94, 34], [108, 39], [117, 50], [120, 64], [119, 76]], bands(st, 5)); });
    shadow(g, [[112, 42], [117, 50], [120, 64], [119, 76], [110, 76]], 0.2);
    g.part((l) => { area(l, [[82, 72], [80, 60], [84, 50], [93, 44], [104, 45], [112, 54], [114, 66], [112, 74]], bands(st, 6)); });
    shadow(g, [[84, 74], [88, 62], [108, 60], [114, 66], [112, 74]], 0.16);
    stroke(g, 85, 51, 93, 46, st[2], 2);
    g.part((l) => { l.rect(74, 70, 34, 7, st[1]); l.rect(74, 70, 34, 2, st[2]); ball(l, 75, 73.5, 4, 4, st); l.rect(74, 76, 34, 1, st[0]); for (const k of [73, 76]) l.rect(k, 73, 1, 4, st[0]); });
    shadow(g, [[50, 60], [80, 60], [76, 70], [72, 78], [50, 78]], 0.3);
    // the tail comes round and lies on the foot
    g.part((l) => { for (let i = 0; i < 40; i += 1) { const a = i / 39; l.rect(Math.round(120 - a * a * 22), Math.round(56 + Math.sin(a * 2.2) * 15), 3, 3, i % 9 === 0 ? st[0] : st[2]); } ball(l, 98, 68, 3.4, 2.6, ramp("#a87c44")); });
    // chest and paws
    g.part((l) => { area(l, [[36, 76], [36, 48], [44, 42], [60, 44], [64, 76]], bands(st, 9)); });
    for (const [x, y] of [[8, 68], [4, 72]]) g.part((l) => { l.rect(x + 3, y - 2, 50, 8, st[1]); l.rect(x + 3, y - 2, 50, 2, st[2]); ball(l, x + 4, y + 2, 4.4, 4.4, st); l.rect(x + 2, y + 5, 52, 1, st[0]); for (const k of [1, 4]) l.rect(x + k, y + 3, 1, 3, st[0]); });
    // the head, asleep: a cloth over the hair, blue and gold once
    g.part((l) => { area(l, [[30, 50], [26, 32], [30, 14], [38, 7], [52, 7], [60, 14], [64, 32], [62, 52]], (x, y) => (Math.floor((y + Math.abs(x - 45) * 0.35) / 3) & 1 ? "#4f8f9a" : "#d9b45a")); });
    shadow(g, [[54, 9], [60, 14], [64, 32], [62, 52], [56, 52]], 0.24);
    g.part((l) => { area(l, [[34, 18], [38, 14], [52, 14], [56, 18], [55, 34], [50, 41], [40, 41], [35, 34]], (x, y) => toneAt(s5, 0.35 - (x - 36) * 0.055 + (hash8(x, y >> 1, 3) > 236 ? -0.5 : 0))); });
    g.part((l) => { l.rect(33, 13, 24, 3, "#ffcf4d"); l.rect(33, 13, 24, 1, "#fff1a8"); area(l, [[43, 13], [45, 6], [48, 13]], "#d8903a"); });
    for (const x of [38, 48]) { g.rect(x, 24, 5, 1, OUTLINE); g.px(x - 1, 23, OUTLINE); g.px(x + 5, 23, OUTLINE); g.rect(x, 25, 5, 1, s5[1]); g.rect(x, 20, 5, 1, "#3d6f7a"); }
    g.rect(44, 24, 2, 5, s5[3]); g.rect(46, 25, 1, 5, s5[1]); g.rect(43, 30, 5, 1, s5[0]); g.rect(41, 34, 9, 1, s5[0]); g.rect(42, 35, 7, 1, s5[3]);
    g.part((l) => { l.rect(43, 41, 5, 8, st[1]); for (let y = 42; y < 49; y += 2) l.rect(43, y, 5, 1, st[0]); });
    // a crack, a bird on the crown, and what people bring
    for (const [x0, y0, x1, y1] of [[80, 37, 77, 46], [77, 46, 82, 53], [52, 15, 54, 21]]) stroke(g, x0, y0, x1, y1, s5[0]);
    g.part((l) => crow(l, 49, 3, true));
    g.part((l) => { block(l, 17, 60, 13, 10, 3, ramp("#b98c50")); }); g.part((l) => { l.rect(20, 56, 3, 4, "#c97f4e"); ball(l, 26, 59, 2.4, 1.8, ["#8a5a3a", "#e08a2a", "#ffcf4d"]); });
    drift(g, [[70, 77, 14, 2.4], [116, 76, 10, 3], [40, 78, 12, 1.8], [8, 78, 8, 1.4]]);
    return g;
  } },

  obelisk: { looks: 4, draw(g, b, look) {
    const st = ramp(["#d3a662", "#b98a6a", "#dcb880", "#8a7a78"][look], 0.4, 0.34);
    groundShadow(g, 18, 76, 11, 2.6);
    g.part((l) => { block(l, 8, 66, 16, 12, 4, st); }); g.part((l) => { block(l, 10, 61, 12, 8, 3, st); });
    const top = look === 1 ? 30 : 9;
    const side = (y) => 3 + ((y - 9) / 54) * 2.4;
    const off = look === 2 ? (y) => (62 - y) * 0.05 : () => 0;
    g.part((l) => { for (let y = top; y < 63; y += 1) { const [r, o] = [side(y), off(y)]; for (let x = Math.round(16 + o - r); x < Math.round(16 + o + r); x += 1) l.px(x, y, x < 15 + o ? st[2] : x > 17 + o ? st[0] : st[1]); } if (look !== 1) for (let y = 2; y < 9; y += 1) for (let x = Math.round(16 + off(y) - (y - 2) * 0.45 - 0.5); x < Math.round(16 + off(y) + (y - 2) * 0.45 + 0.5); x += 1) l.px(x, y, look === 3 ? st[x < 16 ? 2 : 0] : x < 16 + off(y) ? "#ffe07a" : "#c98a2a"); });
    for (let y = top + 6; y < 58; y += 5) { const o = Math.round(off(y)); const n = hash8(y, look, 3) % 4; g.rect(15 + o, y, 3, 1, st[0]); if (n) g.rect(15 + o + (n & 1), y + 1, 1, 2, st[0]); if (n === 2) g.rect(15 + o, y + 2, 3, 1, st[0]); }
    if (look === 1) { g.part((l) => { area(l, [[12, 32], [14, 27], [17, 30], [20, 28], [20, 33], [12, 34]], st[1]); }); g.part((l) => { area(l, [[7, 74], [9, 69], [21, 71], [25, 75], [23, 78], [9, 78]], (x, y) => (y < 72 ? st[2] : y > 75 ? st[0] : st[1])); }); }
    else g.rect(12, 71, 8, 1, st[0]);
    drift(g, [[6, 78, 5, 1.6], [25, 78, 5, 1.6]]);
    return g;
  } },

  tomb: { looks: 4, frames: (place, look) => (look === 2 ? 1 : 4), draw(g, b, look, frame) {
    const st = ramp(["#d9b478", "#c8965a", "#e0c290", "#cfa268"][look], 0.38, 0.34);
    area(g, [[48, 46], [61, 43], [64, 46]], withAlpha(INK, 0.24));
    const slope = (y, y0) => ((46 - y) / (46 - y0)) * 5;
    if (look === 1) { // cut into its own rock
      g.part((l) => { for (let x = 3; x < 61; x += 1) { const top = Math.round(7 + 10 * Math.abs((x - 30) / 30) ** 2.4 + smooth(x, 5, 6, 3) * 6); for (let y = top; y < 46; y += 1) l.px(x, y, rocky(ramp5("#c08a50"), 4, 8, 4, (i) => (i < 14 ? 0.3 : i > 50 ? -0.5 : 0))(x, y)); } });
      g.part((l) => { area(l, [[13, 24], [32, 14], [51, 24]], st[2]); l.rect(13, 23, 38, 4, st[1]); });
      g.part((l) => { l.rect(16, 27, 32, 19, st[0]); });
      for (const x of [16, 24, 36, 44]) g.part((l) => { tube(l, x, 27, 4, 19, st); l.rect(x - 1, 26, 6, 2, st[2]); });
      g.part((l) => { l.rect(28, 30, 8, 16, "#1d1420"); });
      g.part((l) => ball(l, 32, 21, 2.6, 2, ["#b5782a", "#ffcf4d", "#fff1a8"]));
    } else if (look === 2) { // a holy man's: white, with a dome
      g.part((l) => { fill(l, 5, 24, 54, 22, plaster(ramp("#efe0c0"), 4)); l.rect(4, 22, 56, 3, "#fff4dc"); for (let x = 5; x < 59; x += 6) l.rect(x, 19, 4, 3, "#f3e6c8"); });
      tint(g, 48, 22, 13, 26, INK, 0.16);
      g.part((l) => { dome(l, 32, 21, 15, 16, ["#b8a888", "#efe0c0", "#fffaf0"]); l.rect(16, 20, 32, 3, "#3d8fa0"); }); g.part((l) => { l.rect(31, 2, 2, 5, "#ffcf4d"); ball(l, 32, 3, 1.6, 1.6, ["#b5782a", "#ffcf4d", "#fff1a8"]); });
      for (let x = 17; x < 47; x += 4) g.px(x, 21, "#9fe0dc");
      gate(g, 26, 28, 12, 18, ramp("#2d6f7e"));
      for (const x of [12, 47]) { g.part((l) => { ball(l, x + 2.5, 31, 2.5, 3, ["#4a3020", "#4a3020", "#4a3020"]); l.rect(x, 31, 5, 7, "#4a3020"); }); }
      g.part((l) => { for (const [x, c] of [[8, "#b5482f"], [11, "#3d6f7e"], [14, "#e8b83a"]]) l.rect(x, 40, 2, 6, c); });
    } else {
      g.part((l) => { for (let y = 14; y < 46; y += 1) { const o = slope(y, 14); for (let x = Math.round(3 + o); x < Math.round(61 - o); x += 1) l.px(x, y, masonry(st, 5 + look, 10, 5)(x, y)); } });
      shadow(g, [[52, 14], [56, 14], [61, 46], [51, 46]], 0.24);
      g.part((l) => { l.rect(6, 10, 52, 5, st[2]); l.rect(6, 14, 52, 1, st[0]); });
      // a painted band, the colours almost gone
      for (let x = 10; x < 54; x += 4) { const c = ["#3d8fa0", "#b5482f", "#e8b83a"][(x >> 2) % 3]; g.rect(x, 18, 3, 2, c); }
      glyphs(g, 11, 24, 12, 18, st[0], 4 + look); glyphs(g, 42, 24, 12, 18, st[0], 9 + look);
      g.part((l) => { area(l, [[24, 46], [26, 22], [38, 22], [40, 46]], st[1]); l.rect(23, 20, 18, 4, st[2]); });
      g.part((l) => { area(l, [[27, 46], [28, 26], [36, 26], [37, 46]], "#1d1420"); });
      if (look === 3) g.part((l) => { area(l, [[33, 46], [34, 27], [39, 28], [39, 46]], ramp("#a87c44")[1]); }); // pushed aside
      g.part((l) => { l.rect(28, 20, 8, 2, "#ffcf4d"); });
    }
    if (look !== 2) { for (const x of [22, 42]) { g.part((l) => { l.rect(x - 1, 38, 2, 8, "#7a4a26"); }); flame(g, x, 37, frame + x, 0.8); } }
    drift(g, [[8, 46, 8, 1.8], [54, 46, 8, 1.8], [24, 47, 6, 1.2]]);
    return g;
  } },

  tent: { looks: 5, frames: (place, look) => (look === 1 ? 1 : 2), slow: 3, draw(g, b, look, frame) {
    const [cloth, band] = [["#b5482f", "#f1d8a4"], ["#3a3038", "#8a6a4a"], ["#3d8fa0", "#f1d8a4"], ["#f1e2c0", "#c8663a"], ["#7a4a8a", "#f1c25a"]][look];
    const c = ramp(cloth);
    groundShadow(g, 25, 37, 21, 2.6);
    if (look === 1) { // the long black one, woven of goat's hair
      g.part((l) => { area(l, [[4, 38], [6, 24], [13, 15], [22, 18], [27, 12], [35, 17], [41, 15], [44, 26], [44, 38]], (x, y) => (y % 6 === 0 ? band : x % 9 === 0 ? c[2] : c[1])); });
      g.part((l) => { area(l, [[14, 38], [16, 25], [34, 25], [36, 38]], "#1d1420"); });
      for (const x of [13, 27, 40]) g.part((l) => l.rect(x, x === 27 ? 8 : 11, 1, 6, "#8a5a30"));
      g.rect(17, 33, 16, 5, "#b5482f"); for (let x = 18; x < 33; x += 3) g.rect(x, 34, 1, 3, "#f1c25a");
    } else {
      const tall = look === 3 ? 5 : 3;
      g.part((l) => { l.rect(24, 0, 1, tall + 5, "#8a5a30"); });
      g.part((l) => { area(l, [[24, tall], [25, tall], [35, 13], [44, 22], [5, 22], [14, 13]], (x) => ((Math.floor(((x - 24.5) / Math.max(4, 20)) * 6 + 30)) & 1 ? band : c[1])); });
      shadow(g, [[25, tall], [35, 13], [44, 22], [32, 22]], 0.2);
      g.part((l) => { for (let x = 6; x < 43; x += 1) { l.rect(x, 23, 1, 15, Math.floor((x + 1) / 5) & 1 ? band : c[1]); } for (let x = 4; x < 45; x += 1) l.rect(x, 21, 1, 3 + ((x >> 1) & 1), x % 4 < 2 ? c[0] : band); });
      tint(g, 34, 24, 10, 14, INK, 0.18);
      g.part((l) => { area(l, [[18, 38], [20, 26], [24, 24], [29, 26], [31, 38]], "#1d1420"); }); poly(g, [[17, 38], [19, 26], [22, 25], [19, 38]], c[2]);
      g.rect(22, 33, 6, 5, "#5a3020"); g.rect(24, 32, 2, 2, "#ffcf4d"); halo(g, 25, 33, 6, "#ffb54d", 0.24);
      g.part((l) => { area(l, [[25, 0], [32 - frame, 1 + frame], [25, 4]], look & 1 ? "#c8663a" : "#ffcf4d"); });
    }
    // ropes, a jar and a carpet put out to air
    stroke(g, 6, 24, 4, 37, withAlpha("#e8d2a0", 0.99)); stroke(g, 43, 24, 44, 37, withAlpha("#e8d2a0", 0.99));
    g.part((l) => { ball(l, 40, 34, 3, 3.6, ramp("#c97f4e")); l.rect(39, 29, 2, 2, "#c97f4e"); });
    if (look % 2 === 0) g.part((l) => { l.rect(6, 28, 8, 9, look ? "#b5482f" : "#3d8fa0"); for (let y = 30; y < 36; y += 2) l.rect(6, y, 8, 1, "#f1d28a"); });
    flat(g, (l) => { l.rect(20, 37, 9, 3, "#c8663a"); for (let x = 20; x < 29; x += 2) l.rect(x, 38, 1, 1, "#f1d28a"); }, { outline: false });
    return g;
  } },

  columns: { looks: 1, draw(g) {
    const st = ramp("#d9b98a", 0.38, 0.4);
    groundShadow(g, 58, 76, 52, 3);
    // the floor they all stand on, half under the sand
    g.part((l) => { block(l, 5, 60, 102, 18, 9, st); });
    fill(g, 6, 61, 100, 8, masonry([st[0], mix(st[1], "#ffffff", 0.18), st[2]], 7, 12, 4)); fill(g, 6, 70, 100, 7, masonry(st, 4, 14, 4));
    g.part((l) => { block(l, 26, 71, 34, 7, 3, st); });
    const column = (x, top, low, whole) => {
      g.part((l) => { block(l, x - 1, low - 4, 12, 5, 2, st); });
      g.part((l) => { for (let y = top; y < low - 3; y += 1) for (let i = 0; i < 9; i += 1) l.px(x + i, y + (whole ? 0 : hash8(i >> 1, x, 3) % 4), i === 0 ? st[2] : i > 6 ? st[0] : i % 2 ? mix(st[1], st[0], 0.3) : (y - top) % 13 === 12 ? st[0] : st[1]); });
      if (whole) g.part((l) => { l.rect(x - 2, top - 4, 13, 5, st[1]); l.rect(x - 2, top - 4, 13, 2, st[2]); ball(l, x, top + 0.5, 2.4, 2.4, st); ball(l, x + 9, top + 0.5, 2.4, 2.4, st); });
    };
    // the back row, in shade
    for (const [x, top] of [[24, 30], [52, 24], [80, 38]]) { g.part((l) => { for (let i = 0; i < 7; i += 1) l.rect(x + i, top + (hash8(i >> 1, x, 5) % 4), 1, 63 - top, i > 4 ? mix(st[0], INK, 0.2) : st[0]); }); }
    column(10, 20, 66, true); column(35, 20, 66, true); column(64, 34, 66, false); column(90, 22, 66, true);
    // the beam on the first two still carries a piece of the gable
    g.part((l) => { l.rect(5, 9, 46, 8, st[1]); l.rect(5, 9, 46, 2, st[2]); l.rect(5, 16, 46, 1, st[0]); });
    for (let x = 8; x < 50; x += 7) { g.rect(x, 12, 3, 4, st[0]); g.rect(x, 12, 1, 4, st[2]); }
    g.part((l) => { area(l, [[5, 9], [28, 0], [36, 4], [39, 9]], st[2]); area(l, [[12, 8], [28, 2], [33, 8]], mix(st[1], st[0], 0.35)); });
    g.part((l) => ball(l, 25, 6, 2, 1.8, ["#b5782a", "#ffcf4d", "#fff1a8"]));
    // one lies where it fell, drum by drum
    for (const [x, y] of [[66, 72], [76, 74], [86, 72]]) g.part((l) => { l.rect(x, y - 4, 7, 8, st[1]); l.rect(x, y - 4, 7, 2, st[2]); l.rect(x, y + 3, 7, 1, st[0]); ball(l, x + 7, y, 2, 4, [st[0], st[2], st[2]]); });
    // a statue that lost its head, and the lizard that lives there now
    g.part((l) => { l.rect(74, 55, 9, 6, st[1]); area(l, [[75, 55], [74, 44], [77, 42], [80, 42], [83, 44], [82, 55]], "#efe0c4"); l.rect(81, 45, 2, 9, st[0]); });
    g.rect(49, 60, 5, 1, "#6f9a42"); g.rect(54, 60, 1, 1, "#4f7a30"); g.rect(46, 61, 3, 1, "#6f9a42");
    drift(g, [[14, 77, 12, 2.4], [66, 78, 12, 1.8], [100, 77, 10, 2.6]]);
    g.part((l) => ball(l, 101, 74, 6, 4, ["#c9a160", "#e1c07d", "#efd49a"]), { outline: "#c9a160" });
    return g;
  } },

  ribs: { looks: 4, frames: { sand: 1, rift: 4 }, slow: 2, draw(g, b, pick, frame) {
    const there = b.name === "rift";
    const look = pick & 1; // with a horn or without; from the third on it faces the other way
    const bone = there ? ["#8f7cc4", "#e4dcfb", "#ffffff"] : ["#b59c74", "#efe2c4", "#fffaf0"];
    groundShadow(g, 42, 43, 34, 3);
    // the far ribs, then the spine, then the near ones
    const rib = (x, h, near) => g.part((l) => { for (let k = 0; k <= 30; k += 1) { const a = k / 30; const px = x + Math.sin(a * 2.7) * (near ? 7 : 5) * (near ? 1 : -1) + a * (near ? 1 : -1); const y = 43 - (near ? 0 : 5) - h * Math.sin(a * 1.75); l.rect(Math.round(px), Math.round(y), a < 0.7 ? 3 : 2, 2, near ? bone[k > 20 ? 2 : 1] : bone[0]); } });
    const heights = [16, 24, 30, 31, 26, 18];
    heights.forEach((h, i) => rib(33 + i * 7.6, h - 3, false));
    g.part((l) => { for (let i = 0; i < 13; i += 1) { const x = 25 + i * 4; const y = 21 - Math.sin((i / 12) * 2.9) * 12; block(l, Math.round(x), Math.round(y), 4, 5, 2, bone); } });
    heights.forEach((h, i) => rib(29 + i * 7.6, h, true));
    // the skull, half in the ground
    g.part((l) => { ball(l, 15, 35, look ? 9 : 10, 9, bone, 0.12, 3); l.rect(5, 36, 14, 8, bone[1]); l.rect(5, 43, 16, 1, bone[0]); if (look) { stroke(l, 18, 27, 26, 18, bone[1], 3); stroke(l, 26, 18, 26, 12, bone[2], 2); } });
    g.part((l) => { ball(l, 12, 33, 2.8, 3, ["#1d1420", "#1d1420", "#1d1420"]); });
    if (there) { g.rect(11, 33 - (frame & 1), 2, 2, "#8affea"); halo(g, 12, 33, 7, "#8affea", 0.16 + (frame & 1) * 0.08); }
    for (const x of [7, 10, 13, 16]) g.rect(x, 40, 1, 4, bone[0]);
    if (there) {
      for (const [x, y, h, c] of [[70, 43, 10, "#ff7ac0"], [66, 44, 6, "#3fd6c8"], [38, 44, 7, "#ffcf4d"]]) g.part((l) => { area(l, [[x - 2, y], [x - 1, y - h + 2], [x + 1, y - h], [x + 3, y - h + 3], [x + 3, y]], c); l.rect(x, y - h + 3, 1, h - 4, "#ffffff"); });
      for (let i = 0; i < 5; i += 1) { const y = 12 + ((i * 11 + frame * 3) % 26); g.rect(34 + i * 8, y, 1, 1, "#c8fff4"); }
    } else {
      drift(g, [[8, 45, 9, 1.8], [36, 45, 14, 1.8], [68, 45, 9, 1.8]]);
      g.part((l) => crow(l, 44, 4)); if (look) g.part((l) => crow(l, 60, 9, true));
    }
    g.part((l) => { l.rect(70, 41, 5, 3, bone[1]); ball(l, 70, 41, 1.6, 1.6, bone); ball(l, 74, 43, 1.6, 1.6, bone); });
    return pick > 1 ? turned(g) : g;
  } },
});

// ---------------------------------------------------------------- the port and the shores

// A hull seen from the side: from the bow (x0) to the stern (x1), the deck's line dips in the middle.
const hullShape = (x0, x1, top, low, rake, dip) => {
  const pts = [];
  for (let i = 0; i <= 12; i += 1) { const k = i / 12; pts.push([x0 + (x1 - x0) * k, top + Math.sin(k * Math.PI) * dip + k * 2]); }
  return [...pts, [x1 - 3, low - 4], [x1 - 8, low], [x0 + rake + 4, low], [x0 + rake * 0.6, low - (low - top) * 0.45]];
};

Object.assign(SIGHT_ART, {
  lighthouse: { looks: 2, frames: 8, slow: 4, draw(g, b, look, frame) {
    const inland = b.name === "meadow";
    const red = ramp(look ? "#2f5fb3" : "#c8402e");
    const white = ramp("#e8ecea", 0.3, 0.6);
    const st = ramp("#b3aa9a");
    groundShadow(g, 25, 124, 20, 3);
    g.part((l) => { drum(l, 24, 118, 18, 4, 4, ramp(inland ? "#a29b8e" : "#8b9698")); });
    const surface = inland ? masonry(st, 4, 7, 5) : (x, y) => (Math.floor((y - 30) / 14) & 1 ? white[1] : red[1]);
    g.part((l) => round(l, 24, 30, 121, 9, 14, inland ? st : ["#5a5f74", white[1], "#ffffff"], surface));
    if (inland) g.part((l) => round(l, 24, 60, 73, 11, 11.8, red));
    for (const [x, y] of [[23, 44], [27, 68], [20, 90]]) glass(g, x, y, 4, 6, y === 68 ? "#ffe07a" : "#3a4650", "#2b3038", false);
    gate(g, 18, 101, 11, 20, inland ? ramp("#6b4226") : ramp("#3a4650"));
    g.part((l) => { l.rect(16, 120, 16, 4, "#c4bcae"); l.rect(16, 120, 16, 1, "#e6dfd0"); });
    // the gallery, the lamp, the roof
    g.part((l) => { l.rect(11, 27, 27, 4, "#4a5560"); l.rect(11, 27, 27, 1, "#8b9698"); });
    g.part((l) => { for (let x = 11; x < 38; x += 3) l.rect(x, 22, 1, 5, "#8b9698"); l.rect(11, 21, 27, 1, "#c4cad2"); });
    const face = Math.cos((frame / 8) * Math.PI * 2);
    g.part((l) => { l.rect(17, 12, 14, 14, face > 0.6 ? "#ffffff" : face > -0.3 ? "#ffe9a0" : "#d9b45a"); for (const x of [17, 23, 30]) l.rect(x, 12, 1, 14, "#4a5560"); });
    g.part((l) => { dome(l, 24, 12, 10, 8, red); l.rect(13, 11, 22, 2, red[0]); l.rect(23, 1, 2, 4, "#4a5560"); });
    // the light goes round: towards us it blinds, to the sides it's a beam
    const side = Math.sin((frame / 8) * Math.PI * 2);
    if (Math.abs(side) > 0.3) for (let i = 0; i < 15; i += 1) { const x = side > 0 ? 32 + i : 15 - i; const h = 2 + i * 0.35; if (x >= 0 && x < 48) g.rect(x, Math.round(19 - h), 1, Math.round(h * 2), withAlpha("#fff1a8", Math.round((0.5 * Math.abs(side) - i * 0.02) * 20) / 20)); }
    else if (face > 0) halo(g, 24, 19, 17, "#fff6cc", 0.34);
    // who lives here keeps a boat's wheel, nets and a cat
    g.part((l) => { for (let i = 0; i < 3; i += 1) { ball(l, 37, 113 - i * 3, 3.6, 2, ["#6a7f5a", "#8fa070", "#b4c494"]); } l.rect(34, 116, 7, 6, WOODEN[1]); l.rect(34, 116, 7, 1, WOODEN[2]); });
    if (!inland) g.part((l) => { ring(l, 11, 112, 4, 4, "#e2604d", 2); }); else patches(g, 8, 80, 16, 42, ["#5f8a44", "#4a7a38", "#7aa85a"], 7, 0.42, 6);
    cat(g, look ? 30 : 32, 118, look ? "#4a4650" : "#e08a3a", !look);
    return g;
  } },

  wreck: { looks: 1, frames: { harbor: 1, sand: 1 }, draw(g, b, look) {
    if (b.name === "sand") { // a wooden ship, far from any water
      const wood = ramp("#9a6a40");
      groundShadow(g, 74, 84, 64, 3);
      // the inside, seen through the ribs
      g.part((l) => area(l, [[20, 82], [16, 40], [30, 46], [60, 53], [100, 54], [126, 44], [132, 82]], "#3a2620"));
      g.part((l) => { for (let i = 0; i < 9; i += 1) { const x = 56 + i * 8; stroke(l, x, 82, x + 1, 50 - (i > 6 ? 5 : 0), wood[0], 3); stroke(l, x - 1, 82, x, 50 - (i > 6 ? 5 : 0), wood[1], 2); } });
      // the planks that are left
      const skin = (x, y) => { const row = Math.floor((y + Math.sin(x * 0.03) * 5) / 5); const n = hash8(row, Math.floor(x / 26), 8); return (y + Math.sin(x * 0.03) * 5) % 5 < 1 ? wood[0] : x % 26 === row * 7 % 26 ? wood[0] : n > 180 ? wood[2] : n < 50 ? mix(wood[1], wood[0], 0.5) : wood[1]; };
      g.part((l) => area(l, [[8, 56], [7, 34], [16, 36], [30, 44], [58, 51], [62, 58], [56, 64], [66, 68], [60, 76], [64, 84], [18, 84], [9, 72]], skin));
      g.part((l) => area(l, [[104, 54], [128, 42], [138, 38], [136, 60], [130, 84], [98, 84], [102, 74], [94, 68], [108, 62]], skin));
      g.part((l) => { area(l, [[60, 74], [100, 72], [104, 84], [58, 84]], skin); });
      shadow(g, [[8, 74], [138, 74], [138, 86], [8, 86]], 0.22);
      // the mast leans, a rag of a sail on it
      g.part((l) => { stroke(l, 70, 74, 52, 4, wood[1], 4); stroke(l, 69, 74, 51, 4, wood[2], 1); stroke(l, 36, 18, 74, 9, wood[0], 2); });
      g.part((l) => { area(l, [[38, 19], [72, 11], [70, 30], [63, 26], [60, 38], [52, 30], [47, 42], [41, 32]], (x, y) => ((x + y) % 11 === 0 ? "#cdbb94" : "#eadcb8")); });
      for (const [x0, y0, x1, y1] of [[53, 6, 14, 37], [54, 6, 118, 48]]) stroke(g, x0, y0, x1, y1, "#c9ab78");
      g.part((l) => { stroke(l, 8, 34, 2, 22, wood[1], 3); ball(l, 3, 20, 3, 3.4, ramp("#d9a24a")); });
      g.part((l) => { l.rect(116, 60, 9, 8, "#1d1420"); l.rect(114, 58, 13, 2, wood[2]); }); g.rect(118, 62, 3, 3, "#ffb54d"); halo(g, 120, 64, 7, "#ffb54d", 0.24); // somebody lives in the stern
      g.part((l) => { block(l, 78, 74, 11, 10, 3, ramp("#8a5a30")); l.rect(80, 78, 7, 2, "#ffcf4d"); ball(l, 84, 74, 4, 2, ["#b5782a", "#ffcf4d", "#fff1a8"]); });
      ladder(g, 108, 60, 112, 84, "#c99355");
      g.part((l) => crow(l, 48, 0));
      drift(g, [[16, 85, 16, 3], [58, 86, 22, 2.4], [130, 85, 14, 3], [94, 86, 14, 2]]);
      return g;
    }
    // a freighter the storm threw up: rust, a hole, and weeds
    const hull = ramp("#5f4a4a");
    const rust = ramp("#a8542a");
    groundShadow(g, 74, 84, 64, 3);
    g.part((l) => { area(l, [[88, 46], [88, 22], [126, 27], [126, 52]], (x, y) => (y < 29 + (x - 88) * 0.12 ? "#e8ecea" : hash8(x >> 1, y >> 2, 3) > 200 ? "#c98a5a" : "#d0d4d2")); });
    g.part((l) => { area(l, [[92, 22], [92, 9], [118, 12], [118, 26]], "#dfe3e0"); area(l, [[90, 10], [90, 7], [121, 10], [121, 13]], "#a8b0b0"); });
    for (let x = 94; x < 116; x += 6) g.part((l) => l.rect(x, 14 + ((x - 92) >> 3), 4, 5, x === 106 ? "#8fc4d8" : "#23303a"));
    for (let x = 94; x < 122; x += 8) g.part((l) => ball(l, x + 1.5, 37 + ((x - 90) >> 3), 2, 2, ["#23303a", "#23303a", "#4a6a7a"]));
    g.part((l) => { area(l, [[99, 11], [100, 0], [110, 1], [111, 12]], "#c8402e"); area(l, [[99, 5], [110, 6], [110, 9], [99, 8]], "#f2f7f8"); });
    g.part((l) => { stroke(l, 36, 48, 32, 10, "#8f7a5a", 3); stroke(l, 34, 14, 62, 30, "#8f7a5a", 2); }); stroke(g, 62, 30, 62, 47, "#3d4650"); stroke(g, 32, 11, 90, 14, "#3d4650");
    g.part((l) => area(l, [[6, 34], [20, 40], [50, 46], [90, 50], [126, 50], [138, 48], [134, 70], [128, 86], [26, 86], [15, 66]], (x, y) => { const n = smooth(x, y, 9, 4); const plate = (x + (Math.floor(y / 9) & 1) * 7) % 22 === 0 || y % 9 === 0; const low = y > 70; const base = low ? rust : hull; return plate ? base[0] : n > 0.62 ? rust[1] : n > 0.56 ? rust[2] : n < 0.24 ? base[0] : base[1]; }));
    for (let x = 8; x < 137; x += 1) { const y = Math.round(x < 20 ? 34 + (x - 6) * 0.43 : x < 50 ? 40 + (x - 20) * 0.2 : x < 90 ? 46 + (x - 50) * 0.1 : x < 126 ? 50 : 50 - (x - 126) * 0.17); g.rect(x, y + 1, 1, 2, x < 16 || x > 40 ? "#e8ecea" : "#c4cac8"); }
    for (let x = 12; x < 100; x += 7) if (hash8(x, 1, 2) > 80) g.part((l) => l.rect(x, (x < 50 ? 34 : 40) + Math.round(x * 0.08), 1, 7, "#c4cad2"));
    word(g, "MARINA", 38, 53, "#d8dcda");
    // the hole: you can look right into the hold
    g.part((l) => area(l, [[62, 62], [70, 57], [80, 60], [92, 58], [97, 66], [92, 78], [80, 81], [68, 78], [60, 72]], "#16121f"));
    for (const x of [68, 77, 86]) g.rect(x, 60, 2, 19, "#3a2a2c"); g.rect(64, 69, 30, 1, "#3a2a2c");
    g.rect(74, 73, 4, 4, "#ffb54d"); halo(g, 76, 74, 8, "#ffb54d", 0.26);
    for (const [x, y, n] of [[24, 66, 8], [56, 58, 14], [104, 60, 16], [118, 56, 12], [46, 60, 9]]) for (let k = 0; k < n; k += 1) g.px(x + (k >> 3), y + k, withAlpha("#d0703a", 0.75 - (k / n) * 0.5));
    // the screw and rudder in the air, an anchor on its chain, weed and a ladder of rope
    g.part((l) => { l.rect(131, 66, 6, 18, rust[0]); l.rect(131, 66, 2, 18, rust[1]); }); g.part((l) => { ball(l, 128, 76, 2, 2, ramp("#c98a3a")); stroke(l, 128, 76, 126, 68, "#c98a3a", 3); stroke(l, 128, 76, 124, 82, "#a86a24", 3); });
    for (let y = 44; y < 76; y += 2) g.px(18 + ((y >> 1) & 1), y, "#2b2b36"); g.part((l) => { l.rect(17, 74, 3, 8, "#4a5560"); area(l, [[12, 79], [18, 86], [25, 79], [21, 84], [16, 84]], "#4a5560"); });
    patches(g, 24, 74, 104, 12, ["#4a7a5a", "#3a6448", "#6fa07a"], 4, 0.5, 5);
    g.part((l) => crow(l, 106, 20)); 
    for (const [x, y] of [[92, 2], [58, 24]]) g.part((l) => { l.rect(x, y, 5, 3, "#ffffff"); l.rect(x - 1, y, 2, 1, "#ff9a1a"); l.rect(x + 3, y + 1, 3, 1, "#8b9698"); });
    rubble(g, [[12, 82, 5], [22, 84, 4], [116, 84, 3.6]], "#7b8788", 3);
    flat(g, (l) => { for (const [x, r] of [[44, 10], [84, 14], [130, 8]]) ball(l, x, 86, r, 1.8, ["#8a9a92", "#a4b2a8", "#bcc8be"]); }, { outline: false });
    return g;
  } },

  containers: { looks: 4, draw(g, b, look) {
    const colors = ["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#8b9698", "#b5622f", "#5f4a8a"];
    groundShadow(g, 50, 69, 45, 2.6);
    const one = (x, y, w, color, open = false, seed = 1) => {
      const c = ramp(color);
      g.part((l) => { l.rect(x, y, w, 3, c[2]); fill(l, x, y + 3, w, 14, (i) => ((i - x) % 4 === 0 ? c[0] : (i - x) % 4 === 1 ? c[2] : c[1])); l.rect(x, y + 3, w, 1, c[0]); l.rect(x, y + 16, w, 1, c[0]); });
      g.rect(x + 3, y + 7, 13, 5, c[1]); word(g, ["LOX", "MSK", "HAN", "OLA", "KIT"][seed % 5], x + 9.5, y + 7, "#f2f7f8");
      for (const i of [x, x + w - 2]) g.rect(i, y, 2, 17, mix(c[1], INK, 0.2));
      patches(g, x + 2, y + 9, w - 4, 8, ["#a8643a", "#8f4a24", "#c98a5a"], seed + 3, 0.26, 4);
      if (open) { g.part((l) => { l.rect(x + w - 19, y + 4, 15, 13, "#1d1826"); }); g.part((l) => { l.rect(x + w - 24, y + 3, 5, 14, c[2]); }); }
    };
    const pick = (i) => colors[(look * 3 + i * 5 + (i >> 1)) % colors.length];
    const plan = [[[2, 52, 45, 0], [49, 52, 45, 1], [8, 35, 45, 2], [53, 35, 41, 3], [24, 18, 45, 4]], [[2, 52, 45, 5], [49, 52, 45, 6], [2, 35, 45, 1], [2, 18, 45, 2]], [[2, 52, 45, 3], [49, 52, 45, 2], [26, 35, 45, 0]], [[2, 52, 45, 4], [49, 52, 45, 0], [2, 35, 45, 6], [49, 35, 45, 3], [49, 18, 45, 1], [30, 1, 45, 5]]][look];
    plan.forEach(([x, y, w, i]) => one(x, y, w, pick(i), look === 2 && i === 2, i + look));
    if (look === 2) { // somebody made a home of one: a lamp, a hammock, a pot of basil
      g.rect(77, 64, 9, 1, "#e8d8b0"); g.rect(76, 63, 1, 1, "#e8d8b0"); g.rect(86, 63, 1, 1, "#e8d8b0"); g.rect(78, 63, 4, 1, "#c8402e"); g.rect(82, 59, 2, 2, "#ffe07a"); halo(g, 83, 60, 9, "#ffcf6a", 0.4); g.part((l) => { l.rect(70, 64, 5, 5, "#b5622f"); ball(l, 72.5, 62.5, 3, 2.4, LEAVES[1]); });
      g.part((l) => { area(l, [[73, 51], [94, 51], [95, 57], [72, 57]], (x) => ((x >> 2) & 1 ? "#f2f7f8" : "#ff9a1a")); });
      g.part((l) => { l.rect(6, 48, 12, 4, WOODEN[1]); for (let x = 7; x < 17; x += 3) ball(l, x + 1, 47, 1.8, 1.8, LEAVES[2]); });
    }
    if (look === 1) { ladder(g, 52, 36, 54, 69, "#aab4b6", 5); g.part((l) => { block(l, 72, 41, 14, 11, 3, ramp("#b89a6a")); }); }
    if (look === 0) g.part((l) => { l.rect(74, 31, 1, 4, "#4a5560"); ball(l, 74.5, 31, 3, 2, ["#8b9698", "#f2f7f8", "#ffffff"]); });
    return g;
  } },

  fishracks: { looks: 3, draw(g, b, look) {
    groundShadow(g, 25, 28, 21, 2);
    const wood = ramp("#a08a68");
    for (const x of [3, 23, 42]) g.part((l) => { stroke(l, x, 28, x + 2, 6, wood[1], 2); });
    for (const y of [8, 17]) g.part((l) => l.rect(2, y, 44, 1, wood[2]));
    for (let r = 0; r < 2; r += 1) for (let i = 0; i < 9; i += 1) {
      const x = 5 + i * 4.4; if (hash8(i, r, look) < 40) continue;
      const c = [["#b8c4cc", "#8fa3b0", "#e6eef2"], ["#e0a08a", "#c0705a", "#f6cdbc"], ["#c9b48a", "#a08a5a", "#eadcb8"]][(look + (hash8(i, r, 3) & 1)) % 3];
      g.part((l) => { l.rect(Math.round(x), 9 + r * 9, 3, 5, c[0]); l.rect(Math.round(x), 9 + r * 9, 1, 5, c[2]); l.rect(Math.round(x) + 1, 14 + r * 9, 1, 1, c[1]); l.rect(Math.round(x), 15 + r * 9, 3, 1, c[1]); });
    }
    g.part((l) => { l.rect(30, 23, 10, 5, "#4f8fd0"); l.rect(30, 23, 10, 2, "#dff2fa"); l.rect(32, 22, 5, 2, "#8fa3b0"); });
    if (look !== 2) cat(g, 11, 24, look ? "#e8e0d8" : "#5a5560", look === 1);
    else g.part((l) => { ball(l, 11, 26, 5, 2.4, ["#6a7f5a", "#8fa070", "#b4c494"]); });
    g.part((l) => { l.rect(34, 3, 5, 3, "#ffffff"); l.rect(32, 3, 2, 1, "#ff9a1a"); l.rect(37, 4, 3, 1, "#8b9698"); l.rect(35, 6, 1, 1, "#ff9a1a"); });
    return g;
  } },

  drydock: { looks: 1, frames: 4, draw(g, b, look, frame) {
    const wall = ramp("#9aa6a4");
    groundShadow(g, 90, 109, 82, 2.4);
    // the basin: its far wall in steps, the floor, then the near wall
    g.part((l) => { fill(l, 5, 44, 166, 60, masonry([mix(wall[0], INK, 0.2), mix(wall[1], INK, 0.34), mix(wall[1], INK, 0.2)], 4, 12, 6)); });
    for (let k = 0; k < 4; k += 1) { g.rect(8 + k * 4, 48 + k * 5, 158 - k * 8, 1, "#c4ccca"); g.rect(8 + k * 4, 49 + k * 5, 158 - k * 8, 4, mix(wall[1], INK, 0.42 + k * 0.06)); }
    g.rect(18, 88, 140, 14, "#4a5558"); for (let i = 0; i < 9; i += 1) g.rect(22 + i * 15, 92 + (i % 3) * 3, 9, 1, "#7f98a0");
    // the ship on its blocks: red below, black above, white on top
    for (let x = 34; x < 150; x += 14) g.part((l) => block(l, x, 88, 9, 10, 3, WOODEN));
    const shape = hullShape(16, 158, 30, 90, 16, 6);
    g.part((l) => area(l, shape, (x, y) => { const plate = (x + (Math.floor(y / 8) & 1) * 9) % 26 === 0 || y % 8 === 0; if (y > 66) return plate ? "#8f2a20" : x < 34 ? "#e0604a" : hash8(x >> 2, y >> 2, 3) > 226 ? "#d98a5a" : "#c23a2a"; if (y > 63) return "#f2f7f8"; return plate ? "#23304a" : x < 32 ? "#4f6a94" : "#2f4468"; }));
    shadow(g, [[16, 78], [158, 78], [158, 92], [16, 92]], 0.24);
    for (let i = 0; i < 150; i += 1) { const x = 17 + i * 0.94; const y = 30 + Math.sin(((x - 16) / 142) * Math.PI) * 6 + ((x - 16) / 142) * 2; g.rect(Math.round(x), Math.round(y), 1, 2, "#f2f7f8"); }
    word(g, "VIDRA", 48, 46, "#f2f7f8"); g.part((l) => { ball(l, 30, 48, 2.4, 2.4, IRON); l.rect(29, 49, 3, 7, "#4a4f5a"); });
    for (let x = 70; x < 140; x += 10) g.part((l) => ball(l, x + 0.5, 47.5, 2, 2, ["#1d2a3a", "#8fc4d8", "#cfeaf4"]));
    g.part((l) => { l.rect(92, 17, 46, 18, "#f2f7f8"); l.rect(92, 17, 46, 2, "#ffffff"); l.rect(134, 19, 4, 16, "#c4cccc"); l.rect(98, 6, 30, 12, "#f2f7f8"); l.rect(96, 4, 34, 3, "#ff9a1a"); });
    for (let x = 100; x < 126; x += 6) g.part((l) => l.rect(x, 9, 4, 5, "#58b0c8")); for (let x = 96; x < 134; x += 8) g.part((l) => l.rect(x, 23, 4, 5, x % 3 ? "#58b0c8" : "#ffe07a"));
    g.part((l) => { area(l, [[118, 18], [119, 1], [130, 1], [131, 18]], "#ff9a1a"); l.rect(119, 4, 12, 3, "#f2f7f8"); });
    g.part((l) => { tube(l, 60, 6, 3, 28, ramp("#c4cccc")); stroke(l, 62, 10, 82, 24, "#8b9698", 2); }); for (const [a, c] of [[[61, 7], [20, 31]], [[62, 7], [98, 6]]]) stroke(g, ...a, ...c, "#3d4650");
    // the screw, being polished
    g.part((l) => { l.rect(146, 74, 8, 16, "#8f2a20"); }); g.part((l) => { ball(l, 142, 82, 2.6, 2.6, ramp("#d9a24a")); for (let i = 0; i < 4; i += 1) { const a = i * 1.57 + 0.5; stroke(l, 142, 82, 142 + Math.cos(a) * 7, 82 + Math.sin(a) * 7, i & 1 ? "#d9a24a" : "#b5782a", 3); } });
    // scaffold at the bow, a welder at work behind his flash
    g.part((l) => { for (const x of [20, 34, 48]) l.rect(x, 52, 1, 48, "#c9a24a"); for (const y of [62, 76, 90]) { l.rect(18, y, 33, 2, "#e0b85a"); l.rect(18, y + 2, 33, 1, "#8f6f2a"); } });
    g.part((l) => { l.rect(25, 68, 5, 8, "#3d5f8a"); ball(l, 27.5, 66, 2.6, 2.6, ["#3a3f47", "#6b7079", "#aab1ba"]); }); g.rect(26, 66, 4, 1, "#16121f");
    if (frame !== 2) { g.rect(33, 70, 2, 2, "#ffffff"); halo(g, 34, 71, frame & 1 ? 9 : 6, "#9fd8ff", 0.4); for (let i = 0; i < 6; i += 1) g.px(33 + ((i * 5 + frame * 3) % 9) - 3, 72 + ((i * 7 + frame * 4) % 12), i & 1 ? "#ffe07a" : "#ffffff"); }
    // the near wall with its bollards, chains and the gate to the sea
    g.part((l) => { fill(l, 4, 98, 168, 12, masonry(wall, 6, 14, 6)); l.rect(4, 97, 168, 3, wall[2]); });
    for (let x = 4; x < 172; x += 10) g.rect(x, 97, 5, 2, "#ffcf4d");
    for (const x of [18, 88, 156]) g.part((l) => { l.rect(x, 92, 4, 6, "#3f4a55"); ball(l, x + 2, 92, 3.4, 2, IRON); });
    g.part((l) => { block(l, 60, 91, 12, 10, 3, ramp("#b89a6a")); block(l, 104, 93, 10, 8, 2, ramp("#c8402e")); }); g.part((l) => { l.rect(118, 90, 6, 10, "#e0a63a"); l.rect(118, 90, 6, 2, "#ffcf6a"); });
    ladder(g, 136, 60, 136, 97, "#aab4b6", 5);
    g.part((l) => { l.rect(74, 102, 26, 7, "#234a8e"); }); word(g, "DOCK 3", 87, 103, "#f2f7f8");
    return g;
  } },

  buoy: { looks: 3, frames: 4, slow: 2, layer: 0.5, draw(g, b, look, frame) {
    const c = [ramp("#c8402e"), ramp("#3f8a5a"), ramp("#ffcf4d")][look];
    const bob = [0, 1, 1, 0][frame];
    for (const [x, y, w] of [[1, 21, 5], [10, 20, 5], [4, 23, 9]]) g.rect(x + (frame & 1), y, w, 1, withAlpha(mix(b.water[1], "#ffffff", 0.5), 0.8));
    g.part((l) => { ball(l, 8, 18 + bob, 5.6, 3.6, c); l.rect(3, 15 + bob, 11, 3, c[1]); l.rect(3, 15 + bob, 3, 3, c[2]); l.rect(3, 18 + bob, 11, 1, "#f2f7f8"); });
    if (look === 2) { g.part((l) => { l.rect(7, 5 + bob, 2, 10, c[1]); stroke(l, 5, 14 + bob, 7, 7 + bob, c[0]); stroke(l, 11, 14 + bob, 9, 7 + bob, c[0]); }); g.part((l) => { ball(l, 8, 11 + bob, 2, 2.2, ["#a8791a", "#e8b83a", "#fff1a8"]); }); g.part((l) => { l.rect(6, 5 + bob, 5, 1, "#ffffff"); l.rect(5, 2 + bob, 4, 3, "#ffffff"); l.rect(4, 3 + bob, 1, 1, "#ff9a1a"); }); return g; }
    g.part((l) => { area(l, [[5, 15 + bob], [7, 6 + bob], [10, 6 + bob], [12, 15 + bob]], c[1]); l.rect(6, 10 + bob, 5, 2, "#f2f7f8"); });
    g.part((l) => { l.rect(7, 3 + bob, 3, 3, frame === 0 ? "#ffffff" : look ? "#8aff9a" : "#ff8a7a"); });
    if (frame === 0) halo(g, 8.5, 4.5, 4, look ? "#8aff9a" : "#ff8a7a", 0.4);
    return g;
  } },

  tanks: { looks: { rust: 2, harbor: 2 }, draw(g, b, look) {
    const old = b.name === "rust";
    groundShadow(g, 42, 60, 37, 3);
    const paint = old ? ["#8f5a3a", "#6b7079"] : ["#e2e8e6", "#d5dde0"];
    const tank = (cx, top, r, i) => {
      const c = ramp(paint[(i + look) % 2], 0.34, old ? 0.3 : 0.6);
      g.part((l) => { drum(l, cx, top + 6, r, 6, 60 - top - 10, c, c[2]); });
      for (let y = top + 16; y < 56; y += 11) for (let x = Math.round(cx - r); x < cx + r; x += 1) { const dy = 6 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / r) ** 2)); g.px(x, Math.round(y + dy), old && x % 3 === 0 ? c[2] : c[0]); }
      g.part((l) => { ball(l, cx, top + 5, 3, 1.8, STEEL); });
      for (let x = Math.round(cx - r * 0.8); x < cx + r * 0.8; x += 4) g.rect(x, top + 2 + Math.round(6 - 6 * Math.sqrt(Math.max(0, 1 - ((x - cx) / r) ** 2))) - 3, 1, 4, old ? "#3a3f47" : "#8b9698");
      if (old) patches(g, Math.round(cx - r), top + 12, Math.round(r * 2), 46 - top, ["#a8501e", "#7a3a18", "#d08040"], cx, 0.34, 7);
    };
    tank(23, 5, 19, 0); tank(59, 15, 17.5, 1);
    if (!old) { for (let x = 6; x < 41; x += 1) { const dy = 6 * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 23) / 19) ** 2)); if (g.get(x, Math.round(28 + dy)) !== OUTLINE) g.rect(x, Math.round(28 + dy), 1, 5, look ? "#c8402e" : "#2f5fb3"); } g.part((l) => { ball(l, 59, 40, 6, 6, ["#ff9a1a", "#ffb54d", "#ffcf8a"]); }); word(g, "GAS", 59.5, 38, "#3a2412"); }
    else { g.part((l) => { l.rect(47, 34, 21, 9, "#ffcf4d"); }); word(g, look ? "ACID" : "OIL", 57.5, 36, "#3a2412"); }
    // stairs wind up the big one, pipes join them
    for (let i = 0; i < 12; i += 1) { g.part((l) => { l.rect(8 + i * 2.4, 52 - i * 3.2, 5, 2, old ? "#8b919b" : "#5f6a74"); }); }
    g.part((l) => { l.rect(38, 46, 10, 4, STEEL[1]); l.rect(38, 46, 10, 1, STEEL[2]); l.rect(41, 45, 3, 6, "#c8402e"); });
    g.part((l) => { l.rect(12, 56, 62, 3, STEEL[1]); l.rect(12, 56, 62, 1, STEEL[2]); for (const x of [14, 34, 54, 71]) l.rect(x, 55, 3, 7, STEEL[0]); });
    g.part((l) => { ring(l, 27, 57, 3.6, 3.6, "#c8402e", 1.4); });
    if (old) { flat(g, (l) => { ball(l, 66, 61.5, 8, 1.6, ["#1d1420", "#2b2233", "#4a3a5a"]); }, { outline: false }); g.rect(68, 58, 1, 3, "#2b2233"); }
    return g;
  } },

  gantry: { looks: 1, frames: 12, slow: 2, draw(g, b, look, frame) {
    const port = b.name === "harbor";
    const c = ramp(port ? "#e0862a" : "#c9a02e");
    const lift = [0, 0, 6, 14, 20, 20, 20, 20, 14, 6, 0, 0][frame];
    const go = [0, 0, 0, 0, 0, 5, 11, 16, 16, 16, 16, 8][frame];
    for (const x of [13, 115]) groundShadow(g, x, 108, 12, 2.6);
    const leg = (x) => {
      g.part((l) => { stroke(l, x + 1, 100, x + 6, 26, c[0], 3); stroke(l, x + 15, 100, x + 10, 26, c[1], 3); for (let y = 36; y < 96; y += 13) { stroke(l, x + 4, y + 13, x + 12, y, c[0], 1); stroke(l, x + 12, y + 13, x + 4, y, c[1], 1); } });
      g.part((l) => { l.rect(x, 98, 18, 6, c[1]); l.rect(x, 98, 18, 2, c[2]); });
      for (const k of [3, 8, 13]) g.part((l) => ball(l, x + k + 0.5, 106, 3, 3, IRON));
    };
    leg(4); leg(106);
    // the beam: a lattice, with the driver's cabin and the trolley under it
    g.part((l) => { l.rect(0, 14, 128, 4, c[1]); l.rect(0, 14, 128, 1, c[2]); l.rect(0, 25, 128, 3, c[1]); l.rect(0, 27, 128, 1, c[0]); for (let x = 1; x < 126; x += 10) { stroke(l, x, 25, x + 5, 17, c[0], 1); stroke(l, x + 5, 17, x + 10, 25, c[1], 1); } });
    g.part((l) => { stroke(l, 12, 14, 40, 3, c[0], 2); stroke(l, 40, 3, 88, 3, c[1], 2); stroke(l, 88, 3, 116, 14, c[0], 2); l.rect(63, 1, 3, 13, c[1]); });
    g.part((l) => { l.rect(24, 28, 13, 12, "#f2f7f8"); l.rect(26, 31, 9, 5, "#8fc4d8"); l.rect(24, 38, 13, 2, c[1]); }); g.rect(28, 33, 3, 3, "#3a3f47");
    for (let x = 4; x < 124; x += 8) g.rect(x, 15, 4, 2, "#16121f");
    const tx = 52 + go;
    g.part((l) => { l.rect(tx, 28, 18, 5, "#4a5560"); l.rect(tx, 28, 18, 1, "#8b9698"); });
    const low = 74 - lift;
    for (const dx of [3, 14]) g.rect(tx + dx, 33, 1, low - 33, "#2b2b36");
    if (port) { g.part((l) => { l.rect(tx - 6, low, 30, 2, "#ffcf4d"); fill(l, tx - 6, low + 2, 30, 13, (x) => ((x - tx + 6) % 4 === 0 ? "#8f2a20" : (x - tx + 6) % 4 === 1 ? "#e0604a" : "#c8402e")); }); word(g, "LOX", tx + 9.5, low + 6, "#f2f7f8"); }
    else { g.part((l) => { area(l, [[tx + 2, low], [tx + 15, low], [tx + 13, low + 4], [tx + 4, low + 4]], "#8b919b"); }); g.part((l) => { ball(l, tx + 9, low + 10, 8.4, 6, ["#5f6470", "#a4abb8", "#dfe4ea"]); ball(l, tx + 9, low + 10, 3, 2.2, ["#2b2b36", "#2b2b36", "#4a4f5a"]); }); for (const k of [5, 6.6]) ring(g, tx + 9, low + 10, k, k * 0.7, "#6b7079", 0.8); }
    g.rect(64, 0, 1, 1, frame % 2 ? "#ff5a4a" : "#8f2a20"); if (frame % 2) halo(g, 64.5, 1, 4, "#ff5a4a", 0.4);
    if (!port) patches(g, 0, 12, 128, 90, ["#a8501e", "#7a3a18", "#a8501e"], 5, 0.3, 6);
    ladder(g, 20, 28, 20, 98, "#8b919b", 3);
    return g;
  } },
});

// ---------------------------------------------------------------- the foundry town

const RUSTY = ["#a8501e", "#7a3a18", "#d08040"];
const rivets = (g, x, y, w, step, color) => { for (let i = x; i < x + w; i += step) g.px(i, y, color); };
export const cog = (l, cx, cy, r, tones, teeth = 8, turn = 0) => {
  for (let i = 0; i < teeth; i += 1) { const a = ((i + turn) * Math.PI * 2) / teeth; l.rect(Math.round(cx + Math.cos(a) * r - 1.5), Math.round(cy + Math.sin(a) * r - 1.5), 3, 3, a % 6.28 > 3 ? tones[2] : tones[0]); }
  ball(l, cx, cy, r, r, tones); ball(l, cx, cy, r * 0.42, r * 0.42, [tones[0], tones[0], tones[0]]);
};

Object.assign(SIGHT_ART, {
  slagheap: { looks: 2, frames: 4, slow: 1.5, draw(g, b, look, frame) {
    const slag = ["#241a1c", "#3a2a28", "#54403a", "#715a4e", "#8f7664"];
    groundShadow(g, 58, 68, 51, 3.4);
    const peak = look ? 66 : 48;
    const top = (x) => { const k = Math.abs(x - peak) / (x < peak ? peak - 5 : 107 - peak); return Math.round(14 + 54 * k ** 1.15 - smooth(x, 2, 11, 7 + look) * 9 * (1 - k)); };
    // hot veins where the last load still glows
    g.part((l) => { for (let x = 5; x < 107; x += 1) for (let y = top(x); y < 70; y += 1) l.px(x, y, rocky(slag, 12 + look, 8, 4.4, (i, j) => (peak - i) * 0.007 + (j < 26 ? 0.12 : 0))(x, y)); });
    for (let k = 0; k < 4; k += 1) { let x = peak - 4 + k * 3; for (let y = 15; y < [52, 38, 60, 34][k]; y += 1) { x += (hash8(y, k, 5 + look) % 3) - 1 + (k - 1.4) * 0.34; if (y > top(Math.round(x))) { const hot = (y + frame + k) % 5; g.rect(Math.round(x), y, y < 30 ? 2 : 1, 1, y < 26 ? (hot ? "#ffcf4d" : "#fff1a8") : y < 42 ? (hot ? "#ff8a1a" : "#ffb54d") : hot ? "#b5401a" : "#e0601a"); } } }
    halo(g, peak, 22, 20, "#ff8a1a", 0.16);
    // the rails run up to where the ladle tips
    const s0 = look ? 14 : 98;
    g.part((l) => { stroke(l, s0, 69, peak + (look ? -9 : 9), 13, "#6b7079", 2); stroke(l, s0 + 7, 69, peak + (look ? -3 : 14), 14, "#50545c", 2); });
    for (let i = 1; i < 11; i += 1) g.rect(Math.round(s0 + (peak + (look ? -9 : 9) - s0) * (i / 11)) - 1, Math.round(69 - i * 5.1), 9, 1, "#8a5a30");
    const cx = peak + (look ? -12 : 5);
    g.part((l) => { area(l, [[cx, 3], [cx + 13, 3], [cx + 10, 12], [cx + 3, 12]], "#6b7079"); l.rect(cx, 3, 13, 2, "#ffb54d"); l.rect(cx + 1, 6, 2, 5, "#9aa1ad"); ball(l, cx + 3, 13, 2, 2, IRON); ball(l, cx + 10, 13, 2, 2, IRON); });
    for (let y = 5; y < 15; y += 1) g.rect(look ? cx + 14 : cx - 1, y, 2, 1, (y + frame) % 3 ? "#ffcf4d" : "#ff8a1a");
    smoke(g, peak, 9, frame, 4, { color: "#8a7a78", n: 3, dx: 1.8, dy: 2.6, r: 1.6, grow: 0.7 });
    // what else was thrown here
    g.part((l) => cog(l, look ? 88 : 22, 61, 6, ramp("#8b919b"))); g.part((l) => { l.rect(look ? 70 : 32, 60, 12, 5, "#a8501e"); l.rect(look ? 70 : 32, 60, 12, 1, "#d08040"); });
    rubble(g, [[12, 66, 4], [44, 67, 3.4], [100, 66, 4], [64, 68, 2.6]], "#54403a", 6);
    g.part((l) => { stroke(l, 54, 69, 60, 54, "#c99355", 1); l.rect(58, 50, 5, 5, "#8b919b"); });
    return g;
  } },

  oldtrain: { looks: 3, draw(g, b, look) {
    groundShadow(g, 65, 45, 61, 2.6);
    // the piece of track it never left
    g.part((l) => { for (let x = 3; x < 124; x += 8) l.rect(x, 43, 5, 3, "#5f3f28"); l.rect(2, 42, 124, 2, "#6b5a50"); }); g.rect(3, 42, 122, 1, "#a87a5a");
    const wheelAt = (x, y, r, spoke = true) => g.part((l) => { ball(l, x, y, r, r, ["#2b2226", "#4a3a38", "#7a5a48"]); if (spoke) { for (let i = 0; i < 4; i += 1) { const a = i * 0.785 + 0.3; stroke(l, x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), x - Math.cos(a) * (r - 2), y - Math.sin(a) * (r - 2), "#a8643a"); } } ball(l, x, y, 1.8, 1.8, ramp("#a8643a")); });
    if (look === 0) { // the engine
      const black = ramp("#4a4248"); const red = ramp("#8f3a24");
      g.part((l) => { l.rect(6, 30, 112, 6, red[1]); l.rect(6, 30, 112, 1, red[2]); });
      g.part((l) => { for (let y = 14; y < 31; y += 1) { const k = (y - 22) / 9; l.rect(10, y, 64, 1, k < -0.5 ? black[2] : k > 0.4 ? black[0] : black[1]); } for (const x of [22, 40, 58]) l.rect(x, 14, 2, 17, "#8a6a4a"); });
      g.part((l) => { ball(l, 10, 22, 4, 8.4, ["#2b2328", "#6b6068", "#9a8f94"]); l.rect(8, 21, 3, 2, "#c98a5a"); });
      g.part((l) => { area(l, [[13, 14], [15, 5], [12, 1], [26, 1], [23, 5], [24, 14]], black[1]); l.rect(12, 1, 14, 2, "#a8643a"); }); g.part((l) => { dome(l, 36, 14, 5, 6, ramp("#b5782a")); dome(l, 52, 14, 5, 5, black); l.rect(63, 8, 2, 6, "#c98a3a"); });
      g.part((l) => { l.rect(74, 8, 24, 24, red[1]); l.rect(74, 8, 2, 24, red[2]); l.rect(71, 5, 31, 4, black[1]); l.rect(71, 5, 31, 1, black[2]); l.rect(78, 12, 7, 8, "#1d1620"); l.rect(88, 12, 7, 8, "#1d1620"); }); g.rect(79, 12, 2, 3, "#6a8a9a");
      g.part((l) => { l.rect(100, 14, 24, 18, black[1]); l.rect(100, 14, 24, 2, black[2]); ball(l, 112, 14, 11, 4, ["#16121f", "#2b2b36", "#4a4450"], 1, 3); });
      for (const x of [16, 27]) wheelAt(x, 39, 4.4, false); for (const x of [42, 56, 70]) wheelAt(x, 36, 7.4); for (const x of [86, 106, 118]) wheelAt(x, 39, 4.6, false);
      g.part((l) => { l.rect(40, 36, 32, 2, "#c98a5a"); l.rect(24, 32, 10, 5, black[1]); l.rect(34, 34, 10, 1, "#c98a5a"); });
      g.part((l) => { area(l, [[2, 44], [3, 36], [9, 32], [9, 44]], "#8f3a24"); ball(l, 7, 13, 3, 3, ["#8a6a3a", "#c9b87a", "#e8e0c0"]); });
      patches(g, 8, 6, 116, 30, RUSTY, 5, 0.34, 7); word(g, "N 14", 112, 21, "#f3dc9a");
      g.part((l) => { ball(l, 19, 0, 7, 3.6, ramp("#7a8a3a"), 0.9, 2); }); g.part((l) => crow(l, 84, 0));
    } else if (look === 1) { // a carriage, once the good one
      const c = ramp("#6a5a3a"); const cream = ramp("#c9b48a");
      g.part((l) => { l.rect(4, 32, 120, 5, "#3a2e2c"); });
      g.part((l) => { l.rect(6, 9, 116, 24, c[1]); l.rect(6, 9, 116, 11, cream[1]); l.rect(6, 9, 116, 1, cream[2]); l.rect(6, 31, 116, 2, c[0]); l.rect(6, 21, 116, 1, "#d9a24a"); });
      g.part((l) => { for (let x = 3; x < 125; x += 1) l.rect(x, 4 + (x < 8 || x > 119 ? 2 : 0) + (x > 66 && x < 80 ? 3 : 0), 1, 6 - (x > 66 && x < 80 ? 2 : 0), x % 13 === 0 ? "#50443e" : "#6b5a50"); });
      for (let i = 0; i < 8; i += 1) { const x = 21 + i * 11; const lit = i === 5; g.part((l) => l.rect(x, 12, 8, 7, lit ? "#ffcf6a" : "#1d1620")); if (!lit && i % 2) { poly(g, [[x, 12], [x + 5, 12], [x, 17]], "#6a8a9a"); } if (lit) { g.rect(x + 2, 15, 3, 4, "#7a4a3a"); g.rect(x, 12, 2, 7, "#a8322a"); halo(g, x + 4, 15, 9, "#ffb54d", 0.2); } }
      for (const x of [10, 111]) { g.part((l) => { l.rect(x, 12, 7, 20, "#54452e"); l.rect(x + 1, 14, 5, 6, "#1d1620"); }); }
      for (const x of [16, 28, 98, 110]) wheelAt(x, 39, 4.8); g.part((l) => { l.rect(12, 37, 20, 2, "#6b5a50"); l.rect(94, 37, 20, 2, "#6b5a50"); });
      patches(g, 6, 21, 116, 16, RUSTY, 9, 0.34, 7); word(g, "RESTAURANT", 62, 24, "#f3dc9a"); patches(g, 60, 2, 50, 28, ["#7a8a3a", "#5f6f2e", "#9aaa52"], 3, 0.42, 6);
      ladder(g, 116, 6, 118, 44, "#8a6a4a", 4);
      g.part((l) => { l.rect(9, 38, 9, 6, "#8a5a30"); l.rect(9, 38, 9, 2, "#c99355"); });
    } else { // two hoppers: one with coal, one where a garden began
      for (const [x0, i] of [[4, 0], [66, 1]]) {
        const c = ramp(i ? "#5f6a74" : "#8f4a1c");
        g.part((l) => { l.rect(x0, 33, 58, 4, "#3a2e2c"); });
        if (!i) g.part((l) => { ball(l, x0 + 29, 14, 25, 8, ["#16121f", "#2b2b36", "#565260"], 0.9, 3); }); else for (const [dx, y, r, k] of [[10, 9, 7, 0], [24, 4, 5, 1], [36, 8, 8, 2], [49, 11, 5, 0]]) g.part((l) => ball(l, x0 + dx, y + 3, r, r * 0.8, [ramp("#7a8a3a"), ramp("#5f8a3a"), ramp("#8a9a4a")][k], 0.9, dx));
        g.part((l) => { area(l, [[x0 + 1, 13], [x0 + 57, 13], [x0 + 53, 33], [x0 + 5, 33]], (x, y) => (y < 15 ? c[2] : (x - x0) % 11 < 2 ? c[0] : (x - x0) % 11 === 2 ? c[2] : c[1])); });
        for (const x of [x0 + 11, x0 + 22, x0 + 37, x0 + 48]) wheelAt(x, 39, 4.6, false);
        rivets(g, x0 + 4, 17, 50, 4, c[2]);
      }
      for (const [x, c] of [[76, "#e2443f"], [88, "#ffcf4d"], [101, "#e2443f"], [104, "#f6e6c8"], [116, "#ffcf4d"]]) g.rect(x, 8 + (x % 4), 2, 2, c);
      patches(g, 5, 14, 120, 20, RUSTY, 14, 0.36, 7); word(g, "7 T", 33, 22, "#f3dc9a"); g.rect(62, 35, 5, 2, "#3a2e2c");
      cat(g, 60, 26, "#c9b48a");
    }
    tufts(g, [[4, 46], [36, 47], [76, 46], [92, 47], [122, 46]], "#8a7a3a");
    return g;
  } },

  furnace: { looks: 1, frames: 6, draw(g, b, look, frame) {
    const steel = ramp("#5f5a60"); const brick = ramp("#8f4a30");
    groundShadow(g, 50, 124, 42, 3.4);
    // the stoves behind it, three in a row
    for (const [x, top] of [[74, 42], [85, 48]]) { g.part((l) => { round(l, x, top, 100, 7, 7, ramp("#7a6a64")); dome(l, x, top + 1, 7, 7, ramp("#7a6a64")); }); for (const y of [60, 74, 88]) g.rect(x - 7, y, 14, 1, "#3a3238"); }
    // the skip runs up on its bridge
    g.part((l) => { stroke(l, 5, 108, 38, 18, "#8b7a6a", 3); stroke(l, 11, 110, 43, 22, "#6b5a50", 2); for (let i = 0; i < 12; i += 1) stroke(l, 6 + i * 2.8, 106 - i * 7.6, 11 + i * 2.7, 101 - i * 7.4, "#6b5a50"); });
    const up = frame / 6; g.part((l) => { const [x, y] = [7 + up * 28, 97 - up * 76]; l.rect(Math.round(x), Math.round(y), 9, 7, "#a8501e"); l.rect(Math.round(x), Math.round(y), 9, 2, "#2b2b36"); });
    // the body: narrow throat, wide belly, narrow hearth
    g.part((l) => { round(l, 46, 26, 72, 11, 20, steel); round(l, 46, 72, 88, 20, 17, steel); });
    for (const [y, r] of [[36, 13], [48, 15.4], [60, 17.7], [72, 20]]) { g.part((l) => { l.rect(Math.round(46 - r), y, Math.round(r * 2), 3, "#8b919b"); l.rect(Math.round(46 - r), y, Math.round(r * 2), 1, "#c4cad2"); }); }
    for (let y = 30; y < 86; y += 6) for (let x = 32; x < 62; x += 7) if (g.get(x, y) !== OUTLINE) g.px(x, y, steel[2]);
    patches(g, 24, 26, 46, 62, RUSTY, 7, 0.42, 8);
    // the crown: pipes come down from it like horns, flame above
    g.part((l) => { stroke(l, 38, 26, 30, 12, "#7a7078", 4); stroke(l, 30, 12, 62, 8, "#7a7078", 4); stroke(l, 62, 8, 70, 26, "#7a7078", 5); stroke(l, 70, 26, 72, 44, "#6b6068", 5); });
    g.part((l) => { l.rect(37, 20, 19, 7, steel[1]); l.rect(37, 20, 19, 2, steel[2]); l.rect(41, 14, 11, 6, "#3a3238"); });
    flame(g, 46, 13, frame, 1.5); flame(g, 43, 14, frame + 2, 0.9, false);
    // the cast house: brick, and the glow of the tap
    g.part((l) => { fill(l, 7, 86, 82, 38, masonry(brick, 4, 7, 4)); });
    g.part((l) => { area(l, [[3, 90], [12, 78], [84, 78], [93, 90]], (x, y) => (y % 4 === 0 ? "#4a4248" : x % 6 === 0 ? "#5a5058" : "#6b6068")); });
    patches(g, 4, 78, 88, 11, RUSTY, 12, 0.46, 6);
    tint(g, 78, 88, 12, 37, INK, 0.2);
    g.part((l) => { ball(l, 46, 104, 14, 12, ["#2b1712", "#2b1712", "#2b1712"]); l.rect(32, 104, 28, 20, "#2b1712"); });
    g.part((l) => { l.rect(35, 97, 22, 10, steel[1]); l.rect(35, 97, 22, 1, steel[2]); ball(l, 46, 105, 3, 3, ["#ffb54d", "#ffcf4d", "#fff6dc"]); }, { outline: "#1d0f0c" });
    for (let y = 106; y < 122; y += 1) g.rect(44 + Math.round(Math.sin((y + frame) * 0.8)), y, 4 + ((y - 106) >> 2), 1, (y + frame) % 4 ? "#ffcf4d" : "#fff6dc");
    g.rect(35, 120, 24, 4, "#ff8a1a"); for (let x = 35; x < 59; x += 1) if ((x + frame * 2) % 5 < 2) g.rect(x, 120, 1, 2, "#ffe07a");
    halo(g, 46, 112, 22, "#ff8a1a", 0.26);
    for (let i = 0; i < 9; i += 1) g.px(36 + ((i * 7 + frame * 5) % 22), 118 - ((i * 5 + frame * 4) % 20), i % 3 ? "#ffe07a" : "#ffffff");
    for (const x of [13, 68]) { g.part((l) => { l.rect(x, 97, 12, 9, "#ffb54d"); for (const k of [4, 8]) l.rect(x + k, 97, 1, 9, "#3a2a28"); l.rect(x, 101, 12, 1, "#3a2a28"); }); }
    g.part((l) => { l.rect(68, 112, 13, 12, "#3a2e34"); l.rect(66, 110, 17, 2, "#8b919b"); });
    ladder(g, 62, 48, 62, 86, "#aab1ba", 4);
    // a founder's coat and shovel by the wall
    g.part((l) => { stroke(l, 24, 124, 27, 108, "#c99355"); l.rect(22, 118, 4, 6, "#8b919b"); }); g.part((l) => { l.rect(12, 111, 6, 9, "#4a6a8a"); l.rect(12, 111, 2, 9, "#7a9aba"); });
    smoke(g, 80, 38, frame, 6, { color: "#7a6a68", n: 4, dx: 1, dy: 6, r: 2, grow: 1 });
    return g;
  } },

  pitwheel: { looks: 1, frames: 6, draw(g, b, look, frame) {
    const iron = ramp("#6a5a56");
    groundShadow(g, 42, 108, 35, 3);
    // the back legs lean away from the pit
    g.part((l) => { stroke(l, 44, 26, 72, 78, iron[0], 4); stroke(l, 44, 26, 66, 76, iron[0], 2); });
    g.part((l) => { for (const [x0, x1] of [[26, 14], [50, 50]]) { stroke(l, x0, 26, x1, 80, iron[1], 4); stroke(l, x0 - 1, 26, x1 - 1, 80, iron[2], 1); } for (let i = 0; i < 4; i += 1) { const k = i / 4; const [xa, xb] = [26 - 12 * k, 50]; const y = 30 + i * 13; const x2 = 26 - 12 * (k + 0.25); stroke(l, xa, y, xb, y + 12, iron[0], 1); stroke(l, xb, y, x2, y + 12, iron[1], 1); l.rect(Math.round(xa), y, Math.round(xb - xa), 2, iron[1]); } });
    // the wheel, and the rope into the winding house
    const [cx, cy, r] = [38, 18, 16];
    stroke(g, cx + 14, cy + 6, 66, 80, "#2b2226"); stroke(g, cx - 15, cy + 3, 24, 92, "#2b2226");
    g.part((l) => { ring(l, cx, cy, r, r, "#a8501e", 3); ring(l, cx, cy, r - 1, r - 1, "#d08040", 1); for (let i = 0; i < 8; i += 1) { const a = ((i + frame / 6) * Math.PI) / 4; stroke(l, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), i & 1 ? "#8b7a6a" : "#c98a5a"); } ball(l, cx, cy, 3.4, 3.4, STEEL); });
    g.part((l) => { l.rect(20, 32, 38, 4, iron[1]); l.rect(20, 32, 38, 1, iron[2]); }); g.part((l) => { l.rect(38, 0, 1, 2, "#2b2226"); });
    // the shaft's mouth, fenced; the cage waits in it
    g.part((l) => { fill(l, 7, 80, 40, 29, masonry(ramp("#7a6256"), 3, 8, 4)); l.rect(7, 78, 40, 4, "#a08a78"); });
    g.part((l) => { l.rect(15, 86, 18, 23, "#16101a"); }); g.part((l) => { for (let x = 16; x < 33; x += 3) l.rect(x, 90, 1, 19, "#8b7a6a"); l.rect(15, 88, 18, 2, "#ffcf4d"); });
    for (let x = 15; x < 33; x += 6) g.rect(x, 88, 3, 2, "#2b2b36"); g.rect(22, 98, 4, 4, "#ffb54d"); halo(g, 24, 100, 7, "#ffb54d", 0.24);
    // the winding house, its roof patched
    g.part((l) => { fill(l, 46, 84, 28, 25, masonry(ramp("#9a5a38"), 7, 7, 4)); }); tint(g, 66, 84, 9, 26, INK, 0.2);
    g.part((l) => { area(l, [[42, 86], [48, 70], [70, 70], [78, 86]], (x, y) => (x % 5 === 0 ? "#50443e" : hash8(x >> 3, y >> 3, 4) > 190 ? "#a8643a" : "#6b7079")); });
    glass(g, 50, 91, 7, 7, "#ffb54d", "#3a2e2c"); gate(g, 62, 90, 8, 19, ramp("#4a5a5a"), { arch: false });
    g.part((l) => { l.rect(3 + 4, 100, 9, 9, "#5a4a44"); l.rect(8, 99, 7, 2, "#2b2b36"); }); 
    g.part((l) => { l.rect(35, 99, 9, 7, "#d9c49a"); l.rect(39, 106, 1, 3, "#8a5a30"); }); g.rect(37, 101, 5, 1, "#a8322a"); g.rect(37, 103, 4, 1, "#5a4a44");
    ladder(g, 52, 36, 53, 84, "#a89a8a", 3);
    patches(g, 10, 24, 50, 54, RUSTY, 6, 0.44, 6);
    g.part((l) => { l.rect(57, 100, 1, 9, "#c99355"); l.rect(55, 99, 6, 2, "#aab1ba"); });
    if (frame < 3) { g.rect(38, 0, 1, 1, "#ff5a4a"); }
    return g;
  } },

  digger: { looks: 1, frames: 8, draw(g, b, look, frame) {
    const body = ramp("#c9902e"); const dark = ramp("#5a5058");
    groundShadow(g, 92, 107, 48, 3.4); groundShadow(g, 24, 100, 14, 2);
    // the counterweight's arm and the mast's cables
    g.part((l) => { stroke(l, 104, 58, 164, 40, body[0], 4); stroke(l, 104, 50, 164, 34, body[1], 3); for (let i = 0; i < 6; i += 1) stroke(l, 108 + i * 9, 57 - i * 2.8, 113 + i * 9, 48 - i * 2.7, body[0]); });
    g.part((l) => { block(l, 154, 30, 19, 24, 5, dark); }); rivets(g, 156, 38, 16, 4, dark[2]); word(g, "LOX", 163.5, 43, "#e8b83a");
    g.part((l) => { stroke(l, 94, 56, 104, 6, body[1], 3); stroke(l, 112, 56, 105, 6, body[0], 3); for (const y of [18, 30, 42]) l.rect(96 + ((56 - y) >> 3), y, 14 - ((56 - y) >> 3), 1, body[0]); });
    for (const [x, y] of [[164, 34], [36, 50], [60, 48]]) stroke(g, 105, 7, x, y, "#2b2226");
    // the long arm down to the wheel
    g.part((l) => { stroke(l, 94, 56, 28, 72, body[1], 4); stroke(l, 94, 66, 28, 78, body[0], 3); for (let i = 0; i < 8; i += 1) stroke(l, 34 + i * 8, 77 - i * 1.6, 38 + i * 8, 69 - i * 1.9, body[0]); });
    for (let i = 0; i < 9; i += 1) g.rect(32 + ((i * 7 + frame * 2) % 60), 69 - Math.round(((i * 7 + frame * 2) % 60) * 0.23), 3, 2, "#3a2e2c");
    // the wheel with its buckets
    const [cx, cy, r] = [23, 70, 15];
    g.part((l) => { for (let i = 0; i < 9; i += 1) { const a = ((i + frame / 8) * Math.PI * 2) / 9; const [x, y] = [cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (r + 1)]; ball(l, x, y, 3.6, 3.6, ["#4a4248", "#8b919b", "#c4cad2"]); } ring(l, cx, cy, r, r, "#a8501e", 4); ring(l, cx, cy, r - 1, r - 1, "#d08040", 1); });
    g.part((l) => { for (let i = 0; i < 9; i += 1) { const a = ((i + frame / 8) * Math.PI * 2) / 9; stroke(l, cx, cy, cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4), i & 1 ? body[1] : body[0], 2); } ball(l, cx, cy, 5, 5, dark); ball(l, cx, cy, 2, 2, ramp("#e8b83a")); });
    // the turning deck, the engine house, the cab with somebody's thermos in the window
    g.part((l) => { l.rect(66, 72, 56, 6, dark[1]); l.rect(66, 72, 56, 2, dark[2]); });
    g.part((l) => { l.rect(84, 50, 38, 23, body[1]); l.rect(84, 50, 38, 2, body[2]); l.rect(118, 52, 4, 21, body[0]); for (let x = 98; x < 116; x += 3) l.rect(x, 57, 1, 9, body[0]); }); rivets(g, 86, 70, 34, 4, body[0]);
    g.part((l) => { l.rect(66, 48, 19, 24, body[1]); l.rect(66, 48, 2, 24, body[2]); l.rect(64, 45, 23, 4, dark[1]); l.rect(68, 51, 14, 10, "#8fc4d8"); l.rect(75, 51, 1, 10, dark[0]); }); poly(g, [[69, 52], [73, 52], [69, 57]], "#dff2fa"); g.rect(78, 57, 2, 4, "#c8402e");
    g.part((l) => { tube(l, 110, 38, 4, 13, dark); tube(l, 116, 41, 3, 10, dark); });
    smoke(g, 113, 35, frame, 8, { color: "#6b5e5c", n: 4, dx: 2.6, dy: 4, r: 1.8, grow: 0.7 });
    // tracks: two pairs, each taller than a man
    for (const [x, far] of [[52, true], [94, true], [48, false], [92, false]]) { if (far) { g.part((l) => { l.rect(x + 2, 82, 38, 14, dark[0]); }); continue; } g.part((l) => { ball(l, x + 8, 101, 8.4, 8.4, dark); ball(l, x + 35, 101, 8.4, 8.4, dark); l.rect(x + 8, 92, 27, 18, dark[1]); l.rect(x + 8, 92, 27, 2, dark[2]); l.rect(x + 8, 108, 27, 2, dark[0]); }); for (let i = x + 2; i < x + 43; i += 4) { g.rect(i, 93, 2, 1, "#a89aa0"); g.rect(i, 108, 2, 1, "#2b2328"); } for (let i = 0; i < 4; i += 1) g.part((l) => ball(l, x + 9 + i * 8.6, 101, 3.8, 3.8, ramp("#8b6a4a"))); }
    g.part((l) => { l.rect(60, 78, 66, 6, dark[1]); l.rect(60, 78, 66, 1, dark[2]); });
    ladder(g, 86, 74, 86, 109, "#c4cad2", 5);
    patches(g, 4, 28, 168, 80, RUSTY, 8, 0.32, 8);
    g.rect(68, 51, 7, 10, "#8fc4d8"); g.rect(76, 51, 6, 10, "#7ab4c8"); poly(g, [[69, 52], [73, 52], [69, 57]], "#dff2fa"); g.rect(78, 57, 2, 4, "#c8402e");
    // the face it was biting into when they switched it off
    if (frame & 1) flat(g, (l) => { for (let i = 0; i < 6; i += 1) l.px(6 + ((i * 13) % 30), 98 + (i % 5), "#8a5630"); }, { outline: false });
    g.part((l) => { l.rect(105, 4, 2, 3, frame < 4 ? "#ff5a4a" : "#8f2a20"); }); if (frame < 4) halo(g, 106, 5, 6, "#ff5a4a", 0.3);
    return g;
  } },

  scrapheap: { looks: { neon: 3, rust: 3 }, frames: { neon: 4, rust: 1 }, slow: 2, draw(g, b, look, frame) {
    const night = b.name === "neon";
    const metals = night ? ["#544b86", "#3b3460", "#6a5fa0", "#2a6f78", "#8f2f62"] : ["#8b919b", "#a8501e", "#6b7079", "#7a7a3a", "#5a3a2a"];
    groundShadow(g, 34, 45, 29, 3);
    // the heap: hundreds of bits, each a small plate in its own light
    const top = (x) => 45 - Math.round((26 + look * 3) * Math.sin(((x - 3) / 58) * Math.PI) ** 0.8 * (0.82 + smooth(x, look, 8, 5) * 0.4));
    g.part((l) => { for (let x = 3; x < 61; x += 1) for (let y = Math.max(6, top(x)); y < 46; y += 1) { const n = hash8((x + (y >> 2) * 3) >> 2, (y + (x >> 3)) >> 2, look + 2); const c = metals[n % 5]; l.px(x, y, (x + y * 2) % 7 === 0 ? mix(c, INK, 0.5) : n > 170 ? mix(c, "#fff4d0", 0.24) : n < 60 ? mix(c, INK, 0.36) : c); } });
    shadow(g, [[42, 10], [62, 30], [62, 46], [36, 46]], 0.22);
    const things = {
      car: (x, y, color) => { const c = ramp(color); g.part((l) => { area(l, [[x + 5, y + 6], [x + 9, y], [x + 19, y], [x + 24, y + 6]], c[1]); l.rect(x, y + 6, 28, 7, c[1]); l.rect(x, y + 6, 28, 1, c[2]); l.rect(x, y + 11, 28, 2, c[0]); }); g.rect(x + 9, y + 2, 4, 4, "#1a1826"); g.rect(x + 15, y + 2, 5, 4, "#1a1826"); g.part((l) => ball(l, x + 6, y + 13, 3, 3, IRON)); },
      arm: (x, y) => { g.part((l) => { stroke(l, x, y, x + 6, y - 11, "#c4cad2", 3); stroke(l, x + 6, y - 11, x + 14, y - 14, "#9aa1ad", 3); l.rect(x + 13, y - 18, 2, 4, "#ffcf4d"); l.rect(x + 15, y - 13, 3, 2, "#ffcf4d"); ball(l, x + 6, y - 11, 2.2, 2.2, IRON); }); },
      tv: (x, y, on) => { g.part((l) => { l.rect(x, y, 13, 10, "#2b2b3a"); l.rect(x + 1, y + 1, 9, 8, on ? ["#6ff0dc", "#2a6f78", "#ff5fa2", "#6ff0dc"][frame] : "#16161f"); l.rect(x + 11, y + 2, 1, 2, "#ffcf4d"); }); if (on) { for (let i = 0; i < 6; i += 1) g.px(x + 2 + ((i * 5 + frame * 3) % 8), y + 2 + ((i * 3 + frame) % 6), "#ffffff"); halo(g, x + 6, y + 5, 9, "#6ff0dc", 0.2); } },
      cog: (x, y, r, color) => g.part((l) => cog(l, x, y, r, ramp(color))),
      pipe: (x, y, x1, y1) => g.part((l) => { stroke(l, x, y, x1, y1, "#8b919b", 4); stroke(l, x, y - 1, x1, y1 - 1, "#c4cad2", 1); ball(l, x1, y1, 2.6, 2.6, ["#16121f", "#16121f", "#3a3f47"]); }),
      drum: (x, y, color) => g.part((l) => { tube(l, x, y, 9, 11, ramp(color)); l.rect(x, y + 3, 9, 1, "#2b2b36"); l.rect(x, y + 7, 9, 1, "#2b2b36"); l.rect(x + 1, y - 1, 7, 2, mix(color, "#ffffff", 0.3)); }),
      head: (x, y) => { g.part((l) => { block(l, x, y, 12, 10, 2, STEEL); l.rect(x + 5, y - 3, 2, 3, "#8b919b"); }); g.rect(x + 2, y + 4, 2, 2, night && frame !== 2 ? "#6ff0dc" : "#2b2b36"); g.rect(x + 8, y + 4, 2, 2, "#2b2b36"); g.rect(x + 3, y + 8, 6, 1, "#4a4f5a"); },
    };
    if (night) { [() => { things.car(17, 10, "#8f2f62"); things.tv(8, 32, true); things.arm(44, 28); things.head(36, 34); }, () => { things.head(24, 6); things.tv(6, 30, false); things.tv(38, 26, true); things.pipe(20, 40, 32, 30); }, () => { things.car(6, 26, "#2a6f78"); things.arm(34, 22); things.tv(40, 34, true); things.drum(20, 10, "#6a3560"); }][look](); }
    else { [() => { things.cog(20, 22, 9, "#8b919b"); things.drum(38, 14, "#8f4a1c"); things.pipe(8, 40, 24, 34); things.car(30, 28, "#5f6a4a"); }, () => { things.car(18, 9, "#a8501e"); things.cog(46, 32, 7, "#c96a30"); things.drum(8, 33, "#5f6a74"); things.pipe(24, 38, 38, 32); }, () => { things.pipe(14, 26, 34, 10); things.cog(18, 34, 8, "#a87a3a"); things.head(40, 20); things.drum(46, 33, "#8b919b"); }][look](); patches(g, 3, 8, 58, 38, RUSTY, look + 3, 0.34, 6); }
    g.part((l) => { l.rect(3, 41, 8, 5, metals[1]); l.rect(52, 40, 9, 6, metals[2]); l.rect(52, 40, 9, 1, mix(metals[2], "#ffffff", 0.3)); });
    cat(g, look === 1 ? 49 : 26, look === 1 ? 20 : 38, night ? "#6a6a80" : "#c98a4a", look === 2);
    return g;
  } },

  orecart: { looks: { rust: 3, cave: 4 }, draw(g, b, look) {
    const iron = ramp(b.name === "cave" ? "#6b5a5a" : "#7a4a30");
    groundShadow(g, 17, 21, 14, 2);
    const load = b.name === "cave" ? [["#2f8f88", "#5fe0d0", "#d0fff4"], ["#7a4ab0", "#b98be0", "#ecd8ff"], ["#b5782a", "#ffcf4d", "#fff1a8"], null][look] : [["#16121f", "#2b2b36", "#565260"], ["#7a3a18", "#c06a30", "#e8a060"], null][look];
    if (load) for (const [x, y, r] of [[9, 9, 4], [16, 7, 5], [23, 9, 4]]) g.part((l) => { if (b.name === "cave" && look < 2) area(l, [[x - r, y + 3], [x - r + 1, y - r + 1], [x, y - r - 1], [x + r - 1, y - r + 2], [x + r, y + 3]], (i) => (i < x - 1 ? load[2] : i > x + 1 ? load[0] : load[1])); else ball(l, x, y, r, r * 0.8, load, 0.8, x); });
    else g.part((l) => { l.rect(6, 6, 20, 4, "#1d1620"); });
    g.part((l) => { area(l, [[2, 8], [30, 8], [27, 19], [5, 19]], (x, y) => (y < 10 ? iron[2] : x % 9 === 4 ? iron[0] : iron[1])); l.rect(2, 8, 28, 2, iron[2]); });
    rivets(g, 5, 12, 24, 4, iron[2]);
    g.part((l) => { l.rect(5, 18, 22, 2, "#3a3034"); }); for (const x of [9, 23]) g.part((l) => ball(l, x, 19.5, 3, 3, ["#2b2328", "#5a4f58", "#8b7f88"]));
    if (load && b.name === "cave" && look < 3) halo(g, 16, 8, 9, load[1], 0.18);
    if (!load) { cat(g, 12, 3, "#8f8a92"); g.part((l) => { l.rect(3, 9, 26, 3, iron[1]); l.rect(3, 9, 26, 1, iron[2]); }); }
    if (b.name === "rust") patches(g, 3, 10, 26, 9, RUSTY, look, 0.5, 4);
    return g;
  } },
});

// ---------------------------------------------------------------- the night city

export const NEON = { a: "#ff5fa2", b: "#6ff0dc", c: "#ffe07a", d: "#9d7bff" };
export const DUSK = ["#282148", "#3f3768", "#6a5fa0"]; // what buildings are made of here
const lineOf = (g, x, y, w, h, color, on = true) => { g.rect(x, y, w, h, on ? color : mix(color, "#1f1a3a", 0.6)); if (on) for (const k of [-1, 1]) { if (w > h) g.rect(x, y + k, w, 1, withAlpha(color, 0.3)); else g.rect(x + k, y, 1, h, withAlpha(color, 0.3)); } };
// Something made of light: painted on its own sheet, then laid down with scan lines.
function hologram(g, paint, { frame = 0, alpha = 0.72 } = {}) {
  const l = picture(g.w, g.h);
  paint(l);
  for (let y = 0; y < g.h; y += 1) {
    const slip = (y + frame * 5) % 37 === 0 ? 2 : 0;
    for (let x = 0; x < g.w; x += 1) {
      const value = l.data[y * g.w + x];
      if (value >>> 24) g.px(x + slip, y, withAlpha(hexOf((value | 0xff000000) >>> 0), (y + frame) % 3 === 2 ? alpha * 0.45 : alpha));
    }
  }
}

Object.assign(SIGHT_ART, {
  holo: { looks: 3, frames: 8, draw(g, b, look, frame) {
    groundShadow(g, 41, 106, 27, 4);
    g.part((l) => { drum(l, 40, 101, 23, 6.6, 3, DUSK, "#544b86"); }); g.part((l) => { drum(l, 40, 97, 16, 4.6, 3, DUSK, "#2a2546"); });
    const c = [NEON.b, NEON.a, NEON.d][look];
    for (let i = 0; i < 46; i += 1) { const x = 17 + i; const y = Math.round(101 + 6.6 * Math.sqrt(Math.max(0, 1 - ((x - 40) / 23) ** 2)) + 1); g.px(x, y, (i + frame * 2) % 8 < 2 ? "#ffffff" : c); }
    ring(g, 40, 97, 11, 3, c, 1); g.rect(38, 96, 4, 2, "#ffffff");
    // the beam it stands in
    for (let y = 6; y < 96; y += 1) { const half = 8 + ((96 - y) / 90) * 27; for (let x = Math.round(40 - half); x < 40 + half; x += 1) if ((x + y) % 2 === 0) g.px(x, y, withAlpha(c, 0.05 + (Math.abs(x - 40) > half - 2 ? 0.16 : 0) + (y / 96) * 0.06)); }
    const t = (frame / 8) * Math.PI * 2;
    if (look === 0) hologram(g, (l) => { // a koi as big as a bus, going round and round
      for (let i = 0; i < 40; i += 1) { const k = i / 39; const [x, y] = [18 + k * 46, 44 + Math.sin(t + k * 3.4) * 7]; const r = Math.sin(Math.min(1, k * 1.25 + 0.12) * Math.PI) * 11 + 1; ball(l, x, y, 2.4, r, k > 0.18 && k < 0.36 || (k > 0.55 && k < 0.7) ? ["#c8402e", "#ff7a4a", "#ffc08a"] : ["#8fd8d0", "#dffcf6", "#ffffff"]); }
      const end = 44 + Math.sin(t + 3.4) * 7; const wag = Math.sin(t + 4) * 5;
      poly(l, [[61, end], [77, end - 13 + wag], [71, end + wag * 0.6], [76, end + 13 + wag]], "#ff7a4a"); poly(l, [[34, 36 + Math.sin(t + 1.6) * 7], [42, 20 + Math.sin(t + 1.8) * 7], [52, 34 + Math.sin(t + 2.4) * 7]], "#ff9a6a"); poly(l, [[31, 52 + Math.sin(t + 1) * 7], [28, 66 + Math.sin(t + 1) * 6], [39, 54 + Math.sin(t + 1.5) * 7]], "#dffcf6");
      l.rect(21, Math.round(41 + Math.sin(t) * 7), 3, 3, "#16121f"); l.px(21, Math.round(41 + Math.sin(t) * 7), "#ffffff"); stroke(l, 17, 47 + Math.sin(t) * 7, 11, 52 + Math.sin(t) * 7, "#ffc08a"); stroke(l, 18, 49 + Math.sin(t) * 7, 14, 56 + Math.sin(t) * 7, "#ffc08a");
    }, { frame });
    else if (look === 1) hologram(g, (l) => { // a singer: the whole city knows her
      const sway = Math.round(Math.sin(t) * 2);
      const hair = ["#8f2f62", "#ff5fa2", "#ffb0d4"]; const skin = ["#c87a8a", "#ffd0c4", "#fff0e8"];
      ball(l, 40 + sway, 30, 20, 24, hair); area(l, [[20 + sway, 30], [60 + sway, 30], [63, 78], [52, 84], [28, 84], [17, 78]], hair[1]); for (let x = 20; x < 62; x += 4) l.rect(x + sway, 34, 1, 44, hair[0]);
      area(l, [[33, 62], [47, 62], [60, 74], [62, 92], [18, 92], [20, 74]], "#3a2a6a"); l.rect(36, 56, 8, 12, skin[0]); area(l, [[33, 66], [47, 66], [40, 76]], skin[1]);
      ball(l, 40 + sway, 38, 13, 17, [skin[1], skin[1], skin[1]]); area(l, [[47 + sway, 26], [53 + sway, 32], [52 + sway, 46], [44 + sway, 55], [48 + sway, 44]], skin[0]); for (const x of [30, 46]) l.rect(x + sway, 43, 4, 2, "#ffa8b8"); l.rect(40 + sway, 42, 1, 3, skin[0]); area(l, [[26 + sway, 34], [27 + sway, 20], [40 + sway, 14], [53 + sway, 20], [54 + sway, 34], [48 + sway, 25], [38 + sway, 29], [31 + sway, 25]], hair[1]);
      const shut = frame === 5; for (const x of [32, 44]) { l.rect(x + sway, 37, 5, shut ? 1 : 4, shut ? hair[0] : "#2a8f88"); if (!shut) { l.rect(x + sway + 1, 37, 2, 2, "#ffffff"); } l.rect(x + sway - 1, 35, 7, 1, hair[0]); }
      const sing = frame % 4 < 2; ball(l, 40.5 + sway, 48, sing ? 3 : 4, sing ? 3 : 1.2, ["#c8305a", "#c8305a", "#ff8aa8"]); l.rect(56 + sway, 38, 3, 8, "#ffe07a"); l.rect(54, 52, 5, 3, "#4a4478"); stroke(l, 56, 54, 50, 72, "#4a4478", 2);
    }, { frame, alpha: 0.78 });
    else hologram(g, (l) => { // the planet they all talk about leaving for
      for (let y = 16; y < 76; y += 1) for (let x = 12; x < 70; x += 1) { const [dx, dy] = [(x + 0.5 - 40) / 27, (y + 0.5 - 46) / 27]; const d = dx * dx + dy * dy; if (d > 1) continue; const lon = Math.asin(Math.max(-1, Math.min(1, dx / Math.sqrt(Math.max(0.02, 1 - dy * dy))))) + t / 4; const n = smooth(Math.round(lon * 16 + 60), y, 9, 31); l.px(x, y, d > 0.9 ? "#ffffff" : n > 0.58 ? (dx > 0.3 ? "#b56a3a" : "#ffb07a") : n > 0.5 ? "#e0885a" : dx > 0.35 ? "#4a2f8a" : "#8b6fe0"); }
      for (let a = 0; a < 6.283; a += 0.03) { const [x, y] = [40 + Math.cos(a) * 38, 46 + Math.sin(a) * 9 - Math.cos(a) * 6]; if (Math.sin(a) > -0.1 || Math.abs(Math.cos(a)) > 0.7) l.rect(Math.round(x), Math.round(y), 2, 1, "#ffe07a"); }
      const a = t; l.rect(Math.round(40 + Math.cos(a) * 33), Math.round(30 + Math.sin(a) * 10), 3, 3, "#ffffff");
    }, { frame });
    halo(g, 40, 48, 38, c, 0.07);
    for (const [x, i] of [[20, 0], [57, 1]]) { g.part((l) => { l.rect(x, 97, 4, 7, "#544b86"); l.rect(x, 97, 4, 1, i ? NEON.c : c); }); }
    return g;
  } },

  arcade: { looks: 1, frames: 4, draw(g, b, look, frame) {
    groundShadow(g, 58, 77, 53, 2.6);
    g.part((l) => { fill(l, 4, 22, 104, 56, (x, y) => (y % 9 === 0 ? DUSK[0] : x % 26 === 4 ? DUSK[0] : DUSK[1])); l.rect(2, 19, 108, 4, DUSK[2]); });
    tint(g, 94, 22, 14, 56, INK, 0.3);
    // the invader on the roof hops
    const hop = frame & 1 ? 2 : 0;
    const INV = ["..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."];
    g.part((l) => { l.rect(16, 17 , 28, 3, DUSK[0]); }); g.part((l) => INV.forEach((row, j) => [...row].forEach((c, i) => c === "#" && l.rect(19 + i * 2, 1 + j * 2 + (hop ? 0 : 1), 2, 2, j < 3 ? "#c8fff4" : NEON.b)))); halo(g, 30, 9, 16, NEON.b, 0.14);
    // the sign: letter by letter
    g.part((l) => { l.rect(50, 1, 58, 17, "#16121f"); l.rect(58, 17, 2, 3, DUSK[2]); l.rect(98, 17, 2, 3, DUSK[2]); });
    for (const [x, y, w, h] of [[51, 2, 56, 1], [51, 16, 56, 1], [51, 2, 1, 15], [106, 2, 1, 15]]) g.rect(x, y, w, h, NEON.a);
    [..."ARCADE"].forEach((c, i) => { const on = frame === 3 || i % 3 !== frame; text(g, c, 56 + i * 8, 5, on ? [NEON.c, NEON.b, NEON.a][i % 3] : "#4a3f6a", { font: "5x7" }); });
    halo(g, 79, 9, 30, NEON.a, 0.1);
    // chasing bulbs under the eaves
    for (let x = 6; x < 107; x += 4) g.rect(x, 24, 2, 2, ((x >> 2) + frame) % 4 === 0 ? "#ffffff" : ((x >> 2) + frame) % 4 === 1 ? NEON.c : "#6b4a7a");
    // the big window: a row of cabinets, somebody just lost
    g.part((l) => { l.rect(8, 30, 60, 38, "#120e26"); });
    for (let x = 9; x < 67; x += 1) for (let y = 58; y < 67; y += 1) if (((x >> 2) + (y >> 2)) % 2) g.px(x, y, "#2a1f52");
    for (let i = 0; i < 5; i += 1) { const x = 10 + i * 11; const c = [NEON.a, NEON.b, NEON.c, NEON.d, "#ff7a4a"][i]; g.part((l) => { area(l, [[x, 64], [x, 36], [x + 8, 36], [x + 8, 64]], mix(c, "#1c1236", 0.55)); l.rect(x, 36, 8, 4, c); l.rect(x + 1, 42, 6, 6, "#0a0818"); l.rect(x, 50, 8, 3, mix(c, "#ffffff", 0.2)); }); for (let k = 0; k < 4; k += 1) g.px(x + 2 + ((k * 3 + frame * (i + 1)) % 4), 43 + ((k * 2 + frame + i) % 4), k & 1 ? c : "#ffffff"); g.rect(x + 2, 37, 4, 1, "#ffffff"); g.px(x + 2, 51, "#ff4a5a"); g.px(x + 5, 51, "#ffffff"); }
    for (const [x, c, h] of [[24, "#5a3a7a", "#ffcf4d"], [46, "#2a6f78", "#ff5fa2"]]) g.part((l) => { l.rect(x, 55, 6, 10, c); ball(l, x + 3, 52, 2.8, 2.8, ramp(h)); });
    if (frame < 2) { g.rect(54, 31, 13, 5, "#16121f"); word(g, "1UP", 60.5, 31, "#8aff9a"); }
    stroke(g, 12, 66, 26, 31, withAlpha("#ffffff", 0.12), 3); stroke(g, 40, 66, 54, 31, withAlpha("#ffffff", 0.1), 5);
    g.part((l) => { l.rect(6, 67, 64, 11, DUSK[2]); l.rect(6, 67, 64, 2, "#6a5fa0"); }); lineOf(g, 7, 74, 62, 1, NEON.b);
    // the doors, open; a prize machine and two bikes left outside
    g.part((l) => { l.rect(73, 32, 24, 46, DUSK[2]); l.rect(75, 35, 20, 43, "#1d1440"); l.rect(84, 35, 2, 43, DUSK[2]); }); for (let y = 36; y < 77; y += 1) { g.rect(76, y, 8, 1, withAlpha(NEON.a, 0.1 + ((y - 36) / 41) * 0.25)); g.rect(86, y, 8, 1, withAlpha(NEON.b, 0.1 + ((y - 36) / 41) * 0.25)); }
    lineOf(g, 73, 32, 24, 1, NEON.c); word(g, "OPEN", 85, 27, frame === 2 ? "#6a8a7a" : "#8aff9a");
    g.part((l) => { l.rect(98, 48, 10, 30, "#8f2f62"); l.rect(99, 52, 8, 12, "#bfeaff"); l.rect(98, 48, 10, 3, NEON.a); }); for (const [x, y, c] of [[100, 61, "#ffe07a"], [103, 62, "#ff5fa2"], [105, 60, "#6ff0dc"], [101, 58, "#9d7bff"]]) g.rect(x, y, 2, 2, c); g.rect(102 + (frame >> 1), 52, 1, 5, "#4a4f5a"); g.rect(100, 70, 6, 3, "#1d1440");
    g.part((l) => { ring(l, 34, 73, 3.8, 3.8, "#2b2b3a", 1.4); ring(l, 45, 73, 3.8, 3.8, "#2b2b3a", 1.4); stroke(l, 34, 73, 38, 67, NEON.c); stroke(l, 38, 67, 43, 68, NEON.c); stroke(l, 43, 67, 45, 73, NEON.c); l.rect(36, 65, 4, 1, "#c4cad2"); l.rect(42, 64, 3, 1, "#c4cad2"); });
    return g;
  } },

  stadium: { looks: 1, frames: 4, draw(g, b, look, frame) {
    groundShadow(g, 106, 138, 98, 4);
    // the far stand and the light that comes up from the pitch
    const [cx, cy] = [104, 64];
    for (let y = 0; y < 60; y += 1) for (let x = 30; x < 178; x += 1) { const k = ((x - 104) / 80) ** 2 + ((y - 62) / 54) ** 2; if (k < 1 && (x + y) % 2 === 0) g.px(x, y, withAlpha("#c8fff4", 0.16 * (1 - k))); }
    g.part((l) => { ball(l, cx, cy, 97, 36, DUSK); });
    for (let y = 30; y < 100; y += 1) for (let x = 8; x < 201; x += 1) {
      const [dx, dy] = [(x + 0.5 - cx) / 90, (y + 0.5 - 65) / 31]; const d = Math.sqrt(dx * dx + dy * dy); if (d > 1) continue;
      if (d > 0.56) { const tier = Math.floor((d - 0.56) * 22); const n = hash8(x, y, 9); const crowd = n > 70; const wave = Math.abs((((Math.atan2(dy, dx) / 6.283) * 4 + frame) % 4) - 1.6) < 0.4; g.px(x, y, tier % 3 === 2 ? "#1a1530" : crowd ? ["#ff5fa2", "#6ff0dc", "#ffe07a", "#e8d8ff", "#5a4a8a", "#4a3f78", "#4a3f78", "#3a3266"][(n >> (wave ? 4 : 1)) % (wave ? 4 : 8)] : "#2a2450"); } else g.px(x, y, Math.floor((x - 40) / 11) & 1 ? "#2f8a5a" : "#38a068");
    }
    ring(g, cx, 65, 90, 31, OUTLINE, 1); ring(g, cx, 65, 51, 18, "#ffffff", 1); g.rect(104, 48, 1, 35, "#e8fff0"); ring(g, 104.5, 65, 11, 5, "#e8fff0", 1);
    for (const [x, y, c] of [[70, 62, "#ff5fa2"], [86, 71, "#ff5fa2"], [97, 57, "#ff5fa2"], [120, 60, "#6ff0dc"], [132, 69, "#6ff0dc"], [112, 73, "#6ff0dc"], [142, 61, "#6ff0dc"]]) { g.rect(x + ((frame + x) & 1), y, 2, 3, c); g.px(x + ((frame + x) & 1), y - 1, "#ffd8b0"); g.rect(x, y + 3, 3, 1, withAlpha(INK, 0.4)); }
    g.rect(92 + frame * 5, 64 - (frame & 1), 2, 2, "#ffffff");
    // the near rim: a bowl of ribs and glass, a belt of light round it
    g.part((l) => { for (let x = 6; x < 202; x += 1) { const k = (x + 0.5 - cx) / 98; const top = 64 + 36 * Math.sqrt(Math.max(0, 1 - k * k)) * 0.94 - 6; const low = 97 + 41 * Math.sqrt(Math.max(0, 1 - k * k)); const u = Math.asin(Math.max(-1, Math.min(1, k))) * 22; const rib = Math.abs(u % 3) < 0.55; for (let y = Math.round(top); y < Math.min(140, low); y += 1) l.px(x, y, y < top + 4 ? DUSK[2] : rib ? "#6a5fa0" : k > 0.55 ? DUSK[0] : (y - Math.round(top)) % 9 === 8 ? DUSK[0] : DUSK[1]); } });
    for (let x = 9; x < 200; x += 1) { const k = (x + 0.5 - cx) / 98; const s = Math.sqrt(Math.max(0, 1 - k * k)); const y = 63 + 34 * s; const u = Math.asin(k) * 22; const c = [NEON.a, NEON.b, NEON.d, NEON.b][(Math.floor(u / 5) + 40 + frame) % 4]; g.rect(x, Math.round(y + 7), 1, 3, c); g.px(x, Math.round(y + 6), withAlpha(c, 0.4)); g.px(x, Math.round(y + 10), withAlpha(c, 0.4)); if (Math.abs(u % 3) > 1 && hash8(x >> 1, 4, 4) > 110) g.rect(x, Math.round(y + 16), 1, 4, "#ffe07a"); if (Math.abs(u % 3) > 1 && hash8(x >> 1, 7, 4) > 150) g.rect(x, Math.round(y + 25), 1, 4, "#8fb4ff"); }
    // four masts of floodlight
    for (const [x, y] of [[20, 14], [184, 14], [58, 4], [146, 4]]) { g.part((l) => { l.rect(x + 1, y + 8, 3, x < 40 || x > 160 ? 46 : 30, DUSK[1]); l.rect(x + 1, y + 8, 1, x < 40 || x > 160 ? 46 : 30, DUSK[2]); }); g.part((l) => { l.rect(x - 4, y, 13, 8, "#e8f4ff"); l.rect(x - 4, y + 2, 13, 1, "#8f95b0"); l.rect(x - 4, y + 5, 13, 1, "#8f95b0"); l.rect(x, y, 1, 8, "#8f95b0"); l.rect(x + 4, y, 1, 8, "#8f95b0"); }); halo(g, x + 2.5, y + 4, 16, "#dff2ff", 0.26); }
    // the screen over the entrance, the gates, the first ones in the queue
    g.part((l) => { l.rect(74, 88, 60, 23, "#16121f"); l.rect(74, 88, 60, 1, NEON.a); l.rect(74, 110, 60, 1, NEON.a); }); word(g, "NIGHT CUP", 104, 91, frame === 1 ? "#ffffff" : NEON.c); text(g, "2", 86, 100, NEON.a, { font: "5x7" }); text(g, "1", 117, 100, NEON.b, { font: "5x7" }); word(g, frame & 1 ? "88:88" : "71:04", 104, 101, "#8aff9a");
    g.part((l) => { l.rect(76, 114, 56, 27, DUSK[2]); l.rect(76, 114, 56, 2, "#8a7fc0"); }); for (const x of [80, 94, 108, 121]) { g.part((l) => { l.rect(x, 119, 8, 22, "#120e26"); }); for (let y = 120; y < 140; y += 1) g.rect(x, y, 8, 1, withAlpha("#ffcf8a", ((y - 118) / 22) * 0.5)); lineOf(g, x, 118, 8, 1, x === 94 ? "#ff4a5a" : "#8aff9a"); }
    for (const [x, c, h] of [[82, "#c23a78", "#3a2a4a"], [111, "#2a7f88", "#ffcf4d"], [124, "#5a4ab0", "#7a4a2a"]]) g.part((l) => { l.rect(x, 131, 5, 9, c); ball(l, x + 2.5, 129, 2.4, 2.4, ramp(h)); });
    for (const x of [40, 160]) { g.part((l) => { l.rect(x, 108, 1, 24, "#8f95b0"); }); for (let i = 0; i < 9; i += 1) g.rect(x + 1 + (i >> 2), 108 + i, 7 - ((i + frame) & 1), 1, x < 100 ? NEON.a : NEON.b); }
    return g;
  } },

  serverfarm: { looks: 1, frames: 4, slow: 1, draw(g, b, look, frame) {
    groundShadow(g, 58, 69, 53, 2.6);
    g.part((l) => { fill(l, 4, 26, 104, 44, (x, y) => (y < 29 ? DUSK[2] : x % 26 === 3 ? DUSK[0] : DUSK[1])); });
    tint(g, 98, 28, 10, 43, INK, 0.3);
    // the roof: fans that never stop, pipes white with frost
    g.part((l) => { area(l, [[2, 28], [8, 14], [104, 14], [110, 28]], "#2a2546"); l.rect(8, 14, 96, 1, "#544b86"); });
    for (let i = 0; i < 4; i += 1) { const x = 21 + i * 23; g.part((l) => { drum(l, x, 13, 9, 3.6, 7, DUSK, "#120e26"); }); const a = (frame / 4) * Math.PI + i; for (let k = 0; k < 2; k += 1) stroke(g, x + Math.cos(a + k * 1.57) * 7, 13 + Math.sin(a + k * 1.57) * 2.6, x - Math.cos(a + k * 1.57) * 7, 13 - Math.sin(a + k * 1.57) * 2.6, "#8f95b0"); ring(g, x, 13, 8.6, 3.4, NEON.b, 0.8); }
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 3; k += 1) { const age = (k + frame / 4) % 3; g.rect(17 + i * 23 + Math.round(age * 1.6), Math.round(8 - age * 3), 6 - k, 1, withAlpha("#dff2ff", 0.5 - age * 0.14)); }
    // racks behind glass: every light is somebody's message
    for (let i = 0; i < 6; i += 1) { const x = 8 + i * 13 + (i > 2 ? 21 : 0); if (x > 96) continue; g.part((l) => { l.rect(x, 32, 11, 33, "#120e26"); l.rect(x, 32, 11, 1, "#6a5fa0"); }); for (let y = 35; y < 63; y += 3) { g.rect(x + 1, y, 9, 2, "#241f42"); for (let k = 0; k < 4; k += 1) { const n = hash8(x + k, y, 3); const on = (n + frame * (3 + (n & 3))) % 7 < 4; g.px(x + 2 + k * 2, y, on ? [NEON.b, "#8aff9a", NEON.c, "#ff4a5a"][n > 240 ? 3 : n % 3] : "#3a3266"); } } }
    // the airlock in the middle, a cable as thick as an arm goes into the ground
    g.part((l) => { l.rect(46, 30, 20, 40, DUSK[2]); l.rect(49, 36, 14, 34, "#bfeaff"); l.rect(55, 36, 2, 34, DUSK[1]); }); for (let y = 37; y < 69; y += 1) g.rect(49, y, 14, 1, withAlpha("#3d8fd8", 0.5 - ((y - 37) / 32) * 0.4)); g.part((l) => { l.rect(47, 27, 18, 7, "#16121f"); }); word(g, ["-40 C", "-40 C", "-41 C", "-41 C"][frame], 56, 28, "#8fe3ff");
    g.part((l) => { l.rect(64, 50, 3, 5, "#16121f"); }); g.rect(65, 51, 1, 1, frame & 1 ? "#8aff9a" : "#ff4a5a");
    for (const [y, c] of [[66, NEON.b], [67, NEON.d]]) for (let x = 5; x < 107; x += 1) if (x < 45 || x > 67) g.px(x, y, (x + frame * 3) % 16 < 3 ? "#ffffff" : c);
    g.part((l) => { l.rect(84, 58, 14, 12, "#544b86"); l.rect(84, 58, 14, 2, "#8a7fc0"); l.rect(87, 62, 8, 5, "#120e26"); }); g.rect(88, 63, 1 + frame * 2, 1, "#8aff9a"); g.rect(88, 65, 5, 1, NEON.c);
    for (const x of [8, 40, 72, 100]) { for (let i = 0; i < 4; i += 1) g.rect(x + i, 29 + i, 1, 1 + (hash8(x, i, 2) & 3), withAlpha("#dff2ff", 0.8)); }
    flat(g, (l) => { ball(l, 56, 71, 14, 1.4, ["#8fb4d8", "#c8e4f8", "#ffffff"]); }, { outline: false });
    cat(g, 74, 63, "#3a3a5a");
    return g;
  } },

  shrine: { looks: 1, frames: 4, slow: 1.5, draw(g, b, look, frame) {
    const red = ramp("#d8402e");
    groundShadow(g, 34, 61, 28, 2.6);
    // a cherry tree made of light leans over it
    hologram(g, (l) => { stroke(l, 54, 40, 50, 20, "#ff9ac8", 2); for (const [x, y, r] of [[48, 13, 10], [58, 18, 7], [39, 10, 7]]) ball(l, x, y, r, r * 0.7, ["#c23a78", "#ff7ab8", "#ffd0e6"], 0.9, x); }, { frame, alpha: 0.6 });
    for (let i = 0; i < 6; i += 1) { const k = (i * 9 + frame * 5) % 44; g.rect(36 + ((i * 13 + k) % 26), 14 + k, 1, 1, "#ffb0d4"); }
    // the little hall on its stone
    g.part((l) => { block(l, 6, 50, 52, 12, 4, ramp("#5a5480")); }); g.part((l) => { block(l, 20, 57, 24, 6, 2, ramp("#6a6494")); });
    g.part((l) => { fill(l, 14, 32, 36, 20, "#2a1a34"); for (const x of [14, 24, 38, 47]) tube(l, x, 32, 3, 20, red); });
    g.part((l) => { l.rect(28, 36, 9, 15, "#ffcf6a"); l.rect(28, 36, 9, 1, "#fff1a8"); l.rect(32, 36, 1, 15, "#8a4a2a"); }); g.part((l) => { ball(l, 32.5, 43, 2.4, 2.4, ["#8fb4ff", "#dff2ff", "#ffffff"]); });
    g.part((l) => { area(l, [[5, 35], [16, 22], [48, 22], [59, 35], [54, 34], [10, 34]], (x, y) => (x % 4 === 0 ? "#1a3a4a" : "#2a5a6a")); l.rect(14, 20, 36, 3, "#3a7a8a"); }); g.px(4, 34, "#ffcf4d"); g.px(59, 34, "#ffcf4d"); lineOf(g, 11, 35, 42, 1, NEON.a, frame !== 2);
    // the straw rope with its paper, the box for coins
    for (let x = 17; x < 48; x += 1) g.rect(x, 37 + Math.round(Math.sin(((x - 17) / 30) * Math.PI) * 3), 1, 2, x & 1 ? "#d8b87a" : "#a88a4a"); for (const x of [21, 27, 39, 44]) g.rect(x, 41, 2, 4, "#ffffff");
    g.part((l) => { l.rect(27, 49, 12, 7, "#7a4a2a"); l.rect(27, 49, 12, 2, "#a8703a"); for (let x = 29; x < 38; x += 2) l.rect(x, 49, 1, 1, "#2b1a14"); });
    // the gate before it, two foxes, lanterns
    g.part((l) => { tube(l, 8, 20, 4, 42, red); tube(l, 52, 20, 4, 42, red); l.rect(7, 57, 6, 5, "#2b2333"); l.rect(51, 57, 6, 5, "#2b2333"); l.rect(6, 24, 52, 3, red[1]); l.rect(6, 24, 52, 1, red[2]); area(l, [[1, 13], [6, 16], [58, 16], [63, 13], [61, 19], [3, 19]], red[1]); area(l, [[1, 12], [6, 14], [58, 14], [63, 12], [63, 14], [58, 17], [6, 17], [1, 14]], "#2b2333"); l.rect(30, 18, 5, 7, "#2b2333"); }); g.rect(32, 20, 1, 4, "#ffcf4d");
    for (const [x, flip] of [[15, false], [43, true]]) { g.part((l) => { const f = (i) => (flip ? x + 6 - i : x + i); l.rect(x, 54, 7, 6, "#5a5480"); for (const [i, j, w, h] of [[1, 47, 4, 7], [0, 44, 4, 4], [5, 48, 2, 5]]) l.rect(flip ? f(i + w - 1) : f(i), j, w, h, "#e8e4f4"); l.px(f(0), 43, "#e8e4f4"); l.px(f(3), 43, "#e8e4f4"); }); g.rect(flip ? x + 3 : x + 2, 48, 2, 2, "#d8402e"); }
    for (const x of [11, 52]) { g.part((l) => { ball(l, x, 32, 3, 4, ["#c23a2a", "#ff7a4a", "#ffd08a"]); l.rect(x - 1, 27, 2, 2, "#2b2333"); }); halo(g, x, 32, 7, "#ff7a4a", 0.2 + (frame & 1) * 0.04); }
    cat(g, 30, 57, "#f0e8e0");
    return g;
  } },

  vending: { looks: 5, frames: (place, look) => [[0, 0, 0, 3], [0, 0, 2, 3], [0, 1, 0, 3], [0, 0, 2, 3], [0, 0, 0, 3]][look], slow: 1.5, draw(g, b, look, frame) {
    const [body, light] = [["#c23a78", NEON.a], ["#2a7f88", NEON.b], ["#5a4ab0", NEON.d], ["#c8902e", NEON.c], ["#d8dce8", "#8fb4ff"]][look];
    const c = ramp(body);
    groundShadow(g, 9, 29, 7, 1.6);
    g.part((l) => { l.rect(1, 6, 13, 24, c[1]); l.rect(1, 6, 13, 1, c[2]); l.rect(1, 6, 1, 24, c[2]); l.rect(13, 6, 1, 24, c[0]); l.rect(2, 28, 11, 2, c[0]); });
    const flick = look === 2 && frame === 1;
    g.part((l) => { l.rect(3, 8, 8, 12, flick ? "#4a4478" : "#f4f8ff"); });
    if (!flick) for (let y = 0; y < 3; y += 1) for (let x = 0; x < 3; x += 1) { const k = ["#ff5fa2", "#3d8fd8", "#ffcf4d", "#4fae7a", "#ff7a4a"][(x * 2 + y * 3 + look) % 5]; g.rect(3 + x * 3, 9 + y * 4, 2, 3, k); g.px(3 + x * 3, 9 + y * 4, "#ffffff"); }
    g.rect(12, 9, 1, 2, "#8aff9a"); g.rect(12, 12, 1, 3, "#16121f"); g.rect(3, 22, 8, 4, "#16121f"); if (look % 2 && frame > 1) g.rect(5, 24, 3, 2, "#ff5fa2");
    word(g, ["POP", "TEA", "ZAP", "HOT", "ICE"][look], 7.5, 0, frame === 3 ? "#ffffff" : light);
    halo(g, 7, 13, 11, light, 0.12);
    if (look === 3) flat(g, (l) => { l.rect(11, 30, 4, 2, "#ff7a4a"); }, { outline: false });
    return g;
  } },

  tramstop: { looks: 2, frames: [0, 1, 2, 0], slow: 4, draw(g, b, look, frame) {
    const c = look ? NEON.a : NEON.b;
    groundShadow(g, 33, 41, 28, 2);
    g.part((l) => { l.rect(5, 39, 54, 3, DUSK[2]); l.rect(5, 41, 54, 1, DUSK[0]); });
    g.part((l) => { l.rect(9, 11, 46, 28, "#2a2f58"); }); for (let y = 12; y < 39; y += 1) g.rect(10, y, 44, 1, withAlpha("#8fb4ff", 0.12 + ((y - 12) / 27) * 0.16)); for (const x of [24, 40]) g.rect(x, 11, 1, 28, DUSK[2]); stroke(g, 13, 36, 21, 14, withAlpha("#ffffff", 0.3), 2);
    g.part((l) => { tube(l, 6, 8, 3, 34, DUSK); tube(l, 55, 8, 3, 34, DUSK); });
    g.part((l) => { area(l, [[2, 10], [6, 3], [60, 5], [62, 11]], DUSK[1]); area(l, [[3, 7], [6, 3], [60, 5], [61, 8]], DUSK[2]); }); lineOf(g, 4, 11, 57, 1, c);
    g.part((l) => { l.rect(42, 14, 11, 16, "#120e26"); }); word(g, "9", 47.5, 15, c); for (let i = 0; i < 3; i += 1) g.rect(44, 22 + i * 2, 7 - ((i + frame) % 3) * 2, 1, i === frame % 3 ? "#ffffff" : "#6a5fa0");
    g.part((l) => { l.rect(12, 31, 26, 3, "#6a5fa0"); l.rect(12, 31, 26, 1, "#a49ad8"); l.rect(14, 34, 2, 6, DUSK[0]); l.rect(34, 34, 2, 6, DUSK[0]); });
    if (look) g.part((l) => { l.rect(27, 26, 6, 5, "#8f2f62"); l.rect(28, 24, 4, 2, "#ffcf4d"); }); else g.part((l) => { l.rect(16, 22, 6, 10, "#3d4a8a"); ball(l, 19, 20, 2.8, 2.8, ramp("#c97f4e")); l.rect(16, 31, 8, 2, "#2b2b4a"); l.rect(22, 32, 2, 7, "#2b2b4a"); });
    g.part((l) => { l.rect(27, 0, 14, 7, "#16121f"); }); word(g, "TRAM", 34, 1, frame === 1 ? "#ffffff" : NEON.c);
    flat(g, (l) => { l.rect(2, 44, 60, 1, "#6b6390"); l.rect(2, 47, 60, 1, "#6b6390"); }, { outline: false });
    halo(g, 34, 25, 20, c, 0.07);
    return g;
  } },

  ferris: { looks: 1, frames: 12, slow: 1.4, draw(g, b, look, frame) {
    const [cx, cy, r] = [56, 53, 47];
    groundShadow(g, 58, 123, 42, 3.4);
    const turn = (frame / 12) * (Math.PI / 6);
    // far rim, spokes of light, near rim
    g.part((l) => { stroke(l, cx + 3, cy, 34, 112, DUSK[0], 3); stroke(l, cx + 3, cy, 84, 112, DUSK[0], 3); });
    g.part((l) => { ring(l, cx + 2, cy, r - 3, r - 3, "#3b3460", 1.6); });
    for (let i = 0; i < 12; i += 1) { const a = turn + (i * Math.PI) / 6; const c = [NEON.a, NEON.b, NEON.c][(i + 0) % 3]; stroke(g, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, "#544b86", 1); for (let k = 8; k < r - 3; k += 5) g.px(Math.round(cx + Math.cos(a) * k), Math.round(cy + Math.sin(a) * k), (k / 5 + frame) % 4 < 1.2 ? "#ffffff" : c); }
    g.part((l) => { ring(l, cx, cy, r, r, "#6a5fa0", 2); ring(l, cx, cy, r - 9, r - 9, "#544b86", 1.2); });
    for (let i = 0; i < 72; i += 1) { const a = (i / 72) * Math.PI * 2 + turn; g.px(Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), (i + frame) % 6 < 2 ? NEON.a : (i + frame) % 6 < 4 ? NEON.b : NEON.c); }
    // cabins always hang upright; in one of them two people kiss
    for (let i = 0; i < 12; i += 1) { const a = turn + (i * Math.PI) / 6; const [x, y] = [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)]; const c = ramp(["#c23a78", "#2a7f88", "#c8902e", "#5a4ab0"][i % 4]); g.part((l) => { l.rect(x - 4, y + 1, 9, 8, c[1]); l.rect(x - 4, y + 1, 9, 2, c[2]); l.rect(x - 3, y + 4, 7, 3, i % 5 === 2 ? "#ffe07a" : "#1a1440"); }); if (i === 7) { g.rect(x - 1, y + 5, 1, 2, "#3a2a4a"); g.rect(x + 1, y + 5, 1, 2, "#c8402e"); } }
    g.part((l) => { stroke(l, cx, cy, 24, 116, DUSK[2], 4); stroke(l, cx, cy, 88, 116, DUSK[1], 4); stroke(l, 38, 88, 74, 88, DUSK[1], 2); });
    for (let k = 0; k < 9; k += 1) { g.px(Math.round(cx - k * 3.5), cy + 6 + k * 7, (k + frame) % 3 ? NEON.a : "#ffffff"); g.px(Math.round(cx + k * 3.5), cy + 6 + k * 7, (k + frame) % 3 ? NEON.b : "#ffffff"); }
    g.part((l) => { ball(l, cx, cy, 7, 7, DUSK); ball(l, cx, cy, 4, 4, ["#c23a78", "#ff5fa2", "#ffd0e4"]); }); halo(g, cx, cy, 14, NEON.a, 0.16);
    // the platform, its booth, the rope for the queue
    g.part((l) => { block(l, 15, 112, 82, 14, 5, DUSK); }); lineOf(g, 17, 122, 78, 1, NEON.b); for (let x = 48; x < 66; x += 1) for (const y of [113, 115]) g.px(x, y, NEON.c);
    g.part((l) => { l.rect(76, 95, 16, 21, "#5a4ab0"); l.rect(76, 95, 16, 1, "#a49ad8"); area(l, [[73, 97], [76, 90], [92, 90], [95, 97]], NEON.a); l.rect(79, 101, 10, 7, "#ffe07a"); }); g.rect(83, 103, 3, 5, "#3a2a4a"); word(g, "UP", 84.5, 110, "#ffffff");
    for (const x of [20, 30, 40]) g.part((l) => { l.rect(x, 107, 2, 8, "#ffcf4d"); }); stroke(g, 21, 109, 31, 109, "#c8305a"); stroke(g, 31, 109, 41, 109, "#c8305a");
    for (const [x, c, h] of [[25, "#2a7f88", "#e8d8ff"], [35, "#8f2f62", "#3a2a4a"]]) g.part((l) => { l.rect(x, 106, 5, 8, c); ball(l, x + 2.5, 104, 2.4, 2.4, ramp(h)); });
    return g;
  } },
});

// ---------------------------------------------------------------- the moon

const HULL = ["#8f95a6", "#dfe2ea", "#ffffff"];
const DUST = ["#6d717e", "#8b8f9c", "#a6aab6"];
const FOIL = ["#8a5a1a", "#e0a63a", "#fff1a8"];
const foil = (seed) => (x, y) => { const n = hash8((x + y) >> 2, (x - y + 64) >> 2, seed); return n > 200 ? FOIL[2] : n > 90 ? FOIL[1] : n > 40 ? "#b5782a" : FOIL[0]; };
const crater = (g, x, y, rx, ry) => { flat(g, (l) => { ball(l, x, y, rx, ry, [DUST[0], DUST[0], DUST[0]]); ball(l, x + 1, y + 1, rx - 1, ry - 0.8, [mix(DUST[0], INK, 0.35), mix(DUST[0], INK, 0.35), DUST[0]]); }, { outline: false }); };
export const cross = (g, x, y, color) => { g.rect(x + 1, y, 1, 3, color); g.rect(x, y + 1, 3, 1, color); };

Object.assign(SIGHT_ART, {
  lander: { looks: 1, frames: [0, 1, 1, 1], slow: 3, draw(g, b, look, frame) {
    groundShadow(g, 34, 59, 27, 4);
    crater(g, 32, 58, 13, 3);
    // the stage that stayed: gold foil on four legs
    for (const [x0, x1] of [[20, 9], [44, 55]]) g.part((l) => { stroke(l, x0, 36, x1, 60, HULL[0], 2); stroke(l, x0 + (x1 < 32 ? 4 : -4), 47, x1, 58, HULL[0], 1); drum(l, x1, 60, 3.6, 1.4, 1, FOIL, FOIL[2]); });
    g.part((l) => { area(l, [[25, 48], [39, 48], [42, 56], [22, 56]], "#5a5e6c"); l.rect(23, 55, 19, 1, "#2b2f3c"); });
    g.part((l) => { area(l, [[14, 34], [22, 30], [42, 30], [50, 34], [50, 46], [43, 50], [21, 50], [14, 46]], foil(4)); });
    shadow(g, [[44, 30], [50, 34], [50, 46], [43, 50]], 0.3);
    g.part((l) => { l.rect(27, 33, 10, 14, "#2b2f3c"); l.rect(28, 34, 8, 12, "#3d4256"); }); for (let i = 0; i < 4; i += 1) g.rect(29, 36 + i * 3, 6, 1, "#c9cdd8");
    for (const [i, w] of [[0, 8], [1, 8], [2, 8]]) g.part((l) => l.rect(28, 47 + i * 4, w, 2, HULL[1]));
    // the cabin above it, empty for a hundred years
    g.part((l) => { area(l, [[20, 30], [17, 22], [22, 12], [42, 12], [47, 22], [44, 30]], (x, y) => (x < 24 ? HULL[2] : x > 40 ? HULL[0] : (x + y) % 13 === 0 ? "#b9bdc9" : HULL[1])); });
    g.part((l) => { area(l, [[23, 16], [30, 17], [29, 23], [22, 22]], "#1d2a44"); area(l, [[41, 16], [34, 17], [35, 23], [42, 22]], "#1d2a44"); }); g.rect(24, 18, 3, 1, "#8fe3ff"); g.rect(36, 18, 3, 1, "#8fe3ff");
    g.part((l) => { l.rect(28, 24, 8, 6, "#b9bdc9"); l.rect(27, 8, 10, 5, HULL[1]); ball(l, 44, 8, 4.4, 3.4, HULL); l.rect(43, 10, 1, 3, HULL[0]); stroke(l, 23, 12, 19, 3, HULL[0]); });
    g.part((l) => ball(l, 19, 3, 1.4, 1.4, frame === 0 ? ["#ff5a4a", "#ff8a7a", "#ffffff"] : ["#8a2a24", "#8a2a24", "#a83a30"])); if (frame === 0) halo(g, 19, 3, 6, "#ff5a4a", 0.3);
    g.rect(24, 26, 3, 2, "#3d7bd9"); g.rect(37, 26, 3, 2, "#c8402e");
    // the ladder, the first steps, a golf ball
    ladder(g, 11, 40, 8, 60, "#c9cdd8", 4);
    prints(g, [[4, 61], [2, 63], [14, 62], [18, 63], [24, 62], [30, 63]], "#3a3d48", 0.6);
    g.part((l) => { l.rect(47, 52, 6, 7, HULL[1]); l.rect(47, 52, 6, 1, HULL[2]); l.rect(48, 54, 4, 2, "#8fe3ff"); });
    flat(g, (l) => { l.rect(38, 61, 2, 2, "#ffffff"); }, { outline: false });
    return g;
  } },

  crashed: { looks: 1, frames: [0, 1, 0, 3, 4, 3], draw(g, b, look, frame) {
    // the furrow it cut, then what's left of it
    flat(g, (l) => { ball(l, 72, 57, 68, 6, [mix(DUST[0], INK, 0.3), DUST[0], DUST[0]]); }, { outline: false });
    groundShadow(g, 74, 59, 64, 3.4);
    const plate = (x, y) => (x % 15 === 0 || y % 9 === 0 ? "#aab0be" : hash8(Math.floor(x / 15), Math.floor(y / 9), 6) > 200 ? "#b9bdc9" : y > 50 ? "#a2a8b8" : y < 32 ? HULL[2] : HULL[1]);
    // the tail lies on its side with its engines dark but one
    g.part((l) => { area(l, [[102, 58], [98, 40], [104, 26], [126, 20], [134, 30], [137, 50], [130, 61], [110, 62]], plate); });
    shadow(g, [[100, 48], [138, 44], [137, 52], [130, 62], [108, 62]], 0.24);
    for (const [x, y, r] of [[133, 29, 5], [136, 42, 5.4], [131, 54, 5]]) { g.part((l) => { ball(l, x, y, r, r, ["#2b2f3c", "#5a5e6c", "#8f95a6"]); ball(l, x + 0.6, y, r * 0.6, r * 0.6, y === 42 ? ["#c4501a", "#ff8a1a", "#ffe07a"] : ["#16121f", "#16121f", "#2b2f3c"]); }); } halo(g, 136, 42, 6 + (frame & 1), "#ff8a1a", 0.26);
    g.part((l) => { area(l, [[104, 26], [96, 4], [103, 2], [122, 21]], (x, y) => (y < 9 ? "#f08a3c" : x < 105 ? HULL[2] : HULL[1])); });
    // torn open: frames, cables, a red light that still turns
    g.part((l) => { area(l, [[88, 60], [84, 48], [90, 40], [96, 32], [103, 28], [106, 40], [104, 60]], "#1d1a2a"); }); for (const [x0, y0, x1, y1] of [[88, 46, 104, 38], [90, 54, 105, 50], [95, 34, 97, 60]]) stroke(g, x0, y0, x1, y1, "#6d7286");
    for (const [x, c, n] of [[92, "#f08a3c", 9], [96, "#8fe3ff", 12], [100, "#ffcf4d", 7]]) for (let k = 0; k < n; k += 1) g.px(x + Math.round(Math.sin(k * 0.7 + x) * 1.6), 40 + k, c);
    g.part((l) => { l.rect(94, 44, 4, 3, frame < 3 ? "#ff5a4a" : "#7a2a24"); }); if (frame < 3) halo(g, 96, 45, 12, "#ff5a4a", 0.3);
    if (frame === 1 || frame === 4) for (let i = 0; i < 7; i += 1) g.px(90 + ((i * 5 + frame * 7) % 12), 52 + ((i * 7 + frame) % 8), i & 1 ? "#ffffff" : "#8fe3ff");
    // the nose went on alone for a while
    g.part((l) => { area(l, [[6, 53], [10, 42], [22, 32], [44, 26], [70, 26], [80, 32], [76, 40], [82, 46], [76, 54], [80, 61], [18, 62]], plate); });
    shadow(g, [[6, 53], [80, 50], [80, 62], [16, 62]], 0.22);
    g.part((l) => { area(l, [[17, 40], [27, 32], [40, 29], [40, 39], [24, 43]], "#1d3a5a"); }); area(g, [[19, 40], [27, 34], [31, 33], [24, 41]], "#8fe3ff"); stroke(g, 32, 31, 35, 40, "#dff6ff"); stroke(g, 35, 40, 30, 41, "#dff6ff");
    g.part((l) => { area(l, [[44, 48], [80, 44], [81, 48], [45, 52]], "#f08a3c"); }); word(g, "LOX-1", 58, 31, "#3d7bd9");
    g.part((l) => { l.rect(50, 39, 10, 16, "#16121f"); l.rect(60, 38, 9, 3, HULL[2]); }); g.rect(52, 42, 6, 11, "#2b2333"); // the hatch was opened from inside
    stroke(g, 54, 50, 53, 61, "#e8d8b0"); prints(g, [[52, 61], [47, 62], [42, 61], [37, 62], [31, 61]], "#3a3d48", 0.6);
    for (const [x0, y0, x1, y1] of [[70, 28, 74, 36], [74, 36, 71, 42], [14, 46, 22, 50]]) stroke(g, x0, y0, x1, y1, "#5a5e6c");
    // pieces, dust heaped against the hull
    g.part((l) => { area(l, [[84, 60], [88, 53], [93, 61]], HULL[1]); }); g.part((l) => { l.rect(114, 58, 9, 4, "#8f95a6"); l.rect(114, 58, 9, 1, HULL[2]); });
    for (const [x, y, r] of [[10, 60, 6], [30, 61, 8], [70, 61, 7], [126, 61, 8]]) g.part((l) => ball(l, x, y, r, 2.6, DUST), { outline: DUST[0] });
    return g;
  } },

  bigdish: { looks: 1, frames: 6, slow: 2, draw(g, b, look, frame) {
    groundShadow(g, 50, 90, 26, 4);
    g.part((l) => { drum(l, 48, 82, 23, 7, 5, HULL, "#c9cdd8"); }); for (let x = 28; x < 68; x += 6) g.rect(x, Math.round(85 + 7 * Math.sqrt(1 - ((x - 48) / 23) ** 2)), 3, 2, "#f08a3c");
    // the fork that turns it
    g.part((l) => { area(l, [[38, 84], [41, 60], [55, 60], [58, 84]], (x) => (x < 43 ? HULL[2] : x > 53 ? HULL[0] : HULL[1])); l.rect(44, 72, 8, 12, "#4a4f62"); }); g.rect(46, 75, 4, 3, "#8fe3ff");
    g.part((l) => { stroke(l, 42, 62, 34, 46, HULL[0], 4); stroke(l, 54, 62, 62, 48, HULL[0], 4); });
    // the dish looks up and to the left; its inside is a slow curve of panels
    const tilt = (x, y) => [x * 0.94 - y * 0.34, x * 0.34 + y * 0.94];
    const [cx, cy] = [47, 36];
    const inside = (rx, ry, ox = 0, oy = 0) => (paint) => { for (let y = 0; y < 82; y += 1) for (let x = 0; x < 96; x += 1) { const [u, v] = tilt(x + 0.5 - cx - ox, y + 0.5 - cy - oy); const d = (u / rx) ** 2 + (v / ry) ** 2; if (d <= 1) paint(x, y, u / rx, v / ry, d); } };
    g.part((l) => inside(45, 34, 3, 4)((x, y, u) => l.px(x, y, u > 0.3 ? "#6d7286" : "#8f95a6")));
    g.part((l) => inside(45, 33)((x, y, u, v, d) => { const rad = Math.sqrt(d); const seam = Math.abs((rad * 5) % 1) < 0.07 * (1 / Math.max(0.3, rad)) || Math.abs((((Math.atan2(v, u) + 7) * 14) / 6.283) % 1) < 0.05 / Math.max(0.2, rad); const lum = u * 0.5 + v * 0.62; l.px(x, y, d > 0.92 ? HULL[2] : seam ? "#a9aebd" : lum > 0.45 ? HULL[2] : lum > 0.05 ? "#e8eaf1" : lum > -0.35 ? "#cfd3de" : "#b4b9c7"); }));
    // three arms hold the ear
    const [fx, fy] = [30, 14];
    g.part((l) => { for (const [x, y] of [[20, 38], [58, 14], [62, 54]]) stroke(l, x, y, fx, fy, "#6d7286", 1); }); g.part((l) => { ball(l, fx, fy, 5, 5, ["#c46a24", "#f08a3c", "#ffc890"]); ball(l, fx + 2, fy + 2, 2, 2, IRON); });
    for (let k = 1; k < 4; k += 1) { const age = (k + frame / 6) % 3; const r = 7 + age * 6; for (let a = 3.3; a < 4.9; a += 0.09) { const [x, y] = [fx + Math.cos(a) * r, fy + Math.sin(a) * r]; if (y >= 0 && x >= 0) g.px(Math.round(x), Math.round(y), withAlpha("#8fe3ff", 0.8 - age * 0.24)); } }
    g.part((l) => { l.rect(65, 78, 9, 9, HULL[1]); l.rect(65, 78, 9, 1, HULL[2]); l.rect(67, 81, 5, 3, "#16202e"); }); g.rect(68, 82, 1 + (frame % 3), 1, "#8aff9a");
    if (frame & 1) g.rect(47, 87, 2, 2, "#ff5a4a");
    g.part((l) => { l.rect(26, 84, 6, 4, "#f08a3c"); l.rect(26, 84, 6, 1, "#ffc890"); }); // a stool, for listening
    return g;
  } },

  solar: { looks: 3, draw(g, b, look) {
    groundShadow(g, 34, 28, 30, 2.4);
    for (const x of [10, 32, 54]) g.part((l) => { l.rect(x, 18, 3, 10, HULL[0]); l.rect(x - 3, 26, 9, 2, HULL[1]); });
    g.part((l) => { area(l, [[6, 3], [62, 3], [58, 21], [2, 21]], (x, y) => { const u = x + (y - 3) * 0.22; return Math.round(u) % 14 < 1 ? HULL[2] : y === 12 || y === 3 || y === 20 ? HULL[1] : Math.round(u) % 7 === 0 || y % 4 === 0 ? "#3d6ab0" : (u + y * 1.6) % 42 < 9 ? "#5f9fe8" : "#1f3f86"; }); });
    if (look === 1) { g.part((l) => { l.rect(2, 21, 13, 0, "#000000"); }); area(g, [[34, 4], [46, 4], [45, 11], [33, 11]], "#16202e"); stroke(g, 36, 5, 44, 10, "#5a5e6c"); }
    if (look === 2) { flat(g, (l) => { ball(l, 48, 27, 7, 2, DUST); }, { outline: false }); g.part((l) => { l.rect(44, 14, 1, 12, "#c9cdd8"); l.rect(41, 24, 7, 3, "#f08a3c"); }); }
    for (let x = 6; x < 58; x += 1) if (hash8(x >> 1, look, 3) > 170) g.rect(x - 2, 20, 1, 1, DUST[2]);
    g.rect(31, 24, 5, 1, "#3d7bd9");
    return g;
  } },

  greenhouse: { looks: 1, frames: 2, slow: 6, draw(g, b, look, frame) {
    groundShadow(g, 50, 61, 45, 3);
    const roofY = (x) => 6 + 26 * (1 - Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 48) / 45) ** 2)));
    // the light inside is pink, and everything in it green
    for (let x = 4; x < 92; x += 1) for (let y = Math.round(roofY(x)); y < 56; y += 1) g.px(x, y, y < 18 ? "#6a4a7a" : y < 34 ? "#8a5a88" : "#5a3f66");
    for (const x of [16, 34, 52, 70]) { g.rect(x, 17, 12, 2, "#ffd0f0"); for (let y = 19; y < 44; y += 1) g.rect(x - ((y - 19) >> 2), y, 12 + ((y - 19) >> 1), 1, withAlpha("#ff9ae0", 0.16)); }
    for (const [x, y, k] of [[10, 44, 0], [22, 42, 1], [34, 44, 2], [60, 43, 1], [72, 42, 0], [84, 45, 2]]) { const c = [ramp("#4fae7a"), ramp("#7ac05a"), ramp("#3f9a6a")][k]; ball(g, x, y, 6.5, 8, c, 0.9, x); for (let i = 0; i < 4; i += 1) g.rect(x - 4 + ((i * 5) % 9), y - 4 + ((i * 3) % 8), 2, 2, ["#ff5a4a", "#ffcf4d", "#ff9ad0"][k]); }
    for (let x = 6; x < 90; x += 3) g.rect(x, 48 + (x % 2), 2, 5, x % 4 ? "#6cc49c" : "#4fae7a");
    g.rect(4, 53, 88, 3, "#5a4a40");
    // a banana tree that grew too tall, and who looks after it all
    stroke(g, 48, 50, 47, 24, "#8a9a4a", 2); for (const [x, y] of [[38, 20], [57, 21], [41, 28], [55, 29], [47, 15]]) stroke(g, 47, 24, x, y, "#8fd06a", 2); g.rect(49, 27, 2, 4, "#ffcf4d");
    g.part((l) => { l.rect(62, 41 + frame, 8, 9, HULL[1]); block(l, 63, 34 + frame, 6, 6, 1, HULL); l.rect(60, 43, 2, 5, HULL[0]); }); g.rect(64, 37 + frame, 1, 1, "#3d7bd9"); g.rect(67, 37 + frame, 1, 1, "#3d7bd9"); g.part((l) => { l.rect(57, 47, 4, 3, "#f08a3c"); });
    // glass and its ribs over it
    for (let x = 4; x < 92; x += 1) { const y = Math.round(roofY(x)); g.rect(x, y, 1, 2, HULL[2]); g.rect(x, y - 1, 1, 1, OUTLINE); }
    for (const x of [4, 18, 33, 48, 63, 77, 91]) g.rect(x, Math.round(roofY(Math.min(90, x))), 1, 56 - Math.round(roofY(Math.min(90, x))), "#c9cdd8"); g.rect(4, 32, 88, 1, "#c9cdd8");
    stroke(g, 12, 44, 26, 13, withAlpha("#ffffff", 0.32), 3); stroke(g, 74, 40, 80, 20, withAlpha("#ffffff", 0.22), 2); for (const [x, y] of [[24, 36], [29, 39], [66, 26], [82, 40], [55, 37]]) g.px(x, y, "#ffffff");
    g.part((l) => { l.rect(3, 54, 90, 8, HULL[1]); l.rect(3, 54, 90, 2, HULL[2]); l.rect(3, 60, 90, 2, HULL[0]); }); for (let x = 7; x < 90; x += 8) g.rect(x, 57, 4, 1, "#4fae7a");
    g.part((l) => { l.rect(39, 38, 18, 24, HULL[1]); l.rect(39, 38, 18, 2, HULL[2]); l.rect(42, 42, 12, 20, "#3d7bd9"); l.rect(47, 42, 1, 20, "#234a8e"); }); g.rect(44, 46, 2, 5, "#8fe3ff"); g.rect(50, 46, 2, 5, "#8fe3ff"); g.part((l) => { l.rect(42, 31, 12, 7, "#2f6d53"); }); g.part((l) => { ball(l, 46, 34.5, 3, 2, ramp("#6cc49c")); ball(l, 50.5, 33.5, 2.6, 2, ramp("#8fd06a")); });
    g.part((l) => { tube(l, 80, 46, 7, 14, HULL); l.rect(80, 50, 7, 2, "#3d7bd9"); }); g.part((l) => { l.rect(9, 55, 8, 6, "#8a5a40"); ball(l, 13, 53, 4, 3, ramp("#4fae7a"), 0.8, 2); });
    return g;
  } },

  monolith: { looks: { orbit: 1, rift: 2 }, frames: 6, slow: 1.5, draw(g, b, look, frame) {
    const there = b.name === "rift";
    groundShadow(g, 17, 76, 13, 3);
    g.part((l) => { area(l, [[7, 77], [7, 5], [22, 3], [22, 77]], "#0c0a16"); area(l, [[22, 3], [26, 6], [26, 76], [22, 77]], "#050409"); });
    g.rect(7, 5, 1, 72, "#3a3654"); for (let y = 6; y < 76; y += 1) if (hash8(3, y, 5) > 150) g.px(8, y, "#2a2640");
    // stars in it that aren't in the sky
    for (let i = 0; i < 16; i += 1) { const [x, y] = [9 + (hash8(i, 1, 9 + look) % 12), 8 + (hash8(i, 2, 9 + look) % 66)]; const on = (i + frame) % 6; g.px(x, y, on === 0 ? "#ffffff" : on < 3 ? "#8fb4ff" : "#3a4a7a"); if (on === 0 && i % 4 === 0) { g.px(x - 1, y, "#5a7ac0"); g.px(x + 1, y, "#5a7ac0"); g.px(x, y - 1, "#5a7ac0"); g.px(x, y + 1, "#5a7ac0"); } }
    if (there) { const c = look ? "#ff7ac0" : "#8affea"; const lit = [0.2, 0.45, 0.8, 1, 0.8, 0.45][frame]; for (const [x, y, w, h] of [[12, 20, 6, 1], [12, 20, 1, 5], [17, 20, 1, 9], [12, 28, 6, 1], [14, 24, 2, 2], [14, 36, 1, 10], [11, 40, 8, 1], [12, 50, 5, 1], [12, 54, 7, 1], [18, 50, 1, 5]]) g.rect(x, y, w, h, mix("#0c0a16", c, lit)); halo(g, 15, 36, 15, c, 0.05 + lit * 0.12); for (let i = 0; i < 5; i += 1) g.part((l) => { l.rect([2, 27, 1, 28, 3][i], 22 + i * 10 + [0, 1, 2, 2, 1, 0][(frame + i) % 6], 3, 3, "#1d1833"); }); }
    else { prints(g, [[6, 78], [12, 79], [20, 78], [26, 77]], "#3a3d48", 0.6); flat(g, (l) => { ball(l, 5, 77, 4, 1.6, DUST); ball(l, 27, 77, 4, 1.6, DUST); }, { outline: false }); g.rect(9, 70, 4, 1, "#3a3654"); }
    return g;
  } },

  moonflag: { looks: 5, draw(g, b, look) {
    const [p, q] = [["#3d7bd9", "#ffffff"], ["#c8402e", "#ffcf4d"], ["#f08a3c", "#ffffff"], ["#4fae7a", "#ffffff"], ["#8b6fe0", "#ffe07a"]][look];
    groundShadow(g, 9, 29.5, 4, 1.4);
    g.part((l) => { l.rect(7, 2, 2, 28, HULL[1]); l.rect(8, 2, 1, 28, HULL[0]); l.rect(6, 28, 4, 2, HULL[0]); });
    g.part((l) => { l.rect(8, 1, 7, 1, HULL[1]); for (let x = 0; x < 6; x += 1) l.rect(9 + x, 2 + (x === 3 ? 1 : 0), 1, 9, x === 2 || x === 5 ? mix(p, INK, 0.2) : p); });
    if (look % 2) cross(g, 11, 5, q); else { g.rect(9, 5, 6, 1, q); g.rect(9, 8, 6, 1, q); }
    if (look === 2) g.part((l) => { l.rect(4, 24, 3, 4, "#8f95a6"); l.rect(4, 24, 3, 1, HULL[2]); });
    prints(g, [[2, 30], [4, 28], [1, 27]], "#3a3d48", 0.6);
    return g;
  } },

  drill: { looks: 1, frames: 6, draw(g, b, look, frame) {
    groundShadow(g, 34, 90, 26, 4);
    flat(g, (l) => { ball(l, 32, 90, 13, 3, [mix(DUST[0], INK, 0.5), mix(DUST[0], INK, 0.5), DUST[0]]); }, { outline: false });
    // three legs, a mast, the bit going down and coming up
    g.part((l) => { stroke(l, 32, 24, 13, 88, HULL[0], 3); stroke(l, 32, 24, 51, 88, HULL[0], 3); for (const y of [44, 58, 72]) { const k = (y - 24) / 64; l.rect(Math.round(32 - 19 * k), y, Math.round(38 * k), 2, "#6d7286"); } });
    const deep = [0, 3, 6, 9, 6, 3][frame];
    g.part((l) => { tube(l, 30, 14, 5, 76, HULL); }); for (let y = 18; y < 88; y += 4) stroke(g, 30, y + (frame % 4), 34, y - 2 + (frame % 4), "#f08a3c");
    g.part((l) => { block(l, 24, 26 + deep, 17, 15, 3, ramp("#f08a3c")); l.rect(26, 31 + deep, 6, 5, "#16202e"); }); g.rect(27, 32 + deep, 1 + (frame % 4), 1, "#8aff9a"); g.rect(27, 34 + deep, 3, 1, "#8fe3ff");
    g.part((l) => { area(l, [[27, 14], [32, 4], [38, 14]], HULL[1]); l.rect(32, 0, 1, 5, HULL[0]); }); g.rect(32, 0, 1, 1, frame < 3 ? "#ff5a4a" : "#7a2a24");
    g.part((l) => { drum(l, 32, 85, 9, 2.6, 3, ["#4a4f62", "#6d7286", "#8f95a6"], "#2b2f3c"); });
    for (let i = 0; i < 7; i += 1) g.px(22 + ((i * 7 + frame * 5) % 21), 82 - ((i * 5 + frame * 3) % 9), DUST[2]);
    for (const x of [8, 47]) g.part((l) => { l.rect(x, 88, 10, 5, HULL[1]); l.rect(x, 88, 10, 1, HULL[2]); l.rect(x, 92, 10, 1, HULL[0]); });
    // cores, laid out in a tray: grey, grey, grey, ice
    g.part((l) => { l.rect(36, 79, 15, 9, "#4a4f62"); for (let i = 0; i < 4; i += 1) l.rect(37 + i * 3.6, 80, 2, 7, i === 2 ? "#8fe3ff" : i === 3 ? "#8b6fe0" : DUST[2]); }); halo(g, 45, 83, 5, "#8fe3ff", 0.24);
    g.part((l) => { l.rect(11, 74, 9, 13, HULL[1]); l.rect(11, 74, 9, 2, HULL[2]); l.rect(13, 78, 5, 4, "#3d7bd9"); });
    return g;
  } },

  oldrover: { looks: 1, frames: [0, 1, 0, 0], slow: 4, draw(g, b, look, frame) {
    groundShadow(g, 25, 36, 20, 2.6);
    for (const x of [9, 24, 39]) g.part((l) => { ball(l, x, 33, 4.6, 4.6, ["#3a3f4e", "#6d7286", "#a2a8b8"]); ball(l, x, 33, 1.6, 1.6, FOIL); });
    g.part((l) => { stroke(l, 9, 32, 17, 25, HULL[0], 2); stroke(l, 17, 25, 39, 32, HULL[0], 2); });
    g.part((l) => { l.rect(10, 18, 27, 9, HULL[1]); l.rect(10, 18, 27, 2, HULL[2]); l.rect(10, 25, 27, 2, HULL[0]); fill(l, 12, 21, 9, 4, foil(3)); });
    g.part((l) => { area(l, [[3, 15], [9, 12], [42, 12], [45, 15], [40, 19], [6, 19]], (x, y) => (x % 7 === 0 || y === 15 ? "#5f9fe8" : "#1f3f86")); });
    for (let x = 6; x < 42; x += 1) if (hash8(x, 1, 6) > 90) g.rect(x, 12 + (hash8(x, 2, 6) % 5), 1, 2, DUST[2]); // the dust that stopped it
    g.part((l) => { l.rect(34, 4, 2, 9, HULL[0]); l.rect(30, 1, 10, 5, HULL[1]); l.rect(30, 1, 10, 1, HULL[2]); }); for (const x of [31, 36]) { g.rect(x, 3, 3, 2, "#16202e"); g.px(x, 3, frame === 1 ? "#8fe3ff" : "#4a6a7a"); }
    g.part((l) => { stroke(l, 11, 12, 8, 4, HULL[0]); ball(l, 8, 4, 3.4, 2.4, HULL); });
    // somebody found it, and left flowers in a jar
    g.part((l) => { l.rect(41, 34, 4, 4, "#bfeaff"); }); g.rect(42, 31, 1, 3, "#4fae7a"); g.rect(41, 30, 2, 2, "#ff9ad0"); g.rect(44, 31, 1, 3, "#4fae7a"); g.rect(44, 30, 2, 2, "#ffcf4d");
    for (let x = 1; x < 11; x += 3) for (const y of [38, 39]) g.rect(x, y, 2, 1, withAlpha("#3a3d48", 0.5));
    return g;
  } },
});

// ---------------------------------------------------------------- under the mountain, and on the other side

export const CAVE = ["#1f1a2a", "#322a40", "#4a4058", "#665a78", "#877a98"];
export const HUES = { teal: ["#1f7f7a", "#5fe0d0", "#d8fff6"], violet: ["#5a3a9a", "#a98be8", "#f0e2ff"], amber: ["#a8601e", "#ffb54d", "#fff1c0"], rose: ["#a83a78", "#ff7ac0", "#ffe0f0"], sun: ["#b5782a", "#ffcf4d", "#fff8d8"] };
/** One crystal: a leaning prism with a lit, a middle and a dark face. */
export function shard(l, x, base, w, h, lean, [dk, md, lt]) {
  const tip = [x + lean, base - h];
  const s = h * 0.24;
  const [xl, xr] = [x - w / 2, x + w / 2];
  const k = 1 - s / h;
  const [tl, tr] = [xl + lean * k, xr + lean * k];
  area(l, [[xl, base], [tl, base - h + s], tip, [x - w * 0.12 + lean * k, base - h + s * 1.3], [x - w * 0.12, base]], lt);
  area(l, [[x - w * 0.14, base], [x - w * 0.14 + lean * k, base - h + s * 1.3], tip, [tr, base - h + s], [xr, base]], md);
  area(l, [[x + w * 0.22, base], [x + w * 0.22 + lean * k, base - h + s * 1.2], tip, [tr, base - h + s], [xr, base]], dk);
}
/** A mushroom: a stem with a skirt, a cap with spots, gills that glow. */
export function shroom(g, { x, base, w, h, tones, stem = ["#a8927e", "#e0cdb4", "#fff4dc"], lean = 0, glow = null, spots = "#fff4dc", flatCap = 0.5, seed = 1, sw = null }) {
  const top = base - h;
  const capH = Math.max(3, Math.round(w * flatCap));
  const width = sw ?? Math.max(2, Math.round(w * 0.24));
  const cx = x + lean;
  g.part((l) => { for (let y = top + capH - 1; y < base; y += 1) { const k = (base - y) / h; const c = x + lean * k * k; const r = width / 2 + (k < 0.2 ? (0.2 - k) * width * 1.2 : 0); const [a, z] = [Math.round(c - r), Math.round(c + r)]; l.rect(a, y, z - a, 1, stem[1]); l.rect(a, y, Math.max(1, (z - a) >> 2), 1, stem[2]); l.rect(z - Math.max(1, (z - a) >> 2), y, Math.max(1, (z - a) >> 2), 1, stem[0]); } });
  if (glow) for (let y = 0; y < h * 0.5; y += 1) { const half = w * 0.3 + y * 0.3; g.rect(Math.round(cx - half), top + capH + y, Math.round(half * 2), 1, withAlpha(glow, Math.max(0, 0.2 - (y / h) * 0.4))); }
  if (w > 12) g.part((l) => { area(l, [[cx - width * 0.8, top + capH + Math.round(h * 0.16)], [cx + width * 0.8, top + capH + Math.round(h * 0.16)], [cx + width * 0.5, top + capH + 1], [cx - width * 0.5, top + capH + 1]], stem[2]); });
  g.part((l) => {
    ball(l, cx, top + capH, w / 2 - 0.5, Math.max(1.4, w * 0.12), glow ? [mix(glow, tones[0], 0.4), glow, mix(glow, "#ffffff", 0.4)] : [stem[0], stem[1], stem[1]]);
    dome(l, cx, top + capH + 1, w / 2, capH + 1, tones);
  });
  if (w > 7) for (let i = 0; i < Math.round(w / 5); i += 1) { const u = (hash8(i, 1, seed) / 255 - 0.5) * 1.5; const v = 0.2 + (hash8(i, 2, seed) / 255) * 0.62 * Math.sqrt(1 - Math.min(1, u * u)); const r = 1 + (hash8(i, 3, seed) % Math.max(1, Math.round(w / 14))); const [px, py] = [cx + (u * w) / 2, top + capH + 1 - v * capH]; for (let j = 0; j < r; j += 1) for (let k = 0; k < r + 1; k += 1) if (g.get(Math.round(px + k), Math.round(py + j)) !== OUTLINE) g.rect(Math.round(px + k), Math.round(py + j), 1, 1, spots); }
}
export const candle = (g, x, y, frame, h = 3) => { g.rect(x, y - h, 2, h, "#f6ead0"); g.rect(x + 1, y - h, 1, h, "#cdb994"); g.rect(x, y - h - 2 - ((frame + x) & 1), 1, 2 + ((frame + x) & 1), "#ffcf4d"); g.px(x, y - h - 1, "#fff6dc"); };
export const skull = (l, x, y) => { l.rect(x, y, 6, 4, "#e8dcc4"); l.rect(x + 1, y + 4, 4, 2, "#e8dcc4"); l.rect(x, y, 6, 1, "#fff8e8"); l.rect(x + 1, y + 2, 1, 1, OUTLINE); l.rect(x + 4, y + 2, 1, 1, OUTLINE); l.rect(x + 2, y + 5, 1, 1, "#8a7a68"); };

Object.assign(SIGHT_ART, {
  stalagmite: { looks: 6, draw(g, b, look) {
    groundShadow(g, 9, 28.5, 6.4, 2);
    const h = [26, 19, 23, 28, 16, 21][look]; const lean = [0, 1, -1, 1, 0, 0][look];
    g.part((l) => { for (let y = 30 - h; y < 30; y += 1) { const k = (y - 30 + h) / h; const r = 0.7 + 4.6 * k ** 1.5 + (Math.sin(y * 0.9 + look) > 0.5 ? 0.6 : 0); const c = 8 + lean * (1 - k) * 2; for (let x = Math.round(c - r); x < Math.round(c + r); x += 1) { const d = (x + 0.5 - c) / Math.max(1, r); l.px(x, y, d < -0.35 ? CAVE[4] : d > 0.4 ? CAVE[1] : (y + look) % 5 === 0 ? CAVE[2] : CAVE[3]); } } });
    if (look % 3 === 0) g.part((l) => { area(l, [[10, 30], [11, 21], [13, 17], [14, 30]], (x, y) => (x < 12 ? CAVE[4] : y % 4 ? CAVE[2] : CAVE[1])); });
    if (look % 3 === 1) g.part((l) => { area(l, [[2, 30], [4, 20], [6, 25], [7, 30]], (x) => (x < 5 ? CAVE[4] : CAVE[2])); });
    if (look === 2) { g.part((l) => { shard(l, 12, 30, 3, 8, 1, HUES.teal); }); halo(g, 12, 25, 5, "#5fe0d0", 0.2); }
    if (look === 5) { g.rect(7, 31 - h, 1, 2, "#8fd8e8"); flat(g, (l) => { l.rect(5, 30, 7, 1, "#5fb0c8"); }, { outline: false }); }
    return g;
  } },

  bigcrystal: { looks: { cave: 4, rift: 4 }, frames: 4, slow: 2.5, draw(g, b, look, frame) {
    const there = b.name === "rift";
    const hue = (there ? [HUES.rose, HUES.sun, HUES.teal, HUES.violet] : [HUES.teal, HUES.violet, HUES.amber, HUES.teal])[look];
    const hop = there ? [0, 1, 2, 1][frame] : 0;
    groundShadow(g, 26, 58, 18, 3.4);
    halo(g, 24, 34, 27, hue[1], 0.1 + [0, 0.03, 0.06, 0.03][frame]);
    if (there) { // the big one doesn't touch the ground; the small ones it lost still do
      g.part((l) => { shard(l, 25, 47 - hop, 15, 44, look & 1 ? -3 : 3, hue); area(l, [[17.5, 47 - hop], [32.5, 47 - hop], [25, 55 - hop]], hue[0]); area(l, [[17.5, 47 - hop], [23, 47 - hop], [25, 55 - hop]], hue[1]); });
      for (const [x, y, w, h, d] of [[11, 61, 6, 14, -2], [37, 61, 7, 17, 2], [22, 62, 5, 7, 0], [31, 62, 4, 6, 1]]) g.part((l) => shard(l, x, y, w, h, d, hue));
      for (let i = 0; i < 4; i += 1) { const a = i * 1.57 + frame * 0.39; const [x, y] = [25 + Math.cos(a) * 20, 26 + Math.sin(a) * 6 - hop]; if (g.get(Math.round(x), Math.round(y))?.length === 7) continue; g.part((l) => { l.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, hue[i & 1 ? 1 : 2]); }); }
    } else {
      const sets = [[[33, 58, 12, 38, 6], [13, 59, 10, 28, -5], [23, 60, 14, 53, -1], [38, 61, 8, 17, 4], [10, 61, 7, 13, -3], [28, 62, 6, 11, 1]], [[14, 58, 12, 44, -4], [32, 59, 13, 50, 3], [24, 61, 9, 24, 0], [39, 61, 6, 14, 3], [8, 61, 5, 10, -2]], [[24, 59, 16, 46, 4], [11, 60, 9, 32, -3], [38, 60, 9, 24, 3], [18, 62, 7, 14, -1], [32, 62, 8, 17, 2]], [[20, 59, 13, 40, -6], [34, 59, 12, 46, 2], [10, 61, 8, 20, -4], [26, 62, 8, 18, 2], [40, 61, 6, 11, 2]]][look];
      for (const [x, y, w, h, d] of sets) g.part((l) => shard(l, x, y, w, h, d, hue));
      g.part((l) => { for (let x = 7; x < 42; x += 1) l.rect(x, 59 - (hash8(x >> 2, 4, look) % 3), 1, 62 - 59 + (hash8(x >> 2, 4, look) % 3), CAVE[x < 16 ? 3 : x > 34 ? 1 : 2]); });
    }
    // a glint that wanders
    const [gx, gy] = [[18, 24], [30, 14], [24, 36], [14, 44]][(frame + look) % 4]; if (g.get(gx, gy)) { g.rect(gx - 1, gy, 3, 1, "#ffffff"); g.rect(gx, gy - 1, 1, 3, "#ffffff"); }
    if (!there && look === 2) g.part((l) => { stroke(l, 38, 62, 43, 48, "#c99355", 1); stroke(l, 38, 47, 46, 49, "#aab1ba", 2); });
    return g;
  } },

  glowshroom: { looks: { cave: 6, rift: 5 }, draw(g, b, look) {
    const there = b.name === "rift";
    const hue = (there ? [["#a83a78", "#ff7ac0", "#ffd0ea"], ["#1f8f88", "#3fd6c8", "#c0fff4"], ["#b5782a", "#ffcf4d", "#fff4c0"], ["#6a4ab0", "#b98be8", "#ecdcff"], ["#c8c0e4", "#f0e8ff", "#ffffff"]] : [["#1f6f7a", "#38a8a8", "#8ff0e0"], ["#5a3a8a", "#8a62c0", "#c8a8f0"], ["#a8501e", "#d8803a", "#ffc080"], ["#2a7a5a", "#48b080", "#a0f0c0"], ["#8a2f4a", "#c84f6a", "#ff9aa8"], ["#1f6f7a", "#38a8a8", "#8ff0e0"]])[look];
    const glow = there ? "#c8fff4" : ["#8affea", "#d8b0ff", "#ffd28a", "#b0ffc8", "#ffb0c0", "#8affea"][look];
    const stem = there ? ["#8f7cc4", "#d8ccf4", "#ffffff"] : ["#8a7a78", "#cfc0b0", "#f4e8d4"];
    groundShadow(g, 17, 37, 8, 2);
    halo(g, 16, 18, 15, glow, 0.12);
    const [w, h] = [[24, 34], [18, 37], [27, 25], [20, 30], [22, 36], [25, 21]][look] ?? [22, 30];
    if (there && look % 2) { // a bell on a bent stalk
      g.part((l) => { for (let k = 0; k <= 30; k += 1) { const a = k / 30; l.rect(Math.round(15 + Math.sin(a * 3.1) * 8 - 1), Math.round(38 - a * 33), a < 0.3 ? 4 : 3, 2, a < 0.5 ? stem[1] : stem[2]); } });
      g.part((l) => { dome(l, 15, 17, 10, 12, hue); for (let x = 5; x < 25; x += 1) l.rect(x, 16, 1, 2 + ((x >> 1) & 1), hue[x > 18 ? 0 : 1]); }); g.rect(13, 19, 1, 4, glow); g.rect(17, 19, 1, 3, glow); g.px(13, 24, "#ffffff"); g.px(17, 23, "#ffffff");
      shroom(g, { x: 18, base: 38, w: 9, h: 9, tones: hue, stem, glow, seed: 3, sw: 3 }); shroom(g, { x: 13, base: 38, w: 5, h: 5, tones: hue, stem, glow, seed: 5, sw: 2 });
      return g;
    }
    shroom(g, { x: 16, base: 38, w, h, tones: hue, stem, glow, lean: look & 1 ? -2 : 1, seed: look + 2, sw: 5, spots: mix(glow, "#ffffff", 0.4) });
    shroom(g, { x: 19, base: 38, w: 8, h: look & 1 ? 9 : 12, tones: hue, stem, glow, lean: 2, seed: 4, sw: 2 });
    if (look % 3 === 0) shroom(g, { x: 13, base: 38, w: 6, h: 6, tones: hue, stem, glow, seed: 9, sw: 2 });
    for (const [x, y] of [[5, 12], [27, 20], [8, 27], [25, 7]]) g.px(x, y, withAlpha(glow, 0.9));
    return g;
  } },

  giantshroom: { looks: 5, draw(g, b, look) {
    const [tones, glow, spots] = [[["#7a2f3a", "#b5485a", "#e88a8a"], "#ffd8a8", "#ffe8d0"], [["#2a5f78", "#3f8fa0", "#8fd8d8"], "#a8fff0", "#d8fff6"], [["#6a4a2a", "#a87a48", "#dcb47a"], "#ffe0a0", "#fff0c8"], [["#4a3a8a", "#7a62c0", "#b8a0f0"], "#e0c8ff", "#f0e4ff"], [["#3a6a4a", "#5a9a68", "#a0d8a0"], "#d0ffc8", "#f0ffe0"]][look];
    groundShadow(g, 34, 76, 17, 3);
    const [w, h, cap] = [[58, 70, 0.4], [46, 76, 0.62], [61, 58, 0.3], [50, 74, 0.48], [56, 64, 0.44]][look];
    shroom(g, { x: 32, base: 78, w, h, tones, glow, spots, flatCap: cap, seed: look + 11, sw: 14, lean: [0, 2, -2, -3, 2][look], stem: ["#9a8476", "#d8c4ac", "#f8ead0"] });
    // a shelf, a window and a door: somebody lives in one of them
    if (look === 1) { gate(g, 28, 64, 8, 14, ramp("#8a5a30")); g.part((l) => { ball(l, 33, 53, 3, 3, ["#ffcf6a", "#ffcf6a", "#fff1a8"]); }); g.rect(33, 50, 1, 6, "#7a4a26"); halo(g, 33, 53, 8, "#ffbf5f", 0.24); }
    if (look === 2) { for (let i = 0; i < 6; i += 1) g.part((l) => l.rect(26 + ((i & 1) ? 2 : 7), 73 - i * 6, 8, 2, "#b07a42")); }
    for (const [x, y, d] of [[24, 60, 0], [38, 50, 1]]) if (look !== 1) g.part((l) => { dome(l, x, y, 5, 4, tones); l.rect(x - 5, y, 10, 1, glow); });
    shroom(g, { x: 26, base: 78, w: 9, h: 9, tones, glow, seed: 3, sw: 3 }); if (look % 2 === 0) shroom(g, { x: 38, base: 78, w: 7, h: 12, tones, glow, seed: 5, sw: 2 });
    for (const [x, y] of [[14, 44], [50, 48], [20, 56], [46, 62]]) g.px(x, y, withAlpha(glow, 0.9));
    return g;
  } },

  idol: { looks: { cave: 2, sand: 2 }, frames: { cave: [0, 1, 0, 3], sand: 1 }, slow: 1.5, draw(g, b, look, frame) {
    if (b.name === "sand") { // a head of stone, the rest of the king is somewhere below
      const st = ramp(look ? "#b98a6a" : "#d3a662", 0.38, 0.36);
      area(g, [[40, 70], [54, 67], [56, 70]], withAlpha(INK, 0.24));
      const tip = look ? 0 : 0.1;
      g.part((l) => { for (let y = 3; y < 70; y += 1) for (let x = 2; x < 54; x += 1) { const u = x + (y - 40) * tip; const crown = y < 24; const half = crown ? 13 + (24 - y) * -0.14 : 19 - Math.max(0, y - 48) * 0.1 + (y > 58 ? (y - 58) * 0.36 : 0); if (Math.abs(u - 28) < half) l.px(x, y, crown ? (Math.floor(y / 4) & 1 ? mix(st[1], st[0], 0.28) : u < 21 ? st[2] : u > 36 ? st[0] : st[1]) : Math.floor((y + Math.abs(u - 28) * 0.3) / 3) & 1 && Math.abs(u - 28) > 12 ? st[0] : u < 14 ? st[2] : u > 41 ? st[0] : st[1]); } });
      const at = (x, y) => Math.round(x - (y - 40) * tip);
      g.part((l) => { for (let y = 24; y < 56; y += 1) { const half = 12 - Math.max(0, y - 46) * 0.6; for (let x = Math.round(28 - half); x < 28 + half; x += 1) l.px(at(x, y), y, x < 21 ? st[2] : x > 34 ? st[0] : st[1]); } });
      for (const x of [19, 30]) { g.rect(at(x, 34), 34, 8, 3, st[0]); g.rect(at(x + 1, 34), 35, 6, 2, "#4a3020"); g.rect(at(x, 32), 31, 8, 1, st[0]); }
      g.rect(at(27, 40), 34, 2, 10, st[2]); g.rect(at(29, 40), 37, 2, 7, st[0]); g.rect(at(25, 44), 44, 7, 1, st[0]); g.rect(at(23, 49), 48, 11, 2, "#6a4a2e"); g.rect(at(24, 50), 50, 9, 1, st[2]);
      if (!look) g.part((l) => { area(l, [[33, 26], [42, 24], [39, 34]], "#1d1420"); }); g.part((l) => { area(l, [[25, 23], [28, 15], [31, 23]], "#e8b83a"); });
      for (const [x0, y0, x1, y1] of [[14, 40, 19, 52], [19, 52, 17, 60], [38, 10, 35, 22]]) stroke(g, x0, y0, x1, y1, st[0]);
      g.part((l) => crow(l, look ? 24 : 30, 0));
      g.part((l) => { l.rect(7, 62, 7, 8, st[1]); l.rect(7, 62, 7, 2, st[2]); ball(l, 47, 66, 5, 4, st, 0.3, 3); });
      drift(g, [[12, 70, 10, 2.2], [32, 71, 14, 2], [48, 70, 8, 2]]);
      return g;
    }
    // the old one that was here before the town: its eyes are lamps now
    const st = ["#241d30", "#3d3350", "#594c70", "#786a92", "#9a8cb4"];
    groundShadow(g, 30, 68, 24, 3);
    g.part((l) => { block(l, 5, 58, 46, 12, 4, [st[0], st[2], st[3]]); });
    g.part((l) => { area(l, [[9, 60], [8, 26], [13, 10], [22, 3], [34, 3], [43, 10], [48, 26], [47, 60]], rocky(st, 4 + look, 7, 2, (x) => (x < 18 ? 0.35 : x > 38 ? -0.5 : 0))); });
    g.part((l) => { area(l, [[8, 22], [48, 22], [46, 28], [10, 28]], st[3]); l.rect(10, 27, 36, 1, st[1]); });
    const lit = [HUES.teal, HUES.amber][look];
    for (const x of [14, 32]) { g.part((l) => { l.rect(x, 30, 10, 7, "#120d1c"); l.rect(x + 2, 31, 6, 5, lit[1]); l.rect(x + 3, 32, 3, 3, frame % 4 === 3 ? lit[1] : lit[2]); }); halo(g, x + 5, 33, 9 + (frame & 1), lit[1], 0.22); }
    g.part((l) => { area(l, [[25, 30], [31, 30], [34, 43], [22, 43]], st[3]); area(l, [[29, 30], [31, 30], [34, 43], [29, 43]], st[1]); });
    g.part((l) => { l.rect(15, 47, 26, 8, "#120d1c"); for (let x = 16; x < 40; x += 5) { l.rect(x, 47, 4, 3, st[4]); l.rect(x, 52, 4, 3, st[3]); } });
    if (look) { g.part((l) => { area(l, [[14, 12], [6, 2], [4, 12], [11, 22]], st[3]); area(l, [[42, 12], [50, 2], [52, 12], [45, 22]], st[1]); }); } else for (const x of [17, 24, 31, 38]) g.part((l) => { area(l, [[x - 3, 9], [x, 0], [x + 3, 9]], x < 28 ? st[4] : st[2]); });
    patches(g, 8, 36, 20, 26, ["#2f7a68", "#23594e", "#5fd3a8"], 6, 0.4, 5);
    // people still leave things: candles, bread, a mushroom
    for (const [x, h] of [[8, 4], [12, 3], [42, 5], [46, 3]]) candle(g, x, 62, frame, h); halo(g, 11, 56, 9, "#ffb54d", 0.18); halo(g, 45, 56, 9, "#ffb54d", 0.18);
    g.part((l) => { l.rect(22, 59, 12, 3, "#c98a3a"); ball(l, 25, 58, 2.4, 1.8, ramp("#d8a05a")); ball(l, 30, 58, 2, 2, ["#a83a4a", "#d8606a", "#ffb0b0"]); });
    return g;
  } },

  wallgraves: { looks: 2, frames: 2, slow: 1.5, draw(g, b, look, frame) {
    groundShadow(g, 50, 60, 45, 3);
    const edge = (x) => Math.round(5 + smooth(x, 1, 10, 6 + look) * 9 + (x < 9 ? (9 - x) * 1.6 : x > 86 ? (x - 86) * 1.8 : 0));
    g.part((l) => { for (let x = 3; x < 93; x += 1) for (let y = edge(x); y < 62; y += 1) l.px(x, y, rocky(CAVE, 9 + look, 9, 3.4, (i, j) => (j < 16 ? 0.3 : 0) - (i > 80 ? 0.4 : 0))(x, y)); });
    // two rows of niches, one sleeper in each, and one nobody has filled yet
    for (let r = 0; r < 2; r += 1) for (let i = 0; i < 4; i += 1) {
      const [x, y] = [9 + i * 20, 17 + r * 20]; const n = (i + r * 4 + look * 3) % 8;
      g.part((l) => { l.rect(x, y, 17, 14, "#8a7a6d"); l.rect(x, y, 17, 1, "#c4ad94"); l.rect(x + 2, y + 2, 13, 10, "#120d1a"); l.rect(x, y + 12, 17, 2, "#a08f80"); });
      if (n === 0) { g.part((l) => { l.rect(x + 3, y + 7, 11, 5, "#8a5a3a"); l.rect(x + 3, y + 7, 11, 1, "#b0784a"); }); }
      else if (n === 1 || n === 5) { g.part((l) => skull(l, x + 3, y + 6)); g.rect(x + 10, y + 10, 4, 1, "#e8dcc4"); g.rect(x + 10, y + 8, 3, 1, "#c4b49a"); }
      else if (n === 2) { g.part((l) => { l.rect(x + 3, y + 3, 11, 9, "#6a5a72"); l.rect(x + 3, y + 3, 11, 1, "#9a88a4"); }); cross(g, x + 7, y + 5, "#c9a84a"); }
      else if (n === 3) { for (const k of [4, 8, 11]) candle(g, x + k, y + 12, frame, 3 + (k & 1)); halo(g, x + 9, y + 7, 9, "#ffb54d", 0.26); }
      else if (n === 4) { g.part((l) => { ball(l, x + 6, y + 9, 2.4, 3, ramp("#b0622e")); ball(l, x + 11, y + 9.6, 2, 2.4, ramp("#2f7f78")); }); }
      else if (n === 6) { g.part((l) => { l.rect(x + 3, y + 3, 11, 9, "#8a7a6d"); l.rect(x + 4, y + 4, 9, 7, "#a59382"); }); g.rect(x + 6, y + 6, 5, 1, "#5c5048"); g.rect(x + 6, y + 8, 4, 1, "#5c5048"); }
      else g.rect(x + 3, y + 11, 11, 1, "#2a2236");
    }
    g.part((l) => { l.rect(36, 8, 24, 7, "#a08f80"); l.rect(36, 8, 24, 1, "#c4ad94"); }); word(g, "SLEEP", 48.5, 9, "#4a3a38");
    // what stands before them: a bench, flowers of the kind that need no sun, a lamp on its chain
    g.part((l) => { l.rect(33, 55, 30, 3, "#8a5a3a"); l.rect(33, 55, 30, 1, "#b87f50"); l.rect(36, 58, 3, 4, "#5f3b2a"); l.rect(57, 58, 3, 4, "#5f3b2a"); });
    for (const x of [8, 13, 71, 78, 85]) { shroom(g, { x: x + 2, base: 62, w: 6, h: 6 + (x % 3), tones: x % 2 ? HUES.teal : HUES.violet, glow: x % 2 ? "#a8fff0" : "#e8d0ff", sw: 2 }); }
    candle(g, 66, 62, frame, 4); candle(g, 29, 62, frame, 3); halo(g, 67, 57, 8, "#ffb54d", 0.2);
    return g;
  } },

  deeptemple: { looks: 1, frames: 4, slow: 1.4, draw(g, b, look, frame) {
    const st = ramp("#a8917a", 0.44, 0.34);
    groundShadow(g, 74, 108, 68, 3);
    const edge = (x) => Math.round(4 + smooth(x, 2, 13, 3) * 12 + Math.abs((x - 72) / 72) ** 3 * 26);
    g.part((l) => { for (let x = 4; x < 140; x += 1) for (let y = edge(x); y < 110; y += 1) l.px(x, y, rocky(CAVE, 14, 11, 3.6, (i, j) => (j < 22 ? 0.3 : 0) + (i < 24 ? 0.12 : i > 122 ? -0.4 : 0))(x, y)); });
    // the front, cut out of the wall and never finished on the right
    g.part((l) => { l.rect(20, 34, 104, 70, mix(st[0], INK, 0.46)); });
    g.part((l) => { area(l, [[14, 34], [72, 11], [130, 34]], st[1]); area(l, [[14, 34], [72, 11], [72, 14], [22, 34]], st[2]); area(l, [[28, 32], [72, 16], [116, 32]], mix(st[1], st[0], 0.55)); l.rect(14, 33, 116, 5, st[1]); l.rect(14, 33, 116, 1, st[2]); l.rect(14, 37, 116, 1, st[0]); });
    g.part((l) => { ball(l, 72, 25, 7, 6, ["#b5782a", "#ffcf4d", "#fff1a8"]); ball(l, 72, 25, 3, 3, ["#1d1420", "#1d1420", "#3a2a40"]); }); for (const [x, y] of [[54, 28], [90, 28], [44, 31], [100, 31]]) g.rect(x, y, 5, 2, st[0]);
    glyphs(g, 24, 41, 96, 5, mix(st[0], INK, 0.05), 8);
    for (const [i, x] of [22, 40, 58, 78, 96, 114].entries()) { g.part((l) => { if (i === 5) { for (let y = 40; y < 104; y += 1) for (let k = 0; k < 8; k += 1) if (y > 76 + (hash8(k >> 1, 1, 3) % 5) || y < 54 + (hash8(k >> 1, 2, 3) % 5)) l.px(x + k, y, k < 2 ? st[2] : k > 5 ? st[0] : st[1]); } else { tube(l, x, 46, 8, 54, st); for (let y = 47; y < 100; y += 1) { l.rect(x + 3, y, 1, 1, st[0]); } } }); g.part((l) => { l.rect(x - 2, 43, 12, 4, st[2]); l.rect(x - 2, 46, 12, 1, st[0]); if (true) { l.rect(x - 2, 98, 12, 5, st[1]); l.rect(x - 2, 98, 12, 1, st[2]); } }); }
    // the door stands open: stairs down, and a green light from below
    g.part((l) => { l.rect(64, 56, 16, 48, "#0d0a14"); }, { outline: st[2] }); g.part((l) => { l.rect(61, 53, 22, 4, st[2]); }); for (let y = 58; y < 103; y += 1) g.rect(65, y, 14, 1, withAlpha("#5fe0d0", Math.max(0, (y - 66) / 90 + (frame & 1) * 0.02))); for (let i = 0; i < 4; i += 1) g.rect(65 + i, 100 - i * 4, 14 - i * 2, 1, "#4a7a78"); halo(g, 72, 96, 16, "#5fe0d0", 0.16);
    for (const [x, y] of [[33, 62], [51, 62], [89, 62], [107, 62]]) { g.part((l) => { l.rect(x - 1, y, 6, 26, "#1a1422"); }); if (x === 33 || x === 107) g.part((l) => { ball(l, x + 2, y + 9, 2.6, 2.6, [st[0], st[1], st[2]]); l.rect(x, y + 12, 5, 13, st[1]); l.rect(x, y + 12, 1, 13, st[2]); }); }
    // steps, braziers, fallen stones, the mason's ladder where the work stopped
    for (let k = 0; k < 3; k += 1) g.part((l) => { l.rect(12 - k * 3, 102 + k * 3, 120 + k * 6, 3, [st[1], mix(st[1], st[2], 0.4), st[2]][k]); l.rect(12 - k * 3, 102 + k * 3, 120 + k * 6, 1, st[2]); });
    for (const x of [54, 90]) { g.part((l) => { l.rect(x - 1, 95, 3, 8, "#3a2e28"); l.rect(x - 4, 91, 9, 4, "#8a5a30"); l.rect(x - 4, 91, 9, 1, "#c98a3a"); }); flame(g, x, 90, frame + (x & 3), 1.1); }
    ladder(g, 126, 52, 128, 103, "#b07a42", 5); g.part((l) => { l.rect(119, 60, 12, 2, "#8a5a30"); }); g.part((l) => { block(l, 108, 96, 8, 7, 2, st); });
    for (const x of [10, 134, 17]) shroom(g, { x, base: 106, w: 8, h: 10 + (x % 4), tones: HUES.teal, glow: "#a8fff0", sw: 2, seed: x }); halo(g, 12, 98, 10, "#5fe0d0", 0.16);
    for (const [x, y, h, c] of [[118, 24, 9, HUES.violet], [20, 27, 7, HUES.teal], [124, 27, 6, HUES.violet]]) g.part((l) => shard(l, x, y, 4, h, x > 60 ? 2 : -2, c));
    return g;
  } },

  // ---- the other side: nothing here weighs what it should

  floater: { looks: 4, frames: 6, slow: 2, draw(g, b, look, frame) {
    const lift = [0, 1, 2, 3, 2, 1][frame];
    // its shadow, and what holds it: a ring of light in the ground
    groundShadow(g, 32, 71, 19 - lift, 4.4, 0.34);
    g.part((l) => { drum(l, 32, 71, 17, 3.6, 1, ["#8f7cc4", "#c6b8ec", "#f0e8ff"], "#d8ccf4"); }); ring(g, 32, 71, 12, 2.4, ["#8affea", "#ff7ac0", "#ffcf4d", "#8affea"][look], 1);
    for (let i = 0; i < 5; i += 1) { const y = 68 - ((i * 7 + frame * 4) % 22); g.rect(22 + ((i * 11) % 21), y, 1, 2, withAlpha(["#8affea", "#ff9ad0", "#ffe07a", "#8affea"][look], 0.9)); }
    const cy = 34 - lift;
    // an island, roots and all
    g.part((l) => { for (let x = 6; x < 58; x += 1) { const k = (x + 0.5 - 32) / 26; const depth = (1 - k * k) * 24 + smooth(x, 3, 5, look + 4) * 10 - 5; for (let y = cy; y < cy + depth; y += 1) l.px(x, y, rocky(["#2a1a48", "#47296f", "#6b45a0", "#8f62c9"], 5 + look, 7, 3.4, () => -k * 0.4)(x, y)); } });
    for (const [x, n] of [[20, 9], [30, 14], [41, 8]]) for (let k = 0; k < n; k += 1) g.px(x + Math.round(Math.sin(k * 0.6 + x) * 1.4), cy + 18 + k, "#c6b8ec");
    const turf = [["#167a7c", "#27aaa6", "#6ff0dc"], ["#b03a88", "#e868b0", "#ffb0dc"], ["#b5862a", "#e8b83a", "#fff1a8"], ["#167a7c", "#27aaa6", "#6ff0dc"]][look];
    g.part((l) => { ball(l, 32, cy, 27, 5, turf, 0.4, 2); }); for (let x = 7; x < 57; x += 2) g.rect(x, cy + 3 - Math.round(Math.abs(x - 32) / 9), 1, 2 + (hash8(x, look, 2) & 1), turf[1]);
    if (look === 0) { g.part((l) => { stroke(l, 32, cy, 30, cy - 15, "#d8ccf4", 3); stroke(l, 31, cy - 9, 39, cy - 16, "#d8ccf4", 2); }); for (const [x, y, r] of [[28, 17, 8], [40, 19, 6], [34, 11, 6]]) g.part((l) => ball(l, x, y - lift, r, r * 0.8, ["#d8559e", "#ff7ac0", "#ffd0ea"], 0.8, x)); }
    else if (look === 1) { g.part((l) => { fill(l, 24, cy - 14, 15, 13, "#f7f0ff"); l.rect(36, cy - 14, 3, 13, "#d8c8f5"); area(l, [[21, cy - 13], [31, cy - 24], [42, cy - 13]], "#3fd6c8"); l.rect(29, cy - 9, 5, 8, "#ffcf4d"); }); g.part((l) => { l.rect(14, cy - 7, 1, 7, "#d8ccf4"); ball(l, 14.5, cy - 8, 2.4, 2.4, HUES.sun); }); halo(g, 14.5, cy - 8, 6, "#ffe07a", 0.3); }
    else if (look === 2) { for (const [x, w, h, d] of [[24, 7, 18, -2], [37, 8, 25, 2], [31, 5, 11, 0], [44, 5, 10, 2]]) g.part((l) => shard(l, x, cy + 1, w, h, d, HUES.teal)); halo(g, 33, cy - 12, 15, "#8affea", 0.16); }
    else { g.part((l) => { ball(l, 32, cy - 1, 12, 3, ["#160c33", "#3a2266", "#ff8ad8"]); }); for (let i = 0; i < 26; i += 1) g.rect(45 + Math.round(i * 0.12), cy + 1 + i, 3, 1, (i + frame) % 4 ? "#ff8ad8" : "#ffffff"); g.part((l) => { ball(l, 18, cy - 5, 4, 4, HUES.sun); }); }
    for (const [x, y, r] of [[5, 46, 3], [58, 51, 2.4], [54, 22, 2]]) g.part((l) => ball(l, x, y - ((lift + x) % 3), r, r, ["#47296f", "#8f62c9", "#c8a8f0"]));
    return g;
  } },

  eye: { looks: 1, frames: 8, slow: 2, draw(g, b, look, frame) {
    const shut = frame === 6;
    const [px, py] = [[0, 0], [5, 0], [8, 1], [3, 2], [-4, 1], [-9, 0], [0, 0], [-3, -1]][frame];
    groundShadow(g, 42, 74, 22, 3.6);
    // the plinth, too small for it
    g.part((l) => { drum(l, 40, 70, 22, 5, 3, ["#8f7cc4", "#c6b8ec", "#f7f0ff"], "#e0d4fa"); }); g.part((l) => { area(l, [[31, 70], [35, 55], [45, 55], [49, 70]], (x) => (x < 37 ? "#f7f0ff" : x > 44 ? "#8f7cc4" : "#c6b8ec")); }); for (let y = 58; y < 68; y += 3) g.rect(38, y, 5, 1, "#9d88cf");
    // lashes that move like weed
    for (let i = 0; i < 9; i += 1) { const a = 3.5 + i * 0.29; const [x0, y0] = [40 + Math.cos(a) * 33, 34 + Math.sin(a) * 21]; const s = Math.sin(frame * 0.78 + i) * 2; g.part((l) => { stroke(l, x0, y0, x0 + Math.cos(a) * 9 + s, y0 + Math.sin(a) * 11, "#ff7ac0", 2); }); g.part((l) => ball(l, x0 + Math.cos(a) * 9 + s, y0 + Math.sin(a) * 11, 1.8, 1.8, HUES.sun)); }
    const inEye = (x, y) => { const k = (x + 0.5 - 40) / 36; return Math.abs(k) < 1 && Math.abs(y + 0.5 - 35) < 21 * (1 - k * k) ** 0.8; };
    g.part((l) => { for (let y = 12; y < 58; y += 1) for (let x = 3; x < 77; x += 1) { const k = (x + 0.5 - 40) / 37.5; if (Math.abs(k) < 1 && Math.abs(y + 0.5 - 35) < 24 * (1 - k * k) ** 0.75) l.px(x, y, y < 26 && x < 46 ? "#c07ae0" : y > 47 || x > 66 ? "#5b3a8c" : "#8f52c0"); } });
    if (shut) { g.part((l) => { for (let x = 6; x < 75; x += 1) l.rect(x, 35 + Math.round((1 - ((x - 40) / 35) ** 2) * 9), 1, 2, "#3a2266"); }); for (let x = 14; x < 70; x += 8) g.rect(x, 38 + Math.round((1 - ((x - 40) / 35) ** 2) * 9), 1, 5, "#ff7ac0"); return g; }
    g.part((l) => { for (let y = 12; y < 58; y += 1) for (let x = 3; x < 77; x += 1) if (inEye(x, y)) l.px(x, y, y < 25 ? "#c6b8ec" : x > 62 ? "#d8ccf4" : "#ffffff"); });
    for (const [x0, y0, x1, y1] of [[9, 36, 19, 34], [13, 39, 21, 42], [70, 34, 61, 32], [67, 40, 59, 43]]) stroke(g, x0, y0, x1, y1, "#ff9ad0");
    const [cx, cy] = [40 + px, 35 + py];
    for (let y = 12; y < 58; y += 1) for (let x = 3; x < 77; x += 1) { const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy]; const d = Math.hypot(dx, dy); if (d > 15 || !inEye(x, y)) continue; const spoke = Math.floor((Math.atan2(dy, dx) + 4) * 7) & 1; g.px(x, y, d > 14 ? OUTLINE : d < 6.4 && Math.abs(dx) < 3.4 ? "#0c0716" : d < 7 && Math.abs(dx) < 4.4 ? "#ffcf4d" : spoke ? "#27a89e" : dy < -5 ? "#1f8f9a" : "#6ff0dc"); }
    g.rect(cx - 7, cy - 8, 4, 4, "#ffffff"); g.rect(cx + 4, cy + 5, 2, 2, "#ffffff"); halo(g, 40, 35, 38, "#6ff0dc", 0.06);
    return g;
  } },

  arch: { looks: 1, frames: { rift: 6, sand: 1 }, slow: 1.4, draw(g, b, look, frame) {
    const there = b.name === "rift";
    for (const x of [19, 95]) groundShadow(g, x, 91, 14, 3);
    if (!there) { // wind made it; nobody can say how it still stands
      const st = ["#8a5a34", "#b07a48", "#d3a062", "#e8c088", "#f8dcaa"];
      const band = (x, y) => (Math.floor((y + Math.sin(x * 0.07) * 4) / 6) % 3 === 0 ? -0.34 : 0.1);
      g.part((l) => { for (let y = 3; y < 94; y += 1) for (let x = 3; x < 109; x += 1) {
        const outer = ((x - 56) / (50 + smooth(3, y, 9, 4) * 4)) ** 2 + ((y - 78) / (72 + smooth(x, 2, 12, 5) * 5)) ** 2 < 1 || (y > 72 && (x > 4 + smooth(1, y, 6, 2) * 3 && x < 107 - smooth(8, y, 6, 3) * 3));
        const inner = ((x - 56) / (26 + smooth(7, y, 7, 8) * 5 - (y > 82 ? (y - 82) * 0.3 : 0))) ** 2 + ((y - 80) / (50 + smooth(x, 9, 9, 6) * 5)) ** 2 < 1 || (y > 80 && Math.abs(x - 56) < 26);
        if (outer && !inner) l.px(x, y, rocky(st, 7, 10, 3, (i, j) => band(i, j) + (i < 26 ? 0.2 : i > 88 ? -0.45 : j > 28 && j < 44 && i > 34 ? -0.3 : 0))(x, y));
      } });
      for (const [x0, y0, x1, y1] of [[40, 12, 44, 22], [70, 9, 68, 20], [14, 50, 20, 60], [96, 46, 92, 58]]) stroke(g, x0, y0, x1, y1, st[0]);
      g.part((l) => crow(l, 60, 2)); g.part((l) => crow(l, 68, 2, true));
      g.part((l) => { ball(l, 28, 90, 4, 3, ramp("#b07a48"), 0.3, 2); ball(l, 84, 90, 3.4, 2.6, ramp("#b07a48"), 0.3, 4); });
      drift(g, [[14, 94, 10, 1.6], [98, 94, 9, 1.6]]);
      return g;
    }
    // two pillars and a curve of stones that never touch: through it you see another sky
    const c = ["#8f7cc4", "#d8ccf4", "#ffffff"];
    for (let y = 16; y < 88; y += 1) for (let x = 24; x < 88; x += 1) { const k = ((x - 56) / 31) ** 2 + ((y - 52) / 42) ** 2; if (k < 1 || (y > 52 && Math.abs(x - 56) < 28 && y < 86)) { const swirl = smooth(x + frame * 2, y - frame, 9, 3); const edge = Math.min(1, Math.max(0, (1 - Math.min(1, k)) * 5)); g.px(x, y, withAlpha(swirl > 0.62 ? "#ff8ad8" : swirl > 0.5 ? "#6b45a0" : swirl < 0.3 ? "#27a89e" : "#2a1656", (y > 78 ? (88 - y) / 10 : 1) * (0.34 + edge * 0.3))); } }
    for (let i = 0; i < 14; i += 1) { const [x, y] = [32 + (hash8(i, 1, 3) % 48), 20 + (hash8(i, 2, 3) % 56)]; if ((i + frame) % 4) g.px(x, y, "#ffffff"); }
    for (const x of [5, 81]) { g.part((l) => { block(l, x, 84, 26, 10, 3, c); }); g.part((l) => { area(l, [[x + 3, 85], [x + 5, 50], [x + 21, 50], [x + 23, 85]], masonry(c, x, 9, 6)); }); shadow(g, [[x + 16, 50], [x + 21, 50], [x + 23, 85], [x + 16, 85]], 0.2); g.part((l) => { l.rect(x + 2, 47, 22, 4, c[2]); }); for (const [i, y] of [58, 66, 74].entries()) { g.rect(x + 9, y, 8, 1, (frame + i) % 6 < 3 ? "#ffcf4d" : "#ff7ac0"); g.rect(x + 12, y - 2, 2, 5, (frame + i) % 6 < 3 ? "#ffcf4d" : "#ff7ac0"); } }
    for (let i = 0; i < 9; i += 1) { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; const bob = Math.sin(frame * 1.05 + i * 1.3) * 1.4; const [x, y] = [56 + Math.cos(a) * 38, 46 + Math.sin(a) * (35 + bob)]; const r = i === 4 ? 8 : 6; g.part((l) => { const u = [Math.cos(a), Math.sin(a)]; const q = (s, t) => [x + u[0] * s - u[1] * t, y + u[1] * s + u[0] * t]; area(l, [q(-r * 0.8, -r * 0.7), q(r * 0.8, -r * 0.95), q(r * 0.8, r * 0.95), q(-r * 0.8, r * 0.7)], (px, py) => (px + py < x + y - 3 ? c[2] : px + py > x + y + 4 ? c[0] : c[1])); }); if (i === 4) { g.part((l) => ball(l, x + 0.5, y + 0.5, 3, 3, HUES.sun)); halo(g, x, y, 10, "#ffe07a", 0.24); } }
    return g;
  } },

  mirror: { looks: 4, frames: (place, look) => (look === 1 ? [0, 1, 2, 0] : 4), slow: 3, draw(g, b, look, frame) {
    const frameTone = [ramp("#e8b83a"), ["#8f7cc4", "#d8ccf4", "#ffffff"], ramp("#ff7ac0"), ramp("#3fd6c8")][look];
    groundShadow(g, 17, 44, 12, 2.4);
    const round = look & 1;
    const shape = (l, r, paint) => { for (let y = 1; y < 40; y += 1) for (let x = 1; x < 31; x += 1) { const [dx, dy] = [(x + 0.5 - 16) / (13 - r), (y + 0.5 - 20) / (19 - r)]; if (round ? dx * dx + dy * dy < 1 : Math.abs(dx) < 0.86 && dy < 0.98 && (dy > -0.45 || dx * dx * 0.95 + ((dy + 0.45) / 0.55) ** 2 < 1)) l.px(x, y, paint(x, y)); } };
    g.part((l) => { l.rect(5, 41, 22, 5, frameTone[1]); l.rect(5, 41, 22, 1, frameTone[2]); l.rect(5, 45, 22, 1, frameTone[0]); l.rect(8, 37, 3, 5, frameTone[1]); l.rect(21, 37, 3, 5, frameTone[0]); });
    g.part((l) => shape(l, 0, (x, y) => (x + y < 24 ? frameTone[2] : x + y > 46 ? frameTone[0] : frameTone[1])));
    // what it shows isn't what stands before it
    const sky = [["#9fd3f0", "#c8e8f8"], ["#160c33", "#2a1656"], ["#f5d7a0", "#ffe8c0"], ["#c9dcf0", "#e8f0fa"]][look];
    g.part((l) => shape(l, 3, (x, y) => (y < 22 ? sky[(x + y) % 9 === 0 ? 1 : 0] : [["#4f8f3a", "#68aa4b"], ["#ff8ad8", "#ffc0ea"], ["#e1c07d", "#efd49a"], ["#e7edf5", "#ffffff"]][look][(x * 3 + y) % 7 === 0 ? 1 : 0])));
    const walk = [9, 13, 18, 22][frame];
    if (look === 0) { g.rect(20, 16, 4, 6, "#f0e2c4"); g.rect(19, 14, 6, 2, "#b5482f"); g.rect(walk - 1, 24, 3, 4, "#3d6aa8"); g.rect(walk - 1, 22, 3, 2, "#ffd8b0"); }
    else if (look === 1) { for (const [x, y] of [[10, 9], [20, 12], [14, 16], [22, 18]]) g.px(x, y, (x + frame) % 3 ? "#ffffff" : "#8affea"); ball(g, 16, 13, 3, 3, HUES.sun); g.rect(12, 26, 8, 1, "#ffffff"); }
    else if (look === 2) { area(g, [[10, 24], [16, 15], [23, 24]], "#c99a58"); area(g, [[16, 15], [23, 24], [18, 24]], "#8a6238"); g.rect(walk, 27, 3, 2, "#7a4a26"); }
    else { area(g, [[8, 24], [14, 12], [20, 24]], "#8fa6c4"); area(g, [[12, 16], [14, 12], [16, 16]], "#ffffff"); for (let i = 0; i < 6; i += 1) g.px(9 + ((i * 5) % 14), 8 + ((i * 7 + frame * 4) % 24), "#ffffff"); }
    stroke(g, 9, 22, 17, 8, withAlpha("#ffffff", 0.34), 2); stroke(g, 20, 32, 23, 25, withAlpha("#ffffff", 0.3), 1);
    g.part((l) => ball(l, 16, 2.6, 2.6, 2.4, [HUES.rose, HUES.sun, HUES.teal, HUES.rose][look]));
    return g;
  } },

  tendril: { looks: 4, frames: 6, slow: 2.4, draw(g, b, look, frame) {
    const c = [["#167a7c", "#27aaa6", "#8af5ea"], ["#8f2f78", "#d8559e", "#ffb0dc"], ["#5a3a9a", "#9d7bdf", "#dcc8ff"], ["#b5782a", "#e8b83a", "#fff1a8"]][look];
    groundShadow(g, 17, 59, 8, 2.4);
    const h = [54, 46, 50, 40][look]; const wave = (k) => Math.sin(k * 4.2 + frame * 1.05 + look) * 6 * k + (look & 1 ? -1 : 1) * k * k * 5;
    g.part((l) => { for (let i = 0; i <= h * 1.5; i += 1) { const k = i / (h * 1.5); const r = 5 * (1 - k) ** 0.8 + 1.1; const [x, y] = [16 + wave(k), 61 - k * h]; ball(l, x, y, r, Math.max(1.2, r * 0.6), c); } });
    for (let i = 1; i < 9; i += 1) { const k = i / 9.5; const r = 5 * (1 - k) ** 0.8; const [x, y] = [16 + wave(k) + r * 0.5, 61 - k * h]; g.rect(Math.round(x) - 1, Math.round(y), k < 0.5 ? 2 : 1, k < 0.5 ? 2 : 1, i % 2 ? c[2] : "#ffffff"); }
    const [tx, ty] = [16 + wave(1), 61 - h]; g.part((l) => { ball(l, tx, ty, 3, 3, look & 1 ? HUES.teal : HUES.sun); }); halo(g, tx, ty, 7, look & 1 ? "#8affea" : "#ffe07a", 0.24);
    g.part((l) => { l.rect(11, 58, 11, 4, "#8f62c9"); l.rect(11, 58, 11, 1, "#c8a8f0"); });
    return g;
  } },

  stairs: { looks: 1, frames: 6, slow: 2, draw(g, b, look, frame) {
    const c = ["#8f7cc4", "#d0c2f0", "#ffffff"];
    groundShadow(g, 42, 106, 33, 3);
    // up they go, wider at the bottom, and then there's nothing
    g.part((l) => { block(l, 8, 98, 64, 12, 4, c); });
    const steps = 9;
    for (let i = 0; i < steps; i += 1) { const w = 56 - i * 3.4; const [x, y] = [Math.round(12 + i * 1.5), 92 - i * 7]; g.part((l) => { l.rect(x, y, Math.round(w), 8 + (i < 3 ? 6 : 0), c[1]); l.rect(x, y, Math.round(w), 3, c[2]); l.rect(x, y + 3, Math.round(w), 1, c[0]); l.rect(x + Math.round(w) - 3, y + 3, 3, 5, c[0]); }); if (i % 2) g.rect(x + 4, y + 5, Math.round(w) - 10, 1, mix(c[1], c[0], 0.5)); }
    // the runner somebody rolled out, for whom?
    for (let i = 0; i < steps; i += 1) { const y = 92 - i * 7; g.rect(36 - (12 - i) * 0.5, y, 12 - i * 0.5, 3, "#ff7ac0"); g.rect(36 - (12 - i) * 0.5, y + 3, 12 - i * 0.5, 4, "#c8488e"); g.rect(36 - (12 - i) * 0.5, y, 1, 7, "#ffcf4d"); g.rect(Math.round(36 - (12 - i) * 0.5 + 12 - i * 0.5) - 1, y, 1, 7, "#ffcf4d"); }
    for (const [i, [x, y, w]] of [[29, 24, 20], [36, 13, 14], [44, 5, 9]].entries()) { const hop = Math.round(Math.sin(frame * 1.05 + i * 1.4) * 1.5); g.part((l) => { l.rect(x, y + hop, w, 6, c[1]); l.rect(x, y + hop, w, 2, c[2]); l.rect(x + w - 2, y + hop + 2, 2, 4, c[0]); }); }
    for (const [x, y] of [[8, 94], [68, 94]]) { g.part((l) => { l.rect(x, y - 12, 4, 16, c[1]); l.rect(x, y - 12, 1, 16, c[2]); }); g.part((l) => ball(l, x + 2, y - 15, 3.4, 3.4, x < 40 ? HUES.teal : HUES.sun)); halo(g, x + 2, y - 15, 8, x < 40 ? "#8affea" : "#ffe07a", 0.24); }
    for (let i = 0; i < 7; i += 1) { const y = 60 - ((i * 13 + frame * 3) % 58); g.rect(22 + ((i * 17) % 42), y, 1, 1, i & 1 ? "#ffffff" : "#ffcf4d"); }
    // one shoe on the last step that holds
    g.part((l) => { l.rect(33, 32, 6, 3, "#e2443f"); l.rect(33, 30, 3, 2, "#e2443f"); }); g.rect(34, 30, 2, 1, "#ffffff");
    cat(g, 58, 91, "#f7f0ff", true);
    return g;
  } },

  clockface: { looks: 2, frames: 8, slow: 1, draw(g, b, look, frame) {
    const rim = look ? ramp("#e8b83a") : ["#8f7cc4", "#d8ccf4", "#ffffff"];
    groundShadow(g, 34, 60, 21, 2.8);
    g.part((l) => { block(l, 12, 54, 40, 8, 3, ["#8f7cc4", "#c6b8ec", "#f7f0ff"]); }); g.part((l) => { area(l, [[22, 56], [26, 46], [38, 46], [42, 56]], rim[1]); });
    // the lower edge has begun to run
    g.part((l) => { ball(l, 32, 27, 26, 25, rim); for (const [x, n] of [[14, 6], [20, 12], [44, 9], [49, 4]]) { l.rect(x, 40, 4, n + 3, rim[x > 40 ? 0 : 1]); ball(l, x + 2, 43 + n, 2, 2.4, rim); } });
    g.part((l) => { ball(l, 32, 27, 21, 20, ["#f0e8ff", "#ffffff", "#ffffff"]); });
    for (let i = 0; i < 12; i += 1) { const a = (i * Math.PI) / 6 - Math.PI / 2; const [x, y] = [32 + Math.cos(a) * 17, 27 + Math.sin(a) * 16]; if (i % 3 === 0) g.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, "#6b45a0"); else g.rect(Math.round(x), Math.round(y), 1, 1, "#8f7cc4"); }
    text(g, ["13", "4", "?", "7"][frame >> 1], 27, 32, "#d8ccf4", { font: "5x7" });
    // it runs backwards, and the short hand doesn't care
    const a = -Math.PI / 2 - (frame / 8) * Math.PI * 2; const z = 0.7;
    stroke(g, 32, 27, 32 + Math.cos(z) * 10, 27 + Math.sin(z) * 10, "#3a2266", 3); stroke(g, 32, 27, 32 + Math.cos(a) * 16, 27 + Math.sin(a) * 15, "#ff5fa8", 2); g.part((l) => ball(l, 32.5, 27.5, 2.6, 2.6, HUES.sun));
    stroke(g, 17, 20, 25, 10, withAlpha("#c8fff4", 0.6), 2);
    g.part((l) => { ball(l, 32, 2.6, 3, 2.4, HUES.rose); });
    flat(g, (l) => { ball(l, 22, 62, 5, 1.6, [rim[1], rim[2], rim[2]]); }, { outline: false });
    return g;
  } },

  door: { looks: 5, frames: (place, look) => (look === 0 ? 2 : look === 4 ? [0, 1, 2, 1] : 4), slow: 3, draw(g, b, look, frame) {
    const wood = [ramp("#c8402e"), ramp("#2f7fb3"), ramp("#e8b83a"), ramp("#3f8a5a"), ["#8f7cc4", "#d8ccf4", "#ffffff"]][look];
    const jamb = ["#8f7cc4", "#e0d4fa", "#ffffff"];
    groundShadow(g, 17, 45, 13, 2.2);
    g.part((l) => { l.rect(5, 3, 21, 42, jamb[1]); l.rect(5, 3, 21, 2, jamb[2]); l.rect(5, 3, 2, 42, jamb[2]); l.rect(24, 3, 2, 42, jamb[0]); l.rect(4, 43, 24, 3, jamb[1]); l.rect(4, 43, 24, 1, jamb[2]); });
    // through it: a kitchen, a beach, rain, a wood at noon, only stars
    const view = [["#ffcf8a", "#a8603a"], ["#8fd8f0", "#efd49a"], ["#4a5a74", "#2f3a50"], ["#a8d870", "#4a8f38"], ["#160c33", "#0c0716"]][look];
    g.part((l) => { l.rect(8, 7, 15, 36, view[0]); l.rect(8, 29, 15, 14, view[1]); });
    if (look === 0) { g.rect(10, 13, 6, 6, "#fff6dc"); g.rect(13, 13, 1, 6, "#8a4a2a"); g.rect(9, 27, 9, 2, "#7a3a24"); g.rect(11, 24, 4, 3, "#e8e0d8"); g.rect(12, 21 - (frame & 1), 1, 2, withAlpha("#ffffff", 0.8)); }
    else if (look === 1) { g.rect(8, 25, 15, 4, "#2f9fb8"); g.rect(9 + frame, 26, 5, 1, "#ffffff"); ball(g, 13, 14, 3, 3, HUES.sun); g.rect(11, 34, 4, 2, "#e2604d"); }
    else if (look === 2) { for (let i = 0; i < 12; i += 1) g.rect(9 + ((i * 5) % 14), 8 + ((i * 11 + frame * 9) % 32), 1, 4, "#a8c0dc"); g.rect(11, 24, 2, 6, "#ffcf4d"); }
    else if (look === 3) { for (const x of [9, 14]) { g.rect(x, 14, 3, 20, "#6b4a30"); } ball(g, 13, 12, 6, 5, LEAVES[1], 0.8, 3); g.rect(12 + frame, 32, 3, 2, "#c97a3a"); }
    else for (let i = 0; i < 12; i += 1) g.px(9 + ((i * 7) % 13), 9 + ((i * 13) % 32), (i + frame) % 4 ? "#ffffff" : "#ff8ad8");
    // the leaf stands ajar on the right, the light of the other place falls out
    g.part((l) => { area(l, [[17, 7], [23, 4], [23, 45], [17, 43]], (x, y) => (x > 21 ? wood[0] : (y > 10 && y < 20) || (y > 25 && y < 38) ? (x < 19 ? wood[1] : wood[0]) : x < 18 ? wood[2] : wood[1])); }); g.rect(18, 24, 1, 2, "#ffcf4d");
    for (let k = 0; k < 2; k += 1) g.rect(8 - k, 46 + k, 11 + k, 1, withAlpha(view[0], 0.5));
    if (look === 3) cat(g, 1, 40, "#3a3048");
    return g;
  } },
});
