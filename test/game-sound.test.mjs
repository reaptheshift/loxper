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
const recipes = await import(join(PV, "sound-recipes.js"));
const { AIR, EFFECTS, VOICES, engineOf, folkVoice, footing, nextSong, restBefore, songOf, voiceOf } = recipes;
const synth = await import(join(PV, "sound-synth.js"));
const { crowdAt, during, momentsBetween } = await import(join(PV, "sound-hours.js"));
const { SUNS, momentOf } = await import(join(PV, "world-day.js"));
const { speak } = await import(join(PV, "sound-voice.js"));
const { ROUTE_KINDS } = await import(join(PV, "world-map.js"));
const { newGait, standStill, walkOn } = await import(join(PV, "player-art.js"));
const { BIOME_NAMES: BIOMES, RIDES, SURFACE, ridesOf } = await import(join(PV, "city-kit.js"));
const { gridSurface } = await import(join(PV, "world-art.js"));
const { listSongs, musicFolder, readRange } = await import(join(PV, "game-music.mjs"));
const scratch = mkdtempSync(join(tmpdir(), "loxper-sound-test-"));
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

const loudest = (samples) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
const rms = (samples) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

// Samples the game computes itself: numbers, not too loud, not endless, and silent at both ends, so nothing clicks.
function checkSamples(name, samples, longest) {
  assert.ok(samples instanceof Float32Array && samples.every(Number.isFinite), `${name}: not a sound`);
  const peak = loudest(samples);
  assert.ok(peak > 0.005 && peak <= 0.95, `${name}: peak ${peak.toFixed(3)}`);
  assert.ok(samples.length <= longest * synth.RATE, `${name}: ${(samples.length / synth.RATE).toFixed(2)} s`);
  assert.ok(Math.abs(samples[0]) < 0.003 && Math.abs(samples.at(-1)) < 0.003, `${name}: clicks`);
}

const LONG = { complete: 3.5, monument: 2.6, "monument-finished": 2.6, farbell: 2.3, drifting: 2.3 }; // a finished house rings longer
test("every sound can be played: known waves, frequencies people hear, never too loud or endless", () => {
  for (const [name, effect] of Object.entries(EFFECTS)) {
    if (Array.isArray(effect)) checkSound(name, effect, LONG[name] ?? 1.8);
    else assert.ok(effect.n >= 2, `${name}: always the same`);
  }
});

// Bells ring out, a horn takes its time; the rest is as short as the day's sounds.
const longestOf = (name) => (/^(bell|chapel|back-bell)/.test(name) ? 10 : /^(call-dreamwhale|eightbells|lamps-|farwolves)/.test(name) ? 5.8 : EFFECTS[name].hourly || EFFECTS[name].back ? 4 : 2.8);
test("the computed ones: animals, vehicles that pass, voices on the radio, the hours; no two variations alike", () => {
  const computed = Object.entries(EFFECTS).filter(([, effect]) => !Array.isArray(effect));
  assert.ok(computed.length > 200);
  for (const [name, { n, pass }] of computed) {
    if (pass && !["car", "bus"].includes(pass[1]) && pass[0] !== "meadow") continue; // every kind once, every place twice: they take a while
    const some = Array.from({ length: Math.min(n, 2) }, (_, i) => recipes.computed(name, i));
    for (const one of some) checkSamples(name, one, longestOf(name));
    const [a, b] = some;
    assert.ok(a.length !== b.length || a.some((v, i) => Math.abs(v - b[i]) > 0.001), `${name}: the same twice`);
  }
});

