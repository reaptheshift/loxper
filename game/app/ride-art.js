// Loxper city: what else there is to ride (RIDES in city-kit.js), from the horse in the meadows to the sky ray on the other
// side. The models only: how they drive is in vehicles.js, how a model becomes a picture in vehicle-solids.js. Animals and
// walkers move their legs with the ground they cover (GAITS), so a foot that stands never slides. Pure: no DOM.

import { ramp } from "./player-art.js";
import { CHROME, DARK, LAMP, TAIL, TAU, above, ball, beam, box, drum, flat, front, glow, hazard, jointOf, lamp, mirrored, plane, rusty, side, slab, striped, track, wheel } from "./vehicle-solids.js";

// ---------------------------------------------------------------- legs

// How each one walks. stride: px of ground in one full cycle · duty: how much of it a foot stands · lift: how high it swings ·
// lands: when each foot comes down (0 to 1). Feet: hind left, front left, hind right, front right; a walker has two (left,
// right), a beetle six (front to back, left then right). from: the speed (px/s) from which it goes this way.
export const GAITS = {
  horse: {
    walk: { from: 0, stride: 24, duty: 0.58, lift: 2.4, lands: [0, 0.25, 0.5, 0.75] },
    trot: { from: 78, stride: 38, duty: 0.4, lift: 3.6, lands: [0, 0.5, 0.5, 0] },
    gallop: { from: 175, stride: 64, duty: 0.24, lift: 5, lands: [0, 0.42, 0.12, 0.54] },
  },
  camel: { walk: { from: 0, stride: 30, duty: 0.56, lift: 2.6, lands: [0, 0.12, 0.5, 0.62] } },
  dogsled: { walk: { from: 0, stride: 16, duty: 0.55, lift: 1.4, lands: [0, 0.5, 0.5, 0] }, gallop: { from: 95, stride: 34, duty: 0.28, lift: 2.2, lands: [0, 0.45, 0.1, 0.55] } },
  walker: { walk: { from: 0, stride: 34, duty: 0.6, lift: 5, lands: [0, 0.5] } },
  beetle: { walk: { from: 0, stride: 18, duty: 0.55, lift: 2, lands: [0, 0.5, 0, 0.5, 0, 0.5] } },
};
export const LEG_PICTURES = 8; // in one cycle

// Which picture of the legs: 0 stands, then the pictures of each gait one after another.
export function legPicture(kind, gait, leg) {
  const at = Object.keys(GAITS[kind]).indexOf(gait);
  return at < 0 ? 0 : 1 + at * LEG_PICTURES + (Math.floor(leg * LEG_PICTURES) % LEG_PICTURES);
}
const cycleOf = (kind) => 1 + Object.keys(GAITS[kind]).length * LEG_PICTURES;

// Where each foot is in a picture: { x: before or behind its hip, z: off the ground }, and the moment in the cycle.
function feetIn(kind, picture) {
  const gaits = Object.values(GAITS[kind]);
  if (!picture) return { feet: gaits[0].lands.map(() => ({ x: 0, z: 0 })), at: 0, gait: null };
  const gait = gaits[Math.floor((picture - 1) / LEG_PICTURES)];
  const at = (((picture - 1) % LEG_PICTURES) + 0.5) / LEG_PICTURES;
  const reach = gait.duty * gait.stride;
  const feet = gait.lands.map((lands) => {
    const phase = (((at - lands) % 1) + 1) % 1;
    if (phase < gait.duty) return { x: reach / 2 - (reach * phase) / gait.duty, z: 0 };
    const swing = (phase - gait.duty) / (1 - gait.duty);
    return { x: -reach / 2 + reach * (0.5 - Math.cos(swing * Math.PI) / 2), z: Math.sin(swing * Math.PI) * gait.lift };
  });
  return { feet, at, gait: Object.keys(GAITS[kind])[Math.floor((picture - 1) / LEG_PICTURES)] };
}

// A leg in two pieces and a hoof. hip: [x, y, z]; foot: from feetIn.
function leg(hip, foot, { upper, lower, bend, thick, thin, paint, hoof, hoofSize = thin + 0.3 }) {
  const end = [hip[0] + foot.x, foot.z + 1.2];
  const [kx, kz] = jointOf([hip[0], hip[2]], end, upper, lower, bend);
  const far = Math.hypot(end[0] - kx, end[1] - kz) || 1;
  const foot3 = [kx + ((end[0] - kx) * lower) / far, hip[1], kz + ((end[1] - kz) * lower) / far];
  return [beam(hip, [kx, hip[1], kz], thick, thin + 0.15, paint), beam([kx, hip[1], kz], foot3, thin + 0.15, thin, paint), box(foot3[0] - hoofSize, foot3[0] + hoofSize + 0.5, hip[1] - hoofSize, hip[1] + hoofSize, foot3[2] - 1.3, foot3[2] + 0.5, flat(hoof))];
}

// ---------------------------------------------------------------- animals

const HORSE = { up: { walk: 0.3, trot: 1, gallop: 1.6 } };
const horseBob = (picture) => {
  const { at, gait } = feetIn("horse", picture);
  return gait ? HORSE.up[gait] * (gait === "gallop" ? Math.sin((at - 0.55) * TAU) : Math.sin((at * 2 - 0.1) * TAU)) : 0;
};
const horse = {
  name: "Horse",
  lamp: false,
  lantern: { x: 5, y: 5, z: 12 }, // somebody lights it at dusk
  puff: "turf",
  cycle: cycleOf("horse"),
  seat: { x: -1.4, z: 19.6 },
  bob: horseBob,
  exhaust: { x: -9, y: 0, z: 1 },
  box: { w: 72, h: 74, ox: 36, oy: 52 },
  foot: { x: 15, y: 5 },
  paints: ["#8a5230", "#3f3038", "#d9c2a0", "#a86a3a"],
  // a gallop throws the horse forward and back
  tilt: (picture) => {
    const { at, gait } = feetIn("horse", picture);
    return gait === "gallop" ? { pitch: 0.1 * Math.sin((at - 0.2) * TAU) } : null;
  },
  // worn: "cart" for a horse that pulls (traffic-models.js)
  solids: (color, picture, worn) => {
    const { feet, at, gait } = feetIn("horse", picture);
    const up = horseBob(picture);
    const coat = flat(color);
    const dark = color === "#d9c2a0" ? "#f6ecd8" : "#2a1c1e"; // mane and tail
    const mane = flat(dark);
    const nod = gait === "walk" ? Math.sin(at * 2 * TAU) * 0.8 : gait === "gallop" ? Math.sin((at - 0.3) * TAU) * 1.6 : 0;
    const flow = gait === "gallop" ? 5 : gait === "trot" ? 3 : 0;
    const legs = [[-8, -2.6], [7, -2.4], [-8, 2.6], [7, 2.4]].map(([x, y], i) => leg([x, y, 11.6 + up], feet[i], { upper: 5.6, lower: 5.8, bend: i % 2 ? 1 : -1, thick: 1.9, thin: 1, paint: (tone, px, py, pz) => (pz < 3.6 && i !== 1 && color !== "#d9c2a0" ? ramp("#f2e8dc") : ramp(color))[tone], hoof: "#2b2226" }));
    return [
      ...legs.flat(),
      ball(0, 0, 14.8 + up, 9.6, 4.3, 4.5, coat),
      ball(-7, 0, 15.6 + up, 4.9, 4.4, 4.7, coat),
      ball(7, 0, 15.2 + up, 4.4, 4, 4.6, coat),
      beam([8, 0, 16 + up], [13.2, 0, 23.4 + up + nod], 3.2, 2.1, coat),
      beam([12, 0, 24.4 + up + nod], [18.6, 0, 20.6 + up + nod * 1.4], 2.3, 1.4, (tone, x, y) => (x > 17.4 ? ramp("#4a3436") : Math.abs(y) < 0.8 && x > 13.4 ? ramp("#f6ecd8") : ramp(color))[tone]),
      ...mirrored((s) => beam([12.2, s * 1.3, 25.6 + up + nod], [12.2, s * 1.7, 28.6 + up + nod], 0.9, 0.4, coat)),
      beam([5.4, 0, 19.6 + up], [11.4, 0, 27 + up + nod], 1, 1.3, mane),
      ball(14.4, 0, 25.6 + up + nod, 1.8, 0.9, 1, mane),
      beam([-11.2, 0, 17.4 + up], [-14.4 - flow * 0.5, 0, 14 + up + flow * 0.4], 1.2, 1.7, mane),
      beam([-14.2 - flow * 0.5, 0, 14.4 + up + flow * 0.4], [-15 - flow, 0, 7 + up + flow], 1.7, 0.8, mane),
      ...(worn === "cart"
        ? [
          // a collar, a girth and the shafts of what it pulls
          beam([8.6, 0, 11.4 + up], [6.4, 0, 21 + up], 4.6, 3.6, (tone, x, y, z) => ramp(z > 19.4 + up ? "#d9a13a" : "#6b3a22")[tone]),
          box(-1, 0.6, -4.7, 4.7, 10.4 + up, 19.8 + up, flat("#3a2a22")),
          ...mirrored((s) => beam([9, s * 5, 12.4 + up], [-19, s * 4.6, 9], 0.7, 0.7, flat("#7a4a26"))),
          ...mirrored((s) => beam([15.6, s * 1.7, 21.6 + up + nod], [-18, s * 2.6, 17], 0.3, 0.3, flat("#3a2a22"))),
        ]
        : [
          // blanket, saddle, reins
          box(-6.4, 3.4, -4.7, 4.7, 13.4 + up, 19 + up, (tone, x, y, z) => (z < 14.6 + up ? "#f1c25a" : ramp("#c4342e")[tone])),
          side([[-5, 18.6 + up], [2.6, 18.6 + up], [3.4, 21 + up], [1.6, 19.8 + up], [-3.6, 19.8 + up], [-5.4, 21.4 + up]], -2.8, 2.8, flat("#5a3626")),
          ...mirrored((s) => beam([15.6, s * 1.7, 21.6 + up + nod], [3.6, s * 2.6, 20.8 + up], 0.35, 0.35, flat("#5a3626"))),
        ]),
    ];
  },
};

