// Loxper city: what works for a living on the roads, over the roofs and on the water: vans, lorries, tankers, the tram of
// light, carts with their horses, caravans, mine trains, shuttles, boats and ferries. Cars and buses, and how all of it is
// painted: traffic-art.js. Pure: no DOM, same input → same pixels.

import { ramp } from "./player-art.js";
import { LEG_PICTURES, RIDE_ART, hull } from "./ride-art.js";
import { CHROME, DARK, LAMP, TAIL, TAU, above, ball, beam, box, drum, flat, glow, hazard, lamp, mirrored, rusty, side, slab, striped, track, wheel } from "./vehicle-solids.js";

// ---------------------------------------------------------------- paint for bodies with windows

export const onSide = (n) => Math.abs(n[1]) > 0.5;
export const GLASS = { day: ["#4f7f96", "#7fb4cc", "#bfe6f5"], night: ["#7a4a2a", "#ffcf6b", "#fff1a8"], dome: ["#2f6f96", "#8fe3ff", "#dff8ff"], fire: ["#7a4a2a", "#ffb54d", "#ffe0a0"] };
// A pane: dark at its foot, a streak of light across it.
export const pane = ([dark, base, light], x, z) => ((Math.floor(x + z) % 9 + 9) % 9 < 2 ? light : (Math.floor(x + z) % 9 + 9) % 9 === 5 ? dark : base);

// The windows of a bus or a cabin. sill, top: from and to which height; every, wide: a pane every so many px; from, to: along
// the side; body: the paint of the rest.
export const windowed = ({ sill, top, every = 7, wide = 5, from, to, half, glass = GLASS.day, body, screen = true }) => (tone, x, y, z, n, frame) => {
  if (z > sill && z < top) {
    if (onSide(n) && x > from && x < to && (((x - from) % every) + every) % every < wide) return pane(glass, x, z);
    if (screen && Math.abs(n[0]) > 0.5 && Math.abs(y) < half - 1.4) return pane(glass, y, z);
  }
  return body(tone, x, y, z, n, frame);
};
// Lights at both ends of a body. ends: [its back, its front], when they reach round the corner and show from the side.
export const lit = (body, { low, high, half, wide = 2.6, ends = null }) => (tone, x, y, z, n, frame) => {
  if (ends && onSide(n) && z > low + 0.3 && z < high - 0.3 && (x > ends[1] - 1.7 || x < ends[0] + 1.3)) return x > 0 ? LAMP : TAIL;
  if (Math.abs(n[0]) > 0.6 && z > low && z < high && Math.abs(y) > half - wide) return n[0] > 0 ? LAMP : TAIL;
  return body(tone, x, y, z, n, frame);
};
export const wheels = (at, y, r, width, look) => at.flatMap((x) => mirrored((s) => wheel(x, s * y, r, width, look)));
const arches = (body, at, r, dark = "#2b2a33") => (tone, x, y, z, n, frame) => (onSide(n) && at.some((c) => Math.hypot(x - c, z - r) < r + 1.4) ? dark : body(tone, x, y, z, n, frame));

// A driver's cab in front of a load: from x0 to x1, z up to `top`; windows on both sides and in front, a lamp at each corner.
function cab({ x0, x1, half = 7.6, low = 4.6, top = 21, sill = 13, paint, glass = GLASS.day, slope = 2.4, grille = null, roof = null }) {
  const nose = (tone, x, y, z, n) => (n[0] > 0.7 && grille && z > low + 2.4 && z < sill - 1.6 && Math.abs(y) < half - 3 ? (Math.floor(y + 20) % 2 ? DARK : grille) : paint(tone, x, y, z, n));
  return [
    side([[x0, low], [x1 - 0.6, low], [x1, low + 1.6], [x1, sill - 0.6], [x1 - slope, top - 1], [x1 - slope - 1.4, top], [x0, top]], -half, half, (tone, x, y, z, n) => {
      if (z > low + 1.6 && z < low + 4 && (n[0] > 0.7 ? Math.abs(y) > half - 2.8 : onSide(n) && x > x1 - 1.8)) return LAMP;
      if (z > sill && z < top - 1.4) {
        if (onSide(n) && x > x0 + 2.4 && x < x1 - 1.6 - (z - sill) * 0.34) return pane(glass, x, z);
        if (n[0] > 0.3 && Math.abs(y) < half - 1.2) return pane(glass, y, z);
      }
      return nose(tone, x, y, z, n);
    }),
    ...(roof ? [box(x0 + 0.6, x1 - slope - 1.6, -half + 0.6, half - 0.6, top, top + 1.2, flat(roof))] : []),
    box(x1 - 0.4, x1 + 1.4, -half, half, low - 1.4, low + 0.8, flat(CHROME)),
  ];
}

// ---------------------------------------------------------------- vans and taxis

const van = {
  box: { w: 66, h: 70, ox: 33, oy: 48 },
  foot: { x: 20, y: 7 },
  puff: "smoke",
  exhaust: { x: -21, y: 5, z: 3 },
  looks: {
    meadow: {
      name: "Baker's van",
      paints: ["#e9b44c", "#7fae5e", "#d1604b", "#6a9fc0"],
      solids: (color) => {
        const body = arches(flat(color), [12.4, -12], 4.4);
        return [
          ...wheels([12.4, -12], 6.8, 4.4, 2.8, { spokes: 0, rim: "#f0e6d0" }),
          side([[-20, 4], [19, 4], [20.4, 6], [20, 11], [15, 12.6], [-20, 12.6]], -7.4, 7.4, lit((tone, x, y, z, n) => (onSide(n) && z > 10.6 && z < 11.8 ? "#f6ecd0" : body(tone, x, y, z, n)), { low: 6.4, high: 9, half: 7.4, ends: [-20, 20] })),
          side([[-20, 12.6], [7, 12.6], [7, 23], [5.6, 24.4], [-18.8, 24.4], [-20, 23]], -7.4, 7.4, (tone, x, y, z, n) => {
            // a loaf on a white plate on each side
            const [bx, bz] = [x + 7, z - 18.2];
            if (onSide(n) && (bx * bx) / 46 + (bz * bz) / 15 < 1) return (bx * bx) / 24 + (bz * bz) / 5.6 < 1 ? (Math.floor(x + z + 40) % 3 === 0 ? "#8a5226" : "#c98a45") : "#fbf4e2";
            return n[0] < -0.6 && Math.abs(y) < 0.6 ? DARK : ramp(z > 23 ? "#f6ecd0" : color)[tone];
          }),
          side([[7, 12.6], [15, 12.6], [10.6, 20.8], [7, 21.6]], -6.8, 6.8, (tone, x, y, z, n) => (z > 13.4 && z < 20 && (onSide(n) ? x > 7.8 && x < 14 - (z - 13) * 0.55 : Math.abs(y) < 5.6) ? pane(GLASS.day, onSide(n) ? x : y, z) : ramp(color)[tone])),
          box(19.6, 21.2, -7.2, 7.2, 3.6, 5.2, flat(CHROME)),
          // the smell gets out here
          drum(2, [-14, 3, 0], 1.6, 24, 27.4, flat("#8b919b")),
          drum(2, [-14, 3, 0], 2.3, 27, 28.2, flat("#5b6478")),
        ];
      },
    },
    neon: {
      name: "Noodle van",
      puff: "spark",
      exhaust: { x: -21, y: 0, z: 5 },
      paints: ["#3b3460", "#7a2f5c", "#24566a", "#5a4a24"],
      solids: (color) => {
        const line = { "#3b3460": "#6ff0dc", "#7a2f5c": "#ff8ac0", "#24566a": "#8ff8ea" }[color] ?? "#ffcf4d";
        const body = arches(flat(color), [12.4, -12], 4.4, "#17142a");
        return [
          ...wheels([12.4, -12], 6.8, 4.4, 2.8, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: line, rimSize: 0.44 }),
          side([[-20, 3.6], [19, 3.6], [20.6, 6], [19.4, 12], [12, 22], [10, 23], [-19, 23], [-20, 21.6]], -7.4, 7.4, (tone, x, y, z, n) => {
            if (onSide(n)) {
              if (z > 5.6 && z < 6.8) return line;
              // the menu, lit
              if (x > -16 && x < 3 && z > 10.4 && z < 20) return Math.abs(z - 15.2) > 4 || x < -15 || x > 2 ? line : (Math.floor(x + 40) * 7 + Math.floor(z) * 3) % 5 < 2 ? "#ffcf4d" : "#2a1436";
              if (x > 6 && z > 12.6 && z < 20.6 && x < 17 - (z - 12) * 0.72) return pane(["#17142a", "#2c2749", "#7fd8e8"], x, z);
            }
            if (n[0] > 0.3) return z > 12.4 && z < 21.6 && Math.abs(y) < 6 ? pane(["#17142a", "#2c2749", "#7fd8e8"], y, z) : z < 8.4 && z > 5.4 && Math.abs(y) > 3 ? "#eafffb" : body(tone, x, y, z, n);
            if (n[0] < -0.6 && z > 5 && z < 7.6) return "#ff5fa2";
            return body(tone, x, y, z, n);
          }),
          // a bowl that steams, on the roof
          drum(2, [-6, 0, 0], 4, 23, 24.4, flat("#e2443f")),
          drum(2, [-6, 0, 0], 5.4, 24.4, 27.4, (tone, x, y, z) => (z < 26 ? ramp("#e2443f")[tone] : "#ffcf4d")),
          ball(-6, 0, 27.4, 4.6, 4.6, 1.8, (tone, x, y, z, n, frame) => ["#fff1a8", "#ffe07a", "#fff6cc"][(Math.floor(x + y + 20) + frame) % 3]),
          ...mirrored((s) => beam([-4, s * 1.2, 28], [2.4, s * 2, 33], 0.45, 0.45, glow(line))),
        ];
      },
    },
  },
};

