// Loxper world: the map of the whole world, as the window "Where to?" shows it (world-places.js). Nine places where
// world-map.js puts them: towns made of the game's own houses and sights, small as toys, on land, by the sea, in the sky,
// under the mountain and somewhere else, and the ways between them. Pure painting: no DOM; the same facts give the same map.
//
// The map is painted in parts, so the window can show it at once and let the towns appear: atlasLand() (once per size),
// atlasTown() (one place), and paintAtlas(), which puts them together with everything that moves.

import { OUTLINE, gridSurface, mix, noise, withAlpha } from "./world-art.js";
import { BAYER, P, ball, blend, halo, hexOf, picture, poly, smooth, smoothField } from "./pixel-kit.js";
import { fitPicture } from "./build-blueprint.js";
import { buildingDrawable } from "./city-houses.js";
import { propDrawable } from "./city-props.js";
import { PLACES, ROUTES, routeOf } from "./world-map.js";

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

// ================================================================ where things are

/** Big enough for the big towns? They are two sizes, so that the letters under them always fit. */
export const isWide = (w, h) => w >= 430 && h >= 196;
const plateOf = (w, h) => (isWide(w, h) ? { rx: 45, ry: 13, by: 3 } : { rx: 33, ry: 9, by: 4 });
/** The middle of a place's ground (px). */
export const spotOf = (place, w, h) => {
  const { rx, ry } = plateOf(w, h);
  const { x, y } = PLACES[place];
  const top = isWide(w, h) ? 40 : 31; // the towns are higher than their ground
  return { x: Math.round(clamp(x * w, rx + 3, w - rx - 3)), y: Math.round(clamp(y * h, top, h - ry - 23)) };
};
/** What belongs to a place, for the mouse: from the roofs to the edge of its ground. */
export const boxOf = (place, w, h) => {
  const { rx, ry } = plateOf(w, h);
  const { x, y } = spotOf(place, w, h);
  const high = isWide(w, h) ? 34 : 26;
  return { x: x - rx, y: Math.max(0, y - high), w: rx * 2, h: Math.min(y, high) + ry + 5 };
};

/**
 * The place next to `from` in a direction (dx, dy: -1, 0 or 1), as the arrow keys want it: near, and more that way than to
 * the side. null when there is none.
 */
export function nextPlace(from, dx, dy, places = Object.keys(PLACES)) {
  let best = null;
  for (const place of places) {
    if (place === from) continue;
    // the map is about twice as wide as it's high
    const [x, y] = [(PLACES[place].x - PLACES[from].x) * 2, PLACES[place].y - PLACES[from].y];
    const [ahead, aside] = [x * dx + y * dy, Math.abs(x * dy) + Math.abs(y * dx)];
    if (ahead < 0.08 || aside > ahead * 2.4) continue;
    const far = ahead + aside * 1.7;
    if (!best || far < best.far) best = { place, far };
  }
  return best?.place ?? null;
}

// The points a way goes through between its first and its second end, 0–1 of the map.
const BENDS = {
  highway: [[0.36, 0.63], [0.44, 0.53]],
  "desert-road": [[0.915, 0.57], [0.9, 0.7]],
  "mountain-path": [[0.225, 0.45], [0.33, 0.415], [0.235, 0.365]],
  bay: [[0.24, 0.72], [0.31, 0.87]],
  "warm-sea": [[0.56, 0.945], [0.68, 0.92]],
  "night-train": [[0.63, 0.41], [0.73, 0.4]],
  rocket: [[0.63, 0.3], [0.71, 0.1]],
  "ice-cave": [[0.37, 0.31], [0.46, 0.3]],
  "old-mine": [[0.66, 0.29], [0.75, 0.31]],
  "mountain-portal": [[0.24, 0.13], [0.17, 0.2]],
  "black-stone": [[0.68, 0.03], [0.28, 0.02]],
};
const lines = new Map();
/** A way as a list of points, about one a px, from its first end to its second. */
export function lineOf(id, w, h) {
  const key = `${id}:${w}x${h}`;
  if (lines.has(key)) return lines.get(key);
  const [a, b] = Object.keys(routeOf(id).ends).map((place) => spotOf(place, w, h));
  const p = [a, ...BENDS[id].map(([x, y]) => ({ x: x * w, y: y * h })), b];
  const out = [];
  for (let i = 0; i + 1 < p.length; i += 1) {
    const [p0, p1, p2, p3] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    const many = Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) * 1.3) + 1;
    for (let n = 0; n < many; n += 1) {
      const t = n / many;
      const at = (q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t ** 3);
      const next = { x: clamp(at("x"), 2, w - 3), y: clamp(at("y"), 2, h - 3) }; // a bend may not leave the map
      const last = out.at(-1);
      if (!last || Math.hypot(next.x - last.x, next.y - last.y) >= 1) out.push(next);
    }
  }
  if (lines.size > 200) lines.clear();
  lines.set(key, out);
  return out;
}
// Only what's seen of it: a way ends at the edge of a town's ground.
function outside(id, w, h) {
  const { rx, ry } = plateOf(w, h);
  const ends = Object.keys(routeOf(id).ends).map((place) => spotOf(place, w, h));
  return lineOf(id, w, h).filter((p) => ends.every((end) => ((p.x - end.x) / (rx + 2)) ** 2 + ((p.y - end.y) / (ry + 3)) ** 2 > 1));
}

// ================================================================ the land

// Ellipses that grow together: [x, y, rx, ry].
const LAND = [[0.3, 0.44, 0.25, 0.27], [0.55, 0.43, 0.24, 0.25], [0.8, 0.44, 0.2, 0.22], [0.9, 0.62, 0.11, 0.24], [0.81, 0.83, 0.18, 0.18], [0.45, 0.885, 0.125, 0.135], [0.13, 0.47, 0.09, 0.09]];
const HORIZON = 0.29;
const SOILS = {
  meadow: ["#579a42", "#4c8a39", "#6fb355"], snow: ["#e4ebf4", "#cfdaea", "#ffffff"], neon: ["#2c2354", "#241c46", "#3b3070"], rust: ["#875531", "#744526", "#a06a3e"],
  sand: ["#e1c07d", "#d2ae68", "#f0d79c"], harbor: ["#7da06a", "#6c8f5c", "#96b87e"],
};
const GROUND = Object.keys(SOILS);
const PULL = { snow: 0.8, harbor: 0.9, meadow: 1.15 }; // how far each one's land reaches

