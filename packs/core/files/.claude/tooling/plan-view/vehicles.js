// Loxper city: what the owner drives. A bike to get around, a hauler with a trailer (prikolica) to carry many pieces;
// each looks different in every environment and drives the same everywhere. And the things to ride that a place has of its
// own (RIDES in city-kit.js), each with a feel of its own: their models are in ride-art.js. Pure: no DOM, same input → same
// pixels. How a model becomes a picture is vehicle-solids.js.

import { BIOMES, PERSON, RIDES, TRAILER_CAPACITY, VEHICLE_RADIUS } from "./city-kit.js";
import { OUTLINE, gridSurface, noise, withAlpha } from "./world-art.js";
import { RIDE_SEAT, ramp } from "./player-art.js";
import { paintPiece } from "./build-blueprint.js";
import { GAITS, RIDE_ART, legPicture, rideModel } from "./ride-art.js";
import { CHROME, DARK, GROUND, LAMP, TAIL, TAU, UP, VIEWS, above, ball, beam, blinkOf, box, compose, composeGlow, drum, flat, front, glow, hazard, lamp, lanternItem, mirrored, pictureBook, plane, riderItem, rusty, seenAngle, side, striped, track, unviewOf, viewOf, wheel } from "./vehicle-solids.js";

export { GAITS };

// ---------------------------------------------------------------- the bikes

const BIKES = {
  meadow: {
    name: "Classic motorbike",
    puff: "smoke",
    seat: { x: -2.6, z: 10.2 },
    rack: { x: -10, z: 11.4 },
    exhaust: { x: -11, y: 3, z: 3.6 },
    solids: () => [
      wheel(8.8, 0, 5, 2.6, { spokes: 6 }),
      wheel(-8.6, 0, 5, 3, { spokes: 6 }),
      drum(1, [8.8, 0, 5], 6, -1.8, 1.8, flat("#d63a34"), { cut: [plane(0.35, 0, -1, -5.2)] }),
      drum(1, [-8.6, 0, 5], 6.2, -2, 2, flat("#d63a34"), { cut: [plane(-0.3, 0, -1, -4.4)] }),
      ...mirrored((s) => side([[8.2, 4.6], [9.6, 4.6], [6.4, 14], [5, 14]], s > 0 ? 1.7 : -2.5, s > 0 ? 2.5 : -1.7, flat(CHROME))),
      box(-3.6, 3.4, -2.4, 2.4, 2.6, 7.8, striped("#8a8f9c", 2, 2, 1)),
      drum(1, [-0.4, 0, 4.4], 2.2, -3, 3, flat("#b4bac6")),
      drum(0, [0, 2.9, 3.2], 1.1, -11, 1, flat(CHROME)),
      side([[-6, 6], [4, 7], [4.5, 9.4], [-6.5, 9]], -1.6, 1.6, flat("#3a3a48")),
      ball(2.4, 0, 10.2, 4.6, 2.9, 2.7, (tone, x, y, z) => (z > 9.2 && z < 10.2 && x > -0.6 ? "#f6e6c8" : ramp("#d63a34")[tone])),
      side([[-8.6, 9.6], [-1.4, 9.2], [-1.4, 10.6], [-7.6, 11.4], [-9, 11.2]], -2.3, 2.3, flat("#5a3626")),
      box(3.6, 4.8, -5.4, 5.4, 13.4, 14.4, (tone, x, y) => (Math.abs(y) > 3.4 ? DARK : ramp(CHROME)[tone])),
      lamp(7.6, 0, 11.8, 2.2),
      box(-13.4, -8, -2.8, 2.8, 10.4, 11.2, flat("#8a8f9c")),
      box(-14, -13, -1.2, 1.2, 8, 9.6, glow(TAIL)),
    ],
  },
  sand: {
    name: "Dirt bike",
    puff: "dust",
    seat: { x: -2.4, z: 11.4 },
    rack: { x: -9.8, z: 13 },
    exhaust: { x: -11, y: 2.4, z: 9 },
    solids: () => [
      wheel(9.6, 0, 5.2, 2.4, { spokes: 7, lugs: 7, tyre: "#3a332e", rim: "#b9a88a" }),
      wheel(-8.8, 0, 5.2, 2.8, { spokes: 7, lugs: 7, tyre: "#3a332e", rim: "#b9a88a" }),
      side([[5, 11.6], [14.6, 11], [14, 12.2], [5.4, 13]], -1.6, 1.6, flat("#e0672a")),
      ...mirrored((s) => side([[8.8, 5], [10.4, 5], [6.6, 15], [5.2, 15]], s > 0 ? 1.5 : -2.3, s > 0 ? 2.3 : -1.5, flat("#e0c79a"))),
      side([[-8.6, 4.6], [-1, 5.4], [-1, 7], [-8.4, 6.2]], -1.9, 1.9, flat("#7a6a58")),
      box(-3.4, 3, -2.3, 2.3, 3.4, 8.4, striped("#6f655a", 2, 2, 1)),
      side([[-1, 8], [5.4, 9], [6.2, 13], [0.4, 12.4]], -2.8, 2.8, (tone, x, y, z) => ramp(z > 11 ? "#e0672a" : "#f2e2bc")[tone]),
      side([[-10.4, 11.6], [0.8, 11], [0.8, 12.6], [-10.8, 13]], -1.9, 1.9, flat("#4a3a30")),
      side([[-14.4, 12.4], [-8, 11], [-8, 12], [-14.6, 13.4]], -1.7, 1.7, flat("#e0672a")),
      drum(0, [0, 2.5, 8.6], 1.2, -12, -3, flat("#b9a88a")),
      ...mirrored((s) => box(-11.4, -6.4, s > 0 ? 2.4 : -4.6, s > 0 ? 4.6 : -2.4, 6.4, 11, striped("#a8804a", 2, 5, 1))),
      box(3.8, 5, -5.6, 5.6, 15, 16, (tone, x, y) => (Math.abs(y) > 3.6 ? DARK : ramp("#8a7f70")[tone])),
      side([[7.4, 11.4], [8.6, 11.4], [7.6, 16], [6.6, 16]], -2.6, 2.6, (tone, x, y, z, n) => (n[0] > 0.5 && Math.abs(y) < 1.5 && z < 14 ? LAMP : ramp("#f2e2bc")[tone])),
    ],
  },
  snow: {
    name: "Snowmobile",
    puff: "snow",
    seat: { x: -4, z: 9.2 },
    rack: { x: -12, z: 9.6 },
    exhaust: { x: -15, y: 0, z: 1 },
    solids: () => [
      ...mirrored((s) => box(2, 13, s * 5.4 - 1.3, s * 5.4 + 1.3, 0, 1.3, flat("#e2443f"), { group: `ski${s}` })),
      ...mirrored((s) => side([[12.4, 0], [13.6, 0], [16.4, 3], [15.6, 4], [12.4, 1.3]], s * 5.4 - 1.3, s * 5.4 + 1.3, flat("#e2443f"), { group: `ski${s}` })),
      ...mirrored((s) => box(7.6, 9, s > 0 ? 3 : -5.6, s > 0 ? 5.6 : -3, 1.2, 4.6, flat("#5b6478"))),
      track([[-15, 1.6], [-13, 0], [0, 0], [3, 3], [2, 5], [-14.4, 5]], -3, 3),
      side([[-4, 3.6], [11, 3], [14, 5.4], [12, 8], [3, 12.4], [-2, 10], [-4, 7]], -4.2, 4.2, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 6.4 && z < 8 ? "#f4f8fc" : ramp("#2f6fc4")[tone])),
      side([[-16, 5], [-2, 5], [-2, 9], [-14.6, 9.8]], -3, 3, flat("#38405a")),
      side([[3.4, 12], [5.2, 11.4], [2, 17], [1, 17]], -3.6, 3.6, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      ball(11.8, 0, 7, 2, 2.6, 1.3, (tone, x) => (x > 11.6 ? LAMP : ramp("#2f6fc4")[tone])),
      box(0.2, 1.4, -5, 5, 13, 14, (tone, x, y) => (Math.abs(y) > 3 ? DARK : ramp(CHROME)[tone])),
      box(-17, -16, -2, 2, 6.4, 8, glow(TAIL)),
    ],
  },
  neon: {
    name: "Light bike",
    puff: "spark",
    seat: { x: -3.4, z: 9.4 },
    rack: { x: -11, z: 11.6 },
    exhaust: { x: -12, y: 0, z: 5 },
    solids: () => [
      wheel(9.4, 0, 5.4, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.5 }),
      wheel(-9, 0, 5.4, 3.6, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#ff5fa2", rimSize: 0.5 }),
      side([[-7, 5], [5, 3], [7.4, 6.4], [4, 11], [-3, 9.6], [-8, 9]], -2.6, 2.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.abs(z - 5.6 - x * 0.18) < 0.75 ? "#6ff0dc" : ramp("#4a4182")[tone])),
      side([[4, 7.6], [13, 9.4], [12, 11.4], [6, 14.4], [1, 11.4]], -3, 3, (tone, x, y, z, n) => (n[0] > 0.4 && n[2] < 0.6 && z < 11 ? "#eafffb" : ramp("#544b96")[tone])),
      side([[5.4, 13.6], [8.6, 12.4], [4.6, 17], [3.8, 17]], -2.4, 2.4, glow("#6ff0dc"), { glass: "#6ff0dc" }),
      side([[-9.4, 9.4], [-2, 9], [-2, 10.4], [-13.6, 13.4], [-14, 12.4]], -2, 2, (tone, x, y, z, n) => (n[0] < -0.5 ? "#ff5fa2" : ramp(DARK)[tone])),
      box(3.4, 4.4, -4.6, 4.6, 12.4, 13.4, (tone, x, y) => (Math.abs(y) > 3 ? "#6ff0dc" : ramp("#544b86")[tone])),
    ],
  },
  rust: {
    name: "Iron chopper",
    puff: "smoke",
    seat: { x: -5, z: 8.6 },
    rack: { x: -13, z: 11.8 },
    exhaust: { x: -14, y: 3.4, z: 3.4 },
    solids: () => [
      wheel(12.6, 0, 5.2, 2.2, { spokes: 8, rim: "#a8b0ba" }),
      wheel(-8.6, 0, 5.8, 4.4, { spokes: 5, rim: "#a8b0ba" }),
      ...mirrored((s) => side([[12, 5], [13.4, 5], [4.6, 14], [3.2, 14]], s > 0 ? 1.4 : -2.2, s > 0 ? 2.2 : -1.4, flat(CHROME))),
      drum(1, [-8.6, 0, 5.8], 7, -2.8, 2.8, rusty("#4a4e57"), { cut: [plane(-0.2, 0, -1, -6)] }),
      box(-4.6, 3.6, -3, 3, 2.4, 7.2, striped("#a8b0ba", 0, 2, 1)),
      ...mirrored((s) => drum(0, [0, s * 3.4, 3.2], 1.2, -15, 1, flat("#d9b45a"))),
      side([[-5, 6.4], [5, 8], [5, 10], [-5, 8]], -1.4, 1.4, flat("#3a3f47")),
      ball(1.4, 0, 9.8, 4.4, 2.8, 2.4, rusty("#b5521e", "#7a3512", 9)),
      side([[-9, 8.6], [-2, 7.8], [-2, 9.2], [-8, 9.8], [-9.6, 12.4], [-10.4, 12]], -2.4, 2.4, flat("#4a2a1c")),
      ...mirrored((s) => box(2.6, 3.8, s > 0 ? 3.6 : -4.6, s > 0 ? 4.6 : -3.6, 12, 17, flat(CHROME))),
      box(1.4, 3.4, -5.8, 5.8, 16.4, 17.4, (tone, x, y) => (Math.abs(y) > 3.8 ? DARK : ramp(CHROME)[tone])),
      lamp(6.8, 0, 13, 2),
      box(-16.6, -10, -2.6, 2.6, 11, 11.6, flat("#50545c")),
      box(-16, -15, -1.2, 1.2, 8.4, 10, glow(TAIL)),
    ],
  },
  harbor: {
    name: "Port scooter",
    puff: "smoke",
    seat: { x: -4.4, z: 10.4 },
    rack: { x: -12, z: 11.6 },
    exhaust: { x: -12, y: 2.4, z: 2.4 },
    solids: () => [
      wheel(9, 0, 3.8, 2.6, { spokes: 0, rim: "#f2f7f8" }),
      wheel(-8.4, 0, 3.8, 2.8, { spokes: 0, rim: "#f2f7f8" }),
      side([[6.2, 4], [13, 4.4], [12.4, 7], [9.4, 8.6], [7, 8]], -2.2, 2.2, flat("#3fb5b0")),
      side([[5.6, 3.6], [7.6, 3.6], [6, 14.6], [4.4, 14.6]], -3.8, 3.8, (tone, x, y, z) => (Math.abs(y) < 0.9 && z > 6 ? "#f2f7f8" : ramp("#3fb5b0")[tone])),
      box(-3, 6, -3.2, 3.2, 3, 4.4, flat("#6b7079")),
      side([[-3, 3.4], [-1.4, 9], [-11, 9.4], [-13, 7], [-11.4, 4.6], [-5, 3.4]], -3.6, 3.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 7.4 ? "#f2f7f8" : ramp("#3fb5b0")[tone])),
      side([[-10.4, 9.2], [-1, 9], [-1, 10.6], [-10, 11]], -2.8, 2.8, flat("#8a5a3c")),
      box(3.4, 4.6, -5, 5, 14.6, 15.8, (tone, x, y) => (Math.abs(y) > 3.2 ? DARK : ramp("#3fb5b0")[tone])),
      lamp(5.4, 0, 15, 2, "#f2f7f8"),
      box(-15, -10.4, -2.6, 2.6, 10.4, 11.2, flat(CHROME)),
      box(-13.6, -12.6, -1.4, 1.4, 6.6, 8, glow(TAIL)),
    ],
  },
  orbit: {
    name: "Hover bike",
    puff: "ion",
    hover: 2.6,
    seat: { x: -3, z: 11.4 },
    rack: { x: -11, z: 12.6 },
    exhaust: { x: -14, y: 0, z: 7 },
    solids: () => [
      drum(2, [9, 0, 0], 4.6, 3.4, 6.6, (tone, x, y, z, n, frame) => (n[2] > 0.5 ? (Math.hypot(x - 9, y) < 2.6 ? ["#8fe3ff", "#c8f4ff", "#5fc0ee"][frame] : ramp("#e8ebf2")[tone]) : z < 4.4 ? "#8fe3ff" : ramp("#aab0be")[tone])),
      drum(2, [-9.6, 0, 0], 5, 3.4, 6.8, (tone, x, y, z, n, frame) => (n[2] > 0.5 ? (Math.hypot(x + 9.6, y) < 2.8 ? ["#8fe3ff", "#c8f4ff", "#5fc0ee"][frame] : ramp("#e8ebf2")[tone]) : z < 4.4 ? "#8fe3ff" : ramp("#aab0be")[tone])),
      side([[-9, 6.4], [6, 5.6], [8, 8], [4, 12], [-3, 10.6], [-10, 9.6]], -2.8, 2.8, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 7 && z < 8.6 ? "#f08a3c" : ramp("#e8ebf2")[tone])),
      side([[3, 9], [12, 8], [12.6, 9.4], [6, 14], [2, 12.6]], -2.4, 2.4, (tone, x, y, z, n) => (n[0] > 0.4 && z < 10.6 ? LAMP : ramp("#f08a3c")[tone])),
      side([[-10, 10.6], [-0.6, 10.6], [-0.6, 11.8], [-11, 12.6]], -2.2, 2.2, flat("#3a4a6a")),
      box(3.2, 4.4, -5, 5, 14, 15, (tone, x, y) => (Math.abs(y) > 3.2 ? DARK : ramp("#aab0be")[tone])),
      side([[-15, 11.4], [-10, 9.6], [-10, 11], [-15, 12.6]], -4, 4, (tone, x, y, z, n) => (n[0] < -0.5 ? "#ff7a3a" : ramp("#e8ebf2")[tone])),
    ],
  },
  cave: {
    name: "Mine bike",
    puff: "smoke",
    seat: { x: -3, z: 10.4 },
    rack: { x: -10.6, z: 12.2 },
    exhaust: { x: -12, y: 3, z: 6 },
    solids: () => [
      // tyres like a mine cart's: iron hubs, thick rubber, made for steps and rails
      wheel(9.2, 0, 5.2, 3.8, { tyre: "#2a2430", rim: "#c98a3a", spokes: 4, rimSize: 0.5, lugs: 6 }),
      wheel(-9, 0, 5.2, 4.2, { tyre: "#2a2430", rim: "#c98a3a", spokes: 4, rimSize: 0.5, lugs: 6 }),
      ...mirrored((s) => side([[8.4, 5], [10, 5], [7, 13], [5.6, 13]], s > 0 ? 2 : -2.9, s > 0 ? 2.9 : -2, flat("#7a5a3e"))),
      box(-4.4, 4, -2.8, 2.8, 2.6, 7.6, striped("#6b6276", 2, 2, 1)),
      drum(1, [-0.2, 0, 4.8], 2.3, -3.6, 3.6, (tone, x, y, z) => ramp(Math.hypot(x + 0.2, z - 4.8) < 1.1 ? "#3d2e28" : "#c98a3a")[tone]),
      side([[-6.4, 6.4], [5, 7], [5.6, 10.6], [-0.4, 11.4], [-6.6, 9.4]], -2.6, 2.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 8.4 && z < 9.4 ? "#ffbf5f" : rusty("#b0622e", "#7a3f1e", 6)(tone, x, y, z))),
      side([[-9.4, 9.8], [-1, 9.4], [-1, 10.8], [-8.6, 11.6]], -2.4, 2.4, flat("#4a3026")),
      box(3.4, 4.6, -5.6, 5.6, 13.4, 14.4, (tone, x, y) => (Math.abs(y) > 3.6 ? DARK : ramp("#c98a3a")[tone])),
      // the lantern swings in front, the way miners carry theirs
      beam([5, 0, 14], [10.4, 0, 16.8], 0.6, 0.6, flat("#5a4a40")),
      box(9, 12.4, -1.7, 1.7, 10.6, 15.2, (tone, x, y, z) => (z < 11.4 || z > 14.4 ? ramp("#7a5a3e")[tone] : z > 12 && z < 13.8 ? "#fff1c0" : "#ffbf5f")),
      // a pick and a coil of rope on the back
      box(-14, -8, -2.8, 2.8, 11, 11.8, flat("#6b6276")),
      beam([-14.6, 3.4, 8], [-4, 3.4, 12.6], 0.7, 0.7, flat("#a8703a")),
      side([[-6.6, 13.6], [-3.4, 9.8], [-2.6, 10.8], [-5.4, 14.4]], 2.8, 4, flat("#b9bdc9")),
      drum(1, [-12.6, 0, 7.6], 2, -3.4, -1.6, flat("#c4ad94")),
      box(-14.8, -13.8, -1.2, 1.2, 8.8, 10.4, glow(TAIL)),
    ],
  },
  rift: {
    name: "Crescent skiff",
    puff: "ion",
    hover: 3.2,
    seat: { x: -2.4, z: 9.8 },
    rack: { x: -10.4, z: 11.4 },
    exhaust: { x: -13, y: 0, z: 6 },
    solids: () => {
      // a slice of a small moon, lying on its back
      const shell = (tone, x, y, z, n) => (Math.abs(n[1]) > 0.6 && Math.abs(y) > 1 && (Math.floor(x * 0.9 - z * 0.7 + 40) % 4 === 0) ? "#d8559e" : ramp("#ffa6d8")[tone]);
      const pearl = flat("#f7f0ff");
      return [
        beam([-13.6, 0, 12.6], [-9, 0, 7], 0.7, 2.3, shell),
        beam([-9.6, 0, 7.4], [-2.6, 0, 4.8], 2.4, 3.1, shell),
        beam([-3.4, 0, 4.9], [4.4, 0, 5.2], 3.1, 2.9, shell),
        beam([3.6, 0, 5], [10.6, 0, 9.2], 2.9, 2, shell),
        beam([10, 0, 8.6], [13.4, 0, 15.6], 2, 0.6, shell),
        box(-8, 0.6, -2.2, 2.2, 8, 9.4, flat("#5b3a8c")),
        // two drops of light under it, where wheels would be
        ...[8.6, -9].map((x) => ball(x, 0, 2.4, 2.6, 2.6, 1.9, (tone, px, py, z, n, frame) => ["#c8fff4", "#8affea", "#3fd6c8"][(Math.floor(px + z + 40) + frame) % 3])),
        // it's held by a loop, not by handlebars
        beam([4.6, 0, 8], [5.4, 0, 12], 0.7, 0.6, pearl),
        beam([5.4, -4.4, 13.2], [5.4, 4.4, 13.2], 0.7, 0.7, (tone, x, y) => (Math.abs(y) > 2.8 ? "#ffcf4d" : ramp("#f7f0ff")[tone])),
        ball(13.8, 0, 16.4, 1.6, 1.6, 1.6, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#ffcf4d")),
        ...mirrored((s) => above([[-13, s * 1.2], [-6, s * 1.8], [-10.6, s * 6.2], [-15, s * 5]], 8, 9, (tone) => ramp("#3fd6c8")[tone])),
      ];
    },
  },
};