const taxi = {
  box: { w: 60, h: 64, ox: 30, oy: 44 },
  foot: { x: 17, y: 7 },
  puff: "spark",
  exhaust: { x: -18, y: 0, z: 5 },
  looks: {
    neon: {
      name: "Night taxi",
      paints: ["#f2b92a", "#f0a01e", "#ffd34d"],
      solids: (color) => {
        const body = arches(flat(color), [11, -11], 4.2, "#17142a");
        return [
          ...wheels([11, -11], 6.6, 4.2, 2.8, { tyre: "#201d33", rim: "#c9ced8", spokes: 4, rimSize: 0.5 }),
          side([[-18, 3.4], [17.6, 3.4], [18.6, 5.4], [18, 9.4], [13, 10.8], [-17, 11], [-18.4, 9]], -7.4, 7.4, lit((tone, x, y, z, n) => (onSide(n) && z > 7.6 && z < 9.8 ? ((Math.floor((x + 60) / 1.6) + Math.floor((z - 7.6) / 1.1)) % 2 ? "#17142a" : "#f6e6c8") : body(tone, x, y, z, n)), { low: 5.4, high: 8, half: 7.4 })),
          side([[-14, 10.8], [9, 10.6], [4.6, 17], [2.6, 17.8], [-10, 17.8], [-12.6, 16.4]], -6.4, 6.4, (tone, x, y, z, n) => (n[2] > 0.9 ? ramp(color)[tone] : z > 11.6 && z < 16.6 && (onSide(n) ? Math.abs(x + 2.6) > 0.8 && x > -12 && x < 7 - (z - 11) * 0.8 : Math.abs(y) < 5.2) ? pane(["#17142a", "#2c2749", "#7fd8e8"], onSide(n) ? x : y, z) : ramp(color)[tone])),
          box(-5.4, -1.4, -4.4, 4.4, 17.8, 21, (tone, x, y, z, n, frame) => (Math.abs(n[0]) > 0.5 && z > 18.4 && z < 20.4 && Math.floor(y + 20) % 2 ? "#17142a" : frame === 1 ? "#fff6cc" : "#fff1a8")),
          box(17.6, 19, -7.2, 7.2, 3.2, 4.8, flat("#544b86")),
          box(-19, -17.6, -7.2, 7.2, 3.2, 4.8, flat("#544b86")),
        ];
      },
    },
  },
};

// ---------------------------------------------------------------- lorries

const truckBox = { w: 82, h: 82, ox: 41, oy: 55 };
const truck = {
  blinks: true,
  box: truckBox,
  foot: { x: 27, y: 8 },
  puff: "smoke",
  exhaust: { x: 11, y: 6, z: 25 },
  looks: {
    meadow: {
      name: "Timber lorry",
      paints: ["#3f7a4a", "#c04a32", "#3f6fa0"],
      solids: (color) => {
        const log = (y, z) => drum(0, [0, y, z], 3.3, -27, 9.4, (tone, x, py, pz, n) => (Math.abs(n[0]) > 0.6 ? (Math.floor(Math.hypot(py - y, pz - z)) % 2 ? "#e0b878" : "#c4935a") : ramp((Math.floor(x * 0.7 + py * 3) % 7 + 7) % 7 === 0 ? "#5a3a22" : "#7d5230")[tone]));
        return [
          ...wheels([18.6, -11, -20], 6.8, 4.8, 3, { spokes: 0, rim: "#e6e2d6" }),
          box(-27, 26, -5, 5, 5.4, 8, flat("#3a3f47")),
          log(-3.6, 11.4), log(3.6, 11.4), log(-6.4, 17), log(0, 17), log(6.4, 17), log(-3.2, 22.6), log(3.2, 22.6),
          ...[-22, -7, 6].flatMap((x) => mirrored((s) => box(x, x + 1.8, s * 10 - 0.9, s * 10 + 0.9, 7, 24, flat("#3a3f47")))),
          ...[-22, -7, 6].map((x) => box(x, x + 1.8, -10, 10, 7, 8.6, flat("#3a3f47"))),
          ...cab({ x0: 11.6, x1: 27, top: 22, sill: 14, paint: (tone, x, y, z) => ramp(z > 11 && z < 12.4 ? "#f6ecd0" : color)[tone], grille: "#c9ced8" }),
          drum(2, [10.8, 6, 0], 1, 8, 26, flat(CHROME)),
          box(-28, -27, -4.4, 4.4, 5.6, 7.8, glow(TAIL)),
        ];
      },
    },
    sand: {
      name: "Painted lorry",
      puff: "dust",
      exhaust: { x: -27, y: 5, z: 3 },
      paints: ["#c8553a", "#2d8f9a", "#7a4a8a", "#d99a2e"],
      solids: (color) => {
        const second = color === "#2d8f9a" ? "#e2602e" : "#2d8f9a";
        // no two panels alike: diamonds, stripes, eyes
        const panel = (tone, x, y, z, n) => {
          if (n[2] > 0.6) return ramp("#a8703a")[tone];
          const along = onSide(n) ? x + 60 : y + 60;
          if (z < 10.4 || z > 22) return Math.floor(along) % 4 < 2 ? "#f1c25a" : "#b5432f";
          const [u, w] = [((along % 9) + 9) % 9 - 4.5, z - 16.2];
          if (Math.abs(u) + Math.abs(w) * 0.8 < 1.4) return "#fff6e0";
          if (Math.abs(u) + Math.abs(w) * 0.8 < 3.4) return ramp(second)[tone];
          return Math.abs(Math.abs(u) - 4.2) < 0.5 ? "#f1c25a" : ramp(color)[tone];
        };
        return [
          ...wheels([18.6, -11, -20], 6.8, 5, 3, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e", lugs: 7 }),
          box(-27, 26, -5, 5, 5.6, 8.6, flat("#5a4636")),
          box(-27, 9.6, -8.4, 8.4, 8.6, 23.6, panel),
          ...mirrored((s) => box(-28, -26.8, s * 5.6 - 1.3, s * 5.6 + 1.3, 6, 8.4, glow(TAIL))),
          // sacks and pots over the rim
          ...[[-21, -3.4], [-21, 3.4], [-13.6, 0], [-6.4, -3.6], [-6.4, 3.4], [1.6, 0]].map(([x, y], i) => ball(x, y, 24, 4.4, 4, 3.6 + (i % 2), i % 3 === 1 ? striped("#b5432f", 0, 3, 1) : flat(["#d9b97e", "#c9a160"][i % 2]))),
          drum(2, [6, 3.6, 0], 2.4, 22, 28, flat("#a3502a")),
          ...cab({ x0: 11, x1: 26, top: 21.4, sill: 13.6, paint: (tone, x, y, z, n) => (z < 7.4 ? (Math.floor(x + y + 60) % 4 < 2 ? "#f1c25a" : "#b5432f") : ramp(color)[tone]), grille: "#f1c25a" }),
          // the crown over the cab
          side([[12, 21], [23, 21], [26, 26.6], [24.4, 27.4], [12, 24.4]], -7.4, 7.4, (tone, x, y, z, n) => (n[0] > 0.4 ? (Math.hypot(y, z - 24) < 2.2 ? "#fff6e0" : Math.floor(Math.abs(y)) % 3 === 0 ? "#f1c25a" : ramp(second)[tone]) : ramp(z > 25 ? "#f1c25a" : second)[tone])),
          ...[-6, -3, 0, 3, 6].map((y) => box(25.6, 26.6, y - 0.4, y + 0.4, 3.4, 5.4, glow("#f1c25a"))),
        ];
      },
    },
    rust: {
      name: "Slag truck",
      paints: ["#8a4a26", "#5f6a4a", "#6b7079"],
      solids: (color) => {
        const plate = rusty(color, "#5a2f18", 9);
        return [
          ...wheels([18.6, -10, -20], 7, 5.4, 3.2, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 6, rimSize: 0.7, lugs: 9 }),
          box(-27, 26, -5, 5, 5.6, 8.6, flat("#3a3f47")),
          // a tub of what the furnace doesn't want, still glowing
          side([[-23, 9], [6, 9], [10, 21.4], [-28, 21.4]], -8.4, 8.4, (tone, x, y, z, n) => (n[2] > 0.6 ? "#3a1a10" : z > 19.4 ? ramp("#50545c")[tone] : Math.abs(((x + 60) % 9) - 4) < 0.7 ? ramp("#8b919b")[tone] : rusty("#50545c", "#a8501e", 8)(tone, x, y, z))),
          ...[[-20, -2], [-13, 2.6], [-6, -2.4], [1, 2]].map(([x, y], i) => ball(x, y, 21, 6, 5.4, 3.2 - (i % 2) * 0.7, (tone, px, py, z, n, frame) => {
            const hot = (Math.floor(px * 0.9 + 60) * 5 + Math.floor(py * 0.9 + 60) * 3 + frame) % 8;
            return hot < 1 ? "#fff1a8" : hot < 3 ? "#ffb54d" : hot < 5 ? "#ff6a2a" : hot < 7 ? "#c23a1a" : "#5a1f12";
          })),
          ...cab({ x0: 11.4, x1: 27, top: 21, sill: 13.6, paint: (tone, x, y, z) => plate(tone, x, y, z), glass: GLASS.fire, grille: "#d9a13a", roof: "#50545c" }),
          drum(2, [11, 6, 0], 1.6, 8, 25, flat("#3a3f47")),
          drum(2, [11, 6, 0], 2.3, 24, 26, flat("#d9a13a")),
          box(26.4, 28.2, -7.4, 7.4, 3, 5.6, hazard("#3a3f47", "#ffcf4d")),
          box(-28.4, -27, -7.4, 7.4, 5, 7.6, hazard("#3a3f47", "#ffcf4d")),
        ];
      },
    },
    harbor: {
      name: "Container lorry",
      paints: ["#c8402e", "#2f5fb3", "#e6a23a", "#2f8f8a"],
      solids: (color) => {
        const cabin = color === "#2f5fb3" ? "#ff9a1a" : "#f2f7f8";
        const steel = (tone, x, y, z, n) => {
          if (n[2] > 0.6) return ramp(Math.floor(x + 60) % 4 === 0 ? "#8a8f98" : color)[Math.min(5, tone + (Math.floor(x + 60) % 4 === 1 ? 1 : 0))];
          if (onSide(n)) {
            // its number, in white
            if (x > -8 && x < 4 && z > 18 && z < 21 && (Math.floor(x + 40) * 5 + Math.floor(z)) % 3) return "#f2f7f8";
            return ramp(color)[Math.max(0, tone - (Math.floor(x + 60) % 3 === 0 ? 1 : 0))];
          }
          return Math.abs(y) < 0.5 || Math.abs(Math.abs(y) - 4) < 0.4 ? "#d5dde0" : ramp(color)[tone];
        };
        return [
          ...wheels([18.6, -11, -20], 6.8, 4.8, 3, { spokes: 0, rim: "#d5dde0" }),
          box(-28, 26, -5, 5, 5.4, 8, flat("#3d4650")),
          box(-28, 9.4, -8, 8, 8, 24.6, steel),
          ...cab({ x0: 11.4, x1: 27, top: 22.6, sill: 14, paint: (tone, x, y, z) => ramp(z < 9.6 ? "#59636e" : cabin)[tone], grille: "#d5dde0" }),
          side([[12, 22.6], [22, 22.6], [16, 26], [12, 26]], -6.4, 6.4, flat(cabin)),
          ...[-4.4, 0, 4.4].map((y) => box(22.6, 23.8, y - 0.7, y + 0.7, 22.4, 23.6, glow("#ffb02e"))),
          box(-29, -27.8, -7, 7, 5.4, 7.6, (tone, x, y) => (Math.abs(y) > 4 ? TAIL : "#d5dde0")),
        ];
      },
    },
    orbit: {
      name: "Cargo crawler",
      puff: "ash",
      exhaust: { x: -26, y: 0, z: 2 },
      paints: ["#f08a3c", "#3d7bd9", "#4ab88a"],
      solids: (color) => [
        ...wheels([19, 0, -19], 8, 5.4, 3.8, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }),
        box(-27, 25, -5.6, 5.6, 5.4, 8.4, flat("#8a8e9c")),
        // round pods lie in a frame, each with its band
        ...[-20, -8, 4].flatMap((x) => [drum(1, [x, 0, 14.4], 5.6, -7.6, 7.6, (tone, px, y, z, n) => (Math.abs(n[1]) > 0.6 ? (Math.hypot(px - x, z - 14.4) < 2.6 ? ramp(color)[tone] : ramp("#c3c8d4")[tone]) : Math.abs(y) < 2.4 ? ramp(color)[tone] : ramp("#e8ebf2")[tone]))]),
        ...[-26.4, -14.4, -2.4, 9.6].map((x) => box(x, x + 1, -6.4, 6.4, 8, 17, flat("#aab0be"))),
        side([[12, 8], [21, 8], [21, 18], [17, 20], [12, 20]], -7, 7, (tone, x, y, z, n) => (onSide(n) && z > 9.6 && z < 11.2 ? ramp(color)[tone] : ramp("#e8ebf2")[tone])),
        ball(20.4, 0, 14.6, 6.8, 6, 5.2, (tone, x, y, z) => (z < 11 ? ramp("#c3c8d4")[tone] : pane(GLASS.dome, x + y, z))),
        ...mirrored((s) => box(25, 27, s * 4.6 - 1.3, s * 4.6 + 1.3, 6, 8.4, glow(LAMP))),
        ...mirrored((s) => box(-28, -26.8, s * 4.6 - 1.2, s * 4.6 + 1.2, 6, 8.4, glow(TAIL))),
        drum(2, [14, -4, 0], 0.6, 20, 27, flat("#aab0be")),
        ball(14, -4, 27.6, 1.3, 1.3, 1.3, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#e2443f")),
      ],
    },
  },
};

