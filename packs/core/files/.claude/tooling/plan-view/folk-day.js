// Loxper world: what everybody does at which hour. A plan is a list of [hour, what] from midnight to midnight; townsfolk.js
// walks people through it, this only says when. Pure: no DOM, no clock of its own, the same person has the same plan.
//
// what: "in" (at home, asleep or at the table) · "yard" (about the house) · "work" (where their work is) · "town" (here and
// there) · "play" (children) · "hub" (the market, the square, the fire: where a town is busy) · "pub" (in front of it) ·
// "party" (where people dance) · "office" (inside, behind another door than their own) · "beat" (the rounds of the night
// watch) · "boats" (at the jetties, before it's light) · "stars" (out where it's dark, looking up) · "asleep" (walking in their sleep) · "shade" (their shadow is out,
// they aren't).

import { createRandom, hashString } from "./world-art.js";

// When a place gets up, starts, eats, goes on, stops, goes home and goes to bed. loose: how far somebody's day may be off
// the others', in hours: in the caves everybody hears the same bell.
export const DAYS = {
  meadow: { wake: 6.5, work: 7.9, noon: 12.2, after: 13.2, end: 17.3, home: 20, loose: 0.55 },
  sand: { wake: 5.6, work: 6.8, noon: 12.7, after: 16.1, end: 18.7, home: 22.8, loose: 0.4 },
  snow: { wake: 7.2, work: 8.1, noon: 12.1, after: 12.9, end: 16.2, home: 17.4, loose: 0.4 },
  neon: { wake: 7, work: 8.1, noon: 12.5, after: 13.3, end: 17, home: 24, loose: 0.6 },
  rust: { wake: 6.4, work: 7.6, noon: 12.2, after: 13, end: 17.2, home: 19.8, loose: 0.45 },
  harbor: { wake: 5.8, work: 7.2, noon: 12.2, after: 13.2, end: 17.4, home: 20.2, loose: 0.5 },
  orbit: { wake: 6.6, work: 7.5, noon: 12.2, after: 13.1, end: 17.8, home: 19.8, loose: 0.4 },
  cave: { wake: 6.4, work: 7, noon: 12.2, after: 13, end: 18.4, home: 20.4, loose: 0.15 },
  rift: { wake: 6.4, work: 7.4, noon: 12.4, after: 13.2, end: 16.6, home: 18.4, loose: 0.6 },
};
export const SHIFTS = [6, 14, 22]; // when the foundry's workers change over

// Who is only seen at night, on top of the people of the day: [the job, how many of them in a town of 160, from, to, what].
// "to" may be the next morning.
export const NIGHT = {
  meadow: [["night watch", 4, 21, 5.6, "beat"], ["stargazer", 5, 21.6, 3.8, "stars"], ["frog counter", 3, 21.2, 2.6, "stars"], ["night owl", 5, 19.4, 1.3, "pub"], ["night owl", 3, 20.4, 3.4, "town"], ["night baker", 3, 4, 10, "hub"], ["sleepwalker", 1, 1.2, 4.2, "asleep"]],
  sand: [["night watch", 3, 21.8, 5.2, "beat"], ["stargazer", 7, 21.4, 4, "stars"], ["fire keeper", 5, 20.2, 4.8, "stars"], ["night owl", 5, 19, 1.6, "hub"], ["night baker", 2, 4, 9.5, "hub"]],
  snow: [["night watch", 3, 18, 6.6, "beat"], ["torch skier", 6, 17.2, 19.8, "ski"], ["stargazer", 8, 18.6, 3.2, "stars"], ["night owl", 5, 17.6, 23.6, "pub"], ["stove keeper", 5, 22.4, 6.8, "town"], ["night baker", 2, 4.4, 10.5, "hub"], ["sleepwalker", 1, 1, 4, "asleep"]],
  neon: [],
  rust: [["night watch", 4, 20.6, 5.6, "beat"], ["night owl", 5, 19, 1, "pub"], ["night baker", 2, 4, 9, "hub"]],
  harbor: [["night watch", 4, 21, 5.4, "beat"], ["shore sailor", 9, 18.6, 2.2, "pub"], ["night angler", 6, 20.8, 4.2, "bank"], ["night baker", 2, 4, 9.6, "hub"], ["sleepwalker", 1, 1.4, 4, "asleep"]],
  orbit: [["night watch", 3, 19.6, 6.2, "beat"], ["stargazer", 9, 19.4, 3.8, "stars"], ["night gardener", 6, 20.4, 5.4, "town"], ["sleepwalker", 1, 1, 4, "asleep"]],
  cave: [["night miner", 9, 20.8, 5.6, "dig"], ["night watch", 3, 20.6, 6, "beat"], ["night owl", 4, 19.6, 0.6, "pub"], ["night baker", 2, 4, 9.4, "hub"], ["sleepwalker", 1, 1.4, 4.2, "asleep"]],
  rift: [["night watch", 2, 19.6, 5.4, "beat"], ["dream collector", 4, 21, 4.6, "town"], ["sleepwalker", 2, 23, 5, "asleep"]],
};
export const NIGHT_JOBS = [...new Set(Object.values(NIGHT).flat().map(([job]) => job))];

