// Loxper world: the sounds that are computed sample by sample, because a few beeps can't make them: a foot, a hoof and an
// iron leg on every kind of ground, and the engine of everything there is to ride. Also what an engine does while you drive (revs,
// gears, throttle, steps). Pure: numbers in, numbers out; world-sound.js plays them.

export const RATE = 32000; // samples a second
const TAU = Math.PI * 2;

// The same seed gives the same sound.
export function dice(seed) {
  let a = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (random, low, high) => low + random() * (high - low);
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// ---------------------------------------------------------------- pieces of a footstep

// Something struck that rings and dies out. d: seconds until it can't be heard.
export function ring(out, { at = 0, f, to = f, d, g, a = 0.0006 }) {
  const from = Math.floor(at * RATE);
  const n = Math.min(out.length - from, Math.ceil(d * RATE));
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    phase += (TAU * (to + (f - to) * Math.exp((-6 * t) / d))) / RATE;
    out[from + i] += Math.sin(phase) * g * Math.min(1, t / a) * Math.exp((-6.9 * t) / d);
  }
}

// A rub or a swish: noise between two frequencies, coming in over a and dying out by d.
export function rub(out, random, { at = 0, d, a = 0.003, g, low, high }) {
  const from = Math.floor(at * RATE);
  const n = Math.min(out.length - from, Math.ceil(d * RATE));
  const up = 1 - Math.exp((-TAU * high) / RATE);
  const down = 1 - Math.exp((-TAU * low) / RATE);
  let [one, two, base] = [0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    one += up * (random() * 2 - 1 - one);
    two += up * (one - two);
    base += down * (two - base);
    out[from + i] += (two - base) * g * Math.min(1, t / a) * Math.exp((-6.2 * Math.max(0, t - a)) / (d - a));
  }
}

// Many tiny things giving way: blades, crystals, pebbles. Most are quiet, a few stand out.
export function grains(out, random, { at = 0, d, n, low, high, last = 0.004, g }) {
  for (let i = 0; i < n; i += 1) {
    const f = low * (high / low) ** random();
    ring(out, { at: at + d * random() ** 1.4, f, to: f * between(random, 0.8, 1), d: last * between(random, 0.6, 1.8), g: g * random() ** 2.2, a: 0.0002 });
  }
}

// ---------------------------------------------------------------- a foot on the ground

// One touch of the ground: g how hard, w how much weight is in it (the low part), spot: which board, plate or stone it is
// (0–1), the same one for the heel and the sole.
const TOUCH = {
  grass(out, r, { at, g, w }) {
    ring(out, { at, f: between(r, 88, 108), to: 56, d: 0.07, g: 0.3 * g * w, a: 0.004 });
    rub(out, r, { at, d: between(r, 0.07, 0.12), a: 0.012, g: 1.3 * g, low: 420, high: between(r, 1100, 1900) });
    grains(out, r, { at, d: 0.09, n: Math.round(between(r, 5, 13)), low: 1500, high: 4600, last: 0.004, g: 0.17 * g });
  },
  sand(out, r, { at, g, w }) {
    ring(out, { at, f: 82, to: 48, d: 0.08, g: 0.26 * g * w, a: 0.006 });
    rub(out, r, { at, d: between(r, 0.12, 0.18), a: between(r, 0.018, 0.03), g: 1.3 * g, low: 400, high: between(r, 1100, 1800) });
    grains(out, r, { at: at + 0.01, d: 0.13, n: 34, low: 1800, high: 5200, last: 0.0022, g: 0.09 * g });
  },
  snow(out, r, { at, g, w }) {
    ring(out, { at, f: 96, to: 60, d: 0.06, g: 0.3 * g * w, a: 0.005 });
    const long = between(r, 0.08, 0.13);
    const pitch = between(r, 0.85, 1.2);
    grains(out, r, { at, d: long, n: 62, low: 520 * pitch, high: 1700 * pitch, last: 0.011, g: 0.3 * g });
    grains(out, r, { at: at + 0.015, d: long, n: 34, low: 1900, high: 4600, last: 0.004, g: 0.15 * g });
    rub(out, r, { at, d: long + 0.02, a: 0.02, g: 0.42 * g, low: 500, high: 2000 });
  },
  stone(out, r, { at, g, w, spot }) {
    // sometimes the heel, sometimes the flat of the shoe
    const flat = r();
    const shoe = 0.76 * 1.7 ** spot;
    ring(out, { at, f: 132 * shoe, to: 84 * shoe, d: between(r, 0.04, 0.07), g: (0.26 + 0.22 * flat) * g * w });
    ring(out, { at, f: 410 * shoe, d: between(r, 0.02, 0.04), g: between(r, 0.2, 0.42) * g });
    ring(out, { at, f: 1130 * shoe, d: 0.016, g: between(r, 0.12, 0.32) * g * (1.2 - flat) });
    rub(out, r, { at, d: 0.02 + 0.02 * flat, a: 0.0008, g: between(r, 0.8, 1.2) * g, low: 900 - 400 * flat, high: 3800 - 1200 * flat });
    grains(out, r, { at: at + 0.006, d: 0.05, n: Math.round(between(r, 2, 8)), low: 2600, high: 6000, last: 0.002, g: 0.14 * g });
  },
  gravel(out, r, { at, g, w }) {
    ring(out, { at, f: 104, to: 66, d: 0.06, g: 0.4 * g * w, a: 0.003 });
    grains(out, r, { at, d: between(r, 0.07, 0.12), n: Math.round(between(r, 22, 36)), low: 700, high: 4800, last: 0.007, g: 0.52 * g });
    rub(out, r, { at, d: 0.09, a: 0.006, g: 0.5 * g, low: 700, high: 2600 });
  },
  metal(out, r, { at, g, w, spot }) {
    // every plate rings on its own notes
    const plate = 205 * 1.7 ** spot;
    for (const [ratio, loud, long] of [[1, 0.2, 0.17], [1.59, 0.15, 0.13], [2.31, 0.11, 0.1], [3.17, 0.07, 0.08], [4.6, 0.05, 0.05]]) {
      const f = plate * ratio * between(r, 0.98, 1.02);
      ring(out, { at, f, d: long * between(r, 0.7, 1.15), g: loud * g * between(r, 0.5, 1.2) });
    }
    const under = 0.72 * 1.9 ** spot;
    ring(out, { at, f: 124 * under, to: 88 * under, d: between(r, 0.045, 0.075), g: between(r, 0.18, 0.36) * g * w });
    rub(out, r, { at, d: 0.016, a: 0.0006, g: 0.55 * g, low: 1200, high: 4200 });
  },
  wood(out, r, { at, g, w, spot }) {
    // every board is longer or shorter than the next
    const board = 100 * 2 ** spot;
    ring(out, { at, f: board, to: board * 0.94, d: between(r, 0.07, 0.12), g: between(r, 0.3, 0.5) * g * w });
    ring(out, { at, f: board * 2.18, d: 0.06, g: between(r, 0.24, 0.44) * g });
    ring(out, { at, f: board * 3.9, d: 0.035, g: 0.2 * g });
    rub(out, r, { at, d: 0.03, a: 0.0012, g: 0.95 * g, low: 260, high: 1700 });
  },
  // trodden or tilled: dull, with a few crumbs
  earth(out, r, { at, g, w, spot }) {
    const f = 92 * 1.35 ** spot;
    ring(out, { at, f, to: f * 0.62, d: between(r, 0.06, 0.09), g: 0.46 * g * w, a: 0.003 });
    ring(out, { at, f: f * 2.7, to: f * 2, d: 0.03, g: 0.2 * g });
    rub(out, r, { at, d: between(r, 0.05, 0.09), a: 0.004, g: 1.1 * g, low: 260, high: between(r, 900, 1500) });
    grains(out, r, { at: at + 0.008, d: 0.08, n: Math.round(between(r, 5, 13)), low: 900, high: 3200, last: 0.005, g: 0.24 * g });
  },
  // moss and whatever grows on the other side: soft, a little wet
  moss(out, r, { at, g, w }) {
    ring(out, { at, f: between(r, 84, 100), to: 52, d: 0.09, g: 0.4 * g * w, a: 0.006 });
    rub(out, r, { at, d: between(r, 0.09, 0.14), a: 0.014, g: 1.3 * g, low: 240, high: between(r, 700, 1100) });
    for (let i = 0; i < 3; i += 1) ring(out, { at: at + 0.02 + r() * 0.06, f: between(r, 420, 800), to: between(r, 900, 1300), d: 0.018, g: 0.09 * g });
  },
  // the pale paths of the other side: every stone has a note, and they belong together
  crystal(out, r, { at, g, w, spot }) {
    const note = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, Math.floor(spot * 9))] / 12);
    ring(out, { at, f: 150, to: 96, d: 0.05, g: 0.3 * g * w });
    ring(out, { at, f: note, d: between(r, 0.16, 0.26), g: 0.2 * g, a: 0.002 });
    ring(out, { at, f: note * 2.76, d: 0.09, g: 0.07 * g, a: 0.001 });
    rub(out, r, { at, d: 0.025, a: 0.001, g: 0.7 * g, low: 700, high: 3400 });
  },
};
export const GROUNDS = Object.keys(TOUCH);

