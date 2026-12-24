// Loxper city: who drives when the others sleep: the street sweeper, the milk cart before dawn, the tea cart with its
// lanterns, the lamplighter's beetle, the piste groomer, a small moon. The night bus is the place's own bus (traffic-art.js)
// in a coat of dark blue. When each of them is out: traffic-day.js. Pure: no DOM, same input → same pixels.

import { ramp } from "./player-art.js";
import { RIDE_ART } from "./ride-art.js";
import { CHROME, DARK, LAMP, TAIL, TAU, above, ball, beam, box, drum, flat, glow, hazard, lamp, mirrored, rusty, side, slab, striped, track, wheel } from "./vehicle-solids.js";
import { GLASS, cartHorse, lit, onSide, pane, sledge, wheels, wheelsOf } from "./traffic-models.js";

const WARN = (tone, x, y, z, n, frame) => (frame === 1 ? "#ffe9a8" : "#ff9a1a"); // a warning lamp that turns
// A round brush lying on the road in front, its bristles in turn light and dark; it turns as the sweeper drives.
const brush = (x, y, bristles, hub) => [
  drum(2, [x, y, 0], 4.8, 0.2, 2.2, (tone, px, py, z, n, frame) => ramp(Math.floor((Math.atan2(py - y, px - x) / TAU + 1) * 12 + frame * 0.67) % 2 ? bristles : hub)[tone]),
  drum(2, [x, y, 0], 1.7, 2, 4, flat(hub)),
];