test("every environment has its own air, and a sound for every surface", () => {
  assert.deepEqual(Object.keys(AIR).sort(), [...BIOMES].sort());
  const checkAir = (name, { wind = [], hum = [], now = [], murmur = 0 }) => {
    for (const w of wind) assert.ok(w.g > 0 && w.g < 0.5 && w.sway[0] > 0 && w.sway[1] >= 0 && w.sway[1] <= 1, `${name}: ${JSON.stringify(w)}`);
    for (const h of hum) assert.ok(h.f >= 20 && h.g > 0 && h.g < 0.2, `${name}: ${JSON.stringify(h)}`);
    for (const [what, from, to, loud] of now) {
      if (typeof what === "string") assert.ok(EFFECTS[what], `${name}: ${what}`);
      else checkSound(`${name} now and then`, what, 2.6);
      assert.ok(from > 0 && to > from && loud > 0 && loud <= 1, name);
    }
    assert.ok(murmur >= 0 && murmur <= 1 && wind.length + hum.length + now.length > 0, name);
  };
  for (const biome of BIOMES) {
    assert.ok(AIR[biome].wind.length && AIR[biome].now.length >= 2, biome);
    for (const { key, recipe, g } of recipes.air(biome, Object.fromEntries(recipes.NEAR_KINDS.map((kind) => [kind, 1])))) {
      checkAir(key, recipe);
      assert.ok(g > 0 && g <= 1, key);
    }
    for (const way of ROUTE_KINDS) for (const { key, recipe } of recipes.air(biome, {}, way)) checkAir(key, recipe);
    for (const surface of Object.values(SURFACE)) assert.ok(synth.GROUNDS.includes(footing(biome, surface)) && synth.ROLL[footing(biome, surface)], `${biome}, surface ${surface}`);
    assert.equal(footing(biome, SURFACE.BRIDGE), "wood");
    assert.equal(footing(biome, SURFACE.ROAD, { climbing: true }), "wood");
    for (const kind of [undefined, "bike", "hauler", ...ridesOf(biome)]) for (const key of ["start", "stop"]) assert.ok(EFFECTS[`${key}-${engineOf(biome, kind)}`], `${biome} ${kind}: ${key}`);
    for (const kind of ["bike", "hauler"]) assert.equal(synth.isElectric(synth.engineFor(kind, biome)), engineOf(biome, kind) === "electric", `${biome} ${kind}: the starter and the engine agree`);
  }
  assert.ok(synth.GROUNDS.includes(footing("somewhere new", SURFACE.ROAD)));
  assert.deepEqual(recipes.air("somewhere new"), []);
});

test("the air follows where you are: the sea by the sea, a city among houses, nothing from far away", () => {
  const [tilesW, tilesH, TILE] = [120, 60, 16];
  const world = (biome, water) => {
    const surface = new Uint8Array(tilesW * tilesH);
    const sea = new Uint8Array(tilesW * tilesH);
    for (let y = 0; y < tilesH; y += 1) for (let x = 0; x < water; x += 1) (surface[y * tilesW + x] = SURFACE.WATER), (sea[y * tilesW + x] = 1);
    return { biome, tilesW, tilesH, surface, sea, habitats: [{ kind: "wood", x: 1500, y: 100, w: 200, h: 200 }], buildings: Array.from({ length: 24 }, (_, i) => ({ kind: "tower", x: 1000 + (i % 6) * 50, y: 500 + Math.floor(i / 6) * 60, w: 40, h: 50 })), spots: [], exits: [] };
  };
  const coast = world("harbor", 30);
  const at = (x, y, w = coast) => recipes.airMix(w, x * TILE, y * TILE);
  assert.ok(at(31, 30).sea > 0.7 && at(40, 30).sea < at(33, 30).sea && !at(60, 10).sea, JSON.stringify([at(31, 30), at(40, 30), at(60, 10)]));
  assert.ok(at(70, 36).city > 0.8 && !at(10, 10).city);
  assert.ok(at(100, 12).wood === 1 && !at(60, 50).wood);
  assert.ok(!at(31, 30, world("orbit", 30)).water && !at(31, 30, world("orbit", 30)).sea, "no sea on the moon");
  assert.ok(at(31, 30, world("rift", 30)).sea > 0.7, "the void takes its place");
  assert.ok(at(31, 30, world("snow", 30)).water > 0.7 && !at(31, 30, world("snow", 30)).sea);
  for (const nothing of [null, undefined, {}]) assert.deepEqual(recipes.airMix(nothing, 5, 5), {});
  // the place's own air steps back, but stays
  const [own, sea] = recipes.air("harbor", { sea: 1 });
  assert.ok(own.key === "harbor" && own.g >= 0.4 && own.g < 1 && sea.g === 1);
});

