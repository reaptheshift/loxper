// Loxper world: what the monuments look like, piece by piece. Every design is a list of parts from the ground up, each
// painted by code and set in place by the crane; its lamps, and what moves on it once it's finished. Also what is
// carried to it, the scaffolding, the crane and its crew. The rules of building: monument.js. Pure: no DOM.

import { gridSurface, mix, OUTLINE, withAlpha } from "./world-art.js";
import { BAYER, blit, hash8, P, picture, ramp, stroke } from "./pixel-kit.js";

// A monument's own sheet: its middle is x 108, the front edge of its foot stands on y 350.
export const SHEET = { w: 216, h: 360, middle: 108, ground: 350 };

// ---------------------------------------------------------------- shapes with volume, lit from the top left

const five = (color) => [mix(color, "#120b2a", 0.62), mix(color, "#1c1236", 0.34), color, mix(color, "#fff4d0", 0.24), mix(color, "#fffaf0", 0.52)].map(P);
const PALE = five("#a9a5c4");
const STONE = five("#8580a6");
const DEEP = five("#57527a");
const NIGHT = five("#353052");
const BRONZE = five("#b07a4c");
const GOLD = five("#e8b04a");
const JADE = five("#3fa58c");
const RUST = five("#c8553d");
const SILVER = five("#c3cbdc");
const MOON = five("#f0dca4");
const CLOUD = five("#8f8fd0");
const BARK = five("#7a6a92");