// How the parts of the foot come down: [when, how hard, how much weight].
const GAITS = {
  walk: (r) => [[0, 1, 1], [between(r, 0.052, 0.078), between(r, 0.36, 0.55), 0.35], [between(r, 0.115, 0.14), between(r, 0.06, 0.16), 0]],
  run: (r) => [[0, 1, 1.35], [between(r, 0.014, 0.026), between(r, 0.5, 0.75), 0.5], [between(r, 0.066, 0.085), between(r, 0.12, 0.26), 0]],
  heavy: (r) => [[0, 1, 1.6], [between(r, 0.07, 0.1), between(r, 0.5, 0.7), 0.8], [between(r, 0.15, 0.17), between(r, 0.08, 0.16), 0]],
};
export const VARIANTS = 9; // different footsteps for every ground and gait
const STEP_SECONDS = 0.34;
const LOUD = { grass: 0.11, sand: 0.1, snow: 0.12, stone: 0.12, gravel: 0.12, metal: 0.115, wood: 0.13, earth: 0.12, moss: 0.105, crystal: 0.11 }; // the loudest 30 ms

export function makeStep(ground, variant = 0, gait = "walk") {
  const kind = TOUCH[ground] ? ground : "stone";
  const random = dice(GROUNDS.indexOf(kind) * 1009 + Object.keys(GAITS).indexOf(gait) * 131 + variant);
  const out = new Float32Array(Math.floor(STEP_SECONDS * RATE));
  const spot = (((variant * 4) % VARIANTS) + between(random, 0.35, 0.65)) / VARIANTS;
  for (const [at, g, w] of GAITS[gait](random)) TOUCH[kind](out, random, { at: at + 0.001, g, w, spot });
  if (kind === "wood" && variant % 4 === 3) creak(out, random);
  return level(fadeEnds(out), LOUD[kind] * between(random, 0.86, 1.14) * (gait === "run" ? 1.2 : gait === "heavy" ? 1.15 : 1));
}

// ---------------------------------------------------------------- hooves, paws and iron legs

const HARD = { stone: 1, metal: 1.12, crystal: 1.3, wood: 0.62, gravel: 0.45 }; // what a hoof rings on, and how high
const FEET = {
  // a hoof is a small cup: it knocks on stone and is only felt on grass
  hoof(out, r, ground, spot) {
    const hard = HARD[ground];
    ring(out, { f: 118, to: 66, d: 0.075, g: 0.62, a: 0.002 });
    if (hard) {
      const cup = 640 * hard * 1.4 ** spot;
      for (const [ratio, g, d] of [[1, 0.5, 0.05], [1.63, 0.34, 0.035], [2.9, 0.16, 0.02]]) ring(out, { f: cup * ratio, d: d * between(r, 0.8, 1.2), g: g * between(r, 0.8, 1.2) });
    }
    TOUCH[ground](out, r, { at: 0.001, g: hard ? 0.35 : 0.75, w: 1.3, spot });
  },
  // a camel's foot is a cushion
  pad(out, r, ground, spot) {
    ring(out, { f: 88, to: 50, d: 0.11, g: 0.5, a: 0.008 });
    rub(out, r, { d: 0.12, a: 0.02, g: 1, low: 180, high: 900 });
    TOUCH[ground](out, r, { at: 0.006, g: 0.4, w: 0.8, spot });
  },
  paw(out, r, ground, spot) {
    TOUCH[ground](out, r, { at: 0.001, g: 0.55, w: 0.35, spot });
    if (HARD[ground]) grains(out, r, { d: 0.02, n: 4, low: 2600, high: 5200, last: 0.003, g: 0.3 }); // the claws
  },
  // tons of it, and every plate answers
  iron(out, r, ground, spot) {
    ring(out, { f: 74, to: 38, d: 0.24, g: 0.9, a: 0.003 });
    ring(out, { f: 170, to: 96, d: 0.12, g: 0.5, a: 0.002 });
    const plate = 236 * 1.3 ** spot;
    for (const [ratio, g, d] of [[1, 0.2, 0.26], [1.52, 0.17, 0.2], [2.27, 0.13, 0.15], [3.64, 0.08, 0.1]]) ring(out, { f: plate * ratio * between(r, 0.98, 1.02), d, g });
    TOUCH[ground](out, r, { at: 0.002, g: 0.9, w: 1.6, spot });
    rub(out, r, { at: 0.09, d: 0.2, a: 0.03, g: 0.5, low: 1500, high: 5000 }); // the piston lets go
  },
  claw(out, r, ground, spot) {
    for (const [at, g] of [[0, 1], [between(r, 0.012, 0.03), 0.6]]) {
      ring(out, { at, f: 1250 * 1.6 ** spot, d: 0.016, g: 0.4 * g });
      ring(out, { at, f: 2900 * 1.2 ** spot, d: 0.008, g: 0.22 * g });
    }
    TOUCH[ground](out, r, { at: 0.001, g: 0.3, w: 0.5, spot });
  },
};
// wheels over a gap in the rails: two axles, one after the other
FEET.joint = (out, r) => {
  for (const [at, g] of [[0, 1], [0.075, 0.8]]) {
    ring(out, { at, f: 128, to: 74, d: 0.09, g: 0.7 * g, a: 0.002 });
    ring(out, { at, f: between(r, 880, 960), d: 0.05, g: 0.16 * g });
    rub(out, r, { at, d: 0.035, a: 0.001, g: 0.9 * g, low: 400, high: 2600 });
  }
};
const FOOT_LOUD = { joint: 0.1, hoof: 0.13, pad: 0.1, paw: 0.05, iron: 0.17, claw: 0.055 };