test("horns, passing vehicles, animals, journeys and monuments all have a sound", async () => {
  const { TRAFFIC_KINDS } = await import(join(PV, "traffic-art.js")).catch(() => ({}));
  const kinds = [...new Set(["bike", "car", "bus", "boat", "something new", ...Object.keys(RIDES), ...Object.values(TRAFFIC_KINDS ?? {}).flat().filter((kind) => typeof kind === "string")])];
  for (const biome of [...BIOMES, "somewhere new"]) for (const kind of kinds) {
    assert.ok(EFFECTS[recipes.passing(biome, kind)], `${biome} ${kind} passes`);
    const horn = recipes.hornOf(biome, kind);
    assert.ok(horn === null || EFFECTS[horn], `${biome} ${kind}: ${horn}`);
  }
  for (const species of ["sheep", "cow", "camel", "gull", "wolf", "bat", "drone", "gazer", "an animal nobody knows"]) {
    for (const what of ["call", "flee", "splash", "pet"]) assert.ok(EFFECTS[recipes.animalSound(species, what)], `${species}: ${what}`);
  }
  assert.equal(recipes.animalSound("butterfly"), null, "a butterfly says nothing");
  for (const species of ["hedgehog", "badger", "toad", "whitestag", "nightjar", "jerboa", "sandcat", "arcticfox", "stoat", "lynx", "raccoon", "fixbot", "foundrybat", "barnowl", "dustbunny", "wisp", "dreamwhale"]) assert.equal(recipes.animalSound(species), `call-${species}`, "a night animal has its own voice");
  for (const species of ["firefly", "lampmoth", "ghostcrab", "jellyfish"]) assert.equal(recipes.animalSound(species), null, species);
  // woken up: short and grumpy; the cock is the one who wakes the others
  for (const [species, what, name] of [["cow", "pet", "cross-cow"], ["firefly", "pet", "cross-hum"], ["cow", "wake", "cross-cow"], ["rooster", "wake", "call-rooster"], ["fixbot", "spark", "weld"]]) {
    assert.equal(recipes.animalSound(species, what, { type: what, species, cross: true }), name);
    assert.ok(EFFECTS[name], name);
  }
  assert.equal(recipes.animalSound("firefly", "wake"), null);
  assert.equal(recipes.animalSound("cow", "pet", { cross: undefined }), "pet-cow");
  assert.ok(recipes.computed("cross-cow", 0).length < recipes.computed("call-cow", 0).length);
  assert.ok(EFFECTS[recipes.animalSound("butterfly", "pet")]);
  for (const what of ["flee", "splash", "steal"]) assert.ok(EFFECTS[`animal-${what}`]);
  for (const kind of ROUTE_KINDS) for (const type of ["bump", "collect", "whistle", "horn", "hatch", "splash", "wind", "count", "go", "ignition", "radio", "step", "door", "chime", "gull"]) assert.ok(EFFECTS[recipes.journeySound(kind, type)], `${kind}: ${type}`);
  assert.equal(recipes.journeySound("road", "leg"), null);
  for (const type of ["take", "load", "lift", "place", "build", "weld", "finished"]) assert.ok(EFFECTS[recipes.monumentSound(type)] && EFFECTS[`monument-${type}`], type);
});

const EVERYWHERE = Object.fromEntries(recipes.NEAR_KINDS.map((kind) => [kind, 1]));
const at = (biome, hour, day = 1) => momentOf(((day - 1) * 24 + hour) * 60, biome);