// One pixel: lum -1 (dark) to 1 (light), the tones meeting in a pattern of dots.
function ink(l, x, y, lum, tones) {
  if (x < 0 || y < 0 || x >= l.w || y >= l.h) return;
  const k = (lum + 1) * 2.5 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * 0.75;
  l.data[y * l.w + x] = tones[k < 0 ? 0 : k > 4.99 ? 4 : Math.floor(k)];
}
// Any outline of corners, round from left to right (lean) and darker towards its foot (fall). rough: weathered stone.
function mass(l, points, tones, { lean = 0.5, fall = 0.35, lift = 0.1, rough = 0.12, seed = 1 } = {}) {
  const top = Math.floor(Math.min(...points.map((p) => p[1])));
  const low = Math.ceil(Math.max(...points.map((p) => p[1])));
  for (let y = top; y < low; y += 1) {
    const xs = [];
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
    });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const [from, to] = [Math.round(xs[i]), Math.round(xs[i + 1])];
      const v = ((y - top) / Math.max(1, low - top)) * 2 - 1;
      for (let x = from; x < to; x += 1) {
        const u = ((x + 0.5 - from) / (to - from)) * 2 - 1;
        ink(l, x, y, lift - u * lean - v * fall + (hash8(x >> 1, y >> 1, seed) / 255 - 0.5) * rough, tones);
      }
    }
  }
}
const slab = (l, x, y, w, h, tones, how) => mass(l, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], tones, how);
// A block one looks down on a little: its top, a lit edge, its front.
function block(l, x, y, w, h, top, tones, how = {}) {
  slab(l, x, y, w, top, tones, { lean: 0.15, fall: 0.1, lift: 0.62, rough: 0.1, ...how.top });
  slab(l, x, y + top, w, h - top, tones, { lean: 0.32, fall: 0.3, lift: -0.02, ...how });
  l.rect(x, y + top, w, 1, hex(tones[4]));
}
function orb(l, cx, cy, rx, ry, tones, { lift = 0.05, rough = 0 } = {}) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
    const [u, v] = [(x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry];
    if (u * u + v * v <= 1) ink(l, x, y, lift - u * 0.55 - v * 0.75 + (rough ? (hash8(x >> 1, y >> 1, 5) / 255 - 0.5) * rough : 0), tones);
  }
}
// A round limb from one point to another: arms, branches, a dragon's body.
function limb(l, x0, y0, x1, y1, r0, r1, tones, { lift = 0.05, mark = null } = {}) {
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [dx, dy] = [(x1 - x0) / long, (y1 - y0) / long];
  const reach = Math.max(r0, r1);
  for (let y = Math.floor(Math.min(y0, y1) - reach); y <= Math.max(y0, y1) + reach; y += 1) for (let x = Math.floor(Math.min(x0, x1) - reach); x <= Math.max(x0, x1) + reach; x += 1) {
    const along = Math.max(0, Math.min(long, (x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy));
    const r = r0 + ((r1 - r0) * along) / long;
    const [nx, ny] = [(x + 0.5 - x0 - dx * along) / r, (y + 0.5 - y0 - dy * along) / r];
    if (nx * nx + ny * ny > 1) continue;
    ink(l, x, y, lift - nx * 0.6 - ny * 0.75, mark?.(along, nx * -dy + ny * dx) ?? tones);
  }
}
const hexes = new Map();
function hex(value) {
  if (!hexes.has(value)) hexes.set(value, `#${[0, 8, 16].map((k) => ((value >>> k) & 255).toString(16).padStart(2, "0")).join("")}`);
  return hexes.get(value);
}
const line = (l, points, tones, dark = 1) => points.slice(1).forEach(([x, y], i) => stroke(l, points[i][0], points[i][1], x, y, hex(tones[dark])));
const mirror = (points) => points.map(([x, y]) => [SHEET.w - x, y]);

// ---------------------------------------------------------------- the designs

// A part: { kind (what is carried there), z (what covers what), paint(l) }. A light: [x, y, w, h, colour, glow, part].
class Plan {
  constructor() {
    this.parts = [];
    this.lights = [];
    this.seam = OUTLINE; // the line round a part: softer where many panels make one skin
  }

  add(kind, z, paint, lights = []) {
    for (const [x, y, w, h, color, glow = 0] of lights) this.lights.push({ x, y, w, h, color, glow, part: this.parts.length });
    this.parts.push({ kind, z, paint, seam: this.seam });
    return this;
  }
}
const CYAN = "#6ff4ea";
const PINK = "#ff77b4";
const AMBER = "#ffd27a";
const VIOLET = "#b79bff";

// The one who sits there and holds the light for whoever comes home late.
function keeper() {
  const plan = new Plan();
  const runes = (x, y, n, step, color) => Array.from({ length: n }, (_, i) => [x + i * step, y + (i % 2), 4, i % 3 ? 3 : 5, color]);
  plan.add("block", 0, (l) => block(l, 16, 314, 184, 36, 12, DEEP), runes(28, 334, 16, 10.4, CYAN));
  plan.add("block", 1, (l) => block(l, 30, 296, 156, 26, 10, STONE));
  // the throne
  for (const right of [false, true]) plan.add("block", 3, (l) => {
    const x = right ? 146 : 40;
    block(l, x, 224, 30, 80, 9, DEEP);
    line(l, [[x + 6, 242], [x + 6, 296], [x + 23, 296], [x + 23, 242], [x + 6, 242]], DEEP, 0);
  }, [[right ? 158 : 52, 250, 5, 38, VIOLET, 14]]);
  const dark = { lean: 0.3, fall: 0.12, lift: -0.16, rough: 0.2 };
  plan.add("beam", 2, (l) => slab(l, 58, 190, 100, 110, NIGHT, dark));
  plan.add("beam", 2, (l) => {
    slab(l, 58, 128, 100, 64, NIGHT, dark);
    for (const x of [64, 146]) slab(l, x, 128, 5, 64, DEEP);
  }, [[70, 132, 1, 56, CYAN], [144, 132, 1, 56, CYAN]]);
  plan.add("beam", 2, (l) => {
    mass(l, [[58, 130], [58, 84], [76, 54], [108, 42], [140, 54], [158, 84], [158, 130]], NIGHT, dark);
    line(l, [[64, 128], [64, 87], [80, 60], [108, 49], [136, 60], [152, 87], [152, 128]], NIGHT, 3);
  }, [[70, 90, 1, 40, CYAN], [144, 90, 1, 40, CYAN]]);
  // feet, shins, the cloth between, the knees
  for (const m of [false, true]) plan.add("block", 9, (l) => mass(l, m ? mirror([[62, 304], [62, 290], [70, 280], [92, 280], [97, 292], [97, 304]]) : [[62, 304], [62, 290], [70, 280], [92, 280], [97, 292], [97, 304]], STONE, { lift: 0.2 }));
  for (const m of [false, true]) plan.add("beam", 8, (l) => {
    mass(l, m ? mirror([[66, 288], [64, 232], [96, 232], [93, 288]]) : [[66, 288], [64, 232], [96, 232], [93, 288]], PALE, { lean: 0.6 });
    line(l, m ? mirror([[80, 246], [80, 282]]) : [[80, 246], [80, 282]], PALE, 1);
  });
  plan.add("panel", 7, (l) => {
    mass(l, [[90, 226], [126, 226], [122, 300], [94, 300]], RUST, { lean: 0.25 });
    for (const x of [99, 108, 117]) line(l, [[x, 232], [x, 299]], RUST, 1);
    l.rect(94, 293, 28, 3, hex(GOLD[2]));
  });
  for (const m of [false, true]) plan.add("block", 10, (l) => {
    const cx = m ? 136 : 80;
    orb(l, cx, 226, 20, 17, PALE, { lift: 0.12 });
    l.rect(cx - 12, 233, 24, 1, hex(PALE[1]));
  });
  // the body
  plan.add("block", 5, (l) => mass(l, [[74, 222], [78, 178], [138, 178], [142, 222]], STONE, { lift: 0 }));
  plan.add("panel", 6, (l) => {
    mass(l, [[80, 218], [84, 184], [132, 184], [136, 218]], BRONZE, { lean: 0.6 });
    for (const y of [191, 200, 209]) line(l, [[83, y], [133, y]], BRONZE, 1);
  });
  plan.add("block", 6, (l) => mass(l, [[62, 134], [107, 126], [107, 184], [80, 184], [66, 160]], PALE, { lean: 0.25, lift: 0.22 }));
  plan.add("block", 6, (l) => mass(l, [[109, 126], [154, 134], [150, 160], [136, 184], [109, 184]], PALE, { lean: 0.35, lift: -0.08 }));
  plan.add("coil", 7, (l) => {
    orb(l, 108, 156, 12, 12, GOLD);
    orb(l, 108, 156, 8, 8, NIGHT);
  }, [[103, 151, 10, 10, AMBER, 30], [106, 149, 4, 14, AMBER], [101, 154, 14, 4, AMBER]]);
  // the arm that rests
  plan.add("beam", 11, (l) => limb(l, 156, 146, 162, 188, 11, 9, STONE));
  plan.add("beam", 12, (l) => limb(l, 162, 190, 142, 216, 9, 7, PALE));
  plan.add("block", 13, (l) => {
    mass(l, [[126, 212], [148, 208], [152, 218], [146, 224], [126, 224]], STONE, { lift: 0.2 });
    for (const x of [131, 136, 141]) line(l, [[x, 217], [x, 223]], STONE, 0);
  });
  // the one that holds the light out
  plan.add("beam", 11, (l) => limb(l, 60, 146, 38, 124, 11, 9, STONE));
  plan.add("beam", 12, (l) => limb(l, 37, 122, 33, 86, 9, 7, PALE));
  for (const m of [false, true]) plan.add("block", 14, (l) => {
    orb(l, m ? 154 : 62, 138, 17, 15, BRONZE, { lift: 0.1 });
    orb(l, m ? 154 : 62, 136, 9, 7, GOLD);
  });
  plan.add("block", 14, (l) => {
    mass(l, [[22, 84], [24, 72], [42, 72], [45, 84], [40, 91], [27, 91]], STONE, { lift: 0.2 });
    for (const x of [28, 33, 38]) line(l, [[x, 74], [x, 82]], STONE, 0);
  });
  // neck, head, the face, and what it wears
  plan.add("beam", 7, (l) => slab(l, 98, 112, 20, 18, DEEP));
  plan.add("block", 8, (l) => mass(l, [[80, 124], [78, 92], [86, 70], [108, 60], [130, 70], [138, 92], [136, 124], [122, 130], [94, 130]], BRONZE, { lean: 0.6 }));
  plan.add("face", 9, (l) => {
    mass(l, [[88, 120], [86, 90], [94, 78], [122, 78], [130, 90], [128, 120], [116, 128], [100, 128]], PALE, { lean: 0.42, lift: 0.18, rough: 0 });
    // brow, closed-lipped smile, the nose and its shadow
    line(l, [[91, 93], [97, 90], [104, 92]], PALE, 0);
    line(l, [[112, 92], [119, 90], [125, 93]], PALE, 0);
    slab(l, 106, 94, 4, 14, PALE, { lift: 0.55, lean: 0 });
    l.rect(110, 95, 2, 14, hex(PALE[1]));
    line(l, [[100, 117], [104, 119], [112, 119], [116, 117]], PALE, 0);
    l.rect(93, 97, 9, 3, hex(NIGHT[0]));
    l.rect(114, 97, 9, 3, hex(NIGHT[0]));
  }, [[94, 98, 7, 1, AMBER, 9], [115, 98, 7, 1, AMBER, 9]]);
  plan.add("coil", 10, (l) => {
    mass(l, [[80, 84], [86, 66], [108, 56], [130, 66], [136, 84], [122, 76], [108, 73], [94, 76]], GOLD, { lean: 0.5 });
    orb(l, 108, 66, 5, 6, RUST);
  }, [[106, 63, 4, 5, PINK, 12]]);
  plan.add("coil", 1, (l) => {
    for (let k = 0; k < 13; k += 1) {
      const turn = Math.PI + (k / 12) * Math.PI;
      const long = k % 2 ? 60 : 72;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      limb(l, 108 + c * 44, 84 + s * 44, 108 + c * long, 84 + s * long, 3, 1, GOLD);
    }
  });
  // the lantern
  plan.add("coil", 15, (l) => {
    stroke(l, 33, 90, 33, 100, hex(GOLD[1]), 2);
    mass(l, [[33, 98], [48, 110], [18, 110]], GOLD);
    slab(l, 19, 146, 28, 6, GOLD);
    for (const x of [19, 32, 45]) slab(l, x, 110, 2, 37, GOLD);
  });
  plan.add("panel", 14.5, (l) => slab(l, 20, 110, 26, 36, five("#c98a3a"), { lift: 0.35, fall: -0.3 }), [[24, 114, 7, 28, AMBER, 58], [35, 114, 7, 28, AMBER], [31, 120, 4, 18, "#fff6d8"]]);
  return { id: "keeper", name: "The Lantern Keeper", sub: "Somebody holds the light now, for whoever comes home late.", accent: AMBER, plan };
}

// A piece of a ring, round like a pipe; angles in turns (0 is east, a quarter is south).
function arch(l, cx, cy, r0, r1, from, to, tones, { lift = 0.1, mark = null } = {}) {
  const [mid, thick] = [(r0 + r1) / 2, (r1 - r0) / 2];
  for (let y = Math.floor(cy - r1); y <= cy + r1; y += 1) for (let x = Math.floor(cx - r1); x <= cx + r1; x += 1) {
    const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
    const r = Math.hypot(dx, dy);
    if (r < r0 || r > r1) continue;
    const turn = (((Math.atan2(dy, dx) / (Math.PI * 2) - from) % 1) + 1) % 1;
    if (turn > to - from) continue;
    const m = (r - mid) / thick;
    ink(l, x, y, lift - ((dx / r) * 0.6 + (dy / r) * 0.75) * m, mark?.(turn / (to - from), m) ?? tones);
  }
}

// A ring one could walk through, if one knew where to. Inside it light winds itself up.
function gate() {
  const plan = new Plan();
  const [cx, cy] = [108, 156];
  plan.add("block", 0, (l) => block(l, 8, 318, 200, 32, 12, DEEP), Array.from({ length: 9 }, (_, i) => [22 + i * 21, 337, 8, 2, i % 2 ? PINK : CYAN]));
  plan.add("block", 1, (l) => block(l, 26, 298, 164, 28, 10, STONE));
  plan.add("block", 12, (l) => {
    for (const [k, y] of [288, 302, 317].entries()) block(l, 84 - k * 7, y, 48 + k * 14, 16, 6, PALE);
  });
  for (const m of [false, true]) plan.add("beam", 4, (l) => {
    const points = [[30, 306], [38, 232], [50, 214], [76, 238], [84, 306]];
    mass(l, m ? mirror(points) : points, DEEP, { lean: 0.5 });
    line(l, m ? mirror([[46, 236], [40, 300]]) : [[46, 236], [40, 300]], DEEP, 3);
  }, [[m ? 153 : 58, 256, 5, 5, AMBER, 12], [m ? 153 : 58, 270, 5, 5, AMBER], [m ? 153 : 58, 284, 5, 5, AMBER]]);
  // the ring: from the foot up, on both sides
  for (const [k, at] of [2.5, 3.5, 1.5, 4.5, 0.5, 5.5].entries()) plan.add("block", 6 + (k % 2) * 0.1, (l) => {
    const from = at / 12 - 1 / 24 - 0.04;
    arch(l, cx, cy, 74, 100, from, from + 1 / 12, STONE, { mark: (along, m) => (Math.abs(m) > 0.72 ? BRONZE : null) });
  }, [[cx + Math.cos(at * 0.5236 - 0.25) * 87 - 2, cy + Math.sin(at * 0.5236 - 0.25) * 87 - 2, 4, 4, CYAN, 9]]);
  for (const m of [false, true]) plan.add("coil", 7, (l) => {
    const x = m ? 206 : 10;
    for (let y = 132; y < 180; y += 6) orb(l, x, y, 9, 4, y % 12 ? BRONZE : GOLD, { lift: 0.15 });
  }, [[m ? 203 : 7, 124, 6, 5, PINK, 20]]);
  for (const [k, at] of [6.5, 11.5, 7.5, 10.5, 8.5, 9.5].entries()) plan.add("block", 6 + (k % 2) * 0.1, (l) => {
    const from = at / 12 - 1 / 24 - 0.04;
    arch(l, cx, cy, 74, 100, from, from + 1 / 12, STONE, { mark: (along, m) => (Math.abs(m) > 0.72 ? BRONZE : null) });
  }, [[cx + Math.cos(at * 0.5236 - 0.25) * 87 - 2, cy + Math.sin(at * 0.5236 - 0.25) * 87 - 2, 4, 4, CYAN, 9]]);
  // the light inside, from the rim to the middle
  const shades = ["#3fd6d8", "#4aa9e8", "#6f86f0", "#9a74f0", "#c46ce0", "#f06cc0", "#ff86a8", "#ffb08a"];
  shades.forEach((color, k) => plan.add("panel", 5, (l) => {
    const tones = five(color);
    for (let a = k * 0.21; a < (k + 1) * 0.21 + 0.01; a += 0.004) {
      const r = 71 * Math.exp(-a * 1.12);
      const wide = Math.max(2, r * 0.17);
      const turn = a * Math.PI * 2 + 0.4;
      const [x, y] = [cx + Math.cos(turn) * (r - wide), cy + Math.sin(turn) * (r - wide)];
      for (let j = -wide; j <= wide; j += 1) for (let i = -wide; i <= wide; i += 1) if (i * i + j * j <= wide * wide) ink(l, Math.round(x + i), Math.round(y + j), 0.35 - i / wide / 3 - j / wide / 2, tones);
    }
  }, (() => {
    const [a, spots] = [(k + 0.5) * 0.21, []];
    const r = 71 * Math.exp(-a * 1.12) * 0.83;
    spots.push([cx + Math.cos(a * 6.283 + 0.4) * r - 1, cy + Math.sin(a * 6.283 + 0.4) * r - 1, 3, 3, mix(color, "#ffffff", 0.4), 26 - k * 2]);
    return spots;
  })()));
  plan.add("coil", 8, (l) => orb(l, cx, cy, 10, 10, GOLD, { lift: 0.3 }), [[cx - 5, cy - 5, 10, 10, "#fff2c4", 50]]);
  plan.add("face", 9, (l) => {
    mass(l, [[88, 70], [94, 44], [108, 34], [122, 44], [128, 70], [108, 80]], GOLD, { lean: 0.5 });
    orb(l, 108, 58, 9, 9, NIGHT);
  }, [[104, 54, 8, 8, PINK, 24]]);
  for (const m of [false, true]) plan.add("beam", 8, (l) => {
    const points = [[78, 62], [58, 40], [62, 28], [68, 42], [90, 54]];
    mass(l, m ? mirror(points) : points, BRONZE);
  }, [[m ? 153 : 60, 33, 3, 4, CYAN, 12]]);
  return { id: "gate", name: "The Winding Gate", sub: "It leads somewhere. So far everybody has come back out on this side.", accent: CYAN, plan };
}

// A dragon that liked the tower so much that it stayed.
function dragon() {
  const plan = new Plan();
  const floors = 6;
  const at = (k) => ({ low: 302 - k * 42, half: 45 - k * 5 });
  const [scale, belly] = [JADE, GOLD];
  // its way round the tower: a turn is one time round, in front between 0 and a half
  const way = (turn) => {
    const reach = 68 - turn * 6.5;
    return [108 + Math.cos(turn * Math.PI * 2) * reach, 284 - turn * 66 + Math.sin(turn * Math.PI * 2) * 13];
  };
  const body = (l, from, to, r0, r1) => {
    const n = 26;
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [i / n, (i + 1) / n].map((k) => from + (to - from) * k);
      const r = r0 + ((r1 - r0) * i) / n;
      const [p, q] = [way(a), way(b)];
      if (i % 3 === 0) limb(l, p[0], p[1] - r + 1, p[0] + 3, p[1] - r - 5, 3, 1, RUST); // the comb on its back
      limb(l, ...p, ...q, r, r, scale, { mark: (along, side) => ((q[0] < p[0] ? -side : side) > 0.42 ? belly : (i % 2) && Math.abs(side) < 0.25 ? five("#2f8a78") : null) });
    }
  };
  plan.add("block", 0, (l) => block(l, 10, 316, 196, 34, 14, DEEP), Array.from({ length: 7 }, (_, i) => [26 + i * 27, 334, 3, 7, AMBER, 7]));
  plan.add("block", 1, (l) => block(l, 34, 298, 148, 26, 9, STONE));
  const walls = (k) => {
    const { low, half } = at(k);
    const windows = Array.from({ length: 4 - (k >> 1) }, (_, i, { length } = { length: 4 - (k >> 1) }) => [108 + (i - (length - 1) / 2) * 17 - 4, low - 21, 8, 11, i % 3 === 1 ? CYAN : AMBER, 0]);
    windows[0][5] = 18;
    plan.add(k % 2 ? "panel" : "block", 5 + k * 0.2, (l) => {
      slab(l, 108 - half, low - 29, half * 2, 30, RUST, { lean: 0.6, fall: 0.2 });
      for (const x of [108 - half, 108 + half - 4]) slab(l, x, low - 29, 4, 30, GOLD);
      if (!k) {
        slab(l, 98, low - 24, 20, 25, NIGHT);
        line(l, [[108, low - 23], [108, low]], NIGHT, 3);
      }
    }, k ? windows : [[84, low - 20, 7, 10, AMBER, 18], [125, low - 20, 7, 10, AMBER, 18]]);
  };
  const roof = (k) => {
    const { low, half } = at(k);
    const y = low - 42;
    const out = half + 15;
    plan.add("beam", 5.1 + k * 0.2, (l) => {
      mass(l, [[108 - half + 6, y], [108 + half - 6, y], [108 + half + 2, y + 7], [108 + out, y + 7], [108 + out - 5, y + 14], [108 - out + 5, y + 14], [108 - out, y + 7], [108 - half - 2, y + 7]], DEEP, { lean: 0.35, lift: 0.1 });
      for (let x = -half + 8; x < half - 4; x += 7) line(l, [[108 + x, y + 2], [108 + x * 1.14, y + 12]], DEEP, 1);
      l.rect(108 - out + 5, y + 13, out * 2 - 10, 1, hex(GOLD[2]));
    }, [[108 - out - 1, y + 5, 3, 3, PINK, 8], [108 + out - 2, y + 5, 3, 3, PINK, 8]]);
  };
  const coil = (turn, r0, r1) => {
    plan.add("scales", 12 + turn, (l) => body(l, turn, turn + 0.5, r0, r1));
    plan.add("scales", 2, (l) => body(l, turn + 0.5, turn + 1, r1, r1));
  };
  walls(0);
  roof(0);
  plan.add("scales", 13, (l) => {
    // the tail lies on the steps
    for (const [a, b, r0, r1] of [[[176, 285], [184, 303], 8, 7], [[184, 303], [166, 316], 7, 5], [[166, 316], [140, 318], 5, 3], [[140, 318], [124, 311], 3, 2]]) limb(l, ...a, ...b, r0, r1, scale);
    mass(l, [[128, 312], [112, 300], [118, 311], [106, 314], [122, 318]], RUST);
  });
  walls(1);
  roof(1);
  coil(0, 9, 11);
  walls(2);
  roof(2);
  walls(3);
  roof(3);
  coil(1, 12, 12);
  walls(4);
  roof(4);
  walls(5);
  roof(5);
  plan.add("coil", 7, (l) => {
    limb(l, 108, 52, 108, 14, 4, 1, GOLD);
    for (const [y, r] of [[46, 9], [36, 7], [27, 5]]) orb(l, 108, y, r, 3, GOLD);
  }, [[106, 10, 4, 5, "#fff2c4", 26]]);
  plan.add("scales", 15, (l) => body(l, 2, 2.44, 12, 12));
  for (const [x, y, s] of [[70, 206, 1], [150, 142, -1]]) plan.add("block", 16, (l) => {
    limb(l, x - 14 * s, y - 14, x, y, 6, 5, scale);
    for (const d of [-7, 0, 7]) limb(l, x, y, x + d, y + 9, 3, 1, GOLD);
  });
  // up behind the last roof, and round to look at who comes
  plan.add("scales", 17, (l) => {
    const neck = [[64, 129], [44, 131], [33, 112], [46, 90]];
    neck.slice(1).forEach((q, i) => limb(l, ...neck[i], ...q, 12, 12, scale, { mark: (along, side) => (side > 0.42 ? belly : null) }));
    for (const [x, y] of [[46, 118], [48, 106], [58, 97]]) limb(l, x - 2, y, x + 8, y - 5, 4, 1, RUST);
  });
  plan.add("face", 19, (l) => {
    limb(l, 44, 92, 24, 97, 6, 4, scale); // the jaw
    mass(l, [[52, 84], [18, 88], [20, 94], [50, 94]], five("#7a2438"));
    for (const x of [22, 27, 32, 37]) l.rect(x, 88, 2, 4, "#fff8e8");
    limb(l, 56, 78, 40, 74, 15, 11, scale);
    limb(l, 40, 76, 20, 81, 10, 7, scale);
    orb(l, 17, 76, 4, 4, scale, { lift: 0.3 });
    l.rect(15, 77, 2, 2, hex(scale[0]));
    line(l, [[40, 66], [52, 64]], scale, 0);
  }, [[42, 69, 6, 4, AMBER, 14], [44, 69, 2, 4, "#7a1f2e"]]);
  plan.add("coil", 18, (l) => {
    for (const [a, b, c] of [[[58, 66], [72, 48], [70, 34]], [[50, 64], [58, 44], [52, 30]]]) {
      limb(l, ...a, ...b, 4, 3, GOLD);
      limb(l, ...b, ...c, 3, 1, GOLD);
    }
    for (const [x, y] of [[74, 72], [78, 84], [74, 96]]) limb(l, 62, 82, x + 6, y, 6, 1, RUST);
  });
  plan.add("panel", 20, (l) => {
    orb(l, 16, 114, 11, 11, five("#ffb7d6"), { lift: 0.3 });
    line(l, [[18, 82], [6, 92], [4, 108]], GOLD, 3);
  }, [[11, 108, 5, 5, "#ffffff", 40]]);
  return { id: "dragon", name: "The Dragon of the East Tower", sub: "It came for one night. That was before the tower had a roof.", accent: PINK, plan };
}

