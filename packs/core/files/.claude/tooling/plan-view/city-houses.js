// Loxper city: the houses, in every environment. Pure painting, no DOM.
//
//   buildingDrawable(building, world, t, { faded })      a house, shop, tower or hall as a drawable

import { BIOMES } from "./city-kit.js";
import { createRandom, gridSurface, hashString, mix, OUTLINE, text, textWidth, withAlpha } from "./world-art.js";
import { SNOW, ball, blit, block, halo, hash8, picture, poly, ramp, ring, smooth, stroke, tube } from "./pixel-kit.js";
import { FRAME_RATE, GOODS, STALL_CLOTH, awning, drum, pictures } from "./city-props.js";

const biomeOf = (world) => BIOMES[world?.biome] ?? BIOMES.meadow;

// The first colour a night building's own dice throw for its signs (see neonTown).
export function signColor(building, biome) {
  const random = createRandom(specOf(building, biome).id);
  random();
  return NEONS[Math.floor(random() * NEONS.length)];
}

// ---------------------------------------------------------------- houses: walls, roofs, windows

// What every builder gets: the box (w, h), floors, a die of its own (seeded), and the moment: `quick` 0-3 for smoke
// and signs, `slow` 0-1 for the window where somebody goes to bed.

// Walls. Each fills a box; under the eaves and on the right they lie in shade.
function plaster(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let i = 0; i < (w * h) / 26; i += 1) l.rect(x + (hash8(i, seed, 1) % w), y + (hash8(i, seed, 2) % h), 2, 1, hash8(i, seed, 3) & 1 ? lt : mix(md, dk, 0.3));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 2, mix(md, dk, 0.8));
}
function brickwork(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let j = 0; j < h; j += 3)
    for (let i = (j / 3) & 1 ? -3 : 0; i < w; i += 6) {
      const n = hash8(i + 9, j, seed) % 9;
      const from = Math.max(0, i);
      const to = Math.min(w, i + 5);
      if (to <= from) continue;
      if (n < 3) l.rect(x + from, y + j, to - from, 2, n === 0 ? lt : mix(md, dk, 0.42));
      if (i + 5 < w && i + 5 >= 0) l.px(x + i + 5, y + j + 1, dk);
    }
  for (let j = 2; j < h; j += 3) l.rect(x, y + j, w, 1, mix(md, dk, 0.55));
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 2, dk);
}
function logwork(l, x, y, w, h, [dk, md, lt]) {
  for (let j = 0; j < h; j += 1) l.rect(x, y + j, w, 1, [lt, md, md, dk][j % 4]);
  for (let j = 0; j < h; j += 4) for (let i = 0; i < 3; i += 1) l.rect(x + 5 + ((hash8(j, i, 7) * (w - 12)) >> 8), y + j + 1, 4, 1, mix(md, dk, 0.4));
  // the ends of the logs at both corners
  for (let j = 0; j < h - 2; j += 4) for (const ex of [x, x + w - 3]) { l.rect(ex, y + j, 3, 3, lt); l.px(ex + 1, y + j + 1, dk); }
  l.rect(x, y, w, 2, dk);
}
function boards(l, x, y, w, h, [dk, md, lt], step = 3, upright = false) {
  l.rect(x, y, w, h, md);
  if (upright) for (let i = 0; i < w; i += step) { l.rect(x + i, y, 1, h, lt); l.rect(x + i + step - 1, y, 1, h, mix(md, dk, 0.6)); }
  else for (let j = 0; j < h; j += step) l.rect(x, y + j + step - 1, w, 1, mix(md, dk, 0.6));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 1, dk);
}

// A window: frame, glass (lit from inside or holding a bit of sky), bars, a sill.
function pane(g, x, y, w, h, { frame = "#6b4226", lit = true, glass = "#ffe07a", dark = "#33415e", bars = true, sill = null } = {}) {
  g.rect(x - 1, y - 1, w + 2, h + 2, frame);
  g.rect(x, y, w, h, lit ? glass : dark);
  if (lit) {
    g.rect(x, y, w, 1, mix(glass, "#ffffff", 0.45));
    g.rect(x, y + h - 1, w, 1, mix(glass, "#e2803a", 0.28));
  } else {
    g.rect(x, y, Math.max(1, w >> 1), 1, mix(dark, "#cfe6ff", 0.55));
    g.px(x, y + 1, mix(dark, "#cfe6ff", 0.4));
  }
  if (bars && w > 3) g.rect(x + (w >> 1), y, 1, h, frame);
  if (bars && h > 5) g.rect(x, y + (h >> 1), w, 1, frame);
  if (sill) g.rect(x - 2, y + h + 1, w + 4, 1, sill);
}
function doorway(g, x, y, w, h, color, { arch = false, frame = OUTLINE, knob = "#ffcf4d", boarded = true, step = "#a39c92" } = {}) {
  const [dk, md, lt] = ramp(color);
  g.rect(x - 1, y - (arch ? 0 : 1), w + 2, h + (arch ? 0 : 1), frame);
  if (arch) g.rect(x + 1, y - 2, w - 2, 2, frame), g.rect(x, y - 1, w, 1, frame);
  g.rect(x, y, w, h, md);
  if (arch) g.rect(x + 1, y - 1, w - 2, 1, md);
  g.rect(x, y, 1, h, lt);
  if (boarded) for (let i = 3; i < w - 1; i += 3) g.rect(x + i, y, 1, h, dk);
  g.rect(x + w - 1, y, 1, h, dk);
  if (knob) g.px(x + w - 3, y + (h >> 1), knob);
  if (step) { g.rect(x - 2, y + h, w + 4, 1, step); g.rect(x - 2, y + h + 1, w + 4, 1, OUTLINE); }
}

// Where the door and the windows go: columns that fit the wall, the door in one of them.
function layout(spec, x, y, w, h, floors, { cell = 13, doorW = 9, doorH = 14, winW = 6, winH = 7, wide = 0 } = {}) {
  const cols = Math.max(1, Math.floor((w - 5) / cell));
  const step = w / cols;
  const door = cols === 1 ? 0 : cols > 2 && spec.chance(0.4) ? cols >> 1 : spec.int(0, cols - 1);
  const floorH = h / floors;
  const out = { wins: [], cols, step };
  for (let f = 0; f < floors; f += 1)
    for (let c = 0; c < cols; c += 1) {
      const cx = x + step * (c + 0.5);
      if (f === 0 && c === door) {
        out.door = { x: Math.round(cx - doorW / 2), y: y + h - doorH, w: doorW, h: doorH };
        continue;
      }
      const base = y + h - floorH * f;
      const ww = f === 0 && wide ? Math.min(wide, Math.round(step) - 5) : winW;
      out.wins.push({ x: Math.round(cx - ww / 2), y: Math.round(base - floorH / 2 - winH / 2 + (f === 0 ? 0.5 : 1)), w: ww, h: winH, floor: f, col: c });
    }
  // one door only, in a wall one column wide: a window beside it is nowhere, that's fine
  return out;
}
// Is a light on? Most are at night; one window changes its mind now and then.
const lights = (spec, i, share) => (i === spec.nightOwl && spec.blinks ? spec.slow === 0 : hash8(i, spec.salt, 31) < share * 256);

// The slope of a roof that faces us: courses of tiles, light at the ridge, dark at the eaves.
function slope(l, x, y, w, h, [dk, md, lt], { inset = 0, course = 4, tile = 5, seed = 0, kind = "tile" } = {}) {
  for (let j = 0; j < h; j += 1) {
    const cut = Math.round(inset * (1 - j / Math.max(1, h - 1)));
    const from = x + cut;
    const to = x + w - cut;
    const row = Math.floor(j / course);
    const inRow = j % course;
    for (let i = from; i < to; i += 1) {
      const u = i - x + (row & 1 ? tile >> 1 : 0);
      const col = Math.floor(u / tile);
      const n = hash8(col, row, seed);
      let color = n < 36 ? lt : n > 214 ? mix(md, dk, 0.45) : md;
      if (kind === "thatch") color = hash8(i, j >> 2, seed) > 176 ? lt : hash8(i, j >> 1, seed + 1) > 190 ? mix(md, dk, 0.55) : md;
      else if (kind === "sheet") color = i % 4 === 0 ? lt : i % 4 === 3 ? mix(md, dk, 0.7) : md;
      else if (kind === "smooth") color = smooth(i, j, 9, seed) > 0.62 ? lt : smooth(i, j * 2, 11, seed + 3) > 0.66 ? mix(md, dk, 0.5) : md;
      else if (inRow === course - 1) color = u % tile === 0 ? md : dk;
      else if (u % tile === 0) color = mix(md, dk, 0.5);
      if (j < 2) color = lt;
      else if (j > h - 3) color = dk;
      else if (i > to - 4 && color !== dk) color = mix(color, dk, 0.5);
      l.px(i, y + j, color);
    }
  }
}
// A roof whose gable faces us: two slopes that run away from us, up the picture.
function gableRoof(l, cx, front, half, rise, depth, [dk, md, lt], { seed = 0, course = 4, kind = "tile", barge = null, thick = 3 } = {}) {
  for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x += 1) {
    const off = Math.abs(x + 0.5 - cx);
    const drop = (off / half) * rise;
    const left = x < cx;
    for (let k = 0; k < depth; k += 1) {
      const row = Math.floor(off / course);
      const n = hash8(row + (left ? 0 : 50), Math.floor((k + (row & 1) * 2) / 5), seed);
      let color = left ? (n < 60 ? mix(md, lt, 0.7) : mix(md, lt, 0.28)) : n < 60 ? md : mix(md, dk, 0.45);
      if (kind !== "smooth") {
        if (Math.floor(off) % course === course - 1) color = left ? mix(md, dk, 0.35) : dk;
        else if ((k + (row & 1) * 2) % 5 === 4) color = left ? md : mix(md, dk, 0.8);
      }
      if (off < 1.2) color = lt;
      l.px(x, Math.round(front + drop) - 1 - k, color);
    }
    if (barge) for (let k = 0; k < thick; k += 1) l.px(x, Math.round(front + drop) + k, k === thick - 1 ? barge[0] : left ? barge[2] : barge[1]);
  }
}
// The wall under such a gable.
function gableWall(l, cx, front, half, rise, bottom, fill) {
  const sheet = gridSurface(l.w, l.h);
  fill(sheet, Math.round(cx - half), Math.round(front), Math.round(half * 2), Math.round(bottom - front));
  for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) {
    const top = Math.round(front + (Math.abs(x + 0.5 - cx) / half) * rise);
    for (let y = Math.max(0, top); y < bottom; y += 1) if (x >= 0 && x < l.w && y < l.h && sheet.data[y * l.w + x]) l.data[y * l.w + x] = sheet.data[y * l.w + x];
  }
}
function chimneyStack(g, x, y, w, h, tones3, { pots = 1, snow = false } = {}) {
  g.part((l) => {
    brickwork(l, x, y, w, h, tones3, x);
    l.rect(x - 1, y, w + 2, 2, tones3[2]);
    for (let i = 0; i < pots; i += 1) l.rect(x + 1 + i * 3, y - 2, 2, 2, "#b5653f");
  });
  if (snow) g.rect(x - 1, y - 1, w + 2, 2, SNOW[2]);
}
// Smoke climbs from a chimney, drifting to the right.
function smoke(g, x, y, quick, [dk, lt] = ["#8b93a3", "#dfe3ea"], size = 1) {
  for (let k = 0; k < 4; k += 1) {
    const age = k + quick / 4;
    const r = (1.2 + age * 0.55) * size;
    const cy = y - 2 - age * 3.6 * size;
    if (cy < -1) continue;
    const a = Math.round((0.72 - age * 0.15) * 20) / 20;
    if (a > 0) ball(g, x + age * 1.7 * size + Math.sin(age * 2), cy, r, r * 0.85, [withAlpha(dk, a), withAlpha(lt, a), withAlpha("#ffffff", a)]);
  }
}
function flowerBox(g, x, y, w, seed, wood = "#7a4a26") {
  g.rect(x, y + 1, w, 2, wood);
  g.rect(x, y + 3, w, 1, OUTLINE);
  for (let i = 0; i < w; i += 1) g.px(x + i, y - (hash8(i, seed, 5) & 1), i % 2 ? "#4f8f3a" : ["#e2443f", "#ffcf4d", "#f6e6c8", "#e08fb4"][hash8(i >> 1, seed, 6) & 3]);
}
// A board with a picture of what's sold here, on an arm or over the door.
const SHOP_SIGNS = {
  meadow: ["BAKERY", "BOOKS", "TOYS", "TAILOR", "CHEESE", "INN", "HERBS", "CLOCKS"], sand: ["SPICES", "RUGS", "LAMPS", "TEA", "DATES", "POTTERY", "SILK", "MAPS"], snow: ["COCOA", "SKIS", "WOOL", "INN", "BREAD", "SLEDS", "FURS", "CANDLES"],
  neon: ["RAMEN", "ARCADE", "NOODLE", "SYNTH", "24/7", "KARAOKE", "BYTES", "SUSHI"], rust: ["BOLTS", "FORGE", "TOOLS", "PARTS", "PUB", "WELDING", "GEARS", "COAL"], harbor: ["FISH", "ROPES", "SAILS", "CAFE", "CHARTS", "NETS", "BAIT", "PAINT"], orbit: ["OXYGEN", "SEEDS", "SUITS", "CAFE", "ROVERS", "LAB", "MAIL", "PLANTS"],
};
function signText(g, str, cx, y, color, maxWidth) {
  let label = str;
  while (label.length > 1 && textWidth(label, "3x5") > maxWidth) label = label.slice(0, -1);
  text(g, label, Math.round(cx - textWidth(label, "3x5") / 2), y, color, { font: "3x5" });
}

// ---------------------------------------------------------------- the river town and the mountain village: gables

const PLASTERS = ["#f0e2c4", "#e9d3a0", "#ecd0bc", "#d8dcc6", "#f4eee0", "#d3b48c", "#c9d3d6"];
const MEADOW_ROOFS = [["#8f3524", "#b5482f", "#cf6548"], ["#4a6472", "#5f7d8c", "#7c9aa8"], ["#6e4a2c", "#8f6540", "#ad8255"], ["#4d6640", "#668552", "#86a56c"], ["#9a7434", "#c29a4c", "#dcb96c"], ["#7a3a3a", "#a04e48", "#bf6e62"]];
const CABINS = ["#8a5a34", "#7a4a30", "#a06e42", "#6e5a4a", "#8f4a34", "#5f6f78"];