const sweeper = {
  box: { w: 66, h: 68, ox: 33, oy: 46 },
  foot: { x: 19, y: 8 },
  blinks: true,
  shines: ["#ffe9a8", "#ff9a1a"],
  looks: {
    // nobody sits in it: an eye, two brushes, and a wet street behind
    neon: {
      name: "Sweeping robot",
      puff: "spray",
      exhaust: { x: -18, y: 0, z: 1 },
      paints: ["#c9ced8", "#5a4fa0", "#2f6a80"],
      solids: (color) => {
        const line = { "#5a4fa0": "#ff5fa2", "#2f6a80": "#8ff8ea" }[color] ?? "#6ff0dc";
        return [
          ...wheels([8, -11], 6, 3.6, 2.6, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: line, rimSize: 0.44 }),
          ...mirrored((s) => brush(16, s * 6.4, "#8a86a8", "#3b3460")).flat(),
          side([[-18, 3], [12, 3], [14.6, 6], [12, 14], [6, 17.6], [-15, 17.6], [-18.6, 14]], -7, 7, (tone, x, y, z, n) => {
            if (n[2] > 0.8) return Math.abs(y) < 1 ? line : ramp(color)[tone];
            if (onSide(n)) return z > 5.6 && z < 6.8 ? line : z > 9.6 && z < 13.6 && x < -6 ? (Math.floor(x + 60) % 3 ? "#17142a" : ramp("#544b86")[tone]) : ramp(color)[tone];
            if (n[0] < -0.6) return z > 6 && z < 8 ? "#ff5fa2" : ramp(color)[tone];
            return ramp(color)[tone];
          }),
          // the eye looks where it goes
          drum(0, [0, 0, 11], 3.6, 11, 14.6, (tone, x, y, z) => { const far = Math.hypot(y, z - 11); return far < 1.4 ? "#ffffff" : far < 2.6 ? "#6ff0dc" : "#17142a"; }),
          drum(2, [-4, 0, 0], 1.8, 17.6, 20.4, WARN),
          drum(2, [-12, 3.4, 0], 0.5, 17, 24, flat("#544b86")),
          ball(-12, 3.4, 24.4, 1.1, 1.1, 1.1, glow(line)),
        ];
      },
    },
    harbor: {
      name: "Quay sweeper",
      puff: "spray",
      exhaust: { x: -18, y: 0, z: 1 },
      paints: ["#ff9a4a", "#3a86c0", "#f2f7f8"],
      solids: (color) => [
        ...wheels([9, -12], 6.4, 4.4, 2.8, { spokes: 0, rim: "#d5dde0" }),
        ...mirrored((s) => brush(17, s * 6, "#e8c65a", "#3d4650")).flat(),
        side([[-19, 4], [2, 4], [2, 17], [-4, 19.4], [-16, 19.4], [-19.4, 16]], -7, 7, lit((tone, x, y, z, n) => (onSide(n) && z > 9 && z < 11.6 ? (Math.floor((x + z + 60) / 2.6) % 2 ? "#3d4650" : "#f2f7f8") : ramp(color)[tone]), { low: 5.6, high: 8, half: 7 })),
        side([[2, 4], [13, 4], [14.4, 7], [13.6, 11], [9.4, 20], [2, 20.6]], -6.4, 6.4, (tone, x, y, z, n) => {
          if (n[0] > 0.6 && z < 9 && Math.abs(y) > 3.4) return LAMP;
          if (z > 10.6 && z < 18.8 && (onSide(n) ? x > 3.4 && x < 13 - (z - 9) * 0.42 : n[0] > 0.3 && Math.abs(y) < 5.2)) return pane(GLASS.day, onSide(n) ? x : y, z);
          return ramp("#f2f7f8")[tone];
        }),
        box(3, 9, -6.6, 6.6, 20.4, 21.4, flat("#59636e")),
        drum(2, [6, 0, 0], 1.7, 21.4, 24, WARN),
      ],
    },
    rust: {
      name: "Ash sweeper",
      puff: "smoke",
      exhaust: { x: -6, y: 0, z: 26 },
      paints: ["#8a6a2a", "#6b7079", "#a8501e"],
      solids: (color) => {
        const plate = rusty(color, "#5a2f18", 6);
        return [
          ...wheels([9, -12], 7, 5.2, 2.8, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 6, rimSize: 0.72, lugs: 8 }),
          ...mirrored((s) => brush(17.4, s * 6, "#c99a5c", "#3a3f47")).flat(),
          box(-19, 13, -5.4, 5.4, 4.4, 8, flat("#3a3f47")),
          // it drinks the ash into a drum
          drum(0, [0, 0, 13.6], 7, -18.6, 2, (tone, x, y, z, n) => ([-17, -8.4, 0].some((c) => Math.abs(x - c) < 0.9) ? ramp("#d9a13a")[tone] : plate(tone, x, y, z))),
          drum(2, [-6, 0, 0], 1.6, 19, 26, flat("#3a3f47")),
          drum(2, [-6, 0, 0], 2.3, 25, 26.6, flat("#d9a13a")),
          side([[3, 7], [13, 7], [13, 12], [10, 21], [3, 21]], -6.6, 6.6, (tone, x, y, z, n) => (z > 12.6 && z < 19 && (onSide(n) ? x > 4.6 && x < 11.4 - (z - 12) * 0.3 : n[0] > 0.3 && Math.abs(y) < 5) ? pane(GLASS.fire, onSide(n) ? x : y, z) : plate(tone, x, y, z))),
          box(2.4, 11, -7, 7, 21, 22.2, flat("#50545c")),
          ...mirrored((s) => lamp(13.4, s * 4.6, 9.6, 1.8, "#d9a13a")),
          ...mirrored((s) => box(-20, -18.4, s * 4 - 1.1, s * 4 + 1.1, 7, 9.2, glow(TAIL))),
          drum(2, [6, 0, 0], 1.6, 22.2, 24.6, WARN),
        ];
      },
    },
    orbit: {
      name: "Dust rover",
      puff: "ash",
      exhaust: { x: -19, y: 0, z: 1 },
      paints: ["#e8ebf2", "#4ab88a", "#3d7bd9"],
      solids: (color) => [
        ...wheels([10, -1, -12], 7, 4.4, 3.4, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }),
        ...mirrored((s) => brush(17, s * 6, "#c3c8d4", "#5d6170")).flat(),
        box(-18, 13, -5.6, 5.6, 5, 8, flat("#aab0be")),
        side([[-18, 8], [-1, 8], [-1, 15], [-5, 17.6], [-15, 17.6], [-18, 15]], -6.4, 6.4, lit((tone, x, y, z, n) => (onSide(n) && z > 10 && z < 12 ? hazard("#5d6170", "#ffcf4d", 0)(tone, x, y, z) : ramp(color)[tone]), { low: 8.4, high: 10.6, half: 6.4 })),
        ball(6, 0, 12.4, 7.4, 5.8, 6, (tone, x, y, z) => (z < 9.4 ? ramp("#c3c8d4")[tone] : pane(GLASS.dome, x + y, z))),
        ...mirrored((s) => box(12.6, 14.6, s * 4 - 1.2, s * 4 + 1.2, 6, 8.2, glow(LAMP))),
        drum(2, [-10, 0, 0], 1.6, 17.6, 20, WARN),
      ],
    },
    // it combs the snow of the streets and the pistes into cord
    snow: {
      name: "Piste groomer",
      puff: "snow",
      exhaust: { x: -19, y: 0, z: 1 },
      foot: { x: 19, y: 10 },
      paints: ["#c4342e", "#2f6fc4", "#f2b92a"],
      solids: (color) => [
        ...mirrored((s) => track([[-15, 3], [-12, 0], [10, 0], [14, 3.4], [12, 7.4], [-13, 7.4]], s > 0 ? 4.6 : -10, s > 0 ? 10 : -4.6)),
        box(-14, 12, -5, 5, 4, 9, flat("#5b6478")),
        side([[-2, 8], [9, 8], [11, 12], [7, 21], [-2, 21.6]], -7, 7, (tone, x, y, z, n) => (z > 12 && z < 20 && (onSide(n) ? x > -0.6 && x < 10.4 - (z - 11) * 0.42 : n[0] > 0.3 && Math.abs(y) < 5.8) ? pane(GLASS.day, onSide(n) ? x : y, z) : ramp(color)[tone])),
        box(-2.6, 8, -7.4, 7.4, 21.2, 22.6, flat("#f4f8fc")),
        // four lamps on the roof: it works when nobody skis
        ...[-5, -1.8, 1.8, 5].map((y) => drum(0, [0, y, 24], 1.5, 4, 7, (tone, x, py, z, n) => (n[0] > 0.5 ? LAMP : ramp("#5b6478")[tone]))),
        drum(2, [-0.6, 0, 0], 1.6, 22.6, 25, WARN),
        box(-13, -3, -6, 6, 9, 12.4, striped("#5b6478", 0, 3, 1)),
        // the blade in front, the comb behind
        ...mirrored((s) => beam([10, s * 3.4, 5], [16.6, s * 4, 4], 0.9, 0.9, flat("#5b6478"))),
        slab([[17, -12, 0.6], [17, 12, 0.6], [18.4, 12, 8.4], [18.4, -12, 8.4]], 1.4, (tone, x, y, z) => (z < 2 ? "#2b2a33" : ramp(color)[tone])),
        box(-20, -17.4, -10.4, 10.4, 0.4, 3.4, (tone, x, y) => ramp(Math.floor(y + 40) % 2 ? "#5b6478" : "#d9dfe8")[tone]),
        ...mirrored((s) => box(-14.4, -13, s * 4 - 1.2, s * 4 + 1.2, 9.4, 11.6, glow(TAIL))),
      ],
    },
  },
};

