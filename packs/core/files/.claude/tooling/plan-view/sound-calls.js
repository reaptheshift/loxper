// Loxper world: what the animals sound like, and other sounds that need more than a few beeps: wings, water, hooves that
// run off. Most are a throat (sound-voice.js), the rest things struck and rubbed (sound-synth.js). Every one comes in a few
// variations. Which animal makes which sound when: animalSound() in sound-recipes.js. Pure: numbers in, numbers out.

import { ENGINES, RATE, between, dice, engineFor, fadeEnds, grains, makeFall, makeLoop, ring, rub } from "./sound-synth.js";
import { asLoudAs, helmet, throat } from "./sound-voice.js";

const TAU = Math.PI * 2;

// Where a line of points [[when, value…], …] is at u (0–1).
function along(points, u, i = 1) {
  let k = 0;
  while (k < points.length - 1 && u > points[k + 1][0]) k += 1;
  const [from, to] = [points[k], points[Math.min(k + 1, points.length - 1)]];
  const w = to[0] > from[0] ? Math.max(0, Math.min(1, (u - from[0]) / (to[0] - from[0]))) : 0;
  return from[i] + (to[i] - from[i]) * w * w * (3 - 2 * w);
}

// One cry. d: seconds; hz: [[when, Hz]…]; mouth: [[when, f1, f2, f3?]…]; loud: [[when, 0–1]…]; shiver: [times a second, how much
// the pitch, how much the loudness]; air: breath in it. The rest is the throat's body.
export function cry(out, r, { at = 0, d, hz, mouth, loud = [[0, 0], [0.08, 1], [0.7, 0.85], [1, 0]], shiver = [6, 0, 0], air = 0, hiss = 0, hissHz = 4000, nose = 0, g = 1, ...body }) {
  const from = Math.floor(at * RATE);
  const n = Math.min(out.length - from, Math.ceil((d + 0.03) * RATE));
  if (n <= 0) return;
  const start = r() * TAU;
  const voice = throat(n, body, r, (t, f) => {
    const u = Math.min(1, t / d);
    const shake = Math.sin(TAU * shiver[0] * t + start);
    f.hz = along(hz, u) * (1 + shiver[1] * shake);
    const now = t > d ? 0 : along(loud, u) * (1 - shiver[2] * (0.5 + 0.5 * shake));
    f.voice = body.silent ? 0 : now;
    f.air = now * air;
    f.hiss = now * hiss;
    f.hissHz = hissHz;
    f.f1 = Math.max(along(mouth, u, 1), f.hz * 0.95);
    f.f2 = along(mouth, u, 2);
    f.f3 = mouth[0].length > 3 ? along(mouth, u, 3) : Math.max(2600, f.f2 * 1.45);
    f.f4 = Math.max(3700, f.f3 * 1.25);
    f.nose = nose;
  });
  let peak = 1e-6;
  for (let i = 0; i < n; i += 1) peak = Math.max(peak, Math.abs(voice[i]));
  for (let i = 0; i < n; i += 1) out[from + i] += (voice[i] / peak) * g;
}

// The same cry a few times, each a little different. make(i) → { at, … }
const again = (out, r, times, make) => {
  for (let i = 0; i < times; i += 1) cry(out, r, make(i));
};
export const some = (r, low, high) => Math.floor(between(r, low, high + 0.999));

// Wings: each beat is a soft push of air.
function wings(out, r, { at = 0, d, rate, g = 1, low = 260, high = 1500, slower = 0.75 }) {
  let t = at;
  let gap = 1 / rate;
  while (t < at + d) {
    const u = (t - at) / d;
    rub(out, r, { at: t, d: gap * 0.85, a: gap * 0.25, g: g * between(r, 0.6, 1) * (1 - u * 0.85), low, high: high * between(r, 0.8, 1.25) });
    gap = (1 / rate) * (1 + u * (1 - slower)) * between(r, 0.92, 1.08);
    t += gap;
  }
}
// A bubble that closes: the small, round part of every splash and drip.
const bubble = (out, r, at, f, g) => ring(out, { at, f, to: f * between(r, 1.5, 2.1), d: between(r, 0.03, 0.09), g, a: 0.002 });
function splash(out, r, { at = 0, big = 1, g = 1 }) {
  rub(out, r, { at, d: 0.16 + 0.24 * big, a: 0.004 + 0.012 * big, g: 1.5 * g, low: 350, high: 2600 - 600 * big });
  rub(out, r, { at: at + 0.05, d: 0.25 + 0.35 * big, a: 0.05, g: 0.7 * g, low: 1500, high: 5200 });
  ring(out, { at, f: 170, to: 80, d: 0.09 + 0.08 * big, g: 0.5 * g * big, a: 0.004 });
  for (let i = 0; i < 5 + 9 * big; i += 1) bubble(out, r, at + 0.06 + r() ** 1.5 * (0.25 + 0.4 * big), between(r, 380, 1500), g * 0.16 * r());
}
export const thud = (out, r, at, g, f = 95) => {
  ring(out, { at, f, to: f * 0.6, d: 0.07, g: 0.6 * g, a: 0.003 });
  rub(out, r, { at, d: 0.06, a: 0.004, g: 0.7 * g, low: 250, high: 1300 });
};
// Glass, crystal, ice: a few notes that don't quite belong together.
export const glass = (out, at, f, d, g, a = 0.004) => {
  for (const [ratio, loud, long] of [[1, 1, 1], [2.76, 0.34, 0.6], [5.4, 0.13, 0.3]]) ring(out, { at, f: f * ratio, d: d * long, g: g * loud, a });
};
// A long, pure note that swells and goes.
export function swell(out, { at = 0, d, hz, g, shiver = [5, 0] }) {
  const from = Math.floor(at * RATE);
  const n = Math.min(out.length - from, Math.floor(d * RATE));
  let phase = 0;
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    phase += (TAU * along(hz, u) * (1 + shiver[1] * Math.sin((TAU * shiver[0] * i) / RATE))) / RATE;
    out[from + i] += Math.sin(phase) * g * Math.sin(Math.PI * u) ** 1.5;
  }
}

// Heard from far away, or through a wall: the high part is gone.
export function dull(out, hz) {
  const k = 1 - Math.exp((-TAU * hz) / RATE);
  let [one, two] = [0, 0];
  for (let i = 0; i < out.length; i += 1) {
    one += k * (out[i] - one);
    two += k * (one - two);
    out[i] = two;
  }
}

const cluck = (out, r, at, k, high = 1) => cry(out, r, { at, d: 0.065 * k, hz: [[0, 400 * high], [0.3, 470 * high], [1, 300 * high]], mouth: [[0, 650, 1500], [1, 820, 1700]], open: 0.45, tilt: 4200, rasp: 0.35 });
const hoot = (out, r, at, d, f, g = 1) => cry(out, r, { at, d, hz: [[0, f * 0.94], [0.25, f], [0.8, f * 0.99], [1, f * 0.9]], mouth: [[0, f, 850], [1, f, 850]], loud: [[0, 0], [0.25, 1], [0.7, 0.9], [1, 0]], source: "soft", tilt: 900, breath: 0.05, g });

