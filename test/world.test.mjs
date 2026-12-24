// The plan-view world's pure modules: the sprites, the painting, the map, the Demo and the crew's lines.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const PV = join(import.meta.dirname, "..", "packs", "core", "files", ".claude", "tooling", "plan-view");
/** A module by its file. Windows refuses a plain path here ("D:\\…" reads as a protocol). */
const load = (file) => import(pathToFileURL(join(PV, file)).href);
const { ROBOTS } = await load("world-sprites.js");
const art = await load("world-art.js");
const model = await load("world-model.js");
const { routesFrom } = await load("world-map.js");
const { createSim } = await load("world-sim.js");
const hud = await load("world-hud.js");
const { paintYardView } = await load("world-yard.js");
const { cutPieces, planOf } = await load("build-blueprint.js");
const { randomBlueprint } = await load("build-library.js");
const voice = await load("world-voice.js");
const { buildOverviewModel } = await load("overview-model.js");
const { buildState } = await load("server.mjs");

const EXAMPLE = join(PV, "example");
const exampleState = await buildState(EXAMPLE, { example: true });
const clone = (value) => JSON.parse(JSON.stringify(value));

function exampleDocs() {
  const files = {};
  for (const rel of ["docs/plan/PLAN.md", "docs/plan/PREREQUISITES.md", "docs/discovery/foundation.md", "docs/constitution/PRD.md", "docs/constitution/Tech.md", "docs/constitution/DB.md"]) {
    const path = join(EXAMPLE, rel);
    files[rel] = existsSync(path) ? readFileSync(path, "utf8") : null;
  }
  for (const dir of readdirSync(join(EXAMPLE, "docs", "plan")).filter((d) => /^M\d+/.test(d)).sort()) {
    const path = join(EXAMPLE, "docs", "plan", dir, "MILESTONE.md");
    files[`docs/plan/${dir}/MILESTONE.md`] = existsSync(path) ? readFileSync(path, "utf8") : null;
  }
  return buildOverviewModel(files);
}
const docsModel = exampleDocs();

// A live-like state: copies in flight, a shared-checkout entry, QA working, a blocked task.
function liveState() {
  const state = clone(exampleState);
  state.example = false;
  const m01 = state.milestones[0];
  const set = (id, patch) => Object.assign(m01.tasks.find((t) => t.id === id), patch);
  set("T001", { status: "DONE" });
  set("T002", { status: "TODO", inFlight: { branch: "shared checkout", worktreePath: null, role: "implementer" } });
  set("T003", { status: "TODO", inFlight: { branch: "shared checkout", worktreePath: null, role: "implementer" } });
  set("T004", { status: "REVIEW", inFlight: { branch: "task/T004", worktreePath: "/x/T004", role: "verifier" } });
  set("T005", { status: "BLOCKED" });
  set("T006", { status: "QA", inFlight: { branch: "task/T006", worktreePath: "/x/T006", role: "landing" }, qaFindings: true });
  state.inFlight = [
    { taskId: "T004", branch: "task/T004", worktreePath: "/x/T004", copyStatus: "REVIEW", role: "verifier", milestone: "M01" },
    { taskId: "T006", branch: "task/T006", worktreePath: "/x/T006", copyStatus: "QA", role: "landing", milestone: "M01" },
    { taskId: "T002", branch: "shared checkout", worktreePath: null, copyStatus: null, role: "implementer", milestone: "M01" },
    { taskId: "T003", branch: "shared checkout", worktreePath: null, copyStatus: null, role: "implementer", milestone: "M01" },
  ];
  m01.qa = { state: "working", runId: "2026-12-21T2100-T001" };
  return state;
}

// ---------------------------------------------------------------- world-sprites

