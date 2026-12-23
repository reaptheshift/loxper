// Loxper world: how the places hang together. One world with nine places and the ways between them; every way leaves a
// place on a side of its own and has its own kind of travelling. Data and a little arithmetic: no DOM, no drawing.
// The town and the land put each way where it belongs (land-plan.js), the travelling is in journey.js, the map in the
// window "Where to?" in world-places.js.

import { BIOME_NAMES } from "./city-kit.js";

// Where each place lies on the world's map, from 0 to 1. layer: on the ground, in the sky, under the mountain, or nowhere.
export const PLACES = {
  meadow: { x: 0.27, y: 0.55, layer: "ground" },
  snow: { x: 0.3, y: 0.24, layer: "ground" },
  neon: { x: 0.55, y: 0.5, layer: "ground" },
  rust: { x: 0.82, y: 0.46, layer: "ground" },
  harbor: { x: 0.45, y: 0.84, layer: "ground" },
  sand: { x: 0.8, y: 0.8, layer: "ground" },
  cave: { x: 0.57, y: 0.23, layer: "under" },
  orbit: { x: 0.86, y: 0.12, layer: "sky" },
  rift: { x: 0.09, y: 0.12, layer: "beyond" },
};

// Sides: 0 east, 1 south, 2 west, 3 north (where the way leaves each place).
// kind: road · climb (the mountain path) · sea · rail · rocket · mine (the lift and its cart) · cave (down through the ice)
// · portal. thing: what stands where it begins. verb: what one does there. hidden: the map only shows it once it's found.
export const ROUTES = [
  { id: "highway", kind: "road", name: "The highway", ends: { meadow: 0, neon: 2 }, verb: "Drive" },
  { id: "desert-road", kind: "road", name: "The desert road", ends: { rust: 1, sand: 3 }, verb: "Drive" },
  { id: "mountain-path", kind: "climb", name: "The mountain path", ends: { meadow: 3, snow: 1 }, verb: "Climb", down: "Walk down" },
  { id: "bay", kind: "sea", name: "Across the bay", ends: { meadow: 1, harbor: 2 }, verb: "Sail" },
  { id: "warm-sea", kind: "sea", name: "The warm sea", ends: { harbor: 0, sand: 2 }, verb: "Sail" },
  { id: "night-train", kind: "rail", name: "The night train", ends: { neon: 0, rust: 2 }, verb: "Take the train" },
  { id: "rocket", kind: "rocket", name: "The rocket line", ends: { neon: 3, orbit: 2 }, verb: "Fly" },
  { id: "ice-cave", kind: "cave", name: "The ice cave", ends: { snow: 0, cave: 2 }, verb: "Go down", down: "Climb up" },
  { id: "old-mine", kind: "mine", name: "The old mine", ends: { cave: 0, rust: 3 }, verb: "Take the lift" },
  { id: "mountain-portal", kind: "portal", name: "The hidden door", ends: { snow: 3, rift: 2 }, verb: "Step through", hidden: true },
  { id: "black-stone", kind: "portal", name: "The black stone", ends: { orbit: 0, rift: 0 }, verb: "Step through", hidden: true },
];
export const ROUTE_KINDS = ["road", "climb", "sea", "rail", "rocket", "cave", "mine", "portal"];
export const THING_OF_ROUTE = { road: "roadsign", climb: "trailhead", sea: "pier", rail: "station", rocket: "launch", cave: "cavemouth", mine: "minelift", portal: "portal" };

export const routeOf = (id) => ROUTES.find((route) => route.id === id) ?? null;
export const otherEnd = (route, place) => Object.keys(route.ends).find((end) => end !== place);
/** The ways out of a place: [{ route, to, side }]. */
export const routesFrom = (place) => ROUTES.filter((route) => place in route.ends).map((route) => ({ route, to: otherEnd(route, place), side: route.ends[place] }));
export const routeBetween = (a, b) => ROUTES.find((route) => a in route.ends && b in route.ends && a !== b) ?? null;
/** What the button says: down into the cave, up again. The first end of a way with `down` is its lower or its upper one. */
export const verbOf = (route, from) => (route.down && Object.keys(route.ends)[0] !== from ? route.down : route.verb);

// The side a town's Gate faces: where most people come from.
export const GATE_SIDE = { meadow: 0, neon: 2, rust: 1, sand: 3, snow: 1, harbor: 2, orbit: 2, cave: 2, rift: 2 };

/**
 * The way from one place to another with the fewest changes → [{ route, from, to }], [] when it's the same place. found: the hidden
 * ways (their IDs) the owner knows; the others are left out, unless there's no other way there.
 */
export function pathBetween(from, to, found = null) {
  const open = (route) => !route.hidden || !found || found.has(route.id);
  const search = (allowed) => {
    const before = new Map([[from, null]]);
    let edge = [from];
    while (edge.length && !before.has(to)) {
      const next = [];
      for (const place of edge) for (const { route, to: there } of routesFrom(place)) {
        if (before.has(there) || !allowed(route)) continue;
        before.set(there, { route, from: place, to: there });
        next.push(there);
      }
      edge = next;
    }
    if (!before.has(to)) return null;
    const legs = [];
    for (let leg = before.get(to); leg; leg = before.get(leg.from)) legs.unshift(leg);
    return legs;
  };
  return search(open) ?? search(() => true) ?? [];
}

export const isPlace = (name) => BIOME_NAMES.includes(name);