function terrain(w, h) {
  const g = gridSurface(w, h);
  const { data } = g;
  const horizon = Math.round(h * HORIZON);
  const spots = GROUND.map((place) => ({ place, x: PLACES[place].x * w, y: PLACES[place].y * h, pull: PULL[place] ?? 1 }));
  const soils = Object.fromEntries(GROUND.map((place) => [place, SOILS[place].map(P)]));
  const near = new Float32Array(w * h); // over 0: land, and how far from the shore
  const kinds = new Array(w * h).fill(null);
  const field = (cell, seed) => smoothField(0, 0, w, h, cell, seed);
  const [broad, fine, sway] = [field(26, 3), field(9, 4), field(18, 21)];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    let k = 9;
    for (const [cx, cy, rx, ry] of LAND) k = Math.min(k, ((x / w - cx) / rx) ** 2 + ((y / h - cy) / ry) ** 2);
    const i = y * w + x;
    near[i] = 1 - Math.sqrt(k) + (broad[i] - 0.5) * 0.34 + (fine[i] - 0.5) * 0.12;
  }
  // the sky: somebody else's on the left, day in the middle, night on the right
  const dome = [["#1f1140", "#3a1f66", "#7a4a94", "#c98ab0"], ["#5aa6dc", "#86c3ea", "#b4dcf2", "#e3f1ee"], ["#05071a", "#0c1030", "#232a5c", "#5d4a78"]].map((list) => list.map(P));
  const pickSky = (list, k, dot) => {
    const at = clamp(k) * (list.length - 1);
    const i = Math.min(list.length - 2, Math.floor(at));
    return at - i > dot ? list[i + 1] : list[i];
  };
  const [pale, blue, mild, teal, light, shoal, white, dark] = ["#8fc9e2", "#2f79b4", "#a9dcd2", "#2f9a9c", "#a8e4dc", "#7fd0d6", "#ffffff", "#123a66"].map(P);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const dot = (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
    const i = y * w + x;
    const [u, v] = [x / w, y / h];
    if (y < horizon + 1) {
      const wave = (smooth(x, y * 2, 34, 8) - 0.5) * 0.12;
      const left = clamp((0.245 - u + wave - v * 0.14) / 0.09);
      const right = clamp((u - 0.66 + wave + v * 0.02) / 0.12);
      const list = left > dot ? dome[0] : right > dot ? dome[2] : dome[1];
      data[i] = pickSky(list, v / HORIZON, dot);
      continue;
    }
    // the sea: pale at the horizon, warm in the east, light at the shore
    const deep = clamp((v - HORIZON) / (1 - HORIZON));
    const warm = clamp((u - 0.42) * 1.8);
    const base = blend(blend(pale, blue, clamp(deep * 1.9)), blend(mild, teal, clamp(deep * 1.7)), warm);
    const shore = near[i];
    data[i] = shore > -0.09 - dot * 0.05 ? blend(base, light, 0.45) : shore > -0.2 - dot * 0.06 ? blend(base, shoal, 0.2) : base;
    const n = noise(x >> 2, y, 12);
    if (n > 0.93 && ((x >> 2) + y) % 3 === 0) data[i] = blend(data[i], white, 0.38);
    else if (n < 0.06) data[i] = blend(data[i], dark, 0.16);
  }
  // land, with the soil of the town that's nearest
  for (let y = horizon - 2; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    if (near[i] <= 0) continue;
    const bend = (sway[i] - 0.5) * 26;
    let [one, two] = [null, null];
    for (const s of spots) {
      const [ax, ay] = [x - s.x + bend, (y - s.y) * 1.9 + bend * 0.6];
      const far = Math.sqrt(ax * ax + ay * ay) / s.pull;
      if (!one || far < one.far) (two = one), (one = { s, far });
      else if (!two || far < two.far) two = { s, far };
    }
    const dot = (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
    const mixed = clamp(1 - (two.far - one.far) / 15) * 0.5;
    const { place } = mixed > dot ? two.s : one.s;
    kinds[i] = place;
    const n = noise(x >> 1, y >> 1, 5);
    data[i] = soils[place][n > 0.86 ? 2 : n < 0.16 ? 1 : 0];
    if (near[i] < 0.035 && place !== "neon") data[i] = blend(data[i], P(place === "snow" ? "#9fb4cc" : "#f0dca6"), 0.6);
  }
  // its edge falls down to the water, and the water breaks there
  const cliff = [P("#8a6a4c"), P("#6b4d38"), P("#4a3328")];
  for (let x = 0; x < w; x += 1) for (let y = horizon; y < h; y += 1) {
    const i = y * w + x;
    if (kinds[i] || y < 1 || !kinds[i - w]) continue;
    for (let q = 0; q < 6 && y + q < h; q += 1) {
      const j = i + q * w;
      if (kinds[j]) break;
      data[j] = q === 5 ? P("#d8f4f0") : q === 4 ? P(OUTLINE) : cliff[Math.min(2, q >> 1)];
    }
  }
  return { g, near, kinds, horizon };
}

// A mountain with its light side to the left and snow on top.
function mountain(g, cx, base, high, wide, seed, [lit, shade, dark], snow = 0.42) {
  const { data, w, h } = g;
  const top = Math.round(base - high);
  const line = P(OUTLINE);
  const [a, b, c, s1, s2] = [P(lit), P(shade), P(dark), P("#ffffff"), P("#b9cbe4")];
  for (let y = Math.max(0, top); y < Math.min(h, base); y += 1) {
    const k = (y - top) / high;
    const jag = (seed2) => (smooth(3 + seed2, y, 5, seed) - 0.5) * 9 * k;
    const [from, to] = [Math.round(cx - wide * k ** 0.9 + jag(1)), Math.round(cx + wide * k ** 0.86 + jag(40))];
    const ridge = cx + (smooth(9, y, 7, seed + 5) - 0.5) * 14 * k + high * 0.06 * k;
    for (let x = Math.max(0, from); x <= Math.min(w - 1, to); x += 1) {
      const i = y * w + x;
      if (x === from || x === to || y === top) {
        data[i] = line;
        continue;
      }
      const side = x < ridge;
      const fold = smooth(x + (side ? y : -y), y, 7, seed + 9);
      const cap = k < snow + (smooth(x, 3, 5, seed + 2) - 0.5) * 0.3;
      data[i] = cap ? (side ? (fold > 0.3 ? s1 : s2) : fold > 0.62 ? s1 : s2) : side ? (fold > 0.42 ? a : b) : fold > 0.58 ? b : c;
    }
  }
}