const camelBob = (picture) => (picture ? Math.sin(feetIn("camel", picture).at * 2 * TAU) * 0.7 : 0);
const camel = {
  name: "Camel",
  lamp: false,
  lantern: { x: 5.4, y: 5.4, z: 16 },
  puff: "dust",
  cycle: cycleOf("camel"),
  seat: { x: -3.4, z: 26.4 },
  bob: camelBob,
  exhaust: { x: -8, y: 0, z: 1 },
  box: { w: 78, h: 86, ox: 38, oy: 62 },
  foot: { x: 15, y: 5 },
  paints: ["#c99a5c", "#b07a42", "#e0c394"],
  // both feet of a side go together: it rolls like a boat
  tilt: (picture) => {
    const { at, gait } = feetIn("camel", picture);
    return gait ? { roll: 0.075 * Math.sin(at * TAU), pitch: 0.055 * Math.cos(at * TAU) } : null;
  },
  // worn: "load" for one that walks in a caravan (traffic-models.js)
  solids: (color, picture, worn) => {
    const { feet, at, gait } = feetIn("camel", picture);
    const up = camelBob(picture);
    const nod = gait ? Math.sin(at * TAU * 2 + 0.6) * 1.1 : 0;
    const wool = (tone, x, y, z) => ramp(z > 21 + up && Math.floor(x + y + 40) % 3 === 0 ? "#a87a44" : color)[tone];
    const coat = flat(color);
    const legs = [[-7.6, -2.8], [7, -2.6], [-7.6, 2.8], [7, 2.6]].map(([x, y], i) => leg([x, y, 14.4 + up], feet[i], { upper: 7, lower: 7.2, bend: i % 2 ? 1 : -1, thick: 1.8, thin: 0.95, paint: coat, hoof: "#7a5a3a", hoofSize: 1.5 }));
    return [
      ...legs.flat(),
      ball(-0.6, 0, 17.6 + up, 10.4, 4.6, 4.9, coat),
      ball(-1.6, 0, 22 + up, 5.6, 3.6, 4.6, wool),
      // the neck: down, out and up again
      beam([8, 0, 17.4 + up], [13.6, 0, 16.6 + up], 2.7, 2.1, coat),
      beam([13, 0, 15.8 + up], [17.4, 0, 27 + up + nod], 2.1, 1.6, coat),
      beam([16.2, 0, 27.8 + up + nod], [22.6, 0, 26 + up + nod], 2, 1.4, (tone, x, y, z, n) => (n[0] > 0.7 ? "#5a4030" : ramp(color)[tone])),
      ball(19, 0, 28.2 + up + nod, 1.6, 2.3, 0.9, (tone, x) => (x > 18.6 ? "#2b2226" : ramp(color)[tone])),
      ...mirrored((s) => beam([16.2, s * 1.6, 28.6 + up + nod], [15.6, s * 2.2, 30.6 + up + nod], 0.7, 0.4, coat)),
      beam([-10.6, 0, 18.6 + up], [-12.2, 0, 11.6 + up], 0.9, 0.7, coat),
      // carpets, a saddle over the hump, tassels
      box(-8.4, 4.4, -5, 5, 15 + up, 22.4 + up, (tone, x, y, z) => (z < 16.4 + up ? (Math.floor(x + 40) % 2 ? "#f1c25a" : "#7a3a2a") : Math.floor(z - up) % 4 === 0 ? ramp("#f1c25a")[tone] : ramp(Math.floor((x + 40) / 3) % 2 ? "#b5432f" : "#2d6f7e")[tone])),
      ...(worn === "load"
        ? [
          drum(1, [-7, 0, 25.6 + up], 3, -7.6, 7.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.6 ? "#f2e2bc" : Math.floor((y + 40) / 2.6) % 2 ? ramp("#b5432f")[tone] : "#f1c25a")),
          box(-3.6, 3.4, -4.4, 4.4, 24 + up, 30 + up, striped("#a8703a", 0, 3, 1)),
          drum(2, [0, 0, 0], 2.2, 30 + up, 34 + up, flat("#a3502a")),
          // tied to the one in front
          beam([22, 0, 25.6 + up + nod], [27, 0, 20], 0.35, 0.35, flat("#b5432f")),
        ]
        : [side([[-8, 25 + up], [1.4, 25 + up], [2.6, 28 + up], [0.8, 26.6 + up], [-6.6, 26.6 + up], [-8.6, 28.6 + up]], -3, 3, flat("#7a4a26"))]),
      ...mirrored((s) => box(-11, -6.4, s > 0 ? 4 : -7, s > 0 ? 7 : -4, 12.6 + up, 19 + up, striped("#a8703a", 2, 3, 1))),
      // the rope hangs along the neck
      ...mirrored((s) => beam([18, s * 1.7, 26.4 + up + nod], [13.6, s * 2.3, 18 + up], 0.35, 0.35, flat("#b5432f"))),
      ...mirrored((s) => beam([13.6, s * 2.3, 18 + up], [4, s * 3.4, 23.6 + up], 0.35, 0.35, flat("#b5432f"))),
    ];
  },
};

// A dog of the team: at (x, y), its own moment in the run.
function dog(x, y, picture, turn, coat, mask) {
  const { feet, at, gait } = feetIn("dogsled", picture);
  const shifted = picture ? feetIn("dogsled", Math.floor((picture - 1) / LEG_PICTURES) * LEG_PICTURES + 1 + ((picture - 1 + turn) % LEG_PICTURES)) : { feet, at };
  const up = gait === "gallop" ? 0.8 * Math.sin(shifted.at * TAU) : 0;
  const fur = flat(coat);
  return [
    ...[[-3, -1.2], [3, -1.2], [-3, 1.2], [3, 1.2]].flatMap(([lx, ly], i) => {
      const f = shifted.feet[i];
      return [beam([x + lx, y + ly, (lx < 0 ? 5.8 : 5) + up], [x + lx + Math.max(-4, Math.min(4, f.x * 0.6)), y + ly, f.z * 0.9 + 0.4], 0.95, 0.7, flat(mask))];
    }),
    beam([x - 3.8, y, 6.7 + up], [x + 4, y, 6.3 + up], 1.9, 2.2, (tone, px, py, z) => ramp(z < 5.2 + up ? mask : coat)[tone]),
    ball(x + 5.8, y, 8.4 + up, 2.2, 1.9, 1.9, (tone, px, py, z) => ramp(px > x + 6.2 || z < 7.8 + up ? mask : coat)[tone]),
    beam([x + 6.8, y, 7.8 + up], [x + 9.2, y, 7.3 + up], 1, 0.7, (tone, px) => (px > x + 8.7 ? "#1c1820" : ramp(mask)[tone])),
    ...mirrored((s) => beam([x + 5, y + s * 1.2, 9.6 + up], [x + 4.8, y + s * 1.4, 11.8 + up], 0.75, 0.3, fur)),
    beam([x - 4.4, y, 7.8 + up], [x - 6.6, y, 10.4 + up], 0.9, 0.9, fur),
    beam([x - 6.2, y, 10.2 + up], [x - 4.8, y, 12 + up], 0.9, 0.6, flat(mask)),
    box(x + 1.6, x + 2.8, y - 2.3, y + 2.3, 4.6 + up, 8.4 + up, flat("#c4342e")),
  ];
}
const dogsled = {
  name: "Dog sled",
  lamp: false,
  lantern: { x: 1, z: 7 },
  puff: "snow",
  cycle: cycleOf("dogsled"),
  pose: "stand",
  ahead: true,
  seat: { x: -20, z: 2.2 },
  exhaust: { x: -24, y: 0, z: 1 },
  breath: [{ x: 33, y: -3, z: 7 }, { x: 33, y: 3, z: 7 }],
  box: { w: 92, h: 84, ox: 44, oy: 54 },
  foot: { x: 24, y: 6 },
  paints: ["#a8703a", "#3d6aa8", "#8a3a34"],
  solids: (color, picture) => {
    const wood = flat(color === "#a8703a" ? color : "#b98248");
    return [
      ...mirrored((s) => beam([-26, s * 4.6, 0.9], [-1, s * 4.6, 0.9], 0.75, 0.75, wood)),
      ...mirrored((s) => beam([-1.4, s * 4.6, 0.9], [2.6, s * 4, 5.4], 0.75, 0.75, wood)),
      beam([2.6, -4, 5.4], [2.6, 4, 5.4], 0.8, 0.8, wood),
      ...[-15, -9, -3].flatMap((x) => mirrored((s) => beam([x, s * 4.6, 1.4], [x, s * 4, 4.4], 0.6, 0.6, wood))),
      box(-16.4, 1, -4.4, 4.4, 4, 5, striped("#8a5a34", 1, 2, 1)),
      // furs and a sack under a strap
      box(-14, -3, -3.8, 3.8, 5, 8.2, (tone, x, y, z) => ramp(Math.floor(x + 40) % 5 === 0 ? "#f1c25a" : color === "#a8703a" ? "#c4342e" : color)[tone]),
      ball(-2.4, 0, 6.4, 3, 3.6, 2.6, flat("#d9c9ae")),
      ...mirrored((s) => beam([-16, s * 4.2, 4.6], [-17.6, s * 4, 14.4], 0.65, 0.65, wood)),
      beam([-17.6, -4.4, 14.4], [-17.6, 4.4, 14.4], 0.8, 0.8, flat("#5a3626")),
      beam([3, 0, 4.6], [23.6, 0, 5.8], 0.3, 0.3, flat("#c4342e")),
      ...dog(9.6, -3.6, picture, 0, "#5b6478", "#f4f8fc"),
      ...dog(9.6, 3.6, picture, 3, "#8a5a3c", "#f0e2cc"),
      ...dog(23, -3, picture, 5, "#f4f8fc", "#dfe7f0"),
      ...dog(23, 3, picture, 2, "#3a3a48", "#f4f8fc"),
    ];
  },
};

