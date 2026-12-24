// Loxper city: what other people drive on the roads. A car and a bus for each environment, in a few colours; bikes and
// tractors are the place's own (vehicles.js) with somebody on them, and what works for a living is in traffic-models.js.
// Which kinds a place has, how big each is, and what to draw for one of them. Pure: no DOM, same input → same pixels.

import { BIOMES } from "./city-kit.js";
import { ramp } from "./player-art.js";
import { LEG_PICTURES, RIDE_ART } from "./ride-art.js";
import { BEHIND as AFTER, GLASS, WORKING, lit, onSide, pane, wheels, windowed } from "./traffic-models.js";
import { NIGHT_BEHIND, NIGHT_WORK, nightSign } from "./traffic-night.js";
import { CHROME, DARK, GROUND, LAMP, TAIL, TAU, above, ball, beam, box, drum, flat, glow, hazard, lamp, mirrored, pictureBook, rusty, side, slab, striped, track, viewOf } from "./vehicle-solids.js";
import { alwaysLit, bodyDrawables, vehicleDrawables, vehicleSkin } from "./vehicles.js";
import { withAlpha } from "./world-art.js";

// ---------------------------------------------------------------- cars

const CARS = {
  meadow: {
    name: "Little car",
    puff: "smoke",
    exhaust: { x: -18, y: 4, z: 3 },
    paints: ["#d63a34", "#5f9fc4", "#f0dca0", "#6fa05a"],
    solids: (color) => {
      const body = flat(color);
      return [
        ...wheels([10.6, -10.6], 6.4, 4.2, 2.6, { spokes: 0, rim: "#e6e2d6" }),
        side([[-16, 3], [16, 3], [18, 5], [17.6, 8.4], [14, 10.4], [-14, 10.8], [-17.6, 9], [-18, 5]], -7.4, 7.4, (tone, x, y, z, n) => (onSide(n) && [10.6, -10.6].some((c) => Math.hypot(x - c, z - 3.6) < 5.4) ? "#2b2a33" : onSide(n) && z > 7.6 && z < 8.6 ? CHROME : body(tone))),
        side([[-12.6, 10.2], [9, 10.2], [5, 16.2], [2, 17.6], [-6.4, 17.6], [-10.4, 16]], -6.2, 6.2, (tone, x, y, z, n) => (n[2] > 0.9 ? body(tone) : z > 11.2 && z < 16.4 && (onSide(n) ? Math.abs(x + 1.4) > 0.8 && x > -9.6 + (z - 11) * 0.3 && x < 7 - (z - 11) * 0.7 : Math.abs(y) < 5) ? pane(GLASS.day, onSide(n) ? x : y, z) : body(tone))),
        ...mirrored((s) => lamp(16.4, s * 5.2, 8, 1.8)),
        box(17.4, 19, -7, 7, 3.6, 5, flat(CHROME)),
        box(-19, -17.4, -7, 7, 3.6, 5, flat(CHROME)),
        ...mirrored((s) => box(-18.4, -17.2, s * 5.4 - 1, s * 5.4 + 1, 6, 8, glow(TAIL))),
      ];
    },
  },
  sand: {
    name: "Desert taxi",
    puff: "dust",
    exhaust: { x: -17, y: 5, z: 3 },
    paints: ["#e0c79a", "#4f9aa6", "#d98a4a", "#f2e2bc"],
    solids: (color) => {
      const body = rusty(color, "#b9692e", 5);
      return [
        ...wheels([11, -11], 6.8, 5.2, 3.2, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e", lugs: 7 }),
        box(-17, 17, -6.6, 6.6, 5, 11, lit((tone, x, y, z, n) => (onSide(n) && [11, -11].some((c) => Math.hypot(x - c, z - 5) < 6.2) ? "#3a332e" : onSide(n) && z > 9 && z < 10 ? (Math.floor(x + 40) % 4 < 2 ? "#2f2e3a" : "#f1c25a") : body(tone, x, y, z)), { low: 7, high: 9.4, half: 6.6, ends: [-17, 17] })),
        side([[-16, 11], [6.6, 11], [4.6, 18], [-15, 18]], -6, 6, windowed({ sill: 12.2, top: 16.6, every: 7, wide: 5.4, from: -14, to: 4.6, half: 6, body: (tone, x, y, z) => body(tone, x, y, z) })),
        box(-14, 3, -5.4, 5.4, 18.4, 19.2, striped("#7a4a26", 0, 3, 1)),
        // what's on the roof goes to the market
        drum(1, [-9.6, 0, 21], 2.4, -5, 5, striped("#b5482f", 1, 3, 1)),
        drum(1, [-4.6, 0, 21], 2.2, -4.6, 4.6, striped("#3d8fa0", 1, 4, 1)),
        box(-2, 2, -3.6, 3.6, 19.2, 23, striped("#a8703a", 2, 2, 1)),
        box(17, 18.6, -6.6, 6.6, 4.6, 6.4, flat("#8a7f70")),
      ];
    },
  },
  snow: {
    name: "Snow wagon",
    puff: "snow",
    exhaust: { x: -17, y: 5, z: 2 },
    paints: ["#2f6fc4", "#c4342e", "#3f7a5a", "#e0b23a"],
    solids: (color) => {
      const body = flat(color);
      return [
        ...wheels([11, -11], 6.6, 5, 3.4, { spokes: 4, rim: "#d9dfe8", lugs: 6 }),
        box(-17.4, 17.4, -6.8, 6.8, 5, 11.4, lit((tone, x, y, z, n) => (onSide(n) && [11, -11].some((c) => Math.hypot(x - c, z - 5) < 6) ? "#2b2a33" : onSide(n) && z < 6.4 ? "#e7edf5" : body(tone)), { low: 7.4, high: 9.8, half: 6.8, ends: [-17.4, 17.4] })),
        side([[-16.6, 11.4], [7.4, 11.4], [5, 18], [-16, 18]], -6.2, 6.2, windowed({ sill: 12.4, top: 16.6, every: 7.4, wide: 5.8, from: -14.6, to: 5, half: 6.2, body: (tone) => body(tone) })),
        // snow on the roof and the bonnet, skis over it
        box(-15.6, 4.6, -5.8, 5.8, 18, 19, flat("#f4f8fc")),
        box(8.4, 16, -5.6, 5.6, 11.4, 12, flat("#f4f8fc")),
        ...mirrored((s) => box(-15, 6, s * 2.4 - 0.9, s * 2.4 + 0.9, 20.4, 21.4, flat(s > 0 ? "#e2443f" : "#ffcf4d"))),
        ...[-11, 1].map((x) => box(x, x + 1.4, -4.4, 4.4, 19, 20.4, flat("#5b6478"))),
        box(17.4, 19, -6.8, 6.8, 4.4, 6.2, flat("#5b6478")),
      ];
    },
  },
  neon: {
    name: "Night car",
    puff: "spark",
    exhaust: { x: -18, y: 0, z: 5 },
    paints: ["#5a4fa0", "#8a3f7a", "#2f6a80", "#3b3460"],
    solids: (color) => {
      const body = flat(color);
      const line = { "#8a3f7a": "#ff5fa2", "#2f6a80": "#8ff8ea", "#3b3460": "#ffcf4d" }[color] ?? "#6ff0dc";
      return [
        ...wheels([11.4, -11], 6.8, 4.2, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: line, rimSize: 0.44 }),
        side([[-18, 3], [18, 2.6], [19.4, 5], [13, 8.4], [-17, 10], [-19, 7]], -7.6, 7.6, (tone, x, y, z, n) => (onSide(n) ? ([11.4, -11].some((c) => Math.hypot(x - c, z - 4.2) < 5.4) ? "#17142a" : z > 5.8 && z < 7 ? line : body(tone)) : n[0] > 0.3 && z < 7 && Math.abs(y) > 2 ? "#eafffb" : n[0] < -0.5 && z > 6.4 ? "#ff5fa2" : body(tone))),
        side([[-13, 9.4], [9.4, 8.6], [1, 14.4], [-6, 14.6]], -6, 6, (tone, x, y, z, n) => (n[2] > 0.95 ? body(tone) : pane(["#17142a", "#2c2749", "#7fd8e8"], onSide(n) ? x : y, z))),
        box(-5, 0, -6.2, 6.2, 14.4, 15, glow(line)),
      ];
    },
  },
  rust: {
    name: "Steam car",
    cosy: true,
    puff: "smoke",
    exhaust: { x: 9, y: 0, z: 21 },
    paints: ["#a8501e", "#6b7079", "#8a6a2a", "#5f6a4a"],
    solids: (color) => {
      const body = rusty(color, "#6b3412", 7);
      return [
        ...wheels([11, -10.6], 7, 5, 2.6, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 6, rimSize: 0.72, lugs: 8 }),
        box(-16, 15, -5.6, 5.6, 4, 7.4, flat("#3a3f47")),
        drum(0, [0, 0, 11], 4.8, 1, 15, (tone, x, y, z) => (Math.abs(x - 4) < 0.7 || Math.abs(x - 11) < 0.7 ? ramp("#d9a13a")[tone] : body(tone, x, y, z))),
        drum(0, [0, 0, 11], 3.8, 14, 16.4, (tone, x, y, z) => (Math.hypot(y, z - 11) < 2 ? LAMP : ramp("#d9a13a")[tone])),
        drum(2, [9, 0, 0], 1.5, 15, 20, flat("#3a3f47")),
        drum(2, [9, 0, 0], 2.2, 20, 21.6, flat("#d9a13a")),
        box(-15.4, 1, -6.4, 6.4, 7, 12, (tone, x, y, z, n) => (onSide(n) && z > 10.6 && Math.floor(x + 40) % 3 === 0 ? "#d9a13a" : body(tone, x, y, z))),
        box(-15, 0.4, -6, 6, 12, 18, windowed({ sill: 12.6, top: 16.6, every: 7.6, wide: 6, from: -14, to: 0, half: 6, glass: ["#7a4a2a", "#ffb54d", "#ffe0a0"], body: (tone, x, y, z) => body(tone, x, y, z) })),
        box(-16, 1.6, -6.8, 6.8, 18, 19.4, flat("#50545c")),
        ...mirrored((s) => box(-16.4, -15.2, s * 5 - 1, s * 5 + 1, 8.6, 10.6, glow(TAIL))),
      ];
    },
  },
  harbor: {
    name: "Fish van",
    puff: "smoke",
    exhaust: { x: -17, y: 5, z: 3 },
    paints: ["#f2f7f8", "#3f74c8", "#d1503c", "#e6b84a"],
    solids: (color) => {
      const body = flat(color);
      const band = color === "#f2f7f8" ? "#2f5fb3" : "#f2f7f8";
      return [
        ...wheels([11, -10.6], 6.8, 4.4, 2.8, { spokes: 0, rim: "#d5dde0" }),
        // two pieces: the solids are always bulging ones, and a van has a nose
        side([[-17, 4], [16.4, 4], [17.6, 6], [17, 11], [13, 12.4], [-17, 12.4]], -7, 7, lit((tone, x, y, z, n) => {
          if (onSide(n) && [11, -10.6].some((c) => Math.hypot(x - c, z - 4.4) < 5.6)) return "#3d4650";
          return onSide(n) && z > 10 && z < 12 ? band : body(tone);
        }, { low: 6.4, high: 9, half: 7 })),
        side([[-17, 12.4], [12.8, 12.4], [8.4, 19.4], [6, 20.4], [-16, 20.4], [-17, 19]], -7, 7, (tone, x, y, z, n) => {
          if (onSide(n)) {
            if (z > 13 && z < 18 && x > 1 && x < 11 - (z - 13) * 0.6) return pane(GLASS.day, x, z);
            // a fish on its side
            const [fx, fz] = [x + 7, z - 16.2];
            if ((fx * fx) / 15 + (fz * fz) / 4 < 1) return fx > 1.6 && fx < 2.8 && fz > 0 && fz < 1.2 ? DARK : band;
            if (fx < -3 && fx > -6 && Math.abs(fz) < (-fx - 2.6) * 0.8) return band;
          }
          return n[0] > 0.3 && z > 13 && z < 19 && Math.abs(y) < 5.8 ? pane(GLASS.day, y, z) : body(tone);
        }),
        box(17, 18.6, -7, 7, 3.8, 5.6, flat("#59636e")),
      ];
    },
  },
  orbit: {
    name: "Moon rover",
    cosy: true,
    puff: "ash",
    exhaust: { x: -15, y: 0, z: 2 },
    paints: ["#f08a3c", "#3d7bd9", "#4ab88a", "#d9a13a"],
    solids: (color) => [
      ...wheels([11.6, -11.6], 7.8, 5.2, 3.8, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }),
      box(-15.6, 15, -5.4, 5.4, 5, 8, flat("#aab0be")),
      side([[-15, 8], [6, 8], [6, 17], [2, 18.6], [-12, 18.6], [-15, 16]], -6.4, 6.4, (tone, x, y, z, n) => (onSide(n) && z > 9.4 && z < 11 ? ramp(color)[tone] : onSide(n) && [-9.6, -2.6].some((c) => Math.hypot(x - c, z - 14.2) < 2.2) ? pane(GLASS.dome, x, z) : ramp("#e8ebf2")[tone])),
      ball(6.4, 0, 12.6, 8, 5.8, 5.6, (tone, x, y, z) => (z < 9 ? ramp("#c3c8d4")[tone] : pane(GLASS.dome, x + y, z))),
      ...mirrored((s) => box(13.4, 15.4, s * 4 - 1.2, s * 4 + 1.2, 6, 8, glow(LAMP))),
      ...mirrored((s) => box(-16, -14.8, s * 4 - 1, s * 4 + 1, 10, 12, glow(TAIL))),
      drum(2, [-10, -3.6, 0], 0.6, 18, 25, flat("#aab0be")),
      ball(-10, -3.6, 25.4, 1.2, 1.2, 1.2, glow(color)),
    ],
  },
  cave: {
    name: "Cavern car",
    cosy: true,
    puff: null,
    exhaust: { x: -16, y: 0, z: 3 },
    paints: ["#b0622e", "#3f8a80", "#8a7562", "#7a4f8a"],
    solids: (color) => [
      ...wheels([10.6, -10.6], 7, 5.6, 3.6, { tyre: "#2d2637", rim: "#c98a3a", spokes: 4, lugs: 7, rimSize: 0.6 }),
      box(-16, 14, -5.6, 5.6, 4.6, 7, flat("#3d2e28")),
      side([[-16, 7], [13, 7], [16.4, 9], [15.6, 12], [5, 13], [-16, 13]], -6.4, 6.4, (tone, x, y, z, n) => (n[0] < -0.6 && z < 10 && Math.abs(y) > 3.6 ? TAIL : onSide(n) && z > 11.4 ? ramp("#c98a3a")[tone] : ramp(color)[tone])),
      // small windows, a roof that a stone may fall on
      side([[-13, 13], [6, 13], [3.4, 19], [-12.4, 19]], -5.8, 5.8, windowed({ sill: 13.6, top: 17.6, every: 7.6, wide: 5.4, from: -11.4, to: 4.6, half: 5.8, glass: GLASS.night, body: flat(color) })),
      above([[-14.4, -6.8], [5.4, -6.8], [5.4, 6.8], [-14.4, 6.8]], 19, 20.6, flat("#6b5d54")),
      ...[-13.4, -4.8, 3.8].map((x) => box(x, x + 1.4, -7.2, 7.2, 20, 21.4, flat("#8a7562"))),
      ...[-4, 0, 4].map((y) => drum(0, [0, y, 22.4], 1.7, 1.6, 4.6, (tone, x, py, z, n) => (n[0] > 0.6 ? "#fff1c8" : ramp("#c98a3a")[tone]))),
      drum(0, [0, 0, 9.8], 2.7, 14, 17.4, (tone, x, y, z, n) => (n[0] > 0.6 ? "#fff1c8" : ramp("#c98a3a")[tone])),
      ...mirrored((s) => lamp(15.6, s * 4.8, 9, 1.4, "#c98a3a")),
      box(-18, -16, -5, 5, 6, 12, hazard("#2d2637", "#ffd28a")),
    ],
  },
  rift: {
    name: "Shell pod",
    flies: 4,
    under: "#8affea",
    lamp: false,
    puff: "ion",
    exhaust: { x: -17, y: 0, z: 5 },
    paints: ["#ff7ac0", "#3fd6c8", "#ffcf4d", "#b98af0"],
    solids: (color) => {
      // ribs that run together at the back, like a cockle's
      const shell = (tone, x, y, z) => {
        const rib = Math.floor((Math.atan2(z - 8.6, y) / TAU + 1) * 22) % 2;
        const ring = Math.floor((x + 60) / 3.4) % 3 === 0;
        return ring ? ramp("#f7f0ff")[tone] : ramp(color)[Math.min(5, tone + rib)];
      };
      return [
        ball(-3, 0, 8.6, 13.4, 7.4, 7.6, shell),
        ball(-13.4, 0, 10.6, 4.6, 4.2, 4.6, shell),
        ball(-17, 0, 13.4, 2.6, 2.4, 2.6, flat("#f7f0ff")),
        ball(8, 0, 8.8, 8.4, 5.9, 5.7, (tone, x, y, z) => (z < 6 ? ramp("#d8c8f5")[tone] : pane(["#2f8f9a", "#8affea", "#eafffb"], x + y, z))),
        ...mirrored((s) => slab([[1, s * 6.6, 8], [-8, s * 6.6, 8], [-13, s * 11.4, 5.4], [-6, s * 11.4, 5.4]], 1, (tone, x, y) => (Math.abs(y) > 10 ? "#ffcf4d" : ramp("#f7f0ff")[tone]))),
        ...mirrored((s) => ball(13.4, s * 3.4, 5.4, 1.4, 1.2, 1.2, glow("#fff6cc"))),
        drum(2, [-2, 0, 0], 6.6, 0.6, 2, (tone, x, y, z, n, frame) => ["#8affea", "#c8fff4", "#3fd6c8"][(Math.floor(Math.hypot(x + 2, y)) + frame) % 3]),
      ];
    },
  },
};

