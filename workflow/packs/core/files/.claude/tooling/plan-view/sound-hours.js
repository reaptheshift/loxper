// Loxper world: what the hour sounds like. The air of every place at night, what's only heard at dawn or in the evening, how
// many people talk at which hour, and the moments the clock passes: bells, sirens, the first cock. sound-recipes.js mixes it into
// the air (air()) and has the effects; world-sound.js plays it. Pure: numbers in, numbers out.

import { CALLS, cry, dull, glass, some, swell, thud } from "./sound-calls.js";
import { RATE, between, grains, ring, rub } from "./sound-synth.js";

// ---------------------------------------------------------------- instruments

// A cast bell: the hum an octave below, the minor third that makes it a bell, and the bright ones that go first.
const PARTIALS = [[0.5, 0.45, 1], [1, 0.6, 0.72], [1.19, 0.5, 0.6], [1.5, 0.22, 0.5], [2, 0.6, 0.42], [2.51, 0.2, 0.28], [3.01, 0.16, 0.2], [4.1, 0.1, 0.12]];
function strike(out, r, at, f, g, long = 2.6) {
  for (const [ratio, loud, stays] of PARTIALS) for (const beat of [1, 1.0021]) ring(out, { at, f: f * ratio * beat, d: long * stays, g: g * loud * 0.5, a: 0.003 });
  rub(out, r, { at, d: 0.03, a: 0.001, g: 0.5 * g, low: 900, high: 3000 }); // the clapper
}
// Strokes: [[when, which bell, how hard]…].
const peal = (bells, strokes, long) => (out, r) => strokes.forEach(([at, which, g = 1]) => strike(out, r, at + r() * 0.03, bells[which], g * between(r, 0.92, 1), long));

// A horn: the harder it's blown the brighter. come, go: seconds until it's there and until it's gone; bend: how far below
// its note it begins and ends.
function blow(out, { at = 0, d, f, bend = 0.97, g, bright = 1, come = 0.12, go = 0.3, wobble = 0 }) {
  const from = Math.floor(at * RATE);
  const n = Math.min(out.length - from, Math.floor(d * RATE));
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE;
    const wind = Math.min(1, t / come, (d - t) / go) ** 1.2;
    const steady = Math.min(1, t / (come * 1.6), (d - t) / (go * 0.8));
    phase += (Math.PI * 2 * f * (bend + (1 - bend) * steady) * (1 + wobble * Math.sin(t * 31))) / RATE;
    let v = 0;
    for (let k = 1; k <= 9 && f * k < 5000; k += 1) v += (Math.sin(phase * k) / k) * wind ** (1 + k * 0.4) * (k > 2 ? bright : 1);
    out[from + i] += v * g;
  }
}
// A plucked string: every harmonic dies sooner than the one below it.
const pluck = (out, at, f, g, d = 0.9) => {
  for (let k = 1; k <= 7; k += 1) ring(out, { at, f: f * k * (1 + k * k * 0.0002), d: d / (0.6 + k * 0.4), g: (g / k) * (k % 3 ? 1 : 0.5), a: 0.0015 });
};
const drum = {
  dum: (out, r, at, g) => (ring(out, { at, f: 165, to: 98, d: 0.26, g, a: 0.002 }), rub(out, r, { at, d: 0.04, a: 0.001, g: 0.4 * g, low: 200, high: 1300 })),
  tek: (out, r, at, g) => (ring(out, { at, f: 640, to: 560, d: 0.06, g: 0.4 * g }), rub(out, r, { at, d: 0.045, a: 0.0006, g: 0.9 * g, low: 1100, high: 4600 })),
};
// A tone nobody is startled by.
const soft = (out, at, f, g = 0.2) => (swell(out, { at, d: 1.2, hz: [[0, f], [1, f]], g }), ring(out, { at, f, d: 1.2, g: g * 0.6, a: 0.02 }), ring(out, { at, f: f * 2, d: 0.5, g: g * 0.15, a: 0.01 }));
// One of the CALLS, laid into another sound at a moment.
function lay(out, r, call, at, g, hz = null) {
  const one = new Float32Array(Math.floor(call.d * RATE));
  call.make(one, r);
  if (hz) dull(one, hz);
  const from = Math.floor(at * RATE);
  for (let i = 0; i < one.length && from + i < out.length; i += 1) out[from + i] += one[i] * g;
}
const HIJAZ = [147, 156, 185, 196, 220, 233, 262, 294]; // the evening's scale in the bazaar

// ---------------------------------------------------------------- the sounds

