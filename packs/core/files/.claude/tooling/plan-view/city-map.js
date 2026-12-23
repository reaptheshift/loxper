// Loxper city: view 1, the whole place as an illustrated map. Pure painting, no DOM.
//
//   paintCityMap(s, world, info)           the map, as big as VIEW
//   mapSpot(world, x, y, player)           what was clicked on it

import { PROPS, SITE, SURFACE, TILE } from "./city-kit.js";
import { box, gridSurface, INK, mix, OUTLINE, outlinedText, paintFx, STATUS_COLOR, STATUS_LABEL, text, textWidth, VIEW, withAlpha } from "./world-art.js";
import { classAt, factsOf } from "./city-ground.js";
import { BAYER, P, blend, blit, hash8, picture, ring, smooth, tones } from "./pixel-kit.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE } = SURFACE;

// ---------------------------------------------------------------- view 1: the whole city as an illustrated map

// Clearer and simpler than the real ground: at a sixth of the size only shapes and colours are left.
const MAP_LOOK = {
  meadow: { ground: ["#6fae4c", "#66a545"], road: "#e3cd9f", paved: "#efe0bf", park: "#4f9643", water: "#3f86cc", shore: "#a5d4f2", deep: "#3577ba", lot: "#a87f4e", edge: ["#2f6d3f", "#275d38"], line: "#4c7f38", site: "#b9b2a8" },
  sand: { ground: ["#e6c384", "#dfba78"], road: "#b98e55", paved: "#f6e8c0", park: "#93ab56", water: "#35a3b3", shore: "#a8e6df", deep: "#2b8d9e", lot: "#c9a062", edge: ["#d4a962", "#cb9e57"], line: "#a97f45", site: "#cdbb94" },
  snow: { ground: ["#edf2f8", "#e2eaf3"], road: "#a3b0c4", paved: "#c6d0de", park: "#d3e3f0", water: "#86c2e2", shore: "#ffffff", deep: "#74b3d6", lot: "#b9bfca", edge: ["#9db7cf", "#91adc7"], line: "#9aa9bd", site: "#a7b1c0" },
  neon: { ground: ["#251f47", "#211b40"], road: "#4c5290", paved: "#5b4f98", park: "#1f6262", water: "#2f58c4", shore: "#86b2ff", deep: "#2447a2", lot: "#4a4270", edge: ["#141029", "#110d24"], line: "#15112b", site: "#4a5164" },
  rust: { ground: ["#8a5430", "#814c2a"], road: "#33231a", paved: "#b08a62", park: "#77722f", water: "#6c7d4c", shore: "#a3b273", deep: "#5a6a40", lot: "#6b4022", edge: ["#4c2f1e", "#432919"], line: "#5a341a", site: "#8d8a86" },
  harbor: { ground: ["#a9bcb6", "#a1b5af"], road: "#5c6876", paved: "#dfe4e1", park: "#74ab5f", water: "#23789f", shore: "#9fdcec", deep: "#1b6388", lot: "#b08d5c", edge: ["#1b6388", "#195d80"], line: "#7d918b", site: "#a8adb3" },
  orbit: { ground: ["#a3a7b5", "#9a9eac"], road: "#525868", paved: "#dfe3ea", park: "#3f9a6a", water: "#41307f", shore: "#a893ee", deep: "#33256a", lot: "#7d8394", edge: ["#7c8293", "#737989"], line: "#6d7282", site: "#b9bdc8" },
};
const STAGE_TINT = { draft: "#d6bf98", approved: "#5b9bff", verified: "#2DD4BF", done: "#4ADE80" };
const MAP_TOP = 18; // the strip with the title
const MAP_FOOT = 19; // the strip that names the chosen district

const maps = new WeakMap();
// The world's place on the screen, and everything about it that never moves.
function stillMap(world) {
  let known = maps.get(world);
  if (known?.w === VIEW.w && known.h === VIEW.h) return known;
  const facts = factsOf(world);
  const [ww, wh] = [facts.w * TILE, facts.h * TILE];
  // a small world stays small: the wild around it fills the screen
  const k = Math.min(0.3, (VIEW.w - 12) / ww, (VIEW.h - MAP_TOP - MAP_FOOT - 4) / wh);
  const ox = Math.round((VIEW.w - ww * k) / 2);
  const oy = MAP_TOP + 2 + Math.round((VIEW.h - MAP_TOP - MAP_FOOT - 4 - wh * k) / 2);
  known = { w: VIEW.w, h: VIEW.h, k, X: (x) => Math.round(ox + (Number(x) || 0) * k), Y: (y) => Math.round(oy + (Number(y) || 0) * k) };
  known.picture = paintStillMap(world, facts, known, ox, oy);
  maps.set(world, known);
  return known;
}