// ---------------------------------------------------------------- buses

const BUSES = {
  meadow: {
    name: "Country bus",
    puff: "smoke",
    exhaust: { x: -29, y: 5, z: 3 },
    paints: ["#3f7a4a", "#b5482f", "#3f6fa0"],
    solids: (color) => {
      const half = 8;
      const two = (tone, x, y, z) => ramp(z > 11.6 ? "#f6ecd0" : z > 10.6 ? "#c9a85a" : color)[tone];
      const body = lit((tone, x, y, z, n) => (onSide(n) && [18, -17].some((c) => Math.hypot(x - c, z - 4.4) < 5.8) ? "#2b2a33" : two(tone, x, y, z)), { low: 6, high: 9, half });
      return [
        ...wheels([18, -17], 7.2, 4.6, 2.8, { spokes: 0, rim: "#e6e2d6" }),
        side([[-28, 3.4], [27, 3.4], [29, 6], [29, 17], [27, 22.6], [24, 24], [-26, 24], [-29, 21], [-29, 6]], -half, half, windowed({ sill: 13, top: 19.6, every: 7.6, wide: 5.8, from: -26, to: 26, half, body })),
        side([[-24, 24], [22, 24], [19, 25.4], [-21, 25.4]], -5.4, 5.4, flat("#f6ecd0")),
        box(27.6, 29.6, -5, 5, 20, 22.6, (tone, x, y, z) => (z > 20.6 && z < 22 && Math.floor(y + 20) % 3 ? "#ffcf4d" : DARK)),
        box(28.4, 30.2, -half, half, 3.6, 5.4, flat(CHROME)),
        // cases on the back of the roof
        box(-20, -13, -4, 1, 25.4, 28, striped("#8a5a30", 0, 7, 1)),
        box(-12, -7, -3, 3, 25.4, 27.4, flat("#5f7d8c")),
      ];
    },
  },
  sand: {
    name: "Desert bus",
    puff: "dust",
    exhaust: { x: -29, y: 5, z: 3 },
    paints: ["#3d8fa0", "#c8663a", "#7a4a8a"],
    solids: (color) => {
      const half = 8;
      // painted by hand, like every bus that crosses the sands
      const trim = (tone, x, y, z, n) => {
        if (onSide(n)) {
          if ([18, -17].some((c) => Math.hypot(x - c, z - 5) < 6.4)) return "#3a332e";
          if (z > 9 && z < 11.6) return (Math.floor((x + 60) / 3) + Math.floor(z)) % 2 ? "#f1c25a" : "#b5482f";
          if (z > 20.4) return Math.floor(x + 60) % 4 < 2 ? "#f1c25a" : color;
        }
        return ramp(z > 11.6 ? "#f2e2bc" : color)[tone];
      };
      return [
        ...wheels([18, -17], 7.2, 5.2, 3, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e", lugs: 7 }),
        box(-29, 27, -half, half, 4.4, 22, windowed({ sill: 13.4, top: 19.4, every: 7.8, wide: 5.6, from: -26, to: 26, half, body: lit(trim, { low: 6.6, high: 9, half }) })),
        box(27, 29.4, -6, 6, 4.4, 12, (tone, x, y, z, n) => (n[0] > 0.6 && Math.abs(y) < 3.6 ? (Math.floor(y + 20) % 2 ? "#3a332e" : "#d9c9a4") : n[0] > 0.6 ? LAMP : ramp(color)[tone])),
        ...mirrored((s) => box(-26, 22, s * 7 - 0.7, s * 7 + 0.7, 22, 23.6, flat("#7a4a26"))),
        // half a household on the roof
        drum(1, [-22, 0, 25.2], 3, -6, 6, striped("#b5482f", 1, 3, 1)),
        box(-18, -9, -5.6, 5.6, 22, 27, striped("#a8703a", 0, 3, 1)),
        ball(-4, -2.4, 25, 4.4, 3.8, 3.4, flat("#d9b97e")),
        ball(2.6, 2.6, 24.6, 3.6, 3.4, 2.8, flat("#e0672a")),
        box(8, 16, -5, 4, 22, 25.4, striped("#3d8fa0", 0, 4, 1)),
        box(29, 30.6, -half, half, 4, 5.8, flat("#8a7f70")),
      ];
    },
  },
  snow: {
    name: "Snow coach",
    puff: "snow",
    exhaust: { x: -28, y: 0, z: 2 },
    paints: ["#d13b34", "#2f6fc4", "#e0963a"],
    solids: (color) => {
      const half = 8.4;
      return [
        ...mirrored((s) => track([[-27, 3], [-24, 0], [22, 0], [26, 3.4], [24, 7], [-25, 7]], s > 0 ? 5.4 : -10, s > 0 ? 10 : -5.4)),
        box(-27, 25, -6, 6, 4, 8, flat("#5b6478")),
        side([[-28, 7.4], [24, 7.4], [28, 10], [28, 14], [24, 22.4], [21, 24.4], [-25, 24.4], [-28, 22]], -half, half, windowed({ sill: 13.6, top: 21, every: 9, wide: 7.4, from: -25.6, to: 25, half, body: lit((tone, x, y, z, n) => (onSide(n) && z > 10.6 && z < 12.2 ? "#f4f8fc" : ramp(color)[tone]), { low: 9, high: 12, half, wide: 3 }) })),
        box(-24, 20, -6.6, 6.6, 24.4, 25.6, flat("#f4f8fc")),
        ball(16, 0, 26, 1.6, 1.6, 1.8, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffd873" : "#ff9a1a")),
        ...[-20, -14].map((x) => box(x, x + 1.4, -8.8, -8, 14, 25, flat("#ffcf4d"))),
      ];
    },
  },
  neon: {
    name: "Night bus",
    puff: "spark",
    exhaust: { x: -29, y: 0, z: 6 },
    paints: ["#5a4fa0", "#8a3f7a", "#2f6a80"],
    solids: (color) => {
      const half = 8;
      const line = { "#8a3f7a": "#ff5fa2", "#2f6a80": "#8ff8ea" }[color] ?? "#6ff0dc";
      const body = (tone, x, y, z, n) => {
        if (onSide(n) && [18, -17].some((c) => Math.hypot(x - c, z - 4.4) < 5.8)) return "#17142a";
        if (n[2] < 0.7 && ((z > 8 && z < 9.2) || (z > 18.4 && z < 19.8))) return line;
        if (n[0] > 0.6 && z < 7.4 && Math.abs(y) > 3) return "#eafffb";
        if (n[0] < -0.6 && z < 7.4) return "#ff5fa2";
        return ramp(color)[tone];
      };
      const low = windowed({ sill: 10.6, top: 17, every: 6.4, wide: 5, from: -26.6, to: 27, half, glass: GLASS.night, body });
      const high = windowed({ sill: 21, top: 26.4, every: 6.4, wide: 5, from: -26.6, to: 27, half, glass: GLASS.night, body });
      return [
        ...wheels([18, -17], 7.2, 4.6, 2.8, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: line, rimSize: 0.44 }),
        side([[-29, 3.6], [28, 3.6], [29.4, 6], [29, 27], [27, 29], [-28, 29], [-29, 27]], -half, half, (tone, x, y, z, n, frame) => (z < 19 ? low : high)(tone, x, y, z, n, frame)),
        box(28.4, 30, -5.4, 5.4, 17.4, 20.2, (tone, x, y) => (Math.floor(y + 20) % 3 ? "#ffcf4d" : DARK)),
        box(-20, 18, -1, 1, 29, 29.8, glow(line)),
      ];
    },
  },
  rust: {
    name: "Steam bus",
    puff: "smoke",
    exhaust: { x: 22, y: 0, z: 30 },
    paints: ["#8a4a26", "#5f6a4a", "#6b7079"],
    solids: (color) => {
      const half = 8;
      const plate = rusty(color, "#5a2f18", 9);
      const body = (tone, x, y, z, n) => (n[2] < 0.7 && ((z > 10.4 && z < 11.6) || z > 21) ? (Math.floor(x + y + 60) % 4 === 0 ? "#ffe0a0" : ramp("#d9a13a")[tone]) : plate(tone, x, y, z));
      return [
        ...wheels([19, -17], 7.6, 5.6, 2.6, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 7, rimSize: 0.76, lugs: 9 }),
        box(-28, 28, -5.6, 5.6, 4, 8, flat("#3a3f47")),
        box(-29, 11, -half, half, 6.6, 23, windowed({ sill: 13, top: 20, every: 7.6, wide: 5.4, from: -26, to: 9, half, glass: ["#7a4a2a", "#ffb54d", "#ffe0a0"], body: lit(body, { low: 7.6, high: 9.8, half }) })),
        box(-30, 12.4, -half - 0.8, half + 0.8, 23, 24.6, flat("#50545c")),
        // its boiler goes in front, like a locomotive's
        drum(0, [0, 0, 12.4], 6, 11, 27, (tone, x, y, z) => ([15, 22].some((c) => Math.abs(x - c) < 0.8) ? ramp("#d9a13a")[tone] : rusty("#6b7079", "#a8501e", 4)(tone, x, y, z))),
        drum(0, [0, 0, 12.4], 4.8, 26, 28.6, (tone, x, y, z) => (Math.hypot(y, z - 12.4) < 2.5 ? LAMP : ramp("#3a3f47")[tone])),
        drum(2, [22, 0, 0], 2, 17, 28, flat("#3a3f47")),
        drum(2, [22, 0, 0], 3, 27, 30, flat("#a8501e")),
        ball(15.6, 0, 18.6, 2.6, 2.6, 2.4, flat("#d9a13a")),
        box(27, 30, -7, 7, 3.4, 6, hazard("#3a3f47", "#ffcf4d")),
      ];
    },
  },
  harbor: {
    name: "Harbour bus",
    puff: "smoke",
    exhaust: { x: -29, y: 5, z: 3 },
    paints: ["#2f5fb3", "#c8402e", "#2f8f8a"],
    solids: (color) => {
      const half = 8;
      const body = lit((tone, x, y, z, n) => {
        if (onSide(n)) {
          if ([18, -17].some((c) => Math.hypot(x - c, z - 4.4) < 5.8)) return "#3d4650";
          // a lifebelt on its side
          const ring = Math.hypot(x + 2, z - 9.4);
          if (ring < 3.6 && ring > 1.7) return Math.floor((Math.atan2(z - 9.4, x + 2) / Math.PI + 1) * 4) % 2 ? "#ffffff" : "#e2443f";
        }
        return ramp(z > 12 ? "#f2f7f8" : z > 11 ? "#ffcf4d" : color)[tone];
      }, { low: 6, high: 9, half });
      return [
        ...wheels([18, -17], 7.2, 4.6, 2.8, { spokes: 0, rim: "#d5dde0" }),
        side([[-29, 3.6], [28, 3.6], [29.4, 6], [29, 15], [26.6, 21.6], [-29, 21.6]], -half, half, windowed({ sill: 13, top: 19.6, every: 7.6, wide: 6, from: -26.4, to: 26, half, body })),
        // open on top, for the view
        ...mirrored((s) => box(-28.6, 20, s * 7.4 - 0.6, s * 7.4 + 0.6, 21.6, 25.4, (tone, x, y, z) => (z > 24.4 ? ramp(color)[tone] : Math.floor(x + 60) % 6 === 0 ? "#f2f7f8" : ramp("#d5dde0")[tone]), { hole: (x, y, z) => z > 22.4 && z < 24.4 && Math.floor(x + 60) % 6 !== 0 })),
        ...[-24, -16, -8, 0, 8].map((x) => box(x, x + 1.6, -6, 6, 21.6, 26, flat("#e2443f"))),
        box(20, 21.4, -half, half, 21.6, 26.4, flat("#f2f7f8")),
        box(28.6, 30.2, -half, half, 3.8, 5.6, flat("#59636e")),
      ];
    },
  },
  orbit: {
    name: "Moon shuttle",
    puff: "ash",
    exhaust: { x: -28, y: 0, z: 2 },
    paints: ["#f08a3c", "#3d7bd9", "#4ab88a"],
    solids: (color) => [
      ...wheels([20, 0, -20], 8, 5.2, 3.8, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }),
      box(-27, 26, -5.4, 5.4, 5, 8.4, (tone, x, y, z, n) => (onSide(n) && Math.floor(x + 60) % 6 < 3 ? ramp("#d9a13a")[tone] : ramp("#8a8e9c")[tone])),
      drum(0, [0, 0, 15.4], 8, -26, 21, (tone, x, y, z) => {
        if ([-26, -10, 6].some((c) => x > c && x < c + 2)) return ramp(color)[tone];
        const near = (((x + 26) % 8) + 8) % 8 - 5;
        return Math.abs(y) > 4 && Math.hypot(near, z - 16.4) < 2.4 ? pane(GLASS.dome, x, z) : ramp("#e8ebf2")[tone];
      }),
      ball(21, 0, 15.4, 8, 7.4, 7.4, (tone, x, y, z) => (z < 11.6 ? ramp("#c3c8d4")[tone] : pane(GLASS.dome, x + y, z))),
      ball(-26, 0, 15.4, 3.4, 7.4, 7.4, flat("#c3c8d4")),
      box(-20, -9, -4.4, 4.4, 23, 24.4, (tone, x, y) => ["#3d7bd9", "#2f5fb3"][(Math.floor(x + 60) + Math.floor(y + 20)) % 2]),
      ...mirrored((s) => box(26, 28, s * 4 - 1.3, s * 4 + 1.3, 6, 8.4, glow(LAMP))),
      ...mirrored((s) => box(-29, -27, s * 4.6 - 1.2, s * 4.6 + 1.2, 10, 12.6, glow(TAIL))),
      drum(2, [6, -3, 0], 0.7, 23, 29, flat("#aab0be")),
      ball(6, -3, 30.4, 3.2, 3.2, 1.6, flat("#ffffff")),
    ],
  },
  cave: {
    name: "Lantern omnibus",
    blinks: true,
    puff: null,
    exhaust: { x: -28, y: 0, z: 2 },
    paints: ["#7a4f3a", "#3f6a72", "#6a5a72"],
    solids: (color) => {
      const half = 8.2;
      const body = (tone, x, y, z, n) => (n[0] > 0.6 && z < 12.6 && Math.abs(y) > 3.6 && Math.abs(y) < 6.8 && z > 9 ? LAMP : n[0] < -0.6 && z < 12 && Math.abs(y) > 5 ? TAIL : ramp(z > 11.4 && z < 12.8 ? "#c98a3a" : z > 21 ? "#8a7562" : color)[tone]);
      return [
        ...mirrored((s) => track([[-26, 3], [-23, 0], [21, 0], [25, 3.4], [23, 7], [-24, 7]], s > 0 ? 5 : -9.4, s > 0 ? 9.4 : -5, "#2d2637")),
        box(-26, 24, -5.6, 5.6, 4, 8, flat("#3d2e28")),
        box(-28, 27, -half, half, 7.4, 22.6, (tone, x, y, z, n, frame) => {
          // round arches with warm light behind them
          if (onSide(n) && x > -26 && x < 25) {
            const u = (((x + 26) % 8.5) + 8.5) % 8.5 - 4.2;
            if (z > 14 && z < 20.6 && Math.abs(u) < 2.9 && (z < 18 || Math.hypot(u, z - 18) < 2.9)) return pane(GLASS.night, x, z);
          }
          if (n[0] > 0.6 && z > 14 && z < 20.6 && Math.abs(y) < 6.4) return pane(GLASS.night, y, z);
          return body(tone, x, y, z, n, frame);
        }),
        side([[-29, 22.6], [28, 22.6], [24, 26], [-25, 26]], -half - 0.8, half + 0.8, striped("#6b5d54", 0, 4, 1)),
        // lanterns along the roof, and one great lamp in front
        ...[-20, -6, 8].flatMap((x, i) => mirrored((s) => ball(x, s * 9.6, 20.4, 1.7, 1.5, 2, (tone, px, y, z, n, frame) => (frame === i ? "#fff6cc" : "#ffc46b")))),
        drum(0, [0, 0, 24.6], 2.9, 24, 28, (tone, x, y, z, n) => (n[0] > 0.6 ? "#fff1c8" : ramp("#c98a3a")[tone])),
        // trunks and a crystal for the market
        box(-22, -13, -4.6, 3, 26, 30, striped("#7a4f3a", 0, 3, 1)),
        beam([-6, 0, 26], [-5, 1.6, 34], 2.4, 0.5, (tone) => ramp("#5fe0d0")[Math.max(2, tone)]),
        beam([-3.4, -2, 26], [-1, -4, 31], 1.7, 0.4, (tone) => ramp("#b98af0")[Math.max(2, tone)]),
        box(27, 28.6, -7, 7, 4.6, 7, hazard("#2d2637", "#ffd28a")),
      ];
    },
  },
  rift: {
    name: "Whale bus",
    flies: 7,
    under: "#8affea",
    lamp: false,
    puff: null,
    exhaust: { x: -28, y: 0, z: 8 },
    box: { w: 104, h: 96, ox: 54, oy: 64 },
    cycle: LEG_PICTURES,
    picture: (v) => Math.floor((v.wheel ?? 0) / 9) % LEG_PICTURES,
    paints: ["#4f7fd0", "#8a5fd0", "#2f9f9a"],
    solids: (color, picture) => {
      const at = ((picture + 0.5) / LEG_PICTURES) * TAU;
      const beat = Math.sin(at) * 3.4;
      const skin = (tone, x, y, z, n) => {
        // a row of round windows along each flank, stars on its back, a pale belly
        if (Math.abs(y) > 5 && x > -17 && x < 14) {
          const u = (((x + 17) % 6.4) + 6.4) % 6.4 - 3.2;
          const far = Math.hypot(u, z - 13);
          if (far < 2) return pane(GLASS.night, x, z);
          if (far < 2.8) return "#f7f0ff";
        }
        if (z < 7.4) return Math.floor((y + 40) * 0.9) % 2 ? "#f7f0ff" : "#d8c8f5";
        if (n[2] > 0.3 && (Math.floor(x * 0.8 + 60) * 7 + Math.floor(y * 0.8 + 40) * 5) % 19 === 0) return "#fff6cc";
        return ramp(color)[tone];
      };
      return [
        ball(2, 0, 12, 25, 9.6, 9.2, skin),
        ball(13, 0, 11.4, 14, 8.6, 8, skin),
        beam([-17, 0, 12], [-31, 0, 12 + beat * 0.6], 6, 2.2, skin),
        ...mirrored((s) => slab([[-28, s * 0.4, 12 + beat * 0.6], [-34, s * 0.4, 12 + beat], [-42, s * 11, 13 + beat * 1.5], [-35, s * 11, 13 + beat * 1.4]], 1.5, flat(color))),
        ...mirrored((s) => slab([[9, s * 7.6, 7.4], [1, s * 7.6, 7.4], [-6, s * 17, 5.4 - beat * 0.7], [0, s * 17, 5.4 - beat * 0.7]], 1.4, flat(color))),
        ...mirrored((s) => ball(20.4, s * 6.4, 11.4, 1.5, 1, 1.7, (tone, x) => (x > 20.8 ? "#ffffff" : "#16121f"))),
        // the captain's glass house, and what it breathes out
        ball(8, 0, 21, 5.4, 4.4, 3.6, (tone, x, y, z) => pane(["#2f8f9a", "#8affea", "#eafffb"], x + y, z)),
        drum(2, [8, 0, 0], 5.8, 19, 20.4, flat("#ffcf4d")),
        ...[0, 1, 2].map((i) => ball(-2 - i * 1.4, Math.sin(at + i) * 1.6, 23 + i * 3.4, 1.3 - i * 0.25, 1.3 - i * 0.25, 1.3 - i * 0.25, glow(["#8affea", "#eafffb", "#ffa6d8"][i]))),
      ];
    },
  },
};

