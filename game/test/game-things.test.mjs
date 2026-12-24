// The things you interact with (city-things.js): every kind, workshop and site, in every environment and state.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const { STATUS_COLOR, gridSurface } = await load("world-art.js");
const { BIOME_NAMES, LOT, SITE, THING_SIZES } = await load("city-kit.js");
const { cutPieces } = await load("build-blueprint.js");
const { randomBlueprint } = await load("build-library.js");
const { thingDrawable, lotDrawables, siteDrawables, paintThingIcon } = await load("city-things.js");
const { PASSAGE_KINDS, hasPassage } = await load("passage-art.js");
const { THING_OF_ROUTE, routesFrom } = await load("world-map.js");

const STATES = {
  stand: ["idle", "conducting"],
  plantable: ["none", "draft", "approved"],
  board: [0, 1, 4, 9],
  checkpoint: ["none", "waiting", "ticked"],
  depot: [0, 1, 5, 12],
  charter: ["built", "staked"],
  works: ["built", "staked"],
  vault: ["built", "staked"],
  cornerstone: ["built", "staked"],
  yardsign: ["draft", "approved", "verified", "done"],
};
const EXTRA = { id: "M01", label: "DRAFT", count: { provided: 1, total: 3 } };
const STATUSES = Object.keys(STATUS_COLOR);
const HALLS = ["charter", "works", "vault", "cornerstone"];
const TOWN = Object.keys(THING_SIZES).filter((kind) => !PASSAGE_KINDS.includes(kind)); // what every place has
// every way out of every place, as the world model puts its thing there, and the monument's two
const WAYS = BIOME_NAMES.flatMap((biome) => routesFrom(biome).map(({ route, to, side }) => ({ biome, to, kind: THING_OF_ROUTE[route.kind], state: route.kind, extra: { route: route.id, to, side } })));
const WORKS = ["worksign", "materials"].map((kind) => ({ biome: "neon", kind, state: null, extra: { site: 1 } }));

const ids = Array.from({ length: 12 }, (_, i) => `T0${String(i + 1).padStart(2, "0")}`);
const cut = cutPieces(randomBlueprint(5), [{ id: "M01", title: "One", objectives: [{ key: "M01/O1", title: "All", taskIds: ids }], taskIds: ids }]);
const piece = [...cut.pieces.values()][3];

// The pixels a drawable paints, and whether it stayed in its box. One without a key paints on the frame itself.
function picture(d) {
  assert.ok(d.w > 0 && d.h > 0 && [d.x, d.y, d.w, d.h, d.sortY, d.layer].every(Number.isFinite), `${d.key}: a real box`);
  const g = gridSurface(d.w, d.h);
  const [ox, oy] = d.key === null ? [d.x, d.y] : [0, 0];
  let inside = true;
  const rect = (x, y, w, h, color) => {
    if (w <= 0 || h <= 0) return;
    if (x < ox || y < oy || x + w > ox + d.w || y + h > oy + d.h) inside = false;
    g.rect(x - ox, y - oy, w, h, color);
  };
  d.paint({ w: d.w, h: d.h, rect, px: (x, y, color) => rect(x, y, 1, 1, color) });
  assert.ok(inside, `${d.key ?? "the hook"} stays in its box`);
  const bytes = Buffer.from(g.data.buffer, g.data.byteOffset, g.data.byteLength);
  assert.ok(g.data.some((v) => v !== 0), `${d.key ?? "the hook"} isn't empty`);
  return `${d.w}x${d.h}:${bytes.toString("latin1")}`;
}
// Collects drawables and holds them to the rule the page's cache lives by: the same key, the same picture, both ways.
function ledger() {
  const byKey = new Map();
  const byPicture = new Map();
  return (d) => {
    const p = picture(d);
    if (d.key === null) return p;
    if (byKey.has(d.key)) assert.ok(byKey.get(d.key) === p, `${d.key} always gives the same picture`);
    if (byPicture.has(p)) assert.equal(d.key, byPicture.get(p), "one picture, one key");
    byKey.set(d.key, p);
    byPicture.set(p, d.key);
    return p;
  };
}
const world = (biome, more) => ({ biome, seed: 3, site: { x: 32, y: 64 }, ...more });
const lot = { taskId: "T004", x: 160, y: 96, seed: 11 };
const find = (list, start) => list.find((d) => d.key?.startsWith(start));