// ---------------------------------------------------------------- before dawn, with horse and cart

const churn = (x, y, z) => [
  drum(2, [x, y, 0], 2.5, z, z + 5.4, (tone, px, py, pz) => ramp(pz > z + 3.6 && pz < z + 4.4 ? "#8b919b" : "#d5dbe4")[tone]),
  drum(2, [x, y, 0], 1.5, z + 5.4, z + 7, flat("#d5dbe4")),
  drum(2, [x, y, 0], 2, z + 7, z + 8, flat("#8b919b")),
];
const milk = { ...cartHorse, looks: { meadow: { name: "Milk cart" }, snow: { name: "Milk sleigh", breath: [{ x: 20, y: 0, z: 20 }] } } };
const milkBehind = {
  ...sledge,
  puff: null,
  lantern: { x: 12, y: -5.6, z: 14 },
  seat: { x: 10.4, z: 14.4 },
  looks: {
    meadow: {
      paints: ["#7fb0d0", "#f0dca0", "#7fae5e"],
      solids: (color) => [
        ...wheelsOf(9.6, 4.6, "#f6ecd0"),
        ...wheelsOf(-9, 5.6, "#f6ecd0"),
        box(-15, 15, -5.4, 5.4, 6.4, 8.2, flat("#5a3a22")),
        ...mirrored((s) => box(-15, 8, s * 6 - 0.5, s * 6 + 0.5, 8, 11.6, (tone, x, y, z) => ramp(z > 10.6 ? "#f6ecd0" : color)[tone])),
        ...[-12, -6.4, -0.8, 4.6].flatMap((x) => [...churn(x, -2.9, 8.2), ...churn(x, 2.9, 8.2)]),
        box(8.4, 13, -5.4, 5.4, 12, 13.4, flat(color)),
        box(8, 9.2, -5.4, 5.4, 8, 17, flat(color)),
        box(13, 16, -5, 5, 7.4, 8.6, flat("#7a4a26")),
      ],
    },
    snow: {
      paints: ["#3d6aa8", "#a8703a", "#4f7a5a"],
      solids: (color) => [
        ...mirrored((s) => box(-15, 12, s * 5.4 - 0.7, s * 5.4 + 0.7, 0, 1.2, flat("#a8703a"))),
        ...mirrored((s) => beam([12, s * 5.4, 0.6], [17, s * 5.4, 4.6], 0.7, 0.7, flat("#a8703a"))),
        ...[-11, 6].flatMap((x) => mirrored((s) => beam([x, s * 5.4, 1], [x, s * 4.8, 6], 0.7, 0.7, flat("#a8703a")))),
        box(-15, 13.6, -6, 6, 5.4, 7.2, striped("#8a5a34", 1, 3, 1)),
        ...mirrored((s) => box(-15, 8, s * 6 - 0.5, s * 6 + 0.5, 7, 10.4, flat(color))),
        ...[-12, -6.4, -0.8].flatMap((x) => [...churn(x, -2.9, 7.2), ...churn(x, 2.9, 7.2)]),
        // loaves in a basket under a cloth
        box(2.4, 7, -4.6, 4.6, 7.2, 11, striped("#c99a5c", 2, 2, 1)),
        ball(4.6, 0, 11, 2.4, 4.4, 1.8, flat("#f4f8fc")),
        box(8.4, 13, -5.4, 5.4, 11, 12.6, flat(color)),
        box(8, 9.2, -5.4, 5.4, 7, 16.4, flat(color)),
      ],
    },
  },
};