/** One foot of an animal or a machine on the ground. foot: hoof, pad, paw, iron or claw. */
export function makeFall(foot, ground, variant = 0) {
  const under = TOUCH[ground] ? ground : "stone";
  const kind = FEET[foot] ? foot : "hoof";
  const random = dice(5003 + Object.keys(FEET).indexOf(kind) * 733 + GROUNDS.indexOf(under) * 97 + variant);
  const out = new Float32Array(Math.floor(STEP_SECONDS * RATE));
  FEET[kind](out, random, under, (((variant * 4) % VARIANTS) + between(random, 0.35, 0.65)) / VARIANTS);
  return level(fadeEnds(out), FOOT_LOUD[kind] * between(random, 0.84, 1.16));
}

// A board that gives a little: it sticks and slips.
function creak(out, random) {
  const [from, to] = [between(random, 260, 380), between(random, 420, 560)];
  const start = Math.floor(0.05 * RATE);
  const n = Math.floor(0.16 * RATE);
  let [phase, soft] = [0, 0];
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    phase += (from + (to - from) * u + Math.sin(u * 40) * 18) / RATE;
    soft += 0.35 * ((phase % 1) * 2 - 1 - soft);
    out[start + i] += soft * 0.05 * Math.sin(Math.PI * u) ** 2;
  }
}

export function fadeEnds(out) {
  const n = Math.floor(0.03 * RATE);
  for (let i = 0; i < n; i += 1) out[out.length - 1 - i] *= i / n;
  out[0] = 0;
  return out;
}