// A tree for a city where nothing grows: its blossoms are lamps.
function tree() {
  const plan = new Plan();
  const seam = (along, side) => (Math.abs(((along / 26 + side * 0.4) % 1) - 0.5) < 0.09 ? five("#55d8d0") : null);
  plan.add("block", 0, (l) => {
    block(l, 22, 318, 172, 32, 12, DEEP);
    line(l, [[30, 338], [186, 338]], DEEP, 3);
  }, Array.from({ length: 8 }, (_, i) => [34 + i * 20, 342, 9, 2, i % 2 ? CYAN : PINK]));
  plan.add("block", 1, (l) => {
    mass(l, [[52, 324], [40, 300], [176, 300], [164, 324]], STONE);
    slab(l, 36, 294, 144, 8, PALE, { lift: 0.3 });
  });
  plan.add("block", 2, (l) => orb(l, 108, 296, 62, 9, five("#3c4a66")), [[70, 294, 2, 2, CYAN, 6], [90, 299, 2, 2, CYAN], [140, 296, 2, 2, CYAN, 6], [122, 300, 2, 2, CYAN]]);
  for (const m of [false, true]) plan.add("beam", 3, (l) => {
    const go = (points, r0, r1) => points.slice(1).forEach((q, i) => limb(l, ...(m ? mirror([points[i]])[0] : points[i]), ...(m ? mirror([q])[0] : q), r0 - ((r0 - r1) * i) / (points.length - 1), r0 - ((r0 - r1) * (i + 1)) / (points.length - 1), BARK));
    go([[104, 262], [92, 284], [70, 293], [52, 296]], 12, 3);
    go([[100, 270], [86, 292], [80, 299]], 8, 2);
  });
  const trunk = [[108, 288, 21], [104, 252, 17], [112, 216, 15], [106, 184, 13], [110, 150, 10], [104, 116, 7]];
  trunk.slice(1).forEach(([x, y, r], i) => plan.add("beam", 4, (l) => limb(l, trunk[i][0], trunk[i][1], x, y, trunk[i][2], r, BARK, { mark: seam })));
  const branches = [[[110, 214], [150, 192], [182, 188], 9], [[106, 206], [66, 186], [34, 184], 9], [[108, 180], [148, 152], [178, 134], 8], [[106, 176], [70, 146], [38, 128], 8], [[110, 150], [134, 112], [150, 78], 6], [[106, 146], [82, 108], [66, 76], 6]];
  for (const [a, b, c, r] of branches) plan.add("beam", 5, (l) => {
    limb(l, ...a, ...b, r, r * 0.7, BARK, { mark: seam });
    limb(l, ...b, ...c, r * 0.7, r * 0.35, BARK);
    limb(l, ...b, b[0] + (c[0] - b[0]) * 0.4, b[1] - 20, r * 0.5, 1.5, BARK);
  });
  const rose = [five("#f0709f"), five("#ff9cc0"), five("#c478e8"), five("#ff86a0")];
  const clouds = [[182, 184, 24, 0], [34, 180, 24, 2], [150, 182, 18, 1], [66, 172, 19, 3], [178, 132, 27, 1], [38, 126, 27, 0], [140, 140, 20, 2], [76, 134, 20, 1], [152, 80, 27, 3], [62, 76, 27, 1], [108, 94, 25, 0], [108, 50, 32, 1]];
  clouds.forEach(([x, y, r, shade], k) => plan.add("lamps", 6 + (k % 3) * 0.1 + k * 0.01, (l) => {
    const tones = rose[shade];
    for (const [dx, dy, part] of [[-0.55, 0.2, 0.52], [0.55, 0.22, 0.5], [0.05, 0.42, 0.5], [-0.3, -0.32, 0.56], [0.34, -0.28, 0.54], [0, 0, 0.62]]) orb(l, x + dx * r, y + dy * r * 0.85, part * r, part * r * 0.88, tones, { lift: 0.12 - dy * 0.35, rough: 0.7 });
  }, Array.from({ length: 6 }, (_, i) => {
    const [a, d] = [i * 2.4 + k, r * (0.2 + 0.11 * i)];
    return [Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.8), 2, 2, i % 2 ? "#ffb0d4" : "#ffe2a0", i === 1 ? r * 1.5 : 0];
  })));
  for (const [x, y, long] of [[166, 206, 22], [48, 202, 26], [128, 158, 20]]) plan.add("lamps", 8, (l) => {
    stroke(l, x, y - 8, x, y + long, hex(BARK[1]));
    mass(l, [[x - 5, y + long], [x + 6, y + long], [x + 8, y + long + 6], [x + 5, y + long + 14], [x - 4, y + long + 14], [x - 7, y + long + 6]], five("#e8803a"), { lift: 0.3 });
  }, [[x - 3, y + long + 3, 7, 8, AMBER, 26]]);
  return { id: "tree", name: "The Lamp Tree", sub: "The only tree in town. It's in blossom all year, and it has a switch.", accent: PINK, plan };
}

