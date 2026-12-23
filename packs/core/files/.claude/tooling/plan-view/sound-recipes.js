// Loxper world: the sounds the game makes by itself, as data (world-sound.js plays it), and the choices behind them:
// what's underfoot where, who has which voice, what the air is like at a spot, which song comes next. Footsteps and engines are
// computed in sound-synth.js, voices and animals in sound-voice.js. Pure: no audio, no DOM.

import { BIOME_NAMES, SURFACE, TILE } from "./city-kit.js";
import { CALLS, PASSERS, callVariants, makeCall, makePass, render } from "./sound-calls.js";
import { BACKWARDS, HOURLY, atThisHour, leaves, surf } from "./sound-hours.js";
import { RATE, engineFor, makeLoop, makeRoom } from "./sound-synth.js";
import { speak } from "./sound-voice.js";
import { createRandom } from "./world-art.js";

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

  "horn-truck": [tone("sawtooth", 277, 277, 0, 0.5, 0.13, { lp: 1100, a: 0.025 }), tone("sawtooth", 349, 349, 0.01, 0.49, 0.11, { lp: 1100, a: 0.025 }), hiss("bandpass", 1400, 1200, 0.48, 0.2, 0.1, { q: 1.2, a: 0.02 })],
  "horn-tractor": [0, 0.24].flatMap((at) => [tone("sawtooth", 294, 288, at, 0.17, 0.247, { lp: 1300, a: 0.015, vib: [28, 6] })]),
  "horn-taxi": [0, 0.13, 0.26].flatMap((at, i) => [tone("square", i === 2 ? 740 : 587, i === 2 ? 740 : 587, at, 0.09, 0.08, { lp: 2400 }), tone("sine", i === 2 ? 1109 : 880, i === 2 ? 1109 : 880, at, 0.09, 0.08)]),
  "horn-tram": [0, 0.21].flatMap((at) => [tone("triangle", 1047, 1040, at, 0.5, 0.17), tone("triangle", 1571, 1560, at, 0.3, 0.08), tone("sine", 2826, 2810, at, 0.16, 0.05)]),
  "horn-cart": [0, 0.16, 0.32].flatMap((at) => [tone("triangle", 1865, 1850, at, 0.22, 0.11), tone("sine", 3110, 3090, at, 0.12, 0.05)]), // the driver's hand bell
  "horn-sleigh": [0, 0.09, 0.18, 0.27, 0.36].flatMap((at, i) => [tone("triangle", 2349 + (i % 2) * 280, 2340 + (i % 2) * 280, at, 0.14, 0.09), hiss("highpass", 6000, 6800, at, 0.05, 0.08)]),
  "horn-bulb": [tone("sawtooth", 370, 330, 0, 0.15, 0.15, { lp: 1700, a: 0.02 }), tone("sawtooth", 440, 311, 0.19, 0.2, 0.15, { lp: 1700, a: 0.02 })],
  "horn-beep": [0, 0.2, 0.4].map((at) => tone("square", 988, 988, at, 0.11, 0.144, { lp: 2600 })),
  "horn-boat": [tone("sawtooth", 220, 217, 0, 0.34, 0.15, { lp: 800, a: 0.03 }), tone("sawtooth", 277, 274, 0, 0.34, 0.1, { lp: 800, a: 0.03 })],
  "horn-bell": [0, 0.34].flatMap((at) => [tone("triangle", 880, 876, at, 0.7, 0.18), tone("sine", 2094, 2088, at, 0.35, 0.07)]), // a ship's bell
  "horn-mine": [tone("triangle", 659, 655, 0, 0.6, 0.18), tone("triangle", 1386, 1380, 0, 0.3, 0.09), tone("triangle", 659, 655, 0.22, 0.6, 0.18), tone("triangle", 1386, 1380, 0.22, 0.3, 0.09)],
  "horn-flyer": [tone("sine", 1175, 784, 0, 0.26, 0.14, { a: 0.02 }), tone("triangle", 1760, 1175, 0.03, 0.24, 0.05, { a: 0.02 })],
  "horn-rift": [...[349, 523, 784].map((f, i) => tone("sine", f, f * 1.5, i * 0.05, 0.55, 0.11, { a: 0.2 })), tone("triangle", 1568, 1047, 0.1, 0.5, 0.03, { a: 0.25 })],

  // what's loose, tied or bolted on a vehicle
  rattle: [hiss("bandpass", 2100, 1500, 0, 0.035, 0.75, { q: 3 }), tone("triangle", 520, 470, 0, 0.05, 0.24)],
  springs: [tone("triangle", 310, 420, 0, 0.07, 0.2, { a: 0.012 }), hiss("bandpass", 1700, 2400, 0.01, 0.05, 0.3, { q: 5 })],
  harness: [0, 0.035, 0.08].flatMap((at, i) => [tone("triangle", 3350 + i * 520, 3300 + i * 520, at, 0.09, 0.14), hiss("highpass", 5200, 6200, at, 0.02, 0.16)]),
  "camel-bell": [tone("square", 562, 558, 0, 0.13, 0.1, { lp: 2200 }), tone("square", 845, 840, 0, 0.09, 0.07, { lp: 2600 })],
  track: [tone("triangle", 392, 360, 0, 0.06, 0.24), tone("triangle", 1010, 980, 0, 0.035, 0.13), hiss("bandpass", 1500, 900, 0, 0.04, 0.6, { q: 1.6 })],
  chain: [0, 0.03].flatMap((at) => [tone("triangle", 1850, 1800, at, 0.04, 0.13), hiss("bandpass", 3000, 2400, at, 0.025, 0.4, { q: 3 })]),
  valve: [hiss("highpass", 2300, 3600, 0, 0.55, 0.26, { a: 0.03 }), hiss("bandpass", 1300, 800, 0, 0.3, 0.2, { q: 0.9, a: 0.02 })],
  pant: [0, 0.17, 0.33, 0.5].map((at, i) => hiss("bandpass", i % 2 ? 1100 : 1700, i % 2 ? 900 : 1500, at, 0.13, i % 2 ? 0.2 : 0.3, { q: 1.4, a: 0.04 })),
  slap: [hiss("lowpass", 900, 320, 0, 0.13, 0.7, { a: 0.006 }), hiss("bandpass", 2600, 1500, 0.02, 0.2, 0.22, { q: 0.8, a: 0.03 })], // the bow on a wave

  // getting on and off what isn't started with a key
  "start-steam": [hiss("highpass", 2600, 1800, 0, 0.7, 0.11, { a: 0.08 }), ...[0.25, 0.6, 0.88].flatMap((at) => [hiss("bandpass", 700, 420, at, 0.16, 0.2, { q: 1, a: 0.02 }), tone("sine", 92, 58, at, 0.13, 0.2)])],
  "stop-steam": [hiss("highpass", 1700, 3400, 0, 1.1, 0.101, { a: 0.03 }), tone("triangle", 1390, 1360, 0.75, 0.05, 0.034)],
  "start-hover": [tone("sine", 82, 236, 0, 0.6, 0.182, { a: 0.08 }), tone("triangle", 330, 990, 0.05, 0.55, 0.049, { a: 0.12 }), hiss("bandpass", 420, 1600, 0, 0.7, 0.098, { q: 0.8, a: 0.2 })],
  "stop-hover": [tone("sine", 220, 66, 0, 0.55, 0.173), hiss("bandpass", 1500, 300, 0, 0.6, 0.101, { q: 0.8, a: 0.02 }), tone("sine", 84, 52, 0.5, 0.12, 0.252)],
  "start-saddle": [hiss("bandpass", 760, 1250, 0, 0.12, 0.3, { q: 6, a: 0.03 }), hiss("bandpass", 980, 700, 0.14, 0.14, 0.26, { q: 7, a: 0.03 }), tone("sine", 110, 70, 0.1, 0.1, 0.35), ...[0.2, 0.25].map((at) => tone("triangle", 3500, 3450, at, 0.08, 0.08))], // leather, and somebody shifts under you
  "stop-saddle": [hiss("bandpass", 1050, 720, 0, 0.13, 0.26, { q: 6, a: 0.03 }), tone("sine", 128, 66, 0.16, 0.12, 0.5), tone("triangle", 3300, 3260, 0.05, 0.08, 0.07)],
  "start-sled": [...[0, 0.06, 0.13, 0.2].map((at, i) => tone("triangle", 2500 + (i % 2) * 330, 2480 + (i % 2) * 330, at, 0.13, 0.09)), hiss("bandpass", 1500, 2300, 0.16, 0.35, 0.2, { q: 0.8, a: 0.1 })],
  "stop-sled": [hiss("bandpass", 2300, 700, 0, 0.42, 0.28, { q: 0.8, a: 0.03 }), tone("triangle", 2500, 2480, 0.3, 0.13, 0.07)],
  "start-shell": [0, 0.06, 0.15].flatMap((at) => [tone("triangle", 980, 930, at, 0.04, 0.2), hiss("bandpass", 2300, 1600, at, 0.03, 0.4, { q: 2 })]).concat(tone("sawtooth", 62, 94, 0.18, 0.4, 0.1, { lp: 500, a: 0.1 })),
  "stop-shell": [tone("sawtooth", 94, 58, 0, 0.3, 0.1, { lp: 500 }), ...[0.24, 0.32].map((at) => tone("triangle", 900, 860, at, 0.04, 0.2))],
  "start-rift": [...[262, 392, 587].map((f, i) => tone("sine", f, f * 1.26, i * 0.09, 0.6, 0.111, { a: 0.18 })), hiss("bandpass", 1800, 3800, 0.1, 0.6, 0.043, { q: 3, a: 0.25 })],
  "stop-rift": [...[587, 440, 262].map((f, i) => tone("sine", f, f * 0.84, i * 0.08, 0.5, 0.12, { a: 0.03 }))],

  // on the way from one place to another (journeySound)
  bump: [tone("sine", 128, 54, 0, 0.16, 0.6), hiss("lowpass", 1100, 300, 0, 0.1, 0.45), tone("triangle", 330, 262, 0.02, 0.08, 0.13)],
  gather: [tone("triangle", 988, 988, 0, 0.07, 0.17), tone("triangle", 1319, 1319, 0.06, 0.2, 0.17), tone("sine", 2637, 2637, 0.06, 0.14, 0.04)],
  "train-whistle": [...[466, 587, 698].map((f, i) => tone("triangle", f * 0.97, f, 0.01 * i, 1, 0.11, { a: 0.06, vib: [6, 4] })), hiss("bandpass", 1900, 2100, 0, 1, 0.07, { q: 3, a: 0.05 })],
  hatch: [tone("triangle", 196, 185, 0, 0.12, 0.3), hiss("bandpass", 1300, 800, 0, 0.05, 0.5, { q: 1.5 }), ...[0.12, 0.17, 0.22, 0.27].map((at) => hiss("bandpass", 2700, 2300, at, 0.024, 0.36, { q: 4 })), tone("sine", 98, 60, 0.36, 0.18, 0.55), tone("triangle", 415, 400, 0.36, 0.3, 0.12)],
  gust: [hiss("bandpass", 340, 900, 0, 0.8, 0.34, { q: 2, a: 0.4 }), hiss("bandpass", 900, 300, 0.7, 0.9, 0.34, { q: 2, a: 0.1 })],
  count: [tone("sine", 784, 784, 0, 0.16, 0.24, { a: 0.006 }), tone("triangle", 1568, 1568, 0, 0.09, 0.04)],
  go: [tone("sine", 1175, 1175, 0, 0.6, 0.24, { a: 0.006 }), tone("triangle", 2350, 2350, 0, 0.4, 0.04)],
  ignition: [tone("sine", 70, 34, 0, 1.4, 0.525, { a: 0.03 }), hiss("lowpass", 240, 1500, 0, 1.5, 0.525, { a: 0.35 }), hiss("bandpass", 900, 2600, 0.1, 1.3, 0.14, { q: 0.7, a: 0.4 })],
  doorchime: [...run("sine", [784, 988, 1319], 0.13, 0.7, 0.12), ...run("triangle", [1568, 1976, 2637], 0.13, 0.4, 0.025)],
  creak: [0, 0.16, 0.29, 0.38, 0.45].map((at, i) => tone("sawtooth", 210 + i * 34, 260 + i * 40, at, 0.12, 0.07, { lp: 1500, a: 0.03, vib: [31, 26] })),
  lastdoor: [tone("sine", 87, 58, 0, 0.7, 0.4, { a: 0.02 }), ...[262, 392, 494, 740].map((f, i) => tone("triangle", f, f, 0.12 + i * 0.1, 1.1, 0.09, { a: 0.15, vib: [4, 3] })), hiss("bandpass", 900, 4200, 0.1, 1.2, 0.07, { q: 2, a: 0.5 })],

  // at a monument (monumentSound)
  weld: [0, 0.05, 0.09, 0.16, 0.21, 0.3].map((at, i) => hiss("bandpass", 3600 + (i % 3) * 700, 2900, at, 0.045 + (i % 2) * 0.03, 0.42, { q: 1.6 })).concat(tone("sawtooth", 100, 100, 0, 0.36, 0.05, { lp: 700, a: 0.02 })),
  monument: [
    tone("sine", 98, 38, 0, 0.6, 0.7), hiss("lowpass", 1300, 240, 0, 0.35, 0.4),
    ...run("square", [392, 523, 659, 784, 1047], 0.12, 0.2, 0.11).map((p) => ({ ...p, at: p.at + 0.25 })), ...run("triangle", [196, 262, 330, 392, 523], 0.12, 0.3, 0.2).map((p) => ({ ...p, at: p.at + 0.25 })),
    ...[523, 784, 1047, 1319].map((f) => tone("triangle", f, f, 0.9, 1.5, 0.1, { a: 0.03, vib: [5, 3] })), hiss("highpass", 4600, 7600, 0.9, 1.3, 0.07),
  ],

  // now and then in the air
  chime: run("sine", [659, 523, 784], 0.32, 0.9, 0.16), // a station
  "chime-neon": [...run("square", [988, 1319, 1175, 1760], 0.11, 0.14, 0.05, { lp: 3000 }), ...run("sine", [494, 659, 587, 880], 0.11, 0.3, 0.1)],
  siren: [0, 0.9].map((at) => tone("sine", 620, 880, at, 0.85, 0.12, { a: 0.3, lp: 1400 })),
  farhammer: [0, 0.62].flatMap((at) => [tone("triangle", 1180, 1150, at, 0.35, 0.12, { lp: 1500 }), tone("sine", 180, 110, at, 0.09, 0.3)]),
  farbell: [tone("sine", 392, 391, 0, 2.2, 0.26), tone("sine", 1082, 1080, 0, 1.2, 0.09), tone("sine", 2117, 2110, 0, 0.5, 0.03)],
  knock: [tone("triangle", 190, 240, 0, 0.35, 0.14, { a: 0.1 }), tone("triangle", 236, 180, 0.4, 0.3, 0.12, { a: 0.1 })], // boats against each other
  halyard: [0, 0.11, 0.3].flatMap((at) => [tone("triangle", 2230, 2210, at, 0.09, 0.08), tone("sine", 3570, 3550, at, 0.05, 0.04)]),
  bough: [0, 0.2, 0.34].map((at, i) => tone("sawtooth", 150 + i * 22, 172 + i * 30, at, 0.17, 0.08, { lp: 900, a: 0.05, vib: [23, 14] })),
  snowfall: [hiss("lowpass", 700, 200, 0, 0.35, 0.6, { a: 0.02 })],
  vent: [hiss("highpass", 1700, 3000, 0, 1.4, 0.24, { a: 0.1 })],
  beeps: [0, 0.18, 0.36].map((at) => tone("sine", 1320, 1320, at, 0.07, 0.14)),
  thumping: [0, 0.48, 0.96, 1.44].flatMap((at) => [tone("sine", 92, 48, at, 0.16, 0.5), hiss("bandpass", 5200, 5200, at + 0.24, 0.035, 0.05)]), // a club behind a wall
  spore: [tone("sine", 392, 784, 0, 0.13, 0.13, { a: 0.03 }), tone("sine", 587, 1047, 0.11, 0.12, 0.08, { a: 0.03 })],
  resin: [tone("sine", 740, 741, 0, 1.6, 0.1, { a: 0.5 }), tone("sine", 1112, 1108, 0.2, 1.4, 0.06, { a: 0.5 })], // a crystal hums back
  drifting: [...[294, 415, 622].map((f, i) => tone("sine", f, f * (i % 2 ? 1.06 : 0.94), i * 0.3, 1.6, 0.11, { a: 0.7 }))],
  whisper: [0, 0.22, 0.38, 0.62, 0.9].map((at, i) => hiss("bandpass", 1900 + (i % 3) * 700, 2600 - (i % 2) * 900, at, 0.2, 0.13, { q: 2.4, a: 0.07 })),
  bees: [tone("sawtooth", 232, 214, 0, 1.4, 0.06, { lp: 900, a: 0.5, vib: [9, 7] }), tone("sawtooth", 247, 226, 0.1, 1.2, 0.04, { lp: 900, a: 0.5, vib: [11, 8] })],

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

  // computed ones (sound-calls.js): { call, happy, cross } an animal and the like, { pass } a vehicle of a place that goes by,
  // { radio } somebody far away says a word
  ...Object.fromEntries(Object.keys(CALLS).flatMap((name) => [[`call-${name}`, { call: name, n: callVariants(name) }], [`pet-${name}`, { call: name, happy: true, n: 3 }], [`cross-${name}`, { call: name, cross: true, n: 2 }]])),
  // { hourly } the bells and the evening (sound-hours.js), { back } something from its end to its beginning
  ...Object.fromEntries(Object.entries(HOURLY).map(([name, { n = 4 }]) => [name, { hourly: name, n }])),
  ...Object.fromEntries(Object.entries(BACKWARDS).map(([name, back]) => [name, { back, n: HOURLY[back]?.n ?? 4 }])),
  ...Object.fromEntries(BIOME_NAMES.flatMap((biome) => PASSERS.map((kind) => [`pass-${biome}-${kind}`, { pass: [biome, kind], n: 2 }]))),
  radio: { radio: true, n: 5 },
};

