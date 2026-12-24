// The townspeople: that a town lives (everyone walks, nobody through a wall or along the road, two who meet talk), that
// they make room for the owner, that what they say is true, that everybody has a home and a day, and that the small model
// is only ever one on this computer.
import assert from "node:assert/strict";
import http from "node:http";
import { join } from "node:path";
import { after, test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { ACTS, CROWD, FOLK, MANNERS, cheer, createRouter, createTown, doorNear, fadeOf, findPerson, hold, knock, liftOf, lineSeconds, poseOf, release, stepTown } = await import(join(PV, "townsfolk.js"));
const { DAYS, INDOORS, NIGHT, NIGHT_JOBS, SHIFTS, behindDoor, landmarks, onShift, planAt, planOf } = await import(join(PV, "folk-day.js"));
const { momentOf } = await import(join(PV, "world-day.js"));
const { createFolk: createCrowd } = await import(join(PV, "world-folk.js"));
const lines = await import(join(PV, "folk-lines.js"));
const voice = await import(join(PV, "folk-voice.js"));
const wear = await import(join(PV, "folk-wear.js"));
const { MEN, SLAVIC, WOMEN, namesInTurn } = await import(join(PV, "folk-names.js"));
const { folkVoice } = await import(join(PV, "sound-recipes.js"));
const { chooseModel, cleanLine, createFolk, ollamaAddress, talkPrompt } = await import(join(PV, "game-folk.mjs"));
const { buildWorld } = await import(join(PV, "world-model.js"));
const { BIOME_NAMES, SURFACE, TILE } = await import(join(PV, "city-kit.js"));
const { gridSurface } = await import(join(PV, "world-art.js"));
const { normalizeCharacter, paintCharacter, randomCharacter } = await import(join(PV, "player-art.js"));

const PLAN = { plan: { title: "Test" }, milestones: [1, 2, 3].map((m) => ({ id: `M${m}`, title: `Milestone ${m}`, tasks: Array.from({ length: 6 }, (_, i) => ({ id: `T${m}0${i}`, title: `Task ${i}`, status: "TODO", wave: 1 + (i >> 1), dependsOn: [] })) })) };
const FACTS = { owner: "Ana", build: "The Night Courier", what: "a delivery van", placed: 3, total: 14, done: { id: "T001", title: "Board page" }, doing: { robot: "Rade", id: "T002", title: "Sign-in form" }, waiting: 2, biome: "meadow" };
const talk = (a, b) => voice.exchange(a, b, FACTS, 0.4);
const cities = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, buildWorld(PLAN, null, { biome, seed: 11 })]));
const surfaceAt = (world, p) => world.surface[Math.floor((p.y - 1) / TILE) * world.tilesW + Math.floor(p.x / TILE)];

// A pavement, a road three tiles wide and a pavement.
const crossing = () => {
  const [tilesW, tilesH] = [40, 12];
  const surface = Uint8Array.from({ length: tilesW * tilesH }, (_, i) => (Math.floor(i / tilesW) >= 5 && Math.floor(i / tilesW) < 8 ? SURFACE.ROAD : SURFACE.WALK));
  return { tilesW, tilesH, w: tilesW * TILE, h: tilesH * TILE, solid: new Uint8Array(tilesW * tilesH), surface, buildings: [], props: [], things: [], seed: 1, biome: "meadow", site: null };
};

test("a town lives: everyone gets about, on the pavements, never in a wall, and they meet and talk", () => {
  for (const [biome, world] of Object.entries(cities)) {
    const town = createTown(world, { voice: talk });
    assert.ok(town.people.length >= FOLK.least && town.people.length <= FOLK.most, `${biome}: ${town.people.length} people`);
    const from = new Map(town.people.map((p) => [p.id, { x: p.x, y: p.y }]));
    const moved = new Set();
    let [seen, road, walls, said] = [0, 0, 0, 0];
    for (let frame = 0; frame < 90 * 60; frame += 1) {
      said += stepTown(town, 1 / 60, { player: world.spawn }).filter((e) => e.type === "say").length;
      if (frame % 20) continue;
      for (const p of town.people) {
        seen += 1;
        if (surfaceAt(world, p) === SURFACE.ROAD) road += 1;
        if (!town.router.free(p.x, p.y - 1)) walls += 1;
        if (Math.hypot(p.x - from.get(p.id).x, p.y - from.get(p.id).y) > 40) moved.add(p.id);
      }
    }
    assert.ok(moved.size > town.people.length * 0.85, `${biome}: only ${moved.size} of ${town.people.length} went anywhere`);
    assert.ok(road / seen < 0.06, `${biome}: ${((100 * road) / seen).toFixed(1)}% on the road`);
    assert.ok(walls / seen < 0.0002, `${biome}: ${walls} times in a wall`); // a foot may brush a corner for a moment
    assert.ok(said > 5, `${biome}: ${said} lines`); // in earshot of the owner: nobody else speaks
  }
});

test("the same city has the same people; an empty project has a handful, and none can be asked for", () => {
  const [a, b] = [createTown(cities.sand), createTown(cities.sand)];
  assert.deepEqual(a.people.map((p) => [p.name, p.job, p.look, p.x, p.y]), b.people.map((p) => [p.name, p.job, p.look, p.x, p.y]));
  assert.equal(createTown(buildWorld(null, null, { biome: "meadow", seed: 3 })).people.length, 5);
  assert.equal(createTown(cities.sand, { count: 0 }).people.length, 0);
});

test("two who talk stand still, side by side, and take turns", () => {
  const town = createTown(cities.harbor, { voice: talk });
  let checked = 0;
  for (let frame = 0; frame < 60 * 90 && checked < 40; frame += 1)
    for (const event of stepTown(town, 1 / 60, {})) {
      if (event.type !== "say") continue;
      const { a, b, lines, at } = event.chat;
      checked += 1;
      assert.equal(event.text, lines[at].text);
      assert.equal(event.person, lines[at].who ? b : a);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 34, `${Math.hypot(a.x - b.x, a.y - b.y)} px apart`);
      assert.ok(["sit", "fish", "warm"].includes(b.act) || poseOf(town, b).pose === "stand", `${poseOf(town, b).pose}: they stand still, or stay seated`);
    }
  assert.ok(checked >= 40);
  for (const chat of town.chats) for (const p of [chat.a, chat.b]) assert.equal(p.chat, chat);
});

test("nobody walks through a bench to talk to somebody behind it", () => {
  const world = crossing();
  const mask = new Uint8Array(world.tilesW * 4 * world.tilesH * 4);
  for (let y = 0; y < 4 * 4; y += 1) mask[y * world.tilesW * 4 + 50] = 1; // a thin wall at x = 200, down to y = 64
  const meetings = (walled) => {
    const town = createTown({ ...world, mask: walled ? mask : null }, { count: 2, voice: talk });
    let met = 0;
    for (let i = 0; i < 40; i += 1) {
      town.people.forEach((p, k) => Object.assign(p, { x: k ? 208 : 180, y: 40, state: "stay", act: null, chat: null, last: null, social: 0, until: Infinity, path: null }));
      town.chats = [];
      for (let k = 0; k < 60; k += 1) {
        met += stepTown(town, 1 / 60, {}).filter((e) => e.type === "meet").length;
        for (const p of town.people) assert.ok(town.router.free(p.x, p.y - 1), `${p.name} is in the wall`);
      }
    }
    return met;
  };
  assert.ok(meetings(false) > 5, "with nothing between them they do talk");
  meetings(true);
});

test("they jump out of the way of the bike, and only of a moving one", () => {
  const town = createTown(cities.meadow);
  const person = town.people[0];
  const near = { x: person.x - 20, y: person.y, vy: 0 };
  assert.equal(stepTown(town, 1 / 60, { vehicle: { ...near, vx: 0 } }).filter((e) => e.type === "jump").length, 0);
  const jumped = stepTown(town, 1 / 60, { vehicle: { ...near, vx: 200 } }).filter((e) => e.type === "jump");
  assert.ok(jumped.some((e) => e.person === person));
  const before = { x: person.x, y: person.y };
  for (let i = 0; i < 30; i += 1) stepTown(town, 1 / 60, {});
  assert.ok(Math.hypot(person.x - before.x, person.y - before.y) > 8);
  assert.ok(town.router.free(person.x, person.y - 1));
});

