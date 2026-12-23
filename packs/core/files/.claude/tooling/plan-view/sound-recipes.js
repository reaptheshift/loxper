// Loxper world: the sounds the game makes by itself, as data (world-sound.js plays it), and the choices behind them:
// what's underfoot where, how a robot's sentence sounds, which song comes next. Footsteps and engines are computed in
// sound-synth.js. Pure: no audio, no DOM.

import { SURFACE } from "./city-kit.js";

// A sound is a list of parts. A tone: { w: wave, f: Hz, to: Hz at its end, at, d (seconds), g (loudness 0–1), a (attack),
// lp (Hz: softer), vib: [rate, depth in Hz] }. Noise: { n: "bandpass" | "lowpass" | "highpass", f, to, q, at, d, g, a }.
const tone = (w, f, to, at, d, g, more) => ({ w, f, to, at, d, g, ...more });
const hiss = (n, f, to, at, d, g, more) => ({ n, f, to, at, d, g, ...more });
const run = (w, notes, gap, d, g, more) => notes.map((f, i) => tone(w, f, f, i * gap, d, g, more));

export const EFFECTS = {
  // pieces
  pick: [tone("square", 523, 523, 0, 0.06, 0.16), tone("square", 784, 784, 0.05, 0.09, 0.16), hiss("bandpass", 1400, 2600, 0, 0.09, 0.16)],
  drop: [tone("sine", 170, 70, 0, 0.12, 0.6), hiss("lowpass", 900, 300, 0, 0.09, 0.4), tone("square", 220, 165, 0.02, 0.07, 0.08)],
  load: [tone("sine", 210, 90, 0, 0.1, 0.5), hiss("bandpass", 1100, 700, 0, 0.06, 0.4), tone("triangle", 622, 610, 0.03, 0.16, 0.12), tone("triangle", 933, 920, 0.03, 0.1, 0.07)],
  unload: [hiss("bandpass", 700, 1500, 0, 0.1, 0.3), tone("square", 392, 494, 0.02, 0.08, 0.13)],
  place: [tone("sine", 130, 52, 0, 0.2, 0.75), hiss("lowpass", 1600, 300, 0, 0.1, 0.45), tone("triangle", 1175, 1170, 0.05, 0.3, 0.16), ...run("square", [392, 587, 784], 0.065, 0.12, 0.12)],
  crane: [tone("sawtooth", 82, 124, 0, 0.75, 0.16, { lp: 520, a: 0.06 }), hiss("bandpass", 2300, 1900, 0, 0.7, 0.05, { q: 6, a: 0.05 }), tone("square", 620, 600, 0.02, 0.04, 0.1), tone("square", 620, 600, 0.72, 0.04, 0.1)],
  returned: [tone("triangle", 392, 311, 0, 0.16, 0.24), tone("triangle", 311, 233, 0.15, 0.24, 0.24)],
  no: [tone("square", 156, 147, 0, 0.09, 0.16), tone("square", 147, 131, 0.1, 0.12, 0.16)],

  // finished: a part, a milestone, everything
  part: [...run("square", [523, 659, 784, 1047], 0.09, 0.14, 0.13), ...run("triangle", [262, 330, 392, 523], 0.09, 0.2, 0.2), tone("triangle", 1568, 1568, 0.36, 0.5, 0.08)],
  assembly: [...run("square", [392, 523, 659, 784, 659, 784, 1047], 0.11, 0.15, 0.13), ...run("triangle", [131, 131, 165, 196, 165, 196, 262], 0.11, 0.2, 0.26), tone("triangle", 1319, 1319, 0.77, 0.7, 0.1), tone("sine", 98, 40, 0.77, 0.45, 0.5), hiss("highpass", 5000, 7000, 0.77, 0.6, 0.07)],
  complete: [
    ...run("square", [523, 523, 523, 659, 784, 1047, 784, 1047, 1319], 0.14, 0.18, 0.13),
    ...run("triangle", [262, 262, 262, 330, 392, 523, 392, 523, 659], 0.14, 0.24, 0.2),
    ...[523, 659, 784, 1047].map((f) => tone("triangle", f, f, 1.3, 1.6, 0.12, { a: 0.02, vib: [5, 4] })),
    ...[0, 0.42, 0.84, 1.3].map((at) => tone("sine", 120, 45, at, 0.3, 0.55)),
    hiss("highpass", 4200, 8000, 1.3, 1.5, 0.09),
  ],

  // something new is learned (world-howto.js)
  learned: [...run("triangle", [784, 1175], 0.08, 0.2, 0.2), tone("sine", 1568, 1568, 0.16, 0.26, 0.07)],

  // a finished build goes into the collection: a flourish down onto the wall, then a shimmer
  collect: [...run("triangle", [1568, 1319, 1047, 784], 0.08, 0.16, 0.16), tone("sine", 110, 48, 0.42, 0.22, 0.6), hiss("lowpass", 1300, 300, 0.42, 0.1, 0.4), ...run("triangle", [1047, 1319, 1568, 2093], 0.07, 0.5, 0.1).map((p) => ({ ...p, at: p.at + 0.56 })), hiss("highpass", 5200, 8200, 0.56, 0.9, 0.06)],

  // vehicles
  "start-petrol": [0, 0.1, 0.2].flatMap((at) => [tone("sawtooth", 172, 138, at, 0.085, 0.16, { lp: 900, a: 0.012 }), hiss("bandpass", 950, 700, at, 0.08, 0.3, { q: 1.6, a: 0.012 })]), // the starter; the engine itself follows (sound-synth.js)
  "start-electric": [tone("sine", 180, 520, 0, 0.4, 0.22, { a: 0.03 }), tone("triangle", 360, 1040, 0.06, 0.36, 0.07, { a: 0.04 }), tone("square", 1320, 1320, 0.4, 0.05, 0.06)],
  "stop-petrol": [tone("triangle", 1250, 1190, 0, 0.03, 0.12), tone("sine", 118, 62, 0.42, 0.09, 0.3), tone("triangle", 2060, 2020, 0.62, 0.035, 0.07), tone("triangle", 1840, 1810, 0.88, 0.035, 0.05)], // the key, a last shake, hot metal ticking
  pop: [hiss("lowpass", 1500, 260, 0, 0.055, 0.85, { a: 0.002 }), tone("sine", 168, 74, 0, 0.07, 0.55, { a: 0.002 })],
  shift: [hiss("bandpass", 1900, 1300, 0, 0.022, 0.5, { q: 2 }), tone("triangle", 330, 250, 0, 0.035, 0.2)],
  "stop-electric": [tone("sine", 480, 120, 0, 0.36, 0.2), tone("triangle", 900, 240, 0, 0.3, 0.05)],
  whistle: [tone("sine", 1250, 2250, 0, 0.16, 0.2, { a: 0.015 }), tone("sine", 2250, 1500, 0.18, 0.2, 0.2, { a: 0.015 }), hiss("bandpass", 2600, 2200, 0, 0.36, 0.05, { q: 4 })],
  // the others on the road: horns, a bus at its stop, and somebody driving past
  "horn-car": [0, 0.17].flatMap((at) => [tone("square", 392, 392, at, 0.11, 0.1, { lp: 1500 }), tone("square", 494, 494, at, 0.11, 0.09, { lp: 1500 })]),
  "horn-bike": [tone("square", 622, 622, 0, 0.09, 0.09, { lp: 2200 }), tone("square", 622, 622, 0.13, 0.13, 0.09, { lp: 2200 })],
  "horn-bus": [tone("sawtooth", 233, 233, 0, 0.42, 0.14, { lp: 900, a: 0.02 }), tone("sawtooth", 294, 294, 0, 0.42, 0.12, { lp: 900, a: 0.02 })],
  "horn-steam": [hiss("bandpass", 1500, 1700, 0, 0.4, 0.2, { q: 7, a: 0.03 }), tone("triangle", 740, 784, 0, 0.36, 0.13, { a: 0.03, vib: [9, 9] }), tone("triangle", 932, 988, 0.02, 0.34, 0.09, { a: 0.03, vib: [9, 11] })],
  "horn-ship": [tone("sawtooth", 147, 145, 0, 0.6, 0.17, { lp: 520, a: 0.05 }), tone("sawtooth", 185, 183, 0, 0.6, 0.12, { lp: 520, a: 0.05 })],
  "horn-electric": [tone("sine", 880, 880, 0, 0.09, 0.15), tone("sine", 1175, 1175, 0.1, 0.16, 0.15), tone("triangle", 1760, 1760, 0.1, 0.12, 0.04)],
  "bus-stops": [hiss("highpass", 3800, 5200, 0.05, 0.4, 0.13, { a: 0.02 }), tone("sine", 92, 60, 0, 0.3, 0.2)],
  "bus-leaves": [hiss("bandpass", 1700, 900, 0, 0.16, 0.18, { q: 1.4 }), tone("sawtooth", 58, 92, 0.12, 0.8, 0.13, { lp: 420, a: 0.1 })],
  "pass-petrol": [tone("sawtooth", 104, 84, 0, 1.3, 0.11, { lp: 480, a: 0.5 }), hiss("bandpass", 620, 380, 0, 1.4, 0.13, { q: 0.8, a: 0.55 })],
  "pass-bus": [tone("sawtooth", 66, 54, 0, 1.5, 0.16, { lp: 340, a: 0.6 }), hiss("lowpass", 520, 300, 0, 1.6, 0.16, { a: 0.65 })],
  "pass-electric": [tone("sine", 430, 330, 0, 1.2, 0.09, { a: 0.5 }), hiss("bandpass", 1300, 800, 0, 1.3, 0.1, { q: 0.9, a: 0.5 })],
  "pass-steam": [...[0, 0.16, 0.32, 0.48, 0.64, 0.8].map((at, i) => hiss("bandpass", 900, 500, at, 0.11, [0.1, 0.17, 0.23, 0.21, 0.14, 0.08][i], { q: 1.1, a: 0.015 })), tone("triangle", 74, 68, 0, 1.1, 0.12, { a: 0.4 })],

  rattle: [hiss("bandpass", 2100, 1500, 0, 0.035, 0.75, { q: 3 }), tone("triangle", 520, 470, 0, 0.05, 0.24)],

  // the city, the windows
  paper: [hiss("bandpass", 2600, 4200, 0, 0.1, 0.4, { a: 0.02 }), hiss("bandpass", 3600, 1900, 0.09, 0.16, 0.34, { a: 0.03 }), tone("sine", 330, 320, 0.2, 0.05, 0.12)],
  map: [...run("triangle", [440, 554, 659], 0.05, 0.12, 0.17)],
  back: [tone("triangle", 440, 330, 0, 0.1, 0.18)],
  open: [tone("triangle", 330, 494, 0, 0.1, 0.18), hiss("bandpass", 2400, 3200, 0, 0.05, 0.08)],
  tick: [tone("square", 880, 860, 0, 0.03, 0.11)],
  choose: [tone("square", 659, 659, 0, 0.04, 0.1), tone("square", 988, 988, 0.045, 0.07, 0.1)],
  begin: [...run("square", [262, 392, 523, 784], 0.07, 0.12, 0.13), tone("triangle", 1047, 1047, 0.28, 0.6, 0.13), hiss("highpass", 3000, 7000, 0.28, 0.5, 0.06)],
  call: [tone("triangle", 784, 784, 0, 0.09, 0.24), tone("triangle", 1047, 1047, 0.12, 0.16, 0.24)],
  landed: [tone("triangle", 659, 659, 0, 0.1, 0.2), tone("triangle", 880, 880, 0.09, 0.22, 0.2), tone("sine", 1760, 1760, 0.09, 0.18, 0.05)],
  finding: [tone("square", 311, 294, 0, 0.1, 0.14), tone("square", 294, 220, 0.11, 0.18, 0.14)],
  beam: [tone("sine", 300, 1500, 0, 0.7, 0.13, { a: 0.1, vib: [18, 40] }), hiss("bandpass", 1200, 5200, 0, 0.7, 0.05, { q: 3, a: 0.15 })],
  sent: [tone("triangle", 587, 880, 0, 0.09, 0.18), tone("triangle", 1175, 1175, 0.08, 0.07, 0.1)],

  // robots at work
  hammer: [tone("triangle", 1480, 1420, 0, 0.12, 0.2), tone("triangle", 2230, 2180, 0, 0.06, 0.1), hiss("bandpass", 3000, 2000, 0, 0.025, 0.35), tone("sine", 220, 120, 0, 0.05, 0.35)],
  scan: [tone("sine", 880, 1320, 0, 0.22, 0.13, { a: 0.03 }), tone("sine", 1760, 1760, 0.26, 0.05, 0.11)],
  wrench: [0, 0.055, 0.11, 0.165].map((at) => hiss("bandpass", 3400, 2600, at, 0.022, 0.8, { q: 4 })),
  poke: [tone("square", 740, 1480, 0, 0.05, 0.1), tone("square", 1110, 370, 0.06, 0.1, 0.1)],
};

