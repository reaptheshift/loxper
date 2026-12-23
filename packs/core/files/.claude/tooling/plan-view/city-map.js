// Loxper city: view 1, the place as an illustrated map: the land, the districts, the ways out, the places with a name.
// Pure painting, no DOM. The land itself is map-land.js, the small signs map-signs.js.
//
//   mapStops(world, info)                      what one can choose on it, in order: [{ kind: "yard" | "signpost" | "exit" | "spot",
//                                              id, x, y, label, … }]; x, y: world px, where one goes. info.cursor counts in this list.
//   mapNext(world, info, dx, dy)               the next stop in that direction from the chosen one: an index
//   mapSpot(world, x, y, player, info)         what lies at a point of the screen: an index, or null
//   mapPoint(world, x, y, info)                the same point in world px
//   paintCityMap(s, world, info)               the map, as big as VIEW
//
//   info.zoom: 1 the whole place · 2 closer. info.at: { x, y } in world px, the middle of the closer map (without it: the
//   chosen stop). info.found: the hidden ways the owner knows (a Set of route IDs); the others are neither drawn nor listed.

import { BIOMES, SITE, TILE } from "./city-kit.js";
import { box, INK, mix, OUTLINE, outlinedText, paintFx, STATUS_COLOR, STATUS_LABEL, text, textWidth, VIEW, withAlpha } from "./world-art.js";
import { factsOf } from "./ground-facts.js";
import { mapLand } from "./map-land.js";
import { paintSign, paintWay, signOf, signSize } from "./map-signs.js";
import { blit } from "./pixel-kit.js";
import { routeOf } from "./world-map.js";

const STAGE_TINT = { draft: "#d6bf98", approved: "#5b9bff", verified: "#2DD4BF", done: "#4ADE80" };
const MAP_TOP = 18; // the strip with the title
const MAP_FOOT = 19; // the strip that names what's chosen
const CLOSER = 2.3;
export const MAP_ZOOMS = [1, 2];

// ---------------------------------------------------------------- where the world lies on the screen

const lands = new WeakMap();
// The land's picture for one zoom, painted once. The closer one is bigger than the screen and slides under it.
function landOf(world, zoom) {
  let known = lands.get(world);
  if (known?.w !== VIEW.w || known.h !== VIEW.h) lands.set(world, (known = { w: VIEW.w, h: VIEW.h }));
  if (known[zoom]) return known[zoom];
  const facts = factsOf(world);
  const [ww, wh] = [facts.w * TILE, facts.h * TILE];
  const high = VIEW.h - MAP_TOP - MAP_FOOT;
  // a small world stays small: the wild around it fills the screen
  const whole = Math.min(0.3, (VIEW.w - 16) / ww, (high - 8) / wh);
  const k = zoom === 2 ? Math.min(0.34, whole * CLOSER) : whole;
  const [w, h] = [Math.max(VIEW.w, Math.ceil(ww * k)), Math.max(high, Math.ceil(wh * k))];
  const [ox, oy] = [Math.round((w - ww * k) / 2), Math.round((h - wh * k) / 2)];
  return (known[zoom] = { k, w, h, ox, oy, wide: ww * k, tall: wh * k, picture: mapLand(world, facts, { w, h, k, ox, oy }) });
}

function viewOf(world, info) {
  const zoom = info?.zoom === 2 ? 2 : 1;
  const land = landOf(world, zoom);
  const high = VIEW.h - MAP_TOP - MAP_FOOT;
  const at = info?.at ?? mapStops(world, info)[info?.cursor] ?? info?.player ?? world.spawn ?? { x: 0, y: 0 };
  const slide = (where, room, all) => Math.max(0, Math.min(all - room, Math.round(where - room / 2)));
  const sx = slide(land.ox + (Number(at.x) || 0) * land.k, VIEW.w, land.w);
  const sy = slide(land.oy + (Number(at.y) || 0) * land.k, high, land.h);
  const [ox, oy] = [land.ox - sx, land.oy - sy + MAP_TOP];
  return { zoom, land, sx, sy, k: land.k, ox, oy, X: (x) => Math.round(ox + (Number(x) || 0) * land.k), Y: (y) => Math.round(oy + (Number(y) || 0) * land.k) };
}

/** A point of the screen in world px, for whoever drags or centres the map. */
export function mapPoint(world, x, y, info = {}) {
  const { k, ox, oy } = viewOf(world, info);
  return { x: (x - ox) / k, y: (y - oy) / k };
}

// ---------------------------------------------------------------- the stops