// What grows and stands between the towns, one small thing here and there.
const tiny = {
  tree(g, x, y, n) {
    const [dk, md, lt] = n > 0.8 ? ["#a8602a", "#d98f3a", "#f3b95c"] : ["#2f6a2c", "#458a38", "#6fb350"];
    g.rect(x + 1, y - 1, 1, 2, "#5f3f28");
    g.rect(x - 1, y - 4, 5, 3, md), g.rect(x, y - 5, 3, 1, lt), g.rect(x - 1, y - 4, 2, 1, lt), g.rect(x + 2, y - 2, 2, 1, dk), g.rect(x, y - 1, 1, 1, dk);
  },
  pine(g, x, y, n) {
    g.rect(x, y - 1, 1, 2, "#5a3a26");
    for (let q = 0; q < 5; q += 1) g.rect(x - (q >> 1), y - 6 + q, 1 + (q >> 1) * 2, 1, q < 2 || (q === 3 && n > 0.4) ? "#eaf1f8" : "#2f5a48");
  },
  dune(g, x, y) {
    g.rect(x - 3, y, 7, 1, "#c79a55"), g.rect(x - 1, y - 1, 4, 1, "#f6e3b0"), g.rect(x - 4, y + 1, 3, 1, "#c79a55");
  },
  palm(g, x, y) {
    g.rect(x, y - 4, 1, 5, "#8a5a30"), g.rect(x - 2, y - 5, 5, 1, "#4f8f3a"), g.rect(x - 3, y - 4, 2, 1, "#3d7a34"), g.rect(x + 2, y - 4, 2, 1, "#3d7a34"), g.px(x, y - 6, "#73b352");
  },
  block(g, x, y, n) {
    const high = 4 + Math.floor(n * 6);
    g.rect(x - 1, y - high - 1, 6, high + 2, OUTLINE), g.rect(x, y - high, 4, high, "#463a7c");
    for (let q = 0; q < high - 1; q += 2) for (const dx of [0, 2]) if (noise(x + dx, y - q, 7) > 0.45) g.rect(x + dx + (q % 4 ? 0 : 1), y - high + 1 + q, 1, 1, ["#ffe07a", "#6ff0dc", "#ff5fa2"][Math.floor(noise(x, q, 8) * 3)]);
  },
  heap(g, x, y) {
    g.rect(x - 2, y - 1, 6, 2, "#4a3024"), g.rect(x - 1, y - 2, 3, 1, "#6b4330"), g.px(x, y - 2, "#ff8a3c");
  },
  stump(g, x, y) {
    g.rect(x, y - 4, 1, 5, "#3d2a1e"), g.rect(x + 1, y - 3, 1, 1, "#3d2a1e"), g.rect(x + 2, y - 4, 1, 1, "#3d2a1e"), g.rect(x - 1, y - 2, 1, 1, "#3d2a1e");
  },
  field(g, x, y, n) {
    const [a, b] = n > 0.5 ? ["#d9b44a", "#c39a38"] : ["#7fbf4c", "#63a33c"];
    for (let q = 0; q < 4; q += 1) g.rect(x - 3 - q, y - 2 + q, 10, 1, q & 1 ? a : b);
  },
};
const GROWS = { meadow: ["tree", "tree", "field", "tree"], snow: ["pine", "pine"], sand: ["dune", "palm", "dune"], neon: ["block"], rust: ["heap", "stump", "heap"], harbor: ["tree", "tree"] };

function cloud(g, x, y, r) {
  for (const [dx, dy, rx, ry] of [[0, 0, 1, 0.26], [-0.4, -0.18, 0.42, 0.32], [0.1, -0.32, 0.46, 0.36], [0.5, -0.1, 0.34, 0.24]]) for (let q = -Math.ceil(ry * r); q <= 1; q += 1) {
    const half = rx * r * Math.sqrt(Math.max(0, 1 - (q / (ry * r + 0.4)) ** 2));
    if (half > 0.5) g.rect(Math.round(x + dx * r - half), Math.round(y + dy * r + q), Math.round(half * 2), 1, q > -1 ? "#c4dcee" : "#ffffff");
  }
}

// The hall in the mountain where the underworld lies: one looks in from the side.
function cavern(g, w, h) {
  const { x, y } = spotOf("cave", w, h);
  const { rx, ry } = plateOf(w, h);
  const [wide, high] = [rx + 9, isWide(w, h) ? 31 : 23];
  const inside = (dx, dy) => {
    const edge = 1 + (noise(Math.round(dx) >> 2, Math.round(dy) >> 2, 17) - 0.5) * 0.1;
    return dy > 0 ? (dx / wide) ** 2 + (dy / (ry + 6)) ** 2 < edge : (dx / wide) ** 2 + (dy / high) ** 2 < edge;
  };
  for (let dy = -high - 4; dy < ry + 9; dy += 1) for (let dx = -wide - 5; dx <= wide + 5; dx += 1) {
    if (inside(dx, dy)) {
      const deep = clamp(1 - Math.hypot(dx / wide, (dy + 4) / high));
      const dot = (BAYER[(((y + dy) & 3) << 2) | ((x + dx) & 3)] + 0.5) / 16;
      g.px(x + dx, y + dy, deep > dot * 1.4 ? "#2c2444" : deep > dot * 0.5 ? "#1f1932" : "#151022");
    } else if (inside(dx * 0.94, dy * 0.92)) g.px(x + dx, y + dy, dy < 0 && dx < 0 ? "#3a3148" : "#8a7a92");
  }
  for (let i = 0; i < 9; i += 1) { // stone teeth
    const dx = Math.round((i / 8 - 0.5) * wide * 1.5);
    const long = 3 + Math.floor(noise(i, 4, 4) * 6);
    const from = Math.round(-high * Math.sqrt(1 - (dx / wide) ** 2));
    for (let q = 0; q < long; q += 1) g.rect(x + dx - (long - q > 3 ? 1 : 0), y + from + q, long - q > 3 ? 3 : 1, 1, q < 2 ? "#6a5d74" : "#4a4058");
  }
  halo(g, x, y - 6, high, "#5fe0d0", 0.1);
}

