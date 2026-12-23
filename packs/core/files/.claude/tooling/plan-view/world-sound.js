// Loxper world: plays what sound-recipes.js describes. Four volumes (effects, voices, the environment's air, music), all
// through one limiter. Nothing exists before the owner's first key press (browsers don't allow it), and everything
// stops while the page is hidden or the sound is off. The songs are the owner's own files; without any, there's the air.

import { AIR, EFFECTS, STEPS, nextSong, songOf, voiceOf } from "./sound-recipes.js";

export const LEVELS = { effects: 0.8, voices: 0.7, air: 0.6, music: 0.6 };
// What a volume of 1 means. Finished songs are mastered loud, so they are taken down the most: what the owner does and what
// the crew says is always heard over them.
const BUS = { effects: 0.9, voices: 0.8, air: 0.6, music: 0.34 };
const HEAR = 330; // px: how far a sound in the city reaches
const MOST = 70; // parts at once; beyond it only what the owner does is heard
const SONG = { in: 2.5, cross: 4, out: 3.5, settle: 12, rest: [10, 26] }; // seconds
const QUIET = 0.0001;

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

  let foot = 0;
  function step(kind, { running = false, carrying = false } = {}) {
    foot += 1;
    start(STEPS[kind], "effects", { loud: (running ? 0.55 : 0.42) * (carrying ? 1.25 : 1), rate: (foot % 2 ? 1 : 0.93) * (0.96 + Math.random() * 0.08) * (carrying ? 0.88 : 1) });
  }

  // A robot says something. In the dialogue box (box: true) it lasts as long as the letters are typed.
  function talk(who, sentence, { at = null, box = false, letters = 70 } = {}) {
    const notes = voiceOf(who, sentence, { most: box ? Math.max(0.2, String(sentence).length / letters) : 1.5 });
    if (box) hush();
    const out = start(notes.map((n) => ({ ...n, a: 0.008 })), "voices", { at });
    if (box) voice = out;
  }
  function hush() {
    if (voice && context) glide(voice.gain, 0, 0.015);
    voice = null;
  }

  // ---------------------------------------------------------------- engines

  // now: { kind: "bike" | "hauler", engine: "petrol" | "electric", speed: 0–1, load: 0–1 } | null
  function drive(now, dt = 0) {
    if (motor && (!now || motor.kind !== now.kind || motor.engine !== now.engine)) {
      const old = motor;
      motor = null;
      glide(old.out.gain, 0, 0.05);
      for (const node of old.sources) node.stop(context.currentTime + 0.4);
    }
    if (!now || !ready()) return;
    motor ??= startMotor(now);
    const s = Math.max(0, Math.min(1.2, now.speed));
    if (now.engine === "electric") {
      const f = now.kind === "bike" ? 150 + s * 430 : 95 + s * 190;
      glide(motor.one.frequency, f, 0.08);
      glide(motor.two.frequency, f * 2.01, 0.08);
      glide(motor.filter.frequency, 500 + s * 1700);
      glide(motor.out.gain, 0.035 + s * 0.07);
      glide(motor.road.gain, s * 0.3);
    } else if (now.kind === "bike") {
      // three gears: the note climbs, drops back a little and climbs again
      const gear = Math.min(2, Math.floor(s * 3));
      const f = 40 + gear * 13 + (s * 3 - gear) * 40;
      glide(motor.one.frequency, f, 0.05);
      glide(motor.two.frequency, f * 0.502, 0.05);
      glide(motor.chop.frequency, 11 + s * 34);
      glide(motor.filter.frequency, 260 + s * 1300);
      glide(motor.out.gain, 0.09 + s * 0.09);
      glide(motor.road.gain, s * 0.12);
    } else {
      const f = 29 + s * 27 - now.load * 3;
      glide(motor.one.frequency, f, 0.09);
      glide(motor.two.frequency, f * 1.49, 0.09);
      glide(motor.chop.frequency, 7.5 + s * 11, 0.09);
      glide(motor.filter.frequency, 210 + s * 480);
      glide(motor.out.gain, 0.12 + s * 0.09);
      glide(motor.road.gain, 0.06 + s * 0.16);
    }
    // the trailer: more often when it's fast, louder when it's loaded
    if (now.kind === "hauler" && s > 0.08 && Math.random() < dt * (2 + s * 9)) start(EFFECTS.rattle, "effects", { loud: 0.2 + now.load * 0.35, rate: 0.8 + Math.random() * 0.5 });
  }

  function startMotor({ kind, engine }) {
    const out = context.createGain();
    out.gain.value = 0;
    out.connect(bus.effects);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300;
    const oscillator = (type) => Object.assign(context.createOscillator(), { type });
    const one = oscillator(engine === "electric" ? "sine" : "sawtooth");
    const two = oscillator(engine === "electric" ? "triangle" : "square");
    const second = context.createGain();
    second.gain.value = engine === "electric" ? 0.25 : 0.45;
    // the strokes of a petrol engine: it gets louder and softer a few times a second
    const beat = context.createGain();
    beat.gain.value = engine === "electric" ? 1 : 0.62;
    const chop = oscillator("triangle");
    const depth = context.createGain();
    depth.gain.value = engine === "electric" ? 0 : kind === "hauler" ? 0.38 : 0.26;
    chop.connect(depth).connect(beat.gain);
    one.connect(filter);
    two.connect(second).connect(filter);
    filter.connect(beat).connect(out);
    // tyres
    const road = context.createGain();
    road.gain.value = 0;
    const tyres = Object.assign(context.createBufferSource(), { buffer: noise, loop: true });
    const soft = context.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = kind === "hauler" ? 380 : 700;
    tyres.connect(soft).connect(road).connect(out);
    const sources = [one, two, chop, tyres];
    for (const node of sources) node.start();
    return { kind, engine, out, filter, one, two, chop, road, sources };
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
      rest = SONG.rest[0] + Math.random() * (SONG.rest[1] - SONG.rest[0]); // the city alone for a while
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
      if (biome) blow(biome, dt);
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
    state: () => ({ on, allowed, context: context?.state ?? null, live, motor: motor?.kind ?? null, air: air?.biome ?? null, song: music.state() }),
    stop() {
      document.removeEventListener("visibilitychange", hidden);
      void context?.close();
    },
  };
}
