// The world's big build: the blueprint format, the random builds, cutting them into one piece per task, painting them,
// and the command line the project's agents use.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

const APP = join(import.meta.dirname, "..", "app");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(APP, file)).href);
const build = await load("build-blueprint.js");
const { BUILD_KINDS, randomBlueprint } = await load("build-library.js");
const { BIOME_NAMES } = await load("city-kit.js");
const { gridSurface } = await load("world-art.js");
const { buildState } = await load("plan-state.mjs");
const { validateBlueprint, rasterize, cutPieces, planOf } = build;

const KINDS = Object.keys(BUILD_KINDS);
const clone = (value) => JSON.parse(JSON.stringify(value));
const folder = mkdtempSync(join(tmpdir(), "loxper-build-"));
after(() => rmSync(folder, { recursive: true, force: true }));

// [[3, 2], [], [4]]: per milestone, how many tasks each of its objectives has. loose: tasks without an objective.
let made = 0;
function planFor(milestones, loose = 0) {
  made = 0;
  return milestones.map((counts, index) => {
    const id = `M${String(index + 1).padStart(2, "0")}`;
    const ids = (n) => Array.from({ length: n }, () => `T${String((made += 1)).padStart(3, "0")}`);
    const objectives = counts.map((n, k) => ({ key: `${id}/O${k + 1}`, title: `Objective ${k + 1}`, taskIds: ids(n) }));
    return { id, title: `Milestone ${index + 1}`, objectives, taskIds: [...objectives.flatMap((o) => o.taskIds), ...ids(loose)] };
  });
}
const tasksOf = (plan) => plan.flatMap((milestone) => milestone.taskIds);
const pixels = (picture) => picture.data.reduce((n, color) => n + (color ? 1 : 0), 0);
const simple = (more = {}) => ({
  version: 1, name: "Box", what: "a box", size: [120, 80], palette: { a: "#c8402e" },
  parts: [{ id: "one", name: "One", shapes: [{ type: "rect", x: 4, y: 20, w: 112, h: 60, color: "a", shade: "lit" }] }],
  ...more,
});

// Each pixel of each layer belongs to exactly one zone, and to exactly one piece where its milestone has tasks.
function assertWholeCut(cut, plan, label) {
  const size = cut.w * cut.h;
  cut.raster.layers.forEach((layer, index) => {
    for (let i = 0; i < size; i += 1) {
      const zone = cut.zoneOf[index][i];
      const owner = cut.owners[index][i];
      if (!layer.cells[i]) {
        if (zone !== -1 || owner !== -1) assert.fail(`${label}: an empty pixel of ${layer.id} has an owner`);
        continue;
      }
      if (!plan.length) continue;
      if (zone < 0) assert.fail(`${label}: a pixel of ${layer.id} is in no milestone's zone`);
      const wanted = plan[zone].taskIds.length > 0;
      if (wanted !== owner >= 0) assert.fail(`${label}: a pixel of ${layer.id} ${wanted ? "belongs to no piece" : "belongs to a piece of a milestone without tasks"}`);
      if (wanted && !plan[zone].taskIds.includes(cut.taskIds[owner])) assert.fail(`${label}: a pixel of ${layer.id} went to another milestone's task`);
    }
  });
  for (const id of tasksOf(plan)) {
    const piece = cut.pieces.get(id);
    assert.ok(piece, `${label}: ${id} has a piece`);
    assert.ok(pixels(piece.picture) > 0, `${label}: ${id} has pixels`);
    assert.ok(piece.x >= 0 && piece.y >= 0 && piece.x + piece.w <= cut.w && piece.y + piece.h <= cut.h, `${label}: ${id} is inside the picture`);
  }
  assert.equal(cut.pieces.size, tasksOf(plan).length, label);
}

test("the library has plenty of kinds, each at home somewhere", () => {
  assert.ok(KINDS.length >= 20, `${KINDS.length} kinds`);
  for (const [id, kind] of Object.entries(BUILD_KINDS)) {
    assert.ok(kind.label, id);
    assert.ok(kind.scenes.length && kind.scenes.every((scene) => BIOME_NAMES.includes(scene)), `${id}: scenes`);
  }
  for (const scene of BIOME_NAMES) assert.ok(KINDS.filter((id) => BUILD_KINDS[id].scenes.includes(scene)).length >= 5, `${scene} has a choice`);
});