const tanker = {
  box: truckBox,
  foot: { x: 28, y: 8 },
  puff: "smoke",
  exhaust: { x: 11, y: 6, z: 25 },
  looks: {
    rust: {
      name: "Oil tanker",
      paints: ["#d9a13a", "#8b919b", "#7a5a3a"],
      solids: (color) => [
        ...wheels([19.6, -11, -21], 7, 5.2, 3.2, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 6, rimSize: 0.7, lugs: 9 }),
        box(-28, 27, -5, 5, 5.6, 8.6, flat("#3a3f47")),
        drum(0, [0, 0, 15.6], 7.6, -28, 9.6, (tone, x, y, z, n) => {
          if (Math.abs(n[0]) > 0.6) return Math.hypot(y, z - 15.6) < 2.4 ? "#3a3f47" : ramp(color)[tone];
          if ([-26, -14, -2, 8].some((c) => Math.abs(x - c) < 0.9)) return ramp("#50545c")[tone];
          // it has leaked a little
          return Math.floor(x * 1.7 + 80) % 9 === 0 && z < 17 && Math.abs(y) > 4 ? "#2a1a12" : rusty(color, "#8a3e14", 5)(tone, x, y, z);
        }),
        ...[-20, -8, 3].flatMap((x) => [drum(2, [x, 0, 0], 2.4, 22, 24.6, flat("#50545c")), drum(2, [x, 0, 0], 1.2, 24.6, 25.8, flat("#c4342e"))]),
        ...cab({ x0: 12, x1: 28, top: 21, sill: 13.6, paint: rusty("#6b7079", "#5a2f18", 7), glass: GLASS.fire, grille: "#d9a13a", roof: "#50545c" }),
        drum(2, [11.4, 6, 0], 1.5, 8, 25, flat("#3a3f47")),
        box(27.6, 29.2, -7.4, 7.4, 3, 5.4, hazard("#3a3f47", "#ffcf4d")),
        box(-29.4, -28, -7, 7, 5, 7.4, hazard("#3a3f47", "#ffcf4d")),
      ],
    },
    orbit: {
      name: "Ice tanker",
      puff: "ash",
      exhaust: { x: -26, y: 0, z: 2 },
      paints: ["#3d7bd9", "#8fe3ff", "#f08a3c"],
      solids: (color) => [
        ...wheels([20, 0, -20], 8, 5.4, 3.8, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }),
        box(-27, 26, -5.6, 5.6, 5.4, 8.6, (tone, x, y, z, n) => (onSide(n) && Math.floor(x + 60) % 6 < 3 ? ramp("#d9a13a")[tone] : ramp("#8a8e9c")[tone])),
        drum(0, [0, 0, 15.6], 7.4, -25, 9, (tone, x, y, z) => {
          if ([-20, -8, 4].some((c) => Math.abs(x - c) < 1.3)) return ramp(color)[tone];
          // frost creeps up from below
          return z < 13 + Math.sin(x * 0.9) * 1.4 ? "#ffffff" : ramp("#dfe6f2")[tone];
        }),
        ball(-25, 0, 15.6, 3.6, 7, 7, flat("#c3c8d4")),
        ball(9, 0, 15.6, 3, 7, 7, flat("#c3c8d4")),
        ...[-14, -2].map((x) => drum(2, [x, 0, 0], 1.6, 22, 25, flat("#f08a3c"))),
        side([[13, 8], [22, 8], [22, 18], [18, 20], [13, 20]], -7, 7, (tone, x, y, z, n) => (onSide(n) && z > 9.6 && z < 11.2 ? ramp(color)[tone] : ramp("#e8ebf2")[tone])),
        ball(21.4, 0, 14.6, 6.8, 6, 5.2, (tone, x, y, z) => (z < 11 ? ramp("#c3c8d4")[tone] : pane(GLASS.dome, x + y, z))),
        ...mirrored((s) => box(26, 28, s * 4.6 - 1.3, s * 4.6 + 1.3, 6, 8.4, glow(LAMP))),
        ...mirrored((s) => box(-29, -27, s * 4.6 - 1.2, s * 4.6 + 1.2, 6, 8.4, glow(TAIL))),
      ],
    },
  },
};