// The loudest moment gets this loudness, and nothing gets past 0.9.
const DEEP = 1 - Math.exp((-TAU * 220) / RATE);
export function level(out, goal, window = Math.floor(0.03 * RATE)) {
  const heard = new Float32Array(out.length);
  let [sum, most, peak, low] = [0, 0, 0, 0];
  for (let i = 0; i < out.length; i += 1) {
    low += DEEP * (out[i] - low);
    heard[i] = out[i] - low * 0.8; // what a laptop's speakers can't play doesn't count as loud
    sum += heard[i] * heard[i] - (i >= window ? heard[i - window] * heard[i - window] : 0);
    most = Math.max(most, sum);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const by = Math.min(goal / Math.sqrt(most / Math.min(window, out.length) + 1e-12), 0.9 / (peak + 1e-9));
  for (let i = 0; i < out.length; i += 1) out[i] *= by;
  return out;
}

// Which footstep comes next: never one of the last few.
export function nextVariant(recent, random = Math.random) {
  const free = Array.from({ length: VARIANTS }, (_, i) => i).filter((i) => !recent.includes(i));
  const pick = free[Math.floor(random() * free.length)];
  recent.push(pick);
  if (recent.length > 4) recent.shift();
  return pick;
}

// ---------------------------------------------------------------- the engines

// fires: when each cylinder fires, as a part of the engine's cycle (two turns); each: how loud each one is. idle and red:
// turns a minute. gears: the speed (1 = the vehicle's usual top) each gear reaches at red; none: it pulls through one long
// gear, like a scooter. pipe: the exhaust's own note, Hz; body: what rings with it [Hz, how much]; soft: how round each
// bang is, ms; dirt: how rough; knock: a diesel's hard click; tick: valves and chain; bright: Hz; heavy: how slowly the
// revs follow; pops: it spits when you let go. whine: an electric motor's notes, as [times a turn, how much].
// Not everything has an engine like that. steam: puffs and a pump. rush: air, [[Hz, how sharp, how much]], with a chord in it.
// legs: which feet, and when they come down in each gait [until this speed, cycles a second, when in the cycle].
// on: "water" or "air" (no wheels on the ground). wet: it bubbles, the exhaust is under water. g: how loud; rattle: what's loose
// on it [sound, how often, how loud, how high]; now: what's heard now and then [sound, from, to (seconds), how loud].
const PETROL = { dirt: 0.5, knock: 0, tick: 0.12, bright: 3200, heavy: 1, pops: 0, soft: 1.1 };
export const ENGINES = {
  bike: {
    meadow: { ...PETROL, name: "a classic twin", fires: [0, 0.5], each: [1, 0.86], idle: 1050, red: 6200, gears: [0.42, 0.8, 1.36], pipe: 88, body: [[190, 1.1], [420, 0.7], [980, 0.35]], pops: 3 },
    sand: { ...PETROL, name: "a dirt bike's single", fires: [0], each: [1], idle: 1750, red: 9200, gears: [0.38, 0.76, 1.34], pipe: 122, body: [[260, 1], [640, 0.9], [1500, 0.6]], soft: 0.7, dirt: 0.75, bright: 4600, heavy: 0.75, pops: 4 },
    snow: { ...PETROL, name: "a snowmobile's two-stroke", fires: [0, 0.25, 0.5, 0.75], each: [1, 0.8, 0.94, 0.84], idle: 1500, red: 7600, gears: null, pipe: 165, body: [[330, 1], [760, 0.8], [1700, 0.5]], soft: 0.6, dirt: 0.8, bright: 4800, tick: 0.2 },
    neon: { name: "a light bike's motor", whine: [[2, 0.2], [4, 0.5], [8, 0.42], [12, 0.24], [16, 0.12], [24, 0.05]], back: [[4, 0.3], [6, 0.4], [10, 0.32], [20, 0.1]], idle: 260, red: 5600, gears: null, hum: 62, air: 0.1, bright: 5200, heavy: 1.2 },
    rust: { ...PETROL, name: "a chopper's V-twin", fires: [0, 0.4375], each: [1, 0.9], idle: 760, red: 4700, gears: [0.5, 1.34], pipe: 62, body: [[120, 1.2], [270, 0.9], [610, 0.45]], soft: 1.7, dirt: 0.6, bright: 2500, tick: 0.16, heavy: 1.35, pops: 4 },
    harbor: { ...PETROL, name: "a scooter's small single", fires: [0], each: [1], idle: 1700, red: 7800, gears: null, pipe: 150, body: [[310, 1], [820, 0.7], [1900, 0.3]], soft: 0.9, dirt: 0.35, bright: 3600, tick: 0.2, heavy: 0.9 },
    cave: { name: "a mine bike's old motor", whine: [[1, 0.3], [2, 0.42], [6, 0.34], [7, 0.3], [13, 0.12]], back: [[1, 0.3], [3, 0.36], [7, 0.3]], idle: 340, red: 4200, gears: null, hum: 50, air: 0.1, bright: 2600, heavy: 1.5 },
    rift: { name: "a thing that hums in fifths", whine: [[6, 0.42], [9, 0.36], [13.5, 0.2], [18, 0.1]], back: [[6, 0.36], [8, 0.3], [12, 0.14]], idle: 1100, red: 3300, gears: null, hum: 66, air: 0.3, bright: 3400, heavy: 2.2 },
    orbit: { name: "a hover bike's turbine", whine: [[3, 0.18], [7, 0.32], [14, 0.4], [21, 0.12]], back: [[3, 0.2], [7, 0.4], [10, 0.22]], idle: 900, red: 5200, gears: null, hum: 47, air: 0.55, bright: 4200, heavy: 2 },
  },
  hauler: {
    meadow: { ...PETROL, name: "a tractor's three-cylinder diesel", fires: [0, 1 / 3, 2 / 3], each: [1, 0.82, 0.92], idle: 720, red: 2150, gears: [0.55, 1.32], pipe: 74, body: [[150, 1.1], [330, 0.8], [720, 0.4]], soft: 1.9, knock: 0.55, tick: 0.2, bright: 2600, heavy: 2.4 },
    sand: { ...PETROL, name: "an old pickup's V8", fires: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875], each: [1, 0.62, 0.94, 0.9, 0.58, 0.96, 0.66, 0.72], idle: 620, red: 3900, gears: [0.52, 1.34], pipe: 68, body: [[135, 1.2], [300, 0.8], [640, 0.35]], soft: 1.8, dirt: 0.4, bright: 2200, heavy: 1.7, pops: 2 },
    snow: { ...PETROL, name: "a snowcat's six-cylinder diesel", fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], each: [1, 0.86, 0.94, 0.82, 0.96, 0.88], idle: 700, red: 2300, gears: null, pipe: 70, body: [[140, 1], [310, 0.8], [800, 0.4]], soft: 1.8, knock: 0.4, tick: 0.16, bright: 2500, heavy: 2.4, turbo: 0.12 },
    neon: { name: "an electric tug", whine: [[2, 0.3], [6, 0.5], [12, 0.3], [18, 0.1]], back: [[4, 0.35], [9, 0.4], [18, 0.12]], idle: 240, red: 4200, gears: null, hum: 50, air: 0.12, bright: 3600, heavy: 2 },
    rust: { ...PETROL, name: "an iron diesel with two big cylinders", fires: [0, 0.5], each: [1, 0.88], idle: 430, red: 1450, gears: [0.55, 1.32], pipe: 52, body: [[105, 1.3], [230, 0.9], [560, 0.5]], soft: 2.6, knock: 0.7, tick: 0.26, bright: 2200, heavy: 3 },
    harbor: { ...PETROL, name: "a port tug's four-cylinder diesel", fires: [0, 0.25, 0.5, 0.75], each: [1, 0.84, 0.95, 0.88], idle: 740, red: 2500, gears: [0.55, 1.32], pipe: 82, body: [[165, 1], [360, 0.8], [900, 0.4]], soft: 1.6, knock: 0.5, tick: 0.18, bright: 2700, heavy: 2.1 },
    cave: { name: "an ore tractor's accumulators", whine: [[1, 0.36], [3, 0.44], [4, 0.3], [9, 0.24], [10, 0.12]], back: [[1, 0.34], [4, 0.38], [9, 0.14]], idle: 230, red: 3100, gears: null, hum: 50, air: 0.1, bright: 2200, heavy: 2.6 },
    rift: { name: "something large that sings low", whine: [[4, 0.46], [6, 0.34], [8, 0.2], [15, 0.08]], back: [[4, 0.42], [5, 0.26], [8, 0.14]], idle: 800, red: 2300, gears: null, hum: 49, air: 0.35, bright: 2300, heavy: 3 },
    orbit: { name: "a rover's six wheel motors", whine: [[1, 0.2], [3, 0.4], [5, 0.34], [11, 0.24], [22, 0.08]], back: [[3, 0.3], [8, 0.36], [16, 0.12]], idle: 220, red: 4600, gears: null, hum: 56, air: 0.08, bright: 3000, heavy: 2 },
  },
};
// Everything else there is to ride (RIDES in city-kit.js).
Object.assign(ENGINES, Object.fromEntries(Object.entries({
  pickup: { ...PETROL, name: "an old pickup's straight six", g: 0.28, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], each: [1, 0.8, 0.93, 0.76, 0.97, 0.84], idle: 640, red: 4100, gears: [0.42, 0.8, 1.36], pipe: 78, body: [[150, 1.1], [340, 0.8], [760, 0.35]], soft: 1.6, dirt: 0.4, tick: 0.22, bright: 2400, heavy: 1.6, pops: 1, rattle: ["rattle", 5, 0.2, 0.7] },
  buggy: { ...PETROL, name: "a dune buggy's flat four", g: 0.27, fires: [0, 0.25, 0.5, 0.75], each: [1, 0.72, 0.95, 0.66], idle: 880, red: 5400, gears: [0.46, 0.86, 1.36], pipe: 112, body: [[215, 1], [520, 0.9], [1250, 0.55]], soft: 1, dirt: 0.7, tick: 0.42, bright: 3900, heavy: 0.95, pops: 4, rattle: ["springs", 4, 0.16, 1] },
  snowmobile: { ...PETROL, name: "a snowmobile's triple", g: 0.27, fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], each: [1, 0.7, 0.84, 0.94, 0.74, 0.86], idle: 1250, red: 6900, gears: null, pipe: 138, body: [[280, 1.1], [640, 0.9], [1450, 0.5]], soft: 0.75, dirt: 0.85, tick: 0.16, bright: 4300, heavy: 1.15, slides: 1 },
  steamcar: { name: "a steam car", g: 0.4, steam: { puffs: 4, low: 340, high: 1900, thump: 78, clank: 0.3 }, rest: 0.4, idle: 46, red: 390, gears: null, heavy: 2.4, rattle: ["rattle", 3, 0.16, 0.55], now: [["valve", 7, 20, 0.35]] },
  trike: { ...PETROL, name: "a cargo trike's little two-stroke", fires: [0, 0.5], each: [1, 0.93], idle: 1150, red: 5200, gears: [0.62, 1.34], pipe: 176, body: [[360, 1], [900, 0.8], [2100, 0.35]], soft: 0.8, dirt: 0.55, tick: 0.32, bright: 3700, heavy: 0.8, g: 0.24, rattle: ["rattle", 4, 0.14, 1.25] },
  jetski: { ...PETROL, name: "a water scooter's jet", g: 0.28, fires: [0, 1 / 3, 2 / 3], each: [1, 0.86, 0.94], idle: 1300, red: 7400, gears: null, pipe: 148, body: [[300, 1], [720, 0.8], [1700, 0.4]], soft: 0.7, dirt: 0.8, bright: 3800, heavy: 0.8, on: "water", wet: 0.55 },
  boat: { ...PETROL, name: "a motorboat's outboard", g: 0.3, fires: [0, 0.5], each: [1, 0.9], idle: 780, red: 4900, gears: null, pipe: 92, body: [[180, 1.1], [430, 0.8], [980, 0.4]], soft: 1.3, dirt: 0.6, tick: 0.2, bright: 2700, heavy: 1.5, on: "water", wet: 0.7 },
  crawler: { ...PETROL, name: "a mine crawler's slow twin diesel", g: 0.45, fires: [0, 0.4], each: [1, 0.82], idle: 520, red: 1750, gears: [0.6, 1.32], pipe: 60, body: [[120, 1.2], [280, 0.9], [680, 0.45]], soft: 2.2, knock: 0.6, tick: 0.24, bright: 2300, heavy: 2.4, rattle: ["track", 9, 0.3, 1] },
  hovercar: { name: "a hover car's twin fans", g: 0.19, whine: [[3, 0.3], [5, 0.34], [10, 0.4], [15, 0.2], [30, 0.06]], back: [[3, 0.3], [5, 0.34], [9, 0.26]], idle: 620, red: 3900, gears: null, hum: 55, air: 0.42, bright: 3600, heavy: 1.7, on: "air" },
  hoverboard: { name: "a hoverboard's coils", whine: [[5, 0.34], [10, 0.34], [20, 0.26], [25, 0.14]], back: [[5, 0.36], [15, 0.24]], idle: 560, red: 3300, gears: null, hum: 100, air: 0.16, bright: 5200, heavy: 0.8, g: 0.13, on: "air" },
  rover: { name: "a moon rover's big slow motors", g: 0.17, whine: [[1, 0.3], [2, 0.3], [5, 0.42], [6, 0.22], [17, 0.12]], back: [[1, 0.3], [5, 0.38], [11, 0.12]], idle: 260, red: 3900, gears: null, hum: 44, air: 0.06, bright: 2600, heavy: 2.4, rattle: ["springs", 2, 0.12, 0.7] },
  hopper: { name: "a jet hopper's cold gas", g: 0.2, rush: { bands: [[260, 0.7, 1], [900, 0.6, 0.8], [2600, 0.8, 0.34]], chord: [[92, 0.1]], beats: 23, deep: 0.35 }, rest: 0.45, idle: 100, red: 190, gears: null, heavy: 1.1, on: "air" },
  ray: { name: "a sky ray's wings", rush: { bands: [[180, 0.8, 1], [620, 0.9, 0.5]], chord: [[98, 0.16], [147, 0.2], [220.5, 0.14], [294, 0.06]], beats: 2, deep: 0.75 }, rest: 0.7, idle: 100, red: 170, gears: null, heavy: 3, g: 0.18, on: "air", now: [["call-skyeel", 14, 34, 0.3]] },
  loop: { name: "a loop wheel, singing", whine: [[8, 0.42], [12, 0.34], [16.02, 0.2], [24, 0.14], [40, 0.04]], back: [[8, 0.42], [12, 0.24], [16.02, 0.12]], idle: 760, red: 2700, gears: null, hum: 73, air: 0.05, bright: 4200, heavy: 2.4, g: 0.15 },
  // on legs
  horse: { name: "a horse", legs: { foot: "hoof", gaits: { walk: [0.42, 0.95, [0, 0.24, 0.5, 0.74]], trot: [0.9, 1.45, [0, 0.03, 0.5, 0.53]], gallop: [9, 2.05, [0, 0.15, 0.27, 0.45]] } }, rattle: ["harness", 2.4, 0.16, 1], now: [["call-snort", 9, 26, 0.5]] },
  camel: { name: "a camel", legs: { foot: "pad", gaits: { walk: [0.6, 0.8, [0, 0.2, 0.5, 0.7]], trot: [9, 1.35, [0, 0.06, 0.5, 0.56]] } }, rattle: ["camel-bell", 1.7, 0.2, 1], now: [["call-camel", 16, 40, 0.45]] },
  dogsled: { name: "six dogs and a sled", legs: { foot: "paw", gaits: { walk: [0.4, 1.6, [0, 0.13, 0.27, 0.45, 0.62, 0.8]], gallop: [9, 2.7, [0, 0.11, 0.3, 0.42, 0.63, 0.81]] } }, slides: 1.5, rattle: ["harness", 3.5, 0.12, 1.3], now: [["pant", 1.6, 3.4, 0.4], ["call-husky", 14, 36, 0.4], ["call-dog", 11, 30, 0.35]] },
  beetle: { name: "a giant beetle", legs: { foot: "claw", gaits: { walk: [9, 1.7, [0, 0.05, 0.11, 0.5, 0.55, 0.61]] } }, rush: { bands: [[150, 1.2, 0.7]], chord: [[47, 0.2], [94, 0.3], [141, 0.24], [235, 0.14]], beats: 31, deep: 0.5 }, idle: 100, red: 210, gears: null, heavy: 2, g: 0.095, now: [["call-beetle", 12, 30, 0.4]] },
  walker: { name: "an iron walker", legs: { foot: "iron", gaits: { walk: [0.7, 0.78, [0, 0.5]], trot: [9, 1.15, [0, 0.5]] } }, steam: { puffs: 2, low: 220, high: 1200, thump: 58, clank: 0.45 }, rest: 0.4, idle: 60, red: 250, gears: null, heavy: 2.8, g: 0.32, now: [["valve", 6, 17, 0.4]] },
  // what carries one over a whole crossing (journey.js)
  ferry: { ...PETROL, name: "a ferry's slow diesel", g: 0.53, fires: [0, 0.25, 0.5, 0.75], each: [1, 0.86, 0.95, 0.9], idle: 190, red: 460, gears: null, pipe: 46, body: [[92, 1.3], [210, 0.9], [480, 0.5]], soft: 3.4, knock: 0.35, tick: 0.2, bright: 1700, heavy: 4, on: "water", wet: 0.3 },
  train: { name: "the night train", g: 0.27, rush: { bands: [[95, 0.9, 1], [310, 0.8, 0.55], [1500, 1.4, 0.12]], chord: [[58, 0.16], [116, 0.12], [348, 0.05]], beats: 5, deep: 0.25 }, legs: { foot: "joint", gaits: { walk: [9, 1.5, [0, 0.16]] } }, idle: 100, red: 230, gears: null, heavy: 3, on: "rail" },
  rocket: { name: "a rocket", rush: { bands: [[70, 0.7, 1.2], [240, 0.6, 1], [900, 0.6, 0.45], [2800, 0.8, 0.12]], chord: [[41, 0.14]], beats: 0, deep: 0, crackle: 1 }, rest: 0.3, idle: 100, red: 185, gears: null, heavy: 2, g: 0.7, on: "air" },
  lift: { name: "the mine's lift", g: 0.24, whine: [[1, 0.34], [2, 0.3], [7, 0.36], [8, 0.18]], back: [[1, 0.36], [7, 0.3]], legs: { foot: "joint", gaits: { walk: [9, 0.8, [0, 0.55]] } }, idle: 280, red: 2100, gears: null, hum: 50, air: 0.12, bright: 1900, heavy: 2.6, on: "rail", rattle: ["chain", 5, 0.2, 1] },
  portal: { name: "the way through", rush: { bands: [[420, 1.6, 0.5], [1300, 2.4, 0.3]], chord: [[110, 0.3], [164.8, 0.34], [246.9, 0.32], [370, 0.24], [554.4, 0.16], [831.6, 0.07]], beats: 3, deep: 0.5 }, idle: 100, red: 200, gears: null, heavy: 4, g: 0.24, on: "air" },
  climb: { name: "the wind on the mountain", rush: { bands: [[420, 2.2, 0.8], [780, 3, 0.5], [160, 0.7, 0.4]], chord: [], beats: 1, deep: 0.55 }, idle: 100, red: 150, gears: null, heavy: 5, g: 0.14, on: "air" },
}).map(([kind, engine]) => [kind, { any: engine }])));
export const engineFor = (kind, biome) => {
  const set = ENGINES[kind] ?? ENGINES.bike;
  return set[biome] ?? set.any ?? set.meadow;
};
export const isElectric = (engine) => Boolean(engine.whine);
/** Something that runs all the time; a horse has only its feet. */
export const hasLoop = (engine) => Boolean(engine.fires || engine.whine || engine.steam || engine.rush);