// make(out, r, happy): happy is how it sounds when it's petted. d: seconds of room; loud: against the others; n: variations.
export const CALLS = {
  // the farm and the town
  sheep: { d: 1, loud: 0.05, make(out, r, happy) {
    const f = between(r, 195, 260) * (happy ? 1.15 : 1);
    cry(out, r, { d: between(r, 0.65, 0.9) * (happy ? 0.6 : 1), hz: [[0, f * 0.86], [0.12, f], [0.6, f * 0.97], [1, f * 0.75]], mouth: [[0, 330, 1300], [0.14, 640, 1760], [0.7, 600, 1700], [1, 480, 1500]], shiver: [between(r, 6.6, 8.2), 0.045, 0.5], rasp: 0.3, open: 0.5, tilt: 2800, nose: 0.45 });
  } },
  goat: { d: 0.9, loud: 0.048, make(out, r, happy) {
    const f = between(r, 290, 370) * (happy ? 1.12 : 1);
    cry(out, r, { d: between(r, 0.5, 0.75) * (happy ? 0.6 : 1), hz: [[0, f * 0.9], [0.15, f], [1, f * 0.8]], mouth: [[0, 420, 1500], [0.15, 740, 1850], [1, 600, 1600]], shiver: [between(r, 9, 11.5), 0.06, 0.65], rasp: 0.35, open: 0.45, tilt: 3400, nose: 0.3 });
  } },
  cow: { d: 1.6, loud: 0.055, make(out, r, happy) {
    const f = between(r, 112, 142);
    cry(out, r, { d: happy ? 0.7 : between(r, 1.1, 1.45), hz: [[0, f * 0.72], [0.3, f * 0.95], [0.7, f], [1, f * 0.66]], mouth: happy ? [[0, 270, 800], [1, 270, 800]] : [[0, 270, 750], [0.25, 420, 880], [0.65, 620, 1060], [1, 400, 820]], loud: [[0, 0], [0.18, 0.7], [0.65, 1], [1, 0]], rasp: 0.3, open: 0.55, tilt: 1700, nose: 0.5, wide: 1.2 });
  } },
  horse: { d: 1.5, loud: 0.05, make(out, r, happy) {
    if (happy) return snort(out, r, 0);
    const f = between(r, 780, 950);
    cry(out, r, { d: between(r, 1, 1.25), hz: [[0, f * 0.5], [0.12, f], [0.4, f * 0.82], [0.8, f * 0.46], [1, f * 0.3]], mouth: [[0, 620, 1500], [0.2, 950, 1800], [1, 600, 1400]], shiver: [between(r, 8, 10), 0.05, 0.55], rasp: 0.35, breath: 0.2, open: 0.5, tilt: 4000 });
  } },
  dog: { d: 0.8, loud: 0.05, make(out, r, happy) {
    const f = between(r, 300, 520);
    const times = happy ? 1 : some(r, 1, 3);
    again(out, r, times, (i) => ({ at: i * between(r, 0.2, 0.24), ...yapOf(f * between(r, 0.94, 1.06), happy ? 0.8 : 1) }));
    if (happy) again(out, r, 4, (i) => ({ at: 0.18 + i * 0.13, d: 0.09, hz: [[0, 100], [1, 100]], mouth: [[0, 700, 1500], [1, 700, 1500]], silent: true, air: 1, g: 0.35 })); // it pants
  } },
  husky: { d: 1.4, loud: 0.046, make(out, r, happy) {
    const f = between(r, 380, 470);
    const k = happy ? 0.6 : 1;
    cry(out, r, { d: 0.95 * k, hz: [[0, f * 0.6], [0.15, f * 0.95], [0.4, f * 0.8], [0.65, f * 1.12], [1, f * 0.7]], mouth: [[0, 420, 900], [0.25, 800, 1300], [0.5, 480, 950], [0.75, 760, 1250], [1, 400, 850]], shiver: [6, 0.02, 0.15], rasp: 0.3, open: 0.55, tilt: 2600 });
  } },
  wolf: { d: 2, loud: 0.042, make(out, r, happy) {
    const f = between(r, 380, 470);
    if (happy) return cry(out, r, { d: 0.5, hz: [[0, 170], [0.5, 210], [1, 150]], mouth: [[0, 300, 800], [1, 340, 850]], rasp: 0.4, tilt: 1400, nose: 0.6 });
    cry(out, r, { d: between(r, 1.6, 1.9), hz: [[0, f * 0.55], [0.14, f * 0.95], [0.3, f * 1.05], [0.72, f], [1, f * 0.62]], mouth: [[0, 420, 800], [0.3, 520, 900], [1, 420, 780]], loud: [[0, 0], [0.18, 0.8], [0.6, 1], [1, 0]], shiver: [5, 0.008, 0.06], open: 0.7, tilt: 1700 });
  } },
  fox: { d: 0.8, loud: 0.042, make(out, r, happy) {
    const f = between(r, 640, 820);
    again(out, r, happy ? 2 : 3, (i) => ({ at: i * (happy ? 0.13 : 0.2), ...yapOf(f * (1 + i * 0.03), happy ? 0.55 : 0.85), rasp: happy ? 0.2 : 0.75 }));
  } },
  fennec: { d: 0.7, loud: 0.036, make(out, r, happy) {
    const f = between(r, 950, 1250);
    again(out, r, happy ? 5 : 3, (i) => ({ at: i * 0.12, d: 0.07, hz: [[0, f * 0.8], [0.4, f * 1.15], [1, f * 0.9]], mouth: [[0, 900, 2300], [1, 1000, 2400]], rasp: 0.2, tilt: 4200, g: 1 - i * 0.12 }));
  } },
  cat: { d: 0.9, loud: 0.042, make(out, r, happy) {
    if (happy) return purr(out, r, 0.85);
    const f = between(r, 480, 640);
    cry(out, r, { d: between(r, 0.42, 0.7), hz: [[0, f * 0.78], [0.3, f * 1.05], [0.7, f * 0.95], [1, f * 0.72]], mouth: [[0, 420, 2700], [0.3, 980, 2100], [0.75, 760, 1400], [1, 480, 1050]], loud: [[0, 0], [0.15, 0.8], [0.45, 1], [1, 0]], open: 0.5, tilt: 4200, nose: 0.3, rasp: 0.1 });
  } },
  hen: { d: 1, loud: 0.042, make(out, r, happy) {
    const times = some(r, 2, 4);
    for (let i = 0; i < times; i += 1) cluck(out, r, i * between(r, 0.13, 0.17), 1, between(r, 0.9, 1.1));
    if (!happy) cry(out, r, { at: times * 0.16, d: 0.26, hz: [[0, 420], [0.4, 760], [1, 520]], mouth: [[0, 700, 1500], [0.5, 950, 1900], [1, 700, 1500]], open: 0.45, tilt: 4200, rasp: 0.4 });
  } },
  rooster: { d: 1.4, loud: 0.048, make(out, r, happy) {
    if (happy) return CALLS.hen.make(out, r, true);
    const f = between(r, 0.9, 1.08);
    const body = { mouth: [[0, 850, 1750, 3100], [1, 950, 1850, 3200]], open: 0.42, tilt: 5000, rasp: 0.4, loud: [[0, 0], [0.12, 1], [0.8, 0.9], [1, 0]] };
    cry(out, r, { ...body, at: 0, d: 0.14, hz: [[0, 430 * f], [1, 560 * f]], g: 0.7 });
    cry(out, r, { ...body, at: 0.17, d: 0.12, hz: [[0, 600 * f], [1, 690 * f]], g: 0.8 });
    cry(out, r, { ...body, at: 0.32, d: 0.19, hz: [[0, 700 * f], [1, 880 * f]], g: 0.95 });
    cry(out, r, { ...body, at: 0.54, d: between(r, 0.55, 0.72), hz: [[0, 860 * f], [0.3, 920 * f], [0.7, 760 * f], [1, 520 * f]] });
  } },
  duck: { d: 1, loud: 0.042, make(out, r, happy) {
    const f = between(r, 135, 185);
    const times = happy ? 2 : some(r, 2, 4);
    again(out, r, times, (i) => ({ at: i * between(r, 0.19, 0.22), d: 0.14, hz: [[0, f * 1.1], [0.3, f * 1.15], [1, f * 0.85]], mouth: [[0, 620, 1350, 2500], [0.4, 820, 1600, 2700], [1, 650, 1400, 2500]], source: "reed", tilt: 4600, nose: 0.9, rasp: 0.5, g: 1 - i * 0.18 }));
  } },
  pigeon: { d: 1.3, loud: 0.04, make(out, r) {
    const f = between(r, 235, 300);
    const roll = { mouth: [[0, 340, 850], [1, 340, 850]], source: "soft", tilt: 1000, breath: 0.06 };
    cry(out, r, { ...roll, d: 0.2, hz: [[0, f * 0.9], [1, f]], g: 0.6 });
    cry(out, r, { ...roll, at: 0.24, d: 0.55, hz: [[0, f * 0.95], [0.4, f * 1.12], [1, f * 0.92]], shiver: [23, 0.03, 0.75] });
    cry(out, r, { ...roll, at: 0.86, d: 0.24, hz: [[0, f], [1, f * 0.86]], g: 0.6 });
  } },
  crow: { d: 1.1, loud: 0.042, make(out, r, happy) {
    const f = between(r, 270, 340);
    again(out, r, happy ? 1 : some(r, 2, 3), (i) => ({ at: i * between(r, 0.32, 0.38), d: happy ? 0.14 : between(r, 0.2, 0.26), hz: [[0, f * 0.9], [0.3, f * 1.1], [1, f * 0.82]], mouth: [[0, 800, 1500, 2900], [0.35, 1180, 1850, 3100], [1, 850, 1500, 2900]], rasp: 1, breath: 0.6, open: 0.42, tilt: 5000, g: 1 - i * 0.12 }));
  } },
  deer: { d: 0.7, loud: 0.036, make(out, r, happy) {
    const f = between(r, 170, 215) * (happy ? 1.4 : 1);
    cry(out, r, { d: happy ? 0.25 : between(r, 0.3, 0.45), hz: [[0, f * 0.9], [0.3, f], [1, f * 0.72]], mouth: [[0, 420, 1100], [0.4, 600, 1350], [1, 450, 1100]], rasp: 0.55, breath: 0.35, tilt: 2300, nose: 0.4 });
  } },
  frog: { d: 0.8, loud: 0.038, make(out, r, happy) {
    const f = between(r, 58, 82);
    again(out, r, happy ? 1 : some(r, 1, 2), (i) => ({ at: i * 0.38, d: between(r, 0.22, 0.32), hz: [[0, f * 0.85], [1, f * 1.2]], mouth: [[0, 620, 1500], [0.5, 900, 1900], [1, 800, 1700]], loud: [[0, 0], [0.5, 1], [0.85, 0.8], [1, 0]], open: 0.4, tilt: 3600, rasp: 0.2, wide: 0.7 }));
  } },
  rat: { d: 0.4, loud: 0.026, make(out, r) {
    for (let i = 0; i < some(r, 2, 3); i += 1) swell(out, { at: i * 0.1, d: between(r, 0.045, 0.08), hz: [[0, 3500], [0.4, between(r, 4600, 5600)], [1, 4100]], g: 0.3, shiver: [40, 0.02] });
  } },

  // the desert and the mountain
  camel: { d: 1.4, loud: 0.05, make(out, r, happy) {
    const f = between(r, 84, 108);
    cry(out, r, { d: happy ? 0.5 : between(r, 0.95, 1.25), hz: [[0, f * 0.7], [0.45, f * 1.1], [1, f * 0.62]], mouth: [[0, 330, 900], [0.4, 560, 1150], [0.75, 480, 1000], [1, 330, 850]], shiver: [between(r, 12, 16), 0.05, 0.55], rasp: 0.9, breath: 0.15, open: 0.5, tilt: 2000, nose: 0.4, wide: 1.2 });
  } },
  vulture: { d: 0.9, loud: 0.034, make(out, r) {
    cry(out, r, { d: between(r, 0.5, 0.75), hz: [[0, 70], [1, 60]], mouth: [[0, 900, 1900], [0.4, 1200, 2300], [1, 800, 1700]], silent: true, air: 1 });
    cry(out, r, { d: 0.4, hz: [[0, 95], [1, 70]], mouth: [[0, 600, 1500], [1, 600, 1500]], rasp: 1, breath: 0.4, tilt: 2600, g: 0.5 });
  } },
  snake: { d: 1, loud: 0.028, make(out, r) {
    cry(out, r, { d: between(r, 0.6, 0.85), hz: [[0, 100], [1, 100]], mouth: [[0, 500, 1500], [1, 500, 1500]], silent: true, hiss: 1, hissHz: between(r, 4800, 6200), loud: [[0, 0], [0.25, 1], [0.6, 0.6], [0.75, 0.9], [1, 0]] });
  } },
  ibex: { d: 0.7, loud: 0.04, make(out, r, happy) {
    const f = between(r, 210, 270);
    if (!happy) cry(out, r, { d: 0.12, hz: [[0, 1300], [1, 1100]], mouth: [[0, 1200, 2300], [1, 1200, 2300]], source: "whistle", air: 0.8, hiss: 0.4, hissHz: 2600, g: 0.7 });
    cry(out, r, { at: happy ? 0 : 0.16, d: 0.4, hz: [[0, f], [0.3, f * 1.05], [1, f * 0.75]], mouth: [[0, 460, 1300], [0.3, 640, 1500], [1, 480, 1250]], shiver: [12, 0.05, 0.6], rasp: 0.4, tilt: 2500, nose: 0.3 });
  } },
  chamois: { d: 0.5, loud: 0.034, make(out, r, happy) {
    if (happy) return CALLS.goat.make(out, r, true);
    cry(out, r, { d: between(r, 0.24, 0.34), hz: [[0, 1500], [0.3, 1750], [1, 1350]], mouth: [[0, 1600, 2700], [1, 1500, 2600]], source: "whistle", air: 0.5, hiss: 0.35, hissHz: 3000 });
  } },
  marmot: { d: 0.7, loud: 0.034, make(out, r, happy) {
    const f = between(r, 2500, 3000);
    for (let i = 0; i < (happy ? 3 : some(r, 1, 2)); i += 1) swell(out, { at: i * (happy ? 0.12 : 0.3), d: happy ? 0.07 : 0.2, hz: [[0, f * 0.85], [0.25, f * 1.08], [1, f * 0.9]], g: 0.3 });
  } },
  hare: { d: 0.5, loud: 0.036, make(out, r) {
    thud(out, r, 0, 1, 120); // it drums with a hind foot
    thud(out, r, between(r, 0.14, 0.19), 0.8, 120);
  } },
  owl: { d: 1.8, loud: 0.04, make(out, r, happy) {
    const f = between(r, 320, 390);
    if (happy) return hoot(out, r, 0, 0.35, f * 1.1);
    hoot(out, r, 0, 0.34, f);
    hoot(out, r, 0.62, 0.1, f * 0.97, 0.7);
    hoot(out, r, 0.78, 0.12, f * 0.98, 0.8);
    hoot(out, r, 0.98, between(r, 0.5, 0.68), f);
  } },

  // out at night
  hedgehog: { d: 1.2, loud: 0.03, make(out, r, happy) { // it snuffles along
    again(out, r, happy ? 2 : some(r, 4, 6), (i) => ({ at: i * 0.17, d: 0.09, hz: [[0, 90], [1, 80]], mouth: [[0, 520, 1700], [0.5, between(r, 700, 820), 2100], [1, 520, 1600]], silent: true, air: 1, g: i % 2 ? 0.55 : 1 }));
  } },
  badger: { d: 1, loud: 0.034, make(out, r, happy) {
    const f = between(r, 92, 120);
    again(out, r, happy ? 2 : 3, (i) => ({ at: i * 0.23, d: between(r, 0.13, 0.18), hz: [[0, f * 0.85], [0.4, f * 1.15], [1, f * 0.8]], mouth: [[0, 380, 950], [0.5, 560, 1200], [1, 380, 900]], rasp: 0.7, breath: 0.4, tilt: 1800, nose: 0.4, g: 1 - i * 0.2 }));
  } },
  toad: { d: 0.6, loud: 0.034, make(out, r) { // one soft "urk", slower and deeper than a frog's
    const f = between(r, 44, 56);
    cry(out, r, { d: between(r, 0.3, 0.42), hz: [[0, f * 0.8], [0.6, f * 1.1], [1, f * 0.9]], mouth: [[0, 380, 900], [0.5, 560, 1150], [1, 420, 950]], loud: [[0, 0], [0.4, 1], [0.8, 0.7], [1, 0]], open: 0.5, tilt: 1700, breath: 0.1 });
  } },
  whitestag: { d: 2.6, loud: 0.034, make(out, r, happy) { // one low bell from far off
    const f = between(r, 128, 156);
    cry(out, r, { d: happy ? 0.7 : between(r, 1.7, 2.2), hz: [[0, f * 0.75], [0.25, f * 1.06], [0.7, f], [1, f * 0.7]], mouth: [[0, 300, 700], [0.3, 480, 880], [1, 330, 720]], loud: [[0, 0], [0.25, 0.9], [0.65, 1], [1, 0]], shiver: [4.5, 0.01, 0.08], open: 0.65, tilt: 1300, wide: 1.1 });
    if (!happy) glass(out, 0.5, 784, 2, 0.05, 0.2); // it isn't quite of this world
  } },
  nightjar: { d: 2.6, loud: 0.026, make(out, r, happy) { // a small motor in the grass that changes gear once
    const f = between(r, 1550, 1850);
    const d = happy ? 0.6 : between(r, 1.8, 2.4);
    for (let t = 0; t < d; ) {
      const low = t > d * 0.62;
      ring(out, { at: t, f: low ? f * 0.86 : f, d: 0.024, g: 0.3 * Math.min(1, t * 4, (d - t) * 5), a: 0.003 });
      t += low ? 0.034 : 0.027;
    }
  } },
  jerboa: { d: 0.6, loud: 0.026, make(out, r, happy) {
    for (let i = 0; i < (happy ? 4 : 2); i += 1) swell(out, { at: i * 0.09, d: 0.06, hz: [[0, 2300], [0.4, between(r, 3000, 3600)], [1, 2700]], g: 0.3 });
    if (!happy) for (const at of [0.26, 0.4]) thud(out, r, at, 0.35, 150);
  } },
  sandcat: { d: 0.7, loud: 0.038, make(out, r, happy) {
    if (happy) return purr(out, r, 0.6);
    const f = between(r, 380, 470);
    cry(out, r, { d: between(r, 0.24, 0.34), hz: [[0, f * 0.85], [0.3, f * 1.05], [1, f * 0.7]], mouth: [[0, 520, 2200], [0.35, 900, 1700], [1, 560, 1150]], rasp: 0.85, breath: 0.45, open: 0.45, tilt: 3600, nose: 0.2 });
  } },
  arcticfox: { d: 0.9, loud: 0.036, make(out, r, happy) {
    const f = between(r, 860, 1050);
    again(out, r, happy ? 2 : some(r, 4, 5), (i) => ({ at: i * 0.13, ...yapOf(f * (i % 2 ? 1.12 : 1), 0.55), rasp: 0.35, g: 1 - i * 0.1 }));
  } },
  lynx: { d: 1.9, loud: 0.036, make(out, r, happy) {
    if (happy) return purr(out, r, 1);
    const f = between(r, 290, 360);
    cry(out, r, { d: between(r, 1.2, 1.6), hz: [[0, f * 0.7], [0.3, f * 1.05], [0.6, f * 1.12], [1, f * 0.62]], mouth: [[0, 420, 1900], [0.35, 860, 1600], [0.75, 760, 1350], [1, 420, 1000]], loud: [[0, 0], [0.25, 0.8], [0.6, 1], [1, 0]], shiver: [7, 0.02, 0.2], rasp: 0.8, breath: 0.3, open: 0.5, tilt: 2900 });
  } },
  stoat: { d: 0.9, loud: 0.023, make(out, r, happy) { // a trill, faster than one can count
    const f = between(r, 1750, 2150);
    const n = happy ? 5 : some(r, 9, 13);
    again(out, r, n, (i) => ({ at: i * 0.052, d: 0.036, hz: [[0, f * (1.28 - (0.3 * i) / n)], [1, f * (0.98 - (0.2 * i) / n)]], mouth: [[0, 2100, 3600], [1, 1800, 3200]], rasp: 0.25, breath: 0.15, tilt: 5200, g: 1 - (0.5 * i) / n }));
  } },
  raccoon: { d: 1, loud: 0.032, make(out, r, happy) { // it chitters
    const f = between(r, 640, 780);
    again(out, r, happy ? 4 : some(r, 6, 9), (i) => ({ at: i * between(r, 0.062, 0.072), d: 0.05, hz: [[0, f * 1.1], [1, f * 0.8]], mouth: [[0, 760, 2000], [1, 620, 1700]], rasp: 0.5, breath: 0.2, tilt: 3800, g: 0.7 + 0.3 * r() }));
  } },
  fixbot: { d: 1, loud: 0.028, make(out, r, happy) { // a servo looks for its angle
    const f = between(r, 270, 330);
    for (const k of [1, 2.01, 3.02]) swell(out, { d: 0.75, hz: [[0, f * k], [0.4, f * k * 1.32], [0.7, f * k * 1.18], [1, f * k * 1.24]], g: 0.24 / k, shiver: [31, 0.008] });
    if (happy) for (let i = 0; i < 3; i += 1) swell(out, { at: 0.2 + i * 0.1, d: 0.09, hz: [[0, 1100 + i * 260], [1, 1200 + i * 260]], g: 0.16 });
  } },
  foundrybat: { d: 0.5, loud: 0.022, make(out, r) { // like the bat, a little lower and drier
    for (let i = 0, n = some(r, 3, 6); i < n; i += 1) ring(out, { at: i * between(r, 0.055, 0.07), f: between(r, 5600, 6600), to: 3600, d: 0.03, g: 0.3, a: 0.002 });
  } },
  barnowl: { d: 1.7, loud: 0.032, make(out, r, happy) { // no hoot: a long, hoarse breath
    const d = happy ? 0.4 : between(r, 1, 1.4);
    cry(out, r, { d, hz: [[0, 520], [0.5, 640], [1, 480]], mouth: [[0, 1500, 2700], [0.5, 1900, 3200], [1, 1400, 2500]], rasp: 1, breath: 0.9, air: 0.9, tilt: 4200, shiver: [27, 0.02, 0.35], loud: [[0, 0], [0.3, 0.7], [0.8, 1], [1, 0]] });
  } },
  dustbunny: { d: 0.6, loud: 0.028, make(out, r, happy) {
    if (happy) return void [0, 0.13].forEach((at) => swell(out, { at, d: 0.1, hz: [[0, 1500], [0.5, between(r, 2100, 2500)], [1, 1900]], g: 0.3 }));
    rub(out, r, { d: 0.32, a: 0.03, g: 1, low: 300, high: between(r, 1300, 1900) }); // "pff"
  } },
  wisp: { d: 1.4, loud: 0.026, make(out, r) {
    glass(out, 0, between(r, 1250, 1650), 1.2, 0.3, 0.003);
  } },
  dreamwhale: { d: 6.5, loud: 0.034, n: 3, make(out, r, happy) { // very long, low, gliding
    const f = between(r, 88, 112);
    const d = happy ? 2 : between(r, 5, 6);
    for (const [k, g] of [[1, 0.3], [2, 0.2], [3.01, 0.08], [4.02, 0.04]]) swell(out, { d, hz: [[0, f * k], [0.22, f * k * 1.5], [0.45, f * k * 1.33], [0.7, f * k * 1.78], [1, f * k * 0.9]], g, shiver: [3.4, 0.006] });
  } },
  puff: { d: 0.4, loud: 0.03, make: (out, r) => (rub(out, r, { d: 0.18, a: 0.008, g: 1, low: 500, high: 2600 }), grains(out, r, { at: 0.02, d: 0.1, n: 14, low: 2200, high: 5600, g: 0.2 })) },

  // the port
  gull: { d: 1.3, loud: 0.044, make(out, r, happy) {
    const f = between(r, 900, 1150);
    const times = happy ? 1 : some(r, 2, 4);
    again(out, r, times, (i) => ({ at: i * between(r, 0.27, 0.32), d: i ? 0.22 : 0.3, hz: [[0, f * 0.62], [0.2, f * 1.08], [0.6, f * 0.94], [1, f * 0.62]], mouth: [[0, 1100, 2400, 3600], [0.3, 1600, 3000, 4200], [1, 1000, 2200, 3500]], source: "reed", tilt: 5600, rasp: 0.2, g: 1 - i * 0.15 }));
  } },
  seal: { d: 1, loud: 0.05, make(out, r, happy) {
    const f = between(r, 250, 320);
    again(out, r, happy ? 1 : some(r, 2, 3), (i) => ({ at: i * between(r, 0.28, 0.34), d: 0.23, hz: [[0, f * 0.7], [0.3, f * 1.1], [1, f * 0.6]], mouth: [[0, 420, 850], [0.35, 720, 1100], [1, 420, 800]], rasp: 0.65, breath: 0.2, open: 0.5, tilt: 2400, wide: 1.1, g: 1 - i * 0.1 }));
  } },
  pelican: { d: 0.7, loud: 0.038, make(out, r) {
    cry(out, r, { d: 0.28, hz: [[0, 120], [0.4, 138], [1, 90]], mouth: [[0, 480, 1000], [1, 420, 900]], rasp: 0.9, breath: 0.3, tilt: 2200 });
    for (const at of [0.34, 0.45]) (ring(out, { at, f: 620, d: 0.04, g: 0.4 }), rub(out, r, { at, d: 0.03, a: 0.001, g: 0.8, low: 500, high: 2600 })); // the bill
  } },
  dolphin: { d: 0.9, loud: 0.032, make(out, r) {
    const f = between(r, 3300, 4200);
    swell(out, { at: 0, d: 0.32, hz: [[0, f], [0.5, f * 1.85], [1, f * 1.4]], g: 0.3 });
    swell(out, { at: 0.3, d: 0.2, hz: [[0, f * 1.2], [1, f * 1.9]], g: 0.22 });
    for (let i = 0; i < 16; i += 1) ring(out, { at: 0.52 + i * (0.028 - i * 0.0009), f: between(r, 4200, 5600), d: 0.008, g: 0.22 });
  } },

  // the night city
  robodog: { d: 0.8, loud: 0.036, make(out, r, happy) {
    const f = between(r, 620, 780);
    swell(out, { d: 0.16, hz: [[0, 300], [0.6, 620], [1, 500]], g: 0.12, shiver: [38, 0.03] }); // a servo turns the head
    for (let i = 0; i < (happy ? 3 : 2); i += 1) cry(out, r, { at: 0.18 + i * 0.13, d: 0.075, hz: [[0, f * (1 + i * 0.12)], [0.5, f * (1.5 + i * 0.12)], [1, f]], mouth: [[0, 900, 1900], [1, 1300, 2300]], source: "relay", tilt: 3800, wide: 1.4 });
  } },
  drone: { d: 1, loud: 0.03, make(out, r, happy) {
    for (const f of [182, 187, 195, 201]) swell(out, { d: 0.85, hz: [[0, f * 0.96], [0.5, f * 1.05], [1, f]], g: 0.1 });
    const f = between(r, 1500, 1900);
    for (let i = 0; i < (happy ? 4 : 2); i += 1) swell(out, { at: 0.22 + i * 0.14, d: 0.1, hz: [[0, f], [0.5, f * (happy ? 1.5 : 1.3)], [1, f * 1.2]], g: 0.2 });
  } },

  // the moon
  peeper: { d: 0.6, loud: 0.034, make(out, r, happy) {
    const f = between(r, 760, 980);
    for (let i = 0; i < (happy ? 3 : 2); i += 1) cry(out, r, { at: i * 0.17, d: 0.13, hz: [[0, f * 0.8], [0.45, f * 1.35], [1, f * 1.1]], mouth: [[0, 800, 1500], [1, 1100, 1900]], source: "soft", tilt: 2600, breath: 0.08, g: 1 - i * 0.15 });
  } },
  drifter: { d: 1.7, loud: 0.03, make(out, r) {
    const f = between(r, 620, 760);
    for (const [k, g] of [[1, 0.2], [1.5, 0.12], [2.02, 0.09]]) swell(out, { at: k * 0.08, d: 1.4, hz: [[0, f * k], [0.5, f * k * 1.06], [1, f * k * 0.94]], g, shiver: [4.3 * k, 0.006] });
    rub(out, r, { at: 0.1, d: 1.3, a: 0.6, g: 0.35, low: 700, high: 2600 });
  } },
  moonhen: { d: 1.1, loud: 0.036, make(out, r, happy) {
    CALLS.hen.make(out, r, happy);
    helmet(out, r); // the bubble she lives in
  } },

  // under the mountain
  bat: { d: 0.5, loud: 0.022, make(out, r) {
    for (let i = 0; i < some(r, 4, 7); i += 1) swell(out, { at: i * between(r, 0.05, 0.065), d: 0.028, hz: [[0, between(r, 8200, 9400)], [1, 5200]], g: 0.3 });
  } },
  mole: { d: 0.7, loud: 0.034, make(out, r, happy) {
    if (!happy) for (let i = 0; i < 4; i += 1) (rub(out, r, { at: i * 0.11, d: 0.09, a: 0.02, g: 1, low: 350, high: 1700 }), grains(out, r, { at: i * 0.11, d: 0.08, n: 14, low: 900, high: 3200, g: 0.25 }));
    const high = between(r, 0.88, 1.14);
    for (let i = 0; i < (happy ? some(r, 1, 3) : 1); i += 1) swell(out, { at: (happy ? 0 : 0.5) + i * 0.13, d: between(r, 0.08, 0.1), hz: [[0, 1500 * high], [0.5, between(r, 1950, 2250) * high], [1, 1700 * high]], g: 0.3 });
  } },
  beetle: { d: 0.8, loud: 0.038, make(out, r, happy) {
    for (let i = 0; i < (happy ? 3 : 5); i += 1) shell(out, r, i * between(r, 0.09, 0.13), 1 - i * 0.1);
    cry(out, r, { at: 0.1, d: 0.5, hz: [[0, 46], [1, 40]], mouth: [[0, 420, 1100], [1, 380, 900]], source: "reed", tilt: 1500, rasp: 0.4, g: 0.35 });
  } },

  // the other side
  gazer: { d: 1.1, loud: 0.034, make(out, r, happy) {
    for (const at of happy ? [0, 0.12] : [0]) (bubble(out, r, at, 320, 0.5), bubble(out, r, at + 0.05, 560, 0.35)); // it blinks
    const f = between(r, 150, 185);
    cry(out, r, { at: 0.16, d: 0.75, hz: [[0, f], [0.5, f * 1.26], [1, f * 1.12]], mouth: [[0, 300, 750], [0.5, 460, 1050], [1, 300, 720]], source: "soft", tilt: 1500, shiver: [4, 0.02, 0.2], g: 0.6 });
  } },
  skyeel: { d: 1.8, loud: 0.034, make(out, r) {
    const f = between(r, 100, 128);
    cry(out, r, { d: 1.6, hz: [[0, f], [0.5, f * 1.5], [1, f * 0.9]], mouth: [[0, 300, 700], [0.5, 800, 1700], [1, 320, 750]], source: "soft", breath: 0.8, air: 0.5, tilt: 2200, loud: [[0, 0], [0.45, 1], [1, 0]], shiver: [3, 0.02, 0.2] });
  } },
  stardeer: { d: 1.9, loud: 0.032, make(out, r) {
    cry(out, r, { d: 0.5, hz: [[0, 190], [1, 150]], mouth: [[0, 500, 1300], [1, 400, 1100]], silent: true, air: 1, g: 0.3 });
    const f = between(r, 780, 900);
    for (const [i, k] of [1, 1.335, 1.782].entries()) glass(out, 0.12 + i * 0.17, f * k, 1.2, 0.2);
  } },
  clocksnail: { d: 1.4, loud: 0.03, make(out, r) {
    for (let i = 0; i < 4; i += 1) {
      const f = i % 2 ? 1650 : 2150; // tick, tock, a little late every time
      ring(out, { at: i * 0.33 + i * i * 0.008, f, d: 0.035, g: 0.5 });
      ring(out, { at: i * 0.33 + i * i * 0.008, f: f * 0.37, d: 0.05, g: 0.3 });
      rub(out, r, { at: i * 0.33 + i * i * 0.008, d: 0.012, a: 0.0006, g: 0.5, low: 1500, high: 5000 });
    }
  } },
  paperbird: { d: 0.8, loud: 0.03, make(out, r) {
    for (let i = 0; i < some(r, 3, 5); i += 1) paper(out, r, i * between(r, 0.11, 0.14), 1 - i * 0.12);
  } },

  // in the air of a place, never close
  songbird: { d: 1.2, loud: 0.03, n: 6, make(out, r) {
    const f = between(r, 2300, 3700);
    const shape = [between(r, 0.75, 0.95), between(r, 1.05, 1.35), between(r, 0.8, 1.2)];
    const times = some(r, 2, 6);
    const gap = between(r, 0.09, 0.19);
    for (let i = 0; i < times; i += 1) swell(out, { at: i * gap, d: gap * between(r, 0.55, 0.85), hz: [[0, f * shape[i % 3]], [0.5, f * shape[(i + 1) % 3]], [1, f * shape[(i + 2) % 3]]], g: 0.25, shiver: [between(r, 20, 45), r() < 0.4 ? 0.03 : 0] });
  } },
  cricket: { d: 1, loud: 0.02, make(out, r) {
    const f = between(r, 4100, 4800);
    for (let i = 0; i < some(r, 2, 3); i += 1) for (let k = 0; k < 4; k += 1) swell(out, { at: i * 0.3 + k * 0.032, d: 0.022, hz: [[0, f], [1, f * 0.98]], g: 0.25 });
  } },
  woodpecker: { d: 0.8, loud: 0.032, make(out, r) {
    const board = between(r, 820, 1150);
    for (let i = 0; i < 12; i += 1) (ring(out, { at: i * 0.045, f: board, d: 0.03, g: 0.4 * (1 - i / 16) }), ring(out, { at: i * 0.045, f: board * 2.3, d: 0.012, g: 0.25 * (1 - i / 16) }));
  } },
  drip: { d: 0.5, loud: 0.034, n: 6, make(out, r) {
    const f = between(r, 620, 1500);
    ring(out, { f: f * 2.4, d: 0.012, g: 0.2 });
    ring(out, { at: 0.012, f, to: f * between(r, 1.25, 1.7), d: between(r, 0.08, 0.17), g: 0.6, a: 0.003 });
    if (r() < 0.4) ring(out, { at: between(r, 0.12, 0.2), f: f * 1.5, to: f * 2, d: 0.07, g: 0.2, a: 0.003 });
  } },

  // running off, flying up, falling into the water
  flock: { d: 1.4, loud: 0.04, make(out, r) {
    for (let i = 0; i < 5; i += 1) wings(out, r, { at: r() * 0.2, d: between(r, 0.7, 1.1), rate: between(r, 9, 13), g: between(r, 0.5, 1) });
  } },
  bats: { d: 1, loud: 0.028, make(out, r) {
    for (let i = 0; i < 5; i += 1) wings(out, r, { at: r() * 0.25, d: between(r, 0.4, 0.65), rate: between(r, 14, 19), g: 0.7, low: 500, high: 2600 });
    CALLS.bat.make(out, r);
  } },
  papers: { d: 1.2, loud: 0.034, make(out, r) {
    for (let i = 0; i < 12; i += 1) paper(out, r, i * 0.07 + r() * 0.05, between(r, 0.4, 1) * (1 - i / 16));
  } },
  runoff: { d: 1, loud: 0.042, make(out, r) {
    let at = 0;
    for (let i = 0; i < 9; i += 1) {
      thud(out, r, at, 1 - i * 0.09, between(r, 85, 120));
      at += i % 4 === 3 ? 0.13 : 0.065;
    }
  } },
  rustle: { d: 0.8, loud: 0.034, make(out, r) {
    for (let i = 0; i < 6; i += 1) {
      const at = i * between(r, 0.07, 0.1);
      rub(out, r, { at, d: 0.09, a: 0.02, g: 1 - i * 0.13, low: 700, high: 3400 });
      grains(out, r, { at, d: 0.08, n: 9, low: 1600, high: 5000, g: 0.25 });
    }
  } },
  crystals: { d: 1.3, loud: 0.034, make(out, r) {
    for (let i = 0; i < 6; i += 1) glass(out, i * 0.075, 900 * 1.19 ** some(r, 0, 7), 0.5, 0.2 * (1 - i * 0.1));
  } },
  plop: { d: 0.6, loud: 0.038, make(out, r) {
    splash(out, r, { big: 0.25 });
    bubble(out, r, 0.03, between(r, 240, 330), 0.7);
  } },
  splash: { d: 1.2, loud: 0.05, make: (out, r) => splash(out, r, { big: 1 }) },
  purr: { d: 1.1, loud: 0.034, make: (out, r) => purr(out, r, 1) },
  // a small, warm hum: for whoever has no voice of its own
  hum: { d: 0.9, loud: 0.03, make(out, r) {
    const f = between(r, 260, 420);
    cry(out, r, { d: 0.6, hz: [[0, f], [0.4, f * 1.18], [1, f * 1.05]], mouth: [[0, 420, 950], [1, 420, 950]], source: "soft", tilt: 1300, breath: 0.1, shiver: [6, 0.012, 0.15] });
  } },
  snort: { d: 0.7, loud: 0.042, make: (out, r) => snort(out, r, 0) },
  // a foot that looks for its place on a steep path: a stone gives, a few roll away
  stone: { d: 0.5, loud: 0.036, n: 6, make(out, r) {
    thud(out, r, 0, 0.8, 110);
    ring(out, { f: between(r, 620, 900), d: 0.03, g: 0.3 });
    for (let i = 0; i < some(r, 1, 4); i += 1) ring(out, { at: 0.05 + r() * 0.3, f: between(r, 1300, 2600), d: 0.02, g: 0.22 * r() });
    grains(out, r, { at: 0.01, d: 0.16, n: 16, low: 900, high: 4200, g: 0.3 });
  } },
};

