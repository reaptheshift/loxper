// The game's screen, sounds and songs: how much of the world a window shows, every sound as data, which song plays
// when, and the server's side of the music folder. How it all sounds is for ears; this keeps it from clicking,
// shouting or falling silent.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { fitView, paintTitle } = await import(join(PV, "world-screen.js"));
const { shortName } = await import(join(PV, "world-hud.js"));
const { AIR, EFFECTS, VOICES, engineOf, folkVoice, footing, nextSong, restBefore, songOf, voiceOf } = await import(join(PV, "sound-recipes.js"));
const synth = await import(join(PV, "sound-synth.js"));
const { newGait, standStill, walkOn } = await import(join(PV, "player-art.js"));
const { SURFACE } = await import(join(PV, "city-kit.js"));
const { gridSurface } = await import(join(PV, "world-art.js"));
const { listSongs, musicFolder, readRange } = await import(join(PV, "game-music.mjs"));
const scratch = mkdtempSync(join(tmpdir(), "loxper-sound-test-"));
const BIOMES = ["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit"];
const started = new Set();
after(() => {
  for (const child of started) child.kill();
  rmSync(scratch, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// ---------------------------------------------------------------- the screen

test("the view fills a window of any shape, in whole pixels", () => {
  const windows = [[1280, 720], [1440, 900], [1920, 1080], [2580, 1080], [3440, 1440], [2880, 1800], [3840, 2160], [700, 1000], [390, 844], [1024, 768], [5120, 1440]];
  for (const [w, h] of windows) {
    const view = fitView(w, h);
    const at = `${w}×${h} → ${JSON.stringify(view)}`;
    assert.ok(Number.isInteger(view.w) && Number.isInteger(view.h) && Number.isInteger(view.scale) && view.scale >= 1, at);
    // it covers the window, by less than one of the game's pixels
    assert.ok(view.w * view.scale >= w && (view.w - 1) * view.scale < w, at);
    assert.ok(view.h * view.scale >= h && (view.h - 1) * view.scale < h, at);
  }
});

test("about as much of the world is seen in every window, and the bars always fit", () => {
  for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [900, 1200]]) {
    const view = fitView(w, h);
    const seen = (view.w * view.h) / (480 * 270);
    assert.ok(seen > 0.55 && seen < 1.8, `${w}×${h}: ${seen.toFixed(2)} of the usual`);
    if (w >= h) assert.ok(view.w >= 420 && view.h >= 228, `${w}×${h} → ${view.w}×${view.h}`);
    else assert.ok(view.w >= 300 && view.h >= 300, `${w}×${h} → ${view.w}×${view.h}`);
  }
});

test("a window too small to be one still gives a view", () => {
  for (const [w, h] of [[0, 0], [1, 1], [200, 90], [NaN, 300].map((v) => v || 0)]) assert.ok(fitView(w, h).w >= 1 && fitView(w, h).h >= 1);
});

test("the title fits a wide, a small and a tall view, with any name", () => {
  for (const [w, h] of [[480, 270], [645, 270], [420, 228], [350, 500], [300, 300]]) {
    for (const title of ["", "Team board", "A project with a name that goes on for much longer than any screen is wide ".repeat(3)]) {
      paintTitle(gridSurface(w, h), { title, build: title && `Building ${title}`, full: true, sound: false }, 1.2);
      paintTitle(gridSurface(w, h), { title, build: "", full: false, sound: true }, 0, true);
    }
  }
});

test("a long name is cut after a whole word", () => {
  assert.equal(shortName("The Nodding Donkey", 18), "The Nodding Donkey");
  assert.equal(shortName("Half Past Something", 18), "Half Past");
  assert.equal(shortName("Salt, Rope & Thunder Company", 13), "Salt, Rope");
  assert.equal(shortName("Donaudampfschifffahrtsgesellschaft", 18), "Donaudampfschifffa");
});

// ---------------------------------------------------------------- the sounds

function checkSound(name, parts, longest) {
  assert.ok(parts.length, `${name}: silent`);
  for (const part of parts) {
    const at = `${name}: ${JSON.stringify(part)}`;
    assert.ok(Boolean(part.w) !== Boolean(part.n), `${at}: a tone or noise`);
    if (part.w) assert.ok(["sine", "square", "triangle", "sawtooth"].includes(part.w), at);
    else assert.ok(["lowpass", "bandpass", "highpass"].includes(part.n), at);
    for (const hz of [part.f, part.to ?? part.f, part.lp ?? 100]) assert.ok(hz >= 20 && hz <= 12000, `${at}: ${hz} Hz`);
    assert.ok(part.d >= 0.015 && (part.at ?? 0) >= 0 && (part.at ?? 0) + part.d <= longest, `${at}: too long or too short`);
    assert.ok(part.g > 0 && part.g <= 1, `${at}: loudness`);
    assert.ok((part.a ?? 0) < part.d, `${at}: starts slower than it lasts`);
  }
}

test("every sound can be played: known waves, frequencies people hear, never too loud or endless", () => {
  for (const [name, parts] of Object.entries(EFFECTS)) checkSound(name, parts, name === "complete" ? 3.5 : 1.7);
});

test("every environment has its own air, and a sound for every surface", () => {
  assert.deepEqual(Object.keys(AIR).sort(), [...BIOMES].sort());
  for (const biome of BIOMES) {
    const { wind, hum, now } = AIR[biome];
    assert.ok(wind.length && now.length >= 2, biome);
    for (const w of wind) assert.ok(w.g > 0 && w.g < 0.5 && w.sway[0] > 0 && w.sway[1] >= 0 && w.sway[1] <= 1, `${biome}: ${JSON.stringify(w)}`);
    for (const h of hum) assert.ok(h.f >= 20 && h.g > 0 && h.g < 0.2, `${biome}: ${JSON.stringify(h)}`);
    for (const [parts, from, to, loud] of now) {
      checkSound(`${biome} now and then`, parts, 2.6);
      assert.ok(from > 0 && to > from && loud > 0 && loud <= 1, biome);
    }
    for (const surface of Object.values(SURFACE)) assert.ok(synth.GROUNDS.includes(footing(biome, surface)) && synth.ROLL[footing(biome, surface)], `${biome}, surface ${surface}`);
    assert.equal(footing(biome, SURFACE.BRIDGE), "wood");
    assert.equal(footing(biome, SURFACE.ROAD, { climbing: true }), "wood");
    assert.ok(["petrol", "electric"].includes(engineOf(biome)));
    assert.ok(EFFECTS[`start-${engineOf(biome)}`] && EFFECTS[`stop-${engineOf(biome)}`]);
    for (const kind of ["bike", "hauler"]) assert.equal(synth.isElectric(synth.engineFor(kind, biome)), engineOf(biome) === "electric", `${biome} ${kind}: the starter and the engine agree`);
  }
  assert.ok(synth.GROUNDS.includes(footing("somewhere new", SURFACE.ROAD)));
});

// ---------------------------------------------------------------- footsteps

const loudest = (samples) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
const rms = (samples) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

test("nine different footsteps for every ground and gait, about as loud as each other, clean at both ends", () => {
  assert.equal(synth.VARIANTS, 9);
  for (const ground of synth.GROUNDS) for (const gait of ["walk", "run", "heavy"]) {
    const steps = Array.from({ length: synth.VARIANTS }, (_, i) => synth.makeStep(ground, i, gait));
    for (const [i, step] of steps.entries()) {
      const at = `${ground}, ${gait}, ${i}`;
      assert.ok(step.every(Number.isFinite), at);
      const peak = loudest(step);
      assert.ok(peak > 0.12 && peak <= 0.9, `${at}: peak ${peak.toFixed(2)}`);
      assert.ok(Math.abs(step[0]) < 0.001 && Math.abs(step.at(-1)) < 0.001, `${at}: clicks`);
      assert.ok(loudest(step.subarray(0, synth.RATE * 0.03)) > peak * 0.3, `${at}: it has to be heard as the foot lands, not later`);
      for (const other of steps.slice(0, i)) assert.ok(rms(step.map((v, k) => v - other[k])) > rms(step) * 0.5, `${at}: the same as another one`);
    }
    assert.deepEqual(synth.makeStep(ground, 3, gait), steps[3]);
  }
});

test("a footstep never comes back within the next four", () => {
  const recent = [];
  const heard = Array.from({ length: 400 }, () => synth.nextVariant(recent));
  for (let i = 1; i < heard.length; i += 1) assert.ok(!heard.slice(Math.max(0, i - 4), i).includes(heard[i]), `step ${i}`);
  assert.equal(new Set(heard).size, synth.VARIANTS);
});

test("every footstep is heard as a foot lands in the picture: left, right, left", () => {
  for (const [how, speed, lands, slowest, fastest] of [["walk", 72, [1, 3], 2.5, 4.5], ["run", 124, [1, 3], 3.5, 5.5], ["carry", 72, [1, 3], 2.5, 4.5], ["climb", 72, [0, 2], 3, 6]]) {
    let gait = newGait();
    const heard = [];
    for (let frame = 0; frame < 600; frame += 1) {
      const before = gait.step;
      gait = walkOn(gait, speed / 60, how);
      if (gait.foot === null) assert.ok(gait.step === before || !lands.includes(gait.step), `${how}: a silent landing`);
      else {
        assert.ok(lands.includes(gait.step) && gait.step !== before, `${how}: a sound on picture ${gait.step}`);
        heard.push(gait.foot);
      }
    }
    heard.forEach((foot, i) => i && assert.notEqual(foot, heard[i - 1], `${how}: the same foot twice`));
    assert.ok(heard.length / 10 > slowest && heard.length / 10 < fastest, `${how}: ${heard.length / 10} steps a second`);
  }
});

test("when you stop, a foot in the air comes down once, and the next walk starts with the other one", () => {
  for (let px = 1; px < 80; px += 3) {
    let gait = newGait();
    let last = null;
    for (let i = 0; i < px; i += 1) {
      gait = walkOn(gait, 1);
      last = gait.foot ?? last;
    }
    const lifted = gait.step % 2 === 1;
    gait = standStill(gait);
    assert.equal(gait.foot !== null, lifted);
    if (lifted) assert.notEqual(gait.foot, last);
    last = gait.foot ?? last;
    gait = standStill(gait);
    assert.equal(gait.foot, null);
    while (gait.foot === null) gait = walkOn(gait, 1);
    if (last !== null) assert.notEqual(gait.foot, last, `after ${px} px`);
  }
});

// ---------------------------------------------------------------- engines

const vehicles = BIOMES.flatMap((biome) => ["bike", "hauler"].map((kind) => [`${biome} ${kind}`, synth.engineFor(kind, biome)]));

test("every vehicle has an engine of its own, and its recordings go around without a click", () => {
  assert.equal(new Set(vehicles.map(([, engine]) => engine.name)).size, 14);
  for (const [name, engine] of vehicles) {
    const speeds = synth.loopSpeeds(engine);
    assert.ok(Math.abs(speeds[0] - engine.idle) < 1e-6 && Math.abs(speeds.at(-1) - engine.red) < 1e-6, name);
    for (const [point, pulling] of [[0, false], [1, true], [3, true], [3, false]]) {
      const loop = synth.makeLoop(engine, point, pulling);
      const at = `${name}, ${point}, ${pulling}`;
      assert.ok(loop.every(Number.isFinite) && loudest(loop) <= 0.91 && rms(loop) > 0.08, at);
      const jumps = Array.from(loop.subarray(1), (v, i) => Math.abs(v - loop[i]));
      assert.ok(Math.abs(loop[0] - loop.at(-1)) <= Math.max(...jumps) * 1.05, `${at}: a seam`);
      if (!synth.isElectric(engine)) {
        const cycles = (loop.length / synth.RATE) * (speeds[point] / 120);
        assert.ok(Math.abs(cycles - Math.round(cycles)) < 0.01, `${at}: ${cycles} cycles`);
      }
    }
  }
});

test("between two recordings the engine is mixed from both, always about as loud", () => {
  for (const [name, engine] of vehicles)
    for (let rpm = engine.idle; rpm <= engine.red; rpm += (engine.red - engine.idle) / 23)
      for (const pull of [0, 0.3, 1]) {
        const mix = synth.mixLoops(engine, rpm, pull);
        const power = mix.reduce((sum, m) => sum + m.g * m.g, 0);
        assert.ok(power > 0.95 && power < 1.05, `${name} at ${Math.round(rpm)}: ${power}`);
        for (const m of mix) if (m.g > 0.01) assert.ok(m.rate > 0.3 && m.rate < 3.2, `${name}: played at ${m.rate}`);
      }
});

// One drive: standing, pulling away to the top, holding it, letting go. speed: 1 = the usual top.
function drive(engine, { seconds = [1.5, 2.5, 1.5, 2.5], load = 0 } = {}) {
  let state = synth.newEngine();
  let speed = 0;
  const log = [];
  const [stand, pull, hold, off] = seconds;
  for (let t = 0; t < stand + pull + hold + off; t += 1 / 60) {
    const pushing = t >= stand && t < stand + pull + hold;
    speed = pushing ? Math.min(1, speed + (1.2 - 0.85 * speed) * 1.6 / 60) : Math.max(0, speed - 1.8 / 60);
    state = synth.stepEngine(engine, state, { pushing, boost: false, speed, load }, 1 / 60, () => 0.5);
    log.push({ t, speed, ...state });
  }
  return { at: (t) => log[Math.min(log.length - 1, Math.round(t * 60))], log };
}

test("an engine starts, idles, revs up, holds, and runs down when you let go", () => {
  for (const [name, engine] of vehicles) {
    const { at, log } = drive(engine);
    assert.ok(log.every((e) => Number.isFinite(e.rpm) && e.rpm >= 0 && e.rpm <= engine.red * 1.03 && e.pull >= 0 && e.pull <= 1), name);
    const [idle, top, held, end] = [at(1.45), at(3), at(5.4), at(7.95)];
    assert.ok(idle.rpm < engine.idle * 1.5 && idle.pull < 0.15, `${name} idles at ${idle.rpm}`);
    assert.ok(held.rpm > engine.red * 0.5, `${name}: ${held.rpm} at speed`);
    assert.ok(top.rpm > idle.rpm * 1.4, name);
    assert.ok(at(1.7).pull > 0.8, `${name}: the throttle opens at once`);
    assert.ok(held.pull > 0.2 && held.pull < 0.6, `${name}: at speed it only holds (${held.pull})`);
    assert.ok(at(5.8).pull < 0.1 && at(6.1).rpm < held.rpm * 0.93, `${name}: letting go is heard`);
    assert.ok(end.rpm < engine.idle * 1.3, `${name}: back to idle (${end.rpm})`);
  }
});

test("gears: the revs drop at every shift up, and it comes back down through them", () => {
  for (const [name, engine] of vehicles) {
    const events = drive(engine).log.flatMap((e, i, all) => e.events.map((event) => ({ event, before: all[i - 1]?.rpm, after: all[Math.min(all.length - 1, i + 9)].rpm })));
    const ups = events.filter((e) => e.event === "shift");
    assert.equal(ups.length, engine.gears ? engine.gears.length - 1 : 0, name);
    assert.equal(events.filter((e) => e.event === "blip").length, ups.length, name);
    for (const up of ups) assert.ok(up.after < up.before * 0.95, `${name}: ${up.before} → ${up.after}`);
    assert.equal(events.filter((e) => e.event === "catch").length, synth.isElectric(engine) ? 0 : 1, name);
    assert.equal(events.some((e) => e.event === "pop"), Boolean(engine.pops), `${name}: it pops when you let go`);
  }
});

test("the sounds the page asks for all exist", () => {
  const page = readFileSync(join(PV, "world.js"), "utf8");
  const moves = readFileSync(join(PV, "world-play.js"), "utf8");
  const quoted = (code) => [...code.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
  const asked = new Set([
    ...[...page.matchAll(/sound\.play\(([^;{)]*)/g)].flatMap((m) => quoted(m[1])),
    ...[...page.matchAll(/soundAt\([^,]+, "([a-z]+)"\)/g)].map((m) => m[1]),
    ...[...moves.matchAll(/\bsound\(([^;]*)/g)].flatMap((m) => quoted(m[1])),
  ]);
  for (const name of ["start", "stop"]) assert.ok(asked.delete(name), name); // these two get the engine's name
  assert.ok(asked.size >= 20, `found only ${[...asked].join(", ")}`);
  assert.deepEqual([...asked].filter((name) => !EFFECTS[name]), []);
});

test("each robot has its own voice, and says the same sentence the same way", () => {
  const sentence = "Three tasks are ready, and one of them is waiting for you.";
  const heard = new Set();
  assert.deepEqual(Object.keys(VOICES).sort(), ["bram", "mendel", "mira", "nixie", "toma"]);
  for (const who of Object.keys(VOICES)) {
    const notes = voiceOf(who, sentence);
    assert.deepEqual(notes, voiceOf(who, sentence));
    checkSound(who, notes, 1.7 + 0.001);
    assert.ok(notes.length >= 6, `${who}: ${notes.length} notes`);
    heard.add(notes.map((n) => `${n.w}${Math.round(n.f)}`).join(" "));
  }
  assert.equal(heard.size, 5);
});

test("townspeople have voices of their own, softer than the crew's", () => {
  const heard = new Set();
  for (let seed = 0; seed < 60; seed += 1) {
    const notes = voiceOf(folkVoice(seed), "Did you see the crane move today?");
    checkSound(`person ${seed}`, notes, 1.8);
    heard.add(notes.map((n) => Math.round(n.f)).join(" "));
  }
  assert.ok(heard.size > 40, `${heard.size} voices`);
});

test("a voice copes with anything: nothing, signs only, Serbian, an endless line", () => {
  for (const nothing of ["", "...", "— !?", null, undefined]) assert.ok(Array.isArray(voiceOf("mira", nothing ?? "")));
  assert.deepEqual(voiceOf("mira", "?!."), []);
  assert.deepEqual(voiceOf("nobody", "Hello"), []);
  assert.ok(voiceOf("bram", "Zadatak je gotov. Šta ćemo dalje? Ђорђе чека.").length > 4);
  const long = voiceOf("nixie", "word ".repeat(5000));
  assert.ok(long.at(-1).at + long.at(-1).d <= 1.7);
  const up = voiceOf("toma", "Ready?").at(-1);
  assert.ok(up.to > up.f, "a question goes up");
});

// ---------------------------------------------------------------- the songs

test("a song is named for when it plays; anything else in the folder is left alone", () => {
  assert.deepEqual(songOf("meadow-calm-1.mp3"), { file: "meadow-calm-1.mp3", moment: "meadow-calm", number: 1 });
  for (const good of ["title-1.mp3", "finale-2.ogg", "orbit-work-12.m4a", "neon-calm-3.opus"]) assert.ok(songOf(good), good);
  for (const bad of ["meadow-1.mp3", "title.mp3", "forest-calm-1.mp3", "Meadow-calm-1.mp3", "meadow-calm-1.wav", "meadow-calm-1.mp3.exe", "../title-1.mp3", "a/title-1.mp3", ".DS_Store", ""]) assert.equal(songOf(bad), null, bad);
});

test("the next song fits the moment, isn't the last one, and falls back within the environment", () => {
  const files = ["title-1.mp3", "neon-calm-1.mp3", "neon-calm-2.mp3", "neon-work-1.mp3", "snow-calm-1.mp3", "notes.txt"];
  for (let i = 0; i < 20; i += 1) {
    assert.match(nextSong(files, "neon-calm"), /^neon-calm-[12]\.mp3$/);
    assert.equal(nextSong(files, "neon-calm", "neon-calm-1.mp3"), "neon-calm-2.mp3");
  }
  assert.equal(nextSong(files, "neon-work", "neon-work-1.mp3"), "neon-work-1.mp3", "the only one plays again");
  assert.equal(nextSong(files, "snow-work"), "snow-calm-1.mp3", "no work song: the calm one");
  assert.equal(nextSong(files, "orbit-calm"), null, "never another environment's");
  assert.equal(nextSong(files, "finale"), null);
  assert.equal(nextSong([], "title"), null);
  assert.equal(nextSong(files, "neon-calm", null, () => 1), "neon-calm-2.mp3", "a random number of 1 is still a song");
});

test("a song that has no other to take turns with stays away longer", () => {
  const files = ["neon-calm-1.mp3", "neon-calm-2.mp3", "neon-work-1.mp3", "snow-calm-1.mp3"];
  assert.deepEqual([restBefore(files, "neon-calm", () => 0), restBefore(files, "neon-calm", () => 1)], [10, 26]);
  assert.deepEqual([restBefore(files, "neon-work", () => 0), restBefore(files, "neon-work", () => 1)], [45, 100]);
  assert.equal(restBefore(files, "snow-work", () => 0), 45, "the calm one stands in, alone");
  assert.equal(restBefore([], "title", () => 0), 45);
});

test("the music folder: the owner's, or the one LOXPER_MUSIC names; missing is just no songs", async () => {
  assert.equal(musicFolder({}), join(homedir(), ".loxper", "music"));
  assert.equal(musicFolder({ LOXPER_MUSIC: scratch }), scratch);
  assert.deepEqual(await listSongs(join(scratch, "not-there")), []);
  const folder = join(scratch, "list");
  mkdirSync(join(folder, "title-3.mp3"), { recursive: true }); // a folder with a song's name
  for (const name of ["meadow-calm-10.mp3", "meadow-calm-2.mp3", "cover.png", "title-1.mp3"]) writeFileSync(join(folder, name), "x");
  assert.deepEqual(await listSongs(folder), ["meadow-calm-2.mp3", "meadow-calm-10.mp3", "title-1.mp3"]);
});

test("which part of a song the browser asks for", () => {
  assert.equal(readRange(undefined, 1000), null);
  assert.deepEqual(readRange("bytes=0-", 1000), { start: 0, end: 999 });
  assert.deepEqual(readRange("bytes=0-1", 1000), { start: 0, end: 1 });
  assert.deepEqual(readRange("bytes=500-5000", 1000), { start: 500, end: 999 });
  assert.deepEqual(readRange("bytes=-200", 1000), { start: 800, end: 999 });
  assert.deepEqual(readRange("bytes=-2000", 1000), { start: 0, end: 999 });
  for (const beyond of ["bytes=1000-", "bytes=5-2", "bytes=-0"]) assert.equal(readRange(beyond, 1000), "bad", beyond);
  for (const odd of ["bytes=0-1,5-9", "items=0-5", "bytes=-", "nonsense"]) assert.equal(readRange(odd, 1000), null, odd);
});

const ask = (port, path, { method = "GET", headers = {} } = {}) =>
  new Promise((resolve, reject) => {
    const request = http.request({ host: "127.0.0.1", port, path, method, headers }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk)).on("end", () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
    });
    request.on("error", reject);
    request.end();
  });

test("the server plays the folder's songs, whole and in parts, and nothing else", async () => {
  const folder = join(scratch, "songs");
  mkdirSync(folder);
  const song = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  writeFileSync(join(folder, "title-1.mp3"), song);
  writeFileSync(join(folder, "diary.txt"), "private");
  writeFileSync(join(scratch, "secret.txt"), "private");
  let linked = true;
  try {
    symlinkSync(join(scratch, "secret.txt"), join(folder, "finale-1.mp3"));
  } catch {
    linked = false; // Windows without the right to make links
  }
  const child = spawn(process.execPath, [join(PV, "server.mjs"), "--example", "--port", String(20000 + Math.floor(Math.random() * 30000))], { env: { ...process.env, LOXPER_MUSIC: folder, LOXPER_BUILDS: join(scratch, "builds") }, stdio: ["ignore", "pipe", "pipe"] });
  started.add(child);
  const port = await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error(`no address: ${out}`)), 8000);
    const read = (data) => {
      out += data;
      const found = /127\.0\.0\.1:(\d+)/.exec(out);
      if (found) (clearTimeout(timer), resolve(Number(found[1])));
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
  });

  const list = JSON.parse((await ask(port, "/music.json")).body);
  assert.deepEqual(list.songs, ["title-1.mp3"]);
  const whole = await ask(port, "/music/title-1.mp3");
  assert.equal(whole.status, 200);
  assert.equal(whole.headers["content-type"], "audio/mpeg");
  assert.equal(whole.headers["accept-ranges"], "bytes");
  assert.ok(whole.body.equals(song));
  const part = await ask(port, "/music/title-1.mp3", { headers: { range: "bytes=100-199" } });
  assert.equal(part.status, 206);
  assert.equal(part.headers["content-range"], "bytes 100-199/5000");
  assert.ok(part.body.equals(song.subarray(100, 200)));
  assert.equal((await ask(port, "/music/title-1.mp3", { headers: { range: "bytes=9000-" } })).status, 416);
  const head = await ask(port, "/music/title-1.mp3", { method: "HEAD" });
  assert.deepEqual([head.status, head.headers["content-length"], head.body.length], [200, "5000", 0]);

  const closed = ["/music/diary.txt", "/music/../secret.txt", "/music/%2e%2e%2fsecret.txt", "/music/", "/music/title-2.mp3", "/music/title-1.mp3%00.txt", "/music/%E0%A4%A"];
  if (linked) closed.push("/music/finale-1.mp3"); // a link out of the folder
  for (const path of closed) {
    const answer = await ask(port, path);
    assert.ok(answer.status >= 400 && answer.status < 500, `${path}: ${answer.status}`);
    assert.ok(!answer.body.includes("private"), path);
  }
  const page = await ask(port, "/world");
  assert.match(page.headers["content-security-policy"], /media-src 'self'/);
});
