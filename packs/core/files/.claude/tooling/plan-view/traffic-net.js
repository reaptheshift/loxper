// Loxper city: the streets as whoever drives sees them. world.drive (nodes and edges) becomes lanes on the right side of
// each street, crossings where they meet, and the ways through each crossing with what gets in each other's way there. And
// the sea: rounds along the shore for the boats. Geometry only: who drives and how is in traffic.js. Pure: no DOM.

export const STEP = 4; // px between two points of a path
export const LANE = 15; // px from the middle of the road to the middle of a lane
const CLEAR = 23; // px between the middles of two paths that don't touch
const SHORTEST = 40; // px: a street with less than this between its crossings is part of the crossing
const BEND = 105; // px/s²: how hard one takes a bend
const EASE = 80; // px/s²: how gently one slows down for it
const STUB = 110; // px: a dead end shorter than this is a driveway

// ---------------------------------------------------------------- lines

const lengthOf = (points) => {
  let sum = 0;
  for (let k = 1; k < points.length; k += 1) sum += Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
  return sum;
};

/** The same line with a point every `step` px (nearly: it always ends exactly where it ended). */
export function evenly(points, step = STEP) {
  const total = lengthOf(points);
  const n = Math.max(1, Math.round(total / step));
  const out = [[...points[0]]];
  let k = 1;
  let gone = 0;
  for (let i = 1; i < n; i += 1) {
    const goal = (total * i) / n;
    for (;;) {
      const d = Math.hypot(points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]);
      if (gone + d >= goal || k === points.length - 1) {
        const f = d ? (goal - gone) / d : 0;
        out.push([points[k - 1][0] + (points[k][0] - points[k - 1][0]) * f, points[k - 1][1] + (points[k][1] - points[k - 1][1]) * f]);
        break;
      }
      gone += d;
      k += 1;
    }
  }
  out.push([...points.at(-1)]);
  return out;
}

// Corners become curves: every point moves to the middle of its neighbours. The ends stay.
export const rounded = (points, reach) => points.map((p, i) => {
  const r = Math.min(reach, i, points.length - 1 - i);
  let x = 0;
  let y = 0;
  for (let k = i - r; k <= i + r; k += 1) {
    x += points[k][0];
    y += points[k][1];
  }
  return [x / (2 * r + 1), y / (2 * r + 1)];
});

// The same line a little to the right of the way it goes.
const beside = (points, off) => points.map(([x, y], i) => {
  const [ax, ay] = points[Math.max(0, i - 1)];
  const [bx, by] = points[Math.min(points.length - 1, i + 1)];
  const d = Math.hypot(bx - ax, by - ay) || 1;
  return [x - ((by - ay) / d) * off, y + ((bx - ax) / d) * off];
});
// The same for a lane: where a bend is tighter than that, the line would fold back on itself, and that part is left out.
const laneOf = (points) => {
  const line = beside(points, LANE);
  const folds = ([x, y], i) => {
    for (let k = Math.max(0, i - 16); k < Math.min(points.length, i + 17); k += 1) if ((points[k][0] - x) ** 2 + (points[k][1] - y) ** 2 < (LANE * 0.93) ** 2) return true;
    return false;
  };
  return smooth(line.filter((p, i) => i === 0 || i === line.length - 1 || !folds(p, i)), 5);
};
// Rounder and rounder, until nobody has to turn on the spot.
const sharp = (line) => {
  let most = 0;
  for (let i = 2; i < line.length - 2; i += 1) {
    const turn = Math.atan2(line[i + 2][1] - line[i][1], line[i + 2][0] - line[i][0]) - Math.atan2(line[i][1] - line[i - 2][1], line[i][0] - line[i - 2][0]);
    most = Math.max(most, Math.abs(turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2))));
  }
  return most;
};
// Where a line comes back to a place it has just been at, it takes the short way.
const unhooked = (points, near = 9.5) => {
  const line = [...points];
  for (let i = 0; i < line.length - 10; i += 1) for (let j = Math.min(line.length - 1, i + 110); j > i + Math.max(7, near * 0.75); j -= 1) if ((line[i][0] - line[j][0]) ** 2 + (line[i][1] - line[j][1]) ** 2 < near * near) {
    line.splice(i + 1, j - i - 1);
    break;
  }
  return line;
};
const smooth = (points, reach) => {
  let line = rounded(evenly(unhooked(evenly(points))), reach);
  for (let again = 0; again < 8 && sharp(line) > 0.6; again += 1) line = rounded(evenly(line), 4);
  return line;
};
const cut = (points, from, to) => {
  const total = lengthOf(points);
  const a = Math.round((from / total) * (points.length - 1));
  const b = Math.round((1 - to / total) * (points.length - 1));
  return points.slice(a, Math.max(a + 2, b + 1));
};
const closest = (a, b) => {
  let best = Infinity;
  for (const p of a) for (const q of b) best = Math.min(best, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2);
  return Math.sqrt(best);
};

