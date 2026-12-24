// Where the project is built: the owner's choice, visits that leave the game at home alone, what moves along, and the
// window with the map of the world. The ways between the places are in game-journey.test.mjs.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { BIOMES, BIOME_NAMES, gridSurface, textWidth, VIEW } = await load("world-art.js");
const { BUILD_KINDS, kindFor, randomBlueprint } = await load("build-library.js");
const { bringBack, newSave, setAside } = await load("game-state.js");
const { buildWorld, ownPlace, seedOf } = await load("world-model.js");
const { anotherPlace, choicesFor, fitMap, inPlace, knownPlaces, mayBuild, nowWords, placeName, placeTitle, placeWords, suggestPlace, takenWords, wayLabel, wayWords } = await load("world-places.js");
const { ICON, atlasBuild, atlasLand, atlasTown, atlasUnknown, atlasWays, boxOf, isWide, lineOf, nextPlace, paintAtlas, paintWay, spotOf, wayIcon } = await load("atlas-art.js");
const { ROUTES, ROUTE_KINDS, pathBetween, routeOf, routesFrom } = await load("world-map.js");
const { paintSmall } = await load("world-collection.js");
const { SUNS } = await load("world-day.js");
const { finishedPicture } = await load("build-blueprint.js");
const { vehicleSkin } = await load("vehicles.js");
const { paintHud } = await load("world-hud.js");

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
  const at = (selected, here, home, more) => Object.values(choicesFor({ selected, here, home, ...more }));
  assert.deepEqual(at("neon", "neon", "neon"), [null, null, null], "already there, and that's home");
  assert.deepEqual(at("sand", "neon", "neon"), ["Go there", "Build here", "go"]);
  assert.deepEqual(at("sand", "sand", "neon"), [null, "Build here", "stay"], "on a visit");
  assert.deepEqual(at("neon", "sand", "neon"), ["Go home", null, "go"]);
  assert.deepEqual(at("snow", "sand", "neon"), ["Go there", "Build here", "go"]);
  assert.deepEqual(at("neon", "neon", "neon", { first: true }), [null, "Build here", "stay"], "the question before the first walk in");
  assert.deepEqual(at("sand", "neon", "neon", { free: false }), ["Go there", null, "go"], "another project builds there: a visit only");
  assert.deepEqual(at("sand", "sand", "neon", { free: false }), [null, null, null]);
  assert.deepEqual(at("sand", "neon", "neon", { first: true, free: false }), [null, null, null]);
  for (const first of [true, false]) assert.deepEqual(at("rift", "neon", "neon", { first, known: false }), [null, null, null], "nobody knows the way");
});

test("every place has its words", () => {
  const abouts = new Set();
  for (const place of BIOME_NAMES) {
    const { about, ride } = placeWords(place);
    assert.match(about ?? "", /^[A-Z].{20,90}\.$/, place);
    abouts.add(about);
    assert.ok(ride.toLowerCase().includes(vehicleSkin(place, "hauler").trailer.toLowerCase()), ride);
    assert.equal(placeTitle(place), BIOMES[place].label);
    assert.match(inPlace(place), /^(in|at|on) the (?!the )[a-z]/);
    assert.ok(inPlace(place).endsWith(placeName(place)));
    assert.match(anotherPlace(place), /^another (?!the )[a-z]/);
  }
  assert.equal(abouts.size, BIOME_NAMES.length);
});

test("what goes on in a place, at every hour", () => {
  assert.deepEqual(nowWords("sand", 21.8), { part: "Night.", words: "The bazaar is open until eleven.", next: "It gets light at 05:45." });
  assert.equal(nowWords("sand", 14).words, "Too hot to work. Everyone rests until four.");
  assert.match(nowWords("neon", 8).words, /^Rush hour/);
  assert.equal(nowWords("cave", 12).next, "The lamps go down at 20:45.", "no sun down there");
  assert.equal(nowWords("orbit", 23).next, "The sun comes back at 06:30.");
  for (const place of BIOME_NAMES) {
    const said = new Set();
    for (let hour = 0; hour < 24; hour += 0.1) {
      const { part, words, next } = nowWords(place, hour);
      assert.match(part, /^(Night|Dawn|Morning|Noon|Afternoon|Dusk)\.$/);
      assert.match(words, /^[A-Z].{8,62}\.$/, `${place} at ${hour.toFixed(1)}`);
      assert.match(next, /^(It|The) .+ at [0-2]\d:(00|15|30|45)\.$/);
      const { light, dark } = SUNS[place];
      assert.equal(part === "Night.", hour < light[0] || hour >= dark[1], `${place} at ${hour.toFixed(1)}`);
      said.add(words);
    }
    assert.ok(said.size >= 6, `${place}: a day has more to it`);
  }
});