// Like CALLS: d seconds of room, loud against the others, n variations.
export const HOURLY = {
  // bells: the river town's big one, the lighter one up in the snow
  "bell-7": { d: 6.4, loud: 0.05, n: 2, make: peal([330, 440], [[0, 1, 0.7], [0.9, 0], [1.8, 1, 0.7], [2.7, 0], [3.7, 0, 0.8]]) },
  "bell-12": { d: 10, loud: 0.05, n: 2, make: peal([330, 440, 262], [[0, 2], [0.95, 0, 0.8], [1.9, 1, 0.7], [2.85, 2], [3.8, 0, 0.8], [4.75, 1, 0.7], [5.75, 2], [7, 2, 0.8]]) },
  "bell-19": { d: 7.4, loud: 0.046, n: 2, make: peal([262, 330], [[0, 0], [1.7, 0, 0.9], [3.4, 1, 0.6], [4.4, 0, 0.8]], 3) },
  "chapel-7": { d: 4.8, loud: 0.042, n: 2, make: peal([587], [[0, 0], [0.62, 0, 0.8], [1.24, 0], [1.86, 0, 0.8], [2.6, 0, 0.7]], 2) },
  "chapel-12": { d: 6.8, loud: 0.042, n: 2, make: peal([587, 494], [[0, 0], [0.62, 1, 0.8], [1.24, 0], [1.86, 1, 0.8], [2.48, 0], [3.1, 1, 0.8], [3.9, 0], [4.8, 1, 0.7]], 2) },
  "chapel-19": { d: 5.4, loud: 0.038, n: 2, make: peal([494], [[0, 0], [1.4, 0, 0.8], [2.8, 0, 0.65]], 2.4) },
  // the first cock, and one that answers from the other end of the town
  cockcrow: { d: 4.4, loud: 0.034, make(out, r) {
    lay(out, r, CALLS.rooster, 0, 1);
    lay(out, r, CALLS.rooster, between(r, 1.9, 2.6), 0.45, 1500);
  } },
  // the bazaar opens: a long horn over the roofs, the drum, and somebody's hand bell
  bazaar: { d: 4.6, loud: 0.044, n: 2, make(out, r) {
    blow(out, { d: 1.2, f: 220, g: 0.2, bright: 0.8, come: 0.1, bend: 0.9 });
    blow(out, { at: 1.15, d: 1.7, f: 294, g: 0.22, bright: 0.8, come: 0.08, go: 0.7, bend: 0.94, wobble: 0.004 });
    for (const [at, hit, g] of [[0.6, "dum", 0.5], [0.9, "tek", 0.3], [1.05, "tek", 0.3], [1.2, "dum", 0.5], [1.5, "tek", 0.35], [2, "dum", 0.5], [2.3, "tek", 0.3], [2.45, "tek", 0.3], [2.6, "dum", 0.5]]) drum[hit](out, r, at, g);
    for (let i = 0; i < 9; i += 1) glass(out, 2.8 + i * 0.09 + r() * 0.02, 1650 + (i % 2) * 40, 0.4, 0.07 * (1 - i * 0.07));
  } },
  // the works: a steam hooter that takes a breath, holds, and sinks
  hooter: { d: 3.4, loud: 0.042, n: 2, make(out, r) {
    for (const [f, g] of [[311, 0.16], [370, 0.12], [466, 0.08]]) blow(out, { d: 2.7, f: f * between(r, 0.995, 1.005), g, bright: 0.6, come: 0.35, go: 0.9, bend: 0.72 });
    rub(out, r, { at: 0.05, d: 3, a: 0.4, g: 0.12, low: 1200, high: 4200 });
    dull(out, 1700);
  } },
  // the port
  shiphorn: { d: 4.4, loud: 0.046, n: 2, make(out, r) {
    const [d, shore] = [between(r, 2.35, 2.75), between(r, 0.55, 0.72)];
    for (const at of [0, shore]) for (const [f, g] of [[98, 0.24], [131, 0.18]]) blow(out, { at, d, f, g: at ? g * 0.3 : g, bright: 0.7, come: 0.25, go: 0.5, bend: 0.96 }); // and once more, from the other shore
    dull(out, 900);
  } },
  foghorn: { d: 4.6, loud: 0.04, n: 2, make(out, r) {
    blow(out, { d: 2.3, f: 110, g: 0.3, bright: 0.8, come: 0.3, go: 0.12, bend: 0.98 });
    blow(out, { at: 2.28, d: 0.75, f: 82, g: 0.26, bright: 0.6, come: 0.05, go: 0.5, bend: 0.9 });
    blow(out, { at: between(r, 0.75, 1.1), d: 2.3, f: 110, g: between(r, 0.05, 0.09), bright: 0.3, come: 0.4, go: 0.9 }); // the fog throws it back, a little different each time
    dull(out, 520);
  } },
  eightbells: { d: 5.6, loud: 0.036, n: 2, make(out, r) {
    for (let i = 0; i < 8; i += 1) strike(out, r, (i >> 1) * 1.05 + (i % 2) * 0.3, 990, i % 2 ? 1 : 0.8, 1.3);
  } },
  buoy: { d: 3, loud: 0.03, make(out, r) {
    let at = 0;
    for (let i = 0, n = some(r, 2, 4); i < n; i += 1) (strike(out, r, at, 415, between(r, 0.4, 1), 1.7), (at += between(r, 0.4, 0.75)));
    dull(out, 1500);
  } },
  // the underworld: the lamps go up, the lamps go down
  "lamps-up": { d: 4.2, loud: 0.042, n: 2, make: peal([294, 370, 440], [[0, 0, 0.8], [0.75, 1, 0.85], [1.5, 2]], 2.4) },
  "lamps-down": { d: 5, loud: 0.038, n: 2, make: peal([294, 370, 220], [[0, 1, 0.9], [0.95, 0, 0.8], [2, 2, 0.8]], 2.8) },
  // the moon base's next shift, said politely
  "shift-6": { d: 2.6, loud: 0.028, n: 2, make: (out, r) => [523, 659, 784].forEach((f, i) => soft(out, i * between(r, 0.31, 0.33), f)) },
  "shift-14": { d: 2.6, loud: 0.028, n: 2, make: (out, r) => [659, 523, 659].forEach((f, i) => soft(out, i * between(r, 0.31, 0.33), f)) },
  "shift-22": { d: 2.8, loud: 0.026, n: 2, make: (out, r) => [784, 659, 440].forEach((f, i) => soft(out, i * between(r, 0.37, 0.39), f)) },
  // the night city switches itself on: tubes that can't decide, then the hum
  signs: { d: 2.6, loud: 0.03, n: 3, make(out, r) {
    for (let i = 0; i < 7; i += 1) {
      const at = i < 6 ? r() * 0.9 : 0.95;
      const d = i < 6 ? between(r, 0.03, 0.08) : 1.5;
      swell(out, { at, d, hz: [[0, 200], [1, 200]], g: 0.2 });
      swell(out, { at, d, hz: [[0, 400], [1, 400]], g: 0.1 });
      ring(out, { at, f: between(r, 3200, 4800), d: 0.02, g: 0.16 });
    }
    [659, 988, 1319].forEach((f, i) => soft(out, 1 + i * 0.09, f, 0.12));
  } },
  newday: { d: 1.8, loud: 0.026, n: 2, make: (out, r) => [[0, 1319], [0.13, 1976], [0.3, 2637]].forEach(([at, f], i) => glass(out, at * between(r, 0.97, 1.03), f, 1.1, 0.2 - i * 0.05, 0.002)) },

  // the evening and the night
  oud: { d: 4, loud: 0.034, n: 6, make(out, r) {
    let step = some(r, 2, 4);
    let at = 0;
    for (let i = 0, n = some(r, 6, 8); i < n; i += 1) {
      pluck(out, at, HIJAZ[step], between(r, 0.2, 0.34));
      if (r() < 0.3) pluck(out, at + 0.09, HIJAZ[step], 0.16);
      at += [0.22, 0.22, 0.33, 0.44][Math.floor(r() * 4)];
      step = Math.max(0, Math.min(7, step + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]));
    }
    pluck(out, at, HIJAZ[0], 0.34, 1.4); // it always comes home
    dull(out, 2600);
  } },
  darbuka: { d: 3.4, loud: 0.034, n: 4, make(out, r) {
    for (let bar = 0; bar < 2; bar += 1) for (const [k, hit] of [[0, "dum"], [1, "tek"], [3, "tek"], [4, "dum"], [6, "tek"], [7, "tek"]]) if (hit === "dum" || r() < 0.85) drum[hit](out, r, bar * 1.44 + k * 0.18 + r() * 0.012, between(r, 0.6, 1) * (hit === "dum" ? 0.8 : 0.5));
    dull(out, 2200);
  } },
  glasses: { d: 0.9, loud: 0.026, n: 6, make(out, r) {
    for (let i = 0, n = some(r, 1, 3); i < n; i += 1) glass(out, i * between(r, 0.1, 0.22), between(r, 2100, 3400), 0.3, 0.2, 0.0008);
  } },
  fire: { d: 2.6, loud: 0.028, n: 5, make(out, r) {
    rub(out, r, { d: 2.5, a: 0.9, g: 0.5, low: 90, high: 420 });
    for (let i = 0, n = some(r, 5, 9); i < n; i += 1) {
      const at = r() * 2.2;
      rub(out, r, { at, d: 0.02, a: 0.0006, g: between(r, 0.3, 1.1), low: 700, high: 3800 });
      if (r() < 0.4) grains(out, r, { at, d: 0.12, n: 7, low: 1500, high: 5200, g: 0.35 });
    }
  } },
  farwolves: { d: 5.2, loud: 0.026, make(out, r) {
    for (let i = 0, n = some(r, 2, 3); i < n; i += 1) lay(out, r, CALLS.wolf, i * between(r, 0.8, 1.3), 1 - i * 0.25);
    dull(out, 800);
  } },
  farfrogs: { d: 3.4, loud: 0.024, make(out, r) {
    for (let i = 0; i < 9; i += 1) lay(out, r, CALLS.frog, r() * 2.5, between(r, 0.2, 1));
    dull(out, 1300);
  } },
  icecrack: { d: 2.4, loud: 0.03, n: 5, make(out, r) { // the lake's ice settles: a chirp that runs away under it
    const f = between(r, 1500, 2300);
    for (let i = 0; i < 3; i += 1) swell(out, { at: i * 0.16, d: 0.3 + i * 0.3, hz: [[0, f / (1 + i * 0.5)], [0.25, (f * 0.36) / (1 + i * 0.4)], [1, 130]], g: 0.3 * 0.6 ** i });
    rub(out, r, { d: 0.05, a: 0.001, g: 0.6, low: 900, high: 3600 });
    thud(out, r, 0.02, 0.4, 70);
  } },
  hull: { d: 1.6, loud: 0.026, n: 6, make(out, r) { // metal that gets warm or cold
    let at = 0;
    for (let i = 0, n = some(r, 2, 5); i < n; i += 1) (ring(out, { at, f: between(r, 900, 1900), d: between(r, 0.05, 0.16), g: 0.3 }), ring(out, { at, f: between(r, 2600, 3900), d: 0.03, g: 0.14 }), (at += between(r, 0.06, 0.28)));
    if (r() < 0.4) cry(out, r, { at: 0.2, d: 0.6, hz: [[0, 88], [0.5, 104], [1, 82]], mouth: [[0, 420, 1300], [1, 520, 1100]], rasp: 0.7, tilt: 1400, g: 0.5 });
  } },
  sweeper: { d: 3, loud: 0.026, make(out, r) { // round brushes on wet asphalt, a small motor
    for (let i = 0; i < 9; i += 1) rub(out, r, { at: i * 0.3, d: 0.42, a: 0.14, g: Math.sin(((i + 1) / 10) * Math.PI), low: 1300, high: 4200 });
    swell(out, { d: 2.9, hz: [[0, 208], [0.5, 220], [1, 204]], g: 0.12 });
    swell(out, { d: 2.9, hz: [[0, 416], [0.5, 440], [1, 408]], g: 0.05 });
  } },
  shovel: { d: 1.8, loud: 0.028, n: 5, make(out, r) { // snow, from the door to the road
    for (let i = 0; i < 2; i += 1) {
      const at = i * between(r, 0.85, 1);
      rub(out, r, { at, d: 0.4, a: 0.14, g: 1, low: 1500, high: 5200 });
      rub(out, r, { at: at + 0.5, d: 0.18, a: 0.02, g: 0.7, low: 150, high: 800 });
    }
  } },
  crates: { d: 1.2, loud: 0.034, n: 5, make(out, r) {
    for (let i = 0, n = some(r, 1, 3); i < n; i += 1) (thud(out, r, i * 0.33, between(r, 0.6, 1), between(r, 130, 180)), ring(out, { at: i * 0.33, f: between(r, 340, 460), d: 0.07, g: 0.3 }));
  } },
  snore: { d: 3.6, loud: 0.022, n: 3, make(out, r) { // behind a window
    cry(out, r, { d: 1.2, hz: [[0, 48], [1, 58]], mouth: [[0, 380, 1100], [1, 460, 1250]], rasp: 0.8, breath: 0.7, tilt: 1300, nose: 0.6, loud: [[0, 0], [0.4, 0.7], [0.85, 1], [1, 0]] });
    cry(out, r, { at: 1.7, d: 1.4, hz: [[0, 60], [1, 60]], mouth: [[0, 420, 1500], [1, 360, 1200]], silent: true, air: 0.8, loud: [[0, 0], [0.25, 1], [1, 0]], g: 0.5 });
    dull(out, 1100);
  } },
  cuckoo: { d: 2.2, loud: 0.024, make(out, r) {
    const f = between(r, 640, 690);
    for (const at of [0, 1.05]) (swell(out, { at, d: 0.17, hz: [[0, f], [1, f * 0.99]], g: 0.3 }), swell(out, { at: at + 0.3, d: 0.24, hz: [[0, f * 0.8], [1, f * 0.79]], g: 0.3 }));
    dull(out, 1600);
  } },
  blackbird: { d: 2.6, loud: 0.026, n: 8, make(out, r) { // slow and round, from a roof
    let at = 0;
    for (let i = 0, n = some(r, 4, 6); i < n; i += 1) {
      const f = 1650 * 2 ** ([0, 2, 4, 7, 9, 11][Math.floor(r() * 6)] / 12);
      const d = between(r, 0.14, 0.32);
      swell(out, { at, d, hz: [[0, f], [0.5, f * between(r, 0.92, 1.12)], [1, f * between(r, 0.85, 1.05)]], g: 0.3, shiver: [between(r, 9, 22), r() * 0.02] });
      at += d + between(r, 0.02, 0.09);
    }
    for (let i = 0; i < 5; i += 1) swell(out, { at: at + i * 0.045, d: 0.05, hz: [[0, between(r, 3600, 5200)], [1, 3400]], g: 0.09 });
  } },
};