const knows = (exit, found) => !routeOf(exit.route)?.hidden || Boolean(found?.has ? found.has(exit.route) : found?.includes?.(exit.route));
const goesTo = (exit) => BIOMES[exit.to]?.label ?? exit.name;

/** Everything on the map one can choose: the districts, the signpost, the ways out, the places with a name. */
export function mapStops(world, info = {}) {
  const stops = (world.yards ?? []).map((yard, index) => ({ kind: "yard", id: yard.milestoneId ?? `yard:${index}`, x: (yard.sign?.x ?? yard.rect?.x ?? 0) + 24, y: (yard.sign?.y ?? yard.rect?.y ?? 0) + 52, label: `${yard.milestoneId ?? ""} ${yard.title ?? ""}`.trim() || "?", yard: index }));
  if (world.wayout?.ring) stops.push({ kind: "signpost", id: "wayout", x: world.wayout.ring.x, y: world.wayout.ring.y, label: "Other places" });
  for (const exit of world.exits ?? []) if (exit?.at && knows(exit, info?.found)) stops.push({ kind: "exit", id: `exit:${exit.route}`, x: exit.arrive?.x ?? exit.at.x, y: exit.arrive?.y ?? exit.at.y, label: exit.name, route: exit.route, to: exit.to, exit });
  // several places can share a name (three container yards): the one out on the land is the one to go to
  const named = new Map();
  for (const spot of world.spots ?? []) if (spot?.name && spot.name !== spot.kind && (!named.has(spot.name) || !inTown(spot))) named.set(spot.name, spot);
  for (const spot of named.values()) stops.push({ kind: "spot", id: spot.id, x: spot.x + spot.w / 2, y: spot.y + spot.h / 2, label: spot.name, spot });
  return stops;
}
const inTown = (spot) => String(spot.id).startsWith("town:");

/** The nearest stop from the chosen one towards (dx, dy); the chosen one itself when there's nothing that way. */
export function mapNext(world, info = {}, dx = 0, dy = 0) {
  const stops = mapStops(world, info);
  const from = stops[info?.cursor] ?? stops[0];
  if (!from) return 0;
  let best = Math.max(0, stops.indexOf(from));
  let least = Infinity;
  const here = anchorOf(world, from);
  stops.forEach((stop, index) => {
    if (stop === from) return;
    const at = anchorOf(world, stop);
    const [x, y] = [at.x - here.x, at.y - here.y];
    const along = x * dx + y * dy;
    const aside = Math.abs(x * dy) + Math.abs(y * dx);
    if (along < 24 || aside > along * 2.4) return;
    const far = along + aside * 1.6;
    if (far < least) {
      least = far;
      best = index;
    }
  });
  return best;
}

// Where its mark is, in world px: a district's middle, a way's beginning.
function anchorOf(world, stop) {
  if (stop.kind === "yard") {
    const { rect } = world.yards[stop.yard];
    return rect ? { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 } : stop;
  }
  return stop.kind === "exit" ? stop.exit.at : stop;
}

// ---------------------------------------------------------------- what stands where: marks and plates, no two on top of each other

const LEGEND_W = 62;
const overlaps = (a, b) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
const within = (b, x, y) => Boolean(b) && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
const onScreen = (b) => b.x >= 1 && b.y > MAP_TOP - 1 && b.x + b.w <= VIEW.w - 1 && b.y + b.h < VIEW.h - MAP_FOOT + 1;

function legendOf(world, info) {
  const seen = new Set();
  for (const yard of world.yards ?? []) for (const lot of yard?.rect ? yard.lots ?? [] : []) seen.add(info?.statuses?.get?.(lot.taskId) ?? "TODO");
  return Object.keys(STATUS_COLOR).filter((status) => seen.has(status));
}