// An engine is recorded at a few speeds, pulling and let go; what's between them is mixed from the nearest two.
const POINTS = 4;
const PARTS = [["whine", motorLoop], ["steam", steamLoop], ["rush", rushLoop]];
export const loopSpeeds = (engine) => Array.from({ length: POINTS }, (_, i) => engine.idle * (engine.red / engine.idle) ** (i / (POINTS - 1)));

// One of those recordings, made to go around without a seam: a whole number of the engine's cycles.
export function makeLoop(engine, point, pulling) {
  const rpm = loopSpeeds(engine)[point];
  const cycle = 120 / rpm; // seconds for two turns
  // wind needs longer than an engine before one notices that it repeats
  const least = engine.rush ? 2.6 : point === 0 ? 1.7 : 1.15;
  const count = Math.max(engine.fires ? 4 : 1, Math.ceil(least / cycle));
  const n = Math.round(count * cycle * RATE);
  const random = dice(Math.round(rpm) * 2 + (pulling ? 1 : 0));
  const make = PARTS.find(([part]) => engine[part])?.[1] ?? bangLoop;
  const raw = make(engine, { rpm, count, n, high: point / (POINTS - 1), pulling, random });
  if (engine.wet) bubbles(raw, engine.wet * (pulling ? 1 : 0.7), random);
  return level(raw, 0.2 * (pulling ? 1 : engine.rest ?? 1), n);
}

