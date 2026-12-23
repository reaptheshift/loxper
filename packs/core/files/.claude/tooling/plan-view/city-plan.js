// Loxper city: the layout of a place, the town and the land around it. Pure and deterministic: the same plan, seed and
// environment always give the same place.
//
// How a town grows here (like a real one, from the middle out):
//   1. the project's site on its square (on a visit an open plot), then the water or the rail line this environment has
//   2. the entrance square with the Gate, the roundabout before it and the road out of town, then the four archive
//      buildings and the depot at their own addresses
//   3. one district per milestone. A district grows its lanes one by one (each a small street or court with its
//      workshops), sets each where it fits best and joins it to the streets that are already there
//   4. the main streets across the whole town and round about it (city-streets.js); squares, markets, parks and what else
//      the place is known for beside them; the small streets that cut the rest into blocks
//   5. houses with their yards along every street (city-homes.js), street furniture, trees
//   6. the land around it with the ways to the other places (land-plan.js)
// Everything a district is made of is seeded by its milestone's ID, so a plan that grows keeps the city people know.
//
// Places are counted in tiles from the site's top left corner (0, 0) until the very end, when the finished world is cut
// out and moved to its own corner (city-cut.js).

import { TILE, SURFACE, THING_SIZES, PROPS, RIDES, SIGHTS } from "./city-kit.js";
import { GATE_SIDE } from "./world-map.js";
import { hashString, noise } from "./world-art.js";
import { BUILT, Board, DIRS, DRESS, FLOOR, FREE, HIDES_NOTHING, KEEP, LINE, LOT_T, SITE_H, SITE_W, SIZES, WAY, WET, YARD, blob, building, covers, dice, dress, findPlace, findWay, footOf, joinNet, nearness, pave, piece, prop, putProp, putThing, scatter, setDown, smooth, swept, tilesOf, unite } from "./city-board.js";
import { closeGaps, homeOf, homesPiece, layHomes } from "./city-homes.js";
import { joinStreets, layLanes, layMainStreets } from "./city-streets.js";
import { landFrame, layLand } from "./land-plan.js";
import { cutOut } from "./city-cut.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, ALLEY, BRIDGE, CROSSING, EDGE, RAIL, CLIFF, FIELD } = SURFACE;

// ---------------------------------------------------------------- what makes each place a different town

// size: the built-up part, in tiles · wander: how far a street strays from the straight way · turn: what a corner costs
// it · lanes: which shapes the task streets take · jog: lanes sway tile by tile (soft) or step aside (hard) · centre: what
// stands around the site and along the main streets · green: trees in the open · water: the big thing the town is built
// around · places: what else is there, in the order it finds room · grid: the main streets (rim: how far from the town's
// edge the round lies; cols, rows: tiles between two of them; band: how far one strays) and the small ones (deep: tiles
// between two; sway; across: tiles between two alleys; skip: how often a block stays open).
export const STYLES = {
  meadow: {
    name: "meadow", size: [182, 118],
    main: 3, side: 2, wander: 13, turn: 10, jog: "soft", lanes: { street: 4, bend: 3, court: 3 }, wide: 0.25, gaps: [1, 3], setback: [0, 0, 1, 1, 2], laneGap: 3,
    centre: { house: 3, shop: 5, hall: 1, block: 2, tower: 0.3 }, green: 0.3, court: PLAZA, middle: ["tree", "bigtree", "fountain"], water: "river",
    grid: { rim: 13, round: 0.72, rough: 15, scale: 34, cols: [34, 46], rows: [28, 36], tee: 0.4, wander: 6, turn: 5, narrow: 0.5, deep: [9, 11], sway: 1.8, across: [16, 27], broad: 0.35, skip: 0.05, up: 14, beyond: 0.36 },
    places: ["market", "sight:chapel", "park", "landmark", "plaza", "allotments", "park", "playground", "field", "allotments", "park", "field"],
  },
  sand: {
    name: "sand", size: [176, 116],
    main: 3, side: 2, wander: 20, turn: 3, jog: "soft", lanes: { court: 5, bend: 3, street: 2 }, wide: 0.1, gaps: [1, 2], setback: [0, 0, 1], laneGap: 3,
    centre: { house: 3.4, shop: 5, hall: 1, block: 2.6, tower: 0.7 }, green: 0.07, court: PLAZA, middle: ["tree", "fountain", "tree"], water: "oasis",
    grid: { rim: 11, round: 0.86, rough: 17, scale: 26, cols: [30, 42], rows: [25, 33], tee: 0.5, wander: 10, turn: 2, narrow: 0.6, walk: 0, deep: [7, 8], sway: 2.6, across: [9, 16], broad: 0.1, skip: 0.02, alley: ALLEY, up: 26, beyond: 0.42 },
    places: ["market", "landmark", "market", "park", "market", "plaza", "sight:idol", "park", "landmark", "market"],
  },
  snow: {
    name: "snow", size: [172, 122],
    main: 3, side: 2, wander: 18, turn: 6, jog: "soft", lanes: { street: 3, bend: 4, court: 3 }, wide: 0.1, gaps: [2, 4], setback: [0, 1, 1, 2], laneGap: 4,
    centre: { house: 4, shop: 4, hall: 1.2, block: 1.6, tower: 0.4 }, green: 0.42, court: PLAZA, middle: ["bigtree", "tree", "statue"], water: "lake",
    grid: { rim: 14, round: 0.94, rough: 26, scale: 30, cols: [48, 64], rows: [34, 46], tee: 0.6, wander: 12, turn: 3, narrow: 0.6, deep: [10, 13], sway: 3.4, across: [24, 36], broad: 0.1, skip: 0.14, up: 6, beyond: 0.3 },
    places: ["market", "sight:chapel", "landmark", "park", "woods", "playground", "woods", "park", "woods", "woods"],
  },
  neon: {
    name: "neon", size: [218, 144],
    main: 4, side: 3, wander: 3, turn: 34, jog: "hard", lanes: { street: 4, bend: 4, court: 2 }, wide: 0.5, gaps: [1, 2], setback: [0, 0, 0, 1], laneGap: 3,
    centre: { shop: 2, tower: 4, block: 4, mega: 2.4 }, green: 0.05, pavements: true, court: PLAZA, middle: ["statue", "tree", "fountain"], water: "canal",
    grid: { rim: 12, rough: 9, scale: 44, hold: 0.5, cols: [28, 40], rows: [24, 31], tee: 0.4, wander: 0, turn: 60, narrow: 0.12, deep: [9, 12], sway: 0, across: [13, 22], broad: 0.8, skip: 0, up: 10, beyond: 0.62 },
    places: ["sight:holo", "market", "sight:arcade", "sight:ferris", "plaza", "sight:shrine", "landmark", "market", "park", "sight:tramstop", "sight:serverfarm", "plaza", "sight:shrine", "park", "market", "sight:tramstop"],
  },
  rust: {
    name: "rust", size: [180, 124],
    main: 3, side: 2, wander: 5, turn: 26, jog: "hard", lanes: { street: 5, court: 3, bend: 2 }, wide: 0.6, gaps: [1, 3], setback: [0, 1, 1], laneGap: 3,
    centre: { shop: 4, hall: 3, block: 4, tower: 0.6 }, green: 0.08, court: ALLEY, middle: ["statue", "crates", "tree"], water: "rail",
    grid: { rim: 12, round: 0.1, rough: 8, scale: 40, hold: 0.6, cols: [38, 52], rows: [26, 34], tee: 0.4, wander: 0, turn: 44, narrow: 0.4, deep: [7, 8], sway: 0, across: [18, 30], broad: 0.5, skip: 0.03, up: 6, beyond: 0.5 },
    places: ["market", "sight:furnace", "store", "landmark", "sight:tanks", "store", "park", "sight:gantry", "playground", "pond", "sight:tanks", "store"],
  },
  harbor: {
    name: "harbor", size: [186, 118],
    main: 4, side: 2, wander: 6, turn: 22, jog: "hard", lanes: { street: 4, bend: 3, court: 3 }, wide: 0.4, gaps: [1, 2], setback: [0, 0, 1], laneGap: 3,
    centre: { shop: 5, house: 2, hall: 2, block: 3.4, tower: 0.4 }, green: 0.1, pavements: true, court: PLAZA, middle: ["fountain", "tree", "statue"], water: "coast",
    grid: { rim: 12, round: 0.3, rough: 9, scale: 38, hold: 0.7, cols: [30, 40], rows: [25, 32], tee: 0.45, wander: 0, turn: 32, narrow: 0.4, deep: [8, 9], sway: 0, across: [16, 26], broad: 0.45, skip: 0.02, up: 10, beyond: 0.45 },
    places: ["market", "sight:containers", "store", "plaza", "landmark", "market", "park", "sight:tanks", "store", "sight:containers", "playground", "park"],
  },
  orbit: {
    name: "orbit", size: [180, 118],
    main: 3, side: 2, wander: 1, turn: 44, jog: "hard", lanes: { court: 6, street: 2, bend: 2 }, wide: 0.5, gaps: [2, 3], setback: [0, 0, 1], laneGap: 4,
    centre: { hall: 2.4, house: 3, shop: 1, block: 2.4, tower: 1.5 }, green: 0.02, court: PLAZA, middle: ["fountain", "statue", "tree"], water: "craters",
    grid: { pattern: "rings", curved: true, rim: 13, round: 1, rough: 0, wander: 0, turn: 6, narrow: 0.4, rings: 14, deep: [8, 9], sway: 0, across: [18, 28], skip: 0.08, beyond: 0.34 },
    places: ["dome", "sight:greenhouse", "landmark", "dome", "store", "dome", "sight:greenhouse", "dome", "crater", "store", "crater"],
  },
  cave: {
    name: "cave", size: [174, 116],
    main: 3, side: 2, wander: 14, turn: 8, jog: "soft", lanes: { court: 4, bend: 4, street: 3 }, wide: 0.2, gaps: [1, 3], setback: [0, 0, 1], laneGap: 3,
    centre: { house: 4, shop: 4, hall: 1.4, block: 2.6, tower: 0.7 }, green: 0.12, court: PLAZA, middle: ["fountain", "statue", "tree"], water: "stream",
    grid: { pattern: "terraces", rim: 12, round: 0.9, rough: 13, scale: 28, wander: 6, turn: 4, narrow: 0.5, deep: [7, 8], sway: 1.4, bow: 9, across: [13, 22], broad: 0.15, skip: 0.04, up: 5, beyond: 0.36 },
    places: ["market", "sight:bigcrystal", "plaza", "sight:giantshroom", "landmark", "park", "market", "sight:giantshroom", "store", "park"],
  },
  rift: {
    name: "rift", size: [180, 120],
    main: 3, side: 2, wander: 10, turn: 6, jog: "soft", lanes: { court: 5, bend: 5, street: 1 }, wide: 0.3, gaps: [1, 4], setback: [0, 1, 1, 2], laneGap: 4,
    centre: { house: 3.4, shop: 3, tower: 1.8, hall: 1, block: 2 }, green: 0.16, court: PLAZA, middle: ["fountain", "statue", "bigtree"], water: "void",
    grid: { pattern: "spiral", rim: 13, round: 1, rough: 9, scale: 40, wander: 6, turn: 4, narrow: 0.5, rings: 12, deep: [9, 12], sway: 3, across: [18, 30], skip: 0.22, beyond: 0.28 },
    places: ["sight:clockface", "market", "sight:eye", "plaza", "sight:stairs", "landmark", "sight:mirror", "park", "sight:arch", "crater", "park", "crater"],
  },
};

// ---------------------------------------------------------------- a lane: one street or court with its workshops

const LANE_SPAN = 38;

