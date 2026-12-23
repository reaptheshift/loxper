// Loxper city: the ways to other places, as they stand in a town or out in its land: road signs, the arch where a mountain
// path begins, ferry huts, stations, the rocket and the lander, cave mouths, pit heads and portals, and what lies ready for
// the monument in the night city. A way looks different at each of its ends: both belong to where they stand. Pure.

import { box, gridSurface, hline, mix, noise, shade, text, textWidth, vline, withAlpha } from "./world-art.js";
import { THING_OF_ROUTE, routesFrom } from "./world-map.js";
import {
  K, archShape, blit, chimney, crystal, dish, glow, line, oval, part, pillar, pipe, plates, poly, ringShape, rock, sag, shadow, shape, skinOf,
} from "./things-kit.js";

const TAU = Math.PI * 2;
const small = { font: "3x5" };
const word = (s, label, cx, y, color) => text(s, label, Math.round(cx - textWidth(label, "3x5") / 2), y, color, small);
// letters under each other
const downward = (s, label, x, y, color, step = 6) => [...label].forEach((letter, i) => text(s, letter, x, y + i * step, color, small));

// Steam, mist or dust that drifts from (x, y) by (dx, dy) and thins out; after n pictures it starts over without a jump.
function drift(s, x, y, f, n, { dx = 0, dy = -10, r = 1.5, grow = 3, color = "#e8e6f6", count = 4, strength = 0.7, phase = 0 } = {}) {
  for (let i = count - 1; i >= 0; i -= 1) {
    const p = (f / n + i / count + phase) % 1;
    const size = r + grow * p;
    const cx = x + dx * p + Math.sin(i * 2.4 + p * 3) * grow * 0.3;
    const cy = y + dy * p;
    const alpha = strength * (1 - p * p) * (p < 0.12 ? 0.6 : 1);
    oval(s, cx, cy, size, size * 0.86, withAlpha(shade(color, -0.22), alpha * 0.7));
    oval(s, cx - size * 0.2, cy - size * 0.24, size * 0.74, size * 0.62, withAlpha(color, alpha));
  }
}
// Something round and tall, turned on a lathe: half(y) is its half width; five tones from its dark to its bright side.
function turned(g, cx, y0, y1, half, tones) {
  for (let y = y0; y < y1; y += 1) {
    const hw = half(y);
    if (hw <= 0) continue;
    for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x += 1) {
      const u = (x + 0.5 - cx) / hw;
      g.px(x, y, tones[u < -0.84 ? 2 : u < -0.58 ? 3 : u < -0.22 ? 4 : u < 0.16 ? 3 : u < 0.5 ? 2 : u < 0.8 ? 1 : 0]);
    }
  }
}
// A ball in five tones.
function sphere(g, cx, cy, r, tones) {
  shape(g, cx - r, cy - r, cx + r, cy + r, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx + r * 0.36, y + 0.5 - cy + r * 0.4) / r;
    return tones[d < 0.3 ? 4 : d < 0.72 ? 3 : d < 1.02 ? 2 : d < 1.28 ? 1 : 0];
  });
}
// Struts between two uprights.
function lattice(s, x, y, w, h, [base, dark, light], step = 10, thick = 2) {
  for (let yy = y; yy < y + h; yy += step) {
    const to = Math.min(yy + step, y + h);
    line(s, x, yy, x + w - 1, to, dark);
    line(s, x + w - 1, yy, x, to, dark);
    hline(s, x, yy, w, base);
  }
  for (const xx of [x, x + w - thick]) {
    s.rect(xx - 1, y, thick + 2, h, K);
    s.rect(xx, y, thick, h, base);
    vline(s, xx, y, h, light);
  }
}

// ---------------------------------------------------------------- the rocket line

export const PEARL = ["#554c86", "#8a83b8", "#bdbbdd", "#e4e4f5", "#ffffff"];
export const ROSE = ["#6e1f4c", "#a8326a", "#e0508e", "#ff7ab2", "#ffc2dc"];
const STEEL = ["#1f1b38", "#332d56", "#4d4678", "#716a9e", "#a29cc8"];

/**
 * The rocket to orbit, 138 px tall, standing with its engines on (cx, base). Its own picture, so it can fly too: flame is
 * null on the pad, or a number that changes from picture to picture.
 */
export function rocket(s, cx, base, { flame = null, blink = false } = {}) {
  const top = base - 138;
  // the fins behind the boosters
  for (const side of [-1, 1]) part(s, (g) => poly(g, [[cx + side * 10, base - 46], [cx + side * 15, base - 40], [cx + side * 27, base - 14], [cx + side * 27, base + 1], [cx + side * 22, base - 5], [cx + side * 10, base - 8]], (x) => (side < 0 ? (x < cx - 25 ? ROSE[4] : ROSE[2]) : x > cx + 21 ? ROSE[1] : ROSE[2])));
  if (flame !== null) for (const [x, w, h] of [[cx, 9, 44], [cx - 16, 5, 28], [cx + 16, 5, 28]]) for (let i = 0; i < 4; i += 1) {
    const long = (h + ((flame * 7 + i * 5) % 9)) * (1 - i * 0.2);
    const wide = w * (1 - i * 0.22);
    shape(s, x - wide, base - 2, x + wide, base + long, (px, py) => Math.abs(px - x) <= wide * (1 - ((py - base + 2) / long) ** 1.6), ["#ff5fa2", "#ff9a4d", "#ffe07a", "#ffffff"][i]);
  }
  // engine bells
  for (const x of [cx - 6, cx + 6, cx]) part(s, (g) => turned(g, x, base - 10, base, (y) => 2.6 + (y - base + 10) * 0.34, STEEL));
  // the hull: a long nose, a straight body, a waist above the engines
  const nose = 44;
  const half = (y) => {
    const d = y - top;
    if (d < nose) return 13 * Math.sin(((d + 1.5) / (nose + 1.5)) * (Math.PI / 2)) ** 0.82;
    return d > 122 ? 13 - (d - 122) * 0.4 : 13;
  };
  part(s, (g) => {
    turned(g, cx, top, base - 8, half, PEARL);
    turned(g, cx, top, top + 25, half, ROSE);
  });
  const ring = (y, h, tones) => turned(s, cx, y, y + h, half, tones);
  ring(top + 25, 1, STEEL);
  ring(top + 26, 1, ["#1f8f8a", "#3fc4b8", "#6ff0dc", "#b8fff2", "#ffffff"]);
  ring(top + 57, 2, ROSE);
  ring(top + 60, 1, ROSE);
  ring(top + 113, 1, STEEL);
  ring(top + 114, 8, ROSE);
  ring(top + 122, 1, STEEL);
  for (const y of [top + 44, top + 86]) ring(y, 1, [PEARL[0], PEARL[0], PEARL[1], PEARL[2], PEARL[3]]);
  // seams and rivets
  vline(s, cx + 7, top + 62, 50, PEARL[1]);
  for (let y = top + 64; y < top + 112; y += 4) s.px(cx + 9, y, PEARL[0]);
  // the cabin's windows, somebody at the big one
  part(s, (g) => oval(g, cx, top + 36, 6, 6, [STEEL[3], STEEL[2], STEEL[4]]));
  oval(s, cx, top + 36, 4.6, 4.6, "#ffcf6b");
  s.rect(cx - 3, top + 34, 6, 5, "#2f8f86");
  s.rect(cx - 2, top + 39, 4, 1, "#2f8f86");
  hline(s, cx - 3, top + 34, 6, "#6ff0dc");
  s.rect(cx - 2, top + 36, 4, 2, "#12262c");
  for (const dx of [-2, 1]) s.px(cx + dx, top + 36, "#c8fff4");
  vline(s, cx, top + 32, 2, "#2f8f86");
  for (const [dx, light] of [[-7, "#ffe07a"], [-1, "#ffe07a"], [5, "#6ff0dc"]]) {
    box(s, cx + dx, top + 49, 3, 4, light, STEEL[1]);
  }
  downward(s, "LOXPER", cx - 3, top + 63, "#4a3f86", 6);
  // boosters
  for (const side of [-1, 1]) {
    const x = cx + side * 16;
    part(s, (g) => turned(g, x, base - 6, base - 1, (y) => 2.4 + (y - base + 6) * 0.4, STEEL));
    const thick = (y) => (y < base - 50 ? 5 * Math.sin(((y - base + 62) / 13) * (Math.PI / 2)) ** 0.8 : 5);
    part(s, (g) => {
      turned(g, x, base - 61, base - 5, thick, PEARL);
      turned(g, x, base - 61, base - 48, thick, ROSE);
    });
    turned(s, x, base - 47, base - 46, thick, STEEL);
    turned(s, x, base - 18, base - 14, thick, ROSE);
    turned(s, x, base - 12, base - 11, thick, STEEL);
    s.rect(side < 0 ? x + 4 : x - 6, base - 38, 3, 2, STEEL[1]);
    s.rect(side < 0 ? x + 4 : x - 6, base - 20, 3, 2, STEEL[1]);
  }
  // the fin that looks at you
  part(s, (g) => poly(g, [[cx - 1, base - 40], [cx + 2, base - 40], [cx + 3, base - 2], [cx - 2, base - 2]], (x) => (x < cx ? ROSE[4] : ROSE[2])));
  // its light on the tip
  vline(s, cx, top - 5, 6, K);
  s.px(cx, top - 5, blink ? "#ffffff" : "#ff5fa2");
  if (blink) glow(s, cx + 0.5, top - 4.5, 5, "#ff5fa2", 0.6);
}

// The night city: a pad with its tower, the way across for the crew, hoses, floodlights, and mist from the cold tanks.
function pad(s, S, f) {
  const cx = 70;
  const [cyan, pink, sun] = ["#6ff0dc", "#ff5fa2", "#ffe07a"];
  shadow(s, 22, 170, 86, 3);
  // the platform: its top, its front with the trench under the engines
  part(s, (g) => {
    poly(g, [[31, 121], [98, 121], [105, 129], [105, 158], [23, 158], [23, 129]], (x, y) => (noise(x >> 3, y >> 2, 4) < 0.42 ? "#4c4478" : "#554c86"));
    g.rect(23, 158, 82, 12, "#2f2952");
  });
  for (const y of [133, 145]) hline(s, 24, y, 80, "#463e70");
  hline(s, 24, 158, 80, "#7d74b0");
  for (let x = 25; x < 104; x += 6) s.rect(x, 155, 3, 2, (x - 25) % 12 ? "#2b2548" : "#ffcf4d");
  shape(s, 40, 128, 101, 157, (x, y) => ((x - cx) / 30) ** 2 + ((y - 142) / 13) ** 2 <= 1, "#241f40");
  shape(s, 40, 128, 101, 157, (x, y) => Math.abs(((x - cx) / 30) ** 2 + ((y - 142) / 13) ** 2 - 0.86) < 0.09, (x) => ((x + f * 2) % 8 < 4 ? cyan : "#2f8f8a"));
  for (let x = 48; x < 93; x += 3) vline(s, x, 134, 17, "#17132b");
  archShape(s, 53, 160, 34, 10, "#120e22");
  for (let i = 0; i < 4; i += 1) hline(s, 56 + i * 3, 169 - i, 28 - i * 6, ["#7a2f52", "#b8466a", "#ff7a6a", "#ffc27a"][i]);
  // the tower
  const tower = 9;
  lattice(s, 29, tower + 8, 17, 132, ["#6a5f9e", "#3d3568", "#9a90cc"], 11);
  s.rect(36, tower + 20, 3, 119, "#17132b");
  vline(s, 37, tower + 20, 119, "#3d3568");
  const lift = 100 - (f > 3 ? 7 - f : f) * 2;
  box(s, 33, lift, 9, 11, sun, K);
  s.rect(33, lift, 9, 2, "#fff8dc");
  s.rect(35, lift + 5, 2, 5, "#8a4a2c");
  s.rect(38, lift + 4, 2, 6, "#3d6aa8");
  for (let y = tower + 14; y < 146; y += 1) s.px(27, y, (y + f * 3) % 24 < 9 ? pink : "#6e2f5c");
  for (const y of [38, 82, 112]) box(s, 26, y + 6, 23, 3, "#6a5f9e");
  // its head: a crane over the tip, a beacon
  box(s, 27, tower + 4, 22, 5, "#6a5f9e");
  hline(s, 28, tower + 5, 20, "#9a90cc");
  line(s, 38, tower - 3, 28, tower + 4, "#3d3568");
  line(s, 38, tower - 3, 60, tower + 1, "#3d3568");
  box(s, 36, tower - 4, 4, 9, "#6a5f9e");
  box(s, 44, tower, 18, 3, "#6a5f9e");
  vline(s, 60, tower + 3, 5 + (f % 4 === 1 ? 1 : 0), K);
  s.rect(37, tower - 7, 2, 3, f % 4 < 2 ? "#ff6a4d" : "#7a2a22");
  if (f % 4 < 2) glow(s, 38, tower - 5, 7, "#ff6a4d", 0.5);
  // the name of the line on the tower
  part(s, (g) => g.rect(20, 52, 7, 34, "#17132b"), "#6e2f5c");
  downward(s, "ORBIT", 22, 54, f === 6 ? "#a8326a" : pink, 6);
  glow(s, 23.5, 69, 15, pink, 0.16);

  rocket(s, cx, 149, { blink: f % 4 === 0 });

  // across to the hatch, lit from inside
  part(s, (g) => {
    g.rect(47, 40, 13, 9, "#6a5f9e");
    g.rect(56, 38, 7, 12, "#a29cc8");
  });
  s.rect(48, 42, 8, 4, sun);
  for (const x of [50, 53]) vline(s, x, 42, 4, "#6a5f9e");
  s.rect(50 + (f >> 1), 43, 1, 3, "#8a4a2c");
  s.rect(57, 40, 4, 8, "#fff8dc");
  hline(s, 47, 48, 14, "#3d3568");
  // the floodlight's beam
  poly(s, [[95, 95], [95, 100], [60, 112], [60, 58]], (x) => withAlpha("#e0fff8", 0.1 + 0.16 * ((x - 60) / 35)));
  // hoses, white with frost
  for (const [y, to, c] of [[84, 92, cyan], [114, 118, "#dfe8ff"]]) {
    box(s, 47, y + 2, 5, 3, "#6a5f9e");
    sag(50, y + 4, 57, to, 5, (x, yy) => { s.rect(x - 1, yy - 1, 3, 4, K); });
    sag(50, y + 4, 57, to, 5, (x, yy) => { s.rect(x, yy, 1, 2, c); });
  }
  // a round tank and its pipe, the floodlight
  pipe(s, [[94, 150], [82, 150]], ["#7d74b0", "#4a4470", "#a29cc8"]);
  part(s, (g) => { g.rect(90, 150, 3, 6, STEEL[2]); g.rect(99, 150, 3, 6, STEEL[2]); });
  part(s, (g) => sphere(g, 96, 144, 8, PEARL));
  hline(s, 88, 143, 16, "#3fc4b8");
  word(s, "O2", 97, 145, "#4a3f86");
  lattice(s, 97, 100, 5, 36, ["#6a5f9e", "#3d3568", "#9a90cc"], 6, 1);
  box(s, 94, 93, 11, 8, STEEL[2]);
  for (const [x, y] of [[96, 94], [100, 94], [96, 98], [100, 98]]) s.rect(x, y, 3, 2, "#f0fffb");
  glow(s, 98.5, 97, 9, "#c8fff4", 0.4);
  // up to the lift
  for (let i = 0; i < 5; i += 1) {
    s.rect(29, 157 + i * 3, 17, 3, i % 2 ? "#6a5f9e" : "#7d74b0");
    hline(s, 29, 157 + i * 3, 17, i === f % 5 ? "#c8fff4" : "#a29cc8");
  }
  for (const x of [27, 46]) { s.rect(x - 1, 150, 3, 20, K); vline(s, x, 151, 18, cyan); }
  // cold mist from the hull, the hoses and the trench
  const cold = "#f4f2ff";
  drift(s, 84, 82, f, 8, { dx: 32, dy: -9, r: 1.4, grow: 5.5, count: 4, strength: 0.66, color: cold });
  drift(s, 55, 122, f, 8, { dx: -12, dy: 12, r: 1.2, grow: 3.4, count: 3, strength: 0.7, phase: 0.4, color: cold });
  drift(s, 50, 167, f, 8, { dx: -42, dy: 1, r: 2, grow: 5, count: 6, strength: 0.72, color: cold });
  drift(s, 86, 166, f, 8, { dx: 36, dy: 1, r: 2.5, grow: 5, count: 6, strength: 0.8, phase: 0.3, color: cold });
  drift(s, 70, 151, f, 8, { dx: 22, dy: -4, r: 2, grow: 4, count: 4, strength: 0.6, phase: 0.6, color: cold });
  // the clock that counts down
  box(s, 88, 159, 15, 9, "#0f0c1c", "#7d74b0");
  text(s, `T-${9 - f}`, 90, 161, f % 4 === 3 ? "#ffffff" : pink, small);
}

