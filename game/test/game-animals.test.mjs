// The animals of the game (plan-view/animals.js, animal-art.js): everyone lives where it would live, stays on its ground,
// goes about in its flock, and nothing gets stuck.

import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { createAnimals, createGround, ANIMALS } = await load("animals.js");
const { animalGlow, animalPicture, homesOf, looksOf, paintEel, speciesIn, SPECIES } = await load("animal-art.js");
const { DAYS, GLOWS } = await load("animal-night.js");
const { momentOf, SUNS } = await load("world-day.js");
const { buildWorld } = await load("world-model.js");
const { SURFACE, TILE } = await load("city-kit.js");
const { gridSurface } = await load("world-art.js");

const PLACES = ["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit", "cave", "rift"];
const worlds = new Map();
const worldOf = (biome) => worlds.get(biome) ?? worlds.set(biome, buildWorld({ plan: { title: "x" }, milestones: [] }, null, { biome, seed: 5, visit: true })).get(biome);

// A place made by hand: a meadow with a pond in the west, a road across the south and a wall in the middle.
function field(biome, habitats, { w = 60, h = 40, paint = () => {}, ...more } = {}) {
  const surface = new Uint8Array(w * h).fill(SURFACE.GROUND);
  const solid = new Uint8Array(w * h);
  const box = (list, x, y, bw, bh, value) => { for (let j = y; j < y + bh; j += 1) list.fill(value, j * w + x, j * w + x + bw); };
  paint({ surface: (...at) => box(surface, ...at), solid: (...at) => box(solid, ...at) });
  return { biome, seed: 3, tilesW: w, tilesH: h, w: w * TILE, h: h * TILE, surface, solid, spawn: { x: 40, y: 40 }, props: [], buildings: [], habitats: habitats.map(([kind, x, y, bw, bh]) => ({ kind, x: x * TILE, y: y * TILE, w: bw * TILE, h: bh * TILE })), ...more };
}
const run = (animals, seconds, now = {}, dt = 1 / 30) => {
  const events = [];
  for (let i = 0; i < seconds / dt; i += 1) events.push(...animals.step(dt, typeof now === "function" ? now(i * dt) : now));
  return events;
};
const only = (animals, species) => animals.all.filter((a) => a.species === species);

test("every species has pictures in every look and pose, and a home", () => {
  assert.ok(Object.keys(SPECIES).length >= 40);
  for (const [id, kind] of Object.entries(SPECIES)) {
    assert.ok(kind.name && kind.places.length, id);
    for (const place of kind.places) assert.ok(homesOf(kind, place).length, `${id} in ${place}`);
    if (id === "skyeel") continue;
    for (let look = 0; look < looksOf(id); look += 1) for (const pose of ["stand", "walk", "run", "eat", "rest", "sleep", "sit", "alert", "fly", "swim"]) for (const view of ["side", "front", "back"]) {
      const g = animalPicture(id, { look, pose, frame: 1, view });
      const inked = g.data.reduce((n, c) => n + (c >>> 24 ? 1 : 0), 0);
      assert.ok(inked > 8 && (id === "dreamwhale" || (g.w <= 72 && g.h <= 64)), `${id} ${pose} ${view}: ${inked} px in ${g.w}×${g.h}`);
    }
  }
  const s = gridSurface(200, 60);
  paintEel(s, Array.from({ length: 24 }, (_, i) => [150 - i * 4, 40, 10]), 0);
  assert.ok(s.data.some((c) => c));
});