// ---------------------------------------------------------------- the net

/**
 * drive: { nodes: [{ x, y, out }], edges: [{ a, b, width, points, kind }] }; an edge of kind "ring" is driven one way, a to b.
 * → { paths, lanes, crossings, outs }. A path (a lane, or a way through a crossing): { id, n, x, y, step, length, cap (how
 * fast one can be at each point) }.
 * A lane has more: twin (the other way), street, wide, to (the crossing it leads to), from, ways (where one can go on), line
 * (up to where one waits), out/comes (it leaves the world, it comes in there), and a way: { from, to } (lanes), at (its
 * crossing), slot, tight (the radius of its sharpest bend), turns (it goes back where it came from), mouth (how far beyond it
 * one still is in somebody's way).
 * A crossing: { id, x, y, ways, first, last, shift }. first and last[i * ways + j]: from where up to where on way i one is in the way
 * of way j, or -1. When both begin in the same lane, first is where they meet again after they've parted, or -1.
 * When way i joins way j and goes on with it, last is only where it has joined it: from there on one follows the other, and
 * s on way i is s + shift on way j.
 */
export function netOf(drive) {
  const net = { paths: [], lanes: [], crossings: [], outs: [] };
  if (!drive?.edges?.length) return net;
  const { nodes } = drive;
  let streets = drive.edges.map((e) => ({ a: e.a, b: e.b, points: e.points, ring: e.kind === "ring", wide: e.width ?? 48, inner: e.kind === "ring", main: e.kind === "main" || e.kind === "out" }));
  streets = joined(nodes, single(nodes, streets));
  for (const street of streets) {
    street.line = street.ring ? evenly(street.points) : rounded(evenly(unhooked(evenly(street.points), 36)), 8);
    street.length = (street.line.length - 1) * STEP;
  }

  // which nodes are one crossing: those of the roundabout, and those with hardly a street between them
  const group = nodes.map((_, i) => i);
  const root = (i) => {
    let r = i;
    while (group[r] !== r) r = group[r];
    return r;
  };
  for (const street of streets) if (street.inner) group[root(street.a)] = root(street.b);
  let clusters;
  for (let again = true; again; ) {
    again = false;
    clusters = clustersOf(streets, nodes, root);
    for (const cluster of clusters.values()) trim(cluster);
    for (const street of streets) {
      if (street.inner || street.length - street.trimA - street.trimB >= SHORTEST) continue;
      const [a, b] = [clusters.get(root(street.a)), clusters.get(root(street.b))];
      if (a.end || b.end) {
        // a road out may begin right at a crossing; a dead end that short leads nowhere
        if (nodes[street.a].out || nodes[street.b].out) continue;
        street.gone = true;
      } else {
        street.inner = true;
        group[root(street.a)] = root(street.b);
      }
      again = true;
    }
    if (again) streets = streets.filter((street) => !street.gone);
  }

  const path = (points, extra) => {
    const line = evenly(points);
    const n = line.length;
    const length = lengthOf(line);
    const p = { id: net.paths.length, n, x: Float32Array.from(line, (q) => q[0]), y: Float32Array.from(line, (q) => q[1]), step: length / (n - 1), length, cap: null, ...extra };
    p.tight = bends(p);
    net.paths.push(p);
    return p;
  };

  for (const [i, street] of streets.entries()) {
    if (street.inner) continue;
    const room = Math.max(0.2, Math.min(1, (street.length - 30) / Math.max(1, street.trimA + street.trimB)));
    const line = cut(street.line, street.trimA * room, street.trimB * room);
    const [ca, cb] = [clusters.get(root(street.a)), clusters.get(root(street.b))];
    const lane = (points, from, to, start, goal) => {
      const made = path(laneOf(points), { street: i, wide: street.wide, main: street.main, twin: -1, ways: [], line: 0, from: from.id, to: to.id, out: nodes[goal].out ?? null, comes: nodes[start].out ?? null });
      net.lanes.push(made);
      return made;
    };
    const there = lane(line, ca, cb, street.a, street.b);
    const back = lane([...line].reverse(), cb, ca, street.b, street.a);
    there.twin = back.id;
    back.twin = there.id;
    // stub: the middle of the street from where the lane ends up to its node
    const [first, last] = [street.line.findIndex((q) => q === line[0]), street.line.lastIndexOf(line.at(-1))];
    ca.arms.push({ node: street.a, away: there, home: back, line: street.line.slice(0, 40), stub: street.line.slice(0, first + 1).reverse() });
    cb.arms.push({ node: street.b, away: back, home: there, line: street.line.slice(-40), stub: street.line.slice(last) });
    if (nodes[street.a].out) net.outs.push({ route: nodes[street.a].out, comes: there.id, leaves: back.id });
    if (nodes[street.b].out) net.outs.push({ route: nodes[street.b].out, comes: back.id, leaves: there.id });
  }

  for (const cluster of clusters.values()) {
    if (cluster.out || !cluster.arms.length) continue;
    const ways = [];
    const round = cluster.inner.some((street) => street.ring);
    for (const arm of cluster.arms) {
      const lines = [];
      for (const next of cluster.arms) {
        const turns = arm === next;
        if (turns && !round && cluster.arms.length > 1) continue;
        const points = turns && !round ? turning(arm) : through(cluster, arm, next, nodes);
        if (points) lines.push({ points, next, turns, sharp: sharp(evenly(points)) });
      }
      // nobody turns on the spot who can also go another way
      const best = Math.min(...lines.map((line) => line.sharp));
      for (const { points, next, turns, sharp: most } of lines) if (most < 1.8 || most === best) {
        const way = path(points, { from: arm.home.id, to: next.away.id, at: net.crossings.length, slot: ways.length, turns });
        arm.home.ways.push(way.id);
        ways.push(way);
      }
    }
    if (!ways.length) continue;
    const n = ways.length;
    const first = new Float32Array(n * n).fill(-1);
    const last = new Float32Array(n * n).fill(-1);
    const shift = new Float32Array(n * n).fill(NaN);
    for (const a of ways) {
      const beyond = net.paths[a.to];
      for (const b of ways) if (a !== b) {
        const k = a.slot * n + b.slot;
        last[k] = meets(a, b, a.to === b.to || a.from === b.from ? null : beyond);
        if (a.from === b.from) first[k] = comesBack(a, b);
        else if (last[k] >= 0) {
          first[k] = comesNear(a, b);
          const joined = joins(a, b);
          if (joined) [last[k], shift[k]] = joined;
        }
      }
      a.mouth = Math.max(0, ...ways.map((b) => last[a.slot * n + b.slot] - a.length));
    }
    // whoever waits stands back far enough from those who turn past
    for (const arm of cluster.arms) {
      const lane = arm.home;
      lane.to = net.crossings.length;
      let k = lane.n - 1;
      for (const way of ways) if (way.from !== lane.id) for (let i = lane.n - 1; i >= Math.max(0, lane.n - 12); i -= 1) if (near(lane, i, way)) k = Math.min(k, i - 1);
      lane.line = Math.max(lane.length * 0.6, (k / (lane.n - 1)) * lane.length);
    }
    net.crossings.push({ id: net.crossings.length, x: cluster.x, y: cluster.y, ways: ways.map((w) => w.id), first, last, shift });
  }
  for (const p of net.paths) caps(p);
  return net;
}