// What's underfoot, by environment: [the open ground and parks, roads, pavements and squares].
const FOOTING = {
  meadow: ["grass", "gravel", "stone"], sand: ["sand", "sand", "stone"], snow: ["snow", "snow", "stone"], neon: ["stone", "stone", "metal"],
  rust: ["gravel", "metal", "metal"], harbor: ["gravel", "stone", "stone"], orbit: ["sand", "metal", "metal"],
};
export function footing(biome, surface, { climbing = false } = {}) {
  if (climbing) return "wood"; // the scaffold
  const [ground, road, paved] = FOOTING[biome] ?? FOOTING.meadow;
  if (surface === SURFACE.BRIDGE) return "wood";
  if (surface === SURFACE.ROAD || surface === SURFACE.CROSSING) return road;
  if ([SURFACE.WALK, SURFACE.PLAZA, SURFACE.SITE].includes(surface)) return paved;
  return ground;
}

// The engines, by what the environment's vehicles look like: everything on the night city's and the moon's roads is electric.
// The horn of whoever waits behind you, and the sound of one that drives past: as they build them there.
export const hornOf = (biome, kind) => (biome === "rust" ? "horn-steam" : engineOf(biome) === "electric" ? "horn-electric" : biome === "harbor" && kind === "bus" ? "horn-ship" : `horn-${kind}`);
export const passing = (biome, kind) => `pass-${biome === "rust" && kind !== "bike" ? "steam" : engineOf(biome) === "electric" ? "electric" : kind === "bus" ? "bus" : "petrol"}`;
export const engineOf = (biome) => (biome === "neon" || biome === "orbit" ? "electric" : "petrol");

