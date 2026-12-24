// Loxper city: the houses, in every environment. Pure painting, no DOM.
//
//   buildingDrawable(building, world, t, { faded })   a house as a drawable
//   houseFoot(building, biome)                        where its walls stand: boxes in world px, nobody walks through them
//   doorOf(building, biome)                           where the way to its door ends: { x, y } in px within its box
//   signColor(building, biome)                        the light a night building throws on the street
//
// A house is made in two steps. Its plan (the shape, the walls on the ground, the door) comes from dice of its own and
// costs next to nothing, so the planner can ask about every house. Its picture follows the plan, so what you see is
// where you stop. What moves (smoke, signs, a lift) is a few small takes laid over the picture, see easel().

import { BIOMES, ROOF_CLEAR } from "./city-kit.js";
import { createRandom, gridSurface, hashString, mix, OUTLINE, text, textWidth, withAlpha } from "./world-art.js";
import { SNOW, P, ball, blit, block, halo as softly, hash8, hexOf, poly, ramp, ring, smooth, stroke, tube } from "./pixel-kit.js";
import { FRAME_RATE, GOODS, STALL_CLOTH, awning, drum } from "./city-props.js";
import { SUNS, darkAt } from "./world-day.js";
import { DAYS, SHIFTS, landmarks } from "./folk-day.js";

const biomeOf = (world) => BIOMES[world?.biome] ?? BIOMES.meadow;

// ---------------------------------------------------------------- the easel, the dice

const dice = (seed) => {
  const next = createRandom(seed);
  return {
    next,
    chance: (p) => next() < p,
    int: (from, to) => from + Math.floor(next() * (Math.max(from, to) - from + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
};

// Light. Without a clock a house is painted once, with its lights on. With one (world.time) it is painted twice from the
// same dice, with every light on and with every light out, and each light's place is marked: the hour then says whose
// pixels to take from which. What differs between the two is what shines. Nothing but these four knows about it.
let power = true; // are the lights on in the picture being painted?
let clocked = false; // is it one of the two?
const gleam = (color, out = mix(color, "#4d4a58", 0.62)) => (power ? color : out);
const halo = (...round) => { if (power) softly(...round); };
// what: "window", "shop" (its windows on the street), "sign", "screen", "lamp", "fire", "night" (on from dusk to dawn), "always"
const mark = (g, what, [x, y, w, h], id = 0) => g.marks.push({ what, x: Math.floor(x), y: Math.floor(y), w: Math.ceil(w), h: Math.ceil(h), id });
const shine = (g, what, box, draw, id = 0) => { mark(g, what, box, id); draw(power); };

// The picture a house is painted on.
//   part(paint, { outline })            something on a sheet of its own, laid down with a dark line around it
//   flip(x, y, w, h, n, draw, by)       what moves, inside that box: draw(k) paints the k-th of n takes. by: "quick" (a few
//                                       times a second) or "slow" (a light that goes out). What's painted later covers it.
//                                       hold: how many steps a take stays, late: how many steps it starts after the others
//   stamp(other, x, y)                  another easel's picture, with what moves on it
function easel(w, h) {
  const g = gridSurface(w, h);
  const { data } = g;
  const sheet = gridSurface(w, h);
  let [x0, y0, x1, y1] = [w, h, 0, 0]; // what of the sheet is painted: big houses have many small parts
  const touch = (x, y, tw, th) => {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x + tw > x1) x1 = x + tw;
    if (y + th > y1) y1 = y + th;
  };
  const l = {
    w, h, data: sheet.data, get: sheet.get, touch,
    px(x, y, color) { touch(Math.floor(x), Math.floor(y), 1, 1); sheet.px(x, y, color); },
    rect(x, y, rw, rh, color) {
      if (rw < 1 || rh < 1) return;
      touch(Math.floor(x), Math.floor(y), Math.floor(rw), Math.floor(rh));
      sheet.rect(x, y, rw, rh, color);
    },
  };
  g.part = (paint, { outline = OUTLINE } = {}) => {
    paint(l);
    const s = sheet.data;
    const line = P(outline);
    const [fx, fy, tx, ty] = [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(w, x1 + 1), Math.min(h, y1 + 1)];
    for (let y = fy; y < ty; y += 1)
      for (let x = fx; x < tx; x += 1) {
        const i = y * w + x;
        const a = s[i] >>> 24;
        if (a === 255) data[i] = s[i];
        else if (a) g.px(x, y, hexOf(s[i]));
        else if ((x && s[i - 1] >>> 24 > 200) || (x < w - 1 && s[i + 1] >>> 24 > 200) || (y && s[i - w] >>> 24 > 200) || (y < h - 1 && s[i + w] >>> 24 > 200)) data[i] = line;
      }
    for (let y = fy; y < ty; y += 1) s.fill(0, y * w + fx, y * w + tx);
    [x0, y0, x1, y1] = [w, h, 0, 0];
    return g;
  };
  const grab = ({ x, y, w: bw, h: bh }) => {
    const out = new Uint32Array(bw * bh);
    for (let j = 0; j < bh; j += 1) out.set(data.subarray((y + j) * w + x, (y + j) * w + x + bw), j * bw);
    return out;
  };
  const put = ({ x, y, w: bw, h: bh }, px) => { for (let j = 0; j < bh; j += 1) data.set(px.subarray(j * bw, (j + 1) * bw), (y + j) * w + x); };
  g.flips = [];
  g.marks = [];
  g.chimneys = []; // with a clock: where smoke may rise
  g.flip = (x, y, fw, fh, n, draw, by = "quick", { hold = 1, late = 0 } = {}) => {
    const left = Math.max(0, Math.floor(x));
    const top = Math.max(0, Math.floor(y));
    const b = { x: left, y: top, w: Math.min(w, Math.ceil(x + fw)) - left, h: Math.min(h, Math.ceil(y + fh)) - top };
    if (b.w <= 0 || b.h <= 0) return;
    const before = grab(b);
    const takes = [];
    for (let k = n - 1; k >= 0; k -= 1) { // the first take last: it stays
      put(b, before);
      draw(k);
      takes[k] = grab(b);
    }
    g.flips.push({ b, takes, by, hold, late });
  };
  g.stamp = (other, x, y) => {
    const o = other.data;
    for (let j = Math.max(0, -y); j < other.h && y + j < h; j += 1) for (let i = Math.max(0, -x); i < other.w && x + i < w; i += 1) {
      const value = o[j * other.w + i];
      const a = value >>> 24;
      if (a === 255) data[(y + j) * w + x + i] = value;
      else if (a) g.px(x + i, y + j, hexOf(value));
    }
    for (const m of other.marks) g.marks.push({ ...m, x: m.x + x, y: m.y + y });
    for (const c of other.chimneys) g.chimneys.push({ ...c, x: c.x + x, y: c.y + y });
    for (const f of other.flips) if (f.b.x + x >= 0 && f.b.y + y >= 0 && f.b.x + x + f.b.w <= w && f.b.y + y + f.b.h <= h) g.flips.push({ ...f, b: { ...f.b, x: f.b.x + x, y: f.b.y + y } });
  };
  return g;
}
// The picture at one moment.
function momentOf({ data, w, flips }, quick, slow = 0) {
  const out = data.slice();
  for (const { b, takes, by, hold, late } of flips) {
    const take = takes[Math.floor(((by === "slow" ? slow : quick) + late) / hold) % takes.length];
    if (take === takes[0]) continue;
    for (let j = 0; j < b.h; j += 1) for (let i = 0; i < b.w; i += 1) {
      const k = j * b.w + i;
      const at = (b.y + j) * w + b.x + i;
      if (take[k] !== takes[0][k] && data[at] === takes[0][k]) out[at] = take[k];
    }
  }
  return out;
}

// ---------------------------------------------------------------- walls, doors, windows

// A wall on the ground, for the plan: with its dark line, down to the row people stand on. Behind the roof's top anybody
// can walk.
const wallFoot = (x, w, bottom, top = 0) => ({ x: x - 1, y: Math.max(ROOF_CLEAR, top), w: w + 2, h: bottom - Math.max(ROOF_CLEAR, top) });
// The same for something round that stands on an ellipse: steps no higher than 2 px.
function roundFoot(cx, base, rx, ry) {
  const out = [];
  for (let k = 0; k <= ry; k += 2) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (Math.max(0, ry - k - 1) / Math.max(1, ry)) ** 2));
    if (half >= 2) out.push(wallFoot(Math.round(cx - half) + 1, Math.round(half * 2) - 2, base + ry - k + (k ? 1 : 0)));
  }
  return out;
}

// Columns of a wall: as many cells as fit, the door in one of them. The plan picks the door, layout() puts windows around it.
const columnsOf = (w, cell) => Math.max(1, Math.floor((w - 5) / cell));
function doorIn(d, x, w, bottom, { cell = 13, doorW = 9, doorH = 14 } = {}) {
  const cols = columnsOf(w, cell);
  const step = w / cols;
  const col = cols === 1 ? 0 : cols > 2 && d.chance(0.4) ? cols >> 1 : d.int(0, cols - 1);
  return { x: Math.round(x + step * (col + 0.5) - doorW / 2), y: bottom - doorH, w: doorW, h: doorH, col, cell };
}
function layout(door, x, y, w, h, floors, { cell = door?.cell ?? 13, winW = 6, winH = 7, wide = 0 } = {}) {
  const cols = columnsOf(w, cell);
  const step = w / cols;
  const floorH = h / floors;
  const wins = [];
  for (let f = 0; f < floors; f += 1)
    for (let c = 0; c < cols; c += 1) {
      const cx = x + step * (c + 0.5);
      const ww = f === 0 && wide ? Math.min(wide, Math.round(step) - 5) : winW;
      const at = Math.round(cx - ww / 2);
      if (f === 0 && door && at < door.x + door.w + 2 && at + ww > door.x - 2) continue;
      wins.push({ x: at, y: Math.round(y + h - floorH * f - floorH / 2 - winH / 2 + (f === 0 ? 0.5 : 1)), w: ww, h: winH, floor: f, col: c });
    }
  return { wins, cols, step, door };
}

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
      if (n < 3) l.rect(x + from, y + j, to - from, Math.min(2, h - j), n === 0 ? lt : mix(md, dk, 0.42));
      if (i + 5 < w && i + 5 >= 0 && j + 1 < h) l.px(x + i + 5, y + j + 1, dk);
    }
  for (let j = 2; j < h; j += 3) l.rect(x, y + j, w, 1, mix(md, dk, 0.55));
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 2, dk);
}
// Stones as they came out of the field.
function fieldstone(l, x, y, w, h, [dk, md, lt], seed = 0) {
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const row = Math.floor((j + (hash8(i >> 3, 5, seed) & 1)) / 4);
    const size = 6 + (hash8(row, 1, seed) & 1);
    const u = i + (hash8(row, 2, seed) & 7);
    const n = hash8(Math.floor(u / size), row, seed);
    const joint = (j + (hash8(i >> 3, 5, seed) & 1)) % 4 === 3 || u % size === size - 1;
    l.px(x + i, y + j, joint ? dk : n < 60 ? lt : n > 190 ? mix(md, dk, 0.45) : md);
  }
  l.rect(x + w - 2, y, 2, h, dk);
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
  if (upright) for (let i = 0; i < w; i += step) { l.rect(x + i, y, 1, h, lt); if (i + step <= w) l.rect(x + i + step - 1, y, 1, h, mix(md, dk, 0.6)); }
  else for (let j = 0; j + step <= h; j += step) l.rect(x, y + j + step - 1, w, 1, mix(md, dk, 0.6));
  l.rect(x, y, 1, h, lt);
  l.rect(x + w - 2, y, 2, h, dk);
  l.rect(x, y, w, 1, dk);
}

// A window: frame, glass (lit from inside or holding a bit of sky), bars, a sill.
function pane(g, x, y, w, h, { frame = "#6b4226", lit = true, glass = "#ffe07a", dark = "#33415e", bars = true, sill = null, curtain = null } = {}) {
  g.rect(x - 1, y - 1, w + 2, h + 2, frame);
  g.rect(x, y, w, h, lit ? glass : dark);
  if (lit) {
    g.rect(x, y, w, 1, mix(glass, "#ffffff", 0.45));
    g.rect(x, y + h - 1, w, 1, mix(glass, "#e2803a", 0.28));
  } else {
    if (clocked) g.rect(x, y, w, h, mix(dark, "#9cc0e0", 0.24)); // by day there's sky in it
    g.rect(x, y, Math.max(1, w >> 1), 1, mix(dark, "#cfe6ff", 0.55));
    g.px(x, y + 1, mix(dark, "#cfe6ff", 0.4));
  }
  if (curtain) {
    g.rect(x, y, 1, h - 1, curtain);
    g.rect(x + w - 1, y, 1, h - 1, curtain);
  }
  if (bars && w > 3) g.rect(x + (w >> 1), y, 1, h, frame);
  if (bars && h > 5) g.rect(x, y + (h >> 1), w, 1, frame);
  if (sill) g.rect(x - 2, y + h + 1, w + 4, 1, sill);
}
// Is a light on? Most are at night; one window changes its mind now and then: somebody goes to bed. draw(lit) paints it,
// inside the given box.
function light(g, spec, share, [x, y, w, h], draw) {
  const i = spec.windows++;
  if (clocked) shine(g, "window", [x, y, w, h], draw, hash8(i, spec.salt, 31) < share * 256 + 40 ? 1 + hash8(i, spec.salt, 32) : 0); // 0: nobody lives there
  else if (i === spec.nightOwl && spec.blinks) g.flip(x, y, w, h, 2, (k) => draw(k === 0), "slow");
  else draw(hash8(i, spec.salt, 31) < share * 256);
  return i;
}
const litPane = (g, spec, share, p, look) => light(g, spec, share, [p.x - 2, p.y - 1, p.w + 4, p.h + 3], (lit) => pane(g, p.x, p.y, p.w, p.h, { ...look, lit }));

function doorway(g, { x, y, w, h }, color, { arch = false, frame = OUTLINE, knob = "#ffcf4d", boarded = true, step = "#a39c92", glass = null } = {}) {
  const [dk, md, lt] = ramp(color);
  g.rect(x - 1, y - (arch ? 0 : 1), w + 2, h + (arch ? 0 : 1), frame);
  if (arch) g.rect(x + 1, y - 2, w - 2, 2, frame), g.rect(x, y - 1, w, 1, frame);
  g.rect(x, y, w, h, md);
  if (arch) g.rect(x + 1, y - 1, w - 2, 1, md);
  g.rect(x, y, 1, h, lt);
  if (boarded) for (let i = 3; i < w - 1; i += 3) g.rect(x + i, y, 1, h, dk);
  g.rect(x + w - 1, y, 1, h, dk);
  if (glass) { g.rect(x + 2, y + 2, w - 4, 4, frame); shine(g, "lamp", [x + 2, y + 2, w - 4, 3], (on) => g.rect(x + 2, y + 2, w - 4, 3, on ? glass : "#56657f")); }
  if (knob) g.px(x + w - 3, y + (h >> 1), knob);
  if (step) { g.rect(x - 2, y + h, w + 4, 1, step); g.rect(x - 2, y + h + 1, w + 4, 1, OUTLINE); }
}

// ---------------------------------------------------------------- roofs, chimneys, small things

// The slope of a roof that faces us: courses of tiles, light at the ridge, dark at the eaves.
function slope(l, x, y, w, h, [dk, md, lt], { inset = 0, insetR = inset, course = 4, tile = 5, seed = 0, kind = "tile" } = {}) {
  for (let j = 0; j < h; j += 1) {
    const k = 1 - j / Math.max(1, h - 1);
    const from = x + Math.round(inset * k);
    const to = x + w - Math.round(insetR * k);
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
      else if (kind === "scale") color = inRow === course - 1 ? (u % tile === tile >> 1 ? dk : mix(md, dk, 0.55)) : u % tile === 0 ? mix(md, dk, 0.55) : color; // round-ended shingles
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
      if (kind === "sheet") { if ((k + 1) % 4 === 0) color = left ? mix(md, dk, 0.3) : dk; }
      else if (kind !== "smooth") {
        if (Math.floor(off) % course === course - 1) color = left ? mix(md, dk, 0.35) : dk;
        else if ((k + (row & 1) * 2) % 5 === 4) color = left ? md : mix(md, dk, 0.8);
      }
      if (off < 1.2) color = lt;
      l.px(x, Math.round(front + drop) - 1 - k, color);
    }
    if (barge) for (let k = 0; k < thick; k += 1) l.px(x, Math.round(front + drop) + k, k === thick - 1 ? barge[0] : left ? barge[2] : barge[1]);
  }
}
// A wall with a top of any shape: fill() paints the whole box, topOf(x) says where it begins in that column.
function cutWall(l, from, to, topOf, bottom, fill) {
  const sheet = gridSurface(l.w, l.h);
  const tops = [];
  for (let x = Math.max(0, from); x < Math.min(l.w, to); x += 1) tops[x] = Math.max(0, topOf(x));
  const front = Math.min(...tops.filter(Number.isFinite));
  fill(sheet, from, front, to - from, bottom - front);
  for (let x = Math.max(0, from); x < Math.min(l.w, to); x += 1) {
    for (let y = tops[x]; y < Math.min(l.h, bottom); y += 1) if (sheet.data[y * l.w + x]) l.data[y * l.w + x] = sheet.data[y * l.w + x];
    l.touch(x, tops[x], 1, Math.max(1, bottom - tops[x]));
  }
}
// The wall under such a gable.
const gableWall = (l, cx, front, half, rise, bottom, fill) => cutWall(l, Math.round(cx - half), Math.round(cx + half), (x) => Math.round(front + (Math.abs(x + 0.5 - cx) / half) * rise), Math.round(bottom), fill);
// A small roof that leans against a wall and falls towards us.
function leanRoof(l, x, y, w, h, roof, { seed = 0, kind = "tile", tall = 0 } = {}) {
  // tall < 0: the left end is the high one, tall > 0: the right one
  for (let i = 0; i < w; i += 1) {
    const u = tall > 0 ? 1 - i / Math.max(1, w - 1) : tall < 0 ? i / Math.max(1, w - 1) : 0;
    const drop = Math.round(u * Math.abs(tall));
    for (let j = 0; j < h; j += 1) {
      const n = hash8(i >> 2, j >> 1, seed);
      let color = kind === "sheet" ? (i % 4 === 0 ? roof[2] : i % 4 === 3 ? mix(roof[1], roof[0], 0.7) : roof[1]) : kind === "smooth" ? (n > 200 ? roof[0] : roof[1]) : (j % 3 === 2 ? roof[0] : (i + (Math.floor(j / 3) & 1) * 2) % 4 === 0 ? mix(roof[1], roof[0], 0.5) : n < 50 ? roof[2] : roof[1]);
      if (j === 0) color = roof[2];
      if (j === h - 1) color = roof[0];
      l.px(x + i, y + drop + j, color);
    }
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
// Smoke climbs from a chimney, drifting to the right. A house that knows the hour only says where: see plumes().
function smoke(g, x, y, [dk, lt] = ["#8b93a3", "#dfe3ea"], size = 1) {
  if (clocked) { g.chimneys.push({ x, y, tones: [dk, lt], size }); return; }
  const up = Math.round(24 * size);
  g.flip(x - 5 * size, y - up, 22 * size, up + 2, 4, (quick) => {
    for (let k = 0; k < 4; k += 1) {
      const age = k + quick / 4;
      const r = (1.2 + age * 0.55) * size;
      const cy = y - 2 - age * 3.6 * size;
      if (cy < -1) continue;
      const a = Math.round((0.72 - age * 0.15) * 20) / 20;
      if (a > 0) ball(g, x + age * 1.7 * size + Math.sin(age * 2), cy, r, r * 0.85, [withAlpha(dk, a), withAlpha(lt, a), withAlpha("#ffffff", a)]);
    }
  });
}
const BLOOMS = ["#e2443f", "#ffcf4d", "#f6e6c8", "#e08fb4", "#b98be0"];
function flowerBox(g, x, y, w, seed, wood = "#7a4a26") {
  g.rect(x, y + 1, w, 2, wood);
  g.rect(x, y + 3, w, 1, OUTLINE);
  const tone = hash8(seed, 3, 9) % 3; // a box holds one or two colours, not all of them
  for (let i = 0; i < w; i += 1) g.px(x + i, y - (hash8(i, seed, 5) & 1), i % 2 ? "#4f8f3a" : BLOOMS[(tone + (hash8(i >> 1, seed, 6) & 1)) % 5]);
}
// Leaves that climb a wall from the ground, with flowers or without.
function climber(g, x, y, w, h, seed, leaves = ["#3f7a34", "#4a8f38", "#6faf4a"], bloom = null) {
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const edge = Math.abs(i + 0.5 - w / 2) / (w / 2);
    const n = hash8(i, j, seed);
    if (n < 70 + (j / h) * 120 + edge * 60) continue;
    g.px(x + i, y - j, bloom && n > 238 ? bloom : leaves[n % 3]);
  }
}
const lantern = (g, x, y, glass = "#fff1a8") => { g.rect(x, y, 3, 4, "#2b2b36"); shine(g, "lamp", [x, y, 3, 4], (on) => g.rect(x + 1, y + 1, 1, 2, on ? glass : "#6d6a70")); };

// What's sold where: one board for each shop.
const SHOP_SIGNS = {
  meadow: ["BAKERY", "BOOKS", "TOYS", "TAILOR", "CHEESE", "INN", "HERBS", "CLOCKS", "WINE", "SHOES", "HONEY", "TEA"], sand: ["SPICES", "RUGS", "LAMPS", "TEA", "DATES", "POTTERY", "SILK", "MAPS"], snow: ["COCOA", "SKIS", "WOOL", "INN", "BREAD", "SLEDS", "FURS", "CANDLES", "BOOTS", "SOUP"],
  neon: ["RAMEN", "ARCADE", "NOODLE", "SYNTH", "24/7", "KARAOKE", "BYTES", "SUSHI", "BAR", "SPA", "PAWN", "EYES", "TEA", "CHIPS", "GUM", "TOFU", "VR", "HOTEL", "TATTOO"], rust: ["BOLTS", "FORGE", "TOOLS", "PARTS", "PUB", "WELDING", "GEARS", "COAL", "BOILERS", "CHAINS"], harbor: ["FISH", "ROPES", "SAILS", "CAFE", "CHARTS", "NETS", "BAIT", "PAINT", "BOATS", "RUM"], orbit: ["OXYGEN", "SEEDS", "SUITS", "CAFE", "ROVERS", "LAB", "MAIL", "PLANTS"],
  cave: ["LAMPS", "ORE", "ROPE", "SOUP", "GEMS", "PICKS", "SPORES", "HIDES", "TEA"], rift: ["ECHOES", "KEYS", "HOURS", "DREAMS", "NAMES", "ODDS", "MOONS", "WISHES", "SHADOWS", "TIDES", "WINDS", "STARS"],
};
const tradeOf = (spec, list) => {
  const one = spec.pick(list);
  return spec.sign ?? one; // the plan knows better: a pub is a pub
};
// A round light in a gable or over a door: the last to go out.
const roundLight = (g, spec, cx, cy, r, tones3, outline, off = ["#2c3a52", "#4a6484", "#a8c8e4"]) => shine(g, "window", [cx - r, cy - r, r * 2 + 1, r * 2 + 1], (on) => g.part((l) => ball(l, cx, cy, r, r, on ? tones3 : off), { outline }), 1 + (spec.salt & 63));
// The face of a clock: lit from behind as long as it's dark.
const clockFace = (g, cx, cy, r) => shine(g, "always", [cx - r - 1, cy - r - 1, r * 2 + 3, r * 2 + 3], (on) => g.part((l) => ball(l, cx, cy, r, r, on ? ["#d9c7a2", "#fff6dc", "#ffffff"] : ["#a8966e", "#d0c29a", "#ddd2b0"])));
// What's written on a shop: a lamp hangs over it while it's open.
const litText = (g, str, cx, y, color, maxWidth) => shine(g, "sign", [cx - maxWidth / 2 - 1, y - 1, maxWidth + 2, 7], (on) => signText(g, str, cx, y, on ? color : mix(color, "#4d4a58", 0.4), maxWidth));
function signText(g, str, cx, y, color, maxWidth) {
  let label = str;
  while (label.length > 1 && textWidth(label, "3x5") > maxWidth) label = label.slice(0, -1);
  text(g, label, Math.round(cx - textWidth(label, "3x5") / 2), y, color, { font: "3x5" });
}
const goodsOf = (b, d) => d.pick(GOODS[b.name] ?? GOODS.meadow);
const clothOf = (b, d) => d.pick(STALL_CLOTH[b.name] ?? STALL_CLOTH.meadow);

// ---------------------------------------------------------------- the river town and the mountain village: gables

const PLASTERS = ["#f0e2c4", "#e9d3a0", "#ecd0bc", "#d8dcc6", "#f4eee0", "#d3b48c", "#c9d3d6", "#e6b98c", "#dfa58f", "#b9cbb4", "#e8dcb0", "#cdb7c6"];
const MEADOW_ROOFS = [["#8f3524", "#b5482f", "#cf6548"], ["#4a6472", "#5f7d8c", "#7c9aa8"], ["#6e4a2c", "#8f6540", "#ad8255"], ["#4d6640", "#668552", "#86a56c"], ["#9a7434", "#c29a4c", "#dcb96c"], ["#7a3a3a", "#a04e48", "#bf6e62"], ["#4b4a55", "#666570", "#85848f"], ["#a5562a", "#c9743c", "#e3955a"]];
const CABINS = ["#8a5a34", "#7a4a30", "#a06e42", "#6e5a4a", "#8f4a34", "#5f6f78", "#94683c", "#5c4436"];
const PAINTED_BOARDS = ["#a5402f", "#7f9a86", "#e6d6a8", "#5f7f96", "#d9c4a8", "#c98a4a"];
const THATCH = "#c29a4c";

// What the painter and the plan agree on. main: the house itself, in the box; annex: what was built against it later.
function gablePlan(d, b) {
  const snowy = b.name === "snow";
  const { w, h, kind } = d;
  const ground = h - 1;
  const centred = (dw, dh, cx = w / 2) => ({ x: Math.round(cx - dw / 2), y: ground - dh, w: dw, h: dh });
  if (kind === "tower") {
    const look = d.pick(["clock", "onion", "narrow", "narrow"]);
    if (look === "narrow") return { look, door: doorIn(d, 4, w - 8, ground, { cell: 14 }), foot: [wallFoot(4, w - 8, ground)] };
    return { look, door: centred(12, 16), foot: [wallFoot(4, w - 8, ground)] };
  }
  if (kind === "hall") {
    const look = d.pick(["guild", "guild", "market", "gables"]);
    const door = look === "guild" ? doorIn(d, 3, w - 6, ground, { cell: 15, doorW: 14, doorH: 17 }) : centred(14, 18);
    return { look, door, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "block") {
    const look = d.pick(snowy ? ["chalet", "chalet", "row"] : ["flats", "flats", "row"]);
    if (look === "row") {
      const n = w >= 84 ? 3 : 2;
      const cuts = [3];
      for (let i = 1; i < n; i += 1) cuts.push(Math.round(3 + ((w - 6) * i) / n) + d.int(-3, 3));
      cuts.push(w - 3);
      const at = d.int(0, n - 1);
      return { look, cuts, at, door: doorIn(d, cuts[at], cuts[at + 1] - cuts[at], ground), foot: [wallFoot(3, w - 6, ground)] };
    }
    return { look, door: centred(12, 17, look === "flats" && d.chance(0.4) ? w * d.pick([0.28, 0.72]) : w / 2), foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "farm") {
    // people at one end, the barn at the other
    const left = d.chance(0.5);
    const home = Math.round(w * (0.4 + d.next() * 0.1));
    const from = left ? 3 : w - 3 - home;
    const door = doorIn(d, from, home, ground);
    const look = d.pick(["long", "barn", "barn"]);
    const back = look === "barn" ? 3 : 0; // the barn stands a step back
    const barn = left ? { x: 3 + home, w: w - 6 - home } : { x: 3, w: w - 6 - home };
    return { look, left, home: { x: from, w: home }, barn, back, door, foot: [wallFoot(from, home, ground), wallFoot(barn.x, barn.w, ground - back)] };
  }
  if (kind === "hut") {
    const look = d.pick(snowy ? ["cabin", "cabin", "aframe", "stone"] : ["stone", "stone", "cabin", "cabin", "round"]);
    const door = centred(9, 13, look === "cabin" || look === "stone" ? w * d.pick([0.34, 0.5, 0.66]) : w / 2);
    if (look === "round") return { look, door: { ...door, y: door.y - 1 }, foot: roundFoot(w / 2, ground - 4, w / 2 - 4, 4) };
    return { look, door, foot: [look === "aframe" ? wallFoot(1, w - 2, ground) : wallFoot(3, w - 6, ground)] };
  }
  const shop = kind === "shop";
  const wide = w >= 47;
  const annexW = wide && d.chance(shop ? 0.2 : 0.5) ? d.int(12, Math.max(12, Math.min(20, w - (shop ? 46 : 33)))) : 0;
  const left = d.chance(0.5);
  const main = { x: annexW && left ? annexW - 2 : 0, w: annexW ? w - annexW + 2 : w };
  const deck = !shop && !annexW && h >= 54 && d.chance(0.2) ? 6 : 0; // a wooden floor in front, two steps up
  const front = shop ? d.chance(0.22) : main.w <= 44 ? d.chance(0.55) : d.chance(0.3);
  const door = doorIn(d, main.x + 3, main.w - 6, ground - deck, shop ? { cell: 20, doorW: 10 } : {});
  const foot = [wallFoot(main.x + 3, main.w - 6, ground)];
  const back = d.int(2, 5);
  const annex = annexW && { x: left ? 2 : main.x + main.w - 4, w: annexW, left, back, tall: d.int(25, Math.min(34, h - 20)), kind: d.pick(snowy ? ["lean", "lean", "wood", "wood", "store"] : ["lean", "lean", "wood", "store", "glass"]) };
  if (annex) foot.push(wallFoot(left ? 3 : main.x + main.w - 3, annexW - (left ? 4 : 3), ground - back, h - annex.tall + 8));
  return { look: front ? "front" : "side", main, annex, deck, door: { ...door, step: deck ? ground : null }, foot };
}

// How this house is built and coloured: what every part of it is painted with.
function gableStyle(g, b, spec) {
  const snowy = b.name === "snow";
  const roof = snowy ? [SNOW[0], SNOW[1], SNOW[2]] : spec.pick(MEADOW_ROOFS);
  const finish = spec.pick(snowy ? ["logs", "logs", "logs", "tyrol", "tyrol", "stonelog", "boards"] : ["plaster", "plaster", "timber", "timber", "timber", "mixed", "brick", "boards", "stone"]);
  const paint = { boards: snowy ? ["#a5402f", "#5f7f96", "#c98a4a", "#6f8a74"] : PAINTED_BOARDS, brick: ["#a8553c", "#b56e4a", "#8f4a3a", "#c08a5a"], stone: ["#b3aa9c", "#a59f98", "#c2b08e"] }[finish] ?? (snowy ? CABINS : PLASTERS);
  const tone = ramp(spec.pick(paint), snowy ? 0.4 : 0.26, 0.35);
  const white = ramp(spec.pick(snowy ? ["#eadfca", "#e6d3b0", "#dfe3e2"] : ["#f0e2c4", "#e9d3a0", "#f4eee0"]), 0.24, 0.35);
  const stone = ramp(snowy ? "#8b95a5" : spec.pick(["#a39c92", "#a8a090", "#97938f"]));
  const pale = !snowy && (finish === "boards" || finish === "brick");
  const trim = snowy ? "#4a2e1a" : pale ? "#f2ead8" : spec.pick(["#6b4226", "#6b4226", "#5a3a2a", "#4a5a4a"]);
  const beam = ramp(spec.pick(snowy ? ["#4a2e1a"] : ["#6b4226", "#5a3a2a", "#7a5232", "#4a3a34"]));
  const st = {
    snowy, roof, finish, tone, white, stone, trim, beam,
    glass: pale ? "#ffc94f" : b.glass, // lit glass still shows in a white frame
    roofKind: snowy ? "smooth" : roof[1] === THATCH ? "thatch" : spec.pick(["tile", "tile", "scale"]),
    timbered: finish === "timber" || finish === "mixed",
    door: spec.pick(snowy ? ["#b5402f", "#3d6aa8", "#4a7a5a", "#c98f3a", "#6e4526"] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#7a4a26", "#6a4a7a", "#c98f3a", "#3f7a78"]),
    shutters: spec.pick(snowy ? ["#b5402f", "#3f6f52", "#3d6aa8", null] : ["#5a7a3a", "#8f3f2f", "#3f6a8a", "#c98f3a", "#6f8f9a", null, null]),
    boxes: spec.pick([0, 90, 170]), // how many windows have flowers
    curtain: spec.chance(0.4) ? "#fff6dc" : null,
    barge: snowy ? [SNOW[0], SNOW[1], SNOW[2]] : spec.chance(0.3) ? ["#c9bda4", "#f2ead8", "#ffffff"] : [beam[0], beam[1], beam[2]],
  };
  // The wall from its top to the ground; low: how much of it is the ground floor.
  st.wall = (l, x, y, ww, hh, low = hh) => {
    const top = y + hh - low;
    const base = Math.max(2, Math.min(6, Math.round(low * 0.18)));
    switch (finish) {
      case "logs": logwork(l, x, y, ww, hh, tone); break;
      case "tyrol": logwork(l, x, y, ww, hh, tone); if (low < hh || hh < 24) { plaster(l, x, top, ww, low, white, spec.salt); l.rect(x, top, ww, 1, beam[0]); } break;
      case "stonelog": logwork(l, x, y, ww, hh, tone); fieldstone(l, x, low < hh ? top : y + hh - 9, ww, low < hh ? low : 9, stone, spec.salt); return;
      case "boards": boards(l, x, y, ww, hh, tone, snowy ? 4 : 3, snowy || Boolean(spec.salt & 1)); for (const ex of [x, x + ww - 2]) l.rect(ex, y, 2, hh, trim); break;
      case "brick": brickwork(l, x, y, ww, hh, tone, spec.salt); l.rect(x, y + hh - base, ww, 1, tone[0]); return;
      case "stone": fieldstone(l, x, y, ww, hh, tone, spec.salt); return;
      case "mixed": plaster(l, x, y, ww, hh, tone, spec.salt); if (low < hh) { fieldstone(l, x, top, ww, low, stone, spec.salt); return; } break;
      default: plaster(l, x, y, ww, hh, tone, spec.salt);
    }
    brickwork(l, x, y + hh - base, ww, base, stone, 3);
  };
  // the frame of a timbered wall
  st.frame = (s, x, y, ww, hh, floors, { cols, step }) => {
    if (floors > 1 && !st.timbered && !snowy && finish !== "boards") for (let f = 1; f < floors; f += 1) s.rect(x + 1, Math.round(y + hh - (hh / floors) * f), ww - 2, 1, tone[0]);
    if (!st.timbered) return;
    const base = 5;
    const low = finish === "mixed" && floors > 1 ? hh / floors : 0;
    for (let c = 0; c <= cols; c += 1) {
      const px = c === cols ? x + ww - 2 : Math.round(x + c * step);
      s.rect(px, y, 2, hh - Math.max(base, low), beam[1]);
      s.rect(px, y, 1, hh - Math.max(base, low), beam[2]);
    }
    for (let f = 0; f <= floors; f += 1) {
      if (!f && low) continue;
      const fy = f === 0 ? y + hh - base - 2 : Math.round(y + hh - (hh / floors) * f);
      if (fy >= y - 1) { s.rect(x, Math.max(y, fy), ww, 2, beam[1]); s.rect(x, Math.max(y, fy) + 1, ww, 1, beam[0]); }
    }
  };
  st.windows = (s, list) => {
    for (const p of list) {
      if (st.shutters && p.w <= 7 && p.h > 5 && !p.bare) for (const sx of [p.x - 4, p.x + p.w + 1]) {
        s.rect(sx, p.y - 1, 3, p.h + 2, st.shutters);
        s.rect(sx, p.y + (p.h >> 1), 3, 1, mix(st.shutters, "#1c1236", 0.35));
      }
      const i = litPane(s, spec, snowy ? 0.86 : 0.6, p, { frame: trim, glass: st.glass, dark: snowy ? "#4a5f7a" : "#41586e", sill: snowy ? SNOW[2] : tone[2], curtain: p.w > 5 ? st.curtain : null });
      if (!snowy && p.floor > 0 && hash8(i, spec.salt, 8) < st.boxes) flowerBox(s, p.x - 2, p.y + p.h, p.w + 4, i + spec.salt);
    }
  };
  // snow slides: a thick lip at the eaves and ice under it
  st.eaves = (s, x, y, ww) => {
    if (!snowy) return;
    s.part((l) => {
      for (let i = 0; i < ww; i += 1) l.rect(x + i, y - 3, 1, 4 + (hash8((x + i) >> 2, spec.salt, 2) % 3), (x + i) % 9 > 6 ? SNOW[0] : i > ww - 5 ? SNOW[0] : SNOW[1]);
    });
    s.rect(x + 1, y - 3, ww - 3, 2, SNOW[2]);
    for (let i = 3; i < ww - 3; i += 4 + (hash8(i, spec.salt, 4) % 4)) {
      const n = 2 + (hash8(i, spec.salt, 5) % 4);
      const top = y + 2 + (hash8((x + i) >> 2, spec.salt, 2) % 3);
      s.rect(x + i, top, 1, n, "#dff2fb");
      s.px(x + i, top + n - 1, "#a8d4ee");
    }
  };
  // a roof that falls towards us, over a wall `ww` wide
  st.side = (s, x, ww, roofH, inset, insetR = inset) => {
    s.part((l) => {
      slope(l, x, 0, ww, roofH + 3, roof, { inset, insetR, seed: spec.salt, kind: st.roofKind, course: st.roofKind === "thatch" ? 9 : 4 });
      if (snowy) for (let i = 0; i < (ww * roofH) / 60; i += 1) {
        const sx = x + ((hash8(i, spec.salt, 1) * ww) >> 8);
        const sy = 3 + ((hash8(i, spec.salt, 2) * (roofH - 4)) >> 8);
        if (l.get(sx, sy)) l.rect(sx, sy, Math.max(1, Math.min(5, x + ww - 5 - sx)), 1, i & 1 ? SNOW[0] : SNOW[2]);
      }
    });
    if (snowy) {
      // where the snow slid off, the shingles show
      if (spec.chance(0.6)) {
        const px = x + spec.int(8, Math.max(9, ww - 26));
        const sw = spec.int(9, 15);
        const sh = spec.int(4, 8);
        for (let j = 0; j < sh; j += 1) s.rect(px + (j % 3), roofH - 2 - sh + j, sw - (j % 2) * 2, 1, j % 3 === 2 ? "#4a2e1a" : "#7a5232");
        s.rect(px, roofH - 3 - sh, sw, 1, SNOW[0]);
      }
    } else {
      s.rect(x + inset + 1, 1, ww - inset - insetR - 2, 1, mix(roof[2], "#ffffff", 0.3));
      if (st.roofKind !== "thatch" && spec.chance(0.3)) for (let i = 0; i < 3; i += 1) { // moss on the shady side
        const mx = x + 6 + spec.int(0, Math.max(1, ww - 22));
        s.rect(mx, roofH - 3 - spec.int(0, 5), spec.int(4, 9), 1, "#6f8f4a");
      }
    }
    st.eaves(s, x, roofH + 2, ww);
  };
  // a gable that faces us, over a wall between cx ± half
  st.gable = (s, cx, top, half, rise, depth, { thick = snowy ? 5 : 3, seed = 0 } = {}) => {
    s.part((l) => gableRoof(l, cx, top, half, rise, depth, roof, { seed: spec.salt + seed, kind: snowy ? "smooth" : "tile", barge: st.barge, thick }));
    if (snowy && thick > 3) for (let i = Math.round(cx - half) + 4; i < cx + half - 4; i += 5) {
      const dy = Math.round(top + (Math.abs(i + 0.5 - cx) / half) * rise) + 5;
      s.rect(i, dy, 1, 2 + (hash8(i, spec.salt, 5) & 1), "#dff2fb");
    }
  };
  st.stack = (s, x, y, tall, always = false) => {
    chimneyStack(s, x, y, 6, tall, snowy ? stone : ramp(spec.pick(["#a86a4a", "#a39c92", "#8f4a3a"])), { pots: snowy ? 0 : 1 + (spec.salt & 1), snow: snowy });
    if (spec.smokes || always) smoke(s, x + 3, y - 1);
  };
  return st;
}

function gableTown(g, b, spec) {
  const st = gableStyle(g, b, spec);
  const paint = { tower: gableTower, hall: gableHall, block: gableBlock, farm: gableFarm, hut: gableHut }[spec.kind];
  if (paint) return paint(g, b, spec, st);
  const { plan, h } = spec;
  const { main, annex, deck } = plan;
  if (annex) gableAnnex(g, b, spec, st, annex);
  // the house itself, on an easel of its own size: whatever was built against it stays behind its eaves
  const s = easel(main.w, h - deck);
  gableHouse(s, b, spec, st, { ...plan.door, x: plan.door.x - main.x });
  g.stamp(s, main.x, 0);
  if (deck) veranda(g, spec, st, plan.door);
  return g;
}

// A house or a shop, as wide and as high as its easel.
function gableHouse(g, b, spec, st, door) {
  const { w, h } = g;
  const { kind } = spec;
  const { snowy, roof, tone, beam } = st;
  const shop = kind === "shop";
  const floors = shop ? Math.min(2, spec.floors) : h < 52 ? 1 : Math.max(1, Math.min(2, spec.floors));
  const wallH = floors === 2 ? Math.min(38, Math.round(h * 0.54)) : Math.min(27, Math.round(h * 0.46));
  const y = h - 1 - wallH; // the wall's top; one px at the bottom is the door's step
  const x = 3;
  const ww = w - 6;
  const roofH = y;
  let plan;
  let hangSign = null;
  if (spec.plan.look === "front") {
    // the gable faces the street
    const rise = Math.min(20, Math.round(ww * 0.38));
    const top = Math.max(roofH - rise, Math.round(roofH * 0.45));
    const depth = Math.max(8, top - 2);
    const inside = h - 1 - (top + rise);
    const low = inside / floors;
    g.part((l) => gableWall(l, w / 2, top, ww / 2, rise, h - 1, (sheet, ...at) => st.wall(sheet, ...at, Math.round(low))));
    plan = layout(door, x, h - 1 - inside, ww, inside, floors, shop ? { cell: 20, wide: 14 } : {});
    st.frame(g, x, h - 1 - inside, ww, inside, floors, plan);
    if (st.timbered) {
      g.rect(Math.round(w / 2) - 1, top + 3, 2, rise - 2, beam[1]);
      for (const side of [-1, 1]) stroke(g, w / 2, top + rise - 1, w / 2 + side * 9, top + rise - 5, beam[1]);
    } else if (st.finish !== "stone" && spec.chance(0.45)) { // boards up in the gable
      const [, ty] = [0, top + rise - 1];
      g.rect(x + 1, ty, ww - 2, 1, beam[0]);
      if (!snowy) for (let i = x + 4; i < x + ww - 3; i += 3) { const up = Math.round(top + (Math.abs(i + 0.5 - w / 2) / (ww / 2)) * rise) + 1; if (up < ty) g.rect(i, up, 1, ty - up, mix(tone[1], beam[1], 0.55)); }
    }
    st.windows(g, plan.wins);
    if (spec.chance(0.3)) roundLight(g, spec, w / 2, top + rise * 0.66, 3.4, ["#c98a3a", b.glass, "#fff6d0"], st.trim);
    else st.windows(g, [{ x: Math.round(w / 2) - 3, y: top + Math.round(rise * 0.52), w: 6, h: Math.max(4, Math.min(7, Math.round(rise * 0.42))), floor: 1 }]);
    doorway(g, door, st.door, { arch: spec.chance(0.5), frame: beam[0], glass: spec.chance(0.3) ? b.glass : null });
    if (shop) hangSign = shopFront(g, b, spec, plan, { x, ww, y: h - 1 - inside, wallH: inside, snowy });
    else if (spec.chance(0.5)) lantern(g, door.x + door.w + 2, door.y + 2);
    st.gable(g, w / 2, top, w / 2 - 0.5, rise + 2, depth);
    if (floors === 2 && snowy && !shop && spec.chance(0.7)) balcony(g, x + 1, Math.round(h - 1 - inside / 2) - 3, ww - 2, tone);
    st.stack(g, spec.chance(0.5) ? Math.round(w * 0.68) : Math.round(w * 0.18), Math.max(4, top - Math.round(depth * 0.35)), 9);
    if (hangSign) hangSign();
  } else {
    // the long side faces the street, under a slope
    const inset = spec.int(1, 7);
    const wing = !shop || w >= 60 ? w >= 46 && spec.chance(0.45) : false;
    const jetty = floors === 2 && !snowy && !shop && spec.chance(0.35); // the upper floor leans out over the street
    g.part((l) => st.wall(l, x, y - 1, ww, wallH + 1, Math.round(wallH / floors)));
    plan = layout(door, x, y, ww, wallH, floors, shop ? { cell: 20, wide: 14 } : {});
    st.frame(g, x, y, ww, wallH, floors, plan);
    if (st.timbered && !shop) for (const p of plan.wins) if (p.floor === 0 && st.finish === "timber" && hash8(p.col, spec.salt, 9) > 150) stroke(g, p.x - 3, h - 8, p.x + p.w + 2, p.y + p.h + 2, beam[1]);
    if (jetty) {
      const jy = Math.round(h - 1 - wallH / 2);
      g.rect(x - 1, jy, ww + 2, 2, beam[1]);
      g.rect(x - 1, jy + 2, ww + 2, 1, beam[0]);
      for (let i = x + 1; i < x + ww - 1; i += 5) g.rect(i, jy + 3, 2, 1, beam[2]);
      g.rect(x + 1, jy + 4, ww - 2, 1, withAlpha("#1c1236", 0.3));
    }
    st.windows(g, plan.wins);
    doorway(g, door, st.door, { arch: spec.chance(0.35), frame: beam[0], glass: spec.chance(0.3) ? b.glass : null });
    if (shop) hangSign = shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy });
    else if (spec.chance(0.4)) lantern(g, door.x - 5, door.y + 2);
    st.side(g, 0, w, roofH, inset, spec.chance(0.7) ? inset : 0);
    if (wing) {
      // a gable built onto the front
      const half = Math.min(15, Math.round(w * 0.24));
      const cx = spec.chance(0.5) ? half + 3 : w - half - 3;
      const rise = Math.round(half * 0.85);
      const top = Math.max(7, roofH - rise + (floors === 2 ? 2 : -1));
      g.part((l) => gableWall(l, cx, top, half - 2, rise, roofH + (floors === 2 ? 5 : 3), (sheet, ...at) => (snowy ? boards(sheet, ...at, tone, 4, true) : plaster(sheet, ...at, st.finish === "stone" || st.finish === "brick" ? st.white : tone, 2))));
      st.windows(g, [{ x: cx - 3, y: Math.round(top + rise * 0.5), w: 6, h: 6, floor: 1, bare: true }]);
      st.gable(g, cx, top, half, rise + 1, Math.max(6, Math.min(top - 1, Math.round(rise * 0.9))), { thick: snowy ? 3 : 2, seed: 1 });
    } else if (roofH > 22 && w >= 34 && spec.chance(0.6)) dormers(g, b, spec, st, w > 54 ? [0.28, 0.72] : [spec.pick([0.34, 0.5, 0.62])], roofH, spec.chance(0.4));
    st.stack(g, Math.round(w * (spec.chance(0.5) ? 0.76 : 0.14)), Math.max(4, Math.round(roofH * 0.2)), Math.round(roofH * 0.34) + 4);
    if (!shop && snowy && floors === 2 && spec.chance(0.7)) balcony(g, 5, y + Math.round(wallH * 0.47), w - 10, tone);
    if (hangSign) hangSign();
    if (!snowy && !shop && spec.chance(0.12)) { // a cock on the ridge
      const cx = Math.round(w * 0.5);
      g.rect(cx, 0, 1, 4, "#2b2b36"); g.rect(cx - 2, 0, 5, 1, "#2b2b36"); g.rect(cx + 2, 0, 2, 2, "#d9a13a");
    }
  }
  if (shop || spec.plan.deck) return;
  // over the door: a little roof of its own, a rose, or nothing
  const over = spec.int(0, 5);
  if (over < 2 && door.y - 9 > y + (floors === 2 ? wallH / 2 : 0)) {
    const cx = door.x + door.w / 2;
    g.part((l) => gableRoof(l, cx, door.y - 9, door.w / 2 + 4, 4, 5, roof, { kind: "smooth", barge: st.barge, thick: 2 }));
    for (const px of [door.x - 3, door.x + door.w + 2]) g.rect(px, door.y - 1, 1, 4, beam[1]);
  } else if (over === 2 && !snowy) climber(g, door.x + door.w + 1, h - 2, 5, 22, spec.salt, undefined, spec.pick(["#e2443f", "#f6e6c8", "#e08fb4", null]));
  // something by the wall, where there's neither door nor window
  const side = spec.chance(0.5) ? 3 : w - 13;
  if (![door, ...plan.wins.filter((p) => p.floor === 0)].every((p) => p.x + p.w + 1 < side || p.x - 1 > side + 9)) return;
  const what = spec.int(0, 6);
  if (snowy && what < 3) logPile(g, side, h - 1, 3, 3);
  else if (snowy && what < 5) g.part((l) => { l.rect(side + 3, h - 18, 2, 17, spec.salt & 1 ? "#c0392f" : "#3d6aa8"); l.rect(side + 6, h - 18, 2, 17, spec.salt & 1 ? "#c0392f" : "#3d6aa8"); }); // skis
  else if (snowy) g.part((l) => { l.rect(side + 1, h - 8, 8, 2, "#c0392f"); l.rect(side, h - 5, 10, 1, "#8f6540"); l.rect(side + 2, h - 6, 1, 2, "#8f6540"); l.rect(side + 7, h - 6, 1, 2, "#8f6540"); }); // a sled
  else if (what < 2) g.part((l) => { ball(l, side + 4.5, h - 5, 4.5, 4, ramp("#4a8f38"), 0.8, spec.salt); });
  else if (what === 2) g.part((l) => { l.rect(side + 1, h - 9, 7, 8, "#9a6436"); l.rect(side + 1, h - 7, 7, 1, "#4a4f5a"); l.rect(side + 1, h - 4, 7, 1, "#4a4f5a"); }); // a rain barrel
  else if (what === 3) climber(g, side < 9 ? 3 : w - 8, h - 3, 5, 26, spec.salt);
  else if (what === 4) g.part((l) => { l.rect(side, h - 6, 10, 2, "#a5743f"); l.rect(side + 1, h - 4, 1, 3, "#7a5232"); l.rect(side + 8, h - 4, 1, 3, "#7a5232"); }); // a bench
  else if (what === 5) logPile(g, side, h - 1, 3, 2);
  else g.part((l) => { for (const i of [0, 5]) { l.rect(side + i, h - 4, 4, 3, "#b5622f"); ball(l, side + i + 2, h - 6, 2.4, 2.2, ramp(i ? "#4a8f38" : "#6faf4a"), 0.8, i); } }); // pots
}
function logPile(g, x, bottom, cols, rows, s = 3) {
  g.part((l) => {
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
      l.rect(x + i * s, bottom - s - j * s, s, s, (i + j) & 1 ? "#c08a54" : "#b57f4a");
      l.px(x + i * s + 1, bottom - s + 1 - j * s, "#7d5230");
    }
  });
}
function balcony(g, x, y, w, tone3) {
  g.part((l) => { l.rect(x, y, w, 2, tone3[2]); l.rect(x, y + 6, w, 2, tone3[1]); for (let i = x; i < x + w; i += 3) l.rect(i, y + 2, 2, 4, tone3[1]); });
  g.rect(x + 1, y - 1, w - 2, 1, SNOW[2]);
}
function dormers(g, b, spec, st, places, roofH, flat = false) {
  const { w } = g;
  for (const at of places) {
    const cx = Math.round(w * at);
    const top = Math.round(roofH * 0.42);
    g.part((l) => plaster(l, cx - 4, top + 3, 9, 8, st.tone));
    st.windows(g, [{ x: cx - 2, y: top + 5, w: 5, h: 5, floor: 1, bare: true }]);
    if (flat) g.part((l) => { l.rect(cx - 6, top + 1, 13, 3, st.roof[1]); l.rect(cx - 6, top + 1, 13, 1, st.roof[2]); l.rect(cx - 6, top + 3, 13, 1, st.roof[0]); });
    else g.part((l) => gableRoof(l, cx + 0.5, top, 7, 5, 6, st.roof, { kind: "smooth", barge: st.snowy ? SNOW : st.roof, thick: 2 }));
  }
}
// A wooden floor along the front, a roof on posts over it, steps to the door.
function veranda(g, spec, st, door) {
  const { w, h } = spec;
  const wood = st.snowy ? ramp("#8a5a34") : ramp(spec.pick(["#8f6540", "#a5743f", "#e6dcc8"]));
  const floor = h - 7;
  g.part((l) => { l.rect(3, floor, w - 6, 3, wood[2]); for (let i = 3; i < w - 3; i += 4) l.px(i, floor + 1, wood[1]); l.rect(3, floor + 3, w - 6, 3, wood[0]); for (let i = 6; i < w - 5; i += 5) l.rect(i, floor + 3, 1, 3, "#2a1c14"); });
  const top = floor - 19;
  const posts = [4, w - 6, ...(w > 44 ? [Math.round(w / 2) - 1] : [])].filter((px) => px + 2 < door.x - 1 || px > door.x + door.w);
  for (const px of posts) g.part((l) => { l.rect(px, top + 4, 2, floor - top - 3, wood[1]); l.rect(px, top + 4, 1, floor - top - 3, wood[2]); });
  // the rail, open where the steps are
  for (let i = 4; i < w - 4; i += 1) if (i < door.x - 3 || i > door.x + door.w + 2) { g.px(i, floor - 6, wood[2]); g.px(i, floor - 5, wood[0]); if (i % 3 === 0) g.rect(i, floor - 4, 1, 4, wood[1]); }
  g.part((l) => leanRoof(l, 1, top - 1, w - 2, 6, st.roof, { seed: spec.salt, kind: st.snowy ? "smooth" : "tile" }));
  if (st.snowy) g.rect(2, top - 1, w - 4, 2, SNOW[2]);
  g.part((l) => { l.rect(door.x - 1, floor + 1, door.w + 2, 2, wood[2]); l.rect(door.x - 1, floor + 3, door.w + 2, 1, wood[0]); l.rect(door.x - 2, floor + 4, door.w + 4, 2, wood[1]); });
}
// What was built against the house later: lower, a step back.
function gableAnnex(g, b, spec, st, { x, w, left, back, tall, kind }) {
  const { h } = spec;
  const bottom = h - 1 - back;
  const top = h - tall;
  const wall = top + 9;
  const wx = left ? x + 1 : x + 1;
  const ww = w - 2;
  const wood = st.snowy ? ramp("#7a4a30") : ramp(spec.pick(["#8f6540", "#9a7a50", "#7f8a72"]));
  if (kind === "glass") {
    // a winter garden: more glass than wall
    g.part((l) => {
      l.rect(wx, wall, ww, bottom - wall, "#8fb8b0");
      l.rect(wx, bottom - 4, ww, 4, st.white[1]);
    });
    for (let i = 0; i < 4; i += 1) g.part((l) => ball(l, wx + 2 + ((i * 5) % Math.max(1, ww - 3)), bottom - 6 - (i & 1) * 3, 2.6, 3, ramp(["#4a8f38", "#6faf4a", "#3f7a34"][i % 3]), 0.7, i));
    for (let i = 0; i <= ww; i += 4) g.rect(wx + Math.min(i, ww - 1), wall, 1, bottom - wall - 4, "#f2ead8");
    g.rect(wx, wall + 5, ww, 1, "#f2ead8");
    g.part((l) => leanRoof(l, x - 1, top + 2, w + 2, 6, ["#7fa8a4", "#a8d0c8", "#e0f4ee"], { tall: left ? 4 : -4, kind: "sheet" }));
    return;
  }
  g.part((l) => {
    if (kind === "wood" || kind === "store") boards(l, wx, wall - 3, ww, bottom - wall + 3, wood, 3, true);
    else if (st.snowy || st.finish === "stone") fieldstone(l, wx, wall - 3, ww, bottom - wall + 3, st.stone, spec.salt);
    else st.wall(l, wx, wall - 3, ww, bottom - wall + 3);
  });
  if (kind === "wood") {
    g.rect(wx + 1, wall + 2, ww - 3, bottom - wall - 2, "#2a1c14");
    logPile(g, wx + 2, bottom, Math.floor((ww - 4) / 3), Math.floor((bottom - wall - 3) / 3));
  } else if (kind === "store") {
    const dw = Math.min(10, ww - 4);
    const dx = wx + Math.round((ww - dw) / 2);
    g.rect(dx - 1, bottom - 13, dw + 2, 13, wood[0]);
    g.rect(dx, bottom - 12, dw, 12, mix(st.door, "#5a4a3a", 0.4));
    stroke(g, dx, bottom - 2, dx + dw - 1, bottom - 11, wood[2]);
    g.rect(dx, bottom - 12, dw, 1, wood[2]);
    g.rect(dx, bottom - 6, dw, 1, wood[2]);
  } else st.windows(g, [{ x: wx + Math.round(ww / 2) - 3, y: bottom - 12, w: 6, h: 6, floor: 0, bare: ww < 15 }]);
  g.part((l) => leanRoof(l, x - 1, top + 1, w + 2, 8, st.snowy ? SNOW : st.roof[1] === THATCH ? MEADOW_ROOFS[2] : st.roof, { tall: left ? 4 : -4, seed: spec.salt, kind: st.snowy ? "smooth" : "tile" }));
}

// The ground floor of a shop: a big window with goods, an awning, the name.
function shopFront(g, b, spec, plan, { x, ww, y, wallH, snowy }) {
  const [ca, cb] = clothOf(b, spec);
  const goods = goodsOf(b, spec);
  const base = y + wallH;
  for (const p of plan.wins) if (p.floor === 0) {
    const wy = base - 15;
    shine(g, "shop", [p.x, wy, p.w, 10], (on) => {
      pane(g, p.x, wy, p.w, 10, { frame: "#4a2e1a", lit: on, glass: "#ffefb0", bars: false, sill: "#c9a878" });
      for (let i = 1; i < p.w - 2; i += 4) {
        g.rect(p.x + i, wy + 6 - (i & 1), 3, 4 + (i & 1), gleam(goods[(i >> 2) % 3], mix(goods[(i >> 2) % 3], "#2a3148", 0.45)));
        g.px(p.x + i, wy + 6 - (i & 1), mix(goods[(i >> 2) % 3], "#ffffff", on ? 0.5 : 0.1));
      }
    });
  }
  const ay = base - 22;
  if (spec.chance(0.75)) {
    g.part((l) => awning(l, x - 2, ay, ww + 4, 7, ca, cb, spec.int(3, 7)));
    if (snowy) g.rect(x - 1, ay - 1, ww + 2, 2, SNOW[2]);
  } else { // a painted board over the whole front instead
    g.part((l) => { l.rect(x - 1, ay + 1, ww + 2, 6, ca); l.rect(x - 1, ay + 1, ww + 2, 1, mix(ca, "#ffffff", 0.35)); l.rect(x - 1, ay + 6, ww + 2, 1, "#c9a24a"); });
  }
  const label = tradeOf(spec, SHOP_SIGNS[b.name]);
  spec.trade = label;
  const sw = Math.min(ww - 4, textWidth(label, "3x5") + 8);
  const sx = Math.round(x + ww / 2 - sw / 2);
  const sy = ay - 9;
  const board = spec.pick(["#6b3f22", "#2f4a44", "#7a2f2a", "#2f3f5a"]);
  // the caller hangs the board once the roof is on: over a low shop it covers the eaves
  return () => {
    g.part((l) => { l.rect(sx, sy, sw, 9, board); l.rect(sx, sy, sw, 1, "#c9a24a"); l.rect(sx, sy + 8, sw, 1, "#c9a24a"); });
    litText(g, label, sx + sw / 2, sy + 2, "#fff1a8", sw - 4);
  };
}

// The town's great house: a guild hall under one roof, a market hall on arches, or stepped gables side by side.
function gableHall(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { snowy, tone, beam, roof } = st;
  const x = 3;
  const ww = w - 6;
  const clockAt = (cx, cy, r = 5.4) => {
    clockFace(g, cx, cy, r);
    g.rect(Math.round(cx), Math.round(cy) - 4, 1, 4, OUTLINE);
    g.rect(Math.round(cx), Math.round(cy), 3, 1, OUTLINE);
  };
  const flags = (list, y) => {
    const cloth = spec.pick(["#e2443f", "#3f6a8a", "#5a7a3a", "#6a4a7a"]);
    for (const at of list) {
      const bx = Math.round(w * at) - 3;
      g.part((l) => { l.rect(bx, y, 7, 15, cloth); l.rect(bx + 3, y, 1, 13, "#ffcf4d"); l.rect(bx + 3, y + 14, 1, 1, "#f0e2c4"); });
    }
  };
  if (look === "gables") {
    // three merchants' fronts with steps up both sides
    const wallH = Math.round(h * 0.5);
    const y = h - 1 - wallH;
    st.side(g, 4, w - 8, y - 6, 4);
    const n = w > 104 ? 3 : 2;
    const each = ww / n;
    const wins = [];
    for (let k = 0; k < n; k += 1) {
      const from = Math.round(x + each * k);
      const to = Math.round(x + each * (k + 1));
      const mine = ramp(spec.pick(snowy ? ["#eadfca", "#c98a6a", "#dfe3e2", "#d9b98a"] : PLASTERS), 0.26, 0.35);
      const steps = 4;
      const up = Math.min(6, Math.floor((y - 6) / steps));
      const cutAt = (s) => Math.round(((to - from) / 2 - 4) * (s / steps));
      const stepAt = (i) => { let s = steps; while (s && (i < from + cutAt(s) || i >= to - cutAt(s))) s -= 1; return y - s * up; };
      g.part((l) => {
        cutWall(l, from, to, stepAt, h - 1, (sheet, ...where) => (st.finish === "brick" ? brickwork(sheet, ...where, tone, spec.salt + k) : plaster(sheet, ...where, mine, spec.salt + k)));
        for (let i = from; i < to; i += 1) l.rect(i, stepAt(i), 1, 2, "#f2ead8");
        brickwork(l, from, h - 6, to - from, 5, st.stone, 3);
      });
      if (snowy) for (let s = 0; s <= steps; s += 1) { const cut = Math.round(((to - from) / 2 - 4) * (s / steps)); const next = s === steps ? cut + 99 : Math.round(((to - from) / 2 - 4) * ((s + 1) / steps)); for (const px of [from + cut, to - next]) g.rect(px, y - s * up - 1, Math.min(next - cut, to - from - cut * 2), 2, SNOW[2]); }
      g.rect(from + 1, Math.round(y + wallH / 2), to - from - 2, 1, mine[0]);
      const cols = Math.max(2, Math.floor((to - from) / 14));
      for (let f = 0; f < 2; f += 1) for (let c = 0; c < cols; c += 1) {
        const cx = from + ((to - from) * (c + 0.5)) / cols;
        const p = { x: Math.round(cx) - 3, y: Math.round(h - 1 - (wallH / 2) * f - wallH / 4 - 5 + f), w: 6, h: 9, floor: f, bare: true };
        if (f || p.x + p.w + 2 < door.x || p.x - 2 > door.x + door.w) wins.push(p);
      }
      wins.push({ x: Math.round((from + to) / 2) - 3, y: y - up * 2 + 2, w: 6, h: 7, floor: 1, bare: true });
    }
    st.windows(g, wins);
    doorway(g, door, st.door, { arch: true, frame: beam[0] });
    for (const side of [door.x - 6, door.x + door.w + 3]) lantern(g, side, door.y + 3);
    if (spec.smokes) smoke(g, Math.round(w * 0.2), 4);
    return;
  }
  const wallH = Math.round(h * 0.5);
  const y = h - 1 - wallH;
  if (look === "market") {
    // stalls under the arches, the council above them
    g.part((l) => {
      (snowy ? fieldstone : brickwork)(l, x, y + 14, ww, wallH - 14, st.stone, spec.salt);
      if (snowy) logwork(l, x, y - 1, ww, 18, tone); else plaster(l, x, y - 1, ww, 18, tone, spec.salt);
      l.rect(x, y + 16, ww, 2, beam[1]);
    });
    const n = Math.max(3, Math.round(ww / 21)) | 1;
    const step = ww / n;
    const goods = goodsOf(b, spec);
    const [ca, cb] = clothOf(b, spec);
    for (let k = 0; k < n; k += 1) {
      const cx = x + step * (k + 0.5);
      const half = Math.round(step / 2) - 3;
      if (k !== n >> 1) {
        const top = y + 21;
        g.rect(Math.round(cx - half), top + 3, half * 2, h - 2 - top - 3, "#2a2018");
        g.rect(Math.round(cx - half) + 2, top + 1, half * 2 - 4, 2, "#2a2018");
        g.rect(Math.round(cx - half) + 1, top + 2, half * 2 - 2, 1, "#2a2018");
        for (let i = 0; i < half * 2; i += 1) g.rect(Math.round(cx - half) + i, top + 4, 1, 3, (i >> 1) & 1 ? ca : cb);
        g.rect(Math.round(cx - half), h - 8, half * 2, 6, "#8f6540");
        g.rect(Math.round(cx - half), h - 8, half * 2, 1, "#b98a5a");
        for (let i = 1; i < half * 2 - 2; i += 3) g.rect(Math.round(cx - half) + i, h - 10, 2, 2, goods[(i + k) % 3]);
      }
      if (k !== n >> 1) st.windows(g, [{ x: Math.round(cx) - 3, y: y + 4, w: 6, h: 8, floor: 1 }]);
    }
    doorway(g, door, st.door, { arch: true, frame: st.stone[0] });
    for (const side of [door.x - 6, door.x + door.w + 3]) lantern(g, side, door.y + 3);
    st.side(g, 0, w, y, 7);
    // a little tower in the middle of the ridge
    const cx = w / 2;
    g.part((l) => { plaster(l, Math.round(cx) - 8, 14, 16, y + 2, snowy ? st.white : tone, 4); });
    clockAt(cx, y - 4);
    g.part((l) => {
      for (let j = 0; j < 14; j += 1) { const half = 1 + j * 0.72; for (let i = Math.round(cx - half); i < cx + half; i += 1) l.px(i, j + 2, (i + 0.5 - cx) / half < -0.25 ? roof[2] : (i + 0.5 - cx) / half > 0.3 ? roof[0] : roof[1]); }
      l.rect(Math.round(cx) - 1, 0, 1, 3, "#d9a13a");
    });
    if (snowy) dormers(g, b, spec, st, [0.18, 0.82], y); else flags([0.12, 0.88], y - 1);
    return;
  }
  g.part((l) => st.wall(l, x, y - 1, ww, wallH + 1, Math.round(wallH / 2)));
  const plan = layout(door, x, y, ww, wallH, 2, { winH: 9 });
  st.frame(g, x, y, ww, wallH, 2, plan);
  st.windows(g, plan.wins);
  doorway(g, door, st.door, { arch: true, frame: beam[0] });
  st.side(g, 0, w, y, 8);
  const half = Math.round(w * 0.17);
  const cx = Math.round(w / 2);
  const rise = Math.round(half * 0.85);
  const top = Math.max(7, y - rise + 2);
  g.part((l) => gableWall(l, cx, top, half - 2, rise, y + 5, (sheet, ...at) => (snowy ? boards(sheet, ...at, tone, 4, true) : plaster(sheet, ...at, st.finish === "stone" || st.finish === "brick" ? st.white : tone, 2))));
  clockAt(cx, top + rise * 0.72);
  st.gable(g, cx, top, half, rise + 1, Math.max(6, Math.min(top - 1, Math.round(rise * 0.9))), { thick: snowy ? 4 : 2, seed: 1 });
  if (spec.chance(0.5)) dormers(g, b, spec, st, [0.16, 0.84], y);
  if (snowy || spec.chance(0.5)) st.stack(g, Math.round(w * (spec.chance(0.5) ? 0.76 : 0.24)), Math.max(4, Math.round(y * 0.2)), Math.round(y * 0.34) + 4);
  if (snowy) balcony(g, 6, y + Math.round(wallH * 0.42), w - 12, tone);
  else flags([0.2, 0.8], y + 2);
}

// A tall one: a clock tower, one with an onion on top, or a town house on narrow ground.
function gableTower(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { snowy, roof, tone, beam, stone, timbered } = st;
  const cx = w / 2;
  if (look !== "narrow") {
    const onion = look === "onion";
    const body = w - 14;
    const x = 7;
    const roofH = Math.round(h * (onion ? 0.32 : 0.3));
    const masonry = snowy ? stone : ramp(spec.pick(["#b9b2a8", "#c9b594", "#a8a49c", "#c08a6a"]));
    const plastered = onion || spec.chance(0.3);
    const shaft = plastered ? ramp(spec.pick(snowy ? ["#eadfca", "#dfe3e2"] : ["#f4eee0", "#e9d3a0", "#ecd0bc"]), 0.24, 0.35) : masonry;
    const top = roofH + 2;
    g.part((l) => brickwork(l, 4, h - 22, w - 8, 21, masonry, spec.salt));
    g.part((l) => {
      (plastered ? plaster : brickwork)(l, x, top, body, h - 20 - top, shaft, spec.salt);
      if (plastered) for (let y = top; y < h - 22; y += 6) for (const ex of [x, x + body - 5]) l.rect(ex, y, 5 - ((y / 6) & 1) * 2, 3, masonry[1]);
      l.rect(x, top + 24, body, 2, shaft[2]);
      l.rect(x, top + 26, body, 1, shaft[0]);
    });
    g.rect(4, h - 23, w - 8, 2, masonry[2]);
    // the belfry's arches
    for (const at of [cx - 9, cx + 3]) {
      g.rect(at, top + 6, 6, 13, "#2a2438");
      g.rect(at + 1, top + 5, 4, 1, "#2a2438");
      g.part((l) => { ball(l, at + 3, top + 12, 2.4, 2.6, ["#9a6c1f", "#d9a13a", "#ffe07a"]); });
    }
    const cy = top + 36;
    if (cy + 10 < h - 24) {
      clockFace(g, cx, cy, 8);
      ring(g, cx, cy, 8, 8, "#c9a24a", 1.4);
      for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) g.px(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), OUTLINE);
      stroke(g, cx - 0.5, cy - 0.5, cx - 0.5, cy - 5, OUTLINE);
      stroke(g, cx - 0.5, cy - 0.5, cx + 3, cy + 1, OUTLINE);
    }
    for (let wy = cy + 14; wy < h - 32; wy += 15) st.windows(g, [{ x: Math.round(cx) - 2, y: wy, w: 5, h: 8, floor: 1, bare: true }]);
    doorway(g, door, st.door, { arch: true, frame: masonry[0] });
    lantern(g, Math.round(cx) - 12, h - 14);
    if (onion) {
      // copper gone green, or snow on it
      const c = spec.pick(snowy ? [["#5a7f86", "#7fa8a8", "#b8d8d4"], ["#6e3a34", "#94524a", "#bf7f70"], ["#4a4f66", "#6a7088", "#9aa2ba"]] : [["#3f7a6a", "#5f9f8a", "#9acdb8"], ["#8f3524", "#b5482f", "#e08a68"], ["#4a4a5a", "#6a6a7c", "#9a9aac"]]);
      const profile = (k) => (k < 0.3 ? 1.2 + k * 6 : k < 0.72 ? body / 2 + 3 - Math.abs(k - 0.56) * 14 - (k < 0.5 ? (0.5 - k) * (body / 2) * 1.6 : 0) : body / 2 - 3 + (k - 0.72) * 22);
      g.part((l) => {
        for (let j = 0; j < roofH; j += 1) {
          const half = Math.max(1, Math.min(body / 2 + 3, profile(j / (roofH - 1))));
          for (let i = Math.round(cx - half); i < Math.round(cx + half); i += 1) { const s = (i + 0.5 - cx) / half; l.px(i, j + 5, s < -0.75 ? c[1] : s < -0.2 ? c[2] : s > 0.45 ? c[0] : c[1]); }
        }
      });
      if (snowy) for (let j = Math.round(roofH * 0.3); j < roofH * 0.62; j += 1) { // snow stays on the shoulders
        const half = Math.min(body / 2 + 3, profile(j / (roofH - 1)));
        const from = Math.round(cx - half);
        for (let i = from; i < cx + half; i += 1) if ((i + 0.5 - cx) / half < 0.25 - (j / roofH - 0.3) * 3.4 + ((hash8(i >> 1, 2, spec.salt) % 5) - 2) * 0.05) g.px(i, j + 5, i < from + 2 ? SNOW[2] : SNOW[1]);
      }
      g.part((l) => { ball(l, cx, 5, 2.4, 2.4, ["#9a6c1f", "#d9a13a", "#ffe07a"]); l.rect(Math.round(cx) - 1, 0, 1, 4, "#d9a13a"); });
    } else {
      g.part((l) => {
        for (let j = 0; j < roofH; j += 1) {
          const half = 1 + ((body / 2 + 3) * j) / roofH;
          for (let i = Math.round(cx - half); i < Math.round(cx + half); i += 1) {
            const s = (i + 0.5 - cx) / half;
            l.px(i, j + 5, j % 4 === 3 && !snowy ? roof[0] : s < -0.25 ? roof[2] : s > 0.3 ? roof[0] : roof[1]);
          }
        }
      });
      g.part((l) => { l.rect(Math.round(cx) - 1, 0, 2, 7, "#d9a13a"); l.rect(Math.round(cx) + 1, 1, 5, 3, spec.pick(["#e2443f", "#3f6a8a", "#5a7a3a"])); });
    }
    st.eaves(g, x - 3, roofH + 4, body + 6);
    return;
  }
  const floors = Math.max(3, Math.min(6, Math.round((h - 34) / 21)));
  const rise = 16;
  const top = Math.round(h * 0.2);
  const x = 4;
  const ww = w - 8;
  const wallH = h - 1 - top - rise;
  g.part((l) => gableWall(l, cx, top, ww / 2, rise, h - 1, (sheet, ...at) => st.wall(sheet, ...at, Math.round(wallH / floors))));
  const plan = layout(door, x, top + rise, ww, wallH, floors, { winH: 8 });
  st.frame(g, x, top + rise, ww, wallH, floors, plan);
  if (timbered) for (let f = 1; f < floors; f += 1) for (const c of [0, plan.cols - 1]) {
    const fy = Math.round(h - 1 - (wallH / floors) * f);
    const px = Math.round(x + plan.step * c);
    stroke(g, c ? px + plan.step - 2 : px + 2, fy - 2, c ? px + plan.step - 6 : px + 6, fy - 6, beam[1]);
  }
  st.windows(g, plan.wins);
  st.windows(g, [{ x: Math.round(cx) - 4, y: top + 8, w: 8, h: 7, floor: 1 }]);
  doorway(g, door, st.door, { arch: true, frame: beam[0] });
  if (snowy || spec.chance(0.3)) for (let f = 1; f < floors; f += 1) if (snowy || f & 1) (snowy ? balcony : ironBalcony)(g, x + 1, Math.round(h - 1 - (wallH / floors) * f) - 1, ww - 2, tone);
  st.gable(g, cx, top, w / 2 - 0.5, rise + 2, Math.max(8, top - 4));
  st.stack(g, Math.round(w * 0.72), 5, 12);
}
// Thin bars, a pot or two.
function ironBalcony(g, x, y, w, tone, seed = 0) {
  g.rect(x, y + 6, w, 1, "#c9bda4");
  g.rect(x, y + 7, w, 1, OUTLINE);
  g.rect(x, y, w, 1, "#2b2b36");
  for (let i = x; i < x + w; i += 2) g.rect(i, y, 1, 6, "#2b2b36");
  for (let i = x + 2; i < x + w - 3; i += 9) if (hash8(i, y, seed) > 120) { g.rect(i, y - 1, 3, 1, "#4f8f3a"); g.px(i + 1, y - 2, BLOOMS[hash8(i, y, 3) % 5]); }
}

// Flats: a town house five floors high, a mountain hotel, or two or three narrow houses that share their walls.
function gableBlock(g, b, spec, st) {
  const { w, h, plan: { look, door, cuts, at } } = spec;
  const { snowy, tone, beam, roof, stone } = st;
  if (look === "row") {
    const n = cuts.length - 1;
    for (let k = 0; k < n; k += 1) {
      const from = cuts[k];
      const ww = cuts[k + 1] - from;
      const mine = ramp(spec.pick(snowy ? CABINS : PLASTERS), snowy ? 0.4 : 0.26, 0.35);
      const top = spec.int(14, Math.max(16, Math.round(h * 0.24)));
      const rise = Math.round(ww * 0.36);
      const wy = top + rise;
      const floors = Math.max(3, Math.round((h - wy) / 19));
      const house = { ...st, trim: beam[1], glass: b.glass, tone: mine, roof: snowy ? SNOW : spec.pick(MEADOW_ROOFS), shutters: spec.pick(["#5a7a3a", "#8f3f2f", "#3f6a8a", null]) };
      g.part((l) => gableWall(l, from + ww / 2, top, ww / 2, rise, h - 1, (sheet, ...where) => {
        if (snowy && k !== at) logwork(sheet, ...where, mine); else plaster(sheet, ...where, snowy ? st.white : mine, spec.salt + k);
        brickwork(sheet, where[0], h - 6, ww, 5, stone, 3);
      }));
      const wallH = h - 1 - wy;
      const cols = Math.max(2, Math.floor(ww / 12));
      const wins = [];
      for (let f = 0; f < floors; f += 1) {
        const fy = h - 1 - (wallH / floors) * f;
        if (f) g.rect(from + 1, Math.round(fy), ww - 2, 1, mine[0]);
        for (let c = 0; c < cols; c += 1) {
          const p = { x: Math.round(from + (ww * (c + 0.5)) / cols) - 3, y: Math.round(fy - wallH / floors / 2 - 4), w: 5, h: 8, floor: f, bare: ww / cols < 14 };
          if (f || k !== at || p.x + p.w + 2 < door.x || p.x - 2 > door.x + door.w) wins.push(p);
        }
      }
      wins.push({ x: Math.round(from + ww / 2) - 3, y: top + Math.round(rise * 0.5), w: 6, h: 6, floor: 1, bare: true });
      gableStyleWindows(g, b, spec, house, wins);
      if (k !== at && ww > 20) doorway(g, { x: Math.round(from + ww * (cols > 2 ? 0.5 : 0.25)) - 4, y: h - 15, w: 8, h: 14 }, spec.pick(["#5a7a3a", "#8f3f2f", "#3f6a8a", "#6a4a7a"]), { arch: spec.chance(0.5), frame: beam[0] });
      if (snowy && spec.chance(0.6)) for (let f = 1; f < floors; f += 2) balcony(g, from + 2, Math.round(h - 1 - (wallH / floors) * f) - 2, ww - 4, mine);
      g.part((l) => gableRoof(l, from + ww / 2, top, ww / 2 + 1, rise + 2, Math.max(8, top - 3), house.roof, { seed: spec.salt + k, kind: snowy ? "smooth" : "tile", barge: snowy ? SNOW : st.barge, thick: snowy ? 4 : 2 }));
      if (spec.chance(0.7)) chimneyStack(g, Math.round(from + ww * 0.66), Math.max(4, top - 9), 6, 10, snowy ? stone : ramp("#a86a4a"), { snow: snowy });
    }
    doorway(g, door, st.door, { arch: true, frame: beam[0] });
    lantern(g, door.x + door.w + 2, door.y + 2);
    if (spec.smokes) smoke(g, Math.round(cuts[at] + (cuts[at + 1] - cuts[at]) * 0.66) + 3, 8);
    return;
  }
  if (look === "chalet") {
    // a hotel: stone below, wood above, a balcony on every floor, one great gable
    const rise = Math.round(w * 0.26);
    const top = Math.round(h * 0.17);
    const wy = top + rise;
    const floors = Math.max(3, Math.round((h - wy) / 20));
    const wallH = h - 1 - wy;
    const low = Math.round(wallH / floors) + 2;
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, h - 1, (sheet, ...where) => { logwork(sheet, ...where, tone); fieldstone(sheet, 3, h - 1 - low, w - 6, low, stone, spec.salt); }));
    const plan = layout(door, 3, wy, w - 6, wallH, floors, { cell: 15, winW: 7, winH: 8 });
    st.windows(g, plan.wins);
    st.windows(g, [0.36, 0.64].map((u) => ({ x: Math.round(w * u) - 4, y: wy - 12, w: 7, h: 8, floor: 9 })));
    for (let f = 1; f < floors; f += 1) balcony(g, 5, Math.round(h - 1 - (wallH / floors) * f) - 2, w - 10, tone);
    balcony(g, Math.round(w * 0.2), wy - 4, Math.round(w * 0.6), tone);
    doorway(g, door, st.door, { arch: true, frame: beam[0], glass: b.glass });
    for (const side of [door.x - 6, door.x + door.w + 3]) lantern(g, side, door.y + 3);
    st.gable(g, w / 2, top, w / 2 - 0.5, rise + 2, Math.max(10, top - 2), { thick: 6 });
    st.stack(g, Math.round(w * 0.22), Math.max(6, top - 8), 13);
    chimneyStack(g, Math.round(w * 0.72), Math.max(6, top - 10), 6, 13, stone, { snow: true });
    const label = spec.pick(["HOTEL", "INN", "LODGE", "SPA"]);
    spec.trade = "HOTEL"; // all of them have a night porter
    const sw = textWidth(label, "3x5") + 8;
    g.part((l) => { l.rect(Math.round(w / 2 - sw / 2), wy + 5, sw, 9, "#2f4a44"); l.rect(Math.round(w / 2 - sw / 2), wy + 5, sw, 1, "#c9a24a"); });
    litText(g, label, w / 2, wy + 7, "#fff1a8", sw);
    return;
  }
  // a street corner of the old town: a shop below, balconies, a steep roof with rooms in it
  const roofH = Math.round(h * 0.2);
  const y = roofH + 1;
  const wallH = h - 1 - y;
  const floors = Math.max(4, Math.round(wallH / 20));
  const floorH = wallH / floors;
  const wall = ramp(spec.pick(PLASTERS), 0.26, 0.35);
  g.part((l) => {
    plaster(l, 3, y - 1, w - 6, wallH + 1, wall, spec.salt);
    const low = Math.round(floorH);
    for (let j = h - 1 - low; j < h - 1; j += 4) { l.rect(3, j, w - 6, 3, mix(wall[1], stone[1], 0.6)); l.rect(3, j + 3, w - 6, 1, mix(wall[0], stone[0], 0.6)); }
    for (let j = y + 1; j < h - 1 - low; j += 6) for (const ex of [3, w - 8]) l.rect(ex, j, 5 - ((j / 6) & 1) * 2, 3, wall[2]);
  });
  const plan = layout(door, 3, y, w - 6, wallH, floors, { cell: 13, winW: 6, winH: 9 });
  for (let f = 1; f < floors; f += 1) g.rect(4, Math.round(h - 1 - floorH * f), w - 8, 1, f === 1 ? wall[2] : wall[0]);
  g.rect(3, Math.round(h - 1 - floorH), w - 6, 2, "#f2ead8");
  const upper = plan.wins.filter((p) => p.floor > 0);
  for (const p of upper) g.rect(p.x - 2, p.y - 3, p.w + 4, 2, wall[2]);
  gableStyleWindows(g, b, spec, { ...st, tone: wall, trim: "#f2ead8", glass: "#ffc94f" }, upper);
  // the ground floor: shop windows under one long awning, the passage to the yard
  const goods = goodsOf(b, spec);
  for (const p of plan.wins) if (!p.floor) {
    shine(g, "shop", [p.x - 1, h - 14, p.w + 3, 9], (on) => {
      pane(g, p.x - 1, h - 14, p.w + 3, 9, { frame: "#4a2e1a", lit: on, glass: "#ffefb0", bars: false });
      for (let i = 0; i < p.w; i += 3) g.rect(p.x + i, h - 9 + (i & 1), 2, 4 - (i & 1), gleam(goods[i % 3], mix(goods[i % 3], "#2a3148", 0.45)));
    });
  }
  doorway(g, door, st.door, { arch: true, frame: stone[0], glass: b.glass });
  const [ca, cb] = clothOf(b, spec);
  for (const [from, to] of [[4, door.x - 4], [door.x + door.w + 4, w - 4]]) if (to - from > 12) g.part((l) => awning(l, from, h - 21, to - from, 6, ca, cb, 4));
  // balconies one above the other
  const cols = [...new Set(upper.map((p) => p.col))];
  const with1 = cols.filter((c) => hash8(c, spec.salt, 21) > 130);
  for (const p of upper) if (with1.includes(p.col)) ironBalcony(g, p.x - 3, p.y + p.h - 5, p.w + 6, wall, spec.salt);
  if (spec.chance(0.5)) { const px = spec.chance(0.5) ? 6 : w - 8; g.rect(px, y + 2, 1, wallH - 4, stone[2]); g.rect(px + 1, y + 2, 1, wallH - 4, stone[0]); }
  g.part((l) => { l.rect(1, y - 2, w - 2, 4, "#f2ead8"); l.rect(1, y + 1, w - 2, 1, wall[0]); for (let i = 4; i < w - 4; i += 4) l.rect(i, y + 2, 2, 1, wall[2]); });
  g.part((l) => slope(l, 2, 3, w - 4, roofH - 3, roof[1] === THATCH ? MEADOW_ROOFS[1] : roof, { inset: 5, seed: spec.salt, kind: "scale", course: 3 }));
  const n = Math.floor((w - 16) / 20);
  for (let k = 0; k < n; k += 1) {
    const cx = Math.round(8 + ((w - 16) * (k + 0.5)) / n);
    g.part((l) => { l.rect(cx - 4, roofH - 13, 9, 11, wall[1]); l.rect(cx - 5, roofH - 14, 11, 2, "#f2ead8"); });
    gableStyleWindows(g, b, spec, { ...st, trim: "#6b4226", glass: b.glass, tone: wall }, [{ x: cx - 2, y: roofH - 11, w: 5, h: 7, floor: 0, bare: true }]);
  }
  for (const at1 of [0.1, 0.52, 0.86]) if (spec.chance(0.75)) chimneyStack(g, Math.round(w * at1), 3, 6, 9, ramp("#a86a4a"), { pots: 2 });
  if (spec.smokes) smoke(g, Math.round(w * 0.52) + 3, 14);
}
// Windows in another house's colours.
function gableStyleWindows(g, b, spec, st, list) {
  for (const p of list) {
    if (st.shutters && !p.bare) for (const sx of [p.x - 3, p.x + p.w + 1]) g.rect(sx, p.y - 1, 2, p.h + 2, st.shutters);
    const i = litPane(g, spec, st.snowy ? 0.8 : 0.62, p, { frame: st.trim, glass: st.glass, dark: st.snowy ? "#4a5f7a" : "#41586e", sill: st.snowy ? SNOW[2] : st.tone[2], curtain: p.w > 5 ? st.curtain : null });
    if (!st.snowy && p.floor > 0 && hash8(i, spec.salt, 8) < st.boxes) flowerBox(g, p.x - 1, p.y + p.h, p.w + 2, i + spec.salt);
  }
}

// A farm: people at one end, animals and hay at the other.
function gableFarm(g, b, spec, st) {
  const { w, h, plan: { look, left, home, barn, back, door } } = spec;
  const { snowy, beam, stone } = st;
  const wood = ramp(spec.pick(snowy ? ["#7a4a30", "#6e4526"] : ["#a5402f", "#8f6540", "#7a5232", "#6f7f6a"]), 0.36, 0.3);
  const bottom = h - 1 - back;
  const bx = barn.x;
  const bw = barn.w;
  const cx = bx + bw / 2;
  const barnDoor = (top, dw) => {
    const dx = Math.round(cx - dw / 2);
    const dh = bottom - top;
    const white = snowy ? "#cfa878" : "#f2ead8";
    if (spec.chance(0.4)) { // open: hay, a fork
      g.rect(dx - 1, top - 1, dw + 2, dh + 1, wood[0]);
      g.rect(dx, top, dw, dh, "#241812");
      g.part((l) => { ball(l, cx + 1, bottom - 6, dw * 0.38, 5.5, ["#a8803a", "#d9b04f", "#f0d27a"], 0.6, spec.salt); });
      g.rect(dx, bottom - 1, dw, 1, "#d9b04f");
      stroke(g, dx + 2, bottom - 3, dx + 5, top + 3, "#8f6540");
    } else {
      g.rect(dx - 1, top - 1, dw + 2, dh + 1, white);
      g.rect(dx, top, dw, dh, wood[1]);
      for (let i = 0; i < dw; i += 3) g.rect(dx + i, top, 1, dh, wood[0]);
      const half = Math.round(dw / 2);
      for (const k of [0, 1]) { stroke(g, dx + k * half, top, dx + (k + 1) * half - 1, bottom - 2, white); stroke(g, dx + (k + 1) * half - 1, top, dx + k * half, bottom - 2, white); }
      g.rect(dx + half, top, 1, dh, white);
    }
  };
  if (look === "long") {
    // everything under one long roof
    const wallH = Math.round(h * 0.42);
    const y = h - 1 - wallH;
    g.part((l) => {
      boards(l, bx, y - 1, bw, wallH + 1, wood, 3, true);
      fieldstone(l, bx, h - 7, bw, 6, stone, spec.salt);
      st.wall(l, home.x, y - 1, home.w, wallH + 1);
    });
    const plan = layout(door, home.x, y, home.w, wallH, 1);
    st.frame(g, home.x, y, home.w, wallH, 1, plan);
    st.windows(g, plan.wins);
    doorway(g, door, st.door, { arch: spec.chance(0.4), frame: beam[0] });
    barnDoor(h - 1 - Math.min(20, wallH - 5), Math.min(18, bw - 12));
    if (bw > 34) for (const px of [bx + 4, bx + bw - 9]) { g.rect(px, y + 6, 5, 4, "#241812"); g.rect(px, y + 6, 5, 1, wood[2]); }
    st.side(g, 0, w, y, spec.int(2, 8));
    // the hay goes in up here
    const top = Math.round(y * 0.42);
    g.part((l) => gableWall(l, cx, top, 7, 6, y - 1, (sheet, ...where) => boards(sheet, ...where, wood, 3, true)));
    g.rect(Math.round(cx) - 3, top + 6, 6, y - top - 8, "#241812");
    g.rect(Math.round(cx) - 3, y - 6, 6, 3, "#d9b04f");
    st.gable(g, cx, top, 10, 8, Math.max(5, top - 2), { thick: 2, seed: 3 });
    st.stack(g, Math.round(home.x + home.w * (left ? 0.3 : 0.62)), Math.max(4, Math.round(y * 0.22)), Math.round(y * 0.4) + 3);
    if (spec.chance(0.6)) dormers(g, b, spec, st, [(home.x + home.w * (left ? 0.72 : 0.28)) / w], y, spec.chance(0.5));
    return;
  }
  // a barn with a bent roof beside the house, a silo now and then
  const top = 5;
  const wy = Math.round(h * 0.42);
  g.part((l) => {
    for (let i = 0; i < bw; i += 1) {
      const u = Math.abs(i + 0.5 - bw / 2) / (bw / 2);
      const up = Math.round(u < 0.55 ? top + 6 + u * 14 : top + 13.7 + (u - 0.55) * 34);
      l.rect(bx + i, up, 1, bottom - up, i % 3 === 0 ? wood[2] : i % 3 === 2 ? mix(wood[1], wood[0], 0.6) : wood[1]);
    }
    fieldstone(l, bx, bottom - 5, bw, 5, stone, 5);
    l.rect(bx + bw - 2, wy, 2, bottom - wy, wood[0]);
  });
  const roof = snowy ? SNOW : st.roof;
  g.part((l) => {
    for (let i = -2; i < bw + 2; i += 1) {
      const u = Math.abs(i + 0.5 - bw / 2) / (bw / 2);
      const up = Math.round(u < 0.55 ? top + 3 + u * 14 : top + 10.7 + (u - 0.55) * 34);
      const x = bx + i;
      const deep = Math.min(up, 9 + Math.round(u * 8));
      for (let k = 0; k < deep; k += 1) l.px(x, up - k, i < bw / 2 ? (k % 4 === 3 ? roof[1] : roof[2]) : k % 4 === 3 ? roof[0] : roof[1]);
      l.rect(x, up + 1, 1, snowy ? 4 : 2, snowy ? SNOW[1] : i < bw / 2 ? "#f2ead8" : "#c9bda4");
    }
  });
  g.rect(Math.round(cx) - 4, top + 13, 8, 7, snowy ? "#cfa878" : "#f2ead8");
  g.rect(Math.round(cx) - 3, top + 14, 6, 6, "#241812");
  g.rect(Math.round(cx) - 3, top + 17, 6, 3, "#d9b04f");
  barnDoor(bottom - Math.min(21, bottom - wy - 2), Math.min(20, bw - 10));
  // the house, lower and nearer
  const s = easel(home.w + 6, h);
  const wallH = Math.min(26, Math.round(h * 0.42));
  const y = h - 1 - wallH;
  const from = home.x - 3;
  s.part((l) => st.wall(l, 3, y - 1, home.w, wallH + 1));
  const plan = layout({ ...door, x: door.x - from }, 3, y, home.w, wallH, 1);
  st.frame(s, 3, y, home.w, wallH, 1, plan);
  st.windows(s, plan.wins);
  doorway(s, { ...door, x: door.x - from }, st.door, { arch: spec.chance(0.4), frame: beam[0] });
  const low = easel(home.w + 6, h);
  st.side(low, 0, home.w + 6, Math.min(24, y - 6), spec.int(1, 5));
  s.stamp(low, 0, y - Math.min(24, y - 6));
  g.stamp(s, from, 0);
  st.stack(g, Math.round(home.x + home.w * (left ? 0.2 : 0.7)), y - 26 > 3 ? y - 26 : 4, 14);
}

// One room, one door.
function gableHut(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { snowy, stone, beam } = st;
  const cx = w / 2;
  if (look === "aframe") {
    // all roof: two slopes that reach the ground
    const top = 5;
    const wood = st.tone;
    g.part((l) => {
      for (let y = top + 8; y < h - 1; y += 1) {
        const half = ((w / 2 - 5) * (y - top)) / (h - 1 - top);
        for (let i = Math.round(cx - half); i < cx + half; i += 1) l.px(i, y, i % 3 === 0 ? wood[2] : i % 3 === 2 ? wood[0] : wood[1]);
      }
    });
    st.windows(g, [{ x: Math.round(cx) - 3, y: Math.round(h * 0.42), w: 6, h: 6, floor: 1, bare: true }]);
    doorway(g, door, st.door, { arch: true, frame: beam[0], glass: b.glass });
    g.part((l) => {
      for (let y = 2; y < h - 1; y += 1) {
        const outer = ((w / 2 - 1) * (y - 2)) / (h - 3);
        const inner = Math.max(0, ((w / 2 - 1) * (y - 9)) / (h - 3));
        for (let i = Math.round(cx - outer); i < cx + outer; i += 1) {
          const off = Math.abs(i + 0.5 - cx);
          if (off >= inner) l.px(i, y, off > inner + 3.4 ? (i < cx ? SNOW[1] : SNOW[0]) : off > inner + 2 ? "#6e4526" : i < cx ? SNOW[2] : SNOW[1]);
        }
      }
    });
    for (const side of [-1, 1]) for (let k = 0.3; k < 0.95; k += 0.16) g.rect(Math.round(cx + side * (w / 2 - 4) * k), Math.round(9 + (h - 12) * k) + 1, 1, 2, "#dff2fb");
    if (spec.smokes) smoke(g, Math.round(cx) + 5, 8);
    return;
  }
  if (look === "round") {
    // a shepherd's hut: stones laid in a ring, straw on top
    const wall = 19;
    const base = h - 1 - 4;
    g.part((l) => {
      for (let i = 4; i < w - 4; i += 1) {
        const u = (i + 0.5 - cx) / (cx - 4);
        const low = base + Math.round(4 * Math.sqrt(Math.max(0, 1 - u * u)));
        for (let y = base - wall; y < low; y += 1) {
          const n = hash8(Math.floor((i + (Math.floor(y / 4) & 1) * 3) / 6), Math.floor(y / 4), spec.salt);
          l.px(i, y, y % 4 === 3 || (i + (Math.floor(y / 4) & 1) * 3) % 6 === 5 ? stone[0] : u > 0.55 ? mix(stone[1], stone[0], 0.5) : n < 70 || u < -0.6 ? stone[2] : stone[1]);
        }
      }
    });
    doorway(g, { ...door, y: h - 2 - 13 }, st.door, { arch: true, frame: beam[0], step: "#a39c92" });
    if (w > 33) st.windows(g, [{ x: 7, y: base - 11, w: 4, h: 5, floor: 0, bare: true }]);
    const straw = snowy ? SNOW : ["#9a7434", "#c29a4c", "#dcb96c"];
    g.part((l) => {
      const low = base - wall + 7;
      for (let y = 2; y < low; y += 1) {
        const half = 1.5 + ((cx - 2) * (y - 2)) / (low - 3);
        for (let i = Math.round(cx - half); i < cx + half; i += 1) {
          const s = (i + 0.5 - cx) / half;
          const n = hash8(i, y >> 2, spec.salt);
          l.px(i, y, (low - y) % 7 === 0 ? straw[0] : s < -0.3 ? (n > 90 ? straw[2] : straw[1]) : s > 0.45 ? straw[0] : n > 200 ? straw[0] : straw[1]);
        }
      }
      l.rect(Math.round(cx) - 1, 0, 2, 3, beam[1]);
    });
    return;
  }
  // a cabin or a stone cottage under a low roof with grass on it
  const wallH = Math.round(h * 0.5);
  const y = h - 1 - wallH;
  const wood = ramp(spec.pick(snowy ? CABINS : ["#8f6540", "#7a5232", "#a5743f", "#a5402f", "#5f7f96"]), 0.36, 0.3);
  const front = spec.chance(0.45);
  const fill = (l, ...at) => { if (look === "stone") fieldstone(l, ...at, stone, spec.salt); else if (snowy) logwork(l, ...at, wood); else boards(l, ...at, wood, 3, Boolean(spec.salt & 1)); };
  const turf = !snowy && spec.chance(0.4);
  if (front) {
    const rise = Math.round(w * 0.32);
    const top = Math.max(9, y - Math.round(rise * 0.5));
    g.part((l) => gableWall(l, cx, top, cx - 3, rise, h - 1, fill));
    roundLight(g, spec, cx, top + rise * 0.7, 2.6, ["#c98a3a", b.glass, "#fff6d0"], beam[0]);
    if (Math.abs(door.x + door.w / 2 - cx) > 3) st.windows(g, [{ x: door.x < cx ? door.x + 14 : door.x - 9, y: door.y + 2, w: 5, h: 6, floor: 0, bare: true }]);
    doorway(g, door, st.door, { frame: beam[0], arch: look === "stone" });
    if (turf) g.part((l) => gableRoof(l, cx, top, cx - 0.5, rise + 2, Math.max(7, top - 2), ["#4a7a34", "#6a9a45", "#8fbf5a"], { seed: spec.salt, kind: "smooth", barge: beam, thick: 3 }));
    else st.gable(g, cx, top, cx - 0.5, rise + 2, Math.max(7, top - 2));
    st.stack(g, Math.round(w * (spec.chance(0.5) ? 0.66 : 0.16)), Math.max(4, top - 5), 9);
    return;
  }
  g.part((l) => fill(l, 3, y - 1, w - 6, wallH + 1));
  const wins = door.x + door.w / 2 < cx - 2 ? [door.x + door.w + 6] : door.x + door.w / 2 > cx + 2 ? [door.x - 11] : [5, w - 10];
  st.windows(g, wins.filter((px) => px > 3 && px < w - 8).map((px) => ({ x: px, y: h - 13, w: 5, h: 6, floor: 0, bare: w < 36 })));
  doorway(g, door, st.door, { frame: beam[0], arch: look === "stone" });
  if (turf) g.part((l) => {
    slope(l, 0, 2, w, y + 1, ["#4a7a34", "#6a9a45", "#8fbf5a"], { inset: 3, seed: spec.salt, kind: "smooth" });
    for (let i = 3; i < w - 3; i += 2) l.rect(i, 1 + (hash8(i, 3, spec.salt) & 1), 1, 2, "#8fbf5a");
    l.rect(0, y + 1, w, 2, beam[1]);
  });
  else st.side(g, 0, w, y, spec.int(2, 5));
  if (turf) for (let i = 0; i < 4; i += 1) g.px(5 + ((hash8(i, 1, spec.salt) * (w - 10)) >> 8), 5 + ((hash8(i, 2, spec.salt) * (y - 8)) >> 8), BLOOMS[i % 3 === 0 ? 1 : 2]);
  st.stack(g, Math.round(w * (spec.chance(0.5) ? 0.7 : 0.14)), 4, Math.round(y * 0.4) + 3);
}

// ---------------------------------------------------------------- the desert: mud walls, flat roofs, domes, cloth

const MUDS = ["#ecd3a4", "#e4c08a", "#f0dcb8", "#d9a878", "#e8c89c", "#f4ead2", "#d8926a", "#e6b8a0", "#cfae7e"];
const MUD_DOORS = ["#2d6f7e", "#3d8fa0", "#a34f2a", "#6b4a8a", "#5a7a4a", "#7a4a26", "#c98a2a"];
function adobe(l, x, y, w, h, [dk, md, lt], seed = 0) {
  l.rect(x, y, w, h, md);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const n = hash8((x + i) >> 1, y + j, seed);
    if (n < 10) l.px(x + i, y + j, mix(md, dk, 0.35));
    else if (n > 246) l.px(x + i, y + j, lt);
  }
  // the foot of the wall is worn, the corners rounded by hands and wind
  for (let i = 0; i < w; i += 1) { const worn = 3 + (hash8(i >> 2, seed, 3) & 1); l.rect(x + i, y + h - worn, 1, worn, mix(md, dk, 0.45)); }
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

function mudPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  const centred = (dw, dh, cx = w / 2) => ({ x: Math.round(cx - dw / 2), y: ground - dh, w: dw, h: dh });
  if (kind === "tower") {
    const look = d.pick(["minaret", "tall", "tall", "wind"]);
    return { look, door: look === "minaret" ? centred(11, 16) : doorIn(d, 4, w - 8, ground, { cell: 12, doorW: 11, doorH: 16 }), foot: [wallFoot(4, w - 8, ground)] };
  }
  if (kind === "hall") {
    const look = d.pick(["serai", "iwan", "vaults"]);
    return { look, door: centred(look === "vaults" ? 12 : 16, 18), foot: [wallFoot(1, w - 2, ground)] };
  }
  if (kind === "hut") {
    const look = d.pick(["hive", "hive", "reed", "cube", "cube"]);
    if (look === "hive") return { look, door: centred(9, 13), foot: roundFoot(w / 2, ground - 4, w / 2 - 2, 4) };
    return { look, door: centred(9, 14, look === "cube" ? w * d.pick([0.32, 0.5, 0.68]) : w / 2), foot: [wallFoot(2, w - 4, ground)] };
  }
  if (kind === "farm") {
    const left = d.chance(0.5);
    const house = Math.round(w * 0.42);
    return { look: "court", left, house, door: centred(12, 17, left ? house + (w - house) / 2 : (w - house) / 2), foot: [wallFoot(1, w - 2, ground)] };
  }
  if (kind === "block") return { look: "ksar", door: centred(11, 16, w * d.pick([0.3, 0.5, 0.7])), foot: [wallFoot(1, w - 2, ground)] };
  const shop = kind === "shop";
  const yardW = w >= 46 && d.chance(shop ? 0.12 : 0.42) ? d.int(12, Math.max(12, Math.min(20, w - (shop ? 46 : 32)))) : 0;
  const left = d.chance(0.5);
  const main = { x: yardW && left ? yardW : 0, w: w - yardW };
  const door = doorIn(d, main.x + 1, main.w - 2, ground, { cell: shop ? 20 : 14, doorW: 10, doorH: 15 });
  const foot = [wallFoot(main.x + 1, main.w - 2, ground)];
  const back = d.int(1, 4);
  const yard = yardW && { x: left ? 0 : main.w, w: yardW, left, back, tall: d.int(17, 21), kind: d.pick(["stairs", "palm", "oven", "jars"]) };
  if (yard) foot.push(wallFoot(left ? 1 : main.w - 1, yardW, ground - back, h - yard.tall + 2));
  return { look: d.pick(["stepped", "stepped", "dome", "dome", "flat", "vault", "wind"]), main, yard, door, foot };
}

function mudStyle(g, b, spec) {
  const wall = ramp(spec.pick(MUDS), 0.27, 0.42);
  const accent = spec.pick([b.roof, b.roof, b.roof2, ["#d9a24a", "#b07a2a", "#f1c97a"], ["#6a8f5a", "#4d6f42", "#8fb47a"], ["#8a6aa8", "#684a88", "#b094cc"]]);
  const wood = "#7a4a26";
  const cloth = clothOf(b, spec);
  const st = {
    wall, accent, wood, cloth, dome: spec.chance(0.7) ? [accent[1], accent[0], accent[2]] : [wall[0], wall[1], wall[2]],
    door: spec.pick(MUD_DOORS),
    // lime wash up to a man's hip, or round the door
    wash: spec.chance(0.24) ? spec.pick(["#f8f0dc", "#7fb0b8", "#c8785a", "#d9b04a"]) : null,
    around: spec.chance(0.3) ? spec.pick(["#f8f0dc", "#5fa8b0", "#e0a63a"]) : null,
    crenel: spec.pick([0, 0, 0, 5, 6]),
  };
  st.windows = (s, list, lattice = 0.4, share = 0.5) => {
    for (const p of list) light(s, spec, share, [p.x - 1, p.y - 1, p.w + 2, p.h + 2], (lit) => archWindow(s, p.x, p.y, p.w, p.h, { frame: wall[0], lit, glass: b.glass, dark: clocked ? "#5a5560" : "#4a3a3a", lattice: p.floor > 0 && hash8(p.x, spec.salt, 9) < lattice * 256 }));
  };
  st.beams = (s, x, y, ww) => { for (let i = x + 4; i < x + ww - 3; i += 6) { s.rect(i, y, 2, 2, wood); s.px(i, y + 2, wall[0]); } };
  st.tiles = (s, x, y, ww) => {
    s.rect(x, y, ww, 3, accent[0]);
    for (let i = x + 1; i < x + ww - 1; i += 4) { s.px(i + 1, y, accent[2]); s.rect(i, y + 1, 3, 1, accent[2]); s.px(i + 1, y + 2, accent[2]); }
  };
  st.cupola = (s, cx, base, rx, ry, colors = st.dome) => {
    s.part((l) => {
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
    for (const k of [-0.5, 0, 0.5]) for (let y = Math.round(base - 2 - ry * Math.sqrt(1 - (k * 0.7) ** 2)); y < base - 2; y += 2) s.px(Math.round(cx + k * rx * Math.sqrt(Math.max(0, 1 - ((y - base + 2) / ry) ** 2)) - 0.5), y, colors[0]);
    s.part((l) => { l.rect(Math.round(cx) - 1, Math.round(base - ry - 6), 1, 4, "#d9a13a"); l.rect(Math.round(cx) - 2, Math.round(base - ry - 5), 3, 2, "#ffcf4d"); });
  };
  // a tower that catches the wind and sends it down into the rooms
  st.catcher = (s, x, y, cw, ch) => {
    s.part((l) => { l.rect(x, y, cw, ch, wall[1]); l.rect(x, y, 1, ch, wall[2]); l.rect(x + cw - 2, y, 2, ch, wall[0]); l.rect(x - 1, y, cw + 2, 2, wall[2]); });
    for (let i = x + 2; i < x + cw - 2; i += 3) s.rect(i, y + 4, 2, Math.min(9, ch - 6), "#4a3020");
    s.rect(x + 1, y + Math.min(9, ch - 6) + 5, cw - 2, 1, accent[1]);
  };
  // what people keep on their roofs
  st.roofLife = (s, x, y, ww, hh) => {
    const what = spec.int(0, 6);
    if (what === 0 && ww > 26) { // washing on a line
      s.rect(x + 3, y - 3, 1, hh, wood); s.rect(x + ww - 5, y - 3, 1, hh, wood); s.rect(x + 3, y - 2, ww - 8, 1, "#f8ecd0");
      for (let i = 0; i < Math.floor((ww - 14) / 6); i += 1) s.rect(x + 6 + i * 6, y - 1, 4, 5 - (i & 1), ["#f8ecd0", cloth[0], "#3d8fa0", "#e0a63a"][(i + spec.salt) & 3]);
    } else if (what === 1) for (let i = 0; i < 3; i += 1) s.part((l) => ball(l, x + 7 + i * 6, y + 3, 2.6, 3, ramp(["#b5622f", "#c97f4e", "#8f5a3a"][i])));
    else if (what === 2) s.part((l) => { l.rect(x + 5, y, ww >> 1, 6, cloth[0]); for (let i = 0; i < ww >> 1; i += 4) l.rect(x + 5 + i, y, 2, 6, cloth[1]); });
    else if (what === 3) st.catcher(s, x + ww - 14, y - 6, 9, 12);
    else if (what === 4) for (const i of [6, 11]) s.part((l) => { l.rect(x + i, y + 2, 4, 3, "#b5622f"); ball(l, x + i + 2, y, 2.6, 2.4, ramp("#6f9a42"), 0.8, i); });
    else if (what === 5 && ww > 20) { // a roof of reeds on four posts, for the evenings
      const pw = Math.min(ww - 6, 22);
      for (const px of [x + 4, x + 2 + pw]) s.rect(px, y - 4, 1, hh, wood);
      s.part((l) => { l.rect(x + 3, y - 6, pw, 4, "#c9a45a"); for (let i = 0; i < pw; i += 3) l.rect(x + 3 + i, y - 6, 1, 4, "#a5823f"); });
    }
  };
  st.rug = (s, x, y, n) => {
    const field = mix(cloth[0], "#1c1236", 0.12);
    s.rect(x - 1, y - 1, 10, 1, wood);
    s.rect(x, y, 8, n, field);
    for (const ry of [y, y + n - 1]) s.rect(x, ry, 8, 1, cloth[0]);
    for (let j = 1; j < n - 1; j += 2) { s.px(x, y + j, cloth[1]); s.px(x + 7, y + j, cloth[1]); }
    for (let j = 2; j < n - 2; j += 1) {
      const half = 3 - Math.abs(((j - 2) % 6) - 3);
      if (half > 0) s.rect(x + 4 - half, y + j, half * 2, 1, (j - 2) % 6 === 3 ? "#ffe07a" : cloth[1]);
    }
    for (let i = 0; i < 8; i += 2) s.px(x + i, y + n, cloth[1]);
  };
  st.doorAt = (s, door, y = door.y) => {
    if (st.around) { s.rect(door.x - 3, door.y - 3, door.w + 6, door.h + 2, st.around); s.rect(door.x - 1, door.y - 5, door.w + 2, 2, st.around); }
    doorway(s, { ...door, y, h: door.y + door.h - y }, st.door, { arch: true, frame: wall[0], boarded: Boolean(spec.salt & 1), step: "#c9a672" });
  };
  st.washed = (l, x, ww, bottom, tall = 9) => { if (st.wash) { l.rect(x + 1, bottom - tall, ww - 2, tall, st.wash); l.rect(x + 1, bottom - tall, ww - 2, 1, mix(st.wash, "#1c1236", 0.18)); l.rect(x + ww - 2, bottom - tall, 2, tall, mix(st.wash, "#1c1236", 0.25)); } };
  return st;
}
const bareWall = (plan, from, to) => [plan.door, ...plan.wins].every((p) => p.x + p.w + 2 < from || p.x - 2 > to);
// The head of a palm that grows in somebody's yard, behind the wall.
function palmHead(g, x, y, reach, trunk) {
  if (trunk) g.part((l) => { l.rect(x - 1, y, 3, trunk, "#a5743f"); for (let j = 1; j < trunk; j += 3) l.rect(x - 1, y + j, 3, 1, "#7a5230"); });
  for (const [dx, dy] of [[-1, 0.15], [1, 0.15], [-0.8, -0.55], [0.8, -0.5], [-0.25, -0.9], [0.35, -0.85]]) g.part((l) => {
    for (let k = 0; k <= reach; k += 1) {
      const t = k / reach;
      const px = Math.round(x + dx * reach * t);
      const py = Math.round(y + dy * reach * 0.6 * t + t * t * reach * 0.55);
      l.rect(px, py - 1, 1, t < 0.7 ? 3 : 2, k % 2 ? "#5f8f3a" : "#7aa84a");
    }
  });
  g.part((l) => { ball(l, x - 1, y + 3, 1.8, 1.8, ramp("#b5622f")); ball(l, x + 3, y + 3, 1.6, 1.6, ramp("#b5622f")); });
}

function mudTown(g, b, spec) {
  const st = mudStyle(g, b, spec);
  const paint = { tower: mudTower, hall: mudHall, hut: mudHut, farm: mudFarm, block: mudBlock }[spec.kind];
  if (paint) return paint(g, b, spec, st);
  const { plan: { main, yard, door }, h } = spec;
  if (yard) mudYard(g, b, spec, st, yard);
  const s = easel(main.w, h);
  mudHouse(s, b, spec, st, { ...door, x: door.x - main.x });
  g.stamp(s, main.x, 0);
  return g;
}

// Houses and shops: one or two blocks, stepped, often with a dome.
function mudHouse(g, b, spec, st, door) {
  const { w, h } = g;
  const { wall, accent, wood, cloth } = st;
  const { look } = spec.plan;
  const shop = spec.kind === "shop";
  const stepped = look === "stepped" && w >= 34;
  const lowTop = Math.round(h * (stepped ? 0.46 : look === "dome" || look === "wind" ? 0.36 : 0.32));
  const deck = Math.round(Math.min(18, h * 0.24));
  const body = () => g.part((l) => {
    adobe(l, 1, lowTop + deck - 6, w - 2, h - lowTop - deck + 5, wall, spec.salt);
    st.washed(l, 1, w - 2, h - 1);
    terrace(l, 1, lowTop, w - 2, deck, wall, { crenel: st.crenel, seed: spec.salt });
  });
  if (stepped) {
    // the upper room stands back on one side of the terrace
    const uw = Math.round((w - 4) * (0.48 + spec.next() * 0.16));
    const ux = spec.chance(0.5) ? 2 : w - 2 - uw;
    const uy = lowTop - 14;
    const top = Math.max(spec.chance(0.45) ? 15 : 3, uy - 14);
    g.part((l) => { adobe(l, ux, top + 6, uw, lowTop - top + 2, wall, 5); terrace(l, ux, top, uw, 9, wall, { crenel: spec.chance(0.4) ? 5 : 0 }); });
    if (top > 12) st.cupola(g, ux + uw / 2, top + 5, Math.min(10, uw * 0.36), Math.min(top - 3, 9));
    st.windows(g, [{ x: ux + 5, y: lowTop - 7, w: 5, h: 7, floor: 1 }, ...(uw > 26 ? [{ x: ux + uw - 11, y: lowTop - 7, w: 5, h: 7, floor: 1 }] : [])], 0.5);
    body();
    const freeX = ux === 2 ? ux + uw + 1 : 3;
    if (w - uw > 18) st.roofLife(g, freeX, lowTop + 4, w - uw - 5, deck - 4);
  } else if (look === "vault" && w >= 30) {
    // a long vault of brick, its round end towards us
    const vw = Math.round(w * 0.62);
    const vx = spec.chance(0.5) ? 3 : w - 3 - vw;
    const cx = vx + vw / 2;
    const base = lowTop + 8;
    const rise = Math.min(base - 11, Math.round(vw * 0.5));
    g.part((l) => {
      for (let k = 9; k >= 0; k -= 1) for (let i = 0; i < vw; i += 1) {
        const u = (i + 0.5 - vw / 2) / (vw / 2);
        const top = Math.round(base - k - rise * Math.sqrt(Math.max(0, 1 - u * u)));
        l.rect(vx + i, Math.max(2, top + 2), 1, base - Math.max(2, top + 2), k === 0 ? (Math.abs(u) > 0.8 ? wall[0] : wall[1]) : u < -0.3 ? wall[2] : u > 0.4 ? wall[0] : k % 3 === 0 ? mix(wall[1], wall[0], 0.3) : wall[1]);
      }
    });
    ring(g, cx, base, vw / 2, rise, accent[1], 1.6);
    body();
    st.windows(g, [{ x: Math.round(cx) - 3, y: lowTop - 5, w: 5, h: 5, floor: 1 }], 1);
  } else {
    if (look === "wind") st.catcher(g, spec.chance(0.5) ? 5 : w - 18, 3, 13, lowTop + 8);
    body();
    if (look === "dome") st.cupola(g, w / 2 + (w > 40 ? spec.int(-7, 7) : 0), lowTop + 9, Math.min(15, w * 0.32), Math.min(lowTop + 3, 15));
    else if (look === "wind") { if (w > 38) st.roofLife(g, 3, lowTop + 5, w - 22, deck - 5); }
    else st.roofLife(g, 3, lowTop + 4, w - 6, deck - 4);
  }
  const wy = lowTop + deck;
  const plan = layout(door, 1, wy, w - 2, h - 1 - wy, 1, { cell: shop ? 20 : 14, winW: spec.pick([5, 6, 6]), winH: spec.pick([6, 8, 8]) });
  st.windows(g, plan.wins, 0.2);
  st.doorAt(g, door, Math.max(wy + 3, door.y));
  st.beams(g, 2, wy + 1, w - 4);
  if (shop) {
    const ay = h - 25;
    for (const p of plan.wins) {
      g.rect(p.x - 5, h - 14, 16, 12, wall[0]);
      shine(g, "shop", [p.x - 4, h - 13, 14, 5], () => g.rect(p.x - 4, h - 13, 14, 5, clocked ? gleam("#e0913a", "#4a3020") : "#4a3020"));
      const goods = goodsOf(b, spec);
      for (let i = 0; i < 3; i += 1) poly(g, [[p.x - 5 + i * 5, h - 6], [p.x - 2.5 + i * 5, h - 12], [p.x + i * 5, h - 6]], goods[i]);
      g.rect(p.x - 5, h - 6, 16, 2, "#a5743f");
    }
    // cloth stretched over the street on two poles
    g.part((l) => {
      for (let i = 0; i < w - 4; i += 1) {
        const sag = Math.round(Math.sin((i / (w - 5)) * Math.PI) * 3);
        const color = Math.floor(i / 6) & 1 ? cloth[1] : cloth[0];
        l.rect(2 + i, ay + sag, 1, 7, color);
        l.px(2 + i, ay + sag + 6, mix(color, "#1c1236", 0.3));
      }
    });
    g.rect(2, ay, 1, 24, wood);
    g.rect(w - 3, ay, 1, 24, wood);
    if (spec.chance(0.7)) { // what it is, on a board hung from the roof
      const label = tradeOf(spec, SHOP_SIGNS.sand);
      spec.trade = label;
      const sw = textWidth(label, "3x5") + 6;
      if (sw < w - 6) { const sx = Math.round(w / 2 - sw / 2); g.part((l) => { l.rect(sx, ay - 9, sw, 8, "#7a4a26"); l.rect(sx, ay - 9, sw, 1, "#c98f4a"); }); litText(g, label, w / 2, ay - 7, "#ffe2a0", sw); }
    }
  } else {
    if (spec.chance(0.45)) { // an awning over the door
      const ax = door.x - 4;
      const ay = Math.max(wy + 1, door.y - 7);
      g.part((l) => { for (let i = 0; i < door.w + 8; i += 1) l.rect(ax + i, ay, 1, 5, Math.floor(i / 3) & 1 ? cloth[1] : cloth[0]); });
    }
    const rugAt = [4, w - 13, door.x - 11, door.x + 13].find((at) => at > 2 && at < w - 11 && bareWall({ ...plan, door }, at, at + 7));
    if (rugAt !== undefined && h - wy > 22 && spec.chance(0.6)) st.rug(g, rugAt, wy + 4, 15);
    if (spec.chance(0.6)) g.part((l) => {
      const px = door.x > w / 2 ? 5 : w - 6;
      ball(l, px, h - 4.5, 3.2, 3.6, ramp("#b5622f"));
      l.rect(Math.round(px) - 1, h - 10, 3, 2, "#c97f4e");
    });
  }
  if (spec.chance(0.35)) st.tiles(g, 1, wy - 2, w - 2);
}
// The yard beside the house: a low wall, and what looks over it or stands before it.
function mudYard(g, b, spec, st, { x, w, left, back, tall, kind }) {
  const { h } = spec;
  const { wall, wood } = st;
  const bottom = h - 1 - back;
  const top = h - tall;
  const from = left ? 1 : x - 1;
  const cx = from + Math.round(w / 2);
  if (kind === "palm") palmHead(g, cx, Math.max(9, top - 13), Math.min(9, w * 0.55), 18);
  if (kind === "stairs") {
    // steps up to the roof, against the house
    const steps = 6;
    g.part((l) => {
      for (let k = 0; k < steps; k += 1) {
        const sw = Math.max(1, Math.round(w / steps));
        const sx = left ? from + k * sw : from + w - (k + 1) * sw;
        const sy = Math.round(top + 6 - ((k + 1) * (tall - 4)) / steps);
        l.rect(sx, sy, sw + (k === steps - 1 && left ? 2 : 0), bottom - sy, wall[1]);
        l.rect(sx, sy, sw, 2, wall[2]);
        l.rect(left ? sx : sx + sw - 1, sy + 2, 1, bottom - sy - 2, wall[0]);
      }
      l.rect(from, bottom - 3, w, 3, mix(wall[1], wall[0], 0.45));
    });
    g.rect(cx - 2, bottom - 9, 5, 8, "#4a3020");
    g.rect(cx - 1, bottom - 10, 3, 1, "#4a3020");
    return;
  }
  g.part((l) => { adobe(l, from, top + 3, w, bottom - top - 3, wall, spec.salt + 2); l.rect(from, top + 2, w, 2, wall[2]); for (let i = from; i < from + w; i += 5) l.rect(i, top, 3, 2, wall[2]); });
  if (kind === "oven") { // a bread oven built into the corner
    g.part((l) => ball(l, cx, bottom - 6, Math.min(6, w / 2 - 2), 6, ramp("#c98a5a")));
    g.rect(cx - 2, bottom - 5, 4, 4, "#3a1c10");
    g.rect(cx - 1, bottom - 3, 2, 2, "#ff9a3a");
  } else if (kind === "jars") for (const [k, c] of [[0, "#b5622f"], [1, "#c97f4e"]]) g.part((l) => { ball(l, from + 5 + k * 6, bottom - 4, 2.8, 3.4, ramp(c)); l.rect(from + 4 + k * 6, bottom - 9, 2, 2, c); });
  else { g.rect(cx - 3, bottom - 11, 7, 11, wall[0]); g.rect(cx - 2, bottom - 10, 5, 10, st.door); g.rect(cx, bottom - 10, 1, 10, mix(st.door, "#1c1236", 0.4)); g.rect(from + 2, top - 1, 1, 2, wood); }
}

function mudTower(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { wall, accent } = st;
  if (look === "minaret") {
    // a slender round tower with a gallery, on a square foot
    const cx = w / 2;
    const r = Math.min(13, Math.round(w * 0.22));
    const foot = Math.round(h * 0.26);
    const deck = Math.round(h * 0.34);
    const headH = deck - 27;
    g.part((l) => { adobe(l, 4, h - foot, w - 8, foot - 1, wall, spec.salt); terrace(l, 4, h - foot - 6, w - 8, 9, wall, { crenel: 6, seed: spec.salt }); });
    g.part((l) => {
      tube(l, Math.round(cx - r), deck, r * 2, h - foot - deck + 1, wall);
      const every = 9 + (spec.salt % 3) * 4;
      for (let y = deck + 9; y < h - foot - 4; y += every) {
        l.rect(Math.round(cx - r), y, r * 2, 2, accent[1]);
        l.rect(Math.round(cx - r), y, r, 1, accent[2]);
        l.rect(Math.round(cx + r * 0.4), y, Math.round(r * 0.6), 2, accent[0]);
      }
    });
    st.windows(g, Array.from({ length: Math.max(0, Math.floor((h - foot - 9 - deck - 14) / 13)) }, (_, i) => ({ x: Math.round(cx) - 2 + (i & 1 ? 3 : -3), y: deck + 14 + i * 13, w: 3, h: 6, floor: 0 })));
    g.part((l) => tube(l, Math.round(cx - r + 4), deck - 16, r * 2 - 8, 14, wall));
    for (const at of [-4, 1]) {
      shine(g, "night", [Math.round(cx) + at, deck - 13, 3, 9], (on) => g.rect(Math.round(cx) + at, deck - 13, 3, 9, on ? b.glass : "#6b4a30"));
      g.px(Math.round(cx) + at + 1, deck - 14, "#4a3020");
    }
    g.part((l) => {
      tube(l, Math.round(cx - r - 3), deck - 3, r * 2 + 6, 5, wall);
      for (let i = Math.round(cx - r - 3); i < cx + r + 3; i += 3) l.rect(i, deck - 7, 1, 4, wall[2]);
      l.rect(Math.round(cx - r - 3), deck - 8, r * 2 + 6, 1, wall[2]);
    });
    st.cupola(g, cx, deck - 14, r - 2, Math.max(8, Math.min(r + 1, headH)), [accent[1], accent[0], accent[2]]);
    st.doorAt(g, door);
    for (const sx of [9, w - 14]) st.windows(g, [{ x: sx, y: h - 17, w: 5, h: 8, floor: 1 }], 1);
    st.tiles(g, 5, h - foot + 3, w - 10);
    return;
  }
  // a tall house of mud with white lace around its windows, or a wind tower
  const roofH = 12;
  const bodyY = look === "wind" ? 24 : 10;
  const x = 4;
  const ww = w - 8;
  if (look === "wind") {
    g.part((l) => { adobe(l, x + 8, 6, ww - 16, 26, wall, 4); terrace(l, x + 8, 2, ww - 16, 7, wall, { crenel: 5 }); });
    for (let i = x + 11; i < x + ww - 11; i += 5) g.rect(i, 12, 3, 9, "#4a3020");
    g.rect(x + 9, 23, ww - 18, 1, accent[1]);
  }
  g.part((l) => {
    adobe(l, x, bodyY + roofH - 2, ww, h - 1 - bodyY - roofH + 2, wall, spec.salt);
    st.washed(l, x, ww, h - 1, 14);
    terrace(l, x, bodyY, ww, roofH, wall, { crenel: 6, seed: spec.salt });
  });
  const wy = bodyY + roofH;
  const floors = Math.max(3, Math.min(7, Math.round((h - wy) / 21)));
  const plan = layout(door, x, wy, ww, h - 1 - wy, floors, { winW: 5, winH: 8 });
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
  st.windows(g, plan.wins, 0.3);
  // boxes of carved wood hang out over the street
  if (spec.chance(0.5)) for (const p of plan.wins) if (p.floor > 0 && (p.col + p.floor) % 3 === (spec.salt % 3)) {
    g.part((l) => { l.rect(p.x - 2, p.y, p.w + 4, p.h + 2, "#8a5a30"); l.rect(p.x - 2, p.y, p.w + 4, 1, "#b98048"); });
    for (let j = 2; j < p.h; j += 1) for (let i = (j & 1); i < p.w + 2; i += 2) g.px(p.x - 1 + i, p.y + j, "#5a3a1e");
  }
  st.doorAt(g, door);
  st.tiles(g, x, bodyY + roofH, ww);
  const rugAt = [x + 4, x + ww - 13, Math.round(w / 2) - 4].find((at) => bareWall({ ...plan, door }, at, at + 7));
  if (rugAt !== undefined) st.rug(g, rugAt, bodyY + roofH + 6, 18);
}

function mudHall(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { wall, accent } = st;
  const cx = w / 2;
  const dome2 = [accent[1], accent[0], accent[2]];
  if (look === "vaults") {
    // the covered market: a row of vaults, a stall under every one
    const n = Math.max(3, Math.round(w / 26)) | 1;
    const step = (w - 2) / n;
    const spring = Math.round(h * 0.46);
    const rise = Math.round(step * 0.5);
    g.part((l) => {
      for (let k = 12; k >= 0; k -= 2) for (let i = 1; i < w - 1; i += 1) {
        const u = (((i - 1) % step) / step) * 2 - 1;
        const top = Math.round(spring - k - rise * Math.sqrt(Math.max(0, 1 - u * u)));
        l.rect(i, top, 1, spring + 6 - top, k ? (u < -0.2 ? wall[2] : u > 0.5 ? wall[0] : wall[1]) : wall[1]);
        l.px(i, top, k ? mix(wall[1], wall[0], 0.35) : wall[2]);
      }
      adobe(l, 1, spring, w - 2, h - 1 - spring, wall, spec.salt);
    });
    const goods = goodsOf(b, spec);
    for (let k = 0; k < n; k += 1) {
      const mx = 1 + step * (k + 0.5);
      ring(g, mx, spring, step / 2 - 2, rise - 2, accent[1], 1.5);
      const half = Math.round(step / 2) - 4;
      const mid = k === n >> 1;
      const top = mid ? h - 26 : h - 21;
      g.part((l) => { l.rect(Math.round(mx - half), top + 5, half * 2, h - 2 - top - 5, "#3a2418"); ball(l, mx, top + 6, half, 6, ["#3a2418", "#3a2418", "#3a2418"]); }, { outline: mid ? accent[0] : wall[0] });
      if (mid) continue;
      const cloth = STALL_CLOTH.sand[(spec.salt + k) % 3];
      g.part((l) => { for (let i = 0; i < half * 2 + 4; i += 1) l.rect(Math.round(mx - half) - 2 + i, top - 1, 1, 5, (i >> 2) & 1 ? cloth[0] : cloth[1]); });
      g.rect(Math.round(mx - half), h - 9, half * 2, 7, "#a5743f");
      g.rect(Math.round(mx - half), h - 9, half * 2, 1, "#d09a5a");
      for (let i = 1; i < half * 2 - 2; i += 4) poly(g, [[Math.round(mx - half) + i, h - 9], [Math.round(mx - half) + i + 2, h - 13], [Math.round(mx - half) + i + 4, h - 9]], goods[((i >> 2) + k) % 3]);
      for (const i of [-half + 3, half - 4]) { g.rect(Math.round(mx + i), top + 5, 1, 3, "#1c1210"); shine(g, "shop", [mx + i - 1, top + 8, 4, 3], (on) => g.rect(Math.round(mx + i) - 1, top + 8, 3, 3, on ? "#ffcf6b" : "#7a5a34")); }
    }
    shine(g, "shop", [door.x, h - 20, door.w, 19], () => { g.rect(door.x, h - 20, door.w, 19, gleam("#ffcf6b", "#5a3a26")); g.rect(door.x, h - 20, door.w, 4, gleam("#e08a3a", "#4a2e20")); });
    st.tiles(g, 1, spring + 4, w - 2);
    return;
  }
  if (look === "iwan") {
    // a gate of blue tiles as high as the house, two thin towers, a dome behind
    const wingY = Math.round(h * 0.42);
    const tiles3 = spec.pick([["#25606e", "#3d8fa0", "#7fcbd4"], ["#2a4f8a", "#3f74b8", "#86b4e8"], ["#1f6a5a", "#3a9a80", "#86d4b8"]]);
    st.cupola(g, cx, Math.round(h * 0.36), Math.min(22, w * 0.2), Math.round(h * 0.26), [tiles3[0], tiles3[1], tiles3[2]]);
    g.part((l) => { adobe(l, 1, wingY + 7, w - 2, h - 8 - wingY, wall, spec.salt); terrace(l, 1, wingY, w - 2, 10, wall, { crenel: 6, seed: spec.salt }); });
    const pw = Math.round(w * 0.4);
    const px = Math.round(cx - pw / 2);
    const top = Math.round(h * 0.2);
    g.part((l) => {
      l.rect(px, top, pw, h - 1 - top, tiles3[1]);
      for (let y = top + 1; y < h - 4; y += 1) for (let i = 1; i < pw - 1; i += 1) {
        const m = (i + y) % 6;
        const n = (i - y + 600) % 6;
        if (m === 0 && n === 0) l.px(px + i, y, "#fff6dc");
        else if (m === 0 || n === 0) l.px(px + i, y, tiles3[0]);
        else if (m === 3 && n === 3) l.px(px + i, y, "#e0a63a");
      }
      l.rect(px, top, pw, 2, wall[2]); l.rect(px, top, 2, h - 1 - top, wall[2]); l.rect(px + pw - 2, top, 2, h - 1 - top, wall[0]);
    });
    const aw = pw - 12;
    g.part((l) => {
      for (let i = 0; i < aw; i += 1) {
        const u = Math.abs(i + 0.5 - aw / 2) / (aw / 2);
        const y = Math.round(top + 7 + 13 * u ** 2.2 + u * 3);
        l.rect(Math.round(cx - aw / 2) + i, y, 1, h - 1 - y, u > 0.8 ? tiles3[0] : u > 0.55 ? "#6b4a2e" : "#5a3a24");
      }
    }, { outline: "#fff6dc" });
    for (let j = 0; j < 3; j += 1) for (let i = -3 + j; i <= 3 - j; i += 1) g.rect(Math.round(cx + i * 4) - 1, top + 14 + j * 3, 3, 2, j & 1 ? "#8a6238" : "#a87c4c"); // honeycomb in the vault
    g.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, "#3a2418");
    shine(g, "lamp", [door.x, door.y, door.w, door.h], () => { g.rect(door.x, door.y, door.w, door.h, gleam("#ffcf6b", "#5a3a26")); g.rect(door.x, door.y, door.w, 4, gleam("#e08a3a", "#4a2e20")); });
    for (const side of [0, 1]) {
      const tx = side ? w - 10 : 2;
      g.part((l) => { tube(l, tx, 12, 8, h - 13, wall); for (let y = 22; y < h - 8; y += 9) l.rect(tx, y, 8, 2, tiles3[1]); });
      g.part((l) => { l.rect(tx - 1, 14, 10, 3, wall[2]); });
      g.part((l) => { ball(l, tx + 4, 9, 4, 4.4, tiles3); l.rect(tx + 3, 1, 1, 4, "#d9a13a"); });
    }
    const room = px - 12;
    for (const from of [11, px + pw]) for (let k = 0; k < Math.max(1, Math.floor(room / 13)); k += 1) {
      const ax = Math.round(from + (room / Math.max(1, Math.floor(room / 13))) * (k + 0.5)) - 4;
      st.windows(g, [{ x: ax + 1, y: wingY + 15, w: 6, h: h - wingY - 27, floor: 1 }], 1, 0.9);
    }
    return;
  }
  // the caravanserai: a great arch between two wings, domes over it
  const roofH = Math.round(h * 0.3);
  const wingY = roofH + 2;
  g.part((l) => { adobe(l, 1, wingY + 8, w - 2, h - 9 - wingY, wall, spec.salt); terrace(l, 1, wingY, w - 2, 11, wall, { crenel: 6, seed: spec.salt }); });
  const pw = Math.round(w * 0.32);
  st.cupola(g, w * 0.17, wingY + 6, 11, 11, dome2);
  st.cupola(g, w * 0.83, wingY + 6, 11, 11, dome2);
  st.cupola(g, cx, wingY + 2, Math.min(20, pw * 0.5), Math.min(wingY - 6, 19), spec.chance(0.5) ? [b.roof2[1], b.roof2[0], b.roof2[2]] : dome2);
  g.part((l) => { adobe(l, Math.round(cx - pw / 2), wingY - 1, pw, h - wingY, wall, 7); l.rect(Math.round(cx - pw / 2), wingY - 1, pw, 2, wall[2]); });
  st.tiles(g, Math.round(cx - pw / 2) + 1, wingY + 3, pw - 2);
  g.part((l) => {
    const aw = pw - 14;
    const top = wingY + 14;
    l.rect(Math.round(cx - aw / 2), top + 6, aw, h - 1 - top - 6, "#5a3a24");
    ball(l, cx, top + 7, aw / 2, 7, ["#5a3a24", "#5a3a24", "#5a3a24"]);
  }, { outline: accent[0] });
  const dw = pw - 20;
  shine(g, "lamp", [cx - dw / 2, h - 19, dw + 1, 18], () => { g.rect(Math.round(cx - dw / 2), h - 19, dw, 18, gleam("#ffcf6b", "#5a3a26")); g.rect(Math.round(cx - dw / 2), h - 19, dw, 4, gleam("#e08a3a", "#4a2e20")); });
  for (const side of [-1, 1]) for (let k = 0; k < 2; k += 1) {
    const ax = Math.round(cx + side * (pw / 2 + 9 + k * 13)) - 4;
    if (ax < 4 || ax > w - 13) continue;
    g.rect(ax - 1, h - 21, 10, 20, wall[0]);
    g.rect(ax, h - 20, 8, 19, k ^ (spec.salt & 1) ? "#5a3a24" : st.door);
    g.rect(ax + 1, h - 22, 6, 2, wall[0]);
    if (k ^ (spec.salt & 1)) g.rect(ax + 1, h - 9, 6, 6, GOODS.sand[spec.salt % 3][k]);
    else g.rect(ax + 4, h - 20, 1, 19, mix(st.door, "#1c1236", 0.4));
  }
  st.beams(g, 3, wingY + 13, Math.round(cx - pw / 2) - 4);
  st.beams(g, Math.round(cx + pw / 2) + 1, wingY + 13, Math.round(w / 2 - pw / 2) - 6);
}

function mudHut(g, b, spec, st) {
  const { w, h, plan: { look, door } } = spec;
  const { wall, wood, cloth } = st;
  const cx = w / 2;
  if (look === "hive") {
    // a beehive of mud with pegs to climb up on
    const base = h - 1 - 4;
    g.part((l) => {
      for (let y = 4; y < h - 1; y += 1) {
        const k = Math.min(1, (y - 4) / (base - 4));
        const half = (cx - 2) * Math.min(1, 0.14 + 0.86 * k ** 0.62);
        for (let i = Math.round(cx - half); i < cx + half; i += 1) {
          const u = (i + 0.5 - cx) / half;
          if (y > base + 4 * Math.sqrt(Math.max(0, 1 - u * u))) continue;
          const n = hash8(i >> 1, y, spec.salt);
          l.px(i, y, u < -0.55 ? wall[2] : u > 0.5 ? wall[0] : n < 14 ? mix(wall[1], wall[0], 0.4) : n > 240 ? wall[2] : wall[1]);
        }
      }
    });
    const across = (y) => (cx - 2) * Math.min(1, 0.14 + 0.86 * Math.min(1, (y - 4) / (base - 4)) ** 0.62); // half its width there
    const tip = spec.int(0, 3);
    if (tip === 1) { const c = st.accent[1]; for (let y = 5; y < 5 + h * 0.16; y += 1) { const half = across(y) - 1; g.rect(Math.round(cx - half), y, Math.round(half * 2), 1, (y & 3) === 3 ? st.accent[0] : c); } } // a painted tip
    else if (tip === 2) g.part((l) => { l.rect(Math.round(cx) - 2, 2, 5, 3, wall[0]); l.rect(Math.round(cx) - 3, 1, 7, 2, st.accent[1]); }); // a lid against the rain
    if (st.wash) for (let y = base - 7; y < base + 2; y += 1) { const half = across(y) - 1.4; g.rect(Math.round(cx - half), y, Math.round(half * 2), 1, y === base - 7 ? mix(st.wash, "#1c1236", 0.18) : st.wash); g.rect(Math.round(cx + half) - 3, y, 3, 1, mix(st.wash, "#1c1236", 0.22)); }
    const pegs = spec.pick([[[-0.5, 0.36], [0, 0.26], [0.5, 0.36], [-0.72, 0.62], [0.72, 0.62], [-0.28, 0.5], [0.28, 0.5]], [[-0.4, 0.3], [0.4, 0.3], [-0.6, 0.45], [0.05, 0.45], [0.66, 0.45], [-0.75, 0.62], [0.78, 0.62]], [[0, 0.24], [-0.5, 0.42], [0.55, 0.42], [-0.76, 0.66], [0.78, 0.66]]]);
    for (const [u, v] of pegs) g.rect(Math.round(cx + u * (cx - 6) * (0.4 + v)), Math.round(4 + v * (base - 4)), 3, 1, wood);
    const band = spec.int(0, 4);
    const by = Math.round(h * 0.5);
    const reach = Math.round(across(by)) - 3;
    if (band === 1) for (let i = -reach; i < reach; i += 1) g.px(Math.round(cx + i), by + ((i & 3) === 0 ? 1 : (i & 3) === 2 ? -1 : 0), st.accent[0]);
    else if (band === 2) for (let i = -reach + 1; i < reach - 2; i += 5) { g.rect(Math.round(cx + i), by, 3, 1, st.accent[1]); g.px(Math.round(cx + i) + 1, by - 1, st.accent[1]); g.px(Math.round(cx + i) + 1, by + 1, st.accent[0]); }
    else if (band === 3) for (const j of [-1, 2]) g.rect(Math.round(cx) - reach + (j < 0 ? 1 : 0), by + j, reach * 2 - (j < 0 ? 2 : 0), 1, j < 0 ? st.accent[1] : st.accent[0]);
    const eye = spec.int(0, 3); // a little window high up, or a pair of them
    if (eye) for (const s of eye === 1 ? [0] : [-1, 1]) light(g, spec, 0.55, [Math.round(cx + s * 5) - 2, Math.round(h * 0.36), 4, 6], (lit) => archWindow(g, Math.round(cx + s * 5) - 1, Math.round(h * 0.36) + 1, 3, 4, { frame: wall[0], lit, glass: b.glass, dark: clocked ? "#5a5560" : "#4a3a3a" }));
    doorway(g, { ...door, y: h - 2 - 12, h: 12 }, st.door, { arch: true, frame: wall[0], step: "#c9a672" });
    if (spec.chance(0.4)) g.part((l) => { for (let i = 0; i < door.w + 6; i += 1) l.rect(door.x - 3 + i, h - 19, 1, 4, (i >> 1) & 1 ? cloth[0] : cloth[1]); });
    return;
  }
  if (look === "reed") {
    // bundles of reed bent into arches, mats between them
    const reed = spec.pick([["#8a6a34", "#bd9850", "#dfc07a"], ["#6e6434", "#a09a54", "#c8c484"], ["#7a4f2c", "#ab7a48", "#d0a26c"]]);
    const top = 6;
    const weave = spec.int(0, 3); // how its mats are woven
    const thread = mix(reed[1], cloth[0], 0.6);
    const row = spec.int(0, 6);
    g.part((l) => {
      for (let i = 2; i < w - 2; i += 1) {
        const u = (i + 0.5 - cx) / (cx - 2);
        const y = Math.round(top + (h * 0.44) * (1 - Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6))));
        for (let j = y; j < h - 1; j += 1) l.px(i, j, (j - y) < 2 ? reed[2] : (weave === 1 ? (i + j) % 5 === 0 || (i - j + 99) % 5 === 0 : weave === 2 ? (((i >> 2) + (j >> 1)) & 1) && i % 4 < 3 : (i + (j >> 2)) % 3 === 0) ? reed[0] : (j + row) % 14 < 2 && weave !== 1 ? thread : (j % 7) < 1 ? mix(reed[1], reed[0], 0.6) : reed[1]);
      }
    });
    const ties = spec.pick(["#6b4a20", "#6b4a20", cloth[0], "#2d6f7e", "#a34f2a"]);
    const apart = spec.int(4, 6);
    for (const [k, r] of spec.pick([[[0, cx - 3], [1, cx - 7]], [[0, cx - 3]], [[0, cx - 3], [1, cx - 6], [2, cx - 9]]])) ring(g, cx, h * 0.5, r, h * 0.5 - top - 1 - k * 4, k ? reed[0] : reed[2], 1.6);
    for (const px of [2, w - 6]) g.part((l) => { tube(l, px, Math.round(h * 0.4), 4, h - 1 - Math.round(h * 0.4), reed); for (let y = Math.round(h * 0.44); y < h - 3; y += apart) l.rect(px, y, 4, 1, ties); });
    g.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, reed[0]);
    g.rect(door.x, door.y, door.w, door.h, "#3a2418");
    g.rect(door.x, door.y, door.w, 6, cloth[0]);
    for (let i = 0; i < door.w; i += 2) g.px(door.x + i, door.y + 6, cloth[1]);
    shine(g, "lamp", [door.x + 2, door.y + 8, door.w - 4, 5], (on) => g.rect(door.x + 2, door.y + 8, door.w - 4, 5, on ? "#ffb54d" : "#4a3022"));
    const hung = spec.int(0, 3);
    const hy = Math.round(h * 0.4);
    if (hung === 0) for (const s of [-1, 1]) { g.rect(Math.round(cx + s * 7) - 1, hy, 3, 4, gleam("#ffcf6a", "#8a6a44")); g.px(Math.round(cx + s * 7), hy - 1, "#4a2f1c"); halo(g, cx + s * 7 + 0.5, hy + 2, 5, "#ffb04a", 0.25); } // two lamps
    else if (hung === 1) { for (let j = 0; j < 7; j += 1) { const half = 3 - Math.abs(j - 3); g.rect(Math.round(cx) - half, hy - 4 + j, half * 2 + 1, 1, j & 1 ? cloth[1] : cloth[0]); } } // a woven sign
    else if (hung === 2) for (let j = 0; j < 9; j += 3) g.rect(Math.round(cx) - 8, hy - 4 + j, 17, 1, j === 3 ? cloth[1] : cloth[0]); // coloured cords
    return;
  }
  const top = Math.round(h * 0.3);
  const dome = spec.chance(0.5);
  g.part((l) => { adobe(l, 2, top + 6, w - 4, h - top - 7, wall, spec.salt); st.washed(l, 2, w - 4, h - 1); terrace(l, 2, top, w - 4, 11, wall, { crenel: st.crenel, seed: spec.salt }); });
  if (dome) st.cupola(g, cx, top + 7, Math.min(11, w * 0.3), Math.min(top + 1, 11));
  else st.roofLife(g, 3, top + 3, w - 6, 7);
  st.beams(g, 3, top + 12, w - 6);
  const px = door.x + door.w / 2 < cx ? door.x + door.w + 5 : door.x - 10;
  if (px > 4 && px < w - 9) st.windows(g, [{ x: px, y: h - 14, w: 5, h: 6, floor: 0 }]);
  st.doorAt(g, door);
  if (spec.chance(0.4)) g.part((l) => { for (let i = 0; i < door.w + 6; i += 1) l.rect(door.x - 3 + i, door.y - 6, 1, 4, (i >> 1) & 1 ? cloth[0] : cloth[1]); });
}

// Round a yard: a high wall with a gate, the house on one side, a store for grain, palms.
function mudFarm(g, b, spec, st) {
  const { w, h, plan: { left, house, door } } = spec;
  const { wall } = st;
  const hx = left ? 1 : w - 1 - house;
  const yx = left ? house : 1;
  const yw = w - 1 - house;
  const wallTop = h - 27;
  const gx = door.x + door.w / 2;
  // what looks over the wall
  palmHead(g, Math.round(yx + yw * (left ? 0.78 : 0.2)), 11, 11, h - 30);
  if (spec.chance(0.7)) palmHead(g, Math.round(yx + yw * (left ? 0.46 : 0.52)), 17, 9, h - 36);
  const jars = Math.round(yx + yw * (left ? 0.2 : 0.8));
  g.part((l) => { ball(l, jars, wallTop + 2, 8, 12, wall); l.rect(jars - 2, wallTop - 12, 4, 3, wall[0]); });
  g.part((l) => { adobe(l, yx, wallTop + 3, yw, h - wallTop - 4, wall, spec.salt + 1); l.rect(yx, wallTop + 2, yw, 2, wall[2]); for (let i = yx; i < yx + yw - 2; i += 6) l.rect(i, wallTop, 3, 2, wall[2]); });
  // the gate stands a little higher than the wall
  g.part((l) => { adobe(l, Math.round(gx) - 11, wallTop - 4, 22, h + 3 - wallTop, wall, 3); l.rect(Math.round(gx) - 11, wallTop - 4, 22, 2, wall[2]); for (const i of [-11, -2, 7]) l.rect(Math.round(gx) + i, wallTop - 7, 4, 3, wall[2]); });
  st.tiles(g, Math.round(gx) - 10, wallTop, 20);
  st.doorAt(g, door);
  // the pigeons' tower or the house: two floors and a terrace
  const top = Math.round(h * 0.2);
  g.part((l) => { adobe(l, hx, top + 8, house, h - top - 9, wall, spec.salt); st.washed(l, hx, house, h - 1); terrace(l, hx, top, house, 13, wall, { crenel: st.crenel || 6, seed: spec.salt }); });
  if (spec.chance(0.5)) st.cupola(g, hx + house / 2, top + 8, 9, Math.min(top, 9));
  else st.roofLife(g, hx + 1, top + 4, house - 2, 9);
  if (spec.chance(0.45)) for (let j = 0; j < 4; j += 1) for (let i = 0; i < Math.floor((house - 8) / 5); i += 1) g.rect(hx + 5 + i * 5 + (j & 1) * 2, top + 18 + j * 4, 2, 2, "#4a3020"); // holes for pigeons
  else st.windows(g, [0.28, 0.72].map((u) => ({ x: Math.round(hx + house * u) - 3, y: top + 19, w: 5, h: 8, floor: 1 })), 0.7);
  st.beams(g, hx, top + 14, house);
  st.windows(g, [0.3, 0.7].map((u) => ({ x: Math.round(hx + house * u) - 3, y: h - 16, w: 6, h: 7, floor: 0 })));
  g.part((l) => { const px = left ? yx + yw - 7 : yx + 7; ball(l, px, h - 5, 3.4, 3.8, ramp("#b5622f")); l.rect(px - 1, h - 11, 3, 2, "#c97f4e"); });
}

// A ksar: boxes on boxes, one family on another's roof.
function mudBlock(g, b, spec, st) {
  const { w, h, plan: { door } } = spec;
  const { wall, wood, cloth } = st;
  const tones = [wall, ...[0, 1].map(() => ramp(spec.pick(MUDS), 0.27, 0.42))];
  const rows = Math.max(4, Math.round(h / 25));
  const rowH = (h - 10) / rows;
  // from the back (the top) to the front: each row lower, wider and nearer
  for (let r = rows - 1; r >= 0; r -= 1) {
    const cut = Math.round(((w * 0.42) * r) / rows);
    const shift = Math.round((hash8(r, spec.salt, 5) / 255 - 0.5) * cut);
    const from = 1 + Math.round(cut / 2) + shift;
    const ww = w - 2 - cut;
    const top = Math.round(h - 1 - (r + 1) * rowH);
    const n = Math.max(1, Math.round(ww / 26));
    let x = from;
    for (let k = 0; k < n; k += 1) {
      const bw = k === n - 1 ? from + ww - x : Math.round(ww / n) + (hash8(r, k, spec.salt) % 7) - 3;
      const up = r ? hash8(k, r, spec.salt + 1) % 7 : hash8(k, 3, spec.salt) % 5;
      const mine = tones[hash8(r, k, spec.salt + 2) % 3];
      const y = Math.max(3, top - up);
      const roof = 9;
      g.part((l) => { adobe(l, x, y + roof - 3, bw, Math.round(rowH) + up + 14 > h - 1 - y - roof + 3 ? h - 1 - y - roof + 3 : Math.round(rowH) + up + 14, mine, spec.salt + k); terrace(l, x, y, bw, roof, mine, { crenel: hash8(k, r, 8) > 170 ? 5 : 0, seed: k }); });
      const wy = y + roof;
      if (r && hash8(r, k, spec.salt + 31) > 212 && y > 12) st.cupola(g, x + bw / 2, y + 6, Math.min(8, bw * 0.3), 8);
      else if (r < rows - 1 && hash8(r, k, spec.salt + 32) > 120 && bw > 18) st.roofLife(g, x, y + 3, bw, 7);
      const cols = Math.max(1, Math.floor((bw - 4) / 11));
      for (let c = 0; c < cols; c += 1) {
        const px = Math.round(x + (bw * (c + 0.5)) / cols) - 2;
        if (r || (px + 8 < door.x && px > 3) || (px > door.x + door.w + 3 && px < w - 8)) st.windows(g, [{ x: px, y: wy + 4 + (hash8(c, r, k) % 3), w: 4 + (hash8(c, k, r) & 1), h: 6, floor: 1 }], 0.45, 0.62);
      }
      if (hash8(k, r, spec.salt + 40) > 150) st.beams(g, x, wy + 1, bw);
      if (hash8(k, r, spec.salt + 41) > 190 && bw > 16) st.tiles(g, x, wy + 1, bw);
      if (hash8(k, r, spec.salt + 42) > 185) { const ax = x + 3; g.part((l) => { for (let i = 0; i < Math.min(12, bw - 6); i += 1) l.rect(ax + i, wy + 1, 1, 4, (i >> 1) & 1 ? cloth[0] : cloth[1]); }); }
      x += bw;
    }
    // a ladder from one roof to the next
    if (r) { const lx = from + 5 + (hash8(r, 9, spec.salt) % Math.max(1, ww - 12)); const ly = Math.round(top + rowH - 8); g.rect(lx, ly, 1, 14, wood); g.rect(lx + 4, ly, 1, 14, wood); for (let j = 2; j < 14; j += 3) g.rect(lx, ly + j, 5, 1, wood); }
  }
  g.part((l) => { l.rect(door.x - 4, door.y - 6, door.w + 8, door.h + 6, wall[1]); l.rect(door.x - 4, door.y - 6, door.w + 8, 2, wall[2]); });
  st.doorAt(g, door);
  st.rug(g, door.x > w / 2 ? door.x - 16 : door.x + door.w + 7, h - 21, 12);
}

// ---------------------------------------------------------------- the night city: towers, screens, signs, wet streets

// Teal, magenta and amber on dark violet; a building burns in two of them.
const NEON = { teal: "#5ff0dc", pink: "#ff4fa0", amber: "#ffc04a", violet: "#9d7bff", coral: "#ff7a4a" };
const NEON_PAIRS = [["pink", "teal"], ["teal", "pink"], ["amber", "teal"], ["teal", "amber"], ["pink", "amber"], ["violet", "teal"], ["pink", "violet"], ["amber", "pink"], ["coral", "teal"]];
const NIGHT_WALLS = ["#352e5c", "#2c3459", "#432c58", "#273a50", "#46304c", "#313246", "#2f2a52", "#263f4c"];
const INKY = "#14102a"; // the darkest: sign boards, open shutters
const HULL = "#8b87b0"; // bare metal at night
// The street shines: under every house lies a strip of its light, on the wet ground.
const wetOf = (kind) => (kind === "mega" ? 7 : kind === "tower" || kind === "block" || kind === "hall" ? 5 : 4);

function neonPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1 - wetOf(kind);
  const [c1, c2] = d.pick(NEON_PAIRS).map((name) => NEON[name]);
  const base = { ground, c1, c2, glow: c1 };
  const doorAt = (x, dw = 10, dh = 15) => ({ x: Math.round(x), y: ground - dh, w: dw, h: dh });
  const wide = (x, ww) => ({ foot: [wallFoot(x, ww, ground)] });
  if (kind === "mega") {
    const look = d.pick(["tiers", "tiers", "twin", "arc", "hive"]);
    return { ...base, look, door: doorAt(d.pick([w * 0.24, w / 2, w * 0.7]) - 8, 16, 20), ...wide(3, w - 6) };
  }
  if (kind === "tower") {
    const look = d.pick(["setback", "setback", "screen", "capsule", "blade"]);
    return { ...base, look, door: doorAt(d.chance(0.5) ? 7 : w - 17), ...wide(3, w - 6) };
  }
  if (kind === "hall") return { ...base, look: d.pick(["arena", "market", "club"]), door: doorAt(d.pick([w * 0.2, w / 2, w * 0.8]) - 8, 16, 16), ...wide(2, w - 4) };
  if (kind === "block") return { ...base, look: d.pick(["walled", "walled", "slab"]), door: doorAt(w * d.pick([0.2, 0.5, 0.75]) - 5), ...wide(2, w - 4) };
  if (kind === "farm") return { ...base, look: "farm", door: doorAt(d.chance(0.5) ? 6 : w - 17), ...wide(2, w - 4) };
  if (kind === "hut") return { ...base, look: d.pick(["box", "box", "pod", "kiosk"]), door: doorAt(d.pick([5, w - 14, w / 2 - 4]), 9, 14), ...wide(2, w - 4) };
  if (kind === "shop") return { ...base, look: d.pick(["bar", "bar", "arcade", "store"]), door: doorAt(d.chance(0.5) ? 5 : w - 15), ...wide(2, w - 4) };
  const look = w < 38 ? d.pick(["flat", "stack"]) : d.pick(["flat", "flat", "stack", "loft", "corner"]);
  return { ...base, look, door: doorIn(d, 2, w - 4, ground, { cell: 12 }), ...wide(2, w - 4) };
}

// ---------------------------------------------------------------- writing nobody here can read

// Signs in three scripts: strokes on a grid of 3 × 3 points, picked by dice. 0: beams, 1: slanted, 2: boxes and dots.
export function glyph(g, x, y, size, seed, style, color) {
  const m = (size - 1) >> 1;
  const e = size - 1;
  const bit = (n) => hash8(seed, n, style + 5) & 1;
  const row = (at, from, to) => g.rect(x + from, y + at, to - from + 1, 1, color);
  const col = (at, from, to) => g.rect(x + at, y + from, 1, to - from + 1, color);
  if (style === 0) {
    if (bit(2) && bit(4)) {
      // A sign with a cross in it is the same left and right: with arms bent one way round it could become a swastika.
      row(m, 0, e); col(m, 0, e);
      if (bit(1)) row(0, 0, e);
      if (bit(3) || !bit(1)) row(e, 0, e);
      if (bit(5)) { col(0, m, e); col(e, m, e); } else if (bit(6)) { col(0, 0, m); col(e, 0, m); }
      return;
    }
    row(0, bit(1) ? 0 : m, e);
    if (bit(2)) row(m, 0, e);
    if (bit(3)) row(e, 0, e); else row(e, 0, m);
    col(bit(4) ? m : 0, 0, e);
    if (bit(5)) col(e, m, e);
    if (bit(6)) col(0, 0, m);
  } else if (style === 1) {
    if (bit(1)) stroke(g, x, y + e, x + e, y, color); else stroke(g, x, y, x + e, y + e, color);
    if (bit(2)) row(0, 0, e); else col(0, 0, m);
    if (bit(3) && bit(2) === bit(4)) row(m, m, e); // no bar through a Z or an N: that is a sign of its own, and a bad one
    if (bit(4)) col(e, m, e); else row(e, 0, m);
  } else {
    const side = bit(1) ? e : m;
    row(0, 0, side); row(side, 0, side); col(0, 0, side); col(side, 0, side);
    if (side === e) g.rect(x + m, y + m, 1, 1, color); else { row(e, 0, e); if (bit(2)) col(e, 0, m); else g.rect(x + e, y, 1, 1, color); }
  }
}

function neonStyle(g, b, spec) {
  const { plan: { c1, c2, ground }, salt } = spec;
  const wall = ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18);
  const st = { wall, c1, c2, ground, script: salt % 3, top: mix(wall[2], "#ffffff", 0.08), steel: ramp("#5f5a80") };
  // by day a sign is grey tubes on a dark board (its colours come from the plan, see paintedBuilding), glass has sky in it
  const glassOff = clocked ? "#2b3058" : "#1a1733";
  const paneOff = clocked ? "#2b3058" : "#1d1b3c";
  const cloth = (color) => (spec.plan.cloth ? spec.plan.cloth[color === c1 ? 0 : 1] : color);
  const bright = (color, k) => mix(color, "#ffffff", power ? k : k * 0.3);
  let signs = 0;
  // One step of eight a sign is out: few signs, and not the same step everywhere.
  const tired = () => (hash8(signs++, salt, 77) < 46 ? hash8(signs, salt, 78) & 7 : -1);

  // A volume: the roof from above, the front below it, the street's light on its foot.
  st.mass = (x, y, w, roofD, bottom, { tone = wall, glowFoot = bottom >= ground - 1, seams = 0 } = {}) => {
    const dark = mix(tone[0], "#0c0a1a", 0.35);
    g.part((l) => {
      l.rect(x, y + roofD, w, bottom - y - roofD, tone[1]);
      for (let i = 0; i < ((bottom - y) * w) / 70; i += 1) l.rect(x + 2 + ((hash8(i, salt, 51) * (w - 7)) >> 8), y + roofD + 2 + ((hash8(i, salt, 52) * Math.max(1, bottom - y - roofD - 4)) >> 8), 3, 1, mix(tone[1], tone[0], 0.45));
      if (seams) for (let i = seams; i < w - 3; i += seams) l.rect(x + i, y + roofD, 1, bottom - y - roofD, mix(tone[1], tone[0], 0.6));
      if (glowFoot && power) for (let j = 0; j < 20; j += 1) l.rect(x, bottom - 1 - j, w, 1, withAlpha(c1, 0.2 - j * 0.01));
      l.rect(x, y + roofD, 1, bottom - y - roofD, tone[2]);
      l.rect(x + w - 3, y + roofD, 3, bottom - y - roofD, tone[0]);
      l.rect(x, y, w, roofD, mix(dark, tone[1], 0.45));
      l.rect(x, y, w, 1, st.top);
      l.rect(x, y, 1, roofD, st.top);
      l.rect(x + w - 1, y, 1, roofD, tone[0]);
      l.rect(x, y + roofD - 1, w, 1, st.top);
      l.rect(x, y + roofD, w, 1, tone[0]);
    });
  };
  st.tube = (x, y, w, h, color, on = true) => g.rect(x, y, w, h, on ? bright(color, 0.22) : mix(color, "#1a1733", 0.65));
  // rows of windows: some offices never sleep; whole floors are dark
  st.cells = (x, y, w, h, { cw = 3, ch = 3, gx = 2, gy = 3, share = 0.5, tint = c1 } = {}) => {
    const cols = Math.max(1, Math.floor((w + gx) / (cw + gx)));
    const rows = Math.max(0, Math.floor((h + gy) / (ch + gy)));
    const ox = x + Math.floor((w - (cols * (cw + gx) - gx)) / 2);
    for (let r = 0; r < rows; r += 1) {
      const awake = share * (0.55 + (hash8(r, salt, 61 + x) / 255) * 0.9);
      for (let c = 0; c < cols; c += 1) {
        const px = ox + c * (cw + gx);
        const py = y + r * (ch + gy);
        light(g, spec, awake, [px, py, cw, ch], (on) => {
          const n = hash8(c, r, salt + 12);
          const color = n < 176 ? "#ffd27a" : n < 214 ? mix(tint, "#ffffff", 0.3) : n < 236 ? "#fff0c0" : "#a8e4f0";
          g.rect(px, py, cw, ch, on ? color : glassOff);
          if (on && ch > 2) { g.rect(px, py + ch - 1, cw, 1, mix(color, "#b0502f", 0.4)); if (n % 7 === 0) g.rect(px + 1, py + 1, 1, ch - 1, "#4a3a3a"); }
          else if (!on) g.px(px, py, clocked ? "#55619a" : "#34305e");
        });
      }
    }
  };
  // floors of glass: long strips of light, broken where nobody works
  st.ribbons = (x, y, w, h, step = 6) => {
    for (let j = 0, r = 0; j + 3 <= h; j += step, r += 1) {
      g.rect(x, y + j, w, 3, "#191533");
      for (let i = 0; i < w;) {
        const n = hash8(i, r, salt + 14);
        const len = Math.min(w - i, 4 + (n % 11));
        if (n > 96) { const color = n > 226 ? mix(c2, "#ffffff", 0.25) : n > 200 ? "#a8e4f0" : "#ffd27a"; shine(g, "window", [x + i, y + j, len, 3], (on) => { g.rect(x + i, y + j, len, 2, on ? color : "#3a4478"); g.rect(x + i, y + j + 2, len, 1, on ? mix(color, "#7a3a4a", 0.5) : glassOff); }, 1 + hash8(i, r, salt + 15)); }
        i += len + 1;
      }
    }
  };
  // a curtain of dark glass with the town in it
  st.glass = (x, y, w, h, tint = "#2f8a94") => {
    for (let j = 0; j < h; j += 1) {
      const base = mix("#16243f", tint, 0.12 + 0.42 * (1 - j / h));
      g.rect(x, y + j, w, 1, base);
    }
    for (let k = 0; k < 3; k += 1) { // the neighbours, mirrored
      const bx = x + ((hash8(k, salt, 71) * (w - 6)) >> 8);
      const bw = 5 + (hash8(k, salt, 72) & 7);
      const by = y + Math.round(h * (0.3 + hash8(k, salt, 73) / 640));
      g.rect(bx, by, Math.min(bw, x + w - bx), y + h - by, withAlpha("#0f1430", 0.5));
    }
    for (let k = -h; k < w; k += 13) for (let j = 0; j < h; j += 1) { const i = k + Math.floor(j * 0.6); if (i >= 0 && i < w - 1) g.px(x + i, y + j, withAlpha("#bff4f0", 0.16)); }
    for (let j = 5; j < h; j += 6) g.rect(x, y + j, w, 1, "#1a2342");
    for (let i = 5; i < w; i += 6) g.rect(x + i, y, 1, h, "#22305a");
    for (let j = 0; j + 5 < h; j += 6) for (let i = 0; i + 5 <= w; i += 6) if (hash8(i, j, salt + 16) > 200) shine(g, "window", [x + i, y + j, 5, 5], (on) => { if (on) g.rect(x + i, y + j, 5, 5, hash8(i, j, 3) & 1 ? "#ffd27a" : "#e0f4d0"); }, 1 + hash8(i, j, salt + 17));
  };
  // homes: every cell somebody's window, with what they put outside it
  st.homes = (x, y, w, h, { cw = 12, ch = 11, busy = 1 } = {}) => {
    const cols = Math.max(1, Math.floor(w / cw));
    const rows = Math.max(1, Math.floor(h / ch));
    const sx = w / cols;
    const sy = h / rows;
    for (let r = rows - 1; r >= 0; r -= 1) for (let c = 0; c < cols; c += 1) {
      const px = Math.round(x + sx * c + (sx - 7) / 2);
      const py = Math.round(y + sy * r + 2);
      const n = hash8(c, r, salt + 21);
      const m = hash8(c, r, salt + 22);
      light(g, spec, 0.62, [px - 1, py - 1, 9, 7], (on) => {
        const color = m < 170 ? "#ffd27a" : m < 205 ? "#ff9ac6" : m < 235 ? "#8fe8e0" : "#fff0c0";
        pane(g, px, py, 7, 5, { frame: "#1c1832", lit: on, glass: color, dark: paneOff, bars: (n & 3) === 0 });
        if (on && (n & 12) === 4) { g.rect(px + 2, py + 2, 2, 3, "#3a2a3a"); g.px(px + 2, py + 1, "#3a2a3a"); } // somebody at home
        if (on && (n & 12) === 8) g.rect(px, py, 2, 5, mix(color, "#8a3a5a", 0.5));
      });
      const what = Math.floor((n / 256) * 12 * (2 - busy));
      if (what < 3) { // a balcony: a rail, washing or plants
        g.part((l) => { l.rect(px - 1, py + 6, 9, 2, wall[2]); });
        for (let i = 0; i < 9; i += 2) g.rect(px - 1 + i, py + 3, 1, 3, HULL);
        g.rect(px - 1, py + 3, 9, 1, HULL);
        if (what === 0) for (let i = 0; i < 3; i += 1) g.rect(px + i * 3 - 1, py + 4, 2, 3 + (hash8(i, n, 3) & 1), ["#d8d4f0", c1, "#6f8fd0", "#e8c07a"][(m + i) & 3]);
        else if (what === 1) for (let i = 0; i < 9; i += 1) if (hash8(i, n, 5) > 90) g.rect(px - 1 + i, py + 4 - (hash8(i, n, 6) & 1), 1, 2 + (hash8(i, n, 7) & 1), i % 3 ? "#3f9a6a" : "#7fd08a");
      } else if (what < 6) { // a machine that hums, and what it drips
        const ax = px + (m & 1 ? 4 : -1);
        g.part((l) => { l.rect(ax, py + 6, 6, 4, "#8f8ab4"); l.rect(ax + 1, py + 7, 3, 2, "#4a4668"); });
        g.px(ax + 5, py + 7, "#c8c4e0");
        if (m & 2) g.rect(ax + 1, py + 11, 1, Math.min(6, y + h - py - 11), mix(wall[0], "#0c0a1a", 0.4));
      } else if (what === 6) g.part((l) => { ball(l, px + 9, py + 4, 2.6, 2.6, ramp("#a9a5c9")); });
      else if (what === 7) g.rect(px - 1, py + 6, 9, 1, m & 1 ? c1 : c2); // a strip of light on the sill
    }
  };
  st.pipe = (x, y0, y1, color = "#6a648c") => {
    g.rect(x - 1, y0, 4, y1 - y0, OUTLINE);
    g.rect(x, y0, 2, y1 - y0, color);
    g.rect(x, y0, 1, y1 - y0, mix(color, "#ffffff", 0.3));
    for (let y = y0 + 4 + (x % 5); y < y1 - 2; y += 13) { g.rect(x - 1, y, 4, 2, mix(color, "#ffffff", 0.18)); g.rect(x - 1, y + 2, 4, 1, OUTLINE); }
  };
  st.cable = (x0, y0, x1, y1, sag = 5) => {
    const n = Math.abs(x1 - x0);
    for (let i = 0; i <= n; i += 1) { const u = i / n; g.px(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag), "#0f0c1e"); }
  };
  st.escape = (x, y0, y1, w = 13, step = 13) => { // iron stairs down the front
    const iron = "#77729c";
    for (let y = y1 - step, k = 0; y > y0; y -= step, k += 1) {
      g.rect(x, y + 1, w, 1, OUTLINE);
      g.rect(x, y, w, 1, iron);
      g.rect(x, y - 4, w, 1, iron);
      for (let i = 0; i < w; i += 3) g.rect(x + i, y - 3, 1, 3, mix(iron, wall[0], 0.4));
      const [a, z] = k & 1 ? [x + w - 2, x + 1] : [x + 1, x + w - 2];
      stroke(g, a, y + 1, z, Math.min(y1 - 1, y + step - 1), iron);
    }
  };
  // a lift in a shaft of glass: its light goes from floor to floor
  st.lift = (x, y0, y1) => {
    g.rect(x - 1, y0, 7, y1 - y0, OUTLINE);
    g.rect(x, y0, 5, y1 - y0, "#1d2347");
    g.rect(x, y0, 1, y1 - y0, "#4a5a94");
    for (let y = y0 + 6; y < y1; y += 8) g.rect(x, y, 5, 1, "#2f3a6a");
    const room = Math.min(76, y1 - y0 - 10);
    const from = y1 - 7 - room;
    g.flip(x - 1, from - 2, 7, room + 9, 8, (k) => {
      const at = Math.round(from + (room * Math.abs(4 - ((k + (salt & 7)) & 7))) / 4);
      if (power) g.rect(x, at - 1, 5, 7, withAlpha("#ffe9a8", 0.35));
      g.rect(x + 1, at, 3, 5, gleam("#fff6d0", "#a8a4b8"));
      g.rect(x + 1, at + 4, 3, 1, gleam("#ffc04a", "#7a7488"));
    });
    mark(g, "always", [x, y0, 5, y1 - y0]);
  };
  st.halo = (cx, cy, r, color, amount = 0.1) => halo(g, cx, cy, r, color, amount);
  // an upright sign
  st.upright = (x, y, tall, color, { size = 5, script = st.script } = {}) => {
    const hh = Math.min(tall, ground - 15 - y); // people walk under it
    if (hh < size + 4) return;
    const w = size + 4;
    const off = tired();
    st.halo(x + w / 2, y + hh / 2, hh * 0.55, color, 0.09);
    g.flip(x - 1, y - 1, w + 2, hh + 2, off < 0 ? 1 : 8, (k) => {
      const on = !power || k !== off;
      g.part((l) => l.rect(x, y, w, hh, INKY));
      const line = on ? color : mix(color, INKY, 0.6);
      g.rect(x, y, w, 1, line); g.rect(x, y + hh - 1, w, 1, line); g.rect(x, y, 1, hh, line); g.rect(x + w - 1, y, 1, hh, line);
      const n = Math.max(1, Math.floor((hh - 3) / (size + 2)));
      const pad = Math.floor((hh - n * (size + 2) + 1) / 2);
      for (let i = 0; i < n; i += 1) glyph(g, x + 2, y + pad + i * (size + 2), size, salt + i * 7, script, on ? bright(color, 0.72) : mix(color, INKY, 0.4));
    });
  };
  // a board with a word on it, or with signs
  st.board = (x, y, w, h, word, color, { big = false } = {}) => {
    const off = tired();
    st.halo(x + w / 2, y + h / 2, w * 0.55, color, 0.09);
    g.flip(x - 1, y - 1, w + 2, h + 2, off < 0 ? 1 : 8, (k) => {
      const on = !power || k !== off;
      g.part((l) => l.rect(x, y, w, h, INKY));
      const line = on ? color : mix(color, INKY, 0.6);
      g.rect(x, y, w, 1, line); g.rect(x, y + h - 1, w, 1, line); g.rect(x, y, 1, h, line); g.rect(x + w - 1, y, 1, h, line);
      const ink = on ? bright(color, 0.55) : mix(color, INKY, 0.4);
      if (word && big) text(g, word, Math.round(x + w / 2 - textWidth(word) / 2), y + ((h - 7) >> 1), ink);
      else if (word) signText(g, word, x + w / 2, y + ((h - 5) >> 1), ink, w - 4);
      else for (let i = 0; i * 7 + 8 < w; i += 1) glyph(g, x + 3 + i * 7 + ((w - 5) % 7 >> 1), y + ((h - 5) >> 1), 5, salt + i * 11 + y, st.script, ink);
    });
  };
  // a word that fits its board whole
  const said = new Set();
  st.word = (w, list = SHOP_SIGNS.neon) => {
    const fits = list.filter((one) => textWidth(one, "3x5") <= w - 5 && !said.has(one));
    const one = fits.length ? spec.pick(fits) : null;
    said.add(one);
    return one;
  };
  // a drawing in tubes of light
  st.icon = (cx, cy, r, color, what = spec.int(0, 6)) => {
    const off = tired();
    st.halo(cx, cy, r * 1.5, color, 0.12);
    g.flip(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4, off < 0 ? 1 : 8, (k) => {
      const c = power && k === off ? mix(color, INKY, 0.6) : bright(color, 0.3);
      const p = (pts, close = true) => { for (let i = 0; i < pts.length - (close ? 0 : 1); i += 1) { const [ax, ay] = pts[i]; const [bx, by] = pts[(i + 1) % pts.length]; stroke(g, cx + ax * r, cy + ay * r, cx + bx * r, cy + by * r, c); } };
      if (what === 0) { p([[-0.9, -0.1], [-0.9, -0.95], [-0.4, -0.5], [0.4, -0.5], [0.9, -0.95], [0.9, -0.1], [0.5, 0.75], [-0.5, 0.75]]); g.rect(cx - r * 0.45, cy, 1, 2, c); g.rect(cx + r * 0.4, cy, 1, 2, c); g.rect(cx - 1, cy + r * 0.35, 2, 1, c); } // a cat
      else if (what === 1) { p([[-0.95, 0], [0.95, 0], [0.55, 0.8], [-0.55, 0.8]]); p([[0.1, -0.1], [0.8, -0.95]], false); p([[0.35, -0.1], [0.98, -0.8]], false); p([[-0.5, -0.25], [-0.3, -0.5], [-0.5, -0.75]], false); } // a bowl
      else if (what === 2) { ring(g, cx, cy, r * 0.62, r * 0.62, c, 1.2); p([[-1, 0.4], [1, -0.4]], false); } // a planet
      else if (what === 3) p([[0, 0.9], [-0.9, -0.1], [-0.8, -0.65], [-0.35, -0.8], [0, -0.4], [0.35, -0.8], [0.8, -0.65], [0.9, -0.1]]); // a heart
      else if (what === 4) { p([[-0.95, 0], [-0.3, -0.55], [0.4, -0.2], [0.95, -0.6], [0.95, 0.6], [0.4, 0.2], [-0.3, 0.55]]); g.rect(cx - r * 0.5, cy - 1, 1, 1, c); } // a fish
      else if (what === 5) { p([[-0.8, -0.8], [0.8, -0.8], [0, 0.15]]); p([[0, 0.15], [0, 0.9]], false); p([[-0.45, 0.9], [0.45, 0.9]], false); } // a glass
      else p([[0.15, -1], [-0.6, 0.15], [0, 0.15], [-0.15, 1], [0.6, -0.2], [0, -0.2]]); // lightning
    });
  };
  // a screen: two pictures that take turns, each moving a little
  st.screen = (x, y, w, h, { first = spec.int(0, SCENES.length - 1), rim = c2 } = {}) => {
    const other = (first + 1 + spec.int(0, SCENES.length - 2)) % SCENES.length;
    mark(g, "screen", [x - 1, y - 1, w + 2, h + 2]);
    st.halo(x + w / 2, y + h / 2, Math.max(w, h) * 0.62, c1, 0.08);
    g.part((l) => l.rect(x - 2, y - 2, w + 4, h + 4, "#201b3c"));
    g.rect(x - 1, y - 1, w + 2, h + 2, mix(rim, "#201b3c", 0.35));
    g.flip(x, y, w, h, 8, (k) => {
      const view = { w, h, px: (i, j, c) => { i = Math.floor(i); j = Math.floor(j); if (i >= 0 && j >= 0 && i < w && j < h) g.px(x + i, y + j, c); }, rect: (i, j, rw, rh, c) => { const l = Math.max(0, Math.floor(i)); const t = Math.max(0, Math.floor(j)); const r = Math.min(w, Math.floor(i) + Math.floor(rw)); const e = Math.min(h, Math.floor(j) + Math.floor(rh)); if (r > l && e > t) g.rect(x + l, y + t, r - l, e - t, c); } };
      if (!power) { view.rect(0, 0, w, h, "#1d1a38"); for (let i = -h; i < w; i += 9) for (let j = 0; j < h; j += 1) view.px(i + j, j, "#292650"); return; } // asleep: dark glass
      const flip = k > 3;
      SCENES[flip ? other : first](view, w, h, flip ? [c2, c1] : [c1, c2], k & 3, salt);
      for (let j = 2; j < h; j += 3) g.rect(x, y + j, w, 1, withAlpha("#0c0a1a", 0.2));
    });
  };
  st.hologram = (cx, cy, r, color, what = spec.int(0, 3)) => {
    st.halo(cx, cy, r * 1.3, color, 0.1);
    if (power) g.flip(cx - r - 1, cy - r - 1, r * 2 + 3, r * 2 + 3, 4, (k) => {
      for (let y = Math.max(0, Math.round(cy - r)); y < cy + r; y += 1) for (let x = Math.max(0, Math.round(cx - r)); x < cx + r; x += 1) {
        const dx = (x + 0.5 - cx) / r;
        const dy = (y + 0.5 - cy) / r;
        const turn = [0.95, 0.6, 0.15, 0.6][k];
        let hit;
        if (what === 0) hit = Math.abs(Math.hypot(dx / Math.max(0.12, turn), dy) - 0.8) < 0.16; // a ring that turns
        else if (what === 1) { const u = dx * 0.95 + (k - 1.5) * 0.04; hit = Math.abs(dy) < 0.5 * Math.max(0, 0.8 - Math.abs(u + 0.1)) || (u > 0.5 && Math.abs(dy) < (u - 0.45) * 1.1); } // a fish
        else if (what === 2) hit = Math.abs(dx) / Math.max(0.2, turn) + Math.abs(dy) < 0.85; // a stone
        else hit = Math.hypot(dx, dy) < 0.52 || (Math.abs(dy - dx * 0.35) < 0.09 && Math.abs(dx) < 0.95); // a planet
        if (hit && (y + k) % 3) g.px(x, y, withAlpha((y + k) & 1 ? color : mix(color, "#ffffff", 0.45), 0.78));
      }
    });
  };
  st.beacon = (x, y, color = "#ff4a5a", phase = 0) => { mark(g, "always", [x - 1, y - 1, 3, 3]); g.flip(x - 1, y - 1, 3, 3, 8, (k) => { const on = power && ((k + phase) & 7) < 3; g.rect(x, y, 1, 1, on ? mix(color, "#ffffff", 0.3) : mix(color, "#1a1733", 0.6)); if (on) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.px(x + dx, y + dy, withAlpha(color, 0.45)); }); };
  st.mast = (x, y, tall) => {
    g.rect(x, y - tall, 1, tall, HULL);
    for (let j = 3, k = 0; j < tall - 2; j += 4, k += 1) g.rect(x - 1 - (k & 1), y - tall + j, 3 + (k & 1) * 2, 1, HULL);
    if (y - tall > 1) st.beacon(x, y - tall - 1, "#ff4a5a", x & 7);
  };
  // what stands on a roof `d` deep, its near edge at y + d
  st.roofStuff = (x, y, w, d, most = 4) => {
    const n = Math.min(most, Math.max(1, Math.round(w / 15)));
    for (let i = 0; i < n; i += 1) {
      const px = Math.round(x + 2 + ((i + 0.15 + spec.next() * 0.35) / n) * (w - 12));
      const e = y + d - 1;
      const what = spec.int(0, 7);
      if (what === 0) g.part((l) => { block(l, px, e - 10, 10, 9, 3, st.steel); l.rect(px + 2, e - 5, 6, 1, "#2a2546"); l.rect(px + 2, e - 3, 6, 1, "#2a2546"); });
      else if (what === 1) g.part((l) => { l.rect(px + 1, e - 3, 1, 3, HULL); l.rect(px + 7, e - 3, 1, 3, HULL); tube(l, px, e - 12, 9, 9, ramp("#6a5a50")); ball(l, px + 4.5, e - 12, 4.5, 2, ramp("#7a6a60")); });
      else if (what === 2 && e > 16) st.mast(px + 3, e, 13);
      else if (what === 3) g.part((l) => { ball(l, px + 5, e - 7, 4.5, 4, ramp("#a9a5c9")); l.rect(px + 4, e - 4, 2, 3, "#5f5a80"); });
      else if (what === 4 || what === 5) { // a garden above the smoke
        g.part((l) => { l.rect(px - 1, e - 4, 13, 3, "#4a4470"); for (let k = 0; k < 4; k += 1) ball(l, px + 1 + k * 3, e - 6 - (k & 1) * 2, 2.6, 2.8, ramp(["#2f8a6a", "#4fae7a", "#2a7a72"][(k + i) % 3]), 0.8, k + i); });
        g.px(px + 3, e - 8, c1); g.px(px + 8, e - 6, "#ffd27a");
      }
      else if (what === 6) { g.part((l) => { l.rect(px, e - 9, 9, 8, wall[2]); l.rect(px, e - 9, 9, 2, st.top); }); g.rect(px + 2, e - 6, 4, 5, gleam("#ffd27a", "#3a4478")); g.rect(px + 2, e - 7, 4, 1, c2); }
      else g.part((l) => { for (const k of [0, 5]) { l.rect(px + k, e - 6, 4, 5, st.steel[1]); l.rect(px + k, e - 6, 4, 1, st.steel[2]); l.rect(px + k + 1, e - 5, 2, 1, "#2a2546"); } });
    }
  };
  // a place to land, lights round its rim
  st.pad = (cx, cy, rx, ry, ship = spec.chance(0.45)) => {
    g.part((l) => { drum(l, cx, cy, rx, ry, 4, st.steel, "#3a3560"); });
    ring(g, cx, cy, rx - 3, ry - 1.4, c2, 1);
    if (ship) g.part((l) => { ball(l, cx, cy - 3, rx * 0.46, 3.6, ["#6a3a5a", "#b8558a", "#ff9ac6"]); ball(l, cx - 2, cy - 5, rx * 0.2, 2, ["#3d7bb0", "#8fe3ff", "#e8fbff"]); l.rect(Math.round(cx - rx * 0.5), cy - 2, Math.round(rx), 1, "#2a2546"); });
    else { g.rect(cx - 2, cy - 2, 1, 4, "#ffffff"); g.rect(cx + 2, cy - 2, 1, 4, "#ffffff"); g.rect(cx - 1, cy, 3, 1, "#ffffff"); }
    for (const [k, u] of [[0, -0.92], [3, 0], [5, 0.92]]) st.beacon(Math.round(cx + u * (rx - 1)), Math.round(cy + ry * Math.sqrt(1 - u * u) + 1), k === 3 ? "#ffc04a" : c1, k);
  };
  // the ground floor: one small world beside the other, the door among them
  st.street = (x, w, tall, door, { kinds = ["bar", "shutter", "glass", "vend", "arcade", "glass"], sign = true } = {}) => {
    const y = ground - tall;
    g.rect(x + 1, y, w - 2, tall, INKY);
    const spans = door ? [[x + 1, door.x - 2], [door.x + door.w + 2, x + w - 2]] : [[x + 1, x + w - 2]];
    let k = 0;
    for (const [from, to] of spans) {
      const n = Math.max(1, Math.round((to - from) / 19));
      for (let i = 0; i < n && to - from > 5; i += 1) {
        const a = Math.round(from + ((to - from) * i) / n);
        const z = Math.round(from + ((to - from) * (i + 1)) / n) - 1;
        stall(a, y, z - a, tall, kinds[(hash8(k, salt, 81) + k * 3) % kinds.length], k);
        k += 1;
      }
    }
    if (door) {
      const frame = mix(c2, INKY, 0.3);
      g.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, "#2a2546");
      g.rect(door.x, door.y, door.w, door.h, mix("#2a2546", c2, 0.18));
      mark(g, "lamp", [door.x + 1, door.y + 2, door.w - 2, door.h - 3]);
      const leaf = gleam(mix("#ffe0b0", c2, 0.25), "#4a5080");
      g.rect(door.x + 1, door.y + 2, door.w - 2, door.h - 3, leaf);
      g.rect(door.x + 1, door.y + 2, door.w - 2, 2, gleam("#fff6dc", "#7a84b0"));
      g.rect(door.x + (door.w >> 1), door.y + 1, 1, door.h - 1, "#2a2546");
      g.rect(door.x + 1, door.y + door.h - 5, door.w - 2, 1, mix(leaf, "#2a2546", 0.5));
      for (const px of [door.x - 2, door.x + door.w + 1]) g.rect(px, door.y - 1, 1, door.h + 1, frame);
      if (sign) { g.part((l) => { l.rect(door.x - 3, door.y - 5, door.w + 6, 3, wall[2]); l.rect(door.x - 3, door.y - 3, door.w + 6, 1, mix(c2, "#ffffff", 0.3)); }); }
      g.rect(door.x - 2, ground - 1, door.w + 4, 1, HULL);
    }
  };
  function stall(x, y, w, tall, kind, k) {
    const warm = gleam(["#ffc860", "#ff9ac6", "#8fe8e0", "#ffe0a0"][hash8(k, salt, 82) & 3], "#565c8c");
    mark(g, "shop", [x, y, w, tall]);
    const dark = mix(warm, "#1c1236", 0.66);
    const b1 = ground - 1;
    if (w < 6) { g.rect(x, y + 3, w, tall - 4, wall[0]); return; }
    if (kind === "bar" && w > 10) { // noodles: a counter under split curtains, stools, steam
      g.rect(x, y + 2, w, tall - 3, "#5a2f3a");
      g.rect(x, y + 3, w, tall - 9, gleam("#ffb54d", "#4f3a50"));
      g.rect(x, y + 6, w, 1, "#c8743a");
      for (let i = 2; i < w - 2; i += 4) { g.rect(x + i, y + 4, 2, 2, i & 4 ? "#8a3a2a" : gleam("#fff0c0", "#8a7a88")); }
      for (let i = 0; i < w; i += 1) if (i % 5 !== 4) g.rect(x + i, y + 1, 1, 4 + (i % 5 === 1 || i % 5 === 2 ? 1 : 0), cloth(c1));
      for (let i = 2; i < w - 2; i += 5) g.rect(x + i - 1, y + 2, 2, 1, "#ffffff");
      g.rect(x, b1 - 6, w, 2, "#c8804a"); g.rect(x, b1 - 4, w, 3, "#6a3a30");
      for (let i = 2; i < w - 2; i += 5) { g.rect(x + i, b1 - 4, 3, 1, "#ff6a5a"); g.rect(x + i + 1, b1 - 3, 1, 3, "#8b87b0"); }
      const sx = x + (w >> 1);
      if (power) g.flip(sx - 3, y + 2, 8, 9, 4, (q) => { for (let j = 0; j < 7; j += 1) g.px(sx + Math.round(Math.sin((j + q * 1.6) * 0.9) * 1.6), y + 9 - j, withAlpha("#ffffff", 0.6 - j * 0.07)); });
    } else if (kind === "shutter") { // half down: somebody is still at work behind it
      const open = 5 + (hash8(k, salt, 83) % 5);
      g.rect(x, y + 2, w, tall - 3, "#5a5478");
      for (let j = 2; j < tall - 2; j += 2) g.rect(x, y + j + 1, w, 1, "#443f62");
      g.rect(x, b1 - open, w, open, warm); g.rect(x, b1 - open, w, 1, gleam("#ffffff", "#8a90b8"));
      g.rect(x + 2, b1 - open + 2, 3, open - 2, dark); if (w > 11) g.rect(x + w - 5, b1 - open + 1, 2, open - 1, dark);
      if (w > 9 && tall - open > 8) glyph(g, x + 2 + (salt & 1), y + 4, 5, salt + k, 1, mix(c2, "#5a5478", 0.25)); // a name sprayed on it
    } else if (kind === "vend") {
      for (let i = 0; i + 7 <= w; i += 8) {
        const c = [c1, "#5f8fe0", c2][(i / 8 + k) % 3 | 0];
        g.rect(x + i, b1 - 14, 7, 14, mix(c, INKY, 0.35));
        g.rect(x + i + 1, b1 - 13, 5, 7, gleam("#dff6ff", "#7a88b0"));
        for (let j = 0; j < 3; j += 1) for (let q = 0; q < 2; q += 1) g.rect(x + i + 1 + q * 3, b1 - 12 + j * 2, 2, 1, [c1, "#ffc04a", "#3f9a8a", c2][(i + j + q) & 3]);
        g.rect(x + i + 2, b1 - 4, 3, 1, INKY);
      }
    } else if (kind === "arcade") {
      g.rect(x, y + 2, w, tall - 3, mix(c2, INKY, 0.7));
      for (let i = 1; i + 5 <= w; i += 6) { g.rect(x + i, b1 - 12, 5, 12, "#2a2450"); g.rect(x + i + 1, b1 - 11, 3, 4, (i / 6 + k) & 1 ? c1 : gleam("#ffe07a", "#4a4a72")); g.rect(x + i, b1 - 6, 5, 1, HULL); g.px(x + i + 1, b1 - 7, "#ff5a5a"); }
      for (let i = 0; i < w; i += 2) g.px(x + i, y + 2, i & 2 ? c1 : gleam("#ffe07a", "#7a7488"));
    } else { // a window full of light and things
      g.rect(x, y + 2, w, tall - 4, warm);
      g.rect(x, y + 2, w, 2, mix(warm, "#ffffff", 0.6));
      g.rect(x, b1 - 6, w, 1, mix(warm, "#1c1236", 0.35));
      for (let i = 2; i + 3 < w; i += 5) { const tall1 = 3 + (hash8(i, k, salt) % 4); g.rect(x + i, b1 - 2 - tall1, 2, tall1, i % 3 ? dark : mix(c1, "#1c1236", 0.4)); g.rect(x + i, b1 - 9, 3, 2, mix(warm, "#7a3a5a", 0.55)); }
      g.rect(x + (w >> 1), y + 2, 1, tall - 4, "#2a2546");
    }
    g.rect(x + w, y + 1, 1, tall - 1, wall[0]);
  }
  // cloth or tin over the pavement
  st.canopy = (x, y, w, color = c1) => g.part((l) => { color = cloth(color); for (let i = 0; i < w; i += 1) { l.rect(x + i, y, 1, 4, (i >> 2) & 1 ? mix(color, INKY, 0.25) : mix(color, INKY, 0.55)); l.px(x + i, y, mix(color, "#ffffff", 0.3)); } });
  st.lanterns = (x, y, w) => { for (let i = 4; i < w - 3; i += 9) { g.px(x + i, y, OUTLINE); g.rect(x + i - 1, y + 1, 3, 4, gleam("#ff5a4a", "#a8485a")); g.rect(x + i - 1, y + 2, 1, 2, gleam("#ffb08a", "#c87a80")); g.px(x + i, y + 5, gleam("#ffc04a", "#a08a6a")); } };
  return st;
}

// What the screens show. (s: the screen alone, w, h, two colours, step 0-3, seed)
const SCENES = [
  // a koi in dark water
  (s, w, h, [c1, c2], k) => {
    s.rect(0, 0, w, h, mix(c2, "#0c0a1a", 0.78));
    for (let j = 3; j < h; j += 7) for (let i = (j * 5 + k * 2) % 9; i < w; i += 11) s.rect(i, j, 5, 1, mix(c2, "#0c0a1a", 0.5));
    const r = Math.min(w * 0.4, h * 0.42);
    const cx = w / 2 + (k - 1.5);
    const cy = h / 2;
    for (let y = -r; y < r; y += 1) for (let x = -r * 1.1; x < r * 1.1; x += 1) {
      const u = x / r;
      const v = (y + Math.sin(u * 2.4 + k * 0.8) * r * 0.14) / r;
      const body = Math.abs(v) < 0.4 * Math.sqrt(Math.max(0, 1 - ((u + 0.18) / 0.8) ** 2));
      const tail = u > 0.5 && Math.abs(v) < (u - 0.44) * 0.8;
      const fin = u > -0.35 && u < 0.05 && Math.abs(v) < 0.62 && Math.abs(v) > 0.3;
      if (body) s.px(cx + x, cy + y, Math.sin(u * 7 + 1) + v > 0.5 ? c1 : "#fff0e0"); else if (tail || fin) s.px(cx + x, cy + y, mix(c1, "#ffffff", 0.25));
    }
    s.rect(cx - r * 0.72, cy - 1, 1, 1, "#16121f");
  },
  // a sun going down behind a grid
  (s, w, h, [c1, c2], k) => {
    for (let j = 0; j < h; j += 1) s.rect(0, j, w, 1, mix("#150c30", "#ff4f8a", (j / h) * 0.42));
    const low = Math.round(h * 0.64);
    const r = Math.min(w * 0.36, h * 0.4);
    for (let y = Math.floor(low - r * 1.5); y < low; y += 1) {
      const d = (y - (low - r * 0.6)) / r;
      if (Math.abs(d) > 1) continue;
      if (d > 0.05 && (y - low) % 4 === 0) continue;
      const half = r * Math.sqrt(1 - d * d);
      s.rect(w / 2 - half, y, half * 2, 1, mix("#ffe07a", "#ff4f8a", Math.max(0, Math.min(1, (d + 1) / 1.7))));
    }
    s.rect(0, low, w, h - low, "#170f35");
    for (let i = -6; i <= 6; i += 1) stroke(s, w / 2 + i * 3, low, w / 2 + i * w * 0.24, h, mix(c2, "#170f35", 0.35));
    for (let j = 0; j < 4; j += 1) { const u = ((j + k / 4) / 4) ** 1.8; s.rect(0, low + u * (h - low), w, 1, mix(c2, "#170f35", 0.3)); }
    s.rect(0, low, w, 1, mix(c2, "#ffffff", 0.3));
  },
  // a bowl of noodles
  (s, w, h, [c1, c2], k) => {
    s.rect(0, 0, w, h, mix(c1, "#0c0a1a", 0.72));
    const r = Math.min(w * 0.4, h * 0.36);
    const cx = w / 2;
    const cy = h * 0.58;
    for (let y = 0; y < r; y += 1) { const half = r * Math.sqrt(1 - (y / r) ** 2); s.rect(cx - half, cy + y, half * 2, 1, y > r * 0.2 && y < r * 0.42 ? "#fff0d8" : c1); }
    s.rect(cx - r, cy - 2, r * 2, 2, "#fff0d8");
    for (let i = -r * 0.8; i < r * 0.8; i += 2) s.rect(cx + i, cy - 3 - ((i * 7) & 1), 2, 2, "#ffd27a");
    s.rect(cx - r * 0.4, cy - 5, r * 0.36, 3, "#ffffff"); s.rect(cx - r * 0.3, cy - 5, r * 0.16, 2, "#ffb03a");
    stroke(s, cx + r * 0.2, cy - 3, cx + r * 0.9, cy - r * 1.1, c2); stroke(s, cx + r * 0.4, cy - 3, cx + r * 1.1, cy - r, c2);
    for (const q of [-0.45, 0, 0.4]) for (let j = 0; j < r * 0.9; j += 1) s.px(cx + q * r + Math.sin(j * 0.55 + k * 1.57 + q * 5) * 1.7, cy - 7 - j, withAlpha("#ffffff", 0.7 - (j / r) * 0.6));
  },
  // an eye that follows you
  (s, w, h, [c1, c2], k) => {
    s.rect(0, 0, w, h, "#120d28");
    const rx = w * 0.44;
    const ry = Math.min(h * 0.32, w * 0.3);
    const [cx, cy] = [w / 2, h / 2];
    const look = [-1, 0, 1, 0][k] * rx * 0.16;
    for (let x = -rx; x < rx; x += 1) {
      const lid = ry * (1 - (x / rx) ** 2);
      s.rect(cx + x, cy - lid, 1, lid * 2, "#f0e8ff");
      s.rect(cx + x, cy - lid - 1, 1, 2, c1); s.rect(cx + x, cy + lid, 1, 1, c1);
    }
    const r = ry * 0.86;
    for (let y = -r; y < r; y += 1) { const half = r * Math.sqrt(1 - (y / r) ** 2); s.rect(cx + look - half, cy + y, half * 2, 1, y < 0 ? mix(c2, "#0c3040", 0.35) : c2); }
    for (let y = -r * 0.5; y < r * 0.5; y += 1) { const half = r * 0.5 * Math.sqrt(1 - (y / (r * 0.5)) ** 2); s.rect(cx + look - half, cy + y, half * 2, 1, "#120d28"); }
    s.rect(cx + look - r * 0.4, cy - r * 0.5, 2, 2, "#ffffff");
    for (let i = 2; i < w - 2; i += 3) s.rect(i, h - 3, 2, 1, i < ((k + 1) * w) / 4 ? c1 : "#2f2858");
  },
  // music, as bars
  (s, w, h, [c1, c2], k, seed) => {
    s.rect(0, 0, w, h, mix(c2, "#0c0a1a", 0.84));
    const bar = w > 30 ? 4 : 3;
    for (let i = 1, n = 0; i + bar - 1 <= w; i += bar + 1, n += 1) {
      const up = Math.round((h - 6) * (0.2 + (0.7 * hash8(n, k + 9, seed)) / 255));
      for (let j = 0; j < up; j += 3) s.rect(i, h - 3 - j, bar, 2, mix(c1, c2, j / h));
      s.rect(i, h - 4 - up, bar, 1, "#ffffff");
    }
  },
  // a planet, and a word
  (s, w, h, [c1, c2], k, seed) => {
    s.rect(0, 0, w, h, "#120c2c");
    for (let i = 0; i < (w * h) / 40; i += 1) s.px((hash8(i, seed, 1) * w) >> 8, (hash8(i, seed, 2) * h) >> 8, i % 4 === k ? "#ffffff" : "#5a5090");
    const r = Math.min(w * 0.28, h * 0.26);
    const [cx, cy] = [w / 2, h * 0.42];
    for (let y = -r; y < r; y += 1) for (let x = -r; x < r; x += 1) if (x * x + y * y < r * r) s.px(cx + x, cy + y, (x + y) / r > 0.5 ? mix(c1, "#120c2c", 0.55) : Math.sin(y * 0.9 + 2) > 0.3 ? mix(c1, "#ffffff", 0.3) : c1);
    for (let i = -r * 1.7; i < r * 1.7; i += 0.5) { const y = i * -0.28; if (Math.abs(i) > r * 0.96 || y > 0) s.px(cx + i, cy + y + (Math.abs(i) > r ? 0 : 2), c2); }
    if (w > 22 && h > 22) signText(s, ["ORBIT", "FLY", "NOVA", "LUNA", "AWAY"][seed % 5], w / 2, h - 9, "#ffffff", w - 4);
  },
  // the lucky cat waves
  (s, w, h, [c1, c2], k) => {
    s.rect(0, 0, w, h, mix(c1, "#0c0a1a", 0.6));
    for (let a = 0; a < 12; a += 1) stroke(s, w / 2, h * 0.5, w / 2 + Math.cos((a * Math.PI) / 6 + k * 0.13) * w, h * 0.5 + Math.sin((a * Math.PI) / 6 + k * 0.13) * w, mix(c1, "#0c0a1a", 0.42), 2);
    const r = Math.min(w * 0.3, h * 0.3);
    const [cx, cy] = [w / 2, h * 0.52];
    for (const side of [-1, 1]) for (let j = 0; j < r * 0.8; j += 1) s.rect(cx + side * r * 0.62 - (j * 0.5), cy - r * 1.35 + j, j + 1, 1, "#fff6ec");
    for (let y = -r; y < r * 1.3; y += 1) { const half = y < r * 0.8 ? r * Math.sqrt(Math.max(0, 1 - (y / (r * 1.05)) ** 2)) : r * 0.9; s.rect(cx - half, cy + y, half * 2, 1, "#fff6ec"); }
    s.rect(cx - r * 0.55, cy - 1, r * 0.3, 1, "#2a1c2c"); s.rect(cx + r * 0.25, cy - 1, r * 0.3, 1, "#2a1c2c");
    s.rect(cx - 1, cy + r * 0.25, 2, 1, "#ff5a7a"); s.rect(cx - r * 0.9, cy + r * 0.72, r * 1.8, 2, "#ff4a4a"); s.rect(cx - 1, cy + r * 0.72, 3, 3, "#ffc04a");
    s.rect(cx + r * 0.95, cy - r * [0.9, 0.6, 0.3, 0.6][k], r * 0.4, r * 0.95, "#fff6ec"); s.rect(cx + r * 0.95, cy - r * [0.9, 0.6, 0.3, 0.6][k], r * 0.4, 2, c2);
  },
  // big signs, one after the other
  (s, w, h, [c1, c2], k, seed) => {
    s.rect(0, 0, w, h, mix(c1, "#0c0a1a", k & 1 ? 0.3 : 0.38));
    const size = Math.max(7, Math.min(15, Math.min(w - 4, Math.floor(h / 2) - 3))) | 1;
    const n = Math.max(1, Math.floor((h - 2) / (size + 3)));
    for (let i = 0; i < n; i += 1) for (const [dx, dy, c] of [[1, 1, mix(c1, "#0c0a1a", 0.7)], [0, 0, i === (k >> 1) % n ? "#ffffff" : mix(c2, "#ffffff", 0.45)]]) {
      const [x, y] = [Math.round((w - size) / 2) + dx, Math.round((h - n * (size + 3)) / 2) + i * (size + 3) + 1 + dy];
      glyph(s, x, y, size, seed + i * 5, seed % 3, c);
      glyph(s, x + 1, y, size, seed + i * 5, seed % 3, c);
    }
  },
];

// The light of its foot on the wet street: the lowest rows upside down, drawn out and broken by ripples.
function wetFoot(g, spec) {
  const { w, h, plan: { ground } } = spec;
  const deep = h - 1 - ground;
  for (let j = 0; j < deep; j += 1) for (let x = 2; x < w - 2; x += 1) {
    if (hash8(x >> 1, j, spec.salt) < 40 + j * 22) continue;
    const from = g.data[(ground - 2 - Math.round(j * 2.4)) * w + x];
    if (from >>> 24 !== 255) continue;
    const r = from & 255;
    const gr = (from >>> 8) & 255;
    const bl = (from >>> 16) & 255;
    const lum = r * 0.35 + gr * 0.5 + bl * 0.15;
    if (lum < 70) continue;
    const a = Math.round((0.62 - (j / deep) * 0.42) * 20) / 20;
    g.px(x, ground + 1 + j, withAlpha(hexOf(from), a));
  }
}

function neonTown(g, b, spec) {
  const st = neonStyle(g, b, spec);
  ({ mega: neonMega, tower: neonTower, hall: neonHall, block: neonBlock, farm: neonFarm, hut: neonHut, shop: neonShop }[spec.kind] ?? neonHouse)(g, b, spec, st);
  wetFoot(g, spec);
}

const NEON_WORDS = ["NOVA", "ZEN", "SAKE", "HOTEL", "LUX", "NEXT", "MOTEL", "CASINO", "SPA", "BANK", "DATA", "CLINIC"];

function neonMega(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 }, salt } = spec;
  const dress = (x, y, ww, hh, mode) => {
    if (hh < 5 || ww < 6) return;
    if (mode === "cells") st.cells(x, y, ww, hh, spec.pick([{ cw: 3, ch: 3, gx: 2, gy: 3 }, { cw: 2, ch: 4, gx: 2, gy: 3 }, { cw: 4, ch: 2, gx: 2, gy: 3 }]));
    else if (mode === "ribbons") st.ribbons(x, y, ww, hh);
    else if (mode === "glass") st.glass(x, y, ww, hh, spec.pick(["#2f8a94", "#5a4aa8", "#8a3a7a"]));
    else st.homes(x, y, ww, hh);
  };
  const modes = ["cells", "ribbons", "glass", "homes", "cells"];
  const podium = 46;
  const py = ground - podium;
  // the lowest floors, the same for all of them: shops, a terrace, signs as wide as a street
  const foot = () => {
    st.mass(3, py - 8, w - 6, 10, ground, { seams: 14 });
    st.roofStuff(6, py - 8, w - 12, 9, 4);
    st.tube(3, py + 1, w - 6, 1, c1);
    st.homes(6, py + 4, w - 14, 11, { cw: 12, ch: 11, busy: 0.6 });
    st.street(3, w - 6, 21, door);
    const y = ground - 32;
    let x = 5;
    let k = 0;
    while (x < w - 16) { // boards shoulder to shoulder
      const bw = Math.min(w - 6 - x, spec.int(16, 30));
      st.board(x, y, bw, 9, k % 3 === 1 ? null : st.word(bw), k & 1 ? c2 : c1);
      x += bw + 2;
      k += 1;
    }
    st.canopy(5, ground - 22, Math.max(8, Math.min(door.x - 6, w - 12)), c2);
  };
  if (look === "twin") {
    // two towers, bridges between them, a lift on the outside
    const lw = Math.round(w * (0.36 + spec.next() * 0.06));
    const rw = Math.round(w * 0.38);
    const ly = 18;
    const ry = Math.round(h * 0.2) + 12;
    const rx = w - 5 - rw;
    const flip = spec.chance(0.5);
    const [ax, aw, ay, bx, bw, by] = flip ? [rx, rw, ly, 5, lw, ry] : [5, lw, ly, rx, rw, ry];
    st.mast(Math.round(ax + aw * 0.3), ay + 4, 17);
    st.mast(Math.round(ax + aw * 0.7), ay + 4, 11);
    st.mass(ax, ay, aw, 9, py + 6, { seams: 0 });
    st.mass(bx, by, bw, 9, py + 6, { tone: ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18) });
    st.roofStuff(ax, ay, aw, 8, 2);
    st.pad(Math.round(bx + bw / 2), by + 2, Math.round(bw / 2) + 2, 5);
    st.tube(ax, ay + 8, aw, 1, c1);
    const cut = Math.round((py - ay) * 0.42);
    dress(ax + 3, ay + 13, aw - 7, cut - 14, "cells");
    dress(ax + 3, ay + cut + 4, aw - 7, py - ay - cut - 8, spec.pick(["glass", "homes", "ribbons"]));
    st.tube(ax, ay + cut, aw, 1, c2);
    const sh = Math.min(62, py - by - 34);
    if (bw > 26) st.screen(bx + 5, by + 16, bw - 11, sh);
    dress(bx + 3, by + 22 + sh, bw - 7, py - by - sh - 26, spec.pick(["cells", "ribbons"]));
    // the bridges
    const gapL = Math.min(ax, bx) + (flip ? bw : aw);
    const gapR = Math.max(ax, bx);
    if (gapR - gapL > 3) for (const y of [by + 24, Math.round((by + py) / 2) + 10]) {
      g.part((l) => { l.rect(gapL - 1, y, gapR - gapL + 2, 9, st.wall[1]); l.rect(gapL - 1, y, gapR - gapL + 2, 2, st.top); });
      g.rect(gapL, y + 4, gapR - gapL, 3, gleam("#ffd27a", "#3a4478"));
      for (let i = gapL + 2; i < gapR; i += 4) g.rect(i, y + 4, 1, 3, INKY);
    }
    if (gapR - gapL > 9) st.hologram(Math.round((gapL + gapR) / 2), by + 6, Math.min(12, (gapR - gapL) / 2 + 3), c2);
    st.lift(flip ? ax + aw - 7 : ax + 1, ay + 14, py + 2);
    st.upright(flip ? ax - 3 : ax + aw - 7, ay + 16, Math.min(58, cut + 14), c1, { size: 7 });
    foot();
    return;
  }
  if (look === "arc") {
    // a hill of a house: its sides lean in, gardens on every step, a slit of light up the middle
    const top = 26;
    const half0 = w * 0.2;
    const half1 = w / 2 - 4;
    const cx = Math.round(w / 2);
    const rows = 9;
    const rh = (py - top) / rows;
    const tone = st.wall;
    st.mast(cx - 9, top + 2, 20);
    st.mast(cx + 11, top + 2, 13);
    st.hologram(cx, top - 12, 11, c1, 0);
    for (let r = 0; r < rows; r += 1) {
      const half = Math.round(half0 + (half1 - half0) * ((r + 1) / rows) ** 0.8);
      const y = Math.round(top + r * rh);
      const e = Math.round(top + (r + 1) * rh) + 6;
      st.mass(cx - half, y, half * 2, 6, e, { glowFoot: false });
      for (let i = cx - half + 3; i < cx + half - 4; i += 5) if (hash8(i, r, salt) > 110 && Math.abs(i - cx) > 10) { g.part((l) => ball(l, i + 2, y + 3, 2.6, 2.4, ramp(hash8(i, r, 2) & 1 ? "#2f8a6a" : "#4fae7a"), 0.8, i)); }
      st.cells(cx - half + 4, y + 9, half * 2 - 9, e - y - 14, { cw: 3, ch: 2, gx: 2, gy: 2, share: 0.55 });
      if (r % 3 === 2) st.tube(cx - half, y + 6, half * 2, 1, r & 1 ? c1 : c2);
    }
    g.part((l) => { l.rect(cx - 7, top + 8, 14, py - top - 2, tone[0]); l.rect(cx - 5, top + 10, 10, py - top - 4, INKY); });
    for (let y = top + 11; y < py + 4; y += 1) g.rect(cx - 4, y, 8, 1, mix(c2, INKY, 0.55 + 0.35 * Math.sin(y * 0.16)));
    st.lift(cx - 2, top + 12, py + 4);
    st.pad(cx + (salt & 1 ? 1 : -1) * Math.min(half1 - 14, Math.round(half1 * 0.62)), Math.round(top + rh * 5.4), 15, 5);
    const sw = Math.round(half1 * 0.62);
    st.screen(salt & 1 ? cx - half1 + 9 : cx + half1 - 8 - sw, Math.round(top + rh * 6.4), sw, Math.round(rh * 2.1));
    foot();
    return;
  }
  if (look === "hive") {
    // a wall of homes, grown for a hundred years, with a sign on top you can see from the hills
    const top = 34;
    st.board(Math.round(w * 0.16), 8, Math.round(w * 0.68), 17, spec.pick(NEON_WORDS), c1, { big: true });
    for (const u of [0.24, 0.5, 0.76]) g.rect(Math.round(w * u), 25, 2, 14, HULL);
    const parts = [[3, top + 8, Math.round(w * 0.36)], [3 + Math.round(w * 0.36), top, Math.round(w * 0.3)], [3 + Math.round(w * 0.66), top + 14, w - 6 - Math.round(w * 0.66)]];
    for (const [i, [x, y, ww]] of parts.entries()) {
      const tone = i === 1 ? st.wall : ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18);
      st.mass(x, y, ww, 9, py + 8, { tone });
      st.roofStuff(x, y, ww, 8, 2);
      st.homes(x + 1, y + 13, ww - 4, py - y - 14, { cw: 11, ch: 11 });
    }
    st.pipe(3 + Math.round(w * 0.36) + 1, top + 18, py + 2);
    st.pipe(w - 9, top + 26, py + 2, "#8a5a6a");
    st.escape(7, top + 40, py - 2, 15, 22);
    st.upright(3 + Math.round(w * 0.66) - 5, top + 22, 52, c2, { size: 7 });
    st.upright(Math.round(w * 0.36) - 7, top + 78, 38, c1);
    st.screen(Math.round(w * 0.66) + 11, top + 34, w - 24 - Math.round(w * 0.66), 34);
    st.icon(Math.round(w * 0.2), top + 34, 9, c2);
    st.cable(6, top + 30, Math.round(w * 0.5), top + 46, 9);
    st.cable(Math.round(w * 0.4), top + 96, w - 8, top + 88, 8);
    foot();
    return;
  }
  // stacked, each block a little narrower and dressed differently, a pad for flying cars on a step
  const tiers = 3;
  const top = 24;
  const blocks = [];
  let cut = spec.int(26, 32);
  let y = top;
  const side = spec.chance(0.5) ? 1 : -1;
  for (let i = 0; i < tiers; i += 1) {
    const bottom = i === tiers - 1 ? py + 6 : Math.round(top + (py - top) * [0.24, 0.56][i]);
    const shift = side * Math.round(cut * 0.28);
    blocks.push({ x: 3 + (cut >> 1) + shift, y, w: w - 6 - cut, bottom });
    y = bottom - 9;
    cut = Math.round(cut * 0.42);
  }
  const crown = blocks[0];
  st.mast(Math.round(crown.x + crown.w * 0.28), top + 3, 20);
  st.mast(Math.round(crown.x + crown.w * 0.74), top + 3, 12);
  const modeFrom = spec.int(0, 4);
  blocks.forEach((bl, i) => {
    st.mass(bl.x, bl.y, bl.w, 9, bl.bottom, { seams: i === 1 ? 12 : 0 });
    if (i === 0) st.roofStuff(bl.x, bl.y, bl.w, 8, 2);
    st.tube(bl.x, bl.y + 9, bl.w, 1, i & 1 ? c2 : c1);
    dress(bl.x + 4, bl.y + 14, bl.w - 9, bl.bottom - bl.y - 25 + (i === 2 ? 8 : 0), modes[(modeFrom + i) % 5]);
  });
  const [, mid, low] = blocks;
  // the screen down the front, as high as five floors
  const sw = Math.round(low.w * 0.42);
  const sx = side > 0 ? low.x + 7 : low.x + low.w - 9 - sw;
  st.screen(sx, mid.bottom - 26, sw, Math.min(py - mid.bottom + 14, 74));
  st.upright(side > 0 ? mid.x + mid.w - 12 : mid.x + 3, mid.y + 15, Math.min(66, mid.bottom - mid.y - 4), c1, { size: 7 });
  st.lift(side > 0 ? low.x + low.w - 9 : low.x + 4, low.y + 13, py + 3);
  const px = side > 0 ? Math.min(w - 16, crown.x + crown.w + 6) : Math.max(15, crown.x - 6);
  st.pad(px, crown.bottom - 6, 13, 5);
  if (spec.chance(0.6)) st.icon(Math.round(crown.x + crown.w / 2), crown.y + 25, 8, c2);
  st.pipe(side > 0 ? low.x + 2 : low.x + low.w - 6, low.y + 14, py + 4);
  st.cable(low.x + 3, low.y + 30, low.x + low.w - 4, low.y + 40, 9);
  foot();
}

function neonTower(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 }, salt } = spec;
  const streetH = 19;
  const sy = ground - streetH;
  const foot = () => {
    st.street(3, w - 6, streetH - 2, door);
    st.tube(3, sy, w - 6, 2, c1);
    if (spec.chance(0.5)) st.board(6, sy - 10, w - 13, 9, spec.chance(0.5) ? st.word(w - 13) : null, c2);
    else st.canopy(4, sy + 1, w - 8, c2);
  };
  if (look === "screen") {
    // the whole front is one picture
    st.mast(Math.round(w * 0.3), 14, 12);
    st.mass(3, 12, w - 6, 9, ground, { seams: 9 });
    st.roofStuff(Math.round(w * 0.4), 12, Math.round(w * 0.5), 8, 2);
    const sh = Math.round((sy - 22) * 0.58);
    st.screen(9, 27, w - 19, sh);
    st.cells(8, 33 + sh, w - 17, sy - 44 - sh, { cw: 4, ch: 3, gx: 2, gy: 3 });
    st.tube(3, 20, w - 6, 1, c2);
    foot();
    return;
  }
  if (look === "capsule") {
    // rooms bolted to a core, each with one round window
    const top = 16;
    st.mast(Math.round(w / 2), top + 2, 15);
    st.mass(Math.round(w / 2) - 8, top - 6, 16, 6, ground, {});
    const rows = Math.floor((sy - top - 4) / 12);
    const shell = [ramp("#7a76a0"), ramp("#5f6a94"), ramp("#8a6a92")][salt % 3];
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < 3; c += 1) {
      const cw = Math.floor((w - 8) / 3);
      const out = hash8(r, c, salt) % 3;
      const x = 4 + c * cw + (c === 0 ? 0 : c === 2 ? 0 : 0) + (c === 0 ? out - 1 : c === 2 ? 1 - out : 0);
      const y = top + 2 + r * 12 + (c & 1) * 2;
      if (r === 0 && hash8(c, 3, salt) > 170) continue;
      g.part((l) => { block(l, Math.max(4, x), y, cw - 1, 11, 3, shell); });
      const cx = Math.max(4, x) + (cw - 1) / 2;
      light(g, spec, 0.68, [cx - 4, y + 3, 8, 8], (on) => { ball(g, cx, y + 7, 3.2, 3.2, on ? ["#e08a4a", "#ffd27a", "#fff6d0"] : ["#1a1733", "#241f48", "#4a4580"]); ring(g, cx, y + 7, 3.8, 3.8, shell[0], 1); });
    }
    st.upright(spec.chance(0.5) ? 2 : w - 11, top + 14, Math.min(52, sy - top - 24), c1);
    st.mass(3, sy - 8, w - 6, 8, ground, {});
    st.pipe(w - 9, sy - 2, sy + 1);
    foot();
    return;
  }
  if (look === "blade") {
    // a thin slab with a rounded edge of light, a hologram that turns above it
    const lean = spec.chance(0.5);
    const top = 26;
    st.hologram(Math.round(w / 2), 13, 12, c1);
    const bx = lean ? 5 : Math.round(w * 0.24);
    const bw = Math.round(w * 0.7);
    st.mass(bx, top, bw, 8, ground - 6, {});
    st.glass(bx + 4, top + 12, bw - 9, sy - top - 16, spec.pick(["#2f8a94", "#5a4aa8", "#8a3a7a"]));
    const ex = lean ? bx + bw - 3 : bx;
    for (let y = top + 9; y < sy; y += 1) g.rect(ex, y, 3, 1, mix(c1, "#ffffff", 0.15 + 0.25 * Math.sin(y * 0.2)));
    const ox = lean ? bx + bw : 3;
    st.mass(ox, Math.round(h * 0.42), w - 3 - (lean ? ox : 3) - (lean ? 0 : bw - 1), 7, ground - 6, { tone: ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18) });
    st.lift(lean ? ox + 3 : 6, Math.round(h * 0.42) + 9, sy - 2);
    st.mass(3, sy - 6, w - 6, 7, ground, {});
    foot();
    st.upright(lean ? bx + 4 : bx + bw - 14, top + 16, Math.min(45, sy - top - 30), c2, { size: 6 });
    return;
  }
  // stepped, a crown of masts, a hologram or gardens
  const roofD = 9;
  const setbacks = h > 118 ? 2 : spec.chance(0.7) ? 1 : 0;
  const crown = spec.int(0, 2);
  const head = crown === 1 ? 25 : 14;
  const blocks = [];
  let y = head;
  for (let i = 0; i <= setbacks; i += 1) {
    const cut = (setbacks - i) * 5;
    const last = i === setbacks;
    const bottom = last ? ground : Math.round(head + (ground - head) * (i + 1) * (0.62 / (setbacks + 1)));
    blocks.push({ x: 3 + cut, y, ww: w - 6 - cut * 2, bottom: bottom + (last ? 0 : roofD) });
    y = bottom;
  }
  if (crown === 0) { st.mast(Math.round(w * 0.4), head + 3, 13); st.mast(Math.round(w * 0.62), head + 3, 8); }
  const mode = spec.int(0, 3);
  for (const [i, bl] of blocks.entries()) {
    st.mass(bl.x, bl.y, bl.ww, roofD, bl.bottom, { seams: mode === 0 ? 0 : 11 });
    if (i === 0) { if (crown === 1) st.hologram(Math.round(w / 2), 12, 11, c1); else if (crown === 2) st.roofStuff(bl.x, bl.y, bl.ww, roofD - 1, 2); }
    st.tube(bl.x, bl.y + roofD - 1, bl.ww, 1, i & 1 ? c2 : c1);
    const gy = bl.y + roofD + 4;
    const gh = (i === setbacks ? sy - 13 : bl.bottom - roofD - 2) - gy;
    if (mode === 0) st.homes(bl.x + 1, gy, bl.ww - 4, gh, { cw: 11, ch: 11 });
    else if (mode === 1) st.ribbons(bl.x + 4, gy, bl.ww - 9, gh);
    else if (mode === 2) st.glass(bl.x + 4, gy, bl.ww - 9, gh);
    else st.cells(bl.x + 4, gy, bl.ww - 9, gh, { cw: 3, ch: 4, gx: 2, gy: 3 });
  }
  const last = blocks[blocks.length - 1];
  const left = spec.chance(0.5);
  if (spec.chance(0.5)) st.lift(left ? 5 : w - 11, last.y + roofD + 2, sy - 1);
  else st.pipe(left ? 5 : w - 8, last.y + roofD + 2, sy - 1);
  const uh = Math.min(47, sy - last.y - roofD - 14);
  if (uh > 14) st.upright(left ? w - 13 : 4, last.y + roofD + 5, uh, c2, { size: uh > 34 ? 6 : 5 });
  if (spec.chance(0.5) && last.ww > 40 && sy - last.y > 62) st.icon(Math.round(w / 2) + (left ? -5 : 5), sy - 24, 8, c1);
  foot();
}

function neonHall(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 }, salt } = spec;
  const y0 = 8;
  const roofD = Math.round(h * 0.24);
  const streetH = 18;
  if (look === "club") {
    // a black box with one enormous thing on it
    st.mass(2, y0 + 10, w - 4, roofD - 4, ground, { seams: 10 });
    st.roofStuff(4, y0 + 10, Math.round(w * 0.3), roofD - 5, 1);
    const r = Math.min(20, Math.round(h * 0.24));
    const cx = door.x > w / 2 ? Math.round(w * 0.32) : Math.round(w * 0.68);
    g.part((l) => ball(l, cx, y0 + r + 4, r + 5, r + 5, [INKY, INKY, "#1f1a3c"]), { outline: mix(c1, INKY, 0.4) });
    ring(g, cx, y0 + r + 4, r + 4, r + 4, c1, 1.6);
    st.icon(cx, y0 + r + 4, r - 3, c2, [0, 5, 3, 2][salt & 3]);
    const word = spec.pick(["CLUB", "NOVA", "DISCO", "PULSE", "KAWA"]);
    st.board(door.x + 8 - 20, ground - 36, 40, 13, word, c1, { big: textWidth(word) < 36 });
    for (let i = 5; i < w - 6; i += 1) g.rect(i, ground - 19, 1, 1, (i >> 1) & 1 ? c1 : c2);
    st.street(2, w - 4, streetH - 1, door, { kinds: ["shutter", "vend", "glass", "arcade"] });
    // people wait behind a rope
    for (let i = 0; i < 3; i += 1) { const px = door.x + door.w + 6 + i * 7; if (px < w - 6) { g.rect(px, ground - 5, 1, 5, "#ffc04a"); if (px + 7 < w - 6) st.cable(px, ground - 5, px + 7, ground - 5, 2); } }
    return;
  }
  if (look === "market") {
    // the night market: roofs of tin and cloth under strings of lanterns
    st.mass(2, y0 + 6, w - 4, roofD, ground, {});
    st.roofStuff(4, y0 + 6, w - 8, roofD - 1, 5);
    const y = y0 + 6 + roofD;
    const n = Math.max(3, Math.round(w / 24));
    for (let i = 0; i < n; i += 1) st.board(Math.round(4 + ((w - 8) * i) / n), y + 2 + (i & 1) * 2, Math.round((w - 8) / n) - 2, 10, i & 1 ? null : st.word(Math.round((w - 8) / n) - 2), [c1, c2, gleam(NEON.amber, "#8a80a0")][i % 3]);
    st.street(2, w - 4, ground - y - 17, door, { kinds: ["bar", "bar", "glass", "vend", "bar", "arcade"] });
    st.canopy(3, ground - (ground - y - 17) - 2, w - 6, c1);
    st.lanterns(4, ground - (ground - y - 17) + 3, w - 8);
    return;
  }
  // the arena: a wide front, a band of light, a sign the size of a house
  st.mass(2, y0, w - 4, roofD, ground, {});
  const pad = spec.chance(0.55);
  if (pad) st.pad(Math.round(w * 0.74), y0 + Math.round(roofD * 0.42), 15, 6);
  st.roofStuff(4, y0, Math.round(w * (pad ? 0.44 : 0.92)), roofD - 2, pad ? 2 : 4);
  const label = spec.pick(["ARENA", "MEGAPLEX", "SKY MALL", "TERMINAL", "STATION", "GALAXY"]);
  const sw = Math.min(w - 8, textWidth(label) + 14);
  const sy = y0 + roofD - 8;
  const y = y0 + roofD;
  const free = ground - streetH - y;
  st.cells(6, y + 9, w - 13, free - 14, { cw: 6, ch: 3, gx: 2, gy: 3 });
  st.street(2, w - 4, streetH - 1, door);
  if (free > 22 && w > 96) for (const x of [7, w - 7 - 20]) st.screen(x, y + 7, 20, free - 14);
  g.flip(3, ground - streetH - 3, w - 6, 2, 8, (k) => { for (let i = 0; i < w - 6; i += 1) g.rect(3 + i, ground - streetH - 3, 1, 2, ((i >> 2) + k) % 8 < 4 ? c1 : c2); });
  st.board(Math.round(w / 2 - sw / 2), sy, sw, 15, label, c1, { big: true });
}

// Flats: a wall of windows with lives behind them.
function neonBlock(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 } } = spec;
  const streetH = 18;
  const sy = ground - streetH;
  if (look === "slab") {
    // open walkways along every floor, a door for every flat
    const top = 12;
    st.mass(2, top, w - 4, 9, ground, {});
    st.roofStuff(3, top, w - 6, 8, 5);
    const lx = spec.chance(0.5) ? 4 : w - 13;
    const from = lx < 9 ? 15 : 4;
    const ww = w - 20;
    const n = Math.max(4, Math.round((sy - top - 12) / 14));
    const fh = (sy - top - 12) / n;
    for (let f = 0; f < n; f += 1) {
      const y = Math.round(top + 12 + f * fh);
      const e = Math.round(y + fh);
      g.rect(from, y, ww, e - y - 1, mix(st.wall[0], INKY, 0.35));
      for (let i = 0, k = 0; i + 13 <= ww; i += 13, k += 1) {
        const m = hash8(k, f, spec.salt + 5);
        g.rect(from + i + 1, y + 1, 4, e - y - 3, mix([c1, c2, "#5f8fe0", "#c8a070"][m & 3], "#1c1236", 0.45));
        light(g, spec, 0.62, [from + i + 6, y + 1, 6, 5], (on) => { g.rect(from + i + 6, y + 1, 6, 5, on ? (m > 190 ? "#8fe8e0" : "#ffd27a") : clocked ? "#2b3058" : "#1d1b3c"); g.rect(from + i + 9, y + 1, 1, 5, "#1c1832"); });
      }
      g.rect(from, y, ww, 1, mix(gleam("#ffe0a0", "#6a6890"), st.wall[0], 0.45)); // the lamps of the walkway
      g.rect(from - 1, e - 4, ww + 2, 1, HULL);
      for (let i = 0; i < ww; i += 3) g.rect(from + i, e - 3, 1, 2, "#5f5a80");
      g.rect(from - 1, e - 1, ww + 2, 1, st.wall[2]);
      for (let i = 0; i < ww - 6; i += 7) { const m = hash8(i, f, spec.salt + 8); if (m > 190) for (let q = 0; q < 2; q += 1) g.rect(from + i + q * 3, e - 4, 2, 4, ["#d8d4f0", c1, "#6f8fd0", "#e8c07a"][(m + q) & 3]); else if (m < 40) for (let q = 0; q < 5; q += 1) g.rect(from + i + q, e - 5 - (q & 1), 1, 2, q & 1 ? "#3f9a6a" : "#7fd08a"); }
    }
    st.lift(lx + 1, top + 12, sy);
    st.upright(lx < 9 ? w - 12 : 3, top + 16, Math.min(46, sy - top - 24), c1);
    st.street(2, w - 4, streetH - 1, door);
    st.tube(2, sy - 1, w - 4, 1, c2);
    return;
  }
  // the walled city: houses grown over houses, no two floors in line
  const cut = Math.round(w * (0.4 + spec.next() * 0.2));
  const [ya, yb] = spec.chance(0.5) ? [10, 24] : [24, 10];
  const tone2 = ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18);
  st.mass(2, ya, cut, 9, ground, {});
  st.mass(2 + cut, yb, w - 4 - cut, 9, ground, { tone: tone2 });
  st.roofStuff(2, ya, cut, 8, 2);
  st.roofStuff(2 + cut, yb, w - 4 - cut, 8, 2);
  st.homes(3, ya + 12, cut - 4, sy - ya - 14, { cw: 11, ch: 11 });
  st.homes(3 + cut, yb + 14, w - 9 - cut, sy - yb - 16, { cw: 12, ch: 12 });
  st.pipe(cut - 1, Math.max(ya, yb) + 12, sy - 2);
  if (spec.chance(0.6)) st.pipe(w - 8, yb + 14, sy - 6, "#8a5a6a");
  if (spec.chance(0.65)) st.escape(cut > 26 ? 4 : cut + 5, Math.max(ya, yb) + 22, sy - 3, 15, 22);
  st.cable(4, ya + 26, w - 5, yb + 30, 8);
  st.cable(8, sy - 26, w - 9, sy - 30, 6);
  // signs that reach over the street
  st.upright(cut - 6, Math.max(ya, yb) + 20, spec.int(30, 45), c1, { size: 6 });
  st.upright(spec.chance(0.5) ? w - 11 : 2, Math.max(ya, yb) + 34, spec.int(24, 38), c2);
  if (w > 74) st.icon(Math.round(cut / 2) + 2, ya + 32, 8, c2);
  st.street(2, w - 4, streetH - 1, door);
  let x = 4;
  for (let k = 0; x < w - 14; k += 1) { const bw = Math.min(w - 5 - x, spec.int(15, 26)); st.board(x, sy - 8 + (k & 1) * 2, bw, 9, k & 1 ? null : st.word(bw), k & 1 ? c1 : c2); x += bw + 1; }
}

// Nothing grows under this sky, so it grows in here: racks of green under pink lamps.
function neonFarm(g, b, spec, st) {
  const { w, h, plan: { door, ground, c2 } } = spec;
  const top = 12;
  const left = door.x < w / 2;
  st.mass(2, top, w - 4, 9, ground, {});
  st.roofStuff(3, top, w - 6, 8, 4);
  const x = left ? 22 : 6;
  const ww = w - 28;
  const y = top + 13;
  const hh = ground - 6 - y;
  g.part((l) => l.rect(x - 1, y - 1, ww + 2, hh + 2, "#2a1840"));
  const rows = Math.max(3, Math.floor(hh / 10));
  const rh = hh / rows;
  for (let r = 0; r < rows; r += 1) {
    const e = Math.round(y + (r + 1) * rh);
    const t = Math.round(y + r * rh);
    for (let j = 0; j < e - t - 2; j += 1) g.rect(x, t + j, ww, 1, mix(gleam("#ff4fc0", "#a85a98"), "#2a1840", 0.42 + j * 0.05));
    g.rect(x, t, ww, 1, gleam("#ffb0e8", "#b890b8"));
    for (let i = 0; i < ww - 2; i += 3) { const n = hash8(i, r, spec.salt); const tall = 2 + (n % 4); g.rect(x + i, e - 2 - tall, 2, tall, ["#3fae6a", "#7fd86a", "#2f8a7a"][n % 3]); if (n > 210) g.px(x + i, e - 2 - tall, "#ff5a4a"); }
    g.rect(x, e - 2, ww, 1, "#c8c4e0");
    g.rect(x, e - 1, ww, 1, INKY);
  }
  for (let i = 14; i < ww - 4; i += 15) g.rect(x + i, y, 1, hh, HULL);
  for (let k = 4; k < ww + hh; k += 19) for (let j = 0; j < hh; j += 1) { const i = k - Math.floor(j * 0.7); if (i > 0 && i < ww) g.px(x + i, y + j, withAlpha("#ffffff", 0.14)); }
  const sx = left ? 4 : w - 20;
  g.part((l) => { tube(l, sx + 3, top + 14, 10, 14, ["#1f6a6a", "#3fb8a8", "#a8f4e0"]); l.rect(sx + 2, top + 13, 12, 2, HULL); l.rect(sx + 2, top + 28, 12, 2, HULL); });
  g.flip(sx + 4, top + 15, 8, 12, 4, (k) => { for (let i = 0; i < 3; i += 1) g.px(sx + 6 + ((i * 3) % 5), top + 26 - ((i * 4 + k * 3) % 11), "#e0fff4"); });
  st.pipe(left ? sx + 16 : sx - 2, top + 14, ground - 3);
  g.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, INKY);
  g.rect(door.x, door.y, door.w, door.h, mix(c2, "#2a2546", 0.55));
  g.rect(door.x + 2, door.y + 2, door.w - 4, 5, gleam("#ffd0f0", "#565c8c"));
  g.rect(door.x - 2, door.y - 3, door.w + 4, 1, mix(c2, "#ffffff", 0.3));
  g.rect(door.x - 2, ground - 1, door.w + 4, 1, HULL);
  const word = spec.pick(["GREENS", "ALGAE", "FRESH", "HERBS", "TOMATO"]);
  st.board(Math.round(x + ww / 2 - textWidth(word, "3x5") / 2 - 5), top + 6, textWidth(word, "3x5") + 10, 9, word, gleam("#7dff9a", "#6a8a90"));
}

function neonHut(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 } } = spec;
  const doorHere = (color) => {
    g.rect(door.x - 1, door.y - 1, door.w + 2, door.h + 1, INKY);
    g.rect(door.x, door.y, door.w, door.h, color);
    shine(g, "lamp", [door.x + 2, door.y + 2, door.w - 4, 4], (on) => g.rect(door.x + 2, door.y + 2, door.w - 4, 4, on ? "#ffd27a" : "#565c8c"));
    g.rect(door.x - 1, door.y - 3, door.w + 2, 1, mix(c2, "#ffffff", 0.3));
    g.rect(door.x - 1, ground - 1, door.w + 2, 1, HULL);
  };
  const beside = door.x + door.w / 2 < w / 2 ? [door.x + door.w + 3, w - 5] : [5, door.x - 3];
  if (look === "pod") {
    // a sleeping pod somebody carried off
    const shell = ramp(spec.pick(["#b0acd0", "#8a9ac8", "#c89ab4"]), 0.42, 0.3);
    const top = Math.round(h * 0.26);
    st.mast(w - 9, top + 6, 13);
    g.part((l) => { for (let i = 2; i < w - 2; i += 1) { const u = Math.abs((i + 0.5 - w / 2) / (w / 2 - 2)); const cutY = Math.round(10 * Math.max(0, u - 0.4) ** 1.6 * 2.3); for (let y = top + cutY; y < ground; y += 1) { const v = (y - top) / (ground - top); l.px(i, y, v < 0.18 ? shell[2] : u > 0.75 && i > w / 2 ? shell[0] : v > 0.72 ? shell[0] : shell[1]); } } });
    g.rect(4, Math.round(top + (ground - top) * 0.62), w - 8, 2, c1);
    if (beside[1] - beside[0] > 7) { const cx = (beside[0] + beside[1]) / 2; light(g, spec, 0.8, [cx - 5, top + 8, 10, 10], (on) => ball(g, cx, top + 13, 3.6, 3.6, on ? ["#e08a4a", "#ffd27a", "#fff6d0"] : ["#1a1733", "#241f48", "#4a4580"])); ring(g, cx, top + 13, 4.4, 4.4, "#3a3560", 1); }
    doorHere(mix(c2, "#2a2546", 0.5));
    return;
  }
  if (look === "kiosk") {
    // four square metres, everything for sale
    st.mass(2, 12, w - 4, 8, ground, {});
    st.board(3, 6, w - 6, 9, st.word(w - 6, ["24/7", "TEA", "BYTES", "FIX", "KEYS"]), c1);
    doorHere(mix(c2, "#2a2546", 0.5));
    const [x0, x1] = beside;
    if (x1 - x0 > 6) { mark(g, "shop", [x0, ground - 17, x1 - x0, 9]); g.rect(x0, ground - 17, x1 - x0, 9, gleam("#ffd98a", "#565c8c")); for (let i = 1; i < x1 - x0 - 1; i += 3) { g.rect(x0 + i, ground - 16, 2, 2, i % 2 ? c1 : "#8a3a5a"); g.rect(x0 + i, ground - 12, 2, 3, i % 2 ? "#3f8a7a" : c2); } g.rect(x0 - 1, ground - 8, x1 - x0 + 2, 2, HULL); }
    st.canopy(2, 20, w - 4, c2);
    st.lanterns(2, 24, w - 4);
    return;
  }
  // a shipping box with a stove pipe, a tarpaulin and a cable from who knows where
  const tone = ramp(spec.pick(["#7a3f5a", "#3a6a78", "#8a6a3a", "#4a5a8a", "#5a4a7a"]), 0.42, 0.25);
  const two = h > 42 && spec.chance(0.5);
  const top = two ? 8 : 16;
  const boxAt = (y, tall, t) => { g.part((l) => { l.rect(2, y, w - 4, 4, t[2]); l.rect(2, y + 4, w - 4, tall - 4, t[1]); for (let i = 4; i < w - 4; i += 3) l.rect(i, y + 6, 1, tall - 8, t[0]); l.rect(2, y + 4, w - 4, 1, t[0]); }); };
  if (two) { boxAt(top, 16, ramp(spec.pick(["#3a6a78", "#8a4a4a", "#5a4a7a"]), 0.42, 0.25)); light(g, spec, 0.7, [6, top + 6, 10, 7], (on) => pane(g, 7, top + 7, 8, 5, { frame: INKY, lit: on, glass: "#ffd27a", dark: "#1d1b3c" })); }
  else st.roofStuff(3, top - 5, w - 6, 8, 2);
  boxAt(two ? top + 15 : top, ground - (two ? top + 15 : top), tone);
  if (beside[1] - beside[0] > 8) { const p = { x: Math.round((beside[0] + beside[1]) / 2) - 4, y: ground - 13, w: 7, h: 5 }; light(g, spec, 0.7, [p.x - 1, p.y - 1, 9, 7], (on) => pane(g, p.x, p.y, p.w, p.h, { frame: INKY, lit: on, glass: "#ffd27a", dark: "#1d1b3c" })); }
  doorHere(mix(c2, "#2a2546", 0.5));
  if (spec.chance(0.6)) st.canopy(door.x - 4 < 2 ? 2 : door.x - 4, door.y - 8, Math.min(w - 4, door.w + 8), c1);
  else st.upright(door.x > w / 2 ? 2 : w - 10, top + 8, 19, c1, { size: 4 });
  st.cable(2, top + 7, w - 3, top + 4, 3);
}

function neonShop(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 }, salt } = spec;
  const y0 = 8;
  const roofD = Math.round(h * 0.22);
  const streetH = Math.min(20, Math.round(h * 0.33));
  const sy = ground - streetH;
  st.mass(2, y0, w - 4, roofD, ground, {});
  st.roofStuff(3, y0, w - 6, roofD - 1, 3);
  const y = y0 + roofD;
  const kinds = { bar: ["bar", "bar", "vend"], arcade: ["arcade", "arcade", "glass"], store: ["glass", "glass", "shutter", "vend"] }[look];
  st.street(2, w - 4, streetH - 1, door, { kinds });
  const words = { bar: ["RAMEN", "NOODLE", "SUSHI", "SAKE", "TEA", "SOUP"], arcade: ["ARCADE", "PLAY", "KARAOKE", "BYTES", "LEVEL 9"], store: ["24/7", "SYNTH", "EYES", "CHROME", "PARTS", "VINYL"] }[look];
  const word = spec.pick(words);
  spec.trade = word;
  const free = sy - 11 - y;
  if (free > 9) {
    if (spec.chance(0.45) && free > 13) st.screen(6, y + 3, Math.round(w * 0.4), free - 5);
    else st.homes(3, y + 1, Math.round(w * 0.5), free, { cw: 12, ch: 11, busy: 0.8 });
    if (free > 14) st.icon(Math.round(w * 0.72), y + Math.round(free / 2) + 1, Math.min(9, Math.round(free / 2) - 2), c2, look === "bar" ? spec.pick([1, 4, 0]) : spec.int(0, 6));
    else st.homes(3 + Math.round(w * 0.5), y + 1, Math.round(w * 0.42), free, { cw: 12, ch: 11, busy: 0.8 });
  }
  st.board(3, sy - 10, w - 6, 10, word, c1);
  if (look === "bar") st.lanterns(3, sy, w - 6); else if (salt & 1) st.canopy(3, sy, w - 6, c2);
  if (spec.chance(0.5)) st.upright(door.x > w / 2 ? 1 : w - 10, y - 4, Math.min(30, free + 8), c2);
}

function neonHouse(g, b, spec, st) {
  const { w, h, plan: { look, door, ground, c1, c2 } } = spec;
  const y0 = 7;
  const doorHere = () => {
    doorway(g, door, mix(c2, "#2a2546", 0.55), { frame: INKY, boarded: false, knob: c1, step: "#544b86", glass: "#ffd27a" });
    g.rect(door.x - 2, door.y - 3, door.w + 4, 1, mix(c1, "#ffffff", 0.25));
  };
  if (look === "stack") {
    // boxes set on boxes, each turned out a little
    const n = h > 60 ? 3 : 2;
    const each = (ground - 12) / n;
    for (let k = n - 1; k >= 0; k -= 1) {
      const y = Math.round(ground - each * (k + 1));
      const off = k ? spec.int(0, Math.min(8, Math.round(w * 0.14))) : 0;
      const x = 2 + (k & 1 ? off : 0);
      const tone = ramp(spec.pick(["#6a3f62", "#33566e", "#6a5a48", "#454f82", "#523f78", "#2f6060"]), 0.42, 0.22);
      st.mass(x, y - 4, w - 4 - off, 6, k ? Math.round(y + each) : ground, { tone, seams: 4 });
      if (k === n - 1) st.roofStuff(x, y - 4, w - 4 - off, 5, 2);
      if (k) st.homes(x + 1, y + 3, w - 7 - off, Math.max(9, each - 5), { cw: 13, ch: 12 });
      if (k) st.tube(x, y + 2, w - 4 - off, 1, k & 1 ? c1 : c2);
    }
    const plan = layout(door, 2, ground - each + 2, w - 4, each - 2, 1, { cell: 12, winW: 7, winH: 5 });
    for (const p of plan.wins) light(g, spec, 0.62, [p.x - 1, p.y - 1, p.w + 2, p.h + 2], (on) => pane(g, p.x, p.y, p.w, p.h, { frame: INKY, lit: on, glass: "#ffd27a", dark: "#1d1b3c" }));
    doorHere();
    if (spec.chance(0.5)) st.escape(door.x > w / 2 ? 3 : w - 17, y0 + 14, Math.round(ground - each) + 2, 13, 15);
    return;
  }
  const roofD = Math.round(h * 0.24);
  const wy = y0 + roofD;
  if (look === "loft") {
    // a workshop below, its owner above it
    st.mass(2, y0, w - 4, roofD, ground, {});
    st.roofStuff(3, y0, w - 6, roofD - 1, 3);
    st.homes(3, wy + 2, w - 7, ground - 20 - wy, { cw: 12, ch: 11 });
    st.street(2, w - 4, 17, door, { kinds: ["shutter", "shutter", "glass"] });
    st.tube(2, ground - 19, w - 4, 1, c1);
    if (ground - 20 - wy > 16) st.upright(door.x > w / 2 ? 2 : w - 11, wy + 3, Math.min(27, ground - 22 - wy), c1);
    return;
  }
  if (look === "corner") {
    // two houses in one: a low wing and a tall one
    const cut = Math.round(w * (0.42 + spec.next() * 0.16));
    const tallLeft = spec.chance(0.5);
    const lowY = y0 + Math.round(h * 0.26);
    const tone = ramp(spec.pick(NIGHT_WALLS), 0.42, 0.18);
    const [lx, lw, tx, tw] = tallLeft ? [cut, w - 2 - cut, 2, cut - 2] : [2, cut - 2, cut, w - 2 - cut];
    st.mass(tx, y0, tw, 9, ground, {});
    st.mass(lx, lowY, lw, 9, ground, { tone });
    st.roofStuff(tx, y0, tw, 8, 1);
    st.roofStuff(lx, lowY, lw, 8, 2);
    st.homes(tx + 1, y0 + 11, tw - 4, ground - 17 - y0 - 11, { cw: 12, ch: 11 });
    if (ground - 17 - lowY - 11 > 9) st.homes(lx + 1, lowY + 11, lw - 4, ground - 17 - lowY - 11, { cw: 12, ch: 11 });
    st.tube(tx, y0 + 8, tw, 1, c1);
    st.tube(lx, lowY + 8, lw, 1, c2);
  } else {
    st.mass(2, y0, w - 4, roofD, ground, { seams: spec.chance(0.4) ? 12 : 0 });
    st.roofStuff(3, y0, w - 6, roofD - 1, 3);
    st.tube(2, wy - 1, w - 4, 1, c2);
    if (ground - 16 - wy > 9) st.homes(3, wy + 2, w - 7, ground - 17 - wy, { cw: 12, ch: 11 });
  }
  const plan = layout(door, 2, ground - 16, w - 4, 16, 1, { cell: 12, winW: 7, winH: 6 });
  for (const p of plan.wins) light(g, spec, 0.62, [p.x - 1, p.y - 1, p.w + 2, p.h + 2], (on) => pane(g, p.x, p.y, p.w, p.h, { frame: INKY, lit: on, glass: hash8(p.x, spec.salt, 4) > 60 ? "#ffd27a" : mix(c1, "#ffffff", 0.3), dark: "#1d1b3c", bars: Boolean(p.x & 1) }));
  doorHere();
  // pipes and cables down the wall, a sign over the street
  const right = door.x < w / 2;
  if (spec.chance(0.6)) st.pipe(right ? w - 7 : 4, wy + 2, ground - 1, spec.pick(["#6a648c", "#8a5a6a", "#4f7a88"]));
  if (spec.chance(0.7)) st.upright(right ? 2 : w - 11, wy - 5, Math.min(27, ground - wy - 12), c1);
  else if (w > 36) st.cable(3, wy + 4, w - 4, wy + 8, 4);
  if (spec.chance(0.25)) st.canopy(door.x - 4 < 2 ? 2 : door.x - 4, door.y - 8, Math.min(door.w + 8, w - 4), c2);
}

// ---------------------------------------------------------------- the foundry town: brick, iron sheet, pipes, smoke

const BRICKS = ["#9a5a38", "#a86442", "#8a4e34", "#b07048", "#7f5040", "#a0503c", "#8c6a50"];
const SHEETS = [["#50545c", "#6b7079", "#8b919b"], ["#843c14", "#a8501e", "#c96a30"], ["#4a5a52", "#647a6e", "#86a092"], ["#5a4a42", "#776458", "#9a8676"], ["#6a5a2a", "#8f7d3f", "#b5a35c"], ["#3a5a66", "#4f7a88", "#74a2ae"]];
const FOUNDRY_DOORS = ["#3a5a5a", "#50545c", "#7a3a2a", "#8f7d3f", "#7d4629", "#3f5a7a"];
const SOOT = ["#5a4a44", "#8f7f78"];

function foundryPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  if (kind === "hall") {
    const look = d.pick(["works", "works", "engine"]);
    const dw = Math.min(30, Math.round(w * 0.27));
    return { look, ground, door: { x: Math.round(w / 2 - dw / 2), y: ground - 22, w: dw, h: 22 }, foot: [wallFoot(2, w - 4, ground)] };
  }
  if (kind === "tower") {
    const look = d.pick(["tank", "works", "works", "stove"]);
    if (look === "tank") return { look, ground, door: { x: Math.round(w / 2) - 5, y: ground - 17, w: 9, h: 14 }, foot: [wallFoot(4, w - 8, ground, h - 30)] };
    if (look === "stove") return { look, ground, door: { x: Math.round(w / 2) - 5, y: ground - 14, w: 9, h: 14 }, foot: [wallFoot(3, w - 6, ground)] };
    return { look, ground, door: doorIn(d, 4, w - 8, ground, { cell: 14, doorW: 12, doorH: 15 }), foot: [wallFoot(4, w - 8, ground)] };
  }
  if (kind === "block") return { look: d.pick(["galleries", "terrace"]), ground, door: doorIn(d, 3, w - 6, ground, { cell: 15 }), foot: [wallFoot(3, w - 6, ground)] };
  if (kind === "farm") {
    const look = d.pick(["barn", "glass"]);
    const pump = d.chance(0.5) ? 0 : 1; // the side the wind pump stands on
    const main = { x: pump ? 3 : 18, w: w - 21 };
    const doorX = main.x + Math.round(main.w * d.pick([0.3, 0.5, 0.65])) - 7;
    return { look, ground, pump, main, door: { x: doorX, y: ground - 17, w: 14, h: 17 }, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "hut") {
    const look = d.pick(["barrel", "barrel", "patched", "wagon"]);
    const door = { x: look === "barrel" ? Math.round(w / 2 - 4) : d.pick([5, w - 14]), y: ground - 13, w: 8, h: 13 };
    if (look === "wagon") door.y -= 2;
    return { look, ground, door, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "shop") {
    const look = d.pick(["teeth", "teeth", "front", "garage"]);
    const left = d.chance(0.5);
    const rw = Math.round(w * 0.38);
    const rest = left ? 12 + rw : 5;
    const room = w - rw - 17;
    return { look, ground, left, rw, rest, room, door: { x: rest + Math.max(9, Math.min(14, room - 10)), y: ground - 14, w: 8, h: 14 }, foot: [wallFoot(2, w - 4, ground)] };
  }
  const look = w < 38 ? d.pick(["gable", "eaves", "flat"]) : d.pick(["eaves", "eaves", "gable", "flat", "saw", "stack"]);
  const side = w >= 42 && look !== "saw" && d.chance(0.6) ? d.pick([-1, 1]) : 0;
  const aw = side ? d.int(11, Math.min(17, Math.round(w * 0.32))) : 0;
  const main = { x: side < 0 ? 2 + aw : 3, w: w - 5 - aw - (side ? 0 : 1) };
  return { look, ground, side, aw, annex: side ? d.pick(["lean", "coal", "tank", "lean"]) : null, main, door: doorIn(d, main.x, main.w, ground), foot: [wallFoot(side < 0 ? 3 : main.x, w - 6, ground)] };
}

function ironStyle(g, b, spec) {
  const { ground } = spec.plan;
  const brick = ramp(spec.pick(BRICKS), 0.36, 0.26);
  const roof = spec.pick(SHEETS);
  const skin = spec.pick(SHEETS);
  const clad = spec.chance(spec.kind === "house" ? 0.22 : 0.12) ? 1 : spec.kind === "house" && spec.chance(0.25) ? 0.5 : 0;
  const st = { wall: brick, roof, skin, frame: "#2f2a2c", door: spec.pick(FOUNDRY_DOORS) };
  // brick, sheet, or brick with sheet above it
  st.fill = (l, x, y, w, h) => {
    if (clad < 1) brickwork(l, x, y, w, h, brick, spec.salt);
    if (clad) {
      const high = clad === 1 ? h : Math.round(h * 0.52);
      boards(l, x, y, w, high, skin, 4, true);
      for (let i = 0; i < 4; i += 1) if (hash8(i, spec.salt, 9) > 90) { const px = x + 3 + ((hash8(i, spec.salt, 8) * Math.max(1, w - 9)) >> 8); l.rect(px, y + 2, 1, 3 + (hash8(i, spec.salt, 7) % Math.max(1, high - 6)), mix(skin[1], "#8f4a1c", 0.6)); }
      if (clad < 1) l.rect(x, y + high, w, 1, brick[2]);
    }
  };
  st.look = { frame: st.frame, glass: b.glass, dark: "#3a3f4a" };
  st.panes = (list, share = 0.7) => {
    for (const p of list) {
      litPane(g, spec, share, p, { ...st.look, sill: brick[2], curtain: p.w > 5 && hash8(p.x, p.y, spec.salt) > 170 ? "#e8d8b8" : null });
      g.rect(p.x - 1, p.y - 2, p.w + 2, 1, brick[0]);
    }
  };
  // a pipe goes down the wall, a cable follows, tins of flowers on a sill: somebody lives here
  st.pipe = (x, y0, y1) => {
    g.rect(x - 1, y0, 4, y1 - y0, OUTLINE);
    g.rect(x, y0, 2, y1 - y0, "#8b919b");
    g.rect(x + 1, y0, 1, y1 - y0, "#50545c");
    for (let y = y0 + 3; y < y1 - 1; y += 9) { g.rect(x - 1, y, 4, 2, "#aab1ba"); g.rect(x - 1, y + 2, 4, 1, OUTLINE); }
  };
  st.patches = (x, y, ww, hh, n = 3) => {
    for (let i = 0; i < n; i += 1) if (spec.chance(0.6) && hh > 9) {
      const px = x + 3 + spec.int(0, Math.max(1, ww - 18));
      const py = y + 1 + spec.int(0, Math.max(0, hh - 10));
      const c = spec.pick(SHEETS);
      for (let k = 0; k < 11; k += 1) g.rect(px + k, py, 1, 7, c[[2, 1, 1, 0][k % 4]]);
      g.rect(px, py + 6, 11, 1, c[0]);
      g.px(px + 1, py + 1, "#dfe4ea");
      g.px(px + 9, py + 1, "#dfe4ea");
    }
  };
  st.stack = (x, y, sw, bottom, size = 1.2) => {
    g.part((l) => {
      brickwork(l, x, y, sw, bottom - y, brick, 9);
      l.rect(x - 1, y, sw + 2, 3, brick[2]);
      l.rect(x, y + 6, sw, 2, "#3a3f47");
      l.rect(x + 2, y, sw - 4, 1, "#1c120c");
    });
    if (spec.smokes) smoke(g, x + sw / 2, y, SOOT, size);
  };
  // a stove pipe with a hat
  st.flue = (x, y, tall) => {
    g.part((l) => { l.rect(x, y - tall, 3, tall, "#6b7079"); l.rect(x, y - tall, 1, tall, "#8b919b"); l.rect(x - 1, y - tall - 2, 5, 2, "#50545c"); });
    if (spec.smokes) smoke(g, x + 1.5, y - tall - 2, SOOT, 0.75);
  };
  st.gear = (cx, cy, r, color) => {
    g.flip(cx - r - 3, cy - r - 3, r * 2 + 7, r * 2 + 7, 4, (k) => {
      g.part((l) => {
        for (let i = 0; i < 8; i += 1) {
          const a = (i * Math.PI) / 4 + (k * Math.PI) / 16;
          l.rect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3, color);
        }
        ball(l, cx + 0.5, cy + 0.5, r, r, ramp(color));
      });
      ball(g, cx + 0.5, cy + 0.5, r * 0.42, r * 0.42, [brick[0], brick[0], brick[1]]);
    });
  };
  st.roller = (x, y, dw, dh, open) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#2b1c12");
    if (open) { // the furnace inside
      halo(g, x + dw / 2, y + dh - 3, dw * 0.85, "#ff9a1a", 0.14);
      mark(g, "fire", [x, y, dw, dh]);
      g.flip(x, y, dw, dh, 4, (k) => {
        g.rect(x, y, dw, dh, gleam("#5a2410", "#2b1c18"));
        g.rect(x + 2, y + 5, dw - 4, dh - 5, gleam(["#ff8a1a", "#ff9a2a", "#ffa83a", "#ff9a2a"][k], "#3a2420"));
        g.rect(x + 5, y + 9, dw - 10, dh - 9, gleam("#ffd35c", "#5a3024"));
        g.rect(x, y, dw, 5, "#6b7079");
        for (let j = 1; j < 5; j += 2) g.rect(x, y + j, dw, 1, "#50545c");
      });
    } else { g.rect(x, y, dw, dh, "#6b7079"); for (let j = 2; j < dh; j += 3) g.rect(x, y + j, dw, 1, "#50545c"); g.rect(x, y, dw, 1, "#8b919b"); g.rect(x + (dw >> 1) - 2, y + dh - 3, 4, 1, "#2b1c12"); }
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 3, (i >> 1) & 1 ? "#ffcf4d" : "#2b1c12");
  };
  // sawteeth: each a slope of sheet and a face of glass
  st.teeth = (x, y, ww, hh, n) => {
    const tw = ww / n;
    const inside = clocked && power; // at night the fires show through the glass
    mark(g, "night", [x, y, ww, hh]);
    g.part((l) => {
      for (let k = 0; k < n; k += 1) for (let i = Math.round(x + k * tw); i < Math.round(x + (k + 1) * tw); i += 1) {
        const u = (i - (x + k * tw)) / tw;
        const top = Math.round(y + (1 - u) * hh * 0.62);
        const glass = u > 0.8;
        for (let j = top; j < y + hh; j += 1) l.px(i, j, glass ? (j - top < 2 ? roof[2] : (j - top) % 6 === 5 ? "#3a3f47" : i % 3 === 0 ? (inside ? "#b0602a" : "#6f98a8") : j < y + hh * 0.5 ? (inside ? "#e08a3a" : "#cfeaf2") : inside ? "#ffc468" : "#9fd3e4") : j - top < 1 ? roof[2] : (i + k) % 4 === 0 ? roof[2] : (i + k) % 4 === 3 ? mix(roof[1], roof[0], 0.6) : roof[1]);
      }
    });
    for (let k = 1; k < n; k += 1) g.rect(Math.round(x + k * tw), y + 2, 1, hh - 2, OUTLINE);
  };
  st.barrel = (x, bottom, color = spec.pick(["#c96a30", "#4f7a88", "#8f7d3f", "#6b7079"])) => {
    const c = ramp(color);
    g.part((l) => { tube(l, x, bottom - 9, 7, 9, c); l.rect(x, bottom - 9, 7, 1, c[2]); l.rect(x, bottom - 6, 7, 1, c[0]); l.rect(x, bottom - 3, 7, 1, c[0]); });
  };
  st.crate = (x, bottom, size = 8) => g.part((l) => { l.rect(x, bottom - size, size, size, "#9a6b3f"); l.rect(x, bottom - size, size, 1, "#c49460"); for (let j = 3; j < size; j += 3) l.rect(x, bottom - size + j, size, 1, "#6e4726"); });
  st.pots = (x, bottom, n) => { for (let i = 0; i < n; i += 1) { g.rect(x + i * 4, bottom - 3, 3, 3, i & 1 ? "#c9b13a" : "#8b919b"); g.rect(x + i * 4, bottom - 5 - (i & 1), 3, 2 + (i & 1), "#4f8f3a"); g.px(x + i * 4 + 1, bottom - 6 - (i & 1), BLOOMS[(spec.salt + i) % 5]); } };
  // what leans on the wall beside the door
  st.dress = (from, to) => {
    const { door } = spec.plan;
    for (const [a, z] of [[from, door.x - 4], [door.x + door.w + 3, to]]) {
      if (z - a < 8 || spec.chance(0.45)) continue;
      const x = spec.int(a, z - 8);
      const what = spec.int(0, 3);
      if (what === 0) st.barrel(x, ground);
      else if (what === 1) st.crate(x, ground);
      else if (what === 2) st.pots(x, ground, Math.min(3, Math.floor((z - x) / 4)));
      else { ring(g, x + 3.5, ground - 4, 3, 3, "#2b2b30", 1.6); ring(g, x + 5, ground - 4, 3, 3, "#3a3a42", 1.6); }
    }
  };
  st.doorHere = (look = {}) => doorway(g, spec.plan.door, st.door, { frame: brick[0], ...look });
  return st;
}

function foundryTown(g, b, spec) {
  const st = ironStyle(g, b, spec);
  ({ hall: foundryHall, tower: foundryTower, block: foundryBlock, farm: foundryFarm, hut: foundryHut, shop: foundryShop }[spec.kind] ?? foundryHouse)(g, b, spec, st);
}

function foundryHouse(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, main, side, aw, annex } } = spec;
  const { wall, roof } = st;
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(38, Math.round(h * 0.55)) : Math.round(h * 0.46);
  const y = ground - wallH;
  const [mx, mw] = [main.x, main.w];
  const cx = mx + mw / 2;
  // beside the house: a shed of sheet, a coal store, a tank on a frame
  if (side) {
    const ax = side < 0 ? 3 : w - 3 - aw;
    const ah = Math.round(Math.min(wallH * 0.75, 24));
    if (annex === "tank") {
      const ty = ground - ah - 12;
      g.part((l) => { brickwork(l, ax, ground - ah + 8, aw, ah - 8, wall, 4); tube(l, ax, ty, aw, 20, st.skin); ball(l, ax + aw / 2, ty, aw / 2, 3, st.skin); for (let j = 5; j < 18; j += 6) l.rect(ax, ty + j, aw, 1, "#3a3f47"); });
      g.rect(ax + 3, ground - 6, 3, 3, "#c9b13a");
    } else {
      g.part((l) => (annex === "coal" ? boards(l, ax, ground - ah, aw, ah, ramp("#7a5638"), 3) : boards(l, ax, ground - ah, aw, ah, st.skin, 4, true)));
      if (annex === "coal") g.part((l) => { l.rect(ax + 2, ground - ah + 7, aw - 4, ah - 7, "#1f1a1a"); for (let k = 0; k < 9; k += 1) ball(l, ax + 3 + (hash8(k, spec.salt, 1) % Math.max(1, aw - 6)), ground - 2 - (hash8(k, spec.salt, 2) % 5), 2.4, 2, ["#15151c", "#2b2b34", "#5a5a68"]); });
      else if (aw > 11) litPane(g, spec, 0.6, { x: ax + (aw >> 1) - 2, y: ground - ah + 8, w: 5, h: 5 }, st.look);
      g.part((l) => leanRoof(l, ax - 2, ground - ah - 7, aw + 4, 7, st.skin === roof ? SHEETS[0] : roof, { kind: "sheet", tall: side < 0 ? 4 : -4 }));
      if (annex === "lean" && spec.chance(0.5)) st.flue(ax + (side < 0 ? 3 : aw - 6), ground - ah - 4, 8);
    }
  }
  if (look === "stack") {
    // a chimney as wide as a room, the house built against it
    st.stack(Math.round(side > 0 ? mx + 3 : mx + mw - 13), 9, 10, y + 6, 1.15);
  }
  if (look === "gable") {
    const rise = Math.min(16, Math.round(mw * 0.3));
    const top = Math.max(13, y - rise);
    const inside = ground - top - rise;
    chimneyStack(g, Math.round(cx + mw * 0.2), Math.max(5, top - 9), 7, 15, wall, { pots: 2 });
    g.part((l) => gableWall(l, cx, top, mw / 2, rise, ground, st.fill));
    const plan = layout(door, mx, ground - inside, mw, inside, floors, { winW: 6, winH: 8 });
    st.panes(plan.wins);
    if (spec.chance(0.5)) st.panes([{ x: Math.round(cx) - 3, y: top + 7, w: 6, h: 5 }]);
    else { ring(g, cx, top + 9, 3.4, 3.4, wall[0], 1); light(g, spec, 0.7, [cx - 3, top + 6, 6, 6], (on) => ball(g, cx, top + 9, 2.4, 2.4, on ? ["#e0913a", b.glass, "#fff0b0"] : ["#2a2f3a", "#3a3f4a", "#5a6a7a"])); }
    st.doorHere();
    g.part((l) => gableRoof(l, cx, top, mw / 2 + 2, rise + 1, Math.max(8, top - 5), roof, { seed: spec.salt, course: 4, kind: spec.chance(0.5) ? "sheet" : "tile", barge: ["#2f2a2c", "#50545c", "#8b919b"], thick: 2 }));
    if (spec.smokes) smoke(g, Math.round(cx + mw * 0.2) + 3, Math.max(5, top - 9) - 1, SOOT);
  } else if (look === "flat" || look === "saw") {
    const roofY = look === "saw" ? 6 : 10;
    g.part((l) => st.fill(l, mx, y - 1, mw, wallH + 1));
    if (look === "saw") st.teeth(mx - 2, roofY, mw + 4, y - roofY + 3, Math.max(2, Math.round(mw / 24)));
    else {
      g.part((l) => {
        l.rect(mx - 1, roofY, mw + 2, y - roofY + 2, mix(wall[0], "#3a3f47", 0.55));
        l.rect(mx - 1, roofY, mw + 2, 2, wall[2]);
        l.rect(mx - 1, y, mw + 2, 3, wall[1]);
        l.rect(mx - 1, y, mw + 2, 1, wall[2]);
      });
      const tx = Math.round(mx + 2 + spec.next() * Math.max(0, mw - 20));
      const what = spec.int(0, 2);
      if (what === 0) g.part((l) => { tube(l, tx, 4, 15, Math.max(10, y - 9), ramp("#7d5230")); for (let j = 8; j < y - 6; j += 6) l.rect(tx, j, 15, 1, "#3a3f47"); ball(l, tx + 7.5, 5, 7.5, 3, roof); });
      else if (what === 1) { // pigeons live up here
        g.part((l) => { boards(l, tx, y - 14, 15, 11, ramp("#8f7d3f"), 3); l.rect(tx - 1, y - 17, 17, 4, roof[1]); l.rect(tx - 1, y - 17, 17, 1, roof[2]); });
        for (let i = 2; i < 13; i += 4) g.rect(tx + i, y - 11, 2, 3, "#2b1c12");
        g.rect(tx + 6, y - 19, 3, 2, "#c8ccd4"); g.px(tx + 9, y - 19, "#8b919b");
      } else { for (let i = 0; i < Math.min(16, mw - 8); i += 4) g.rect(tx + i, y - 9, 3, 6 + ((i >> 2) & 1), ["#e8e4da", "#7fa3b8", "#c9b13a", "#b5653f"][(spec.salt + i) & 3]); g.rect(tx - 2, y - 10, Math.min(20, mw - 4), 1, "#2b1c12"); g.rect(tx - 2, y - 10, 1, 9, "#2b1c12"); g.rect(tx + Math.min(17, mw - 7), y - 10, 1, 9, "#2b1c12"); }
      st.flue(tx > cx ? mx + 5 : mx + mw - 9, roofY + 8, 10);
    }
    const plan = layout(door, mx, y + (look === "saw" ? 2 : 0), mw, wallH - (look === "saw" ? 2 : 0), floors, { winW: 6, winH: 8 });
    st.panes(plan.wins);
    st.doorHere();
  } else {
    g.part((l) => st.fill(l, mx, y - 1, mw, wallH + 1));
    const plan = layout(door, mx, y, mw, wallH, floors, { winW: 6, winH: 8 });
    if (floors === 2) { g.rect(mx + 1, Math.round(ground - wallH / 2), mw - 2, 1, wall[2]); g.rect(mx + 1, Math.round(ground - wallH / 2) + 1, mw - 2, 1, wall[0]); }
    st.panes(plan.wins);
    st.doorHere();
    g.part((l) => slope(l, mx - 3, 7, mw + 6, y - 4, roof, { inset: spec.int(0, 6), seed: spec.salt, kind: spec.chance(0.3) ? "tile" : "sheet" }));
    st.patches(mx, 10, mw, y - 12);
    for (let i = 0; i < 2; i += 1) if (spec.chance(0.7)) g.rect(mx + 2 + spec.int(0, mw - 8), 9 + spec.int(0, 3), 2, Math.max(4, y - 14), mix(roof[1], "#8f4a1c", 0.45));
    if (spec.chance(0.35) && y > 24) { // a window in the roof
      const dx = Math.round(cx - 5 + spec.int(-6, 6));
      g.part((l) => { l.rect(dx, y - 13, 11, 10, st.skin[1]); l.rect(dx - 1, y - 15, 13, 3, roof[2]); });
      st.panes([{ x: dx + 3, y: y - 11, w: 5, h: 5 }]);
    }
    if (look !== "stack") {
      const chx = spec.chance(0.5) ? mx + mw - 11 : mx + 4;
      chimneyStack(g, chx, 5, 7, Math.max(10, Math.round(y * 0.5)), wall, { pots: 2 });
      if (spec.smokes) smoke(g, chx + 3, 3, SOOT);
    }
  }
  if (spec.chance(0.45)) g.part((l) => leanRoof(l, door.x - 4, door.y - 6, door.w + 8, 4, st.skin, { kind: "sheet" }));
  if (spec.chance(0.45)) st.pipe(door.x > cx ? mx + 2 : mx + mw - 5, y + 3, ground);
  st.dress(mx + 3, mx + mw - 3);
}

function foundryShop(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, left, rw, rest, room } } = spec;
  const { wall } = st;
  const wallH = Math.round(h * 0.52);
  const y = ground - wallH;
  if (look === "front") {
    // a false front: what's written on it is bigger than what's behind it
    g.part((l) => slope(l, 3, 7, w - 6, y - 3, st.roof, { seed: spec.salt, kind: "sheet" }));
    st.flue(left ? w - 12 : 8, 14, 10);
    g.part((l) => { cutWall(l, 2, w - 2, (x) => { const u = Math.abs(x + 0.5 - w / 2) / (w / 2); return y - 12 + (u > 0.72 ? 6 : u > 0.42 ? 3 : 0); }, ground, (s, ...at) => boards(s, ...at, st.skin, 5, true)); });
  } else {
    g.part((l) => brickwork(l, 2, y - 1, w - 4, wallH + 1, wall, spec.salt));
    if (look === "teeth") st.teeth(1, 5, w - 2, y - 3, Math.max(2, Math.round(w / 32)));
    else {
      g.part((l) => { l.rect(1, 9, w - 2, y - 6, mix(wall[0], "#3a3f47", 0.55)); l.rect(1, 9, w - 2, 2, wall[2]); l.rect(1, y, w - 2, 2, wall[2]); });
      // up on the roof: a crane arm with a hook
      const x = left ? w - 13 : 11;
      g.part((l) => { l.rect(x, 4, 3, y - 5, "#c9a02a"); stroke(l, x + 1, 5, x + (left ? -22 : 22), 9, "#e8c03a", 2); });
      g.rect(x + (left ? -21 : 21), 10, 1, 6, "#2b1c12"); g.rect(x + (left ? -22 : 20), 16, 3, 2, "#8b919b");
      st.crate(left ? 8 : w - 18, y - 1, 9);
    }
  }
  const sy = look === "front" ? y - 5 : y + 2;
  st.roller(left ? 7 : w - 7 - rw, ground - 18, rw, 18, spec.chance(0.35));
  st.panes([{ x: rest + 1, y: ground - 16, w: Math.max(7, Math.min(12, room - 12)), h: 9 }], 0.85);
  st.doorHere({ frame: "#2b1c12" });
  g.part((l) => {
    l.rect(5, sy, w - 10, 9, "#2b2420");
    for (let i = 5; i < w - 5; i += 1) if (((i + y) >> 2) & 1) { l.px(i, sy, "#ffcf4d"); l.px(i, sy + 8, "#ffcf4d"); }
  });
  spec.trade = tradeOf(spec, SHOP_SIGNS.rust);
  litText(g, spec.trade, w / 2, sy + 2, "#ffcf4d", w - 16);
  if (spec.chance(0.5)) st.gear(w - 10, sy - 4, 5, "#aab1ba");
}

function foundryHall(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { wall } = st;
  const roofH = Math.round(h * 0.36);
  const wy = 12 + roofH;
  const tallWindow = (wx, y, ww, hh, arch) => {
    const busy = hash8(wx, spec.salt, 31) < 205;
    const lit = busy && power;
    if (busy) mark(g, "window", [wx, y - 2, ww, hh + 2], 1 + hash8(wx, spec.salt, 32));
    g.part((l) => { l.rect(wx, y, ww, hh, lit ? "#ffb54d" : "#46505e"); if (arch) { l.rect(wx + 1, y - 1, ww - 2, 1, lit ? "#ffb54d" : "#46505e"); l.rect(wx + 2, y - 2, ww - 4, 1, lit ? "#ffe0a0" : "#7f93a8"); } });
    for (let j = 3; j < hh; j += 4) g.rect(wx, y + j, ww, 1, "#2f2a2c");
    for (let i = 3; i < ww - 1; i += 4) g.rect(wx + i, y, 1, hh, "#2f2a2c");
    g.rect(wx, y, ww, 1, lit ? "#ffe0a0" : "#7f93a8");
  };
  if (look === "engine") {
    // the power station: arched windows two floors high, a gable with a clock, two stacks
    const rise = Math.round(w * 0.16);
    const mid = Math.round(w * 0.46);
    st.stack(8, 7, 9, 40, 1.3);
    st.stack(w - 17, 11, 9, 40, 1.3);
    g.part((l) => slope(l, 1, 14, w - 2, wy - 16, st.roof, { inset: 3, seed: spec.salt, kind: "sheet" }));
    g.part((l) => brickwork(l, 2, wy - 4, w - 4, ground - wy + 4, wall, spec.salt));
    g.rect(2, wy, w - 4, 2, wall[2]);
    const cx = w / 2;
    const top = 13;
    g.part((l) => gableWall(l, cx, top, mid / 2, rise, ground, (s, ...at) => brickwork(s, ...at, [wall[0], mix(wall[1], wall[2], 0.25), wall[2]], spec.salt + 3)));
    for (let i = -mid / 2; i < mid / 2; i += 1) { const yy = Math.round(top + (Math.abs(i + 0.5) / (mid / 2)) * rise); g.rect(cx + i, yy, 1, 2, "#cdb79a"); }
    shine(g, "always", [cx - 7, top + rise - 5, 15, 15], (on) => ball(g, cx, top + rise + 2, 6.5, 6.5, on ? ["#cdb79a", "#fff6dc", "#ffffff"] : ["#a08a6c", "#d0c29a", "#ddd2b0"])); ring(g, cx, top + rise + 2, 6.5, 6.5, "#2b1c12", 1);
    stroke(g, cx, top + rise + 2, cx, top + rise - 2, "#2b1c12"); stroke(g, cx, top + rise + 2, cx + 3, top + rise + 3, "#2b1c12");
    const wh = ground - 12 - wy - 6;
    const n = Math.max(1, Math.floor((w - mid) / 2 / 15));
    for (let i = 0; i < n; i += 1) for (const x of [6 + i * 14, w - 15 - i * 14]) tallWindow(x, wy + 7, 9, wh, true);
    st.roller(door.x, door.y, door.w, door.h, spec.chance(0.5));
    for (const x of [door.x - 7, door.x + door.w + 4]) g.part((l) => { l.rect(x, door.y + 2, 3, 6, "#2b2b36"); l.rect(x + 1, door.y + 3, 1, 4, gleam("#fff1a8", "#8a867c")); });
    return;
  }
  st.stack(spec.chance(0.5) ? 7 : w - 17, 6, 10, wy, 1.3);
  if (w > 100) st.stack(Math.round(w * 0.42), 11, 8, wy, 1);
  g.part((l) => brickwork(l, 2, wy - 1, w - 4, h - wy, wall, spec.salt));
  st.teeth(1, 18, w - 2, roofH - 4, Math.max(3, Math.round(w / 28)));
  g.rect(2, wy + 3, w - 4, 2, wall[2]);
  g.rect(2, wy + 5, w - 4, 1, wall[0]);
  st.roller(door.x, door.y, door.w, door.h, spec.chance(0.7));
  st.gear(Math.round(w / 2), wy + 8, 7, "#ffcf4d");
  for (const side of [0, 1]) {
    const x0 = side ? door.x + door.w + 7 : 7;
    const rm = side ? w - 7 - x0 : door.x - 7 - x0;
    const n = Math.max(1, Math.floor(rm / 13));
    for (let i = 0; i < n; i += 1) tallWindow(Math.round(x0 + (rm / n) * (i + 0.5) - 4), wy + 11, 8, h - wy - 20, false);
  }
  st.pipe(4, wy + 6, ground);
  g.rect(6, wy + 8, door.x - 6, 1, OUTLINE);
}

function foundryTower(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { wall, roof } = st;
  const cx = w / 2;
  if (look === "tank") {
    // the water tower: a tank on iron legs, a hut between them, all on one slab
    const r = w / 2 - 3;
    const iron = ramp("#4a4f5a");
    const tankH = Math.round(h * 0.36);
    const ty = 16;
    g.part((l) => {
      for (const [x0, x1] of [[w * 0.26, 7], [w * 0.74, w - 8]]) stroke(l, x0, ty + tankH, x1, h - 5, iron[1], 3);
      stroke(l, cx, ty + tankH, cx, h - 3, iron[0], 4);
      l.rect(4, ground - 4, w - 8, 4, "#8f8a84"); l.rect(4, ground - 4, w - 8, 1, "#b8b2aa");
    });
    for (let y = ty + tankH + 12; y < h - 16; y += 18) {
      g.rect(10, y, w - 20, 1, "#8b919b");
      stroke(g, 12, y, w - 12, Math.min(h - 6, y + 17), "#50545c");
      stroke(g, w - 12, y, 12, Math.min(h - 6, y + 17), "#50545c");
    }
    g.part((l) => {
      for (let x = Math.round(cx - r); x < cx + r; x += 1) {
        const dx = (x + 0.5 - cx) / r;
        l.rect(x, ty, 1, Math.round(tankH + Math.sqrt(1 - dx * dx) * 5), dx < -0.6 ? roof[2] : dx > 0.45 ? roof[0] : roof[1]);
      }
    });
    for (const y of [ty + 8, ty + tankH - 8]) for (let x = Math.round(cx - r); x < cx + r; x += 1) { const dx = (x + 0.5 - cx) / r; g.px(x, Math.round(y + Math.sqrt(1 - dx * dx) * 4), roof[0]); }
    g.part((l) => {
      for (let j = 0; j < 14; j += 1) {
        const half = (r + 1) * (j / 13);
        for (let x = Math.round(cx - half); x < cx + half; x += 1) l.px(x, 4 + j, (x + 0.5 - cx) / half < -0.2 ? "#9aa0a8" : (x + 0.5 - cx) / half > 0.4 ? "#4a4f5a" : "#6b7079");
      }
      l.rect(Math.round(cx) - 1, 0, 2, 5, "#8b919b");
    });
    signText(g, spec.pick(["No 4", "RUST", "H2O", "WORKS", "No 7"]), cx, ty + Math.round(tankH / 2), "#fff1d0", r * 2 - 8);
    g.part((l) => {
      brickwork(l, Math.round(cx) - 11, ground - 23, 22, 20, wall, 2);
      l.rect(Math.round(cx) - 13, ground - 26, 26, 4, roof[1]);
      l.rect(Math.round(cx) - 13, ground - 26, 26, 1, roof[2]);
    });
    doorway(g, door, "#3a3f47", { frame: "#2b1c12" });
    return;
  }
  if (look === "stove") {
    // two iron stoves with round heads that keep the furnace's breath, a bridge between them
    const rx = (w - 10) / 4;
    const top = 16;
    for (const [i, sx] of [4, w / 2 + 1].entries()) {
      const c = i ? st.skin : roof;
      const y = top + i * 9;
      g.part((l) => {
        ball(l, sx + rx, y + 5, rx, 9, c, 0.2, i);
        tube(l, Math.round(sx), y + 5, Math.round(rx * 2), ground - 12 - y, c);
        for (let j = y + 14; j < ground - 24; j += 13) l.rect(Math.round(sx), j, Math.round(rx * 2), 2, mix(c[0], "#2b1c12", 0.3));
        l.rect(Math.round(sx + rx) - 2, y - 6, 4, 5, "#6b7079");
      });
      if (!i && spec.smokes) smoke(g, sx + rx, y - 6, SOOT, 1.1);
      for (let j = y + 18; j < ground - 26; j += 3) { g.rect(Math.round(sx + 3), j, 4, 1, "#cfd4da"); }
    }
    const by = Math.round(h * 0.42);
    g.part((l) => { l.rect(6, by, w - 12, 2, "#8b919b"); });
    for (let i = 6; i < w - 6; i += 3) g.rect(i, by - 4, 1, 4, "#c9a02a");
    g.rect(6, by - 5, w - 12, 1, "#e8c03a");
    st.pipe(Math.round(cx) - 1, by + 2, ground - 22);
    g.part((l) => { brickwork(l, 3, ground - 22, w - 6, 22, wall, spec.salt); l.rect(2, ground - 24, w - 4, 3, wall[2]); });
    st.panes([{ x: 8, y: ground - 15, w: 7, h: 7 }, { x: w - 15, y: ground - 15, w: 7, h: 7 }], 0.9);
    halo(g, w - 11, ground - 11, 9, "#ff9a1a", 0.14);
    doorway(g, door, "#3a3f47", { frame: "#2b1c12" });
    return;
  }
  // a tall works building with a tank on top
  const top = 22;
  const roofD = 9;
  const by = top + roofD;
  if (spec.chance(0.5)) g.part((l) => { tube(l, 9, 8, 16, 18, roof); l.rect(8, 7, 18, 3, roof[2]); for (const x of [10, 23]) l.rect(x, 26, 1, 3, "#3a3f47"); });
  else { g.part((l) => { boards(l, 8, 10, 18, 16, st.skin, 4, true); l.rect(6, 8, 22, 4, roof[1]); l.rect(6, 8, 22, 1, roof[2]); }); st.panes([{ x: 14, y: 15, w: 6, h: 6 }]); }
  g.part((l) => {
    brickwork(l, 4, by - 1, w - 8, ground - by + 1, wall, spec.salt);
    l.rect(3, top, w - 6, roofD, mix(wall[0], "#3a3f47", 0.5));
    l.rect(3, top, w - 6, 2, wall[2]);
    l.rect(3, by - 1, w - 6, 2, wall[2]);
  });
  st.stack(w - 18, 9, 8, top + 7, 1.1);
  const floors = Math.max(3, spec.floors || 4);
  const wy = by + 2;
  const plan = layout(door, 4, wy, w - 8, ground - wy, floors, { cell: 14, winW: 8, winH: 9 });
  for (let f = 1; f < floors; f += 1) { const fy = Math.round(ground - ((ground - wy) / floors) * f); g.rect(5, fy, w - 10, 1, wall[0]); g.rect(5, fy - 1, w - 10, 1, wall[2]); }
  st.panes(plan.wins);
  st.doorHere({ frame: "#2b1c12" });
  const right = door.x < cx;
  st.pipe(right ? w - 10 : 6, wy - 4, ground);
  if (spec.chance(0.5)) { // painted on the bricks long ago
    const word = spec.pick(["COAL", "IRON", "WORKS", "STEEL"]);
    [...word].forEach((c, i) => text(g, c, right ? 7 : w - 13, wy + 6 + i * 9, mix(wall[1], "#fff1d0", 0.62)));
  } else for (let f = 1; f < floors; f += 1) ironStep(g, 8, Math.round(ground - ((ground - wy) / floors) * f), w - 18);
}
// a narrow iron walk along a wall
function ironStep(g, x, y, w) {
  g.part((l) => l.rect(x, y + 1, w, 2, "#8b919b"));
  g.rect(x, y - 4, w, 1, "#6b7079");
  for (let i = 0; i < w; i += 4) g.rect(x + i, y - 3, 1, 4, "#50545c");
}

function foundryBlock(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { wall, roof } = st;
  const washing = (x, y, n) => { for (let i = 0; i < n; i += 1) g.rect(x + i * 5, y, 4, 4 + (hash8(i, x, salt) & 1), ["#e8e4da", "#7fa3b8", "#c9b13a", "#b5653f", "#8fa88a"][hash8(i, y, salt) % 5]); };
  if (look === "terrace") {
    // two gables, one door, chimneys in a row: homes for the men of the works
    const top = 14;
    const rise = Math.round(w * 0.15);
    for (let k = 0; k < 3; k += 1) { const x = Math.round(w * (0.18 + k * 0.29)); chimneyStack(g, x, 6, 8, 20, wall, { pots: 2 }); if (spec.smokes && k !== 1) smoke(g, x + 4, 4, SOOT, 0.9); }
    const half = (w - 6) / 4;
    for (const c of [3 + half, w - 3 - half]) g.part((l) => gableWall(l, c, top + 8, half, rise, ground, st.fill));
    const wy = top + rise + 12;
    const floors = Math.max(4, Math.round((ground - wy) / 21));
    const plan = layout(door, 3, wy, w - 6, ground - wy, floors, { cell: 15, winW: 7, winH: 9 });
    for (let f = 1; f < floors; f += 1) { const fy = Math.round(ground - ((ground - wy) / floors) * f); g.rect(4, fy, w - 8, 1, wall[2]); g.rect(4, fy + 1, w - 8, 1, wall[0]); }
    st.panes(plan.wins, 0.66);
    for (const p of plan.wins) if (p.floor && hash8(p.x, p.y, salt + 3) > 190) flowerBox(g, p.x - 1, p.y + p.h + 1, p.w + 2, p.x + salt);
    st.doorHere();
    g.part((l) => { l.rect(door.x - 4, door.y - 5, door.w + 8, 3, "#cdb79a"); });
    for (const c of [3 + half, w - 3 - half]) g.part((l) => gableRoof(l, c, top + 8, half + 1, rise, 12, roof, { seed: salt, course: 4, barge: ["#2f2a2c", "#7a6a5a", "#cdb79a"], thick: 2 }));
    st.pipe(Math.round(w / 2) - 1, wy, ground);
    st.dress(6, w - 6);
    return;
  }
  // iron galleries along every floor, stairs from one to the next, everybody's washing
  const top = 12;
  g.part((l) => st.fill(l, 3, top + 8, w - 6, ground - top - 8));
  g.part((l) => { l.rect(2, top, w - 4, 9, mix(wall[0], "#3a3f47", 0.5)); l.rect(2, top, w - 4, 2, wall[2]); l.rect(2, top + 8, w - 4, 2, wall[2]); });
  st.stack(spec.chance(0.5) ? 8 : w - 18, 5, 9, top + 6, 1);
  const tx = Math.round(w * 0.42);
  g.part((l) => { tube(l, tx, 4, 14, 13, st.skin); ball(l, tx + 7, 4, 7, 2.6, st.skin); });
  const floors = Math.max(4, Math.round((ground - top - 10) / 21));
  const fh = (ground - top - 10) / floors;
  const plan = layout(door, 3, top + 10, w - 6, ground - top - 10, floors, { cell: 15, winW: 6, winH: 8 });
  for (const p of plan.wins) {
    if (p.floor && (p.col + p.floor + salt) % 3 === 0) { const dy = Math.round(ground - fh * p.floor - 14); g.rect(p.x - 1, dy - 1, 8, 14, wall[0]); g.rect(p.x, dy, 6, 13, FOUNDRY_DOORS[hash8(p.x, p.y, salt) % 6]); shine(g, "window", [p.x + 1, dy + 2, 4, 3], (on) => g.rect(p.x + 1, dy + 2, 4, 3, on ? "#ffc65a" : "#56657f"), 1 + hash8(p.x, p.y, salt + 5)); }
    else st.panes([p], 0.66);
  }
  st.doorHere();
  for (let f = 1; f < floors; f += 1) {
    const y = Math.round(ground - fh * f) - 1;
    const [a, z] = f & 1 ? [w - 16, w - 28] : [15, 27];
    stroke(g, a, y + 2, z, Math.min(ground - 1, y + Math.round(fh)), "#8b919b", 1.6); stroke(g, a + 2, y + 2, z + 2, Math.min(ground - 1, y + Math.round(fh)), "#50545c");
    g.part((l) => { l.rect(4, y, w - 8, 2, "#8b919b"); });
    g.rect(4, y - 5, w - 8, 1, "#6b7079");
    for (let i = 4; i < w - 4; i += 4) g.rect(i, y - 4, 1, 4, "#50545c");
    const from = 6 + (hash8(f, salt, 5) % Math.max(1, w - 34));
    if (hash8(f, salt, 6) > 70) washing(from, y - 5, 2 + (hash8(f, salt, 7) % 3));
    if (hash8(f, salt, 9) > 150) st.pots(from > w / 2 ? 7 : w - 20, y, 2);
  }
  for (const x of [4, w - 6]) g.rect(x, top + 24, 2, ground - top - 24, "#50545c");
}

// Food in a town of iron: a barn of old sheet, or a glasshouse of old windows, and a wind pump.
function foundryFarm(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, main, pump }, salt } = spec;
  const { roof } = st;
  const { x: mx, w: mw } = main;
  const cx = mx + mw / 2;
  const wallH = Math.round(h * 0.42);
  const y = ground - wallH;
  if (look === "barn") {
    const paint = ramp(spec.pick(["#a8501e", "#8a3a2a", "#647a6e", "#8f7d3f"]));
    // the bent roof of a barn: steep below, gentle above
    const top = 9;
    const bend = Math.round((y - top) * 0.5);
    g.part((l) => cutWall(l, mx, mx + mw, (x) => { const u = Math.abs(x + 0.5 - cx) / (mw / 2); return Math.round(u < 0.6 ? top + (u / 0.6) * bend : top + bend + ((u - 0.6) / 0.4) * (y - top - bend)); }, ground, (s, ...at) => boards(s, ...at, paint, 4, true)));
    for (let x = Math.round(mx - 2); x < mx + mw + 2; x += 1) { const u = Math.min(1.05, Math.abs(x + 0.5 - cx) / (mw / 2)); const yy = Math.round(u < 0.6 ? top + (u / 0.6) * bend : top + bend + ((u - 0.6) / 0.4) * (y - top - bend)); g.rect(x, yy - 4, 1, 1, OUTLINE); g.rect(x, yy - 3, 1, 4, x < cx ? roof[2] : roof[1]); g.rect(x, yy + 1, 1, 1, OUTLINE); }
    g.part((l) => { l.rect(Math.round(cx) - 5, top + 8, 10, 10, "#2b1c12"); l.rect(Math.round(cx) - 4, top + 13, 8, 5, "#e0b84a"); l.rect(Math.round(cx) - 3, top + 12, 6, 2, "#f0d070"); });
    st.patches(mx + 2, y, mw - 4, 16, 2);
    g.rect(door.x - 2, door.y - 2, door.w + 4, door.h + 2, "#2b1c12");
    for (const k of [0, 1]) { const dx = door.x + k * 7; g.rect(dx, door.y, 7, door.h, paint[2]); g.rect(dx, door.y, 7, 1, "#f0e0c0"); g.rect(dx, door.y + door.h - 2, 7, 1, "#f0e0c0"); stroke(g, dx, door.y + 1, dx + 6, door.y + door.h - 3, "#f0e0c0"); g.rect(dx + (k ? 0 : 6), door.y, 1, door.h, "#f0e0c0"); }
    const wins = layout(door, mx, y, mw, wallH, 1, { cell: 15, winW: 6, winH: 6 }).wins;
    st.panes(wins.map((p) => ({ ...p, y: ground - 15 })), 0.5);
  } else {
    // a glasshouse: every pane from another house
    const rise = Math.min(18, Math.round(mw * 0.26));
    const top = Math.max(11, y - rise);
    g.part((l) => gableWall(l, cx, top, mw / 2, rise, ground, (s, x, yy, ww, hh) => {
      for (let j = 0; j < hh; j += 1) for (let i = 0; i < ww; i += 1) {
        const n = hash8(Math.floor(i / 8), Math.floor(j / 8), salt);
        const bar = i % 8 === 0 || j % 8 === 0;
        s.px(x + i, yy + j, bar ? (n & 1 ? "#e8e0d0" : "#a8a098") : n > 226 ? "#c9a878" : (i + j) % 13 < 2 ? "#dff4ea" : j > hh * 0.45 ? (hash8(i, j, salt) > 120 ? "#4f8f3a" : "#6fae58") : hash8(i, j >> 1, salt) > 150 ? "#7fbf8a" : "#a8d8cc");
      }
    }));
    for (let i = 0; i < 6; i += 1) ball(g, mx + 5 + ((hash8(i, salt, 3) * (mw - 10)) >> 8), ground - 8 - (hash8(i, salt, 4) % 9), 1.6, 1.6, ["#a82a1a", "#e2443f", "#ff8a6a"]);
    g.part((l) => { brickwork(l, mx, ground - 5, mw, 5, st.wall, 3); l.rect(mx, ground - 5, mw, 1, st.wall[2]); });
    g.rect(door.x + 1, door.y - 1, door.w - 2, door.h + 1, "#e8e0d0"); g.rect(door.x + 2, door.y + 1, door.w - 4, door.h - 1, "#7fbf8a"); g.rect(door.x + 6, door.y + 1, 2, door.h - 1, "#e8e0d0"); g.rect(door.x + 2, door.y + 9, door.w - 4, 1, "#e8e0d0");
    g.rect(door.x - 1, ground, door.w + 2, 1, "#a39c92");
    st.flue(mx + mw - 8, top + rise, 9);
  }
  // the pump: a wheel on a tall frame, a tub below
  const px = pump ? w - 11 : 10;
  const hub = 12;
  g.part((l) => { stroke(l, px, hub, px - 6, ground - 2, "#8b919b", 1.4); stroke(l, px, hub, px + 6, ground - 2, "#8b919b", 1.4); for (let j = hub + 11; j < ground - 8; j += 10) l.rect(px - Math.round((j - hub) / (ground - hub) * 6), j, Math.round((j - hub) / (ground - hub) * 12) + 1, 1, "#8b919b"); });
  g.flip(px - 10, hub - 10, 21, 21, 4, (k) => {
    for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4 + (k * Math.PI) / 16; stroke(g, px + Math.cos(a) * 2, hub + Math.sin(a) * 2, px + Math.cos(a) * 8, hub + Math.sin(a) * 8, OUTLINE, 3); stroke(g, px + Math.cos(a) * 3, hub + Math.sin(a) * 3, px + Math.cos(a) * 8, hub + Math.sin(a) * 8, i & 1 ? "#cfd4da" : "#c96a30", 1.6); }
    ball(g, px + 0.5, hub + 0.5, 2, 2, ramp("#6b7079"));
  });
  g.part((l) => { drum(l, px, ground - 6, 7, 2.4, 6, ramp("#7d5230"), "#4f8fae"); });
  g.rect(px - 7, ground - 1, 15, 1, OUTLINE);
}

function foundryHut(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const cx = w / 2;
  if (look === "barrel") {
    // half a barrel of sheet, its flat face to the street
    const r = w / 2 - 3;
    const tall = Math.min(ground - 16, Math.round(r * 1.5));
    const arch = (x, up) => Math.round(ground - up * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(x + 0.5 - cx) / r) ** 2.4)));
    st.flue(w - 13, ground - tall + 1, 8);
    g.part((l) => { for (let x = 3; x < w - 3; x += 1) { const y0 = arch(x, tall) - 5; const n = Math.max(0, Math.round((1 - Math.abs(x - cx) / r) * 6)); for (let j = y0 - n; j < ground; j += 1) l.px(x, j, x % 4 === 0 ? st.roof[2] : x % 4 === 3 ? st.roof[0] : st.roof[1]); } });
    g.part((l) => cutWall(l, 4, w - 4, (x) => arch(x, tall - 2) + 1, ground, (s, ...at) => boards(s, ...at, ramp(spec.pick(["#c9b89a", "#8f7d3f", "#a8501e", "#7fa3b8"])), 4, true)), { outline: st.roof[0] });
    const free = door.x - 7;
    if (free > 5) st.panes([{ x: 7, y: ground - 13, w: Math.min(6, free - 1), h: 6 }, { x: w - 7 - Math.min(6, free - 1), y: ground - 13, w: Math.min(6, free - 1), h: 6 }], 0.8);
    st.doorHere({ frame: "#2b1c12" });
    ball(g, cx, door.y - 5, 2.6, 2.6, power ? ["#e0913a", b.glass, "#fff0b0"] : ["#2a2f3a", "#4a5564", "#8a9cb0"]); ring(g, cx, door.y - 5, 3.2, 3.2, "#2f2a2c", 1);
    if (spec.chance(0.5)) st.pots(5, ground, 2);
    return;
  }
  if (look === "wagon") {
    // an old railway wagon that stays
    const c = ramp(spec.pick(["#7a3a2a", "#3f5a4a", "#8f7d3f", "#3f5a7a"]));
    const top = 17;
    st.flue(door.x > cx ? 8 : w - 12, top + 1, 9);
    g.part((l) => { l.rect(3, top + 5, w - 6, ground - 5 - top - 4, c[1]); for (let i = 6; i < w - 3; i += 4) l.rect(i, top + 5, 1, ground - top - 9, c[0]); l.rect(3, top + 5, 1, ground - top - 9, c[2]); });
    g.part((l) => { for (let i = 1; i < w - 1; i += 1) { const u = Math.abs(i + 0.5 - cx) / (cx - 1); l.rect(i, top + Math.round(u ** 3 * 3), 1, 6 - Math.round(u ** 3 * 2), i % 5 === 0 ? "#8b919b" : "#6b7079"); } });
    g.part((l) => { l.rect(3, ground - 5, w - 6, 3, "#3a3f47"); for (const x of [10, w - 11]) ball(l, x, ground - 3, 4, 3, ["#1f1a1a", "#50545c", "#8b919b"]); l.rect(3, ground - 2, w - 6, 2, "#6e4726"); });
    const free = door.x > cx ? [6, door.x - 3] : [door.x + door.w + 3, w - 6];
    const n = Math.max(1, Math.floor((free[1] - free[0] + 2) / 9));
    for (let i = 0; i < n; i += 1) st.panes([{ x: Math.round(free[0] + ((free[1] - free[0]) / n) * (i + 0.5) - 3), y: top + 9, w: 5, h: 6 }], 0.8);
    doorway(g, door, mix(c[2], "#ffffff", 0.15), { frame: "#2b1c12", glass: b.glass });
    if (spec.chance(0.6)) st.pots(free[0], ground - 1, 2);
    return;
  }
  // patched together from what was lying around
  const y = ground - Math.round(h * 0.46);
  g.part((l) => {
    l.rect(3, y, w - 6, ground - y, "#7a5638");
    let x = 3;
    for (let k = 0; x < w - 3; k += 1) { const ww = Math.min(w - 3 - x, 5 + (hash8(k, salt, 1) % 7)); const c = k & 1 ? ramp(["#7a5638", "#9a6b3f", "#6e5a48"][hash8(k, salt, 2) % 3]) : SHEETS[hash8(k, salt, 3) % 6]; boards(l, x, y + (hash8(k, salt, 4) & 1), ww, ground - y - (hash8(k, salt, 4) & 1), c, k & 1 ? 3 : 4, !(k & 1)); x += ww; }
  });
  const free = door.x > cx ? [6, door.x - 3] : [door.x + door.w + 3, w - 6];
  if (free[1] - free[0] > 8) st.panes([{ x: Math.round((free[0] + free[1]) / 2) - 3, y: ground - 13, w: 6, h: 6 }], 0.8);
  st.doorHere({ frame: "#2b1c12" });
  const tall = spec.pick([-6, 6]);
  st.flue(tall > 0 ? w - 12 : 8, y - 8, 9);
  g.part((l) => leanRoof(l, 0, y - 12, w, 10, st.roof, { kind: "sheet", tall }));
  st.patches(1, y - 9, w - 2, 10, 1);
  for (const x of [Math.round(w * 0.3), Math.round(w * 0.66)]) ball(g, x, y - 5 + (tall > 0 ? 2 : 0), 2.6, 2, ["#1f1a1a", "#50545c", "#8b919b"]);
}

// ---------------------------------------------------------------- the port: painted boards, sheet roofs, containers

const PAINTS = ["#d5dde0", "#c8402e", "#2f6fa8", "#e0b84a", "#4f8f7a", "#e8a07a", "#7f93a8", "#f0ead8", "#8fc0c8", "#b85a6a"];
const PORT_DOORS = ["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#4a5560"];
const TAR = ["#241f24", "#3a3238", "#544a50"]; // boards painted against the salt
const DECK = ["#7a5a3a", "#a8835a", "#c8a67c"];

function portPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  if (kind === "hall") {
    const look = d.pick(["shed", "shed", "vault", "market"]);
    const n = look === "market" ? Math.floor((w - 8) / 19) : w > 104 ? 3 : 2;
    const at = look === "market" ? n >> 1 : d.int(0, n - 1);
    const step = (w - (look === "market" ? 8 : 0)) / n;
    const dw = look === "market" ? 13 : Math.min(24, Math.round(w / n) - 12);
    return { look, ground, n, at, step, door: { x: Math.round((look === "market" ? 4 : 0) + (at + 0.5) * step - dw / 2), y: ground - (look === "market" ? 18 : 21), w: dw, h: look === "market" ? 18 : 21 }, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "tower") {
    const look = d.pick(["boxes", "master", "master", "silo"]);
    if (look === "boxes") return { look, ground, door: { x: 6, y: ground - 13, w: 8, h: 13 }, foot: [wallFoot(2, w - 4, ground)] };
    if (look === "silo") return { look, ground, door: { x: Math.round(w / 2) - 5, y: ground - 14, w: 9, h: 14 }, foot: [wallFoot(3, w - 6, ground)] };
    return { look, ground, door: doorIn(d, 3, w - 6, ground, { doorH: 16 }), foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "block") {
    const look = d.pick(["row", "row", "home"]);
    if (look === "home") return { look, ground, door: doorIn(d, 3, w - 6, ground, { cell: 16, doorW: 11, doorH: 16 }), foot: [wallFoot(3, w - 6, ground)] };
    const n = Math.max(3, Math.round(w / 25));
    const at = d.int(0, n - 1);
    const step = (w - 6) / n;
    return { look, ground, n, step, at, door: { x: Math.round(3 + at * step + step * 0.28 - 4), y: ground - 14, w: 8, h: 14 }, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "farm") {
    const flip = d.chance(0.5);
    const hw = Math.round(w * 0.42);
    const hx = flip ? w - 3 - hw : 3;
    return { look: "farm", ground, flip, hw, hx, door: { x: hx + Math.round(hw * d.pick([0.25, 0.6])) - 4, y: ground - 14, w: 9, h: 14 }, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "hut") {
    const look = d.pick(["boat", "nets", "beach", "beach"]);
    return { look, ground, door: { x: look === "nets" ? d.pick([6, w - 14]) : Math.round(w / 2 - 4), y: ground - (look === "beach" ? 15 : 13), w: 8, h: 13 }, foot: [wallFoot(look === "nets" ? 4 : 3, look === "nets" ? w - 8 : w - 6, ground)] };
  }
  if (kind === "shop") return { look: d.pick(["eaves", "eaves", "front"]), ground, door: doorIn(d, 3, w - 6, ground, { cell: 20, doorW: 10 }), foot: [wallFoot(3, w - 6, ground)] };
  const look = w < 38 ? d.pick(["gable", "eaves", "walk"]) : d.pick(["eaves", "gable", "gable", "salt", "walk", "eaves"]);
  const side = w >= 42 && d.chance(0.55) ? d.pick([-1, 1]) : 0;
  const aw = side ? d.int(11, Math.min(18, Math.round(w * 0.34))) : 0;
  const main = { x: side < 0 ? 3 + aw : 3, w: w - 6 - aw };
  const porch = !side && w >= 36 && d.chance(0.45);
  return { look, ground: porch ? ground - 3 : ground, side, aw, porch, annex: side ? d.pick(["lean", "boat", "glass"]) : null, main, door: doorIn(d, main.x, main.w, porch ? ground - 3 : ground), foot: [wallFoot(3, w - 6, ground)] };
}

function portStyle(g, b, spec) {
  const paint = spec.pick(PAINTS);
  const pale = ["#d5dde0", "#f0ead8", "#8fc0c8"].includes(paint);
  const wall = ramp(paint, 0.3, 0.38);
  const roof = spec.pick([[b.roof[1], b.roof[0], b.roof[2]], [b.roof2[1], b.roof2[0], b.roof2[2]], ["#4a5560", "#66727c", "#8b979f"], ["#3f6a5a", "#578a74", "#7cac96"], ["#8a6a3a", "#b08d52", "#d0b074"], ["#7a3a30", "#a8523f", "#cc7a5a"]]);
  const white = "#f2f7f8";
  const trim = pale ? spec.pick(["#2f5fb3", "#3f8a6a", "#c8402e", "#4a5560"]) : white;
  const st = { wall, roof, white, trim, door: spec.pick(PORT_DOORS), upright: spec.chance(0.4), scaled: spec.chance(0.25) };
  st.fill = (l, x, y, w, h) => {
    if (st.scaled) slope(l, x, y, w, h, wall, { course: 4, tile: 4, seed: spec.salt, kind: "scale" }), l.rect(x + w - 2, y, 2, h, wall[0]);
    else boards(l, x, y, w, h, wall, 3, st.upright);
  };
  st.look = { frame: trim, glass: trim === white ? "#ffd978" : "#ffe9a8", dark: "#3f6f8a" };
  st.panes = (list, share = 0.4) => {
    for (const p of list) {
      litPane(g, spec, share, p, { ...st.look, sill: trim, curtain: p.w > 5 && hash8(p.x, p.y, spec.salt) > 150 ? "#f6efe0" : null });
      if (st.shutters && p.w < 9) for (const sx of [p.x - 4, p.x + p.w + 1]) { g.rect(sx, p.y - 1, 3, p.h + 2, st.shutters); for (let j = 1; j < p.h; j += 2) g.rect(sx, p.y + j, 3, 1, mix(st.shutters, "#1c1236", 0.3)); }
    }
  };
  st.ring = (cx, cy) => {
    g.part((l) => ring(l, cx, cy, 4.4, 4.4, "#e2604d", 2));
    for (const [dx, dy] of [[0, -3.5], [0, 3], [-3.5, 0], [3, 0]]) g.rect(Math.round(cx + dx - 0.5), Math.round(cy + dy - 0.5), 1, 1, white);
  };
  st.floats = (x, y) => {
    g.rect(x, y, 8, 1, "#8f6f3f");
    for (let j = 1; j < 9; j += 1) for (let i = (j & 1); i < 8; i += 2) g.px(x + i, y + j, "#c8a46a");
    for (const [i, c] of [[1, "#e2604d"], [4, "#ffcf4d"], [6, "#2f5fb3"]]) g.part((l) => ball(l, x + i + 0.5, y + 9.5, 1.6, 1.8, ramp(c)));
  };
  st.oars = (x, bottom) => { for (const [dx, c] of [[0, "#c8402e"], [4, "#2f5fb3"]]) { g.rect(x + dx + 1, bottom - 17, 1, 17, "#c8a67c"); g.rect(x + dx, bottom - 20, 3, 6, OUTLINE); g.rect(x + dx + 0, bottom - 19, 3, 4, c); g.rect(x + dx, bottom - 17, 3, 1, white); } };
  st.pots = (x, bottom) => g.part((l) => { l.rect(x, bottom - 6, 9, 6, DECK[1]); l.rect(x, bottom - 6, 9, 1, DECK[2]); for (let i = 1; i < 9; i += 2) l.rect(x + i, bottom - 5, 1, 4, "#4a3a2e"); }); // lobster pots
  st.fishBox = (x, bottom) => g.part((l) => { l.rect(x, bottom - 6, 9, 6, "#4f8fd0"); l.rect(x, bottom - 6, 9, 2, "#dff2fa"); l.px(x + 2, bottom - 6, "#8b979f"); l.px(x + 6, bottom - 5, "#8b979f"); });
  // what hangs on a piece of bare wall
  st.keep = (from, to, bottom) => {
    const { door } = spec.plan;
    for (const [a, z] of [[from, door.x - 4], [door.x + door.w + 3, to]]) {
      if (z - a < 9 || spec.chance(0.35)) continue;
      const x = spec.int(a, z - 9);
      st[spec.pick(["pots", "fishBox", "oars", "pots"])](x, bottom);
    }
  };
  st.sheet = (x, y, ww, hh, inset = 0, insetR = inset, tones3 = roof) => g.part((l) => {
    for (let j = 0; j < hh; j += 1) {
      const cut = Math.round(inset * (1 - j / hh));
      const cutR = Math.round(insetR * (1 - j / hh));
      for (let i = x + cut; i < x + ww - cutR; i += 1) {
        const m = (i - x) % 5;
        l.px(i, y + j, j < 2 ? tones3[2] : j > hh - 3 ? tones3[0] : m === 0 ? tones3[2] : m === 4 ? mix(tones3[1], tones3[0], 0.75) : j % 13 === 12 ? mix(tones3[1], tones3[0], 0.35) : tones3[1]);
      }
    }
  });
  st.stove = (x, y, tall) => {
    g.part((l) => { tube(l, x, y - tall, 4, tall, ramp("#8b979f")); l.rect(x - 1, y - tall - 2, 6, 2, "#4a5560"); });
    if (spec.smokes) smoke(g, x + 2, y - tall - 2);
  };
  st.doorHere = (look = {}) => doorway(g, spec.plan.door, st.door, { frame: trim, ...look });
  st.box = (x, y, cw, ch, color, tag) => g.part((l) => {
    const c = ramp(color, 0.32, 0.25);
    l.rect(x, y, cw, 4, c[2]);
    l.rect(x, y + 4, cw, ch - 4, c[1]);
    for (let i = x + 1; i < x + cw - 1; i += 3) l.rect(i, y + 6, 1, ch - 8, c[0]);
    l.rect(x, y + 4, cw, 1, c[0]);
    l.rect(x + cw - 1, y + 4, 1, ch - 4, c[0]);
    l.rect(x, y + ch - 1, cw, 1, c[0]);
    if (tag) { l.rect(x + 4, y + 8, textWidth(tag, "3x5") + 4, 7, c[1]); text(l, tag, x + 6, y + 9, white, { font: "3x5" }); }
  });
  return st;
}

function portTown(g, b, spec) {
  const st = portStyle(g, b, spec);
  ({ hall: portHall, tower: portTower, block: portBlock, farm: portFarm, hut: portHut, shop: portShop }[spec.kind] ?? portHouse)(g, b, spec, st);
}

function portHouse(g, b, spec, st) {
  const { w, h, plan: { look, ground, side, aw, annex, main, porch, door } } = spec;
  const { wall, roof, trim, white } = st;
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(40, Math.round(h * 0.57)) : Math.round(h * 0.48);
  const y = ground - wallH;
  const [mx, mw] = [main.x, main.w];
  const cx = mx + mw / 2;
  if (spec.chance(0.4)) st.shutters = trim === white ? spec.pick(["#2f5fb3", "#3f8a6a", "#4a5560"]) : trim;
  if (side) {
    const ax = side < 0 ? 3 : w - 3 - aw;
    const ah = Math.round(Math.min(wallH * 0.8, 25));
    const ay = ground - ah;
    if (annex === "glass") { // a veranda of glass, to look at the sea in any weather
      g.part((l) => { l.rect(ax, ay, aw, ah, "#8fd0dc"); for (let i = 0; i < aw; i += 5) l.rect(ax + i, ay, 1, ah, white); l.rect(ax + aw - 1, ay, 1, ah, white); l.rect(ax, ay + 7, aw, 1, white); l.rect(ax, ground - 8, aw, 8, wall[1]); l.rect(ax, ground - 8, aw, 1, white); });
      g.part((l) => { ball(l, ax + aw * 0.4, ground - 10, 2.6, 3, ramp("#4f8f5a"), 0.8, 2); });
    } else {
      g.part((l) => boards(l, ax, ay, aw, ah, annex === "boat" ? TAR : wall, 3, annex === "boat"));
      if (annex === "boat" && aw > 11) { // the boat lives next door
        g.rect(ax + 2, ground - 15, aw - 4, 15, "#1a2230");
        g.part((l) => { for (let j = 0; j < 7; j += 1) l.rect(ax + 3 + (j >> 1), ground - 9 + j, aw - 6 - (j >> 1) * 2, 1, j < 2 ? white : st.door); }, { outline: "#1a2230" });
        g.rect(ax + 2, ground - 2, aw - 4, 2, DECK[0]);
      } else st.panes([{ x: ax + (aw >> 1) - 2, y: ay + 8, w: 5, h: 6 }]);
    }
    g.part((l) => leanRoof(l, ax - 2, ay - 6, aw + 4, 6, annex === "glass" ? ["#8b979f", "#dfe8ec", "#ffffff"] : roof, { kind: "sheet", tall: side < 0 ? 4 : -4 }));
  }
  const windows = (top) => layout(door, mx, ground - (ground - top), mw, ground - top, floors, { winW: st.shutters ? 5 : 7, winH: 7 }).wins;
  if (look === "gable" || look === "walk") {
    const rise = Math.min(14, Math.round(mw * 0.27));
    const top = Math.max(look === "walk" ? 19 : 12, y - rise);
    g.part((l) => gableWall(l, cx, top, mw / 2, rise, ground, st.fill));
    st.panes(windows(Math.max(y, top + rise + 1)));
    // a round window up there
    if (spec.chance(0.6)) g.part((l) => ball(l, cx, top + rise * 0.66, 3.6, 3.6, ["#3f6f8a", "#58b0c8", "#dff2fa"]), { outline: trim });
    else { stroke(g, cx - 4, top + rise * 0.6 + 3, cx, top + 5, trim); stroke(g, cx + 4, top + rise * 0.6 + 3, cx, top + 5, trim); g.rect(Math.round(cx) - 5, top + Math.round(rise * 0.6) + 3, 10, 1, trim); }
    if (floors === 2) g.rect(mx + 1, Math.round(ground - wallH / 2), mw - 2, 1, trim);
    st.doorHere();
    g.part((l) => gableRoof(l, cx, top, mw / 2 + 2, rise + 1, Math.max(8, top - (look === "walk" ? 9 : 3)), roof, { seed: spec.salt, course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
    if (look === "walk") { // a rail on the roof, where they waited for the ships
      const rw = Math.min(20, Math.round(mw * 0.5));
      g.part((l) => { l.rect(Math.round(cx - rw / 2), 8, rw, 5, wall[1]); l.rect(Math.round(cx - rw / 2), 8, rw, 1, wall[2]); });
      for (let i = 0; i < rw; i += 3) g.rect(Math.round(cx - rw / 2) + i, 3, 1, 5, white);
      g.rect(Math.round(cx - rw / 2), 3, rw, 1, white);
      if (spec.chance(0.5)) { g.rect(Math.round(cx) - 1, 4, 2, 4, "#2f3a5a"); g.rect(Math.round(cx) - 1, 2, 2, 2, "#e8b48a"); }
    }
    if (look === "gable" && spec.chance(0.7)) st.stove(Math.round(cx + mw * 0.24), top + 1, 9);
  } else {
    g.part((l) => st.fill(l, mx, y - 1, mw, wallH + 1));
    for (const x of [mx, mx + mw - 2]) g.rect(x, y, 2, wallH, trim);
    if (floors === 2) g.rect(mx + 1, Math.round(ground - wallH / 2), mw - 2, 1, trim);
    st.panes(windows(y));
    st.doorHere();
    const salt = look === "salt" ? Math.round(mw * 0.3) : spec.int(0, 3);
    st.sheet(mx - 3, 7, mw + 6, y - 6, salt, look === "salt" ? 0 : salt);
    const what = spec.int(0, 2);
    if (what === 0 && y > 22) { // a dormer with its own little gable
      const dx = Math.round(cx + spec.int(-5, 5));
      g.part((l) => gableWall(l, dx, y - 17, 6, 5, y - 3, (s, ...at) => boards(s, ...at, wall, 3)));
      st.panes([{ x: dx - 2, y: y - 11, w: 5, h: 5 }]);
      g.part((l) => gableRoof(l, dx, y - 17, 7.5, 6, 4, roof, { course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 1 }));
    } else if (what === 1) g.part((l) => { const x = Math.round(cx - 4); l.rect(x, Math.round(7 + (y - 7) * 0.4), 9, 6, "#9fd3e4"); l.rect(x, Math.round(7 + (y - 7) * 0.4), 9, 1, white); });
    if (spec.chance(0.65)) st.stove(spec.chance(0.5) ? mx + mw - 12 : mx + 7, 13, 9);
    else if (spec.chance(0.6)) chimneyStack(g, spec.chance(0.5) ? mx + mw - 13 : mx + 6, 4, 7, Math.max(9, Math.round(y * 0.4)), ramp("#b06a50"));
  }
  if (porch) { // a deck above the sand, posts, a rail, a bench
    g.part((l) => { l.rect(3, ground, w - 6, 3, DECK[1]); l.rect(3, ground, w - 6, 1, DECK[2]); for (let i = 7; i < w - 4; i += 6) l.rect(i, ground + 1, 1, 2, DECK[0]); });
    const py = ground - 21;
    for (const x of [3, w - 5, ...(w > 48 ? [door.x > w / 2 ? Math.round(w * 0.36) : Math.round(w * 0.64)] : [])]) { g.rect(x - 1, py, 4, 21, OUTLINE); g.rect(x, py, 2, 21, trim === white ? white : "#e8eef0"); }
    for (const [a, z] of [[5, door.x - 3], [door.x + door.w + 3, w - 5]]) if (z - a > 5) { g.rect(a, ground - 7, z - a, 1, white); for (let i = a + 1; i < z; i += 3) g.rect(i, ground - 6, 1, 6, white); }
    st.sheet(0, py - 5, w, 7, 2);
    g.rect(door.x - 2, ground + 2, door.w + 4, 1, "#d8c4a0");
  } else {
    st.keep(mx + 3, mx + mw - 3, ground);
    const rx = door.x > cx ? door.x - 9 : door.x + door.w + 9;
    if (spec.chance(0.6) && !windows(y).some((p) => !p.floor && Math.abs(p.x + p.w / 2 - rx) < 9) && rx > mx + 6 && rx < mx + mw - 6) st.ring(rx, ground - 14);
    if (spec.chance(0.4)) g.part((l) => leanRoof(l, door.x - 4, door.y - 6, door.w + 8, 4, roof, { kind: "sheet" }));
  }
}

function portShop(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { trim, white, wall, roof } = st;
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  const wallH = floors === 2 ? Math.min(40, Math.round(h * 0.57)) : Math.round(h * 0.5);
  const y = ground - wallH;
  const plan = layout(door, 3, y, w - 6, wallH, floors, { cell: 20, wide: 14, winW: 7 });
  let signY = h - 34;
  if (look === "front") {
    const rise = Math.min(15, Math.round(w * 0.2));
    const top = Math.max(12, y - rise);
    g.part((l) => gableWall(l, w / 2, top, w / 2 - 3, rise, ground, st.fill));
    g.part((l) => gableRoof(l, w / 2, top, w / 2 - 0.5, rise + 1, Math.max(8, top - 3), roof, { seed: spec.salt, course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
    signY = Math.max(top + 9, h - 38);
  } else {
    g.part((l) => st.fill(l, 3, y - 1, w - 6, wallH + 1));
    for (const x of [3, w - 5]) g.rect(x, y, 2, wallH, trim);
    st.sheet(0, spec.int(3, 6), w, y - 2, spec.int(0, 3));
    if (spec.chance(0.6)) st.stove(spec.chance(0.5) ? w - 13 : 8, 12, 9);
    if (spec.chance(0.5)) { // what they sell, on the roof, for ships far out
      const cx = Math.round(w / 2);
      const c = ramp(spec.pick(["#e2604d", "#4f8fd0", "#ffcf4d"]));
      for (const x of [cx - 7, cx + 6]) g.rect(x, 9, 2, 8, "#4a5560");
      g.part((l) => { ball(l, cx - 1, 7, 9, 5, c); poly(l, [[cx + 6, 7], [cx + 12, 2], [cx + 12, 12]], c[1]); l.rect(cx - 7, 5, 2, 2, white); l.px(cx - 6, 6, OUTLINE); });
    }
  }
  st.panes(plan.wins.filter((p) => p.floor && look !== "front"));
  st.doorHere();
  const [ca, cb] = clothOf(b, spec);
  const goods = goodsOf(b, spec);
  for (const p of plan.wins) if (p.floor === 0) {
    shine(g, "shop", [p.x, h - 16, p.w, 9], (on) => {
      pane(g, p.x, h - 16, p.w, 9, { frame: trim, lit: on, glass: clocked ? "#ffefc4" : "#dff2fa", dark: "#3f6f8a", bars: false });
      for (let i = 1; i < p.w - 2; i += 4) {
        const c = gleam(goods[(i >> 2) % 3], mix(goods[(i >> 2) % 3], "#2a3a50", 0.45));
        g.rect(p.x + i, h - 10 - ((i >> 2) & 1), 3, 2, c);
        g.px(p.x + i + 3, h - 10 - ((i >> 2) & 1), c);
      }
    });
  }
  g.part((l) => awning(l, 1, h - 24, w - 2, 7, ca, cb, 5));
  const label = tradeOf(spec, SHOP_SIGNS.harbor);
  spec.trade = label;
  const sw = textWidth(label, "3x5") + 10;
  g.part((l) => { l.rect(Math.round(w / 2 - sw / 2), signY, sw, 9, "#234a8e"); l.rect(Math.round(w / 2 - sw / 2), signY, sw, 1, "#ffcf4d"); });
  litText(g, label, w / 2, signY + 2, white, sw - 2);
  if (spec.chance(0.5)) st.fishBox(door.x > w / 2 ? 5 : w - 15, ground);
}

function portTower(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { white, roof, wall, trim } = st;
  if (look === "boxes") {
    // boxes from everywhere, as high as the crane reaches
    const colors = ["#c8402e", "#2f5fb3", "#3f8a6a", "#e0a63a", "#7f93a8", "#d5dde0", "#e07a3a"];
    const rows = Math.max(4, Math.floor((h - 16) / 19));
    const rh = (h - 14) / rows;
    const tags = ["LX 04", "MAERA", "NORD", "KITO", "OSLO", "77-B"];
    for (let r = rows - 1; r >= 0; r -= 1) {
      const y = Math.round(ground - (r + 1) * rh);
      const split = r && hash8(r, spec.salt, 3) > 150 && r < rows - 1;
      const shift = r === rows - 1 ? spec.int(0, 8) : 0;
      if (split) {
        st.box(2, y, (w >> 1) - 3, Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 1) % 7], null);
        st.box((w >> 1) + 1, y, w - 3 - (w >> 1), Math.ceil(rh) + 1, colors[hash8(r, spec.salt, 2) % 7], null);
      }
      else st.box(2 + shift, y, w - 4 - shift, r ? Math.ceil(rh) + 1 : ground - y, colors[hash8(r, spec.salt, 1) % 7], r ? tags[hash8(r, spec.salt, 4) % tags.length] : null);
      if (r > 1 && hash8(r, spec.salt, 5) > 130) st.panes([{ x: w - 19 - (hash8(r, spec.salt, 6) & 3), y: y + 8, w: 8, h: 6 }], 0.8); // somebody moved in up here too
    }
    // somebody lives in the lowest one
    doorway(g, door, "#4a5560", { frame: OUTLINE });
    st.panes([{ x: w - 20, y: h - 12, w: 9, h: 6 }], 0.9);
    g.part((l) => {
      l.rect(w - 6, 12, 1, h - 14, "#8b9698");
      l.rect(w - 3, 12, 1, h - 14, "#8b9698");
      for (let y = 14; y < h - 3; y += 4) l.rect(w - 6, y, 4, 1, "#c3cbca");
    });
    return;
  }
  if (look === "silo") {
    // three silos for grain, painted by somebody from far away
    const top = 20;
    const sw = (w - 6) / 3;
    const pale = ramp(spec.pick(["#e4e0d4", "#d8dfe2", "#efe2c8"]), 0.26, 0.4);
    const sea = spec.pick([["#2f6fa8", "#4fb0c8", "#f0b84a"], ["#3f8a6a", "#7cc0a0", "#e2604d"], ["#8a4a7a", "#e08a7a", "#ffcf4d"]]);
    g.part((l) => { l.rect(Math.round(w * 0.2), 7, Math.round(w * 0.6), 9, wall[1]); l.rect(Math.round(w * 0.2), 5, Math.round(w * 0.6), 3, roof[1]); l.rect(Math.round(w * 0.2), 5, Math.round(w * 0.6), 1, roof[2]); });
    st.panes([{ x: Math.round(w / 2) - 7, y: 10, w: 5, h: 4 }, { x: Math.round(w / 2) + 2, y: 10, w: 5, h: 4 }], 0.8);
    g.part((l) => {
      for (let x = 3; x < w - 3; x += 1) {
        const u = ((x - 3 + 0.5) % sw) / sw;
        const dx = u * 2 - 1;
        const up = Math.round(Math.sqrt(Math.max(0, 1 - dx * dx)) * 4);
        const shade = dx < -0.72 ? 0 : dx < -0.2 ? 2 : dx < 0.5 ? 1 : 0;
        for (let y = top - up; y < ground - 18; y += 1) {
          // a wave, a sun, a whale: one picture across all three
          const v = (y - top) / (ground - 18 - top);
          const wave = 0.56 + Math.sin(x * 0.16 + spec.salt) * 0.05;
          const sun = Math.hypot(x - w * 0.66, y - (top + (ground - 18 - top) * 0.34)) < w * 0.17;
          const whale = v > wave + 0.06 && Math.hypot((x - w * 0.42) / (w * 0.27), (v - wave - 0.2) / 0.11) < 1;
          let c = v > wave + 0.02 ? sea[0] : v > wave - 0.05 ? white : sun ? sea[2] : v > 0.12 ? mix(pale[1], sea[1], 0.45) : pale[1];
          if (v > wave + 0.02 && (y + Math.round(Math.sin(x * 0.4) * 1.5)) % 9 === 0) c = sea[1];
          if (whale) c = (v - wave - 0.2) / 0.11 > 0.35 ? white : mix(sea[0], "#14203a", 0.5);
          l.px(x, y, shade === 2 ? mix(c, "#ffffff", 0.22) : shade === 0 ? mix(c, "#2b3a5a", 0.3) : c);
        }
        l.px(x, top - up, pale[2]);
      }
    });
    g.rect(Math.round(w * 0.2) + 3, Math.round(top + (ground - 18 - top) * 0.72), 2, 1, white);
    g.part((l) => { boards(l, 3, ground - 19, w - 6, 19, wall, 3); l.rect(2, ground - 22, w - 4, 4, roof[1]); l.rect(2, ground - 22, w - 4, 1, roof[2]); });
    st.panes([{ x: 7, y: ground - 13, w: 7, h: 6 }, { x: w - 14, y: ground - 13, w: 7, h: 6 }], 0.6);
    st.doorHere();
    return;
  }
  // the harbour master's tower
  const cx = w / 2;
  const headY = 14;
  const base = h - 30;
  g.part((l) => { boards(l, Math.round(cx) - 11, headY + 20, 22, h - 1 - headY - 20, ramp(white, 0.24, 0.5), 7); });
  const band = spec.pick(["#c8402e", "#2f5fb3", "#3f8a6a"]);
  for (let y = headY + 34, k = 0; y < base - 6; y += 15, k += 1) {
    g.rect(Math.round(cx) - 11, y - 7, 22, 4, k & 1 ? band : roof[1]);
    st.panes([{ x: Math.round(cx) - 3, y, w: 6, h: 6 }]);
  }
  g.part((l) => {
    boards(l, 3, base, w - 6, 29, wall, 3);
    l.rect(2, base - 5, w - 4, 6, roof[1]);
    l.rect(2, base - 5, w - 4, 1, roof[2]);
    l.rect(2, base, w - 4, 1, roof[0]);
  });
  st.panes(layout(door, 3, base, w - 6, 29, 1, { winW: 7, winH: 8 }).wins, 0.5);
  st.doorHere();
  // glass all round, a gallery, the aerials
  g.part((l) => {
    l.rect(5, headY + 17, w - 10, 4, "#8b9698");
    l.rect(5, headY + 17, w - 10, 1, white);
    for (let x = 6; x < w - 5; x += 4) l.rect(x, headY + 13, 1, 4, "#c3cbca");
  });
  g.part((l) => {
    const awake = clocked && power; // somebody watches the harbour all night
    mark(g, "night", [9, headY + 4, w - 18, 13]);
    l.rect(9, headY + 4, w - 18, 13, awake ? "#ffd890" : "#58b0c8");
    for (let x = 9; x < w - 9; x += 7) l.rect(x, headY + 4, 1, 13, white);
    l.rect(9, headY + 4, w - 18, 2, awake ? "#fff4cc" : "#bfe6f5");
  });
  for (let x = 12; x < w - 12; x += 7) stroke(g, x, headY + 14, x + 3, headY + 8, "#dff2fa");
  g.part((l) => { l.rect(6, headY - 2, w - 12, 6, roof[1]); l.rect(6, headY - 2, w - 12, 2, roof[2]); l.rect(6, headY + 3, w - 12, 1, roof[0]); });
  const mid = Math.round(cx) - 1;
  g.rect(mid, 1, 1, headY - 3, "#4a5560");
  g.flip(mid - 5, 0, 11, 9, 4, (k) => { // the radar turns
    g.rect(mid - 4 + k, 6, 9 - k * 2, 2, white);
    g.rect(mid, 0, 1, 2, k > 1 ? gleam("#ff5a4a", "#8a2a1e") : "#8a2a1e");
  });
  mark(g, "always", [mid - 1, 0, 3, 3]);
}

function portHall(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, n, at, step } } = spec;
  const { white, wall, roof, trim } = st;
  if (look === "market") {
    // the fish market: a hall of arches, ice and silver inside, a little tower with a bell
    const brick = ramp(spec.pick(["#a05a44", "#c88a5a", "#b8705a"]));
    const wy = Math.min(Math.round(h * 0.5), ground - 38);
    const cx = Math.round(w / 2);
    st.sheet(1, 16, w - 2, wy - 14, 6);
    g.part((l) => { boards(l, cx - 8, 7, 16, 16, ramp(white, 0.24, 0.5), 3); l.rect(cx - 3, 11, 6, 8, "#3f6f8a"); ball(l, cx, 15, 2, 2.4, ramp("#e0b23f")); });
    g.part((l) => { for (let j = 0; j < 7; j += 1) l.rect(cx - 1 - Math.round(j * 1.35), 2 + j, 2 + Math.round(j * 1.35) * 2, 1, j < 5 ? roof[1] : roof[0]); });
    g.part((l) => brickwork(l, 3, wy - 1, w - 6, h - wy, brick, spec.salt));
    g.part((l) => { l.rect(2, wy - 3, w - 4, 4, "#e8dcc4"); });
    for (let k = 0; k < n; k += 1) {
      const x = Math.round(4 + (k + 0.5) * step - 6.5);
      const y = ground - 18;
      g.rect(x - 1, y - 1, 15, 19, "#e8dcc4"); g.rect(x, y - 3, 13, 2, "#e8dcc4"); g.rect(x + 3, y - 4, 7, 1, "#e8dcc4");
      g.rect(x, y, 13, 18, "#243444"); g.rect(x + 1, y - 2, 11, 2, "#243444"); g.rect(x + 4, y - 3, 5, 1, "#243444");
      g.rect(x + 5, y - 1, 3, 3, gleam("#ffe9a8", "#6a7480"));
      if (k === at) { g.rect(x, y + 6, 13, 12, "#3a5468"); g.rect(x + 6, y + 6, 1, 12, "#243444"); g.rect(x + 1, y + 7, 5, 4, "#8fd0dc"); g.rect(x + 7, y + 7, 5, 4, "#8fd0dc"); continue; }
      g.rect(x, ground - 8, 13, 5, "#dff2fa"); g.rect(x, ground - 3, 13, 3, "#4f8fd0");
      for (let i = 1; i < 12; i += 4) { const c = ["#8b9fb0", "#e8a07a", "#c8d4dc"][(i + k + spec.salt) % 3]; g.rect(x + i, ground - 7 + (i & 2 ? 2 : 0), 3, 1, c); g.px(x + i + 3, ground - 7 + (i & 2 ? 2 : 0), mix(c, "#2b3a5a", 0.4)); }
    }
    g.part((l) => awning(l, 2, ground - 28, w - 4, 6, "#2f5fb3", white, 5));
    signText(g, "FISH MARKET", cx, wy + 3, "#fff6dc", w - 20);
    return;
  }
  // a warehouse on the quay: numbers as tall as a man, doors as wide as a truck
  const wy = Math.round(h * 0.46);
  const metal = spec.chance(0.6);
  g.part((l) => (metal ? boards(l, 3, wy - 1, w - 6, h - wy, wall, 4, true) : brickwork(l, 3, wy - 1, w - 6, h - wy, ramp(spec.pick(["#a05a44", "#8a5a4a", "#b8785a"])), spec.salt)));
  if (look === "vault") { // an arched roof
    g.part((l) => {
      for (let i = 0; i < w; i += 1) {
        const lift = Math.round(Math.sqrt(1 - ((i + 0.5 - w / 2) / (w / 2)) ** 2) * 13);
        for (let j = 18 - lift; j < wy + 2; j += 1) l.px(i, j, i % 6 === 0 ? roof[2] : i % 6 === 5 ? mix(roof[1], roof[0], 0.7) : j < 20 - lift ? roof[2] : j > wy - 1 ? roof[0] : i > w * 0.8 ? mix(roof[1], roof[0], 0.4) : roof[1]);
      }
    });
    for (const u of [0.25, 0.5, 0.75]) g.part((l) => {
      l.rect(Math.round(w * u) - 6, Math.round(wy * 0.45), 12, 8, "#9fd3e4");
      l.rect(Math.round(w * u) - 6, Math.round(wy * 0.45), 12, 1, white);
    });
  } else { st.sheet(0, 7, w, wy - 4, spec.int(0, 6)); for (const u of [0.2, 0.5, 0.8]) g.part((l) => { l.rect(Math.round(w * u) - 4, 4, 8, 9, "#8b979f"); l.rect(Math.round(w * u) - 5, 3, 10, 3, "#c3cbca"); }); }
  for (let k = 0; k < n; k += 1) {
    const dw = door.w;
    const dx = Math.round((k + 0.5) * step - dw / 2);
    const open = k === at;
    g.rect(dx - 1, h - 23, dw + 2, 22, OUTLINE);
    g.rect(dx, h - 22, dw, 21, open ? "#2a3440" : "#9aa6a8");
    if (open) {
      g.rect(dx, h - 22, dw, 4, "#9aa6a8");
      g.rect(dx + 2, h - 17, dw - 4, 1, gleam("#ffe9a8", "#5a6674"));
      g.part((l) => { l.rect(dx + 3, h - 10, 8, 9, "#b89a6a"); l.rect(dx + 11, h - 8, 8, 7, "#9a7a4a"); l.rect(dx + 5, h - 15, 7, 6, "#4f8fd0"); });
    }
    else for (let j = 2; j < 21; j += 3) g.rect(dx, h - 22 + j, dw, 1, "#7f8c90");
    for (let i = 0; i < dw; i += 1) g.px(dx + i, h - 24, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
    text(g, String(((spec.salt + k) % 9) + 1), dx + (dw >> 1) - 2, wy + 5, metal ? trim : white);
  }
}

function portBlock(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, n, step, at }, salt } = spec;
  const { white } = st;
  if (look === "row") {
    // narrow houses shoulder to shoulder, each in its own colour, each with its own top
    const used = [];
    for (let k = 0; k < n; k += 1) {
      const x0 = Math.round(3 + k * step);
      const x1 = Math.round(3 + (k + 1) * step);
      const ww = x1 - x0;
      let color = spec.pick(PAINTS);
      while (color === used[k - 1]) color = spec.pick(PAINTS);
      used.push(color);
      const wall = ramp(color, 0.3, 0.38);
      const top = 9 + spec.int(0, 14);
      const roof = spec.pick([["#7a3a30", "#a8523f", "#cc7a5a"], ["#4a5560", "#66727c", "#8b979f"], ["#3f4f7a", "#5a6f9f", "#86a0c8"]]);
      const style = spec.int(0, 2);
      const cx = x0 + ww / 2;
      const rise = Math.round(ww * 0.55);
      if (style !== 1) chimneyStack(g, k & 1 ? x0 + 2 : x1 - 9, top + 1, 6, rise + 6, ramp("#b06a50"));
      const shape = (x) => { const u = Math.abs(x + 0.5 - cx) / (ww / 2); return Math.round(style === 1 ? top + 6 + (Math.abs(x - cx) < ww * 0.24 ? -5 : 0) : style === 2 ? top + Math.floor((u * rise) / 4) * 4 : top + u * rise); };
      g.part((l) => cutWall(l, x0, x1, shape, ground, (s, ...a) => (k + salt) & 1 ? boards(s, ...a, wall, 3) : plaster(s, ...a, wall, salt + k)));
      const trim = color === "#d5dde0" || color === "#f0ead8" ? "#4a5560" : white;
      for (let x = x0; x < x1; x += 1) g.rect(x, shape(x), 1, 2, style ? "#f2f7f8" : x < cx ? roof[2] : roof[1]);
      if (style === 0) for (let x = x0; x < x1; x += 1) g.rect(x, shape(x) + 2, 1, 1, roof[0]);
      const wy = top + rise + 3;
      const floors = Math.max(3, Math.round((ground - wy) / 19));
      const fh = (ground - wy) / floors;
      for (let f = 0; f < floors; f += 1) for (const c of [0.28, 0.72]) {
        const x = Math.round(x0 + ww * c) - 3;
        const y = Math.round(ground - fh * f - fh / 2 - 3.5);
        if (!f && c < 0.5) continue;
        litPane(g, spec, 0.5, { x, y, w: ww > 22 ? 6 : 5, h: 7 }, { frame: trim, glass: trim === white ? "#ffd978" : "#ffe9a8", dark: "#3f6f8a", sill: trim });
        if (f && hash8(x, f, salt) > 185) flowerBox(g, x - 1, y + 8, 7, x + f, "#f2f7f8");
      }
      litPane(g, spec, 0.5, { x: Math.round(cx) - 2, y: top + Math.round(rise * 0.62), w: 4, h: 5 }, { frame: trim, glass: "#ffd978", dark: "#3f6f8a", bars: false });
      const dr = { x: Math.round(x0 + step * 0.28 - 4), y: ground - 14, w: 8, h: 14 };
      doorway(g, k === at ? door : dr, PORT_DOORS[(k + salt) % 5], { frame: trim, step: "#d8d2c4" });
      if (k) g.rect(x0, Math.max(shape(x0), 0) + 1, 1, ground - shape(x0) - 1, OUTLINE);
    }
    return;
  }
  // the sailors' home: white, round corners, balconies like decks, a whale on the wall
  const top = 14;
  const wall = ramp(spec.pick(["#eef3f4", "#f6ecd8", "#d8eaee"]), 0.18, 0.5);
  const blue = spec.pick(["#2f5fb3", "#3f8a9a", "#c8402e"]);
  st.box(Math.round(w * 0.6), 4, 15, 13, "#d5dde0");
  g.rect(Math.round(w * 0.24), 2, 1, 13, "#8b9698");
  g.flip(Math.round(w * 0.24) + 1, 2, 11, 8, 4, (k) => { for (let i = 0; i < 9; i += 1) { const y = 3 + Math.round(Math.sin((i + k * 2) * 0.8)); g.rect(Math.round(w * 0.24) + 1 + i, y, 1, 5, i % 4 < 2 ? blue : white); } });
  g.part((l) => { l.rect(3, top + 7, w - 6, ground - top - 7, wall[1]); l.rect(3, top, w - 6, 8, mix(wall[1], "#8fa8b4", 0.5)); l.rect(3, top, w - 6, 2, white); l.rect(3, top + 7, w - 6, 1, white); l.rect(w - 6, top + 8, 3, ground - top - 8, wall[0]); });
  const wy = top + 9;
  const floors = Math.max(4, Math.round((ground - wy) / 20));
  const fh = (ground - wy) / floors;
  const plan = layout(door, 3, wy, w - 6, ground - wy, floors, { cell: 16, winW: 8, winH: 7 });
  const right = spec.chance(0.5);
  for (const p of plan.wins) litPane(g, spec, 0.55, p, { frame: "#8b9698", glass: "#ffd978", dark: "#3f6f8a", curtain: hash8(p.x, p.y, salt) > 140 ? "#f6efe0" : null });
  for (let f = 1; f < floors; f += 1) {
    const y = Math.round(ground - fh * f) - 1;
    const [bx, bw] = right ? [Math.round(w * 0.42), w - 5 - Math.round(w * 0.42)] : [5, Math.round(w * 0.58) - 4];
    g.rect(4, y, w - 8, 1, wall[0]);
    g.part((l) => { l.rect(bx, y - 1, bw, 2, white); });
    g.rect(bx, y - 6, bw, 1, blue);
    for (let i = 0; i < bw; i += 3) g.rect(bx + i, y - 5, 1, 4, mix(blue, "#ffffff", 0.35));
    for (let i = 3; i < bw - 6; i += 9) { const m = hash8(i, f, salt); if (m > 170) for (let q = 0; q < 2; q += 1) g.rect(bx + i + q * 4, y - 6, 3, 5, ["#e2604d", "#ffcf4d", "#4f8fd0", "#f6efe0"][(m + q) & 3]); else if (m < 50) flowerBox(g, bx + i, y - 7, 6, i + f, blue); }
  }
  st.doorHere({ frame: "#8b9698" });
  g.part((l) => { l.rect(door.x - 5, door.y - 5, door.w + 10, 3, blue); });
  st.ring(door.x > w / 2 ? door.x - 11 : door.x + door.w + 11, ground - 10);
}

// The fish farm: a smokehouse, racks where the catch dries in the wind, a pool that bubbles.
function portFarm(g, b, spec, st) {
  const { w, h, plan: { ground, flip, hw, hx, door }, salt } = spec;
  const { white, roof } = st;
  const cx = hx + hw / 2;
  const top = 15;
  const rise = Math.round(hw * 0.36);
  st.stove(Math.round(cx) - 2, top + 3, 9);
  g.part((l) => gableWall(l, cx, top, hw / 2, rise, ground, (s, ...a) => boards(s, ...a, spec.chance(0.5) ? TAR : ramp("#b8483a"), 3, true)));
  st.panes([{ x: Math.round(cx) - 3, y: top + 11, w: 6, h: 6 }, { x: door.x > cx ? hx + 4 : hx + hw - 10, y: ground - 13, w: 6, h: 6 }], 0.6);
  doorway(g, door, st.door, { frame: white });
  g.part((l) => gableRoof(l, cx, top, hw / 2 + 2, rise + 1, 10, roof, { seed: salt, course: 5, barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
  const x0 = flip ? 3 : hx + hw + 1;
  const x1 = flip ? hx - 1 : w - 3;
  const ww = x1 - x0;
  // the pool, on a wall of boards you can't step over
  g.part((l) => { l.rect(x0, ground - 11, ww, 11, DECK[1]); l.rect(x0, ground - 11, ww, 2, DECK[2]); for (let i = 0; i < ww; i += 5) l.rect(x0 + i, ground - 9, 1, 9, DECK[0]); });
  g.part((l) => { l.rect(x0 + 1, ground - 24, ww - 2, 14, "#2f7fa8"); l.rect(x0 + 1, ground - 24, ww - 2, 2, "#1f5a80"); });
  g.flip(x0 + 2, ground - 22, ww - 4, 11, 4, (k) => {
    for (let j = 0; j < 3; j += 1) g.rect(x0 + 3 + ((j * 11 + k * 2) % Math.max(1, ww - 10)), ground - 20 + j * 3, 5, 1, "#7cc8dc");
    const fx = x0 + 4 + ((salt + k * 2) % Math.max(1, ww - 12));
    g.rect(fx, ground - 15, 4, 2, "#ff9a5a"); g.px(fx - 1, ground - 16, "#ff9a5a"); g.px(fx - 1, ground - 13, "#ff9a5a");
  });
  // racks above it, the catch in the wind
  for (const x of [x0 + 2, x1 - 4]) { g.rect(x - 1, ground - 45, 4, 26, OUTLINE); g.rect(x, ground - 44, 2, 25, DECK[1]); }
  for (const y of [ground - 44, ground - 34]) {
    g.rect(x0 + 1, y - 1, ww - 2, 3, OUTLINE); g.rect(x0 + 1, y, ww - 2, 1, DECK[2]);
    for (let i = x0 + 6; i < x1 - 6; i += 4) { const c = hash8(i, y, salt) & 1 ? "#c8d4dc" : "#e8a07a"; g.rect(i, y + 1, 2, 5, c); g.px(i, y + 6, mix(c, "#2b3a5a", 0.4)); g.px(i + 1, y + 2, mix(c, "#2b3a5a", 0.5)); }
  }
  if (spec.chance(0.7)) st.floats(flip ? x0 + 4 : x1 - 12, ground - 12);
}

function portHut(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { white } = st;
  const cx = w / 2;
  if (look === "boat") {
    // a boat that will not sail again, upside down on low walls
    const c = ramp(spec.pick(["#c8402e", "#2f5fb3", "#3f8a6a", "#e0b84a", "#4a5560"]), 0.36, 0.3);
    const wy = ground - 15;
    st.stove(w - 14, 13, 7);
    g.part((l) => boards(l, 3, wy, w - 6, 15, spec.chance(0.5) ? TAR : ramp("#a8835a"), 3, true));
    g.part((l) => {
      for (let x = 0; x < w; x += 1) {
        const u = Math.abs(x + 0.5 - cx) / cx;
        const y0 = Math.round(10 + u ** 2.6 * (wy - 13));
        for (let y = y0; y < wy + 2; y += 1) { const v = (y - y0) / Math.max(1, wy + 2 - y0); l.px(x, y, y > wy - 2 ? white : (y - 10) % 5 === 4 ? c[0] : v < 0.25 ? c[2] : u > 0.7 && x > cx ? c[0] : c[1]); }
      }
      l.rect(3, 8, w - 6, 2, c[0]);
    });
    const free = door.x - 6;
    if (free > 5) st.panes([{ x: 6, y: ground - 11, w: Math.min(6, free - 2), h: 5 }, { x: w - 6 - Math.min(6, free - 2), y: ground - 11, w: Math.min(6, free - 2), h: 5 }], 0.7);
    st.doorHere();
    if (spec.chance(0.5)) st.ring(cx, wy - 7);
    return;
  }
  if (look === "nets") {
    // tall and black, for the nets to hang in
    const top = 11;
    g.part((l) => gableWall(l, cx, top, w / 2 - 4, 9, ground, (s, ...a) => boards(s, ...a, TAR, 3)));
    g.rect(Math.round(cx) - 4, top + 11, 8, 8, "#120f14"); g.rect(Math.round(cx) - 3, top + 12, 6, 7, "#c8a46a"); for (let j = 0; j < 7; j += 1) for (let i = j & 1; i < 6; i += 2) g.px(Math.round(cx) - 3 + i, top + 12 + j, "#6e5638");
    st.panes([{ x: door.x > cx ? 7 : w - 13, y: ground - 13, w: 6, h: 6 }], 0.6);
    st.doorHere({ frame: white });
    g.part((l) => gableRoof(l, cx, top, w / 2 - 2, 10, 8, st.roof, { seed: salt, course: 4, barge: ["#b4c0c5", white, "#ffffff"], thick: 1 }));
    if (h > 40) st.floats(door.x > cx ? 6 : w - 14, ground - 27);
    return;
  }
  // a beach hut in stripes, a porch of two steps
  const paints = ["#e2604d", "#2f8fc0", "#ffcf4d", "#4fae8a", "#e08fb4", "#2f5fb3", "#f0925a", "#8a7ac8"];
  const a = spec.pick(paints);
  const c = spec.chance(0.8) ? white : spec.pick(["#ffe9a8", "#cfeaf2", "#f7d3c8"]);
  const lid = spec.chance(0.5) ? a : spec.pick([...paints, "#4a5560"]);
  const flag = spec.pick(paints);
  const lying = spec.chance(0.3); // boards that lie instead of stand
  const rise = Math.round(w * 0.3);
  const top = 13;
  const stripe = spec.pick([3, 4, 4, 5]);
  g.part((l) => gableWall(l, cx, top, w / 2 - 4, rise, ground - 2, (s, x, y, ww, hh) => {
    if (lying) for (let j = 0; j < hh; j += 1) { const t = (((y + j) / stripe) | 0) & 1 ? a : c; s.rect(x, y + j, ww, 1, t); s.rect(x + ww - 2, y + j, 2, 1, mix(t, "#2b3a5a", 0.35)); }
    else for (let i = 0; i < ww; i += 1) { const t = ((i / stripe) | 0) & 1 ? a : c; s.rect(x + i, y, 1, hh, i > ww - 3 ? mix(t, "#2b3a5a", 0.35) : t); }
  }));
  g.part((l) => { l.rect(3, ground - 2, w - 6, 2, DECK[1]); l.rect(3, ground - 2, w - 6, 1, DECK[2]); });
  doorway(g, door, spec.pick([mix(a, "#ffffff", 0.12), lid, white, "#2b5a8a"]), { frame: white, glass: spec.chance(0.7) ? "#bfe6f5" : undefined, step: null });
  // what waits beside the door for a warm day
  const beside = spec.int(0, 5);
  const side = spec.chance(0.5) ? 5 : w - 10;
  if (beside === 0) g.part((l) => { l.rect(side + 1, ground - 20, 3, 18, flag); l.rect(side, ground - 17, 5, 12, flag); l.rect(side + 2, ground - 20, 1, 18, white); }); // a board for the waves
  else if (beside === 1) { g.rect(side - 1, ground - 16, 7, 1, "#6e4a2c"); g.rect(side, ground - 15, 5, 9, flag); for (let j = 1; j < 9; j += 3) g.rect(side, ground - 15 + j, 5, 1, white); } // a towel
  else if (beside === 2) for (const k of [0, 3]) { g.rect(side + k, ground - 19, 1, 17, "#8a5f36"); g.rect(side + k - 1, ground - 20, 3, 5, flag); } // oars
  else if (beside === 3) g.part((l) => { l.rect(side, ground - 7, 5, 4, "#c8a46a"); l.rect(side, ground - 7, 5, 1, "#8a5f36"); ball(l, side + 2.5, ground - 8, 2, 1.6, ramp(flag)); }); // a bucket
  g.part((l) => gableRoof(l, cx, top, w / 2 - 1.5, rise + 1, 8, [mix(lid, "#2b1a30", 0.35), lid, mix(lid, "#ffffff", 0.35)], { kind: "smooth", barge: ["#b4c0c5", white, "#ffffff"], thick: 2 }));
  const mark = spec.int(0, 3);
  const my = Math.round(top + rise * 0.72);
  if (mark < 2) g.part((l) => ball(l, cx, my, 2.6, 2.6, ["#3f6f8a", "#58b0c8", "#dff2fa"]), { outline: white });
  else if (mark === 2) { const n = String(1 + (salt % 12)); g.rect(Math.round(cx - textWidth(n) / 2) - 1, my - 2, textWidth(n) + 2, 7, white); text(g, Math.round(cx - textWidth(n) / 2), my - 1, n, "#2b3a5a"); }
  else { for (const [dx, dy] of [[0, -3], [0, -2], [-3, -1], [-2, -1], [2, -1], [3, -1], [-1, 1], [-2, 2], [1, 1], [2, 2]]) g.px(Math.round(cx) + dx, my + dy, "#ff9a5a"); g.rect(Math.round(cx) - 1, my - 1, 3, 2, "#ffb870"); } // a star of the sea
  g.flip(Math.round(cx), 2, 9, 7, 4, (k) => { g.rect(Math.round(cx), 2, 1, 6, "#4a5560"); for (let i = 0; i < 6; i += 1) g.rect(Math.round(cx) + 1 + i, 2 + Math.round(Math.sin((i + k * 1.6) * 1.1) * 0.6 + 0.4), 1, 3 - (i >> 2), flag); });
}

// ---------------------------------------------------------------- the moon base: white shells, portholes, airlocks

const SHELLS = [["#a3a9b9", "#dde1ea", "#ffffff"], ["#a3a9b9", "#dde1ea", "#ffffff"], ["#a89f94", "#e4dccf", "#fffaf0"], ["#8f9bb0", "#c9d4e4", "#f4f9ff"], ["#9a94a8", "#d4cfe0", "#fbf8ff"]];
const STRIPES = ["#3d7bd9", "#f08a3c", "#4fae7a", "#c8503a", "#8b6fe0", "#e0b23f"];
const MOONDUST = ["#5f5f70", "#8b8a9a", "#b4b2c0"];
const PORTHOLE = ["#3d7bb0", "#8fe3ff", "#e8fbff"];
const WARM_GLASS = ["#c98a3a", "#ffd978", "#fff6d0"];

function moonPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  const lock = (x, lw = 10, lh = 16) => ({ x: Math.round(x), y: ground - 2 - lh, w: lw, h: lh });
  const box = [wallFoot(2, w - 4, ground)];
  if (kind === "tower") return { look: d.pick(["rings", "rings", "saucer"]), ground, door: lock(w / 2 - 5, 10, 15), foot: roundFoot(w / 2, h - 8, w / 2 - 2, 6) };
  if (kind === "hall") {
    const look = d.pick(["garden", "hangar", "lab"]);
    const door = look === "hangar" ? { x: Math.round(w * 0.28), y: ground - 33, w: Math.round(w * 0.44), h: 33 } : lock(w / 2 - 7, 14, 16);
    return { look, ground, door, foot: look === "lab" ? box : look === "hangar" ? [wallFoot(1, w - 2, ground)] : box };
  }
  if (kind === "block") return { look: d.pick(["frame", "frame", "stack"]), ground, door: lock(d.pick([0.25, 0.5, 0.75]) * w - 5), foot: [wallFoot(3, w - 6, ground)] };
  if (kind === "farm") return { look: d.pick(["algae", "vault"]), ground, left: d.chance(0.5), door: lock(d.chance(0.5) ? 7 : w - 17), foot: box };
  if (kind === "hut") {
    const look = d.pick(["lander", "pod", "mound"]);
    const door = lock(w / 2 - 4, 8, 13);
    if (look === "mound") return { look, ground, door, foot: roundFoot(w / 2, h - 6, w / 2 - 2, 4) };
    return { look, ground, door, foot: [wallFoot(3, w - 6, ground)] };
  }
  if (kind === "shop") return { look: d.pick(["capsule", "capsule", "drum"]), ground, door: lock(d.chance(0.5) ? 8 : w - 19), foot: box };
  const look = w < 38 ? d.pick(["capsule", "dome", "drum", "sphere"]) : d.pick(["capsule", "capsule", "dome", "twin", "mound", "drum", "sphere"]);
  if (look === "dome" || look === "drum") return { look, ground, door: lock(w / 2 - 5, 10, 14), foot: roundFoot(w / 2, h - 7, w / 2 - 2, 5) };
  if (look === "mound") return { look, ground, door: lock(w / 2 - 5, 10, 14), foot: roundFoot(w / 2, h - 7, w / 2 - 2, 5) };
  if (look === "sphere") return { look, ground, door: lock(w / 2 - 4, 8, 13), foot: [wallFoot(3, w - 6, ground)] };
  if (look === "twin") return { look, ground, left: d.chance(0.5), door: lock(d.chance(0.5) ? w * 0.3 - 5 : w * 0.7 - 5, 10, 14), foot: box };
  return { look, ground, door: lock(d.pick([8, w - 18, Math.round(w / 2) - 5])), foot: box };
}

function moonStyle(g, b, spec) {
  const { h, plan: { ground } } = spec;
  const shell = spec.pick(SHELLS);
  const stripe = spec.pick(STRIPES);
  const metal = ramp("#6d7286");
  const st = { shell, stripe, metal };
  st.port = (cx, cy, r = 3, share = 0.62) => light(g, spec, share, [cx - r - 1, cy - r - 1, r * 2 + 3, r * 2 + 3], (on) => g.part((l) => ball(l, cx, cy, r, r, on ? ["#e0a63a", "#ffe07a", "#fffbe0"] : ["#1f2f4a", "#2f4a6e", "#8fb4d8"]), { outline: shell[0] }));
  st.lock = ({ x, y, w: dw, h: dh } = spec.plan.door) => {
    g.rect(x - 2, y - 2, dw + 4, dh + 2, "#4a4f62");
    for (let i = 0; i < dw + 4; i += 1) g.px(x - 2 + i, y - 2, (i >> 1) & 1 ? "#ffcf4d" : "#2b2b36");
    g.rect(x, y, dw, dh, stripe);
    g.rect(x, y, 1, dh, mix(stripe, "#ffffff", 0.4));
    g.rect(x + (dw >> 1), y, 1, dh, mix(stripe, "#1c1236", 0.5));
    g.rect(x + 2, y + 3, dw - 4, 3, gleam("#c8f4ff", "#5a7a96"));
    g.flip(x + dw + 1, y + 6, 1, 2, 4, (k) => g.rect(x + dw + 1, y + 6, 1, 2, k > 1 ? gleam("#7dff9a", "#3f8a5a") : "#3f8a5a"));
    g.rect(x - 3, y + dh, dw + 6, 2, "#c9cdd8"); // a ramp of two steps
    g.rect(x - 3, y + dh + 1, dw + 6, 1, "#8f95a6");
  };
  // what a house stands on: a frame that leaves no gap a person could crawl under
  st.skid = (x, w) => g.part((l) => { l.rect(x, ground - 4, w, 4, metal[0]); l.rect(x, ground - 4, w, 1, metal[1]); for (let i = 3; i < w - 3; i += 9) { l.rect(x + i, ground - 5, 4, 5, metal[1]); l.rect(x + i, ground - 1, 4, 1, metal[2]); } });
  st.solar = (x, y, sw, sh) => g.part((l) => {
    l.rect(x, y, sw, sh, "#1f3f8a");
    for (let i = x; i < x + sw; i += 5) l.rect(i, y, 1, sh, "#8fb4ff");
    for (let j = y + 4; j < y + sh; j += 5) l.rect(x, j, sw, 1, "#4f74c8");
    stroke(l, x + 2, y + sh - 2, x + 7, y, "#5f8ae0");
  });
  st.aerial = (x, y, tall) => {
    g.rect(x, y - tall, 1, tall, "#8f95a6");
    g.rect(x - 2, y - tall + 2, 5, 1, "#8f95a6");
    g.flip(x, y - tall - 1, 1, 2, 4, (k) => g.rect(x, y - tall - 1, 1, 2, k > 1 ? gleam("#ff5a4a", "#7a2a2a") : "#7a2a2a"));
  };
  st.dish = (x, y) => g.part((l) => { l.rect(x + 3, y + 4, 2, 6, "#8f95a6"); ball(l, x + 4, y + 2.5, 5, 3.6, shell); l.px(x + 4, y + 1, stripe); });
  st.tanks = (x, y) => g.part((l) => { for (const dx of [0, 11]) { tube(l, x + dx, y - 11, 9, 14, shell); ball(l, x + dx + 4.5, y - 11, 4.5, 3, shell); l.rect(x + dx, y - 5, 9, 2, stripe); } });
  // a lying capsule: round on top, seams across, light on its shoulder
  st.capsule = (x, y, cw, ch, seams = 12, tone = shell) => g.part((l) => {
    for (let i = 0; i < cw; i += 1) {
      const end = Math.min(i + 0.5, cw - i - 0.5);
      const cut = end < 7 ? Math.round(7 - Math.sqrt(Math.max(0, 49 - (7 - end) ** 2))) : 0;
      for (let j = cut; j < ch - Math.min(cut, 3); j += 1) {
        const v = j / ch;
        let c = v < 0.2 ? tone[2] : v < 0.58 ? tone[1] : v < 0.8 ? mix(tone[1], tone[0], 0.45) : tone[0];
        if (i % seams === seams - 1 && v > 0.04) c = mix(c, tone[0], 0.8);
        if (i > cw - 5) c = mix(c, tone[0], 0.5);
        l.px(x + i, y + j, c);
      }
    }
  });
  st.dome = (cx, base, rx, ry, clear = false, plants = false, tone = shell) => {
    const beds = Math.max(2, Math.floor(rx / 3));
    const lamps = clear && clocked && power; // the plants get their sun from lamps
    if (clear) mark(g, "night", [cx - rx, base - ry, rx * 2, ry]);
    if (plants) for (let i = 0; i < beds; i += 1) g.part((l) => ball(l, cx - rx * 0.66 + (i * rx * 1.32) / (beds - 1), base - ry * 0.28 - (i & 1) * 2, 3.4, 4, ramp(["#4fae7a", "#7cc45a", "#3f9a78"][i % 3]), 0.8, i));
    for (let y = Math.max(0, Math.floor(base - ry)); y < base; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
      const dx = (x + 0.5 - cx) / rx; const dy = (y + 0.5 - base) / ry; const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const rim = ((Math.abs(dx) + 1.5 / rx) ** 2 + (Math.abs(dy) + 1.5 / ry) ** 2) > 1;
      const lum = -dx * 0.55 - dy * 0.5;
      const lon = Math.abs(((dx / Math.sqrt(Math.max(0.02, 1 - dy * dy))) * 3 + 9) % 1);
      const mesh = lon < 0.09 || Math.abs(dy + 0.5) < 0.05;
      if (clear) g.px(x, y, rim ? "#e8f8ff" : mesh ? withAlpha("#dff6ff", 0.7) : withAlpha(lum > 0.6 ? "#ffffff" : lamps ? "#ecffa8" : "#8fe3ff", lum > 0.6 ? 0.5 : lamps ? 0.55 : 0.26));
      else g.px(x, y, rim ? OUTLINE : mesh ? tone[0] : lum > 0.5 ? tone[2] : lum > -0.05 ? tone[1] : tone[0]);
    }
    if (clear) for (let a = 0; a <= 60; a += 1) {
      const t = Math.PI + (a / 60) * Math.PI;
      g.px(Math.round(cx + Math.cos(t) * (rx + 0.6) - 0.5), Math.round(base + Math.sin(t) * (ry + 0.6) - 0.5), OUTLINE);
    }
  };
  // an upright cylinder with a band of its colour round it
  st.can = (cx, y, rx, ry, tall, band = 0.5) => {
    g.part((l) => drum(l, cx, y, rx, ry, tall, shell, shell[2]));
    if (band) for (let x = Math.round(cx - rx); x < cx + rx; x += 1) { const dx = (x + 0.5 - cx) / rx; g.rect(x, Math.round(y + tall * band + ry * Math.sqrt(Math.max(0, 1 - dx * dx))), 1, 2, dx > 0.4 ? mix(stripe, "#1c1236", 0.3) : stripe); }
  };
  st.pad = (cx, rx, ry, tall = 3) => g.part((l) => drum(l, cx, ground - ry - tall, rx, ry, tall, metal, "#a9adba"));
  // glass with green behind it, from x to x + w
  st.vault = (x, base, w, tall, bulge = 4) => {
    for (let i = 0; i < Math.floor((w - 10) / 8); i += 1) g.part((l) => ball(l, x + 9 + i * 8, base - 8 - (hash8(i, spec.salt, 2) & 7), 4.6, 6, ramp(["#4fae7a", "#7cc45a", "#3f9a78", "#e08fb4"][hash8(i, spec.salt, 1) & 3]), 0.8, i));
    const lamps = clocked && power;
    mark(g, "night", [x, base - tall, w, tall]);
    for (let i = 0; i < w; i += 1) {
      const u = (i + 0.5 - w / 2) / (w / 2);
      const topY = Math.max(4, Math.round(base - tall * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** bulge))));
      for (let y = topY; y < base; y += 1) {
        const rib = i % 16 === 0;
        const rail = (y - 4) % 14 === 0;
        g.px(x + i, y, y === topY ? "#ffffff" : rib ? "#dfe6f2" : rail ? withAlpha("#dfe6f2", 0.65) : withAlpha(lamps ? "#ecffa8" : y < base - tall * 0.6 ? "#dff6ff" : "#8fe3ff", lamps ? 0.2 + (0.4 * (y - topY)) / (base - topY) : 0.27));
      }
      g.px(x + i, topY - 1, OUTLINE);
      if (i === 0 || i === w - 1) g.rect(x + i, topY, 1, base - topY, OUTLINE);
    }
    for (let k = 0; 24 + k * 32 < w; k += 1) stroke(g, x + 9 + k * 32, base - tall * 0.45, x + 16 + k * 32, base - tall * 0.8, withAlpha("#ffffff", 0.75), 2);
  };
  st.word = (label, cx, y, most) => {
    const sw = Math.min(most, textWidth(label, "3x5") + 8);
    g.part((l) => l.rect(Math.round(cx - sw / 2), y, sw, 9, "#10182c"));
    g.rect(Math.round(cx - sw / 2), y + 8, sw, 1, stripe);
    litText(g, label, cx, y + 2, "#8fe3ff", sw - 2);
  };
  // a flag, a bed of plants under a small lid, boots by the door: somebody's home
  st.bed = (x, bw = 9) => { g.part((l) => { l.rect(x, ground - 8, bw, 3, "#8f95a6"); }); for (let i = 0; i < bw; i += 2) g.rect(x + i, ground - 11 + (hash8(i, spec.salt, 3) & 1), 2, 3, i & 2 ? "#4fae7a" : "#7cc45a"); };
  return st;
}

function moonBase(g, b, spec) {
  const st = moonStyle(g, b, spec);
  ({ tower: moonTower, hall: moonHall, block: moonBlock, farm: moonFarm, hut: moonHut, shop: moonShop }[spec.kind] ?? moonHouse)(g, b, spec, st);
}

function moonHouse(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, left } } = spec;
  const { stripe, shell } = st;
  const cx = w / 2;
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  if (look === "dome") {
    const base = h - 9;
    const rx = w / 2 - 2;
    const ry = Math.min(h - 20, Math.round(w * 0.72));
    st.pad(cx, rx, 5);
    if (spec.chance(0.3)) { st.dome(cx, base, rx, ry, true, true); g.part((l) => block(l, 7, base - 9, w - 14, 11, 3, shell)); }
    else {
      st.dome(cx, base, rx, ry);
      for (const [u, v] of w > 44 ? [[-0.52, 0.42], [0.52, 0.42], [0, 0.66]] : [[-0.45, 0.46], [0.45, 0.46]]) st.port(cx + u * rx, base - v * ry, 3);
    }
    st.lock();
    st.aerial(Math.round(cx), base - ry + 1, 7);
    if (spec.chance(0.5)) st.dish(Math.round(cx + rx * 0.3), Math.max(1, base - ry - 2));
    return;
  }
  if (look === "drum") {
    // a tin on its end, a cap of glass, windows all the way round
    const top = Math.round(h * 0.3);
    st.pad(cx, w / 2 - 2, 5);
    st.can(cx, top, w / 2 - 5, 5, ground - 9 - top, spec.pick([0.12, 0.8]));
    const rows = Math.max(1, Math.round((ground - 24 - top) / 13));
    for (let r = 0; r < rows; r += 1) for (let k = -1; k <= 1; k += 1) st.port(cx + k * (w / 2 - 5) * 0.62, top + 11 + r * 12 + (k ? 0 : 1.4), k ? 2.4 : 3);
    if (spec.chance(0.5)) st.dome(cx, top + 2, Math.min(13, w * 0.28), Math.min(13, top - 6), true, true);
    else { g.part((l) => ball(l, cx, top, w * 0.3, 6, shell)); st.aerial(Math.round(cx) + 3, top - 5, 7); st.dish(Math.round(cx) - 11, top - 12); }
    st.lock();
    return;
  }
  if (look === "sphere") {
    // a ball held in a ring of legs, stairs up to it
    const r = Math.min(w / 2 - 4, (h - 16) / 2);
    const cy = ground - 9 - r;
    st.aerial(Math.round(cx), cy - r + 1, 6);
    g.part((l) => ball(l, cx, cy, r, r, shell));
    for (let x = Math.round(cx - r); x < cx + r; x += 1) { const dx = (x + 0.5 - cx) / r; const at = Math.round(cy + 3 + Math.sqrt(1 - dx * dx) * 3); g.rect(x, at, 1, 3, dx > 0.45 ? mix(stripe, "#1c1236", 0.3) : stripe); }
    st.port(cx - r * 0.42, cy - r * 0.32, 3); st.port(cx + r * 0.42, cy - r * 0.32, 3);
    g.part((l) => { for (const s of [-1, 1]) { stroke(l, cx + s * r * 0.8, cy + r * 0.5, cx + s * (w / 2 - 5), ground - 4, "#8f95a6", 2.4); } l.rect(3, ground - 4, w - 6, 4, st.metal[0]); l.rect(3, ground - 4, w - 6, 1, st.metal[2]); });
    st.lock();
    return;
  }
  if (look === "mound") {
    // dug in: a metre of moon dust keeps the rays out
    const base = h - 7;
    const rx = w / 2 - 2;
    const ry = Math.min(h - 26, Math.round(h * 0.6));
    st.aerial(Math.round(cx + rx * 0.4), base - ry + 6, 9);
    g.part((l) => { ball(l, cx, base, rx, ry, MOONDUST, 0.35, spec.salt); l.rect(0, base, w, h - base, "#000000"); });
    for (let y = base; y < h; y += 1) for (let x = 0; x < w; x += 1) { const dx = (x + 0.5 - cx) / rx; g.data[y * w + x] = 0; if (Math.abs(dx) < 1 && y < base + 5 * Math.sqrt(1 - dx * dx)) g.px(x, y, dx < -0.5 ? MOONDUST[1] : hash8(x >> 1, y >> 1, spec.salt) > 128 ? MOONDUST[0] : mix(MOONDUST[0], MOONDUST[1], 0.4)); else if (Math.abs(dx) < 1.04 && y < base + 1 + 5 * Math.sqrt(Math.max(0, 1 - dx * dx))) g.px(x, y, OUTLINE); }
    for (let i = 0; i < 4; i += 1) { const a = 3.6 + i * 0.75; const x = cx + Math.cos(a) * rx * 0.62; const y = base + Math.sin(a) * ry * 0.6; ring(g, x, y, 3 + (i & 1), 2, MOONDUST[0], 1); }
    for (const s of [-1, 1]) { const px = cx + s * rx * 0.58; g.part((l) => { l.rect(Math.round(px) - 5, base - 14, 10, 14, shell[1]); l.rect(Math.round(px) - 6, base - 16, 12, 3, shell[2]); }); st.port(px, base - 7, 3); }
    g.part((l) => { l.rect(door.x - 5, door.y - 7, door.w + 10, door.h + 8, shell[1]); l.rect(door.x - 6, door.y - 9, door.w + 12, 4, shell[2]); l.rect(door.x - 5, door.y - 5, door.w + 10, 2, stripe); });
    st.lock();
    if (spec.chance(0.6)) st.solar(Math.round(cx - 9), Math.round(base - ry * 0.86), 18, 10);
    return;
  }
  if (look === "twin") {
    // two domes, a tube between them
    const big = left ? 0.36 : 0.64;
    const r1 = w * 0.32;
    const r2 = w * 0.23;
    const [c1, c2] = [w * big + (left ? -1 : 1), w * (1 - big) + (left ? 3 : -3)];
    st.skid(2, w - 4);
    const base = ground - 4;
    const tall = Math.min(Math.round(h * 0.68), Math.round(w * 0.5));
    st.aerial(Math.round(c1), base - tall + 2, 7);
    g.part((l) => { l.rect(Math.round(Math.min(c1, c2)), base - 16, Math.round(Math.abs(c1 - c2)), 15, shell[1]); l.rect(Math.round(Math.min(c1, c2)), base - 16, Math.round(Math.abs(c1 - c2)), 4, shell[2]); });
    st.dome(c1, base, Math.min(r1, left ? c1 - 2 : w - 2 - c1), tall);
    const green = spec.chance(0.6);
    st.dome(c2, base, Math.min(r2, left ? w - 2 - c2 : c2 - 2), Math.min(Math.round(h * 0.42), Math.round(w * 0.34)), green, green);
    st.port(c1 - r1 * 0.45, base - tall * 0.62, 3); st.port(c1 + r1 * 0.45, base - tall * 0.62, 3);
    g.part((l) => { l.rect(door.x - 4, door.y - 5, door.w + 8, door.h + 5, shell[1]); l.rect(door.x - 4, door.y - 5, door.w + 8, 2, shell[2]); });
    st.lock();
    return;
  }
  const ch = Math.min(Math.round(h * 0.56), 34);
  const y = ground - 3 - ch;
  st.skid(3, w - 6);
  if (floors === 2) {
    const uw = Math.round(w * (0.55 + spec.next() * 0.2));
    const ux = spec.chance(0.5) ? 3 : w - 3 - uw;
    const uh = Math.min(y - 4, 24);
    if (spec.chance(0.5)) { st.capsule(ux, y - uh + 6, uw, uh, 14); for (let i = 0; i < Math.floor(uw / 14); i += 1) st.port(ux + 8 + i * 14, y - uh * 0.42 + 4, 2.8); }
    else { const green = spec.chance(0.5); st.dome(ux + uw / 2, y + 5, uw / 2, uh, green, green); if (!green) for (const k of [-1, 1]) st.port(ux + uw / 2 + k * uw * 0.2, y - uh * 0.3 + 4, 2.8); }
    if (spec.chance(0.6)) st.solar(ux === 3 ? ux + uw + 1 : 3, y - 9, Math.max(8, w - uw - 9), 11);
    st.aerial(ux + 5, y - uh + 9, 5);
  } else {
    const extra = spec.int(0, 3);
    if (extra === 0) st.solar(6, y - 13, Math.round((w - 14) * 0.6), 13), st.dish(w - 14, y - 9);
    else if (extra === 1) st.dome(cx, y + 5, Math.min(15, w * 0.32), Math.min(18, y + 1), true, true);
    else if (extra === 2) { st.tanks(7, y); st.dish(w - 15, y - 8); }
    else { st.dish(Math.round(w * 0.3), y - 8); st.aerial(w - 9, y + 2, 13); }
  }
  st.capsule(1, y, w - 2, ch, spec.pick([12, 15, 18]));
  const sy = y + Math.round(ch * 0.62);
  g.rect(3, sy, w - 6, 3, stripe);
  g.rect(3, sy + 2, w - 6, 1, mix(stripe, "#1c1236", 0.35));
  const n = Math.floor((w - 8) / 13);
  for (let i = 0; i < n; i += 1) { const px = 4 + ((w - 8) / n) * (i + 0.5); if (Math.abs(px - door.x - 5) > 10) st.port(px, y + ch * 0.38, 3); }
  st.lock();
  if (spec.chance(0.5)) st.bed(door.x > cx ? 6 : w - 17, 11);
}

function moonShop(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { stripe, shell } = st;
  const goods = goodsOf(b, spec);
  const label = tradeOf(spec, SHOP_SIGNS.orbit);
  spec.trade = label;
  const gx = door.x < w / 2 ? door.x + 16 : 7;
  const gw = w - 32;
  const show = () => {
    mark(g, "shop", [gx, h - 23, gw, 15]);
    g.part((l) => { l.rect(gx, h - 23, gw, 15, "#16202e"); l.rect(gx + 1, h - 22, gw - 2, 13, gleam("#bff0ff", "#2f4a6e")); l.rect(gx + 1, h - 22, gw - 2, 2, gleam("#ffffff", "#6a8cae")); });
    for (let i = gx + 3; i < gx + gw - 4; i += 5) { g.rect(i, h - 14, 3, 5, gleam(goods[(i >> 1) % 3], mix(goods[(i >> 1) % 3], "#1f2f4a", 0.45))); g.rect(i, h - 15, 3, 1, gleam("#ffffff", "#7a8ca8")); }
  };
  st.skid(3, w - 6);
  if (look === "drum") {
    // a dome of glass over the counter, a sign on two legs
    const base = ground - 26;
    st.dome(w / 2, base + 3, w / 2 - 6, Math.min(base - 6, 24), true, true);
    g.part((l) => { block(l, 2, base, w - 4, 24, 5, shell); l.rect(2, base + 6, w - 4, 3, stripe); });
    show();
    st.lock();
    for (const x of [Math.round(w / 2) - 12, Math.round(w / 2) + 11]) { g.rect(x - 1, 14, 3, base - 13, OUTLINE); g.rect(x, 14, 1, base - 13, "#c9cdd8"); }
    st.word(label, w / 2, 6, w - 8);
    return;
  }
  const ch = Math.min(Math.round(h * 0.56), 34);
  const y = ground - 3 - ch;
  if (spec.chance(0.6)) { st.solar(6, y - 13, Math.round((w - 14) * 0.6), 13); st.dish(w - 14, y - 9); }
  else { st.dome(w * 0.3, y + 5, Math.min(14, w * 0.22), Math.min(16, y), true, true); st.tanks(Math.round(w * 0.6), y); }
  st.capsule(1, y, w - 2, ch, spec.pick([12, 15, 18]));
  const sy = y + Math.round(ch * 0.62);
  g.rect(3, sy, w - 6, 3, stripe);
  g.rect(3, sy + 2, w - 6, 1, mix(stripe, "#1c1236", 0.35));
  show();
  st.word(label, w / 2, y + 2, w - 8);
  st.lock();
}

function moonTower(g, b, spec, st) {
  const { w, h, plan: { look } } = spec;
  const { stripe, shell } = st;
  const cx = w / 2;
  st.pad(cx, w / 2 - 2, 6, 6);
  if (look === "saucer") {
    // a plate on a stem: the restaurant turns once an hour
    const top = 22;
    const stem = Math.round(w * 0.17);
    st.can(cx, top + 14, stem, 4, h - 26 - top, 0);
    for (let y = top + 34; y < h - 34; y += 12) st.port(cx, y, 2.4);
    g.flip(Math.round(cx + stem) - 5, top + 26, 3, h - top - 56, 4, (k) => { const x = Math.round(cx + stem) - 5; g.rect(x, top + 26, 3, h - top - 56, "#4a4f62"); g.rect(x, top + 28 + Math.round((k / 3) * (h - top - 66)), 3, 5, gleam("#ffe07a", "#8a8468")); });
    g.part((l) => { ball(l, cx, top + 11, w / 2 - 2, 9, [shell[0], shell[0], shell[1]]); });
    mark(g, "sign", [4, top - 2, w - 8, 20]);
    g.part((l) => { drum(l, cx, top + 4, w / 2 - 4, 6, 5, clocked && power ? WARM_GLASS : PORTHOLE, shell[2]); for (let x = 6; x < w - 5; x += 6) l.rect(x, top + 5, 1, 9, "#dfe6f2"); });
    g.part((l) => ball(l, cx, top + 1, w / 2 - 9, 7, shell));
    for (let x = 7; x < w - 6; x += 1) { const dx = (x + 0.5 - cx) / (w / 2 - 6); if (Math.abs(dx) < 1) g.rect(x, Math.round(top + 13 + 4 * Math.sqrt(1 - dx * dx)), 1, 1, stripe); }
    st.aerial(Math.round(cx), top - 5, 9);
    st.can(cx, h - 26, w / 2 - 9, 5, 14, 0.12);
    st.lock();
    return;
  }
  const rings = Math.max(3, Math.min(6, Math.round((h - 44) / 20)));
  const waist = spec.chance(0.5);
  const top = 26;
  const rh = (h - 12 - top) / rings;
  for (let i = rings - 1; i >= 0; i -= 1) {
    const y = Math.round(top + i * rh);
    const half = Math.round(w / 2 - 7 - (rings - 1 - i === 0 ? 0 : waist ? (i & 1) * 4 : 2));
    g.part((l) => { drum(l, cx, y, half, 5, Math.round(rh) - 1, shell, shell[2]); });
    const band = y + Math.round(rh * 0.5);
    if (i % 2 === (spec.salt & 1)) for (let x = Math.round(cx - half); x < cx + half; x += 1) {
      const dx = (x + 0.5 - cx) / half;
      g.rect(x, Math.round(band + 5 * Math.sqrt(1 - dx * dx)), 1, 2, dx > 0.4 ? mix(stripe, "#1c1236", 0.3) : stripe);
    }
    else for (let k = -1; k <= 1; k += 1) st.port(cx + k * half * 0.56, band + 4 - Math.abs(k), 2.6);
  }
  // a ring of glass at the top where you see everything
  mark(g, "night", [4, 14, w - 8, 19]);
  g.part((l) => { drum(l, cx, 20, w / 2 - 4, 6, 6, clocked && power ? WARM_GLASS : PORTHOLE, shell[2]); for (let x = 6; x < w - 5; x += 6) l.rect(x, 20, 1, 12, "#dfe6f2"); });
  g.part((l) => ball(l, cx, 15.5, w / 2 - 12, 7, shell));
  st.aerial(Math.round(cx), 9, 7);
  st.lock();
}

function moonHall(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { stripe, shell } = st;
  if (look === "garden") {
    // the greenhouse: a long glass vault over beds
    const base = h - 15;
    g.part((l) => { block(l, 2, base - 4, w - 4, ground - base + 4, 6, shell); });
    st.vault(3, base - 2, w - 6, h - 26, 4);
    st.lock();
    for (const x of [8, w - 24]) { g.rect(x, h - 9, 16, 3, stripe); g.rect(x, h - 9, 16, 1, mix(stripe, "#ffffff", 0.4)); }
    return;
  }
  if (look === "lab") {
    // the big dome with its two wings, tubes, a dish as wide as a room
    st.skid(3, w - 6);
    const base = ground - 4;
    const cx = w / 2;
    const ry = Math.min(h - 18, Math.round(w * 0.42));
    st.aerial(Math.round(cx), base - ry + 1, 7);
    st.dome(cx, base, w * 0.31, ry);
    for (const [u, v] of [[-0.55, 0.4], [0.55, 0.4], [-0.22, 0.66], [0.22, 0.66]]) st.port(cx + u * w * 0.31, base - v * ry, 3.4);
    const ch = Math.round(h * 0.33);
    for (const s of [0, 1]) {
      const cw = Math.round(w * 0.3);
      const x = s ? w - 2 - cw : 2;
      if (s === (spec.salt & 1)) st.solar(x + 4, base - ch - 11, cw - 9, 12);
      else { g.part((l) => { l.rect(x + cw / 2 - 1, base - ch - 7, 3, 9, "#8f95a6"); ball(l, x + cw / 2, base - ch - 11, 11, 7, shell); ball(l, x + cw / 2, base - ch - 13, 7, 3.6, [shell[0], shell[0], shell[1]]); l.rect(x + cw / 2, base - ch - 18, 1, 6, stripe); }); }
      st.capsule(x, base - ch, cw, ch + 1, 10);
      g.rect(x + 2, base - Math.round(ch * 0.36), cw - 4, 2, stripe);
      for (let i = 0; i < Math.floor(cw / 14); i += 1) st.port(x + 8 + i * 13, base - ch * 0.62, 2.6);
    }
    g.part((l) => { l.rect(door.x - 6, door.y - 8, door.w + 12, door.h + 8, shell[1]); l.rect(door.x - 6, door.y - 8, door.w + 12, 3, shell[2]); });
    text(g, String((spec.salt % 9) + 1), door.x - 5, door.y - 1, stripe, { font: "3x5" });
    st.lock();
    return;
  }
  // the hangar: a ribbed vault with a door for ships
  const cy = ground;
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
  st.solar(Math.round(w * 0.14), Math.round(h * 0.3), Math.round(w * 0.2), 13);
  st.solar(Math.round(w * 0.66), Math.round(h * 0.3), Math.round(w * 0.2), 13);
  st.dish(Math.round(w / 2) - 4, 4);
  const { x: dx, y: dy, w: dw } = door;
  g.part((l) => { l.rect(dx - 3, dy - 3, dw + 6, 36, "#4a4f62"); });
  for (let i = 0; i < dw + 6; i += 1) g.rect(dx - 3 + i, dy - 3, 1, 3, ((i >> 2) & 1) ? "#ffcf4d" : "#2b2b36");
  const open = spec.salt & 1;
  for (let k = 0; k < 4; k += 1) {
    const pw = dw / 4;
    g.rect(Math.round(dx + k * pw), dy, Math.round(pw), 33, open && (k === 1 || k === 2) ? "#16202e" : k & 1 ? shell[1] : mix(shell[1], shell[0], 0.3));
    g.rect(Math.round(dx + k * pw), dy, 1, 33, shell[0]);
  }
  if (open) { g.part((l) => { ball(l, w / 2, h - 11, dw * 0.2, 6, [stripe, "#dde1ea", "#ffffff"]); ball(l, w / 2, h - 15, 4, 4, PORTHOLE); }); }
  text(g, String((spec.salt % 9) + 1), Math.round(dx + dw * 0.08), dy + 5, stripe);
  g.flip(dx + dw + 6, dy + 4, 2, 15, 4, (k) => { for (let i = 0; i < 3; i += 1) g.rect(dx + dw + 6, dy + 4 + i * 6, 2, 3, i === k % 3 ? gleam("#7dff9a", "#4f7a5a") : "#3f5a4a"); });
}

// Homes in a frame: modules slid in like drawers, a lift beside them.
function moonBlock(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { stripe, shell, metal } = st;
  const top = 18;
  if (look === "stack") {
    // capsule on capsule, each floor turned the other way, glass gardens between
    const floors = Math.max(3, Math.round((ground - top - 6) / 23));
    const fh = (ground - 4 - top) / floors;
    st.skid(3, w - 6);
    st.dish(Math.round(w * 0.3), top - 9); st.aerial(Math.round(w * 0.7), top + 3, 11);
    for (let f = floors - 1; f >= 0; f -= 1) {
      const y = Math.round(ground - 4 - fh * (f + 1));
      const off = f ? Math.round(w * (0.06 + (hash8(f, salt, 1) / 255) * 0.16)) : 0;
      const x = f & 1 ? 2 + off : 2;
      const cw = w - 4 - off;
      if (off > 9) { const px = f & 1 ? 3 : 3 + cw; for (let i = 0; i < off - 2; i += 4) g.part((l) => ball(l, px + i + 2, y + fh - 1, 2.6, 3.4, ramp(i & 4 ? "#4fae7a" : "#7cc45a"), 0.8, i + f)); }
      st.capsule(x, y, cw, Math.round(fh) + 2, 15, f % 3 === 1 ? [mix(shell[0], stripe, 0.18), mix(shell[1], stripe, 0.12), shell[2]] : shell);
      g.rect(x + 3, y + Math.round(fh * 0.74), cw - 6, 2, stripe);
      const n = Math.floor((cw - 8) / 14);
      for (let i = 0; i < n; i += 1) { const px = x + 4 + ((cw - 8) / n) * (i + 0.5); if (f || Math.abs(px - door.x - 5) > 10) st.port(px, y + fh * 0.42, 3.2); }
    }
    st.lock();
    return;
  }
  const lift = door.x < w / 2 ? w - 15 : 5;
  const x0 = lift < 9 ? 17 : 5;
  const ww = w - 24;
  const cols = Math.max(2, Math.round(ww / 21));
  const rows = Math.max(3, Math.round((ground - 24 - top) / 19));
  const cw = ww / cols;
  const rh = (ground - 24 - top) / rows;
  g.part((l) => { l.rect(3, top + 2, w - 6, ground - top - 2, metal[0]); });
  if (spec.chance(0.5)) st.solar(x0 + 2, 5, Math.round(ww * 0.6), 13); else st.dome(x0 + ww * 0.34, top + 3, Math.min(16, ww * 0.3), 15, true, true);
  st.aerial(x0 + ww - 5, top + 3, 13);
  for (let r = rows - 1; r >= 0; r -= 1) for (let c = 0; c < cols; c += 1) {
    const x = Math.round(x0 + c * cw);
    const y = Math.round(top + 3 + r * rh);
    const n = hash8(c, r, salt);
    const bw = Math.round(cw) - 1;
    const bh = Math.round(rh) - 1;
    if (n > 232) { // an empty place: the next one comes with the next rocket
      g.rect(x, y, bw, bh, "#2b2f42"); stroke(g, x, y, x + bw - 1, y + bh - 1, metal[1]); stroke(g, x, y + bh - 1, x + bw - 1, y, metal[1]);
      continue;
    }
    const tone = n > 180 ? [mix(stripe, "#1c1236", 0.35), stripe, mix(stripe, "#ffffff", 0.5)] : n < 60 ? SHELLS[2] : shell;
    g.part((l) => { block(l, x, y, bw, bh, 3, tone); });
    if (n % 3 === 0) { // a window as wide as the room, plants in it
      light(g, spec, 0.65, [x + 3, y + 5, bw - 6, bh - 8], (on) => { g.rect(x + 3, y + 5, bw - 6, bh - 8, "#4a4f62"); g.rect(x + 4, y + 6, bw - 8, bh - 10, on ? "#ffe9a8" : "#2f4a6e"); g.rect(x + 4, y + 6, bw - 8, 1, on ? "#fffbe0" : "#8fb4d8"); for (let i = 0; i < bw - 9; i += 3) if (hash8(i, n, 2) > 110) g.rect(x + 4 + i, y + bh - 6, 2, 2, "#4fae7a"); });
    } else st.port(x + bw / 2, y + bh / 2 + 1.5, Math.min(4, bh / 2 - 3));
    g.rect(x + bw - 3, y + 4, 1, bh - 6, tone[0]);
  }
  // the lift
  g.part((l) => { l.rect(lift, top - 3, 10, ground - top + 3, shell[1]); l.rect(lift, top - 3, 10, 4, shell[2]); });
  g.rect(lift + 3, top + 4, 4, ground - top - 10, "#2b2f42");
  const room = ground - top - 22;
  g.flip(lift + 3, top + 4, 4, room + 8, 4, (k) => { const y = top + 5 + Math.round((room * [0, 1, 2, 1][k]) / 2); g.rect(lift + 3, y, 4, 7, gleam("#ffe07a", "#8a8468")); g.rect(lift + 3, y, 4, 1, gleam("#fffbe0", "#a8a490")); });
  g.part((l) => { block(l, x0 - 2, ground - 23, ww + 3, 23, 4, shell); });
  g.rect(x0 - 2, ground - 18, ww + 3, 2, stripe);
  for (let px = x0 + 7; px < x0 + ww - 5; px += 14) if (Math.abs(px - door.x - 5) > 11) st.port(px, ground - 10, 3);
  st.lock();
}

function moonFarm(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { stripe, shell } = st;
  const left = door.x < w / 2;
  const cw = 27;
  const x = left ? 2 : w - 2 - cw;
  const ch = Math.min(33, Math.round(h * 0.56));
  const fx = left ? cw + 1 : 2;
  const fw = w - cw - 3;
  if (look === "algae") {
    // tubes of green that bubble: air for forty people
    st.skid(3, w - 6);
    const y = 16;
    const hh = ground - 9 - y;
    g.part((l) => { l.rect(fx, y - 5, fw, 6, shell[1]); l.rect(fx, y - 5, fw, 2, shell[2]); l.rect(fx, ground - 10, fw, 7, shell[1]); l.rect(fx, ground - 10, fw, 1, shell[2]); });
    const n = Math.max(3, Math.floor(fw / 10));
    const step = fw / n;
    for (let i = 0; i < n; i += 1) {
      const tx = Math.round(fx + step * (i + 0.5) - 3.5);
      const c = ["#3f9a5a", "#5fbf5a", "#2f8a7a"][hash8(i, spec.salt, 4) % 3];
      const full = y + 2 + (hash8(i, spec.salt, 5) % Math.max(1, Math.round(hh * 0.3)));
      mark(g, "night", [tx, y + 1, 7, hh - 2]);
      g.part((l) => { l.rect(tx, y + 1, 7, hh - 2, "#cfeef2"); l.rect(tx, full, 7, y + hh - 1 - full, clocked && power ? mix(c, "#c8ff7a", 0.5) : c); l.rect(tx + 1, y + 1, 1, hh - 2, mix(c, "#ffffff", 0.6)); l.rect(tx + 6, y + 1, 1, hh - 2, mix(c, "#10301f", 0.4)); l.rect(tx, full, 7, 1, mix(c, "#ffffff", 0.5)); });
      g.flip(tx, y + 2, 7, hh - 4, 4, (k) => { for (let j = 0; j < 3; j += 1) { const by = y + hh - 4 - ((k * 4 + j * 13 + i * 5) % Math.max(4, y + hh - 6 - full)); g.rect(tx + 2 + ((i + j) % 3), by, 1 + (j & 1), 1, "#e8fff0"); } });
    }
    g.rect(fx, ground - 7, fw, 2, stripe);
  } else {
    // a long tent of glass, rows of salad in it
    g.part((l) => block(l, 2, ground - 13, w - 4, 13, 5, shell));
    st.vault(fx + 1, ground - 11, fw - 2, Math.min(h - 24, 44), 2.6);
    g.rect(fx + 2, ground - 6, fw - 4, 2, stripe);
  }
  st.tanks(x + 4, ground - ch - 3);
  st.capsule(x, ground - 3 - ch, cw, ch, 9);
  g.rect(x + 2, ground - 3 - Math.round(ch * 0.42), cw - 4, 2, stripe);
  st.port(left ? x + cw - 7 : x + 7, ground - ch * 0.76, 2.6);
  if (look !== "algae") st.skid(x + 1, cw - 2);
  st.lock();
}

function moonHut(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { stripe, shell } = st;
  const cx = w / 2;
  if (look === "lander") {
    // the capsule somebody came in; it was good enough to stay
    const top = 11;
    const foil = ramp(spec.pick(["#c99a3a", "#b8b4c4", "#c8783a"]));
    st.aerial(Math.round(cx) + 4, top + 2, 7);
    const base = ground - 9;
    g.part((l) => { for (let y = top; y < base; y += 1) { const half = 5 + (w / 2 - 9) * Math.min(1, ((y - top) / (base - top)) ** 0.8 * 1.02); for (let x = Math.round(cx - half); x < cx + half; x += 1) { const u = (x - cx) / half; l.px(x, y, y < top + 3 ? shell[2] : u < -0.45 ? shell[2] : u > 0.45 ? shell[0] : shell[1]); } } });
    g.part((l) => { l.rect(5, base, w - 10, 6, foil[1]); for (let i = 5; i < w - 5; i += 3) l.rect(i, base + (hash8(i, spec.salt, 1) % 3), 2, 2, hash8(i, spec.salt, 2) & 1 ? foil[2] : foil[0]); l.rect(3, ground - 4, w - 6, 4, st.metal[0]); l.rect(3, ground - 4, w - 6, 1, st.metal[2]); });
    st.port(cx - 7, base - 9, 2.4); st.port(cx + 7, base - 9, 2.4);
    g.rect(Math.round(cx - 5), top + 5, 10, 2, stripe);
    st.lock();
    return;
  }
  if (look === "mound") {
    const base = h - 6;
    const rx = w / 2 - 2;
    const ry = Math.min(h - 18, Math.round(h * 0.6));
    g.part((l) => { drum(l, cx, base - 1, rx, 4, 1, MOONDUST, MOONDUST[1]); ball(l, cx, base - 1, rx, ry, MOONDUST, 0.4, spec.salt); });
    for (let y = base; y < h; y += 1) for (let x = 0; x < w; x += 1) { const dx = (x + 0.5 - cx) / rx; const low = Math.abs(dx) < 1 ? base + 4 * Math.sqrt(1 - dx * dx) : base - 1; if (y >= low + 1) g.data[y * w + x] = 0; else if (y >= low) g.px(x, y, OUTLINE); else g.px(x, y, dx < -0.4 ? MOONDUST[1] : MOONDUST[0]); }
    st.aerial(Math.round(cx + rx * 0.4), base - ry + 5, 8);
    st.dish(Math.round(cx - rx * 0.66), Math.max(1, base - ry - 1));
    g.part((l) => { l.rect(door.x - 4, door.y - 6, door.w + 8, door.h + 7, shell[1]); l.rect(door.x - 5, door.y - 7, door.w + 10, 3, shell[2]); l.rect(door.x - 4, door.y - 4, door.w + 8, 1, stripe); });
    st.lock();
    return;
  }
  // one room, one door, one porthole on each side
  st.skid(3, w - 6);
  const ch = Math.min(25, Math.round(h * 0.6));
  const y = ground - 3 - ch;
  if (spec.chance(0.5)) st.solar(6, y - 9, w - 13, 11); else { st.dish(5, y - 7); st.aerial(w - 9, y + 2, 9); }
  st.capsule(2, y, w - 4, ch, 9);
  g.rect(4, y + Math.round(ch * 0.62), w - 8, 2, stripe);
  if (w > 31) for (const s of [-1, 1]) st.port(cx + s * (w / 2 - 7), y + ch * 0.36, 2.3);
  st.lock();
}

// ---------------------------------------------------------------- the underworld: houses cut out of the rock and built from it

const ROCKS = [["#3a3048", "#594c6a", "#80718e"], ["#3f3640", "#62545c", "#8b7a7e"], ["#33384a", "#4e566b", "#757f95"], ["#43352c", "#6a5546", "#947c65"], ["#38303c", "#544a5a", "#7c6f80"]];
const CARVED = ["#a8917a", "#b89a78", "#9a8a88", "#b08468", "#8f9094", "#c0a888"];
const HIDES = ["#a8744a", "#c09468", "#8a5a40", "#b5835f", "#7a6a5a"];
const CAPS = [["#7a2f3a", "#b5483f", "#e0785a"], ["#1f6a70", "#2fa09a", "#7fe8d8"], ["#5a3a7a", "#8a5ab0", "#c49ae0"], ["#8a5a24", "#c98a3a", "#f0c070"], ["#3a5a8a", "#5a86c0", "#a0c8f0"], ["#7a3f6a", "#b8608f", "#eea0c0"]];
const CAVE_DOORS = ["#b0622e", "#7d4629", "#3f7a78", "#8a3a3a", "#5a6a3a", "#6a4a7a", "#c08a3a"];
const GLOWCAP = "#5fe0d0";
const DARK_SMOKE = ["#4a4258", "#8f849c"];

function cavePlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  const at = (x, dw = 12, dh = 14) => ({ x: Math.round(x), y: ground - dh, w: dw, h: dh });
  const box = [wallFoot(2, w - 4, ground)];
  const stem = (half) => roundFoot(w / 2, ground - 3, half, 3);
  if (kind === "hall") return { look: d.pick(["temple", "temple", "arches"]), ground, door: at(w / 2 - 8, 16, 24), foot: box };
  if (kind === "tower") {
    const look = d.pick(["spire", "spire", "pillar"]);
    return { look, ground, door: at(w / 2 - 6), foot: look === "pillar" ? stem(w / 2 - 3) : box };
  }
  if (kind === "block") return { look: "cliff", ground, door: at(w * d.pick([0.24, 0.5, 0.74]) - 6), foot: box };
  if (kind === "farm") {
    const left = d.chance(0.5);
    return { look: d.pick(["terrace", "logs"]), ground, left, door: at(left ? 9 : w - 21), foot: box };
  }
  if (kind === "hut") {
    const look = d.pick(["cap", "cap", "cap", "tent", "boulder"]);
    const half = Math.round(w * 0.31);
    return { look, ground, half, door: at(w / 2 - 5, 10, 13), foot: look === "cap" ? stem(half) : look === "tent" ? roundFoot(w / 2, ground - 3, w / 2 - 3, 3) : box };
  }
  if (kind === "shop") return { look: d.pick(["rock", "rock", "stall"]), ground, door: at(d.chance(0.5) ? 8 : w - 20), foot: box };
  const look = w < 38 ? d.pick(["rock", "cap", "cap", "stone"]) : d.pick(["rock", "rock", "rock", "burrow", "stone", "cap"]);
  if (look === "cap") { const half = Math.round(Math.min(w * 0.32, 18)); return { look, ground, half, door: at(w / 2 - 6), foot: stem(half) }; }
  if (look === "burrow") return { look, ground, door: at(w * d.pick([0.36, 0.5, 0.64]) - 6), foot: box };
  if (look === "stone") return { look, ground, door: doorIn(d, 3, w - 6, ground, { doorW: 10 }), foot: [wallFoot(3, w - 6, ground)] };
  return { look, ground, door: at(w * d.pick([0.3, 0.5, 0.5, 0.7]) - 6), foot: box };
}

function caveStyle(g, b, spec) {
  const { w, h, salt, plan: { ground } } = spec;
  const rock = spec.pick(ROCKS);
  const cut = ramp(spec.pick(CARVED), 0.36, 0.26);
  const hide = ramp(spec.pick(HIDES), 0.36, 0.26);
  const st = { rock, cut, hide, door: spec.pick(CAVE_DOORS), wood: ["#4a3020", "#7a5236", "#a87a50"] };
  // the rock is made of facets: every point belongs to the nearest of a loose grid of stones
  const [cw, ch] = [spec.int(9, 12), spec.int(7, 9)];
  const cols = Math.ceil(w / cw) + 3;
  const stones = [];
  for (let r = 0; r < Math.ceil(h / ch) + 3; r += 1) for (let c = 0; c < cols; c += 1) stones.push([(c - 1 + hash8(c, r, salt) / 255) * cw, (r - 1 + hash8(c, r, salt + 1) / 255) * ch, hash8(c, r, salt + 2) / 255]);
  st.facet = (x, y, tone = rock) => {
    const c0 = Math.floor(x / cw);
    const r0 = Math.floor(y / ch);
    let [d1, d2, near] = [1e9, 1e9, null];
    for (let r = r0; r < r0 + 3; r += 1) for (let c = c0; c < c0 + 3; c += 1) {
      const s = stones[r * cols + c];
      if (!s) continue;
      const d = ((x - s[0]) / cw) ** 2 + ((y - s[1]) / ch) ** 2;
      if (d < d1) { d2 = d1; d1 = d; near = s; } else if (d < d2) d2 = d;
    }
    if (!near || Math.sqrt(d2) - Math.sqrt(d1) < 0.1) return tone[0];
    const lum = -((x - near[0]) / cw) * 0.6 - ((y - near[1]) / ch) * 0.8 + (near[2] - 0.5) * 0.9;
    return lum > 0.42 ? tone[2] : lum > 0.05 ? mix(tone[1], tone[2], 0.3) : lum > -0.45 ? tone[1] : mix(tone[1], tone[0], 0.55);
  };
  // An outcrop from x to x + ww: its top seen from above, a brow, its face. sides: how far the shoulders fall (0-1)
  st.outcrop = (x, ww, top, bottom, { sides = 0.5, deep = 0.32, power = 2.8, moss = spec.chance(0.45), tone = rock } = {}) => {
    const tall = bottom - top;
    const line = [];
    const brow = [];
    for (let i = 0; i < ww; i += 1) {
      const u = Math.abs((i + 0.5 - ww / 2) / (ww / 2));
      const bump = (smooth(i, 3, 7, salt) - 0.5) * 7;
      line[i] = Math.round(Math.max(top, top + u ** power * tall * sides + bump + 1));
      brow[i] = Math.min(bottom - 6, Math.round(line[i] + tall * deep * (1 - u ** 3 * 0.75) + (smooth(i, 9, 6, salt + 2) - 0.5) * 5));
    }
    const light = tone.map((c) => mix(c, "#ffffff", 0.1));
    g.part((l) => {
      for (let i = 0; i < ww; i += 1) for (let y = line[i]; y < bottom; y += 1) {
        const px = x + i;
        let c;
        if (y < brow[i]) {
          c = y === line[i] ? light[2] : st.facet(px + 40, y * 1.7, light);
          if (moss && smooth(px, y * 2, 6, salt + 4) > 0.56) c = smooth(px, y * 2, 3, salt + 5) > 0.55 ? "#6f9a5a" : "#4f7a52";
        } else {
          c = st.facet(px, y, tone);
          const under = y - brow[i];
          if (under < 1) c = light[2]; else if (under < 3) c = mix(c, "#1a1424", 0.45);
          if (i > ww - 4) c = mix(c, tone[0], 0.6);
        }
        l.px(px, y, c);
      }
    });
    return { line, brow, topAt: (px) => line[Math.max(0, Math.min(ww - 1, Math.round(px - x)))], browAt: (px) => brow[Math.max(0, Math.min(ww - 1, Math.round(px - x)))] };
  };
  // A smooth face cut into it, with rounded shoulders and a border.
  st.face = (x, y, ww, hh, { border = ww > 40, frieze = spec.int(0, 3), round = 4 } = {}) => {
    const inset = (j) => (j < round ? Math.round(round - Math.sqrt(Math.max(0, round * round - (round - j) ** 2))) : 0);
    for (let j = 0; j < hh; j += 1) {
      const c = inset(j);
      g.rect(x + c - 1, y + j - (j ? 0 : 1), ww - c * 2 + 2, 1, OUTLINE);
      for (let i = c; i < ww - c; i += 1) {
        const n = hash8(i >> 1, j, salt + 6);
        g.px(x + i, y + j, j < 2 ? cut[0] : i >= ww - 2 ? cut[0] : i === c ? cut[2] : n < 14 ? cut[2] : n > 238 ? mix(cut[1], cut[0], 0.4) : cut[1]);
      }
    }
    if (border && ww > 20) for (const px of [x + 1, x + ww - 4]) { // half columns
      g.rect(px, y + round, 3, hh - round, cut[2]); g.rect(px + 2, y + round, 1, hh - round, cut[0]);
      g.rect(px - 1, y + round, 5, 2, cut[2]); g.rect(px - 1, ground - 2, 5, 2, cut[2]);
    }
    if (frieze && hh > 24) { // a band of pattern
      const fy = y + 4;
      const tint = [null, "#b5483f", "#2f8f8a", "#c98a3a"][frieze];
      for (let i = 5; i < ww - 5; i += 1) { const k = i % 6; const up = frieze === 1 ? Math.abs(k - 3) : frieze === 2 ? (k < 3 ? 0 : 2) : k === 1 || k === 4 ? 1 : 0; g.rect(x + i, fy + up, 1, 2, tint); }
    }
  };
  const glow = (cx, cy, r, amount = 0.14) => halo(g, cx, cy, r, "#ffb04a", amount);
  // a small round window, its rim cut from the stone
  st.hole = (cx, cy, r = 3, share = 0.78) => light(g, spec, share, [cx - r - 3, cy - r - 3, r * 2 + 6, r * 2 + 6], (on) => {
    if (on) glow(cx, cy, r * 2.4);
    ring(g, cx, cy, r + 1.6, r + 1.6, cut[2], 1.7);
    ball(g, cx, cy, r + 0.2, r + 0.2, on ? ["#e08a3a", b.glass, "#ffe9a8"] : ["#1a1626", "#241f34", "#3a3450"]);
    g.rect(Math.round(cx - 0.5), Math.round(cy - r), 1, Math.round(r * 2), st.wood[0]);
    if (r > 2.6) g.rect(Math.round(cx - r), Math.round(cy - 0.5), Math.round(r * 2), 1, st.wood[0]);
  });
  // the same with a flat sill and an arch
  st.slit = (x, y, ww = 5, hh = 7, share = 0.78) => light(g, spec, share, [x - 3, y - 4, ww + 6, hh + 7], (on) => {
    if (on) glow(x + ww / 2, y + hh / 2, hh);
    g.rect(x - 1, y, ww + 2, hh + 1, cut[2]); g.rect(x, y - 2, ww, 2, cut[2]);
    g.rect(x, y, ww, hh, on ? b.glass : "#241f34"); g.rect(x + 1, y - 1, ww - 2, 1, on ? "#ffe9a8" : "#241f34");
    if (on) g.rect(x, y + hh - 2, ww, 2, "#e08a3a");
    g.rect(x + (ww >> 1), y - 1, 1, hh + 1, st.wood[0]); g.rect(x, y + (hh >> 1), ww, 1, st.wood[0]);
    g.rect(x - 2, y + hh, ww + 4, 1, cut[0]);
  });
  // the round door: a wheel of planks in a ring of stones
  st.roundDoor = ({ x, y, w: dw, h: dh } = spec.plan.door, color = st.door) => {
    const cx = x + dw / 2;
    const r = dw / 2 + 0.3;
    const cy = y + r + 0.5;
    const tone = ramp(color);
    for (let j = Math.floor(cy - r - 3); j < y + dh; j += 1) for (let i = Math.floor(cx - r - 3); i <= cx + r + 3; i += 1) {
      const dx = i + 0.5 - cx;
      const dy = Math.min(0, j + 0.5 - cy);
      const dist = Math.hypot(dx, dy);
      if (dist < r) g.px(i, j, dx < -r + 1.6 ? tone[2] : dx > r - 1.6 ? tone[0] : Math.floor(dx + 30) % 3 === 0 ? tone[0] : tone[1]);
      else if (dist < r + 2.2) { const a = Math.floor((Math.atan2(dy, dx) + 7) * 3.2); g.px(i, j, dist < r + 0.7 ? "#2a1d1c" : dy < 0 ? (a & 1 ? cut[2] : cut[1]) : j % 4 === 0 ? cut[0] : cut[2]); }
      else if (dist < r + 3) g.px(i, j, OUTLINE);
    }
    ball(g, cx, cy - 1, 1.8, 1.8, power ? ["#e08a3a", b.glass, "#ffe9a8"] : ["#2a2436", "#3f3850", "#6a6480"]);
    g.px(Math.round(cx + r - 3), Math.round(cy + 3), "#ffcf6a");
    g.rect(x - 3, ground, dw + 6, 1, cut[2]);
  };
  st.lamp = (x, y) => { // it burns unevenly, slowly
    g.rect(x + 1, y - 3, 1, 3, "#2a1d1c");
    mark(g, "lamp", [x - 6, y - 5, 15, 15]);
    g.flip(x - 6, y - 5, 15, 15, 4, (k) => { glow(x + 1.5, y + 2, [6.5, 5.6, 6, 5.2][k], 0.24); g.rect(x, y, 3, 4, "#2a1d1c"); g.rect(x + 1, y + 1, 1, 2, gleam(["#fff1b8", "#ffd98a", "#ffe9a8", "#ffcf7a"][k], "#5a5464")); g.px(x + 1, y - 1, "#7a5236"); });
  };
  // mushrooms that shine by themselves
  st.caps = (x, y, n, shade = GLOWCAP) => {
    const tint = gleam(shade, mix(shade, "#1a1424", 0.45));
    mark(g, "always", [x - 5, y - 9, n * 4 + 8, 12]);
    for (let i = 0; i < n; i += 1) {
      const big = (i + (salt & 1)) & 1;
      const px = x + i * 4 + (hash8(i, x, salt) & 1);
      const tall = big ? 2 + (hash8(i, x, salt + 1) & 1) : 1;
      halo(g, px + 0.5, y - tall, big ? 5 : 3.6, tint, 0.16);
      g.rect(px, y - tall, 1, tall, "#d8d0e0");
      g.rect(px - 1 - big, y - tall - 1, 3 + big * 2, 1, mix(tint, "#1a1424", 0.25)); g.rect(px - 1, y - tall - 2, 3, 1, tint);
      if (big) g.px(px - 1, y - tall - 2, mix(tint, "#ffffff", 0.7));
    }
  };
  st.crystals = (x, y, shade = "#b98be0") => { const tint = gleam(shade, mix(shade, "#1a1424", 0.45)); mark(g, "always", [x - 1, y - 9, 10, 10]); for (const [dx, tall, c] of [[0, 5, tint], [2, 8, mix(tint, "#ffffff", 0.35)], [5, 6, tint]]) g.part((l) => poly(l, [[x + dx, y], [x + dx, y - tall + 2], [x + dx + 1.5, y - tall], [x + dx + 3, y - tall + 2], [x + dx + 3, y]], c)); };
  // a chimney of loose stones, leaning a little
  st.chimney = (x, y, tall) => {
    g.part((l) => { fieldstone(l, x, y - tall, 7, tall + 2, cut, salt + 3); l.rect(x - 1, y - tall, 9, 2, cut[2]); l.rect(x + 2, y - tall, 3, 1, "#1a1424"); });
    if (spec.smokes) smoke(g, x + 3.5, y - tall, DARK_SMOKE);
  };
  st.pipe = (x, y, tall) => { g.part((l) => { l.rect(x, y - tall, 3, tall, "#5a5464"); l.rect(x, y - tall, 1, tall, "#8a8494"); l.rect(x - 1, y - tall - 2, 5, 2, "#3f3a48"); }); if (spec.smokes) smoke(g, x + 1.5, y - tall - 2, DARK_SMOKE, 0.8); };
  // a hide on two sticks, its edge ragged
  st.hideOver = (x, y, ww, tone = hide) => g.part((l) => { for (let i = 0; i < ww; i += 1) { const sag = Math.round(Math.sin((i / ww) * Math.PI) * 2); const end = 5 + (hash8(i >> 1, salt, 9) & 1); for (let j = 0; j < end; j += 1) l.px(x + i, y + sag + j, j === 0 ? tone[2] : j === end - 1 ? tone[0] : hash8(i >> 2, j >> 1, salt + 8) > 200 ? tone[0] : tone[1]); } });
  st.ladder = (x, y0, y1) => { g.rect(x - 1, y0, 7, y1 - y0, withAlpha("#1a1424", 0.35)); g.rect(x, y0, 1, y1 - y0, st.wood[2]); g.rect(x + 4, y0, 1, y1 - y0, st.wood[1]); for (let y = y0 + 2; y < y1; y += 3) g.rect(x + 1, y, 3, 1, st.wood[2]); };
  st.rope = (x0, y0, x1, y1, sag, washing = 0) => {
    const n = Math.max(1, Math.abs(x1 - x0));
    for (let i = 0; i <= n; i += 1) { const u = i / n; const y = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag); g.px(Math.round(x0 + (x1 - x0) * u), y, "#c8a878"); if (washing && i > 2 && i < n - 3 && i % 5 < 3) g.rect(Math.round(x0 + (x1 - x0) * u), y + 1, 1, 4, ["#d8c8a8", "#b0622e", "#5f8f88", "#8a6a9a"][(Math.floor(i / 5) + salt) & 3]); }
  };
  // a ledge you can sit on: a slab, a rail of rope
  st.ledge = (x, y, ww) => {
    g.part((l) => { l.rect(x, y, ww, 3, cut[1]); l.rect(x, y, ww, 1, cut[2]); l.rect(x + 1, y + 3, ww - 2, 1, cut[0]); });
    for (let i = 0; i < ww; i += 6) { g.rect(x + i, y - 6, 1, 6, st.wood[2]); if (i + 6 < ww) st.rope(x + i, y - 5, x + i + 6, y - 5, 1.6); }
    g.rect(x + ww - 1, y - 6, 1, 6, st.wood[2]);
  };
  st.barrel = (x) => g.part((l) => { tube(l, x, ground - 9, 7, 9, st.wood); l.rect(x, ground - 7, 7, 1, "#8a8494"); l.rect(x, ground - 3, 7, 1, "#8a8494"); });
  st.logs = (x, n) => { for (let i = 0; i < n; i += 1) { g.part((l) => ball(l, x + 2.5 + i * 5, ground - 2.5, 2.6, 2.6, st.wood)); g.px(x + 2 + i * 5, ground - 3, "#d0a878"); } if (n > 1) for (let i = 0; i < n - 1; i += 1) { g.part((l) => ball(l, x + 5 + i * 5, ground - 6.5, 2.6, 2.6, st.wood)); g.px(x + 4 + i * 5, ground - 7, "#d0a878"); } };
  // what stands along the foot of the wall, left and right of the door
  st.dress = (from, to) => {
    const { door } = spec.plan;
    for (const [a, z] of [[from, door.x - 6], [door.x + door.w + 6, to]]) {
      if (z - a < 7) continue;
      const what = spec.int(0, 5);
      const x = spec.int(a, Math.max(a, z - 9));
      if (what === 0) st.barrel(x);
      else if (what === 1) st.logs(x, Math.min(3, Math.floor((z - x) / 5)));
      else if (what < 4) st.caps(x + 1, ground, Math.min(3, Math.floor((z - x) / 3)));
      else if (what === 4) st.crystals(x, ground, spec.pick(["#b98be0", "#5fb0e0", GLOWCAP]));
    }
  };
  // a mushroom somebody lives under: cap, gills, stem
  st.mushroom = (cx, rim, rx, up, stemHalf, bottom, tone, { spots = true } = {}) => {
    const pale = ramp(spec.pick(["#d8c8b0", "#c8b8c0", "#d0c8d8"]), 0.34, 0.4);
    g.part((l) => {
      for (let y = rim - 2; y < bottom; y += 1) {
        const v = (y - rim) / (bottom - rim);
        const half = stemHalf * (0.8 + 0.2 * Math.abs(v * 1.6 - 0.5));
        const low = y - (bottom - 4);
        for (let x = Math.round(cx - half); x < cx + half; x += 1) {
          const u = (x + 0.5 - cx) / half;
          if (low > 0 && low > 1 + 3 * Math.sqrt(Math.max(0, 1 - u * u))) continue;
          l.px(x, y, u < -0.55 ? pale[2] : u > 0.5 ? pale[0] : hash8(x >> 1, y >> 3, salt) > 215 ? mix(pale[1], pale[0], 0.4) : pale[1]);
        }
      }
    });
    const lip = Math.max(3, Math.round(rx * 0.2));
    g.part((l) => { for (let x = Math.round(cx - rx + 2); x < cx + rx - 2; x += 1) { const u = (x + 0.5 - cx) / (rx - 1); const low = Math.round(rim + lip * Math.sqrt(Math.max(0, 1 - u * u))); l.rect(x, rim - 2, 1, Math.max(1, low - rim + 2), (Math.round(Math.atan2(u, 0.6) * 14) & 1) ? mix(pale[0], "#3a2a3a", 0.35) : pale[0]); } });
    g.part((l) => {
      for (let y = Math.floor(rim - up); y < rim + lip; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
        const u = (x + 0.5 - cx) / rx;
        const edge = rim + (lip * 0.45) * Math.sqrt(Math.max(0, 1 - u * u)) - 0.5;
        if (y > edge) continue;
        const v = (y + 0.5 - rim) / up;
        if (u * u + (v < 0 ? v * v : 0) > 1) continue;
        const lum = -u * 0.5 - v * 0.65 - 0.1;
        l.px(x, y, y > edge - 1.2 ? tone[0] : lum > 0.42 ? tone[2] : lum > -0.05 ? tone[1] : mix(tone[1], tone[0], 0.55));
      }
      if (spots) for (let i = 0; i < Math.round(rx / 3); i += 1) {
        const u = (hash8(i, salt, 71) / 255 - 0.5) * 1.5;
        const v = 0.12 + (hash8(i, salt, 72) / 255) * 0.68;
        if (u * u + v * v > 0.72) continue;
        const r = 1.2 + (hash8(i, salt, 73) / 255) * rx * 0.09;
        ball(l, cx + u * rx, rim - v * up, r * 1.2, r, [mix(tone[2], "#ffffff", 0.35), mix(tone[2], "#ffffff", 0.6), "#fff6e8"]);
      }
    });
    return pale;
  };
  return st;
}

function caveTown(g, b, spec) {
  const st = caveStyle(g, b, spec);
  ({ hall: caveHall, tower: caveTower, block: caveBlock, farm: caveFarm, hut: caveHut, shop: caveShop }[spec.kind] ?? caveHouse)(g, b, spec, st);
}

function caveHouse(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, half } } = spec;
  const { cut, wood } = st;
  const cx = w / 2;
  const dc = door.x + door.w / 2;
  const floors = Math.max(1, Math.min(2, spec.floors || 1));
  if (look === "cap") {
    const rim = Math.round(ground - Math.max(20, h * 0.42));
    const tone = spec.pick(CAPS);
    st.pipe(Math.round(cx + w * 0.2), rim - Math.round(h * 0.26), 9);
    st.mushroom(cx, rim, w / 2 - 1, Math.min(rim - 8, Math.round(h * 0.4)), half, ground, tone);
    st.hole(cx - half * 0.6, door.y - 1, 1.9); st.hole(cx + half * 0.6, door.y - 1, 1.9);
    if (h > 58) { g.part((l) => { ball(l, cx - w * 0.16, rim - h * 0.15, 5.4, 5.4, tone); }); st.hole(cx - w * 0.16, rim - h * 0.14, 2.8); }
    st.roundDoor({ ...door, x: Math.round(cx - 5), w: 10, y: ground - 12, h: 12 });
    st.lamp(Math.round(cx - half) - 4, rim + 5);
    if (spec.chance(0.6)) st.caps(Math.round(cx + half) - 5, ground, 1, tone[2]);
    return;
  }
  if (look === "stone") {
    // stones without mortar, a roof of slabs, props from the mine
    const wallH = Math.round(h * (floors === 2 ? 0.54 : 0.44));
    const y = ground - wallH;
    g.part((l) => fieldstone(l, 3, y - 1, w - 6, wallH + 1, cut, spec.salt));
    const plan = layout(door, 3, y, w - 6, wallH, floors, { winW: 5, winH: 6 });
    for (const p of plan.wins) st.slit(p.x, p.y + 1, 5, 6);
    doorway(g, door, st.door, { frame: wood[0], arch: true, glass: b.glass, step: cut[2] });
    const slab = spec.chance(0.5) ? st.rock.map((c) => mix(c, "#ffffff", 0.08)) : ramp("#7a4f3a");
    const chx = spec.chance(0.5) ? w - 15 : 8;
    if (spec.chance(0.45)) { // hides instead of slabs, sewn together
      g.part((l) => { for (let j = 0; j < y - 4; j += 1) { const inset = Math.round(5 * (1 - j / (y - 4))); for (let i = inset; i < w - inset; i += 1) { const n = hash8(Math.floor((i + (j >> 3) * 5) / 11), j >> 3, spec.salt); const seam = (i + (j >> 3) * 5) % 11 === 0 || j % 8 === 7; l.px(i, 9 + j, j < 1 ? st.hide[2] : seam ? st.hide[0] : n < 80 ? st.hide[2] : n > 190 ? mix(st.hide[1], st.hide[0], 0.5) : st.hide[1]); } } });
      st.rope(2, y - 1, w - 3, y - 1, 2);
    } else g.part((l) => slope(l, 0, 8, w, y - 4, slab, { inset: 4, course: 5, tile: 8, seed: spec.salt }));
    st.chimney(chx, 17, 12);
    if (spec.chance(0.5)) st.caps(chx > cx ? 9 : w - 21, 13, 3);
    st.lamp(door.x > cx ? door.x - 6 : door.x + door.w + 3, door.y + 1);
    st.dress(6, w - 6);
    return;
  }
  if (look === "burrow") {
    // a long low hill with a door as round as a wheel
    const top = Math.round(h * 0.26);
    const hill = st.outcrop(2, w - 4, top, ground, { sides: 0.62, deep: 0.36, power: 2, moss: true });
    st.chimney(Math.round(dc > cx ? w * 0.26 : w * 0.68), hill.topAt(dc > cx ? w * 0.26 : w * 0.68) + 6, 11);
    const y = Math.max(hill.browAt(dc) + 1, door.y - 7);
    st.face(door.x - 5, y, door.w + 10, ground - y, { border: false, round: 6 });
    st.roundDoor();
    for (const wx of [dc - 19, dc + 19, dc - 33, dc + 33]) if (wx > 8 && wx < w - 8 && hill.browAt(wx) < ground - 14) st.hole(wx, ground - 9, 3);
    st.lamp(door.x + door.w + 6, door.y - 2);
    for (let i = 0; i < 3; i += 1) if (spec.chance(0.6)) { const x = spec.int(8, w - 14); st.caps(x, hill.topAt(x) + 5, spec.int(1, 3)); }
    st.dress(5, w - 5);
    return;
  }
  // cut into a boulder as big as a house
  const top = 9;
  const hill = st.outcrop(2, w - 4, top, ground, { sides: spec.pick([0.25, 0.4, 0.55]), deep: 0.26, power: spec.pick([2.4, 3.4]) });
  const chx = Math.round(dc > cx ? w * 0.24 : w * 0.7);
  if (spec.chance(0.7)) st.chimney(chx, hill.topAt(chx) + 7, 10); else st.pipe(chx, hill.topAt(chx) + 7, 11);
  const fw = Math.round(Math.min(w - 12, w * (0.62 + spec.next() * 0.2)));
  const fx = Math.round(Math.max(6, Math.min(w - 6 - fw, dc - fw / 2)));
  const fy = Math.max(hill.browAt(fx + 3), hill.browAt(fx + fw - 3), hill.browAt(cx)) + 2;
  const carved = spec.chance(0.7) && ground - fy > 20;
  if (carved) st.face(fx, fy, fw, ground - fy);
  if (ground - fy > 32 && fw > 24) { // a room above, and a ledge to look down from
    const uy = fy + 9;
    const n = Math.max(1, Math.floor(fw / 15));
    for (let i = 0; i < n; i += 1) st.slit(Math.round(fx + (fw / n) * (i + 0.5) - 2), uy, 5, 6);
    if (spec.chance(0.6)) { st.ledge(fx + 3, uy + 11, fw - 6); if (door.x - fx > 12) st.ladder(fx + 4, uy + 11, ground); else if (fx + fw - door.x - door.w > 14) st.ladder(fx + fw - 10, uy + 11, ground); }
  }
  for (const s of [-1, 1]) { const x = dc + s * 13.5; if (x > fx + 3 && x < fx + fw - 3) (spec.salt & 1 ? st.hole(x, ground - 9, 2.8) : st.slit(Math.round(x) - 2, ground - 12, 5, 6)); }
  st.roundDoor();
  if (spec.chance(0.45)) { st.hideOver(door.x - 5, door.y - 6, door.w + 10); for (const x of [door.x - 5, door.x + door.w + 4]) g.rect(x, door.y - 1, 1, door.h + 1, wood[2]); }
  else st.lamp(Math.round(dc) - 1, door.y - 8);
  if (spec.chance(0.5)) st.caps(Math.round(w * 0.42), hill.topAt(w * 0.42) + 5, 3);
  if (spec.chance(0.35)) st.crystals(dc > cx ? 5 : w - 14, hill.topAt(dc > cx ? 8 : w - 9) + 6, spec.pick(["#b98be0", GLOWCAP]));
  st.dress(5, w - 5);
}

function caveHut(g, b, spec, st) {
  const { w, h, plan: { look, ground, door, half } } = spec;
  const cx = w / 2;
  if (look === "cap") {
    const tone = spec.pick(CAPS);
    const rim = Math.round(ground - Math.max(15, h * 0.4));
    if (spec.chance(0.6)) st.pipe(Math.round(cx + w * 0.17), rim - Math.round(h * 0.2), 7);
    st.mushroom(cx, rim, w / 2 - 1, Math.min(rim - 5, Math.round(h * spec.pick([0.34, 0.42, 0.5]))), half, ground, tone);
    st.roundDoor({ ...door, x: Math.round(cx - 4), w: 8, y: ground - 11, h: 11 });
    if (h > 40) { st.hole(cx - w * 0.17, rim - h * 0.14, 2.3); }
    if (spec.chance(0.7)) st.lamp(Math.round(cx + half) + 1, rim + (w < 32 ? 0 : 2)); else st.caps(Math.round(cx + half) - 4, ground, 1, tone[2]);
    return;
  }
  if (look === "tent") {
    // hides over a ring of poles, a fire inside
    const top = spec.int(9, 13);
    const [red, pale] = spec.pick([["#b0482e", "#e8d2a8"], ["#2f8a8a", "#dfe8d0"], ["#c88a2e", "#4a2f2a"], ["#7a4a9a", "#e8c8e0"], ["#4f7a3a", "#e8d2a8"]]);
    const [every, from] = spec.pick([[13, 10], [9, 7], [18, 13], [40, 36]]);
    const drawn = spec.int(0, 4);
    for (const dx of [-3, 0, 3]) stroke(g, cx + dx * 0.3, top + 3, cx + dx * 1.7, 2, st.wood[2], 1.2);
    if (spec.smokes) smoke(g, cx, top - 3, DARK_SMOKE, 0.8);
    g.part((l) => {
      for (let y = top; y < ground; y += 1) {
        const hw = 3 + (w / 2 - 6) * ((y - top) / (ground - 4 - top)) ** 0.9;
        for (let x = Math.round(cx - hw); x < cx + hw; x += 1) {
          const u = (x + 0.5 - cx) / hw;
          if (y > ground - 4 + 3 * Math.sqrt(Math.max(0, 1 - u * u))) continue;
          const seam = Math.abs(((u * 2.6 + 8) % 1) - 0.5) < 0.07;
          const band = (y - top) % every > from;
          l.px(x, y, seam ? st.hide[0] : band ? (((x + y) >> 1) & 1 ? pale : red) : u < -0.5 ? st.hide[2] : u > 0.45 ? st.hide[0] : st.hide[1]);
        }
      }
    });
    // what its people painted on it
    const my = Math.round(top + (ground - top) * 0.46);
    if (drawn === 1) { ring(g, cx, my, 3, 3, red, 1.2); g.rect(Math.round(cx) - 1, my - 1, 2, 2, pale); }
    else if (drawn === 2) for (const s of [-1, 1]) { g.rect(Math.round(cx + s * 4) - 1, my, 3, 3, red); for (const k of [-1, 0, 1]) g.px(Math.round(cx + s * 4) + k, my - 2, red); } // two hands
    else if (drawn === 3) { g.rect(Math.round(cx) - 3, my, 6, 2, red); for (const k of [-3, -1, 1, 2]) g.px(Math.round(cx) + k, my + 2, red); g.rect(Math.round(cx) + 3, my - 1, 2, 2, red); g.px(Math.round(cx) + 4, my - 2, red); } // an animal
    mark(g, "fire", [cx - 12, ground - 18, 24, 18]);
    halo(g, cx, ground - 6, 11, "#ffb04a", 0.2);
    for (let y = 0; y < 13; y += 1) { const hw = 0.8 + y * 0.32; g.rect(Math.round(cx - hw), ground - 13 + y, Math.max(1, Math.round(hw * 2)), 1, y > 7 ? gleam("#ffcf6a", "#5a3a2a") : gleam("#e08a3a", "#3a2a28")); }
    stroke(g, cx, ground - 14, cx - 5.4, ground - 1, st.hide[2], 1.4); stroke(g, cx, ground - 14, cx + 5.4, ground - 1, st.hide[0], 1.4);
    return;
  }
  const hill = st.outcrop(2, w - 4, 10, ground, { sides: 0.6, deep: 0.3, power: 2.1 });
  st.pipe(Math.round(w * 0.68), hill.topAt(w * 0.68) + 5, 8);
  st.roundDoor({ ...door, x: Math.round(cx - 5), w: 10, y: ground - 13, h: 13 });
  if (w > 32) { st.hole(6.5, ground - 9, 1.8); st.hole(w - 6.5, ground - 9, 1.8); }
  st.caps(Math.round(w * 0.3), hill.topAt(w * 0.3) + 4, 2);
}

function caveShop(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { cut, wood } = st;
  const left = door.x < w / 2;
  const [ca, cb] = clothOf(b, spec);
  const goods = goodsOf(b, spec);
  const gx = left ? door.x + door.w + 6 : 7;
  const gw = w - door.w - 21;
  const label = tradeOf(spec, SHOP_SIGNS.cave);
  spec.trade = label;
  if (look === "stall") {
    // under a mushroom wide enough for the whole street
    const tone = spec.pick(CAPS);
    const rim = Math.round(h * 0.46);
    st.mushroom(w / 2, rim, w / 2 - 1, rim - 7, w / 2 - 6, ground, tone);
    g.part((l) => { l.rect(2, ground - 3, w - 4, 3, cut[1]); l.rect(2, ground - 3, w - 4, 1, cut[2]); });
  } else {
    const hill = st.outcrop(2, w - 4, 8, ground, { sides: 0.3, deep: 0.26, power: 3.4 });
    st.chimney(left ? w - 18 : 10, hill.topAt(left ? w - 15 : 13) + 6, 9);
    const fy = Math.max(hill.browAt(8), hill.browAt(w / 2), hill.browAt(w - 8)) + 2;
    st.face(5, fy, w - 10, ground - fy, { frieze: 0 });
    if (spec.chance(0.6)) st.caps(Math.round(w * 0.4), hill.topAt(w * 0.4) + 5, 3);
  }
  // the counter: a wide arch full of light
  const gy = ground - 17;
  mark(g, "shop", [gx - 3, gy - 2, gw + 6, 14]);
  halo(g, gx + gw / 2, gy + 7, gw * 0.7, "#ffb04a", 0.12);
  g.rect(gx - 1, gy - 1, gw + 2, 18, wood[0]); g.rect(gx, gy - 2, gw, 1, wood[0]);
  g.rect(gx, gy, gw, 10, gleam("#c8743a", "#2f2838")); g.rect(gx, gy, gw, 4, gleam(b.glass, "#3a3246")); g.rect(gx, gy, gw, 1, gleam("#ffe9a8", "#4a4256"));
  for (let i = 2; i < gw - 3; i += 5) { g.rect(gx + i, gy + 5, 3, 5, gleam(goods[(i >> 1) % 3], mix(goods[(i >> 1) % 3], "#1a1424", 0.4))); g.rect(gx + i, gy + 5, 3, 1, mix(goods[(i >> 1) % 3], "#ffffff", 0.45)); if (i % 10 < 5) g.rect(gx + i + 1, gy + 1, 1, 3, wood[0]); }
  g.rect(gx - 1, gy + 10, gw + 2, 2, wood[2]); g.rect(gx - 1, gy + 12, gw + 2, 5, wood[1]); for (let i = 3; i < gw; i += 4) g.rect(gx + i, gy + 12, 1, 5, wood[0]);
  g.part((l) => awning(l, gx - 3, gy - 6, gw + 6, 6, ca, cb, 4));
  st.roundDoor();
  // the board hangs from ropes
  const sw = Math.min(w - 12, textWidth(label, "3x5") + 9);
  const sy = gy - 16;
  const sx = Math.round(Math.max(5, Math.min(w - 5 - sw, gx + gw / 2 - sw / 2)));
  g.rect(sx + 2, sy - 4, 1, 4, "#c8a878"); g.rect(sx + sw - 3, sy - 4, 1, 4, "#c8a878");
  g.part((l) => { l.rect(sx, sy, sw, 9, wood[1]); l.rect(sx, sy, sw, 1, wood[2]); });
  litText(g, label, sx + sw / 2, sy + 2, "#ffe0a0", sw - 2);
  st.lamp(left ? door.x + door.w + 2 : door.x - 5, door.y - 4);
}

function caveTower(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { cut, rock, wood } = st;
  const cx = w / 2;
  if (look === "pillar") {
    // a pillar older than the town, hollowed out floor by floor, a ring of ledges
    const top = 20;
    const half = (y) => { const v = (y - top) / (ground - top); return (w / 2 - 3) * (0.62 + 0.38 * Math.abs(v * 2 - 1) ** 1.8); };
    const r0 = half(top);
    g.part((l) => {
      for (let y = top; y < ground; y += 1) { const hw = half(y); for (let x = Math.round(cx - hw); x < cx + hw; x += 1) { const u = (x + 0.5 - cx) / hw; if (y > ground - 4 + 3 * Math.sqrt(Math.max(0, 1 - u * u))) continue; let c = st.facet(x, y); if (u > 0.55) c = mix(c, rock[0], 0.6); else if (u < -0.7) c = mix(c, rock[2], 0.4); l.px(x, y, c); } }
      for (let x = Math.round(cx - r0); x < cx + r0; x += 1) { const u = (x + 0.5 - cx) / r0; const d = 6 * Math.sqrt(1 - u * u); l.rect(x, Math.round(top - d), 1, Math.round(d * 2), hash8(x >> 1, 3, spec.salt) > 150 ? rock[2] : mix(rock[1], rock[2], 0.6)); }
    });
    // on top: a lamp of crystal that stands for the sun
    mark(g, "always", [cx - 15, 0, 30, 24]);
    halo(g, cx, 9, 15, GLOWCAP, 0.2);
    for (const [dx, tall, c] of [[-6, 9, gleam("#2fa09a", "#1f5a5c")], [2, 10, gleam("#2fa09a", "#1f5a5c")], [-3, 16, gleam(GLOWCAP, "#2f7a78")]]) g.part((l) => { poly(l, [[cx + dx, 19], [cx + dx, 19 - tall + 4], [cx + dx + 3, 19 - tall], [cx + dx + 6, 19 - tall + 4], [cx + dx + 6, 19]], c); l.rect(Math.round(cx + dx + 1), 19 - tall + 5, 1, tall - 6, "#d8fff8"); });
    const n = Math.max(3, Math.round((ground - top - 26) / 21));
    for (let f = 0; f < n; f += 1) {
      const y = Math.round(top + 13 + ((ground - 30 - top - 13) * f) / Math.max(1, n - 1));
      const hw = half(y + 12);
      for (const u of f & 1 ? [-0.5, 0.42] : [0]) st.slit(Math.round(cx + u * hw) - 2, y, 5, 7);
      if (f < n - 1 || n < 4) { for (let x = Math.round(cx - hw - 2); x < cx + hw + 2; x += 1) { const u = (x + 0.5 - cx) / (hw + 2); const yy = Math.round(y + 11 + 3 * Math.sqrt(Math.max(0, 1 - u * u))); g.rect(x, yy, 1, 2, u > 0.4 ? cut[0] : cut[2]); g.rect(x, yy + 2, 1, 1, OUTLINE); g.rect(x, yy - 4, 1, 1, "#c8a878"); if (x % 5 === 0) g.rect(x, yy - 4, 1, 4, wood[2]); } }
    }
    st.roundDoor();
    st.lamp(door.x - 7, door.y - 2);
    return;
  }
  // a spire that grew from the floor, windows winding up it
  const top = 9;
  const lean = spec.pick([-3, 0, 3]);
  const widthAt = (y) => { const v = (y - top) / (ground - top); return 2.5 + (w / 2 - 4.5) * v ** 0.72 + (smooth(y, 5, 9, spec.salt) - 0.5) * 3 * (1 - v); };
  const midAt = (y) => cx + lean * (1 - (y - top) / (ground - top));
  // a smaller one beside it
  const side = spec.chance(0.5) ? -1 : 1;
  g.part((l) => { const t2 = Math.round(h * 0.44); for (let y = t2; y < ground; y += 1) { const v = (y - t2) / (ground - t2); const hw = 1.5 + w * 0.17 * v ** 0.8; const c2 = cx + side * w * 0.27; for (let x = Math.round(c2 - hw); x < c2 + hw; x += 1) if (x >= 2 && x < w - 2) l.px(x, y, x > c2 + hw * 0.4 ? rock[0] : st.facet(x + 30, y)); } });
  g.part((l) => {
    for (let y = top; y < ground; y += 1) {
      const hw = widthAt(y);
      const m = midAt(y);
      for (let x = Math.max(2, Math.round(m - hw)); x < Math.min(w - 2, m + hw); x += 1) { const u = (x + 0.5 - m) / hw; const ribbed = (y + Math.round(u * u * 4)) % 13 === 0; let c = st.facet(x, y); if (ribbed) c = rock[0]; if (u > 0.5) c = mix(c, rock[0], 0.6); else if (u < -0.6) c = mix(c, rock[2], 0.4); l.px(x, y, c); }
    }
  });
  g.part((l) => { l.rect(2, ground - 3, w - 4, 3, rock[1]); l.rect(2, ground - 3, w - 4, 1, rock[2]); });
  const n = Math.max(4, Math.round((h - 50) / 15));
  for (let i = 0; i < n; i += 1) {
    const y = Math.round(top + 22 + ((ground - 32 - top - 22) * i) / (n - 1));
    const u = Math.sin(i * 1.7 + spec.salt) * 0.52;
    const hw = widthAt(y);
    if (hw < 7) st.hole(midAt(y), y, 1.7);
    else if (hw < 12) st.hole(midAt(y) + u * hw * 0.5, y, 2.3);
    else {
      const wx = Math.round(midAt(y) + u * hw) - 2;
      st.slit(wx, y - 3, 5, 7);
      if (hw > 14 && i % 2 === (spec.salt & 1)) { const other = Math.round(midAt(y) - u * hw * 0.9); if (Math.abs(other - wx) > 9) st.hole(other, y, 2.2); st.ledge(wx - 4, y + 8, 13); }
    }
  }
  // bridges of rope to the little one, a lantern at the tip
  const by = Math.round(h * 0.62);
  st.rope(midAt(by) + side * widthAt(by) * 0.6, by, cx + side * w * 0.3, by + 3, 4, 1);
  st.lamp(Math.round(midAt(top + 6) + 4), top + 9);
  if (spec.chance(0.6)) st.caps(side < 0 ? w - 14 : 6, Math.round(ground - 3), 3);
  st.roundDoor();
  st.lamp(door.x - 7, door.y - 2);
}

function caveHall(g, b, spec, st) {
  const { w, h, plan: { look, ground, door } } = spec;
  const { cut, wood } = st;
  const cx = w / 2;
  const hill = st.outcrop(2, w - 4, 8, ground, { sides: 0.24, deep: 0.2, power: 4 });
  for (let i = 0; i < 3; i += 1) { const x = Math.round(w * (0.14 + i * 0.32) + spec.int(-3, 3)); if (spec.chance(0.6)) st.caps(x, hill.topAt(x) + 5, spec.int(2, 4)); else st.crystals(x, hill.topAt(x) + 7, spec.pick(["#b98be0", GLOWCAP, "#5fb0e0"])); }
  if (look === "arches") {
    // three arches as wide as a street, fires behind them
    const fy = hill.browAt(cx) + 4;
    const n = w > 104 ? 5 : 3;
    const step = (w - 14) / n;
    st.face(6, fy, w - 12, ground - fy, { border: false, frieze: 0, round: 3 });
    for (let i = 10; i < w - 10; i += 1) { const k = i % 8; g.rect(i, fy + 4 + Math.abs(k - 4), 1, 2, i % 16 < 8 ? "#b5483f" : "#2f8f8a"); }
    for (let k = 0; k < n; k += 1) {
      const aw = Math.round(step) - 6;
      const x = Math.round(7 + step * k + 3);
      const tall = ground - fy - 14 - (k === n >> 1 ? 0 : 5);
      const y = ground - tall;
      g.part((l) => { for (let i = -2; i < aw + 2; i += 1) { const u = (i + 0.5 - aw / 2) / (aw / 2 + 2); const up = Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * aw * 0.5); l.rect(x + i, y - up + Math.round(aw * 0.5), 1, tall - Math.round(aw * 0.5) + up, i < 0 || i >= aw ? cut[2] : "#1a1424"); l.rect(x + i, y - up + Math.round(aw * 0.5), 1, 2, cut[2]); } });
      if (k !== n >> 1) mark(g, "fire", [x - 2, ground - tall, aw + 4, tall]);
      halo(g, x + aw / 2, ground - 5, aw * 0.75, "#ff9a3a", 0.24);
      if (k !== n >> 1) g.flip(x + aw / 2 - 5, ground - 13, 11, 13, 4, (q) => { const c = x + (aw >> 1); for (let j = 0; j < 9; j += 1) { const half = Math.max(0, 3.2 - j * 0.42 + Math.sin(q * 1.6 + j) * 0.6); g.rect(Math.round(c - half + Math.sin(q * 1.6 + j * 0.8) * 0.8), ground - 4 - j, Math.round(half * 2), 1, gleam(j < 3 ? "#ffe07a" : j < 6 ? "#ffa83a" : "#e0623a", "#1a1424")); } g.rect(c - 4, ground - 4, 8, 2, "#5a5464"); g.rect(c - 3, ground - 2, 6, 2, "#3f3a48"); });
      else { g.rect(door.x + 1, door.y + 8, door.w - 2, door.h - 8, wood[1]); for (let i = 3; i < door.w - 2; i += 3) g.rect(door.x + i, door.y + 8, 1, door.h - 8, wood[0]); g.rect(door.x + 1, door.y + 8, door.w - 2, 1, wood[2]); g.rect(door.x + 7, door.y + 8, 2, door.h - 8, wood[0]); for (const i of [3, 10]) g.rect(door.x + i, door.y + 11, 3, 4, gleam(b.glass, "#3f3850")); }
    }
    return;
  }
  // the temple: a gable, columns and a door cut from one piece of mountain
  const fw = Math.round(Math.min(w - 16, 92));
  const fx = Math.round(cx - fw / 2);
  const fy = Math.max(hill.browAt(cx), 18) + 1;
  const rise = Math.round(Math.min(13, fw * 0.17));
  const wy = fy + rise + 5;
  for (let i = -3; i < fw + 3; i += 1) { const u = Math.abs((i + 0.5 - fw / 2) / (fw / 2 + 3)); const y = Math.round(fy + u * rise); g.rect(fx + i, y - 1, 1, 1, OUTLINE); g.rect(fx + i, y, 1, 2, cut[2]); g.rect(fx + i, y + 2, 1, wy - y - 2, i < fw * 0.5 ? mix(cut[1], cut[0], 0.35) : mix(cut[1], cut[0], 0.55)); }
  mark(g, "always", [cx - 7, fy + rise * 0.72 - 7, 14, 14]); halo(g, cx, fy + rise * 0.72, 7, GLOWCAP, 0.3); ball(g, cx, fy + rise * 0.72, 3, 3, power ? ["#2fa09a", GLOWCAP, "#e8fffb"] : ["#1f5a5c", "#2f7a78", "#8ab8b8"]);
  g.rect(fx - 4, wy - 1, fw + 8, 5, OUTLINE); g.rect(fx - 3, wy, fw + 6, 2, cut[2]); g.rect(fx - 3, wy + 2, fw + 6, 1, cut[0]);
  for (let i = fx; i < fx + fw; i += 4) g.rect(i, wy + 2, 2, 1, "#c98a3a");
  g.rect(fx, wy + 4, fw, ground - wy - 4, mix(cut[0], "#1a1424", 0.45));
  // niches between the columns, somebody of stone in each
  const cols = fw > 74 ? 6 : 4;
  const step = (fw - 6) / (cols - 1);
  for (let k = 0; k < cols - 1; k += 1) {
    const mid = fx + 3 + step * (k + 0.5);
    if (Math.abs(mid - cx) < 5) continue;
    const y = wy + 10;
    g.rect(Math.round(mid) - 3, y, 7, ground - y - 6, "#2a2032"); g.rect(Math.round(mid) - 2, y - 1, 5, 1, "#2a2032");
    g.rect(Math.round(mid) - 1, y + 2, 3, 3, cut[2]); g.rect(Math.round(mid) - 2, y + 5, 5, Math.max(2, ground - y - 12), cut[1]); g.rect(Math.round(mid) + 2, y + 5, 1, Math.max(2, ground - y - 12), cut[0]);
    g.rect(Math.round(mid) - 3, ground - 6, 7, 2, cut[2]);
  }
  for (let k = 0; k < cols; k += 1) {
    const x = Math.round(fx + step * k);
    g.rect(x - 1, wy + 4, 8, ground - wy - 4, OUTLINE);
    g.rect(x, wy + 4, 6, ground - wy - 4, cut[1]); g.rect(x, wy + 4, 2, ground - wy - 4, cut[2]); g.rect(x + 4, wy + 4, 2, ground - wy - 4, cut[0]); g.rect(x + 2, wy + 8, 1, ground - wy - 12, mix(cut[1], cut[0], 0.4));
    g.rect(x - 1, wy + 4, 8, 2, cut[2]); g.rect(x - 1, ground - 3, 8, 3, cut[2]); g.rect(x - 1, ground - 3, 8, 1, "#ffffff40");
  }
  // the door, twice as high as anybody
  const dy = Math.max(wy + 7, door.y);
  halo(g, cx, dy + 12, 17, "#ffb04a", 0.2);
  g.rect(door.x - 2, dy - 2, door.w + 4, ground - dy + 2, cut[2]); g.rect(door.x - 1, dy - 1, door.w + 2, ground - dy + 1, "#2a1d1c");
  g.rect(door.x, dy, door.w, ground - dy, gleam("#ffcf6a", "#4a3440")); g.rect(door.x, dy, door.w, 3, gleam("#ffe9a8", "#5a4450")); g.rect(door.x, ground - 7, door.w, 7, gleam("#e08a3a", "#3f2c38"));
  for (const x of [door.x, door.x + door.w - 5]) { g.rect(x, dy, 5, ground - dy, st.door); g.rect(x, dy, 1, ground - dy, mix(st.door, "#ffffff", 0.3)); g.rect(x + 4, dy, 1, ground - dy, mix(st.door, "#1a1424", 0.4)); for (let j = 3; j < ground - dy - 2; j += 5) g.rect(x + 1, dy + j, 3, 2, mix(st.door, "#1a1424", 0.35)); }
  g.part((l) => { l.rect(door.x - 6, ground - 2, door.w + 12, 2, cut[2]); });
  st.lamp(door.x - 6, dy + 5); st.lamp(door.x + door.w + 3, dy + 5);
}

// A cliff full of doors: ledges, ladders, ropes with washing, a light in every hole.
function caveBlock(g, b, spec, st) {
  const { w, h, plan: { ground, door }, salt } = spec;
  const { cut } = st;
  const hill = st.outcrop(2, w - 4, 9, ground, { sides: 0.14, deep: 0.13, power: 4.5 });
  st.chimney(Math.round(w * 0.2), hill.topAt(w * 0.24) + 6, 9);
  if (w > 74) st.pipe(Math.round(w * 0.74), hill.topAt(w * 0.74) + 5, 8);
  st.caps(Math.round(w * 0.46), hill.topAt(w * 0.46) + 5, 4);
  const from = hill.browAt(w / 2) + 5;
  const floors = Math.max(3, Math.round((ground - from) / 23));
  const fh = (ground - from) / floors;
  const cells = Math.max(3, Math.floor((w - 10) / 17));
  const step = (w - 10) / cells;
  for (let f = floors - 1; f >= 0; f -= 1) {
    const y = Math.round(ground - f * fh);
    if (hash8(f, salt, 1) > 90) { // part of the floor is dressed stone
      const a = hash8(f, salt, 2) % Math.max(1, cells - 1);
      const n = 2 + (hash8(f, salt, 3) % Math.max(1, cells - 1 - a));
      const x = Math.round(5 + a * step);
      st.face(x, y - Math.round(fh) + 4, Math.min(w - 6 - x, Math.round(n * step)), Math.round(fh) - 4, { border: false, round: 3, frieze: hash8(f, salt, 4) & 3 });
    }
    for (let c = 0; c < cells; c += 1) {
      const mid = 5 + step * (c + 0.5);
      if (!f && Math.abs(mid - door.x - door.w / 2) < 13) continue;
      const n = hash8(c, f, salt + 5);
      if (n < 60 && f) { // a home of its own, straight onto the ledge
        const x = Math.round(mid) - 4;
        g.rect(x - 1, y - 14, 10, 13, cut[2]); g.rect(x, y - 15, 8, 1, cut[2]);
        doorway(g, { x, y: y - 13, w: 8, h: 11 }, CAVE_DOORS[n % 7], { frame: "#2a1d1c", arch: true, step: null, glass: b.glass });
      } else if (n < 160) st.slit(Math.round(mid) - 2, y - 14, 5, 7);
      else if (n < 225) st.hole(mid, y - 10, 3);
      else { st.hole(mid - 3.5, y - 10, 1.8); st.hole(mid + 3.5, y - 11, 1.8); }
    }
  }
  for (let f = 1; f < floors; f += 1) {
    const y = Math.round(ground - f * fh) - 2;
    const a = hash8(f, salt, 7) & 1 ? 4 : Math.round(w * 0.24);
    const ww = Math.round(w * (0.6 + (hash8(f, salt, 8) / 255) * 0.14));
    const x1 = Math.min(w - 4, a + ww);
    st.ledge(a, y, x1 - a);
    st.ladder(f & 1 ? x1 - 9 : a + 3, y, Math.round(y + fh));
    if (hash8(f, salt, 9) > 100) st.rope(a + 10, y - 13, Math.min(x1 - 4, a + 34), y - 13, 3, 1);
    if (hash8(f, salt, 10) > 120) st.hideOver(f & 1 ? a + 4 : x1 - 20, y - 19, 15);
    st.lamp(f & 1 ? a + 1 : x1 - 5, y - 11);
  }
  st.roundDoor();
  st.hideOver(door.x - 5, door.y - 7, door.w + 10);
  st.dress(6, w - 6);
}

// Mushrooms for the whole town: three terraces of wet earth, or logs in rows, and the farmer's rock beside them.
function caveFarm(g, b, spec, st) {
  const { w, h, plan: { look, ground, left, door }, salt } = spec;
  const { cut, wood } = st;
  const hw = 32;
  const hx = left ? 2 : w - 2 - hw;
  const x0 = left ? hx + hw - 3 : 2;
  const x1 = left ? w - 2 : hx + 3;
  const ww = x1 - x0;
  if (look === "terrace") {
    const rows = 3;
    const top = Math.round(h * 0.34);
    for (let r = 0; r < rows; r += 1) {
      const y = Math.round(top + ((ground - top) * r) / rows);
      const e = r === rows - 1 ? ground : Math.round(top + ((ground - top) * (r + 1)) / rows) + 6;
      const inset = (rows - 1 - r) * 3;
      const a = left ? x0 : x0 + inset;
      const z = left ? x1 - inset : x1;
      g.part((l) => { l.rect(a, y, z - a, 7, "#3a2a2a"); for (let i = 0; i < (z - a) / 2; i += 1) l.rect(a + ((hash8(i, r, salt) * (z - a - 2)) >> 8), y + (hash8(i, r, salt + 1) % 6), 2, 1, "#5a4238"); fieldstone(l, a, y + 6, z - a, e - y - 6, cut, salt + r); l.rect(a, y + 6, z - a, 1, cut[2]); });
      const tone = CAPS[(salt + r) % CAPS.length];
      for (let i = 5, k = 0; i < z - a - 5; i += 8, k += 1) {
        const tall = 5 + (hash8(i, r, salt + 2) % 4);
        const cx = a + i;
        mark(g, "always", [cx - 6, y - 4 - tall, 13, 13]);
        halo(g, cx + 0.5, y + 3 - tall, 6, tone[2], 0.12);
        g.rect(cx - 1, y + 4 - tall, 3, tall, "#d8c8b8"); g.rect(cx + 1, y + 4 - tall, 1, tall, "#a8988c");
        g.part((l) => ball(l, cx + 0.5, y + 3 - tall, 3.6, 2.7, power ? tone : tone.map((c) => mix(c, "#1a1424", 0.35))));
        g.px(cx - 1, y + 2 - tall, gleam("#fff6e8", "#b8a8b0"));
      }
    }
    if (spec.chance(0.7)) st.lamp(left ? x1 - 8 : x0 + 6, Math.round(top + (ground - top) * 0.6));
  } else {
    // logs in rows on trestles, oysters growing out of them; a trough of water that shines
    mark(g, "always", [x0, ground - 15, ww, 13]);
    g.part((l) => { l.rect(x0, ground - 7, ww, 7, cut[1]); l.rect(x0, ground - 7, ww, 1, cut[2]); l.rect(x0 + 2, ground - 9, ww - 4, 3, gleam("#2f8f9a", "#1f5a68")); l.rect(x0 + 2, ground - 9, ww - 4, 1, gleam("#8fe8e0", "#4a8f94")); });
    for (const x of [x0 + 3, x1 - 6]) g.part((l) => l.rect(x, Math.round(h * 0.28), 3, ground - 8 - Math.round(h * 0.28), wood[1]));
    const rows = Math.max(3, Math.floor((ground - 12 - h * 0.3) / 10));
    for (let r = 0; r < rows; r += 1) {
      const y = Math.round(h * 0.3 + r * 10);
      const tone = CAPS[(salt + r * 2) % CAPS.length];
      g.part((l) => { l.rect(x0 + 1, y, ww - 2, 5, wood[1]); l.rect(x0 + 1, y, ww - 2, 1, wood[2]); l.rect(x0 + 1, y + 4, ww - 2, 1, wood[0]); });
      for (let i = 4; i < ww - 6; i += 5) { const n = hash8(i, r, salt); if (n < 60) continue; g.part((l) => { ball(l, x0 + i + 1.5, y + 2 + (n & 1), 2.8, 1.9, tone); }, { outline: tone[0] }); g.rect(x0 + i + 1, y + 4 + (n & 1), 1, 2, "#e8dccc"); }
    }
    for (let i = 0; i < 4; i += 1) halo(g, x0 + 6 + i * (ww / 4), ground - 8, 6, GLOWCAP, 0.12);
  }
  const hill = st.outcrop(hx, hw, 11, ground, { sides: 0.42, deep: 0.26, power: 2.6 });
  st.chimney(left ? hx + 4 : hx + hw - 12, hill.topAt(left ? hx + 7 : hx + hw - 8) + 6, 9);
  const mid = door.x + door.w / 2;
  if (h > 56) st.hole(mid, door.y - 11, 2.6);
  st.roundDoor();
  st.lamp(left ? door.x + door.w + 4 : door.x - 7, door.y + 1);
}

// ---------------------------------------------------------------- the other side: shells, petals and glass that hold together for no reason

const PEARL = ["#a68fd0", "#e2d5f8", "#ffffff"];
const ODD = { rose: ["#b03f8e", "#ff7ac0", "#ffc8e8"], mint: ["#1f8a94", "#3fd6c8", "#b8fff2"], gold: ["#b8762a", "#ffcf4d", "#fff4c4"], dusk: ["#3a2266", "#6b45a0", "#a884e0"], sky: ["#3a64b8", "#6fa8f4", "#c8e4ff"], pearl: PEARL };
const INSIDE = "#fff0b0"; // the light that lives in these houses
const SEED = () => (power ? ["#ffa85a", INSIDE, "#ffffff"] : ["#8a5ab8", "#c49ae0", "#f0dcff"]);

function riftPlan(d) {
  const { w, h, kind } = d;
  const ground = h - 1;
  const at = (x, dw = 9, dh = 13) => ({ x: Math.round(x - dw / 2), y: ground - 2 - dh, w: dw, h: dh });
  const box = (x = 3, ww = w - 6) => [wallFoot(x, ww, ground)];
  const disc = (rx, ry = 4) => roundFoot(w / 2, ground - ry, rx, ry);
  if (kind === "tower") { const look = d.pick(["conch", "stack", "stack"]); return { look, ground, door: at(w / 2, 9, 14), foot: disc(w / 2 - 2, 5) }; }
  if (kind === "hall") return { look: d.pick(["fan", "fan", "doors"]), ground, door: at(w / 2, 14, 18), foot: box() };
  if (kind === "block") return { look: "drawers", ground, door: at(w * d.pick([0.28, 0.5, 0.72])), foot: box() };
  if (kind === "farm") { const left = d.chance(0.5); return { look: "farm", ground, left, door: at(left ? 17 : w - 17), foot: box() }; }
  if (kind === "hut") return { look: d.pick(["snail", "bell", "egg"]), ground, door: at(w / 2, 7, 11), foot: disc(w / 2 - 3, 3) };
  if (kind === "shop") { const look = d.pick(["clam", "clam", "jar"]); return { look, ground, door: at(d.chance(0.5) ? 11 : w - 11), foot: box() }; }
  const look = h >= 56 ? d.pick(["shell", "shell", "bud", "slices", "slices", "mirror", "prism"]) : d.pick(["shell", "bud", "slices", "prism"]);
  if (look === "slices" || look === "mirror") return { look, ground, door: at(w * d.pick([0.34, 0.5, 0.66])), foot: box() };
  return { look, ground, door: at(w / 2), foot: disc(w / 2 - 3) };
}

function riftStyle(g, b, spec) {
  const { w, salt, plan: { ground } } = spec;
  const names = ["rose", "mint", "gold", "sky", "dusk"];
  const first = spec.int(0, 4);
  const main = ODD[names[first]];
  const other = ODD[names[(first + spec.int(1, 4)) % 5]];
  const st = { main, other, third: ODD[names[(first + 2 + (salt & 1)) % 5]] };
  // mother of pearl: it changes colour as you walk past
  st.sheen = (x, y, tone, amount = 0.3) => { const v = smooth(x, y * 1.4, 13, salt); return v > 0.58 ? mix(tone, "#ffb8e0", amount) : v < 0.4 ? mix(tone, "#a8f4f0", amount) : tone; };
  st.shine = (cx, cy, r, amount = 0.18, color = "#fff0a8") => halo(g, cx, cy, r, color, amount);
  // windows: a drop, an eye, a moon. Lit by dice of their place, so a house may move with them in it.
  st.eye = (cx, cy, r = 3, k = 0) => {
    const n = hash8(Math.round(cx) + k * 31, Math.round(cy / 3), salt);
    if (n > 60) mark(g, "window", [cx - r * 2.3 - 1, cy - r * 2.3 - 1, r * 4.6 + 2, r * 4.6 + 2], 1 + hash8(Math.round(cx) + k * 31, 7, salt));
    const tone = n > 60 && power ? ["#ffa85a", INSIDE, "#ffffff"] : ["#2a1a58", "#46308a", "#8affea"];
    const shape = (salt + k) % 4;
    if (n > 60) st.shine(cx, cy, r * 2.3);
    if (shape === 0) { ball(g, cx, cy, r + 1, r + 1, [OUTLINE, OUTLINE, OUTLINE]); ball(g, cx, cy, r, r, tone); }
    else if (shape === 1) for (const [s, c] of [[1, null], [0, tone]]) for (let y = -r - 1; y <= r + 1; y += 1) { const v = (y + r + 1) / (r * 2 + 2); const half = (r + s) * Math.sin(Math.PI * Math.min(1, v ** 1.5)); if (half > 0.4) g.rect(Math.round(cx - half), Math.round(cy + y), Math.max(1, Math.round(half * 2)), 1, c ? (y < 0 ? c[2] : y > r * 0.5 ? c[0] : c[1]) : OUTLINE); }
    else if (shape === 2) { for (let x = -r - 2; x <= r + 2; x += 1) { const lid = r * 0.95 * (1 - (x / (r + 2.4)) ** 2); g.rect(Math.round(cx + x), Math.round(cy - lid - 1), 1, Math.round(lid * 2 + 2), OUTLINE); if (Math.abs(x) < r + 1.4) g.rect(Math.round(cx + x), Math.round(cy - lid), 1, Math.max(1, Math.round(lid * 2)), tone[1]); } g.rect(Math.round(cx) - 1, Math.round(cy - r * 0.6), 2, Math.max(2, Math.round(r * 1.2)), tone[0]); }
    else { ball(g, cx, cy, r + 1, r + 1, [OUTLINE, OUTLINE, OUTLINE]); ball(g, cx, cy, r, r, tone); ball(g, cx + r * 0.55, cy - r * 0.3, r * 0.8, r * 0.8, [tone[0], tone[0], tone[0]]); }
  };
  // a door is a hole with light in it
  st.way = ({ x, y, w: dw, h: dh } = spec.plan.door, rim = other) => {
    const r = dw / 2;
    mark(g, "lamp", [x - 3, y - 3, dw + 6, dh + 5]);
    st.shine(x + r, y + dh / 2, dh * 0.95, 0.22);
    for (const [s, color] of [[2.6, OUTLINE], [1.8, rim[2]], [0.6, rim[0]], [0, null]]) for (let j = Math.floor(y - s); j < y + dh; j += 1) for (let i = Math.floor(x - s); i < x + dw + s; i += 1) {
      const dx = i + 0.5 - x - r;
      const dy = Math.min(0, j + 0.5 - y - r);
      if (Math.hypot(dx, dy) > r + s) continue;
      const v = (j - y) / dh;
      g.px(i, j, color ?? (Math.abs(dx) < r * 0.45 && v > 0.25 ? gleam("#ffffff", "#e8c8f0") : v > 0.75 ? gleam("#ffd08a", "#a878c0") : gleam(INSIDE, "#c49ae0")));
    }
    g.rect(x - 2, y + dh, dw + 4, 2, "#ffffff"); g.rect(x - 2, y + dh + 1, dw + 4, 1, rim[0]);
  };
  // what it stands on: a plate of pearl
  st.plate = (rx, ry = 4, tall = 2, tone = ODD.dusk) => g.part((l) => drum(l, w / 2, ground - ry - tall, rx, ry, tall, tone, mix(tone[1], tone[2], 0.4)));
  st.slab = (x, ww, tall = 4, tone = ODD.dusk) => g.part((l) => { l.rect(x, ground - tall, ww, tall, tone[1]); l.rect(x, ground - tall, ww, 1, tone[2]); l.rect(x + ww - 3, ground - tall + 1, 3, tall - 1, tone[0]); for (let i = 2; i < ww - 4; i += 5) l.rect(x + i, ground - tall + 2, 2, 1, tone[0]); });
  // something that hangs in the air, and rises and sinks by a pixel
  st.float = (x, y, ww, hh, late, draw) => g.flip(x - 7, y - 7, ww + 14, hh + 15, 2, (k) => draw(k), "quick", { hold: 4, late });
  // a spiral: every point knows how far across its whorl it lies
  st.spiral = (cx, cy, r, tone, { dir = 1, tint = other, low = Infinity } = {}) => g.part((l) => {
    const grow = Math.log(2.15);
    for (let y = Math.floor(cy - r); y <= Math.min(low, cy + r); y += 1) for (let x = Math.floor(cx - r); x <= cx + r; x += 1) {
      const dx = (x + 0.5 - cx) * dir;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > r) continue;
      const turn = Math.atan2(dy, dx) / (Math.PI * 2);
      const t = Math.log(Math.max(0.6, dist) / r) / grow - turn + 20;
      const u = t - Math.floor(t);
      const rib = Math.abs(((turn * 26 + 50) % 1) - 0.5) < 0.11 && u > 0.12;
      const lum = Math.sin(u * Math.PI) * 0.7 + (-dx * dir - dy) / r * 0.4;
      let c = lum > 0.68 ? tone[2] : lum > 0.1 ? tone[1] : tone[0];
      if (dist < r * 0.46) c = mix(c, tint[1], 0.45);
      if (rib) c = mix(c, tone[0], 0.35);
      l.px(x, y, u < 0.07 ? tone[0] : u < 0.13 ? mix(tone[0], tint[1], 0.5) : st.sheen(x, y, c, 0.22));
    }
  });
  // one petal, from its foot to its tip
  st.petal = (x0, y0, x1, y1, half, tone, { outline = OUTLINE } = {}) => g.part((l) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const pad = half + 2;
    for (let y = Math.floor(Math.min(y0, y1) - pad); y < Math.max(y0, y1) + pad; y += 1) for (let x = Math.floor(Math.min(x0, x1) - pad); x < Math.max(x0, x1) + pad; x += 1) {
      const t = ((x + 0.5 - x0) * ux + (y + 0.5 - y0) * uy) / len;
      if (t < 0 || t > 1) continue;
      const s = (x + 0.5 - x0) * -uy + (y + 0.5 - y0) * ux;
      const hw = half * Math.sin(Math.PI * t ** 0.72) ** 0.8;
      if (Math.abs(s) > hw) continue;
      const v = s / Math.max(1, hw);
      const vein = Math.abs(s) < 0.6 && t < 0.85;
      l.px(x, y, vein ? mix(tone[1], tone[2], 0.6) : t > 0.82 ? tone[2] : v < -0.55 ? tone[2] : v > 0.5 ? tone[0] : st.sheen(x, y, t < 0.3 ? mix(tone[1], INSIDE, 0.35) : tone[1], 0.18));
    }
  }, { outline });
  // glass with a room behind it: facets that catch the light
  st.crystal = (pts, tone) => g.part((l) => {
    poly(l, pts, tone[1]);
    const xs = pts.map((p) => p[0]);
    const [a, z] = [Math.min(...xs), Math.max(...xs)];
    const ys = pts.map((p) => p[1]);
    const [t, e] = [Math.min(...ys), Math.max(...ys)];
    for (let y = Math.floor(t); y < e; y += 1) for (let x = Math.floor(a); x < z; x += 1) {
      if (x < 0 || y < 0 || x >= w || l.data[y * w + x] >>> 24 !== 255) continue;
      const v = (y - t) / (e - t);
      const u = (x - a) / (z - a) + (v < 0.3 ? (0.3 - v) * 0.5 : 0); // the edges lean in towards the point
      const c = u < 0.3 ? tone[2] : u < 0.62 ? tone[1] : tone[0];
      l.px(x, y, (x + y * 2) % 23 < 2 && u < 0.62 ? "#ffffff" : v > 0.6 ? mix(c, gleam(INSIDE, "#ffd6f0"), (v - 0.6) * (power ? 0.8 : 0.4)) : c);
    }
  });
  st.bubbles = (x, y, n) => g.flip(x - 4, y - 26, 10, 28, 8, (k) => { for (let i = 0; i < n; i += 1) { const age = ((k + i * (8 / n)) % 8) / 8; const r = 1 + (i & 1); const px = Math.round(x + Math.sin(age * 7 + i * 2) * 2); const py = Math.round(y - age * 23); g.rect(px, py, r, r, withAlpha(i & 1 ? "#8affea" : "#ffd6f0", 0.9 - age * 0.7)); } });
  st.flower = (x, y, tall, tone) => { g.rect(x, y - tall, 1, tall, "#3fd6c8"); g.rect(x - 1, y - tall - 2, 3, 2, tone[1]); g.px(x - 1, y - tall - 2, tone[2]); g.px(x, y - tall - 1, gleam(INSIDE, "#e0b8e8")); if (tall > 4) g.px(x + 1, y - 2, "#6fd8a0"); };
  return st;
}

function riftTown(g, b, spec) {
  const st = riftStyle(g, b, spec);
  ({ tower: riftTower, hall: riftHall, block: riftBlock, farm: riftFarm, hut: riftHut, shop: riftShop }[spec.kind] ?? riftHouse)(g, b, spec, st);
}

// A room of the other side: a box with a lid, or one that forgot which way is up.
function riftRoom(g, st, x, y, w, h, tone, { eyes = true, upside = false, k = 0, lid = 4 } = {}) {
  g.part((l) => {
    l.rect(x, y, w, h, tone[1]);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) l.px(x + i, y + j, i === 0 ? tone[2] : i > w - 4 ? tone[0] : st.sheen(x + i, y + j, tone[1], 0.25));
    const ly = upside ? y + h - lid : y;
    l.rect(x, ly, w, lid, tone[2]); l.rect(x, upside ? ly : ly + lid - 1, w, 1, tone[0]);
  });
  if (!eyes) return;
  const n = Math.max(1, Math.floor((w - 4) / 13));
  for (let i = 0; i < n; i += 1) st.eye(x + ((i + 0.5) * w) / n - 0.5, y + h / 2 + (upside ? -lid / 2 : lid / 2), Math.min(3, h / 2 - lid / 2 - 2), k + i);
}

function riftHouse(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { main, other, third } = st;
  const cx = w / 2;
  if (look === "shell") {
    // something lived in it before
    const dir = spec.chance(0.5) ? 1 : -1;
    const r = Math.min(w / 2 - 2, (h - 12) / 2);
    const cy = ground - 5 - r + 3;
    st.plate(w / 2 - 3);
    st.shine(cx, cy, r * 1.15, 0.12, main[1]);
    const body = spec.chance(0.45) ? PEARL : main;
    st.spiral(cx, cy, r, body, { dir, tint: body === PEARL ? main : other, low: ground - 4 });
    for (let k = 0; k < 4; k += 1) { const a = -0.5 - k * 0.72; const px = cx + dir * Math.cos(a) * r * 0.72; const py = cy + Math.sin(a) * r * 0.72; if (py < door.y - 6 || Math.abs(px - cx) > 10) st.eye(px, py, k & 1 ? 2.2 : 2.8, k); }
    for (const s of [-1, 1]) g.part((l) => ball(l, cx + s * 10, ground - 4, 3.4, 3, third, 0, 1));
    st.way();
    if (spec.chance(0.6)) st.bubbles(Math.round(cx - dir * r * 0.5), Math.round(cy - r * 0.62), 3);
    return;
  }
  if (look === "bud") {
    // a flower that never quite opens
    st.plate(w / 2 - 3, 4, 2, ODD.dusk);
    const tip = 12;
    const foot = ground - 4;
    st.shine(cx, h * 0.42, w * 0.5, 0.2);
    for (const s of [-1, 1]) st.petal(cx + s * 3, foot, cx + s * (w / 2 - 4), tip + h * 0.2, w * 0.2, [mix(main[0], "#3a2266", 0.4), main[0], mix(main[1], main[0], 0.4)]);
    st.petal(cx, foot, cx, tip - 4, w * 0.25, [mix(main[0], "#3a2266", 0.3), mix(main[1], main[0], 0.6), main[1]]);
    for (const s of [-1, 1]) st.petal(cx + s * 4, foot, cx + s * w * 0.3, tip + h * 0.07, w * 0.23, main);
    ball(g, cx, h * 0.32, 3, 3, SEED()); st.shine(cx, h * 0.32, 9, 0.3);
    st.petal(cx, foot + 1, cx, h * 0.34, w * 0.3, [main[0], mix(main[1], main[2], 0.25), main[2]]);
    st.eye(cx - w * 0.29, h * 0.52, 2.6, 0); st.eye(cx + w * 0.29, h * 0.52, 2.6, 1);
    if (door.y - h * 0.34 > 16) st.eye(cx, door.y - 9, 2.6, 2);
    for (const s of [-1, 1]) st.petal(cx + s * 5, foot + 1, cx + s * (w / 2 - 3), foot - 11, 4.4, ODD.mint);
    st.way();
    return;
  }
  if (look === "prism") {
    // rooms in a crystal; the smaller ones grew later
    st.plate(w / 2 - 3);
    const foot = ground - 5;
    const half = w * 0.25;
    st.shine(cx, h * 0.5, w * 0.6, 0.14, main[2]);
    st.crystal([[cx - w * 0.42, foot], [cx - w * 0.46, h * 0.52], [cx - w * 0.32, h * 0.38], [cx - w * 0.14, h * 0.5], [cx - w * 0.1, foot]], other);
    st.crystal([[cx + w * 0.12, foot], [cx + w * 0.16, h * 0.44], [cx + w * 0.33, h * 0.3], [cx + w * 0.45, h * 0.46], [cx + w * 0.42, foot]], third);
    st.crystal([[cx - half, foot + 1], [cx - half - 2, h * 0.36], [cx - half * 0.2, 9], [cx + half + 1, h * 0.32], [cx + half, foot + 1]], main);
    st.eye(cx - 1, h * 0.36, 3, 0); st.eye(cx - w * 0.26, h * 0.62, 2.2, 1); st.eye(cx + w * 0.33, h * 0.52, 2.4, 2);
    st.way();
    return;
  }
  if (look === "mirror") {
    // the same house twice, once the right way up
    const mid = Math.round(h * 0.47);
    const wall = PEARL;
    const half = w / 2 - 4;
    const tall = Math.round((ground - 4 - mid) * 0.62);
    st.slab(3, w - 6);
    const roof = Math.round((ground - 4 - mid) - tall);
    const gableOf = (k, dy) => {
      const y0 = mid - 3 + dy; // the ridge of the upper one points down
      const up = Math.round((mid - 3 - 7) * 0.6);
      g.part((l) => { for (let j = 0; j < up; j += 1) l.rect(Math.round(cx - half + 4), 7 + dy + j, Math.round(half * 2 - 8), 1, j < 1 ? wall[2] : wall[1]); l.rect(Math.round(cx + half - 7), 7 + dy, 3, up, wall[0]); });
      g.part((l) => { const rr = y0 - 7 - dy - up; for (let j = 0; j < rr; j += 1) { const hw = (half + 1) * (1 - j / rr); for (let x = Math.round(cx - hw); x < cx + hw; x += 1) l.px(x, 7 + dy + up + j, j < 2 ? main[2] : (j + 1) % 4 === 0 ? main[0] : x < cx ? mix(main[1], main[2], 0.25) : main[1]); } });
      for (const s of [-1, 1]) st.eye(cx + s * half * 0.42, 7 + dy + up / 2, 2.6, s + 3);
      g.rect(Math.round(cx) - 2, 5 + dy, 5, 2, OUTLINE); g.rect(Math.round(cx) - 1, 3 + dy, 3, 4, wall[2]); // its chimney smokes downwards, or would
    };
    st.shine(cx, mid - 1, 10, 0.3);
    st.float(3, 2, w - 6, mid - 2, salt & 7, (k) => gableOf(k, k ? 1 : 0));
    const wy = ground - 4 - tall;
    g.part((l) => { for (let y = wy; y < ground - 3; y += 1) for (let x = Math.round(cx - half); x < cx + half; x += 1) l.px(x, y, x > cx + half - 4 ? wall[0] : st.sheen(x, y, wall[1], 0.25)); });
    g.part((l) => { for (let j = 0; j < roof; j += 1) { const hw = (half + 2) * ((j + 1) / roof); for (let x = Math.round(cx - hw); x < cx + hw; x += 1) l.px(x, mid + 1 + j, j > roof - 3 ? main[0] : (j + 1) % 4 === 0 ? main[0] : x < cx ? mix(main[1], main[2], 0.25) : main[1]); } });
    for (const u of [0.16, 0.5, 0.84]) { const px = cx - half + half * 2 * u; if (Math.abs(px - door.x - door.w / 2) > 11) st.eye(px, ground - 12, 2.6, Math.round(u * 9)); }
    st.way();
    return;
  }
  // a house somebody cut in slices and put back almost right
  const cuts = h > 58 ? 4 : 3;
  const top = 8;
  const base = Math.max(18, Math.round(h * 0.3));
  st.slab(3, w - 6, 3);
  const total = ground - 3 - base - top;
  const roofTone = main;
  const pieces = [];
  let y = top;
  for (let i = 0; i < cuts - 1; i += 1) { const hh = i === 0 ? Math.round(total * (cuts === 4 ? 0.4 : 0.52)) : Math.round((total * (cuts === 4 ? 0.3 : 0.48))); pieces.push([y, hh - 3, (hash8(i, salt, 91) % 7) - 3 + (i ? 0 : 2 - (salt & 4)), i]); y += hh; }
  st.shine(cx, h * 0.45, w * 0.5, 0.12);
  for (const [py, ph, off, i] of pieces) st.float(5 + Math.min(0, off), py, w - 10 + Math.abs(off), ph, (i * 3 + salt) & 7, (k) => {
    const yy = py + (k ? 1 : 0);
    const x0 = Math.max(2, 5 + off);
    const x1 = Math.min(w - 2, w - 5 + off);
    if (i === 0) g.part((l) => { for (let j = 0; j < ph; j += 1) { const inset = Math.round((1 - j / ph) * (w * 0.34)) - (j > ph - 4 ? 2 : 0); for (let x = x0 + inset; x < x1 - inset; x += 1) l.px(x, yy + j, j < 1 ? roofTone[2] : j > ph - 2 || (j + 1) % 4 === 0 ? roofTone[0] : (x + (j >> 2) * 3) % 6 === 0 ? mix(roofTone[1], roofTone[0], 0.4) : st.sheen(x, yy + j, roofTone[1], 0.2)); } });
    else riftRoom(g, st, x0, yy, x1 - x0, ph, i & 1 ? PEARL : other, { k: i * 5, lid: 2, eyes: ph > 7 });
  });
  const by = ground - 3 - base;
  for (let x = 8; x < w - 8; x += 7) g.rect(x, by - 2, 2, 1, gleam(INSIDE, "#c49ae0"));
  g.part((l) => { for (let j = by; j < ground - 2; j += 1) for (let x = 4; x < w - 4; x += 1) l.px(x, j, x === 4 ? "#ffffff" : x > w - 8 ? PEARL[0] : j < by + 2 ? PEARL[2] : st.sheen(x, j, PEARL[1], 0.3)); });
  for (const u of [0.18, 0.5, 0.82]) { const px = 4 + (w - 8) * u; if (Math.abs(px - door.x - door.w / 2) > 11) st.eye(px, ground - 13, 2.8, Math.round(u * 9)); }
  st.way();
}

function riftHut(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { main, other, third } = st;
  const cx = w / 2;
  st.plate(w / 2 - 3, 3, 2);
  if (look === "snail") {
    // it may walk on one day
    const dir = salt & 1 ? 1 : -1;
    const r = Math.min(w * 0.38, (h - 14) / 2);
    g.part((l) => { ball(l, cx + dir * w * 0.06, ground - 6, w * 0.34, 6, PEARL); ball(l, cx + dir * w * 0.22, ground - 12, 4, 6, PEARL); });
    for (const dx of [-2, 2]) { const x = Math.round(cx + dir * w * 0.22) + dx; g.rect(x, ground - 23, 1, 6, PEARL[1]); g.rect(x - 1, ground - 25, 3, 3, OUTLINE); g.rect(x, ground - 24, 1, 1, "#ffffff"); }
    st.spiral(cx - dir * 2, ground - 4 - r, r, main, { dir, low: ground - 4 });
    st.eye(cx - dir * 2 - r * 0.45, ground - 4 - r * 1.45, 2, 0);
    st.way();
    return;
  }
  if (look === "bell") {
    // a bell of a flower, upside down
    const top = 11;
    st.shine(cx, h * 0.5, w * 0.5, 0.16);
    const lean = spec.pick([-4, -2, 3, 4]);
    stroke(g, cx, top + 2, cx + lean * 0.8, 4, "#1f8a94", 2); g.part((l) => ball(l, cx + lean, 4, 3, 2.4, spec.pick([ODD.mint, ODD.gold, third])));
    const spots = spec.int(0, 2);
    g.part((l) => {
      for (let y = top; y < ground - 4; y += 1) {
        const v = (y - top) / (ground - 4 - top);
        const hw = (w / 2 - 5) * (0.3 + 0.62 * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5)) + (v > 0.8 ? (v - 0.8) * 14 : 0);
        for (let x = Math.round(cx - hw); x < cx + hw; x += 1) { const u = (x + 0.5 - cx) / hw; const rib = Math.abs(((u * 2.5 + 8) % 1) - 0.5) < 0.08; l.px(x, y, v > 0.92 ? main[2] : rib ? main[0] : u < -0.45 ? main[2] : u > 0.5 ? main[0] : v > 0.55 ? mix(main[1], gleam(INSIDE, main[2]), (v - 0.55) * 0.6) : main[1]); }
      }
    });
    if (spots) for (let i = 0; i < 9; i += 1) { const v = 0.12 + hash8(i, salt, 51) / 420; const x = Math.round(cx + (hash8(i, salt, 52) / 128 - 1) * (w / 2 - 7) * (0.3 + v * 0.6)); const y = Math.round(top + (ground - 4 - top) * v); g.rect(x, y, spots, spots, other[2]); }
    const high = h * spec.pick([0.4, 0.45, 0.5]);
    if (spec.chance(0.7)) st.eye(cx - 7, high, 2, 1);
    st.eye(cx + spec.pick([0, 6, 7]), high - spec.int(0, 4), 2, 2);
    st.way();
    return;
  }
  // an egg with its top off, light coming out
  const r = Math.min(w / 2 - 5, 15);
  const top = 13;
  st.shine(cx, top + 5, r * 1.1, 0.3);
  st.float(Math.round(cx - r), 3, r * 2, 10, salt & 7, (k) => g.part((l) => { for (let y = 0; y < 8; y += 1) { const hw = r * 0.74 * Math.sqrt(1 - ((8 - y) / 9) ** 2); for (let x = Math.round(cx - hw); x < cx + hw; x += 1) if (y < 6 || ((x >> 1) + y) & 1) l.px(x, 3 + y + (k ? 1 : 0), x < cx - hw * 0.3 ? PEARL[2] : x > cx + hw * 0.5 ? PEARL[0] : PEARL[1]); } }));
  g.part((l) => {
    for (let y = top; y < ground - 4; y += 1) { const v = (y - top) / (ground - 4 - top); const hw = r * (0.76 + 0.3 * Math.sin(v * Math.PI * 0.85)) * (v > 0.85 ? 0.96 : 1); for (let x = Math.round(cx - hw); x < cx + hw; x += 1) { if (y < top + 3 && ((x >> 1) + y) & 1) continue; const u = (x + 0.5 - cx) / hw; const n = hash8(x >> 1, y >> 1, salt); l.px(x, y, n > 236 ? main[1] : n < 12 ? third[1] : u < -0.45 ? PEARL[2] : u > 0.5 ? PEARL[0] : st.sheen(x, y, PEARL[1], 0.4)); } }
  });
  st.eye(cx - r * 0.55, h * 0.52, 2.2, 1); st.eye(cx + r * 0.55, h * 0.52, 2.2, 2);
  st.way(door, other);
}

function riftShop(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { main, other } = st;
  const goods = goodsOf(b, spec);
  const left = door.x < w / 2;
  const label = tradeOf(spec, SHOP_SIGNS.rift);
  spec.trade = label;
  const sw = textWidth(label, "3x5") + 10;
  const gx = left ? 23 : 5;
  const gw = w - 28;
  const cx = w / 2;
  const things = (y, k) => { for (let i = 0, n = 0; i < gw - 8; i += 7, n += 1) { const c = goods[n % 3]; const yy = y - 2 + (((n + k) & 1) ? 1 : 0); if (n % 3 === 0) ball(g, gx + 7 + i, yy, 2.4, 2.4, ramp(c)); else if (n % 3 === 1) { g.rect(gx + 5 + i, yy - 1, 4, 4, c); g.rect(gx + 5 + i, yy - 1, 4, 1, "#ffffff"); } else { ring(g, gx + 6.5 + i, yy, 2.6, 2.6, c, 1.2); } } };
  if (look === "jar") {
    // everything is in the jar, also the shopkeeper
    st.slab(3, w - 6, 5);
    const top = 21;
    st.shine(gx + gw / 2, h * 0.55, gw * 0.7, 0.16);
    const jx = gx;
    g.part((l) => { for (let y = top; y < ground - 5; y += 1) { const v = (y - top) / (ground - 5 - top); const cut = v < 0.2 ? Math.round((0.2 - v) * 5 * gw * 0.16) : 0; for (let x = jx + cut; x < jx + gw - cut; x += 1) { const u = (x - jx) / gw; l.px(x, y, u < 0.07 || u > 0.94 ? "#c8f4ff" : u > 0.12 && u < 0.17 && v < 0.8 ? "#ffffff" : v > 0.72 ? mix("#6fd8dc", INSIDE, 0.3) : mix("#4f8fc0", "#8affea", v * 0.7)); } } l.rect(jx + Math.round(gw * 0.2), top - 7, Math.round(gw * 0.6), 7, ODD.gold[1]); l.rect(jx + Math.round(gw * 0.2), top - 7, Math.round(gw * 0.6), 2, ODD.gold[2]); l.rect(jx + Math.round(gw * 0.2), top - 1, Math.round(gw * 0.6), 1, ODD.gold[0]); });
    g.flip(gx + 1, ground - 19, gw - 2, 10, 2, (k) => things(ground - 13, k), "quick", { hold: 4 });
    const hx = left ? 3 : w - 19;
    riftRoom(g, st, hx, Math.round(h * 0.4), 17, ground - 4 - Math.round(h * 0.4), main, { eyes: false });
    st.eye(door.x + door.w / 2, h * 0.4 + 9, 2.4, 3);
    st.way();
    const sy = Math.max(top + 7, Math.round(h * 0.42));
    st.float(gx + Math.round((gw - sw) / 2), sy, sw, 9, 2, (k) => { const x = gx + Math.round((gw - sw) / 2); g.part((l) => { l.rect(x, sy + k, sw, 9, "#3a2266"); l.rect(x, sy + k, sw, 1, other[1]); l.rect(x, sy + k + 8, sw, 1, other[1]); }); signText(g, label, x + sw / 2, sy + k + 2, gleam("#ffffff", "#b8a0dc"), sw - 2); });
    return;
  }
  // a clam as wide as the street, open while there's daylight, whatever that is here
  const hinge = Math.round(h * 0.5);
  const rx = w / 2 - 3;
  const up = Math.min(hinge - 8, Math.round(h * 0.42));
  const ribs = 7;
  const fan = (y0, ry, sign, tone) => g.part((l) => {
    for (let y = 0; y < ry; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5) / ry;
      const a = Math.atan2(v, u) / Math.PI;
      const wave = 0.95 + 0.05 * Math.cos(a * ribs * 2 * Math.PI);
      if (u * u + v * v > wave * wave) continue;
      const f = (a * ribs) % 1;
      const d = Math.hypot(u, v);
      l.px(x, y0 + sign * y - (sign < 0 ? 1 : 0), f < 0.1 || f > 0.92 ? tone[0] : d > 0.88 ? tone[2] : f < 0.4 ? mix(tone[1], tone[2], 0.45) : Math.floor(d * 9) % 3 === 0 ? mix(tone[1], tone[0], 0.35) : tone[1]);
    }
  });
  fan(hinge, up, -1, main);
  st.shine(cx, hinge + 5, rx * 0.8, 0.22);
  // inside: light, a pearl, the goods
  g.part((l) => { l.rect(5, hinge - 1, w - 10, 13, "#5a2a6a"); l.rect(5, hinge + 4, w - 10, 8, gleam("#c86aa0", "#7a4488")); l.rect(5, hinge + 8, w - 10, 4, gleam(INSIDE, "#b98ad8")); });
  g.part((l) => { l.rect(3, hinge + 11, w - 6, ground - hinge - 11, PEARL[1]); for (let i = 0; i < w - 6; i += 1) { const f = i % 9; l.rect(3 + i, hinge + 11, 1, ground - hinge - 11, f === 8 ? PEARL[0] : f < 3 ? PEARL[2] : st.sheen(i, 9, PEARL[1], 0.4)); } l.rect(3, hinge + 11, w - 6, 2, "#ffffff"); l.rect(3, ground - 2, w - 6, 2, PEARL[0]); });
  g.flip(gx + 1, hinge + 1, gw - 2, 10, 2, (k) => things(hinge + 7, k), "quick", { hold: 4 });
  st.way();
  const sy = Math.max(2, hinge - Math.round(up * 0.62));
  st.float(Math.round(cx - sw / 2), sy, sw, 9, salt & 7, (k) => { const x = Math.round(cx - sw / 2); g.part((l) => { l.rect(x, sy + k, sw, 9, "#3a2266"); l.rect(x, sy + k, sw, 1, other[1]); l.rect(x, sy + k + 8, sw, 1, other[1]); }); signText(g, label, cx, sy + k + 2, gleam("#ffffff", "#b8a0dc"), sw - 2); });
}

function riftTower(g, b, spec, st) {
  const { w, h, plan: { look, ground }, salt } = spec;
  const { main, other, third } = st;
  const cx = w / 2;
  st.plate(w / 2 - 2, 5, 3);
  if (look === "conch") {
    // a sea shell as high as a church; the stairs go round inside it
    const top = 9;
    const foot = ground - 7;
    const lean = salt & 1 ? 1 : -1;
    const tone = spec.chance(0.5) ? PEARL : main;
    const whorls = [];
    for (let y = foot, k = 0; y > top + 8; k += 1) { const tall = Math.max(6, (y - top) * 0.27); whorls.push([y - tall, tall]); y -= tall; }
    const halfAt = (y) => 2 + (w / 2 - 6) * ((y - top) / (foot - top)) ** 0.85;
    st.shine(cx, h * 0.6, w * 0.6, 0.12, tone[1]);
    g.part((l) => {
      for (let y = top; y < foot + 2; y += 1) for (let x = 0; x < w; x += 1) {
        const yy = y + (x + 0.5 - cx) * 0.2 * lean; // the seams climb
        const k = whorls.find(([t, tall]) => yy >= t && yy < t + tall) ?? (yy >= foot ? whorls[0] : null);
        const v = k ? Math.min(1, (yy - k[0]) / k[1]) : 0.5;
        const hw = halfAt(Math.min(foot, y)) + Math.sin(v * Math.PI) * 2.4;
        const u = (x + 0.5 - cx) / hw;
        if (Math.abs(u) > 1) continue;
        const rib = Math.abs(((Math.asin(u) * 4.2 + 20) % 1) - 0.5) < 0.09;
        let c = v < 0.1 ? tone[0] : v > 0.9 ? mix(tone[1], tone[0], 0.6) : u < -0.45 || v < 0.3 ? tone[2] : u > 0.5 ? tone[0] : tone[1];
        if (rib && v > 0.12) c = mix(c, tone[0], 0.35);
        if (v > 0.1 && v < 0.2) c = other[1];
        l.px(x, y, st.sheen(x, y, c, 0.25));
      }
    });
    whorls.forEach(([t, tall], k) => { if (tall < 9) return; const y = t + tall * 0.58; const hw = halfAt(y); for (const u of k ? (tall > 16 ? [-0.45, 0.4] : [((k & 1) - 0.5) * 0.7]) : [-0.62, 0.62]) st.eye(cx + u * hw, y - u * hw * 0.2 * lean, Math.min(3, tall * 0.2), k); });
    st.shine(cx, top, 8, 0.3); ball(g, cx, top - 1, 2.4, 2.4, SEED());
    st.way();
    return;
  }
  // rooms on top of each other, no two from the same house, air between them
  const base = 25;
  const n = Math.max(3, Math.round((h - base - 24) / 26));
  const top = 12;
  const each = (ground - 8 - base - top) / n;
  const tones = [main, PEARL, other, third, PEARL, main, other];
  st.shine(cx, h * 0.45, w * 0.7, 0.1);
  for (let i = 0; i < n; i += 1) {
    const y = Math.round(top + i * each);
    const hh = Math.round(each) - 4;
    const shape = hash8(i, salt, 95) % 5;
    const tone = tones[(i + salt) % 7];
    const off = (hash8(i, salt, 96) % 9) - 4;
    const half = Math.round(w * (0.3 + (hash8(i, salt, 97) % 5) * 0.022));
    const mid = cx + off;
    st.shine(mid, y + hh + 2, half * 0.8, 0.3);
    st.float(Math.round(mid - half - 2), y, half * 2 + 4, hh, (i * 3 + salt) & 7, (k) => {
      const yy = y + (k ? 1 : 0);
      if (shape === 0) riftRoom(g, st, Math.round(mid - half), yy, half * 2, hh, tone, { k: i * 7, upside: Boolean(i & 1) });
      else if (shape === 1) { g.part((l) => ball(l, mid, yy + hh / 2, half, hh / 2, tone)); ring(g, mid, yy + hh / 2, half, 2.6, tone[0], 1); st.eye(mid - half * 0.4, yy + hh * 0.42, 2.8, i); st.eye(mid + half * 0.4, yy + hh * 0.42, 2.8, i + 1); }
      else if (shape === 2) { g.part((l) => { for (let j = 0; j < hh; j += 1) { const v = j / hh; const hw = half * (0.45 + 0.55 * Math.sin((1 - v) * Math.PI * 0.5)); for (let x = Math.round(mid - hw); x < mid + hw; x += 1) { const u = (x + 0.5 - mid) / hw; l.px(x, yy + j, j < 2 ? tone[2] : Math.abs(((u * 3 + 9) % 1) - 0.5) < 0.09 ? tone[0] : u < -0.4 ? tone[2] : u > 0.5 ? tone[0] : tone[1]); } } }); st.eye(mid, yy + hh * 0.4, 3, i); }
      else if (shape === 3) { st.crystal([[mid - half, yy + hh * 0.5], [mid - half * 0.5, yy], [mid + half * 0.5, yy], [mid + half, yy + hh * 0.5], [mid + half * 0.5, yy + hh], [mid - half * 0.5, yy + hh]], tone); st.eye(mid, yy + hh * 0.5, 3.2, i); }
      else { g.part((l) => { l.rect(Math.round(mid - half), yy + 5, half * 2, hh - 5, tone[1]); l.rect(Math.round(mid + half) - 3, yy + 5, 3, hh - 5, tone[0]); l.rect(Math.round(mid - half), yy + 5, 1, hh - 5, tone[2]); }); g.part((l) => { for (let j = 0; j < 7; j += 1) l.rect(Math.round(mid - half - 2 + (6 - j)), yy + j, half * 2 + 4 - (6 - j) * 2, 1, j < 1 ? other[2] : j > 5 ? other[0] : other[1]); }); for (const s of [-1, 1]) st.eye(mid + s * half * 0.45, yy + hh * 0.62, 2.6, i + s + 1); }
    });
  }
  // stairs that lead from one to the next, one step at a time
  for (let i = 0; i < n; i += 1) for (let q = 0; q < 4; q += 1) { const s = i & 1 ? 1 : -1; const x = Math.round(cx + s * (w * 0.42 - q * 2)); const y = Math.round(top + (i + 1) * each + 6 - q * 4); if (x > 1 && x < w - 5) { g.rect(x - 2, y, 5, 1, "#ffffff"); g.rect(x - 2, y + 1, 5, 1, ODD.dusk[2]); } }
  g.part((l) => { for (let y = ground - 6 - base; y < ground - 5; y += 1) for (let x = 7; x < w - 7; x += 1) { const u = (x + 0.5 - cx) / (w / 2 - 7); if (y > ground - 9 + 3 * Math.sqrt(Math.max(0, 1 - u * u))) continue; l.px(x, y, y < ground - 4 - base ? "#ffffff" : u < -0.6 ? PEARL[2] : u > 0.55 ? PEARL[0] : st.sheen(x, y, PEARL[1], 0.35)); } });
  for (const s of [-1, 1]) if (w > 46) st.eye(cx + s * (w / 2 - 13), ground - 17, 2.4, s + 9);
  st.way();
}

function riftHall(g, b, spec, st) {
  const { w, h, plan: { look, ground, door }, salt } = spec;
  const { main, other, third } = st;
  const cx = w / 2;
  st.slab(3, w - 6, 5);
  if (look === "doors") {
    // the hall of doors: arches in arches, each a little less straight, each with its own weather
    const n = 4;
    const looks = [main, PEARL, other, third];
    for (let k = 0; k < n; k += 1) {
      const half = Math.round((w / 2 - 5) * (1 - k * 0.19));
      const top = 9 + Math.round((h * 0.52 * k) / n);
      const off = k ? (hash8(k, salt, 98) % 5) - 2 : 0;
      const tone = looks[k];
      g.part((l) => { for (let x = -half; x < half; x += 1) { const u = (x + 0.5) / half; const y = Math.round(top + (1 - Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.4))) * h * 0.4); for (let yy = y; yy < ground - 4; yy += 1) l.px(Math.round(cx + off + x), yy, yy < y + 2 ? tone[2] : x < -half + 2 ? tone[2] : x > half - 4 ? tone[0] : st.sheen(x + k * 20, yy, tone[1], 0.25)); } });
      if (k < 2) for (const s of [-1, 1]) st.eye(cx + off + s * half * 0.9 - s * 1.5, h * 0.62, 2.2, k + s + 1);
      const spots = 7 - k;
      for (let i = 0; i < spots; i += 1) { const a = Math.PI * (0.2 + (0.6 * i) / (spots - 1)); const x = cx + off - Math.cos(a) * half * 0.86; const y = top + 6 + (1 - Math.sin(a)) * h * 0.2; g.rect(Math.round(x), Math.round(y), 2, 2, gleam(INSIDE, "#c49ae0")); }
    }
    st.shine(cx, h * 0.72, w * 0.24, 0.3);
    st.way();
    st.float(Math.round(cx) - 6, 0, 12, 7, 1, (k) => g.part((l) => ball(l, cx, 5 + k, 4, 4, ODD.gold)));
    return;
  }
  // a fan of ribs with light between them: the place where everybody meets
  const foot = ground - 5;
  const ry = foot - 9;
  const rx = w / 2 - 3;
  const ribs = 11;
  st.shine(cx, foot - ry * 0.5, rx * 0.95, 0.14);
  g.part((l) => {
    for (let y = Math.floor(foot - ry - 1); y < foot; y += 1) for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
      const u = (x + 0.5 - cx) / rx;
      const v = (foot - y - 0.5) / ry;
      const a = Math.atan2(v, u) / Math.PI;
      const f = (a * ribs) % 1;
      const wave = 0.93 + 0.07 * Math.sin(f * Math.PI);
      const d = Math.hypot(u, v);
      if (d > wave) continue;
      const tone = Math.floor(a * ribs) & 1 ? main : PEARL;
      const lum = f < 0.45 ? 0.6 : f > 0.75 ? -0.6 : 0;
      const ringed = Math.floor(d * 14) % 4 === 0;
      const lit = (f < 0.07 || f > 0.95) && d < 0.9;
      l.px(x, y, lit ? (d > 0.45 ? gleam("#ffcf7a", "#c08ad0") : gleam(INSIDE, "#d8b0e8")) : d > wave - 0.05 ? tone[2] : lum > 0 ? mix(tone[1], tone[2], ringed ? 0.2 : 0.55) : lum < 0 ? mix(tone[1], tone[0], ringed ? 0.8 : 0.5) : ringed ? mix(tone[1], tone[0], 0.3) : st.sheen(x, y, tone[1], 0.2));
    }
  });
  for (let i = 1; i < ribs - 1; i += 1) { const a = ((i + 0.5) / ribs) * Math.PI; st.eye(cx + Math.cos(a) * rx * 0.72, foot - Math.sin(a) * ry * 0.74, 2.8, i); }
  // the lower lip of the shell, two curls at the hinge, a way in
  for (const s of [-1, 1]) { st.spiral(cx + s * rx * 0.86, foot - 6, 8, other, { dir: s, tint: third, low: foot }); }
  g.part((l) => { for (let x = Math.round(cx - 17); x < cx + 17; x += 1) { const u = (x + 0.5 - cx) / 17; const y = Math.round(foot - 26 * Math.sqrt(1 - u * u)); l.rect(x, y, 1, foot + 1 - y, u < -0.5 ? other[2] : u > 0.5 ? other[0] : other[1]); l.rect(x, y, 1, 2, other[2]); } });
  st.way();
  st.float(Math.round(cx) - 5, 0, 10, 8, 3, (k) => g.part((l) => ball(l, cx, 5 + k, 3.6, 3.6, ODD.gold)));
}

// Homes like drawers somebody left open: every floor pulled out its own way.
function riftBlock(g, b, spec, st) {
  const { w, h, plan: { ground, door }, salt } = spec;
  const { main, other, third } = st;
  const top = 13;
  const base = 25;
  const floors = Math.max(3, Math.round((ground - 5 - base - top) / 20));
  const each = (ground - 5 - base - top) / floors;
  const tones = [main, PEARL, other, PEARL, third];
  st.slab(3, w - 6, 4);
  st.shine(w / 2, h * 0.45, w * 0.55, 0.1);
  for (let f = 0; f < floors; f += 1) {
    const y = Math.round(top + f * each);
    const hh = Math.round(each) - 3;
    const split = hash8(f, salt, 90) > 105;
    const off = (hash8(f, salt, 91) % 9) - 4;
    const cut = split ? Math.round(w * (0.36 + hash8(f, salt, 92) / 900)) : 0;
    g.rect(8, y + hh + 1, w - 16, 1, withAlpha(gleam(INSIDE, "#b088d8"), 0.75));
    for (const [i, [x0, x1]] of (split ? [[4, cut], [cut + 3, w - 4]] : [[5, w - 5]]).entries()) {
      const a = Math.max(2, x0 + (i ? -off >> 1 : off));
      const z = Math.min(w - 2, x1 + (i ? off : split ? 0 : off));
      const tone = tones[(f * 2 + i + salt) % 5];
      const what = hash8(f, i, salt + 93);
      const down = split && i ? 2 : 0;
      st.float(a, y + down, z - a, hh - down, (f * 3 + i * 5 + salt) & 7, (k) => {
        const yy = y + down + (k ? 1 : 0);
        riftRoom(g, st, a, yy, z - a, hh - down, tone, { k: f * 9 + i, upside: what > 170 });
        if (what < 90) for (let q = a + 3; q < z - 4; q += 4) { g.rect(q, yy - 3, 1, 3, "#3fd6c8"); g.rect(q - 1, yy - 4, 3, 1, [main, third, other][q % 3][1]); } // a garden on the roof
      });
    }
  }
  for (let i = 0; i < 5; i += 1) { const x = Math.round(w * 0.12 + i * w * 0.18); g.rect(x, 9 - (i % 3) * 3, 4, 1, "#ffffff"); g.rect(x, 10 - (i % 3) * 3, 4, 1, ODD.dusk[2]); } // steps to nowhere
  const by = ground - 4 - base;
  g.part((l) => { for (let y = by; y < ground - 3; y += 1) for (let x = 4; x < w - 4; x += 1) l.px(x, y, x === 4 || y < by + 3 ? PEARL[2] : x > w - 8 ? PEARL[0] : st.sheen(x, y, PEARL[1], 0.35)); l.rect(4, by + 3, w - 8, 1, PEARL[0]); });
  for (let i = 0, n = Math.floor((w - 8) / 14); i < n; i += 1) { const px = 4 + ((i + 0.5) * (w - 8)) / n; if (Math.abs(px - door.x - door.w / 2) > 11) st.eye(px, ground - 14, 3, i + 40); }
  st.way();
}

// Earth that hangs in the air with its roots out, light growing on it, a pool that catches what falls.
function riftFarm(g, b, spec, st) {
  const { w, h, plan: { ground, left, door }, salt } = spec;
  const { main, other, third } = st;
  const hw = 29;
  const hx = left ? 3 : w - 3 - hw;
  const x0 = left ? hx + hw : 3;
  const x1 = left ? w - 3 : hx;
  const ww = x1 - x0;
  st.slab(3, w - 6, 3);
  g.part((l) => { l.rect(x0, ground - 12, ww, 10, PEARL[1]); for (let i = 0; i < ww; i += 1) l.rect(x0 + i, ground - 12, 1, 10, st.sheen(i, 4, i % 8 === 7 ? PEARL[0] : PEARL[1], 0.4)); l.rect(x0, ground - 14, ww, 3, "#ffffff"); l.rect(x0 + 2, ground - 13, ww - 4, 2, "#3fd6c8"); });
  g.flip(x0 + 2, ground - 13, ww - 4, 2, 4, (k) => { for (let i = 0; i < ww - 8; i += 9) g.rect(x0 + 3 + ((i + k * 2) % (ww - 8)), ground - 13 + ((i / 9) & 1), 4, 1, "#c8fff4"); });
  const rows = h > 58 ? 2 : 2;
  for (let r = 0; r < rows; r += 1) {
    const y = Math.round(16 + r * ((ground - 34 - 6) / rows) + 6);
    const a = x0 + (r ? 1 : Math.round(ww * 0.14));
    const z = x1 - (r ? Math.round(ww * 0.16) : 2);
    const tone = [main, other, third][(r + salt) % 3];
    st.shine((a + z) / 2, y - 2, (z - a) * 0.5, 0.12, tone[1]);
    st.float(a, y - 9, z - a, 20, (r * 4 + salt) & 7, (k) => {
      const yy = y + (k ? 1 : 0);
      g.part((l) => { for (let x = a; x < z; x += 1) { const u = Math.abs((x + 0.5 - (a + z) / 2) / ((z - a) / 2)); const deep = Math.round((1 - u ** 2) * 8 + (hash8(x >> 1, r, salt) % 3)); l.rect(x, yy, 1, 2, "#6fd8a0"); l.px(x, yy, "#c0ffd0"); l.rect(x, yy + 2, 1, deep, x % 5 === 0 ? "#5a3a6a" : "#7a4f86"); if (deep > 6) l.px(x, yy + 3, "#a878b0"); } });
      for (let x = a + 6; x < z - 4; x += 7) g.rect(x, yy + 10, 1, 2 + (hash8(x, r, salt) & 3), "#a878b0");
      for (let x = a + 3, i = 0; x < z - 2; x += 5, i += 1) st.flower(x, yy, 3 + (hash8(i, r, salt) % 4), [tone, ODD.gold, tone, ODD.rose][i & 3]);
    });
    g.flip(a + 6, y + 13, z - a - 12, 14, 8, (k) => { for (let i = 0; i < 3; i += 1) g.rect(a + 8 + ((hash8(i, r, salt) * Math.max(1, z - a - 18)) >> 8), y + 14 + ((k + i * 3) % 8) * 1.6, 1, 2, withAlpha("#8affea", 0.8)); }); // it rains from the roots
  }
  const cx = hx + hw / 2;
  const r = Math.min(hw / 2 - 1, (h - 14) / 2);
  st.spiral(cx, ground - 3 - r + 2, r, main, { dir: left ? -1 : 1, low: ground - 3 });
  g.part((l) => { l.rect(hx + 2, ground - 6, hw - 4, 4, PEARL[1]); l.rect(hx + 2, ground - 6, hw - 4, 1, PEARL[2]); });
  st.eye(cx - 7, ground - 3 - r * 1.35, 2.4, 1); st.eye(cx + 7, ground - 3 - r * 1.35, 2.4, 2);
  st.way();
}

// ---------------------------------------------------------------- a building as a drawable

// How each place builds. smokes: the share of its houses with smoke over them · steps: how many moments what moves has,
// each `pace` quarters of a second long.
const BUILDERS = {
  gable: { plan: gablePlan, paint: gableTown, smokes: 0.4 },
  snowgable: { plan: gablePlan, paint: gableTown, smokes: 0.62 },
  dome: { plan: mudPlan, paint: mudTown, smokes: 0 },
  flat: { plan: neonPlan, paint: neonTown, smokes: 0, steps: 8, pace: 2 },
  sawtooth: { plan: foundryPlan, paint: foundryTown, smokes: 0.5 },
  shed: { plan: portPlan, paint: portTown, smokes: 0.3 },
  module: { plan: moonPlan, paint: moonBase, smokes: 0, pace: 2 },
  rock: { plan: cavePlan, paint: caveTown, smokes: 0.6, pace: 2 },
  shell: { plan: riftPlan, paint: riftTown, smokes: 0, steps: 8, pace: 3 },
};
// w, h of a kind when a building doesn't say.
const HOUSE_SIZE = { house: [48, 60], shop: [64, 60], tower: [56, 120], hall: [104, 80], hut: [34, 42], farm: [80, 64], block: [80, 116], mega: [112, 208] };

// Everything that decides how a building looks, from its plain data. The same data always gives the same house.
function specOf(building, biome) {
  let kind = HOUSE_SIZE[building?.kind] ? building.kind : "house";
  const size = HOUSE_SIZE[kind];
  const whole = (value, other, least, most) => (Number.isFinite(value) ? Math.max(least, Math.min(most, Math.round(value))) : other);
  const w = whole(building?.w, size[0], 24, 320);
  const h = whole(building?.h, size[1], 32, 320);
  const floors = whole(building?.floors, 1, 1, 12);
  if (kind === "mega" && biome.name !== "neon") kind = "tower";
  const id = hashString(`${biome.name}:${kind}:${Math.trunc(Number(building?.variant) || 0)}:${Math.trunc(Number(building?.seed) || 0)}`);
  return { kind, w, h, floors, id, salt: id & 0xffff, sign: typeof building?.sign === "string" ? building.sign.slice(0, 8) : null };
}
function planOf(spec, biome) {
  const plan = BUILDERS[biome.roofs].plan({ ...spec, ...dice(spec.id ^ 0x5bd1e995) }, biome);
  // a round house has a flat step at its door
  if (plan.foot.length > 2) plan.foot.push(wallFoot(plan.door.x - 1, plan.door.w + 2, Math.max(...plan.foot.map((f) => f.y + f.h))));
  return plan;
}

// A house without a lamp at its door gets one for the night, where the wall beside the door is free.
const WALL_LAMPS = new Set(["gable", "snowgable", "dome", "sawtooth", "shed"]);
function wallLamp(g, { door, foot }) {
  const from = Math.min(...foot.map((f) => f.x)) + 3;
  const to = Math.max(...foot.map((f) => f.x + f.w)) - 3;
  const y = door.y + 2;
  for (const x of [door.x + door.w + 2, door.x - 5]) {
    if (x < from || x + 3 > to || g.marks.some((m) => m.what !== "smoke" && m.x < x + 4 && m.x + m.w > x - 1 && m.y < y + 5 && m.y + m.h > y - 1)) continue;
    lantern(g, x, y);
    return;
  }
}

// lights: true or false for one of the two paintings of a house that knows the hour, null for the one that doesn't.
function paintedBuilding(biome, base, lights = null) {
  const { smokes } = BUILDERS[biome.roofs];
  const { id } = base;
  const spec = {
    ...base,
    ...dice(id),
    windows: 0,
    nightOwl: 0,
    blinks: ((id >>> 16) & 3) === 0,
    smokes: lights !== null || ((id >>> 8) & 255) < smokes * 256, // the hour says when there's smoke
    plan: planOf(base, biome),
  };
  const { plan } = spec;
  if (lights === false && plan.c1) { // tubes without light are milky glass; cloth keeps its colour
    plan.cloth = [plan.c1, plan.c2];
    for (const c of ["c1", "c2"]) plan[c] = mix(plan[c], "#77739a", 0.62);
  }
  const g = easel(base.w, base.h);
  power = lights !== false;
  clocked = lights !== null;
  try {
    BUILDERS[biome.roofs].paint(g, biome, spec);
    if (clocked && WALL_LAMPS.has(biome.roofs) && !g.marks.some((m) => m.what === "lamp")) wallLamp(g, plan);
  } finally { power = true; clocked = false; }
  g.trade = spec.trade ?? null;
  return g;
}

// Which moments a building really has: worked out from its pictures, so a key never changes without the picture. The
// names stay; the pixels of the houses seen last are kept, up to a few million.
const moments = new Map();
const KEPT_PX = 6e6;
let keptPx = 0;
function momentsOf(biome, base, key) {
  let known = moments.get(key);
  if (known?.pictures) return known;
  const { steps = 4 } = BUILDERS[biome.roofs];
  const g = paintedBuilding(biome, base);
  const quicks = g.flips.some((f) => f.by === "quick") ? steps : 1;
  const slows = g.flips.some((f) => f.by === "slow") ? 2 : 1;
  const names = [];
  const pictures = new Map();
  const prints = new Map();
  for (let slow = 0; slow < slows; slow += 1) for (let quick = 0; quick < quicks; quick += 1) {
    const data = g.flips.length ? momentOf(g, quick, slow) : g.data;
    let print = 2166136261;
    for (let i = 0; i < data.length; i += 1) print = Math.imul(print ^ data[i], 16777619);
    if (!prints.has(print)) {
      prints.set(print, names.length);
      pictures.set(names.length, data);
    }
    names.push(prints.get(print));
  }
  if (known) moments.delete(key);
  known = { quicks, slows, names, pictures, stands: Math.max(...known ? [known.stands] : planOf(base, biome).foot.map((f) => f.y + f.h)) };
  moments.set(key, known);
  keptPx += pictures.size * base.w * base.h;
  for (const [other, m] of moments) {
    if (keptPx <= KEPT_PX) break;
    if (!m.pictures || other === key) continue;
    keptPx -= m.pictures.size * m.pictures.get(0).length;
    m.pictures = null;
  }
  return known;
}

// ---------------------------------------------------------------- the hour: who's up, what's open, which chimney smokes

// A house that knows the hour is put together from its two paintings (lights on, lights off), group by group. Its state
// is a number: how many of its windows are lit, in a few steps, and what else is on. It comes from the house and the
// hour, never from a moment's chance, and a house has only a handful of them in a day.
const GROUPS = ["shop", "sign", "screen", "lamp", "fire", "night", "always", "smoke"];
const [SHOP, SIGN, SCREEN, LAMP, FIRE, NIGHT, ALWAYS, SMOKE] = GROUPS.map((_, i) => i + 1);
const NOBODY = 9; // a window nobody lives behind; the windows' steps follow it
const UNMARKED = { flat: SIGN, module: ALWAYS, shell: ALWAYS }; // what lights belong to that say nothing (their halos), else to the lamps

const OPEN = { meadow: [8, 18.5], sand: [7.5, 23], snow: [8.5, 17.4], neon: [10, 26.5], rust: [6, 19.5], harbor: [7, 19], orbit: [7, 20], cave: [7, 20], rift: [9, 21] };
const ALL_NIGHT = /^(HOTEL|24\/7)$/;
const EARLY = /^(BAKERY|BREAD)$/;
const LATE = /^(INN|PUB|RUM|CAFE|TEA|SOUP|COCOA|WINE)$/;
// When people go to bed (every house up to an hour and a half earlier or later); with the hours past midnight from 24 on.
const BED = { meadow: 22.8, sand: 23.6, snow: 21.8, neon: 25.6, rust: 22.6, harbor: 22.4, orbit: 22.8, cave: 21.3, rift: 22.6 };
// How much of a house of many homes is lit: [hour, share] from noon to noon; the first steps are the place's dusk.
const CROWD = [[21.6, 1], [22.6, 0.75], [23.6, 0.45], [24.6, 0.22], [26, 0.12], [28.4, 0.14], [29.6, 0.3], [30.6, 0.6]];
const CITY_CROWD = [[24, 1], [25.5, 0.8], [27, 0.5], [28.6, 0.3], [29.4, 0.3], [30.6, 0.5]];
const within = (hour, from, to) => (hour >= from && hour < to) || (hour + 24 >= from && hour + 24 < to);

function crowd(list, n, dusk) {
  if (n < dusk[0]) return 0;
  const at = list.findIndex(([hour]) => n < hour);
  if (at === 0) return Math.min(1, (n - dusk[0]) / (dusk[1] - dusk[0]));
  if (at < 0) return list.at(-1)[1];
  const [[a, x], [b, y]] = [list[at - 1], list[at]];
  return mix1(x, y, (n - a) / (b - a));
}
const mix1 = (a, b, k) => a + (b - a) * k;

function stateOf(house, place, hour, role) {
  const { id, kind, trade, steps: most, has } = house;
  const roll = (n) => hash8(id & 0xffff, id >>> 16, 200 + n) / 256;
  const { light: [, sunrise], dark: dusk } = SUNS[place];
  const dark = darkAt(place, hour);
  const n = hour < 12 ? hour + 24 : hour; // the evening and the night after it, in one line
  const day = DAYS[place];
  const homely = kind === "house" || kind === "hut" || kind === "farm" || kind === "shop";
  const shift = place === "rust" ? id % 3 : -1; // the foundry's homes live by three shifts
  const loose = place === "cave" ? 0.3 : 1; // down there everybody hears the same bell

  let up = day.wake - 0.4 + (roll(1) - 0.5) * 1.6 * loose;
  if (roll(2) < (place === "harbor" ? 0.28 : 0.18)) up = (place === "harbor" ? 3.5 : 4.4) + roll(1) * 0.9; // fishers, bakers, whoever can't sleep
  let bed = BED[place] + (roll(3) + roll(4) - 1) * 1.6 * loose;
  if (shift === 0) [up, bed] = [SHIFTS[0] - 1.1 + roll(1) * 0.4, 20.9 + roll(3)];
  else if (shift === 1) [up, bed] = [7.6 + roll(1), SHIFTS[2] + 1.6 + roll(3) * 1.2];
  const evening = dusk[0] + (dusk[1] - dusk[0]) * (0.12 + 0.72 * roll(5));

  // the shop, the pub, the inn
  let open = false;
  if (role === "pub") open = within(hour, 11, place === "snow" ? 23.4 : 25.2);
  else if (role === "bakery" || EARLY.test(trade)) open = within(hour, 3.9 + roll(6) * 0.2, OPEN[place][1] - 0.6);
  else if (ALL_NIGHT.test(trade)) open = true;
  else if (trade === "FISH") open = within(hour, 4.6, 16);
  else {
    const late = LATE.test(trade) ? (place === "snow" ? 5 : place === "neon" ? 2 : 4.6) : 0;
    const wide = place === "neon" ? 3 : 0.8;
    open = place === "neon" && roll(6) < 0.3 ? true : within(hour, OPEN[place][0] + (roll(6) - 0.5) * 0.8, OPEN[place][1] + late + (roll(7) - 0.5) * wide);
  }

  // the windows
  let lit = 0;
  if (homely) {
    if (shift === 2) lit = n >= evening && n < SHIFTS[2] - 0.6 ? most : hour >= SHIFTS[0] + 0.3 && hour < SHIFTS[0] + 1.5 ? 1 : 0; // they work at night
    else if (n >= evening && n < bed) lit = Math.min(most, 1 + Math.floor((n - evening) / 0.4), Math.ceil((bed - n) / 0.4));
    else if (hour >= up && hour < sunrise) lit = Math.min(2, most, 1 + Math.floor((hour - up) / 0.6));
    else if (dark > 0.6 && roll(8) < 0.07) lit = 1; // somebody reads
    if (role === "pub" && open && dark > 0.2) lit = most;
    if (place === "cave" && within(hour, up, bed)) lit = Math.min(most, 1 + Math.floor((hour - up) / 0.3) + (hour < up ? most : 0), Math.ceil((bed - hour) / 0.3)); // no sun: the lamps are up all day
    if (place === "neon" && dark < 0.3) lit = roll(8) < 0.3 ? 1 : 0;
  } else {
    let share = crowd(place === "neon" ? CITY_CROWD : CROWD, n + (roll(3) - 0.5) * 0.9, [dusk[0], mix1(dusk[0], dusk[1], 0.8)]);
    if (place === "rust" && kind !== "block") share = Math.max(share, 0.75); // the works never stop
    if (place === "orbit") share = Math.max(share, 0.35);
    if (kind === "tower" && place === "harbor") share = Math.max(share, 0.3);
    if (ALL_NIGHT.test(trade) || place === "sand" && kind === "hall") share = Math.max(share, 0.3);
    if (hour < 12 && hour >= sunrise || hour >= 12 && n < dusk[0]) share = place === "neon" ? 0.18 : 0;
    if (place === "cave") share = within(hour, 6.4, 21) ? 1 : share * 0.6;
    lit = share <= 0.04 ? 0 : Math.max(1, Math.round(share * most));
  }
  // over there nobody sleeps when the others do
  if (place === "rift") lit = Math.max(dark > 0.4 ? 1 : 0, Math.round(most * (0.5 + 0.5 * Math.sin(hour * 0.9 + roll(1) * 6.28)) * (dark > 0.4 ? 1 : 0.6)));

  // the lamps at the door, the signs, the screens
  const night = dark > 0.22;
  let lamp = night && (!homely || roll(9) < 0.3 || n < bed + 0.3 || (hour >= up && hour < 12));
  if (place === "sand") lamp = night && (n < 24.3 + roll(9) || !homely);
  if (place === "cave") lamp = within(hour, up, bed + 0.25) || roll(9) < (homely ? 0.18 : 1);
  if (place === "rift") lamp = true;
  if (place === "neon") lamp = night || roll(9) < 0.25;
  if (kind === "shop" && open && night) lamp = true;
  let sign = open;
  if (place === "neon") sign = roll(10) < 0.16 || (within(hour, 17.6 + roll(11) * 1.8, 30.6 + roll(12) * 1.6) && (kind !== "shop" || open || roll(9) < 0.4));
  else if (kind === "tower") sign = within(hour, evening, 24.5); // the restaurant up there
  const screen = !within(hour, 3.4 + roll(6), 5.6 + roll(7));

  // smoke: breakfast, supper; in the snow the stoves burn all night
  let smoke = roll(13) < 0.75 && (within(hour, up, up + 1.9) || within(hour, day.end - 0.8 + roll(14), day.end + 2.6 + roll(12)));
  if (roll(13) < 0.12) smoke = smoke || within(hour, up, 21);
  if (place === "snow") smoke = roll(13) < 0.93 && (within(hour, 15 + roll(14), 32.4 + roll(12) * 2) || roll(14) < 0.4);
  if (place === "rust" && !homely) smoke = true;
  if (place === "cave" && roll(13) < 0.5) smoke = smoke || within(hour, up, bed);
  if (kind === "shop" && (role || EARLY.test(trade) || LATE.test(trade))) smoke = open || smoke;

  if (place === "neon" && dark < 0.25) open = open && roll(8) < 0.2; // by day nobody sees a lamp behind glass
  const on = [open, sign, screen, lamp, true, night, true, smoke];
  let state = lit;
  for (let i = 0; i < on.length; i += 1) if (on[i] && has[i + 1]) state |= 16 << i;
  return state;
}

// The two paintings of a house and which light each pixel belongs to. What's known of a house stays; its paintings are
// kept for the houses seen last.
const housesByHour = new Map();
const KEPT_PAINTINGS = 2.4e6;
let keptPaintings = 0;
function paintings(biome, base, name) {
  let house = housesByHour.get(name);
  if (house?.on) return house;
  const { w, h } = base;
  const [on, off] = [true, false].map((lights) => { const g = paintedBuilding(biome, base, lights); return { data: g.data, w, flips: g.flips, marks: g.marks, chimneys: g.chimneys, trade: g.trade }; });
  // the windows people live behind, in the order they go out: one, then a few, then the rest
  const { marks, chimneys } = on; // later covers earlier, like the paint
  let ids = [...new Set(marks.filter((m) => m.what === "window" && m.id).map((m) => m.id))];
  const alone = ids.length ? null : marks.find((m) => m.what === "window");
  if (alone) ids = [0];
  ids.sort((a, b) => a - b);
  const steps = Math.min(ids.length, ids.length > 14 ? 5 : 3);
  const upTo = steps === 5 ? [0.1, 0.28, 0.52, 0.76, 1] : steps === 3 ? [0.2, 0.6, 1] : steps === 2 ? [0.5, 1] : [1];
  const stepOf = new Map(ids.map((one, i) => [one, 1 + upTo.findIndex((share, k) => i < Math.max(k + 1, Math.round(share * ids.length)))]));
  const groups = new Uint8Array(w * h).fill(UNMARKED[biome.roofs] ?? LAMP);
  for (const m of marks) {
    const group = m.what !== "window" ? GROUPS.indexOf(m.what) + 1 : (m.id || m === alone) && stepOf.has(m.id) ? NOBODY + stepOf.get(m.id) : NOBODY;
    for (let y = Math.max(0, m.y); y < Math.min(h, m.y + m.h); y += 1) groups.fill(group, y * w + Math.max(0, m.x), y * w + Math.max(0, Math.min(w, m.x + m.w)));
  }
  // what of it there really is, and where a shop's light or a sign's falls
  const has = new Uint8Array(16);
  const pools = {};
  const quicks = on.flips.length || off.flips.length ? BUILDERS[biome.roofs].steps ?? 4 : 1;
  for (let i = 0; i < groups.length; i += 1) if (on.data[i] !== off.data[i]) has[groups[i]] = 1;
  if (chimneys.length) has[SMOKE] = 1;
  for (const m of on.marks) if ((m.what === "shop" || m.what === "fire" || m.what === "always") && m.y + m.h > h - 26) {
    const p = (pools[m.what] ??= { from: w, to: 0 });
    p.from = Math.min(p.from, m.x);
    p.to = Math.max(p.to, m.x + m.w);
  }
  const plan = planOf(base, biome);
  const { door } = plan;
  const known = house ?? { id: base.id, kind: base.kind, trade: on.trade, steps, has, pools, quicks, color: plan.glow, door: { x: door.x + door.w / 2, y: Math.min(h, door.y + door.h) }, stands: Math.max(...plan.foot.map((f) => f.y + f.h)), chimneys, sky: Math.max(0, ...chimneys.map(({ y, size }) => Math.ceil(PLUME * size - y))), pictures: new Map(), slot: -1, role: null, state: 0 };
  known.on = on;
  known.off = off;
  known.groups = groups;
  housesByHour.delete(name);
  housesByHour.set(name, known);
  keptPaintings += w * h;
  for (const [other, one] of housesByHour) {
    if (keptPaintings <= KEPT_PAINTINGS) break;
    if (!one.on || other === name) continue;
    keptPaintings -= one.groups.length;
    one.on = one.off = one.groups = null;
  }
  return known;
}

const RIFT_LINES = ["#ffb8e8", "#a8fff0", "#ffe9a0", "#b8d8ff", "#dcb8ff"];
const lumOf = (c) => (c & 255) * 0.35 + ((c >>> 8) & 255) * 0.5 + ((c >>> 16) & 255) * 0.15;
// A house at one hour and moment: its picture, and what of it shines: what the lights have changed, soft where they only
// touched a wall. On the other side the edges of things shine too.
function composed(biome, base, name, state, quick) {
  const { on, off, groups } = paintings(biome, base, name);
  const { w, h } = base;
  const active = new Uint8Array(16);
  for (let i = 0; i < GROUPS.length; i += 1) active[i + 1] = state & (16 << i) ? 1 : 0;
  for (let k = 1; k <= (state & 15); k += 1) active[NOBODY + k] = 1;
  const [a, b] = [on, off].map((one) => (one.flips.length ? momentOf(one, quick) : one.data));
  const data = new Uint32Array(w * h);
  const glow = new Uint32Array(w * h);
  let shines = false;
  for (let i = 0; i < data.length; i += 1) {
    const lit = a[i];
    const dull = b[i];
    if (lit === dull || !active[groups[i]]) { data[i] = dull; continue; }
    data[i] = lit;
    if (lit >>> 24 < 40 || lumOf(lit) < lumOf(dull) + 5) continue;
    const change = Math.abs((lit & 255) - (dull & 255)) + Math.abs(((lit >>> 8) & 255) - ((dull >>> 8) & 255)) + Math.abs(((lit >>> 16) & 255) - ((dull >>> 16) & 255));
    const most = Math.max(lit & 255, (lit >>> 8) & 255, (lit >>> 16) & 255);
    const amount = dull >>> 24 < 40 ? (lit >>> 24) / 255 : change >= 100 && most > 150 ? 1 : Math.min(0.8, change / 130);
    if (amount < 0.04) continue;
    glow[i] = ((lit & 0xffffff) | (Math.round(Math.round(amount * 12) * 21.25) << 24)) >>> 0;
    shines = true;
  }
  if (shines && biome.roofs !== "flat") { // a window's light on its own frame
    const bright = [];
    for (let i = 0; i < glow.length; i += 1) if (glow[i] >>> 24 > 200) bright.push(i);
    for (const i of bright) for (const [step, stays] of [[-1, i % w > 0], [1, i % w < w - 1], [-w, i >= w], [w, i < glow.length - w]]) if (stays && glow[i + step] >>> 24 < 70 && data[i + step] >>> 24 > 200) glow[i + step] = ((glow[i] & 0xffffff) | (74 << 24)) >>> 0;
  }
  if (biome.roofs === "shell") {
    const line = P(RIFT_LINES[base.id % 5]) & 0xffffff;
    const dark = P(OUTLINE);
    for (let i = 0; i < data.length; i += 1) {
      if (data[i] >>> 24 < 200 || glow[i] >>> 24 > 200) continue;
      const x = i % w;
      const edge = i < w || i >= data.length - w || x === 0 || x === w - 1 || data[i - w] >>> 24 < 128 || data[i + w] >>> 24 < 128 || data[i - 1] >>> 24 < 128 || data[i + 1] >>> 24 < 128;
      if (edge) glow[i] = (line | (230 << 24)) >>> 0;
      else if (data[i] === dark) glow[i] = (line | (96 << 24)) >>> 0;
    }
    shines = true;
  }
  return { data, glow: shines ? glow : null };
}
function printOf(data) {
  let print = 2166136261;
  for (let i = 0; i < data.length; i += 1) print = Math.imul(print ^ data[i], 16777619);
  return (print >>> 0).toString(36);
}

// The smoke over a house's chimneys at one of four moments that follow each other: puffs that climb, drift and thin out.
// It rises above the house's box, so the picture gets some sky while there's smoke.
const PLUME = 34; // px above a chimney of size 1
const SMOKE_TONES = { snow: ["#4f5068", "#7d7e96"], rust: ["#7d6e66", "#baaca2"] }; // pale smoke is lost on snow, dark smoke on slag
function plumes({ chimneys, sky }, biome, w, h, step) {
  const out = new Uint32Array(w * (h + sky));
  for (const { x, y, tones, size } of chimneys) {
    const [dk, lt] = SMOKE_TONES[biome.name] ?? tones;
    const colors = [dk, lt, mix(lt, "#ffffff", 0.45)].map((c) => P(c) & 0xffffff);
    for (let k = 0; k < 6; k += 1) {
      const age = k + step / 4;
      const r = (1.7 + age * 0.68) * size;
      const alpha = Math.min(0.78, Math.round((0.86 - age * 0.105) * 10) / 10); // never solid: birds look for something solid to sit on
      const cx = Math.min(w - 1 - r, x + (age * 1.5 + Math.sin(age * 1.7) * 0.9) * size);
      const cy = y + sky - (2 + age * 4.6) * size;
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(h + sky - 1, cy + r); j += 1) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(w - 1, cx + r); i += 1) {
        const [u, v] = [(i + 0.5 - cx) / r, (j + 0.5 - cy) / (r * 0.88)];
        if (u * u + v * v > 1) continue;
        const a = Math.round(alpha * 255);
        const light = u * 0.5 - v;
        if (out[j * w + i] >>> 24 < a) out[j * w + i] = (colors[light > 0.55 ? 2 : light > -0.35 ? 1 : 0] | (a << 24)) >>> 0;
      }
    }
  }
  return out;
}

const WARM = "#ffc070";
// Pools on the ground, few: at the door, before the shop or under the sign, by the fire.
function poolsOf(house, base, state, biome, x, y) {
  const list = [];
  const { door, pools, color } = house;
  const is = (group) => state & (16 << (group - 1));
  const middle = ({ from, to }) => x + (from + to) / 2;
  const wide = ({ from, to }, least, most) => Math.max(least, Math.min(most, Math.round((to - from) * 0.55 + 14)));
  const lampColor = { orbit: "#bfe0ff", cave: "#ffb45a", rift: "#ffd8f4", neon: color ?? WARM }[biome.name] ?? WARM;
  if (is(FIRE) && pools.fire) list.push({ x: middle(pools.fire), y: y + base.h + 2, r: wide(pools.fire, 34, 54), color: "#ff9a40", power: 0.9 });
  if (is(SHOP) && pools.shop) list.push({ x: middle(pools.shop), y: y + base.h + 5, r: wide(pools.shop, 28, 56), color: biome.name === "orbit" ? "#c8ecff" : "#ffcf88", power: 0.8 });
  if (biome.name === "neon") {
    if (is(SIGN) && list.length < 2) list.push({ x: x + base.w / 2, y: y + base.h + 6, r: Math.min(70, Math.round(base.w * 0.5 + 12)), color: lampColor, power: 0.7 });
  } else if ((is(LAMP) || (biome.name === "orbit" && is(NIGHT + 1))) && !(list.length && is(SHOP))) list.push({ x: x + door.x, y: y + door.y + 4, r: base.kind === "hall" ? 38 : 27, color: lampColor, power: biome.name === "rift" ? 0.6 : 0.75 });
  else if (!list.length && (state & 15) > 1) list.push({ x: x + base.w / 2, y: y + base.h + 2, r: Math.min(44, Math.round(base.w * 0.42)), color: WARM, power: 0.35 }); // windows light the grass a little
  if (biome.name === "cave" && pools.always && list.length < 2) list.push({ x: middle(pools.always), y: y + base.h, r: 22, color: "#5fe0d0", power: 0.55 });
  return list;
}

function byTheHour(building, world, t, faded, biome, base, name) {
  const house = housesByHour.get(name) ?? paintings(biome, base, name);
  const hour = ((world.time.hour % 24) + 24) % 24;
  const place = biome.name;
  let role = null;
  if (base.kind === "shop") {
    const { pubs, bakery } = landmarks(world);
    role = building === bakery ? "bakery" : pubs.includes(building) ? "pub" : null;
  }
  const slot = Math.floor(hour * 20); // every three minutes of the clock
  if (house.slot !== slot || house.role !== role) Object.assign(house, { slot, role, state: stateOf(house, place, slot / 20 + 0.025, role) });
  const { state } = house;
  const { pace = 1 } = BUILDERS[biome.roofs];
  const time = Number.isFinite(t) ? Math.max(0, t) + (base.id % 40) / 4 : 0;
  const beat = Math.floor((time * FRAME_RATE) / pace);
  const quick = beat % house.quicks;
  const which = state * 8 + quick;
  let picture = house.pictures.get(which);
  if (!picture) {
    const { data, glow } = composed(biome, base, name, state, quick);
    picture = { key: printOf(data), glow: glow && printOf(glow), at: which };
    house.pictures.set(which, picture);
  }
  const { x = 0, y = 0 } = building ?? {};
  const alpha = faded ? 0.42 : 1;
  const smokes = state & (16 << (SMOKE - 1));
  const sky = smokes ? house.sky : 0;
  const lay = (part) => (s) => blit(s, composed(biome, base, name, state, quick)[part], base.w, base.h, 0, sky, { alpha });
  const d = {
    key: `building:${name}:h${picture.key}${smokes ? `~${beat % 4}` : ""}:${faded ? 1 : 0}`,
    x, y: y - sky, w: base.w, h: base.h + sky,
    sortY: y + house.stands - 1,
    layer: 1,
    paint: smokes ? (s) => { lay("data")(s); blit(s, plumes(house, biome, base.w, base.h, beat % 4), base.w, base.h + sky, 0, 0, { alpha }); } : lay("data"),
  };
  if ((world.time.dark ?? darkAt(place, hour)) > 0) {
    if (picture.glow) d.glow = { key: `${name}:${picture.glow}:${sky}:${faded ? 1 : 0}`, paint: lay("glow") };
    const light = poolsOf(house, base, state, biome, x, y);
    if (light.length) d.light = light;
  }
  return d;
}

export function buildingDrawable(building, world, t = 0, { faded = false } = {}) {
  const biome = biomeOf(world);
  const base = specOf(building, biome);
  const name = `${biome.name}:${base.kind}:${base.w}x${base.h}:${base.floors}:${base.id.toString(36)}${base.sign ? `:${base.sign}` : ""}`;
  if (Number.isFinite(world?.time?.hour)) return byTheHour(building, world, t, faded, biome, base, name);
  const known = moments.get(name) ?? momentsOf(biome, base, name);
  const { pace = 1 } = BUILDERS[biome.roofs];
  const time = Number.isFinite(t) ? Math.max(0, t) + (base.id % 40) / 4 : 0;
  const quick = known.quicks > 1 ? Math.floor((time * FRAME_RATE) / pace) % known.quicks : 0;
  const slow = known.slows > 1 ? Math.floor(time / 9) % known.slows : 0;
  const moment = known.names[slow * known.quicks + quick];
  const { x = 0, y = 0 } = building ?? {};
  return {
    key: `building:${name}:${moment}:${faded ? 1 : 0}`,
    x, y, w: base.w, h: base.h,
    sortY: y + known.stands - 1,
    layer: 1,
    paint: (s) => blit(s, momentsOf(biome, base, name).pictures.get(moment), base.w, base.h, 0, 0, { alpha: faded ? 0.42 : 1 }),
  };
}

const placeOf = (biome) => BIOMES[biome?.biome ?? biome?.name ?? biome] ?? BIOMES.meadow;
// Where its walls stand on the ground: boxes in world px, two or three px off the picture at most. What people can walk
// under (awnings, signs) or behind (its top) isn't in them.
export function houseFoot(building, biome) {
  const place = placeOf(biome);
  const { x = 0, y = 0 } = building ?? {};
  return planOf(specOf(building, place), place).foot.filter((f) => f.w > 0 && f.h > 0).map((f) => ({ x: x + f.x, y: y + f.y, w: f.w, h: f.h }));
}
// Where the way to its door ends: px within the house's box, at the foot of its step.
export function doorOf(building, biome) {
  const place = placeOf(biome);
  const { door, foot } = planOf(specOf(building, place), place);
  const x = Math.round(door.x + door.w / 2);
  return { x, y: Math.max(door.y + door.h, ...foot.filter((f) => x >= f.x && x < f.x + f.w).map((f) => f.y + f.h)) };
}
// The light a night building throws on the street in front of it: the colour of its first sign.
export function signColor(building, biome) {
  const place = placeOf(biome);
  return planOf(specOf(building, place), place).glow ?? place.glow;
}
