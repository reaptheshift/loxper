// Loxper world: the ways between the places, travelled. createJourney() takes the legs of a trip (world-map.js) and gives a
// crossing for each: by road, up the mountain, over the sea, by train, by rocket, through a cave, a mine or a portal. The
// first place slowly turns into the next (the pictures: journey-art.js). Whoever goes there themselves steers the whole
// crossing; a place picked on the map is reached in a few seconds. It also covers the moment the new city is made in.
// Pure: no DOM; the same seed and the same keys give the same trip.
//
// The page draws layers(), back to front (each picture kept by its key; `alpha`: how much of it is seen; some lie just
// outside the view, so they are painted before they're needed), then drawables(t), all in the view's px. Nothing important
// happens in the first half second. At the end of the last leg the picture opens like blinds: opening() and slats().

import { routeOf } from "./world-map.js";
import { OUTLINE, box, createRandom, gridSurface, hashString, mix, noise, offsetSurface, outlinedText, text, textWidth, withAlpha } from "./world-art.js";
import { ball, blit, halo, hexOf } from "./pixel-kit.js";
import { rocket } from "./passage-art.js";
import {
  BOAT_LAMPS, ROOF, SCENERY, boatOf, burst, cageBars, carriage, clamp, comet, dolphin, ease, floating, flyingFish, glideOf, globe, gull, handLantern, inTheWay, jelly, looseCube, looseDoor, lowBeam, mineCart, mineOf, otherRocket, padOf, piecesOf, pitCage, railOf, saucer,
  signalBridge, spaceStation, spark, splash, stamp, torchSkier, trackOf, viewOf, wipeOf,
} from "./journey-art.js";
import { beamPicture, darkOn, glitterPicture, gradeOn, lightOn, poolPicture, softer } from "./journey-light.js";
import { travelsOn } from "./world-ways.js";
import { DRIVE, createVehicle, stepVehicle, turnTo, vehicleDrawables } from "./vehicles.js";
import { LENGTH, SHAPE, TRAFFIC_KINDS, trafficDrawables } from "./traffic-art.js";
import { trafficVehicle } from "./traffic.js";
import { RIDE_ART } from "./ride-art.js";
import { idleStep, paintCharacter } from "./player-art.js";
import { dress } from "./folk-wear.js";
import { animalGlow, animalPicture } from "./animal-art.js";

// How long a leg lasts (s): the whole crossing, steered, and the short one.
const FULL = { road: 16, climb: 18, sea: 18, rail: 15, rocket: 20, cave: 16, mine: 17, portal: 14 };
const SHORT = 2.4;
const SOON = 0.7; // s: this far ahead the pictures are painted
const STILL = 1.1;
const ABOARD = 13; // on the ferry there's nothing to steer
const OPENS = 0.35; // s: at the end of the last leg
const CURTAIN = 0.2; // s: from one leg to the next
const SLAT = 16; // px
const HURRY = 1.5; // Shift
// How far the nearest layer travels (px): the whole crossing, the short one.
const FAR = { road: [3300, 760], climb: [2300, 620], sea: [2700, 700], rail: [3300, 800], rocket: [3000, 1100], cave: [2300, 800], mine: [2700, 860], portal: [2100, 700] };
const WALKED = { climb: [1560, 400], cave: [1560, 400] };

// ================================================================ what every crossing has

const drawn = (p, key, x, y, sortY, { layer = 1, flip = false, alpha = 1 } = {}) => ({
  key: `trip:${key}${flip ? ":f" : ""}`, x: Math.round(x), y: Math.round(y), w: p.w, h: p.h, sortY, layer, alpha, flip,
  paint: (s) => blit(s, p.data, p.w, p.h, 0, 0, { flip }),
});
const moved = (list, dx, dy) => list.map((d) => ({
  ...d, x: d.x + dx, y: d.y + dy, sortY: d.sortY + dy,
  paint: d.key === null ? (s) => d.paint(offsetSurface(s, dx, dy)) : d.paint,
}));
// Somebody on foot: x is their middle, y their feet.
const person = (character, look, x, y, sortY = y, { layer = 1, lift = 0 } = {}) => ({ key: null, x: Math.round(x) - 8, y: Math.round(y - lift) - 23, w: 16, h: 24, sortY, layer, paint: (s) => paintCharacter(s, character, look, Math.round(x) - 8, Math.round(y - lift) - 23) });
// One of the world's animals, its feet at (x, y).
const beasts = new Map();
function beast(species, look, x, y, { layer = 1, flip = false, sortY = y } = {}) {
  const key = `${species}:${look.look ?? 0}:${look.pose ?? "stand"}:${look.frame ?? 0}`;
  if (!beasts.has(key)) beasts.set(key, animalPicture(species, look));
  const p = beasts.get(key);
  return { ...drawn(p, `beast:${key}`, x - p.w / 2, y - p.h + 2, sortY, { layer, flip }), shines: () => {
    if (!gleams.has(key)) gleams.set(key, animalGlow(species, look, { seen: true }));
    return gleams.get(key);
  } };
}
const gleams = new Map(); // what shines of them in the dark: a picture, or null

// ---------------------------------------------------------------- lamps

// Light itself: the hour doesn't fall on it.
const shine = (p, x, y, sortY, { layer = 1, flip = false, alpha = 1 } = {}) => ({ ...drawn(p, p.name, x, y, sortY, { layer, flip, alpha }), raw: true });
/** The light around a lamp at (x, y), as strong as it's dark there. */
const pool = (leg, x, y, r, color, sortY, { layer = 1, flat = 1, power = 1 } = {}) => (leg.dark() * power > 0.04 ? [shine(poolPicture(r, color, flat), x - r, y - r * flat, sortY, { layer, alpha: leg.dark() * power })] : []);
const [LAMP, WARM, STOP] = ["#fff1c0", "#ffc46b", "#ff5a4a"];
// Vehicles have their lamps, windows and lanterns lit by themselves once they know the hour (`glow`). Only the light on the
// road is ours: from the side it reaches further.
const lampsBy = (leg) => (leg.hour() === null ? {} : { time: { hour: leg.hour(), dark: leg.dark() } });
const withLamps = (leg, list) => (leg.hour() === null ? list : list.filter((d) => !(d.glow?.key ?? d.key)?.startsWith("vehicle-light")));
/** The lamps of what drives there: x, y: where it stands on the road, half: half its length, back: what it pulls. lit: false: a lantern, and no beam. */
function headlights(leg, { x, y, dir, half, back = 0, lit = true, long = 84, slope = 0 }) {
  const dark = leg.dark();
  if (dark < 0.05) return [];
  if (!lit) return pool(leg, x + dir * half * 0.6, y - 12, 26, WARM, y + 1);
  const nose = x + dir * (half - 3);
  return [
    shine(beamPicture(long, 34, LAMP, slope), dir > 0 ? nose : nose - long, y - 21 - Math.abs(slope) * long, 0, { layer: 0, flip: dir < 0, alpha: dark }),
    ...pool(leg, nose, y - 7, 9, LAMP, y + 1),
    ...pool(leg, x - dir * (half + back - 2), y - 8, 7, STOP, y + 1),
  ];
}
// A star that falls: every few seconds one, high up, where there's a sky.
const FALLS = 4.6;
function fallingStar(leg, t, horizon) {
  const n = Math.floor(t / FALLS);
  const life = (t - n * FALLS) / 0.7;
  if (life >= 1 || noise(n, leg.trip.seed, 90) < 0.3) return [];
  const { w, h } = leg.trip;
  const [x, y] = [w * (0.2 + noise(n, 1, 91) * 0.7) - life * 70, horizon * (0.04 + noise(n, 2, 91) * 0.24) + life * 26];
  return [{ key: null, raw: true, x: 0, y: 0, w, h, sortY: 0, layer: 0, paint(s) {
    for (let q = 0; q < 30 * Math.sin(life * Math.PI); q += 1) s.rect(Math.round(x + q), Math.round(y - q * 0.37), 1, 1, withAlpha(q < 3 ? "#ffffff" : "#bcd0ff", leg.dark() * (1 - q / 30)));
  } }];
}

// Things that lie or float on the way, each of them met once. where(one): its px in the view; by default X is a px of the
// nearest layer and y one of the view.
function trail(leg, list, where = (one) => ({ x: one.X - leg.cam(), y: one.y })) {
  const { trip } = leg;
  return {
    list,
    // box: the traveller's middle and half its size
    meet(box, events) {
      for (const one of list) {
        if (one.met) continue;
        const { x, y } = where(one);
        if (Math.abs(x - box.x) > box.rx + one.rx || Math.abs(y - box.y) > box.ry + one.ry) continue;
        one.met = leg.age();
        if (one.spark) (trip.found += 1), (trip.last = trip.total);
        else leg.bump();
        events.push({ type: one.spark ? "collect" : "bump", x: Math.round(x), y: Math.round(y), ...(one.spark ? { found: trip.found } : {}) });
      }
    },
    drawables(t, sortOf = (one, y) => y) {
      const out = [];
      for (const one of list) {
        const { x, y } = where(one);
        if (x < -80 || x > trip.w + 80 || y < -80 || y > trip.h + 80) continue;
        if (one.spark) {
          if (one.met === undefined) {
            const beat = one.X ?? one.at ?? one.Y;
            const frame = trip.still ? 0 : Math.floor(t * 6 + beat) & 3;
            out.push({ ...drawn(spark(leg.kind, frame), `spark:${leg.kind}:${frame}`, x - 7, y - 7 + (trip.still ? 0 : Math.round(Math.sin(t * 3 + beat) * 1.4)), sortOf(one, y)), raw: true });
          } else {
            const frame = Math.floor((leg.age() - one.met) * 12);
            if (frame < 5) out.push({ ...drawn(burst(leg.kind, frame), `burst:${leg.kind}:${frame}`, x - 14, y - 14, sortOf(one, y) + 30), raw: true });
          }
        } else if (one.draw) out.push(...[one.draw(x, y, t, one)].flat());
      }
      return out;
    },
  };
}
// Sparks in small rows and arcs: height(n) 0–1 says how high in the band a row lies.
function rows(leg, random, { from = 0.1, to = 0.9, every, band: [low, high], rx = 7, ry = 7, gap = 26, bend = 0.25 }) {
  const out = [];
  for (let X = leg.D * from; X < leg.D * to; X += every * (0.8 + random() * 0.4)) {
    const many = 3 + Math.floor(random() * 3);
    const [start, turn] = [random(), (random() - 0.5) * 2 * bend];
    for (let i = 0; i < many; i += 1) out.push({ spark: true, X: X + leg.anchor + i * gap, y: Math.round(low + (high - low) * clamp(start + Math.sin((i / many) * Math.PI) * turn)), rx, ry });
  }
  return out;
}

// A vehicle that really drives, in a strip of its own, while the view goes along with it: at says where on the screen it is.
function driven(leg, kind, { y, band = null, lean = 0.4, slope = 0 }) {
  const { trip, dir } = leg;
  const top = DRIVE[kind].top;
  let v = createVehicle(kind, { x: 0, y, dir: dir > 0 ? 0 : 4 });
  if (!trip.still) v = { ...v, vx: dir * top, speed: top };
  if (slope) turnTo(v, Math.atan2(-slope, dir));
  const blocked = band ? (x, yy) => yy < band[0] || yy > band[1] : () => false;
  return {
    at: { x: leg.anchor, y },
    speed: () => clamp(Math.hypot(v.vx ?? 0, v.vy ?? 0) / top),
    step(dt, input, dy = input.dy * lean) {
      v = stepVehicle(v, { dx: dir, dy: dy - slope, boost: input.boost }, dt, blocked, { load: trip.load.length });
      if (band) this.at.y = v.y;
    },
    drawables(t, place) {
      const own = moved(vehicleDrawables(v, { biome: place, t, rider: trip.rider(place), load: trip.load, reducedMotion: trip.still, ...lampsBy(leg) }), Math.round(this.at.x - v.x), Math.round(this.at.y - v.y));
      if (leg.hour() === null) return own;
      return [...withLamps(leg, own), ...headlights(leg, { ...this.at, dir, half: (LENGTH[kind] ?? 32) / 2, back: v.trailer ? 40 : 0, lit: RIDE_ART[kind]?.lamp !== false, slope })];
    },
  };
}
// Left and right on the screen, softly, and pushed back by a bump.
function sway(leg, reach, speed = 110) {
  let off = 0;
  let push = 0;
  return {
    knock: (by) => (push = by),
    step(dt, dx) {
      off = clamp(off + dx * speed * dt + push * dt, -reach, reach);
      if (!dx && !push) off -= off * Math.min(1, dt * 0.5);
      push = Math.abs(push) < 6 ? 0 : push * Math.exp(-dt * 5);
      return off;
    },
  };
}

// ================================================================ by road