// What the other side plays from its end to its beginning.
export const BACKWARDS = { "back-crystals": "call-crystals", "back-bell": "bell-19", "back-owl": "call-owl", "back-cuckoo": "cuckoo", "back-songbird": "call-songbird", "back-oud": "oud", "back-cock": "cockcrow" };

// ---------------------------------------------------------------- the air at night

export const surf = (g, slow = 0.085) => [{ n: "lowpass", f: 460, q: 0.3, g: 0.34 * g, sway: [slow, 0.92] }, { n: "bandpass", f: 1500, q: 0.5, g: 0.06 * g, sway: [slow, 0.98] }, { n: "lowpass", f: 700, q: 0.3, g: 0.16 * g, sway: [slow * 0.63, 0.95] }];
export const leaves = (f, g, q = 0.6) => [{ n: "bandpass", f, q, g, sway: [0.13, 0.75] }, { n: "bandpass", f: f * 1.7, q, g: g * 0.5, sway: [0.21, 0.8] }];
// A meadow full of crickets, too many to hear one.
const crickets = (g) => [{ n: "bandpass", f: 4650, q: 14, g, sway: [0.13, 0.5] }, { n: "bandpass", f: 5350, q: 18, g: g * 0.6, sway: [0.09, 0.8] }];

/** The air of a place when it's dark, in the place of AIR's. The night city has it the other way round: AIR is its night (DAY below). */
export const NIGHT = {
  meadow: { wind: [{ n: "lowpass", f: 380, q: 0.3, g: 0.13, sway: [0.05, 0.5] }, ...crickets(0.05)], hum: [], now: [["call-cricket", 1.4, 5, 0.4], ["call-owl", 24, 64, 0.35], ["farfrogs", 14, 38, 0.4], ["call-nightjar", 32, 85, 0.2], ["call-fox", 70, 170, 0.12]] },
  sand: { wind: [{ n: "bandpass", f: 360, q: 0.8, g: 0.19, sway: [0.035, 0.85] }, { n: "highpass", f: 5200, q: 0.4, g: 0.011, sway: [0.4, 0.5] }], hum: [], now: [["gust", 18, 46, 0.25], ["call-cricket", 4, 13, 0.25], ["call-fennec", 45, 120, 0.13], ["camel-bell", 24, 64, 0.14]] },
  snow: { wind: [{ n: "lowpass", f: 240, q: 0.3, g: 0.15, sway: [0.03, 0.6] }, { n: "bandpass", f: 620, q: 2.2, g: 0.045, sway: [0.05, 0.95] }], hum: [], now: [["farwolves", 48, 125, 0.5], ["icecrack", 32, 85, 0.3], ["snowfall", 13, 38, 0.3], ["call-owl", 60, 150, 0.2]] },
  rust: { wind: [{ n: "lowpass", f: 130, q: 0.6, g: 0.34, sway: [0.21, 0.35] }, { n: "bandpass", f: 620, q: 0.7, g: 0.035, sway: [0.9, 0.4] }], hum: [{ w: "sawtooth", f: 41, lp: 110, g: 0.05 }], now: [["farhammer", 7, 21, 0.25], ["valve", 7, 20, 0.3], ["vent", 13, 34, 0.2], ["weld", 9, 26, 0.13], ["train-whistle", 80, 180, 0.09]] },
  harbor: { wind: [{ n: "lowpass", f: 460, q: 0.3, g: 0.24, sway: [0.09, 0.88] }, { n: "bandpass", f: 2100, q: 0.5, g: 0.022, sway: [0.09, 0.95] }], hum: [], now: [["halyard", 4, 13, 0.4], ["foghorn", 40, 85, 0.5], ["buoy", 16, 44, 0.4], ["knock", 9, 26, 0.35]] },
  orbit: { wind: [{ n: "lowpass", f: 120, q: 0.6, g: 0.24, sway: [0.02, 0.3] }, { n: "bandpass", f: 480, q: 3, g: 0.022, sway: [0.9, 0.5] }], hum: [{ w: "sine", f: 52, g: 0.045 }, { w: "sine", f: 78.3, g: 0.022 }], now: [["hull", 14, 40, 0.3], ["beeps", 26, 70, 0.12], ["radio", 45, 120, 0.15], ["vent", 34, 90, 0.13]] },
  cave: {
    wind: [{ n: "bandpass", f: 210, q: 1.6, g: 0.09, sway: [0.045, 0.8] }],
    hum: [{ w: "sine", f: 73.4, g: 0.022, sway: [0.031, 0.7] }, { w: "sine", f: 440.6, g: 0.011, sway: [0.053, 0.9] }, { w: "sine", f: 661.3, g: 0.008, sway: [0.037, 0.95] }, { w: "sine", f: 987.8, g: 0.003, sway: [0.061, 1] }],
    now: [["call-drip", 0.9, 3.8, 0.9], ["call-drip", 2.4, 8, 0.6], ["resin", 7, 20, 0.45], ["spore", 4, 13, 0.4], ["call-crystals", 28, 72, 0.2], ["farhammer", 45, 120, 0.2]],
  },
  // the same chord, upside down, and everything in it runs from its end to its beginning
  rift: {
    wind: [{ n: "bandpass", f: 420, q: 1.4, g: 0.06, sway: [0.023, 0.95] }, { n: "bandpass", f: 3100, q: 4, g: 0.012, sway: [0.037, 0.98] }],
    hum: [{ w: "sine", f: 77.8, g: 0.045, sway: [0.013, 0.7] }, { w: "triangle", f: 155.6, g: 0.018, lp: 700, sway: [0.019, 0.95] }, { w: "triangle", f: 207.7, g: 0.016, lp: 800, sway: [0.023, 1] }, { w: "sine", f: 311.1, g: 0.014, sway: [0.017, 1] }, { w: "sine", f: 440.6, g: 0.009, sway: [0.029, 1] }, { w: "sine", f: 740, g: 0.005, sway: [0.011, 1] }],
    now: [["back-crystals", 8, 22, 0.45], ["back-owl", 18, 48, 0.3], ["back-cuckoo", 22, 60, 0.3], ["back-bell", 45, 110, 0.35], ["whisper", 14, 38, 0.3]],
  },
};
/** The air of a place in daylight, where AIR is its night. */
export const DAY = {
  neon: { wind: [{ n: "lowpass", f: 190, q: 0.4, g: 0.2, sway: [0.07, 0.3] }], hum: [{ w: "sawtooth", f: 49, lp: 130, g: 0.045 }, { w: "sine", f: 98.4, g: 0.02 }], now: [["sweeper", 14, 38, 0.3], ["call-drone", 13, 36, 0.35], ["horn-beep", 26, 70, 0.1], ["vent", 14, 36, 0.14]] },
};