// The moon: a lander on its ring of lights, a gantry with the way across, dust that never quite settles.
const HULL = ["#5b6078", "#9197ac", "#c6cad8", "#eceff6", "#ffffff"];
const FOIL = ["#7a4a14", "#b5761f", "#e0a83a", "#ffd76a", "#fff4c0"];
const ORANGE = ["#7d3a12", "#b05a1c", "#f08a3c", "#ffb27a", "#ffdcc0"];
const GREY = ["#33374a", "#5a6078", "#8389a0", "#b7bcc9", "#e8ebf2"];
const BLUE = "#8fe3ff";
function lander(s, S, f) {
  const cx = 60;
  // the landing place: swept ground, scorched in the middle, lights round it
  shape(s, 20, 126, 108, 175, (x, y) => ((x - 64) / 43) ** 2 + ((y - 150) / 23) ** 2 <= 1, (x, y) => {
    const d = ((x - 64) / 43) ** 2 + ((y - 150) / 23) ** 2;
    if (d > 0.93) return "#5a6078";
    if (d > 0.8) return "#d5d9e4";
    const burnt = ((x - cx) / 24) ** 2 + ((y - 150) / 11) ** 2 + noise(x >> 2, y >> 1, 3) * 0.5;
    return burnt < 0.6 ? "#4a4e60" : burnt < 1 ? "#6a6f84" : noise(x >> 3, y >> 2, 8) < 0.4 ? "#9da2b3" : "#a6abbc";
  });
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    const [x, y] = [Math.round(64 + Math.cos(a) * 40), Math.round(150 + Math.sin(a) * 20.5)];
    const on = (i + f) % 4 === 0;
    s.rect(x - 1, y - 1, 3, 2, on ? "#ffffff" : "#f08a3c");
    if (on) glow(s, x + 0.5, y, 4, "#ffbe8a", 0.7);
  }
  // the gantry
  lattice(s, 91, 34, 13, 116, [GREY[3], GREY[1], GREY[4]], 11);
  const lift = 112 + (f > 3 ? 7 - f : f);
  box(s, 94, lift, 8, 12, BLUE, GREY[0]);
  s.rect(96, lift + 3, 4, 4, "#f4f6fb");
  s.rect(97, lift + 4, 3, 2, "#e0a83a");
  s.rect(96, lift + 7, 4, 5, "#d5d9e4");
  box(s, 89, 29, 17, 6, ORANGE[2]);
  hline(s, 90, 30, 15, ORANGE[3]);
  dish(s, 99, 20, 7, [GREY[3], GREY[1], GREY[4]], f % 4 < 2);
  vline(s, 91, 18, 11, K);
  s.rect(90, 16, 3, 2, f % 4 === 1 ? "#ffffff" : "#ff6a4d");
  // legs at the back
  const strut = (x0, y0, x1, y1, thick, tones) => part(s, (g) => { line(g, x0, y0, x1, y1, tones[2], thick); line(g, x0, y0, x1, y1, tones[4]); });
  const foot = (x, y) => { part(s, (g) => oval(g, x, y, 7, 2.6, [FOIL[2], FOIL[1], FOIL[3]])); };
  strut(cx - 20, 118, 33, 150, 2, GREY);
  strut(cx + 20, 118, 87, 150, 2, GREY);
  foot(33, 151);
  foot(88, 151);
  // the engine under it
  part(s, (g) => turned(g, cx, 130, 147, (y) => 6 + ((y - 130) / 17) ** 0.7 * 8, GREY));
  hline(s, cx - 13, 145, 26, GREY[4]);
  // the lower half, wrapped in gold foil
  part(s, (g) => poly(g, [[cx - 24, 100], [cx + 24, 100], [cx + 33, 108], [cx + 33, 124], [cx + 24, 132], [cx - 24, 132], [cx - 33, 124], [cx - 33, 108]], (x, y) => {
    const u = (x - cx) / 33;
    const crease = noise((x + (y >> 1)) >> 2, (y - (x >> 2)) >> 2, 6);
    const base = u < -0.7 ? 2 : u < -0.1 ? 3 : u < 0.5 ? 2 : 1;
    return FOIL[Math.max(0, Math.min(4, base + (crease > 0.68 ? 1 : crease < 0.28 ? -1 : 0)))];
  }));
  for (const x of [cx - 24, cx + 23]) vline(s, x, 101, 31, FOIL[0]);
  hline(s, cx - 32, 108, 65, FOIL[4]);
  box(s, cx + 5, 111, 15, 14, HULL[2]);
  hline(s, cx + 6, 112, 13, HULL[4]);
  vline(s, cx + 12, 112, 12, HULL[1]);
  s.rect(cx + 14, 117, 3, 2, "#e2443f");
  // the middle: tanks, thrusters, the hatch with its light
  const mid = (y) => 25 + Math.min(3, (y - 76) * 0.3);
  part(s, (g) => turned(g, cx, 76, 100, mid, HULL));
  turned(s, cx, 94, 97, mid, ORANGE);
  turned(s, cx, 76, 77, mid, GREY);
  for (const side of [-1, 1]) {
    part(s, (g) => sphere(g, cx + side * 27, 90, 7, GREY));
    const x = cx + side * 30;
    box(s, x - 2, 74, 5, 6, GREY[2]);
    for (const [dx, dy] of [[side * 4, 1], [0, -4], [0, 7]]) part(s, (g) => g.rect(x + dx - 1, 75 + dy, 3, 2, GREY[1]));
  }
  // the cabin: a round head with one long window
  const head = (y) => (y < 44 ? 10 + 14 * Math.sin(((y - 33.4) / 11) * (Math.PI / 2)) : 24 + Math.min(1, (y - 44) * 0.1));
  part(s, (g) => turned(g, cx, 34, 76, head, HULL));
  turned(s, cx, 69, 72, head, ORANGE);
  turned(s, cx, 73, 74, head, ORANGE);
  part(s, (g) => shape(g, cx - 21, 46, cx + 21, 62, (x, y) => (Math.abs(x - cx) / 21) ** 4 + (Math.abs(y - 54) / 8) ** 4 <= 1, GREY[1]));
  shape(s, cx - 19, 48, cx + 19, 60, (x, y) => (Math.abs(x - cx) / 19) ** 4 + (Math.abs(y - 54) / 6) ** 4 <= 1, (x, y) => (y < 51 ? "#ffe6a8" : y < 57 ? "#ffcf6b" : "#e8a040"));
  // who flies it
  for (const [x, c, l, d] of [[cx - 10, "#e2443f", "#ff9a8a", 0], [cx + 6, "#8b55c9", "#c49af0", 1]]) {
    s.rect(x, 53, 7, 5, c);
    hline(s, x, 53, 7, l);
    s.rect(x + 1, 58, 5, 2, shade(c, -0.3));
    s.rect(x + 1, 55, 5, 2, "#1c1a2e");
    s.px(x + 2 + (d && f > 4 ? 1 : 0), 55, "#ffffff");
    s.px(x + 4, 55, "#ffffff");
  }
  for (const [x, w] of [[cx - 15, 2], [cx - 12, 1], [cx + 15, 1]]) for (let i = 0; i < 6; i += 1) s.rect(x - (i >> 1), 49 + i, w, 1, "#fff8dc");
  for (const dx of [-7, 7]) vline(s, cx + dx, 48, 12, GREY[1]);
  // the collar on top, aerials
  part(s, (g) => turned(g, cx, 26, 34, () => 8, GREY));
  turned(s, cx, 28, 30, () => 8, ORANGE);
  part(s, (g) => turned(g, cx, 22, 26, () => 5, HULL));
  line(s, cx - 14, 38, cx - 24, 22, K);
  line(s, cx - 13, 38, cx - 23, 22, GREY[4]);
  s.rect(cx - 25, 20, 3, 3, f % 4 === 2 ? "#ffffff" : BLUE);
  if (f % 4 === 2) glow(s, cx - 23.5, 21.5, 6, BLUE, 0.6);
  // the way across from the gantry to the hatch
  box(s, 74, 96, 17, 3, GREY[3]);
  for (let x = 75; x < 91; x += 4) vline(s, x, 90, 6, GREY[4]);
  hline(s, 74, 89, 17, GREY[4]);
  box(s, 66, 81, 10, 16, GREY[1]);
  s.rect(67, 82, 8, 14, "#ffe6a8");
  s.rect(69, 85, 4, 4, "#f4f6fb");
  s.rect(70, 86, 3, 2, "#3d6aa8");
  s.rect(69, 89, 4, 7, "#d5d9e4");
  word(s, "LX-2", cx - 9, 84, "#3d6aa8");
  // legs in front, the ladder down one of them
  strut(cx - 24, 112, 42, 164, 3, GREY);
  strut(cx + 24, 112, 80, 164, 3, GREY);
  strut(cx - 14, 128, 42, 156, 2, GREY);
  strut(cx + 14, 128, 80, 156, 2, GREY);
  foot(42, 166);
  foot(81, 166);
  for (let y = 116; y < 162; y += 4) {
    const x = Math.round(cx - 24 + ((y - 112) / 52) * 6);
    s.rect(x - 4, y, 9, 1, "#ffffff");
    s.px(x - 4, y + 1, GREY[1]);
    s.px(x + 4, y + 1, GREY[1]);
  }
  // boxes for the next flight, a hose
  sag(cx + 30, 122, 96, 152, 9, (x, y) => s.rect(x - 1, y - 1, 3, 3, K));
  sag(cx + 30, 122, 96, 152, 9, (x, y, i) => s.px(x, y, i % 4 < 2 ? ORANGE[2] : ORANGE[3]));
  box(s, 91, 152, 12, 10, HULL[2]);
  hline(s, 92, 153, 10, HULL[4]);
  s.rect(92, 157, 10, 2, ORANGE[2]);
  box(s, 95, 161, 9, 8, BLUE, K);
  s.rect(96, 165, 7, 3, "#3d8fc0");
  // gas that leaves the engine and goes straight out: there is no wind here
  for (const [x, dx, phase] of [[48, -24, 0], [72, 22, 0.5]]) drift(s, x, 146, f, 8, { dx, dy: 6, r: 1, grow: 3, count: 4, strength: 0.6, phase, color: "#ffffff" });
}

// ---------------------------------------------------------------- small views of the places, for signs and posters

const GLIMPSE = {
  meadow(g, x, y, w, h) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.35 ? "#8fcbee" : "#bfe4f6");
    oval(g, x + w * 0.22, y + h * 0.28, 2.6, 2.6, "#ffe07a");
    for (let xx = 0; xx < w; xx += 1) {
      const far = Math.round(h * 0.42 - Math.sin(xx * 0.17 + 1) * h * 0.1);
      const near = Math.round(h * 0.68 + Math.sin(xx * 0.14) * h * 0.1);
      vline(g, x + xx, y + far, h - far, "#7cc25a");
      vline(g, x + xx, y + near, h - near, "#4f9a3c");
      g.px(x + xx, y + near, "#a2d86a");
    }
    const bx = x + Math.round(w * 0.66);
    const by = y + Math.round(h * 0.3);
    g.rect(bx, by + 3, 5, Math.round(h * 0.36), "#fff4dc");
    g.rect(bx + 3, by + 3, 2, Math.round(h * 0.36), "#d9c7a2");
    g.rect(bx, by + 1, 5, 2, "#b5482f");
    for (const [dx, dy] of [[-3, -2], [7, -2], [-3, 6], [7, 6]]) line(g, bx + 2, by + 2, bx + dx, by + dy, "#8a5a30");
  },
  neon(g, x, y, w, h, f = 0) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.4 ? "#1a1540" : yy < h * 0.7 ? "#3a2468" : "#7a3482");
    oval(g, x + w * 0.8, y + h * 0.26, 3, 3, "#ffd6ea");
    for (let i = 0, xx = 0; xx < w; i += 1) {
      const wide = 3 + Math.floor(noise(i, 1, 5) * 4);
      const high = Math.round(h * (0.35 + noise(i, 2, 7) * 0.5));
      const to = Math.min(wide, w - xx);
      g.rect(x + xx, y + h - high, to, high, i % 2 ? "#17132b" : "#241d45");
      for (let yy = y + h - high + 2; yy < y + h - 1; yy += 3) for (let wx = 1; wx < to - 1; wx += 2) if (noise(xx + wx, yy, 3) > 0.4) g.px(x + xx + wx, yy, noise(xx + wx, yy + f, 9) > 0.55 ? "#ffe07a" : i % 2 ? "#ff5fa2" : "#6ff0dc");
      xx += wide;
    }
  },
  sand(g, x, y, w, h) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.3 ? "#f2a45a" : yy < h * 0.5 ? "#f8c87a" : "#fbe0a0");
    oval(g, x + w * 0.7, y + h * 0.36, h * 0.2, h * 0.2, "#fff4c8");
    for (let xx = 0; xx < w; xx += 1) {
      const far = Math.round(h * 0.55 - Math.max(0, 5 - Math.abs(xx - w * 0.42) * 0.8));
      const near = Math.round(h * 0.76 + Math.sin(xx * 0.2 + 1) * h * 0.09);
      vline(g, x + xx, y + far, h - far, xx < w * 0.42 ? "#e0a85a" : "#b97a3a");
      vline(g, x + xx, y + near, h - near, "#d99a4a");
      g.px(x + xx, y + near, "#ffd890");
    }
    const px = x + Math.round(w * 0.14);
    const py = y + Math.round(h * 0.4);
    vline(g, px + 1, py, Math.round(h * 0.45), "#7a4a26");
    for (const [dx, dy] of [[-2, 1], [-1, 0], [0, -1], [1, 0], [2, -1], [3, 0], [4, 1]]) g.px(px + dx, py + dy, "#4f8a4a");
  },
  rust(g, x, y, w, h, f = 0) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.4 ? "#e8904a" : "#f8b86a");
    for (const [u, high, wide] of [[0.12, 0.72, 3], [0.3, 0.5, 3], [0.8, 0.64, 4]]) {
      const cx = x + Math.round(w * u);
      const top = y + Math.round(h * (1 - high));
      g.rect(cx, top, wide, h - (top - y), "#5a2f1c");
      vline(g, cx, top, h - (top - y), "#8a4a2a");
      for (let i = 0; i < 3; i += 1) if (cx + i * 2 + 2 < x + w && top - i * 2 - 2 >= y) g.rect(cx + i * 2, top - i * 2 - 2, 2 + (i > 0), 2, "#8a7a78");
    }
    g.rect(x, y + Math.round(h * 0.72), w, h - Math.round(h * 0.72), "#43281c");
    for (let xx = 0; xx < w; xx += 6) for (let i = 0; i < 4 && xx + i < w; i += 1) vline(g, x + xx + i, y + Math.round(h * 0.72) - i, i, "#6b4030");
    for (let xx = 2; xx < w - 1; xx += 4) g.rect(x + xx, y + Math.round(h * 0.84), 2, 2, (xx + f) % 8 < 4 ? "#ffd36a" : "#ff9a4d");
  },
  harbor(g, x, y, w, h) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.55 ? "#a8dcf0" : yy % 3 === 1 ? "#58b0c8" : "#2a86a8");
    const lx = x + Math.round(w * 0.74);
    const top = y + Math.round(h * 0.16);
    for (let yy = top; yy < y + h * 0.7; yy += 1) g.rect(lx, yy, 5, 1, (yy - top) % 6 < 3 ? "#e2443f" : "#ffffff");
    g.rect(lx + 1, top - 2, 3, 2, "#ffe07a");
    g.rect(lx - 3, y + Math.round(h * 0.68), 11, 3, "#6b7079");
    const bx = x + Math.round(w * 0.24);
    const by = y + Math.round(h * 0.7);
    g.rect(bx - 4, by, 10, 2, "#8a4a2a");
    g.rect(bx - 3, by + 2, 8, 1, "#5f3a1e");
    for (let i = 0; i < Math.round(h * 0.4); i += 1) g.rect(bx + 1, by - 1 - i, Math.max(1, Math.round((h * 0.4 - i) * 0.6)), 1, "#ffffff");
  },
  snow(g, x, y, w, h) {
    for (let yy = 0; yy < h; yy += 1) hline(g, x, y + yy, w, yy < h * 0.4 ? "#7fb8e4" : "#b8dcf4");
    for (const [u, top, wide] of [[0.75, 0.3, 0.42], [0.36, 0.1, 0.5]]) for (let xx = 0; xx < w; xx += 1) {
      const d = Math.abs(xx - w * u) / (w * wide);
      if (d >= 1) continue;
      const yy = Math.round(h * (top + d * (0.9 - top) + (noise(xx >> 1, 3, 4) - 0.5) * 0.1));
      vline(g, x + xx, y + yy, Math.max(0, h - yy), xx < w * u ? "#8fa6c8" : "#5f7aa4");
      vline(g, x + xx, y + yy, Math.max(0, Math.min(h - yy, Math.round(h * 0.26 * (1 - d) + (xx % 3)))), xx < w * u ? "#ffffff" : "#d0dff0");
    }
    g.rect(x, y + Math.round(h * 0.86), w, h - Math.round(h * 0.86), "#f4f8fc");
  },
};
const picture = (s, to, x, y, w, h, f) => { const g = gridSurface(w, h); GLIMPSE[to](g, 0, 0, w, h, f); blit(s, g, x, y); };

