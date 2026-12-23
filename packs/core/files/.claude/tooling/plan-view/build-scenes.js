// Loxper world: the places a finished build is shown in, seen from the side: one for each environment, as small as a
// card or as big as the screen. Pure painting on a Surface (world-art.js); the same size always gives the same picture.

import { OUTLINE, mix, noise, withAlpha } from "./world-art.js";
import { BIOMES } from "./city-kit.js";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Bands of colour that melt into each other in dots, never in a smooth blur.
function sky(g, stops, to) {
  const steps = stops.length - 1;
  for (let y = 0; y < to; y += 1) {
    const at = (y / Math.max(1, to - 1)) * steps;
    const i = Math.min(steps - 1, Math.floor(at));
    const part = at - i;
    // each pair of colours: a plain stretch, a dotted one, a plain one
    const k = Math.max(0, Math.min(1, (part - 0.3) / 0.4));
    if (k === 0 || k === 1) g.rect(0, y, g.w, 1, stops[k ? i + 1 : i]);
    else for (let x = 0; x < g.w; x += 1) g.px(x, y, (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 < k ? stops[i + 1] : stops[i]);
  }
}

const wave = (x, seed, long) => 0.5 + 0.5 * Math.sin(x / long + seed * 7.1) * Math.cos(x / (long * 2.3) + seed * 3.7);
// A far line of hills: height(x) from 0 to 1, a lighter rim on top.
function ridge(g, base, high, color, height, rim = null) {
  for (let x = 0; x < g.w; x += 1) {
    const h = Math.max(1, Math.round(high * height(x)));
    g.rect(x, base - h, 1, h, color);
    if (rim) g.px(x, base - h, rim);
  }
}
// Straight slopes between peaks, for mountains and dunes with an edge.
const peaks = (seed, long) => (x) => {
  const i = Math.floor(x / long);
  const [a, b] = [noise(i, seed, 5), noise(i + 1, seed, 5)];
  const k = x / long - i;
  return 0.25 + 0.75 * (i % 2 ? a * (1 - k) + 0.05 * k : 0.05 * (1 - k) + b * k);
};

function blob(g, cx, cy, rx, ry, color, low = ry) {
  for (let y = -Math.ceil(ry); y <= low; y += 1) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2)));
    g.rect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1, color);
  }
}
function cloud(g, x, y, r, light, shade) {
  blob(g, x, y, r, Math.max(1, Math.round(r * 0.32)), light);
  blob(g, x - r * 0.35, y - r * 0.28, r * 0.42, r * 0.36, light);
  blob(g, x + r * 0.3, y - r * 0.2, r * 0.36, r * 0.3, light);
  g.rect(Math.round(x - r * 0.8), Math.round(y + r * 0.3), Math.round(r * 1.6), 1, shade);
}
const spread = (g, every, seed, paint) => {
  const n = Math.max(1, Math.round(g.w / every));
  for (let i = 0; i < n; i += 1) paint(Math.round(((i + 0.15 + noise(i, seed, 1) * 0.7) / n) * g.w), noise(i, seed, 2), i);
};
const ground = (g, gy, [base, alt, dark, light], seed) => {
  g.rect(0, gy, g.w, g.h - gy, base);
  g.rect(0, gy, g.w, 1, light);
  for (let y = gy + 2; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
    const n = noise(x >> 2, (y + (x % 3)) >> 1, seed);
    if (n > 0.9) g.px(x, y, alt);
    else if (n < 0.035) g.px(x, y, dark);
  }
};