test("whoever stands by a wall, a bench or a grave gets out of the way too, wherever the bike comes from", () => {
  for (const [biome, world] of Object.entries(cities)) {
    const town = createTown(world);
    for (let i = 0; i < town.people.length; i += 5) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = town.people[i];
      if (p.state === "hop") continue; // jumped with a neighbour
      const [x, y] = [p.x, p.y];
      stepTown(town, 1 / 60, { vehicle: { x: x - ux * 20, y: y - uy * 20, vx: ux * 200, vy: uy * 200 } });
      assert.equal(p.state, "hop", `${biome}: ${p.name}`);
      for (let k = 0; k < 16 * (town.manners.float ? 2.4 : 1); k += 1) stepTown(town, 1 / 60, {});
      assert.ok(Math.hypot(p.x - x, p.y - y) > 8 && town.router.free(p.x, p.y - 1), `${biome}: ${p.name} jumped ${Math.hypot(p.x - x, p.y - y).toFixed(1)} px`);
    }
  }
});

test("someone spoken to stays until it's over; whoever sees a piece go in cheers", () => {
  const town = createTown(cities.neon, { voice: talk });
  const standing = town.people.find((p) => !p.act); // whoever sits stays seated, and looks where the bench does
  const { id } = standing;
  const person = hold(town, id, { x: standing.x + 30, y: standing.y });
  assert.equal(person.dir, "right");
  const at = { x: person.x, y: person.y };
  for (let i = 0; i < 1200; i += 1) stepTown(town, 1 / 60, {});
  assert.deepEqual({ x: person.x, y: person.y }, at);
  release(town, id);
  let went = false;
  for (let i = 0; i < 60 * 90 && !went; i += 1) {
    stepTown(town, 1 / 60, {});
    went = Math.hypot(person.x - at.x, person.y - at.y) > 10;
  }
  assert.ok(went, "and then they go on");
  assert.equal(hold(town, "folk:9999"), null);
  assert.equal(findPerson(null, id), null);
  const happy = cheer(town, town.people[5]);
  assert.ok(happy.includes(town.people[5]) && happy.every((p) => poseOf(town, p).pose === "cheer"));
});

test("with reduced motion nobody moves", () => {
  const town = createTown(cities.snow);
  const before = town.people.map((p) => [p.x, p.y]);
  for (let i = 0; i < 900; i += 1) assert.deepEqual(stepTown(town, 1 / 60, { still: true, vehicle: { ...town.people[0], vx: 200, vy: 0 } }), []);
  assert.deepEqual(town.people.map((p) => [p.x, p.y]), before);
});

test("a way leads around houses, and there is none into one", () => {
  const world = cities.rust;
  const router = createRouter(world);
  const town = createTown(world);
  let found = 0;
  let asked = 0;
  for (let i = 0; i < 40; i += 1) {
    const a = town.places[i * 9];
    const b = town.places.find((at) => Math.hypot(at.x - a.x, at.y - a.y) > 120 && Math.hypot(at.x - a.x, at.y - a.y) < 420);
    if (!b) continue;
    asked += 1;
    const way = router.way(a, b);
    if (!way) continue;
    found += 1;
    assert.deepEqual([way.at(-1).x, way.at(-1).y], [b.x, b.y]);
    for (const p of way) assert.ok(router.free(p.x, p.y - 1));
  }
  assert.ok(asked > 25 && found === asked, `${found} ways of ${asked}`);
  const house = world.buildings[0];
  assert.equal(router.way(town.places[0], { x: house.x + house.w / 2, y: house.y + house.h - 10 }), null);
});

test("a way over a road goes across it, never along it", () => {
  const world = crossing();
  const router = createRouter(world);
  for (const far of [3, 8, 14, 20, 27]) {
    const way = [{ x: 72, y: 60 }, ...router.way({ x: 72, y: 60 }, { x: 72 + far * TILE, y: 150 })];
    let along = 0;
    for (let i = 1; i < way.length; i += 1) {
      const [a, b] = [way[i - 1], way[i]];
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
      for (let k = 0; k < steps; k += 1) if (router.groundAt(a.x + ((b.x - a.x) * k) / steps, a.y + ((b.y - a.y) * k) / steps) === SURFACE.ROAD) along += Math.hypot(b.x - a.x, b.y - a.y) / steps;
    }
    assert.ok(along >= 40 && along < 80, `${far} tiles on: ${along.toFixed(0)} px of road, and it's 48 px wide`);
  }
});

test("everyone can be drawn in every pose", () => {
  const town = createTown(cities.orbit);
  for (const p of town.people.slice(0, 30)) for (const state of ["stay", "walk", "hop", "cheer"]) {
    const s = gridSurface(24, 34);
    paintCharacter(s, p.character, poseOf(town, { ...p, state }), 4, 8);
    assert.ok(s.data.some((v) => v), `${p.name}, ${state}`);
  }
});

// ---------------------------------------------------------------- every place has its own people

const crowds = Object.fromEntries(BIOME_NAMES.map((biome) => [biome, Array.from({ length: 200 }, (_, i) => {
  const who = voice.personality(biome, i, i * 7919);
  return { ...who, ...wear.dress(biome, who.job, i * 7919, who) };
})]));
const share = (people, fits) => people.filter(fits).length / people.length;

test("people are dressed for where they live", () => {
  assert.deepEqual([...wear.PLACES].sort(), [...BIOME_NAMES].sort());
  assert.deepEqual(Object.keys(MANNERS).sort(), [...BIOME_NAMES].sort());
  const top = (...styles) => ({ character: c }) => styles.includes(c.top.style);
  const hat = (...styles) => ({ character: c }) => styles.includes(c.hat.style);
  // nobody is out in the snow without a coat and something warm on the head, or on the moon without a suit
  assert.equal(share(crowds.snow, top("parka", "longcoat")), 1);
  assert.equal(share(crowds.snow, hat("furhat", "beanie", "headscarf", "turban", "kerchief")), 1);
  assert.equal(share(crowds.snow, ({ character: c }) => c.bottom.style === "trousers"), 1);
  assert.equal(share(crowds.orbit, (p) => top("spacesuit")(p) && hat("bubble")(p)), 1);
  // and nobody wears those anywhere else
  for (const biome of BIOME_NAMES) {
    if (biome !== "snow") assert.equal(share(crowds[biome], (p) => top("parka", "longcoat")(p) || hat("furhat")(p)), 0, biome);
    if (biome !== "orbit") assert.equal(share(crowds[biome], (p) => top("spacesuit")(p) || hat("bubble")(p)), 0, biome);
  }
  // what each of the others is known by
  const known = { meadow: [top("overalls", "shirt", "dress"), hat("sunhat")], sand: [top("robe"), hat("turban", "headscarf")], neon: [top("glowjacket"), ({ character: c }) => c.glasses.style === "visor"], rust: [top("overalls", "vest"), hat("goggles", "flatcap", "bowler")], harbor: [top("raincoat", "striped", "sweater"), hat("beanie", "souwester", "cap")], cave: [hat("headlamp")], rift: [top("lightrobe"), hat("halo")] };
  for (const [biome, signs] of Object.entries(known)) for (const sign of signs) {
    const here = share(crowds[biome], sign);
    assert.ok(here > 0.2, `${biome}: only ${here}`);
    for (const other of BIOME_NAMES) if (!["orbit", "snow", biome].includes(other)) assert.ok(here > share(crowds[other], sign), `${sign} is as common in ${other} as in ${biome}`);
  }
});

test("a place decides the clothes, never who may live there", () => {
  for (const biome of BIOME_NAMES) {
    assert.equal(new Set(crowds[biome].map((p) => p.character.skin)).size, 8, `${biome}: every skin`);
    assert.ok(new Set(crowds[biome].map((p) => p.character.hair.style)).size > 14, biome);
    assert.ok(new Set(crowds[biome].map((p) => JSON.stringify(p.character))).size > 190, `${biome}: nobody has a double`);
    assert.ok(share(crowds[biome], (p) => p.holds) > 0.5, `${biome}: something in the hand`);
  }
  assert.deepEqual(wear.dress("rust", "welder", 5), wear.dress("rust", "welder", 5));
  assert.equal(wear.dress("nowhere", "nothing", 1).character.version, 1);
});

test("the owner dresses for the place too, and stays who they are", () => {
  const same = (c) => JSON.stringify([c.skin, c.eyes, c.hair, c.beard, c.glasses, c.build]);
  for (let i = 0; i < 300; i += 1) {
    const own = randomCharacter(i * 31);
    const before = JSON.stringify(own);
    assert.deepEqual(wear.dressFor("meadow", own), own, "at home they wear their own things");
    for (const biome of wear.PLACES) {
      const worn = wear.dressFor(biome, own);
      assert.equal(same(worn), same(own), `${biome}: another face`);
      assert.deepEqual(normalizeCharacter(worn), worn, `${biome}: not a whole character`);
      if (biome === "orbit") assert.ok(worn.top.style === "spacesuit" && (worn.hat.style === "bubble" || worn.hat.glass), "no air");
      if (biome === "snow") assert.ok(worn.top.style === "parka" && worn.hat.style !== "none" && worn.bottom.style === "trousers", "cold");
      if (["headscarf", "turban"].includes(own.hat.style)) assert.equal(worn.hat.style, own.hat.style, `${biome}: the head covering came off`);
    }
    assert.equal(JSON.stringify(own), before, "their own clothes were changed");
  }
  assert.equal(wear.dressFor("snow", { top: { style: "tee", color: "#4aa84e" } }).top.color, "#4aa84e", "the coat is in their colour");
  assert.deepEqual(wear.dressFor(undefined, null), normalizeCharacter(null));
});