// Walks a street from its mouth and sets workshops along it as it goes, until all have a place. In this view every
// front faces south, so a workshop stands north of a street that runs across, or on either side of one that runs up or
// down (its open sides and its front are what people use).
function growLane(seed, key, count, heading, style, { plain = false } = {}) {
  const own = dice(seed, key);
  const shape = plain ? "street" : count === 1 ? "bend" : own.weighted(style.lanes);
  const width = own.chance(style.wide) ? 3 : 2;
  const floor = own.chance(0.5) ? ROAD : ALLEY;
  const d = dice(seed, key, heading, plain);
  const board = new Board(-LANE_SPAN, -LANE_SPAN, LANE_SPAN * 2, LANE_SPAN * 2);
  let x = 0;
  let y = 0;
  let dir = heading;
  const way = [];
  const lots = [];
  const visit = () => {
    board.each(x, y, width, width, (i) => {
      if (board.occ[i] === FLOOR) return;
      board.occ[i] = WAY;
      board.surf[i] = floor;
    });
    way.push([x, y]);
  };
  const roadFits = (px, py) => board.every(px, py, width, width, (occ) => occ !== BUILT);
  visit();

  // the sign at its mouth: a post beside the first tiles
  const signSpots = heading % 2 ? [[-2, heading === 3 ? -1 : 1], [width, heading === 3 ? -1 : 1]] : [[heading === 0 ? 0 : width - 2, -2]];
  const [sx, sy] = d.pick(signSpots);
  board.fill(sx, sy, 2, 2, null, BUILT);
  board.keep(sx, sy + 2, 2, 1);
  const sign = { x: sx, y: sy };

  const setLot = (lx, ly) => {
    // one tile of air on every side; a workshop below another one leaves its front (KEEP) open
    if (!board.every(lx, ly, LOT_T, LOT_T, (occ) => occ === FREE) || !board.every(lx - 1, ly - 1, LOT_T + 2, LOT_T + 2, (occ) => occ !== BUILT)) return false;
    board.fill(lx, ly, LOT_T, LOT_T, SURFACE.LOT, BUILT);
    board.keep(lx, ly + LOT_T, LOT_T, 1);
    lots.push({ x: lx, y: ly });
    return true;
  };
  const forecourt = (px, py, w, h) => board.each(px, py, w, h, (i) => {
    if (board.occ[i] !== FREE && board.occ[i] !== KEEP) return;
    board.occ[i] = WAY;
    board.surf[i] = ALLEY;
  });
  // one workshop beside the street here, on the given side, set back a little or not
  const lotBeside = (side) => {
    const back = d.pick(style.setback);
    if (dir % 2) {
      const lx = side < 0 ? x - LOT_T - back : x + width + back;
      const ly = dir === 3 ? y - 2 : y + width - LOT_T;
      if (!board.every(side < 0 ? lx + LOT_T : x + width, ly, Math.max(1, back), LOT_T, (occ) => occ !== BUILT) || !setLot(lx, ly)) return false;
      if (back) forecourt(side < 0 ? lx + LOT_T : x + width, ly + 2, back, 2);
      return true;
    }
    const lx = dir === 0 ? x + width - LOT_T : x;
    const ly = y - LOT_T - back;
    if (!board.every(lx, y, LOT_T, 1, (occ) => occ === WAY || occ === FLOOR) || !setLot(lx, ly)) return false;
    if (back) forecourt(lx, ly + LOT_T, LOT_T, back);
    return true;
  };

  const inCourt = shape === "court" ? Math.min(count, d.int(2, 4)) : 0;
  let along = count - inCourt;
  const turnAt = shape === "bend" ? Math.max(1, Math.round(along * (0.3 + d.next() * 0.4))) : Infinity;
  let turned = false;
  const next = { [-1]: d.int(2, 3), 1: d.int(2, 5) };
  let sway = d.int(3, 6);
  const maxSteps = LANE_SPAN - 8;
  let courtBox = null;
  let middle = null;

  const go = () => {
    const [dx, dy] = DIRS[dir];
    if (roadFits(x + dx, y + dy)) {
      x += dx;
      y += dy;
      visit();
      return true;
    }
    for (const side of d.shuffle([-1, 1])) {
      if (!roadFits(x + dy * side, y + dx * side) || !roadFits(x + dy * side + dx, y + dx * side + dy)) continue;
      x += dy * side;
      y += dx * side;
      visit();
      return true;
    }
    return false;
  };
  const walkOn = (target) => {
    let step = 0;
    while (lots.length < target && step < maxSteps * 2) {
      step += 1;
      if (!go()) break;
      if (Math.abs(x) > maxSteps || Math.abs(y) > maxSteps) break;
      for (const side of d.shuffle([-1, 1])) {
        if (lots.length >= target || next[side] > step || (dir % 2 === 0 && side > 0)) continue;
        if (lotBeside(side)) next[side] = step + LOT_T + d.int(...style.gaps);
      }
      if (!turned && lots.length >= turnAt) {
        const ways = d.shuffle([(dir + 1) % 4, (dir + 3) % 4]).filter((nd) => {
          const [dx, dy] = DIRS[nd];
          for (let k = 1; k <= 7; k += 1) if (!roadFits(x + dx * k, y + dy * k)) return false;
          return true;
        });
        if (ways.length) {
          dir = ways[0];
          turned = true;
          next[-1] = step + d.int(2, 3);
          next[1] = step + d.int(2, 4);
        }
      } else if (!plain && step >= sway) {
        // a street is never quite straight
        const side = d.pick([-1, 1]);
        const far = style.jog === "hard" ? d.int(2, 3) : 1;
        const [dx, dy] = DIRS[dir];
        let moved = 0;
        while (moved < far && roadFits(x + dy * side, y + dx * side)) {
          x += dy * side;
          y += dx * side;
          visit();
          moved += 1;
        }
        sway = step + (style.jog === "hard" ? d.int(6, 10) : d.int(2, 5));
      }
    }
  };
  if (along) walkOn(along);
  if (inCourt) {
    // a small yard at the end of the street, its workshops around it and something in the middle
    const cw = d.int(6, 8);
    const ch = d.int(5, 7);
    for (let tries = 0; tries < 14 && !courtBox; tries += 1) {
      const shift = d.int(-1, 1);
      const cx = dir === 0 ? x + width : dir === 2 ? x - cw : x + (width >> 1) - (cw >> 1) + shift;
      const cy = dir === 1 ? y + width : dir === 3 ? y - ch : y + (width >> 1) - (ch >> 1) + shift;
      const room = dir === 3 || dir % 2 === 0 ? 5 : 0;
      if (tries >= 1 && board.every(cx - 5, cy - room, cw + 10, ch + room, (occ) => occ !== BUILT)) courtBox = { x: cx, y: cy, w: cw, h: ch };
      else if (!go()) break;
    }
    if (courtBox) {
      const c = courtBox;
      board.fill(c.x, c.y, c.w, c.h, style.court, FLOOR);
      // rounded corners: a yard, not a box
      for (const [px, py] of [[c.x, c.y], [c.x + c.w - 1, c.y], [c.x, c.y + c.h - 1], [c.x + c.w - 1, c.y + c.h - 1]]) if (d.chance(0.6) && board.every(px - 1, py - 1, 3, 3, (occ) => occ !== WAY)) board.fill(px, py, 1, 1, GROUND, FREE);
      const mx = c.x + (c.w >> 1);
      const my = c.y + (c.h >> 1);
      middle = { x: mx, y: my };
      const spots = [];
      for (let lx = c.x - 2; lx <= c.x + c.w - 2; lx += 1) spots.push([lx, c.y - LOT_T - d.pick([0, 0, 1]), "n"]);
      for (let ly = c.y - 2; ly <= c.y + c.h - LOT_T; ly += 1) spots.push([c.x - LOT_T - d.pick([0, 0, 1]), ly, "w"], [c.x + c.w + d.pick([0, 0, 1]), ly, "e"]);
      for (const [lx, ly, side] of d.shuffle(spots)) {
        if (lots.length >= count) break;
        if (!setLot(lx, ly)) continue;
        if (side === "n") forecourt(lx, ly + LOT_T, LOT_T, c.y - ly - LOT_T);
        else if (side === "w") forecourt(lx + LOT_T, ly + 2, c.x - lx - LOT_T, 2);
        else forecourt(c.x + c.w, ly + 2, lx - c.x - c.w, 2);
      }
    }
  }
  if (lots.length < count && !plain) {
    // whatever has no place yet goes further along
    along = count;
    turned = true;
    walkOn(count);
  }
  if (lots.length < count) return growLane(seed, `${key}+`, count, 3, style, { plain: true });
  const [dx, dy] = DIRS[dir];
  if (!courtBox) for (let k = d.int(0, 2); k > 0 && roadFits(x + dx, y + dy); k -= 1) {
    x += dx;
    y += dy;
    visit();
  }
  if (middle) {
    const kind = d.pick(style.middle.filter((k) => footOf(k).w <= 2 && footOf(k).h === 1));
    const foot = footOf(kind);
    board.fill(middle.x, middle.y, foot.w, foot.h, null, BUILT);
    putProp(board, kind, middle.x, middle.y, d);
  }
  // the yard may have taken the open row before a sign or a workshop: it stays open
  board.keep(sx, sy + 2, 2, 1);
  for (const lot of lots) board.keep(lot.x, lot.y + LOT_T, LOT_T, 1);
  board.streets.push({ kind: "lane", width, way });
  return piece(board, [{ x: 0, y: 0 }], { width, lots, sign, tail: courtBox ? null : { x, y, dir }, floor });
}

// ---------------------------------------------------------------- a district: one milestone's quarter

const byWaveThenId = (a, b) => (a.wave ?? 1) - (b.wave ?? 1) || String(a.id).localeCompare(String(b.id), "en", { numeric: true });

// A long lane is cut into streets of a handful of workshops; a street's length never changes when the lane gets more.
function streetsOf(seed, lane, count) {
  const d = dice(seed, lane.key, "streets");
  const out = [];
  let from = 0;
  while (from < count) {
    const size = d.int(4, 7);
    const rest = count - from - size;
    const take = rest > 0 && rest < 2 ? size + rest : Math.min(size, count - from);
    out.push({ key: out.length ? `${lane.key}#${out.length + 1}` : lane.key, from, count: take });
    from += take;
  }
  return out;
}

// side: where the rest of the city is, seen from here; the way in is on that side.
function growDistrict(seed, milestone, side, style) {
  const d = dice(seed, milestone.id);
  const inward = (side + 2) % 4;
  const [ix, iy] = DIRS[inward];
  const jobs = [];
  for (const lane of milestone.lanes) {
    const tasks = [...lane.tasks].sort(byWaveThenId);
    const planned = milestone.staked ? lane.plots : tasks.length;
    for (const street of streetsOf(seed, lane, planned)) {
      const part = tasks.slice(street.from, street.from + street.count);
      jobs.push({ ...street, lane, tasks: part, wave: part.length ? part.reduce((sum, t) => sum + (t.wave ?? 1), 0) / part.length : 1 });
    }
  }
  const total = jobs.reduce((sum, job) => sum + job.count, 0);
  const half = Math.ceil(26 + Math.sqrt(total) * 11);
  const board = new Board(-half, -half, half * 2, half * 2);

  // the street in, with the district's sign beside it
  const width = 3;
  const length = d.int(5, 8);
  const way = [];
  for (let k = 0; k <= length; k += 1) way.push([ix * k, iy * k]);
  pave(board, way, width, ROAD, { kind: "side" });
  const signAt = inward === 3 ? [d.pick([-3, width]), -1] : inward === 1 ? [d.pick([-3, width]), 1] : [inward === 0 ? 1 : -1, -3];
  putThing(board, "yardsign", ...signAt);
  const pattern = d.pick(["square", "street", "street", "square", "fan"]);
  const [ex, ey] = way.at(-1);
  if (pattern === "square" && !milestone.staked) {
    // a small square of its own, a little off the street's line
    const w = d.int(7, 9);
    const h = d.int(6, 7);
    const off = d.int(-2, 2);
    const qx = inward === 0 ? ex + width : inward === 2 ? ex - w : ex + 1 - (w >> 1) + off;
    const qy = inward === 1 ? ey + width : inward === 3 ? ey - h : ey + 1 - (h >> 1) + off;
    board.fill(qx, qy, w, h, PLAZA, FLOOR, true);
    const cx = qx + (w >> 1) - 1;
    const cy = qy + (h >> 1);
    const kind = d.pick(["fountain", "bigtree", "statue"]);
    const foot = footOf(kind);
    const [fx, fy] = kind === "fountain" ? [cx - 1, cy - 1] : [cx, cy];
    board.fill(fx, fy, foot.w, foot.h, null, BUILT);
    putProp(board, kind, fx, fy, d);
  }

  const lots = [];
  const lanes = new Map();
  const tails = [];
  jobs.sort((a, b) => a.wave - b.wave);
  for (const job of jobs) {
    const headings = [inward, (inward + 1) % 4, (inward + 3) % 4];
    const parts = headings.map((heading) => growLane(seed, job.key, job.count, heading, style));
    const box = board.bounds();
    const area = { x: box.x - 24, y: box.y - 24, w: box.w + 48, h: box.h + 48 };
    const near = board.reach(swept(parts, area, 1));
    const twist = hashString(`${seed}|${job.key}|place`);
    const across = pattern === "street" ? 0.35 : pattern === "fan" ? 0.1 : 0.2;
    const spot = findPlace(board, parts, {
      area,
      gap: style.laneGap,
      score(part, x, y) {
        const b = part.box;
        // nothing stands before the way in
        const front = inward === 0 ? b.x + x : inward === 1 ? b.y + y : inward === 2 ? width - (b.x + b.w + x) : width - (b.y + b.h + y);
        if (front < 1) return Infinity;
        const cx = b.x + x + b.w / 2;
        const cy = b.y + y + b.h / 2;
        const deep = Math.abs(ix ? cx : cy * 1.2);
        const aside = Math.abs(ix ? cy * 1.2 : cx);
        // a quarter, not a string of streets: how much longer and wider it gets counts
        const wide = Math.max(box.x + box.w, b.x + x + b.w) - Math.min(box.x, b.x + x);
        const high = Math.max(box.y + box.h, b.y + y + b.h) - Math.min(box.y, b.y + y);
        return near(x, y) * 1.1 + deep * 0.3 + aside * across + Math.max(wide, high * 1.4) * 0.8 + (wide * high) * 0.022 + noise(x >> 1, y >> 1, twist) * 4;
      },
    });
    if (!spot) continue; // cannot happen: the board is bigger than all lanes together (the tests watch it)
    const { part, x, y } = spot;
    for (const street of part.board.streets) street.laneKey = job.lane.key;
    setDown(board, part, x, y);
    const link = findWay(board, part.mouths.map((m) => ({ x: m.x + x, y: m.y + y })), part.width, style, hashString(`${seed}|roads`) & 0xffff);
    if (link) pave(board, link, part.width, part.floor, { kind: "side" });
    joinNet(board, part, x, y);
    part.lots.forEach((lot, row) => lots.push({ taskId: job.tasks[row]?.id ?? null, wave: job.tasks[row]?.wave ?? 1, laneKey: job.lane.key, lane: job.lane.id, x: lot.x + x, y: lot.y + y, row: job.from + row }));
    if (!lanes.has(job.lane.key)) lanes.set(job.lane.key, []);
    lanes.get(job.lane.key).push({ id: job.lane.id, box: { x: part.box.x + x, y: part.box.y + y, w: part.box.w, h: part.box.h }, sign: { x: part.sign.x + x, y: part.sign.y + y } });
    if (part.tail) tails.push({ x: part.tail.x + x, y: part.tail.y + y, dir: part.tail.dir, width: part.width });
  }
  return piece(board, [{ x: 0, y: 0, dir: side }], { lots, lanes, tails, width, sign: { x: signAt[0], y: signAt[1] } });
}

