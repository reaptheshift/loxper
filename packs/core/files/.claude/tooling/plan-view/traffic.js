// Loxper city: the traffic. Everybody who drives through the streets of a place, flies over its roofs or sails along its
// shore. On the streets they keep to the right, choose where to turn, slow down for bends, take turns at the crossings,
// stop for whoever stands in the road, sound the horn at the owner and get past what blocks them. Nobody drives into a
// crossing before there's room behind it, so it never locks up. They come and go by the roads that leave the world. The
// lanes: traffic-net.js; the looks: traffic-art.js. How many there are and who follows the hour, when the world has one
// (world.time): traffic-day.js; whoever is too many then drives out by the nearest road. The same people drive in the ride between two places (world-places.js).
// Pure: no DOM; the same world gives the same traffic.

import { TILE } from "./city-kit.js";
import { createRandom, hashString } from "./world-art.js";
import { GROUND, viewOf } from "./vehicle-solids.js";
import { moveLegs, turnTo } from "./vehicles.js";
import { NIGHT_KINDS, SHAPE, legsOf, trafficDrawables, trafficSkin } from "./traffic-art.js";
import { drivingAt, flownAt, restsAt } from "./traffic-day.js";
import { LANE, capAt, nearestLane, netOf, pointAt, seaRounds } from "./traffic-net.js";
import { dress } from "./folk-wear.js";

export { LANE };

// ---------------------------------------------------------------- how they drive

// top: px/s, slower than the owner, who may overtake · pull: px/s², how it gets going · stops: at the bus stops.
const DRIVEN = {
  bike: { top: 96, pull: 130 }, car: { top: 80, pull: 85 }, taxi: { top: 88, pull: 100 }, van: { top: 74, pull: 70 }, bus: { top: 62, pull: 50, stops: true },
  truck: { top: 62, pull: 44 }, tanker: { top: 58, pull: 40 }, tractor: { top: 48, pull: 46 }, plow: { top: 44, pull: 50 }, forklift: { top: 50, pull: 70 }, trike: { top: 58, pull: 60 },
  tram: { top: 70, pull: 46, stops: true }, cart: { top: 46, pull: 50 }, sleigh: { top: 62, pull: 56 }, camels: { top: 34, pull: 30 }, carts: { top: 52, pull: 44 }, beetle: { top: 50, pull: 70 },
  ray: { top: 72, pull: 60 }, loop: { top: 92, pull: 80 },
  nightbus: { top: 60, pull: 48, stops: true }, sweeper: { top: 42, pull: 40 }, milk: { top: 44, pull: 50 }, lantern: { top: 40, pull: 46 }, moon: { top: 58, pull: 50 },
};
// How many of each there are, in a place with this many px of lanes; more in a bigger one.
const MIX = {
  meadow: { lanes: 33000, kinds: { car: 9, bike: 4, van: 3, truck: 2, bus: 3, tractor: 2, cart: 2 } },
  sand: { lanes: 32000, kinds: { car: 4, bike: 3, truck: 2, bus: 2, cart: 3, camels: 2 } },
  snow: { lanes: 24000, kinds: { car: 5, bike: 3, plow: 2, sleigh: 4, bus: 2 } },
  neon: { lanes: 70000, kinds: { car: 36, taxi: 18, bike: 18, van: 12, bus: 8, tram: 8 } },
  rust: { lanes: 47000, kinds: { truck: 8, car: 7, tanker: 4, bike: 4, tractor: 4, bus: 3 } },
  harbor: { lanes: 41000, kinds: { car: 9, truck: 7, trike: 5, bike: 5, forklift: 4, bus: 4 } },
  orbit: { lanes: 31000, kinds: { car: 6, bus: 3, truck: 3, tanker: 2, bike: 2 } },
  cave: { lanes: 33000, kinds: { carts: 6, beetle: 5, bike: 3, car: 3, bus: 1 } },
  rift: { lanes: 25000, kinds: { loop: 4, ray: 4, car: 3, bike: 2, bus: 1 } },
};
const BRAKE = 150; // px/s²
const UNSEEN = 560; // px from the owner: nobody sees who comes or goes there
const PATIENCE = 8; // s at a crossing, until one lets nobody else go first
const GAP = 12; // px between two that wait
const BESIDE = LANE * 2; // from the own lane to the middle of the other one