test("the trade shows: every job has its clothes, and everything carried is drawn at the hand", () => {
  // the people of the towns themselves: some trades belong to a place in the land, and a few to the old and the children
  const jobs = new Set([...Object.values(cities).flatMap((world) => createTown(world).people.map((p) => p.job)), ...NIGHT_JOBS]);
  for (const trade of wear.TRADES) assert.ok(jobs.has(trade), `nobody is a ${trade}`);
  for (const job of jobs) assert.ok(wear.TRADES.includes(job), `${job} has no clothes`);
  for (const p of Object.values(crowds).flat()) assert.ok(p.holds === null || wear.HELD[p.holds], `${p.job} holds ${p.holds}`);
  assert.ok(crowds.harbor.filter((p) => p.job === "fisher").every((p) => p.holds === "rod" && p.character.hat.style === "souwester"));
  for (const [name, { rows, grip }] of Object.entries(wear.HELD)) {
    assert.ok(grip[0] < Math.max(...rows.map((r) => r.length)) && grip[1] < rows.length, name);
    for (const dir of ["down", "up", "left", "right"]) {
      const s = gridSurface(24, 34);
      wear.paintHeld(s, name, { dir, pose: "walk", step: 1 }, 4, 8);
      assert.ok(s.data.filter((v) => v).length > 12, `${name}, ${dir}`);
    }
    const none = gridSurface(24, 34);
    wear.paintHeld(none, name, { dir: "down", pose: "cheer" }, 4, 8);
    assert.ok(!none.data.some((v) => v), "nothing in the hands when they're up");
  }
});

test("they move the way the place lets them: slow in the heat, off the ground only on the moon", () => {
  const pace = (biome) => createTown(cities[biome]).people.reduce((sum, p, _, all) => sum + p.pace / all.length, 0);
  assert.ok(pace("sand") < pace("rust") && pace("rust") < pace("neon"));
  for (const biome of ["meadow", "orbit"]) {
    const town = createTown(cities[biome]);
    let [most, landed] = [0, 0];
    const before = new Map();
    for (let i = 0; i < 1500; i += 1) {
      // now and then a bike, a word with someone, a cheer: whatever they are stopped by
      const vehicle = i % 300 > 280 ? { ...town.people[i % 7], vx: 180, vy: 0 } : null;
      if (i % 400 === 390) hold(town, town.people[9].id, null);
      if (i % 400 === 399) release(town, town.people[9].id);
      if (i === 900) cheer(town, town.people[3]);
      stepTown(town, 1 / 60, { player: null, vehicle });
      for (const p of town.people) {
        const lift = liftOf(town, p);
        most = Math.max(most, lift);
        assert.ok(Number.isInteger(lift) && lift >= 0 && lift <= 12);
        assert.ok(Math.abs(lift - (before.get(p.id) ?? 0)) <= 2, `from ${before.get(p.id)} to ${lift} px in one frame`);
        before.set(p.id, lift);
        if (p.state !== "walk" || p.gait.foot === null) continue;
        landed += 1;
        assert.ok(lift <= 1 || p.fall, `${lift} px up as the foot comes down`);
      }
      assert.equal(liftOf(town, town.people[0], { still: true }), 0);
    }
    assert.ok(biome === "orbit" ? most >= 11 : most === 0, `${biome}: ${most} px`);
    assert.ok(landed > 100);
  }
});

test("every place has its own talk, and nobody mentions clothes that aren't there", () => {
  const heard = Object.fromEntries(BIOME_NAMES.map((biome) => {
    const lines = new Set();
    const people = crowds[biome];
    for (let k = 0; k < 6000; k += 1) for (const { text } of voice.exchange(people[k % 200], people[(k * 7 + 3) % 200], { biome }, ((k * 37) % 6000) / 6000)) lines.add(text);
    for (const kind of ["jump", "hello"]) for (let k = 0; k < 40; k += 1) lines.add(voice.callOut(kind, { biome }, k / 40));
    for (const p of people) for (const topic of [null, "job", "place"]) for (const text of voice.answer(p, topic, { biome }).lines) lines.add(text);
    return [biome, lines];
  }));
  for (const biome of BIOME_NAMES) {
    const own = [...heard[biome]].filter((line) => BIOME_NAMES.every((other) => other === biome || !heard[other].has(line)));
    assert.ok(own.length > 35, `${biome}: ${own.length} lines of its own`);
    for (const line of own) assert.ok(line.length <= 190 && !/[{}]|undefined/.test(line), line);
    assert.ok(voice.factLines({ biome })[0].length < 240);
  }
  assert.ok(![...heard.orbit].some((line) => /clouds|new hat/.test(line)));
  const [dressed, plain] = [crowds.rust.find((p) => p.character.hat.style === "goggles"), crowds.rust.find((p) => p.character.hat.style !== "goggles")];
  const says = (b) => Array.from({ length: 900 }, (_, k) => voice.exchange(crowds.rust[0], b, { biome: "rust" }, k / 900)[0].text).some((text) => text.includes("goggles"));
  assert.deepEqual([says(dressed), says(plain)], [true, false]);
});

// ---------------------------------------------------------------- what they say

const everyLine = (facts) => {
  const lines = new Set();
  const people = Array.from({ length: 12 }, (_, i) => voice.personality(facts.biome ?? "meadow", i, i * 31));
  for (let k = 0; k < 200; k += 1) for (const { text } of voice.exchange(people[k % 12], people[(k + 5) % 12], facts, k / 200)) lines.add(text);
  for (const person of people) for (const topic of [null, "job", "build", "news", "crew"]) for (const text of voice.answer(person, topic, facts).lines) lines.add(text);
  for (const kind of ["jump", "cheer", "hello"]) for (let k = 0; k < 10; k += 1) lines.add(voice.callOut(kind, facts, k / 10));
  return [...lines, ...people.map((p) => voice.farewell(p, facts))];
};

test("every line is whole, short enough to read, and there are enough of them", () => {
  for (const biome of BIOME_NAMES) for (const facts of [{ ...FACTS, biome }, { owner: "", biome }, {}]) {
    const lines = everyLine(facts);
    assert.ok(lines.length > 90, `${lines.length} lines`);
    for (const text of lines) {
      assert.ok(text.trim() && !/[{}]|undefined|null|NaN|""/.test(text), text);
      assert.ok(text.length <= 190, `${text.length}: ${text}`);
    }
    for (const text of voice.exchange({ name: "A", job: "baker" }, { name: "B", job: "miller" }, facts, 0.99).map((l) => l.text)) assert.ok(lineSeconds(text) < 7, text);
  }
});

test("they only say what is true: no finished work, no parts and no robots that aren't there", () => {
  const nothing = everyLine({ owner: "Ana", biome: "meadow" }).join("\n");
  assert.ok(!/They finished|is done\.|parts are in|Nothing on the plinth|on the board for|is working on/.test(nothing), nothing);
  const all = everyLine(FACTS).join("\n");
  for (const part of ["Board page", "Sign-in form", "3 of 14", "The Night Courier", "2 things on the board"]) assert.ok(all.includes(part), part);
  assert.ok(!all.includes("It's really finished"));
  assert.ok(everyLine({ ...FACTS, placed: 14 }).join("\n").includes("It's really finished"));
  const known = voice.factLines(FACTS).join("\n");
  assert.ok(known.includes("3 of 14 parts") && known.includes("Rade works on \"Sign-in form\""));
  assert.ok(voice.factLines({}).join("\n").includes("Nothing is being built yet"));
});

test("in another town they have only heard of the build, and nobody there knows the crew", () => {
  for (const biome of BIOME_NAMES) for (const build of ["The Night Courier", null]) {
    const facts = { owner: "Ana", biome, build: null, away: { build, where: "in the desert bazaar" } };
    const lines = everyLine(facts);
    for (const text of lines) assert.ok(text.trim() && text.length <= 190 && !/[{}]|undefined|null|NaN|""/.test(text), text);
    const all = lines.join("\n");
    assert.equal(all.includes("The Night Courier"), Boolean(build), biome);
    assert.ok(!/\b(Sveta|Rade|Toma|Vida|Spasa)\b|parts are in|First comes the plan|on the board/.test(all), biome);
    const known = voice.factLines(facts).join("\n");
    assert.ok(known.includes("Ana is only visiting") && !/Five robots|The town is building/.test(known), known);
    assert.equal(known.includes("The Night Courier. It stands far away, in the desert bazaar"), Boolean(build));
  }
  assert.equal(voice.topicLabel("build", { away: { build: "The Night Courier", where: "at the port" } }), "Have you heard of The Night Courier?");
});