// ---------------------------------------------------------------- the robots' voices

// Not words: a short sound every few letters, on each robot's own notes. base: Hz; scale: the steps (in half tones) a
// sentence wanders over; every: letters per sound; gap: seconds between them; bend: how each one ends.
export const VOICES = {
  mira: { w: "triangle", base: 330, scale: [0, 4, 7, 9, 12], every: 3, gap: 0.088, d: 0.085, bend: 1.02, g: 0.3, lp: 2600 }, // Sveta: calm, a small melody
  bram: { w: "square", base: 156, scale: [0, 0, 2, 5], every: 3, gap: 0.078, d: 0.055, bend: 0.9, g: 0.21, lp: 1500 }, // Rade: low, short, dry
  toma: { w: "triangle", base: 233, scale: [0, 0, 0, 5], every: 4, gap: 0.105, d: 0.05, bend: 1, g: 0.32, lp: 2200 }, // Toma: even, exact, no rush
  nixie: { w: "square", base: 523, scale: [0, 3, 7, 10, 14, 15], every: 2, gap: 0.062, d: 0.045, bend: 1.12, g: 0.17, lp: 3800 }, // Vida: high, quick, all over the place
  mendel: { w: "sawtooth", base: 196, scale: [0, 2, 3, 7], every: 3, gap: 0.094, d: 0.09, bend: 0.94, g: 0.24, lp: 1300 }, // Spasa: warm, slides down
};

