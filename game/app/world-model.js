// Loxper world: the plan → the map. Pure: no DOM, no network; deterministic for the same input. Never throws on
// missing parts: a project without a plan is an empty field with the Gate and Sveta.

import { TILE, LOT, SITE, THING_SIZES, BIOME_NAMES } from "./city-kit.js";
import { planCity, planClearing } from "./city-plan.js";
import { THING_OF_ROUTE, routeOf, verbOf } from "./world-map.js";
import { hashString } from "./world-art.js";
import { landmarks } from "./folk-day.js";

export { TILE, LOT };

// The robot that does each role's work (the role words are the server's and /autopilot's).
export const ROBOT_BY_ROLE = { orchestrator: "mira", implementer: "bram", verifier: "toma", reworker: "mendel", qa: "nixie" };
export const WORKER_ROLES = ["implementer", "verifier", "reworker"];

// What a task shows: the server has no "being built"; a task in flight whose file still says TODO is being built.
export function displayStatus(task) {
  if (!task) return "TODO";
  return task.inFlight && task.status === "TODO" ? "BUILDING" : task.status ?? "TODO";
}

const firstWord = (text) => String(text ?? "").trim().split(/[\s(]/)[0].toLowerCase();

export function milestoneStage(milestone) {
  const word = firstWord(milestone?.status);
  if (word === "done") return "done";
  if (word === "verified") return "verified";
  if (word === "approved") return "approved";
  return "draft";
}

const CREW_NAME = { bram: "Rade", toma: "Toma", mendel: "Spasa", nixie: "Vida", mira: "Sveta" };

// taskId → "Rade" | "Rade 2": numbers (plain, not Roman) only when two or more of a kind work at once, in task-ID order.
export function crewNames(inFlight = []) {
  const byRobot = new Map();
  for (const entry of inFlight ?? []) {
    const robot = ROBOT_BY_ROLE[entry?.role];
    if (!robot || !entry.taskId) continue;
    if (!byRobot.has(robot)) byRobot.set(robot, new Set());
    byRobot.get(robot).add(entry.taskId);
  }
  const names = new Map();
  for (const [robot, tasks] of byRobot) {
    const sorted = [...tasks].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    sorted.forEach((taskId, index) => names.set(taskId, sorted.length > 1 ? `${CREW_NAME[robot]} ${index + 1}` : CREW_NAME[robot]));
  }
  return names;
}

// ---------------------------------------------------------------- what waits for the owner

const plain = (text) => String(text ?? "").replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();
const planStatusWord = (state) => firstWord(state?.plan?.status);

export function waitingForYou(state, docsModel) {
  const out = [];
  const plan = state?.plan;
  if (plan && planStatusWord(state) !== "approved") {
    out.push({ id: "plan", kind: "approve", who: "mira", ref: "docs/plan/PLAN.md", text: `The plan is ${plan.status ? plain(plan.status).toLowerCase() : "not approved yet"}: read it and approve it.`, command: "/plan-project" });
  }
  const prerequisites = docsModel?.prerequisites;
  if (prerequisites) {
    const startNow = new Set((prerequisites.startNow ?? []).filter((item) => !item.provided).map((item) => item.id));
    const open = (prerequisites.items ?? []).filter((item) => !item.provided);
    open.sort((a, b) => (startNow.has(b.id) ? 1 : 0) - (startNow.has(a.id) ? 1 : 0));
    for (const item of open) {
      out.push({
        id: `prerequisite:${item.id}`,
        kind: "prerequisite",
        who: "checkpoint",
        ref: item.id,
        text: `${item.id} ${plain(item.name)}${item.neededBy ? `, needed by ${plain(item.neededBy)}` : ""}${startNow.has(item.id) ? " (start now)" : ""}.`,
        command: "/plan-project",
      });
    }
  }
  for (const milestone of state?.milestones ?? []) {
    if (milestone.tasks?.length && milestoneStage(milestone) === "draft" && planStatusWord(state) === "approved") {
      out.push({ id: `approve:${milestone.id}`, kind: "approve", who: `yardsign:${milestone.id}`, ref: milestone.id, text: `${milestone.id} ${plain(milestone.title)} has tasks and waits for your approval.`, command: `/plan-milestone ${milestone.id}` });
    }
    for (const task of milestone.tasks ?? []) {
      if (task.status !== "BLOCKED") continue;
      out.push({ id: `blocked:${task.id}`, kind: "blocked", who: `lot:${task.id}`, ref: task.id, text: `${task.id} is blocked: ${plain(task.title)}.`, command: `Explain why ${task.id} is blocked and what I need to do` });
    }
    const tasks = milestone.tasks ?? [];
    if (tasks.length && tasks.every((task) => task.status === "QA" || task.status === "DONE") && tasks.some((task) => task.status === "QA")) {
      const count = tasks.filter((task) => task.status === "QA").length;
      out.push({ id: `tour:${milestone.id}`, kind: "tour", who: "nixie", ref: milestone.id, text: `${milestone.id} is built and checked: ${count} task${count === 1 ? "" : "s"} wait for your tour.`, command: `/qa ${milestone.id}` });
    }
  }
  return out;
}

// The one next command, in the workflow's order (the same stages as /plan-status).
export function nextCommand(state, docsModel) {
  const plan = state?.plan;
  if (!plan) return { command: "/plan-project", why: "There is no plan yet. Tell the planner what you want to build, in your own words." };
  if (planStatusWord(state) !== "approved") return { command: "/plan-project", why: `The plan is ${plain(plan.status ?? "a draft").toLowerCase()}. The planner picks up where it stopped and asks for your approval.` };
  const blocked = (state.milestones ?? []).flatMap((m) => m.tasks ?? []).find((task) => task.status === "BLOCKED");
  if (blocked) return { command: "/plan-status", why: `${blocked.id} is blocked and only you can clear it. /plan-status names what it needs.` };
  const prerequisites = docsModel?.prerequisites;
  if (prerequisites && prerequisites.total > prerequisites.provided) {
    const open = prerequisites.total - prerequisites.provided;
    return { command: "/plan-project", why: `${open} prerequisite${open === 1 ? " is" : "s are"} still open. The Prepare step collects ${open === 1 ? "it" : "them"} before any building starts.` };
  }
  for (const milestone of state.milestones ?? []) {
    const stage = milestoneStage(milestone);
    if (stage === "done") continue;
    const tasks = milestone.tasks ?? [];
    if (!tasks.length || stage === "draft") return { command: `/plan-milestone ${milestone.id}`, why: `${milestone.id} ${plain(milestone.title)} has no approved tasks yet.` };
    if (tasks.some((task) => ["TODO", "REVIEW", "REWORK"].includes(task.status))) return { command: `/autopilot ${milestone.id}`, why: `${milestone.id} has tasks to build or check. Autopilot runs them, every ready task at once.` };
    if (tasks.some((task) => task.status === "QA")) return { command: `/qa ${milestone.id}`, why: `${milestone.id} is built and checked. Your tour is the last step.` };
  }
  return { command: "/plan-status", why: "Every milestone is done. /plan-status shows the whole project." };
}

// ---------------------------------------------------------------- the layout

export const seedOf = (state, docsModel) => hashString(String(state?.plan?.title ?? docsModel?.project ?? "Your project"));

// The environment a project has by itself, before its owner chooses one: the blueprint's scene, or picked by its title.
export function ownPlace(state, docsModel, blueprint) {
  if (BIOME_NAMES.includes(blueprint?.scene)) return blueprint.scene;
  return state?.example ? "neon" : BIOME_NAMES[seedOf(state, docsModel) % BIOME_NAMES.length];
}

// A milestone's lanes: its objectives with their tasks, then whatever belongs to none. A task has one workshop, so it's
// in one lane only, even when a file lists it twice.
function lanesOf(milestone) {
  const tasks = milestone.tasks ?? [];
  if (milestone.mode !== "full" || !milestone.objectives?.length) return tasks.length ? [{ id: null, key: `${milestone.id}/-`, title: milestone.title ?? milestone.id, tasks }] : [];
  const lanes = new Map();
  const placed = new Set();
  for (const objective of milestone.objectives) {
    const key = objective.key ?? `${milestone.id}/${objective.id}`;
    const ids = new Set(objective.taskIds ?? []);
    const own = tasks.filter((task) => !placed.has(task) && (ids.has(task.id) || task.objective === objective.id));
    for (const task of own) placed.add(task);
    if (lanes.has(key)) lanes.get(key).tasks.push(...own);
    else lanes.set(key, { id: objective.id, key, title: objective.title ?? objective.id, tasks: own });
  }
  const loose = tasks.filter((task) => !placed.has(task));
  if (loose.length) lanes.set("-", { id: null, key: `${milestone.id}/-`, title: "No objective", tasks: loose });
  return [...lanes.values()];
}

// What the city's planner needs to know of a milestone: its lanes (one street or court each) and their tasks. One
// without tasks is staked out with a few empty plots, along the same streets its tasks will get.
function districtOf(milestone) {
  const tasks = milestone.tasks ?? [];
  if (tasks.length) return { id: milestone.id, staked: false, lanes: lanesOf(milestone).filter((lane) => lane.tasks.length).map((lane) => ({ id: lane.id, key: lane.key, tasks: lane.tasks.map((task) => ({ id: task.id, wave: task.wave ?? 1 })) })) };
  const objectives = milestone.mode === "light" ? [] : (milestone.objectives ?? []).slice(0, 4);
  const lanes = objectives.length ? objectives.map((o) => ({ id: o.id, key: o.key ?? `${milestone.id}/${o.id}`, tasks: [], plots: objectives.length > 2 ? 2 : 3 })) : [{ id: null, key: `${milestone.id}/-`, tasks: [], plots: 4 }];
  return { id: milestone.id, staked: true, lanes };
}

function thing(kind, at, extra = {}) {
  const size = THING_SIZES[kind];
  return { id: extra.id ?? kind, kind, x: at.x, y: at.y, w: size.w, h: size.h, state: extra.state ?? null, title: extra.title ?? kind, ref: extra.ref ?? null, extra: extra.extra ?? {}, solids: size.solids };
}

// The site's places (city-kit's SITE), in this world's px.
function siteAt({ x, y }) {
  const move = (at) => (at.solid ? { ...at, x: at.x + x, y: at.y + y, solid: move(at.solid) } : { ...at, x: at.x + x, y: at.y + y });
  const out = {};
  for (const [name, at] of Object.entries(SITE)) out[name] = Array.isArray(at) ? at.map(move) : typeof at === "object" ? move(at) : at;
  return { ...out, x, y };
}

const STAGE_LABEL = { draft: "DRAFT", approved: "APPROVED", verified: "VERIFIED", done: "DONE" };

// state and docs → the world (the contract is in notes/game.md). blueprint: the project's build; only its scene matters
// here, it says which environment the city is. visit: the owner only looks round there, so it's a town without the
// project: no site, no crew, no districts (site and stand are null).
export function buildWorld(state, docsModel, { seed = null, biome = null, blueprint = null, visit = false } = {}) {
  const plan = state?.plan ?? null;
  const milestones = visit ? [] : (Array.isArray(state?.milestones) ? state.milestones : []).filter((m) => m && m.id != null);
  const model = docsModel ?? {};
  const worldSeed = seed ?? seedOf(state, model);
  const biomeName = BIOME_NAMES.includes(biome) ? biome : ownPlace(state, model, blueprint);
  const planned = Boolean(plan) || (state?.milestones ?? []).length > 0; // there's something to build, here or (on a visit) at home
  const empty = !visit && !planned;
  const city = visit ? planCity({ seed: worldSeed, biome: biomeName, visit }) : empty ? planClearing({ seed: worldSeed, biome: biomeName }) : planCity({ seed: worldSeed, biome: biomeName, milestones: milestones.map(districtOf), archive: Boolean(plan || model.prd || model.tech || model.db || model.foundation) });
  const place = (kind) => city.things.find((t) => t.kind === kind);
  const things = [];

  // around the entrance: the Gate and Sveta always; the rest once there is a plan
  const waiting = waitingForYou({ ...state, milestones }, model);
  const live = (state?.inFlight ?? []).length > 0 || milestones.some((m) => m.qa?.state === "working");
  things.push(thing("gate", place("gate"), { title: "The Gate" }), thing("wayout", place("wayout"), { title: "The signpost" }));
  city.things.filter((t) => t.kind === "busstop").forEach((at, k) => things.push(thing("busstop", at, { id: k ? `busstop:${k + 1}` : "busstop", title: "The bus stop" })));
  const exits = (city.exits ?? []).map((exit) => {
    const route = routeOf(exit.route);
    const { name, kind } = route;
    return { ...exit, kind, name, verb: verbOf(route, biomeName), thing: `exit:${exit.route}` };
  });
  // the ways to the other places, each with what stands where it begins
  for (const exit of exits) things.push(thing(THING_OF_ROUTE[exit.kind], exit.at, { id: exit.thing, title: exit.name, state: exit.kind, extra: { route: exit.route, to: exit.to, side: exit.side } }));
  for (const [kind, title] of [["worksign", "The monument"], ["materials", "Building materials"]]) city.things.filter((t) => t.kind === kind).forEach((at, index) => things.push(thing(kind, at, { id: `${kind}:${index + 1}`, title, extra: { site: index } })));
  if (visit) things.push(thing("plotsign", place("plotsign"), { title: "A free plot" }));
  else things.push(thing("stand", place("stand"), { title: "Sveta's stand", state: live ? "conducting" : "idle" }));
  if (!empty && !visit) {
    const prerequisites = model.prerequisites;
    const pieces = model.foundation?.pieces?.length || model.tech?.stack?.length || 0;
    things.push(
      thing("plantable", place("plantable"), { title: "Plan table", ref: "docs/plan/PLAN.md", state: !plan ? "none" : planStatusWord(state) === "approved" ? "approved" : "draft" }),
      thing("board", place("board"), { title: "Notice board", state: waiting.length }),
      thing("checkpoint", place("checkpoint"), { title: "Checkpoint (prerequisites)", ref: "docs/plan/PREREQUISITES.md", state: !prerequisites ? "none" : prerequisites.total > prerequisites.provided ? "waiting" : "ticked", extra: prerequisites ? { count: { provided: prerequisites.provided, total: prerequisites.total } } : {} }),
      thing("depot", place("depot"), { title: "Depot (technology)", state: pieces, ref: "docs/constitution/Tech.md" }),
      thing("dock", place("dock"), { title: "The dock" }),
    );
  }

  // the archive: the constitution and the foundation, as buildings (staked until written)
  for (const [kind, title, ref, built] of [
    ["charter", "Charter (PRD)", "docs/constitution/PRD.md", Boolean(model.prd)],
    ["works", "Works (Tech)", "docs/constitution/Tech.md", Boolean(model.tech?.stack?.length)],
    ["vault", "Vault (DB)", "docs/constitution/DB.md", Boolean(model.db?.tables?.length || model.db?.diagram)],
    ["cornerstone", "Cornerstone (foundation)", "docs/discovery/foundation.md", Boolean(model.foundation)],
  ]) if (place(kind)) things.push(thing(kind, place(kind), { title, ref, state: built ? "built" : "staked" }));

  // the districts and their signs
  const laneTitles = new Map();
  const signs = city.things.filter((t) => t.kind === "yardsign");
  const yards = city.districts.map((district, index) => {
    const m = milestones[district.index];
    const stage = milestoneStage(m);
    const known = lanesOf(m);
    const sign = signs[index];
    things.push(thing("yardsign", sign, { id: `yardsign:${m.id}`, title: `${m.id} ${m.title ?? ""}`.trim(), ref: m.id, state: stage, extra: { id: m.id, label: STAGE_LABEL[stage] } }));
    const yard = {
      milestoneId: m.id,
      title: m.title ?? m.id,
      status: m.status ?? null,
      stage,
      mode: m.mode ?? "full",
      rect: district.rect,
      sign: { x: sign.x, y: sign.y },
      entrance: district.entrance,
      staked: district.staked,
      waves: Math.max(1, ...(m.tasks ?? []).map((task) => task.wave ?? 1)),
      lanes: [],
      lots: [],
      plots: [],
    };
    if (district.staked) {
      yard.plots = district.lots.map((lot) => ({ x: lot.x, y: lot.y, w: LOT.w, h: LOT.h }));
      return yard;
    }
    const rowOf = new Map();
    for (const lane of known) {
      const at = district.lanes.find((d) => d.key === lane.key);
      if (!at) continue; // an objective without tasks has no street yet
      laneTitles.set(lane.key, lane.title);
      // its place among the lane's tasks of the same wave: view 2 draws a lane as waves (across) and rows (down)
      const perWave = new Map();
      for (const lot of district.lots) if (lot.laneKey === lane.key) {
        rowOf.set(lot.taskId, perWave.get(lot.wave) ?? 0);
        perWave.set(lot.wave, rowOf.get(lot.taskId) + 1);
      }
      yard.lanes.push({ id: lane.id, key: lane.key, title: lane.title, x: at.x, y: at.y, w: at.w, h: at.h, rows: Math.max(1, ...perWave.values()), taskIds: lane.tasks.map((task) => task.id) });
      if (yard.mode === "full" && lane.id) things.push(thing("lanesign", { x: at.sign.x, y: at.sign.y + 8 }, { id: `lanesign:${lane.key}`, title: `${lane.key} ${lane.title}`, ref: lane.key, extra: { id: lane.id } }));
    }
    yard.lots = district.lots.map((lot) => ({ taskId: lot.taskId, x: lot.x, y: lot.y, wave: lot.wave, lane: lot.lane, laneKey: lot.laneKey, row: rowOf.get(lot.taskId) ?? 0, seed: lot.seed }));
    return yard;
  });

  const stand = visit ? null : { x: place("stand").x + 32, y: place("stand").y + 22 };
  const dock = visit ? {} : { mira: stand };
  if (place("dock")) ["bram", "toma", "nixie", "mendel"].forEach((robot, index) => (dock[robot] = { x: place("dock").x + 14 + index * 20, y: place("dock").y + 41 }));

  const world = {
    seed: worldSeed,
    biome: biomeName,
    empty,
    planned,
    visit,
    tilesW: city.tilesW,
    tilesH: city.tilesH,
    w: city.tilesW * TILE,
    h: city.tilesH * TILE,
    spawn: city.spawn,
    solid: city.solid,
    surface: city.surface,
    streets: city.streets.map(({ laneKey, ...street }) => ({ ...street, name: laneKey ? laneTitles.get(laneKey) ?? null : street.name })),
    props: city.props,
    buildings: city.buildings,
    site: city.site ? siteAt(city.site) : null,
    parking: city.parking,
    wayout: city.wayout,
    plot: city.plot,
    mask: city.mask ?? null,
    sea: city.sea ?? null,
    high: city.high ?? null, // how high each tile lies (the terraces of a mountain)
    exits,
    drive: city.drive ?? { nodes: [], edges: [] },
    stops: city.stops ?? [],
    spots: city.spots ?? [],
    habitats: city.habitats ?? [],
    rides: city.rides ?? [],
    worksites: city.worksites ?? [],
    things,
    yards,
    dock,
    stand,
    roads: [city.strip],
    signature: worldSignature(state, model),
  };
  nameTheirPubs(world);
  return world;
}

// Where the lights are on late and people go in the evening, it says so over the door; and the light at four is the baker's.
const PUBS = { meadow: ["INN", "PUB", "WINE"], sand: ["TEA"], snow: ["INN", "SOUP", "COCOA"], rust: ["PUB", "BAR"], harbor: ["RUM", "PUB", "CAFE"], orbit: ["CAFE", "BAR"], cave: ["SOUP", "PUB"] };
const BAKERS = { meadow: "BAKERY", snow: "BREAD", harbor: "BAKERY", rust: "BREAD" };
function nameTheirPubs(world) {
  const { pubs, bakery } = landmarks(world);
  const signs = PUBS[world.biome];
  if (signs) pubs.forEach((pub, k) => (pub.sign = signs[k % signs.length]));
  if (bakery && BAKERS[world.biome]) bakery.sign = BAKERS[world.biome];
}

// Whether a round body can't stand here. The mask has cells of 4 px, so a wall stops whoever walks where it is seen to
// stand; a world without one (a test's) goes by whole tiles.
const CELL = 4;
export function blockedAt(world, x, y) {
  if (!world) return true;
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return true;
  if (world.mask) return world.mask[Math.floor(y / CELL) * world.tilesW * (TILE / CELL) + Math.floor(x / CELL)] === 1;
  return Boolean(world.solid[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)]);
}
// Where a boat can't go: anything but open water.
export const noBoatAt = (world, x, y) => !world?.sea || x < 0 || y < 0 || x >= world.w || y >= world.h || world.sea[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)] !== 1;