const OFF_ROAD = new Set(["fishing", "sailing", "ferry", "flyer", "tram"]);
// Who is still on the road when the others sleep, and how much more room there is between them.
const LATE = Object.fromEntries(Object.entries({
  meadow: ["nightbus", "truck", "car", "bike", "milk"], sand: ["truck", "lantern", "bike", "car", "camels", "bike"], rust: ["truck", "tanker", "sweeper", "bus"], neon: ["taxi", "nightbus", "car", "bike", "sweeper", "van", "taxi"],
}).map(([place, kinds]) => [place, kinds.filter((kind) => SHAPE[kind])]));
const ROOM = { neon: 1, rust: 1.5 };
const LANTERNED = new Set(["cart", "sleigh", "camels", "beetle", "milk", "lantern"]);
const roadKinds = (place) => TRAFFIC_KINDS[place].filter((kind) => !OFF_ROAD.has(kind));

const RIDE = {
  road(leg) {
    const { trip, dir, env, D, anchor, places } = leg;
    const { w, h, seed, still } = trip;
    const { rt } = env;
    const kind = trip.vehicle;
    // everybody keeps to the right
    const lanes = dir > 0 ? { band: [35, 60], own: 58, along: [43, 58], towards: [25, 10] } : { band: [6, 29], own: 26, along: [10, 26], towards: [43, 58] };
    const own = driven(leg, kind, { y: rt + lanes.own, band: lanes.band.map((y) => rt + y) });
    const reach = sway(leg, w * 0.2);
    const random = createRandom(hashString(`${leg.route.id}|${seed}|ride`));
    // Who else is on the road. at: how far one has come when they are met; way: how fast they pass (1: they stand).
    const others = [];
    const late = (place) => leg.nightIn(place) > 0.6;
    const bag = { [places[0]]: [], [places[1]]: [] };
    const nextKind = (place) => {
      if (!bag[place].length) bag[place] = (late(place) && LATE[place] ? LATE[place] : [...roadKinds(place), "car", "bike"]).map((one) => [random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);
      return bag[place].pop();
    };
    const queue = (lane, y, way, first, gap) => {
      const ahead = way < 1; // they go the same way, so what they pull is met first
      for (let at = first; at < D + w; ) {
        const place = places[(dir > 0 ? at : D - at) < D / 2 ? 0 : 1];
        const one = nextKind(place);
        const { long, back } = SHAPE[one];
        const looks = { y: rt + y, ...((way > 1) === (dir > 0) ? { angle: Math.PI, heading: 4, view: 8 } : { angle: 0, heading: 0, view: 0 }) };
        const v = { ...trafficVehicle(place, one, `${seed}:${lane}:${others.length}`), ...looks, speed: still ? 0 : 90 };
        v.tail = v.tail?.map((car) => ({ ...car, ...looks }));
        if (ahead) at += back / way;
        others.push({ v, place, y: rt + y, at, way, half: long / 2, back });
        at += (long + (ahead ? 0 : back) + gap * (late(place) ? ROOM[place] ?? 2.6 : 1) * (0.6 + random() * 0.9)) / way;
      }
    };
    queue("along", lanes.along[0], 0.45, w * 0.18, trip.full ? 190 : w > 420 ? 96 : 120);
    if (trip.full) queue("own", lanes.along[1], 0.5, D * 0.14, 420);
    queue("towards", lanes.towards[0], 1.55, w * 0.1, 190);
    queue("across", lanes.towards[1], 1.45, w * 0.34, 340);
    const things = trail(leg, trip.full ? rows(leg, random, { every: 260, band: [rt + lanes.band[0] + 3, rt + lanes.band[1] - 1], rx: 12, ry: 8, bend: 0.5 }) : []);
    const screenX = (one) => anchor + dir * (one.at - leg.gone()) * one.way;
    let hit = null;
    let there = leg.c() < 0.5 ? 0 : 1;
    const wipe = wipeOf(leg.route.id, h);
    const wipeX = () => anchor + (D / 2 - leg.cam()) * 1.3;
    return {
      place: () => places[there],
      engine: kind,
      speed: () => own.speed(),
      step(dt, input, events) {
        const enter = ease(clamp(leg.age() / 0.7));
        // whoever drove into somebody is let past: they pull over to the other lane by themselves
        if (hit && (leg.age() - hit.met > 1.3 || Math.abs(hit.y - own.at.y) > 11)) hit = null;
        own.step(dt, input, hit ? (hit.y > rt + (lanes.band[0] + lanes.band[1]) / 2 ? -0.9 : 0.9) : input.dy * 0.4);
        own.at.x = (still ? 1 : enter) * (anchor + reach.step(dt, input.dx)) + (still ? 0 : 1 - enter) * (dir > 0 ? -50 : w + 50);
        if ((wipeX() - own.at.x) * dir < 0) there = dir > 0 ? 1 : 0;
        if (!trip.full) return;
        const half = (LENGTH[kind] ?? 30) / 2;
        for (const one of others) {
          if (one.way > 1 || leg.age() - (one.met ?? -9) < 2.5 || Math.abs(one.y - own.at.y) > 8) continue;
          const off = (screenX(one) - own.at.x) * dir; // how far its middle is ahead
          if (off > one.back + one.half + half - 5 || off < 5 - one.half - half) continue;
          if (leg.slowed()) break;
          leg.bump();
          reach.knock(-dir * 90);
          one.met = leg.age();
          hit = one;
          events.push({ type: "bump", x: Math.round(own.at.x + dir * half), y: Math.round(own.at.y) }, { type: "horn", x: Math.round(screenX(one)), y: one.y });
        }
        things.meet({ x: own.at.x, y: own.at.y - 4, rx: half, ry: 5 }, events);
      },
      drawables(t) {
        const out = things.drawables(t);
        for (const one of others) {
          const x = screenX(one);
          if (x < -60 - one.back || x > w + 60 + one.back) continue;
          one.v.wheel = leg.gone() * Math.abs(one.way - 1) * 1.1;
          one.v.x = x;
          for (const car of one.v.tail ?? []) (car.x = x - Math.cos(one.v.angle) * car.at), (car.wheel = one.v.wheel);
          out.push(...withLamps(leg, trafficDrawables(one.v, { biome: one.place, t, still, ...lampsBy(leg) })));
          if (leg.hour() !== null) out.push(...headlights(leg, { x, y: one.y, dir: one.way < 1 ? dir : -dir, half: one.half, back: one.back, lit: !LANTERNED.has(one.v.kind) }));
        }
        out.push(...own.drawables(t, places[there]));
        if (wipe && Math.abs(wipeX() - w / 2) < w / 2 + 70) out.push(drawn(wipe, `wipe:${leg.route.id}:${h}`, wipeX() - 64, 0, h, { layer: 5 }));
        return out;
      },
    };
  },
};

// ================================================================ over the sea

// Something that travels on its own in a layer: X px of that layer at the leg's beginning, going px/s, seen from the side.
const passer = (leg, one) => one.x - leg.cam() * one.depth + (one.going ?? 0) * (leg.trip.still ? 0 : leg.age());

// Whoever leaps out of the water when the view comes by: → the picture and the splash at both ends.
function leaper(leg, { x, depth, y, every, long, high, picture, pictures, size, name }) {
  const wide = long;
  return {
    drawables(t) {
      const { still, w } = leg.trip;
      const out = [];
      const part = still ? 0.5 : ((t + x) % every) / 1.1; // the leap lasts 1.1 s, then they're under water
      const sx = x - leg.cam() * depth;
      if (part < 1 && sx > -60 && sx < w + 60) {
        const step = Math.min(pictures - 1, Math.floor(part * pictures));
        out.push(drawn(picture(step), `${name}:${step}`, sx - wide / 2 + part * wide - size / 2, y - Math.sin(part * Math.PI) * high - size / 2, y));
      }
      for (const [begin, at] of [[0, -wide / 2], [0.92, wide / 2]]) {
        const frame = Math.floor((part - begin) * 10);
        if (!still && frame >= 0 && frame < 5) out.push(drawn(splash(frame), `splash:${frame}`, sx + at - 20, y - 20, y + 1));
      }
      return out;
    },
    // 1 in the moment it comes out
    leaps: (t, dt) => !leg.trip.still && (t + x) % every < dt && Math.abs(x - leg.cam() * depth - leg.trip.w / 2) < leg.trip.w / 2,
  };
}
const gulls = (leg, list, t) => list.flatMap((one, i) => {
  const { still, w } = leg.trip;
  const x = ((one.x - leg.cam() * 0.2 + (still ? 0 : t * one.going)) % (w + 120) + w + 120) % (w + 120) - 60;
  const frame = still ? 1 : Math.sin(t * 0.7 + i * 2) > 0.2 ? 1 : Math.floor(t * 7 + i) & 3; // they flap, then they glide
  return drawn(gull(frame), `gull:${frame}`, x, one.y + (still ? 0 : Math.sin(t * 1.3 + i * 1.7) * 6), one.y, { layer: 3, flip: one.going < 0 });
});

// The lamps of a boat whose middle is at x, on the water at y, and what the water gives back of them.
function boatLamps(leg, kind, x, y, bob, t, { flip, layer }) {
  const dark = leg.dark();
  if (dark < 0.05) return [];
  const p = boatOf(kind);
  const frame = leg.trip.still ? 0 : Math.floor(t * 5 + y) & 3;
  return BOAT_LAMPS[kind].flatMap(([px, py, r, color]) => {
    const at = x - p.w / 2 + (flip ? p.w - px : px);
    return [
      ...pool(leg, at, y - p.h + py + bob, r, color, y + 0.1, { layer }),
      ...(r > 8 ? [shine(glitterPicture(r + 8, r * 2, color, frame), at - (r + 8) / 2, y - 1, y + 0.2, { layer, alpha: dark * 0.9 })] : []),
    ];
  });
}
// The road of light the sun and the moon lay on the sea, the lighthouses, what glows in the water, and the lamp of the own boat.
function seaLights(leg, { gy, deep, t, wake, jellies }) {
  const { trip } = leg;
  const { w, h, still } = trip;
  const out = [];
  const beat = still ? 0 : Math.floor(t * 4) & 3;
  for (const { lamp, x, low, up, amount } of leg.hung()) if (up && amount > 0.05) {
    const [wide, long] = [Math.round(w * 0.2), Math.round(deep * (0.42 + 0.3 * low))];
    out.push(shine(glitterPicture(wide, long, lamp === "sun" ? "#ffd9a0" : "#dce8ff", beat), x - wide / 2, gy + 1, 0, { layer: 0, alpha: Math.min(1, amount) }));
  }
  const dark = leg.dark();
  if (dark < 0.05) return out;
  for (const [n, { X, y, depth, r }] of (leg.scene.beacons ?? []).entries()) {
    const x = X - leg.cam() * depth;
    if (x < -160 || x > w + 160) continue;
    // it turns: seen from the side the beam gets long, short, and long on the other side
    const turn = Math.cos(still ? 0.4 : t * 0.9 + n * 2);
    const long = Math.max(1, Math.round((Math.abs(turn) * r * 8) / 12)) * 12;
    out.push(...pool(leg, x, y, r, "#fff1a8", 0.2, { layer: 0.4 }), shine(beamPicture(long, Math.round(r * 1.7), "#fff6d0"), turn > 0 ? x : x - long, y - Math.round(r * 0.85), 0.3, { layer: 0.4, flip: turn < 0, alpha: dark }));
    if (Math.abs(turn) < 0.16) out.push(shine(poolPicture(r * 2, "#fffbe0", 1), x - r * 2, y - r * 2, 0.4, { layer: 0.4, alpha: dark * (1 - Math.abs(turn) / 0.16) }));
  }
  for (const one of jellies) {
    const x = one.X - leg.cam();
    if (x < -40 || x > w + 40) continue;
    const y = one.y + (still ? 0 : Math.sin(t * 0.8 + one.i) * 3);
    const frame = still ? 0 : Math.floor(t * 2.4 + one.i) & 3;
    out.push(shine(jelly(one.i, frame), x - 7, y - 9, y, { layer: 0.3, alpha: dark * 0.7 }), ...pool(leg, x, y, 20, one.i % 2 ? "#ff9ae0" : "#7ad8ff", 0, { layer: 0.2, flat: 0.6, power: 0.7 }));
  }
  // plankton: whatever stirs the water lights it up
  out.push({ key: null, raw: true, x: 0, y: 0, w, h, sortY: 1, layer: 0.4, paint(s) {
    for (let i = 0; i < 90; i += 1) {
      const depth = 0.4 + noise(i, 1, 92) * 0.6;
      const x = (((noise(i, 2, 92) * w * 1.3 - leg.cam() * depth) % (w + 40)) + w + 40) % (w + 40) - 20;
      const wink = still ? 0.5 : Math.sin(t * (0.8 + noise(i, 3, 92)) + i);
      if (wink > 0) s.rect(Math.round(x), Math.round(gy + deep * (0.2 + depth * 0.78 * noise(i, 4, 92) + 0.1)), wink > 0.7 ? 3 : 2, 1, withAlpha("#5fe0d0", wink * dark * 0.6));
    }
    wake.forEach(([X, y], i) => {
      const old = 1 - i / wake.length;
      for (const side of [-1, 1]) if (noise(i, side, 93) > 0.3) s.rect(Math.round(X - leg.cam() - leg.dir * 10), Math.round(y - 2 + side * (3 + old * 9) + noise(i, 2, 93) * 3), old < 0.4 ? 3 : 2, 1, withAlpha(i % 3 ? "#5fe0d0" : "#c8fff4", (1 - old) * dark * 0.9));
    });
  } });
  return out;
}

RIDE.sea = (leg) => {
  const { trip, dir, env, D, anchor, places } = leg;
  const { w, h, seed, still } = trip;
  const { gy } = env;
  const warm = leg.route.id === "warm-sea";
  const deep = h - gy;
  const random = createRandom(hashString(`${leg.route.id}|${seed}|sea`));
  const band = [Math.round(gy + deep * 0.48), h - 16];
  const steered = Boolean(trip.vehicle);
  const own = steered ? driven(leg, trip.vehicle, { y: Math.round(gy + deep * 0.72), band, lean: 0.7 }) : null;
  const reach = sway(leg, w * 0.24);
  const deck = { x: 154, dir: "right", walk: 0 };
  const span = (depth) => D * depth;
  // who else is out there: X in their own layer, spread over the whole crossing
  const boats = [];
  const late = leg.dark(0.5) > 0.6;
  // by day they sail; at night the fishermen are out with their lamps
  const fleet = late ? (warm ? ["fisher", "dhow", "fisher", "fisher", "dhow"] : ["fisher", "fisher", "sail", "fisher"]) : warm ? ["dhow", "sail", "dhow", "fisher", "dhow"] : ["sail", "fisher", "sail", "sail", "fisher"];
  for (let i = 0; i < (trip.full ? 7 : 4); i += 1) {
    const depth = [0.36, 0.62, 0.46][i % 3];
    const kind = fleet[i % fleet.length];
    boats.push({ kind, look: Math.floor(random() * 3), depth, x: w * 0.7 + ((i + random() * 0.6) / (trip.full ? 6.6 : 3.4)) * span(depth), y: Math.round(gy + deep * (depth * 0.62 + 0.03)), going: i % 2 ? 9 : -11 });
  }
  if (trip.full || !steered) boats.push({ kind: "tanker", look: 0, depth: 0.2, x: w * 0.4 + span(0.2) * 0.6, y: Math.round(gy + deep * 0.13), going: -5 });
  const ferry = trip.full && steered ? { kind: "ferry", look: 0, depth: 0.66, x: w * 0.6 + span(0.66) * 0.52, y: Math.round(gy + deep * 0.42), going: -26, horn: false } : null;
  if (ferry) boats.push(ferry);
  const leapers = Array.from({ length: trip.full ? 8 : 3 }, (_, i) => {
    const depth = 0.82;
    const at = { x: w * 0.6 + ((i + random() * 0.7) / (trip.full ? 8 : 3)) * span(depth), depth, y: Math.round(gy + deep * (0.44 + random() * 0.16)), every: 2.3 + random() };
    return leaper(leg, warm && i % 2 ? { ...at, long: 84, high: 17, picture: (step) => flyingFish(step & 1), pictures: 8, size: 20, name: "flyingfish" } : { ...at, long: 58, high: 30, picture: (step) => dolphin(step), pictures: 7, size: 44, name: "dolphin" });
  });
  const flock = Array.from({ length: late ? 0 : 5 }, (_, i) => ({ x: random() * w, y: Math.round(gy * (0.35 + random() * 0.7)), going: (i % 2 ? 1 : -1) * (16 + random() * 22) }));
  // buoys that mark the way in, wood and rocks in the way
  const things = trail(leg, steered && trip.full ? [
    ...rows(leg, random, { every: 330, band: [band[0] + 6, band[1] - 6], rx: 14, ry: 9, bend: 0.9, gap: 30 }),
    ...Array.from({ length: 11 }, (_, i) => {
      const kind = ["buoy", "wood", "rock"][i % 3];
      return { X: anchor + D * (0.12 + (i / 11) * 0.76) + random() * 60, y: Math.round(band[0] + 8 + random() * (band[1] - band[0] - 16)), rx: 11, ry: 5, draw: (x, y, t) => drawn(floating(kind), `floating:${kind}`, x - 15, y - 21 + (still || kind === "rock" ? 0 : Math.round(Math.sin(t * 2 + i) * 1.5)), y) };
    }),
  ] : []);
  // what shines in the water at night
  const jellies = late ? Array.from({ length: trip.full ? 12 : 4 }, (_, i) => ({ X: w * 0.3 + ((i + random()) / (trip.full ? 12 : 4)) * D, y: Math.round(band[0] - 6 + random() * (band[1] - band[0])), i })) : [];
  const wake = []; // where the boat has been
  let clock = 0;
  return {
    place: () => leg.to,
    engine: trip.vehicle ?? "ferry",
    speed: () => (own ? own.speed() : 0.7),
    step(dt, input, events) {
      clock += dt;
      if (own) {
        own.step(dt, input);
        own.at.x = anchor + reach.step(dt, input.dx);
        things.meet({ x: own.at.x, y: own.at.y, rx: 14, ry: 6 }, events);
        if (events.some((e) => e.type === "bump")) reach.knock(-dir * 130);
        wake.push([own.at.x + leg.cam(), own.at.y]);
        if (wake.length > 90) wake.shift();
      }
      deck.moving = !own && Boolean(input.dx);
      if (deck.moving) {
        deck.x = clamp(deck.x + input.dx * 34 * dt, 126, 180);
        deck.dir = input.dx > 0 ? "right" : "left";
        deck.walk += dt * 7;
      }
      for (const one of leapers) if (one.leaps(clock, dt)) events.push({ type: "splash", x: anchor, y: band[0] });
      if (ferry && !ferry.horn && Math.abs(passer(leg, ferry) - w / 2) < w * 0.3) (ferry.horn = true), events.push({ type: "horn", x: Math.round(passer(leg, ferry)), y: ferry.y });
      if (Math.floor(clock / 3.7) !== Math.floor((clock - dt) / 3.7)) events.push({ type: "gull", x: Math.round(random() * w), y: gy });
    },
    drawables(t) {
      const swell = (depth, y) => (still ? 0 : Math.round(Math.sin(t * 1.4 + y) * (0.5 + depth * 1.4)));
      const out = things.drawables(t);
      for (const one of boats) {
        const p = boatOf(one.kind, one.look);
        const x = passer(leg, one);
        if (x < -p.w || x > w + p.w) continue;
        const [flip, layer] = [one.going < 0, one.depth < 0.5 ? 0.5 : 1];
        out.push({ ...drawn(p, `boat:${one.kind}:${one.look}`, x - p.w / 2, one.y - p.h + swell(one.depth, one.y), one.y, { flip, layer }), cosy: true });
        out.push(...boatLamps(leg, one.kind, x, one.y, swell(one.depth, one.y), t, { flip, layer }));
      }
      out.push(...seaLights(leg, { gy, deep, t, wake, jellies }));
      for (const one of leapers) out.push(...one.drawables(still ? 0 : clock));
      if (own) out.push(...moved(own.drawables(t, leg.c() < 0.5 ? places[0] : places[1]), 0, swell(1, 0)));
      else {
        // the ferry they stand on, with everybody at the rail
        const p = boatOf("ferry");
        const [x, y] = [Math.round(anchor - (dir > 0 ? 110 : 86)), Math.round(gy + deep * 0.8)];
        const bob = still ? 0 : Math.round(Math.sin(t * 1.1) * 1.6);
        const side = dir > 0 ? (at) => x + at : (at) => x + p.w - at;
        const people = [[154, "you"], [134, "a"], [170, "b"]].map(([at, who]) => ({ at: who === "you" ? deck.x : at, who }));
        for (const { at, who } of people) out.push(person(who === "you" ? trip.rider(leg.c() < 0.5 ? places[0] : places[1]) : trip.others(places[who === "a" ? 0 : 1], who === "a" ? "photographer" : "pensioner"), who === "you" && deck.moving ? { dir: deck.dir, pose: "walk", step: Math.floor(deck.walk) & 3 } : { dir: who === "a" ? "down" : dir > 0 ? "right" : "left", pose: "stand" }, side(at), y - 24 + bob, y - 1));
        out.push({ ...drawn(p, "boat:ferry:0", x, y - p.h + bob, y, { flip: dir < 0 }), cosy: true }, ...boatLamps(leg, "ferry", x + p.w / 2, y, bob, t, { flip: dir < 0, layer: 1 }));
        // foam at the bow, and the water it leaves behind
        out.push({ key: null, x: 0, y: 0, w, h, sortY: y + 1, layer: 1, paint(s) {
          const [bow, stern] = dir > 0 ? [x + p.w - 6, x + 4] : [x + 6, x + p.w - 4];
          const beat = still ? 0 : t;
          for (let i = 0; i < 46; i += 1) {
            const life = (beat * 0.8 + noise(i, 1, 1)) % 1;
            s.rect(Math.round(bow - dir * life * 58 + dir * 5 * (1 - life)), Math.round(y - 3 - Math.sin(life * 3) * 3 * noise(i, 2, 2) + life * 5), life < 0.5 ? 3 : 2, 1, withAlpha("#ffffff", 0.95 * (1 - life)));
          }
          for (let i = 0; i < 60; i += 1) {
            const life = (beat * 0.45 + noise(i, 3, 3)) % 1;
            s.rect(Math.round(stern - dir * life * 120), Math.round(y - 4 + (noise(i, 4, 4) - 0.4) * (6 + life * 16)), 2 + Math.round(noise(i, 5, 5) * 4), 1, withAlpha(i % 3 ? "#ffffff" : "#cfe9f2", 0.8 * (1 - life)));
          }
        } });
      }
      out.push(...gulls(leg, flock, t));
      return out;
    },
  };
};

// ================================================================ on foot: up the mountain, down through the ice

// A small jump: how high (px) and whether one is off the ground.
function hop(power = 128, gravity = 420) {
  let up = 0;
  let v = 0;
  let held = false;
  return {
    get up() {
      return up;
    },
    go(on = true) {
      if (on && !held && up === 0) v = power;
      held = on;
    },
    // → true in the moment one lands
    step(dt) {
      if (up === 0 && v <= 0) return false;
      up += v * dt;
      v -= gravity * dt;
      if (up > 0) return false;
      up = 0;
      v = 0;
      return true;
    },
  };
}
// What falls or blows through the picture: snow, sparks, drops. All of it is one drawable, painted new every time.
const drifting = (trip, t, { many, color, fall, wind, size = 1, sortY = 1e4, layer = 6, seed = 1, swing = 0 }) => ({
  key: null, x: 0, y: 0, w: trip.w, h: trip.h, sortY, layer,
  paint(s) {
    const { w, h } = trip;
    for (let i = 0; i < many; i += 1) {
      const [a, b, c] = [noise(i, seed, 1), noise(i, seed, 2), 0.6 + noise(i, seed, 3) * 0.8];
      const x = (((a * w + t * wind * c + Math.sin(t * 1.3 + i) * swing) % w) + w) % w;
      const y = (((b * h + t * fall * c) % h) + h) % h;
      s.rect(Math.round(x), Math.round(y), c > 1.15 ? size + 1 : size, c > 1.15 ? size + 1 : size, Array.isArray(color) ? color[i % color.length] : color);
    }
  },
});
const gusts = (trip, t, strength, color = withAlpha("#ffffff", 0.7)) => ({
  key: null, x: 0, y: 0, w: trip.w, h: trip.h, sortY: 1e4, layer: 6,
  paint(s) {
    for (let i = 0; i < 9; i += 1) {
      const life = (t * 0.55 + noise(i, 4, 4)) % 1;
      const turn = Math.floor(t * 0.55 + noise(i, 4, 4));
      if (noise(i, turn, 5) > strength) continue;
      const long = 26 + noise(i, 6, 6) * 50;
      const x = trip.w * (1.2 - life * 1.6);
      const y = trip.h * (0.1 + noise(i, turn, 7) * 0.75);
      for (let q = 0; q < long; q += 1) if (q % 9 < 7) s.rect(Math.round(x + q), Math.round(y + Math.sin(q / 13) * 2.4), 1, 1, color);
    }
  },
});

const WILD = {
  "mountain-path": [["goat", 0.1, 0, "eat"], ["hare", 0.4, 2, "stand"], ["chamois", 0.47, 0, "stand"], ["ibex", 0.62, 1, "stand"], ["ibex", 0.65, 0, "eat"], ["marmot", 0.8, 0, "stand"], ["husky", 0.97, 0, "sit"]],
  "ice-cave": [["marmot", 0.04, 0, "stand"], ["glowworm", 0.52, 0, "stand"], ["mole", 0.6, 0, "stand"], ["beetle", 0.72, 0, "walk"], ["spider", 0.8, 0, "stand"], ["glowworm", 0.86, 1, "stand"]],
};
// Who is out there at night, and who sleeps.
const WILD_LATE = {
  "mountain-path": [["fox", 0.07, 0, "walk"], ["hedgehog", 0.19, 0, "walk"], ["deer", 0.38, 0, "eat"], ["deer", 0.41, 1, "stand"], ["arcticfox", 0.55, 0, "sit"], ["ibex", 0.62, 1, "sleep"], ["ibex", 0.65, 0, "sleep"], ["wolf", 0.76, 0, "stand"], ["wolf", 0.79, 1, "walk"], ["husky", 0.97, 0, "sleep"]],
  "ice-cave": [["arcticfox", 0.04, 0, "walk"], ["glowworm", 0.44, 1, "stand"], ["glowworm", 0.52, 0, "stand"], ["newt", 0.58, 0, "walk"], ["mole", 0.63, 0, "stand"], ["beetle", 0.72, 0, "walk"], ["glowworm", 0.78, 0, "stand"], ["spider", 0.82, 0, "stand"], ["glowworm", 0.88, 1, "stand"]],
};
// Fireflies over the meadows below, and skiers with torches who come down the slope above.
function mountainLights(leg, t, groundAt) {
  const { trip, D } = leg;
  const { w, h, still } = trip;
  const dark = leg.dark();
  const out = [];
  const warm = clamp((0.5 - leg.c()) * 6);
  if (warm > 0) out.push({ key: null, raw: true, x: 0, y: 0, w, h, sortY: h, layer: 1.5, paint(s) {
    for (let i = 0; i < 64; i += 1) {
      const depth = 0.7 + noise(i, 1, 95) * 0.5;
      const x = (((noise(i, 2, 95) * w * 1.4 - leg.cam() * depth) % (w + 60)) + w + 60) % (w + 60) - 30 + (still ? 0 : Math.sin(t * 0.7 + i) * 9);
      const y = groundAt(x + leg.cam(), 0) + 26 - noise(i, 3, 95) * 92 + (still ? 0 : Math.sin(t * 1.1 + i * 2) * 5);
      const wink = (still ? 0.8 : clamp(Math.sin(t * (1 + noise(i, 4, 95)) + i * 1.7) * 1.6)) * dark * warm;
      if (wink < 0.1) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.rect(Math.round(x) + dx, Math.round(y) + dy, 1, 1, withAlpha("#d8ff6a", wink * 0.4));
      s.rect(Math.round(x), Math.round(y), 1, 1, withAlpha("#f8ffb0", wink));
    }
  } });
  if (trip.full && leg.c() > 0.46) for (let i = 0; i < 7; i += 1) {
    const X = w * 0.4 + D * (0.86 - i * 0.012) * 0.7 - i * 24 - (still ? 0 : leg.age() - leg.lasts / 2) * 30;
    const x = X - leg.cam() * 0.7;
    if (x < -30 || x > w + 30) continue;
    const y = groundAt(x + leg.cam(), 0) - 46 + Math.sin(X / 24 + i * 0.4) * 6;
    out.push({ ...drawn(torchSkier(i), `torchskier:${i % 3}`, x - 11, y - 20, y - 60, { layer: 0.6 }), near: true }, ...pool(leg, x - 7, y - 17, 17, "#ff9a3c", y - 59, { layer: 0.6, power: still ? 0.9 : 0.8 + 0.2 * Math.sin(t * 13 + i * 5) }));
  }
  return out;
}
// Under the ice they hang on threads by the hundred: a sky of their own.
function wormSky(leg, t) {
  const { trip, D } = leg;
  const { w, h, still } = trip;
  const [dark, c] = [leg.dark(), leg.c()];
  const strong = dark * clamp((c - 0.12) * 8) * clamp((0.95 - c) * 12);
  if (strong < 0.05) return [];
  return [{ key: null, raw: true, x: 0, y: 0, w, h, sortY: 0, layer: 0.1, paint(s) {
    for (let i = 0; i < 150; i += 1) {
      const x = noise(i, 1, 96) * (D * 0.7 + w) - leg.cam() * 0.7;
      if (x < 0 || x > w) continue;
      const long = h * (0.03 + 0.34 * noise(i, 2, 96) ** 1.6);
      const wink = strong * (0.55 + (still ? 0.2 : 0.45 * Math.sin(t * 0.9 + i)));
      for (let y = 0; y < long; y += 2) s.rect(Math.round(x), y, 1, 1, withAlpha("#5fe0d0", wink * 0.16));
      s.rect(Math.round(x), Math.round(long), 1, 2, withAlpha("#c8fff4", wink));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 2]]) s.rect(Math.round(x) + dx, Math.round(long) + dy, 1, 1, withAlpha("#5fe0d0", wink * 0.45));
    }
  } }];
}
RIDE.climb = RIDE.cave = (leg) => {
  const { trip, dir, env, D, anchor, places, route } = leg;
  const { w, seed, still } = trip;
  const track = trackOf(route.id, env);
  const under = leg.kind === "cave";
  const random = createRandom(hashString(`${route.id}|${seed}|path`));
  const kind = trip.vehicle;
  const own = kind ? driven(leg, kind, { y: 0, slope: -track.slope * dir }) : null;
  const jump = hop();
  const groundAt = (X, level) => track.at(X, leg.cam()) + 5 - (level ? track.ledge(X) : 0);
  const stone = under ? "ice" : "rock";
  // On each parting one of the two paths is the good one: sparks on it, stones on the other.
  const things = trail(leg, trip.full ? [
    ...track.forks.flatMap(([a, b]) => {
      const good = random() < 0.5 ? 1 : 0;
      const [from, to] = [a + 90, b - 80];
      return [
        ...Array.from({ length: 9 }, (_, i) => ({ spark: true, X: from + ((to - from) * i) / 8, level: good, up: 12 + (i % 3 === 1 ? 14 : 0), rx: 9, ry: 14 })),
        ...[0.2, 0.55, 0.85].map((part) => ({ X: from + (to - from) * part, level: 1 - good, up: 0, rx: 6, ry: 8, rock: true })),
        { spark: true, X: from + (to - from) * 0.4, level: 1 - good, up: 22, rx: 9, ry: 14 },
      ];
    }),
    ...[0.07, 0.42, 0.8, 0.9].flatMap((at) => [0, 1, 2].map((i) => ({ spark: true, X: anchor + at * D + i * 24, level: 0, up: 14 + (i === 1 ? 16 : 0), rx: 9, ry: 14 }))),
    ...[0.12, 0.45, 0.86].map((at) => ({ X: anchor + at * D + 90, level: 0, up: 0, rx: 6, ry: 8, rock: true })),
  ] : []);
  for (const one of things.list) if (one.rock) one.draw = (x, y) => drawn(floating(one.X / D > 0.62 ? "rock" : stone), `floating:${one.X / D > 0.62 ? "rock" : stone}`, x - 15, y - 19, y - 1);
  const place = (one) => (one.y = groundAt(one.X, one.level) - one.up);
  let level = 0;
  let want = 0;
  let gait = 0;
  let feet = 0;
  let clock = 0;
  const doors = new Set();
  const late = leg.dark(0.5) > 0.6;
  const herd = (late ? WILD_LATE : WILD)[route.id].map(([species, at, look, pose], i) => ({ species, X: w * 0.4 + at * D + 60, look, pose, i })).filter((_, i) => trip.full || i % 2 === 1);
  const every = (dt, seconds) => Math.floor(clock / seconds) !== Math.floor((clock - dt) / seconds);
  return {
    place: () => leg.to,
    engine: kind ?? "climb",
    speed: () => (own ? own.speed() : 0.55),
    hears: () => ({ air: under ? 0.35 : 1 }),
    step(dt, input, events) {
      clock += dt;
      const X = anchor + leg.cam();
      if (input.dy) want = input.dy < 0 ? 1 : 0;
      const up = track.ledge(X);
      const parting = up >= 1 && up < 26 && track.ledge(X + dir * 12) > up; // the ledge can be taken while it rises
      if (up < 1) level = 0;
      else if (parting) level = want;
      jump.go(input.dy < 0 && !parting);
      const landed = jump.step(dt);
      own?.step(dt, { ...input, dx: dir, dy: 0 }, 0);
      const px = leg.gone() - gait;
      gait = leg.gone();
      if (!own && jump.up === 0) {
        const before = Math.floor(feet);
        feet += px / 13;
        if (Math.floor(feet) !== before && Math.floor(feet) % 2) events.push({ type: "step", x: anchor, y: groundAt(X, level) });
      }
      if (landed) events.push({ type: "step", x: anchor, y: groundAt(X, level) });
      const y = groundAt(X, level) - jump.up;
      for (const one of things.list) place(one);
      things.meet({ x: anchor, y: y - 10, rx: own ? 13 : 6, ry: 10 }, events);
      if (!under && leg.c() > 0.34 && every(dt, 3.4)) events.push({ type: "wind", x: w >> 1, y: 40 });
      if (under && every(dt, 2.6)) events.push({ type: "splash", x: Math.round(random() * w), y });
      if (!under && trip.full) for (const at of [0.03, 0.42, 0.86]) if (!doors.has(at) && Math.abs(w * 0.4 + at * D + 30 - X) < 26) doors.add(at), events.push({ type: "door", x: anchor, y });
    },
    drawables(t) {
      const X = anchor + leg.cam();
      const y = groundAt(X, level);
      for (const one of things.list) place(one);
      const out = things.drawables(t, (one) => y + (one.level > level ? -2 : 1));
      const me = places[leg.c() < 0.5 ? 0 : 1];
      const facing = dir > 0 ? "right" : "left";
      if (own) out.push(...moved(own.drawables(t, me), 0, Math.round(y - 2 - jump.up)));
      else out.push({ ...person(trip.rider(me), { dir: facing, pose: "run", step: jump.up > 0 ? 1 : still ? 0 : ((Math.floor(feet) % 4) + 4) % 4 }, anchor, y, y, { lift: jump.up }), near: true });
      if (!own && leg.dark() > 0.05) {
        // on foot they carry a lantern
        const [lx, ly] = [anchor + dir * 7, y - 9 - jump.up + (still ? 0 : Math.floor(feet) & 1)];
        out.push(shine(handLantern(), lx - 3, ly - 2, y + 0.1, { alpha: Math.min(1, leg.dark() * 2) }), ...pool(leg, lx, ly + 2, 40, WARM, y + 0.2), ...pool(leg, lx, y + 1, 46, WARM, 0, { layer: 0.8, flat: 0.4, power: 0.8 }));
      }
      out.push(...(under ? wormSky(leg, t) : leg.dark() > 0.05 ? mountainLights(leg, t, groundAt) : []));
      for (const { species, X: at, look, pose, i } of herd) {
        const x = at - leg.cam();
        if (x < -40 || x > w + 40) continue;
        const near = Math.abs(x - anchor) < 54;
        const frame = still || pose === "sleep" ? 0 : Math.floor(t * (pose === "walk" ? 6 : 1.6) + i) & 3;
        out.push(beast(species, { look, pose: near && pose === "eat" ? "stand" : pose, frame }, x, groundAt(at, 1) - (track.ledge(at) > 0 ? 2 : 9), { flip: x > anchor, sortY: y - 20 }));
      }
      if (!under) {
        const cold = clamp((leg.c() - 0.4) * 3);
        if (cold > 0) out.push(drifting(trip, still ? 1 : t, { many: Math.round(cold * w * 0.22), color: ["#ffffff", "#e6eef8"], fall: 34, wind: -46, swing: 5 }));
        if (!still && leg.c() > 0.2) out.push(gusts(trip, t, clamp((leg.c() - 0.2) * 1.6)));
      } else out.push(...bats(leg, t, y));
      return out;
    },
  };
};
// They hang under the ice, and fly up when somebody comes with a light.
function bats(leg, t, y) {
  const { trip, dir, anchor, D } = leg;
  const out = [];
  const age = trip.still ? 1 : t;
  const home = leg.dark(0.5) > 0.6 ? 0.3 : 1; // at night most of them are out
  for (let i = 0; i < (trip.full ? 16 : 7) * home; i += 1) {
    const X = trip.w * 0.4 + D * (0.3 + noise(i, 2, 2) * 0.4);
    const x = X - leg.cam() * 0.8 - D * 0.1;
    const away = Math.max(0, (anchor - x) * dir + 60);
    if (x < -90 || x > trip.w + 90) continue;
    const [fx, fy] = [x + Math.sin(age * (1.6 + i * 0.13) + i) * 34 - dir * away * 0.3, y - 74 - noise(i, 3, 3) * 40 - away * 0.4 + Math.cos(age * (2.1 + i * 0.1) + i * 2) * 12];
    out.push(beast("bat", { pose: "fly", frame: trip.still ? i & 3 : Math.floor(t * 9 + i) & 3 }, fx, fy, { layer: 3, flip: Math.cos(age * (1.6 + i * 0.13) + i) < 0 }));
  }
  return out;
}