test("neighbours are different people", () => {
  for (const biome of BIOME_NAMES) {
    const people = Array.from({ length: FOLK.most }, (_, i) => voice.personality(biome, i, i));
    assert.equal(new Set(people.map((p) => p.name)).size, FOLK.most, `${biome}: two with the same name`);
    assert.ok(new Set(people.map((p) => p.job)).size >= 16, biome);
    for (const p of people) assert.ok(p.about && voice.NATURE_NAMES.includes(p.nature));
  }
});

// ---------------------------------------------------------------- names, and who carries them

const all = (lists) => Object.values(lists).flat();
const LONG_HAIR = ["bob", "wavy", "long", "longcurly", "curlybob", "fringe", "braids", "sidebraid", "ponytail", "puffs", "bun", "buns", "crownbraid", "chignon", "afro", "pigtails"];

test("a woman has a woman's name and a man a man's, and no name is in both lists", () => {
  const [women, men] = [new Set(all(WOMEN)), new Set(all(MEN))];
  assert.equal(women.size, all(WOMEN).length);
  assert.equal(men.size, all(MEN).length);
  assert.ok(women.size >= 190 && men.size >= 190, "enough for the fullest town");
  for (const name of women) assert.ok(!men.has(name), `${name} is in both`);
  // names used for both, or heard the other way in Serbian, and the crew's own
  for (const name of ["Vanja", "Saša", "Sasha", "Andrea", "Nikita", "Kim", "Robin", "Alex", "Sam", "Noa", "Mika", "Sveta", "Rade", "Toma", "Vida", "Spasa"]) assert.ok(!women.has(name) && !men.has(name), name);
  for (const biome of BIOME_NAMES) for (let i = 0; i < 400; i += 1) {
    const p = voice.personality(biome, i, i * 31, { town: `t${i % 7}` });
    assert.ok((p.woman ? women : men).has(p.name), `${p.name} is ${p.woman ? "a woman" : "a man"}`);
  }
});

test("one look says who it is: hair, beard and clothes go with the name, in all nine places", () => {
  for (const biome of BIOME_NAMES) {
    const people = Array.from({ length: 400 }, (_, i) => {
      const who = voice.personality(biome, i, i * 104729);
      return { ...who, ...wear.dress(biome, who.job, who.seed, who) };
    });
    assert.equal(share(people, (p) => p.woman), 0.5, biome);
    for (const { name, woman, age, character: c } of people) {
      if (woman) {
        assert.equal(c.beard.style, "none", `${name} has a beard`);
        assert.ok(LONG_HAIR.includes(c.hair.style), `${name}: ${c.hair.style}`);
        assert.equal(c.extras.includes("lashes"), age !== "child", name);
      } else {
        assert.ok(!["dress", "pinafore", "longcoat"].includes(c.top.style) && !["skirt", "longskirt"].includes(c.bottom.style), `${name}: ${c.top.style}, ${c.bottom.style}`);
        assert.ok(!["headscarf", "wreath"].includes(c.hat.style) && !c.extras.includes("lashes") && !c.extras.includes("earrings"), `${name}: ${c.hat.style}, ${c.extras}`);
        if (age !== "child" && ["ponytail", "dreads", "topknot", "mullet", "afro"].includes(c.hair.style)) assert.notEqual(c.beard.style, "none", `${name}: long hair and nothing that says it's a man`);
      }
      if (age === "child") assert.equal(c.beard.style, "none", `${name} is a child`);
    }
    assert.ok(share(people.filter((p) => !p.woman && p.age !== "child"), (p) => p.character.beard.style !== "none") > 0.5, biome);
    assert.ok(share(people, (p) => p.age === "child") > 0.07 && share(people, (p) => p.age === "old") > 0.09, biome);
  }
  // without being told, the seed decides, and still nothing is mixed up
  for (let i = 0; i < 500; i += 1) {
    const { character: c } = wear.dress("harbor", "neighbour", i);
    assert.ok(!(c.beard.style !== "none" && c.extras.includes("lashes")));
  }
});

test("the names are a mixture, whichever town it is", () => {
  for (const town of ["a", "b", "c"]) for (const woman of [true, false]) for (const many of [20, 60, 190]) {
    const names = namesInTurn(woman, town).slice(0, many);
    const part = (fits) => names.filter((n) => fits(n.origin)).length / many;
    const [slavic, german] = [part((o) => SLAVIC.includes(o)), part((o) => o === "german")];
    assert.ok(slavic > 0.33 && slavic < 0.48, `${town}: Slavic ${slavic}`);
    assert.ok(german > 0.08 && german < 0.22, `${town}: German ${german}`);
    assert.ok(new Set(names.map((n) => n.origin)).size > 8);
  }
});

test("what they say agrees with who they are, and with who they talk to", () => {
  const people = crowds.meadow.filter((p) => p.age === "grown").slice(0, 40);
  let checked = 0;
  for (let i = 0; i < 40; i += 1) for (let k = 0; k < 300; k += 1) {
    const [a, b] = [people[i], people[(i * 7 + 3) % 40]];
    if (a === b) continue;
    for (const { who, text } of voice.exchange(a, b, { biome: "meadow" }, k / 300)) {
      const [speaker, other] = who ? [b, a] : [a, b];
      if (/\bmy (wife|husband)\b/i.test(text)) assert.ok(new RegExp(`my ${speaker.woman ? "husband" : "wife"}`, "i").test(text), `${speaker.name}: ${text}`);
      if (/\byour (wife|husband)\b/i.test(text)) assert.ok(text.includes(other.woman ? "your husband" : "your wife"), `to ${other.name}: ${text}`);
      if (/\bAs a (girl|boy)\b/.test(text)) assert.ok(text.includes(speaker.woman ? "As a girl" : "As a boy"), `${speaker.name}: ${text}`);
      checked += /wife|husband|As a (girl|boy)/.test(text);
    }
  }
  assert.ok(checked > 60, `${checked}`);
  assert.equal(voice.whoIs({ woman: true, age: "grown", years: 41 }), "a woman of about 41");
  assert.equal(voice.whoIs({ woman: false, age: "child", years: 8 }), "a boy of 8");
  assert.ok(talkPrompt({ ...QUESTION, person: { ...PERSON, who: "a woman of about 41" } }).includes("a woman of about 41"), "the small model knows it too");
  const [small, grown] = [crowds.sand.filter((p) => p.age === "child"), crowds.sand.filter((p) => p.age === "grown")];
  for (let k = 0; k < 400; k += 1) for (const [a, b] of [[small[k % small.length], small[(k + 1) % small.length]], [small[k % small.length], grown[k % grown.length]]])
    for (const { who, text } of voice.exchange(a, b, { biome: "sand" }, k / 400)) if (!who || b.age === "child") assert.ok(!/my (wife|husband)/i.test(text), `a child: ${text}`);
});

test("each has a voice of their own, and it's a woman's or a man's", () => {
  const people = createTown(cities.neon).people;
  const voices = people.map((p) => folkVoice({ seed: p.seed, woman: p.woman, age: p.years, biome: p.biome, job: p.job, nature: p.nature }));
  const middle = (woman) => voices.filter((_, i) => people[i].age === "grown" && people[i].woman === woman).map((v) => v.hz).sort((a, b) => a - b).at(40);
  assert.ok(middle(true) > middle(false) * 1.3, `${middle(true)} and ${middle(false)} Hz`);
  assert.ok(new Set(voices.map((v) => `${v.hz.toFixed(1)}:${v.tract.toFixed(3)}`)).size > people.length * 0.97, "nobody sounds like somebody else");
});

// ---------------------------------------------------------------- where they are, and what they do

test("they are spread as in life: a crowd at the market, one at the lighthouse, and the streets aren't empty", () => {
  for (const [biome, world] of Object.entries(cities)) {
    const town = createTown(world);
    assert.ok(town.people.length <= CROWD[biome], biome);
    const kinds = new Set(world.spots.map((s) => s.kind));
    const at = (kind) => town.people.filter((p) => p.spot?.kind === kind).length;
    if (kinds.has("market")) assert.ok(at("market") >= 5, `${biome}: ${at("market")} at the market`);
    if (kinds.has("lighthouse")) assert.equal(at("lighthouse"), 1, biome);
    const visited = world.spots.filter((s) => town.people.some((p) => p.spot === s)).length;
    assert.ok(visited > world.spots.length * 0.6, `${biome}: only ${visited} of ${world.spots.length} spots have somebody`);
    assert.ok(share(town.people, (p) => !p.spot) > 0.25, `${biome}: nobody left in the streets`);
    assert.equal(new Set(town.people.map((p) => p.name)).size, town.people.length, `${biome}: two with the same name`);
    assert.equal(new Set(town.people.map((p) => p.place)).size, town.people.length, `${biome}: two in one place`);
    const doing = new Set();
    for (let i = 0; i < 60 * 30; i += 1) {
      stepTown(town, 1 / 60, { player: world.spawn });
      if (i % 60 === 0) for (const p of town.people) if (p.act) doing.add(p.act);
    }
    assert.ok(doing.size >= 4 && [...doing].every((act) => ACTS[act]), `${biome}: only ${[...doing]}`);
  }
  assert.ok(createTown(cities.neon).people.length > 1.8 * createTown(cities.meadow).people.length, "the night city is the full one");
});