// What's underfoot, by place. The rest is what's true in most of them.
const UNDER = { ground: "grass", road: "gravel", paved: "stone", path: "earth", field: "earth", garden: "grass", beach: "sand", high: "grass", cap: "snow", rail: "gravel", cliff: "stone" };
const FOOTING = {
  meadow: {},
  sand: { ground: "sand", road: "sand", garden: "earth", path: "sand", high: "stone" },
  snow: { ground: "snow", road: "snow", path: "snow", field: "snow", garden: "snow", beach: "snow", high: "snow" },
  neon: { ground: "stone", road: "stone", paved: "metal", path: "metal", garden: "metal", field: "earth", high: "stone", rail: "metal" },
  rust: { ground: "gravel", road: "metal", paved: "metal", garden: "earth", beach: "gravel", high: "gravel" },
  harbor: { ground: "gravel", road: "stone", garden: "earth" },
  orbit: { ground: "sand", road: "metal", paved: "metal", path: "sand", field: "earth", garden: "sand", high: "stone", cap: "sand", rail: "metal" },
  cave: { ground: "earth", road: "gravel", path: "gravel", garden: "moss", field: "moss", beach: "gravel", high: "stone", cap: "stone" },
  rift: { ground: "moss", road: "crystal", paved: "crystal", path: "crystal", garden: "moss", field: "moss", beach: "crystal", high: "crystal", cap: "crystal", rail: "crystal", cliff: "crystal" },
};
const S = SURFACE;
const PLACE_OF = {
  [S.ROAD]: "road", [S.CROSSING]: "road", [S.WALK]: "paved", [S.PLAZA]: "paved", [S.SITE]: "paved", [S.BEACH]: "beach", [S.CLIFF]: "cliff", [S.HIGH]: "high",
  [S.SNOWCAP]: "cap", [S.RAIL]: "rail", [S.FIELD]: "field", [S.GARDEN]: "garden", [S.PATH]: "path",
};
export function footing(biome, surface, { climbing = false } = {}) {
  if (climbing || surface === S.BRIDGE) return "wood"; // the scaffold, a bridge, a jetty
  const under = { ...UNDER, ...FOOTING[biome] };
  if (surface === S.PARK && biome === "cave") return "moss";
  return under[PLACE_OF[surface] ?? "ground"];
}

