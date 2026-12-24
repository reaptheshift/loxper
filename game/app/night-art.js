// Loxper city: what is only there at night. Strings of lanterns over the markets, campfires at the camps, the northern light
// over the snow, the beam of the lighthouse, plankton along the shore, holograms in the night city, meteors on the moon,
// will-o'-wisps among the graves, stars in the floor of the other side. Pure: no DOM; the same seed gives the same night.
//
//   const night = createNight(world, { still })
//   night.drawables(near, t, time)     what's there now: near(box) says whether a box is in the picture, time is world.time
//   night.standing()                   the boxes of what stands on the ground, for tests
//
// Nothing here blocks a way: most of it is light or hangs in the air. What stands on the ground (a campfire, a lantern in
// the snow) is put on open ground, away from streets, paths, doors and everything solid, and one can walk through it.
//
// Each place has its list in PLACES. Something is an item: { box, from, to, show(t, near) } → drawables; it comes and goes
// with the dark, in quarters.

import { SURFACE, TILE } from "./city-kit.js";
import { mix, withAlpha } from "./world-art.js";
import { BAYER, P, ball, block, blit, groundShadow, hash8, picture, ramp, stroke } from "./pixel-kit.js";
import { alight, answer, halo, hasPools, onGround, shineAt } from "./city-lights.js";
import { LANTERN } from "./night-dress.js";
import { flame, smoke } from "./sight-art.js";

const S = SURFACE;
const TAU = Math.PI * 2;
const NOON = 12;
const RATE = 4; // pictures in a second, as for everything else in the city
const frameOf = (t, frames, rate = RATE) => Math.floor(Math.max(0, t) * rate) % frames;
const quarter = (k) => Math.max(0, Math.min(4, Math.round(k * 4))) / 4;

// ---------------------------------------------------------------- two kinds of drawables

const nothing = () => {};
/** Only light: nothing to see of it by itself. paint: what shines, on a grid. */
const shine = (key, x, y, w, h, paint, { layer = 1, sortY = y + h, pools } = {}) => ({ key: `night:none:${w}x${h}`, x, y, w, h, sortY, layer, paint: nothing, glow: { key: `night:${key}`, paint }, ...(pools && { light: pools }) });
/** Something one can see, that shines: its painter says where its lights are, as every other picture's (city-lights.js). */
const thing = (key, x, y, w, h, paint, { layer = 1, sortY = y + h - 2, look } = {}) => alight({
  key: `night:${key}`, x, y, w, h, sortY, layer,
  paint: (s) => { const g = answer(picture(w, h)); paint(g); blit(s, g.data, w, h, 0, 0); },
}, { look });
// Light in the air is laid down in pixels too: a few steps, dithered into each other.
const veil = (s, x, y, color, amount, steps = 6) => {
  const k = Math.floor(amount * steps * 2 + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / (steps * 2);
  if (k <= 0) return;
  const i = y * s.w + x;
  // straight into the grid where nothing is yet: a curtain of light has twenty thousand of these
  if (s.data && x >= 0 && y >= 0 && x < s.w && y < s.h && !s.data[i]) s.data[i] = ((P(color) & 0xffffff) | (Math.round(k * 255) << 24)) >>> 0;
  else s.px(x, y, withAlpha(color, k));
};

// ---------------------------------------------------------------- the pictures

const STRINGS = { // what hangs over a market, and in which colours
  meadow: ["paper", "#ffd873", "#ff8a5c", "#ffd873", "#8fe3a8"],
  sand: ["glass", "#ffc25a", "#6fd6c8", "#ff8a5c", "#c48aff"],
  snow: ["star", "#ffd873", "#fff1c8", "#ff8a7a"],
  neon: ["round", "#ff5f7a", "#ffcf4d", "#ff5fa2", "#6ff0dc"],
  rust: ["bulb", "#ffb54d", "#ffcf8a"],
  harbor: ["glass", "#6fe0d0", "#ffe07a", "#8fc4ff"],
  orbit: ["bulb", "#9fe8ff", "#ffffff"],
  cave: ["glass", "#8affc8", "#ffcf6b"],
  rift: ["moon", "#ff9ad0", "#8affea", "#ffe98a"],
};
const BULB = {
  paper(l, x, y, c) { ball(l, x, y + 4, 2.6, 3, ramp(c, 0.2, 0.4)); l.rect(x - 1, y + 1, 2, 1, "#7a4a2a"); },
  round(l, x, y, c) { ball(l, x, y + 5, 3.6, 3.4, ramp(c, 0.22, 0.4)); l.rect(x - 2, y + 1, 4, 1, "#ffcf4d"); l.rect(x - 2, y + 8, 4, 1, "#ffcf4d"); l.rect(x - 1, y + 9, 1, 3, "#ffcf4d"); },
  glass(l, x, y, c) { ball(l, x, y + 4, 2.4, 2.4, ramp(c, 0.24, 0.5)); l.rect(x - 1, y + 1, 2, 1, "#8a6a3a"); },
  bulb(l, x, y, c) { l.rect(x - 1, y + 1, 2, 1, "#4a4f5a"); l.rect(x - 1, y + 2, 2, 3, c); },
  star(l, x, y, c) { l.rect(x - 1, y + 1, 2, 7, c); l.rect(x - 3, y + 3, 6, 2, c); l.rect(x - 2, y + 2, 4, 4, mix(c, "#ffffff", 0.3)); },
  moon(l, x, y, c) { ball(l, x, y + 4, 3, 3, ramp(c, 0.2, 0.4)); },
};
// A cord from a to b with lanterns on it; it hangs through, and moves a little in the wind.
function cord(place, a, b, n, t) {
  const [kind, ...colors] = STRINGS[place];
  if (b.x < a.x) [a, b] = [b, a];
  const [w, dy] = [b.x - a.x, b.y - a.y];
  const sag = Math.round(5 + w * 0.07);
  const f = frameOf(t + n * 0.7, 4, 1.2);
  const top = Math.min(a.y, b.y);
  const h = Math.abs(dy) + sag + 18;
  const step = kind === "round" ? 15 : 11;
  const sway = [0, 1, 0, -1][f];
  return thing(`cord:${place}:${w}:${dy}:${n % 3}:${f}`, a.x - 8, top - 2, w + 16, h, (g) => {
    const at = (x) => 2 + (dy > 0 ? 0 : -dy) + (dy * x) / w + sag * 4 * (x / w) * (1 - x / w);
    for (let x = 0; x <= w; x += 1) g.px(8 + x, Math.round(at(x)), "#2a2030");
    const count = Math.max(2, Math.floor((w - 8) / step));
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) * w) / count;
      const c = colors[(i + n) % colors.length];
      const [bx, by] = [Math.round(8 + x + (i & 1 ? sway : 0)), Math.round(at(x))];
      g.part((l) => BULB[kind](l, bx, by, c));
      halo(g, bx, by + 4, kind === "bulb" ? 6 : 8, c, 0.26);
    }
  }, { layer: 1.8, sortY: Math.max(a.y, b.y) + 40, look: { pools: [{ x: 8 + w / 2, y: Math.abs(dy) / 2 + sag + 40, r: Math.max(28, Math.min(64, Math.round(w / 8) * 4)), color: colors[n % colors.length], power: place === "rift" ? 0.2 : 0.42 }] } });
}