for (const place of PLACES) {
  test(`${place}: every species is there, on its own ground, and stays on it`, () => {
    const world = worldOf(place);
    const animals = createAnimals(world);
    const ground = createGround(world);
    assert.ok(animals.all.length >= ANIMALS.least * 0.75 && animals.all.length <= ANIMALS.most, `${animals.all.length} animals`);
    for (const kind of speciesIn(place)) assert.ok(only(animals, kind.id).length, `no ${kind.name} in ${place}`);
    for (const a of animals.all) assert.ok(SPECIES[a.species].places.includes(place), `${a.species} doesn't live in ${place}`);

    // who hunts lives away from who is hunted
    for (const g of animals.groups) for (const o of animals.groups) if (g.kind.hunts.includes(o.kind.id)) assert.ok(Math.hypot(g.home.x - o.home.x, g.home.y - o.home.y) > 200, `${g.kind.id} beside ${o.kind.id}`);

    // somebody runs right across the place; everybody keeps to their ground
    const moved = new Map(animals.all.map((a) => [a, { x: a.x, y: a.y, far: 0, poses: new Set() }]));
    const player = { x: world.spawn.x, y: world.spawn.y, moving: true, riding: false };
    const together = new Map(); // the share of a flock that was near its middle, at best in the last twenty seconds
    let t = 0;
    for (let i = 0; i < 2700; i += 1) {
      t += 1 / 15;
      const goal = animals.groups[Math.floor(t / 6) % animals.groups.length].at;
      const d = Math.hypot(goal.x - player.x, goal.y - player.y) || 1;
      if (d > 700) Object.assign(player, { x: goal.x + 300, y: goal.y });
      else Object.assign(player, { x: player.x + ((goal.x - player.x) / d) * 8, y: player.y + ((goal.y - player.y) / d) * 8 });
      animals.step(1 / 15, { player, people: [], vehicles: [] });
      if (i % 10) continue;
      if (i > 2400) for (const g of animals.groups) if (["herd", "flock"].includes(g.kind.mind)) {
        const near = g.members.filter((a) => a.flight || a.up || a.state === "gone" || Math.hypot(a.x - g.at.x, a.y - g.at.y) < Math.max(130, g.kind.space * 7));
        together.set(g, Math.max(together.get(g) ?? 0, near.length / g.members.length));
      }
      for (const a of animals.all) {
        const was = moved.get(a);
        assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.z), a.id);
        was.far = Math.max(was.far, Math.hypot(a.x - was.x, a.y - was.y));
        was.poses.add(a.pose);
        const kind = SPECIES[a.species];
        if (a.flight || a.up || kind.ground === "air") continue;
        const on = a.state === "wet" ? "water" : a.species === "frog" ? "town" : kind.ground;
        // (a corner cut by a pixel or two is no harm)
        assert.ok([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => ground.stands(on, a.x + dx, a.y + dy, 1)), `${a.species} (${a.state}/${a.pose}) is off its ground at ${Math.round(a.x)},${Math.round(a.y)}`);
      }
    }
    // nobody is stuck (a frog may well sit there for three minutes, and a duck on a tiny pond too)
    for (const [a, was] of moved) if (SPECIES[a.species].ground !== "air" && !a.up && !["frog", "duck"].includes(a.species)) assert.ok(was.far > 1 || was.poses.size > 1, `${a.id} (${a.species}) never did anything`);
    for (const [g, share] of together) assert.ok(share >= 0.6, `the ${g.kind.name} flock has come apart: ${share}`);
  });
}

test("the same seed gives the same animals, and they do the same", () => {
  const seen = [0, 1].map(() => {
    const animals = createAnimals(worldOf("meadow"));
    run(animals, 20, (t) => ({ player: { x: 900 + t * 60, y: 900 } }));
    return JSON.stringify(animals.all.map((a) => [a.species, a.name, a.look, Math.round(a.x), Math.round(a.y), a.pose]));
  });
  assert.equal(seen[0], seen[1]);
});