// A townsperson's voice: softer than a robot's, high or low, always the same for the same person.
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 5, 7], [0, 4, 5, 9]];
export const folkVoice = (seed) => ({ w: seed % 3 ? "triangle" : "sine", base: 150 + ((seed * 53) % 190), scale: SCALES[seed % SCALES.length], every: 3, gap: 0.074 + (seed % 5) * 0.006, d: 0.07, bend: 0.94 + (seed % 7) * 0.025, g: 0.26, lp: 1900 });

// A sentence → [{ at, f, to, d, w, g, lp }], never longer than `most` seconds. The same sentence always sounds the same.
export function voiceOf(who, sentence, { most = 1.7 } = {}) {
  const v = typeof who === "string" ? VOICES[who] : who;
  if (!v) return [];
  const out = [];
  const letters = [...String(sentence)];
  let at = 0;
  let count = 0;
  let previous = -1;
  for (const [i, c] of letters.entries()) {
    if (/[.,:;!?…]/.test(c)) {
      at += v.gap * 1.4;
      count = 0;
      if (c === "?" && out.length) out[out.length - 1].to = out[out.length - 1].f * 1.35; // a question goes up
      continue;
    }
    if (!/[\p{L}\p{N}]/u.test(c)) continue;
    count += 1;
    if (count % v.every !== 1 % v.every) continue;
    if (at + v.d > most) break;
    let step = (c.codePointAt(0) * 7 + i * 3) % v.scale.length;
    if (step === previous && v.scale.length > 4) step = (step + 1) % v.scale.length;
    previous = step;
    const f = v.base * 2 ** (v.scale[step] / 12);
    out.push({ at: Math.round(at * 1000) / 1000, f, to: f * v.bend, d: v.d, w: v.w, g: v.g, lp: v.lp });
    at += v.gap;
  }
  return out;
}

