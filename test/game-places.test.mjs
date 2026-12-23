// Where the project is built: the owner's choice, visits that leave the game at home alone, and what moves along.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
const { BIOMES, BIOME_NAMES, gridSurface, textWidth, VIEW } = await import(join(PV, "world-art.js"));
const { BUILD_KINDS, kindFor, randomBlueprint } = await import(join(PV, "build-library.js"));
const { bringBack, newSave, setAside } = await import(join(PV, "game-state.js"));
const { buildWorld, ownPlace, seedOf } = await import(join(PV, "world-model.js"));
const { choicesFor, createJourney, inPlace, journeyScene, placeName, placeTitle, placeWords } = await import(join(PV, "world-places.js"));
const { vehicleSkin } = await import(join(PV, "vehicles.js"));
const { normalizeCharacter } = await import(join(PV, "player-art.js"));
const { paintHud } = await import(join(PV, "world-hud.js"));

const scratch = mkdtempSync(join(tmpdir(), "loxper-places-"));
const children = new Set();
after(async () => {
  await Promise.all([...children].map((child) => new Promise((resolve) => (child.exitCode !== null ? resolve() : (child.once("exit", resolve), child.kill())))));
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// ---------------------------------------------------------------- the save

const atHome = () => ({ ...newSave(), placed: { T001: "" }, hand: "T002", trailer: ["T003"], ground: { T004: { x: 10, y: 20 }, T005: { x: 30, y: 40 } }, vehicles: { bike: { x: 1, y: 2, dir: 0 }, hauler: { x: 3, y: 4, dir: 4 } }, player: { x: 5, y: 6 }, site: { x: 100, y: 200 }, rev: 7 });

test("a visit keeps the pieces, and home stays as it was left", () => {
  const save = atHome();
  const places = setAside(save);
  assert.deepEqual([save.player, save.vehicles, save.ground, save.site], [null, null, {}, null], "another city: nothing stands anywhere yet");
  assert.deepEqual([save.placed, save.hand, save.trailer, save.rev], [{ T001: "" }, "T002", ["T003"], 7]);
  // on the visit: one from the ground is placed, the one in the hands is put down there
  Object.assign(save, { player: { x: 900, y: 900 }, site: { x: 0, y: 0 }, vehicles: { bike: { x: 8, y: 8, dir: 1 }, hauler: { x: 9, y: 9, dir: 1 } }, hand: null, ground: { T002: { x: 901, y: 901 } } });
  save.placed.T004 = "now";
  const kept = bringBack({ ...save }, places);
  assert.deepEqual(save.ground, { T002: { x: 901, y: 901 } }, "saving on the way changes nothing in the visit");
  assert.deepEqual(kept, { ...atHome(), placed: { T001: "", T004: "now" }, hand: null, ground: { T005: { x: 30, y: 40 } } });
  assert.deepEqual(Object.keys(kept), Object.keys(atHome()), "the same order, so an unchanged game is seen as unchanged");
  bringBack(save, places);
  assert.deepEqual(save, kept);
});

test("a visit without a move changes nothing", () => {
  const save = atHome();
  bringBack(save, setAside(save));
  assert.equal(JSON.stringify(save), JSON.stringify(atHome()));
});

// ---------------------------------------------------------------- what stands there

test("the build moves along when it belongs in the new place, and something that does otherwise", () => {
  let moved = 0;
  let other = 0;
  for (let seed = 1; seed <= 12; seed += 1) for (const from of BIOME_NAMES) {
    const own = randomBlueprint(seed, { scene: from });
    for (const place of BIOME_NAMES) {
      const kind = kindFor(seed, place, from);
      assert.ok(BUILD_KINDS[kind].scenes.includes(place), `${kind} in ${place}`);
      if (BUILD_KINDS[own.kind].scenes.includes(place)) {
        assert.equal(kind, own.kind);
        if (place !== from) moved += 1;
      } else other += 1;
    }
  }
  assert.ok(moved > other, "mostly it's the same thing");
  assert.ok(other > 0);
});

test("the same build in another place is the same to the last pixel", () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const { scene, ...own } = randomBlueprint(seed, { scene: "meadow" });
    for (const place of ["orbit", "harbor"]) {
      const { scene: there, ...same } = randomBlueprint(seed, { kind: own.kind, scene: place });
      assert.deepEqual([scene, there], ["meadow", place]);
      assert.deepEqual(same, own, `seed ${seed}: also its name`);
    }
  }
});

