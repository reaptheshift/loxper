// Loxper city: everything wet. Rivers with their banks, the open sea with its shallows, surf and long waves, the frozen
// lake, the glowing one under the mountain, and the void of the other side, which lies where others have water. One colour
// per pixel, from world coordinates only. Pure.

import { SURFACE, TILE } from "./city-kit.js";
import { mix } from "./world-art.js";
import { BLACK, ICE, P, blend, hash8, smooth, tones } from "./pixel-kit.js";
import { between } from "./ground-facts.js";
import { tone } from "./ground-looks.js";

const { WATER, BRIDGE, BEACH, CLIFF } = SURFACE;
export const WHITE = P("#ffffff");
export const TYRE = tones("#16121f", "#2b2b36");

// How a shore looks from the water: height, [face, its shade, cap], kind.
const BANK = {
  meadow: { h: 5, face: ["#8c6a3c", "#6b4e2a", "#a8834e"], kind: "earth" },
  sand: { h: 6, face: ["#c09a62", "#9a7646", "#e0c08a"], kind: "steps" },
  snow: { h: 4, face: ["#a9bcd2", "#8298b2", "#ffffff"], kind: "ice" },
  neon: { h: 8, face: ["#3a3560", "#28243f", "#6a609c"], kind: "wall" },
  rust: { h: 7, face: ["#6d3c1e", "#4a2812", "#8f5630"], kind: "piles" },
  harbor: { h: 9, face: ["#8b9698", "#6b757a", "#c3cbca"], kind: "quay" },
  orbit: { h: 5, face: ["#6a6e7e", "#474a5a", "#a9adba"], kind: "earth" },
  cave: { h: 6, face: ["#4a3f58", "#2a2334", "#7a6a90"], kind: "rock" },
  rift: { h: 0, face: ["#7a52b8", "#4a2f80", "#e8d8ff"], kind: "none" },
};
// Out at sea: what the river's tones go on into, the sand that shines through close to a beach, and its surf.
const SEA = {
  meadow: { far: ["#2d6494", "#275a88", "#224f7a"], shoal: ["#a9d8cf", "#7cc3d2", "#5dabcd"], foam: "#f4fbfa", crest: "#6aa6d2", trough: "#265683" },
  sand: { far: ["#267370", "#216763", "#1c5a58"], shoal: ["#d4efcf", "#96e0cc", "#62c9ba"], foam: "#ffffff", crest: "#66bdb2", trough: "#1b5d5b" },
  harbor: { far: ["#13475f", "#103f56", "#0d364b"], shoal: ["#8fcfd0", "#5bb0c0", "#3a93ab"], foam: "#eef8f8", crest: "#3f8fac", trough: "#0f3a50" },
  snow: { far: ["#6d9fc0", "#6395b8", "#5a8aae"], shoal: ["#dff0f8", "#c3e1f0", "#add4e8"], foam: "#ffffff", crest: "#a8d0e6", trough: "#5f90b2" },
  neon: { far: ["#0e183c", "#0c1434", "#0a112c"], shoal: ["#3a4a9a", "#2a3a84", "#20306e"], foam: "#8fb4ff", crest: "#2f4fae", trough: "#090f28" },
  rust: { far: ["#343e26", "#2f3822", "#29311e"], shoal: ["#8a8a52", "#6f7a48", "#5c6a42"], foam: "#c3c49a", crest: "#66753f", trough: "#262e1b" },
  orbit: { far: ["#241b45", "#20183e", "#1b1435"], shoal: ["#8a72d0", "#6a54ae", "#4e3e8a"], foam: "#d0bcff", crest: "#5a46a0", trough: "#1a1334" },
  cave: { far: ["#0f3440", "#0d2d38", "#0b2630"], shoal: ["#4fd0c0", "#2f9c9c", "#247684"], foam: "#b8fff2", crest: "#2a7f8c", trough: "#0a242d" },
};
const OIL = tones("#8f6fb0", "#5f8fa8", "#a8a04a", "#b0705a");