function gableTown(g, b, spec) {
  const snowy = b.name === "snow";
  const { w, h, kind } = spec;
  const roof = snowy ? [SNOW[0], SNOW[1], SNOW[2]] : spec.pick(MEADOW_ROOFS);
  const thatch = !snowy && roof[1] === "#c29a4c";
  const wallTone = ramp(snowy ? spec.pick(CABINS) : spec.pick(PLASTERS), snowy ? 0.4 : 0.24, 0.35);
  const trim = snowy ? "#4a2e1a" : spec.pick(["#6b4226", "#6b4226", "#5a3a2a", "#4a5a4a"]);
  const beam = ramp(trim);
  const timbered = !snowy && spec.chance(0.62);
  const door = spec.pick(snowy ? ["#b5402f", "#3d6aa8", "#4a7a5a", "#c98f3a"] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#7a4a26", "#6a4a7a"]);
  const shutters = spec.pick(snowy ? ["#b5402f", "#3f6f52", "#3d6aa8"] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#c98f3a", null]);
  const share = snowy ? 0.86 : 0.6;
  const roofKind = thatch ? "thatch" : "tile";
  const stone = ramp(snowy ? "#8b95a5" : "#a39c92");
  let windowNo = 0;

  const wall = (l, x, y, ww, hh) => {
    if (snowy) logwork(l, x, y, ww, hh, wallTone);
    else plaster(l, x, y, ww, hh, wallTone, spec.salt);
    const base = Math.min(6, Math.round(hh * 0.18));
    brickwork(l, x, y + hh - base, ww, base, stone, 3);
  };
  const frameWork = (x, y, ww, hh, floors, cols, step) => {
    if (!timbered) {
      if (!snowy && floors > 1) for (let f = 1; f < floors; f += 1) g.rect(x + 1, Math.round(y + hh - (hh / floors) * f), ww - 2, 1, wallTone[0]);
      return;
    }
    const base = 5;
    for (let c = 0; c <= cols; c += 1) {
      const px = c === cols ? x + ww - 2 : Math.round(x + c * step);
      g.rect(px, y, 2, hh - base, beam[1]);
      g.rect(px, y, 1, hh - base, beam[2]);
    }
    for (let f = 0; f <= floors; f += 1) {
      const fy = f === 0 ? y + hh - base - 2 : Math.round(y + hh - (hh / floors) * f);
      if (fy >= y - 1) { g.rect(x, Math.max(y, fy), ww, 2, beam[1]); g.rect(x, Math.max(y, fy) + 1, ww, 1, beam[0]); }
    }
  };
  const brace = (x0, y0, x1, y1) => timbered && stroke(g, x0, y0, x1, y1, beam[1]);
  const windows = (list) => {
    for (const p of list) {
      const i = windowNo++;
      const lit = lights(spec, i, share);
      if (shutters && p.w <= 7 && p.h > 5) for (const sx of [p.x - 4, p.x + p.w + 1]) {
        g.rect(sx, p.y - 1, 3, p.h + 2, shutters);
        g.rect(sx, p.y + (p.h >> 1), 3, 1, mix(shutters, "#1c1236", 0.35));
      }
      pane(g, p.x, p.y, p.w, p.h, { frame: trim, lit, glass: b.glass, dark: snowy ? "#4a5f7a" : "#41586e", sill: snowy ? SNOW[2] : wallTone[2] });
      if (!snowy && p.floor > 0 && hash8(i, spec.salt, 8) > 120) flowerBox(g, p.x - 2, p.y + p.h, p.w + 4, i + spec.salt);
    }
  };
  // snow slides: a thick lip at the eaves and ice under it
  const eaves = (x, y, ww) => {
    if (!snowy) return;
    g.part((l) => {
      for (let i = 0; i < ww; i += 1) l.rect(x + i, y - 3, 1, 4 + (hash8((x + i) >> 2, spec.salt, 2) % 3), (x + i) % 9 > 6 ? SNOW[0] : i > ww - 5 ? SNOW[0] : SNOW[1]);
    });
    g.rect(x + 1, y - 3, ww - 3, 2, SNOW[2]);
    for (let i = 3; i < ww - 3; i += 4 + (hash8(i, spec.salt, 4) % 4)) {
      const n = 2 + (hash8(i, spec.salt, 5) % 4);
      const top = y + 2 + (hash8((x + i) >> 2, spec.salt, 2) % 3);
      g.rect(x + i, top, 1, n, "#dff2fb");
      g.px(x + i, top + n - 1, "#a8d4ee");
    }
  };
  const stack = (x, y, tall, always = false) => {
    chimneyStack(g, x, y, 6, tall, snowy ? stone : ramp(spec.pick(["#a86a4a", "#a39c92"])), { pots: snowy ? 0 : 1 + (spec.salt & 1), snow: snowy });
    if (spec.smokes || always) smoke(g, x + 3, y - 1, spec.quick);
  };
  const lanternAt = (x, y) => { g.rect(x, y, 3, 4, "#2b2b36"); g.rect(x + 1, y + 1, 1, 2, "#fff1a8"); };

  if (kind === "tower") return gableTower(g, b, spec, { snowy, roof, wall, wallTone, beam, timbered, door, windows, eaves, stone, frameWork, lanternAt });

  const floors = kind === "hall" ? 2 : Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = kind === "hall" ? Math.round(h * 0.5) : floors === 2 ? Math.min(38, Math.round(h * 0.54)) : Math.min(26, Math.round(h * 0.46));
  const y = h - 1 - wallH; // the wall's top; one px at the bottom is the door's step
  const x = 3;
  const ww = w - 6;
  const roofH = y;
  const front = kind === "house" && (w <= 44 ? spec.chance(0.6) : spec.chance(0.25));
  const wing = !front && w >= 50 && spec.chance(kind === "hall" ? 0.9 : 0.6);

  let plan;
  if (front) {
    // the gable faces the street
    const rise = Math.min(20, Math.round(ww * 0.38));
    const top = Math.max(roofH - rise, Math.round(roofH * 0.45));
    const depth = Math.max(8, top - 2);
    g.part((l) => gableWall(l, w / 2, top, ww / 2, rise, h - 1, wall));
    const inside = h - 1 - (top + rise);
    plan = layout(spec, x, h - 1 - inside, ww, inside, floors, {});
    frameWork(x, h - 1 - inside, ww, inside, floors, plan.cols, plan.step);
    if (timbered) {
      g.rect(Math.round(w / 2) - 1, top + 3, 2, rise - 2, beam[1]);
      brace(w / 2, top + rise - 1, w / 2 - 9, top + rise - 7 + 2);
      brace(w / 2, top + rise - 1, w / 2 + 9, top + rise - 7 + 2);
    }
    windows(plan.wins);
    windows([{ x: Math.round(w / 2) - 3, y: top + Math.round(rise * 0.52), w: 6, h: Math.max(4, Math.min(7, Math.round(rise * 0.42))), floor: 1 }]);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: spec.chance(0.5), frame: beam[0] });
    if (spec.chance(0.5)) lanternAt(plan.door.x + plan.door.w + 2, plan.door.y + 2);
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 2, depth, roof, { seed: spec.salt, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [beam[0], beam[1], beam[2]], thick: snowy ? 5 : 3 }));
    if (snowy) for (let i = 4; i < w - 4; i += 5) {
      const dy = Math.round(top + (Math.abs(i + 0.5 - w / 2) / (w / 2)) * (rise + 2)) + 5;
      g.rect(i, dy, 1, 2 + (hash8(i, spec.salt, 5) & 1), "#dff2fb");
    }
    stack(spec.chance(0.5) ? Math.round(w * 0.68) : Math.round(w * 0.18), Math.max(4, top - Math.round(depth * 0.35)), 9);
  } else {
    const inset = kind === "hall" ? 8 : spec.int(1, 7);
    g.part((l) => wall(l, x, y - 1, ww, wallH + 1));
    const shop = kind === "shop";
    plan = layout(spec, x, y, ww, wallH, floors, shop ? { cell: 20, wide: 14, doorW: 10 } : kind === "hall" ? { cell: 15, doorW: 14, doorH: 17, winH: 9 } : {});
    frameWork(x, y, ww, wallH, floors, plan.cols, plan.step);
    if (timbered && !shop) for (const p of plan.wins) if (p.floor === 0 && hash8(p.col, spec.salt, 9) > 150) brace(p.x - 3, h - 8, p.x + p.w + 2, p.y + p.h + 2);
    windows(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: kind === "hall" || spec.chance(0.35), frame: beam[0] });
    const hangSign = shop && shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy });
    if (!shop && spec.chance(0.45)) lanternAt(plan.door.x - 5, plan.door.y + 2);
    g.part((l) => {
      slope(l, 0, 0, w, roofH + 3, roof, { inset, seed: spec.salt, kind: snowy ? "smooth" : roofKind, course: thatch ? 9 : 4 });
      if (snowy) for (let i = 0; i < w * roofH / 60; i += 1) {
        const sx = hash8(i, spec.salt, 1) * w >> 8;
        const sy = 3 + ((hash8(i, spec.salt, 2) * (roofH - 4)) >> 8);
        if (l.get(sx, sy)) l.rect(sx, sy, Math.min(5, w - 5 - sx), 1, i & 1 ? SNOW[0] : SNOW[2]);
      }
    });
    if (snowy) {
      // where the snow slid off, the shingles show
      const px = spec.int(8, Math.max(9, w - 26));
      if (spec.chance(0.55)) {
        for (let j = 0; j < 7; j += 1) g.rect(px + (j % 3), roofH - 9 + j, 12 - (j % 2) * 2, 1, j % 3 === 2 ? "#4a2e1a" : "#7a5232");
        g.rect(px, roofH - 10, 12, 1, SNOW[0]);
      }
    } else { g.rect(inset + 1, 1, w - inset * 2 - 2, 1, mix(roof[2], "#ffffff", 0.3)); }
    eaves(0, roofH + 2, w);
    if (wing) {
      // a gable built onto the front
      const half = kind === "hall" ? Math.round(w * 0.17) : Math.min(15, Math.round(w * 0.24));
      const cx = kind === "hall" ? Math.round(w / 2) : spec.chance(0.5) ? half + 3 : w - half - 3;
      const rise = Math.round(half * 0.85);
      const top = Math.max(7, roofH - rise + (floors === 2 ? 2 : -1));
      g.part((l) => gableWall(l, cx, top, half - 2, rise, roofH + (floors === 2 ? 5 : 3), (sheet, ...at) => (snowy ? boards(sheet, ...at, wallTone, 4, true) : plaster(sheet, ...at, wallTone, 2))));
      if (kind === "hall") {
        g.part((l) => ball(l, cx, top + rise * 0.72, 5.4, 5.4, ["#d9c7a2", "#fff6dc", "#ffffff"]));
        g.rect(cx, Math.round(top + rise * 0.72) - 4, 1, 4, OUTLINE);
        g.rect(cx, Math.round(top + rise * 0.72), 3, 1, OUTLINE);
      }
      else windows([{ x: cx - 3, y: Math.round(top + rise * 0.5), w: 6, h: 6, floor: 1 }]);
      g.part((l) => gableRoof(l, cx, top, half, rise + 1, Math.max(6, Math.min(top - 1, Math.round(rise * 0.9))), roof, { seed: spec.salt + 1, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [beam[0], beam[1], beam[2]], thick: snowy ? 4 : 2 }));
    } else if (kind !== "hall" && roofH > 22 && w >= 40 && spec.chance(0.6)) {
      // dormers
      for (const at of w > 54 ? [0.28, 0.72] : [0.5]) {
        const cx = Math.round(w * at);
        const top = Math.round(roofH * 0.42);
        g.part((l) => plaster(l, cx - 4, top + 3, 9, 8, wallTone));
        windows([{ x: cx - 2, y: top + 5, w: 5, h: 5, floor: 1 }]);
        g.part((l) => gableRoof(l, cx + 0.5, top, 7, 5, 6, roof, { kind: "smooth", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : [roof[0], roof[1], roof[2]], thick: 2 }));
      }
    }
    if (kind !== "hall" || snowy || spec.chance(0.5)) stack(Math.round(w * (spec.chance(0.5) ? 0.76 : 0.14)), Math.max(4, Math.round(roofH * 0.2)), Math.round(roofH * 0.34) + 4);
    if (kind === "hall") {
      if (!snowy) for (const at of [0.2, 0.8]) { // banners
        const bx = Math.round(w * at) - 3;
        g.part((l) => {
          l.rect(bx, y + 2, 7, 15, spec.salt & 1 ? "#e2443f" : "#3f6a8a");
          l.rect(bx + 3, y + 2, 1, 13, "#ffcf4d");
          l.rect(bx + 3, y + 16, 1, 1, "#f0e2c4");
        });
      } else balcony(g, 6, y + Math.round(wallH * 0.42), w - 12, wallTone);
    } else if (kind === "house" && snowy && floors === 2 && spec.chance(0.7)) balcony(g, 5, y + Math.round(wallH * 0.47), w - 10, wallTone);
    if (hangSign) hangSign();
  }
  // something by the wall, where there's neither door nor window
  const lean = spec.int(0, 5);
  const side = spec.chance(0.5) ? 1 : w - 11;
  const free = (from, to) => [plan.door, ...plan.wins.filter((p) => p.floor === 0)].every((p) => p.x + p.w + 1 < from || p.x - 1 > to);
  if (kind === "house" && free(side, side + 9)) {
    if (snowy && lean < 3) g.part((l) => {
      for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) {
        l.rect(side + i * 3, h - 4 - j * 3, 3, 3, "#c08a54");
        l.px(side + i * 3 + 1, h - 3 - j * 3, "#7d5230");
      }
    });
    else if (snowy) { g.part((l) => { l.rect(side + 3, h - 18, 2, 17, "#c0392f"); l.rect(side + 6, h - 18, 2, 17, "#c0392f"); }); }
    else if (lean < 2) g.part((l) => { ball(l, side + 4.5, h - 5, 4.5, 4, ramp("#4a8f38"), 0.8, spec.salt); });
    else if (lean === 2) g.part((l) => { l.rect(side + 1, h - 9, 7, 8, "#9a6436"); l.rect(side + 1, h - 7, 7, 1, "#4a4f5a"); l.rect(side + 1, h - 4, 7, 1, "#4a4f5a"); });
    // ivy
    else if (lean === 3) for (let j = 0; j < 26; j += 1) for (let i = 0; i < 5; i += 1) if (hash8(i, j, spec.salt) > 70 + j * 5) g.rect((side < 9 ? 3 : w - 8) + i, h - 3 - j, 1, 1, hash8(j, i, 3) & 1 ? "#4a8f38" : "#6faf4a");
  }
  return g;
}

function balcony(g, x, y, w, tone3) {
  g.part((l) => { l.rect(x, y, w, 2, tone3[2]); l.rect(x, y + 6, w, 2, tone3[1]); for (let i = x; i < x + w; i += 3) l.rect(i, y + 2, 2, 4, tone3[1]); });
  g.rect(x + 1, y - 1, w - 2, 1, SNOW[2]);
}

// The ground floor of a shop: a big window with goods, an awning, the name.
function shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy }) {
  const [ca, cb] = spec.pick(STALL_CLOTH[b.name]);
  const goods = spec.pick(GOODS[b.name]);
  const base = y + wallH;
  for (const p of plan.wins) if (p.floor === 0) {
    const wy = base - 15;
    pane(g, p.x, wy, p.w, 10, { frame: "#4a2e1a", lit: true, glass: "#ffefb0", bars: false, sill: "#c9a878" });
    for (let i = 1; i < p.w - 2; i += 4) {
      g.rect(p.x + i, wy + 6 - (i & 1), 3, 4 + (i & 1), goods[(i >> 2) % 3]);
      g.px(p.x + i, wy + 6 - (i & 1), mix(goods[(i >> 2) % 3], "#ffffff", 0.5));
    }
  }
  const ay = base - 22;
  g.part((l) => awning(l, x - 2, ay, ww + 4, 7, ca, cb, spec.int(4, 6)));
  if (snowy) g.rect(x - 1, ay - 1, ww + 2, 2, SNOW[2]);
  const label = spec.pick(SHOP_SIGNS[b.name]);
  const sw = Math.min(ww - 4, textWidth(label, "3x5") + 8);
  const sx = Math.round(x + ww / 2 - sw / 2);
  const sy = ay - 9;
  // the caller hangs the board once the roof is on: over a low shop it covers the eaves
  return () => {
  g.part((l) => { l.rect(sx, sy, sw, 9, spec.salt & 1 ? "#6b3f22" : "#2f4a44"); l.rect(sx, sy, sw, 1, "#c9a24a"); l.rect(sx, sy + 8, sw, 1, "#c9a24a"); });
  signText(g, label, sx + sw / 2, sy + 2, "#fff1a8", sw - 4);
  };
}