test("every kind with 20 seeds is a sound blueprint that fills its picture", () => {
  for (const kind of KINDS) {
    const looks = new Set();
    for (let seed = 1; seed <= 20; seed += 1) {
      const label = `${kind} ${seed}`;
      const blueprint = randomBlueprint(seed, { kind });
      const { ok, errors, warnings, blueprint: clean } = validateBlueprint(clone(blueprint));
      assert.deepEqual(errors, [], label);
      assert.deepEqual(warnings, [], label);
      assert.ok(ok, label);
      assert.equal(blueprint.kind, kind);
      assert.ok(blueprint.name && blueprint.what, label);
      assert.ok(blueprint.parts.length >= 8 && blueprint.parts.length <= 16, `${label}: ${blueprint.parts.length} parts`);
      const raster = rasterize(clean);
      assert.equal(raster.layers.length, blueprint.parts.length, label);
      assert.ok(raster.layers.every((layer) => layer.cells.length === raster.w * raster.h && layer.cells.some(Boolean)), label);
      looks.add(JSON.stringify([blueprint.parts, blueprint.palette]));
    }
    assert.ok(looks.size >= 16, `${kind}: 20 seeds give only ${looks.size} different builds`);
  }
});

test("the same seed is the same build, and a scene or a kind is respected", () => {
  for (let seed = 0; seed < 40; seed += 1) assert.deepEqual(randomBlueprint(seed), randomBlueprint(seed));
  for (const scene of BIOME_NAMES) for (let seed = 0; seed < 12; seed += 1) {
    const blueprint = randomBlueprint(seed, { scene });
    assert.equal(blueprint.scene, scene);
    assert.ok(BUILD_KINDS[blueprint.kind].scenes.includes(scene), `${blueprint.kind} in ${scene}`);
  }
  assert.ok(new Set(Array.from({ length: 200 }, (_, seed) => randomBlueprint(seed).kind)).size >= KINDS.length * 0.8, "200 seeds reach most kinds");
  assert.ok(randomBlueprint(3, { kind: "no-such-thing" }).parts.length, "an unknown kind still gives a build");
});

test("cutting: every pixel of every layer goes to one piece, whatever the plan looks like", () => {
  const plans = {
    "one milestone": planFor([[3, 4]]),
    "one task": planFor([[1]]),
    "a usual plan": planFor([[3, 3], [4, 2], [3, 3, 2], [2, 2]]),
    "twelve milestones": planFor(Array.from({ length: 12 }, () => [2, 2])),
    "forty milestones": planFor(Array.from({ length: 40 }, () => [1])),
    "300 tasks": planFor(Array.from({ length: 6 }, () => [25, 25])),
    "300 tasks in one milestone": planFor([[300]]),
    "milestones without tasks": planFor([[3], [], [], [2, 2], []]),
    "no tasks at all": planFor([[], [], []]),
    "tasks without an objective": planFor([[2], [3, 1]], 3),
    "a light milestone": planFor([[], [2, 2]], 4),
  };
  for (const [kind, seed] of [["car", 3], ["castle", 5], ["balloon", 2], ["robot", 4]]) {
    const blueprint = randomBlueprint(seed, { kind });
    for (const [name, plan] of Object.entries(plans)) {
      const cut = cutPieces(blueprint, plan);
      assertWholeCut(cut, plan, `${kind}, ${name}`);
      assert.deepEqual(cut.zones.map((zone) => zone.milestoneId), plan.map((milestone) => milestone.id));
      for (const zone of cut.zones) {
        assert.ok(zone.parts.length, `${kind}, ${name}: ${zone.milestoneId} has parts`);
        assert.ok(zone.bounds.w > 0 && zone.bounds.h > 0 && zone.bounds.x + zone.bounds.w <= cut.w);
      }
    }
  }
});

test("every kind can be cut for a usual plan, with something to see for each task", () => {
  const plan = planFor([[3, 3], [4, 2], [3, 3, 2], [2, 2]]);
  for (const kind of KINDS) for (const seed of [1, 2]) {
    const cut = cutPieces(randomBlueprint(seed, { kind }), plan);
    assertWholeCut(cut, plan, `${kind} ${seed}`);
    const hidden = [...cut.pieces.values()].filter((piece) => piece.visible < 20);
    assert.deepEqual(hidden.map((piece) => piece.taskId), [], `${kind} ${seed}: pieces nobody would see in place`);
  }
});