export function waterOf(facts, bridge) {
  const { biome, seed } = facts;
  const name = biome.name;
  const [w0, w1, w2] = biome.water;
  const bank = { ...BANK[name], colors: tones(...BANK[name].face) };
  if (name === "rift") return { bank, pixel: voidOf(facts, bridge) };
  const sea = SEA[name];
  const near = tones(mix(w0, w1, 0.42), mix(w0, w1, 0.16), w0, mix(w0, w2, 0.55), w2);
  const list = [...near, ...tones(...sea.far)];
  const share = near.length / list.length;
  const shoal = tones(...sea.shoal);
  const [surf, crest, trough] = tones(sea.foam, sea.crest, sea.trough);
  const foam = P(mix(w1, "#ffffff", 0.45));
  const glint = P(mix(w0, w1, 0.62));
  const glintDeep = P(mix(w2, w1, 0.32));
  const wet = P(mix(w2, "#000000", 0.25));
  const neonLine = P(mix(biome.accent, "#1c1832", 0.25));
  const powder = tones(mix(w0, w1, 0.5), w1, "#eaf5fb");
  const glowing = name === "cave" || name === "orbit";
  const { sandy, rocky, w: cols, h: rows } = facts;
  const tileOf = (x, y) => Math.max(0, Math.min(rows - 1, Math.floor(y / TILE))) * cols + Math.max(0, Math.min(cols - 1, Math.floor(x / TILE)));

  // The mountain's water is frozen: cracks, scratches of skates, snow blown over it.
  const icePixel = (x, y, v, n, r, q, deep) => {
    const crack = Math.abs(smooth(x, y, 37, seed + 77) - 0.5);
    if (crack < 0.011) return ICE[1];
    if (crack < 0.022 && r & 1) return ICE[2];
    if (v * 0.6 + n * 0.4 > 0.7) return tone(powder, (v * 0.6 + n * 0.4 - 0.7) * 6, q, 0.9);
    if ((x + y * 3 + (hash8(Math.floor(x / 40), Math.floor(y / 14), seed) & 63)) % 61 === 0 && n > 0.4) return ICE[0];
    return tone(near, 0.1 + deep * 0.62 + (v - 0.5) * 0.3, q, 0.9);
  };

  // i: the pixel in cls (W wide) · up: how many pixels of water lie above it · s: how much water is around, 128-255
  const pixel = (cls, i, W, x, y, v, n, r, q, b, up, s) => {
    const k = up + 1;
    const tile = s < 255 ? tileOf(x, y) : 0;
    const beach = s < 255 && sandy !== null && sandy[tile] < 4 && between(facts, sandy, x, y) < 2.5;
    const rock = s < 255 && !beach && rocky !== null && rocky[tile] < 1.8;
    const above = k <= bank.h + 1 ? cls[i - k * W] : WATER;
    if (above === BRIDGE && k <= bank.h) return archPixel(bridge, x, k, r, wet);
    const built = above !== WATER && above !== BEACH && above !== CLIFF && above !== BRIDGE;
    if (!beach || built) {
      // the shore to the north shows its face, the others only their edge
      if (built && k <= bank.h) return bankPixel(bank, x, y, k, n, r, neonLine);
      if (built && k === bank.h + 1) return wet;
    }
    const far = between(facts, facts.depth, x, y);
    const deep = far / 3.2;
    const off = (s - 128) / 127; // 0 at the water's edge, 1 two tiles out
    if (beach || rock) {
      if (rock) {
        // it breaks on the rocks
        if (off < 0.05 + n * 0.2) return hash8(x >> 1, y >> 1, seed + 7) > 70 ? surf : foam;
        if (off < 0.16 + n * 0.3 && hash8(x >> 2, y, seed + 8) > 150) return foam;
      } else {
        if (off < 0.05 + n * 0.09) return r < 30 ? foam : surf;
        const one = 0.17 + n * 0.12 + (v - 0.5) * 0.1;
        if (Math.abs(off - one) < 0.024 && hash8(x >> 3, y >> 3, seed + 9) > 60) return surf;
        const two = 0.4 + v * 0.16 + (n - 0.5) * 0.08;
        if (Math.abs(off - two) < 0.018 && hash8(x >> 4, y >> 3, seed + 10) > 120) return foam;
        // the sand shines through, less and less
        const lift = off * 1.24 + (n - 0.5) * 0.16 + (v - 0.5) * 0.16;
        if (lift < 0.96) return tone(shoal, lift, q, 0.9);
      }
    } else {
      const edge = cls[i - 1] !== WATER || cls[i + 1] !== WATER || cls[i + W] !== WATER;
      if (edge) return cls[i + W] !== WATER ? wet : blend(wet, bank.colors[1], 0.35);
      const nearEdge = k === bank.h + 2 || cls[i - 2] !== WATER || cls[i + 2] !== WATER || cls[i + 2 * W] !== WATER || cls[i - 3] !== WATER || cls[i + 3] !== WATER;
      if (nearEdge && n > 0.36) return k === bank.h + 2 || r > 60 ? foam : glint;
    }
    if (glowing && off < 0.62) {
      // light comes up from its banks
      const much = (0.62 - off) * 1.5 + (n - 0.5) * 0.3 + (q - 7.5) / 60;
      if (much > 0.1) return tone([near[1], shoal[2], shoal[1], shoal[0]], much, q, 0.8);
    }
    if (name === "snow") return icePixel(x, y, v, n, r, q, deep);
    if (far > 4.5) {
      // long waves: lines that bend with the slow noise, there for a while and gone again
      const phase = (y + x * 0.11 + (b - 0.5) * 150 + (v - 0.5) * 15 + (n - 0.5) * 2) / 19;
      const row = Math.floor(phase);
      const at = (phase - row) * 19;
      if (at < 3.4) {
        const along = x / 44 + row * 13.7;
        const cell = Math.floor(along);
        const f = along - cell;
        const much = hash8(cell, row, seed + 11) * (1 - f) + hash8(cell + 1, row, seed + 11) * f + (far < 8 ? (far - 8) * 14 : 0);
        if (much > 128) {
          if (at < 1) return much > 206 && r > 90 ? foam : crest;
          if (at < 2 && much > 176) return crest;
          if (at >= 2 && much > 150) return trough;
        }
      }
    }
    // small still ripples: short strokes, longer where it's deep
    const row = Math.floor(y / 5);
    const slide = x + hash8(row, 3, seed) * 4;
    const cell = Math.floor(slide / 34);
    const start = hash8(cell, row, seed + 5);
    const along = slide - cell * 34 - (start >> 3) * 0.6;
    const few = far > 5 ? 190 : 96;
    if (start > few && y - row * 5 === (start & 3) && along > 0 && along < 5 + (start & 7)) return deep > 0.62 ? glintDeep : glint;
    if (start > few + 104 && y - row * 5 === (start & 3) + 1 && along > 3 && along < 7 + (start & 7)) return deep > 0.62 ? near[4] : near[3];
    const calm = deep > 1 ? 1 : deep;
    const value = (calm * 0.8 + (v - 0.5) * 0.3 + (n - 0.5) * 0.08) * share + (far > 3.2 ? ((far - 3.2) / 14.8) * (1 - share) * 1.25 + (b - 0.5) * 0.12 : 0);
    const color = tone(list, value, q, 0.8);
    if (name !== "rust") return color;
    // a film of oil here and there: a breath of rainbow, soft at its rim
    const film = v * 0.7 + smooth(x, y, 37, seed + 13) * 0.6 - 0.84 + (q - 0.5) * 0.12;
    return film > 0 ? blend(color, OIL[Math.floor(film * 22 + n) % OIL.length], 0.2) : color;
  };
  return { bank, pixel, foam, glint, wet };
}