test("every way has its words, both ways round", () => {
  for (const place of BIOME_NAMES) for (const { route, to } of routesFrom(place)) {
    assert.match(wayLabel(route, place), /^[A-Z][a-z ]+ to the [a-z]/, route.id);
    assert.ok(wayLabel(route, place).endsWith(placeName(to)));
    assert.match(wayWords([{ route, from: place, to }]), /^[A-Z][^A-Z]+\.$/, route.id);
  }
  for (const a of BIOME_NAMES) for (const b of BIOME_NAMES) {
    const legs = pathBetween(a, b);
    assert.ok(legs, `${a} to ${b}: everything is connected`);
    assert.doesNotMatch(wayWords(legs), /undefined|(by \w+), then \1/i, `${a} to ${b}`);
  }
  assert.equal(wayWords([]), "");
  const leg = (id) => { const [from, to] = Object.keys(routeOf(id).ends); return { route: routeOf(id), from, to }; };
  assert.equal(wayWords([leg("bay")]), "By boat.");
  assert.equal(wayWords([leg("bay"), leg("warm-sea")]), "By boat.", "said once");
  assert.equal(wayWords([leg("bay"), leg("night-train"), leg("rocket")]), "By boat, then by train and by rocket.");
});

// ---------------------------------------------------------------- who builds where

const takenBy = (...places) => new Map(places.map((place) => [place, { id: place, name: "The Old Mill", project: "a bakery", placed: 3, total: 9, finishedAt: null }]));

test("the other side is a secret until they have found a door", () => {
  const rest = BIOME_NAMES.filter((place) => place !== "rift");
  assert.deepEqual(knownPlaces(), rest);
  for (const route of ROUTES.filter((one) => one.hidden)) assert.deepEqual(knownPlaces({ found: new Set([route.id]) }), BIOME_NAMES, route.id);
  assert.deepEqual(knownPlaces({ here: "rift" }), BIOME_NAMES);
  assert.deepEqual(knownPlaces({ home: "rift" }), BIOME_NAMES);
});

test("every place is another project's, as long as there are free ones", () => {
  const known = knownPlaces();
  const taken = takenBy("neon", "sand");
  assert.equal(mayBuild("sand", { home: "meadow", taken, known }), false);
  assert.equal(mayBuild("snow", { home: "meadow", taken, known }), true);
  assert.equal(mayBuild("neon", { home: "neon", taken, known }), true, "it's their home, whoever else is there");
  assert.equal(mayBuild("rift", { home: "meadow", taken, known }), false, "nobody knows it yet");
  const all = takenBy(...known);
  for (const place of known) assert.equal(mayBuild(place, { home: "meadow", taken: all, known }), true, `all are taken: ${place} gets one more town`);
  assert.equal(mayBuild("sand", { home: "meadow", taken: takenBy(...known.filter((p) => p !== "meadow")), known }), true, "only their own is left");
});

test("a new project is sent where nobody builds", () => {
  const known = knownPlaces();
  assert.equal(suggestPlace({ home: "sand", known }), "sand", "its own place, when it's free");
  for (const home of known) {
    const taken = takenBy(home);
    const place = suggestPlace({ home, taken, known });
    assert.ok(place !== home && known.includes(place) && mayBuild(place, { taken, known }), `${home} is taken: ${place}`);
  }
  for (const free of known) assert.equal(suggestPlace({ home: "neon", taken: takenBy(...known.filter((p) => p !== free)), known }), free, "the last free one");
  assert.equal(suggestPlace({ home: "neon", taken: takenBy(...known), known }), "neon", "all taken: where it belongs");
});