/** Land, sea and sky, without the towns and the ways. */
export function atlasLand(w, h) {
  const { g, near, kinds, horizon } = terrain(w, h);
  // stars on both sides, the day between them
  for (let i = 0; i < w / 3; i += 1) {
    const [x, y, n] = [Math.floor(noise(i, 1, 31) * w), Math.floor(noise(i, 2, 31) * horizon * 0.9), noise(i, 3, 31)];
    if (x / w < 0.18 || x / w > 0.74) g.px(x, y, n > 0.85 ? "#ffffff" : n > 0.4 ? "#a9a2d8" : "#5d5a94");
  }
  for (const [x, y, r] of [[0.66, 0.17, 13], [0.475, 0.055, 10], [0.7, 0.245, 9]]) cloud(g, x * w, y * h, (r * w) / 540);
  const rock = ["#8d93a8", "#6d7288", "#4d5068"];
  const k = h / 220;
  const s = w / 540;
  for (const [x, y, high, wide, seed, tone, snow] of [
    [0.2, 0.31, 40, 44, 3, ["#a8b4cc", "#8a96b2", "#6d7896"], 0.5], [0.42, 0.33, 52, 54, 5, ["#a8b4cc", "#8a96b2", "#6d7896"], 0.5], [0.7, 0.34, 40, 46, 11, ["#8f7c80", "#6f5f68", "#54465a"], 0.16],
    [0.31, 0.3, 56, 50, 7, rock, 0.62], [0.5, 0.385, 70, 62, 13, rock, 0.36], [0.63, 0.39, 62, 60, 17, ["#7f7f94", "#62627a", "#47465e"], 0.24], [0.565, 0.4, 84, 74, 19, rock, 0.26],
  ]) mountain(g, x * w, Math.round(y * h), high * k, wide * s, seed, tone, snow);
  // things between the towns, where there's room for them
  const busy = Object.keys(PLACES).map((place) => ({ ...spotOf(place, w, h) }));
  const { rx, ry } = plateOf(w, h);
  const ways = ROUTES.filter((route) => ["road", "climb", "rail"].includes(route.kind)).flatMap((route) => lineOf(route.id, w, h).filter((_, i) => i % 4 === 0));
  const small = [];
  const cell = 11;
  for (let cy = Math.floor(horizon / cell); cy * cell < h; cy += 1) for (let cx = 0; cx * cell < w; cx += 1) {
    const [x, y] = [Math.round((cx + 0.2 + noise(cx, cy, 41) * 0.6) * cell), Math.round((cy + 0.2 + noise(cx, cy, 42) * 0.6) * cell)];
    const i = y * w + x;
    const place = kinds[i];
    if (!place || near[i] < 0.12 || noise(cx, cy, 43) > (place === "neon" ? 0.95 : 0.74) || y > h - 4) continue;
    if (g.data[i] === P(OUTLINE) || y < h * 0.4 && x > w * 0.42 && x < w * 0.72) continue; // rock
    if (busy.some((b) => Math.abs(b.x - x) < rx + 7 && y - b.y > -ry - 14 && y - b.y < ry + 20) || ways.some((p) => Math.abs(p.x - x) < 8 && p.y - y < 5 && y - p.y < 11)) continue;
    const list = GROWS[place];
    small.push({ kind: list[Math.floor(noise(cx, cy, 44) * list.length)], x, y, n: noise(cx, cy, 45) });
  }
  for (const one of small.sort((a, b) => a.y - b.y)) tiny[one.kind](g, one.x, one.y, one.n);
  cavern(g, w, h);
  return g;
}

// ================================================================ the ways

const under = new Set(["cave", "mine"]);
/** One way on the land's picture, as it is there: a road, rails, a path, a line on the water, a tunnel, a dotted arc. */
export function paintWay(g, id, w, h) {
  const { kind } = routeOf(id);
  const line = outside(id, w, h);
  const at = (p, dx = 0, dy = 0) => [Math.round(p.x) + dx, Math.round(p.y) + dy];
  if (kind === "road") {
    for (const p of line) g.rect(...at(p, -2, -2), 5, 5, OUTLINE);
    line.forEach((p, i) => g.rect(...at(p, -1, -1), 3, 3, mix(id === "highway" ? "#d8bd92" : "#b98a50", id === "highway" ? "#5a5478" : "#e8c98a", i / line.length)));
    line.forEach((p, i) => i % 6 < 3 && g.px(...at(p), id === "highway" && i > line.length / 2 ? "#ffe07a" : "#fff6d8"));
  } else if (kind === "rail") {
    for (const p of line) g.rect(...at(p, -1, -2), 3, 5, "#2a1c18");
    line.forEach((p, i) => i % 4 === 0 && g.rect(...at(p, 0, -2), 1, 5, "#8a5a30"));
    for (const p of line) g.px(...at(p, 0, -1), "#c9ced8"), g.px(...at(p, 0, 1), "#9aa1ad");
  } else if (kind === "climb") {
    for (const p of line) g.rect(...at(p, -1, -1), 3, 3, "#4a3a2a");
    line.forEach((p, i) => i % 3 < 2 && g.rect(...at(p), 1, 1, "#f0dca6"));
  } else if (kind === "sea") line.forEach((p, i) => i % 7 < 4 && (g.rect(...at(p, 0, 1), 1, 1, withAlpha("#0f3a5c", 0.5)), g.px(...at(p), "#f4fbff")));
  else if (under.has(kind)) {
    for (const p of line) g.rect(...at(p, -4, -4), 9, 9, kind === "cave" ? "#8fb6d0" : "#8a7a92");
    for (const p of line) g.rect(...at(p, -3, -3), 7, 7, "#17111f");
    line.forEach((p, i) => {
      if (i % 9 === 4) (halo(g, ...at(p, 0, -1), 4, kind === "cave" ? "#8affff" : "#ffcf6b", 0.5), g.px(...at(p, 0, -2), kind === "cave" ? "#e6ffff" : "#ffe07a"));
      if (kind === "mine") g.px(...at(p, 0, 2), i % 3 ? "#8a8f9d" : "#7a5230");
      else if (i % 3 === 0) g.px(...at(p, 0, 2), "#a8d8ee");
    });
  } else line.forEach((p, i) => {
    if (kind === "portal") i % 6 < 2 && g.rect(...at(p), 2, 1, i % 12 < 6 ? "#ff9ad8" : "#8affea");
    else i % 6 < 3 && g.px(...at(p), "#ffffff");
  });
  return g;
}

// ================================================================ the towns