// ---------------------------------------------------------------- the pieces every city has

// The entrance square. The Gate, Sveta's stand, the notice board, the plan table, the checkpoint and the dock stand
// around it as they'd stand on a real one: each its own way, none in a row. `strip` is the open way across it.
const ENTRANCES = {
  // arriving from the west (from the east it's the same, mirrored)
  side: (d) => ({
    w: 21, h: 14,
    floor: [[1, 0, 17, 13], [0, 3, 21, 8], [4, 10, 12, 4]],
    things: [["gate", 1, 0], ["stand", d.int(8, 9), d.int(0, 1)], ["board", d.int(14, 15), d.int(-1, 0)], ["plantable", d.int(1, 2), 9], ["dock", d.int(6, 7), d.int(9, 10)], ["checkpoint", d.int(15, 16), d.int(8, 9)]],
    strip: { x: 1, y: 5, w: 18, h: 3 }, bike: { x: 5, y: 2 },
  }),
  // arriving from the south, through the arch
  south: (d) => ({
    w: 21, h: 15,
    floor: [[1, 1, 19, 10], [0, 4, 21, 6], [6, 9, 9, 6]],
    things: [["gate", 8, 11], ["stand", d.int(3, 4), 1], ["board", d.int(9, 10), d.int(-1, 0)], ["plantable", d.int(16, 17), d.int(2, 3)], ["dock", d.int(0, 1), 9], ["checkpoint", d.int(15, 16), d.int(8, 9)]],
    strip: { x: 2, y: 5, w: 17, h: 3 }, bike: { x: 13, y: 10 },
  }),
  // arriving from the north
  north: (d) => ({
    w: 21, h: 14,
    floor: [[2, 0, 17, 12], [0, 3, 21, 7], [5, 9, 11, 5]],
    things: [["gate", 8, 0], ["stand", d.int(2, 3), 1], ["board", d.int(15, 16), d.int(0, 1)], ["plantable", d.int(1, 2), 9], ["dock", d.int(6, 8), d.int(9, 10)], ["checkpoint", d.int(16, 17), d.int(8, 9)]],
    strip: { x: 2, y: 5, w: 17, h: 3 }, bike: { x: 13, y: 2 },
  }),
};

function entrancePiece(seed, side, visit = false) {
  const d = dice(seed, "entrance");
  const plan = ENTRANCES[side % 2 ? (side === 1 ? "south" : "north") : "side"](d);
  const mirror = side === 0 || (side % 2 === 1 && d.chance(0.5));
  const flip = (x, w) => (mirror ? plan.w - x - w : x);
  const board = new Board(-4, -4, plan.w + 8, plan.h + 8);
  for (const [x, y, w, h] of plan.floor) board.fill(flip(x, w), y, w, h, PLAZA, FLOOR);
  // on a visit nobody of the crew is here: the Gate only
  for (const [kind, x, y] of plan.things) if (!visit || kind === "gate") putThing(board, kind, flip(x, tilesOf(kind).w), y);
  const strip = { ...plan.strip, x: flip(plan.strip.x, plan.strip.w) };
  board.each(strip.x, strip.y, strip.w, strip.h, (i) => (board.occ[i] = KEEP));
  const gate = board.things[0];
  // the way from the arch to the strip stays open too
  const gx = Math.floor(gate.x / TILE) + 1;
  const gy = Math.floor(gate.y / TILE) + 3;
  for (let y = Math.min(gy, strip.y); y <= Math.max(gy, strip.y); y += 1) board.fill(gx, y, 2, 1, null, KEEP);
  const bike = { x: flip(plan.bike.x, 2), y: plan.bike.y };
  board.fill(bike.x, bike.y, 2, 2, null, KEEP);
  const mouths = [];
  if (side !== 2) mouths.push({ x: 0, y: 5, dir: 2 });
  if (side !== 0) mouths.push({ x: plan.w - 3, y: 5, dir: 0 });
  if (side !== 3) mouths.push({ x: 11 - (side === 0 ? 2 : 0), y: 0, dir: 3, cost: 25 });
  return piece(board, mouths, { strip, bike, w: plan.w, h: plan.h, arch: gx });
}

// An archive building or the depot, with the ground in front of it.
function civicPiece(kind, seed) {
  const d = dice(seed, kind);
  const { w, h } = tilesOf(kind);
  const board = new Board(-8, -8, 28, 28);
  const deep = { charter: 5, works: 4, vault: 3, cornerstone: 3, depot: 4 }[kind];
  const goods = kind === "works" || kind === "depot"; // crates and a barrel beside it
  const left = d.int(0, 2) + (goods ? 2 : 0);
  const right = d.int(0, 2);
  const floor = goods ? ALLEY : PLAZA;
  if (kind === "cornerstone") blob(board, w / 2, h + 0.5, 5.4, 4.6, PARK, FLOOR, hashString(seed + kind), 0.3);
  board.fill(-left, h, w + left + right, deep - 1, floor, FLOOR);
  board.fill(d.int(0, 1), h, w - 1, deep, floor, FLOOR);
  putThing(board, kind, 0, 0);
  board.each(0, h, w, 2, (i) => (board.occ[i] = KEEP));
  if (kind === "charter") dress(board, "statue", d.pick([-left, w + right - 2]), h + 2, d);
  if (goods) {
    dress(board, "crates", -left, h, d);
    dress(board, "barrel", w + right - 1, h, d);
  }
  if (kind === "vault") for (const x of [-1, w]) dress(board, "lamp", x, h, d);
  if (kind === "cornerstone") for (const x of [-2, w + 1]) dress(board, "tree", x, h + d.int(0, 1), d);
  const y = h + deep - 2;
  return piece(board, [{ x: 0, y, dir: 1 }, { x: w - 2, y, dir: 1 }, { x: -left, y: h + 1, dir: 2, cost: 6 }, { x: w + right - 2, y: h + 1, dir: 0, cost: 6 }]);
}

// The other places a town has. Each is drawn on its own board around (0, 0).
const PLACES = {
  park(board, d, style, seed) {
    const rx = d.int(4, 6);
    const ry = d.int(3, 5);
    blob(board, 0, 0, rx + 0.5, ry + 0.5, PARK, FLOOR, seed);
    const heart = d.pick(["fountain", "pond", "bigtree", "statue"]);
    if (heart === "pond") blob(board, 0, 0, 2.6, 1.9, WATER, WET, seed + 5, 0.2);
    else if (heart === "fountain") dress(board, "fountain", -2, -1, d);
    else dress(board, heart, 0, 0, d);
    scatter(board, d, d.int(4, 7), ["tree", "tree", "bench", "bush", "flowers", "flowers", "lamp"], { apart: 2 });
  },
  woods(board, d, style, seed) {
    blob(board, 0, 0, d.int(4, 7), d.int(3, 5), PARK, FLOOR, seed, 0.5);
    scatter(board, d, 16, ["tree", "bigtree", "tree", "rock", "bush"], { apart: 1 });
  },
  market(board, d, style) {
    const w = d.int(9, 12);
    const h = d.int(8, 10);
    board.fill(-(w >> 1), -(h >> 1), w, h, PLAZA, FLOOR);
    board.fill(-(w >> 1) + d.int(1, 3), -(h >> 1) - 1, w - 5, h + 2, PLAZA, FLOOR);
    const rows = d.shuffle([[-(w >> 1), -(h >> 1) + 1], [-(w >> 1) + 5, -(h >> 1)], [(w >> 1) - 4, 1], [-(w >> 1) + d.int(0, 1), (h >> 1) - 3]]);
    for (const [x, y] of rows.slice(0, d.int(3, 4))) dress(board, "stall", x, y + 1, d, { dx: d.int(-3, 3) });
    scatter(board, d, d.int(3, 5), ["crate", "barrel", "planter", "lamp", "crate"], { apart: 2 });
  },
  plaza(board, d, style, seed) {
    blob(board, 0, 0, d.int(5, 6), d.int(4, 5), PLAZA, FLOOR, seed, 0.2);
    dress(board, d.pick(["fountain", "statue"]), -1, -1, d);
    scatter(board, d, 5, ["bench", "lamp", "planter", "tree"], { apart: 2 });
  },
  landmark(board, d, style, seed) {
    blob(board, 0, 1, 4.6, 4.2, PARK, FLOOR, seed, 0.3);
    board.fill(-2, -4, 4, 6, null, BUILT);
    const at = { x: -2 * TILE, y: 2 * TILE - PROPS.landmark.h };
    board.props.push({ kind: "landmark", ...at, w: PROPS.landmark.w, h: PROPS.landmark.h, variant: d.int(0, 3), seed: d.int(0, 1e6), flip: false });
    scatter(board, d, 4, ["bush", "flowers", "rock", "bench"], { apart: 2 });
  },
  // a tilled field with its fence: what a town by a river ends in
  field(board, d) {
    const w = d.int(8, 13);
    const h = d.int(5, 8);
    board.fill(0, 0, w, h, SURFACE.LOT, FLOOR);
    for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 1) if (d.chance(0.86)) board.props.push(prop("flowers", x * TILE + d.int(-1, 1), y * TILE + d.int(0, 6), d));
    const gap = d.int(2, w - 5);
    for (let x = 0; x < w; x += 1) {
      dress(board, "fence", x, 0, d, { over: true });
      if (x < gap || x > gap + 2) dress(board, "fence", x, h - 1, d, { over: true });
    }
    for (let y = 1; y < h - 1; y += 1) for (const x of [0, w - 1]) if (d.chance(0.93)) dress(board, "fencev", x, y, d, { over: true });
    return [{ x: gap, y: h - 2, dir: 1 }];
  },
  // stacks of goods in the open: containers, pipes, supply crates
  store(board, d) {
    const w = d.int(8, 11);
    const h = d.int(6, 8);
    board.fill(0, 0, w, h, ALLEY, FLOOR);
    for (let y = 1; y < h - 2; y += 3) for (let x = d.int(0, 1); x < w - 2; x += d.int(2, 4)) if (d.chance(0.8)) dress(board, "crates", x, y, d, { dy: d.int(-6, 6) });
    for (let x = 0; x < w; x += 1) if (d.chance(0.8)) dress(board, "fence", x, 0, d);
    scatter(board, d, 4, ["barrel", "crate", "barrel", "bollard"], { apart: 1 });
    return [{ x: d.int(1, w - 3), y: h - 2, dir: 1 }];
  },
  pond(board, d, style, seed) {
    blob(board, 0, 0, d.int(5, 7), d.int(4, 5), PARK, FLOOR, seed, 0.3);
    blob(board, 0, 0, d.int(3, 5) - 0.4, 2.6, WATER, WET, seed + 3, 0.3);
    scatter(board, d, 5, ["rock", "barrel", "bush", "tree"], { apart: 2 });
  },
  // one of the place's sights on a square of its own, with room to stand before it
  sight(board, d, style, seed, kind) {
    const { w, h } = PROPS[kind];
    const [tw, th] = [Math.ceil(w / TILE), Math.ceil(h / TILE)];
    const [left, right, before] = [d.int(2, 3), d.int(2, 3), d.int(4, 5)];
    const floor = kind === "chapel" || kind === "giantshroom" ? PARK : style.court;
    board.fill(-left, th - 3, tw + left + right, 3, floor, FLOOR);
    board.fill(-left, th, tw + left + right, before, style.court, FLOOR);
    for (const x of [-left, tw + right - 1]) if (d.chance(0.6)) board.fill(x, th - 3, 1, 1, GROUND, FREE);
    board.fill(0, 0, tw, th, null, BUILT);
    board.keep(0, th, tw, 1);
    board.props.push({ kind, x: Math.floor((tw * TILE - w) / 2), y: th * TILE - h, w, h, variant: d.int(0, 3), seed: d.int(0, 1e6), flip: false });
    scatter(board, d, d.int(3, 5), ["bench", "lamp", "planter", "tree", "lamp"], { apart: 2 });
    const y = th + before - 2;
    return [{ x: (tw >> 1) - 1, y, dir: 1 }, { x: -left, y: th + 1, dir: 2, cost: 5 }, { x: tw + right - 2, y: th + 1, dir: 0, cost: 5 }];
  },
  // beds in rows behind a low fence: what people without a yard have
  allotments(board, d) {
    const w = d.int(10, 15);
    const h = d.int(7, 9);
    board.fill(0, 0, w, h, SURFACE.GARDEN, FLOOR);
    const gap = d.int(3, w - 5);
    for (let x = 0; x < w; x += 1) for (const y of [0, h - 1]) if (y === 0 || x < gap || x > gap + 1) dress(board, "fence", x, y, d);
    for (let y = 1; y < h - 1; y += 1) for (const x of [0, w - 1]) dress(board, "fencev", x, y, d);
    for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 3; x += 2) if (x !== gap && x !== gap - 1 && x !== gap + 1 && d.chance(0.9)) board.props.push(prop("bed", x * TILE, y * TILE, d));
    dress(board, "shed", w - 3, 1, d);
    if (d.chance(0.7)) dress(board, "barrel", 1, 1, d);
    board.each(gap, 1, 2, h - 1, (i) => (board.surf[i] = SURFACE.PATH));
    return [{ x: gap, y: h - 2, dir: 1 }];
  },
  playground(board, d, style, seed) {
    blob(board, 0, 0, d.int(5, 6), 4.4, PARK, FLOOR, seed, 0.25);
    dress(board, "play", -3, -1, d);
    dress(board, "play", 1, 0, d);
    scatter(board, d, 6, ["tree", "bench", "bush", "bench", "tree", "lamp"], { apart: 1 });
  },
  ruin(board, d, style, seed) {
    blob(board, 0, 0, 5, 4, PLAZA, FLOOR, seed, 0.7);
    scatter(board, d, 9, ["rock", "rock", "statue", "rock", "bush"], { apart: 1 });
  },
  // the pool the town grew around: palms at the water, a paved ring, the first stalls
  oasis(board, d, style, seed) {
    blob(board, 0, 0, 9, 7, PLAZA, FLOOR, seed, 0.25);
    blob(board, 0, 0, 6, 4.4, PARK, FLOOR, seed + 1, 0.3);
    blob(board, 0, 0, 4.4, 2.8, WATER, WET, seed + 2, 0.35);
    for (const [x, y] of d.shuffle([[-8, -4], [5, -4], [-8, 3], [5, 3], [-2, 5]]).slice(0, 3)) dress(board, "stall", x, y, d, { dx: d.int(-3, 3) });
    scatter(board, d, 9, ["tree", "tree", "bigtree", "bush", "bench", "tree"], { apart: 1 });
  },
  // frozen from November to April
  lake(board, d, style, seed) {
    const rx = d.int(8, 10);
    blob(board, 0, 0, rx + 2.2, 7.6, PARK, FLOOR, seed, 0.25);
    blob(board, 0, 0, rx, 5.2, WATER, WET, seed, 0.4);
    scatter(board, d, 9, ["tree", "bench", "rock", "tree", "bush"], { apart: 2 });
  },
  crater(board, d, style, seed) {
    const r = d.pick([2.6, 3.4, 4.4]);
    blob(board, 0.5, 0.5, r * 1.15, r, WATER, WET, seed, 0.12);
    for (let k = 0; k < 7; k += 1) {
      const a = d.next() * Math.PI * 2;
      dress(board, "rock", Math.round(Math.cos(a) * (r * 1.15 + 1.4)), Math.round(Math.sin(a) * (r + 1.4)), d, { dx: d.int(-3, 3), dy: d.int(-3, 3) });
    }
    return [];
  },
  // a round garden under glass
  dome(board, d) {
    const r = d.pick([4.2, 5.2, 5.2, 6.2]);
    blob(board, 0.5, 0.5, r + 1.2, r + 1.2, WALK, FLOOR, 1, 0);
    blob(board, 0.5, 0.5, r, r, PARK, FLOOR, 1, 0);
    dress(board, d.pick(["bigtree", "fountain"]), -1, -1, d);
    scatter(board, d, d.int(5, 8), ["tree", "bush", "flowers", "bench", "tree"], { apart: 2 });
  },
};