// ---------------------------------------------------------------- the road

const arrow = (s, x, y, dir, color) => { // 7 × 7, dir as the sides: 0 east, 1 south, 2 west, 3 north
  for (let i = 0; i < 4; i += 1) {
    const [a, n] = [i, 7 - i * 2];
    if (dir % 2 === 0) s.rect(dir === 0 ? x + 3 + i : x + 3 - i, y + a, 1, n, color);
    else s.rect(x + a, dir === 1 ? y + 3 + i : y + 3 - i, n, 1, color);
  }
  if (dir % 2 === 0) s.rect(dir === 0 ? x : x + 4, y + 2, 3, 3, color);
  else s.rect(x + 2, dir === 1 ? y : y + 4, 3, 3, color);
};
const ROADSIGN = {
  // painted boards under a little roof
  meadow(s, S, f) {
    shadow(s, 18, 53, 14);
    pillar(s, 22, 12, 4, 41, S.wood);
    part(s, (g) => poly(g, [[2, 11], [24, 2], [46, 11], [46, 13], [2, 13]], (x, y) => (y > 11 ? "#8f3524" : (x + y) % 4 === 0 ? "#8f3524" : x < 24 ? "#cf6548" : "#b5482f")));
    box(s, 4, 13, 40, 19, S.wood[1]);
    hline(s, 5, 14, 38, S.wood[2]);
    picture(s, "neon", 6, 15, 36, 15, 0);
    part(s, (g) => poly(g, [[5, 33], [37, 33], [43, 39], [37, 45], [5, 45]], (x, y) => (y < 34 ? S.wood[2] : (y + (x >> 4)) % 5 === 0 ? S.wood[1] : S.wood[0])));
    text(s, "CITY", 9, 36, "#fff1c8", { shadow: S.wood[1] });
    // a bird that looks about
    const look = f % 4 < 2 ? 0 : 1;
    part(s, (g) => { g.rect(34, 2, 5, 4, "#3d6aa8"); g.rect(look ? 37 : 33, 0, 3, 3, "#5b8ed8"); });
    s.rect(35, 5, 3, 1, "#ffcf8a");
    s.px(look ? 40 : 32, 1, "#ffb02e");
    s.px(look ? 38 : 34, 1, K);
    if (f === 1 || f === 3) s.rect(look ? 32 : 39, 4, 2, 1, "#2f5488");
    for (const [x, y, c] of [[14, 53, "#ff7ab2"], [31, 54, "#ffe07a"], [35, 52, "#ffffff"]]) { vline(s, x, y - 1, 3, "#3d7a30"); s.rect(x - 1, y - 3, 3, 2, c); }
  },
  // light tubes on a dark plate; the arrows run
  neon(s, S, f) {
    const green = f === 3 ? "#4aa860" : "#8dff9a";
    s.rect(18, 52, 12, 2, withAlpha(K, 0.4));
    pillar(s, 21, 34, 5, 18, S.metal);
    box(s, 18, 49, 11, 5, S.stone[0]);
    for (let i = 3; i > 0; i -= 1) s.rect(3 - i, 5 - i, 42 + i * 2, 32 + i * 2, withAlpha("#8dff9a", 0.09));
    box(s, 3, 5, 42, 32, "#120f24", "#4a4470");
    s.rect(4, 6, 40, 30, "#17132b");
    // hills, a tree, the sun in one line
    for (let x = 6; x < 42; x += 1) s.px(x, Math.round(19 - Math.sin((x - 4) * 0.21) * 2.6), green);
    vline(s, 14, 12, 5, "#ffb02e");
    for (const [x, y, w] of [[12, 7, 5], [11, 8, 1], [17, 8, 1], [10, 9, 1], [18, 9, 1], [11, 11, 1], [17, 11, 1], [10, 10, 1], [18, 10, 1], [12, 12, 5]]) hline(s, x, y, w, green);
    ringShape(s, 32.5, 11.5, 3.6, 2.4, "#ffe07a");
    for (const [x, y] of [[32, 6], [32, 16], [27, 11], [37, 11]]) s.px(x, y, "#ffe07a");
    word(s, "MEADOW", 24, 23, "#ffffff");
    for (let i = 0; i < 5; i += 1) {
      const on = (4 - i) % 4 === f % 4;
      for (const [dx, dy] of [[2, 0], [1, 1], [0, 2], [1, 3], [2, 4]]) s.px(8 + i * 7 + dx, 30 + dy, on ? "#ffffff" : i % 2 ? "#ff5fa2" : "#a8326a");
    }
    vline(s, 23, 38, 11, "#6ff0dc");
  },
  // a sheet of iron somebody painted, with a lamp over it
  rust(s, S, f) {
    shadow(s, 18, 53, 14);
    pillar(s, 21, 8, 5, 45, S.metal);
    box(s, 18, 49, 11, 5, S.stone[0]);
    for (const x of [19, 27]) s.px(x, 51, S.gold[2]);
    plates(s, 3, 12, 42, 34, S.metal, { size: 40 });
    for (let x = 4; x < 44; x += 1) for (let y = 13; y < 16; y += 1) s.px(x, y, (x + y) % 8 < 4 ? S.gold[0] : "#2b2b30");
    picture(s, "sand", 6, 17, 36, 16, 0);
    for (const [x, y] of [[4, 18], [43, 18], [4, 43], [43, 43]]) s.px(x, y, S.metal[2]);
    text(s, "DESERT", 5, 36, S.gold[2], { ...small, shadow: K });
    arrow(s, 34, 36, 1, S.gold[0]);
    for (const [x, y, h] of [[9, 45, 3], [16, 45, 2], [39, 44, 4]]) vline(s, x, y, h, "#a8501e");
    line(s, 24, 7, 34, 4, S.metal[1], 2);
    box(s, 32, 5, 9, 4, S.metal[0]);
    const on = f !== 2;
    s.rect(33, 9, 7, 1, on ? "#fff0a8" : "#b8861a");
    if (on) poly(s, [[33, 10], [40, 10], [45, 28], [27, 28]], withAlpha("#ffe07a", 0.2 + f * 0.03));
  },
  // bleached planks tied to a mast; a skull somebody found
  sand(s, S, f) {
    shadow(s, 18, 53, 14);
    pillar(s, 22, 8, 4, 45, ["#b08a5a", "#7f5e38", "#d8b686"]);
    const old = ["#c9a472", "#94703f", "#ecd0a0"];
    part(s, (g) => poly(g, [[4, 12], [43, 10], [45, 30], [3, 31]], old[1]));
    picture(s, "rust", 6, 13, 36, 16, f);
    part(s, (g) => poly(g, [[4, 35], [24, 31], [43, 35], [43, 45], [5, 46]], (x, y) => (y < 36 ? old[2] : (y * 3 + (x >> 3)) % 11 === 0 ? old[1] : old[0])));
    text(s, "WORKS", 9, 38, "#7a3a1c", { ...small });
    arrow(s, 32, 36, 3, "#a3502a");
    for (const [x, y] of [[4, 27], [41, 13], [6, 42], [41, 38]]) { s.px(x, y, "#5f3a1e"); s.px(x + 1, y, old[2]); }
    for (const x of [22, 24]) { line(s, x, 9, x + 1, 12, "#f2dcab"); s.rect(x, 30, 1, 3, "#f2dcab"); }
    // horns wider than the mast
    part(s, (g) => {
      g.rect(21, 2, 6, 6, "#f8f0dc");
      g.rect(22, 8, 4, 3, "#e0d2b0");
      for (const [x, y] of [[19, 3], [17, 2], [15, 1], [14, 0], [27, 3], [29, 2], [31, 1], [32, 0]]) g.rect(x, y + 1, 2, 2, "#c9b48a");
    });
    s.rect(22, 4, 1, 2, K);
    s.rect(25, 4, 1, 2, K);
    // a strip of cloth in the wind
    for (let i = 0; i < 12; i += 1) s.rect(26 + i, 46 + Math.round(Math.sin(i * 0.7 - (f / 4) * TAU) * (i * 0.14)) + (i >> 2), 1, 3, i % 5 < 3 ? "#c8663a" : "#f8e6c2");
    part(s, (g) => { oval(g, 16, 53, 3.4, 2, [S.stone[0], S.stone[1], S.stone[2]]); oval(g, 32, 54, 3, 1.8, [S.stone[0], S.stone[1], S.stone[2]]); });
  },
};

// ---------------------------------------------------------------- the mountain path