// [what, where it stands: x from -1 to 1 of the ground, y the same, variant or size]. s: a sight or a thing of the town, h: a house.
const TOWNS = {
  meadow: [["s", "chapel", -0.2, -0.5], ["h", "house", 0.34, -0.55, [48, 54, 2]], ["s", "watermill", -0.68, -0.05], ["h", "cottage", 0.82, -0.2, [40, 40, 7]], ["h", "house", 0.02, 0.16, [44, 50, 5]], ["s", "tree", -0.35, 0.62], ["s", "haystack", -0.08, 0.8]],
  snow: [["s", "observatory", 0.42, -0.6], ["s", "chapel", -0.36, -0.55], ["h", "house", -0.75, 0, [48, 54, 2]], ["h", "house", 0.02, -0.1, [44, 50, 5]], ["s", "pine", 0.88, 0], ["s", "igloo", -0.3, 0.6], ["s", "snowman", -0.02, 0.72]],
  neon: [["s", "ferris", 0.42, -0.6], ["h", "tower", -0.35, -0.6, [48, 96, 1]], ["h", "tower", 0.02, -0.5, [44, 84, 4]], ["h", "shop", -0.74, -0.05, [48, 44, 3]], ["h", "house", 0.86, -0.15, [40, 50, 2]], ["s", "shrine", -0.28, 0.42]],
  rust: [["s", "furnace", -0.28, -0.6], ["s", "pitwheel", 0.36, -0.6], ["h", "house", -0.76, -0.1, [48, 54, 2]], ["h", "tower", 0.8, -0.35, [40, 72, 1]], ["s", "tanks", -0.1, 0.36], ["s", "orecart", -0.52, 0.68]],
  sand: [["s", "smallpyramid", 0.5, -0.65], ["h", "tower", -0.18, -0.55, [48, 96, 1]], ["h", "house", -0.62, -0.25, [44, 50, 5]], ["h", "house", 0.12, -0.12, [48, 54, 2]], ["s", "tent", -0.42, 0.5], ["s", "tree", -0.88, 0.2]],
  harbor: [["s", "lighthouse", -0.7, -0.45], ["s", "gantry", 0.36, -0.6], ["h", "house", -0.24, -0.45, [48, 54, 2]], ["h", "shop", 0.88, -0.2, [44, 44, 3]], ["s", "containers", -0.28, 0.4]],
  cave: [["s", "deeptemple", 0.08, -0.6], ["s", "giantshroom", -0.62, -0.4], ["h", "house", 0.74, -0.35, [44, 50, 5]], ["s", "bigcrystal", -0.28, 0.1], ["s", "glowshroom", -0.86, 0.3], ["h", "cottage", -0.5, 0.56, [40, 40, 7]]],
  orbit: [["s", "bigdish", -0.46, -0.6], ["h", "barn", 0.36, -0.55, [72, 60, 4]], ["h", "tower", 0.0, -0.4, [48, 96, 1]], ["h", "house", -0.76, 0, [44, 50, 5]], ["s", "lander", -0.2, 0.45], ["s", "moonflag", 0.86, 0.1]],
  rift: [["s", "arch", 0.05, -0.6], ["s", "eye", -0.6, -0.25], ["s", "stairs", 0.62, -0.45], ["s", "door", -0.12, 0.3], ["s", "glowshroom", 0.9, 0.05], ["s", "mirror", -0.36, 0.66]],
};
// The free plot in front of the houses: a project's build stands on it.
const PLOT = { x: 0.48, y: 0.52 };
const PLATES = {
  meadow: ["#6faf52", "#8cc56a", "#7a5a3c"], snow: ["#eef3f9", "#ffffff", "#7d90aa"], neon: ["#3a2f66", "#5a4a96", "#1d1536"], rust: ["#94602f", "#b07a42", "#4a2c1c"], sand: ["#ecd08e", "#f8e6b4", "#a87842"],
  harbor: ["#a9b4b2", "#c4cfcc", "#5c6a6a"], cave: ["#5a4c68", "#75657f", "#2b2236"], orbit: ["#a6aab6", "#c9cdd8", "#5a5e6c"], rift: ["#7a50b0", "#a97fe0", "#3a2168"],
};

const minis = new Map();
// One of the game's own pictures, a third or a quarter of its size, with a clean outline.
function mini(place, [source, kind, , , size], by) {
  const key = `${place}:${source}:${kind}:${size ?? 0}:${by}`;
  if (minis.has(key)) return minis.get(key);
  const d = source === "h" ? buildingDrawable({ id: `m-${kind}-${size[2]}`, kind, x: 0, y: 0, w: size[0], h: size[1], floors: Math.max(1, Math.round(size[1] / 30)), variant: size[2], seed: size[2] }, { biome: place }, 0) : propDrawable({ kind, x: 0, y: 0, variant: size ?? 0, seed: 0 }, { biome: place }, 0);
  const big = gridSurface(d.w, d.h);
  d.paint(big);
  const made = edged(fitPicture(big, Math.ceil(big.w / by), Math.ceil(big.h / by)));
  minis.set(key, made);
  return made;
}
// A picture with one dark px all round it, cut to what's on it.
function edged(p, color = OUTLINE) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && p.data[y * p.w + x] >>> 24 > 140;
  let low = 0;
  for (let y = 0; y < p.h; y += 1) for (let x = 0; x < p.w; x += 1) if (solid(x, y)) low = y;
  const g = gridSurface(p.w + 2, low + 3);
  const line = P(color);
  for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
    if (solid(x - 1, y - 1)) g.data[y * g.w + x] = (p.data[(y - 1) * p.w + x - 1] | 0xff000000) >>> 0;
    else if (solid(x, y - 1) || solid(x - 2, y - 1) || solid(x - 1, y) || solid(x - 1, y - 2)) g.data[y * g.w + x] = line;
  }
  return g;
}
const lay = (g, p, x, y) => {
  for (let q = Math.max(0, -y); q < p.h && y + q < g.h; q += 1) for (let r = Math.max(0, -x); r < p.w && x + r < g.w; r += 1) {
    const value = p.data[q * p.w + r];
    if (value >>> 24 === 255) g.data[(y + q) * g.w + x + r] = value;
    else if (value >>> 24) g.px(x + r, y + q, hexOf(value));
  }
};

