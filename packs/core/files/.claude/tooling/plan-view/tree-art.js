// Loxper city: trees and rocks, in every environment. A wood is made of many of them, so each place has its own dozen
// species, small and tall. Pure painting, no DOM.
//
//   WOOD_ART.tree · bigtree · rock = { looks, frames, draw(g, b, look, frame) }     city-props.js makes the drawables

import { mix, OUTLINE, withAlpha } from "./world-art.js";
import { halo } from "./city-lights.js";
import { DARKWOOD, SNOW, ball, block, groundShadow, hash8, poly, ramp, ring, stroke, tube } from "./pixel-kit.js";
import { CAVE, HUES, area, cog, crow, shard, shroom } from "./sight-art.js";

const PALE = ["#8f7cc4", "#d8ccf4", "#ffffff"];
const HULLS = ["#8f95a6", "#c9cdd8", "#ffffff"];

// ---------------------------------------------------------------- how a tree is made

// A leafy crown of several balls on a trunk.
function leafTree(g, { cx, feet, crown, rx, ry, leaves, trunk = DARKWOOD, trunkW = 4, seed = 1, fruit = null, birch = false }) {
  groundShadow(g, cx + 1, feet - 2, rx * 0.8, 3.5);
  g.part((l) => {
    tube(l, Math.round(cx - trunkW / 2), Math.round(crown), trunkW, Math.round(feet - crown) - 1, trunk);
    l.px(Math.round(cx - trunkW / 2) - 1, feet - 2, trunk[1]);
    l.px(Math.round(cx + trunkW / 2), feet - 2, trunk[0]);
    if (birch) for (let y = Math.round(crown) + 1; y < feet - 2; y += 3) l.rect(Math.round(cx - trunkW / 2) + ((y >> 1) & 1), y, 2, 1, "#4a4450");
  });
  g.part((l) => {
    const n = 5;
    ball(l, cx, crown - ry * 0.05, rx * 0.9, ry * 0.9, leaves, 0.7, seed);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + seed;
      ball(l, cx + Math.cos(a) * rx * 0.46, crown - ry * 0.1 + Math.sin(a) * ry * 0.42, rx * 0.54, ry * 0.54, leaves, 0.75, seed + i);
    }
    // the light gathers at the top left, the underside stays dark
    ball(l, cx - rx * 0.26, crown - ry * 0.42, rx * 0.48, ry * 0.42, [leaves[1], leaves[1], leaves[2]], 0.8, seed + 9);
    if (fruit) for (let i = 0; i < 7; i += 1) {
      const a = i * 2.4 + seed;
      const d = 0.25 + ((i * 37) % 50) / 80;
      l.rect(Math.round(cx + Math.cos(a) * rx * d), Math.round(crown + Math.sin(a) * ry * d), 2, 2, fruit);
    }
  });
}

// A conifer: tiers of branches, each hanging over the next, snow on them where it snows.
function pineTree(g, { cx, feet, top, half, tiers, needles, snow = false, lean = 0, trunk = DARKWOOD }) {
  groundShadow(g, cx + 1, feet - 2, half * 0.8, 3.2);
  const wide = feet > 45 ? 7 : 4;
  g.part((l) => tube(l, Math.round(cx - wide / 2), feet - 12, wide, 11, trunk));
  const height = feet - (feet > 45 ? 9.5 : 6) - top;
  for (let i = tiers - 1; i >= 0; i -= 1) {
    const from = top + (height * i * 0.8) / tiers;
    const to = top + (height * (i + 1.25)) / (tiers + 0.25);
    const reach = half * (0.42 + (0.58 * (i + 1)) / tiers);
    g.part((l) => {
      const rows = Math.round(to - from);
      for (let k = 0; k < rows; k += 1) {
        const y = Math.round(from + k);
        const drift = lean * (1 - (y - top) / height);
        const w = Math.max(1, (reach * (k + 1)) / rows);
        for (let x = Math.round(cx + drift - w); x < Math.round(cx + drift + w); x += 1) {
          const side = (x + 0.5 - cx - drift) / w;
          if (k >= rows - 2 && hash8(x >> 1, i, 7) % 3 === 0) continue; // ragged tips
          let color = side < -0.35 ? needles[2] : side > 0.35 || k > rows - 3 ? needles[0] : needles[1];
          if (snow && (k < rows * 0.42 || (side < 0.1 && k < rows * 0.75 && hash8(x >> 1, y >> 1, 3) > 90))) color = side > 0.45 ? SNOW[0] : side < -0.2 ? SNOW[2] : SNOW[1];
          l.px(x, y, color);
        }
      }
    });
  }
}

// A date palm: a ringed trunk that leans, a fan of drooping fronds.
function palmTree(g, { cx, feet, top, lean, reach, leaves, dates = true }) {
  groundShadow(g, cx, feet - 2, 8, 3);
  const at = (k) => cx + lean * (1 - k) ** 1.6;
  g.part((l) => {
    for (let y = top; y < feet - 1; y += 1) {
      const k = (y - top) / (feet - top);
      const x = Math.round(at(k));
      const w = (k > 0.86 ? 5 : 4) + (feet > 45 ? 2 : 0);
      l.rect(x - 2, y, w, 1, (y - top) % 4 === 3 ? "#5f3f28" : "#a5743f");
      l.px(x - 2, y, "#c99355");
      l.px(x + w - 3, y, "#7a5230");
    }
  });
  const hx = at(0);
  const fronds = [[-1, 0.1], [1, 0.12], [-0.86, -0.5], [0.88, -0.45], [-0.4, -0.85], [0.45, -0.85], [-0.72, 0.5], [0.72, 0.55]];
  fronds.forEach(([dx, dy], i) => g.part((l) => {
    const n = Math.round(reach * 1.2);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const x = Math.round(hx + dx * reach * t);
      const y = Math.round(top + dy * reach * 0.62 * t + t * t * reach * 0.62);
      const thick = t < 0.15 ? 2 : t < 0.7 ? 4 : 2;
      l.rect(x, y - 1, 1, thick, leaves[1]);
      l.px(x, y - 1, leaves[2]);
      if (k % 2) l.rect(x, y + thick - 2, 1, 2, leaves[0]);
    }
  }));
  if (dates) g.part((l) => {
    ball(l, hx - 2, top + 4, 2.4, 2.6, ramp("#b5622f"));
    ball(l, hx + 3, top + 4, 2.2, 2.4, ramp("#b5622f"));
  });
}

function bareTree(g, { cx, feet, top, bark, snow = false, scrap = null }) {
  groundShadow(g, cx, feet - 2, 8, 3);
  g.part((l) => {
    tube(l, cx - 2, top + 12, 4, feet - top - 13, bark);
    l.px(cx - 3, feet - 2, bark[1]);
    l.px(cx + 2, feet - 2, bark[0]);
    const limbs = [[0, 14, -9, 4], [0, 12, 8, 2], [0, 17, 11, 11], [-5, 8, -5, 0], [-9, 5, -13, 7], [4, 7, 5, -1], [8, 3, 13, 5], [0, 12, 0, 3], [0, 18, -10, 15]];
    for (const [ax, ay, ex, ey] of limbs) stroke(l, cx + ax, top + ay, cx + ex, top + ey, bark[ax < 0 ? 2 : 1], ay > 11 ? 2 : 1);
    if (snow) for (const [, , ex, ey] of limbs) l.rect(cx + ex - 1, top + ey - 1, 3, 1, SNOW[2]);
  });
  if (scrap) scrap(g, cx, top);
}