test("300 tasks on the smallest build still give everyone something to carry", () => {
  const tiny = simple({ size: [96, 72], parts: [{ id: "dot", name: "Dot", shapes: [{ type: "rect", x: 40, y: 60, w: 12, h: 12, color: "a" }] }] });
  const plan = planFor([[150], [150]]);
  const cut = cutPieces(tiny, plan);
  assert.equal(cut.pieces.size, 300);
  for (const piece of cut.pieces.values()) {
    assert.ok(pixels(piece.picture) > 0, piece.taskId);
    assert.ok(pixels(build.piecePicture(piece, { max: 16 })) > 0, piece.taskId);
  }
});

test("parts go to the milestone they name; unknown names and unnamed parts are shared out", () => {
  const blueprint = clone(build.BLUEPRINT_EXAMPLE);
  const named = cutPieces(blueprint, planFor([[2], [3], [2]]));
  assert.deepEqual(named.zones.map((zone) => zone.parts), [["The cart", "The wheels"], ["The handle", "The spout", "The pot"], ["The front door", "The round windows", "The roof"]]);

  const some = clone(blueprint);
  for (const part of some.parts) if (part.milestone !== "M02") delete part.milestone;
  const plan = planFor([[2], [3], [2]]);
  const partly = cutPieces(some, plan);
  assertWholeCut(partly, plan, "some parts named");
  assert.deepEqual(partly.zones[1].parts, ["The handle", "The spout", "The pot"]);

  const unknown = clone(blueprint);
  for (const part of unknown.parts) part.milestone = "M77";
  assertWholeCut(cutPieces(unknown, plan), plan, "only unknown milestones");

  const crowd = planFor([[1], [1], [1], [2], [1, 1]]); // two milestones no part names
  assertWholeCut(cutPieces(blueprint, crowd), crowd, "more milestones than named");
});

test("a milestone keeps its zone and its pieces when another one gets its tasks", () => {
  const before = planFor([[3, 2], [], [2, 2], []]);
  const later = clone(before);
  later[1].objectives = [{ key: "M02/O1", title: "New", taskIds: ["T101", "T102", "T103"] }];
  later[1].taskIds = ["T101", "T102", "T103"];
  later[3].taskIds = ["T201"];
  for (const kind of ["car", "castle", "ship", "beast"]) {
    const blueprint = randomBlueprint(7, { kind });
    const a = cutPieces(blueprint, before);
    const b = cutPieces(blueprint, later);
    a.zoneOf.forEach((zone, index) => assert.deepEqual(zone, b.zoneOf[index], `${kind}: zones of layer ${index}`));
    for (const id of tasksOf(before)) {
      const [one, two] = [a.pieces.get(id), b.pieces.get(id)];
      assert.deepEqual([one.x, one.y, one.key], [two.x, two.y, two.key], `${kind}: ${id} is the same piece`);
    }
    assert.ok(pixels(b.pieces.get("T201").picture) > 0);
  }
});

test("cutting again gives the same pieces, also from a copy of the blueprint", () => {
  const plan = planFor([[3, 3], [4, 2], [5]]);
  const blueprint = randomBlueprint(11, { kind: "locomotive" });
  const a = cutPieces(blueprint, plan);
  assert.equal(cutPieces(blueprint, plan), a, "kept for the same blueprint and plan");
  const b = cutPieces(clone(blueprint), clone(plan));
  assert.notEqual(a, b);
  assert.equal(a.id, b.id);
  for (const [id, piece] of a.pieces) assert.equal(piece.key, b.pieces.get(id).key, id);
});

test("broken plans don't break the cutting", () => {
  const blueprint = randomBlueprint(1);
  for (const plan of [undefined, null, [], "x", [null, 3], [{}], [{ id: "M01" }], [{ id: "M01", objectives: "x", taskIds: [null, {}, "T1", "T1"] }], [{ id: "M01", taskIds: ["T1"] }, { id: "M01", taskIds: ["T2"] }, { id: "M02", taskIds: ["T1", "T3"] }]]) {
    const cut = cutPieces(blueprint, plan);
    assert.ok(cut.pieces instanceof Map);
    build.paintBuild(gridSurface(cut.w, cut.h), cut, { status: () => "missing" });
  }
  const none = cutPieces({ nonsense: true }, planFor([[2]]));
  assert.equal(none.pieces.size, 0);
  build.paintBuild(gridSurface(20, 20), none, {});
  build.paintBlueprintSheet(gridSurface(480, 270), null, none, {});
});