test("pigeons go up together when somebody runs at them, not when somebody stands there, and come down again", () => {
  const animals = createAnimals(field("neon", [["square", 10, 8, 40, 26]]), { count: 40 });
  const [flock] = animals.groups.filter((g) => g.kind.id === "pigeon");
  const { x, y } = flock.at;
  run(animals, 2, { player: { x: x - 300, y } });
  const events = run(animals, 2.4, (t) => ({ player: { x: x - 300 + t * 124, y } }));
  const up = flock.members.filter((a) => a.flight).length;
  assert.ok(events.some((e) => e.type === "flee" && e.species === "pigeon"));
  assert.ok(up > flock.members.length * 0.8, `${up} of ${flock.members.length} up`);
  assert.ok(flock.members.some((a) => a.z > 20));
  run(animals, 8, { player: { x: 20, y: 20 } });
  assert.ok(flock.members.every((a) => !a.flight && a.z === 0));
});

test("sheep give way and stay a flock; a deer gets used to somebody who stands still", () => {
  const animals = createAnimals(field("meadow", [["pasture", 4, 4, 52, 32]]), { count: 30 });
  const [flock] = animals.groups.filter((g) => g.kind.id === "sheep");
  const from = { ...flock.at };
  run(animals, 3, (t) => ({ player: { x: from.x - 130 + t * 40, y: from.y } }));
  run(animals, 6, { player: { x: from.x - 10, y: from.y } });
  assert.ok(flock.members.every((a) => Math.hypot(a.x - flock.at.x, a.y - flock.at.y) < 130));
  const wood = createAnimals(field("meadow", [["wood", 4, 4, 52, 32]]), { count: 30 });
  const deer = wood.groups.find((g) => g.kind.id === "deer");
  const player = { x: deer.at.x - 70, y: deer.at.y };
  run(wood, 12, { player });
  assert.ok(deer.trust > 0.5, `trust ${deer.trust}`);
});

test("ducks swim in a line on their pond", () => {
  const animals = createAnimals(field("meadow", [["pond", 6, 6, 30, 22]], { paint: ({ surface }) => surface(6, 6, 30, 22, SURFACE.WATER) }), { count: 30 });
  const [line] = animals.groups.filter((g) => g.kind.id === "duck");
  run(animals, 60);
  const [lead, ...others] = line.members;
  others.forEach((a, i) => assert.ok(Math.hypot(a.x - lead.x, a.y - lead.y) < (i + 2) * 20, `duck ${i + 1} is lost`));
});

test("a frog jumps in when somebody comes, and is back on its bank later", () => {
  const animals = createAnimals(field("meadow", [["pond", 6, 6, 30, 22]], { paint: ({ surface }) => surface(10, 10, 20, 12, SURFACE.WATER) }), { count: 30 });
  const [frog] = only(animals, "frog");
  const { bank } = frog;
  const events = run(animals, 4, (t) => ({ player: { x: bank.x - (bank.wx - bank.x) * 6 + (bank.wx - bank.x) * Math.min(5.4, t * 3), y: bank.y - (bank.wy - bank.y) * 6 + (bank.wy - bank.y) * Math.min(5.4, t * 3) } }));
  assert.ok(events.some((e) => e.type === "splash" && e.species === "frog"));
  assert.equal(frog.state, "wet");
  run(animals, 30, { player: { x: 20, y: 20 } });
  assert.deepEqual([frog.state, Math.round(frog.x), Math.round(frog.y)], ["stay", Math.round(bank.x), Math.round(bank.y)]);
});

test("a dog comes, wags, and goes home again", () => {
  const animals = createAnimals(field("meadow", [["yard", 10, 8, 30, 24]]), { count: 40 });
  const [dog] = only(animals, "dog");
  const home = { x: dog.x, y: dog.y };
  dog.pose = "stand";
  const player = { x: dog.x + 70, y: dog.y };
  const events = run(animals, 6, { player });
  assert.ok(Math.hypot(dog.x - player.x, dog.y - player.y) < 40, "it didn't come");
  assert.ok(events.some((e) => e.type === "call" && e.species === "dog"));
  assert.ok(["wag", "sit"].includes(dog.pose));
  run(animals, 40, { player });
  assert.ok(Math.hypot(dog.x - home.x, dog.y - home.y) < 120);
});