test("the air has its hours: the day's by day, the night's at night, and never a jump between two minutes", () => {
  for (const biome of BIOMES) {
    const { light, dark } = SUNS[biome];
    for (const near of [{}, EVERYWHERE]) {
      let before = null;
      for (let minute = 0; minute <= 24 * 60; minute += 1) {
        const layers = recipes.air(biome, near, null, at(biome, minute / 60));
        const now = new Map(layers.map(({ key, g }) => [key, g]));
        assert.equal(new Set(layers.map(({ key }) => key)).size, layers.length, `${biome}: a layer twice`);
        for (const { key, recipe, g } of layers) {
          assert.ok(g > 0 && g <= 1, `${key}: ${g}`);
          for (const [what] of recipe.now ?? []) assert.ok(typeof what !== "string" || EFFECTS[what], `${key}: ${what}`);
          for (const w of recipe.wind ?? []) assert.ok(w.g > 0 && w.g < 0.5 && w.f >= 20 && w.f <= 12000, `${key}: ${JSON.stringify(w)}`);
        }
        if (before) for (const key of new Set([...now.keys(), ...before.keys()])) assert.ok(Math.abs((now.get(key) ?? 0) - (before.get(key) ?? 0)) < 0.12, `${biome} at ${minute / 60}: ${key} jumps`);
        before = now;
      }
    }
    const names = (hour) => recipes.air(biome, {}, null, at(biome, hour)).filter(({ g }) => g > 0.9).map(({ key }) => key);
    const [noon, midnight] = [names((light[1] + dark[0]) / 2), names(0)];
    assert.ok(noon.length && midnight.length && !noon.some((key) => midnight.includes(key)), `${biome}: ${noon} and ${midnight}`);
    // half dark, both are there, together as loud as one of them
    const half = recipes.air(biome, {}, null, { hour: dark[0], dark: 0.5 }).filter(({ key }) => key.endsWith(biome) && !key.includes(":"));
    assert.ok(half.length === 2 && Math.abs(Math.hypot(...half.map(({ g }) => g)) - Math.max(...recipes.air(biome).map(({ g }) => g))) < 0.02, biome);
  }
  // no clock: as it always was
  for (const time of [null, undefined, {}, { hour: NaN, dark: 0 }]) assert.deepEqual(recipes.air("meadow", { sea: 1, city: 0.5 }, null, time), recipes.air("meadow", { sea: 1, city: 0.5 }));
  assert.deepEqual(recipes.air("somewhere new", {}, null, { hour: 3, dark: 1 }), []);
});

test("a town is full and empty at its own hours", () => {
  for (const biome of [...BIOMES, "somewhere new"]) for (let hour = 0; hour <= 24; hour += 0.25) {
    const crowd = crowdAt(biome, hour);
    assert.ok(crowd > 0 && crowd <= 1, `${biome} at ${hour}: ${crowd}`);
    assert.ok(Math.abs(crowd - crowdAt(biome, hour + 0.02)) < 0.05, `${biome} at ${hour}: a jump`);
  }
  assert.ok(crowdAt("meadow", 12) > 0.9 && crowdAt("meadow", 3) < 0.1 && crowdAt("snow", 1) < 0.1);
  assert.ok(crowdAt("neon", 23) > crowdAt("neon", 12), "the night city is busiest at night");
  assert.ok(crowdAt("sand", 14) < 0.2 && crowdAt("sand", 21) > 0.9, "asleep in the heat, out in the evening");
  assert.ok(crowdAt("harbor", 5.5) > crowdAt("harbor", 12), "the fish market is early");
  // from the evening past midnight, as one stretch
  const night = [22, 23, 28, 29];
  assert.deepEqual([21, 23.5, 0, 3, 5.5].map((hour) => during(night, hour)), [0, 1, 1, 1, 0]);
  assert.ok(during(night, 22.5) > 0 && during(night, 22.5) < 1 && during(night, 4.5) > 0 && during(night, 4.5) < 1);
});

