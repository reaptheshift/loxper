// The monuments of the night city (plan-view/monument.js, monument-art.js): from the first part to the last lamp, what's
// kept, and that every piece of every design is there to be seen.

import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { createMonuments, shiftAt, TRAILER } = await load("monument.js");
const { DESIGNS, designsOf, glowsOf, LOADS, paintMonument, partPicture, SHEET, topOf } = await load("monument-art.js");
const { buildWorld } = await load("world-model.js");
const { momentOf } = await load("world-day.js");
const { gridSurface, offsetSurface } = await load("world-art.js");
const { readSave } = await load("game-state.js");

// Three pads in a row on an empty square, as city-plan.js lays them.
const TILES = [80, 60];
const pad = (k) => ({ id: `site${k + 1}`, x: 100 + k * 360, y: 400, w: 224, h: 160, drop: { x: 212 + k * 360, y: 570 }, stack: { x: 372 + k * 360, y: 472 } });
const square = () => ({ biome: "neon", seed: 5, tilesW: TILES[0], tilesH: TILES[1], w: 1280, h: 960, mask: new Uint8Array(TILES[0] * TILES[1] * 16), worksites: [0, 1, 2].map(pad) });

function run(monuments, seconds, player = null, dt = 0.1) {
  const events = [];
  for (let i = 0; i < seconds / dt; i += 1) events.push(...monuments.step(dt, { player }));
  return events;
}
// The owner's way: to the stack, a load, to the front of the pad, into the crane's hands.
function bring(monuments, site) {
  const { stack, drop } = site.pad;
  const got = monuments.near(stack.x, stack.y);
  assert.equal(got?.action, "take");
  const events = monuments.take(got.site);
  const there = monuments.near(drop.x, drop.y);
  assert.deepEqual([there?.action, there?.site], ["build", site.id]);
  events.push(...monuments.build(there.site), ...run(monuments, 7, drop));
  return events;
}

test("six designs, each of 24 to 40 parts one can see, inside their sheet", () => {
  assert.ok(designsOf("neon").length >= 5);
  for (const design of DESIGNS) {
    const { parts, lights } = design;
    assert.ok(parts.length >= 24 && parts.length <= 40, `${design.id}: ${parts.length} parts`);
    assert.ok(design.name && design.sub && design.live && lights.length > 8, design.id);
    const whole = gridSurface(SHEET.w, SHEET.h);
    paintMonument(whole, design, parts.length);
    for (const [i, { kind }] of parts.entries()) {
      assert.ok(LOADS[kind], `${design.id}: no load called ${kind}`);
      const p = partPicture(design, i);
      assert.ok(p.w > 3 && p.h > 3 && p.x >= 0 && p.y >= 0 && p.x + p.w <= SHEET.w && p.y + p.h <= SHEET.h, `${design.id} part ${i}`);
      // it changes the picture: no part goes in without anything to see
      const [before, after] = [i, i + 1].map((n) => {
        const s = gridSurface(SHEET.w, SHEET.h);
        paintMonument(s, design, n);
        return s.data;
      });
      let changed = 0;
      for (let k = 0; k < after.length; k += 1) if (after[k] !== before[k]) changed += 1;
      assert.ok(changed > 20, `${design.id} part ${i} (${kind}): ${changed} px`);
    }
    // it rises from the ground, and stays under the height the planner keeps free (260 px over the pad)
    assert.ok(topOf(design, 1) > 280 && topOf(design, parts.length) < 60, design.id);
    assert.ok(glowsOf(design).length >= 5, design.id);
    const lit = gridSurface(SHEET.w, SHEET.h);
    paintMonument(lit, design, parts.length, 0);
    assert.notDeepEqual(lit.data, whole.data);
  }
});

