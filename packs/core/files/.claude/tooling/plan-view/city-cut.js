// Loxper city: the finished world, cut out of the planner's board. Turns tiles into px from the world's own corner, works
// out what nobody walks through (mask, solid), where a boat goes (sea) and where one drives (drive). Pure.

import { LOT, PROPS, SITE, SURFACE, THING_SIZES, TILE } from "./city-kit.js";
import { doorOf, houseFoot } from "./city-houses.js";
import { THING_OF_ROUTE, routeOf } from "./world-map.js";
import { hashString } from "./world-art.js";
import { BUILT, DRESS, FREE, KEEP, WAY, WET, YARD, blockedTiles, corners, dice, unite } from "./city-board.js";
import { driveGraph } from "./city-streets.js";

const { WATER, EDGE, CLIFF, BRIDGE } = SURFACE;
export const CELL = 4; // px: how finely the mask knows a wall
const PER = TILE / CELL;

const STREET_NAMES = {
  meadow: ["Mill Street", "Bridge Road", "Orchard Lane", "Baker's Row", "Willow Way", "Miller's Lane", "Church Street", "Swan Lane", "Apple Street", "Ferry Road", "Smith's Lane", "Hay Street", "Linden Street", "Goose Lane", "Garden Street", "Old Well Road", "Clover Lane", "Schoolhouse Road"],
  sand: ["Spice Street", "Well Lane", "Lantern Way", "Potter's Lane", "Palm Street", "Weaver's Row", "Caravan Road", "Copper Lane", "Fig Street", "Salt Road", "Dune Lane", "Star Alley", "Date Street", "Dyer's Row", "Shade Lane", "Camel Road", "Saffron Street", "Moon Gate Road"],
  snow: ["Pine Road", "Lift Lane", "Chimney Lane", "Sled Street", "Wolf Path", "Fir Lane", "Baker's Climb", "Ridge Road", "Ice Lane", "Woodcutter's Way", "Bell Path", "High Lane", "Lake Road", "Hut Lane", "Frost Street", "Goat Path"],
  neon: ["Signal Avenue", "Canal Street", "Static Row", "Neon Lane", "Vector Street", "Night Market", "Echo Street", "Circuit Row", "Volt Street", "Pixel Lane", "Mirror Street", "Late Street", "Zero Avenue", "Cable Street", "Rain Street", "Tower Row", "Ghost Lane", "Loop Street", "Laser Road", "Noodle Alley"],
  rust: ["Furnace Road", "Hammer Lane", "Coal Street", "Boiler Row", "Anvil Road", "Slag Lane", "Rivet Street", "Crane Road", "Chain Lane", "Bolt Street", "Smelter Way", "Gear Lane", "Works Road", "Ember Street", "Shift Row", "Whistle Lane"],
  harbor: ["Harbour Street", "Rope Lane", "Anchor Road", "Fish Street", "Sailmaker's Row", "Customs Road", "Gull Lane", "Pier Road", "Net Lane", "Lighthouse Road", "Tar Lane", "Captain's Row", "Cooper's Lane", "Tide Street", "Compass Road", "Mast Lane"],
  orbit: ["Corridor A", "Corridor B", "Ring Road", "Airlock Way", "Crater Road", "Relay Street", "Lander Road", "Corridor C", "Dust Lane", "Antenna Way", "Module Row", "Far Side Road", "Corridor D", "Apollo Road", "Quiet Sea Road", "Earthrise Way"],
  cave: ["Lantern Row", "Deep Street", "Echo Lane", "Mushroom Lane", "Drip Street", "Old Shaft Road", "Crystal Row", "Miner's Steps", "Warm Stone Road", "Root Lane", "Bat Lane", "Ember Steps", "Low Street", "Glow Lane"],
  rift: ["Never Street", "Backward Lane", "The Long Second", "Upside Row", "Almost Road", "Other Street", "Echo Before", "Loop Lane", "Half Past Road", "Sideways", "The Way Round", "Soft Street"],
};

// A box in px, in cells: a wall stops you where you see it, half a cell more or less.
function cellsOf({ x, y, w, h }) {
  const x0 = Math.round(x / CELL);
  const y0 = Math.round(y / CELL);
  return [x0, y0, Math.max(x0 + 1, Math.round((x + w) / CELL)), Math.max(y0 + 1, Math.round((y + h) / CELL))];
}