test("bells, sirens and the cock: once each when the clock passes them, never when it stands or is moved", () => {
  for (const biome of BIOMES) {
    const struck = [];
    let before = at(biome, 0, 1);
    for (let clock = 1; clock < 2 * 24 * 60 + 0.5; clock += 1 / 60) { // two days, a frame at a time
      const now = momentOf(clock, biome);
      for (const { name, loud } of momentsBetween(biome, before, now)) {
        struck.push(`${name}@${(Math.round(clock / 6) % 240) / 10}`);
        assert.ok(EFFECTS[name] && loud > 0 && loud <= 1, name);
      }
      before = now;
    }
    assert.ok(struck.length % 2 === 0 && struck.length >= 4 && struck.length <= 14, `${biome}: ${struck}`);
    assert.deepEqual(struck.slice(0, struck.length / 2), struck.slice(struck.length / 2), `${biome}: every day the same`);
    assert.equal(struck.filter((one) => one.startsWith("newday")).length, 2, `${biome}: a new day`);
  }
  const names = (biome, from, to) => momentsBetween(biome, from, to).map(({ name }) => name);
  assert.deepEqual(names("meadow", at("meadow", 6.99), at("meadow", 7.01)), ["bell-7"]);
  assert.deepEqual(names("rust", at("rust", 13.99), at("rust", 14)), ["hooter"]);
  assert.deepEqual(names("rust", at("rust", 14), at("rust", 14.01)), [], "it has been already");
  assert.deepEqual(names("cave", at("cave", 23.99), at("cave", 0.01, 2)), ["newday"]);
  assert.deepEqual(names("meadow", at("meadow", 6), at("meadow", 8)), [], "somebody moved the clock");
  assert.deepEqual(names("meadow", at("meadow", 7.01), at("meadow", 6.99)), [], "back");
  assert.deepEqual(names("meadow", at("meadow", 23), at("meadow", 7, 2)), [], "slept through it");
  assert.deepEqual(names("meadow", at("meadow", 7), at("meadow", 7)), [], "it stands");
  for (const [from, to] of [[null, at("meadow", 7)], [at("meadow", 6.99), null], [{}, {}]]) assert.deepEqual(names("meadow", from, to), []);
});

test("an echo for the caves and the other side, as strong for both ears, that dies away", () => {
  assert.ok(recipes.ROOMS.cave && recipes.ROOMS.rift && !recipes.ROOMS.orbit, "no air, no echo");
  for (const [place, room] of Object.entries(recipes.ROOMS)) for (const rate of [44100, 48000]) {
    const both = recipes.makeSound("room", [place, rate]);
    assert.ok(both.every(Number.isFinite), place);
    const [left, right] = [both.subarray(0, both.length / 2), both.subarray(both.length / 2)];
    assert.ok(Math.abs(left.length / rate - room.seconds) < 0.01, place);
    assert.ok(Math.abs(rms(left) / rms(right) - 1) < 0.1 && left.some((v, i) => Math.abs(v - right[i]) > 0.001), `${place}: two different ears`);
    assert.ok(rms(left.subarray(left.length * 0.9)) < rms(left) * 0.2, `${place}: it stays too long`);
  }
});

// ---------------------------------------------------------------- footsteps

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
  assert.equal(new Set(vehicles.map(([, engine]) => engine.name)).size, 18);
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

// What else can be ridden, and what carries you between two places.
const others = [...Object.entries(RIDES).map(([kind, { places }]) => [kind, places[0]]), ["ferry", "harbor"], ["train", "rust"], ["rocket", "orbit"], ["lift", "cave"], ["portal", "rift"], ["climb", "snow"]];