// ---------------------------------------------------------------- the haulers

const grille = (color, bars = "#2f2e3a") => {
  const tones = ramp(color);
  return (tone, x, y, z, n) => (n[0] > 0.7 && Math.abs(y) < 3 && Math.floor(z * 1.01) % 2 ? bars : tones[tone]);
};
const driverSeat = (x, z, color = "#5a3626") => [box(x - 2.4, x + 2.6, -3.2, 3.2, z - 2, z, flat(color)), box(x - 4, x - 2.4, -3.2, 3.2, z - 2, z + 4.6, flat(color))];

const HAULERS = {
  meadow: {
    name: "Red tractor",
    puff: "smoke",
    seat: { x: -6.4, z: 13 },
    exhaust: { x: 8.4, y: -2.2, z: 25 },
    hitch: 16,
    solids: () => [
      ...mirrored((s) => wheel(-7, s * 8.2, 8.8, 4.6, { rim: "#f2c53d", rimSize: 0.6, spokes: 4, lugs: 9 })),
      ...mirrored((s) => wheel(11.6, s * 6.6, 5, 3, { rim: "#f2c53d", spokes: 4, lugs: 7 })),
      box(-12, 13, -3.2, 3.2, 4, 8, flat("#3f3f4c")),
      box(10.4, 12.6, -6, 6, 4, 6, flat("#3f3f4c")),
      side([[-0.6, 7], [17, 7.4], [17.6, 9], [17, 15], [14, 16], [-0.6, 17]], -4.2, 4.2, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z < 10 ? (Math.floor(x) % 3 && z < 9 && x > 3 && x < 14 ? "#3f3f4c" : ramp("#d63a34")[tone]) : grille("#d63a34")(tone, x, y, z, n))),
      ...mirrored((s) => lamp(16.6, s * 3, 13.2, 1.5, "#d63a34")),
      ...mirrored((s) => drum(1, [-7, 0, 8.8], 10.2, s > 0 ? 5.6 : -10.8, s > 0 ? 10.8 : -5.6, flat("#c2322e"), { cut: [plane(0.12, 0, -1, -14.4)] })),
      box(-12.4, 0, -5.6, 5.6, 8, 9.4, flat("#8f2a28")),
      ...driverSeat(-6.4, 13),
      side([[-1, 9], [0, 9], [-1.6, 18.4], [-2.6, 18]], -0.6, 0.6, flat("#3f3f4c")),
      ball(-2.6, 0, 18.4, 1.6, 3.2, 0.8, flat("#2f2e3a")),
      drum(2, [8.4, -2.2, 0], 1.1, 15, 25, (tone, x, y, z) => ramp(z > 23 ? "#8a8f9c" : "#3f3f4c")[tone]),
      box(-17, -12, -1.2, 1.2, 5, 6.4, flat("#3f3f4c")),
    ],
  },
  sand: {
    name: "Old pickup",
    puff: "dust",
    seat: { x: -3.4, z: 9.6 },
    exhaust: { x: -18, y: 5, z: 3 },
    hitch: 19,
    solids: () => {
      const body = rusty("#4f9aa6", "#b9692e", 5);
      return [
        ...mirrored((s) => wheel(11.4, s * 7, 5.4, 3.4, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e" })),
        ...mirrored((s) => wheel(-11.4, s * 7, 5.4, 3.4, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e" })),
        box(-18, 18, -5.4, 5.4, 4, 7, flat("#5a4a3a")),
        side([[5, 6.4], [18.4, 6.4], [18.8, 11], [17, 13], [5, 14]], -5.4, 5.4, (tone, x, y, z, n) => (n[0] > 0.7 && Math.abs(y) < 3 ? (Math.floor(y + 20) % 2 ? "#3a332e" : "#d9c9a4") : body(tone, x, y, z))),
        ...mirrored((s) => drum(1, [11.4, 0, 5.4], 7, s > 0 ? 4.6 : -8.8, s > 0 ? 8.8 : -4.6, body, { cut: [plane(0, 0, -1, -7.4)] })),
        ...mirrored((s) => drum(1, [-11.4, 0, 5.4], 7, s > 0 ? 4.6 : -8.8, s > 0 ? 8.8 : -4.6, body, { cut: [plane(0, 0, -1, -7.4)] })),
        ...mirrored((s) => lamp(18.2, s * 6, 10, 1.7, "#d9c9a4")),
        ...mirrored((s) => box(-6.6, 5.4, s > 0 ? 6 : -7.4, s > 0 ? 7.4 : -6, 5, 13.4, body)),
        box(-18, -6.4, -7, 7, 6.6, 8.4, flat("#8a6a44")),
        ...mirrored((s) => box(-18, -6.4, s > 0 ? 6 : -7.4, s > 0 ? 7.4 : -6, 8, 13, body)),
        box(-18.6, -17.4, -7.4, 7.4, 8, 13, body),
        box(-7.4, -6.2, -7, 7, 8, 14, body),
        ...driverSeat(-3.4, 9.6, "#a3502a"),
        box(18.4, 19.8, -7.4, 7.4, 4.4, 6.4, flat("#d9c9a4")),
        box(4.4, 5.6, -6.6, 6.6, 13.6, 20.4, flat("#d9c9a4"), { hole: (x, y, z) => Math.abs(y) < 5.6 && z < 19.4 }),
        box(4.8, 5.2, -5.6, 5.6, 13.6, 19.4, glow("#d8f0f4"), { glass: "#d8f0f4" }),
        ball(1.6, 0, 14.6, 1, 2.8, 1.6, flat("#3a332e")),
      ];
    },
  },
  snow: {
    name: "Snowcat",
    puff: "snow",
    seat: { x: -3, z: 12 },
    exhaust: { x: -14, y: 0, z: 2 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => track([[-15, 3], [-12.4, 0], [11, 0], [14.6, 3], [13, 6.6], [-13.4, 6.6]], s > 0 ? 5 : -10, s > 0 ? 10 : -5)),
      box(-14, 13, -5.6, 5.6, 4, 8.6, flat("#5b6478")),
      ...mirrored((s) => box(-14.6, 13.6, s > 0 ? 5 : -10.4, s > 0 ? 10.4 : -5, 7, 8.4, flat("#c4342e"))),
      side([[4, 8], [15, 8], [15, 11.4], [12.4, 13.4], [4, 14.4]], -6.4, 6.4, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 10 && z < 11.4 ? "#f4f8fc" : grille("#e2443f")(tone, x, y, z, n))),
      ...mirrored((s) => lamp(14.8, s * 5, 11.4, 1.6, "#f4f8fc")),
      ...mirrored((s) => box(-9.6, 4, s > 0 ? 6 : -7.2, s > 0 ? 7.2 : -6, 8.4, 14, flat("#e2443f"))),
      box(-14, -8.4, -6.8, 6.8, 8.4, 13.4, (tone, x, y, z) => ramp(z < 10 ? "#f4f8fc" : "#e2443f")[tone]),
      ...driverSeat(-3, 12, "#38405a"),
      box(3.4, 4.6, -6.8, 6.8, 14, 21, flat("#38405a"), { hole: (x, y, z) => Math.abs(y) < 5.8 && z < 20 }),
      box(3.8, 4.2, -5.8, 5.8, 14, 20, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      ...mirrored((s) => box(18, 19.4, s > 0 ? 0 : -10.4, s > 0 ? 10.4 : 0, 1, 8, (tone, x, y, z) => (z > 6.8 ? "#fff1a8" : ramp("#f2b23a")[tone]))),
      ...mirrored((s) => box(13, 18.4, s * 4 - 0.8, s * 4 + 0.8, 3.4, 4.8, flat("#5b6478"))),
      ball(-11, 4.4, 14.4, 1.4, 1.4, 1.6, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffd873" : "#ff9a1a")),
    ],
  },
  neon: {
    name: "Electric tug",
    puff: "spark",
    seat: { x: -2, z: 9.6 },
    exhaust: { x: -18, y: 0, z: 6 },
    hitch: 18,
    solids: () => [
      ...mirrored((s) => wheel(11, s * 7.4, 4.8, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.44 })),
      ...mirrored((s) => wheel(-10.6, s * 7.4, 4.8, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.44 })),
      box(-17, 17, -6, 6, 3, 6.4, flat("#2c2749")),
      side([[4.4, 5], [19, 4.6], [19.6, 8], [14, 11.4], [4.4, 14]], -8, 8, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 ? (z > 6.4 && z < 7.8 ? "#6ff0dc" : z < 6 && Math.hypot(x - 11, z - 4.8) < 6 ? "#17142a" : ramp("#5a4fa0")[tone]) : n[0] > 0.8 ? (z > 6 ? "#eafffb" : "#ff5fa2") : ramp("#5a4fa0")[tone])),
      ...mirrored((s) => box(-8, 4.6, s > 0 ? 6.6 : -8, s > 0 ? 8 : -6.6, 4, 12, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 6.4 && z < 7.8 ? "#6ff0dc" : ramp("#5a4fa0")[tone]))),
      box(-18, -7.4, -8, 8, 5.6, 10, (tone, x, y, z, n) => (n[0] < -0.7 && z > 6.6 && z < 8.6 ? "#ff5fa2" : Math.abs(n[1]) > 0.5 && z > 6.4 && z < 7.8 ? "#6ff0dc" : n[2] > 0.7 && Math.floor(x + 40) % 3 === 0 ? "#2c2749" : ramp("#453c7a")[tone])),
      ...driverSeat(-2, 9.6, "#ff5fa2"),
      side([[4.4, 13.8], [9, 12.4], [3, 19.4], [2, 19.4]], -7, 7, glow("#8ff8ea"), { glass: "#8ff8ea" }),
      box(1.4, 3, -7.4, 7.4, 19, 20.2, glow("#6ff0dc")),
      ...mirrored((s) => side([[2, 12], [3.4, 12], [3, 19.4], [1.6, 19.4]], s > 0 ? 6.6 : -7.4, s > 0 ? 7.4 : -6.6, flat("#5a4fa0"))),
    ],
  },
  rust: {
    name: "Iron diesel",
    puff: "smoke",
    seat: { x: -8, z: 13 },
    exhaust: { x: 11, y: 0, z: 26 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => wheel(-8, s * 8.2, 9.4, 4.4, { tyre: "#6b7079", rim: "#a8501e", rimSize: 0.74, spokes: 6, lugs: 8 })),
      ...mirrored((s) => wheel(11.4, s * 6.4, 5, 3, { tyre: "#6b7079", rim: "#a8501e", rimSize: 0.7, spokes: 5, lugs: 6 })),
      box(-13, 14, -3.4, 3.4, 4, 8, flat("#3a3f47")),
      drum(0, [0, 0, 12], 5.4, -1, 16, (tone, x, y, z) => (Math.abs(x - 3.4) < 0.7 || Math.abs(x - 10.6) < 0.7 ? ramp("#d9a13a")[tone] : rusty("#6b7079", "#a8501e", 7)(tone, x, y, z))),
      drum(0, [0, 0, 12], 4.2, 15, 17, (tone, x, y, z) => (Math.hypot(y, z - 12) < 2.2 ? "#ffcf4d" : ramp("#3a3f47")[tone])),
      drum(2, [11, 0, 0], 1.8, 16, 24, flat("#3a3f47")),
      drum(2, [11, 0, 0], 2.6, 24, 26, flat("#a8501e")),
      drum(1, [2.4, 0, 9], 4, 5, 6.6, (tone, x, y, z, n, frame) => (Math.floor((Math.atan2(z - 9, x - 2.4) / TAU + 1 + frame / 12) * 8) % 2 ? ramp("#d9a13a") : ramp("#7d5a1e"))[tone]),
      ...mirrored((s) => drum(1, [-8, 0, 9.4], 10.8, s > 0 ? 5.8 : -10.6, s > 0 ? 10.6 : -5.8, rusty("#8a4a26", "#5a2f18", 4), { cut: [plane(0.1, 0, -1, -15.4)] })),
      box(-13.6, -1, -5.8, 5.8, 8, 9.6, rusty("#50545c")),
      ...driverSeat(-8, 13, "#3a2a22"),
      side([[-3, 9], [-2, 9], [-3.6, 18.6], [-4.6, 18.2]], -0.6, 0.6, flat("#2f2e3a")),
      ball(-4.6, 0, 18.6, 1.6, 3.2, 0.8, flat("#d9a13a")),
      box(-18, -13, -1.2, 1.2, 5, 6.4, flat("#3a3f47")),
    ],
  },
  harbor: {
    name: "Port tug",
    puff: "smoke",
    seat: { x: 0, z: 11 },
    exhaust: { x: -8, y: -6, z: 20 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => wheel(11, s * 7, 5, 3.4, { spokes: 0, rim: "#d5dde0" })),
      ...mirrored((s) => wheel(-10.6, s * 7, 5, 3.4, { spokes: 0, rim: "#d5dde0" })),
      box(-17, 17, -6, 6, 3.6, 7, flat("#3d4650")),
      box(4, 18.4, -7.8, 7.8, 5.6, 13, (tone, x, y, z, n) => (n[0] > 0.7 ? (z < 7.6 ? hazard("#2f2e3a", "#f2b92a")(3, x, y, z) : Math.abs(y) < 3 && Math.floor(z) % 2 ? "#3d4650" : ramp("#f2b92a")[tone]) : Math.abs(n[1]) > 0.5 && Math.hypot(x - 11, z - 5) < 6 && z < 9.6 ? "#3d4650" : ramp("#f2b92a")[tone])),
      ...mirrored((s) => box(17.8, 19, s * 5.6 - 1.3, s * 5.6 + 1.3, 9.6, 12, glow(LAMP))),
      ...mirrored((s) => box(-5.6, 4.4, s > 0 ? 6.4 : -7.8, s > 0 ? 7.8 : -6.4, 5.6, 13, flat("#f2b92a"))),
      box(-7, -5.4, -7.8, 7.8, 5.6, 14.6, flat("#d99f1e")),
      box(-18, -6.4, -6.4, 6.4, 6.6, 8.6, hazard("#3d4650", "#59636e", 0)),
      ...driverSeat(0, 11, "#3d4650"),
      box(4, 5.2, -7.4, 7.4, 13, 21, flat("#3d4650"), { hole: (x, y, z) => Math.abs(y) < 6.4 && z < 20 }),
      box(4.4, 4.8, -6.4, 6.4, 13, 20, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      box(-6.6, -5.6, -7.6, -6.6, 14, 21, flat("#3d4650")),
      ball(-6.1, -7.1, 22, 1.5, 1.5, 1.7, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffe0a0" : "#ff9a1a")),
    ],
  },
  orbit: {
    name: "Six-wheel rover",
    puff: "ash",
    seat: { x: -2, z: 12.4 },
    exhaust: { x: -16, y: 0, z: 2 },
    hitch: 18,
    solids: () => [
      ...[13, 0, -13].flatMap((x) => mirrored((s) => wheel(x, s * 8, 4.8, 3.6, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }))),
      box(-16, 16, -5.6, 5.6, 5, 8.4, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.floor(x + 40) % 4 < 2 ? ramp("#d9a13a")[tone] : ramp("#aab0be")[tone])),
      ...mirrored((s) => box(-16.4, 16.4, s > 0 ? 5.4 : -6.6, s > 0 ? 6.6 : -5.4, 8, 9.6, flat("#f08a3c"))),
      side([[5, 8], [17, 8], [17.6, 10], [15, 13], [6, 14.6]], -6, 6, (tone, x, y, z, n) => (n[0] > 0.8 && Math.abs(y) > 2.6 ? "#fff1a8" : n[2] > 0.6 && Math.abs(y) < 3 ? ["#3d7bd9", "#2f5fb3"][Math.floor(x + y + 40) % 2] : ramp("#e8ebf2")[tone])),
      ...driverSeat(-2, 12.4, "#3a4a6a"),
      box(-16, -9, -6, 6, 8, 12.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 9.6 && z < 11 ? ramp("#f08a3c")[tone] : ramp("#e8ebf2")[tone])),
      drum(2, [-13.4, -4, 0], 0.7, 12, 21, flat("#aab0be")),
      ball(-13, -4, 22.6, 2, 3.4, 2.6, (tone, x) => (x > -12.6 ? ramp("#c3c8d4") : ramp("#ffffff"))[tone]),
      side([[4.6, 14], [6.4, 13.6], [4, 19.6], [3, 19.6]], -5, 5, glow("#8fe3ff"), { glass: "#8fe3ff" }),
      box(-18, -16, -1.2, 1.2, 5.4, 7, flat("#5d6170")),
    ],
  },
  cave: {
    name: "Ore hauler",
    puff: "smoke",
    seat: { x: -4.4, z: 12 },
    exhaust: { x: 6, y: -6, z: 20 },
    hitch: 17,
    solids: () => {
      const plate = rusty("#8a6f52", "#5f3b2a", 5);
      return [
        ...mirrored((s) => wheel(10.6, s * 7.4, 5.2, 4, { tyre: "#2a2430", rim: "#c98a3a", spokes: 4, lugs: 6, rimSize: 0.5 })),
        ...mirrored((s) => wheel(-9.6, s * 7.8, 6.4, 4.4, { tyre: "#2a2430", rim: "#c98a3a", spokes: 4, lugs: 7, rimSize: 0.5 })),
        box(-16, 16, -5, 5, 4, 8, flat("#443b50")),
        // the nose: a sloping plate with rivets, and a drill nobody uses on the road
        side([[2, 7.6], [16.6, 7.6], [17.4, 9.6], [13, 14.6], [2, 15.6]], -6, 6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && (z > 13 || z < 9) && Math.floor(x + 40) % 3 === 0 ? "#d9a13a" : n[0] > 0.4 && Math.abs(y) < 3.4 && Math.floor(y + 20) % 2 ? "#443b50" : plate(tone, x, y, z))),
        drum(0, [0, 0, 7.6], 3.2, 16, 18, flat("#6b6276")),
        beam([18, 0, 7.6], [23.4, 0, 7.6], 2.6, 0.5, (tone, x, y, z, n, frame) => ramp((Math.floor(x * 0.9 + frame + 40) % 3) ? "#b9bdc9" : "#6b6276")[tone]),
        ...mirrored((s) => ball(15, s * 4.6, 13.6, 2, 2, 2, (tone, x) => (x > 14.8 ? "#ffe0a0" : ramp("#c98a3a")[tone]))),
        ...mirrored((s) => drum(1, [-9.6, 0, 6.4], 7.8, s > 0 ? 5 : -10.2, s > 0 ? 10.2 : -5, plate, { cut: [plane(0, 0, -1, -9)] })),
        ...driverSeat(-4.4, 12, "#4a3026"),
        box(-15.6, -9.4, -5.6, 5.6, 8, 14, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 9.6 && z < 12.4 ? (Math.floor(x + 40) % 3 ? "#5fe0d0" : "#1d5a6b") : plate(tone, x, y, z))),
        // a roof against falling stones, on four posts
        ...[1.6, -9.6].flatMap((x) => mirrored((s) => box(x, x + 1.2, s * 5.4 - 0.6, s * 5.4 + 0.6, 13.6, 32, flat("#443b50")))),
        box(-11, 3.8, -6.4, 6.4, 32, 33.4, hazard("#443b50", "#d9a13a", 0), { hole: (x, y) => x > -8.4 && x < 1.4 && Math.abs(y) < 4.4 && Math.floor(x + 40) % 3 !== 0 }),
        ball(4.4, 0, 33.4, 1.7, 1.7, 1.5, (tone, x) => (x > 4.2 ? "#ffe0a0" : ramp("#c98a3a")[tone])),
        drum(2, [6, -6.4, 0], 1.1, 10, 20, flat("#6b6276")),
        box(-19, -15, -1.2, 1.2, 5, 6.4, flat("#443b50")),
      ];
    },
  },
  rift: {
    name: "Nautilus tug",
    puff: "ion",
    hover: 2.4,
    seat: { x: 1.4, z: 13.4 },
    exhaust: { x: -16, y: 0, z: 5 },
    hitch: 18,
    solids: () => {
      const pearl = ramp("#f7f0ff");
      const rose = ramp("#ff7ac0");
      // the bands of a shell, turned round its middle
      const banded = (cx, cz) => (tone, x, y, z) => {
        const turn = Math.atan2(z - cz, x - cx) / TAU + 0.5;
        const from = Math.hypot(x - cx, z - cz);
        if (Math.abs(y) > 5.4 && from < 2.2) return "#5b3a8c";
        return (Math.floor(turn * 12 + from * 0.22) % 3 === 0 ? rose : pearl)[tone];
      };
      return [
        ball(-8, 0, 12.4, 9.4, 7.8, 10, banded(-8, 12.4)),
        side([[-9, 3.4], [10, 3.4], [17, 7.4], [15, 11.6], [4, 12.6], [-9, 12]], -6.4, 6.4, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z < 6 ? ramp("#b6a0e4")[tone] : Math.floor((x + z * 0.6) * 0.42 + 40) % 3 === 0 ? rose[tone] : pearl[tone])),
        // the mouth of the shell: it looks where it goes, and its feelers glow
        ball(14, 0, 8.6, 5, 5.4, 4.2, flat("#27a89e")),
        ...mirrored((s) => ball(17.2, s * 2.8, 10.4, 1.7, 1.7, 1.7, (tone, x) => (x > 17.6 ? "#16121f" : "#fff4dc"))),
        ...[-1, 0, 1].map((k) => beam([17, k * 3, 6.6], [22.6, k * 5, 3.4 + Math.abs(k)], 1.1, 0.5, (tone, x, y, z, n, frame) => (x > 20.8 ? (frame === (k + 1) ? "#ffffff" : "#8affea") : ramp("#3fd6c8")[tone]))),
        box(-1.4, 4.2, -3.4, 3.4, 12, 13.4, flat("#5b3a8c")),
        beam([7, 0, 12], [6, 0, 17.6], 0.7, 0.6, flat("#ffcf4d")),
        ball(6, 0, 18.4, 1.3, 1.9, 1.3, glow("#ffcf4d")),
        // what carries it: a pool of light
        drum(2, [-1, 0, 0], 9, 1.2, 3, (tone, x, y, z, n, frame) => ["#8affea", "#c8fff4", "#3fd6c8"][(Math.floor(Math.hypot(x + 1, y)) + frame) % 3], { cut: [plane(0, 1, 0, 6), plane(0, -1, 0, 6)] }),
        box(-19, -15, -0.9, 0.9, 5.2, 6.2, glow("#ffcf4d")),
      ];
    },
  },
};

