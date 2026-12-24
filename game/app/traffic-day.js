// Loxper city: who drives when. Each place has its own day: the fishers' lorries roll at four, the foundry's buses at the
// change of shift, in the desert everybody rests at noon and the caravans walk by night, and the neon city never sleeps.
// traffic.js asks it how many of each kind there should be at this hour. Pure.

import { NIGHT_KINDS } from "./traffic-art.js";

// A line through [hour, how much], once round the clock; it may start at any hour.
export function curveAt(line, hour) {
  const since = (at) => (((hour - at) % 24) + 24) % 24;
  let k = 0;
  for (let i = 1; i < line.length; i += 1) if (since(line[i][0]) < since(line[k][0])) k = i;
  const [a, b] = [line[k], line[(k + 1) % line.length]];
  const span = (((b[0] - a[0]) % 24) + 24) % 24 || 24;
  return a[1] + ((b[1] - a[1]) * since(a[0])) / span;
}

// How busy the streets are, against an ordinary day without a clock (1).
const BUSY = {
  meadow: [[0, 0.3], [4, 0.24], [5.5, 0.4], [7, 0.9], [8, 1.15], [9.5, 0.95], [12, 1], [15.5, 1], [17, 1.2], [18.5, 0.9], [20, 0.55], [21.5, 0.45], [23, 0.36]],
  sand: [[0, 0.4], [3, 0.3], [5, 0.5], [6.5, 1.1], [10, 1.1], [12.5, 0.8], [13.5, 0.3], [15.5, 0.3], [16.5, 0.9], [19, 1.25], [22, 1], [23.5, 0.45]],
  snow: [[0, 0.34], [5, 0.34], [6.5, 0.6], [8, 1.1], [10, 1], [14, 1], [16, 1.15], [17.5, 0.7], [20, 0.5], [22.5, 0.38]],
  neon: [[0, 0.95], [2, 0.8], [4, 0.5], [5, 0.42], [6.5, 0.75], [8, 1.1], [10, 0.95], [14, 0.9], [17, 1.12], [19, 1], [21, 1.05]],
  rust: [[0, 0.5], [4.5, 0.4], [5.5, 1.1], [6.3, 1.15], [7.5, 0.85], [13.3, 0.85], [14, 1.2], [15, 0.85], [17.5, 0.95], [20, 0.7], [21.5, 1.05], [22.3, 1.05], [23.2, 0.6]],
  harbor: [[0, 0.32], [3, 0.32], [4, 0.7], [5, 1.1], [7, 1.15], [9, 1], [13, 0.95], [17, 1.1], [19, 0.75], [21, 0.55], [23, 0.4]],
  orbit: [[0, 0.35], [5, 0.35], [7, 1], [8, 1.15], [12, 1], [16, 1], [17.5, 1.15], [19, 0.7], [21, 0.45]],
  cave: [[0, 0.35], [5, 0.35], [6.6, 1.1], [12, 1], [17, 1], [18.4, 1.15], [20, 0.7], [21.5, 0.4]],
  rift: [[0, 0.7], [5, 0.7], [7, 1], [16, 1], [18, 1.15], [21, 0.9]],
};
/** How much drives in a place at this hour, against an ordinary day. */
export const busyAt = (biome, hour) => curveAt(BUSY[biome] ?? BUSY.meadow, hour);