// ---------------------------------------------------------------- everyone on the road

/** What the engine of a place's own vehicles runs on; of a ride (RIDES) what one hears getting on and off: start-…, stop-…. */
const GROUP = {
  horse: "saddle", camel: "saddle", dogsled: "sled", hovercar: "hover", hoverboard: "hover", hopper: "hover", steamcar: "steam", walker: "steam", rover: "electric", beetle: "shell", ray: "rift", loop: "rift",
  pickup: "petrol", buggy: "petrol", snowmobile: "petrol", trike: "petrol", jetski: "petrol", boat: "petrol", crawler: "petrol",
};
const QUIET_PLACES = ["neon", "orbit", "cave", "rift"]; // no petrol in the night city, on the moon, underground or beyond
export const engineOf = (biome, kind = "bike") => GROUP[kind] ?? (QUIET_PLACES.includes(biome) ? "electric" : "petrol");

// The horn of whoever waits behind you, and the sound of one that goes by: as they build them there.
const HORNS = {
  bike: "horn-bike", car: "horn-car", bus: "horn-bus", van: "horn-car", truck: "horn-truck", tanker: "horn-truck", plow: "horn-truck", tractor: "horn-tractor", taxi: "horn-taxi", tram: "horn-tram",
  cart: "horn-cart", camels: "call-camel", sleigh: "horn-sleigh", trike: "horn-bulb", forklift: "horn-beep", carts: "horn-mine", beetle: "call-beetle", ray: "horn-rift", loop: "horn-rift", flyer: "horn-flyer",
  fishing: "horn-boat", boat: "horn-boat", sailing: "horn-bell", ferry: "horn-ship",
};
const ALIVE = ["cart", "camels", "sleigh", "beetle"]; // no engine, no horn
const LOCAL_HORN = { rust: "horn-steam", neon: "horn-electric", orbit: "horn-electric", cave: "horn-mine", rift: "horn-rift" };
export function hornOf(biome, kind) {
  if (biome === "harbor" && kind === "bus") return "horn-ship";
  if (biome === "rift" && kind !== "beetle") return "horn-rift";
  const own = ALIVE.includes(kind) || ["taxi", "tram", "flyer", "forklift", "fishing", "boat", "sailing", "ferry", "carts"].includes(kind);
  return (own ? null : LOCAL_HORN[biome]) ?? HORNS[kind] ?? "horn-car";
}
export const passing = (biome, kind) => `pass-${BIOME_NAMES.includes(biome) ? biome : "meadow"}-${PASSERS.includes(kind) ? kind : "car"}`;

// ---------------------------------------------------------------- animals, journeys, monuments: an event → an effect

const VOICELESS = ["butterfly", "moth", "lizard", "spider", "scorpion", "crab", "olm", "glowworm", "firefly", "lampmoth", "ghostcrab", "jellyfish", "moonmoth", "lanternfish", "newt"];
const FLEES = {
  flock: ["hen", "rooster", "duck", "crow", "pigeon", "vulture", "owl", "gull", "pelican", "moonhen", "songbird", "nightjar", "barnowl"], bats: ["bat", "foundrybat"], papers: ["paperbird", "butterfly", "moth"], puff: ["hedgehog", "dustbunny"], snort: ["badger"], wisp: ["wisp"],
  runoff: ["sheep", "cow", "deer", "dog", "goat", "camel", "ibex", "chamois", "wolf", "husky", "horse", "robodog", "whitestag", "lynx"], crystals: ["stardeer", "drifter", "gazer", "skyeel"], drone: ["drone", "fixbot"], plop: ["frog", "toad", "seal", "dolphin", "olm", "newt", "lanternfish"], beetle: ["beetle", "crab", "ghostcrab", "scorpion"],
};
const LARGE = ["cow", "camel", "horse", "seal", "dolphin", "pelican", "wolf", "husky", "sheep", "deer"];
/**
 * What an animal is heard as. what: "call" (its own voice; null for those without one), "flee", "splash", "pet", "steal",
 * "spark" (a repair robot at work) or "wake"; cross: it was asleep when it was petted.
 */
export function animalSound(species, what = "call", { cross = false } = {}) {
  const known = species in CALLS && !VOICELESS.includes(species);
  if (what === "flee") return `call-${Object.keys(FLEES).find((name) => FLEES[name].includes(species)) ?? "rustle"}`;
  if (what === "splash") return LARGE.includes(species) ? "call-splash" : "call-plop";
  if (what === "pet") return `${cross ? "cross" : "pet"}-${known ? species : "hum"}`;
  if (what === "spark") return "weld";
  if (what === "wake" && species !== "rooster") return known ? `cross-${species}` : null; // the cock is up: the whole crow
  if (VOICELESS.includes(species)) return null;
  return known ? `call-${species}` : "call-hum";
}