test("from the first part to the last lamp, and the next one after that", () => {
  const world = square();
  const kept = { v: 1, built: ["hands"], sites: { site1: { design: "dragon", placed: 0, done: 0 } } };
  const monuments = createMonuments(world, kept);
  const [site] = monuments.sites;
  assert.deepEqual(monuments.progress("site1"), { share: 0, stage: 0, stages: 27, name: "The Dragon of the East Tower", sub: site.design.sub, finished: false, built: 1 });
  let events = [];
  for (let i = 0; i < 60 && !site.done; i += 1) {
    // (now and then the crew has the last loads in hand, and one waits for the crane)
    events.push(...(monuments.near(site.pad.stack.x, site.pad.stack.y) ? bring(monuments, site) : run(monuments, 5)));
  }
  const own = events.filter((e) => e.type === "place" && e.text);
  assert.equal(own.at(-1).text, "The last piece is in.");
  assert.match(own[0].text, /^The Dragon of the East Tower: \d+ of 27$/);
  for (const type of ["take", "load", "lift", "place"]) assert.ok(events.some((e) => e.type === type), type);
  assert.equal(events.filter((e) => e.type === "take" && e.text).length, 1, "the hint comes once");
  assert.equal(monuments.near(site.pad.stack.x, site.pad.stack.y), null, "nothing left to bring");
  events = run(monuments, 12);
  const done = events.filter((e) => e.type === "finished");
  assert.deepEqual([done.length, done[0].title], [1, "The Dragon of the East Tower"]);
  assert.equal(run(monuments, 30).filter((e) => e.type === "finished").length, 0, "it's finished only once");

  // reloaded right away it still stands; after a good look at it the pad is free for another one
  const again = createMonuments(square(), JSON.parse(JSON.stringify(monuments.keep())));
  assert.equal(again.progress("site1").finished, true);
  assert.equal(run(again, 5).filter((e) => e.type === "finished").length, 0);
  run(again, 320, null, 0.25);
  const next = createMonuments(square(), JSON.parse(JSON.stringify(again.keep())));
  assert.equal(next.progress("site1").stage, 0);
  assert.notEqual(next.sites[0].design.id, "dragon");
  assert.equal(new Set(next.sites.map((s) => s.design.id)).size, 3);
  assert.ok(next.keep().built.includes("dragon"));
});

test("the crew goes on by itself, slowly, and waits for somebody who is on the way", () => {
  const monuments = createMonuments(square());
  const before = monuments.sites.map((s) => s.placed);
  assert.ok(before.every((n) => n > 0), "something stands there already on the first visit");
  const events = run(monuments, 600, null, 0.2);
  monuments.sites.forEach((s, i) => assert.ok(s.placed - before[i] >= 2 && s.placed - before[i] <= 6, `${s.id}: ${s.placed - before[i]} parts in ten minutes`));
  assert.ok(events.filter((e) => e.type === "place").every((e) => !e.text), "no message for what the crew does");
  const [site] = monuments.sites;
  run(monuments, 20, null);
  // the last piece is the owner's, for a good while
  const waiting = createMonuments(square(), { sites: { site1: { design: "tree", placed: 30, done: 0 } } });
  run(waiting, 800, null, 0.2);
  assert.equal(waiting.sites[0].placed, 30);
  run(waiting, 200, null, 0.2);
  assert.equal(waiting.sites[0].placed, 31);
  monuments.take("site1");
  const { placed } = site;
  run(monuments, 400, null, 0.2);
  assert.ok(site.placed <= placed + 1);
});

test("one load at a time, only at its own pad, and up to eight on a trailer", () => {
  const monuments = createMonuments(square());
  const [a, b] = monuments.sites;
  assert.equal(monuments.near(5, 5), null);
  const at = monuments.near(a.pad.stack.x + 10, a.pad.stack.y + 5);
  assert.match(at.label, /^take an? [a-z ]+$/);
  monuments.take(a.id);
  assert.deepEqual(Object.keys(monuments.carrying()), ["site", "kind"]);
  assert.deepEqual(monuments.take(b.id), []);
  assert.equal(monuments.near(b.pad.drop.x, b.pad.drop.y), null);
  assert.deepEqual(monuments.build(b.id), []);
  assert.match(monuments.near(a.pad.drop.x, a.pad.drop.y).label, /^hand the [a-z ]+ to the crane$/);
  assert.equal(monuments.build(a.id)[0].type, "load");
  assert.equal(monuments.carrying(), null);
  assert.equal(monuments.watch(), null);
  run(monuments, 3.4, a.pad.drop);
  const up = monuments.watch();
  assert.ok(up.y < a.pad.drop.y - 60 && Math.abs(up.x - a.pad.drop.x) < 120, "it hangs over the pad");

  const { loads } = monuments.load(b.id, 20);
  assert.equal(loads.length, TRAILER);
  const before = b.placed;
  assert.equal(monuments.unload(b.id, loads)[0].type, "load");
  assert.deepEqual(monuments.unload(b.id, loads), [], "a load counts once");
  assert.equal(monuments.keep().sites.site2.placed, before + 8, "what was brought is never lost");
  run(monuments, 8 * 7);
  assert.equal(b.placed, before + 8);
  assert.deepEqual(monuments.load("nowhere", 3), { loads: [], events: [] });
});

