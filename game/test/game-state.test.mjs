// The rules of the world's game: where a piece is, what may go where, what the save keeps.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const game = await load("game-state.js");
const { SITE, TRAILER_CAPACITY } = await load("city-kit.js");

const task = (id, status, extra = {}) => ({ id, status, ...extra });
const makeState = (first, second = []) => ({ milestones: [{ id: "M01", tasks: first }, { id: "M02", tasks: second }] });

// A 40×20 build cut into 10×10 pieces, the first milestone's in the bottom row.
function makeCut(first, second = []) {
  const pieces = new Map();
  first.forEach((id, i) => pieces.set(id, { taskId: id, milestoneId: "M01", objectiveKey: "M01/O01", x: i * 10, y: 10, w: 10, h: 10 }));
  second.forEach((id, i) => pieces.set(id, { taskId: id, milestoneId: "M02", objectiveKey: "M02/O01", x: i * 10, y: 0, w: 10, h: 10 }));
  const zone = (milestoneId, taskIds) => ({ milestoneId, title: milestoneId, taskIds, objectives: [{ key: `${milestoneId}/O01`, title: "One", taskIds }] });
  return { w: 40, h: 20, pieces, zones: [zone("M01", first), zone("M02", second)] };
}
const site = { x: 100, y: 200, w: SITE.w, h: SITE.h };

test("only a finished task's piece can be picked up, one at a time", () => {
  const save = game.newSave();
  for (const status of ["TODO", "REVIEW", "REWORK", "BLOCKED"]) assert.equal(game.pickUp(save, task("T001", status)).why, "not-ready", status);
  assert.equal(game.pickUp(save, task("T001", "QA", { inFlight: { role: "landing" } })).why, "not-ready", "verified but not landed yet");
  assert.ok(game.pickUp(save, task("T001", "QA")).ok);
  assert.equal(game.whereIs(save, "T001"), "hand");
  assert.equal(game.pickUp(save, task("T002", "DONE")).why, "hands-full");
});

test("a piece goes only in its own place, and stays there", () => {
  const cut = makeCut(["T001", "T002"], ["T003"]);
  const state = makeState([task("T001", "QA"), task("T002", "DONE")], [task("T003", "DONE")]);
  const save = game.newSave();
  game.pickUp(save, state.milestones[0].tasks[0]);
  const there = game.standFor(site, cut, "T001");
  assert.equal(game.place(save, state, cut, site, { x: there.x + game.SNAP + 5, y: there.y }).why, "too-far");
  assert.equal(game.whereIs(save, "T001"), "hand");
  assert.deepEqual(game.place(save, state, cut, site, there).events.map((e) => e.type), ["placed"]);
  assert.equal(game.pickUp(save, state.milestones[0].tasks[0]).why, "already-placed");
  assert.equal(game.buildStatus(save, state)("T001"), "primer");
  assert.equal(game.buildStatus(save, state)("T002"), "missing");
});

test("the last piece of an objective, a milestone and the build is announced once", () => {
  const cut = makeCut(["T001"], ["T002"]);
  const state = makeState([task("T001", "DONE")], [task("T002", "DONE")]);
  const save = game.newSave();
  const put = (t) => {
    game.pickUp(save, t);
    return game.place(save, state, cut, site, game.standFor(site, cut, t.id)).events.map((e) => e.type);
  };
  assert.deepEqual(put(state.milestones[0].tasks[0]), ["placed", "part-complete", "assembly-complete"]);
  assert.deepEqual(put(state.milestones[1].tasks[0]), ["placed", "part-complete", "assembly-complete", "build-complete"]);
  // a milestone with no tasks yet keeps the build open
  const open = game.progressOfBuild(save, state, makeCut(["T001"], []));
  assert.equal(open.complete, false);
});

test("every place on the build can be reached from where the owner can stand", () => {
  const w = SITE.build.w;
  const h = SITE.build.h;
  for (const [x, y] of [[0, 0], [w - 10, 0], [0, h - 10], [w - 10, h - 10], [w / 2, h / 2]]) {
    const cut = { w, h, pieces: new Map([["T001", { taskId: "T001", x, y, w: 10, h: 10 }]]), zones: [] };
    const stand = game.standFor(site, cut, "T001");
    assert.ok(stand.x >= site.x + SITE.climb.x && stand.x <= site.x + SITE.climb.x + SITE.climb.w, `x for ${x},${y}`);
    assert.ok(stand.y >= site.y + SITE.climb.y && stand.y <= site.y + SITE.apron.y + SITE.apron.h, `y for ${x},${y}`);
    assert.equal(game.placeDistance(site, cut, "T001", stand), 0);
  }
});