test("what another project does there", () => {
  const build = takenBy("sand").get("sand");
  assert.equal(takenWords(build), " is building The Old Mill here: 3 of 9 pieces are in.");
  assert.equal(takenWords({ ...build, placed: 0 }), " will build The Old Mill here. No piece is in yet.");
  assert.equal(takenWords({ ...build, placed: 9, finishedAt: "2026-12-23" }), " built The Old Mill here, all 9 pieces of it.");
});

// ---------------------------------------------------------------- the map

const SIZES = [[540, 230], [430, 196], [330, 180], [300, 140]];

test("the arrow keys reach every place, from every place", () => {
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const from of BIOME_NAMES) {
    const reached = new Set([from]);
    for (const place of reached) for (const side of sides) {
      const next = nextPlace(place, ...side);
      assert.notEqual(next, place);
      if (next) reached.add(next);
    }
    assert.equal(reached.size, BIOME_NAMES.length, from);
  }
});

test("the map fits into its box, as large as it can", () => {
  for (const [wide, high] of [[1200, 560], [900, 420], [640, 300], [460, 260], [340, 220]]) for (const ratio of [1, 2]) {
    const { scale, w, h } = fitMap(wide, high, ratio);
    assert.ok(w * scale <= wide && h * scale <= high, `${wide}×${high}: ${w}×${h} at ${scale}`);
    assert.ok(w >= 300 && h >= 140, `${wide}×${high}: room for the small towns`);
  }
  const big = ([wide, high]) => { const { w, h } = fitMap(wide, high); return isWide(w, h); };
  assert.deepEqual([[1200, 560], [900, 420], [640, 300], [340, 220]].map(big), [true, true, false, false], "the big towns where there's room for them");
});

test("every town has its own spot on the map, and every way runs from one to the other", () => {
  for (const [w, h] of SIZES) {
    const spots = BIOME_NAMES.map((place) => [place, spotOf(place, w, h), boxOf(place, w, h)]);
    for (const [place, , box] of spots) assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= w && box.y + box.h <= h, `${place} at ${w}×${h}`);
    for (const [a, p] of spots) for (const [b, q] of spots) if (a < b) assert.ok(Math.hypot((p.x - q.x) / 2, p.y - q.y) > 20, `${a} and ${b} at ${w}×${h}`);
    for (const { id, ends } of ROUTES) {
      const line = lineOf(id, w, h);
      const [a, b] = Object.keys(ends).map((place) => spotOf(place, w, h));
      assert.ok(Math.hypot(line[0].x - a.x, line[0].y - a.y) < 3 && Math.hypot(line.at(-1).x - b.x, line.at(-1).y - b.y) < 3, id);
      assert.ok(line.every((p) => p.x >= 0 && p.x < w && p.y >= 0 && p.y < h), `${id} stays on the map`);
    }
  }
});

test("the map: whole, the same every time, and it shows what's chosen, who's where and what nobody knows", () => {
  for (const [w, h] of [SIZES[0], SIZES[3]]) {
    const land = atlasLand(w, h);
    for (const { id } of ROUTES) paintWay(land, id, w, h);
    const paint = (facts) => {
      const g = gridSurface(w, h);
      paintAtlas(g, { land, here: "meadow", ...facts });
      assert.ok(g.data.every((color) => color >>> 24 === 255), "no holes");
      return g.data;
    };
    const plain = paint({});
    assert.deepEqual(paint({}), plain);
    assert.notDeepEqual(paint({ t: 4 }), plain, "boats, trains and smoke");
    assert.deepEqual(paint({ t: 4, still: true }), paint({ t: 9, still: true }), "nothing moves for who wants it still");
    const picture = atlasBuild(finishedPicture(randomBlueprint(5, { scene: "neon" })), w, h);
    for (const facts of [{ here: "sand" }, { selected: "orbit" }, { legs: pathBetween("meadow", "orbit") }, { known: new Set(knownPlaces()) }, { builds: new Map([["neon", { picture }]]) }]) assert.notDeepEqual(paint(facts), plain, Object.keys(facts)[0]);
    const towns = BIOME_NAMES.map((place) => atlasTown(place, w, h));
    assert.equal(new Set(towns.map(({ g }) => g.data.join())).size, BIOME_NAMES.length, "each its own");
    assert.ok(picture.w <= 40 && picture.h <= 36, "a build stands beside the town, it doesn't cover it");
  }
  assert.ok(atlasUnknown(104, 62).data.every((color) => color >>> 24 === 255));
  const icons = ROUTE_KINDS.map((kind) => wayIcon(kind));
  assert.ok(icons.every((icon) => icon.w === ICON.w && icon.h === ICON.h));
  assert.equal(new Set(icons.map((icon) => icon.data.join())).size, icons.length);
});