// A street that runs along another one, all the way or for long, is the same road; it stays only where nothing else leads.
function single(nodes, streets) {
  let list = streets.map((s) => {
    const even = evenly(s.points, 12);
    const [x, y] = [even.map((p) => p[0]), even.map((p) => p[1])];
    return { ...s, even, box: [Math.min(...x) - 38, Math.min(...y) - 38, Math.max(...x) + 38, Math.max(...y) + 38] };
  });
  const leads = (from, to, without) => {
    const seen = new Set([from]);
    for (let grew = true; grew && !seen.has(to); ) {
      grew = false;
      for (const s of list) if (s !== without && seen.has(s.a) !== seen.has(s.b)) {
        seen.add(s.a).add(s.b);
        grew = true;
      }
    }
    return seen.has(to);
  };
  for (const s of [...list].sort((a, b) => a.even.length - b.even.length)) {
    if (s.ring || s.even.length < 7) continue;
    const along = (o, far) => s.even.filter((p) => p[0] > o.box[0] && p[1] > o.box[1] && p[0] < o.box[2] && p[1] < o.box[3] && closest([p], o.even) < far).length;
    if (list.some((o) => o !== s && !o.ring && o.even.length > 1 && (along(o, 38) === s.even.length || along(o, 30) > 14)) && leads(s.a, s.b, s)) list = list.filter((o) => o !== s);
  }
  return list;
}

