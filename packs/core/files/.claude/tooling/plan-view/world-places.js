// Loxper world: where the project is built, and where one goes. createPlaces() is the window "Where to?": a map of the
// whole world (atlas-art.js) with its nine places and the ways between them (world-map.js), who builds where, and how one
// gets there. The build stands in one of them only: go there for a look, or build there from now on. Every place is another
// project's home, as long as there are free ones. The way there is journey.js, what moving does to the game is in world.js.

import { BIOMES, BIOME_NAMES } from "./city-kit.js";
import { gridSurface } from "./world-art.js";
import { finishedPicture } from "./build-blueprint.js";
import { P, blend } from "./pixel-kit.js";
import { ICON, atlasBuild, atlasLamps, atlasLand, atlasTown, atlasUnknown, atlasWays, boxOf, nextPlace, paintAtlas, spotOf, wayIcon } from "./atlas-art.js";
import { lightIn } from "./atlas-light.js";
import { HOUR, nextChange, phaseAt, timeOf } from "./world-day.js";
import { ROUTES, otherEnd, pathBetween, routeOf, routesFrom, verbOf } from "./world-map.js";
import { paintSmall } from "./world-collection.js";
import { vehicleSkin } from "./vehicles.js";
import { describeError, fill, h, hintNodes, pixelIcon, pixelText, reducedMotion, trapFocus } from "./world-chat.js";

// ================================================================ pure: words

const ABOUT = {
  meadow: "Green meadows, a mill and orchards. Everyone knows everyone.",
  sand: "Dunes, domes and market stalls. People wear long robes and look for shade.",
  snow: "Deep snow and warm windows. People wear thick coats and fur hats.",
  neon: "Towers, trains and signs in every colour. Nobody goes to bed.",
  rust: "Steam, pipes and old iron. Nothing is ever thrown away.",
  harbor: "Boats, gulls and a lighthouse. The sea decides what kind of day it is.",
  orbit: "A base on the moon, with the Earth in the sky. Nobody goes out without a suit.",
  cave: "Houses cut into the rock and mushrooms that glow. Nobody misses the sun.",
  rift: "Islands in the air and doors that stand alone. Nothing here comes from here.",
};
const UNKNOWN = { title: "Somewhere else", about: "People talk about a hidden door, up where hardly anybody goes. Nobody says what's behind it." };
// One more of the same, for the project that comes after all places are taken.
const ANOTHER = { rift: "another world behind the door", cave: "another town under the mountain" };
const lower = (name) => name.charAt(0).toLowerCase() + name.slice(1);

/** "sand" → "Desert bazaar", and inside a sentence "the desert bazaar", "in the desert bazaar". */
export const placeTitle = (place) => BIOMES[place].label;
export const placeName = (place) => `the ${lower(BIOMES[place].label.replace(/^The /, ""))}`;
const AT = { harbor: "at", orbit: "at", rift: "on" };
export const inPlace = (place) => `${AT[place] ?? "in"} ${placeName(place)}`;
export const anotherPlace = (place) => ANOTHER[place] ?? `another ${lower(BIOMES[place].label.replace(/^The /, ""))}`;

/** What a place is like, and what you'd ride there. */
export function placeWords(place) {
  const hauler = vehicleSkin(place, "hauler");
  return { about: ABOUT[place], ride: `Yours to ride: ${lower(vehicleSkin(place, "bike").name)}, and ${lower(hauler.name)} with ${lower(hauler.trailer)}.` };
}

