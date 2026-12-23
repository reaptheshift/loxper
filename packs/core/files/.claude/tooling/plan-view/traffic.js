// Loxper city: the traffic. Cars, buses and motorcycles that come in on the road out of town, go round the signpost and
// leave again for the other places; the buses stop on the way. They keep their distance, wait for whoever stands in the
// road, and sound the horn. The same people drive in the ride between two places (world-places.js). What it all looks like:
// traffic-art.js. Pure: no DOM; the same seed gives the same traffic.

import { createRandom, hashString } from "./world-art.js";
import { GROUND, viewOf } from "./vehicle-solids.js";
import { turnTo } from "./vehicles.js";
import { LENGTH, trafficDrawables, trafficSkin } from "./traffic-art.js";
import { dress } from "./folk-wear.js";

const STEP = 4; // px between two points of a lane
export const LANE = 15; // px from the middle of the road to the middle of a lane
const HALF_WIDE = { bike: 4, car: 8, bus: 9 };
const TOP = { bike: 96, car: 80, bus: 62 }; // px/s: slower than the owner, who may overtake
const GAP = 16; // px between two that wait
const MOST = 5;

// Somebody in a car, on a bus or on a motorcycle; which one and who, by the seed.
export function trafficVehicle(biome, kind, seed, { x = 0, y = 0, angle = 0 } = {}) {
  const d = createRandom(hashString(`traffic|${biome}|${seed}`));
  const v = { kind, x, y, angle: 0, heading: 0, view: 0, speed: 0, wheel: 0, paint: kind === "bike" ? 0 : Math.floor(d() * trafficSkin(biome, kind).paints), rider: kind === "bike" ? dress(biome, "neighbour", Math.floor(d() * 1e6)).character : null };
  if (angle) Object.assign(v, { angle, heading: Math.round((angle / Math.PI) * 4 + 8) % 8, view: Math.round((angle / Math.PI) * 8 + 16) % 16 });
  return v;
}

// All kinds in turn, in an order that isn't noticed: never two buses in a row, never long without one.
export function kindsInTurn(random) {
  let bag = [];
  return () => {
    if (!bag.length) bag = random() < 0.5 ? ["car", "bike", "bus", "car", "bike"] : ["bike", "bus", "car", "bike", "car"];
    return bag.shift();
  };
}

// ---------------------------------------------------------------- the lane: in on the right, round the signpost, out again

function evenly(points, step = STEP) {
  const out = [points[0]];
  let left = step;
  for (let k = 1; k < points.length; k += 1) {
    let [ax, ay] = points[k - 1];
    const [bx, by] = points[k];
    let d = Math.hypot(bx - ax, by - ay);
    while (d >= left && d > 0) {
      ax += ((bx - ax) * left) / d;
      ay += ((by - ay) * left) / d;
      out.push([ax, ay]);
      d = Math.hypot(bx - ax, by - ay);
      left = step;
    }
    left -= d;
  }
  return out;
}
// Corners become curves: every point moves to the middle of its neighbours. The ends stay.
const rounded = (points, reach) => points.map((p, i) => {
  const r = Math.min(reach, i, points.length - 1 - i);
  let x = 0;
  let y = 0;
  for (let k = i - r; k <= i + r; k += 1) {
    x += points[k][0];
    y += points[k][1];
  }
  return [x / (2 * r + 1), y / (2 * r + 1)];
});

// wayout: { ring: { x, y, rx, ry }, out: the middle of the road from the ring to past the world's edge, in px }
// → { points: [x, y] every STEP px, length, stop (where the bus stops, px along it) }
export function laneOf({ ring, out, stop = null }) {
  const road = rounded(evenly(out), 9);
  const beside = (points, side) => points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)];
    const [bx, by] = points[Math.min(points.length - 1, i + 1)];
    const d = Math.hypot(bx - ax, by - ay) || 1;
    return [x - ((by - ay) / d) * side, y + ((bx - ax) / d) * side];
  });
  const home = [...road].reverse();
  const away = Math.atan2((road[0][1] - ring.y) / ring.ry, (road[0][0] - ring.x) / ring.rx);
  const round = [];
  // right-hand traffic: counterclockwise, seen from above
  for (let a = away - 0.5; a > away - Math.PI * 2 + 0.5; a -= 0.06) round.push([ring.x + Math.cos(a) * ring.rx, ring.y + Math.sin(a) * ring.ry]);
  const points = rounded(evenly([...beside(home, LANE), ...round, ...beside(road, LANE)]), 6);
  let at = null;
  if (stop) {
    let best = Infinity;
    for (let k = 0; k < points.length / 2; k += 1) {
      const d = Math.hypot(points[k][0] - stop.x, points[k][1] - stop.y);
      if (d < best) [best, at] = [d, k * STEP];
    }
  }
  return { points, length: (points.length - 1) * STEP, stop: at };
}