// Each: (g, gy, u) → the whole view. gy: the line the build stands on; u: how big things are (1 on a card, 2 or 3 on a
// screen).
const SCENES = {
  meadow(g, gy, u) {
    sky(g, ["#6db7e6", "#97d2f1", "#c9ebf4", "#eef7e6"], gy);
    spread(g, 60 * u, 3, (x, n) => cloud(g, x, gy * (0.16 + n * 0.3), (7 + n * 6) * u, "#ffffff", "#d3e9f2"));
    ridge(g, gy, 26 * u, "#9cc9b2", (x) => 0.35 + 0.65 * wave(x, 1, 21 * u));
    ridge(g, gy, 17 * u, "#7fb56f", (x) => 0.3 + 0.7 * wave(x, 4, 15 * u), "#95c67f");
    spread(g, 15 * u, 6, (x, n) => {
      const h = Math.round((6 + n * 4) * u);
      const y = gy - Math.round(3 * u);
      g.rect(x, y - h + Math.round(2 * u), Math.max(1, Math.round(u)), h, "#6b4a30");
      blob(g, x, y - h, 3 * u, 3 * u, n > 0.5 ? "#4f8f43" : "#5b9c48");
      blob(g, x - u, y - h - u, 1.5 * u, 1.4 * u, n > 0.5 ? "#69a854" : "#79b45e");
    });
    ridge(g, gy, 4 * u, "#62a34d", (x) => 0.5 + 0.5 * wave(x, 9, 9 * u), "#7dbb60");
    ground(g, gy, BIOMES.meadow.ground, 7);
    spread(g, 7, 12, (x, n, i) => {
      const y = gy + 3 + Math.floor(n * Math.max(1, g.h - gy - 5));
      if (i % 3) for (const [dx, dy] of [[0, 0], [0, -1], [2, 0], [2, -1], [1, 0]]) g.px(x + dx, y + dy, dy ? "#8cc665" : "#3f7a30");
      else g.px(x, y, ["#ffffff", "#f2c53d", "#e2609a"][i % 9 / 3 | 0]), g.px(x, y + 1, "#3f7a30");
    });
  },
  sand(g, gy, u) {
    sky(g, ["#e98a4e", "#f3ad62", "#f9d08a", "#fdecc0"], gy);
    blob(g, g.w * 0.78, gy * 0.36, 8 * u, 8 * u, "#fff0c4");
    blob(g, g.w * 0.78, gy * 0.36, 6 * u, 6 * u, "#fffbe6");
    ridge(g, gy, 22 * u, "#e2a869", (x) => 0.3 + 0.7 * wave(x, 2, 26 * u), "#eebc82");
    // the town far away: walls, a few domes, a tower
    spread(g, 13 * u, 8, (x, n, i) => {
      if (Math.abs(x - g.w / 2) > g.w * 0.46) return;
      const w = Math.round((5 + n * 5) * u);
      const h = Math.round((4 + n * 7) * u);
      const y = gy - 5 * u;
      g.rect(x, Math.round(y - h), w, h + 6 * u, "#cf9355");
      g.rect(x, Math.round(y - h), Math.max(1, Math.round(u)), h, "#e0a868");
      if (i % 2) blob(g, x + w / 2 - 0.5, y - h, w * 0.42, w * 0.46, i % 4 === 1 ? "#5c9fa6" : "#c2703f", 0);
      else for (let k = 0; k < w; k += 2 * u) g.rect(x + k, Math.round(y - h - u), Math.max(1, Math.round(u)), Math.max(1, Math.round(u)), "#cf9355");
      g.rect(Math.round(x + w / 2), Math.round(y - h / 2), Math.max(1, Math.round(u)), Math.round(2 * u), "#7a4a26");
    });
    ridge(g, gy, 8 * u, "#dcae68", (x) => 0.25 + 0.75 * wave(x, 5, 17 * u), "#f0ca8a");
    for (const [x, h] of [[0.08, 17], [0.93, 14]]) {
      const px = Math.round(g.w * x);
      for (let k = 0; k < h * u; k += 1) g.rect(Math.round(px + Math.sin(k / (7 * u)) * 1.5 * u), gy - k, Math.max(1, Math.round(1.4 * u)), 1, k % (3 * u) < u ? "#7a5230" : "#94683e");
      const top = gy - h * u;
      for (const [dx, dy] of [[-1, 0.15], [-0.75, -0.55], [0.1, -0.8], [0.8, -0.5], [1, 0.2]]) for (let k = 0; k < 7 * u; k += 1) {
        const f = k / (7 * u);
        g.rect(Math.round(px + 1.5 * u + dx * k), Math.round(top + dy * k * (1 - f) + f * f * 4 * u), Math.max(1, Math.round(1.4 * u)), Math.max(1, Math.round((1 - f * 0.6) * 1.6 * u)), k % 3 ? "#5f8a3c" : "#78a24a");
      }
    }
    ground(g, gy, BIOMES.sand.ground, 5);
    for (let y = gy + 4; y < g.h; y += 5) for (let x = 0; x < g.w; x += 1) if (Math.sin(x / 9 + y) > 0.2 && noise(x >> 3, y, 4) > 0.45) g.px(x, y + Math.round(Math.sin(x / 7 + y)), "#c9a160");
  },
  snow(g, gy, u) {
    sky(g, ["#7fa9d6", "#a9c9e8", "#cfe1f1", "#eef5fb"], gy);
    const far = peaks(3, 19 * u);
    ridge(g, gy, 44 * u, "#8ba4c4", far);
    for (let x = 0; x < g.w; x += 1) {
      const h = Math.round(44 * u * far(x));
      const cap = Math.round(Math.max(0, h - 20 * u) * 0.75 + noise(x >> 1, 2, 7) * 3 * u);
      if (h > 17 * u) g.rect(x, gy - h, 1, cap, far(x + 1) > far(x) ? "#ffffff" : "#d8e4f1");
    }
    ridge(g, gy, 14 * u, "#c3d3e5", (x) => 0.4 + 0.6 * wave(x, 6, 18 * u), "#e4edf6");
    spread(g, 9 * u, 5, (x, n) => {
      const h = Math.round((8 + n * 7) * u);
      const y = gy - Math.round(2 * u);
      for (let k = 0; k < h; k += 1) {
        const w = Math.max(0, Math.round(((k % (4 * u)) / (4 * u) + k / h) * 1.7 * u));
        g.rect(x - w, y - h + k, w * 2 + 1, 1, k % (4 * u) < 1.4 * u ? "#f4f8fc" : n > 0.5 ? "#41685f" : "#4f7a6c");
      }
      g.rect(x, y, 1, 2 * u, "#4a2e1a");
    });
    ground(g, gy, BIOMES.snow.ground, 9);
    ridge(g, gy + 1, 3 * u, "#f4f8fc", (x) => 0.3 + 0.7 * wave(x, 8, 8 * u), "#ffffff");
    spread(g, 5, 21, (x, n, i) => {
      const y = Math.floor(noise(i, 9, 3) * g.h);
      g.rect(x, y, n > 0.8 && u > 1 ? 2 : 1, n > 0.8 && u > 1 ? 2 : 1, y > gy ? "#c9d4e3" : "#ffffff");
    });
  },
  neon(g, gy, u) {
    sky(g, ["#0b0920", "#1b1140", "#3a1c5e", "#7a2f7c"], gy);
    spread(g, 11, 4, (x, n, i) => g.px(x, Math.floor(noise(i, 5, 8) * gy * 0.45), n > 0.6 ? "#cfd6ff" : "#7d78b8"));
    for (const [layer, tone, long, high] of [[1, "#2a1a50", 11, 48], [2, "#1c1238", 14, 34]]) {
      let x = -4;
      for (let i = 0; x < g.w; i += 1) {
        const w = Math.round((long * (0.7 + noise(i, layer, 6) * 0.7)) * u);
        const h = Math.round(high * (0.35 + noise(i, layer, 7) * 0.65) * u);
        g.rect(x, gy - h, w, h, tone);
        g.rect(x, gy - h, 1, h, mix(tone, "#8a6ad0", 0.25));
        for (let wy = gy - h + 3; wy < gy - 3; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
          const lit = noise(wx, wy, layer);
          if (lit > 0.66) g.rect(wx, wy, 1, 2, lit > 0.95 ? "#ff5fa2" : lit > 0.9 ? "#6ff0dc" : mix(tone, "#ffe07a", layer === 1 ? 0.45 : 0.8));
        }
        if (layer === 2 && noise(i, 3, 9) > 0.45) {
          const c = ["#ff5fa2", "#6ff0dc", "#a77bff", "#ffb02e"][i % 4];
          const sh = Math.round(9 * u);
          g.rect(x + w - Math.round(3 * u), gy - h + Math.round(5 * u), Math.max(2, Math.round(2 * u)), sh, c);
          g.rect(x + w - Math.round(3 * u) - 1, gy - h + Math.round(5 * u) - 1, Math.max(2, Math.round(2 * u)) + 2, sh + 2, withAlpha(c, 0.22));
        }
        if (noise(i, layer, 12) > 0.6) g.rect(x + Math.round(w / 2), gy - h - Math.round(5 * u), 1, Math.round(5 * u), tone), g.px(x + Math.round(w / 2), gy - h - Math.round(5 * u), "#ff5a6a");
        x += w + (layer === 1 ? 0 : Math.round(noise(i, 8, 2) * 5 * u));
      }
    }
    // the wet street gives the light back
    g.rect(0, gy, g.w, g.h - gy, "#211c3a");
    g.rect(0, gy, g.w, 1, "#6ff0dc");
    for (let x = 0; x < g.w; x += 1) {
      const c = ["#ff5fa2", "#6ff0dc", "#a77bff", "#ffb02e"][Math.floor(noise(x >> 4, 2, 3) * 4)];
      const long = noise(x, 6, 4) * (g.h - gy);
      if (noise(x >> 1, 4, 4) > 0.55) for (let y = 2; y < long; y += 2) g.px(x, gy + y, withAlpha(c, 0.34 * (1 - y / (g.h - gy))));
    }
  },
  rust(g, gy, u) {
    sky(g, ["#2c140b", "#5e2c14", "#a2541f", "#e59a45"], gy);
    blob(g, g.w * 0.22, gy * 0.62, 7 * u, 7 * u, "#f7c46a");
    spread(g, 44 * u, 7, (x, n) => cloud(g, x, gy * (0.14 + n * 0.26), (9 + n * 8) * u, "#6d3a20", "#4a2413"));
    ridge(g, gy, 16 * u, "#7c431f", (x) => 0.35 + 0.65 * wave(x, 3, 14 * u));
    spread(g, 21 * u, 9, (x, n, i) => {
      const w = Math.round((4 + n * 3) * u);
      const h = Math.round((22 + n * 20) * u);
      g.rect(x, gy - h, w, h, "#3a1d10");
      g.rect(x, gy - h, Math.max(1, Math.round(u)), h, "#6b3819");
      g.rect(x - 1, gy - h, w + 2, Math.max(1, Math.round(1.6 * u)), "#56301a");
      for (let k = 0; k < 5; k += 1) blob(g, x + w / 2 + k * k * 1.1 * u, gy - h - (3 + k * 3.4) * u, (1.6 + k * 0.9) * u, (1.2 + k * 0.7) * u, k > 2 ? "#7a4526" : "#5a3220");
      if (i % 2) g.rect(x, gy - Math.round(h * 0.6), w, Math.max(1, Math.round(1.6 * u)), "#c96a30");
    });
    // sheds with saw-tooth roofs, their windows lit
    spread(g, 25 * u, 14, (x, n) => {
      const w = Math.round((15 + n * 6) * u);
      const h = Math.round((8 + n * 3) * u);
      g.rect(x - w / 2 | 0, gy - h, w, h, "#4a2614");
      for (let k = 0; k < w; k += Math.round(5 * u)) for (let r = 0; r < 4 * u; r += 1) g.rect((x - w / 2 | 0) + k, gy - h - r, Math.max(1, Math.round(5 * u - r * 1.25)), 1, r > 3 * u ? "#8a4a22" : "#5a2f18");
      for (let k = 2 * u; k < w - 3 * u; k += 4 * u) g.rect(Math.round((x - w / 2 | 0) + k), Math.round(gy - h * 0.62), Math.max(1, Math.round(2 * u)), Math.max(1, Math.round(2 * u)), noise(k, x, 3) > 0.35 ? "#ffb54d" : "#7c431f");
    });
    ground(g, gy, BIOMES.rust.ground, 3);
    spread(g, 12, 19, (x, n, i) => {
      const y = gy + 4 + Math.floor(n * Math.max(1, g.h - gy - 7));
      if (i % 3 === 0) g.rect(x, y, 4, 1, "#8b919b"), g.rect(x, y + 1, 4, 1, "#50545c");
      else if (i % 3 === 1) g.rect(x, y, 2, 2, "#a8501e"), g.px(x, y, "#c96a30");
      else g.px(x, y, "#ffb54d");
    });
  },
  harbor(g, gy, u) {
    const sea = gy - Math.round(20 * u);
    sky(g, ["#6fb8da", "#9ed4e8", "#cbeaf0", "#f3f6e4"], sea);
    spread(g, 70 * u, 6, (x, n) => cloud(g, x, sea * (0.2 + n * 0.35), (8 + n * 7) * u, "#ffffff", "#cfe6ee"));
    ridge(g, sea, 9 * u, "#86b3bd", (x) => Math.max(0, wave(x, 2, 30 * u) - 0.35) * 1.4);
    g.rect(0, sea, g.w, gy - sea, "#2b84a3");
    for (let y = sea; y < gy; y += 1) for (let x = 0; x < g.w; x += 1) {
      const n = noise((x + y * 3) >> 2, y, 6);
      if (n > 0.88) g.px(x, y, "#58b0c8");
      else if (n < 0.08) g.px(x, y, "#1f6f8f");
    }
    g.rect(0, sea, g.w, 1, "#bfe6ee");
    // a lighthouse, two boats, gulls
    const lx = Math.round(g.w * 0.13);
    const lh = Math.round(26 * u);
    blob(g, lx, sea + u, 8 * u, 3 * u, "#5d6b70");
    for (let k = 0; k < lh; k += 1) {
      const half = (2 + (k / lh) * 1.6) * u;
      g.rect(Math.round(lx - half), Math.round(sea - lh + k), Math.round(half * 2), 1, Math.floor(k / (5 * u)) % 2 ? "#d94b3a" : "#f7f4ea");
    }
    g.rect(Math.round(lx - 2 * u), Math.round(sea - lh - 4 * u), Math.round(4 * u), Math.round(4 * u), "#ffe07a");
    g.rect(Math.round(lx - 3 * u), Math.round(sea - lh - 5 * u), Math.round(6 * u), Math.max(1, Math.round(u)), "#2c3e60");
    for (const [x, y, c] of [[0.86, 6, "#f7f4ea"], [0.7, 3, "#f2b92e"]]) {
      const bx = Math.round(g.w * x);
      const by = Math.round(sea + y * u);
      for (let k = 0; k < 11 * u; k += 1) g.rect(bx, by - Math.round(11 * u) + k, Math.max(1, Math.round((k / 11) * 6)), 1, c);
      g.rect(bx - Math.max(1, Math.round(u)), by - Math.round(11 * u), Math.max(1, Math.round(u)), Math.round(11 * u), "#5e3a20");
      for (let k = 0; k < 2 * u; k += 1) g.rect(Math.round(bx - 5 * u + k), by + k, Math.round(12 * u - k * 2), 1, "#7a3b2a");
    }
    spread(g, 50 * u, 17, (x, n) => {
      const y = Math.round(sea * (0.35 + n * 0.4));
      for (const [dx, dy] of [[-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1]]) g.px(x + dx, y + dy, "#46606b");
    });
    // the quay
    g.rect(0, gy, g.w, g.h - gy, "#a08c6c");
    for (let y = gy; y < g.h; y += 5) {
      g.rect(0, y, g.w, 1, y === gy ? "#d2bd96" : "#74634a");
      for (let k = 0; k * 31 < g.w; k += 1) g.rect(Math.round(k * 31 + noise(y, k, 2) * 20), y, 1, 5, "#74634a");
    }
    spread(g, 64 * u, 23, (x) => {
      g.rect(x, gy - Math.round(3 * u), Math.round(3 * u), Math.round(5 * u), "#3d4650");
      g.rect(x - 1, gy - Math.round(4 * u), Math.round(3 * u) + 2, Math.max(1, Math.round(1.4 * u)), "#59636e");
    });
  },
  orbit(g, gy, u) {
    g.rect(0, 0, g.w, gy, "#05050d");
    for (let i = 0; i < (g.w * gy) / 90; i += 1) {
      const n = noise(i, 3, 1);
      const [x, y] = [Math.floor(noise(i, 1, 7) * g.w), Math.floor(noise(i, 2, 8) * gy)];
      g.px(x, y, n > 0.9 ? "#ffffff" : n > 0.6 ? "#8d93b8" : "#3f4468");
      if (n > 0.975) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.px(x + dx, y + dy, "#5d6390");
    }
    // the Earth, lit from the left
    const [ex, ey, r] = [g.w * 0.8, gy * 0.3, 12 * u];
    for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) {
      if (x * x + y * y > r * r) continue;
      const land = Math.sin((x + 3) / (3.1 * u)) + Math.cos((y - x * 0.4) / (3.4 * u)) + noise((x + 99) >> 1, (y + 99) >> 1, 5) * 0.7;
      const white = Math.sin((y + x * 0.25) / (2.1 * u)) > 0.72 || y < -r * 0.84;
      const night = (x * 0.8 + y * 0.35) / r;
      const base = white ? "#f4f8fc" : land > 0.95 ? "#5fa65a" : "#3a7fd0";
      g.px(Math.round(ex + x), Math.round(ey + y), night > 0.42 ? mix(base, "#070716", 0.82) : night > 0.22 ? mix(base, "#070716", 0.4) : base);
    }
    ridge(g, gy, 15 * u, "#4d515f", (x) => 0.2 + 0.8 * peaks(6, 15 * u)(x), "#7d8290");
    ridge(g, gy, 7 * u, "#6d717e", (x) => 0.3 + 0.7 * wave(x, 5, 12 * u), "#9a9eac");
    // the base: domes with lit windows, a mast
    for (const [x, size] of [[0.1, 8], [0.2, 5], [0.9, 6]]) {
      const cx = Math.round(g.w * x);
      for (let y = 0; y <= size * u; y += 1) {
        const half = Math.round(Math.sqrt(Math.max(0, (size * u) ** 2 - y * y)));
        g.rect(cx - half, gy - y, half * 2, 1, "#c3c8d4");
        g.rect(cx - half, gy - y, Math.max(1, Math.round(half * 0.6)), 1, "#eef1f7");
      }
      for (let k = -1; k <= 1; k += 1) g.rect(Math.round(cx + k * size * 0.5 * u), Math.round(gy - size * 0.45 * u), Math.max(1, Math.round(u)), Math.max(1, Math.round(1.4 * u)), "#ffd873");
      g.rect(cx - Math.round(size * u), gy - Math.max(1, Math.round(u)), Math.round(size * 2 * u), Math.max(1, Math.round(u)), "#f08a3c");
    }
    ground(g, gy, BIOMES.orbit.ground, 11);
    spread(g, 26, 8, (x, n) => {
      const y = gy + 5 + Math.floor(n * Math.max(1, g.h - gy - 8));
      const w = 4 + Math.round(n * 7);
      blob(g, x, y, w, Math.max(1, Math.round(w * 0.3)), "#6d717e");
      blob(g, x, y + 1, w - 1, Math.max(1, Math.round(w * 0.24)), "#7a7f8d");
      g.rect(x - w + 1, y + Math.max(1, Math.round(w * 0.3)) + 1, w * 2 - 2, 1, "#a6aab6");
    });
  },
};

