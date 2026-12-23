// Loxper city: what the painters of the city share. Hashes and noise, packed colours, and shaded shapes with one dark
// outline (picture, ball, tube, block, poly…). Pure: no DOM.

import { gridSurface, mix, OUTLINE, parseColor, withAlpha } from "./world-art.js";

// ---------------------------------------------------------------- numbers: hashes, noise, packed colours

// The same hash everywhere, as an integer 0-255 (a float would cost more in the inner loops).
export function hash8(x, y, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 8) & 255;
}

// Smooth noise 0-1: a hash on a grid of `cell` px, eased between the corners.
export function smooth(x, y, cell, seed) {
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
export function smoothField(x0, y0, w, h, cell, seed) {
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

// smooth() into a buffer that's already there, for small boxes many times over.
export function smoothInto(out, x0, y0, w, h, cell, seed) {
  let gyKnown = null;
  let gxKnown = null;
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  for (let y = 0; y < h; y += 1) {
    const gy = Math.floor((y0 + y) / cell);
    let fy = (y0 + y) / cell - gy;
    fy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < w; x += 1) {
      const gx = Math.floor((x0 + x) / cell);
      if (gx !== gxKnown || gy !== gyKnown) {
        a = hash8(gx, gy, seed);
        b = hash8(gx + 1, gy, seed);
        c = hash8(gx, gy + 1, seed);
        d = hash8(gx + 1, gy + 1, seed);
        gxKnown = gx;
        gyKnown = gy;
      }
      let fx = (x0 + x) / cell - gx;
      fx = fx * fx * (3 - 2 * fx);
      out[y * w + x] = (a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy) / 255;
    }
  }
  return out;
}

// How far every cell of a grid is from the nearest one that counts (`from` is true there), in cells, rounded corners and
// all, never more than `limit`. Two sweeps with steps of 1 and 1.4.
export function reachOf(w, h, from, limit) {
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i += 1) out[i] = from(i) ? 0 : limit;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      let best = out[i];
      if (!best) continue;
      if (x && out[i - 1] + 1 < best) best = out[i - 1] + 1;
      if (y) {
        if (out[i - w] + 1 < best) best = out[i - w] + 1;
        if (x && out[i - w - 1] + 1.4 < best) best = out[i - w - 1] + 1.4;
        if (x < w - 1 && out[i - w + 1] + 1.4 < best) best = out[i - w + 1] + 1.4;
      }
      out[i] = best;
    }
  for (let y = h - 1; y >= 0; y -= 1)
    for (let x = w - 1; x >= 0; x -= 1) {
      const i = y * w + x;
      let best = out[i];
      if (!best) continue;
      if (x < w - 1 && out[i + 1] + 1 < best) best = out[i + 1] + 1;
      if (y < h - 1) {
        if (out[i + w] + 1 < best) best = out[i + w] + 1;
        if (x < w - 1 && out[i + w + 1] + 1.4 < best) best = out[i + w + 1] + 1.4;
        if (x && out[i + w - 1] + 1.4 < best) best = out[i + w - 1] + 1.4;
      }
      out[i] = best;
    }
  return out;
}

// A 4×4 ordered pattern (0-15): how one tone turns into the next, as on a 16-bit screen.
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Colours as one number, bytes R, G, B, A in memory order: what gridSurface keeps in `data`.
const packed = new Map();
export function P(color) {
  let value = packed.get(color);
  if (value === undefined) {
    const [r, g, b] = parseColor(color);
    value = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    packed.set(color, value);
  }
  return value;
}
const hexes = new Map();
export function hexOf(value) {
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
export function blend(p, q, amount) {
  const k = (amount * 256) | 0;
  const j = 256 - k;
  const rb = (((p & 0xff00ff) * j + (q & 0xff00ff) * k) >>> 8) & 0xff00ff;
  const g = (((p & 0xff00) * j + (q & 0xff00) * k) >>> 8) & 0xff00;
  return (0xff000000 | rb | g) >>> 0;
}
export const BLACK = 0xff000000;

// The cell of a running bond: -1 on a joint, else a number 0-255 for that stone.
export function slab(x, y, w, h, shift, seed) {
  const row = Math.floor(y / h);
  const xx = x + (row & 1 ? shift : 0);
  const col = Math.floor(xx / w);
  if (y - row * h === h - 1 || xx - col * w === w - 1) return -1;
  return hash8(col, row, seed);
}

// ---------------------------------------------------------------- the picture kit: shaded shapes with one dark outline

// Three tones of a colour: shadows lean to violet, light to warm yellow, as on the crew.
export const ramp = (color, dark = 0.34, light = 0.3) => [mix(color, "#1c1236", dark), color, mix(color, "#fff4d0", light)];

// A picture in memory. part(paint) paints something on its own sheet and lays it down with an outline around it.
export function picture(w, h) {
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
export function groundShadow(g, cx, cy, rx, ry, amount = 0.3) {
  const color = withAlpha(OUTLINE, amount);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) g.px(x, y, color);
}

// A round thing lit from the top left; rough > 0 breaks the tones into leaves or stone.
export function ball(l, cx, cy, rx, ry, [dk, md, lt], rough = 0, seed = 0) {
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
export function tube(l, x, y, w, h, [dk, md, lt]) {
  l.rect(x, y, w, h, md);
  if (w > 2) l.rect(x + (w > 5 ? 1 : 0), y, Math.max(1, Math.round(w * 0.2)), h, lt);
  l.rect(x + w - Math.max(1, Math.round(w * 0.28)), y, Math.max(1, Math.round(w * 0.28)), h, dk);
}
// A block seen from above and in front: its top face and its front.
export function block(l, x, y, w, h, top, [dk, md, lt]) {
  l.rect(x, y, w, top, lt);
  l.rect(x, y + top, w, h - top, md);
  l.rect(x, y + h - 1, w, 1, dk);
  l.rect(x + w - 1, y + top, 1, h - top, dk);
}
export function poly(l, points, color) {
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
export function stroke(l, x0, y0, x1, y1, color, thick = 1) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= steps; i += 1) l.rect(Math.round(x0 + ((x1 - x0) * i) / steps - (thick - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / steps - (thick - 1) / 2), thick, thick, color);
}
export function ring(l, cx, cy, rx, ry, color, thick = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1 && (dx / Math.max(0.1, rx - thick)) ** 2 + (dy / Math.max(0.1, ry - thick)) ** 2 > 1) l.px(x, y, color);
    }
}
// Light in the air around a lamp or a sign, in two soft steps.
export function halo(g, cx, cy, radius, color, amount = 0.28) {
  for (let y = Math.floor(cy - radius); y <= cy + radius; y += 1)
    for (let x = Math.floor(cx - radius); x <= cx + radius; x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius;
      if (d < 1) g.px(x, y, withAlpha(color, Math.round((d < 0.45 ? amount : d < 0.75 ? amount * 0.55 : amount * 0.25) * 20) / 20));
    }
}

export const WOODEN = ramp("#8a5a30");
export const DARKWOOD = ramp("#5f3f28");
export const IRON = ramp("#4a4f5a");
export const STEEL = ramp("#9aa1ad");
export const SNOW = ["#b9cbe0", "#eef3f9", "#ffffff"];

export const tones = (...colors) => colors.map(P);

export const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const ICE = tones("#e6f4fb", "#ffffff", "#7fb0d0", "#5f94b8");

// Copies packed pixels to any surface, a run of one colour at a time.
export function blit(s, data, w, h, x, y, { flip = false, alpha = 1 } = {}) {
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