// What goes on in a place, from which hour on: the same day as in folk-day.js and traffic-day.js.
const NOW = {
  meadow: [
    [1, "Only the night watch is still out, with a lantern."], [4, "The baker is up. Everyone else sleeps."], [6.5, "People get up, and the first carts roll."], [8, "Everyone's at work, in the fields and at the market."],
    [12.2, "Lunch, in the shade of the orchards."], [13.2, "The market is open, and the children are out."], [17.3, "Work is done. People meet in the square."], [20, "The windows are lit, and the pub is open until one."],
  ],
  sand: [
    [0.5, "Fires burn at the caravans, and people count the stars."], [4, "The baker is up. Everyone else sleeps."], [5.6, "It's still cool, so everyone hurries."], [8, "The market is loud and full."],
    [12.7, "Too hot to work. Everyone rests until four."], [16.1, "The shops open again."], [18.5, "The bazaar is open until eleven."], [22.8, "The bazaar has closed. The caravans light their fires."],
  ],
  snow: [
    [4.4, "The baker is up. Everyone else sleeps until seven."], [7.2, "The stoves are lit. There's smoke over every roof."], [8.1, "The days are short here, so everyone's at work."], [12.1, "Lunch, close to the stove."],
    [12.9, "A few more hours of work before it's dark."], [16.2, "Work is done, and the lamps are lit."], [17.2, "Skiers come down the mountain with torches."], [19.8, "The pub is open until half past eleven."], [23.5, "Everyone's asleep. An owl calls in the wood."],
  ],
  neon: [
    [4, "The quietest hours. Robots sweep the streets."], [6.5, "The signs go off, and the first trains fill up."], [7.5, "Rush hour. Nobody has time."], [9.5, "Everyone's in an office. The signs are off."], [12.5, "Lunch at the noodle stalls."],
    [13.3, "The streets belong to the delivery vans."], [16.5, "Rush hour. Nobody has time."], [18.5, "The signs come on, and the night market opens."], [21, "The busiest hours. The clubs and the night market are full."],
  ],
  rust: [
    [5.5, "The shift changes at six, and the buses are full."], [6.5, "The morning shift works until two."], [13.5, "The shift changes at two, and the buses are full."], [14.5, "The late shift works until ten."],
    [21.5, "The shift changes at ten, and the buses are full."], [22.5, "The furnaces glow. The night shift works until six."],
  ],
  harbor: [
    [2.2, "The lighthouse turns, and everyone sleeps."], [4, "The fishers leave, with a lamp on every boat."], [5, "The fish market is open."], [9, "Ships are loaded and unloaded."], [12.2, "Lunch on the quay. The gulls want some too."],
    [13.2, "The boats are in, and the nets are mended."], [17.4, "Work is done. People walk along the water."], [19, "The sailors' pub is open until two."],
  ],
  orbit: [
    [0, "The night gardeners look after the domes."], [5.4, "Everyone's still asleep."], [6.6, "Breakfast, and the plan for the day."], [7.5, "Everyone's at work, inside and out."], [12.2, "Lunch, with a view of the Earth."],
    [13.1, "The rovers are out on the grey ground."], [17.8, "The rovers come home, and the lamps go on."], [19.8, "People sit in the domes and watch the stars."],
  ],
  cave: [
    [5.6, "The night miners come home."], [6.4, "The bell has rung, and the lamps go up."], [7, "The lamps are up, and everyone's at work."], [12.2, "Lunch. It's mushroom soup."], [13, "The lamps are up, and everyone's at work."],
    [18.4, "Work is done. People meet at the market."], [20.4, "The bell has rung, and the lamps go down."], [21.5, "Mushrooms and crystals light the way. The night miners dig."],
  ],
  rift: [
    [6.4, "The shadows go home, and the people come out."], [7.4, "The people are out. Their shadows follow them, mostly."], [12.4, "It should be noon. The clocks don't agree."], [13.2, "Somebody waters the doors. One of them has opened."],
    [16.6, "People hurry home, ahead of their shadows."], [18.4, "The ground fills with stars. The shadows are out."],
  ],
};
const SUN = {
  orbit: { dark: "The sun goes behind the Earth", light: "The sun comes back" },
  cave: { dark: "The lamps go down", light: "The lamps go up" },
};
/**
 * What time it is there and what goes on: { part: "Night.", words: "The bazaar is open until eleven.", next: "It gets light
 * at 05:45." }
 */