// Pairs of walls, one to the left of the other, with less between them than somebody needs to pass (px).
const NARROW = 13;
function besides(feet) {
  const rows = new Map();
  for (const f of feet) for (let y = Math.floor(f.y / 64); y <= Math.floor((f.y + f.h) / 64); y += 1) {
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push(f);
  }
  const out = [];
  for (const row of rows.values()) {
    row.sort((a, b) => a.x - b.x);
    row.forEach((a, k) => {
      for (let j = k + 1; j < row.length && row[j].x < a.x + a.w + NARROW; j += 1) if (row[j].x > a.x + a.w && row[j].y < a.y + a.h && a.y < row[j].y + row[j].h) out.push([a, row[j]]);
    });
  }
  return out;
}

// The furniture, without what stands where one drives: a road through a fence is a gap in the fence.
const LANES = 24; // px from the middle of a street to the outer side of a car in its lane
const ROUND = 11; // the roundabout has one lane, in the middle
function offTheLanes(props, drive) {
  const road = new Map(); // by squares of 32 px: points along the streets
  const put = (x, y, r) => {
    const key = `${x >> 5},${y >> 5}`;
    if (!road.has(key)) road.set(key, []);
    road.get(key).push([x, y, r]);
  };
  for (const { points, kind } of drive.edges) for (let k = 1; k < points.length; k += 1) {
    const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
    for (let i = 0; i <= steps; i += 1) put(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps, kind === "ring" ? ROUND : LANES);
  }
  const inTheWay = ({ x, y, w, h }) => {
    for (let cy = (y - LANES) >> 5; cy <= (y + h + LANES) >> 5; cy += 1) for (let cx = (x - LANES) >> 5; cx <= (x + w + LANES) >> 5; cx += 1) {
      for (const [px, py, r] of road.get(`${cx},${cy}`) ?? []) if (Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h)) < r) return true;
    }
    return false;
  };
  return props.filter((p) => {
    const { solid, solids } = PROPS[p.kind];
    return !solid || !(solids ?? [solid]).some((r) => inTheWay({ x: p.x + r.x, y: p.y + r.y, w: r.w, h: r.h }));
  });
}

// Whether somebody who came on foot stands within a step of (x, y) px.
function nearSeen(seen, tilesW, x, y) {
  for (let ty = Math.floor((y - 14) / TILE); ty <= Math.floor((y + 14) / TILE); ty += 1) for (let tx = Math.floor((x - 14) / TILE); tx <= Math.floor((x + 14) / TILE); tx += 1) {
    if (seen[ty * tilesW + tx] && Math.hypot(tx * TILE + 8 - x, ty * TILE + 8 - y) <= 14) return true;
  }
  return false;
}

// The furniture on the shortest way from a door to where people get to. bare: solid also without any furniture.
function wayOut(bare, solid, seen, tilesW, start, props) {
  const from = new Map([[start, -1]]);
  const queues = [[start], []]; // over open ground first
  for (let n = 0; n < 900 && (queues[0].length || queues[1].length); n += 1) {
    if (!queues[0].length) queues.reverse();
    const j = queues[0].shift();
    if (seen[j]) {
      const way = new Set();
      for (let k = j; k >= 0; k = from.get(k)) way.add(k);
      return props.filter((p) => {
        const { solid: one, solids } = PROPS[p.kind];
        let on = false;
        for (const r of one ? solids ?? [one] : []) blockedTiles({ x: p.x + r.x, y: p.y + r.y, w: r.w, h: r.h }, (tx, ty) => (on ||= way.has(ty * tilesW + tx)));
        return on;
      });
    }
    for (const step of [1, -1, tilesW, -tilesW]) {
      const to = j + step;
      if (to < 0 || to >= bare.length || bare[to] || from.has(to)) continue;
      from.set(to, j);
      queues[solid[to] ? 1 : 0].push(to);
    }
  }
  return [];
}

/**
 * board: the town and its land · world: which part of it, in tiles · found: what the land has added, in px on the board
 * ({ exits, spots, habitats, rides, stops, high }). → what planCity returns.
 */