// ---------------------------------------------------------------- which kinds, and how big

// Everything that moves in a place besides the owner and the crew. What flies: flyer; what sails: fishing, sailing, ferry.
export const TRAFFIC_KINDS = {
  meadow: ["bike", "car", "bus", "van", "truck", "tractor", "cart", "fishing", "sailing", "ferry"],
  sand: ["bike", "car", "bus", "truck", "cart", "camels", "fishing", "sailing"],
  snow: ["bike", "car", "bus", "plow", "sleigh"],
  neon: ["bike", "car", "bus", "taxi", "van", "tram", "flyer", "fishing", "ferry"],
  rust: ["bike", "car", "bus", "truck", "tanker", "tractor"],
  harbor: ["bike", "car", "bus", "truck", "forklift", "trike", "fishing", "sailing", "ferry"],
  orbit: ["bike", "car", "bus", "truck", "tanker", "flyer"],
  cave: ["bike", "car", "bus", "carts", "beetle", "fishing"],
  rift: ["bike", "car", "bus", "ray", "loop", "flyer"],
};

// Who comes out when the others go home; at which hours: traffic-day.js.
export const NIGHT_KINDS = { meadow: ["nightbus", "milk"], sand: ["lantern"], snow: ["sweeper", "milk"], neon: ["nightbus", "sweeper"], rust: ["sweeper"], harbor: ["nightbus", "sweeper"], orbit: ["sweeper"], cave: ["lantern"], rift: ["moon"] };