// The moon, come down to sleep where it's never quite dark.
function moon() {
  const plan = new Plan();
  const [cx, cy, R] = [108, 150, 86];
  const puff = (l, list, tones = CLOUD) => {
    for (const [x, y, r] of list) orb(l, x, y, r * 1.25, r * 0.86, tones, { lift: 0.14 });
  };
  plan.add("block", 0, (l) => block(l, 26, 318, 164, 32, 12, DEEP), Array.from({ length: 5 }, (_, i) => [44 + i * 30, 338, 6, 3, VIOLET, 8]));
  plan.add("block", 1, (l) => mass(l, [[76, 326], [84, 296], [132, 296], [140, 326]], STONE, { lean: 0.6 }));
  plan.add("block", 1.1, (l) => mass(l, [[84, 300], [90, 262], [126, 262], [132, 300]], STONE, { lean: 0.6 }), [[106, 274, 4, 16, CYAN, 12]]);
  // the clouds it lies on
  plan.add("panel", 9, (l) => puff(l, [[70, 268, 18], [92, 274, 16], [54, 258, 13]]));
  plan.add("panel", 9.1, (l) => puff(l, [[146, 268, 18], [124, 275, 16], [164, 257, 13]]));
  plan.add("panel", 9.2, (l) => puff(l, [[34, 246, 15], [22, 252, 11], [50, 240, 16]]));
  plan.add("panel", 9.3, (l) => puff(l, [[182, 246, 15], [194, 252, 11], [166, 240, 16]]));
  // the ball itself, in panels
  const rows = [[238, 206], [206, 172], [172, 138], [138, 104], [104, 64]];
  const seams = [[-R, -20, 24, R], [-R, -40, 4, 46, R], [-R, -24, 28, R], [-R, -42, 2, 48, R], [-R, 0, R]];
  const crater = [[62, 196, 9], [156, 178, 11], [150, 112, 8], [70, 98, 7], [128, 222, 8]];
  plan.seam = "#5d4d4a";
  rows.forEach(([low, top], row) => seams[row].slice(1).forEach((to, i) => plan.add("panel", 4 + row * 0.1 + i * 0.01, (l) => {
    for (let y = top; y < low; y += 1) for (let x = cx + seams[row][i]; x < cx + to; x += 1) {
      const [u, v] = [(x + 0.5 - cx) / R, (y + 0.5 - cy) / R];
      if (u * u + v * v > 1) continue;
      let lum = 0.42 - u * 0.62 - v * 0.42 + (hash8(x >> 1, y >> 1, 9) / 255 - 0.5) * 0.16;
      for (const [px, py, r] of crater) {
        const d = Math.hypot(x - px, (y - py) * 1.15) / r;
        if (d < 1) lum += d > 0.72 ? (x - px + y - py > 0 ? 0.3 : -0.5) : -0.34;
      }
      ink(l, x, y, lum, MOON);
    }
  })));
  plan.seam = OUTLINE;
  // a face, asleep
  for (const m of [false, true]) plan.add("beam", 7, (l) => {
    const x = m ? 136 : 80;
    for (let k = -14; k <= 14; k += 1) l.rect(x + k, Math.round(148 + 6 * (1 - (k / 14) ** 2)), 1, 3, hex(NIGHT[0]));
    for (const k of [-12, -5, 4, 11]) stroke(l, x + k, 153 + (Math.abs(k) < 8 ? 3 : 0), x + k * 1.3, 160 + (Math.abs(k) < 8 ? 2 : -1), hex(NIGHT[0]), 2);
    line(l, [[x - 12, 137], [x, 133], [x + 12, 137]], MOON, 1);
  });
  plan.add("face", 7.1, (l) => {
    limb(l, 109, 146, 107, 170, 5, 9, MOON, { lift: 0.3 });
  });
  plan.add("face", 7.2, (l) => {
    for (let k = -18; k <= 18; k += 1) l.rect(108 + k, Math.round(200 - 7 * (k / 18) ** 2), 1, 3, hex(five("#a8485e")[1]));
  });
  plan.add("coil", 7.3, (l) => {
    for (const x of [60, 156]) orb(l, x, 178, 12, 8, five("#f0a08c"), { lift: 0.2 });
  }, [[56, 176, 8, 3, "#ffc0b0", 16], [152, 176, 8, 3, "#ffc0b0", 16]]);
  // its nightcap, with a star at the end
  const cap = five("#6d5bd0");
  plan.add("panel", 8, (l) => mass(l, [[42, 108], [50, 78], [78, 50], [134, 44], [160, 74], [172, 104], [140, 88], [108, 83], [74, 90]], cap, { lean: 0.5, lift: 0.1 }), [[84, 66, 3, 3, AMBER], [120, 58, 3, 3, AMBER], [146, 78, 3, 3, AMBER], [62, 86, 3, 3, AMBER], [104, 74, 3, 3, AMBER]]);
  plan.add("panel", 8.1, (l) => mass(l, [[82, 54], [96, 30], [124, 18], [154, 24], [176, 44], [166, 46], [148, 40], [134, 50]], cap, { lean: 0.4, lift: 0.16 }), [[116, 34, 3, 3, AMBER], [142, 30, 3, 3, AMBER]]);
  plan.add("beam", 8.2, (l) => {
    for (let k = 0; k <= 10; k += 1) orb(l, 44 + k * 12.8, 108 - 19 * Math.sin((k / 10) * Math.PI), 8.5, 7.5, SILVER, { lift: 0.25 });
  });
  const star = (l, x, y, r, tones) => mass(l, Array.from({ length: 10 }, (_, i) => [x + Math.sin(i * 0.6283) * (i % 2 ? r * 0.46 : r), y - Math.cos(i * 0.6283) * (i % 2 ? r * 0.46 : r)]), tones, { lift: 0.3 });
  plan.add("coil", 8.3, (l) => {
    stroke(l, 172, 44, 184, 60, hex(cap[1]), 3);
    star(l, 186, 72, 15, GOLD);
  }, [[183, 69, 6, 6, "#fff2c4", 38]]);
  for (const [x, y, r, foot] of [[18, 176, 11, 246], [200, 184, 10, 246], [14, 96, 9, 240], [204, 122, 8, 240]]) plan.add("lamps", 3, (l) => {
    stroke(l, x, y, x + (x < 108 ? 8 : -8), foot, hex(DEEP[3]));
    star(l, x, y, r, GOLD);
  }, [[x - 2, y - 2, 4, 4, "#fff2c4", 22]]);
  return { id: "moon", name: "The Sleeping Moon", sub: "Please keep it down after ten. It has been up all night, every night.", accent: "#ffe9a8", plan };
}