test("a marmot goes down its hole and looks out again", () => {
  const animals = createAnimals(field("snow", [["rocks", 6, 6, 46, 28]]), { count: 30 });
  const marmots = only(animals, "marmot");
  const [m] = marmots;
  run(animals, 4, (t) => ({ player: { x: m.hole.x - 160 + Math.min(140, t * 60), y: m.hole.y } }));
  assert.ok(marmots.some((a) => a.hidden), "nobody hid");
  run(animals, 90, { player: { x: 20, y: 20 } });
  assert.ok(marmots.some((a) => !a.hidden), "nobody came out");
});

test("gulls follow a boat and one of them takes a lunch", () => {
  const animals = createAnimals(field("harbor", [["shore", 4, 4, 52, 32]]), { count: 40 });
  const flock = animals.groups.find((g) => g.kind.id === "gull");
  const boat = { x: flock.at.x, y: flock.at.y + 60, speed: 40, kind: "trawler", vx: 40, vy: 0 };
  run(animals, 6, { vehicles: [boat], player: { x: 30, y: 30 } });
  assert.ok(flock.members.filter((a) => a.up && Math.hypot(a.x - boat.x, a.y - boat.y) < 110).length >= 3);
  run(animals, 14, { player: { x: 30, y: 30 } });
  assert.ok(flock.members.every((a) => a.flight || !a.up || a.z === 0 || !a.afloat));
  const events = run(animals, 130, () => ({ player: { x: 30, y: 30 }, people: [{ x: flock.at.x + 40, y: flock.at.y }] }));
  assert.ok(events.some((e) => e.type === "steal"));
});

test("cats and pelicans go to whoever has fish", () => {
  const animals = createAnimals(field("harbor", [["racks", 6, 6, 44, 26]]), { count: 30 });
  const cat = only(animals, "cat").find((a) => !a.up);
  const monger = { x: cat.x + 90, y: cat.y, job: "fishmonger" };
  const near = [];
  run(animals, 90, () => {
    near.push(Math.hypot(cat.x - monger.x, cat.y - monger.y));
    return { people: [monger] };
  });
  assert.ok(Math.min(...near) < 40, `nearest ${Math.min(...near)}`);
});

test("petting: the friendly ones, close by, and they answer", () => {
  const animals = createAnimals(worldOf("meadow"));
  assert.equal(animals.near(-500, -500, 20), null);
  assert.equal(animals.pet("nobody"), null);
  const [cow] = only(animals, "cow");
  const at = animals.near(cow.x + 8, cow.y, 20);
  assert.equal(at.species, "cow");
  assert.match(at.name, / the cow$/);
  const e = animals.pet(at.id);
  assert.deepEqual([e.type, e.species], ["pet", "cow"]);
  assert.ok(at.held);
  const box = () => true;
  assert.ok(animals.drawables(box, 1).every((d) => Number.isFinite(d.x) && Number.isFinite(d.sortY) && d.w > 0 && typeof d.paint === "function"));
});

test("calls are rare, and still means still", () => {
  const animals = createAnimals(worldOf("meadow"));
  const { at } = animals.groups.find((g) => g.kind.id === "cow");
  const events = run(animals, 120, { player: { x: at.x + 60, y: at.y } });
  const calls = events.filter((e) => e.type === "call").length;
  assert.ok(calls >= 2 && calls <= 18, `${calls} calls in two minutes`);
  const quiet = createAnimals(worldOf("meadow"), { still: true });
  const before = JSON.stringify(quiet.all.map((a) => [a.x, a.y, a.pose]));
  assert.deepEqual(run(quiet, 5, { player: { x: at.x, y: at.y } }), []);
  assert.equal(JSON.stringify(quiet.all.map((a) => [a.x, a.y, a.pose])), before);
});