// The same for what's near (NEAR). null: the same by day and by night.
const NIGHT_NEAR = {
  sea: { any: { wind: surf(0.75, 0.06), now: [["buoy", 24, 62, 0.25]] }, harbor: { wind: surf(0.7, 0.08), now: [["halyard", 4, 12, 0.45], ["knock", 6, 18, 0.45], ["buoy", 14, 38, 0.4]] }, sand: { wind: surf(0.7, 0.05), now: [] }, rift: null },
  water: {
    any: { wind: [{ n: "bandpass", f: 900, q: 0.8, g: 0.055, sway: [0.7, 0.4] }, { n: "bandpass", f: 2300, q: 1, g: 0.02, sway: [1.1, 0.5] }], now: [["call-frog", 1.6, 6, 0.6], ["call-frog", 4, 13, 0.4], ["call-toad", 7, 20, 0.4], ["call-drip", 1.4, 5, 0.3]] },
    snow: { wind: [{ n: "bandpass", f: 1400, q: 1, g: 0.015, sway: [0.5, 0.5] }], now: [["icecrack", 9, 28, 0.5]] },
    neon: null, rust: null, cave: null, rift: null,
  },
  wood: {
    any: { wind: [...leaves(2200, 0.038), ...crickets(0.03)], now: [["call-owl", 13, 38, 0.55], ["call-cricket", 1.5, 5, 0.5], ["call-nightjar", 18, 48, 0.35], ["bough", 15, 42, 0.25]] },
    snow: { wind: leaves(760, 0.1, 0.9), now: [["call-owl", 16, 44, 0.5], ["farwolves", 50, 130, 0.6], ["snowfall", 12, 34, 0.35], ["bough", 14, 38, 0.3]] },
    sand: { wind: [...leaves(3000, 0.04), ...crickets(0.035)], now: [["call-cricket", 1.5, 5, 0.5], ["call-jerboa", 14, 40, 0.35]] },
    neon: { wind: leaves(3000, 0.016), now: [["call-cricket", 1.5, 5, 0.6], ["spore", 6, 18, 0.4]] },
    rust: { wind: leaves(1100, 0.045), now: [["call-barnowl", 30, 80, 0.35], ["bough", 9, 26, 0.45], ["call-cricket", 4, 13, 0.35]] },
    cave: { wind: [], now: [["spore", 1.6, 6, 0.55], ["resin", 6, 18, 0.4], ["call-drip", 3, 9, 0.7]] },
    rift: { wind: leaves(4200, 0.014, 2), now: [["back-songbird", 5, 15, 0.5], ["back-crystals", 8, 22, 0.35]] },
    orbit: null,
  },
  farm: {
    any: { wind: crickets(0.06), now: [["call-cricket", 1, 3.6, 0.65], ["call-sheep", 45, 120, 0.1], ["call-hedgehog", 24, 66, 0.3]] },
    sand: { wind: crickets(0.035), now: [["call-cricket", 1.5, 5, 0.6], ["camel-bell", 14, 40, 0.3], ["call-camel", 50, 130, 0.13]] },
    neon: null, orbit: null, cave: null, rift: null,
  },
  high: {
    any: { wind: [{ n: "bandpass", f: 420, q: 2, g: 0.24, sway: [0.061, 0.9] }, { n: "bandpass", f: 930, q: 6, g: 0.05, sway: [0.093, 0.97] }], now: [["gust", 9, 26, 0.35]] },
    snow: { wind: [{ n: "bandpass", f: 420, q: 2, g: 0.2, sway: [0.061, 0.9] }, { n: "bandpass", f: 930, q: 6, g: 0.04, sway: [0.093, 0.97] }], now: [["gust", 11, 30, 0.3], ["farwolves", 32, 85, 0.8]] },
    orbit: null, cave: null, rift: null,
  },
  graves: {
    any: { wind: [{ n: "bandpass", f: 380, q: 3, g: 0.14, sway: [0.049, 0.92] }], now: [["call-owl", 14, 38, 0.5], ["bough", 11, 30, 0.35], ["gust", 16, 44, 0.25], ["whisper", 45, 120, 0.12]] },
    rust: { wind: [{ n: "bandpass", f: 380, q: 3, g: 0.14, sway: [0.049, 0.92] }], now: [["call-barnowl", 18, 50, 0.4], ["bough", 11, 30, 0.35], ["gust", 16, 44, 0.25]] },
    sand: { wind: [{ n: "bandpass", f: 270, q: 4, g: 0.17, sway: [0.037, 0.95] }], now: [["gust", 11, 30, 0.35], ["whisper", 40, 110, 0.12]] },
    rift: { wind: [], hum: [{ w: "sine", f: 110, g: 0.03, sway: [0.021, 0.95] }], now: [["back-bell", 16, 44, 0.45], ["whisper", 6, 17, 0.45]] },
    neon: null, orbit: null, cave: null,
  },
  station: { any: { wind: [{ n: "bandpass", f: 280, q: 0.8, g: 0.06, sway: [0.08, 0.4] }], now: [["valve", 13, 36, 0.28], ["chime", 50, 120, 0.2], ["track", 14, 40, 0.2]] }, neon: null },
  crystal: { any: { wind: [], hum: [[293.7, 0.026, 0.043], [440.6, 0.023, 0.031], [659.3, 0.015, 0.057], [987.8, 0.009, 0.071]].map(([f, g, slow]) => ({ w: "sine", f, g, sway: [slow, 0.95] })), now: [["resin", 3.5, 10, 0.65], ["call-crystals", 9, 25, 0.35], ["spore", 5, 15, 0.35]] } },
  city: {
    any: { wind: [], now: [["call-dog", 45, 120, 0.15], ["call-cat", 40, 110, 0.2]] },
    meadow: { wind: [], now: [["call-cat", 36, 95, 0.22], ["call-dog", 45, 120, 0.15], ["snore", 30, 90, 0.35], ["creak", 40, 110, 0.12]] },
    snow: { wind: [], now: [["snore", 34, 95, 0.35], ["call-husky", 70, 170, 0.1]] },
    rust: { wind: [], now: [["farhammer", 7, 20, 0.3], ["valve", 9, 26, 0.3], ["call-cat", 45, 120, 0.2]] },
    harbor: { wind: [], now: [["halyard", 7, 21, 0.35], ["call-cat", 26, 72, 0.25], ["chain", 16, 44, 0.3]] },
    orbit: { wind: [], hum: [{ w: "sine", f: 104, g: 0.016 }], now: [["beeps", 22, 60, 0.13], ["hull", 18, 50, 0.25]] },
    cave: { wind: [], now: [["call-drip", 2, 7, 0.6], ["snore", 40, 110, 0.35], ["creak", 30, 80, 0.15]] },
    rift: { wind: [], now: [["whisper", 8, 24, 0.35], ["back-oud", 24, 64, 0.25]] },
    neon: null, // its night is NEAR's; its day is DAY_NEAR's
  },
};
const DAY_NEAR = { city: { neon: { wind: [{ n: "bandpass", f: 380, q: 0.7, g: 0.12, sway: [0.15, 0.6] }], now: [["pass-neon-van", 9, 26, 0.35], ["sweeper", 13, 36, 0.35], ["horn-electric", 16, 44, 0.15], ["chime-neon", 22, 60, 0.14]] } } };

