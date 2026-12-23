// Loxper world: the animals. Each species lives where it would really live (world.habitats, checked against what the ground
// is), in the group it would live in, and mostly does very little: grazes, sleeps, sits on a wall. Something moves when
// there's a reason: the flock goes on to better grass, somebody runs at the pigeons, a dog knows you. They never stand
// in anybody's way. What they look like and how each one is: animal-art.js. With a clock (world.time) they have a day: they
// go to bed one after another, each kind in its own place, and others come out who are only there at night (animal-night.js).
// Pure: no DOM; the same seed gives the same animals.

import { SURFACE, TILE } from "./city-kit.js";
import { createRandom, gridSurface, hashString, OUTLINE, withAlpha } from "./world-art.js";
import { propDrawable } from "./city-props.js";
import { buildingDrawable } from "./city-houses.js";
import { blit } from "./pixel-kit.js";
import { animalGlow, animalPicture, EEL, homesOf, looksOf, paintEel, speciesIn, SPECIES } from "./animal-art.js";
import { DAYS, GLOWS, VISITS, wakes, WATCHERS } from "./animal-night.js";
import { SUNS } from "./world-day.js";

export { SPECIES };

// ---------------------------------------------------------------- the ground under them

const S = SURFACE;
const WILD = [S.GROUND, S.PARK, S.BEACH, S.HIGH, S.SNOWCAP, S.FIELD, S.GARDEN, S.PATH];
const TOWN = [...WILD, S.WALK, S.PLAZA, S.ALLEY];
const GROUNDS = { wild: new Set(WILD), town: new Set(TOWN), street: new Set([...TOWN, S.ROAD, S.CROSSING]), water: new Set([S.WATER]), sea: new Set([S.WATER]) };
const CELL = 4;

export function createGround({ tilesW: W, tilesH: H, surface, solid, mask, sea }) {
  const at = (x, y) => (x < 0 || y < 0 || x >= W * TILE || y >= H * TILE ? -1 : Math.floor(y / TILE) * W + Math.floor(x / TILE));
  const wall = (x, y) => (mask ? mask[Math.floor(y / CELL) * W * (TILE / CELL) + Math.floor(x / CELL)] === 1 : false);
  const wetAt = (x, y) => at(x, y) >= 0 && surface[at(x, y)] === S.WATER;
  // Can one of this kind have its feet here? half: how wide it is to each side.
  function stands(kind, x, y, half = 3) {
    const wet = kind === "water" || kind === "sea";
    const steps = half > 4 ? 4 : 2; // a post is thinner than a camel
    for (let k = 0; k <= steps; k += 1) {
      const px = x - half + (half * 2 * k) / steps;
      const i = at(px, y - 1);
      if (i < 0 || !GROUNDS[kind].has(surface[i])) return false;
      if (kind === "sea" && sea && !sea[i]) return false;
      if (!wet && (solid[i] || wall(px, y - 1))) return false;
    }
    return !wet || (wetAt(x, y - 9) && wetAt(x, y + 5));
  }
  // Is every step of the straight way there good?
  function clear(kind, a, b, half) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
    for (let i = 1; i <= steps; i += 1) if (!stands(kind, a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps, half)) return false;
    return true;
  }
  const trodden = (x, y) => surface[at(x, y - 1)] === S.PATH;
  const driven = (x, y) => [S.ROAD, S.CROSSING].includes(surface[at(x, y - 1)]);
  // Is there anything down there that a shadow can fall on? Not on water, not on nothing at all.
  const shadeAt = (x, y) => at(x, y) >= 0 && ![S.WATER, S.CLIFF].includes(surface[at(x, y)]);
  return { stands, clear, wetAt, shadeAt, trodden, driven, inside: (x, y) => at(x, y) >= 0 };
}

// ---------------------------------------------------------------- where they live

// What the planner doesn't name but an animal knows: bins, lamps, flowers, bones, fish racks, the camp.
const FOUND = {
  bins: { props: ["bin", "crates", "scrapheap", "barrel"], margin: 34 },
  lamps: { props: ["lamp", "vending", "billboard", "holo", "tramstop"], margin: 10 },
  flowers: { props: ["flowers", "bed", "planter", "hive"], margin: 14 },
  bones: { props: ["ribs"], margin: 60 },
  racks: { props: ["fishracks", "stall"], margin: 44 },
  camp: { props: ["tent"], margin: 90 },
};
// For a world whose planner names nothing (an empty clearing): windows of open ground, water and shore stand in.
const LOOKS_LIKE = {
  open: ["pasture", "field", "wood", "graves", "rocks", "peak", "dune", "oasis", "scrap", "crater", "cavern", "crystal", "float", "void"],
  wet: ["pond", "river", "cavelake", "sea"],
  edge: ["shore"],
  paved: ["square", "street"],
};

export function habitatsOf(world) {
  const by = new Map();
  const add = (kind, box) => (by.has(kind) ? by.get(kind) : by.set(kind, []).get(kind)).push(box);
  for (const { kind, x, y, w, h } of world.habitats ?? []) add(kind, { x, y, w, h });
  for (const [kind, { props, margin }] of Object.entries(FOUND)) {
    if (by.has(kind)) continue;
    for (const prop of world.props ?? []) {
      if (!props.includes(prop.kind)) continue;
      const box = { x: prop.x - margin, y: prop.y - margin, w: prop.w + margin * 2, h: prop.h + margin * 2, prop };
      if (margin < 20 || !by.get(kind)?.some((o) => Math.abs(o.x - box.x) < margin * 1.6 && Math.abs(o.y - box.y) < margin * 1.6)) add(kind, box);
    }
  }
  const buildings = world.buildings ?? [];
  if (!by.has("yard")) for (const b of buildings) if (b.yard) add("yard", b.yard);
  if (!by.has("roof")) for (const b of buildings) add("roof", { x: b.x - 24, y: b.y + b.h - 8, w: b.w + 48, h: 40 });
  const named = Boolean(world.habitats?.length);
  const missing = new Set(Object.values(LOOKS_LIKE).flat().filter((kind) => !by.has(kind) && (!named || kind === "square")));
  if (missing.size) for (const { box, kinds } of windowsOf(world)) for (const kind of kinds) if (missing.has(kind)) add(kind, box);
  return by;
}

// The world in windows of 11 × 8 tiles, and what each could be a home for.
function* windowsOf({ tilesW: W, tilesH: H, surface, solid }) {
  const count = (test) => {
    const sum = new Uint32Array((W + 1) * (H + 1));
    const row = W + 1;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) sum[(y + 1) * row + x + 1] = sum[y * row + x + 1] + sum[(y + 1) * row + x] - sum[y * row + x] + (test(y * W + x) ? 1 : 0);
    return (x, y, w, h) => sum[(y + h) * row + x + w] - sum[y * row + x + w] - sum[(y + h) * row + x] + sum[y * row + x];
  };
  const open = count((i) => !solid[i] && GROUNDS.wild.has(surface[i]));
  const wet = count((i) => surface[i] === S.WATER);
  const paved = count((i) => !solid[i] && (surface[i] === S.PLAZA || surface[i] === S.WALK));
  const [w, h] = [11, 8];
  for (let y = 1; y + h < H; y += 5) for (let x = 1; x + w < W; x += 6) {
    const [o, a, p] = [open, wet, paved].map((of) => of(x, y, w, h) / (w * h));
    const kinds = [...(o > 0.8 ? LOOKS_LIKE.open : []), ...(a > 0.7 ? LOOKS_LIKE.wet : []), ...(a > 0.25 && o > 0.3 ? LOOKS_LIKE.edge : []), ...(p > 0.7 ? LOOKS_LIKE.paved : [])];
    if (kinds.length) yield { box: { x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE }, kinds };
  }
}

// ---------------------------------------------------------------- up on something

// A place to sit: x, y the feet of what it stands on (for what covers what), z how high up: a bird sits where the roof
// really is, so the picture is asked. sink: how deep into a tree's crown.
function perchOn(world, o, building, random, sink) {
  const d = building ? buildingDrawable(o, world, 0) : propDrawable(o, world, 0);
  const g = gridSurface(d.w, d.h);
  d.paint(g);
  const x = Math.round(o.x + o.w * (building ? 0.25 + random() * 0.5 : 0.5));
  const column = Math.max(0, Math.min(g.w - 1, x - Math.round(d.x)));
  const y = d.sortY + 1;
  for (let top = 0; top < g.h; top += 1) if (g.data[top * g.w + column] >>> 24 > 200) {
    const z = Math.round(y - d.y - top - sink);
    return z > 6 ? { x, y, z } : null;
  }
  return null;
}

// ---------------------------------------------------------------- everybody

export const ANIMALS = { least: 60, most: 140, night: 120 }; // night: how many more may come when it's dark
const SHINES = { glows: 44, pools: 20 }; // at most so many in one picture
const JUMP = 0.5; // hours: when the clock jumps further than this, everybody is at once where that hour has them
const APART = 230; // px between the home of one that hunts and one that's hunted
const FAR = 470; // px from the owner: from here on life goes on in big steps
const NAMES = {
  cat: ["Minka", "Felix", "Luna", "Oskar", "Nera", "Pablo", "Mitsi", "Bublik", "Kiki", "Tiger", "Greta", "Miki"],
  dog: ["Rex", "Bella", "Lajka", "Bruno", "Flek", "Hasso", "Maza", "Astor"],
  cow: ["Milka", "Berta", "Rumenka", "Liesl", "Zora", "Heidi"],
  goat: ["Belka", "Vaska", "Jagoda", "Fritzi", "Zlata", "Moritz", "Beba"],
  camel: ["Zaira", "Omar", "Humphrey", "Safira", "Bako"],
  husky: ["Aska", "Kiro", "Nika", "Thor", "Blitz", "Sneg"],
  robodog: ["Bit", "RX-7", "Bolt 2", "Kilo"],
  moonhen: ["Apollina", "Cosma", "Luna 4", "Gravita", "Half-Gram"],
};
const GOLDEN = 2.39996; // rad: a turn that never lands on itself, for places round a middle
const LIKES_FISH = new Set(["cat", "pelican"]);
const BOATS = /boat|ship|ferry|trawler|jetski|cutter|yacht|barge/;
const between = (random, [a, b]) => a + random() * (b - a);
const wholeOf = (random, [a, b]) => a + Math.floor(random() * (b - a + 1));
const half = (kind) => Math.min(9, Math.ceil(kind.size * 0.8));
const airborne = (kind) => kind.ground === "air"; // needs only the world under it; where it comes down is checked then
const inBox = (box, x, y, edge = 0) => x >= box.x + edge && x <= box.x + box.w - edge && y >= box.y + edge && y <= box.y + box.h - edge;

/**
 * createAnimals(world, { count, still }) → { all, step(dt, { player, people, vehicles }) → events, drawables(near, t), near(x, y, reach), pet(id) }.
 * An event: { type: "call" | "flee" | "splash" | "steal", species, x, y }. count: how many at most; still: nobody moves.
 */
