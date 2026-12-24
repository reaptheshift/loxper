// Loxper world: a small throat. A buzz or a breath goes through a mouth that changes its shape, which is how people,
// robots and animals all sound like themselves. Who has which voice, and what a sentence becomes, is in sound-recipes.js.
// Not words: syllables with the vowels of the sentence. Pure: numbers in, numbers out; world-sound.js plays them.

import { RATE, between, clamp, dice, fadeEnds } from "./sound-synth.js";

const TAU = Math.PI * 2;
const BLOCK = 32; // samples between two looks at where the mouth is going (1 ms)
const WAVE = 512; // one cycle of a source, looked up instead of computed

// ---------------------------------------------------------------- the throat

// What makes the sound before the mouth shapes it. x: where in its cycle it is (0–1).
const SOURCES = {
  throat: (x, open) => (x < open ? (x / open) * (2 - (3 * x) / open) : 0), // the vocal cords: open slowly, snap shut
  soft: (x) => Math.sin(TAU * x) * 0.62 + Math.sin(TAU * 2 * x) * 0.3 + Math.sin(TAU * 3 * x) * 0.16 + Math.sin(TAU * 5 * x) * 0.07,
  plate: (x) => (x < 0.32 ? 0.7 : -0.33),
  relay: (x) => (x < 0.2 ? 0.8 : -0.2),
  chirp: (x) => Math.sin(TAU * x + 0.7 * Math.sin(TAU * 2 * x)),
  reed: (x) => 1 - 2 * x + 0.35 * Math.sin(TAU * x),
  whistle: (x) => Math.sin(TAU * x),
};

/**
 * n samples of a throat. body: { source, open (how long the cords stay open: 0.4 pressed – 0.85 breathy), breath, rasp,
 * fry (every other beat weaker), tilt (Hz: how bright), wide (how blurred the mouth is), mouth (0–1: how much of it goes
 * through the mouth), twin (a second one, detuned), plates ([[Hz, seconds, how much]] that ring along) }.
 * look(t, f) fills f with what it does now: { hz, voice, air, hiss, hissHz, f1, f2, f3, f4, nose }.
 */