test("every frame of a robot has the robot's size and uses only its colours", () => {
  for (const [key, robot] of Object.entries(ROBOTS)) {
    assert.equal(robot.colors.k, "#16121f", `${key}: k is the outline colour`);
    for (const frame of ["rest", "tap", "blink", "talk", "sip", "work", "work2"]) assert.ok(robot.frames[frame], `${key} has ${frame}`);
    for (const [name, rows] of Object.entries(robot.frames)) {
      assert.equal(rows.length, robot.h, `${key}.${name} height`);
      for (const row of rows) {
        assert.equal(row.length, robot.w, `${key}.${name} width`);
        for (const ch of row) assert.ok(ch === "." || robot.colors[ch], `${key}.${name}: "${ch}" has a colour`);
      }
    }
  }
});

test("each robot's rest frame is the README picture's robot, pixel for pixel", (t) => {
  const svgPath = join(import.meta.dirname, "..", "assets", "campfire.svg");
  if (!existsSync(svgPath)) return t.skip("assets/campfire.svg is not there");
  const svg = readFileSync(svgPath, "utf8");
  const hiddenAtRest = /^(bl|ant|ring|ltalk|rmid|rsip|st)(_|$)/;
  for (const [key, robot] of Object.entries(ROBOTS)) {
    const [ox, oy] = robot.source.origin;
    const translate = { mira: "144,76", bram: "50,122", toma: "192,122", nixie: "96,118", mendel: "238,120" }[key];
    const start = svg.indexOf(`<g transform="translate(${translate}) scale(2)">`);
    assert.ok(start >= 0, `${key}'s group is in the picture`);
    const pixels = new Map();
    const stack = [];
    let depth = 0;
    const tag = /<(\/?)(g|path|rect)\b([^>]*?)(\/?)>/g;
    tag.lastIndex = start;
    for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
      const [, close, name, attrs, self] = m;
      if (name === "g" && close) {
        stack.pop();
        depth -= 1;
        if (depth === 0) break;
        continue;
      }
      if (name === "g") {
        const cls = /class="([^"]+)"/.exec(attrs)?.[1] ?? "";
        stack.push(hiddenAtRest.test(cls));
        depth += 1;
        continue;
      }
      if (stack.some(Boolean) || close) continue;
      const fill = /fill="([^"]+)"/.exec(attrs)[1];
      if (name === "path") {
        for (const [, x, y, w, h] of /d="([^"]+)"/.exec(attrs)[1].matchAll(/M(-?\d+) (-?\d+)h(\d+)v(\d+)h-\d+z/g))
          for (let yy = +y; yy < +y + +h; yy += 1) for (let xx = +x; xx < +x + +w; xx += 1) pixels.set(`${xx},${yy}`, fill);
      } else {
        const n = (a) => Number(new RegExp(`\\b${a}="(-?\\d+)"`).exec(attrs)[1]);
        for (let yy = n("y"); yy < n("y") + n("height"); yy += 1) for (let xx = n("x"); xx < n("x") + n("width"); xx += 1) pixels.set(`${xx},${yy}`, fill);
      }
      void self;
    }
    const drawn = new Map();
    robot.frames.rest.forEach((row, ry) => [...row].forEach((ch, rx) => ch !== "." && drawn.set(`${rx + ox},${ry + oy}`, robot.colors[ch])));
    assert.deepEqual([...drawn].sort(), [...pixels].sort(), `${key}'s rest frame matches the picture`);
  }
});

// ---------------------------------------------------------------- world-art

test("gridSurface paints, blends and exports PNG and SVG", () => {
  const s = art.gridSurface(4, 3);
  s.rect(0, 0, 4, 3, "#16121f");
  s.px(1, 1, "#ffffff");
  s.px(2, 1, "#ff000080");
  assert.equal(s.get(1, 1), "#ffffff");
  assert.equal(s.get(0, 0), "#16121f");
  assert.notEqual(s.get(2, 1), "#16121f");
  s.px(-1, 9, "#ffffff"); // off the surface: ignored
  const png = s.toPNG(2);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer, png.byteOffset);
  assert.equal(view.getUint32(16), 8);
  assert.equal(view.getUint32(20), 6);
  assert.match(s.toSvg({ scale: 3 }), /^<svg [^>]*width="12" height="9"/);
});