// ---------------------------------------------------------------- the things

test("every thing paints in its box in every environment and state, with one key per picture", () => {
  const see = ledger();
  for (const biome of BIOME_NAMES) for (const kind of TOWN) for (const state of STATES[kind] ?? [null]) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const d = thingDrawable({ kind, x: 40, y: 80, state, extra: EXTRA }, world(biome), { t });
    assert.deepEqual([d.x, d.y, d.w, d.h, d.layer], [40, 80, THING_SIZES[kind].w, THING_SIZES[kind].h, 1], kind);
    see(d);
  }
});

test("a thing stands on the front of its solid part, so people pass before and behind it", () => {
  for (const [kind, { solids }] of Object.entries(THING_SIZES)) {
    const feet = solids[solids.length - 1];
    assert.equal(thingDrawable({ kind, x: 0, y: 100 }, world("meadow")).sortY, 100 + feet.y + feet.h, kind);
  }
});

test("no two environments draw a thing the same, and it isn't one drawing in other colours", () => {
  for (const kind of TOWN) for (const state of STATES[kind] ?? [null]) {
    const shapes = new Set();
    const pictures = new Set();
    for (const biome of BIOME_NAMES) {
      const d = thingDrawable({ kind, x: 0, y: 0, state, extra: EXTRA }, world(biome));
      pictures.add(picture(d));
      // where its solid pixels are: the silhouette
      const g = gridSurface(d.w, d.h);
      d.paint(g);
      shapes.add([...g.data].map((v) => (v >>> 24 > 200 ? 1 : 0)).join(""));
    }
    assert.equal(pictures.size, BIOME_NAMES.length, `${kind} ${state}`);
    if (kind !== "lanesign") assert.ok(shapes.size >= 5, `${kind} ${state}: ${shapes.size} silhouettes`);
  }
});

test("a thing's state, count and label change its picture", () => {
  for (const biome of BIOME_NAMES) {
    for (const [kind, states] of Object.entries(STATES)) assert.equal(new Set(states.map((state) => picture(thingDrawable({ kind, x: 0, y: 0, state, extra: EXTRA }, world(biome))))).size, states.length, `${biome} ${kind}`);
    const sign = (id, label) => picture(thingDrawable({ kind: "yardsign", x: 0, y: 0, state: "draft", extra: { id, label } }, world(biome)));
    assert.notEqual(sign("M01", "ONE"), sign("M02", "ONE"));
    assert.notEqual(sign("M01", "ONE"), sign("M01", "TWO"));
    const post = (id) => picture(thingDrawable({ kind: "lanesign", x: 0, y: 0, extra: { id } }, world(biome)));
    assert.notEqual(post("O1"), post("O2"));
    const count = (provided) => picture(thingDrawable({ kind: "checkpoint", x: 0, y: 0, state: "waiting", extra: { count: { provided, total: 3 } } }, world(biome)));
    assert.notEqual(count(0), count(2));
  }
});

test("the plot's sign says whose build stands there, however long its name is", () => {
  for (const biome of BIOME_NAMES) {
    const sign = (guest) => picture(thingDrawable({ kind: "plotsign", x: 0, y: 0, extra: guest ? { guest } : {} }, world(biome)));
    const guests = [["Bookshop", 8, true], ["Kite club", 5], ["Kite club", 6], ["Donaudampfschifffahrt", 1], ["", 2], ["  A very long name for a shop", 3]].map(([project, placed, finished = false]) => ({ project, placed, total: 8, finished }));
    assert.equal(new Set([sign(null), ...guests.map(sign)]).size, guests.length + 1, biome);
  }
});