// Every mark with its box and its plate: { stop, index, chosen, x, y, box, plate, words, small }.
function layOut(world, info) {
  const view = viewOf(world, info);
  const { k, X, Y, zoom } = view;
  const stops = mapStops(world, info);
  const taken = [];
  const legend = legendOf(world, info);
  if (legend.length) taken.push({ x: 4, y: MAP_TOP + 2, w: LEGEND_W, h: legend.length * 9 + 5 });
  if (info?.demo) taken.push({ x: VIEW.w - 90, y: MAP_TOP + 2, w: 86, h: 11 });
  if (zoom === 2) taken.push(insetBox(view));
  const site = world.site ? siteBox(world.site, info?.build, view) : null;
  if (site) taken.push(site.box, ...(site.plate ? [site.plate] : []));
  const pin = info?.player && Number.isFinite(info.player.x) ? { x: X(info.player.x) - 7, y: Y(info.player.y) - 19, w: 15, h: 21 } : null;
  if (pin) taken.push(pin);

  const marks = stops.map((stop, index) => {
    const at = anchorOf(world, stop);
    const mark = { stop, index, chosen: info?.cursor === index, x: X(at.x), y: Y(at.y), box: null, plate: null };
    if (stop.kind === "yard") {
      const { rect } = world.yards[index];
      if (rect) mark.box = { x: X(rect.x), y: Y(rect.y), w: Math.max(6, Math.round(rect.w * k)), h: Math.max(6, Math.round(rect.h * k)) };
    } else if (stop.kind === "spot") {
      const { w, h } = signSize(signOf(stop.spot.kind, world.biome));
      // seen as a whole, the town's own places are only pins: the signs belong to the land around it
      mark.small = zoom === 1 && inTown(stop.spot) && !mark.chosen;
      mark.box = mark.small ? { x: mark.x - 2, y: mark.y - 2, w: 5, h: 5 } : { x: mark.x - (w >> 1) - 1, y: mark.y - (h >> 1) - 1, w: w + 2, h: h + 2 };
    } else {
      // ways out stand at the very edge: pulled in until the whole badge is seen
      const inside = mark.x > -20 && mark.x < VIEW.w + 20 && mark.y > MAP_TOP - 20 && mark.y < VIEW.h - MAP_FOOT + 20;
      if (inside) [mark.x, mark.y] = [Math.max(11, Math.min(VIEW.w - 11, mark.x)), Math.max(MAP_TOP + (stop.kind === "exit" ? 11 : 20), Math.min(VIEW.h - MAP_FOOT - 11, mark.y))];
      mark.box = stop.kind === "exit" ? { x: mark.x - 9, y: mark.y - 9, w: 18, h: 18 } : { x: mark.x - 9, y: mark.y - 17, w: 18, h: 20 };
    }
    return mark;
  });
  // the more it matters, the earlier it gets its place
  const order = (mark) => (mark.chosen ? 0 : { exit: 1, signpost: 2, yard: 3, spot: inTown(mark.stop.spot ?? {}) ? 5 : 4 }[mark.stop.kind]);
  const sorted = [...marks].sort((a, b) => order(a) - order(b) || (b.stop.spot ? b.stop.spot.w * b.stop.spot.h - a.stop.spot.w * a.stop.spot.h : a.index - b.index));
  const shown = [];
  for (const mark of sorted) {
    if (!mark.box) continue;
    if (mark.stop.kind !== "yard") {
      const seen = mark.box.x + mark.box.w > 0 && mark.box.x < VIEW.w && mark.box.y + mark.box.h > MAP_TOP && mark.box.y < VIEW.h - MAP_FOOT;
      if (!seen || (mark.stop.kind === "spot" && !mark.chosen && taken.some((other) => overlaps(mark.box, other)))) continue;
      taken.push(mark.box);
    }
    shown.push(mark);
  }
  let room = zoom === 2 ? 9 : 5; // how many places say their name at once
  for (const mark of shown) {
    const { stop, chosen } = mark;
    if (stop.kind === "spot" && !chosen && (mark.small || room <= 0)) continue;
    const words = stop.kind === "exit" ? wayWords(stop.exit) : stop.kind === "yard" && zoom === 1 && !chosen ? String(stop.id) : stop.label;
    const progress = stop.kind === "yard" ? info?.progress?.get?.(stop.id) ?? null : null;
    const w = Math.min(textWidth(words, "3x5"), 124) + 6;
    const h = progress?.total ? 13 : 9;
    const free = placesFor(mark, w, h).filter(onScreen);
    const plate = free.find((place) => !taken.some((other) => overlaps(place, other))) ?? (chosen ? free[0] ?? { ...tucked(mark, w, h), w, h } : stop.kind === "spot" ? null : free[0]);
    if (!plate) continue;
    if (stop.kind === "spot" && !chosen) room -= 1;
    taken.push(plate);
    Object.assign(mark, { plate, words, progress });
  }
  return { view, stops, legend, site, marks: shown };
}

const wayWords = ({ side, to, name }) => {
  const label = BIOMES[to]?.label ?? name;
  return side === 0 ? `${label} →` : side === 2 ? `← ${label}` : label;
};