test("quick enough: a step and the pictures", () => {
  for (const place of ["meadow", "rift", "neon"]) {
    const world = worldOf(place);
    const animals = createAnimals(world);
    const { at } = animals.groups[0];
    run(animals, 5, { player: at });
    const near = (b) => b.x < at.x + 480 && b.x + b.w > at.x - 480 && b.y < at.y + 270 && b.y + b.h > at.y - 270;
    const from = performance.now();
    for (let i = 0; i < 600; i += 1) {
      animals.step(1 / 60, { player: { x: at.x + i * 0.5, y: at.y } });
      animals.drawables(near, i / 60);
    }
    const each = (performance.now() - from) / 600;
    assert.ok(each < 0.6, `${place}: ${each.toFixed(2)} ms a frame`); // about 0.1 on a quiet machine
  }
});

// ---------------------------------------------------------------- day and night

// The same place at an hour of the clock (24 minutes a day, one a second).
const clockOf = (day, hour) => ((day - 1) * 24 + hour) * 60;
const at = (place, hour, day = 1) => ({ ...worldOf(place), time: momentOf(clockOf(day, hour), place) });
const everything = () => true;
const nightly = (animals) => animals.groups.filter((g) => g.nightly);

test("everybody has their hours and a bed, and every place its own species of the night", () => {
  for (const [id, kind] of Object.entries(SPECIES)) assert.ok(kind.nightly || (DAYS[id]?.awake && DAYS[id].bed), `${id} never sleeps nor wakes`);
  for (const id of [...Object.keys(DAYS), ...Object.keys(GLOWS)]) assert.ok(SPECIES[id], `nobody is called ${id}`);
  assert.ok(Object.values(SPECIES).filter((kind) => kind.nightly).length >= 12);
  for (const place of PLACES) {
    assert.ok(speciesIn(place, true).length >= 2, `${place} has no night of its own`);
    assert.ok(speciesIn(place).every((kind) => !kind.nightly));
  }
});

test("what shines of them is a part of their picture, as big as it", () => {
  for (const id of Object.keys(GLOWS)) {
    if (id === "skyeel") continue;
    const how = { look: 0, pose: ["fly", "swim"].find((pose) => ["flutter", "swarm", "hover"].includes(SPECIES[id].mind) && pose === "fly") ?? "stand", frame: 0, view: "side" };
    const [picture, glow] = [animalPicture(id, how), animalGlow(id, how, { seen: true, bright: 1 })];
    assert.ok(glow, id);
    assert.deepEqual([glow.w, glow.h], [picture.w, picture.h], id);
  }
});