const pick = (table, kind, biome) => {
  const of = table[kind];
  return of ? (biome in of ? of[biome] : of.any ?? null) : null;
};

// ---------------------------------------------------------------- the hours

// How many people are about, by the hour: [hour, 0–1]…, straight lines between. The murmur of a town follows it.
const CROWD = {
  meadow: [[0, 0.08], [1, 0.04], [5, 0.05], [7, 0.5], [9, 0.9], [12, 1], [17, 1], [19.5, 0.65], [22, 0.35], [24, 0.08]],
  sand: [[0, 0.1], [4.5, 0.05], [7, 0.6], [9, 0.9], [12, 0.8], [13.3, 0.15], [15.6, 0.15], [17, 0.6], [19, 0.9], [20, 1], [22.6, 1], [23.6, 0.2], [24, 0.1]],
  snow: [[0, 0.03], [6.5, 0.05], [8.5, 0.7], [10, 1], [15, 1], [17, 0.55], [19, 0.3], [21, 0.08], [24, 0.03]],
  neon: [[0, 1], [2.5, 0.85], [5, 0.2], [7, 0.55], [8, 0.8], [10, 0.45], [15, 0.45], [17, 0.85], [19, 0.8], [21, 1], [24, 1]],
  rust: [[0, 0.35], [5, 0.35], [6, 1], [7, 0.6], [13, 0.6], [14, 1], [15, 0.65], [19, 0.6], [21, 0.4], [22, 0.9], [23, 0.4], [24, 0.35]],
  harbor: [[0, 0.12], [3, 0.08], [4.5, 0.4], [5.5, 0.95], [8, 1], [10, 0.75], [17, 0.85], [20, 0.55], [23, 0.4], [24, 0.12]],
  orbit: [[0, 0.15], [5.5, 0.15], [6, 0.8], [8, 0.8], [14, 1], [18, 0.8], [21, 0.5], [22, 0.6], [23, 0.15], [24, 0.15]],
  cave: [[0, 0.12], [5.8, 0.12], [7.5, 0.8], [12, 1], [18, 1], [20, 0.7], [21.5, 0.2], [24, 0.12]],
  rift: [[0, 0.8], [5, 0.5], [12, 0.8], [18, 0.4], [21, 0.9], [24, 0.8]],
};
/** How busy a place sounds at that hour, 0–1. */
export function crowdAt(biome, hour) {
  const line = CROWD[biome] ?? CROWD.meadow;
  const h = ((hour % 24) + 24) % 24;
  const i = Math.max(1, line.findIndex(([at]) => at >= h));
  const [[a, from], [b, to]] = [line[i - 1], line[i]];
  return from + ((to - from) * (h - a)) / (b - a);
}

