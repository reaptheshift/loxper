// Loxper world: plays what sound-recipes.js describes and sound-synth.js, sound-voice.js and sound-calls.js compute. Four
// volumes (effects, voices, the environment's air, music), an echo where the place has one, all through one limiter. Nothing
// exists before the owner's first key press (browsers don't allow it), and everything stops while the page is hidden or the
// sound is off. The songs are the owner's own files; without any, there's the air.

import { ridesOf } from "./city-kit.js";
import { momentsBetween } from "./sound-hours.js";
import { EFFECTS, ROOMS, VOICES, air, airMix, fittingSongs, makeSound, momentHere, nextSong, restBefore, songOf, voiceOf } from "./sound-recipes.js";
import { RATE, ROLL, engineFor, hasLoop, isElectric, loopSpeeds, makeFall, makeStep, mixLoops, newEngine, nextVariant, stepEngine } from "./sound-synth.js";
import { speak } from "./sound-voice.js";

export const LEVELS = { effects: 0.8, voices: 0.7, air: 0.6, music: 0.6 };
// What a volume of 1 means. Finished songs are mastered loud, so they are taken down the most: what the owner does and what
// the crew says is always heard over them.
const BUS = { effects: 0.9, voices: 0.8, air: 0.6, music: 0.26 };
const HEAR = 330; // px: how far a sound in the city reaches
const MOST = 70; // parts at once; beyond it only what the owner does is heard
const SONG = { in: 2.5, cross: 4, out: 3.5, settle: 12 }; // seconds
const QUIET = 0.0001;
const STEP = 0.4; // a footstep's loudness
const ENGINE = { bike: 0.3, hauler: 0.32 }; // an engine pulling at full revs; the others say it themselves (g)
const LOOK = 0.3; // seconds between two looks at what's near
const BELL = { loud: 1, near: 260, far: 0.65 }; // a bell or a siren over the town; near (px) it comes to its full strength
const ROOM_OF_WAY = { mine: "cave", cave: "cave", portal: "rift" }; // on a journey

// One part of a sound into the audio graph. Every one starts and ends at silence, so nothing clicks.
function addPart(context, noise, out, part, when, loud, rate) {
  const start = when + (part.at ?? 0);
  const end = start + part.d;
  const envelope = context.createGain();
  const peak = Math.max(QUIET, part.g * loud);
  envelope.gain.setValueAtTime(QUIET, start);
  envelope.gain.exponentialRampToValueAtTime(peak, start + Math.min(part.a ?? 0.004, part.d * 0.6));
  envelope.gain.exponentialRampToValueAtTime(QUIET, end);
  let source;
  let last;
  if (part.n) {
    source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    last = context.createBiquadFilter();
    last.type = part.n;
    last.Q.value = part.q ?? 1;
    last.frequency.setValueAtTime(part.f * rate, start);
    if (part.to && part.to !== part.f) last.frequency.exponentialRampToValueAtTime(part.to * rate, end);
    source.connect(last);
    source.start(start, Math.random() * (noise.duration - 0.1));
  } else {
    source = context.createOscillator();
    source.type = part.w;
    source.frequency.setValueAtTime(part.f * rate, start);
    if (part.to && part.to !== part.f) source.frequency.exponentialRampToValueAtTime(part.to * rate, end);
    last = source;
    if (part.vib) {
      const wobble = context.createOscillator();
      const depth = context.createGain();
      wobble.frequency.value = part.vib[0];
      depth.gain.value = part.vib[1];
      wobble.connect(depth).connect(source.frequency);
      wobble.start(start);
      wobble.stop(end + 0.02);
    }
    if (part.lp) {
      last = context.createBiquadFilter();
      last.type = "lowpass";
      last.frequency.value = part.lp;
      source.connect(last);
    }
    source.start(start);
  }
  source.stop(end + 0.02);
  last.connect(envelope).connect(out);
  return source;
}