// A tall one: a town house on narrow ground, or the clock tower.
function gableTower(g, b, spec, kit) {
  const { w, h } = spec;
  const { snowy, roof, wall, wallTone, beam, timbered, door, windows, eaves, stone, frameWork, lanternAt } = kit;
  const clock = spec.chance(0.55);
  if (clock) {
    // stone below, a clock, an open belfry, a steep roof
    const body = w - 14;
    const x = 7;
    const roofH = Math.round(h * 0.3);
    const masonry = snowy ? stone : ramp(spec.pick(["#b9b2a8", "#c9b594", "#a8a49c"]));
    const top = roofH + 2;
    g.part((l) => { brickwork(l, x - 3, h - 22, body + 6, 21, masonry, spec.salt); });
    g.part((l) => { brickwork(l, x, top, body, h - 20 - top, masonry, spec.salt); l.rect(x, top + 24, body, 2, masonry[2]); l.rect(x, top + 26, body, 1, masonry[0]); });
    g.rect(x - 3, h - 23, body + 6, 2, masonry[2]);
    const cx = w / 2;
    // the belfry's arches
    for (const at of [cx - 9, cx + 3]) {
      g.rect(at, top + 6, 6, 13, "#2a2438");
      g.rect(at + 1, top + 5, 4, 1, "#2a2438");
      g.part((l) => { ball(l, at + 3, top + 12, 2.4, 2.6, ["#9a6c1f", "#d9a13a", "#ffe07a"]); });
    }
    const cy = top + 36;
    g.part((l) => ball(l, cx, cy, 8, 8, ["#d9c7a2", "#fff6dc", "#ffffff"]));
    ring(g, cx, cy, 8, 8, "#c9a24a", 1.4);
    for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) g.px(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), OUTLINE);
    stroke(g, cx - 0.5, cy - 0.5, cx - 0.5, cy - 5, OUTLINE);
    stroke(g, cx - 0.5, cy - 0.5, cx + 3, cy + 1, OUTLINE);
    for (let wy = cy + 14; wy < h - 32; wy += 15) windows([{ x: Math.round(cx) - 2, y: wy, w: 5, h: 8, floor: 1 }]);
    doorway(g, Math.round(cx) - 6, h - 17, 12, 16, door, { arch: true, frame: masonry[0] });
    lanternAt(Math.round(cx) - 12, h - 14);
    g.part((l) => {
      for (let j = 0; j < roofH; j += 1) {
        const half = 1 + ((body / 2 + 3) * j) / roofH;
        for (let i = Math.round(cx - half); i < Math.round(cx + half); i += 1) {
          const s = (i + 0.5 - cx) / half;
          l.px(i, j + 5 - 0, j % 4 === 3 && !snowy ? roof[0] : s < -0.25 ? roof[2] : s > 0.3 ? roof[0] : roof[1]);
        }
      }
    });
    eaves(x - 3, roofH + 4, body + 6);
    g.part((l) => { l.rect(Math.round(cx) - 1, 0, 2, 7, "#d9a13a"); l.rect(Math.round(cx) + 1, 1, 5, 3, "#e2443f"); });
    return g;
  }
  const floors = Math.max(3, Math.min(5, spec.floors || 3));
  const rise = 16;
  const top = Math.round(h * 0.2);
  const x = 4;
  const ww = w - 8;
  g.part((l) => gableWall(l, w / 2, top, ww / 2, rise, h - 1, wall));
  const wallH = h - 1 - top - rise;
  const plan = layout(spec, x, top + rise, ww, wallH, floors, { cell: 14, winH: 8 });
  frameWork(x, top + rise, ww, wallH, floors, plan.cols, plan.step);
  if (timbered) for (let f = 1; f < floors; f += 1) for (const c of [0, plan.cols - 1]) {
    const fy = Math.round(h - 1 - (wallH / floors) * f);
    const cx = Math.round(x + plan.step * c);
    stroke(g, c ? cx + plan.step - 2 : cx + 2, fy - 2, c ? cx + plan.step - 6 : cx + 6, fy - 6, beam[1]);
  }
  windows(plan.wins);
  windows([{ x: Math.round(w / 2) - 4, y: top + 8, w: 8, h: 7, floor: 1 }]);
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: true, frame: beam[0] });
  if (snowy) for (let f = 1; f < floors; f += 1) balcony(g, x + 1, Math.round(h - 1 - (wallH / floors) * f) - 1, ww - 2, wallTone);
  g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 2, Math.max(8, top - 4), roof, { seed: spec.salt, kind: snowy ? "smooth" : "tile", barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : beam, thick: snowy ? 5 : 3 }));
  chimneyStack(g, Math.round(w * 0.72), 5, 6, 12, snowy ? stone : ramp("#a86a4a"), { snow: snowy });
  if (spec.smokes) smoke(g, Math.round(w * 0.72) + 3, 4, spec.quick);
  return g;
}
  // a rug over the wall: broad stripes, so it never reads as a face
  const rug = (x, y, n) => {
    g.rect(x - 1, y - 1, 10, 1, wood);
    g.rect(x, y, 8, n, cloth[0]);
    for (const [at, color] of [[1, cloth[1]], [3, "#e0a63a"], [n - 4, "#e0a63a"], [n - 2, cloth[1]]]) g.rect(x + 1, y + at, 6, 1, color);
    for (let i = 1; i < 7; i += 1) g.px(x + i, y + (n >> 1) - 1 + ((i >> 1) & 1), cloth[1]);
    g.rect(x + 7, y, 1, n, mix(cloth[0], "#1c1236", 0.3));
    for (let i = 0; i < 8; i += 2) g.px(x + i, y + n, cloth[1]);
  };

// ---------------------------------------------------------------- the desert: mud walls, flat roofs, domes, cloth

const MUDS = ["#ecd3a4", "#e4c08a", "#f0dcb8", "#d9a878", "#e8c89c", "#f4ead2"];
function adobe(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const n = hash8((x + i) >> 1, y + j, seed);
    if (n < 10) l.px(x + i, y + j, mix(md, dk, 0.35));
    else if (n > 246) l.px(x + i, y + j, lt);
  }
  // the foot of the wall is worn, the corners rounded by hands and wind
  for (let i = 0; i < w; i += 1) l.rect(x + i, y + h - 3 - (hash8(i >> 2, seed, 3) & 1), 1, 4, mix(md, dk, 0.45));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
}
// A roof you can walk on: a lit floor inside a low wall.
function terrace(l, x, y, w, h, [dk, md, lt], { crenel = 0, seed = 0 } = {}) {
  l.rect(x, y, w, h, lt);
  l.rect(x + 2, y + 2, w - 4, Math.max(1, h - 4), mix(md, dk, 0.22));
  l.rect(x + 2, y + 2, w - 4, 1, mix(md, dk, 0.75));
  l.rect(x + 2, y + 2, 1, Math.max(1, h - 4), mix(md, dk, 0.55));
  for (let i = 0; i < (w * h) / 60; i += 1) l.rect(x + 3 + ((hash8(i, seed, 1) * (w - 7)) >> 8), y + 3 + ((hash8(i, seed, 2) * Math.max(1, h - 6)) >> 8), 2, 1, md);
  if (crenel) for (let i = x; i < x + w - 1; i += crenel) l.rect(i, y - 2, crenel >> 1, 2, lt);
}
function archWindow(g, x, y, w, h, { frame, lit, glass, dark, lattice }) {
  g.rect(x - 1, y, w + 2, h + 1, frame);
  g.rect(x, y - 1, w, 1, frame);
  g.rect(x, y, w, h, lit ? glass : dark);
  if (lit) g.rect(x, y, w, 1, mix(glass, "#ffffff", 0.4));
  if (lattice) for (let j = 0; j < h; j += 1) for (let i = (j & 1); i < w; i += 2) g.px(x + i, y + j, frame);
}