function placePiece(name, seed, key, style) {
  const d = dice(seed, name, key);
  const board = new Board(-18, -18, 36, 36);
  const [what, more] = name.split(":");
  const mouths = PLACES[what](board, d, style, hashString(`${seed}|${name}|${key}`) & 0xffff, more);
  board.occ.forEach((occ, i) => occ === WET && (board.ford[i] = 3)); // streets go round a pond
  if (mouths) return piece(board, mouths, { name });
  // from any side: the last two open tiles that way
  const out = [];
  for (let dir = 0; dir < 4; dir += 1) {
    const [dx, dy] = DIRS[dir];
    for (let k = 16; k > 0; k -= 1) {
      const x = dx * k + (dx > 0 ? -1 : 0);
      const y = dy * k + (dy > 0 ? -1 : 0);
      if (!board.every(x, y, 2, 2, (occ) => occ === FLOOR)) continue;
      out.push({ x, y, dir });
      break;
    }
  }
  return piece(board, out, { name });
}

// ---------------------------------------------------------------- the water, the line, the coast

// Which side of the site each of them lies on: where the ways to the other places leave room for it (world-map.js).
const WATER_SIDE = { river: 2, canal: 1, coast: 1, rail: 3, stream: 1 };

// The big thing the town is built around, over the whole board: a bigger town sees more of the same river. The town
// spreads over both its banks. area: the town's box (a port has its quays there, and an open shore beyond).
function layWater(board, kind, seed, square, area) {
  const d = dice(seed, "water");
  const s = hashString(`${seed}|water`) & 0xffff;
  const side = WATER_SIDE[kind];
  if (side === undefined) return { kind, side: d.pick([0, 1, 2, 3]) };
  const upright = side % 2 === 0;
  const sign = side === 0 || side === 1 ? 1 : -1;
  const edge = side === 0 ? square.x + square.w : side === 1 ? square.y + square.h : side === 2 ? square.x : square.y;
  const across = (offset) => edge + sign * offset;
  const from = -300;
  const to = 330;
  const set = (t, c, surf, occ) => {
    const x = upright ? c : t;
    const y = upright ? t : c;
    if (!board.has(x, y)) return;
    const i = board.at(x, y);
    if (board.occ[i] !== FREE && !(occ === WET && board.surf[i] === WALK)) return;
    board.surf[i] = surf;
    board.occ[i] = occ;
    if (occ === WAY) board.through[i] = 1;
    else board.ford[i] = kind === "coast" ? 3 : upright ? 2 : 1;
  };
  if (kind === "river" || kind === "stream") {
    const width = kind === "river" ? d.int(5, 6) : d.int(3, 4);
    const base = kind === "river" ? d.int(11, 15) : d.int(8, 12);
    const phase = d.next() * 6;
    for (let t = from; t < to; t += 1) {
      const c = across(base + Math.sin(t / 13 + phase) * 2.4 + (smooth(t, 3, 19, s) - 0.5) * 8);
      const w = width + Math.round((smooth(t, 90, 8, s) - 0.5) * 2.4);
      for (let k = 0; k < w; k += 1) set(t, Math.round(c) + k * sign, WATER, WET);
    }
    return { kind, side, upright };
  }
  if (kind === "canal") {
    // straight pieces that step aside, a quay on both sides
    let c = d.int(5, 8);
    let until = from + d.int(20, 40);
    for (let t = from; t < to; t += 1) {
      let reach = [c, c];
      if (t >= until) {
        const step = d.pick([-1, 1]) * d.int(4, 7);
        const nextC = Math.max(4, Math.min(18, c + step));
        reach = [Math.min(c, nextC), Math.max(c, nextC)];
        c = nextC;
        until = t + d.int(26, 48);
        // the corner is as wide as the canal itself
        for (let back = 0; back < 4; back += 1) for (let k = reach[0]; k < reach[1] + 4; k += 1) set(t - back, across(k), WATER, WET);
      }
      for (let k = reach[0]; k < reach[1] + 4; k += 1) set(t, across(k), WATER, WET);
    }
    const quay = [];
    for (let i = 0; i < board.occ.length; i += 1) if (board.occ[i] === FREE) {
      const x = (i % board.w) + board.x0;
      const y = Math.floor(i / board.w) + board.y0;
      if (x < area.x || y < area.y || x >= area.x + area.w || y >= area.y + area.h) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => board.occAt(x + dx, y + dy) === WET)) quay.push(i);
    }
    for (const i of quay) {
      board.surf[i] = WALK;
      board.occ[i] = WAY;
    }
    return { kind, side, upright };
  }
  if (kind === "coast") {
    // a built waterfront: long straight quays that step in and out, open sea behind them; past the town a shore
    const [a, b] = [area.x, area.x + area.w];
    let c = d.int(16, 18);
    let until = a + d.int(16, 30);
    const quays = [];
    for (let t = a; t < b; t += 1) {
      if (t >= until) {
        c = Math.max(14, Math.min(22, c + d.pick([-1, 1]) * d.int(2, 4)));
        until = t + d.int(18, 34);
      }
      quays.push([t, c]);
    }
    for (let t = board.x0; t < board.x0 + board.w; t += 1) {
      const at = t < a ? quays[0][1] : t >= b ? quays.at(-1)[1] : quays[t - a][1];
      const out = Math.max(0, a - t, t - b + 1);
      const shore = at + Math.round((smooth(t, 7, 9, s) - 0.5) * Math.min(10, out * 0.8));
      for (let k = shore; k < board.h; k += 1) set(t, across(k), WATER, WET);
    }
    for (const [t, front] of quays) for (let k = front - 3; k < front; k += 1) set(t, across(k), WALK, WAY);
    // where a quay steps out, its side is a quay too
    for (let j = 1; j < quays.length; j += 1) {
      const [t, p] = quays[j - 1];
      const [, q] = quays[j];
      if (p === q) continue;
      for (let k = Math.min(p, q) - 3; k < Math.max(p, q); k += 1) for (let r = 0; r < 3; r += 1) set(p > q ? t - r : t + 1 + r, across(k), WALK, WAY);
    }
    for (let i = 0; i < board.through.length; i += 1) board.through[i] = 0;
    return { kind, side, upright, sign, across, quays, front: across(4) };
  }
  // the works' line: dead straight past the site, the town grew along it
  const c = d.int(7, 10);
  const way = [];
  for (let t = board.x0; t <= board.x0 + board.w - 3; t += 1) way.push([t, across(c) - 2]);
  for (const [x, y] of way) board.fill(x, y, 3, 3, RAIL, LINE);
  board.occ.forEach((occ, i) => occ === LINE && (board.ford[i] = 1));
  board.streets.push({ kind: "rail", width: 3, way });
  return { kind, side, upright, way };
}

// ---------------------------------------------------------------- the city

// How many steps along the streets every tile is from the site's square.
function stepsFromSite(board) {
  const { w, net } = board;
  const steps = new Int32Array(net.length).fill(-1);
  const start = board.at(-1, 8);
  const queue = [start];
  steps[start] = 0;
  for (let k = 0; k < queue.length; k += 1) {
    const i = queue[k];
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (j < 0 || j >= net.length || !net[j] || steps[j] >= 0) continue;
      steps[j] = steps[i] + 1;
      queue.push(j);
    }
  }
  return steps;
}

// milestones: [{ id, staked, lanes: [{ id, key, tasks: [{ id, wave }], plots }] }] (plots: how many a staked lane shows)
// visit: somebody else's town, without the site, the crew and the archive; an open plot in the middle instead.
// → { tilesW, tilesH, surface, solid, mask, sea, props, buildings, things, districts, streets, drive, stops, site, spawn,
// strip, parking, wayout, exits, spots, habitats, rides, worksites, plot }, in px from the world's corner (the contract is
// in notes/connected-world.md). A district's `index` is its milestone's place in the list.
export function planCity(plan) {
  // It fits the first time but for rare cases: then on a bigger board, and after that with other luck.
  let city = null;
  for (let k = 0; k < 7 && !city?.whole; k += 1) city = growCity({ ...plan, seed: k < 2 ? plan.seed : `${plan.seed}+${k}` }, 1 + Math.min(k, 3) * 0.18) ?? city;
  return city;
}

// The town while it grows: what stands (board) and how far it reaches (box, in tiles).
class Town {
  constructor(board, style, seed, square) {
    Object.assign(this, { board, style, seed, box: { ...square }, roadSeed: hashString(`${seed}|roads`) & 0xffff, whole: true, area: null, mouths: [], round: null, water: null, spots: [], habitats: [], rides: [], stops: [], worksites: [] });
  }

  // A street from any of these places to the nearest one that leads to the site; narrower when there's no room.
  connect(starts, width, { walk = 0, kind = "side", surf = ROAD, zone = 0, limit = 4000 } = {}) {
    for (let w = width; w >= 2; w -= 1) {
      const way = findWay(this.board, starts, w, this.style, this.roadSeed, { limit });
      if (!way) continue;
      pave(this.board, way, w, surf, { walk, kind, zone });
      return true;
    }
    return false;
  }

  add(part, x, y, zone = 0) {
    setDown(this.board, part, x, y, zone);
    this.box = unite([this.box, { x: part.box.x + x, y: part.box.y + y, w: part.box.w, h: part.box.h }]);
  }

  // Sets one of `parts` (the same thing in a few shapes) near a point and joins it to the streets. The best place is near
  // its point (pull), near a street (reach), and doesn't make the town bigger than it has to be (size).
  settle(parts, point, { gap = 3, width = this.style.side, walk = 0, pull = 1, size = 0.5, reach = 0.8, zone = 0, kind = "side", surf = ROAD, step = 2, join = true } = {}) {
    const { board, box } = this;
    // wider than high, like the screen
    const extent = (w, h) => Math.max(w, h * 1.45) * 0.55 + (w + h * 1.3) * 0.25;
    const now = extent(box.w, box.h);
    // anywhere around the town, or a little out of it
    const wide = Math.max(...parts.map((p) => p.box.w)) + 14;
    const high = Math.max(...parts.map((p) => p.box.h)) + 14;
    const x0 = Math.max(board.x0 + 2, box.x - wide);
    const y0 = Math.max(board.y0 + 2, box.y - high);
    const area = { x: x0, y: y0, w: Math.min(board.x0 + board.w - 2, box.x + box.w + wide) - x0, h: Math.min(board.y0 + board.h - 2, box.y + box.h + high) - y0 };
    const near = board.reach(swept(parts, area, 1));
    const spot = findPlace(board, parts, {
      gap, step, area,
      // the cheap parts first: most places are out of the question at once
      score(part, x, y, limit) {
        const b = part.box;
        const bx = b.x + x;
        const by = b.y + y;
        let value = (extent(Math.max(box.x + box.w, bx + b.w) - Math.min(box.x, bx), Math.max(box.y + box.h, by + b.h) - Math.min(box.y, by)) - now) * size;
        if (value >= limit) return value;
        value += Math.hypot(bx + b.w / 2 - point.x, (by + b.h / 2 - point.y) * 1.2) * pull;
        if (value >= limit || !part.mouths.length) return value;
        let steps = Infinity;
        for (const p of part.mouths) steps = Math.min(steps, near(p.x + x, p.y + y));
        return value + steps * reach;
      },
    });
    if (!spot) return null;
    const { part, x, y } = spot;
    this.add(part, x, y, zone);
    if (join && part.mouths.length) {
      if (!this.connect(part.mouths.map((p) => ({ ...p, x: p.x + x, y: p.y + y })), part.width ?? width, { walk, kind, zone, surf })) this.whole = false;
      // a district's streets lead on; a park or a forecourt has things standing in the way
      if (zone) joinNet(board, part, x, y);
    }
    return spot;
  }