// The exhaust is under water: it comes up in bubbles.
function bubbles(out, much, random) {
  const n = out.length;
  const times = Math.round((n / RATE) * 19); // whole ones, so the loop still closes
  const deep = Float32Array.from({ length: times }, () => 0.45 + random() * 0.55);
  for (let i = 0; i < n; i += 1) {
    const at = (i / n) * times;
    out[i] *= 1 - much * deep[Math.floor(at) % times] * Math.sin(Math.PI * (at % 1)) ** 2;
  }
}

// Noise that goes around without a seam: its end is faded into what came before its start.
function roundNoise(n, random) {
  const over = Math.min(Math.floor(0.25 * RATE), n >> 1);
  const long = Float32Array.from({ length: n + over }, () => random() * 2 - 1);
  return (through) => {
    const wet = through(long);
    const out = wet.slice(over);
    for (let i = 0; i < over; i += 1) {
      const u = i / over;
      out[n - over + i] = out[n - over + i] * Math.cos((u * Math.PI) / 2) + wet[i] * Math.sin((u * Math.PI) / 2);
    }
    return out;
  };
}
const bandOf = (f, q) => (x) => {
  const b = band(f, q);
  const out = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i += 1) {
    const y = b.b0 * (x[i] - x2) - b.a1 * y1 - b.a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    out[i] = y1 = y;
  }
  return out;
};

// Air: wings, jets, a rocket, the wind on a train. The faster, the higher and the brighter.
function rushLoop({ rush }, { n, high, pulling, random }) {
  const { bands, chord = [], beats = 0, deep = 0, crackle = 0 } = rush;
  const out = new Float32Array(n);
  const air = roundNoise(n, random);
  for (const [i, [f, q, g]] of bands.entries()) {
    const layer = air(bandOf(f * (1 + high * 0.35), q));
    const much = g * (i ? 0.4 + 0.6 * high : 1) * (i && !pulling ? 0.55 : 1) * Math.sqrt(q) * (f > 500 ? 0.8 : 1.3);
    for (let k = 0; k < n; k += 1) out[k] += layer[k] * much;
  }
  const strokes = Math.round(beats * (n / RATE));
  if (beats) for (let k = 0; k < n; k += 1) out[k] *= 1 - deep * (0.5 + 0.5 * Math.cos((TAU * strokes * k) / n));
  for (const [f, g] of chord) hum(out, Math.round((f * (1 + high * 0.12) * n) / RATE), g, random() * TAU, { sway: 1 + Math.floor(random() * 3), at: random() * TAU, deep: 0.3 });
  // a rocket tears the air: sharp, uneven, and never the same twice
  for (let i = 0; crackle && i < (n / RATE) * (30 + 60 * high); i += 1) {
    const at = Math.floor(random() * n);
    const g = crackle * (pulling ? 0.7 : 0.25) * random() ** 2;
    const long = 60 + Math.floor(random() * 200);
    for (let k = 0; k < long; k += 1) out[(at + k) % n] += g * (1 - (2.4 * k) / long) * Math.exp((-3 * k) / long);
  }
  return out;
}

// Steam: a puff each time a piston lets go, the pump under it, and iron on iron. Let go, it only sighs.
function steamLoop({ steam }, { count, n, high, pulling, random }) {
  const out = new Float32Array(n);
  const add = (at, value) => (out[((at % n) + n) % n] += value);
  const gap = n / (count * steam.puffs);
  const air = roundNoise(n, random);
  const hush = air(bandOf(2600, 0.6));
  for (let k = 0; k < n; k += 1) out[k] = hush[k] * (pulling ? 0.05 : 0.16);
  const puff = Float32Array.from({ length: Math.min(n, Math.floor(0.42 * RATE)) }, () => random() * 2 - 1);
  const [a, b] = [bandOf(steam.low, 0.8)(puff), bandOf(steam.high * (0.8 + high * 0.4), 0.7)(puff)];
  const long = Math.min(puff.length, Math.floor(gap * 0.95));
  for (let i = 0; i < count * steam.puffs; i += 1) {
    const at = Math.round((i + (random() - 0.5) * 0.05) * gap);
    const g = (i % steam.puffs === 0 ? 1 : 0.72) * between(random, 0.85, 1.1) * (pulling ? 1 : 0.35);
    const from = Math.floor(random() * (puff.length - long));
    for (let k = 0; k < long; k += 1) add(at + k, (a[from + k] * 1.6 + b[from + k]) * g * Math.min(1, k / 380) * Math.exp((-5 * k) / long));
    const thump = Math.min(long, Math.floor(0.12 * RATE));
    for (let k = 0; k < thump; k += 1) add(at + k, Math.sin((TAU * steam.thump * k * (1 - (0.25 * k) / thump)) / RATE) * 0.5 * g * Math.min(1, k / 60) * Math.exp((-5 * k) / thump));
    if (i % 2) for (const [f, loud] of [[840, 1], [1390, 0.6], [2260, 0.35]]) for (let k = 0; k < 1500; k += 1) add(at + Math.floor(gap * 0.5) + k, Math.sin((TAU * f * k) / RATE) * steam.clank * 0.22 * loud * Math.exp(-k / 330));
  }
  for (let k = 0; k < n; k += 1) out[k] = Math.tanh(out[k] * 1.6);
  return out;
}