const ON_THE_WAY = {
  any: { bump: "bump", collect: "gather", splash: "call-splash", gull: "call-gull", wind: "gust", chime: "doorchime", door: "creak", hatch: "hatch", radio: "radio", count: "count", go: "go", ignition: "ignition", horn: "horn-ship", whistle: "train-whistle", step: "track" },
  road: { horn: "horn-car" }, climb: { step: "call-stone" }, cave: { step: "call-stone", splash: "call-plop" }, portal: { door: "lastdoor", bump: "call-crystals" }, mine: { bump: "track" }, rail: { horn: "train-whistle" },
};
/** An event of a journey → what's heard; null when it makes no sound. kind: the way's (ROUTE_KINDS). */
export const journeySound = (kind, type) => ON_THE_WAY[kind]?.[type] ?? ON_THE_WAY.any[type] ?? null;

const BUILDING = { take: "pick", load: "load", lift: "crane", place: "place", build: "place", weld: "weld", finished: "monument" }; // the events of monument.js
export const monumentSound = (type) => BUILDING[type] ?? null;

// The same by the event's own name, for whoever has only that.
for (const type of Object.keys(BUILDING)) EFFECTS[`monument-${type}`] = EFFECTS[BUILDING[type]];
for (const what of ["flee", "splash", "steal"]) EFFECTS[`animal-${what}`] = EFFECTS[animalSound("gull", what)];

// ---------------------------------------------------------------- voices

// Not words: syllables with the vowels of the sentence, one every few letters. A voice is two things. How it speaks: hz (its
// middle), scale (a robot's notes, in half tones) or tune and lively (how a person's sentence goes up and down), every
// (letters per syllable), gap (seconds from one to the next), lilt (long and short ones in turn), bend (how each one ends).
// And its throat, for speak() in sound-voice.js: source, tract (the size of the head), breath, rasp, tilt (how bright)…
export const VOICES = {
  // Sveta: calm, sings a little; every sentence is a small tune on five notes
  mira: { seed: 1, source: "soft", hz: 233, scale: [0, 2, 4, 7, 9, 7, 4, 2], every: 4, gap: 0.142, fill: 0.98, lilt: [1.1, 0.9], bend: 1.01, tract: 1.02, wide: 1.5, twin: 0.006, mouth: 0.8, tilt: 3400, slide: 0.02, shake: [5, 0.006], link: 0.6, hiss: 0.25, loud: 0.056 },
  // Rade: low, short and dry, an iron box that talks
  bram: { seed: 2, source: "plate", hz: 82, scale: [0, 0, 2, -2, 0, 3], every: 4, gap: 0.128, fill: 0.6, lilt: [1, 1, 1.3], bend: 0.88, tract: 0.88, colour: [1, 0.86, 1], wide: 1.3, tilt: 1700, rasp: 0.35, plates: [[418, 0.12, 1.1], [1130, 0.1, 1.3], [2210, 0.08, 1]], hold: 0.5, hiss: 0.3, loud: 0.056 },
  // Toma: exact and even, a relay: the same length every time, two notes, a click before each
  toma: { seed: 3, source: "relay", hz: 196, scale: [0, 0, 0, 5], every: 3, gap: 0.112, fill: 0.55, lilt: [1], bend: 1, tract: 1, colour: [1.1, 0.95, 0.9], wide: 0.8, tilt: 2600, slide: 0.002, glide: 0.006, hold: 0.94, click: [2350, 0.5], hiss: 0, loud: 0.052 },
  // Vida: high, quick, chirps; every syllable flies up
  nixie: { seed: 4, source: "chirp", hz: 622, scale: [0, 4, 7, 12, 9, 14, 5], every: 3, gap: 0.076, fill: 0.72, lilt: [0.8, 0.8, 1.4], bend: 1.42, tract: 1.5, wide: 1.6, mouth: 0.45, tilt: 6500, slide: 0.004, hold: 0.55, hiss: 0.4, loud: 0.046 },
  // Spasa: warm, slides from note to note, and there's a little rust in the joints
  mendel: { seed: 5, source: "reed", hz: 139, scale: [0, 3, 5, 7, 3, 2, -2], every: 4, gap: 0.158, fill: 1, lilt: [1.25, 0.75], bend: 0.9, tract: 1.08, wide: 1.2, tilt: 1500, slide: 0.055, glide: 0.04, link: 0.8, rasp: 0.25, crackle: 0.75, shake: [3.1, 0.008], hiss: 0.3, loud: 0.056 },
};

// How a sentence goes, in half tones from one syllable to the next; and how long each syllable is against the others.
const TUNES = [[0, 2, -1, 1], [0, -1, 1, -2], [2, 0, 1, -1, -2], [0, 3, 0, 2, -2], [-1, 1, -1, 1], [0, 0, 0, 2], [3, 1, 0, -1], [-2, 0, 1, 3], [0, 4, 1, -1, 2], [1, -2, 2, -1, 0]];
const LILTS = [[1], [1.25, 0.75], [0.8, 0.8, 1.4], [1.4, 0.9, 0.7], [1, 1, 1, 1.5], [0.75, 1.25], [1.2, 0.8, 1, 0.8], [1.5, 0.75, 0.75]];

// Everybody has one thing you would know them by in the dark. u: how much of it, 0–1.
const TRAITS = {
  clear: (v, u) => Object.assign(v, { open: 0.5, tilt: 3600 + u * 1400 }),
  breathy: (v, u) => Object.assign(v, { breath: 0.4 + u * 0.3, open: 0.8, tilt: 1700 }),
  raspy: (v, u) => Object.assign(v, { rasp: 0.6 + u * 0.4, open: 0.52, tilt: 2700 }),
  nasal: (v, u) => Object.assign(v, { nasal: 0.7 + u * 0.3, open: 0.48, tilt: 3400, colour: [v.colour[0] * 0.92, v.colour[1] * 1.05, v.colour[2]] }),
  warm: (v, u) => Object.assign(v, { tilt: 1250 - u * 350, open: 0.68, wide: 1.25, link: 0.7 }),
  thin: (v, u) => Object.assign(v, { open: 0.41, tilt: 5200, wide: 0.8, colour: [v.colour[0] * 0.88, v.colour[1] * (1.06 + u * 0.06), v.colour[2] * 1.04] }),
  creaky: (v, u) => Object.assign(v, { fry: 0.45 + u * 0.35, hz: v.hz * 0.95, rasp: 0.35, open: 0.45 }),
  singing: (v, u) => Object.assign(v, { lively: 1.7 + u * 0.7, slide: 0.03, link: 0.75, shake: [5.6, 0.008 + u * 0.008] }),
  clipped: (v, u) => Object.assign(v, { fill: 0.62, hold: 0.5, crisp: 1.35, gap: v.gap * (0.9 - u * 0.08), lively: v.lively * 0.7 }),
  drawling: (v, u) => Object.assign(v, { gap: v.gap * (1.18 + u * 0.15), fill: 1, slide: 0.06, glide: 0.04, link: 0.85 }),
  murmuring: (v, u) => Object.assign(v, { lively: v.lively * 0.4, tilt: 1000 + u * 300, wide: 1.6, crisp: 0.5, hiss: 0.4, link: 0.8 }),
};

// What someone is like is heard too.
const MANNER = {
  cheerful: (v) => Object.assign(v, { lively: v.lively * 1.35, gap: v.gap * 0.94, hz: v.hz * 1.04, open: v.open - 0.04 }),
  grumpy: (v) => Object.assign(v, { lively: v.lively * 0.6, hz: v.hz * 0.93, rasp: v.rasp + 0.22, bend: v.bend * 0.93, tilt: v.tilt * 0.85 }),
  dreamy: (v) => Object.assign(v, { gap: v.gap * 1.2, breath: v.breath + 0.12, slide: 0.045, glide: 0.034, link: 0.75, tilt: v.tilt * 0.85 }),
  curious: (v) => Object.assign(v, { lively: v.lively * 1.25, bend: Math.max(v.bend, 1.02) * 1.05 }),
  practical: (v) => Object.assign(v, { gap: v.gap * 0.9, lively: v.lively * 0.8, fill: 0.82, crisp: 1.2 }),
  shy: (v) => Object.assign(v, { breath: v.breath + 0.2, open: v.open + 0.06, lively: v.lively * 0.7, tilt: v.tilt * 0.75, loud: v.loud * 0.85 }),
};
// Where someone lives is heard as well. orbit: through the helmet; rift: back to front; cave: the echo is the room's.
const LOCAL_VOICE = {
  sand: (v) => Object.assign(v, { slide: 0.03, lively: v.lively * 1.12 }), // sentences like a song
  snow: (v) => Object.assign(v, { tilt: v.tilt * 0.8, breath: v.breath + 0.06 }), // through a scarf
  neon: (v, dice) => dice < 0.2 && Object.assign(v, { twin: 0.014, wide: 1.3, plates: [[1650, 0.03, 0.22]] }), // one in five has something built in
  rust: (v) => Object.assign(v, { rasp: v.rasp + 0.12 }), // the smoke
  harbor: (v) => Object.assign(v, { open: v.open - 0.05, breath: v.breath * 0.7, lively: v.lively * 1.1 }), // used to calling over the water
  orbit: (v) => Object.assign(v, { place: "helmet" }),
  cave: (v) => Object.assign(v, { place: "echo", gap: v.gap * 1.06 }),
  rift: (v) => Object.assign(v, { place: "beyond", gap: v.gap * 1.15, lively: v.lively * 1.5 }),
};
const JOB_AGE = { pensioner: 72, student: 21, "lighthouse keeper": 63 };

