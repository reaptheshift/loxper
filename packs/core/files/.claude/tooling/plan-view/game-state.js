// Loxper world: the rules of the game. Who holds which piece, what may go where, what is saved. Pure: no DOM, no
// network. A save is a plain object the page changes through these functions only; the plan always wins over it:
// reconcile() takes back whatever the plan no longer supports.
//
// A piece is in exactly one place: at its workshop (once its task is finished), in the owner's hands, on the trailer,
// on the ground where it was put down, or on the build.

import { SITE, TRAILER_CAPACITY, PERSON } from "./city-kit.js";
import { MORNING } from "./world-day.js";

export const SNAP = 26; // px between the carried piece and its place on the build
export const CARRY_MAX = 64; // a bigger piece is carried drawn smaller
export const DROP = 4; // px: a piece is put down this far in front of the feet
export const REACH = 26; // px from the owner's feet to a piece on the ground

export function newSave() {
  return { version: 1, placed: {}, hand: null, trailer: [], ground: {}, vehicles: null, player: null, site: null, seen: {}, clock: MORNING, rev: 0 };
}

const isPoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const point = (p) => ({ x: p.x, y: p.y, ...(Number.isInteger(p.dir) ? { dir: p.dir } : {}) });
const isId = (id) => typeof id === "string" && /^T\d{1,6}$/.test(id);

// Anything → a sound save: unknown fields go, a piece named in two places stays only in the first.
export function readSave(value) {
  const save = newSave();
  if (!value || typeof value !== "object") return save;
  const taken = new Set();
  const take = (id) => isId(id) && !taken.has(id) && Boolean(taken.add(id));
  for (const id of Object.keys(value.placed ?? {})) if (take(id)) save.placed[id] = typeof value.placed[id] === "string" ? value.placed[id] : "";
  if (take(value.hand)) save.hand = value.hand;
  if (Array.isArray(value.trailer)) for (const id of value.trailer) if (save.trailer.length < TRAILER_CAPACITY && take(id)) save.trailer.push(id);
  for (const [id, at] of Object.entries(value.ground ?? {})) if (isPoint(at) && take(id)) save.ground[id] = point(at);
  if (isPoint(value.player)) save.player = point(value.player);
  if (isPoint(value.site)) save.site = { x: value.site.x, y: value.site.y };
  if (isPoint(value.vehicles?.bike) && isPoint(value.vehicles?.hauler)) save.vehicles = { bike: point(value.vehicles.bike), hauler: point(value.vehicles.hauler) };
  if (Number.isFinite(value.clock) && value.clock >= 0) save.clock = value.clock;
  if (Number.isInteger(value.rev) && value.rev > 0) save.rev = value.rev; // the server counts saves, see saveNow
  if (value.seen && typeof value.seen === "object") for (const key of Object.keys(value.seen).slice(0, 200)) if (value.seen[key] === true) save.seen[key.slice(0, 80)] = true;
  return save;
}

// The city grows with the plan, also to the west and north, so every saved position is only good together with where the
// build site was: `save.site`. When the site has moved, everything saved moves with it. free(x, y): can somebody stand there?
export function moveWithCity(save, site, free = () => true) {
  if (!site) return save;
  if (!save.site) {
    save.player = null; // saved before there was a city
    save.vehicles = null;
  } else {
    const dx = site.x - save.site.x;
    const dy = site.y - save.site.y;
    if (dx || dy) for (const at of [save.player, save.vehicles?.bike, save.vehicles?.hauler, ...Object.values(save.ground)]) if (at) {
      at.x += dx;
      at.y += dy;
    }
    // A piece that would now lie under a house is back at its workshop.
    for (const [id, at] of Object.entries(save.ground)) if (!free(at.x, at.y - DROP)) delete save.ground[id];
  }
  save.site = { x: site.x, y: site.y };
  return save;
}

// A visit to another place (another city): the save forgets where things are, and gives that back for bringBack().
export function setAside(save) {
  const { player, vehicles, ground, site } = save;
  Object.assign(save, { player: null, vehicles: null, ground: {}, site: null });
  return { player, vehicles, ground, site };
}

// Home again: everything stands where it was left. A piece put down on the visit is at its workshop; one that has since
// been picked up, loaded or placed stays where it went.
export function bringBack(save, places) {
  save.ground = {};
  const ground = Object.fromEntries(Object.entries(places.ground).filter(([id]) => whereIs(save, id) === "bench"));
  return Object.assign(save, { player: places.player, vehicles: places.vehicles, ground, site: places.site });
}