export function makeNoise(context, seconds = 2) {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function renderSound(context, noise, out, parts, { when = context.currentTime, loud = 1, rate = 1 } = {}) {
  return parts.map((part) => addPart(context, noise, out, part, when, loud, rate));
}

export function createSound({ enabled = true, levels = {}, onSongs = () => {} } = {}) {
  const volume = { ...LEVELS, ...levels };
  let on = enabled;
  let allowed = false; // the owner has pressed a key
  let context = null;
  let noise = null;
  let bus = null;
  let live = 0;
  let ear = null; // where the owner stands
  let voice = null; // the sentence of the dialogue box, so it can be cut off
  let motor = null;
  let room = null; // the echo: { key, send, out }
  let ducked = false;
  let evening = 0; // how much softer the songs are because it's night, 0–1

  // ---------------------------------------------------------------- the graph

  function build() {
    context = new AudioContext({ latencyHint: "interactive" });
    noise = makeNoise(context);
    const limit = context.createDynamicsCompressor();
    for (const [name, value] of Object.entries({ threshold: -14, ratio: 8, attack: 0.003, release: 0.18 })) limit[name].value = value;
    limit.connect(context.destination);
    bus = {};
    for (const name of Object.keys(BUS)) {
      bus[name] = context.createGain();
      bus[name].gain.value = BUS[name] * volume[name];
      bus[name].connect(limit);
    }
    bus.end = limit;
    mix(); // it may be night already
    hire();
    // the first sentence shouldn't be the one that waits for the browser to get quick at this
    speak(VOICES.mira, voiceOf("mira", "Good morning."));
  }

  // The echo of a place. Another place: the old one dies away, the new one is there at once.
  function enter(key) {
    if (room?.key === key) return;
    if (room?.out) {
      const { send, out } = room;
      glide(send.gain, 0, 0.05);
      setTimeout(() => (send.disconnect(), out.disconnect()), 3500);
    }
    const mine = (room = { key });
    if (!ROOMS[key]) return;
    ask(`room:${key}`, "room", [key, context.sampleRate], (both) => {
      if (room !== mine) return;
      const answer = context.createBuffer(2, both.length / 2, context.sampleRate);
      for (const ear of [0, 1]) answer.copyToChannel(both.subarray((ear * both.length) / 2, ((ear + 1) * both.length) / 2), ear);
      const out = Object.assign(context.createConvolver(), { normalize: false, buffer: answer });
      const send = context.createGain();
      send.gain.value = ROOMS[key].wet;
      for (const name of ["effects", "voices", "air"]) bus[name].connect(send);
      send.connect(out).connect(bus.end);
      Object.assign(room, { send, out });
    });
  }

  // Ready to play now? Makes the graph on the first allowed sound.
  function ready() {
    if (!on || !allowed || document.hidden || typeof AudioContext === "undefined") return false;
    try {
      if (!context) build();
      if (context.state === "suspended") void context.resume();
      return true;
    } catch {
      on = false; // no sound device: the game goes on without it
      return false;
    }
  }

  function settle() {
    const quiet = !on || document.hidden;
    if (context) void (quiet ? context.suspend() : context.resume());
    music.pause(quiet);
  }
  const hidden = () => settle();
  document.addEventListener("visibilitychange", hidden);

  const glide = (param, value, time = 0.05) => param.setTargetAtTime(value, context.currentTime, time);
  function mix() {
    if (!context) return;
    for (const name of Object.keys(BUS)) glide(bus[name].gain, BUS[name] * volume[name] * (ducked && (name === "music" || name === "air") ? 0.45 : 1) * (name === "music" ? 1 - 0.28 * evening : 1), 0.12);
  }

  // ---------------------------------------------------------------- one sound

  // How loud and from which side the owner hears it; null: not at all. at: where in the city it happens; without it, it's the
  // owner's own.
  function heard(at, loud, side = 0) {
    if (!at || !ear) return live > MOST * 2 || loud < 0.01 ? null : { gain: loud, side };
    const far = Math.hypot(at.x - ear.x, at.y - ear.y);
    if (far > HEAR || live > MOST) return null;
    const gain = loud * (1 - far / HEAR) ** 1.5;
    return gain < 0.01 ? null : { gain, side: Math.max(-0.85, Math.min(0.85, (at.x - ear.x) / 260)) };
  }
  // The way out of one sound: its loudness, its side, its volume.
  function way(name, { gain, side }) {
    const out = context.createGain();
    out.gain.value = gain;
    if (side && context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = side;
      out.connect(pan).connect(bus[name]);
    } else out.connect(bus[name]);
    return out;
  }
  function count(source) {
    live += 1;
    source.addEventListener("ended", () => (live -= 1), { once: true });
  }

  function start(parts, name, { at = null, loud = 1, rate = 1, side = 0 } = {}) {
    if (!parts?.length || !ready()) return null;
    const how = heard(at, loud, side);
    if (!how) return null;
    const out = way(name, { gain: 1, side: how.side });
    for (const source of renderSound(context, noise, out, parts, { loud: how.gain, rate, when: context.currentTime + 0.005 })) count(source);
    return out;
  }

  // Samples into the graph, once.
  function sound(buffer, name, how, { rate = 1, after = 0 } = {}) {
    const source = Object.assign(context.createBufferSource(), { buffer });
    source.playbackRate.value = rate;
    const out = way(name, how);
    source.connect(out);
    count(source);
    source.start(context.currentTime + after);
    return out;
  }

  // Computed sounds, kept once they're made.
  const made = new Map();
  const toBuffer = (samples) => {
    const buffer = context.createBuffer(1, Math.max(1, samples.length), RATE);
    buffer.copyToChannel(samples, 0);
    return buffer;
  };
  function bufferOf(key, make) {
    if (!made.has(key)) made.set(key, toBuffer(make()));
    return made.get(key);
  }
  // What takes longer than a frame should wait for is computed by a worker. Without one: here, a piece every few frames.
  const asked = new Map(); // key → { what, args, then }
  let helper = null;
  let pause = 0;
  function hire() {
    try {
      helper = new Worker(new URL("./sound-worker.js", import.meta.url), { type: "module" });
      helper.onmessage = ({ data }) => arrived(data.key, data.samples);
      helper.onerror = () => (helper = null); // what was asked of it is still in the list
    } catch {
      helper = null;
    }
  }
  function ask(key, what, args, then = null) {
    if (made.has(key)) return void then?.(made.get(key));
    if (asked.has(key)) return void (then && asked.get(key).then.push(then));
    asked.set(key, { what, args, then: then ? [then] : [] });
    helper?.postMessage({ key, what, args });
  }
  function arrived(key, samples) {
    const { then } = asked.get(key) ?? {};
    if (!then) return; // for a place that's been left
    asked.delete(key);
    made.set(key, key.startsWith("room:") ? samples : toBuffer(samples));
    for (const use of then) use(made.get(key));
  }
  function work() {
    if (helper || !asked.size || (pause -= 1) > 0) return;
    pause = 3;
    // somebody waits for it: first
    const [key, { what, args }] = [...asked].find(([, one]) => one.then.length) ?? [...asked][0];
    arrived(key, makeSound(what, args));
  }

  // An effect by its name (EFFECTS). A computed one comes in variations, never the same twice in a row.
  const lastOnes = {};
  function play(name, { bus: to = "effects", ...options } = {}) {
    const effect = EFFECTS[name];
    if (!effect || Array.isArray(effect)) return start(effect, to, options);
    const hear = () => (ready() ? heard(options.at, options.loud ?? 1, options.side) : null);
    if (!hear()) return null;
    let variant = Math.floor(Math.random() * effect.n);
    if (variant === lastOnes[name]) variant = (variant + 1) % effect.n;
    lastOnes[name] = variant;
    const rate = (options.rate ?? 1) * (0.97 + Math.random() * 0.06);
    ask(`fx:${name}:${variant}`, "effect", [name, variant], (buffer) => {
      const how = hear();
      if (how) sound(buffer, to, how, { rate });
    });
    return null;
  }

  // A foot comes down. gait: "walk", "run" or "heavy" (something in the hands); foot: 0 left, 1 right; soft: 0–1.
  const lastSteps = {};
  function step(ground, { gait = "walk", foot = 0, soft = 1 } = {}) {
    if (!ready()) return;
    const kind = `${ground}:${gait}`;
    const variant = nextVariant((lastSteps[kind] ??= []));
    const how = { gain: STEP * soft * (0.88 + Math.random() * 0.24), side: foot ? 0.13 : -0.13 };
    sound(bufferOf(`step:${kind}:${variant}`, () => makeStep(ground, variant, gait)), "effects", how, { rate: (foot ? 1.025 : 0.975) * (0.97 + Math.random() * 0.06) });
  }

  // A hoof, a paw, an iron leg, a wheel over a joint. n: the how-manieth of this moment.
  function fall(foot, ground, loud, n) {
    const kind = `${foot}:${ground}`;
    const variant = nextVariant((lastSteps[kind] ??= []));
    motor.foot = 1 - (motor.foot ?? 0);
    const how = { gain: STEP * loud * (0.85 + Math.random() * 0.3), side: motor.foot ? 0.2 : -0.2 };
    sound(bufferOf(`fall:${kind}:${variant}`, () => makeFall(foot, ground, variant)), "effects", how, { rate: 0.96 + Math.random() * 0.08, after: n * 0.028 });
  }

  // Somebody says something. In the dialogue box (box: true) it lasts as long as the letters are typed.
  // who: a robot's key, or a townsperson's own voice (folkVoice).
  function talk(who, sentence, { at = null, box = false, letters = 70, loud = 1 } = {}) {
    if (box) hush();
    if (!ready()) return;
    const how = heard(at, loud);
    const voiceOfThem = typeof who === "string" ? VOICES[who] : who;
    const said = how && voiceOf(voiceOfThem, sentence, { most: box ? Math.max(0.2, String(sentence).length / letters) : 1.6 });
    if (!said?.length) return;
    const out = sound(toBuffer(speak(voiceOfThem, said)), "voices", how);
    if (box) voice = out;
  }
  function hush() {
    if (voice && context) glide(voice.gain, 0, 0.015);
    voice = null;
  }

  // ---------------------------------------------------------------- engines

  const LOOPS = 8; // four speeds, pulling and let go
  const loopKey = (engine, i) => `engine:${engine.name}:${i}`;
  const askLoop = (kind, biome, i, then) => ask(loopKey(engineFor(kind, biome), i), "loop", [kind, biome, i], then);

  // The engines of this place are computed ahead, the owner's own first, so getting on never makes the game wait. What belongs
  // to the place before is thrown away.
  let garage = null;
  function warmUp(biome) {
    if (garage === biome) return;
    garage = biome;
    asked.clear();
    const kinds = ["bike", "hauler", ...ridesOf(biome)].filter((kind) => hasLoop(engineFor(kind, biome)));
    const wanted = new Set([...kinds.map((kind) => engineFor(kind, biome)), motor?.engine].map((engine) => engine && `engine:${engine.name}:`));
    for (const key of made.keys()) if (/^(fx|fall|murmur):/.test(key) || (key.startsWith("engine:") && !wanted.has(key.replace(/\d+$/, "")))) made.delete(key);
    for (const kind of kinds) for (let i = 0; i < LOOPS; i += 1) askLoop(kind, biome, i);
  }

  // What's ridden this moment. now: { kind: "bike", "hauler", one of RIDES or of a journey's engines, biome, ground, pushing,
  // boost, speed (1 = its usual top), load: 0–1 } | null. Also, when there are any: gait and steps (a vehicle that counts its own
  // feet), air (0–1: how much of it is outside; none, and only the hull carries the sound), phase (a rocket's).
  function drive(now, dt = 0) {
    const engine = now && engineFor(now.kind, now.biome);
    if (motor && motor.engine !== engine) {
      switchOff(motor);
      motor = null;
    }
    if (!now || !ready()) return;
    if (!motor) {
      // the recordings that are still missing: the starter turns meanwhile
      const missing = hasLoop(engine) ? Array.from({ length: LOOPS }, (_, i) => i).filter((i) => !made.has(loopKey(engine, i))) : [];
      for (const i of missing) if (!asked.get(loopKey(engine, i))?.then.length) askLoop(now.kind, now.biome, i, () => {});
      if (missing.length) return;
      motor = startMotor(now.kind, engine);
    }
    const pushing = now.phase ? ["burn", "land"].includes(now.phase) : now.pushing;
    const e = (motor.state = stepEngine(engine, motor.state, { ...now, pushing }, dt));
    for (const [i, { g, rate }] of mixLoops(engine, e.rpm, e.pull).entries()) {
      glide(motor.loops[i].gain.gain, g, 0.02);
      glide(motor.loops[i].source.playbackRate, Math.max(0.05, rate), 0.018);
    }
    const s = Math.min(1.4, e.speed);
    if (motor.loops.length) {
      const revs = engine.rush || engine.steam ? (e.rpm - engine.idle) / (engine.red - engine.idle) : e.rpm / engine.red;
      const [least, more, open] = isElectric(engine) ? [0.16, 0.8, 0.2] : engine.rush || engine.steam ? [0.25, 0.5, 0.25] : [0.36, 0.34, 0.3];
      const loud = least + (isElectric(engine) ? 0.62 * Math.min(1, revs * 1.3) : more * Math.min(1, revs)) + open * e.pull;
      const outside = Math.max(0, Math.min(1, now.air ?? 1));
      glide(motor.out.gain, (engine.g ?? ENGINE[now.kind] * (isElectric(engine) ? 0.62 : 1)) * loud * (0.35 + 0.65 * outside), 0.03);
      glide(motor.hull.frequency, 170 * 90 ** outside, 0.25);
    }
    roll(engine, now, e, s);
    for (let i = 0; i < e.falls; i += 1) fall(engine.legs.foot, now.ground, engine.legs.foot === "joint" ? 0.4 + 0.5 * s : 0.62 + 0.4 * Math.min(1, s), i);
    for (const event of e.events) {
      if (event === "pop") play("pop", { loud: 0.22 + Math.random() * 0.2, rate: 0.8 + Math.random() * 0.5 });
      else if (event !== "catch") play("shift", { loud: now.kind === "hauler" ? 0.36 : 0.2, rate: now.kind === "hauler" ? 0.62 : 1.1 });
    }
    // what's loose on it: more often when it's fast. The trailer: louder when it's loaded
    const [loose, often, loud, rate] = engine.rattle ?? (now.kind === "hauler" ? ["rattle", 9, 0.16 + (now.load ?? 0) * 0.3, 1] : []);
    if (loose && s > 0.08 && Math.random() < dt * often * (0.2 + s)) play(loose, { loud, rate: rate * (0.8 + Math.random() * 0.5) });
    if (engine.on === "water" && s > 0.35 && Math.random() < dt * (0.6 + s * 2)) play("slap", { loud: 0.16 + 0.2 * s, rate: 0.8 + Math.random() * 0.5 });
    now.phase || motor.extras.forEach((one) => nowAndThen(one, dt, 1, "effects"));
  }

  // The wheels on what's under them, more when it brakes hard; runners; the wind past it; the water along the hull.
  function roll(engine, now, e, s) {
    const [hz, rough] = ROLL[engine.on === "water" ? "water" : now.ground] ?? ROLL.stone;
    const flies = engine.on === "air" || engine.on === "rail" || engine.air > 0.5;
    const much = flies ? 0 : engine.on === "water" ? 0.09 : engine.slides ? 0.1 * engine.slides : engine.legs ? 0 : now.kind === "hauler" ? 0.1 : 0.075;
    glide(motor.tone.frequency, hz * (0.6 + s * 0.6), 0.06);
    glide(motor.road.gain, rough * s * much * (e.gain < -2.2 && s > 0.15 ? 2.4 : 1), 0.05);
    glide(motor.wind.gain, now.air === 0 || now.kind === "hauler" ? 0 : s * s * (engine.on === "air" ? 0.045 : engine.on === "water" ? 0.05 : engine.on === "rail" ? 0 : 0.035), 0.12);
  }

  function startMotor(kind, engine) {
    const out = context.createGain();
    out.gain.value = 0;
    const hull = Object.assign(context.createBiquadFilter(), { type: "lowpass" });
    hull.frequency.value = 15000;
    out.connect(hull).connect(bus.effects);
    const loops = Array.from({ length: hasLoop(engine) ? LOOPS : 0 }, (_, i) => {
      const source = Object.assign(context.createBufferSource(), { buffer: made.get(loopKey(engine, i)), loop: true });
      const gain = context.createGain();
      gain.gain.value = 0;
      source.playbackRate.value = 0.2;
      source.connect(gain).connect(out);
      source.start(0, Math.random() * source.buffer.duration);
      return { source, gain };
    });
    const rush = Object.assign(context.createBufferSource(), { buffer: noise, loop: true });
    const through = (type, hz, q) => {
      const filter = Object.assign(context.createBiquadFilter(), { type });
      filter.frequency.value = hz;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = 0;
      rush.connect(filter).connect(gain).connect(bus.effects);
      return [filter.frequency, gain];
    };
    const [frequency, road] = through("bandpass", 700, 0.7);
    const [, wind] = through("bandpass", 1500, 0.5);
    rush.start();
    return { kind, engine, out, hull, loops, road, wind, tone: { frequency }, rush, state: newEngine(), extras: (engine.now ?? []).map(timer) };
  }

  // The key is turned: the engine runs down, the wheels are already still.
  function switchOff({ engine, loops, out, road, wind, rush, state }) {
    const electric = isElectric(engine);
    const speeds = loopSpeeds(engine);
    for (const [i, { source }] of loops.entries()) glide(source.playbackRate, Math.min(0.3, (state.rpm * 0.3) / speeds[i >> 1]), electric ? 0.25 : 0.16);
    glide(out.gain, 0, electric ? 0.16 : 0.13);
    glide(road.gain, 0, 0.05);
    glide(wind.gain, 0, 0.05);
    for (const node of [rush, ...loops.map((l) => l.source)]) node.stop(context.currentTime + 1.4);
  }

  // ---------------------------------------------------------------- the air

  // Something heard now and then: [sound, from, to (seconds between), loudness].
  const timer = ([what, from, to, loud]) => ({ what, from, to, loud, left: from * (0.3 + Math.random()) });
  function nowAndThen(one, dt, g, to) {
    one.left -= dt;
    if (one.left > 0) return;
    one.left = one.from + Math.random() * (one.to - one.from);
    const how = { loud: one.loud * g * (0.6 + Math.random() * 0.4), rate: one.to - one.from < 1 ? 1 : 0.94 + Math.random() * 0.12, side: Math.random() * 1.4 - 0.7 };
    if (typeof one.what === "string") play(one.what, { ...how, bus: to });
    else start(one.what, to, how);
  }

  // A gain that comes and goes by itself. sway: [times a second, how much].
  function breathing(g, [often, much] = [0, 0], sources) {
    const gain = context.createGain();
    gain.gain.value = g * (1 - much / 2);
    if (much) {
      const swell = context.createOscillator();
      const depth = context.createGain();
      swell.frequency.value = often;
      depth.gain.value = (g * much) / 2;
      swell.connect(depth).connect(gain.gain);
      swell.start();
      sources.push(swell);
    }
    return gain;
  }

  function startLayer(key, recipe) {
    const out = context.createGain();
    out.gain.value = 0;
    out.connect(bus.air);
    const sources = [];
    const filter = (type, f, q = 0.7) => {
      const node = Object.assign(context.createBiquadFilter(), { type });
      node.frequency.value = f;
      node.Q.value = q;
      return node;
    };
    for (const [i, w] of (recipe.wind ?? []).entries()) {
      const source = Object.assign(context.createBufferSource(), { buffer: noise, loop: true });
      source.playbackRate.value = 0.8 + (i % 4) * 0.13;
      source.connect(filter(w.n, w.f, w.q)).connect(breathing(w.g, w.sway, sources)).connect(out);
      source.start(0, Math.random());
      sources.push(source);
    }
    for (const h of recipe.hum ?? []) {
      const source = context.createOscillator();
      source.type = h.w;
      source.frequency.value = h.f;
      (h.lp ? source.connect(filter("lowpass", h.lp)) : source).connect(breathing(h.g, h.sway, sources)).connect(out);
      source.start();
      sources.push(source);
    }
    const layer = { key, out, sources, now: (recipe.now ?? []).map(timer) };
    if (recipe.murmur) {
      const biome = key.split(":")[1] ?? key;
      ask(`murmur:${biome}`, "murmur", [biome], (buffer) => {
        if (layers.get(key) !== layer) return;
        const source = Object.assign(context.createBufferSource(), { buffer, loop: true });
        const gain = context.createGain();
        gain.gain.value = recipe.murmur;
        source.connect(filter("lowpass", 1250, 0.4)).connect(gain).connect(out);
        source.start(0, Math.random() * buffer.duration);
        sources.push(source);
      });
    }
    return layer;
  }

  // The air here: every layer comes and goes softly.
  const layers = new Map();
  function blow(wanted, dt) {
    for (const [key, layer] of layers) {
      if (wanted.some((one) => one.key === key)) continue;
      glide(layer.out.gain, 0, 0.6);
      for (const node of layer.sources) node.stop(context.currentTime + 4);
      layers.delete(key);
    }
    for (const { key, recipe, g } of wanted) {
      if (!layers.has(key)) layers.set(key, startLayer(key, recipe));
      const layer = layers.get(key);
      if (layer.g !== g) glide(layer.out.gain, g, 0.8);
      layer.g = g;
      for (const one of layer.now) nowAndThen(one, dt, g, "air");
    }
  }

  // What's near the owner, looked up a few times a second.
  let near = {};
  let look = 0;
  function surroundings(dt, world, given) {
    if (given) near = given;
    else if (!world || !ear) near = {};
    else if ((look -= dt) <= 0 || near.world !== world) {
      look = LOOK;
      near = { ...airMix(world, ear.x, ear.y) };
      Object.defineProperty(near, "world", { value: world });
    }
    return near;
  }

  // The clock passes seven: the bell. Only while the owner is there: whoever comes in later, or lets the night go by in one
  // step, doesn't get what they missed.
  let clock = null; // { biome, time } of the last look
  function strikes(biome, time, world, there) {
    const before = clock?.biome === biome ? clock.time : null;
    clock = there && time ? { biome, time } : null;
    for (const { name, from, loud } of clock ? momentsBetween(biome, before, time) : []) {
      if (name === "newday") play(name, { loud: 0.7 });
      else play(name, { ...over(world, from), loud: loud * over(world, from).loud, bus: "air", rate: 1 });
    }
  }
  // From which side something over the roofs comes, and how loud: always heard, more when it's near.
  function over(world, kind) {
    const spots = kind && ear ? (world?.spots ?? []).filter((spot) => spot.kind === kind) : [];
    const [near] = spots.map(({ x, y, w = 0, h = 0 }) => ({ dx: x + w / 2 - ear.x, far: Math.hypot(x + w / 2 - ear.x, y + h / 2 - ear.y) })).sort((a, b) => a.far - b.far);
    if (!near) return { loud: BELL.loud * BELL.far, side: 0 };
    return { loud: BELL.loud * (BELL.far + (1 - BELL.far) * Math.min(1, BELL.near / Math.max(1, near.far))), side: Math.max(-0.7, Math.min(0.7, near.dx / 600)) };
  }

  // ---------------------------------------------------------------- the songs

  const music = (() => {
    let files = [];
    let playing = null; // { file, moment, element, gain, ending }
    let last = null;
    let rest = 0;
    let wanted = null;
    let since = 0;

    function begin(moment, fade) {
      const file = nextSong(files, moment, last);
      if (!file) return false;
      const element = new Audio(`/music/${file}`);
      const gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(element).connect(gain).connect(bus.music);
      const song = { file, moment: songOf(file).moment, element, gain, ending: false };
      element.addEventListener("ended", () => song === playing && finish());
      element.addEventListener("error", () => {
        files = files.filter((f) => f !== file); // can't be played here: the others still can
        if (song === playing) playing = null;
      });
      element.play().then(() => glide(gain.gain, 1, fade / 3), () => song === playing && (playing = null));
      playing = song;
      last = file;
      return true;
    }
    function fadeOut(song, seconds) {
      if (!song) return;
      song.ending = true;
      glide(song.gain.gain, 0, seconds / 4);
      setTimeout(() => {
        song.element.pause();
        song.element.removeAttribute("src");
        song.gain.disconnect();
      }, seconds * 1000 + 400);
    }
    function finish() {
      playing = null;
      rest = restBefore(files, wanted ?? "", Math.random, evening); // the city alone for a while
    }

    // moment: "title", "finale", "journey" or "<environment>-<calm|work>"; dark: 0–1. Called every frame.
    function follow(asked, dt, dark) {
      let moment = momentHere(asked, near, playing?.moment === "neon-city" || wanted === "neon-city" ? "neon-city" : null, dark);
      if (moment === "journey" && !fittingSongs(files, moment).length) moment = wanted ?? moment; // the song that plays comes along
      if (moment !== wanted) {
        if (wanted === "title") rest = 0;
        wanted = moment;
        since = 0;
      } else since += dt;
      if (!files.length || !ready()) return;
      const { element } = playing ?? {};
      if (playing?.moment === "finale" && !(element.duration - element.currentTime <= SONG.out)) return; // to its end
      if (playing && !playing.ending && element.duration - element.currentTime < SONG.out) {
        fadeOut(playing, SONG.out);
        finish();
        return;
      }
      if (playing) {
        const better = playing.moment !== moment && files.some((f) => songOf(f)?.moment === moment);
        const elsewhere = playing.moment.split("-")[0] !== moment.split("-")[0] && !fittingSongs(files, moment).some((song) => song.file === playing.file);
        // the title gives way at once; the crew starting or stopping work has to last a little first
        if ((better && (elsewhere || since > SONG.settle)) || (elsewhere && !better)) {
          fadeOut(playing, SONG.cross);
          playing = null;
          if (!begin(moment, SONG.cross)) rest = 0;
        }
        return;
      }
      rest -= dt;
      if (rest <= 0 && !begin(moment, SONG.in)) rest = 5;
    }

    return {
      follow,
      pause(quiet) {
        if (!playing) return;
        if (quiet) playing.element.pause();
        else void playing.element.play().catch(() => {});
      },
      finale() {
        if (!files.some((f) => songOf(f)?.moment === "finale") || !ready()) return;
        fadeOut(playing, 1);
        playing = null;
        begin("finale", 0.6);
      },
      use(list) {
        files = list.filter((f) => songOf(f));
        onSongs(files);
      },
      state: () => ({ files, playing: playing?.file ?? null, moment: playing?.moment ?? null, rest, wanted }),
    };
  })();

  return {
    play,
    step,
    talk,
    hush,
    drive,
    music,
    // Once a frame: who hears it, where, and what's going on there. world: what's near is read from it (or give near, the
    // weights of airMix, yourself). way: on a journey, the kind of way: then only that is heard. time: world.time ({ hour, dark,
    // day }); without it, it's an ordinary day.
    update(dt, { listener = null, biome = null, moment = null, quiet = false, world = null, near: given = null, way: journey = null, time = null } = {}) {
      ear = listener;
      // the title has its own song, and the night city is loud at night
      const dark = moment === "title" || !Number.isFinite(time?.dark) ? 0 : time.dark;
      const softer = String(biome).startsWith("neon") ? 0 : Math.round(dark * 50) / 50;
      if (softer !== evening) {
        evening = softer;
        mix();
      }
      if (quiet !== ducked) {
        ducked = quiet;
        mix();
      }
      if (typeof biome === "number" && ready()) blow([], dt); // a journey that only says how much air there is
      if (typeof biome === "string" && ready()) {
        warmUp(biome);
        enter(journey ? ROOM_OF_WAY[journey] ?? "none" : biome);
        blow(air(biome, journey ? {} : surroundings(dt, world, given), journey, time), dt);
        strikes(biome, time, world, !journey && moment !== "title");
        work();
      }
      if (moment) music.follow(moment, dt, dark);
    },
    // Has to be called from a key press or a click.
    allow() {
      allowed = true;
      if (ready()) settle();
    },
    isOn: () => on,
    set(value) {
      on = Boolean(value);
      settle();
      if (on) ready();
    },
    levels: () => ({ ...volume }),
    setLevel(name, value) {
      if (!(name in LEVELS)) return;
      volume[name] = Math.max(0, Math.min(1, Number(value) || 0));
      mix();
    },
    state: () => ({ on, allowed, context: context?.state ?? null, live, motor: motor?.kind ?? null, engine: motor && { name: motor.engine.name, rpm: Math.round(motor.state.rpm), gear: motor.state.gear, pull: Number(motor.state.pull.toFixed(2)) }, air: [...layers.values()].map(({ key, g }) => `${key} ${g}`), room: room?.key ?? null, asked: asked.size, song: music.state() }),
    stop() {
      document.removeEventListener("visibilitychange", hidden);
      void context?.close();
    },
  };
}