// Where a mark's plate could go: round a sign, at a district's corners or inside it.
function placesFor({ stop, x, y, box: b }, w, h) {
  const spots = stop.kind === "yard"
    ? [[b.x - 1, b.y - h], [b.x + b.w + 1 - w, b.y - h], [b.x - 1, b.y + b.h], [b.x + b.w + 1 - w, b.y + b.h], [b.x + 2, b.y + 2], [b.x + 2, b.y + b.h - h - 2]]
    : [[x - (w >> 1), b.y + b.h + 1], [x - (w >> 1), b.y - h - 1], [b.x + b.w + 1, y - (h >> 1)], [b.x - w - 1, y - (h >> 1)], [b.x, b.y + b.h + 1], [b.x + b.w - w, b.y + b.h + 1], [b.x, b.y - h - 1], [b.x + b.w - w, b.y - h - 1]];
  // a way to the east or west says so out in the margin
  const { side } = stop.exit ?? {};
  if (side === 0) spots.unshift(spots[2]);
  if (side === 2) spots.unshift(spots[3]);
  return spots.map(([px, py]) => ({ x: px, y: py, w, h }));
}
const tucked = ({ box: b }, w, h) => ({ x: Math.max(2, Math.min(VIEW.w - w - 2, b.x)), y: Math.max(MAP_TOP + 1, Math.min(VIEW.h - MAP_FOOT - h - 1, b.y + b.h + 1)) });

/** What's at a point of the screen: its index among mapStops(world, info), or null. */
export function mapSpot(world, x, y, player = null, info = {}) {
  if (y < MAP_TOP || y >= VIEW.h - MAP_FOOT) return null;
  const { marks } = layOut(world, { ...info, player: player ?? info?.player });
  // a plate or a sign lies on top of the district behind it
  const hit = marks.find((mark) => within(mark.plate, x, y)) ?? marks.find((mark) => mark.stop.kind !== "yard" && within({ x: mark.box.x - 1, y: mark.box.y - 1, w: mark.box.w + 2, h: mark.box.h + 2 }, x, y)) ?? marks.find((mark) => mark.stop.kind === "yard" && within(mark.box, x, y));
  return hit ? hit.index : null;
}

// ---------------------------------------------------------------- the picture

export function paintCityMap(s, world, info = {}) {
  const t = Number.isFinite(info?.t) ? info.t : 0;
  const { view, stops, legend, site, marks } = layOut(world, info);
  const { k, X, Y, land, sx, sy } = view;
  s.rect(0, 0, VIEW.w, VIEW.h, "#12162a");
  slideIn(s, land, sx, sy);

  if (site) paintSiteOnMap(s, site, info?.build);
  for (const mark of marks) if (mark.stop.kind === "yard") paintDistrict(s, world.yards[mark.index], mark, info, view, t);

  for (const ride of info?.rides ?? world.rides ?? []) paintRide(s, X(ride.x), Y(ride.y), ride.kind);
  for (const boat of info?.boats ?? []) paintBoat(s, X(boat.x), Y(boat.y), true);
  for (const ping of info?.pings ?? []) paintFx(s, "ping", X(ping.x), Y(ping.y), t, "#ffcf4d");
  for (const car of info?.cars ?? []) {
    const wide = car.long ? 5 : 3;
    box(s, X(car.x) - (wide >> 1), Y(car.y) - 1, wide, 3, car.long ? "#ffcf4d" : "#ffffff", OUTLINE);
  }
  // signs from north to south, then their plates; the chosen one last, so nothing covers it
  const signs = marks.filter((mark) => mark.stop.kind !== "yard").sort((a, b) => a.chosen - b.chosen || a.y - b.y);
  for (const mark of signs) paintMark(s, world, mark, t);
  for (const mark of [...marks].sort((a, b) => a.chosen - b.chosen)) if (mark.plate) paintPlate(s, mark, world);

  for (const ping of info?.pings ?? []) {
    box(s, X(ping.x) - 2, Y(ping.y) - 4, 5, 8, "#ffcf4d", OUTLINE);
    s.rect(X(ping.x), Y(ping.y) - 3, 1, 3, OUTLINE);
    s.px(X(ping.x), Y(ping.y) + 1, OUTLINE);
  }
  for (const dot of info?.dots ?? []) {
    box(s, X(dot.x) - 2, Y(dot.y) - 3, 5, 6, dot.color, OUTLINE);
    s.rect(X(dot.x) - 1, Y(dot.y) - 1, 3, 1, "#eafcff");
  }
  if (info?.player && Number.isFinite(info.player.x) && Number.isFinite(info.player.y)) paintOwner(s, X(info.player.x), Y(info.player.y), t);
  if (view.zoom === 2) paintInset(s, world, view);
  else if (land.ox > 50) paintCompass(s, VIEW.w - 28, VIEW.h - MAP_FOOT - 26, world.biome === "rift" ? t : null);
  paintFrame(s, world, info, { legend, stops, t, k });
}