// Two streets that meet where no other does are one street; short dead ends are left out.
function joined(nodes, streets) {
  let list = streets;
  for (;;) {
    const at = nodes.map(() => []);
    for (const s of list) {
      at[s.a].push(s);
      at[s.b].push(s);
    }
    const lone = (n) => at[n].length === 1 && !nodes[n].out;
    const stub = list.find((s) => !s.ring && (lone(s.a) || lone(s.b)) && lengthOf(s.points) < STUB);
    if (stub) {
      list = list.filter((s) => s !== stub);
      continue;
    }
    const n = at.findIndex((s, i) => s.length === 2 && s[0] !== s[1] && !nodes[i].out && !s[0].ring && !s[1].ring);
    if (n < 0) return list;
    const [p, q] = at[n];
    const first = p.b === n ? p.points : [...p.points].reverse();
    const second = q.a === n ? q.points : [...q.points].reverse();
    const one = { ...p, a: p.b === n ? p.a : p.b, b: q.a === n ? q.b : q.a, points: [...first, ...second.slice(1)], wide: Math.min(p.wide, q.wide), main: p.main && q.main };
    list = [...list.filter((s) => s !== p && s !== q), one];
  }
}

function clustersOf(streets, nodes, root) {
  const clusters = new Map();
  const of = (n) => {
    const r = root(n);
    if (!clusters.has(r)) clusters.set(r, { id: r, x: nodes[r].x, y: nodes[r].y, ends: [], inner: [], arms: [], out: Boolean(nodes[r].out) });
    return clusters.get(r);
  };
  for (const street of streets) {
    if (street.inner) of(street.a).inner.push(street);
    else {
      of(street.a).ends.push({ street, side: "trimA" });
      of(street.b).ends.push({ street, side: "trimB" });
    }
  }
  for (const c of clusters.values()) c.end = c.out || (c.ends.length === 1 && !c.inner.some((s) => s.ring));
  return clusters;
}