const LEAD = 9000; // samples from the end that fill the filters before the start
function bangLoop(engine, { count, n, high, pulling, random }) {
  const fed = new Float32Array(n); // what goes into the exhaust
  const direct = new Float32Array(n); // what's heard from the engine itself
  const add = (to, at, value) => (to[((at % n) + n) % n] += value);
  const cycle = n / count;
  const uneven = (pulling ? 0.08 : 0.3) + (1 - high) * 0.12; // an engine that idles or slows never fires evenly
  const soft = (engine.soft / 1000) * RATE * (pulling ? 1 : 1.5) * (1 - high * 0.35);
  for (let c = 0; c < count; c += 1) {
    for (const [i, when] of engine.fires.entries()) {
      const at = Math.round((c + when + (random() - 0.5) * 0.014 * (1.4 - high)) * cycle);
      const force = engine.each[i] * (1 - uneven * random()) * (pulling ? 1 : 0.5);
      // the exhaust valve opens: a push, then the pull that follows it
      const long = Math.ceil(soft * 14);
      for (let k = 0; k < long; k += 1) {
        const u = k / soft;
        const pull = Math.max(0, u - 4) / 1.6;
        add(fed, at + k, force * (u * Math.exp(1 - u) - 0.42 * pull * Math.exp(1 - pull)));
      }
      // the burning gas is rough
      const rough = Math.ceil(0.009 * RATE);
      let hiss = 0;
      for (let k = 0; k < rough; k += 1) {
        hiss += 0.42 * (random() * 2 - 1 - hiss);
        add(fed, at + k, hiss * force * engine.dirt * (pulling ? 1.5 : 0.8) * Math.exp((-5 * k) / rough));
      }
      if (engine.knock) {
        const f = between(random, 1250, 1950);
        const click = Math.ceil(0.006 * RATE);
        for (let k = 0; k < click; k += 1) add(direct, at - 30 + k, Math.sin((TAU * f * k) / RATE) * force * engine.knock * 0.55 * Math.exp((-6 * k) / click));
      }
    }
    // valves and chain: twice as often as the cylinders fire, never quite the same
    for (let v = 0; v < engine.fires.length * 2; v += 1) {
      const at = Math.round((c + (v + 0.5) / (engine.fires.length * 2)) * cycle);
      const g = engine.tick * between(random, 0.1, 0.34);
      const f = between(random, 2300, 3600);
      for (let k = 0; k < 70; k += 1) add(direct, at + k, Math.sin((TAU * f * k) / RATE) * g * Math.exp(-k / 14));
    }
  }

  // down the pipe (it comes back turned around), through what rings with it, and out. The loop's end goes through first,
  // so its start already has that tail and nothing is heard where it closes.
  const out = new Float32Array(n);
  const pipe = new Float32Array(Math.max(8, Math.round(RATE / (2 * engine.pipe))));
  const bodies = engine.body.map(([f, g]) => ({ ...band(f, 3.2), g, x1: 0, x2: 0, y1: 0, y2: 0 }));
  const cut = 1 - Math.exp((-TAU * engine.bright * (pulling ? 1.3 : 0.9)) / RATE);
  const push = pulling ? 1.9 : 1.05;
  const near = 1 - Math.exp((-TAU * 330) / RATE);
  const crisp = pulling ? 2.2 : 1.5; // you ride it: the engine's bark is close, not only its boom
  let [spot, back, one, two, low, boom, whistle] = [0, 0, 0, 0, 0, 0, 0];
  for (let pass = 0; pass < 2; pass += 1)
    for (let i = pass ? 0 : Math.max(0, n - LEAD); i < n; i += 1) {
      back += 0.34 * (pipe[spot] - back);
      const x = fed[i] - 0.56 * back;
      pipe[spot] = x;
      spot = (spot + 1) % pipe.length;
      let y = x * 0.75;
      for (const b of bodies) {
        const r = b.b0 * x - b.b0 * b.x2 - b.a1 * b.y1 - b.a2 * b.y2;
        b.x2 = b.x1;
        b.x1 = x;
        b.y2 = b.y1;
        b.y1 = r;
        y += r * b.g;
      }
      y = Math.tanh(y * push) + direct[i];
      one += cut * (y - one);
      two += cut * (one - two);
      low += 0.012 * (two - low); // nothing under about 60 Hz
      boom += near * (two - boom);
      whistle = engine.turbo ? engine.turbo * (0.2 + high) * (pulling ? 1 : 0.4) * 0.5 * Math.sin((TAU * Math.round((n / RATE) * (1700 + high * 1500)) * i) / n) : 0;
      out[i] = two - low + crisp * (two - boom) + whistle;
    }
  return out;
}

// A filter that lets one frequency ring.
function band(f, q) {
  const w = (TAU * f) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  return { b0: alpha / (1 + alpha), a1: (-2 * Math.cos(w)) / (1 + alpha), a2: (1 - alpha) / (1 + alpha) };
}

// Adds a tone that fits `turns` times into the loop, without a sine for every sample. sway, deep: it breathes that often, that much.
function hum(out, turns, g, phase, { sway = 1, at = 0, deep = 0 } = {}) {
  const w = (TAU * turns) / out.length;
  const turn = 2 * Math.cos(w);
  let [last, now] = [Math.sin(phase - w), Math.sin(phase)];
  const much = Float32Array.from({ length: 65 }, (_, i) => g * (1 - deep + deep * Math.sin((TAU * sway * i) / 64 + at)));
  const part = 64 / out.length;
  for (let i = 0; i < out.length; i += 1) {
    const u = i * part;
    const k = u | 0;
    out[i] += now * (much[k] + (much[k + 1] - much[k]) * (u - k));
    [last, now] = [now, turn * now - last];
  }
}

function motorLoop(engine, { count, n, pulling, random }) {
  const raw = new Float32Array(n);
  // a motor's note isn't a pure one: a little of its double, and it breathes
  for (const [order, g] of pulling ? engine.whine : engine.back) {
    const [phase, sway, at] = [random() * TAU, 1 + Math.floor(random() * 3), random() * TAU];
    const turns = Math.round(order * count * 2);
    hum(raw, turns, g, phase, { sway, at, deep: 0.18 });
    hum(raw, turns * 2, g * 0.28, phase * 2, { sway, at, deep: 0.18 });
  }
  const mains = Math.max(1, Math.round((n / RATE) * engine.hum));
  hum(raw, mains, 0.22, 0);
  hum(raw, mains * 3, 0.044, 0);
  const cut = 1 - Math.exp((-TAU * engine.bright) / RATE);
  const white = Float32Array.from({ length: n }, () => random() * 2 - 1); // the same air both times around
  const out = new Float32Array(n);
  let [one, two, air] = [0, 0, 0];
  for (let pass = 0; pass < 2; pass += 1)
    for (let i = pass ? 0 : Math.max(0, n - LEAD); i < n; i += 1) {
      air += 0.2 * (white[i] - air);
      one += cut * (raw[i] + air * engine.air * 2.2 - one);
      two += cut * (one - two);
      out[i] = two;
    }
  return out;
}

// How loud each recording is right now. rpm: the revs; pull: 0 let go – 1 pulling. Returns [{ point, pulling, g, rate }].
export function mixLoops(engine, rpm, pull) {
  if (!hasLoop(engine)) return [];
  const speeds = loopSpeeds(engine);
  const place = clamp((Math.log(Math.max(1, rpm) / engine.idle) / Math.log(engine.red / engine.idle)) * (POINTS - 1), 0, POINTS - 1);
  const p = clamp(pull, 0, 1);
  return speeds.flatMap((speed, point) => {
    const near = Math.max(0, 1 - Math.abs(place - point));
    const g = Math.sin((near * Math.PI) / 2);
    return [true, false].map((pulling) => ({ point, pulling, rate: rpm / speed, g: g * Math.sin(((pulling ? p : 1 - p) * Math.PI) / 2) }));
  });
}

// ---------------------------------------------------------------- driving