function bankPixel(bank, x, y, k, n, r, neonLine) {
  const [face, dark, cap] = bank.colors;
  const low = k >= bank.h - 1;
  switch (bank.kind) {
    case "steps": // cut stone, two courses
      if (k === 1) return cap;
      if (k === 4) return dark;
      return ((x + (k > 4 ? 7 : 0)) % 14 + 14) % 14 === 0 ? dark : low ? blend(face, dark, 0.5) : face;
    case "wall": // a canal wall with a line of light
      if (k === 1) return cap;
      if (k === 3) return ((x % 26) + 26) % 26 < 18 ? neonLine : dark;
      return ((x % 32) + 32) % 32 === 0 ? dark : k > 5 ? blend(face, dark, 0.6) : face;
    case "piles": // sheet piling
      if (k === 1) return cap;
      return [dark, face, face, cap, face, dark][((x % 6) + 6) % 6] === cap && k > 4 ? face : [dark, face, face, cap, face, dark][((x % 6) + 6) % 6];
    case "quay": {
      if (k <= 2) return k === 1 ? cap : blend(cap, face, 0.5);
      const m = ((x % 48) + 48) % 48;
      // old tyres hang on the wall
      if (m >= 20 && m <= 26 && k >= 3 && k <= 8) {
        const d = Math.hypot(m - 23, (k - 5.5) * 1.15);
        if (d < 3.4 && d > 1.2) return TYRE[d > 2.6 ? 0 : 1];
      }
      return m === 0 ? dark : k > 6 ? blend(face, dark, 0.8) : k > 4 && r < 40 ? dark : face;
    }
    case "ice":
      return k <= 2 ? cap : k === 3 ? face : dark;
    case "rock": {
      if (k === 1) return cap;
      const h = hash8(x >> 2, k >> 1, 5);
      return low ? dark : h > 190 ? cap : h < 70 ? dark : face;
    }
    default: // a cut bank of earth, stones in it
      if (k === 1) return cap;
      if (hash8(x >> 1, k >> 1, 5) > 226) return blend(cap, WHITE, 0.25);
      return low ? dark : n > 0.55 ? face : blend(face, dark, 0.4);
  }
}