const yapOf = (f, k) => ({ d: 0.14 * k, hz: [[0, f * 0.55], [0.25, f], [0.5, f * 0.9], [1, f * 0.45]], mouth: [[0, 480, 1150], [0.3, 880, 1600], [1, 500, 1100]], loud: [[0, 0], [0.12, 1], [0.5, 0.8], [1, 0]], rasp: 0.7, breath: 0.35, open: 0.5, tilt: 4200 });
const shell = (out, r, at, g) => {
  ring(out, { at, f: between(r, 780, 1150), d: 0.035, g: 0.5 * g });
  ring(out, { at, f: between(r, 1900, 2700), d: 0.02, g: 0.35 * g });
  rub(out, r, { at, d: 0.02, a: 0.0008, g: 0.8 * g, low: 700, high: 3600 });
};
const paper = (out, r, at, g) => {
  rub(out, r, { at, d: 0.075, a: 0.012, g: 1.2 * g, low: 1200, high: 5200 });
  grains(out, r, { at, d: 0.05, n: 12, low: 1800, high: 6000, last: 0.003, g: 0.3 * g });
};
function purr(out, r, d) {
  const f = between(r, 24, 28);
  cry(out, r, { d, hz: [[0, f], [0.5, f * 1.12], [1, f]], mouth: [[0, 260, 720], [1, 260, 720]], source: "relay", tilt: 2600, breath: 0.5, air: 0.12, rasp: 0.3, wide: 1.8, loud: [[0, 0], [0.12, 1], [0.45, 0.9], [0.5, 0.35], [0.58, 0.8], [0.9, 0.8], [1, 0]] });
}
// A horse blows through its lips.
function snort(out, r, at) {
  cry(out, r, { at, d: between(r, 0.38, 0.52), hz: [[0, 60], [1, 50]], mouth: [[0, 420, 1300], [0.3, 620, 1700], [1, 380, 1100]], silent: true, air: 1, shiver: [between(r, 19, 25), 0, 0.85], loud: [[0, 0], [0.1, 1], [0.6, 0.7], [1, 0]] });
}