// What's only heard between certain hours: [begins, all there, begins to go, gone]; past 24 is the next morning. near: heard as
// much as that part of the town or the land is near, but at least `least` everywhere.
const CHANGE = { now: [["hatch", 2.5, 8, 0.14], ["crates", 5, 14, 0.25]] };
const RUSH = { now: [["horn-electric", 6, 17, 0.17], ["pass-neon-car", 5, 14, 0.4]] };
const HULL = { now: [["hull", 5, 15, 0.35]] };
const HOURS = {
  meadow: [
    { key: "dawn", hours: [4.4, 5.3, 7, 8.4], recipe: { now: [["call-songbird", 1.2, 4, 0.7], ["call-songbird", 2, 6, 0.5], ["blackbird", 4, 11, 0.7], ["cuckoo", 15, 42, 0.45]] } },
    { key: "dusk", hours: [18.4, 19.3, 20.8, 21.8], recipe: { now: [["blackbird", 6, 18, 0.7]] } },
    { key: "pub", hours: [18.8, 19.8, 23, 24], near: "city", least: 0.1, recipe: { now: [["glasses", 5, 16, 0.4]] } },
  ],
  sand: [
    { key: "heat", hours: [11, 13, 16, 17.4], recipe: { wind: [{ n: "bandpass", f: 5100, q: 11, g: 0.05, sway: [0.09, 0.8] }, { n: "bandpass", f: 6200, q: 16, g: 0.025, sway: [0.057, 0.9] }] } }, // cicadas, while everybody sleeps
    { key: "bazaar", hours: [18.6, 19.4, 22.6, 23.4], near: "city", least: 0.25, recipe: { now: [["darbuka", 7, 19, 0.45], ["oud", 13, 36, 0.45], ["glasses", 4, 13, 0.45]] } },
    { key: "embers", hours: [22.2, 23.4, 28.2, 29.6], near: "farm", least: 0.2, recipe: { now: [["fire", 1.5, 2.6, 0.75]] } },
  ],
  snow: [
    { key: "shovels", hours: [7, 7.8, 9.4, 10.4], near: "city", least: 0.1, recipe: { now: [["shovel", 5, 16, 0.5]] } },
    { key: "evening", hours: [15.6, 16.6, 19, 20.4], recipe: { now: [["horn-sleigh", 24, 64, 0.16], ["call-husky", 34, 90, 0.16]] } },
  ],
  neon: [
    { key: "rush", hours: [6.8, 7.6, 9, 10], recipe: RUSH },
    { key: "rush", hours: [16, 17, 18.6, 19.6], recipe: RUSH },
    { key: "signs", hours: [18.4, 19, 20, 21], recipe: { now: [["signs", 6, 18, 0.35]] } },
    { key: "clubs", hours: [20.6, 22, 27.4, 28.6], near: "city", least: 0.15, recipe: { now: [["thumping", 4, 11, 0.38]] } },
    { key: "sweepers", hours: [27.8, 28.6, 30.6, 31.6], recipe: { now: [["sweeper", 6, 17, 0.4]] } },
  ],
  rust: [[5.6, 5.9, 6.4, 7], [13.6, 13.9, 14.4, 15], [21.6, 21.9, 22.4, 23]].map((hours) => ({ key: "change", hours, near: "city", least: 0.3, recipe: CHANGE })),
  harbor: [
    { key: "leaving", hours: [3.6, 4.1, 5.6, 6.6], recipe: { now: [["pass-harbor-fishing", 8, 22, 0.3], ["horn-boat", 24, 60, 0.12]] } },
    { key: "fishmarket", hours: [4.6, 5.3, 8.6, 9.6], near: "city", least: 0.3, recipe: { now: [["call-gull", 3, 10, 0.55], ["crates", 4, 12, 0.4], ["horn-cart", 26, 70, 0.12]] } },
    { key: "pub", hours: [19.4, 20.4, 23.4, 24.6], near: "city", least: 0.1, recipe: { now: [["glasses", 5, 15, 0.4]] } },
  ],
  orbit: [[5.9, 6.6, 8.6, 9.8], [17.9, 18.6, 20.4, 21.6]].map((hours) => ({ key: "hull", hours, recipe: HULL })), // the sun comes and goes, and the metal with it
  cave: [
    { key: "bats", hours: [20.4, 20.9, 22, 23], recipe: { now: [["call-bats", 6, 17, 0.4], ["call-bat", 2.5, 8, 0.45]] } },
    { key: "bats", hours: [5.2, 5.6, 6.4, 7], recipe: { now: [["call-bats", 6, 17, 0.4], ["call-bat", 2.5, 8, 0.45]] } },
  ],
  rift: [
    { key: "swap", hours: [17, 18, 19.6, 20.8], recipe: { now: [["whisper", 4, 12, 0.4]] } },
    { key: "return", hours: [5, 6, 7.4, 8.6], recipe: { now: [["whisper", 4, 12, 0.4], ["back-cock", 40, 100, 0.3]] } },
  ],
};
const smooth = (k) => k * k * (3 - 2 * k);
/** How much there is of [begins, all there, begins to go, gone] at that hour, 0–1. */
export function during([a, b, c, d], hour) {
  const h = hour < a ? hour + 24 : hour;
  return h >= d ? 0 : smooth(Math.max(0, Math.min(1, (h - a) / (b - a), (d - h) / (d - c))));
}