export function onLane(lane, s) {
  const k = Math.max(0, Math.min(lane.points.length - 2, Math.floor(s / STEP)));
  const f = Math.max(0, Math.min(1, s / STEP - k));
  const [a, b] = [lane.points[k], lane.points[k + 1]];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

// ---------------------------------------------------------------- the traffic

/**
 * createTraffic(world, { still }) → { all, step(dt, others) → events, hits(x, y, radius, from), drawables(t, near) }
 * others: who may be in the way, [{ x, y, r, owner }]. An event: { type: "horn" | "stops" | "leaves", x, y, kind }.
 */
export function createTraffic(world, { still = false } = {}) {
  const lane = world.wayout ? laneOf(world.wayout) : null;
  const random = createRandom(hashString(`${world.seed}|${world.biome}|traffic`));
  const next = kindsInTurn(random);
  const all = [];
  let made = 0;
  let wait = 1;

  function spawn(s) {
    const kind = next();
    made += 1;
    const v = Object.assign(trafficVehicle(world.biome, kind, `${world.seed}:${made}`, spot(s)), { id: made, s, aside: 0, swing: 0, top: TOP[kind] * (0.88 + random() * 0.24), waited: 0, honked: -99, stopped: kind !== "bus" || lane.stop === null || s > lane.stop, pause: 0, age: 0 });
    Object.assign(v, { speed: v.top, wheel: random() * 40 });
    all.push(v);
    return v;
  }
  // A point beside the lane: aside is to the left of the way it goes.
  function spot(s, aside = 0) {
    const at = onLane(lane, s);
    return aside ? { ...at, x: at.x + Math.sin(at.angle) * aside, y: at.y - Math.cos(at.angle) * aside } : at;
  }
  function put(v) {
    const at = spot(v.s, v.aside);
    turnTo(Object.assign(v, { x: at.x, y: at.y }), at.angle);
  }

  if (lane) {
    // somebody is always on the way already, only not where the owner comes in
    const { arrive } = world.wayout;
    const clear = (s) => Math.hypot(onLane(lane, s).x - arrive.x, onLane(lane, s).y - arrive.y) > 110;
    for (const s of (still ? [0.88, 0.1] : [0.9, 0.55, 0.1]).map((part) => lane.length * part)) if (clear(s)) spawn(s);
    if (still) for (const v of all) v.speed = 0;
  }

  // How far the way is free, from its nose on, and whether somebody else than traffic stands there.
  function free(v, others, reach, aside = v.aside) {
    const nose = LENGTH[v.kind] / 2;
    for (let d = 0; d <= reach; d += 8) {
      const at = spot(v.s + nose + d, aside);
      for (const o of others) if (Math.hypot(o.x - at.x, (o.y - at.y) * 1.2) < o.r + HALF_WIDE[v.kind] + 3) return { d, who: o };
    }
    return { d: Infinity, who: null };
  }
  const inOtherLane = (v, aside) => all.some((o) => o !== v && [0, 30, 60, 90].some((d) => {
    const at = spot(v.s + d, aside);
    return Math.hypot(o.x - at.x, o.y - at.y) < LENGTH[o.kind] / 2 + 14;
  }));

  function step(dt, others = []) {
    if (!lane || still || dt <= 0) return [];
    const events = [];
    wait -= dt;
    const last = all.reduce((min, v) => Math.min(min, v.s), Infinity);
    if (wait <= 0 && all.length < MOST && last > 130) {
      spawn(0);
      wait = 3 + random() * 4.5;
    }
    for (const v of [...all].sort((a, b) => b.s - a.s)) {
      v.age += dt;
      const near = others.filter((o) => Math.hypot(o.x - v.x, o.y - v.y) < 150);
      const brake = 150;
      const reach = (v.speed * v.speed) / (2 * brake) + 26;
      let room = Infinity;
      for (const o of all) if (o !== v && o.s > v.s) room = Math.min(room, o.s - v.s - (LENGTH[o.kind] + LENGTH[v.kind]) / 2 - GAP);
      const ahead = near.length ? free(v, near, reach) : { d: Infinity, who: null };
      room = Math.min(room, ahead.d - 8);
      if (!v.stopped && lane.stop > v.s) room = Math.min(room, lane.stop - v.s);
      if (v.pause > 0) {
        v.pause -= dt;
        room = 0;
        if (v.pause <= 0) events.push({ type: "leaves", x: v.x, y: v.y, kind: v.kind });
      } else if (!v.stopped && lane.stop - v.s < 2) {
        Object.assign(v, { stopped: true, pause: 3.5 + random() * 3 });
        events.push({ type: "stops", x: v.x, y: v.y, kind: v.kind });
      }
      // held up by somebody: the horn, then around them when the other lane is free
      if (ahead.who && room < 14 && v.pause <= 0) {
        v.waited += dt;
        if (ahead.who.owner && v.waited > 0.35 && v.age - v.honked > 5) {
          v.honked = v.age;
          events.push({ type: "horn", x: v.x, y: v.y, kind: v.kind });
        }
        if (v.waited > 2.2 && !v.swing) for (const aside of [LANE * 1.9, -LANE * 0.9]) if (free(v, near, 60, aside).d === Infinity && !inOtherLane(v, aside)) {
          v.swing = aside;
          break;
        }
      } else if (!v.swing) v.waited = 0;
      if (v.swing) {
        // back into its own lane once that's free beside it and ahead
        const own = [-LENGTH[v.kind] / 2 - 10, 0].every((back) => !near.some((o) => {
          const at = spot(v.s + back);
          return Math.hypot(o.x - at.x, o.y - at.y) < o.r + LENGTH[v.kind] / 2 + 6;
        }));
        if (own && Math.abs(v.aside - v.swing) < 1 && free(v, near, 40, 0).d === Infinity) v.swing = 0;
      }
      const goal = Math.min(v.top * (v.swing || Math.abs(v.aside) > 1 ? 0.5 : 1), Math.sqrt(2 * brake * Math.max(0, room)));
      const creeping = v.swing && Math.abs(v.aside - v.swing) > 1 && v.pause <= 0;
      v.speed = v.speed < goal ? Math.min(goal, v.speed + 90 * dt) : Math.max(goal, v.speed - brake * 1.6 * dt);
      if (room <= 0.5 && !creeping) v.speed = 0;
      const side = Math.sign(v.swing - v.aside) * Math.min(Math.abs(v.swing - v.aside), 34 * dt * (creeping || v.speed > 8 ? 1 : 0));
      v.aside += side;
      v.s += v.speed * dt;
      v.wheel += v.speed * dt + Math.abs(side);
      put(v);
      if (v.s >= lane.length) all.splice(all.indexOf(v), 1);
    }
    return events;
  }

  // Is something driving there? What already touches `from` doesn't count: nobody is ever held fast.
  function hits(x, y, radius, from = null) {
    for (const v of all) {
      if (Math.hypot(v.x - x, v.y - y) > 70) continue;
      const over = (px, py) => {
        const a = viewOf(v.angle);
        const [dx, dy] = [px - v.x, (py - v.y) / GROUND];
        return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < LENGTH[v.kind] / 2 + radius && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < HALF_WIDE[v.kind] + radius;
      };
      if (over(x, y) && !(from && over(from.x, from.y))) return true;
    }
    return false;
  }

  const drawables = (t, near = () => true) => all.filter((v) => near({ x: v.x - 64, y: v.y - 64, w: 128, h: 128 })).flatMap((v) => trafficDrawables(v, { biome: world.biome, t, still }));

  return { all, lane, step, hits, drawables };
}