// ---------------------------------------------------------------- the trailers

// bed: where the load stands (x from the back to the front, y half width, z). The drawbar reaches x = DRAWBAR.
const DRAWBAR = 24;
const drawbar = (color, z = 5.4) => above([[14, 3.4], [DRAWBAR, 0.9], [DRAWBAR, -0.9], [14, -3.4]], z - 1, z + 0.6, flat(color));
const boards = (x0, x1, half, z0, z1, paint, thick = 1.3) => [
  box(x0, x1, half - thick, half, z0, z1, paint),
  box(x0, x1, -half, -half + thick, z0, z1, paint),
  box(x0, x0 + thick, -half, half, z0, z1, paint),
  box(x1 - thick, x1, -half, half, z0, z1, paint),
];
const TRAILERS = {
  meadow: {
    name: "Wooden prikolica",
    bed: { x0: -15, x1: 13, y: 7, z: 8 },
    solids: () => [
      ...mirrored((s) => wheel(-2, s * 10, 5.8, 3, { rim: "#d63a34", spokes: 4, lugs: 8 })),
      box(-3, -1, -9, 9, 5, 6.4, flat("#3f3f4c")),
      box(-17, 15, -8.6, 8.6, 6.4, 8, striped("#a8703a", 1, 3, 1)),
      ...boards(-17, 15, 8.6, 8, 14, (tone, x, y, z) => (Math.abs(Math.abs(x + 1) - 9) < 0.9 ? ramp("#6e4526")[tone] : ramp("#b87f45")[Math.max(1, Math.floor(z) % 3 === 2 ? tone - 1 : tone)])),
      drawbar("#3f3f4c"),
    ],
  },
  sand: {
    name: "Bazaar cart",
    bed: { x0: -14, x1: 12, y: 6.4, z: 9 },
    solids: () => [
      ...mirrored((s) => wheel(-1.4, s * 9.4, 7.4, 2, { tyre: "#7a4a26", rim: "#c99a5e", spokes: 4, rimSize: 0.8, lugs: 5 })),
      box(-2.4, -0.4, -9, 9, 6.4, 8, flat("#5a341a")),
      box(-15.6, 14, -7.8, 7.8, 7.6, 9, striped("#c99a5e", 1, 3, 1)),
      ...boards(-15.6, 14, 7.8, 9, 13, (tone, x, y, z) => ramp(z > 11.8 ? "#c8663a" : Math.floor(x + y + 60) % 4 < 2 ? "#ecd3a4" : "#3d8fa0")[tone], 1.2),
      ...mirrored((s) => above([[13, s * 5], [DRAWBAR, s * 0.9], [DRAWBAR, s * -0.2], [13, s * 3.6]], 7, 8.4, flat("#7a4a26"))),
    ],
  },
  snow: {
    name: "Cargo sled",
    bed: { x0: -15, x1: 12, y: 6.8, z: 6.4 },
    solids: () => [
      ...mirrored((s) => box(-18, 13, s * 7 - 1, s * 7 + 1, 0, 1.6, flat("#e2443f"), { group: `runner${s}` })),
      ...mirrored((s) => side([[12, 0], [13.4, 0], [18.6, 5], [17.6, 6.4], [12, 1.8]], s * 7 - 1, s * 7 + 1, flat("#e2443f"), { group: `runner${s}` })),
      ...[-13, -3, 7].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 7 - 0.7, s * 7 + 0.7, 1.4, 5, flat("#6e4526")))),
      box(-17, 14, -8.2, 8.2, 4.8, 6.4, striped("#b8855a", 0, 4, 1)),
      ...boards(-17, 14, 8.2, 6.4, 10.4, (tone, x, y, z) => ramp(z > 9 ? "#e0b88a" : Math.floor(x + y + 60) % 7 < 2 ? "#6e4526" : "#a87146")[tone], 1.1),
      drawbar("#5b6478", 4.4),
    ],
  },
  neon: {
    name: "Light flatbed",
    bed: { x0: -16, x1: 13, y: 7.4, z: 7.6 },
    solids: () => [
      ...[-10, -2].flatMap((x) => mirrored((s) => wheel(x, s * 7.6, 3.8, 2.6, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#ff5fa2", rimSize: 0.4 }))),
      box(-18, 15, -8.8, 8.8, 5.4, 7.6, (tone, x, y, z, n) => (n[2] > 0.7 ? (Math.abs(y) > 7.8 || x > 14 || x < -17 ? "#6ff0dc" : Math.floor(x + 60) % 5 === 0 ? "#2c2749" : ramp("#453c7a")[tone]) : z > 6.2 && z < 7.4 ? "#6ff0dc" : ramp("#2c2749")[tone])),
      ...[-17, 13].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 8 - 0.7, s * 8 + 0.7, 7.6, 13, (tone, px, y, z) => (z > 11.6 ? "#ff5fa2" : ramp("#544b86")[tone])))),
      drawbar("#544b86"),
    ],
  },
  rust: {
    name: "Steel tub",
    bed: { x0: -14, x1: 12, y: 6.2, z: 9 },
    solids: () => {
      const steel = rusty("#737983", "#a8501e", 11);
      const wall = (tone, x, y, z) => (z > 14.2 ? ramp("#8b919b")[tone] : Math.floor(x + 60) % 6 === 0 && z > 10 && z < 11.4 ? "#d9a13a" : steel(tone, x, y, z));
      return [
        ...[-8, 4].flatMap((x) => mirrored((s) => wheel(x, s * 7.4, 4.6, 2.6, { tyre: "#3a3f47", rim: "#a8501e", spokes: 4 }))),
        front([[-6, 5], [6, 5], [7.4, 9], [-7.4, 9]], -15, 13, steel),
        ...mirrored((s) => front([[s * 6, 8.4], [s * 7.2, 8.4], [s * 9.4, 15.4], [s * 8, 15.4]], -16, 14, wall)),
        front([[-6.4, 8.4], [6.4, 8.4], [9, 15.4], [-9, 15.4]], -16.4, -15, wall),
        front([[-6.4, 8.4], [6.4, 8.4], [9, 15.4], [-9, 15.4]], 13, 14.4, wall),
        drawbar("#3a3f47"),
      ];
    },
  },
  harbor: {
    name: "Dock trailer",
    bed: { x0: -16, x1: 13, y: 7.4, z: 7.4 },
    solids: () => [
      ...[-11, 8].flatMap((x) => mirrored((s) => wheel(x, s * 7.2, 3.6, 3, { spokes: 0, rim: "#d5dde0" }))),
      box(-18, 15, -8.8, 8.8, 5, 7.4, (tone, x, y, z, n) => (n[2] > 0.7 ? (Math.floor(x + 60) % 4 === 0 ? "#8a8f98" : ramp("#a9b2b8")[tone === 4 ? 3 : tone]) : hazard("#2f2e3a", "#f2b92a", Math.abs(n[0]) > 0.5 ? 1 : 0)(tone, x, y, z))),
      ...[-18, 13.6].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 8 - 0.8, s * 8 + 0.8, 7.4, 13.4, flat("#f2b92a")))),
      drawbar("#3d4650"),
    ],
  },
  orbit: {
    name: "Cargo bogie",
    bed: { x0: -15, x1: 12, y: 6.8, z: 8.4 },
    solids: () => [
      ...[-10, 6].flatMap((x) => mirrored((s) => wheel(x, s * 8, 4.8, 3.4, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }))),
      box(-17, 14, -6.4, 6.4, 6, 8.4, (tone, x, y, z, n) => (n[2] > 0.7 ? ramp(Math.floor(x + 60) % 6 === 0 ? "#8a8e9c" : "#c3c8d4")[tone === 4 ? 3 : tone] : ramp("#d9a13a")[tone])),
      ...boards(-17, 14, 8, 8.4, 12, (tone, x, y, z) => ramp(z < 10 ? "#f08a3c" : Math.floor(x + y + 60) % 8 === 0 ? "#8a8e9c" : "#e8ebf2")[tone], 1.2),
      drawbar("#5d6170"),
    ],
  },
  cave: {
    name: "Ore wagon",
    bed: { x0: -14, x1: 12, y: 6.4, z: 8.6 },
    solids: () => {
      const wood = (tone, x, y, z) => ramp(z > 13.2 ? "#c98a3a" : Math.floor(z) % 3 === 0 ? "#5f4330" : "#8a6242")[tone === 4 ? 3 : tone];
      return [
        ...[-9, 6].flatMap((x) => mirrored((s) => wheel(x, s * 7.6, 4.4, 3, { tyre: "#6b6276", rim: "#2a2430", spokes: 4, rimSize: 0.7, lugs: 8 }))),
        box(-16, 14, -6.6, 6.6, 6, 8.6, flat("#5f4330")),
        ...boards(-16, 14, 8, 8.6, 14.2, wood),
        // iron bands, and a crystal at each corner so nobody runs into it in the dark
        ...[-10, 7].flatMap((x) => mirrored((s) => box(x, x + 1.6, s * 8.2 - 0.4, s * 8.2 + 0.4, 6.4, 14.4, flat("#443b50")))),
        ...[-15.4, 13.4].flatMap((x) => mirrored((s) => beam([x, s * 7.4, 14], [x, s * 7.4, 18.4], 1.4, 0.4, (tone, px, y, z) => (z > 16.4 ? "#c8fff4" : "#5fe0d0")))),
        drawbar("#443b50"),
      ];
    },
  },
  rift: {
    name: "Petal tray",
    bed: { x0: -14, x1: 11, y: 6.4, z: 6.4 },
    solids: () => [
      // one leaf, its edges turned up; it floats behind on a thread of light
      above([[-17, 0], [-13, 7.6], [2, 8.6], [12, 6], [16, 0], [12, -6], [2, -8.6], [-13, -7.6]], 4.4, 6.4, (tone, x, y, z, n) => (n[2] > 0.7 ? (Math.abs(y) < 0.7 || Math.abs(Math.abs(y) - (x + 18) * 0.24) < 0.6 ? "#8af5ea" : ramp("#27a89e")[tone === 4 ? 3 : tone]) : ramp("#167a7c")[tone])),
      ...mirrored((s) => beam([-14, s * 7.4, 7], [3, s * 8.6, 7.6], 1.5, 1.5, (tone, x, y, z, n) => (n[2] > 0.6 ? "#8af5ea" : ramp("#3fd6c8")[tone]))),
      ...mirrored((s) => beam([2.4, s * 8.6, 7.6], [13.4, s * 5, 7.4], 1.5, 1, (tone, x, y, z, n) => (n[2] > 0.6 ? "#8af5ea" : ramp("#3fd6c8")[tone]))),
      beam([-14, -7.4, 7], [-17.4, 0, 9], 1.5, 1, flat("#ff7ac0")),
      beam([-14, 7.4, 7], [-17.4, 0, 9], 1.5, 1, flat("#ff7ac0")),
      ...[-9, 7].map((x) => ball(x, 0, 2.2, 2.6, 4, 1.4, (tone, px, y, z, n, frame) => ["#c8fff4", "#8affea", "#ffcf4d"][(Math.floor(px + 40) + frame) % 3])),
      drawbar("#ffcf4d", 5.6),
    ],
  },
};