function paintStillMap(world, facts, { k, X, Y }, ox, oy) {
  const name = facts.biome.name;
  const look = MAP_LOOK[name];
  const g = gridSurface(VIEW.w, VIEW.h);
  const { w: W, h: H } = VIEW;
  const cls = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) cls[y * W + x] = classAt(facts, Math.floor((x + 0.5 - ox) / k), Math.floor((y + 0.5 - oy) / k));
  const [ga, gb] = look.ground.map(P);
  const [ea, eb] = look.edge.map(P);
  const flat = { [ROAD]: P(look.road), [CROSSING]: P(look.road), [BRIDGE]: P(mix(look.road, "#7a4a26", 0.45)), [WALK]: P(look.paved), [PLAZA]: P(look.paved), [PARK]: P(look.park), [WATER]: P(look.water), [LOT]: P(look.lot), [ALLEY]: P(mix(look.lot, look.ground[0], 0.4)), [SLAB]: P(look.site) };
  const [shore, deep, line] = tones(look.shore, look.deep, look.line);
  const streetEdge = P(mix(look.road, OUTLINE, name === "neon" ? 0 : 0.38));
  const soft = (c) => c === GROUND || c === PARK || c === EDGE || c === LOT || c === ALLEY;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      const c = cls[i];
      const up = y ? cls[i - W] : c;
      const left = x ? cls[i - 1] : c;
      const down = y < H - 1 ? cls[i + W] : c;
      const q = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const v = smooth(x, y, 17, facts.seed + 5) + (q - 0.5) * 0.12;
      let color = c === GROUND ? (v > 0.52 ? ga : gb) : c === EDGE ? (v > 0.5 ? ea : eb) : flat[c];
      if (c === WATER) {
        if (up !== WATER || left !== WATER) color = up !== WATER && up !== BRIDGE ? line : shore;
        else if (down !== WATER || cls[i + 1] !== WATER || (y > 1 && cls[i - 2 * W] !== WATER)) color = shore;
        else if (v > 0.55) color = deep;
      } else if (c === ROAD && soft(down)) color = streetEdge;
      else if ((c === WALK || c === PLAZA) && (soft(down) || down === WATER)) color = P(mix(look.paved, OUTLINE, 0.3));
      else if (c === PARK && down !== PARK) color = P(mix(look.park, OUTLINE, 0.28));
      else if (c === EDGE && (up !== EDGE || left !== EDGE)) color = blend(ea, line, 0.5);
      g.data[i] = color;
    }

  // little pictures, from the back to the front
  const list = [];
  for (let gy = 0; gy < H / 6; gy += 1) for (let gx = 0; gx < W / 7; gx += 1) {
    const a = hash8(gx, gy, facts.seed + 77);
    const x = gx * 7 + (a & 7);
    const y = gy * 6 + ((a >> 3) & 7);
    const c = cls[Math.min(H - 1, y) * W + Math.min(W - 1, x)];
    const all = [[-3, 0], [3, 0], [0, -4]].every(([dx, dy]) => cls[Math.max(0, Math.min(H - 1, y + dy)) * W + Math.max(0, Math.min(W - 1, x + dx))] === c);
    if (!all) continue;
    if (c === EDGE && a < { meadow: 236, snow: 236, neon: 150, rust: 120, sand: 84, orbit: 60 }[name]) list.push([y, () => mapWild(g, name, look, x, y, a)]);
    else if (c === WATER && a < 74 && name !== "snow") list.push([y, () => {
      g.rect(x - 2, y, 3, 1, mix(look.water, look.shore, 0.5));
      g.px(x + 1, y - 1, mix(look.water, look.shore, 0.5));
    }]);
  }
  for (const p of world.props ?? []) {
    if (!p || (p.kind !== "tree" && p.kind !== "bigtree")) continue;
    const x = X(p.x + PROPS[p.kind].w / 2);
    const y = Y(p.y + PROPS[p.kind].h);
    if (!(x >= 0 && y >= 0 && x < W && y < H) || cls[y * W + x] === EDGE) continue;
    list.push([y, () => mapTree(g, name, x, y, hash8(x, y, 3))]);
  }
  for (const b of world.buildings ?? []) {
    if (!b) continue;
    const y = Y(b.y + b.h);
    if (Number.isFinite(b.x) && Number.isFinite(y)) list.push([y, () => mapHouse(g, facts.biome, X(b.x), y, Math.max(5, Math.round(b.w * k)), Math.max(6, Math.round(Math.min(b.h, 130) * k * 0.95)), hash8(b.seed, b.variant, 7))]);
  }
  for (const thing of world.things ?? []) {
    if (!thing || ["yardsign", "lanesign", "pad", "wayout", "plotsign"].includes(thing.kind) || !(thing.w > 0)) continue; // the signpost has its own mark
    const y = Y(thing.y + thing.h);
    const built = !["charter", "works", "vault", "cornerstone"].includes(thing.kind) || thing.state === "built";
    list.push([y, () => mapThing(g, X(thing.x), y, Math.max(6, Math.round(thing.w * k)), Math.max(5, Math.round(thing.h * k)), built, ["charter", "works", "vault", "cornerstone"].includes(thing.kind))]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (const [, paint] of list) paint();
  return g;
}

function mapTree(g, name, x, y, n) {
  const big = n > 150 ? 1 : 0;
  if (name === "snow") {
    g.rect(x, y - 1, 1, 1, "#5f3f28");
    g.rect(x - 1 - big, y - 2, 3 + big * 2, 1, "#3f6f62");
    g.rect(x - 1, y - 4, 3, 2, "#55877a");
    g.rect(x, y - 6, 1, 2, "#ffffff");
    g.px(x - 1, y - 4, "#ffffff");
    return;
  }
  if (name === "sand") {
    g.rect(x, y - 4, 1, 4, "#8a5a30");
    g.rect(x - 2, y - 5, 5, 1, "#5f8f3a");
    g.px(x - 3, y - 4, "#4f7d32");
    g.px(x + 3, y - 4, "#4f7d32");
    g.rect(x - 1, y - 6, 3, 1, "#7fae4a");
    return;
  }
  const [dk, lt] = { meadow: [["#3a7a34", "#7cbc52"], ["#2f6d3a", "#5fa04a"], ["#b5702a", "#e6a04a"]][n % 5 > 3 ? 2 : n & 1], neon: [["#2a7a78", "#6ff0dc"], ["#8a3f78", "#ff7fb8"]][n & 1], rust: ["#5a4a2a", "#8a7a3c"], harbor: ["#3f7a52", "#74ab66"], orbit: ["#3f8a6a", "#bfeaff"] }[name];
  g.rect(x, y - 1, 1, 1, "#4a3426");
  g.rect(x - 1 - big, y - 4 - big, 3 + big * 2 - 1, 3 + big, dk);
  g.rect(x - 1, y - 5 - big, 2 + big, 1, lt);
  g.rect(x - 1 - big, y - 4 - big, 2, 2, lt);
}

// What lies outside, one small sign for it: trees, dunes, blocks, heaps, ridges.
function mapWild(g, name, look, x, y, n) {
  const dark = look.edge[1];
  if (name === "meadow") {
    const lt = mix(look.edge[0], "#8fcf6a", n & 1 ? 0.3 : 0.16);
    g.rect(x - 2, y - 3, 5, 3, mix(dark, "#0f2a20", 0.35));
    g.rect(x - 2, y - 4, 4, 3, look.edge[0]);
    g.rect(x - 2, y - 4, 2, 2, lt);
    g.px(x - 1, y - 5, lt);
  } else if (name === "snow") {
    g.rect(x - 2, y - 1, 5, 1, "#4a7480");
    g.rect(x - 1, y - 3, 3, 2, "#5f8a92");
    g.rect(x, y - 5, 1, 2, "#f4f9fd");
    g.px(x - 1, y - 3, "#f4f9fd");
  } else if (name === "sand") {
    for (let i = -5; i <= 5; i += 1) {
      const yy = y - Math.round(Math.cos(i / 3.6) * 2.2);
      g.px(x + i, yy, "#f3d9a0");
      g.px(x + i, yy + 1, mix(look.line, look.edge[0], 0.45));
    }
  } else if (name === "neon") {
    const h = 5 + (n & 3);
    g.rect(x - 2, y - h, 6, h, "#1d1838");
    g.rect(x - 2, y - h, 6, 1, "#322b57");
    for (let i = 0; i < 3; i += 1) if ((n >> i) & 1) g.px(x - 1 + i * 2, y - h + 2 + (i & 1) * 2, ["#e8b85a", "#ff7fb0", "#7fe0d8"][(n + i) % 3]);
  } else if (name === "rust") {
    for (let i = 0; i < 5; i += 1) g.rect(x - i, y - 5 + i, i * 2 + 1, 1, i ? "#5c463a" : "#8a6a54");
    for (let i = 1; i < 5; i += 1) g.rect(x + 1, y - 5 + i, i, 1, "#36251c");
    if (n % 4 === 0) g.px(x, y - 2, "#ff9a3c");
  } else if (name === "orbit") {
    for (let i = -4; i <= 4; i += 1) {
      const yy = y - Math.round(Math.cos(i / 2.8) * 2);
      g.px(x + i, yy, "#c9cdd8");
      g.px(x + i, yy + 1, "#565c6c");
    }
  }
}

function mapHouse(g, b, x, foot, w, h, n) {
  const name = b.name;
  const y = foot - h;
  const roofH = Math.max(2, Math.round(h * 0.45));
  const roofs = { meadow: ["#b5482f", "#5f7d8c", "#8f6540", "#668552", "#c29a4c", "#a04e48"], sand: ["#e4c08a", "#c9663a", "#3d9fb0", "#f0dcb8"], snow: ["#ffffff", "#f4f8fc"], neon: ["#4a4180", "#3a4a78", "#5a3f78"], rust: ["#a8542a", "#6f8a80", "#7a7f88", "#5a4a4a"], harbor: ["#c8402f", "#3563b5", "#55606c", "#b08d4c", "#4f8a6c"], orbit: ["#f4f6fa", "#e6e0d2", "#dfe5f0"] }[name];
  const walls = { meadow: ["#f0e2c4", "#e9d3a0"], sand: ["#ecd3a4", "#f0dcb8"], snow: ["#8a5a34", "#7a4a30"], neon: ["#2c2650", "#26304e"], rust: ["#a8623e", "#8f4f33"], harbor: ["#f0ece0", "#c8402f", "#e0b23f", "#4a80b5"], orbit: ["#c9cdd8", "#bcc2d0"] }[name];
  const roof = roofs[n % roofs.length];
  const wall = walls[(n >> 3) % walls.length];
  const light = name === "neon" ? ["#ffe07a", "#ff7fb8", "#6ff0dc"][n % 3] : "#ffe07a";
  box(g, x - 1, y - 1, w + 2, h + 2, null, name === "neon" ? "#120e26" : OUTLINE);
  g.rect(x, y, w, h, wall);
  g.rect(x, y, w, roofH, roof);
  g.rect(x, y, w, 1, mix(roof, "#ffffff", 0.35));
  g.rect(x, y + roofH, w, 1, mix(wall, OUTLINE, 0.35));
  if (name === "sand" && n % 3 === 1) {
    g.rect(x + (w >> 1) - 1, y - 2, 3, 2, roof);
    g.px(x + (w >> 1), y - 3, "#ffcf4d");
  }
  for (let yy = y + roofH + 2; yy < foot - 1; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 3) g.rect(xx, yy, 1, 1, hash8(xx, yy, n) > 90 ? light : mix(wall, OUTLINE, 0.5));
  g.rect(x + (w >> 1), foot - 2, 1, 2, name === "neon" ? light : "#5a341a");
}

// The Gate, the archive, the depot: gold roofs, so they're found at once. Not written yet: only their outline.
function mapThing(g, x, foot, w, h, built, big) {
  const y = foot - h;
  if (!built) {
    for (let i = 0; i < w; i += 2) { g.px(x + i, y, "#f6e6c8"); g.px(x + i, foot - 1, "#f6e6c8"); }
    for (let i = 0; i < h; i += 2) { g.px(x, y + i, "#f6e6c8"); g.px(x + w - 1, y + i, "#f6e6c8"); }
    return;
  }
  box(g, x - 1, y - 1, w + 2, h + 2, "#f0e2c4", OUTLINE);
  g.rect(x, y, w, Math.max(2, Math.round(h * 0.42)), big ? "#e0a63a" : "#8b6fe0");
  g.rect(x, y, w, 1, big ? "#ffdf8a" : "#b9a7f5");
  if (big) {
    g.rect(x + (w >> 1), y - 5, 1, 4, OUTLINE);
    g.rect(x + (w >> 1) + 1, y - 5, 3, 2, "#e2443f");
    g.rect(x + (w >> 1) - 1, foot - 3, 2, 3, "#5a341a");
  }
}

// ---- what changes: districts, workshops, the build, people

const overlaps = (a, b) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;

// The signpost's mark on the map and its label, where the owner's pin (`player`) doesn't hide it: { x, y (its foot), box,
// plate }. One place for whoever paints or clicks it.
const WAY_LABEL = "OTHER PLACES";
function wayMark(world, player = null) {
  const ring = world.wayout?.ring;
  if (!ring) return null;
  const { X, Y } = stillMap(world);
  const [x, y] = [Math.max(10, Math.min(VIEW.w - 10, X(ring.x))), Math.max(MAP_TOP + 20, Math.min(VIEW.h - MAP_FOOT - 12, Y(ring.y)))];
  const w = textWidth(WAY_LABEL, "3x5") + 6;
  const pin = player && { x: X(player.x) - 7, y: Y(player.y) - 19, w: 15, h: 21 };
  const plates = [[x - (w >> 1), y + 4], [x - (w >> 1), y - 28], [x + 11, y - 11], [x - 11 - w, y - 11]].map(([px, py]) => ({ x: px, y: py, w, h: 9 }));
  const seen = (p) => p.x >= 2 && p.x + w <= VIEW.w - 2 && p.y > MAP_TOP && p.y + 10 < VIEW.h - MAP_FOOT;
  const plate = plates.find((p) => seen(p) && !(pin && overlaps(p, pin))) ?? plates.find(seen) ?? plates[0];
  return { x, y, box: { x: x - 8, y: y - 17, w: 17, h: 19 }, plate };
}

// What's at a point of the map, as the cursor counts: a district's index, the signpost after the last one, or null.
export function mapSpot(world, x, y, player = null) {
  const on = (b) => b && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  const mark = wayMark(world, player);
  if (on(mark?.box) || on(mark?.plate)) return world.yards.length;
  const { k, X, Y } = stillMap(world);
  const at = world.yards.findIndex(({ rect }) => rect && on({ x: X(rect.x), y: Y(rect.y), w: Math.max(6, Math.round(rect.w * k)), h: Math.max(6, Math.round(rect.h * k)) }));
  return at < 0 ? null : at;
}

function paintWayMark(s, { x, y, plate }, chosen, t) {
  const up = chosen ? Math.floor(t * 3) % 2 : 0;
  const rim = chosen ? "#ffffff" : OUTLINE;
  s.rect(x - 4, y, 9, 2, withAlpha(OUTLINE, 0.4));
  // a post with an arrow to either side
  box(s, x - 1, y - 16 - up, 3, 17, "#8a5a34", rim);
  for (const [side, dy, color] of [[1, -14, "#6ff0dc"], [-1, -8, "#ffcf4d"]]) {
    const at = y + dy - up;
    for (let i = 0; i < 8; i += 1) {
      const tall = i < 5 ? 5 : 5 - (i - 4) * 2 + 1;
      if (tall < 1) continue;
      const px = side > 0 ? x + i : x - i;
      s.rect(px, at - 1 + ((5 - tall) >> 1), 1, tall + 2, rim);
      s.rect(px, at + ((5 - tall) >> 1), 1, tall, color);
    }
    s.rect(side > 0 ? x + 8 : x - 8, at + 1, 1, 3, rim);
  }
  box(s, plate.x, plate.y, plate.w, plate.h, chosen ? "#fff1a8" : "#16121f", chosen ? OUTLINE : "#6ff0dc");
  text(s, WAY_LABEL, plate.x + 3, plate.y + 2, chosen ? OUTLINE : "#b8fff2", { font: "3x5" });
}

export function paintCityMap(s, world, info = {}) {
  const t = Number.isFinite(info?.t) ? info.t : 0;
  const { k, X, Y, picture: still } = stillMap(world);
  if (s.data instanceof Uint32Array && s.data.length === still.data.length && s.w === still.w) s.data.set(still.data);
  else blit(s, still.data, still.w, still.h, 0, 0);
  const yards = (world.yards ?? []).filter((yard) => yard?.rect);
  const taken = []; // where labels stand already

  // what the colours mean, only for the states that are on the map now
  const seen = new Set();
  for (const yard of yards) for (const lot of yard.lots ?? []) seen.add(info?.statuses?.get?.(lot.taskId) ?? "TODO");
  const legend = Object.keys(STATUS_COLOR).filter((status) => seen.has(status));
  if (legend.length) taken.push({ x: 4, y: MAP_TOP + 2, w: LEGEND_W, h: legend.length * 9 + 5 });

  // the site first: its label has the first choice of place
  const { site } = world;
  if (site) taken.push(...paintSiteOnMap(s, site, info?.build, { k, X, Y }));
  const mark = wayMark(world, info?.player);
  if (mark) taken.push(mark.box, mark.plate);

  const plates = [];
  yards.forEach((yard) => {
    const index = world.yards.indexOf(yard);
    const chosen = info?.cursor === index;
    const color = STAGE_TINT[yard.stage] ?? STAGE_TINT.draft;
    const [x, y] = [X(yard.rect.x), Y(yard.rect.y)];
    const [w, h] = [Math.max(6, Math.round(yard.rect.w * k)), Math.max(6, Math.round(yard.rect.h * k))];
    s.rect(x, y, w, h, withAlpha(color, chosen ? 0.24 : 0.14));
    const dashed = yard.staked || yard.stage === "draft" || !STAGE_TINT[yard.stage];
    const rim = chosen ? (Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d") : color;
    for (const [rx, ry, rw, rh, c] of [[x - 1, y - 1, w + 2, h + 2, OUTLINE], [x, y, w, h, rim]]) {
      for (let i = 0; i < rw; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx + i, ry, c); s.px(rx + i, ry + rh - 1, c); }
      for (let i = 1; i < rh - 1; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx, ry + i, c); s.px(rx + rw - 1, ry + i, c); }
    }
    for (const plot of yard.plots ?? []) {
      const [px, py] = [X(plot.x), Y(plot.y)];
      const size = Math.max(4, Math.round(64 * k) - 2);
      for (let i = 0; i < size; i += 2) for (const [dx, dy] of [[i, 0], [i, size - 1], [0, i], [size - 1, i]]) s.px(px + dx, py + dy, "#f6e6c8");
    }
    for (const lot of yard.lots ?? []) {
      const status = info?.statuses?.get?.(lot.taskId) ?? "TODO";
      const size = Math.max(4, Math.round(64 * k) - 3);
      const [lx, ly] = [X(lot.x) + 1, Y(lot.y) + 1];
      const c = STATUS_COLOR[status] ?? STATUS_COLOR.TODO;
      box(s, lx - 1, ly - 1, size + 2, size + 2, c, OUTLINE);
      s.rect(lx, ly, size, Math.max(1, size >> 2), mix(c, "#ffffff", 0.45));
      s.rect(lx + (size >> 1) - 1, ly + size - Math.max(1, size >> 1), 2, Math.max(1, size >> 1), mix(c, OUTLINE, 0.55));
      // somebody works here right now
      if ((status === "BUILDING" || status === "REWORK") && Math.floor(t * 3) % 2) box(s, lx - 2, ly - 2, size + 4, size + 4, null, "#ffffff");
    }
    const p = info?.progress?.get?.(yard.milestoneId) ?? { done: 0, total: 0 };
    plates.push({ yard, chosen, color, p, x, y, w, h });
  });

  for (const ping of info?.pings ?? []) paintFx(s, "ping", X(ping.x), Y(ping.y), t, "#ffcf4d");
  for (const car of info?.cars ?? []) {
    const wide = car.long ? 5 : 3;
    box(s, X(car.x) - (wide >> 1), Y(car.y) - 1, wide, 3, car.long ? "#ffcf4d" : "#ffffff", OUTLINE);
  }
  if (mark) paintWayMark(s, mark, info?.cursor === yards.length, t);
  // the chosen one's plate last, so nothing covers it
  for (const plate of plates.sort((a, b) => a.chosen - b.chosen)) paintPlate(s, plate, taken);
  for (const ping of info?.pings ?? []) {
    box(s, X(ping.x) - 2, Y(ping.y) - 4, 5, 8, "#ffcf4d", OUTLINE);
    s.rect(X(ping.x), Y(ping.y) - 3, 1, 3, OUTLINE);
    s.px(X(ping.x), Y(ping.y) + 1, OUTLINE);
  }
  for (const dot of info?.dots ?? []) {
    box(s, X(dot.x) - 2, Y(dot.y) - 3, 5, 6, dot.color, OUTLINE);
    s.rect(X(dot.x) - 1, Y(dot.y) - 1, 3, 1, "#eafcff");
  }
  if (info?.player && Number.isFinite(info.player.x) && Number.isFinite(info.player.y)) {
    const [px, py] = [X(info.player.x), Y(info.player.y)];
    const up = Math.floor(t * 3) % 2;
    // a pin that hops where the owner stands
    s.rect(px - 2, py, 5, 1, withAlpha(OUTLINE, 0.45));
    box(s, px - 3, py - 10 - up, 7, 7, "#e2443f", OUTLINE);
    s.rect(px - 1, py - 8 - up, 3, 3, "#ffffff");
    s.rect(px - 1, py - 4 - up, 3, 1, OUTLINE);
    s.rect(px, py - 4 - up, 1, 3, OUTLINE);
    outlinedText(s, "YOU", px - 5, py - 17 - up, "#ffffff", OUTLINE, { font: "3x5" });
  }
  paintMapFrame(s, world, info, legend, t);
}