// Two hands, and a small world in them.
function hands() {
  const plan = new Plan();
  const both = (kind, z, paint, lights = () => []) => {
    for (const m of [false, true]) plan.add(kind, z, (l) => paint(l, (x) => (m ? SHEET.w - x : x), m), lights((x, w = 0) => (m ? SHEET.w - x - w : x)));
  };
  plan.add("block", 0, (l) => block(l, 12, 316, 192, 34, 13, DEEP), Array.from({ length: 12 }, (_, i) => [22 + i * 15, 336, 8, 2, [CYAN, VIOLET, PINK][i % 3]]));
  plan.add("block", 1, (l) => mass(l, [[40, 324], [58, 298], [158, 298], [176, 324]], STONE, { lift: 0.1 }));
  both("coil", 6, (l, at) => {
    mass(l, [[at(46), 318], [at(44), 286], [at(98), 286], [at(96), 318]], BRONZE, { lean: 0.6 });
    for (const y of [294, 306]) line(l, [[at(46), y], [at(97), y]], BRONZE, 4);
  }, (at) => [[at(66, 8), 299, 8, 4, CYAN, 12]]);
  both("beam", 5, (l, at) => {
    limb(l, at(70), 296, at(62), 250, 21, 19, SILVER);
    line(l, [[at(70), 290], [at(63), 250]], SILVER, 1);
  });
  both("block", 7, (l, at) => {
    mass(l, [[at(40), 254], [at(30), 214], [at(44), 194], [at(84), 212], [at(94), 240], [at(80), 258]], PALE, { lift: 0.14 });
    line(l, [[at(46), 214], [at(58), 236], [at(78), 246]], PALE, 1);
  }, (at) => [[at(56, 7), 222, 7, 7, AMBER, 18]]);
  // the small world
  const [cx, cy, R] = [108, 158, 56];
  const sea = five("#3a78c8");
  const land = five("#4fae7c");
  const bit = (x0, x1, y0, y1) => (l) => {
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
      const [u, v] = [(x + 0.5 - cx) / R, (y + 0.5 - cy) / R];
      if (u * u + v * v > 1) continue;
      const wave = Math.sin(x * 0.09 + Math.sin(y * 0.07) * 2) + Math.cos(y * 0.11 - x * 0.03) * 0.9;
      ink(l, x, y, 0.16 - u * 0.55 - v * 0.7 + (hash8(x >> 1, y >> 1, 4) / 255 - 0.5) * 0.12, wave > 0.55 ? land : sea);
    }
  };
  const night = (list) => list.map(([x, y], i) => [x, y, 2, 2, i % 3 ? AMBER : "#fff6d8", i ? 0 : 20]);
  plan.add("panel", 8, bit(cx - R, cx + 4, cy + 18, cy + R + 1), night([[92, 190], [84, 196], [100, 202]]));
  plan.add("panel", 8, bit(cx + 4, cx + R + 1, cy + 18, cy + R + 1), night([[126, 188], [134, 192], [118, 206]]));
  plan.add("panel", 8, bit(cx - R, cx - 14, cy - 16, cy + 18), night([[70, 160], [78, 152], [66, 170]]));
  plan.add("panel", 8, bit(cx - 14, cx + 20, cy - 16, cy + 18), night([[104, 164], [112, 158], [120, 170], [98, 150]]));
  plan.add("panel", 8, bit(cx + 20, cx + R + 1, cy - 16, cy + 18), night([[140, 162], [150, 154], [144, 172]]));
  plan.add("panel", 8, bit(cx - R, cx + R + 1, cy - R, cy - 16), night([[86, 126], [100, 118], [124, 128], [134, 134]]));
  // the fingers close round it, from the little one to the first, and the thumb in front
  for (const [k, [ax, ay, bx, by, tx, ty]] of [[36, 214, 24, 184, 38, 160], [38, 204, 22, 164, 40, 136], [44, 200, 28, 148, 50, 118], [54, 202, 42, 142, 64, 110]].entries()) both("beam", 9 + k * 0.1, (l, at) => {
    limb(l, at(ax), ay, at(bx), by, 8, 7, SILVER);
    limb(l, at(bx), by, at(tx), ty, 7, 5, PALE);
    orb(l, at(bx), by, 6, 6, BRONZE);
  }, (at) => [[at(tx - 1, 3), ty - 1, 3, 3, CYAN, 10]]);
  both("beam", 11, (l, at) => {
    limb(l, at(74), 236, at(92), 214, 9, 8, SILVER);
    limb(l, at(92), 214, at(94), 194, 8, 6, PALE);
    orb(l, at(92), 214, 6, 6, BRONZE);
  }, (at) => [[at(93, 3), 192, 3, 3, CYAN, 10]]);
  // a city on top of it, and a ring round everything
  const houses = [[78, 112, 14, 26], [92, 106, 13, 44], [105, 103, 15, 66], [120, 106, 12, 36], [131, 112, 12, 22]];
  houses.forEach(([x, low, w, h], k) => plan.add(k % 2 ? "panel" : "block", 7.5 + k * 0.01, (l) => {
    slab(l, x, low - h, w, h + 6, [STONE, DEEP, PALE, DEEP, STONE][k], { lean: 0.6 });
    if (k === 2) limb(l, x + 7, low - h, x + 7, low - h - 22, 2, 1, GOLD);
  }, Array.from({ length: Math.floor(h / 7) * 2 }, (_, i) => [x + 3 + (i % 2) * 5, low - h + 4 + (i >> 1) * 7, 2, 3, (i * 7 + k) % 5 ? AMBER : CYAN, i ? 0 : 12]).concat(k === 2 ? [[x + 5, low - h - 25, 4, 4, PINK, 26]] : [])));
  plan.add("coil", 12, (l) => {
    for (let k = 0; k <= 60; k += 1) {
      const a = 0.12 + (k / 60) * (Math.PI - 0.24);
      orb(l, 108 + Math.cos(a) * 84, 150 + Math.sin(a) * 24 - Math.cos(a) * 14, 2.6, 2.6, GOLD, { lift: 0.2 });
    }
  }, [[24, 160, 5, 5, AMBER, 18], [187, 134, 5, 5, AMBER, 18], [106, 172, 5, 5, AMBER, 18]]);
  return { id: "hands", name: "The Open Hands", sub: "Nobody knows whose they are. They haven't dropped anything yet.", accent: VIOLET, plan };
}