test("the pixel fonts draw every printable character and wrap on words", () => {
  for (let c = 32; c < 127; c += 1) {
    const ch = String.fromCharCode(c);
    assert.ok(art.textWidth(ch, "5x7") > 0 || ch === " ", `5x7 has ${JSON.stringify(ch)}`);
  }
  const s = art.gridSurface(200, 60);
  const one = art.text(s, "Rade 2, T004 is yours.", 0, 0, "#ffffff");
  assert.equal(one.lines, 1);
  assert.equal(one.w, art.textWidth("Rade 2, T004 is yours."));
  const wrapped = art.text(s, "Vida, M01 is built. Go break it.", 0, 0, "#ffffff", { maxWidth: 80 });
  assert.ok(wrapped.lines > 1);
  assert.ok(wrapped.w <= 80);
  assert.ok(art.textWidth("T004", "3x5") < art.textWidth("T004", "5x7"));
});

test("the bars, the notes and the district view paint over any plan", () => {
  const world = model.buildWorld(exampleState, docsModel);
  const cut = cutPieces(randomBlueprint(3), planOf(exampleState));
  const view = art.gridSurface(art.VIEW.w, art.VIEW.h);
  const statuses = new Map(exampleState.milestones[0].tasks.map((t, i) => [t.id, art.STATUS_ORDER[i % art.STATUS_ORDER.length]]));
  for (const index of [0, 1, 9]) paintYardView(view, world, index, { statuses, pieces: cut.pieces, placed: (id) => id === "T001", robots: [{ taskId: "T002", robot: "bram" }], cursor: 0, t: 0, demo: true });
  hud.paintHud(view, { title: "Team board", demo: true, waiting: 4, ready: 2, build: { name: "The Whistle", placed: 3, total: 14 }, load: { n: 2, max: 8 }, near: "T004", keys: [["SPACE", "pick up T004"]], view: 3, t: 0 });
  hud.paintNotes(view, [{ text: "Drive onto the marked bay on the right: the crane unloads there.", tone: "tip", age: 1, life: 6 }]);
  hud.paintGuide(view, { x: 9000, y: 40, kind: "piece" }, { x: 0, y: 0 }, 1);
  hud.paintBanner(view, { title: "The hull", sub: "part complete", age: 1, life: 3 }, 1);
  assert.ok(view.toPNG().length > 1000);
});

// ---------------------------------------------------------------- world-model

test("the example plan becomes three yards, an archive and the site of the big build", () => {
  const world = model.buildWorld(exampleState, docsModel);
  assert.equal(world.biome, "neon");
  assert.equal(world.yards.length, 3);
  const [m01, m02, m03] = world.yards;
  assert.equal(m01.lots.length, 14);
  assert.equal(m01.waves, 5);
  assert.equal(m01.lanes.length, 4);
  assert.ok(m02.staked && m03.staked);
  for (const kind of ["charter", "works", "vault", "cornerstone"]) assert.equal(world.things.find((t) => t.kind === kind).state, "built", kind);
  // the site, with its places in the world's own px, where the build and the crane are
  assert.ok(world.site.x > 0 && world.site.x + world.site.w < world.w && world.site.y > 0 && world.site.y + world.site.h < world.h);
  assert.ok(world.site.build.x > world.site.x && world.site.build.x + world.site.build.w < world.site.x + world.site.w);
  assert.ok(world.site.crane.solid.x > world.site.x && world.site.bay.y > world.site.y);
  // lots never overlap, and the owner arrives on open ground
  const lots = m01.lots;
  for (const a of lots) for (const b of lots) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= model.LOT.w || Math.abs(a.y - b.y) >= model.LOT.h, `${a.taskId} and ${b.taskId} overlap`);
  const tile = (x, y) => world.solid[Math.floor(y / model.TILE) * world.tilesW + Math.floor(x / model.TILE)];
  assert.equal(tile(world.spawn.x, world.spawn.y - 1), 0);
  assert.deepEqual(model.buildWorld(exampleState, docsModel), world, "deterministic");
  assert.equal(model.buildWorld(exampleState, docsModel, { biome: "snow" }).biome, "snow");
  assert.equal(model.buildWorld(exampleState, docsModel, { blueprint: { scene: "sand" } }).biome, "sand", "the blueprint's scene");
});