const FIRE = "#ff9a1a";
// A fire in a ring of stones with something to sit on. look: a pot over it, fish on sticks, or just the fire.
function campfire(place, look, x, y, t, n) {
  const f = frameOf(t + n * 0.3, 4);
  const stone = ramp({ sand: "#b08a5a", snow: "#9aa8b8", cave: "#6a5a74", rust: "#7a6a60" }[place] ?? "#8b8c86");
  const wood = ramp(place === "sand" ? "#a87c50" : "#7d5230");
  return [
    thing(`fire:${place}:${look}:${f}`, x - 24, y - 28, 48, 32, (g) => {
      groundShadow(g, 24, 25, 13, 4, 0.34);
      for (const [sx, sy, d] of [[5, 24, 1], [43, 24, -1]]) g.part((l) => { block(l, sx - 5, sy - 3, 10, 6, 2, wood); l.rect(sx - 5 * d - (d < 0 ? 1 : 0), sy - 1, 1, 4, "#d9b98a"); });
      g.part((l) => { for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU + 0.2; ball(l, 24 + Math.cos(a) * 9, 25 + Math.sin(a) * 3.6, 2, 1.7, stone); } });
      g.part((l) => { stroke(l, 18, 25, 30, 21, wood[0], 2); stroke(l, 18, 21, 30, 25, wood[1], 2); });
      flame(g, 24, 23, f, 1.7);
      flame(g, 20, 24, f + 2, 0.8, false);
      flame(g, 28, 24, f + 1, 0.9, false);
      if (look === 1) { for (const d of [-1, 1]) stroke(g, 24 + d * 9, 26, 24, 4, "#3a2a22"); g.rect(24, 4, 1, 4, "#3a2a22"); g.part((l) => { l.rect(20, 8, 9, 5, "#3a3f4a"); l.rect(20, 8, 9, 1, "#8b9698"); l.rect(21, 13, 7, 1, "#2a2e38"); }); }
      if (look === 2) for (const d of [-1, 1]) { stroke(g, 24 + d * 12, 25, 24 + d * 7, 12, "#6b4a2a"); g.part((l) => { ball(l, 24 + d * 7, 13, 1.8, 3, ramp("#c8a890")); }); }
      halo(g, 24, 17, 13, FIRE, 0.2);
      shineAt(g, 14, 20, 20, 9, FIRE, { k: 0.55, power: 0 });
    }, { sortY: y, look: { pools: [{ x: 24, y: 24, r: 76, color: "#ff9a4a", power: [0.86, 0.78, 0.9, 0.8][f] }] } }),
    sparks(`${n % 3}`, x, y - 16, t + n, "#ffb54d"),
  ];
}
// Sparks that rise from a fire.
const sparks = (n, x, y, t, color) => {
  const f = frameOf(t, 10, 7);
  return shine(`sparks:${color}:${n}:${f}`, x - 12, y - 34, 24, 36, (s) => {
    for (let i = 0; i < 5; i += 1) {
      const age = ((i * 2 + f) % 10) / 10;
      const sx = 12 + Math.sin(age * 5 + i * 2 + Number(n)) * (2 + age * 6);
      s.px(sx, 34 - age * 32, withAlpha(age < 0.4 ? "#fff1a8" : color, age < 0.7 ? 1 : 0.5));
    }
  }, { layer: 1.8 });
};
// A fire in a barrel that stands there anyway.
function barrelFire(prop, t, n) {
  const f = frameOf(t + n * 0.3, 4);
  return [
    thing(`barrel:${f}`, prop.x - 4, prop.y - 18, 24, 26, (g) => {
      g.rect(8, 21, 8, 1, "#fff1a8");
      flame(g, 12, 21, f, 1.4);
      flame(g, 9, 21, f + 2, 0.7, false);
      halo(g, 12, 15, 11, FIRE, 0.32);
    }, { sortY: prop.y + 15.5, look: { pools: [{ x: 12, y: 34, r: 52, color: "#ff9a4a", power: [0.7, 0.62, 0.74, 0.64][f] }] } }),
    sparks(`${n % 3}`, prop.x + 8, prop.y - 6, t + n, "#ffb54d"),
  ];
}

// The small lights along a path: in every place somebody else puts them out, and something else.
const BESIDE = {
  meadow: { w: 10, h: 12, r: 24, paint(g) { g.part((l) => { l.rect(3, 4, 5, 6, "#ffd873"); l.rect(3, 4, 5, 2, "#ffeeb8"); l.rect(3, 3, 5, 1, "#8b9698"); l.rect(5, 7, 1, 3, "#ffffff"); }); halo(g, 5.5, 7, 6, "#ffd873", 0.3); } }, // a candle in a jar
  sand: { w: 10, h: 12, r: 24, paint(g) { g.part((l) => { l.rect(2, 4, 6, 7, "#e8b45a"); l.rect(3, 6, 4, 5, "#ffe0a0"); l.rect(2, 3, 2, 1, "#e8b45a"); l.rect(6, 3, 2, 1, "#e8b45a"); l.rect(4, 6, 2, 2, "#ffffff"); }); halo(g, 5, 7, 6, "#ffc25a", 0.3); } }, // a paper bag with sand and a candle in it
  snow: { w: 16, h: 14, r: 28, paint(g) { // snowballs piled up around a candle
    groundShadow(g, 8, 12, 7, 2, 0.16);
    g.part((l) => { for (const [x, y] of [[3, 11], [6, 12], [10, 12], [13, 11], [5, 8], [8, 9], [11, 8], [8, 5]]) ball(l, x, y, 2, 1.9, ["#b9cbe0", "#e4ecf6", "#ffffff"]); }, { outline: "#6a7ea8" });
    for (const [x, y] of [[4, 10], [6, 10], [8, 11], [10, 10], [12, 10], [6, 7], [8, 7], [10, 7]]) g.px(x, y, "#ffcf6b");
    for (const [x, y] of [[7, 9], [9, 9], [8, 10]]) g.px(x, y, "#fff1c8");
    halo(g, 8, 9, 8, "#ffcf6b", 0.34);
  } },
  harbor: { w: 10, h: 14, r: 26, paint(g) { g.part((l) => { l.rect(3, 5, 5, 6, "#ffe07a"); l.rect(2, 11, 7, 2, "#2f5f7a"); l.rect(3, 3, 5, 2, "#2f5f7a"); l.rect(5, 6, 1, 4, "#ffffff"); }); g.rect(4, 1, 3, 1, "#8b9698"); halo(g, 5.5, 8, 6, "#ffe07a", 0.3); } }, // a storm lantern
  rust: { w: 10, h: 14, r: 22, blinks: 3, paint(g, on) { g.part((l) => { l.rect(3, 4, 5, 5, on ? "#ff6a4a" : "#7a3428"); l.rect(2, 9, 7, 3, "#d9a23a"); l.rect(2, 10, 2, 2, "#2a2620"); l.rect(6, 10, 2, 2, "#2a2620"); }); if (on) { g.rect(5, 5, 2, 2, "#ffd0b8"); halo(g, 5.5, 6, 6, "#ff6a4a", 0.36); } } }, // the pit's edge: mind where you step
  orbit: { w: 12, h: 8, r: 20, blinks: 4, paint(g, on) { g.part((l) => { l.rect(2, 3, 8, 3, "#8a90a4"); l.rect(3, 2, 6, 1, "#c4cada"); }); if (on) { g.rect(4, 2, 4, 2, "#ffffff"); g.rect(3, 3, 6, 1, "#8fe3ff"); halo(g, 6, 3.5, 6, "#8fe3ff", 0.44); } else g.rect(4, 3, 4, 1, "#3f6a8a"); } }, // a row of beacons, one after another
  cave: { w: 12, h: 12, r: 24, paint(g) { g.part((l) => { for (const [x, h] of [[3, 4], [6, 8], [9, 5]]) { l.rect(x - 1, 11 - h, 2, h, "#5fe0d0"); l.px(x - 1, 11 - h, "#d8fff8"); } }); halo(g, 6, 7, 6, "#5fe0d0", 0.34); } },
  rift: { w: 12, h: 16, r: 24, blinks: 4, floats: true, paint(g, on, f) { const y = 7 + [0, -1, 0, 1][f]; g.part((l) => { l.rect(5, y - 4, 2, 8, "#ffe98a"); l.rect(3, y - 1, 6, 2, "#ffe98a"); l.rect(5, y - 1, 2, 2, "#ffffff"); }, { outline: "#8a5ad8" }); halo(g, 6, y, 6, "#ffe98a", 0.34); } }, // a star that came down
};
function besideLight(place, x, y, t, n) {
  const art = BESIDE[place];
  // blinking lights run along the row
  const f = art.blinks ? frameOf(t + (x + y) / 160, art.blinks, art.floats ? 2 : 3) : 0;
  const on = art.floats || f === 0;
  return thing(`beside:${place}:${art.floats ? f : on ? 1 : 0}`, x - (art.w >> 1), y - art.h + 2, art.w, art.h, (g) => art.paint(g, on, f), { sortY: y, look: { pools: on ? [{ x: art.w / 2, y: art.h - 2, r: art.r, color: { ...LANTERN, rust: "#ff6a4a", rift: "#ffe98a", cave: "#5fe0d0", orbit: "#8fe3ff" }[place], power: art.blinks ? 0.5 : 0.46 }] : [] } });
}

// Tea on a carpet, under the open sky.
function carpet(look, x, y) {
  const [red, gold, dark] = [["#a83a3a", "#e8b45a", "#5a2436"], ["#2f6f78", "#f0d08a", "#1f3f54"], ["#6a3f7a", "#ffb06a", "#3a2450"]][look];
  return thing(`carpet:${look}`, x - 28, y - 30, 56, 32, (g) => {
    g.rect(6, 8, 44, 22, dark);
    g.rect(7, 9, 42, 20, red);
    for (let i = 0; i < 44; i += 2) { g.px(6 + i, 7, gold); g.px(6 + i, 30, gold); }
    g.rect(9, 11, 38, 1, gold); g.rect(9, 26, 38, 1, gold); g.rect(9, 11, 1, 16, gold); g.rect(46, 11, 1, 16, gold);
    for (let i = 0; i < 4; i += 1) { const cx = 14 + i * 9.5; for (let k = 0; k < 3; k += 1) { g.rect(cx - k, 17 + k, 1 + k * 2, 1, gold); g.rect(cx - k, 21 - k, 1 + k * 2, 1, gold); } }
    for (const [cx, cy, c] of [[11, 14, "#e2604d"], [45, 24, "#6fd6c8"], [13, 25, "#ffcf6b"]]) g.part((l) => { ball(l, cx, cy, 4.4, 3, ramp(c)); });
    g.part((l) => { ball(l, 36, 14, 2.6, 2.4, ramp("#d9a23a")); l.rect(38, 13, 3, 1, "#d9a23a"); l.rect(35, 11, 2, 1, "#ffe9a0"); }); // the pot
    for (const cx of [31, 41]) g.rect(cx, 18, 2, 2, "#f2ede2");
    g.part((l) => { l.rect(25, 10, 5, 7, "#ffc25a"); l.rect(26, 11, 3, 5, "#fff1c8"); l.rect(24, 17, 7, 2, "#8a5a2a"); l.rect(24, 8, 7, 2, "#8a5a2a"); });
    halo(g, 27.5, 13, 10, "#ffc25a", 0.3);
  }, { layer: 0.8, look: { pools: [{ x: 28, y: 18, r: 48, color: "#ffc25a", power: 0.6 }] } });
}