// What goes on around a finished one: painted on the frame, x and y the corner of its sheet. A handful of pixels each.
const dot = (s, x, y, size, color) => s.rect(Math.round(x), Math.round(y), size, size, color);
const LIVE = {
  // moths round the lantern
  keeper(s, x, y, t) {
    for (let i = 0; i < 4; i += 1) {
      const a = t * (1.1 + i * 0.23) + i * 1.7;
      dot(s, x + 33 + Math.sin(a) * (20 + i * 3), y + 126 + Math.sin(a * 1.7 + i) * (15 + i * 2), Math.sin(t * 14 + i) > 0 ? 2 : 1, i % 2 ? "#fff6d8" : AMBER);
    }
  },
  // its breath, and sparks about the pearl
  dragon(s, x, y, t) {
    const k = t % 9;
    if (k < 3) for (let i = 0; i < 9; i += 1) {
      const age = k - i * 0.13;
      if (age > 0 && age < 1.8) dot(s, x + 12 - age * 26, y + 79 - age * age * 7 + Math.sin(i * 2.1 + age * 4) * 4, age < 1 ? 3 : 2, withAlpha(i % 2 ? "#dff8f2" : "#9fe8d8", 0.75 - age * 0.38));
    }
    for (let i = 0; i < 5; i += 1) dot(s, x + 16 + Math.cos(t * 1.3 + i * 1.257) * 17, y + 114 + Math.sin(t * 1.3 + i * 1.257) * 8, i ? 1 : 2, "#ffd9ea");
  },
  // petals, all year round
  tree(s, x, y, t) {
    for (let i = 0; i < 16; i += 1) {
      const long = 9 + (i % 5);
      const k = ((t + i * 3.7) % long) / long;
      dot(s, x + 24 + ((i * 53) % 170) + Math.sin(t * 1.4 + i) * 7 + k * 12, y + 110 + ((i * 37) % 70) + k * (236 - ((i * 37) % 70)), i % 3 ? 2 : 1, withAlpha(["#ffb0d4", "#ff8fbc", "#e2b0ff"][i % 3], k > 0.9 ? 0.4 : 0.95));
    }
  },
  // light that winds itself up and is gone
  gate(s, x, y, t) {
    for (let i = 0; i < 26; i += 1) {
      const k = (t * 0.11 + i / 26) % 1;
      const turn = k * 11 + i * 2.4;
      const r = 70 * (1 - k) ** 0.8;
      dot(s, x + 108 + Math.cos(turn) * r, y + 156 + Math.sin(turn) * r, k > 0.75 || i % 3 ? 1 : 2, [CYAN, "#a9b6ff", "#ffb0d4"][i % 3]);
    }
  },
  // it's asleep
  moon(s, x, y, t) {
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 0.16 + i / 3) % 1;
      const [zx, zy, size] = [Math.round(x + 126 + k * 40 + Math.sin(k * 9) * 4), Math.round(y + 184 - k * 62), 3 + Math.round(k * 4)];
      const c = withAlpha("#ffffff", k > 0.75 ? (1 - k) * 3 : 0.75);
      s.rect(zx, zy, size, 1, c);
      s.rect(zx, zy + size - 1, size, 1, c);
      for (let j = 1; j < size - 1; j += 1) s.rect(zx + size - 1 - j, zy + j, 1, 1, c);
    }
  },
  // somebody flies round the little world, in front and behind
  hands(s, x, y, t) {
    for (let i = 0; i < 3; i += 1) {
      const a = t * 0.8 + i * 2.094;
      if (Math.sin(a) > -0.25) dot(s, x + 107 + Math.cos(a) * 84, y + 149 + Math.sin(a) * 24 - Math.cos(a) * 14, 3, "#fff6d8");
    }
    for (let i = 0; i < 5; i += 1) if (Math.sin(t * 2 + i * 2.3) > 0.5) dot(s, x + 60 + i * 24, y + 20 + ((i * 41) % 70), 1, "#ffffff");
  },
};

export const DESIGNS = [keeper, dragon, tree, gate, moon, hands].map((make) => {
  const { plan, ...design } = make();
  return { places: ["neon"], ...design, parts: plan.parts, lights: plan.lights, live: LIVE[design.id] };
});
// The designs of a place, in the order they're built. Another place that gets worksites brings its own.
export const designsOf = (place) => DESIGNS.filter((d) => d.places.includes(place));

// ---------------------------------------------------------------- the pictures