test("what's kept comes back, and nonsense starts afresh", () => {
  const monuments = createMonuments(square());
  bring(monuments, monuments.sites[1]);
  const kept = JSON.parse(JSON.stringify(monuments.keep()));
  assert.ok(JSON.stringify(kept).length < 600);
  assert.deepEqual(createMonuments(square(), kept).keep(), kept);
  const strange = [null, 7, "x", [], {}, { sites: 3 }, { sites: { site1: null } }, { built: "keeper", sites: { site1: { design: "nobody", placed: 3 } } }, { sites: { site1: { design: "tree", placed: 999 }, site2: { design: "tree", placed: -1 }, site3: { design: "tree", placed: 2.5, done: "long" } } }, { built: [1, null, "gone"], sites: { site1: { design: "moon", placed: 3, done: NaN }, site2: { design: "moon", placed: 4 } } }];
  for (const data of strange) {
    const m = createMonuments(square(), data);
    assert.equal(m.sites.length, 3);
    assert.equal(new Set(m.sites.map((s) => s.design.id)).size, 3, JSON.stringify(data));
    run(m, 5);
    for (const s of m.sites) assert.ok(Number.isInteger(s.placed) && s.placed >= 0 && s.placed <= s.design.parts.length);
  }
  const none = createMonuments({ ...square(), worksites: [] });
  assert.deepEqual([none.near(0, 0), none.step(1), none.drawables(), none.progress().share], [null, [], [], 0]);
  assert.deepEqual(createMonuments({ ...square(), biome: "meadow" }).sites, [], "another place needs designs of its own");
});

test("its foot is solid, the ways to the stack and the marked spot are free", () => {
  const world = square();
  createMonuments(world);
  const blocked = (x, y) => world.mask[Math.floor(y / 4) * TILES[0] * 4 + Math.floor(x / 4)] === 1;
  for (const { x, y, w, h, drop, stack } of world.worksites) {
    assert.ok(blocked(x + w / 2, y + h - 40));
    for (const [px, py] of [[drop.x, drop.y], [stack.x, stack.y], [x + 4, y + h - 40], [x + w - 6, y + h - 40], [x + w / 2, y + h - 10], [x + w / 2, y + 40]]) assert.ok(!blocked(px, py), `${px},${py}`);
  }
});

test("everything can be painted at every moment, and one picture has one key", () => {
  const monuments = createMonuments(square(), { sites: { site1: { design: "moon", placed: 34, done: 0 }, site2: { design: "gate", placed: 31, done: 2 }, site3: { design: "tree", placed: 12, done: 0 } } });
  const [site] = monuments.sites;
  const player = { x: site.pad.x + 110, y: site.pad.y + 60 };
  const known = new Map();
  let least = 1;
  for (let i = 0; i < 180; i += 1) {
    if (i === 5) monuments.build((monuments.take("site1"), "site1"));
    if (i === 60) monuments.take("site1");
    if (i === 70) monuments.build("site1");
    run(monuments, 0.25, player, 0.25);
    for (const d of monuments.drawables(() => true, i * 0.25)) {
      assert.ok([d.x, d.y, d.w, d.h, d.sortY, d.layer].every(Number.isFinite) && d.w > 0 && d.h > 0, d.key);
      assert.ok(d.alpha === undefined || (d.alpha >= 0 && d.alpha <= 1), `${d.key} ${d.alpha}`);
      if (d.key?.startsWith("monument:")) least = Math.min(least, d.alpha ?? 1);
      if (d.key === null) {
        d.paint(offsetSurface(gridSurface(1280, 960), 0, 0));
        continue;
      }
      assert.deepEqual(known.get(d.key) ?? [d.w, d.h], [d.w, d.h], `${d.key} changes its size`);
      if (known.has(d.key)) continue;
      known.set(d.key, [d.w, d.h]);
      const s = gridSurface(d.w, d.h);
      d.paint(s);
      assert.ok(s.data.some((c) => c), `${d.key} is empty`);
    }
  }
  assert.ok(least <= 0.5, "one can see who stands behind it");
  assert.equal(monuments.progress("site1").finished, true);
});