test("a house with a yard has somebody in it now and then: grown-ups at the washing, children at play", () => {
  const world = { ...cities.meadow, buildings: cities.meadow.buildings.map((b) => ({ ...b, yard: { x: b.x, y: b.y + b.h, w: b.w, h: 3 * TILE } })) };
  const town = createTown(world);
  const yards = town.places.filter((at) => at.kind === "yard");
  const there = town.people.filter((p) => p.place?.kind === "yard");
  assert.ok(yards.length > 40 && there.length > 5 && there.length < town.people.length * 0.3, `${there.length} people in ${yards.length} places`);
  for (const p of town.people) if (p.act === "play") assert.equal(p.age, "child", `${p.name} plays`);
  assert.ok(yards.every((at) => town.router.free(at.x, at.y - 1)));
});

test("where the owner goes there are people, and nobody appears before their eyes", () => {
  const town = createTown(cities.neon);
  const door = town.places.find((at) => at.kind === "door" && !at.spot);
  const player = { x: door.x, y: door.y, moving: false };
  const near = (p) => Math.abs(p.x - player.x) < 420 && Math.abs(p.y - player.y) < 290;
  stepTown(town, 1 / 60, { player }); // as they come into the world, everyone is already there
  for (let i = 0; i < 60 * 40; i += 1) {
    const before = town.people.map((p) => [p, p.x, p.y]);
    player.x += Math.sin(i / 700) * 0.9;
    stepTown(town, 1 / 60, { player });
    for (const [p, x, y] of before) if (Math.hypot(p.x - x, p.y - y) > 60) assert.ok(Math.abs(p.x - player.x) >= 240 || Math.abs(p.y - player.y) >= 135, `${p.name} appeared on the screen`);
  }
  assert.ok(town.people.filter(near).length >= Math.min(20, town.places.filter(near).length * 0.25), `${town.people.filter(near).length} people around`);
});

test("they wait at the kerb while something comes, but not for ever, and step aside for the owner", () => {
  const town = createTown(crossing(), { count: 1 });
  const [p] = town.people;
  const cross = (traffic) => {
    Object.assign(p, { x: 200, y: 70, state: "walk", act: null, seat: null, held: false, chat: null, waits: 0, path: [{ x: 200, y: 150 }], place: { x: 200, y: 150, dir: "down", taken: p.id } });
    for (let i = 0; i < 1500; i += 1) {
      stepTown(town, 1 / 60, { traffic });
      if (p.y > 140) return i / 60;
    }
    return Infinity;
  };
  const free = cross([]);
  assert.ok(free < 10, `${free} s with nothing coming`);
  const car = { x: 150, y: 100, angle: 0, speed: 60, layer: "road" };
  const waited = cross([car]) - free;
  assert.ok(waited > 3 && waited < 8, `they waited ${waited} s`);
  assert.ok(Math.abs(cross([{ ...car, layer: "air" }]) - free) < 0.3, "nobody waits for what flies");
  assert.ok(Math.abs(cross([{ ...car, x: 330 }]) - free) < 0.3, "or for what has gone by");
  Object.assign(p, { x: 200, y: 60, state: "stay", until: Infinity, path: null });
  for (let i = 0; i < 60; i += 1) stepTown(town, 1 / 60, { player: { x: 186 + i * 0.4, y: 60, moving: true, dir: "right" } });
  assert.ok(Math.hypot(p.x - 200, p.y - 60) > 6, "a step to the side");
});

test("three hundred and eighty people cost next to nothing", () => {
  const town = createTown(cities.neon, { voice: talk });
  assert.ok(town.people.length > 300, `${town.people.length}`);
  const car = { x: 0, y: 0, angle: 0, speed: 50, layer: "road" };
  for (let i = 0; i < 300; i += 1) stepTown(town, 1 / 60, { player: cities.neon.spawn, traffic: [car] });
  const from = performance.now();
  for (let i = 0; i < 1800; i += 1) stepTown(town, 1 / 60, { player: cities.neon.spawn, traffic: [car] });
  const each = (performance.now() - from) / 1800;
  assert.ok(each < 0.6, `${each.toFixed(3)} ms a frame`);
});

// ---------------------------------------------------------------- what they know about the world

// ---------------------------------------------------------------- their day

const HOUR = 60; // of the world's minutes: one a second
const at = (biome, hour, day = 2) => momentOf(((day - 1) * 24 + hour) * HOUR, biome);
// A town at this hour, and the clock running from there: run(minutes, each) in steps of a twentieth of a second.
function townAt(biome, hour, { player = cities[biome].spawn, pace = 1, day = 2 } = {}) {
  const town = createTown(cities[biome], { voice: talk });
  let clock = ((day - 1) * 24 + hour) * HOUR;
  const now = { player: { x: player.x, y: player.y } };
  const step = () => stepTown(town, 0.05, { ...now, time: momentOf(clock, biome) });
  step();
  return { town, now, time: () => momentOf(clock, biome), run(minutes, each = () => {}) {
    for (const end = clock + minutes; clock < end; each(town)) {
      clock += 0.05 * pace;
      step();
    }
  } };
}
const everybody = (town) => [...town.people, ...town.indoors];

test("without a clock nobody has a home or a bedtime: the town is the one it was", () => {
  const [a, b] = [createTown(cities.meadow), createTown(cities.meadow)];
  for (let i = 0; i < 1200; i += 1) {
    stepTown(a, 0.05, { player: cities.meadow.spawn });
    stepTown(b, 0.05, { player: cities.meadow.spawn, time: undefined });
  }
  assert.deepEqual(a.people.map((p) => [p.id, p.x, p.y, p.act]), b.people.map((p) => [p.id, p.x, p.y, p.act]));
  assert.deepEqual([a.day, a.doors, a.indoors.length, a.people.length], [null, undefined, 0, CROWD.meadow]);
});

test("each place has its own day: siesta, shifts, rush hours, boats at four, shadows, and few are out at night", () => {
  const out = Object.fromEntries(BIOME_NAMES.map((biome) => {
    const people = everybody(townAt(biome, 12).town);
    const share = (hour, day = 2) => people.filter((p) => !INDOORS.has(planAt(planOf(p, biome, day), hour).what)).length / CROWD[biome];
    for (const p of people) for (const day of [1, 2, 30]) {
      const plan = planOf(p, biome, day);
      assert.deepEqual(plan, planOf(p, biome, day));
      assert.equal(plan[0][0], 0);
      assert.ok(plan.every(([hour], i) => hour >= 0 && hour < 24 && (!i || hour > plan[i - 1][0])), `${biome} ${p.job}: ${JSON.stringify(plan)}`);
      assert.ok(plan.some(([, what]) => what === "in"), `${p.job} never sleeps`);
    }
    return [biome, { share, people, doing: (hour, what) => people.filter((p) => what.includes(planAt(planOf(p, biome, 2), hour).what)).length }];
  }));
  for (const biome of BIOME_NAMES) if (biome !== "neon") assert.ok(out[biome].share(10) > 0.7 && out[biome].share(3) < 0.34 && out[biome].share(3) > 0.03, `${biome}: ${out[biome].share(10)} by day, ${out[biome].share(3)} at night`);
  for (const biome of ["meadow", "sand", "snow", "harbor", "orbit", "cave"]) assert.ok(out[biome].share(2) < 0.17, `${biome}: about one in eight, not ${out[biome].share(2)}`);
  assert.ok(out.sand.share(14.5) < 0.2 && out.sand.share(20.5) > 0.9 && out.sand.share(23.9) < 0.5, "siesta, then a full bazaar till eleven");
  assert.ok(out.snow.share(18.5) < 0.5 && out.meadow.share(18.5) > 0.6, "short days in the snow");
  assert.ok(Math.min(...[20.5, 22, 23.5].map((h) => out.neon.share(h))) > Math.max(...[4.5, 9.5, 11, 14].map((h) => out.neon.share(h))), "the night city is fullest at night");
  assert.ok(out.neon.share(7.5) > 1.5 * out.neon.share(8.6) && out.neon.share(17.6) > 1.4 * out.neon.share(15), "and has its rush hours");
  assert.ok(out.harbor.doing(4.6, ["boats"]) >= 5 && out.harbor.doing(3, ["boats"]) === 0, "fishers out at four");
  assert.ok(out.rift.doing(22, ["shade"]) > 8 && out.rift.doing(12, ["shade"]) === 0, "the shadows come out");
  const shift = out.rust.people.filter((p) => onShift(p, "rust"));
  assert.ok(shift.length > 40);
  for (const change of SHIFTS) assert.ok(shift.filter((p) => planOf(p, "rust", 2).some(([hour, what]) => what === "work" && Math.abs(hour - change) < 0.75)).length > 8, `nobody starts at ${change}`);
  const [bell, loose] = ["cave", "meadow"].map((biome) => out[biome].people.filter((p) => p.age === "grown" && !p.night).map((p) => planOf(p, biome, 2).at(-1)[0]));
  const spread = (hours) => { const mean = hours.reduce((sum, h) => sum + h / hours.length, 0); return Math.sqrt(hours.reduce((sum, h) => sum + (h - mean) ** 2 / hours.length, 0)); };
  assert.ok(spread(bell) < 0.25 && spread(loose) > 2 * spread(bell), `in the caves everybody hears the same bell: ${spread(bell)}, ${spread(loose)}`);
});