// ---------------------------------------------------------------- the air of each environment

// wind: noise that swells. hum: tones that never stop. now and then: [sound, from, to (seconds between), loudness].
const chirp = (f, n = 3, gap = 0.09) => Array.from({ length: n }, (_, i) => tone("sine", f * (1 + (i % 2) * 0.12), f * 1.25, i * gap, 0.06, 0.3, { a: 0.01 }));
const bell = (f, g = 0.3) => [tone("sine", f, f, 0, 2.2, g), tone("sine", f * 2.76, f * 2.76, 0, 1.1, g * 0.35), tone("sine", f * 5.4, f * 5.4, 0, 0.4, g * 0.15)];
export const AIR = {
  meadow: {
    wind: [{ n: "lowpass", f: 420, q: 0.3, g: 0.2, sway: [0.07, 0.5] }, { n: "bandpass", f: 1500, q: 0.6, g: 0.035, sway: [0.23, 0.6] }],
    hum: [],
    now: [[chirp(2700), 3, 9, 0.35], [chirp(3500, 5, 0.06), 5, 14, 0.25], [chirp(2100, 2, 0.2), 8, 20, 0.3], [bell(523, 0.25), 40, 90, 0.3]],
  },
  sand: {
    wind: [{ n: "bandpass", f: 520, q: 0.7, g: 0.2, sway: [0.05, 0.75] }, { n: "highpass", f: 5200, q: 0.4, g: 0.022, sway: [0.6, 0.5] }],
    hum: [],
    now: [[[tone("sine", 1318, 1318, 0, 0.7, 0.2), tone("sine", 1568, 1568, 0.16, 0.7, 0.16), tone("sine", 1175, 1175, 0.38, 0.8, 0.16)], 9, 24, 0.35], [[hiss("bandpass", 900, 500, 0, 1.6, 0.4, { a: 0.6, q: 0.8 })], 12, 30, 0.4]],
  },
  snow: {
    wind: [{ n: "bandpass", f: 760, q: 1.6, g: 0.16, sway: [0.09, 0.85] }, { n: "lowpass", f: 260, q: 0.3, g: 0.2, sway: [0.04, 0.5] }],
    hum: [],
    now: [[[hiss("bandpass", 4200, 3000, 0, 0.03, 0.4, { q: 5 }), tone("sine", 2400, 2100, 0.02, 0.06, 0.08)], 5, 15, 0.35], [bell(392, 0.3), 25, 60, 0.35], [[hiss("lowpass", 700, 200, 0, 0.35, 0.6, { a: 0.02 })], 14, 40, 0.35]],
  },
  neon: {
    wind: [{ n: "lowpass", f: 230, q: 0.4, g: 0.24, sway: [0.11, 0.4] }],
    hum: [{ w: "sawtooth", f: 55, lp: 190, g: 0.05 }, { w: "sine", f: 110.4, g: 0.03 }],
    now: [[[hiss("bandpass", 300, 1100, 0, 1.1, 0.5, { a: 0.5, q: 0.9 }), hiss("bandpass", 1100, 260, 1, 1.4, 0.45, { a: 0.1, q: 0.9 })], 6, 16, 0.4], [[tone("square", 120, 118, 0, 0.05, 0.12), tone("square", 120, 118, 0.09, 0.14, 0.12)], 7, 21, 0.3], [[tone("sine", 1760, 1760, 0, 0.07, 0.15), tone("sine", 1397, 1397, 0.12, 0.1, 0.15)], 12, 34, 0.28]],
  },
  rust: {
    wind: [{ n: "lowpass", f: 180, q: 0.5, g: 0.28, sway: [0.16, 0.35] }],
    hum: [{ w: "sawtooth", f: 41, lp: 130, g: 0.07 }],
    now: [[[tone("sine", 74, 38, 0, 0.32, 0.8), hiss("lowpass", 420, 160, 0, 0.16, 0.4)], 2.4, 2.6, 0.3], [[hiss("highpass", 2600, 4200, 0, 1.1, 0.3, { a: 0.05 })], 8, 22, 0.3], [[tone("triangle", 830, 800, 0, 0.5, 0.2), tone("triangle", 1270, 1240, 0, 0.3, 0.1), hiss("bandpass", 2600, 1800, 0, 0.03, 0.3)], 6, 18, 0.35]],
  },
  harbor: {
    wind: [{ n: "lowpass", f: 520, q: 0.3, g: 0.26, sway: [0.13, 0.85] }, { n: "bandpass", f: 2600, q: 0.5, g: 0.035, sway: [0.13, 0.95] }],
    hum: [],
    now: [[[0, 0.28, 0.52].map((at) => tone("sawtooth", 1150, 780, at, 0.2, 0.12, { lp: 2600, a: 0.03 })).flat(), 6, 18, 0.4], [[tone("sawtooth", 98, 97, 0, 2.2, 0.3, { lp: 420, a: 0.25 }), tone("sawtooth", 131, 130, 0, 2.2, 0.2, { lp: 420, a: 0.25 })], 45, 100, 0.45], [[tone("triangle", 190, 240, 0, 0.35, 0.14, { a: 0.1 }), tone("triangle", 236, 180, 0.4, 0.3, 0.12, { a: 0.1 })], 8, 22, 0.35]],
  },
  orbit: {
    wind: [{ n: "lowpass", f: 150, q: 0.6, g: 0.26, sway: [0.03, 0.4] }],
    hum: [{ w: "sine", f: 62, g: 0.05 }, { w: "sine", f: 93.4, g: 0.028 }, { w: "triangle", f: 186.6, g: 0.008 }],
    now: [[[tone("sine", 1400, 1400, 0, 0.06, 0.16), tone("sine", 1400, 1400, 0.12, 0.06, 0.16), tone("sine", 1050, 1050, 0.24, 0.1, 0.16)], 7, 20, 0.3], [[hiss("highpass", 1800, 900, 0, 0.9, 0.3, { a: 0.02 })], 14, 36, 0.3], [[hiss("bandpass", 1700, 1700, 0, 0.5, 0.22, { q: 5 }), tone("sine", 2093, 2093, 0.52, 0.09, 0.1)], 16, 44, 0.25]],
  },
};