// When a kind is about, against its usual number; whoever isn't listed is just as likely at any hour.
const WHEN = {
  meadow: {
    bus: [[5, 0], [5.6, 1], [22, 1], [22.6, 0]],
    van: [[3.5, 0.3], [4.6, 2], [8, 1.4], [10, 1], [19, 0.6], [22, 0.1]], // bread and post go early
    truck: [[4, 0.4], [6, 1.2], [17, 1], [20, 0.3]],
    tractor: [[4.6, 0], [5.4, 1.4], [9, 1], [18, 1.2], [21, 0]],
    cart: [[5.4, 0], [6.4, 1], [18.5, 1], [20.5, 0]],
    bike: [[0, 0.6], [6, 1], [20, 1], [22, 0.7]],
  },
  sand: {
    bus: [[5, 0], [5.5, 1], [20.4, 1], [21.2, 0]],
    truck: [[3, 0.8], [5, 1.6], [10, 1], [13, 0.4], [16, 0.8], [22, 1]],
    cart: [[4.6, 0], [5.6, 1], [13, 0.6], [16, 0.7], [18, 1.4], [22.4, 1], [23.4, 0]],
    camels: [[0, 2.4], [5, 2.4], [8, 1], [12, 0.4], [17, 0.8], [20, 2]], // they walk while it's cool
  },
  snow: {
    bus: [[6, 0], [6.5, 1], [21, 1], [21.6, 0]],
    sleigh: [[6, 0], [8, 1], [15, 1.3], [20, 1.2], [22, 0.6], [23, 0]],
    plow: [[2, 1], [4, 2.4], [8.4, 2.4], [10, 0.8], [20, 0.5]],
    bike: [[5, 0.4], [8, 1], [17, 1], [20, 0.4]],
  },
  neon: {
    bus: [[5, 0], [5.6, 1], [23, 1], [0, 0]],
    tram: [[0.4, 1], [1.4, 0.25], [4.4, 0.25], [5.4, 1]],
    taxi: [[0, 2], [4, 1.8], [7, 1], [17, 1], [20, 1.8]],
    van: [[3, 0.5], [4.4, 2], [8, 1.3], [16, 1], [21, 0.4]],
  },
  rust: {
    // everybody to the gate and home again, three times a day
    bus: [[0, 0.2], [4.8, 0.5], [5.4, 2.4], [6.4, 2.4], [7.2, 0.8], [13.2, 0.8], [13.6, 2.4], [14.5, 2.4], [15.2, 0.8], [21.1, 0.6], [21.6, 2.4], [22.4, 2.4], [23.1, 0.2]],
    truck: [[0, 1.5], [6, 1], [20, 1], [22, 1.4]], // the slag is carried off all night
    car: [[0, 0.4], [4.6, 0.6], [5.6, 1.2], [21, 0.8], [22.4, 1.2], [23.4, 0.4]],
    tractor: [[0, 0.4], [6, 1], [19, 0.8], [22, 0.4]],
  },
  harbor: {
    bus: [[4.4, 0], [5, 1], [21.8, 1], [22.4, 0]],
    truck: [[3, 0.6], [4.2, 2], [8, 1.5], [12, 1], [18, 0.7], [20, 0.3]], // the fish has to be in town by breakfast
    trike: [[3.4, 0], [4.2, 1.8], [9, 1.2], [18, 1], [20.4, 0.2], [21.4, 0]],
    forklift: [[3.4, 0], [4.2, 2], [9, 1.2], [18, 0.8], [20, 0]],
  },
  orbit: {
    bus: [[5.6, 0.3], [6.4, 1], [20.6, 1], [21.4, 0.3]],
    car: [[5, 0.6], [7, 1], [18, 1], [21, 0.6]],
  },
  cave: {
    bus: [[5.8, 0], [6.4, 1], [20.6, 1], [21.4, 0]],
    carts: [[5.4, 0.4], [6.5, 1.4], [18.4, 1.2], [19.6, 0.5], [22, 0.4]],
  },
  rift: {
    ray: [[0, 1.6], [6, 1.4], [9, 0.9], [17, 1], [20, 1.6]],
    loop: [[0, 0.7], [7, 1], [18, 1], [21, 0.7]],
    bus: [[4, 0.6], [7, 1], [21, 1]],
  },
};
// Who only drives at night: how many in an ordinary place, and when.
const NIGHT = {
  meadow: { nightbus: [1.5, [[21.6, 0], [22.3, 1], [4.8, 1], [5.4, 0]]], milk: [2, [[3.4, 0], [4, 1], [7.2, 1], [8, 0]]] },
  sand: { lantern: [2.6, [[17.6, 0], [18.4, 1], [0.6, 1], [1.4, 0]]] },
  snow: { sweeper: [2, [[17.2, 0], [18, 1], [5.4, 1], [6.2, 0]]], milk: [1.6, [[4.4, 0], [5.2, 1], [8.4, 1], [9.2, 0]]] },
  neon: { nightbus: [5, [[22.4, 0], [23.2, 1], [5, 1], [5.6, 0]]], sweeper: [5, [[1.4, 0], [2.4, 1], [5.8, 1], [6.6, 0]]] },
  rust: { sweeper: [2, [[22.4, 0], [23, 1], [4.2, 1], [4.8, 0]]] },
  harbor: { nightbus: [1.6, [[21.8, 0], [22.5, 1], [4.2, 1], [4.8, 0]]], sweeper: [2, [[20.2, 0], [21, 1], [3.2, 1], [3.8, 0]]] },
  orbit: { sweeper: [2, [[19.2, 0], [20, 1], [5.4, 1], [6.2, 0]]] },
  cave: { lantern: [3, [[18.6, 0], [19.4, 1], [6, 1], [6.8, 0]]] },
  rift: { moon: [3.6, [[17.4, 0], [18.4, 1], [5, 1], [6.2, 0]]] },
};