// ================================================================ by rocket

// Letters several times their size.
const big = (label, color, times = 5) => {
  const [tw, key] = [textWidth(label), `big:${label}:${color}:${times}`];
  return { key, w: (tw + 2) * times, h: 9 * times, paint(s) {
    const g = gridSurface(tw + 2, 9);
    outlinedText(g, label, 1, 1, color);
    for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) if (g.data[y * g.w + x]) s.rect(x * times, y * times, times, times, g.data[y * g.w + x] === g.data[0] || y === 8 ? OUTLINE : hexOf(g.data[y * g.w + x]));
  } };
};
const ROCKET = { w: 72, h: 206 }; // its engines are at (36, 148)
const flying = (flame) => ({ key: `trip:rocket:${flame}`, w: ROCKET.w, h: ROCKET.h, paint: (s) => rocket(s, 36, 148, { flame, blink: flame % 3 === 1 }) });
const puff = (r, tone) => stamp(`puff:${r}:${tone}`, r * 2 + 6, r * 2 + 6, (p) => {
  const [dark, light] = [["#4a3568", "#8a6aa0"], ["#8a5f86", "#e8b8b8"], ["#b9bdc9", "#f4f6fb"], ["#ff9a4d", "#ffe07a"]][tone];
  ball(p, r + 3, r + 3, r, r, [dark, mix(dark, light, 0.5), light], 0.3, r);
});
RIDE.rocket = (leg) => {
  const { trip, dir, D } = leg;
  const { w, h, seed, still, full } = trip;
  const { pad, fly } = padOf(h);
  const random = createRandom(hashString(`rocket|${seed}`));
  const reach = sway(leg, w * 0.36, 130);
  let lift = 0;
  let clock = 0;
  let tilt = 0;
  const said = new Set();
  const once = (name, when, events, event) => when && !said.has(name) && (said.add(name), events.push(event));
  const c = () => leg.c();
  // 0 on the ground, 1 flying: at both ends it stands on its pad
  const aloft = () => ease(clamp(Math.min(c() / 0.07, (1 - c()) / 0.1)));
  const base = () => Math.round(pad + (fly - pad) * aloft() + lift * aloft());
  const x = () => Math.round(w / 2 + (still ? 0 : reachAt * aloft()));
  let reachAt = 0;
  const burning = () => (dir > 0 ? (c() < 0.5 && leg.age() > leg.lasts * 0.13) || (c() > 0.9 && c() < 0.996) : c() > 0.88 && leg.way() > 0 ? true : c() < 0.24 && c() > 0.004);
  const glowing = () => (dir < 0 ? clamp(Math.min((0.47 - c()) / 0.06, (c() - 0.24) / 0.06)) : 0);
  // what comes along: at = how far one has come when it's beside the rocket
  const span = (from, to) => (dir > 0 ? [from * D, to * D] : [(1 - to) * D, (1 - from) * D]);
  const list = [];
  if (full) {
    const [a, z] = span(0.44, 0.86);
    for (let i = 0; i < 9; i += 1) list.push({ at: a + ((i + random() * 0.5) / 9) * (z - a), x: w * (0.16 + random() * 0.68), rx: 15, ry: 12, kind: i % 2 ? "spacerock" : "satellite", look: i % 2 ? Math.floor(random() * 3) : i % 4 >> 1, float: random() * 6 });
    const [a2, z2] = span(0.13, 0.34);
    for (let i = 0; i < 2; i += 1) list.push({ at: a2 + ((i + random() * 0.6) / 2) * (z2 - a2), x: w * (random() < 0.5 ? 0.14 + random() * 0.2 : 0.66 + random() * 0.2), rx: 12, ry: 18, kind: "balloon", look: i, float: random() * 6 });
    const [a3, z3] = span(0.12, 0.88);
    for (let i = 0; i < 13; i += 1) {
      const [at, mid, bend] = [a3 + (i / 13) * (z3 - a3), w * (0.2 + random() * 0.6), (random() - 0.5) * 70];
      for (let q = 0; q < 4; q += 1) list.push({ spark: true, at: at + q * 24, x: mid + Math.sin((q / 3) * Math.PI) * bend, rx: 13, ry: 60 });
    }
  }
  const things = trail(leg, list, (one) => ({ x: one.x + (one.spark || still ? 0 : Math.sin(clock * 0.7 + one.float) * 9), y: fly - 70 - dir * (one.at - leg.gone()) }));
  for (const one of list) if (!one.spark) one.draw = (sx, sy) => { const p = inTheWay(one.kind, one.look); return drawn(p, `${one.kind}:${one.look}`, sx - p.w / 2, sy - p.h / 2, sy, { flip: one.float > 3 }); };
  // the others on their way: x, where in the sky (c), how fast they pass, which one
  const others = [[0.16, 0.42, 0.6, 0], [0.86, 0.5, 0.35, 1], [0.1, 0.7, -0.5, 2], [0.9, 0.79, 0.5, 3], [0.7, 0.3, 0.3, 2]].filter((_, i) => full || i < 2);
  const visitor = () => { // the round one: comes, looks, waves, goes
    const k = still ? 0.5 : dir > 0 ? (c() - 0.55) / 0.2 : (0.75 - c()) / 0.2;
    if (k <= 0 || k >= 1 || !full) return null;
    const [far, near] = [w * 1.15, x() + (x() > w * 0.55 ? -92 : 92)];
    const side = near > x() ? far : -w * 0.15;
    const come = ease(clamp(k / 0.24));
    const leave = clamp((k - 0.8) / 0.2);
    return { x: side + (near - side) * come + leave * leave * (near > x() ? 1 : -1) * w, y: fly - 96 + Math.sin(clock * 2.2) * 5 - leave * leave * h * 0.8, k };
  };
  // the Earth and the Moon, in steps of size
  const step = full ? 0.87 : 0.68;
  const sized = (r) => step ** Math.round(Math.log(r) / Math.log(step));
  const late = leg.dark(0) > 0.5; // whoever leaves at night sees the Earth from its dark side
  const ball2 = (kind, r, cx, top) => {
    const size = sized(r) * w;
    const p = globe(kind, size, w, h);
    return drawn(p, p.name, cx - p.w / 2, top - 6, 0, { layer: 0 });
  };
  return {
    place: () => leg.to,
    engine: "rocket",
    speed: () => (burning() ? 1 : 0.25),
    hears: () => ({ air: clamp(1 - (c() - 0.2) * 4), phase: dir > 0 && leg.way() === 0 && !burning() ? "count" : burning() ? (leg.way() > 0.6 ? "land" : "burn") : "space" }),
    step(dt, input, events) {
      clock += dt;
      reachAt = reach.step(dt, input.dx);
      tilt = input.dx;
      lift = clamp(lift + (input.dy ? input.dy * 60 * dt : -lift * dt), -26, 26);
      if (full && dir > 0) {
        for (let i = 0; i < 3; i += 1) once(`count${i}`, leg.age() > 0.45 + i * 0.75, events, { type: "count", n: 3 - i, x: w >> 1, y: h >> 1 });
        once("go", leg.age() > 2.75, events, { type: "go", x: w >> 1, y: h >> 1 });
      }
      once("ignition", burning(), events, { type: "ignition", x: x(), y: base() });
      once("radio", (visitor()?.k ?? 0) > 0.3, events, { type: "radio", x: w >> 1, y: fly - 90 });
      if (aloft() < 0.9) return;
      const bumped = events.length;
      things.meet({ x: x(), y: base() - 72, rx: 14, ry: 62 }, events);
      const hit = events.slice(bumped).find((e) => e.type === "bump");
      if (hit) reach.knock(hit.x > x() ? -150 : 150);
    },
    drawables(t) {
      const at = c();
      const out = [];
      const [ax, ay] = [x(), base()];
      // the Earth sinks and gets smaller, the Moon comes nearer and turns under the rocket
      const e = clamp((at - 0.36) / 0.48);
      if (e > 0) {
        const r = 1.7 * 0.066 ** e;
        const turn = ease(clamp((at - 0.82) / 0.14));
        out.push(ball2(late ? "earth-night" : "earth", r, w * (0.5 - 0.3 * ease(e)), h * (1.02 - 0.44 * ease(clamp(e * 1.5)) - 0.42 * turn)));
      }
      if (at > 0.46) {
        const m = clamp((at - 0.46) / 0.4);
        const turn = ease(clamp((at - 0.8) / 0.16));
        const r = 0.036 * 12 ** (m + turn * 0.5);
        out.push(ball2("moon", r, w * (0.76 - 0.26 * turn), h * (0.1 + 0.06 * m + (0.62 + 0.3 * clamp((at - 0.9) / 0.1)) * turn)));
      }
      // a comet keeps them company for a while
      if (late && at > 0.34 && at < 0.9) {
        const k = (at - 0.34) / 0.56;
        out.push(shine(comet(), w * (0.98 - 0.5 * k) - 75, h * (0.02 + 0.34 * k) - 20, 0.2, { layer: 0.2, alpha: clamp(Math.min(k, 1 - k) * 8) }));
      }
      // others
      if (at > 0.24 && at < 0.93) for (const [px, when, speed, look] of others) {
        const y = fly - 60 - (when - at) * D * Math.abs(speed) - (speed > 0 ? 1 : -1) * (still ? 0 : (clock * 14) % 60);
        if (y < -70 || y > h + 20 || at < 0.3) continue;
        const frame = still ? 0 : Math.floor(t * 12 + look) % 3;
        const p = otherRocket(look, frame);
        out.push(drawn(p, `otherrocket:${look}:${frame}`, w * px - 12, y, 1, { layer: 0.6 }));
      }
      const stationX = Math.min(w * 0.03, w / 2 - 214);
      const stationY = fly - 130 - (0.66 - at) * D * 0.3;
      if (at > 0.4 && stationY > -80 && stationY < h + 10) {
        const frame = still ? 0 : Math.floor(t * 2) % 5;
        out.push(drawn(spaceStation(frame), `station:${frame}`, stationX + (still ? 0 : Math.sin(t * 0.3) * 3), stationY, 0.5, { layer: 0.5 }));
        const f = still ? 0 : Math.floor(t * 2) & 3;
        out.push(person(trip.rider("orbit"), { dir: "down", pose: "cheer", step: f }, stationX + 162, stationY + 66 + (still ? 0 : Math.sin(t) * 4), 1, { layer: 0.6 }));
      }
      out.push(...things.drawables(t));
      const ship = visitor();
      if (ship) {
        const frame = still ? 1 : Math.floor(t * 6) & 3;
        out.push(drawn(saucer(frame), `saucer:${frame}`, ship.x - 32, ship.y - 22, h, { layer: 2 }));
      }
      // smoke that rolls away from the pad
      const smoky = dir > 0 ? leg.age() - leg.lasts * 0.13 : at < 0.12 ? 1.4 - at * 10 : -1;
      if (!still && smoky > 0 && at < 0.12) for (let i = 0; i < 22; i += 1) {
        const life = (t * 0.7 + i / 22) % 1;
        const side = i % 2 ? 1 : -1;
        const r = 5 + Math.round(life * 4) * 3;
        const p = puff(r, i % 3 === 0 ? 1 : 0);
        out.push(drawn(p, `puff:${r}:${i % 3 === 0 ? 1 : 0}`, w / 2 + side * (12 + life * (60 + noise(i, 2, 2) * 80)) * Math.min(1, smoky) - r, pad + at * D - 6 - life * 18 * noise(i, 3, 3) - r, pad + 40 + i, { layer: 2, alpha: life > 0.7 ? (1 - life) / 0.3 : 1 }));
      }
      if (!still && at > 0.9 && burning()) for (let i = 0; i < 18; i += 1) {
        // dust of the Moon: it flies flat and far
        const life = (t * 0.9 + i / 18) % 1;
        const r = 3 + Math.floor(life * 3) * 3;
        out.push(drawn(puff(r, 2), `puff:${r}:2`, w / 2 + (i % 2 ? 1 : -1) * (6 + life * (60 + noise(i, 1, 6) * 130)) - r, pad + 7 - noise(i, 2, 6) * 14 * life - r, h, { layer: 1.5, alpha: (1 - life) * aloftDust(at) }));
      }
      // the rocket: it trembles while it burns
      const shake = still || !burning() ? 0 : Math.round(Math.sin(t * 47)) * (leg.way() < 0.2 ? 1 : 0);
      const flame = burning() ? (still ? 2 : Math.floor(t * 18) % 9) : null;
      const heat = glowing();
      if (heat > 0) out.push(...glowOf(leg, ax, ay, t, heat));
      const one = flying(flame);
      out.push({ ...one, x: ax - 36 + shake, y: ay - 148, sortY: h + 1, layer: 2, near: true });
      if (flame !== null) out.push(...pool(leg, ax, ay + 12, 44, "#ff9a4d", h + 2, { layer: 2, power: still ? 0.8 : 0.7 + 0.2 * Math.sin(t * 23) }));
      if (tilt && !still) out.push({ key: null, x: ax - 40, y: ay - 60, w: 80, h: 20, sortY: h + 2, layer: 2, paint: (s) => { for (let q = 0; q < 10; q += 1) s.rect(ax - tilt * (24 + q * 1.6), ay - 44 + Math.round((noise(q, Math.floor(t * 20), 3) - 0.5) * q * 0.8), 2, 1, q < 4 ? "#ffffff" : "#a7c8ff"); } });
      if (full && dir > 0 && leg.age() < 3.6) {
        const n = leg.age() < 0.45 ? null : leg.age() < 1.2 ? "3" : leg.age() < 1.95 ? "2" : leg.age() < 2.75 ? "1" : "GO";
        const b = n && big(n, n === "GO" ? "#6ff0dc" : "#ffe07a", h > 220 ? 6 : 4);
        if (b) out.push({ ...b, x: Math.round(w * 0.74 - b.w / 2), y: Math.round(h * 0.3), sortY: 1e5, layer: 7 });
      }
      return out;
    },
  };
};
const aloftDust = (at) => clamp((at - 0.9) / 0.05);
// Back into the air: fire around its engines, streaks that fly up past it.
function glowOf(leg, x, y, t, heat) {
  const { still, w, h } = leg.trip;
  const beat = still ? 0 : Math.floor(t * 14) & 3;
  const p = stamp(`reentry:${beat}`, 128, 190, (q) => {
    halo(q, 64, 128, 58, "#ff8a3c", 0.5);
    halo(q, 64, 140, 40, "#ffe07a", 0.6);
    for (let i = 0; i < 46; i += 1) {
      const side = i % 2 ? 1 : -1;
      const from = 150 - noise(i, 1, 5) * 30;
      const long = 30 + noise(i, beat, 6) * 76;
      for (let n = 0; n < long; n += 1) q.rect(64 + side * (18 + noise(i, 2, 5) * 14 + (n / long) * 13), from - n, 2 - (n > long * 0.6 ? 1 : 0), 1, withAlpha(["#fff6d0", "#ffcf6b", "#ff8a3c", "#ff5f4a"][Math.min(3, Math.floor((n / long) * 4))], 0.75));
    }
    for (let i = -26; i <= 26; i += 1) q.rect(64 + i, 160 - Math.round((i * i) / 34) + (noise(i, beat, 3) > 0.5 ? 1 : 0), 1, 7, Math.abs(i) < 15 ? "#fff6d0" : "#ffb54d");
  });
  return [
    drawn(p, `reentry:${beat}`, x - 64, y - 150, h, { layer: 1.9, alpha: heat }),
    { key: null, x: 0, y: 0, w, h, sortY: h, layer: 1.8, paint(s) {
      for (let i = 0; i < 26; i += 1) {
        const sy = h - (((noise(i, 1, 9) * h + (still ? 0 : t) * (420 + noise(i, 2, 9) * 300)) % (h + 60)));
        s.rect(Math.round(noise(i, 3, 9) * w), Math.round(sy), 1, 14, withAlpha("#ffcf9a", 0.5 * heat));
      }
    } },
  ];
}