// A paper lantern let go over the roofs: it climbs, drifts and is gone.
function skyLantern(x, y, t, n) {
  const life = 26;
  const own = (hash8(n, 3, 7) / 255) * life;
  const age = ((t + own) % life) / life;
  const f = frameOf(t + n, 2, 3);
  const alpha = quarter(Math.min(age * 8, (1 - age) * 5));
  if (!alpha) return null;
  return { ...thing(`sky:${n % 2}:${f}`, Math.round(x + Math.sin(age * 7 + n) * 10 + age * 40) - 9, Math.round(y - 20 - age * 190), 18, 20, (g) => {
    const c = n % 2 ? "#ff9a5a" : "#ffb54d";
    g.part((l) => { l.rect(5, 4, 8, 9, c); l.rect(6, 3, 6, 1, c); l.rect(6, 13, 6, 1, mix(c, "#7a2a1a", 0.3)); l.rect(6, 5, 2, 7, mix(c, "#ffffff", 0.3)); l.rect(7, 9, 4, 4, f ? "#fff1c8" : "#ffe9a0"); });
    halo(g, 9, 9, 9, c, 0.3);
  }, { layer: 2.1, look: { pools: [] } }), alpha };
}
// A paper boat, or a flower of paper, with a candle on the water.
function waterLantern(place, x, y, t, n) {
  const f = frameOf(t + n * 0.4, 2, 1);
  const px = Math.round(x + Math.sin(t * 0.13 + n) * 7);
  const [dark, md, lt] = ramp(place === "meadow" || place === "harbor" ? "#f2ede2" : n % 2 ? "#ff8ac0" : "#ffb06a");
  return thing(`water:${place}:${n % 2}:${f}`, px - 9, y - 12, 18, 18, (g) => {
    for (let i = 0; i < 4; i += 1) g.rect(7 + (i & 1), 13 + i, 4 - (i >> 1), 1, withAlpha("#ffd873", 0.5 - i * 0.1)); // its light on the water
    const o = f;
    if (place === "meadow" || place === "harbor") g.part((l) => { l.rect(4, 10 + o, 10, 2, md); l.rect(5, 12 + o, 8, 1, dark); l.rect(3, 9 + o, 2, 1, lt); l.rect(13, 9 + o, 2, 1, lt); });
    else g.part((l) => { for (const [dx, dy] of [[4, 10], [13, 10], [6, 8], [11, 8]]) ball(l, dx, dy + o, 2, 2.6, [dark, md, lt]); l.rect(5, 11 + o, 8, 2, md); });
    g.rect(8, 6 + o, 2, 4, "#fff6dc");
    g.rect(8, 4 + o, 2, 2, "#ffcf4d");
    halo(g, 9, 6 + o, 8, "#ffcf6b", 0.32);
  }, { layer: 0.8, look: { pools: [{ x: 9, y: 11, r: 28, color: "#ffcf6b", power: 0.6 }] } });
}

// The small sea creatures that shine where a wave breaks.
const GLIMMER = { harbor: ["#2fb8d8", "#5ff0e8", "#d0fff6"], meadow: ["#2f98d8", "#5fd8f0", "#d0f4ff"], sand: ["#1fb8a8", "#5ff0c8", "#dcfff0"], cave: ["#3fc89a", "#7affc8", "#e0fff2"], neon: ["#b04ad8", "#ff7ad0", "#ffd8f4"] };
function plankton(place, look, x, y, w, t, pool) {
  const f = [0, 1, 2, 1][frameOf(t + look * 0.6 + x / 90, 4, 1.4)];
  const [low, mid, high] = GLIMMER[place];
  return shine(`glimmer:${place}:${w}:${look}:${f}`, x, y, w, 14, (s) => {
    for (let k = 0; k < 2; k += 1) for (let i = 0; i < w; i += 1) {
      const wave = 4 + k * 5 + Math.sin(i * 0.17 + look * 1.7 + k * 2) * 2.2 + (f === 1 ? 0 : 0.5 * (f - 1));
      const n = hash8(i, k + look * 5, 21);
      const near = Math.min(1, Math.min(i, w - 1 - i) / 8);
      if (n < 190 * near) s.px(i, wave, withAlpha(n < 60 ? high : mid, n < 60 && (n + f) % 3 === 0 ? 1 : 0.7 + f * 0.12));
      if (n > 40 && n < 40 + 180 * near) s.px(i, wave + 1, withAlpha(n < 110 ? mid : low, 0.55 + f * 0.14));
      if (n > 110 && n < 110 + 90 * near) s.px(i, wave - 1, withAlpha(low, 0.4 + f * 0.1));
      if (n > 246 - 8 * near && near === 1) s.px(i, wave - 3 + (n & 1) * 6, withAlpha(high, 0.5 + f * 0.25));
    }
  }, { layer: 0.6, sortY: y, pools: pool ? [{ x: x + w / 2, y: y + 7, r: 40, color: low, power: 0.42 + f * 0.06 }] : undefined });
}

// The northern light: curtains that hang from one end of the land to the other. Two of them drift through each other, so
// it never looks the same twice.
const CURTAIN = { w: 160, h: 132, round: 640 };
function curtain(look, part, x, y) {
  return shine(`aurora:${look}:${part}`, x, y, CURTAIN.w, CURTAIN.h, (s) => {
    const wave = (X, n, p) => Math.sin((X / CURTAIN.round) * TAU * n + p + look * 2.1);
    const tones = look ? ["#6affd0", "#5ad0f0", "#7a8af0", "#a06be8", "#c85ac8"] : ["#7affa0", "#4af0a0", "#3fd8b8", "#4a9ae0", "#8a6be8"];
    for (let x0 = 0; x0 < CURTAIN.w; x0 += 1) {
      const X = part * CURTAIN.w + x0;
      const foot = 104 + wave(X, 2, 0) * 14 + wave(X, 5, 1) * 7;
      const tall = 74 + wave(X, 3, 2) * 22 + wave(X, 13, 0.4) * 8;
      const ray = 0.52 + 0.3 * wave(X, 19, wave(X, 3, 1) * 2.4) + 0.2 * wave(X, 47, wave(X, 5, 2)) + 0.24 * wave(X, 4, 2.6);
      if (ray <= 0.08) continue;
      for (let y0 = Math.max(0, Math.floor(foot - tall)); y0 < Math.min(CURTAIN.h, foot + 5); y0 += 1) {
        const k = (foot - y0) / tall;
        veil(s, x0, y0, tones[Math.max(0, Math.min(4, Math.floor(k * 5.4)))], ray * (k < 0 ? 1 + k * 13 : k < 0.12 ? 1 : (1 - k) ** 0.85) * 0.5);
      }
    }
  }, { layer: 2.5 });
}
function aurora(world, y, n) {
  const count = Math.ceil(world.w / CURTAIN.w) + 1;
  return {
    box: { x: 0, y: y - 20, w: world.w, h: CURTAIN.h + 80 },
    from: 16.5, to: 8,
    show(t, near) {
      const out = [];
      for (const look of [0, 1]) {
        const drift = (look ? -5 : 7) * t + n * 210 + look * 300;
        const all = Math.floor(drift / CURTAIN.w);
        const by = Math.round(drift - all * CURTAIN.w);
        for (let i = 0; i < count; i += 1) {
          const part = (((i - all) % 4) + 4) % 4;
          const [x, top] = [(i - 1) * CURTAIN.w + by, y + look * 18 + Math.round(Math.sin(t * 0.11 + n + look * 2) * 8)];
          if (!near({ x, y: top, w: CURTAIN.w, h: CURTAIN.h })) continue;
          const d = curtain(look, part, x, top);
          // and the snow under it takes its colour
          d.light = [{ x: x + 80, y: top + 118, r: 108, color: look ? "#5a5ad0" : "#3ab884", power: 0.28 }];
          out.push(d);
        }
      }
      return out;
    },
  };
}