// A voice keeps its seed whatever else is added before it.
const SEEDS = Object.fromEntries(Object.keys(CALLS).map((name) => [name, [...name].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 99991, 7)]));
export const callVariants = (name) => CALLS[name]?.n ?? 4;

/** One of CALLS (or of HOURLY in sound-hours.js), computed: call.d seconds at most, no longer than it's heard. */
export function render(call, seed, { happy = false, cross = false } = {}) {
  let out = new Float32Array(Math.floor(call.d * RATE));
  call.make(out, dice(seed), happy);
  if (cross) out = grumble(out);
  let last = out.length - 1;
  while (last > RATE * 0.05 && Math.abs(out[last]) < 1e-4) last -= 1;
  return asLoudAs(fadeEnds(out.slice(0, Math.min(out.length, last + Math.floor(0.035 * RATE)))), call.loud * (happy || cross ? 0.75 : 1));
}

// The same voice, woken up: lower, sinking, and it soon has said enough.
function grumble(voice) {
  const out = new Float32Array(Math.floor(0.55 * RATE));
  let at = 0;
  for (let i = 0; i < out.length && at < voice.length - 1; i += 1) {
    const u = i / out.length;
    const k = at | 0;
    out[i] = (voice[k] + (voice[k + 1] - voice[k]) * (at - k)) * Math.min(1, (1 - u) * 3);
    at += 0.8 - 0.25 * u;
  }
  return out;
}