// How much of each street belongs to the crossing: up to where nobody who waits on it is in the way of the others.
function trim(cluster) {
  const { ends, inner } = cluster;
  if (cluster.end) {
    for (const { street, side } of ends) street[side] = cluster.out ? 0 : 27;
    return;
  }
  const reach = 45; // points
  const start = ({ street, side }) => {
    const half = side === "trimA" ? street.line : [...street.line].reverse();
    return half.slice(0, Math.min(reach, Math.ceil(half.length * 0.6)));
  };
  const lines = ends.map(start);
  const sides = (line) => [...beside(line, LANE), ...beside(line, -LANE)].filter((_, i) => i % 2 === 0);
  const lanes = lines.map(sides);
  const within = inner.flatMap((street) => (street.ring ? street.line : sides(street.line)));
  ends.forEach(({ street, side }, i) => {
    const line = lines[i];
    const others = [...within, ...lanes.flatMap((lane, j) => (j === i ? [] : lane))];
    let k = line.length - 1;
    const [right, left] = [beside(line, LANE), beside(line, -LANE)];
    while (k > 0 && closest([right[k], left[k]], others) >= CLEAR) k -= 1;
    street[side] = k * STEP + 16;
  });
}

// The heading at one end of a path.
const heading = (p, atEnd) => {
  const [i, j] = atEnd ? [Math.max(0, p.n - 4), p.n - 1] : [0, Math.min(3, p.n - 1)];
  const d = Math.hypot(p.x[j] - p.x[i], p.y[j] - p.y[i]) || 1;
  return [(p.x[j] - p.x[i]) / d, (p.y[j] - p.y[i]) / d];
};
const curve = ([ax, ay], [bx, by], [cx, cy], [dx, dy]) => Array.from({ length: 25 }, (_, k) => {
  const t = k / 24;
  const u = 1 - t;
  return [u * u * u * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t * t * t * dx, u * u * u * ay + 3 * u * u * t * by + 3 * u * t * t * cy + t * t * t * dy];
});

// From one lane into the next one: a bend, or along the little streets and the roundabout inside the crossing.
function through(cluster, arm, next, nodes) {
  const [from, to] = [arm.home, next.away];
  const start = [from.x[from.n - 1], from.y[from.n - 1]];
  const end = [to.x[0], to.y[0]];
  const [ax, ay] = heading(from, true);
  const [bx, by] = heading(to, false);
  const direct = () => {
    const far = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const turn = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / Math.PI;
    const hand = far * (0.34 + 0.2 * turn);
    return curve(start, [start[0] + ax * hand, start[1] + ay * hand], [end[0] - bx * hand, end[1] - by * hand], end);
  };
  if (!cluster.inner.length || (arm.node === next.node && arm !== next)) return direct();
  if (!cluster.inner.some((street) => street.ring)) {
    // one bend instead of two, where that stays on the road
    const line = direct();
    const road = [arm, next, ...cluster.inner].map((street) => street.line);
    if (line.every((p) => road.some((middle) => closest([p], middle) < 19))) return line;
  }
  const parts = inside(cluster, arm.node, next.node, nodes);
  if (!parts) return null;
  // along the middle of the streets, and beside it on the right; the roundabout is as wide as one lane
  const at = parts.findIndex((part) => part.ring);
  const flat = (list) => list.flatMap((part) => part.line);
  const out = [...next.stub].reverse();
  const inLane = (points) => (lengthOf(points) < 2 ? [] : laneOf(rounded(evenly(points), 5)));
  if (at < 0) {
    const line = inLane([...arm.stub, ...flat(parts), ...out]);
    return line.length < 3 ? direct() : smooth([start, ...line.slice(1, -1), end], 3);
  }
  const past = parts.findLastIndex((part) => part.ring) + 1;
  const ring = flat(parts.slice(at, past));
  const before = inLane([...arm.stub, ...flat(parts.slice(0, at))]);
  const after = inLane([...flat(parts.slice(past)), ...out]);
  // one drives into the roundabout ahead of the street's middle, and leaves it before that
  const total = lengthOf(ring);
  const skip = Math.min(26, total * 0.4);
  const line = [start, ...before.slice(1, Math.max(1, before.length - 6)), ...cut(evenly(ring), skip, skip), ...after.slice(Math.min(after.length - 1, 6), -1), end];
  return smooth(smooth(line, 6), 4);
}