// px. long: from bumper to bumper · wide: half its width · tail: what follows, its middle so far behind the first one's.
const sized = (long, wide, tail = []) => ({ long, wide, tail, back: tail.length ? tail.at(-1).at + tail.at(-1).long / 2 - long / 2 : 0 });
export const SHAPE = {
  bike: sized(28, 4), car: sized(38, 8), taxi: sized(38, 8), van: sized(42, 8), bus: sized(60, 9), truck: sized(56, 9), tanker: sized(58, 9), plow: sized(48, 11),
  forklift: sized(36, 7), trike: sized(36, 7), beetle: sized(38, 9), ray: sized(38, 14), loop: sized(28, 7),
  tractor: sized(34, 9, [{ at: 41, long: 32 }]),
  tram: sized(47, 8, [{ at: 48, long: 47 }, { at: 96, long: 47 }]),
  cart: sized(34, 6, [{ at: 33, long: 32 }]),
  sleigh: sized(34, 6, [{ at: 33, long: 32 }]),
  camels: sized(36, 6, [{ at: 42, long: 36 }, { at: 84, long: 36 }, { at: 126, long: 36 }]),
  carts: sized(32, 7, [{ at: 30, long: 24 }, { at: 57, long: 24 }]),
  nightbus: sized(60, 9), sweeper: sized(42, 9), moon: sized(34, 8),
  milk: sized(34, 6, [{ at: 33, long: 32 }]),
  lantern: sized(36, 8, [{ at: 34, long: 32 }]),
  flyer: sized(38, 8), fishing: sized(48, 9), sailing: sized(46, 9), ferry: sized(86, 14),
};
export const LENGTH = Object.fromEntries(Object.entries(SHAPE).map(([kind, { long }]) => [kind, long]));