// The part of the land that's on the screen.
let window_ = null;
function slideIn(s, { picture, w }, sx, sy) {
  const high = VIEW.h - MAP_TOP - MAP_FOOT;
  if (s.data instanceof Uint32Array && s.w === VIEW.w && s.h === VIEW.h) {
    for (let y = 0; y < high; y += 1) s.data.set(picture.data.subarray((y + sy) * w + sx, (y + sy) * w + sx + VIEW.w), (y + MAP_TOP) * VIEW.w);
    return;
  }
  if (window_?.length !== VIEW.w * high) window_ = new Uint32Array(VIEW.w * high);
  for (let y = 0; y < high; y += 1) window_.set(picture.data.subarray((y + sy) * w + sx, (y + sy) * w + sx + VIEW.w), y * VIEW.w);
  blit(s, window_, VIEW.w, high, 0, MAP_TOP);
}

function paintDistrict(s, yard, { box: b, chosen }, info, { k, X, Y }, t) {
  const { x, y, w, h } = b;
  const color = STAGE_TINT[yard.stage] ?? STAGE_TINT.draft;
  s.rect(x, y, w, h, withAlpha(color, chosen ? 0.24 : 0.14));
  const dashed = yard.staked || yard.stage === "draft" || !STAGE_TINT[yard.stage];
  const rim = chosen ? (Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d") : color;
  for (const [rx, ry, rw, rh, c] of [[x - 1, y - 1, w + 2, h + 2, OUTLINE], [x, y, w, h, rim]]) {
    for (let i = 0; i < rw; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx + i, ry, c); s.px(rx + i, ry + rh - 1, c); }
    for (let i = 1; i < rh - 1; i += 1) if (!dashed || chosen || i % 5 < 3) { s.px(rx, ry + i, c); s.px(rx + rw - 1, ry + i, c); }
  }
  const size = Math.max(3, Math.round(64 * k) - 1);
  for (const plot of yard.plots ?? []) {
    const [px, py] = [X(plot.x), Y(plot.y)];
    for (let i = 0; i < size; i += 2) for (const [dx, dy] of [[i, 0], [i, size - 1], [0, i], [size - 1, i]]) s.px(px + dx, py + dy, "#f6e6c8");
  }
  for (const lot of yard.lots ?? []) {
    const status = info?.statuses?.get?.(lot.taskId) ?? "TODO";
    const [lx, ly] = [X(lot.x) + 1, Y(lot.y) + 1];
    const c = STATUS_COLOR[status] ?? STATUS_COLOR.TODO;
    box(s, lx - 1, ly - 1, size + 2, size + 2, c, OUTLINE);
    s.rect(lx, ly, size, Math.max(1, size >> 2), mix(c, "#ffffff", 0.45));
    if (size > 4) s.rect(lx + (size >> 1) - 1, ly + size - Math.max(1, size >> 1), 2, Math.max(1, size >> 1), mix(c, OUTLINE, 0.55));
    // somebody works here right now
    if ((status === "BUILDING" || status === "REWORK") && Math.floor(t * 3) % 2) box(s, lx - 2, ly - 2, size + 4, size + 4, null, "#ffffff");
  }
}

function paintMark(s, world, { stop, x, y, box: b, small, chosen }, t) {
  const hop = chosen ? Math.floor(t * 3) % 2 : 0;
  if (chosen) {
    // four corners around it
    const [x0, y0, x1, y1] = [b.x - 3, b.y - 3 - hop, b.x + b.w + 2, b.y + b.h + 2 - hop];
    const color = Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d";
    for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) for (let i = 0; i < 4; i += 1) for (const [px, py] of [[cx + dx * i, cy], [cx, cy + dy * i]]) {
      s.px(px + dx, py + dy, OUTLINE);
      s.px(px, py, color);
    }
  }
  if (stop.kind === "exit") paintWay(s, stop.exit.kind, x, y - hop, { chosen });
  else if (stop.kind === "signpost") paintSignpost(s, x, y, chosen, hop);
  else if (small) {
    s.rect(x - 1, y - 2, 3, 5, OUTLINE);
    s.rect(x - 2, y - 1, 5, 3, OUTLINE);
    s.rect(x - 1, y - 1, 3, 3, "#ffcf4d");
    s.px(x - 1, y - 1, "#fff6d0");
  } else paintSign(s, signOf(stop.spot.kind, world.biome), x, y - hop, { rim: OUTLINE });
}