test("the trailer: from the hands or straight from a workshop, up to its limit, unloaded last in first out", () => {
  const save = game.newSave();
  const all = Array.from({ length: TRAILER_CAPACITY + 1 }, (_, i) => task(`T${String(i + 1).padStart(3, "0")}`, "QA"));
  game.pickUp(save, all[0]);
  assert.ok(game.load(save).ok);
  assert.equal(save.hand, null);
  for (const t of all.slice(1, TRAILER_CAPACITY)) assert.ok(game.load(save, t).ok);
  assert.equal(game.load(save, all.at(-1)).why, "trailer-full");
  assert.equal(game.load(game.newSave()).why, "empty-hands");
  game.unload(save);
  assert.equal(save.hand, all[TRAILER_CAPACITY - 1].id);
  assert.equal(game.unload(save).why, "hands-full");
});

test("the crane places the load, and a piece stays on the trailer until it lands", () => {
  const cut = makeCut(["T001", "T002"]);
  const state = makeState([task("T001", "DONE"), task("T002", "DONE")]);
  const save = game.newSave();
  for (const t of state.milestones[0].tasks) game.load(save, t);
  const next = game.craneNext(save);
  assert.equal(next, "T001");
  assert.equal(game.whereIs(save, next), "trailer");
  assert.ok(game.craneLand(save, state, cut, next).ok);
  assert.equal(game.whereIs(save, next), "placed");
  assert.equal(game.craneLand(save, state, cut, next).ok, false);
});

test("the plan wins: a task that goes back to work takes its piece back from wherever it is", () => {
  const save = game.readSave({ placed: { T001: "x", T002: "x" }, hand: "T003", trailer: ["T004"], ground: { T005: { x: 1, y: 2 } } });
  const state = makeState([task("T001", "REWORK"), task("T002", "DONE"), task("T003", "REVIEW"), task("T004", "TODO")]);
  const events = game.reconcile(save, state);
  assert.deepEqual(events.map((e) => [e.taskId, e.from, e.type]).sort(), [["T001", "placed", "returned"], ["T003", "hand", "returned"], ["T004", "trailer", "returned"], ["T005", "ground", "removed"]], "T005 isn't in the plan any more");
  assert.deepEqual(Object.keys(save.placed), ["T002"]);
  assert.deepEqual([save.hand, save.trailer, save.ground], [null, [], {}]);
  assert.deepEqual(game.reconcile(save, null), [], "no answer from the server changes nothing");
  assert.deepEqual(Object.keys(save.placed), ["T002"]);
});

test("a save survives a round trip, and a broken one never breaks the game", () => {
  const save = game.newSave();
  game.pickUp(save, task("T001", "QA"));
  game.dropDown(save, { x: 10.4, y: 20.6 });
  assert.deepEqual(game.readSave(JSON.parse(JSON.stringify(save))), save);
  assert.deepEqual(save.ground, { T001: { x: 10, y: 21 } });
  for (const junk of [null, 3, "x", [], { placed: null, trailer: "no", ground: { T001: { x: "a" } }, hand: "../../x" }, { placed: { __proto__: 1, T1: 2 } }]) game.readSave(junk);
  const doubled = game.readSave({ placed: { T001: "" }, hand: "T001", trailer: ["T001", "T002", "T002"] });
  assert.deepEqual([Object.keys(doubled.placed), doubled.hand, doubled.trailer], [["T001"], null, ["T002"]]);
});

test("what's saved moves with the city, and a missing plan loses nothing", () => {
  const save = game.readSave({ player: { x: 100, y: 200 }, site: { x: 50, y: 60 }, vehicles: { bike: { x: 10, y: 10, dir: 3 }, hauler: { x: 20, y: 20 } }, ground: { T001: { x: 5, y: 9 }, T002: { x: 7, y: 9 } }, placed: { T003: "" } });
  const solidAt = 5 + 160;
  game.moveWithCity(save, { x: 210, y: 60 }, (x) => x !== solidAt);
  assert.deepEqual([save.player, save.vehicles.bike, save.site], [{ x: 260, y: 200 }, { x: 170, y: 10, dir: 3 }, { x: 210, y: 60 }]);
  assert.deepEqual(save.ground, { T002: { x: 167, y: 9 } }, "a piece that would lie under a house is back at its workshop");
  assert.equal(game.whereIs(save, "T001"), "bench");
  const again = structuredClone(save);
  assert.deepEqual(game.moveWithCity(save, { x: 210, y: 60 }), again, "nothing moves when the site didn't");

  const early = game.moveWithCity(game.readSave({ player: { x: 1, y: 1 } }), { x: 9, y: 9 });
  assert.deepEqual([early.player, early.site], [null, { x: 9, y: 9 }], "a place from before there was a city means nothing in it");

  game.reconcile(save, { milestones: [] });
  assert.ok(Object.hasOwn(save.placed, "T003"), "another branch may have an older plan");
  assert.equal(game.reconcile(save, { milestones: [{ tasks: [{ id: "T003", status: "REWORK" }] }] }).length, 1);
  assert.equal(game.whereIs(save, "T003"), "bench");
});