test("the map in the light of the hour: a dark night with lamps, a sun, a moon, and by the clock's hour alone", () => {
  const [w, h] = SIZES[3];
  const bare = atlasLand(w, h);
  const land = atlasWays(bare, ROUTES);
  const paint = (facts) => {
    const g = gridSurface(w, h);
    paintAtlas(g, { land, here: "meadow", ...facts });
    assert.ok(g.data.every((color) => color >>> 24 === 255), "no holes");
    return g.data;
  };
  const mean = (data) => data.reduce((sum, v) => sum + (v & 255) + ((v >>> 8) & 255) + ((v >>> 16) & 255), 0) / data.length / 3;
  const lit = (data) => data.reduce((sum, v) => sum + ((v & 255) > 225 && ((v >>> 8) & 255) > 150 ? 1 : 0), 0);
  // the ways painted straight on the land are the same map
  const plain = paint({});
  for (const { id } of ROUTES) paintWay(bare, id, w, h);
  assert.deepEqual(paint({ land: bare }), plain);
  assert.deepEqual(paint({ hour: null }), plain, "without an hour it's as it's painted");
  const [noon, dusk, night] = [12, 19.6, 22].map((hour) => paint({ hour }));
  assert.ok(mean(night) < mean(noon) * 0.55 && mean(night) > 25, `${mean(night).toFixed()} at night, ${mean(noon).toFixed()} at noon`);
  assert.ok(mean(dusk) < mean(noon) && mean(dusk) > mean(night));
  assert.ok(lit(night) > 150, "windows and lamps");
  assert.deepEqual(paint({ hour: 12 }), noon, "the same after a night");
  assert.deepEqual(paint({ hour: 22, t: 4, still: true }), paint({ hour: 22, t: 90, still: true }), "nothing twinkles for who wants it still");
  assert.notDeepEqual(paint({ hour: 22, day: 1 }), paint({ hour: 22, day: 4 }), "another moon");
  assert.notDeepEqual(paint({ hour: 23 }), paint({ hour: 2 }), "the lamps go out one after another");
  const picture = atlasBuild(finishedPicture(randomBlueprint(5, { scene: "neon" })), w, h);
  const before = picture.data.slice();
  assert.notDeepEqual(paint({ hour: 22, builds: new Map([["meadow", { picture, own: true }]]), selected: "sand", known: new Set(knownPlaces()) }), night);
  assert.deepEqual(picture.data, before, "a build keeps its own colours");
});

test("a place's small picture has its sky by the hour", () => {
  for (const place of BIOME_NAMES) {
    const paint = (hour) => paintSmall({ finished: true, place, picture: null }, 104, 62, 9, hour);
    const [plain, noon, night] = [null, 13, 1].map(paint);
    for (const g of [plain, noon, night]) assert.ok(g.data.every((color) => color >>> 24 === 255), place);
    assert.notDeepEqual(night.data, noon.data, place);
    if (["meadow", "sand", "snow", "harbor"].includes(place)) assert.ok((night.data[104 * 4 + 50] & 255) < 90 && (noon.data[104 * 4 + 50] & 255) > 90, `${place}: the sky`);
  }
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

// ---------------------------------------------------------------- the server and the agents' tool

async function serve(root) {
  const child = spawn(process.execPath, [join(APP, "server.mjs"), "--root", root, "--port", String(20000 + Math.floor(Math.random() * 30000))], { env: { ...process.env, LOXPER_BUILDS: join(scratch, "builds") }, stdio: ["ignore", "pipe", "pipe"] });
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
  cpSync(join(APP, "plan", "example"), root, { recursive: true });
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
  const run = (...args) => execFileSync(process.execPath, [join(APP, "blueprint.mjs"), ...args], { cwd: root, encoding: "utf8" });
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