// A weeping willow: a low crown and a curtain of strands to the ground.
function willow(g, { cx, feet, crown, rx, ry, leaves, trunkW, seed = 1 }) {
  leafTree(g, { cx, feet, crown, rx: rx * 0.86, ry, leaves, trunkW, seed });
  g.part((l) => {
    for (let x = Math.round(cx - rx); x < cx + rx; x += 1) {
      const k = (x + 0.5 - cx) / rx;
      const from = Math.round(crown + 1 - Math.sqrt(Math.max(0, 1 - k * k)) * ry * 0.3);
      const long = (0.45 + 0.55 * Math.abs(k)) * ((feet > 45 ? feet - 11 : feet - 5) - from) * (0.72 + (hash8(x >> 1, 1, seed) / 255) * 0.3);
      if (hash8(x, 2, seed) < 60 && Math.abs(k) < 0.8) continue;
      for (let y = from; y < from + long; y += 1) l.px(x, y, (y + x * 3) % 7 === 0 ? leaves[2] : k > 0.35 || x % 3 === 0 ? leaves[0] : leaves[1]);
    }
  });
}
// Crowns that lie flat on a forked trunk: acacias, stone pines.
function umbrella(g, { cx, feet, top, reach, leaves, trunk, trunkW, lean = 0, seed = 1 }) {
  groundShadow(g, cx, feet - 2, reach * 0.8, 3);
  const fork = top + (feet - top) * 0.55;
  g.part((l) => {
    tube(l, Math.round(cx - trunkW / 2), Math.round(fork), trunkW, Math.round(feet - fork) - 1, trunk);
    for (const [dx, thick] of [[-0.62, 2], [0.6, 2], [0.06, 2]]) stroke(l, cx, fork + 1, cx + lean + dx * reach, top + 4, trunk[dx < 0 ? 2 : 1], thick + (trunkW > 4 ? 1 : 0));
  });
  for (const [dx, dy, k, h] of [[-0.45, 2.5, 0.56, 0.24], [0.48, 1.5, 0.52, 0.24], [0.02, 0, 0.72, 0.28]]) g.part((l) => ball(l, cx + lean + dx * reach, top + dy + 2, reach * k, reach * h, leaves, 0.7, seed + Math.round(dx * 9)));
}
// A tall narrow crown: poplars, cypresses.
function column(g, { cx, feet, top, half, leaves, trunk = DARKWOOD, seed = 3 }) {
  groundShadow(g, cx, feet - 2, half * 0.95, 3);
  g.part((l) => tube(l, cx - 2, feet - 9, 4, 8, trunk));
  g.part((l) => {
    for (let y = Math.round(top); y < feet - 6; y += 1) {
      const k = (y - top) / (feet - 6 - top);
      const w = Math.max(0.8, half * Math.sin(Math.min(1, k * 1.15 + 0.06) * Math.PI * 0.74 + 0.1) ** 0.8);
      for (let x = Math.round(cx - w); x < Math.round(cx + w); x += 1) {
        const side = (x + 0.5 - cx) / w + (hash8(x >> 1, y >> 1, seed) / 255 - 0.5) * 0.9;
        l.px(x, y, side < -0.35 ? leaves[2] : side > 0.42 ? leaves[0] : leaves[1]);
      }
    }
  });
}
// A cactus as tall as a tree.
function saguaro(g, { cx, feet, top, w, arms, color }) {
  const c = ramp(color);
  groundShadow(g, cx + 1, feet - 2, w * 1.2, 2.6);
  const limb = (x, y0, y1, r) => (l) => { for (let y = y0; y < y1; y += 1) { const k = Math.min(1, (y - y0 + 1) / r); const half = Math.max(1, r * Math.sqrt(1 - (1 - k) ** 2)); for (let i = Math.round(x - half); i < Math.round(x + half); i += 1) l.px(i, y, (i - Math.round(x) + 30) % 3 === 0 ? c[0] : i < x - half * 0.3 ? c[2] : c[1]); } };
  for (const [dx, y0, y1] of arms) {
    g.part((l) => { l.rect(Math.min(cx, cx + dx), y1 - 3, Math.abs(dx), 4, c[1]); l.rect(Math.min(cx, cx + dx), y1, Math.abs(dx), 1, c[0]); });
    g.part(limb(cx + dx, y0, y1, w * 0.36));
  }
  g.part(limb(cx, top, feet - 1, w / 2));
  for (let y = top + 3; y < feet - 4; y += 4) g.rect(cx - 1 + ((y >> 2) & 1), y, 1, 1, "#f4eac0");
  g.part((l) => { ball(l, cx, top, 1.8, 1.4, ramp("#ff7a9a")); });
}
// Branches that fork, evenly or wildly: roots, corals, trees made of something else.
export function forked(l, x, y, angle, long, depth, colors, { spread = 0.5, thick = 3, seed = 1, tip = null, shrink = 0.72 } = {}) {
  const [x1, y1] = [x + Math.cos(angle) * long, y + Math.sin(angle) * long];
  stroke(l, x, y, x1, y1, colors[1], thick);
  if (thick > 1) stroke(l, x - thick / 3, y, x1 - thick / 3, y1, colors[2], 1);
  if (!depth) return tip?.(l, x1, y1);
  for (const side of [-1, 1]) {
    const n = hash8(depth * 7 + side, Math.round(x + y), seed) / 255;
    forked(l, x1, y1, angle + side * spread * (0.6 + n * 0.8), long * (shrink + n * 0.12 - 0.06), depth - 1, colors, { spread, thick: Math.max(1, thick - 1), seed: seed + 1 + side, tip, shrink });
  }
}
const lights = (g, cx, cy, rx, ry, n, colors, frame) => { for (let i = 0; i < n; i += 1) { const a = i * 2.4; const d = 0.3 + ((i * 29) % 60) / 90; g.px(Math.round(cx + Math.cos(a) * rx * d), Math.round(cy + Math.sin(a) * ry * d), colors[(i + frame) % colors.length]); } };

// ---------------------------------------------------------------- the woods of each place