const known = (time) => Number.isFinite(time?.hour) && Number.isFinite(time.dark);

/**
 * The layers of air() at this moment: what belongs to the day goes as it gets dark, the night's comes, together as loud as one
 * of them alone. near: the weights of airMix(), or null on a journey, where nobody lives. Without a time: as they are.
 */
export function atThisHour(layers, biome, near, time) {
  if (!known(time)) return layers;
  const dark = Math.max(0, Math.min(1, time.dark));
  const [light, night] = [Math.cos((dark * Math.PI) / 2), Math.sin((dark * Math.PI) / 2)];
  const out = [];
  let people = 0;
  for (const { key, recipe, g } of layers) {
    const [kind, place] = key.includes(":") ? key.split(":") : [null, key];
    const { murmur = 0, ...rest } = recipe;
    people = Math.max(people, murmur * g);
    const [byDay, byNight] = kind ? [pick(DAY_NEAR, kind, place), pick(NIGHT_NEAR, kind, place)] : [DAY[place], NIGHT[place]];
    if (!byDay && !byNight) out.push({ key, recipe: rest, g });
    else out.push({ key: byDay ? `day-${key}` : key, recipe: byDay ?? rest, g: g * light }, { key: byNight ? `night-${key}` : key, recipe: byNight ?? rest, g: g * night });
  }
  if (near) {
    if (people) out.push({ key: `people:${biome}`, recipe: { murmur: 1 }, g: people * crowdAt(biome, time.hour) });
    for (const { key, hours, near: kind, least = 1, recipe } of HOURS[biome] ?? []) out.push({ key: `${key}:${biome}`, recipe, g: during(hours, time.hour) * (kind ? Math.max(least, near[kind] ?? 0) : 1) });
  }
  return out.map((one) => ({ ...one, g: Math.round(one.g * 100) / 100 })).filter(({ g }) => g >= 0.02);
}