const beetle = {
  name: "Giant beetle",
  lamp: false,
  lantern: { x: 6.4, y: 6.4, z: 15, hung: false },
  puff: null,
  cycle: cycleOf("beetle"),
  seat: { x: -2, z: 17.4 },
  exhaust: { x: -14, y: 0, z: 2 },
  box: { w: 70, h: 70, ox: 35, oy: 48 },
  foot: { x: 16, y: 9 },
  paints: ["#2f7f8a", "#7a3a7a", "#a8562a", "#4f7a3a"],
  solids: (color, picture) => {
    const { feet } = feetIn("beetle", picture);
    const legs = [9, 0.6, -7.6].flatMap((x, row) => [-1, 1].map((s, k) => {
      const foot = feet[row * 2 + k];
      const [fx, spread] = [x + (1 - row) * 2.6 + foot.x, row === 1 ? 14.4 : 13.4];
      const knee = [x + (1 - row) * 1.6 + foot.x * 0.5, s * 10.4, 8.4 + foot.z * 0.7];
      return [beam([x, s * 5, 6], knee, 1.3, 1.1, flat("#3a2e44")), beam(knee, [fx, s * spread, foot.z + 0.3], 1.1, 0.5, (tone, px, y, z) => ramp(z < 2.4 ? "#c98a3a" : "#3a2e44")[tone])];
    })).flat();
    const gloss = (tone, x, y, z, n) => {
      if (Math.abs(y) < 0.6) return "#1c1626";
      if (tone >= 4 && Math.floor(x * 0.7 + Math.abs(y) * 0.4 + 40) % 4 === 0) return ramp(color)[5];
      const spot = [[-9, 4.6], [-3, 5.6], [3, 5]].some(([sx, sy]) => Math.hypot(x - sx, Math.abs(y) - sy) < 1.5);
      return spot && z > 9 ? "#8affea" : ramp(color)[n[2] < 0.1 ? Math.max(1, tone - 1) : tone];
    };
    return [
      ...legs,
      ball(-3, 0, 8.6, 12.4, 8.2, 7.6, gloss, { cut: true }),
      ball(9.4, 0, 8.4, 4.8, 6.2, 5.2, flat(color)),
      ball(14.4, 0, 7, 3.2, 3.8, 3.2, flat("#3a2e44")),
      ...mirrored((s) => ball(15.6, s * 2.9, 8.4, 1.3, 1.3, 1.3, (tone, x) => (x > 15.2 ? "#ffd28a" : "#c98a3a"))),
      // its horn, and jaws
      beam([15.4, 0, 9.4], [20.6, 0, 13.6], 1.5, 0.9, flat("#3a2e44")),
      ...mirrored((s) => beam([20.2, 0, 13.2], [23.4, s * 2.4, 16.4], 0.9, 0.5, flat("#6a5a72"))),
      ...mirrored((s) => beam([16.4, s * 1.8, 5.4], [20.2, s * 0.8, 4.4], 0.8, 0.4, flat("#6a5a72"))),
      // a saddle on straps, and a lantern
      box(-7, 3, -5.4, 5.4, 13.6, 16.4, (tone, x, y, z) => (z < 14.6 ? "#ffbf5f" : ramp("#8a3f2a")[tone])),
      side([[-6.4, 15.8], [2, 15.8], [2.6, 18.4], [1, 17.4], [-5, 17.4], [-6.8, 19]], -2.9, 2.9, flat("#4a3026")),
      beam([4.6, 4.4, 13], [6.4, 6.4, 19], 0.5, 0.5, flat("#5a4a40")),
      box(5.4, 7.6, 5.4, 7.6, 14.6, 18, (tone, x, y, z) => (z < 15.2 || z > 17.4 ? "#7a5a3e" : "#ffe0a0")),
    ];
  },
};

const walkerBob = (picture) => (picture ? -Math.abs(Math.sin((feetIn("walker", picture).at * 2 + 0.05) * Math.PI)) * 1.6 + 0.8 : 0);
const walker = {
  name: "Iron walker",
  puff: "smoke",
  stomp: true,
  cycle: cycleOf("walker"),
  seat: { x: -0.6, z: 24.6 },
  bob: walkerBob,
  exhaust: { x: -8.4, y: 4, z: 38 },
  box: { w: 68, h: 92, ox: 34, oy: 68 },
  foot: { x: 10, y: 9 },
  paints: ["#8f5a30", "#6b7079", "#a8501e"],
  // it leans over the foot it stands on
  tilt: (picture) => {
    const { at, gait } = feetIn("walker", picture);
    return gait ? { roll: -0.07 * Math.cos((at - 0.3) * TAU) } : null;
  },
  solids: (color, picture) => {
    const { feet } = feetIn("walker", picture);
    const up = walkerBob(picture);
    const plate = rusty(color, "#6b3412", 8);
    const steel = flat("#50545c");
    const legs = [-1, 1].flatMap((s, i) => {
      const y = s * 7;
      const hip = [0, y, 20 + up];
      const foot = [feet[i].x, feet[i].z + 2.4];
      const [kx, kz] = jointOf([hip[0], hip[2]], foot, 10.4, 11, -1);
      return [
        drum(1, [0, 0, 20 + up], 3.2, s > 0 ? 5.4 : -8.8, s > 0 ? 8.8 : -5.4, (tone, x, py, z) => ramp(Math.hypot(x, z - 20 - up) < 1.3 ? "#3a3f47" : "#d9a13a")[tone]),
        beam(hip, [kx, y, kz], 2.2, 1.7, plate),
        drum(1, [kx, 0, kz], 2.1, y - 1.9, y + 1.9, steel),
        beam([kx, y, kz], [foot[0], y, foot[1] + 0.4], 1.6, 1.4, steel),
        beam([kx - 0.4, y + s * 1.4, kz + 3], [foot[0] - 1.8, y + s * 1.4, foot[1] + 2], 0.6, 0.5, flat("#c9ced8")),
        // three toes that spread when it comes down
        box(foot[0] - 3.6, foot[0] + 3, y - 2.8, y + 2.8, foot[1] - 2.4, foot[1] - 0.2, plate),
        ...[-1.8, 1.8].map((q) => beam([foot[0] + 2, y + q * 0.7, foot[1] - 1.2], [foot[0] + 6.4, y + q * 1.3, foot[1] - 1.7], 1.2, 0.7, steel)),
      ];
    });
    return [
      ...legs,
      box(-7.4, 7, -5.4, 5.4, 18 + up, 22.6 + up, steel),
      front([[-6.6, 22 + up], [6.6, 22 + up], [7.6, 27.4 + up], [-7.6, 27.4 + up]], 4.4, 9.4, (tone, x, y, z, n) => (n[0] > 0.6 && Math.abs(y) < 3.4 && z < 26 + up ? (Math.floor(y + 20) % 2 ? "#3a3f47" : ramp("#d9a13a")[tone]) : plate(tone, x, y, z))),
      ...mirrored((s) => box(-6.4, 5, s > 0 ? 5.8 : -7.4, s > 0 ? 7.4 : -5.8, 22 + up, 27.4 + up, plate)),
      ...mirrored((s) => lamp(9.4, s * 5.4, 27.6 + up, 1.8, "#d9a13a")),
      box(-6, 4, -5.8, 5.8, 21.4 + up, 24.4 + up, flat("#3a2a22")),
      // the boiler on its back
      drum(2, [-9.6, 0, 0], 5, 20.6 + up, 31 + up, (tone, x, y, z) => (Math.abs(z - up - 23) < 0.8 || Math.abs(z - up - 28.6) < 0.8 ? ramp("#d9a13a")[tone] : rusty("#6b7079", "#a8501e", 7)(tone, x, y, z))),
      ball(-9.6, 0, 31 + up, 4.8, 4.8, 2, flat("#d9a13a")),
      drum(2, [-9, 4, 0], 1.4, 30 + up, 37.4 + up, flat("#3a3f47")),
      drum(2, [-9, 4, 0], 2, 36 + up, 38 + up, flat("#a8501e")),
      ...mirrored((s) => beam([4.6, s * 4, 27 + up], [2.4, s * 4.4, 31.6 + up], 0.6, 0.6, flat("#d9a13a"))),
    ];
  },
};

// ---------------------------------------------------------------- on wheels, tracks and skis

const seatOf = (x, z, color, half = 3.2) => [box(x - 2.4, x + 2.6, -half, half, z - 1.8, z, flat(color)), box(x - 3.8, x - 2.4, -half, half, z - 1.8, z + 4.4, flat(color))];
const nearWheel = (at, r, z = r) => (x, zz) => at.some((c) => Math.hypot(x - c, zz - z) < r);
// Cars and boats lean out of a bend a little, bikes and boards into it.
const leansOut = (much) => (picture, { turn = 0 } = {}) => ({ roll: -much * turn });