  // Sets a part into the room between the main streets, close to a point and to a street. → { part, x, y } or null
  place(parts, point, { gap = 1, near = 20, pull = 1, reach = 1.6, width = 2, surf = ROAD, step = 1, join = true } = {}) {
    const { board, area } = this;
    const [wide, high] = [Math.max(...parts.map((p) => p.box.w)), Math.max(...parts.map((p) => p.box.h))];
    const x0 = Math.max(area.x + 2, Math.round(point.x - near - wide / 2));
    const y0 = Math.max(area.y + 2, Math.round(point.y - near - high / 2));
    const x1 = Math.min(area.x + area.w - wide - 2, Math.round(point.x + near - wide / 2));
    const y1 = Math.min(area.y + area.h - high - 2, Math.round(point.y + near - high / 2));
    if (x1 < x0 || y1 < y0) return null;
    // (x, y) is where the part's own (0, 0) goes
    const own = parts[0].box;
    const box = { x: x0 - own.x, y: y0 - own.y, w: x1 - x0, h: y1 - y0 };
    const far = board.reach(swept(parts, box, 1));
    const spot = findPlace(board, parts, {
      gap, step, area: box,
      score(part, x, y, limit) {
        const b = part.box;
        const value = Math.hypot(b.x + x + b.w / 2 - point.x, b.y + y + b.h / 2 - point.y) * pull;
        if (value >= limit || !part.mouths.length) return value;
        let steps = Infinity;
        for (const p of part.mouths) steps = Math.min(steps, far(p.x + x, p.y + y));
        return value + steps * reach;
      },
    });
    if (!spot) return null;
    setDown(board, spot.part, spot.x, spot.y);
    if (join && spot.part.mouths.length) {
      this.connect(spot.part.mouths.map((p) => ({ ...p, x: p.x + spot.x, y: p.y + spot.y })), spot.part.width ?? width, { surf });
      joinNet(board, spot.part, spot.x, spot.y);
    }
    return spot;
  }

  spot(kind, name, { part, x, y }) {
    const b = part.box;
    const own = { x: (b.x + x) * TILE, y: (b.y + y) * TILE, w: b.w * TILE, h: b.h * TILE };
    // two pieces may reach into each other's corners; two names on the map don't
    for (const s of this.spots) {
      const over = [s.x + s.w - own.x, own.x + own.w - s.x, s.y + s.h - own.y, own.y + own.h - s.y];
      if (over.some((v) => v <= 0)) continue;
      const least = Math.min(...over);
      const side = over.indexOf(least);
      if (side === 0) own.x += least;
      if (side === 2) own.y += least;
      own[side < 2 ? "w" : "h"] = Math.max(TILE * 2, own[side < 2 ? "w" : "h"] - least);
    }
    this.spots.push({ id: `town:${kind}:${this.spots.length + 1}`, kind, name, ...own });
  }
}

// A point `r` tiles from the middle of the site, `turn` quarter turns from the east.
const around = (turn, r) => ({ x: SITE_W / 2 + Math.cos((turn * Math.PI) / 2) * r * 1.25, y: SITE_H / 2 + Math.sin((turn * Math.PI) / 2) * r });

// Which way each milestone's district lies, in quarter turns from the entrance: by its place in the plan, so a new one
// never moves the others, and so that the town grows wider than high.
const TURNS = {
  side: [2.15, 0.72, 3.28, 1.45, 2.6, 1.1, 2.9, 1.9, 0.5, 3.5, 1.7, 2.35, 1.25],
  front: [1, 3, 2, 1.45, 2.6, 0.6, 3.4, 2.1, 1.2, 2.85, 0.8, 1.75, 3.2], // the Gate is north or south
};

const PLOT = { x: 3, y: 3, w: 18, h: 12 }; // on a visit: room for somebody's build, open and paved

// The site on its square: more room on some sides than on others, a second square at one corner, sometimes a third below.
function laySquare(board, d, visit) {
  const left = d.int(4, 6);
  const right = d.int(4, 6);
  const top = d.int(2, 3);
  const bottom = d.int(4, 5);
  const square = { x: -left, y: -top, w: SITE_W + left + right, h: SITE_H + top + bottom };
  const w = d.int(8, 11);
  const h = d.int(6, 9);
  const corner = d.int(0, 3);
  const plazas = [square, { x: corner % 2 ? square.x + square.w - 2 : square.x - w + 2, y: corner < 2 ? square.y + d.int(1, 4) : square.y + square.h - h - d.int(0, 2), w, h }];
  if (d.chance(0.6)) plazas.push({ x: square.x + d.int(3, 12), y: square.y + square.h - 1, w: d.int(8, 13), h: d.int(3, 5) });
  for (const p of plazas) board.fill(p.x, p.y, p.w, p.h, PLAZA, FLOOR, true);
  // its free corners are cut off
  for (const [x, y, sx, sy] of [[square.x, square.y, 1, 1], [square.x + square.w - 1, square.y, -1, 1], [square.x, square.y + square.h - 1, 1, -1], [square.x + square.w - 1, square.y + square.h - 1, -1, -1]]) {
    if (plazas.slice(1).some((p) => x >= p.x - 1 && x <= p.x + p.w && y >= p.y - 1 && y <= p.y + p.h)) continue;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], ...(d.chance(0.5) ? [[2, 0], [0, 2], [1, 1]] : [])]) {
      board.fill(x + dx * sx, y + dy * sy, 1, 1, GROUND, FREE);
      board.net[board.at(x + dx * sx, y + dy * sy)] = 0;
    }
  }
  const plot = visit ? { ...PLOT } : null;
  const site = plot ?? { x: 0, y: 0, w: SITE_W, h: SITE_H };
  board.fill(site.x, site.y, site.w, site.h, plot ? null : SURFACE.SITE, BUILT); // nothing else is put there
  board.each(site.x, site.y, site.w, site.h, (i) => (board.net[i] = 0));
  if (plot) {
    putThing(board, "plotsign", plot.x - 3, plot.y + plot.h - 1);
    for (const x of [plot.x - 1, plot.x + plot.w]) for (const y of [plot.y - 1, plot.y + plot.h]) dress(board, "bollard", x, y, d);
  }
  // where the tractor waits, below the bay
  const hauler = { x: d.int(11, 13), y: SITE_H + 1 };
  board.fill(hauler.x, hauler.y, 6, 2, null, KEEP);
  return { square, plazas, hauler, plot };
}

// ---- the road to the other places

const ROUND = { w: 10, h: 8 }; // the roundabout, in tiles
const OUT = 4; // how wide the road out of town is

// Out of the entrance square to a roundabout with the signpost, and on to the edge of the town; from there the land goes
// on with it. It's there before anything else but the water, so nothing ever stands in its way. → false: there's no room
function layRound(town, door, entrance, area) {
  const { board, style, seed, roadSeed } = town;
  const round = new Board(-1, -1, ROUND.w + 2, ROUND.h + 2);
  const [mx, my] = [ROUND.w / 2, ROUND.h / 2];
  const island = { x: mx - 2, y: my - 2 };
  round.each(0, 0, ROUND.w, ROUND.h, (i, x, y) => {
    const [dx, dy] = [x + 0.5 - mx, y + 0.5 - my];
    if (Math.hypot(dx / mx, dy / my) >= 1.02) return; // a little more than round: the tractor needs the corners too
    const green = Math.hypot(dx / 2.3, dy / 1.6) < 1;
    round.surf[i] = green ? PARK : ROAD;
    round.occ[i] = green ? BUILT : WAY;
  });
  round.things.push({ kind: "wayout", x: island.x * TILE, y: (island.y + 4) * TILE - THING_SIZES.wayout.h });
  // where a street of this width leaves it: as far in as the island lets it
  const mouth = (dir, wide) => ({ dir, x: dir === 0 ? ROUND.w - Math.min(wide, 3) : dir === 2 ? Math.min(0, 3 - wide) : (ROUND.w - wide) >> 1, y: dir === 1 ? ROUND.h - 2 : dir === 3 ? 2 - wide : (ROUND.h - wide) >> 1 });
  const part = piece(round, []);
  const gap = 5;
  const wish = [
    { x: door.x + door.w + gap, y: door.y + door.strip.y - 2 },
    { x: door.x + door.arch + 1 - mx, y: door.y + door.h + gap },
    { x: door.x - gap - ROUND.w, y: door.y + door.strip.y - 2 },
    { x: door.x + door.arch + 1 - mx, y: door.y - gap - ROUND.h },
  ][entrance];
  const spot = findPlace(board, [part], { gap: 2, area: { x: wish.x - 14, y: wish.y - 14, w: 28, h: 28 }, score: (_, x, y) => Math.hypot(x - wish.x, y - wish.y) });
  if (!spot) return false;
  setDown(board, part, spot.x, spot.y);
  const at = (m) => ({ ...m, x: m.x + spot.x, y: m.y + spot.y });
  const link = findWay(board, [at(mouth((entrance + 2) % 4, 3))], 3, style, roadSeed, { limit: 900 });
  if (!link) return false;
  pave(board, link, 3, ROAD, { walk: 1, kind: "main" });
  joinNet(board, part, spot.x, spot.y);

  // on from there, as the place's streets go, to the edge of the town
  town.round = { x: spot.x, y: spot.y, w: ROUND.w, h: ROUND.h, out: { ...at(mouth(entrance, OUT)), width: OUT } };
  const way = carryOn(town, area, entrance);
  if (!way) return false;
  busStop(town, way, OUT, [5, 6, 4, 7, 8]);
  board.wayout = { ring: { x: spot.x + mx, y: spot.y + my, rx: 3.5, ry: 2.95 } };
  return true;
}

// The road out, from where it ends now to the edge of the town. → its tiles, or null
function carryOn(town, area, entrance) {
  const { board, style, roadSeed, round: { out } } = town;
  const past = [(x) => x + OUT >= area.x + area.w, (x, y) => y + OUT >= area.y + area.h, (x) => x <= area.x, (x, y) => y <= area.y][entrance];
  const upright = entrance % 2 === 1;
  const way = findWay(board, [{ x: out.x, y: out.y, dir: entrance }], OUT, { ...style, wander: Math.min(style.wander, 10), turn: Math.max(style.turn, 12) }, roadSeed, { goal: past, within: { x: out.x - (upright ? 9 : 90), y: out.y - (upright ? 90 : 9), w: upright ? 18 + OUT : 180, h: upright ? 180 : 18 + OUT } });
  if (!way) return null;
  pave(board, way, OUT, ROAD, { kind: "main", walk: style.pavements ? 0 : 1 });
  [out.x, out.y] = way.at(-1);
  return way;
}

// A shelter beside a wide street, on the right for whoever comes the other way along `way`; at one of these steps of it.
function busStop(town, way, wide, steps) {
  const { board, seed } = town;
  for (const k of steps) {
    if (!way[k + 1] || !way[k - 1]) continue;
    const [x, y] = way[k];
    const [dx, dy] = [Math.sign(way[k + 1][0] - way[k - 1][0]), Math.sign(way[k + 1][1] - way[k - 1][1])];
    if (dx && dy) continue;
    for (const [rx, ry] of [[dy, -dx], [-dy, dx]]) {
      const pad = rx ? { x: rx > 0 ? x + wide : x - 3, y: y - 1, w: 3, h: 5 } : { x: x - 1, y: ry > 0 ? y + wide : y - 3, w: 5, h: 3 };
      if (!board.every(pad.x, pad.y, pad.w, pad.h, (occ, i) => occ === FREE || (occ === WAY && board.surf[i] === WALK))) continue;
      const shelter = { x: pad.x + (rx ? 0 : 1), y: pad.y + (rx ? 1 : 0) };
      if (!board.every(shelter.x, shelter.y + 3, 3, 1, (occ) => [FREE, WAY, FLOOR, KEEP].includes(occ))) continue; // one gets in from the front
      board.fill(pad.x, pad.y, pad.w, pad.h, WALK, WAY, true);
      putThing(board, "busstop", shelter.x, shelter.y);
      board.keep(shelter.x - 1, shelter.y, 5, 4);
      const side = wide / 2 - 0.9;
      town.stops.push({ x: (x + wide / 2 + rx * side) * TILE, y: (y + wide / 2 + ry * side) * TILE, seed });
      return true;
    }
  }
  return false;
}

// The entrance square, close enough that the big build shows after a few steps. → the door ({ …piece, x, y }) or null
function layEntrance(town, d, entrance, visit) {
  const { board, box: square, style, seed } = town;
  const door = entrancePiece(seed, entrance, visit);
  const gap = d.int(4, 6);
  const slide = d.int(-5, 5);
  const [x, y] = [[square.x + square.w + gap, slide + 3], [slide + 2, square.y + square.h + gap], [square.x - gap - door.w, slide + 3], [slide + 2, square.y - gap - door.h]][entrance];
  const spot = findPlace(board, [door], { gap: 2, area: { x: x - 22, y: y - 22, w: 44, h: 44 }, score: (part, px, py) => Math.hypot(px - x, py - y) });
  if (!spot) return null;
  town.add(door, spot.x, spot.y);
  if (!town.connect(door.mouths.map((p) => ({ ...p, x: p.x + spot.x, y: p.y + spot.y })), 4, { walk: 1, kind: "main" })) return null;
  joinNet(board, door, spot.x, spot.y);
  board.each(spot.x + door.strip.x, spot.y + door.strip.y, door.strip.w, door.strip.h, (i) => (board.net[i] = 1));
  return { ...door, x: spot.x, y: spot.y };
}

