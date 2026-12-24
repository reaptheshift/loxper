// Loxper city: the underworld's things. What stone, beams, ropes and lamplight make of the gate, the halls, the stand, the
// workshops and the site; the same names and boxes as in city-things.js, which picks them up. Pure painting.

import { box, gridSurface, hline, mix, noise, shade, vline, withAlpha } from "./world-art.js";
import { K, archShape, blocks, board, chimney, crystal, discDoor, door, gable, gear, glow, lamp, line, oval, part, pillar, plate, poly, post, ringShape, rock, roof, scroll, shadow, shape, signText, smoke, star, steps, tone, wall, win } from "./things-kit.js";

const VIOLET = ["#6a4fb0", "#a98cff", "#e2d6ff"]; // [dark, base, light], as crystal() takes them
const AMBER = ["#c4702a", "#ffb04a", "#ffe9b0"];
const TEAL = ["#1f8f8a", "#5fe0d0", "#d8fff8"];

// A few crystals from one root: [dx, w, h] each, the last in front.
function cluster(s, x, y, list, colors = TEAL) {
  for (const [dx, w, h] of list) crystal(s, x + dx, y - (h % 2), w, h, colors);
}
function mushroom(s, x, y, r, h, [dark, cap, light] = ["#2a7c74", "#4fc4b0", "#b8fff0"]) {
  part(s, (g) => {
    g.rect(Math.round(x - Math.max(1, r / 4)), y - h, Math.max(2, Math.round(r / 2)), h, "#e8dcc8");
    oval(g, x, y - h + 1, r, r * 0.85, [cap, dark, light], { top: true });
  });
  s.px(Math.round(x - r * 0.4), Math.round(y - h - r * 0.3), "#ffffff");
  if (r > 3) s.px(Math.round(x + r * 0.35), Math.round(y - h - r * 0.4), light);
}
// Stone cut to a shape, courses and all: inside(px, py) says where.
function cut(s, S, x0, y0, x1, y1, inside, darker = 0) {
  part(s, (g) => {
    const inner = gridSurface(s.w, s.h);
    wall(inner, { ...S, b: S.b }, x0, y0, x1 - x0, y1 - y0);
    shape(g, x0, y0, x1, y1, inside, (px, py) => {
      const c = inner.get(px, py) ?? S.b.wall[0];
      return darker ? mix(c, K, darker) : c;
    });
  });
}
// A beam with rope round its ends.
function beam(s, S, x, y, w, h = 4) {
  box(s, x, y, w, h + 2, S.wood[0]);
  hline(s, x + 1, y + 1, w - 2, S.wood[2]);
  hline(s, x + 1, y + h, w - 2, S.wood[1]);
  for (const px of [x + 3, x + w - 6]) for (let i = 0; i < 3; i += 1) vline(s, px + i, y, h + 2, i % 2 ? "#a07c48" : "#e0bd84");
}

