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
    const NEONS = ["#ff5fa2", "#6ff0dc", "#a77bff", "#ffb02e"];
    const px = (n) => Math.max(1, Math.round(n * u));
    sky(g, ["#0b0a1c", "#1a1440", "#43246a", "#8f3a80"], gy);
    for (let i = 0; i < (g.w * gy) / 420; i += 1) g.px(Math.floor(noise(i, 1, 7) * g.w), Math.floor(noise(i, 2, 8) * gy * 0.5), noise(i, 3, 1) > 0.7 ? "#e8e0ff" : "#6a5a9a");
    // a moon as wide as a street, with haze in front of it
    const [mx, my] = [g.w * 0.74, gy * 0.36];
    blob(g, mx, my, 15 * u, 15 * u, "#b04a8c");
    blob(g, mx, my, 14 * u, 14 * u, "#f08ab4");
    blob(g, mx - 2 * u, my - 2 * u, 11 * u, 11 * u, "#ffb6cc");
    for (const [dx, dy, r] of [[-5, -4, 2.4], [3, 2, 3.2], [-2, 6, 1.8], [6, -5, 1.6]]) blob(g, mx + dx * u, my + dy * u, r * u, r * 0.8 * u, "#f08ab4");
    for (let k = 0; k < 4; k += 1) g.rect(Math.round(mx - (17 - k * 2) * u), Math.round(my + (4 + k * 3) * u), Math.round((26 + k * 4) * u), px(0.7 + k * 0.3), "#8f3a80");
    // three rows of towers, the nearer the darker, with their windows and signs
    for (const [layer, [tone, high, long, edge]] of [["#4a2a6e", 38, 11, "#6a3f8c"], ["#2c1c50", 50, 15, "#4d3a86"], ["#17122e", 34, 21, "#3a2f66"]].entries()) {
      let x = -Math.round(noise(layer, 1, 4) * 9);
      for (let i = 0; x < g.w; i += 1) {
        const w = Math.round((long * (0.7 + noise(i, layer, 6) * 0.7)) * u);
        // low in the middle, where the build stands, high at both sides
        const side = Math.min(1, Math.abs((x + w / 2) / g.w - 0.5) * 2.6);
        const h = Math.round(high * (0.3 + noise(i, layer, 7) * 0.45 + side * 0.42) * u);
        const top = gy - h;
        const cut = layer ? noise(i, layer, 15) * 0.66 : noise(i, layer, 15);
        g.rect(x, top, w, h, tone);
        g.rect(x, top, 1, h, edge);
        if (cut > 0.66) for (let k = 0; k < w / 2; k += 1) g.rect(x + k, top - Math.round(k * 0.7), w - k * 2, 1, tone); // a pointed head
        else if (cut > 0.4) { g.rect(x + Math.round(w * 0.2), top - px(4), Math.round(w * 0.55), px(4), tone); g.rect(x + Math.round(w * 0.2), top - px(4), 1, px(4), edge); }
        const [sx, sy] = [layer ? 3 : 2, layer === 2 ? 5 : 4];
        for (let wy = top + 3; wy < gy - 3; wy += sy) for (let wx = x + 2; wx < x + w - 2; wx += sx) {
          const on = noise(wx, wy, layer + 20);
          const row = noise(i, wy, 31);
          if (on > (row > 0.75 ? 0.3 : 0.7)) g.rect(wx, wy, layer === 2 ? 2 : 1, layer ? 2 : 1, mix(tone, on > 0.94 ? "#ff5fa2" : on > 0.88 ? "#6ff0dc" : "#ffe07a", [0.4, 0.62, 0.86][layer]));
        }
        if (layer && noise(i, layer, 9) > 0.42) {
          // a sign that runs down the front
          const c = NEONS[(i + layer) % 4];
          const [bx, by, bw, bh] = [x + w - px(4), top + px(5), px(2.4), Math.min(h - px(8), px(13))];
          if (bh > 4) {
            for (let k = 3; k > 0; k -= 1) g.rect(bx - k, by - k, bw + k * 2, bh + k * 2, withAlpha(c, 0.12));
            g.rect(bx, by, bw, bh, c);
            for (let k = 2; k < bh - 1; k += 3) g.rect(bx + 1, by + k, Math.max(1, bw - 2), 1, "#ffffff");
          }
        }
        if (noise(i, layer, 12) > 0.6) { const m = x + Math.round(w / 2); const t = top - Math.round(w * (cut > 0.66 ? 0.35 : 0)) - px(6); g.rect(m, t, 1, px(6), tone); g.px(m, t, "#ff5a6a"); if (layer) g.rect(m - 1, t - 1, 3, 3, withAlpha("#ff5a6a", 0.35)); }
        x += w + (layer === 1 ? 0 : Math.round(noise(i, 8, 2) * 5 * u));
      }
      // haze between the rows
      if (layer < 2) for (let y = Math.round(gy - 16 * u); y < gy; y += 1) g.rect(0, y, g.w, 1, withAlpha(layer ? "#6a2f7a" : "#a8488c", 0.05 + 0.3 * ((y - gy + 16 * u) / (16 * u))));
    }
    // a face of light over the roofs: one of the crew, as big as a house
    const [fx, fy] = [Math.round(g.w * 0.17), Math.round(gy * 0.3)];
    for (let k = 0; k < 17 * u; k += 1) g.rect(Math.round(fx - (1 + k * 0.42)), Math.round(fy + 9 * u + k), Math.round(2 + k * 0.84), 1, withAlpha("#6ff0dc", 0.12 * (1 - k / (17 * u))));
    const face = ["...##...", "........", ".######.", "########", "#.####.#", "#.####.#", "########", "##.##.##", ".##..##."];
    face.forEach((row, j) => [...row].forEach((c, i) => { if (c === "#") for (let yy = 0; yy < px(2); yy += 1) g.rect(Math.round(fx + (i - 4) * px(2)), Math.round(fy - 9 * u + j * px(2) + yy), px(2), 1, withAlpha((j * px(2) + yy) % 3 ? "#6ff0dc" : "#c8fff4", 0.62)); }));
    // traffic in the air: lights with a tail
    for (const [k, y] of [0.2, 0.46, 0.56].entries()) spread(g, (46 + k * 14) * u, 33 + k, (x, n) => {
      const c = k % 2 ? "#ffe07a" : "#ff6a8c";
      const at = Math.round(gy * y + n * 5 * u);
      const long = px(5 + n * 6);
      for (let i = 0; i < long; i += 1) g.px(x - (k % 2 ? -i : i), at, withAlpha(c, 0.7 * (1 - i / long)));
      g.rect(x, at - 1, px(1.6), 2, "#120e24");
      g.px(x, at, "#ffffff");
    });
    // the high line, a train on it
    const line = Math.round(gy - 9 * u);
    for (let x = Math.round(g.w * 0.04); x < g.w; x += Math.round(24 * u)) { g.rect(x, line, px(2), gy - line, "#2a2348"); g.rect(x, line, 1, gy - line, "#5d538f"); }
    g.rect(0, line, g.w, px(1.6), "#3a3266");
    g.rect(0, line, g.w, 1, "#7d74b0");
    const [tx, tw] = [Math.round(g.w * 0.7), Math.round(38 * u)];
    for (let k = 0; k < 5 * u; k += 1) g.rect(Math.round(tx + Math.max(0, 5 * u - k * 1.4)), Math.round(line - 5 * u + k), tw, 1, k < u ? "#ffffff" : k > 3.6 * u ? "#ff5fa2" : "#cfcbe8");
    for (let k = 7 * u; k < tw - 2 * u; k += 4 * u) g.rect(Math.round(tx + k), Math.round(line - 4 * u), px(2.4), px(1.7), "#ffe07a");
    // the wet street gives the light back
    g.rect(0, gy, g.w, g.h - gy, "#1b1732");
    g.rect(0, gy, g.w, 1, "#6ff0dc");
    g.rect(0, gy + 1, g.w, 1, "#3a3266");
    for (let x = 0; x < g.w; x += 1) {
      const c = NEONS[Math.floor(noise(x >> 4, 2, 3) * 4)];
      const long = noise(x >> 1, 6, 4) * (g.h - gy);
      if (noise(x >> 2, 4, 4) > 0.42) for (let y = 2; y < long; y += 1) if ((x + y) % 2) g.px(x, gy + y, withAlpha(c, 0.42 * (1 - y / (g.h - gy))));
    }
    spread(g, 34, 21, (x, n) => { const y = gy + 4 + Math.floor(n * Math.max(1, g.h - gy - 7)); const w = 5 + Math.round(n * 9); g.rect(x, y, w, 1, "#5a4a8c"); g.rect(x + 2, y + 1, Math.max(1, w - 5), 1, "#8f6ac0"); });
    // rain, thin enough to look through
    for (let i = 0; i < (g.w * g.h) / 700; i += 1) { const [x, y] = [Math.floor(noise(i, 5, 3) * g.w), Math.floor(noise(i, 6, 4) * g.h)]; for (let k = 0; k < 3; k += 1) g.px(x - (k >> 1), y + k, "#b8b0e84a"); }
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
  // a hall under the mountain: lamps in the windows of the rock, a lake that glows, daylight from one hole far up
  cave(g, gy, u) {
    const px = (n) => Math.max(1, Math.round(n * u));
    sky(g, ["#0d0b12", "#1a1720", "#2a2430", "#3a2f38"], gy);
    // the far wall, in shelves; people live on every one of them
    for (const [layer, [tone, rim, low, high]] of [["#2d2630", "#43383f", 0.2, 0.52], ["#3d3236", "#5d4a48", 0.5, 0.74]].entries()) {
      for (let x = 0; x < g.w; x += 1) {
        const side = Math.abs(x / g.w - 0.5) * 2;
        const top = Math.round(gy * (high - (high - low) * side ** 1.4 - 0.05 * wave(x, 2 + layer, 9 * u)));
        g.rect(x, top, 1, gy - top, tone);
        g.px(x, top, rim);
        for (let y = top + px(9); y < gy; y += px(11)) if (noise((x / (6 * u)) | 0, y, layer) > 0.25) { g.px(x, y, rim); g.px(x, y + 1, mix(tone, "#0d0b12", 0.5)); }
      }
      spread(g, (layer ? 12 : 9) * u, 41 + layer, (x, n, i) => {
        const side = Math.abs(x / g.w - 0.5) * 2;
        const top = gy * (high - (high - low) * side ** 1.4);
        const rows = Math.floor((gy - top) / px(11));
        for (let r = 0; r < rows; r += 1) {
          if (noise(i, r, 44 + layer) < 0.45) continue;
          const y = Math.round(top + px(9) + r * px(11) - px(5));
          const [w, h] = [px(layer ? 2.4 : 1.6), px(layer ? 3.4 : 2.2)];
          if (y + h > gy - px(3)) continue;
          for (let k = 2; k > 0; k -= 1) g.rect(x - k * 2, y - k, w + k * 4, h + k * 2, withAlpha("#ffb45a", 0.1));
          g.rect(x, y + 1, w, h - 1, n > 0.7 ? "#ffd88a" : "#f0a64a");
          g.rect(x + (w > 2 ? 1 : 0), y, Math.max(1, w - 2), 1, "#ffd88a");
        }
      });
    }
    // rope bridges between the two sides
    for (const [y, dip] of [[0.42, 7], [0.6, 5]]) {
      const [a, b] = [Math.round(g.w * 0.12), Math.round(g.w * 0.88)];
      for (let x = a; x < b; x += 1) {
        const yy = Math.round(gy * y + Math.sin(((x - a) / (b - a)) * Math.PI) * dip * u);
        g.px(x, yy, "#8a6238");
        if (x % 3) g.px(x, yy + 1, "#5a3e26");
        if (x % px(5) === 0) g.rect(x, yy - px(2), 1, px(2), "#5a3e26");
        g.px(x, yy - px(2), "#6b4a2c");
        if (x % px(19) === 9) { g.rect(x - 1, yy - px(2) + 1, 3, 3, withAlpha("#ffcf6b", 0.4)); g.px(x, yy - px(2) + 2, "#fff0c0"); }
      }
    }
    // daylight comes down
    const lx = g.w * 0.6;
    for (let y = 0; y < gy; y += 1) { const half = 5 * u + y * 0.17; g.rect(Math.round(lx - half - y * 0.12), y, Math.round(half * 2), 1, withAlpha("#ffe9c0", 0.17 * (1 - (y / gy) * 0.8))); g.rect(Math.round(lx - half * 0.5 - y * 0.12), y, Math.round(half), 1, withAlpha("#ffe9c0", 0.13 * (1 - y / gy))); }
    blob(g, lx, 0, 7 * u, 3 * u, "#fff4dc");
    // the roof comes down in teeth
    spread(g, 8 * u, 51, (x, n, i) => {
      if (Math.abs(x - lx) < 9 * u) return;
      const h = (6 + n * 17) * u * (0.6 + Math.abs(x / g.w - 0.5));
      const w = (1.6 + n * 2.2) * u;
      for (let k = 0; k < h; k += 1) { const half = w * (1 - k / h) ** 0.8; g.rect(Math.round(x - half), k, Math.max(1, Math.round(half * 2)), 1, i % 2 ? "#241e27" : "#1b171f"); g.px(Math.round(x - half), k, "#4a3e46"); }
    });
    // the lake
    const lake = Math.round(gy - 6 * u);
    for (let y = lake; y < gy; y += 1) for (let x = 0; x < g.w; x += 1) {
      const n = noise((x + y * 5) >> 2, y, 6);
      g.px(x, y, n > 0.84 ? "#8affea" : n > 0.55 ? "#2f9a94" : n < 0.12 ? "#123c44" : "#1c6468");
    }
    g.rect(0, lake, g.w, 1, "#6fe0d0");
    // mushrooms as tall as houses
    for (const [x, h, r, [cap, dark, light]] of [[0.07, 27, 12, ["#2f9a90", "#1c6468", "#8affea"]], [0.17, 15, 8, ["#8a5ac8", "#5a3590", "#d0a8ff"]], [0.93, 24, 11, ["#8a5ac8", "#5a3590", "#d0a8ff"]], [0.83, 12, 7, ["#2f9a90", "#1c6468", "#8affea"]]]) {
      const cx = Math.round(g.w * x);
      const top = gy - h * u;
      for (let k = 3; k > 0; k -= 1) blob(g, cx, top + 2 * u, (r + k * 3) * u, (r * 0.7 + k * 3) * u, withAlpha(light, 0.06));
      for (let y = Math.round(top); y < gy + 2; y += 1) { const half = (1.5 + ((y - top) / (h * u)) * 1.2) * u; g.rect(Math.round(cx - half), y, Math.round(half * 2), 1, "#d8c4a8"); g.rect(Math.round(cx + half * 0.3), y, Math.max(1, Math.round(half * 0.7)), 1, "#a08a78"); }
      blob(g, cx, top + u, r * u, r * 0.66 * u, dark, Math.round(1.6 * u));
      blob(g, cx - 0.6 * u, top, (r - 1) * u, r * 0.6 * u, cap, 0);
      blob(g, cx - r * 0.34 * u, top - r * 0.26 * u, r * 0.34 * u, r * 0.14 * u, light);
      for (const [dx, dy, s] of [[0.32, -0.3, 1.3], [-0.05, -0.12, 1], [0.6, -0.08, 0.9], [-0.7, -0.08, 0.8]]) blob(g, cx + r * dx * u, top + r * dy * u, s * u, s * 0.7 * u, light);
      g.rect(Math.round(cx - (r - 1.5) * u), Math.round(top + 2.2 * u), Math.round((r * 2 - 3) * u), Math.max(1, Math.round(0.8 * u)), light);
    }
    ground(g, gy, BIOMES.cave.ground, 13);
    g.rect(0, gy, g.w, 1, "#7a6a72");
    spread(g, 17, 25, (x, n, i) => {
      const y = gy + 5 + Math.floor(n * Math.max(1, g.h - gy - 8));
      if (i % 3 === 0) { const c = i % 2 ? ["#5fe0d0", "#d8fff8", "#1f8f8a"] : ["#a77bff", "#e6d8ff", "#6a4ab0"]; for (let k = 0; k < 5; k += 1) g.rect(x + (k < 1 ? 1 : 0), y - 5 + k, k < 1 ? 1 : 3, 1, c[0]); g.rect(x, y - 4, 1, 4, c[1]); g.rect(x + 2, y - 4, 1, 4, c[2]); }
      else { g.rect(x, y, 4, 2, "#5a4e58"); g.rect(x, y, 3, 1, "#84757e"); }
    });
    // spores
    for (let i = 0; i < (g.w * gy) / 900; i += 1) g.px(Math.floor(noise(i, 7, 3) * g.w), Math.floor((0.35 + noise(i, 8, 4) * 0.62) * gy), i % 3 ? "#8affea" : "#d0a8ff");
  },
  // the other side: islands that hang, rings, a sea of light; nothing falls that doesn't want to
  rift(g, gy, u) {
    const px = (n) => Math.max(1, Math.round(n * u));
    sky(g, ["#1c0f45", "#3a1f7c", "#7a3fb0", "#e07ac0", "#ffd0c0"], gy);
    for (let i = 0; i < (g.w * gy) / 170; i += 1) { const [x, y, n] = [Math.floor(noise(i, 1, 7) * g.w), Math.floor(noise(i, 2, 8) ** 1.5 * gy * 0.8), noise(i, 3, 1)]; g.px(x, y, n > 0.7 ? "#ffffff" : "#b9a4ea"); if (n > 0.965) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.px(x + dx, y + dy, "#d8c8ff"); }
    // ribbons of light
    for (const [k, c] of ["#8affea", "#ff8ad8", "#ffe08a"].entries()) for (let x = 0; x < g.w; x += 1) {
      const y = gy * (0.2 + k * 0.1) + Math.sin(x / (17 * u) + k * 1.3) * 6 * u + Math.sin(x / (7 * u) + k) * 1.6 * u;
      const h = (4 + 3 * Math.sin(x / (11 * u) + k * 2)) * u;
      for (let j = 0; j < h; j += 1) if ((x + j + Math.round(y)) % 2 === 0 || j < u) g.px(x, Math.round(y + j), withAlpha(c, 0.42 * (1 - j / h)));
    }
    // a world with a ring
    const [ex, ey, r] = [g.w * 0.8, gy * 0.32, 12 * u];
    const ringAt = (front) => { for (let a = 0; a < 720; a += 1) { const t = (a / 720) * Math.PI * 2; if (Math.sin(t) > 0 !== front) continue; for (const [k, c] of [[1.5, "#ffe9b0"], [1.62, "#ffcf4d"], [1.74, "#ff8ad8"]]) g.px(Math.round(ex + Math.cos(t) * r * k), Math.round(ey + Math.sin(t) * r * k * 0.24 - Math.cos(t) * r * k * 0.18), c); } };
    ringAt(false);
    for (let y = -Math.ceil(r); y <= r; y += 1) for (let x = -Math.ceil(r); x <= r; x += 1) {
      if (x * x + y * y > r * r) continue;
      const band = Math.sin((y + x * 0.18) / (1.7 * u)) + noise((x + 99) >> 2, (y + 99) >> 1, 5) * 0.7;
      const base = band > 0.8 ? "#d8fff8" : band > 0 ? "#6fd8d0" : "#3fa0b8";
      const dark = (x * 0.7 + y * 0.5) / r;
      g.px(Math.round(ex + x), Math.round(ey + y), dark > 0.5 ? mix(base, "#3a1f7c", 0.7) : dark > 0.24 ? mix(base, "#3a1f7c", 0.35) : base);
    }
    ringAt(true);
    // islands: grass that can't decide on a colour, rock below, water that falls upwards
    const isle = (cx, cy, w, tone) => {
      for (let y = 0; y < w * 0.62; y += 1) {
        const half = (w / 2) * (1 - (y / (w * 0.62)) ** 0.8) * (0.86 + noise(y >> 1, cx, 3) * 0.28);
        g.rect(Math.round(cx - half), Math.round(cy + y), Math.max(1, Math.round(half * 2)), 1, y < 1.6 * u ? tone[0] : mix("#8f78cc", "#43237e", y / (w * 0.62)));
        g.rect(Math.round(cx - half), Math.round(cy + y), Math.max(1, Math.round(half * 0.5)), 1, y < 1.6 * u ? tone[1] : mix("#cdbcf5", "#6a4ab0", y / (w * 0.62)));
      }
      for (let k = -0.4; k < 0.42; k += 0.16) { const h = (2 + noise(Math.round(k * 50), cx, 4) * 4) * u; const x = Math.round(cx + k * w); g.rect(x, Math.round(cy - h), px(0.7), Math.round(h), "#f4ecff"); blob(g, x, cy - h, 1.7 * u, 1.4 * u, noise(Math.round(k * 50), 1, 4) > 0.5 ? "#ff8ad8" : "#8affea"); }
      const fx = Math.round(cx + w * 0.3);
      for (let y = Math.round(cy); y > 0; y -= 1) { const a = 0.75 * (y / cy) ** 1.4; if ((y + fx) % 5) g.rect(fx, y, px(1.3), 1, withAlpha((y >> 1) % 3 ? "#c8fff4" : "#ffffff", a)); }
    };
    isle(g.w * 0.13, gy * 0.42, 27 * u, ["#ff8ad8", "#ffc0e8"]);
    isle(g.w * 0.36, gy * 0.22, 14 * u, ["#8affea", "#e0fffa"]);
    isle(g.w * 0.95, gy * 0.62, 24 * u, ["#8affea", "#e0fffa"]);
    // rings one could fly through, a stair that goes nowhere yet
    for (const [x, y, w, c] of [[0.57, 0.3, 7, "#ffcf4d"], [0.27, 0.62, 9, "#ff8ad8"], [0.7, 0.7, 6, "#8affea"]]) for (let a = 0; a < 360; a += 1) { const t = (a / 180) * Math.PI; const [cx, cy] = [g.w * x + Math.cos(t) * w * u * 0.55, gy * y + Math.sin(t) * w * u]; g.rect(Math.round(cx), Math.round(cy), px(1), px(1), Math.cos(t) < -0.3 ? "#ffffff" : c); }
    for (let i = 0; i < 9; i += 1) { const x = Math.round(g.w * 0.05 + i * 5 * u); const y = Math.round(gy - (3 + i * 3.4) * u); g.rect(x, y, px(5), px(1.2), "#e6dcfb"); g.rect(x, y + px(1.2), px(5), 1, "#8f78cc"); g.rect(x, y, px(5), 1, "#ffffff"); }
    // glass hills, then the ground: mother of pearl with light in its seams
    ridge(g, gy, 15 * u, "#a45ac0", (x) => 0.15 + 0.85 * peaks(4, 11 * u)(x), "#ffc0e8");
    ridge(g, gy, 7 * u, "#7a4ab8", (x) => 0.2 + 0.8 * peaks(9, 8 * u)(x), "#8affea");
    ground(g, gy, BIOMES.rift.ground, 5);
    g.rect(0, gy, g.w, 1, "#c8fff4");
    for (let y = gy + 6, k = 0; y < g.h; y += 7, k += 1) { for (let x = 0; x < g.w; x += 1) if (noise(x >> 3, k, 5) > 0.35) g.px(x, y, withAlpha("#8affea", 0.5)); for (let x = (k % 2) * 11 + 4; x < g.w; x += 23) for (let j = 1; j < 6; j += 1) g.px(x + (k % 2 ? j : -j), y - j, withAlpha("#ff8ad8", 0.42)); }
    spread(g, 31, 25, (x, n, i) => { const y = gy + 6 + Math.floor(n * Math.max(1, g.h - gy - 9)); const c = ["#ff8ad8", "#8affea", "#ffcf4d"][i % 3]; for (let k = 0; k < 5; k += 1) { const h = 2 - Math.abs(k - 2); g.rect(x + k, y - 4 - h, 1, h * 2 + 1, k < 2 ? "#ffffff" : c); } g.rect(x, y, 5, 1, "#2a18504a"); });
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