const MODELS = { bike: BIKES, hauler: HAULERS, trailer: TRAILERS };
const modelOf = (kind, biome) => MODELS[kind][biome] ?? MODELS[kind].meadow;

// The look of a vehicle in an environment, for signs, the panel and the map.
export function vehicleSkin(biome, kind = "bike") {
  const model = modelOf(kind === "hauler" ? "hauler" : "bike", biome);
  return { kind, biome: BIOMES[biome] ? biome : "meadow", name: model.name, trailer: kind === "hauler" ? modelOf("trailer", biome).name : null, puff: model.puff };
}

/** What a ride is called in a place. */
export function rideSkin(kind, biome = "meadow") {
  if (!RIDE_ART[kind]) return { name: vehicleSkin(biome, kind).name };
  const { name, puff } = rideModel(kind, `${biome}:0`);
  return { name, puff };
}

// ---------------------------------------------------------------- one picture

// The picture's box and where the ground under the vehicle's middle is in it.
const FRAME = { bike: { w: 56, h: 58, ox: 28, oy: 42 }, hauler: { w: 60, h: 62, ox: 30, oy: 44 }, trailer: { w: 60, h: 60, ox: 30, oy: 40 } };
const angleOf = (heading) => (heading * TAU) / 8;
const { castOf, frameOf, leanOf } = pictureBook(modelOf, FRAME);
const rides = pictureBook(rideModel, {}, 700);