// Really finished: verified, and nobody is working on it or landing it any more.
export const pieceReady = (task) => Boolean(task) && !task.inFlight && (task.status === "QA" || task.status === "DONE");

export function whereIs(save, taskId) {
  if (Object.hasOwn(save.placed, taskId)) return "placed";
  if (save.hand === taskId) return "hand";
  if (save.trailer.includes(taskId)) return "trailer";
  if (Object.hasOwn(save.ground, taskId)) return "ground";
  return "bench";
}

function takeAway(save, taskId) {
  delete save.placed[taskId];
  delete save.ground[taskId];
  if (save.hand === taskId) save.hand = null;
  save.trailer = save.trailer.filter((id) => id !== taskId);
}

const tasksById = (state) => new Map((state?.milestones ?? []).flatMap((m) => m.tasks ?? []).map((task) => [task.id, task]));

// After every new answer of the server: a piece whose task went back to work returns to its workshop. A placed piece whose
// task isn't in the plan at all stays remembered: another git branch may simply have an older plan.
export function reconcile(save, state) {
  const events = [];
  if (!Array.isArray(state?.milestones)) return events;
  const tasks = tasksById(state);
  for (const id of [...Object.keys(save.placed), ...Object.keys(save.ground), ...save.trailer, ...(save.hand ? [save.hand] : [])]) {
    const from = whereIs(save, id);
    if (pieceReady(tasks.get(id)) || (from === "placed" && !tasks.has(id))) continue;
    takeAway(save, id);
    events.push({ type: tasks.has(id) ? "returned" : "removed", taskId: id, from });
  }
  return events;
}

const refuse = (why) => ({ ok: false, why, events: [] });

export function pickUp(save, task) {
  if (!pieceReady(task)) return refuse("not-ready");
  if (save.hand) return refuse("hands-full");
  const from = whereIs(save, task.id);
  if (from === "placed") return refuse("already-placed");
  takeAway(save, task.id);
  save.hand = task.id;
  return { ok: true, events: [{ type: "picked", taskId: task.id, from }] };
}

export function dropDown(save, at) {
  if (!save.hand) return refuse("empty-hands");
  const taskId = save.hand;
  takeAway(save, taskId);
  save.ground[taskId] = { x: Math.round(at.x), y: Math.round(at.y) };
  return { ok: true, events: [{ type: "dropped", taskId }] };
}

// Onto the trailer: what's in the hands, or (straight from a workshop, driving past) the task given.
export function load(save, task = null) {
  if (save.trailer.length >= TRAILER_CAPACITY) return refuse("trailer-full");
  const taskId = task?.id ?? save.hand;
  if (!taskId) return refuse("empty-hands");
  if (task && !pieceReady(task)) return refuse("not-ready");
  const from = whereIs(save, taskId);
  if (from === "placed" || from === "trailer") return refuse(from === "placed" ? "already-placed" : "already-loaded");
  takeAway(save, taskId);
  save.trailer.push(taskId);
  return { ok: true, events: [{ type: "loaded", taskId, from }] };
}

export function unload(save) {
  if (save.hand) return refuse("hands-full");
  const taskId = save.trailer.at(-1);
  if (!taskId) return refuse("trailer-empty");
  takeAway(save, taskId);
  save.hand = taskId;
  return { ok: true, events: [{ type: "unloaded", taskId }] };
}

// ---------------------------------------------------------------- the build: where a piece belongs

export function buildOrigin(site, cut) {
  return { x: site.x + SITE.build.x + Math.floor((SITE.build.w - cut.w) / 2), y: site.y + SITE.build.y + SITE.build.h - cut.h };
}

export function slotOf(site, cut, taskId) {
  const piece = cut?.pieces.get(taskId);
  if (!piece || !site) return null;
  const origin = buildOrigin(site, cut);
  return { x: origin.x + piece.x + piece.w / 2, y: origin.y + piece.y + piece.h / 2, w: piece.w, h: piece.h };
}

// The carried piece's size on screen, and its middle, over the owner's head.
export function heldBox(player, piece) {
  const k = Math.min(1, CARRY_MAX / Math.max(piece.w, piece.h, 1));
  const w = Math.max(1, Math.round(piece.w * k));
  const h = Math.max(1, Math.round(piece.h * k));
  return { x: Math.round(player.x - w / 2), y: Math.round(player.y - PERSON.h - h + 1), w, h, cx: player.x, cy: player.y - PERSON.h - h / 2 + 1 };
}