const WORKS_BY_SHIFT = /stoker|crane driver|welder|mechanic|train driver/;
const AT_SEA = /^fisher$|fishmonger|net mender/;

/** Does this one work in shifts? Only in the foundry, and there nearly half of the grown-ups. */
export const onShift = ({ id, age, job, night }, biome) => biome === "rust" && age === "grown" && !night && (WORKS_BY_SHIFT.test(job) || hashString(`${id}:shift`) % 100 < 42);

const wrap = (hour) => ((hour % 24) + 24) % 24;
// [[hour, what], …] in any order and over midnight → from 0 to 24, starting with what is still going on at midnight.
function inOrder(steps) {
  const list = steps.map(([hour, what]) => [wrap(hour), what]).sort((a, b) => a[0] - b[0]);
  const out = [[0, list.at(-1)[1]]];
  for (const [hour, what] of list) {
    if (hour === 0) out[0][1] = what;
    else if (what !== out.at(-1)[1]) out.push([hour, what]);
  }
  return out;
}

/**
 * The day of one person: [[0, what], [hour, what], …]. person: { id, seed, age, job, spot: whether they belong to a named
 * place, night: [job, many, from, to, what] | null }; day: which one it is, for no two are quite alike.
 */
export function planOf(person, biome, day = 1) {
  const D = DAYS[biome] ?? DAYS.meadow;
  const own = createRandom(hashString(`${person.id}:${person.seed}:plan`)); // what they're like
  const today = createRandom(hashString(`${person.id}:${person.seed}:${day}`)); // and how it goes today
  const off = (own() - 0.5) * 2 * D.loose + (today() - 0.5) * 0.3 * Math.min(1, D.loose * 2);
  const kind = own();
  const luck = today();
  const at = (hour, wide = 1) => hour + off * wide;

  if (person.night) {
    const [, , from, to, what] = person.night;
    return inOrder([[from + off * 0.6, what], [to + off * 0.6, "in"]]);
  }
  if (biome === "neon") return cityPlan(person, D, { kind, luck, off, at });
  const { age, job } = person;
  if (onShift(person, biome)) return shiftPlan(own(), off, luck);
  if (biome === "harbor" && AT_SEA.test(job)) return inOrder([[3.9 + off * 0.5, "boats"], [6.6 + off, "work"], [10.4 + off, "hub"], [12.4 + off, "in"], [15.6 + off, "town"], [18 + off, luck < 0.5 ? "pub" : "yard"], [20.4 + off * 0.6, "in"]]);

  const steps = [];
  const siesta = biome === "sand";
  if (age === "child") {
    steps.push([at(D.wake + 0.7), luck < 0.5 ? "yard" : "in"], [at(D.work + 0.3), "play"], [at(D.noon), "in"], [at(D.after + 0.3), "play"], [at(D.end), "yard"], [at(siesta ? 21 : Math.min(D.home - 0.6, D.end + 1.7)), "in"]);
    if (siesta) steps.push([at(19.2), "hub"]);
  } else if (age === "old") {
    steps.push([at(D.wake - 0.5), luck < 0.6 ? "yard" : "town"], [at(D.work + 0.6), person.spot ? "work" : "town"], [at(D.noon - 0.5), "in"], [at(D.after + 0.8), "hub"], [at(siesta ? 21.4 : D.end + 0.2), "in"]);
  } else {
    if (kind < 0.55) steps.push([at(D.wake), "yard"]);
    steps.push([at(D.work, 0.8), person.spot || kind > 0.5 ? "work" : "town"]);
    // most go home at noon where it's hot, elsewhere some have it with them
    if (siesta ? kind < 0.86 : luck < 0.5) steps.push([at(D.noon), "in"], [at(D.after), "work"]);
    else if (siesta || luck < 0.8) steps.push([at(D.noon), "hub"], [at(D.after), "work"]);
    steps.push([at(D.end, 0.8), luck < 0.45 ? "hub" : kind < 0.5 ? "town" : "yard"]);
    // a few don't want it to end yet
    const late = own() < 0.14 && biome !== "cave" && biome !== "rift";
    if (late) steps.push([at(D.home - 0.7), siesta ? "hub" : "pub"]);
    steps.push([at(late ? D.home + 2.2 : D.home + (luck - 0.5) * (biome === "cave" ? 0.2 : biome === "rift" ? 0.8 : 1.6)), "in"]);
  }
  // on the other side the day is over, and their shadows have been looking forward to it
  if (biome === "rift" && kind < 0.17) steps.push([19.3 + off, "shade"], [5.2 + off * 0.5, "in"]);
  return inOrder(steps);
}