test("still means no crane and no flicker, and it's built all the same", () => {
  const monuments = createMonuments(square(), null, { still: true });
  const [site] = monuments.sites;
  const { placed } = site;
  monuments.take("site1");
  monuments.build("site1");
  run(monuments, 0.5);
  assert.equal(site.placed, placed + 1);
  const keys = (t) => JSON.stringify(monuments.drawables(() => true, t).map((d) => [d.key, d.x, d.y, d.alpha]));
  assert.equal(keys(1), keys(5.3));
});

test("three pads in the real night city, and it's quick", () => {
  const world = buildWorld({ plan: { title: "x" }, milestones: [] }, null, { biome: "neon", seed: 5, visit: true });
  assert.equal(world.worksites.length, 3);
  const monuments = createMonuments(world, { sites: { site1: { design: "gate", placed: 31, done: 50 } } });
  const { pad: p } = monuments.sites[0];
  const near = (b) => b.x < p.x + 600 && b.x + b.w > p.x - 400 && b.y < p.y + 400 && b.y + b.h > p.y - 300;
  monuments.drawables(near, 0);
  const from = performance.now();
  for (let i = 0; i < 600; i += 1) {
    monuments.step(1 / 60, { player: { x: p.x, y: p.y + 180 } });
    monuments.drawables(near, i / 60);
  }
  const each = (performance.now() - from) / 600;
  assert.ok(each < 0.5, `${each.toFixed(2)} ms a frame`); // about 0.05 on a quiet machine
});

test("the trailer: eight loads from the stack to the marked spot, with the way open", async () => {
  const { createPlay } = await load("world-play.js");
  const world = buildWorld({ plan: { title: "x" }, milestones: [] }, null, { biome: "neon", seed: 5, visit: true });
  const monuments = createMonuments(world); // makes their feet solid
  const mask = (x, y) => world.mask[Math.floor(y / 4) * world.tilesW * 4 + Math.floor(x / 4)] === 1;
  const wide = (x, y) => [-10, 0, 10].every((dx) => [-10, 0, 10].every((dy) => !mask(x + dx, y + dy)));
  const player = { x: 0, y: 0, dir: "down" };
  const events = [];
  const play = createPlay({ world: () => world, state: () => ({ milestones: [] }), player: () => player, character: () => null, time: () => 0, reduced: () => false, blocked: mask, toast() {}, banner() {}, fx() {}, sound() {}, changed() {}, talkable: () => false, monument: () => monuments, built: (list) => events.push(...list) });
  play.useSave(readSave({}));
  play.riding = "hauler";
  const put = ({ x, y }) => {
    Object.assign(player, { x, y });
    Object.assign(play.vehicles.hauler, { x, y, trailer: { ...play.vehicles.hauler.trailer, x: x - 24, y } });
  };
  for (const site of monuments.sites) {
    const { stack, drop } = site.pad;
    for (let y = stack.y + 8; y <= drop.y + 16; y += 4) assert.ok(wide(stack.x, y), `${site.id}: down from the stack at ${stack.x},${y}`);
    for (let x = Math.min(stack.x, drop.x); x <= Math.max(stack.x, drop.x); x += 4) assert.ok(wide(x, drop.y + 16), `${site.id}: across at ${x}`);
    put(stack);
    assert.equal(play.action()?.label, "load the trailer for the monument");
    play.action().run();
    assert.equal(play.loads(), TRAILER);
    assert.equal(play.loaded().length, TRAILER);
    put(drop);
    assert.equal(play.action()?.label, `hand all ${TRAILER} loads to the crane`);
    const before = site.placed;
    play.action().run();
    assert.equal(play.loads(), 0);
    run(monuments, 75, drop);
    assert.ok(site.placed >= before + TRAILER, `${site.id}: ${before} → ${site.placed}`);
  }
  assert.ok(events.length);
});