export function createAnimals(world, { count = null, still = false } = {}) {
  let random = createRandom(hashString(`${world.seed}|${world.biome}|animals`));
  const ground = createGround(world);
  const habitats = habitatsOf(world);
  const place = world.biome;
  const all = [];
  const groups = [];
  const time = { t: 0, tick: 0, nextCall: 4 + random() * 8 };
  let most = count ?? ANIMALS.most;
  const spawn = world.spawn ?? { x: -999, y: -999 };

  // ---------------------------------------------------------------- settling in

  // A place to be: on its ground, inside its home, and for the wild ones not on the trail people walk on.
  const stays = (kind, x, y) => ground.stands(kind.ground, x, y, half(kind)) && (kind.ground !== "wild" || !ground.trodden(x, y));
  const fits = (g, x, y) => inBox(g.box, x, y, 2) && stays(g.kind, x, y);

  // The best middle for a group in a box, or null when it has no room there.
  function roomFor(kind, box) {
    if (airborne(kind)) {
      const mid = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
      return ground.inside(mid.x, mid.y) ? mid : null;
    }
    if (kind.mind === "frog") return edgeSpot({ kind, box, at: { x: box.x + box.w / 2, y: box.y + box.h / 2 }, members: [] });
    let best = null;
    const reach = Math.min(70, kind.space * Math.sqrt(kind.group[1]) * 0.62);
    for (let k = 0; k < 16 && !(best?.free >= 9); k += 1) {
      const x = box.x + box.w * (0.12 + 0.76 * random());
      const y = box.y + box.h * (0.12 + 0.76 * random());
      if (!stays(kind, x, y) || Math.hypot(x - spawn.x, y - spawn.y) < 70) continue;
      let free = 1;
      for (let i = 0; i < 8; i += 1) {
        const [px, py] = [x + Math.cos(i * 0.785) * reach, y + Math.sin(i * 0.785) * reach * 0.7];
        if (inBox(box, px, py) && stays(kind, px, py)) free += 1;
      }
      if (!best || free > best.free) best = { x, y, free };
    }
    return best && best.free >= Math.min(4, 1 + kind.group[0]) ? best : null;
  }

  // Does somebody stand there already, or is on the way there? Nobody lies down on somebody else.
  const taken = (kind, x, y, self) => all.some((o) => {
    if (o === self || o.up || o.hidden || airborne(o.group.kind)) return false;
    const at = o.bed ?? o.to ?? o;
    const room = (kind.size + o.group.kind.size) * 0.8;
    return Math.abs(at.x - x) < room && Math.abs(at.y - y) < room * 0.6;
  });
  // The nearest good spot to a wish, inside the group's home; null when there's none.
  function nearestFit(g, x, y, self = null, { tries = 14, bed = false } = {}) {
    for (let k = 0; k < tries; k += 1) {
      const [px, py] = [x + Math.cos(k * GOLDEN) * k * 4, y + Math.sin(k * GOLDEN) * k * 3];
      if (fits(g, px, py) && !taken(g.kind, px, py, self) && !(bed && ground.driven(px, py))) return { x: px, y: py };
    }
    return null;
  }

  function settle(kind, box, at, nightly = false) {
    const g = { id: groups.length, kind, nightly, box, at: { x: at.x, y: at.y }, home: { x: at.x, y: at.y }, members: [], trust: 0, wait: 6 + random() * 40, owed: 0, alarm: -99, spots: null, wheels: null, passing: [], boat: null };
    groups.push(g);
    const looks = Array.isArray(kind.looks) ? kind.looks : kind.looks?.[place] ?? kind.looks?.any;
    const first = Math.floor(random() * 97);
    const n = wholeOf(random, kind.group);
    const names = NAMES[kind.id];
    for (let i = 0; i < n && all.length < most; i += 1) {
      const slot = { a: i * GOLDEN + random() * 0.5, d: kind.space * Math.sqrt(i + 0.15) * (0.66 + random() * 0.2) };
      const spot = airborne(kind) ? at : nearestFit(g, at.x + Math.cos(slot.a) * slot.d, at.y + Math.sin(slot.a) * slot.d * 0.7) ?? (i ? null : at);
      // nobody starts behind a wall or a bend of the bank from the others
      if (!spot || (i && !airborne(kind) && !ground.clear(kind.ground, at, spot, half(kind)))) continue;
      const a = {
        id: `animal:${g.id}:${i}`, species: kind.id, name: names ? `${names[(first + i * 5 + g.id) % names.length]} the ${kind.name.toLowerCase()}` : kind.name,
        x: spot.x, y: spot.y, z: 0, up: false, flip: random() < 0.5, view: "side", pose: "stand", state: "stay", until: random() * 9, since: 0, to: null, flight: null,
        look: looks ? looks[i % looks.length] : (first + i) % looksOf(kind.id), phase: random() * 10, gone: 0, slot, i, group: g, hidden: false, alpha: 1, held: 0, hop: -9, helmet: kind.id === "cat" && place === "orbit", bed: null, fresh: 0,
      };
      if (kind.mind === "frog" || kind.mind === "bask") a.bank = edgeSpot(g);
      if (kind.mind === "frog" && !a.bank) continue;
      g.members.push(a);
      all.push(a);
      MINDS[kind.mind].begin(g, a);
    }
  }

  function populate() {
    // first one group of each kind, so none is missing, then more as long as there's room; those who hunt come last and
    // look for a place away from the others
    const wishes = speciesIn(place).map((kind) => {
      const boxes = homesOf(kind, place).flatMap((name, rank) => (habitats.get(name) ?? []).map((box) => ({ box, order: rank * 10 + random() }))).sort((a, b) => a.order - b.order).map(({ box }) => box);
      const area = boxes.reduce((sum, box) => sum + (box.w * box.h) / (TILE * TILE), 0);
      return { kind, boxes, wanted: Math.min(kind.groups, Math.max(1, Math.round(area / 60))) };
    }).sort((a, b) => a.kind.hunts.length - b.kind.hunts.length);
    const enemies = (a, b) => a.hunts.includes(b.id) || b.hunts.includes(a.id);
    const find = (kind, boxes, crowded) => {
      for (const box of boxes) {
        const mid = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
        // one flock to a meadow, and two of a kind not side by side, as long as there's another meadow
        if (groups.some((g) => (g.box === box && (g.kind === kind || (!crowded && !airborne(kind) && !airborne(g.kind)))) || (!crowded && g.kind === kind && Math.hypot(g.at.x - mid.x, g.at.y - mid.y) < 200))) continue;
        const at = roomFor(kind, box);
        if (at && !groups.some((g) => enemies(kind, g.kind) && Math.hypot(g.at.x - at.x, g.at.y - at.y) < APART)) return { box, at };
      }
      return null;
    };
    for (let round = 0; round < 9; round += 1) for (const { kind, boxes, wanted } of wishes) {
      const few = all.length < ANIMALS.least && round < kind.groups + 2 && kind.group[1] > 1;
      if ((round >= wanted && !few) || all.length + kind.group[0] > most) continue;
      const host = kind.with && groups.filter((g) => g.kind.id === kind.with)[round];
      if (host) settle(kind, host.box, nearestFit({ kind, box: host.box }, host.at.x + 10, host.at.y) ?? host.at);
      if (kind.with) continue;
      const home = find(kind, boxes, false) ?? find(kind, boxes, true);
      if (home) settle(kind, home.box, home.at);
    }
    for (const g of groups) MINDS[g.kind.mind].settled?.(g);
  }

  // Those of the night have their places from the start, but nobody sees them before it gets dark. Drawn from a number of
  // their own, so the animals of the day stay where they are.
  function populateNight() {
    const [own, was] = [random, most];
    const first = groups.length;
    random = createRandom(hashString(`${world.seed}|${place}|night`));
    most = all.length + (count ?? ANIMALS.night);
    const wishes = [...speciesIn(place, true), ...VISITS.filter((v) => v.place === place).map(({ id, homes, ...more }) => ({ ...SPECIES[id], ...more, habitats: homes }))].map((kind) => ({
      kind, boxes: homesOf(kind, place).flatMap((name, rank) => (habitats.get(name) ?? []).map((box) => ({ box, order: rank * 10 + random() }))).sort((a, b) => a.order - b.order).map(({ box }) => box),
    })).sort((a, b) => a.kind.hunts.length - b.kind.hunts.length);
    const away = ["shed", "hole", "crack", "roof", "tree", "leaf"]; // whoever sleeps there is safe
    const enemies = (a, b) => (a.hunts.includes(b.id) || b.hunts.includes(a.id)) && !away.includes(DAYS[b.id]?.bed);
    const find = (kind, boxes, crowded) => {
      for (const box of boxes) {
        const mid = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
        const others = groups.filter((g) => g.nightly && g.kind.id === kind.id);
        if (others.some((g) => (g.box === box && !crowded) || Math.hypot(g.at.x - mid.x, g.at.y - mid.y) < (crowded ? 90 : 240))) continue;
        const at = roomFor(kind, box);
        if (at && !groups.some((g) => enemies(kind, g.kind) && Math.hypot(g.at.x - at.x, g.at.y - at.y) < APART)) return { box, at };
      }
      return null;
    };
    for (let round = 0; round < 7; round += 1) for (const { kind, boxes } of wishes) {
      if (round >= kind.groups || all.length + kind.group[0] > most) continue;
      const home = find(kind, boxes, false) ?? find(kind, boxes, true);
      if (home) settle(kind, home.box, home.at, true);
    }
    for (const g of groups.slice(first)) {
      MINDS[g.kind.mind].settled?.(g);
      for (const a of g.members) Object.assign(a, { away: true, hidden: true, held: Infinity, alpha: 0, comes: 0.3 + random() * 0.35 });
    }
    watchers.push(...watchersOf());
    [random, most] = [own, was];
  }

  // Where birds of this place can sit: roofs, fences, lamps, signs; an owl in the trees.
  function perches(g) {
    if (g.spots) return g.spots;
    g.spots = [];
    const near = (list, d) => (list ?? []).filter((o) => Math.hypot(o.x + o.w / 2 - g.home.x, o.y + o.h / 2 - g.home.y) < d);
    const take = (pool, n, building, sink = 0) => {
      for (let k = 0; k < n && pool.length; k += 1) {
        const [o] = pool.splice(Math.floor(random() * pool.length), 1);
        const spot = perchOn(world, o, building, random, sink);
        if (spot && ground.inside(spot.x, spot.y - spot.z)) g.spots.push(spot);
      }
    };
    if (g.kind.mind === "perch") {
      take(near(world.props, 260).filter((p) => ["tree", "bigtree", "pylon"].includes(p.kind)), 5, false, 9);
      if (!g.spots.length) take(near(world.buildings, 500), 3, true);
    } else {
      take(near(world.buildings, 300), 4, true);
      take(near(world.props, 220).filter((p) => ["lamp", "statue", "billboard", "fence", "stall"].includes(p.kind)), 5, false);
    }
    return g.spots;
  }

  // ---------------------------------------------------------------- moving

  const say = (events, type, a) => events.push({ type, species: a.species, x: Math.round(a.x), y: Math.round(a.y) });
  function face(a, dx, dy) {
    if (Math.abs(dx) > 0.5) a.flip = dx < 0;
    a.view = Math.abs(dy) > Math.abs(dx) * 1.5 ? (dy > 0 ? "front" : "back") : "side";
  }
  // One moment towards a.to; true when it's there.
  function go(a, dt, speed) {
    const [dx, dy] = [a.to.x - a.x, a.to.y - a.y];
    const far = Math.hypot(dx, dy);
    const step = Math.min(far, speed * dt);
    if (far > 0.01) {
      a.x += (dx / far) * step;
      a.y += (dy / far) * step;
      a.gone += step;
    }
    a.pose = speed > a.group.kind.pace * 1.7 ? "run" : "walk";
    return far <= step + 0.01;
  }
  function stay(a, pose, seconds) {
    Object.assign(a, { state: "stay", pose, until: time.t + seconds, to: null, since: time.t });
    if (pose !== "stand" && a.view === "back") a.view = "side";
  }
  // A nap between two things; whoever is up while it's dark is up for a reason.
  const napping = (instead) => ((world.time?.dark ?? 0) > 0.5 ? instead : "sleep");
  function send(a, to, state = "go") {
    Object.assign(a, { state, to: { x: to.x, y: to.y }, since: time.t });
    face(a, to.x - a.x, to.y - a.y);
  }
  const straight = (a, to) => ground.clear(a.group.kind.ground, a, to, half(a.group.kind));
  // Somewhere within reach, inside the home, with a clear way there.
  function roam(a, least, reach, from = a) {
    for (let k = 0; k < 9; k += 1) {
      const turn = random() * Math.PI * 2;
      const d = least + random() * (reach - least);
      const to = { x: from.x + Math.cos(turn) * d, y: from.y + Math.sin(turn) * d * 0.6 };
      if (fits(a.group, to.x, to.y) && !taken(a.group.kind, to.x, to.y, a) && straight(a, to)) return to;
    }
    return null;
  }
  // Some way nearer to a goal it can't walk to straight: round a tree, a pond, a corner.
  function towards(a, goal) {
    let best = null;
    let least = Math.hypot(goal.x - a.x, goal.y - a.y) - 6;
    for (let k = 0; k < 5; k += 1) {
      const to = roam(a, 16, 90);
      const left = to ? Math.hypot(goal.x - to.x, goal.y - to.y) : Infinity;
      if (left < least) [best, least] = [to, left];
    }
    return best;
  }
  // As far from what frightens it as the home allows.
  function awayFrom(a, threat, reach) {
    const base = Math.atan2(a.y - threat.y, a.x - threat.x);
    let best = null;
    for (let k = 0; k < 13 && !(best && k > 4); k += 1) {
      const turn = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.42;
      for (const d of [reach, reach * 0.55]) {
        const to = { x: a.x + Math.cos(turn) * d, y: a.y + Math.sin(turn) * d * 0.75 };
        if (!fits(a.group, to.x, to.y) || !straight(a, to)) continue;
        const score = Math.hypot(to.x - threat.x, to.y - threat.y) - k * 3;
        if (!best || score > best.score) best = { ...to, score };
      }
    }
    return best;
  }
  // Through the air to { x, y, z }.
  function take(a, to, { height = 50, speed = 120, delay = 0, then = "land" } = {}) {
    const far = Math.hypot(to.x - a.x, to.y - a.y);
    a.flight = { from: { x: a.x, y: a.y, z: a.z }, to: { x: to.x, y: to.y, z: to.z ?? 0 }, born: time.t + delay, lasts: Math.max(0.7, far / speed), height, then, bend: (random() - 0.5) * Math.min(60, far * 0.4) };
    Object.assign(a, { state: "fly", view: "side" });
  }
  // One moment of it; true when it has landed.
  function fly(a) {
    const { from, to, born, lasts, height, bend } = a.flight;
    const k = (time.t - born) / lasts;
    if (k < 0) return false;
    if (k >= 1) {
      Object.assign(a, { ...to, flight: null, up: to.z > 0 });
      return true;
    }
    const ease = k * k * (3 - 2 * k);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const far = Math.hypot(dx, dy) || 1;
    const side = Math.sin(k * Math.PI) * bend;
    const [x, y] = [from.x + dx * ease - (dy / far) * side, from.y + dy * ease + (dx / far) * side];
    if (Math.abs(x - a.x) > 0.05) a.flip = x < a.x;
    Object.assign(a, { x, y, z: from.z + (to.z - from.z) * ease + Math.min(1, k * 3.2, (1 - k) * 2.6) ** 0.8 * height, up: true });
    a.pose = a.group.kind.soars && k > 0.3 && k < 0.8 ? "glide" : "fly";
    return false;
  }

  // ---------------------------------------------------------------- what frightens them, and what they know

  const know = { player: null, speed: 0, px: 0, py: 0, vehicles: [], people: [] };
  function notice({ player = null, people = [], vehicles = [] }, dt) {
    if (player) {
      const moved = know.player ? Math.hypot(player.x - know.px, player.y - know.py) / Math.max(0.001, dt) : 0;
      know.speed += (Math.min(400, moved) - know.speed) * Math.min(1, dt * 9);
      Object.assign(know, { px: player.x, py: player.y });
    }
    Object.assign(know, { player, people, vehicles });
  }
  // How loud the owner is: standing hardly at all, walking so so, running very, on wheels most.
  const loudness = () => (know.player.riding ? 0.5 + Math.min(1.3, know.speed / 90) : know.speed < 6 ? 0.18 : know.speed < 92 ? 0.8 : 1.35);
  // Whoever comes too close for this one, or null. A wild animal gets used to somebody who stands still.
  function threat(a, shy = a.group.kind.shy, wildly = true) {
    const { player } = know;
    const { trust, wheels, passing } = a.group;
    if (player) {
      const d = Math.hypot(player.x - a.x, (player.y - a.y) * 1.15);
      if (d < shy * loudness() * (know.speed < 92 && !player.riding ? 1 - trust * 0.9 : 1)) return { x: player.x, y: player.y };
    }
    for (const v of wheels ?? []) if (Math.hypot(v.x - a.x, v.y - a.y) < Math.max(24, shy * 0.8)) return { x: v.x, y: v.y };
    if (wildly && shy > 60) for (const p of passing) if (Math.hypot(p.x - a.x, p.y - a.y) < shy * 0.42) return { x: p.x, y: p.y };
    return null;
  }
  const seen = (a, reach) => (know.player && !know.player.riding && Math.hypot(know.player.x - a.x, know.player.y - a.y) < reach ? know.player : null);
  function alarm(g, events, a) {
    if (time.t - g.alarm > 2.5) say(events, "flee", a);
    g.alarm = time.t;
    g.trust = Math.min(g.trust, 0.2);
  }

  // ---------------------------------------------------------------- how each kind lives

  const MINDS = {
    // A herd: everybody has a place around the middle; now and then the middle goes on and they follow, one after another.
    herd: {
      begin: (g, a) => idle(a, random() * 14),
      step(g, dt, events) {
        const { kind } = g;
        const scared = kind.shy && time.t - g.alarm > 0.9 && g.members.find((a) => a.state !== "gone" && !a.held && threat(a));
        if (scared) {
          const from = threat(scared);
          if (kind.vanishes) return vanish(g, events, scared, from);
          alarm(g, events, scared);
          g.at = awayFrom({ ...g.at, group: g }, from, kind.shy > 60 ? 170 : 62) ?? awayFrom(scared, from, 90) ?? g.at;
          for (const a of g.members) {
            const spot = slotOf(a);
            const to = spot && straight(a, spot) ? spot : awayFrom(a, from, 70);
            if (to && !a.held) send(a, to, "run");
            a.late = Math.hypot(a.x - from.x, a.y - from.y) / 420; // the nearest starts first
          }
          g.wait = 14 + random() * 20;
        }
        g.wait -= dt;
        if (g.wait < 0) {
          g.wait = 34 + random() * 50;
          const lead = g.members.find((a) => a.state === "stay" && !a.held);
          const to = lead && roam(lead, 50, 130, g.at);
          if (to) {
            g.at = to;
            g.members.forEach((a, i) => {
              const spot = slotOf(a);
              if (spot && straight(a, spot)) a.next = { to: spot, at: time.t + i * 0.5 + random() * 2.2 };
            });
          }
        }
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "gone") appear(a, dt);
          else if (a.state === "run" || a.state === "go") {
            const runs = a.state === "run";
            if (runs && a.late > 0) {
              a.late -= dt;
              a.pose = "stand";
            } else if (go(a, dt, runs ? kind.run : kind.pace)) idle(a, runs ? 3 + random() * 3 : random() * 6, runs ? "stand" : null);
          } else if (a.next && time.t > a.next.at) {
            if (straight(a, a.next.to)) send(a, a.next.to);
            a.next = null;
          } else if (time.t > a.until) idle(a);
        }
        return null;
      },
    },

    // Birds on the ground or on a roof: they peck about, and all go up together when somebody runs at them.
    flock: {
      begin: (g, a) => idle(a, random() * 8),
      settled(g) {
        for (const a of g.members) if (random() < g.kind.roofs) {
          const free = perches(g).filter((s) => !g.members.some((o) => o.up && Math.abs(o.x - s.x) < 9 && o.y === s.y));
          if (free.length) Object.assign(a, { ...free[Math.floor(random() * free.length)], up: true, pose: "stand" });
        }
      },
      step(g, dt, events) {
        const { kind } = g;
        const sitting = g.members.filter((a) => !a.flight && !a.held);
        const scared = time.t - g.alarm > 1.6 && sitting.find((a) => threat(a, a.up ? kind.shy * 0.35 : kind.shy, false));
        if (scared) {
          alarm(g, events, scared);
          lift(g, threat(scared, kind.shy) ?? scared);
        }
        g.wait -= dt;
        if (g.wait < 0) {
          g.wait = kind.restless ? 7 + random() * 12 : 35 + random() * 60;
          if (kind.restless && sitting.length) {
            const a = sitting[Math.floor(random() * sitting.length)];
            take(a, landing(a, a), { speed: 74, height: kind.height * (0.6 + random() * 0.5) });
          } else if (sitting.length === g.members.length) lift(g, { x: g.at.x + (random() - 0.5) * 60, y: g.at.y + 40 });
        }
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "fly") {
            if (fly(a)) idle(a, 1 + random() * 4, "stand");
          } else if (a.state === "go") {
            if (go(a, dt, kind.pace)) idle(a);
          } else if (time.t > a.until) idle(a);
        }
        if (kind.id === "gull") gulls(g, events);
      },
    },

    // Ducks: the first one swims, the others in a line behind it.
    paddle: {
      begin(g, a) {
        Object.assign(a, { pose: "swim", state: "follow" });
        g.trail = [];
      },
      step(g, dt, events) {
        const { kind, trail } = g;
        const [lead, ...others] = g.members;
        const from = time.t - g.alarm > 2 && !lead.held && threat(lead);
        const to = from && awayFrom(lead, from, 90);
        if (to) {
          alarm(g, events, lead);
          send(lead, to, "run");
        }
        if (!lead.held && lead.to) {
          if (go(lead, dt, lead.state === "run" ? kind.run : kind.pace)) Object.assign(lead, { to: null, until: time.t + 2 + random() * 9 });
        } else if (!lead.held && time.t > lead.until) {
          const next = roam(lead, 30, 120);
          if (next) send(lead, next);
          else lead.until = time.t + 3;
        }
        if (!trail.length || Math.hypot(trail[0].x - lead.x, trail[0].y - lead.y) > 3) trail.unshift({ x: lead.x, y: lead.y });
        trail.length = Math.min(trail.length, 60);
        others.forEach((a, i) => {
          // its place on the way the first one swam; round a bend of the bank it takes an older bit of it
          let k = Math.min(trail.length - 1, Math.round(((i + 1) * (kind.space - 3)) / 3));
          while (k < trail.length - 1 && !straight(a, trail[k])) k += 1;
          const at = trail[k];
          if (!a.held && !straight(a, at)) {
            a.to = at;
            nudge(a, dt, kind.pace);
            return;
          }
          const far = Math.hypot(at.x - a.x, at.y - a.y);
          if (a.held || far < 3 || Math.hypot(lead.x - a.x, lead.y - a.y) < Math.min(32, (i + 1) * 9)) return;
          a.to = at;
          if (far > 5) face(a, at.x - a.x, 0);
          go(a, dt, Math.min(kind.run * 1.3, kind.pace + far * 1.1));
        });
        for (const a of g.members) if (!a.bed) a.pose = "swim";
      },
    },

    // One that goes about on its own and naps between: a fox, a hare, a robot dog. A wary one keeps you at a distance.
    prowl: {
      begin: (g, a) => idle(a, random() * 12),
      step(g, dt, events) {
        for (const a of g.members) prowl(a, dt, events, g.kind.shy ? threat(a) : null);
      },
    },

    // Cats go where they like, sit there, and don't look at you. One of them has found its way up.
    cat: {
      begin: (g, a) => idle(a, random() * 16),
      settled(g) {
        const [a] = g.members;
        const spots = random() < 0.5 ? perches(g) : [];
        if (spots.length) Object.assign(a, { ...spots[Math.floor(random() * spots.length)], up: true, pose: random() < 0.5 ? "sit" : "sleep", state: "stay", until: 20 + random() * 60 });
      },
      step(g, dt, events) {
        for (const a of g.members) {
          if (a.up) {
            if (time.t > a.until) stay(a, a.pose === "sit" ? "sleep" : "sit", 20 + random() * 40);
            continue;
          }
          prowl(a, dt, events, threat(a, know.player?.riding ? 40 : 0, false));
          if (a.pose === "sit" && seen(a, 30)) a.flip = know.player.x > a.x; // looks the other way
        }
      },
    },

    // Dogs: at home until they see you; then they come, wagging, walk along for a while and go home again.
    friend: {
      begin(g, a) {
        Object.assign(a, { home: { x: a.x, y: a.y }, bored: 0 });
        idle(a, random() * 14);
      },
      step(g, dt, events) {
        for (const a of g.members) if (!a.held) friend(g, a, dt, events);
      },
    },

    // Marmots, moles, rats, and what lives in the craters: down the hole, and a look round before coming out again.
    hole: {
      begin(g, a) {
        a.hole = { x: a.x, y: a.y };
        if (random() > g.kind.out) Object.assign(a, { hidden: true, state: "down", pose: "hidden", until: random() * 9 });
        else idle(a, random() * 9);
      },
      step(g, dt, events) {
        for (const a of g.members) if (!a.held) burrow(g, a, dt, events);
      },
    },

    // Quick and still by turns: a lizard on its stone, a spider, a snake that would rather not. With `alert` it warns first.
    dart: {
      begin: (g, a) => idle(a, random() * 10),
      step(g, dt, events) {
        const { kind } = g;
        for (const a of g.members) {
          if (a.held) continue;
          const from = a.state !== "run" && threat(a);
          const to = from && awayFrom(a, from, 74);
          if (to) {
            alarm(g, events, a);
            send(a, to, "run");
          } else if (kind.alert && a.state !== "run" && g.trust < 0.8 && seen(a, kind.alert)) {
            if (a.pose !== "alert" && !kind.silent) say(events, "call", a);
            stay(a, "alert", 1.4);
            Object.assign(a, { view: "side", flip: know.player.x < a.x });
          }
          if (a.to) {
            if (go(a, dt, a.state === "run" ? kind.run : kind.pace)) stay(a, "stand", 3 + random() * 12);
          } else if (time.t > a.until) {
            const next = random() < 0.4 ? roam(a, 14, 60) : null;
            if (next) send(a, next);
            else stay(a, random() < (kind.naps ?? 0) ? napping("alert") : "stand", 4 + random() * 14);
          }
        }
      },
    },

    // Slow ones: a beetle, a snail that carries the time, worms that glow.
    crawl: {
      begin: (g, a) => stay(a, "stand", random() * 10),
      step(g, dt) {
        for (const a of g.members) {
          if (a.held) continue;
          if (g.kind.shell && threat(a)) stay(a, "hidden", 3 + random() * 3);
          else if (a.to) {
            if (go(a, dt, g.kind.pace)) stay(a, "stand", 3 + random() * 9);
          } else if (time.t > a.until) {
            const to = random() < 0.6 ? roam(a, 8, 44) : null;
            if (to) send(a, to);
            else stay(a, "stand", 3 + random() * 9);
          }
        }
      },
    },

    // Sideways, always.
    crab: {
      begin: (g, a) => stay(a, "stand", random() * 8),
      step(g, dt, events) {
        const { kind } = g;
        const side = (a, reach, away) => {
          for (const s of [away, -away]) for (const d of [reach, reach * 0.5]) {
            const to = { x: a.x + s * d, y: a.y };
            if (fits(g, to.x, to.y) && straight(a, to)) return to;
          }
          return null;
        };
        for (const a of g.members) {
          if (a.held) continue;
          const from = a.state !== "run" && threat(a);
          const to = from && side(a, 66, Math.sign(a.x - from.x) || 1);
          if (to) {
            alarm(g, events, a);
            send(a, to, "run");
          } else if (a.state !== "run" && seen(a, kind.alert)) stay(a, "alert", 1);
          if (a.to) {
            if (go(a, dt, a.state === "run" ? kind.run : kind.pace)) stay(a, "stand", 2 + random() * 8);
          } else if (time.t > a.until) {
            const next = random() < 0.45 ? side(a, 12 + random() * 30, random() < 0.5 ? 1 : -1) : null;
            if (next) send(a, next);
            else stay(a, "stand", 2 + random() * 9);
          }
          a.view = "side";
        }
      },
    },

    // Frogs: on the bank until you come, then a splash, two eyes, and after a while out again.
    frog: {
      begin(g, a) {
        Object.assign(a, { x: a.bank.x, y: a.bank.y });
        stay(a, "stand", random() * 12);
      },
      step(g, dt, events) {
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "stay" && threat(a)) {
            alarm(g, events, a);
            take(a, { x: a.bank.wx, y: a.bank.wy }, { height: 9, speed: 80 });
          } else if (a.state === "stay" && time.t > a.until) stay(a, "stand", 6 + random() * 14);
          else bathe(a, events, { out: a.bank, height: 8, speed: 60, soaks: 6 + random() * 9 });
          if (a.state === "fly") a.pose = "walk"; // its leap
        }
      },
    },

    // Seals lie on the rocks, lift their heads, and slide into the sea when it gets too much.
    bask: {
      begin: (g, a) => stay(a, "rest", random() * 14),
      step(g, dt, events) {
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "stay" && a.bank && threat(a)) {
            alarm(g, events, a);
            take(a, { x: a.bank.wx, y: a.bank.wy }, { height: 0, speed: 44, delay: random() * 0.6 });
          } else if (a.state === "stay" && time.t > a.until) stay(a, random() < 0.66 ? "rest" : "stand", 9 + random() * 24);
          else if (a.pose === "rest" && a.state === "stay" && seen(a, 70)) {
            stay(a, "stand", 6);
            a.flip = know.player.x < a.x;
          } else bathe(a, events, { out: a.state === "wet" ? slotOf(a) : null, height: 0, speed: 30, soaks: 10 + random() * 14 });
          if (a.state === "fly") a.pose = "stand"; // it slides
        }
      },
    },

    // The olms, in and under the water: they have no eyes, and nobody to fear.
    swim: {
      begin: (g, a) => Object.assign(a, { pose: "swim", until: random() * 6 }),
      step(g, dt) {
        for (const a of g.members) {
          if (a.held) continue;
          if (a.to) {
            if (go(a, dt, g.kind.pace)) Object.assign(a, { to: null, until: time.t + 2 + random() * 8 });
          } else if (time.t > a.until) {
            const to = roam(a, 16, 80);
            if (to) send(a, to);
            else a.until = time.t + 2;
          }
          Object.assign(a, { pose: "swim", view: "side" });
        }
      },
    },

    // In the air around something: butterflies over flowers, moths at a lamp, what drifts over the craters.
    flutter: {
      begin(g, a) {
        const { kind, box } = g;
        const lamp = box.prop && box.prop.h > 24;
        Object.assign(a, {
          pose: "fly", state: "air", up: true, turn: random() * 6.28, blink: random() * 5, lean: 0, rise: 1, reach: [Math.min(kind.reach, box.w / 2), Math.min(kind.reach * 0.6, box.h / 2)],
          base: lamp ? box.prop.h - 6 + random() * 5 : between(random, kind.height), center: { x: g.at.x, y: box.prop ? box.prop.y + box.prop.h + (lamp ? 1 : 4) : g.at.y },
        });
        a.middle = { ...a.center };
        float(a);
      },
      step(g, dt, events) {
        for (const a of g.members) if (!a.held) flutter(g, a, dt, events);
      },
    },

    // Round and round, high up: vultures over the bones, bats in the hall. Some vultures stand below and wait.
    circle: {
      begin(g, a) {
        const { kind } = g;
        Object.assign(a, { turn: (a.i / kind.group[1]) * 6.28 + random(), base: between(random, kind.height), round: kind.reach * (0.62 + random() * 0.4), way: g.id % 2 ? 1 : -1, state: "round" });
        const below = kind.grounded && (a.i === 0 || random() < kind.grounded) ? nearGround(g, 74) : null;
        if (below) {
          Object.assign(a, below, { bones: below });
          idle(a, random() * 14);
        } else circle(a, 0);
      },
      step(g, dt, events) {
        const { kind } = g;
        const near = g.members.find((a) => a.state !== "round" && !a.held && threat(a, kind.shy, false));
        if (near && time.t - g.alarm > 1) alarm(g, events, near);
        if (kind.wild && time.t - g.alarm > 6 && know.speed > 92 && seen(g.at, kind.shy)) {
          alarm(g, events, g.members[0]);
          g.burst = time.t;
        }
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "round") {
            circle(a, dt);
            if (a.bones && time.t > a.until && time.t - g.alarm > 16 && !threat({ ...a.bones, group: g }, kind.shy * 1.4, false)) take(a, a.bones, { speed: 74, height: 0 });
          } else if (a.state === "fly") {
            if (fly(a)) {
              if (a.z > 0) Object.assign(a, { state: "round", until: time.t + 20 + random() * 30 });
              else idle(a, 6 + random() * 14, "stand");
            }
          } else if (near) take(a, { ...ringOf(a), z: a.base }, { speed: 96, height: 0, delay: random() * 0.5 });
          else if (a.state === "go") {
            if (go(a, dt, 14)) idle(a);
          } else if (time.t > a.until) idle(a);
        }
      },
    },

    // An owl on its branch: turns its head, and is on another branch before you've seen it properly.
    perch: {
      begin(g, a) {
        const spots = perches(g);
        const on = spots.length ? spots[Math.floor(random() * spots.length)] : nearGround(g, 80);
        if (on) Object.assign(a, { ...on, up: Boolean(on.z) });
        stay(a, "stand", 10 + random() * 30);
      },
      step(g, dt, events) {
        for (const a of g.members) {
          if (a.held) continue;
          const spots = perches(g).filter((s) => Math.hypot(s.x - a.x, s.y - a.y) > 30);
          const hunts = (world.time?.dark ?? 0) > 0.5;
          if (a.state === "fly") {
            if (!fly(a)) continue;
            // low over the ground it was only passing: up again, with or without a mouse
            if (a.stoops && spots.length) take(a, spots[Math.floor(random() * spots.length)], { height: 8, speed: g.kind.pace });
            else stay(a, "stand", hunts ? 7 + random() * 14 : 20 + random() * 50);
            a.stoops = false;
            continue;
          }
          const scared = threat(a);
          if (!scared && time.t < a.until) continue;
          a.until = time.t + 20;
          if (!spots.length) continue;
          if (scared) alarm(g, events, a);
          const mouse = hunts && !scared && random() < 0.7 ? nearGround(g, 150) : null;
          if (mouse) take(a, { ...mouse, z: 7 }, { height: 0, speed: g.kind.pace * 0.8 });
          else take(a, spots[Math.floor(random() * spots.length)], { height: 16, speed: g.kind.pace });
          a.stoops = Boolean(mouse);
        }
      },
    },

    // Dolphins: a pod goes its way under the water; one after another they come out of it. They like boats.
    pod: {
      begin: (g, a) => Object.assign(a, { pose: "swim", leapAt: 2 + a.i * 0.7 + random() * 5, leap: null }),
      step(g, dt, events) {
        for (const a of g.members) dolphin(g, a, dt, events);
      },
    },

    // A repair drone: from lamp to lamp, a while at each, with sparks.
    mend: {
      begin(g, a) {
        const { kind, home } = g;
        const near = (world.props ?? []).filter((p) => ["lamp", "billboard", "holo", "vending", "tramstop"].includes(p.kind) && Math.hypot(p.x - home.x, p.y - home.y) < kind.reach);
        g.jobs = near.map((p, i) => ({ x: p.x + p.w / 2 + (i % 2 ? 13 : -13), y: p.y + p.h + 1, z: Math.max(14, Math.min(p.h - 4, 46)), left: Boolean(i % 2) }));
        if (g.jobs.length) mend(a, g.jobs[Math.floor(random() * g.jobs.length)]);
        else Object.assign(a, { z: between(random, kind.height), up: true, pose: "fly", state: "stay", until: 8 });
      },
      step(g, dt, events) {
        for (const a of g.members) {
          if (a.held) continue;
          if (a.state === "fly") {
            if (fly(a)) mend(a, a.job);
          } else if (time.t > a.until && g.jobs.length > 1) {
            a.job = g.jobs[Math.floor(random() * g.jobs.length)];
            take(a, a.job, { height: 12, speed: g.kind.pace });
          } else if (sparks(a, time.t) && time.t > (g.heard ?? 0) && seen(a, 150)) {
            say(events, "spark", a);
            g.heard = time.t + 6 + random() * 8;
          }
        }
      },
    },

    // The whale of the other side goes its way, high up, from one end of the night to the other; then for a while there's none.
    whale: {
      begin(g, a) {
        const { kind, home } = g;
        const flip = random() < 0.5;
        Object.assign(a, { pose: "fly", up: true, flip, z: kind.height[0], base: kind.height[0], x: home.x + (flip ? 1 : -1) * kind.reach * (0.1 + random() * 0.4), row: home.y });
      },
      step(g, dt) {
        const { kind, home } = g;
        for (const a of g.members) {
          if (a.held) continue;
          a.x += (a.flip ? -1 : 1) * kind.pace * dt;
          Object.assign(a, { y: a.row + Math.sin(time.t * 0.07 + a.phase) * 34, z: a.base + Math.sin(time.t * 0.21 + a.phase) * 6 });
          if (Math.abs(a.x - home.x) > kind.reach + 160) Object.assign(a, { flip: !a.flip, row: home.y + (random() - 0.5) * 260 });
          a.edge = quarter((kind.reach - Math.abs(a.x - home.x)) / 160); // comes out of the haze and goes into it
        }
      },
    },

    // A long ribbon that swims through the air; its body goes where its head went.
    eel: {
      begin(g, a) {
        Object.assign(a, { pose: "fly", up: true, base: between(random, g.kind.height), turn: random() * 6.28, owed: 0, body: [] });
        for (let i = 0; i < EEL.long * EEL.gap; i += 1) a.body.push([a.x - i, a.y, a.base]);
      },
      step(g, dt) {
        for (const a of g.members) eel(g, a, dt);
      },
    },
  };

  // ---------------------------------------------------------------- one of them, one moment

  // What one does when nothing else is on: mostly nothing. seconds given: it stays where it is this time.
  function idle(a, seconds = null, pose = null) {
    const { kind, at, home } = a.group;
    if (pose) return stay(a, pose, seconds ?? 2);
    const roll = random();
    const goes = (part, ...way) => {
      const to = seconds === null && roll < part ? roam(a, ...way) : null;
      if (to) send(a, to);
      return Boolean(to);
    };
    // somebody with fish: worth a walk, and worth sitting down beside
    const angler = LIKES_FISH.has(kind.id) && !a.up && seconds === null && a.group.passing.find((p) => /fish|angler/.test(p.job ?? ""));
    if (angler) {
      const side = a.i % 2 ? 1 : -1;
      const to = nearestFit(a.group, angler.x + side * (20 + a.i * 6), angler.y + 4, a);
      if (to && Math.hypot(to.x - a.x, to.y - a.y) > 16 && straight(a, to)) return send(a, to);
      if (Math.hypot(angler.x - a.x, angler.y - a.y) < 60) {
        a.flip = angler.x < a.x;
        return stay(a, kind.id === "cat" ? "sit" : "stand", 6 + random() * 9);
      }
    }
    // whoever has lost the others goes back to them first
    if (seconds === null && !a.up && (kind.mind === "herd" || kind.mind === "flock") && Math.hypot(a.x - at.x, a.y - at.y) > Math.max(46, kind.space * 3.4)) {
      if (kind.mind === "flock") return take(a, landing(a, a), { height: kind.height * 0.5 });
      const back = roam(a, 0, kind.space * 1.6, at) ?? towards(a, at) ?? roam(a, 16, 90);
      if (back) return send(a, back);
    }
    if (kind.mind === "herd" && kind.pecks) return goes(0.24, 5, 24, at) || stay(a, roll < 0.72 ? "eat" : roll < 0.94 ? "stand" : "rest", seconds ?? 2 + random() * 6);
    if (kind.mind === "herd") {
      const rests = kind.rests ?? 0.3;
      if (roll < rests) return stay(a, random() < 0.3 ? napping("rest") : "rest", seconds ?? 18 + random() * 40);
      return goes(rests + 0.16, 6, 20) || stay(a, roll < 0.88 ? "eat" : "stand", seconds ?? 7 + random() * 16);
    }
    if (kind.mind === "flock") {
      if (a.up) return stay(a, roll < 0.7 ? "stand" : "rest", seconds ?? 6 + random() * 20);
      return (kind.pace && goes(0.34, 6, 34, at)) || stay(a, kind.pace && roll < 0.72 ? "eat" : "stand", seconds ?? 2 + random() * 7);
    }
    if (kind.mind === "circle") {
      const to = roll < 0.25 && seconds === null ? nearGround(a.group, 74) : null;
      if (to && ground.clear("wild", a, to, 6)) return send(a, to);
      return stay(a, roll < 0.6 ? "stand" : roll < 0.8 ? "eat" : "rest", seconds ?? 6 + random() * 14);
    }
    const naps = kind.naps ?? 0;
    if (roll < naps) return stay(a, random() < 0.6 ? napping("sit") : "sit", seconds ?? 14 + random() * 36);
    if (roll < naps + 0.34) return stay(a, kind.eats || random() < 0.2 ? "eat" : "sit", seconds ?? 5 + random() * 12);
    const lives = kind.mind === "friend" ? a.home : home;
    return goes(1, 18, kind.mind === "friend" ? 54 : 96, random() < 0.6 ? a : lives) || stay(a, "stand", seconds ?? 2 + random() * 6);
  }

  const quarter = (k) => Math.ceil(Math.max(0, Math.min(1, k)) * 4) / 4;
  function mend(a, job) {
    Object.assign(a, { ...job, x: job.x, y: job.y, z: job.z, up: true, flip: job.left, job, pose: "fly", state: "stay", until: time.t + 9 + random() * 14 });
  }
  // Is it welding just now? In bursts, with a look at the work between.
  const sparks = (a, t) => a.species === "fixbot" && a.state === "stay" && !a.held && (t + a.phase * 3) % 3.4 < 1.3;

  function prowl(a, dt, events, from) {
    if (a.held) return;
    const { kind } = a.group;
    if (a.flight) {
      // head first into the snow, where it heard something
      if (fly(a)) stay(a, "eat", 2.5 + random() * 3);
      else a.pose = "run";
      return;
    }
    if (kind.pounces && !from && a.state === "stay" && a.pose === "eat" && time.t > a.until - 1.5 && !a.leapt) {
      const to = { x: a.x + (a.flip ? -22 : 22), y: a.y };
      a.leapt = true;
      if (fits(a.group, to.x, to.y) && straight(a, to)) return take(a, to, { height: 15, speed: 34, then: "pounce" });
    } else if (a.to) a.leapt = false;
    const to = from && a.state !== "run" ? awayFrom(a, from, kind.wary ? 150 : 100) : null;
    if (to) {
      alarm(a.group, events, a);
      send(a, to, "run");
    }
    if (a.to) {
      const runs = a.state === "run";
      if (!go(a, dt, runs ? kind.run : kind.pace)) return;
      idle(a, runs ? 2 + random() * 3 : null, runs ? "stand" : null);
      if (runs && know.player) a.flip = know.player.x < a.x; // stops and looks back
    } else if (time.t > a.until) idle(a);
  }

  function friend(g, a, dt, events) {
    const { kind } = g;
    const wheels = a.state !== "run" && g.wheels?.find((v) => Math.hypot(v.x - a.x, v.y - a.y) < 44);
    const aside = wheels && awayFrom(a, wheels, 60);
    if (aside) send(a, aside, "run");
    const player = seen(a, a.state === "come" ? 170 : 92);
    const d = player ? Math.hypot(player.x - a.x, player.y - a.y) : 999;
    if (a.state === "run") {
      if (go(a, dt, kind.run)) idle(a, 2, "stand");
      return;
    }
    if (a.state === "come") {
      a.bored += dt;
      if (!player || a.bored > 13 || Math.hypot(a.x - a.home.x, a.y - a.home.y) > 210) {
        a.bored = 70; // it takes a while until it comes again
        const back = straight(a, a.home) ? a.home : towards(a, a.home) ?? roam(a, 20, 90);
        if (back) send(a, back);
        else idle(a, 3, "sit");
      } else if (d > (a.near ? 30 : 19)) {
        a.near = false;
        a.to = player;
        if (!nudge(a, dt, d > 60 ? kind.run : kind.pace * 1.35)) a.pose = "wag";
      } else Object.assign(a, { near: true, flip: player.x < a.x, view: "side", pose: know.speed < 6 && a.bored % 6 > 3 ? "sit" : "wag" });
      return;
    }
    a.bored = Math.max(0, a.bored - dt);
    const comes = a.i % 2 === 0 && a.i < 4; // of a team only two; the others wag where they are
    if (player && !a.bored && a.pose === "sleep") {
      if (d < 46) idle(a, 1.2, "sit");
    } else if (player && comes && !a.bored && know.speed < 110) {
      Object.assign(a, { state: "come", near: false });
      if (time.t - (g.greeted ?? -99) > 12) say(events, "call", a);
      g.greeted = time.t;
    } else if (player && !comes) Object.assign(a, { state: "stay", to: null, pose: "wag", view: "side", flip: player.x < a.x, until: time.t + 1 });
    else if (a.to) {
      if (go(a, dt, kind.pace)) idle(a);
    } else if (time.t > a.until) idle(a);
  }
  // Towards a.to without having looked at the whole way: along a wall, or not at all.
  function nudge(a, dt, speed) {
    const { kind } = a.group;
    const [dx, dy] = [a.to.x - a.x, a.to.y - a.y];
    const far = Math.hypot(dx, dy) || 1;
    for (const [mx, my] of [[dx / far, dy / far], [Math.sign(dx), 0], [0, Math.sign(dy)]]) {
      const [x, y] = [a.x + mx * speed * dt, a.y + my * speed * dt];
      if ((!mx && !my) || !ground.stands(kind.ground, x, y, half(kind))) continue;
      Object.assign(a, { x, y, gone: a.gone + speed * dt, pose: speed > kind.pace * 1.7 ? "run" : "walk" });
      face(a, dx, dy);
      return true;
    }
    return false;
  }

  function burrow(g, a, dt, events) {
    const { kind } = g;
    if (a.state === "down") {
      if (threat(a, kind.shy * 0.8)) Object.assign(a, { pose: "hidden", until: Math.max(a.until, time.t + 2 + random() * 2) });
      else if (time.t < a.until) return;
      else if (a.pose === "hidden") Object.assign(a, { pose: "peek", until: time.t + 2.5 + random() * 5 });
      else if (random() < kind.out) {
        a.hidden = false;
        idle(a, 2, kind.alert ? "alert" : "stand");
      } else Object.assign(a, { pose: "hidden", until: time.t + 4 + random() * 10 });
      return;
    }
    const from = a.state !== "home" && threat(a);
    if (from) {
      alarm(g, events, a);
      const home = straight(a, a.hole);
      const to = home ? a.hole : a.state !== "run" && awayFrom(a, from, 60);
      if (to) send(a, to, home ? "home" : "run");
    } else if (kind.alert && a.state === "stay" && a.pose !== "alert" && seen(a, kind.alert)) {
      stay(a, "alert", 3);
      Object.assign(a, { view: "side", flip: know.player.x < a.x });
    }
    if (a.to) {
      if (!go(a, dt, a.state === "go" ? kind.pace : kind.run)) return;
      if (a.state === "home") Object.assign(a, { hidden: true, state: "down", pose: "hidden", to: null, until: time.t + 4 + random() * 5 });
      else stay(a, "stand", 2 + random() * 3);
    } else if (time.t > a.until) {
      if (random() < 0.24 && straight(a, a.hole)) return send(a, a.hole, "home");
      const to = random() < 0.5 ? roam(a, 8, 46, a.hole) : null;
      if (to) send(a, to);
      else stay(a, random() < 0.4 ? "alert" : random() < 0.6 ? "eat" : "stand", 2 + random() * 6);
    }
  }

  // Into the water with a splash, a while in it, and out again.
  function bathe(a, events, { out, height, speed, soaks }) {
    if (a.state === "fly" && fly(a)) {
      a.wet = !a.wet;
      if (a.wet) {
        say(events, "splash", a);
        Object.assign(a, { state: "wet", pose: "swim", until: time.t + soaks });
      } else stay(a, "stand", 8 + random() * 16);
    } else if (a.state === "wet" && out && time.t > a.until && !threat({ ...a, x: out.x, y: out.y })) take(a, { x: out.x, y: out.y }, { height, speed });
  }

  function flutter(g, a, dt, events) {
    const { kind, box } = g;
    if (a.out) {
      // a wisp that somebody nearly had: gone, and a little further on there's a light
      if (time.t < a.out) return;
      a.out = 0;
      const to = know.player ? Math.atan2(a.y - know.player.y, a.x - know.player.x) + (random() - 0.5) : random() * 6.28;
      const next = { x: a.center.x + Math.cos(to) * 74, y: a.center.y + Math.sin(to) * 56 };
      if (inBox(box, next.x, next.y)) a.center = next;
    } else if (kind.leads && seen(a, 26)) {
      a.out = time.t + 1.6;
      say(events, "flee", a);
      return;
    }
    if (a.state === "sits") {
      if (time.t < a.until && !threat(a, 26)) return;
      Object.assign(a, { state: "air", rise: 0 });
    }
    a.turn += dt * (kind.pace / Math.max(12, a.reach[0]));
    a.rise = Math.min(1, a.rise + dt * 0.8);
    // a drifter gives way, a little; a gazer comes nearer while you hold still
    const player = seen(a, 170);
    const d = player ? Math.max(1, Math.hypot(player.x - a.x, player.y - a.y)) : 999;
    const push = player && kind.leads ? (d < 92 ? -1 : 0) : !player || !kind.friendly ? 0 : d < 40 && know.speed > 20 ? -1 : kind.stares && know.speed < 6 && d > 34 ? 1 : 0;
    a.lean += (push - a.lean) * Math.min(1, dt * 1.6);
    const pull = player ? { x: ((player.x - a.x) / d) * a.lean * 26, y: ((player.y - a.y) / d) * a.lean * 26 } : { x: 0, y: 0 };
    const to = { x: a.center.x + (pull.x + (a.middle.x - a.center.x) * 0.12) * dt, y: a.center.y + (pull.y + (a.middle.y - a.center.y) * 0.12) * dt };
    if (inBox(box, to.x, to.y) || box.prop) a.center = to;
    float(a);
    a.pose = "fly";
    if (kind.stares) a.gaze = (time.t + a.blink) % 4.6 < 0.16 ? 9 : player ? 1 + ((Math.round((Math.atan2(player.y - 14 - (a.y - a.z), player.x - a.x) / Math.PI) * 4) + 8) % 8) : 0;
    if (kind.lands && a.rise === 1 && random() < dt * 0.07 && !threat(a, 30)) Object.assign(a, { state: "sits", pose: "stand", z: 5, until: time.t + 3 + random() * 7 });
  }
  function float(a) {
    const { kind } = a.group;
    const w = a.turn;
    const [rx, ry] = a.reach;
    const jitter = kind.size < 4 ? 0.2 : 0.05;
    const x = a.center.x + (Math.sin(w + a.phase) * 0.8 + Math.sin(w * 3.7 + a.phase * 2) * jitter) * rx;
    const y = a.center.y + (Math.cos(w * 0.83 + a.phase * 1.7) * 0.8 + Math.sin(w * 4.3) * jitter) * ry;
    if (Math.abs(x - a.x) > 0.04) a.flip = x < a.x;
    Object.assign(a, { x, y, z: (a.base + Math.sin(w * 2.3 + a.phase) * (kind.size < 4 ? 4 : 3)) * (0.35 + 0.65 * a.rise) });
  }

  const ringOf = (a) => ({ x: a.group.home.x + Math.cos(a.turn) * a.round, y: a.group.home.y + Math.sin(a.turn) * a.round * 0.55 });
  function circle(a, dt) {
    const { kind, burst = -99 } = a.group;
    a.turn += (a.way * dt * kind.pace * (time.t - burst < 4 ? 1.9 : 1)) / a.round;
    const at = ringOf(a);
    if (kind.wild) {
      at.x += Math.sin(time.t * 2.7 + a.phase * 3) * 17;
      at.y += Math.cos(time.t * 3.3 + a.phase * 5) * 11;
    }
    if (dt) face(a, at.x - a.x, (at.y - a.y) * 1.3);
    Object.assign(a, { ...at, z: a.base + Math.sin(time.t * (kind.wild ? 2.1 : 0.4) + a.phase) * (kind.wild ? 9 : 4), up: true, pose: kind.wild || (time.t + a.phase * 4) % 11 < 1.1 ? "fly" : "glide" });
  }

  function dolphin(g, a, dt, events) {
    const { kind, boat } = g;
    const ahead = a.flip ? -1 : 1;
    if (a.leap !== null) {
      a.leap += dt / 1.15;
      const x = a.x + ahead * 62 * dt;
      if (ground.stands("sea", x, a.y, 8)) a.x = x;
      Object.assign(a, { z: Math.max(0, Math.sin(Math.min(1, a.leap) * Math.PI) * 19), pose: "leap", tilt: a.leap < 0.34 ? 0 : a.leap < 0.66 ? 1 : 2 });
      if (a.leap < 1) return;
      Object.assign(a, { leap: null, z: 0, up: false, pose: "swim", to: null, leapAt: time.t + (boat ? 2.5 : 5) + random() * 8 });
      say(events, "splash", a);
      return;
    }
    if (boat && a.chased !== boat) {
      const beside = { x: boat.x + (a.i % 2 ? 1 : -1) * (34 + a.i * 8), y: boat.y + 14 + a.i * 9 };
      if (fits(g, beside.x, beside.y) && straight(a, beside)) {
        send(a, beside);
        a.chased = boat;
      }
    }
    const [lead] = g.members;
    if (a.to) {
      if (go(a, dt, boat ? kind.run : kind.pace * (0.9 + a.i * 0.06))) Object.assign(a, { to: null, chased: null });
    } else {
      const beside = a !== lead && lead.to ? { x: lead.to.x - (lead.flip ? -1 : 1) * a.i * 26, y: lead.to.y + (a.i % 2 ? 16 : -14) } : null;
      const to = beside && fits(g, beside.x, beside.y) && straight(a, beside) ? beside : roam(a, 40, 190);
      if (to) send(a, to);
    }
    Object.assign(a, { pose: "swim", view: "side" });
    if (time.t > a.leapAt && [40, 78].every((d) => ground.stands("sea", a.x + ahead * d, a.y, 8))) {
      Object.assign(a, { leap: 0, up: true });
      say(events, "splash", a);
    }
  }

  function eel(g, a, dt) {
    const { kind, box, home } = g;
    if (!a.to || Math.hypot(a.to.x - a.x, a.to.y - a.y) < 24 || time.t - a.since > 14) {
      const within = (value, from, long) => Math.max(from, Math.min(from + long, value));
      a.to = { x: within(home.x + (random() - 0.5) * 2 * kind.reach, box.x, box.w), y: within(home.y + (random() - 0.5) * 2 * kind.reach, box.y, box.h) };
      a.since = time.t;
    }
    // it turns slowly, and winds as it goes
    const want = Math.atan2(a.to.y - a.y, a.to.x - a.x);
    const off = Math.atan2(Math.sin(want - a.turn), Math.cos(want - a.turn));
    a.turn += Math.max(-1.5 * dt, Math.min(1.5 * dt, off));
    const way = a.turn + Math.sin(time.t * 3.1 + a.phase) * 0.75;
    a.owed += kind.pace * dt;
    for (; a.owed >= 1; a.owed -= 1) {
      a.x += Math.cos(way);
      a.y += Math.sin(way) * 0.8;
      a.body.pop();
      a.body.unshift([a.x, a.y, a.base + Math.sin(time.t * 1.4 + a.phase) * 5]);
    }
    Object.assign(a, { z: a.body[0][2], flip: Math.cos(way) < 0 });
  }

  function slotOf(a) {
    const { at } = a.group;
    return nearestFit(a.group, at.x + Math.cos(a.slot.a) * a.slot.d, at.y + Math.sin(a.slot.a) * a.slot.d * 0.7, a);
  }
  // Free ground near where a group of flyers lives, for those of them who stand below.
  function nearGround(g, reach) {
    for (let k = 0; k < 12; k += 1) {
      const turn = random() * 6.28;
      const d = 14 + random() * reach;
      const to = { x: g.home.x + Math.cos(turn) * d, y: g.home.y + Math.sin(turn) * d * 0.6 };
      if (ground.stands("wild", to.x, to.y, 6)) return to;
    }
    return null;
  }
  // Land with water right beside it: where a frog sits and a seal slides in.
  function edgeSpot(g) {
    let best = null;
    for (let k = 0; k < 120 && !(best && k > 50); k += 1) {
      const [x, y] = [g.box.x + random() * g.box.w, g.box.y + random() * g.box.h];
      if (!ground.stands("town", x, y, 3)) continue;
      for (const [dx, dy] of [[0, 20], [20, 0], [-20, 0], [0, -20], [0, 30], [30, 0], [-30, 0], [0, -30]]) {
        if (!ground.stands("water", x + dx, y + dy, 4)) continue;
        const score = -Math.hypot(x - g.at.x, y - g.at.y) - g.members.filter((o) => o.bank && Math.hypot(o.bank.x - x, o.bank.y - y) < 14).length * 60;
        if (!best || score > best.score) best = { x, y, wx: x + dx, wy: y + dy, score };
        break;
      }
    }
    return best;
  }

  // Up, all of them, away from what frightened them; they come down together somewhere else.
  function lift(g, from) {
    const away = Math.atan2(g.at.y - from.y, g.at.x - from.x);
    for (let k = 0; k < 14; k += 1) {
      const turn = away + (random() - 0.5) * (1 + k * 0.4);
      const d = 90 + random() * 130;
      const at = { x: g.at.x + Math.cos(turn) * d, y: g.at.y + Math.sin(turn) * d * 0.8 };
      if (!fits(g, at.x, at.y)) continue;
      g.at = at;
      break;
    }
    for (const a of g.members) if (!a.flight && !a.held) {
      const d = Math.hypot(a.x - from.x, a.y - from.y);
      take(a, landing(a, from), { speed: 105 + random() * 30, delay: Math.min(0.9, d / 260) + random() * 0.12, height: g.kind.height * (0.7 + random() * 0.6) });
    }
    g.wait = 30 + random() * 50;
  }
  function landing(a, from) {
    const g = a.group;
    if (random() < g.kind.roofs) {
      const taken = (s) => g.members.some((o) => o !== a && Math.abs((o.flight?.to.x ?? o.x) - s.x) < 8 && Math.abs((o.flight?.to.y ?? o.y) - s.y) < 3);
      const free = perches(g).filter((s) => Math.hypot(s.x - from.x, s.y - from.y) > 60 && !taken(s));
      if (free.length) return free[Math.floor(random() * free.length)];
    }
    return slotOf(a) ?? g.at;
  }

  // The star deer aren't there any more; a moment later they are, somewhere else.
  function vanish(g, events, a, from) {
    alarm(g, events, a);
    let to = null;
    for (let k = 0; k < 30; k += 1) {
      const at = { x: g.box.x + random() * g.box.w, y: g.box.y + random() * g.box.h };
      if (fits(g, at.x, at.y) && (!to || Math.hypot(at.x - from.x, at.y - from.y) > Math.hypot(to.x - from.x, to.y - from.y))) to = at;
    }
    g.at = to ?? g.at;
    for (const o of g.members) if (!o.held) Object.assign(o, { state: "gone", fade: -random() * 0.4, moved: false, pose: "stand", to: null, next: null });
    g.wait = 30 + random() * 30;
  }
  function appear(a, dt) {
    a.fade += dt * 0.9;
    if (a.fade >= 1 && !a.moved) Object.assign(a, slotOf(a) ?? a.group.at, { moved: true });
    a.alpha = Math.round(Math.min(1, Math.abs(1 - Math.max(0, a.fade))) * 5) / 5;
    if (a.fade < 2) return;
    a.alpha = 1;
    idle(a, 3, "stand");
  }

  // Gulls: behind every boat, and down on whoever stands about with something to eat.
  function gulls(g, events) {
    const { boat } = g;
    if (boat && time.t > (g.follow ?? 0)) {
      g.follow = time.t + 2.4;
      const way = Math.atan2(boat.vy ?? 0, boat.vx ?? 1);
      for (const a of g.members.slice(0, 5)) {
        if (a.held || (a.flight && (a.flight.then !== "follow" || time.t - a.flight.born < a.flight.lasts * 0.7))) continue;
        take(a, { x: boat.x - Math.cos(way) * (26 + a.i * 12) + (random() - 0.5) * 34, y: boat.y - Math.sin(way) * 20 + (random() - 0.5) * 30, z: 34 + random() * 22 }, { speed: 100, height: 6, then: "follow" });
      }
    }
    for (const a of g.members) {
      if (a.state === "stay" && a.up && a.afloat) {
        // the boat has gone on without it: down again
        a.afloat = false;
        take(a, landing(a, a), { speed: 100, height: 8 });
      }
      a.afloat = a.flight?.then === "follow" || (a.afloat && a.state === "fly");
      if (a.carries && !a.flight && time.t > a.eaten) a.carries = false;
      if (a.flight?.then !== "steal" || time.t < a.flight.born + a.flight.lasts - 0.05) continue;
      const { to } = a.flight;
      Object.assign(a, to);
      if (Math.hypot(a.lunch.x - to.x, a.lunch.y - to.y) < 14) {
        Object.assign(a, { carries: true, eaten: time.t + 9 });
        say(events, "steal", a);
      }
      take(a, landing(a, to), { speed: 130, height: 48 });
    }
    g.hungry ??= time.t + 25 + random() * 50;
    if (boat || time.t < g.hungry) return;
    const who = g.passing.find((p) => !p.path && Math.hypot(p.x - g.at.x, p.y - g.at.y) < 190);
    const a = who && g.members.find((o) => !o.flight && !o.held);
    g.hungry = time.t + (a ? 70 + random() * 90 : 6);
    if (!a) return;
    take(a, { x: who.x, y: who.y + 1, z: 17 }, { speed: 150, height: 34, then: "steal" });
    a.lunch = who;
  }

  // ---------------------------------------------------------------- the day and the night

  const quietly = new Set(["run", "home", "wet", "gone", "come", "fly"]); // not a moment to think of bed
  const watchers = []; // eyes at the edge of the wood
  // The clock as it is now, or null: then it's an ordinary day, and nobody ever goes to bed.
  const clockNow = () => (Number.isFinite(world.time?.hour) ? world.time : null);
  // Each has a few minutes of its own, always the same ones; a line of ducks keeps together.
  const ownTime = (a) => (hashString(a.group.kind.mind === "paddle" ? `${a.group.id}` : a.id) % 1000) / 1000 - 0.5 + (a.group.kind.mind === "paddle" ? a.i * 0.02 : 0);
  function isUp(a, now) {
    const { awake } = DAYS[a.species];
    if (awake === "always" && !DAYS[a.species].rest) return true;
    a.own ??= ownTime(a);
    const lot = awake === "nap" ? (hashString(`${a.id}|${Math.floor(((now.day ?? 1) * 24 + now.hour + a.own) / 2.5)}`) % 100) / 100 : 0;
    return wakes(a.species, place, now.hour, time.sun, a.own, a.i, lot);
  }

  function byTheClock(events) {
    const now = clockNow();
    if (!now) return;
    const jumped = time.hour === undefined || Math.min(Math.abs(now.hour - time.hour), 24 - Math.abs(now.hour - time.hour)) > JUMP || (now.day ?? 1) !== (time.day ?? now.day ?? 1) + (now.hour < time.hour ? 1 : 0);
    if (time.hour === undefined) {
      const { light, dark } = SUNS[place] ?? SUNS.meadow;
      time.sun = { up: (light[0] + light[1]) / 2, down: (dark[0] + dark[1]) / 2 };
      populateNight();
    }
    Object.assign(time, { hour: now.hour, day: now.day ?? 1 });
    for (const g of groups) if (g.nightly) haunt(g, now, jumped);
    if (jumped || still) for (const g of groups) if (!g.nightly) for (const a of g.members) atOnce(a, now, jumped);
  }

  // Whoever is taken away in the middle of a flight is set down where it was going; an owl low over the ground, on the branch it left.
  function setDown(a) {
    if (!a.flight) return;
    const spot = a.stoops ? a.flight.from : a.flight.to;
    Object.assign(a, { x: spot.x, y: spot.y, z: spot.z, up: spot.z > 0, flight: null, stoops: false, state: "stay", pose: a.group.kind.mind === "mend" ? "fly" : "stand" });
  }

  // Those of the night: there while it's dark enough for them, some of them not every night.
  function haunt(g, now, jumped) {
    const { some, id } = g.kind;
    const night = (now.day ?? 1) - (now.hour < 12 ? 1 : 0);
    const tonight = !some || (hashString(`${world.seed}|${id}`) + night) % some === 0;
    g.out = false;
    if (!tonight && !(jumped || g.members.some((a) => !a.away))) return;
    for (const a of g.members) {
      const alpha = tonight ? quarter(((now.dark ?? 0) - a.comes) / 0.3) : 0;
      if (alpha > 0 && a.away) {
        Object.assign(a, { away: false, hidden: a.state === "down", held: 0 });
        if (a.state === "down") a.until = time.t + random() * 9;
        else if (["prowl", "herd", "crawl", "crab"].includes(g.kind.mind)) {
          const spot = taken(g.kind, a.x, a.y, a) ? nearestFit(g, a.x, a.y, a) : null;
          Object.assign(a, spot, { until: time.t + 1 + random() * 5 });
        } else if (a.up && g.kind.mind === "perch") a.until = time.t + 4 + random() * 12;
      } else if (!alpha && !a.away) {
        setDown(a);
        Object.assign(a, { away: true, hidden: true, held: Infinity, to: null, bed: null, ...(g.kind.hole !== undefined ? { state: "down", pose: "hidden", x: a.hole.x, y: a.hole.y } : a.state === "stay" || a.up ? {} : { state: "stay", pose: "stand" }) });
      }
      if (a.state !== "gone") a.alpha = a.out ? 0 : a.edge === undefined ? alpha : Math.min(alpha, a.edge);
      if (alpha > 0) g.out = true;
    }
  }

  // To bed, or up, in no time: after a trip, after loading, and when nothing may move.
  function atOnce(a, now, jumped) {
    const up = isUp(a, now);
    if (up && !a.bed) return;
    if (!up && a.bed?.now === "in" && !jumped) return;
    setDown(a);
    Object.assign(a, { to: null, next: null, held: 0, fresh: 0, alpha: 1 });
    if (!up) {
      a.bed = null;
      return toBed(a, true);
    }
    const { mind } = a.group.kind;
    getUp(a, null, true);
    if (a.up && (mind === "flock" || a.bones)) {
      Object.assign(a, a.bones ?? slotOf(a) ?? a.group.at, { z: 0, up: false, flight: null });
      idle(a, random() * 6, "stand");
    }
  }

  // Everybody of a group who goes to bed, is in it, or gets up.
  function sleepers(g, dt, events) {
    if (g.nightly) return;
    const now = clockNow();
    for (const a of g.members) {
      if (a.bed) inBed(a, now, dt, events);
      else {
        if (a.alpha < 1 && a.rises) a.alpha = quarter((time.t - a.rises) / 0.9);
        if (!a.held && !a.flight && time.t > a.fresh && time.t - g.alarm > 6 && (!quietly.has(a.state) || a.state === "home") && a.leap == null && !isUp(a, now)) toBed(a);
      }
    }
  }

  function toBed(a, atOnce = false) {
    const spot = BEDS[DAYS[a.species].bed](a, atOnce) ?? BEDS.here(a);
    Object.assign(a, { bed: { pose: DAYS[a.species].pose ?? "sleep", z: 0, ...spot, now: "way", tries: 0, petted: 0 }, held: Infinity, next: null, rises: 0 });
    if (atOnce || a.state === "down" || Math.hypot(a.bed.x - a.x, a.bed.y - a.y) + Math.abs(a.bed.z - a.z) < 2) return lie(a, atOnce);
    if (a.bed.flies || airborne(a.group.kind) || a.group.kind.mind === "flock" || a.up) take(a, a.bed, { height: a.bed.height ?? 22, speed: a.bed.speed ?? 78, delay: random() * 1.4, then: "bed" });
    else headFor(a);
    return undefined;
  }
  // The next bit of the way to bed; where there's no way on, it lies down where it is.
  function headFor(a) {
    const { bed } = a;
    if (Math.hypot(bed.x - a.x, bed.y - a.y) < 2) return lie(a);
    bed.tries += 1;
    const to = straight(a, bed) ? bed : bed.tries < 8 ? towards(a, bed) : null;
    if (to) return send(a, to, "bed");
    Object.assign(bed, { x: a.x, y: a.y, z: 0, within: false, pose: a.group.kind.mind === "paddle" ? "doze" : "sleep" });
    return lie(a);
  }
  function lie(a, atOnce = false) {
    const { bed } = a;
    Object.assign(bed, { now: "in", since: atOnce ? -99 : time.t });
    Object.assign(a, { x: bed.x, y: bed.y, z: bed.z, up: bed.z > 0, to: null, flight: null, state: "abed", pose: bed.pose, view: "side", hidden: Boolean(bed.within && (atOnce || a.state === "down")) });
    if (a.species === "gazer") a.gaze = 9;
  }
  function inBed(a, now, dt, events) {
    const { bed, group: { kind, id } } = a;
    if (bed.now === "way") {
      if (a.flight) {
        if (fly(a)) lie(a);
        return;
      }
      if (isUp(a, now)) return getUp(a, events);
      if (kind.shy && threat(a, kind.shy * 0.7)) return startle(a, events);
      const there = go(a, dt, kind.pace * 1.1);
      if (kind.mind === "paddle") a.pose = "swim";
      if (there) headFor(a);
      return;
    }
    if (bed.petted) {
      if (time.t < bed.petted) return;
      Object.assign(a, { pose: bed.pose, ...(a.species === "gazer" ? { gaze: 9 } : null) });
      bed.petted = 0;
    }
    if (isUp(a, now)) return getUp(a, events);
    if (bed.within) {
      // in, or under a leaf: it isn't seen any more
      if (a.hidden) {
        if (bed.leaves && now.hour > time.sun.up && now.hour < time.sun.down) toBed(a); // the bats come home
        return;
      }
      a.alpha = 1 - quarter((time.t - bed.since) / 0.8);
      if (a.alpha <= 0) Object.assign(a, { hidden: true, alpha: 1 });
      return;
    }
    if (bed.pose === "hang" && !(now.hour > time.sun.up - 0.4 && now.hour < time.sun.down + 0.5)) return toBed(a); // the evening bell: out, all of them
    if (kind.mind === "friend") a.pose = seen(a, 40) ? "rest" : bed.pose; // one eye open
    if ((time.tick + id) % 4 === 0 && kind.shy && a.z < 10 && threat(a, kind.shy * 0.4, false)) startle(a, events);
  }
  // Woken by somebody's feet: up, away, and it takes a while until it lies down again.
  function startle(a, events) {
    const { group } = a;
    if (time.t - (group.woken ?? -99) > 3) say(events, "wake", a);
    group.woken = time.t;
    getUp(a, null);
    Object.assign(a, { fresh: time.t + 14 + random() * 12, until: time.t });
  }
  function getUp(a, events, atOnce = false) {
    const { mind } = a.group.kind;
    const within = a.hidden;
    Object.assign(a, { bed: null, held: 0, to: null, hidden: false, fresh: time.t + 5, rises: within && !atOnce ? time.t : 0, alpha: within && !atOnce ? 0.25 : 1 });
    if (mind === "hole") Object.assign(a, { state: "down", hidden: true, pose: "hidden", alpha: 1, until: time.t + random() * 5 });
    else if (mind === "paddle") Object.assign(a, { state: "follow", pose: "swim", until: time.t + 1 + random() * 4 });
    else if (mind === "flutter") Object.assign(a, { state: "air", pose: "fly", up: true, rise: 0.2 });
    else if (mind === "circle" && a.up) atOnce ? Object.assign(a, { state: "round" }) : take(a, { ...ringOf(a), z: a.base }, { speed: 84, height: 0, delay: random() * 2.4 });
    else if (mind === "flock" && a.up && !atOnce) take(a, landing(a, a), { speed: 92, height: a.group.kind.height * 0.5, delay: random() * 3 });
    else if (mind === "bask") stay(a, "rest", 3 + random() * 9);
    else if (DAYS[a.species].crows && events && know.player && Math.hypot(know.player.x - a.x, know.player.y - a.y) < 420) {
      stay(a, "call", 1.6);
      say(events, "wake", a);
    } else stay(a, "stand", 1 + random() * 3);
  }

  // Where each sleeps: { x, y, z, pose, flies, within (not seen any more) }, or null when there's no such place.
  const nearest = (list, a, d) => list.filter((o) => Math.hypot(o.x + o.w / 2 - a.x, o.y + o.h - a.y) < d).sort((o, p) => Math.hypot(o.x + o.w / 2 - a.x, o.y + o.h - a.y) - Math.hypot(p.x + p.w / 2 - a.x, p.y + p.h - a.y));
  const props = (...kinds) => (world.props ?? []).filter((p) => kinds.includes(p.kind));
  // Up there, each with a place of its own; the pictures are looked at only once for a group.
  function roost(a, list) {
    const { group } = a;
    group.roost ??= list();
    const spot = group.roost.find((s) => !group.members.some((o) => o !== a && o.bed && o.bed.x === s.x && o.bed.y === s.y));
    return spot ? { ...spot, flies: true } : null;
  }
  const SOFT = { tries: 34, bed: true }; // nobody sleeps on the road
  const BEDS = {
    here: (a) => ({ x: a.x, y: a.y, z: a.up ? a.z : 0, ...(a.up ? null : nearestFit(a.group, a.x, a.y, a, SOFT)) }),
    huddle(a) {
      const { at } = a.group;
      if (airborne(a.group.kind)) return nearGround(a.group, 90);
      return nearestFit(a.group, at.x + Math.cos(a.slot.a) * a.slot.d * 0.7, at.y + Math.sin(a.slot.a) * a.slot.d * 0.5, a, SOFT);
    },
    // The hens go in; without a shed they sit together where they are.
    shed(a, atOnce) {
      const { group } = a;
      group.shed ??= nearest(props("shed"), group.at, 260).map((p) => nearestFit(group, p.x + p.w / 2, p.y + p.h + 3)).find((door) => door && (atOnce || ground.clear(group.kind.ground, group.at, door, 3))) ?? false;
      return group.shed ? { ...group.shed, within: true, pose: "stand" } : BEDS.huddle(a);
    },
    kennel(a) {
      const { group, home = a } = a;
      group.kennels ??= nearest(props("kennel"), group.home, 300);
      const kennel = group.kennels[a.i % Math.max(1, Math.min(2, group.kennels.length))];
      const [x, y] = kennel ? [kennel.x + kennel.w / 2 + (a.i % 4 < 2 ? -1 : 1) * (kennel.w / 2 + 10), kennel.y + kennel.h + 3] : [home.x, home.y];
      return nearestFit(group, x, y, a, SOFT) ?? nearestFit(group, home.x, home.y, a, SOFT);
    },
    hole: (a) => (a.hole ? { ...a.hole, within: true, pose: "hidden" } : null),
    roof: (a) => roost(a, () => rowsFor(a.group)) ?? BEDS.huddle(a),
    // Without enough trees some of them take a roof too.
    tree: (a) => roost(a, () => rowsFor(a.group, nearest(props("tree", "bigtree", "columns", "gantry", "pylon"), a.group.home, 420).slice(0, 9).map((p) => perchOn(world, p, false, random, ["tree", "bigtree"].includes(p.kind) ? 8 : 0)).filter((s) => s && ground.inside(s.x, s.y - s.z)))) ?? BEDS.huddle(a),
    water(a) {
      const { home } = a.group;
      const spot = nearestFit(a.group, home.x + Math.cos(a.slot.a) * a.i * 5, home.y + Math.sin(a.slot.a) * a.i * 4, a);
      return { ...(spot ?? { x: a.x, y: a.y }), pose: "doze" };
    },
    crack: (a) => ({ x: a.x, y: a.y, within: true, pose: "stand" }),
    leaf: (a) => ({ x: a.x, y: a.y, z: 3, within: true, pose: "stand", flies: true, height: 0, speed: 26 }),
    air: (a) => ({ x: a.x, y: a.y, z: 8 + a.phase * 0.5, pose: "fly", flies: true, height: 0, speed: 20 }),
    // Bats: by day head down on what stands about in the hall; at the evening bell out into the world, until the morning.
    hang(a) {
      const night = time.hour > time.sun.down - 0.2 || time.hour < time.sun.up - 0.4;
      const way = (a.group.id * 2.1) % 6.28;
      if (night) return { x: a.group.home.x + Math.cos(way) * 330, y: a.group.home.y - 150 - a.i * 6, z: 120, within: true, leaves: true, pose: "fly", flies: true, height: 0, speed: 110 };
      return roost(a, () => nearest(props("giantshroom", "bigcrystal", "stalagmite", "bigtree"), a.group.home, 300).slice(0, 10).map((p) => perchOn(world, p, false, random, 13)).filter(Boolean).map((s) => ({ ...s, pose: "hang", height: 0 })))
        ?? { x: a.x, y: a.y, z: a.z, within: true, pose: "fly", flies: true, height: 0 };
    },
  };
  // In a row on the ridge, on as many roofs as it takes for all of them.
  function rowsFor(group, spots = []) {
    for (const b of nearest(world.buildings ?? [], group.home, 760).slice(0, 6)) if (spots.length < group.members.length) spots.push(...ridgeOf(b));
    return spots;
  }
  // Places side by side along the top of a roof.
  function ridgeOf(b) {
    const d = buildingDrawable(b, world, 0);
    const g = gridSurface(d.w, d.h);
    d.paint(g);
    const row = [];
    const y = d.sortY + 1;
    for (let x = Math.round(b.x + b.w * 0.16); x < b.x + b.w * 0.84; x += 11) {
      const column = Math.round(x - d.x);
      let top = 0;
      while (top < g.h && !(g.data[top * g.w + column] >>> 24 > 200)) top += 1;
      const z = Math.round(y - d.y - top);
      if (top < g.h && z > 6 && ground.inside(x, y - z)) row.push({ x, y, z });
    }
    return row;
  }

  // Pairs of eyes beside the trees where the wood begins. Whoever they belong to is gone when you get there.
  function watchersOf() {
    const { beside, homes, colors } = WATCHERS[place] ?? {};
    if (!beside) return [];
    const boxes = homes.flatMap((name) => habitats.get(name) ?? []);
    const found = [];
    const list = props(...beside).filter((p) => boxes.some((box) => inBox(box, p.x + p.w / 2, p.y + p.h, -20)));
    for (let k = 0; k < 160 && found.length < 26 && list.length; k += 1) {
      const p = list[Math.floor(random() * list.length)];
      const side = random() < 0.5 ? -1 : 1;
      const [x, y] = [Math.round(p.x + p.w / 2 + side * (5 + random() * Math.min(9, p.w / 3))), Math.round(p.y + p.h)];
      // at the edge: somebody could stand in front of it
      if (!ground.inside(x, y) || !ground.stands("wild", x, y + 14, 3) || found.some((o) => Math.hypot(o.x - x, o.y - y) < 110)) continue;
      found.push({ x, y, z: 5 + Math.floor(random() * 6), gap: 3 + Math.floor(random() * 2), phase: random() * 60, color: colors[Math.floor(random() * colors.length)], shut: 0 });
    }
    return found;
  }

  // ---------------------------------------------------------------- a moment

  function step(dt, now = {}) {
    const events = [];
    if (!(dt > 0)) return events;
    dt = Math.min(0.1, dt);
    notice(now, dt);
    if (still) {
      byTheClock(events);
      return events;
    }
    time.t += dt;
    time.tick += 1;
    byTheClock(events);
    const { player } = know;
    for (const g of groups) {
      if (g.nightly && !g.out) continue;
      const d = player ? Math.hypot(g.at.x - player.x, g.at.y - player.y) : 0;
      g.owed += dt;
      // far away: every tenth moment, in one go
      if (d > FAR + Math.min(200, Math.max(g.box.w, g.box.h) / 2) && (time.tick + g.id) % 10) continue;
      const mine = Math.min(0.6, g.owed);
      g.owed = 0;
      if ((time.tick + g.id) % 6 === 0 || !g.wheels) surroundings(g, d);
      // used to somebody who stands there quietly; that's gone again at the first run
      const quiet = d < 190 && !player?.riding;
      g.trust = Math.max(0, Math.min(1, g.trust + mine * (!quiet ? -0.05 : know.speed < 6 ? 0.2 : know.speed < 92 ? -0.02 : -1.5)));
      for (const a of g.members) if (a.held && time.t > a.held) {
        a.held = 0;
        release(a);
      }
      if (time.sun) sleepers(g, mine, events);
      MINDS[g.kind.mind].step(g, mine, events);
    }
    voice(events);
    return events;
  }

  // Who drives, walks and sails near a group: looked up now and then only.
  function surroundings(g, far) {
    const close = (o, d) => Math.abs(o.x - g.at.x) < d && Math.abs(o.y - g.at.y) < d;
    const moves = (v) => Math.abs(v.speed ?? 99) > 8;
    g.wheels = know.vehicles.filter((v) => close(v, 210) && moves(v));
    g.passing = far < 700 ? know.people.filter((p) => close(p, 200)) : [];
    if (g.kind.id === "gull" || g.kind.mind === "pod") g.boat = know.vehicles.find((v) => BOATS.test(v.kind ?? "") && close(v, 330) && moves(v)) ?? null;
  }

  // One voice at a time, now and then, from somewhere near.
  function voice(events) {
    if (time.t < time.nextCall || !know.player) return;
    time.nextCall = time.t + 8 + random() * 17;
    const near = all.filter((a) => !a.group.kind.silent && !a.hidden && !a.bed && a.alpha === 1 && a.pose !== "sleep" && Math.hypot(a.x - know.player.x, a.y - know.player.y) < 280);
    if (!near.length) return;
    const a = near[Math.floor(random() * near.length)];
    const { calls } = a.group.kind;
    if (calls && a.state === "stay" && !a.held) Object.assign(a, { pose: calls, view: "side", until: time.t + 1.4 });
    say(events, "call", a);
  }

  // ---------------------------------------------------------------- petting

  // The nearest one that lets itself be petted, within reach of (x, y).
  function near(x, y, reach = 20) {
    let best = null;
    let least = reach;
    for (const a of all) {
      const { kind } = a.group;
      if (!kind.friendly || a.hidden || a.alpha < 1 || a.flight || ["run", "home", "wet", "gone"].includes(a.state) || a.z > (kind.mind === "flutter" ? 40 : 6)) continue;
      const d = Math.hypot(a.x - x, a.y - y) - kind.size * 0.7;
      if (d < least) [best, least] = [a, d];
    }
    return best;
  }
  function pet(id) {
    const a = all.find((o) => o.id === id);
    if (!a || a.hidden || a.alpha < 1) return null;
    const { mind } = a.group.kind;
    if (a.bed?.now === "in") {
      // out of its sleep: a look, a grumble, and it turns over. Only a dog doesn't mind.
      const cross = mind !== "friend";
      Object.assign(a, { hop: time.t, pose: cross ? { paddle: "swim", flutter: "fly" }[mind] ?? "rest" : "wag", gaze: 0, ...(know.player ? { flip: know.player.x < a.x } : null) });
      Object.assign(a.bed, { petted: time.t + 2.8 });
      return { type: "pet", species: a.species, id, name: a.name, x: Math.round(a.x), y: Math.round(a.y - a.z), cross };
    }
    if (a.bed) Object.assign(a, { bed: null, fresh: time.t + 9 });
    const pose = { friend: "wag", cat: "sit", paddle: "swim", flutter: "fly" }[mind] ?? "stand";
    Object.assign(a, { held: time.t + (pose === "swim" || pose === "fly" ? 1.2 : 2.2), hop: time.t, pose, next: null, to: null });
    if (a.view === "back" || mind !== "herd") a.view = "side";
    if (know.player) a.flip = know.player.x < a.x;
    if (a.species === "gazer") a.gaze = 9;
    a.group.trust = 1;
    return { type: "pet", species: a.species, id, name: a.name, x: Math.round(a.x), y: Math.round(a.y - a.z) };
  }
  function release(a) {
    const { mind } = a.group.kind;
    if (mind === "friend") Object.assign(a, { state: "come", bored: 0, near: true });
    else if (mind === "flutter") a.state = "air";
    else if (mind !== "paddle") idle(a, 2 + random() * 4, "stand");
  }

  // ---------------------------------------------------------------- on the screen

  const FLAPS = { drifter: 2.6, gazer: 2.6, paperbird: 6, drone: 14, butterfly: 11, moth: 11, lampmoth: 11, moonmoth: 6, fixbot: 16, firefly: 12, wisp: 5 };
  const OWL = [0, 0, 0, 1, 1, 0, 3, 2, 2, 0, 0, 3];
  function frameOf(a, t) {
    const { kind } = a.group;
    const own = t + a.phase;
    if (a.species === "clocksnail") return Math.floor(own * 0.7) % 12;
    if (a.species === "dreamwhale") return Math.floor(own * 1.6) % 8;
    if (a.species === "jellyfish") return Math.floor(own * 1.7) % 4;
    switch (a.pose) {
      case "walk": return Math.floor(a.gone / (kind.size > 8 ? 4.5 : kind.size > 4 ? 3.4 : 2.6)) % 4;
      case "run": return Math.floor(a.gone / (kind.size > 6 ? 8 : 6)) % 4;
      case "fly": return Math.floor(own * (FLAPS[a.species] ?? 9)) % 4;
      case "glide": return Math.floor(own * 0.8) % 2;
      // a grazing head stays down and tears; a pecking one goes up and down
      case "eat": return kind.mind === "herd" && !kind.pecks ? (Math.floor(own * 1.6) % 5 ? 0 : 1) : Math.floor(own * 3) % 7 < 4 ? Math.floor(own * 3) % 2 : 1;
      case "wag": return Math.floor(own * 9) % 4;
      case "swim": return Math.floor(own * 3) % 4;
      case "leap": return a.tilt;
      case "alert": case "call": return Math.floor(own * 4) % 2;
      case "sit": return Math.floor(own * 1.2) % 5 ? 0 : 1;
      case "peek": return Math.floor(own * 0.9) % 3 ? 0 : 1;
      case "stand": return a.species === "owl" ? OWL[Math.floor(own * 0.9) % OWL.length] : ["frog", "glowworm", "peeper", "toad", "dustbunny"].includes(a.species) && Math.floor(own * 2) % 6 === 0 ? 1 : 0;
      default: return 0;
    }
  }

  const night = { dark: 0, glows: 0, pools: 0 }; // how dark it is, and how many already shine in this picture
  function drawables(inView = () => true, t = 0) {
    const out = [];
    const now = still ? 0 : t;
    Object.assign(night, { dark: time.sun ? world.time?.dark ?? 0 : 0, glows: 0, pools: 0 });
    for (const a of all) {
      if (!inView({ x: a.x - 90, y: a.y - 150, w: 180, h: 190 })) continue;
      const { hole } = a.group.kind;
      if (hole) drawHole(out, a, hole);
      if (a.hidden && (a.pose !== "peek" || !hole)) continue;
      if (a.species === "skyeel") drawEel(out, a, now);
      else drawOne(out, a, now);
    }
    if (night.dark > 0.5) for (const eyes of watchers) if (inView({ x: eyes.x - 8, y: eyes.y - 20, w: 16, h: 20 })) drawWatcher(out, eyes, now);
    return out;
  }

  // Two eyes in the dark, for a while; they close when you come near.
  function drawWatcher(out, o, t) {
    if (seen(o, 66)) o.shut = time.t + 6;
    const k = (t + o.phase) % 19;
    if (time.t < o.shut || (!still && (k > 9 || (k % 3.7 < 0.14)))) return;
    const id = `animal-eyes:${o.color}:${o.gap}`;
    const paint = (s) => [0, o.gap].forEach((x) => s.rect(1 + x, 1, 1, 2, o.color));
    out.push({ key: id, x: o.x - 3, y: o.y - o.z - 2, w: o.gap + 3, h: 4, sortY: o.y + 0.4, layer: 1, paint, glow: { key: id, paint } });
  }

  // How bright a firefly is: it comes on, stays a moment, and goes out.
  function blink(a, t) {
    if (still) return 2;
    const k = (t + a.phase * 1.9) % (2.6 + a.phase * 0.16);
    return k < 0.18 ? 1 : k < 0.95 ? 2 : k < 1.3 ? 1 : 0;
  }
  // Eyes shine when it looks your way and isn't too far off.
  const looksAtYou = (a) => (know.player ? Math.hypot(know.player.x - a.x, know.player.y - a.y) < 210 && (a.view === "front" || know.player.x < a.x === a.flip || Math.abs(know.player.x - a.x) < 12) : a.i % 2 === 0);
  // What shines of it, and the light it throws on the ground.
  function shine(a, how, d, bright) {
    const { light } = GLOWS[a.species] ?? {};
    const asleep = a.bed?.now === "in" && !a.bed.petted;
    if (night.glows < SHINES.glows) {
      const g = glowKept(a.species, how, !asleep && how.view !== "back" && looksAtYou(a), bright);
      if (g) {
        night.glows += 1;
        d.glow = { key: `animal:${g.id}:${a.flip ? 1 : 0}`, paint: (s) => blit(s, g.data, g.w, g.h, 0, 0, { flip: a.flip }) };
      }
    }
    if (light && !asleep && !(light.only && a.i) && night.pools < SHINES.pools) {
      night.pools += 1;
      d.light = [{ x: Math.round(a.x), y: Math.round(a.y) - 2, r: light.r, color: light.color, power: light.power * (d.alpha ?? 1) }];
    }
  }

  const shadow = (out, x, y, wide, high) => {
    const c = withAlpha(OUTLINE, high ? 0.16 : 0.26);
    out.push({ key: `animal-shadow:${wide}:${high ? 1 : 0}`, x: Math.round(x) - (wide >> 1), y: Math.round(y) - 1, w: wide, h: 2, sortY: y - 1, layer: 0.45, paint(s) {
      s.rect(0, 0, wide, 1, c);
      s.rect(1, 1, wide - 2, 1, c);
    } });
  };

  function drawOne(out, a, t) {
    const { kind } = a.group;
    const bright = kind.blinks ? blink(a, t) : 2;
    if (!bright && night.dark > 0) return;
    const air = a.pose === "fly" || a.pose === "glide" || a.pose === "leap";
    const view = (a.up && a.pose !== "glide") || (a.pose === "eat" && a.view === "back") ? "side" : a.view;
    const how = { look: a.look, pose: a.pose, frame: frameOf(a, t), view, gaze: a.gaze ?? 0, helmet: a.helmet };
    const g = kept(a.species, how);
    const since = (time.t - a.hop) / 0.44;
    const hop = since < 1 ? Math.sin(since * Math.PI) * 4 : 0;
    const light = kind.hops && (a.pose === "walk" || a.pose === "run") ? Math.abs(Math.sin(a.gone * 0.17)) * kind.hops : 0;
    const x = Math.round(a.x) - Math.floor(g.w / 2);
    const y = Math.round(a.y - a.z - hop - light) - (air ? Math.floor(g.h / 2) : g.h - 2);
    const layer = a.flight || (air && a.z > 30) ? 2 : a.pose === "swim" || a.pose === "doze" ? 0.5 : 1;
    const d = {
      key: `animal:${g.id}:${a.flip ? 1 : 0}`, x, y, w: g.w, h: g.h, sortY: a.y + (a.up && !air ? 0.5 : 0), layer,
      ...(a.alpha < 1 ? { alpha: a.alpha } : a.species === "olm" ? { alpha: 0.82 } : {}),
      paint: (s) => blit(s, g.data, g.w, g.h, 0, 0, { flip: a.flip }),
    };
    if (a.alpha > 0) {
      out.push(d);
      if (night.dark > 0) shine(a, how, d, bright);
      if (sparks(a, t)) drawSparks(out, a, t);
      if (a.bed) drawSleep(out, a, y, t);
    }
    // what's in the air leaves its shadow on the ground, smaller the higher it is
    if ((air || light || hop || a.flight?.then === "pounce") && a.pose !== "leap" && a.pose !== "hang" && !(kind.nightly && kind.size < 3) && ground.shadeAt(a.x, a.y)) shadow(out, a.x, a.y, Math.max(3, Math.round(Math.min(14, kind.size * 1.7) * (1 - Math.min(0.45, a.z / 200)))), a.z > 60);
    if (a.carries) out.push({ key: "animal-lunch", x: Math.round(a.x) + (a.flip ? -11 : 5), y: Math.round(a.y - a.z) + (a.flight ? 1 : -9), w: 7, h: 5, sortY: a.y + 0.6, layer, paint(s) {
      s.rect(0, 0, 7, 5, OUTLINE);
      ["#e8b86a", "#7fc25a", "#c9863f"].forEach((c, i) => s.rect(1, 1 + i, 5, 1, c));
    } });
    if (a.state === "gone") out.push({ key: null, x: x - 6, y: y - 10, w: g.w + 12, h: g.h + 14, sortY: a.y + 1, layer: 1, paint: (s) => sparkle(s, a) });
  }
  // The welding light of a repair drone: a white point, sparks that fall, and all of the wall behind it lit up.
  function drawSparks(out, a, t) {
    const f = Math.floor(t * 14 + a.phase * 5) % 6;
    const [x, y] = [Math.round(a.x) + (a.flip ? -16 : 4), Math.round(a.y - a.z) - 3];
    const paint = (s) => {
      s.rect(5, 5, 2, 2, "#ffffff");
      for (const [i, j] of [[4, 5], [7, 6], [5, 4], [6, 7]]) s.px(i, j, "#a8f0ff");
      for (let k = 0; k < 6; k += 1) {
        const fall = (f + k * 2) % 6;
        s.px(6 + Math.round(((k % 3) - 1) * fall * 0.8), 6 + fall + (k >> 1), fall > 3 ? "#ff9a4a" : "#fff1a8");
      }
    };
    const id = `animal-sparks:${f}`;
    const lit = night.dark > 0 && night.pools < SHINES.pools;
    if (lit) night.pools += 1;
    out.push({ key: id, x, y, w: 13, h: 16, sortY: a.y + 0.6, layer: 2, paint, ...(night.dark > 0 ? { glow: { key: id, paint } } : null), ...(lit ? { light: [{ x: x + 6, y: Math.round(a.y) - 4, r: f % 2 ? 40 : 34, color: "#a8e8ff", power: 0.8 }] } : null) });
  }
  // Somebody asleep nearby breathes: a small z now and then. Woken by a hand: a scribble of bad temper.
  function drawSleep(out, a, top, t) {
    const { bed } = a;
    if (bed.now !== "in" || bed.within) return;
    if (bed.petted) {
      if (a.group.kind.mind !== "friend") out.push({ key: "animal-cross", x: Math.round(a.x) + (a.flip ? -14 : 3), y: top - 5, w: 11, h: 8, sortY: a.y + 1, layer: 2, paint: paintCross, glow: { key: "animal-cross", paint: paintCross } });
      return;
    }
    if (still || a.i % 3 || !seen(a, 120)) return;
    const f = Math.floor((t + a.phase) * 1.6) % 7;
    if (f > 3) return;
    const paint = (s) => paintZ(s, f);
    out.push({ key: `animal-z:${f}`, x: Math.round(a.x) + (a.flip ? -13 : 5), y: top - 6, w: 10, h: 12, sortY: a.y + 1, layer: 2, paint, glow: { key: `animal-z:${f}`, paint } });
  }
  function sparkle(s, a) {
    const k = Math.max(0, a.fade) % 1;
    for (let i = 0; i < 12; i += 1) {
      const turn = i * GOLDEN + a.phase;
      s.rect(Math.round(a.x + Math.cos(turn) * (6 + (i % 4) * 3)), Math.round(a.y - 4 - ((k * 26 + i * 5) % 30)), i % 3 ? 1 : 2, 1, i % 2 ? "#ffffff" : "#8affea");
    }
  }

  // The home of one that has a hole: always there, whoever is in.
  function drawHole(out, a, hole) {
    const { x, y } = a.hole;
    if (hole === "burrow") return out.push({ key: "animal-burrow", x: Math.round(x) - 9, y: Math.round(y) - 7, w: 18, h: 9, sortY: y - 9, layer: 0.4, paint: paintBurrow });
    if (a.hidden && a.pose === "peek") return null; // it's in that picture
    const g = kept(a.species, { look: a.look, pose: "hidden", frame: 0, view: "side", gaze: 0 });
    return out.push({ key: `animal:${g.id}`, x: Math.round(x) - Math.floor(g.w / 2), y: Math.round(y) - g.h + 2, w: g.w, h: g.h, sortY: y - 9, layer: 0.4, paint: (s) => blit(s, g.data, g.w, g.h, 0, 0) });
  }
  function drawEel(out, a, t) {
    const joints = [];
    for (let i = 0; i < EEL.long; i += 1) joints.push(a.body[i * EEL.gap]);
    const xs = joints.map(([x]) => x);
    const ys = joints.map(([, y, z]) => y - z);
    const [x, y] = [Math.floor(Math.min(...xs)) - 12, Math.floor(Math.min(...ys)) - 12];
    out.push({ key: null, x, y, w: Math.ceil(Math.max(...xs)) + 12 - x, h: Math.ceil(Math.max(...ys)) + 12 - y, sortY: a.y, layer: 2, paint: (s) => paintEel(s, joints, a.look, t) });
    if (night.dark > 0) for (let i = 2; i < EEL.long; i += 4) {
      // its bands shine; the ribbon itself is a new picture every moment, a band is always the same
      const id = `animal-band:${a.look}:${i < 14 ? 1 : 0}`;
      const paint = (s) => paintBand(s, a.look, i < 14 ? 2 : 1);
      night.glows += 1;
      const lit = i === 6 && night.pools < SHINES.pools;
      if (lit) night.pools += 1;
      out.push({ key: id, x: Math.round(joints[i][0]) - 4, y: Math.round(joints[i][1] - joints[i][2]) - 4, w: 9, h: 9, sortY: a.y + 0.1, layer: 2, paint, glow: { key: id, paint }, ...(lit ? { light: [{ x: Math.round(joints[i][0]), y: Math.round(joints[i][1]), r: 44, color: a.look ? "#ffb0e0" : "#6ff0dc", power: 0.45 }] } : null) });
    }
    for (let i = 0; i < EEL.long; i += 3) if (ground.shadeAt(joints[i][0], joints[i][1])) shadow(out, joints[i][0], joints[i][1], 6, false);
  }

  populate();
  byTheClock([]);
  return { all, groups, step, drawables, near, pet };
}