// A piece as it stands on the bike's rack or in the trailer: painted by build-blueprint's paintPiece, shrunk to `max`,
// then cut to what was painted, so it stands on its bottom edge whatever margin the painter leaves.
const PIECES = new WeakMap();
function pieceItem(piece, max, at) {
  let known = PIECES.get(piece);
  if (!known) PIECES.set(piece, (known = new Map()));
  let cells = known.get(max);
  if (!cells) {
    const room = max + 8;
    const sheet = gridSurface(room, room);
    (piece.picture ? paintPiece : paintCrate)(sheet, piece, 4, 4, { max });
    let [x0, y0, x1, y1] = [room, room, -1, -1];
    for (let y = 0; y < room; y += 1)
      for (let x = 0; x < room; x += 1)
        if (sheet.get(x, y)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    cells = x1 < 0 ? { w: 0, h: 0, get: () => null } : { w: x1 - x0 + 1, h: y1 - y0 + 1, get: (x, y) => sheet.get(x + x0, y + y0) };
    known.set(max, cells);
  }
  return { cells, ax: cells.w >> 1, ay: cells.h - 1, ...at };
}

// A piece without a picture of its own travels as a crate.
function paintCrate(s, piece, x, y, { max = 14 } = {}) {
  const size = Math.max(6, Math.min(max, 14));
  const seed = [...String(piece?.taskId ?? "")].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const tones = ramp(["#b87f45", "#5f8fb8", "#c8663a", "#6aa05a", "#8b72b8"][seed % 5]);
  s.rect(x, y, size, size, OUTLINE);
  s.rect(x + 1, y + 1, size - 2, size - 2, tones[3]);
  s.rect(x + 1, y + 1, size - 2, 2, tones[4]);
  s.rect(x + size - 3, y + 3, 2, size - 4, tones[2]);
  for (let i = 0; i < size - 4; i += 1) s.px(x + 2 + i, y + size - 3 - i, tones[1]);
}

// A short name for a piece's picture: two pieces that look different never share it.
const PIECE_KEYS = new WeakMap();
function pieceKey(piece) {
  if (!piece || typeof piece !== "object") return String(piece);
  let key = PIECE_KEYS.get(piece);
  if (!key) {
    let sum = 2166136261;
    for (const cell of piece.picture?.data ?? []) sum = Math.imul(sum ^ cell, 16777619);
    key = `${piece.taskId}/${piece.picture?.w ?? 0}x${piece.picture?.h ?? 0}/${(sum >>> 0).toString(36)}`;
    PIECE_KEYS.set(piece, key);
  }
  return key;
}

// Where the pieces stand in the trailer: two rows, two high, the far row a little ahead so that it shows.
const LOAD_SLOTS = Array.from({ length: TRAILER_CAPACITY }, (_, i) => {
  const low = i < TRAILER_CAPACITY / 2;
  const far = i % 2 === 0;
  const ahead = i % 4 < 2;
  return { along: (ahead ? 0.73 : 0.27) + (far ? 0.06 : -0.05), row: far ? -1 : 1, up: low ? 0 : 9 };
});

// ---------------------------------------------------------------- driving

// px, seconds, radians. accel: how it pulls away (less and less towards its top speed); coast: how it slows when you let
// go; brake: when you hold the other way. turn: how fast it comes around; grip: how fast it stops sliding sideways (low =
// drift). The rides' own: ambles (keeps walking for a while when you let go: { speed, for }), lurch (its speed comes and goes
// with its steps), hops ({ long, high }: it only moves in arcs through the air), beats (its wings, per second: { slow, fast }).
export const DRIVE = {
  bike: { top: 230, boost: 300, loaded: 0.86, accel: 380, coast: 430, brake: 760, turn: 8, grip: 7.5, hitch: 0 },
  hauler: { top: 140, boost: 170, loaded: 0.72, accel: 210, coast: 250, brake: 460, turn: 4.4, grip: 14, hitch: 17 },
  // on the ground
  pickup: { top: 185, boost: 235, accel: 230, coast: 210, brake: 520, turn: 4.6, grip: 8 },
  horse: { top: 150, boost: 275, accel: 330, coast: 260, brake: 620, turn: 6.6, grip: 15 },
  buggy: { top: 245, boost: 320, accel: 430, coast: 230, brake: 620, turn: 8.4, grip: 2.5 },
  camel: { top: 88, boost: 128, accel: 120, coast: 70, brake: 260, turn: 3.4, grip: 14, lurch: 0.2, ambles: { speed: 42, for: 2 } },
  snowmobile: { top: 240, boost: 315, accel: 350, coast: 170, brake: 480, turn: 6.6, grip: 3.4 },
  dogsled: { top: 160, boost: 210, accel: 160, coast: 95, brake: 340, turn: 4.4, grip: 4.4 },
  steamcar: { top: 150, boost: 220, accel: 115, coast: 110, brake: 380, turn: 4.6, grip: 10 },
  walker: { top: 86, boost: 118, accel: 420, coast: 520, brake: 900, turn: 3.2, grip: 40, lurch: 0.7 },
  trike: { top: 128, boost: 172, accel: 230, coast: 190, brake: 520, turn: 6.4, grip: 16 },
  rover: { top: 168, boost: 215, accel: 170, coast: 120, brake: 300, turn: 4.8, grip: 4 },
  crawler: { top: 108, boost: 138, accel: 260, coast: 320, brake: 620, turn: 3.8, grip: 30 },
  beetle: { top: 138, boost: 185, accel: 320, coast: 340, brake: 680, turn: 6, grip: 20 },
  loop: { top: 250, boost: 330, accel: 290, coast: 96, brake: 420, turn: 5, grip: 4.6 },
  // in the air
  hovercar: { top: 255, boost: 345, accel: 270, coast: 85, brake: 360, turn: 4.8, grip: 2 },
  hoverboard: { top: 195, boost: 255, accel: 430, coast: 130, brake: 560, turn: 10.5, grip: 4.6 },
  hopper: { top: 175, boost: 240, accel: 900, coast: 900, brake: 900, turn: 7, grip: 9, hops: { long: 0.86, high: 30 } },
  ray: { top: 205, boost: 280, accel: 200, coast: 64, brake: 300, turn: 4, grip: 2.4, beats: { slow: 0.55, fast: 1.5 } },
  // on the water
  jetski: { top: 235, boost: 305, accel: 360, coast: 120, brake: 420, turn: 7.4, grip: 2.8 },
  boat: { top: 205, boost: 270, accel: 150, coast: 74, brake: 260, turn: 3.4, grip: 1.9 },
};
const TRAILER_LENGTH = DRAWBAR; // from the hitch to the trailer's middle
const FOLD = (100 * Math.PI) / 180; // a trailer folds this far against its hauler, no more
const STEP = 3; // px per movement step: far less than a wall is thick
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const nearest = (angle, count) => ((Math.round((angle / TAU) * count) % count) + count) % count;
const headingOf = (angle) => nearest(angle, 8);
const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
const DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

// The hitch and the trailer are placed as the pictures show them: a length that points north or south looks shorter.
const behind = (x, y, view, length) => ({ x: x - Math.cos(view) * length, y: y - Math.sin(view) * length * GROUND });
const hitchAt = (v) => behind(v.x, v.y, viewOf(v.angle), DRIVE.hauler.hitch);

// kind: "bike", "hauler" (which brings its trailer) or one of RIDES. dir: a heading 0–7, or "right", "down", "left", "up".
export function createVehicle(kind, { x = 0, y = 0, dir = 0 } = {}) {
  const angle = wrap(typeof dir === "string" ? DIR_ANGLE[dir] ?? 0 : angleOf(finite(dir)));
  const vehicle = { kind: DRIVE[kind] ? kind : "bike", x: finite(x), y: finite(y), vx: 0, vy: 0, angle, heading: headingOf(angle), view: nearest(angle, VIEWS), speed: 0, wheel: 0 };
  if (vehicle.kind === "hauler") {
    const hook = hitchAt(vehicle);
    vehicle.trailer = { ...behind(hook.x, hook.y, viewOf(angle), TRAILER_LENGTH), angle, heading: headingOf(angle), view: nearest(angle, VIEWS), wheel: 0 };
  }
  return vehicle;
}

// The trailer hangs on the hitch at a fixed distance and turns by being pulled; it passes over whatever is in the way.
function pullTrailer(v, before) {
  const hook = hitchAt(v);
  const [dx, dy] = [hook.x - before.x, (hook.y - before.y) / GROUND];
  let view = Math.hypot(dx, dy) < 1e-6 ? viewOf(before.angle) : Math.atan2(dy, dx);
  const own = viewOf(v.angle);
  const fold = wrap(view - own);
  if (Math.abs(fold) > FOLD) view = own + Math.sign(fold) * FOLD;
  const at = behind(hook.x, hook.y, view, TRAILER_LENGTH);
  const angle = unviewOf(view);
  return { ...at, angle, heading: steady(angle, before.heading), view: steady(angle, viewNow(before), VIEWS), wheel: before.wheel + Math.hypot(at.x - before.x, at.y - before.y) };
}

// The drawn heading changes only when the angle is clearly past the border, so it never flickers between two pictures.
const steady = (angle, now, count = 8) => (Math.abs(wrap(angle - (now * TAU) / count)) < (TAU / count / 2) * 1.16 ? now : nearest(angle, count));
// Turns a vehicle to an angle, with its pictures (traffic follows its lane, nobody steers it).
export const turnTo = (v, angle) => Object.assign(v, { heading: steady(angle, v.heading), view: steady(angle, viewNow(v), VIEWS), angle });
// The view goes with the heading, also when only the heading was set (a saved or parked vehicle).
export function viewNow({ heading = 0, view }) {
  const off = Math.abs((view ?? 99) - heading * 2);
  return off <= 1 || off === VIEWS - 1 ? view : heading * 2;
}

// ---------------------------------------------------------------- legs, wings and what stays behind

/** Moves a vehicle's legs by the ground it covered: gait, leg (0 to 1, the place in one cycle) and steps (feet that came down). */
export function moveLegs(v, gone, speed) {
  const gaits = GAITS[v.legs ?? v.kind]; // legs: whose, when the kind's name isn't the animal's (a cart's horse)
  if (!gaits) return v;
  v.steps ??= 0;
  if (speed < 3 || gone <= 0) {
    if (speed < 3) v.gait = null;
    return v;
  }
  let name = null;
  // a little faster to change up than to change down, or it would stumble between two
  for (const [id, gait] of Object.entries(gaits)) if (speed >= gait.from * (id === v.gait ? 0.88 : 1)) name = id;
  const { stride, lands } = gaits[name];
  const from = finite(v.leg);
  const to = from + gone / stride;
  for (const at of lands) {
    const feet = Math.floor(to - at) - Math.floor(from - at);
    if (feet > 0) {
      v.steps += feet;
      v.landed = v.age ?? 0;
    }
  }
  return Object.assign(v, { gait: name, leg: to - Math.floor(to) });
}

// What stays on the ground or the water behind it. every: px between two marks · life: s · wide: half the track · always: also
// when it doesn't slide · slides: how fast sideways (px/s) before it shows.
const TRAILS = {
  bike: { look: "skid", every: 5, life: 2.6, wide: 0, slides: 70, back: 8 },
  pickup: { look: "skid", every: 6, life: 2.6, wide: 7, slides: 60, back: 12 },
  buggy: { look: "skid", every: 5, life: 4, wide: 8.6, slides: 46, back: 10 },
  steamcar: { look: "skid", every: 6, life: 2.4, wide: 7, slides: 60, back: 10 },
  snowmobile: { look: "track", every: 6, life: 5, wide: 7, slides: 60, back: 4, always: true },
  dogsled: { look: "track", every: 6, life: 5, wide: 4.6, slides: 40, back: 20, always: true },
  rover: { look: "track", every: 6, life: 5, wide: 9, slides: 50, back: 10, always: true },
  crawler: { look: "track", every: 6, life: 3, wide: 8, slides: 60, back: 8, always: true },
  hovercar: { look: "light", every: 6, life: 0.42, wide: 3, back: 20, always: true, colors: ["#6ff0dc", "#ff5fa2"] },
  hoverboard: { look: "light", every: 5, life: 0.5, wide: 0, back: 11, always: true, colors: ["#6ff0dc", "#ff5fa2"] },
  loop: { look: "light", every: 5, life: 1.2, wide: 7, back: 0, always: true, colors: ["#ffcf4d", "#ff7ac0"] },
  jetski: { look: "wake", every: 6, life: 1.7, wide: 3.4, back: 10, always: true },
  boat: { look: "wake", every: 6, life: 2.4, wide: 5.6, back: 12, always: true },
};
function leaveTrail(v, before, gone) {
  const trail = TRAILS[v.kind];
  if (!trail) return;
  const old = before.trail ?? [];
  const slide = Math.abs(v.vx * Math.sin(v.angle) - v.vy * Math.cos(v.angle));
  const strength = v.speed < 24 ? 0 : trail.slides && slide > trail.slides ? 2 : trail.always ? 1 : 0;
  const since = finite(before.sinceMark) + gone;
  const kept = old.length && old[0].born < v.age - trail.life ? old.filter((mark) => mark.born >= v.age - trail.life) : old;
  if (since < trail.every || (!strength && !kept.at(-1)?.strength)) {
    v.trail = kept;
    v.sinceMark = Math.min(since, trail.every);
    return;
  }
  const at = behind(v.x, v.y, viewOf(v.angle), v.z > 0 ? 0 : trail.back);
  v.trail = [...kept, { x: at.x, y: at.y, view: viewOf(v.angle), born: v.age, strength }];
  v.sinceMark = 0;
}

// One moment of driving. input: { dx, dy, boost }, dx and dy from the arrow keys (any length). blocked(x, y, radius) says
// where it can't be. load: how many pieces it carries. Returns a new vehicle; the old one stays as it was.
export function stepVehicle(vehicle, input = {}, dt = 0, blocked = () => false, { load: pieces = input.load ?? 0 } = {}) {
  const v = { ...vehicle, x: finite(vehicle.x), y: finite(vehicle.y), vx: finite(vehicle.vx), vy: finite(vehicle.vy), angle: finite(vehicle.angle, angleOf(vehicle.heading ?? 0)), wheel: finite(vehicle.wheel), age: finite(vehicle.age) };
  const drive = DRIVE[v.kind];
  const radius = VEHICLE_RADIUS[v.kind];
  const time = Math.max(0, Math.min(0.1, finite(dt)));
  const dx = finite(input.dx);
  const dy = finite(input.dy);
  const load = Math.max(0, finite(pieces));
  const pushing = Math.hypot(dx, dy) > 0.01;
  const free = (x, y) => !blocked(x, y, radius);
  // The world may change under a parked vehicle: put it on the nearest free ground.
  if (!free(v.x, v.y)) Object.assign(v, nearestFree(v.x, v.y, free) ?? {});

  v.age += time;
  let speed = Math.hypot(v.vx, v.vy);
  const was = { speed, angle: v.angle };
  const heavy = v.kind === "bike" ? (load ? drive.loaded : 1) : v.kind === "hauler" ? 1 - (1 - drive.loaded) * Math.min(1, load / TRAILER_CAPACITY) : 1;
  const top = (input.boost ? drive.boost : drive.top) * heavy;
  if (drive.hops) {
    hop(v, drive.hops, { pushing, boost: input.boost, time, off: pushing ? Math.abs(wrap(Math.atan2(dy, dx) - v.angle)) : 0 });
    speed = Math.hypot(v.vx, v.vy);
  }
  const flying = drive.hops && v.z > 0;
  if (flying) {
    // in the air it only turns a little; and when a wall has stopped it, the jets push it on
    if (pushing) {
      const off = wrap(Math.atan2(dy, dx) - v.angle);
      const rate = drive.turn * (speed < 70 ? 1 : 0.34) * time;
      v.angle = wrap(v.angle + Math.max(-rate, Math.min(rate, off)));
      if (speed < 70) speed = Math.min(70, speed + drive.accel * 0.4 * time);
    }
  } else if (pushing) {
    const want = Math.atan2(dy, dx);
    const off = wrap(want - v.angle);
    // it comes around quickly, quicker when slow; when it stands still it turns on the spot
    const rate = drive.turn * (1.7 - 0.7 * Math.min(1, speed / drive.top)) * time;
    v.angle = wrap(v.angle + Math.max(-rate, Math.min(rate, off)));
    const left = Math.abs(wrap(want - v.angle));
    const goal = top * Math.max(left > 2 ? 0 : 0.3, Math.cos(Math.min(left, Math.PI / 2)));
    speed = speed < goal ? Math.min(goal, speed + drive.accel * (1.2 - 0.85 * Math.min(1, speed / top)) * time) : Math.max(goal, speed - drive.brake * time);
    v.easy = 0;
  } else {
    v.easy = finite(v.easy, 99) + time;
    const least = drive.ambles && v.easy < drive.ambles.for ? Math.min(speed, drive.ambles.speed) : 0;
    speed = Math.max(least, speed - drive.coast * time);
  }
  if (drive.hops && !flying) speed = 0; // on the ground it only stands
  // the motion follows the nose, a moment later: that moment is the drift
  const grip = 1 - Math.exp(-drive.grip * time);
  const moving = Math.hypot(v.vx, v.vy);
  let ux = Math.cos(v.angle);
  let uy = Math.sin(v.angle);
  if (moving > 1) {
    const mx = v.vx / moving + (ux - v.vx / moving) * grip;
    const my = v.vy / moving + (uy - v.vy / moving) * grip;
    const len = Math.hypot(mx, my);
    if (len > 1e-3) [ux, uy] = [mx / len, my / len];
  }
  v.vx = ux * speed;
  v.vy = uy * speed;

  const from = { x: v.x, y: v.y };
  // what walks doesn't glide: it's quickest as a foot pushes off
  const pace = drive.lurch && GAITS[v.kind] ? 1 + drive.lurch * Math.cos((finite(v.leg) - 0.2) * 2 * TAU) : 1;
  const far = speed * pace * time;
  const steps = Math.max(1, Math.ceil(far / STEP));
  for (let i = 0; i < steps; i += 1) {
    const mx = (v.vx * pace * time) / steps;
    const my = (v.vy * pace * time) / steps;
    if (free(v.x + mx, v.y + my)) {
      v.x += mx;
      v.y += my;
      continue;
    }
    // along the wall
    const canX = Math.abs(mx) > 1e-6 && free(v.x + mx, v.y);
    const canY = Math.abs(my) > 1e-6 && free(v.x, v.y + my);
    if (canX && (!canY || Math.abs(mx) >= Math.abs(my))) {
      v.x += mx;
      if (!pushing || Math.abs(mx) > Math.abs(my) * 0.3) v.vy *= 0.5;
      continue;
    }
    if (canY) {
      v.y += my;
      if (!pushing || Math.abs(my) > Math.abs(mx) * 0.3) v.vx *= 0.5;
      continue;
    }
    // head on: around a corner when there is a way past it close by, else stop
    const around = pushing ? pastCorner(v, mx, my, radius, free) : null;
    if (!around) {
      v.vx = 0;
      v.vy = 0;
      break;
    }
    v.x = around.x;
    v.y = around.y;
  }
  const gone = Math.hypot(v.x - from.x, v.y - from.y);
  if (time > 0 && gone < far * 0.5) {
    // held back by a wall: the speed is what it really does
    const real = gone / time;
    const now = Math.hypot(v.vx, v.vy);
    if (now > real && now > 1e-6) {
      v.vx *= Math.max(real, Math.min(now, 24)) / now;
      v.vy *= Math.max(real, Math.min(now, 24)) / now;
    }
  }
  v.speed = Math.hypot(v.vx, v.vy);
  if (v.speed < 1) Object.assign(v, { vx: 0, vy: 0, speed: 0 });
  v.wheel += gone;
  if (time > 0) {
    // how it leans, how it pulls, how its wings go: what the pictures need to know
    const soon = Math.min(1, time * 7);
    const bend = wrap(v.angle - was.angle) / time / drive.turn;
    v.turn = finite(v.turn) + (Math.max(-1, Math.min(1, bend * 1.5)) * Math.min(1, v.speed / (drive.top * 0.45)) - finite(v.turn)) * soon;
    v.push = finite(v.push) + (Math.max(-1, Math.min(1, (v.speed - was.speed) / time / drive.accel)) - finite(v.push)) * soon;
    if (drive.beats) v.beat = (finite(v.beat) + time * (drive.beats.slow + (drive.beats.fast - drive.beats.slow) * Math.min(1, v.speed / drive.boost))) % 1;
    moveLegs(v, gone, v.speed);
    leaveTrail(v, vehicle, gone);
  }
  v.heading = steady(v.angle, vehicle.heading ?? headingOf(v.angle));
  v.view = steady(v.angle, viewNow(vehicle), VIEWS);
  if (v.trailer) v.trailer = pullTrailer(v, vehicle.trailer);
  return v;
}

// The jet hopper: it crouches, jumps, and comes down again. v.z is how high it is, in px.
function hop(v, { long, high }, { pushing, boost, time, off }) {
  v.beat = (finite(v.beat) + time) % 1;
  v.steps ??= 0;
  if (v.hop) {
    const at = v.hop.at + time / v.hop.long;
    v.rises = at < 0.52;
    v.hop = at < 1 ? { ...v.hop, at } : null;
    v.z = v.hop ? 4 * v.hop.high * at * (1 - at) : 0;
    if (!v.hop) Object.assign(v, { landed: v.age, steps: v.steps + 1, crouch: 0.09 });
    return;
  }
  v.z = 0;
  if (v.crouch > 0) {
    v.crouch -= time;
    if (v.crouch > 0) return;
    v.crouch = 0;
    if (!pushing) return;
  } else if (pushing) {
    v.crouch = 0.07;
    return;
  }
  if (!pushing || off > 0.6) return; // it turns round first
  v.hop = { at: 0.02, long: boost ? long * 1.3 : long, high: boost ? high * 1.6 : high };
  Object.assign(v, { z: 0.08 * v.hop.high, rises: true });
  const speed = boost ? DRIVE.hopper.boost : DRIVE.hopper.top;
  Object.assign(v, { vx: Math.cos(v.angle) * speed, vy: Math.sin(v.angle) * speed });
}

// A small step sideways when that opens the way: corners never hold you.
function pastCorner(v, mx, my, radius, free) {
  const len = Math.hypot(mx, my);
  if (len < 1e-6) return null;
  const [ux, uy] = [mx / len, my / len];
  for (let d = 2; d <= radius + 5; d += 2)
    for (const s of [1, -1]) {
      const [sx, sy] = [-uy * s, ux * s];
      if (!free(v.x + sx * d + ux * 2, v.y + sy * d + uy * 2)) continue;
      const slide = Math.min(len, d);
      if (free(v.x + sx * slide, v.y + sy * slide)) return { x: v.x + sx * slide, y: v.y + sy * slide };
    }
  return null;
}

function nearestFree(x, y, free, reach = 160) {
  for (let r = 4; r <= reach; r += 4)
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU;
      const at = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (free(at.x, at.y)) return at;
    }
  return null;
}