export function nowWords(place, hour) {
  const phase = phaseAt(place, hour);
  const part = phase === "day" ? (hour < 11.5 ? "Morning" : hour < 14 ? "Noon" : "Afternoon") : { night: "Night", dawn: "Dawn", dusk: "Dusk" }[phase];
  const words = (NOW[place].findLast(([from]) => from <= hour) ?? NOW[place].at(-1))[1]; // the last one goes on after midnight
  const { to, hours } = nextChange(place, hour);
  const at = timeOf((Math.round((hour + hours) * 4) / 4) * HOUR).text;
  return { part: `${part}.`, words, next: `${SUN[place]?.[to] ?? `It gets ${to}`} at ${at}.` };
}

/** What the button says to somebody who stands at a way: "Sail to the port", "Climb to the mountain village". */
export function wayLabel(route, from) {
  const to = otherEnd(route, from);
  return `${verbOf(route, from)} to ${placeName(to)}`;
}

const BY = { road: "by road", sea: "by boat", rail: "by train", rocket: "by rocket", mine: "through the old mine", portal: "through a door that shouldn't be there" };
const byWay = ({ route, from }) => {
  const down = Object.keys(route.ends)[0] !== from;
  if (route.kind === "climb") return down ? "down the mountain" : "up the mountain";
  if (route.kind === "cave") return down ? "up through the ice cave" : "down through the ice cave";
  return BY[route.kind];
};
/** How one gets there: "By boat, then by train and by rocket." Twice the same in a row is said once. */
export function wayWords(legs) {
  const said = legs.map((leg) => byWay(leg)).filter((words, i, all) => words !== all[i - 1]);
  if (!said.length) return "";
  const [one, ...rest] = said;
  const list = rest.length > 1 ? `${rest.slice(0, -1).join(", ")} and ${rest.at(-1)}` : rest[0];
  return `${one.charAt(0).toUpperCase()}${one.slice(1)}${list ? `, then ${list}` : ""}.`;
}

// ---------------------------------------------------------------- pure: who builds where

/** The places the owner knows: all but the other side, until they have found a door to it (or are there, or build there). */
export function knownPlaces({ found = new Set(), here = null, home = null } = {}) {
  return BIOME_NAMES.filter((place) => place === here || place === home || routesFrom(place).some(({ route }) => !route.hidden || found.has(route.id)));
}

/**
 * May the project be built there? taken: Map place → another project's build. A place with another project in it is only
 * free for one more when no other place is left.
 */
export function mayBuild(place, { home = null, taken = new Map(), known = BIOME_NAMES } = {}) {
  if (!known.includes(place)) return false;
  return place === home || !taken.has(place) || known.every((one) => taken.has(one) || one === home);
}

/** Where a new project is suggested: where it would stand by itself, or else a free place, or that same one again. */
export function suggestPlace({ home, taken = new Map(), known = BIOME_NAMES }) {
  if (known.includes(home) && !taken.has(home)) return home;
  const from = BIOME_NAMES.indexOf(home);
  const others = BIOME_NAMES.map((_, i) => BIOME_NAMES[(from + 1 + i) % BIOME_NAMES.length]);
  return others.find((place) => known.includes(place) && !taken.has(place)) ?? home;
}

/** What another project does there, in a sentence. */
export function takenWords(build) {
  if (build.finishedAt) return ` built ${build.name} here, all ${build.total} pieces of it.`;
  return build.placed ? ` is building ${build.name} here: ${build.placed} of ${build.total} pieces are in.` : ` will build ${build.name} here. No piece is in yet.`;
}

/**
 * What can be done with the selected place. here: where the owner is; home: where the project is built; first: the
 * question before the first walk in; free: whether it may be built there. → { go, stay } (labels, or null) and which of
 * them Enter means.
 */