/** Sound number `variant` of a call, as samples; happy: somebody is petting it; cross: it was asleep. */
export function makeCall(name, variant = 0, { happy = false, cross = false } = {}) {
  return render(CALLS[name] ?? CALLS.hum, SEEDS[name] + variant * 31 + (happy ? 7 : 0), { happy, cross });
}

// ---------------------------------------------------------------- somebody goes by

// The engines nobody in the family of ENGINES has.
const CAR = { ...ENGINES.pickup.any, name: "a small car's four", fires: [0, 0.25, 0.5, 0.75], each: [1, 0.9, 0.96, 0.88], idle: 850, red: 5200, pipe: 96, body: [[190, 1], [430, 0.7], [980, 0.3]], soft: 1.2, bright: 2300 };
const LORRY = { ...ENGINES.hauler.snow, name: "a lorry's diesel" };
const TUG = { ...ENGINES.hauler.harbor, name: "a fishing boat's single", fires: [0], each: [1], idle: 380, red: 1300, pipe: 58, soft: 2.4, wet: 0.35 };
const electric = { neon: "neon", orbit: "orbit", cave: "cave", rift: "rift" };
// kind → (place) → { engine, at (which of its recordings), roll (tyres: how much), quick (how much the pitch falls as it goes by),
// feet: [which, times a second, when in each step], bells, water, d }
const GOES_BY = {
  bike: (b) => ({ engine: engineFor("bike", b), at: 2, roll: 0.4, quick: 0.07, d: 1.5 }),
  car: (b) => ({ engine: b === "neon" ? ENGINES.hovercar.any : b === "orbit" ? ENGINES.rover.any : b === "rust" ? ENGINES.steamcar.any : electric[b] ? engineFor("bike", b) : CAR, at: 2, roll: 0.8, quick: 0.05 }),
  van: (b) => ({ ...GOES_BY.car(b), engine: electric[b] ? engineFor("hauler", b) : CAR, at: 1, roll: 0.9 }),
  bus: (b) => ({ engine: b === "rust" ? ENGINES.walker.any : electric[b] ? engineFor("hauler", b) : LORRY, at: 2, roll: 1, quick: 0.03, d: 2.2 }),
  truck: (b) => ({ engine: b === "rust" || electric[b] ? engineFor("hauler", b) : LORRY, at: 1, roll: 1.1, quick: 0.03, d: 2.2 }),
  tanker: (b) => ({ ...GOES_BY.truck(b), at: 2 }),
  plow: () => ({ engine: ENGINES.hauler.snow, at: 1, roll: 2.4, quick: 0.02, d: 2.2 }),
  tractor: (b) => ({ engine: electric[b] ? engineFor("hauler", b) : b === "rust" ? ENGINES.hauler.rust : ENGINES.hauler.meadow, at: 2, roll: 0.7, quick: 0.02, d: 2.2 }),
  taxi: (b) => ({ ...GOES_BY.car(b), at: 1 }),
  tram: () => ({ engine: ENGINES.lift.any, at: 2, roll: 0.5, quick: 0.03, feet: ["joint", 1.3, [0]], d: 2.2 }),
  trike: () => ({ engine: ENGINES.trike.any, at: 1, roll: 0.5, quick: 0.04 }),
  forklift: () => ({ engine: ENGINES.hauler.neon, at: 1, roll: 0.5, quick: 0.02 }),
  cart: (b) => ({ feet: ["hoof", 1.05, [0, 0.24, 0.5, 0.74], b === "sand" ? "sand" : "gravel"], roll: 0.6, creaks: 1, d: 2.3 }),
  sleigh: () => ({ feet: ["hoof", 1.4, [0, 0.03, 0.5, 0.53], "snow"], roll: 1, bells: 5.6, d: 2.2 }),
  camels: () => ({ feet: ["pad", 1.5, [0, 0.2, 0.5, 0.7], "sand"], roll: 0, bells: 1.6, low: true, d: 2.3 }),
  carts: () => ({ feet: ["joint", 2.4, [0, 0.4]], roll: 1.4, engine: ENGINES.train.any, at: 0, d: 2.2 }),
  beetle: () => ({ feet: ["claw", 1.9, [0, 0.05, 0.11, 0.5, 0.55, 0.61], "stone"], engine: ENGINES.beetle.any, at: 1, soft: 0.4, d: 2 }),
  ray: () => ({ engine: ENGINES.ray.any, at: 1, quick: 0.05, d: 2.3 }),
  loop: () => ({ engine: ENGINES.loop.any, at: 2, quick: 0.05, d: 2 }),
  flyer: (b) => ({ engine: b === "rift" ? ENGINES.ray.any : ENGINES.hovercar.any, at: 3, quick: 0.1, d: 2.2 }),
  fishing: () => ({ engine: TUG, at: 1, water: 0.8, quick: 0.01, d: 2.3 }),
  boat: () => ({ engine: ENGINES.boat.any, at: 2, water: 1, quick: 0.05, d: 2 }),
  sailing: () => ({ water: 1.2, creaks: 1, d: 2.3 }),
  ferry: () => ({ engine: ENGINES.ferry.any, at: 1, water: 1, quick: 0.01, d: 2.3 }),
};
export const PASSERS = Object.keys(GOES_BY);