const LEGS = { cart: "horse", sleigh: "horse", camels: "camel", beetle: "beetle", milk: "horse", lantern: "horse" };
/** Whose legs a kind walks on (GAITS in ride-art.js), or null. */
export const legsOf = (kind, biome = null) => (kind === "lantern" && biome === "cave" ? "beetle" : LEGS[kind] ?? null);

// The night bus: the day's, in dark blue with a moon on it.
const nightly = (place, x, z, { paint = "#33417c", ...look } = {}) => [place, { ...BUSES[place], name: "Night bus", ...look, paints: [paint], solids: (color) => [...BUSES[place].solids(color), ...nightSign(x, z)] }];
const bus = { box: { w: 80, h: 82, ox: 40, oy: 56 }, foot: { x: 29, y: 8 }, cosy: true };
const BEHIND = { ...AFTER, ...NIGHT_BEHIND };
const ART = {
  car: { box: { w: 60, h: 62, ox: 30, oy: 44 }, foot: { x: 17, y: 7 }, looks: CARS },
  bus: { ...bus, looks: BUSES },
  nightbus: { ...bus, box: { w: 80, h: 90, ox: 40, oy: 64 }, looks: Object.fromEntries([nightly("meadow", 6, 25.4), nightly("harbor", 24, 21.6), nightly("neon", 12, 29.8, { paint: "#2c2749", name: "Owl line" })]) },
  ...WORKING,
  ...NIGHT_WORK,
  ...Object.fromEntries(["trike", "beetle", "ray", "loop"].map((kind) => [kind, { ...RIDE_ART[kind], rider: true }])),
};
const placeIn = (art, biome) => (!art.looks || art.looks[biome] ? (BIOMES[biome] ? biome : "meadow") : Object.keys(art.looks)[0]);
const built = new Map();
// kind: "cart", or "cart+0" for what follows it. look: "<place>:<colour's number>"
function modelOf(kind, look) {
  const key = `${kind}:${look}`;
  if (!built.has(key)) {
    const [name, part] = kind.split("+");
    const [place, paint] = look.split(":");
    const art = part === undefined ? ART[name] : BEHIND[name][part];
    const base = { ...art, ...(art.looks?.[place] ?? {}) };
    built.set(key, { ...base, solids: (picture) => base.solids(base.paints[Number(paint) % base.paints.length], picture, place) });
  }
  return built.get(key);
}
const book = pictureBook(modelOf, {}, 520);

