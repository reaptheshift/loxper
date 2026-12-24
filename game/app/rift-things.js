// Loxper city: the other side's things. Nothing here needs the ground: towers in slices, an hourglass that runs upwards, a
// cube inside a cube. Same names and boxes as in city-things.js, which picks them up. Pure painting.

import { box, hline, mix, noise, shade, vline, withAlpha } from "./world-art.js";
import { K, archShape, board, discDoor, dome, door, glow, line, oval, part, pillar, plate, poly, ringShape, roof, gable, scroll, shape, signText, star, wall, win } from "./things-kit.js";

const PINK = ["#ff8ad8", "#c04a9e", "#ffd0ee"];
const GREEN = ["#6ff0dc", "#27a89e", "#e0fffa"];
const GOLD = ["#ffcf4d", "#c48a1c", "#fff2b0"];
const VOID = "#160c33";
const HOVER = [0, 1, 1, 0]; // four pictures: up, down, down, up

// Where something hangs over the ground: a pool of light instead of a shadow.
function pool(s, cx, y, rx, color = "#8affea", strength = 0.4) {
  for (const [k, a] of [[1, 0.4], [0.72, 0.7], [0.4, 1]]) oval(s, cx, y, rx * k, Math.max(1, rx * k * 0.2), withAlpha(color, strength * a));
}
// A small solid that turns in the air.
function gem(s, cx, cy, r, [base, dark, light], ring = K) {
  part(s, (g) => {
    poly(g, [[cx, cy - r], [cx, cy + r], [cx - r * 0.72, cy]], light);
    poly(g, [[cx, cy - r], [cx + r * 0.72, cy], [cx, cy + r]], dark);
    poly(g, [[cx, cy - r], [cx + r * 0.36, cy], [cx, cy + r], [cx - r * 0.3, cy]], base);
  }, ring);
}
// A box in the air: its front, its top, its side. (x, y): the top left of the front.
function cube(s, x, y, a, [base, dark, light], ring = K) {
  const q = Math.max(1, Math.round(a * 0.42));
  part(s, (g) => {
    for (let i = 0; i < q; i += 1) {
      hline(g, x + q - i, y - q + i, a, light);
      vline(g, x + a + i, y - i, a, dark);
    }
    g.rect(x, y, a, a, base);
    vline(g, x, y, a, mix(base, light, 0.5));
  }, ring);
}
// A hoop seen from the side: front half in one tone, back half in another. half: "back", "front" or both.
function hoop(s, cx, cy, rx, ry, color, { tilt = 0, half = null, thick = 2, turn = 0 } = {}) {
  const n = Math.ceil(rx * 7);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const front = Math.sin(a) > 0;
    if (half && (half === "front") !== front) continue;
    const [px, py] = [Math.cos(a) * rx, Math.sin(a) * ry];
    const bright = Math.floor((a / (Math.PI * 2) + turn) * 12) % 6 === 0;
    s.rect(Math.round(cx + px * Math.cos(tilt) - py * Math.sin(tilt)), Math.round(cy + px * Math.sin(tilt) + py * Math.cos(tilt)), thick, thick, bright ? "#ffffff" : front ? color : shade(color, -0.35));
  }
}
// A tusk of pearl, thick at its root: points along its middle, [x, y, radius].
function horn(s, pts, tones, tip = null) {
  part(s, (g) => {
    const all = [];
    for (let i = 1; i < pts.length; i += 1) for (let k = 0; k <= 14; k += 1) {
      const u = k / 14;
      all.push(pts[i - 1].map((v, n) => v + (pts[i][n] - v) * u));
    }
    all.forEach(([x, y, r], i) => oval(g, x, y, r, r, tip && i > all.length * 0.72 ? tip : i % 9 === 8 ? [tones[1], tones[1], tones[0]] : tones));
  });
}