const pickup = {
  name: "Farm pickup",
  puff: "dust",
  seat: { x: 0.6, z: 9.4 },
  exhaust: { x: -19, y: 5, z: 3 },
  box: { w: 64, h: 64, ox: 32, oy: 44 },
  foot: { x: 18, y: 8 },
  paints: ["#4a86c8", "#c8553a", "#e8b84a", "#5a9a6a"],
  tilt: leansOut(0.05),
  solids: (color) => {
    const body = flat(color);
    const cream = ramp("#f6ecd0");
    const arch = nearWheel([12, -12], 5.8, 4.6);
    return [
      ...[12, -12].flatMap((x) => mirrored((s) => wheel(x, s * 7, 4.8, 3.2, { spokes: 0, rim: "#f6ecd0", rimSize: 0.6 }))),
      box(-19, 19, -5.4, 5.4, 3.4, 6, flat("#3f3f4c")),
      // a round nose with a chrome smile
      side([[6, 5], [18, 5], [19.6, 7.6], [18.6, 12], [15, 13.8], [6, 14.6]], -5.2, 5.2, (tone, x, y, z, n) => (n[0] > 0.5 && Math.abs(y) < 3.6 && z < 11.4 ? (Math.floor(z) % 2 ? "#3f3f4c" : CHROME) : body(tone))),
      ...[12, -12].flatMap((x) => mirrored((s) => drum(1, [x, 0, 4.6], 6.6, s > 0 ? 4.8 : -9, s > 0 ? 9 : -4.8, body, { cut: [plane(0, 0, -1, -6)] }))),
      ...mirrored((s) => lamp(18.4, s * 6.4, 9.4, 1.9)),
      ...mirrored((s) => box(-5, 7, s > 0 ? 6 : -7.6, s > 0 ? 7.6 : -6, 4, 13.2, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z < 8.2 ? (arch(x, z) ? "#2b2a33" : cream[tone]) : Math.abs(n[1]) > 0.5 && z < 9 ? CHROME : body(tone)))),
      box(-6.2, -4.8, -7.4, 7.4, 6, 14.4, body),
      ...seatOf(0.6, 9.4, "#a8522e"),
      box(6, 7.2, -6.8, 6.8, 13.4, 20.4, flat(CHROME), { hole: (x, y, z) => Math.abs(y) < 5.8 && z < 19.4 }),
      box(6.4, 6.8, -5.8, 5.8, 13.4, 19.4, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      ball(3.8, 0, 14.4, 1, 2.8, 1.6, flat("#3a332e")),
      // the bed: boards on stakes, hay, a milk can
      box(-19, -6.2, -7, 7, 6, 8, flat("#a8804a")),
      ...mirrored((s) => box(-19, -6.4, s > 0 ? 6.2 : -7.4, s > 0 ? 7.4 : -6.2, 8, 15, (tone, x, y, z) => (Math.floor(x + 40) % 6 === 0 ? ramp("#7a5230")[tone] : Math.floor(z - 8) % 3 === 2 ? "#5a3a22" : ramp("#c08a4c")[tone]))),
      box(-19.8, -18.6, -7.4, 7.4, 6, 13, (tone, x, y, z) => (z < 8 ? body(tone) : Math.floor(z - 8) % 3 === 2 ? "#5a3a22" : ramp("#c08a4c")[tone])),
      box(-16.6, -8.6, -5.4, 1.4, 8, 13.6, (tone, x, y, z) => (Math.floor(x + 40) % 4 === 0 ? ramp("#b9862e") : ramp("#e8c45a"))[tone]),
      drum(2, [-12.4, 4, 0], 1.9, 8, 13, flat("#c9ced8")),
      ball(-12.4, 4, 13.4, 1.4, 1.4, 1.2, flat("#c9ced8")),
      box(19, 20.4, -7.6, 7.6, 3.6, 5.4, flat(CHROME)),
      ...mirrored((s) => box(-20.4, -19.4, s * 5.8 - 1, s * 5.8 + 1, 6, 8, glow(TAIL))),
    ];
  },
};

const buggy = {
  name: "Dune buggy",
  puff: "dust",
  bumps: 2,
  seat: { x: -1.4, z: 7.6 },
  exhaust: { x: -17, y: 0, z: 9 },
  box: { w: 62, h: 66, ox: 31, oy: 46 },
  foot: { x: 16, y: 10 },
  paints: ["#f07a2a", "#3aa0a8", "#e8c43a"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: -0.1 * turn, pitch: 0.05 * push }),
  solids: (color) => {
    const tube = flat("#f2ead8");
    const paint = flat(color);
    return [
      ...mirrored((s) => wheel(12.6, s * 8.6, 5, 3, { tyre: "#3a332e", rim: "#f2ead8", spokes: 5, lugs: 7, rimSize: 0.5 })),
      ...mirrored((s) => wheel(-10.6, s * 9, 7, 5, { tyre: "#3a332e", rim: "#f2ead8", spokes: 5, lugs: 7, rimSize: 0.48 })),
      // the tub: nothing more than it needs
      side([[-9, 4], [12, 4], [18, 7], [17, 9], [8, 11.4], [-9, 10]], -4.8, 4.8, (tone, x, y, z, n) => (n[2] > 0.4 && Math.abs(y) < 1.4 && x > 7 ? ramp("#f2ead8")[tone] : paint(tone))),
      box(-6, 5, -5.4, 5.4, 8, 10.2, flat("#4a3a30")),
      ...mirrored((s) => side([[2, 6], [9, 7], [8.4, 11.4], [-7, 11.4], [-8, 7]], s > 0 ? 4.8 : -6, s > 0 ? 6 : -4.8, paint)),
      ...mirrored((s) => beam([10, s * 4, 6], [12.6, s * 7.4, 5], 0.8, 0.8, tube)),
      ...seatOf(-1.4, 9.4, "#3a332e"),
      // the cage
      ...mirrored((s) => beam([-6.4, s * 5.4, 10], [-7.6, s * 5, 30], 0.8, 0.8, tube)),
      beam([-7.6, -5.4, 30], [-7.6, 5.4, 30], 0.8, 0.8, tube),
      beam([-7.6, 0, 29.4], [-14, 0, 12], 0.7, 0.7, tube),
      ...[-3, 0, 3].map((y) => drum(0, [0, y, 30.6], 1.6, -7.2, -5.2, (tone, x) => (x > -5.8 ? LAMP : ramp(CHROME)[tone]))),
      // the engine sits outside, where it's cool
      box(-16, -9, -3.4, 3.4, 5.6, 11, striped("#8a8f9c", 2, 2, 1)),
      drum(0, [0, 0, 10], 2.2, -15.6, -10.6, flat("#c9ced8")),
      ...mirrored((s) => beam([-13, s * 3.4, 8], [-19, s * 3.8, 12.4], 1, 1.2, flat(CHROME))),
      ...mirrored((s) => lamp(16.6, s * 3, 9.6, 1.6)),
      beam([4.4, 0, 10.6], [2.6, 0, 14.4], 0.6, 0.6, flat("#3a332e")),
      ball(2.2, 0, 14.6, 0.9, 2.6, 1.4, flat("#3a332e")),
      // a flag, so the others see it behind a dune
      beam([-14, 5, 10], [-16, 5.4, 37], 0.6, 0.5, flat("#f2ead8")),
      slab([[-16, 5.4, 37], [-15.7, 5.4, 32.6], [-22, 5.4, 34.6]], 0.8, flat("#e2443f")),
    ];
  },
};

const snowmobile = {
  name: "Race snowmobile",
  puff: "snow",
  seat: { x: -4.6, z: 9.8 },
  exhaust: { x: -17, y: 0, z: 1.4 },
  box: { w: 62, h: 62, ox: 31, oy: 42 },
  foot: { x: 17, y: 7 },
  paints: ["#f2b92a", "#d13b34", "#3aa0c8"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: 0.14 * turn, pitch: 0.06 * push }),
  solids: (color) => {
    const body = (tone, x, y, z, n) => {
      const stripe = Math.abs(n[1]) > 0.4 ? Math.abs(z - 6.4 - x * 0.12) < 1 : Math.abs(y) < 1.1;
      return stripe ? ramp("#2b2a33")[tone] : ramp(color)[tone];
    };
    return [
      ...mirrored((s) => box(3, 15, s * 7.4 - 1.4, s * 7.4 + 1.4, 0, 1.2, flat("#2b2a33"), { group: `ski${s}` })),
      ...mirrored((s) => side([[14.6, 0], [15.8, 0], [19.4, 3.4], [18.6, 4.4], [14.6, 1.2]], s * 7.4 - 1.4, s * 7.4 + 1.4, flat("#2b2a33"), { group: `ski${s}` })),
      ...mirrored((s) => beam([8.4, s * 7.2, 1.2], [8, s * 2.6, 7], 0.9, 1, flat(CHROME))),
      ...mirrored((s) => beam([12, s * 7, 1.2], [9.4, s * 2.6, 5.6], 0.6, 0.7, flat("#5b6478"))),
      track([[-18, 2], [-16, 0], [-1, 0], [2, 3], [1, 5.4], [-17, 5.4]], -3.4, 3.4),
      side([[-5, 4], [12, 3], [18, 5], [16.4, 8], [6, 12.6], [-1, 11], [-5, 8]], -4.4, 4.4, body),
      ...mirrored((s) => side([[3, 4], [13, 4], [15, 6], [6, 9], [2, 8]], s > 0 ? 4 : -6, s > 0 ? 6 : -4, body)),
      side([[-19, 6], [-3, 5.4], [-3, 9.6], [-9, 10], [-18, 11.6]], -3, 3, (tone, x, y, z) => ramp(z > 9 ? "#2f3040" : z > 8 ? color : "#38405a")[tone]),
      side([[5, 12.4], [8.6, 11.4], [3, 18], [2, 18]], -3.8, 3.8, glow("#ffd873"), { glass: "#ffd873" }),
      ...mirrored((s) => ball(15.4, s * 2.6, 7.4, 1.9, 1.5, 1, (tone, x) => (x > 15 ? LAMP : "#2b2a33"))),
      box(0.6, 1.8, -5.6, 5.6, 13.4, 14.4, (tone, x, y) => (Math.abs(y) > 3.2 ? DARK : ramp(CHROME)[tone])),
      side([[-21, 1], [-18.4, 5.6], [-18.4, 7], [-21.6, 3]], -3, 3, flat("#2b2a33")),
      box(-20, -18.6, -2.4, 2.4, 9, 10.8, glow(TAIL)),
    ];
  },
};