const ageOf = (age, job, dice) => {
  if (Number.isFinite(age)) return Math.max(4, Math.min(95, age));
  const named = { child: 8, young: 20, grown: 25 + dice * 30, adult: 25 + dice * 30, old: 72 }[age];
  return named ?? JOB_AGE[job] ?? 19 + dice * 52;
};

/**
 * A townsperson's voice: always the same for the same person, and never the neighbour's. person: { seed, woman, age (years, or
 * "child", "young", "grown", "old"), biome, job, nature }, all but the seed optional; or just a number.
 */
export function folkVoice(person) {
  const { seed = 1, woman = null, age = null, biome = null, job = null, nature = null } = typeof person === "object" && person ? person : { seed: person };
  const random = createRandom((Math.imul((Number(seed) || 0) + 7, 0x9e3779b1) ^ 0x2545f491) >>> 0);
  const roll = Array.from({ length: 20 }, () => random());
  const years = ageOf(age, job, roll[0]);
  const she = woman ?? roll[1] < 0.5;
  const span = (i, from, to) => from + roll[i] * (to - from);
  const child = years < 13;
  const old = Math.max(0, Math.min(1, (years - 58) / 18));
  // Pitch and the size of the head go together, but not strictly: a big man with a light voice, a small woman with a deep one.
  const size = child ? span(2, 1.34, 1.5) : she ? span(2, 1.12, 1.28) : span(2, 0.86, 1.05);
  const middle = child ? 262 * 2 ** span(3, 0, 0.5) : she ? 174 * 2 ** span(3, 0, 0.68) : 80 * 2 ** span(3, 0, 0.92);
  const voice = {
    seed: Number(seed) || 0, source: "throat",
    hz: middle * (years < 25 ? 1.05 : 1) * (1 + old * (she ? -0.1 : 0.12)), tract: size,
    colour: [span(4, 0.86, 1.14), span(5, 0.86, 1.12), span(6, 0.93, 1.08)],
    open: span(7, 0.5, 0.66), breath: 0.02 + roll[8] * 0.1, rasp: roll[9] * 0.2, fry: 0, nasal: 0, tilt: 1900 * 2 ** span(10, 0, 0.9),
    lively: span(11, 0.55, 1.5), tune: TUNES[Math.floor(roll[12] * TUNES.length)], lilt: LILTS[Math.floor(roll[13] * LILTS.length)],
    every: 3, gap: child ? 0.112 : span(14, 0.104, 0.168), fill: span(15, 0.78, 1), bend: span(16, 0.92, 1.06), accent: span(17, 0.5, 3),
    slide: 0.014, glide: 0.022, link: 0.5, crisp: 1, hiss: 0.8, shake: [5.4, 0], loud: 0.044,
  };
  const names = Object.keys(TRAITS);
  voice.trait = names[Math.floor(roll[18] * names.length)];
  TRAITS[voice.trait](voice, roll[19]);
  if (old) Object.assign(voice, { gap: voice.gap * (1 + old * 0.15), breath: voice.breath + old * 0.06, rasp: voice.rasp + old * 0.2, shake: [5.2, Math.max(voice.shake[1], old * 0.016)] });
  if (child) voice.rasp *= 0.3;
  MANNER[nature]?.(voice);
  LOCAL_VOICE[biome]?.(voice, roll[0]);
  voice.open = Math.max(0.4, Math.min(0.85, voice.open));
  voice.rasp = Math.min(1, voice.rasp);
  return voice;
}

// ---------------------------------------------------------------- a sentence

const CYRILLIC = Object.fromEntries([..."абвгдђежзијклљмнњопрстћуфхцчџшщъыьэюя"].map((c, i) => [c, [..."abvgddezzijkllmnnoprstcufhccdssayieua"][i]]));
const plain = (letter) => {
  const base = letter.toLowerCase().normalize("NFD")[0];
  return CYRILLIC[base] ?? base;
};
const ONSET_OF = Object.fromEntries(Object.entries({ stop: "ptkq", tap: "bdg", nose: "mn", glide: "lrjvw", hiss: "szfhxc" }).flatMap(([how, letters]) => [...letters].map((c) => [c, how])));

// The syllable a few letters make: its vowel, and how it begins.
function syllable(letters) {
  const known = letters.map(plain);
  const vowel = known.find((c) => "aeiou".includes(c)) ?? (known.includes("y") ? "i" : /[a-z]/.test(known[0]) ? "y" : "aeiouy"[letters[0].codePointAt(0) % 6]);
  const before = known.includes(vowel) ? known.slice(0, known.indexOf(vowel)) : known;
  const letter = before.find((c) => c in ONSET_OF) ?? null;
  return { vowel, letter, onset: letter ? ONSET_OF[letter] : "none" };
}

/**
 * A sentence → [{ at, d, f, to, g, vowel, onset, letter, ends }] for speak(), never longer than `most` seconds: a long one gets
 * fewer syllables, so it's still heard to its end. The same sentence always sounds the same.
 */
export function voiceOf(who, sentence, { most = 1.7 } = {}) {
  const v = typeof who === "string" ? VOICES[who] : who;
  if (!v) return [];
  // the words, and the signs that end a phrase
  const phrases = [[]];
  let inWord = false;
  for (const c of String(sentence)) {
    if (/[.,:;!?…]/.test(c)) {
      if (phrases.at(-1).length) {
        phrases.at(-1).sign = c;
        phrases.push([]);
      } else if (phrases.length > 1 && "?!…".includes(c)) phrases.at(-2).sign = c;
      inWord = false;
    } else if (/[\p{L}\p{N}]/u.test(c)) {
      phrases.at(-1).push({ c, first: !inWord });
      inWord = true;
    } else inWord = false;
  }
  if (!phrases.at(-1).length) phrases.pop();
  const letters = phrases.reduce((sum, p) => sum + p.length, 0);
  if (!letters) return [];
  const usual = v.lilt.reduce((sum, l) => sum + l, 0) / v.lilt.length;
  const pause = Math.min(v.gap * 0.9, (most * 0.3) / phrases.length);
  const room = Math.max(1, Math.floor((most - pause * (phrases.length - 1) - 0.01) / (v.gap * usual)));
  const every = Math.max(v.every, letters / room);
  // hz is the middle of what's heard, whatever the melody: else a man with a high one would speak like a woman
  const centre = v.scale ? 0 : v.tune.reduce((sum, half) => sum + half, 0) / v.tune.length + v.accent * 0.25;

  const out = [];
  let at = 0;
  let count = 0;
  let previous = -1;
  for (const phrase of phrases) {
    const many = Math.max(1, Math.round(phrase.length / every));
    for (let k = 0; k < many; k += 1) {
      const part = phrase.slice(Math.floor((k * phrase.length) / many), Math.max(1, Math.floor(((k + 1) * phrase.length) / many)));
      if (!part.length) continue;
      const long = v.lilt[count % v.lilt.length];
      const ends = k === many - 1;
      const d = Math.max(0.03, Math.min(v.gap * long * v.fill * (ends && !v.scale ? 1.15 : 1), v.gap * long * 1.1));
      if (at + d > most) return finish(out);
      const code = part.reduce((sum, { c }) => sum + c.codePointAt(0), 0);
      const strong = part.some((l) => l.first);
      let half;
      if (v.scale) {
        let step = (code * 7 + count * 3) % v.scale.length;
        if (step === previous && v.scale.length > 4) step = (step + 1) % v.scale.length;
        previous = step;
        half = v.scale[step];
      } else {
        const fall = many > 1 ? 1.6 * (0.5 - k / (many - 1)) : 0; // a sentence sinks as the breath runs out
        half = (v.tune[count % v.tune.length] - centre + ((code % 5) - 2) * 0.4 + fall + (strong ? v.accent * 0.6 : 0)) * v.lively;
      }
      const f = v.hz * 2 ** (half / 12);
      let to = f * v.bend;
      if (ends && phrase.sign === "?") to = f * Math.max(1.36, v.bend * 1.25); // a question goes up
      else if (ends && phrase.sign === "!") to = f * 0.9;
      else if (ends && !v.scale) to = f * (phrase.sign === "," ? 1.06 : 0.84);
      out.push({ at: Math.round(at * 1000) / 1000, d, f, to: Math.min(1900, to), g: strong ? 1 : 0.8, ...syllable(part.map((l) => l.c)), ends });
      at += v.gap * long;
      count += 1;
    }
    at += pause;
  }
  return finish(out);
}
const finish = (out) => {
  if (out.length) out.at(-1).ends = true;
  return out;
};