export const CAVE = {
  // the king's door: steps of stone round steps of stone, two of the old ones on guard
  charter(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    rock(s, S, (g, t) => poly(g, [[2, 93], [3, 64], [8, 48], [16, 39], [21, 24], [33, 17], [42, 8], [56, 5], [70, 8], [80, 16], [91, 24], [96, 40], [104, 48], [109, 65], [110, 93]], (x, y) => t(x, y, S.b.roof)));
    const pulse = f % 4 === 1 || f % 4 === 2;
    glow(s, 56, 10, 15, S.b.accent, [0.2, 0.3, 0.38, 0.26][f % 4]);
    cluster(s, 47, 15, [[1, 5, 9], [13, 5, 10], [4, 5, 13], [9, 5, 12], [6, 6, 15]]);
    const stepped = (d) => (x, y) => {
      const u = Math.abs(x - 56);
      return y > 17 + d + (u > 33 - d ? 99 : u > 26 - d ? 20 : u > 18 - d ? 10 : 0);
    };
    cut(s, S, 22, 17, 90, 92, stepped(0));
    for (const [d, dark] of [[6, 0.3], [12, 0.62]]) cut(s, S, 22, 17, 90, 92, stepped(d), dark);
    // gold in the edges of the steps
    for (const [x, y, w] of [[39, 18, 34], [31, 28, 7], [74, 28, 7], [24, 38, 6], [82, 38, 6]]) {
      hline(s, x, y, w, S.gold[2]);
      for (let xx = x + 1; xx < x + w; xx += 3) s.px(xx, y + 2, S.gold[1]);
    }
    for (const x of [8, 91]) elder(s, S, x, 92, f);
    scroll(s, 56, 48, S.b.accent);
    door(s, S, 49, 75, 14, 17);
    for (const x of [39, 73]) lamp(s, S, x, 70);
    plate(s, S, "CHARTER", 56, 60);
    steps(s, 46, 90, 20, 2, S.stone);
  },
  // the crystal mill: buckets bring them up on a rope, the house grinds them to light
  works(s, S, f) {
    shadow(s, 4, 92, 104, 4);
    chimney(s, 16, 20, 8, 24, S.stone, 5);
    smoke(s, 20, 18, f, "#9fe8d8");
    wall(s, S, 6, 52, 62, 40);
    roof(s, S, 2, 31, 70, 22);
    // the tower: beams, a wheel on top
    for (const [x0, y0, x1, y1] of [[80, 24, 104, 48], [104, 24, 80, 48], [80, 56, 104, 80], [104, 56, 80, 80]]) line(s, x0, y0, x1, y1, S.wood[1], 2);
    for (const x of [77, 104]) pillar(s, x, 10, 4, 82, S.wood);
    for (const y of [20, 50, 82]) beam(s, S, 73, y, 39, 3);
    part(s, (g) => ringShape(g, 92.5, 14, 11, 8, S.wood[2]));
    for (let i = 0; i < 4; i += 1) {
      const a = ((i + f / 4) / 4) * Math.PI;
      line(s, 92 - Math.cos(a) * 8, 14 - Math.sin(a) * 8, 92 + Math.cos(a) * 8, 14 + Math.sin(a) * 8, S.wood[0]);
    }
    part(s, (g) => oval(g, 92.5, 14.5, 2.6, 2.6, S.gold));
    // up full on the left, down empty on the right: four pixels a picture, a bucket every sixteen
    for (const [x, up] of [[84, true], [100, false]]) {
      vline(s, x, 16, 72, "#d8b074");
      for (let k = 0; k < 5; k += 1) {
        const y = 22 + k * 16 + (up ? -f * 4 : f * 4) + (up ? 4 : -4);
        if (y < 22 || y > 80) continue;
        if (up) cluster(s, x - 4, y + 2, [[1, 3, 5], [4, 3, 6]]);
        part(s, (g) => poly(g, [[x - 4, y], [x + 5, y], [x + 3, y + 6], [x - 2, y + 6]], S.wood[up ? 0 : 1]));
        hline(s, x - 3, y, 8, S.metal[2]);
      }
    }
    // the chute into the house
    part(s, (g) => poly(g, [[62, 41], [80, 27], [83, 31], [66, 46]], S.wood[0]));
    line(s, 65, 40, 80, 28, S.wood[2]);
    for (let i = 0; i < 3; i += 1) s.rect(77 - ((i * 5 + f * 2) % 14), 30 + Math.round(((i * 5 + f * 2) % 14) * 0.78), 2, 2, TEAL[2]);
    win(s, S, 12, 64, 8, 10);
    win(s, S, 54, 64, 8, 10);
    gear(s, 37, 55, 9, S.gold, f / 32);
    door(s, S, 30, 76, 14, 16);
    plate(s, S, "WORKS", 37, 65);
    cluster(s, 82, 94, [[0, 5, 8], [17, 5, 9], [4, 5, 11], [12, 5, 8], [8, 6, 13]]);
    glow(s, 93, 86, 12, S.b.accent, 0.2);
  },
  // a geode as big as a house, cut open
  vault(s, S, f) {
    shadow(s, 3, 76, 92, 4);
    const inside = (rx, ry, k = 0) => (x, y) => {
      const a = Math.atan2(y - 42, x - 48);
      return y < 77 && ((x - 48) / rx) ** 2 + ((y - 42) / ry) ** 2 <= 1 + k * (Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 9) * 0.35);
    };
    rock(s, S, (g, t) => shape(g, 0, 0, 96, 78, inside(45, 38, 0.08), (x, y) => t(x, y, S.b.roof)));
    // bands of agate
    for (const [rx, ry, c] of [[37.5, 32.5, K], [36.5, 31.5, "#c9752f"], [34.5, 29.6, "#ffd28a"], [32.8, 28, "#e8a24a"], [31, 26.5, "#fff0d0"], [29.5, 25, "#3a2a55"]]) shape(s, 0, 0, 96, 77, inside(rx, ry), c);
    glow(s, 48, 42, 30, "#a98cff", 0.35);
    for (const [n, long, colors, turn] of [[17, 11, ["#4a3690", "#7a5fc8", "#a98cff"], 0.18], [17, 9, VIOLET, 0]]) for (let i = 0; i < n; i += 1) {
      const a = ((i + turn * 3) / n) * Math.PI * 2;
      const at = (r, side) => [48 + Math.cos(a + side) * r, 42 + Math.sin(a + side) * r * 0.86];
      const outer = 30.5;
      const inner = outer - long - (i % 3) * 1.5;
      if (at(outer, 0)[1] > 74) continue;
      part(s, (g) => {
        poly(g, [at(outer, -0.17), at(outer, 0.02), at(inner, 0)], (i + f) % 9 === 0 ? "#ffffff" : colors[2]);
        poly(g, [at(outer, 0), at(outer, 0.17), at(inner, 0)], colors[1]);
      }, colors[0]);
    }
    discDoor(s, S, 48, 45, 16, f);
    for (const [x, y] of [[7, 77], [82, 77]]) cluster(s, x, y, [[0, 4, 7], [5, 4, 9]], VIOLET);
    s.rect(24, 74, 48, 4, K);
    blocks(s, 25, 72, 46, 5, S.stone, { bw: 9, bh: 5 });
    plate(s, S, "VAULT", 48, 66);
  },
  // a hand of stone that came out of the ground, and what it holds
  cornerstone(s, S, f = 0) {
    shadow(s, 5, 76, 54, 3);
    const hand = [S.b.wall[0], S.b.wall[1], S.b.wall[2]];
    const finger = (pts, r) => part(s, (g) => {
      for (let i = 1; i < pts.length; i += 1) {
        const [ax, ay] = pts[i - 1];
        const [bx, by] = pts[i];
        for (let k = 0; k <= 12; k += 1) oval(g, ax + ((bx - ax) * k) / 12, ay + ((by - ay) * k) / 12, r, r, hand);
      }
      for (const [x, y] of pts.slice(1, -1)) hline(g, Math.round(x - r + 1), Math.round(y), Math.round(r * 2 - 2), hand[1]);
    });
    finger([[21, 54], [15, 42], [16, 30], [21, 23]], 3.4);
    finger([[43, 54], [49, 42], [48, 30], [43, 23]], 3.4);
    glow(s, 32, 28, 24, S.b.accent, f % 2 ? 0.34 : 0.26);
    crystal(s, 22, 50, 7, 25);
    crystal(s, 37, 51, 7, 22);
    crystal(s, 25, 54, 15, 50);
    star(s, 32, 30, "#ffffff");
    finger([[26, 58], [20, 50], [21, 43]], 3.2);
    finger([[38, 58], [44, 50], [43, 43]], 3.2);
    part(s, (g) => {
      oval(g, 32, 56, 12, 8, hand);
      g.rect(23, 57, 18, 15, hand[0]);
      g.rect(23, 57, 3, 15, hand[2]);
      g.rect(37, 57, 4, 15, hand[1]);
    });
    for (const [x, y] of [[27, 52], [32, 54], [36, 52]]) vline(s, x, y, 4, hand[1]);
    for (const [x, y, r] of [[10, 74, 6], [54, 74, 6], [19, 77, 6], [45, 77, 6]]) rock(s, S, (g, t) => oval(g, x, y, r, r * 0.85, (px, py) => t(px, py, S.b.roof), { top: true }));
    plate(s, S, "CORNERSTONE", 32, 68);
  },

  gate(s, S, f) {
    for (const x of [1, 48]) shadow(s, x, 62, 16, 2);
    rock(s, S, (g, t) => shape(g, 0, 2, 64, 63, (x, y) => {
      const u = Math.abs(x - 32);
      const outer = 30.5 + Math.sin(y * 0.5) * 1.2 - Math.max(0, 16 - y) ** 2 * 0.09;
      const hole = y > 31 && u < 15.5 - Math.max(0, 37 - y) ** 1.5 * 0.7 + Math.sin(y * 0.7) * 0.7;
      return u < outer && y > 5 + Math.sin(x * 0.4) * 1.6 && !hole;
    }, (x, y) => t(x, y, S.b.roof)));
    for (const [x, h] of [[24, 3], [29, 5], [35, 4], [40, 3]]) part(s, (g) => poly(g, [[x, 32], [x + 3, 32], [x + 1.5, 33 + h]], S.b.roof[1]));
    // the props that hold it
    for (const x of [15, 46]) pillar(s, x, 33, 3, 29, S.wood);
    for (const x of [15, 46]) for (const y of [38, 52]) for (let i = 0; i < 2; i += 1) hline(s, x, y + i, 3, i ? "#a07c48" : "#e0bd84");
    beam(s, S, 12, 30, 40, 2);
    cluster(s, 1, 63, [[1, 4, 9], [5, 4, 6]]);
    cluster(s, 54, 63, [[4, 4, 10], [0, 4, 7]], VIOLET);
    cluster(s, 8, 9, [[0, 3, 5], [3, 4, 8]], VIOLET);
    cluster(s, 49, 8, [[3, 3, 5], [0, 4, 7]]);
    board(s, S, 9, 13, 46, 16, "#3a2f2c");
    signText(s, "LOXPER", 32, 17, "#ffd28a");
    for (const x of [21, 42]) {
      vline(s, x, 35, 2, "#d8b074");
      lamp(s, S, x, 40 + (f % 4 === 2 ? 1 : 0));
    }
  },
  // a rock to stand behind, stones that ring when he raises a hand
  stand(s, S, f, live) {
    for (const [x, colors, list] of [[3, TEAL, [[0, 4, 14], [10, 4, 11], [4, 6, 21]]], [47, VIOLET, [[0, 4, 12], [10, 4, 15], [4, 6, 19]]]]) {
      if (live) glow(s, x + 7, 32, 13, colors[1], f % 2 ? 0.4 : 0.24);
      cluster(s, x, 43, list, live ? colors : colors.map((c) => shade(c, -0.25)));
    }
    rock(s, S, (g, t) => poly(g, [[13, 44], [13, 28], [17, 24], [47, 24], [51, 28], [51, 44]], (x, y) => (y < 28 ? S.stone[2] : t(x, y, S.stone))));
    hline(s, 17, 27, 30, S.stone[0]);
    // the ringing stones, short to long
    beam(s, S, 15, 28, 34, 1);
    for (let i = 0; i < 6; i += 1) {
      const on = live && (f * 2 + i) % 6 < 2;
      const x = 18 + i * 5;
      vline(s, x + 1, 31, 2, "#d8b074");
      if (on) glow(s, x + 1.5, 36, 5, S.b.accent, 0.4);
      box(s, x - 1, 32, 5, 6 + (i % 3) * 2, on ? "#b8fff0" : ["#8a78b0", "#6f9a94", "#a89080"][i % 3]);
      vline(s, x, 33, 4 + (i % 3) * 2, on ? "#ffffff" : "#c9bcd8");
    }
  },
  table(s, S) {
    mushroom(s, 43, 31, 4, 5);
    mushroom(s, 5, 31, 3, 4, ["#8a3f7a", "#c86ab0", "#ffd0f0"]);
    for (const x of [9, 32]) rock(s, S, (g, t) => poly(g, [[x, 30], [x + 1, 20], [x + 8, 20], [x + 9, 30]], (px, py) => t(px, py, S.stone)));
    part(s, (g) => poly(g, [[3, 12], [6, 10], [42, 10], [46, 13], [45, 22], [41, 24], [5, 24], [2, 20]], (x, y) => (y < 20 ? (noise(x >> 2, y >> 1, 8) < 0.15 ? S.stone[0] : S.stone[2]) : y < 21 ? S.stone[0] : S.stone[1])));
    for (let x = 6; x < 42; x += 4) s.px(x, 22, S.b.accent);
  },

  booth(s, S) {
    rock(s, S, (g, t) => poly(g, [[2, 45], [4, 34], [7, 22], [10, 13], [12, 6], [17, 6], [20, 14], [23, 23], [26, 34], [28, 45]], (x, y) => t(x, y, S.stone)));
    for (const [y, x0, x1] of [[15, 10, 19], [29, 6, 24]]) for (let x = x0; x < x1; x += 1) s.rect(x, y + Math.round(Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 2), 1, 2, S.stone[1]);
    part(s, (g) => oval(g, 15, 23.5, 6, 6, S.stone[2]));
    oval(s, 15, 23.5, 4.6, 4.6, S.b.trim);
    oval(s, 15, 23.5, 3.8, 3.8, [S.b.glass, shade(S.b.glass, -0.2), "#ffe9b0"]);
    vline(s, 15, 20, 8, S.b.trim);
    glow(s, 15, 23, 9, S.b.glow, 0.22);
    cluster(s, 0, 46, [[0, 3, 6]]);
  },
  // a grating between two props, on a rope with a stone at its end
  barrier(s, S, open) {
    const y = open ? 13 : 25;
    part(s, (g) => {
      for (let x = 36; x < 57; x += 5) {
        g.rect(x, y, 2, 16, S.wood[0]);
        g.px(x, y + 16, S.metal[2]);
        g.px(x + 1, y + 16, S.metal[0]);
      }
      for (const yy of [y + 3, y + 10]) g.rect(35, yy, 22, 2, S.wood[2]);
    });
    for (const x of [30, 58]) post(s, S, x, 17, 27);
    beam(s, S, 27, 13, 37, 2);
    vline(s, 62, 18, open ? 19 : 8, "#d8b074");
    rock(s, S, (g, t) => oval(g, 61.5, open ? 39 : 28, 2.6, 3.2, (px, py) => t(px, py, S.stone)));
  },

  goods(s, S, x, y, i) {
    if (i % 4 === 0) {
      // a box of ore
      rock(s, S, (g, t) => {
        for (const [dx, dy, r] of [[3, 5, 3], [8, 4, 3.4], [6, 3, 2.6]]) oval(g, x + dx, y + dy, r, r, (px, py) => t(px, py, S.b.roof));
      });
      for (const [dx, dy] of [[3, 3], [8, 2], [6, 4]]) s.px(x + dx, y + dy, S.gold[2]);
      box(s, x, y + 6, 12, 7, S.wood[0]);
      hline(s, x + 1, y + 7, 10, S.wood[2]);
      hline(s, x + 1, y + 10, 10, S.wood[1]);
    } else if (i % 4 === 1) {
      // light in a jar
      part(s, (g) => {
        g.rect(x + 3, y + 3, 6, 2, S.wood[2]);
        oval(g, x + 6, y + 9, 4.6, 4.2, ["#4fc4b0", "#2a8f84", "#a8f5e6"]);
      });
      for (const [dx, dy] of [[4, 8], [7, 10], [6, 7]]) s.px(x + dx, y + dy, "#ffffff");
    } else if (i % 4 === 2) {
      for (const [dx, r, c] of [[3, 3, "#c86ab0"], [8, 3.4, "#e08a4a"]]) part(s, (g) => {
        g.rect(x + dx, y + 6, 2, 3, "#e8dcc8");
        oval(g, x + dx + 1, y + 7, r, 4, tone(c), { top: true });
      });
      box(s, x, y + 8, 12, 5, S.wood[2]);
      for (let k = 2; k < 11; k += 3) vline(s, x + k, y + 9, 3, S.wood[0]);
    } else cluster(s, x, y + 13, [[0, 4, 7], [8, 4, 8], [3, 5, 12]], i % 8 === 3 ? VIOLET : AMBER);
  },

  // a ledge with a hollow for each of them, a crystal in it to charge from
  dock(s, S, f, bays, plug) {
    rock(s, S, (g, t) => shape(g, 1, 2, 95, 33, (x, y) => y > 6 + Math.sin(x * 0.21) * 2.4 + Math.sin(x * 0.57) * 1.2, (x, y) => t(x, y, S.b.roof)));
    s.rect(2, 29, 92, 3, S.stone[0]);
    hline(s, 2, 29, 92, S.stone[2]);
    for (const [x, color] of bays) {
      part(s, (g) => archShape(g, x - 8, 7, 16, 23, S.stone[2]));
      archShape(s, x - 6, 9, 12, 20, "#1d1626");
      glow(s, x, 21, 9, color, (f + x) % 4 < 2 ? 0.5 : 0.32);
      crystal(s, x - 5, 29, 4, 8, [shade(color, -0.45), shade(color, -0.15), shade(color, 0.35)]);
      crystal(s, x + 1, 29, 4, 7, [shade(color, -0.45), shade(color, -0.15), shade(color, 0.35)]);
      crystal(s, x - 3, 29, 6, 14, [shade(color, -0.35), color, shade(color, 0.6)]);
    }
    void plug;
  },

  roofs: [
    (s, S, alt) => {
      roof(s, S, 2, 4, 60, 18);
      if (alt) cluster(s, 40, 8, [[0, 4, 6], [4, 5, 8]], VIOLET);
      else mushroom(s, 18, 7, 4, 4);
    },
    (s, S, alt) => gable(s, S, 6, 6, 52, 16, { alt, thick: 5 }),
    // a mushroom cap: it grew, nobody built it
    (s, S, alt) => {
      const [cap, dark, light] = alt ? ["#b0568f", "#7c3a68", "#e694c6"] : ["#3fae9c", "#277a70", "#8af0dc"];
      for (let x = 6; x < 58; x += 1) s.rect(x, 20, 1, 3, x % 3 ? "#d8cbb4" : "#a8967e");
      part(s, (g) => oval(g, 32, 21, 30.5, 20, [cap, dark, light], { top: true }));
      for (const [x, y, r] of [[17, 13, 3], [30, 6, 3.4], [43, 12, 2.8], [25, 16, 1.8], [51, 17, 2], [37, 16, 1.6]]) oval(s, x, y, r, r * 0.75, [light, light, "#ffffff"]);
      hline(s, 3, 20, 58, light);
      glow(s, 32, 12, 26, light, 0.12);
    },
    // hides sewn together, over two poles
    (s, S, alt) => {
      const c = alt ? ["#8a6a52", "#64493a", "#b08c6e"] : ["#a87f4e", "#7a5832", "#d0a874"];
      for (const x of [4, 57]) pillar(s, x, 0, 3, 22, S.wood);
      part(s, (g) => poly(g, [[3, 6], [18, 9], [32, 4], [46, 9], [61, 5], [62, 20], [52, 22], [40, 20], [28, 22], [14, 20], [2, 22]], (x, y) => (Math.floor(x / 15) % 2 ? (y < 11 ? c[2] : c[0]) : y > 17 ? c[1] : y < 9 ? c[2] : mix(c[0], c[2], 0.35))));
      for (const x of [15, 30, 45]) for (let y = 9; y < 20; y += 3) hline(s, x - 1, y, 3, S.b.trim);
      crystal(s, 30, 7, 4, 7, alt ? AMBER : TEAL);
    },
  ],

  bench(s, S) {
    for (const x of [18, 38]) rock(s, S, (g, t) => oval(g, x + 4, 48, 5, 4, (px, py) => t(px, py, S.b.roof)));
    part(s, (g) => poly(g, [[15, 39], [18, 37], [46, 37], [49, 39], [48, 45], [45, 47], [18, 47], [15, 44]], (x, y) => (y < 43 ? (noise(x >> 2, y, 5) < 0.14 ? S.stone[0] : S.stone[2]) : S.stone[1])));
    for (let x = 19; x < 46; x += 4) s.px(x, 45, S.b.accent);
  },
  // a flat car off the old rails
  pallet(s, S) {
    for (const x of [15, 41]) part(s, (g) => oval(g, x + 4, 48, 3.4, 3.4, S.metal));
    for (const x of [15, 41]) s.rect(x + 3, 47, 2, 2, K);
    box(s, 12, 41, 40, 6, S.wood[0]);
    hline(s, 13, 42, 38, S.wood[2]);
    for (const x of [22, 32, 42]) vline(s, x, 42, 4, S.wood[1]);
    for (const x of [12, 48]) box(s, x, 40, 4, 8, S.metal[0]);
  },
  raw(s, S) {
    rock(s, S, (g, t) => oval(g, 40, 43, 8, 7, (x, y) => t(x, y, S.b.roof), { top: true }));
    cluster(s, 35, 40, [[0, 3, 5], [7, 3, 6], [3, 4, 8]]);
  },
  base(s, S, w) {
    blocks(s, 4, 31, w - 8, 17, S.stone, { bw: 18, bh: 6 });
    // runes along its face
    for (let i = 0; i < 24; i += 1) {
      const x = 10 + i * 11;
      if (x > w - 14) break;
      const n = Math.floor(noise(i, 3, 9) * 4);
      vline(s, x, 37, 6, S.b.accent);
      if (n % 2) line(s, x, 37, x + 3, 40, S.b.accent);
      if (n > 1) line(s, x, 42, x + 3, 39, S.b.accent);
      if (n === 0) vline(s, x + 3, 37, 6, S.b.accent);
      hline(s, x - 1, 44, 6, withAlpha(S.b.accent, 0.25));
    }
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) {
      const row = Math.floor((y - 8) / 8);
      const u = (x + row * 13) % 26;
      const n = noise(Math.floor((x + row * 13) / 26), row, 4);
      s.px(x, y, (y - 8) % 8 === 7 || u === 25 ? S.stone[1] : (y - 8) % 8 === 0 || u === 0 ? S.stone[2] : n < 0.3 ? mix(S.stone[0], S.stone[1], 0.3) : mix(S.stone[0], S.stone[2], 0.35));
    }
    s.rect(3, 28, w - 6, 3, S.b.trim);
    for (let x = 5; x < w - 5; x += 1) s.px(x, 28 + [0, 1, 2, 1][x % 4], S.gold[0]);
  },
  // three trees tied at the top, a stone to pull against
  mast(s, S) {
    for (const [x0, w, c] of [[28, 5, S.wood[1]], [9, 5, S.wood[0]], [43, 5, S.wood[0]]]) {
      line(s, x0, 190, 27, 22, K, w + 2);
      line(s, x0 + 1, 190, 28, 22, c, w);
      line(s, x0 + 1, 190, 28, 22, S.wood[2], 1);
    }
    for (let y = 60; y < 180; y += 36) {
      const half = 3 + Math.round(((y - 22) / 168) * 15);
      beam(s, S, 28 - half - 2, y, half * 2 + 8, 3);
    }
    for (let i = 0; i < 5; i += 1) hline(s, 24, 26 + i * 2, 12, i % 2 ? "#a07c48" : "#e0bd84");
    part(s, (g) => ringShape(g, 31, 18, 8, 5, S.wood[2]));
    part(s, (g) => oval(g, 31, 18, 2.6, 2.6, S.gold));
    vline(s, 39, 20, 112, "#d8b074");
    rock(s, S, (g, t) => poly(g, [[33, 134], [45, 134], [48, 142], [45, 153], [33, 153], [30, 142]], (x, y) => t(x, y, S.stone)));
    hline(s, 30, 143, 18, "#d8b074");
    lamp(s, S, 17, 120);
    for (const [x, y, r] of [[12, 194, 8], [28, 196, 8], [44, 194, 8]]) rock(s, S, (g, t) => oval(g, x, y, r, 6, (px, py) => t(px, py, S.b.roof), { top: true }));
  },
  // what grows round the signpost
  island(s, S) {
    for (const [x, y, r] of [[13, 64, 5], [49, 65, 5], [40, 61, 3]]) rock(s, S, (g, t) => oval(g, x, y, r, r * 0.8, (px, py) => t(px, py, S.b.roof), { top: true }));
    mushroom(s, 8, 66, 3, 5);
    mushroom(s, 20, 66, 4, 6);
    mushroom(s, 54, 67, 4, 7, ["#8a3f7a", "#c86ab0", "#ffd0f0"]);
    mushroom(s, 45, 67, 3, 4);
  },
};