const steamcar = {
  name: "Steam runabout",
  puff: "smoke",
  seat: { x: 0, z: 13.6 },
  exhaust: { x: -11, y: 0, z: 33 },
  box: { w: 62, h: 74, ox: 31, oy: 52 },
  foot: { x: 16, y: 8 },
  paints: ["#a8322a", "#3f6a5a", "#4a4e8a"],
  tilt: leansOut(0.05),
  solids: (color) => {
    const panel = (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && (z > 12.6 || z < 7.4) ? ramp("#d9a13a")[tone] : ramp(color)[tone]);
    return [
      ...mirrored((s) => wheel(11.4, s * 7.2, 5.6, 2, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 6, rimSize: 0.8, lugs: 8 })),
      ...mirrored((s) => wheel(-9.6, s * 7.8, 7, 2.2, { tyre: "#3a3f47", rim: "#d9a13a", spokes: 7, rimSize: 0.82, lugs: 9 })),
      box(-15, 15, -5, 5, 5, 7, flat("#3a3f47")),
      // the dash curls up in front of the feet, like a sleigh's
      side([[3.4, 6.6], [12, 6.6], [16.6, 9.4], [15.6, 11.4], [8, 9.4], [3.4, 9.4]], -5.6, 5.6, panel),
      side([[12.6, 8.4], [15, 8.6], [16.4, 15.4], [15, 15.8]], -5.4, 5.4, panel),
      box(-6, 4, -6.4, 6.4, 6.6, 13, panel),
      box(-3.4, 3.4, -5.4, 5.4, 11.8, 13.6, flat("#7a2a24")),
      side([[-5.6, 11], [-3.4, 11], [-4.6, 21], [-6.8, 20.6]], -6, 6, (tone, x, y, z) => ramp((Math.floor(y + 20) + Math.floor(z)) % 4 === 0 ? "#5a1c1a" : "#8f342c")[tone]),
      // the boiler stands behind, with its gauge, its valve and its chimney
      drum(2, [-11, 0, 0], 5.4, 7, 23, (tone, x, y, z) => (Math.abs(z - 10) < 0.8 || Math.abs(z - 20) < 0.8 ? ramp("#d9a13a")[tone] : rusty("#7d838d", "#a8501e", 6)(tone, x, y, z))),
      ball(-11, 0, 23, 5.2, 5.2, 2.4, flat("#d9a13a")),
      drum(2, [-11, 0, 0], 1.8, 24, 32, flat("#3a3f47")),
      drum(2, [-11, 0, 0], 2.7, 31, 33.4, flat("#d9a13a")),
      ball(-16, 0, 15, 1, 1.9, 1.9, (tone, x, y, z, n, frame) => (frame === 1 && y > 0 ? "#e2443f" : "#fff1c0")),
      ...mirrored((s) => beam([10, s * 7, 9], [11, s * 7, 13], 0.5, 0.5, flat("#d9a13a"))),
      ...mirrored((s) => lamp(11.6, s * 7, 14.4, 1.9, "#d9a13a")),
      // a tiller, no wheel
      beam([10, 0, 9], [5.6, 0, 17], 0.6, 0.6, flat("#d9a13a")),
      box(4.6, 6, -3.6, 3.6, 16.4, 17.6, flat("#3a2a22")),
      ...mirrored((s) => box(-16.6, -15.6, s * 4 - 1, s * 4 + 1, 7, 9, glow(TAIL))),
    ];
  },
};

const trike = {
  name: "Cargo trike",
  puff: null,
  seat: { x: -5, z: 13 },
  exhaust: { x: -12, y: 0, z: 1 },
  box: { w: 60, h: 62, ox: 30, oy: 44 },
  foot: { x: 16, y: 8 },
  paints: ["#ffb02a", "#2f8f8a", "#d1503c", "#3f74c8"],
  solids: (color) => {
    const sides = (tone, x, y, z, n) => {
      if (z > 13) return ramp("#f2f7f8")[tone];
      // an anchor on the front, a stripe round it
      if (n[0] > 0.6 && ((Math.abs(y) < 0.7 && z > 7.4 && z < 12) || (Math.abs(z - 8 - Math.abs(y) * 0.5) < 0.7 && Math.abs(y) < 3) || (Math.abs(y) < 1.8 && z > 10 && z < 11))) return "#2f3a48";
      if (Math.abs(n[1]) > 0.5 && z > 9 && z < 10.4) return "#f2f7f8";
      return ramp(color)[tone];
    };
    return [
      ...mirrored((s) => wheel(8.4, s * 8.6, 5.2, 1.8, { spokes: 8, rim: "#f2f7f8", rimSize: 0.78, lugs: 9 })),
      wheel(-11, 0, 5.4, 1.8, { spokes: 8, rim: "#f2f7f8", rimSize: 0.78, lugs: 9 }),
      box(1.4, 16, -7, 7, 5, 14, sides),
      // what's in the box: fish on ice and a net's floats
      box(2.6, 14.8, -5.8, 5.8, 13.6, 14.6, (tone, x, y) => (Math.floor(x * 0.8 + y * 0.5 + 40) % 3 === 0 ? "#8fb8cc" : "#e6f2f7")),
      ...[[5, -3], [9, 1], [12.4, -2], [6, 3.4]].map(([x, y], i) => ball(x, y, 14.8, 2.4, 1.1, 0.9, (tone, px) => (px > x + 1.4 ? "#2f3a48" : ramp(i % 2 ? "#7fa8bc" : "#c97a5a")[tone]))),
      ball(13, 3.6, 15, 1.5, 1.5, 1.5, flat("#ff9a1a")),
      beam([1.4, 0, 6], [-7, 0, 6.4], 0.9, 0.9, flat("#3d4650")),
      beam([-4.4, 0, 6], [-6.4, 0, 12], 0.8, 0.7, flat("#3d4650")),
      ...mirrored((s) => beam([-5.4, s * 1.7, 6.6], [-11, s * 1.7, 5.4], 0.6, 0.6, flat("#3d4650"))),
      drum(1, [-3.4, 0, 6], 2.2, 1.2, 2, flat(CHROME)),
      side([[-9, 11.4], [-2, 11.4], [-2.6, 13], [-9.4, 13.2]], -2.2, 2.2, flat("#6e4526")),
      ...mirrored((s) => beam([1, s * 4.6, 13.4], [-0.6, s * 5, 17.6], 0.6, 0.6, flat("#3d4650"))),
      box(-1.4, 0, -5.8, 5.8, 17, 18.2, (tone, x, y) => (Math.abs(y) > 3.6 ? DARK : ramp(CHROME)[tone])),
      drum(1, [-11, 0, 5.4], 6.6, -1.5, 1.5, flat(color), { cut: [plane(0.45, 0, -1, -13.6)] }),
      box(-17, -16, -1, 1, 7, 8.6, glow(TAIL)),
      ...mirrored((s) => lamp(15.8, s * 5.4, 7.4, 1.4)),
    ];
  },
};

const rover = {
  name: "Moon buggy",
  puff: "ash",
  bumps: 4,
  seat: { x: -1.4, z: 11.4 },
  exhaust: { x: -15, y: 0, z: 1.4 },
  box: { w: 70, h: 78, ox: 35, oy: 56 },
  foot: { x: 18, y: 10 },
  paints: ["#f08a3c", "#3d7bd9", "#4ab88a"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: -0.07 * turn, pitch: 0.05 * push }),
  solids: (color) => {
    const foil = (tone, x, y, z) => ramp((Math.floor(x * 0.8 + 40) + Math.floor(y * 0.7 + z + 40)) % 3 ? "#e8b53a" : "#f6dc8a")[tone];
    return [
      // wheels woven of wire
      ...[13, -13].flatMap((x) => mirrored((s) => wheel(x, s * 9, 6.2, 4, { tyre: "#aab0be", rim: "#5d6170", spokes: 6, lugs: 12, rimSize: 0.42 }))),
      ...[13, -13].flatMap((x) => mirrored((s) => drum(1, [x, 0, 6.2], 7.8, s > 0 ? 6.6 : -11.4, s > 0 ? 11.4 : -6.6, flat(color), { cut: [plane(0, 0, -1, -10)] }))),
      box(-17, 17, -5.4, 5.4, 6, 8, flat("#e8ebf2")),
      ...[13, -13].map((x) => beam([x, -8, 6.4], [x, 8, 6.4], 0.9, 0.9, flat("#8a8e9c"))),
      box(8, 16.4, -4.6, 4.6, 8, 12, foil),
      box(-17, -9, -5, 5, 8, 13, foil),
      box(-16, -10, -3.6, 1, 13, 15.6, flat("#e8ebf2")),
      ...seatOf(-1.4, 11.4, "#f4f6fb", 5.4),
      box(4, 6, -2.4, 2.4, 8, 14, flat("#aab0be")),
      ball(4.6, 0, 14.6, 1.3, 1.3, 1.3, flat("#e2443f")),
      // the dish that talks to the Earth
      beam([14.4, -4, 11], [14.4, -4, 25], 0.6, 0.5, flat("#e8ebf2")),
      ball(14, -4, 27.4, 2.2, 5.4, 5, (tone, x, y, z) => (x > 14 ? (Math.hypot(y + 4, z - 27.4) < 1.4 ? "#e2443f" : ramp("#d9dde8")[tone]) : ramp("#f4f6fb")[tone])),
      beam([-15.4, 4, 12], [-17, 4.6, 32], 0.4, 0.3, flat("#e8ebf2")),
      ball(-17, 4.6, 32.6, 1, 1, 1, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffd0c8" : "#e2443f")),
      ...mirrored((s) => box(16.4, 17.6, s * 3.4 - 1.1, s * 3.4 + 1.1, 9, 11, glow(LAMP))),
    ];
  },
};