test("Sveta's stand is livelier while they conduct, and what moves stands still at t 0", () => {
  for (const biome of BIOME_NAMES) {
    const frames = (state) => new Set([0, 0.25, 0.5, 0.75].map((t) => thingDrawable({ kind: "stand", x: 0, y: 0, state }, world(biome), { t }).key)).size;
    assert.ok(frames("conducting") > frames("idle"), biome);
    for (const kind of Object.keys(THING_SIZES)) assert.equal(thingDrawable({ kind, x: 0, y: 0 }, world(biome)).key, thingDrawable({ kind, x: 0, y: 0 }, world(biome), { t: 0 }).key);
  }
});

// ---------------------------------------------------------------- the ways to other places

test("every way out has its thing in the places at both ends, and no two of them look alike", () => {
  const see = ledger();
  const pictures = new Set();
  for (const { biome, kind, state, extra } of [...WAYS, ...WORKS]) {
    assert.ok(hasPassage(kind, biome), `${kind} in ${biome}`);
    for (let t = 0; t <= 4; t += 0.25) see(thingDrawable({ kind, x: 0, y: 0, state, extra }, world(biome), { t }));
    pictures.add(picture(thingDrawable({ kind, x: 0, y: 0, state, extra }, world(biome))));
  }
  assert.equal(pictures.size, WAYS.length + WORKS.length);
  // and only there
  for (const kind of PASSAGE_KINDS) for (const biome of BIOME_NAMES) assert.equal(hasPassage(kind, biome), [...WAYS, ...WORKS].some((way) => way.kind === kind && way.biome === biome), `${kind} in ${biome}`);
});

test("a way's thing lives: it moves slowly, and comes round again", () => {
  for (const { biome, kind, state, extra } of [...WAYS, ...WORKS]) {
    const keys = Array.from({ length: 64 }, (_, i) => thingDrawable({ kind, x: 0, y: 0, state, extra }, world(biome), { t: i / 16 }).key);
    const changes = keys.slice(1).filter((key, i) => key !== keys[i]).length;
    assert.ok(changes >= 3, `${kind} in ${biome} moves`);
    assert.ok(changes <= 16, `${kind} in ${biome}: ${changes} pictures in 4 s`);
  }
});

test("a way's solid parts are where its picture stands", () => {
  for (const { biome, kind, state, extra } of [...WAYS, ...WORKS]) {
    const d = thingDrawable({ kind, x: 0, y: 0, state, extra }, world(biome));
    const g = gridSurface(d.w, d.h);
    d.paint(g);
    const drawn = (x, y) => g.data[y * g.w + x] >>> 24 > 200;
    for (const { x, y, w, h } of THING_SIZES[kind].solids) {
      const holds = (test) => test.some(([px, py]) => drawn(px, py));
      const rows = Array.from({ length: h }, (_, i) => y + i);
      const columns = Array.from({ length: w }, (_, i) => x + i);
      // within 2 px of each of its edges something is drawn, so nobody bumps into air
      assert.ok(holds(rows.flatMap((py) => [0, 1, 2].map((i) => [x + i, py]))), `${kind} in ${biome}: its left edge`);
      assert.ok(holds(rows.flatMap((py) => [0, 1, 2].map((i) => [x + w - 1 - i, py]))), `${kind} in ${biome}: its right edge`);
      assert.ok(holds(columns.flatMap((px) => [0, 1, 2].map((i) => [px, y + h - 1 - i]))), `${kind} in ${biome}: its front`);
      const full = rows.reduce((n, py) => n + columns.filter((px) => drawn(px, py)).length, 0) / (w * h);
      assert.ok(full > 0.35, `${kind} in ${biome}: ${Math.round(full * 100)}% of its solid part is drawn`);
    }
  }
});