function paintSignpost(s, x, y, chosen, up) {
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
}

// The name of a mark: a way's in teal, a district's in its stage's colour with how far it is, a place's on parchment.
function paintPlate(s, { stop, plate: { x, y, w, h }, words, progress, chosen }, world) {
  const tint = stop.kind === "yard" ? STAGE_TINT[world.yards[stop.yard].stage] ?? STAGE_TINT.draft : stop.kind === "spot" ? "#c9a96a" : "#6ff0dc";
  const paper = stop.kind === "spot";
  box(s, x, y, w, h, chosen ? "#fff1a8" : paper ? "#efdfba" : "#16121f", chosen || paper ? OUTLINE : tint);
  text(s, words, x + 3, y + 2, chosen || paper ? OUTLINE : mix(tint, "#ffffff", 0.35), { font: "3x5", maxWidth: 125, maxLines: 1 });
  if (progress?.total) {
    s.rect(x + 3, y + 9, w - 6, 2, chosen ? "#b9a068" : "#3a3350");
    s.rect(x + 3, y + 9, Math.round(((w - 6) * Math.min(progress.done, progress.total)) / progress.total), 2, chosen ? "#1f8f50" : "#4ADE80");
  }
}

const AFLOAT = new Set(["boat", "speedboat", "jetski", "raft", "sailboat", "rowboat", "canoe"]);
function paintRide(s, x, y, kind) {
  if (AFLOAT.has(kind)) return paintBoat(s, x, y, false);
  // two wheels and a body: something to ride stands here
  s.rect(x - 2, y - 2, 5, 4, OUTLINE);
  s.rect(x - 1, y - 1, 3, 1, "#ff9a3c");
  s.px(x - 1, y, "#c9d2de");
  s.px(x + 1, y, "#c9d2de");
}
function paintBoat(s, x, y, sails) {
  s.rect(x - 3, y, 7, 3, OUTLINE);
  s.rect(x - 2, y + 1, 5, 1, "#a5522e");
  s.rect(x - 2, y, 5, 1, "#d8804a");
  if (!sails) return;
  s.rect(x - 1, y - 5, 4, 5, OUTLINE);
  s.rect(x, y - 4, 1, 4, "#ffffff");
  s.rect(x + 1, y - 2, 1, 2, "#ffffff");
}

// A pin that hops where the owner stands.
function paintOwner(s, px, py, t) {
  const up = Math.floor(t * 3) % 2;
  s.rect(px - 2, py, 5, 1, withAlpha(OUTLINE, 0.45));
  box(s, px - 3, py - 10 - up, 7, 7, "#e2443f", OUTLINE);
  s.rect(px - 1, py - 8 - up, 3, 3, "#ffffff");
  s.rect(px - 1, py - 4 - up, 3, 1, OUTLINE);
  s.rect(px, py - 4 - up, 1, 3, OUTLINE);
  outlinedText(s, "YOU", px - 5, py - 17 - up, "#ffffff", OUTLINE, { font: "3x5" });
}

// ---- the big build: a small scaffold that fills up as pieces are placed, its name under it

function siteBox(site, build, { k, X, Y }) {
  const b = { x: X(site.x), y: Y(site.y), w: Math.round(SITE.w * k), h: Math.round(SITE.h * k) };
  if (!build) return { box: b, plate: null };
  const total = Math.max(0, Number(build.total) || 0);
  const count = `${Math.max(0, Math.min(total, Number(build.placed) || 0))}/${total}`;
  const label = String(build.name ?? "The build");
  const w = Math.min(96, textWidth(label, "3x5")) + textWidth(count, "3x5") + 10;
  return { box: b, label, count, plate: { x: Math.max(2, Math.min(VIEW.w - w - 2, b.x + ((b.w - w) >> 1))), y: b.y + b.h + 1, w, h: 9 } };
}