// The beam of the lighthouse. It turns with its lamp (sight-art.js: eight pictures, one a second, the first one towards us).
const BEAM = { turns: 64, long: 210, flat: 0.62 };
function beam(prop, t) {
  const turn = (t + (Math.abs(prop.seed ?? 0) % 7) / 4 - 0.5) / 8;
  const step = ((Math.round(turn * BEAM.turns) % BEAM.turns) + BEAM.turns) % BEAM.turns;
  const [lx, ly] = [prop.x + 24, prop.y + 19];
  const side = prop.flip ? -1 : 1;
  const angle = (step / BEAM.turns) * TAU;
  const wide = 0.12;
  // the box around the wedge of light
  const ends = [[0, 0], ...[-wide, 0, wide].map((d) => [Math.sin(angle + d) * BEAM.long * side, Math.cos(angle + d) * BEAM.long * BEAM.flat])];
  const [x0, y0] = [0, 1].map((i) => Math.floor(Math.min(...ends.map((e) => e[i]))) - 2);
  const [x1, y1] = [0, 1].map((i) => Math.ceil(Math.max(...ends.map((e) => e[i]))) + 2);
  const smooth = turn * TAU;
  const pools = [[60, 36, 0.42], [120, 52, 0.5], [190, 68, 0.46], [270, 84, 0.36]].map(([far, r, power]) => ({ x: lx + Math.sin(smooth) * far * side, y: ly + Math.cos(smooth) * far * BEAM.flat + 20 + far * 0.2, r, color: "#fff1b8", power }));
  return shine(`beam:${side}:${step}`, lx + x0, ly + y0, x1 - x0, y1 - y0, (s) => {
    for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) {
      const [dx, dy] = [(x + x0 + 0.5) * side, (y + y0 + 0.5) / BEAM.flat];
      const far = Math.hypot(dx, dy);
      if (far < 6 || far > BEAM.long) continue;
      const off = Math.abs(((Math.atan2(dx, dy) - angle + TAU * 1.5) % TAU) - Math.PI) / wide;
      if (off < 1) veil(s, x, y, off < 0.4 ? "#fffbe0" : "#ffe9a0", (off < 0.45 ? 0.5 : 0.28) * (1 - far / BEAM.long) ** 0.9);
    }
  }, { layer: 2.2, pools });
}

// ---------------------------------------------------------------- the night city