// The shortest way from one node of a crossing to another over its own streets; the roundabout goes one way only, and all
// the way round for whoever turns back.
function inside(cluster, from, to, nodes) {
  const best = new Map([[from, 0]]);
  const came = new Map();
  const steps = cluster.inner.flatMap((s) => (s.ring ? [{ a: s.a, b: s.b, line: s.line, length: s.length, ring: true }] : [{ a: s.a, b: s.b, line: s.line, length: s.length }, { a: s.b, b: s.a, line: [...s.line].reverse(), length: s.length }]));
  let first = null;
  if (from === to) {
    first = steps.find((s) => s.ring && s.a === from);
    if (!first) return null;
    best.clear();
    best.set(first.b, first.length);
  }
  for (let again = true; again; ) {
    again = false;
    for (const s of steps) if (best.has(s.a) && best.get(s.a) + s.length < (best.get(s.b) ?? Infinity) - 0.01) {
      best.set(s.b, best.get(s.a) + s.length);
      came.set(s.b, s);
      again = true;
    }
  }
  if (!best.has(to)) return null;
  const parts = [];
  for (let n = to; came.has(n) && parts.length <= steps.length; n = came.get(n).a) {
    parts.unshift(came.get(n));
    if (first && came.get(n).a === first.b) break;
  }
  if (first) parts.unshift(first);
  return parts;
}

// Round at the end of a street that leads nowhere.
function turning(arm) {
  const [from, to] = [arm.home, arm.away];
  const [ax, ay] = heading(from, true);
  const start = [from.x[from.n - 1], from.y[from.n - 1]];
  const end = [to.x[0], to.y[0]];
  const middle = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  const half = [start[0] - middle[0], start[1] - middle[1]];
  const r = Math.hypot(...half);
  return Array.from({ length: 21 }, (_, k) => {
    const a = (k / 20) * Math.PI;
    return [middle[0] + half[0] * Math.cos(a) + ax * r * Math.sin(a), middle[1] + half[1] * Math.cos(a) + ay * r * Math.sin(a)];
  });
}

const near = (a, i, b) => {
  for (let j = 0; j < b.n; j += 2) if ((a.x[i] - b.x[j]) ** 2 + (a.y[i] - b.y[j]) ** 2 < CLEAR * CLEAR) return true;
  return false;
};
// Up to where on way a one is in the way of whoever drives on way b, and also on the first bit of the lane beyond it;
// -1: never.
function meets(a, b, beyond) {
  if (beyond) for (let i = Math.min(12, beyond.n - 1); i > 0; i -= 1) if (near(beyond, i, b)) return a.length + i * beyond.step;
  for (let i = a.n - 1; i >= 0; i -= 2) if (near(a, i, b)) return Math.min(a.length, i * a.step + 4);
  return -1;
}

// From where on; the crossing's length when it's only beyond it.
function comesNear(a, b) {
  for (let i = 0; i < a.n; i += 2) if (near(a, i, b)) return Math.max(0, i - 2) * a.step;
  return a.length;
}