// ---------------------------------------------------------------- playing: vehicles and the crane, on a real city

const { createPlay } = await load("world-play.js");
const { buildWorld } = await load("world-model.js");
const { randomBlueprint } = await load("build-library.js");
const { TILE } = await load("city-kit.js");
const { trailerCentre } = await load("vehicles.js");

function playground({ trailer = 0 } = {}) {
  const tasks = Array.from({ length: 12 }, (_, n) => ({ id: `T${String(n + 1).padStart(3, "0")}`, title: `Task ${n + 1}`, status: "DONE", objective: "O01", dependsOn: [], wave: 1 }));
  const state = { plan: { title: "Kites" }, milestones: [{ id: "M01", title: "One", status: "Approved", directory: "docs/plan/M01_one", tasks, objectives: [{ id: "O01", key: "M01/O01", title: "First", taskIds: tasks.map((t) => t.id) }], waves: [tasks.map((t) => t.id)] }] };
  const world = buildWorld(state, null, { biome: "meadow" });
  const at = { now: 0, player: { ...world.spawn, dir: "down" }, toasts: [] };
  const blocked = (x, y) => Boolean(world.solid[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)]);
  const play = createPlay({ world: () => world, state: () => state, player: () => at.player, character: () => null, time: () => at.now, reduced: () => false, blocked, toast: (text) => at.toasts.push(text), banner() {}, fx() {}, sound() {}, changed() {}, talkable: () => false });
  play.setBuild(randomBlueprint(3), state);
  play.useSave(game.readSave({ trailer: tasks.slice(0, trailer).map((t) => t.id) }));
  play.sync(state);
  const run = (seconds, input = { dx: 0, dy: 0, boost: false }) => {
    for (const end = at.now + seconds; at.now < end; at.now += 0.05) play.step(0.05, input);
  };
  return { world, state, play, at, run };
}

test("two whistles bring two vehicles side by side, and the hauler can be boarded", () => {
  const { play, at } = playground();
  play.whistle();
  at.now += 0.5;
  play.whistle();
  const { bike, hauler } = play.vehicles;
  assert.ok(Math.hypot(bike.x - hauler.x, bike.y - hauler.y) >= 46);
  Object.assign(at.player, { x: hauler.x, y: hauler.y + 4 });
  play.toggleRide();
  assert.equal(play.riding, "hauler");
});

test("the crane stops when the trailer leaves, and never shares a piece with a hand", () => {
  const { play, at, world, run } = playground({ trailer: 6 });
  const bay = { x: world.site.x + SITE.bay.x + SITE.bay.w / 2, y: world.site.y + SITE.bay.y + SITE.bay.h / 2 };
  Object.assign(play.vehicles.hauler, { x: bay.x, y: bay.y });
  Object.assign(at.player, bay);
  play.riding = "hauler";
  play.startCrane();
  assert.ok(play.crane);
  play.riding = null;
  Object.assign(at.player, trailerCentre(play.vehicles.hauler));
  assert.doesNotMatch(play.action()?.label ?? "", /off the trailer/, "not while the crane is at work");
  run(1.5);
  assert.equal(Object.keys(play.save.placed).length, 1);
  play.vehicles.hauler = { ...play.vehicles.hauler, x: world.spawn.x, y: world.spawn.y, trail: undefined };
  play.save.vehicles = { bike: play.save.vehicles?.bike ?? world.parking.bike, hauler: { x: world.spawn.x, y: world.spawn.y, dir: 0 } };
  play.parkVehicles();
  run(6);
  assert.equal(play.crane, null);
  assert.ok(Object.keys(play.save.placed).length <= 2, "only the piece already in the air still lands");
  assert.ok(play.save.trailer.length >= 4);
});

test("a task that leaves the plan says what happened to its piece", () => {
  const { play, at, state } = playground();
  play.save.hand = "T004";
  play.sync({ ...state, milestones: [{ ...state.milestones[0], tasks: state.milestones[0].tasks.filter((t) => t.id !== "T004") }] });
  assert.equal(play.save.hand, null);
  assert.match(at.toasts.at(-1), /T004 isn't in the plan any more/);
});
