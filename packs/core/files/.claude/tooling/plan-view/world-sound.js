// Loxper world: plays what sound-recipes.js describes and sound-synth.js computes. Four volumes (effects, voices, the
// environment's air, music), all through one limiter. Nothing exists before the owner's first key press (browsers don't
// allow it), and everything stops while the page is hidden or the sound is off. The songs are the owner's own files;
// without any, there's the air.

import { AIR, EFFECTS, nextSong, restBefore, songOf, voiceOf } from "./sound-recipes.js";
import { RATE, ROLL, engineFor, isElectric, loopSpeeds, makeLoop, makeStep, mixLoops, newEngine, nextVariant, stepEngine } from "./sound-synth.js";

export const LEVELS = { effects: 0.8, voices: 0.7, air: 0.6, music: 0.6 };
// What a volume of 1 means. Finished songs are mastered loud, so they are taken down the most: what the owner does and what
// the crew says is always heard over them.
const BUS = { effects: 0.9, voices: 0.8, air: 0.6, music: 0.26 };
const HEAR = 330; // px: how far a sound in the city reaches
const MOST = 70; // parts at once; beyond it only what the owner does is heard
const SONG = { in: 2.5, cross: 4, out: 3.5, settle: 12 }; // seconds
const QUIET = 0.0001;
const STEP = 0.4; // a footstep's loudness
const ENGINE = { bike: 0.3, hauler: 0.32 }; // an engine pulling at full revs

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
  let air = null;
  let ducked = false;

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
    for (const name of Object.keys(BUS)) glide(bus[name].gain, BUS[name] * volume[name] * (ducked && (name === "music" || name === "air") ? 0.45 : 1), 0.12);
  }

  // ---------------------------------------------------------------- one sound

  // at: where in the city it happens (then it's softer and to the side); without it, it's the owner's own.
  function start(parts, name, { at = null, loud = 1, rate = 1 } = {}) {
    if (!parts?.length || !ready()) return null;
    let gain = loud;
    let side = 0;
    if (at && ear) {
      const far = Math.hypot(at.x - ear.x, at.y - ear.y);
      if (far > HEAR || live > MOST) return null;
      gain *= (1 - far / HEAR) ** 1.5;
      side = Math.max(-0.85, Math.min(0.85, (at.x - ear.x) / 260));
    }
    if (live > MOST * 2 || gain < 0.01) return null;
    const out = context.createGain();
    if (side && context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = side;
      out.connect(pan).connect(bus[name]);
    } else out.connect(bus[name]);
    for (const source of renderSound(context, noise, out, parts, { loud: gain, rate, when: context.currentTime + 0.005 })) {
      live += 1;
      source.addEventListener("ended", () => (live -= 1), { once: true });
    }
    return out;
  }

  const play = (name, options) => start(EFFECTS[name], "effects", options);

  // A computed sound, kept once it's made.
  const made = new Map();
  function bufferOf(key, make) {
    if (!made.has(key)) {
      const samples = make();
      const buffer = context.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      made.set(key, buffer);
    }
    return made.get(key);
  }

  // A foot comes down. gait: "walk", "run" or "heavy" (something in the hands); foot: 0 left, 1 right; soft: 0–1.
  const lastSteps = {};
  function step(ground, { gait = "walk", foot = 0, soft = 1 } = {}) {
    if (!ready()) return;
    const kind = `${ground}:${gait}`;
    const variant = nextVariant((lastSteps[kind] ??= []));
    const source = context.createBufferSource();
    source.buffer = bufferOf(`step:${kind}:${variant}`, () => makeStep(ground, variant, gait));
    source.playbackRate.value = (foot ? 1.025 : 0.975) * (0.97 + Math.random() * 0.06);
    const gain = context.createGain();
    gain.gain.value = STEP * soft * (0.88 + Math.random() * 0.24);
    const pan = context.createStereoPanner?.();
    if (pan) {
      pan.pan.value = foot ? 0.13 : -0.13;
      source.connect(gain).connect(pan).connect(bus.effects);
    } else source.connect(gain).connect(bus.effects);
    live += 1;
    source.addEventListener("ended", () => (live -= 1), { once: true });
    source.start();
  }

  // A robot says something. In the dialogue box (box: true) it lasts as long as the letters are typed.
  // who: a robot's key, or a townsperson's own voice (folkVoice).
  function talk(who, sentence, { at = null, box = false, letters = 70, loud = 1 } = {}) {
    const notes = voiceOf(who, sentence, { most: box ? Math.max(0.2, String(sentence).length / letters) : 1.5 });
    if (box) hush();
    const out = start(notes.map((n) => ({ ...n, a: 0.008 })), "voices", { at, loud });
    if (box) voice = out;
  }
  function hush() {
    if (voice && context) glide(voice.gain, 0, 0.015);
    voice = null;
  }

  // ---------------------------------------------------------------- engines

  const LOOPS = 8; // four speeds, pulling and let go
  const loopKey = (engine, i) => `engine:${engine.name}:${i}`;
  const loopOf = (engine, i) => bufferOf(loopKey(engine, i), () => makeLoop(engine, i >> 1, i % 2 === 0));

  // The two engines of this environment are computed one piece a frame, so getting on never makes the game wait.
  let garage = null;
  function warmUp(biome) {
    if (garage?.biome !== biome) {
      for (const key of made.keys()) if (key.startsWith("engine:")) made.delete(key);
      garage = { biome, left: ["bike", "hauler"].flatMap((kind) => Array.from({ length: LOOPS }, (_, i) => [engineFor(kind, biome), i])) };
    }
    const next = garage.left.pop();
    if (next) loopOf(...next);
  }

  // now: { kind: "bike" | "hauler", biome, ground, pushing, boost, speed (1 = its usual top), load: 0–1 } | null
  function drive(now, dt = 0) {
    const engine = now && engineFor(now.kind, now.biome);
    if (motor && motor.engine !== engine) {
      switchOff(motor);
      motor = null;
    }
    if (!now || !ready()) return;
    motor ??= startMotor(now.kind, engine);
    const before = motor.state;
    const e = (motor.state = stepEngine(engine, before, now, dt));
    const revs = e.rpm / engine.red;
    for (const [i, { g, rate }] of mixLoops(engine, e.rpm, e.pull).entries()) {
      glide(motor.loops[i].gain.gain, g, 0.02);
      glide(motor.loops[i].source.playbackRate, Math.max(0.05, rate), 0.018);
    }
    const electric = isElectric(engine);
    const loud = electric ? 0.16 + 0.62 * Math.min(1, revs * 1.3) + 0.2 * e.pull : 0.36 + 0.34 * Math.min(1, revs) + 0.3 * e.pull;
    glide(motor.out.gain, ENGINE[now.kind] * loud * (electric ? 0.62 : 1), 0.03);
    // the tyres on what's under them, more when it brakes hard; the wind past a fast bike
    const [hz, rough] = ROLL[now.ground] ?? ROLL.stone;
    const s = Math.min(1.4, e.speed);
    glide(motor.tone.frequency, hz * (0.6 + s * 0.6), 0.06);
    glide(motor.road.gain, engine.air > 0.5 ? 0 : rough * s * (now.kind === "hauler" ? 0.1 : 0.075) * (e.gain < -2.2 && s > 0.15 ? 2.4 : 1), 0.05);
    glide(motor.wind.gain, now.kind === "bike" ? s * s * 0.035 : 0, 0.12);
    for (const event of e.events) {
      if (event === "pop") start(EFFECTS.pop, "effects", { loud: 0.22 + Math.random() * 0.2, rate: 0.8 + Math.random() * 0.5 });
      else if (event !== "catch") start(EFFECTS.shift, "effects", { loud: now.kind === "hauler" ? 0.36 : 0.2, rate: now.kind === "hauler" ? 0.62 : 1.1 });
    }
    // the trailer: more often when it's fast, louder when it's loaded
    if (now.kind === "hauler" && s > 0.08 && Math.random() < dt * (2 + s * 9)) start(EFFECTS.rattle, "effects", { loud: 0.16 + now.load * 0.3, rate: 0.8 + Math.random() * 0.5 });
  }

  function startMotor(kind, engine) {
    const out = context.createGain();
    out.gain.value = 0;
    out.connect(bus.effects);
    const loops = Array.from({ length: LOOPS }, (_, i) => {
      const source = Object.assign(context.createBufferSource(), { buffer: loopOf(engine, i), loop: true });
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
    return { kind, engine, out, loops, road, wind, tone: { frequency }, rush, state: newEngine() };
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

  function startAir(biome) {
    const recipe = AIR[biome];
    const out = context.createGain();
    out.gain.value = 0;
    out.connect(bus.air);
    glide(out.gain, 1, 0.9);
    const sources = [];
    for (const [i, w] of (recipe?.wind ?? []).entries()) {
      const source = Object.assign(context.createBufferSource(), { buffer: noise, loop: true });
      source.playbackRate.value = 0.8 + i * 0.23;
      const filter = context.createBiquadFilter();
      Object.assign(filter, { type: w.n });
      filter.frequency.value = w.f;
      filter.Q.value = w.q;
      const gain = context.createGain();
      gain.gain.value = w.g * (1 - w.sway[1] / 2);
      const swell = context.createOscillator();
      const depth = context.createGain();
      swell.frequency.value = w.sway[0];
      depth.gain.value = (w.g * w.sway[1]) / 2;
      swell.connect(depth).connect(gain.gain);
      source.connect(filter).connect(gain).connect(out);
      source.start(0, Math.random());
      swell.start();
      sources.push(source, swell);
    }
    for (const h of recipe?.hum ?? []) {
      const source = context.createOscillator();
      source.type = h.w;
      source.frequency.value = h.f;
      const gain = context.createGain();
      gain.gain.value = h.g;
      if (h.lp) {
        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = h.lp;
        source.connect(filter).connect(gain);
      } else source.connect(gain);
      gain.connect(out);
      source.start();
      sources.push(source);
    }
    const now = (recipe?.now ?? []).map(([parts, from, to, loud]) => ({ parts, from, to, loud, left: from * Math.random() }));
    return { biome, out, sources, now };
  }

  function blow(biome, dt) {
    if (!ready()) return;
    if (air?.biome !== biome) {
      if (air) {
        glide(air.out.gain, 0, 0.5);
        for (const node of air.sources) node.stop(context.currentTime + 3);
      }
      air = startAir(biome);
    }
    for (const one of air.now) {
      one.left -= dt;
      if (one.left > 0) continue;
      one.left = one.from + Math.random() * (one.to - one.from);
      start(one.parts, "air", { loud: one.loud * (0.6 + Math.random() * 0.4), rate: one.to - one.from < 1 ? 1 : 0.94 + Math.random() * 0.12 });
    }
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
      rest = restBefore(files, wanted ?? ""); // the city alone for a while
    }

    // moment: "title", "finale" or "<environment>-<calm|work>". Called every frame.
    function follow(moment, dt) {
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
        const elsewhere = playing.moment.split("-")[0] !== moment.split("-")[0];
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
    // Once a frame: who hears it, where, and what's going on there.
    update(dt, { listener = null, biome = null, moment = null, quiet = false } = {}) {
      ear = listener;
      if (quiet !== ducked) {
        ducked = quiet;
        mix();
      }
      if (biome) {
        blow(biome, dt);
        if (on && context?.state === "running") warmUp(biome);
      }
      if (moment) music.follow(moment, dt);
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
    state: () => ({ on, allowed, context: context?.state ?? null, live, motor: motor?.kind ?? null, engine: motor && { name: motor.engine.name, rpm: Math.round(motor.state.rpm), gear: motor.state.gear, pull: Number(motor.state.pull.toFixed(2)) }, air: air?.biome ?? null, song: music.state() }),
    stop() {
      document.removeEventListener("visibilitychange", hidden);
      void context?.close();
    },
  };
}