// One part on its own, cut to its size: { x, y, w, h, data }, x and y on the monument's sheet. lit: its lamps are on.
const cut = new Map();
export function partPicture(design, index, lit = false) {
  const key = `${design.id}:${index}`;
  let both = cut.get(key);
  if (!both) cut.set(key, both = cutPart(design, index));
  return both[lit ? 1 : 0];
}
export const partReady = (design, index) => cut.has(`${design.id}:${index}`);
function cutPart(design, index) {
  const g = picture(SHEET.w, SHEET.h);
  g.part(design.parts[index].paint, { outline: design.parts[index].seam });
  let [x0, y0, x1, y1] = [SHEET.w, SHEET.h, 0, 0];
  for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) if (g.data[y * g.w + x]) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
  const [w, h] = [x1 - x0, y1 - y0];
  return [false, true].map((lit) => {
    const data = new Uint32Array(w * h);
    for (let y = 0; y < h; y += 1) data.set(g.data.subarray((y0 + y) * g.w + x0, (y0 + y) * g.w + x1), y * w);
    for (const light of design.lights) if (light.part === index) {
      const color = P(lit ? light.color : mix(light.color, "#241a44", 0.5));
      const [lx, ly] = [Math.round(light.x) - x0, Math.round(light.y) - y0];
      for (let j = Math.max(0, ly); j < Math.min(h, ly + light.h); j += 1) for (let i = Math.max(0, lx); i < Math.min(w, lx + light.w); i += 1) data[j * w + i] = color;
    }
    return { x: x0, y: y0, w, h, data };
  });
}

// The monument with its first `placed` parts; below the line `lit` (px on the sheet) its lamps are on.
export function paintMonument(s, design, placed, lit = SHEET.h) {
  const order = design.parts.slice(0, placed).map(({ z }, i) => ({ z, i })).sort((a, b) => a.z - b.z || a.i - b.i);
  for (const { i } of order) {
    const p = partPicture(design, i);
    const dark = Math.max(0, Math.min(p.h, lit - p.y));
    if (dark) blit(s, p.data, p.w, dark, p.x, p.y);
    if (dark < p.h) blit(s, partPicture(design, i, true).data.subarray(dark * p.w), p.w, p.h - dark, p.x, p.y + dark);
  }
}

// The same in floodlight, for the dark: its lamps in full, the rest as far as the light reaches. from: "foot" (the finished
// one, lit from below) or "top" (the lamps on the scaffolding).
export function paintFlooded(s, design, placed, lit, from) {
  const g = gridSurface(SHEET.w, SHEET.h);
  paintMonument(g, design, placed, lit);
  const lamps = new Set(design.lights.map((light) => P(light.color)));
  const out = new Uint32Array(SHEET.w * SHEET.h);
  const top = topOf(design, placed);
  for (let y = top; y < SHEET.h; y += 1) {
    const k = (y - top) / Math.max(1, SHEET.ground - top);
    const reach = from === "foot" ? 0.34 + 0.5 * Math.min(1, k) : 0.5 - 0.28 * Math.min(1, k);
    for (let x = 0; x < SHEET.w; x += 1) {
      const value = g.data[y * SHEET.w + x];
      if (!(value >>> 24)) continue;
      // four steps, dithered into each other
      const step = lit <= y && lamps.has(value) ? 4 : Math.floor(reach * 4 + BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.06);
      if (step > 0) out[y * SHEET.w + x] = ((Math.min(255, step * 64) << 24) | (value & 0xffffff)) >>> 0;
    }
  }
  blit(s, out, SHEET.w, SHEET.h, 0, 0);
}

// The highest line of what stands so far, on the sheet.
const heights = new Map();
export function topOf(design, placed) {
  const key = `${design.id}:${placed}`;
  if (!heights.has(key)) heights.set(key, placed ? Math.min(topOf(design, placed - 1), partPicture(design, placed - 1).y) : SHEET.ground - 8);
  return heights.get(key);
}
// The lamps that glow and can be seen: nothing that's in front of them covers them.
const shining = new Map();
export function glowsOf(design) {
  if (!shining.has(design.id)) shining.set(design.id, design.lights.filter((light) => light.glow && !design.parts.some(({ z }, i) => {
    const own = design.parts[light.part].z;
    if (z < own || (z === own && i <= light.part)) return false;
    const p = partPicture(design, i);
    const [x, y] = [Math.round(light.x + light.w / 2) - p.x, Math.round(light.y + light.h / 2) - p.y];
    return x >= 0 && y >= 0 && x < p.w && y < p.h && p.data[y * p.w + x] !== 0;
  })));
  return shining.get(design.id);
}
// A soft round light, brightest in the middle, in steps of dots.
export function paintGlow(s, radius, color) {
  for (let y = 0; y < radius * 2; y += 1) for (let x = 0; x < radius * 2; x += 1) {
    const d = Math.hypot(x + 0.5 - radius, y + 0.5 - radius) / radius;
    if (d >= 1) continue;
    const step = Math.floor((1 - d) * 6 + BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.3);
    if (step > 0) s.rect(x, y, 1, 1, withAlpha(color, step * 0.1));
  }
}

// ---------------------------------------------------------------- what is carried there

const small = (paint) => (s) => {
  const g = picture(24, 18);
  g.part(paint);
  blit(s, g.data, 24, 18, 0, 0);
};
// By kind: what it's called, and its picture (24 × 18, as big as somebody can hold over their head).
export const LOADS = {
  block: { label: "a stone block", paint: small((l) => block(l, 3, 3, 18, 13, 5, PALE)) },
  beam: { label: "a steel beam", paint: small((l) => {
    slab(l, 1, 7, 22, 3, SILVER, { lift: 0.5 });
    slab(l, 1, 10, 22, 3, SILVER, { lift: -0.4 });
    slab(l, 1, 13, 22, 2, SILVER, { lift: 0.2 });
    for (const x of [4, 11, 18]) l.rect(x, 11, 1, 1, hex(SILVER[0]));
  }) },
  panel: { label: "a glass panel", paint: small((l) => {
    mass(l, [[3, 3], [21, 3], [21, 16], [3, 16]], five("#4fb8d8"), { lean: 0.6, lift: 0.2 });
    for (const x of [6, 12]) stroke(l, x + 5, 4, x, 15, "#dffaff");
  }) },
  coil: { label: "a copper coil", paint: small((l) => {
    for (let x = 4; x <= 19; x += 3) orb(l, x + 0.5, 10, 2.5, 6, x % 2 ? GOLD : BRONZE, { lift: 0.15 });
  }) },
  face: { label: "a carved face", paint: small((l) => {
    mass(l, [[6, 3], [18, 3], [20, 10], [15, 17], [9, 17], [4, 10]], PALE, { lean: 0.5, lift: 0.2 });
    for (const x of [8, 14]) l.rect(x, 8, 3, 1, hex(NIGHT[0]));
    l.rect(10, 13, 4, 1, hex(NIGHT[0]));
  }) },
  lamps: { label: "a bundle of lamps", paint: small((l) => {
    for (const [x, y, c] of [[6, 11, "#ff9cc0"], [12, 7, "#ffd27a"], [18, 11, "#c478e8"], [12, 13, "#ff86a0"]]) orb(l, x, y, 4.6, 4.6, five(c), { lift: 0.3 });
  }) },
  scales: { label: "a stack of dragon scales", paint: small((l) => {
    for (const y of [12, 9, 6]) orb(l, 12, y, 10, 4, y === 9 ? five("#2f8a78") : JADE, { lift: 0.15 });
  }) },
};

const onWheels = new Map();
/** The same load for a trailer: a loose piece like those of a build (vehicles.js paints them). */
export function loadPiece(kind) {
  let piece = onWheels.get(kind);
  if (!piece) {
    const g = picture(24, 18);
    LOADS[kind].paint(g);
    const drawn = { w: 24, h: 18, data: g.data };
    onWheels.set(kind, (piece = { taskId: `load:${kind}`, picture: drawn, carry: drawn, lights: [] }));
  }
  return piece;
}

// ---------------------------------------------------------------- what helps to build it

// The scaffolding: how many floors, 40 px each. Its two towers stand left and right of the monument, planks go behind it.
export const FLOOR = 40;
const YELLOW = ramp("#d9a531");
export function paintPlanks(s, floors) {
  for (let k = 1; k <= floors; k += 1) {
    const y = 4 + (floors - k) * FLOOR;
    s.rect(14, y, 200, 3, "#5a4636");
    s.rect(14, y, 200, 1, "#7d6248");
    s.rect(14, y + 3, 200, 1, OUTLINE);
  }
}
export function paintTower(s, floors, right) {
  const h = floors * FLOOR + 4;
  const g = picture(28, h + 14);
  g.part((l) => {
    for (const x of [3, 23]) l.rect(x, 2, 2, h + 8, YELLOW[1]);
    for (const x of [3, 23]) l.rect(x, 2, 1, h + 8, YELLOW[2]);
  });
  for (let k = 0; k < floors; k += 1) {
    const y = h + 8 - k * FLOOR;
    g.part((l) => stroke(l, k % 2 ? 23 : 4, y - 4, k % 2 ? 4 : 23, y - FLOOR + 8, YELLOW[0]));
    g.part((l) => {
      l.rect(1, y - FLOOR, 26, 3, "#8a6a4a");
      l.rect(1, y - FLOOR, 26, 1, "#b08c62");
    });
    g.part((l) => l.rect(right ? 23 : 1, y - FLOOR + 5, 4, 4, k % 2 ? "#ffd27a" : "#ff8a5a"));
  }
  blit(s, g.data, g.w, g.h, 0, 0);
}