test("no plan is an empty field with the Gate, the road out and Sveta, who names /plan-project", () => {
  for (const state of [{ plan: null, milestones: [], inFlight: [] }, null, {}]) {
    const world = model.buildWorld(state, null);
    assert.ok(world.empty);
    const ways = world.exits.map((exit) => exit.thing);
    assert.deepEqual(world.exits.map((exit) => exit.route).sort(), routesFrom(world.biome).map(({ route }) => route.id).sort(), "the ways out are there before the plan");
    assert.deepEqual(world.things.filter((t) => t.kind !== "busstop" && !ways.includes(t.id)).map((t) => t.kind).sort(), ["gate", "stand", "wayout"]);
    assert.equal(world.yards.length, 0);
    assert.equal(world.site, null, "nothing is being built yet");
    assert.equal(world.parking, null);
    assert.equal(model.nextCommand(state, null).command, "/plan-project");
    const talk = voice.conversation({ type: "robot", robot: "mira" }, world, state, null, { name: "Ana" });
    assert.match(talk.lines.join(" "), /Ana/);
    assert.match(talk.lines.join(" "), /\/plan-project/);
  }
});

test("missing parts never throw", () => {
  const odd = { plan: { title: "X" }, milestones: [{ id: "M01" }, { id: "M02", tasks: [{ id: "T001" }], objectives: null }], inFlight: [{ taskId: "T999", role: "implementer" }, {}] };
  const world = model.buildWorld(odd, { prerequisites: null });
  assert.equal(world.yards.length, 2);
  model.waitingForYou(odd, null);
  model.nextCommand(odd, {});
  for (const thing of world.things) voice.conversation({ type: "thing", id: thing.id }, world, odd, null, {});
  voice.conversation({ type: "lot", taskId: "T001" }, world, odd, null, {});
});

test("robots of one kind at work at once carry numbers, in task-ID order", () => {
  assert.deepEqual([...model.crewNames([{ taskId: "T004", role: "implementer" }])], [["T004", "Rade"]]);
  const names = model.crewNames([
    { taskId: "T006", role: "implementer" },
    { taskId: "T004", role: "implementer" },
    { taskId: "T005", role: "verifier" },
    { taskId: "T010", role: "implementer" },
    { taskId: "T007", role: "landing" },
  ]);
  assert.equal(names.get("T004"), "Rade 1");
  assert.equal(names.get("T006"), "Rade 2");
  assert.equal(names.get("T010"), "Rade 3");
  assert.equal(names.get("T005"), "Toma");
  assert.equal(names.has("T007"), false);
});

test("what waits for the owner comes from the files, in the workflow's order", () => {
  const waiting = model.waitingForYou(exampleState, docsModel);
  assert.ok(waiting.every((w) => w.kind === "prerequisite"));
  assert.equal(waiting.length, docsModel.prerequisites.total - docsModel.prerequisites.provided);
  assert.equal(model.nextCommand(exampleState, docsModel).command, "/plan-project");
  assert.equal(model.nextCommand(exampleState, null).command, "/autopilot M01");
  const live = liveState();
  const kinds = model.waitingForYou(live, docsModel).map((w) => w.kind);
  assert.ok(kinds.includes("blocked"));
  assert.equal(model.nextCommand(live, docsModel).command, "/plan-status");
  const draft = clone(exampleState);
  draft.plan.status = "Draft";
  assert.equal(model.waitingForYou(draft, null)[0].kind, "approve");
  const tour = clone(exampleState);
  for (const task of tour.milestones[0].tasks) task.status = "QA";
  assert.ok(model.waitingForYou(tour, null).some((w) => w.kind === "tour" && w.command === "/qa M01"));
  assert.equal(model.nextCommand(tour, null).command, "/qa M01");
});