const TREES = {
  meadow(g, { cx, feet, k, big, h }, look) {
    const oak = (leaves, more = {}) => leafTree(g, { cx, feet, crown: 15 * k, rx: 13 * k, ry: 11.5 * k, leaves, trunkW: big ? 7 : 4, seed: look * 5 + 1, ...more });
    switch (look) {
      case 0: return oak(ramp("#4a8f38"));
      case 1: return oak(ramp("#5fa03c"), { fruit: "#e2443f" });
      case 2: return oak(ramp("#3f8044"), { rx: 12 * k });
      case 3: return oak(ramp("#d08a34"));
      case 4: return oak(ramp("#7cb04a"), { crown: 14 * k, ry: 12 * k, trunk: ramp("#d9d4cc"), birch: true });
      case 5: return column(g, { cx, feet, top: h * 0.03, half: 7 * k, leaves: ramp("#5a9a3c") });
      case 6: return willow(g, { cx, feet, crown: 13 * k, rx: 14.5 * k, ry: 10 * k, leaves: ramp("#7aa845"), trunkW: big ? 7 : 4, seed: 4 });
      case 7: return pineTree(g, { cx, feet, top: big ? 2 : 1, half: 11 * k, tiers: big ? 5 : 4, needles: ramp("#3a7048") });
      case 8: return oak(ramp("#f0a0c0"), { ry: 10.5 * k });
      case 9: { bareTree(g, { cx, feet, top: big ? 8 : 3, bark: ramp("#6b5848") }); g.part((l) => crow(l, cx + 5, big ? 4 : 0)); return g; }
      case 10: { umbrella(g, { cx, feet, top: 7 * k, reach: 15 * k, leaves: ramp("#4f9440"), trunk: DARKWOOD, trunkW: big ? 7 : 4, seed: 6 }); return g.part((l) => ball(l, cx - 2 * k, 7 * k, 9 * k, 5.6 * k, ramp("#5fa348"), 0.7, 8)); }
      default: return oak(ramp("#e0b83a"), { crown: 14 * k, rx: 11 * k, ry: 12 * k, trunk: ramp("#d9d4cc"), birch: true });
    }
  },
  sand(g, { cx, feet, k, big }, look) {
    switch (look) {
      case 4: return leafTree(g, { cx, feet, crown: 15 * k, rx: 12 * k, ry: 9 * k, leaves: ramp("#8b9a52"), trunk: ramp("#8a6a48"), trunkW: big ? 6 : 4, seed: 4 });
      case 5: return umbrella(g, { cx, feet, top: 6 * k, reach: 15 * k, leaves: ramp("#8a9a45"), trunk: ramp("#7a5638"), trunkW: big ? 6 : 4 });
      case 6: return saguaro(g, { cx, feet, top: big ? 6 : 6, w: big ? 11 : 7, color: "#5f9458", arms: big ? [[-13, 18, 33], [12, 13, 27]] : [[-9, 13, 23], [8, 10, 19]] });
      case 7: return column(g, { cx, feet, top: 2, half: 5.4 * k, leaves: ramp("#4f7a48"), trunk: ramp("#8a6a48"), seed: 6 });
      case 8: palmTree(g, { cx: cx + 1, feet, top: Math.round(15 * k), lean: 7 * k, reach: 9 * k, leaves: ramp("#6f9a42"), dates: false }); return palmTree(g, { cx: cx - 1, feet, top: Math.round(9 * k), lean: -6 * k, reach: 10 * k, leaves: ramp("#5f8f3a") });
      case 9: return bareTree(g, { cx, feet, top: big ? 10 : 5, bark: ramp("#c9b08a") });
      case 10: return saguaro(g, { cx, feet, top: big ? 14 : 13, w: big ? 11 : 8, color: "#7f9a4a", arms: big ? [[11, 24, 37]] : [[8, 18, 26]] });
      default: return palmTree(g, { cx: cx + (look & 1 && !big ? 1 : -1), feet, top: Math.round((9 + (look & 1) * 3) * k), lean: [-3, 3, -5, 2][look] * k, reach: (13 + (look >> 1)) * k, leaves: ramp(["#5f8f3a", "#6f9a42", "#4f8540", "#7a9a45"][look]), dates: look !== 2 });
    }
  },
  snow(g, { cx, feet, k, big }, look) {
    const fir = (needles, more) => pineTree(g, { cx, feet, top: 2, half: 12 * k, tiers: big ? 5 : 3, needles: ramp(needles), snow: true, ...more });
    switch (look) {
      case 4: return bareTree(g, { cx, feet, top: big ? 8 : 4, bark: ramp("#8f8a92"), snow: true });
      case 5: return fir("#2f5f52", { top: 1, half: 7 * k, tiers: big ? 7 : 5 });
      case 6: return fir("#b58a3a", { half: 10 * k, tiers: big ? 6 : 4 }); // a larch, before it drops its needles
      case 7: // the lightning was here
        groundShadow(g, cx, feet - 2, 7 * k, 3);
        g.part((l) => { const c = ramp("#6b5a52"); area(l, [[cx - 3 * k, feet - 1], [cx - 2 * k, feet - 24 * k], [cx - 0.5 * k, feet - 19 * k], [cx + 1.5 * k, feet - 27 * k], [cx + 3 * k, feet - 1]], (x, y) => (x < cx - 1 ? c[2] : x > cx + 1 ? c[0] : (y & 3) === 0 ? c[0] : c[1])); stroke(l, cx + 1, feet - 15 * k, cx + 9 * k, feet - 22 * k, c[1], big ? 2 : 1); stroke(l, cx - 1, feet - 10 * k, cx - 8 * k, feet - 15 * k, c[2], big ? 2 : 1); stroke(l, cx + 6 * k, feet - 19 * k, cx + 10 * k, feet - 17 * k, c[1], 1); });
        g.rect(cx + 6 * k, feet - 22 * k - 1, 4 * k, 1, SNOW[2]); g.rect(cx - 8 * k, feet - 15 * k - 1, 4 * k, 1, SNOW[2]); g.rect(cx - 2 * k, feet - 24 * k, 2, 3, SNOW[2]);
        return g;
      case 8: { leafTree(g, { cx, feet, crown: 14 * k, rx: 11 * k, ry: 11 * k, leaves: ["#b5c4d6", "#dfe8f2", "#ffffff"], trunk: ramp("#d9d4cc"), trunkW: big ? 6 : 4, seed: 3, birch: true }); return g; } // hoarfrost
      case 9: return fir("#3a6a58", { top: big ? 12 : 9, half: 13 * k, tiers: 3 });
      case 10: return fir("#2c5448", { top: 0, half: 10.5 * k, tiers: big ? 6 : 4, lean: 3 * k });
      default: return fir(["#3f6f52", "#35604f", "#4a7a52", "#2f5a58"][look], { top: big ? 3 : 2 + look, half: (12 - (look & 1) * 2) * k, tiers: big ? 5 : 3 + (look & 1) });
    }
  },
  neon(g, { cx, feet, k, big }, look, frame) {
    const foot = (color, wide = 4) => { g.part((l) => { l.rect(cx - 3 * k, feet - 5, 6 * k, 4, "#3b3460"); l.rect(cx - 3 * k, feet - 5, 2, 4, "#544b86"); }); g.part((l) => { ball(l, cx, feet - 8, wide * k, 2.6, ramp("#544b86")); }); g.rect(cx - 3, feet - 9, 6, 1, color); };
    if (look < 3 || look === 5) { // a hologram: light in the shape of a tree above its projector
      const color = ["#6ff0dc", "#ff5fa2", "#9d7bff", "", "", "#ffb54d"][look];
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      const rows = Math.round(24 * k);
      for (let y = 0; y < rows; y += 1) {
        const t = y / rows;
        const half = look === 1 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 11 * k : look === 5 ? (Math.abs(((t * 4) % 1) - 0.5) * 7 + 3 + t * 5) * k : (2 + ((t * 3) % 1) * 5 + t * 6) * k;
        for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) {
          const rim = x === Math.round(cx - half) || x === Math.round(cx + half) - 1;
          if ((y + frame) % 3 === 2 && !rim) continue;
          g.px(x, y + 2, withAlpha(color, rim ? 0.9 : (x + y) % 4 === 0 ? 0.7 : 0.34));
        }
      }
      g.rect(cx - 1, rows + 2, 2, feet - rows - 11, withAlpha(color, 0.55));
      return foot(color, 6);
    }
    const tub = (color) => { g.part((l) => block(l, cx - 4 * k, feet - 7, 8 * k, 6, 2, ramp("#544b86"))); g.rect(cx - 3 * k, feet - 3, 6 * k, 1, color); };
    if (look === 6) { // glass leaves on a wire
      groundShadow(g, cx, feet - 2, 8 * k, 3);
      g.part((l) => forked(l, cx, feet - 6, -Math.PI / 2, 11 * k, big ? 4 : 3, ramp("#8b919b"), { thick: big ? 3 : 2, spread: 0.62, seed: 5, shrink: 0.7 }));
      for (let i = 0; i < (big ? 15 : 10); i += 1) { const a = i * 2.4; const d = 0.35 + ((i * 37) % 60) / 90; const [x, y] = [cx + Math.cos(a) * 12 * k * d, 12 * k + Math.sin(a) * 9 * k * d]; g.part((l) => poly(l, [[x, y - 3], [x + 3, y], [x, y + 3], [x - 3, y]], (i + frame) % 5 === 0 ? "#ffffff" : ["#6ff0dc", "#9d7bff", "#ff5fa2"][i % 3])); }
      return tub("#6ff0dc");
    }
    if (look === 7) { // the last real tree of the block, behind glass
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      g.rect(cx - 1, 18 * k, 3, feet - 10 - 18 * k, "#7a5a44");
      g.part((l) => { ball(l, cx, 14 * k, 8 * k, 8 * k, ramp("#4fae5a"), 0.8, 3); ball(l, cx - 3 * k, 9 * k, 5 * k, 4.6 * k, ramp("#5fbe62"), 0.8, 4); });
      for (let y = 2; y < feet - 9; y += 1) for (let x = Math.round(cx - 11 * k); x < Math.round(cx + 11 * k); x += 1) { const edge = x === Math.round(cx - 11 * k) || x === Math.round(cx + 11 * k) - 1 || y === 2; g.px(x, y, withAlpha(edge ? "#c8f4ff" : "#8fe3ff", edge ? 0.9 : 0.16)); }
      g.rect(cx - 8 * k, 5, 1, 14 * k, withAlpha("#ffffff", 0.8)); g.part((l) => { l.rect(cx - 12 * k, 0, 24 * k, 3, "#544b86"); l.rect(cx - 9 * k, feet - 11, 18 * k, 3, "#544b86"); }); g.rect(cx - 11 * k, 1, 22 * k, 1, "#ff5fa2");
      return g.part((l) => { l.rect(cx - 3 * k, feet - 8, 6 * k, 7, "#3b3460"); l.rect(cx - 3 * k, feet - 8, 1, 7, "#6a60a0"); });
    }
    const leaf = { 3: "#2f6f70", 4: "#5a3f8a", 8: "#d85a9a" }[look];
    leafTree(g, { cx, feet: feet - 5, crown: 15 * k, rx: 11 * k, ry: 10 * k, leaves: ramp(leaf), trunk: ramp("#3b3460"), trunkW: big ? 6 : 4, seed: look });
    lights(g, cx, 14 * k, 10 * k, 9 * k, big ? 16 : 9, ["#6ff0dc", "#ff5fa2", "#ffe07a"], frame); // strings of light in the leaves
    return tub(look === 3 ? "#6ff0dc" : "#ff5fa2");
  },
  rust(g, { cx, feet, k, big }, look) {
    switch (look) {
      case 3: return leafTree(g, { cx, feet, crown: 16 * k, rx: 11 * k, ry: 8 * k, leaves: ramp("#7d7a35"), trunk: ramp("#5a3a24"), trunkW: big ? 6 : 4, seed: 6 });
      case 4: return pineTree(g, { cx, feet, top: 2, half: 10 * k, tiers: big ? 6 : 4, needles: ramp("#8a5a2c"), trunk: ramp("#4a3424") }); // the smoke got it
      case 5: // somebody's masterpiece: a tree of pipes and wheels
        groundShadow(g, cx, feet - 2, 8 * k, 3);
        g.part((l) => { tube(l, cx - (big ? 3 : 2), 14 * k, big ? 6 : 4, feet - 15 * k, ramp("#6b7079")); stroke(l, cx, 20 * k, cx - 9 * k, 13 * k, "#8b919b", big ? 3 : 2); stroke(l, cx, 23 * k, cx + 9 * k, 16 * k, "#6b7079", big ? 3 : 2); });
        for (const [x, y, r, c] of [[-9, 11, 4.4, "#c96a30"], [9, 14, 4, "#aab1ba"], [0, 8, 6, "#a8501e"], [-3, 17, 3, "#ffcf4d"]]) g.part((l) => cog(l, cx + x * k, y * k, r * k, ramp(c)));
        return g;
      case 6: return leafTree(g, { cx, feet, crown: 15 * k, rx: 11.5 * k, ry: 10 * k, leaves: ramp("#a8432a"), trunk: ramp("#5a3a24"), trunkW: big ? 6 : 4, seed: 9 });
      case 7: { // felled, and trying again
        groundShadow(g, cx, feet - 2, 7 * k, 3);
        g.part((l) => { tube(l, cx - 3 * k, feet - 9 * k, 6 * k, 9 * k - 1, ramp("#6b4a34")); ball(l, cx, feet - 9 * k, 3.2 * k, 1.8, ["#c99a6a", "#d9b080", "#f0cf9c"]); });
        g.part((l) => { stroke(l, cx + 1, feet - 10 * k, cx + 3 * k, feet - 19 * k, "#7a5a34", big ? 2 : 1); ball(l, cx + 3 * k, feet - 21 * k, 6 * k, 5 * k, ramp("#7f9a3a"), 0.8, 2); ball(l, cx - 1 * k, feet - 17 * k, 3.4 * k, 3 * k, ramp("#8aa640"), 0.8, 3); });
        return g.part((l) => { stroke(l, cx - 3 * k, feet - 10 * k, cx - 7 * k, feet - 18 * k, "#a8703a", 1); l.rect(cx - 5 * k, feet - 11 * k, 5, 3, "#aab1ba"); });
      }
      default: return bareTree(g, { cx, feet, top: big ? 10 : 5, bark: ramp(["#5a4234", "#4a3a34", "#6a4a34"][look]), scrap: (gg, x, top) => {
        // somebody hung what was lying around in its branches
        gg.part((l) => ring(l, x - 7, top + 13, 3.6, 3.6, look === 1 ? "#aab1ba" : "#c96a30", 1.6));
        gg.part((l) => { l.rect(x + 7, top + 12, 5, 6, look === 2 ? "#ffcf4d" : "#8b919b"); l.rect(x + 7, top + 12, 5, 1, "#dfe4ea"); l.rect(x + 8, top + 14, 2, 1, "#3a3f47"); });
        gg.rect(x - 7, top + 6, 1, 4, "#2b1c12"); gg.rect(x + 9, top + 8, 1, 4, "#2b1c12");
      } });
    }
  },
  harbor(g, { cx, feet, k, big }, look) {
    switch (look) {
      case 3: case 4: return leafTree(g, { cx, feet, crown: 14 * k, rx: 12 * k, ry: 10 * k, leaves: ramp(look === 3 ? "#5f9a5a" : "#7a9f4f"), trunk: ramp("#a89a84"), trunkW: big ? 6 : 4, seed: look * 3 });
      case 5: return umbrella(g, { cx, feet, top: 5 * k, reach: 14 * k, leaves: ramp("#4a8058"), trunk: ramp("#8f6a50"), trunkW: big ? 6 : 4, lean: 1 });
      case 6: return palmTree(g, { cx: cx - (big ? 1 : 0), feet, top: Math.round(9 * k), lean: 5 * k, reach: 12 * k, leaves: ramp("#5f9a62"), dates: false });
      case 7: bareTree(g, { cx, feet, top: big ? 10 : 5, bark: ramp("#b8b0a4") }); return g.part((l) => { l.rect(cx - 8, big ? 21 : 16, 4, 1, "#ff9a1a"); ball(l, cx - 6, big ? 24 : 19, 2.4, 2.4, ramp("#ff9a1a")); });
      case 8: return leafTree(g, { cx, feet, crown: 13 * k, rx: 11 * k, ry: 11 * k, leaves: ramp("#d08aa8"), trunk: ramp("#a89a84"), trunkW: big ? 6 : 4, seed: 7 }); // tamarisk in flower
      default: { // a shore pine: the wind has pushed its flat crown to one side
        const leaves = ramp(["#3f7a5a", "#4a8560", "#38705c"][look]);
        const push = [1, 1.25, 0.7][look];
        groundShadow(g, cx, feet - 2, 9 * k, 3);
        g.part((l) => {
          for (let y = Math.round(12 * k); y < feet - 1; y += 1) {
            const t = (y - 12 * k) / (feet - 12 * k);
            const x = Math.round(cx + 5 * k * push * (1 - t) ** 1.7 - 2 * k + (1 - t) * 2);
            l.rect(x, y, big ? 5 : 3, 1, "#7a5a44"); l.px(x, y, "#a37c5e"); l.px(x + (big ? 4 : 2), y, "#563c30");
          }
          stroke(l, cx + 1, 18 * k, cx - 7 * k, 13 * k, "#7a5a44", big ? 2 : 1);
        });
        for (const [dx, dy, rx, ry] of [[-6, 13, 6, 3.6], [5, 12, 9, 4.2], [1, 7, 10, 4.6]]) g.part((l) => ball(l, cx + dx * k, dy * k, rx * k, ry * k, leaves, 0.8, look + dy));
        return g;
      }
    }
  },
  orbit(g, { cx, feet, k, big }, look, frame) {
    const accent = look & 1 ? "#f08a3c" : "#3d7bd9";
    const foot = () => { g.part((l) => { l.rect(cx - 2 * k, feet - 7, 4 * k, 5, HULLS[1]); l.rect(cx - 2 * k, feet - 7, 1, 5, HULLS[2]); l.rect(cx - 3 * k, feet - 3, 6 * k, 2, HULLS[1]); l.rect(cx - 3 * k, feet - 3, 6 * k, 1, HULLS[2]); }); };
    if (look === 4 || look === 5) { // algae: a column of green light that makes the air
      const c = look === 4 ? ["#2f8a5a", "#58d08a", "#c0ffd8"] : ["#8a3f78", "#e08fb4", "#ffe0f0"];
      groundShadow(g, cx, feet - 2, 8 * k, 3);
      foot();
      g.part((l) => { for (let y = 5; y < feet - 9; y += 1) for (let x = Math.round(cx - 6 * k); x < Math.round(cx + 6 * k); x += 1) { const d = (x + 0.5 - cx) / (6 * k); l.px(x, y, d < -0.66 ? c[2] : d > 0.62 ? c[0] : hash8(x >> 1, (y + frame * 2) >> 1, 3) > 214 ? c[2] : c[1]); } });
      for (const y of [2, feet - 11]) g.part((l) => { l.rect(cx - 7 * k, y, 14 * k, 4, HULLS[1]); l.rect(cx - 7 * k, y, 14 * k, 1, HULLS[2]); });
      g.rect(cx - 6 * k, 4, 12 * k, 1, accent);
      return halo(g, cx, 18 * k, 14 * k, c[1], 0.12);
    }
    if (look === 6) { // panels turned to the sun like leaves
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      g.part((l) => { tube(l, cx - 1, 8 * k, 3, feet - 8 * k - 1, HULLS); l.rect(cx - 3 * k, feet - 3, 6 * k, 2, HULLS[1]); });
      for (const [x, y, s] of [[-8, 9, 1], [7, 13, -1], [-7, 19, 1], [0, 3, 1]]) g.part((l) => { area(l, [[cx + (x - 6) * k, (y + 2 * s) * k], [cx + (x + 5) * k, (y - 1 * s) * k], [cx + (x + 6) * k, (y + 4 - s) * k], [cx + (x - 5) * k, (y + 5 + s) * k]], (i, j) => ((i % 4 === 0 || j % 4 === 0) ? "#8fe3ff" : "#2f5fb3")); });
      return g;
    }
    // a tree under glass, on a stalk
    const leaves = ramp(["#4fae7a", "#e08fb4", "#58b89a", "#9cc65a", "", "", "", "#8b6fe0", "#f0b45a"][look]);
    const r = big ? 21 : 14;
    const cy = big ? 24 : 16;
    groundShadow(g, cx + 1, feet - 3, r * 0.8, 4);
    foot();
    g.rect(cx - 1, cy, 3, r - 5, "#7a5a44");
    if (look === 7) g.part((l) => { for (const [dx, dy] of [[-7, -5], [7, -4], [-4, -9], [4, -9], [0, -10], [-8, 1], [8, 2]]) { stroke(l, cx, cy + 5 * k, cx + dx * k, cy + dy * k * 0.9, leaves[dx < 0 ? 2 : 0], big ? 2 : 1); ball(l, cx + dx * k, cy + dy * k * 0.9, 1.6 * k, 1.6 * k, ramp("#ffcf4d")); } });
    else g.part((l) => { ball(l, cx, cy - 3 * k, 8 * k, 6.4 * k, leaves, 0.8, look); ball(l, cx - 4 * k, cy + 1 * k, 4.6 * k, 4 * k, leaves, 0.8, look + 2); ball(l, cx + 5 * k, cy + 1 * k, 4.2 * k, 4 * k, leaves, 0.8, look + 4); });
    for (let y = Math.round(cy - r); y < cy + r * 0.82; y += 1) for (let x = Math.round(cx - r); x < cx + r; x += 1) {
      const d = Math.hypot((x + 0.5 - cx) / r, (y + 0.5 - cy) / r);
      if (d > 1) continue;
      if (d > 0.93) g.px(x, y, y < cy && x < cx ? "#ffffff" : "#8fa6bd");
      else g.px(x, y, withAlpha("#bfeaff", 0.2));
    }
    stroke(g, cx - r * 0.62, cy - r * 0.18, cx - r * 0.3, cy - r * 0.62, "#ffffff", big ? 2 : 1);
    g.rect(cx - r * 0.68, cy + 1, 1, 5 * k, "#e8f8ff");
    return g.part((l) => { block(l, cx - r * 0.72, Math.round(cy + r * 0.7), r * 1.44, 5, 2, HULLS); for (let x = Math.round(cx - r * 0.6); x < cx + r * 0.6; x += 6) l.rect(x, Math.round(cy + r * 0.7) + 3, 3, 1, accent); });
  },
  // what grows without a sun: mushrooms as tall as houses, and roots that came down from the trees above
  cave(g, { cx, feet, k, big }, look, frame) {
    const caps = [["#7a2f3a", "#b5485a", "#e88a8a"], ["#2a5f78", "#3f8fa0", "#8fd8d8"], ["#6a4a2a", "#a87a48", "#dcb47a"], ["#4a3a8a", "#7a62c0", "#b8a0f0"], ["#3a6a4a", "#5a9a68", "#a0d8a0"]];
    const glows = ["#ffd8a8", "#a8fff0", "#ffe0a0", "#e0c8ff", "#d0ffc8"];
    if (look < 5) {
      const [w, h, cap, lean] = [[29, 34, 0.42, 0], [22, 37, 0.66, 1], [31, 27, 0.32, -1], [25, 35, 0.5, -2], [27, 31, 0.45, 2]][look];
      groundShadow(g, cx + 1, feet - 2, 11 * k, 3);
      shroom(g, { x: cx, base: feet - 1, w: Math.min(g.w - 1, w * k), h: Math.min(h * k, feet - 2), tones: caps[look], glow: glows[look], sw: big ? 9 : 6, lean: lean * k, flatCap: cap, seed: look + (big ? 20 : 3) });
      if (big) g.part((l) => { ball(l, cx + 7, feet - 20, 4, 2.4, caps[look]); l.rect(cx + 4, feet - 19, 7, 1, glows[look]); });
      return g;
    }
    if (look === 5 || look === 6) { // three together
      const c = look === 5 ? [1, 3, 1] : [0, 2, 2];
      groundShadow(g, cx + 1, feet - 2, 9 * k, 3);
      for (const [i, [dx, h, w, lean]] of [[-2, 32, 13, -5], [2, 25, 12, 6], [0, 15, 9, -1]].entries()) shroom(g, { x: cx + dx, base: feet - 1, w: w * k, h: h * k, tones: caps[c[i]], glow: glows[c[i]], lean: lean * k, sw: big ? 4 : 3, seed: i + look });
      return g;
    }
    if (look === 7 || look === 8) { // pale roots, with buds that light up in turn
      const c = look === 7 ? ["#8a7a6a", "#d8c8b0", "#fff4e0"] : ["#6a5a7a", "#b0a0c8", "#e8dcf8"];
      const bud = look === 7 ? HUES.amber : HUES.teal;
      groundShadow(g, cx, feet - 2, 8 * k, 3);
      const tips = [];
      g.part((l) => { l.rect(cx - 2 - 2 * k, feet - 4, 3 + 4 * k, 3, c[1]); l.rect(cx - 2 - 2 * k, feet - 4, 1, 3, c[2]); forked(l, cx, feet - 2, -Math.PI / 2 + (look === 7 ? 0.08 : -0.1), 12 * k, big ? 4 : 3, c, { thick: big ? 6 : 4, spread: look === 7 ? 0.6 : 0.8, seed: look * 3, shrink: 0.72, tip: (_, x, y) => tips.push([x, y]) }); });
      tips.forEach(([x, y], i) => { const on = (i + frame) % 3 === 0; g.part((l) => ball(l, x, y + 1, on ? 2 : 1.6, on ? 2.2 : 1.8, bud)); if (on) halo(g, x, y + 1, 5, bud[1], 0.3); });
      return g;
    }
    if (look === 9) { // a tree that turned to crystal
      const c = HUES.violet;
      groundShadow(g, cx, feet - 2, 8 * k, 3);
      g.part((l) => tube(l, cx - 2 * k, 18 * k, 4 * k, feet - 18 * k - 1, CAVE.slice(1, 4)));
      for (const [dx, y, w, h, lean] of [[-6, 24, 5, 13, -6], [6, 24, 5, 14, 6], [-3, 21, 6, 18, -3], [4, 21, 6, 16, 3], [0, 22, 7, 21, 0]]) g.part((l) => shard(l, cx + dx * k, y * k, w * k, h * k, lean * k, c));
      return halo(g, cx, 14 * k, 14 * k, c[1], 0.12);
    }
    // stone that grew from both ends, moss all the way up
    groundShadow(g, cx, feet - 2, 7 * k, 3);
    g.part((l) => { for (let y = 1; y < feet - 1; y += 1) { const t = (y - 1) / (feet - 2); const half = (1.6 + Math.abs(t - 0.52) ** 1.5 * 7.5) * k + (Math.sin(y * 0.8) > 0.6 ? 0.6 : 0); for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) { const d = (x + 0.5 - cx) / half; l.px(x, y, hash8(x >> 1, y >> 1, 5) > 200 && t > 0.4 ? "#2f7a68" : d < -0.35 ? CAVE[4] : d > 0.4 ? CAVE[1] : y % 5 ? CAVE[3] : CAVE[2]); } } });
    for (const [x, y] of [[-2, 0.72], [1, 0.84], [-1, 0.6], [2, 0.94]]) g.px(Math.round(cx + x * k), Math.round(feet * y), "#8affea");
    return g;
  },
  // coral, glass, and things that never quite come down
  rift(g, { cx, feet, k, big }, look, frame) {
    const bob = [0, 1, 2, 1][frame];
    const coral = [["#a83a78", "#ff7ac0", "#ffd0ea"], ["#1f8f88", "#3fd6c8", "#c0fff4"], ["#b5782a", "#ffcf4d", "#fff4c0"]];
    groundShadow(g, cx, feet - 2, 8 * k, 3);
    if (look < 3) { const c = coral[look]; return g.part((l) => { l.rect(cx - 2 - 2 * k, feet - 4, 3 + 4 * k, 3, c[1]); l.rect(cx - 2 - 2 * k, feet - 4, 1, 3, c[2]); forked(l, cx, feet - 2, -Math.PI / 2, 10 * k, big ? 5 : 4, c, { thick: big ? 6 : 4, spread: [0.5, 0.78, 0.62][look], seed: 3 + look * 5, shrink: 0.76, tip: (ll, x, y) => ball(ll, x, y, 1.5 * k, 1.5 * k, [c[1], c[2], "#ffffff"]) }); }); }
    if (look === 3 || look === 4) { // its leaves have come loose and don't mind
      const c = look === 3 ? coral[0] : HUES.teal;
      g.part((l) => { l.rect(cx - 2 - 2 * k, feet - 4, 3 + 4 * k, 3, PALE[1]); forked(l, cx, feet - 2, -Math.PI / 2, 9 * k, 2, PALE, { thick: big ? 5 : 3, spread: 0.55, seed: 4, shrink: 0.7 }); });
      for (const [i, [x, y, r]] of [[-8, 17, 3.4], [8, 15, 3.8], [0, 11, 6.4], [-6, 7, 4], [7, 6, 3], [1, 2.6, 2.4]].entries()) g.part((l) => ball(l, cx + x * k, y * k + ((bob + i) % 3) - 0.5, r * k, r * k * 0.92, i % 3 === 1 ? HUES.sun : c));
      return g;
    }
    if (look === 5) { // glass: the light goes through and comes out in colours
      g.part((l) => { tube(l, cx - (big ? 2 : 1), 20 * k, big ? 5 : 3, feet - 20 * k - 1, PALE); l.rect(cx - 3 * k, feet - 4, 6 * k, 3, "#d8ccf4"); });
      const cone = [[cx, 1], [cx + 12 * k, 25 * k], [cx - 12 * k, 25 * k]];
      g.part((l) => area(l, cone, (x, y) => (x < cx - (y - 1) * 0.12 ? "#e8fbff" : (y + (x >> 1)) % 9 === 0 ? "#ffffff" : x > cx + (y - 1) * 0.3 ? "#6fb8d8" : "#a8e4f0")), { outline: "#4a3a8a" });
      for (const [i, c] of ["#ff7ac0", "#ffcf4d", "#6ff0dc", "#9d7bff"].entries()) stroke(g, cx + 2, (10 + i * 3) * k, cx + 11 * k, (17 + i * 2.4) * k, withAlpha(c, 0.8), 1);
      return g;
    }
    if (look === 6) { // it curls up when nobody looks
      const c = HUES.teal;
      const [ox, oy] = [cx - 1 * k, 12 * k];
      g.part((l) => {
        for (let i = 0; i <= 40; i += 1) { const t = i / 40; ball(l, cx + (ox + 9 * k - cx) * t * t, feet - 3 - (feet - 3 - oy) * t, (2.8 - t * 0.7) * k, (2.8 - t * 0.7) * k, c); }
        for (let i = 0; i <= 80; i += 1) { const t = i / 80; const a = -t * Math.PI * 3.1; const r = 9 * k * (1 - t * 0.86); ball(l, ox + Math.cos(a) * r, oy + Math.sin(a) * r * 0.95, (2.1 - t * 0.9) * k, (2.1 - t * 0.9) * k, c); }
      });
      for (let i = 1; i < 9; i += 1) { const t = i / 9; const a = -t * Math.PI * 2.6; const r = 9 * k * (1 - t * 0.72); g.px(Math.round(ox + Math.cos(a) * r), Math.round(oy + Math.sin(a) * r * 0.95), "#ffcf4d"); }
      return g;
    }
    if (look === 7) { // the wrong way up, roots in the sky
      g.part((l) => { forked(l, cx, 20 * k, -Math.PI / 2, 8 * k, big ? 4 : 3, ["#4a3a6a", "#8a78b0", "#c8b8e8"], { thick: big ? 5 : 3, spread: 0.7, seed: 8, shrink: 0.74 }); tube(l, cx - 2 * k, 18 * k, 4 * k, feet - 24 * k, ["#4a3a6a", "#8a78b0", "#c8b8e8"]); });
      g.part((l) => { ball(l, cx, feet - 9 * k, 9 * k, 5 * k, coral[0], 0.8, 4); });
      return g.part((l) => { l.rect(cx - 2 * k, feet - 5 * k, 4 * k, 5 * k - 1, "#8a78b0"); l.rect(cx - 2 * k, feet - 5 * k, 1, 5 * k - 1, "#c8b8e8"); });
    }
    if (look === 8) { // a jelly on a string
      for (let y = Math.round(18 * k); y < feet - 4; y += 1) g.rect(Math.round(cx + Math.sin(y * 0.4 + frame * 1.6) * 1.6), y, 1, 1, "#ffcf4d");
      g.part((l) => { l.rect(cx - 3 * k, feet - 5, 6 * k, 4, PALE[1]); l.rect(cx - 3 * k, feet - 5, 6 * k, 1, PALE[2]); });
      for (const dx of [-8, -4, 4, 8]) for (let y = 0; y < 13 * k; y += 1) g.px(Math.round(cx + dx * k + Math.sin(y * 0.5 + frame * 1.6 + dx) * 1.4), Math.round(13 * k + y - bob), withAlpha("#ffb0dc", 0.95 - y / (16 * k)));
      g.part((l) => { for (let y = 0; y < 13 * k; y += 1) { const t = 1 - y / (13 * k); const w = 12 * k * Math.sqrt(1 - t * t); for (let x = Math.round(cx - w); x < Math.round(cx + w); x += 1) l.px(x, Math.round(2 + y - bob * 0.6), x < cx - w * 0.4 ? "#ffd0ea" : x > cx + w * 0.5 ? "#a83a78" : hash8(x >> 1, y >> 1, 3) > 226 ? "#ffffff" : "#ff7ac0"); } });
      return halo(g, cx, 9 * k, 14 * k, "#ff9ad0", 0.12);
    }
    // cubes, stacked by somebody who was in a hurry
    for (const [i, [x, y, w]] of [[-3, 31, 6], [-6, 24, 9], [-3, 17, 8], [-7, 9, 10], [2, 6, 7]].entries()) g.part((l) => block(l, cx + x * k, y * k + (i > 2 ? bob * 0.5 : 0), w * k, Math.min(7 * k, feet - 1 - y * k), 2 * k, [HUES.violet, HUES.rose, HUES.teal, HUES.sun, HUES.rose][i]));
    return g;
  },
};
const LOOKS = { meadow: 12, sand: 11, snow: 11, neon: 9, rust: 8, harbor: 9, orbit: 9, cave: 11, rift: 10 };
const MOVES = { neon: (look) => (look === 7 ? 1 : 3), orbit: (look) => (look === 4 || look === 5 ? 3 : 1), cave: (look) => (look === 7 || look === 8 ? 3 : 1), rift: (look, big) => (look === 3 || look === 4 || (look === 9 && big) ? [0, 1, 2, 1] : look === 9 ? [0, 0, 2, 0] : look === 8 ? 4 : 1) };
const moves = (big) => (place, look) => MOVES[place]?.(look, big) ?? 1;
function treeArt(g, b, look, frame, big) {
  TREES[b.name](g, { cx: g.w / 2, feet: g.h - 1, k: big ? 1.5 : 1, big, h: g.h }, look, frame);
  return g;
}

