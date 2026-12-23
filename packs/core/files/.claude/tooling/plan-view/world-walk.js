// Loxper world: moving on foot. On the ground a step is a step. On the moon there is little weight: long slow hops, and
// nobody stops at once. On the other side there is none: they float, and drift on when they let go. Pure: no DOM.

import { newGait, standStill, walkOn } from "./player-art.js";

// walk, run: px a second. push: how fast they take up a new direction (1/s). glide: the same with no key pressed.
// leap: up at the start of a hop (walking, running), px a second; pull: back down, px a second each second.
export const MOVES = {
  ground: { walk: 72, run: 124 },
  moon: { walk: 80, run: 136, push: 4.5, air: 0.9, glide: 3.2, leap: [30, 46], pull: 62 },
  float: { walk: 82, run: 140, push: 2.6, glide: 1.5, height: 6 },
};
export const movesIn = (place) => ({ orbit: "moon", rift: "float" })[place] ?? "ground";

// Where they are in a move: speed over the ground, height over it, speed up, and the time (for the float's slow bob).
export const newWalk = () => ({ vx: 0, vy: 0, z: 0, vz: 0, t: 0, leap: 0 });

/**
 * One moment on foot. p (the owner: x, y, dir, step, moving, gait, walk) is changed in place.
 * input: { dx, dy, boost } · how: { place, climbing, carrying, blocked(x, y) }.
 * Answers { foot, soft, landed }: the foot that came down just now (0, 1 or null), whether softly, and whether it ended a hop.
 */
export function stepOnFoot(p, { dx, dy, boost }, dt, { place, climbing = false, carrying = false, blocked }) {
  const kind = climbing ? "ground" : movesIn(place);
  const w = (p.walk ??= newWalk());
  p.gait ??= newGait();
  p.moving = Boolean(dx || dy);
  if (p.moving) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : dy > 0 ? "down" : p.dir;
  if (kind === "ground") {
    Object.assign(w, { vx: 0, vy: 0, z: 0, vz: 0 });
    return onGround(p, { dx, dy, boost }, dt, { climbing, carrying, blocked });
  }
  const how = MOVES[kind];
  const len = Math.hypot(dx, dy) || 1;
  const speed = p.moving ? (boost ? how.run : how.walk) * (carrying ? 0.85 : 1) : 0;
  const up = kind === "moon" && w.z > 0;
  const rate = up ? how.air : p.moving ? how.push : how.glide;
  const k = 1 - Math.exp(-rate * dt);
  w.vx += ((dx / len) * speed - w.vx) * k;
  w.vy += ((dy / len) * speed - w.vy) * k;
  if (!p.moving && !up && Math.hypot(w.vx, w.vy) < 3) w.vx = w.vy = 0;
  slide(p, w, dt, blocked);
  w.t += dt;
  return kind === "moon" ? hop(p, w, how, { boost, carrying, dt }) : float(p, w, how);
}

function onGround(p, { dx, dy, boost }, dt, { climbing, carrying, blocked }) {
  if (!p.moving) {
    p.gait = standStill(p.gait);
    p.step = 0;
    return { foot: climbing ? null : p.gait.foot, soft: true, landed: false };
  }
  const speed = (boost ? MOVES.ground.run : MOVES.ground.walk) * dt;
  const len = Math.hypot(dx, dy);
  const before = { x: p.x, y: p.y };
  const nx = p.x + (dx / len) * speed;
  const ny = p.y + (dy / len) * speed;
  if (!blocked(nx, p.y)) p.x = nx;
  if (!blocked(p.x, ny)) p.y = ny;
  p.gait = walkOn(p.gait, Math.hypot(p.x - before.x, p.y - before.y), climbing ? "climb" : boost ? "run" : carrying ? "carry" : "walk");
  p.step = p.gait.step;
  p.stuck = p.x === before.x && p.y === before.y;
  return { foot: p.gait.foot, soft: false, landed: false };
}

// Along a wall, never through it: what runs into something loses that part of its speed.
function slide(p, w, dt, blocked) {
  const before = { x: p.x, y: p.y };
  const steps = Math.max(1, Math.ceil((Math.hypot(w.vx, w.vy) * dt) / 3));
  for (let i = 0; i < steps; i += 1) {
    const nx = p.x + (w.vx * dt) / steps;
    const ny = p.y + (w.vy * dt) / steps;
    if (blocked(nx, p.y)) w.vx = 0;
    else p.x = nx;
    if (blocked(p.x, ny)) w.vy = 0;
    else p.y = ny;
  }
  p.stuck = p.moving && p.x === before.x && p.y === before.y;
}

function hop(p, w, how, { boost, carrying, dt }) {
  if (w.z > 0 || w.vz > 0) {
    w.vz -= how.pull * dt;
    w.z += w.vz * dt;
    if (w.z > 0) {
      p.step = w.leap % 2 ? 3 : 1; // a leg forward, all the way over
      return { foot: null, soft: false, landed: false };
    }
    w.z = 0;
    w.vz = 0;
    p.step = 0;
    p.gait = newGait();
    return { foot: w.leap % 2, soft: false, landed: true };
  }
  p.step = 0;
  if (p.moving && !p.stuck) {
    w.leap += 1;
    w.vz = how.leap[boost ? 1 : 0] * (carrying ? 0.7 : 1);
  }
  return { foot: null, soft: false, landed: false };
}

function float(p, w, how) {
  const going = Math.hypot(w.vx, w.vy) > 12;
  w.z += (how.height + Math.sin(w.t * 1.7) * 2 - w.z) * 0.12;
  p.step = going ? 1 : 0;
  return { foot: null, soft: false, landed: false };
}

/** Standing still at once: after a crossing, or when a window opens. */
export const settle = (p) => Object.assign(p, { moving: false, walk: Object.assign(p.walk ?? newWalk(), { vx: 0, vy: 0, vz: 0, z: 0 }) });