// The engine as you get on: it still has to start.
export const newEngine = () => ({ rpm: 0, gear: 0, pull: 0, speed: 0, gain: 0, start: 0, shift: 0, pops: 0, nextPop: 0, held: 0, leg: 0, steps: null, falls: 0, gait: null, events: [] });
const CRANK = 0.32; // seconds the starter turns
const toward = (from, to, dt, time) => to + (from - to) * Math.exp(-dt / time);

// Which feet came down in this moment: e.falls. now.steps, when the vehicle counts its own, keeps them with the picture.
function stepLegs(e, { gaits }, now, dt) {
  e.falls = 0;
  const names = Object.keys(gaits);
  e.gait = names.includes(now.gait) ? now.gait : names.find((name) => e.speed <= gaits[name][0]) ?? names.at(-1);
  const [until, often, lands] = gaits[e.gait];
  if (Number.isFinite(now.steps)) {
    e.falls = e.steps === null ? 0 : clamp(now.steps - e.steps, 0, 3);
    e.steps = now.steps;
    return;
  }
  if (e.speed < 0.03) return;
  const from = names.indexOf(e.gait) ? gaits[names[names.indexOf(e.gait) - 1]][0] : 0;
  const before = e.leg;
  // faster within a gait as well, but mostly by longer strides
  e.leg = before + often * (0.72 + 0.42 * clamp((e.speed - from) / (Math.min(until, 1.4) - from), 0, 1)) * dt;
  for (const at of lands) if (Math.floor(e.leg - at) > Math.floor(before - at)) e.falls += 1;
}

// One moment of an engine. now: { pushing (a direction is held), boost, speed (1 = usual top), load 0–1, gait and steps when
// it walks }. events: "catch" (it starts running), "shift", "blip" (a lower gear), "pop". falls: feet that came down.
export function stepEngine(engine, before, now, dt, random = Math.random) {
  const e = { ...before, events: [] };
  const speed = clamp(Number(now.speed) || 0, 0, 1.6);
  const step = clamp(dt, 0.001, 0.1);
  e.gain = toward(e.gain, (speed - e.speed) / step, step, 0.05); // how fast the vehicle gains speed
  e.speed = speed;
  e.start += step;
  if (engine.legs) stepLegs(e, engine.legs, now, step);
  if (!hasLoop(engine)) return e;
  const petrol = Boolean(engine.fires);
  const { idle, red, heavy } = engine;

  if (petrol && e.start < CRANK) return { ...e, rpm: 210 + Math.sin(e.start * 60) * 40, pull: 0 };
  if (petrol && before.start < CRANK) {
    e.events.push("catch");
    e.rpm = idle * 1.2;
    e.flare = 0.2 * Math.min(1.4, heavy); // the first gulp: it revs up, then settles
  }
  e.flare = Math.max(0, (e.flare ?? 0) - step);

  // the throttle, read from what the vehicle does: opening while it gains, holding at speed, closed when slowing
  const slowing = e.gain < -0.35;
  const open = !now.pushing || slowing ? 0 : now.boost || e.gain > 0.12 || speed < 0.12 ? 1 : 0.4 + (now.load ?? 0) * 0.25;
  if (before.held > 0.3 && open === 0 && engine.pops && e.rpm > red * 0.5) e.pops = 1 + Math.floor(random() * engine.pops);
  e.held = open;

  let goal;
  if (engine.gears) {
    const top = engine.gears.length - 1;
    const at = (gear) => (red * speed) / engine.gears[gear];
    e.shift = Math.max(0, e.shift - step);
    if (!e.shift) {
      const cruising = open > 0 && open < 0.9;
      if (e.gear < top && open > 0 && at(e.gear) > red * (cruising ? 0.62 : 0.9)) {
        e.gear += 1;
        e.shift = 0.07 + 0.035 * heavy;
        e.events.push("shift");
      } else if (e.gear > 0 && (at(e.gear) < red * 0.36 || (now.boost && open && at(e.gear - 1) < red * 0.86))) {
        e.gear -= 1;
        e.shift = 0.05 + 0.03 * heavy;
        e.events.push("blip");
      }
    }
    goal = at(e.gear);
    // pulling away: the clutch slips
    if (open && e.gear === 0) goal = Math.max(goal, red * (0.34 + 0.12 * open));
  } else if (!petrol) goal = idle + (red - idle) * Math.min(1, speed / 1.34);
  else {
    // one long gear: the revs go up first, the vehicle follows
    const wheels = red * (0.3 + 0.62 * Math.min(1, speed / 1.34));
    goal = open ? Math.max(wheels, red * (0.52 + 0.3 * open * Math.min(1, speed + 0.35))) : speed > 0.06 ? wheels * 0.86 : idle;
  }
  if (petrol && e.flare) goal = Math.max(goal, red * 0.42);
  goal = clamp(goal, idle, red * 1.02);
  const free = !open && speed < 0.06; // out of gear: the revs fall by themselves
  e.rpm = toward(e.rpm || idle, goal, step, (goal > e.rpm ? 0.055 : free ? 0.2 : 0.075) * heavy);
  e.pull = toward(e.pull, e.shift && open ? 0.05 : e.flare ? 0.8 : open, step, open > e.pull ? 0.035 : 0.06);

  if (e.pops && open) e.pops = 0;
  else if (e.pops) {
    e.nextPop -= step;
    if (e.nextPop <= 0) {
      e.pops -= 1;
      e.nextPop = between(random, 0.05, 0.17);
      e.events.push("pop");
    }
  }
  return e;
}

// Tyres on each ground: [Hz, how loud]. Runners and tracks use the same, only louder; what floats or flies has its own.
export const ROLL = { grass: [520, 0.55], sand: [900, 0.75], snow: [1300, 0.8], stone: [760, 0.4], gravel: [1500, 1], metal: [1050, 0.45], wood: [420, 0.8], earth: [460, 0.6], moss: [340, 0.4], crystal: [1900, 0.35], water: [430, 1.5] };

// ---------------------------------------------------------------- echo

/** What a place answers when something sounds in it (ROOMS in sound-recipes.js), for one ear (0, 1). rate: the browser's own; a
 *  convolver takes no other. */
export function makeRoom({ seconds, dark, walls = [], swell = 0 }, ear = 0, rate = RATE) {
  const n = Math.floor(seconds * rate);
  const out = new Float32Array(n);
  const random = dice(77 + ear * 13);
  let low = 0;
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const k = 1 - Math.exp((-TAU * dark * (1 - 0.75 * u)) / rate); // it gets darker as it dies
    low += k * (random() * 2 - 1 - low);
    const come = swell ? Math.min(1, u / swell) ** 1.5 : Math.min(1, i / (0.012 * rate));
    out[i] = low * come * Math.exp(-6.2 * u) * 0.5;
  }
  for (const [i, wall] of walls.entries()) {
    const at = Math.floor((wall + ear * 0.004 * (i % 2 ? 1 : -1)) * rate);
    for (let k = 0; k < 0.003 * rate && at + k < n; k += 1) out[at + k] += (random() * 2 - 1) * 0.8 * Math.exp(-k / (0.0006 * rate)) * 0.72 ** i;
  }
  // as loud whatever its length: the whole of it has a strength of one
  let sum = 0;
  for (const v of out) sum += v * v;
  const by = 1 / Math.sqrt(sum + 1e-12);
  return out.map((v, i) => v * by * Math.min(1, (n - i) / (0.05 * rate)));
}