// ---------------------------------------------------------------- the music

// Songs are files, named for when they play: meadow-calm-1.mp3, meadow-work-1.mp3, title-1.mp3, finale-1.mp3.
const SONG = /^(title|finale|(?:meadow|sand|snow|neon|rust|harbor|orbit)-(?:calm|work))-(\d{1,2})\.(mp3|m4a|ogg|opus)$/;
export function songOf(file) {
  const found = SONG.exec(file);
  return found ? { file, moment: found[1], number: Number(found[2]) } : null;
}

// The songs that fit a moment: its own, else what's closest to it.
function fittingSongs(files, moment) {
  const songs = (files ?? []).map(songOf).filter(Boolean);
  const [biome, mood] = moment.split("-");
  const wishes = mood ? [moment, `${biome}-${mood === "work" ? "calm" : "work"}`] : [moment];
  return wishes.map((wish) => songs.filter((s) => s.moment === wish)).find((fitting) => fitting.length) ?? [];
}

// What to play now. Never the last one again while there's another.
export function nextSong(files, moment, last = null, random = Math.random) {
  const fitting = fittingSongs(files, moment);
  const others = fitting.filter((s) => s.file !== last);
  const from = others.length ? others : fitting;
  return from.length ? from[Math.min(from.length - 1, Math.floor(random() * from.length))].file : null;
}

// Seconds with only the city before the next song. When the same one would come again, it stays away longer: a tune
// heard every four minutes stops being the background.
export function restBefore(files, moment, random = Math.random) {
  const [from, to] = fittingSongs(files, moment).length > 1 ? [10, 26] : [45, 100];
  return from + random() * (to - from);
}