test("planOf reads the example plan: every task once, in the world's lanes", async () => {
  const state = await buildState(join(APP, "plan", "example"), { example: true });
  const plan = planOf(state);
  assert.deepEqual(plan.map((milestone) => milestone.id), state.milestones.map((milestone) => milestone.id));
  const all = state.milestones.flatMap((milestone) => milestone.tasks.map((task) => task.id));
  assert.deepEqual([...tasksOf(plan)].sort(), [...all].sort());
  for (const milestone of plan) assert.deepEqual([...milestone.objectives.flatMap((o) => o.taskIds)].sort(), [...milestone.taskIds].sort());
  assertWholeCut(cutPieces(randomBlueprint(5), plan), plan, "the example plan");
  for (const broken of [null, {}, { milestones: "x" }, { milestones: [null, { id: "M01" }, { id: "M02", mode: "full", objectives: [{ id: "O1" }], tasks: [{ id: "T1" }, null] }] }]) assert.ok(Array.isArray(planOf(broken)));
});

test("painting: the finished build is the drawing, primer is paler, missing is only a ghost", () => {
  const plan = planFor([[3, 3], [4]]);
  const blueprint = randomBlueprint(3, { kind: "house" });
  const cut = cutPieces(blueprint, plan);
  const [w, h] = blueprint.size;
  const paint = (status) => build.buildPicture(cut, { status: () => status }).data.slice();
  const finished = build.finishedPicture(blueprint);
  assert.deepEqual([finished.w, finished.h], [w, h]);
  assert.deepEqual(paint("done"), finished.data);
  const primer = paint("primer");
  assert.ok(primer.every((color, i) => Boolean(color) === Boolean(finished.data[i])), "primer covers the same pixels");
  assert.notDeepEqual(primer, finished.data);
  const ghost = paint("missing");
  assert.ok(ghost.some(Boolean) && ghost.every((color, i) => !color || finished.data[i]), "the ghost stays inside the build");

  const surface = gridSurface(w, h);
  build.paintBuild(surface, cut, { status: () => "done", t: 0 });
  assert.ok(surface.data.some(Boolean));
});

test("painting: the key changes with what is placed and with nothing else", () => {
  const plan = planFor([[3, 3], [4]]);
  const cut = cutPieces(randomBlueprint(3, { kind: "truck" }), plan);
  const look = (placed, more) => ({ status: (id) => (placed.includes(id) ? "done" : "missing"), ...more });
  assert.equal(build.buildKey(cut, look([])), build.buildKey(cut, look([], { t: 5, highlight: "T001" })));
  assert.notEqual(build.buildKey(cut, look([])), build.buildKey(cut, look(["T001"])));
  assert.notEqual(build.buildKey(cut, look(["T002"])), build.buildKey(cut, look(["T001"])));
  assert.notEqual(build.buildKey(cut, { status: () => "done" }), build.buildKey(cut, { status: () => "primer" }));

  const draw = (t, more = {}) => {
    const s = gridSurface(cut.w, cut.h);
    build.paintBuildOverlay(s, cut, look([], { highlight: "T004", t, ...more }));
    return s.data;
  };
  assert.ok(draw(0).some(Boolean), "the place of the carried piece shows");
  assert.notDeepEqual(draw(0), draw(0.3), "and it pulses");
  assert.notDeepEqual(draw(0), draw(0, { close: true }), "and says when you're near enough");
  build.paintBuildOverlay(gridSurface(10, 10), cut, look([], { highlight: "T999" }));
});

test("a loose piece has a line all round and shrinks to fit", () => {
  const cut = cutPieces(randomBlueprint(2, { kind: "beast" }), planFor([[5, 5], [6]]));
  for (const piece of cut.pieces.values()) {
    const picture = build.piecePicture(piece);
    assert.deepEqual([picture.w, picture.h], [piece.w + 2, piece.h + 4]);
    for (const max of [12, 16, 24, 40]) {
      const small = build.piecePicture(piece, { max });
      assert.ok(small.w <= max && small.h <= max, `${piece.taskId} at ${max}: ${small.w}×${small.h}`);
      assert.ok(pixels(small) > 0);
      const s = gridSurface(max, max);
      assert.deepEqual(build.paintPiece(s, piece, 0, 0, { max }), { w: small.w, h: small.h });
      assert.equal(pixels(s), pixels(small));
    }
    assert.notDeepEqual(build.piecePicture(piece, { primer: true }).data, picture.data);
  }
  assert.deepEqual(build.paintPiece(gridSurface(4, 4), null, 0, 0), { w: 0, h: 0 });
});