export function choicesFor({ selected, here, home, first = false, free = true, known = true }) {
  if (!known) return { go: null, stay: null, main: null };
  if (first) return { go: null, stay: free ? "Build here" : null, main: free ? "stay" : null };
  const go = selected === here ? null : selected === home ? "Go home" : "Go there";
  const stay = selected === home || !free ? null : "Build here";
  return { go, stay, main: go ? "go" : stay ? "stay" : null };
}

// ================================================================ the window

// A build that's on its way: what's in place as it is, what's missing as a dark shape.
function asFarAs({ blueprint, picture }) {
  const whole = finishedPicture(blueprint);
  if (whole.data.length !== picture.data.length) return picture;
  const night = P("#22345c");
  return { w: whole.w, h: whole.h, data: whole.data.map((color, i) => (color && picture.data[i] !== color ? blend(color, night, 0.7) : color)) };
}

const PICTURE = { w: 104, h: 62 };
const MOST = { w: 620, h: 300 };
const RATE = 24; // pictures a second

/** How the map fits into a box (css px): as large as it can be with the big towns, else with the small ones. */
export function fitMap(wide, high, ratio = 1) {
  const sharp = [3, 2.5, 2, 1.5, 1.25, 1].filter((scale) => Number.isInteger(scale * ratio) || Number.isInteger(scale));
  const fits = (w, tall, least) => sharp.find((scale) => scale >= least && wide / scale >= w && high / scale >= tall);
  const scale = fits(430, 196, 1.5) ?? fits(300, 140, 1) ?? 1;
  return { scale, w: Math.max(200, Math.min(MOST.w, Math.floor(wide / scale))), h: Math.max(140, Math.min(MOST.h, Math.floor(high / scale))) };
}

/**
 * createPlaces(root, hooks) → { open({ first, route }), close(), isOpen() }
 * route: the way they stand at (its ID): where it leads is chosen already.
 * hooks: here() · home() · found() → Set of the hidden ways they know · taken() → Map place → another project's build
 * ({ id, name, project, placed, total, finishedAt }) · drawing(build) → a promise of what's drawn of it (drawingOf in
 * world-collection.js), or null; without it the map shows only their names · preview(place) → the blueprint that stands or
 * would stand there, or null · time(place) → what's the time there (momentOf in world-day.js): the map is in the light of
 * that hour, and the place says what goes on there now; without it the map is as it's painted · locked() → why nothing can be kept, or null · note() → what's said beside the buttons, or
 * "" · go(place, { route }) · stay(place) → a promise · sound(name) · onClose()
 */