test("a whole day in every place: everybody gets out and home again, nobody is stuck, no crowd at a door", () => {
  for (const biome of BIOME_NAMES) {
    const { town, run, time } = townAt(biome, 8, { pace: 4 }); // four times as fast as a real day
    const all = everybody(town).length;
    assert.ok(town.doors.length > cities[biome].buildings.length * 0.75, `${biome}: ${town.doors.length} doors can be reached`);
    assert.equal(new Set(everybody(town).map((p) => p.name)).size, all, `${biome}: two of one name`);
    assert.equal(all - CROWD[biome], everybody(town).filter((p) => p.night).length);
    const [still, wentIn, cameOut] = [new Map(), new Set(), new Set()];
    const [due, took] = [new Map(), []]; // since when they should be in; the seconds it took them
    let frame = 0;
    run(24 * HOUR, () => {
      frame += 1;
      if (frame % 10) return;
      assert.equal(town.people.length + town.indoors.length, all);
      const doors = new Map();
      for (const p of town.people) {
        assert.ok(p.state !== "in" && !p.inside);
        if (["door", "into", "out"].includes(p.state)) doors.set(p.goal, (doors.get(p.goal) ?? 0) + 1);
        if (p.state === "into") wentIn.add(p.id);
        if (p.state === "out") cameOut.add(p.id);
        if (p.state !== "walk" && !p.goal) continue;
        const was = still.get(p.id);
        if (was?.x === p.x && was?.y === p.y) was.times += 1;
        else still.set(p.id, { x: p.x, y: p.y, times: 0 });
        assert.ok(still.get(p.id).times < 30, `${biome}: ${p.name} is stuck at ${p.x}, ${p.y} (${p.state}, ${time().text})`);
      }
      assert.ok(Math.max(0, ...doors.values()) <= 4, `${biome}: a crowd at a door at ${time().text}`);
      const inside = town.people.filter((p) => INDOORS.has(p.what)).map((p) => p.id);
      for (const [id, since] of due) if (!inside.includes(id)) {
        took.push((time().clock - since) / 4);
        due.delete(id);
      }
      for (const id of inside) if (!due.has(id)) due.set(id, time().clock);
    });
    assert.ok(wentIn.size > all * 0.75 && cameOut.size > all * 0.6, `${biome}: ${wentIn.size} went in at a door and ${cameOut.size} came out, of ${all}`);
    took.sort((a, b) => a - b);
    const [half, most, last] = [0.5, 0.95, 1].map((k) => took[Math.ceil(took.length * k) - 1]);
    assert.ok(took.length > all * 0.9 && half < 20 && most < 60 && last < 170, `${biome}: half were in after ${half.toFixed(0)} seconds, the last after ${last.toFixed(0)}`); // from the mountain it's a long way
  }
});

test("somebody walks home, stands at the door, fades into it and is gone; in the morning they come out of it", () => {
  const { town, run } = townAt("meadow", 18.5);
  const states = new Map(town.people.map((p) => [p.id, []]));
  const homes = new Map(everybody(town).map((p) => [p.id, p.lives]));
  let steps = 0;
  run(7 * HOUR, () => {
    for (const p of town.people) {
      const list = states.get(p.id) ?? states.set(p.id, []).get(p.id);
      if (list.at(-1) !== p.state) list.push(p.state);
      if (p.state === "into" && fadeOf(town, p) < 0.7) steps += 1;
      if (p.state === "door") assert.ok(poseOf(town, p).dir === "up" && Math.hypot(p.x - p.goal.x, p.y - p.goal.y) < 9, "with their back to us, at the door");
    }
  });
  const gone = town.indoors.filter((p) => states.has(p.id));
  assert.ok(gone.length > 80 && steps > 100);
  for (const p of gone.filter((q) => states.get(q.id).length)) assert.match(states.get(p.id).join(" "), /walk door into$/, p.name);
  for (const p of gone.filter((q) => !q.night && q.what === "in")) assert.equal(p.inside, p.lives);
  assert.ok(gone.filter((p) => p.lives === homes.get(p.id)).length > gone.length * 0.8, "it's the house they had before");
  assert.equal(findPerson(town, gone[0].id), null, "nobody who's in is drawn, met or counted");
  const out = new Map();
  run(7 * HOUR, () => {
    for (const p of town.people) if (p.state === "out" && !out.has(p.id)) out.set(p.id, Math.hypot(p.x - p.lives.x, p.y - p.lives.y));
  });
  assert.ok(out.size > 70 && [...out.values()].every((far) => far < 9), "out of their own door");
});

test("the hour jumps and everybody is where it has them: nobody walks, nobody shares a place", () => {
  for (const biome of ["meadow", "sand", "neon", "rust", "rift"]) {
    const player = cities[biome].spawn;
    const town = createTown(cities[biome], { voice: talk });
    for (const hour of [8, 14.5, 21, 3, 12.6, 23.7]) {
      stepTown(town, 0.05, { player, time: at(biome, hour) });
      assert.ok(town.people.every((p) => p.state === "stay" && !p.chat && p.place.taken === p.id), `${biome} at ${hour}`);
      assert.equal(new Set(town.people.map((p) => p.place)).size, town.people.length);
      assert.equal(town.places.filter((place) => place.taken).length, town.people.length, "a place is kept for somebody who isn't there");
      for (const p of everybody(town)) assert.equal(Boolean(p.inside), INDOORS.has(p.what), `${biome} at ${hour}: ${p.job}, ${p.what}`);
      assert.ok(town.people.every((p) => Math.hypot(p.x - player.x, p.y - player.y) > 20), "not on top of the owner");
    }
  }
  // twenty minutes are no jump: they walk
  const { town, run } = townAt("meadow", 17);
  const before = town.people.length;
  stepTown(town, 0.05, { player: cities.meadow.spawn, time: at("meadow", 17.33) });
  assert.equal(town.people.length, before);
  run(1);
});

test("whoever the owner talks to stays, however late it gets, and then goes home", () => {
  const { town, run, now } = townAt("meadow", 19.4);
  const p = town.people.find((q) => !q.night && planAt(planOf(q, "meadow", 2), 21.6).what === "in" && q.what !== "in");
  hold(town, p.id, now.player);
  const { x, y } = p;
  run(3 * HOUR, () => assert.deepEqual([p.x, p.y, p.held, Boolean(findPerson(town, p.id))], [x, y, true, true]));
  release(town, p.id);
  run(90);
  assert.equal(p.inside, p.lives);
});

test("somebody knocks at three in the morning, at siesta, in the middle of a shift", () => {
  const { town, now, run } = townAt("meadow", 3);
  const asleep = town.indoors.find((p) => p.age === "grown");
  now.player = { x: asleep.inside.x, y: asleep.inside.y, dir: "up" };
  const door = doorNear(town, now.player);
  assert.equal(door, asleep.inside);
  assert.equal(doorNear(town, { x: door.x + 40, y: door.y + 60 }), null);
  const p = knock(town, door.id, now.player);
  assert.ok(p.held && p.age !== "child" && p.woken === "night" && findPerson(town, p.id) === p && !town.indoors.includes(p));
  assert.ok(Math.hypot(p.x - now.player.x, p.y - now.player.y) > 4 && town.router.free(p.x, p.y - 1));
  const said = voice.answer(p, null, { ...FACTS, time: at("meadow", 3.2) }).lines[0];
  assert.ok(lines.AT_THE_DOOR.night.hello.some((text) => text.slice(-12) === said.slice(-12)), said);
  release(town, p.id);
  run(20);
  assert.ok(p.inside === door && !p.woken, "and back to bed");
  assert.equal(knock(town, "nowhere", now.player), null);
  const kinds = [["sand", 14, "siesta"], ["neon", 5, "night"], ["neon", 15, "home"], ["meadow", 12.5, "home"], ["snow", 20, "home"], ["snow", 22, "night"]];
  for (const [biome, hour, kind] of kinds) assert.equal(behindDoor({ what: "in", plan: [] }, biome, hour), kind, `${biome} at ${hour}`);
  assert.equal(behindDoor({ what: "office" }, "neon", 10), "office");
  assert.equal(behindDoor({ what: "in", plan: [[0, "work"], [6, "in"], [21.6, "work"]] }, "rust", 9), "shift");
});