// ---------------------------------------------------------------- world-sim

const ALLOWED_EVENTS = new Set(["phase", "summon", "arrive", "built", "verdict-pass", "verdict-fail", "rework-done", "landed", "check-start", "check-look", "check-done", "qa-start", "qa-try", "qa-find", "qa-done", "restart"]);

function runSim(seconds, options) {
  const sim = createSim(exampleState, options);
  const events = [];
  let maxActive = 0;
  let schemaOverlap = false;
  for (let i = 0; i < seconds * 10; i += 1) {
    events.push(...sim.step(0.1));
    const m01 = sim.state.milestones[0];
    const active = sim.state.inFlight.filter((e) => ["implementer", "verifier", "reworker"].includes(e.role)).length;
    maxActive = Math.max(maxActive, active);
    const schemaBusy = sim.state.inFlight.filter((e) => m01.tasks.find((t) => t.id === e.taskId)?.schemaChange).length;
    if (schemaBusy > 1) schemaOverlap = true;
  }
  return { sim, events, maxActive, schemaOverlap };
}

test("the Demo follows the crew's rules and loops", () => {
  const { sim, events, maxActive, schemaOverlap } = runSim(500, { agents: 10, seed: 7 });
  for (const e of events) assert.ok(ALLOWED_EVENTS.has(e.type), e.type);
  const count = (type) => events.filter((e) => e.type === type).length;
  assert.ok(count("restart") >= 1, "a run ends and starts over");
  assert.equal(count("qa-find"), count("qa-start"), "one QA finding per milestone check");
  assert.ok(count("check-start") >= 1);
  assert.ok(maxActive <= 10 && maxActive >= 2, `agents at once: ${maxActive}`);
  assert.equal(schemaOverlap, false, "one schema task at a time");
  for (const task of sim.state.milestones[0].tasks) assert.ok(["TODO", "REVIEW", "REWORK", "QA", "DONE"].includes(task.status));
  assert.equal(exampleState.milestones[0].tasks[0].status, "TODO", "the input state is not touched");
  // every summon names its robot, and two Brams at once are numbered
  const summons = events.filter((e) => e.type === "summon");
  assert.ok(summons.every((e) => e.name));
  assert.ok(summons.some((e) => /^Rade \d+$/.test(e.name)));
});

test("the Demo is repeatable for a seed and respects the agent limit", () => {
  const a = runSim(60, { agents: 2, seed: 3 });
  const b = runSim(60, { agents: 2, seed: 3 });
  assert.deepEqual(a.events, b.events);
  assert.ok(a.maxActive <= 2);
  const sim = createSim(exampleState, { agents: 1, seed: 1 });
  sim.setAgents(4);
  for (let i = 0; i < 200; i += 1) sim.step(0.1);
  assert.ok(sim.state.inFlight.length <= 6);
  assert.ok(sim.state.sim.tasks.T001);
});

test("a dependency is met only when the task it names is built and committed", () => {
  const sim = createSim(exampleState, { agents: 30, seed: 5 });
  const m01 = sim.state.milestones[0];
  const deps = new Map(m01.tasks.map((t) => [t.id, m01.edges.filter((e) => e.to === t.id).map((e) => e.from)]));
  for (let i = 0; i < 3000; i += 1) {
    const events = sim.step(0.1);
    for (const e of events) if (e.type === "phase" && e.phase === "BUILDING")
      for (const dep of deps.get(e.taskId)) assert.ok(["COMMITTED", "QA", "DONE"].includes(sim.state.sim.tasks[dep].phase), `${e.taskId} started before ${dep}`);
  }
});