export function throat(n, body, random, look) {
  const out = new Float32Array(n);
  const { open = 0.6, breath = 0, rasp = 0, fry = 0, wide = 1, mouth = 1, twin = 0 } = body;
  const cycle = Float32Array.from({ length: WAVE + 1 }, (_, i) => (SOURCES[body.source] ?? SOURCES.throat)((i % WAVE) / WAVE, open));
  const wave = (x) => {
    const i = x * WAVE;
    const k = i | 0;
    return cycle[k] + (cycle[k + 1] - cycle[k]) * (i - k);
  };
  const tilt = 1 - Math.exp((-TAU * (body.tilt ?? 3000)) / RATE);
  const f = { hz: 120, voice: 0, air: 0, hiss: 0, hissHz: 4500, f1: 500, f2: 1500, f3: 2500, f4: 3500, nose: 0 };
  // the mouth's four resonances and the nose: y = a·x + b·y1 + c·y2
  const a = new Float64Array(5);
  const b = new Float64Array(5);
  const c = new Float64Array(5);
  const y1 = new Float64Array(5);
  const y2 = new Float64Array(5);
  const shape = (i, hz, width) => {
    const r = Math.exp((-Math.PI * width) / RATE);
    b[i] = 2 * r * Math.cos((TAU * Math.min(hz, RATE * 0.45)) / RATE);
    c[i] = -r * r;
    a[i] = 1 - b[i] - c[i];
  };
  const plates = (body.plates ?? []).map(([hz, seconds, g]) => {
    const r = Math.exp(-6.9 / (seconds * RATE));
    return { a: g * (1 - r) * 2, b: 2 * r * Math.cos((TAU * hz) / RATE), c: -r * r, y1: 0, y2: 0 };
  });
  let [phase, other, odd, wobble, force] = [0, 0.37, 0, 1, 1];
  let [soft, voice, air, hiss, z1, z2, h1, h2] = [0, 0, 0, 0, 0, 0, 0, 0];
  let [ha, hb, hc] = [0, 0, 0];
  let dust = Math.floor(random() * 2147483647); // noise: quicker than the dice, and nobody hears the difference
  for (let start = 0; start < n; start += BLOCK) {
    look(start / RATE, f);
    shape(0, f.f1, (55 + f.f1 * 0.05) * wide);
    shape(1, f.f2, (65 + f.f2 * 0.035) * wide);
    shape(2, f.f3, (80 + f.f3 * 0.035) * wide);
    shape(3, f.f4, (120 + f.f4 * 0.04) * wide);
    shape(4, 270, 110); // the nose rings low, and swallows a little above it
    const hole = 270 + 230 * clamp(f.nose, 0, 1);
    const hr = Math.exp((-Math.PI * 110) / RATE);
    const [ab, ac] = [2 * hr * Math.cos((TAU * hole) / RATE), -hr * hr];
    const past = 1 / (1 - ab - ac);
    if (f.hiss > 0.001 || hiss > 0.001) {
      const r = Math.exp((-Math.PI * f.hissHz * 0.35) / RATE);
      hb = 2 * r * Math.cos((TAU * f.hissHz) / RATE);
      hc = -r * r;
      ha = 1 - r;
    }
    const step = f.hz / RATE;
    const end = Math.min(n, start + BLOCK);
    for (let i = start; i < end; i += 1) {
      voice += (f.voice - voice) * 0.006;
      air += (f.air - air) * 0.008;
      hiss += (f.hiss - hiss) * 0.01;
      phase += step * wobble;
      if (phase >= 1) {
        phase -= Math.floor(phase);
        odd ^= 1;
        wobble = 1 + rasp * 0.09 * (random() - 0.5);
        force = (1 - rasp * 0.55 * random()) * (odd ? 1 - fry : 1);
      }
      dust = (Math.imul(dust, 1664525) + 1013904223) | 0;
      const noise = dust / 2147483648;
      let x = wave(phase);
      if (twin) {
        other += step * (1 + twin);
        if (other >= 1) other -= Math.floor(other);
        x = (x + wave(other)) * 0.6;
      }
      soft += tilt * (x * force * voice - soft);
      const dry = soft + noise * (breath * voice * (phase < open ? 0.5 : 0.18) + air * 0.4);
      const p = a[4] * dry + b[4] * y1[4] + c[4] * y2[4];
      y2[4] = y1[4];
      y1[4] = p;
      let v = (p - ab * z1 - ac * z2) * past;
      z2 = z1;
      z1 = p;
      for (let m = 0; m < 4; m += 1) {
        const w = a[m] * v + b[m] * y1[m] + c[m] * y2[m];
        y2[m] = y1[m];
        y1[m] = v = w;
      }
      v = v * mouth + dry * (1 - mouth);
      if (hiss > 0.001) {
        const h = ha * noise + hb * h1 + hc * h2;
        h2 = h1;
        h1 = h;
        v += h * hiss * 2.2;
      }
      const struck = v;
      for (const plate of plates) {
        const ring = plate.a * struck + plate.b * plate.y1 + plate.c * plate.y2;
        plate.y2 = plate.y1;
        plate.y1 = ring;
        v += ring;
      }
      out[i] = v;
    }
  }
  return out;
}

// ---------------------------------------------------------------- vowels and what comes before them

// Where the mouth's first three resonances are, for a grown man. Everyone else's are higher by the size of their head.
export const VOWELS = { a: [740, 1220, 2550], e: [500, 1820, 2520], i: [300, 2220, 2950], o: [490, 900, 2450], u: [330, 780, 2300], y: [450, 1480, 2450], m: [300, 1080, 2200] };

// How a syllable begins. d: seconds; voice: how much of it is heard already; f1: the mouth nearly closed.
const ONSETS = {
  none: { d: 0.012, voice: 0.6 },
  stop: { d: 0.032, voice: 0, burst: 0.55 }, // p t k
  tap: { d: 0.024, voice: 0.2, burst: 0.16, f1: 280 }, // b d g
  nose: { d: 0.04, voice: 0.5, f1: 260, nose: 1 }, // m n
  glide: { d: 0.034, voice: 0.62, f1: 340, f3: 0.86 }, // l r j v w
  hiss: { d: 0.05, voice: 0.06, hiss: 0.3 }, // s z f h and theirs
};
const HISS_HZ = { s: 6200, z: 5600, c: 5200, x: 5200, f: 4600, h: 1700, t: 4300, k: 2100, q: 2100, p: 1100, d: 3600, g: 1900, b: 900 };