/**
 * How many of each kind there should be at this hour: { kinds: { kind: number }, most }.
 * usual: how many of each on an ordinary day, in proportion · most: how many in all then · scale: how big this place is.
 */
export function drivingAt(biome, hour, { usual, most, scale = 1 }) {
  const kinds = {};
  let night = 0;
  for (const kind of NIGHT_KINDS[biome] ?? []) {
    const [many, when] = NIGHT[biome][kind];
    const n = many * scale * curveAt(when, hour);
    if (n > 0.3) night += kinds[kind] = n;
  }
  // the others share what's left, by who is up at this hour
  let sum = 0;
  const share = {};
  for (const [kind, n] of Object.entries(usual)) {
    const when = WHEN[biome]?.[kind];
    const part = n * (when ? curveAt(when, hour) : 1);
    if (part > n * 0.04) sum += share[kind] = part;
  }
  const left = Math.max(1, most * busyAt(biome, hour) - night * 0.6);
  for (const [kind, part] of Object.entries(share)) kinds[kind] = (part / sum) * left;
  return { kinds, most: Math.max(2, Math.round(left + night)) };
}

// Over the roofs: how much of what can fly there does.
const FLOWN = {
  neon: [[0, 1], [3, 0.6], [5, 0.4], [7.5, 1], [21, 1]],
  orbit: [[0, 0.4], [5, 0.4], [7, 1], [19, 1], [21, 0.5]],
  rift: [[0, 1], [6, 1], [9, 0.6], [16, 0.6], [19, 1]], // the jellies come out when it gets dark
};
export const flownAt = (biome, hour) => (FLOWN[biome] ? curveAt(FLOWN[biome], hour) : 1);

// When a boat lies still with its lamp lit: [from, to]. Whoever fishes far out stays there all night.
const RESTS = {
  meadow: { sailing: [20.6, 6.4], fishing: [21.4, 4.6], ferry: [22.6, 5.6] },
  harbor: { sailing: [20.8, 6.6], fishing: [19.8, 4], ferry: [23.4, 4.8] },
  sand: { sailing: [21, 5.6], fishing: [21.6, 4.2] },
};
export function restsAt(biome, kind, far, hour, id = 0) {
  const span = RESTS[biome]?.[kind];
  if (!span || (far && kind === "fishing")) return false;
  const h = (((hour - ((id % 7) - 3) * 0.12) % 24) + 24) % 24; // not all in the same moment
  return h >= span[0] || h < span[1];
}