test("a way nobody planned still gets a picture", () => {
  for (const kind of PASSAGE_KINDS) for (const biome of BIOME_NAMES) for (const extra of [undefined, null, {}, { to: "nowhere" }, { to: 7 }]) picture(thingDrawable({ kind, x: 0, y: 0, extra }, world(biome)));
});

// ---------------------------------------------------------------- the workshops

test("a workshop shows every status and every place its piece can be", () => {
  const see = ledger();
  for (const biome of BIOME_NAMES) for (const status of STATUSES) for (const at of ["none", "bench", "away", "placed"]) for (const inFlight of [false, true]) for (const progress of [undefined, 0.5]) for (const t of [0, 0.25]) {
    const list = lotDrawables(lot, world(biome), { status, at, inFlight, progress, piece }, t);
    list.forEach(see);
    assert.ok(find(list, "lotid:T004:"), `${biome} ${status}: its plaque`);
    assert.ok(find(list, "shed:") && find(list, "bench:"), `${biome} ${status}: shed and bench`);
  }
});

test("the status changes the plaque, the shed and the bench", () => {
  for (const biome of BIOME_NAMES) for (const part of ["lotid:", "shed:", "bench:"]) {
    const pictures = STATUSES.map((status) => picture(find(lotDrawables(lot, world(biome), { status, inFlight: true, progress: 0.4, piece }), part)));
    assert.equal(new Set(pictures).size, STATUSES.length, `${biome} ${part}`);
  }
});

test("a finished piece on the bench calls for you; away and placed don't", () => {
  for (const biome of BIOME_NAMES) for (const status of ["QA", "DONE"]) {
    const at = (where) => lotDrawables(lot, world(biome), { status, at: where, piece });
    assert.ok(find(at("bench"), "arrow:take") && find(at("bench"), "lot:light"), `${biome}: the arrow and the glow`);
    for (const where of ["none", "away", "placed"]) assert.ok(!find(at(where), "arrow:take") && !find(at(where), "lot:light"), where);
    assert.equal(new Set(["none", "bench", "away", "placed"].map((where) => picture(find(at(where), "bench:")))).size, 4);
    assert.notEqual(picture(find(at("placed"), "shed:")), picture(find(at("bench"), "shed:")), "the shutter is down once it's placed");
  }
  // a piece nobody finished can't be taken, whatever the save says
  for (const status of ["TODO", "BUILDING", "REVIEW", "REWORK", "BLOCKED"]) assert.ok(!find(lotDrawables(lot, world("meadow"), { status, at: "bench", piece }), "arrow:take"), status);
});

test("the piece grows while it's built and is mended while it's reworked", () => {
  for (const status of ["BUILDING", "REWORK"]) {
    const steps = [0, 0.25, 0.5, 0.75, 1].map((progress) => picture(find(lotDrawables(lot, world("rust"), { status, inFlight: true, progress, piece }), "bench:")));
    assert.equal(new Set(steps).size, steps.length, status);
  }
  const loose = (which) => picture(find(lotDrawables(lot, world("rust"), { status: "DONE", at: "bench", piece: which }), "bench:"));
  assert.notEqual(loose(piece), loose([...cut.pieces.values()][4]), "its own piece lies there");
  assert.notEqual(loose(piece), picture(find(lotDrawables(lot, world("rust"), { status: "QA", at: "bench", piece }), "bench:")), "in primer until it's DONE");
});

test("landing, a finding, a cross and a highlight are marks of their own", () => {
  const keys = (look, t = 0) => lotDrawables(lot, world("harbor"), { status: "QA", ...look }, t).map((d) => d.key);
  const has = (list, start) => list.some((key) => key.startsWith(start));
  assert.ok(has(keys({ landing: true }), "arrow:landing"));
  assert.ok(has(keys({ finding: true }), "arrow:finding"));
  assert.ok(has(keys({ highlight: true }), "lot:ring"));
  assert.ok(has(keys({ crossAt: 5 }, 6), "lot:cross"));
  assert.ok(!has(keys({ crossAt: 5 }, 9), "lot:cross"), "the cross goes away");
  assert.ok(!has(keys({ crossAt: null }), "lot:cross"));
});