function mudTown(g, b, spec) {
  const { w, h, kind } = spec;
  const wall = ramp(spec.pick(MUDS), 0.27, 0.42);
  const accent = spec.pick([b.roof, b.roof, b.roof2, ["#d9a24a", "#b07a2a", "#f1c97a"], ["#6a8f5a", "#4d6f42", "#8fb47a"]]);
  const dome = [accent[1], accent[0], accent[2]];
  const wood = "#7a4a26";
  const door = spec.pick(["#2d6f7e", "#3d8fa0", "#a34f2a", "#6b4a8a", "#5a7a4a"]);
  const cloth = spec.pick(STALL_CLOTH.sand);
  const glassOf = (i, share = 0.5) => ({ frame: wall[0], lit: lights(spec, i, share), glass: b.glass, dark: "#4a3a3a" });
  let no = 0;
  const windowsOf = (list, lattice = 0.4) => {
    for (const p of list) { const i = no++; archWindow(g, p.x, p.y, p.w, p.h, { ...glassOf(i), lattice: p.floor > 0 && hash8(i, spec.salt, 9) < lattice * 256 }); }
  };
  const beams = (x, y, ww) => { for (let i = x + 4; i < x + ww - 3; i += 6) { g.rect(i, y, 2, 2, wood); g.px(i, y + 2, wall[0]); } };
  const tiles = (x, y, ww) => {
    g.rect(x, y, ww, 3, accent[0]);
    for (let i = x + 1; i < x + ww - 1; i += 4) { g.px(i + 1, y, accent[2]); g.rect(i, y + 1, 3, 1, accent[2]); g.px(i + 1, y + 2, accent[2]); }
  };
  const cupola = (cx, base, rx, ry, colors = dome) => {
    g.part((l) => {
      l.rect(Math.round(cx - rx), base - 2, Math.round(rx * 2), 4, wall[1]);
      l.rect(Math.round(cx - rx), base - 2, Math.round(rx * 2), 1, wall[2]);
      for (let y = Math.floor(base - 2 - ry); y < base - 2; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - base + 2) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const lum = -dx * 0.55 - dy * 0.6;
        l.px(x, y, lum > 0.62 ? colors[2] : lum > -0.02 ? colors[1] : colors[0]);
      }
    });
    // ribs, and a golden knob
    for (const k of [-0.5, 0, 0.5]) for (let y = Math.round(base - 2 - ry * Math.sqrt(1 - (k * 0.7) ** 2)); y < base - 2; y += 2) g.px(Math.round(cx + k * rx * Math.sqrt(Math.max(0, 1 - ((y - base + 2) / ry) ** 2)) - 0.5), y, colors[0]);
    g.part((l) => { l.rect(Math.round(cx) - 1, Math.round(base - ry - 6), 1, 4, "#d9a13a"); l.rect(Math.round(cx) - 2, Math.round(base - ry - 5), 3, 2, "#ffcf4d"); });
  };
  const roofLife = (x, y, ww, hh) => {
    // what people keep on their roofs
    const what = spec.int(0, 5);
    if (what === 0 && ww > 26) { // washing on a line
      g.rect(x + 3, y - 3, 1, hh, wood); g.rect(x + ww - 5, y - 3, 1, hh, wood); g.rect(x + 3, y - 2, ww - 8, 1, "#f8ecd0");
      for (let i = 0; i < (ww - 14) / 6; i += 1) g.rect(x + 6 + i * 6, y - 1, 4, 5 - (i & 1), ["#f8ecd0", cloth[0], "#3d8fa0", "#e0a63a"][(i + spec.salt) & 3]);
    } else if (what === 1) for (let i = 0; i < 3; i += 1) g.part((l) => ball(l, x + 7 + i * 6, y + 3, 2.6, 3, ramp(["#b5622f", "#c97f4e", "#8f5a3a"][i])));
    else if (what === 2) g.part((l) => { l.rect(x + 5, y, ww >> 1, 6, cloth[0]); for (let i = 0; i < ww >> 1; i += 4) l.rect(x + 5 + i, y, 2, 6, cloth[1]); });
    // a wind catcher
    else if (what === 3) g.part((l) => {
      l.rect(x + ww - 14, y - 4, 8, 10, wall[1]);
      l.rect(x + ww - 14, y - 4, 8, 1, wall[2]);
      for (const i of [0, 3, 6]) l.rect(x + ww - 13 + i, y - 2, 1, 5, "#5a3a24");
    });
    else if (what === 4) for (const i of [6, 11]) g.part((l) => { l.rect(x + i, y + 2, 4, 3, "#b5622f"); ball(l, x + i + 2, y, 2.6, 2.4, ramp("#6f9a42"), 0.8, i); });
  };
  const rug = (x, y, n) => {
    const field = mix(cloth[0], "#1c1236", 0.12);
    g.rect(x - 1, y - 1, 10, 1, wood);
    g.rect(x, y, 8, n, field);
    for (const ry of [y, y + n - 1]) g.rect(x, ry, 8, 1, cloth[0]);
    for (let j = 1; j < n - 1; j += 2) { g.px(x, y + j, cloth[1]); g.px(x + 7, y + j, cloth[1]); }
    for (let j = 2; j < n - 2; j += 1) {
      const half = 3 - Math.abs(((j - 2) % 6) - 3);
      if (half > 0) g.rect(x + 4 - half, y + j, half * 2, 1, (j - 2) % 6 === 3 ? "#ffe07a" : cloth[1]);
    }
    for (let i = 0; i < 8; i += 2) g.px(x + i, y + n, cloth[1]);
  };
  const bare = (plan, from, to) => [plan.door, ...plan.wins].every((p) => p.x + p.w + 2 < from || p.x - 2 > to);

  if (kind === "tower") {
    if (spec.chance(0.36)) {
      // a slender round tower with a gallery, on a square foot
      const cx = w / 2;
      const r = Math.min(13, Math.round(w * 0.22));
      const foot = Math.round(h * 0.26);
      const deck = Math.round(h * 0.34);
      const headH = deck - 27;
      g.part((l) => { adobe(l, 4, h - foot, w - 8, foot - 1, wall, spec.salt); terrace(l, 4, h - foot - 6, w - 8, 9, wall, { crenel: 6, seed: spec.salt }); });
      g.part((l) => {
        tube(l, Math.round(cx - r), deck, r * 2, h - foot - deck + 1, wall);
        for (let y = deck + 9; y < h - foot - 4; y += 13) {
          l.rect(Math.round(cx - r), y, r * 2, 2, accent[1]);
          l.rect(Math.round(cx - r), y, r, 1, accent[2]);
          l.rect(Math.round(cx + r * 0.4), y, Math.round(r * 0.6), 2, accent[0]);
        }
      });
      for (let y = deck + 14, i = 0; y < h - foot - 9; y += 13, i += 1) archWindow(g, Math.round(cx) - 2 + (i & 1 ? 3 : -3), y, 3, 6, glassOf(i));
      g.part((l) => tube(l, Math.round(cx - r + 4), deck - 16, r * 2 - 8, 14, wall));
      for (const at of [-4, 1]) {
        g.rect(Math.round(cx) + at, deck - 13, 3, 9, spec.slow && spec.blinks ? "#4a3020" : b.glass);
        g.px(Math.round(cx) + at + 1, deck - 14, "#4a3020");
      }
      g.part((l) => {
        tube(l, Math.round(cx - r - 3), deck - 3, r * 2 + 6, 5, wall);
        for (let i = Math.round(cx - r - 3); i < cx + r + 3; i += 3) l.rect(i, deck - 7, 1, 4, wall[2]);
        l.rect(Math.round(cx - r - 3), deck - 8, r * 2 + 6, 1, wall[2]);
      });
      cupola(cx, deck - 14, r - 2, Math.max(8, Math.min(r + 1, headH)));
      doorway(g, Math.round(cx) - 5, h - 18, 11, 16, door, { arch: true, frame: wall[0] });
      for (const sx of [9, w - 14]) archWindow(g, sx, h - 17, 5, 8, { ...glassOf(sx), lattice: true });
      tiles(5, h - foot + 3, w - 10);
      return g;
    }
    // a tall house of mud with white lace around its windows, or a wind tower
    const roofH = 12;
    const bodyY = spec.chance(0.5) ? 22 : 10;
    const x = 4;
    const ww = w - 8;
    if (bodyY > 12) {
      g.part((l) => { adobe(l, x + 8, 6, ww - 16, 24, wall, 4); terrace(l, x + 8, 2, ww - 16, 7, wall, { crenel: 5 }); });
      for (let i = x + 11; i < x + ww - 11; i += 5) g.rect(i, 12, 3, 8, "#4a3020");
    }
    g.part((l) => {
      adobe(l, x, bodyY + roofH - 2, ww, h - 1 - bodyY - roofH + 2, wall, spec.salt);
      terrace(l, x, bodyY, ww, roofH, wall, { crenel: 6, seed: spec.salt });
    });
    const floors = Math.max(3, spec.floors || 4);
    const wy = bodyY + roofH;
    const plan = layout(spec, x, wy, ww, h - 1 - wy, floors, { cell: 12, winW: 5, winH: 8, doorW: 11, doorH: 16 });
    const lace = mix(wall[2], "#ffffff", 0.5);
    for (let f = 1; f < floors; f += 1) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      for (let i = x + 1; i < x + ww - 2; i += 1) g.px(i, fy + ((i >> 1) & 1), lace);
      g.rect(x + 1, fy + 3, ww - 3, 1, wall[0]);
    }
    for (const p of plan.wins) {
      g.rect(p.x - 2, p.y - 2, p.w + 4, 1, lace);
      g.rect(p.x - 2, p.y - 1, 1, p.h + 2, lace);
      g.rect(p.x + p.w + 1, p.y - 1, 1, p.h + 2, lace);
    }
    windowsOf(plan.wins, 0.3);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { arch: true, frame: wall[0] });
    tiles(x, bodyY + roofH, ww);
    const rugAt = [x + 4, x + ww - 13, Math.round(w / 2) - 4].find((at) => bare(plan, at, at + 7));
    if (rugAt !== undefined) rug(rugAt, bodyY + roofH + 6, 18);
    return g;
  }
  if (kind === "hall") {
    // the caravanserai: a great arch between two wings, domes over it
    const roofH = Math.round(h * 0.3);
    const wingY = roofH + 2;
    g.part((l) => { adobe(l, 1, wingY + 8, w - 2, h - 10 - wingY, wall, spec.salt); terrace(l, 1, wingY, w - 2, 11, wall, { crenel: 6, seed: spec.salt }); });
    const cx = w / 2;
    const pw = Math.round(w * 0.32);
    cupola(w * 0.17, wingY + 6, 11, 11);
    cupola(w * 0.83, wingY + 6, 11, 11);
    cupola(cx, wingY + 2, Math.min(20, pw * 0.5), Math.min(wingY - 6, 19), spec.chance(0.5) ? [b.roof2[1], b.roof2[0], b.roof2[2]] : dome);
    g.part((l) => { adobe(l, Math.round(cx - pw / 2), wingY - 1, pw, h - wingY, wall, 7); l.rect(Math.round(cx - pw / 2), wingY - 1, pw, 2, wall[2]); });
    tiles(Math.round(cx - pw / 2) + 1, wingY + 3, pw - 2);
    g.part((l) => {
      const aw = pw - 14;
      const top = wingY + 14;
      l.rect(Math.round(cx - aw / 2), top + 6, aw, h - 1 - top - 6, "#5a3a24");
      ball(l, cx, top + 7, aw / 2, 7, ["#5a3a24", "#5a3a24", "#5a3a24"]);
    }, { outline: accent[0] });
    const dw = pw - 20;
    g.rect(Math.round(cx - dw / 2), h - 19, dw, 18, "#ffcf6b");
    g.rect(Math.round(cx - dw / 2), h - 19, dw, 4, "#e08a3a");
    for (const side of [-1, 1]) for (let k = 0; k < 2; k += 1) {
      const ax = Math.round(cx + side * (pw / 2 + 9 + k * 13)) - 4;
      if (ax < 4 || ax > w - 13) continue;
      g.rect(ax - 1, h - 21, 10, 20, wall[0]);
      g.rect(ax, h - 20, 8, 19, k ^ (spec.salt & 1) ? "#5a3a24" : door);
      g.rect(ax + 1, h - 22, 6, 2, wall[0]);
      if (k ^ (spec.salt & 1)) g.rect(ax + 1, h - 9, 6, 6, GOODS.sand[spec.salt % 3][k]);
      else g.rect(ax + 4, h - 20, 1, 19, mix(door, "#1c1236", 0.4));
    }
    beams(3, wingY + 13, Math.round(cx - pw / 2) - 4);
    beams(Math.round(cx + pw / 2) + 1, wingY + 13, Math.round(w / 2 - pw / 2) - 6);
    return g;
  }
  // houses and shops: one or two blocks, stepped, often with a dome
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const shop = kind === "shop";
  const stepped = floors === 2 || (w >= 44 && spec.chance(0.5));
  const lowTop = Math.round(h * (stepped ? 0.46 : 0.3));
  const deck = Math.round(Math.min(18, h * 0.24));
  if (stepped) {
    // the upper room stands back on one side of the terrace
    const uw = Math.round((w - 4) * (0.48 + spec.next() * 0.16));
    const ux = spec.chance(0.5) ? 2 : w - 2 - uw;
    const uy = lowTop - 14;
    const top = Math.max(spec.chance(0.45) ? 15 : 3, uy - 14);
    g.part((l) => { adobe(l, ux, top + 6, uw, lowTop - top + 2, wall, 5); terrace(l, ux, top, uw, 9, wall, { crenel: spec.chance(0.4) ? 5 : 0 }); });
    if (top > 12) cupola(ux + uw / 2, top + 5, Math.min(10, uw * 0.36), Math.min(top - 3, 9));
    windowsOf([{ x: ux + 5, y: lowTop - 9 + 2, w: 5, h: 7, floor: 1 }, ...(uw > 26 ? [{ x: ux + uw - 11, y: lowTop - 9 + 2, w: 5, h: 7, floor: 1 }] : [])], 0.5);
    g.part((l) => {
      adobe(l, 1, lowTop + deck - 4, w - 2, h - lowTop - deck + 3, wall, spec.salt);
      terrace(l, 1, lowTop, w - 2, deck, wall, { crenel: spec.chance(0.3) ? 6 : 0, seed: spec.salt });
    });
    const freeX = ux === 2 ? ux + uw + 1 : 3;
    if (w - uw > 18) roofLife(freeX, lowTop + 4, w - uw - 5, deck - 4);
  } else {
    const hasDome = spec.chance(0.6);
    g.part((l) => {
      adobe(l, 1, lowTop + deck - 6, w - 2, h - lowTop - deck + 5, wall, spec.salt);
      terrace(l, 1, lowTop, w - 2, deck, wall, { crenel: spec.chance(0.35) ? 5 : 0, seed: spec.salt });
    });
    if (hasDome) cupola(w / 2 + (w > 40 ? spec.int(-7, 7) : 0), lowTop + 9, Math.min(15, w * 0.32), Math.min(lowTop + 3, 15), spec.chance(0.5) ? dome : [wall[0], wall[1], wall[2]]);
    else roofLife(3, lowTop + 4, w - 6, deck - 4);
  }
  const wy = lowTop + deck;
  const plan = layout(spec, 1, wy, w - 2, h - 1 - wy, 1, { cell: shop ? 20 : 14, winW: 6, winH: 8, doorW: 10, doorH: 15 });
  windowsOf(plan.wins, 0.2);
  doorway(g, plan.door.x, Math.max(wy + 2, plan.door.y), plan.door.w, Math.min(plan.door.h, h - 3 - wy), door, { arch: true, frame: wall[0], boarded: spec.chance(0.5) });
  beams(2, wy + 1, w - 4);
  if (shop) {
    const ay = h - 25;
    for (const p of plan.wins) {
      g.rect(p.x - 5, h - 14, 16, 12, wall[0]);
      g.rect(p.x - 4, h - 13, 14, 5, "#4a3020");
      const goods = spec.pick(GOODS.sand);
      for (let i = 0; i < 3; i += 1) poly(g, [[p.x - 5 + i * 5, h - 6], [p.x - 2.5 + i * 5, h - 12], [p.x + i * 5, h - 6]], goods[i]);
      g.rect(p.x - 5, h - 6, 16, 2, "#a5743f");
    }
    // cloth stretched over the street on two poles
    g.part((l) => {
      for (let i = 0; i < w - 4; i += 1) {
        const sag = Math.round(Math.sin((i / (w - 5)) * Math.PI) * 3);
        l.rect(2 + i, ay + sag, 1, 7, Math.floor(i / 6) & 1 ? cloth[1] : cloth[0]);
        l.px(2 + i, ay + sag + 6, mix(Math.floor(i / 6) & 1 ? cloth[1] : cloth[0], "#1c1236", 0.3));
      }
    });
    g.rect(2, ay, 1, 24, wood);
    g.rect(w - 3, ay, 1, 24, wood);
  } else {
    if (spec.chance(0.55)) { // an awning over the door
      const ax = plan.door.x - 4;
      const ay = Math.max(wy + 1, plan.door.y - 7);
      g.part((l) => { for (let i = 0; i < plan.door.w + 8; i += 1) l.rect(ax + i, ay, 1, 5, Math.floor(i / 3) & 1 ? cloth[1] : cloth[0]); });
    }
    const rugAt = [4, w - 13, plan.door.x - 11, plan.door.x + 13].find((at) => at > 2 && at < w - 11 && bare(plan, at, at + 7));
    if (rugAt !== undefined && h - wy > 22) rug(rugAt, wy + 4, 15);
    if (spec.chance(0.6)) g.part((l) => {
      const px = plan.door.x > w / 2 ? 5 : w - 6;
      ball(l, px, h - 4.5, 3.2, 3.6, ramp("#b5622f"));
      l.rect(Math.round(px) - 1, h - 10, 3, 2, "#c97f4e");
    });
  }
  if (spec.chance(0.4)) tiles(1, wy - 2, w - 2);
  return g;
}

// ---------------------------------------------------------------- the night city: slabs, lit windows, signs

const NEONS = ["#ff5fa2", "#6ff0dc", "#ffe07a", "#9d7bff", "#ff8a5a", "#7dff9a"];
const GLYPHS = [["###", "#.#", "###"], ["#.#", "###", "..#"], ["###", ".#.", "#.#"], ["#..", "###", "#.#"], [".#.", "###", ".#."], ["##.", ".##", "##."], ["#.#", "#.#", "###"]];

function neonTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const wall = ramp(spec.pick(["#3b3460", "#2f3a5e", "#46305e", "#2b3f52", "#4a3350", "#353a4a"]), 0.4, 0.2);
  const top = [mix(wall[0], "#0c0a1a", 0.3), wall[1], mix(wall[2], "#ffffff", 0.06)];
  const c1 = spec.pick(NEONS);
  let c2 = spec.pick(NEONS);
  if (c2 === c1) c2 = NEONS[(NEONS.indexOf(c1) + 2) % NEONS.length];
  const flick = quick === 1; // a tired tube
  let no = 0;
  const slab3 = (x, y, ww, roofD, bottom) => g.part((l) => {
    l.rect(x, y + roofD, ww, bottom - y - roofD, wall[1]);
    l.rect(x, y + roofD, 1, bottom - y - roofD, wall[2]);
    l.rect(x + ww - 3, y + roofD, 3, bottom - y - roofD, wall[0]);
    l.rect(x, y, ww, roofD, mix(top[0], wall[1], 0.45));
    l.rect(x, y, ww, 1, top[2]);
    l.rect(x, y, 1, roofD, top[2]);
    l.rect(x + ww - 1, y, 1, roofD, wall[0]);
    l.rect(x, y + roofD - 1, ww, 1, top[2]);
    l.rect(x, y + roofD, ww, 1, wall[0]);
  });
  // rows of windows: some offices never sleep
  const grid = (x, y, ww, hh, { cw = 4, ch = 3, gx = 3, gy = 4, share = 0.5 } = {}) => {
    const cols = Math.max(1, Math.floor((ww + gx) / (cw + gx)));
    const rows = Math.max(1, Math.floor((hh + gy) / (ch + gy)));
    const ox = x + Math.floor((ww - (cols * (cw + gx) - gx)) / 2);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
      const i = no++;
      const on = lights(spec, i, share);
      const tint = hash8(i, spec.salt, 12);
      const color = tint < 170 ? "#ffe07a" : tint < 215 ? mix(c1, "#ffffff", 0.35) : "#bfe6ff";
      const px = ox + c * (cw + gx);
      const py = y + r * (ch + gy);
      g.rect(px, py, cw, ch, on ? color : "#1a1733");
      if (on) {
        g.rect(px, py + ch - 1, cw, 1, mix(color, "#c2603a", 0.35));
        if (tint % 7 === 0) g.rect(px + 1, py + 1, 1, ch - 1, "#5a4a3a");
      } else g.px(px, py, "#3a3766");
    }
  };
  const tube1 = (x, y, ww, hh, color, on = true) => { g.rect(x, y, ww, hh, on ? mix(color, "#ffffff", 0.25) : mix(color, "#1a1733", 0.65)); };
  // an upright sign with characters nobody here can read, but everybody understands
  const upright = (x, y, hh, color, on = true) => {
    g.part((l) => { l.rect(x, y, 7, hh, "#14102a"); });
    for (const [rx, ry, rw, rh] of [[x, y, 7, 1], [x, y + hh - 1, 7, 1], [x, y, 1, hh], [x + 6, y, 1, hh]]) g.rect(rx, ry, rw, rh, on ? color : mix(color, "#14102a", 0.6));
    for (let k = 0; k * 5 + 7 < hh; k += 1) {
      const glyph = GLYPHS[(spec.salt + k * 3) % GLYPHS.length];
      glyph.forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && g.px(x + 2 + i, y + 3 + k * 5 + j, on ? "#ffffff" : mix(color, "#14102a", 0.4))));
    }
    if (on) halo(g, x + 3.5, y + hh / 2, hh * 0.55, color, 0.1);
  };
  const roofStuff = (x, y, ww, d) => {
    const items = spec.int(1, ww > 40 ? 4 : 2);
    for (let i = 0; i < items; i += 1) {
      const px = x + 3 + Math.floor(((i + 0.2 + spec.next() * 0.5) / items) * (ww - 16));
      const what = spec.int(0, 5);
      if (what === 0) g.part((l) => {
        block(l, px, y + d - 11, 10, 9, 3, ramp("#5f5a80"));
        l.rect(px + 2, y + d - 6, 6, 1, "#2a2546");
        l.rect(px + 2, y + d - 4, 6, 1, "#2a2546");
      });
      else if (what === 1) g.part((l) => {
        l.rect(px + 1, y + d - 4, 1, 3, "#8b919b");
        l.rect(px + 7, y + d - 4, 1, 3, "#8b919b");
        tube(l, px, y + d - 13, 9, 9, ramp("#6a5a50"));
        ball(l, px + 4.5, y + d - 13, 4.5, 2, ramp("#7a6a60"));
      });
      else if (what === 2) {
        g.rect(px + 3, y + d - 16, 1, 14, "#8b87b0");
        g.rect(px + 1, y + d - 13, 5, 1, "#8b87b0");
        g.rect(px + 2, y + d - 10, 3, 1, "#8b87b0");
        g.rect(px + 3, y + d - 17, 1, 1, quick & 1 ? "#ff4a5a" : "#7a2a3a");
      }
      else if (what === 3) g.part((l) => { ball(l, px + 5, y + d - 8, 4.5, 4, ramp("#a9a5c9")); l.rect(px + 4, y + d - 5, 2, 3, "#5f5a80"); });
      else if (what === 4) {
        g.part((l) => l.rect(px, y + d - 5, 11, 3, "#2f6a5a"));
        for (let k = 0; k < 5; k += 1) g.rect(px + 1 + k * 2, y + d - 7 - (k & 1), 1, 3, k & 1 ? "#4fae7a" : "#2f8f7a");
      }
      else g.part((l) => { l.rect(px, y + d - 10, 9, 8, wall[2]); l.rect(px + 2, y + d - 7, 4, 5, "#14102a"); });
    }
  };
  const hologram = (cx, cy, r, color) => {
    const what = spec.int(0, 2);
    for (let y = Math.max(0, Math.round(cy - r)); y < cy + r; y += 1) for (let x = Math.max(0, Math.round(cx - r)); x < Math.min(w, cx + r); x += 1) {
      const dx = (x + 0.5 - cx) / r;
      const dy = (y + 0.5 - cy) / r;
      let hit;
      if (what === 0) hit = Math.abs(dx * dx + (dy * 1) ** 2 - 0.6) < 0.24; // a ring
      else if (what === 1) hit = Math.abs(dy) < 0.55 * Math.max(0, 0.85 - Math.abs(dx)) || (dx > 0.55 && Math.abs(dy) < (dx - 0.5) * 1.1); // a fish
      else hit = Math.abs(dx) + Math.abs(dy) < 0.85; // a diamond
      if (hit && (y + quick) % 3 !== 2) g.px(x, y, withAlpha(y + quick & 1 ? color : mix(color, "#ffffff", 0.4), 0.8));
    }
    halo(g, cx, cy, r * 1.25, color, 0.12);
  };
  const street = (x, y, ww, hh) => {
    // the ground floor: glass, light, a door that slides
    const doorAt = spec.chance(0.5) ? x + ww - 14 : x + 3;
    g.rect(x + 1, y, ww - 3, hh, "#14102a");
    const warm = spec.pick(["#ffd98a", "#ffc0d8", "#c8fff4", "#fff1a8"]);
    for (let i = x + 2; i < x + ww - 7; i += 8) if (Math.abs(i - doorAt) > 7 || i + 7 < doorAt) {
      g.rect(i, y + 2, 7, hh - 5, warm);
      g.rect(i, y + 2, 7, 2, mix(warm, "#ffffff", 0.6));
      g.rect(i + 1 + (hash8(i, spec.salt, 3) & 3), y + hh - 8, 2, 5, mix(warm, "#1c1236", 0.62));
      g.rect(i + 5, y + hh - 6, 1, 3, mix(warm, "#1c1236", 0.5));
    }
    g.rect(doorAt, y + 1, 10, hh - 1, "#2a2546");
    g.rect(doorAt + 1, y + 2, 8, hh - 3, mix(warm, "#5fa8c8", 0.45));
    g.rect(doorAt + 5, y + 2, 1, hh - 3, "#2a2546");
    g.rect(doorAt, y, 10, 1, c2);
  };

  if (kind === "tower") {
    const roofD = 9;
    const setbacks = h > 118 ? 2 : spec.chance(0.6) ? 1 : 0;
    let x = 3;
    let ww = w - 6;
    const crown = spec.int(0, 2);
    const head = 12;
    // from the top down: each block a little wider than the one above
    const blocks = [];
    let y = head;
    for (let i = 0; i <= setbacks; i += 1) {
      const cut = (setbacks - i) * 5;
      const part = i === setbacks ? h - 1 : Math.round(head + ((h - head) * (i + 1) * (0.62 / (setbacks + 1))));
      blocks.push({ x: x + cut, y, ww: ww - cut * 2, bottom: part + (i === setbacks ? 0 : roofD) });
      y = part;
    }
    if (crown === 0) { g.rect(Math.round(w / 2) - 1, 1, 2, head + 2, "#8b87b0"); g.rect(Math.round(w / 2) - 1, 0, 2, 2, quick & 1 ? "#ff4a5a" : "#7a2a3a"); }
    for (const [i, bl] of blocks.entries()) {
      slab3(bl.x, bl.y, bl.ww, roofD, bl.bottom);
      if (i === 0) { if (crown === 1) hologram(w / 2, 10, 10, c1); else if (crown === 2) roofStuff(bl.x, bl.y, bl.ww, roofD); }
      tube1(bl.x, bl.y + roofD - 1, bl.ww, 1, c1, i > 0 || !flick);
      const lower = i === blocks.length - 1;
      const gy = bl.y + roofD + 4;
      grid(bl.x + 4, gy, bl.ww - 9, (lower ? h - 22 : bl.bottom - roofD - 2) - gy, spec.style === 0 ? { cw: 3, ch: 4, gx: 2, gy: 3, share: 0.55 } : spec.style === 1 ? { cw: bl.ww - 11, ch: 2, gx: 0, gy: 4, share: 0.62 } : { cw: 5, ch: 4, gx: 3, gy: 4, share: 0.48 });
    }
    // a column of light down one corner
    const edge = spec.chance(0.5) ? 4 : w - 7;
    const last = blocks[blocks.length - 1];
    for (let yy = last.y + roofD + 1; yy < h - 18; yy += 1) if ((yy + quick * 3) % 12 !== 0) g.px(edge, yy, c2);
    if (spec.chance(0.7)) upright(edge < 9 ? w - 12 : 6, last.y + roofD + 6, Math.min(37, h - 34 - last.y), c2, !flick);
    street(3, h - 16, w - 6, 15);
    tube1(3, h - 18, w - 6, 2, c1);
    return g;
  }
  const shop = kind === "shop";
  const roofD = Math.round(h * (kind === "hall" ? 0.3 : 0.32));
  const y0 = kind === "hall" ? 8 : 6;
  slab3(1, y0, w - 2, roofD, h - 1);
  roofStuff(2, y0, w - 4, roofD);
  if (kind === "hall") {
    // the arena: a wide front, a moving band of light, a sign the size of a house
    const label = spec.pick(["ARENA", "MEGAPLEX", "SKY MALL", "TERMINAL"]);
    const sw = textWidth(label) + 14;
    const sx = Math.round(w / 2 - sw / 2);
    const sy = y0 + roofD - 7;
    street(2, h - 18, w - 4, 17);
    for (let i = 0; i < w - 6; i += 1) g.rect(3 + i, h - 21, 1, 2, ((i >> 2) + quick) & 1 ? c1 : c2);
    grid(7, y0 + roofD + 8, w - 15, h - 30 - y0 - roofD, { cw: 6, ch: 4, gx: 3, gy: 3, share: 0.5 });
    g.part((l) => l.rect(sx, sy, sw, 15, "#14102a"));
    for (const [rx, ry, rw, rh] of [[sx, sy, sw, 1], [sx, sy + 14, sw, 1], [sx, sy, 1, 15], [sx + sw - 1, sy, 1, 15]]) g.rect(rx, ry, rw, rh, c2);
    text(g, label, sx + 7, sy + 4, flick ? mix(c1, "#14102a", 0.45) : mix(c1, "#ffffff", 0.35));
    halo(g, w / 2, sy + 7, 26, c1, 0.09);
    return g;
  }
  const label = spec.pick(SHOP_SIGNS.neon);
  if (shop) {
    street(2, h - 17, w - 4, 16);
    const sy = h - 28;
    grid(6, y0 + roofD + 3, w - 14, sy - y0 - roofD - 5, { cw: 5, ch: 4, gx: 3, gy: 3, share: 0.5 });
    g.part((l) => l.rect(3, sy, w - 6, 9, "#14102a"));
    g.rect(3, sy + 8, w - 6, 1, c1);
    g.rect(3, sy, w - 6, 1, c1);
    signText(g, label, w / 2 - (spec.chance(0.5) ? 5 : 0), sy + 2, flick ? mix(c1, "#14102a", 0.4) : "#ffffff", w - 14);
    halo(g, w / 2, sy + 4, w * 0.4, c1, 0.1);
    if (spec.chance(0.6)) upright(w - 9, y0 + roofD + 2, 24, c2, quick !== 2);
    if (spec.chance(0.5)) { // lanterns
      for (let i = 8; i < w - 8; i += 10) { g.rect(i, h - 18, 1, 2, "#16121f"); g.rect(i - 1, h - 16, 3, 3, "#ff6a4a"); g.px(i, h - 15, "#ffd08a"); }
    }
    return g;
  }
  // flats: windows with lives behind them, balconies, machines
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wy = y0 + roofD;
  const plan = layout(spec, 1, wy, w - 2, h - 1 - wy, floors, { cell: 12, winW: 7, winH: 6, doorW: 9, doorH: 14 });
  for (const p of plan.wins) {
    const i = no++;
    const on = lights(spec, i, 0.62);
    const color = hash8(i, spec.salt, 4) > 60 ? "#ffe07a" : mix(c1, "#ffffff", 0.3);
    pane(g, p.x, p.y, p.w, p.h, { frame: "#1c1832", lit: on, glass: color, dark: "#1d1b3c", bars: hash8(i, 2, spec.salt) > 128 });
    if (p.floor > 0 && hash8(i, spec.salt, 5) > 130) {
      g.part((l) => { l.rect(p.x - 2, p.y + p.h + 1, p.w + 4, 2, wall[2]); });
      g.rect(p.x - 1, p.y + p.h - 2, 1, 3, wall[2]);
      g.rect(p.x + p.w, p.y + p.h - 2, 1, 3, wall[2]);
    }
    else if (hash8(i, spec.salt, 6) > 170) { g.part((l) => { l.rect(p.x + 1, p.y + p.h + 1, 6, 4, "#8b87b0"); l.rect(p.x + 2, p.y + p.h + 2, 3, 2, "#4a4668"); }); }
  }
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, mix(c2, "#2a2546", 0.55), { frame: "#14102a", boarded: false, knob: c1, step: "#544b86" });
  g.rect(plan.door.x - 2, plan.door.y - 3, plan.door.w + 4, 1, flick ? mix(c1, "#14102a", 0.5) : c1);
  tube1(1, wy - 1, w - 2, 1, c2);
  // pipes and cables down the wall
  const pipe = spec.chance(0.5) ? 3 : w - 7;
  g.rect(pipe, wy + 1, 2, h - wy - 2, "#544b86");
  g.rect(pipe + 1, wy + 1, 1, h - wy - 2, "#231f3a");
  if (spec.chance(0.6)) upright(pipe < 9 ? w - 9 : 2, wy - 8, Math.min(27, h - wy - 10), c1, !flick);
  return g;
}

// ---------------------------------------------------------------- the foundry town: brick, iron sheet, pipes, smoke

const BRICKS = ["#9a5a38", "#a86442", "#8a4e34", "#b07048", "#7f5040"];
const SHEETS = [["#50545c", "#6b7079", "#8b919b"], ["#843c14", "#a8501e", "#c96a30"], ["#4a5a52", "#647a6e", "#86a092"], ["#5a4a42", "#776458", "#9a8676"], ["#6a5a2a", "#8f7d3f", "#b5a35c"]];

function foundryTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const wall = ramp(spec.pick(BRICKS), 0.36, 0.26);
  const roof = spec.pick(SHEETS);
  const iron = ramp("#4a4f5a");
  const lit = (i, share = 0.7) => ({ frame: "#2f2a2c", lit: lights(spec, i, share), glass: b.glass, dark: "#3a3f4a" });
  let no = 0;
  const panes = (list) => { for (const p of list) { pane(g, p.x, p.y, p.w, p.h, { ...lit(no++), sill: wall[2] }); g.rect(p.x - 1, p.y - 2, p.w + 2, 1, wall[0]); } };
  const pipeV = (x, y0, y1) => {
    g.rect(x - 1, y0, 4, y1 - y0, OUTLINE);
    g.rect(x, y0, 2, y1 - y0, "#8b919b");
    g.rect(x + 1, y0, 1, y1 - y0, "#50545c");
    for (let y = y0 + 3; y < y1 - 1; y += 9) { g.rect(x - 1, y, 4, 2, "#aab1ba"); g.rect(x - 1, y + 2, 4, 1, OUTLINE); }
  };
  const patches = (x, y, ww, hh) => {
    for (let i = 0; i < 3; i += 1) if (spec.chance(0.6)) {
      const px = x + 3 + spec.int(0, Math.max(1, ww - 18));
      const py = y + 2 + spec.int(0, Math.max(1, hh - 11));
      const c = spec.pick(SHEETS);
      for (let k = 0; k < 11; k += 1) g.rect(px + k, py, 1, 7, c[[2, 1, 1, 0][k % 4]]);
      g.rect(px, py + 6, 11, 1, c[0]);
      g.px(px + 1, py + 1, "#dfe4ea");
      g.px(px + 9, py + 1, "#dfe4ea");
    }
  };
  const tallStack = (x, y, sw, bottom, size = 1.2) => {
    g.part((l) => {
      brickwork(l, x, y, sw, bottom - y, wall, 9);
      l.rect(x - 1, y, sw + 2, 3, wall[2]);
      l.rect(x, y + 6, sw, 2, "#3a3f47");
      l.rect(x + 2, y, sw - 4, 1, "#1c120c");
    });
    if (spec.smokes) smoke(g, x + sw / 2, y, quick, ["#5a4a44", "#8f7f78"], size);
  };
  const gear = (cx, cy, r, color) => {
    g.part((l) => {
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 + (quick * Math.PI) / 16;
        l.rect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3, color);
      }
      ball(l, cx + 0.5, cy + 0.5, r, r, ramp(color));
    });
    ball(g, cx + 0.5, cy + 0.5, r * 0.42, r * 0.42, [wall[0], wall[0], wall[1]]);
  };
  const roller = (x, y, dw, dh, open) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#2b1c12");
    if (open) { // the furnace inside
      g.rect(x, y, dw, dh, "#5a2410");
      g.rect(x + 2, y + 5, dw - 4, dh - 5, ["#ff8a1a", "#ff9a2a", "#ffa83a", "#ff9a2a"][quick]);
      g.rect(x + 5, y + 9, dw - 10, dh - 9, "#ffd35c");
      g.rect(x, y, dw, 5, "#6b7079");
      for (let j = 1; j < 5; j += 2) g.rect(x, y + j, dw, 1, "#50545c");
      halo(g, x + dw / 2, y + dh - 3, dw * 0.85, "#ff9a1a", 0.14);
    } else { g.rect(x, y, dw, dh, "#6b7079"); for (let j = 2; j < dh; j += 3) g.rect(x, y + j, dw, 1, "#50545c"); g.rect(x, y, dw, 1, "#8b919b"); g.rect(x + (dw >> 1) - 2, y + dh - 3, 4, 1, "#2b1c12"); }
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 3, (i >> 1) & 1 ? "#ffcf4d" : "#2b1c12");
  };
  // sawteeth: each a slope of sheet and a face of glass
  const teeth = (x, y, ww, hh, n) => {
    const tw = ww / n;
    g.part((l) => {
      for (let k = 0; k < n; k += 1) for (let i = Math.round(x + k * tw); i < Math.round(x + (k + 1) * tw); i += 1) {
        const u = (i - (x + k * tw)) / tw;
        const top = Math.round(y + (1 - u) * hh * 0.62);
        const glass = u > 0.8;
        for (let j = top; j < y + hh; j += 1) l.px(i, j, glass ? (j - top < 2 ? roof[2] : (j - top) % 6 === 5 ? "#3a3f47" : i % 3 === 0 ? "#6f98a8" : j < y + hh * 0.5 ? "#cfeaf2" : "#9fd3e4") : j - top < 1 ? roof[2] : (i + k) % 4 === 0 ? roof[2] : (i + k) % 4 === 3 ? mix(roof[1], roof[0], 0.6) : roof[1]);
      }
    });
    for (let k = 1; k < n; k += 1) g.rect(Math.round(x + k * tw), y + 2, 1, hh - 2, OUTLINE);
  };

  if (kind === "hall") {
    const roofH = Math.round(h * 0.36);
    const y = 12;
    const wy = y + roofH;
    tallStack(spec.chance(0.5) ? 7 : w - 17, 6, 10, wy, 1.3);
    if (w > 100) tallStack(Math.round(w * 0.42), 11, 8, wy, 1);
    g.part((l) => brickwork(l, 2, wy - 1, w - 4, h - wy, wall, spec.salt));
    teeth(1, y + 6, w - 2, roofH - 4, Math.max(3, Math.round(w / 28)));
    g.rect(2, wy + 3, w - 4, 2, wall[2]);
    g.rect(2, wy + 5, w - 4, 1, wall[0]);
    const dw = Math.min(30, Math.round(w * 0.27));
    const dx = Math.round(w / 2 - dw / 2);
    roller(dx, h - 23, dw, 22, spec.chance(0.7));
    gear(Math.round(w / 2), wy + 8, 7, "#ffcf4d");
    for (const side of [0, 1]) {
      const x0 = side ? dx + dw + 7 : 7;
      const room = side ? w - 7 - x0 : dx - 7 - x0;
      const n = Math.max(1, Math.floor(room / 13));
      for (let i = 0; i < n; i += 1) {
        const wx = Math.round(x0 + (room / n) * (i + 0.5) - 4);
        const o = lit(no++, 0.8);
        g.part((l) => { l.rect(wx, wy + 11, 8, h - wy - 20, o.lit ? "#ffb54d" : "#46505e"); });
        for (let j = 0; j < h - wy - 20; j += 4) g.rect(wx, wy + 11 + j, 8, 1, "#2f2a2c");
        g.rect(wx + 3, wy + 11, 1, h - wy - 20, "#2f2a2c");
        g.rect(wx, wy + 11, 8, 1, o.lit ? "#ffe0a0" : "#7f93a8");
      }
    }
    pipeV(4, wy + 6, h - 1);
    g.rect(6, wy + 8, dx - 6, 1, OUTLINE);
    return g;
  }
  if (kind === "tower") {
    if (spec.style === 0) {
      // the water tower: a tank on iron legs, a hut under it
      const r = w / 2 - 3;
      const tankH = Math.round(h * 0.36);
      const ty = 16;
      g.part((l) => {
        for (const [x0, x1] of [[w * 0.26, 7], [w * 0.74, w - 8]]) stroke(l, x0, ty + tankH, x1, h - 3, iron[1], 3);
        stroke(l, w / 2, ty + tankH, w / 2, h - 3, iron[0], 4);
      });
      for (let y = ty + tankH + 12; y < h - 14; y += 18) {
        g.rect(10, y, w - 20, 1, "#8b919b");
        stroke(g, 12, y, w - 12, y + 17, "#50545c");
        stroke(g, w - 12, y, 12, y + 17, "#50545c");
      }
      g.part((l) => {
        for (let x = Math.round(w / 2 - r); x < w / 2 + r; x += 1) {
          const dx = (x + 0.5 - w / 2) / r;
          const low = Math.sqrt(1 - dx * dx) * 5;
          l.rect(x, ty, 1, Math.round(tankH + low), dx < -0.6 ? roof[2] : dx > 0.45 ? roof[0] : roof[1]);
        }
      });
      for (const y of [ty + 8, ty + tankH - 8]) for (let x = Math.round(w / 2 - r); x < w / 2 + r; x += 1) {
        const dx = (x + 0.5 - w / 2) / r;
        g.px(x, Math.round(y + Math.sqrt(1 - dx * dx) * 4), roof[0]);
      }
      g.part((l) => {
        for (let j = 0; j < 14; j += 1) {
          const half = (r + 1) * (j / 13);
          for (let x = Math.round(w / 2 - half); x < w / 2 + half; x += 1) l.px(x, 4 + j, (x + 0.5 - w / 2) / half < -0.2 ? "#9aa0a8" : (x + 0.5 - w / 2) / half > 0.4 ? "#4a4f5a" : "#6b7079");
        }
        l.rect(Math.round(w / 2) - 1, 0, 2, 5, "#8b919b");
      });
      signText(g, spec.pick(["No 4", "RUST", "H2O", "WORKS"]), w / 2, ty + Math.round(tankH / 2), "#fff1d0", r * 2 - 8);
      g.part((l) => {
        brickwork(l, Math.round(w / 2) - 11, h - 24, 22, 23, wall, 2);
        l.rect(Math.round(w / 2) - 13, h - 27, 26, 4, roof[1]);
        l.rect(Math.round(w / 2) - 13, h - 27, 26, 1, roof[2]);
      });
      doorway(g, Math.round(w / 2) - 5, h - 15, 9, 14, "#3a3f47", { frame: "#2b1c12" });
      return g;
    }
    // a tall works building with a tank on top
    const top = 22;
    const roofD = 9;
    g.part((l) => {
      brickwork(l, 4, top + roofD - 1, w - 8, h - top - roofD, wall, spec.salt);
      l.rect(3, top, w - 6, roofD, mix(wall[0], "#3a3f47", 0.5));
      l.rect(3, top, w - 6, 2, wall[2]);
      l.rect(3, top + roofD - 1, w - 6, 2, wall[2]);
    });
    g.part((l) => { tube(l, 9, 8, 16, 18, roof); l.rect(8, 7, 18, 3, roof[2]); for (const x of [10, 23]) l.rect(x, 26, 1, 3, "#3a3f47"); });
    tallStack(w - 18, 9, 8, top + 7, 1.1);
    const floors = Math.max(3, spec.floors || 4);
    const wy = top + roofD + 2;
    const plan = layout(spec, 4, wy, w - 8, h - 1 - wy, floors, { cell: 14, winW: 8, winH: 9, doorW: 12, doorH: 15 });
    for (let f = 1; f < floors; f += 1) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      g.rect(5, fy, w - 10, 1, wall[0]);
      g.rect(5, fy - 1, w - 10, 1, wall[2]);
    }
    panes(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, "#50545c", { frame: "#2b1c12" });
    pipeV(spec.chance(0.5) ? 6 : w - 10, wy - 4, h - 1);
    // the outside stairs
    for (let f = 1; f < floors; f += 1) if (spec.chance(0.5)) {
      const fy = Math.round(h - 1 - ((h - 1 - wy) / floors) * f);
      g.part((l) => l.rect(8, fy + 1, w - 18, 2, "#8b919b"));
    }
    return g;
  }
  const shop = kind === "shop";
  const floors = shop ? 1 : Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(38, Math.round(h * 0.55)) : Math.round(h * (shop ? 0.52 : 0.46));
  const y = h - 1 - wallH;
  if (shop) {
    g.part((l) => brickwork(l, 2, y - 1, w - 4, wallH + 1, wall, spec.salt));
    teeth(1, 4, w - 2, y - 2, Math.max(2, Math.round(w / 32)));
    const dw = Math.round(w * 0.38);
    const left = spec.chance(0.5);
    roller(left ? 7 : w - 7 - dw, h - 19, dw, 18, spec.chance(0.35));
    const rest = left ? 12 + dw : 5;
    const room = w - dw - 17;
    pane(g, rest + 1, h - 17, Math.max(7, Math.min(12, room - 12)), 9, { ...lit(no++, 0.8), bars: true });
    doorway(g, rest + Math.max(9, Math.min(14, room - 10)), h - 15, 8, 14, spec.pick(["#3a5a5a", "#7d4629", "#50545c"]), { frame: "#2b1c12" });
    g.part((l) => {
      l.rect(5, y + 2, w - 10, 9, "#2b2420");
      for (let i = 5; i < w - 5; i += 1) if (((i + y) >> 2) & 1) { l.px(i, y + 2, "#ffcf4d"); l.px(i, y + 10, "#ffcf4d"); }
    });
    signText(g, spec.pick(SHOP_SIGNS.rust), w / 2, y + 4, "#ffcf4d", w - 16);
    if (spec.chance(0.5)) gear(w - 10, y - 2, 5, "#aab1ba");
    return g;
  }
  const front = spec.chance(w < 46 ? 0.55 : 0.25);
  if (front) {
    const rise = Math.min(16, Math.round(w * 0.28));
    const top = Math.max(12, y - rise);
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, h - 1, (sheet, ...at) => brickwork(sheet, ...at, wall, spec.salt)));
    const inside = h - 1 - top - rise;
    const plan = layout(spec, 3, h - 1 - inside, w - 6, inside, floors, { winW: 6, winH: 8 });
    panes(plan.wins);
    panes([{ x: Math.round(w / 2) - 3, y: top + 7, w: 6, h: 5 }]);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, spec.pick(["#3a5a5a", "#50545c", "#7a3a2a", "#8f7d3f"]), { frame: wall[0] });
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 1, Math.max(8, top - 3), roof, { seed: spec.salt, course: 4, barge: ["#2f2a2c", "#50545c", "#8b919b"], thick: 2 }));
    chimneyStack(g, Math.round(w * 0.7), Math.max(5, top - 9), 7, 13, wall, { pots: 2 });
    if (spec.smokes) smoke(g, Math.round(w * 0.7) + 3, Math.max(5, top - 9) - 1, quick, ["#5a4a44", "#8f7f78"]);
    pipeV(spec.chance(0.5) ? 4 : w - 7, y + 4, h - 1);
    return g;
  }
  g.part((l) => brickwork(l, 3, y - 1, w - 6, wallH + 1, wall, spec.salt));
  const plan = layout(spec, 3, y, w - 6, wallH, floors, { winW: 6, winH: 8 });
  if (floors === 2) { g.rect(4, Math.round(h - 1 - wallH / 2), w - 8, 1, wall[2]); g.rect(4, Math.round(h - wallH / 2), w - 8, 1, wall[0]); }
  panes(plan.wins);
  doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, spec.pick(["#3a5a5a", "#50545c", "#7a3a2a", "#8f7d3f"]), { frame: wall[0] });
  const flat = spec.chance(0.35);
  if (flat) {
    g.part((l) => {
      l.rect(1, 9, w - 2, y - 6, mix(wall[0], "#3a3f47", 0.55));
      l.rect(1, 9, w - 2, 2, wall[2]);
      l.rect(1, y, w - 2, 3, wall[1]);
      l.rect(1, y, w - 2, 1, wall[2]);
    });
    g.part((l) => {
      const tx = spec.int(4, Math.max(5, w - 26));
      tube(l, tx, 3, 15, Math.max(10, y - 9), ramp("#7d5230"));
      for (let j = 7; j < y - 6; j += 6) l.rect(tx, j, 15, 1, "#3a3f47");
      ball(l, tx + 7.5, 4, 7.5, 3, roof);
    });
  } else {
    g.part((l) => slope(l, 0, 6, w, y - 3, roof, { inset: spec.int(0, 5), seed: spec.salt, kind: "sheet" }));
    patches(4, 9, w - 8, y - 10);
    // streaks of rust
    for (let i = 0; i < 2; i += 1) if (spec.chance(0.7)) g.rect(4 + spec.int(0, w - 14), 8 + spec.int(0, 3), 2, Math.max(4, y - 13), mix(roof[1], "#8f4a1c", 0.45));
  }
  chimneyStack(g, spec.chance(0.5) ? w - 13 : 6, 4, 7, Math.max(10, Math.round(y * 0.55)), wall, { pots: 2 });
  if (spec.smokes) smoke(g, (spec.salt & 1 ? w - 10 : 10), 3, quick, ["#5a4a44", "#8f7f78"]);
  if (spec.chance(0.6)) pipeV(plan.door.x > w / 2 ? 5 : w - 8, y + 4, h - 1);
  return g;
}

// ---------------------------------------------------------------- the port: painted boards, sheet roofs, containers

const PAINTS = ["#d5dde0", "#c8402e", "#2f6fa8", "#e0b84a", "#4f8f7a", "#e8a07a", "#7f93a8", "#f0ead8"];