// ================================================================ by train

// They ride on the roofs, as one only may in a game: there's room to run, letters fly past, and signals hang low.
RIDE.rail = (leg) => {
  const { trip, dir, D, places } = leg;
  const { w, h, seed, still, full } = trip;
  const random = createRandom(hashString(`rail|${seed}`));
  const rail = railOf(h);
  const roof = rail - ROOF;
  const front = dir > 0 ? w * 0.82 : w * 0.18; // the train's nose on the screen, with a little play
  const jump = hop(150, 440);
  let ran = dir * -w * 0.14; // where they stand, from the middle of the screen
  let push = 0;
  let duck = false;
  let feet = 0;
  let running = 0;
  let looks = dir;
  let clock = 0;
  let whistled = 0;
  const sparks = full ? Array.from({ length: 13 }, (_, i) => {
    const [at, y] = [D * (0.08 + (i / 13) * 0.82) + random() * 40, 16 + random() * 34];
    return Array.from({ length: 4 }, (__, q) => ({ spark: true, at: at + q * 26, y: roof - y - Math.sin((q / 3) * Math.PI) * 18, rx: 9, ry: 13 }));
  }).flat() : [];
  const signals = full ? Array.from({ length: 6 }, (_, i) => ({ at: D * (0.14 + i * 0.145) + random() * 60, y: roof - 27, rx: 7, ry: 12, signal: true })) : [];
  // at: how far the train has come when they are in the middle of the screen
  const things = trail(leg, [...sparks, ...signals], (one) => ({ x: w / 2 + dir * (one.at - leg.gone()), y: one.y }));
  for (const one of signals) one.draw = (x) => {
    const p = signalBridge(rail - roof + 46, !one.met);
    return drawn(p, p.name, x - 18, roof - 46, rail - 60, { layer: 0.8 });
  };
  const at = () => w / 2 + ran;
  return {
    place: () => leg.to,
    engine: "train",
    speed: () => clamp(Math.min(leg.age(), leg.lasts - leg.age()) / 1.4, 0.2, 1),
    step(dt, input, events) {
      clock += dt;
      duck = input.dy > 0 && jump.up === 0;
      jump.go(input.dy < 0);
      jump.step(dt);
      running = duck ? 0 : input.dx;
      ran = clamp(ran + (running * 92 + push) * dt, -w * 0.4, w * 0.4);
      push = Math.abs(push) < 5 ? 0 : push * Math.exp(-dt * 5);
      if (running) (looks = running), (feet += dt * 8.5);
      const before = events.length;
      things.meet({ x: at(), y: roof - jump.up - (duck ? 6 : 12), rx: 6, ry: duck ? 5 : 12 }, events);
      if (events.slice(before).some((e) => e.type === "bump")) push = -dir * 170;
      // it whistles as it leaves, on the bridge and before the end
      const way = leg.way();
      if (whistled < 3 && way > [0.03, 0.4, 0.88][whistled]) (whistled += 1), events.push({ type: "whistle", x: Math.round(front), y: roof });
    },
    drawables(t) {
      const out = things.drawables(t);
      const me = places[leg.c() < 0.5 ? 0 : 1];
      const rock = still ? 0 : Math.round(Math.sin(t * 9) * 0.6);
      const arrive = still ? 0 : (1 - ease(clamp(leg.age() / 1.2))) * -dir * 40;
      const cars = Math.ceil(w / 150) + 1;
      const middle = front + Math.sin(clock * 0.5) * 7 * (still ? 0 : 1) + arrive;
      for (let i = 0; i < cars; i += 1) {
        const p = carriage(i ? "car" : "nose", i);
        const x = dir > 0 ? middle - 100 - i * 150 + (i ? 2 : 0) : middle - 50 + i * 150;
        if (x > w || x < -152) continue;
        out.push(drawn(p, p.name, x, rail - 51 + (i % 2 ? rock : 0), rail, { flip: dir < 0 }));
      }
      // its light runs ahead, once it's getting dark
      out.push({ raw: true, alpha: leg.hour() === null ? 1 : leg.dark(), key: `trip:beam${dir}`, x: Math.round(dir > 0 ? middle + 42 : middle - 162), y: rail - 34, w: 120, h: 46, sortY: rail + 1, layer: 1, paint: (s) => {
        for (let q = 0; q < 120; q += 2) for (let y = 0; y < 46; y += 1) if (Math.abs(y - 15 - q * 0.1) < 3 + q * 0.17) s.rect(dir > 0 ? q : 118 - q, y, 2, 1, withAlpha("#fff6d0", 0.24 * (1 - q / 120)));
      } });
      const step = jump.up > 0 ? 1 : still ? 0 : Math.floor(feet) & 3;
      const pose = duck ? { dir: looks > 0 ? "right" : "left", pose: "sit", step: 0 } : { dir: running || jump.up > 0 ? (looks > 0 ? "right" : "left") : dir > 0 ? "right" : "left", pose: running || jump.up > 0 ? "run" : "stand", step: running || jump.up > 0 ? step : idleStep(still ? 0 : t) };
      out.push(person(trip.rider(me), pose, at(), roof + 1, rail + 2, { lift: jump.up }));
      // sparks from the wire, then the breath of the furnaces
      if (!still && Math.floor(t * 1.7) % 3 === 0) out.push({ key: null, x: 0, y: 0, w, h, sortY: rail - 1, layer: 1, paint: (s) => { for (let i = 0; i < 9; i += 1) { const k = (t * 1.7) % 1; s.rect(Math.round(middle - dir * (150 + 12 + k * 90 * (1 + noise(i, 1, 1)))), Math.round(rail - 91 + k * k * 40 * noise(i, 2, 2)), 1, 1, i % 2 ? "#ffffff" : "#8fd0ff"); } } });
      const hot = clamp((leg.c() - 0.62) * 4);
      if (hot > 0) out.push(drifting(trip, still ? 1 : t, { many: Math.round(hot * w * 0.09), color: ["#ffb54d", "#ff8a3c", "#ffe07a"], fall: -26, wind: -dir * 130, swing: 6 }));
      return out;
    },
  };
};