function paintSiteOnMap(s, { box: { x, y, w, h }, plate, label, count }, build) {
  for (let i = 0; i < w; i += 1) for (const yy of [y, y + h - 1]) s.px(x + i, yy, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  for (let i = 0; i < h; i += 1) for (const xx of [x, x + w - 1]) s.px(xx, y + i, (i >> 1) & 1 ? "#ffcf4d" : OUTLINE);
  const total = Math.max(0, Number(build?.total) || 0);
  const placed = Math.max(0, Math.min(total, Number(build?.placed) || 0));
  const [cols, rows] = [7, 4];
  const [cw, ch] = [Math.max(2, Math.floor((w - 10) / cols)), Math.max(2, Math.floor((h - 10) / rows))];
  const [bx, by] = [x + ((w - cols * cw) >> 1), y + h - 5 - rows * ch];
  // the build grows from the bottom up; what's still missing is only scaffolding
  const full = total ? Math.round((placed / total) * cols * rows) : 0;
  s.rect(bx - 2, by + rows * ch, cols * cw + 4, 2, "#fff1d0");
  s.rect(bx - 2, by + rows * ch + 2, cols * cw + 4, 1, OUTLINE);
  for (let i = 0; i < cols * rows; i += 1) {
    const cx = bx + (i % cols) * cw;
    const cy = by + (rows - 1 - Math.floor(i / cols)) * ch;
    if (i < full) {
      const brick = ["#ffcf4d", "#e0862a", "#f2b23c"][(i + Math.floor(i / cols)) % 3];
      if (cw > 2 && ch > 2) box(s, cx, cy, cw, ch, brick, "#8a4a1a");
      else s.rect(cx, cy, cw, ch, brick);
    } else {
      s.rect(cx, cy, cw, 1, withAlpha("#6b4226", 0.55));
      s.rect(cx, cy, 1, ch, withAlpha("#6b4226", 0.55));
    }
  }
  if (!plate) return;
  box(s, plate.x, plate.y, plate.w, plate.h, "#ffcf4d", OUTLINE);
  text(s, label, plate.x + 3, plate.y + 2, OUTLINE, { font: "3x5", maxWidth: 97, maxLines: 1 });
  text(s, count, plate.x + plate.w - 3 - textWidth(count, "3x5"), plate.y + 2, "#7a3a12", { font: "3x5" });
}

// ---- around the map

// The whole place, small, with a frame around what the closer map shows.
const INSET = 5;
function insetBox({ land }) {
  const small = land.k / CLOSER / INSET;
  const [w, h] = [Math.round((land.wide / land.k) * small), Math.round((land.tall / land.k) * small)];
  return { x: VIEW.w - w - 8, y: VIEW.h - MAP_FOOT - h - 6, w: w + 4, h: h + 4 };
}
function paintInset(s, world, view) {
  const whole = landOf(world, 1);
  const b = insetBox(view);
  box(s, b.x, b.y, b.w, b.h, "#e8d5a4", OUTLINE);
  const [w, h] = [b.w - 4, b.h - 4];
  const { data } = whole.picture;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const at = Math.floor(whole.oy + ((y + 0.5) / h) * whole.tall) * whole.w + Math.floor(whole.ox + ((x + 0.5) / w) * whole.wide);
    const v = data[at];
    s.px(b.x + 2 + x, b.y + 2 + y, `#${(((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255) | 0x1000000).toString(16).slice(1)}`);
  }
  const [fx, fy] = [w / view.land.wide, h / view.land.tall];
  const high = VIEW.h - MAP_TOP - MAP_FOOT;
  const x0 = Math.max(0, Math.round((view.sx - view.land.ox) * fx));
  const y0 = Math.max(0, Math.round((view.sy - view.land.oy) * fy));
  box(s, b.x + 2 + x0, b.y + 2 + y0, Math.min(w - x0, Math.round(VIEW.w * fx)), Math.min(h - y0, Math.round(high * fy)), null, "#ffffff");
}

// North is up. On the other side the needle can't decide.
function paintCompass(s, cx, cy, lost) {
  for (let y = -11; y <= 11; y += 1) for (let x = -11; x <= 11; x += 1) {
    const d = x * x + y * y;
    if (d <= 125) s.px(cx + x, cy + y, d > 104 ? OUTLINE : d > 82 ? "#c9a96a" : d > 68 ? "#8a6a3a" : "#efdfba");
  }
  const a = lost === null ? 0 : lost * 1.7 + Math.sin(lost * 3.1) * 1.4;
  for (let i = -7; i <= 7; i += 0.5) {
    const wide = Math.max(0, 2.2 - Math.abs(i) * 0.32);
    for (let j = -wide; j <= wide; j += 0.5) s.px(Math.round(cx + Math.sin(a) * i + Math.cos(a) * j), Math.round(cy - Math.cos(a) * i + Math.sin(a) * j), i > 0 ? (j < 0 ? "#e2513f" : "#a5302a") : j < 0 ? "#8b90a6" : "#565b72");
  }
  s.px(cx, cy, "#fff1a8");
  outlinedText(s, lost === null ? "N" : "?", cx - 1, cy - 20, "#efdfba", OUTLINE, { font: "3x5" });
}