// Flat stones on top of each other, from the ground up.
function cairn(s, cx, base, stones, tones, cap = null) {
  let y = base;
  stones.forEach(([w, h, dx = 0], i) => {
    part(s, (g) => oval(g, cx + dx, y - h / 2, w / 2, h / 2 + 0.4, tones));
    if (cap) for (let x = Math.round(cx + dx - w / 2 + 1); x < cx + dx + w / 2 - 1; x += 1) if (noise(x, i, 7) < cap.much) s.px(x, y - h + (Math.abs(x - cx - dx) > w * 0.3 ? 1 : 0), cap.color);
    y -= h - 0.4;
  });
}
const TRAILHEAD = {
  // two trunks and a mossy roof, a map for who doesn't know the way
  meadow(s, S, f) {
    const moss = ["#6a9a3c", "#4c7a2c", "#96c45a"];
    for (const x of [3, 51]) shadow(s, x, 58, 12);
    for (const x of [6, 53]) {
      pillar(s, x, 13, 5, 44, S.wood);
      for (const y of [22, 33, 47]) s.rect(x + 1, y + (x > 30 ? 3 : 0), 2, 1, S.wood[1]);
    }
    for (const [x0, x1] of [[11, 18], [53, 46]]) { line(s, x0, 27, x1, 19, K, 3); line(s, x0, 27, x1, 19, S.wood[0], 2); }
    part(s, (g) => { g.rect(1, 15, 62, 4, S.wood[0]); hline(g, 1, 15, 62, S.wood[2]); hline(g, 1, 18, 62, S.wood[1]); });
    for (const x of [1, 60]) { s.rect(x, 15, 3, 4, "#dcb57a"); s.rect(x + 1, 16, 1, 2, S.wood[1]); }
    // the roof: shakes, with moss on the side that never sees the sun
    part(s, (g) => poly(g, [[0, 14], [9, 3], [55, 3], [64, 14]], (x, y) => {
      const row = Math.floor(y / 3);
      if (noise(x >> 2, y >> 1, 12) > (x > 34 ? 0.5 : 0.74)) return moss[(x + y) % 3 === 0 ? 2 : 0];
      return y % 3 === 2 ? "#4e3520" : (x + row * 3) % 6 === 0 ? "#5f4128" : y % 3 === 0 ? "#a47a4c" : "#82592f";
    }));
    hline(s, 9, 3, 46, "#b98a56");
    // the board under the beam
    for (const x of [17, 46]) vline(s, x, 19, 4, K);
    box(s, 12, 22, 40, 11, S.wood[1]);
    s.rect(13, 23, 38, 9, S.wood[0]);
    hline(s, 13, 23, 38, S.wood[2]);
    word(s, "MOUNTAIN", 33, 25, "#fff1c8");
    // the map, with the path in red
    box(s, 1, 34, 16, 14, S.wood[1]);
    s.rect(2, 35, 14, 12, "#f4e6c0");
    for (const [x, y, w] of [[9, 36, 1], [8, 37, 3], [7, 38, 5], [6, 39, 7]]) hline(s, x, y, w, y < 38 ? "#ffffff" : "#8fa6c8");
    s.rect(2, 44, 14, 3, "#8cc665");
    for (const [x, y] of [[4, 45], [5, 44], [7, 43], [9, 42], [8, 41], [10, 40]]) s.px(x, y, "#e2443f");
    // a lantern on the other trunk
    s.rect(49, 32, 4, 1, K);
    const warm = f % 4 === 2 ? "#ffd05a" : "#ffe9a0";
    glow(s, 49.5, 37, 7, "#ffe07a", [0.26, 0.34, 0.24, 0.3][f % 4]);
    box(s, 47, 34, 5, 6, warm);
    s.rect(47, 34, 5, 1, S.metal[1]);
    s.px(49, 37, "#ff9a3a");
    for (const [cx, stones] of [[8, [[13, 6], [10, 5, -0.6]]], [56, [[13, 6], [10, 5, 0.6], [8, 4, -0.4], [5, 3]]]]) cairn(s, cx, 60, stones, S.stone, { color: moss[0], much: 0.6 });
    for (const [x, y, c] of [[16, 59, "#ffffff"], [48, 60, "#ffe07a"], [2, 60, "#ff9ac8"]]) { vline(s, x, y - 1, 3, "#3d7a30"); s.rect(x - 1, y - 3, 3, 2, c); }
    // ivy
    for (let y = 21; y < 45; y += 3) { const x = 53 + ((y * 5) % 4); s.rect(x, y, 2, 2, moss[(y >> 1) % 2 ? 0 : 2]); }
  },
  // carved posts, a bell under the beam, and flags in the wind that never stops up here
  snow(s, S, f) {
    for (const x of [3, 51]) shadow(s, x, 58, 12);
    const sway = Math.round(Math.sin((f / 8) * TAU) * 1.4);
    for (const [i, x] of [6, 52].entries()) {
      pillar(s, x, 9, 6, 48, S.wood);
      for (const [y, c] of [[18, "#b5402f"], [20, "#e0a83a"], [34, "#3d6aa8"], [36, "#e0a83a"]]) hline(s, x, y, 6, c);
      s.rect(x + 2, 24, 2, 7, S.wood[1]);
      s.px(x + 2 + i, 26, S.gold[2]);
      s.rect(x + 1, 41, 4, 1, S.wood[1]);
    }
    part(s, (g) => { g.rect(2, 9, 60, 5, S.wood[0]); hline(g, 2, 9, 60, S.wood[2]); hline(g, 2, 13, 60, S.wood[1]); });
    for (const x of [16, 24, 40, 48]) s.rect(x, 10, 2, 3, S.gold[0]);
    part(s, (g) => { for (let x = 1; x < 63; x += 1) { const h = 3 + Math.round(Math.sin(x * 0.22) + Math.sin(x * 0.09 + 1)); g.rect(x, 9 - h, 1, h + 1, "#ffffff"); g.px(x, 9, "#cfdbe8"); } });
    // the bell
    vline(s, 31 + (sway > 0 ? 1 : 0), 14, 4, K);
    part(s, (g) => { for (let i = 0; i < 11; i += 1) { const w = i < 2 ? 3 : i < 8 ? 4 + Math.round(i * 0.35) : 8; const lean = Math.round((sway * i) / 9); for (let x = -w; x < w; x += 1) g.px(32 + lean + x, 18 + i, x < -w * 0.35 ? S.gold[2] : x > w * 0.4 ? S.gold[1] : S.gold[0]); } });
    hline(s, 25 + sway, 26, 14, S.gold[1]);
    s.rect(31 - sway, 29, 3, 3, K);
    s.rect(31 - sway, 30, 2, 1, S.metal[2]);
    // two strings of flags, one over the other
    const colors = ["#3d7bd9", "#ffffff", "#e2443f", "#4a9a4a", "#ffcf4d"];
    for (const [x0, y0, x1, y1, depth, shift] of [[12, 17, 27, 33, 5, 0], [52, 17, 37, 33, 5, 2]]) {
      const dir = x1 > x0 ? 1 : -1;
      sag(x0, y0, x1, y1, depth, (x, y, i) => {
        s.px(x, y, S.wood[1]);
        if (i % 4 !== 1) return;
        const wave = Math.round(Math.sin((f / 8) * TAU + i * 0.8));
        const c = colors[((i >> 2) + shift) % 5];
        for (let k = 0; k < 6; k += 1) s.rect(x + (k > 2 ? wave * dir : 0), y + 1 + k, 3, 1, k === 5 ? shade(c, -0.25) : k === 0 ? shade(c, 0.25) : c);
      });
    }
    // long ribbons outside
    for (const [x, c, side] of [[4, "#e2443f", -1], [59, "#3d7bd9", 1]]) for (let y = 15; y < 38; y += 1) s.rect(x + Math.round(Math.sin(y * 0.33 - (f / 8) * TAU + side) * (y - 15) * 0.07), y, 2, 1, y % 7 < 5 ? c : "#ffffff");
    for (const [cx, stones] of [[8, [[14, 7], [11, 5, 0.8], [9, 4, -0.5], [5, 3]]], [56, [[14, 7], [12, 5, -0.6], [8, 4, 0.4]]]]) cairn(s, cx, 61, stones, S.stone, { color: "#ffffff", much: 0.95 });
  },
};

// ---------------------------------------------------------------- the ferries

// Waves of a flag at (x, y), hanging to the right.
function pennant(s, x, y, f, [a, b], w = 12, h = 7) {
  part(s, (g) => { for (let i = 0; i < w; i += 1) g.rect(x + i, y + Math.round(Math.sin(i * 0.6 - (f / 4) * TAU) * 1.2 * (i / w)), 1, h, i % 6 < 3 ? a : b); });
}
const PIER = {
  // boards, reed and everything a ferryman never throws away
  meadow(s, S, f) {
    shadow(s, 6, 52, 53);
    s.rect(6, 23, 52, 29, K);
    for (let x = 7; x < 57; x += 1) for (let y = 24; y < 51; y += 1) { const n = Math.floor((x - 7) / 5); s.px(x, y, (x - 7) % 5 === 4 ? S.wood[1] : (x - 7) % 5 === 0 ? S.wood[2] : noise(n, y >> 3, 3) > 0.6 ? "#a07243" : S.wood[0]); }
    hline(s, 7, 50, 50, S.wood[1]);
    chimney(s, 47, 4, 5, 12, S.stone);
    // the reed roof hangs low
    part(s, (g) => poly(g, [[1, 27], [12, 8], [52, 8], [63, 27]], (x, y) => { const n = noise(x, y >> 2, 9); return y > 24 ? (x % 3 ? "#a8843c" : "#7d5f28") : n > 0.66 ? "#e8cc7a" : n < 0.3 ? "#b18f45" : "#d0ae5c"; }));
    part(s, (g) => { for (let x = 10; x < 54; x += 1) g.rect(x, 6 + (x % 6 < 3 ? 0 : 1), 1, 4, x % 6 === 0 ? "#8a6a2c" : "#c19c4c"); });
    // the door, the window where one pays
    box(s, 37, 31, 12, 20, S.wood[1]);
    for (const x of [38, 42, 46]) s.rect(x, 32, 3, 19, "#5a7a3a");
    s.rect(46, 41, 2, 2, S.gold[2]);
    glow(s, 21, 35, 10, "#ffe07a", 0.22);
    box(s, 13, 30, 17, 11, "#ffe07a");
    s.rect(14, 31, 5, 3, "#fff6d0");
    s.rect(20, 33, 5, 5, "#e8b088");
    s.rect(19, 32, 7, 2, "#26345e");
    s.rect(19, 38, 7, 2, "#26345e");
    s.px(21, 35, K);
    s.px(23, 35, K);
    s.rect(21, 37, 3, 1, "#ffffff");
    box(s, 11, 40, 21, 4, S.wood[2]);
    box(s, 13, 21, 33, 9, "#f2f7f8", K);
    word(s, "FERRY", 30, 23, "#2f5fb3");
    // a ring, an oar, a net with floats
    part(s, (g) => ringShape(g, 53, 37, 4, 1.8, (x, y) => ((x - 53) * (y - 37) > 0 ? "#e2443f" : "#ffffff")));
    line(s, 8, 30, 10, 50, K, 3);
    line(s, 9, 30, 10, 50, "#dcb57a");
    part(s, (g) => g.rect(6, 25, 4, 8, "#2f5fb3"));
    for (let x = 14; x < 30; x += 1) for (let y = 45; y < 50; y += 1) if ((x + y) % 3 === 0 || (x - y + 60) % 3 === 0) s.px(x, y, "#d8d0b4");
    for (const x of [15, 20, 26]) s.rect(x, 45, 2, 2, "#ff9a3a");
    part(s, (g) => g.rect(50, 44, 7, 7, S.wood[0]));
    hline(s, 50, 46, 7, S.metal[1]);
    hline(s, 50, 49, 7, S.metal[1]);
    vline(s, 9, 0, 8, K);
    pennant(s, 10, 2, f, ["#5a9a3c", "#ffffff"], 10, 5);
    drift(s, 50, 3, f, 4, { dx: 7, dy: -3, r: 1, grow: 2, count: 2, strength: 0.6 });
  },
  // the ferry office: boards in white and blue, times for the boat that leaves here
  harbor(s, S, f, to) {
    const warm = to === "sand";
    const [main, dark, bright] = warm ? ["#d9603a", "#a8421f", "#f08a5c"] : ["#2f5fb3", "#1f4a94", "#5b8ed8"];
    shadow(s, 6, 52, 53);
    s.rect(6, 21, 52, 31, K);
    for (let x = 7; x < 57; x += 1) for (let y = 22; y < 51; y += 1) s.px(x, y, y > 45 ? (y === 46 ? bright : main) : y % 4 === 1 ? "#c6d4d8" : x > 52 ? "#d9e4e6" : "#f2f7f8");
    // a flat roof with a rail and the name of the line
    box(s, 3, 17, 58, 6, main);
    hline(s, 4, 18, 56, bright);
    hline(s, 4, 22, 56, dark);
    for (let x = 5; x < 60; x += 6) vline(s, x, 12, 5, K);
    hline(s, 4, 12, 56, K);
    hline(s, 4, 11, 56, "#ffffff");
    box(s, 11, 4, 42, 12, "#ffffff", K);
    s.rect(12, 5, 40, 10, main);
    word(s, warm ? "WARM SEA" : "THE BAY", 32, 7, "#ffffff");
    for (let x = 13; x < 51; x += 4) s.px(x, 13, (x >> 2) % 4 === f % 4 ? "#ffffff" : warm ? "#ffcf4d" : "#8fc4f0");
    // awning, counter
    for (let x = 8; x < 33; x += 1) { s.rect(x, 25, 1, 5 + (x % 6 < 3 ? 1 : 0), Math.floor((x - 8) / 3) % 2 ? "#ffffff" : main); }
    hline(s, 8, 24, 25, K);
    box(s, 9, 31, 23, 9, "#ffe9a8");
    vline(s, 20, 31, 9, S.wood[1]);
    s.rect(12, 33, 5, 4, "#c98a62");
    s.rect(12, 32, 5, 1, "#3a2a20");
    s.rect(11, 37, 7, 3, main);
    s.px(13, 35, K);
    s.px(15, 35, K);
    s.rect(23, 33, 6, 5, "#ffffff");
    hline(s, 24, 34, 4, "#8b919b");
    hline(s, 24, 36, 3, "#8b919b");
    box(s, 8, 39, 25, 4, S.wood[0]);
    hline(s, 9, 40, 23, S.wood[2]);
    // where it goes, and when
    box(s, 36, 25, 20, 13, S.wood[1]);
    picture(s, warm ? "sand" : "meadow", 37, 26, 18, 11, 0);
    box(s, 36, 40, 20, 8, "#17202c");
    text(s, f % 4 < 2 ? "12:30" : warm ? "SAND" : "HOME", 38, 42, "#ffcf4d", small);
    // a bollard, a coil of rope, a lamp with a hood
    part(s, (g) => { g.rect(8, 45, 5, 6, S.metal[1]); g.rect(7, 44, 7, 3, S.metal[0]); });
    part(s, (g) => { oval(g, 21, 49, 5, 2.4, ["#d8b686", "#a07e4e", "#f0dcb4"]); });
    hline(s, 18, 48, 6, "#a07e4e");
    vline(s, 57, 0, 12, K);
    pennant(s, 46, 2, f, [main, "#ffffff"], 10, 5);
  },
  // mud brick, a sail for shade, jars that came with the last boat
  sand(s, S, f) {
    shadow(s, 6, 52, 53);
    s.rect(6, 20, 52, 32, K);
    for (let x = 7; x < 57; x += 1) for (let y = 21; y < 51; y += 1) { const n = noise(x >> 2, y >> 2, 6); s.px(x, y, x > 51 ? S.b.wall[1] : n > 0.72 ? S.b.wall[2] : n < 0.16 ? "#d9b47e" : S.b.wall[0]); }
    // the parapet with its beam ends, a little dome with a star
    part(s, (g) => { for (let x = 4; x < 60; x += 1) g.rect(x, x % 9 < 5 ? 16 : 18, 1, x % 9 < 5 ? 5 : 3, x < 40 ? S.b.wall[2] : S.b.wall[0]); });
    for (let x = 10; x < 56; x += 7) { s.rect(x - 1, 23, 4, 3, K); s.rect(x, 23, 2, 2, S.wood[2]); }
    part(s, (g) => oval(g, 45, 16, 10, 10, S.b.roof, { top: true }));
    vline(s, 45, 2, 5, S.gold[0]);
    s.rect(44, 3, 3, 1, S.gold[2]);
    // blue tiles round the door
    archShape(s, 38, 28, 15, 23, K);
    archShape(s, 39, 29, 13, 22, (x, y) => ((x + y) % 4 < 2 ? S.b.roof[0] : "#f8e6c2"));
    archShape(s, 41, 32, 9, 19, "#4a2a1c");
    for (let y = 36; y < 51; y += 1) for (let x = 41; x < 50; x += 1) if ((x + (y >> 1)) % 3 === 0) s.px(x, y, ["#c8663a", "#e0a83a", "#3d8fa0"][Math.floor(x / 3) % 3]);
    // the window behind the counter
    archShape(s, 12, 29, 17, 13, K);
    archShape(s, 13, 30, 15, 12, "#ffcf6b");
    s.rect(18, 35, 5, 5, "#8a5232");
    s.rect(17, 33, 7, 2, "#f8f0dc");
    s.rect(18, 32, 5, 1, "#f8f0dc");
    s.rect(17, 40, 7, 2, "#3d8fa0");
    s.px(19, 37, K);
    s.px(21, 37, K);
    box(s, 10, 41, 21, 4, S.wood[0]);
    hline(s, 11, 42, 19, S.wood[2]);
    // the old sail over it, moving
    const [near, far] = [[0, 0], [1, 0], [1, 1], [0, 1]][f % 4];
    part(s, (g) => poly(g, [[6, 21], [33, 20], [36, 28 + far], [21, 30 + near + far], [3, 28 + near]], (x) => (Math.floor((x - 2) / 5) % 2 ? "#f8e6c2" : "#c8663a")));
    for (const [x, y] of [[4, 29], [35, 28]]) { vline(s, x, y, 51 - y, K); vline(s, x + 1, y, 51 - y, S.wood[2]); }
    // jars, an oar, a boat's figure on a board
    for (const [x, y, c] of [[13, 51, ["#c8663a", "#94431f", "#e89468"]], [21, 51, ["#d9ab6a", "#a97c42", "#f4d59c"]], [28, 51, ["#3d8fa0", "#2d6f7e", "#7fc6d2"]]]) { part(s, (g) => { oval(g, x, y - 3, 3.4, 3.4, c); g.rect(x - 1, y - 8, 3, 3, c[0]); }); hline(s, x - 2, y - 8, 5, c[2]); }
    box(s, 8, 4, 28, 11, S.plate[0]);
    text(s, "FERRY", 14, 7, S.plate[1], small);
    for (const [x, y, w] of [[10, 10, 3], [11, 7, 1], [10, 8, 2]]) hline(s, x, y, w, S.gold[2]);
    line(s, 55, 27, 57, 50, K, 2);
    line(s, 55, 27, 57, 50, S.wood[2]);
    part(s, (g) => g.rect(53, 25, 4, 7, "#c8663a"));
  },
};

// ---------------------------------------------------------------- the railway