// Way a joins way b and both go on together for a while: [where a has joined, how much further that is on b], or null.
function joins(a, b) {
  const nearest = (i) => {
    let best = 0;
    let far = Infinity;
    for (let j = 0; j < b.n; j += 1) {
      const d = (a.x[i] - b.x[j]) ** 2 + (a.y[i] - b.y[j]) ** 2;
      if (d < far) [far, best] = [d, j];
    }
    return [best, far];
  };
  const beside = (i) => {
    const [best, far] = nearest(i);
    const [i0, i1, j0, j1] = [Math.max(0, i - 2), Math.min(a.n - 1, i + 2), Math.max(0, best - 2), Math.min(b.n - 1, best + 2)];
    const [ax, ay, bx, by] = [a.x[i1] - a.x[i0], a.y[i1] - a.y[i0], b.x[j1] - b.x[j0], b.y[j1] - b.y[j0]];
    return far < 49 && ax * bx + ay * by > 0.85 * Math.hypot(ax, ay) * Math.hypot(bx, by);
  };
  let start = 0;
  while (start < a.n && !(near(a, start, b) && beside(start))) start += 1;
  for (let i = start; i < start + 12; i += 2) if (i >= a.n || !beside(i)) return null;
  // and nowhere else do they come near each other
  const shift = nearest(start)[0] * b.step - start * a.step;
  for (let i = 0; i < a.n; i += 2) {
    const [j, far] = nearest(i);
    if (far < CLEAR * CLEAR && Math.abs(j * b.step - i * a.step - shift) > 48) return null;
  }
  return [start * a.step, shift];
}

// Way b parts from way a, goes round and crosses it once more: where that is on a, or -1.
function comesBack(a, b) {
  let i = 0;
  for (let apart = 0; i < b.n; i += 2) {
    if (!near(b, i, a)) apart += 2;
    else if (apart >= 10) break;
    else apart = 0;
  }
  if (i >= b.n) return -1;
  for (let k = 0; k < a.n; k += 2) for (let j = i; j < b.n; j += 2) if ((a.x[k] - b.x[j]) ** 2 + (a.y[k] - b.y[j]) ** 2 < CLEAR * CLEAR) return Math.max(0, k - 2) * a.step;
  return -1;
}

// The radius of the sharpest bend; how fast one can be at each point is worked out from the same bends.
function bends(p) {
  p.cap = new Float32Array(p.n).fill(999);
  let tight = 999;
  for (let i = 0; i < p.n; i += 1) {
    const [a, c] = [Math.max(0, i - 2), Math.min(p.n - 1, i + 2)];
    if (c - a < 3) continue;
    const b = (a + c) >> 1;
    let turn = Math.atan2(p.y[c] - p.y[b], p.x[c] - p.x[b]) - Math.atan2(p.y[b] - p.y[a], p.x[b] - p.x[a]);
    turn = Math.abs(turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2)));
    if (turn < 0.02) continue;
    const r = (((c - a) / 2) * p.step) / turn;
    tight = Math.min(tight, r);
    p.cap[i] = Math.max(26, Math.sqrt(BEND * r));
  }
  return tight;
}
// Who comes to a bend slows down before it.
function caps(p) {
  for (let i = p.n - 2; i >= 0; i -= 1) p.cap[i] = Math.min(p.cap[i], Math.sqrt(p.cap[i + 1] ** 2 + 2 * EASE * p.step));
}

/** How fast one can be at s, and where that is: { x, y } into `out`. */
export function capAt(p, s) {
  const k = Math.round(s / p.step);
  return p.cap[k < 0 ? 0 : k >= p.n ? p.n - 1 : k];
}
export function pointAt(p, s, out) {
  const at = s / p.step;
  const k = at < 0 ? 0 : at >= p.n - 1 ? p.n - 2 : Math.floor(at);
  const f = at - k; // before its start and past its end it goes straight on
  out.x = p.x[k] + (p.x[k + 1] - p.x[k]) * f;
  out.y = p.y[k] + (p.y[k + 1] - p.y[k]) * f;
  return out;
}

/** The nearest place on a lane to a point: { lane, s, far }. */
export function nearestLane(net, x, y) {
  let best = null;
  for (const lane of net.lanes) for (let k = 0; k < lane.n; k += 2) {
    const far = Math.hypot(lane.x[k] - x, lane.y[k] - y);
    if (!best || far < best.far) best = { lane: lane.id, s: k * lane.step, far };
  }
  return best;
}

// ---------------------------------------------------------------- the sea