// A carp of light swims in the air. q: how much of its side we see, 0 to 2.
function carp(x, y, q, left, look, f) {
  const [skin, spot, edge] = look ? ["#8ff4ff", "#ffffff", "#3fb8e8"] : ["#ff9ac8", "#ffffff", "#ff4f8a"];
  return shine(`carp:${look}:${q}:${left ? 1 : 0}:${f}`, x - 34, y - 17, 68, 34, (s) => {
    const thin = [0.46, 0.74, 1][q];
    const done = new Set();
    const put = (dx, dy, c, a) => { const [X, Y] = [Math.round(34 + (left ? -dx : dx) * thin), 17 + dy]; if (done.has(Y * 68 + X)) return; done.add(Y * 68 + X); s.px(X, Y, withAlpha(c, Y % 3 === 2 ? a * 0.45 : a)); };
    const bend = [0, 2.4, 0, -2.4][f];
    put(16, -2, "#16121f", 1);
    put(17, -2, "#16121f", 1);
    for (let i = -17; i <= 19; i += 1) { // the body, from the tail to the head
      const k = (i + 17) / 36;
      const half = 7.8 * (k < 0.62 ? 0.12 + 0.88 * Math.sin((k / 0.62) * (Math.PI / 2)) ** 1.3 : Math.sqrt(1 - ((k - 0.62) / 0.4) ** 2));
      const mid = bend * (1 - k) ** 2;
      for (let j = Math.ceil(-half); j <= half; j += 1) put(i, Math.round(mid + j), Math.abs(j) > half - 1.2 ? edge : (hash8(Math.round(i / 5), Math.round(j / 4), look + 3) > 150 ? spot : skin), 0.9);
    }
    for (let i = 0; i < 13; i += 1) for (let j = -Math.ceil(i * 0.66); j <= i * 0.66; j += 1) if (Math.abs(j) > i * 0.2) put(-17 - i, Math.round(bend * (1 + i * 0.12) + j), Math.abs(j) > i * 0.5 ? edge : skin, 0.75);
    for (let i = 0; i < 10; i += 1) for (let j = 0; j < 4 - Math.abs(i - 6) * 0.6; j += 1) { put(5 - i, -7 - j, edge, 0.8); put(9 - i, 7 + j, edge, 0.75); }
  }, { layer: 2 });
}
const carps = (x, y, t, n) => [0, 1].map((i) => {
  const a = (t / 15) * TAU + i * Math.PI + n;
  const [px, py] = [x + Math.cos(a) * 74, y - 46 + Math.sin(a) * 24];
  const run = Math.abs(Math.sin(a)); // how fast it goes sideways: slow means it's turning
  const d = carp(Math.round(px), Math.round(py), run > 0.45 ? 2 : run > 0.18 ? 1 : 0, Math.sin(a) > 0, i, frameOf(t + i, 4, 3));
  return { ...d, light: [{ x: Math.round(px), y: Math.round(py) + 46, r: 36, color: i ? "#4fc8e8" : "#ff5f9a", power: 0.5 }] };
});
// A world that turns over the square, in a cone of light.
function globe(x, y, t, look) {
  const f = frameOf(t, 12, 5);
  const [line, glow] = look ? ["#ffb0dc", "#ff5fa2"] : ["#a8fff0", "#3fd8d0"];
  return shine(`globe:${look}:${f}`, x - 34, y - 88, 68, 90, (s) => {
    for (let k = 0; k < 40; k += 1) { const half = 4 + k * 0.5; for (let i = -half; i <= half; i += 1) veil(s, Math.round(34 + i), 85 - k, glow, 0.24 * (1 - k / 46)); }
    for (let i = -6; i <= 6; i += 1) s.px(34 + i, 86, withAlpha(line, 0.9));
    const [cx, cy, r] = [34, 32, 21];
    for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) {
      const d = Math.hypot(i, j);
      if (d > r) continue;
      const lat = Math.asin(Math.max(-1, Math.min(1, j / r)));
      const long = Math.asin(Math.max(-1, Math.min(1, i / Math.max(1, Math.sqrt(r * r - j * j))))) + (f / 12) * (Math.PI / 3);
      const grid = d > r - 1.2 || Math.abs(((lat / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.44 || Math.abs(((long / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.42;
      const land = hash8(Math.floor((long + 9) * 3), Math.floor((lat + 4) * 3), 5 + look) > 150;
      s.px(cx + i, cy + j, withAlpha(grid ? line : glow, grid ? 0.85 : land ? 0.5 : 0.2));
    }
    for (let k = 0; k < 90; k += 1) { const a = (k / 90) * TAU; const [i, j] = [Math.cos(a) * 32, Math.sin(a) * 7 - Math.cos(a) * 6]; if (Math.sin(a) > 0 || Math.hypot(i, j) > r) s.px(cx + i, cy + j, withAlpha(k % 15 === (f * 5) % 15 ? "#ffffff" : line, 0.9)); }
  }, { layer: 1.9, sortY: y, pools: [{ x, y: y - 2, r: 56, color: glow, power: 0.7 }] });
}
// Two searchlights that swing across each other.
const searchlight = (x, y, t, n, apart = 14) => [-1, 1].map((side) => {
  const step = Math.round(Math.sin(t * 0.35 + n + side * 0.9) * 11);
  return shine(`search:${step}`, x + side * apart - 100, y - 176, 200, 180, (s) => {
    const lean = step * 0.045;
    for (let k = 4; k < 172; k += 1) {
      const [mid, half] = [100 + k * lean, 1.4 + k * 0.05];
      for (let i = -half; i <= half; i += 1) veil(s, Math.round(mid + i), 176 - k, "#d8ecff", (Math.abs(i) < half * 0.5 ? 0.46 : 0.24) * (1 - k / 172));
    }
  }, { layer: 2.3 });
});
// Steam over a stall where something is cooking.
const steam = (x, y, t, n, color) => {
  const f = frameOf(t + n * 0.37, 6, 3);
  return thing(`steam:${color}:${f}`, x - 14, y - 30, 32, 34, (g) => {
    smoke(g, 12, 31, f, 6, { color: mix(color, "#ffffff", 0.6), n: 5, dx: 1.6, dy: 5, r: 1.8, grow: 0.9 });
    shineAt(g, 0, 14, 32, 20, color, { k: 0.34, power: 0 });
  }, { layer: 1.85, look: { pools: [] } });
};

// ---------------------------------------------------------------- iron and steam

// Somebody is welding: hard, blue, on and off, sparks on the ground.
function weld(x, y, t, n) {
  const at = t / 6 + n * 0.37;
  const [turn, k] = [Math.floor(at), at % 1];
  if (hash8(turn, n, 31) < 110 || k > 0.62) return null;
  const f = Math.floor(t * 12);
  if (hash8(f, n, 32) < 80) return null;
  const v = hash8(f, n, 33) % 3;
  return shine(`weld:${v}`, x - 20, y - 24, 40, 32, (s) => {
    halo(s, 20, 20, 15, "#a8d0ff", 0.42);
    for (let i = 0; i < 14; i += 1) { const a = (hash8(i, v, 34) / 255) * TAU; const r = 4 + (hash8(i, v, 35) / 255) * 13; s.px(20 + Math.cos(a) * r, 20 + Math.sin(a) * r * 0.7 + r * 0.3, i & 1 ? "#ffcf6b" : "#fff6dc"); }
    s.rect(14 - v, 20, 13 + v * 2, 1, "#ffffff"); s.rect(20, 14 - v, 1, 13 + v * 2, "#ffffff"); s.rect(18, 18, 5, 5, "#ffffff");
  }, { layer: 1.6, sortY: y + 1, pools: [{ x, y, r: 72, color: "#a8c8ff", power: 0.85 - v * 0.15 }] });
}

// ---------------------------------------------------------------- the moon

// Every piece of ground has its own list of meteors: when, where from, and where it comes down.
function meteor(world, cell, t, n) {
  const at = t / 7 + (hash8(n, 1, 41) / 255);
  const [turn, k] = [Math.floor(at), (at % 1) * 7];
  if (k > 1.9 || hash8(turn, n, 42) < 120) return null;
  const [hx, hy] = [cell.x + 60 + (hash8(turn, n, 43) / 255) * (cell.w - 120), cell.y + 60 + (hash8(turn, n, 44) / 255) * (cell.h - 90)];
  if (k < 0.75) {
    const far = (1 - k / 0.75) * 210;
    const v = k < 0.2 ? 0 : k < 0.45 ? 1 : 2;
    const [x, y] = [Math.round(hx + far), Math.round(hy - far * 0.62)];
    return shine(`meteor:${v}`, x - 4, y - 44, 76, 48, (s) => {
      const long = [30, 52, 66][v];
      for (let i = 0; i < long; i += 1) { const a = (1 - i / long) ** 1.3; s.px(4 + i, 43 - i * 0.62, withAlpha(i < 5 ? "#ffffff" : i < long * 0.4 ? "#bfe8ff" : "#7a9aff", a)); s.px(4 + i, 44 - i * 0.62, withAlpha(i < long * 0.3 ? "#ffcf8a" : "#5a6ae0", a * 0.6)); }
      s.rect(3, 42, 3, 3, "#ffffff");
      halo(s, 5, 43, 7, "#ffe0b0", 0.4);
    }, { layer: 2.2 });
  }
  const tile = world.surface?.[Math.floor(hy / TILE) * world.tilesW + Math.floor(hx / TILE)];
  if (tile !== S.GROUND && tile !== S.HIGH) return null; // burnt up on the way
  const v = Math.min(4, Math.floor((k - 0.75) / 0.23));
  const [x, y] = [Math.round(hx), Math.round(hy)];
  return shine(`impact:${v}`, x - 24, y - 20, 48, 32, (s) => {
    const r = 4 + v * 4.6;
    if (v < 2) halo(s, 24, 20, 14 - v * 4, "#fff1c8", 0.6 - v * 0.2);
    for (let i = 0; i < 44; i += 1) { const a = (i / 44) * TAU; if (hash8(i, v, 45) > 60 + v * 30) s.px(24 + Math.cos(a) * r, 20 + Math.sin(a) * r * 0.45, withAlpha(v < 2 ? "#ffe0b0" : "#b8c0e0", 0.9 - v * 0.16)); }
    for (let i = 0; i < 9; i += 1) { const a = Math.PI + (i / 8) * Math.PI; const up = 5 + v * 3; s.px(24 + Math.cos(a) * r * 0.8, 20 + Math.sin(a) * up * (0.6 + (i % 3) * 0.3) + v * v * 0.6, withAlpha("#ffcf8a", 1 - v * 0.2)); }
  }, { layer: 0.9, sortY: y, pools: v < 4 ? [{ x, y, r: 64, color: "#ffcf9a", power: 0.9 - v * 0.24 }] : undefined });
}

// ---------------------------------------------------------------- among the graves, under the earth, on the other side

const WISP = { meadow: "#8affb8", sand: "#6fd8ff", snow: "#bfe8ff", rust: "#7affa0", harbor: "#6fb8ff", orbit: "#c8a8ff", cave: "#6fffc8", rift: "#ffe08a", neon: "#ff7ad0" };
function wisp(place, x, y, t, n) {
  const color = WISP[place];
  const [a, b] = [t * (0.21 + (n % 3) * 0.05) + n * 2.4, t * (0.17 + (n % 4) * 0.03) + n];
  const [px, py] = [Math.round(x + Math.sin(a) * 26 + Math.sin(a * 2.3) * 8), Math.round(y + Math.sin(b) * 14)];
  const f = frameOf(t + n * 0.3, 4);
  const lift = 12 + Math.round(Math.sin(t * 1.3 + n) * 3);
  const paint = place === "neon" ? (s) => { // in the city it's a ghost that forgot to log out
    const slip = f === 2 ? 2 : 0;
    ["..xxxxx..", ".xxxxxxx.", "xx..x..xx", "xx..x..xx", "xxxxxxxxx", "xxxxxxxxx", "xxxxxxxxx", f & 1 ? "xx.xxx.xx" : "x.xxx.xxx"].forEach((row, j) => [...row].forEach((c, i) => { if (c === "x") { const o = j === 3 || j === 4 ? slip : 0; s.px(7 + i + o, 7 + j, withAlpha(j < 2 ? "#ffd0f0" : color, 0.8)); if (o) s.px(6 + i, 7 + j, withAlpha("#6ff0dc", 0.6)); } }));
    halo(s, 11.5, 11, 11, color, 0.24);
  } : (s) => {
    halo(s, 12, 14, 11, color, 0.3);
    for (let k = 0; k < 12; k += 1) { const w = Math.max(1, Math.round(5 * Math.sin(Math.min(1, (k + 2) / 13) * Math.PI) - (k > 7 ? 1 : 0))); const bend = Math.round(Math.sin(k * 0.6 + f * 1.57) * (k / 6)); s.rect(12 - (w >> 1) + bend, 18 - k, w, 1, withAlpha(k < 6 ? mix(color, "#ffffff", 0.55) : color, k > 9 ? 0.6 : 0.95)); }
    s.rect(11, 14, 2, 3, "#ffffff");
    s.px(12 + [2, -3, 1, -2][f], 4 - (f & 1), withAlpha(color, 0.7));
  };
  return shine(`wisp:${place}:${f}`, px - 12, py - lift - 14, 24, 24, paint, { sortY: py, pools: [{ x: px, y: py, r: 28, color, power: 0.55 }] });
}

// Threads of light on a wall of the cave: whoever spins them waits for a moth.
const threads = (look, x, y, t, pool) => {
  const f = frameOf(t + look, 2, 0.8);
  return shine(`threads:${look}:${f}`, x, y, 36, 28, (s) => {
    for (let i = 0; i < 8; i += 1) {
      const [px, top, long] = [2 + i * 4 + (hash8(i, look, 51) % 3), 2 + (hash8(i, look, 52) % 9), 4 + (hash8(i, look, 53) % 12)];
      for (let k = 0; k < long; k += 1) if ((k + i) % 3) s.px(px, top + k, withAlpha("#5fc8ff", 0.4));
      const lit = (i + f) % 4 !== 0;
      s.px(px, top + long, lit ? "#d8fbff" : "#6fd0f0");
      if (lit) halo(s, px + 0.5, top + long + 0.5, 3, "#6fe0ff", 0.4);
      s.px(px, top, withAlpha("#8fe8ff", 0.8));
    }
  }, { layer: 0.6, sortY: y, pools: pool ? [{ x: x + 18, y: y + 24, r: 40, color: "#4fb0e8", power: 0.42 }] : undefined });
};
// What a big mushroom lets go at night.
const spores = (x, y, t, n, color) => {
  const f = frameOf(t + n * 0.5, 12, 4);
  return shine(`spores:${color}:${n % 2}:${f}`, x - 28, y - 52, 56, 56, (s) => {
    for (let i = 0; i < 9; i += 1) {
      const age = ((f + i * 5 + (n % 2) * 2) % 12) / 12;
      const px = 6 + (hash8(i, n % 2, 61) / 255) * 44 + Math.sin(age * 6 + i) * 3;
      const amount = Math.min(1, age * 5, (1 - age) * 3);
      s.px(px, 52 - age * 46, withAlpha(i % 3 ? color : "#ffffff", amount));
      if (i % 3 === 0) halo(s, px + 0.5, 52.5 - age * 46, 3, color, 0.3 * amount);
    }
  }, { layer: 1.8 });
};
// The floor of the other side: the sky lies in it.
const PATCH = 160;
function floorStars(look, x, y, t) {
  const f = frameOf(t + look * 0.4 + (x + y) / 300, 2, 0.7);
  return shine(`stars:${look}:${f}`, x, y, PATCH, PATCH, (s) => {
    const at = (i) => [4 + (hash8(i, look, 71) / 255) * (PATCH - 8), 4 + (hash8(i, look, 72) / 255) * (PATCH - 8)];
    for (let j = 0; j < PATCH; j += 1) for (let i = 0; i < PATCH; i += 1) { const k = Math.sin((i / PATCH) * Math.PI) * Math.sin((j / PATCH) * Math.PI) * Math.sin((i + j * 0.7 + look * 30) * 0.05); if (k > 0.35) veil(s, i, j, look & 1 ? "#ff8ad8" : "#7aa0ff", (k - 0.35) * 0.26); }
    if (look % 3 !== 2) for (let i = 1; i < 8; i += 1) { // some in a figure
      const [[ax, ay], [bx, by]] = [at(i - 1), at(i)];
      const n = Math.hypot(bx - ax, by - ay);
      if (n < 80) for (let k = 3; k < n - 3; k += 3) s.px(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, "#c9b4ff66");
    }
    for (let i = 0; i < 62; i += 1) {
      const [px, py] = at(i).map(Math.round);
      const color = ["#ffffff", "#ffe98a", "#ffb0e8", "#9ff0ff"][hash8(i, look, 73) % 4];
      if (i < 10) { s.rect(px - 1, py, 3, 1, color); s.rect(px, py - 1, 1, 3, color); if ((i + f) & 1) { s.px(px - 2, py, withAlpha(color, 0.5)); s.px(px + 2, py, withAlpha(color, 0.5)); s.px(px, py - 2, withAlpha(color, 0.5)); s.px(px, py + 2, withAlpha(color, 0.5)); } } else s.px(px, py, withAlpha(color, (i + f) % 3 ? 0.9 : 0.4));
    }
  }, { layer: 0.05, sortY: y });
}

// ---------------------------------------------------------------- where it goes

const SOFT = new Set([S.GROUND, S.PARK, S.BEACH, S.HIGH, S.SNOWCAP]);
const inside = (box, x, y) => x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;
const middle = (box) => [box.x + box.w / 2, box.y + box.h / 2];

// The land as a planner of small things sees it: what's under a tile, what's taken, what may stand where.
function landOf(world) {
  const { tilesW: W = 0, tilesH: H = 0, surface = [], solid = [], seed = 0 } = world;
  const taken = new Uint8Array(W * H);
  const cover = ({ x, y, w, h }, by = 0, below = by) => {
    for (let ty = Math.max(0, Math.floor(y / TILE) - by); ty <= Math.min(H - 1, Math.floor((y + h - 1) / TILE) + below); ty += 1) for (let tx = Math.max(0, Math.floor(x / TILE) - by); tx <= Math.min(W - 1, Math.floor((x + w - 1) / TILE) + by); tx += 1) taken[ty * W + tx] = 1;
  };
  for (const b of world.buildings ?? []) cover(b, 1, 2); // and the way to its door
  for (const p of world.props ?? []) if (p.kind !== "flowers") cover(p);
  for (const o of world.things ?? []) cover(o, 1, 2);
  for (const yard of world.yards ?? []) for (const lot of yard.lots ?? []) cover({ w: 64, h: 64, ...lot }, 1);
  if (world.site) cover(world.site);
  if (world.spawn) cover({ x: world.spawn.x - 16, y: world.spawn.y - 16, w: 32, h: 32 });
  const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? -1 : surface[ty * W + tx]);
  const blocked = (tx, ty) => { // with the fine mask where there is one
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
    if (!world.mask) return Boolean(solid[ty * W + tx]);
    for (let j = 0; j < 4; j += 1) for (let i = 0; i < 4; i += 1) if (world.mask[(ty * 4 + j) * W * 4 + tx * 4 + i] === 1) return true;
    return false;
  };
  const dice = (x, y, n) => hash8(x + (seed & 4095), y, n);
  const fits = (tx, ty, w, h, ground) => {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (!ground.has(at(tx + i, ty + j)) || taken[(ty + j) * W + tx + i] || blocked(tx + i, ty + j)) return false;
    return true;
  };
  return {
    W, H, at, dice, cover, fits,
    spots: (...kinds) => (world.spots ?? []).filter((s) => kinds.includes(s.kind)),
    homes: (...kinds) => (world.habitats ?? []).filter((s) => kinds.includes(s.kind)),
    props: (...kinds) => (world.props ?? []).filter((p) => kinds.includes(p.kind)),
    /** Free ground of w × h tiles as near to x, y (px) as there is, and taken from then on → its box in px, or null. */
    clearing(x, y, w, h, { reach = 12, ground = SOFT } = {}) {
      const [cx, cy] = [Math.floor(x / TILE - w / 2), Math.floor(y / TILE - h / 2)];
      for (let r = 0; r <= reach; r += 1) for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || !fits(cx + i, cy + j, w, h, ground)) continue;
        const box = { x: (cx + i) * TILE, y: (cy + j) * TILE, w: w * TILE, h: h * TILE };
        cover(box, 1);
        return box;
      }
      return null;
    },
    /** Every tile in a box. */
    each({ x, y, w, h }, visit) {
      for (let ty = Math.max(0, Math.floor(y / TILE)); ty < Math.min(H, (y + h) / TILE); ty += 1) for (let tx = Math.max(0, Math.floor(x / TILE)); tx < Math.min(W, (x + w) / TILE); tx += 1) visit(tx, ty);
    },
  };
}

const HEADS = { stall: [[3, 10], [44, 10]], lamp: [[8, 8]], statue: [[16, 4]], landmark: [[32, 30]], tree: [[8, 6]], bigtree: [[16, 10]], billboard: [[4, 6], [60, 6]], holo: [[8, 6]], bollard: [[8, 6]], gantry: [[12, 30], [112, 30]] }; // where a cord is tied

/** Strings of lanterns in and around a box, between what stands there. */
function strings(world, land, box, most, { by = 40, from = 17.5, to = 2 } = {}) {
  const place = world.biome;
  const wide = { x: box.x - by, y: box.y - by, w: box.w + by * 2, h: box.h + by * 2 };
  const heads = land.props(...Object.keys(HEADS)).filter((p) => inside(wide, p.x + 8, p.y + 8)).flatMap((p) => HEADS[p.kind].map(([x, y]) => ({ x: p.x + x, y: p.y + y, of: p, used: 0 })));
  const pairs = [];
  for (const a of heads) for (const b of heads) {
    const [dx, dy] = [b.x - a.x, Math.abs(b.y - a.y)];
    if (a.of === b.of || dx < 44 || dx > 150 || dy > Math.min(44, dx * 0.6)) continue;
    const [mx, my] = [a.x + dx / 2, (a.y + b.y) / 2 + 24];
    if ((world.buildings ?? []).some((o) => inside({ x: o.x - 4, y: o.y - 30, w: o.w + 8, h: o.h + 34 }, mx, my))) continue;
    const [cx, cy] = middle(box);
    pairs.push({ a, b, cost: Math.hypot(mx - cx, my - cy) + Math.abs(dx - 90) * 0.6 + dy + (a.of.kind.includes("tree") ? 30 : 0) + (b.of.kind.includes("tree") ? 30 : 0) });
  }
  pairs.sort((p, q) => p.cost - q.cost || p.a.x - q.a.x || p.a.y - q.a.y);
  const hung = [];
  for (const { a, b } of pairs) {
    if (hung.length >= most) break;
    if (a.used > 1 || b.used > 1) continue;
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    if (hung.some((h) => Math.hypot(h.mx - mx, (h.my - my) * 1.6) < 44)) continue;
    a.used += 1;
    b.used += 1;
    const n = hung.length;
    hung.push({ mx, my, box: { x: a.x - 8, y: Math.min(a.y, b.y), w: b.x - a.x + 16, h: 70 }, from, to, show: (t) => cord(place, a, b, n, t) });
  }
  return hung.map(({ mx, my, ...item }) => item);
}
const feet = (box) => ({ x: box.x + box.w / 2, y: box.y + box.h - 6 });
function fires(world, land, spots, each, { looks = [0, 1], from = 18.5, to = 4, w = 3, h = 2 } = {}) {
  const out = [];
  for (const spot of spots) for (let i = 0; i < each; i += 1) {
    const n = out.length + 1;
    const [cx, cy] = middle(spot);
    const box = land.clearing(cx + (land.dice(n, i, 81) / 255 - 0.5) * spot.w * 0.6, cy + (land.dice(n, i, 82) / 255 - 0.5) * spot.h * 0.6, w, h, { reach: 14 });
    if (!box) continue;
    const { x, y } = feet(box);
    out.push({ box: { x: x - 24, y: y - 50, w: 48, h: 56 }, ground: box, from, to, show: (t) => campfire(world.biome, looks[n % looks.length], x, y, t, n) });
  }
  return out;
}
/** Small lights beside the paths of some spots, one every few steps. */
function alongPaths(world, land, spots, { from = 17, to = 6, apart = 72, most = 14, beside = new Set([S.PATH, S.WALK, S.ALLEY, S.PLAZA]) } = {}) {
  const out = [];
  for (const spot of spots) {
    const here = [];
    land.each(spot, (tx, ty) => {
      if (here.length >= most || !land.fits(tx, ty, 1, 1, SOFT)) return;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => beside.has(land.at(tx + i, ty + j)))) return;
      const [x, y] = [tx * TILE + 8, ty * TILE + 12];
      if (here.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.4) < apart)) return;
      here.push({ x, y });
      const n = out.length;
      out.push({ box: { x: x - 8, y: y - 16, w: 16, h: 18 }, ground: { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE }, from, to, show: (t) => besideLight(world.biome, x, y, t, n) });
    });
  }
  return out;
}
/** Fires in some of the barrels that stand about, never two close together. */
function barrels(land, one, { from = 18.5, to = 5.5, apart = 150 } = {}) {
  const out = [];
  land.props("barrel").forEach((prop, i) => {
    if (land.dice(prop.x, prop.y, 83) > 255 / one || out.some((o) => Math.hypot(o.box.x - prop.x, o.box.y - prop.y) < apart)) return;
    out.push({ box: { x: prop.x - 4, y: prop.y - 42, w: 24, h: 58 }, from: from + (i % 5) * 0.2, to, show: (t) => barrelFire(prop, t, i) });
  });
  return out;
}
function wisps(world, land, each) {
  return land.spots("graveyard").flatMap((spot, s) => Array.from({ length: each }, (_, i) => {
    const [x, y] = [spot.x + spot.w * (0.2 + ((i * 0.37 + s * 0.2) % 0.62)), spot.y + spot.h * (0.24 + ((i * 0.53 + s * 0.3) % 0.6))];
    return { box: { x: x - 48, y: y - 46, w: 96, h: 66 }, from: 21.5, to: 4.5, show: (t) => wisp(world.biome, x, y, t, i + s * 5) };
  }));
}
/** Water that glimmers along the shore, in some pieces of it. wet: which water. */
function shore(world, land, share, { wet = () => true, from = 20, to = 5.5 } = {}) {
  const out = [];
  const cells = new Set();
  for (let ty = 1; ty < land.H - 1; ty += 1) for (let tx = 1; tx < land.W - 3; tx += 1) {
    if (land.at(tx, ty) !== S.WATER || !wet(tx, ty)) continue;
    const key = Math.floor(tx / 4) * 4096 + Math.floor(ty / 3);
    if (cells.has(key) || land.dice(Math.floor(tx / 4), Math.floor(ty / 3), 84) > share * 255) continue;
    if (![[0, 1], [0, -1], [-1, 0], [1, 0], [0, 2], [0, -2]].some(([i, j]) => { const s = land.at(tx + i, ty + j); return s !== S.WATER && s !== -1 && s !== S.BRIDGE; })) continue;
    cells.add(key);
    const wide = land.at(tx + 1, ty) === S.WATER && land.at(tx + 2, ty) === S.WATER;
    const w = wide ? 44 : 16;
    const [x, y, n] = [tx * TILE + (wide ? 2 : 0), ty * TILE + 1, land.dice(tx, ty, 85)];
    out.push({ box: { x, y, w, h: 14 }, from, to, show: (t) => plankton(world.biome, n % 4, x, y, w, t, wide && n % 2 === 0) });
  }
  return out;
}
/** Candles on still water. */
function onWater(world, land, homes, each, { from = 19, to = 1.5 } = {}) {
  const out = [];
  for (const home of homes) {
    const wet = [];
    land.each(home, (tx, ty) => { if ([-1, 0, 1].every((i) => land.at(tx + i, ty) === S.WATER) && land.at(tx, ty - 1) === S.WATER) wet.push([tx, ty]); });
    for (let i = 0; i < each && wet.length; i += 1) {
      const [tx, ty] = wet[Math.floor(((i + 0.5) / each) * wet.length)];
      const [x, y, n] = [tx * TILE + 8, ty * TILE + 10, out.length];
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 26)) continue;
      out.push({ x, y, box: { x: x - 20, y: y - 12, w: 40, h: 20 }, from, to, show: (t) => waterLantern(world.biome, x, y, t, n) });
    }
  }
  return out.map(({ x, y, ...item }) => item);
}
// Those of the boxes whose middle is well away from the others, and from each other.
const apart = (boxes, others, far) => boxes.filter((a, i) => ![...others, ...boxes.slice(0, i)].some((b) => Math.hypot(middle(a)[0] - middle(b)[0], middle(a)[1] - middle(b)[1]) < far));
const over = (spots, from, to, show, size = 90) => spots.map((spot, n) => { const [x, y] = middle(spot).map(Math.round); return { box: { x: x - size, y: y - size, w: size * 2, h: size * 1.5 }, from, to, show: (t) => show(x, y, t, n) }; });
const stallSteam = (land, one, color, from, to) => land.props("stall").filter((p, i) => i % one === 0).map((p, n) => ({ box: { x: p.x, y: p.y - 24, w: 48, h: 40 }, from, to, show: (t) => steam(p.x + 14 + (n % 3) * 10, p.y + 8, t, n, color) }));
const rising = (x, y, n, from, color) => ({ box: { x: x - 28, y: y - 52, w: 56, h: 56 }, from, to: 7, show: (t) => spores(x, y, t, n, color) });
const beams = (land) => land.props("lighthouse").map((prop) => ({ box: { x: prop.x - 330, y: prop.y - 190, w: 710, h: 480 }, from: 17, to: 7.5, show: (t) => beam(prop, t) }));