export const RIFT = {
  // a tower in slices: somebody took the walls between them away, and it stayed up
  charter(s, S, f) {
    const up = HOVER[f % 4];
    pool(s, 56, 91, 52);
    // the two small ones beside it
    for (const [x, d] of [[2, 0], [84, 1]]) {
      const y = 46 + HOVER[(f + d * 2) % 4];
      wall(s, S, x + 3, y + 14, 20, 22);
      roof(s, S, x, y, 26, 15, { alt: true });
      win(s, S, x + 9, y + 20, 7, 9);
      hline(s, x + 7, y + 39, 12, withAlpha(S.b.glass, 0.7));
      gem(s, x + 13, y - 5, 4, GOLD);
    }
    wall(s, S, 27, 71, 58, 19);
    for (const x of [33, 71]) win(s, S, x, 76, 7, 8);
    part(s, (g) => g.rect(24, 69, 64, 2, S.gold[0]));
    hline(s, 24, 69, 64, S.gold[2]);
    // light where the walls should be
    for (const [x0, x1, y0, y1] of [[39, 83, 58, 69], [37, 74, 32, 39]]) for (let x = x0; x < x1; x += 4) vline(s, x, y0, y1 - y0, withAlpha(x % 8 < 4 ? "#ffd0ee" : S.b.glass, 0.7));
    wall(s, S, 37, 39 + up, 46, 18);
    for (const x of [41, 72]) win(s, S, x, 43 + up, 7, 9);
    part(s, (g) => g.rect(34, 37 + up, 52, 2, S.gold[0]));
    hline(s, 34, 37 + up, 52, S.gold[2]);
    wall(s, S, 32, 23 - up, 36, 9);
    for (let x = 35; x < 66; x += 6) s.rect(x, 26 - up, 3, 3, S.b.glass);
    dome(s, 50, 23 - up, 20, 17, S.b.roof, { tip: S.gold, onion: true });
    hoop(s, 50, 17 - up, 25, 4, S.b.door, { half: "front", tilt: -0.08, turn: f / 24 });
    part(s, (g) => archShape(g, 49, 36 + up, 22, 20, "#2a1850"));
    scroll(s, 60, 47 + up, "#ff7ac0");
    door(s, S, 49, 77, 14, 13);
    plate(s, S, "CHARTER", 56, 63);
  },
  // an hourglass that runs upwards; the wheels round it touch nothing and turn anyway
  works(s, S, f) {
    pool(s, 56, 91, 50, "#ffd0ee");
    const glass = (y) => 5 + Math.round(Math.abs(Math.sin(((y - 41) / 32) * Math.PI * 0.5)) ** 0.75 * 14);
    glow(s, 56, 40, 36, "#ffcf4d", 0.16);
    for (const [cx, cy, r, tones, d] of [[17, 47, 12, ["#cdb8f5", "#8f7cc4", "#ffffff"], 1], [95, 43, 13, PINK, -1], [89, 20, 6, GREEN, 1]]) {
      part(s, (g) => {
        for (let i = 0; i < 8; i += 1) {
          const a = ((i + (d * f) / 8) / 8) * Math.PI * 2;
          oval(g, cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94, r * 0.21, r * 0.21, tones[0]);
        }
        ringShape(g, cx, cy, r * 0.88, r * 0.52, (x, y) => (x + y < cx + cy - r * 0.5 ? tones[2] : x + y > cx + cy + r * 0.5 ? tones[1] : tones[0]));
      });
      gem(s, cx, cy, r * 0.36, GOLD, null);
    }
    for (const x of [32, 77]) {
      pillar(s, x, 10, 3, 62, S.gold);
      for (const y of [24, 40, 56]) box(s, x - 2, y, 7, 4, S.gold[2]);
    }
    part(s, (g) => {
      for (let y = 10; y < 72; y += 1) {
        const half = glass(y);
        for (let x = 56 - half; x < 56 + half; x += 1) g.px(x, y, x < 58 - half ? "#ffffff" : x > 53 + half ? "#8f7cc4" : mix("#cfe9ff", "#e8d4ff", (y - 10) / 62));
      }
    });
    // sand: full above, a thread of it rising from what's left below
    for (let y = 12; y < 70; y += 1) {
      const half = glass(y) - 2;
      if (y < 35 && y > 12) for (let x = 56 - half; x < 56 + half; x += 1) s.px(x, y, noise(x, y + f, 4) < 0.16 ? S.gold[2] : y > 30 ? S.gold[1] : S.gold[0]);
      if (y >= 62) for (let x = 56 - half; x < 56 + half; x += 1) if (y >= 62 + Math.abs(x - 56) * 0.35) s.px(x, y, noise(x, y, 6) < 0.2 ? S.gold[2] : S.gold[0]);
    }
    for (let y = 34; y < 64; y += 1) if ((y + f * 2) % 8 < 6) s.rect(55, y, 2, 1, (y + f * 2) % 4 ? S.gold[0] : S.gold[2]);
    for (let y = 13; y < 70; y += 1) s.px(56 - glass(y) + 3, y, withAlpha("#ffffff", y < 36 || y > 46 ? 0.85 : 0));
    for (const y of [5, 70]) {
      part(s, (g) => {
        g.rect(28, y, 56, 5, S.gold[0]);
        g.rect(28, y, 56, 1, S.gold[2]);
        g.rect(28, y + 4, 56, 1, S.gold[1]);
      });
    }
    wall(s, S, 24, 76, 64, 15);
    for (const x of [30, 75]) win(s, S, x, 79, 7, 8);
    door(s, S, 49, 80, 14, 11);
    plate(s, S, "WORKS", 56, 69);
  },
  // a cube inside a cube, and the way in where they meet
  vault(s, S, f) {
    pool(s, 48, 75, 40);
    const [cx, cy] = [48, 38];
    const at = (r, i) => [cx + Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * r, cy + Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * r * 0.96];
    const hex = (r) => [0, 1, 2, 3, 4, 5].map((i) => at(r, i));
    const o = hex(37);
    const n = hex(21);
    // the far walls of the outer cube, stars behind the glass
    part(s, (g) => poly(g, o, (x, y) => (noise(x, y, 41) < 0.035 ? "#ffffff" : noise(x >> 3, y >> 3, 9) < 0.3 ? "#2a1a5c" : VOID)), "#ffffff");
    const face = (pts, color, a) => poly(s, pts, withAlpha(color, a));
    face([o[3], o[4], o[5], [cx, cy]], "#ffd0ee", 0.4);
    face([o[1], o[2], o[3], [cx, cy]], "#8affea", 0.3);
    face([o[5], o[0], o[1], [cx, cy]], "#b58cff", 0.34);
    for (let i = 0; i < 6; i += 1) line(s, ...o[i], ...n[i], withAlpha("#ffffff", 0.75));
    for (const i of [1, 3, 5]) line(s, cx, cy, ...o[i], "#f0e8ff", 1);
    part(s, (g) => {
      poly(g, [n[3], n[4], n[5], [cx, cy]], PINK[2]);
      poly(g, [n[1], n[2], n[3], [cx, cy]], "#f0e8ff");
      poly(g, [n[5], n[0], n[1], [cx, cy]], "#b6a0e4");
    });
    for (let i = 0; i < 6; i += 1) {
      const [x0, y0] = o[i];
      const [x1, y1] = o[(i + 1) % 6];
      line(s, x0, y0, x1, y1, i % 2 ? S.gold[0] : S.gold[2], 2);
      s.rect(Math.round(x0) - 1, Math.round(y0) - 1, 4, 4, K);
      s.rect(Math.round(x0), Math.round(y0), 2, 2, (i + f) % 6 === 0 ? "#ffffff" : S.b.glass);
    }
    discDoor(s, S, 48, 41, 15, f);
    // pieces that didn't fit
    for (const [x, y, c, k] of [[4, 20, GREEN, 0], [87, 26, PINK, 1], [7, 57, PINK, 2], [84, 58, GREEN, 3]]) cube(s, x - 1, y + HOVER[(f + k) % 4], 4, c);
    plate(s, S, "VAULT", 48, 65);
  },
  // the first stone, upside down on its point; the point doesn't touch
  cornerstone(s, S, f) {
    const up = HOVER[f % 4];
    pool(s, 32, 75, 28);
    part(s, (g) => oval(g, 32, 71, 25, 5, S.stone));
    part(s, (g) => oval(g, 32, 68, 17, 4, S.gold));
    oval(s, 32, 67.4, 13, 2.6, "#ffffff");
    for (let y = 58; y < 68; y += 1) hline(s, 32 - Math.round((y - 56) * 0.9), y, Math.round((y - 56) * 1.8), withAlpha("#fff2b0", 0.5));
    glow(s, 32, 36, 26, S.gold[0], 0.22);
    part(s, (g) => {
      poly(g, [[8, 19 + up], [32, 27 + up], [32, 63 + up]], S.gold[0]);
      poly(g, [[32, 27 + up], [56, 19 + up], [32, 63 + up]], S.gold[1]);
      poly(g, [[8, 19 + up], [32, 12 + up], [56, 19 + up], [32, 27 + up]], S.gold[2]);
    });
    for (const [y, a] of [[34, 5], [44, 9]]) for (const d of [-1, 1]) line(s, 32, y + up, 32 + d * (24 - a * 1.4), y + up - 7 + a * 0.3, S.gold[d < 0 ? 1 : 0]);
    star(s, 24, 32 + up, "#ffffff");
    for (const [x, y, a, c, k] of [[27, 5, 4, S.gold, 0], [12, 10, 2, PINK, 1], [47, 9, 3, GREEN, 2], [6, 42, 2, GREEN, 3], [52, 46, 2, PINK, 1]]) cube(s, x, y + HOVER[(f + k) % 4], a, c);
    plate(s, S, "CORNERSTONE", 32, 68);
  },

  // two tusks that never close, a veil between them
  gate(s, S, f) {
    for (let y = 24; y < 62; y += 1) for (let x = 14; x < 50; x += 1) {
      const u = Math.abs(x - 31.5) / 17;
      if (u > 1 || y < 26) continue;
      const k = (Math.sin(x * 0.42 + y * 0.12 + f * 1.57) + 1) / 2;
      if ((x + y * 2 + f * 3) % 5 < 2 || k > 0.8) s.px(x, y, withAlpha(k > 0.5 ? "#8affea" : "#ff8ad8", 0.5 - u * 0.25));
    }
    for (const x of [9, 55]) pool(s, x, 62, 9);
    horn(s, [[9, 57, 6.6], [6, 42, 6], [8, 26, 5], [15, 12, 3.6], [25, 4, 1.6]], S.stone, S.b.roof);
    horn(s, [[55, 57, 6.6], [58, 42, 6], [56, 26, 5], [49, 12, 3.6], [39, 4, 1.6]], S.stone, S.b.roof);
    gem(s, 32, 5 + HOVER[f % 4], 4.5, GREEN);
    board(s, S, 9, 13, 46, 15, "#5b2f9a");
    signText(s, "LOXPER", 32, 17, "#ffffff");
    for (const [x, y, k] of [[3, 14, 0], [59, 14, 2]]) gem(s, x, y + HOVER[(f + k) % 4], 3, GOLD);
  },
  // two harps strung with light
  stand(s, S, f, live) {
    for (const [d, x0] of [[1, 3], [-1, 60]]) {
      for (let i = 0; i < 4; i += 1) {
        const on = live && (f + i) % 4 < 2;
        const x = x0 + d * (4 + i * 3);
        const top = 9 + i * 3;
        for (let y = top; y < 40; y += 1) s.px(x + (on ? Math.round(Math.sin(y * 0.9 + f * 1.6) * 0.7) : 0), y, on ? "#ffffff" : withAlpha([S.b.glass, "#ff8ad8", "#ffcf4d", "#c6b8ec"][i], 0.95));
      }
      horn(s, [[x0 + d * 2, 41, 3], [x0, 26, 2.8], [x0 + d * 2, 12, 2.4], [x0 + d * 8, 4, 1.8], [x0 + d * 15, 7, 1.2]], S.gold);
    }
    pool(s, 32, 44, 22);
    part(s, (g) => {
      for (let y = 25; y < 42; y += 1) {
        const half = Math.round(21 - ((y - 25) / 17) ** 2 * 9);
        for (let x = 32 - half; x < 32 + half; x += 1) g.px(x, y, y < 29 ? "#ffffff" : x < 32 - half * 0.5 ? "#f7f0ff" : x > 32 + half * 0.45 ? "#b6a0e4" : mix("#e4dcfb", "#ffd3ec", (y - 29) / 13));
      }
    });
    hline(s, 13, 30, 38, S.gold[0]);
    for (let i = 0; i < 5; i += 1) gem(s, 20 + i * 6, 36, 2.6, live && (i + f) % 5 < 2 ? ["#ffffff", GREEN[0], "#ffffff"] : [PINK, GREEN, GOLD][i % 3], null);
    if (live) hoop(s, 32, 22, 13, 3, "#ffcf4d", { turn: f / 24, thick: 1 });
  },
  table(s, S) {
    pool(s, 24, 29, 18);
    gem(s, 24, 25.5, 5, GOLD);
    part(s, (g) => poly(g, [[7, 9], [41, 9], [46, 19], [2, 19]], (x, y) => ((x + y) % 19 < 4 ? "#ffffff" : mix("#e4dcfb", "#c4f6ee", (x - 2) / 44))));
    part(s, (g) => g.rect(2, 19, 45, 3, S.b.wall[1]));
    hline(s, 3, 20, 43, S.gold[0]);
  },

  booth(s, S) {
    pool(s, 15, 44, 11);
    part(s, (g) => shape(g, 2, 6, 28, 43, (x, y) => ((x - 15) / 12) ** 2 + ((y - 26) / (y < 26 ? 19 : 15)) ** 2 <= 1, (x, y) => {
      const u = (x - 15) / 12;
      return y < 15 ? (Math.floor((x - 3) / 4) % 2 ? S.b.roof[2] : S.b.roof[0]) : u < -0.5 ? "#ffffff" : u > 0.55 ? S.b.wall[1] : S.b.wall[0];
    }));
    for (let x = 6; x < 25; x += 1) s.px(x, 15 + Math.round(Math.sin((x - 6) / 6) ** 2), S.gold[0]);
    part(s, (g) => oval(g, 15, 23.5, 6.6, 5.6, VOID), S.gold[0]);
    oval(s, 15, 23.5, 4.8, 4, [S.b.glass, "#3fd6c8", "#e6fffb"]);
  },
  // four stones on a line of light; they go up when you may pass
  barrier(s, S, open, f) {
    const y = open ? 17 : 32;
    if (!open) for (const dy of [-5, 0, 5]) hline(s, 32, y + dy, 29, withAlpha("#ff8ad8", dy ? 0.45 : 0.9));
    else for (let x = 32; x < 62; x += 3) s.px(x, 42, "#4ADE80");
    for (let i = 0; i < 4; i += 1) gem(s, 34 + i * 8.5, y + (open ? HOVER[i] * 2 : (i + f) % 2), 6, open ? ["#4ADE80", "#22a05a", "#b8f8cf"] : i % 2 ? PINK : GOLD);
    pool(s, 47, 45, 16, open ? "#4ADE80" : "#ff8ad8", 0.3);
  },

  goods(s, S, x, y, i) {
    const c = [PINK, GREEN, GOLD, ["#b58cff", "#6e45c2", "#e6d8ff"]][i % 4];
    hline(s, x + 3, y + 12, 7, withAlpha(c[0], 0.8));
    if (i % 4 === 0) cube(s, x + 1, y + 4, 7, c);
    else if (i % 4 === 1) {
      part(s, (g) => oval(g, x + 6, y + 6, 4.6, 4.6, c));
      hoop(s, x + 5.5, y + 5.5, 6, 1.8, "#ffffff", { thick: 1, half: "front" });
    } else if (i % 4 === 2) part(s, (g) => {
      poly(g, [[x + 6, y], [x + 6, y + 10], [x + 1, y + 8]], c[2]);
      poly(g, [[x + 6, y], [x + 11, y + 8], [x + 6, y + 10]], c[1]);
    });
    else part(s, (g) => ringShape(g, x + 6, y + 6, 5, 2, (px, py) => (px + py < x + y + 9 ? c[2] : px + py > x + y + 14 ? c[1] : c[0])));
  },

  // four bubbles to float in
  dock(s, S, f, bays) {
    pool(s, 46, 33, 44);
    for (const [x, color] of bays) {
      const y = 15 + HOVER[(f * 2 + (x >> 1)) % 4];
      part(s, (g) => {
        g.rect(x - 8, 28, 16, 3, S.gold[0]);
        g.rect(x - 8, 28, 16, 1, S.gold[2]);
        g.rect(x - 5, 31, 10, 1, S.gold[1]);
      });
      for (let yy = 24; yy < 28; yy += 1) hline(s, x - 4, yy, 8, withAlpha(color, 0.5));
      shape(s, x - 9, y - 9, x + 9, y + 9, (px, py) => Math.hypot(px - x, py - y) <= 8.6, (px, py) => {
        const d = Math.hypot(px + 0.5 - x, py + 0.5 - y);
        return d > 7.6 ? K : d > 6.4 ? shade(color, 0.3) : withAlpha(color, d > 4.5 ? 0.6 : 0.36);
      });
      line(s, x - 5, y - 2, x - 2, y - 5, "#ffffff", 1);
      s.px(x + 4, y + 4, "#ffffff");
    }
  },

  roofs: [
    (s, S, alt) => roof(s, S, 2, 5, 60, 17, { alt }),
    (s, S, alt) => gable(s, S, 6, 6, 52, 16, { alt, thick: 5 }),
    // something soft that likes it here
    (s, S, alt) => {
      const c = alt ? GREEN : ["#b58cff", "#7c50d0", "#e6d8ff"];
      for (let i = 0; i < 9; i += 1) for (let k = 0; k < 4; k += 1) s.px(6 + i * 6 + Math.round(Math.sin(k + i) * 1), 20 + k, i % 2 ? c[2] : c[0]);
      part(s, (g) => oval(g, 32, 20, 30, 18, c, { top: true }));
      for (const [x, y, r] of [[20, 11, 3], [36, 7, 2.4], [47, 13, 3]]) oval(s, x, y, r, r * 0.7, c[2]);
      for (let x = 4; x < 60; x += 6) oval(s, x + 3, 19.5, 3, 2.4, [c[2], c[0], "#ffffff"]);
      line(s, 11, 12, 17, 6, "#ffffff");
    },
    // a small planet with its ring
    (s, S, alt) => {
      const c = alt ? GOLD : PINK;
      part(s, (g) => g.rect(3, 18, 58, 3, S.b.wall[0]));
      hline(s, 3, 21, 58, S.b.glass);
      hoop(s, 31, 10, 27, 5, alt ? "#8affea" : "#ffcf4d", { half: "back", tilt: -0.12 });
      part(s, (g) => oval(g, 32, 9, 9, 8.6, c));
      for (const y of [6, 11]) line(s, 25, y + 1, 38, y - 1, withAlpha(c[1], 0.6));
      hoop(s, 31, 10, 27, 5, alt ? "#8affea" : "#ffcf4d", { half: "front", tilt: -0.12 });
    },
  ],

  bench(s, S) {
    pool(s, 32, 49, 16);
    part(s, (g) => poly(g, [[18, 37], [46, 37], [50, 43], [14, 43]], (x, y) => ((x + y) % 15 < 3 ? "#ffffff" : mix("#e4dcfb", "#ffd3ec", (x - 14) / 36))));
    part(s, (g) => g.rect(14, 43, 36, 3, S.b.wall[1]));
    hline(s, 15, 44, 34, S.gold[0]);
  },
  pallet(s, S) {
    pool(s, 32, 50, 18, "#ffcf4d", 0.5);
    part(s, (g) => oval(g, 32, 45, 19, 5, S.gold));
    oval(s, 32, 44.2, 15, 3.2, "#fff2b0");
    for (let i = 0; i < 6; i += 1) s.px(18 + i * 5, 47 + (i > 0 && i < 5 ? 1 : 0), S.gold[1]);
  },
  raw(s) {
    // a piece of the dark, cut square
    cube(s, 35, 33, 9, ["#2a1850", VOID, "#5a3fa0"]);
    for (const [x, y] of [[37, 36], [39, 40], [42, 37], [41, 34], [36, 41]]) s.px(x, y, "#ffffff");
  },
  base(s, S, w) {
    s.rect(3, 31, w - 6, 17, K);
    for (let y = 32; y < 47; y += 1) for (let x = 4; x < w - 4; x += 1) s.px(x, y, (x + y) % 17 < 3 ? "#ffffff" : S.b.wall[y > 42 ? 1 : 0]);
    // a row of stones set in gold, wherever the plaques leave room
    for (let x = 9, i = 0; x < w - 8; x += 11, i += 1) {
      const [light, dark] = [["#8affea", "#2fae9f"], ["#ffa6e0", "#d0559f"], ["#c9a6ff", "#7a4fd0"]][i % 3];
      for (let j = -5; j <= 5; j += 1) for (let k = -4; k <= 4; k += 1) {
        const d = Math.abs(k) + Math.abs(j) * 0.8;
        if (d <= 4) s.px(x + k, 39 + j, d > 2.8 ? S.gold[j < 0 ? 0 : 1] : k + j < 0 ? light : dark);
      }
      s.px(x - 1, 38, "#ffffff");
    }
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) {
      const k = (x * 0.5 + y) % 24;
      s.px(x, y, (x + (y >> 3) * 9) % 27 === 0 || (y - 8) % 8 === 7 ? "#c6b8ec" : k < 4 ? "#ffffff" : mix("#f0e8ff", k > 15 ? "#ffd3ec" : "#d8f8f2", 0.5));
    }
    s.rect(3, 28, w - 6, 3, S.gold[0]);
    hline(s, 3, 28, w - 6, S.gold[2]);
    // it hangs a finger over the ground
    hline(s, 5, 48, w - 10, S.b.glass);
    hline(s, 9, 49, w - 18, withAlpha(S.b.glass, 0.6));
  },
  // stones in a row, each held by the one below
  mast(s, S) {
    for (let y = 28; y < 186; y += 1) if (y % 3) s.rect(27, y, 2, 1, withAlpha(y % 2 ? "#8affea" : "#ffd0ee", 0.9));
    [26, 50, 74, 98, 122, 146, 170].forEach((y, i) => {
      const half = 6 + i * 1.5;
      part(s, (g) => {
        poly(g, [[28 - half, y], [28 - half + 3, y - 4], [28 + half - 3, y - 4], [28 + half, y]], "#ffffff");
        poly(g, [[28 - half, y], [28, y], [28, y + 14], [28 - half + 4, y + 11]], S.stone[0]);
        poly(g, [[28, y], [28 + half, y], [28 + half - 4, y + 11], [28, y + 14]], S.stone[1]);
      });
      hline(s, Math.round(28 - half + 1), y + 2, Math.round(half * 2 - 2), i % 2 ? S.gold[0] : S.b.roof[0]);
    });
    hoop(s, 27, 87, 18, 4, "#ffcf4d", { half: "front" });
    hoop(s, 27, 135, 21, 5, "#8affea", { half: "front" });
    gem(s, 28, 13, 8, GOLD);
    pool(s, 28, 194, 22);
  },
  island(s, S, f) {
    pool(s, 32, 66, 26);
    for (const [x, y, r, c, k] of [[11, 60, 5, PINK, 0], [51, 61, 5, GREEN, 2], [43, 64, 3, GOLD, 1], [20, 65, 3, GREEN, 3]]) gem(s, x, y + HOVER[(f + k) % 4], r, c);
  },
};
export { PINK, GREEN, GOLD, HOVER, pool, gem, cube, hoop, horn };