// The whole view. ground: how far from the top the build stands.
export function paintScene(s, biome, ground) {
  const paint = SCENES[biome] ?? SCENES.meadow;
  paint(s, Math.round(ground), Math.max(1, Math.min(2.6, ground / 78)));
}

// The stone a finished build stands on, in the place's own paving; `gold` when it deserves a rim.
export function paintPlinth(s, biome, cx, y, wide, high) {
  const [base, alt, joint] = (BIOMES[biome] ?? BIOMES.meadow).plaza;
  const x = Math.round(cx - wide / 2);
  s.rect(x - 1, y - 1, wide + 2, high + 2, OUTLINE);
  s.rect(x, y, wide, high, base);
  s.rect(x, y, wide, 1, mix(base, "#ffffff", 0.45));
  s.rect(x, y + high - Math.max(1, Math.floor(high / 3)), wide, Math.max(1, Math.floor(high / 3)), alt);
  for (let k = x + 9; k < x + wide - 3; k += 14) s.rect(k, y + 1, 1, high - 1, joint);
  s.rect(x, y + high, wide, 1, mix(joint, OUTLINE, 0.4));
}

// The blue paper an unfinished one is still drawn on.
export function paintPaper(s) {
  s.rect(0, 0, s.w, s.h, "#1d3f7a");
  for (let x = 4; x < s.w; x += 8) s.rect(x, 0, 1, s.h, (x - 4) % 40 ? "#24498a" : "#2d5899");
  for (let y = 4; y < s.h; y += 8) s.rect(0, y, s.w, 1, (y - 4) % 40 ? "#24498a" : "#2d5899");
  for (let y = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1) {
    const edge = Math.min(x, y, s.w - 1 - x, s.h - 1 - y);
    if (edge < 10 && noise(x, y, 5) > 0.35 + edge / 14) s.px(x, y, "#17346a");
  }
}