const inEllipse = (dx, dy, rx, ry) => (dx / (rx + 0.5)) ** 2 + (dy / (ry + 0.5)) ** 2 <= 1;
function plate(g, cx, cy, rx, ry, [base, light, dark], deep, under2 = null) {
  // its side first, then its top
  for (let q = deep + 1; q >= 1; q -= 1) for (let dy = 0; dy <= ry + 1; dy += 1) {
    const half = Math.floor((rx + 0.5) * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
    const shape = under2 ? under2(q / (deep + 1)) : 1;
    const wide = Math.round(half * shape);
    if (wide > 0) g.rect(cx - wide, cy + dy + q, wide * 2 + 1, 1, q > deep ? OUTLINE : q > deep * 0.6 ? mix(dark, OUTLINE, 0.35) : dark);
    if (wide > 0) g.px(cx - wide, cy + dy + q, OUTLINE), g.px(cx + wide, cy + dy + q, OUTLINE);
  }
  for (let dy = -ry; dy <= ry; dy += 1) for (let dx = -rx; dx <= rx; dx += 1) {
    if (!inEllipse(dx, dy, rx, ry)) continue;
    const edge = !inEllipse(dx - 1, dy, rx, ry) || !inEllipse(dx + 1, dy, rx, ry) || !inEllipse(dx, dy - 1, rx, ry) || !inEllipse(dx, dy + 1, rx, ry);
    const rim = !edge && (!inEllipse(dx, dy + 2, rx, ry) || !inEllipse(dx + (dx > 0 ? 2 : -2), dy, rx, ry));
    const n = noise((cx + dx) >> 1, cy + dy, 6);
    g.px(cx + dx, cy + dy, edge ? OUTLINE : rim ? light : n > 0.88 ? light : n < 0.1 ? mix(base, dark, 0.3) : base);
  }
}

const towns = new Map();
/** A place with all that stands in it, on a sheet of its own: { g, x, y } (its ground's middle on the sheet). */
export function atlasTown(place, w, h) {
  const { rx, ry, by } = plateOf(w, h);
  const key = `${place}:${rx}`;
  if (towns.has(key)) return towns.get(key);
  const [cx, cy] = [rx + 14, 50];
  const g = gridSurface(cx * 2, cy + ry + 34);
  const { layer } = PLACES[place];
  if (layer === "sky") {
    // a piece of the Moon
    plate(g, cx, cy, rx, ry, PLATES[place], by === 3 ? 13 : 9, (q) => Math.sqrt(1 - q * q * 0.8));
    for (const [dx, dy, r] of [[-0.45, 1.1, 5], [0.2, 1.35, 4], [0.55, 0.95, 3]]) {
      const [x, y] = [Math.round(cx + dx * rx), Math.round(cy + dy * ry)];
      g.rect(x - r, y, r * 2, 2, "#454958"), g.rect(x - r + 1, y + 2, r * 2 - 2, 1, "#7d8190");
    }
  } else if (layer === "beyond") {
    // a rock that hangs in the air
    plate(g, cx, cy, rx, ry, PLATES[place], by === 3 ? 17 : 12, (q) => 1 - q ** 1.3 * 0.86);
  } else plate(g, cx, cy, rx, ry, PLATES[place], by === 3 ? 4 : 3);
  const plot = { x: Math.round(cx + PLOT.x * rx), y: Math.round(cy + PLOT.y * ry) };
  const [, , dark] = PLATES[place];
  for (let dy = -3; dy <= 3; dy += 1) for (let dx = -11; dx <= 11; dx += 1) if (inEllipse(dx, dy, by === 3 ? 11 : 8, by === 3 ? 3 : 2)) g.px(plot.x + dx, plot.y + dy, withAlpha(dark, 0.34));
  const list = TOWNS[place].map((one) => ({ one, y: Math.round(cy + one[3] * ry) })).sort((a, b) => a.y - b.y);
  for (const { one, y } of list) {
    const p = mini(place, one, by);
    lay(g, p, Math.round(cx + one[2] * rx - p.w / 2), y - p.h + 3);
  }
  const town = { g, x: cx, y: cy, plot: { x: plot.x - cx, y: plot.y - cy } };
  towns.set(key, town);
  return town;
}

/** A build as it stands on a town's plot: small, with its outline. wide, high: the most it may be. */
export const atlasBuild = (p, w, h) => {
  const [wide, high] = isWide(w, h) ? [34, 29] : [25, 21];
  return edged(fitPicture(p, wide, high));
};

// Nobody has been there: mist, and a question.
function mystery(g, x, y, t, big) {
  for (let i = 0; i < 15; i += 1) {
    const a = i * 2.4 + t * 0.16;
    const r = (big ? 24 : 17) * (0.35 + noise(i, 1, 51) * 0.75);
    const size = (big ? 8 : 6) + noise(i, 2, 51) * 6;
    const [cx, cy] = [x + Math.cos(a) * r * 1.35, y - 8 + Math.sin(a) * r * 0.5];
    for (let q = -size * 0.5; q <= size * 0.5; q += 1) {
      const half = size * Math.sqrt(Math.max(0, 1 - (q / (size * 0.5 + 0.4)) ** 2));
      g.rect(Math.round(cx - half), Math.round(cy + q), Math.round(half * 2), 1, withAlpha(["#5a3a8c", "#7a50b0", "#3a2168"][i % 3], 0.5));
    }
  }
  const mark = ["..xxxxx..", ".xxxxxxx.", "xxx...xxx", "xx.....xx", "......xxx", "....xxxx.", "...xxx...", "...xx....", ".........", "...xx....", "...xx...."];
  const p = picture(mark[0].length * 2 + 2, mark.length * 2 + 2);
  p.part((l) => mark.forEach((row, j) => [...row].forEach((c, i) => c === "x" && l.rect(1 + i * 2, 1 + j * 2, 2, 2, j < 4 ? "#fff1a8" : "#ffcf4d"))));
  lay(g, p, Math.round(x - p.w / 2), Math.round(y - 21 + Math.sin(t * 1.6) * 1.5));
}

/** The picture of a place nobody has seen. */
export function atlasUnknown(w, h) {
  const g = gridSurface(w, h);
  g.rect(0, 0, w, h, "#140d28");
  for (let i = 0; i < w / 3; i += 1) g.px(Math.floor(noise(i, 1, 71) * w), Math.floor(noise(i, 2, 71) * h), noise(i, 3, 71) > 0.8 ? "#ffffff" : "#6f5fa8");
  mystery(g, w >> 1, Math.round(h * 0.62), 1, true);
  return g;
}

// ================================================================ all of it

// What moves along the ways, a few px each: [route, when it starts, s for the whole way, how it looks].
const boat = (g, x, y, back, sail) => {
  g.rect(x - 4, y - 1, 9, 1, OUTLINE), g.rect(x - 3, y, 7, 1, "#8a4a2a"), g.rect(x - 2, y + 1, 5, 1, OUTLINE);
  g.rect(x, y - 8, 1, 7, OUTLINE);
  for (let q = 0; q < 5; q += 1) g.rect(back ? x - 1 - q : x + 1, y - 7 + q, q + 1, 1, sail);
  g.rect(back ? x + 5 : x - 8, y + 1, 3, 1, "#ffffff");
};
const TRAFFIC = [
  { route: "bay", lasts: 26, from: 0, paint: (g, p, back) => boat(g, p.x, p.y, back, "#ffffff") },
  { route: "warm-sea", lasts: 24, from: 0.4, paint: (g, p, back) => boat(g, p.x, p.y, back, "#ffb54d") },
  { route: "highway", lasts: 13, from: 0.2, paint: (g, p, back) => (g.rect(p.x - 3, p.y - 3, 7, 4, OUTLINE), g.rect(p.x - 2, p.y - 2, 5, 2, "#e2443f"), g.rect(p.x + (back ? -1 : 0), p.y - 2, 2, 1, "#bfe6f5")) },
  { route: "desert-road", lasts: 11, from: 0.7, paint: (g, p) => (g.rect(p.x - 2, p.y - 3, 5, 5, OUTLINE), g.rect(p.x - 1, p.y - 2, 3, 3, "#f0a03c"), g.px(p.x, p.y - 2, "#fff1d8")) },
];

/**
 * The whole map on `g` (its size: g.w × g.h).
 * land: atlasLand() with the ways on it · t: s, still: nothing moves
 * towns: the places that are painted already, back to front · known: the places that aren't a question mark
 * builds: Map place → { picture (atlasBuild), own } · here, selected: places · legs: [{ route, from, to }] to the selected one
 */
export function paintAtlas(g, { land, t = 0, still = false, towns: ready = Object.keys(PLACES), known = new Set(Object.keys(PLACES)), builds = new Map(), here = null, selected = null, legs = [], routes = ROUTES }) {
  const { w, h } = g;
  g.data.set(land.data);
  const big = isWide(w, h);
  const { rx, ry } = plateOf(w, h);
  const time = still ? 0 : t;
  if (!still) {
    // light on the water, a star here and there
    for (let i = 0; i < w / 11; i += 1) {
      const life = (time * 0.35 + noise(i, 1, 61)) % 1;
      const turn = Math.floor(time * 0.35 + noise(i, 1, 61));
      const [x, y] = [Math.floor(noise(i, turn, 62) * w), Math.floor(h * (0.6 + noise(i, turn, 63) * 0.4))];
      const under3 = land.data[y * w + x];
      if (life < 0.4 && ((under3 >>> 16) & 255) > (under3 & 255) + 30) g.rect(x, y, life < 0.1 || life > 0.3 ? 2 : 4, 1, "#ffffff");
    }
    for (let i = 0; i < 12; i += 1) if (Math.sin(time * 2.4 + i * 1.9) > 0.86) {
      const [x, y] = [Math.floor((i & 1 ? 0.76 + noise(i, 1, 64) * 0.23 : noise(i, 1, 64) * 0.17) * w), Math.floor(noise(i, 2, 64) * h * 0.2)];
      g.rect(x - 1, y, 3, 1, "#ffffff"), g.rect(x, y - 1, 1, 3, "#ffffff");
    }
    for (const { route, lasts, from, paint } of TRAFFIC) {
      const line = outside(route, w, h);
      const k = (time / lasts + from) % 2;
      const at = line[Math.min(line.length - 1, Math.floor((k < 1 ? k : 2 - k) * line.length))];
      paint(g, { x: Math.round(at.x), y: Math.round(at.y) }, k >= 1);
    }
    // the night train is long enough to be seen in the bend
    const line = outside("night-train", w, h);
    const k = (time / 12) % 2;
    const nose = (k < 1 ? k : 2 - k) * (line.length + 24) - 12;
    for (let q = 2; q >= -2; q -= 1) {
      const p = line[Math.round(nose + q * 6)];
      if (p) g.rect(Math.round(p.x) - 3, Math.round(p.y) - 4, 7, 5, OUTLINE), g.rect(Math.round(p.x) - 2, Math.round(p.y) - 3, 5, 3, "#f2f3f8"), g.rect(Math.round(p.x) - 2, Math.round(p.y) - 2, 5, 1, Math.floor(p.x) % 2 ? "#ffe07a" : "#ff5fa2");
    }
    const arc = outside("rocket", w, h);
    const up = (time / 9) % 1.6;
    if (up < 1) {
      const p = arc[Math.floor(up * (arc.length - 1))];
      const [x, y] = [Math.round(p.x), Math.round(p.y)];
      g.rect(x - 1, y - 4, 3, 7, OUTLINE), g.rect(x, y - 5, 1, 1, OUTLINE), g.rect(x, y - 4, 1, 5, "#ffffff"), g.px(x, y - 1, "#ff5fa2"), g.rect(x, y + 3, 1, 2 + (Math.floor(time * 10) & 1), "#ffb54d");
    }
  }

  // the way to the selected place: gold beads that run there
  if (legs.length) {
    const beads = [];
    for (const { route, from } of legs) {
      const id = typeof route === "string" ? route : route.id;
      if (!routes.some((one) => one.id === id)) continue;
      const line = outside(id, w, h);
      beads.push(...(Object.keys(routeOf(id).ends)[0] === from ? line : [...line].reverse()));
    }
    const step = 8;
    const move = Math.floor(time * 11) % step;
    const seen = beads.filter((_, i) => i % step === move);
    for (const p of seen) g.rect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 3, "#5a3208"), g.rect(Math.round(p.x) - 1, Math.round(p.y) - 2, 3, 5, "#5a3208");
    for (const p of seen) g.rect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3, "#ffcf4d"), g.px(Math.round(p.x) - 1, Math.round(p.y) - 1, "#fff6d0");
  }

  for (const place of [...ready].sort((a, b) => PLACES[a].y - PLACES[b].y)) {
    const { x, y } = spotOf(place, w, h);
    const floats = ["sky", "beyond"].includes(PLACES[place].layer);
    const lift = floats && !still ? Math.round(Math.sin(time * 1.1 + x) * 1.4) : 0;
    if (!known.has(place)) {
      if (place === selected) halo(g, x, y - 8, rx * 1.05, "#ffcf4d", 0.5);
      mystery(g, x, y, time, big);
      continue;
    }
    const town = atlasTown(place, w, h);
    if (place === selected) glowRing(g, x, y + lift, rx, ry, time, still);
    lay(g, town.g, x - town.x, y - town.y + lift);
    const build = builds.get(place);
    if (build?.picture) {
      const p = build.picture;
      const [bx, by] = [x + town.plot.x, y + town.plot.y + lift];
      if (build.own) halo(g, bx, by - p.h / 2, Math.max(p.w, p.h) * 0.75, "#ffcf4d", 0.3 + (still ? 0 : Math.sin(time * 2) * 0.06));
      g.rect(bx - (p.w >> 1) - 1, by - 1, p.w + 2, 4, OUTLINE), g.rect(bx - (p.w >> 1), by, p.w, 2, build.own ? "#ffcf4d" : "#c9c2d8");
      lay(g, p, bx - (p.w >> 1), by - p.h + 1);
    }
    smokeOf(g, place, x, y + lift, big, time, still);
    if (place === here) youAreHere(g, x - Math.round(rx * 0.62), y - (big ? 26 : 20) + lift, time, still);
  }
  return g;
}