const crawler = {
  name: "Mine crawler",
  puff: "ash",
  seat: { x: -5, z: 11.4 },
  exhaust: { x: -14, y: 5, z: 15 },
  box: { w: 74, h: 76, ox: 36, oy: 52 },
  foot: { x: 16, y: 10 },
  paints: ["#eab83a", "#5fb8a8", "#d07a3a"],
  tilt: (picture, { push = 0 } = {}) => ({ pitch: 0.05 * push }),
  solids: (color) => {
    const plate = striped(color, 0, 9, 1);
    return [
      ...mirrored((s) => track([[-15, 3.4], [-12, 0], [10, 0], [14.4, 3.6], [12, 7.4], [-13, 7.4]], s > 0 ? 5.4 : -10.4, s > 0 ? 10.4 : -5.4, "#2a2430")),
      ...mirrored((s) => [-9.6, -2.6, 4.4, 10].map((x) => drum(1, [x, 0, 3.6], 2.2, s > 0 ? 9.6 : -10.8, s > 0 ? 10.8 : -9.6, flat("#8a7f94")))).flat(),
      box(-13, 11, -5.6, 5.6, 4, 9, flat("#443b50")),
      ...mirrored((s) => box(-14, 12, s > 0 ? 5 : -10.6, s > 0 ? 10.6 : -5, 7.6, 8.8, (tone, x) => (Math.floor(x + 40) % 4 < 2 && tone > 3 ? ramp("#443b50")[tone] : plate(tone, x, 0, 8)))),
      side([[1, 8.6], [11, 8.6], [11.6, 11], [6, 14.4], [1, 15]], -5.4, 5.4, (tone, x, y, z, n) => (n[0] > 0.4 && z < 11.6 && Math.floor(y + 20) % 2 ? "#443b50" : plate(tone, x, y, z))),
      box(-14, -9, -6, 6, 8.6, 14, plate),
      drum(2, [-12, 5, 0], 1.2, 12, 17, flat("#443b50")),
      ...seatOf(-5, 11.4, "#4a3026"),
      // two claws on arms, folded in front
      ...mirrored((s) => beam([8, s * 6.6, 11], [14.4, s * 7.4, 13], 1.7, 1.5, flat("#6b6276"))),
      ...mirrored((s) => beam([14.4, s * 7.4, 13], [18, s * 6.4, 7.4], 1.5, 1.3, flat("#6b6276"))),
      ...mirrored((s) => beam([17.6, s * 6.4, 8], [22, s * 8.4, 5], 1.6, 0.6, flat("#c98a3a"))),
      ...mirrored((s) => beam([17.6, s * 6.4, 8], [22, s * 4.4, 5], 1.6, 0.6, flat("#c98a3a"))),
      ...mirrored((s) => ball(14.4, s * 7.4, 13, 2, 2, 2, plate)),
      // the big lamp on its mast: the dark is what they fear down here
      beam([-9.6, -4.4, 13], [-9.6, -4.4, 31], 0.8, 0.7, flat("#443b50")),
      drum(0, [0, -4.4, 32], 3.2, -10.6, -6.6, (tone, x, y, z) => (x > -7.2 ? (Math.hypot(y + 4.4, z - 32) < 2.4 ? "#fff1c0" : "#ffbf5f") : ramp("#8a7f94")[tone])),
      ...mirrored((s) => box(-14.8, -13.8, s * 4.4 - 1, s * 4.4 + 1, 10, 12, glow(TAIL))),
    ];
  },
};

// Two hoops of the other side, and a cushion that stays level between them.
const loop = {
  name: "Loop wheel",
  lamp: false,
  halo: "#ffb8ea", // the light it throws under itself in the dark
  shines: ["#ffcf4d", "#ff7ac0", "#8affea"],
  puff: "ion",
  seat: { x: -1, z: 8.4, bias: 3.4 },
  exhaust: { x: -6, y: 0, z: 1 },
  box: { w: 72, h: 76, ox: 36, oy: 54 },
  foot: { x: 10, y: 8 },
  paints: ["#ffcf4d", "#ff7ac0", "#8affea"],
  tilt: (picture, { turn = 0 } = {}) => ({ roll: 0.2 * turn }),
  solids: (color) => {
    const [r, high, parts] = [18, 18.4, 20];
    const at = (i) => [Math.cos((i / parts) * TAU) * r, high + Math.sin((i / parts) * TAU) * r];
    return [
      ...mirrored((s) => Array.from({ length: parts }, (_, i) => {
        const [[ax, az], [bx, bz]] = [at(i), at(i + 1.08)];
        return beam([ax, s * 7, az], [bx, s * 7, bz], 1.05, 1.05, (tone, x, y, z, n, frame) => ((i + frame) % 3 === 0 ? color : ramp("#f7f0ff")[tone]), { group: `hoop${s}` });
      })).flat(),
      ...[-0.36, -0.25, -0.14].map((turn) => {
        const [x, z] = [Math.cos(turn * TAU) * r, high + Math.sin(turn * TAU) * r];
        return beam([x, -6.4, z], [x, 6.4, z], 0.8, 0.8, flat("#b6a0e4"));
      }),
      ball(-1, 0, 6.4, 6.4, 5, 2.4, (tone, x, y, z) => ramp(z > 7 ? "#d8559e" : "#5b3a8c")[tone]),
      ...mirrored((s) => beam([-1, s * 4.4, 5.6], [-1, s * 6.6, 2.4], 0.7, 0.6, glow("#8affea"))),
      // the spark it follows
      ball(8.4, 0, 14, 1.7, 1.7, 1.7, (tone, x, y, z, n, frame) => (frame === 2 ? "#ffffff" : color)),
      beam([6.4, -4.6, 13], [6.4, 4.6, 13], 0.6, 0.6, flat("#f7f0ff")),
    ];
  },
};

// ---------------------------------------------------------------- in the air

const hovercar = {
  name: "Hover car",
  under: "#6ff0dc",
  puff: "spark",
  flies: 5,
  seat: { x: -1.6, z: 7.4 },
  exhaust: { x: -20, y: 0, z: 5 },
  box: { w: 66, h: 64, ox: 33, oy: 44 },
  foot: { x: 19, y: 8 },
  paints: ["#c23a8a", "#3f4fc0", "#2f8a9a", "#d98a2a"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: 0.14 * turn, pitch: -0.05 * push }),
  solids: (color) => {
    const line = color === "#c23a8a" ? "#6ff0dc" : color === "#2f8a9a" ? "#ff5fa2" : "#8ff8ea";
    const body = flat(color);
    return [
      side([[-19, 4], [-14, 2], [12, 2], [21, 4.6], [19, 7], [6, 9.4], [6, 7]], -7.4, 7.4, (tone, x, y, z, n) => (n[0] > 0.3 && Math.abs(y) > 3.4 && z < 6.8 ? "#eafffb" : n[2] < -0.3 ? line : body(tone))),
      side([[4.6, 7], [20, 5.4], [18.4, 7.4], [9, 10.4], [4.6, 10.8]], -5.4, 5.4, (tone, x, y, z, n) => (n[2] > 0.5 && Math.abs(y) < 1 ? line : body(tone))),
      ...mirrored((s) => side([[-19, 4], [6, 4], [8, 6], [5, 10.4], [-19, 11]], s > 0 ? 5.6 : -8, s > 0 ? 8 : -5.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.abs(z - 6.6) < 0.8 ? line : body(tone)))),
      box(-20, -6.6, -6, 6, 4, 10.4, (tone, x, y, z, n) => (n[0] < -0.6 ? (Math.abs(y) < 4.4 && z > 5.6 && z < 8.6 ? "#ffd0e4" : "#17142a") : n[2] > 0.6 && Math.floor(x + 40) % 3 === 0 ? "#17142a" : ramp(color)[tone === 4 ? 3 : tone])),
      // fins, as cars had when the future was still to come
      ...mirrored((s) => slab([[-21, s * 7.4, 10], [-11, s * 7, 10.4], [-20, s * 7.8, 17]], 1.3, (tone, x, y, z, n) => (z > 15 ? line : body(tone)))),
      ...seatOf(-1.6, 7.4, "#eafffb"),
      side([[6, 10.4], [9.4, 9.4], [4.4, 16.4], [3.4, 16.4]], -6.4, 6.4, glow("#8ff8ea"), { glass: "#8ff8ea" }),
      box(4, 5, -2.6, 2.6, 11, 12.4, flat("#17142a")),
      // what it stands on
      ...[11, -12].flatMap((x) => mirrored((s) => drum(2, [x, s * 4.8, 0], 3, 0, 2.4, (tone, px, py, z, n, frame) => (z < 1 || frame === 1 ? "#eafffb" : line)))),
      ...mirrored((s) => beam([-20, s * 3, 6.8], [-24.6, s * 3, 6.4], 1.7, 0.4, (tone, x, y, z, n, frame) => [line, "#eafffb", "#ff5fa2"][frame])),
    ];
  },
};

const hoverboard = {
  name: "Hoverboard",
  under: "#ff5fa2",
  lamp: false,
  puff: "spark",
  flies: 4,
  pose: "stand",
  seat: { x: -0.6, z: 3 },
  exhaust: { x: -12, y: 0, z: 2 },
  box: { w: 48, h: 56, ox: 24, oy: 42 },
  foot: { x: 11, y: 4 },
  paints: ["#ff5fa2", "#6ff0dc", "#ffcf4d"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: 0.26 * turn, pitch: 0.1 * push }),
  solids: (color) => [
    above([[-11.4, -2.4], [-13, 0], [-11.4, 2.4], [-8, 3.8], [8, 3.8], [11.4, 2.4], [13, 0], [11.4, -2.4], [8, -3.8], [-8, -3.8]], 1.6, 3, (tone, x, y, z, n) => (n[2] > 0.6 ? (Math.abs(Math.abs(x) - 6) < 1 ? "#eafffb" : Math.abs(y) < 0.7 ? "#17142a" : ramp(color)[tone === 4 ? 3 : tone]) : "#eafffb")),
    side([[11, 1.8], [13, 1.8], [15.4, 4.4], [14.4, 4.8]], -1.8, 1.8, flat(color)),
    side([[-11, 1.8], [-13, 1.8], [-14.6, 3.8], [-13.6, 4.2]], -1.8, 1.8, flat(color)),
    ...[7.4, -7.4].map((x) => drum(2, [x, 0, 0], 2.8, 0, 1.7, (tone, px, py, z, n, frame) => (frame === 1 ? "#eafffb" : "#6ff0dc"))),
    beam([-13, 0, 2.2], [-17, 0, 2], 1.2, 0.3, (tone, x, y, z, n, frame) => ["#6ff0dc", "#eafffb", "#ff5fa2"][frame]),
  ],
};