// ---------------------------------------------------------------- rocks

const STONE = { meadow: "#96938c", sand: "#c59a62", snow: "#8b95a5", neon: "#544b86", rust: "#5e4a3e", harbor: "#7b8788", orbit: "#7e8290", cave: "#665a78", rift: "#8f62c9" };
function rock(g, b, look) {
  groundShadow(g, 8.5, 13, 6.5, 2.4);
  const c = ramp(STONE[b.name]);
  const r = (x, y, rx, ry, seed = look, rough = 0.35) => g.part((l) => ball(l, x, y, rx, ry, c, rough, seed));
  switch (look) {
    case 0: r(8, 8.8, 6, 5); g.rect(8, 6, 1, 3, c[0]); g.px(9, 9, c[0]); break;
    case 1: r(6, 9.5, 4.6, 4.2); r(11, 10.5, 3.6, 3.2, 2); break;
    case 2: g.part((l) => { area(l, [[2, 14], [2, 10], [5, 8], [12, 7], [14, 10], [14, 14]], (x, y) => (y < 10 ? c[2] : x > 11 ? c[0] : c[1])); }); g.rect(4, 11, 5, 1, c[0]); break; // a slab
    case 3: r(4.6, 11.4, 2.8, 2.4, 5); r(12, 11.6, 2.4, 2.2, 6); g.part((l) => { area(l, [[4, 14], [5, 4], [8, 1], [11, 4], [12, 14]], (x, y) => (x < 7 && y < 12 ? c[2] : x > 9 ? c[0] : c[1])); }); g.rect(7, 6, 1, 4, c[0]); break; // upright
    case 4: r(4.6, 11, 3, 2.8, 1); r(11.4, 11, 3.2, 2.8, 2); r(8, 7, 3.4, 3, 3); break; // three, one on two
    case 5: r(8, 9, 6.2, 4.8, 4); stroke(g, 9, 4, 7, 8, OUTLINE); stroke(g, 7, 8, 9, 13, OUTLINE); break; // split by the frost
    case 6: r(8, 9.4, 6.4, 4.4, 7, 0.5); break; // with a coat of whatever grows here
    default: g.part((l) => { for (let i = 0; i < 4; i += 1) l.rect(2 + (i === 3 ? 2 : i & 1), 11 - i * 3, 12 - (i === 3 ? 5 : (i & 1) * 2), 3, i & 1 ? c[1] : mix(c[1], c[2], 0.5)); l.rect(12, 8, 1, 3, c[0]); for (let i = 0; i < 4; i += 1) l.rect(2 + (i === 3 ? 2 : i & 1), 13 - i * 3, 12 - (i === 3 ? 5 : (i & 1) * 2), 1, c[0]); }); // in layers
  }
  const on = (x, y, color) => { const at = g.get(x, y); if (at && at !== OUTLINE && at.length === 7) g.px(x, y, color); };
  const coat = (colors, share, low = 16) => { for (let y = 2; y < low; y += 1) for (let x = 1; x < 15; x += 1) if (hash8(x >> 1, y >> 1, 3 + look) < share) on(x, y, colors[hash8(x, y, 2) % colors.length]); };
  switch (b.name) {
    case "meadow": coat(["#5f8a3f", "#4a7a34", "#7aa64a"], look === 6 ? 150 : 16); for (const [x, y] of [[4, 12], [12, 12]]) on(x, y, b.park[0]); break;
    case "harbor": coat(look === 6 ? ["#e8e4dc", "#c8d0cc", "#4f6a5a"] : ["#5f7a5f", "#4f6a54"], look === 6 ? 70 : 30); break; // barnacles
    case "sand": for (let x = 3; x < 14; x += 1) on(x, 9 + ((x >> 2) & 1), c[0]); if (look === 6) { g.part((l) => { ring(l, 8, 8.4, 3.4, 3.2, "#f0dcb0", 1.3); ball(l, 8, 8.4, 1.2, 1.2, ["#f0dcb0", "#f0dcb0", "#fff4d8"]); }, { outline: c[0] }); } break; // somebody lived in it, long ago
    case "snow": for (let x = 2; x < 15; x += 1) for (let y = 0; y < 11; y += 1) if (g.get(x, y) === OUTLINE && g.get(x, y + 1) && g.get(x, y + 1) !== OUTLINE) { g.rect(x, y + 1, 1, (look === 6 ? 4 : 2) - (hash8(x >> 1, look, 2) & 1), SNOW[2]); break; } break;
    case "neon": { const n = look & 1 ? "#ff5fa2" : "#6ff0dc"; if (look === 6) { coat([n, "#9d7bff"], 40); halo(g, 8, 9, 7, n, 0.2); } else { on(6, 8, n); on(7, 8, n); on(8, 8, n); } if (look < 2) g.rect(12, 3, 1, 5, "#8b919b"); break; }
    case "rust": coat(look === 6 ? ["#ffb54d", "#ff8a2a", "#c96a30"] : ["#c96a30", "#a8501e"], look === 6 ? 60 : 24); if (look === 6) halo(g, 8, 10, 6, "#ff9a1a", 0.16); break;
    case "orbit": on(6, 8, c[0]); on(7, 8, c[0]); on(9, 10, c[0]); if (look === 6 || look === 1) g.part((l) => shard(l, 12, 14, 4, 9, 1, HUES.violet)); break;
    case "cave": if (look === 6) { for (const [x, h, d] of [[5, 8, -1], [9, 10, 1]]) g.part((l) => shard(l, x, 9, 3, h - 2, d, HUES.teal)); halo(g, 8, 5, 7, "#5fe0d0", 0.18); } else if (look === 4) shroom(g, { x: 13, base: 14, w: 5, h: 5, tones: HUES.violet, sw: 1, glow: "#e8d0ff" }); else coat(["#2f7a68", "#5fd3a8"], 22); break;
    default: if (look === 6) { g.part((l) => { ball(l, 8, 9, 3, 2.4, ["#ffffff", "#ffffff", "#ffffff"]); }, { outline: "#3a2266" }); g.rect(8, 8, 2, 2, "#27a89e"); g.px(8, 8, OUTLINE); } else { coat(["#ff8ad8", "#ffcf4d"], 14); if (look === 3) { g.px(3, 3, "#ffffff"); g.px(13, 5, "#ffcf4d"); } }
  }
  return g;
}

export const WOOD_ART = {
  tree: { looks: LOOKS, frames: moves(false), slow: 1.5, draw: (g, b, look, frame) => treeArt(g, b, look, frame, false) },
  bigtree: { looks: LOOKS, frames: moves(true), slow: 1.5, draw: (g, b, look, frame) => treeArt(g, b, look, frame, true) },
  rock: { looks: 8, draw: rock },
};