test("the blueprint sheet paints for any plan, size and cursor", () => {
  const blueprint = randomBlueprint(6, { kind: "castle" });
  for (const plan of [[], planFor([[2, 2]]), planFor([[], []]), planFor(Array.from({ length: 12 }, () => [2, 1])), planFor(Array.from({ length: 45 }, () => [1]))]) {
    const cut = cutPieces(blueprint, plan);
    for (const [w, h] of [[480, 270], [320, 180], [160, 100]]) for (const cursor of [0, 3, -1, 99, undefined]) {
      const s = gridSurface(w, h);
      build.paintBlueprintSheet(s, blueprint, cut, { x: 0, y: 0, w, h, status: (id) => (id < "T003" ? "done" : "missing"), cursor, t: 1.2 });
      assert.ok(s.data.every(Boolean), `${plan.length} milestones, ${w}×${h}, cursor ${cursor}: the paper covers everything`);
    }
  }
});

test("a broken blueprint never throws, and says what to fix", () => {
  const says = (value, pattern) => {
    const { ok, errors } = validateBlueprint(value);
    assert.equal(ok, false, String(pattern));
    assert.ok(errors.some((error) => pattern.test(error)), `${pattern}: ${errors.join(" | ")}`);
  };
  const shape = (more) => simple({ parts: [{ id: "one", name: "One", shapes: [{ type: "rect", x: 0, y: 10, w: 100, h: 70, color: "a" }, more] }] });
  says(null, /JSON object/);
  says("{ not json", /Not valid JSON/);
  says([], /JSON object/);
  says(simple({ version: 2 }), /^version/);
  says(simple({ name: "" }), /^name/);
  says(simple({ size: [5000, 10] }), /^size/);
  says(simple({ scene: "moon" }), /^scene.*meadow/);
  says(simple({ palette: { a: "red" } }), /^palette\.a/);
  says(simple({ parts: [] }), /^parts/);
  says(simple({ parts: [simple().parts[0], simple().parts[0]] }), /parts\[1\]\.id.*already used/);
  says(simple({ parts: [{ ...simple().parts[0], milestone: "first" }] }), /parts\[0\]\.milestone/);
  says(shape({ type: "blob" }), /^parts\[0\]\.shapes\[1\]\.type/);
  says(shape({ type: "rect", x: 1, y: 1, w: 4, color: "a" }), /shapes\[1\]\.h/);
  says(shape({ type: "rect", x: "1", y: 1, w: 4, h: 4, color: "a" }), /shapes\[1\]\.x/);
  says(shape({ type: "ellipse", cx: 5, cy: 5, r: 4, color: "bodywork" }), /shapes\[1\]\.color.*palette/);
  says(shape({ type: "poly", points: [[1, 2]], color: "a" }), /shapes\[1\]\.points/);
  says(shape({ type: "rect", x: 1, y: 1, w: 9, h: 9, color: "a", shade: "shiny" }), /shapes\[1\]\.shade/);
  says(shape({ type: "rect", x: 1, y: 1, w: 9, h: 9, color: "a", repeat: { dx: 1, count: 100000 } }), /shapes\[1\]\.repeat/);

  // The rest of the drawing survives one bad shape.
  const { blueprint } = validateBlueprint(shape({ type: "blob" }));
  assert.equal(blueprint.parts[0].shapes.length, 1);

  const nasty = [undefined, 7, NaN, "", "x".repeat(3_000_000), { parts: {} }, { parts: [null, 1, "a", []] }, simple({ size: [NaN, Infinity] }), simple({ palette: null }), simple({ palette: [1, 2] }), simple({ name: { a: 1 } })];
  for (const junk of [null, 0, -1, 1e9, NaN, "a", [], {}, [[[]]], true]) {
    for (const type of build.SHAPE_TYPES) nasty.push(shape({ type, x: junk, y: junk, w: junk, h: junk, r: junk, cx: junk, cy: junk, rx: junk, points: junk, rows: junk, colors: junk, text: junk, shapes: junk, color: junk, repeat: junk, mirror: junk, rotate: junk, width: junk, from: junk, to: junk, grain: junk, texture: junk, axis: junk, outline: junk, tone: junk }));
  }
  const plan = planFor([[2]]);
  for (const value of nasty) {
    const result = validateBlueprint(value);
    assert.equal(typeof result.ok, "boolean");
    assert.ok(result.errors.every((error) => typeof error === "string"));
    if (result.blueprint) cutPieces(result.blueprint, plan);
    cutPieces(value, plan);
  }
});