// 0 stands · 1 crouches · 2 to 4 its flame · 5 comes down, legs out
const hopper = {
  name: "Jet hopper",
  halo: "#a8dcff",
  puff: "ion",
  stomp: true,
  lamp: false,
  cycle: 6,
  picture: (v) => (v.z > 0 ? (v.rises ? 2 + (Math.floor(v.beat * 9) % 3) : 5) : v.crouch ? 1 : 0),
  flies: 0,
  seat: { x: -1, z: 16.4 },
  bob: (picture) => (picture === 1 ? -3 : 0),
  exhaust: { x: 0, y: 0, z: 1 },
  box: { w: 60, h: 76, ox: 30, oy: 54 },
  foot: { x: 10, y: 9 },
  paints: ["#f08a3c", "#3d7bd9", "#d9506a"],
  tilt: (picture, { fast = 0, turn = 0 } = {}) => (picture > 1 ? { pitch: picture === 5 ? 0.1 * fast : -0.16 * fast, roll: 0.1 * turn } : null),
  solids: (color, picture) => {
    const down = picture === 1 ? -3 : 0;
    const air = picture > 1 && picture < 5;
    const legs = Array.from({ length: 4 }, (_, i) => {
      const a = (i / 4 + 0.125) * TAU;
      const [cx, cy] = [Math.cos(a), Math.sin(a)];
      const reach = air ? 8 : picture === 5 ? 9.6 : picture === 1 ? 12.6 : 11;
      const foot = [cx * reach, cy * reach, air ? 5 : 0.8];
      const hip = [cx * 5, cy * 5, 11 + down];
      const knee = [(hip[0] + foot[0]) / 2 + cx * 2.4, (hip[1] + foot[1]) / 2 + cy * 2.4, (hip[2] + foot[2]) / 2 + 2];
      return [beam(hip, knee, 0.9, 0.8, flat("#aab0be")), beam(knee, foot, 0.7, 0.6, flat("#e8ebf2")), drum(2, [foot[0], foot[1], 0], 2.2, foot[2] - 0.8, foot[2] + 0.4, flat("#d9a13a"))];
    }).flat();
    return [
      ...legs,
      ball(0, 0, 10.6 + down, 8.4, 6.8, 5.4, (tone, x, y, z) => (Math.abs(z - down - 10.6) < 1.2 ? ramp(color)[tone] : ramp("#e8ebf2")[tone])),
      drum(2, [0, 0, 0], 3.4, 4 + down, 6.6 + down, flat("#5d6170")),
      ...(air ? [drum(2, [0, 0, 0], 2.6, 0.4, 4, (tone, x, y, z) => (z > 2.4 ? "#ffffff" : "#8fe3ff")), beam([0, 0, 1.4], [0, 0, [-6, -8, -7][picture - 2]], 2.3, 0.3, (tone, x, y, z) => (z > -1 ? "#c8f4ff" : z > -4 ? "#8fe3ff" : "#5fc0ee"))] : []),
      // tanks on both sides, a saddle on top, a round window in front
      ...mirrored((s) => drum(0, [0, s * 7.2, 11.4 + down], 2.4, -6.4, 3, (tone, x) => ramp(Math.abs(x + 1.6) < 1 ? "#e8ebf2" : color)[tone])),
      ...mirrored((s) => ball(3, s * 7.2, 11.4 + down, 2.2, 2.3, 2.3, flat("#e8ebf2"))),
      ...mirrored((s) => lamp(5.2, s * 7, 11.6 + down, 1.7)),
      ball(6.6, 0, 11.6 + down, 2.4, 3.2, 2.6, (tone, x, y, z) => (Math.floor(y + z + 40) % 5 === 0 ? "#dff8ff" : "#4f9fd0")),
      ...seatOf(-1, 16.4 + down, "#3a4a6a", 2.8),
      beam([5, 0, 14 + down], [5.6, 0, 20 + down], 0.7, 0.6, flat("#aab0be")),
      beam([5.6, -4, 20 + down], [5.6, 4, 20 + down], 0.7, 0.7, (tone, x, y) => (Math.abs(y) > 2.4 ? DARK : ramp("#aab0be")[tone])),
      beam([-6, 0, 14 + down], [-8, 0, 25 + down], 0.4, 0.3, flat("#aab0be")),
      ball(-8, 0, 25.6 + down, 1, 1, 1, glow("#e2443f")),
    ];
  },
};

// A ray that swims through the air. Its wings beat with time (v.beat), not with the ground.
const ray = {
  name: "Sky ray",
  under: "#8affea",
  lamp: false,
  puff: "ion",
  cycle: LEG_PICTURES,
  picture: (v) => Math.floor((v.beat ?? 0) * LEG_PICTURES) % LEG_PICTURES,
  flies: 8,
  seat: { x: -1.6, z: 7.6 },
  bob: (picture) => Math.sin(((picture + 0.5) / LEG_PICTURES) * TAU + 2) * 0.9,
  exhaust: { x: -18, y: 0, z: 4 },
  box: { w: 88, h: 78, ox: 44, oy: 50 },
  foot: { x: 14, y: 15 },
  paints: ["#6a3fb0", "#1f8f9a", "#c8508f"],
  tilt: (picture, { turn = 0, push = 0 } = {}) => ({ roll: 0.24 * turn, pitch: 0.06 * push }),
  solids: (color, picture) => {
    const at = (picture + 0.5) / LEG_PICTURES;
    const bob = Math.sin(at * TAU + 2) * 0.9;
    const mid = Math.sin(at * TAU) * 3.4 + 0.6;
    const tip = Math.sin((at - 0.14) * TAU) * 7.4 + 0.8;
    const z = 5 + bob;
    const skin = (tone, x, y, pz, n) => {
      const spots = [[2, 9], [-4, 11.4], [-1, 14.6], [6, 6.6]].some(([sx, sy]) => Math.hypot(x - sx, (Math.abs(y) - sy) * 0.9) < 1.15);
      if (n[2] > 0 && spots) return "#8affea";
      return n[2] < 0 ? "#e0d4fa" : ramp(color)[Math.abs(y) > 15.6 ? Math.min(5, tone + 1) : tone];
    };
    return [
      ...mirrored((s) => slab([[10, s * 3, z], [-9, s * 3, z], [-6.6, s * 11.4, z + mid], [5.4, s * 11.4, z + mid]], 1.7, skin, { group: "wing" })),
      ...mirrored((s) => slab([[5.8, s * 11, z + mid], [-6.8, s * 11, z + mid], [-7.4, s * 20.4, z + tip]], 1.3, skin, { group: "wing" })),
      ball(0, 0, z + 0.2, 12.4, 5.4, 3, skin, { group: "wing" }),
      // the lobes at its mouth, its eyes, the long tail with a light
      ...mirrored((s) => beam([10.4, s * 2.6, z], [15.4, s * 3.4, z - 1], 1.3, 0.8, flat(color))),
      ...mirrored((s) => ball(8.4, s * 4.4, z + 1.2, 1.3, 1.1, 1.2, (tone, x) => (x > 8.6 ? "#16121f" : "#ffcf4d"))),
      beam([-11, 0, z], [-19, 0, z + Math.sin((at - 0.3) * TAU) * 2], 1.2, 0.7, flat(color)),
      beam([-18.6, 0, z + Math.sin((at - 0.3) * TAU) * 2], [-27, 0, z + Math.sin((at - 0.5) * TAU) * 3.4], 0.7, 0.4, flat("#8f62c9")),
      ball(-27.4, 0, z + Math.sin((at - 0.5) * TAU) * 3.4, 1.5, 1.5, 1.5, glow("#ffcf4d")),
      box(-5.4, 2.4, -3, 3, z + 1.4, z + 3.2, (tone, x, y) => (Math.abs(y) > 2.2 ? "#ffcf4d" : ramp("#ff7ac0")[tone])),
      ...mirrored((s) => beam([2, s * 2, z + 3], [9, s * 3.4, z + 2], 0.4, 0.4, glow("#ffcf4d"))),
    ];
  },
};

// ---------------------------------------------------------------- on the water