function portTown(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const paint = spec.pick(PAINTS);
  const wall = ramp(paint, 0.3, 0.38);
  const roof = spec.pick([[b.roof[1], b.roof[0], b.roof[2]], [b.roof2[1], b.roof2[0], b.roof2[2]], ["#4a5560", "#66727c", "#8b979f"], ["#3f6a5a", "#578a74", "#7cac96"], ["#8a6a3a", "#b08d52", "#d0b074"]]);
  const white = "#f2f7f8";
  const trim = paint === "#d5dde0" || paint === "#f0ead8" ? "#2f5fb3" : white;
  const door = spec.pick(["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#4a5560"]);
  let no = 0;
  const glazed = (i, share = 0.34) => ({ frame: trim, lit: lights(spec, i, share), glass: "#ffe9a8", dark: "#3f6f8a" });
  const panes = (list, share) => { for (const p of list) pane(g, p.x, p.y, p.w, p.h, { ...glazed(no++, share), sill: trim }); };
  const lifeRing = (cx, cy) => {
    g.part((l) => ring(l, cx, cy, 4.4, 4.4, "#e2604d", 2));
    for (const [dx, dy] of [[0, -3.5], [0, 3], [-3.5, 0], [3, 0]]) g.rect(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), 1, 1, white);
  };
  const floats = (x, y) => {
    g.rect(x, y, 8, 1, "#8f6f3f");
    for (let j = 1; j < 9; j += 1) for (let i = (j & 1); i < 8; i += 2) g.px(x + i, y + j, "#c8a46a");
    for (const [i, c] of [[1, "#e2604d"], [4, "#ffcf4d"], [6, "#2f5fb3"]]) g.part((l) => ball(l, x + i + 0.5, y + 9.5, 1.6, 1.8, ramp(c)));
  };
  const seams = (x, y, ww, hh, inset = 0) => g.part((l) => { // a sheet roof that falls towards us
    for (let j = 0; j < hh; j += 1) {
      const cut = Math.round(inset * (1 - j / hh));
      for (let i = x + cut; i < x + ww - cut; i += 1) {
        const m = (i - x) % 5;
        l.px(i, y + j, j < 2 ? roof[2] : j > hh - 3 ? roof[0] : m === 0 ? roof[2] : m === 4 ? mix(roof[1], roof[0], 0.75) : j % 13 === 12 ? mix(roof[1], roof[0], 0.35) : roof[1]);
      }
    }
  });
  const container = (x, y, cw, ch, color, tag) => g.part((l) => {
    const c = ramp(color, 0.32, 0.25);
    l.rect(x, y, cw, 4, c[2]);
    l.rect(x, y + 4, cw, ch - 4, c[1]);
    for (let i = x + 1; i < x + cw - 1; i += 3) l.rect(i, y + 6, 1, ch - 8, c[0]);
    l.rect(x, y + 4, cw, 1, c[0]);
    l.rect(x + cw - 1, y + 4, 1, ch - 4, c[0]);
    l.rect(x, y + ch - 1, cw, 1, c[0]);
    if (tag) { l.rect(x + 4, y + 8, textWidth(tag, "3x5") + 4, 7, c[1]); text(l, tag, x + 6, y + 9, white, { font: "3x5" }); }
  });

  if (kind === "tower") {
    if (spec.style === 0) {
      // boxes from everywhere, as high as the crane reaches
      const colors = ["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#7f93a8", "#d5dde0", "#e07a3a"];
      const rows = Math.max(4, Math.floor((h - 16) / 19));
      const rh = (h - 14) / rows;
      const tags = ["LX 04", "MAERA", "NORD", "KITO", "OSLO", "77-B"];
      for (let r = rows - 1; r >= 0; r -= 1) {
        const y = Math.round(h - 1 - (r + 1) * rh);
        const split = hash8(r, spec.salt, 3) > 150 && r < rows - 1;
        const shift = r === rows - 1 ? spec.int(0, 8) : 0;
        if (split) {
          container(2, y, (w >> 1) - 3, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 1) % 7], null);
          container((w >> 1) + 1, y, (w >> 1) - 3, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 2) % 7], null);
        }
        else container(2 + shift, y, w - 4 - shift, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 1) % 7], tags[hash8(r, spec.salt, 4) % tags.length]);
      }
      // somebody lives in the lowest one
      doorway(g, 6, h - 14, 8, 13, "#4a5560", { frame: OUTLINE });
      pane(g, w - 20, h - 12, 11, 6, glazed(no++, 0.9));
      g.part((l) => {
        l.rect(w - 6, 12, 1, h - 14, "#8b9698");
        l.rect(w - 3, 12, 1, h - 14, "#8b9698");
        for (let y = 14; y < h - 3; y += 4) l.rect(w - 6, y, 4, 1, "#c3cbca");
      });
      return g;
    }
    // the harbour master's tower
    const cx = w / 2;
    const headY = 14;
    const base = h - 30;
    g.part((l) => { boards(l, Math.round(cx) - 11, headY + 20, 22, h - 1 - headY - 20, ramp(white, 0.24, 0.5), 7); });
    for (let y = headY + 34, k = 0; y < base - 6; y += 15, k += 1) {
      g.rect(Math.round(cx) - 11, y - 7, 22, 4, k & 1 ? "#c8402e" : roof[1]);
      panes([{ x: Math.round(cx) - 3, y, w: 6, h: 6 }]);
    }
    g.part((l) => {
      boards(l, 3, base, w - 6, 29, wall, 3);
      l.rect(2, base - 5, w - 4, 6, roof[1]);
      l.rect(2, base - 5, w - 4, 1, roof[2]);
      l.rect(2, base, w - 4, 1, roof[0]);
    });
    const plan = layout(spec, 3, base, w - 6, 29, 1, { winW: 7, winH: 8, doorH: 16 });
    panes(plan.wins, 0.5);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    // glass all round, a gallery, the aerials
    g.part((l) => {
      l.rect(5, headY + 17, w - 10, 4, "#8b9698");
      l.rect(5, headY + 17, w - 10, 1, white);
      for (let x = 6; x < w - 5; x += 4) l.rect(x, headY + 13, 1, 4, "#c3cbca");
    });
    g.part((l) => {
      l.rect(9, headY + 4, w - 18, 13, "#58b0c8");
      for (let x = 9; x < w - 9; x += 7) l.rect(x, headY + 4, 1, 13, white);
      l.rect(9, headY + 4, w - 18, 2, "#bfe6f5");
    });
    for (let x = 12; x < w - 12; x += 7) stroke(g, x, headY + 14, x + 3, headY + 8, "#dff2fa");
    g.part((l) => { l.rect(6, headY - 2, w - 12, 6, roof[1]); l.rect(6, headY - 2, w - 12, 2, roof[2]); l.rect(6, headY + 3, w - 12, 1, roof[0]); });
    g.rect(Math.round(cx) - 1, 1, 1, headY - 3, "#4a5560");
    g.rect(Math.round(cx) - 5 + quick, 6, 9 - quick * 2, 2, white); // the radar turns
    g.rect(Math.round(cx) - 1, 0, 1, 2, quick & 1 ? "#ff5a4a" : "#8a2a1e");
    return g;
  }
  if (kind === "hall") {
    // a warehouse on the quay: numbers as tall as a man, doors as wide as a truck
    const roofH = Math.round(h * 0.46);
    const wy = roofH;
    const metal = spec.chance(0.6);
    g.part((l) => (metal ? boards(l, 3, wy - 1, w - 6, h - wy, wall, 4, true) : brickwork(l, 3, wy - 1, w - 6, h - wy, ramp("#a05a44"), spec.salt)));
    if (spec.chance(0.5)) { // an arched roof
      g.part((l) => {
        for (let i = 0; i < w; i += 1) {
          const lift = Math.round(Math.sqrt(1 - ((i + 0.5 - w / 2) / (w / 2)) ** 2) * 13);
          for (let j = 16 - lift; j < roofH + 2; j += 1) l.px(i, j, i % 6 === 0 ? roof[2] : i % 6 === 5 ? mix(roof[1], roof[0], 0.7) : j < 18 - lift ? roof[2] : j > roofH - 1 ? roof[0] : i > w * 0.8 ? mix(roof[1], roof[0], 0.4) : roof[1]);
        }
      });
      for (const at of [0.25, 0.5, 0.75]) g.part((l) => {
        l.rect(Math.round(w * at) - 6, Math.round(roofH * 0.42), 12, 8, "#9fd3e4");
        l.rect(Math.round(w * at) - 6, Math.round(roofH * 0.42), 12, 1, white);
      });
    } else { seams(0, 5, w, roofH - 2, spec.int(0, 6)); for (const at of [0.2, 0.5, 0.8]) g.part((l) => { l.rect(Math.round(w * at) - 4, 2, 8, 9, "#8b979f"); l.rect(Math.round(w * at) - 5, 1, 10, 3, "#c3cbca"); }); }
    const n = w > 104 ? 3 : 2;
    for (let k = 0; k < n; k += 1) {
      const dw = Math.min(24, Math.round(w / n) - 12);
      const dx = Math.round(((k + 0.5) * w) / n - dw / 2);
      g.rect(dx - 1, h - 23, dw + 2, 22, OUTLINE);
      const open = k === spec.salt % n;
      g.rect(dx, h - 22, dw, 21, open ? "#2a3440" : "#9aa6a8");
      if (open) {
        g.rect(dx, h - 22, dw, 4, "#9aa6a8");
        g.part((l) => { l.rect(dx + 3, h - 10, 8, 9, "#b89a6a"); l.rect(dx + 11, h - 8, 8, 7, "#9a7a4a"); l.rect(dx + 5, h - 15, 7, 6, "#4f8fd0"); });
      }
      else for (let j = 2; j < 21; j += 3) g.rect(dx, h - 22 + j, dw, 1, "#7f8c90");
      for (let i = 0; i < dw; i += 1) g.px(dx + i, h - 24, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
      text(g, String(((spec.salt + k) % 9) + 1), dx + (dw >> 1) - 2, wy + 5, metal ? trim : white);
    }
    return g;
  }
  const shop = kind === "shop";
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(40, Math.round(h * 0.57)) : Math.round(h * 0.48);
  const y = h - 1 - wallH;
  const upright = spec.chance(0.4);
  const gable = !shop && spec.chance(0.45);
  const plan = layout(spec, 3, y, w - 6, wallH, floors, shop ? { cell: 20, wide: 14, doorW: 10 } : { winW: 7, winH: 7 });
  if (gable) {
    const rise = Math.min(13, Math.round(w * 0.24));
    const top = Math.max(12, y - rise);
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, h - 1, (sheet, ...at) => boards(sheet, ...at, wall, 3, upright)));
    panes(plan.wins.map((p) => ({ ...p, y: Math.max(p.y, top + rise + 3) })));
    // a round window up there
    g.part((l) => ball(l, w / 2, top + rise * 0.62, 3.6, 3.6, ["#3f6f8a", "#58b0c8", "#dff2fa"]), { outline: trim });
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 1, Math.max(8, top - 2), roof, { seed: spec.salt, course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
  } else {
    g.part((l) => boards(l, 3, y - 1, w - 6, wallH + 1, wall, 3, upright));
    for (const x of [3, w - 5]) g.rect(x, y, 2, wallH, trim);
    if (floors === 2) g.rect(4, Math.round(h - 1 - wallH / 2), w - 8, 1, trim);
    panes(plan.wins);
    doorway(g, plan.door.x, plan.door.y, plan.door.w, plan.door.h, door, { frame: trim });
    seams(0, spec.int(2, 5), w, y - 1, spec.int(0, 3));
    if (spec.chance(0.6)) { // a stove pipe with its hat
      const px = spec.chance(0.5) ? w - 13 : 8;
      g.part((l) => { tube(l, px, 3, 4, Math.round(y * 0.5), ramp("#8b979f")); l.rect(px - 1, 1, 6, 2, "#4a5560"); });
      if (spec.smokes) smoke(g, px + 2, 2, quick);
    } else g.part((l) => { l.rect(Math.round(w * 0.3), Math.round(y * 0.4), 9, 6, "#9fd3e4"); l.rect(Math.round(w * 0.3), Math.round(y * 0.4), 9, 1, white); });
  }
  if (shop) {
    const [ca, cb] = spec.pick(STALL_CLOTH.harbor);
    const goods = spec.pick(GOODS.harbor);
    for (const p of plan.wins) if (p.floor === 0) {
      pane(g, p.x, h - 16, p.w, 9, { frame: trim, lit: true, glass: "#dff2fa", bars: false });
      for (let i = 1; i < p.w - 2; i += 4) {
        g.rect(p.x + i, h - 10 - ((i >> 2) & 1), 3, 2, goods[(i >> 2) % 3]);
        g.px(p.x + i + 3, h - 10 - ((i >> 2) & 1), goods[(i >> 2) % 3]);
      }
    }
    g.part((l) => awning(l, 1, h - 24, w - 2, 7, ca, cb, 5));
    const label = spec.pick(SHOP_SIGNS.harbor);
    const sw = textWidth(label, "3x5") + 10;
    g.part((l) => { l.rect(Math.round(w / 2 - sw / 2), h - 34, sw, 9, "#234a8e"); l.rect(Math.round(w / 2 - sw / 2), h - 34, sw, 1, "#ffcf4d"); });
    signText(g, label, w / 2, h - 32, white, sw - 2);
  } else {
    const spot = plan.door.x > w / 2 ? 9 : w - 11;
    const free = !plan.wins.some((p) => p.floor === 0 && Math.abs(p.x + p.w / 2 - spot) < 8);
    if (free && spec.chance(0.5)) lifeRing(spot, h - 12);
    else if (free) floats(spot - 4, h - 16);
    else if (spec.chance(0.6)) g.part((l) => { const px = plan.door.x > w / 2 ? 1 : w - 9; l.rect(px, h - 7, 8, 6, "#4f8fd0"); l.rect(px, h - 7, 8, 2, "#dff2fa"); });
  }
  return g;
}

// ---------------------------------------------------------------- the moon base: white shells, portholes, airlocks