function paintBand(s, look, r) {
  const [color, light] = look % 2 ? ["#ffcf4d", "#fff0fa"] : ["#ff7ac0", "#e6fffb"];
  for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) {
    const d = Math.hypot(i, j);
    if (d <= r + 0.4) s.px(4 + i, 4 + j, j < 0 ? light : color);
    else if (d <= r + 2) s.px(4 + i, 4 + j, withAlpha(color, 0.3));
  }
}
// A z that rises and gets smaller.
function paintZ(s, f) {
  const [x, y] = [[1, 7], [2, 5], [4, 3], [6, 1]][f];
  const color = "#aebdec";
  const wide = f < 2 ? 4 : 3;
  s.rect(x, y, wide, 1, color);
  for (let k = 1; k < wide - 1; k += 1) s.px(x + wide - 1 - k, y + k, color);
  s.rect(x, y + wide - 1, wide, 1, color);
}
function paintCross(s) {
  ["..ww...w...", ".w..ww.ww..", "w..w..w..w.", "w.w.ww.w.w.", ".w.w..w..w.", "..w.ww.ww.."].forEach((row, y) => [...row].forEach((c, x) => c === "w" && s.px(x, y + 1, y < 3 ? "#ffd0a0" : "#ff9a7a")));
}

// The way down to a marmot: a dark mouth under a heap of what it dug out.
function paintBurrow(s) {
  const rows = [[6, 5], [4, 9], [3, 12], [2, 14], [1, 16], [1, 16], [2, 13], [4, 8]];
  rows.forEach(([x, w], y) => s.rect(x, y, w, 1, y < 2 ? "#b59a7a" : "#8a6d50"));
  s.rect(5, 1, 4, 1, "#d0b896");
  s.rect(13, 4, 2, 1, "#b59a7a");
  s.rect(3, 6, 2, 1, "#b59a7a");
  [[7, 4], [6, 6], [5, 8], [5, 8]].forEach(([x, w], y) => s.rect(x, y + 2, w, 1, OUTLINE));
  s.rect(7, 5, 4, 1, "#3a2a24");
}

// What shines of a picture, painted once and kept; null when nothing does.
const glows = new Map();
function glowKept(species, how, seen, bright) {
  const id = `${species}:${how.look}:${how.pose}:${how.frame}:${how.view}:${how.gaze}:${how.helmet ? 1 : 0}:${seen ? 1 : 0}${bright}`;
  let g = glows.get(id);
  if (g === undefined) {
    if (glows.size > 900) glows.clear();
    g = animalGlow(species, how, { seen, bright });
    if (g) g.id = id;
    glows.set(id, g);
  }
  return g;
}
// Every picture is painted once and kept.
const pictures = new Map();
function kept(species, how) {
  const id = `${species}:${how.look}:${how.pose}:${how.frame}:${how.view}:${how.gaze}:${how.helmet ? 1 : 0}`;
  let g = pictures.get(id);
  if (!g) {
    if (pictures.size > 1200) pictures.clear();
    g = Object.assign(animalPicture(species, how), { id });
    pictures.set(id, g);
  }
  return g;
}