const planes = (much) => (picture, { turn = 0, fast = 0 } = {}) => ({ roll: much * turn, pitch: 0.11 * fast });
// A hull open on top: bottom, two sides, a deck in front, a board behind. wide: half its width · deep: how high it stands.
export function hull({ long = 18, nose = 21, wide = 7.4, high = 7.4, bottom, sides, deck, inside = "#a8804a" }) {
  return [
    above([[-long, wide - 2.2], [5, wide - 1.6], [nose - 4, 1], [nose - 4, -1], [5, 1.6 - wide], [-long, 2.2 - wide]], 0, 2.8, (tone, x, y, z, n) => (n[2] > 0.6 ? ramp(Math.floor(y + 40) % 3 === 0 ? "#7a5a34" : inside)[tone === 4 ? 3 : tone] : ramp(bottom)[tone]), { group: "hull" }),
    ...mirrored((s) => above([[-long, s * (wide - 1.5)], [-long, s * (wide - 0.3)], [-6, s * wide], [5, s * wide], [5, s * (wide - 1.4)]], 1.4, high, sides, { group: "hull" })),
    above([[4.6, wide], [11, wide - 2], [nose - 2, 2.4], [nose, 0.5], [nose, -0.5], [nose - 2, -2.4], [11, 2 - wide], [4.6, -wide]], 1.4, high, (tone, x, y, z, n) => (n[2] > 0.6 ? deck : sides)(tone, x, y, z, n), { group: "hull" }),
    box(-long - 1, -long + 0.8, 0.6 - wide, wide - 0.6, 1.4, high, sides, { group: "hull" }),
  ];
}
const boat = {
  name: "Motorboat",
  lantern: { x: 14, z: 10 },
  puff: "spray",
  floats: true,
  seat: { x: -5.4, z: 6.6 },
  exhaust: { x: -20, y: 0, z: 1 },
  box: { w: 72, h: 68, ox: 36, oy: 44 },
  foot: { x: 20, y: 8 },
  tilt: planes(0.2),
  looks: {
    meadow: {
      name: "Wooden runabout",
      paints: ["#9a4f26", "#5a7a3a", "#3f6fa0"],
      solids: (color) => [
        ...hull({
          bottom: "#f0e2c4",
          inside: "#c08a4c",
          sides: (tone, x, y, z) => (z > 6.4 ? ramp("#f6ecd0") : z < 2.4 ? ramp("#f0e2c4") : ramp(color))[tone],
          deck: (tone, x, y) => ramp(Math.floor(y + 40) % 2 === 0 ? "#b9692e" : "#a8582a")[tone],
        }),
        ...seatOf(-5.4, 6.6, "#d9c7a2", 4.6),
        box(-15.6, -11.6, -5, 5, 2.8, 5.4, flat("#d9c7a2")),
        side([[4.6, 7.4], [7.4, 7.4], [3.4, 13.4], [2.4, 13.4]], -5.6, 5.6, glow("#bfe6f5"), { glass: "#bfe6f5" }),
        box(3.6, 5, -5.8, 5.8, 7, 8.2, flat(CHROME)),
        ball(1, -0.4, 10, 0.9, 2.6, 1.8, flat("#5a3626")),
        beam([19, 0, 7.4], [18, 0, 11.6], 0.5, 0.4, flat(CHROME)),
        slab([[-19.4, 0, 8], [-19.4, 0, 16.4], [-19, 0, 16.4], [-19, 0, 8]], 0.7, flat("#f6ecd0")),
        slab([[-19.4, 0, 16.4], [-19.4, 0, 12], [-25, 0, 12.6], [-25, 0, 16.8]], 0.8, (tone, x, y, z) => (z > 14.6 ? "#e2443f" : "#f6ecd0")),
      ],
    },
    harbor: {
      name: "Harbour launch",
      paints: ["#f2f7f8", "#ff9a1a", "#2f5fb3"],
      solids: (color) => {
        const band = color === "#f2f7f8" ? "#c8402e" : "#f2f7f8";
        return [
          ...hull({
            high: 7,
            bottom: "#c8402e",
            inside: "#a9b2b8",
            sides: (tone, x, y, z) => (z > 5 && z < 6 ? band : z < 2.2 ? ramp("#c8402e")[tone] : ramp(color)[tone]),
            deck: (tone, x, y) => (Math.abs(y) > 5 - (x - 5) * 0.2 ? ramp("#d5dde0")[tone] : ramp("#2f8f8a")[tone]),
          }),
          // fat fenders all along
          ...mirrored((s) => beam([-18, s * 7, 6.4], [5, s * 7.6, 6.4], 1.3, 1.3, striped("#f28a2a", 0, 6, 1))),
          ...mirrored((s) => beam([5, s * 7.6, 6.4], [19.6, s * 1.4, 7], 1.3, 1.1, striped("#f28a2a", 0, 6, 1))),
          ...seatOf(-5.4, 6.6, "#2f3a48", 3),
          box(0.6, 4, -3, 3, 2.8, 11, (tone, x, y, z, n) => (n[0] < -0.5 && z > 8 ? "#8fe3ff" : ramp("#f2f7f8")[tone])),
          side([[2.4, 11], [4, 11], [2.6, 16], [1.6, 16]], -3.4, 3.4, glow("#bfe6f5"), { glass: "#bfe6f5" }),
          ball(0, 0, 11, 0.8, 2.2, 1.6, flat("#2f3a48")),
          // two outboards, a lifebelt, a lamp
          ...mirrored((s) => box(-22, -17.6, s * 3 - 1.8, s * 3 + 1.8, 2, 10.4, (tone, x, y, z) => ramp(z > 7.4 ? "#ffcf4d" : "#2f3a48")[tone])),
          drum(0, [0, 0, 6.4], 3, 9.4, 11, (tone, x, y, z) => (Math.floor((Math.atan2(z - 6.4, y) / TAU + 1) * 8) % 2 ? "#ffffff" : "#e2443f"), { hole: (x, y, z) => Math.hypot(y, z - 6.4) < 1.4 }),
          beam([-14, -5, 6], [-14, -5, 20], 0.5, 0.5, flat("#d5dde0")),
          ball(-14, -5, 20.6, 1.1, 1.1, 1.1, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffffff" : "#3fdf8a")),
        ];
      },
    },
    sand: {
      name: "Painted felucca",
      paints: ["#2d8f9a", "#c8553a", "#7a4a8a"],
      solids: (color) => {
        const zig = (tone, x, y, z) => (z > 5.4 ? ((Math.floor((x + 60) / 2) + Math.floor(z)) % 2 ? "#f1c25a" : "#b5432f") : z < 2.2 ? ramp("#7a4a26")[tone] : ramp(color)[tone]);
        return [
          ...hull({ long: 17, nose: 19, high: 7.4, bottom: "#7a4a26", inside: "#c99f5e", sides: zig, deck: (tone, x, y) => ramp(Math.floor(x + 40) % 3 === 0 ? "#a8703a" : "#c99f5e")[tone] }),
          // the bow and the stern curl up and look at you
          beam([17, 0, 5], [23, 0, 13], 1.8, 1, zig),
          ball(23.4, 0, 14, 1.8, 1.4, 1.8, flat("#f1c25a")),
          beam([-17, 0, 6], [-21, 0, 12], 1.6, 0.9, zig),
          ...mirrored((s) => ball(16.6, s * 3, 5.4, 1.6, 0.9, 1.2, (tone, x) => (Math.abs(x - 16.8) < 0.8 ? "#16121f" : "#ffffff"))),
          box(-15, -11, -5.4, 5.4, 3, 6, (tone, x, y, z) => ramp(Math.floor(y + 40) % 4 < 2 ? "#b5432f" : "#e6cd9a")[tone]),
          ...seatOf(-5.4, 6.6, "#b5432f", 4),
          drum(1, [6, 0, 9], 1.9, -4, 4, striped("#d9b97e", 1, 3, 1)),
          drum(2, [11, 0, 0], 2.2, 7, 11, flat("#a3502a")),
          beam([0.6, 0, 3], [1, 0, 11], 0.6, 0.6, flat("#7a4a26")),
          ball(1, 0, 11.4, 0.9, 2.6, 1.6, flat("#7a4a26")),
          // a cloth against the sun behind the seat
          ...mirrored((s) => beam([-16, s * 5.6, 7], [-16, s * 5.6, 30], 0.5, 0.5, flat("#7a4a26"))),
          slab([[-18, -6.6, 29], [-18, 6.6, 29], [-10, 6.6, 31.4], [-10, -6.6, 31.4]], 1.1, (tone, x, y, z, n) => (Math.floor((y + 40) / 3) % 2 ? ramp("#f2e2bc")[tone] : ramp(color)[tone])),
          box(-19.4, -17.6, -2, 2, 1, 8, flat("#5a4a3a")),
        ];
      },
    },
  },
};

const jetski = {
  name: "Water scooter",
  lamp: false,
  lantern: { x: 11, z: 10 },
  floats: true,
  puff: "spray",
  seat: { x: -4, z: 8.8 },
  exhaust: { x: -15, y: 0, z: 2 },
  box: { w: 58, h: 62, ox: 29, oy: 42 },
  foot: { x: 14, y: 6 },
  paints: ["#ffcf2a", "#ff5a4a", "#3ac0b8"],
  tilt: (picture, { turn = 0, fast = 0 } = {}) => ({ roll: 0.3 * turn, pitch: 0.14 * fast }),
  solids: (color) => {
    const body = flat(color);
    return [
      above([[-14, 4.2], [4, 5], [13, 1.6], [15, 0], [13, -1.6], [4, -5], [-14, -4.2]], 0, 3.4, (tone, x, y, z, n) => (n[2] > 0.6 ? ramp("#2f3a48")[tone] : ramp("#f2f7f8")[tone])),
      side([[-13, 3.2], [9, 3.2], [15.4, 4.4], [11, 7.4], [5, 11], [0, 9.8], [-1, 6.4], [-13, 6.4]], -3, 3, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.abs(z - 5 - x * 0.1) < 0.8 ? "#2f3a48" : body(tone))),
      ...mirrored((s) => side([[0, 3], [12, 3.2], [9, 6], [2, 7.4]], s > 0 ? 2.8 : -4.4, s > 0 ? 4.4 : -2.8, flat("#f2f7f8"))),
      side([[-13.6, 6], [-1, 6], [-1.6, 9], [-8, 9.4], [-13, 8]], -2.4, 2.4, flat("#2f3a48")),
      box(1.6, 2.8, -5, 5, 12.6, 13.8, (tone, x, y) => (Math.abs(y) > 3 ? DARK : ramp(CHROME)[tone])),
      beam([5, 0, 10], [2, 0, 13], 1.2, 0.9, body),
      side([[6.4, 9.6], [8.4, 8.6], [5, 13.6], [4.2, 13.4]], -2.4, 2.4, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      drum(0, [0, 0, 2.6], 1.7, -16, -13, flat("#2f3a48")),
    ];
  },
};

export const RIDE_ART = { pickup, horse, buggy, camel, snowmobile, dogsled, hovercar, hoverboard, steamcar, walker, trike, jetski, rover, hopper, crawler, beetle, ray, loop, boat };

const known = new Map();
/** The model of a ride. look: "<place>:<paint's number>". */
export function rideModel(kind, look = "meadow:0") {
  const key = `${kind}:${look}`;
  if (!known.has(key)) {
    const [place, paint] = look.split(":");
    const art = RIDE_ART[kind];
    const base = { ...art, ...(art.looks?.[place] ?? art.looks?.meadow ?? {}) };
    const color = base.paints[(Number(paint) || 0) % base.paints.length];
    known.set(key, { ...base, solids: (picture) => base.solids(color, picture, place) });
  }
  return known.get(key);
}