// The night city: into the offices at eight, out at five, and then it begins.
function cityPlan({ age, spot }, D, { kind, luck, off, at }) {
  if (age === "child") return inOrder([[7.1 + off * 0.4, "town"], [7.9 + off * 0.3, "office"], [13.6 + off, "play"], [17.5 + off, "hub"], [20.8 + off, "in"]]);
  if (age === "old") return inOrder([[8.6 + off, "town"], [12.4 + off, "in"], [15.4 + off, "hub"], [22.4 + off, "in"]]);
  if (kind < 0.38) return inOrder([[6.9 + off * 0.5, luck < 0.8 ? "hub" : "in"], [7.9 + off * 0.4, "office"], [12.4 + off * 0.5, luck < 0.6 ? "hub" : "office"], [13.2 + off * 0.5, "office"], [17 + off * 0.5, "town"], [18.6 + off, luck < 0.4 ? "in" : "hub"], [20 + off * 0.6, luck < 0.6 ? "party" : "hub"], [1.6 + off * 1.4 + luck, "in"]]);
  if (kind < 0.68) return inOrder([[12 + off * 2, "town"], [15.5 + off, spot ? "work" : "town"], [19.6 + off * 0.6, "party"], [3.4 + off * 1.8 + luck, "in"]]);
  if (kind < 0.88) return inOrder([[6.4 + off, "work"], [12.6 + off, "in"], [15.8 + off, "work"], [19.8 + off, "hub"], [1.1 + off * 1.4, "in"]]);
  return inOrder([[16.8 + off, "hub"], [20 + off * 0.6, "work"], [6 + off, "in"]]); // whoever keeps it running
}

// Six to two, two to ten, ten to six. They all leave in the same half hour, so the streets are full of them.
function shiftPlan(which, off, luck) {
  const step = off * 0.35;
  if (which < 0.4) return inOrder([[SHIFTS[0] - 0.42 + step, "work"], [SHIFTS[1] + 0.08 + step, luck < 0.6 ? "hub" : "town"], [17 + off, "yard"], [19.4 + off, "in"]]);
  if (which < 0.72) return inOrder([[8.8 + off, "town"], [12 + off, "in"], [SHIFTS[1] - 0.42 + step, "work"], [SHIFTS[2] + 0.08 + step, luck < 0.5 ? "pub" : "in"], [23.4 + off * 0.5, "in"]]);
  return inOrder([[SHIFTS[2] - 0.42 + step, "work"], [SHIFTS[0] + 0.08 + step, luck < 0.5 ? "hub" : "in"], [7 + off, "in"], [15 + off, "town"], [18 + off, "hub"], [19.6 + off, "in"]]);
}

/** What the plan says at this hour: { what, until: the hour it ends (24 for midnight, when the next day's plan begins) }. */
export function planAt(plan, hour) {
  let i = plan.length - 1;
  while (i > 0 && plan[i][0] > hour) i -= 1;
  return { what: plan[i][1], until: plan[i + 1]?.[0] ?? 24 };
}
export const INDOORS = new Set(["in", "office"]);

/** Is it between these two hours? Over midnight too. */
export const between = (hour, [from, to]) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);
/** What somebody who opens the door was doing in there: "office" | "siesta" | "shift" (asleep by day) | "night" | "home". */
export function behindDoor(person, biome, hour) {
  const { wake, home } = DAYS[biome] ?? DAYS.meadow;
  if (person.what === "office") return "office";
  if (biome === "sand" && between(hour, [12.6, 16.2])) return "siesta";
  if (biome === "neon") return between(hour, [0.5, 10]) ? "night" : "home";
  if (person.plan?.some(([from, what]) => what === "work" && from > 21) && between(hour, [6.4, 14.5])) return "shift";
  return between(hour, [Math.max(21, Math.min(23, home + 0.4)), wake]) ? "night" : "home";
}

/**
 * Houses everybody knows, so that whoever paints them and whoever stands in front of them mean the same: the pubs (the
 * doors that are open late: one by the market, one by each square) and the bakery (the light that's on at four).
 * → { pub, pubs, bakery }, buildings or null.
 */
const known = new WeakMap();
export function landmarks(world) {
  if (known.has(world)) return known.get(world);
  const busy = (world.spots ?? []).filter((s) => ["market", "square", "port", "hamlet"].includes(s.kind)).map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 }));
  if (!busy.length) busy.push(world.spawn ?? { x: world.w / 2, y: world.h / 2 });
  const shops = (world.buildings ?? []).filter((b) => b.kind === "shop");
  const nearest = (to, but) => shops.filter((b) => !but.includes(b)).map((b) => [Math.hypot(b.x + b.w / 2 - to.x, b.y + b.h - to.y), b]).sort((a, b) => a[0] - b[0])[0];
  const pubs = [];
  for (const to of busy.slice(0, 5)) {
    const [far, shop] = nearest(to, pubs) ?? [];
    if (shop && (!pubs.length || (far < 420 && pubs.every((b) => Math.hypot(b.x - shop.x, b.y - shop.y) > 300)))) pubs.push(shop);
  }
  const found = { pub: pubs[0] ?? null, pubs, bakery: nearest(busy[0], pubs)?.[1] ?? null };
  known.set(world, found);
  return found;
}
