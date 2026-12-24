// Sveta's round (world-howto.js): each step ends when it's been done, there's always something to practise with, and the
// real game is never touched by it.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { PRACTICE, STEPS, createHowTo, readKept } = await load("world-howto.js");
const { BIOME_NAMES, gridSurface, textWidth, wrapText } = await load("world-art.js");
const { newSave } = await load("game-state.js");

// A small city: Sveta to the east, two workshops, the site far south. `more` changes what's true.
function city({ more = {}, biome = "meadow", kept, blocked = () => false, reduced = false, site = { x: 400, y: 900 } } = {}) {
  const log = { sounds: [], said: [], spoken: [], kept: [], notes: [], fx: [] };
  let t = 0;
  const world = { biome, site };
  const now = { owner: "Ana", plan: true, build: { name: "Mister Stompy", total: 14 }, ready: 0, save: newSave(), placed: 0, hand: null, trailer: 0, vehicles: true, riding: null, x: 100, y: 100, view: 3, panel: false, chat: false, talking: null, locked: false, ways: 3, map: false, rides: () => [{ x: 900, y: 100, name: "Old pickup" }, { x: 420, y: 100, name: "Horse" }], workshops: true, lots: () => [{ x: 300, y: 100, ready: false }, { x: 500, y: 100, ready: now.ready > 0 }], sveta: { x: 180, y: 60 }, ...more };
  const hooks = { facts: () => now, world: () => city.world ?? world, blocked, time: () => t, reduced: () => reduced, sound: (n) => log.sounds.push(n), speak: (w) => log.spoken.push(w), say: (w) => log.said.push(w), note: (w) => log.notes.push(w), fx: (f) => log.fx.push(f), keep: (k) => log.kept.push(k) };
  const howto = createHowTo(hooks, kept);
  const go = (changes = {}, seconds = 1) => {
    Object.assign(now, changes);
    t += seconds;
    howto.update();
    t += 1; // the tick of what was done goes
    howto.update();
    return howto.step()?.id ?? null;
  };
  const walk = (dx, dy, steps = 10) => {
    for (let i = 0; i < steps; i += 1) go({ x: now.x + dx / steps, y: now.y + dy / steps }, 0.05);
    return go();
  };
  return { howto, now, log, go, walk, world, space: () => howto.action()?.run(), time: () => t };
}