// ---------------------------------------------------------------- with many small lights

const BULBS = ["#ffb45a", "#ff6f5a", "#ffe07a", "#5fd0c0", "#c98aff"];
// Paper lanterns on a line from one point to another.
const lanterns = ([x0, y0, z0], [x1, y1, z1], n, from = 0, r = 1.6) => Array.from({ length: n }, (_, i) => {
  const k = (i + 0.5) / n;
  const [x, y, z] = [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k - Math.sin(k * Math.PI) * 1.4];
  return ball(x, y, z, r, r, r * 1.2, glow(BULBS[(i + from) % BULBS.length]));
});
const lantern = {
  ...cartHorse,
  looks: {
    sand: { name: "Tea cart" },
    // the lamplighter comes when the bell has rung, and leaves a small light wherever somebody is still up
    cave: { ...RIDE_ART.beetle, name: "Lamplighter", rider: true, gaits: "beetle", breath: null },
  },
};
const lanternBehind = {
  ...sledge,
  puff: null,
  rider: true,
  lantern: { x: -2, y: 0, z: 16, hung: false },
  looks: {
    sand: {
      box: { w: 62, h: 76, ox: 31, oy: 54 },
      seat: { x: 11.4, z: 14.6 },
      paints: ["#7a4a8a", "#2d8f9a", "#b5432f"],
      solids: (color) => [
        ...wheelsOf(-2, 7.6, "#e6cd9a", 8),
        box(-14, 15, -5, 5, 7.6, 9, flat("#7a4a26")),
        box(-14, 8, -6.8, 6.8, 9, 14, (tone, x, y, z) => (z > 13 || (Math.floor((x + y + 60) / 3) + Math.floor(z / 2)) % 4 === 0 ? "#f1c25a" : ramp(color)[tone])),
        // the pot stands on its coals, the glasses beside it
        drum(2, [-6, 0, 0], 3, 14, 15.4, (tone, x, y, z, n, frame) => (n[2] > 0.5 ? "#ff6a2a" : ramp("#5a3a22")[tone])),
        ball(-6, 0, 18, 2.9, 2.9, 2.8, (tone, x, y, z) => ramp(z > 19.8 ? "#8a5a30" : "#d9a13a")[tone]),
        beam([-3.6, 0, 17.6], [-0.6, 0, 20], 0.8, 0.5, flat("#d9a13a")),
        ...[[1, -3.4], [3, -1], [1.4, 1.6], [3.4, 3.6]].map(([x, y]) => drum(2, [x, y, 0], 0.9, 14, 16.4, flat("#c8563a"))),
        ...[-13, 7].flatMap((x) => mirrored((s) => beam([x, s * 6.4, 13], [x, s * 6.4, 28], 0.5, 0.5, flat("#7a4a26")))),
        slab([[-15, -8, 27], [9, -8, 27], [9, 0, 30.6], [-15, 0, 30.6]], 1, (tone, x) => (Math.floor((x + 60) / 3) % 2 ? ramp("#f1c25a")[tone] : ramp(color)[tone]), { group: "cloth" }),
        slab([[-15, 8, 27], [9, 8, 27], [9, 0, 30.6], [-15, 0, 30.6]], 1, (tone, x) => (Math.floor((x + 60) / 3) % 2 ? ramp("#f1c25a")[tone] : ramp(color)[tone]), { group: "cloth" }),
        ...mirrored((s) => lanterns([-14, s * 8, 25], [8.6, s * 8, 25], 5, s > 0 ? 0 : 2)).flat(),
        ...lanterns([-15, -6, 25], [-15, 6, 25], 3, 1),
        ...lanterns([9.6, -6, 25.4], [9.6, 6, 25.4], 2, 3),
        box(10, 14.6, -5, 5, 11.6, 13.4, striped(color, 1, 3, 1)),
      ],
    },
    cave: {
      box: { w: 62, h: 76, ox: 31, oy: 54 },
      rider: false,
      paints: ["#7a4f3a", "#3f6a72", "#6a5a72"],
      solids: (color) => [
        ...wheelsOf(-1, 6.4, "#c98a3a", 7.4),
        beam([13, 0, 7], [19, 0, 9], 0.8, 0.6, flat("#3d2e28")),
        box(-13, 13, -5.6, 5.6, 6.6, 8.4, flat("#3d2e28")),
        box(-13, 13, -6.2, 6.2, 8.4, 11.6, (tone, x, y, z) => ramp(z > 10.4 ? "#c98a3a" : color)[tone]),
        // jars of glowworms, and a pole with lamps for those who have none
        ...[[-9, -2.6, "#a8f06a"], [-9, 2.6, "#5fe0d0"], [-3.6, -2.6, "#5fe0d0"], [-3.6, 2.6, "#a8f06a"], [7, -2.6, "#a8f06a"], [7, 2.6, "#5fe0d0"]].flatMap(([x, y, light]) => [
          drum(2, [x, y, 0], 2.2, 11.6, 16.6, (tone, px, py, z, n, frame) => ((Math.floor(px * 1.6 + 60) * 3 + Math.floor(z * 1.4) * 5 + frame) % 5 === 0 ? "#fff6cc" : light)),
          drum(2, [x, y, 0], 1.6, 16.6, 17.8, flat("#8a7562")),
        ]),
        beam([2, 0, 11], [2, 0, 33], 0.7, 0.6, flat("#5a4a40")),
        beam([-9, 0, 31.4], [11, 0, 31.4], 0.5, 0.5, flat("#5a4a40")),
        ...[-8, -3.4, 7, 10.4].map((x, i) => ball(x, 0, 28.4 - (i % 2), 1.8, 1.8, 2.2, glow(["#ffd28a", "#ffc46b"][i % 2]))),
      ],
      shines: ["#a8f06a"],
    },
  },
};