export function createPlaces(root, hooks) {
  let selected = null;
  let first = false;
  let route = null;
  let wanted = null; // the place they looked at last time
  let touched = false; // they chose one themselves
  let trap = null;
  let turn = 0; // counts the openings: a loop that is no longer asked for stops
  let busy = false;
  let map = null; // { w, h, scale, land, frame, ready, ways }
  let seen = null; // what taken() said last

  const uid = `lx-places-${Math.random().toString(36).slice(2, 7)}`;
  const heading = h("h2", { id: `${uid}-title` });
  const closeButton = h("button", { type: "button", class: "lx-icon-button", "aria-label": "Close", title: "Close (Esc)", onclick: () => close() }, pixelIcon("close"));
  const canvas = h("canvas", { class: "lx-atlas-picture", "aria-hidden": "true" });
  const cards = new Map(BIOME_NAMES.map((place) => {
    const input = h("input", { type: "radio", name: uid, value: place });
    const name = h("span", { class: "lx-place-name" });
    const tag = h("span", { class: "lx-place-tag" });
    input.addEventListener("change", () => choose(place));
    const card = h("label", { class: "lx-place" }, input, h("span", { class: "lx-place-sign" }, name, tag));
    card.addEventListener("dblclick", () => run(choices().main));
    return [place, { card, input, name, tag }];
  }));
  const atlas = h("div", { class: "lx-atlas-map", role: "radiogroup", "aria-labelledby": `${uid}-title` }, canvas, [...cards.values()].map((c) => c.card));
  const box = h("div", { class: "lx-atlas" }, atlas);
  const scene = h("canvas", { class: "lx-place-scene", width: PICTURE.w, height: PICTURE.h, "aria-hidden": "true" });
  const about = h("div", { class: "lx-place-about", "aria-live": "polite" });
  const way = h("div", { class: "lx-place-way" });
  const problem = h("p", { class: "lx-field-error", role: "alert" });
  const note = h("p", { class: "lx-note" });
  const goButton = h("button", { type: "button", class: "lx-button is-big", onclick: () => run("go") });
  const stayButton = h("button", { type: "button", class: "lx-button is-big", onclick: () => run("stay") });
  const form = h(
    "form",
    { class: "lx-card lx-places", role: "dialog", "aria-modal": "true", "aria-labelledby": `${uid}-title`, novalidate: true },
    h(
      "div",
      { class: "lx-frame" },
      h("header", { class: "lx-card-head" }, heading, closeButton),
      h("div", { class: "lx-places-body" }, box, h("div", { class: "lx-places-words" }, scene, about, way)),
      h("footer", { class: "lx-card-foot" }, h("div", { class: "lx-places-note" }, problem, note), h("div", { class: "lx-row" }, goButton, stayButton)),
    ),
  );
  const layer = h("div", { class: "lx-layer is-card", hidden: true }, form);
  root.append(layer);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(choices().main);
  });
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
  form.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter on a place does what the bright button says.
    if (event.key === "Enter" && event.target.type === "radio") {
      event.preventDefault();
      return run(choices().main);
    }
    const to = ARROWS[event.code] ?? ARROWS[event.key];
    if (!to || event.target === closeButton) return;
    event.preventDefault();
    const next = nextPlace(selected, ...to);
    if (!next) return;
    choose(next);
    cards.get(next).input.focus({ preventScroll: true });
    hooks.sound("tick");
  });
  addEventListener("resize", () => layer.hidden || measure());

  const NOBODY = new Map();
  const taken = () => hooks.taken?.() ?? NOBODY;
  const found = () => hooks.found?.() ?? new Set();
  // The way they stand at is no secret any more, whatever was found.
  const ways = () => (route ? new Set([...found(), route.id]) : found());
  const facts = () => ({ here: hooks.here(), home: hooks.home(), taken: taken(), known: knownPlaces({ found: ways(), here: hooks.here(), home: hooks.home() }) });
  const choices = () => {
    const now = facts();
    const what = choicesFor({ ...now, selected, first, free: mayBuild(selected, now), known: now.known.includes(selected) });
    return byRoute() && what.go ? { ...what, go: wayLabel(route, now.here) } : what;
  };
  const moment = () => hooks.time?.(selected) ?? null;
  const byRoute = () => Boolean(route && selected === otherEnd(route, hooks.here()));
  // What they'd travel: the way they stand at, or the shortest one they know.
  const legs = () => {
    const { here, known } = facts();
    if (first || selected === here || !known.includes(selected)) return [];
    return byRoute() ? [{ route, from: here, to: selected }] : pathBetween(here, selected, ways());
  };

  function choose(place) {
    touched = true;
    selected = place;
    problem.textContent = "";
    render();
  }

  // ---------------------------------------------------------------- what is drawn

  const small = new Map(); // a build's picture on the map, by what it's made from
  const drawings = new Map(); // another project's build → what's drawn of it, or null while it's on its way
  const ownPictures = new WeakMap(); // blueprint → its picture
  const pictureOf = (blueprint) => {
    if (!ownPictures.has(blueprint)) ownPictures.set(blueprint, finishedPicture(blueprint));
    return ownPictures.get(blueprint);
  };
  // What stands in a place: { picture, own }, or null.
  function standsIn(place) {
    const { home, taken: others } = facts();
    if (place === (first ? selected : home) && !(first && others.has(place) && !mayBuild(place, facts()))) {
      const blueprint = hooks.preview(place);
      if (blueprint) return { id: "own", picture: pictureOf(blueprint), own: true };
    }
    const build = others.get(place);
    if (!build) return null;
    const id = `${build.id}:${build.updatedAt ?? build.placed}`;
    if (!drawings.has(id)) {
      drawings.set(id, null);
      const now = turn;
      Promise.resolve(hooks.drawing?.(build) ?? null).then((drawing) => {
        drawings.set(id, !drawing?.picture ? null : drawing.finished ? drawing.picture : asFarAs(drawing));
        if (now === turn && drawing) paintScene();
      }, () => {}); // it can't be read right now: its name is enough
    }
    const picture = drawings.get(id);
    return picture ? { id, picture, own: false } : null;
  }

  function measure() {
    const wide = Math.floor(box.clientWidth);
    const high = Math.floor(box.clientHeight);
    if (!wide || !high) return;
    const size = fitMap(wide, high, globalThis.devicePixelRatio || 1);
    if (map && map.w === size.w && map.h === size.h && map.scale === size.scale) return;
    map = { ...size, land: null, ways: null, ready: [], frame: gridSurface(size.w, size.h) };
    small.clear();
    Object.assign(canvas, { width: size.w, height: size.h });
    Object.assign(atlas.style, { width: `${size.w * size.scale}px`, height: `${size.h * size.scale}px` });
    atlas.classList.toggle("is-tight", size.w * size.scale < 560);
    for (const [place, { card }] of cards) {
      const area = boxOf(place, size.w, size.h);
      Object.assign(card.style, { left: `${area.x * size.scale}px`, top: `${area.y * size.scale}px`, width: `${area.w * size.scale}px`, height: `${area.h * size.scale}px`, zIndex: String(1 + spotOf(place, size.w, size.h).y) });
    }
  }

  // A town a frame, so the window is there at once; then only what moves.
  function frame(now, time, last) {
    if (now !== turn) return;
    const still = reducedMotion();
    if (time - last < 1000 / RATE - 2) return requestAnimationFrame((next) => frame(now, next, last));
    if (map) {
      const known = facts().known;
      const routes = ROUTES.filter((one) => !one.hidden || ways().has(one.id));
      const key = routes.map((one) => one.id).join();
      if (!map.bare) map.bare = atlasLand(map.w, map.h);
      if (map.ways !== key) {
        map.ways = key;
        map.land = atlasWays(map.bare, routes);
      }
      const clock = moment();
      const next = [selected, ...BIOME_NAMES].find((place) => !map.ready.includes(place));
      if (next) {
        if (known.includes(next)) clock ? atlasLamps(next, map.w, map.h) : atlasTown(next, map.w, map.h);
        map.ready.push(next);
      }
      if (seen !== taken()) {
        seen = taken();
        if (first && !touched) selected = suggestPlace(facts());
        render();
      }
      const builds = new Map();
      for (const place of map.ready) {
        const stands = standsIn(place);
        if (!stands) continue;
        const name = stands.own ? stands.picture : stands.id;
        if (!small.has(name)) small.set(name, atlasBuild(stands.picture, map.w, map.h));
        builds.set(place, { picture: small.get(name), own: stands.own });
      }
      paintAtlas(map.frame, { land: map.land, t: time / 1000, still, hour: clock?.hour, day: clock?.day, towns: map.ready, known: new Set(known), builds, here: first ? null : hooks.here(), selected, legs: legs(), routes });
      put(canvas, map.frame);
      if (clock) sayNow(), paintScene(); // it gets late while they choose
    }
    requestAnimationFrame((next) => frame(now, next, time));
  }
  const put = (target, g) => target.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(g.data.buffer, g.data.byteOffset, g.data.byteLength), g.w, g.h), 0, 0);

  let painted = null;
  function paintScene() {
    const known = facts().known.includes(selected);
    const stands = known ? standsIn(selected) : null;
    const clock = known ? moment() : null;
    const light = clock && lightIn(selected, clock.hour);
    const name = `${selected}:${known}:${stands?.id ?? ""}:${light?.key ?? ""}`;
    if (painted?.name === name && painted.picture === stands?.picture) return;
    painted = { name, picture: stands?.picture };
    const g = known ? paintSmall({ finished: true, place: selected, picture: stands?.picture ?? null }, PICTURE.w, PICTURE.h, 9, clock?.hour ?? null) : atlasUnknown(PICTURE.w, PICTURE.h);
    put(scene, g);
  }

  // ---------------------------------------------------------------- what is said

  function tagOf(place, { here, home, taken: others, known }) {
    if (!known.includes(place)) return null;
    if (first && place === suggestPlace({ home, taken: others, known })) return { label: "Suggested", own: true };
    if (!first && place === home && hooks.preview(home)) return { label: "Your build", own: true };
    if (!first && place === home) return { label: "You build here", own: true };
    if (others.has(place)) return { label: short(others.get(place).project, 20), own: false };
    return !first && place === here ? { label: "You are here", own: true } : null;
  }

  const nowLine = h("p", { class: "lx-place-now" });
  function sayNow() {
    const clock = moment();
    const said = clock && facts().known.includes(selected) ? nowWords(selected, clock.hour) : null;
    const all = said ? `${said.part} ${said.words} ${said.next}` : "";
    nowLine.hidden = !said;
    if (nowLine.dataset.said === all) return;
    nowLine.dataset.said = all;
    fill(nowLine, said ? [h("b", { text: said.part }), ` ${said.words}`, h("span", { class: "lx-place-next", text: ` ${said.next}` })] : "");
  }

  function render() {
    const now = facts();
    const { here, home, taken: others, known } = now;
    for (const [place, { card, input, name, tag }] of cards) {
      input.checked = place === selected;
      card.classList.toggle("is-on", place === selected);
      card.classList.toggle("is-here", !first && place === here);
      const label = tagOf(place, now);
      const title = known.includes(place) ? placeTitle(place) : UNKNOWN.title;
      card.classList.toggle("is-secret", !known.includes(place)); // a question mark is all there is to see
      if (name.dataset.said !== title) (name.dataset.said = title), fill(name, pixelText(title.toUpperCase(), { scale: 2, small: true, hidden: true }), h("span", { class: "lx-sr", text: title }));
      const said = label ? `${label.label}:${label.own}` : "";
      if (tag.dataset.said !== said) {
        tag.dataset.said = said;
        fill(tag, label ? [pixelText(label.label.toUpperCase(), { scale: 2, small: true, hidden: true }), h("span", { class: "lx-sr", text: `. ${label.own ? label.label : `${others.get(place)?.project} is built here`}` })] : "");
        tag.classList.toggle("is-own", Boolean(label?.own));
      }
      tag.hidden = !label;
    }

    const known2 = known.includes(selected);
    const free = mayBuild(selected, now);
    const other = known2 && selected !== home ? others.get(selected) : first ? others.get(selected) : null;
    const blueprint = known2 && !(other && !free) ? hooks.preview(selected) : null;
    fill(
      about,
      h("strong", { class: "lx-place-title" }, known2 ? placeTitle(selected) : UNKNOWN.title),
      h("p", { class: known2 ? "lx-place-like" : null, text: known2 ? ABOUT[selected] : UNKNOWN.about }),
      nowLine,
      other ? h("p", {}, h("b", { text: other.project }), takenWords(other)) : null,
      blueprint && (first || selected === home || free) ? h("p", { text: `${first ? "You'd build" : selected === home ? "What stands there:" : "Build here, and it's"} ${blueprint.name}, ${blueprint.what}.` }) : null,
    );

    sayNow();

    const trip = legs();
    const icons = trip.flatMap((leg, i) => [i ? h("span", { class: "lx-way-then", "aria-hidden": "true" }, pixelIcon("right")) : null, iconOf(leg.route.kind)]);
    fill(
      way,
      trip.length ? [h("div", { class: "lx-way-icons" }, icons), h("p", {}, trip.length === 1 && !(trip[0].route.hidden && !found().has(trip[0].route.id)) ? h("b", { text: `${trip[0].route.name}. ` }) : null, wayWords(trip))]
        : !known2 ? h("p", { text: "It will be on the map once you've found the way." })
        : first ? h("p", { text: placeWords(selected).ride })
        : [h("p", {}, h("b", { text: "You are here." })), h("p", { class: "lx-note", text: placeWords(selected).ride })],
    );

    const { go, stay, main } = choices();
    const locked = hooks.locked();
    for (const [button, label, id] of [[goButton, go, "go"], [stayButton, stay, "stay"]]) {
      button.hidden = !label;
      if (label && button.dataset.said !== label) (button.dataset.said = label), fill(button, pixelText(label, { scale: 2 }));
      button.classList.toggle("is-primary", main === id);
      button.disabled = busy || (id === "stay" && Boolean(locked));
    }
    const full = other && free; // every place is somebody's: this one gets a second project
    note.textContent = !known2 ? ""
      : other && !free ? `One project in each place while there are free ones.${first ? " Pick another." : selected === here ? "" : " You can visit it."}`
      : full && stay ? `Every place has a project by now, so yours gets ${anotherPlace(selected)}.`
      : first ? "You can change it at any time, with P."
      : !go && !stay ? "This is where you are, and where you build."
      : !stay ? "" : locked ? locked : hooks.note();
    paintScene();
  }

  function iconOf(kind) {
    const icon = h("canvas", { width: ICON.w, height: ICON.h, class: "lx-way-icon", "aria-hidden": "true" });
    put(icon, wayIcon(kind));
    return icon;
  }

  // ---------------------------------------------------------------- what is done

  async function run(what) {
    if (!what || busy) return;
    const place = selected;
    if (what === "go") {
      const by = byRoute() ? { route: route.id } : {};
      close();
      return hooks.go(place, by);
    }
    if (hooks.locked()) return;
    busy = true;
    render();
    try {
      await hooks.stay(place);
      busy = false;
      close();
    } catch (error) {
      busy = false;
      render();
      const said = describeError(error);
      fill(problem, `That couldn't be saved. ${said.title}. `, hintNodes(said.body));
    }
  }

  function open(options = {}) {
    if (!layer.hidden) return;
    first = Boolean(options.first);
    const here = hooks.here();
    const at = options.route ? routeOf(typeof options.route === "string" ? options.route : options.route.id) : null;
    route = at && here in at.ends ? at : null;
    [busy, touched, seen, painted] = [false, false, taken(), null];
    problem.textContent = "";
    // Enter goes: by the way they stand at, home from a visit, else to the place they were looking at, else to the next one
    selected = first ? suggestPlace(facts()) : route ? otherEnd(route, here) : here !== hooks.home() ? hooks.home() : wanted && wanted !== here ? wanted : routesFrom(here)[0].to;
    fill(heading, pixelText(first ? "Where do we build?" : "Where to?", { scale: 3 }));
    layer.hidden = false;
    measure();
    render();
    turn += 1;
    const now = turn;
    requestAnimationFrame((time) => frame(now, time, 0));
    trap = trapFocus(form, { onEscape: () => close() });
    cards.get(selected).input.focus({ preventScroll: true });
    hooks.sound("open");
  }

  function close() {
    if (layer.hidden || busy) return;
    turn += 1;
    wanted = selected;
    layer.hidden = true;
    trap?.release();
    hooks.onClose();
  }

  return { open, close, isOpen: () => !layer.hidden };
}

const short = (words, most) => (words.length > most ? `${words.slice(0, most - 1).trimEnd()}…` : words);