// The side of a bridge above the water: arches in shadow.
function archPixel({ rail, deck }, x, k, r, wet) {
  if (k === 1) return rail[2];
  if (k <= 3) return r < 30 ? rail[2] : rail[0];
  const m = Math.abs((((x % 32) + 32) % 32) - 16);
  return m < 11 - (k < 6 ? (6 - k) * 2 : 0) ? wet : blend(deck[2], rail[2], 0.5);
}

// The void: deep dark with slow stars and drifting colour. Where the ground ends towards us, one sees what it grew on:
// crystal that hangs down in points.
function voidOf(facts, bridge) {
  const { seed } = facts;
  const night = tones("#04020c", "#070414", "#0b061e", "#10092a", "#160d38", "#1e1248");
  const cloudA = P("#8a2f8a");
  const cloudB = P("#1f7f94");
  const cloudC = P("#4a2fa8");
  const hot = P("#ff8ad8");
  const [star, starDim, starWarm, starCold] = tones("#ffffff", "#8f86c0", "#ffd0ec", "#a8f0ff");
  const rock = tones("#1d1046", "#2e1a68", "#46298f", "#6440b8", "#8c66dc", "#bb9af6");
  const [brink, brinkLow, teal] = tones("#f4eaff", "#c9a4f8", "#5fe8dc");
  return (cls, i, W, x, y, v, n, r, q, b, up, s, dn) => {
    const k = up + 1;
    const above = k < 58 ? cls[i - k * W] : WATER;
    if (above === BRIDGE) {
      if (k <= 5) return k === 1 ? bridge.rail[2] : k === 5 ? rock[1] : bridge.deck[2];
    } else if (above !== WATER) {
      // a point every nine pixels or so, long and short, never longer than half the gap to the next island
      const a = Math.floor((x + (hash8(x >> 5, 1, seed + 21) & 3)) / 9);
      const mid = x + (hash8(x >> 5, 1, seed + 21) & 3) - a * 9 - 4;
      const long = 9 + (hash8(a, 2, seed + 22) >> 3) + smooth(x, 5, 60, seed + 23) * 16;
      const room = Math.min(long, (k + dn) * 0.62);
      const tip = room - Math.abs(mid) * (1.6 + (hash8(a, 3, seed + 24) & 3) * 0.5);
      if (k <= 2) return brink;
      if (k === 3) return brinkLow;
      if (k < tip || k < 7 + (n > 0.5 ? 2 : 0)) {
        if (hash8(a, 4, seed + 25) > 226 && Math.abs(mid) < 2 && k > 6) return k > tip - 4 ? star : teal; // one that glows
        const lum = 0.74 - k / 46 + (mid < 0 ? 0.16 : -0.16) + (mid === -2 ? 0.2 : 0) + (hash8(x >> 1, k >> 2, seed + 26) / 255 - 0.5) * 0.16;
        return tone(rock, lum, q, 0.5);
      }
      if (k < tip + 2) return night[0];
    }
    // light spills over the rim into the dark
    const off = (s - 128) / 127;
    if (s < 255 && off < 0.3 && above === WATER) {
      if (off < 0.05) return rock[4];
      if (off < 0.1) return rock[2];
      const glow = (0.3 - off) * 2.2 + (q - 7.5) / 40;
      if (glow > 0.2) return blend(night[3], rock[2], Math.min(0.6, glow));
    }
    if (r > 253) {
      const h = hash8(x, y, seed + 27);
      if (h > 190) return h > 246 ? star : h > 232 ? starCold : h > 220 ? starWarm : starDim;
    }
    let color = tone(night, 0.16 + v * 0.42 + (b - 0.5) * 0.5, q, 0.9);
    // colour drifts through it in bands
    const torn = (n - 0.5) * 0.1 + (v - 0.5) * 0.3;
    const ribbon = smooth(x + y * 0.4, y, 330, seed + 28) * smooth(x * 0.6 - y, y + x * 0.3, 190, seed + 30) + torn * 0.6;
    const other = smooth(x - y * 0.3, y, 300, seed + 29) * smooth(x + y * 0.5, y, 170, seed + 32) - torn * 0.5;
    const level = (value) => Math.max(0, Math.floor((value + (q - 7.5) / 200) * 17));
    const a = level(ribbon - 0.36);
    const c = level(other - 0.4);
    if (a) color = blend(color, a > 4 ? hot : cloudA, Math.min(0.42, a * 0.085));
    if (c) color = blend(color, cloudB, Math.min(0.38, c * 0.085));
    if (!a && !c && v + (q - 7.5) / 50 > 0.62) color = blend(color, cloudC, 0.14);
    return color;
  };
}