// ---------------------------------------------------------------- on the other side

// A small moon goes about at night with somebody in its lap, and a star hangs from its tip.
const moon = {
  box: { w: 66, h: 78, ox: 33, oy: 56 },
  foot: { x: 15, y: 7 },
  flies: 6,
  under: "#ffe9a8",
  lamp: false,
  puff: "ion",
  exhaust: { x: -14, y: 0, z: 6 },
  rider: true,
  seat: { x: -1.4, z: 9.4 },
  looks: {
    rift: {
      name: "Moon",
      paints: ["#ffe9a8", "#d8ccff", "#bff4ea"],
      solids: (color) => {
        const rock = (tone, x, y, z) => ([[-9, 9], [-4, 4.6], [6, 4.4], [11, 9.6]].some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 1.5 && Math.abs(y) > 2) ? ramp(color)[2] : tone >= 3 ? color : ramp(color)[Math.max(2, tone)]);
        // a crescent that lies on its back: pieces along an arc, thick in the middle, thin at the horns
        const at = (a, r) => [Math.cos(a) * r, 0, 18 + Math.sin(a) * r];
        const N = 9;
        const arc = Array.from({ length: N }, (_, i) => {
          const [a, b] = [i, i + 1].map((k) => Math.PI * (1.04 + (0.98 * k) / N));
          const thick = (k) => 0.6 + 4.4 * Math.sin((Math.PI * k) / N) ** 0.8;
          return beam(at(a, 15), at(b, 15), thick(i), thick(i + 1), rock, { group: "moon" });
        });
        return [
          ...arc,
          ball(0, 0, 9, 6.4, 5.4, 1.8, flat("#8a7cd0")),
          beam([15, 0, 18.6], [18.4, 0, 21.6], 0.6, 0.4, flat("#fff6cc")),
          beam([18.4, 0, 21.6], [18.4, 0, 18], 0.25, 0.25, flat("#f7f0ff")),
          ball(18.4, 0, 16, 1.8, 1.8, 1.8, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#fff6cc")),
          beam([18.4, 0, 13.2], [18.4, 0, 18.8], 0.5, 0.5, glow("#fff6cc")),
          beam([18.4, -2.8, 16], [18.4, 2.8, 16], 0.5, 0.5, glow("#fff6cc")),
          ...[[-14.6, 1.6, 21], [-6, -5.6, 14.6]].map(([x, y, z]) => ball(x, y, z, 0.9, 0.9, 0.9, glow("#ffffff"))),
        ];
      },
      shines: ["#ffe9a8", "#d8ccff", "#bff4ea"],
    },
  },
};