for (const place of PLACES) {
  test(`${place}: a day and a night, everybody goes to bed and gets up again`, () => {
    const world = at(place, 11);
    const animals = createAnimals(world);
    const ground = createGround(world);
    const player = { x: world.spawn.x, y: world.spawn.y };
    const mine = animals.all.filter((a) => !a.group.nightly);
    const night = nightly(animals).flatMap((g) => g.members);
    const early = mine.filter((a) => DAYS[a.species].awake === "day");
    const late = mine.filter((a) => DAYS[a.species].awake === "night");
    const slept = new Set();
    const bedtimes = new Map(); // the minute they went → how many
    const before = new Map();
    const waits = new Map();
    let out = 0;
    const dt = 1 / 15;
    for (let i = 0; i < (24 * 60) / dt; i += 1) {
      const clock = clockOf(1, 11) + i * dt;
      world.time = momentOf(clock, place);
      animals.step(dt, { player, people: [], vehicles: [] });
      if (i % 15) continue;
      const { hour, dark } = world.time;
      for (const a of animals.all) {
        assert.ok([a.x, a.y, a.z].every(Number.isFinite), a.id);
        const was = before.get(a);
        const seen = !a.hidden && a.alpha === 1;
        if (was?.seen && seen && !SPECIES[a.species].vanishes) assert.ok(Math.hypot(a.x - was.x, a.y - was.y) < 330, `${a.species} jumps at ${world.time.text}`);
        before.set(a, { x: a.x, y: a.y, seen });
        if (a.bed && !slept.has(a)) {
          slept.add(a);
          if (early.includes(a)) bedtimes.set(Math.floor(clock), (bedtimes.get(Math.floor(clock)) ?? 0) + 1);
        }
        waits.set(a, a.bed?.now === "way" ? (waits.get(a) ?? 0) + 1 : 0);
        assert.ok(waits.get(a) < 90, `${a.species} doesn't get to bed`);
        if (a.bed?.now === "in" && !a.hidden && !a.bed.z && SPECIES[a.species].ground !== "air") assert.ok([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => ground.stands(SPECIES[a.species].ground, a.x + dx, a.y + dy, 1)), `${a.species} sleeps off its ground`);
      }
      if (hour > 1 && hour < 3) for (const a of early) {
        assert.equal(a.bed?.now, "in", `${a.species} is up at ${world.time.text}`);
        assert.ok(a.pose === a.bed.pose || ["dog", "husky"].includes(a.species), `${a.species} should ${a.bed.pose}, not ${a.pose}`);
      }
      if (hour > 9.5 && hour < 11) for (const a of early) assert.equal(a.bed ?? null, null, `${a.species} is still in bed at ${world.time.text}`);
      if (dark === 0) assert.ok(night.every((a) => a.hidden), `the night is still about at ${world.time.text}`);
      if (hour > 1 && hour < 2) out = Math.max(out, night.filter((a) => !a.hidden && a.alpha === 1).length);
    }
    assert.ok(out >= 6, `only ${out} came at night`);
    if (late.length) assert.ok(late.some((a) => slept.has(a)));
    const most = Math.max(...bedtimes.values());
    assert.ok(most <= Math.max(4, early.length * 0.35), `${most} of ${early.length} went to bed in the same minute`);
  });
}

test("days that go by fast, night after night, break nothing", () => {
  for (const place of PLACES) for (const pace of [20, 120]) {
    const world = at(place, 18);
    const animals = createAnimals(world);
    const player = { x: world.spawn.x, y: world.spawn.y, moving: true };
    let nights = 0;
    let dark = false;
    for (let i = 0; i < 3 * 24 * 60 * (30 / pace); i += 1) {
      world.time = momentOf(clockOf(1, 18) + (i * pace) / 30, place);
      if (i % 200 === 0) Object.assign(player, animals.groups[(i / 200) % animals.groups.length].at);
      animals.step(1 / 30, { player, people: [], vehicles: [] });
      for (const a of animals.all) assert.ok(a.state !== "fly" || a.flight, `${a.species} flies nowhere in ${place} at ${world.time.text}`);
      if (world.time.dark > 0.9 !== dark) nights += (dark = !dark) ? 1 : 0;
    }
    assert.ok(nights >= 3, `${nights} nights`);
  }
});

test("each has its own place to sleep", () => {
  const meadow = createAnimals(at("meadow", 0, 2));
  run(meadow, 1);
  assert.ok(only(meadow, "hen").some((a) => a.hidden) && only(meadow, "hen").every((a) => a.hidden === Boolean(a.group.shed)), "the hens are in their shed");
  assert.ok(only(meadow, "cow").every((a) => !a.hidden && a.pose === "sleep" && !a.z), "the cows lie in the grass");
  assert.ok(only(meadow, "duck").every((a) => a.pose === "doze"), "the ducks sleep on the water");
  const city = createAnimals(at("neon", 0, 2));
  run(city, 1);
  const pigeons = only(city, "pigeon");
  assert.ok(pigeons.every((a) => a.z > 10), "the pigeons sit on a roof");
  const port = at("harbor", 0, 2);
  const seals = only(createAnimals(port), "seal");
  assert.ok(seals.length && seals.every((a) => a.bed.now === "in" && !createGround(port).wetAt(a.x, a.y - 1)), "the seals lie on the beach");
});