// ---------------------------------------------------------------- places on a vehicle (world px)

// Where the rider sits: { x, y } on the ground under them, top: the row above their head (name tags, bubbles).
export function seat(vehicle, biome = "meadow") {
  const ride = RIDE_ART[vehicle.kind];
  const model = ride ? rideModel(vehicle.kind, lookOf(vehicle, biome)) : modelOf(vehicle.kind, biome);
  const at = behind(vehicle.x, vehicle.y, viewOf(vehicle.angle), -model.seat.x);
  const high = ride ? (model.flies ?? 0) + finite(vehicle.z) : 0;
  return { ...at, top: at.y - model.seat.z * UP - high - (model.pose === "stand" ? PERSON.h : RIDE_SEAT.y) };
}
export const hitch = (vehicle) => (vehicle.kind === "hauler" ? hitchAt(vehicle) : null);
export const trailerCentre = (vehicle) => (vehicle.trailer ? { x: vehicle.trailer.x, y: vehicle.trailer.y } : null);

// Where to stand after getting off: beside it, wherever there is room, or null when there's none within reach (a boat out at
// sea). blocked(x, y) is the walker's own test. reach: px from its middle; from a boat one can step further, onto a jetty.
export function getOffSpot(vehicle, blocked = () => false, { reach = RIDES[vehicle.kind]?.on === "water" ? 40 : 34 } = {}) {
  const r = VEHICLE_RADIUS[vehicle.kind] + 7;
  for (let far = r; far <= Math.max(r, reach); far += far < r + 6 ? 6 : 5)
    for (const turn of [0.5, -0.5, 0.35, -0.35, 0.65, -0.65, 0.2, -0.2, 0.8, -0.8, 0, 1]) {
      const a = vehicle.angle + turn * Math.PI;
      const at = { x: Math.round(vehicle.x + Math.cos(a) * far), y: Math.round(vehicle.y + Math.sin(a) * far) };
      if (!blocked(at.x, at.y)) return at;
    }
  return null;
}