test("the whole round, by doing", () => {
  const { howto, now, log, go, walk, space, world } = city();
  const before = JSON.stringify(now.save);
  assert.equal(go(), null, "nothing before the owner is in the city");
  howto.wake();
  assert.equal(howto.step().id, "hello");
  assert.equal(howto.action().quiet, true, "the card says what Space does");
  space();
  assert.equal(go(), "walk");
  assert.equal(walk(100, 0), "talk");
  assert.equal(howto.target().label, "SVETA");
  assert.equal(go({ talking: "folk" }), "talk", "a townsman isn't Sveta");
  assert.equal(go({ talking: "robot" }), "shop");
  assert.deepEqual([howto.target().x, howto.target().label], [300, "WORKSHOP"], "the nearest one");
  assert.equal(go({ talking: "lot" }), "pick");
  assert.match(log.said.at(-1), /practise with this hay bale/);
  go({ talking: null });
  const lies = howto.drawables(0)[0];
  assert.ok(lies.key.startsWith("practice:"), "it lies there");

  Object.assign(now, { x: lies.x + 10, y: lies.y + 15 });
  go();
  assert.equal(howto.action().label, "pick up the hay bale");
  space();
  assert.equal(howto.holding(), true);
  assert.equal(go(), "place");
  assert.equal(howto.target().kind, "place");
  assert.equal(howto.action(), null, "not on the mark yet");
  assert.equal(howto.drop(), true);
  assert.equal(go(), "pick", "put down: it's picked up again");
  space();
  go();
  Object.assign(now, { x: world.site.x + 180, y: world.site.y + 245 });
  go();
  assert.equal(howto.action().label, "put the hay bale on the mark");
  space();
  assert.equal(go(), "blueprint");
  assert.equal(howto.holding(), false);
  assert.equal(go({ view: 4 }), "ride");
  go({ view: 3, riding: "bike" });
  assert.equal(walk(200, 0, 20), "trailer");
  assert.equal(go({ riding: "hauler" }), "other-ride");
  assert.match(log.said.at(-1), /Get off this one and try the old pickup/, "the nearest one");
  assert.match((go({ riding: null }), log.said.at(-1)), /Here there's the old pickup/);
  assert.equal(howto.target().label, "OLD PICKUP");
  assert.equal(go({ riding: "bike" }), "other-ride", "the old bike isn't something else");
  assert.equal(go({ riding: "ride:2" }), "ways");
  assert.match(log.said.at(-1), /3 ways lead out/);
  assert.equal(go({ map: true }), "needs");
  go({ map: false });
  assert.equal(go({ panel: true }), "write");
  assert.equal(go({ panel: false, chat: true }), "collection");
  assert.equal(go({ chat: false, view: 5 }), "bye");
  go({ view: 3 });
  assert.ok(howto.action().quiet, "Space ends it, also from a seat");
  space();
  assert.equal(go(), null);
  assert.deepEqual([howto.progress().on, howto.progress().done], [false, howto.progress().total]);
  assert.equal(JSON.stringify(now.save), before, "the save is as it was");
  assert.ok(log.sounds.filter((s) => s === "learned").length >= 11);
  assert.equal(howto.drawables(0).length, 0, "nothing is left lying in the city");
});

test("what was done before it was asked isn't asked", () => {
  const { howto, go, walk, space } = city();
  howto.wake();
  go({ view: 4 });
  go({ view: 5 });
  go({ view: 3, chat: true });
  go({ chat: false });
  space();
  go();
  walk(120, 0);
  go({ talking: "robot" });
  go({ talking: "lot" });
  assert.equal(go({ talking: null, placed: 1 }), "ride", "the first piece and the blueprint are behind them");
  assert.equal(howto.progress().done, 8);
});

test("a finished task's own piece comes before practice", () => {
  const { howto, go } = city({ kept: readKept({ done: ["hello", "walk", "talk", "shop"] }) });
  howto.wake();
  go();
  assert.equal(howto.drawables(0).length, 1);
  go({ ready: 1 });
  assert.equal(howto.drawables(0).length, 0, "a task was finished meanwhile: the practice thing goes");
  assert.equal(howto.target(), null, "the game's own arrow leads to the piece");
  assert.equal(howto.action(), null, "Space is the game's");
  assert.equal(go({ hand: "T001" }), "place");
  assert.equal(go({ hand: null, trailer: 1, riding: "hauler" }), "place", "on the trailer is carried too");
  assert.equal(go({ trailer: 0, riding: null, placed: 1 }), "blueprint");

  // both at once can't be: whoever takes a real piece or a seat puts the practice thing down
  for (const more of [{ hand: "T002" }, { riding: "bike" }]) {
    const other = city({ kept: readKept({ done: ["hello", "walk", "talk", "shop"] }) });
    other.howto.wake();
    const [lies] = other.howto.drawables(0);
    other.go({ x: lies.x + 10, y: lies.y + 15 });
    other.space();
    assert.ok(other.howto.holding());
    other.go(more);
    assert.ok(!other.howto.holding());
  }
});

test("another save isn't a placed piece", () => {
  const { howto, go } = city({ more: { hand: "T001" }, kept: readKept({ done: ["hello", "walk", "talk", "shop"] }) });
  howto.wake();
  assert.equal(go({ save: newSave(), placed: 9 }), "place", "from the Demo back to the real game");
  assert.equal(go({ placed: 10 }), "blueprint");
});

test("a city without a plan, without a key", () => {
  const bare = city({ more: { plan: false, build: null, workshops: false, vehicles: false, locked: true, ways: 0, rides: undefined, lots: () => [] }, site: null });
  bare.howto.wake();
  assert.match(bare.howto.step().text(bare.now), /No plan yet/);
  const seen = [bare.howto.step().id];
  for (const changes of [{}, { x: 130 }, { talking: "robot" }, { panel: true }, { view: 5 }, {}, {}]) {
    bare.space();
    if (changes.x) bare.walk(120, 0);
    else bare.go(changes);
    seen.push(bare.howto.step()?.id ?? null);
  }
  assert.deepEqual([...new Set(seen)], ["hello", "walk", "talk", "needs", "collection", "plan", "bye", null]);
  assert.match(STEPS.find((s) => s.id === "plan").text(bare.now), /\/plan-project/);
});

test("H hides it, brings it back where it was, and starts again when all is done", () => {
  const { howto, go, space, log, walk } = city();
  howto.wake();
  space();
  assert.equal(go(), "walk");
  howto.toggle();
  assert.deepEqual([go(), howto.progress().on], [null, false]);
  assert.match(log.notes[0], /H brings/);
  assert.deepEqual(log.kept.at(-1), { done: ["hello"], off: true });
  walk(200, 0);
  assert.equal(howto.toggle(), true);
  assert.equal(howto.step().id, "walk");
  assert.equal(log.kept.at(-1).off, false);

  const again = city({ kept: readKept(JSON.stringify(log.kept.at(-1))) });
  again.howto.wake();
  assert.equal(again.howto.step().id, "walk", "another day: it goes on");
  const over = city({ kept: { done: STEPS.map((s) => s.id), off: false } });
  over.howto.wake();
  assert.equal(over.howto.step(), null, "seen it all: it doesn't come back by itself");
  over.howto.toggle();
  assert.equal(over.howto.step().id, "hello");
});

test("what the browser remembered may be anything", () => {
  for (const odd of [null, undefined, "", "{", "7", "[]", { done: "walk" }, { done: [1, "nobody"], off: "yes" }]) assert.deepEqual(readKept(odd), { done: [], off: false });
  assert.deepEqual(readKept('{"done":["walk","hello"],"off":true}'), { done: ["hello", "walk"], off: true });
});

test("the practice thing lies where the owner can walk to it", () => {
  const start = { kept: readKept({ done: ["hello", "walk", "talk", "shop"] }) };
  const free = city(start);
  free.howto.wake();
  const [a] = free.howto.drawables(0);
  assert.ok(a.x > 100 && a.y < 100, "up and to the right, where the card isn't");
  const wall = city({ ...start, blocked: (x) => x > 110 }); // a wall to the east
  wall.howto.wake();
  const [b] = wall.howto.drawables(0);
  assert.ok(b.x + 10 <= 110);
  const shut = city({ ...start, blocked: (x, y) => Math.hypot(x - 100, y - 100) > 6 });
  shut.howto.wake();
  const [c] = shut.howto.drawables(0);
  assert.ok(Math.hypot(c.x + 10 - 100, c.y + 15 - 100) < 8, "no room at all: at their feet");
});

test("every place has its own thing to practise with", () => {
  assert.deepEqual(Object.keys(PRACTICE).sort(), [...BIOME_NAMES].sort());
  const seen = new Set();
  for (const [biome, { name, paint }] of Object.entries(PRACTICE)) {
    const s = gridSurface(24, 20);
    paint({ ...s, w: 20, h: 16, px: (x, y, c) => (assert.ok(x >= 0 && x < 20 && y >= 0 && y < 16, `${biome}: ${x},${y}`), s.px(x, y, c)), rect: (x, y, w, h, c) => (assert.ok(x >= 0 && y >= 0 && x + w <= 20 && y + h <= 16, `${biome}: ${x},${y} ${w}×${h}`), s.rect(x, y, w, h, c)) });
    assert.ok(s.data.filter((c) => c).length > 100, `${name} can be seen`);
    seen.add(name).add(Buffer.from(s.data.buffer).toString("base64"));
  }
  assert.equal(seen.size, BIOME_NAMES.length * 2);
});

test("every card's words fit it, in every place", () => {
  const states = [{}, { ready: 3 }, { hand: "T001" }, { trailer: 4, riding: "hauler" }, { riding: "bike" }, { ways: 1, rides: () => [{ x: 0, y: 0, name: "Water scooter" }] }, { plan: false }, { build: { name: "The Extraordinarily Long Machine Name", total: 1 } }, { owner: "Aleksandra-Anastasija K." }];
  for (const biome of BIOME_NAMES) for (const more of states) for (const from of STEPS) {
    const { howto, go, log } = city({ biome, more });
    howto.wake(from.id);
    go();
    const next = howto.step();
    if (!next) continue;
    const words = log.said.at(-1);
    assert.doesNotMatch(words, /undefined|null|NaN|\[object/, `${biome} ${next.id}`);
    const card = log.said.at(-1).split(/ [A-Z ]+: /)[0];
    assert.ok(wrapText(card, "5x7", 194).length <= 5, `${biome} ${next.id}: ${card}`);
  }
});

test("the card can be painted in every window, and steps aside for the place to go to", () => {
  for (const [w, h] of [[427, 240], [350, 500], [240, 200], [640, 270]]) {
    const { howto, go, time } = city({ kept: readKept({ done: ["hello", "walk", "talk"] }) });
    howto.wake();
    const paint = (cam) => {
      const s = gridSurface(w, h);
      howto.paint(s, time(), cam);
      go({}, 2);
      s.data.fill(0);
      howto.paint(s, time(), cam);
      const columns = [];
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (s.data[y * w + x]) columns.push(x);
      return [Math.min(...columns), Math.max(...columns)];
    };
    const [left, right] = paint({ x: 1000, y: 1000 });
    assert.ok(left >= 4 && right < w, `${w}×${h}`);
    if (w < 400) continue;
    // the workshop at (300, 100) is now at the bottom left of the picture, then at the bottom right
    assert.ok(paint({ x: 200, y: 100 - (h - 60) })[0] > 100, `${w}×${h}: under the card, so the card moves`);
    assert.ok(paint({ x: 300 - (w - 40), y: 100 - (h - 60) })[0] === 4, `${w}×${h}: and back`);
  }
  assert.ok(textWidth("HIDE", "3x5") < 20);
});