// ---------------------------------------------------------------- computed effects, and people far away

const RADIO = ["Tower, this is seven, over.", "Copy that. Clear to go.", "Say again?", "All good up here.", "Coming round, twenty minutes."];
/** Effect `name`, when it isn't a list of parts: its samples, variation number `variant`. */
export function computed(name, variant = 0) {
  const effect = EFFECTS[name];
  if (effect.call) return makeCall(effect.call, variant, effect);
  if (effect.pass) return makePass(...effect.pass, variant);
  if (effect.hourly) return render(HOURLY[effect.hourly], 40009 + Object.keys(HOURLY).indexOf(effect.hourly) * 613 + variant * 31);
  if (effect.back) return computed(effect.back, variant).reverse();
  const voice = { ...folkVoice({ seed: 71 + variant * 13, biome: "orbit", nature: "practical" }), loud: 0.034 };
  return speak(voice, voiceOf(voice, RADIO[variant % RADIO.length]));
}

// People talking, too far away to hear what: a few seconds of many voices that go around. Made one line at a time.
export const MURMUR = { seconds: 9, lines: 16 };
const TALK = ["And then he said it was never the bread at all.", "Three for the price of two, only today.", "No, no, the other one, by the door.", "Did you see that? I did.", "She'll be back on Monday, or so they say.", "Good, good. And the children?", "Well, what can you do."];
/** Line i of a place's murmur → { at (seconds), samples }. */
export function murmurLine(biome, i) {
  const voice = { ...folkVoice({ seed: 401 + i * 97, woman: i % 2 === 0, biome: biome === "orbit" ? null : biome }), loud: 0.03 };
  return { at: ((i * MURMUR.seconds) / MURMUR.lines + (i % 3) * 0.21) % MURMUR.seconds, samples: speak(voice, voiceOf(voice, TALK[(i * 3) % TALK.length], { most: 2.2 })) };
}
/** Many people talking at once, far away, as a loop: only that they talk is heard, not what. */
export function makeMurmur(biome) {
  const all = new Float32Array(MURMUR.seconds * RATE);
  for (let i = 0; i < MURMUR.lines; i += 1) {
    const { at, samples } = murmurLine(biome, i);
    const from = Math.floor(at * RATE);
    for (let k = 0; k < samples.length; k += 1) all[(from + k) % all.length] += samples[k];
  }
  return all;
}

/** Everything that takes a while to compute, by name, so it can be asked for from elsewhere (sound-worker.js). */
const MAKERS = {
  effect: computed,
  murmur: makeMurmur,
  loop: (kind, biome, i) => makeLoop(engineFor(kind, biome), i >> 1, i % 2 === 0),
  // both ears, one after the other
  room(biome, rate) {
    const [left, right] = [0, 1].map((ear) => makeRoom(ROOMS[biome], ear, rate));
    const both = new Float32Array(left.length * 2);
    both.set(left);
    both.set(right, left.length);
    return both;
  },
};
export const makeSound = (what, args) => MAKERS[what](...args);

// ---------------------------------------------------------------- the air of each environment

// wind: noise that swells. hum: tones that never stop; sway: [how often, how much] they come and go. murmur: people talking,
// too far to hear what. now and then: [sound (parts, or an effect's name), from, to (seconds between), loudness].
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
  // under the mountain: water finds its way, somebody hammers far off, the shafts breathe, the crystals hum
  cave: {
    wind: [{ n: "bandpass", f: 210, q: 1.6, g: 0.115, sway: [0.045, 0.8] }, { n: "bandpass", f: 540, q: 4, g: 0.032, sway: [0.071, 0.9] }],
    hum: [{ w: "sine", f: 73.4, g: 0.03, sway: [0.031, 0.7] }, { w: "sine", f: 440.6, g: 0.006, sway: [0.053, 0.9] }, { w: "sine", f: 661.3, g: 0.004, sway: [0.037, 0.95] }],
    now: [["call-drip", 1.4, 6, 0.9], ["call-drip", 3, 11, 0.6], ["farhammer", 11, 30, 0.35], ["resin", 14, 38, 0.35], ["call-bat", 24, 60, 0.5]],
  },
  // the other side: a chord whose notes come and go, each in its own time, so it never says where it's going
  rift: {
    wind: [{ n: "bandpass", f: 330, q: 1.2, g: 0.07, sway: [0.029, 0.9] }, { n: "bandpass", f: 2100, q: 3, g: 0.012, sway: [0.047, 0.95] }],
    hum: [
      { w: "sine", f: 82.4, g: 0.05, sway: [0.017, 0.6] }, { w: "triangle", f: 164.9, g: 0.022, lp: 700, sway: [0.023, 0.95] }, { w: "triangle", f: 233.1, g: 0.017, lp: 800, sway: [0.019, 1] },
      { w: "sine", f: 246.4, g: 0.016, sway: [0.031, 1] }, { w: "sine", f: 369.6, g: 0.012, sway: [0.027, 1] }, { w: "sine", f: 415.9, g: 0.009, sway: [0.013, 1] }, { w: "sine", f: 622.8, g: 0.005, sway: [0.041, 1] },
    ],
    now: [["drifting", 8, 22, 0.4], ["call-crystals", 14, 34, 0.35], ["whisper", 16, 44, 0.3]],
  },
};

