// Loxper city: trees, street furniture, landmarks, boats and what's parked, in every environment. Pure painting, no DOM.
//
//   propDrawable(prop, world, t)           a piece of street furniture as a drawable

import { BIOMES, PROPS, SURFACE, TILE } from "./city-kit.js";
import { box, gridSurface, mix, OUTLINE, text, textWidth, withAlpha } from "./world-art.js";
import { DARKWOOD, ICE, IRON, NEIGHBOURS, SNOW, STEEL, WOODEN, ball, blit, block, groundShadow, halo, hash8, picture, poly, ramp, ring, smooth, stroke, tube } from "./pixel-kit.js";

const { ROAD } = SURFACE;
const biomeOf = (world) => BIOMES[world?.biome] ?? BIOMES.meadow;

// ---------------------------------------------------------------- trees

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
  g.part((l) => tube(l, cx - 2, feet - 8, 4, 7, trunk));
  const height = feet - 6 - top;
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
      const w = k > 0.86 ? 5 : 4;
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

const TREE_LOOKS = { meadow: 6, sand: 5, snow: 5, neon: 5, rust: 4, harbor: 5, orbit: 4 };
function treeArt(g, b, look, frame, big) {
  const w = g.w;
  const h = g.h;
  const cx = w / 2;
  const feet = h - 1;
  const k = big ? 1.5 : 1;
  switch (b.name) {
    case "sand":
      if (look === 4) return leafTree(g, { cx, feet, crown: 15 * k, rx: 12 * k, ry: 9 * k, leaves: ramp("#8b9a52"), trunk: ramp("#8a6a48"), trunkW: big ? 6 : 4, seed: 4 });
      return palmTree(g, { cx: cx + (look & 1 ? 2 : -1), feet, top: Math.round((9 + (look & 1) * 3) * k), lean: [-3, 3, -5, 2][look] * k, reach: (13 + (look >> 1)) * k, leaves: ramp(["#5f8f3a", "#6f9a42", "#4f8540", "#7a9a45"][look]), dates: look !== 2 });
    case "snow":
      if (look === 4) return bareTree(g, { cx, feet, top: big ? 8 : 4, bark: ramp("#8f8a92"), snow: true });
      return pineTree(g, { cx, feet, top: big ? 3 : 2 + look, half: (12 - (look & 1) * 2) * k, tiers: big ? 5 : 3 + (look & 1), needles: ramp(["#3f6f52", "#35604f", "#4a7a52", "#2f5a58"][look]), snow: true });
    case "neon": {
      if (look >= 3) {
        leafTree(g, { cx, feet: feet - 5, crown: 15 * k, rx: 11 * k, ry: 10 * k, leaves: ramp(look === 3 ? "#2f6f70" : "#5a3f8a"), trunk: ramp("#3b3460"), trunkW: big ? 6 : 4, seed: look });
        // strings of light in the leaves, a lit planter below
        for (let i = 0; i < (big ? 16 : 9); i += 1) {
          const a = i * 2.4;
          const d = 0.3 + ((i * 29) % 60) / 90;
          g.px(Math.round(cx + Math.cos(a) * 10 * k * d), Math.round(14 * k + Math.sin(a) * 9 * k * d), ["#6ff0dc", "#ff5fa2", "#ffe07a"][(i + frame) % 3]);
        }
        g.part((l) => block(l, cx - 6 * k, feet - 7, 12 * k, 7, 2, ramp("#544b86")));
        g.rect(cx - 5 * k, feet - 3, 10 * k, 1, look === 3 ? "#6ff0dc" : "#ff5fa2");
        return g;
      }
      // a hologram: light in the shape of a tree above its projector
      const color = ["#6ff0dc", "#ff5fa2", "#9d7bff"][look];
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      const rows = Math.round(25 * k);
      for (let y = 0; y < rows; y += 1) {
        const t = y / rows;
        const half = look === 1 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 11 * k : (2 + ((t * 3) % 1) * 5 + t * 6) * k;
        for (let x = Math.round(cx - half); x < Math.round(cx + half); x += 1) {
          const rim = x === Math.round(cx - half) || x === Math.round(cx + half) - 1;
          if ((y + frame) % 3 === 2 && !rim) continue;
          g.px(x, y + 2, withAlpha(color, rim ? 0.9 : (x + y) % 4 === 0 ? 0.7 : 0.34));
        }
      }
      g.rect(cx - 1, rows + 2, 2, feet - rows - 7, withAlpha(color, 0.55));
      g.part((l) => {
        ball(l, cx, feet - 4, 7 * k, 3.4, ramp("#544b86"));
        l.rect(cx - 3, feet - 6, 6, 1, color);
      });
      return g;
    }
    case "rust":
      if (look === 3) return leafTree(g, { cx, feet, crown: 16 * k, rx: 11 * k, ry: 8 * k, leaves: ramp("#7d7a35"), trunk: ramp("#5a3a24"), trunkW: big ? 6 : 4, seed: 6 });
      return bareTree(g, { cx, feet, top: big ? 10 : 5, bark: ramp(["#5a4234", "#4a3a34", "#6a4a34"][look]), scrap: (gg, x, top) => {
        // somebody hung what was lying around in its branches
        gg.part((l) => ring(l, x - 7, top + 13, 3.6, 3.6, look === 1 ? "#aab1ba" : "#c96a30", 1.6));
        gg.part((l) => {
          l.rect(x + 7, top + 12, 5, 6, look === 2 ? "#ffcf4d" : "#8b919b");
          l.rect(x + 7, top + 12, 5, 1, "#dfe4ea");
          l.rect(x + 8, top + 14, 2, 1, "#3a3f47");
        });
        gg.rect(x - 7, top + 6, 1, 4, "#2b1c12");
        gg.rect(x + 9, top + 8, 1, 4, "#2b1c12");
      } });
    case "harbor": {
      if (look >= 3) return leafTree(g, { cx, feet, crown: 14 * k, rx: 12 * k, ry: 10 * k, leaves: ramp(look === 3 ? "#5f9a5a" : "#7a9f4f"), trunk: ramp("#a89a84"), trunkW: big ? 6 : 4, seed: look * 3 });
      // a shore pine: the wind has pushed its flat crown to one side
      const leaves = ramp(["#3f7a5a", "#4a8560", "#38705c"][look]);
      groundShadow(g, cx, feet - 2, 9 * k, 3);
      g.part((l) => {
        for (let y = Math.round(12 * k); y < feet - 1; y += 1) {
          const t = (y - 12 * k) / (feet - 12 * k);
          const x = Math.round(cx + 5 * k * (1 - t) ** 1.7 - 2 * k + (1 - t) * 2);
          l.rect(x, y, big ? 5 : 3, 1, "#7a5a44");
          l.px(x, y, "#a37c5e");
          l.px(x + (big ? 4 : 2), y, "#563c30");
        }
        stroke(l, cx + 1, 18 * k, cx - 7 * k, 13 * k, "#7a5a44", big ? 2 : 1);
      });
      for (const [dx, dy, rx, ry] of [[-6, 13, 6, 3.6], [5, 12, 9, 4.2], [1, 7, 10, 4.6]]) g.part((l) => ball(l, cx + dx * k, dy * k, rx * k, ry * k, leaves, 0.8, look + dy));
      return g;
    }
    case "orbit": {
      // a tree under glass
      const leaves = ramp(["#4fae7a", "#e08fb4", "#58b89a", "#9cc65a"][look]);
      const r = big ? 21 : 14;
      const cy = big ? 28 : 18;
      groundShadow(g, cx + 1, feet - 3, r * 0.95, 4);
      g.rect(cx - 1, cy, 3, feet - 8 - cy, "#7a5a44");
      g.part((l) => {
        ball(l, cx, cy - 2 * k, 8 * k, 7 * k, leaves, 0.8, look);
        ball(l, cx - 4 * k, cy + 2 * k, 4.6 * k, 4 * k, leaves, 0.8, look + 2);
        ball(l, cx + 5 * k, cy + 2 * k, 4.2 * k, 4 * k, leaves, 0.8, look + 4);
      });
      for (let y = Math.round(cy - r); y < feet - 5; y += 1)
        for (let x = Math.round(cx - r); x < cx + r; x += 1) {
          const dy = Math.min(0, (y + 0.5 - cy) / r);
          const d = Math.hypot((x + 0.5 - cx) / r, dy);
          if (d > 1) continue;
          if (d > 0.93) g.px(x, y, y < cy && x < cx ? "#ffffff" : "#8fa6bd");
          else g.px(x, y, withAlpha("#bfeaff", 0.2));
        }
      stroke(g, cx - r * 0.62, cy - r * 0.18, cx - r * 0.3, cy - r * 0.62, "#ffffff", big ? 2 : 1);
      g.rect(cx - r * 0.68, cy + 1, 1, 5 * k, "#e8f8ff");
      g.part((l) => {
        block(l, cx - r, feet - 8, r * 2, 8, 3, ["#8f95a6", "#c9cdd8", "#ffffff"]);
        for (let x = cx - r + 3; x < cx + r - 3; x += 6) l.rect(x, feet - 3, 3, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
      });
      return g;
    }
    default: {
      // meadow
      if (look === 5) {
        // a poplar
        groundShadow(g, cx, feet - 2, 6 * k, 3);
        g.part((l) => tube(l, cx - 2, feet - 9, 4, 8, DARKWOOD));
        return g.part((l) => {
          ball(l, cx, h * 0.42, 6.4 * k, h * 0.4, ramp("#5a9a3c"), 0.9, 3);
          ball(l, cx - 1, h * 0.3, 4 * k, h * 0.25, ["#5a9a3c", "#5a9a3c", "#93c45c"], 0.8, 5);
        });
      }
      const leaves = [ramp("#4a8f38"), ramp("#5fa03c"), ramp("#3f8044"), ramp("#d08a34"), ramp("#7cb04a")][look];
      return leafTree(g, { cx, feet, crown: (look === 4 ? 14 : 15) * k, rx: (look === 2 ? 12 : 13) * k, ry: (look === 4 ? 12 : 11.5) * k, leaves, trunk: look === 4 ? ramp("#d9d4cc") : DARKWOOD, trunkW: big ? 7 : 4, seed: look * 5 + 1, fruit: look === 1 ? "#e2443f" : null, birch: look === 4 });
    }
  }
}

// ---------------------------------------------------------------- street furniture

const FLOWER_SETS = [["#e2443f", "#ffcf4d"], ["#f6e6c8", "#ffcf4d"], ["#b98be0", "#fff1a8"], ["#ff9a1a", "#7a3a1a"]];

// Flowers scattered over a green (or other) bed.
function flowerBed(l, x, y, w, h, leaves, set, seed, tall = 2) {
  for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) if (hash8(x + i, y + j, seed) > 70) l.px(x + i, y + j, leaves[hash8(i, j, seed) % 3]);
  for (let i = 1; i < w - 1; i += 3) {
    const j = y - tall + 1 + (hash8(i, 2, seed) % (h + 1));
    const color = set[hash8(i, 4, seed) % 5 === 4 ? 1 : 0];
    l.px(x + i, j + 1, leaves[0]);
    l.px(x + i, j, color);
    l.px(x + i - 1, j, color);
    l.px(x + i, j - 1, mix(color, "#ffffff", 0.35));
    l.px(x + i + 1, j, mix(color, "#1c1236", 0.15));
  }
}