test("where nothing may move, they change places only behind the owner's back", () => {
  const player = cities.meadow.spawn;
  const town = createTown(cities.meadow, { voice: talk });
  const near = (p) => Math.abs(p.x - player.x) < 268 && Math.abs(p.y - player.y) < 178;
  let shown = null;
  for (let clock = 16 * HOUR; clock < 23 * HOUR; clock += 5) {
    stepTown(town, 0.05, { player, still: true, time: momentOf(clock, "meadow") });
    const now = town.people.filter(near).map((p) => `${p.id} ${p.x} ${p.y}`).sort();
    if (shown) assert.deepEqual(now, shown);
    shown = now;
    assert.ok(town.people.every((p) => p.state === "stay"));
  }
  assert.ok(town.indoors.length > 100, "the rest of the town has gone home");
});

test("what they say fits the hour, and nobody mentions one when there's no clock", () => {
  const person = createTown(cities.meadow).people.find((p) => p.age === "grown");
  for (const biome of BIOME_NAMES) {
    const land = voice.landOf(cities[biome]);
    const people = everybody(townAt(biome, 22).town);
    const grown = people.filter((p) => p.age !== "child" && !p.night);
    for (let hour = 0.5; hour < 24; hour += 1.5) {
      const facts = { ...FACTS, biome, land, time: at(biome, hour, 9) };
      const said = [];
      for (let pick = 0; pick < 1; pick += 0.013) {
        said.push(...voice.exchange(grown[0], grown[1], facts, pick).map((line) => line.text), voice.callOut("hello", facts, pick, grown[2]));
      }
      for (const p of people.filter((_, i) => i % 3 === 0)) for (const topic of [null, "job", "night"]) said.push(...voice.answer(p, topic, facts).lines, voice.farewell(p, facts));
      for (const text of said) {
        assert.ok(text.length <= 190 && !/[{}]|undefined|NaN/.test(text), `${biome} at ${hour}: ${text}`);
        if (hour > 11 || hour < 5) assert.ok(!/^(Good m|M)orning[,!. ]/.test(text) || /For later|good morning, /.test(text), `${biome} at ${hour}: ${text}`);
        if (hour > 5 && hour < 17) assert.ok(!/^(Good evening|Good night|Evening,)/.test(text) || biome === "neon", `${biome} at ${hour}: ${text}`);
      }
      const all = said.join(" ");
      if (hour === 6.5) assert.match(all, /[Gg]ood morning/);
      if (hour === 20) assert.match(all, /[Gg]ood evening/);
      if (hour === 2) assert.ok(all.includes("2:00"), `${biome}: nobody knows what time it is`);
      if (hour === 8) assert.match(all, /[Dd]ay 9/);
    }
  }
  const always = Array.from({ length: 80 }, (_, i) => voice.exchange(person, person, FACTS, i / 80).map((line) => line.text)).flat();
  assert.ok(!always.some((text) => /\{|Day \d|day \d/.test(text)));
  assert.ok(!voice.answer(person, null, FACTS).topics.includes("night"));
  assert.match(voice.answer(person, "night", { ...FACTS, time: at("meadow", 15) }).lines.join(" "), /It gets dark in about \d+ hours\./);
  assert.ok(voice.factLines({ ...FACTS, time: at("meadow", 3, 12) }).some((line) => /3:00 on day 12, at night/.test(line)));
  assert.ok(!voice.factLines(FACTS).some((line) => /on day/.test(line)));
  for (const job of NIGHT_JOBS) assert.ok(lines.ROLES[job], `${job} has nothing to say`);
  for (const [who, words] of [["asleep", lines.ASLEEP], ["shade", lines.SHADOWS.hello]]) {
    const answer = voice.answer({ ...person, what: who }, null, { ...FACTS, time: at("rift", 23) }).lines[0];
    assert.ok(words.some((text) => text.replaceAll("{me}", person.name) === answer), answer);
  }
});

// The crowd as the page has it, with somebody standing in the middle of it.
function crowdAt(biome, hour, player = cities[biome].spawn) {
  const world = { ...cities[biome], time: at(biome, hour) };
  const heard = [];
  const folk = createCrowd({ player: () => player, moving: () => false, vehicle: () => null, facts: () => ({ ...FACTS, biome }), sound: { talk: (_, text) => heard.push(text) }, api: {}, toast() {}, reduced: () => false, still: () => false, demo: () => false });
  folk.settle(world);
  folk.step(0.05);
  return { folk, world, heard };
}

test("in the dark lanterns and headlamps give light, only the nearest on the ground; by day nothing does", () => {
  for (const [biome, hour] of [["meadow", 22], ["cave", 23], ["rust", 23], ["neon", 22], ["rift", 22], ["sand", 21]]) {
    const { folk } = crowdAt(biome, hour);
    const drawn = folk.drawables(() => true).filter((d) => d.key.startsWith("folk:"));
    assert.equal(drawn.length, folk.town().people.length);
    const [lit, pools] = [drawn.filter((d) => d.glow), drawn.filter((d) => d.light)];
    assert.ok(lit.length > 1, `${biome}: nobody shines`);
    assert.ok(pools.length <= 9 && (biome === "neon" || biome === "rift" || pools.length > 1), `${biome}: ${pools.length} pools`);
    for (const { x, y, r, color, power } of pools.flatMap((d) => d.light)) assert.ok(Number.isInteger(x) && Number.isInteger(y) && r >= 12 && r <= 110 && power <= 1 && /^#[0-9a-f]{6}$/.test(color));
    for (const d of lit.slice(0, 12)) {
      const [whole, shine] = [gridSurface(d.w, d.h), gridSurface(d.w, d.h)];
      d.paint(whole);
      d.glow.paint(shine);
      assert.ok(shine.data.every((v, i) => !v || whole.data[i]), `${d.key} shines beside itself`);
    }
    assert.ok(crowdAt(biome, 12).folk.drawables(() => true).every((d) => !d.glow && !d.light), `${biome}: light at noon`);
  }
});

test("a door can be knocked at in the page: who comes out is in a nightcap, keeps talking, and is gone after the bye", () => {
  const first = crowdAt("meadow", 3);
  const { x, y } = first.folk.town().indoors.find((p) => p.age === "grown").inside;
  const player = { x, y, dir: "up" };
  const { folk, heard } = crowdAt("meadow", 3, player);
  const offered = [];
  folk.near(x, y - 14, (target) => offered.push(target));
  const door = offered.find((target) => target.verb === "knock");
  assert.match(door.label, /door/i);
  const hello = folk.talk(door);
  assert.ok(hello.lines[0].length && folk.person(door.id).character.hat.style === "nightcap");
  const [who] = folk.town().people.filter((p) => p.held);
  const again = folk.talk({ ...door, topic: hello.options[0].next });
  assert.equal(again.speaker, hello.speaker, "it's still the same person");
  assert.equal(folk.town().people.filter((p) => p.held).length, 1);
  assert.ok(folk.drawables(() => true).some((d) => d.key.endsWith(":bed")));
  folk.close(true);
  assert.ok(heard.at(-1).length);
  for (let i = 0; i < 400; i += 1) folk.step(0.05);
  assert.ok(who.inside && !folk.town().people.includes(who));
});

test("the pubs and the bakery are shops of the town, and whoever sleeps costs nothing", () => {
  for (const world of Object.values(cities)) {
    const { pub, pubs, bakery } = landmarks(world);
    for (const b of [...pubs, bakery].filter(Boolean)) assert.ok(b.kind === "shop" && world.buildings.includes(b));
    assert.ok(pub === (pubs[0] ?? null) && !pubs.includes(bakery) && landmarks(world).pubs === pubs);
  }
  const cost = (hour) => {
    const { town, run } = townAt("meadow", hour);
    run(5);
    const from = performance.now();
    run(60);
    return { ms: (performance.now() - from) / 1200, out: town.people.length };
  };
  const [day, night] = [cost(10), cost(3)];
  assert.ok(night.out < day.out / 5 && night.ms < Math.max(0.05, day.ms) && day.ms < 0.6, `${day.ms.toFixed(3)} ms by day, ${night.ms.toFixed(3)} at night`);
  assert.deepEqual(Object.keys(NIGHT).sort(), Object.keys(DAYS).sort());
});

test("they send people the right way, and a hidden one is only a rumour", () => {
  for (const [biome, world] of Object.entries(cities)) {
    const land = voice.landOf(world);
    const facts = { owner: "Ana", biome, land };
    const person = createTown(world).people[0];
    const ways = voice.answer(person, "ways", facts).lines;
    for (const exit of world.exits.filter((e) => !["mountain-portal", "black-stone"].includes(e.route))) {
      const way = land.ways.find((w) => w.route === exit.route);
      assert.ok(way && ways.some((line) => line.toLowerCase().includes(way.text.toLowerCase())), `${biome}: nobody mentions ${exit.route}`);
      assert.ok(way.text.includes(["east", "south", "west", "north"][exit.side]), `${exit.route}: ${way.text}`);
    }
    const around = voice.answer(person, "around", facts).lines;
    for (const line of [...ways, ...around, ...voice.answer(person, "rumour", facts).lines]) assert.ok(line.length <= 190 && !/[{}]|undefined|null/.test(line), line);
    if (land.spots.length) assert.ok(land.spots.some((spot) => around.some((line) => line.toLowerCase().includes(spot.name.toLowerCase()))), around.join(" "));
    if (biome !== "rift") for (const line of [...ways, ...voice.factLines(facts)]) assert.ok(!/the other side/i.test(line), line);
    assert.ok(voice.factLines(facts).length <= 12);
    const seen = new Set();
    for (let k = 0; k < 500; k += 1) for (const { text } of voice.exchange(crowds[biome][k % 200], crowds[biome][(k + 77) % 200], facts, k / 500)) {
      assert.ok(text.trim() && text.length <= 190 && !/[{}]|undefined|null/.test(text), text);
      seen.add(text);
    }
    assert.ok(seen.size > 90, `${biome}: ${seen.size}`);
  }
  // without a land they don't invent one
  assert.deepEqual(voice.landOf(null).ways, []);
  assert.ok(!voice.answer(crowds.meadow[0], null, {}).topics.includes("ways"));
});

test("on a visit they talk about the build that stands there, and in the night city about the monument", () => {
  const facts = { owner: "Ana", biome: "harbor", build: null, away: { build: "The Night Courier", where: "in the night city" }, guest: { name: "The Lighthouse", project: "lamp", placed: 30, total: 34, finished: false } };
  const text = everyLine(facts).join("\n");
  assert.ok(text.includes("The Lighthouse") && text.includes("30 of 34"), text);
  assert.ok(!/\b(Sveta|Rade|Toma|Vida|Spasa)\b/.test(text), "nobody here knows the crew");
  assert.ok(!text.includes("The Lighthouse is finished"));
  assert.ok(everyLine({ ...facts, guest: { ...facts.guest, placed: 34, finished: true } }).join("\n").includes("The Lighthouse is finished"));
  assert.ok(voice.factLines(facts).join("\n").includes("30 of 34"));
  const monument = (biome, share) => everyLine({ ...FACTS, biome, monument: { share } }).join("\n");
  assert.ok(monument("neon", 0.4).includes("40 percent"));
  assert.ok(!monument("harbor", 0.4).includes("40 percent"), "it stands in the night city");
});

// ---------------------------------------------------------------- the small model

const GB = 1e9;
test("only a small model that talks and runs here is taken, never a cloud one", () => {
  const models = [
    { name: "nomic-embed-text:latest", size: 0.6 * GB }, { name: "gpt-oss:120b-cloud", size: 400, remote_host: "https://ollama.com" }, { name: "big:70b", size: 40 * GB },
    { name: "mistral:latest", size: 4.4 * GB }, { name: "gemma3:latest", size: 3.3 * GB }, { name: "smol:135m", size: 0.2 * GB }, { name: "kimi:cloud", size: 3 * GB },
  ];
  assert.equal(chooseModel(models).name, "gemma3:latest");
  assert.equal(chooseModel(models.filter((m) => m.name !== "gemma3:latest")).name, "mistral:latest");
  assert.equal(chooseModel(models, "mistral").name, "mistral:latest");
  assert.equal(chooseModel(models, "kimi:cloud"), null);
  assert.equal(chooseModel(models.slice(0, 3)), null);
  for (const nothing of [null, [], [{}], "x"]) assert.equal(chooseModel(nothing), null);
});

test("only this computer is asked, whatever OLLAMA_HOST says", () => {
  for (const [given, asked] of [["", "http://127.0.0.1:11434"], ["0.0.0.0", "http://127.0.0.1:11434"], ["localhost:9000", "http://127.0.0.1:9000"], ["http://127.0.0.1:7000", "http://127.0.0.1:7000"], ["192.168.1.5:11434", "http://127.0.0.1:11434"], ["https://models.example.com", "http://127.0.0.1:11434"], ["::::", "http://127.0.0.1:11434"]]) assert.equal(ollamaAddress({ OLLAMA_HOST: given }), asked, given);
});

test("what a model writes is made fit for a speech bubble", () => {
  assert.equal(cleanLine('<think>The user greets me.</think>\n**Milena:** *smiles* "Hello there!" 😊', { name: "Milena" }), '"Hello there!"'.replaceAll('"', ""));
  assert.equal(cleanLine("Good — very good."), "Good, very good.");
  assert.equal(cleanLine("<think>never finished"), "");
  assert.equal(cleanLine("Dobar dan! Šta ima, đače?"), "Dobar dan! Šta ima, đače?");
  const long = cleanLine(`${"This is a sentence about bread. ".repeat(20)}`);
  assert.ok(long.length <= 200 && long.endsWith("bread."), long);
  assert.ok(cleanLine("word ".repeat(100)).endsWith("…"));
});

const servers = [];
after(() => servers.forEach((s) => s.close()));
async function fakeOllama(answer) {
  const asked = [];
  const server = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", async () => {
      asked.push({ url: request.url, body: body && JSON.parse(body) });
      if (request.url === "/api/tags") return response.end(JSON.stringify({ models: [{ name: "gemma3:latest", size: 3.3 * GB }] }));
      await answer(response);
    });
  });
  servers.push(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { asked, server, env: { OLLAMA_HOST: `127.0.0.1:${server.address().port}` } };
}
const PERSON = { name: "Milena", job: "baker", nature: "cheerful", about: "I bake." };
const QUESTION = { person: PERSON, facts: ["The town builds a van."], owner: "Ana", history: [{ from: "you", text: "Hi" }, { from: "them", text: "Hello!" }], text: "How is the van?" };