test("every ride and every journey has an engine or feet of its own", () => {
  const names = new Set();
  for (const [kind, biome] of others) {
    const engine = synth.engineFor(kind, biome);
    names.add(engine.name);
    assert.ok(synth.hasLoop(engine) || engine.legs || engine.slides || kind === "climb", `${kind}: silent`);
    if (synth.hasLoop(engine)) for (const [point, pulling] of [[0, false], [3, true]]) {
      const loop = synth.makeLoop(engine, point, pulling);
      assert.ok(loop.every(Number.isFinite) && loudest(loop) <= 0.91 && rms(loop) > 0.02, `${kind}, ${point}: ${rms(loop).toFixed(3)}`);
      const jumps = Array.from(loop.subarray(1), (v, i) => Math.abs(v - loop[i]));
      assert.ok(Math.abs(loop[0] - loop.at(-1)) <= Math.max(...jumps) * 1.05, `${kind}: a seam`);
    } else assert.deepEqual(synth.mixLoops(engine, 100, 1), [], kind);
    const { log } = drive(engine);
    assert.ok(log.every((e) => Number.isFinite(e.rpm) && Number.isFinite(e.pull) && e.falls >= 0), kind);
    const landed = log.reduce((sum, e) => sum + e.falls, 0);
    assert.equal(landed > 5, Boolean(engine.legs), `${kind}: ${landed} feet came down`);
  }
  assert.equal(names.size, others.length);
});

test("a vehicle that counts its own steps is heard at exactly those", () => {
  const engine = synth.engineFor("horse", "meadow");
  let state = synth.newEngine();
  let falls = 0;
  for (let i = 0, steps = 40; i < 300; i += 1) {
    steps += i % 9 === 0 ? 1 + (i % 2) : 0;
    state = synth.stepEngine(engine, state, { pushing: true, speed: 0.6, steps, gait: "trot" }, 1 / 60, () => 0.5);
    falls += state.falls;
    if (i === 299) assert.ok(Math.abs(falls - (steps - 40)) <= 2, `${falls} heard, ${steps - 40} taken`);
  }
});

test("hooves, paws, iron legs and rail joints on every ground, clean at both ends", () => {
  for (const foot of ["hoof", "pad", "paw", "iron", "claw", "joint"]) for (const ground of synth.GROUNDS) for (let i = 0; i < 3; i += 1) checkSamples(`${foot} on ${ground}, ${i}`, synth.makeFall(foot, ground, i), 0.8);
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
  asked.delete("pet"); // animalSound() has its name
  assert.ok(asked.size >= 20, `found only ${[...asked].join(", ")}`);
  assert.deepEqual([...asked].filter((name) => !EFFECTS[name]), []);
});

// ---------------------------------------------------------------- voices

// A sentence is syllables: { at, d, f → to (Hz), g, vowel, onset … }; speak() makes them heard.
function checkSaid(name, said, longest) {
  assert.ok(said.length, `${name}: says nothing`);
  said.forEach((one, i) => {
    const at = `${name}: ${JSON.stringify(one)}`;
    assert.ok(one.f >= 60 && one.f <= 1400 && one.to >= 50 && one.to <= 1900 && one.g > 0 && one.g <= 1 && one.d > 0.015, at);
    assert.ok(one.at >= 0 && one.at + one.d <= longest + 0.001 && (!i || one.at >= said[i - 1].at), `${at}: too long, or out of order`);
  });
}
const middle = (said) => said.map((one) => one.f).sort((a, b) => a - b)[said.length >> 1];
const SENTENCE = "Three tasks are ready, and one of them is waiting for you.";