// What shines of a tower at night: a lamp on every floor.
export function paintTowerLamps(s, floors, right) {
  const h = floors * FLOOR + 4;
  for (let k = 0; k < floors; k += 1) s.rect(right ? 23 : 1, h + 8 - k * FLOOR - FLOOR + 5, 4, 4, k % 2 ? "#ffd27a" : "#ff8a5a");
}
// A floodlight on top of a tower, and its beam across the work: 120 × 130, the lamp at the top left, shining down to the right.
export const FLOOD = { w: 120, h: 130 };
export function paintFloodlight(s) {
  const g = picture(FLOOD.w, 20);
  g.part((l) => {
    l.rect(6, 8, 2, 10, IRONWORK[1]);
    mass(l, [[3, 2], [13, 5], [11, 12], [1, 9]], five("#6a7288"), { lean: 0.5 });
  });
  g.part((l) => mass(l, [[12, 4], [15, 6], [13, 13], [10, 11]], five("#ffe9b0"), { lift: 0.6 }));
  blit(s, g.data, g.w, g.h, 0, 0);
}
export function paintBeam(s) {
  for (let y = 6; y < FLOOD.h; y += 1) for (let x = 12; x < FLOOD.w; x += 1) {
    const [dx, dy] = [x - 12, y - 8];
    const far = Math.hypot(dx, dy) / 126;
    const off = Math.abs(Math.atan2(dy, dx) - 0.86) / 0.36;
    if (far >= 1 || off >= 1) continue;
    const step = Math.floor((1 - far) * (1 - off * 0.6) * 4 + BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.35);
    if (step > 0) s.rect(x, y, 1, 1, withAlpha("#fff1c8", step * 0.1));
  }
  s.rect(10, 6, 4, 6, "#fff8e0");
}
const IRONWORK = ramp("#4a5064");

// The crane: a mast of `high` px, and an arm that reaches over the pad to the left (the picture is flipped for the right).
export const CRANE = { arm: 206, back: 46, tall: 34 };
export function paintMast(s, high) {
  const g = picture(18, high);
  g.part((l) => {
    for (const x of [2, 14]) l.rect(x, 0, 2, high, YELLOW[1]);
    l.rect(2, 0, 1, high, YELLOW[2]);
    for (let y = 0; y < high; y += 12) {
      l.rect(2, y, 14, 1, YELLOW[1]);
      stroke(l, y % 24 ? 14 : 3, y, y % 24 ? 3 : 14, y + 11, YELLOW[0]);
    }
  });
  blit(s, g.data, g.w, g.h, 0, 0);
}
export function paintArm(s) {
  const { arm, back, tall } = CRANE;
  const g = picture(arm + back, tall);
  g.part((l) => {
    const y = 20;
    l.rect(2, y, arm + back - 4, 2, YELLOW[1]);
    l.rect(2, y, arm + back - 4, 1, YELLOW[2]);
    l.rect(12, y - 6, arm - 12, 1, YELLOW[1]);
    for (let x = 12; x < arm - 8; x += 12) {
      stroke(l, x, y - 1, x + 6, y - 6, YELLOW[0]);
      stroke(l, x + 6, y - 6, x + 12, y - 1, YELLOW[0]);
    }
    stroke(l, arm, 3, 60, y - 6, YELLOW[0]);
    stroke(l, arm, 3, arm + back - 6, y, YELLOW[0]);
    l.rect(arm - 2, 2, 4, 20, YELLOW[1]);
  });
  g.part((l) => block(l, arm + back - 16, 20, 13, 12, 3, DEEP)); // the counterweight
  g.part((l) => {
    slab(l, arm - 10, 20, 12, 11, five("#d8604a"), { lean: 0.4 }); // the driver's cab
    l.rect(arm - 9, 22, 6, 5, "#ffe9b0");
  });
  blit(s, g.data, g.w, g.h, 0, 0);
}
// What shines of it at night: the cab, and a string of small lamps along the arm.
export function paintArmLamps(s) {
  const { arm } = CRANE;
  s.rect(arm - 9, 22, 6, 5, "#ffe9b0");
  for (let x = 12; x < arm - 12; x += 24) {
    s.rect(x - 1, 18, 4, 4, withAlpha("#ffd27a", 0.35));
    s.rect(x, 19, 2, 2, "#fff0c0");
  }
}
// The welding light: a white middle and rays, frame 0-2.
export function paintArc(s, frame) {
  paintGlow(s, 24, frame ? "#9fd8ff" : "#d8f2ff");
  const far = [14, 9, 11][frame];
  s.rect(24 - far, 23, far * 2, 1, withAlpha("#e8f8ff", 0.7));
  s.rect(23, 24 - far, 1, far * 2, withAlpha("#e8f8ff", 0.7));
  s.rect(21, 21, 5, 5, "#ffffff");
}
export function paintHook(s) {
  s.rect(2, 0, 5, 4, OUTLINE);
  s.rect(3, 0, 3, 3, YELLOW[1]);
  s.rect(4, 4, 1, 2, OUTLINE);
  s.rect(3, 6, 1, 1, OUTLINE);
  s.rect(5, 6, 1, 1, OUTLINE);
  s.rect(4, 7, 1, 1, OUTLINE);
}

// One of the crew, 16 × 20, feet at the bottom. pose: stand walk hammer weld carry wave cheer sit; frame 0-1. who: three to a
// shift, so 0-2 work by day, 3-5 in the evening, 6-8 at night; those have a lamp on the helmet.
const JACKETS = ["#e8743a", "#3f9cc8", "#c85a9a", "#7fb24a", "#d9a531", "#8a6ad0", "#c8d23a", "#e05a4a", "#4ab8a8"];
const HELMETS = [["#ffcf3f", "#ffe07a"], ["#e6ebf4", "#ffffff"], ["#ff8a3c", "#ffb36a"]];
export function paintBuilder(s, who, pose, frame, flip = false) {
  const g = picture(18, 24);
  const jacket = ramp(JACKETS[who % JACKETS.length]);
  const lift = pose === "walk" || pose === "carry" ? frame : 0;
  const [brim, crown] = HELMETS[Math.floor(who / 3) % HELMETS.length];
  g.part((l) => { // legs
    if (pose === "sit") return l.rect(6, 19, 10, 3, DEEPLEG);
    l.rect(6, 18, 2, 5 - lift, DEEPLEG);
    return l.rect(10, 18, 2, 4 + lift, DEEPLEG);
  });
  g.part((l) => { // body with a bright band
    l.rect(4, 12, 10, 7, jacket[1]);
    l.rect(4, 12, 2, 7, jacket[2]);
    l.rect(12, 12, 2, 7, jacket[0]);
    l.rect(4, 15, 10, 1, "#f4f0c0");
  });
  g.part((l) => { // head, visor, hard hat
    l.rect(5, 6, 8, 6, "#c9cfdb");
    l.rect(6, 8, 7, 2, pose === "weld" ? "#1c2436" : "#6ff4ea");
    l.rect(4, 4, 11, 2, brim);
    l.rect(6, 2, 7, 2, crown);
    if (who > 5) l.rect(12, 3, 2, 2, "#ffffff");
  });
  g.part((l) => { // arms
    const c = jacket[0];
    if (pose === "carry" || (pose === "cheer" && frame)) for (const x of [2, 14]) l.rect(x, 6, 2, 7, c);
    else if (pose === "wave") {
      l.rect(2, 13, 2, 5, c);
      stroke(l, 14, 13, frame ? 16 : 13, 6, c, 2);
    } else if (pose === "hammer") {
      l.rect(13, frame ? 8 : 13, 3, 2, c);
      l.rect(15, frame ? 4 : 13, 2, 5, "#9aa1ad");
    } else if (pose === "weld") {
      l.rect(12, 14, 4, 2, c);
      l.rect(16, 14, 2, 1, "#9aa1ad");
    } else for (const x of [2, 14]) l.rect(x, 13, 2, 5, c);
  });
  blit(s, g.data, g.w, g.h, 0, 0, { flip });
}
const DEEPLEG = "#3b4260";