// One of the old ones: a beard to the ground, a hammer, eyes that still see.
function elder(s, S, x, y, f) {
  const [base, dark, light] = S.stone;
  part(s, (g) => {
    g.rect(x + 1, y - 27, 11, 27, base);
    g.rect(x, y - 20, 13, 14, base);
    g.rect(x + 9, y - 27, 3, 27, dark);
    oval(g, x + 6.5, y - 29, 5, 5.4, [base, dark, light]);
    poly(g, [[x + 1, y - 32], [x + 6.5, y - 40], [x + 12, y - 32]], light);
    g.rect(x + 1, y - 32, 11, 2, S.gold[0]);
  });
  part(s, (g) => poly(g, [[x + 2, y - 27], [x + 11, y - 27], [x + 9, y - 14], [x + 6.5, y - 9], [x + 4, y - 14]], light), dark);
  vline(s, x + 6, y - 24, 11, base);
  for (const dx of [4, 8]) s.px(x + dx, y - 29, f % 8 === 3 ? base : S.b.accent);
  // the hammer stands before it
  part(s, (g) => {
    g.rect(x + 5, y - 10, 2, 9, S.wood[0]);
    g.rect(x + 2, y - 4, 9, 4, S.metal[0]);
  });
  hline(s, x + 2, y - 4, 9, S.metal[2]);
}
export { cluster, mushroom, beam, TEAL, VIOLET, AMBER };
