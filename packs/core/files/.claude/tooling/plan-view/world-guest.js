// Loxper world: every place can be the home of another project of the owner's. On a visit its build stands on the plot in
// the middle of town, as far as it is; on the world's map the place carries its name. Pure: no DOM, no network.

import { TILE } from "./city-kit.js";
import { paintPlinth } from "./build-scenes.js";

const CELL = 4;
const BASE = 14; // px: how deep the plinth is, and what nobody walks through

/** The collection's list → Map(place → the newest build of another project there). */
export function neighboursOf(builds) {
  const there = new Map();
  for (const build of builds ?? []) {
    if (build.here || !build.biome) continue;
    const kept = there.get(build.biome);
    if (!kept || String(build.updatedAt) > String(kept.updatedAt)) there.set(build.biome, build);
  }
  return there;
}

/** The build on the plot (px), standing near its lower edge → a drawable with its `base`, or null without a picture. */
export function guestOn(plot, drawing, place, id = "guest") {
  const picture = drawing?.picture;
  if (!plot || !picture) return null;
  const w = picture.w + 28;
  const h = picture.h + BASE;
  const x = Math.round(plot.x + (plot.w - w) / 2);
  const y = Math.round(plot.y + plot.h - 28 - h);
  return { key: `guest:${id}`, x, y, w, h, sortY: y + h, layer: 1, base: { x: x + 4, y: y + picture.h, w: w - 8, h: BASE - 2 }, paint(s) {
    paintPlinth(s, place, w / 2, picture.h, w - 8, 10);
    for (let py = 0; py < picture.h; py += 1) for (let px = 0; px < picture.w; px += 1) if (picture.data[py * picture.w + px]) s.data[py * w + 14 + px] = picture.data[py * picture.w + px];
  } };
}

/** Nobody walks through its base: marks the world's mask (and the tiles it fills). */
export function standsOn(world, { base }) {
  if (world.mask) for (let y = Math.floor(base.y / CELL); y * CELL < base.y + base.h; y += 1) for (let x = Math.floor(base.x / CELL); x * CELL < base.x + base.w; x += 1) world.mask[y * world.tilesW * (TILE / CELL) + x] = 1;
  for (let y = Math.floor((base.y + 4) / TILE); y * TILE + 8 < base.y + base.h; y += 1) for (let x = Math.ceil(base.x / TILE); (x + 1) * TILE <= base.x + base.w; x += 1) world.solid[y * world.tilesW + x] = 1;
}