const plow = {
  blinks: true,
  shines: ["#ffe9a8", "#ff9a1a"],
  box: { w: 80, h: 78, ox: 40, oy: 53 },
  foot: { x: 23, y: 10 },
  puff: "snow",
  exhaust: { x: 24, y: 9, z: 3 },
  looks: {
    snow: {
      name: "Snow plough",
      paints: ["#f08a2c", "#f2b92a", "#d13b34"],
      solids: (color) => [
        ...wheels([10.6, -12], 7.2, 5.6, 3.6, { spokes: 4, rim: "#d9dfe8", lugs: 7 }),
        box(-22, 16, -5.4, 5.4, 5.6, 9, flat("#5b6478")),
        // grit in a hopper, with snow on it
        side([[-17, 9], [-4, 9], [-1, 19], [-22, 19]], -7.6, 7.6, (tone, x, y, z, n) => (n[2] > 0.6 ? "#f4f8fc" : onSide(n) && z > 12 && z < 14.4 ? (Math.floor((x + z + 60) / 3) % 2 ? "#2b2a33" : "#ffcf4d") : ramp(color)[tone])),
        drum(1, [-21, 0, 6.6], 2, -6, 6, flat("#5b6478")),
        ...cab({ x0: 0.6, x1: 16, top: 23, sill: 14.6, paint: flat(color), slope: 1.6, grille: "#d9dfe8", roof: "#f4f8fc" }),
        ball(5, 0, 25.4, 1.7, 1.7, 1.9, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffe9a8" : "#ff9a1a")),
        // the blade stands a little askew and throws the snow aside
        ...mirrored((s) => beam([15, s * 4, 6], [21, s * 5, 5], 1, 1, flat("#5b6478"))),
        slab([[24, -11.6, 0.6], [20, 11.6, 0.6], [19.4, 11.6, 11.4], [23.4, -11.6, 9]], 1.6, (tone, x, y, z) => (z < 2 ? "#2b2a33" : Math.floor((y + z * 0.6 + 60) / 4) % 2 ? ramp(color)[tone] : ramp("#f4f8fc")[tone])),
        ball(25, -4, 1.6, 3.6, 6, 2.6, flat("#f4f8fc")),
        ball(23, 6, 1.4, 3, 5, 2.2, flat("#ffffff")),
        ...mirrored((s) => box(-23, -21.8, s * 6 - 1.2, s * 6 + 1.2, 9, 11.4, glow(TAIL))),
      ],
    },
  },
};

const forklift = {
  blinks: true,
  shines: ["#ff9a1a"],
  box: { w: 60, h: 68, ox: 30, oy: 48 },
  foot: { x: 14, y: 7 },
  puff: null,
  seat: { x: -3, z: 11 },
  rider: true,
  exhaust: { x: -12, y: 0, z: 3 },
  looks: {
    harbor: {
      name: "Forklift",
      paints: ["#ffb02e", "#ff7a2a", "#3aa0c8"],
      solids: (color) => [
        ...wheels([6, -8.4], 6, 3.4, 2.8, { spokes: 0, rim: "#d5dde0" }),
        side([[-14, 3], [8, 3], [8, 7], [3, 9], [-5, 9.6], [-13, 12], [-14.4, 9]], -6.4, 6.4, (tone, x, y, z, n) => (n[0] < -0.4 ? hazard("#2f3a48", "#f2f7f8")(tone, x, y, z) : ramp(onSide(n) && z < 5 ? "#2f3a48" : color)[tone])),
        box(-6.4, 0.4, -3.6, 3.6, 9, 10.8, flat("#2f3a48")),
        side([[-7, 9], [-5.6, 9], [-6.8, 17], [-8, 17]], -3.6, 3.6, flat("#2f3a48")),
        // the cage over the driver
        ...mirrored((s) => beam([5, s * 5.6, 8], [2.6, s * 5.4, 27], 0.6, 0.6, flat("#2f3a48"))),
        ...mirrored((s) => beam([-11, s * 5.6, 11], [-9, s * 5.4, 27], 0.6, 0.6, flat("#2f3a48"))),
        ...[-8.4, -4.8, -1.2, 2].map((x) => box(x, x + 1, -5.8, 5.8, 26.4, 27.6, flat("#2f3a48"))),
        ...mirrored((s) => box(-9.4, 3.4, s * 5.4 - 0.5, s * 5.4 + 0.5, 26.4, 27.6, flat("#2f3a48"))),
        ball(-9.4, 0, 28.8, 1.4, 1.4, 1.5, (tone, x, y, z, n, frame) => (frame === 1 ? "#fff1a8" : "#ff9a1a")),
        ...mirrored((s) => lamp(5.4, s * 5.4, 24, 1.5)),
        ...mirrored((s) => box(-14.8, -13.6, s * 4.6 - 1, s * 4.6 + 1, 9.6, 11.2, glow(TAIL))),
        // the mast, the forks, a crate on its pallet
        ...mirrored((s) => box(8.4, 10.4, s * 4 - 0.8, s * 4 + 0.8, 1.4, 26, flat("#59636e"))),
        box(8.6, 10.2, -4, 4, 24.6, 26, flat("#59636e")),
        ...mirrored((s) => box(10, 24, s * 3 - 0.9, s * 3 + 0.9, 3, 4.2, flat("#3d4650"))),
        box(11.4, 23.6, -6, 6, 4.2, 5.8, striped("#a87a44", 0, 3, 1)),
        box(12, 23, -5.4, 5.4, 5.8, 14.6, (tone, x, y, z, n) => {
          const edge = (onSide(n) ? Math.min(x - 12, 23 - x) : 5.4 - Math.abs(y)) < 1.2 || z < 7 || z > 13.4;
          return ramp(edge ? "#8a5a30" : Math.floor(z) % 3 === 0 ? "#a87a44" : "#c99a5c")[tone];
        }),
      ],
    },
  },
};

// ---------------------------------------------------------------- the tram of light

const tramLines = { "#5a4fa0": ["#6ff0dc", "#ff5fa2"], "#8a3f7a": ["#ff8ac0", "#ffcf4d"], "#2f6a80": ["#8ff8ea", "#fff1a8"] };
// from, to: which ends are open to the next car
function tramCar(color, { nose = false, end = false } = {}) {
  const [line, second] = tramLines[color] ?? tramLines["#5a4fa0"];
  const half = 8;
  const body = (tone, x, y, z, n, frame) => {
    if (n[2] > 0.7) return Math.abs(y) < 1.6 ? line : ramp(color)[tone];
    if (onSide(n)) {
      if (z > 7.6 && z < 9) return line;
      // a light runs along it
      if (z > 20.4 && z < 21.8) return Math.floor((x + 60) / 3 - frame) % 3 === 0 ? "#ffffff" : second;
    }
    return ramp(z < 6 ? "#17142a" : color)[tone];
  };
  const glassed = windowed({ sill: 10.6, top: 19, every: 9.4, wide: 7.6, from: -21, to: 22, half, glass: GLASS.night, body, screen: nose || end });
  return [
    box(-20, 20, -6, 6, 1.6, 4.4, glow(line)),
    ...(nose
      ? [side([[-23, 3.6], [19, 3.6], [23.4, 6], [23, 10], [17, 21.6], [14, 24], [-23, 24]], -half, half, (tone, x, y, z, n, frame) => (n[0] > 0.3 ? (z > 10.6 && z < 21 && Math.abs(y) < 6.6 ? pane(["#17142a", "#2c2749", "#7fd8e8"], y, z) : z < 9 && Math.abs(y) > 3.4 ? "#ffffff" : body(tone, x, y, z, n, frame)) : glassed(tone, x, y, z, n, frame)))]
      : end
        ? [side([[23, 3.6], [-19, 3.6], [-23.4, 6], [-23, 10], [-17, 21.6], [-14, 24], [23, 24]], -half, half, (tone, x, y, z, n, frame) => (n[0] < -0.3 ? (z > 10.6 && z < 21 && Math.abs(y) < 6.6 ? pane(["#17142a", "#2c2749", "#7fd8e8"], y, z) : z < 9 && Math.abs(y) > 3.4 ? "#ff5fa2" : body(tone, x, y, z, n, frame)) : glassed(tone, x, y, z, n, frame)))]
        : [box(-23, 23, -half, half, 3.6, 24, glassed)]),
    ...(nose ? [] : [box(22.6, 25, -6, 6, 5, 22, flat("#17142a"))]), // the bellows
    ...(nose ? [box(6, 12, -5.4, 5.4, 24, 26.4, (tone, x, y) => (Math.floor(y + 20) % 3 ? "#ffcf4d" : DARK))] : [box(-8, 8, -4, 4, 24, 25.4, flat("#544b86"))]),
  ];
}
const tramBox = { w: 72, h: 76, ox: 36, oy: 52 };
const tram = {
  blinks: true,
  cosy: true,
  box: tramBox,
  foot: { x: 23, y: 7 },
  flies: 1,
  under: "#6ff0dc",
  puff: null,
  looks: { neon: { name: "Tram of light", paints: Object.keys(tramLines), solids: (color) => tramCar(color, { nose: true }) } },
};
const tramTail = [
  { blinks: true, cosy: true, box: tramBox, foot: { x: 23, y: 7 }, flies: 1, under: "#6ff0dc", puff: null, lamp: false, looks: { neon: { paints: Object.keys(tramLines), solids: (color) => tramCar(color) } } },
  { blinks: true, cosy: true, box: tramBox, foot: { x: 23, y: 7 }, flies: 1, under: "#6ff0dc", puff: null, lamp: false, looks: { neon: { paints: Object.keys(tramLines), solids: (color) => tramCar(color, { end: true }) } } },
];

// ---------------------------------------------------------------- what animals pull

// The horse in front of a cart or a sleigh: a collar and shafts instead of a saddle.
const drawn = (paints) => ({ ...RIDE_ART.horse, gaits: "horse", puff: null, lantern: null, paints, solids: (color, picture) => RIDE_ART.horse.solids(color, picture, "cart") });
const coats = ["#8a5230", "#a86a3a", "#3f3038", "#d9c2a0"];
const cart = { ...drawn(coats), looks: { meadow: { name: "Hay cart" }, sand: { name: "Market cart" } } };
export const cartHorse = drawn(coats);
export const wheelsOf = (x, r, rim, half = 7.6) => mirrored((s) => wheel(x, s * half, r, 1.8, { tyre: "#5a3a22", rim, spokes: 8, rimSize: 0.86, lugs: 0 }));
const straw = (tone, x, y, z) => {
  const k = (Math.floor(x * 1.3) * 7 + Math.floor(y * 1.3) * 5 + Math.floor(z * 1.7) * 3) % 8;
  return k === 0 ? "#fff0b0" : k < 3 ? "#e8c65a" : ramp("#d3a83c")[tone];
};
const wagon = {
  box: { w: 62, h: 72, ox: 31, oy: 50 },
  foot: { x: 15, y: 7 },
  puff: null,
  lamp: false,
  lantern: { x: 13, y: 5.4, z: 15 },
  seat: { x: 12.4, z: 15 },
  rider: true,
  looks: {
    meadow: {
      paints: ["#8a5a30", "#5f7a3a", "#a0492e"],
      solids: (color) => [
        ...wheelsOf(9.6, 4.8, "#c99a5c"),
        ...wheelsOf(-9, 5.8, "#c99a5c"),
        box(-15, 15, -4, 4, 5.4, 7, flat("#5a3a22")),
        box(-15, 8.6, -6, 6, 7, 8.4, striped("#a8703a", 1, 3, 1)),
        ...mirrored((s) => slab([[-15, s * 6, 8], [8.6, s * 6, 8], [8.6, s * 8, 13.6], [-15, s * 8, 13.6]], 0.8, (tone, x, y, z) => ramp(Math.floor(x + 60) % 6 === 0 ? "#5a3a22" : z > 12.4 ? "#c99a5c" : color)[tone])),
        slab([[-15, -6, 8], [-15, 6, 8], [-16.4, 7, 13.6], [-16.4, -7, 13.6]], 0.8, flat(color)),
        // hay, more than fits
        ball(-4, 0, 13.4, 11.6, 7.8, 7.4, straw),
        ball(-9, 1, 17, 6.6, 6, 4.6, straw),
        ball(1, -1, 17, 6, 5.6, 4.4, straw),
        beam([-14, 4, 17], [-5, 7.6, 25], 0.45, 0.45, flat("#7a4a26")),
        box(10, 14.4, -5, 5, 12.4, 13.8, flat("#a8703a")),
        box(10, 11, -5, 5, 7, 12.6, flat("#7a4a26")),
        box(14, 17, -5, 5, 7.6, 8.8, flat("#7a4a26")),
      ],
    },
    sand: {
      paints: ["#c8553a", "#2d8f9a", "#7a4a8a"],
      solids: (color) => [
        ...wheelsOf(-2, 7.6, "#e6cd9a", 8),
        box(-14, 15, -5, 5, 7.6, 9, flat("#7a4a26")),
        box(-14, 8, -6.8, 6.8, 9, 12, (tone, x, y, z) => (z > 11 ? "#f1c25a" : ramp(Math.floor((x + y + 60) / 3) % 2 ? color : "#b5432f")[tone])),
        // carpets, pots, melons
        ...[[-10, 13.8], [-10, 17.6], [-5.6, 14.2]].map(([x, z], i) => drum(1, [x, 0, z], 2.4, -6.2, 6.2, (tone, px, y, pz, n) => (Math.abs(n[1]) > 0.6 ? "#f2e2bc" : Math.floor((y + 40) / 2.4) % 2 ? ramp(["#b5432f", "#2d6f7e", "#7a4a8a"][i])[tone] : "#f1c25a"))),
        drum(2, [0.6, -3.4, 0], 2.4, 12, 18, flat("#a3502a")),
        ...[[1, 2.6], [4.6, 0], [5, 4.6]].map(([x, y]) => ball(x, y, 13.8, 2.3, 2.3, 2.1, (tone, px, py) => (Math.floor((py + 40) * 1.4) % 3 === 0 ? "#3f6b2a" : ramp("#6f9a3a")[tone]))),
        // a cloth over it all
        ...[-13, 6.6].flatMap((x) => mirrored((s) => beam([x, s * 6.4, 11], [x, s * 6.4, 27], 0.5, 0.5, flat("#7a4a26")))),
        slab([[-15, -8, 26], [8.6, -8, 26], [8.6, 0, 29.4], [-15, 0, 29.4]], 1, (tone, x) => (Math.floor((x + 60) / 3) % 2 ? ramp("#f8e6c2")[tone] : ramp(color)[tone]), { group: "cloth" }),
        slab([[-15, 8, 26], [8.6, 8, 26], [8.6, 0, 29.4], [-15, 0, 29.4]], 1, (tone, x) => (Math.floor((x + 60) / 3) % 2 ? ramp("#f8e6c2")[tone] : ramp(color)[tone]), { group: "cloth" }),
        box(10, 14.6, -5, 5, 11.6, 13.6, striped("#b5432f", 1, 3, 1)),
        box(10, 11, -5, 5, 8, 12, flat("#7a4a26")),
      ],
    },
  },
};
const sleigh = { ...drawn(["#d9c2a0", "#8a5230", "#3f3038"]), breath: [{ x: 20, y: 0, z: 20 }], looks: { snow: { name: "Horse sleigh" } } };
const sleighBody = {
  box: { w: 62, h: 68, ox: 31, oy: 48 },
  foot: { x: 15, y: 6 },
  puff: "snow",
  exhaust: { x: -14, y: 0, z: 1 },
  lamp: false,
  lantern: { x: 14, z: 13, hung: false },
  seat: { x: 2, z: 11.6 },
  rider: true,
  looks: {
    snow: {
      paints: ["#b5322c", "#2f6a4a", "#3d5fa8"],
      solids: (color) => [
        ...mirrored((s) => box(-15, 12, s * 5.4 - 0.7, s * 5.4 + 0.7, 0, 1.2, flat("#d9a13a"))),
        ...mirrored((s) => beam([12, s * 5.4, 0.6], [17, s * 5.4, 4], 0.7, 0.7, flat("#d9a13a"))),
        ...mirrored((s) => beam([17, s * 5.4, 4], [15.6, s * 5.4, 8.6], 0.7, 0.6, flat("#d9a13a"))),
        ...[-9, 6].flatMap((x) => mirrored((s) => beam([x, s * 5.4, 1], [x + 1, s * 4.6, 6], 0.6, 0.6, flat("#d9a13a")))),
        // a shell with a high back and a curled front
        side([[-14, 5.4], [9, 5.4], [12.6, 9], [11, 10.4], [-14, 10.4]], -6.4, 6.4, (tone, x, y, z, n) => (onSide(n) && z > 9 ? "#f1c25a" : ramp(color)[tone])),
        side([[8, 9], [12.6, 9], [16.4, 14.4], [15, 15.4], [9, 11]], -6, 6, (tone, x, y, z) => (z > 13.6 ? "#f1c25a" : ramp(color)[tone])),
        side([[-14, 10], [-9.4, 10], [-11, 20.4], [-13, 21.6], [-15.8, 20]], -6.4, 6.4, (tone, x, y, z, n) => (z > 19.4 ? "#f1c25a" : n[0] > 0.4 ? ramp(Math.floor(y + 40) % 3 === 0 || Math.floor(z) % 4 === 0 ? "#8a2a24" : "#c4433c")[tone] : ramp(color)[tone])),
        box(-1.4, 3.4, -5.4, 5.4, 10, 11.6, flat("#8a2a24")),
        // furs, and presents behind
        ball(-6, 0, 11.4, 4.4, 5.6, 2.6, (tone, x, y) => (Math.floor(x + y * 2 + 60) % 4 === 0 ? "#f6ecd8" : ramp("#d9c2a0")[tone])),
        box(-19.6, -15, -5, 0.4, 6, 11, (tone, x, y) => (Math.abs(y + 2.4) < 0.7 ? "#ffcf4d" : ramp("#2f6a4a")[tone])),
        box(-19, -15, 1, 5, 6, 9.6, (tone, x, y) => (Math.abs(y - 3) < 0.7 ? "#f4f8fc" : ramp("#c4433c")[tone])),
        ...mirrored((s) => lamp(13.4, s * 6.4, 13, 1.5, "#d9a13a")),
      ],
    },
  },
};
/** The frame of whatever a horse pulls: its box, its foot, a seat for whoever drives. */
export const sledge = { box: { w: 62, h: 72, ox: 31, oy: 50 }, foot: { x: 15, y: 7 }, lamp: false, rider: true };

// A caravan: somebody rides the first camel, the others carry the goods, each tied to the one in front.
const camels = { ...RIDE_ART.camel, gaits: "camel", puff: null, rider: true, looks: { sand: { name: "Caravan" } } };
const packCamel = { ...RIDE_ART.camel, gaits: "camel", puff: null, looks: { sand: { solids: (color, picture) => RIDE_ART.camel.solids(color, picture, "load") } } };

// ---------------------------------------------------------------- under the mountain

const carts = {
  cosy: true,
  box: { w: 58, h: 64, ox: 29, oy: 45 },
  foot: { x: 15, y: 7 },
  puff: null,
  rider: true,
  seat: { x: -6, z: 10.4 },
  looks: {
    cave: {
      name: "Mine train",
      paints: ["#c98a3a", "#3f8a80", "#a8503a"],
      solids: (color) => [
        ...wheels([8.4, -8.4], 6, 3.8, 2.4, { tyre: "#2d2637", rim: "#c98a3a", spokes: 5, rimSize: 0.7 }),
        box(-15, 15, -6, 6, 3.6, 6.4, hazard("#2d2637", "#ffd28a", 0)),
        side([[0, 6.4], [14.6, 6.4], [15.4, 9], [14.6, 15], [12, 16.6], [0, 16.6]], -5.6, 5.6, (tone, x, y, z, n) => (onSide(n) && z > 8.4 && z < 14 && x > 2.4 && x < 12.4 ? (Math.floor(x) % 2 ? "#2d2637" : ramp("#7a4f3a")[tone]) : ramp(color)[tone])),
        drum(0, [0, 0, 11.4], 3.8, 14.6, 17.4, (tone, x, y, z, n) => (n[0] > 0.6 ? (Math.hypot(y, z - 11.4) < 2.8 ? "#fff1c8" : "#ffd28a") : ramp("#c98a3a")[tone])),
        // the driver sits low behind, a roof of tin over the seat
        box(-15, 0, -5.8, 5.8, 6.4, 9, flat("#6b5d54")),
        ...mirrored((s) => box(-15, 0, s * 5.4 - 0.6, s * 5.4 + 0.6, 9, 12.4, flat(color))),
        box(-15.6, -14.2, -5.8, 5.8, 9, 14, flat(color)),
        ...[-14, -0.8].flatMap((x) => mirrored((s) => beam([x, s * 5, 12], [x, s * 5, 27], 0.5, 0.5, flat("#6b5d54")))),
        above([[-16, -6.4], [1.4, -6.4], [1.4, 6.4], [-16, 6.4]], 26.4, 27.8, striped("#8a7562", 0, 3, 1)),
        ball(-6.8, 0, 25, 1.2, 1.2, 1.5, glow("#ffd28a")),
      ],
    },
  },
};
const tub = (load) => ({
  blinks: true,
  box: { w: 48, h: 54, ox: 24, oy: 38 },
  foot: { x: 11, y: 7 },
  puff: null,
  lamp: false,
  looks: {
    cave: {
      paints: ["#7d6e63", "#6a5a72", "#8a5a42"],
      solids: (color) => [
        ...wheels([5.4, -5.4], 5.6, 3, 2.2, { tyre: "#2d2637", rim: "#c98a3a", spokes: 0 }),
        box(-13.4, 13.4, -1, 1, 4, 5.4, flat("#2d2637")),
        side([[-7.6, 4.6], [7.6, 4.6], [11, 14.4], [-11, 14.4]], -6.6, 6.6, (tone, x, y, z, n) => (n[2] > 0.6 ? "#2d2637" : z > 12.8 ? ramp("#a8917a")[tone] : Math.abs(((x + 60) % 7) - 3.5) < 0.5 ? ramp("#4a3f48")[tone] : ramp(color)[tone])),
        ...(load === "crystal"
          ? [[-5, -2, 9], [0, 2.4, 12], [4.4, -1.6, 10], [-1.6, -3, 7], [6, 2.6, 7]].map(([x, y, up], i) => beam([x, y, 12], [x + (i - 2) * 1.1, y * 1.3, 13 + up], 2, 0.4, (tone, px, py, z, n, frame) => (i % 3 === frame ? "#eafffb" : ramp(["#5fe0d0", "#b98af0"][i % 2])[Math.max(2, tone)])))
          : [[-5.4, -2.4], [-4.4, 3], [0.6, 0], [5.4, -2.6], [5.2, 3]].map(([x, y], i) => ball(x, y, 14.6 + (i === 2 ? 1.8 : 0), 3.8, 3.4, 3, (tone, px, py, z) => ((Math.floor(px * 1.4) * 5 + Math.floor(py * 1.4) * 3 + Math.floor(z * 1.4)) % 9 === 0 ? "#ffcf6b" : ramp(["#6a5a72", "#574c66"][i % 2])[tone])))),
      ],
    },
  },
});

// ---------------------------------------------------------------- over the roofs

const flyer = {
  blinks: true,
  box: { w: 66, h: 64, ox: 33, oy: 42 },
  foot: { x: 16, y: 8 },
  lamp: false,
  puff: null,
  looks: {
    neon: {
      name: "Sky cab",
      paints: ["#5a4fa0", "#f2b92a", "#8a3f7a", "#c9ced8", "#2f6a80"],
      solids: (color) => {
        const line = { "#5a4fa0": "#6ff0dc", "#f2b92a": "#fff1a8", "#8a3f7a": "#ff8ac0", "#c9ced8": "#8fe3ff", "#2f6a80": "#8ff8ea" }[color];
        const jets = (at) => at.flatMap(([x, y, r]) => [drum(2, [x, y, 0], r, 1.4, 4, flat("#2c2749")), drum(2, [x, y, 0], r - 0.8, 0.2, 1.6, (tone, px, py, z, n, frame) => (frame === 1 ? "#ffffff" : line))]);
        // two shapes: a long low one and a stout cab with fins
        if (color === "#5a4fa0" || color === "#c9ced8" || color === "#8a3f7a") return [
          ...jets([[11, 5, 3], [11, -5, 3], [-11, 5, 3], [-11, -5, 3]]),
          side([[-18, 4], [16, 3.4], [20, 5.6], [12, 8.8], [-16, 10], [-19, 7.4]], -7.4, 7.4, (tone, x, y, z, n) => (onSide(n) && z > 5.4 && z < 6.6 ? line : n[0] > 0.4 && Math.abs(y) > 3 ? "#eafffb" : n[0] < -0.5 && z > 6 ? "#ff5fa2" : ramp(color)[tone])),
          side([[-11, 9.4], [9, 8.4], [1, 13.6], [-6, 13.8]], -5.6, 5.6, (tone, x, y, z, n) => (n[2] > 0.95 ? ramp(color)[tone] : pane(["#17142a", "#2c2749", "#7fd8e8"], onSide(n) ? x : y, z))),
          ...mirrored((s) => slab([[-12, s * 7, 8], [-19, s * 7, 8], [-22, s * 11, 13], [-17, s * 11, 13]], 0.9, (tone, x, y, z) => (z > 12 ? line : ramp(color)[tone]))),
        ];
        return [
          ...jets([[9, 0, 3.4], [-9, 5.4, 3], [-9, -5.4, 3]]),
          side([[-15, 4], [12, 4], [16, 7], [15, 10], [-15, 11], [-16.4, 7.6]], -7.4, 7.4, (tone, x, y, z, n) => (onSide(n) && z > 7 && z < 9 ? (Math.floor(x + 60) % 3 ? line : DARK) : n[0] > 0.4 && Math.abs(y) > 3.6 ? "#eafffb" : n[0] < -0.5 && Math.abs(y) > 3 ? "#ff5fa2" : ramp(color)[tone])),
          ball(1, 0, 11.4, 9.6, 6.2, 6.2, (tone, x, y, z) => (z > 16 ? ramp(color)[tone] : pane(["#17142a", "#2c2749", "#7fd8e8"], x + y, z))),
          box(-3, 1, -3.6, 3.6, 17, 19.6, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#fff1a8")),
          slab([[-10, 0, 10], [-17, 0, 9], [-20, 0, 18], [-16, 0, 18]], 1.2, (tone, x, y, z) => (z > 16.6 ? line : ramp(color)[tone])),
        ];
      },
    },
    orbit: {
      name: "Small shuttle",
      paints: ["#f08a3c", "#3d7bd9", "#4ab88a"],
      solids: (color) => [
        drum(0, [0, 0, 9], 5.6, -14, 10, (tone, x, y, z) => (x > -4 && x < -1 ? ramp(color)[tone] : Math.abs(y) > 3 && Math.hypot(((x + 60) % 6) - 3, z - 10) < 1.6 && x > 0 ? "#8fe3ff" : ramp("#e8ebf2")[tone])),
        ball(10, 0, 9, 7.6, 5.4, 5.4, (tone, x, y, z) => (z > 9.4 && x < 15 ? pane(GLASS.dome, x + y, z) : ramp("#d4d8e2")[tone])),
        ...mirrored((s) => slab([[4, s * 5, 7], [-12, s * 5, 7], [-16, s * 14, 7.6], [-10, s * 14, 7.6]], 1.2, (tone, x, y) => (Math.abs(y) > 12 ? ramp(color)[tone] : ramp("#c3c8d4")[tone]))),
        slab([[-4, 0, 13], [-13, 0, 13], [-16.4, 0, 21], [-11.6, 0, 21]], 1.2, (tone, x, y, z) => (z > 18.6 ? ramp(color)[tone] : ramp("#c3c8d4")[tone])),
        ...mirrored((s) => drum(0, [0, s * 3, 8.4], 2.2, -17, -13, flat("#5d6170"))),
        ...mirrored((s) => beam([-17, s * 3, 8.4], [-24, s * 3, 8.4], 1.7, 0.3, (tone, x, y, z, n, frame) => (x > -19.4 ? "#ffffff" : frame === 1 ? "#c8f4ff" : "#8fe3ff"))),
      ],
    },
    rift: {
      name: "Sky jelly",
      paints: ["#ff8ad8", "#6ff0dc", "#ffcf4d", "#b98af0"],
      shines: ["#ff8ad8", "#6ff0dc", "#ffcf4d", "#b98af0"].flatMap((color) => [2, 3, 4, 5].map((tone) => ramp(color)[tone]).filter(Boolean)),
      cycle: LEG_PICTURES,
      foot: { x: 11, y: 11 },
      box: { w: 72, h: 84, ox: 36, oy: 58 },
      picture: (v) => Math.floor((v.wheel ?? 0) / 7) % LEG_PICTURES,
      solids: (color, picture) => {
        const at = ((picture + 0.5) / LEG_PICTURES) * TAU;
        const open = 1 + Math.sin(at) * 0.12;
        return [
          ball(0, 0, 20, 12 * open, 12 * open, 9.6 / open, (tone, x, y, z, n) => (z < 17 ? "#f7f0ff" : (Math.floor((Math.atan2(y, x) / TAU + 1) * 12) % 2 ? ramp(color)[Math.min(5, tone + 1)] : ramp(color)[tone])), { group: "bell" }),
          ball(4, 0, 21.6, 4.4, 4.4, 4.6, glow("#fff6cc")),
          ...Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * TAU;
            const [x, y] = [Math.cos(a) * 8 * open, Math.sin(a) * 8 * open];
            const drift = Math.sin(at - 1 + i) * 2;
            return [beam([x, y, 15], [x - 5 + drift, y * 0.9, 6], 1, 0.7, flat(i % 2 ? color : "#f0e8ff")), beam([x - 5 + drift, y * 0.9, 6], [x - 11 - drift, y * 0.8, -3 + (i % 3)], 0.7, 0.35, (tone, px, py, z) => (z < -1 ? "#fff6cc" : ramp(i % 2 ? color : "#e0d4fa")[tone]))];
          }).flat(),
        ];
      },
    },
  },
};