function moonBase(g, b, spec) {
  const { w, h, kind, quick } = spec;
  const shell = spec.pick([["#a3a9b9", "#dde1ea", "#ffffff"], ["#a3a9b9", "#dde1ea", "#ffffff"], ["#a89f94", "#e4dccf", "#fffaf0"], ["#8f9bb0", "#c9d4e4", "#f4f9ff"]]);
  const stripe = spec.pick(["#3d7bd9", "#f08a3c", "#4fae7a", "#c8503a", "#8b6fe0", "#e0b23f"]);
  const metal = ramp("#6d7286");
  const glass = ["#3d7bb0", "#8fe3ff", "#e8fbff"];
  let no = 0;
  const port = (cx, cy, r = 3) => {
    const on = lights(spec, no++, 0.62);
    g.part((l) => ball(l, cx, cy, r, r, on ? ["#e0a63a", "#ffe07a", "#fffbe0"] : ["#1f2f4a", "#2f4a6e", "#8fb4d8"]), { outline: shell[0] });
  };
  const airlock = (x, y, dw, dh) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#4a4f62");
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 2, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
    g.rect(x, y, dw, dh, stripe);
    g.rect(x, y, 1, dh, mix(stripe, "#ffffff", 0.4));
    g.rect(x + (dw >> 1), y, 1, dh, mix(stripe, "#1c1236", 0.5));
    g.rect(x + 2, y + 3, dw - 4, 3, "#c8f4ff");
    g.rect(x + dw + 1, y + 6, 1, 2, quick & 1 ? "#7dff9a" : "#3f8a5a");
    g.rect(x - 3, y + dh, dw + 6, 1, "#c9cdd8");
  };
  const feet = (list) => { for (const x of list) g.part((l) => { l.rect(x, h - 6, 3, 4, "#6d7286"); l.rect(x - 1, h - 3, 5, 2, "#8f95a6"); }); };
  const solar = (x, y, sw, sh) => g.part((l) => {
    l.rect(x, y, sw, sh, "#1f3f8a");
    for (let i = x; i < x + sw; i += 5) l.rect(i, y, 1, sh, "#8fb4ff");
    for (let j = y + 4; j < y + sh; j += 5) l.rect(x, j, sw, 1, "#4f74c8");
    stroke(l, x + 2, y + sh - 2, x + 7, y, "#5f8ae0");
  });
  const aerial = (x, y, tall) => {
    g.rect(x, y - tall, 1, tall, "#8f95a6");
    g.rect(x - 2, y - tall + 2, 5, 1, "#8f95a6");
    g.rect(x, y - tall - 1, 1, 2, quick & 1 ? "#ff5a4a" : "#7a2a2a");
  };
  const dish = (x, y) => g.part((l) => { l.rect(x + 3, y + 4, 2, 6, "#8f95a6"); ball(l, x + 4, y + 2.5, 5, 3.6, shell); l.px(x + 4, y + 1, stripe); });
  // a lying capsule: round on top, seams across, light on its shoulder
  const capsule = (x, y, cw, ch, seams = 12) => g.part((l) => {
    for (let i = 0; i < cw; i += 1) {
      const end = Math.min(i + 0.5, cw - i - 0.5);
      const cut = end < 7 ? Math.round(7 - Math.sqrt(Math.max(0, 49 - (7 - end) ** 2))) : 0;
      for (let j = cut; j < ch - Math.min(cut, 3); j += 1) {
        const v = j / ch;
        let c = v < 0.2 ? shell[2] : v < 0.58 ? shell[1] : v < 0.8 ? mix(shell[1], shell[0], 0.45) : shell[0];
        if (i % seams === seams - 1 && v > 0.04) c = mix(c, shell[0], 0.8);
        if (i > cw - 5) c = mix(c, shell[0], 0.5);
        l.px(x + i, y + j, c);
      }
    }
  });
  const domeOf = (cx, base, rx, ry, clear, plants) => {
    if (plants) {
      for (let i = 0; i < rx / 3; i += 1) g.part((l) => ball(l, cx - rx * 0.7 + i * (rx * 1.4) / Math.max(1, rx / 3 - 1), base - ry * 0.28 - (i & 1) * 2, 3.4, 4, ramp(["#4fae7a", "#7cc45a", "#3f9a78"][i % 3]), 0.8, i));
    }
    for (let y = Math.floor(base - ry); y < base; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
      const dx = (x + 0.5 - cx) / rx; const dy = (y + 0.5 - base) / ry; const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const rim = ((Math.abs(dx) + 1.5 / rx) ** 2 + (Math.abs(dy) + 1.5 / ry) ** 2) > 1;
      const lum = -dx * 0.55 - dy * 0.5;
      const lon = Math.abs(((dx / Math.sqrt(Math.max(0.02, 1 - dy * dy))) * 3 + 9) % 1);
      const mesh = lon < 0.09 || Math.abs(dy + 0.5) < 0.05;
      if (clear) g.px(x, y, rim ? "#e8f8ff" : mesh ? withAlpha("#dff6ff", 0.7) : withAlpha(lum > 0.6 ? "#ffffff" : "#8fe3ff", lum > 0.6 ? 0.5 : 0.26));
      else g.px(x, y, rim ? OUTLINE : mesh ? shell[0] : lum > 0.5 ? shell[2] : lum > -0.05 ? shell[1] : shell[0]);
    }
    if (clear) for (let a = 0; a <= 60; a += 1) {
      const t = Math.PI + (a / 60) * Math.PI;
      g.px(Math.round(cx + Math.cos(t) * (rx + 0.6) - 0.5), Math.round(base + Math.sin(t) * (ry + 0.6) - 0.5), OUTLINE);
    }
  };

  if (kind === "tower") {
    const cx = w / 2;
    const rings = Math.max(3, Math.min(6, Math.round((h - 44) / 20)));
    const top = 26;
    const rh = (h - 12 - top) / rings;
    g.part((l) => drum(l, cx, h - 14, w / 2 - 2, 6, 6, metal, "#a9adba"));
    for (let i = rings - 1; i >= 0; i -= 1) {
      const y = Math.round(top + i * rh);
      const half = Math.round(w / 2 - 7 - (rings - 1 - i === 0 ? 0 : spec.style === 0 ? (i & 1) * 4 : 2));
      g.part((l) => { drum(l, cx, y, half, 5, Math.round(rh) - 1, shell, shell[2]); });
      const band = y + Math.round(rh * 0.5);
      if (i % 2 === (spec.salt & 1)) for (let x = Math.round(cx - half); x < cx + half; x += 1) {
        const dx = (x + 0.5 - cx) / half;
        g.rect(x, Math.round(band + 5 * Math.sqrt(1 - dx * dx)), 1, 2, dx > 0.4 ? mix(stripe, "#1c1236", 0.3) : stripe);
      }
      else for (let k = -1; k <= 1; k += 1) port(cx + k * half * 0.56, band + 4 - Math.abs(k) * 1, 2.6);
    }
    // a ring of glass at the top where you see everything
    g.part((l) => { drum(l, cx, 20, w / 2 - 4, 6, 6, glass, shell[2]); for (let x = 6; x < w - 5; x += 6) l.rect(x, 20, 1, 12, "#dfe6f2"); });
    g.part((l) => ball(l, cx, 15.5, w / 2 - 12, 7, shell));
    aerial(Math.round(cx), 9, 7);
    g.rect(Math.round(cx - (w / 2 - 5)), 24, 1, 1, "#ffffff");
    airlock(Math.round(cx) - 5, h - 18, 10, 15);
    return g;
  }
  if (kind === "hall") {
    if (spec.style === 0) {
      // the greenhouse: a long glass vault over beds
      const base = h - 15;
      g.part((l) => { block(l, 2, base - 4, w - 4, 18, 6, shell); });
      for (let i = 0; i < Math.floor((w - 16) / 8); i += 1) g.part((l) => ball(l, 11 + i * 8, base - 10 - (hash8(i, spec.salt, 2) & 7), 4.6, 6, ramp(["#4fae7a", "#7cc45a", "#3f9a78", "#e08fb4"][hash8(i, spec.salt, 1) & 3]), 0.8, i));
      for (let i = 3; i < w - 3; i += 1) {
        const u = (i + 0.5 - w / 2) / (w / 2 - 3);
        const topY = Math.round(base - 2 - (h - 26) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 4)));
        for (let y = Math.max(4, topY); y < base - 2; y += 1) {
          const rib = (i - 3) % 16 === 0;
          const rail = (y - 4) % 14 === 0;
          g.px(i, y, y === Math.max(4, topY) ? "#ffffff" : rib ? "#dfe6f2" : rail ? withAlpha("#dfe6f2", 0.65) : withAlpha(y < h * 0.35 ? "#dff6ff" : "#8fe3ff", 0.27));
        }
        g.px(i, Math.max(4, topY) - 1, OUTLINE);
      }
      for (let k = 0; k < 3; k += 1) stroke(g, 12 + k * 32, h * 0.42, 20 + k * 32, h * 0.2, withAlpha("#ffffff", 0.75), 2);
      airlock(Math.round(w / 2) - 7, h - 18, 14, 17);
      for (const x of [8, w - 24]) { g.rect(x, h - 9, 16, 3, stripe); g.rect(x, h - 9, 16, 1, mix(stripe, "#ffffff", 0.4)); }
      return g;
    }
    // the hangar: a ribbed vault with a door for ships
    const cy = h - 2;
    g.part((l) => {
      for (let i = 1; i < w - 1; i += 1) {
        const u = (i + 0.5 - w / 2) / (w / 2 - 1);
        const topY = Math.round(cy - (h - 14) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)));
        for (let y = topY; y < cy; y += 1) {
          const v = (y - topY) / (cy - topY);
          l.px(i, y, i % 14 === 0 ? shell[2] : i % 14 === 13 ? shell[0] : v < 0.12 ? shell[2] : u > 0.55 ? mix(shell[1], shell[0], 0.6) : v > 0.5 ? mix(shell[1], shell[0], 0.25) : shell[1]);
        }
      }
    });
    solar(Math.round(w * 0.14), Math.round(h * 0.3), Math.round(w * 0.2), 13);
    solar(Math.round(w * 0.66), Math.round(h * 0.3), Math.round(w * 0.2), 13);
    dish(Math.round(w / 2) - 4, 3);
    const dw = Math.round(w * 0.44);
    const dx = Math.round(w / 2 - dw / 2);
    const dy = h - 34;
    g.part((l) => { l.rect(dx - 3, dy - 3, dw + 6, 36, "#4a4f62"); });
    for (let i = 0; i < dw + 6; i += 1) g.rect(dx - 3 + i, dy - 3, 1, 3, ((i >> 2) & 1) ? "#ffcf4d" : "#2b2b36");
    const open = spec.salt & 1;
    for (let k = 0; k < 4; k += 1) {
      const pw = dw / 4;
      g.rect(Math.round(dx + k * pw), dy, Math.round(pw), 33, open && (k === 1 || k === 2) ? "#16202e" : k & 1 ? shell[1] : mix(shell[1], shell[0], 0.3));
      g.rect(Math.round(dx + k * pw), dy, 1, 33, shell[0]);
    }
    if (open) { g.part((l) => { ball(l, w / 2, h - 11, dw * 0.2, 6, [stripe, "#dde1ea", "#ffffff"]); ball(l, w / 2, h - 15, 4, 4, glass); }); }
    text(g, String((spec.salt % 9) + 1), Math.round(dx + dw * 0.08), dy + 5, stripe);
    for (let i = 0; i < 3; i += 1) g.rect(dx + dw + 6, dy + 4 + i * 6, 2, 3, i === quick % 3 ? "#7dff9a" : "#3f5a4a");
    return g;
  }
  const shop = kind === "shop";
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const isDome = !shop && spec.style === 1;
  if (isDome) {
    const cx = w / 2;
    const base = h - 9;
    const rx = w / 2 - 2;
    const ry = Math.min(h - 18, Math.round(w * 0.72));
    g.part((l) => drum(l, cx, base - 1, rx, 5, 3, metal, "#a9adba"));
    domeOf(cx, base, rx, ry, false);
    for (const [u, v] of w > 44 ? [[-0.52, 0.42], [0.52, 0.42], [0, 0.66]] : [[-0.45, 0.46], [0.45, 0.46]]) port(cx + u * rx, base - v * ry, 3);
    airlock(Math.round(cx) - 5, h - 17, 10, 14);
    aerial(Math.round(cx), base - ry + 1, 7);
    if (spec.chance(0.5)) dish(Math.round(cx + rx * 0.3), Math.max(1, base - ry - 2));
    return g;
  }
  const ch = Math.min(Math.round(h * 0.56), 34);
  const y = h - 5 - ch;
  feet([5, Math.round(w / 2) - 1, w - 9]);
  if (floors === 2 && !shop) {
    const uw = Math.round(w * (0.55 + spec.next() * 0.2));
    const ux = spec.chance(0.5) ? 3 : w - 3 - uw;
    const uh = Math.min(y - 4, 24);
    capsule(ux, y - uh + 6, uw, uh, 14);
    for (let i = 0; i < Math.floor(uw / 14); i += 1) port(ux + 8 + i * 14, y - uh * 0.42 + 4, 2.8);
    if (spec.chance(0.6)) solar(ux === 3 ? ux + uw + 1 : 3, y - 9, Math.max(8, w - uw - 9), 11);
    aerial(ux + 5, y - uh + 6, 5);
  } else {
    const extra = spec.int(0, 3);
    if (extra === 0 || shop) solar(6, y - 13, Math.round((w - 14) * 0.6), 13), dish(w - 14, y - 9);
    else if (extra === 1) domeOf(w / 2, y + 5, Math.min(15, w * 0.32), Math.min(18, y + 1), true, true);
    else if (extra === 2) {
      g.part((l) => { for (const x of [7, 18]) { tube(l, x, y - 11, 9, 14, shell); ball(l, x + 4.5, y - 11, 4.5, 3, shell); l.rect(x, y - 5, 9, 2, stripe); } });
      dish(w - 15, y - 8);
    }
    else { dish(Math.round(w * 0.3), y - 8); aerial(w - 9, y + 2, 13); }
  }
  capsule(1, y, w - 2, ch, spec.pick([12, 15, 18]));
  const sy = y + Math.round(ch * 0.62);
  g.rect(3, sy, w - 6, 3, stripe);
  g.rect(3, sy + 2, w - 6, 1, mix(stripe, "#1c1236", 0.35));
  const doorX = shop ? (spec.chance(0.5) ? 8 : w - 19) : spec.pick([8, w - 18, Math.round(w / 2) - 5]);
  if (shop) {
    const gx = doorX < w / 2 ? doorX + 16 : 7;
    const gw = w - 32;
    g.part((l) => { l.rect(gx, h - 23, gw, 15, "#16202e"); l.rect(gx + 1, h - 22, gw - 2, 13, "#bff0ff"); l.rect(gx + 1, h - 22, gw - 2, 2, "#ffffff"); });
    const goods = spec.pick(GOODS.orbit);
    for (let i = gx + 3; i < gx + gw - 4; i += 5) { g.rect(i, h - 14, 3, 5, goods[(i >> 1) % 3]); g.rect(i, h - 15, 3, 1, "#ffffff"); }
    const label = spec.pick(SHOP_SIGNS.orbit);
    const sw = Math.min(w - 8, textWidth(label, "3x5") + 8);
    g.part((l) => l.rect(Math.round(w / 2 - sw / 2), y + 2, sw, 9, "#10182c"));
    g.rect(Math.round(w / 2 - sw / 2), y + 10, sw, 1, stripe);
    signText(g, label, w / 2, y + 4, "#8fe3ff", sw - 2);
  } else {
    const n = Math.floor((w - 8) / 13);
    for (let i = 0; i < n; i += 1) { const px = 4 + ((w - 8) / n) * (i + 0.5); if (Math.abs(px - doorX - 5) > 10) port(px, y + ch * 0.38, 3); }
  }
  airlock(doorX, h - 19, 10, 16);
  return g;
}

// ---------------------------------------------------------------- a building as a drawable

const ARCHITECTS = { gable: gableTown, snowgable: gableTown, dome: mudTown, flat: neonTown, sawtooth: foundryTown, shed: portTown, module: moonBase };
const HOUSE_SIZE = { house: [48, 60], shop: [64, 60], tower: [56, 120], hall: [104, 80] };
// quick: moves four times a second (smoke, signs, beacons) · slow: how many moments a window's light has
const LIFE = {
  meadow: { smokes: 0.4, quick: () => false }, snow: { smokes: 0.62, quick: () => false }, sand: { smokes: 0, quick: () => false }, neon: { smokes: 0, quick: () => true, slowly: 2 },
  rust: { smokes: 0.5, quick: (spec) => spec.kind === "hall" }, harbor: { smokes: 0.3, quick: (spec) => spec.kind === "tower" && spec.style !== 0 }, orbit: { smokes: 0, quick: () => true, slowly: 2 },
};

// Everything that decides how a building looks, from its plain data. The same data always gives the same house.
function specOf(building, biome) {
  const kind = HOUSE_SIZE[building?.kind] ? building.kind : "house";
  const size = HOUSE_SIZE[kind];
  const whole = (value, other, least, most) => (Number.isFinite(value) ? Math.max(least, Math.min(most, Math.round(value))) : other);
  const w = whole(building?.w, size[0], 28, 320);
  const h = whole(building?.h, size[1], 40, 320);
  const floors = whole(building?.floors, 1, 1, 12);
  const id = hashString(`${biome.name}:${kind}:${Math.trunc(Number(building?.variant) || 0)}:${Math.trunc(Number(building?.seed) || 0)}`);
  return { kind, w, h, floors, id };
}

function paintedBuilding(biome, { kind, w, h, floors, id }, quick, slow) {
  const random = createRandom(id);
  const spec = {
    kind, w, h, floors, quick, slow, salt: id & 0xffff,
    next: random,
    chance: (p) => random() < p,
    int: (from, to) => from + Math.floor(random() * (to - from + 1)),
    pick: (list) => list[Math.floor(random() * list.length)],
  };
  spec.style = id % 3 === 0 ? 0 : id % 3 === 1 ? 1 : 2;
  const life = LIFE[biome.name];
  spec.smokes = ((id >>> 8) & 255) < life.smokes * 256;
  spec.nightOwl = 0;
  spec.blinks = ((id >>> 16) & 3) === 0;
  const g = picture(w, h);
  ARCHITECTS[biome.roofs](g, biome, spec);
  return { g, spec };
}

// Which moments a building really has: worked out from its pictures, so a key never changes without the picture.
const moments = new Map();
function momentsOf(biome, base, key) {
  let known = moments.get(key);
  if (known) return known;
  const life = LIFE[biome.name];
  const same = (a, b) => a.data.every((value, i) => value === b.data[i]);
  const still = paintedBuilding(biome, base, 0, 0);
  const picturesOf = [];
  const slows = still.spec.blinks ? 2 : 1;
  const quicks = still.spec.smokes || life.quick(still.spec) ? 4 : 1;
  for (let slow = 0; slow < slows; slow += 1) for (let quick = 0; quick < quicks; quick += 1) {
    const { g } = quick || slow ? paintedBuilding(biome, base, quick, slow) : still;
    const twin = picturesOf.findIndex((p) => same(p.g, g));
    picturesOf.push({ g, name: twin >= 0 ? picturesOf[twin].name : picturesOf.length });
  }
  known = { quicks, slows, pictures: picturesOf, pace: life.slowly ?? 1 };
  if (moments.size > 400) moments.clear();
  moments.set(key, known);
  return known;
}

export function buildingDrawable(building, world, t = 0, { faded = false } = {}) {
  const biome = biomeOf(world);
  const base = specOf(building, biome);
  const name = `${biome.name}:${base.kind}:${base.w}x${base.h}:${base.floors}:${base.id.toString(36)}`;
  const known = momentsOf(biome, base, name);
  const time = Number.isFinite(t) ? Math.max(0, t) + (base.id % 40) / 4 : 0;
  const quick = known.quicks > 1 ? Math.floor((time * FRAME_RATE) / known.pace) % known.quicks : 0;
  const slow = known.slows > 1 ? Math.floor(time / 9) % known.slows : 0;
  const picture1 = known.pictures[slow * known.quicks + quick];
  const { x = 0, y = 0 } = building ?? {};
  return {
    key: `building:${name}:${picture1.name}:${faded ? 1 : 0}`,
    x, y, w: base.w, h: base.h,
    sortY: y + base.h - 2,
    layer: 1,
    paint: (s) => blit(s, picture1.g.data, base.w, base.h, 0, 0, { alpha: faded ? 0.42 : 1 }),
  };
}