// ---------------------------------------------------------------- world-voice

test("the crew's lines keep the crew's rules", () => {
  assert.equal(voice.roleToRobot("implementer"), "bram");
  assert.equal(voice.roleToRobot("verifier"), "toma");
  assert.equal(voice.roleToRobot("reworker"), "mendel");
  assert.equal(voice.roleToRobot("qa"), "nixie");
  assert.equal(voice.roleToRobot("orchestrator"), "mira");
  // only Sveta says "you" to the owner
  for (const [who, table] of Object.entries(voice.LINES)) {
    if (who === "mira") continue;
    for (const [situation, variants] of Object.entries(table)) for (const v of variants) assert.doesNotMatch(v, /\byou\b/i, `${who}.${situation}: ${v}`);
  }
  assert.equal(voice.summonLine("bram", { name: "Rade 2", task: "T004" }), "Rade 2, T004 is yours.");
  assert.equal(voice.summonLine("toma", { name: "Toma", task: "T003" }), "Toma, T003.");
  assert.equal(voice.summonLine("mendel", { name: "Spasa 3", task: "T007" }), "Spasa 3, T007 is back.");
  assert.equal(voice.summonLine("nixie", { name: "Vida", m: "M01" }), "Vida, M01 is built. Go break it.");
  // the fixed words, with the ID and the status in the first 40 characters
  const shown = [
    voice.line("bram", "built", { task: "T004" }),
    voice.line("bram", "blocked", { task: "T014" }),
    voice.line("toma", "verdict-pass", { task: "T004" }),
    voice.line("toma", "verdict-fail", { task: "T007", demo: true, k: 3 }),
    voice.line("mendel", "mended", { task: "T007" }),
    voice.line("nixie", "found", { task: "T009" }),
    voice.line("nixie", "qa-done", { m: "M02" }),
  ];
  assert.match(shown[0], /^Built\. T004/);
  assert.match(shown[1], /^Stuck\. T014/);
  assert.match(shown[2], /^T004: seen/);
  assert.match(shown[3], /^T007: AC3 seen failing/);
  assert.match(shown[4], /^T007: mended/);
  assert.match(shown[5], /T009/);
  assert.match(shown[6], /Boring\. Good boring\./);
  for (const text of shown) assert.ok(/[TM]\d{2,}/.test(text.slice(0, 40)), `ID in the first 40: ${text}`);
  assert.equal(voice.line("toma", "idle", { seed: "x" }), voice.line("toma", "idle", { seed: "x" }), "deterministic");
  assert.equal(voice.line("mira", "clean", {}), "Mir.");
});

