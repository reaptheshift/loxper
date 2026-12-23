// The townspeople: that a town lives (everyone walks, nobody through a wall or along the road, two who meet talk), that
// they make room for the owner, that what they say is true, and that the small model is only ever one on this computer.
import assert from "node:assert/strict";
import http from "node:http";
import { join } from "node:path";
import { after, test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { FOLK, MANNERS, cheer, createRouter, createTown, findPerson, hold, liftOf, lineSeconds, poseOf, release, stepTown } = await import(join(PV, "townsfolk.js"));
const voice = await import(join(PV, "folk-voice.js"));
const wear = await import(join(PV, "folk-wear.js"));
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
    assert.ok(walls / seen < 0.0005, `${biome}: ${walls} times in a wall`);
    assert.ok(said > 30, `${biome}: ${said} lines`);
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
  for (let frame = 0; frame < 60 * 60 && checked < 40; frame += 1)
    for (const event of stepTown(town, 1 / 60, {})) {
      if (event.type !== "say") continue;
      const { a, b, lines, at } = event.chat;
      checked += 1;
      assert.equal(event.text, lines[at].text);
      assert.equal(event.person, lines[at].who ? b : a);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 34, `${Math.hypot(a.x - b.x, a.y - b.y)} px apart`);
      assert.equal(poseOf(town, b).pose, "stand");
    }
  assert.ok(checked >= 40);
  for (const chat of town.chats) for (const p of [chat.a, chat.b]) assert.equal(p.chat, chat);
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

test("someone spoken to stays until it's over; whoever sees a piece go in cheers", () => {
  const town = createTown(cities.neon, { voice: talk });
  const { id } = town.people[3];
  const person = hold(town, id, { x: town.people[3].x + 30, y: town.people[3].y });
  assert.equal(person.dir, "right");
  const at = { x: person.x, y: person.y };
  for (let i = 0; i < 1200; i += 1) stepTown(town, 1 / 60, {});
  assert.deepEqual({ x: person.x, y: person.y }, at);
  release(town, id);
  for (let i = 0; i < 1800; i += 1) stepTown(town, 1 / 60, {});
  assert.notDeepEqual({ x: person.x, y: person.y }, at);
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
  for (let i = 0; i < 40; i += 1) {
    const [a, b] = [town.places[i], town.places[town.places.length - 1 - i]];
    const way = router.way(a, b);
    if (!way) continue;
    found += 1;
    assert.deepEqual([way.at(-1).x, way.at(-1).y], [b.x, b.y]);
    for (const p of way) assert.ok(router.free(p.x, p.y - 1));
  }
  assert.ok(found > 10, `${found} ways`);
  const house = world.buildings[0];
  assert.equal(router.way(town.places[0], { x: house.x + house.w / 2, y: house.y + house.h - 10 }), null);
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
  return { ...who, ...wear.dress(biome, who.job, i * 7919) };
})]));
const share = (people, fits) => people.filter(fits).length / people.length;

test("people are dressed for where they live", () => {
  assert.deepEqual([...wear.PLACES].sort(), [...BIOME_NAMES].sort());
  assert.deepEqual(Object.keys(MANNERS).sort(), [...BIOME_NAMES].sort());
  const top = (...styles) => ({ character: c }) => styles.includes(c.top.style);
  const hat = (...styles) => ({ character: c }) => styles.includes(c.hat.style);
  // nobody is out in the snow without a coat and something warm on the head, or on the moon without a suit
  assert.equal(share(crowds.snow, top("parka")), 1);
  assert.equal(share(crowds.snow, hat("furhat", "beanie", "headscarf", "turban")), 1);
  assert.equal(share(crowds.snow, ({ character: c }) => c.bottom.style === "trousers"), 1);
  assert.equal(share(crowds.orbit, (p) => top("spacesuit")(p) && hat("bubble")(p)), 1);
  // and nobody wears those anywhere else
  for (const biome of BIOME_NAMES) {
    if (biome !== "snow") assert.equal(share(crowds[biome], (p) => top("parka")(p) || hat("furhat")(p)), 0, biome);
    if (biome !== "orbit") assert.equal(share(crowds[biome], (p) => top("spacesuit")(p) || hat("bubble")(p)), 0, biome);
  }
  // what each of the others is known by
  const known = { meadow: [top("overalls", "shirt", "dress"), hat("sunhat")], sand: [top("robe"), hat("turban", "headscarf")], neon: [top("glowjacket"), ({ character: c }) => c.glasses.style === "visor"], rust: [top("overalls", "vest"), hat("goggles", "flatcap", "bowler")], harbor: [top("raincoat", "striped", "sweater"), hat("beanie", "souwester", "cap")] };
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
  const jobs = new Set(BIOME_NAMES.flatMap((biome) => crowds[biome].map((p) => p.job)));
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
    assert.equal(new Set(people.slice(0, 70).map((p) => p.name)).size, 70, biome);
    assert.ok(new Set(people.map((p) => p.job)).size >= 16, biome);
    for (const p of people) assert.ok(p.about && voice.NATURE_NAMES.includes(p.nature));
  }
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