const STATION = {
  // a wing of light over a train that is only just here
  neon(s, S, f) {
    const [cyan, pink, sun] = ["#6ff0dc", "#ff5fa2", "#ffe07a"];
    // the platform, its edge, light in the floor
    s.rect(2, 65, 108, 13, K);
    s.rect(3, 66, 106, 11, "#544b86");
    hline(s, 3, 66, 106, "#7d74b0");
    for (let x = 3; x < 109; x += 9) vline(s, x, 67, 10, "#463d70");
    for (let x = 4; x < 108; x += 4) s.rect(x, 68, 2, 1, sun);
    hline(s, 3, 76, 106, "#2f8f8a");
    for (let x = 3; x < 109; x += 1) if ((x + f * 5) % 20 < 8) s.px(x, 76, cyan);
    // the dark behind, the far wall with its lamps
    s.rect(4, 26, 104, 40, K);
    for (let y = 27; y < 65; y += 1) hline(s, 5, y, 102, mix("#241d45", "#4d3a74", (y - 27) / 38));
    for (let x = 42; x < 106; x += 8) { s.rect(x, 33, 5, 1, cyan); s.rect(x, 34, 5, 2, "#2f6a7a"); }
    // the train: a long nose to the left, lit windows
    part(s, (g) => shape(g, 34, 38, 108, 63, (x, y) => (x > 60 ? y > 39 : ((60 - x) / 25) ** 2.2 + (Math.abs(y - 62) / 23) ** 2.2 <= 1), (x, y) => (y < 41 ? "#ffffff" : y < 46 ? "#e4e4f5" : y < 56 ? "#d2d0ea" : y < 60 ? "#9d99c8" : "#6d6799")));
    shape(s, 41, 43, 58, 51, (x, y) => ((58 - x) / 16) ** 2 + ((51 - y) / 8) ** 2 <= 1, (x, y) => (x + y > 101 ? "#17132b" : "#3d6a9a"));
    for (let x = 62; x < 107; x += 9) {
      box(s, x, 45, 7, 7, sun, "#4a4470");
      if (x !== 80) { s.rect(x + 2, 48, 3, 4, ["#8a4a2c", "#3d6aa8", "#5a3f86"][(x >> 1) % 3]); s.rect(x + 2, 46, 3, 2, "#e8b088"); }
    }
    hline(s, 40, 54, 67, pink);
    hline(s, 38, 55, 69, "#c23f86");
    s.rect(37, 57, 4, 2, f % 4 === 3 ? "#fff8dc" : "#ffffff");
    glow(s, 37, 58, 6, "#ffffff", 0.35);
    for (let x = 44; x < 107; x += 12) s.rect(x, 63, 7, 2, "#17132b");
    // the hall of glass on the left
    box(s, 5, 30, 27, 35, "#17132b", K);
    for (let y = 31; y < 64; y += 1) for (let x = 6; x < 31; x += 1) s.px(x, y, mix("#2f6a8a", "#8ff0e4", ((x - 6) / 25) * 0.28 + ((y - 31) / 33) * 0.4 + (Math.abs(x - y + 22) < 3 || Math.abs(x - y + 28) < 1 ? 0.35 : 0)));
    for (const x of [13, 23]) vline(s, x, 31, 33, "#2c2749");
    hline(s, 6, 42, 25, "#2c2749");
    box(s, 11, 46, 15, 19, sun, "#2c2749");
    vline(s, 18, 47, 17, "#2c2749");
    s.rect(13, 53, 3, 11, "#3d2f66");
    s.rect(13, 51, 3, 2, "#e8b088");
    s.rect(21, 55, 3, 9, "#a8326a");
    s.rect(21, 53, 3, 2, "#c98a62");
    // the board over the doors: what leaves next
    box(s, 8, 33, 21, 8, "#0f0c1c", "#4a4470");
    text(s, ["22:15", "RUST", "22:15", "NOW"][f % 4], 10, 35, f % 4 === 3 ? pink : "#ffb02e", small);
    // the roof
    part(s, (g) => shape(g, 0, 10, 112, 30, (x, y) => { const top = 25 - Math.sin((x / 112) * 2.5) * 11; return x > 1 && x < 111 && y > top && y < top + 4 + (x < 40 ? (40 - x) * 0.05 : 0); }, (x, y) => (noise(x >> 3, 1, 2) > 0.5 ? "#6a5f9e" : "#5d538f")));
    for (let x = 2; x < 110; x += 1) {
      const y = Math.round(25 - Math.sin((x / 112) * 2.5) * 11);
      s.px(x, y + 1, "#a29cc8");
      s.px(x, y + 5, (x - f * 7 + 112) % 28 < 5 ? "#ffffff" : cyan);
      s.px(x, y + 6, withAlpha(cyan, 0.35));
    }
    for (const x of [36, 104]) pillar(s, x, x < 50 ? 22 : 20, 3, x < 50 ? 43 : 45, S.metal);
    // the name in light, on its own legs
    for (const x of [47, 90]) vline(s, x, 11, 5, S.metal[0]);
    glow(s, 69, 6, 18, pink, 0.14);
    box(s, 38, 0, 62, 11, "#17132b", pink);
    text(s, "NIGHT TRAIN", 52, 3, f === 2 ? "#ffb0d2" : "#ffffff", small);
    part(s, (g) => g.rect(42, 2, 7, 6, cyan), null);
    s.rect(43, 3, 5, 2, "#17132b");
    for (const x of [43, 47]) s.px(x, 6, "#17132b");
    for (const x of [42, 48]) s.px(x, 8, cyan);
  },
  // brick, iron and a clock everybody sets theirs by
  rust(s, S, f) {
    const bricks = (x, y) => (y % 4 === 3 ? S.b.wall[1] : (x + (y % 8 < 4 ? 0 : 4)) % 8 === 7 ? S.b.wall[1] : noise(x >> 3, y >> 2, 5) > 0.74 ? S.b.wall[2] : S.b.wall[0]);
    // a platform of worn slabs, rails in front
    s.rect(2, 65, 108, 7, K);
    for (let x = 3; x < 109; x += 1) for (let y = 66; y < 71; y += 1) s.px(x, y, x % 12 === 2 ? "#624830" : y === 66 ? "#b08c64" : "#94714e");
    for (let x = 2; x < 110; x += 6) s.rect(x, 73, 3, 6, "#46301e");
    for (const y of [74, 77]) { hline(s, 1, y, 110, "#b8bec8"); hline(s, 1, y + 1, 110, "#43474f"); }
    // smoke of an engine behind the hall
    drift(s, 92, 20, f, 8, { dx: 12, dy: -16, r: 3, grow: 5, count: 4, strength: 0.75, color: "#d8cec8" });
    chimney(s, 88, 14, 5, 14, [S.metal[1], "#2b2b30", S.metal[0]], 5);
    // the long house
    part(s, (g) => shape(g, 5, 26, 107, 65, () => true, bricks));
    part(s, (g) => poly(g, [[2, 28], [10, 17], [102, 17], [110, 28]], (x, y) => (y === 17 ? S.b.roof[2] : (x + (y >> 1)) % 6 === 0 ? S.b.roof[1] : S.b.roof[0])));
    for (const x of [17, 25, 80, 88]) { box(s, x - 1, 20, 7, 5, S.b.roof[1]); s.rect(x, 21, 5, 3, "#ffb54d"); s.px(x + 2, 21, S.b.roof[1]); }
    // the tower with the clock
    part(s, (g) => shape(g, 43, 13, 69, 65, () => true, bricks));
    part(s, (g) => poly(g, [[39, 14], [56, 0], [73, 14]], (x, y) => (x < 56 ? ((x + y) % 5 ? S.b.roof2[0] : S.b.roof2[2]) : (x + y) % 5 ? S.b.roof2[1] : S.b.roof2[0])));
    for (const x of [43, 66]) for (let y = 16; y < 64; y += 6) s.rect(x, y, 3, 3, "#d8b48c");
    glow(s, 56, 25, 13, S.gold[2], 0.2);
    part(s, (g) => sphere(g, 56, 25, 10, [S.gold[1], S.gold[1], S.gold[0], S.gold[0], S.gold[2]]));
    oval(s, 56, 25, 8, 8, "#fff8e4");
    for (let i = 0; i < 12; i += 1) s.px(Math.floor(56 + Math.cos((i / 12) * TAU) * 6.8), Math.floor(25 + Math.sin((i / 12) * TAU) * 6.8), i % 3 ? "#b8a68a" : K);
    line(s, 56, 25, 52, 22, K);
    const a = (f / 8) * TAU - TAU / 4;
    line(s, 56, 25, 56 + Math.cos(a) * 6, 25 + Math.sin(a) * 6, "#b5402f");
    s.rect(55, 24, 2, 2, K);
    // arched windows, warm; people wait inside
    for (const x of [9, 24, 76, 91]) {
      archShape(s, x - 1, 32, 13, 11, "#d8b48c");
      archShape(s, x + 1, 34, 9, 9, K);
      archShape(s, x + 2, 35, 7, 8, "#ffc46a");
      vline(s, x + 5, 35, 8, S.metal[1]);
    }
    // the iron canopy with its lace
    part(s, (g) => poly(g, [[6, 43], [106, 43], [110, 48], [2, 48]], (x, y) => (y === 43 ? S.metal[2] : (x + y) % 7 === 0 ? S.metal[1] : S.metal[0])));
    for (let x = 3; x < 109; x += 4) { s.rect(x, 49, 3, 2, S.metal[1]); s.px(x + 1, 51, S.metal[1]); }
    box(s, 34, 39, 44, 10, S.plate[0], K);
    word(s, "FOUNDRY", 56, 42, S.gold[0]);
    for (const x of [35, 76]) s.px(x, 40, S.metal[2]);
    for (const x of [7, 33, 76, 102]) { pillar(s, x, 50, 3, 15, S.metal); s.rect(x - 1, 62, 5, 3, S.metal[1]); }
    // the doors, a bench, a trolley with trunks, the porter's lamp
    box(s, 48, 51, 16, 14, "#ffc46a");
    vline(s, 56, 51, 14, S.metal[1]);
    for (const x of [51, 59]) { vline(s, x, 51, 14, S.metal[1]); }
    hline(s, 48, 57, 16, S.metal[1]);
    box(s, 13, 57, 17, 3, S.wood[2]);
    for (const x of [14, 27]) vline(s, x, 60, 5, K);
    s.rect(18, 52, 4, 5, "#3d5a8a");
    s.rect(18, 49, 4, 3, "#e8b088");
    s.rect(17, 48, 6, 2, "#43281c");
    s.rect(17, 57, 5, 5, "#26345e");
    box(s, 82, 56, 9, 6, "#a8501e");
    box(s, 85, 52, 8, 5, "#5a7a3a");
    for (const [x, y] of [[84, 58], [88, 58], [88, 54]]) s.rect(x, y, 1, 3, S.gold[0]);
    s.rect(80, 62, 16, 2, K);
    for (const x of [83, 92]) s.rect(x, 63, 2, 2, "#8b919b");
    vline(s, 97, 50, 15, K);
    for (const x of [40, 72]) { box(s, x - 2, 52, 4, 5, f === (x === 40 ? 3 : 6) ? "#ffd36a" : "#fff0a8"); glow(s, x, 54.5, 7, "#ffcf4d", 0.28); }
  },
};

// ---------------------------------------------------------------- under the mountain

