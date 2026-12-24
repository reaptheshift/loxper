// Loxper world: the ways out of a place, as the page uses them. Which one the owner stands at, what the button says, what
// they travel with, where they come in. Pure: no DOM. The ways themselves are world-map.js, where they lie land-plan.js.

import { RIDES } from "./city-kit.js";
import { pathBetween, routeOf, routesFrom } from "./world-map.js";
import { BIOMES } from "./world-art.js";

const within = (at, box) => at.x > box.x && at.x < box.x + box.w && at.y > box.y && at.y < box.y + box.h;
export const goesOn = (kind) => (kind === "bike" || kind === "hauler" ? "land" : RIDES[kind]?.on ?? "land");

// The way whose place to leave from the owner is in.
export const exitAt = (world, at) => (at && world?.exits.find((exit) => exit.ask && within(at, exit.ask))) || null;

// On foot nobody gets out to sea: the ferry takes them from the jetty.
export const ferryAt = (world, at, reach = 26) => (at && world?.exits.find((exit) => exit.kind === "sea" && Math.hypot(exit.arrive.x - at.x, exit.arrive.y - at.y) < reach)) || null;

// Whoever left the game on an island finds the boat back at its jetty: they are there too then.
export function offTheIsland(world, at) {
  if (!world.spots.some((spot) => spot.island && within(at, spot))) return at;
  const jetties = world.exits.filter((exit) => exit.kind === "sea").map((exit) => exit.arrive);
  const far = (jetty) => Math.hypot(jetty.x - at.x, jetty.y - at.y);
  return jetties.length ? jetties.reduce((a, b) => (far(b) < far(a) ? b : a)) : world.spawn;
}

// Driven or sailed into, a way asks by itself; at all the others one gets in on purpose.
export const asksByItself = (exit) => exit.kind === "road" || exit.kind === "sea";

const nameOf = (place) => {
  const label = BIOMES[place]?.label.replace(/^The /, "") ?? place;
  return `the ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
};

// What Space does at a way. Nobody knows what's behind a hidden door before they have been through it.
export function labelOf(exit, found = new Set()) {
  const route = routeOf(exit.route);
  if (route?.hidden && !found.has(exit.route)) return "step through?";
  const verb = (exit.verb ?? route?.verb ?? "Go").toLowerCase();
  return exit.to === "rift" ? `${verb}: the other side` : `${verb} to ${nameOf(exit.to)}`;
}

/**
 * What the owner is on while they travel by a way: a vehicle's kind, or null (on foot, or in the way's own: the ferry, the
 * train, the rocket, the lift). riding: what they're on when they leave.
 */
export function travelsOn(kind, riding = null) {
  if (kind === "road") return riding && goesOn(riding) !== "water" ? riding : "bike"; // on foot they take the bike
  if (kind === "climb") return riding && goesOn(riding) === "land" ? riding : null;
  if (kind === "sea") return riding && goesOn(riding) === "water" ? riding : null;
  return null;
}

// What they still ride at the end of several legs: whatever a train or a ferry can't take stays behind.
export function endsOn(legs, riding = null) {
  let on = riding;
  for (const { route } of legs) on = travelsOn(route.kind, on);
  return on;
}

// Where one comes into a place by a way, on what: { x, y, dir }. By boat it's the water beside the jetty.
export function comesIn(world, routeId, on = null) {
  const exit = world.exits.find((one) => one.route === routeId);
  if (!exit) return null;
  return on && goesOn(on) === "water" ? exit.boat ?? null : exit.arrive;
}

/** The legs from here to there, for somebody who picked it on the map. found: the hidden ways they know. */
export const legsTo = (from, to, found) => pathBetween(from, to, found);
/** The one leg of a way somebody has got into. */
export const legBy = (exit, from) => [{ route: routeOf(exit.route), from, to: exit.to }];

// The hidden ways of a place that come into sight: within `reach` px of what stands there.
export function foundNear(world, at, found, reach = 90) {
  if (!world || !at) return [];
  const hidden = new Set(routesFrom(world.biome).filter(({ route }) => route.hidden && !found.has(route.id)).map(({ route }) => route.id));
  return world.exits.filter((exit) => hidden.has(exit.route) && Math.hypot(exit.arrive.x - at.x, exit.arrive.y - at.y) < reach);
}

/** The place with a name the owner is in, or null. The smallest one wins: the tomb in the woods, not the woods. */
export function spotAt(world, at) {
  let best = null;
  for (const spot of world?.spots ?? []) if (within(at, spot) && (!best || spot.w * spot.h < best.w * best.h)) best = spot;
  return best;
}