function glowRing(g, x, y, rx, ry, t, still) {
  const beat = still ? 1 : 0.7 + 0.3 * Math.sin(t * 4);
  for (const [grow, color, alpha] of [[5, "#ffcf4d", 0.3 * beat], [3, "#ffcf4d", 0.75], [2, "#fff1a8", 1]]) for (let dy = -ry - grow; dy <= ry + grow + 4; dy += 1) {
    const at = dy > 0 ? Math.max(0, dy - 4) : dy; // round its side too
    const half = Math.round((rx + grow) * Math.sqrt(Math.max(0, 1 - (at / (ry + grow)) ** 2)));
    if (half) g.rect(x - half, y + dy, half * 2 + 1, 1, withAlpha(color, alpha));
  }
}

const CHIMNEYS = { rust: [[-0.2, -29, "#4a3a44"], [0.86, -26, "#6b5a5e"]], snow: [[-0.66, -17, "#c9d6e6"]], meadow: [[0.42, -21, "#f4f0ea"]], rift: [] };
function smokeOf(g, place, x, y, big, t, still) {
  const { rx } = big ? { rx: 45 } : { rx: 33 };
  for (const [dx, dy, color] of CHIMNEYS[place] ?? []) for (let i = 0; i < 4; i += 1) {
    const life = still ? i / 4 : (t * 0.3 + i / 4) % 1;
    const r = 1 + Math.round(life * 2);
    g.rect(Math.round(x + dx * rx + life * 9 + Math.sin(life * 7 + i) * 1.2) - r, Math.round(y + dy * (big ? 1 : 0.75) - life * 13) - r, r * 2, r * 2 - (life > 0.5 ? 1 : 0), withAlpha(color, 0.75 * (1 - life)));
  }
  if (place === "harbor" && !still && t % 5 < 1.6) { // the lamp of the lighthouse
    const side = t % 10 < 5 ? -1 : 1;
    for (let q = 0; q < 26; q += 1) g.rect(Math.round(x - 0.7 * rx + side * (4 + q)), Math.round(y - (big ? 40 : 30) - q * 0.16), 1, 2 + Math.round(q * 0.32), withAlpha("#fff6c0", 0.42 * (1 - q / 26)));
  }
}