const CAVEMOUTH = {
  // blue ice that breathes cold: from outside one only sees it glimmer
  snow(s, S, f) {
    const ice = ["#4f9fcf", "#2f6fa3", "#a8e0f6"];
    shadow(s, 4, 75, 90);
    rock(s, S, (g, at) => {
      poly(g, [[2, 76], [3, 50], [9, 30], [20, 16], [34, 6], [54, 3], [72, 12], [84, 26], [92, 46], [94, 76]], (x, y) => at(x, y, S.stone));
    });
    // the throat: from pale ice at its lip to the dark
    const mouth = (g, d, c) => archShape(g, 28 + d, 14 + d * 1.2, 40 - d * 2, 66, c, { pointed: true });
    part(s, (g) => mouth(g, 0, (x, y) => (noise(x >> 1, y >> 2, 3) > 0.55 ? ice[2] : "#7cc4e8")));
    mouth(s, 3, (x, y) => (noise(x >> 1, y >> 2, 7) > 0.6 ? "#5fb0dc" : ice[0]));
    mouth(s, 6, (x, y) => (noise(x >> 2, y >> 2, 4) > 0.55 ? "#3a82b8" : ice[1]));
    mouth(s, 9.5, (x, y) => (noise(x >> 2, y >> 2, 9) > 0.6 ? "#1f5284" : "#1a4470"));
    mouth(s, 13, "#0f2444");
    glow(s, 48, 46, 13, "#6ff0dc", 0.2 + (f % 4 === 1 ? 0.06 : f % 4 === 3 ? 0.03 : 0));
    // far inside something shines
    for (const [x, y, c] of [[45, 44, "#6ff0dc"], [51, 40, "#a8e0f6"], [48, 50, "#8affea"]]) if ((x + f) % 4 !== 0) s.rect(x, y, 1, 2, c);
    // the floor, trodden snow going in
    for (let y = 58; y < 80; y += 1) {
      const wide = 12 + (y - 58) * 0.42;
      for (let x = Math.round(48 - wide); x < 48 + wide; x += 1) s.px(x, y, mix("#2b5f92", "#eef3f9", Math.min(1, (y - 58) / 12)));
    }
    for (const [x, y] of [[45, 66], [50, 69], [46, 73], [51, 76]]) s.rect(x, y, 2, 1, "#9fb8d4");
    // icicles along the lip, and what drips from them
    for (const [x, y, h] of [[34, 27, 8], [38, 22, 6], [42, 18, 11], [47, 15, 7], [52, 17, 12], [57, 21, 6], [61, 26, 9]]) part(s, (g) => { for (let i = 0; i < h; i += 1) g.rect(x - (i < h * 0.4 ? 1 : 0), y + i, i < h * 0.4 ? 3 : i < h * 0.75 ? 2 : 1, 1, i < 2 ? "#ffffff" : i % 3 ? "#bfe8f8" : "#8fd0f0"); }, "#2f6fa3");
    s.rect(52, 31 + f * 6, 1, 2, "#e6fbff");
    // blocks of ice against the rock
    for (const [x, y, w, h] of [[9, 76, 8, 24], [17, 78, 6, 15], [80, 76, 9, 28], [73, 78, 6, 16], [88, 78, 5, 14]]) crystal(s, x, y, w, h, ["#4f9fcf", "#8fd0f0", "#f0fbff"], "#1f4470");
    // snow on everything that is flat enough
    part(s, (g) => { for (let x = 7; x < 90; x += 1) { const t = x < 9 ? 34 : x < 20 ? 30 - (x - 9) * 1.27 : x < 34 ? 16 - (x - 20) * 0.71 : x < 54 ? 6 - (x - 34) * 0.15 : x < 72 ? 3 + (x - 54) * 0.5 : x < 84 ? 12 + (x - 72) * 1.17 : 26 + (x - 84) * 2.4; const deep = 5 + noise(x >> 2, 2, 4) * 5; g.rect(x, Math.round(t - 2), 1, Math.round(deep), "#ffffff"); g.px(x, Math.round(t - 2 + deep), "#c9d8ea"); } });
    for (const [x, w] of [[2, 26], [68, 27]]) { for (let i = 0; i < w; i += 1) { const h = Math.round(Math.sin((i / w) * Math.PI) * 5); s.rect(x + i, 78 - h, 1, h + 1, i % 7 < 5 ? "#ffffff" : "#e2ebf5"); } }
    // a pole with a lamp so one finds the way back
    vline(s, 26, 52, 25, K);
    vline(s, 25, 52, 25, S.wood[2]);
    glow(s, 25.5, 50, 8, "#ffcf6b", 0.35);
    box(s, 23, 46, 6, 7, "#ffe9a0");
    hline(s, 23, 46, 6, S.wood[0]);
    s.px(25 + (f % 2), 49, "#ff9a3a");
  },
  // from below: the one place where it's day
  cave(s, S, f) {
    shadow(s, 4, 76, 90);
    rock(s, S, (g, at) => {
      poly(g, [[1, 77], [3, 44], [8, 22], [18, 8], [36, 2], [62, 2], [80, 9], [89, 24], [94, 46], [95, 77]], (x, y) => at(x, y, [S.stone[1], "#453a3a", S.stone[0]]));
    });
    const mouth = (g, d, c) => archShape(g, 27 + d, 10 + d, 42 - d * 2, 60, c);
    part(s, (g) => mouth(g, 0, (x, y) => (noise(x >> 1, y >> 2, 3) > 0.5 ? S.stone[2] : "#e8dcd0")));
    // the day outside: sky, a peak, the slope with its firs
    mouth(s, 3, (x, y) => (y < 24 ? "#8fcdf0" : y < 32 ? "#b8e2f8" : "#dff3fd"));
    const inside = gridSurface(s.w, s.h);
    mouth(inside, 3, "#ffffff");
    const day = (x, y, c) => inside.get(x, y) && s.px(x, y, c);
    for (let x = 30; x < 67; x += 1) {
      const peak = Math.round(23 + Math.abs(x - 53) * 0.95);
      for (let y = peak; y < 50; y += 1) day(x, y, y < peak + 6 - (x % 3) ? "#ffffff" : x < 53 ? "#9fb8d8" : "#7f9cc4");
      const slope = Math.round(40 - (x < 46 ? (46 - x) * 0.25 : 0) + Math.sin(x * 0.4));
      for (let y = slope; y < 60; y += 1) day(x, y, y < slope + 2 ? "#ffffff" : "#eaf3fb");
    }
    for (const [x, y, h] of [[36, 41, 9], [41, 42, 6], [62, 43, 8]]) for (let i = 0; i < h; i += 1) for (let dx = -Math.floor(i / 3) - 1; dx <= Math.floor(i / 3) + 1; dx += 1) day(x + dx, y - h + i, i % 3 === 0 ? "#ffffff" : "#3f7a6a");
    // steps up into it
    for (let i = 0; i < 6; i += 1) {
      const y = 47 + i * 5;
      const wide = 13 + i * 1.6;
      const x = Math.round(48 - wide);
      s.rect(x, y, Math.round(wide * 2), 5, mix("#f4fafe", S.stone[0], i / 7));
      hline(s, x, y, Math.round(wide * 2), mix("#ffffff", S.stone[2], i / 8));
      hline(s, x, y + 4, Math.round(wide * 2), mix("#b8cfe4", S.stone[1], i / 6));
    }
    // daylight that falls in, and snow in it
    poly(s, [[34, 30], [62, 30], [74, 79], [22, 79]], (x, y) => withAlpha("#e8f8ff", 0.26 * (1 - (y - 30) / 60)));
    for (let i = 0; i < 11; i += 1) {
      const p = (i * 0.37 + f / 8) % 1;
      s.px(Math.round(32 + ((i * 13) % 33) + Math.sin(p * 6 + i) * 2), Math.round(16 + p * 60), "#ffffff");
    }
    for (const [x, w] of [[29, 9], [59, 9]]) for (let i = 0; i < w; i += 1) { const h = Math.round(Math.sin(((i + 0.5) / w) * Math.PI) * 4); s.rect(x + i, 76 - h, 1, h + 1, "#eef6fc"); }
    for (const [x, y, h] of [[32, 23, 6], [38, 16, 9], [44, 13, 5], [52, 13, 8], [58, 16, 5], [63, 23, 8]]) for (let i = 0; i < h; i += 1) s.rect(x - (i < h * 0.5 ? 1 : 0), y + i, i < h * 0.5 ? 2 : 1, 1, i < 2 ? "#ffffff" : "#bfe8f8");
    // the people of the caves carved the frame: suns, and a rope to hold on to
    for (const x of [16, 80]) {
      part(s, (g) => sphere(g, x, 40, 6, [S.stone[1], S.stone[1], S.stone[0], S.stone[0], S.stone[2]]));
      ringShape(s, x, 40, 4, 2.6, "#ffd28a");
      s.rect(x - 1, 39, 2, 2, "#ffd28a");
      for (const [dx, dy] of [[-9, 0], [8, 0], [0, -9], [0, 8], [-7, -6], [6, -6], [-7, 5], [6, 5]]) s.rect(x + dx, 40 + dy, 1, 1, "#c98a3a");
    }
    for (const x of [24, 71]) { pillar(s, x, 52, 2, 24, S.wood); s.rect(x - 1, 51, 4, 2, S.gold[0]); }
    word(s, "SNOW", 48, 4, "#ffd28a");
    crystal(s, 5, 77, 5, 12);
    crystal(s, 11, 78, 4, 7);
    crystal(s, 86, 78, 5, 9, ["#6a4ab0", "#a77bff", "#e6d8ff"]);
  },
};

// One wheel of a winding gear, with its spokes.
function sheave(s, cx, cy, r, turn, [base, dark, light]) {
  part(s, (g) => {
    ringShape(g, cx, cy, r, r - 2.6, (x, y) => (x + y < cx + cy - r * 0.6 ? light : x + y > cx + cy + r * 0.7 ? dark : base));
    for (let i = 0; i < 6; i += 1) { const a = (i / 6 + turn) * TAU; line(g, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), base); }
    oval(g, cx, cy, 2.4, 2.4, light);
  });
  s.rect(Math.floor(cx), Math.floor(cy), 1, 1, K);
}
const MINELIFT = {
  // the pit head: iron legs, the big wheel, an engine house that never sleeps
  rust(s, S, f) {
    const iron = [S.b.roof2[0], S.b.roof2[1], S.b.roof2[2]];
    shadow(s, 6, 104, 70);
    for (let x = 8; x < 40; x += 5) s.rect(x, 104, 3, 7, "#46301e");
    for (const y of [105, 109]) { hline(s, 6, y, 36, "#b8bec8"); hline(s, 6, y + 1, 36, "#43474f"); }
    // the engine house
    part(s, (g) => shape(g, 43, 74, 74, 104, () => true, (x, y) => (y % 4 === 3 || (x + (y % 8 < 4 ? 0 : 4)) % 8 === 7 ? S.b.wall[1] : S.b.wall[0])));
    chimney(s, 65, 44, 5, 24, S.stone, 6);
    drift(s, 68, 44, f, 8, { dx: 8, dy: -22, r: 2, grow: 4, count: 4, strength: 0.7, color: "#cfc6c0" });
    part(s, (g) => poly(g, [[40, 76], [58, 63], [77, 76]], (x, y) => ((x + (y >> 1)) % 5 === 0 ? S.b.roof[1] : x < 58 ? S.b.roof[2] : S.b.roof[0])));
    archShape(s, 60, 82, 11, 11, K);
    archShape(s, 61, 83, 9, 10, f % 4 === 2 ? "#ffa23a" : "#ffb54d");
    vline(s, 65, 83, 10, S.metal[1]);
    hline(s, 61, 88, 9, S.metal[1]);
    box(s, 47, 84, 10, 20, S.metal[1]);
    s.rect(48, 85, 8, 18, S.metal[0]);
    for (const y of [89, 96]) hline(s, 48, y, 8, S.gold[1]);
    // legs: two straight over the shaft, two that lean on the house
    for (const [x0, y0, x1, y1] of [[34, 20, 70, 74], [28, 20, 62, 74]]) { line(s, x0, y0, x1, y1, K, 5); line(s, x0 + 1, y0, x1 + 1, y1, iron[0], 3); line(s, x0 + 1, y0, x1 + 1, y1, iron[2]); }
    for (let i = 1; i < 6; i += 1) line(s, 29 + i * 6, 20 + i * 9, 35 + i * 6, 20 + i * 9, iron[1], 2);
    lattice(s, 10, 22, 27, 80, iron, 14, 3);
    // the shaft: the cage comes up with its light
    s.rect(13, 64, 21, 39, "#17100c");
    const up = f < 4 ? 0 : 1;
    vline(s, 23, 26, 42 + up, "#c8ccd4");
    vline(s, 24, 26, 42 + up, K);
    box(s, 15, 68 + up, 17, 33 - up, "#ffb54d");
    s.rect(16, 69 + up, 15, 7, "#fff0a8");
    s.rect(15, 68 + up, 17, 3, S.metal[0]);
    s.rect(19, 82 + up, 7, 9, "#3d5a8a");
    s.rect(20, 77 + up, 5, 5, "#e8b088");
    s.rect(19, 75 + up, 7, 3, S.gold[0]);
    s.rect(22, 75 + up, 1, 2, "#ffffff");
    s.rect(20, 91 + up, 2, 9 - up, "#33373f");
    s.rect(23, 91 + up, 2, 9 - up, "#33373f");
    for (let x = 15; x < 32; x += 4) vline(s, x, 86, 17, S.metal[2]);
    for (const y of [86, 94, 102]) hline(s, 13, y, 21, S.metal[1]);
    // the platform under the wheels, the wheels
    box(s, 6, 30, 36, 4, iron[0]);
    hline(s, 7, 31, 34, iron[2]);
    for (let x = 8; x < 42; x += 5) vline(s, x, 26, 4, iron[1]);
    hline(s, 7, 26, 35, iron[2]);
    line(s, 38, 10, 62, 66, "#c8ccd4");
    sheave(s, 30, 17, 14, -f / 48, S.metal);
    sheave(s, 17, 20, 9, f / 48, [S.gold[0], S.gold[1], S.gold[2]]);
    // the sign and its lamp
    box(s, 8, 53, 31, 10, S.plate[0]);
    word(s, "MINE 7", 24, 56, S.gold[0]);
    s.rect(8, 63, 31, 1, K);
    const red = f % 4 < 2;
    s.rect(22, 49, 4, 3, red ? "#ff6a4d" : "#7a2a22");
    if (red) glow(s, 24, 50.5, 7, "#ff6a4d", 0.45);
    // what came up today
    part(s, (g) => poly(g, [[6, 93], [13, 93], [13, 102], [7, 102]], S.metal[0]));
    for (const [x, y, c] of [[7, 91, "#6ff0dc"], [10, 90, "#a77bff"], [9, 92, "#8a6a4a"]]) s.rect(x, y, 3, 2, c);
  },
  // the bottom of the shaft: beams, a cage on its rope, lamplight on wet stone
  cave(s, S, f) {
    shadow(s, 5, 104, 72);
    rock(s, S, (g, at) => poly(g, [[6, 104], [4, 70], [7, 34], [14, 14], [30, 4], [54, 3], [68, 15], [75, 40], [76, 72], [74, 104]], (x, y) => at(x, y, [S.stone[1], "#453a3a", S.stone[0]])));
    // the shaft: it gets lighter towards the top, a long way up
    s.rect(18, 14, 44, 89, K);
    for (let y = 15; y < 102; y += 1) for (let x = 19; x < 61; x += 1) {
      const up = Math.max(0, 1 - (y - 15) / 46);
      const wall = noise(x >> 2, y >> 1, 8) > 0.6 ? 0.1 : 0;
      s.px(x, y, mix(x < 23 || x > 56 ? "#3a2f30" : "#1d1618", "#f2c48a", up * up * 0.62 + wall * 0.6));
    }
    // guides, rungs, the ropes, the counterweight that goes the other way
    for (const x of [22, 57]) { vline(s, x, 15, 87, S.wood[1]); vline(s, x + 1, 15, 87, S.wood[0]); }
    for (let y = 22; y < 56; y += 8) hline(s, 22, y, 36, withAlpha(S.wood[1], 0.7));
    const sway = [0, 1, 1, 0, 0, -1, -1, 0][f];
    line(s, 39, 15, 39 + sway, 50, "#e0c8a0");
    line(s, 40, 15, 40 + sway, 50, K);
    vline(s, 53, 15, 12 + f, "#a88a60");
    box(s, 51, 26 + f, 5, 9, S.metal[0]);
    hline(s, 51, 28 + f, 5, S.metal[2]);
    // the cage
    const x = 26 + sway;
    part(s, (g) => { poly(g, [[x, 57], [x + 14, 49], [x + 28, 57]], S.wood[0]); g.rect(x, 57, 28, 3, S.wood[2]); g.rect(x, 97, 28, 4, S.wood[0]); });
    s.rect(x + 1, 60, 26, 37, "#5a3c26");
    for (let y = 60; y < 97; y += 1) for (let xx = 0; xx < 26; xx += 1) { const d = Math.hypot(xx - 13, (y - 67) * 0.8); if (d < 19) s.px(x + 1 + xx, y, d < 8 ? "#ffd28a" : d < 14 ? "#e0a050" : "#a86c36"); }
    for (const dx of [0, 25]) { s.rect(x + dx - 1, 60, 4, 37, K); s.rect(x + dx, 60, 2, 37, S.wood[2]); }
    vline(s, x + 14, 60, 3, K);
    box(s, x + 11, 63, 6, 7, f % 4 === 1 ? "#ffe9b0" : "#fff6dc");
    s.rect(x + 11, 63, 6, 1, S.metal[1]);
    for (let dx = 4; dx < 25; dx += 5) vline(s, x + dx, 84, 13, S.metal[2]);
    hline(s, x + 2, 84, 24, S.metal[2]);
    hline(s, x + 2, 90, 24, S.metal[0]);
    // the frame: three beams, pegs, runes
    for (const px of [11, 62]) { box(s, px, 30, 7, 73, S.wood[0]); vline(s, px + 1, 31, 71, S.wood[2]); vline(s, px + 5, 31, 71, S.wood[1]); }
    box(s, 5, 24, 70, 8, S.wood[0]);
    hline(s, 6, 25, 68, S.wood[2]);
    hline(s, 6, 30, 68, S.wood[1]);
    for (const px of [13, 64]) s.rect(px, 26, 3, 3, S.gold[0]);
    word(s, "FOUNDRY", 40, 26, "#ffd28a");
    sheave(s, 40, 11, 9, f / 48, [S.gold[0], S.gold[1], S.gold[2]]);
    // the lever, lamps on both posts, a crate of ore
    for (const px of [14, 65]) { glow(s, px + 0.5, 47, 9, "#ffcf6b", f % 4 === (px === 14 ? 3 : 1) ? 0.42 : 0.32); box(s, px - 2, 44, 5, 7, "#ffe9a0"); s.rect(px - 2, 44, 5, 1, S.metal[1]); s.px(px, 48, "#ff9a3a"); }
    box(s, 64, 92, 11, 11, S.wood[0]);
    hline(s, 65, 93, 9, S.wood[2]);
    hline(s, 65, 98, 9, S.wood[1]);
    crystal(s, 65, 92, 4, 6, undefined, K);
    crystal(s, 70, 92, 4, 4, ["#6a4ab0", "#a77bff", "#e6d8ff"], K);
    s.rect(8, 98, 6, 5, K);
    s.rect(9, 99, 4, 3, S.metal[0]);
    line(s, 10, 98, 6, 88, S.metal[2]);
    s.rect(5, 86, 3, 3, "#e2443f");
  },
};