// A district's name and how far it is; it looks for a free place around its corner.
function paintPlate(s, { yard, chosen, color, p, x, y, w, h }, taken) {
  const label = `${yard.milestoneId ?? ""} ${yard.title ?? ""}`.trim() || "?";
  const width = Math.min(textWidth(label, "3x5"), 112) + 6;
  const height = p.total ? 13 : 9;
  const inside = (box1) => ({ ...box1, x: Math.max(2, Math.min(VIEW.w - width - 2, box1.x)), y: Math.max(MAP_TOP + 1, Math.min(VIEW.h - MAP_FOOT - height - 1, box1.y)), w: width, h: height });
  const places = [[x - 1, y - height], [x + w + 1 - width, y - height], [x - 1, y + h], [x + w + 1 - width, y + h], [x + 2, y + 2], [x + 2, y + h - height - 2]].map(([px, py]) => inside({ x: px, y: py }));
  const at = places.find((place) => !taken.some((other) => overlaps(place, other))) ?? places[0];
  taken.push(at);
  box(s, at.x, at.y, width, height, chosen ? "#fff1a8" : "#16121f", chosen ? OUTLINE : color);
  text(s, label, at.x + 3, at.y + 2, chosen ? OUTLINE : mix(color, "#ffffff", 0.35), { font: "3x5", maxWidth: 113, maxLines: 1 });
  if (p.total) {
    s.rect(at.x + 3, at.y + 9, width - 6, 2, chosen ? "#b9a068" : "#3a3350");
    s.rect(at.x + 3, at.y + 9, Math.round(((width - 6) * Math.min(p.done, p.total)) / p.total), 2, chosen ? "#1f8f50" : "#4ADE80");
  }
}