// ---------------------------------------------------------------- the moments

// at: the hour; from: which spot of the place it comes from (louder and from its side when it's near); loud: against the others.
const MOMENTS = {
  meadow: [{ at: 5.5, name: "cockcrow", from: "farm" }, { at: 7, name: "bell-7", from: "chapel" }, { at: 12, name: "bell-12", from: "chapel" }, { at: 19, name: "bell-19", from: "chapel" }],
  sand: [{ at: 5.4, name: "cockcrow", from: "oasis", loud: 0.7 }, { at: 19, name: "bazaar", from: "market" }],
  snow: [{ at: 7, name: "chapel-7", from: "chapel" }, { at: 7.8, name: "cockcrow", from: "hamlet", loud: 0.7 }, { at: 12, name: "chapel-12", from: "chapel" }, { at: 19, name: "chapel-19", from: "chapel" }],
  neon: [{ at: 18.5, name: "signs", from: "market" }],
  rust: [6, 14, 22].map((at) => ({ at, name: "hooter", from: "furnace" })),
  harbor: [{ at: 5, name: "shiphorn", from: "port" }, { at: 12, name: "eightbells", from: "port" }, { at: 18, name: "shiphorn", from: "port" }],
  orbit: [6, 14, 22].map((at) => ({ at, name: `shift-${at}` })),
  cave: [{ at: 6, name: "lamps-up", from: "bigcrystal" }, { at: 20.2, name: "lamps-down", from: "bigcrystal" }],
  rift: [{ at: 7, name: "back-bell", from: "clock" }, { at: 19, name: "back-bell", from: "clock" }],
};
const JUMP = 0.05; // hours: more than three minutes at once isn't time passing, somebody has moved the clock
const hoursOf = ({ day, hour }) => ((Number.isFinite(day) ? day : 1) - 1) * 24 + hour;

/** What the clock has passed between two looks at it → [{ name, from, loud }]. Nothing when it stood, jumped or went back. */
export function momentsBetween(biome, before, now) {
  if (!Number.isFinite(before?.hour) || !Number.isFinite(now?.hour)) return [];
  const [from, to] = [hoursOf(before), hoursOf(now)];
  if (to <= from || to - from > JUMP) return [];
  const passed = (at) => Math.floor((to - at) / 24) > Math.floor((from - at) / 24);
  return [...(passed(0) ? [{ name: "newday", from: null, loud: 1 }] : []), ...(MOMENTS[biome] ?? []).filter(({ at }) => passed(at)).map(({ name, from: spot = null, loud = 1 }) => ({ name, from: spot, loud }))];
}