// ================================================================ through the mine

RIDE.mine = (leg) => {
  const { trip, dir, env, anchor } = leg;
  const { w, h, seed, still, full } = trip;
  const mine = mineOf(env);
  const random = createRandom(hashString(`mine|${seed}`));
  const [along, up] = mine.far;
  const jump = hop(140, 460);
  let duck = false;
  let clock = 0;
  let shake = 0;
  let inside = 0; // where they stand in the cage, from its middle
  const doors = new Set();
  const c = () => leg.c();
  const cam = () => mine.rolled(c()) * along;
  const raised = () => mine.raised(c()) * up;
  // from the cart to the cage, or out of it: 0 in the cart, 1 in the cage
  const change = () => ease(clamp((mine.rolled(c()) - 0.93) / 0.07));
  const cartX = () => anchor + (w / 2 - 56 - anchor) * change();
  const railAt = (x) => mine.rails(x + cam()) + raised();
  const steady = (from, to) => from + random() * (to - from);
  const beams = full ? Array.from({ length: 6 }, (_, i) => ({ X: anchor + along * (0.12 + i * 0.13) + steady(0, 50), beam: true, rx: 13, ry: 7 })) : [];
  const stones = full ? Array.from({ length: 4 }, (_, i) => ({ X: anchor + along * (0.19 + i * 0.19) + steady(0, 40), stone: true, rx: 5, ry: 6 })) : [];
  const sparks = full ? Array.from({ length: 11 }, (_, i) => {
    const high = random() < 0.5 ? 0 : 1;
    return Array.from({ length: 4 }, (__, q) => ({ spark: true, X: anchor + along * (0.07 + i * 0.08) + q * 22, up: high ? 44 + Math.sin((q / 3) * Math.PI) * 10 : 14, rx: 11, ry: 9 }));
  }).flat().filter((one) => ![...beams, ...stones].some((other) => Math.abs(other.X - one.X) < 30)) : [];
  const hang = full ? Array.from({ length: 9 }, (_, i) => ({ spark: true, Y: up * (0.12 + i * 0.09), side: (random() - 0.5) * 24, rx: 9, ry: 12 })) : [];
  const where = (one) => {
    if (one.Y !== undefined) return { x: w / 2 + one.side, y: mine.floor - 16 - one.Y + raised() };
    const x = one.X - cam();
    return { x, y: railAt(x) - (one.beam ? 42 : one.stone ? 3 : one.up) };
  };
  const things = trail(leg, [...beams, ...stones, ...sparks, ...hang], where);
  for (const one of beams) one.draw = (x, y) => drawn(lowBeam(66), "lowbeam", x - 20, y - 56, y, { layer: 1.2 });
  for (const one of stones) one.draw = (x, y) => drawn(floating("rock"), "floating:rock", x - 15, y - 17, y);
  const crew = Array.from({ length: full ? 7 : 3 }, (_, i) => ({ X: w * 0.5 + ((i + 0.2 + random() * 0.5) / (full ? 7 : 3)) * along * 0.92, who: trip.others("cave", ["geologist", "welder", "mechanic", "crane driver"][i % 4], i), i }));
  return {
    place: () => leg.to,
    engine: "lift",
    speed: () => (change() > 0.5 ? 0.5 : 0.9),
    hears: () => ({ air: 0.12 + 0.6 * clamp((c() - 0.86) * 6) }),
    step(dt, input, events) {
      clock += dt;
      const riding = change() < 0.5;
      duck = riding && input.dy > 0 && jump.up === 0;
      jump.go(riding && input.dy < 0);
      if (jump.step(dt)) shake = 0.2;
      shake = Math.max(0, shake - dt);
      inside = riding ? 0 : clamp(inside + input.dx * 40 * dt, -14, 14);
      if (riding) things.meet({ x: cartX(), y: railAt(cartX()) - 10 - jump.up - (duck ? 6 : 16), rx: 12, ry: duck ? 9 : 20 }, events);
      else things.meet({ x: w / 2 + inside, y: mine.floor - 14, rx: 7, ry: 12 }, events);
      for (const [name, at] of [["pit", 0.7], ["top", 0.97]]) if (!doors.has(name) && (dir > 0 ? c() > at : c() < at)) doors.add(name), events.push({ type: "hatch", x: w >> 1, y: mine.floor });
    },
    drawables(t) {
      const out = things.drawables(t);
      const facing = dir > 0 ? "right" : "left";
      // people at work; they look up and wave
      for (const { X, who, i } of crew) {
        const x = X - cam();
        if (x < -30 || x > w + 30) continue;
        const near = Math.abs(x - cartX()) < 80;
        out.push(person(who, near ? { dir: "down", pose: "wave", step: still ? 0 : Math.floor(t * 5) & 3 } : { dir: i % 2 ? "right" : "left", pose: "work", step: still ? 0 : Math.floor(t * 4 + i) & 3 }, x, railAt(x) - 2, railAt(x) - 6), ...pool(leg, x + (near ? 0 : i % 2 ? 6 : -6), railAt(x) - 20, 22, LAMP, railAt(x) - 5));
      }
      const x = cartX();
      const y = railAt(x);
      const tilt = Math.max(-2, Math.min(2, Math.round((railAt(x + 8) - railAt(x - 8)) * 1.1)));
      const inCart = change() < 0.5;
      const lift = inCart ? jump.up : 0;
      const jolt = still ? 0 : shake > 0 ? 1 : Math.floor(t * 11) % 5 === 0 ? 1 : 0;
      const wheel = still ? 0 : Math.floor(cam() / 7) & 1;
      const me = trip.rider(leg.places[c() < 0.5 ? 0 : 1]);
      if (y < h + 60) {
        if (inCart) out.push({ near: true, ...person(me, duck ? { dir: facing, pose: "sit" } : { dir: facing, pose: jump.up > 0 ? "cheer" : "stand", step: 0 }, x, y - 12 + (duck ? 9 : 0), y, { lift: lift + jolt }) });
        out.push(drawn(mineCart(tilt, wheel), `minecart:${tilt}:${wheel}`, x - 24, y - 37 - lift - jolt, y + 1));
        if (inCart) out.push({ raw: true, key: "trip:cartlight", x: Math.round(x - 60), y: Math.round(y - 74 - lift), w: 120, h: 100, sortY: y + 2, layer: 1.1, paint: (s) => halo(s, 60, 50, 46, "#ffcf6b", 0.2) });
        if (!still && !lift && inCart && tilt) out.push({ key: null, x: 0, y: 0, w, h, sortY: y + 3, layer: 1, paint: (s) => { for (let i = 0; i < 7; i += 1) { const k = (t * 3 + i / 7) % 1; s.rect(Math.round(x - dir * (10 + k * 30)), Math.round(y - 1 - noise(i, Math.floor(t * 3 + i / 7), 3) * 13 * k + k * k * 8), 1, 1, k < 0.5 ? "#fff1a8" : "#ff8a3c"); } } });
      }
      // the cage waits at the bottom, and takes them up (or comes down with them)
      const gone = mine.rolled(c()) < 1 ? w / 2 + (1 - mine.rolled(c())) * along : w / 2;
      if (gone < w + 40) {
        const floor = mine.floor + 2;
        const sway2 = still || inCart ? 0 : Math.round(Math.sin(t * 3) * 0.7);
        out.push({ key: null, x: 0, y: 0, w, h, sortY: floor - 3, layer: 1, paint: (s) => s.rect(Math.round(gone) - 1 + sway2, 0, 2, floor - 80, "#5a5f6b") });
        out.push(drawn(pitCage(), "pitcage", gone - 28 + sway2, floor - 88, floor - 2));
        if (!inCart) out.push({ near: true, ...person(me, { dir: "down", pose: "stand", step: idleStep(still ? 0 : t) }, w / 2 + inside + sway2, floor - 6, floor - 1) });
        out.push(drawn(cageBars(), "cagebars", gone - 28 + sway2, floor - 88, floor));
      }
      return out;
    },
  };
};