// ---------------------------------------------------------------- on the water

const boatBox = { w: 78, h: 84, ox: 38, oy: 58 };
const net = (tone, x, y, z) => ((Math.floor(x * 1.4 + 60) + Math.floor(z * 1.4 + y)) % 3 === 0 ? "#2f6a6a" : ramp("#4f9a8a")[tone]);
const fishing = {
  blinks: true,
  cosy: true,
  lantern: { x: 15, z: 11 },
  box: boatBox,
  foot: { x: 22, y: 9 },
  floats: true,
  lamp: false,
  puff: null,
  rider: true,
  seat: { x: -14, z: 6.6 },
  tilt: null,
  looks: {
    meadow: {
      name: "Fishing boat",
      paints: ["#3f6fa0", "#b5482f", "#5a7a3a"],
      solids: (color) => [
        ...hull({ long: 21, nose: 24, wide: 8.6, high: 8, bottom: "#5a3a22", inside: "#c08a4c", sides: (tone, x, y, z) => ramp(z > 6.8 ? "#f6ecd0" : z < 2.4 ? "#6b4226" : color)[tone], deck: (tone, x, y) => ramp(Math.floor(y + 40) % 3 === 0 ? "#a8703a" : "#c99a5c")[tone] }),
        box(-6, 4, -4.6, 4.6, 3, 17.6, (tone, x, y, z, n) => (z > 11 && z < 15.6 && (onSide(n) ? x > -4.6 && x < 2.6 : Math.abs(y) < 3.4) ? pane(GLASS.day, onSide(n) ? x : y, z) : ramp("#f6ecd0")[tone])),
        box(-7, 5.4, -5.4, 5.4, 17.6, 19, flat(color)),
        beam([6, 0, 7], [6, 0, 33], 0.7, 0.5, flat("#8a5a30")),
        beam([6, 0, 14], [-12, 0, 27], 0.5, 0.4, flat("#8a5a30")),
        beam([-12, 0, 27], [-16, 0, 12], 1.4, 2.8, net),
        box(9, 13.4, -3, 2.4, 7, 10.4, striped("#a8703a", 2, 2, 1)),
        ball(15, 1, 8.6, 2.6, 2.6, 1.4, net),
        ball(6, 0, 33.4, 1, 1, 1, glow("#e2443f")),
      ],
    },
    harbor: {
      name: "Trawler",
      paints: ["#c8402e", "#2f5fb3", "#2f8f8a"],
      solids: (color) => [
        ...hull({ long: 21, nose: 25, wide: 9, high: 9, bottom: "#6b2a20", inside: "#8a949a", sides: (tone, x, y, z) => ramp(z > 7.6 ? "#f2f7f8" : z < 2.4 ? "#6b2a20" : color)[tone], deck: flat("#59636e") }),
        box(0, 10, -5.2, 5.2, 4, 19, (tone, x, y, z, n) => (z > 12.4 && z < 17 && (onSide(n) ? x > 1.4 && x < 8.8 : Math.abs(y) < 4) ? pane(GLASS.day, onSide(n) ? x : y, z) : ramp("#f2f7f8")[tone])),
        box(-1, 11.4, -6, 6, 19, 20.4, flat("#ff9a1a")),
        drum(2, [2, 0, 0], 1.6, 20, 26, (tone, x, y, z) => ramp(z > 23.6 ? DARK : color)[tone]),
        // a gantry over the stern with the net on its drum
        ...mirrored((s) => beam([-15, s * 7, 7], [-15, s * 5.6, 27], 0.9, 0.7, flat("#ffcf4d"))),
        beam([-15, -5.6, 27], [-15, 5.6, 27], 0.8, 0.8, flat("#ffcf4d")),
        drum(1, [-10, 0, 9], 3.4, -5, 5, net),
        ...[-3, 0, 3].map((y) => ball(-18.6, y, 8.6, 1.4, 1.4, 1.4, flat(y ? "#ff9a1a" : "#f2f7f8"))),
        beam([8, 3.6, 20], [8, 3.6, 31], 0.8, 0.7, flat("#d5dde0")),
        ball(8, 3.6, 31.6, 1, 1, 1, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#3fdf8a")),
      ],
    },
    sand: {
      name: "Reed fisher",
      paints: ["#c9a160", "#b98a45", "#d9b97e"],
      solids: (color) => {
        const reed = (tone, x, y, z) => ramp(Math.floor(x + 60) % 6 === 0 ? "#7a4a26" : Math.floor(y * 1.6 + z + 60) % 3 === 0 ? "#a87a3a" : color)[tone];
        return [
          ...hull({ long: 19, nose: 21, wide: 7.4, high: 6.4, bottom: "#8a6a3a", inside: "#d9b97e", sides: reed, deck: reed }),
          beam([19, 0, 5], [27, 0, 15], 2.2, 1, reed),
          beam([-18, 0, 5], [-25, 0, 14], 2.2, 1, reed),
          // a hut of mats, baskets, a net on poles
          side([[-4, 5], [6, 5], [6, 11], [3.4, 14.4], [-1.4, 14.4], [-4, 11]], -5, 5, (tone, x, y, z, n) => (Math.abs(n[0]) > 0.6 && Math.abs(y) < 2.6 && z < 11.4 ? "#5a3a22" : ramp((Math.floor(x + 60) + Math.floor(z)) % 4 < 2 ? "#e6cd9a" : "#c99f5e")[tone])),
          drum(2, [11, 2.4, 0], 2.4, 6, 9.6, striped("#a8703a", 2, 2, 1)),
          ...[[10.6, 2.6], [12, 2]].map(([x, y]) => ball(x, y, 10, 1.6, 0.8, 0.7, flat("#8fc4d0"))),
          beam([8, -4, 6], [14, -4, 25], 0.5, 0.4, flat("#7a4a26")),
          beam([14, -4, 25], [18, -6, 9], 0.9, 2.2, net),
        ];
      },
    },
    neon: {
      name: "Canal skiff",
      lantern: { x: 6, z: 14, hung: false },
      paints: ["#5a4fa0", "#8a3f7a", "#2f6a80"],
      solids: (color) => {
        const line = tramLines[color][0];
        return [
          ...hull({ long: 21, nose: 25, wide: 7.6, high: 6.6, bottom: "#17142a", inside: "#544b86", sides: (tone, x, y, z) => (z > 5.2 ? line : ramp(color)[tone]), deck: (tone, x, y) => (Math.abs(y) < 0.7 ? line : ramp("#2c2749")[tone]) }),
          ...[-4, 7].flatMap((x) => mirrored((s) => beam([x, s * 5.4, 6], [x, s * 5, 19], 0.5, 0.5, flat("#544b86")))),
          side([[-6, 18.6], [9, 18.6], [7, 21], [-4, 21]], -6.4, 6.4, (tone, x, y, z, n) => (n[2] > 0.6 ? ramp(color)[tone] : line)),
          ...[-4, 0, 4].map((y) => ball(9, y, 16.6, 1.5, 1.5, 1.8, (tone, x, py, z, n, frame) => (frame === (y + 4) / 4 ? "#ffffff" : ["#ff5fa2", "#ffcf4d", "#6ff0dc"][(y + 4) / 4]))),
          box(-2, 6, -4.6, 4.6, 3, 6.6, flat("#8a3f7a")),
        ];
      },
    },
    cave: {
      name: "Lantern boat",
      lantern: { x: 26, z: 16, hung: false },
      paints: ["#7a4f3a", "#5f6a72", "#6a5a72"],
      solids: (color) => [
        ...hull({ long: 20, nose: 24, wide: 7, high: 6.6, bottom: "#2d2637", inside: "#8a7562", sides: (tone, x, y, z) => ramp(z > 5.4 ? "#c98a3a" : Math.floor(x + 60) % 7 === 0 ? "#3d2e28" : color)[tone], deck: flat("#6b5d54") }),
        beam([18, 0, 6], [21, 0, 22], 0.7, 0.6, flat("#3d2e28")),
        beam([21, 0, 22], [26, 0, 21], 0.6, 0.5, flat("#3d2e28")),
        beam([26, 0, 21], [26, 0, 18.4], 0.3, 0.3, flat("#c98a3a")),
        ball(26, 0, 16, 2.1, 2.1, 2.6, (tone, x, y, z, n, frame) => (frame === 1 ? "#fff6cc" : "#ffd28a")),
        // mushrooms that glow, for the market
        ...[[2, -2, 5], [6, 2, 6.4], [-2, 2.6, 4.4], [9, -1.6, 4]].flatMap(([x, y, up]) => [beam([x, y, 4], [x, y, 4 + up], 0.9, 0.8, flat("#e6dccb")), ball(x, y, 4.6 + up, 2.9, 2.9, 1.8, (tone, px, py) => (Math.floor(px * 2 + py * 3 + 60) % 5 === 0 ? "#eafffb" : ramp("#5fe0d0")[tone]))]),
      ],
    },
  },
};

// The sail is set a little across, so it's never just a line.
function sails(mast, top, color, { stripes = null, jib = "#ffffff", boom = -16 } = {}) {
  const cloth = (base) => (tone, x, y, z) => (stripes && Math.floor(z / 5) % 2 ? ramp(stripes)[tone] : ramp(base)[tone]);
  return [
    beam([mast, 0, 6], [mast, 0, top], 0.9, 0.6, flat("#8a5a30")),
    beam([mast, 0, 13], [boom, 5, 13.4], 0.7, 0.5, flat("#8a5a30")),
    slab([[mast - 0.6, 0.2, 14.4], [boom + 0.6, 5, 14.6], [(mast + boom) / 2 - 2, 4.6, (top + 14) / 2 + 2], [mast - 0.6, 0.4, top - 1.4]], 0.7, cloth(color)),
    ...(jib ? [slab([[21, 0, 9.4], [mast + 1, 4, 14], [mast + 0.6, 0.4, top - 7]], 0.6, flat(jib))] : []),
  ];
}
const sailing = {
  cosy: true,
  lantern: { x: 7.4, z: 13 },
  box: { w: 84, h: 112, ox: 41, oy: 84 },
  foot: { x: 22, y: 9 },
  floats: true,
  lamp: false,
  puff: null,
  rider: true,
  seat: { x: -14, z: 6.6 },
  looks: {
    meadow: {
      name: "Sailing boat",
      paints: ["#f6ecd0", "#e2604d", "#5f9fc4"],
      solids: (color) => [
        ...hull({ long: 20, nose: 24, wide: 7.4, high: 7.4, bottom: "#6b4226", inside: "#c08a4c", sides: (tone, x, y, z) => ramp(z > 6.2 ? "#c99a5c" : z < 2.4 ? "#4a6472" : "#8a4f2a")[tone], deck: (tone, x, y) => ramp(Math.floor(y + 40) % 3 === 0 ? "#a8703a" : "#c99a5c")[tone] }),
        ...sails(4, 52, color, { stripes: color === "#f6ecd0" ? null : "#f6ecd0" }),
        slab([[4, 0, 52], [4, 0, 48.4], [-3, 1.6, 50.2]], 0.5, flat("#e2443f")),
      ],
    },
    harbor: {
      name: "Sailing yacht",
      paints: ["#ffffff", "#ff9a1a", "#2f5fb3"],
      solids: (color) => [
        ...hull({ long: 21, nose: 25, wide: 7.4, high: 7.6, bottom: "#c8402e", inside: "#d9b98a", sides: (tone, x, y, z) => ramp(z > 5.6 && z < 6.6 ? "#2f5fb3" : z < 2 ? "#c8402e" : "#f2f7f8")[tone], deck: flat("#e6cfa4") }),
        side([[-4, 7], [10, 7], [7, 11], [-3, 11]], -4.4, 4.4, (tone, x, y, z, n) => (onSide(n) && z > 8 && z < 10 ? pane(GLASS.day, x, z) : ramp("#ffffff")[tone])),
        ...sails(4, 54, color === "#ffffff" ? "#f2f7f8" : color, { jib: "#f2f7f8", stripes: color === "#ffffff" ? "#dfe9ee" : null }),
      ],
    },
    sand: {
      name: "Felucca",
      paints: ["#f2e2bc", "#c8663a", "#3d8fa0"],
      solids: (color) => [
        ...hull({ long: 20, nose: 23, wide: 7.6, high: 7.4, bottom: "#7a4a26", inside: "#c99f5e", sides: (tone, x, y, z) => (z > 5.6 ? (Math.floor((x + 60) / 2) % 2 ? "#f1c25a" : "#b5432f") : ramp(z < 2.2 ? "#5a3a22" : "#2d8f9a")[tone]), deck: flat("#c99f5e") }),
        beam([21, 0, 6], [26, 0, 13], 1.6, 0.8, flat("#7a4a26")),
        // one great slanting sail
        beam([6, 0, 6], [5, 0, 36], 1, 0.8, flat("#7a4a26")),
        beam([19, -2, 15], [-9, 5, 54], 0.8, 0.5, flat("#7a4a26")),
        slab([[18.4, -1.8, 15.6], [-8.6, 4.8, 53], [-14, 6, 15]], 0.7, (tone, x, y, z) => ramp(Math.floor((z + x * 0.4 + 60) / 6) % 4 === 0 ? "#d9b97e" : color)[tone]),
      ],
    },
  },
};

const ferry = {
  blinks: true,
  cosy: true,
  box: { w: 122, h: 116, ox: 60, oy: 76 },
  foot: { x: 40, y: 14 },
  floats: true,
  lamp: false,
  puff: "smoke",
  exhaust: { x: -14, y: 0, z: 43 },
  looks: Object.fromEntries([
    ["meadow", { name: "River ferry", hullColor: "#3f7a4a", band: "#f6ecd0", white: "#fbf4e2", red: "#b5482f", glass: GLASS.day, paints: ["#b5482f", "#e9b44c"] }],
    ["harbor", { name: "Harbour ferry", hullColor: "#2f5fb3", band: "#f2f7f8", white: "#f2f7f8", red: "#c8402e", glass: GLASS.day, paints: ["#c8402e", "#ff9a1a", "#2f8f8a"] }],
    ["neon", { name: "Night ferry", hullColor: "#2c2749", band: "#6ff0dc", white: "#544b86", red: "#ff5fa2", glass: GLASS.night, puff: "spark", paints: ["#d94f92", "#eebb42"] }],
  ].map(([place, { hullColor, band, white, red, glass, ...look }]) => [place, {
    ...look,
    solids: (color) => [
      ...hull({ long: 38, nose: 44, wide: 13, high: 10.4, bottom: red, inside: "#8a949a", sides: (tone, x, y, z) => (z > 8.4 ? band : ramp(z < 3 ? red : hullColor)[tone]), deck: flat("#a8804a") }),
      // the saloon, the upper deck with its benches, the bridge
      box(-34, 22, -10.4, 10.4, 8, 19.6, windowed({ sill: 12.4, top: 17.6, every: 7, wide: 5, from: -32, to: 21, half: 10.4, glass, body: flat(white) })),
      box(-35.4, 23.6, -11.6, 11.6, 19.6, 21, flat(white)),
      ...mirrored((s) => box(-35, 8, s * 11 - 0.4, s * 11 + 0.4, 21, 25.4, (tone, x, y, z) => ramp(z > 24.2 ? color : white)[tone], { hole: (x, y, z) => z < 24.2 && Math.floor(x + 60) % 4 !== 0 })),
      ...[-31, -25, -5, 1].map((x) => box(x, x + 1.8, -8, 8, 21, 24.4, flat(color))),
      box(8, 20, -8.4, 8.4, 21, 30, (tone, x, y, z, n) => (z > 24.6 && z < 28.6 && (onSide(n) ? x > 9.4 && x < 18.8 : n[0] > 0.5 && Math.abs(y) < 7.2) ? pane(glass, onSide(n) ? x : y, z) : ramp(white)[tone])),
      box(6.6, 21.6, -9.6, 9.6, 30, 31.4, flat(color)),
      drum(2, [-14, 0, 0], 4.4, 20, 40, (tone, x, y, z) => ramp(z > 37 ? DARK : z > 32 && z < 35.4 ? white : color)[tone]),
      ...mirrored((s) => drum(1, [-20, 0, 16], 2.8, s * 10.4, s * 11.8, (tone, x, y, z) => (Math.floor((Math.atan2(z - 16, x + 20) / TAU + 1) * 8) % 2 ? "#ffffff" : "#e2443f"), { hole: (x, y, z) => Math.hypot(x + 20, z - 16) < 1.3 })),
      beam([13, 0, 31], [13, 0, 43], 0.6, 0.4, flat(white)),
      ball(13, 0, 43.6, 1.1, 1.1, 1.1, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#ffcf4d")),
      slab([[-37.4, 0, 10], [-37.4, 0, 24], [-37, 0, 24], [-37, 0, 10]], 0.6, flat("#8a5a30")),
      slab([[-37.4, 0, 24], [-37.4, 0, 18], [-45, 1.4, 18.6], [-45, 1.4, 24.6]], 0.7, (tone, x, y, z) => (Math.floor((z - 18) / 2.2) % 2 ? "#ffffff" : color)),
    ],
  }])),
};

export const WORKING = { van, taxi, truck, tanker, plow, forklift, tram, cart, sleigh, camels, carts, flyer, fishing, sailing, ferry };
/** What follows behind: a model for each part. */
export const BEHIND = { tram: tramTail, cart: [wagon], sleigh: [sleighBody], camels: [packCamel, packCamel, packCamel], carts: [tub("ore"), tub("crystal")] };