// The big build: a small scaffold that fills up as pieces are placed, its name under it.
function paintSiteOnMap(s, site, build, { k, X, Y }) {
  const [x, y] = [X(site.x), Y(site.y)];
  const [w, h] = [Math.round(SITE.w * k), Math.round(SITE.h * k)];
  for (let i = 0; i < w; i += 1) for (const yy of [y, y + h - 1]) s.px(x + i, yy, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  for (let i = 0; i < h; i += 1) for (const xx of [x, x + w - 1]) s.px(xx, y + i, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  const total = Math.max(0, Number(build?.total) || 0);
  const placed = Math.max(0, Math.min(total, Number(build?.placed) || 0));
  const [cols, rows] = [7, 4];
  const [cw, ch] = [Math.max(2, Math.floor((w - 16) / cols)), Math.max(2, Math.floor((h - 14) / rows))];
  const [bx, by] = [x + ((w - cols * cw) >> 1), y + h - 6 - rows * ch];
  // the build grows from the bottom up; what's still missing is only scaffolding
  const full = total ? Math.round((placed / total) * cols * rows) : 0;
  s.rect(bx - 3, by + rows * ch, cols * cw + 6, 3, "#fff1d0");
  s.rect(bx - 3, by + rows * ch + 3, cols * cw + 6, 1, OUTLINE);
  for (let i = 0; i < cols * rows; i += 1) {
    const cx = bx + (i % cols) * cw;
    const cy = by + (rows - 1 - Math.floor(i / cols)) * ch;
    if (i < full) box(s, cx, cy, cw, ch, ["#ffcf4d", "#e0862a", "#f2b23c"][(i + Math.floor(i / cols)) % 3], "#8a4a1a");
    else {
      s.rect(cx, cy, cw, 1, withAlpha("#6b4226", 0.55));
      s.rect(cx, cy, 1, ch, withAlpha("#6b4226", 0.55));
    }
  }
  if (!build) return [{ x, y, w, h }];
  const label = String(build.name ?? "The build");
  const count = `${placed}/${total}`;
  const room = 96;
  const lw = Math.min(room, textWidth(label, "3x5")) + textWidth(count, "3x5") + 10;
  const plate = { x: Math.max(2, Math.min(VIEW.w - lw - 2, x + ((w - lw) >> 1))), y: y + h + 1, w: lw, h: 9 };
  box(s, plate.x, plate.y, plate.w, plate.h, "#ffcf4d", OUTLINE);
  text(s, label, plate.x + 3, plate.y + 2, OUTLINE, { font: "3x5", maxWidth: room + 1, maxLines: 1 });
  text(s, count, plate.x + lw - 3 - textWidth(count, "3x5"), plate.y + 2, "#7a3a12", { font: "3x5" });
  return [{ x, y, w, h }, plate];
}

// The strips above and below, and what the colours mean.
const LEGEND_W = 62;
function paintMapFrame(s, world, info, legend, t) {
  const night = "#12162a";
  s.rect(0, 0, VIEW.w, MAP_TOP - 2, withAlpha(night, 0.88));
  s.rect(0, MAP_TOP - 2, VIEW.w, 1, "#3a3266");
  text(s, info?.visiting ? "1 MAP" : "1 MILESTONES", 8, 6, "#fff1a8", { font: "3x5" });
  const help = "ARROWS CHOOSE · ENTER GO THERE · 3 WALK";
  const helpX = VIEW.w - 8 - textWidth(help, "3x5");
  text(s, help, helpX, 6, "#93a1b2", { font: "3x5" });
  if (info?.title) text(s, String(info?.visiting?.here ?? info.title), 62, 5, INK, { maxWidth: helpX - 72, maxLines: 1 });
  if (info?.demo) {
    const label = "DEMO: SIMULATED RUN";
    const w = textWidth(label, "3x5") + 8;
    box(s, VIEW.w - 6 - w, MAP_TOP + 2, w, 11, "#d9a13a", OUTLINE);
    text(s, label, VIEW.w - 2 - w, MAP_TOP + 5, OUTLINE, { font: "3x5" });
  }
  const y = VIEW.h - MAP_FOOT + 2;
  s.rect(0, y - 1, VIEW.w, 1, "#3a3266");
  s.rect(0, y, VIEW.w, VIEW.h - y, withAlpha(night, 0.88));
  legend.forEach((status, i) => {
    if (!i) s.rect(4, MAP_TOP + 2, LEGEND_W, legend.length * 9 + 5, withAlpha(night, 0.8));
    box(s, 8, MAP_TOP + 5 + i * 9, 6, 7, STATUS_COLOR[status], OUTLINE);
    text(s, status === "QA" ? "QA" : STATUS_LABEL[status] ?? status, 17, MAP_TOP + 6 + i * 9, "#c9d2de", { font: "3x5", maxWidth: LEGEND_W - 14, maxLines: 1 });
  });
  const yard = world.yards?.[info?.cursor];
  const p = (yard && info?.progress?.get?.(yard.milestoneId)) || { done: 0, total: 0 };
  const way = world.wayout && info?.cursor === (world.yards?.length ?? 0);
  const line = info?.visiting
    ? `Your build is ${info.visiting.home}. The signpost takes you there, or on.`
    : yard ? `${yard.milestoneId} ${yard.title ?? ""}${p.total ? `: ${p.done} of ${p.total} built and checked` : ": no tasks yet"}`
      : world.yards?.length ? (way ? "The road out of town: the signpost asks where you want to go." : "") : "No milestones yet. Sveta knows what comes first.";
  if (line) {
    if (yard || way) s.rect(8, y + 4, 3, 9, Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d");
    text(s, line, yard || way ? 15 : 8, y + 5, "#fff1a8", { maxWidth: VIEW.w - 24, maxLines: 1 });
  }
}