/** A vehicle of a place, from when it's heard coming until it's gone. */
export function makePass(biome, kind, variant = 0) {
  const how = (GOES_BY[kind] ?? GOES_BY.car)(biome);
  const r = dice(9001 + PASSERS.indexOf(kind) * 61 + biome.length * 7 + variant);
  const d = (how.d ?? 1.8) * between(r, 0.92, 1.06);
  const out = new Float32Array(Math.floor(d * RATE));
  const near = (u) => 1 / (1 + ((u - 0.48) / 0.17) ** 2); // how loud, as it comes and goes
  if (how.engine) {
    const loop = makeLoop(how.engine, how.at, true);
    const g = how.soft ?? 1;
    let at = r() * loop.length;
    const speed = between(r, 0.94, 1.06);
    for (let i = 0; i < out.length; i += 1) {
      const u = i / out.length;
      const k = at | 0;
      const x = loop[k] + (loop[(k + 1) % loop.length] - loop[k]) * (at - k);
      out[i] += x * near(u) * g;
      at += speed * (1 - (how.quick ?? 0) * Math.tanh((u - 0.48) * 9));
      while (at >= loop.length) at -= loop.length;
    }
  }
  const wash = (much, low, high) => rubbed(out, r, much, low, high, near);
  if (how.roll) wash(how.roll * 0.55, 380, biome === "snow" || biome === "sand" ? 2600 : 1600);
  if (how.water) (wash(how.water, 260, 900), wash(how.water * 0.6, 1200, 3800));
  const put = (sound, when, g) => {
    const from = Math.floor(when * RATE);
    for (let i = 0; i < sound.length && from + i < out.length; i += 1) out[from + i] += sound[i] * g;
  };
  if (how.feet) {
    const [foot, often, lands, ground = "stone"] = how.feet;
    for (let step = 0, n = 0; step < d * often; step += 1) for (const land of lands) {
      const when = (step + land) / often;
      put(makeFall(foot, ground, n % 9), when, near(when / d) * 2);
      n += 1;
    }
  }
  for (let i = 0; how.bells && i < d * how.bells; i += 1) {
    const when = (i + r() * 0.25) / how.bells;
    const f = how.low ? 560 : 2350 + (i % 3) * 240;
    const g = near(when / d) * (how.low ? 0.09 : 0.06);
    if (when < d - 0.05) (ring(out, { at: when, f, d: how.low ? 0.14 : 0.12, g }), ring(out, { at: when, f: f * 1.5, d: 0.08, g: g * 0.6 }));
  }
  for (let i = 0; how.creaks && i < 3; i += 1) {
    const when = d * (0.3 + 0.16 * i + r() * 0.05);
    cry(out, r, { at: when, d: 0.16, hz: [[0, 210], [1, between(r, 270, 330)]], mouth: [[0, 700, 1500], [1, 900, 1700]], source: "reed", tilt: 1800, rasp: 0.8, g: 0.05 });
  }
  const last = Math.floor(0.2 * RATE);
  for (let i = 0; i < last; i += 1) (out[i] *= i / last, out[out.length - 1 - i] *= i / last);
  return asLoudAs(fadeEnds(out), how.engine || how.water ? 0.036 : 0.031);
}
function rubbed(out, r, g, low, high, near) {
  const [up, down] = [1 - Math.exp((-TAU * high) / RATE), 1 - Math.exp((-TAU * low) / RATE)];
  let [one, base] = [0, 0];
  for (let i = 0; i < out.length; i += 1) {
    one += up * (r() * 2 - 1 - one);
    base += down * (one - base);
    out[i] += (one - base) * g * near(i / out.length) ** 1.4;
  }
}