test("a hostile blueprint can't hang the page", () => {
  const bomb = (depth) => (depth ? { type: "group", repeat: { dx: 1, dy: 1, count: 64 }, shapes: Array.from({ length: 200 }, () => bomb(depth - 1)) } : { type: "ellipse", cx: 100, cy: 60, r: 100, color: "#ff0000", shade: "round", texture: "bricks" });
  const many = simple({ size: [224, 144], parts: Array.from({ length: 40 }, (_, k) => ({ id: `p${k}`, name: "P", shapes: Array.from({ length: 240 }, () => ({ type: "line", smooth: true, width: 60, color: "a", points: Array.from({ length: 160 }, (_, n) => [(n * 37) % 224, (n * 91) % 144]), repeat: { dx: 1, dy: 0, count: 64 } })) })) });
  for (const value of [simple({ parts: [{ id: "b", name: "B", shapes: [bomb(2)] }] }), many]) {
    const started = performance.now();
    const { ok } = validateBlueprint(value);
    assert.equal(ok, false);
    assert.ok(performance.now() - started < 8000, `${Math.round(performance.now() - started)} ms`);
  }
});

test("the guide's example is a sound blueprint, and the guide names everything there is", () => {
  const { errors, warnings } = validateBlueprint(build.blueprintText(build.BLUEPRINT_EXAMPLE));
  assert.deepEqual([errors, warnings], [[], []]);
  assert.ok(build.BLUEPRINT_GUIDE.endsWith(build.blueprintText(build.BLUEPRINT_EXAMPLE)));
  for (const word of [...build.SHAPE_TYPES, ...build.SHADES, ...build.TEXTURES, ...BIOME_NAMES]) assert.ok(build.BLUEPRINT_GUIDE.includes(word), word);
});

test("blueprint.mjs: check, preview, random, list and guide", () => {
  const tool = join(APP, "blueprint.mjs");
  const run = (...args) => spawnSync(process.execPath, [tool, ...args], { cwd: folder, encoding: "utf8" });
  const good = join(folder, "good.json");
  const bad = join(folder, "bad.json");
  writeFileSync(good, execFileSync(process.execPath, [tool, "random", "--seed", "4", "--kind", "lighthouse"], { encoding: "utf8" }));
  assert.deepEqual(JSON.parse(readFileSync(good, "utf8")), clone(randomBlueprint(4, { kind: "lighthouse" })));
  writeFileSync(bad, JSON.stringify(simple({ size: [1, 1] })));

  const fine = run("check", good);
  assert.equal(fine.status, 0, fine.stderr);
  assert.match(fine.stdout, /^ok: /);
  const wrong = run("check", bad);
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /error: size/);
  const missing = run("check");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /docs\/plan\/blueprint\.json doesn't exist/);

  for (const more of [[], ["--sheet"], ["--scale", "1"]]) {
    const out = join(folder, "new", `picture${more.length}.png`);
    const { status, stderr } = run("preview", good, "--out", out, ...more);
    assert.equal(status, 0, stderr);
    assert.ok(existsSync(out));
    assert.deepEqual([...readFileSync(out).subarray(1, 4)], [80, 78, 71]);
  }
  assert.equal(run("preview", good).status, 1);
  assert.equal(run("random", "--kind", "nothing").status, 1);
  assert.equal(run("random", "--scene", "nowhere").status, 1);
  assert.equal(run("dance").status, 1);
  const list = run("list").stdout;
  for (const kind of KINDS) assert.match(list, new RegExp(`^${kind} `, "m"));
  assert.ok(run("guide").stdout.includes("SHAPES"));
});