/** What a kind is called in a place, in how many colours it comes, whether somebody is seen on it, and what follows it. */
export function trafficSkin(biome, kind) {
  const { tail } = SHAPE[kind];
  if (kind === "bike" || kind === "tractor") return { name: vehicleSkin(biome, kind === "bike" ? kind : "hauler").name, paints: 1, rider: true, tail };
  const model = modelOf(kind, `${placeIn(ART[kind], biome)}:0`);
  return { name: model.name, paints: Math.max(model.paints.length, BEHIND[kind]?.[0].looks?.[biome]?.paints?.length ?? 0), rider: Boolean(model.rider || BEHIND[kind]?.[0].rider), tail };
}

// v: { kind, x, y, angle, heading, view, wheel, speed, paint, rider, tail, z (what flies) }
// time: the moment (world.time): from dusk to dawn everybody has the lights on, as `glow` and `light` (world-light.js)
export function trafficDrawables(v, { biome = "meadow", t = 0, still = false, time = null } = {}) {
  if (v.kind === "bike") return vehicleDrawables(v, { biome, t, rider: v.rider, time, reducedMotion: still });
  if (v.kind === "tractor") return vehicleDrawables({ ...v, kind: "hauler", trailer: v.tail?.[0] ?? null }, { biome, t, rider: v.rider, time, reducedMotion: still });
  const place = placeIn(ART[v.kind], biome);
  const look = `${place}:${v.paint ?? 0}`;
  const night = alwaysLit(place, time);
  const own = Boolean(modelOf(v.kind, look).rider);
  const out = [];
  if (v.layer === "sea" && v.speed > 4 && !still) out.push(wakeDrawable(v, t));
  out.push(...bodyDrawables(v, { kind: v.kind, look, model: modelOf(v.kind, look), book, biome }, { t, rider: own ? v.rider : null, night, time, reducedMotion: still }));
  if (v.tail) for (let k = 0; k < v.tail.length; k += 1) {
    const kind = `${v.kind}+${k}`;
    const model = modelOf(kind, look);
    out.push(...bodyDrawables({ ...v.tail[k], id: v.id, paint: v.paint, speed: v.speed, brakes: v.brakes, kind: v.kind }, { kind, look, model, book, biome }, { t, rider: model.rider ? v.rider : null, night, time, reducedMotion: still }));
  }
  if (v.tail && time) twoPools(out);
  if (v.layer === "air") for (const d of out) if (d.layer === 1) d.layer = 2;
  return out;
}

