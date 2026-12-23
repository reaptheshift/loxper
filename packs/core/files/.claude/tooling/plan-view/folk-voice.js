// Loxper world: who the townspeople are and what they say, to each other and to the owner. The words themselves are in
// folk-lines.js, the names in folk-names.js; here they are chosen, and filled in with what is really true: the build, what
// was finished, who works on what, and which way the boat leaves in this very world. A small model on this computer can
// take over the talking when the owner wants that (game-folk.mjs); these lines are always there. Pure: no DOM.

import { ARE_YOU_PEOPLE, ASLEEP, AT_THE_DOOR, CALLED, CALLS, CALLS_BY_HOUR, CHILDREN, CHILD_CALLS, CHILD_LIFE, CHILD_NATURE, CHILD_OPINION, ELDERS, GOOD_NIGHT, HELLO_BY_HOUR, JOBS, KIDS, LIFE, LOCAL, LOCAL_BY_HOUR, LOCAL_CALLS, NATURES, NIGHT_HERE, ONLY_AT, OPINIONS, RIFT_NATURE, ROLES, RUMOURS, RUMOUR_HERE, SHADOWS, SMALL_AND_BIG, SPOT_SAY, SPOT_SAY_ELSE, TALK, TALK_BY_HOUR, TOWN_NAMES, WAY, WHEN, WHERE } from "./folk-lines.js";
import { between } from "./folk-day.js";
import { namesInTurn } from "./folk-names.js";
import { DYED } from "./folk-wear.js";
import { createRandom, hashString } from "./world-art.js";
import { nextChange } from "./world-day.js";
import { routeOf } from "./world-map.js";

const { atHome, building, guestDone, guestGrows, heardOf } = WHEN;
export const NATURE_NAMES = Object.keys(NATURES);

// ---------------------------------------------------------------- who somebody is