// ================================================================ through a portal

RIDE.portal = (leg) => {
  const { trip, dir, D, anchor } = leg;
  const { w, h, seed, still, full } = trip;
  const random = createRandom(hashString(`${leg.route.id}|${seed}`));
  const at = { x: anchor, y: h * 0.5, vx: 0, vy: 0 };
  const start = leg.places[0];
  let clock = 0;
  const said = new Set();
  // on both ends one stands on the ground before one floats
  const afloat = () => ease(clamp(Math.min(leg.c() / 0.12, (1 - leg.c()) / 0.12)));
  const ground = Math.round(h * 0.76) + 4;
  const band = [h * 0.16, h * 0.84];
  const spread = (many, from, to) => Array.from({ length: many }, (_, i) => anchor + D * (from + ((i + random() * 0.6) / many) * (to - from)));
  const doors = spread(full ? 5 : 2, 0.16, 0.84).map((X, i) => ({ X, y: h * (0.2 + random() * 0.55), look: i, depth: 0.82, float: random() * 6 }));
  const cubes = full ? spread(8, 0.15, 0.86).map((X, i) => ({ X, home: band[0] + 12 + random() * (band[1] - band[0] - 24), look: i, rx: 10, ry: 10 })) : [];
  const sparks = full ? spread(9, 0.13, 0.87).flatMap((X) => {
    const [y, r, a] = [h * (0.28 + random() * 0.44), 22 + random() * 12, random() * 6];
    return Array.from({ length: 5 }, (_, q) => ({ spark: true, X: X + Math.cos(a + q * 0.8) * r, y: y + Math.sin(a + q * 0.8) * r, rx: 10, ry: 14 }));
  }) : [];
  const float = (one) => (still ? 0 : Math.sin(clock * 1.1 + one.X) * 14);
  const things = trail(leg, [...cubes, ...sparks], (one) => ({ x: one.X - leg.cam(), y: one.spark ? one.y : one.home + float(one) }));
  for (const one of cubes) one.draw = (x, y, t) => {
    const frame = still ? 1 : Math.floor(t * 7 + one.X) % 6;
    return drawn(looseCube(one.look, frame), `loosecube:${one.look % 3}:${frame}`, x - 13, y - 13, y);
  };
  const beings = [["gazer", 0.3, 0.24, "fly"], ["paperbird", 0.44, 0.34, "fly"], ["paperbird", 0.47, 0.28, "fly"], ["paperbird", 0.5, 0.36, "fly"], ["stardeer", 0.62, 0.7, "run"], ["gazer", 0.74, 0.66, "fly"], ["drifter", 0.2, 0.7, "fly"]].filter((_, i) => full || i % 2 === 0);
  if (leg.dark(0.5) > 0.6) beings.push(...[["dreamwhale", 0.56, 0.3, "fly"], ["wisp", 0.36, 0.62, "fly"], ["wisp", 0.4, 0.55, "fly"], ["stardeer", 0.66, 0.74, "run"], ["stardeer", 0.7, 0.71, "run"], ["wisp", 0.8, 0.4, "fly"]].filter((_, i) => full || i < 2));
  const wake = [];
  return {
    place: () => leg.to,
    engine: "portal",
    speed: () => 0.5,
    hears: () => ({ air: clamp(1 - afloat() * 1.2) * 0.5 }), // in between, there's no sound of anything
    step(dt, input, events) {
      clock += dt;
      const pull = 190 * dt;
      at.vx = (at.vx + input.dx * pull) * Math.exp(-dt * 1.6);
      at.vy = (at.vy + input.dy * pull) * Math.exp(-dt * 1.6);
      at.x += at.vx * dt;
      at.y += at.vy * dt;
      if (Math.abs(at.x - anchor) > w * 0.26) (at.x = anchor + Math.sign(at.x - anchor) * w * 0.26), (at.vx *= -0.4);
      if (at.y < band[0] || at.y > band[1]) (at.y = clamp(at.y, ...band)), (at.vy *= -0.4);
      const before = events.length;
      if (afloat() > 0.9) things.meet({ x: at.x, y: at.y, rx: 7, ry: 12 }, events);
      if (events.slice(before).some((e) => e.type === "bump")) (at.vx -= dir * 120), (at.vy += at.y < h / 2 ? 60 : -60);
      for (const [name, when] of [["in", 0.05], ["half", 0.5], ["out", 0.93]]) if (leg.way() > when && !said.has(name)) said.add(name), events.push({ type: "chime", x: Math.round(at.x), y: Math.round(at.y) });
      for (const one of doors) if (!said.has(one) && Math.abs(one.X - leg.cam() - at.x) < 70) said.add(one), events.push({ type: "door", x: Math.round(at.x), y: Math.round(one.y) });
      wake.push([at.x + leg.cam(), at.y]);
      if (wake.length > 26) wake.shift();
    },
    drawables(t) {
      const out = things.drawables(t);
      const up = afloat();
      // at night the floor over there is full of stars, and they rise
      const starry = leg.dark() * up;
      if (starry > 0.05) out.push({ key: null, raw: true, x: 0, y: 0, w, h, sortY: 0, layer: 0, paint(s) {
        for (let i = 0; i < 260; i += 1) {
          const depth = 0.2 + noise(i, 1, 97) * 0.5;
          const x = (((noise(i, 2, 97) * w - leg.cam() * depth) % w) + w) % w;
          const high = ((noise(i, 3, 97) + (still ? 0 : t * 0.02 * depth)) % 1) ** 1.5;
          const color = ["#ffffff", "#8affea", "#ff9ae0", "#c9b4ff"][i % 4];
          const strong = starry * (1 - high) * (0.6 + (still ? 0.2 : 0.4 * Math.sin(t * 1.7 + i)));
          s.rect(Math.round(x), Math.round(h * (1 - high * 0.5)), i % 7 ? 1 : 2, i % 7 ? 1 : 2, withAlpha(color, strong));
        }
      } });
      const x = anchor + (at.x - anchor) * up;
      const y = ground + (at.y + (still ? 0 : Math.sin(t * 1.4) * 4) - ground) * up;
      for (const [species, when, high, pose] of beings) {
        const bx = w * 0.4 + when * D * 0.7 - leg.cam() * 0.7 + (still ? 0 : Math.sin(t * 0.5 + when * 20) * 16);
        if (bx < -50 || bx > w + 50) continue;
        const frame = still ? 1 : Math.floor(t * (species === "paperbird" ? 8 : 5) + when * 30) & 3;
        out.push(beast(species, { pose, frame, look: Math.floor(when * 10) % 2 }, bx, h * high + (still ? 0 : Math.sin(t * 1.2 + when * 9) * 7), { layer: 0.7, flip: dir > 0 ? bx > x : bx < x }));
      }
      doors.forEach((one, i) => {
        const dx = one.X - D * 0.09 - leg.cam() * one.depth;
        if (dx < -60 || dx > w + 60) return;
        const near = Math.abs(dx - x);
        const open = near < 60 ? 2 : near < 100 ? 1 : 0;
        const dy = one.y + (still ? 0 : Math.sin(t * 0.8 + one.float) * 9);
        out.push(drawn(looseDoor(one.look, open), `loosedoor:${one.look % 5}:${open}`, dx - 20, dy - 28, 2, { layer: 0.8 }));
        // whoever looks out looks familiar
        if (open === 2) out.push(person(i % 2 ? trip.others(["meadow", "neon", "sand"][i % 3], "teacher", i) : trip.rider(start), { dir: "down", pose: "wave", step: still ? 0 : Math.floor(t * 5) & 3 }, dx, dy + 23, 3, { layer: 0.8 }));
      });
      // light that stays behind them for a moment
      if (up > 0.4) out.push({ key: null, x: 0, y: 0, w, h, sortY: y - 1, layer: 1, paint: (s) => wake.forEach(([X, wy], i) => i % 2 && s.rect(Math.round(X - leg.cam() - dir * (26 - i) * 1.6), Math.round(wy + Math.sin(i * 1.7 + t * 3) * (26 - i) * 0.25), i > 18 ? 2 : 1, i > 18 ? 2 : 1, withAlpha(["#ff8ad8", "#8affea", "#ffcf4d"][i % 3], i / 26))) });
      const tumble = still ? 0 : Math.floor(t * 1.3) & 3;
      const me = trip.rider(leg.places[leg.c() < 0.5 ? 0 : 1]);
      const pose = up > 0.5 ? (Math.abs(at.vx) + Math.abs(at.vy) > 26 ? { dir: at.vx < -8 ? "left" : at.vx > 8 ? "right" : "down", pose: "cheer", step: tumble } : { dir: "down", pose: "cheer", step: 2 + (tumble & 1) }) : { dir: dir > 0 ? "right" : "left", pose: "walk", step: still ? 0 : Math.floor(t * 7) & 3 };
      if (up > 0.2) out.push({ raw: true, key: "trip:aura", x: Math.round(x - 30), y: Math.round(y - 30), w: 60, h: 60, sortY: y, layer: 0.9, alpha: up, paint: (s) => halo(s, 30, 30, 28, "#ffd0ec", 0.3) });
      out.push({ ...person(me, pose, x, y + 12 * up, y + 12), near: true });
      return out;
    },
  };
};