// ---------------------------------------------------------------- the last bus

// What makes a bus of the day (its own solids) the night's: a lit crescent on its roof, seen from the side and from the
// front, and a star at each end. (x, z): where it stands.
export const nightSign = (x, z) => {
  const [r, up] = [4.2, z + 5];
  const crescent = (tone, px, py, pz) => (Math.hypot(px - x + py, pz - up) > r - 1 ? "#ffd873" : "#fff1a8");
  return [
    box(x - 0.6, x + 0.6, -0.6, 0.6, z - 0.4, z + 1.4, flat("#5b6478")),
    drum(1, [x, 0, up], r, -0.7, 0.7, Object.assign(crescent, { shines: true }), { hole: (px, py, pz) => Math.hypot(px - x - 1.8, pz - up - 0.9) < 3.3, group: "sign" }),
    drum(0, [0, 0, up], r, x - 0.7, x + 0.7, Object.assign((...a) => crescent(...a), { shines: true }), { hole: (px, py, pz) => Math.hypot(py - 1.8, pz - up - 0.9) < 3.3, group: "sign" }),
    ...[-1, 1].map((s) => ball(x + s * 6.4, 0, z + 1.6 + s * 0.4, 1, 1, 1, glow("#fff6cc"))),
  ];
};

export const NIGHT_WORK = { sweeper, milk, lantern, moon };
/** What follows behind: a model for each part. */
export const NIGHT_BEHIND = { milk: [milkBehind], lantern: [lanternBehind] };