// ---------------------------------------------------------------- day and night

const night = (hour) => ({ ...square(), time: momentOf((24 + hour) * 60, "neon") });
const HALF = { sites: { site1: { design: "keeper", placed: 14, done: 0 }, site2: { design: "gate", placed: 31, done: 60 }, site3: { design: "tree", placed: 12, done: 0 } } };
const crewOf = (monuments, site) => monuments.drawables(() => true, 1).filter((d) => d.key?.startsWith("monument-crew:") && Math.abs(d.x - site.pad.x - 112) < 180).map((d) => Number(d.key.split(":")[1]));

test("at night the lamps are on: few pools, and what shines is as big as its picture", () => {
  const monuments = createMonuments(night(23), HALF);
  const [half, done] = monuments.sites;
  run(monuments, 4);
  monuments.build((monuments.take("site1"), "site1"));
  const known = new Set();
  for (let i = 0; i < 60; i += 1) {
    run(monuments, 0.2);
    const list = monuments.drawables(() => true, i * 0.2);
    const pools = list.flatMap((d) => d.light ?? []);
    assert.ok(pools.length >= 6 && pools.length <= 16, `${pools.length} pools`);
    for (const { x, y, r, color, power } of pools) assert.ok([x, y].every(Number.isFinite) && r >= 12 && r <= 110 && /^#[0-9a-f]{6}$/.test(color) && power > 0 && power <= 1);
    for (const d of list) if (d.glow) {
      assert.ok(d.key, "what is painted straight on the picture can't shine");
      if (known.has(d.glow.key)) continue;
      known.add(d.glow.key);
      const s = gridSurface(d.w, d.h);
      d.glow.paint(s);
      assert.ok(s.data.some((c) => c), `${d.glow.key} is empty`);
    }
  }
  for (const start of ["monument-flooded:keeper", "monument-flooded:gate", "monument-tower", "monument-beam", "monument-arm", "monument-lamp", "monument-arc", "monument-pool:gate"]) assert.ok([...known].some((key) => key.startsWith(start)), `no ${start}`);
  assert.ok(half.placed === 15 && done.done > 60);
});

test("without a clock, and by day, nothing shines", () => {
  for (const world of [square(), night(12)]) {
    const monuments = createMonuments(world, HALF);
    run(monuments, 3);
    assert.ok(monuments.drawables(() => true, 1).every((d) => !d.glow && !d.light));
  }
});

test("three shifts: the old ones climb down, the new ones come, and there's a break", () => {
  assert.deepEqual(shiftAt(undefined), { shift: 0, k: 1, rest: false });
  assert.deepEqual([3, 8, 13, 16, 21, 23].map((hour) => shiftAt(hour).shift), [2, 0, 0, 1, 1, 2]);
  assert.deepEqual([2.2, 5, 10.2, 18.2, 20].map((hour) => shiftAt(hour).rest), [true, false, true, true, false]);
  const world = night(20);
  const monuments = createMonuments(world, HALF);
  const [site] = monuments.sites;
  assert.deepEqual(crewOf(monuments, site).sort(), [3, 4, 5]);
  // the change at ten in the evening, minute by minute: nobody jumps
  let before = new Map();
  let carried = false;
  const seen = new Set();
  for (let minute = 21.4 * 60; minute < 22.6 * 60; minute += 0.25) {
    world.time = momentOf(24 * 60 + minute, "neon");
    monuments.step(0.25, {});
    const now = new Map();
    for (const d of monuments.drawables(() => true, minute)) if (d.key?.startsWith("monument-crew:") && d.x < site.pad.x + 300) now.set(d.key.split(":")[1], d);
    for (const [who, d] of now) {
      const was = before.get(who);
      if (was && site.bringing === null && !carried) assert.ok(Math.hypot(d.x - was.x, d.y - was.y) < 24, `${who} jumps ${Math.hypot(d.x - was.x, d.y - was.y)} px at ${world.time.text}`);
      seen.add(who);
    }
    before = now;
    carried = site.bringing !== null;
  }
  assert.deepEqual([...seen].sort(), ["3", "4", "5", "6", "7", "8"]);
  assert.deepEqual(crewOf(monuments, site).sort(), [6, 7, 8]);
});