function youAreHere(g, x, y, t, still) {
  const up = still ? 0 : Math.round(Math.abs(Math.sin(t * 3.2)) * 3);
  const p = picture(13, 15);
  p.part((l) => poly(l, [[4, 1], [9, 1], [9, 6], [12, 6], [6.5, 13], [1, 6], [4, 6]], "#ff5f57"));
  p.rect(4, 2, 2, 5, "#ff9a90");
  lay(g, p, x - 6, y - 14 - up);
}

// ================================================================ small pictures of the ways

// How one travels, 18 × 14: for the row under the map ("boat, then train").
const ICONS = {
  road: (l) => (l.rect(1, 6, 15, 5, "#e2443f"), l.rect(4, 3, 8, 3, "#e2443f"), l.rect(5, 4, 3, 2, "#cfeefa"), l.rect(9, 4, 3, 2, "#cfeefa"), l.rect(1, 9, 15, 2, "#a82c30"), ball(l, 4.5, 11.5, 2, 2, ["#1c1826", "#3a3448", "#8a8f9d"]), ball(l, 12.5, 11.5, 2, 2, ["#1c1826", "#3a3448", "#8a8f9d"])),
  climb: (l) => (poly(l, [[1, 13], [7, 2], [12, 13]], "#8d93a8"), poly(l, [[8, 13], [13, 5], [17, 13]], "#6d7288"), poly(l, [[7, 2], [4.6, 6.4], [6.4, 5.8], [7.4, 7], [9, 5.8]], "#ffffff")),
  sea: (l) => (poly(l, [[1, 9], [17, 9], [14, 13], [4, 13]], "#a8582f"), l.rect(8, 1, 1, 8, "#5f3f28"), poly(l, [[9.6, 1], [15.5, 8], [9.6, 8]], "#ffffff"), poly(l, [[7.4, 3], [7.4, 8], [3, 8]], "#ffe0b0")),
  rail: (l) => (l.rect(1, 2, 12, 9, "#f2f3f8"), poly(l, [[13, 2], [17, 8], [17, 11], [13, 11]], "#f2f3f8"), l.rect(2, 4, 3, 3, "#ffe07a"), l.rect(6, 4, 3, 3, "#ffe07a"), l.rect(10, 4, 3, 3, "#8fe3ff"), l.rect(1, 8, 16, 1, "#ff5fa2"), l.rect(2, 11, 3, 2, "#3a3448"), l.rect(11, 11, 3, 2, "#3a3448")),
  rocket: (l) => (poly(l, [[9, 0], [12, 4], [12, 11], [6, 11], [6, 4]], "#f4f5fa"), l.rect(8, 4, 2, 2, "#4aa3ff"), poly(l, [[6, 7], [6, 12], [2.6, 13]], "#ff5fa2"), poly(l, [[12, 7], [12, 12], [15.4, 13]], "#ff5fa2"), l.rect(7, 11, 4, 2, "#ffb54d")),
  cave: (l) => (poly(l, [[1, 13], [3, 4], [9, 1], [15, 4], [17, 13]], "#9ccbe4"), poly(l, [[5, 13], [6, 7], [9, 5], [12, 7], [13, 13]], "#17111f"), l.rect(8, 10, 2, 2, "#ffcf6b")),
  mine: (l) => (l.rect(3, 1, 12, 2, "#8a5a30"), l.rect(4, 3, 2, 10, "#8a5a30"), l.rect(12, 3, 2, 10, "#8a5a30"), l.rect(6, 5, 6, 8, "#2a2130"), l.rect(8, 3, 1, 2, "#c9ced8"), l.rect(8, 7, 2, 2, "#ffe07a")),
  portal: (l) => (ball(l, 9, 7, 6, 6.6, ["#7a3fc0", "#b06af0", "#e6b8ff"]), ball(l, 9, 7, 3.4, 4, ["#2a1450", "#3f1f78", "#6a3ab0"]), l.rect(8, 5, 2, 2, "#8affea"), l.rect(9, 8, 2, 1, "#ff9ad8")),
};
export const ICON = { w: 20, h: 16 };
export function wayIcon(kind) {
  const p = picture(ICON.w, ICON.h);
  p.part((l) => ICONS[kind]({ ...l, rect: (x, y, w, h, c) => l.rect(x + 1, y + 1, w, h, c), px: (x, y, c) => l.px(x + 1, y + 1, c) }));
  return p;
}