// The districts, each on its milestone's side of the site. → those that found a place, with where it is
function layDistricts(town, quarters) {
  const placed = [];
  quarters.forEach(({ milestone, turn, part }, index) => {
    const far = 18 + Math.max(part.box.w / 2.6, part.box.h / 2);
    const main = index < 3;
    const spot = town.settle([{ ...part, boxes: [part.box] }], around(turn, far), { width: 3, walk: main ? 1 : 0, kind: main ? "main" : "side", pull: 0.4, size: 5, zone: index + 1, step: quarters.length > 4 ? 2 : 1 });
    if (!spot) return void (town.whole = false);
    if (milestone.staked) town.board.keep(part.box.x + spot.x, part.box.y + spot.y, part.box.w, part.box.h); // nothing else is built there
    placed.push({ milestone, part, index, x: spot.x, y: spot.y });
  });
  return placed;
}

// From the site's square to the main streets, on every side but the entrance's: this is where the shops are.
function openSquare(town, square, entrance, { own }) {
  const { board, style, roadSeed } = town;
  const [mx, my] = [square.x + (square.w >> 1) - 2, square.y + (square.h >> 1) - 2];
  const mains = [
    { x: square.x + square.w, y: my, dir: 0 }, { x: mx, y: square.y + square.h, dir: 1 },
    { x: square.x - 4, y: my, dir: 2 }, { x: mx, y: square.y - 4, dir: 3 },
  ];
  let open = 0;
  for (const [side, at] of mains.entries()) {
    if (side === entrance) continue;
    const starts = [0, -3, 3, -6, 6, -8, 8].map((off) => ({ ...at, x: at.x + (side % 2 ? off : 0), y: at.y + (side % 2 ? 0 : off), cost: Math.abs(off) * 7 }));
    const way = findWay(board, starts, 4, style, roadSeed, { goal: (x, y) => own[board.at(x + 1, y + 1)] && own[board.at(x + 2, y + 2)], floor: 60, limit: 900 });
    if (!way) continue;
    pave(board, way, 4, ROAD, { kind: "main", walk: style.pavements ? 0 : 1 });
    open += 1;
  }
  return open;
}

// Where the streets leave the town on the sides without the Gate: the land's roads go on from there.
function openMouths(town, area, entrance, { own }) {
  const { board, style, roadSeed } = town;
  town.mouths = [{ ...town.round.out, side: entrance }];
  const gap = ([x, y], side) => [area.x + area.w - x, area.y + area.h - y, x - area.x, y - area.y][side];
  for (const side of [0, 1, 2, 3]) {
    if (side === entrance || (side === town.water.side && town.water.kind === "coast")) continue;
    const upright = side % 2 === 1;
    const middle = upright ? area.x + area.w / 2 : area.y + area.h / 2;
    const starts = [];
    board.each(area.x + 8, area.y + 8, area.w - 16, area.h - 16, (i, x, y) => {
      if (own[i] !== 1 || !own[i + 1] || !own[i + board.w] || gap([x, y], side) > 40) return;
      starts.push({ x, y, dir: side, cost: Math.round(Math.abs((upright ? x : y) - middle) * 3 + gap([x, y], side) * 8) });
    });
    const past = [(x) => x + OUT >= area.x + area.w, (x, y) => y + OUT >= area.y + area.h, (x) => x <= area.x, (x, y) => y <= area.y][side];
    const way = findWay(board, starts, OUT, style, roadSeed, { goal: past, floor: 60, within: { x: area.x - 2, y: area.y - 2, w: area.w + 4, h: area.h + 4 } });
    if (!way) continue;
    pave(board, way, OUT, ROAD, { kind: "main", walk: style.pavements ? 0 : 1 });
    town.mouths.push({ x: way.at(-1)[0], y: way.at(-1)[1], dir: side, width: OUT, side });
  }
}

const NAMES = {
  market: { meadow: "The market", sand: "The bazaar", snow: "The winter market", neon: "The night market", rust: "The canteen yard", harbor: "The fish market", orbit: "The supply hall", cave: "The lantern market", rift: "The swap" },
  park: { meadow: "The town park", sand: "The palm garden", snow: "The pine garden", neon: "The glass garden", rust: "The workers' park", harbor: "The seamen's garden", orbit: "The green dome", cave: "The moss garden", rift: "The floating garden" },
};
const SPOT_KINDS = { market: "market", plaza: "square", park: "park", landmark: "landmark", dome: "park", playground: "park", allotments: "garden", field: "farm", woods: "woods", store: "works", pond: "pond" };

// What else the place is known for, spread over the town in the room between the main streets.
function layPlaces(town, visit) {
  const { style, seed, area } = town;
  const list = style.places;
  const many = Math.round((area.w * area.h) / 1700) + (visit ? 2 : 0);
  const had = [{ x: SITE_W / 2, y: SITE_H / 2 }];
  for (let k = 0; k < many; k += 1) {
    const name = list[k % list.length];
    if (k >= list.length && name.startsWith("sight")) continue;
    const e = dice(seed, "place", k);
    // far from the others: every quarter gets something
    let point = null;
    for (let n = 0; n < 7; n += 1) {
      const p = { x: area.x + 14 + e.next() * (area.w - 28), y: area.y + 14 + e.next() * (area.h - 28) };
      const far = Math.min(...had.map((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.3)));
      if (!point || far > point.far) point = { ...p, far };
    }
    if (k === 0) point = around(e.next() * 4, 26); // the first market is right in the middle
    const spot = town.place([placePiece(name, seed, k, style)], point, { near: k ? 20 : 30, surf: e.chance(0.4) ? ALLEY : ROAD });
    if (!spot) continue;
    had.push({ x: spot.x, y: spot.y });
    const [what, sight] = name.split(":");
    if (sight) town.spot(sight, SIGHTS[sight].name ? e.pick(SIGHTS[sight].name) : sight, spot);
    else if (k < list.length && NAMES[what] && list.indexOf(name) === k) town.spot(SPOT_KINDS[what], NAMES[what][style.name], spot);
    if (what === "market" || what === "plaza") town.habitats.push({ kind: "square", ...boxOf(spot) });
    if (["pond", "park"].includes(what) && spot.part.board.occ.includes(WET)) town.habitats.push({ kind: "pond", ...boxOf(spot) });
  }
}
const boxOf = ({ part: { box }, x, y }) => ({ x: (box.x + x) * TILE, y: (box.y + y) * TILE, w: box.w * TILE, h: box.h * TILE });

// Round streets with their houses around a green (the moon's modules, the other side's circles).
function layRings(town) {
  const { style, seed, area } = town;
  const had = [{ x: SITE_W / 2, y: SITE_H / 2 }];
  for (let k = 0; k < style.grid.rings; k += 1) {
    const e = dice(seed, "ring", k);
    let point = null;
    for (let n = 0; n < 8; n += 1) {
      const p = { x: area.x + 16 + e.next() * (area.w - 32), y: area.y + 14 + e.next() * (area.h - 28) };
      const far = Math.min(...had.map((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.3)));
      if (!point || far > point.far) point = { ...p, far };
    }
    const spot = town.place([e.int(8, 14), e.int(5, 8)].map((houses) => homesPiece(seed, `ring${k}:${houses}`, style, { houses, shape: "ring" })), point, { near: 18, step: 2, reach: 0.6 });
    if (spot) had.push(point);
  }
}

// Three pads on wide streets where a monument grows, each with its sign and its building materials (monument.js).
const PAD = { w: 14, h: 10 };
function layWorksites(town) {
  const { board, seed, area } = town;
  const d = dice(seed, "worksites");
  const turn = d.next() * 4;
  for (let k = 0; k < 3; k += 1) {
    const parts = [false, true].map((mirror) => {
      const own = new Board(-8, -4, 34, 22);
      const beside = mirror ? -5 : PAD.w;
      own.fill(0, 0, PAD.w, PAD.h, SURFACE.LOT, BUILT); // open ground, but no street goes over it
      own.fill(beside, 0, 5, PAD.h, ALLEY, KEEP);
      own.fill(Math.min(0, beside), PAD.h, PAD.w + 5, 2, PLAZA, FLOOR);
      putThing(own, "worksign", beside + 1, 1); // behind the stack: from the stack to the front of the pad the way is open
      putThing(own, "materials", beside + (mirror ? 0 : 1), PAD.h - 6);
      return piece(own, [{ x: 6, y: PAD.h, dir: 1 }, { x: 1, y: PAD.h, dir: 1 }, { x: PAD.w - 3, y: PAD.h, dir: 1 }], { beside, width: 3 });
    });
    const point = around(turn + k * 1.34, 44);
    const inside = { x: Math.max(area.x + 24, Math.min(area.x + area.w - 24, point.x)), y: Math.max(area.y + 20, Math.min(area.y + area.h - 20, point.y)) };
    // a big plan's districts leave no room so close to the middle
    const spot = town.place(parts, inside, { near: 34, reach: 3.5 }) ?? town.place(parts, inside, { near: 90, reach: 3.5, step: 2 }) ?? town.place(parts, inside, { near: 200, reach: 3.5, step: 2 });
    if (!spot) {
      town.whole = false;
      continue;
    }
    const { x, y, part } = spot;
    const px = (tx, ty) => ({ x: (x + tx) * TILE, y: (y + ty) * TILE });
    town.worksites.push({ id: `site${k + 1}`, ...px(0, 0), w: PAD.w * TILE, h: PAD.h * TILE, drop: px(PAD.w / 2, PAD.h + 0.6), stack: px(part.beside + (part.beside < 0 ? 2 : 3), PAD.h - 2.5) });
    town.spot("worksite", ["The first monument", "The second monument", "The third monument"][k], spot);
  }
}

// How far the built-up part reaches from the site on each side (east, south, west, north), in tiles.
function reachOf(style, entrance, d, need) {
  const [w, h] = style.size;
  const gate = entrance % 2 ? 58 : 68; // the entrance square, the roundabout and the round road lie there
  const slide = d.int(-4, 4);
  const out = entrance % 2 ? [(w - SITE_W) / 2 + slide, 0, (w - SITE_W) / 2 - slide, 0] : [0, (h - SITE_H) / 2 + slide, 0, (h - SITE_H) / 2 - slide];
  out[entrance] = gate;
  out[(entrance + 2) % 4] = (entrance % 2 ? h - SITE_H : w - SITE_W) - gate;
  if (style.water === "coast") {
    out[1] = 25;
    out[3] = h - SITE_H - 25;
  }
  // a big plan needs a bigger town
  for (const [side, size] of [[0, w], [1, h], [2, w], [3, h]]) if (side !== entrance && !(style.water === "coast" && side === 1)) out[side] *= Math.max(1, need[side % 2] / size);
  return out.map(Math.ceil);
}

function growCity({ seed, biome, milestones = [], archive = true, visit = false }, grow) {
  const style = STYLES[biome] ?? STYLES.meadow;
  const d = dice(seed, biome, "city");
  const entrance = GATE_SIDE[biome] ?? 2;
  const hand = d.chance(0.5) ? 1 : -1; // which way round everything lies
  const turns = entrance % 2 ? TURNS.front : TURNS.side;
  const quarters = milestones.map((milestone, index) => {
    const turn = entrance + hand * (turns[index] ?? (index * 1.618) % 3.4 + 0.4) + (dice(seed, milestone.id, "turn").next() - 0.5) * 0.3;
    // the way in faces the site
    return { milestone, turn, part: growDistrict(`${seed}|${biome}`, milestone, (Math.round(turn) + 10) % 4, style) };
  });

  const { square, plazas, hauler, plot, board, town, frame, area } = openBoard({ seed, biome, visit, style, entrance, quarters, d, grow });
  const { water } = town;
  const door = layEntrance(town, d, entrance, visit);
  if (!door || !layRound(town, door, entrance, area)) return null;
  if (style.water === "oasis" || style.water === "lake") town.settle([placePiece(style.water, seed, "water", style)], around(entrance + 2 + d.next() * 1.6 - 0.8, 24), { pull: 0.6, size: 2.5 });
  const spin = d.next() * 0.6 - 0.3;
  const addresses = visit ? [] : [["depot", 0.62, 21], ...(archive ? [["charter", -0.66, 19], ["works", 2.45, 20], ["vault", -1.55, 21], ["cornerstone", 1.5, 20]] : [])];
  for (const [kind, turn, r] of addresses) if (!town.settle([civicPiece(kind, seed)], around(entrance + turn * hand + spin, r), { pull: 0.7, size: 3 })) town.whole = false;
  const placed = layDistricts(town, quarters);
  if (!town.whole && grow < 1.5) return null; // a bigger board is worth a try

  // the built-up part holds all of it, with a street and a row of houses round it
  growArea(town, area, frame, entrance);
  const main = layMainStreets(town, area, square, water, (entrance * Math.PI) / 2);
  openSquare(town, square, entrance, main);
  openMouths(town, area, entrance, main);
  joinStreets(town);
  if (biome === "neon") layWorksites(town);
  layPlaces(town, visit);
  if (style.grid.rings) layRings(town);
  if (style.water === "craters" || style.water === "void") layHoles(town);
  if (water.quays) openQuay(town, water);
  layLanes(town, { x: area.x + 3, y: area.y + 9, w: area.w - 6, h: area.h - 17 }, main.own);

  // the streets are all there: what lies along them
  const ends = closeLoops(board, placed, style, town.roadSeed);
  if (water.quays) buildPiers(board, water, seed);
  paveSides(board, style, seed);
  for (const end of ends) endOf(board, end, seed);
  townStops(town);
  parkRides(town, plazas, door);
  for (const q of placed) if (q.milestone.staked) dressDistrict(board, seed, q); // its fence, before a garden takes the ground
  layHomes(board, style, seed, { within: { x: area.x + 1, y: area.y + 1, w: area.w - 2, h: area.h - 2 }, centre: (x, y) => Math.hypot(x - 12, (y - 9) * 1.3) < (biome === "neon" ? 46 : 33) });
  openYards(board);
  lightStreets(board, seed);
  dressSquares(board, seed, plazas, { x: door.x, y: door.y, w: door.w, h: door.h }, plot);
  for (const q of placed) if (!q.milestone.staked) dressDistrict(board, seed, q);
  plant(board, style, seed, area);

  frame.town = { ...area };
  const found = layTheLand(town, { biome, seed, style, visit, door, frame });
  closeGaps(board, style);
  const whole = town.whole;
  return { ...cutOut(board, { seed, biome, door, placed, hauler, plot, world: frame.world, found, worksites: town.worksites }), whole };
}