test("each robot has its own voice, and says the same sentence the same way", () => {
  const voices = [];
  assert.deepEqual(Object.keys(VOICES).sort(), ["bram", "mendel", "mira", "nixie", "toma"]);
  for (const who of Object.keys(VOICES)) {
    const said = voiceOf(who, SENTENCE);
    assert.deepEqual(said, voiceOf(who, SENTENCE));
    checkSaid(who, said, 1.7);
    assert.ok(said.length >= 6, `${who}: ${said.length} syllables`);
    const samples = speak(VOICES[who], said);
    checkSamples(who, samples, 2.2);
    assert.deepEqual(samples, speak(VOICES[who], said));
    voices.push([who, middle(said), rms(samples)]);
  }
  for (const [who, hz] of voices) for (const [other, hz2] of voices) if (who !== other) assert.ok(Math.abs(Math.log2(hz / hz2)) > 0.12 || VOICES[who].kind !== VOICES[other].kind, `${who} and ${other} sound alike: ${hz.toFixed(0)} and ${hz2.toFixed(0)} Hz`);
  const strengths = voices.map(([, , strength]) => strength);
  assert.ok(Math.max(...strengths) / Math.min(...strengths) < 2.2, `one shouts: ${strengths.map((v) => v.toFixed(3))}`);
  assert.ok(middle(voiceOf("nixie", SENTENCE)) > middle(voiceOf("bram", SENTENCE)) * 2, "the smallest is much higher than the lowest");
});

test("200 townspeople: women and men can be told apart, nobody sounds like the next one, everybody stays the same", () => {
  const people = Array.from({ length: 200 }, (_, seed) => ({ seed, woman: seed % 2 === 0, age: 20 + ((seed * 7) % 60), biome: BIOMES[seed % 9], job: "baker" }));
  const heard = people.map((person) => voiceOf(folkVoice(person), SENTENCE));
  heard.forEach((said, i) => checkSaid(`person ${i}`, said, 1.7));
  const of = (woman) => people.filter((person) => person.woman === woman).map((person) => folkVoice(person).hz);
  assert.ok(Math.min(...of(true)) > Math.max(...of(false)), `women from ${Math.min(...of(true)).toFixed(0)} Hz, men to ${Math.max(...of(false)).toFixed(0)} Hz`);
  // the melody stays around it: nobody's sentence ends up somewhere else
  people.forEach((person, i) => assert.ok(Math.abs(12 * Math.log2(middle(heard[i]) / folkVoice(person).hz)) < 4.5, `person ${i}: ${folkVoice(person).hz.toFixed(0)} Hz, speaks at ${middle(heard[i]).toFixed(0)}`));
  people.forEach((person, i) => assert.ok(person.woman ? middle(heard[i]) > 160 : middle(heard[i]) < 185, `person ${i}, ${person.woman ? "a woman" : "a man"}: ${middle(heard[i]).toFixed(0)} Hz`));
  assert.equal(new Set(heard.map((said) => JSON.stringify(said))).size, 200);
  for (let i = 1; i < 200; i += 1) assert.notDeepEqual(folkVoice(people[i]), folkVoice(people[i - 1]));
  for (const person of people.slice(0, 20)) assert.deepEqual(folkVoice({ ...person }), folkVoice(person));
  // a child is higher than a grown-up, and a plain number is somebody too
  const child = middle(voiceOf(folkVoice({ seed: 4, woman: false, age: 8 }), SENTENCE));
  assert.ok(child > Math.max(...of(false)), `a child at ${child.toFixed(0)} Hz`);
  checkSaid("a number", voiceOf(folkVoice(7), SENTENCE), 1.7);
});

test("people are heard clean and about as loud as each other, in every place", () => {
  const strengths = BIOMES.flatMap((biome, i) => [true, false].map((woman) => {
    const voice = folkVoice({ seed: 31 + i, woman, age: 35, biome });
    const samples = speak(voice, voiceOf(voice, SENTENCE));
    checkSamples(`${biome}, ${woman ? "she" : "he"}`, samples, 2.6);
    return rms(samples);
  }));
  assert.ok(Math.max(...strengths) / Math.min(...strengths) < 2.5, strengths.map((v) => v.toFixed(3)).join(" "));
});