/**
 * A sentence as this voice says it. sounds: what voiceOf() made of it. Always the same for the same voice and sentence.
 * place: "helmet" (through a radio) and "beyond" (back to front, with a shimmer) are done here; an echo is the room's.
 */
export function speak(voice, sounds) {
  if (!sounds.length) return new Float32Array(0);
  const last = sounds.at(-1);
  const tail = voice.place === "beyond" ? 0.5 : 0.09;
  const n = Math.ceil((last.at + last.d + tail) * RATE);
  const random = dice((voice.seed ?? 1) * 31 + sounds.length * 7 + Math.round(sounds[0].f));
  const { tract = 1, colour = [1, 1, 1], slide = 0.012, shake = [5.5, 0], glide = 0.02 } = voice;
  const now = { hz: sounds[0].f, f: [...(VOWELS[sounds[0].vowel] ?? VOWELS.y)] };
  const [toPitch, toShape] = [1 - Math.exp(-0.001 / slide), 1 - Math.exp(-0.001 / glide)];
  const drift = random() * TAU;
  let k = 0;
  let samples = throat(n, voice, random, (t, f) => {
    while (k + 1 < sounds.length && t >= sounds[k + 1].at) k += 1;
    const s = sounds[k];
    const u = t - s.at;
    const how = ONSETS[s.onset] ?? ONSETS.none;
    const closed = Math.min(how.d * (voice.crisp ?? 1), s.d * 0.4);
    const starting = u < closed;
    const w = clamp(u / s.d, 0, 1);
    const goal = s.f * (s.to / s.f) ** (w * w * (3 - 2 * w));
    now.hz += (goal - now.hz) * toPitch;
    const tremble = Math.sin(TAU * shake[0] * t + drift);
    f.hz = now.hz * (1 + shake[1] * tremble);
    const shape = VOWELS[s.vowel] ?? VOWELS.y;
    for (let i = 0; i < 3; i += 1) {
      let target = shape[i];
      if (starting && how.f1 && i === 0) target = how.f1;
      if (starting && how.f3 && i === 2) target *= how.f3;
      now.f[i] += (target - now.f[i]) * toShape;
    }
    f.f1 = Math.max(now.f[0] * tract * colour[0], f.hz * 0.95);
    f.f2 = now.f[1] * tract * colour[1];
    f.f3 = now.f[2] * tract * colour[2];
    f.f4 = 3550 * tract;
    f.nose = Math.max(voice.nasal ?? 0, starting && how.nose ? 1 : 0);
    const hold = (voice.hold ?? 0.75) * s.d; // full until here, then it lets go
    const least = s.ends ? 0 : voice.link ?? 0.5;
    const fall = u < hold ? 1 : Math.max(least, 1 - (u - hold) / Math.max(0.02, s.d - hold));
    f.voice = u > s.d && (s.ends || !voice.link) ? 0 : s.g * (starting ? how.voice : fall) * (1 + shake[1] * 6 * tremble);
    f.hissHz = HISS_HZ[s.letter] ?? 4200;
    f.hiss = starting ? s.g * (voice.hiss ?? 1) * (how.hiss ?? (how.burst && u > closed * 0.55 ? how.burst * 0.5 : 0)) : 0;
  });
  if (voice.click) for (const s of sounds) click(samples, s, voice.click, random);
  if (voice.crackle) rust(samples, voice.crackle, random);
  if (voice.place === "helmet") helmet(samples, random);
  if (voice.place === "beyond") samples = beyond(samples, sounds);
  return asLoudAs(fadeEnds(samples), voice.loud ?? 0.05);
}

