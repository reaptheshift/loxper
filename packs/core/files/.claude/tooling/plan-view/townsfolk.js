// Loxper world: the people who live in the city. They walk the pavements between doors, stalls, parks and the big build,
// stop when they meet and talk (what they say: folk-voice.js), jump out of the way of the owner's bike and cheer when a
// piece goes in. They never block the owner. Pure: no DOM, no canvas; world.js draws them.

import { SURFACE, TILE } from "./city-kit.js";
import { newGait, standStill, walkOn } from "./player-art.js";
import { createRandom, hashString } from "./world-art.js";
import { personality } from "./folk-voice.js";
import { dress } from "./folk-wear.js";

// ---------------------------------------------------------------- finding the way

// What a step costs, by the ground: pavements first, a road only to get across.
const COST = {
  [SURFACE.WALK]: 2, [SURFACE.PLAZA]: 2, [SURFACE.CROSSING]: 2, [SURFACE.BRIDGE]: 2, [SURFACE.PARK]: 3, [SURFACE.ALLEY]: 3,
  [SURFACE.GROUND]: 5, [SURFACE.LOT]: 7, [SURFACE.SITE]: 9, [SURFACE.ROAD]: 11,
};
const STREET = new Set([SURFACE.WALK, SURFACE.PLAZA, SURFACE.PARK, SURFACE.ALLEY]);
const FAR = 420; // the most a way may cost
const RING = 16; // more than the dearest step

export function createRouter({ tilesW: W, tilesH: H, solid, surface }) {
  const cost = Uint8Array.from(surface, (kind, i) => (solid[i] ? 0 : COST[kind] ?? 0));
  const best = new Uint16Array(W * H);
  const from = new Int32Array(W * H);
  const seen = new Uint32Array(W * H);
  const rings = Array.from({ length: RING }, () => []);
  let round = 0;
  const free = (x, y) => {
    const [tx, ty] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    return tx >= 0 && ty >= 0 && tx < W && ty < H && cost[ty * W + tx] > 0;
  };

  // The cheapest way over the tiles, or null: [start, …, goal].
  function find(start, goal) {
    if (!cost[start] || !cost[goal]) return null;
    round += 1;
    for (const ring of rings) ring.length = 0;
    best[start] = 0;
    from[start] = -1;
    seen[start] = round;
    rings[0].push(start);
    for (let at = 0, empty = 0; at <= FAR && empty < RING; at += 1) {
      const ring = rings[at % RING];
      empty = ring.length ? 0 : empty + 1;
      while (ring.length) {
        const tile = ring.pop();
        if (best[tile] !== at) continue; // a cheaper way was found since
        if (tile === goal) {
          const path = [];
          for (let i = goal; i !== -1; i = from[i]) path.push(i);
          return path.reverse();
        }
        const x = tile % W;
        for (const next of [x + 1 < W ? tile + 1 : -1, x ? tile - 1 : -1, tile + W < W * H ? tile + W : -1, tile - W]) {
          if (next < 0 || !cost[next]) continue;
          const sum = at + cost[next];
          if (seen[next] === round && best[next] <= sum) continue;
          seen[next] = round;
          best[next] = sum;
          from[next] = tile;
          rings[sum % RING].push(next);
        }
      }
    }
    return null;
  }

  // Is the straight line as good as the way around over the tiles? (no walls on it, and no worse ground)
  function straight(a, b, worst) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
    for (let i = 0; i <= steps; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      for (const side of [-4, 4]) {
        const here = cost[Math.floor((y - 1) / TILE) * W + Math.floor((x + side) / TILE)];
        if (!here || here > worst) return false;
      }
    }
    return true;
  }

  // A way as points to walk to. lane: how far beside the middle of the tiles this one walks, so nobody walks in a row.
  function way(a, b, lane = { x: 0, y: 0 }) {
    const tileOf = (p) => Math.floor((p.y - 1) / TILE) * W + Math.floor(p.x / TILE);
    const tiles = find(tileOf(a), tileOf(b));
    if (!tiles) return null;
    const points = tiles.map((i) => ({ x: (i % W) * TILE + 8 + lane.x, y: Math.floor(i / W) * TILE + 11 + lane.y }));
    points[0] = { x: a.x, y: a.y };
    points[points.length - 1] = { x: b.x, y: b.y };
    const out = [];
    let at = 0;
    while (at < points.length - 1) {
      let to = at + 1;
      let worst = cost[tiles[at]];
      for (let k = at + 1; k < Math.min(points.length, at + 14); k += 1) {
        worst = Math.max(worst, cost[tiles[k]]);
        if (straight(points[at], points[k], worst)) to = k;
      }
      out.push(points[to]);
      at = to;
    }
    return out;
  }
  return { way, free, costAt: (x, y) => cost[Math.floor((y - 1) / TILE) * W + Math.floor(x / TILE)] ?? 0 };
}