// ================================================================ what is written over a whole crossing

const ARROWS = { across: "\u2190 \u2192", lanes: "\u2191 \u2193", all: "ARROWS" };
const KEYS = {
  road: () => [[ARROWS.all, "steer"]],
  sea: (trip) => (trip.vehicle ? [[ARROWS.all, "steer"]] : [[ARROWS.across, "walk on deck"]]),
  rail: () => [["UP", "jump"], ["DOWN", "duck"], [ARROWS.across, "run"]],
  climb: () => [["UP", "jump, or the upper path"]],
  cave: () => [["UP", "jump, or the upper path"]],
  mine: () => [["UP", "jump"], ["DOWN", "duck"]],
  rocket: () => [[ARROWS.all, "steer"]],
  portal: () => [[ARROWS.all, "float"]],
};
const SMALL = "3x5";
// Keys with what they do, in one line over the picture's lower edge → a drawable.
function keysOf(name, keys, w, y, alpha) {
  const parts = keys.map(([key, label]) => ({ key, label: label.toUpperCase(), cap: textWidth(key, SMALL) + 6, wide: textWidth(key, SMALL) + 10 + textWidth(label.toUpperCase(), SMALL) }));
  const wide = parts.reduce((sum, one) => sum + one.wide + 9, 3);
  return { key: `trip:keys:${name}`, x: Math.round((w - wide) / 2), y, w: wide, h: 13, sortY: 0, layer: 8, alpha, paint(s) {
    s.rect(1, 0, wide - 2, 13, withAlpha(OUTLINE, 0.62));
    s.rect(0, 1, wide, 11, withAlpha(OUTLINE, 0.62));
    let x = 6;
    for (const one of parts) {
      box(s, x, 2, one.cap, 9, "#fff1a8", OUTLINE);
      text(s, one.key, x + 3, 4, OUTLINE, { font: SMALL });
      text(s, one.label, x + one.cap + 4, 4, "#fff6d8", { font: SMALL });
      x += one.wide + 9;
    }
  } };
}
// First how one steers, then only how one gets on faster; and in the corner what they have collected.
function written(leg) {
  const { trip, kind } = leg;
  const { w, h, found, total } = trip;
  const out = [];
  const [begins, ends] = [kind === "rocket" && leg.dir > 0 ? 2.9 : 1, 6];
  const age = leg.age();
  if (leg.index === 0 || leg.kind !== trip.before) {
    const seen = clamp(Math.min((age - begins) * 3, (begins + ends - age) * 2));
    if (seen > 0) out.push(keysOf(`${kind}:${trip.vehicle}`, KEYS[kind](trip), w, h - 31, seen));
  }
  const rest = clamp(Math.min((total - 1) * 3, (leg.lasts - age - 0.5) * 3));
  if (rest > 0) out.push(keysOf("on", [["SHIFT", "faster"], ["SPACE", "skip"]], w, h - 16, rest * (age < begins + ends ? 1 : 0.6)));
  if (found) {
    const label = String(found);
    const pop = total - trip.last < 0.16 ? -2 : 0;
    const wide = textWidth(label) + 2;
    out.push(drawn(spark(kind, 0), `spark:${kind}:0`, w - 22 - wide, 7 + pop, 0, { layer: 8 }));
    out.push({ key: `trip:found:${label}`, x: w - 6 - wide, y: 10 + pop, w: wide, h: 9, sortY: 1, layer: 8, alpha: 1, paint: (s) => outlinedText(s, label, 1, 1, "#fff1a8") });
  }
  return out;
}

