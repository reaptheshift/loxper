// Loxper world: where everybody lives, and where they go at which hour. The doors come from the houses (city-houses.js),
// the hours from folk-day.js; townsfolk.js does the walking. Pure: no DOM.

import { doorOf } from "./city-houses.js";
import { landmarks } from "./folk-day.js";
import { createRandom, hashString } from "./world-art.js";

const ROOMS = { house: 3, hut: 2, farm: 5, shop: 2, hall: 0, block: 12, tower: 16, mega: 24 }; // how many live behind one door
const OFFICES = new Set(["hall", "block", "tower", "mega", "shop"]);
const FACTORIES = new Set(["hall", "block", "shop"]);

/**
 * The doors people can get to: [{ id, x, y (where one stands before it), kind, rooms, who: how many live there }].
 * there: the tiles that can be walked to.
 */
export function doorsOf(world, router, there) {
  const doors = [];
  for (const b of world.buildings) {
    const door = doorOf(b, world.biome);
    const [x, y] = [b.x + door.x, b.y + door.y];
    let at = null;
    // straight before it if possible: some have a step, some a plant beside them
    for (const dx of [0, 4, -4, 8, -8, 12, -12]) {
      for (let dy = 3; dy <= 15 && !at; dy += 2) if (router.free(x + dx, y + dy - 1) && there[router.tileOf({ x: x + dx, y: y + dy })]) at = { x: x + dx, y: y + dy };
      if (at) break;
    }
    if (at) doors.push({ id: b.id, ...at, kind: b.kind, rooms: ROOMS[b.kind] ?? 3, who: 0 });
  }
  return doors;
}

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Somebody who is usually around `at` gets a home near it: → a door, with one more behind it. */
export function homeNear(town, at) {
  let [best, least] = [null, Infinity];
  for (const door of town.doors) {
    const room = door.rooms - door.who;
    const score = far(door, at) * (0.7 + town.random() * 0.6) + (room > 0 ? 0 : 4000);
    if (score < least) [best, least] = [door, score];
  }
  if (best) best.who += 1;
  return best;
}
/** Another door than their own, some streets away: where they work, or go to school. */
export function officeFor(town, home) {
  const fits = town.doors.filter((d) => d !== home && OFFICES.has(d.kind) && far(d, home) > 260 && far(d, home) < 1000);
  return fits.length ? fits[Math.floor(town.random() * fits.length)] : town.doors.filter((d) => d !== home).sort((a, b) => far(a, home) - far(b, home))[0] ?? home;
}

// ---------------------------------------------------------------- the foundry's shifts

const WORKS = { furnace: 0.5, gantry: 0.8, digger: 1, mine: 1, quarry: 1.3 }; // the dearer, the fewer work there
/** The three works the shifts go to, the ones nearest to town: [{ spot, x, y, door: the gate nearest to it, or null }]. */
export function worksOf(town, start) {
  const works = town.spots.filter((s) => WORKS[s.kind]).map((spot) => ({ spot, ...middleOf(spot) })).sort((a, b) => far(a, start) * WORKS[a.spot.kind] - far(b, start) * WORKS[b.spot.kind]).slice(0, 3);
  return works.map((w) => ({ ...w, door: town.doors.filter((d) => FACTORIES.has(d.kind) && far(d, w) < 620).sort((a, b) => far(a, w) - far(b, w))[0] ?? null }));
}

// ---------------------------------------------------------------- where to at this hour

// Where a town meets when the work is done, and how much each draws.
const HUBS = { market: 3, square: 2.6, holo: 2, arcade: 1.6, fair: 2, ferris: 1.4, stadium: 1.2, camp: 1.6, oasis: 1, park: 1.2, hamlet: 1 };
const PARTIES = { holo: 3, square: 2.4, fair: 2, arcade: 2, ferris: 1.4, stadium: 1.6, market: 2 };
// Where it's dark enough to see something.
const DARK = new Set(["stones", "farm", "observatory", "pyramids", "camp", "dish", "lake", "oasis", "orchard", "ruins", "idol", "landing", "crash", "woods", "castle", "bones", "pass", "cabin", "solar", "wreck", "park"]);
const DIGS = new Set(["mine", "quarry", "crystals", "bigcrystal"]);
const middleOf = (spot) => ({ x: spot.x + spot.w / 2, y: spot.y + spot.h / 2 });

/** What only the day needs: called once, before the first hour. */
export function meetingPoints(town, world) {
  const pick = (table) => town.spots.filter((s) => table[s.kind]).map((s) => ({ ...middleOf(s), reach: Math.max(110, Math.min(230, Math.max(s.w, s.h) * 0.6)), pull: table[s.kind] }));
  const start = world.spawn ?? { x: world.w / 2, y: world.h / 2 };
  const hubs = [{ ...start, reach: 230, pull: 2.2 }, ...pick(HUBS)];
  const parties = pick(PARTIES);
  const { pubs, bakery } = landmarks(world);
  const ports = pick({ port: 2, dock: 1 });
  const doorBy = (b) => (b ? town.doors.find((d) => d.id === b.id) ?? null : null);
  return { hubs, ports, works: town.biome === "rust" ? worksOf(town, start) : [], parties: parties.length ? parties : hubs, pubs: pubs.map(doorBy).filter(Boolean).map((d) => ({ x: d.x, y: d.y, reach: 95, pull: 1 })), bakery: doorBy(bakery) };
}