// What decides the layout and the signs (the environment asked for and the blueprint's come on top): when this changes
// between two polls, the map is rebuilt.
export function worldSignature(state, docsModel) {
  return JSON.stringify([
    Boolean(state?.plan),
    state?.plan?.status ?? null,
    (state?.milestones ?? []).filter(Boolean).map((m) => [m.id, m.title, m.status, m.mode, (m.objectives ?? []).map((o) => [o.id, o.title, (o.taskIds ?? []).join()]), (m.tasks ?? []).map((t) => [t.id, t.wave, t.objective, t.kind, t.title])]),
    Boolean(docsModel?.prd),
    Boolean(docsModel?.tech?.stack?.length),
    Boolean(docsModel?.db),
    Boolean(docsModel?.foundation),
    docsModel?.prerequisites ? [docsModel.prerequisites.provided, docsModel.prerequisites.total] : null,
    (docsModel?.foundation?.pieces?.length ?? 0) || (docsModel?.tech?.stack?.length ?? 0),
    state?.plan?.title ?? docsModel?.project ?? null, // the city's seed, and its environment
    Boolean(state?.example),
  ]);
}

// Where a robot works on a workshop's piece (to the left of the bench, facing it), where a second one waits, and where
// whoever looks at it stands (in front; also where the owner picks the piece up).
export const workSpot = (lot) => ({ x: lot.x + LOT.work.x, y: lot.y + LOT.work.y });
export const waitSpot = (lot) => ({ x: lot.x + LOT.wait.x, y: lot.y + LOT.wait.y });
export const lookSpot = (lot) => ({ x: lot.x + LOT.look.x, y: lot.y + LOT.look.y });

export function findLot(world, taskId) {
  for (const yard of world?.yards ?? []) for (const lot of yard.lots) if (lot.taskId === taskId) return { yard, lot };
  return null;
}

export function findTask(state, taskId) {
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) if (task.id === taskId) return { milestone, task };
  return null;
}

// Done / total for a milestone, an objective's lane or the whole plan.
export function progressOf(tasks) {
  const list = tasks ?? [];
  const finished = list.filter((task) => task.status === "DONE" || task.status === "QA").length;
  return { done: finished, total: list.length };
}