test("each environment has at least four workshops, and neighbours differ", () => {
  for (const biome of BIOME_NAMES) {
    const sheds = new Set();
    for (let seed = 0; seed < 40; seed += 1) sheds.add(picture(find(lotDrawables({ x: 0, y: 0, seed }, world(biome), { status: "TODO" }), "shed:")));
    assert.ok(sheds.size >= 4, `${biome}: ${sheds.size}`);
    const roof = (n) => find(lotDrawables({ taskId: `T0${n}`, x: 0, y: 0, seed: 8 }, world(biome), {}), "shed:").key.split(":")[2];
    assert.equal(new Set([12, 13, 14, 15].map(roof)).size, 4, `${biome}: four tasks in a row, four roofs`);
  }
});

test("the parts of a workshop stand where people can walk round them", () => {
  const list = lotDrawables(lot, world("meadow"), { status: "BUILDING", inFlight: true, piece });
  const [shedBox, benchBox] = LOT.solids;
  assert.equal(find(list, "shed:").sortY, lot.y + shedBox.y + shedBox.h);
  assert.equal(find(list, "bench:").sortY, lot.y + benchBox.y + benchBox.h);
});

// ---------------------------------------------------------------- the site

test("the site paints in every environment: empty, half built, complete, the crane at work", () => {
  const see = ledger();
  for (const biome of BIOME_NAMES) for (const look of [{ placed: 0 }, { placed: 6 }, { placed: 12, complete: true }]) for (const t of [0, 0.4, 0.9]) {
    const list = siteDrawables(world(biome), { name: "The Red Pencil", total: 12, ...look }, t);
    list.forEach(see);
    assert.equal(list.some((d) => d.layer === 0.55 && d.key.includes("scaffold")), !look.complete, `${biome}: the scaffold goes when it stands`);
    assert.equal(list.some((d) => d.key?.includes("party")), Boolean(look.complete), `${biome}: the party`);
    for (const part of ["floor", "base", "mast", "jib", "plans", "light"]) assert.ok(find(list, `site:${biome}:${part}`), `${biome}: ${part}`);
    // the build goes between: under it only the ground, over it the scaffold and the crane
    assert.ok(list.every((d) => d.layer !== 0.5));
  }
});

test("the plaque follows the name and the count", () => {
  const base = (look) => picture(find(siteDrawables(world("sand"), look), "site:sand:base"));
  const all = [{ name: "One", placed: 1, total: 9 }, { name: "Two", placed: 1, total: 9 }, { name: "One", placed: 2, total: 9 }, { name: "One", placed: 2, total: 8 }, { name: "A very long name for a build of this size", placed: 1, total: 9 }].map(base);
  assert.equal(new Set(all).size, all.length);
});

test("the crane carries the piece from the trailer to its place on the build", () => {
  for (const biome of BIOME_NAMES) {
    const [fx, fy, tx, ty] = [32 + 336, 64 + 240, 32 + 150, 64 + 120];
    const at = (t) => {
      const list = siteDrawables(world(biome), { crane: { t, carrying: piece, primer: false, fx, fy, tx, ty }, name: "x", placed: 1, total: 12 });
      list.forEach(picture);
      const load = find(list, "site:load");
      return { x: load.x + load.w / 2, y: load.y + load.h / 2, layer: load.layer };
    };
    const close = (a, x, y) => Math.abs(a.x - x) <= 1 && Math.abs(a.y - y) <= 1;
    assert.ok(close(at(0), fx, fy), `${biome}: starts in the trailer`);
    assert.ok(close(at(1), tx, ty), `${biome}: ends in its place`);
    assert.ok(at(0.5).y < Math.min(fy, ty), "over everything in between");
    assert.equal(at(0.5).layer, 2);
    // without a place it still has somewhere to go
    assert.ok(siteDrawables(world(biome), { crane: { t: 0.5, carrying: null } }).length);
  }
});