// Somebody in a car, on a bus or on a motorcycle; which one and who, by the seed.
export function trafficVehicle(biome, kind, seed, { x = 0, y = 0, angle = 0 } = {}) {
  const d = createRandom(hashString(`traffic|${biome}|${seed}`));
  const { paints, rider, tail } = trafficSkin(biome, kind);
  const v = { kind, x, y, angle: 0, heading: 0, view: 0, speed: 0, wheel: 0, paint: paints > 1 ? Math.floor(d() * paints) : 0, rider: rider ? dress(biome, "neighbour", Math.floor(d() * 1e6)).character : null };
  if (legsOf(kind, biome)) v.legs = legsOf(kind, biome);
  if (tail.length) v.tail = tail.map(({ at, long }) => ({ at, axle: long * 0.3, aside: 0, x, y, angle: 0, heading: 0, view: 0, wheel: 0, ...(kind === "camels" && { legs: "camel" }) }));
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

const shuffled = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// Who stands or drives where on a coarse grid, so that looking ahead costs nothing where nobody is.
const CELL = 32;
class Grid {
  constructor(w, h) {
    this.w = Math.ceil((w || 1) / CELL) + 8; // a road goes on a little past the edge
    this.h = Math.ceil((h || 1) / CELL) + 8;
    this.first = new Int32Array(this.w * this.h).fill(-1);
    this.next = [];
    this.who = [];
    this.used = [];
  }

  clear() {
    for (const cell of this.used) this.first[cell] = -1;
    this.used.length = 0;
    this.next.length = 0;
    this.who.length = 0;
  }

  // one: { x, y, r }; it's put into every cell where somebody up to `reach` px beside it would touch it
  add(one, reach) {
    const [x0, x1] = [Math.floor((one.x - one.r - reach) / CELL) + 4, Math.floor((one.x + one.r + reach) / CELL) + 4];
    const [y0, y1] = [Math.floor((one.y - one.r - reach) / CELL) + 4, Math.floor((one.y + one.r + reach) / CELL) + 4];
    for (let j = Math.max(0, y0); j <= Math.min(this.h - 1, y1); j += 1) for (let i = Math.max(0, x0); i <= Math.min(this.w - 1, x1); i += 1) {
      const cell = j * this.w + i;
      if (this.first[cell] < 0) this.used.push(cell);
      this.next.push(this.first[cell]);
      this.first[cell] = this.who.push(one) - 1;
    }
  }

  // Who is less than `half` px away from a point (not `me`), or null.
  at(x, y, half, me = -1) {
    const i = Math.floor(x / CELL) + 4;
    const j = Math.floor(y / CELL) + 4;
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return null;
    for (let k = this.first[j * this.w + i]; k >= 0; k = this.next[k]) {
      const o = this.who[k];
      const [dx, dy] = [o.x - x, (o.y - y) * 1.2];
      if (dx * dx + dy * dy < (o.r + half) ** 2 && o.id !== me) return o;
    }
    return null;
  }
}

/**
 * createTraffic(world, { still, density }) → { all, step(dt, others) → events, hits(x, y, radius, from), drawables(t, near) }
 * world.drive: the streets; world.stops: where buses stop; world.sea: where boats go. density: more or fewer of them.
 * world.time: the moment (world-day.js), looked at afresh every second; without it it's an ordinary day that never ends.
 * others: who may be in the way, [{ x, y, r, owner }]. An event: { type: "horn" | "stops" | "leaves", x, y, kind }.
 * Each in `all` has a layer ("road", "air", "sea"), a kind, a speed and a place; who walks has `gait`, `leg` and `steps`.
 */
export function createTraffic(world, { still = false, density = 1 } = {}) {
  const { biome } = world;
  const random = createRandom(hashString(`${world.seed}|${biome}|traffic`));
  const all = [];
  const grid = new Grid(world.w, world.h);
  // hour(): the time of day, or null where nobody has set a clock: then it's an ordinary day, always
  const it = { world, biome, random, all, grid, still, density, seen: { x: -9999, y: -9999 }, made: 0, hour: () => (Number.isFinite(world.time?.hour) ? world.time.hour : null) };
  const road = onTheRoad(it);
  const air = inTheAir(it);
  const sea = atSea(it);

  function step(dt, others = []) {
    if (dt <= 0 || (!all.length && it.hour() === null)) return [];
    const owner = others.findLast((o) => (o.owner || o.r === 6) && Number.isFinite(o.x));
    if (owner) it.seen = owner;
    if (still) {
      road.follow(dt);
      return [];
    }
    const events = [];
    grid.clear();
    for (const o of others) if (Number.isFinite(o.x)) grid.add(o, 14);
    road.step(dt, events);
    air.step(dt);
    sea.step(dt, events);
    return events;
  }

  // Is something driving there? What already touches `from` doesn't count: nobody is ever held fast.
  function hits(x, y, radius, from = null) {
    for (const v of all) {
      if (v.layer === "air") continue;
      const { long, wide, tail } = SHAPE[v.kind];
      if (Math.abs(v.x - x) < 70 && Math.abs(v.y - y) < 70 && touches(v, long, wide, x, y, radius) && !(from && touches(v, long, wide, from.x, from.y, radius))) return true;
      if (v.tail) for (let k = 0; k < v.tail.length; k += 1) {
        const part = v.tail[k];
        if (Math.abs(part.x - x) < 60 && Math.abs(part.y - y) < 60 && touches(part, tail[k].long, wide, x, y, radius) && !(from && touches(part, tail[k].long, wide, from.x, from.y, radius))) return true;
      }
    }
    return false;
  }

  const drawables = (t, near = () => true) => {
    const out = [];
    for (const v of all) {
      const room = v.tail || v.layer !== "road" ? 170 : 70;
      if (near({ x: v.x - room, y: v.y - room - (v.z ?? 0), w: room * 2, h: room * 2 + (v.z ?? 0) })) out.push(...trafficDrawables(v, { biome, t, still, time: world.time ?? null }));
    }
    return out;
  };

  return { all, net: road.net, rounds: sea.rounds, step, hits, drawables };
}

// How much shorter a length looks that points this way: the pictures show the ground from the side.
export const squash = (angle) => Math.hypot(Math.cos(viewOf(angle)), Math.sin(viewOf(angle)) * GROUND);

function touches(v, long, wide, x, y, radius) {
  const a = viewOf(v.angle);
  const [dx, dy] = [x - v.x, (y - v.y) / GROUND];
  return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < long / 2 + radius && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < wide + radius;
}

// ---------------------------------------------------------------- on the streets

function onTheRoad(it) {
  const { world, biome, random, all, grid, still } = it;
  const net = netOf(world.drive);
  const { paths } = net;
  const none = { net, step: () => {}, follow: () => {} };
  if (!net.lanes.length) return none;

  const road = [];
  const on = paths.map(() => []); // who is on each path, the first one in front
  const held = new Float32Array(paths.length).fill(Infinity); // up to where a lane is free: somebody overtakes there
  const inside = net.crossings.map(() => []); // who may cross: { v, way, start: where on its own odometer the way begins }
  const asking = net.crossings.map(() => []); // who waits for its turn, the first one first
  const ghosts = []; // where somebody was a moment ago who is turning round
  let clock = 0;

  const { lanes: usual, kinds: mix } = MIX[biome] ?? MIX.meadow;
  const total = net.lanes.reduce((sum, lane) => sum + lane.length, 0);
  const sum = Object.values(mix).reduce((n, k) => n + k, 0);
  const ordinary = Math.max(2, Math.round(Math.min(sum * Math.min(1.35, Math.max(0.6, total / usual)), total / 130) * it.density * (still ? 0.6 : 1)));
  // where each kind can drive, worked out when the first of them is needed
  const fits = {};
  const fitOf = (kind) => (fits[kind] ??= netFor(net, kind));
  for (const kind of [...Object.keys(mix), ...(it.hour() === null ? [] : NIGHT_KINDS[biome] ?? [])]) fitOf(kind);

  // how many of each there should be: as always, or by the hour
  let most = ordinary;
  let kindsNow = mix;
  let hour = it.hour();
  const plan = () => {
    if (hour === null) [most, kindsNow] = [ordinary, mix];
    else ({ most, kinds: kindsNow } = drivingAt(biome, hour, { usual: mix, most: ordinary, scale: Math.min(1.35, ordinary / sum) }));
  };
  plan();

  // the buses stop where a stop stands beside the street
  const stopsOn = new Map();
  for (const stop of world.stops ?? []) {
    const near = nearestLane(net, stop.x, stop.y);
    if (!near || near.far > 80) continue;
    const { length } = paths[near.lane];
    const s = Math.max(36, Math.min(length - 40, near.s));
    if (length > 90) stopsOn.set(near.lane, [...(stopsOn.get(near.lane) ?? []), s].sort((a, b) => a - b));
  }

  // many who share one road out stay longer, or it would be empty in the middle of the town
  const stays = Math.max(1, ordinary / Math.max(1, net.outs.length) / 14);

  const F = { x: 0, y: 0 };
  const R = { x: 0, y: 0 };
  // A point on the way it takes, s px along its path; before its start and after its end on the paths before and after.
  function along(v, s, out) {
    let p = paths[v.path];
    if (s < 0) for (let k = 0; k < v.past.length && s < 0; k += 1) {
      p = paths[v.past[k]];
      s += p.length;
    }
    else if (s > p.length && v.next >= 0) {
      s -= p.length;
      p = paths[v.next];
      if (s > p.length && p.to !== undefined && p.at !== undefined) {
        s -= p.length;
        p = paths[p.to];
      }
    }
    return pointAt(p, s, out);
  }
  function put(v) {
    if (v.spin) return spun(v);
    along(v, v.s + v.axle, F);
    along(v, v.s - v.axle, R);
    let angle = Math.atan2(F.y - R.y, F.x - R.x);
    let x = (F.x + R.x) / 2;
    let y = (F.y + R.y) / 2;
    if (v.aside || v.slide) {
      x += Math.sin(angle) * v.aside;
      y -= Math.cos(angle) * v.aside;
      angle -= v.slide;
    }
    v.x = x;
    v.y = y;
    turnTo(v, angle);
    let [at, back, before] = [0, 0, angle];
    if (v.tail) for (const part of v.tail) {
      back += (part.at - at) * squash(before);
      at = part.at;
      along(v, v.s - back + part.axle, F);
      along(v, v.s - back - part.axle, R);
      before = Math.atan2(F.y - R.y, F.x - R.x);
      part.x = (F.x + R.x) / 2 + Math.sin(before) * part.aside;
      part.y = (F.y + R.y) / 2 - Math.cos(before) * part.aside;
      part.wheel = v.wheel;
      turnTo(part, before);
    }
    return v;
  }

  // ---- who and where

  const need = (kind) => SHAPE[kind].long + SHAPE[kind].back + GAP; // px of lane it takes up
  function make(kind, lane, s) {
    it.made += 1;
    const shape = SHAPE[kind];
    const drive = DRIVEN[kind];
    const v = Object.assign(trafficVehicle(biome, kind, `${world.seed}:${it.made}`), {
      id: it.made, layer: "road", path: lane, s, next: -1, past: [], front: shape.long / 2, back: shape.long / 2 + shape.back, axle: shape.long * 0.3,
      top: drive.top * (0.88 + random() * 0.24), aside: 0, swing: 0, slide: 0, goal: -1, trips: Math.floor((6 + random() * 14) * stays), odo: 0, granted: false, asked: false, hindered: 0,
      waited: 0, retry: 2, idle: 0, honked: -99, holds: -1, stop: -1, pause: 0, age: 0, spin: null, until: 0,
    });
    v.wheel = random() * 40;
    v.speed = still ? 0 : v.top * 0.7;
    const list = on[lane];
    let at = list.length;
    while (at > 0 && list[at - 1].s < s) at -= 1;
    list.splice(at, 0, v);
    entered(v);
    all.push(v);
    road.push(v);
    put(v);
    return v;
  }
  // Which kinds are missing most, against how many there should be.
  function wanted(fit = (kind) => fitOf(kind).any) {
    const have = {};
    for (const v of road) if (!v.off) have[v.kind] = (have[v.kind] ?? 0) + 1;
    let best = null;
    let least = Infinity;
    for (const [kind, n] of Object.entries(kindsNow)) {
      const part = ((have[kind] ?? 0) + 0.5 + random() * 0.5) / n;
      if (part < least && fit(kind, have[kind] ?? 0, n)) [best, least] = [kind, part];
    }
    return best;
  }
  const freeOn = (lane, from, to) => on[lane].every((o) => o.s + o.front < from || o.s - o.back > to);
  function settle(kind, away) {
    for (let k = 0; k < 40; k += 1) {
      let at = random() * total;
      const lane = net.lanes.find((l) => (at -= l.length) < 0) ?? net.lanes[0];
      const { long, back } = SHAPE[kind];
      if (!fits[kind].ok[lane.id] || lane.length < long + back + 16) continue;
      const s = long / 2 + back + 4 + random() * (lane.length - long - back - 12);
      if (!freeOn(lane.id, s - long / 2 - back - 26, s + long / 2 + 26)) continue;
      pointAt(lane, s, F);
      if (away.some((p) => Math.hypot(p.x - F.x, p.y - F.y) < p.r)) continue;
      // nor where a long one still comes round the corner, or somebody was just let into the street
      if (hour !== null && (road.some((o) => Math.hypot(o.x - F.x, o.y - F.y) < (long + back) / 2 + o.front + o.back + 24) || inside.some((all) => all.some((e) => paths[e.way].to === lane.id)))) continue;
      return make(kind, lane.id, s);
    }
    return null;
  }

  // Where one can go on from a lane, and which of it: by chance, rather along the main streets and straight on; whoever has
  // been round long enough takes the shortest way to a road out.
  function choose(v, but = -1) {
    const lane = paths[v.path];
    const fit = fits[v.kind];
    let sum = 0;
    let best = -1;
    let short = Infinity;
    for (const id of lane.ways) {
      const way = paths[id];
      if (!fit.ok[id] || id === but) continue;
      if (v.goal >= 0) {
        const far = way.length + fit.far[v.goal][way.to];
        if (far < short) [short, best] = [far, id];
        continue;
      }
      const to = paths[way.to];
      if (to.out && v.trips > 0 && lane.ways.length > 1) continue;
      const dead = to.ways.length === 1 && paths[to.ways[0]].turns;
      const weight = (way.turns ? 0.06 : dead ? 0.12 : to.main ? 2 : 1) * (way.tight > 60 ? 1.5 : 1) / (1 + on[way.to].length * 0.7 + (to.out ? 0 : asking[to.to].length * 0.4));
      sum += weight;
      if (random() * sum < weight) best = id;
    }
    return best;
  }
  function entered(v) {
    v.trips -= 1;
    if (v.trips <= 0 && v.goal < 0 && net.outs.length) {
      const outs = net.outs.map((_, i) => i).filter((i) => Number.isFinite(fits[v.kind].far[i][v.path]));
      if (v.off) v.goal = wayOut(v);
      else if (outs.length) v.goal = outs[Math.floor(random() * outs.length)];
    }
    v.next = paths[v.path].out ? -1 : choose(v);
    if (v.next < 0 && !paths[v.path].out) v.next = paths[v.path].ways.find((id) => fits[v.kind].ok[id]) ?? paths[v.path].ways[0] ?? -1;
    v.stop = -1;
    if (DRIVEN[v.kind].stops) for (const s of stopsOn.get(v.path) ?? []) if (v.stop < 0 && s > v.s + 30) v.stop = s;
  }

  const spawn = world.spawn ?? { x: -999, y: -999 };
  {
    // somebody is always on the way already, only not where the owner comes in
    const away = [...(world.exits ?? []).map(({ arrive }) => ({ ...arrive, r: 120 })), { ...spawn, r: 100 }, ...Object.values(world.parking ?? {}).filter((p) => p?.x).map((p) => ({ x: p.x, y: p.y, r: 60 }))];
    if (hour !== null) for (let k = 0; road.length < most && k < most * 2; k += 1) {
      const kind = wanted();
      if (kind) settle(kind, away);
    }
    const kinds = shuffled(Object.entries(mix).flatMap(([kind, n]) => Array(n).fill(kind)), random);
    // each kind once first, the long ones before the streets fill up
    const first = Object.keys(mix).filter((kind) => fits[kind].any).sort((a, b) => need(b) - need(a));
    if (hour === null) for (let k = 0; road.length < most && k < most * 2; k += 1) {
      const kind = k < first.length ? first[k] : kinds[k % kinds.length];
      if (fits[kind].any) settle(kind, away);
    }
  }
  const comes = net.outs.map(() => random() * 4);

  // ---- the hour

  // The nearest road out from where it is, or -1.
  function wayOut(v) {
    const from = paths[v.path].to !== undefined && paths[v.path].at !== undefined ? paths[v.path].to : v.path;
    let best = -1;
    for (let i = 0; i < net.outs.length; i += 1) if (fits[v.kind].far[i][from] < (best < 0 ? Infinity : fits[v.kind].far[best][from])) best = i;
    return best;
  }
  // By the hour nobody comes who would have to go again at once.
  const lacks = (have, n) => hour === null || have <= n - 0.1;
  // A tram can't take a country road: such a kind comes and goes inside the town, where nobody is looking.
  const byRoad = (kind) => net.outs.some(({ comes: lane }) => fitOf(kind).ok[lane]);
  const unseen = (v, far = UNSEEN) => Math.hypot(v.x - it.seen.x, v.y - it.seen.y) > far + (v.tail ? 90 : 0);
  // The one to go home next: of the kind there's most too many of. null when the streets are as they should be.
  function tooMany(could = () => true) {
    const have = {};
    let active = 0;
    for (const v of road) if (!v.off) {
      have[v.kind] = (have[v.kind] ?? 0) + 1;
      active += 1;
    }
    let worst = active > most + 1 ? 0.2 : 0.9;
    let kind = null;
    for (const [one, n] of Object.entries(have)) if (n - (kindsNow[one] ?? 0) > worst && road.some((v) => v.kind === one && !v.off && could(v))) [kind, worst] = [one, n - (kindsNow[one] ?? 0)];
    return kind && road.find((v) => v.kind === kind && !v.off && could(v));
  }
  let since = 0;
  function follow(dt) {
    since += dt;
    if (since < 1) return;
    since = 0;
    const now = it.hour();
    if (now === null && hour === null) return;
    const jump = now === null || hour === null ? 24 : Math.abs(((now - hour + 36) % 24) - 12);
    hour = now;
    plan();
    // after a night's sleep (or in a world that stands still) it's changed at once, wherever nobody is looking
    if (jump > 0.75 || still) {
      for (let v = tooMany(unseen); v; v = tooMany(unseen)) leave(v);
      for (let k = 0; road.length < most && k < most; k += 1) {
        const kind = wanted();
        if (kind) settle(kind, [{ ...it.seen, r: UNSEEN }]);
      }
    }
    if (still) return;
    const active = road.reduce((n, v) => n + (v.off ? 0 : 1), 0);
    const townsfolk = wanted((one, have, n) => fitOf(one).any && have <= n - (active < most ? 0.1 : 0.9) && !byRoad(one));
    if (townsfolk) settle(townsfolk, [{ ...it.seen, r: UNSEEN }]);
    const v = tooMany();
    if (!v) return;
    v.off = true;
    v.trips = 0;
    v.goal = wayOut(v);
    v.offSince = clock;
  }

  // ---- looking ahead

  // How far the way is free of whoever isn't traffic, from its nose on: { d, who } into LOOK.
  const LOOK = { d: Infinity, who: null };
  function look(v, reach, aside, more = 0) {
    LOOK.d = Infinity;
    LOOK.who = null;
    const half = SHAPE[v.kind].wide + 3 + more;
    for (let d = 0; d <= reach; d += 9) {
      along(v, v.s + v.front + d, F);
      let { x, y } = F;
      if (aside) {
        along(v, v.s + v.front + d - 8, R);
        const far = Math.hypot(x - R.x, y - R.y) || 1;
        [x, y] = [x + ((y - R.y) / far) * aside, y - ((x - R.x) / far) * aside];
      }
      const who = grid.at(x, y, half, v.id);
      if (who) {
        LOOK.d = d;
        LOOK.who = who;
        break;
      }
    }
    return LOOK;
  }

  // How far its nose can go before it meets somebody who drives in front of it.
  function gapAhead(v) {
    const list = on[v.path];
    const nose = v.s + v.front;
    const p = paths[v.path];
    let room = Infinity;
    // nobody passes on the inside of somebody who is just getting past something
    const first = list[list.indexOf(v) - 1];
    if (first) {
      room = first.s - first.back - nose - GAP;
      if (p.at === undefined) return room;
    }
    let rest = p.length - nose;
    let way = p;
    let at;
    if (p.at === undefined) {
      if (p.out) return Infinity;
      if (!v.granted) {
        // the line, or somebody who drives into the crossing and isn't quite off this street yet
        let line = p.line - nose;
        for (const e of inside[p.to]) if (paths[e.way].from === p.id && e.v.path !== p.id) line = Math.min(line, rest + e.v.odo - e.start - e.v.back - GAP);
        return line;
      }
      way = paths[v.next];
      at = way.at;
      const list2 = on[v.next];
      if (list2.length) room = rest + list2.at(-1).s - list2.at(-1).back - GAP;
    } else {
      at = p.at;
      rest = -nose;
    }
    // somebody from the same lane who turns off another way, as long as the two ways are one
    const crossing = net.crossings[at];
    const n = crossing.ways.length;
    for (const e of inside[at]) {
      if (e.v === v) break; // whoever was let in later drives behind it
      if (e.way === way.id) continue;
      const tail = e.v.odo - e.start - e.v.back;
      if (paths[e.way].from !== way.from) {
        // it was let in before the other one was through, and waits short of its way
        const k = paths[e.way].slot * n + way.slot;
        if (tail <= crossing.last[k]) room = Math.min(room, rest + Math.max(0, crossing.first[way.slot * n + paths[e.way].slot]) - 5 - Math.max(0, SHAPE[v.kind].wide - 9) * 4);
        else if (crossing.shift[k] === crossing.shift[k]) room = Math.min(room, rest + tail + crossing.shift[k] - GAP); // it joined the same way: behind it
        continue;
      }
      if (tail <= crossing.last[paths[e.way].slot * n + way.slot]) {
        // one of them may cut the corner: as the crow flies counts too
        const back = e.v.tail ? e.v.tail.at(-1) : e.v;
        const again = crossing.first[way.slot * n + paths[e.way].slot];
        if (again >= 0) room = Math.min(room, Math.max(0, rest + again - 5));
        room = Math.min(room, rest + tail - GAP, Math.max(0, Math.hypot(back.x - v.x, back.y - v.y) - v.front * 0.8 - e.v.front * 0.8 - 4));
      }
    }
    const beyond = on[way.to];
    if (beyond.length) room = Math.min(room, rest + way.length + beyond.at(-1).s - beyond.at(-1).back - GAP);
    return Math.min(room, rest + way.length + held[way.to] - 4);
  }

  // ---- the crossings: whoever came first goes first, together with everybody who isn't in the way

  function roomBehind(lane, way) {
    const list = on[lane];
    const last = list.at(-1);
    let room = Math.min(paths[lane].length, held[lane]);
    // whoever drives on makes more room
    if (last) room = Math.min(room, last.s - last.back + (last.speed > 30 ? Math.min(45, Math.max(0, last.room ?? 0)) : 0));
    for (const e of inside[paths[way].at]) if (paths[e.way].to === lane && e.v.path !== lane) room -= e.v.front + e.v.back + GAP;
    return room;
  }
  // Somebody has left something standing there: the owner's bike, or the owner.
  function standsIn(way) {
    const p = paths[way];
    for (let k = 1; k < p.n; k += 3) {
      const who = grid.at(p.x[k], p.y[k], 9);
      if (who && !who.beside && (who.owner || who.r > 6)) return true;
    }
    return false;
  }
  const crosses = (crossing, a, b) => crossing.last[paths[a].slot * crossing.ways.length + paths[b].slot] >= 0;

  // Whoever has waited long keeps the crossing clear for itself, even while there's no room behind it yet; only not for ever.
  const patient = (v) => (clock - v.since) % 16 > 4;

  function takeTurns(crossing, dt) {
    const queue = asking[crossing.id];
    const now = inside[crossing.id];
    const { last } = crossing;
    const n = crossing.ways.length;
    for (let k = now.length - 1; k >= 0; k -= 1) if (now[k].v.odo - now[k].start - now[k].v.back > paths[now[k].way].length + paths[now[k].way].mouth + 1 || now[k].v.gone) {
      if (crossing.lock === now[k].v.id) crossing.lock = 0;
      now.splice(k, 1);
    }
    for (let k = 0; k < queue.length; k += 1) {
      const v = queue[k];
      if (v.gone || v.granted || v.spin || paths[v.path].to !== crossing.id) {
        queue.splice(k, 1);
        k -= 1;
        v.asked = false;
        continue;
      }
      const list = on[v.path];
      const at = list.indexOf(v);
      if ((at > 0 && !list[at - 1].granted) || v.hindered > 0 || crossing.lock || crossing.wait > clock) continue;
      const way = paths[v.next];
      const room = roomBehind(way.to, v.next) >= v.front + v.back + GAP + way.mouth;
      const blocked = v.idle > 1 && standsIn(v.next);
      if (!room || blocked) {
        v.held += dt;
        if (v.held > 2.5) {
          // no room there: another way, if there is one that has
          v.held = 0;
          const other = shuffled(paths[v.path].ways, random).find((id) => id !== v.next && fits[v.kind].ok[id] && roomBehind(paths[id].to, id) >= v.front + v.back + GAP + paths[id].mouth && !standsIn(id));
          if (other !== undefined) v.next = other;
        }
        continue;
      }
      v.held = 0;
      let free = true;
      for (const e of now) if (e.way !== v.next && paths[e.way].from !== way.from && e.v.odo - e.start - e.v.back <= last[paths[e.way].slot * n + way.slot] && crossing.first[way.slot * n + paths[e.way].slot] < v.front + 34) {
        free = false;
        break;
      }
      // who has waited a while for the crossing isn't passed by anybody who'd be in the way, and nobody who waits for room
      // in the same street ever is
      if (free) for (let j = 0; j < k; j += 1) if (!queue[j].hindered && paths[queue[j].next].from !== way.from && (paths[queue[j].next].to === way.to || (clock - queue[j].since > PATIENCE && (!queue[j].held || patient(queue[j])) && (crosses(crossing, v.next, queue[j].next) || crosses(crossing, queue[j].next, v.next))))) {
        free = false;
        break;
      }
      if (!free) continue;
      v.granted = true;
      v.asked = false;
      now.push({ v, way: v.next, start: v.odo + paths[v.path].length - v.s });
      queue.splice(k, 1);
      k -= 1;
    }
  }

  // ---- getting past what stands in the way

  const across = (lane, s) => paths[lane.twin].length * (1 - s / lane.length); // the same place on the lane beside it
  // It doesn't need the other lane any more.
  function lets(v) {
    if (v.holds >= 0) held[v.holds] = Infinity;
    v.holds = -1;
  }
  // Out into the other lane, past it and back, when that's free for long enough. Whoever comes there waits meanwhile.
  function overtakes(v) {
    const lane = paths[v.path];
    const own = v.front + v.back;
    if (own > 210 || held[lane.twin] !== Infinity || v.aside || v.granted) return false;
    let last = 0;
    for (let d = 0; d < last + own + 24; d += 8) {
      if (d > 300) return false;
      along(v, v.s + v.front + d, F);
      if (grid.at(F.x, F.y, SHAPE[v.kind].wide + 3, v.id)) last = d;
    }
    const until = v.s + v.front + last + v.back + 24;
    if (until + v.front > lane.length - 6) return false;
    for (const o of on[v.path]) if (o !== v && o.s > v.s && o.s - o.back < until + v.front + 12) return false;
    // whoever comes there leaves it room to turn back in
    const [from, to] = [across(lane, until + v.front + 40), across(lane, v.s - v.back)];
    for (const o of on[lane.twin]) if (o.s + o.front + (o.speed * o.speed) / 200 > from - 16 && o.s - o.back < to + 12) return false;
    if (!lane.out) for (const e of inside[lane.to]) if (paths[e.way].to === lane.twin && e.v.path !== lane.twin && e.v.odo - e.start - paths[e.way].length + e.v.front + (e.v.speed * e.v.speed) / 200 > from - 16) return false;
    // a little more room than it needs, so a bend on the way past doesn't stop it halfway
    const swing = [BESIDE, BESIDE + 7].find((aside) => !look(v, last + own + 10, aside, 2).who);
    if (!swing) return false;
    held[lane.twin] = from;
    Object.assign(v, { swing, until, holds: lane.twin });
    return true;
  }
  // Round what stands in a crossing or right in front of it, a little to one side, alone.
  function swerves(v) {
    const crossing = net.crossings[paths[v.path].at ?? paths[v.path].to];
    if (!crossing || (crossing.lock && crossing.lock !== v.id)) return false;
    const lane = paths[v.path].at === undefined;
    const way = paths[v.next];
    // it takes its turn right away, when it's the first in its lane and there's room behind the crossing
    const early = lane && !v.granted;
    if (early && (!way || on[v.path][0] !== v || paths[v.path].length - v.s - v.front > 130 || roomBehind(way.to, v.next) < v.front + v.back + GAP + way.mouth)) return false;
    if (inside[crossing.id].some(({ v: o }) => o !== v && o.idle < 1)) {
      crossing.wait = clock + 1.5; // the others first, and nobody new
      return false;
    }
    const reach = 54 + v.back;
    for (const aside of [11, -11, 17, -17, 24, 30, -23]) if (aside !== v.swing && !look(v, reach, aside, v.waited > 5 ? 0 : 4).who && !meetsOne(v, reach, aside)) {
      crossing.lock = v.id;
      v.swing = aside;
      v.until = v.s + 40;
      if (early) {
        v.granted = true;
        inside[crossing.id].push({ v, way: v.next, start: v.odo + paths[v.path].length - v.s });
      }
      return true;
    }
    return false;
  }
  // Does somebody else who drives stand where it would go?
  function meetsOne(v, reach, aside) {
    const around = road.filter((o) => o !== v && Math.abs(o.x - v.x) < 190 && Math.abs(o.y - v.y) < 190);
    if (!around.length) return false;
    const half = SHAPE[v.kind].wide + 3;
    for (let d = 8; d <= reach; d += 8) {
      along(v, v.s + v.front + d, F);
      along(v, v.s + v.front + d - 8, R);
      const far = Math.hypot(F.x - R.x, F.y - R.y) || 1;
      const [x, y] = [F.x + ((F.y - R.y) / far) * aside, F.y - ((F.x - R.x) / far) * aside];
      for (const o of around) if (touches(o, SHAPE[o.kind].long, SHAPE[o.kind].wide, x, y, half) || o.tail?.some((part, k) => touches(part, SHAPE[o.kind].tail[k].long, SHAPE[o.kind].wide, x, y, half))) return true;
    }
    return false;
  }
  // Back where it came from, when nothing else helps.
  function turnsRound(v) {
    const lane = paths[v.path];
    const own = v.front + v.back;
    const twin = paths[lane.twin];
    if (own > 48 || held[twin.id] !== Infinity || v.aside || v.granted || v.tail) return false;
    const s = across(lane, v.s);
    if (s < own / 2 + 4 || s > twin.length - own / 2 - 4) return false;
    for (const o of on[twin.id]) if (o.s + o.front + (o.speed * o.speed) / 200 > s - own / 2 - 40 && o.s - o.back < s + own / 2 + 16) return false;
    pointAt(twin, s, F);
    if (grid.at(F.x, F.y, v.front + 4, v.id) || grid.at((F.x + v.x) / 2, (F.y + v.y) / 2, 17, v.id)) return false;
    ghosts.push({ x: v.x, y: v.y, r: 14, id: v.id, until: clock + 1.1 });
    on[v.path].splice(on[v.path].indexOf(v), 1);
    const list = on[twin.id];
    let at = list.length;
    while (at > 0 && list[at - 1].s < s) at -= 1;
    list.splice(at, 0, v);
    Object.assign(v, { path: twin.id, s, past: [], spin: { x: v.x, y: v.y, angle: v.angle, at: 0 }, speed: 0, idle: 0, waited: 0, retry: 2, asked: false, goal: -1, trips: v.off ? 0 : 4, held: 0 });
    entered(v);
    return true;
  }
  function spun(v) {
    const { spin } = v;
    pointAt(paths[v.path], v.s, F);
    const [mx, my] = [(spin.x + F.x) / 2, (spin.y + F.y) / 2];
    const [hx, hy] = [spin.x - mx, spin.y - my];
    const r = Math.hypot(hx, hy);
    const a = spin.at * Math.PI;
    v.x = mx + hx * Math.cos(a) + Math.cos(spin.angle) * r * Math.sin(a);
    v.y = my + hy * Math.cos(a) + Math.sin(spin.angle) * r * Math.sin(a);
    turnTo(v, spin.angle - a);
    if (spin.at >= 1) v.spin = null;
    return v;
  }

  // ---- one moment

  // What it does next: how fast it wants to be.
  function think(v, dt, events) {
    const p = paths[v.path];
    const nose = v.s + v.front;
    const lane = p.at === undefined;
    v.age += dt;
    let room = gapAhead(v);
    if (lane && held[p.id] !== Infinity && !v.aside) {
      const line = held[p.id] - nose;
      if (line > -6) room = Math.min(room, line);
    }
    const reach = (v.speed * v.speed) / (2 * BRAKE) + 30;
    const { d, who } = look(v, reach, v.aside);
    const mine = d - 12;
    v.hindered = who && !who.beside && mine < room ? 1 : 0;
    room = Math.min(room, mine);
    if (v.swing || Math.abs(v.aside) > 3) {
      // beside its lane it looks out for everybody; and it goes no further there than it said
      if (v.swing && v.holds >= 0) room = Math.min(room, v.until + 3 - v.s);
      if (meetsOne(v, v.swing && v.holds >= 0 ? Math.max(8, Math.min(26, v.until + 3 - v.s)) : 26, v.aside)) {
        room = 0;
        v.hindered = 1;
      }
    }
    if (v.stop >= 0) room = Math.min(room, v.stop - v.s);
    if (v.pause > 0) {
      v.pause -= dt;
      room = 0;
      v.idle = 0;
      if (v.pause <= 0) events.push({ type: "leaves", x: v.x, y: v.y, kind: v.kind });
    } else if (v.stop >= 0 && v.stop - v.s < 2 && v.speed < 20) {
      v.stop = -1;
      v.pause = 3.5 + random() * 3;
      events.push({ type: "stops", x: v.x, y: v.y, kind: v.kind });
    }
    v.room = room;

    // asks for its turn in time to drive on without stopping
    if (lane && !p.out && !v.granted && !v.asked && !v.swing && v.stop < 0 && v.pause < 0.6 && Math.abs(v.aside) < 1 && p.line - nose < (v.speed * v.speed) / 240 + 48) {
      v.asked = true;
      v.since = clock;
      v.held = 0;
      asking[p.to].push(v);
    }

    // held up by somebody: the horn, then round them, or back
    if (v.hindered && room < 14 && v.pause <= 0) {
      v.waited += dt;
      if (who?.owner && v.waited > 0.35 && v.age - v.honked > 5) {
        v.honked = v.age;
        events.push({ type: "horn", x: v.x, y: v.y, kind: v.kind });
      }
      if (v.waited > v.retry) {
        v.retry = v.waited + 0.6;
        if (!lane || v.granted) swerves(v);
        else if (v.swing) {
          if (v.swing === BESIDE && !look(v, reach, BESIDE + 7).who && !meetsOne(v, reach, BESIDE + 7)) v.swing += 7; // a little further out
        }
        else overtakes(v) || (v.waited > 4 && swerves(v)) || (v.waited > 11 && turnsRound(v));
      }
    } else if (!v.swing) {
      v.waited = 0;
      v.retry = 2;
    }
    if (v.swing) {
      // back into its own lane once that's free beside it and ahead
      const past = !lane || v.s >= v.until - 2 || (v.until - v.s < 40 && !look(v, 44, 0).who);
      if (past && Math.abs(v.aside - v.swing) < 1) {
        let clear = !look(v, 40, 0).who;
        for (let s = -v.back; clear && s < v.front; s += 9) {
          along(v, v.s + s, F);
          clear = !grid.at(F.x, F.y, SHAPE[v.kind].wide + 4, v.id);
        }
        if (clear && lane) clear = on[v.path].every((o) => o === v || Math.abs(o.aside - v.aside) < 17 || o.s + o.front < v.s - v.back - 4 || o.s - o.back > nose + 8);
        if (clear) v.swing = 0;
      }
    }

    let goal = Math.min(v.top, capAt(p, v.s + 6), Math.sqrt(2 * BRAKE * Math.max(0, room)));
    if (lane && v.next >= 0) goal = Math.min(goal, Math.sqrt(capAt(paths[v.next], 0) ** 2 + 160 * Math.max(0, p.length - v.s)));
    if (v.swing || Math.abs(v.aside) > 1) goal = Math.min(goal, 44);
    const pull = DRIVEN[v.kind].pull * (1.15 - (0.5 * v.speed) / v.top);
    const before = v.speed;
    v.speed = v.speed < goal ? Math.min(goal, v.speed + pull * dt) : Math.max(goal, v.speed - BRAKE * 1.7 * dt);
    if (room <= 0.5) v.speed = 0;
    v.idle = v.speed < 3 && v.pause <= 0 ? v.idle + dt : 0;
    // its brake lights: a moment longer than it brakes, so they don't flicker
    v.braked = before - v.speed > 40 * dt || v.speed < 3 ? 0.35 : Math.max(0, (v.braked ?? 0) - dt);
    v.brakes = v.braked > 0;
  }

  function move(v, dt) {
    const gone = v.speed * dt;
    if (v.spin) {
      v.spin.at = Math.min(1, v.spin.at + dt / 1.5);
      v.wheel += 34 * dt;
      put(v);
      return;
    }
    if (v.aside !== v.swing) {
      // steers out and back in as it rolls
      const side = Math.sign(v.swing - v.aside) * Math.min(Math.abs(v.swing - v.aside), Math.max(12, v.speed * 0.8) * dt);
      v.aside += side;
      const lean = Math.max(-0.6, Math.min(0.6, Math.atan2(side, Math.max(gone, 0.3))));
      v.slide += (lean - v.slide) * Math.min(1, dt * 8);
      if (v.aside === 0 && v.swing === 0) lets(v);
    } else if (v.slide) v.slide = Math.abs(v.slide) < 0.02 ? 0 : v.slide * Math.max(0, 1 - dt * 8);
    if (v.tail) for (const part of v.tail) if (part.aside !== v.aside) part.aside += Math.sign(v.aside - part.aside) * Math.min(Math.abs(v.aside - part.aside), gone * 0.8);
    if (!gone && !v.aside && !v.slide) return;
    v.s += gone;
    v.odo += gone;
    v.wheel += gone;
    if (v.legs) {
      moveLegs(v, gone, v.speed);
      if (v.tail) for (const part of v.tail) if (part.legs) moveLegs(part, gone, v.speed);
    }
    let p = paths[v.path];
    while (v.s > p.length && !p.out) {
      if (p.at === undefined && v.next < 0) break;
      const list = on[v.path];
      list.splice(list.indexOf(v), 1);
      v.past.unshift(v.path);
      if (v.past.length > 5) v.past.pop();
      v.s -= p.length;
      v.until -= p.length;
      const lane = p.at === undefined;
      v.path = lane ? v.next : p.to;
      on[v.path].push(v);
      p = paths[v.path];
      if (lane) v.next = p.to;
      else {
        v.granted = false;
        v.held = 0;
        entered(v);
      }
    }
    put(v);
  }

  function leave(v) {
    v.gone = true;
    on[v.path].splice(on[v.path].indexOf(v), 1);
    road.splice(road.indexOf(v), 1);
    all.splice(all.indexOf(v), 1);
    lets(v);
    for (const e of inside) for (let k = e.length - 1; k >= 0; k -= 1) if (e[k].v === v) e.splice(k, 1);
  }

  function step(dt, events) {
    clock += dt;
    for (let k = ghosts.length - 1; k >= 0; k -= 1) {
      if (ghosts[k].until < clock) ghosts.splice(k, 1);
      else grid.add(ghosts[k], 14);
    }
    // who drives beside its lane is in everybody's way
    for (const v of road) if (Math.abs(v.aside) > 3) {
      for (let s = -v.back + 8; s < v.front; s += 16) {
        along(v, v.s + s, F);
        along(v, v.s + s - 6, R);
        const far = Math.hypot(F.x - R.x, F.y - R.y) || 1;
        grid.add({ x: F.x + ((F.y - R.y) / far) * v.aside, y: F.y - ((F.x - R.x) / far) * v.aside, r: SHAPE[v.kind].wide, id: v.id, beside: true }, 14);
      }
    }
    for (const crossing of net.crossings) if (asking[crossing.id].length || inside[crossing.id].length) takeTurns(crossing, dt);
    for (const v of road) if (!v.spin) think(v, dt, events);
    for (const v of road) move(v, dt);
    for (let k = road.length - 1; k >= 0; k -= 1) {
      const v = road[k];
      // out of the world by the road; and nobody waits for ever where nobody sees it
      if ((paths[v.path].out && v.s - v.back > paths[v.path].length) || (v.idle > 40 && Math.hypot(v.x - it.seen.x, v.y - it.seen.y) > 460)) leave(v);
      else if (v.off && (v.goal < 0 || clock - v.offSince > 90) && unseen(v)) leave(v); // no road out for it
    }
    follow(dt);
    // others come in for those who left
    let missing = most - road.length;
    if (hour !== null) for (const v of road) if (v.off) missing += 1; // whoever is on the way out doesn't count any more
    if (missing > 0) for (let k = 0; k < Math.max(1, comes.length); k += 1) {
      if (!comes.length) {
        const kind = wanted();
        if (kind) settle(kind, [{ ...it.seen, r: 520 }]);
        break;
      }
      comes[k] -= dt;
      if (comes[k] > 0) continue;
      const lane = net.outs[k].comes;
      const last = on[lane].at(-1);
      const kind = wanted((one, have, n) => fitOf(one).ok[lane] && lacks(have, n));
      if (missing > 0 && kind && held[lane] > 160 && (!last || last.s - last.back > SHAPE[kind].long + 30)) {
        make(kind, lane, 0);
        missing -= 1;
        comes[k] = (missing > 5 ? 1 : 2.5) + random() * 3;
      } else comes[k] = 0.8;
    }
  }

  return { net, step, follow };
}

// Where each kind can drive: a tram or a lorry with a trailer only through streets long enough to stand in and bends wide
// enough, and never where it would have to turn round. far: from each lane to each road out.
function netFor(net, kind) {
  const { long, back } = SHAPE[kind];
  const room = long + back + GAP;
  const big = long + back > 48;
  const bend = long + back > 90 ? 29 : 24;
  const ok = new Uint8Array(net.paths.length);
  for (const lane of net.lanes) ok[lane.id] = lane.length >= room ? 1 : 0;
  for (const p of net.paths) if (p.at !== undefined) ok[p.id] = (big && p.tight < bend) || net.paths[p.to].length < room + p.mouth + 1 ? 0 : 1;
  for (let again = true; again; ) {
    again = false;
    for (const p of net.paths) {
      if (!ok[p.id]) continue;
      if (p.at !== undefined ? !ok[p.to] || !ok[p.from] : !p.out && !p.ways.some((id) => ok[id])) {
        ok[p.id] = 0;
        again = true;
      }
    }
  }
  const far = net.outs.map(({ leaves }) => {
    const best = new Float32Array(net.paths.length).fill(Infinity);
    if (!ok[leaves]) return best;
    best[leaves] = 0;
    for (let again = true; again; ) {
      again = false;
      for (const lane of net.lanes) if (ok[lane.id]) for (const id of lane.ways) {
        const way = net.paths[id];
        if (!ok[id]) continue;
        const d = lane.length + way.length + best[way.to];
        if (d < best[lane.id] - 0.5) {
          best[lane.id] = d;
          again = true;
        }
      }
    }
    return best;
  });
  return { ok, far, any: net.lanes.some((lane) => ok[lane.id]) };
}

// ---------------------------------------------------------------- over the roofs

// Straight lanes high above the town, each at its own height, so nobody ever meets. Only their shadows touch the ground.
const FLIES = { neon: { lanes: 8, each: 420, speed: [70, 120], z: [92, 150] }, orbit: { lanes: 3, each: 1500, speed: [46, 70], z: [80, 120] }, rift: { lanes: 4, each: 900, speed: [30, 52], z: [60, 110], waves: 34 } };
function inTheAir(it) {
  const { world, biome, random, all, still, density } = it;
  const how = FLIES[biome];
  if (!how || !world.w) return { step: () => {} };
  const flying = [];
  const home = []; // who doesn't fly at this hour; they come and go where the lanes begin, beyond the edge
  const past = 130; // px they fly on beyond the edge
  for (let k = 0; k < how.lanes; k += 1) {
    const down = k % 3 === 2;
    const [size, span] = down ? [world.w, world.h] : [world.h, world.w];
    const line = { down, at: size * (0.12 + (0.76 * (k + 0.2 + random() * 0.6)) / how.lanes), dir: k % 2 ? -1 : 1, span: span + past * 2, speed: how.speed[0] + random() * (how.speed[1] - how.speed[0]), z: how.z[0] + ((how.z[1] - how.z[0]) * ((k * 5) % how.lanes)) / how.lanes };
    const n = Math.max(1, Math.round((line.span / how.each) * density * 0.5));
    for (let i = 0; i < n; i += 1) {
      it.made += 1;
      const v = Object.assign(trafficVehicle(biome, "flyer", `${world.seed}:air:${it.made}`), { id: it.made, layer: "air", line, s: ((i + random() * 0.5) / n) * line.span, z: line.z, speed: still ? 0 : line.speed });
      Object.defineProperty(v, "line", { enumerable: false });
      flying.push(v);
      all.push(v);
      place(v);
    }
  }
  const many = () => (it.hour() === null ? Infinity : Math.round((flying.length + home.length) * flownAt(biome, it.hour())));
  function lands(v) {
    flying.splice(flying.indexOf(v), 1);
    all.splice(all.indexOf(v), 1);
    home.push(v);
  }
  while (flying.length > many()) lands(flying[Math.floor(random() * flying.length)]);
  function place(v) {
    const { line } = v;
    const s = line.dir > 0 ? v.s - past : line.span - past - v.s;
    const wave = how.waves ? Math.sin(s / 260 + line.at) * how.waves : 0;
    const slope = how.waves ? (Math.cos(s / 260 + line.at) * how.waves) / 260 : 0;
    [v.x, v.y] = line.down ? [line.at + wave, s] : [s, line.at + wave];
    turnTo(v, line.down ? Math.atan2(line.dir, slope * line.dir) : Math.atan2(slope * line.dir, line.dir));
  }
  return {
    step(dt) {
      const most = many();
      for (let k = flying.length - 1; k >= 0; k -= 1) {
        const v = flying[k];
        v.s += v.speed * dt;
        v.wheel += v.speed * dt;
        if (v.s >= v.line.span) {
          v.s %= v.line.span;
          if (flying.length > most) {
            lands(v);
            continue;
          }
        }
        place(v);
      }
      if (flying.length >= most || !home.length) return;
      const next = home.findIndex((v) => flying.every((o) => o.line !== v.line || (o.s > 150 && o.s < o.line.span - 150)));
      if (next < 0) return;
      const [v] = home.splice(next, 1);
      v.s = 0;
      place(v);
      flying.push(v);
      all.push(v);
    },
  };
}

// ---------------------------------------------------------------- on the water

// Boats go round along the shore, each round at its own distance from it; between the first two rounds some lie at anchor.
const SAILS = {
  fishing: { top: 34, pull: 16 },
  sailing: { top: 27, pull: 9 },
  ferry: { top: 42, pull: 12 },
};
const BOATS = {
  meadow: { most: 9, kinds: ["sailing", "fishing", "sailing", "ferry"] },
  harbor: { most: 15, kinds: ["fishing", "ferry", "sailing", "fishing", "ferry"] },
  sand: { most: 8, kinds: ["sailing", "fishing", "sailing"] },
  neon: { most: 4, kinds: ["ferry", "fishing"] },
  cave: { most: 3, kinds: ["fishing"] },
};
const ANCHORED = 6; // tiles from the shore
function atSea(it) {
  const { world, biome, random, all, grid, still, density } = it;
  const { kinds, most = 0 } = BOATS[biome] ?? {};
  const rounds = kinds && world.sea ? seaRounds(world.sea, world.tilesW, world.tilesH, TILE, [3.5, ANCHORED, 8.5, 13.5]) : [];
  const afloat = [];
  const F = { x: 0, y: 0 };
  const make = (kind, round, s, extra = {}) => {
    it.made += 1;
    const v = Object.assign(trafficVehicle(biome, kind, `${world.seed}:sea:${it.made}`), { id: it.made, layer: "sea", s, age: random() * 9, waited: 0, honked: -99, top: SAILS[kind].top * (0.85 + random() * 0.3), ...extra });
    Object.defineProperty(v, "round", { value: round, enumerable: false });
    v.speed = still || v.anchored || (it.hour() !== null && restsAt(biome, kind, round.level > 8, it.hour(), it.made)) ? 0 : v.top;
    place(v);
    afloat.push(v);
    all.push(v);
    return v;
  };
  function place(v) {
    const { path } = v.round;
    pointAt(path, (v.s + 14) % path.length, F);
    const [x, y] = [F.x, F.y];
    pointAt(path, (v.s - 14 + path.length) % path.length, F);
    v.x = (x + F.x) / 2;
    v.y = (y + F.y) / 2;
    turnTo(v, Math.atan2(y - F.y, x - F.x));
  }
  const sailed = rounds.filter((r) => r.level !== ANCHORED);
  const px = rounds.reduce((sum, r) => sum + r.path.length, 0) || 1;
  const outside = sailed.some((r) => r.level > 8);
  let turn = kinds ? Math.floor(random() * kinds.length) : 0;
  for (const round of rounds) {
    const { path, level } = round;
    const n = Math.min(Math.floor(path.length / 420), Math.round((path.length / px) * most * density));
    round.boats = [];
    for (let i = 0; i < n; i += 1) {
      const s = ((i + random() * 0.5) / n) * path.length;
      if (level === ANCHORED) {
        make("fishing", round, s, { anchored: true });
        continue;
      }
      // the big ones stay further out
      let kind = kinds[turn++ % kinds.length];
      if (kind === "ferry" && level < 8 && outside) kind = "sailing";
      round.boats.push(make(kind, round, s));
    }
  }
  return {
    rounds,
    step(dt, events) {
      for (const v of afloat) {
        v.age += dt;
        if (v.anchored) continue;
        const { path, boats } = v.round;
        const long = SHAPE[v.kind].long / 2;
        let room = Infinity;
        for (const o of boats) if (o !== v) room = Math.min(room, ((o.s - v.s + path.length) % path.length) - long - SHAPE[o.kind].long / 2 - 30);
        // the owner in a boat, or somebody else who swims in the way
        let who = null;
        for (let d = 0; d < 70 && !who; d += 10) {
          pointAt(path, (v.s + long + d) % path.length, F);
          who = grid.at(F.x, F.y, SHAPE[v.kind].wide + 4);
          if (who) room = Math.min(room, d - 16);
        }
        if (who?.owner && room < 14) {
          v.waited += dt;
          if (v.waited > 0.5 && v.age - v.honked > 7) {
            v.honked = v.age;
            events.push({ type: "horn", x: v.x, y: v.y, kind: v.kind });
          }
        } else v.waited = 0;
        // by night most of them lie still with a lamp lit
        const rests = it.hour() !== null && restsAt(biome, v.kind, v.round.level > 8, it.hour(), v.id);
        const goal = rests ? 0 : Math.min(v.top, Math.sqrt(2 * 34 * Math.max(0, room)));
        v.speed = v.speed < goal ? Math.min(goal, v.speed + SAILS[v.kind].pull * dt) : Math.max(goal, v.speed - 60 * dt);
        v.s = (v.s + v.speed * dt) % path.length;
        v.wheel += v.speed * dt;
        place(v);
      }
    },
  };
}