test("a project has a place by itself, and a chosen one wins", () => {
  const state = { plan: { title: "A bakery" }, milestones: [] };
  const own = ownPlace(state, null, null);
  assert.ok(BIOME_NAMES.includes(own));
  assert.equal(buildWorld(state, null).biome, own);
  assert.equal(buildWorld(state, null).seed, seedOf(state, null));
  assert.equal(ownPlace(state, null, { scene: "rust" }), "rust");
  assert.equal(ownPlace({ ...state, example: true }, null, null), "neon");
  assert.equal(buildWorld(state, null, { biome: "orbit", blueprint: { scene: "rust" } }).biome, "orbit");
});

// ---------------------------------------------------------------- the window's words

test("what can be done with a place", () => {
  const at = (selected, here, home, first) => Object.values(choicesFor({ selected, here, home, first }));
  assert.deepEqual(at("neon", "neon", "neon"), [null, null, null], "already there, and that's home");
  assert.deepEqual(at("sand", "neon", "neon"), ["Go there", "Build here", "go"]);
  assert.deepEqual(at("sand", "sand", "neon"), [null, "Build here", "stay"], "on a visit");
  assert.deepEqual(at("neon", "sand", "neon"), ["Go home", null, "go"]);
  assert.deepEqual(at("snow", "sand", "neon"), ["Go there", "Build here", "go"]);
  assert.deepEqual(at("neon", "neon", "neon", true), [null, "Build here", "stay"], "the question before the first walk in");
});

test("every place has its words", () => {
  const abouts = new Set();
  for (const place of BIOME_NAMES) {
    const { about, ride } = placeWords(place);
    assert.match(about ?? "", /^[A-Z].{20,90}\.$/, place);
    abouts.add(about);
    assert.ok(ride.toLowerCase().includes(vehicleSkin(place, "hauler").trailer.toLowerCase()), ride);
    assert.equal(placeTitle(place), BIOMES[place].label);
    assert.match(inPlace(place), /^(in|at) the (?!the )[a-z]/);
    assert.ok(inPlace(place).endsWith(placeName(place)));
  }
  assert.equal(abouts.size, BIOME_NAMES.length);
});

test("a visit is always seen, in windows of any width", () => {
  const before = { ...VIEW };
  const write = (s) => {
    const out = [];
    return [{ ...s, rect: (x, y, w, h, c) => (out.push([x, x + w]), s.rect(x, y, w, h, c)) }, out];
  };
  try {
    for (const w of [320, 480, 640]) for (const place of BIOME_NAMES) {
      Object.assign(VIEW, { w, h: 270 });
      const hud = { title: "A project with quite a long name", visiting: null, waiting: 4, ready: 3, view: 3, build: { name: "The Nodding Donkey", placed: 1, total: 14 } };
      const [s, boxes] = write(gridSurface(w, 270));
      const under = paintHud(s, { ...hud, visiting: placeName(place) });
      assert.ok(under >= paintHud(gridSurface(w, 270), hud));
      assert.ok(boxes.every(([a, b]) => a >= 0 && b <= w + 1), `${place} at ${w}`);
      assert.ok(textWidth(`VISITING ${placeName(place).toUpperCase()}`, "3x5") < 300);
    }
  } finally {
    Object.assign(VIEW, before);
  }
});

// ---------------------------------------------------------------- the ride

test("the ride: a whole picture of every place, and it ends", () => {
  for (const place of BIOME_NAMES) for (const [w, h] of [[320, 180], [480, 270]]) {
    const scene = journeyScene(place, w, h);
    assert.ok(scene.data.every((c) => c >>> 24 === 255), `${place} ${w}×${h}: no holes`);
    for (const still of [false, true]) {
      const ride = createJourney({ place, w, h, rider: () => normalizeCharacter(null), still });
      let open = 0;
      let time = 0;
      for (; !ride.over() && time < 10; time += 1 / 60) {
        assert.ok(ride.drawables(time).length > 0);
        assert.ok(ride.opening() >= open, "it only opens");
        open = ride.opening();
        ride.step(1 / 60);
      }
      assert.ok(time < (still ? 1.3 : 2.6), `${time} s`);
      if (still) assert.equal(open, 0, "nothing moves");
    }
  }
});