// ---------------------------------------------------------------- drawables

const FOOT = { bike: { x: 13, y: 3 }, hauler: { x: 17, y: 9 }, trailer: { x: 15, y: 9 } };
// How far in front of its middle its feet stand on the picture, for sorting. Other kinds (traffic-art.js) bring their own size.
export const footOf = (kind, angle, foot = FOOT[kind] ?? RIDE_ART[kind]?.foot ?? FOOT.hauler) => (Math.abs(Math.sin(angle)) * foot.x + Math.abs(Math.cos(angle)) * foot.y) * GROUND;

// Where there's never any sun the lamps burn all day; elsewhere, once the hour is known, only when it's dark.
export const alwaysLit = (biome, time) => Boolean(BIOMES[biome]?.night) && (!time || biome === "cave");

const lookOf = (vehicle, biome) => `${BIOMES[biome] ? biome : "meadow"}:${vehicle.paint ?? 0}`;
// What a model's tilt goes by, in steps, so that one bend doesn't need a hundred pictures.
const leaning = (v) => ({ turn: Math.round(finite(v.turn) * 3) / 3, push: Math.round(finite(v.push)), fast: Math.round(Math.min(1, finite(v.speed) / (DRIVE[v.kind]?.top ?? 200)) * 2) / 2 });
const bikeLean = (v) => leanOf({ roll: (Math.round(finite(v.turn) * 3) / 3) * 0.2 });

// The shadow of what doesn't touch the ground, and the light under it at night.
function groundShadow(kind, { x, y }, view, foot, glowing = null) {
  const [w, h] = [2 * Math.ceil(Math.max(foot.x, foot.y)) + 14, 2 * Math.ceil(Math.max(foot.x, foot.y) * GROUND) + 14];
  const angle = seenAngle(view);
  return {
    key: `shadow:${kind}:${view}:${glowing ?? "-"}`,
    x: Math.round(x) - (w >> 1),
    y: Math.round(y) - (h >> 1),
    w,
    h,
    sortY: y - 2,
    layer: 0,
    paint: (s) => {
      for (let py = 1; py < h - 1; py += 1) for (let px = 1; px < w - 1; px += 1) {
        const [gx, gy] = [px + 0.5 - w / 2, (py + 0.5 - h / 2) / GROUND];
        const far = Math.hypot((gx * Math.cos(angle) + gy * Math.sin(angle)) / foot.x, (-gx * Math.sin(angle) + gy * Math.cos(angle)) / foot.y);
        if (far < 0.92) s.px(px, py, glowing ? withAlpha(glowing, far < 0.6 ? 0.5 : 0.34) : withAlpha(OUTLINE, 0.3));
        else if (far < 1.12 && glowing) s.px(px, py, withAlpha(glowing, 0.16));
        else if (far < 1.06 && (px + py) % 2) s.px(px, py, withAlpha(OUTLINE, 0.2));
      }
    },
  };
}

// ---- in the dark

// Its lamps are on: from dusk to dawn, each a little earlier or later than the others.
export const lampsOn = (time, id = 0) => Boolean(time) && time.dark > 0.06 + 0.22 * noise(Math.floor(finite(id)), 5, 23);
const BEAM = { neon: "#d8f2ff", orbit: "#e4f4ff", cave: "#ffdca0", rift: "#e6dcff" }; // the colour of its light on the road
const beamOf = (biome) => BEAM[biome] ?? "#ffedb8";
const darkOnly = (d) => ({ ...d, key: "dark-only", paint: () => {}, glow: { key: d.key, paint: d.paint } }); // there's nothing of it by day

// What of a vehicle's body shines, in the body's own box, and the light it throws on the ground: two pools at most.
// parked: nobody is on it; then it only shows where it stands.
function shining(body, v, { kind, look, biome, model, view, angle, picture, blink, tilt, lift, items, rider, nose, parked }) {
  const brakes = !parked && Boolean(v.brakes);
  body.glow = {
    key: `${kind}:${look}:${view}:${model.blinks || model.cycle ? blink : ""}:${tilt}:${lift}:${brakes ? 1 : 0}${rider ? JSON.stringify(rider) : ""}`,
    paint: (s) => composeGlow(s, picture(), items(), { place: biome, model, lift, brakes }),
  };
  const at = (x, r, color, power) => ({ x: Math.round(v.x + x * Math.cos(angle)), y: Math.round(v.y + x * Math.sin(angle) * GROUND), r, color, power });
  if (parked) return void (body.light = [at(0, 20, beamOf(biome), 0.3)]);
  const pools = [];
  // driving away from us, the road right in front of it is hidden behind its own roof: the pool lies further on
  const away = Math.max(0, -Math.sin(angle));
  if (model.lamp !== false) pools.push(at(nose + 20 + away * 26, (nose > 24 ? 36 : nose > 15 ? 32 : 26) - Math.round(away * 4), beamOf(biome), 0.85));
  else if (model.lantern) pools.push(at(model.lantern.x, 34, "#ffc878", 0.75));
  else if (model.halo ?? model.under) pools.push(at(0, Math.round(nose * 1.6) + (model.halo ? 8 : 0), model.halo ?? model.under, 0.55));
  if (model.cosy) pools.push(at(0, Math.round(nose * 1.7), biome === "orbit" ? "#cfeaff" : "#ffd08a", 0.5));
  else if (brakes && model.lamp !== false) pools.push(at(-nose - 5, 14, "#ff5a3a", 0.5));
  if (pools.length) body.light = pools;
}
// A lamp in the water under a boat: a streak that never lies still.
function glintDrawable(v, { x: ax, y: ay = 0, z }, color, wide, t) {
  const angle = seenAngle(viewNow(v));
  const phase = Math.floor(t * 3 + finite(v.id) * 1.3) % 4;
  const [w, h] = [wide + 8, 30];
  const x = v.x + ax * Math.cos(angle) - ay * Math.sin(angle);
  const y = v.y + (ax * Math.sin(angle) + ay * Math.cos(angle)) * GROUND + Math.min(14, z * 0.5);
  return darkOnly({
    key: `glint:${color}:${wide}:${phase}`, x: Math.round(x - w / 2), y: Math.round(y), w, h, sortY: v.y - 40, layer: 0,
    paint: (s) => {
      for (let row = 0; row < h; row += 2) {
        const old = row / h;
        const far = Math.sin(row * 0.9 + phase * 1.57) * (1 + old * 3);
        const long = Math.max(1, wide * (1 - old * 0.6) * (0.55 + 0.45 * noise(row, phase, 7)));
        s.rect(Math.round(w / 2 + far - long / 2), row, Math.round(long), 1, withAlpha(color, 0.75 * (1 - old)));
      }
    },
  });
}

// A ride of RIDES, or one of the traffic's own models: the same picture either way. it: { kind, look, model, book }.
// night: a place whose lamps always burn · time: the moment (world.time), from which it knows whether they do · parked: nobody
// drives it.
export function bodyDrawables(v, it, { t = 0, rider = null, step = 0, night = false, time = null, parked = false, reducedMotion = false } = {}) {
  const { kind, look, model, book } = it;
  const biome = it.biome ?? look.split(":")[0];
  const on = lampsOn(time, v.id);
  const out = [];
  const view = viewNow(v);
  const angle = seenAngle(view);
  const moving = finite(v.speed) > 8;
  const lean = model.tilt || model.cycle ? leaning(v) : null;
  let picture = blinkOf(finite(v.wheel));
  if (model.picture) picture = model.picture(v);
  else if (model.cycle) picture = legPicture(model.gaits ?? kind, v.gait, finite(v.leg));
  const tilt = book.leanOf(model.tilt?.(picture, lean));
  const frame = book.frameOf(kind, look, view, picture, tilt);
  const { box: room, foot } = model;
  // off the ground: always (what flies), for a moment (a hop), or a pixel up and down (waves, bumps)
  const z = finite(v.z) + (model.flies ?? 0);
  const sway = reducedMotion ? 0 : model.flies ? Math.round(Math.sin(t * 2.6 + finite(v.id) * 1.7)) : 0;
  const swell = !reducedMotion && model.floats ? Math.round(0.5 + 0.5 * Math.sin(t * 2 + finite(v.id) * 2.1)) : 0;
  const bump = !reducedMotion && model.bumps && moving ? Math.round(Math.abs(Math.sin(finite(v.wheel) / 26)) * model.bumps * Math.min(1, v.speed / 160)) : 0;
  const bounce = rider && moving && !reducedMotion && !model.flies && !model.cycle && !model.floats && blinkOf(finite(v.wheel)) === 1 ? 1 : 0;
  const riderStep = rider && ((step % 4) + 4) % 4 === 3 ? 3 : 0;
  const own = z <= 0;
  if (night && model.lamp !== false && !parked) out.push(lightDrawable(v, model, angle));
  if (on && model.lamp !== false && !parked) out.push(darkOnly(lightDrawable(v, model, angle, beamOf(biome))));
  if (!own) out.push(groundShadow(model.shadow ?? kind, v, view, foot, night ? model.under : null));
  if (!own && on && model.under) out.push(darkOnly(groundShadow(model.shadow ?? kind, v, view, foot, model.under)));
  if (on && model.floats && !parked) out.push(glintDrawable(v, model.lantern ?? { x: 0, z: 14 }, "#ffd08a", model.cosy ? 44 : 5, reducedMotion ? 0 : t));
  if (!reducedMotion && v.trail?.length) out.push(trailDrawable(v));
  const [x, y] = [Math.round(v.x), Math.round(v.y)];
  const hung = on && model.lantern && model.lantern.hung !== false && !parked ? [lanternItem(model.lantern)] : [];
  const riding = () => (rider ? [riderItem(rider, model.bob ? { ...model, seat: { ...model.seat, z: model.seat.z + model.bob(picture) } } : model, view, { step: riderStep, bounce })] : []);
  const body = {
    key: `body:${kind}:${look}:${view}:${frame}:${tilt}:${bump}:${bounce}:${own ? "" : "-"}${hung.length ? "l" : ""}${rider ? `${riderStep}:${JSON.stringify(rider)}` : ""}`,
    x: x - room.ox,
    y: y - room.oy - Math.round(z) - sway + swell,
    w: room.w,
    h: room.h,
    sortY: v.y + footOf(kind, angle, foot),
    layer: 1,
    paint: (s) => compose(s, book.castOf(kind, look, view, frame, tilt), angle, [...riding(), ...hung], { lift: bump, shadow: own ? { x0: -foot.x, x1: foot.x, y: foot.y } : null }),
  };
  if (on) shining(body, v, { kind, look, biome, model, view, angle, picture: () => book.castOf(kind, look, view, frame, tilt), blink: frame, tilt, lift: bump, items: () => [...riding(), ...hung], rider, nose: foot.x, parked });
  out.push(body);
  if (reducedMotion) return out;
  if (model.puff && (model.puff !== "turf" || v.gait === "gallop") && !(v.z > 0)) out.push(...puffs(v, model, moving, t, Boolean(rider) || model.puff === "smoke"));
  if (model.breath && moving) for (const at of model.breath) out.push(...puffs(v, { puff: "breath", exhaust: at }, true, t + at.y * 0.21, false));
  if (model.stomp && v.landed !== undefined && v.age - v.landed < 0.34 && v.age > 0.4) out.push(dustRing(v, foot));
  return out;
}

// A foot came down hard, or the hopper did: a ring of dust.
function dustRing(v, foot) {
  const at = (v.age - v.landed) / 0.34;
  const reach = Math.max(foot.x, foot.y) + 3 + at * 9;
  return {
    key: null,
    x: Math.round(v.x - reach) - 4,
    y: Math.round(v.y - reach * GROUND) - 8,
    w: Math.ceil(reach * 2) + 8,
    h: Math.ceil(reach * 2 * GROUND) + 14,
    sortY: v.y - 1,
    layer: 0,
    paint: (s) => {
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12 + noise(i, v.steps ?? 0, 3) * 0.06) * TAU;
        const size = at < 0.5 ? 2 : 1;
        s.rect(Math.round(v.x + Math.cos(a) * reach), Math.round(v.y + Math.sin(a) * reach * GROUND - at * 3), size, size, withAlpha(i % 3 ? "#cbbfae" : "#efe6d4", 0.7 * (1 - at)));
      }
    },
  };
}

// The marks behind it: tyres and runners in the ground, light in the air, foam on the water.
function trailDrawable(v) {
  const { look, life, wide, colors } = TRAILS[v.kind];
  const { trail } = v;
  const age = finite(v.age);
  const spread = look === "wake" ? 16 : 0; // px/s that a wake opens
  let [x0, y0, x1, y1] = [v.x, v.y, v.x, v.y];
  for (const m of trail) [x0, y0, x1, y1] = [Math.min(x0, m.x), Math.min(y0, m.y), Math.max(x1, m.x), Math.max(y1, m.y)];
  const room = wide + spread * life + 4;
  return {
    key: null,
    x: Math.round(x0 - room),
    y: Math.round(y0 - room),
    w: Math.ceil(x1 - x0 + room * 2),
    h: Math.ceil(y1 - y0 + room * 2),
    sortY: Math.min(y0, v.y) - 4,
    layer: 0,
    paint: (s) => {
      const place = (m, side) => {
        const off = side * (wide + spread * (age - m.born) * (1 - 0.18 * (age - m.born)));
        return [m.x - Math.sin(m.view) * off, m.y + Math.cos(m.view) * off * GROUND];
      };
      const every = look === "track" ? 2 : 1;
      for (let i = 1; i < trail.length; i += 1) {
        const [a, b] = [trail[i - 1], trail[i]];
        if (!a.strength || !b.strength || Math.hypot(b.x - a.x, b.y - a.y) > 22) continue;
        const old = (age - b.born) / life;
        if (old >= 1) continue;
        const strong = b.strength > 1;
        if (look === "wake") {
          foam(s, a, b, i, old, place, wide);
          continue;
        }
        for (const side of wide ? [-1, 1] : [0]) {
          const [ax, ay] = place(a, side);
          const [bx, by] = place(b, side);
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / every));
          const color = look === "light" ? withAlpha(colors[(i + (side > 0 ? 1 : 0)) % 2 && old > 0.4 ? 1 : 0], 0.8 * (1 - old)) : withAlpha(OUTLINE, (strong ? 0.34 : 0.13) * (1 - old));
          for (let k = 0; k < steps; k += 1) s.rect(Math.round(ax + ((bx - ax) * k) / steps), Math.round(ay + ((by - ay) * k) / steps), look === "track" && !strong ? 1 : 2, 1, color);
        }
      }
    },
  };
}