export function cutOut(board, { seed, biome, door, placed, hauler, plot = null, world, found = {}, wild = null, worksites = [] }) {
  const { w: tilesW, h: tilesH } = world;
  const surface = new Uint8Array(tilesW * tilesH);
  const taken = new Uint8Array(tilesW * tilesH);
  const high = found.high ? new Uint8Array(tilesW * tilesH) : null;
  for (let y = 0; y < tilesH; y += 1) {
    const from = board.at(world.x, world.y + y);
    for (let x = 0; x < tilesW; x += 1) {
      const i = from + x;
      const j = y * tilesW + x;
      surface[j] = wild?.(i) ? (biome === "harbor" ? WATER : EDGE) : board.surf[i];
      taken[j] = board.occ[i];
      if (high) high[j] = found.high[i];
    }
  }
  // from here on everything is in px from the world's own corner
  const ox = world.x * TILE;
  const oy = world.y * TILE;
  const [W, H] = [tilesW * TILE, tilesH * TILE];
  const move = (list) => (list ?? []).map((item) => ({ ...item, x: item.x - ox, y: item.y - oy }));
  const moved = (at) => (at ? { ...at, x: at.x - ox, y: at.y - oy } : at ?? null);
  const box = (b) => ({ x: b.x * TILE - ox, y: b.y * TILE - oy, w: b.w * TILE, h: b.h * TILE });
  const within = (p) => p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.y + p.h <= H;
  const site = { x: -ox, y: -oy };
  const props = move(board.props).filter((p) => (p.kind === "boat" ? within(p) : p.x + p.w > 0 && p.y + p.h > 0 && p.x < W && p.y < H));
  const buildings = move(board.buildings).filter(within).map((b, index) => ({ id: `b${index + 1}`, ...b, yard: b.yard ? box(b.yard) : null }));
  const things = move(board.things);
  const districts = placed.map((q) => {
    const at = (b) => box({ ...b, x: b.x + q.x, y: b.y + q.y });
    const lots = q.part.lots.map((lot) => ({ ...lot, x: (lot.x + q.x) * TILE - ox, y: (lot.y + q.y) * TILE - oy, seed: hashString(`${seed}|${lot.taskId ?? lot.laneKey + lot.row}`) % 1000003 }));
    const lanes = [...q.part.lanes].map(([key, streets]) => ({ id: streets[0].id, key, ...unite(streets.map((street) => at(street.box))), sign: at({ ...streets[0].sign, w: 2, h: 2 }) }));
    return { id: q.milestone.id, index: q.index, staked: Boolean(q.milestone.staked), rect: at(q.part.box), lots, lanes, sign: at({ ...q.part.sign, w: 3, h: 3 }), entrance: { x: at({ x: 0, y: 0, w: 3, h: 3 }).x + 24, y: at({ x: 0, y: 0, w: 3, h: 3 }).y + 24 } };
  });
  const exits = (found.exits ?? []).map((exit) => ({ ...exit, at: moved(exit.at), ask: moved(exit.ask), arrive: moved(exit.arrive), boat: moved(exit.boat), out: exit.out ? exit.out.map(([x, y]) => [x - ox, y - oy]) : null }));

  // ---- what one drives on
  const px = ([x, y]) => [x * TILE - ox, y * TILE - oy];
  const { ring } = board.wayout;
  const graph = driveGraph(board, { ...ring, rx: ring.rx * 0.94, ry: ring.ry * 0.94 });
  const drive = {
    nodes: graph.nodes.map(({ x, y, out }) => ({ x: x * TILE - ox, y: y * TILE - oy, ...(out ? { out } : {}) })),
    edges: graph.edges.map((edge) => ({ ...edge, width: edge.width * TILE, points: edge.points.map(px) })),
  };

  // ---- what nobody walks through, in cells of 4 px
  const gate = things.find((t) => t.kind === "gate");
  const spawn = { x: gate.x + 32, y: gate.y + 58 };
  const feet = buildings.flatMap((b) => houseFoot(b, biome));
  const isles = (found.spots ?? []).filter((spot) => spot.island).map((spot) => ({ x: spot.x / TILE - world.x, y: spot.y / TILE - world.y, w: spot.w / TILE, h: spot.h / TILE }));
  const walk = (list) => {
    const mask = new Uint8Array(tilesW * PER * tilesH * PER);
    const solid = new Uint8Array(tilesW * tilesH);
    const cw = tilesW * PER;
    const ch = tilesH * PER;
    const fillTile = (tx, ty) => {
      for (let y = ty * PER; y < ty * PER + PER; y += 1) mask.fill(1, y * cw + tx * PER, y * cw + tx * PER + PER);
      solid[ty * tilesW + tx] = 1;
    };
    for (let ty = 0; ty < tilesH; ty += 1) for (let tx = 0; tx < tilesW; tx += 1) {
      const s = surface[ty * tilesW + tx];
      if (s === WATER || s === EDGE || s === CLIFF || !tx || !ty || tx === tilesW - 1 || ty === tilesH - 1) fillTile(tx, ty);
    }
    const wall = (item, rects, post = false) => {
      for (const r of rects) {
        const at = { x: item.x + r.x, y: item.y + r.y, w: r.w, h: r.h };
        const [x0, y0, x1, y1] = cellsOf(at);
        for (let y = Math.max(0, y0); y < Math.min(ch, y1); y += 1) mask.fill(1, y * cw + Math.max(0, x0), y * cw + Math.max(0, Math.min(cw, x1)));
        if (post) blockedTiles(at, (tx, ty) => {
          if (tx >= 0 && ty >= 0 && tx < tilesW && ty < tilesH) solid[ty * tilesW + tx] = 1;
        });
      }
    };
    const none = { x: 0, y: 0 };
    for (const t of things) wall(t, THING_SIZES[t.kind].solids, true);
    for (const exit of exits) wall(exit.at, THING_SIZES[THING_OF_ROUTE[routeOf(exit.route).kind]].solids, true);
    for (const district of districts) {
      for (const lane of district.lanes) if (lane.id && !district.staked) wall({ x: lane.sign.x, y: lane.sign.y + 8 }, THING_SIZES.lanesign.solids, true);
      for (const lot of district.lots) if (lot.taskId) wall(lot, LOT.solids, true);
    }
    wall(none, feet, false);
    // houses that stand wall to wall have nothing between them, whatever their eaves do
    for (const [a, b] of besides(feet)) wall(none, [{ x: a.x + a.w, y: Math.max(a.y, b.y), w: b.x - a.x - a.w, h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) }], false);
    for (const p of list) {
      const { solid: one, solids } = PROPS[p.kind];
      if (one) wall(p, solids ?? [one], true);
    }
    if (!plot && hauler) wall(site, [...SITE.solids, SITE.crane.solid, SITE.plans.solid], true);
    // a tile is solid when nobody can stand in its middle
    for (let ty = 0, j = 0; ty < tilesH; ty += 1) for (let tx = 0; tx < tilesW; tx += 1, j += 1) {
      if (solid[j]) continue;
      const c = (ty * PER + 1) * cw + tx * PER + 1;
      if (mask[c] || mask[c + 1] || mask[c + cw] || mask[c + cw + 1]) solid[j] = 1;
    }
    // and what looks like a way from one tile's middle to the next one's is one
    for (let ty = 0, j = 0; ty < tilesH; ty += 1) for (let tx = 0; tx < tilesW; tx += 1, j += 1) {
      if (solid[j]) continue;
      const c = (ty * PER + 1) * cw + tx * PER + 1;
      if (tx + 1 < tilesW && !solid[j + 1] && (mask[c + 2] || mask[c + 3] || mask[c + cw + 2] || mask[c + cw + 3])) solid[mask[c + 2] || mask[c + cw + 2] ? j : j + 1] = 1;
      if (!solid[j] && ty + 1 < tilesH && !solid[j + tilesW]) {
        const [p, q] = [c + cw * 2, c + cw * 3];
        if (mask[p] || mask[p + 1] || mask[q] || mask[q + 1]) solid[mask[p] || mask[p + 1] ? j : j + tilesW] = 1;
      }
    }

    // pockets nobody can get to count as built up, so nothing is ever put there
    const seen = new Uint8Array(tilesW * tilesH);
    const queue = [Math.floor((spawn.y - 1) / TILE) * tilesW + Math.floor(spawn.x / TILE)];
    seen[queue[0]] = 1;
    for (let k = 0; k < queue.length; k += 1) for (const step of [1, -1, tilesW, -tilesW]) {
      const j = queue[k] + step;
      if (seen[j] || solid[j]) continue;
      seen[j] = 1;
      queue.push(j);
    }
    // An island is the exception: whoever steps off a boat can walk about on it (the mask), and it's still no way for
    // anybody on foot (`solid`), so no townsperson ends up there.
    for (let j = 0; j < solid.length; j += 1) if (!seen[j] && !solid[j]) {
      const [tx, ty] = [j % tilesW, Math.floor(j / tilesW)];
      if (isles.some((isle) => tx >= isle.x && ty >= isle.y && tx < isle.x + isle.w && ty < isle.y + isle.h)) solid[j] = 1;
      else fillTile(tx, ty);
    }
    return { mask, solid, seen };
  };
  let kept = offTheLanes(props, drive);
  let { mask, solid, seen } = walk(kept);
  // whatever stands in front of a door or a thing, so that nobody gets to it, isn't there
  const doors = buildings.map((b) => {
    const door = doorOf(b, biome);
    return [b.x + door.x, b.y + door.y + 6];
  });
  const fronts = things.map((t) => [t.x + THING_SIZES[t.kind].w / 2, t.y + THING_SIZES[t.kind].h + 6]);
  for (let again = 0; again < 3; again += 1) {
    const shut = [...doors.filter(([x, y]) => !nearSeen(seen, tilesW, x, y)), ...fronts.filter(([x, y]) => !seen[Math.floor(y / TILE) * tilesW + Math.floor(x / TILE)])];
    if (!shut.length) break;
    const bare = walk([]).solid;
    const gone = new Set(shut.flatMap(([x, y]) => wayOut(bare, solid, seen, tilesW, Math.floor(y / TILE) * tilesW + Math.floor(x / TILE), kept)));
    if (!gone.size) break;
    kept = kept.filter((p) => !gone.has(p));
    ({ mask, solid, seen } = walk(kept));
  }

  // of a yard, the part where one can stand
  for (const b of buildings) {
    if (!b.yard) continue;
    let [x0, y0, x1, y1, open] = [Infinity, Infinity, -1, -1, 0];
    for (let ty = b.yard.y / TILE; ty < (b.yard.y + b.yard.h) / TILE; ty += 1) for (let tx = b.yard.x / TILE; tx < (b.yard.x + b.yard.w) / TILE; tx += 1) {
      if (solid[ty * tilesW + tx]) continue;
      [x0, y0, x1, y1, open] = [Math.min(x0, tx), Math.min(y0, ty), Math.max(x1, tx), Math.max(y1, ty), open + 1];
    }
    b.yard = open > 2 ? { x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE } : null;
  }

  // ---- names and streets
  const names = dice(seed, "names").shuffle(STREET_NAMES[biome] ?? STREET_NAMES.meadow);
  let named = 0;
  const streets = board.streets.filter((street) => street.way.length > 3).map((street) => ({
    name: !street.laneKey && !["out", "alley", "path"].includes(street.kind) && street.way.length > 9 ? names[named++] ?? null : null,
    kind: street.kind,
    laneKey: street.laneKey ?? null,
    width: street.width * TILE,
    points: corners(street.way).map(([x, y]) => [(x + street.width / 2) * TILE - ox, (y + street.width / 2) * TILE - oy]),
  }));
  // a stop where no bus gets to is a bench with a roof
  const passed = (stop) => drive.edges.some(({ points }) => points.some(([bx, by], k) => {
    const [ax, ay] = points[Math.max(0, k - 1)];
    const long = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = long ? Math.max(0, Math.min(1, ((stop.x - ax) * (bx - ax) + (stop.y - ay) * (by - ay)) / long)) : 0;
    return Math.hypot(ax + (bx - ax) * t - stop.x, ay + (by - ay) * t - stop.y) < 48;
  }));
  const [rx, ry] = px([ring.x, ring.y]);
  const strip = box({ ...door.strip, x: door.strip.x + door.x, y: door.strip.y + door.y });
  const city = {
    tilesW, tilesH, surface, solid, mask, sea: seaOf(surface, tilesW, tilesH, biome), high, props: kept, buildings, things, districts, streets, site: null, spawn, strip, parking: null,
    wayout: { ring: { x: rx, y: ry, rx: ring.rx * TILE, ry: ring.ry * TILE } },
    exits, spots: move(found.spots), habitats: move(found.habitats), rides: move(found.rides), stops: move(found.stops).filter(passed), drive,
    worksites: worksites.map((w) => ({ ...moved(w), drop: moved(w.drop), stack: moved(w.stack) })), plot: plot && box(plot),
  };
  if (!hauler) return city;
  const bike = box({ x: door.bike.x + door.x, y: door.bike.y + door.y, w: 2, h: 2 });
  const tractor = box({ ...hauler, w: 6, h: 2 });
  return {
    ...city,
    site: plot ? null : site,
    parking: { bike: { x: bike.x + 16, y: bike.y + 16, dir: spawn.x < strip.x + strip.w / 2 ? 0 : 4 }, hauler: { x: tractor.x + 74, y: tractor.y + 16, dir: 0 } },
  };
}

// Where a boat can go: open water that hangs together and is big enough. Frozen lakes, craters and the void aren't water.
const SAILED = new Set(["meadow", "harbor", "sand", "neon", "cave"]);
function seaOf(surface, w, h, biome) {
  const sea = new Uint8Array(w * h);
  if (!SAILED.has(biome)) return sea;
  const seen = new Uint8Array(w * h);
  for (let start = 0; start < surface.length; start += 1) {
    if (seen[start] || surface[start] !== WATER) continue;
    const queue = [start];
    seen[start] = 1;
    for (let k = 0; k < queue.length; k += 1) {
      const x = queue[k] % w;
      for (const [step, ok] of [[1, x < w - 1], [-1, x > 0], [w, true], [-w, true]]) {
        const j = queue[k] + step;
        if (!ok || j < 0 || j >= surface.length || seen[j] || surface[j] !== WATER) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
    if (queue.length >= 260) for (const j of queue) sea[j] = 1;
  }
  return sea;
}