// Every voice, high or low, is about as loud to the ear: what people hear best (above 1.5 kHz) counts for more, the deep for
// less. The loudest fifth of a second gets this loudness.
export function asLoudAs(out, goal) {
  const [deep, bright] = [1 - Math.exp((-TAU * 120) / RATE), 1 - Math.exp((-TAU * 1700) / RATE)];
  const window = Math.min(out.length, Math.floor(0.2 * RATE));
  const heard = new Float32Array(out.length);
  let [low, dull, sum, most, peak] = [0, 0, 0, 0, 0];
  for (let i = 0; i < out.length; i += 1) {
    low += deep * (out[i] - low);
    const x = out[i] - low;
    dull += bright * (x - dull);
    heard[i] = x + 0.58 * (x - dull);
    sum += heard[i] * heard[i] - (i >= window ? heard[i - window] * heard[i - window] : 0);
    most = Math.max(most, sum);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const by = Math.min(goal / Math.sqrt(most / window + 1e-12), 0.9 / (peak + 1e-9));
  for (let i = 0; i < out.length; i += 1) out[i] *= by;
  return out;
}

// A relay that closes as the syllable starts.
function click(out, s, [hz, g], random) {
  const at = Math.floor(s.at * RATE);
  const f = hz * between(random, 0.97, 1.03);
  for (let i = 0; i < 160 && at + i < out.length; i += 1) out[at + i] += Math.sin((TAU * f * i) / RATE) * g * Math.exp(-i / 26) * Math.min(1, i / 6);
}

// Rust: for a moment, now and then, it doesn't quite turn.
function rust(out, much, random) {
  let i = 0;
  while (i < out.length) {
    i += Math.floor(between(random, 0.018, 0.12) * RATE);
    const long = Math.floor(between(random, 0.002, 0.007) * RATE);
    const deep = much * random();
    for (let k = 0; k < long && i + k < out.length; k += 1) out[i + k] *= 1 - deep * Math.sin((Math.PI * k) / long);
    i += long;
  }
}

const peakOf = (out) => out.reduce((most, v) => Math.max(most, Math.abs(v)), 1e-6);

// Through a helmet and its radio: thin, a little too loud for the wire, and the wire hisses while it's open.
export function helmet(out, random) {
  const low = 1 - Math.exp((-TAU * 2500) / RATE);
  const high = 1 - Math.exp((-TAU * 480) / RATE);
  const most = peakOf(out);
  const glass = new Float32Array(74); // the visor before the face: about 40 cm there and back
  let [one, two, base, hum] = [0, 0, 0, 0];
  for (let i = 0; i < out.length; i += 1) {
    const x = out[i] / most + 0.32 * glass[i % 74];
    glass[i % 74] = x;
    one += low * (Math.tanh(x * 2.6) - one);
    two += low * (one - two);
    base += high * (two - base);
    hum += 0.3 * (random() * 2 - 1 - hum);
    out[i] = two - base + hum * 0.018;
  }
}

// From the other side: every syllable runs back to front, and what's left of it shimmers an octave up and dies slowly.
function beyond(out, sounds) {
  const most = peakOf(out);
  for (const [i, s] of sounds.entries()) {
    const from = Math.floor(s.at * RATE);
    const over = s.at + s.d + 0.03;
    const to = Math.min(out.length, Math.floor((sounds[i + 1] ? Math.min(sounds[i + 1].at, over) : over) * RATE));
    const piece = out.subarray(from, to).reverse();
    const edge = Math.min(180, piece.length >> 2);
    for (let k = 0; k < edge; k += 1) {
      piece[k] *= k / edge;
      piece[piece.length - 1 - k] *= k / edge;
    }
  }
  const wet = new Float32Array(out.length);
  const line = new Float32Array(Math.floor(0.137 * RATE));
  let [soft, middle] = [0, 0];
  for (let i = 0; i < out.length; i += 1) {
    const spot = i % line.length;
    const back = line[spot];
    const x = out[i] / most;
    soft += 0.25 * (back - soft);
    const up = Math.abs(back); // folded, a wave runs twice as fast: an octave up, thin and glassy
    middle += 0.05 * (up - middle);
    line[spot] = x * 0.55 + soft * 0.62;
    wet[i] = x * 0.8 + back * 0.5 + (up - middle) * (0.5 + 0.35 * Math.sin((TAU * 6.5 * i) / RATE));
  }
  return wet;
}