const SMALL = {
  bush(g, b, look) {
    groundShadow(g, 8, 13, 6.5, 2.4);
    switch (b.name) {
      case "sand": // an agave
        return g.part((l) => {
          const c = ramp(look & 1 ? "#6f9a6a" : "#7f9a4a");
          for (const [ex, ey] of [[2, 6], [14, 6], [4, 3], [12, 3], [8, 2], [1, 10], [15, 10]]) stroke(l, 8, 12, ex, ey, c[ex < 8 ? 2 : ex === 8 ? 1 : 0], 2);
          ball(l, 8, 11.5, 3, 2.4, c);
        });
      case "neon":
        g.part((l) => {
          const c = look & 1 ? "#ff5fa2" : "#6ff0dc";
          for (const [x, top] of [[4, 6], [7, 3], [10, 5], [12, 8]]) {
            l.rect(x, top, 2, 13 - top, mix(c, "#1f1a3a", 0.62));
            l.rect(x, top, 1, 3, c);
            l.px(x, top, "#ffffff");
          }
        });
        return halo(g, 8, 6, 7, look & 1 ? "#ff5fa2" : "#6ff0dc", 0.2);
      case "rust": // brambles grown through wire
        return g.part((l) => {
          ball(l, 8, 9.5, 6, 4.4, ramp(look & 1 ? "#6a5a2a" : "#7a5230"), 1.3, look + 2);
          ring(l, 8, 8, 6, 4, "#8b919b", 1);
          ring(l, 9, 10, 4, 3, "#6b7079", 1);
        });
      case "orbit":
        g.part((l) => ball(l, 8, 9, 4, 3.6, ramp(["#4fae7a", "#8b6fe0", "#e08fb4"][look % 3]), 0.8, look));
        for (let y = 3; y < 12; y += 1) for (let x = 2; x < 14; x += 1) if (Math.hypot(x + 0.5 - 8, Math.min(0, y - 8)) < 6) g.px(x, y, withAlpha("#bfeaff", 0.25));
        ring(g, 8, 8.5, 6, 6, withAlpha("#e8f8ff", 0.8), 1);
        return g.part((l) => block(l, 2, 11, 12, 4, 1, ["#8f95a6", "#c9cdd8", "#ffffff"]));
      default: {
        const leaves = b.name === "snow" ? ramp("#4a6f55") : b.name === "harbor" ? ramp(look & 1 ? "#6f9a62" : "#8a9a58") : ramp(["#4a8f38", "#5fa03c", "#3f8044"][look % 3]);
        g.part((l) => {
          ball(l, 5.5, 9.5, 4.5, 4, leaves, 0.8, look);
          ball(l, 10.5, 9.5, 4.5, 4, leaves, 0.8, look + 3);
          ball(l, 8, 7, 5, 4.4, leaves, 0.8, look + 5);
        });
        if (b.name === "snow") {
          for (const [x, y, w] of [[5, 3, 6], [3, 5, 5], [10, 6, 4]]) g.rect(x, y, w, 2, SNOW[2]);
          g.rect(4, 7, 3, 1, SNOW[0]);
        }
        if (look % 3 === 1 || b.name === "snow") for (const [x, y] of [[4, 10], [8, 8], [11, 10], [7, 11]]) g.rect(x, y, look === 1 ? 2 : 1, 1, b.name === "snow" ? "#c0392f" : FLOWER_SETS[look % 4][0]);
        return g;
      }
    }
  },
  rock(g, b, look) {
    groundShadow(g, 8.5, 13, 6.5, 2.4);
    const stone = ramp({ meadow: "#96938c", sand: "#c59a62", snow: "#8b95a5", neon: "#544b86", rust: "#5e4a3e", harbor: "#7b8788", orbit: "#7e8290" }[b.name]);
    g.part((l) => {
      if (look % 2) {
        ball(l, 6, 9.5, 4.6, 4.2, stone, 0.35, look);
        ball(l, 11, 10.5, 3.6, 3.2, stone, 0.35, look + 1);
      } else {
        ball(l, 8, 8.6, 6, 5, stone, 0.3, look);
        l.rect(8, 6, 1, 3, stone[0]);
        l.px(9, 9, stone[0]);
      }
    });
    if (b.name === "sand") for (let x = 3; x < 13; x += 1) if (g.get(x, 9) && g.get(x, 9) !== OUTLINE) g.px(x, 9, stone[0]);
    if (b.name === "snow") for (let x = 3; x < 12; x += 1) for (let y = 2; y < 8; y += 1) if (g.get(x, y) === OUTLINE && g.get(x, y + 1) !== OUTLINE) {
      g.rect(x, y + 1, 1, 2, SNOW[2]);
      break;
    }
    if (b.name === "meadow" || b.name === "harbor") for (const [x, y] of [[4, 11], [5, 10], [11, 11], [12, 10]]) if (g.get(x, y) !== OUTLINE) g.px(x, y, b.park[0]);
    if (b.name === "neon") { g.rect(6, 7, 3, 1, look & 1 ? "#ff5fa2" : "#6ff0dc"); g.rect(12, 3, 1, 5, "#8b919b"); }
    if (b.name === "rust") for (const [x, y] of [[6, 8], [7, 9], [9, 10]]) g.px(x, y, look & 1 ? "#ffb54d" : "#c96a30");
    if (b.name === "orbit") { g.rect(6, 7, 2, 1, stone[0]); if (look % 2) g.part((l) => poly(l, [[10, 8], [12, 2], [14, 8]], "#8b6fe0")); }
    return g;
  },
  flowers(g, b, look) {
    const set = FLOWER_SETS[look % 4];
    switch (b.name) {
      case "sand":
        return g.part((l) => {
          const c = ramp("#5f9a52");
          for (const [x, y, r] of [[5, 10, 3], [11, 11, 2.6]]) {
            ball(l, x, y, r, r + 0.8, c);
            l.px(x, y, c[0]);
            l.px(x - 1, y - 3, set[0]);
            l.px(x, y - 4, set[0]);
            l.px(x + 1, y - 3, set[0]);
          }
        });
      case "snow":
        for (const [x, y] of [[3, 9], [7, 6], [11, 10], [8, 12], [13, 6]]) {
          g.rect(x, y, 1, 3, "#5f8a5a");
          g.rect(x - 1, y - 2, 3, 2, ["#ffffff", "#9a7be0", "#6f9fe8", "#e8c24a"][look % 4]);
          g.px(x, y - 1, look % 4 ? "#ffe07a" : "#cfdbe8");
        }
        return g;
      case "neon":
        for (const [x, y, k] of [[3, 8, 0], [7, 5, 1], [11, 9, 0], [13, 4, 1]]) {
          const c = [["#ff5fa2", "#6ff0dc"], ["#9d7bff", "#ffe07a"], ["#6ff0dc", "#9d7bff"], ["#ffe07a", "#ff5fa2"]][look % 4][k];
          g.rect(x, y, 1, 6, "#2a8f88");
          for (const [dx, dy] of NEIGHBOURS) g.px(x + dx, y - 1 + dy, c);
          g.px(x, y - 1, "#ffffff");
          halo(g, x + 0.5, y - 0.5, 3.4, c, 0.24);
        }
        return g;
      case "rust": // flowers in an old tyre
        groundShadow(g, 8, 12, 7, 3);
        g.part((l) => {
          ball(l, 8, 10, 6.4, 4.4, ["#1f1c24", "#34303a", "#565260"]);
          ball(l, 8, 9, 3.8, 2.2, ["#3b2413", "#4a2e1a", "#5a3a24"]);
        });
        flowerBed(g, 5, 7, 7, 2, ramp("#7a8a3a"), set, look + 3, 3);
        return g;
      case "orbit":
        for (const [x, y] of [[4, 6], [8, 4], [12, 7]]) {
          g.part((l) => l.rect(x - 1, y + 4, 3, 5, "#d4d8e2"));
          g.rect(x, y + 1, 1, 3, "#4fae7a");
          g.rect(x - 1, y - 1, 3, 2, set[0]);
          g.px(x, y - 1, set[1]);
          g.rect(x - 1, y + 7, 3, 1, "#3d7bd9");
        }
        return g;
      default:
        flowerBed(g, 2, 6, 12, 7, ramp(b.name === "harbor" ? "#7a9a5a" : "#4a8f38"), b.name === "harbor" ? [["#8f7be0", "#c9bdf5"], ["#f2f7f8", "#ffcf4d"], ["#e08fb4", "#fff1a8"], ["#e2604d", "#ffcf4d"]][look % 4] : set, look + 11, 3);
        return g;
    }
  },
  lamp(g, b, look) {
    groundShadow(g, 8, 29.5, 4, 1.8);
    const glow = b.glow;
    const post = { meadow: IRON, sand: WOODEN, snow: ramp("#3f4a5a"), neon: ramp("#4a4478"), rust: ramp("#6b4a34"), harbor: ramp("#5f6a74"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    switch (b.name) {
      case "sand":
        g.part((l) => {
          tube(l, 5, 4, 3, 26, post);
          l.rect(4, 28, 5, 3, post[1]);
          l.rect(5, 4, 8, 2, post[1]);
        });
        g.part((l) => {
          l.rect(11, 7, 1, 2, "#b08a3a");
          l.rect(10, 9, 3, 1, "#e8c24a");
          l.rect(9, 10, 5, 5, glow);
          l.rect(9, 10, 1, 5, look & 1 ? "#c8663a" : "#3d8fa0");
          l.rect(13, 10, 1, 5, look & 1 ? "#a34f2a" : "#2d6f7e");
          l.rect(10, 15, 3, 1, "#b08a3a");
        });
        return halo(g, 11.5, 12, 6, glow, 0.2);
      case "neon": {
        const c = look & 1 ? "#ff5fa2" : "#6ff0dc";
        g.part((l) => {
          tube(l, 6, 5, 3, 25, post);
          l.rect(5, 27, 5, 4, post[1]);
          l.rect(5, 2, 9, 3, post[1]);
          l.rect(6, 4, 8, 1, c);
        });
        for (let y = 7; y < 26; y += 1) g.px(6, y, withAlpha(c, 0.8));
        for (let y = 5; y < 15; y += 1) g.rect(12 - Math.min(3, (y - 5) >> 1), y, Math.min(5, 2 + ((y - 5) >> 1)), 1, withAlpha(c, 0.24 - (y - 5) * 0.02));
        return g;
      }
      case "rust":
        g.part((l) => {
          tube(l, 6, 6, 3, 24, post);
          l.rect(5, 12, 5, 2, post[2]);
          l.rect(5, 22, 5, 2, post[2]);
          l.rect(4, 28, 7, 3, post[0]);
          l.rect(6, 4, 6, 2, post[1]);
        });
        g.part((l) => {
          l.rect(9, 6, 5, 2, "#6b7079");
          l.rect(10, 8, 3, 4, "#ffcf4d");
          l.px(11, 8, "#fff6dc");
        });
        return halo(g, 11.5, 10, 6, "#ffb54d", 0.26);
      case "harbor":
        g.part((l) => {
          tube(l, 6, 4, 3, 26, post);
          l.rect(5, 26, 5, 5, look & 1 ? "#ffcf4d" : "#c8402e");
          l.rect(5, 28, 5, 1, "#f2f7f8");
          l.rect(6, 2, 7, 2, post[2]);
          l.rect(10, 4, 5, 2, post[1]);
        });
        g.rect(11, 6, 3, 1, "#fff1a8");
        return halo(g, 12.5, 7, 4, glow, 0.2);
      case "orbit":
        g.part((l) => {
          tube(l, 7, 9, 2, 21, post);
          l.rect(4, 28, 8, 3, post[1]);
        });
        g.part((l) => ring(l, 8, 6, 5, 5, look & 1 ? "#ffd9b0" : "#c8f4ff", 1.8));
        g.rect(6, 29, 4, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
        return halo(g, 8, 6, 7, look & 1 ? "#ffc890" : "#8fe3ff", 0.24);
      default: {
        // a lantern on an iron post
        g.part((l) => {
          tube(l, 7, 11, 2, 19, post);
          l.rect(5, 28, 6, 3, post[1]);
          l.rect(6, 26, 4, 2, post[2]);
          l.rect(5, 15, 6, 1, post[1]);
        });
        g.part((l) => {
          l.rect(5, 4, 6, 7, glow);
          l.rect(5, 4, 1, 7, post[1]);
          l.rect(10, 4, 1, 7, post[0]);
          l.rect(7, 5, 2, 3, "#ffffff");
          l.rect(4, 3, 8, 1, post[1]);
          l.rect(6, 1, 4, 2, post[2]);
          l.rect(5, 11, 6, 1, post[1]);
        });
        if (b.name === "snow") {
          g.rect(4, 2, 8, 1, SNOW[2]);
          g.rect(5, 1, 6, 1, SNOW[2]);
          g.rect(5, 14, 6, 1, SNOW[1]);
        } else if (look & 1) {
          g.part((l) => ball(l, 12.5, 17.5, 2.6, 2.4, ramp("#4a8f38"), 0.8, 2));
          for (const [x, y] of [[11, 16], [13, 18], [13, 16]]) g.px(x, y, "#e2443f");
        }
        return halo(g, 8, 7, 6.5, glow, 0.16);
      }
    }
  },
  bench(g, b, look) {
    groundShadow(g, 12, 13.5, 11, 2.4);
    const wood = ramp({ meadow: ["#a8703a", "#6f8f4a"][look % 2], sand: "#d8bc88", snow: "#8a5a34", neon: "#544b86", rust: "#8a5a34", harbor: ["#3f6fb3", "#d5dde0"][look % 2], orbit: "#dfe2ea" }[b.name]);
    const legs = b.name === "orbit" ? "#8f95a6" : b.name === "sand" ? "#b08f5a" : "#3a3f47";
    g.part((l) => {
      if (b.name === "sand") {
        block(l, 2, 5, 20, 9, 4, wood);
        // a rug to sit on
        l.rect(6, 5, 12, 6, look & 1 ? "#3d8fa0" : "#b5482f");
        for (let x = 7; x < 17; x += 3) l.rect(x, 6, 1, 4, "#f1d28a");
        l.rect(6, 11, 12, 1, "#f1d28a");
        return;
      }
      if (b.name === "snow") {
        ball(l, 5, 11, 3, 3, DARKWOOD);
        ball(l, 19, 11, 3, 3, DARKWOOD);
        block(l, 1, 5, 22, 6, 3, wood);
        l.rect(1, 4, 14, 2, SNOW[2]);
        l.rect(17, 4, 5, 1, SNOW[2]);
        return;
      }
      l.rect(3, 9, 2, 6, legs);
      l.rect(19, 9, 2, 6, legs);
      if (b.name === "orbit") {
        ball(l, 12, 8, 11, 5, wood);
        l.rect(3, 9, 18, 2, "#aab0be");
        return;
      }
      // back, then seat
      l.rect(1, 2, 22, 2, wood[2]);
      l.rect(1, 5, 22, 2, wood[1]);
      l.rect(1, 8, 22, 3, wood[1]);
      l.rect(1, 8, 22, 1, wood[2]);
      l.rect(1, 11, 22, 1, wood[0]);
    });
    if (b.name === "neon") g.rect(2, 10, 20, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "rust") for (const x of [3, 11, 19]) g.rect(x, 3, 1, 1, "#ffcf4d");
    if (b.name === "orbit") g.rect(5, 6, 14, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
    return g;
  },
  bin(g, b, look, frame) {
    groundShadow(g, 8, 13.5, 5.5, 2);
    if (b.name === "rust") {
      // a drum people warm their hands at
      g.part((l) => {
        tube(l, 4, 6, 8, 9, ramp("#7d4629"));
        l.rect(4, 8, 8, 1, "#5a3018");
        l.rect(5, 11, 2, 2, "#ffb54d");
        l.rect(9, 10, 1, 2, "#ff9a1a");
      });
      const tips = [[1, 4, 2], [3, 1, 3], [2, 3, 1], [4, 2, 2]][frame];
      [5, 7, 9].forEach((x, i) => {
        g.rect(x, 5 - tips[i], 2, tips[i] + 1, "#ff9a1a");
        g.rect(x, 6 - Math.ceil(tips[i] / 2), 1, Math.ceil(tips[i] / 2), "#ffe07a");
      });
      return halo(g, 8, 5, 7, "#ff9a1a", 0.16);
    }
    const color = { meadow: "#8a5a30", sand: "#c07a4a", snow: ["#3f6f52", "#3d6aa8"][look % 2], neon: "#4a4478", harbor: ["#2f5fb3", "#3f8a5a"][look % 2], orbit: "#d4d8e2" }[b.name];
    g.part((l) => {
      if (b.name === "sand") {
        ball(l, 8, 9.5, 5, 5.2, ramp(color));
        l.rect(6, 3, 4, 2, mix(color, "#ffffff", 0.2));
        l.rect(5, 8, 7, 1, look & 1 ? "#f1d28a" : "#7a3f22");
        return;
      }
      tube(l, 4, 5, 8, 10, ramp(color));
      if (b.name === "meadow") for (let y = 7; y < 15; y += 3) l.rect(4, y, 8, 1, "#5f3f28");
      l.rect(3, 3, 10, 2, mix(color, "#ffffff", 0.22));
    });
    if (b.name === "snow") g.rect(4, 2, 8, 1, SNOW[2]);
    if (b.name === "neon") g.rect(5, 8, 6, 1, look & 1 ? "#ffe07a" : "#6ff0dc");
    if (b.name === "harbor") g.rect(6, 8, 4, 3, "#f2f7f8");
    if (b.name === "orbit") { g.rect(5, 8, 6, 3, "#8a8e9c"); g.rect(5, 13, 7, 1, look & 1 ? "#f08a3c" : "#3d7bd9"); }
    return g;
  },
  crate(g, b, look) {
    groundShadow(g, 8.5, 13.5, 7, 2);
    return oneCrate(g, b, look, 1, 1, 14, 14);
  },
  crates(g, b, look) {
    groundShadow(g, 17, 28.5, 15, 3);
    oneCrate(g, b, look + 1, 1, 14, 15, 16);
    oneCrate(g, b, look, 16, 13, 15, 17);
    oneCrate(g, b, look + 2, 8 - (look % 3) * 2, 1, 15, 15);
    if (b.name === "snow") g.rect(10 - (look % 3) * 2, 1, 11, 2, SNOW[2]);
    return g;
  },
  barrel(g, b, look) {
    groundShadow(g, 8.5, 13.5, 6, 2);
    const color = { meadow: "#9a6436", sand: "#c97f4e", snow: "#7d5230", neon: ["#5a3f8a", "#2a6f78"][look % 2], rust: ["#8f4a1c", "#5f6a74"][look % 2], harbor: ["#2f6fb3", "#c8402e"][look % 2], orbit: "#e2e5ed" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      if (b.name === "sand") {
        // an amphora
        ball(l, 8, 9.5, 4.6, 5.4, c);
        l.rect(6, 2, 4, 3, c[1]);
        l.rect(5, 1, 6, 1, c[2]);
        l.rect(4, 3, 1, 4, c[2]);
        l.rect(11, 3, 1, 4, c[0]);
        l.rect(4, 9, 8, 1, "#3d6f7e");
        return;
      }
      tube(l, 3, 3, 10, 12, c);
      l.rect(4, 2, 8, 2, c[2]);
      if (b.name === "meadow" || b.name === "snow") {
        l.rect(2, 6, 12, 5, c[1]);
        l.rect(2, 6, 2, 5, c[2]);
        l.rect(12, 6, 2, 5, c[0]);
        for (const y of [5, 11]) l.rect(2, y, 12, 1, "#4a4f5a");
      } else for (const y of [6, 10]) l.rect(3, y, 10, 1, c[0]);
      l.rect(5, 2, 6, 1, c[0]);
    });
    if (b.name === "snow") g.rect(4, 1, 8, 2, SNOW[2]);
    if (b.name === "neon") { g.rect(6, 7, 4, 3, "#ffe07a"); g.rect(7, 8, 2, 1, OUTLINE); }
    if (b.name === "rust") { g.rect(4, 8, 3, 3, "#c96a30"); g.rect(9, 4, 2, 6, mix(color, "#c96a30", 0.5)); }
    if (b.name === "orbit") { g.rect(3, 7, 10, 2, look & 1 ? "#f08a3c" : "#3d7bd9"); g.rect(7, 0, 2, 2, "#8a8e9c"); }
    return g;
  },
  hydrant(g, b, look) {
    groundShadow(g, 8, 13.5, 4.5, 1.8);
    if (b.name === "meadow") {
      // a hand pump
      return g.part((l) => {
        tube(l, 6, 4, 4, 10, ramp("#4f7a5a"));
        l.rect(5, 13, 6, 2, "#8f877d");
        l.rect(7, 2, 2, 2, "#4a4f5a");
        l.rect(9, 3, 5, 1, "#4a4f5a");
        l.rect(13, 4, 1, 4, "#4a4f5a");
        l.rect(3, 7, 3, 2, "#6b8f74");
      });
    }
    if (b.name === "sand") {
      g.part((l) => block(l, 4, 6, 8, 9, 2, ramp("#d8bc88")));
      g.rect(6, 9, 4, 4, "#3d8fa0");
      g.rect(7, 10, 2, 2, "#9fe0dc");
      return g;
    }
    const color = { snow: "#c0392f", neon: "#4a4478", rust: "#7d4629", harbor: "#d8402e", orbit: "#e2e5ed" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      tube(l, 6, 5, 5, 9, c);
      ball(l, 8.5, 4.5, 2.6, 2.6, c);
      l.rect(4, 7, 9, 3, c[1]);
      l.rect(4, 7, 9, 1, c[2]);
      l.rect(5, 13, 7, 2, c[0]);
    });
    if (b.name === "rust") g.part((l) => { ring(l, 8.5, 6.5, 4.4, 4.4, "#ffcf4d", 1.4); l.rect(5, 6, 7, 1, "#ffcf4d"); });
    if (b.name === "snow") g.rect(6, 1, 5, 2, SNOW[2]);
    if (b.name === "neon") { g.rect(7, 6, 3, 5, "#6ff0dc"); g.rect(8, 7, 1, 2, "#ffffff"); }
    if (b.name === "orbit") { g.rect(7, 8, 3, 1, "#3d7bd9"); g.rect(8, 7, 1, 3, "#3d7bd9"); }
    if (b.name === "harbor") g.rect(7, 8, 3, 1, "#f2f7f8");
    return look & 1 && b.name !== "rust" ? (g.rect(6, 12, 5, 1, "#ffcf4d"), g) : g;
  },
  planter(g, b, look) {
    groundShadow(g, 16, 13.5, 15, 2.2);
    const box3 = ramp({ meadow: "#9a6436", sand: "#cfa768", snow: "#6e4a2c", neon: "#4a4478", rust: "#8b5a34", harbor: "#c6cecd", orbit: "#d9dce6" }[b.name]);
    const leaves = ramp({ meadow: "#4a8f38", sand: "#7f9a4a", snow: "#4a6f55", neon: "#2a7f78", rust: "#7a8a3a", harbor: "#5f9a5a", orbit: "#4fae7a" }[b.name]);
    g.part((l) => {
      for (let x = 4; x < 30; x += 5) ball(l, x, 6.5, 3.6, 3.4, leaves, 0.8, look + x);
    });
    const colors = b.name === "neon" ? ["#ff5fa2", "#6ff0dc", "#ffe07a"] : b.name === "snow" ? ["#c0392f", "#ffffff", "#c0392f"] : b.name === "orbit" ? ["#f08a3c", "#e08fb4", "#ffffff"] : [["#e2443f", "#ffcf4d", "#f6e6c8"], ["#b98be0", "#f6e6c8", "#e08fb4"], ["#ff9a1a", "#e2443f", "#ffcf4d"]][look % 3];
    for (let i = 0; i < 9; i += 1) {
      const x = 3 + i * 3 + (hash8(i, look, 5) & 1);
      const y = 4 + (hash8(i, look, 6) & 3);
      g.rect(x, y, 2, 2, colors[i % 3]);
      g.px(x, y, mix(colors[i % 3], "#ffffff", 0.5));
    }
    g.part((l) => {
      block(l, 1, 8, 30, 7, 2, box3);
      if (b.name === "meadow" || b.name === "snow") for (let x = 6; x < 30; x += 6) l.rect(x, 10, 1, 5, box3[0]);
      if (b.name === "sand") for (let x = 4; x < 29; x += 5) { l.px(x + 1, 11, "#3d8fa0"); l.rect(x, 12, 3, 1, "#3d8fa0"); l.px(x + 1, 13, "#3d8fa0"); }
      if (b.name === "rust") for (let x = 3; x < 30; x += 6) l.px(x, 12, "#e8b070");
      if (b.name === "harbor") for (let x = 1; x < 31; x += 8) l.rect(x, 10, 4, 4, look & 1 ? "#2f5fb3" : "#c8402e");
    });
    if (b.name === "neon") g.rect(2, 13, 28, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(2, 12, 28, 1, look & 1 ? "#f08a3c" : "#3d7bd9");
    if (b.name === "snow") { g.rect(2, 7, 11, 2, SNOW[2]); g.rect(18, 7, 9, 2, SNOW[2]); }
    return g;
  },
  bollard(g, b, look) {
    groundShadow(g, 8, 13, 3.6, 1.6);
    const color = { meadow: "#b0aaa0", sand: "#c9a86c", snow: "#6b7688", neon: "#4a4478", rust: "#4a4f5a", harbor: "#3f4a55", orbit: "#d9dce6" }[b.name];
    const c = ramp(color);
    g.part((l) => {
      if (b.name === "harbor") {
        // for a ship's rope
        ball(l, 8, 5.5, 4.4, 2.4, c);
        l.rect(6, 6, 4, 6, c[1]);
        l.rect(6, 6, 1, 6, c[2]);
        l.rect(5, 11, 6, 3, c[0]);
        if (look & 1) for (const y of [8, 10]) l.rect(5, y, 6, 1, "#d8b67a");
        return;
      }
      tube(l, 6, 5, 4, 9, c);
      ball(l, 8, 5, 2.4, 2.2, c);
    });
    if (b.name === "neon") g.rect(6, 7, 4, 1, look & 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(6, 7, 4, 2, look & 1 ? "#f08a3c" : "#8fe3ff");
    if (b.name === "rust") for (const y of [6, 10]) g.rect(6, y, 4, 2, "#ffcf4d");
    if (b.name === "snow") g.rect(6, 2, 4, 2, SNOW[2]);
    if (look & 1 && (b.name === "meadow" || b.name === "sand" || b.name === "snow")) g.rect(6, 9, 4, 1, c[0]);
    return g;
  },
  fence(g, b, look) {
    const c = FENCE[b.name];
    switch (b.name) {
      case "sand": // a low mud wall
        return g.part((l) => {
          l.rect(0, 5, 16, 3, c[2]);
          l.rect(0, 8, 16, 6, c[1]);
          l.rect(0, 13, 16, 1, c[0]);
          l.rect(look * 4 + 2, 10, 4, 1, c[0]);
          if (look === 2) l.rect(5, 3, 5, 3, c[2]);
        });
      case "rust": // corrugated sheets, each from another roof
        return g.part((l) => {
          for (let x = 0; x < 16; x += 1) l.rect(x, 2 + ((look + (x >> 3)) % 2), 1, 12, [c[2], c[1], c[0], c[1]][x % 4]);
          l.rect(0, 5, 16, 1, "#3a3f47");
          if (look === 1) l.rect(9, 7, 5, 4, "#c96a30");
          if (look === 2) l.rect(2, 8, 4, 3, "#ffcf4d");
        });
      case "neon":
        g.part((l) => {
          l.rect(0, 7, 16, 2, c[1]);
          l.rect(0, 12, 16, 1, c[0]);
          l.rect(1, 4, 3, 10, c[2]);
          l.rect(3, 4, 1, 10, c[0]);
        });
        g.rect(0, 7, 16, 1, look === 1 ? "#ff5fa2" : "#6ff0dc");
        return g;
      case "orbit":
        g.part((l) => {
          l.rect(0, 5, 16, 2, c[2]);
          l.rect(0, 10, 16, 1, c[1]);
          l.rect(6, 4, 3, 10, c[1]);
          l.rect(6, 4, 1, 10, c[2]);
        });
        g.rect(6, 5, 3, 2, look === 1 ? "#f08a3c" : "#3d7bd9");
        return g;
      default:
        g.part((l) => {
          l.rect(0, 6, 16, 2, c[1]);
          l.rect(0, 10, 16, 2, c[1]);
          l.rect(0, 6, 16, 1, c[2]);
          if (b.name === "meadow") for (let x = 1; x < 16; x += 5) {
            l.rect(x, 4 - (look === x % 3 ? 1 : 0), 3, 11, c[1]);
            l.rect(x, 4, 1, 10, c[2]);
            l.px(x + 1, 3, c[2]);
          } else {
            l.rect(6, 3, 4, 11, c[1]);
            l.rect(6, 3, 1, 11, c[2]);
            l.rect(9, 3, 1, 11, c[0]);
          }
        });
        if (b.name === "snow") { g.rect(0, 5, 5, 1, SNOW[2]); g.rect(6, 2, 4, 2, SNOW[2]); g.rect(11, 5, 4 - look, 1, SNOW[2]); }
        if (b.name === "harbor" && look === 1) g.part((l) => ring(l, 8, 8, 4.6, 4.6, "#e2604d", 2));
        return g;
    }
  },
  fencev(g, b, look) {
    const c = FENCE[b.name];
    g.part((l) => {
      if (b.name === "sand" || b.name === "rust") {
        l.rect(5, 0, 6, 16, c[1]);
        l.rect(5, 0, 2, 16, c[2]);
        l.rect(10, 0, 1, 16, c[0]);
        if (b.name === "rust") for (let y = 1; y < 16; y += 4) l.rect(5, y, 6, 1, c[0]);
        else l.rect(7, 3 + look * 4, 3, 1, c[0]);
        return;
      }
      l.rect(7, 0, 2, 16, c[1]);
      l.rect(7, 0, 1, 16, c[2]);
      l.rect(6, 1, 4, 11, c[1]);
      l.rect(6, 1, 1, 11, c[2]);
      l.rect(9, 1, 1, 11, c[0]);
      l.rect(6, 1, 4, 2, c[2]);
    });
    if (b.name === "neon") g.rect(7, 0, 1, 16, look === 1 ? "#ff5fa2" : "#6ff0dc");
    if (b.name === "orbit") g.rect(6, 4, 4, 2, look === 1 ? "#f08a3c" : "#3d7bd9");
    if (b.name === "snow") { g.rect(6, 0, 4, 3 + look, SNOW[2]); }
    if (b.name === "meadow" || b.name === "harbor") if (look) g.rect(7, 6 + look * 2, 2, 1, c[0]);
    return g;
  },
};
const FENCE = { meadow: ramp("#d6c2a0"), sand: ramp("#d9b982"), snow: ramp("#7d5636"), neon: ramp("#4a4478"), rust: ramp("#8a7466"), harbor: ramp("#dfe6e6", 0.3, 0.5), orbit: ["#9a9fb0", "#cfd3de", "#ffffff"] };

function oneCrate(g, b, look, x, y, w, h) {
  const top = Math.max(3, Math.round(h * 0.28));
  const n = look % 3;
  switch (b.name) {
    case "sand": // woven baskets
      g.part((l) => {
        ball(l, x + w / 2, y + h * 0.58, w / 2 - 0.5, h * 0.42, ramp(["#c9a05a", "#b5863f", "#d9b878"][n]));
        for (let j = Math.round(y + h * 0.4); j < y + h - 1; j += 2) for (let i = x + (j % 4 ? 1 : 3); i < x + w - 1; i += 4) if (l.get(i, j)) l.rect(i, j, 2, 1, "#8f6a3c");
        ball(l, x + w / 2, y + h * 0.34, w / 2 - 1, h * 0.2, ramp(["#b5622f", "#7a9a45", "#e8c24a"][n]), 1.2, look);
      });
      return g;
    case "snow":
      if (n === 1) { // split firewood
        return g.part((l) => {
          for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) {
            const cx = x + 2.6 + i * (w / 3) + (j % 2 ? 0.6 : 0);
            const cy = y + h - 3 - j * (h / 3.4);
            ball(l, cx, cy, w / 6 + 0.2, h / 6 + 0.2, ramp("#c08a54"));
            l.px(Math.round(cx), Math.round(cy), "#7d5230");
          }
        });
      }
      break;
    case "neon":
      g.part((l) => {
        block(l, x, y, w, h, top, ramp(["#4a4478", "#2f5a6a", "#6a3560"][n]));
        for (let i = x + 2; i < x + w - 2; i += 3) l.rect(i, y + top + 2, 1, h - top - 4, "#231f3a");
      });
      g.rect(x + 1, y + top, w - 2, 1, ["#6ff0dc", "#ffe07a", "#ff5fa2"][n]);
      return g;
    case "harbor":
      if (n === 1) { // a fish box on ice
        g.part((l) => {
          block(l, x, y + 1, w, h - 1, top + 2, ramp("#4f8fd0"));
          l.rect(x + 1, y + 2, w - 2, top, "#dff2fa");
          for (let i = 0; i < 3; i += 1) l.rect(x + 2 + i * 4, y + 2 + (i & 1), 3, 2, "#8fa3b0");
          l.rect(x + 3, y + top + 6, w - 6, 1, "#2f5fb3");
        });
        return g;
      }
      break;
    case "orbit":
      g.part((l) => {
        block(l, x, y, w, h, top, ["#8f95a6", "#c9cdd8", "#ffffff"]);
        l.rect(x + 2, y + top + 3, w - 5, Math.max(2, h - top - 6), ["#3d7bd9", "#f08a3c", "#5a5e6c"][n]);
        l.rect(x + 3, y + top + 4, 3, 1, "#ffffff");
      });
      return g;
    case "rust":
      g.part((l) => {
        const c = ramp(["#6b7079", "#8f4a1c", "#5a6a4a"][n]);
        block(l, x, y, w, h, top, c);
        l.rect(x + 1, y + top + 2, w - 2, 1, c[0]);
        for (const i of [x + 1, x + w - 3]) l.rect(i, y + top + 4, 2, 2, "#ffcf4d");
        l.rect(x + 5, y + top + 5, 4, 2, "#2b1c12");
      });
      return g;
    default:
  }
  const wood = ramp(b.name === "harbor" ? ["#b89a6a", "#b89a6a", "#8f7a5a"][n] : ["#b07a42", "#9a6436", "#c08f55"][n]);
  g.part((l) => {
    block(l, x, y, w, h, top, wood);
    for (let i = x + 4; i < x + w - 1; i += 5) l.rect(i, y, 1, top, wood[1]);
    l.rect(x, y + top + 1, w, 2, wood[2]);
    l.rect(x, y + h - 3, w, 2, wood[2]);
    l.rect(x, y + top, w, 1, wood[0]);
    stroke(l, x + 2, y + top + 3, x + w - 3, y + h - 4, wood[0]);
    l.rect(x, y + top, 1, h - top, wood[2]);
  });
  if (b.name === "snow") g.rect(x, y, w, top - 1, SNOW[2]);
  if (b.name === "harbor" && n === 2) g.rect(x + 4, y + top + 4, 6, 3, "#c8402e");
  return g;
}

// A round thing with a flat top seen from above: basins, tanks, bases.
export function drum(l, cx, cy, rx, ry, wall, [dk, md, lt], top = lt) {
  for (let x = Math.floor(cx - rx); x < cx + rx; x += 1) {
    const dx = (x + 0.5 - cx) / rx;
    if (Math.abs(dx) > 1) continue;
    const half = ry * Math.sqrt(1 - dx * dx);
    l.rect(x, Math.round(cy), 1, Math.round(half + wall), dx < -0.62 ? lt : dx > 0.4 ? dk : md);
    l.rect(x, Math.round(cy - half), 1, Math.max(1, Math.round(half * 2)), top);
  }
}
const word = (g, str, cx, y, color, options = {}) => text(g, str, Math.round(cx - textWidth(str, "3x5") / 2), y, color, { font: "3x5", ...options });
function wheel(l, cx, cy, r, tyre = "#2b2b36", hub = "#9aa1ad") {
  ball(l, cx, cy, r, r, [tyre, tyre, mix(tyre, "#ffffff", 0.18)]);
  ball(l, cx, cy, r * 0.45, r * 0.45, ramp(hub));
}
function spoked(l, cx, cy, r, color = "#7a4a26") {
  ring(l, cx, cy, r, r, color, 1.6);
  for (let i = 0; i < 4; i += 1) stroke(l, cx - 0.5 + Math.cos((i * Math.PI) / 4) * (r - 1), cy - 0.5 + Math.sin((i * Math.PI) / 4) * (r - 1), cx - 0.5 - Math.cos((i * Math.PI) / 4) * (r - 1), cy - 0.5 - Math.sin((i * Math.PI) / 4) * (r - 1), color);
}
// An awning: stripes that end in scallops.
export function awning(l, x, y, w, h, colorA, colorB, stripe = 6) {
  for (let i = 0; i < w; i += 1) {
    const color = Math.floor(i / stripe) & 1 ? colorB : colorA;
    const inStripe = i % stripe;
    const drop = inStripe === 0 || inStripe === stripe - 1 ? 0 : 1;
    l.rect(x + i, y, 1, h + drop, color);
    l.rect(x + i, y, 1, 1, mix(color, "#ffffff", 0.35));
    l.rect(x + i, y + h - 2, 1, 2 + drop, mix(color, "#1c1236", 0.22));
  }
}

export const STALL_CLOTH = {
  meadow: [["#c8402e", "#f6e6c8"], ["#4a8f5a", "#f6e6c8"], ["#e0a63a", "#fff6dc"]], sand: [["#3d8fa0", "#f1d8a4"], ["#b5482f", "#f1c25a"], ["#7a4a8a", "#f1d8a4"]],
  snow: [["#b5402f", "#ffffff"], ["#3d6aa8", "#ffffff"], ["#4a7a5a", "#ffffff"]], neon: [["#ff5fa2", "#2c2749"], ["#2a8f88", "#2c2749"], ["#6a4ad0", "#2c2749"]],
  rust: [["#8a6a4a", "#6b5238"], ["#a8501e", "#50545c"], ["#5a6a4a", "#7e7a5a"]], harbor: [["#2f5fb3", "#f2f7f8"], ["#c8402e", "#f2f7f8"], ["#e0a63a", "#f2f7f8"]], orbit: [["#3d7bd9", "#f4f6fb"], ["#f08a3c", "#f4f6fb"], ["#4fae7a", "#f4f6fb"]],
};
export const GOODS = {
  meadow: [["#e2443f", "#f1a13a", "#6faf3a"], ["#e8c24a", "#c97f4e", "#f6e6c8"], ["#b98be0", "#e2443f", "#ffcf4d"]], sand: [["#e08a2a", "#b5402f", "#e8c24a"], ["#7a4a8a", "#3d8fa0", "#c8663a"], ["#c97f4e", "#8f5a3a", "#e0b070"]],
  snow: [["#b5742f", "#f6e6c8", "#c0392f"], ["#7d5230", "#ffffff", "#e8c24a"], ["#c0392f", "#4a7a5a", "#f6e6c8"]], neon: [["#ffe07a", "#ff5fa2", "#6ff0dc"], ["#ff9a6a", "#fff1a8", "#6ff0dc"], ["#9d7bff", "#ff5fa2", "#ffe07a"]],
  rust: [["#aab1ba", "#c96a30", "#6b7079"], ["#ffcf4d", "#6b7079", "#aab1ba"], ["#8b919b", "#8f4a1c", "#ffcf4d"]], harbor: [["#9fb4c4", "#f08a7a", "#7f98a8"], ["#e2604d", "#9fb4c4", "#f2f7f8"], ["#f0b08a", "#9fb4c4", "#6f8fa8"]], orbit: [["#8fe3ff", "#f08a3c", "#9cc65a"], ["#e08fb4", "#8fe3ff", "#ffffff"], ["#9cc65a", "#f08a3c", "#8b6fe0"]],
};

const BIG = {
  stall(g, b, look, frame) {
    const n = look % 3;
    const [ca, cb] = STALL_CLOTH[b.name][n];
    const goods = GOODS[b.name][n];
    const wood = b.name === "neon" ? ramp("#4a4478") : b.name === "orbit" ? ["#8f95a6", "#c9cdd8", "#ffffff"] : b.name === "rust" ? ramp("#6b7079") : b.name === "harbor" ? ramp("#b0a48c") : WOODEN;
    groundShadow(g, 25, 36.5, 22, 3);
    g.part((l) => {
      l.rect(4, 12, 2, 26, wood[1]);
      l.rect(42, 12, 2, 26, wood[0]);
      l.rect(5, 14, 38, 9, b.name === "neon" ? "#191430" : mix(wood[0], "#1c1236", 0.45));
    });
    // who sells: a head behind the counter would be somebody, so only what hangs there
    for (let i = 0; i < 6; i += 1) {
      const x = 8 + i * 6;
      g.rect(x, 15, 1, 2, "#16121f");
      g.rect(x - 1, 17, 3, 2 + (i & 1), goods[i % 3]);
    }
    g.part((l) => {
      block(l, 2, 22, 44, 16, 6, wood);
      if (b.name === "sand") {
        for (let x = 4; x < 44; x += 1) l.rect(x, 29, 1, 7 - ((x >> 1) & 1), Math.floor(x / 5) & 1 ? ca : cb);
        l.rect(4, 31, 40, 1, "#f1d28a");
      } else if (b.name !== "neon" && b.name !== "orbit") for (let x = 9; x < 44; x += 8) l.rect(x, 28, 1, 9, wood[0]);
    });
    // the counter's trays
    for (let i = 0; i < 3; i += 1) {
      const x = 4 + i * 14;
      g.rect(x, 23, 12, 4, b.name === "harbor" ? "#e6f4fa" : mix(wood[0], "#1c1236", 0.2));
      for (let k = 0; k < 4; k += 1) {
        const c = goods[(i + (b.name === "sand" ? 0 : k >> 1)) % 3];
        if (b.name === "sand") poly(g, [[x + 1, 27], [x + 6, 20], [x + 11, 27]], goods[i]);
        else if (b.name === "harbor") { g.rect(x + 1 + k * 3, 24 + (k & 1), 3, 1, c); g.px(x + 1 + k * 3, 23 + (k & 1), mix(c, "#1c1236", 0.3)); }
        else { g.rect(x + 1 + k * 3, 23, 2, 3, c); g.px(x + 1 + k * 3, 23, mix(c, "#ffffff", 0.5)); }
      }
      if (b.name === "sand") for (let k = 0; k < 4; k += 1) g.px(x + 5 - k, 21 + k, mix(goods[i], "#ffffff", 0.4));
    }
    g.part((l) => {
      if (b.name === "snow") {
        // a wooden hut's roof under snow
        poly(l, [[0, 15], [5, 3], [43, 3], [48, 15]], WOODEN[1]);
        poly(l, [[0, 12], [5, 2], [43, 2], [48, 12]], SNOW[1]);
        for (let x = 1; x < 47; x += 1) l.rect(x, 11, 1, 2 + (hash8(x >> 1, look, 3) % 3), SNOW[x % 7 === 0 ? 0 : 1]);
        l.rect(6, 2, 32, 2, SNOW[2]);
      } else awning(l, 1, 3, 46, b.name === "rust" ? 9 : 10, ca, cb, b.name === "rust" ? 11 : 6);
    });
    if (b.name === "rust") { g.rect(17, 6, 5, 4, "#50545c"); g.rect(33, 5, 4, 5, "#c9a06a"); }
    if (b.name === "neon") {
      const on = frame !== 1;
      g.part((l) => l.rect(9, 0, 30, 8, "#16121f"));
      word(g, ["RAMEN", "TEA", "SYNTH"][n], 24, 2, on ? "#ffe07a" : "#8f7a3a");
      for (const x of [3, 43]) { g.part((l) => ball(l, x + 1, 17, 2.6, 3.4, ["#c23a3a", "#ff6a4a", "#ffd08a"])); halo(g, x + 1, 17, 6, "#ff6a4a", 0.18); }
      g.rect(3, 36, 42, 1, ca);
    }
    if (b.name === "snow") { // steam from the kettle
      for (let k = 0; k < 4; k += 1) g.rect(24 + (((k + frame) >> 1) & 1) * 2 + k % 2, 19 - k * 2 - (frame & 1), 2, 1, withAlpha("#ffffff", 0.75 - k * 0.12));
    }
    if (b.name === "orbit") { g.part((l) => l.rect(16, 29, 16, 7, "#16202e")); g.rect(18, 31, 5, 1, "#8fe3ff"); g.rect(18, 33, 11, 1, "#4a90b0"); }
    return g;
  },

  fountain(g, b, look, frame) {
    const stone = { meadow: ramp("#c4b8a4"), sand: ramp("#dcc08c"), snow: ramp("#aab5c6"), neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#b9c1c1"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    const water = { snow: ["#cfe8f6", "#eaf6fc", "#a8cfe6"], neon: ["#15245a", "#6ff0dc", "#0f1a40"], rust: ["#ff8a1a", "#ffe07a", "#c9480c"], orbit: ["#4a3a8a", "#b9a0ff", "#3b2f6b"] }[b.name] ?? [b.water[0], mix(b.water[1], "#ffffff", 0.4), b.water[2]];
    groundShadow(g, 33, 46, 30, 16);
    g.part((l) => drum(l, 32, 40, 29, 15, 8, stone, stone[2]));
    // the basin
    for (let y = 27; y < 54; y += 1) for (let x = 5; x < 59; x += 1) {
      const d = ((x + 0.5 - 32) / 26) ** 2 + ((y + 0.5 - 40) / 12.4) ** 2;
      if (d > 1) continue;
      const wave = b.name === "snow" ? 0 : Math.sin(Math.sqrt(d) * 15 - frame * (Math.PI / 2));
      g.px(x, y, d > 0.9 && y < 40 ? mix(water[2], "#1c1236", 0.35) : wave > 0.78 ? water[1] : wave < -0.7 ? water[2] : water[0]);
    }
    ring(g, 32, 40, 26, 12.4, OUTLINE, 0.7);
    if (b.name === "sand") for (let i = 0; i < 18; i += 1) {
      const x = Math.round(5 + i * 3.1);
      const y = Math.round(40 + 15 * Math.sqrt(Math.max(0, 1 - ((x - 32) / 29) ** 2)) + 3);
      g.rect(x, y, 2, 2, i & 1 ? "#3d8fa0" : "#c8663a");
    }
    if (b.name === "neon" || b.name === "orbit") for (let i = 0; i < 56; i += 1) {
      const x = 4 + i;
      const y = Math.round(40 + 15 * Math.sqrt(Math.max(0, 1 - ((x - 32) / 29) ** 2)) + 4);
      g.px(x, y, b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : "#3d7bd9");
    }
    if (b.name === "rust") {
      // a crucible pours glowing metal
      g.part((l) => {
        l.rect(8, 6, 4, 34, "#50545c");
        l.rect(8, 6, 1, 34, "#8b919b");
        l.rect(8, 5, 26, 4, "#6b7079");
        l.rect(8, 5, 26, 1, "#aab1ba");
        l.rect(30, 9, 1, 4, "#aab1ba");
      });
      g.part((l) => {
        poly(l, [[21, 13], [41, 13], [38, 26], [24, 26]], "#5a3a30");
        l.rect(21, 13, 20, 2, "#ffb54d");
        poly(l, [[21, 15], [25, 15], [27, 26], [24, 26]], "#8a5a48");
      });
      for (let y = 15; y < 40; y += 1) g.rect(39 + ((y + frame) % 5 === 0 ? 1 : 0), y, 3, 1, (y + frame) % 4 ? "#ffcf4d" : "#fff1a8");
      for (let i = 0; i < 5; i += 1) g.px(36 + ((i * 7 + frame * 3) % 11), 36 - ((i * 5 + frame * 2) % 7), "#ffe07a");
      halo(g, 40, 38, 13, "#ff9a1a", 0.2);
      return g;
    }
    if (b.name === "orbit") {
      // water that floats
      g.part((l) => drum(l, 32, 38, 7, 3, 4, stone, "#8fe3ff"));
      const lift = [0, 1, 2, 1][frame];
      g.part((l) => ball(l, 32, 20 - lift, 9, 8.6, ["#5a48b0", "#8b6fe0", "#d9ccff"]), { outline: "#3b2f6b" });
      for (let i = 0; i < 4; i += 1) g.rect(27 + i * 3, 31 + ((i + frame) % 3), 1, 2, "#b9a0ff");
      ring(g, 32, 20 - lift, 14, 4, withAlpha("#8fe3ff", 0.8), 1);
      return halo(g, 32, 20, 15, "#8b6fe0", 0.14);
    }
    // two bowls on a column
    g.part((l) => { tube(l, 29, 22, 6, 18, stone); drum(l, 32, 38, 6, 2.5, 3, stone, stone[1]); });
    g.part((l) => drum(l, 32, 25, 13, 4.5, 3, stone, stone[2]));
    for (let x = 21; x < 43; x += 1) for (let y = 22; y < 29; y += 1) if (((x + 0.5 - 32) / 11) ** 2 + ((y + 0.5 - 25) / 3.2) ** 2 <= 1) g.px(x, y, (x + y + frame) % 5 ? water[0] : water[1]);
    g.part((l) => { tube(l, 30, 14, 4, 11, stone); ball(l, 32, 12.5, 3.4, 3, stone); });
    if (b.name === "harbor") g.part((l) => { l.rect(31, 1, 2, 14, "#3d4650"); l.rect(28, 5, 8, 2, "#3d4650"); ring(l, 32, 11, 5.5, 5, "#3d4650", 1.8); });
    if (b.name === "snow") {
      // frozen as it fell
      for (const [x, y, n] of [[20, 28, 9], [23, 30, 6], [27, 31, 10], [33, 31, 7], [37, 31, 11], [41, 29, 8], [43, 28, 5]]) {
        g.rect(x, y, 2, n - 2, "#dff2fb");
        g.rect(x, y + n - 2, 1, 2, "#ffffff");
        g.rect(x + 1, y, 1, n - 3, "#9cc9e4");
      }
      g.part((l) => ball(l, 32, 11, 6, 3, SNOW));
      for (let x = 20; x < 44; x += 1) if (hash8(x, 1, 4) > 60) g.rect(x, 21 + Math.round(Math.abs(x - 32) / 6), 1, 2, SNOW[2]);
      for (let i = 0; i < 26; i += 1) g.rect(6 + i * 2, Math.round(40 - 15 * Math.sqrt(Math.max(0, 1 - ((6 + i * 2 - 32) / 29) ** 2))), 2, 2, SNOW[2]);
      return g;
    }
    const drop = b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : water[1];
    for (const side of [-1, 1]) {
      // over the top, then over the bowl's lip
      for (let k = 0; k < 12; k += 1) if ((k + frame) % 4 !== 3) g.rect(32 + side * Math.round(1 + k * 0.62), Math.round(8 + (k * k) / 9), 1, 2, drop);
      for (let k = 0; k < 14; k += 1) if ((k + frame) % 4 !== 2) for (const at of [11, 7]) g.px(32 + side * (at + Math.round(k / 5)), 28 + k - (at === 7 ? 0 : 1), k > 11 ? "#ffffff" : withAlpha(drop, 0.85));
    }
    for (let i = 0; i < 4; i += 1) g.px(30 + i, 6 - ((i + frame) & 1), drop);
    if (b.name === "neon") halo(g, 32, 24, 18, drop, 0.12);
    return g;
  },

  statue(g, b, look) {
    const stone = { meadow: ramp("#b9b2a8"), sand: ramp("#d3ab6c"), snow: ramp("#a5b0c0"), neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#aab4b6"), orbit: ["#9a9fb0", "#d9dce6", "#ffffff"] }[b.name];
    groundShadow(g, 17, 45, 14, 2.6);
    g.part((l) => { block(l, 3, 34, 26, 13, 4, stone); });
    g.part((l) => block(l, 7, 29, 18, 9, 3, stone));
    g.rect(11, 41, 10, 3, b.name === "neon" ? (look & 1 ? "#ff5fa2" : "#6ff0dc") : b.name === "orbit" ? "#3d7bd9" : "#c9a24a");
    g.rect(11, 43, 10, 1, stone[0]);
    switch (b.name) {
      case "sand":
        if (look & 1) { // an obelisk
          g.part((l) => {
            poly(l, [[12, 30], [14, 6], [18, 6], [20, 30]], stone[1]);
            poly(l, [[12, 30], [14, 6], [15, 6], [15, 30]], stone[2]);
            poly(l, [[17, 6], [18, 6], [20, 30], [18, 30]], stone[0]);
            poly(l, [[14, 6], [16, 1], [18, 6]], "#ffcf4d");
          });
          for (let y = 11; y < 28; y += 4) g.rect(15, y, 2 + ((y >> 2) & 1), 1, stone[0]);
          return g;
        }
        return g.part((l) => { // a sitting cat
          ball(l, 16, 24, 6.5, 7, stone);
          tube(l, 11, 20, 3, 11, stone);
          tube(l, 16, 20, 3, 11, stone);
          ball(l, 14.5, 13, 5, 4.6, stone);
          poly(l, [[10, 10], [11, 4], [14, 9]], stone[2]);
          poly(l, [[15, 9], [18, 4], [19, 10]], stone[1]);
          l.rect(12, 13, 1, 1, "#3d8fa0");
          l.rect(16, 13, 1, 1, "#3d8fa0");
          l.rect(10, 18, 9, 1, "#ffcf4d");
        });
      case "snow": {
        // a snowman somebody dressed
        g.part((l) => { ball(l, 16, 25, 8, 6.6, SNOW); });
        g.part((l) => { ball(l, 16, 15.5, 6, 5.4, SNOW); });
        g.part((l) => { l.rect(10, 5, 12, 2, "#3a3f47"); l.rect(12, 1, 8, 5, "#3a3f47"); l.rect(12, 4, 8, 1, "#c0392f"); });
        g.rect(13, 13, 1, 2, OUTLINE);
        g.rect(18, 13, 1, 2, OUTLINE);
        g.rect(15, 15, 4, 1, "#ff9a1a");
        g.rect(11, 19, 10, 2, look & 1 ? "#3d6aa8" : "#c0392f");
        g.rect(19, 21, 2, 4, look & 1 ? "#3d6aa8" : "#c0392f");
        for (const y of [23, 26]) g.rect(15, y, 2, 1, OUTLINE);
        stroke(g, 23, 22, 28, 16, "#6e5640");
        stroke(g, 9, 22, 4, 17, "#6e5640");
        return g;
      }
      case "harbor":
        return g.part((l) => { // the anchor
          const c = ramp(look & 1 ? "#4a5560" : "#3d5f8a");
          ring(l, 16, 5, 3.4, 3.4, c[1], 1.5);
          l.rect(15, 8, 3, 20, c[1]);
          l.rect(15, 8, 1, 20, c[2]);
          l.rect(9, 11, 15, 3, c[1]);
          l.rect(9, 11, 15, 1, c[2]);
          for (let a = 0.12; a < 3.03; a += 0.05) l.rect(Math.round(15 + Math.cos(a) * 10), Math.round(18 + Math.sin(a) * 10), 3, 3, a > 1.6 ? c[1] : c[0]);
          poly(l, [[2, 21], [5, 14], [9, 21]], c[2]);
          poly(l, [[23, 21], [27, 14], [30, 21]], c[0]);
        });
      case "rust":
        return g.part((l) => { // a gear as tall as a person
          const c = ramp(look & 1 ? "#c96a30" : "#8b919b");
          for (let i = 0; i < 8; i += 1) {
            const a = (i * Math.PI) / 4;
            l.rect(Math.round(16 + Math.cos(a) * 11) - 2, Math.round(16 + Math.sin(a) * 11) - 2, 5, 5, a > 3.4 || a < 0.3 ? c[2] : c[0]);
          }
          ball(l, 16.5, 16.5, 10.6, 10.6, c);
          ball(l, 16.5, 16.5, 5, 5, [c[0], c[0], c[0]]);
          ball(l, 16.5, 16.5, 3, 3, ["#3a3f47", "#3a3f47", "#50545c"]);
        });
      case "orbit":
        g.part((l) => { // the first one here, with the flag
          ball(l, 14, 11, 5.6, 5.4, stone);
          l.rect(9, 15, 10, 9, stone[1]);
          l.rect(9, 15, 2, 9, stone[2]);
          l.rect(10, 23, 3, 7, stone[1]);
          l.rect(15, 23, 3, 7, stone[0]);
          l.rect(18, 16, 5, 3, stone[1]);
        });
        g.rect(11, 9, 7, 5, look & 1 ? "#f08a3c" : "#ffcf4d");
        g.rect(12, 10, 2, 1, "#ffffff");
        g.part((l) => { l.rect(23, 3, 1, 27, "#8f95a6"); l.rect(24, 3, 7, 5, "#3d7bd9"); l.rect(24, 5, 7, 1, "#ffffff"); });
        return g;
      default: {
        // a robot with its hammer: whoever built the first house here (in light, at night)
        const c = b.name === "neon" ? (look & 1 ? ["#8f2f62", "#ff5fa2", "#ffd0e4"] : ["#2a8f88", "#6ff0dc", "#e0fffa"]) : look & 1 ? ramp("#8fae9c") : stone;
        const draw = (l) => {
          l.rect(15, 1, 2, 3, c[1]);
          block(l, 10, 4, 12, 9, 2, c);
          block(l, 9, 14, 14, 9, 2, c);
          l.rect(11, 23, 4, 7, c[1]);
          l.rect(17, 23, 4, 7, c[0]);
          l.rect(5, 14, 4, 8, c[2]);
          l.rect(23, 9, 3, 9, c[1]);
          l.rect(22, 3, 8, 4, c[1]);
          l.rect(25, 6, 2, 6, c[0]);
        };
        if (b.name === "neon") {
          const l = gridSurface(32, 48);
          draw(l);
          for (let y = 0; y < 30; y += 1) for (let x = 0; x < 32; x += 1) if (l.get(x, y)) g.px(x, y, withAlpha(l.get(x, y), y % 3 === 2 ? 0.35 : 0.78));
          halo(g, 16, 15, 15, c[1], 0.1);
        } else g.part(draw);
        g.rect(12, 8, 2, 2, b.name === "neon" ? "#ffffff" : c[0]);
        g.rect(18, 8, 2, 2, b.name === "neon" ? "#ffffff" : c[0]);
        if (b.name === "meadow" && !(look & 1)) for (const [x, y] of [[8, 33], [9, 35], [23, 30], [24, 33], [4, 40], [5, 42]]) g.rect(x, y, 2, 2, "#6f9f4a");
        return g;
      }
    }
  },

  billboard(g, b, look, frame) {
    const n = look % 3;
    const leg = b.name === "neon" || b.name === "rust" || b.name === "harbor" ? IRON : b.name === "orbit" ? ["#8f95a6", "#c9cdd8", "#ffffff"] : WOODEN;
    groundShadow(g, 32, 53.5, 27, 2);
    g.part((l) => { tube(l, 11, 34, 4, 21, leg); tube(l, 49, 34, 4, 21, leg); if (b.name === "rust" || b.name === "harbor") { stroke(l, 14, 53, 50, 40, leg[1]); } });
    const paper = { meadow: ["#f6e6c8", "#cfe3b8", "#f3d9a0"], sand: ["#f1d8a4", "#3d8fa0", "#b5482f"], snow: ["#dfeaf5", "#3d6aa8", "#f4ead8"], neon: ["#1d1440", "#0f1f3a", "#2a0f33"], rust: ["#c9a06a", "#50545c", "#8f4a1c"], harbor: ["#2f5fb3", "#f2f7f8", "#ffcf4d"], orbit: ["#10182c", "#1a1240", "#0f2a30"] }[b.name][n];
    g.part((l) => { l.rect(2, 4, 60, 34, leg[1]); l.rect(2, 4, 60, 1, leg[2]); l.rect(4, 6, 56, 30, paper); });
    const art = {
      meadow: () => {
        [() => {
          poly(g, [[10, 32], [22, 14], [34, 32]], "#6faf5a");
          poly(g, [[24, 32], [38, 18], [52, 32]], "#4a8f4a");
          ball(g, 47, 13, 4, 4, ["#f1a13a", "#ffcf4d", "#fff1a8"]);
        }, () => { ball(g, 20, 21, 8, 8, ramp("#d8402e")); g.rect(20, 10, 2, 5, "#5f3f28"); g.rect(22, 11, 5, 2, "#4a8f38"); }, () => { poly(g, [[8, 28], [30, 14], [34, 28]], "#e8b83a"); for (const [x, y] of [[16, 25], [24, 21], [29, 25]]) g.rect(x, y, 3, 2, "#b5842a"); }][n]();
        word(g, ["RIVER FAIR", "CIDER", "CHEESE"][n], n ? 44 : 32, n ? 18 : 8, "#6b3a22");
      },
      sand: () => {
        const ink = n ? "#f8e6c2" : "#7a3f22";
        ball(g, 46, 16, 6, 6, n === 1 ? ["#ffcf4d", "#ffe07a", "#fff6dc"] : ["#e08a2a", "#ffb54d", "#ffe07a"]);
        poly(g, [[4, 36], [20, 22], [38, 36]], n ? mix(paper, "#1c1236", 0.25) : "#d8a860");
        word(g, ["BAZAAR", "OASIS", "SILK ROAD"][n], 24, 11, ink);
      },
      snow: () => {
        poly(g, [[8, 34], [24, 12], [40, 34]], n === 1 ? "#dfeaf5" : "#8fa6c4");
        poly(g, [[19, 19], [24, 12], [29, 19], [24, 22]], "#ffffff");
        poly(g, [[30, 34], [44, 20], [58, 34]], n === 1 ? "#a9c4e4" : "#b9cbe0");
        word(g, ["SKI", "HOT TEA", "SLEDS"][n], 46, 10, n === 1 ? "#ffffff" : "#b5402f");
      },
      neon: () => {
        const c = ["#ff5fa2", "#6ff0dc", "#ffe07a"][n];
        const c2 = ["#6ff0dc", "#ffe07a", "#ff5fa2"][n];
        for (let y = 7; y < 36; y += 3) g.rect(4, y, 56, 1, withAlpha(c, 0.1));
        if (n === 0) {
          ring(g, 18, 21, 9, 9, c, 2);
          g.rect(12 + frame * 3, 20, 4, 3, c2);
        } else if (n === 1) { for (let i = 0; i < 6; i += 1) g.rect(9 + i * 4, 31 - ((i * 5 + frame * 4) % 17), 3, (i * 5 + frame * 4) % 17 + 2, i & 1 ? c : c2); } else { poly(g, [[9, 30], [19, 11], [29, 30]], c); poly(g, [[14, 28], [19, 18], [24, 28]], paper); }
        word(g, ["LOOP", "PULSE", "DREAM"][n], 45, 13, frame === 2 ? "#ffffff" : c2);
        g.rect(35, 22, 6 + frame * 5, 2, c);
        g.rect(35, 27, 20 - frame * 3, 1, c2);
        for (const [x, y, w, h] of [[2, 4, 60, 1], [2, 37, 60, 1], [2, 4, 1, 34], [61, 4, 1, 34]]) g.rect(x, y, w, h, c);
      },
      rust: () => {
        const ink = n === 0 ? "#3a2412" : "#ffcf4d";
        ring(g, 17, 21, 9, 9, ink, 3);
        for (let i = 0; i < 6; i += 1) g.rect(Math.round(16 + Math.cos(i * 1.05) * 10), Math.round(20 + Math.sin(i * 1.05) * 10), 3, 3, ink);
        word(g, ["IRON", "STEEL", "SCRAP"][n], 43, 13, ink);
        word(g, ["WORKS", "BUY 2", "PAID"][n], 43, 22, ink);
        g.rect(50, 28, 9, 7, mix(paper, "#1c1236", 0.3));
        g.rect(5, 6, 6, 5, "#a8501e");
      },
      harbor: () => {
        const ink = n === 0 ? "#f2f7f8" : "#234a8e";
        for (let x = 4; x < 60; x += 1) g.rect(x, 31 + (Math.floor(x / 4) & 1), 1, 5 - (Math.floor(x / 4) & 1), n === 0 ? "#4f80d6" : "#58b0c8");
        poly(g, [[10, 26], [30, 26], [27, 31], [13, 31]], n === 2 ? "#c8402e" : "#ff9a1a");
        poly(g, [[20, 10], [20, 25], [29, 25]], n === 0 ? "#f2f7f8" : "#2f5fb3");
        word(g, ["FERRY", "FISH", "DOCK 9"][n], 45, 12, ink);
        word(g, ["10:00", "DAILY", "OPEN"][n], 45, 21, ink);
      },
      orbit: () => {
        for (let i = 0; i < 16; i += 1) g.px(6 + ((i * 23) % 52), 8 + ((i * 11) % 26), "#c9e9f8");
        ball(g, 20, 22, 9, 9, ramp(["#c8603a", "#4f80d6", "#9cc65a"][n]));
        if (n !== 1) ring(g, 20, 22, 14, 4, "#e8d8b0", 1.2);
        word(g, ["MARS", "HOME", "DOME 4"][n], 45, 13, "#8fe3ff");
        g.rect(37, 21, 16, 1, "#3d7bd9");
        word(g, ["2 DAYS", "CALL", "GREEN"][n], 45, 25, "#f4f6fb");
      },
    }[b.name];
    art();
    if (b.name === "snow") { g.rect(3, 2, 42, 3, SNOW[2]); g.rect(49, 3, 12, 2, SNOW[2]); g.rect(3, 5, 9, 1, SNOW[0]); }
    if (b.name === "neon") halo(g, 32, 21, 31, ["#ff5fa2", "#6ff0dc", "#ffe07a"][n], 0.07);
    if (b.name === "meadow" || b.name === "sand" || b.name === "harbor") for (const x of [12, 32, 52]) {
      g.rect(x, 1, 1, 3, "#3a3f47");
      g.rect(x - 1, 1, 3, 1, "#fff1a8");
    }
    return g;
  },
};

// ---------------------------------------------------------------- landmarks, boats, what's parked

Object.assign(BIG, {
  landmark(g, b, look, frame) {
    groundShadow(g, 34, 91, 26, 4.5);
    switch (b.name) {
      case "sand": {
        // a tall slender tower, tiles in bands, a gallery on top
        const c = ramp(look & 1 ? "#e4c48e" : "#dcb47a");
        const tile = look & 1 ? ["#c8663a", "#f1c25a"] : ["#3d8fa0", "#9fe0dc"];
        const band = (l, x, y, w, h) => { l.rect(x, y, w, h, tile[0]); for (let i = 0; i < w; i += 3) l.px(x + i, y + (h >> 1), tile[1]); };
        g.part((l) => { block(l, 14, 68, 36, 27, 4, c); band(l, 14, 74, 36, 3); });
        g.part((l) => { l.rect(27, 82, 10, 13, "#5a3a24"); ball(l, 32, 82, 5, 5, ["#5a3a24", "#5a3a24", "#5a3a24"]); l.rect(31, 80, 1, 15, "#7a5230"); });
        for (const x of [18, 43]) { g.rect(x, 82, 4, 7, "#4a3020"); g.rect(x + 1, 81, 2, 1, "#4a3020"); g.rect(x + 1, 84, 1, 3, "#ffcf6b"); }
        g.part((l) => { tube(l, 22, 34, 20, 36, c); band(l, 22, 38, 20, 3); band(l, 22, 62, 20, 3); });
        for (let y = 44; y < 60; y += 5) for (let x = 25; x < 40; x += 5) { g.rect(x + ((y / 5) & 1) * 2, y, 2, 3, c[0]); }
        g.part((l) => {
          l.rect(18, 30, 28, 5, c[1]);
          l.rect(18, 30, 28, 1, c[2]);
          l.rect(18, 34, 28, 1, c[0]);
          for (let x = 19; x < 46; x += 4) l.rect(x, 26, 2, 4, c[2]);
        });
        g.part((l) => { tube(l, 25, 16, 14, 14, c); for (const x of [27, 31, 35]) l.rect(x, 20, 2, 8, "#5a3a24"); });
        g.part((l) => { ball(l, 32, 14, 9, 8, ramp(tile[0])); l.rect(22, 14, 20, 3, c[1]); l.rect(22, 14, 20, 1, c[2]); });
        g.part((l) => { l.rect(31, 1, 2, 6, "#ffcf4d"); ball(l, 32, 3, 1.8, 1.8, ["#d9a13a", "#ffcf4d", "#fff1a8"]); });
        // a pennant in the desert wind
        for (let i = 0; i < 12; i += 1) g.rect(33 + i, 2 + Math.round(Math.sin(i * 0.7 + frame * 1.57) * 1), 1, Math.max(1, 4 - (i >> 2)), i & 1 ? tile[0] : mix(tile[0], "#ffffff", 0.2));
        return g;
      }
      case "snow": {
        // a lift tower: chairs pass on the cable
        const c = ramp("#5f7288");
        g.part((l) => { block(l, 18, 82, 28, 12, 4, ramp("#8b95a5")); });
        g.part((l) => {
          stroke(l, 22, 82, 29, 24, c[2], 3);
          stroke(l, 42, 82, 35, 24, c[0], 3);
          for (let y = 32; y < 80; y += 12) {
            const k = (y - 24) / 58;
            const kk = (y + 12 - 24) / 58;
            stroke(l, 29 - 7 * k, y, 35 + 7 * Math.min(1, kk), Math.min(82, y + 12), c[1], 1);
            stroke(l, 35 + 7 * k, y, 29 - 7 * Math.min(1, kk), Math.min(82, y + 12), c[1], 1);
          }
        });
        g.rect(0, 19, 64, 1, "#2b2b36");
        g.part((l) => {
          l.rect(12, 21, 40, 4, c[1]);
          l.rect(12, 21, 40, 1, c[2]);
          for (const x of [15, 24, 38, 47]) ball(l, x, 20, 2.6, 2.6, ["#2b2b36", "#4a4f5a", "#8b919b"]);
        });
        for (let i = 0; i < 2; i += 1) {
          const x = ((frame * 4 + i * 32 + look * 6) % 64) - 0;
          g.rect(x, 20, 1, 9, "#2b2b36");
          g.part((l) => {
            l.rect(x - 4, 36, 10, 2, "#c0392f");
            l.rect(x - 4, 29, 1, 8, "#4a4f5a");
            l.rect(x + 5, 29, 1, 8, "#4a4f5a");
            l.rect(x - 4, 29, 10, 1, "#4a4f5a");
            l.rect(x - 3, 31, 8, 4, "#e0604f");
          });
        }
        g.rect(13, 17, 11, 2, SNOW[2]);
        g.rect(40, 18, 12, 2, SNOW[2]);
        for (let x = 17; x < 47; x += 1) g.rect(x, 80 + (hash8(x >> 1, 2, 3) & 1), 1, 3, SNOW[2]);
        g.part((l) => { l.rect(26, 60, 12, 9, look & 1 ? "#e8c24a" : "#3d6aa8"); });
        word(g, String(look + 3), 32, 62, look & 1 ? "#3a2412" : "#ffffff");
        return g;
      }
      case "neon": {
        // a relay tower with a turning globe of light
        const a = look & 1 ? "#ff5fa2" : "#6ff0dc";
        const z = look & 1 ? "#ffe07a" : "#ff5fa2";
        const c = ramp("#3b3460");
        g.part((l) => { block(l, 12, 70, 40, 25, 5, c); for (let x = 16; x < 50; x += 8) l.rect(x, 80, 5, 8, "#1a1530"); });
        for (let x = 16, i = 0; x < 50; x += 8, i += 1) if ((i + look) % 3) g.rect(x + 1, 81, 3, 6, i & 1 ? "#ffe07a" : a);
        g.rect(12, 77, 40, 1, a);
        g.part((l) => {
          poly(l, [[22, 71], [27, 34], [37, 34], [42, 71]], c[1]);
          poly(l, [[22, 71], [27, 34], [29, 34], [26, 71]], c[2]);
          poly(l, [[38, 71], [35, 34], [37, 34], [42, 71]], c[0]);
        });
        for (let y = 38; y < 70; y += 6) g.rect(29, y, 6, 2, (y / 6 + frame) % 3 < 1 ? "#ffffff" : withAlpha(z, 0.9));
        g.part((l) => { l.rect(20, 31, 24, 4, c[2]); l.rect(20, 33, 24, 2, c[0]); });
        for (let y = 2; y < 30; y += 1) for (let x = 18; x < 46; x += 1) {
          const dx = (x + 0.5 - 32) / 13.5;
          const dy = (y + 0.5 - 16) / 13.5;
          const d = dx * dx + dy * dy;
          if (d > 1) continue;
          const lon = Math.asin(Math.max(-1, Math.min(1, dx / Math.sqrt(Math.max(0.01, 1 - dy * dy))))) + (frame * Math.PI) / 18;
          const land = smooth(Math.round(lon * 9 + 40), y, 5, 77 + look) > 0.56;
          const mesh = Math.abs((((lon * 6) / Math.PI) % 1) - 0.0) < 0.12 || y % 7 === 2;
          g.px(x, y, withAlpha(d > 0.88 ? "#ffffff" : land ? z : a, d > 0.88 ? 0.85 : land ? 0.8 : mesh ? 0.6 : 0.2));
        }
        ring(g, 32, 17, 18, 5, withAlpha(z, 0.7), 1);
        return halo(g, 32, 17, 24, a, 0.1);
      }
      case "rust": {
        // the great chimney
        const c = ramp(look & 1 ? "#9a5a38" : "#a86842");
        g.part((l) => {
          block(l, 10, 74, 44, 21, 5, ramp("#7d4629"));
          for (let y = 82; y < 94; y += 3) for (let x = 10 + ((y / 3) & 1) * 4; x < 53; x += 8) l.rect(x, y, 1, 1, "#5a3018");
        });
        g.part((l) => {
          l.rect(26, 82, 12, 13, "#2b1c12");
          l.rect(27, 84, 10, 10, ["#ff8a1a", "#ffb54d"][frame & 1]);
          l.rect(29, 87, 6, 7, "#ffe07a");
          for (let x = 28; x < 38; x += 3) l.rect(x, 83, 1, 11, "#2b1c12");
        });
        g.part((l) => {
          for (let y = 27; y < 76; y += 1) {
            const half = 7 + ((y - 27) / 49) * 4.5;
            const x0 = Math.round(32 - half);
            const w = Math.round(half * 2);
            l.rect(x0, y, w, 1, c[1]);
            l.rect(x0, y, Math.round(w * 0.2), 1, c[2]);
            l.rect(x0 + Math.round(w * 0.7), y, w - Math.round(w * 0.7), 1, c[0]);
            if (y % 3 === 0) for (let x = x0 + ((y / 3) & 1) * 3; x < x0 + w; x += 6) l.rect(x, y, 3, 1, c[0]);
          }
          for (const y of [38, 52, 66]) { const half = 8 + ((y - 27) / 49) * 4.5; l.rect(Math.round(32 - half), y, Math.round(half * 2), 2, "#3a3f47"); }
          l.rect(23, 24, 18, 4, c[2]);
          l.rect(23, 27, 18, 1, c[0]);
          l.rect(26, 24, 12, 2, "#1c120c");
        });
        for (let y = 30; y < 74; y += 4) g.rect(38, y, 3, 1, "#8b919b");
        for (let k = 0; k < 6; k += 1) {
          const age = (k + frame / 4) % 6;
          const r = 2.4 + age * 0.9;
          const x = 32 + age * 3.4;
          const y = 22 - age * 3.2;
          if (y > r - 1) ball(g, x, y, r, r * 0.8, [withAlpha("#4a3a34", 0.8 - age * 0.1), withAlpha("#6b5a50", 0.8 - age * 0.1), withAlpha("#93807a", 0.8 - age * 0.1)]);
        }
        return g;
      }
      case "harbor": {
        const red = look & 1 ? "#2f5fb3" : "#c8402e";
        const w = ramp("#e6ecec", 0.3, 0.6);
        const r = ramp(red);
        g.part((l) => { drum(l, 32, 82, 24, 7, 6, ramp("#8b9698")); });
        g.part((l) => { block(l, 40, 70, 16, 17, 6, w); l.rect(40, 70, 16, 6, r[1]); l.rect(40, 70, 16, 1, r[2]); l.rect(45, 79, 5, 8, "#4a5560"); });
        g.part((l) => {
          for (let y = 30; y < 84; y += 1) {
            const half = 8 + ((y - 30) / 54) * 4;
            const x0 = Math.round(29 - half);
            const n = Math.round(half * 2);
            const c = Math.floor((y - 30) / 11) & 1 ? w : r;
            l.rect(x0, y, n, 1, c[1]);
            l.rect(x0, y, Math.round(n * 0.22), 1, c[2]);
            l.rect(x0 + Math.round(n * 0.72), y, n - Math.round(n * 0.72), 1, c[0]);
          }
          l.rect(26, 74, 6, 10, "#3a4650");
          for (const y of [46, 60]) l.rect(28, y, 3, 5, "#3a4650");
        });
        g.part((l) => { l.rect(18, 27, 22, 4, "#4a5560"); for (let x = 18; x < 40; x += 3) l.rect(x, 24, 1, 3, "#8b9698"); });
        const lit = ["#fff1a8", "#ffffff", "#fff1a8", "#ffe07a", "#e8b84a", "#ffe07a"][frame];
        g.part((l) => { l.rect(22, 15, 14, 12, lit); for (const x of [22, 28, 35]) l.rect(x, 15, 1, 12, "#4a5560"); });
        g.part((l) => { ball(l, 29, 14, 9, 6, r); l.rect(19, 14, 20, 2, r[0]); l.rect(28, 4, 2, 4, "#4a5560"); });
        // the beam sweeps round
        const sweep = [1, 0.4, 0, -0.4, 0, 0.4][frame];
        const side = frame < 2 || frame === 5 ? 1 : -1;
        if (Math.abs(sweep) > 0) for (let i = 0; i < 26; i += 1) {
          const x = side > 0 ? 38 + i : 20 - i;
          const half = 1.5 + i * 0.22 * Math.abs(sweep);
          if (x >= 0 && x < 64) g.rect(x, Math.round(20 - half), 1, Math.round(half * 2), withAlpha("#fff1a8", Math.round((0.42 - i * 0.012) * 20) / 20));
        }
        return g;
      }
      case "orbit": {
        // the dish listens round the sky
        const c = ["#9a9fb0", "#dfe2ea", "#ffffff"];
        const stripe = look & 1 ? "#f08a3c" : "#3d7bd9";
        g.part((l) => drum(l, 32, 78, 23, 8, 9, c, "#c9cdd8"));
        for (let x = 12; x < 52; x += 7) g.rect(x, Math.round(83 + 8 * Math.sqrt(1 - ((x - 32) / 23) ** 2)) - 1, 4, 2, stripe);
        g.part((l) => { tube(l, 26, 44, 12, 34, c); l.rect(26, 56, 12, 3, stripe); l.rect(29, 64, 6, 14, "#4a4f62"); });
        g.rect(31, 68, 2, 2, "#8fe3ff");
        const a = (frame / 8) * Math.PI * 2;
        const face = Math.cos(a); // 1 towards us, -1 away
        const turn = Math.sin(a);
        const rx = 6 + Math.abs(face) * 18;
        const cx = 32 + turn * 5;
        g.part((l) => {
          ball(l, cx - turn * 3, 27, rx, 21, face > 0 ? ["#6d7286", "#8f95a6", "#b9bdc9"] : ["#aab0be", "#dfe2ea", "#ffffff"]);
          if (face >= 0) {
            ball(l, cx + turn * 1.5, 27, Math.max(2, rx - 2), 19, ["#ffffff", "#d4d8e2", "#a2a8b8"]);
            ring(l, cx + turn * 1.5, 27, Math.max(2, rx * 0.6), 11, "#b4b9c7", 1);
          }
          else { stroke(l, cx, 12, cx, 42, "#aab0be", 1); stroke(l, cx - rx * 0.7, 27, cx + rx * 0.7, 27, "#aab0be", 1); }
        });
        if (face >= -0.1) {
          g.part((l) => { stroke(l, cx, 27, cx + turn * 14, 25, "#5a5e6c", 1); ball(l, cx + turn * 15, 25, 2.4, 2.4, ["#c46a24", "#f08a3c", "#ffc890"]); });
        }
        if (frame & 1) g.rect(31, 90, 2, 2, "#ff5a4a");
        return g;
      }
      default: {
        // the windmill
        const wall = look & 1 ? ramp("#d9b48a") : ramp("#efe4cc");
        const cap = ramp(look & 1 ? "#5f7d8c" : "#b5482f");
        g.part((l) => {
          for (let y = 36; y < 94; y += 1) {
            const half = 11 + ((y - 36) / 58) * 8;
            const x0 = Math.round(32 - half);
            const n = Math.round(half * 2);
            l.rect(x0, y, n, 1, wall[1]);
            l.rect(x0, y, Math.round(n * 0.2), 1, wall[2]);
            l.rect(x0 + Math.round(n * 0.74), y, n - Math.round(n * 0.74), 1, wall[0]);
          }
          for (let y = 84; y < 94; y += 3) for (let x = 14 + ((y / 3) & 1) * 3; x < 50; x += 6) l.rect(x, y, 5, 2, y & 1 ? "#a39c92" : "#b9b2a8");
        });
        g.part((l) => { l.rect(27, 79, 10, 15, "#7a4a26"); l.rect(28, 78, 8, 1, "#7a4a26"); l.rect(31, 80, 1, 14, "#5a341a"); l.px(34, 87, "#ffcf4d"); });
        for (const [x, y] of [[22, 66], [38, 62], [29, 54]]) g.part((l) => {
          l.rect(x, y, 6, 6, "#ffe07a");
          l.rect(x + 3, y, 1, 6, "#6b4226");
          l.rect(x, y + 3, 6, 1, "#6b4226");
        });
        g.part((l) => { ball(l, 32, 34, 13, 11, cap); l.rect(18, 35, 28, 3, cap[0]); for (let x = 21; x < 44; x += 5) l.rect(x, 27, 1, 8, cap[0]); });
        // four sails, a sixth of a quarter turn per frame
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2 + (frame * Math.PI) / 12 + 0.3;
          const ux = Math.cos(a);
          const uy = Math.sin(a);
          g.part((l) => {
            const p = (along, side) => [32 + ux * along - uy * side, 33 + uy * along + ux * side];
            poly(l, [p(8, 1), p(30, 1), p(30, 7), p(8, 7)], "#fff6dc");
            for (const k of [13, 18, 23, 28]) stroke(l, ...p(k, 1), ...p(k, 6), "#c9a878");
            stroke(l, 32, 33, ...p(31, 0), "#6b4226", 2);
          });
        }
        g.part((l) => ball(l, 32.5, 33.5, 3, 3, ["#5a341a", "#8a5a30", "#c98f4e"]));
        return g;
      }
    }
  },

  boat(g, b, look, frame) {
    const n = look % 3;
    const bob = b.name === "snow" ? 0 : frame & 1;
    const y = 26 + bob;
    const hull = (l, color, x0, x1, deep, top = "#8a5a30") => {
      const c = ramp(color);
      poly(l, [[x0, y], [x1, y], [x1 - 6, y + deep], [x0 + 5, y + deep]], c[1]);
      poly(l, [[x0 + 3, y + deep - 3], [x1 - 4, y + deep - 3], [x1 - 6, y + deep], [x0 + 5, y + deep]], c[0]);
      l.rect(x0, y - 1, x1 - x0, 2, c[2]);
      l.rect(x0 + 3, y - 3, x1 - x0 - 6, 2, top);
    };
    // what it does to the water
    const wake = withAlpha(b.name === "snow" ? "#ffffff" : mix(b.water[1], "#ffffff", 0.4), 0.75);
    if (b.name !== "snow") for (let i = 0; i < 3; i += 1) {
      g.rect(4 + i * 4 + frame, 36 + i, 16 - i * 2, 1, wake);
      g.rect(36 - i * 2 - frame, 36 + i, 20 - i * 3, 1, wake);
    }
    switch (b.name) {
      case "sand":
        g.part((l) => hull(l, ["#a3502a", "#7a4a26", "#3d6f7e"][n], 4, 58, 9));
        g.part((l) => { l.rect(28, 3 + bob, 2, 22, "#7a4a26"); stroke(l, 14, 4 + bob, 44, 0 + bob, "#7a4a26", 1); });
        return g.part((l) => {
          poly(l, [[14, 5 + bob], [44, 1 + bob], [50, 22 + bob], [31, 23 + bob]], "#f8ecd0");
          poly(l, [[14, 5 + bob], [24, 4 + bob], [38, 23 + bob], [31, 23 + bob]], "#dcc79a");
          if (n) stroke(l, 27, 10 + bob, 46, 9 + bob, n === 1 ? "#c8663a" : "#3d8fa0", 2);
        });
      case "snow": // frozen in until spring
        groundShadow(g, 31, 35, 27, 3, 0.2);
        g.part((l) => hull(l, ["#b5402f", "#3d6aa8", "#5f7d5a"][n], 6, 56, 9));
        g.part((l) => {
          for (let x = 8; x < 54; x += 1) l.rect(x, 22 - Math.round(Math.sin((x - 8) / 14.6) * 5 + (hash8(x >> 2, n, 1) & 1)), 1, 6, x > 44 ? SNOW[0] : SNOW[1]);
        });
        for (let x = 10; x < 40; x += 1) g.px(x, 18 - Math.round(Math.sin((x - 8) / 14.6) * 4), SNOW[2]);
        for (let i = 0; i < 9; i += 1) g.rect(3 + i * 6, 35 + (i & 1), 7, 2, SNOW[i & 1 ? 1 : 2]);
        stroke(g, 46, 24, 58, 12, "#6e4a2c", 1);
        return g;
      case "neon": {
        const c = ["#ff5fa2", "#6ff0dc", "#ffe07a"][n];
        for (let i = 0; i < 5; i += 1) g.rect(8 + i * 2, 34 + i, 46 - i * 4, 1, withAlpha(c, 0.5 - i * 0.08));
        g.part((l) => hull(l, "#3b3460", 4, 60, 8, "#544b86"));
        g.part((l) => {
          l.rect(14, 14 + bob, 32, 9, "#4a4478");
          l.rect(12, 11 + bob, 36, 3, "#544b86");
          for (let x = 17; x < 44; x += 6) l.rect(x, 16 + bob, 4, 5, (x + n) % 4 ? "#ffe07a" : "#1a1530");
        });
        g.rect(12, 13 + bob, 36, 1, c);
        g.rect(6, y + 4, 52, 1, c);
        for (const x of [16, 24, 32, 40]) { g.rect(x, 8 + bob, 1, 3, "#16121f"); g.rect(x - 1, 6 + bob, 3, 3, x % 16 ? "#ff6a4a" : c); }
        return g;
      }
      case "rust": // a coal barge
        g.part((l) => hull(l, ["#8f4a1c", "#50545c", "#5f6a3a"][n], 2, 62, 10, "#3a3f47"));
        g.part((l) => { for (const [x, r] of [[14, 7], [24, 8], [34, 7]]) ball(l, x, 23 + bob, r, r * 0.8, ["#16121f", "#2b2b36", "#565260"], 0.9, x); });
        g.part((l) => {
          l.rect(45, 12 + bob, 12, 12, "#9a5a38");
          l.rect(44, 10 + bob, 14, 2, "#b8734c");
          l.rect(47, 15 + bob, 4, 4, "#ffb54d");
          l.rect(52, 3 + bob, 3, 8, "#3a3f47");
        });
        for (let k = 0; k < 3; k += 1) g.rect(52 - k * 3 - frame, 1 + bob - (k ? 1 : 0), 3, 2, withAlpha("#93807a", 0.7 - k * 0.2));
        return g;
      case "harbor": { // a trawler
        const c = ["#c8402e", "#2f5fb3", "#3f8a6a"][n];
        g.part((l) => { hull(l, c, 3, 61, 11, "#b0a48c"); poly(l, [[50, y - 1], [62, y - 5], [60, y + 2]], ramp(c)[1]); l.rect(8, y + 3, 44, 1, "#f2f7f8"); });
        g.part((l) => {
          l.rect(32, 13 + bob, 15, 11, "#f2f7f8");
          l.rect(46, 13 + bob, 1, 11, "#b4c0c5");
          l.rect(31, 11 + bob, 17, 2, c);
          l.rect(34, 15 + bob, 4, 4, "#58b0c8");
          l.rect(40, 15 + bob, 4, 4, "#58b0c8");
        });
        g.part((l) => { l.rect(20, 2 + bob, 2, 22, "#8f6f3f"); stroke(l, 21, 6 + bob, 9, 18 + bob, "#8f6f3f", 1); });
        stroke(g, 21, 3 + bob, 34, 12 + bob, "#3d4650");
        stroke(g, 21, 3 + bob, 5, 24 + bob, "#3d4650");
        g.part((l) => { l.rect(10, 20 + bob, 8, 4, "#ff9a1a"); ball(l, 27, 22 + bob, 2.6, 2.6, ramp("#e2604d")); });
        return g;
      }
      case "orbit": {
        const c = ["#f08a3c", "#3d7bd9", "#4fae7a"][n];
        for (let i = 0; i < 4; i += 1) g.rect(12 + i * 3, 35 + i, 38 - i * 6, 1, withAlpha("#b9a0ff", 0.6 - i * 0.12));
        g.part((l) => { ball(l, 31, 25 + bob, 27, 7, ["#9a9fb0", "#dfe2ea", "#ffffff"]); l.rect(6, 25 + bob, 50, 2, c); });
        g.part((l) => ball(l, 36, 17 + bob, 11, 8, ["#3d7bb0", "#8fe3ff", "#e8fbff"]));
        g.part((l) => { l.rect(7, 12 + bob, 3, 12, "#c9cdd8"); l.rect(4, 11 + bob, 9, 2, c); });
        return g;
      }
      default: // a rowing boat, a punt with a sail, a boat full of apples
        g.part((l) => hull(l, ["#a3502a", "#3f7a8a", "#5f8a3a"][n], 7, 56, 9, "#c99355"));
        if (n === 1) {
          g.part((l) => l.rect(30, 3 + bob, 2, 21, "#7a4a26"));
          g.part((l) => { poly(l, [[33, 4 + bob], [33, 21 + bob], [50, 21 + bob]], "#fff6dc"); poly(l, [[29, 7 + bob], [29, 21 + bob], [17, 21 + bob]], "#e2443f"); });
        }
        else {
          g.part((l) => { l.rect(20, 21 + bob, 5, 3, "#7a4a26"); l.rect(38, 21 + bob, 5, 3, "#7a4a26"); });
          stroke(g, 26, 20 + bob, 12, 35 + bob, "#6b4226", 2);
          stroke(g, 34, 20 + bob, 46, 35 + bob, "#6b4226", 2);
          if (n === 2) g.part((l) => { l.rect(26, 18 + bob, 10, 6, "#b07a42"); for (let i = 0; i < 4; i += 1) l.rect(27 + i * 2, 16 + bob + (i & 1), 2, 2, "#e2443f"); });
        }
        return g;
    }
  },

  parked(g, b, look) {
    const n = look % 3;
    groundShadow(g, 24, 28.5, 22, 2.6);
    switch (b.name) {
      case "sand":
        if (n === 1) { // a camel resting beside its load
          g.part((l) => {
            const c = ramp("#c99355");
            ball(l, 27, 20, 13, 7.5, c);
            ball(l, 27, 12.5, 5.4, 5, c);
            l.rect(9, 9, 4, 13, c[1]);
            l.rect(9, 9, 1, 13, c[2]);
            ball(l, 14, 20, 5, 4, c);
            ball(l, 8.5, 8, 5, 3, c);
            l.rect(17, 25, 18, 4, c[0]);
            l.rect(39, 17, 2, 6, c[0]);
          });
          g.rect(6, 7, 1, 1, OUTLINE);
          g.part((l) => { l.rect(21, 10, 12, 11, "#b5482f"); for (let y = 12; y < 20; y += 3) l.rect(21, y, 12, 1, "#f1c25a"); l.rect(21, 20, 12, 1, "#3d8fa0"); });
          return g;
        }
        // an old pickup with carpets on it
        g.part((l) => {
          const c = ramp(["#5f9a94", "", "#d9a24a"][n]);
          poly(l, [[20, 6], [33, 6], [38, 15], [20, 15]], c[1]);
          l.rect(20, 6, 13, 1, c[2]);
          l.rect(2, 15, 44, 9, c[1]);
          l.rect(2, 15, 44, 2, c[2]);
          l.rect(2, 22, 44, 2, c[0]);
          l.rect(2, 13, 17, 2, c[2]);
        });
        g.part((l) => { l.rect(4, 8, 14, 3, "#b5482f"); l.rect(3, 11, 16, 3, "#7a4a8a"); l.rect(4, 9, 2, 1, "#f1c25a"); l.rect(12, 9, 2, 1, "#f1c25a"); });
        poly(g, [[24, 8], [32, 8], [35, 14], [24, 14]], "#cfeef2");
        g.rect(28, 8, 1, 7, "#4f7f7a");
        g.rect(44, 17, 2, 3, "#fff1a8");
        g.rect(8, 20, 8, 1, "#a8501e");
        for (const x of [10, 37]) g.part((l) => wheel(l, x + 0.5, 25, 4.6, "#2b2b36", "#c9a878"));
        return g;
      case "snow":
        if (n === 1) { // a snowmobile
          g.part((l) => {
            l.rect(4, 22, 28, 6, "#2b2b36");
            for (let x = 6; x < 31; x += 4) l.rect(x, 26, 2, 1, "#6b7079");
            stroke(l, 30, 28, 45, 28, "#8b95a5", 2);
            stroke(l, 38, 21, 40, 27, "#8b95a5", 1);
          });
          g.part((l) => {
            poly(l, [[6, 22], [8, 16], [24, 16], [30, 11], [40, 17], [42, 22]], "#c0392f");
            poly(l, [[24, 16], [30, 11], [40, 17], [28, 17]], "#e8685a");
            l.rect(7, 14, 16, 3, "#2b2b36");
          });
          stroke(g, 30, 11, 27, 5, "#3a3f47", 2);
          poly(g, [[31, 10], [33, 4], [37, 13]], withAlpha("#dff2fb", 0.8));
          g.rect(40, 18, 2, 2, "#fff1a8");
          return g;
        }
        // a sled with logs or presents
        g.part((l) => {
          stroke(l, 3, 28, 40, 28, "#4a2e1a", 2);
          stroke(l, 40, 28, 45, 21, "#4a2e1a", 2);
          for (const x of [10, 22, 34]) l.rect(x, 22, 2, 6, "#6e4a2c");
          l.rect(5, 19, 36, 3, "#a87146");
          l.rect(5, 19, 36, 1, "#c99a6a");
        });
        if (n === 0) g.part((l) => {
          for (const [x, y] of [[10, 15], [18, 15], [26, 15], [34, 15], [14, 9], [22, 9], [30, 9]]) {
            ball(l, x + 0.5, y + 0.5, 4, 3.6, ramp("#a8703a"));
            ball(l, x + 0.5, y + 0.5, 2, 1.8, ["#e0b684", "#e0b684", "#e0b684"]);
          }
        });
        else g.part((l) => {
          l.rect(8, 9, 12, 10, "#3d6aa8");
          l.rect(13, 9, 2, 10, "#ffe07a");
          l.rect(21, 12, 9, 7, "#4a7a5a");
          l.rect(25, 12, 1, 7, "#ffffff");
          l.rect(31, 8, 8, 11, "#c0392f");
          l.rect(31, 13, 8, 1, "#ffffff");
        });
        for (let x = 9; x < 34; x += 1) if (hash8(x >> 1, n, 2) > 90) g.rect(x, n ? 8 : 5, 1, 2, SNOW[2]);
        return g;
      case "neon": {
        const [body, line] = [["#c23a78", "#ff5fa2"], ["#2a7f88", "#6ff0dc"], ["#5a4ab0", "#ffe07a"]][n];
        const c = ramp(body);
        for (let i = 0; i < 4; i += 1) g.rect(5 + i, 27 + i, 38 - i * 2, 1, withAlpha(line, 0.6 - i * 0.12));
        g.part((l) => {
          poly(l, [[9, 15], [16, 7], [31, 7], [40, 15]], c[1]);
          l.rect(16, 7, 15, 1, c[2]);
          poly(l, [[2, 24], [3, 16], [9, 14], [40, 14], [46, 18], [46, 24]], c[1]);
          l.rect(5, 15, 38, 1, c[2]);
          l.rect(2, 22, 44, 2, c[0]);
        });
        poly(g, [[12, 14], [17, 9], [23, 9], [23, 14]], "#1a2244");
        poly(g, [[25, 14], [25, 9], [30, 9], [36, 14]], "#1a2244");
        stroke(g, 14, 13, 18, 9, "#8fb4ff");
        stroke(g, 27, 13, 30, 10, "#8fb4ff");
        g.rect(43, 18, 3, 2, "#fff1a8");
        g.rect(2, 17, 2, 3, "#ff4a5a");
        g.rect(6, 20, 34, 1, line);
        for (const x of [11, 36]) g.part((l) => { wheel(l, x + 0.5, 25, 4.4, "#16121f", line); });
        return g;
      }
      case "rust": {
        const c = ramp(["#8f4a1c", "#5f6a74", "#7a7a3a"][n]);
        g.part((l) => {
          l.rect(31, 6, 11, 17, c[1]);
          l.rect(31, 6, 11, 1, c[2]);
          l.rect(41, 13, 5, 10, c[1]);
          l.rect(41, 13, 5, 1, c[2]);
          l.rect(2, 20, 44, 4, "#3a3f47");
        });
        g.part((l) => { l.rect(2, 11, 28, 10, "#6b5238"); for (let x = 5; x < 30; x += 6) l.rect(x, 11, 1, 10, "#4a3826"); l.rect(2, 11, 28, 1, "#93714e"); });
        g.part((l) => {
          ball(l, 9, 8, 5, 4, ["#50545c", "#8b919b", "#c9ced4"], 1.2, n);
          ball(l, 17, 7, 6, 4.6, ["#5a3018", "#a8501e", "#e08a4a"], 1.2, n + 2);
          ball(l, 25, 8.5, 4, 3.4, ["#3a3f47", "#6b7079", "#aab1ba"], 1.2, n + 4);
        });
        g.rect(34, 9, 6, 5, "#ffb54d");
        g.rect(34, 9, 2, 2, "#fff1a8");
        g.rect(44, 16, 2, 3, "#ffcf4d");
        g.rect(35, 17, 4, 3, mix(c[1], "#c96a30", 0.6));
        for (const x of [8, 18, 38]) g.part((l) => wheel(l, x + 0.5, 25, 4.8, "#1f1a1c", "#8a6a4a"));
        return g;
      }
      case "harbor":
        if (n === 1) { // a forklift
          g.part((l) => {
            l.rect(14, 5, 14, 2, "#3d4650");
            l.rect(14, 5, 2, 13, "#3d4650");
            l.rect(27, 5, 2, 13, "#3d4650");
            l.rect(9, 15, 22, 9, "#ffb52e");
            l.rect(9, 15, 22, 2, "#ffd98a");
            l.rect(9, 22, 22, 2, "#c97a10");
            l.rect(8, 13, 7, 8, "#e0911a");
          });
          g.part((l) => { l.rect(32, 3, 3, 23, "#4a5560"); l.rect(32, 3, 1, 23, "#8b9698"); l.rect(34, 25, 12, 2, "#4a5560"); });
          g.part((l) => { block(l, 36, 13, 11, 12, 3, ramp("#b89a6a")); });
          for (const x of [13, 27]) g.part((l) => wheel(l, x + 0.5, 25, 4, "#1f2328", "#9aa6a4"));
          return g;
        }
        g.part((l) => {
          const c = ramp(n ? "#3f8a6a" : "#f2f7f8", 0.24, 0.6);
          l.rect(2, 6, 33, 18, c[1]);
          l.rect(2, 6, 33, 2, c[2]);
          poly(l, [[35, 6], [40, 8], [46, 16], [46, 24], [35, 24]], c[1]);
          l.rect(2, 21, 44, 3, n ? c[0] : "#2f5fb3");
        });
        poly(g, [[36, 9], [39, 9], [43, 15], [36, 15]], "#58b0c8");
        g.rect(37, 10, 1, 4, "#bfe6f5");
        g.part((l) => { l.rect(8, 11, 16, 7, n ? "#f2f7f8" : "#ffcf4d"); });
        word(g, n ? "ICE" : "FISH", 16.5, 12, "#234a8e");
        g.rect(44, 18, 2, 2, "#fff1a8");
        for (const x of [10, 37]) g.part((l) => wheel(l, x + 0.5, 25, 4.4, "#1f2328", "#aab4b6"));
        return g;
      case "orbit": {
        const c = ["#f08a3c", "#3d7bd9", "#4fae7a"][n];
        g.part((l) => { l.rect(3, 16, 42, 7, "#dfe2ea"); l.rect(3, 16, 42, 1, "#ffffff"); l.rect(3, 21, 42, 2, "#9a9fb0"); l.rect(3, 18, 42, 2, c); });
        g.part((l) => ball(l, 33, 14, 9.5, 8, ["#3d7bb0", "#8fe3ff", "#e8fbff"]));
        g.part((l) => { l.rect(5, 9, 16, 7, "#c9cdd8"); l.rect(5, 9, 16, 1, "#ffffff"); l.rect(7, 11, 4, 3, "#4a4f62"); l.rect(13, 11, 4, 3, "#4a4f62"); });
        stroke(g, 8, 8, 8, 2, "#8f95a6");
        g.part((l) => ball(l, 8.5, 2.5, 1.8, 1.8, ramp("#ff5a4a")));
        for (const x of [8, 23, 39]) g.part((l) => wheel(l, x + 0.5, 25, 4.4, "#3a3f4e", "#c9cdd8"));
        return g;
      }
      default:
        if (n === 1) { // a covered wagon
          g.part((l) => { l.rect(6, 17, 34, 6, "#a8703a"); l.rect(6, 17, 34, 1, "#c99355"); l.rect(40, 20, 7, 1, "#6b4226"); });
          g.part((l) => {
            for (let x = 6; x < 40; x += 1) {
              const k = (x - 23) / 17;
              const top = Math.round(4 + k * k * 5);
              l.rect(x, top, 1, 17 - top, (x - 6) % 8 === 0 ? "#cdb994" : x > 32 ? "#d9c7a2" : "#f6ead0");
            }
          });
          for (const x of [13, 33]) g.part((l) => spoked(l, x + 0.5, 23.5, 5.6));
          return g;
        }
        g.part((l) => {
          l.rect(5, 14, 32, 8, "#a8703a");
          l.rect(5, 14, 32, 1, "#d2995c");
          l.rect(5, 18, 32, 1, "#7a4a26");
          stroke(l, 36, 19, 47, 24, "#7a4a26", 2);
          for (let x = 11; x < 36; x += 6) l.rect(x, 14, 1, 8, "#7a4a26");
        });
        g.part((l) => {
          if (n === 0) ball(l, 20, 11, 14, 6.4, ["#b5862a", "#e0b23f", "#f7dc83"], 1.1, 3);
          else for (let i = 0; i < 7; i += 1) ball(l, 8 + i * 4.4, 12 - (i & 1) * 3, 3.6, 3.4, ramp(["#e0862a", "#d86a1e"][i & 1]));
        });
        g.part((l) => spoked(l, 16.5, 22.5, 6.6));
        return g;
    }
  },
});

// ---------------------------------------------------------------- a prop as a drawable

// How many different pictures there are of each prop, and how many frames move (0 or 1: it stands still).
const ART = {
  tree: { looks: TREE_LOOKS, draw: (g, b, look, frame) => treeArt(g, b, look, frame, false), frames: { neon: 3 } },
  bigtree: { looks: TREE_LOOKS, draw: (g, b, look, frame) => treeArt(g, b, look, frame, true), frames: { neon: 3 } },
  bush: { looks: { meadow: 3, sand: 2, snow: 3, neon: 2, rust: 2, harbor: 4, orbit: 3 } },
  rock: { looks: 4 },
  flowers: { looks: 4 },
  lamp: { looks: { snow: 1, rust: 1 }, or: 2, flips: { sand: 1, neon: 1, rust: 1, harbor: 1 } },
  bench: { looks: { snow: 1, rust: 1 }, or: 2, flips: { snow: 1 } },
  bin: { looks: { meadow: 1, rust: 1 }, or: 2, frames: { rust: 4 } },
  crate: { looks: 3 },
  crates: { looks: 3, flips: 1 },
  barrel: { looks: { meadow: 1, sand: 1, snow: 1 }, or: 2 },
  hydrant: { looks: { meadow: 1, sand: 1, rust: 1 }, or: 2 },
  planter: { looks: 3, flips: { snow: 1 } },
  bollard: { looks: { rust: 1 }, or: 2 },
  fence: { looks: { orbit: 2, neon: 2, harbor: 2 }, or: 3 },
  fencev: { looks: { orbit: 2, neon: 2, rust: 1 }, or: 3 },
  stall: { looks: 3, frames: { neon: [0, 1, 0, 0], snow: 4 } },
  fountain: { looks: { meadow: 1, sand: 1, snow: 1, rust: 1, harbor: 1, orbit: 1 }, or: 2, frames: { snow: 1 }, moving: 4 },
  statue: { looks: 2 },
  billboard: { looks: 3, frames: { neon: 4 } },
  landmark: { looks: 2, frames: { meadow: 6, sand: 4, snow: 8, neon: 12, rust: 4, harbor: 6, orbit: 8 } },
  boat: { looks: 3, frames: { snow: 1 }, moving: 2, slow: 2, flips: 1 },
  parked: { looks: 3, flips: 1 },
};
const per = (value, biome, other) => (typeof value === "number" ? value : value?.[biome] ?? other);
export const FRAME_RATE = 4;
const frameAt = (t, frames, slow = 1) => (frames > 1 && Number.isFinite(t) ? Math.floor((Math.max(0, t) * FRAME_RATE) / slow) % frames : 0);

function propLook(kind, biome, prop) {
  const art = ART[kind];
  const looks = per(art.looks, biome, art.or ?? 1);
  const pick = Math.abs(Math.trunc(Number(prop.variant) || 0)) + (Math.abs(Math.trunc(Number(prop.seed) || 0)) >>> 3);
  return { look: pick % looks, flip: Boolean(prop.flip && per(art.flips, biome, 0)) };
}

// A few pictures are asked for again and again (every tree of a forest): keep the painted pixels.
export const pictures = new Map();
export function kept(key, paint) {
  let g = pictures.get(key);
  if (!g) {
    g = paint();
    if (pictures.size > 900) pictures.clear();
    pictures.set(key, g);
  }
  return g;
}
export function propPicture(kind, biome, look, frame) {
  return kept(`${kind}:${biome.name}:${look}:${frame}`, () => {
    const { w, h } = PROPS[kind];
    const g = picture(w, h);
    (ART[kind].draw ?? SMALL[kind] ?? BIG[kind])(g, biome, look, frame);
    return g;
  });
}

export function propDrawable(prop, world, t = 0) {
  const biome = biomeOf(world);
  const size = PROPS[prop?.kind] ?? { w: prop?.w || TILE, h: prop?.h || TILE, solid: null };
  const { x = 0, y = 0 } = prop ?? {};
  const base = { x, y, w: size.w, h: size.h, sortY: y + (size.solid ? size.solid.y + size.solid.h : size.h - 2), layer: 1 };
  if (!ART[prop?.kind]) return { ...base, key: `prop:none:${size.w}x${size.h}`, paint: (s) => box(s, 0, 0, size.w, size.h, "#6b7079") };
  const { kind } = prop;
  const art = ART[kind];
  const { look, flip } = propLook(kind, biome.name, prop);
  // the frames of two neighbours run apart
  const order = per(art.frames, biome.name, art.moving ?? 1); // how many frames, or which ones in which order
  const frames = Array.isArray(order) ? order.length : order;
  const step = frameAt(frames > 1 ? t + (Math.abs(Math.trunc(Number(prop.seed) || 0)) % 7) / 4 : 0, frames, art.slow);
  const frame = Array.isArray(order) ? order[step] : step;
  return {
    ...base,
    // flowers, boats and what lies flat never cover anybody
    layer: kind === "boat" || kind === "flowers" ? 0.5 : 1,
    key: `prop:${biome.name}:${kind}:${look}:${flip ? 1 : 0}:${frame}`,
    paint: (s) => {
      const g = propPicture(kind, biome, look, frame);
      blit(s, g.data, g.w, g.h, 0, 0, { flip });
    },
  };
}