const inWords = (place) => {
  const label = String(BIOMES[place]?.label ?? place).replace(/^The /, "");
  return `the ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
};

// Where it lies, seen from the middle of the town.
function whereabouts(world, { x, y }) {
  const { site, plot } = world;
  const from = site ? { x: site.x + SITE.w / 2, y: site.y + SITE.h / 2 } : plot?.w ? { x: plot.x + plot.w / 2, y: plot.y + plot.h / 2 } : world.spawn ?? { x: 0, y: 0 };
  const [dx, dy] = [(x - from.x) / TILE, (y - from.y) / TILE];
  const far = Math.hypot(dx, dy);
  const turn = Math.round((Math.atan2(dy, dx) * 4) / Math.PI + 8) % 8;
  const side = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"][turn];
  return far < 26 ? "close to the square" : far < 70 ? `on the ${side} side of town` : `out in the ${side}`;
}

function wordsFor(world, stop, info) {
  if (!stop) return "";
  if (stop.kind === "signpost") return "The road out of town: the signpost asks where you want to go.";
  if (stop.kind === "exit") return `${stop.label}: the way to ${inWords(stop.to)}.`;
  if (stop.kind === "spot") return `${stop.label}, ${whereabouts(world, stop)}.`;
  const p = info?.progress?.get?.(stop.id) ?? { done: 0, total: 0 };
  return `${stop.label}${p.total ? `: ${p.done} of ${p.total} built and checked` : ": no tasks yet"}`;
}

// The strips above and below, and what the colours mean.
function paintFrame(s, world, info, { legend, stops, t }) {
  const night = "#12162a";
  s.rect(0, 0, VIEW.w, MAP_TOP - 1, night);
  s.rect(0, MAP_TOP - 1, VIEW.w, 1, "#3a3266");
  text(s, info?.visiting ? "1 MAP" : "1 MILESTONES", 8, 6, "#fff1a8", { font: "3x5" });
  const help = `ARROWS CHOOSE${info?.zoom ? (info.zoom === 2 ? " · Z WHOLE MAP" : " · Z CLOSER") : ""} · ENTER GO THERE · 3 WALK`;
  const helpX = VIEW.w - 8 - textWidth(help, "3x5");
  text(s, help, helpX, 6, "#93a1b2", { font: "3x5" });
  if (info?.title) text(s, String(info?.visiting?.here ?? info.title), 62, 5, INK, { maxWidth: helpX - 72, maxLines: 1 });
  if (info?.demo) {
    const label = "DEMO: SIMULATED RUN";
    const w = textWidth(label, "3x5") + 8;
    box(s, VIEW.w - 6 - w, MAP_TOP + 2, w, 11, "#d9a13a", OUTLINE);
    text(s, label, VIEW.w - 2 - w, MAP_TOP + 5, OUTLINE, { font: "3x5" });
  }
  const y = VIEW.h - MAP_FOOT;
  s.rect(0, y, VIEW.w, 1, "#3a3266");
  s.rect(0, y + 1, VIEW.w, MAP_FOOT - 1, night);
  if (legend.length) s.rect(4, MAP_TOP + 2, LEGEND_W, legend.length * 9 + 5, withAlpha(night, 0.8));
  legend.forEach((status, i) => {
    box(s, 8, MAP_TOP + 5 + i * 9, 6, 7, STATUS_COLOR[status], OUTLINE);
    text(s, status === "QA" ? "QA" : STATUS_LABEL[status] ?? status, 17, MAP_TOP + 6 + i * 9, "#c9d2de", { font: "3x5", maxWidth: LEGEND_W - 14, maxLines: 1 });
  });
  const chosen = stops[info?.cursor];
  const line = wordsFor(world, chosen, info) || (info?.visiting ? `Your build is ${info.visiting.home}. The signpost takes you there, or on.` : world.yards?.length ? "" : "No milestones yet. Sveta knows what comes first.");
  if (!line) return;
  if (chosen) s.rect(8, y + 6, 3, 9, Math.floor(t * 4) % 2 ? "#ffffff" : "#ffcf4d");
  text(s, line, chosen ? 15 : 8, y + 7, "#fff1a8", { maxWidth: VIEW.w - 24, maxLines: 1 });
}