test("every robot, building and lot can be talked to, and every talk ends with Ask in Claude Code", () => {
  const live = liveState();
  const world = model.buildWorld(live, docsModel);
  const targets = [
    { type: "robot", robot: "mira" },
    { type: "robot", robot: "mira", topic: "waiting" },
    { type: "robot", robot: "mira", topic: "crew" },
    { type: "robot", robot: "bram", taskId: "T002", name: "Rade 1" },
    { type: "robot", robot: "bram", taskId: "T002", topic: "needs" },
    { type: "robot", robot: "toma", taskId: "T004", topic: "waits" },
    { type: "robot", robot: "mendel" },
    { type: "robot", robot: "nixie", milestoneId: "M01" },
    { type: "robot", robot: "toma", topic: "who" },
    { type: "lot", taskId: "T005" },
    ...world.things.filter((t) => t.kind !== "busstop").map((t) => ({ type: "thing", id: t.id })),
  ];
  for (const target of targets) {
    const talk = voice.conversation(target, world, live, docsModel, { name: "Ana" }, { realState: live });
    assert.ok(talk.lines.length && talk.lines.every((l) => l.length > 0), JSON.stringify(target));
    assert.ok(talk.lines.every((l) => l.length <= 200), `${JSON.stringify(target)}: a page fits the box`);
    const labels = talk.options.map((o) => o.label);
    assert.deepEqual(labels.slice(-2), ["Ask in Claude Code", "Bye"]);
    const ask = talk.options.find((o) => o.action === "ask");
    assert.ok(ask.prompt && /can't hear Claude Code/.test(ask.note));
  }
  // what belongs to the town and not to the plan only knows the way: the bus stop, and everything on a visit
  const away = model.buildWorld(live, docsModel, { biome: "sand", visit: true });
  for (const [there, kind] of [[world, "busstop"], [away, "busstop"], [away, "gate"], [away, "plotsign"]]) {
    const talk = voice.conversation({ type: "thing", id: there.things.find((t) => t.kind === kind).id }, there, live, docsModel, { name: "Ana" }, { realState: live });
    assert.deepEqual(talk.options.map((o) => [o.label, o.action]), [["Where to?", "places"], ["Bye", "bye"]], kind);
    assert.ok(talk.lines.length && talk.lines.every((l) => l.length > 0 && l.length <= 200), kind);
  }
  const blocked = voice.conversation({ type: "lot", taskId: "T005" }, world, live, docsModel, {});
  assert.equal(blocked.options.find((o) => o.action === "ask").prompt, "Explain why T005 is blocked and what I need to do");
  const mira = voice.conversation({ type: "robot", robot: "mira" }, world, live, docsModel, { name: "Ana" });
  assert.match(mira.lines[0], /^Welcome, Ana\. \d+ things need you\./);
});

test("the world's files never name the product's old name", () => {
  for (const file of readdirSync(PV).filter((f) => f.startsWith("world"))) assert.doesNotMatch(readFileSync(join(PV, file), "utf8"), /specpilot/i, file);
});

test("Cyrillic is written in Latin letters, and capitals keep their marks", async () => {
  const art = await import(join(PV, "world-art.js"));
  assert.deepEqual(art.wrapText("Љубав и Њива: ЏЕП, Ђорђе, Чашa"), ["Ljubav i Njiva: DŽEP, Đorđe, Čaša"]);
  assert.deepEqual(art.wrapText("ЉУБАВ"), ["LJUBAV"]);
  const drawn = (word) => {
    const s = art.gridSurface(40, 12);
    art.text(s, word, 1, 1, "#ffffff");
    return JSON.stringify(Array.from({ length: 480 }, (_, i) => Boolean(s.get(i % 40, Math.floor(i / 40)))));
  };
  for (const [marked, plain] of [["Č", "C"], ["Ć", "C"], ["Š", "S"], ["Ž", "Z"], ["Đ", "D"], ["Č", "Ć"]]) assert.notEqual(drawn(marked), drawn(plain), marked);
});

test("a bubble stays on the screen as long as its speaker does", async () => {
  const art = await import(join(PV, "world-art.js"));
  const s = art.gridSurface(480, 270);
  const within = { x: 4, y: 24, w: 472 };
  const words = "Two things need you before the second milestone can start.";
  const right = art.paintBubble(s, 470, 120, words, "#fff1a8", { within });
  assert.ok(right.x + right.w <= 476);
  assert.ok(art.paintBubble(s, 14, 30, words, "#fff1a8", { within }).x >= 4);
  assert.ok(art.paintBubble(s, 200, 30, words, "#fff1a8", { within }).y >= 24);
});

test("one thing needs you, two things need you", async () => {
  const { line } = await import(join(PV, "world-voice.js"));
  assert.match(line("mira", "welcome-waiting", { owner: "Ana", count: "1 thing" }), /1 thing needs you/);
  assert.match(line("mira", "welcome-waiting", { owner: "Ana", count: "2 things" }), /2 things need you/);
});