// Where the owner's feet belong for the piece to sit in its place, kept to where they can stand.
export function standFor(site, cut, taskId) {
  const slot = slotOf(site, cut, taskId);
  const piece = cut?.pieces.get(taskId);
  if (!slot || !piece) return null;
  const { h } = heldBox({ x: 0, y: 0 }, piece);
  const { climb, apron } = SITE;
  const y = slot.y + PERSON.h + h / 2 - 1;
  return { x: Math.max(site.x + climb.x + 8, Math.min(site.x + climb.x + climb.w - 8, slot.x)), y: Math.max(site.y + climb.y + 8, Math.min(site.y + apron.y + 24, y)) };
}

// How far the owner is from placing it (0 = exactly there). The feet decide, so a spot at the very top or bottom of
// the build can always be reached.
export function placeDistance(site, cut, taskId, player) {
  const stand = standFor(site, cut, taskId);
  return stand ? Math.hypot(player.x - stand.x, player.y - stand.y) : Infinity;
}

export function place(save, state, cut, site, player, now = "") {
  if (!save.hand) return refuse("empty-hands");
  const taskId = save.hand;
  if (!cut?.pieces.has(taskId)) return refuse("no-place");
  if (placeDistance(site, cut, taskId, player) > SNAP) return refuse("too-far");
  return settle(save, state, cut, taskId, now);
}

// The crane: the piece leaves the trailer only when it lands, so a closed page loses nothing.
export const craneNext = (save) => save.trailer[0] ?? null;
export function craneLand(save, state, cut, taskId, now = "") {
  if (!save.trailer.includes(taskId)) return refuse("trailer-empty");
  if (!cut?.pieces.has(taskId)) return refuse("no-place");
  return settle(save, state, cut, taskId, now);
}

function settle(save, state, cut, taskId, now) {
  const before = progressOfBuild(save, state, cut);
  takeAway(save, taskId);
  save.placed[taskId] = now;
  const after = progressOfBuild(save, state, cut);
  const events = [{ type: "placed", taskId }];
  const piece = cut.pieces.get(taskId);
  const objective = after.objectives.get(piece.objectiveKey);
  if (objective?.complete && !before.objectives.get(piece.objectiveKey)?.complete) events.push({ type: "part-complete", key: piece.objectiveKey, title: objective.title, milestoneId: piece.milestoneId });
  const milestone = after.milestones.get(piece.milestoneId);
  if (milestone?.complete && !before.milestones.get(piece.milestoneId)?.complete) events.push({ type: "assembly-complete", milestoneId: piece.milestoneId, title: milestone.title });
  if (after.complete && !before.complete) events.push({ type: "build-complete" });
  return { ok: true, events };
}

// "missing" | "primer" (verified, the owner's tour still ahead) | "done"
export function buildStatus(save, state) {
  const tasks = tasksById(state);
  return (taskId) => (!Object.hasOwn(save.placed, taskId) ? "missing" : tasks.get(taskId)?.status === "DONE" ? "done" : "primer");
}

export function progressOfBuild(save, state, cut) {
  const tasks = tasksById(state);
  const count = (ids) => ({ placed: ids.filter((id) => Object.hasOwn(save.placed, id)).length, total: ids.length });
  const objectives = new Map();
  const milestones = new Map();
  let placed = 0;
  let total = 0;
  for (const zone of cut?.zones ?? []) {
    const c = count(zone.taskIds ?? []);
    placed += c.placed;
    total += c.total;
    milestones.set(zone.milestoneId, { ...c, title: zone.title, complete: c.total > 0 && c.placed === c.total });
    for (const o of zone.objectives ?? []) {
      const oc = count(o.taskIds ?? []);
      objectives.set(o.key, { ...oc, title: o.title, milestoneId: zone.milestoneId, complete: oc.total > 0 && oc.placed === oc.total });
    }
  }
  const ready = [...tasks.values()].filter((task) => pieceReady(task) && !Object.hasOwn(save.placed, task.id)).map((task) => task.id);
  // Complete means the whole plan: a milestone without tasks yet still has its part to come.
  const complete = milestones.size > 0 && [...milestones.values()].every((m) => m.complete);
  return { placed, total, ready, objectives, milestones, complete };
}