// The one somebody goes to: near them, or worth the way; today this one, tomorrow perhaps another.
const ERRAND = { child: 600, grown: 1200, old: 700 }; // px: nobody's grandmother crosses the world for a market
function chosen(points, p, home, day, most = ERRAND[p.age] ?? ERRAND.grown) {
  const luck = createRandom(hashString(`${p.id}:${day}:where`));
  let [best, least] = [null, Infinity];
  for (const point of points) {
    const d = far(point, home);
    const score = ((d + 160) / point.pull) * (0.6 + luck() * 0.9);
    if (d < most && score < least) [best, least] = [point, score];
  }
  return best;
}

// Which places fit, by what somebody does now.
const FITS = {
  work: (p) => (at) => at.spot === (p.works ?? p.spot),
  yard: () => (at) => ["yard", "door", "line", "bed", "play", "bench"].includes(at.kind),
  play: () => (at) => at.act === "play" || at.kind === "yard" || ["park", "square", "hamlet", "fair", "arcade"].includes(at.spot?.kind),
  town: () => (at) => !at.spot || ["market", "square", "park", "station", "tramstop"].includes(at.spot.kind),
  beat: () => (at) => ["open", "door", "stop", "thing", "stall"].includes(at.kind),
  asleep: () => (at) => ["open", "yard", "door", "bank"].includes(at.kind),
  stars: ({ job }) => (at) => (job === "frog counter" ? at.kind === "bank" || at.spot?.kind === "lake" : job === "fire keeper" ? ["camp", "oasis"].includes(at.spot?.kind) : at.spot ? DARK.has(at.spot.kind) : ["bank", "field"].includes(at.kind)) && !["bed", "grave", "pad", "job"].includes(at.kind),
  bank: () => (at) => at.kind === "bank",
  dig: () => (at) => DIGS.has(at.spot?.kind),
  ski: () => (at) => at.spot?.kind === "ski",
};
FITS.shade = FITS.town;
const RANGE = { yard: 130, play: 420, town: 430, beat: 900, asleep: 260, stars: 1100, bank: 900, dig: 1200, ski: 1200, shade: 480 };
/** Is that where people dance? */
export const dancesAt = (town, at) => at.act === "dance" || town.meet.parties.some((point) => Math.abs(at.x - point.x) < point.reach && Math.abs(at.y - point.y) < point.reach);
const MEET = { hub: "hubs", party: "parties", pub: "pubs", boats: "ports" };

/** Can this one do that there? (children don't dig, nobody else plays on the swings) */
export const suits = (p, at) => (p.age === "child" ? !["fish", "hoe", "sweep", "build", "mourn", "hang", "warm"].includes(at.act) : at.act !== "play" || at.kind === "yard") && (at.act !== "build" || p.job === "monument builder");

/** The best of a list by chance: how many of them, the heavier ones first more often. */
export const drawn = (random, list, many, weight) => list.map((item) => [random() ** (1 / Math.max(0.001, weight(item))), item]).sort((a, b) => b[0] - a[0]).slice(0, many).map(([, item]) => item);

/** A few places to go to while somebody does this. anywhere: also at the other end of the world (for whoever has no home yet). */
export function placesFor(town, p, what, anywhere = false) {
  const home = p.lives ?? p.anchor;
  const from = what === "town" || what === "beat" ? p.anchor : home;
  let list = [];
  if (MEET[what]) {
    const point = chosen(town.meet[MEET[what]], p, home, town.day?.day, anywhere ? Infinity : undefined) ?? chosen(town.meet.hubs, p, home, town.day?.day, anywhere ? Infinity : undefined);
    if (point) list = town.places.filter((at) => Math.abs(at.x - point.x) < point.reach && Math.abs(at.y - point.y) < point.reach && !["grave", "pad", "job"].includes(at.kind) && suits(p, at));
  } else {
    const fits = FITS[what](p);
    const range = anywhere || what === "work" ? Infinity : RANGE[what];
    list = town.places.filter((at) => Math.abs(at.x - from.x) < range && Math.abs(at.y - from.y) < range && fits(at) && suits(p, at));
  }
  // nothing of the kind around here: then just around the corner
  if (list.length < 2) list = [...list, ...town.places.filter((at) => Math.abs(at.x - home.x) < 420 && Math.abs(at.y - home.y) < 420 && (!at.spot || at.spot === p.spot) && !["grave", "pad"].includes(at.kind) && suits(p, at))];
  return drawn(town.random, list, 11, (at) => at.weight);
}