test("on the ride there's everybody: cars, buses and motorcycles, both ways, whatever the owner drives", () => {
  for (const place of BIOME_NAMES) for (const vehicle of ["bike", "hauler"]) {
    const ride = createJourney({ place, w: 480, h: 270, rider: () => normalizeCharacter(null), vehicle, seed: 3 });
    assert.equal(ride.kind, vehicle);
    const seen = new Set();
    const ways = new Set();
    for (let t = 0; !ride.over() && t < 5; t += 1 / 60) {
      for (const v of ride.others()) if (v.x > 0 && v.x < 480) (seen.add(v.kind), ways.add(v.angle ? "towards" : "along"));
      ride.step(1 / 60);
    }
    assert.deepEqual([...seen].sort(), ["bike", "bus", "car"], `${place}, on the ${vehicle}`);
    assert.equal(ways.size, 2, place);
  }
  const who = (seed) => createJourney({ place: "sand", w: 480, h: 270, rider: () => normalizeCharacter(null), seed }).others().map((v) => `${v.kind}${v.paint}`).join();
  assert.equal(who(1), who(1));
  assert.notEqual(who(1), who(2), "another trip, other people");
});

test("the ride can be skipped, and its blinds cover the whole width", () => {
  const ride = createJourney({ place: "snow", w: 470, h: 270, rider: () => normalizeCharacter(null) });
  const covered = (open) => ride.slats(open).reduce((sum, { w }) => sum + w, 0);
  assert.ok(covered(0) >= 470);
  assert.equal(covered(1), 0);
  assert.ok(covered(0.5) < covered(0.1));
  ride.step(0.1);
  assert.ok(ride.speed() > 0, "the engine is heard");
  ride.skip();
  ride.step(0.01);
  assert.ok(ride.opening() > 0);
  ride.step(0.4);
  assert.ok(ride.over());
});

// ---------------------------------------------------------------- the server and the agents' tool

async function serve(root) {
  const child = spawn(process.execPath, [join(PV, "server.mjs"), "--root", root, "--port", String(20000 + Math.floor(Math.random() * 30000))], { env: { ...process.env, LOXPER_BUILDS: join(scratch, "builds") }, stdio: ["ignore", "pipe", "pipe"] });
  children.add(child);
  let out = "";
  const [, port, key] = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no address: ${out}`)), 8000);
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => {
      out += data;
      const found = /127\.0\.0\.1:(\d+)\/#k=([\w-]+)/.exec(out);
      if (found) (clearTimeout(timer), resolve(found));
    });
  });
  const url = `http://127.0.0.1:${port}`;
  const session = async () => (await fetch(`${url}/api/session`, { headers: { "x-loxper-key": key } })).json();
  const { token } = await session();
  const put = async (body, headers = { "x-loxper-token": token }) => {
    const response = await fetch(`${url}/api/place`, { method: "PUT", headers, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  return { session, put };
}

test("the choice is kept with the project, and only a place that exists", async () => {
  const root = join(scratch, "project");
  cpSync(join(PV, "example"), root, { recursive: true });
  const first = await serve(root);
  assert.equal((await first.session()).place, null, "nobody has chosen yet");
  assert.equal((await first.put({ place: "sand" }, {})).status, 403);
  for (const place of ["moon", "__proto__", 7, null, undefined]) assert.equal((await first.put({ place })).status, 400, String(place));
  assert.equal((await first.session()).place, null);
  assert.deepEqual((await first.put({ place: "sand", build: "ship", more: 1 })).body, { ok: true, place: { place: "sand", build: "ship" } });
  for (const build of ["nonsense", "constructor", 3]) assert.deepEqual((await first.put({ place: "snow", build })).body.place, { place: "snow", build: null }, String(build));

  const again = await serve(root);
  assert.deepEqual((await again.session()).place, { place: "snow", build: null });
  writeFileSync(join(root, ".loxper", "world", "place.json"), '{ "place": "atlantis" }');
  assert.equal((await again.session()).place, null, "a file somebody else wrote is checked too");
});

test("the agents who draw the build hear where it stands", () => {
  const root = join(scratch, "drawn");
  mkdirSync(join(root, "docs", "plan"), { recursive: true });
  mkdirSync(join(root, ".loxper", "world"), { recursive: true });
  const run = (...args) => execFileSync(process.execPath, [join(PV, "blueprint.mjs"), ...args], { cwd: root, encoding: "utf8" });
  const file = join(root, "docs", "plan", "blueprint.json");
  writeFileSync(file, JSON.stringify(randomBlueprint(3, { scene: "meadow" })));
  assert.doesNotMatch(run("guide"), /The owner chose/);
  assert.doesNotMatch(run("check"), /The owner chose/);
  writeFileSync(join(root, ".loxper", "world", "place.json"), '{ "place": "harbor", "build": null }');
  assert.match(run("guide"), /The owner chose where it's built: The port\..*"scene": "harbor"/);
  assert.match(run("check"), /look at this: The owner chose to build in "harbor"/);
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), scene: "harbor" }));
  assert.doesNotMatch(run("check"), /The owner chose/);
});