// A train of cars throws no more light on the road than one: in front, and somewhere along it.
function twoPools(out) {
  const lit = out.filter((d) => d.light);
  if (lit.reduce((n, d) => n + d.light.length, 0) <= 2) return;
  const last = lit.length > 2 ? lit[2] : lit.at(-1);
  for (const d of lit) d.light = d === lit[0] || d === last ? d.light.slice(0, 1) : [];
}

// Two lines of foam that open behind a boat, and a little at its bow.
function wakeDrawable(v, t) {
  const { long, wide } = SHAPE[v.kind];
  const a = viewOf(v.angle);
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const reach = Math.round(26 + v.speed * 0.8);
  const room = long / 2 + reach + wide;
  return {
    key: null,
    x: Math.round(v.x - room),
    y: Math.round(v.y - room * 0.7),
    w: Math.ceil(room * 2),
    h: Math.ceil(room * 1.4),
    sortY: v.y - long,
    layer: 0,
    paint: (s) => {
      for (let d = 0; d < reach + long * 0.6; d += 2) {
        const back = long / 2 - 4 - d;
        const old = d / (reach + long * 0.6);
        const off = Math.min(wide + 1, 2 + d * 0.5) + Math.max(0, d - long * 0.8) * 0.26;
        // the foam is thicker here and thinner there, and drifts back
        const wave = Math.sin(d * 0.55 - t * 5);
        if (wave < -0.5 + old * 0.9) continue;
        for (const side of [-1, 1]) {
          const [px, py] = [v.x + back * cos - side * off * sin, v.y + (back * sin + side * off * cos) * GROUND];
          s.rect(Math.round(px), Math.round(py), wave > 0.6 && old < 0.6 ? 3 : 2, 1, withAlpha(old < 0.4 ? "#ffffff" : "#cfe9f2", 0.75 * (1 - old)));
        }
      }
      for (let d = 0; d < reach * 0.7; d += 3) {
        const back = -long / 2 - d;
        const wob = Math.sin(d * 1.7 + t * 4) * (1 + d * 0.05);
        s.rect(Math.round(v.x + back * cos - wob * sin), Math.round(v.y + (back * sin + wob * cos) * GROUND), 2, 1, withAlpha("#ffffff", 0.45 * (1 - d / (reach * 0.7))));
      }
    },
  };
}