// One piece of a wake: a crest on either side that breaks up as it runs out, a lighter band inside it, and churned water in
// the middle, thick right behind the stern.
function foam(s, a, b, i, old, place, wide) {
  const seed = Math.round(b.born * 60);
  for (const side of [-1, 1]) {
    const [ax, ay] = place(a, side);
    const [bx, by] = place(b, side);
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
    for (let k = 0; k < steps; k += 1) {
      if (noise(seed, k + side * 9, 4) < old * 0.95 - 0.12) continue;
      const [x, y] = [Math.round(ax + ((bx - ax) * k) / steps), Math.round(ay + ((by - ay) * k) / steps)];
      s.rect(x, y, old < 0.5 ? 3 : 2, 1, withAlpha(old < 0.4 ? "#ffffff" : "#cfe9f2", 0.85 * (1 - old)));
      if (old < 0.55) s.rect(x, y + 1, 2, 1, withAlpha("#9fd6ea", 0.5 * (1 - old)));
    }
    const [mx, my] = place(b, side * 0.55);
    if (old < 0.7 && noise(seed, side + 3, 8) > 0.35) s.rect(Math.round(mx) - 1, Math.round(my), 3, 1, withAlpha("#cfe9f2", 0.5 * (1 - old / 0.7)));
  }
  const count = old < 0.25 ? 6 : old < 0.6 ? 3 : 1;
  for (let k = 0; k < count; k += 1) {
    const [nx, ny] = [noise(i + seed, k, 5) - 0.5, noise(k, seed, 9) - 0.5];
    const long = old < 0.2 ? 3 : old < 0.5 ? 2 : 1;
    s.rect(Math.round(b.x + nx * wide * 2.2), Math.round(b.y + ny * wide * 1.7), long, old < 0.12 ? 2 : 1, withAlpha(k % 3 === 2 ? "#cfe9f2" : "#ffffff", 0.75 * (1 - old * 0.85)));
  }
}

// What to draw for a vehicle. rider: a character or null · load: the trailer's pieces · piece: the one on the bike's rack ·
// step: the rider's step (3 blinks) · night: the lamp lights the road · time: the moment, for its lamps after dark · reducedMotion: no puffs, no bounce.
export function vehicleDrawables(vehicle, { biome = "meadow", t = 0, rider = null, load = [], piece = null, step = 0, night = null, time = null, reducedMotion = false } = {}) {
  const out = [];
  const { kind } = vehicle;
  night ??= alwaysLit(biome, time);
  const parked = Boolean(time) && !rider;
  if (RIDE_ART[kind]) {
    const look = lookOf(vehicle, biome);
    return bodyDrawables(vehicle, { kind, look, model: rideModel(kind, look), book: rides, biome }, { t, rider, step, night, time, parked, reducedMotion });
  }
  const view = viewNow(vehicle);
  const place = MODELS[kind][biome] ? biome : "meadow";
  const model = modelOf(kind, place);
  const moving = vehicle.speed > 8;
  const angle = seenAngle(view);
  const lean = kind === "bike" ? bikeLean(vehicle) : 0;
  const frame = frameOf(kind, place, view, blinkOf(vehicle.wheel), lean);
  const box = FRAME[kind];
  const x = Math.round(vehicle.x) - box.ox;
  const y = Math.round(vehicle.y) - box.oy;
  const hover = model.hover ? (reducedMotion ? 1 : 1 + Math.round(0.5 + 0.5 * Math.sin(t * 3))) : 0;
  const bounce = rider && moving && !reducedMotion && !model.hover && blinkOf(vehicle.wheel) === 1 ? 1 : 0;
  const riderStep = rider && ((step % 4) + 4) % 4 === 3 ? 3 : 0; // the other steps of a rider look the same
  const carried = kind === "bike" ? piece : null;

  const on = lampsOn(time, vehicle.id);
  if (night && !parked) out.push(lightDrawable(vehicle, model, angle));
  if (on && !parked) out.push(darkOnly(lightDrawable(vehicle, model, angle, beamOf(biome))));
  if (!reducedMotion && vehicle.trail?.length && !model.hover) out.push(trailDrawable(vehicle));

  const items = () => {
    const list = [];
    if (rider) list.push(riderItem(rider, model, view, { step: riderStep, bounce }));
    if (carried) list.push(pieceItem(carried, 14, { x: model.rack.x, y: 0, z: model.rack.z, bias: 2 }));
    return list;
  };
  const body = {
    key: `vehicle:${kind}:${place}:${view}:${frame}:${lean}:${hover}:${bounce}:${rider ? `${riderStep}:${JSON.stringify(rider)}` : "-"}:${carried ? pieceKey(carried) : "-"}`,
    x,
    y,
    w: box.w,
    h: box.h,
    sortY: vehicle.y + footOf(kind, angle),
    layer: 1,
    paint: (s) => compose(s, castOf(kind, place, view, frame, lean), angle, items(), { lift: hover, shadow: { x0: -FOOT[kind].x, x1: FOOT[kind].x, y: FOOT[kind].y } }),
  };
  if (on) shining(body, vehicle, { kind: `own-${kind}`, look: place, biome, model, view, angle, picture: () => castOf(kind, place, view, frame, lean), blink: "", tilt: lean, lift: hover, items, rider: rider && { rider, carried: carried && pieceKey(carried) }, nose: FOOT[kind].x, parked });
  out.push(body);

  if (vehicle.trailer) {
    const { trailer } = vehicle;
    const cart = modelOf("trailer", place);
    const pieces = load.filter(Boolean).slice(0, TRAILER_CAPACITY);
    const cartView = viewNow(trailer);
    const turned = frameOf("trailer", place, cartView, blinkOf(trailer.wheel ?? 0));
    const cartAngle = seenAngle(cartView);
    // the pictures turn in steps, the trailer doesn't: hang the drawn bar on the drawn hitch, so they never part
    const hook = behind(Math.round(vehicle.x), Math.round(vehicle.y), angle, DRIVE.hauler.hitch);
    const at = behind(hook.x, hook.y, cartAngle, TRAILER_LENGTH);
    const room = FRAME.trailer;
    out.push({
      key: `trailer:${place}:${cartView}:${turned}:${pieces.map(pieceKey).join(",") || "-"}`,
      x: Math.round(at.x) - room.ox,
      y: Math.round(at.y) - room.oy,
      w: room.w,
      h: room.h,
      sortY: at.y + footOf("trailer", cartAngle),
      layer: 1,
      paint: (s) => {
        const { bed } = cart;
        const items = pieces.map((item, i) => {
          const slot = LOAD_SLOTS[i];
          return pieceItem(item, 13, { x: bed.x0 + (bed.x1 - bed.x0) * slot.along, y: slot.row * bed.y * 0.5, z: bed.z + slot.up, bias: 0.6 });
        });
        compose(s, castOf("trailer", place, cartView, turned), cartAngle, items, { shadow: { x0: -FOOT.trailer.x - 2, x1: FOOT.trailer.x, y: FOOT.trailer.y } });
      },
    });
  }
  if (!reducedMotion) out.push(...puffs(vehicle, model, moving, t, Boolean(rider)));
  return out;
}

// At night the lamp throws a cone on the road, under everything that stands.
export function lightDrawable(vehicle, model, angle, color = "#fff1a8") {
  const size = 128;
  return {
    key: `vehicle-light:${vehicle.kind === "bike" ? "bike" : (model?.foot?.x ?? 18)}:${color}:${viewNow(vehicle)}`,
    x: Math.round(vehicle.x) - size / 2,
    y: Math.round(vehicle.y) - size / 2,
    w: size,
    h: size,
    sortY: vehicle.y - 1,
    layer: 0,
    paint: (s) => {
      const nose = vehicle.kind === "bike" ? 13 : (model?.foot?.x ?? 18);
      const wide = vehicle.kind === "bike" ? 3 : 8;
      for (let py = 0; py < size; py += 1)
        for (let px = 0; px < size; px += 1) {
          const gx = px + 0.5 - size / 2;
          const gy = (py + 0.5 - size / 2) / GROUND;
          const along = gx * Math.cos(angle) + gy * Math.sin(angle) - nose;
          const across = Math.abs(-gx * Math.sin(angle) + gy * Math.cos(angle));
          const far = Math.hypot(along, across);
          const edge = wide + along * 0.34;
          if (along < 0 || far > 42 || across > edge) continue;
          // three soft steps, the borders between them broken up
          const strength = (1 - far / 42) * Math.min(1, (edge - across) / 4 + 0.35) + ((px + py) % 2 ? 0.06 : -0.06);
          const step = strength > 0.6 ? 0.22 : strength > 0.32 ? 0.13 : strength > 0.08 ? 0.06 : 0;
          if (step) s.px(px, py, withAlpha(color, step));
        }
    },
  };
}

const PUFF = {
  smoke: { colors: ["#8d8a98", "#b9b6c2", "#d9d6de"], rise: 10, count: 3 },
  dust: { colors: ["#fff3d2", "#f3dfb0", "#e0c48c"], rise: 8, count: 9, cloud: "#a87c48" },
  ash: { colors: ["#e4e2ea", "#c6c3d0", "#a9a6b6"], rise: 5, count: 6, cloud: "#565266" }, // the moon's dust, and stone dust
  snow: { colors: ["#ffffff", "#e7edf5", "#c9dcee"], rise: 4, count: 5 },
  spark: { colors: ["#6ff0dc", "#ff5fa2", "#fff1a8"], rise: 1, count: 4 },
  ion: { colors: ["#c8f4ff", "#8fe3ff", "#5fc0ee"], rise: 1, count: 4 },
  spray: { colors: ["#ffffff", "#d8f0fa", "#9fd6ea"], rise: 7, count: 7 },
  turf: { colors: ["#6b8f3a", "#8a6a42", "#a8875a"], rise: 6, count: 3 },
  breath: { colors: ["#ffffff", "#f4f8fc", "#e7edf5"], rise: 3, count: 1 },
};
// What it leaves in the air: drawn straight on the frame, a few squares that grow and fade.
export function puffs(vehicle, model, moving, t, running) {
  const kind = PUFF[model.puff];
  const stack = model.puff === "smoke";
  if (!moving && !(running && stack)) return [];
  const cos = Math.cos(viewOf(vehicle.angle));
  const sin = Math.sin(viewOf(vehicle.angle));
  const { x: ex, y: ey, z: ez } = model.exhaust;
  const wx = vehicle.x + ex * cos - ey * sin;
  const wy = vehicle.y + (ex * sin + ey * cos) * GROUND;
  const { colors } = kind;
  return [{
    key: null,
    x: Math.round(wx) - 30, // as far as it blows; the page only draws what has a place
    y: Math.round(wy - ez * UP) - 36,
    w: 60,
    h: 60,
    sortY: vehicle.y + footOf(vehicle.kind, vehicle.angle, model.foot) + (Math.sin(vehicle.angle) < -0.3 ? 1 : -1),
    layer: 1,
    paint: (s) => {
      const count = moving ? kind.count : 2;
      for (let i = 0; i < count; i += 1) {
        const clock = t * (moving ? 2.2 : 0.9) + i / count;
        const age = clock - Math.floor(clock);
        const wob = noise(i, Math.floor(clock), 7) - 0.5;
        const back = moving ? age * Math.min(kind.cloud ? 25 : 20, vehicle.speed * (kind.cloud ? 0.13 : 0.09)) : 0;
        const px = Math.round(wx - cos * back + wob * 6 * age * (model.puff === "smoke" ? 0.6 : 1.4));
        const py = Math.round(wy - ez * UP - sin * back * GROUND - age * kind.rise);
        if (kind.cloud) {
          // whole clouds, thrown up on both sides, darker underneath
          const size = age < 0.15 ? 2 : age < 0.7 ? 4 : 3;
          const [cx, cy] = [Math.round(px + wob * 7 * sin), Math.round(py + 4 + (i % 3) * 2 - 2)];
          s.rect(cx - (size >> 1), cy + (size >> 1), size, 1, withAlpha(kind.cloud, 0.55 * (1 - age)));
          s.rect(cx - (size >> 1), cy - (size >> 1), size, size, withAlpha(colors[(i + Math.floor(clock)) % colors.length], 0.8 * (1 - age * 0.85)));
          continue;
        }
        const size = model.puff === "spark" || model.puff === "ion" ? 1 : age < 0.3 ? 1 : age < 0.75 ? 2 : 3;
        s.rect(px - (size >> 1), py - (size >> 1), size, size, withAlpha(colors[(i + Math.floor(clock)) % colors.length], 0.85 * (1 - age * 0.8)));
      }
    },
  }];
}