// ---------------------------------------------------------------- the portals

// Light that turns: two arms round (cx, cy), from its rim to its bright heart. inside(x, y) keeps it in its frame.
function whirl(s, cx, cy, r, f, n, colors, inside = () => true, strength = 1) {
  shape(s, cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) <= r && inside(x, y), (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    const wave = Math.sin(a * 2 + d * 0.34 + (f / n) * TAU) * 0.5 + 0.5;
    const k = wave * 0.62 + (1 - d / r) * 0.5 + (noise(x, y, 5) - 0.5) * 0.16;
    return withAlpha(colors[Math.max(0, Math.min(colors.length - 1, Math.floor(k * colors.length)))], strength);
  });
}
const PORTAL = {
  // an old ring among broken columns: whoever built it is long gone, the light isn't
  snow(s, S, f) {
    const old = ["#6f7b8e", "#48536a", "#a5b2c6"];
    const cy = 42;
    shadow(s, 5, 90, 72);
    // what's left of the hall round it
    for (const [x, top, w] of [[4, 30, 12], [66, 52, 11]]) {
      pillar(s, x, top + 4, w, 86 - top, old);
      for (let xx = x + 2; xx < x + w; xx += 3) vline(s, xx, top + 6, 82 - top, old[1]);
      part(s, (g) => { for (let i = 0; i < w + 2; i += 1) g.rect(x - 1 + i, top + Math.round(noise(i >> 1, 1, x) * 5), 1, 6, old[0]); });
      box(s, x - 2, 85, w + 4, 5, old[0]);
      hline(s, x - 1, 86, w + 2, old[2]);
    }
    // the light, and what it does to the air
    glow(s, 40, cy, 38, "#a77bff", 0.2 + (f % 4 === 1 ? 0.04 : 0));
    whirl(s, 40, cy, 26, f, 8, ["#2a1850", "#43237e", "#6a3fc0", "#9a6cf0", "#cdb0ff", "#f4ecff"], (x, y) => y < 72);
    // the ring, stone by stone; one fell out
    part(s, (g) => ringShape(g, 40, cy, 35, 25, (x, y) => {
      const a = ((Math.atan2(y + 0.5 - cy, x + 0.5 - 40) / TAU + 1) % 1) * 18;
      const d = Math.hypot(x + 0.5 - 40, y + 0.5 - cy);
      const which = Math.floor(a);
      if (which === 15 && d > 29) return "#00000000";
      if (a % 1 < 0.1) return old[1];
      const up = noise(which, 3, 4) * 0.3;
      return d < 26.6 ? "#b99af0" : d > 33.4 && y < cy ? old[2] : noise(x >> 1, y >> 1, which) + up > 0.92 ? old[2] : (x - 40) + (y - cy) > 16 ? mix(old[0], old[1], 0.6) : old[0];
    }));
    // signs cut into it, lit one after the other
    for (let i = 0; i < 18; i += 1) {
      if (i === 15 || i % 2) continue;
      const a = ((i + 0.55) / 18) * TAU;
      const [x, y] = [Math.floor(40 + Math.cos(a) * 30), Math.floor(cy + Math.sin(a) * 30)];
      const on = (i / 2 + 9 - f) % 4 === 0;
      const c = on ? "#f4ecff" : "#8a5fe0";
      for (const [dx, dy] of [[[0, -2], [0, -1], [0, 0], [1, 1], [-1, 1]], [[-1, -1], [0, -1], [1, -1], [0, 0], [0, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]][i % 3]) s.px(x + dx, y + dy, c);
      if (on) glow(s, x + 0.5, y + 0.5, 5, "#cdb0ff", 0.5);
    }
    // steps lead in; the lowest stones are under the snow
    for (let i = 0; i < 5; i += 1) {
      const x = 23 - i * 2;
      s.rect(x - 1, 70 + i * 4, 36 + i * 4, 5, K);
      s.rect(x, 71 + i * 4, 34 + i * 4, 3, mix("#b99af0", old[0], i / 3.4));
      hline(s, x, 71 + i * 4, 34 + i * 4, mix("#f4ecff", old[2], i / 4));
      for (let xx = x + 5 + ((i * 7) % 9); xx < x + 32 + i * 4; xx += 13) vline(s, xx, 71 + i * 4, 3, old[1]);
    }
    // snow on the ring, on the stumps, against the feet
    part(s, (g) => { for (let x = 16; x < 65; x += 1) { const top = cy - Math.sqrt(35 * 35 - (x - 40) ** 2); const deep = 2 + noise(x >> 2, 1, 6) * 3 - Math.abs(x - 40) * 0.04; if (x < 47 || x > 55) g.rect(x, Math.round(top - 2), 1, Math.max(2, Math.round(deep)), "#ffffff"); } }, null);
    for (const [x, y, w] of [[3, 29, 14], [65, 51, 13]]) part(s, (g) => { for (let i = 0; i < w; i += 1) g.rect(x + i, y + Math.round(noise(i >> 1, 1, 9) * 2), 1, 4, i % 5 === 4 ? "#dfe9f4" : "#ffffff"); });
    part(s, (g) => { poly(g, [[60, 84], [70, 80], [75, 88], [66, 93], [59, 90]], (x, y) => (x + y < 152 ? old[2] : old[0])); });
    for (const [x, w, h] of [[0, 22, 6], [57, 23, 5]]) for (let i = 0; i < w; i += 1) { const up = Math.round(Math.sin(((i + 0.5) / w) * Math.PI) * h); s.rect(x + i, 94 - up, 1, up + 1, i % 6 === 5 ? "#e2ebf5" : "#ffffff"); }
    // snowflakes that fall the wrong way
    for (let i = 0; i < 9; i += 1) { const p = (i * 0.31 + f / 8) % 1; const a = i * 2.4; const d = 36 * (1 - p); if (p < 0.92) s.px(Math.round(40 + Math.cos(a + p * 2) * d), Math.round(cy + Math.sin(a + p * 2) * d * 0.8), p > 0.6 ? "#f4ecff" : "#ffffff"); }
  },
  // the black stone has opened: a cut in nothing, and instruments that can't say what it is
  orbit(s, S, f) {
    const black = ["#14121f", "#07060c", "#332f4a"];
    shape(s, 1, 70, 79, 95, (x, y) => ((x - 40) / 38) ** 2 + ((y - 83) / 12) ** 2 <= 1, (x, y) => withAlpha("#2a1850", noise(x >> 2, y >> 1, 4) < 0.5 ? 0.42 : 0.3));
    glow(s, 40, 42, 39, "#a77bff", 0.18);
    // the cut: white in the middle, colour at its lips
    const wide = (y, k) => Math.max(0, (1 - ((y - 40) / 36) ** 2) * k + Math.sin(y * 0.36 + (f / 8) * TAU) * 1.3 + Math.sin(y * 0.9 - (f / 8) * TAU) * 0.8);
    for (const [k, c] of [[19, "#43237e"], [16, "#7a4ae0"], [12, "#ff7ac0"], [8.5, "#8affea"], [5.5, "#ffffff"]]) for (let y = 5; y < 77; y += 1) { const w = wide(y, k); if (w > 0.5) s.rect(Math.round(40 - w), y, Math.round(w * 2), 1, c); }
    for (let i = 0; i < 7; i += 1) { const p = (i / 7 + f / 8) % 1; s.px(Math.round(40 + Math.sin(i * 2.2) * 7 * (1 - p)), Math.round(66 - p * 52), "#ffffff"); }
    // two halves of the stone, smoother than anything has a right to be
    for (const side of [-1, 1]) {
      const at = (dx) => 40 + side * dx;
      part(s, (g) => poly(g, [[at(19), 8 + (side > 0 ? 8 : 0)], [at(33), 2 + (side > 0 ? 9 : 0)], [at(36), 88], [at(21), 90], [at(22), 58], [at(27), 38], [at(22), 22]], (x, y) => { const d = (x - 40) * side; return side < 0 ? (d > 31.5 ? black[2] : d < 24 && y > 20 && y < 60 ? "#241a44" : black[0]) : d > 32 ? black[1] : black[0]; }), "#4a4470");
      for (let y = 14; y < 88; y += 1) if ((y * 7 + side) % 23 < 9) s.px(Math.round(at(31 + (y / 88) * 2)), y, side < 0 ? "#6a5f9e" : "#241f38");
      // the cut shines on its inner edge
      for (const [x0, y0, x1, y1] of [[22, 23, 27, 38], [27, 38, 22, 58], [22, 58, 21, 88]]) line(s, at(x0), y0, at(x1), y1, y1 > 60 ? "#6a3fc0" : "#c49af0");
    }
    // splinters that stay where they broke off
    for (const [x, y, w, h, i] of [[31, 8, 4, 6, 0], [48, 4, 5, 4, 1], [44, 70, 3, 5, 2], [33, 74, 5, 4, 3], [53, 26, 3, 3, 4]]) { const up = Math.round(Math.sin((f / 8) * TAU + i * 1.7)); part(s, (g) => poly(g, [[x, y + up + 1], [x + w - 1, y + up], [x + w, y + up + h - 2], [x + 1, y + up + h]], (px) => (px <= x ? "#6a5f9e" : black[0])), "#4a4470"); }
    // the sill: what broke off, melted together again
    part(s, (g) => poly(g, [[19, 67], [25, 63], [33, 66], [47, 66], [54, 62], [61, 67], [60, 73], [20, 73]], (x, y) => (y > 69 ? black[1] : (x + y) % 9 < 2 ? black[2] : black[0])), "#4a4470");
    for (let x = 26; x < 54; x += 1) if (x < 34 || x > 46 || (x + f) % 4) s.px(x, x > 32 && x < 48 ? 66 : 65, x > 35 && x < 45 ? "#ffffff" : "#c49af0");
    // the floor before it: plates, a line one shouldn't cross
    poly(s, [[24, 72], [56, 72], [60, 94], [20, 94]], (x, y) => (y % 7 === 2 || (x + (y > 80 ? 5 : 0)) % 11 === 0 ? "#8e94a5" : "#c3c8d4"));
    for (let x = 20; x < 61; x += 1) for (let y = 91; y < 94; y += 1) if (x > 20 - (y - 94) * 0.18) s.px(x, y, (x + y) % 6 < 3 ? "#f08a3c" : "#2b2b30");
    // instruments, a lamp that warns
    for (const [x, flip] of [[4, 0], [68, 1]]) {
      line(s, x + 4, 78, x, 92, K, 2);
      line(s, x + 4, 78, x + 8, 92, K, 2);
      box(s, x, 70, 9, 9, S.stone[0]);
      hline(s, x + 1, 71, 7, "#ffffff");
      s.rect(x + 1, 73, 7, 4, "#12243a");
      for (let i = 0; i < 7; i += 1) s.px(x + 1 + i, 74 + ((i * 3 + f * (flip ? 5 : 3)) % 3), flip ? "#ff8ad8" : "#6ff0dc");
      sag(x + 4, 91, flip ? 60 : 20, 90, 3, (xx, y) => s.px(xx, y, "#f08a3c"));
    }
    const on = f % 4 < 2;
    vline(s, 74, 60, 10, K);
    s.rect(73, 57, 3, 3, on ? "#ffbe8a" : "#b05a1c");
    if (on) glow(s, 74.5, 58.5, 6, "#f08a3c", 0.6);
  },
  // two doors in the middle of nowhere, each standing open on somewhere
  rift(s, S, f, to) {
    const home = to === "orbit" ? DOOR.orbit : DOOR.snow;
    const bob = [0, 0, 1, 1, 2, 1, 1, 0][f];
    // the pool it stands in
    for (const [k, c] of [[1, "#43237e"], [0.84, "#6a3fc0"], [0.62, home.light]]) shape(s, 0, 66, 80, 95, (x, y) => ((x - 40) / (39 * k)) ** 2 + ((y - 81) / (13.5 * k)) ** 2 <= 1, withAlpha(c, 0.3));
    for (let i = 0; i < 40; i += 1) { const a = (i / 40) * TAU; if ((i + f) % 5 < 2) s.px(Math.round(40 + Math.cos(a) * 37), Math.round(81 + Math.sin(a) * 12.5), "#c8fff4"); }
    glow(s, 40, 38, 38, home.light, 0.16);
    home.paint(s, S, f);
    // steps of glass that hang before the sill
    for (const [i, [x, y, w]] of [[22, 72, 36], [18, 79, 44], [14, 87, 52]].entries()) {
      const up = i === 1 ? bob >> 1 : 0;
      s.rect(x, y + 4 + up, w, 2, withAlpha("#2a1850", 0.5));
      box(s, x, y + up, w, 5, mix(home.light, "#b9a4ea", 0.35 + i * 0.2));
      hline(s, x + 1, y + 1 + up, w - 2, "#ffffff");
      hline(s, x + 1, y + 3 + up, w - 2, mix(home.light, "#7f68bd", 0.6));
    }
    // two stones hold it in its place
    for (const [x, tones] of [[5, ["#c4488c", "#ff7ac0", "#ffd0ea"]], [65, ["#2fa894", "#8affea", "#ffffff"]]]) {
      s.rect(x, 88, 11, 2, withAlpha("#2a1850", 0.6));
      const y = 86 - bob;
      part(s, (g) => poly(g, [[x + 5, y - 20], [x + 11, y - 9], [x + 5, y], [x, y - 9]], (px, py) => (px < x + 3 ? tones[2] : px < x + 7 ? tones[1] : tones[0])));
    }
  },
};
const DOOR = {
  // home, more or less: a wooden door, a lamp, the mountain in the morning
  snow: {
    light: "#bfe4ff",
    paint(s, S, f) {
      const wood = ["#8a5a34", "#5c3a20", "#b98050"];
      box(s, 14, 4, 52, 68, wood[0]);
      s.rect(14, 4, 52, 1, wood[2]);
      vline(s, 14, 4, 68, wood[2]);
      vline(s, 65, 4, 68, wood[1]);
      s.rect(20, 10, 40, 62, K);
      for (let y = 11; y < 72; y += 1) hline(s, 21, y, 38, y < 22 ? "#6fb0e4" : y < 32 ? "#9ccff0" : "#cbe8fa");
      oval(s, 50, 19, 4, 4, "#fff4c0");
      glow(s, 50, 19, 8, "#fff4c0", 0.5);
      for (let x = 21; x < 59; x += 1) {
        const peaks = [[33, 21, 1.05], [49, 30, 0.8], [23, 34, 0.7]];
        for (const [px, top, slope] of [...peaks].reverse()) {
          const y0 = Math.round(top + Math.abs(x - px) * slope + (noise(x >> 1, px, 2) - 0.5) * 2);
          for (let y = y0; y < 56; y += 1) s.px(x, y, y < y0 + 9 - Math.abs(x - px) * 0.3 + (x % 3) ? (x < px ? "#ffffff" : "#cfe0f2") : x < px ? "#8fa8cc" : "#64809f");
        }
        const hill = Math.round(53 - Math.sin((x - 18) * 0.11) * 4);
        for (let y = hill; y < 72; y += 1) s.px(x, y, y < hill + 1 ? "#ffffff" : y > 65 ? "#dce8f4" : "#eef5fb");
      }
      // firs, a hut with its light on, the path to the sill
      for (const [x, y, h] of [[25, 58, 14], [30, 55, 9], [55, 60, 15]]) { for (let i = 0; i < h; i += 1) { const w = Math.floor((i % 5) * 0.8 + i / 5); for (let dx = -w; dx <= w; dx += 1) if (x + dx > 20 && x + dx < 59) s.px(x + dx, y - h + i, i % 5 === 0 || dx === -w ? "#f4fafe" : dx > 0 ? "#2c5a4c" : "#3f7a62"); } s.rect(x, y, 1, 2, "#5c3a20"); }
      s.rect(42, 50, 9, 6, "#7d5130");
      part(s, (g) => poly(g, [[40, 51], [46, 45], [53, 51]], "#ffffff"), "#8fa8cc");
      s.rect(45, 52, 3, 3, "#ffd36a");
      for (let y = 57; y < 72; y += 1) { const c = 46 - (y - 57) * 0.4 + Math.sin(y * 0.4); const w = 1 + (y - 57) * 0.42; s.rect(Math.round(c - w), y, Math.round(w * 2), 1, "#c4d6ea"); }
      // the door itself, wide open
      part(s, (g) => poly(g, [[59, 11], [72, 15], [72, 78], [59, 72]], (x, y) => ((x - 59) % 4 === 3 ? "#7a2c22" : y < 14 + (x - 59) * 0.3 ? "#d0624c" : "#b5402f")));
      for (const y of [24, 58]) line(s, 60, y, 70, y + 3, "#33373f", 2);
      s.rect(68, 45, 2, 3, "#ffd76a");
      // a lamp and snow on the lintel, flakes that come through
      part(s, (g) => { for (let x = 11; x < 69; x += 1) g.rect(x, 1 + Math.round(noise(x >> 2, 4, 4) * 2), 1, 5, x % 7 === 6 ? "#dfe9f4" : "#ffffff"); });
      for (let i = 0; i < 12; i += 1) { const p = (i * 0.29 + f / 8) % 1; const x = 40 + Math.sin(i * 1.9) * (8 + p * 24); s.rect(Math.round(x), Math.round(22 + ((i * 17) % 30) + p * 26), i % 3 ? 1 : 2, 1, "#ffffff"); }
      for (const [x, w] of [[21, 9], [49, 10]]) for (let i = 0; i < w; i += 1) { const h = Math.round(Math.sin(((i + 0.5) / w) * Math.PI) * 4); s.rect(x + i, 72 - h, 1, h, "#ffffff"); }
    },
  },
  // the moon: a hatch, very black sky, and the Earth
  orbit: {
    light: "#8fe3ff",
    paint(s, S, f) {
      const inside = (x, y, r = 0) => { const [dx, dy] = [Math.max(0, Math.abs(x - 40) - (12 - r)), Math.max(0, Math.abs(y - 39) - (24 - r))]; return dx * dx + dy * dy <= 64; };
      part(s, (g) => shape(g, 12, 1, 68, 76, (x, y) => { const [dx, dy] = [Math.max(0, Math.abs(x - 40) - 15), Math.max(0, Math.abs(y - 39) - 25)]; return dx * dx + dy * dy <= 144; }, (x, y) => (x + y < 52 ? "#ffffff" : x + y > 104 ? "#aab0c2" : "#dfe3ec")));
      part(s, (g) => shape(g, 18, 5, 62, 74, (x, y) => inside(x, y, -2), "#8e94a5"));
      for (let i = 0; i < 10; i += 1) { const [x, y] = [[17, 24], [17, 40], [17, 56], [62, 24], [62, 40], [62, 56], [30, 4], [48, 4], [24, 8], [55, 8]][i]; s.rect(x, y, 2, 2, "#666c7d"); s.px(x, y, "#ffffff"); }
      for (let y = 7; y < 72; y += 1) for (let x = 20; x < 60; x += 1) if (inside(x + 0.5, y + 0.5)) s.px(x, y, noise(x, y, 77) > 0.955 ? ((x * 3 + y + f) % 5 === 0 ? "#ffffff" : "#8d93b8") : y < 30 ? "#07060f" : "#100d22");
      // Earth over the edge
      const view = gridSurface(s.w, s.h);
      const EARTH = [["#0f2a5a", "#1f55a0", "#3d8ad6", "#6fb8f0", "#c8ecff"], ["#1c4a30", "#2f7a48", "#55a85a", "#8fd07a", "#d8f4c0"]];
      const water = gridSurface(s.w, s.h);
      const land = gridSurface(s.w, s.h);
      sphere(water, 42, 27, 13, EARTH[0]);
      sphere(land, 42, 27, 13, EARTH[1]);
      glow(s, 42, 27, 16, "#8fe3ff", 0.35);
      for (let y = 12; y < 42; y += 1) for (let x = 27; x < 58; x += 1) {
        if (!water.get(x, y)) continue;
        const u = x + f * 0.5;
        const n = noise(Math.floor(u / 4), y >> 2, 31) * 0.6 + noise(Math.floor(u / 2), y >> 1, 32) * 0.4;
        view.px(x, y, noise(Math.floor(u / 5), y >> 1, 40) > 0.76 ? "#ffffff" : n > 0.56 ? land.get(x, y) : water.get(x, y));
      }
      blit(s, view);
      // the ground there: craters, tracks, a small flag
      for (let x = 20; x < 60; x += 1) { const top = Math.round(48 + Math.sin(x * 0.19) * 2.2 + Math.sin(x * 0.07) * 2); for (let y = top; y < 72; y += 1) if (inside(x + 0.5, y + 0.5)) s.px(x, y, y === top ? "#f0f2f8" : noise(x >> 2, y >> 1, 5) > 0.62 ? "#b4b9c8" : y > 60 ? "#a2a8ba" : "#8f95a9"); }
      for (const [x, y, rx, ry] of [[29, 57, 4, 1.8], [50, 55, 3, 1.4], [47, 64, 5, 2]]) { oval(s, x, y, rx, ry, "#6a7084"); oval(s, x + 0.6, y + 0.6, rx - 1, ry - 0.6, "#7c8297"); }
      for (let i = 0; i < 6; i += 1) s.rect(36 + (i % 2) * 3 - (i >> 1), 52 + i * 3, 2, 1, "#6a7084");
      vline(s, 54, 41, 10, "#f4f6fb");
      s.rect(48, 41, 6, 4, "#f08a3c");
      s.rect(48, 43, 6, 1, "#ffffff");
      // lights round the hatch, a ring of orange
      for (let i = 0; i < 18; i += 1) { const a = (i / 18) * TAU; const [x, y] = [Math.round(40 + Math.sign(Math.cos(a)) * Math.min(24, Math.abs(Math.cos(a)) * 32)), Math.round(39 + Math.sign(Math.sin(a)) * Math.min(35, Math.abs(Math.sin(a)) * 42))]; s.rect(x - 1, y - 1, 2, 2, (i + f) % 6 === 0 ? "#ffffff" : "#f08a3c"); }
      box(s, 63, 30, 7, 13, "#c3c8d4");
      s.rect(64, 31, 5, 4, "#12243a");
      s.rect(65, 32, 3, 1, "#6ff0dc");
      s.rect(65, 37, 3, 3, f % 4 < 2 ? "#4ade80" : "#2a8a4c");
    },
  },
};

// ---------------------------------------------------------------- where the monument grows

const MONUMENT = {
  sign(s, S, f, up = false) {
    const [cyan, pink, sun] = ["#6ff0dc", "#ff5fa2", "#ffb02e"];
    shadow(s, 6, 37, 37);
    // a barrier on two feet
    for (const x of [8, 36]) { poly(s, [[x - 3, 38], [x + 1, 24], [x + 4, 24], [x + 7, 38]], K); poly(s, [[x - 1, 37], [x + 2, 25], [x + 5, 37]], S.metal[0]); s.rect(x, 34, 4, 3, K); }
    box(s, 6, 29, 36, 6, "#ffcf4d");
    for (let x = 6; x < 42; x += 1) for (let y = 29; y < 35; y += 1) if ((x + y) % 8 < 4) s.px(x, y, "#2b2548");
    // a screen with the plan of it: drawn in light, one piece more in every picture
    for (let i = 2; i > 0; i -= 1) s.rect(3 - i, 4 - i, 42 + i * 2, 23 + i * 2, withAlpha(cyan, 0.1));
    box(s, 3, 4, 42, 23, "#120f24", "#4a4470");
    for (let x = 6; x < 44; x += 5) for (let y = 7; y < 26; y += 5) s.px(x, y, "#2c2749");
    const robot = [[10, 22, 9, 2], [12, 16, 5, 5], [10, 11, 9, 4], [12, 7, 5, 3]];
    robot.forEach(([x, y, w, h], i) => { const c = up || i <= f % 5 ? cyan : "#2f6a6a"; hline(s, x, y, w, c); hline(s, x, y + h - 1, w, c); vline(s, x, y, h, c); vline(s, x + w - 1, y, h, c); });
    s.px(14, 5, f === 3 ? "#ffffff" : pink);
    text(s, up ? "IT'S" : "BUILD", 24, 7, "#ffffff", small);
    text(s, up ? "UP!" : "HERE", 24, 14, pink, small);
    for (let i = 0; i < 5; i += 1) s.rect(24 + i * 4, 22, 3, 2, up || i <= f ? sun : "#3d3568");
    // two lamps that blink in turn
    for (const [x, on] of [[5, f % 2 === 0], [40, f % 2 === 1]]) { box(s, x, 0, 4, 4, on ? "#ffd890" : "#8a4a1c"); if (on) glow(s, x + 2, 2, 5, sun, 0.6); }
  },
  pile(s, S, f) {
    const cyan = "#6ff0dc";
    const bright = ["#7d74b0", "#544b86", "#b0a8dc"];
    shadow(s, 3, 45, 59);
    // a pallet, blocks of pale stone on it
    box(s, 4, 41, 34, 4, "#6b4a30");
    for (const x of [6, 19, 32]) s.rect(x, 43, 5, 2, "#46301e");
    for (const [x, y] of [[5, 31], [16, 31], [27, 31], [10, 21], [21, 21]]) {
      box(s, x, y, 10, 9, "#c9c3e6");
      hline(s, x, y, 10, "#f4f2ff");
      vline(s, x, y, 9, "#f4f2ff");
      vline(s, x + 9, y + 1, 8, "#8f88bd");
      hline(s, x, y + 8, 10, "#8f88bd");
      s.rect(x + 4, y + 3, 2, 2, "#a39cd0");
    }
    // a head of gold that waits for its body, under a strap
    part(s, (g) => sphere(g, 21, 15, 6, ["#7a4a14", "#b5761f", "#e0a83a", "#ffd76a", "#fff4c0"]));
    s.rect(17, 14, 8, 4, "#17132b");
    s.px(19, 15, cyan);
    s.px(22, 15, cyan);
    vline(s, 21, 5, 4, K);
    s.rect(20, 4, 3, 2, f === 0 ? "#ffffff" : "#ff5fa2");
    // girders, laid across each other
    for (const [x, y, w] of [[39, 38, 22], [41, 30, 20]]) {
      box(s, x, y, w, 7, bright[1]);
      s.rect(x, y, w, 2, bright[2]);
      s.rect(x, y + 5, w, 2, bright[0]);
      for (let i = x + 3; i < x + w - 1; i += 5) s.rect(i, y + 3, 2, 1, "#17132b");
      s.rect(x + w - 3, y + 2, 3, 3, "#ff5fa2");
    }
    // a drum of cable, light running through it
    part(s, (g) => oval(g, 50, 21, 8, 8, ["#ff5fa2", "#a8326a", "#ffb0d2"]));
    ringShape(s, 50, 21, 6.4, 3, (x, y) => (Math.floor(Math.hypot(x - 50, y - 21) * 1.4) % 2 ? "#17132b" : "#2f8f8a"));
    const a = (f / 4) * TAU;
    s.rect(Math.round(50 + Math.cos(a) * 4.6) - 1, Math.round(21 + Math.sin(a) * 4.6) - 1, 2, 2, "#ffffff");
    oval(s, 50, 21, 2, 2, K);
    // a lamp on the corner
    box(s, 38, 27, 4, 5, f % 2 ? "#8a4a1c" : "#ffd890");
    if (f % 2 === 0) glow(s, 40, 29, 6, "#ffb02e", 0.5);
  },
};

const PASSAGES = {
  roadsign: { meadow: { frames: 4, rate: 1, paint: ROADSIGN.meadow }, neon: { frames: 4, paint: ROADSIGN.neon }, rust: { frames: 4, rate: 2, paint: ROADSIGN.rust }, sand: { frames: 4, paint: ROADSIGN.sand } },
  trailhead: { meadow: { frames: 4, rate: 2, paint: TRAILHEAD.meadow }, snow: { frames: 8, paint: TRAILHEAD.snow } },
  pier: { meadow: { frames: 4, paint: PIER.meadow }, harbor: { frames: 4, rate: 2, paint: PIER.harbor }, sand: { frames: 4, rate: 1, paint: PIER.sand } },
  station: { neon: { frames: 4, rate: 2, paint: STATION.neon }, rust: { frames: 8, paint: STATION.rust } },
  launch: { neon: { frames: 8, paint: pad }, orbit: { frames: 8, paint: lander } },
  cavemouth: { snow: { frames: 8, paint: CAVEMOUTH.snow }, cave: { frames: 8, paint: CAVEMOUTH.cave } },
  minelift: { rust: { frames: 8, paint: MINELIFT.rust }, cave: { frames: 8, paint: MINELIFT.cave } },
  portal: { snow: { frames: 8, paint: PORTAL.snow }, orbit: { frames: 8, paint: PORTAL.orbit }, rift: { frames: 8, paint: PORTAL.rift } },
  worksign: { neon: { frames: 4, rate: 2, paint: MONUMENT.sign } },
  materials: { neon: { frames: 4, rate: 2, paint: MONUMENT.pile } },
};
export const PASSAGE_KINDS = Object.keys(PASSAGES);
/** Whether a place has a way of this kind (or the monument's things) at all. */
export const hasPassage = (kind, place) => place in (PASSAGES[kind] ?? {});

/**
 * One of them, as city-things.js wants its things: { look, frames, rate, paint(s, S, f) }. extra: { to } where the way leads,
 * for the places with two of a kind; { finished } for the sign beside a monument that stands. A place that has none gets another place's.
 */
export function passage(kind, S, extra = {}) {
  const there = PASSAGES[kind];
  const from = there[S.name] ? S : skinOf(Object.keys(there)[0]);
  const ways = routesFrom(from.name).filter((way) => THING_OF_ROUTE[way.route.kind] === kind).map((way) => way.to);
  const to = ways.includes(extra.to) ? extra.to : ways[0];
  const { frames, rate, paint } = there[from.name];
  if (kind === "worksign" && extra.finished) return { look: "up", frames, rate, paint: (s, _, f) => paint(s, from, f, true) };
  return { look: `${from === S ? "" : from.name}${ways.length > 1 ? to : ""}`, frames, rate, paint: (s, _, f) => paint(s, from, f, to) };
}
// The part of each that shows best in a 32 × 32 picture.
export const PASSAGE_VIEWS = {
  roadsign: { at: [8, 6], rust: [3, 14], sand: [8, 4] }, trailhead: { at: [0, 14], snow: [16, 6] }, pier: { at: [6, 18], harbor: [6, 20], sand: [6, 18] },
  station: { at: [33, 33], rust: [40, 10] }, launch: { at: [54, 18], orbit: [44, 40] }, cavemouth: { at: [32, 20], cave: [32, 14] }, minelift: { at: [8, 62], cave: [24, 48] },
  portal: { at: [24, 22], orbit: [24, 22], rift: [24, 14] }, worksign: { at: [-6, 3] }, materials: { at: [6, 6] },
};