/**
 * Rounds for boats: lines that keep the same distance from every shore, jetty and the world's edge, so two of them never
 * come near each other. sea: 1 where a boat can go, one per tile. levels: the distances, in tiles.
 * → [{ path, level }], the longest first
 */
export function seaRounds(sea, tilesW, tilesH, tile, levels) {
  if (!sea?.includes?.(1)) return [];
  const [w, h] = [tilesW, tilesH];
  // how far each tile is from the shore (in tiles, with diagonal steps)
  const far = new Float32Array(w * h);
  for (let i = 0; i < far.length; i += 1) far[i] = sea[i] ? 999 : 0;
  const D = Math.SQRT2;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : far[y * w + x]);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    if (far[i]) far[i] = Math.min(far[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D);
  }
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) {
    const i = y * w + x;
    if (far[i]) far[i] = Math.min(far[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D);
  }
  const rounds = [];
  for (const level of levels) for (const line of contours(far, w, h, level)) {
    let points = evenly(line.map(([x, y]) => [(x + 0.5) * tile, (y + 0.5) * tile]), 8);
    if (points.length < 60) continue;
    // a closed line, made round: every point goes to the middle of its neighbours
    points = points.slice(0, -1);
    for (let again = 0; again < 3; again += 1) points = points.map((_, i) => {
      let [x, y] = [0, 0];
      for (let k = -6; k <= 6; k += 1) {
        const q = points[(i + k + points.length * 2) % points.length];
        x += q[0];
        y += q[1];
      }
      return [x / 13, y / 13];
    });
    points.push([...points[0]]);
    const even = evenly(points, 8);
    const length = lengthOf(even);
    if (length < 420) continue;
    rounds.push({ level, path: { id: -1, n: even.length, x: Float32Array.from(even, (q) => q[0]), y: Float32Array.from(even, (q) => q[1]), step: length / (even.length - 1), length } });
  }
  return rounds.sort((a, b) => b.path.length - a.path.length);
}

// The closed lines where a field has this value (marching squares).
function contours(field, w, h, level) {
  const value = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : field[y * w + x]) - level;
  const next = new Map();
  const spot = new Map();
  const name = (x, y, down) => (y + 1) * 4 * (w + 3) + (x + 1) * 2 + (down ? 1 : 0);
  // a point on the side between two corners
  const point = (x, y, down) => {
    const key = name(x, y, down);
    if (!spot.has(key)) {
      const [a, b] = [value(x, y), down ? value(x, y + 1) : value(x + 1, y)];
      const f = a / (a - b);
      spot.set(key, down ? [x, y + f] : [x + f, y]);
    }
    return key;
  };
  for (let y = -1; y < h; y += 1) for (let x = -1; x < w; x += 1) {
    const [a, b, c, d] = [value(x, y) > 0, value(x + 1, y) > 0, value(x + 1, y + 1) > 0, value(x, y + 1) > 0];
    const code = (a ? 8 : 0) + (b ? 4 : 0) + (c ? 2 : 0) + (d ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const [top, right, bottom, left] = [() => point(x, y, false), () => point(x + 1, y, true), () => point(x, y + 1, false), () => point(x, y, true)];
    // deep water is always on the left of the way it goes
    const lines = { 1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[right, top]], 5: [[left, top], [right, bottom]], 6: [[bottom, top]], 7: [[left, top]], 8: [[top, left]], 9: [[top, bottom]], 10: [[top, right], [bottom, left]], 11: [[top, right]], 12: [[right, left]], 13: [[right, bottom]], 14: [[bottom, left]] }[code];
    for (const [from, to] of lines) next.set(from(), to());
  }
  const out = [];
  while (next.size) {
    const [first] = next.keys();
    const line = [spot.get(first)];
    let k = first;
    while (next.has(k)) {
      const to = next.get(k);
      next.delete(k);
      line.push(spot.get(to));
      k = to;
    }
    if (k === first && line.length > 8) out.push(line);
  }
  return out;
}