// ================================================================ the trip

/**
 * legs: [{ route (or its ID), from, to }] · w, h: the view · rider: a character, or place → the character as dressed there ·
 * vehicle: the kind they are on when they leave, or null; each leg takes what goes there (world-ways.js) · load: the pieces on the trailer · seed: who else is
 * on the way · full: they went there and got in, so they steer the whole crossing · still: nothing moves, one picture a leg ·
 * time: place → what world.time holds there now ({ hour, day }), asked again and again, because the clock runs on; without
 * it every way has the hour it was painted at.
 */
export function createJourney({ legs, w, h, rider = null, vehicle = null, load = [], seed = 1, still = false, full = false, time = null }) {
  // total: s since it began · last: when they last picked something up
  const trip = { w, h, load, vehicle: null, seed, still, full: full && !still, found: 0, last: -1, total: 0, rider: typeof rider === "function" ? rider : () => rider, others };
  // whoever else is along: the same person for the whole trip
  const met = new Map();
  function others(place, job, who = 0) {
    const key = `${place}:${job}:${who}`;
    if (!met.has(key)) met.set(key, dress(place, job, hashString(`${seed}:${key}`)).character);
    return met.get(key);
  }
  const last = legs.length - 1;
  let on = vehicle;
  let leg = null;

  let when = null; // { hour, day }
  const look = (place) => {
    const now = time?.(place);
    if (Number.isFinite(now?.hour)) when = { hour: now.hour, day: now.day ?? 1 };
  };

  function begin(index) {
    const { from, to } = legs[index];
    look(to);
    const route = typeof legs[index].route === "string" ? routeOf(legs[index].route) : legs[index].route;
    const { kind } = route;
    const places = Object.keys(route.ends);
    const dir = from === places[0] ? 1 : -1;
    trip.vehicle = on = travelsOn(kind, on);
    const lasts = still ? STILL : !trip.full ? SHORT : kind === "sea" && !on ? ABOARD : FULL[kind];
    const D = (!on && WALKED[kind] ? WALKED : FAR)[kind][trip.full ? 0 : 1];
    const env = { ...viewOf(kind, w, h), D };
    const scene = SCENERY[route.id](env);
    let age = 0;
    let rate = 1;
    let slow = 0;
    let way = 0; // 0–1, from `from` to `to`
    leg = {
      trip, index, route, kind, from, to, places, dir, lasts, D, env, scene,
      anchor: Math.round(w * (dir > 0 ? 0.36 : 0.64)),
      age: () => age,
      way: () => way,
      c: () => (dir > 0 ? way : 1 - way),
      cam: () => (dir > 0 ? way : 1 - way) * D,
      gone: () => way * D,
      bump: () => (slow = 0.55),
      slowed: () => slow > 0,
      tick(dt, boost) {
        slow = Math.max(0, slow - dt);
        rate += ((boost ? HURRY : 1) * (slow ? 0.4 : 1) - rate) * Math.min(1, dt * 7);
        age = Math.min(lasts, age + dt * rate);
        way = still ? (dir > 0 ? scene.pose ?? 0.5 : 1 - (scene.pose ?? 0.5)) : !trip.full ? age / lasts : scene.pace ? scene.pace(age / lasts, dir) : glideOf(age / lasts, ...(scene.glide ?? [0.02, 0.02]));
      },
      jump: (to) => (age = Math.max(age, to)),
      hour: () => when?.hour ?? null,
      // how dark it is, here or at k of the way, and in a place
      dark: (k = leg.c()) => (when ? darkOn(suns, k, when.hour) : 0),
      nightIn: (place) => (when ? darkOn([[0, place]], 0, when.hour) : 0),
      hung: () => now().hung, // the sun and the moon
    };
    const suns = scene.rides ?? scene.suns;
    leg.suns = suns;
    leg.tick(0, false);
    leg.ride = RIDE[kind](leg);
    leg.ride.step(0, { dx: 0, dy: 0, boost: false }, []);
  }
  begin(0);

  const left = () => leg.lasts - leg.age();
  const piecesAt = (c) => piecesOf(leg.scene, leg.env, leg.route.id, c, still ? 0 : trip.total, when);
  // the same for everybody who asks between two steps
  let shown = null;
  const now = () => {
    if (shown) return shown;
    shown = piecesAt(leg.c());
    if (!when) return shown;
    const [grade, dark] = [gradeOn(leg.suns, leg.c(), when.hour), leg.dark()];
    shown.light = lightOn(grade, dark);
    shown.near = dark > 0 ? lightOn(softer(grade, dark * 0.45), dark) : shown.light;
    return shown;
  };
  // What will be seen in a moment is painted already, one picture a step, so it never comes all at once.
  const ready = new Map();
  const given = new Set();
  function prepare() {
    if (!given.size) return; // nobody looks
    const soon = piecesAt(clamp(leg.c() + (leg.dir * SOON) / leg.lasts));
    const one = [...soon.back, ...soon.front].find(({ key }) => !given.has(key) && !ready.has(key));
    if (!one) return;
    const g = gridSurface(one.w, one.h);
    one.paint(g);
    if (ready.size > 40) ready.delete(ready.keys().next().value);
    ready.set(one.key, g);
  }
  const painted = (piece) => ({ ...piece, paint(s) {
    const g = ready.get(piece.key);
    given.add(piece.key);
    ready.delete(piece.key);
    if (g && s.data?.length === g.data.length) s.data.set(g.data);
    else piece.paint(s);
  } });
  // What moves, in the light of the hour. raw: it's light itself · near: a lamp is beside it · glow, shines(): what shines of it.
  const lit = (list) => {
    const { light, near } = now();
    if (!light) return list;
    return list.flatMap((d) => {
      if (d.raw) return [d];
      const seen = (d.near ? near : light).paint(d);
      if (light.dark < 0.05) return [seen];
      const gleam = d.shines?.();
      const glow = d.glow ?? (gleam && { key: `${d.key}:gleam`, paint: (s) => blit(s, gleam.data, gleam.w, gleam.h, 0, 0, { flip: d.flip }) });
      return glow ? [seen, { ...d, ...glow, sortY: d.sortY + 0.05, alpha: (d.alpha ?? 1) * light.dark }] : [seen];
    });
  };
  const starry = () => !still && leg.dark() > 0.5 && !["cave", "mine", "portal"].includes(leg.kind);
  return {
    get leg() {
      return leg.index;
    },
    legs: legs.length,
    get place() {
      return leg.to;
    },
    get kind() {
      return leg.kind;
    },
    get lasts() {
      return leg.lasts;
    },
    // how far the leg is, from 0 to `lasts` (Shift makes it go faster)
    age: () => leg.age(),
    over: () => leg.index === last && left() <= 0,
    // to the end: only the blinds are left. Not in the first second of a whole crossing: the key that got them in may still be down.
    skip() {
      if (trip.full && trip.total < 1) return false;
      for (let i = leg.index; i < last; i += 1) begin(i + 1);
      leg.jump(leg.lasts - (still ? 0 : OPENS));
      shown = null;
      return true;
    },
    steers: trip.full,
    // 0: the picture covers everything · up to 1: the city is seen
    opening: () => (still || leg.index < last ? 0 : clamp(1 - left() / OPENS)),
    slats(open) {
      const wide = Math.ceil(SLAT * (1 - open));
      return Array.from({ length: Math.ceil(w / SLAT) }, (_, i) => ({ x: i * SLAT, w: wide }));
    },
    step(dt, input = {}) {
      const events = [];
      const seconds = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
      const keys = trip.full ? { dx: Math.sign(input.dx ?? 0), dy: Math.sign(input.dy ?? 0), boost: Boolean(input.boost) } : { dx: 0, dy: 0, boost: false };
      trip.total += seconds;
      shown = null;
      if (!still) look(leg.to);
      leg.tick(seconds, keys.boost);
      if (!still) leg.ride.step(seconds, keys, events);
      if (left() <= 0 && leg.index < last) {
        trip.before = leg.kind;
        begin(leg.index + 1);
        events.push({ type: "leg", kind: leg.kind, to: leg.to });
      }
      if (!still) prepare();
      return events;
    },
    layers: () => now().back.map(painted),
    drawables(t) {
      const out = [...now().front.map((p) => ({ ...painted(p), sortY: h, layer: 4 })), ...lit(leg.ride.drawables(still ? 0 : t)), ...(starry() ? fallingStar(leg, t, leg.scene.horizon ?? leg.env.gy) : [])];
      if (trip.full) out.push(...written(leg));
      // between two legs: the blinds close and open again
      const shut = still ? 0 : Math.max(leg.index < last ? 1 - left() / CURTAIN : 0, leg.index > 0 ? 1 - leg.age() / CURTAIN : 0);
      if (shut > 0) out.push({ key: null, x: 0, y: 0, w, h, sortY: h, layer: 9, paint: (s) => { for (let x = 0; x < w; x += SLAT) s.rect(x, 0, Math.ceil(SLAT * Math.min(1, shut)), h, OUTLINE); } });
      return out;
    },
    // What stands over it: `life` s of the leg, so it doesn't hide a long crossing.
    words: () => ({ title: leg.route.name, sub: "", age: leg.age(), life: Math.min(leg.lasts, 3.2) }),
    // For world-sound.js: the engine, how fast (0–1), how much air there is outside (0–1).
    sound: () => (still || (leg.index === last && left() <= OPENS) ? null : { engine: leg.ride.engine, speed: leg.ride.speed(), air: 1, ...leg.ride.hears?.() }),
    found: () => trip.found,
  };
}