test("a person answers with the small model, knowing only the facts given", async () => {
  const { asked, env } = await fakeOllama((response) => response.end(JSON.stringify({ message: { content: "Milena: Coming along nicely!" } })));
  const folk = createFolk({ env });
  assert.deepEqual(await folk.look(), { model: { name: "gemma3:latest", gb: 3.3 }, reason: null });
  assert.equal(await folk.talk(QUESTION), "Coming along nicely!");
  const { messages, stream, model } = asked.at(-1).body;
  assert.deepEqual([model, stream, messages.map((m) => m.role)], ["gemma3:latest", false, ["system", "user", "assistant", "user"]]);
  assert.equal(messages[0].content, talkPrompt(QUESTION));
  assert.ok(messages[0].content.includes("The town builds a van.") && messages.at(-1).content === "How is the van?");
});

test("no Ollama, a second question at once, an error: a clear reason every time", async () => {
  const none = createFolk({ env: { OLLAMA_HOST: "127.0.0.1:9" } });
  assert.equal((await none.look()).model, null);
  await assert.rejects(none.talk(QUESTION), (error) => error.kind === "off");
  const missing = await fakeOllama((response) => response.end("{}"));
  await assert.rejects(createFolk({ env: { ...missing.env, LOXPER_FOLK_MODEL: "other" } }).talk(QUESTION), (error) => error.kind === "off" && /other/.test(error.message));
  await assert.rejects(createFolk({ env: missing.env }).talk(QUESTION), (error) => error.kind === "failed");
  const slow = await fakeOllama((response) => new Promise((resolve) => setTimeout(resolve, 150)).then(() => response.end(JSON.stringify({ message: { content: "Yes." } }))));
  const folk = createFolk({ env: slow.env });
  const first = folk.talk(QUESTION);
  await new Promise((resolve) => setTimeout(resolve, 60));
  await assert.rejects(folk.talk(QUESTION), (error) => error.kind === "busy");
  assert.equal(await first, "Yes.");
});