test("when the hour jumps everybody is at once where that hour has them", () => {
  const world = at("meadow", 12);
  const animals = createAnimals(world);
  run(animals, 2);
  const sheep = only(animals, "sheep");
  assert.ok(sheep.every((a) => !a.bed));
  world.time = momentOf(clockOf(1, 23.5), "meadow");
  animals.step(1 / 60, {});
  assert.ok(sheep.every((a) => a.bed.now === "in" && a.pose === "sleep"));
  assert.ok(only(animals, "firefly").some((a) => !a.hidden && a.alpha === 1));
  world.time = momentOf(clockOf(2, 11), "meadow");
  animals.step(1 / 60, {});
  assert.ok(sheep.every((a) => !a.bed) && only(animals, "firefly").every((a) => a.hidden));
});

test("rare ones come only some nights", () => {
  for (const [place, id] of [["meadow", "whitestag"], ["snow", "lynx"], ["rift", "dreamwhale"]]) {
    const nights = Array.from({ length: 12 }, (_, k) => only(createAnimals(at(place, 23.5, k + 1)), id).some((a) => !a.hidden && a.alpha > 0));
    const came = nights.filter(Boolean).length;
    assert.equal(came, 12 / SPECIES[id].some, `${id} came ${came} times`);
  }
});

test("somebody who sleeps can be petted, wakes a little cross, and sleeps on", () => {
  const animals = createAnimals(at("meadow", 0, 2));
  const [cow] = only(animals, "cow");
  const e = animals.pet(cow.id);
  assert.deepEqual([e.type, e.species, e.cross], ["pet", "cow", true]);
  assert.notEqual(cow.pose, "sleep");
  run(animals, 4);
  assert.equal(cow.pose, "sleep");
  assert.equal(animals.pet(only(animals, "dog")[0].id).cross, false);
});

test("few lamps, and none by day or without a clock", () => {
  for (const place of PLACES) {
    const bright = [createAnimals(worldOf(place)), createAnimals(at(place, 12))];
    for (const animals of bright) {
      run(animals, 1);
      assert.ok(animals.drawables(everything, 1).every((d) => !d.glow && !d.light), `${place} shines by day`);
    }
    assert.ok(nightly(bright[0]).flatMap((g) => g.members).every((a) => a.hidden));
    const animals = createAnimals(at(place, 23.5));
    run(animals, 1);
    const list = animals.drawables(everything, 1);
    const [glows, pools] = [list.filter((d) => d.glow), list.flatMap((d) => d.light ?? [])];
    assert.ok(glows.length >= 5, `${place}: ${glows.length} glows`);
    for (const g of animals.groups) {
      const screen = (b) => b.x < g.at.x + 480 && b.x + b.w > g.at.x - 480 && b.y < g.at.y + 270 && b.y + b.h > g.at.y - 270;
      const n = animals.drawables(screen, 1).filter((d) => d.glow).length;
      assert.ok(n <= 48, `${place}: ${n} glows on one screen`);
    }
    assert.ok(pools.length <= 20, `${place}: ${pools.length} pools`);
    for (const { x, y, r, color, power } of pools) assert.ok([x, y].every(Number.isFinite) && r >= 12 && r <= 110 && /^#[0-9a-f]{6}$/.test(color) && power > 0 && power <= 1);
    for (const d of glows) {
      assert.ok(d.key && d.glow.key && d.w > 0 && d.h > 0);
      d.glow.paint(gridSurface(d.w, d.h));
    }
  }
});

test("at night still means still too", () => {
  const animals = createAnimals(at("rift", 23.5), { still: true });
  const look = (t) => JSON.stringify(animals.drawables(everything, t).map((d) => [d.key, d.x, d.y, d.alpha, d.glow?.key, d.light]));
  assert.equal(look(1), look(4.7));
});