// The board with the site and the water on it, as big as the town and its land will need.
function openBoard({ seed, biome, visit, style, entrance, quarters = [], d, grow = 1, reach = null }) {
  const need = 4400 + quarters.reduce((sum, q) => sum + (q.part.box.w + 8) * (q.part.box.h + 8), 0) * 1.7;
  const out = (reach ?? reachOf(style, entrance, d, [Math.sqrt(need) * 1.35, Math.sqrt(need) * 0.95])).map((r) => Math.ceil(r * grow));
  const frame = landFrame({ biome, seed, visit });
  const [east, south, west, north] = frame.margins;
  const spare = 14 + quarters.length * 5; // how much further than planned the town may grow
  const board = new Board(-out[2] - west - spare, -out[3] - north - spare, SITE_W + out[0] + out[2] + east + west + spare * 2, SITE_H + out[1] + out[3] + north + south + spare * 2);
  const area = { x: -out[2], y: -out[3], w: SITE_W + out[0] + out[2], h: SITE_H + out[1] + out[3] };
  const middle = reach ? { square: { x: 0, y: 0, w: SITE_W, h: SITE_H } } : laySquare(board, d, visit);
  const town = new Town(board, style, seed, middle.square);
  town.area = area;
  town.water = layWater(board, reach ? null : style.water, seed, middle.square, area);
  town.sprawl = spare - 2;
  frame.world = null;
  return { ...middle, board, town, frame, area };
}

// The town's box around everything that stands already, and the world's around that.
function growArea(town, area, frame, entrance) {
  const { box, board, water, sprawl } = town;
  const room = town.style.grid.rim + 9;
  const over = [box.x + box.w - area.x - area.w, box.y + box.h - area.y - area.h, area.x - box.x, area.y - box.y];
  // where the Gate is the road out is there already: only when something stands beyond its end
  const sides = over.map((more, side) => ((side === entrance && more < -5) || (water.kind === "coast" && side === 1) ? 0 : Math.max(0, Math.min(sprawl, more + room))));
  area.x -= sides[2];
  area.y -= sides[3];
  area.w += sides[0] + sides[2];
  area.h += sides[1] + sides[3];
  if (sides[entrance]) carryOn(town, area, entrance);
  const [east, south, west, north] = frame.margins;
  const x0 = Math.max(board.x0, area.x - west);
  const y0 = Math.max(board.y0, area.y - north);
  frame.world = { x: x0, y: y0, w: Math.min(board.x0 + board.w, area.x + area.w + east) - x0, h: Math.min(board.y0 + board.h, area.y + area.h + south) - y0 };
}

// The land and the ways to the other places; positions in px on the board.
function layTheLand(town, options) {
  const own = { spots: town.spots, habitats: town.habitats, rides: town.rides, stops: town.stops };
  const { area, board, style } = town;
  const box = { x: area.x * TILE, y: area.y * TILE, w: area.w * TILE, h: area.h * TILE };
  for (const kind of ["street", "yard", "roof"]) own.habitats.push({ kind, ...box });
  if (["river", "stream", "canal"].includes(style.water)) own.habitats.push({ kind: style.water === "stream" ? "cavelake" : "river", ...box });
  if (style.water === "coast") own.habitats.push({ kind: "shore", ...box });
  if (style.water === "void") own.habitats.push({ kind: "void", ...box });
  if (style.water === "craters") own.habitats.push({ kind: "crater", ...box });
  const found = layLand(town, options);
  board.wayout.out = found.exits?.length ?? 0;
  return { exits: found.exits ?? [], spots: [...own.spots, ...(found.spots ?? [])], habitats: [...own.habitats, ...(found.habitats ?? [])], rides: [...own.rides, ...(found.rides ?? [])], stops: [...own.stops.map(({ x, y }) => ({ x, y })), ...(found.stops ?? [])], high: found.high ?? null };
}

// Holes in the ground between the houses: craters on the moon, the void on the other side.
function layHoles(town) {
  const { seed, style, area } = town;
  for (let k = 0; k < 9; k += 1) {
    const e = dice(seed, "crater", k);
    town.place([placePiece("crater", seed, k, style)], { x: area.x + 8 + e.next() * (area.w - 16), y: area.y + 8 + e.next() * (area.h - 16) }, { near: 12, step: 2, join: false });
  }
}

// The waterfront belongs to the town: lanes down to it from the streets behind.
function openQuay(town, { across, quays }) {
  const { board, seed } = town;
  const d = dice(seed, "quay");
  for (let k = d.int(6, 14); k < quays.length - 5; k += d.int(24, 38)) {
    const [t, front] = quays[k];
    if ([k - 2, k + 3].some((j) => quays[j]?.[1] !== front)) continue;
    town.connect([{ x: t, y: across(front - 4), dir: 3 }], 3, { limit: 420 });
  }
  for (const [t, front] of quays) for (let q = 1; q <= 3; q += 1) if (board.has(t, across(front - q))) board.net[board.at(t, across(front - q))] = 1;
}

// A few streets more, where the way around would be long: so there's more than one way to haul a piece.
function closeLoops(board, placed, style, seed) {
  const ends = placed.flatMap((q) => q.part.tails.map((t) => ({ ...t, x: t.x + q.x, y: t.y + q.y, zone: q.index + 1 })));
  if (!ends.length) return ends;
  let steps = stepsFromSite(board);
  let made = 0;
  for (const end of ends) {
    if (made >= 2 + placed.length) break;
    const here = steps[board.at(end.x, end.y)];
    if (here < 0) continue;
    const far = (x, y) => {
      for (const [px, py] of [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]) {
        const s = steps[py * board.w + px];
        if (s < 0 || Math.abs(s - here) < 34) return false;
      }
      return true;
    };
    const way = findWay(board, [{ x: end.x, y: end.y, dir: end.dir }], 2, style, seed, { goal: (x, y) => far(x - board.x0, y - board.y0), limit: 330 });
    if (!way) continue;
    pave(board, way, 2, ROAD, { kind: "side" });
    steps = stepsFromSite(board);
    end.open = true;
    made += 1;
  }
  return ends.filter((end) => !end.open);
}

// Piers out into the sea from the quays, with a boat or two at each.
function buildPiers(board, { across, quays }, seed) {
  const d = dice(seed, "piers");
  let last = -99;
  for (const [t, front] of quays) {
    if (t - last < 13 || t < quays[0][0] + 5 || t > quays.at(-1)[0] - 8 || !d.chance(0.22)) continue;
    const c = across(front - 1);
    const long = d.int(7, 12);
    const width = d.int(2, 3);
    const box = { x: t, y: c + 1, w: width, h: long };
    if (!board.every(box.x - 1, box.y - 1, box.w + 2, box.h + 2, (occ, i) => occ === WET || board.surf[i] === WALK)) continue;
    board.fill(box.x, box.y, box.w, box.h, BRIDGE, WAY);
    last = t + width;
    // boats lie alongside
    const places = [[box.x + width, box.y + d.int(3, long - 1)], [box.x - 4, box.y + d.int(3, long - 1)]];
    for (const [bx, by] of places) if (d.chance(0.8)) moor(board, bx, by, d);
  }
}

// A boat with its keel on row y: only where there's water all around it.
function moor(board, x, y, d) {
  if (!board.every(x, y - 2, 4, 3, (occ) => occ === WET)) return false;
  board.props.push(prop("boat", x * TILE, (y + 1) * TILE - PROPS.boat.h, d));
  return true;
}

// Pavements along the driven streets (everywhere in a big city, along the main street elsewhere), and the places to
// cross the wide ones.
function paveSides(board, style, seed) {
  const { occ, surf, w: W } = board;
  if (style.pavements) {
    const add = [];
    for (let i = W; i < occ.length - W; i += 1) if (occ[i] === FREE && [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1].some((j) => surf[j] === ROAD && occ[j] === WAY && !board.through[j])) add.push(i);
    for (const i of add) {
      surf[i] = WALK;
      occ[i] = WAY;
    }
  }
  // nobody paints stripes on sand, on snow or on the floor of a cave
  if (["sand", "snow", "cave"].includes(style.name)) return;
  for (const street of board.streets) {
    if (street.kind !== "main" || street.width < 3) continue;
    let next = dice(seed, "crossing", ...street.way[0]).int(2, 5);
    for (let k = 2; k < street.way.length - 2; k += 1) {
      if (k < next) continue;
      const upright = street.way[k][0] === street.way[k - 1][0];
      const straight = [k - 1, k, k + 1, k + 2].every((j) => street.way[j] && street.way[k - 2][upright ? 0 : 1] === street.way[j][upright ? 0 : 1]);
      if (!straight) continue;
      const cells = [];
      let ends = 0;
      for (const j of [k, k + 1]) for (let q = -1; q <= street.width; q += 1) {
        const [x, y] = street.way[j];
        const i = board.at(upright ? x + q : x, upright ? y : y + q);
        if (q < 0 || q === street.width) ends += surf[i] === WALK ? 1 : 0;
        else cells.push(i);
      }
      if (ends < 3 || !cells.every((i) => surf[i] === ROAD)) continue;
      for (const i of cells) surf[i] = CROSSING;
      next = k + (style.pavements ? 17 : 26);
    }
  }
}

// A street that leads nowhere leads to something.
function endOf(board, end, seed) {
  const d = dice(seed, "end", end.x, end.y);
  const [dx, dy] = DIRS[end.dir];
  const kind = d.pick(["bigtree", "statue", "bench", "crates", "tree", "planter"]);
  const wide = footOf(kind).w;
  const x = end.x + (dx > 0 ? end.width : dx < 0 ? -wide : Math.floor((end.width - wide) / 2));
  const y = end.y + (dy > 0 ? end.width + (PROPS[kind].h > 24 ? 1 : 0) : dy < 0 ? -1 : Math.floor(end.width / 2));
  if (covers(board, kind, x, y, (occ) => occ === FREE || occ === WAY)) dress(board, kind, x, y, d);
}

// A few more bus stops along the main streets, far from each other.
function townStops(town) {
  const { board, seed } = town;
  const d = dice(seed, "stops");
  const apart = ([x, y], far) => town.stops.every((s) => Math.hypot(s.x / TILE - x, s.y / TILE - y) >= far);
  for (const street of d.shuffle(board.streets.filter((s) => s.kind === "main" && s.width >= 4 && s.way.length > 24))) {
    if (town.stops.length >= 5) return;
    const k = d.int(8, street.way.length - 9);
    if (apart(street.way[k], 34)) busStop(town, street.way, street.width, [k, k + 1, k - 1, k + 2, k - 2, k + 4, k - 4]);
  }
  // where the streets wind it takes a longer look
  for (const street of d.shuffle(board.streets.filter((s) => ["main", "side"].includes(s.kind) && s.width >= 3 && s.way.length > 16))) {
    if (town.stops.length >= 4) return;
    busStop(town, street.way, street.width, Array.from({ length: (street.way.length - 8) >> 1 }, (_, k) => 4 + k * 2).filter((k) => apart(street.way[k], 30)));
  }
}

// What stands about to be ridden: near the square, at the entrance, at a market.
function parkRides(town, plazas, door) {
  const { board, seed, style } = town;
  const kinds = Object.keys(RIDES).filter((kind) => RIDES[kind].places.includes(style.name) && RIDES[kind].on !== "water");
  const d = dice(seed, "rides");
  const places = [door, plazas[1], plazas[0], ...town.spots.filter((s) => ["market", "square"].includes(s.kind)).map((s) => ({ x: s.x / TILE, y: s.y / TILE, w: s.w / TILE, h: s.h / TILE }))];
  let made = 0;
  for (const box of places) for (const kind of made < kinds.length * 2 ? [kinds[made % kinds.length]] : []) {
    const spots = [];
    board.each(box.x, box.y, box.w, box.h, (i, x, y) => {
      if (board.every(x - 1, y - 1, 4, 4, (occ) => occ === FLOOR)) spots.push([x, y]);
    });
    if (!spots.length) continue;
    const [x, y] = d.pick(spots);
    board.fill(x, y, 2, 2, null, KEEP);
    made += 1;
    town.rides.push({ id: `town:${kind}:${made}`, kind, x: (x + 1) * TILE, y: (y + 1) * TILE, dir: d.pick([0, 4]) });
  }
}