// ---------------------------------------------------------------- the town

const dirTo = (dx, dy) => (Math.abs(dx) > Math.abs(dy) * 0.9 ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
export const FOLK = { least: 12, most: 130, tilesEach: 18 };

// How people move in each place. pace: how quick; stay: how long they stand about; float: px off the ground in the middle
// of a step, where there's little to hold them down; breath: it shows in the cold.
export const MANNERS = {
  meadow: { pace: 0.95, stay: 1 },
  sand: { pace: 0.8, stay: 1.35 },
  snow: { pace: 1.15, stay: 0.7, breath: true },
  neon: { pace: 1.25, stay: 0.7 },
  rust: { pace: 1, stay: 1 },
  harbor: { pace: 0.92, stay: 1.2 },
  orbit: { pace: 0.85, stay: 1, float: 5 },
};

// Where people go: doors, stalls, squares, parks, and the fence around the big build. dir: where they look there.
function placesOf(world, router, random) {
  const places = [];
  const add = (x, y, dir, kind) => router.free(x, y - 1) && router.costAt(x, y) < COST[SURFACE.SITE] && places.push({ x: Math.round(x), y: Math.round(y), dir, kind, taken: null });
  for (const b of world.buildings) add(b.x + b.w / 2, b.y + b.h + 7, random() < 0.5 ? "down" : "up", "door");
  for (const t of world.things) add(t.x + t.w / 2, t.y + t.h + 9, "up", "thing");
  for (const p of world.props) {
    if (p.kind === "stall") for (const dx of [10, 38]) add(p.x + dx, p.y + p.h + 7, "up", "stall");
    if (["fountain", "statue", "landmark"].includes(p.kind)) for (const [dx, dy, dir] of [[p.w * 0.3, p.h + 9, "up"], [-9, p.h * 0.7, "right"], [p.w + 9, p.h * 0.7, "left"]]) add(p.x + dx, p.y + dy, dir, "sight");
    if (p.kind === "bench") add(p.x + p.w / 2, p.y + p.h + 7, "down", "bench");
  }
  if (world.site) {
    const { x, y, w, h } = world.site;
    for (let i = 0; i < 12; i += 1) {
      add(x + (w * (i + 0.5)) / 12, y + h + 10, "up", "build");
      add(x - 10, y + (h * (i + 0.5)) / 12, "right", "build");
      add(x + w + 10, y + (h * (i + 0.5)) / 12, "left", "build");
    }
  }
  const { tilesW: W, surface, solid } = world;
  const open = [];
  for (let i = 0; i < surface.length; i += 1) if (!solid[i] && STREET.has(surface[i])) open.push(i);
  for (let k = 0; k < Math.min(open.length, 90); k += 1) {
    const i = open[Math.floor(random() * open.length)];
    add((i % W) * TILE + 8, Math.floor(i / W) * TILE + 11, ["down", "left", "right", "down"][Math.floor(random() * 4)], "open");
  }
  return { places, streets: open.length };
}

export function createTown(world, { count = null, voice = () => [] } = {}) {
  const random = createRandom(hashString(`${world.seed}:${world.biome}:folk`));
  const router = createRouter(world);
  const { places, streets } = placesOf(world, router, random);
  const wanted = count ?? (world.empty ? 5 : Math.max(FOLK.least, Math.min(FOLK.most, Math.round(streets / FOLK.tilesEach))));
  const manners = MANNERS[world.biome] ?? MANNERS.meadow;
  const town = { t: 0, manners, router, places, random, people: [], chats: [], voice, nextMeet: 1.5, nextLook: 0 };
  // nobody stands where the owner walks in
  const spots = places.filter((at) => !world.spawn || Math.hypot(at.x - world.spawn.x, at.y - world.spawn.y) > 40).sort(() => random() - 0.5);
  for (let i = 0; i < Math.min(wanted, spots.length); i += 1) {
    const at = spots[i];
    const seed = Math.floor(random() * 1e6);
    const who = personality(world.biome, i, seed);
    const person = {
      id: `folk:${i}`, ...who, ...dress(world.biome, who.job, seed), look: `${world.biome}:${seed}`,
      x: at.x, y: at.y, dir: at.dir, gait: newGait(), state: "stay", until: 1 + random() * 9, since: 0,
      pace: (27 + random() * 17) * manners.pace, lane: { x: Math.round(random() * 8 - 4), y: Math.round(random() * 4 - 2) },
      place: at, path: null, chat: null, social: random() * 12, hop: null, held: false,
    };
    at.taken = person.id;
    town.people.push(person);
  }
  return town;
}

export const findPerson = (town, id) => town?.people.find((p) => p.id === id) ?? null;

// ---------------------------------------------------------------- what they do

const ROUTES_A_FRAME = 2;
const MEET = 30; // px
const TALK_GAP = 17; // px between two who talk

// now: { player: { x, y } | null, vehicle: { x, y, vx, vy } | null, still (nobody moves) }. Returns what happened:
// { type: "jump", person } | { type: "meet", chat } | { type: "say", person, text }.
export function stepTown(town, dt, now = {}) {
  const events = [];
  const time = Math.min(0.1, Math.max(0, dt));
  town.t += time;
  if (now.still) return events;
  if (now.vehicle) dodge(town, now.vehicle, events);
  let routes = ROUTES_A_FRAME;
  for (const p of town.people) {
    if (p.held) continue;
    if (p.state === "walk") walk(town, p, time);
    else if (p.state === "hop") {
      const [x, y] = [p.x + p.hop.x * time, p.y + p.hop.y * time];
      if (town.router.free(x, y - 1)) Object.assign(p, { x, y });
      if (town.t >= p.until) rest(town, p, 0.8 + town.random() * 1.2);
    } else if (p.state === "come") approach(town, p, time);
    else if ((p.state === "stay" || p.state === "cheer") && town.t >= p.until && routes > 0) {
      routes -= 1;
      setOut(town, p, now.player);
    }
  }
  if (now.player && town.t >= town.nextLook) {
    // whoever stands about looks at the owner coming past
    town.nextLook = town.t + 0.3;
    for (const p of town.people) if (p.state === "stay" && !p.held && Math.hypot(p.x - now.player.x, p.y - now.player.y) < 34) p.dir = dirTo(now.player.x - p.x, now.player.y - p.y);
  }
  if (town.t >= town.nextMeet) {
    town.nextMeet = town.t + 0.45;
    meet(town, events);
  }
  for (const chat of [...town.chats]) converse(town, chat, events);
  return events;
}

function rest(town, p, seconds) {
  p.fall = liftOf(town, p); // stopped in the middle of a step: down from there
  p.gait = standStill(p.gait);
  Object.assign(p, { state: "stay", until: town.t + seconds, since: town.t, path: null });
}

function setOut(town, p, player) {
  const { random, places } = town;
  let goal = null;
  for (let k = 0; k < 7 && !goal; k += 1) {
    const at = places[Math.floor(random() * places.length)];
    const far = Math.hypot(at.x - p.x, at.y - p.y);
    if (at.taken || far < 70 || far > 620) continue;
    // the town is a little livelier where the owner is
    if (player && k < 4 && random() < 0.4 && Math.hypot(at.x - player.x, at.y - player.y) > 300) continue;
    goal = at;
  }
  const path = goal && town.router.way(p, goal, p.lane);
  if (!path) return rest(town, p, 1.5 + random() * 3);
  if (p.place) p.place.taken = null;
  goal.taken = p.id;
  Object.assign(p, { fall: liftOf(town, p), state: "walk", path, place: goal, since: town.t });
}

// One moment towards a point; true when it's there.
function goTo(p, point, time) {
  const [dx, dy] = [point.x - p.x, point.y - p.y];
  const far = Math.hypot(dx, dy);
  const step = Math.min(far, p.pace * time);
  if (far > 0.01) {
    p.x += (dx / far) * step;
    p.y += (dy / far) * step;
    if (far > 2) p.dir = dirTo(dx, dy);
  }
  p.gait = walkOn(p.gait, step, "walk");
  return far <= step + 0.01;
}

function walk(town, p, time) {
  if (!goTo(p, p.path[0], time)) return;
  p.path.shift();
  if (p.path.length) return;
  rest(town, p, (3 + town.random() * (p.place.kind === "build" ? 16 : 10)) * town.manners.stay);
  p.dir = p.place.dir;
}

// ---------------------------------------------------------------- two who meet

const canMeet = (town, p) => !p.held && !p.chat && (p.state === "walk" || p.state === "stay") && town.t >= p.social && town.router.costAt(p.x, p.y) < COST[SURFACE.GROUND];

function meet(town, events) {
  const ready = town.people.filter((p) => canMeet(town, p));
  for (let i = 0; i < ready.length; i += 1)
    for (let k = i + 1; k < ready.length; k += 1) {
      const [a, b] = [ready[i], ready[k]];
      if (a.chat || b.chat || Math.abs(a.x - b.x) > MEET || Math.abs(a.y - b.y) > MEET) continue;
      if (a.last === b.id && b.last === a.id) continue; // they have just spoken
      if (town.random() < 0.45) {
        a.social = town.t + 3; // a nod, no more
        continue;
      }
      startChat(town, a, b, events);
    }
}

function startChat(town, a, b, events) {
  // the one who walks goes and stands beside the other
  const [comes, stays] = a.state === "walk" ? [a, b] : [b, a];
  const side = comes.x < stays.x ? -1 : 1;
  const spot = [side, -side].map((s) => ({ x: stays.x + s * TALK_GAP, y: stays.y + 1 })).find((at) => town.router.free(at.x, at.y - 1) && town.router.costAt(at.x, at.y) < COST[SURFACE.GROUND]);
  if (!spot) return;
  const chat = { a: comes, b: stays, spot, lines: [], at: -1, until: Infinity, says: null, began: town.t };
  for (const p of [comes, stays]) {
    rest(town, p, Infinity);
    Object.assign(p, { chat, state: "talk" });
  }
  comes.state = "come";
  stays.dir = dirTo(spot.x - stays.x, 0);
  chat.lines = town.voice(comes, stays);
  town.chats.push(chat);
  events.push({ type: "meet", chat });
}

function approach(town, p, time) {
  if (!goTo(p, p.chat.spot, time) && town.t - p.chat.began < 4) return;
  p.gait = standStill(p.gait);
  p.state = "talk";
  p.dir = dirTo(p.chat.b.x - p.x, 0);
  p.chat.until = town.t + 0.25;
}

export const lineSeconds = (text) => 1.5 + String(text).length * 0.05;

function converse(town, chat, events) {
  if (town.t < chat.until) return;
  if (chat.a.held || chat.b.held) return endChat(town, chat);
  chat.at += 1;
  const line = chat.lines[chat.at];
  if (!line) return endChat(town, chat);
  const person = line.who ? chat.b : chat.a;
  chat.says = { id: person.id, text: line.text, born: town.t };
  chat.until = town.t + lineSeconds(line.text);
  events.push({ type: "say", person, text: line.text, chat });
}

function endChat(town, chat) {
  town.chats = town.chats.filter((c) => c !== chat);
  for (const [p, other] of [[chat.a, chat.b], [chat.b, chat.a]]) {
    if (p.chat !== chat) continue;
    const social = town.t + 14 + town.random() * 30;
    if (p.state === "talk" || p.state === "come") rest(town, p, 0.4 + town.random() * 2.5); // while it's still known where they were going
    Object.assign(p, { chat: null, last: other.id, social });
  }
}

// ---------------------------------------------------------------- the owner

// Out of the way of something fast.
function dodge(town, { x, y, vx, vy }, events) {
  const speed = Math.hypot(vx, vy);
  if (speed < 36) return;
  const [ux, uy] = [vx / speed, vy / speed];
  const reach = 22 + speed * 0.2;
  for (const p of town.people) {
    if (p.state === "hop" || Math.abs(p.x - x) > reach + 20 || Math.abs(p.y - y) > reach + 20) continue;
    const [dx, dy] = [p.x - x, p.y - y];
    const ahead = dx * ux + dy * uy;
    const beside = dx * -uy + dy * ux;
    if (ahead < -8 || ahead > reach || Math.abs(beside) > 19) continue;
    if (p.chat) endChat(town, p.chat);
    const side = beside === 0 ? 1 : Math.sign(beside);
    const slow = town.manners.float ? 2.4 : 1; // just as far, but it takes longer to come down
    const go = [[side, 0], [-side, 0], [side * 0.7, 0.7]].map(([s, on]) => ({ x: ((-uy * s + ux * on) * 120) / slow, y: ((ux * s + uy * on) * 120) / slow }));
    const hop = go.find((g) => town.router.free(p.x + g.x * 0.18 * slow, p.y + g.y * 0.18 * slow - 1)) ?? { x: 0, y: 0 };
    Object.assign(p, { fall: liftOf(town, p), state: "hop", hop, until: town.t + 0.24 * slow, since: town.t, path: null, held: false, dir: dirTo(-dx, -dy) });
    events.push({ type: "jump", person: p });
  }
}

// The owner speaks to someone: they stop, turn around and stay until it's over.
export function hold(town, id, player) {
  const p = findPerson(town, id);
  if (!p) return null;
  if (p.chat) endChat(town, p.chat);
  rest(town, p, 2);
  p.held = true;
  if (player) p.dir = dirTo(player.x - p.x, player.y - p.y);
  return p;
}
export function release(town, id) {
  const p = findPerson(town, id);
  if (!p?.held) return;
  p.held = false;
  p.social = town.t + 10;
  rest(town, p, 1 + town.random() * 2);
}

// A piece went in: everyone around the build sees it.
export function cheer(town, { x, y }, reach = 300, seconds = 2.2) {
  const seen = town.people.filter((p) => !p.held && p.state !== "hop" && Math.hypot(p.x - x, p.y - y) < reach);
  for (const p of seen) {
    if (p.chat) endChat(town, p.chat);
    rest(town, p, seconds + town.random());
    Object.assign(p, { state: "cheer", dir: "down" });
  }
  return seen;
}

// How far off the ground someone is, in px: only where there's little to hold them down.
export function liftOf(town, p, { still = false } = {}) {
  const { float } = town.manners;
  if (!float || still) return 0;
  const since = town.t - p.since;
  const arc = (part) => Math.abs(Math.sin(Math.PI * part));
  let up = 0;
  if (p.state === "walk" || p.state === "come") {
    // 0 as a foot comes down; lower over the first and the last step, so nobody starts or stops in the air
    let [left, from] = [0, p];
    for (const point of p.state === "come" ? [p.chat.spot] : p.path) {
      left += Math.hypot(point.x - from.x, point.y - from.y);
      if (left > 10) break;
      from = point;
    }
    const ease = Math.min(1, since / 0.4, left / 10);
    up = float * ease * arc((p.gait.at - 1) / 2);
  } else if (p.state === "hop") up = float * 2.4 * arc(Math.min(1, since / Math.max(0.01, p.until - p.since)));
  else if (p.state === "cheer") up = float * 1.4 * arc(since * 0.8);
  return Math.round(Math.max(up, (p.fall ?? 0) - since * 24));
}

// What someone looks like right now, for paintCharacter.
export function poseOf(town, p, { still = false } = {}) {
  if (still) return { pose: "stand", dir: p.dir, step: 0 };
  if (p.state === "walk" || p.state === "come") return { pose: "walk", dir: p.dir, step: p.gait.step };
  if (p.state === "hop") return { pose: "cheer", dir: p.dir, step: 1 };
  if (p.state === "cheer") return { pose: "cheer", dir: "down", step: Math.floor((town.t - p.since) * 6) % 4 };
  const talks = p.chat?.says?.id === p.id && town.t - p.chat.says.born < lineSeconds(p.chat.says.text) - 0.7;
  if (talks) return { pose: "stand", dir: p.dir, step: Math.floor(town.t * 5) % 2 }; // nods along with the words
  const slow = Math.floor((town.t + hashString(p.id) % 11) / 0.95) % 8;
  return { pose: "stand", dir: p.dir, step: slow === 5 ? 3 : slow % 2 };
}
