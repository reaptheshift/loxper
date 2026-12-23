// Loxper world: the sounds that are computed sample by sample, because a few beeps can't make them: a foot on every kind
// of ground, and every vehicle's engine. Also what an engine does while you drive (revs, gears, throttle). Pure: numbers
// in, numbers out; world-sound.js plays them.

export const RATE = 32000; // samples a second
const TAU = Math.PI * 2;

// The same seed gives the same sound.
function dice(seed) {
  let a = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (random, low, high) => low + random() * (high - low);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

// ---------------------------------------------------------------- pieces of a footstep

// Something struck that rings and dies out. d: seconds until it can't be heard.
function ring(out, { at = 0, f, to = f, d, g, a = 0.0006 }) {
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
function rub(out, random, { at = 0, d, a = 0.003, g, low, high }) {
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
function grains(out, random, { at = 0, d, n, low, high, last = 0.004, g }) {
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
const LOUD = { grass: 0.11, sand: 0.1, snow: 0.12, stone: 0.12, gravel: 0.12, metal: 0.115, wood: 0.13 }; // the loudest 30 ms

export function makeStep(ground, variant = 0, gait = "walk") {
  const kind = TOUCH[ground] ? ground : "stone";
  const random = dice(GROUNDS.indexOf(kind) * 1009 + Object.keys(GAITS).indexOf(gait) * 131 + variant);
  const out = new Float32Array(Math.floor(STEP_SECONDS * RATE));
  const spot = (((variant * 4) % VARIANTS) + between(random, 0.35, 0.65)) / VARIANTS;
  for (const [at, g, w] of GAITS[gait](random)) TOUCH[kind](out, random, { at: at + 0.001, g, w, spot });
  if (kind === "wood" && variant % 4 === 3) creak(out, random);
  return level(fadeEnds(out), LOUD[kind] * between(random, 0.86, 1.14) * (gait === "run" ? 1.2 : gait === "heavy" ? 1.15 : 1));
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

function fadeEnds(out) {
  const n = Math.floor(0.03 * RATE);
  for (let i = 0; i < n; i += 1) out[out.length - 1 - i] *= i / n;
  out[0] = 0;
  return out;
}

// The loudest moment gets this loudness, and nothing gets past 0.9.
const DEEP = 1 - Math.exp((-TAU * 220) / RATE);
function level(out, goal, window = Math.floor(0.03 * RATE)) {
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
const PETROL = { dirt: 0.5, knock: 0, tick: 0.12, bright: 3200, heavy: 1, pops: 0, soft: 1.1 };
export const ENGINES = {
  bike: {
    meadow: { ...PETROL, name: "a classic twin", fires: [0, 0.5], each: [1, 0.86], idle: 1050, red: 6200, gears: [0.42, 0.8, 1.36], pipe: 88, body: [[190, 1.1], [420, 0.7], [980, 0.35]], pops: 3 },
    sand: { ...PETROL, name: "a dirt bike's single", fires: [0], each: [1], idle: 1750, red: 9200, gears: [0.38, 0.76, 1.34], pipe: 122, body: [[260, 1], [640, 0.9], [1500, 0.6]], soft: 0.7, dirt: 0.75, bright: 4600, heavy: 0.75, pops: 4 },
    snow: { ...PETROL, name: "a snowmobile's two-stroke", fires: [0, 0.25, 0.5, 0.75], each: [1, 0.8, 0.94, 0.84], idle: 1500, red: 7600, gears: null, pipe: 165, body: [[330, 1], [760, 0.8], [1700, 0.5]], soft: 0.6, dirt: 0.8, bright: 4800, tick: 0.2 },
    neon: { name: "a light bike's motor", whine: [[2, 0.2], [4, 0.5], [8, 0.42], [12, 0.24], [16, 0.12], [24, 0.05]], back: [[4, 0.3], [6, 0.4], [10, 0.32], [20, 0.1]], idle: 260, red: 5600, gears: null, hum: 62, air: 0.1, bright: 5200, heavy: 1.2 },
    rust: { ...PETROL, name: "a chopper's V-twin", fires: [0, 0.4375], each: [1, 0.9], idle: 760, red: 4700, gears: [0.5, 1.34], pipe: 62, body: [[120, 1.2], [270, 0.9], [610, 0.45]], soft: 1.7, dirt: 0.6, bright: 2500, tick: 0.16, heavy: 1.35, pops: 4 },
    harbor: { ...PETROL, name: "a scooter's small single", fires: [0], each: [1], idle: 1700, red: 7800, gears: null, pipe: 150, body: [[310, 1], [820, 0.7], [1900, 0.3]], soft: 0.9, dirt: 0.35, bright: 3600, tick: 0.2, heavy: 0.9 },
    orbit: { name: "a hover bike's turbine", whine: [[3, 0.18], [7, 0.32], [14, 0.4], [21, 0.12]], back: [[3, 0.2], [7, 0.4], [10, 0.22]], idle: 900, red: 5200, gears: null, hum: 47, air: 0.55, bright: 4200, heavy: 2 },
  },
  hauler: {
    meadow: { ...PETROL, name: "a tractor's three-cylinder diesel", fires: [0, 1 / 3, 2 / 3], each: [1, 0.82, 0.92], idle: 720, red: 2150, gears: [0.55, 1.32], pipe: 74, body: [[150, 1.1], [330, 0.8], [720, 0.4]], soft: 1.9, knock: 0.55, tick: 0.2, bright: 2600, heavy: 2.4 },
    sand: { ...PETROL, name: "an old pickup's V8", fires: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875], each: [1, 0.62, 0.94, 0.9, 0.58, 0.96, 0.66, 0.72], idle: 620, red: 3900, gears: [0.52, 1.34], pipe: 68, body: [[135, 1.2], [300, 0.8], [640, 0.35]], soft: 1.8, dirt: 0.4, bright: 2200, heavy: 1.7, pops: 2 },
    snow: { ...PETROL, name: "a snowcat's six-cylinder diesel", fires: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6], each: [1, 0.86, 0.94, 0.82, 0.96, 0.88], idle: 700, red: 2300, gears: null, pipe: 70, body: [[140, 1], [310, 0.8], [800, 0.4]], soft: 1.8, knock: 0.4, tick: 0.16, bright: 2500, heavy: 2.4, turbo: 0.12 },
    neon: { name: "an electric tug", whine: [[2, 0.3], [6, 0.5], [12, 0.3], [18, 0.1]], back: [[4, 0.35], [9, 0.4], [18, 0.12]], idle: 240, red: 4200, gears: null, hum: 50, air: 0.12, bright: 3600, heavy: 2 },
    rust: { ...PETROL, name: "an iron diesel with two big cylinders", fires: [0, 0.5], each: [1, 0.88], idle: 430, red: 1450, gears: [0.55, 1.32], pipe: 52, body: [[105, 1.3], [230, 0.9], [560, 0.5]], soft: 2.6, knock: 0.7, tick: 0.26, bright: 2200, heavy: 3 },
    harbor: { ...PETROL, name: "a port tug's four-cylinder diesel", fires: [0, 0.25, 0.5, 0.75], each: [1, 0.84, 0.95, 0.88], idle: 740, red: 2500, gears: [0.55, 1.32], pipe: 82, body: [[165, 1], [360, 0.8], [900, 0.4]], soft: 1.6, knock: 0.5, tick: 0.18, bright: 2700, heavy: 2.1 },
    orbit: { name: "a rover's six wheel motors", whine: [[1, 0.2], [3, 0.4], [5, 0.34], [11, 0.24], [22, 0.08]], back: [[3, 0.3], [8, 0.36], [16, 0.12]], idle: 220, red: 4600, gears: null, hum: 56, air: 0.08, bright: 3000, heavy: 2 },
  },
};
export const engineFor = (kind, biome) => ENGINES[kind === "hauler" ? "hauler" : "bike"][biome] ?? ENGINES[kind === "hauler" ? "hauler" : "bike"].meadow;
export const isElectric = (engine) => Boolean(engine.whine);

// An engine is recorded at a few speeds, pulling and let go; what's between them is mixed from the nearest two.
const POINTS = 4;
export const loopSpeeds = (engine) => Array.from({ length: POINTS }, (_, i) => engine.idle * (engine.red / engine.idle) ** (i / (POINTS - 1)));

// One of those recordings, made to go around without a seam: a whole number of the engine's cycles.
export function makeLoop(engine, point, pulling) {
  const rpm = loopSpeeds(engine)[point];
  const cycle = 120 / rpm; // seconds for two turns
  const count = Math.max(4, Math.ceil((point === 0 ? 1.7 : 1.15) / cycle));
  const n = Math.round(count * cycle * RATE);
  const random = dice(Math.round(rpm) * 2 + (pulling ? 1 : 0));
  const raw = isElectric(engine) ? motorLoop(engine, rpm, count * 2, n, pulling, random) : bangLoop(engine, count, n, point / (POINTS - 1), pulling, random);
  return level(raw, 0.2, n);
}

const LEAD = 9000; // samples from the end that fill the filters before the start
function bangLoop(engine, count, n, high, pulling, random) {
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

function motorLoop(engine, rpm, turns, n, pulling, random) {
  const out = new Float32Array(n);
  const notes = (pulling ? engine.whine : engine.back).map(([order, g]) => ({ order, g, phase: random() * TAU, sway: 1 + Math.floor(random() * 3), at: random() * TAU }));
  const hum = Math.max(1, Math.round((n / RATE) * engine.hum));
  const cut = 1 - Math.exp((-TAU * engine.bright) / RATE);
  const white = Float32Array.from({ length: n }, () => random() * 2 - 1); // the same air both times around
  let [one, two, air] = [0, 0, 0];
  for (let pass = 0; pass < 2; pass += 1)
    for (let i = pass ? 0 : Math.max(0, n - LEAD); i < n; i += 1) {
      const u = i / n;
      let y = 0;
      for (const v of notes) {
        const angle = TAU * v.order * turns * u + v.phase;
        // a motor's note isn't a pure one: a little of its double, and it breathes
        y += (Math.sin(angle) + 0.28 * Math.sin(angle * 2)) * v.g * (0.82 + 0.18 * Math.sin(TAU * v.sway * u + v.at));
      }
      y += 0.22 * Math.sin(TAU * hum * u) * (1 + 0.4 * Math.sin(TAU * hum * 2 * u));
      air += 0.2 * (white[i] - air);
      y += air * engine.air * 2.2;
      one += cut * (y - one);
      two += cut * (one - two);
      out[i] = two;
    }
  return out;
}

// How loud each recording is right now. rpm: the revs; pull: 0 let go – 1 pulling. Returns [{ point, pulling, g, rate }].
export function mixLoops(engine, rpm, pull) {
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
export const newEngine = () => ({ rpm: 0, gear: 0, pull: 0, speed: 0, gain: 0, start: 0, shift: 0, pops: 0, nextPop: 0, held: 0, events: [] });
const CRANK = 0.32; // seconds the starter turns
const toward = (from, to, dt, time) => to + (from - to) * Math.exp(-dt / time);

// One moment of an engine. now: { pushing (a direction is held), boost, speed (1 = usual top), load 0–1 }.
// events: "catch" (it starts running), "shift", "blip" (a lower gear), "pop".
export function stepEngine(engine, before, now, dt, random = Math.random) {
  const e = { ...before, events: [] };
  const speed = clamp(Number(now.speed) || 0, 0, 1.6);
  const step = clamp(dt, 0.001, 0.1);
  e.gain = toward(e.gain, (speed - e.speed) / step, step, 0.05); // how fast the vehicle gains speed
  e.speed = speed;
  e.start += step;
  const electric = isElectric(engine);
  const { idle, red, heavy } = engine;

  if (!electric && e.start < CRANK) return { ...e, rpm: 210 + Math.sin(e.start * 60) * 40, pull: 0 };
  if (!electric && before.start < CRANK) {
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
  } else if (electric) goal = idle + (red - idle) * Math.min(1, speed / 1.34);
  else {
    // one long gear: the revs go up first, the vehicle follows
    const wheels = red * (0.3 + 0.62 * Math.min(1, speed / 1.34));
    goal = open ? Math.max(wheels, red * (0.52 + 0.3 * open * Math.min(1, speed + 0.35))) : speed > 0.06 ? wheels * 0.86 : idle;
  }
  if (!electric && e.flare) goal = Math.max(goal, red * 0.42);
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

// Tyres on each ground: [Hz, how loud]. The runners and the hover bike have their own.
export const ROLL = { grass: [520, 0.55], sand: [900, 0.75], snow: [1300, 0.8], stone: [760, 0.4], gravel: [1500, 1], metal: [1050, 0.45], wood: [420, 0.8] };