test("a voice copes with anything: nothing, signs only, Serbian, an endless line", () => {
  for (const nothing of ["", "...", "— !?", null, undefined]) assert.ok(Array.isArray(voiceOf("mira", nothing ?? "")));
  assert.deepEqual(voiceOf("mira", "?!."), []);
  assert.deepEqual(voiceOf("nobody", "Hello"), []);
  assert.equal(speak(VOICES.mira, []).length <= synth.RATE, true);
  assert.ok(voiceOf("bram", "Zadatak je gotov. Šta ćemo dalje? Ђорђе чека.").length > 4);
  for (const most of [0.4, 1.7]) {
    const long = voiceOf("nixie", "word ".repeat(5000), { most });
    assert.ok(long.at(-1).at + long.at(-1).d <= most + 0.001);
  }
  for (const who of [...Object.keys(VOICES), folkVoice(12), folkVoice({ seed: 3, woman: true, age: 30 })]) {
    const [asked, told] = ["Are you ready?", "You are ready."].map((sentence) => voiceOf(who, sentence).at(-1));
    assert.ok(asked.to / asked.f > told.to / told.f, "a question goes up");
  }
});

// ---------------------------------------------------------------- the songs

test("a song is named for when it plays; anything else in the folder is left alone", () => {
  assert.deepEqual(songOf("meadow-calm-1.mp3"), { file: "meadow-calm-1.mp3", moment: "meadow-calm", number: 1 });
  for (const good of ["title-1.mp3", "finale-2.ogg", "orbit-work-12.m4a", "neon-calm-3.opus", "cave-calm-1.mp3", "rift-work-1.mp3", "neon-city-1.mp3", "journey-1.mp3"]) assert.ok(songOf(good), good);
  for (const bad of ["meadow-1.mp3", "title.mp3", "meadow-city-1.mp3", "journey-calm-1.mp3", "forest-calm-1.mp3", "Meadow-calm-1.mp3", "meadow-calm-1.wav", "meadow-calm-1.mp3.exe", "../title-1.mp3", "a/title-1.mp3", ".DS_Store", ""]) assert.equal(songOf(bad), null, bad);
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

test("a place without a song borrows one that feels like it; its own always comes first", () => {
  const files = ["snow-calm-1.mp3", "rust-calm-1.mp3", "orbit-calm-1.mp3", "neon-calm-1.mp3", "meadow-calm-1.mp3"];
  assert.match(nextSong(files, "cave-calm"), /^(snow|rust)-calm-1\.mp3$/);
  assert.match(nextSong(files, "rift-work"), /^(orbit|snow)-calm-1\.mp3$/);
  assert.equal(nextSong([...files, "cave-calm-1.mp3"], "cave-calm"), "cave-calm-1.mp3");
  assert.equal(nextSong(files, "journey"), null, "a journey without a song keeps the one that plays");
  assert.equal(nextSong([...files, "journey-1.mp3"], "journey"), "journey-1.mp3");
  assert.equal(nextSong(files, "neon-city"), "neon-calm-1.mp3");
  assert.equal(nextSong([...files, "neon-city-1.mp3"], "neon-city"), "neon-city-1.mp3");
  for (const near of [{}, { city: 0.1 }]) assert.equal(recipes.momentHere("neon-calm", near), "neon-calm");
  assert.equal(recipes.momentHere("neon-calm", { city: 1 }), "neon-city");
  assert.equal(recipes.momentHere("meadow-calm", { city: 1 }), "meadow-calm", "only the night city has one");
});

test("at night the calm songs, with longer pauses; the night city keeps working", () => {
  const files = ["meadow-calm-1.mp3", "meadow-calm-2.mp3", "meadow-work-1.mp3"];
  assert.equal(recipes.momentHere("meadow-work", {}, null, 1), "meadow-calm");
  assert.equal(recipes.momentHere("meadow-work", {}, null, 0.2), "meadow-work");
  assert.equal(recipes.momentHere("neon-work", {}, null, 1), "neon-work");
  for (const same of ["title", "finale", "journey", "meadow-calm", null, undefined]) assert.equal(recipes.momentHere(same, {}, null, 1), same);
  assert.deepEqual([0, 0.5, 1, undefined].map((dark) => restBefore(files, "meadow-calm", () => 0, dark)), [10, 15, 20, 10]);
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