// What one hears where, on top of the place's own air: by the sea, among trees, at the station. Each place has its own.
const NEAR = {
  sea: {
    any: { wind: surf(1), now: [["call-gull", 9, 26, 0.6]] },
    harbor: { wind: surf(0.9, 0.12), now: [["call-gull", 6, 18, 0.7], ["halyard", 5, 16, 0.4], ["knock", 7, 20, 0.4]] },
    sand: { wind: surf(0.85, 0.066), now: [["call-gull", 22, 60, 0.45]] },
    rift: { wind: [{ n: "lowpass", f: 180, q: 0.8, g: 0.3, sway: [0.035, 0.9] }], hum: [{ w: "sine", f: 55, g: 0.05, sway: [0.021, 0.8] }], now: [["drifting", 9, 25, 0.4]] },
  },
  water: { // a river, a pond, a lake
    any: { wind: [{ n: "bandpass", f: 900, q: 0.8, g: 0.06, sway: [0.7, 0.4] }, { n: "bandpass", f: 2300, q: 1, g: 0.025, sway: [1.1, 0.5] }], now: [["call-drip", 0.6, 2.4, 0.35]] },
    snow: { wind: [{ n: "bandpass", f: 1400, q: 1, g: 0.02, sway: [0.5, 0.5] }], now: [["bough", 9, 26, 0.3]] }, // under the ice
    cave: { wind: [{ n: "bandpass", f: 640, q: 1, g: 0.06, sway: [0.4, 0.5] }], now: [["call-drip", 0.7, 2.6, 1], ["call-plop", 18, 50, 0.4]] },
    rust: { wind: [{ n: "bandpass", f: 500, q: 1, g: 0.06, sway: [0.6, 0.5] }], now: [["call-drip", 0.8, 3, 0.4], ["valve", 12, 30, 0.2]] },
  },
  wood: {
    any: { wind: leaves(2600, 0.055), now: [["call-songbird", 2.5, 8, 0.9], ["call-songbird", 5, 14, 0.6], ["call-woodpecker", 20, 55, 0.6]] },
    snow: { wind: leaves(880, 0.13, 0.9), now: [["call-crow", 18, 48, 0.5], ["snowfall", 10, 30, 0.4], ["bough", 12, 34, 0.35]] },
    sand: { wind: leaves(3400, 0.05), now: [["call-cricket", 3, 10, 0.6], ["call-songbird", 12, 32, 0.6]] },
    neon: { wind: leaves(3000, 0.02), now: [["call-cricket", 2.5, 8, 0.6], ["spore", 7, 20, 0.4]] },
    rust: { wind: leaves(1300, 0.05), now: [["call-crow", 12, 34, 0.6], ["bough", 9, 26, 0.45]] },
    orbit: { wind: [{ n: "bandpass", f: 900, q: 1.4, g: 0.05, sway: [0.09, 0.4] }], hum: [{ w: "sine", f: 100, g: 0.02 }], now: [["call-drip", 1.5, 5, 0.5], ["beeps", 16, 40, 0.2]] },
    cave: { wind: [], now: [["spore", 2.2, 8, 0.5], ["call-drip", 3, 9, 0.7], ["spore", 6, 17, 0.35]] },
    rift: { wind: leaves(4200, 0.016, 2), now: [["call-crystals", 6, 17, 0.4], ["spore", 5, 15, 0.4]] },
  },
  farm: {
    any: { wind: [], now: [["call-cricket", 2, 7, 0.7], ["bees", 7, 21, 0.4], ["camel-bell", 6, 19, 0.35]] },
    sand: { wind: [], now: [["call-cricket", 2, 7, 0.7], ["camel-bell", 7, 20, 0.4]] },
    neon: { wind: [], hum: [{ w: "sine", f: 120, g: 0.02 }], now: [["call-drip", 1.5, 5, 0.4]] },
    orbit: { wind: [], hum: [{ w: "sine", f: 120, g: 0.02 }], now: [["call-drip", 1.5, 5, 0.5], ["beeps", 14, 34, 0.2]] },
    cave: { wind: [], now: [["call-drip", 2, 6, 0.7], ["spore", 5, 15, 0.4]] },
    rift: { wind: [], now: [["spore", 4, 12, 0.4]] },
  },
  high: { // up where nothing stops the wind
    any: { wind: [{ n: "bandpass", f: 480, q: 1.8, g: 0.24, sway: [0.083, 0.85] }, { n: "bandpass", f: 1050, q: 5, g: 0.05, sway: [0.121, 0.95] }], now: [["gust", 7, 20, 0.35]] },
    orbit: { wind: [], hum: [{ w: "sine", f: 41, g: 0.05, sway: [0.03, 0.5] }], now: [["radio", 16, 40, 0.3]] },
    cave: { wind: [{ n: "bandpass", f: 330, q: 5, g: 0.1, sway: [0.05, 0.9] }], now: [["call-bat", 9, 26, 0.7]] },
    rift: { wind: [{ n: "bandpass", f: 700, q: 6, g: 0.05, sway: [0.043, 0.95] }], now: [["drifting", 7, 19, 0.45]] },
  },
  graves: {
    any: { wind: [{ n: "bandpass", f: 420, q: 3, g: 0.13, sway: [0.057, 0.9] }], now: [["call-crow", 14, 40, 0.5], ["farbell", 28, 70, 0.4], ["bough", 14, 38, 0.3]] },
    snow: { wind: [{ n: "bandpass", f: 560, q: 3, g: 0.13, sway: [0.049, 0.9] }], now: [["farbell", 22, 60, 0.45], ["call-owl", 24, 60, 0.4]] },
    sand: { wind: [{ n: "bandpass", f: 300, q: 4, g: 0.16, sway: [0.043, 0.95] }], now: [["gust", 12, 30, 0.35], ["farbell", 40, 90, 0.2]] },
    neon: { wind: [{ n: "bandpass", f: 380, q: 3, g: 0.09, sway: [0.06, 0.9] }], hum: [{ w: "sine", f: 220, g: 0.008, sway: [0.05, 0.9] }], now: [["resin", 10, 28, 0.4]] },
    orbit: { wind: [], hum: [{ w: "sine", f: 55, g: 0.05, sway: [0.03, 0.7] }], now: [["beeps", 14, 36, 0.2], ["radio", 24, 60, 0.2]] },
    cave: { wind: [], hum: [{ w: "sine", f: 98, g: 0.03, sway: [0.03, 0.9] }, { w: "sine", f: 146.8, g: 0.022, sway: [0.041, 0.9] }], now: [["farbell", 26, 64, 0.3], ["call-drip", 4, 12, 0.6]] },
    rift: { wind: [], hum: [{ w: "sine", f: 116.5, g: 0.03, sway: [0.027, 0.95] }], now: [["whisper", 7, 19, 0.45], ["farbell", 24, 60, 0.3]] },
  },
  station: {
    any: { wind: [{ n: "bandpass", f: 300, q: 0.8, g: 0.08, sway: [0.1, 0.4] }], murmur: 0.3, now: [["chime", 20, 48, 0.4], ["valve", 6, 18, 0.35], ["track", 5, 15, 0.3]] },
    neon: { wind: [], hum: [{ w: "sine", f: 100, g: 0.03 }, { w: "sine", f: 200, g: 0.012 }], murmur: 0.45, now: [["chime-neon", 13, 34, 0.4], ["vent", 10, 26, 0.2]] },
  },
  launch: {
    any: { wind: [{ n: "highpass", f: 2600, q: 0.4, g: 0.018, sway: [0.09, 0.6] }], hum: [{ w: "sine", f: 50, g: 0.05 }, { w: "sine", f: 100, g: 0.02 }], now: [["vent", 6, 17, 0.35], ["beeps", 8, 22, 0.3], ["radio", 12, 32, 0.4]] },
  },
  crystal: { // the crystal hall
    any: { wind: [], hum: [{ w: "sine", f: 293.7, g: 0.018, sway: [0.043, 0.95] }, { w: "sine", f: 440.6, g: 0.016, sway: [0.031, 0.95] }, { w: "sine", f: 659.3, g: 0.01, sway: [0.057, 0.95] }, { w: "sine", f: 987.8, g: 0.005, sway: [0.071, 1] }], now: [["resin", 5, 14, 0.6], ["call-crystals", 12, 32, 0.35]] },
  },
  city: { // among many houses and many people
    any: { wind: [], murmur: 0.5, now: [["hatch", 18, 48, 0.12], ["call-dog", 22, 60, 0.25]] },
    meadow: { wind: [], murmur: 0.5, now: [["farbell", 40, 90, 0.35], ["call-dog", 20, 52, 0.3], ["creak", 16, 44, 0.2]] },
    sand: { wind: [], murmur: 0.65, now: [["camel-bell", 6, 18, 0.35], ["farhammer", 9, 26, 0.3]] },
    snow: { wind: [], murmur: 0.35, now: [["call-dog", 18, 46, 0.3], ["creak", 14, 40, 0.2]] },
    neon: {
      wind: [{ n: "bandpass", f: 420, q: 0.7, g: 0.16, sway: [0.19, 0.6] }, { n: "bandpass", f: 1100, q: 0.8, g: 0.04, sway: [0.27, 0.7] }], hum: [{ w: "sawtooth", f: 110, lp: 260, g: 0.025, sway: [0.09, 0.5] }], murmur: 0.8,
      now: [["chime-neon", 7, 20, 0.35], ["siren", 26, 70, 0.22], ["thumping", 9, 24, 0.3], ["pass-neon-flyer", 5, 14, 0.5], ["horn-electric", 12, 34, 0.2]],
    },
    rust: { wind: [], murmur: 0.45, now: [["farhammer", 4, 12, 0.4], ["valve", 7, 20, 0.35]] },
    harbor: { wind: [], murmur: 0.5, now: [["horn-ship", 40, 95, 0.35], ["chain", 7, 21, 0.4], ["call-gull", 12, 34, 0.5]] },
    orbit: { wind: [], hum: [{ w: "sine", f: 120, g: 0.02 }], murmur: 0.3, now: [["beeps", 9, 24, 0.2], ["vent", 14, 38, 0.2], ["radio", 14, 40, 0.25]] },
    cave: { wind: [], murmur: 0.45, now: [["farhammer", 5, 15, 0.45], ["creak", 14, 38, 0.2]] },
    rift: { wind: [], murmur: 0.45, now: [["drifting", 6, 18, 0.35]] },
  },
};
export const NEAR_KINDS = Object.keys(NEAR);

// On the way there's no place, only the way.
const WAY_AIR = { sea: ["sea"], climb: ["high"], rail: ["station", 0.3], cave: ["water"], mine: [], rocket: [], portal: [], road: [] };

/**
 * What the air is made of here: [{ key, recipe, g }]. near: the weights of airMix(). way: on a journey, the kind of way; then
 * only that is heard. time: world.time; without it, an ordinary day.
 */