const inTurn = new Map();
// A list in an order of this town's own, so the first twenty people already have twenty different jobs.
function shuffled(key, list) {
  if (!inTurn.has(key)) {
    const random = createRandom(hashString(key));
    if (inTurn.size > 60) inTurn.clear();
    inTurn.set(key, list.map((item) => [random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item));
  }
  return inTurn.get(key);
}
const localJobs = (biome) => JOBS[biome] ?? JOBS.meadow;

// The work of person i, by their age: [the job, what they say about it].
function workOf(biome, i, age, town, random) {
  if (age === "child") return shuffled(`children:${town}`, [...CHILDREN.any, ...(CHILDREN[biome] ?? []), ...(CHILDREN[biome] ?? [])])[Math.floor(random() * 997) % (CHILDREN.any.length + 2 * (CHILDREN[biome] ?? []).length)];
  if (age === "old" && random() < 0.6) return ELDERS[Math.floor(random() * ELDERS.length)];
  const jobs = shuffled(`jobs:${town}`, [...localJobs(biome), ...JOBS.any, ...localJobs(biome)]); // most people do what's done here
  return jobs[i % jobs.length];
}
const aboutOf = (biome, job) => ROLES[job] ?? [...localJobs(biome), ...JOBS.any, ...ELDERS, ...CHILDREN.any, ...Object.values(JOBS).flat(), ...Object.values(CHILDREN).flat()].find(([name]) => name === job)?.[1] ?? "I do what has to be done.";

/**
 * Person number i of a town. Of every two people one is a woman and one a man, and nobody shares a name with another
 * person of the town (folk-names.js has enough for some 450). town: which town's order of names; age ("child" | "grown" |
 * "old") and job when the place decides them. → { name, origin, woman, age, years, job, about, nature, seed }
 */
export function personality(biome, i, seed, { town = biome, age = null, job = null } = {}) {
  const random = createRandom(hashString(`${biome}:${seed}:${i}`));
  const pair = Math.floor(i / 2);
  const woman = (i % 2 === 0) === (hashString(`${town}:pair:${pair}`) % 2 === 0);
  const names = namesInTurn(woman, town);
  const roll = random();
  const span = age ?? (roll < 0.13 ? "child" : roll > 0.84 ? "old" : "grown");
  const years = span === "child" ? 6 + Math.floor(random() * 6) : span === "old" ? 64 + Math.floor(random() * 23) : 19 + Math.floor(random() * 41);
  const [work, about] = job ? [job, aboutOf(biome, job)] : workOf(biome, i, span, town, random);
  const nature = NATURE_NAMES[Math.floor(random() * NATURE_NAMES.length)];
  return { ...names[pair % names.length], woman, age: span, years, job: CALLED[work]?.[woman ? 0 : 1] ?? work, about, nature, seed };
}

/** In a few words who somebody is: "a woman of about 40". For the small model, and whoever else has to know. */
export function whoIs({ woman, age, years }) {
  if (age === "child") return `a ${woman ? "girl" : "boy"} of ${years ?? 9}`;
  if (age === "old") return `an old ${woman ? "woman" : "man"} of about ${years ?? 75}`;
  return `a ${woman ? "woman" : "man"} of about ${years ?? 40}`;
}

// The right words for whoever is speaking: a woman talks about her husband, and was a girl once.
function selfWords(person) {
  const she = Boolean(person?.woman);
  const grandma = hashString(`${person?.name}:grand`) % 2 === 0;
  return { wife: she ? "husband" : "wife", boy: she ? "girl" : "boy", grandpa: grandma ? "grandma" : "grandpa", him: grandma ? "her" : "him", he: grandma ? "she" : "he", He: grandma ? "She" : "He" };
}

// ---------------------------------------------------------------- the land around

const SIDES = ["in the east", "down south", "in the west", "up north"];
const LEVEL = { cave: 0, snow: 2, orbit: 3, rift: 3 };
const TILES = 16;
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const inSentence = (name) => name.replace(/^The /, "the ");

/**
 * What people know about the world they live in: { ways: [{ to, text, hidden }], spots: [{ name, kind, x, y }], has: a Set
 * of the habitats, door: { where, past } | null }. From the world itself, so they never send anybody the wrong way.
 */
export function landOf(world) {
  const level = (place) => LEVEL[place] ?? 1;
  const ways = (world?.exits ?? []).map((exit) => {
    const to = TOWN_NAMES[exit.to] ?? "somewhere else";
    const where = SIDES[exit.side] ?? "at the edge of town";
    return { to, where, route: exit.route, hidden: Boolean(routeOf(exit.route)?.hidden), text: (WAY[exit.kind] ?? WAY.road)({ to, where, up: level(exit.to) > level(world.biome) }), at: exit.at ?? null };
  });
  const seen = new Set();
  const spots = [];
  for (const { name, kind, x, y, w = 0, h = 0 } of world?.spots ?? []) {
    if (typeof name !== "string" || !/^[A-ZŠĐČĆŽ]/.test(name) || seen.has(name)) continue; // only what has a name of its own
    seen.add(name);
    spots.push({ name: inSentence(name), kind, x: x + w / 2, y: y + h / 2 });
  }
  const hidden = ways.find((way) => way.hidden);
  let door = null;
  if (hidden) {
    const at = hidden.at && { x: hidden.at.x + (hidden.at.w ?? 0) / 2, y: hidden.at.y + (hidden.at.h ?? 0) / 2 };
    const near = at && [...spots].map((spot) => ({ spot, far: Math.hypot(spot.x - at.x, spot.y - at.y) })).sort((a, b) => a.far - b.far)[0];
    door = { where: hidden.where, past: near && near.far < 80 * TILES ? near.spot.name : null };
  }
  return { ways, spots, has: new Set((world?.habitats ?? []).map((h) => h.kind)), door };
}

const sayOf = (kind, biome) => (typeof SPOT_SAY[kind] === "object" ? SPOT_SAY[kind][biome] ?? SPOT_SAY[kind].any : SPOT_SAY[kind]) ?? null;

// Which way a place is from where somebody stands.
function towards(person, spot) {
  const [dx, dy] = [spot.x - (person?.x ?? spot.x), spot.y - (person?.y ?? spot.y)];
  if (Math.hypot(dx, dy) < 14 * TILES) return "right here";
  const [ns, ew] = [dy < 0 ? "north" : "south", dx < 0 ? "west" : "east"];
  if (Math.abs(dx) > 2.2 * Math.abs(dy)) return `out ${ew}`;
  if (Math.abs(dy) > 2.2 * Math.abs(dx)) return dy < 0 ? "up north" : "down south";
  return `to the ${ns}-${ew}`;
}

// ---------------------------------------------------------------- what's true right now

// facts: { owner, build (the name of what's being built) | null, what ("a brass locomotive"), placed, total, done: { id,
// title } | null, doing: { robot, id, title } | null, waiting: how many things wait for the owner, biome, away, guest,
// monument, land }. away: { build, where ("in the desert bazaar") }, only on a visit: the build, the crew and the work are
// somewhere else. guest: { name, placed, total, finished }, another project that is built here. monument: { share: 0–1 },
// in the night city. land: landOf(world). time: as world.time, or missing: then nobody says a word about the hour.
const SKY = { meadow: "clouds", sand: "dunes", snow: "snowflakes", neon: "signs", rust: "smoke rings", harbor: "gulls", orbit: "Earth", cave: "crystals", rift: "stairs" };
const fillIn = (text, words) => text.replace(/\{(\w+)\}/g, (_, key) => String(words[key] ?? ""));
const short = (title, most = 34) => {
  const text = String(title ?? "").trim();
  if (text.length <= most) return text;
  const cut = text.slice(0, most).replace(/\s+\S*$/, "");
  return `${cut || text.slice(0, most)}…`;
};
const percent = (facts) => Math.min(99, Math.floor((facts.monument?.share ?? 0) * 100));
function wordsOf(facts, turn = 0) {
  const left = Math.max(0, (facts.total ?? 0) - (facts.placed ?? 0));
  const ways = (facts.land?.ways ?? []).filter((way) => !way.hidden);
  const way = ways[turn % Math.max(1, ways.length)];
  const spot = facts.land?.spots?.[turn % Math.max(1, facts.land.spots.length)];
  const door = facts.land?.door;
  return {
    clock: facts.time?.text?.replace(/^0/, "") ?? "", day: facts.time?.day ?? 1,
    owner: facts.owner || "friend", build: facts.build ?? "", what: facts.what ?? "", placed: facts.placed ?? 0, total: facts.total ?? 0, left, parts: left === 1 ? "part" : "parts",
    far: facts.away?.build ?? "", where: facts.away?.where ?? "", done: short(facts.done?.title), doing: short(facts.doing?.title), robot: facts.doing?.robot ?? "", sky: facts.time?.phase === "night" && !["cave", "neon", "orbit"].includes(facts.biome) ? "stars" : SKY[facts.biome] ?? SKY.meadow,
    guest: facts.guest?.name ?? "", gplaced: facts.guest?.placed ?? 0, gtotal: facts.guest?.total ?? 0, share: percent(facts),
    way: way?.text ?? "", Way: capital(way?.text ?? ""), to: way?.to ?? "", spot: spot?.name ?? "",
    doorwhere: door?.where ?? "", Doorwhere: capital(door?.where ?? ""), past: door?.past ? `, past ${door.past}` : "",
  };
}

/** "morning" | "day" | "evening" | "night" | "city" (the night city, when it's awake) | null without a clock. */
export function partOf({ time, biome }) {
  if (!time) return null;
  const { hour } = time;
  if (between(hour, [5, 10.5])) return "morning";
  if (hour < 17 && hour >= 10.5) return "day";
  return biome === "neon" && between(hour, [19, 4]) ? "city" : hour >= 17 && hour < 21.5 ? "evening" : "night";
}
// Does this fit the hour? "It's three in the morning" isn't said at noon.
const fitsHour = (text, { time }) => !time || ONLY_AT.every(([what, ...hours]) => !what.test(text) || between(time.hour, hours));
const isNow = ({ h, day = 0 }, { time }) => Boolean(time) && between(time.hour, h) && time.day >= day;

// ---------------------------------------------------------------- between themselves

const wears = ({ character: c }, what) => Boolean(c) && (what === "dyed hair" ? DYED.has(c.hair.color) && c.hair.style !== "bald" && !["headscarf", "turban"].includes(c.hat.style) : [c.top.style, c.hat.style, c.glasses.style, ...c.extras].includes(what));

// What these two could talk about now: [{ lines, weight, turn: who begins }].
function talkOf(a, b, facts) {
  if (a.what === "shade" && b.what === "shade") return SHADOWS.talk.map((lines) => ({ lines, weight: 1, turn: 0 }));
  return anyTalk(a, b, facts).filter(({ lines }) => lines.every((text) => fitsHour(text, facts)));
}
function anyTalk(a, b, facts) {
  const when = (test) => !test || test(facts, a, b);
  const [small, big] = [a.age === "child", b.age === "child"];
  if (small && big) return KIDS.filter(([test]) => when(test)).map(([test, ...lines]) => ({ lines, weight: test ? 1.5 : 1, turn: 0 }));
  if (small || big) return SMALL_AND_BIG.filter(([test]) => when(test)).map(([test, first, ...lines]) => ({ lines, weight: test ? 1.5 : 1, turn: (first === "c") === small ? 0 : 1 }));
  const local = (LOCAL[facts.biome] ?? LOCAL.meadow).flatMap((entry) => {
    const only = typeof entry[0] === "object" ? entry[0] : null;
    if (only && ((only.a && !wears(a, only.a)) || (only.b && !wears(b, only.b)) || (only.has && !facts.land?.has.has(only.has)))) return [];
    return [{ lines: only ? entry.slice(1) : entry, weight: facts.biome === "rift" ? 5 : 2.5, turn: 0 }];
  });
  const hour = [...TALK_BY_HOUR, ...(LOCAL_BY_HOUR[facts.biome] ?? [])].filter(([now]) => isNow(now, facts)).map(([, ...lines]) => ({ lines, weight: 4, turn: 0 }));
  return [...TALK.filter(([test]) => when(test)).map(([test, ...lines]) => ({ lines, weight: test && test !== atHome ? 2 : 1, turn: 0 })), ...local, ...hour];
}

// A little conversation: [{ who: 0 | 1, text }]. pick: 0–1, so a test can ask for every one.
export function exchange(a, b, facts = {}, pick = Math.random()) {
  const fits = talkOf(a, b, facts);
  let at = Math.min(0.999999, Math.max(0, pick)) * fits.reduce((sum, f) => sum + f.weight, 0);
  const { lines, turn } = fits.find((f) => (at -= f.weight) < 0) ?? fits[0];
  const words = { ...wordsOf(facts, hashString(`${a.name}:${b.name}:${Math.floor(pick * 1e4)}`)), a: a.name, b: b.name, ja: a.job, jb: b.job };
  return lines.map((text, i) => {
    const who = (i + turn) % 2;
    return { who, text: fillIn(text, { ...words, ...selfWords(who ? b : a), yourwife: selfWords(who ? a : b).wife }) };
  });
}

// What someone calls out: jumping aside, cheering, or just seeing the owner. Half of it only in one place.
export function callOut(kind, facts = {}, pick = Math.random(), person = null) {
  const local = (LOCAL_CALLS[facts.biome] ?? LOCAL_CALLS.meadow)[kind] ?? [];
  const now = kind === "hello" ? CALLS_BY_HOUR[partOf(facts)] ?? [] : [];
  const all = (person?.age === "child" ? CHILD_CALLS[kind] : [...CALLS[kind], ...local, ...local, ...now, ...now]).filter((text) => fitsHour(text, facts));
  return fillIn(all[Math.min(all.length - 1, Math.floor(pick * all.length))], wordsOf(facts));
}

// ---------------------------------------------------------------- with the owner

// What can be asked, in an order of each person's own after the work: three at a time are shown.
function topicsOf(person, facts) {
  const more = ["build", "news", "place", ...(facts.land?.ways.some((way) => !way.hidden) ? ["ways"] : []), ...(facts.land?.spots.length ? ["around"] : []), ...(facts.land && (RUMOURS[facts.biome] || (RUMOUR_HERE[facts.biome] && facts.land.door)) ? ["rumour"] : []), ...(facts.biome === "rift" ? ["people"] : []), ...(facts.time ? ["night"] : []), "crew"];
  const first = facts.land ? hashString(`${person.id ?? person.name}:topics`) % more.length : 0;
  return ["job", ...more.slice(first), ...more.slice(0, first)];
}

// What stands on the plot of a town that isn't the owner's.
function plotLines(facts, words) {
  if (guestDone(facts)) return [`${words.guest}. It's finished, all ${words.gtotal} parts. I go past it twice a day, once to look.`];
  if (guestGrows(facts)) return [facts.guest.placed ? `That's ${words.guest}. ${words.gplaced} of ${words.gtotal} parts are in, so there's time for a coffee yet.` : `That's going to be ${words.guest}. For now it's mostly a hole with good intentions.`];
  if (facts.guest?.name) return [`Something called ${words.guest} is going to stand there. That's all they've told us.`];
  return null;
}

/**
 * What someone answers. topic: null (hello) | "job" | "build" | "news" | "place" | "crew" | "ways" | "around" | "rumour" |
 * "people" | "night". person.woken: they came to the door (behindDoor in folk-day.js); person.what: "asleep" and "shade"
 * have words of their own. → { lines, topics: what can be asked next }
 */
export function answer(person, topic, facts = {}) {
  const words = { ...wordsOf(facts, hashString(`${person.id ?? person.name}:turn`)), ...selfWords(person) };
  const child = person.age === "child";
  const nature = child ? CHILD_NATURE : facts.biome === "rift" ? RIFT_NATURE : NATURES[person.nature] ?? NATURES.cheerful;
  const pick = (list, salt) => list[hashString(`${person.id ?? person.name}:${salt}`) % list.length];
  const lines = [];
  if (person.what === "asleep") return { lines: [ASLEEP[hashString(`${person.id}:${topic}`) % ASLEEP.length]], topics: [] };
  const shade = person.what === "shade";
  if (shade) words.me = person.name;
  if (topic === "job") lines.push(shade ? SHADOWS.about : person.about);
  else if (topic === "build") {
    const plot = facts.away ? plotLines(facts, words) : null;
    if (heardOf(facts)) lines.push(`${words.far}? That's ${words.where}. I've only heard of it.`, ...(plot ?? ["Here there's just the free plot. The children play football on it."]));
    else if (facts.away) lines.push(...(plot ?? ["Nothing's being built here. There's only the free plot, and the children play football on it."]));
    else if (!building(facts)) lines.push("There's nothing to see yet. First comes the plan, they say, and then the noise.");
    else {
      if (words.placed >= words.total) lines.push(`${words.build}? All ${words.total} parts are in. I was there for the last one.`);
      else if (words.placed) lines.push(`${words.build}: ${words.placed} of ${words.total} parts are in place, so ${words.left} to go.`);
      else lines.push(`It's going to be ${words.what || words.build}. ${words.total} parts, and not one of them in place yet.`);
      lines.push(child ? pick(CHILD_OPINION, "opinion") : OPINIONS[person.nature] ?? OPINIONS.cheerful);
    }
  } else if (topic === "news") {
    if (facts.waiting > 0) lines.push(facts.waiting === 1 ? "There's something on the board for you. I didn't read it. Well, I read a bit of it." : `There are ${facts.waiting} things on the board for you. Sveta knows about them.`);
    if (facts.doing) lines.push(`${words.robot} is working on "${words.doing}". You can hear it from here.`);
    if (facts.done) lines.push(`They finished "${words.done}", so I hear.`);
    if (facts.biome === "neon" && Number.isFinite(facts.monument?.share)) lines.push(facts.monument.share >= 1 ? "The monument's finished! People stand in front of it and forget their noodles." : facts.monument.share > 0 ? `The monument's at ${words.share} percent. They're always a brick short, if you happen to have one.` : "They've put up the signs for a monument. They only need bricks. And somebody to carry them.");
    if (!lines.length) lines.push(facts.away ? "You are. We don't get many visitors who drive like that." : "It's quiet. The robots are resting. I didn't know they could.");
  } else if (topic === "crew" && facts.away) lines.push("Your robots? They've never been here. One of them wrote a letter once. It was a list.");
  else if (topic === "crew") lines.push(pick(["Sveta sees everything. I tried to jump the queue at the bakery once, and he knew.", "I like Spasa best. Whatever comes back broken, he's glad to see it.", "Vida pressed every button in the lift. All of them. Twice.", "Toma never says hello. He says \"confirmed\". I take it as a hello.", "Rade builds exactly what's on the paper. So draw carefully."], "crew"));
  else if (topic === "place") lines.push(pick(child ? CHILD_LIFE : LIFE[facts.biome] ?? LIFE.meadow, "place"));
  else if (topic === "ways") {
    const ways = (facts.land?.ways ?? []).filter((way) => !way.hidden);
    lines.push(...ways.map((way) => `${capital(way.text)}.`));
    if (!lines.length) lines.push("There's only the road you came on.");
  } else if (topic === "around") {
    // one place nearby and one worth the walk
    const spots = [...(facts.land?.spots ?? [])].sort((a, b) => Math.hypot(a.x - person.x, a.y - person.y) - Math.hypot(b.x - person.x, b.y - person.y));
    const near = spots.slice(0, 3);
    const far = spots.slice(3);
    for (const spot of [near.length && pick(near, "near"), far.length && pick(far, "far")]) if (spot) lines.push(`${capital(spot.name)}? ${capital(towards(person, spot))}. ${sayOf(spot.kind, facts.biome) ?? pick(SPOT_SAY_ELSE, spot.name)}`);
    if (!lines.length) lines.push("What you see is what there is. I like it that way.");
  } else if (topic === "rumour") lines.push(RUMOUR_HERE[facts.biome] && facts.land?.door ? pick(RUMOUR_HERE[facts.biome], "rumour") : RUMOURS[facts.biome] ? pick(RUMOURS[facts.biome], "rumour") : "Nothing strange ever happens here. That's a bit strange, now that I say it.");
  else if (topic === "people") lines.push(pick(ARE_YOU_PEOPLE, "people"));
  else if (topic === "night") lines.push(NIGHT_HERE[facts.biome] ?? NIGHT_HERE.meadow, ...whenDark(facts));
  else if (shade) lines.push(pick(SHADOWS.hello, "hello"));
  else if (person.woken) lines.push(pick((child ? AT_THE_DOOR.child : AT_THE_DOOR[person.woken]).hello, `door:${words.day}`));
  else {
    // half of them say something about the hour, today these, tomorrow others
    const part = partOf(facts);
    const now = child ? (part === "evening" ? HELLO_BY_HOUR.child : null) : HELLO_BY_HOUR[part];
    const usual = nature.hello.filter((text) => fitsHour(text, facts));
    lines.push(now && hashString(`${person.id ?? person.name}:${words.day}:${part}`) % 5 < 3 ? pick(now, `${part}:${words.day}`) : pick(usual.length ? usual : nature.hello, "hello"));
  }
  return { lines: lines.map((text) => fillIn(text, words)), topics: topicsOf(person, facts).filter((t) => t !== topic) };
}
export const TOPIC_LABEL = { job: "What do you do here?", build: "What do you think of it?", news: "Anything new?", place: "What's it like to live here?", crew: "And the robots?", ways: "Which ways lead out of here?", around: "What's there to see?", rumour: "Heard anything strange?", people: "Are you people?", night: "What happens here at night?" };
// "It gets dark in about two hours."
function whenDark({ time, biome }) {
  if (!time) return [];
  const { to, hours } = nextChange(biome, time.hour);
  const about = hours < 0.75 ? "any minute now" : hours < 1.5 ? "in about an hour" : `in about ${Math.round(hours)} hours`;
  return [biome === "cave" ? (to === "dark" ? `The lamps go down ${about}.` : `The lamps come up again ${about}.`) : `It gets ${to} ${about}.`];
}
export const topicLabel = (topic, facts = {}) => (topic === "build" ? (heardOf(facts) ? `Have you heard of ${short(facts.away.build, 24)}?` : building(facts) ? `What about ${short(facts.build, 24)}?` : facts.guest?.name ? "What are they building here?" : "What's going on here?") : TOPIC_LABEL[topic]);
export function farewell(person, facts = {}) {
  const door = person.woken && AT_THE_DOOR[person.age === "child" ? "child" : person.woken];
  const part = partOf(facts);
  if (person.what === "asleep") return ASLEEP[hashString(person.name) % 2];
  if (person.what === "shade" || door) return fillIn((door || SHADOWS).bye[hashString(person.name) % 2], { ...wordsOf(facts), me: person.name });
  if (part === "night" && person.age !== "child") return fillIn(GOOD_NIGHT[hashString(person.name) % GOOD_NIGHT.length], wordsOf(facts));
  const { bye } = person.age === "child" ? CHILD_NATURE : facts.biome === "rift" ? RIFT_NATURE : NATURES[person.nature] ?? NATURES.cheerful;
  return fillIn(bye[hashString(person.name) % 2], wordsOf(facts));
}

// The truth in plain sentences, for a small model: it may know this about the project and nothing else.
export function factLines(facts = {}) {
  const words = wordsOf(facts);
  const lines = [WHERE[facts.biome], facts.time ? `It's ${words.clock} on day ${words.day}, ${{ morning: "in the morning", day: "in the daytime", evening: "in the evening", night: "at night: nearly everybody is asleep", city: "at night, when the city is busiest" }[partOf(facts)]}.` : null, `The person who plans everything is called ${words.owner}.`].filter(Boolean);
  if (building(facts)) lines.push(`The town is building ${words.what ? `${words.what} called ${words.build}` : words.build}. ${words.placed} of ${words.total} parts are in place.`);
  else if (facts.away) lines.push(`${words.owner} is only visiting${facts.guest?.name ? "" : ", and nothing is being built here"}.${words.far ? ` What ${words.owner} builds is called ${words.far}. It stands far away, ${words.where}.` : ""}`);
  else lines.push("Nothing is being built yet: the plan comes first.");
  if (facts.away && facts.guest?.name) lines.push(`On the big plot in town stands another build, ${words.guest}: ${guestDone(facts) ? "it's finished" : `${words.gplaced} of ${words.gtotal} parts are in place`}.`);
  if (facts.done) lines.push(`Already finished, among other things: "${words.done}".`);
  if (facts.doing) lines.push(`Right now the robot ${words.robot} works on "${words.doing}".`);
  if (facts.waiting > 0) lines.push(`${facts.waiting} thing${facts.waiting === 1 ? " waits" : "s wait"} for ${words.owner} on the board.`);
  if (facts.biome === "neon" && facts.monument) lines.push(facts.monument.share >= 1 ? "The city's monument is finished." : `The city is building a monument, brick by brick: ${words.share} percent is done.`);
  if (!facts.away) lines.push("Five robots do the building: Sveta leads, Rade builds, Toma checks, Vida tries everything out, Spasa mends what came back.");
  const ways = (facts.land?.ways ?? []).filter((way) => !way.hidden).map((way) => capital(way.text));
  for (const way of ways.slice(0, 3)) lines.push(`${way}.`);
  const names = [];
  for (const { name } of facts.land?.spots ?? []) if (names.length < 6 && [...names, name].join(", ").length < 190) names.push(name);
  if (names.length) lines.push(`Places nearby: ${names.join(", ")}.`);
  return lines;
}