const PLACES = {
  meadow: (world, land) => [
    ...land.spots("market").flatMap((s) => strings(world, land, s, 5, { by: 60 })),
    ...land.spots("park", "port").flatMap((s) => strings(world, land, s, 2, { to: 23.5 })),
    ...fires(world, land, land.spots("woods", "castle", "island", "stones", "farm"), 1),
    ...alongPaths(world, land, land.spots("chapel", "castle", "mill", "park", "hamlet", "farm", "orchard", "graveyard", "ruins", "pass", "port"), { most: 6, apart: 90 }),
    ...onWater(world, land, land.homes("pond").slice(0, 6), 3),
    ...shore(world, land, 0.3, { wet: (tx, ty) => world.sea?.[ty * land.W + tx] === 1 }),
    ...stallSteam(land, 2, "#ffd873", 18, 23),
    ...beams(land),
    ...wisps(world, land, 5),
  ],
  sand: (world, land) => [
    ...land.spots("market").flatMap((s) => strings(world, land, s, 7, { by: 90, from: 18, to: 1 })),
    ...land.spots("park", "port", "hamlet").flatMap((s) => strings(world, land, s, 2, { from: 18, to: 0 })),
    ...carpets(land),
    ...fires(world, land, land.spots("camp"), 3, { to: 5 }),
    ...fires(world, land, land.spots("oasis", "ruins", "wreck", "bones"), 1, { to: 4 }),
    ...alongPaths(world, land, land.spots("pyramids", "ruins", "oasis", "camp", "graveyard"), { most: 7, apart: 76 }),
    ...land.spots("market").flatMap((s) => over(Array.from({ length: 5 }, (_, i) => ({ x: s.x + (i * s.w) / 5, y: s.y + ((i * 67) % 100), w: 32, h: 60 })), 19, 23.5, (x, y, t, n) => skyLantern(x, y, t, n), 230)),
    ...onWater(world, land, land.homes("oasis", "pond"), 4, { to: 2 }),
    ...shore(world, land, 0.18),
    ...stallSteam(land, 3, "#ffc25a", 18, 23.5),
    ...wisps(world, land, 4),
  ],
  snow: (world, land) => [
    ...Array.from({ length: Math.ceil(world.h / 380) }, (_, i) => aurora(world, 30 + i * 380 + (land.dice(i, 1, 86) % 60), i)),
    ...land.spots("market").flatMap((s) => strings(world, land, s, 5, { by: 60, from: 16 })),
    ...land.spots("park", "ski").flatMap((s) => strings(world, land, s, 2, { from: 16, to: 23 })),
    ...fires(world, land, land.spots("cabin", "lake", "ski", "cave"), 1, { from: 16.5 }),
    ...alongPaths(world, land, land.spots("market", "chapel", "park", "monastery", "hamlet", "graveyard", "pass", "observatory"), { from: 16, to: 8, most: 7, apart: 84 }),
    ...stallSteam(land, 2, "#ffd873", 16, 22.5),
    ...wisps(world, land, 3),
  ],
  neon: (world, land) => [
    ...land.spots("market", "fair").flatMap((s) => strings(world, land, s, 6, { by: 70, from: 18, to: 5.5 })),
    ...land.spots("square", "arcade", "shrine", "hamlet").flatMap((s) => strings(world, land, s, 2, { from: 18, to: 5.5 })),
    ...over(land.spots("park", "market", "fair"), 18.5, 5.5, carps, 130),
    ...over(apart([...land.spots("square", "spaceport", "tramstop"), ...land.homes("square")], [...land.spots("park", "market", "fair"), ...land.props("holo", "stadium", "ferris", "statue", "fountain")], 100).slice(0, 8), 18.5, 5.5, (x, y, t, n) => globe(x, y, t, n & 1), 90),
    ...land.props("stadium", "ferris", "landmark").map((p, n) => { const [x, y, apart] = [p.x + p.w / 2, p.y + (p.kind === "stadium" ? p.h * 0.4 : 24), p.w * 0.34]; return { box: { x: x - apart - 100, y: y - 176, w: apart * 2 + 200, h: 180 }, from: 19.5, to: 4, show: (t) => searchlight(x, y, t, n, apart) }; }),
    ...barrels(land, 9, { apart: 260 }),
    ...onWater(world, land, land.homes("pond").slice(0, 4), 3, { to: 4 }),
    ...shore(world, land, 0.1, { to: 6 }),
    ...stallSteam(land, 1, "#ff8ab0", 17, 5.5),
    ...wisps(world, land, 5),
  ],
  rust: (world, land) => [
    ...land.spots("market", "park", "station").flatMap((s) => strings(world, land, s, 4, { by: 60 })),
    ...land.props("gantry", "oldtrain", "digger", "tanks", "orecart", "scrapheap").map((p, n) => ({ box: { x: p.x, y: p.y, w: p.w ?? 64, h: (p.h ?? 48) + 20 }, from: 18, to: 6, show: (t) => weld(p.x + (p.w ?? 64) * 0.6, p.y + (p.h ?? 48) - 10, t, n) })),
    ...barrels(land, 6, { apart: 170 }),
    ...fires(world, land, land.spots("quarry", "trains", "mine"), 1),
    ...alongPaths(world, land, land.spots("quarry", "mine", "digger", "slag", "trains", "furnace", "gantry"), { most: 9, apart: 60, beside: new Set([S.PATH, S.WALK, S.ALLEY, S.PLAZA, S.ROAD, S.CLIFF, S.RAIL]) }),
    ...stallSteam(land, 1, "#ffb54d", 17, 6),
    ...wisps(world, land, 3),
  ],
  harbor: (world, land) => [
    ...land.spots("market").flatMap((s) => strings(world, land, s, 6, { by: 70, to: 1 })),
    ...land.spots("port", "dock", "park", "hamlet").flatMap((s) => strings(world, land, s, 2, { to: 0 })),
    ...beams(land),
    ...shore(world, land, 0.55, { wet: (tx, ty) => !world.sea || world.sea[ty * land.W + tx] === 1 }),
    ...fires(world, land, land.spots("wreck", "island", "woods"), 1, { looks: [2, 1] }),
    ...fires(world, land, land.homes("shore").filter((s, i) => i % 3 === 0), 1, { looks: [2] }),
    ...barrels(land, 14, { apart: 320 }),
    ...alongPaths(world, land, land.spots("lighthouse", "port", "graveyard", "hamlet", "woods", "dock", "island"), { most: 7, apart: 84 }),
    ...stallSteam(land, 3, "#ffe07a", 18, 23.5),
    ...wisps(world, land, 4),
  ],
  orbit: (world, land) => [
    // they come in from the upper right
    ...cellsOf(world).map((cell, n) => ({ box: { x: cell.x, y: cell.y - 140, w: cell.w + 230, h: cell.h + 160 }, from: 18, to: 7, show: (t) => meteor(world, cell, t, n) })),
    ...alongPaths(world, land, land.spots("spaceport", "landing", "dish", "drill", "solar", "greenhouse", "crash", "hamlet"), { from: 17.8, to: 7, most: 14, apart: 44, beside: new Set([S.ROAD, S.WALK, S.PATH, S.ALLEY, S.PLAZA, S.EDGE]) }),
    ...land.spots("greenhouse", "hamlet", "farm").flatMap((s) => strings(world, land, s, 2, { from: 18, to: 1 })),
    ...wisps(world, land, 3),
  ],
  cave: (world, land) => [
    ...land.homes("square").flatMap((s) => strings(world, land, s, 5, { by: 60, from: 20, to: 6 })),
    ...onWalls(land),
    ...land.props("giantshroom", "glowshroom").filter((p, i) => p.kind === "giantshroom" || i % 6 === 0).map((p, n) => rising(p.x + (p.kind === "giantshroom" ? 24 : 8), p.y + 22, n, 20, n & 1 ? "#8affc8" : "#c8a8ff")),
    ...shore(world, land, 0.36, { from: 20, to: 7 }),
    ...fires(world, land, land.spots("mine", "farm", "woods"), 1, { from: 19, to: 6 }),
    ...alongPaths(world, land, land.spots("temple", "graveyard", "lake", "crystals", "hamlet"), { from: 20, to: 7, most: 6, apart: 80 }),
    ...wisps(world, land, 5),
  ],
  rift: (world, land) => [
    ...land.spots("market", "park").flatMap((s) => strings(world, land, s, 5, { by: 60, from: 17, to: 6 })),
    ...patches(world, land),
    ...land.props("tendril", "bigcrystal").map((p, n) => rising(p.x + 16, p.y + 24, n, 18, n & 1 ? "#ff9ae0" : "#8affea")),
    ...alongPaths(world, land, land.spots("park", "clock", "gate", "stairs", "mirrors", "hamlet"), { from: 17.5, to: 7, most: 6, apart: 88 }),
    ...wisps(world, land, 5),
  ],
};
function carpets(land) {
  const ground = new Set([...SOFT, S.PLAZA]);
  const out = [];
  for (const spot of land.spots("market", "park", "oasis", "camp")) for (let i = 0; i < 3; i += 1) {
    const box = land.clearing(spot.x + spot.w * (0.2 + i * 0.3), spot.y + spot.h * (0.3 + ((i * 0.4) % 0.6)), 4, 2, { reach: 9, ground });
    if (!box) continue;
    const [x, y, look] = [box.x + 32, box.y + 32, out.length % 3];
    out.push({ box: { x: x - 28, y: y - 30, w: 56, h: 32 }, ground: box, from: 18.3, to: 0.5, show: () => carpet(look, x, y) });
  }
  return out;
}
function cellsOf(world) {
  const cells = [];
  for (let y = 0; y < world.h; y += 270) for (let x = 0; x < world.w; x += 480) cells.push({ x, y, w: 480, h: 270 });
  return cells;
}
function onWalls(land) {
  const out = [];
  for (let ty = 1; ty < land.H - 1; ty += 1) for (let tx = 1; tx < land.W - 3; tx += 1) {
    if ((tx + (ty % 3)) % 5 || land.dice(tx, ty, 87) > 120) continue;
    // a face of rock with the floor in front of it
    if (![0, 1].every((i) => land.at(tx + i, ty) === S.CLIFF && land.at(tx + i, ty - 1) === S.CLIFF) || land.at(tx, ty + 1) === S.CLIFF || land.at(tx, ty + 1) === -1) continue;
    const n = land.dice(tx, ty, 88);
    const [x, y] = [tx * TILE, ty * TILE - 14];
    out.push({ box: { x, y, w: 36, h: 28 }, from: 20.3, to: 6.8, show: (t) => threads(n % 5, x, y, t, n % 2 === 0) });
  }
  return out;
}
function patches(world, land) {
  const out = [];
  for (let y = 0; y < world.h; y += PATCH) for (let x = 0; x < world.w; x += PATCH) {
    const look = land.dice(x / PATCH, y / PATCH, 89) % 7;
    out.push({ box: { x, y, w: PATCH, h: PATCH }, from: 17, to: 8, show: (t) => floorStars(look, x, y, t) });
  }
  return out;
}