export const air = (biome, near = {}, way = null, time = null) => atThisHour(airOf(biome, near, way), biome, way ? null : near ?? {}, time);
function airOf(biome, near, way) {
  if (way) {
    const [kind, g = 1] = WAY_AIR[way] ?? [];
    const own = { mine: "cave", cave: "cave", portal: "rift" }[way];
    return [...(own ? [{ key: own, recipe: AIR[own], g: 0.8 }] : []), ...(kind ? [{ key: `${kind}:${biome}`, recipe: NEAR[kind][biome] ?? NEAR[kind].any, g }] : [])];
  }
  if (!AIR[biome]) return [];
  const here = Object.entries(near ?? {}).filter(([kind, w]) => NEAR[kind] && w > 0.03);
  const most = here.reduce((sum, [, w]) => Math.max(sum, w), 0);
  return [{ key: biome, recipe: AIR[biome], g: 1 - 0.5 * Math.min(1, most) }, ...here.map(([kind, w]) => ({ key: `${kind}:${biome}`, recipe: NEAR[kind][biome] ?? NEAR[kind].any, g: Math.min(1, w) }))];
}

// Which part of the air a habitat or a spot belongs to, and how far it's heard (px). Water isn't here: the habitats of a
// town's river are as large as the town, so water is read from the ground itself.
const HEARD_AS = {
  wood: ["wood", 150], woods: ["wood", 150], orchard: ["wood", 120], pasture: ["farm", 150], field: ["farm", 150], farm: ["farm", 150], camp: ["farm", 130],
  peak: ["high", 200], pass: ["high", 200], float: ["high", 140], graves: ["graves", 150], graveyard: ["graves", 150], tombs: ["graves", 170], pyramids: ["graves", 170], ruins: ["graves", 130], bones: ["graves", 130],
  crystal: ["crystal", 190], crystals: ["crystal", 190], bigcrystal: ["crystal", 190], station: ["station", 200], tramstop: ["station", 110], spaceport: ["launch", 220], landing: ["launch", 200], waterfall: ["water", 230],
  square: ["city", 150], market: ["city", 170], fair: ["city", 170], arcade: ["city", 130], stadium: ["city", 190],
};
const HEARD_THINGS = { rail: ["station", 200], rocket: ["launch", 280] };
const STOREYS = { mega: 5, tower: 3, block: 2.4, hall: 1.4, shop: 1.4 };
const CITY = { reach: 300, from: 1.5, full: 12 }; // that many houses this near are a city
const COASTS = ["meadow", "sand", "harbor"];
const WET = { sea: { reach: 300, full: 0.26 }, water: { reach: 150, full: 0.1 } }; // full: the share of the ground around that has to be water

// The water around a spot, read from every other tile. Beyond, the void takes the sea's place; the moon's craters are dry.
function waterNear(world, x, y) {
  const { surface, sea, tilesW: w, tilesH: h, biome } = world ?? {};
  if (!surface || !w || biome === "orbit") return {};
  const seen = { sea: { n: 0, far: Infinity }, water: { n: 0, far: Infinity } };
  const looked = { sea: 0, water: 0 };
  const cx = Math.floor(x / TILE);
  const cy = Math.floor(y / TILE);
  const r = 2 * Math.ceil(WET.sea.reach / TILE / 2);
  for (let ty = cy - r; ty <= cy + r; ty += 2) {
    for (let tx = cx - r; tx <= cx + r; tx += 2) {
      const far = Math.hypot(tx - cx, ty - cy) * TILE;
      if (far > WET.sea.reach) continue;
      looked.sea += 1;
      looked.water += far <= WET.water.reach;
      if (tx < 0 || ty < 0 || tx >= w || ty >= h || surface[ty * w + tx] !== SURFACE.WATER) continue;
      const kind = biome === "rift" || (COASTS.includes(biome) && sea?.[ty * w + tx] === 1) ? "sea" : "water";
      if (far > WET[kind].reach) continue;
      seen[kind].n += 1;
      seen[kind].far = Math.min(seen[kind].far, far);
    }
  }
  const out = {};
  for (const [kind, { n, far }] of Object.entries(seen)) if (n) out[kind] = (1 - far / WET[kind].reach) ** 1.3 * Math.min(1, 0.3 + (0.7 * n) / looked[kind] / WET[kind].full);
  return out;
}

/**
 * What's near (x, y): { sea, water, wood, farm, high, graves, crystal, station, launch, city }, each 0–1, only what's there.
 * Read from the world's ground, habitats, spots, exits and buildings; anything missing is simply not heard.
 */
export function airMix(world, x, y) {
  const mix = waterNear(world, x, y);
  const add = ([kind, reach], box) => {
    const far = Math.hypot(Math.max(box.x - x, 0, x - (box.x + (box.w ?? 0))), Math.max(box.y - y, 0, y - (box.y + (box.h ?? 0))));
    if (far < reach) mix[kind] = Math.max(mix[kind] ?? 0, (1 - far / reach) ** 1.3);
  };
  for (const box of [...(world?.habitats ?? []), ...(world?.spots ?? [])]) if (HEARD_AS[box.kind]) add(HEARD_AS[box.kind], box);
  for (const exit of world?.exits ?? []) if (HEARD_THINGS[exit.kind] && exit.at) add(HEARD_THINGS[exit.kind], exit.at);
  let houses = 0;
  for (const b of world?.buildings ?? []) {
    const far = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
    if (far < CITY.reach) houses += (STOREYS[b.kind] ?? 1) * (1 - far / CITY.reach);
  }
  if (houses > CITY.from) mix.city = Math.max(mix.city ?? 0, Math.min(1, (houses - CITY.from) / (CITY.full - CITY.from)));
  for (const kind of Object.keys(mix)) mix[kind] = Math.round(mix[kind] * 100) / 100;
  return mix;
}

// ---------------------------------------------------------------- echo

// How long a sound stays, how much of it, how dark it gets, and the first walls it meets (seconds). The moon has no air to carry one.
export const ROOMS = {
  cave: { seconds: 1.7, wet: 0.42, dark: 1500, walls: [0.041, 0.067, 0.113, 0.171] },
  rift: { seconds: 2.6, wet: 0.34, dark: 4200, walls: [], swell: 0.35 },
  neon: { seconds: 0.55, wet: 0.13, dark: 2600, walls: [0.028, 0.051] },
  snow: { seconds: 0.9, wet: 0.07, dark: 1300, walls: [0.31] }, // the mountain across the valley
};

// ---------------------------------------------------------------- the music

// Songs are files, named for when they play: meadow-calm-1.mp3, meadow-work-1.mp3, neon-city-1.mp3 (in the middle of the
// night city), journey-1.mp3 (a long crossing), title-1.mp3, finale-1.mp3.
const SONG = new RegExp(`^(title|finale|journey|neon-city|(?:${BIOME_NAMES.join("|")})-(?:calm|work))-(\\d{1,2})\\.(mp3|m4a|ogg|opus)$`);
export function songOf(file) {
  const found = SONG.exec(file);
  return found ? { file, moment: found[1], number: Number(found[2]) } : null;
}

// A place without a song of its own borrows one that feels like it.
const BORROWS = { cave: ["snow", "rust"], rift: ["orbit", "snow"] };

// What moment it is: the page says "<place>-<calm|work>"; in the middle of the night city that becomes the city's own, and it
// stays until one is well out of it. When it's dark the calm songs play, whoever still works; only the night city never sleeps.
export function momentHere(moment, near, before = null, dark = 0) {
  if (/^neon-(calm|work)$/.test(moment ?? "")) return (near?.city ?? 0) > (before === "neon-city" ? 0.4 : 0.65) ? "neon-city" : moment;
  return dark > 0.5 && moment ? moment.replace(/-work$/, "-calm") : moment;
}

// The songs that fit a moment: its own, else what's closest to it.
export function fittingSongs(files, moment) {
  const songs = (files ?? []).map(songOf).filter(Boolean);
  const [biome, mood] = String(moment).split("-");
  const wishes = [moment];
  if (mood === "city") wishes.push(`${biome}-work`, `${biome}-calm`);
  else if (mood) for (const place of [biome, ...(BORROWS[biome] ?? [])]) wishes.push(`${place}-${mood}`, `${place}-${mood === "work" ? "calm" : "work"}`);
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
// heard every four minutes stops being the background. At night the pauses are twice as long.
export function restBefore(files, moment, random = Math.random, dark = 0) {
  const [from, to] = fittingSongs(files, moment).length > 1 ? [10, 26] : [45, 100];
  return (from + random() * (to - from)) * (1 + Math.max(0, Math.min(1, dark)));
}