test("the scaffold hugs the build when it knows its size", () => {
  const frame = (size) => find(siteDrawables(world("orbit"), { size }), "site:orbit:scaffold");
  assert.ok(frame([100, 80]).w < frame(undefined).w && frame([100, 80]).h < frame(undefined).h);
  const big = frame([999, 999]);
  assert.ok(big.x >= 32 && big.x + big.w <= 32 + SITE.w);
  picture(frame([100, 80]));
});

test("a world without a site has nothing to paint there", () => {
  assert.deepEqual(siteDrawables({ biome: "meadow" }, {}, 0), []);
  assert.deepEqual(siteDrawables(null, null), []);
});

// ---------------------------------------------------------------- the dialogue box's picture

test("every thing, workshop and the site has a 32×32 picture that differs per environment", () => {
  const talk = [...TOWN.map((kind) => ({ kind, extra: EXTRA, state: HALLS.includes(kind) ? "built" : null })), { kind: "charter", state: "staked" }, { kind: "lot", taskId: "T001", status: "BUILDING" }, { kind: "site" }];
  for (const thing of talk) {
    const pictures = BIOME_NAMES.map((biome) => {
      const g = gridSurface(40, 40);
      paintThingIcon(g, thing, biome, 4, 4);
      for (let i = 0; i < 40; i += 1) for (const [x, y] of [[i, 3], [i, 36], [3, i], [36, i]]) assert.equal(g.data[y * 40 + x], 0, `${thing.kind} stays in its frame`);
      for (const [x, y] of [[4, 4], [35, 4], [4, 35], [35, 35]]) assert.notEqual(g.data[y * 40 + x], 0, `${thing.kind} fills its frame`);
      return Buffer.from(g.data.buffer).toString("latin1");
    });
    assert.equal(new Set(pictures).size, BIOME_NAMES.length, thing.kind);
  }
  const ways = [...WAYS, ...WORKS].map(({ biome, ...thing }) => {
    const g = gridSurface(32, 32);
    paintThingIcon(g, thing, biome);
    assert.ok(g.data.every(Boolean), `${thing.kind} in ${biome} fills its frame`);
    return Buffer.from(g.data.buffer).toString("latin1");
  });
  assert.equal(new Set(ways).size, ways.length, "each way has its own");
});

// ---------------------------------------------------------------- odd input

test("odd input never throws", () => {
  const odd = [undefined, null, "", "?", -3, NaN, Infinity, 1e9, {}, [], { kind: "?" }, { x: "a", y: null }];
  for (const value of odd) {
    for (const kind of [...Object.keys(THING_SIZES), "?"]) picture(thingDrawable({ kind, x: 0, y: 0, state: value, extra: value }, { biome: value }, { t: 0 }));
    picture(thingDrawable(value, value));
    picture(thingDrawable({ kind: "checkpoint", x: 0, y: 0, state: "waiting", extra: { count: value } }, world("snow"), { t: value }));
    lotDrawables(value, value, value, value).forEach(picture);
    lotDrawables(lot, world("neon"), { status: value, at: value, progress: value, piece: value, kind: value, crossAt: value }, 0).forEach(picture);
    lotDrawables(lot, world("neon"), { status: "BUILDING", inFlight: true, progress: value, piece: value }, 0).forEach(picture);
    siteDrawables(world("rust"), value, value).forEach(picture);
    siteDrawables({ biome: value, site: { x: 0, y: 0 } }, { name: value, placed: value, total: value, size: value, crane: value }, 0).forEach(picture);
    siteDrawables(world("rust"), { crane: { t: value, carrying: value, fx: value, fy: value, tx: value, ty: value } }, 0).forEach(picture);
    paintThingIcon(gridSurface(32, 32), value, value, 0, 0);
  }
});