// Every yard can be walked into: where a fence shuts one off, a piece of it goes.
function openYards(board) {
  const { occ, w: W } = board;
  const seen = new Uint8Array(occ.length);
  const flood = (from) => {
    const queue = [from];
    seen[from] = 1;
    for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, W, -W]) {
      const j = queue[k] + step;
      if (seen[j] || occ[j] === BUILT || occ[j] === DRESS || occ[j] === WET || board.surf[j] === CLIFF) continue;
      if (j < W || j >= occ.length - W) continue;
      seen[j] = 1;
      queue.push(j);
    }
  };
  flood(board.at(-1, 8));
  const fences = new Map();
  board.props.forEach((p, k) => {
    if (["hedge", "hedgev", "fence", "fencev", "gatepost"].includes(p.kind) && p.x % TILE === 0 && p.y % TILE === 0) fences.set(board.at(p.x / TILE, p.y / TILE), k);
  });
  const gone = new Set();
  for (let round = 0; round < 3; round += 1) for (const [i, k] of fences) {
    if (gone.has(k)) continue;
    const sides = [i - 1, i + 1, i - W, i + W];
    const shut = sides.find((j) => occ[j] === YARD && !seen[j]);
    if (shut === undefined || !sides.some((j) => seen[j])) continue;
    gone.add(k);
    occ[i] = YARD;
    flood(i);
  }
  if (gone.size) board.props = board.props.filter((_, k) => !gone.has(k));
}

// ---------------------------------------------------------------- street furniture

// Lamps along the streets, now on one side, now on the other.
function lightStreets(board, seed) {
  const d = dice(seed, "furniture");
  const { occ, surf } = board;
  const lit = new Map(); // squares of 6 × 6 tiles → the lamps in them
  const light = (x, y) => {
    const key = Math.floor(y / 6) * 4096 + Math.floor(x / 6);
    if (!lit.has(key)) lit.set(key, []);
    lit.get(key).push([x, y]);
  };
  const dark = (x, y) => {
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) if (lit.get((Math.floor(y / 6) + b) * 4096 + Math.floor(x / 6) + a)?.some(([px, py]) => Math.hypot(px - x, py - y) < 6)) return false;
    return true;
  };
  for (const p of board.props) if (p.kind === "lamp") light(Math.floor((p.x + p.w / 2) / TILE), Math.floor((p.y + p.h - 1) / TILE));
  for (const street of board.streets) {
    if (street.kind === "rail" || street.kind === "path") continue;
    const own = dice(seed, "lamps", street.way[0][0], street.way[0][1]);
    let side = own.pick([0, 1]);
    for (let k = own.int(2, 5); k < street.way.length - 1; k += (street.kind === "main" ? 9 : 12) + own.int(-1, 2)) {
      const [x, y] = street.way[k];
      const upright = x === street.way[k - 1][0];
      // beside the street or on its pavement, on this side or else on the other
      const spots = [side, 1 - side].flatMap((q) => [0, 1].map((out) => (upright ? [q ? x + street.width + out : x - 1 - out, y] : [x, q ? y + street.width + out : y - 1 - out])));
      side = 1 - side;
      for (const [lx, ly] of spots) {
        if (!board.has(lx, ly)) continue;
        const i = board.at(lx, ly);
        const pavement = occ[i] === WAY && surf[i] === WALK;
        if (occ[i] !== FREE && !pavement) continue;
        if (pavement && !upright && ly === y - 1 && [BUILT, YARD].includes(board.occAt(lx, ly - 1))) continue; // not before a door
        if (!dark(lx, ly) || !covers(board, "lamp", lx, ly, HIDES_NOTHING)) continue;
        occ[i] = DRESS;
        putProp(board, "lamp", lx, ly, d);
        light(lx, ly);
        break;
      }
    }
  }
}

// The site's square, the ones beside it and the entrance: furniture at the rim, room to walk and drive around each.
function dressSquares(board, seed, plazas, door, plot) {
  const { surf } = board;
  const put = (area, count, kinds, d) => {
    const spots = [];
    board.each(area.x, area.y, area.w, area.h, (i, x, y) => {
      if (board.occ[i] === FLOOR && surf[i] === PLAZA && (plot || x < -2 || y < -2 || x > SITE_W + 1 || y > SITE_H + 1)) spots.push([x, y]);
    });
    let left = count;
    for (const [x, y] of d.shuffle(spots)) {
      if (!left) return;
      const kind = d.pick(kinds);
      const foot = footOf(kind);
      if (!board.every(x - 2, y - 2, foot.w + 4, foot.h + 4, (occ, i) => (occ === FLOOR || occ === FREE || occ === KEEP) && surf[i] !== ROAD) || !covers(board, kind, x, y, HIDES_NOTHING)) continue;
      if (dress(board, kind, x, y, d, { dx: d.int(-2, 2), dy: d.int(-2, 2) })) left -= 1;
    }
  };
  const d = dice(seed, "square");
  // without a build in its middle the square is the market
  if (plot) {
    put(plazas[0], 2, ["statue", "fountain"], d);
    put(plazas[0], 6, ["stall"], d);
    put(plazas[0], 14, ["tree", "bench", "planter", "bench", "tree", "crates", "flowers", "bigtree"], d);
  }
  put(plazas[1], 1, [d.pick(["fountain", "statue", "fountain"])], d);
  put(plazas[1], 3, ["stall", "bench", "planter", "stall"], d);
  put(plazas[0], 9, ["lamp", "bench", "tree", "planter", "lamp", "tree", "flowers", "bin"], d);
  if (plazas[2]) put(plazas[2], 3, ["stall", "tree", "bench"], d);
  put(door, plot ? 11 : 7, ["lamp", "bench", "tree", "planter", "flowers", plot ? "stall" : "lamp"], dice(seed, "door"));
}

// Crates, barrels and bushes beside a district's workshops; around one that waits to be built, a fence with gaps.
function dressDistrict(board, seed, { milestone, part, x: ox, y: oy }) {
  if (!milestone.staked) {
    for (const lot of part.lots) {
      const d = dice(seed, milestone.id, lot.laneKey, lot.row);
      const x = lot.x + ox;
      const y = lot.y + oy;
      for (const [px, py] of d.shuffle([[x - 1, y], [x + LOT_T, y], [x - 1, y + 1], [x + LOT_T, y + 1]]).slice(0, d.int(0, 2))) {
        const kind = d.pick(["crate", "barrel", "crate", "bush", "bin"]);
        if (board.occAt(px, py) === FREE) dress(board, kind, px, py, d);
      }
    }
    return;
  }
  const d = dice(seed, milestone.id, "fence");
  const b = { x: part.box.x + ox, y: part.box.y + oy, w: part.box.w, h: part.box.h };
  for (let x = b.x - 1; x <= b.x + b.w; x += 1) for (const y of [b.y - 1, b.y + b.h]) if (d.chance(0.9) && board.occAt(x, y) === FREE) dress(board, "fence", x, y, d);
  for (let y = b.y; y < b.y + b.h; y += 1) for (const x of [b.x - 1, b.x + b.w]) if (d.chance(0.9) && board.occAt(x, y) === FREE) dress(board, "fencev", x, y, d);
  const sign = { x: part.sign.x + ox, y: part.sign.y + oy };
  let left = 5;
  for (let tries = 0; tries < 60 && left; tries += 1) {
    const x = d.int(b.x, b.x + b.w - 2);
    const y = d.int(b.y, b.y + b.h - 2);
    if (x > sign.x - 3 && x < sign.x + 4 && y > sign.y - 3 && y < sign.y + 6) continue; // the sign can be read
    const kind = d.pick(["crates", "crate", "barrel", "crates", "rock"]);
    if (board.every(x, y, 2, 2, (occ) => occ === KEEP) && covers(board, kind, x, y, (occ) => occ !== BUILT) && dress(board, kind, x, y, d, { over: true })) left -= 1;
  }
}

// What's parked below the streets, and what grows between the houses: more of it in some places than in others. Further
// from them it's the land's.
function plant(board, style, seed, area) {
  const s = hashString(`${seed}|green`) & 0xffff;
  const { occ } = board;
  const near = nearness(board);
  const own = homeOf(style).green;
  const list = [];
  board.each(area.x + 1, area.y + 1, area.w - 2, area.h - 2, (i, x, y) => {
    if (occ[i] === FREE && near[i] < 5) list.push([i, x, y]);
  });
  for (const [i, x, y] of list) {
    if (occ[i] !== FREE) continue;
    const roll = noise(x, y, s);
    if (roll > 0.75) continue;
    const d = dice(s, x, y);
    if (near[i] <= 2 && board.occAt(x, y - 1) === WAY && roll < 0.05 && board.every(x, y, 3, 2, (o) => o === FREE)) {
      dress(board, "parked", x, y, d);
      continue;
    }
    if (roll >= style.green * (0.25 + smooth(x, y, 7, s + 1) * 1.1) * (near[i] > 3 ? 1.25 : 0.8)) continue;
    const kind = d.chance(0.25) ? d.weighted(own) : d.pick(["tree", "tree", "bigtree", "bush", "tree", "bush", "flowers", "rock"]);
    // a crown hides neither a front nor a street, and doesn't stand in the next one
    if (PROPS[kind].h > 16 && (!covers(board, kind, x, y, (o) => HIDES_NOTHING(o) && o !== WAY) || !board.every(x - 1, y - 1, 3, 2, (o) => o !== DRESS))) continue;
    dress(board, kind, x, y, d, { dx: d.int(-3, 3), dy: d.int(-3, 3) });
  }
}

// Nothing is planned yet: a clearing in the wild with the Gate and Sveta, a path, and a piece of ground pegged out for
// whatever comes. The land around it is there already, with the ways to the other places.
export function planClearing({ seed, biome }) {
  const style = STYLES[biome] ?? STYLES.meadow;
  const d = dice(seed, biome, "clearing");
  const s = hashString(`${seed}|clearing`) & 0xffff;
  const entrance = GATE_SIDE[biome] ?? 2;
  const reach = [24, 20, 24, 18];
  reach[entrance] = entrance % 2 ? 26 : 34;
  const { board, town, frame, area } = openBoard({ seed, biome, visit: false, style, entrance, d, reach });
  // the entrance square, small: the Gate on the side people come from, Sveta's stand, a way across
  const floor = d.chance(0.5) ? ALLEY : PLAZA;
  const mirror = entrance === 0;
  const flip = (x, w) => (mirror ? 14 - x - w : x);
  const south = entrance === 1;
  blob(board, 7, 5, 8.4, 5.4, floor, FLOOR, s, 0.4);
  board.fill(0, 3, 14, 4, floor, FLOOR);
  if (entrance % 2) board.fill(4, south ? 5 : 0, 6, 5, floor, FLOOR);
  putThing(board, "gate", entrance % 2 ? 5 : flip(0, 4), entrance === 1 ? 7 : 0);
  putThing(board, "stand", entrance % 2 ? 10 : flip(d.int(8, 9), 4), d.int(0, 1));
  const strip = { x: entrance % 2 ? 0 : flip(0, 13), y: 4, w: 13, h: 2 };
  board.fill(strip.x, strip.y, strip.w, strip.h, null, KEEP);
  const gx = Math.floor(board.things[0].x / TILE) + 1;
  board.fill(gx, Math.min(4, south ? 5 : 3), 2, south ? 7 : 2, null, KEEP);
  board.each(strip.x, strip.y, strip.w, strip.h, (i) => (board.net[i] = 1));
  if (entrance % 2) board.each(gx, south ? 5 : 0, 2, south ? 7 : 5, (i) => {
    if (board.occ[i] !== BUILT) board.net[i] = 1;
  });
  town.box = { x: 0, y: 0, w: 14, h: 11 };
  const door = { x: 0, y: 0, w: 14, h: 11, strip, arch: gx, bike: { x: 0, y: 0 } };
  layRound(town, door, entrance, area);
  // the path, and the ground it leads to
  const plot = { x: mirror ? -13 - d.int(0, 2) : 16 + d.int(0, 2), y: 7 + d.int(0, 2), w: 10, h: 6 };
  const way = findWay(board, [{ x: mirror ? 0 : 12, y: 5 }], 2, style, s, { goal: (x, y) => x >= plot.x + 2 && x < plot.x + plot.w - 3 && y >= plot.y - 1, limit: 900 });
  if (way) pave(board, way, 2, ALLEY);
  const own = dice(seed, "pegs");
  board.each(plot.x + 1, plot.y + 1, plot.w - 2, plot.h - 2, (i) => {
    if (board.occ[i] === FREE) board.surf[i] = SURFACE.LOT;
  });
  for (let x = plot.x; x < plot.x + plot.w; x += 1) for (const y of [plot.y, plot.y + plot.h - 1]) if (own.chance(0.72)) dress(board, "fence", x, y, own);
  for (let y = plot.y + 1; y < plot.y + plot.h - 1; y += 1) for (const x of [plot.x, plot.x + plot.w - 1]) if (own.chance(0.72)) dress(board, "fencev", x, y, own);
  dress(board, "crates", plot.x + 2, plot.y + 3, own);
  dress(board, "barrel", plot.x + plot.w - 3, plot.y + 2, own);
  board.keep(plot.x, plot.y, plot.w, plot.h);
  growArea(town, area, frame, entrance);
  town.mouths = [{ ...town.round.out, side: entrance }];
  lightStreets(board, seed);
  plant(board, { ...style, green: Math.max(0.3, style.green) }, seed, area);
  frame.town = { ...area };
  const found = layTheLand(town, { biome, seed, style, visit: false, door, frame });
  closeGaps(board, style);
  return cutOut(board, { seed, biome, door, placed: [], hauler: null, world: frame.world, found });
}