// ---------------------------------------------------------------- the night

const BLOCK = 512; // items are looked up by the piece of land they're in
// How much of something is there: by how dark it is, and by its own hours.
function presence({ dark, hour }, { from = NOON, to = NOON }) {
  const since = (h) => (h - NOON + 24) % 24;
  const now = since(hour);
  return quarter(Math.min((dark - 0.2) / 0.5, (now - since(from)) / 0.5, ((since(to) || 24) - now) / 0.5));
}

/** What is only there at night, for one world. still: everything keeps still (reduced motion). */
export function createNight(world, { still = false } = {}) {
  let blocks = null; // laid out the first time it gets dark
  function layOut() {
    blocks = [];
    if (!world?.surface || !PLACES[world.biome]) return blocks;
    const known = new Map();
    for (const item of PLACES[world.biome](world, landOf(world))) {
      const { x, y, w, h } = item.box;
      const key = w > BLOCK || h > BLOCK ? item : `${Math.floor(x / BLOCK)},${Math.floor(y / BLOCK)}`;
      let b = known.get(key);
      if (!b) known.set(key, (b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, items: [] }));
      Object.assign(b, { x0: Math.min(b.x0, x), y0: Math.min(b.y0, y), x1: Math.max(b.x1, x + w), y1: Math.max(b.y1, y + h) });
      b.items.push(item);
    }
    for (const b of known.values()) blocks.push({ box: { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }, items: b.items });
    return blocks;
  }
  function drawables(near, t = 0, time = world?.time) {
    if (!(time?.dark > 0.2)) return [];
    const at = still || !Number.isFinite(t) ? 0 : Math.max(0, t);
    const out = [];
    for (const block of blocks ?? layOut()) {
      if (!near(block.box)) continue;
      for (const item of block.items) {
        if (!near(item.box)) continue;
        const there = presence(time, item);
        if (!there) continue;
        const shown = item.show(at, near);
        for (const d of Array.isArray(shown) ? shown : [shown]) {
          if (!d) continue;
          const alpha = quarter((d.alpha ?? 1) * there);
          if (!alpha) continue;
          const { light = [], ...rest } = d;
          out.push({ ...rest, ...(alpha < 1 && { alpha }), ...(light.length && hasPools(world.biome) && { light: light.map((l) => ({ ...l, color: onGround(world.biome, l.color), power: l.power * alpha })) }) });
        }
      }
    }
    return out;
  }
  const standing = () => (blocks ?? layOut()).flatMap((b) => b.items).flatMap((item) => (item.ground ? [item.ground] : []));
  return { drawables, standing };
}
