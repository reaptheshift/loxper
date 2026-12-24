// Loxper city: what people have around their houses (YARD_PROPS in sight-kit.js), painted by code, in every environment.
// Pure painting, no DOM.
//
//   YARD_ART[kind] = { looks, frames, layer, draw(g, b, look, frame, joins) }     city-props.js makes the drawables
//   joinsOf(prop, world)     which borders a piece of hedge or fence meets
//
// The names say the role, the place says the thing: a shed is a hut with a heart in its door in the river town, half a boat
// at the port and a door in a boulder under the mountain.

import { mix, OUTLINE, withAlpha } from "./world-art.js";
import { halo } from "./city-lights.js";
import { DARKWOOD, IRON, SNOW, STEEL, WOODEN, ball, block, groundShadow, hash8, picture, ramp, ring, stroke, tube } from "./pixel-kit.js";
import { CAVE, HUES, area, boards, candle, cat, dome, fill, flame, flat, gate, glass, masonry, patches, plaster, rocky, round, shard, shingles, shroom, skull, smoke, snowRoof, tint, word } from "./sight-art.js";

const INK = "#1c1236";
const PALE = ["#8f7cc4", "#d8ccf4", "#ffffff"]; // the white of the other side
const HULLS = ["#8f95a6", "#c9cdd8", "#ffffff"];
const dots = (l, spots, color, w = 1, h = 1) => { for (const [x, y] of spots) l.rect(x, y, w, h, color); };

// ---------------------------------------------------------------- borders: hedges, fences and the posts at the gate

// A piece knows which sides it meets others on: 1 north, 2 east, 4 south, 8 west. One picture for each way of meeting, so
// a yard closes without a gap, corners included.
const [N, E, S, W] = [1, 2, 4, 8];
const BORDER = { hedge: "hedge", hedgev: "hedge", fence: "fence", fencev: "fence", gatepost: "post" };
const lying = (kind) => kind === "hedge" || kind === "fence";
const worlds = new WeakMap(); // world.props → where its borders are
export function joinsOf(prop, world) {
  if (!BORDER[prop?.kind] || !Array.isArray(world?.props)) return null;
  let known = worlds.get(world.props);
  if (!known || known.n !== world.props.length) {
    known = { n: world.props.length, at: new Map(), joins: new WeakMap() };
    for (const p of world.props) if (BORDER[p?.kind]) known.at.set(`${p.x},${p.y}`, p.kind);
    worlds.set(world.props, known);
  }
  let joins = known.joins.get(prop);
  if (joins === undefined) {
    const post = prop.kind === "gatepost";
    let mask = 0;
    let of = "";
    for (const [bit, dx, dy] of [[N, 0, -16], [E, 16, 0], [S, 0, 16], [W, -16, 0]]) {
      const kind = known.at.get(`${prop.x + dx},${prop.y + dy}`);
      if (!kind || (post && kind === "gatepost")) continue; // two posts side by side leave the way open
      mask |= bit;
      if (post) of = BORDER[kind];
    }
    joins = `${of}${mask}`;
    known.joins.set(prop, joins);
  }
  return joins;
}
/** What's drawn for it: pieces that would look the same share a picture. */
export function shapeOf(kind, joins) {
  const [, of, bits] = /^([a-z]*)(\d+)$/.exec(joins ?? "0") ?? [null, "", "0"];
  const mask = Number(bits) & 15;
  if (kind === "gatepost") return `${mask ? of : ""}${mask}`;
  const [along, across] = lying(kind) ? [E | W, N | S] : [N | S, E | W];
  if (BORDER[kind] === "fence" && !(mask & across)) return String(along); // a fence's end is its last post
  if (BORDER[kind] === "fence" && !(mask & along)) return String((mask & across) === across ? across : mask);
  return String(mask || along);
}

// Hedges: how each place's looks from above and from the front.
const leaves = (tones, seed, dim = 0) => {
  const deep = mix(tones[0], INK, 0.3);
  return (x, y, front) => {
    const n = hash8(x >> 1, (y + (x & 1)) >> 1, seed);
    return front ? (n > 196 - dim ? tones[1] : n < 84 ? deep : tones[0]) : n > 168 ? tones[2] : n < 44 ? tones[0] : tones[1];
  };
};
const sprinkled = (under, colors, seed, often = 232) => (x, y, front) => {
  const n = hash8(x, y, seed);
  return n > often && !(front && y > 11) ? colors[n % colors.length] : under(x, y, front);
};
const cell8 = (x, y) => [((x % 8) + 8) % 8 - 3.5, ((y % 8) + 8) % 8 - 3.5];
const HEDGES = {
  meadow: [leaves(ramp("#4a8f38"), 3), sprinkled(leaves(ramp("#3f8044"), 5), ["#ff8fb0", "#ffffff", "#e2506f"], 9, 226), leaves(ramp("#7a9a3a"), 7)],
  // prickly pears, pad on pad
  sand: [0, 1].map((k) => (x, y, front) => {
    const c = ramp(k ? "#7f9a4a" : "#5f9458");
    const row = Math.floor((y + 1) / 5);
    const [dx, dy] = [(((x + row * 4) % 8) + 8) % 8 - 3.5, (y + 1) - row * 5 - 2];
    const d = (dx / 4) ** 2 + (dy / 3) ** 2;
    if (!front && dy < -1 && Math.abs(dx) < 1 && hash8(x >> 3, row, 4 + k) > 120) return k ? "#ffcf4d" : "#e2443f";
    if (d > 1) return mix(c[0], INK, 0.25);
    return front ? (d > 0.6 ? c[0] : c[1]) : dx < -1 && dy < 1 ? c[2] : hash8(x, y, 8) > 222 ? "#f4eac0" : c[1];
  }),
  snow: [0, 1].map((k) => (x, y, front) => {
    const n = hash8(x >> 1, y >> 1, 11 + k);
    if (!front) return n > 46 ? (y < 3 || n > 150 ? SNOW[2] : SNOW[1]) : "#4a7a58";
    if (y < 9 + (hash8(x >> 1, 1, 5 + k) % 3)) return SNOW[1];
    return k && n > 215 ? "#c0392f" : n > 170 ? "#4a7a58" : n < 70 ? "#24463a" : "#355f4a";
  }),
  neon: [["#6ff0dc", "#2a7f78"], ["#ff5fa2", "#6a3f8f"]].map(([light, leaf], k) => (x, y, front) => {
    if (front && y > 10) return y === 12 ? light : y === 11 ? "#544b86" : "#3b3460";
    const n = hash8(x, y, 21 + k);
    return n > 236 ? light : leaves(ramp(leaf), 6 + k)(x, y, front);
  }),
  // old tyres in stacks, somebody planted a few
  rust: [0, 1].map((k) => (x, y, front) => {
    if (front) return y % 3 === 1 ? "#1b181f" : ((x % 8) + 8) % 8 === 7 ? "#120f16" : ((x % 8) + 8) % 8 < 2 ? "#565260" : "#34303a";
    const [dx, dy] = cell8(x, y);
    const d = Math.hypot(dx, dy);
    if (d > 4.4) return "#1b181f";
    if (d < 2) return k || hash8(x >> 3, y >> 3, 3) > 128 ? (dx < 0 ? "#8a9a3a" : "#5f6f2a") : "#2a1a12";
    return dx + dy < -2 ? "#6d6878" : dx + dy > 3 ? "#34303a" : "#4a4552";
  }),
  harbor: [sprinkled(leaves(ramp("#7f9a78"), 5), ["#ff9a2a", "#ffb84a"], 13, 216), sprinkled(leaves(ramp("#5f9a62"), 8), ["#8fa8f0", "#b8c8ff", "#6f86dc"], 17, 200), leaves(ramp("#6f8f5a"), 9)],
  orbit: [["#3d7bd9", "#4fae7a"], ["#f08a3c", "#7fb85a"]].map(([stripe, leaf], k) => (x, y, front) => {
    if (front) return y === 10 ? stripe : y > 12 ? HULLS[0] : HULLS[y < 10 ? 2 : 1];
    return (x + y) % 16 === 5 && x % 16 > 3 ? "#e8fbff" : mix(leaves(ramp(leaf), 4 + k)(x, y, false), "#bfeaff", 0.18);
  }),
  // stones laid without mortar, moss that glows between them
  cave: [["#5fe0d0", "#2f7a68"], ["#c8a8f0", "#5a4a80"]].map(([light, moss], k) => (x, y, front) => {
    const c = front ? [CAVE[0], CAVE[2], CAVE[3]] : [CAVE[1], "#75678a", "#9a8bb0"];
    const n = hash8(x, y, 31 + k);
    const m = hash8(x >> 2, y >> 1, 33 + k);
    if (m > 214) return n > 200 ? light : moss;
    return masonry(c, 5 + k, 6, 3)(x + 40, y);
  }),
  rift: [["#ff7ac0", "#ffd0ea"], ["#3fd6c8", "#d8fff6"]].map(([coral, tip], k) => (x, y, front) => {
    const c = ramp(coral);
    const row = Math.floor(y / 4);
    const [dx, dy] = [(((x + row * 2) % 4) + 4) % 4 - 1.5, y - row * 4 - 1.5];
    if (dx * dx + dy * dy > 4.2) return mix(c[0], INK, front ? 0.4 : 0.1);
    return front ? (dy < 0 && dx < 0 ? c[1] : c[0]) : dx < 0 && dy < 0 ? tip : hash8(x >> 2, row, 5 + k) > 200 ? "#ffcf4d" : c[1];
  }),
};

function hedge(g, b, look, mask) {
  const paint = HEDGES[b.name][look % HEDGES[b.name].length];
  const straight = !(mask & (N | S));
  // it runs to the tile's edge where it goes on, and rounds off a little before it where it ends
  const x0 = mask & W ? 0 : straight ? 1 : 4;
  const x1 = mask & E ? 16 : straight ? 15 : 12;
  const top = mask & N ? 0 : 1;
  const inTop = (x, y) => (y >= top && y < 8 && x >= 4 && x < 12) || (y >= 1 && y < 8 && x >= x0 && x < x1) || (mask & S && y >= 8 && x >= 4 && x < 12);
  const inFront = (x, y) => y >= 8 && y < 14 && x >= (mask & (E | W) ? x0 : 4) && x < (mask & (E | W) ? x1 : 12) && !(mask & S && x >= 4 && x < 12);
  if (mask & (E | W) || !(mask & S)) for (let x = mask & (E | W) ? x0 : 4; x < (mask & (E | W) ? x1 : 12); x += 1) if (inFront(x, 13)) { g.px(x, 14, withAlpha(OUTLINE, 0.3)); g.px(x, 15, withAlpha(OUTLINE, 0.18)); }
  return g.part((l) => {
    for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) {
      const round = (x === x0 && !(mask & W)) || (x === x1 - 1 && !(mask & E));
      if (inTop(x, y)) { if (!(round && y === 1)) l.px(x, y, paint(x, y, false)); }
      else if (inFront(x, y)) l.px(x, y, paint(x, y, true));
    }
  });
}

// Fences: one length lying, one standing, and the post they meet at.
const FENCES = {
  meadow: [ramp("#c9a878"), ramp("#efe6d4", 0.3, 0.6), ramp("#9a7648")],
  sand: [ramp("#d9b982"), ramp("#efdcb8"), ramp("#a87f48")],
  snow: [ramp("#7d5636"), ramp("#9a6a42")],
  neon: [ramp("#4a4478"), ramp("#4a4478")],
  rust: [ramp("#8a7466"), ramp("#8a9098"), ramp("#a8653a")],
  harbor: [ramp("#dfe6e6", 0.3, 0.5), ramp("#4f80c6")],
  orbit: [["#9a9fb0", "#cfd3de", "#ffffff"], ["#9a9fb0", "#cfd3de", "#ffffff"]],
  cave: [ramp("#7a5a42"), ramp("#d8cbb0"), ramp("#5f6672")],
  rift: [PALE, PALE],
};
const lit = (b, look) => ({ neon: ["#6ff0dc", "#ff5fa2"], orbit: ["#3d7bd9", "#f08a3c"], rift: ["#6ff0dc", "#ff8ad0"], cave: ["#ffb54d", "#5fe0d0", "#a98be8"] }[b.name]?.[look]);

function lengthwise(g, b, look) {
  const c = FENCES[b.name][look];
  const posts = (xs, y = 3, h = 11, w = 3) => (l) => { for (const x of xs) { l.rect(x, y, w, h, c[1]); l.rect(x, y, 1, h, c[2]); l.rect(x + w - 1, y, 1, h, c[0]); } };
  for (let x = 0; x < 16; x += 1) g.px(x, 14, withAlpha(OUTLINE, 0.2));
  switch (b.name) {
    case "sand":
      if (look === 2) return g.part((l) => { for (let x = 0; x < 16; x += 2) { l.rect(x, 2 + (hash8(x, 1, 4) & 1), 2, 11, c[x & 2 ? 1 : 2]); l.rect(x + 1, 5, 1, 8, c[0]); } l.rect(0, 6, 16, 1, "#e0c89a"); l.rect(0, 11, 16, 1, "#e0c89a"); });
      return g.part((l) => { l.rect(0, 5, 16, 3, c[2]); fill(l, 0, 8, 16, 6, plaster(c, 3 + look)); l.rect(0, 13, 16, 1, c[0]); if (look) { l.rect(0, 9, 16, 1, "#3d8fa0"); for (let x = 1; x < 16; x += 4) l.rect(x, 10, 2, 1, "#3d8fa0"); } else { l.rect(3, 10, 4, 1, c[0]); l.rect(11, 11, 3, 1, c[0]); } });
    case "rust":
      if (look === 2) return g.part((l) => { posts([1, 9], 2, 12, 2)(l); for (let y = 4; y < 13; y += 1) for (let x = 0; x < 16; x += 1) if ((x + y) % 4 === 0 || (x - y + 16) % 4 === 0) l.px(x, y, "#9aa1ad"); l.rect(0, 3, 16, 1, c[2]); });
      return g.part((l) => { for (let x = 0; x < 16; x += 1) l.rect(x, 2 + ((look + (x >> 3)) % 2), 1, 11, [c[2], c[1], c[0], c[1]][x % 4]); l.rect(0, 5, 16, 1, "#3a3f47"); if (look) l.rect(9, 7, 5, 4, "#c96a30"); else l.rect(2, 8, 4, 3, "#ffcf4d"); });
    case "neon":
      g.part((l) => { l.rect(0, 7, 16, 2, c[1]); l.rect(0, 12, 16, 1, c[0]); posts([1, 9], 4, 10)(l); });
      for (let y = 9; y < 12; y += 1) g.rect(0, y, 16, 1, withAlpha(lit(b, look), 0.18));
      g.rect(0, 7, 16, 1, lit(b, look));
      return g;
    case "orbit":
      g.part((l) => { l.rect(0, 5, 16, 2, c[2]); l.rect(0, 10, 16, 1, c[1]); posts([6], 4, 10)(l); });
      g.rect(6, 5, 3, 2, lit(b, look));
      return g;
    case "rift": // posts that don't quite touch the light they hold
      g.part((l) => { posts([2, 10], 4, 10)(l); l.rect(2, 4, 3, 1, "#ffffff"); l.rect(10, 4, 3, 1, "#ffffff"); });
      for (const [y, a] of [[6, 0.95], [7, 0.5], [10, 0.95], [11, 0.5]]) for (let x = 0; x < 16; x += 1) if (!(x > 0 && x < 6) && !(x > 8 && x < 14)) g.px(x, y + (((x + 1) >> 2) & 1 ? 0 : 0), withAlpha(lit(b, look), a));
      return g;
    case "cave":
      if (look === 0) return g.part((l) => { posts([1, 10], 3, 11, 4)(l); for (let x = 0; x < 16; x += 1) { l.px(x, 6 + [0, 0, 0, 0, 0, 1, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0][x], "#e0c89a"); l.px(x, 7 + [0, 0, 0, 0, 0, 1, 1, 2, 1, 1, 0, 0, 0, 0, 0, 0][x], "#a88a58"); } l.rect(0, 11, 16, 1, c[0]); l.rect(0, 10, 16, 1, c[1]); });
      if (look === 1) return g.part((l) => { posts([2, 9], 3, 11)(l); for (const x of [2, 9]) { l.rect(x - 1, 2, 2, 2, c[2]); l.rect(x + 2, 2, 2, 2, c[1]); } l.rect(0, 7, 16, 2, c[1]); l.rect(0, 7, 16, 1, c[2]); l.rect(0, 11, 16, 1, c[0]); });
      return g.part((l) => { l.rect(0, 6, 16, 1, c[2]); l.rect(0, 12, 16, 1, c[1]); for (let x = 0; x < 16; x += 4) { l.rect(x + 1, 4, 1, 10, c[1]); l.px(x + 1, 3, "#5fe0d0"); } });
    case "meadow":
      if (look === 2) return g.part((l) => { for (let x = 1; x < 16; x += 5) { l.rect(x, 3, 2, 11, c[0]); } for (let y = 5; y < 13; y += 1) for (let x = 0; x < 16; x += 1) l.px(x, y, ((x + ((y >> 1) & 1) * 5) % 10) < 5 ? c[2 - (y & 1)] : c[1 - (y & 1)]); });
      return g.part((l) => { l.rect(0, 6, 16, 2, c[0]); l.rect(0, 10, 16, 2, c[0]); for (const [x, w] of [[1, 3], [5, 3], [9, 3], [13, 3]]) { l.rect(x, 4, w - 1, 10, c[1]); l.rect(x, 4, 1, 10, c[2]); l.px(x + (look ? 0 : 1), 3, c[2]); } });
    default: // rails between posts
      g.part((l) => { l.rect(0, 6, 16, 2, c[1]); l.rect(0, 10, 16, 2, c[1]); l.rect(0, 6, 16, 1, c[2]); l.rect(0, 11, 16, 1, c[0]); posts([6], 3, 11, 4)(l); });
      if (b.name === "snow") { g.rect(0, 5, 5, 1, SNOW[2]); g.rect(6, 2, 4, 2, SNOW[2]); g.rect(11, 5, 4 - look, 1, SNOW[2]); }
      if (b.name === "harbor" && look === 0) g.part((l) => { for (let x = 0; x < 16; x += 1) l.rect(x, 8 + (x < 6 ? [0, 0, 1, 1, 0, 0][x] : x > 9 ? [0, 0, 1, 1, 0, 0][x - 10] : 0), 1, 1, "#d8b67a"); });
      return g;
  }
}
function upright(g, b, look) {
  const c = FENCES[b.name][look];
  const wall = (b.name === "sand" && look < 2) || (b.name === "rust" && look < 2);
  g.part((l) => {
    if (wall) {
      l.rect(5, 0, 6, 16, c[1]); l.rect(5, 0, 2, 16, c[2]); l.rect(10, 0, 1, 16, c[0]);
      if (b.name === "rust") for (let y = 1; y < 16; y += 4) l.rect(5, y, 6, 1, c[0]);
      else if (look) for (let y = 2; y < 16; y += 4) l.rect(7, y, 2, 1, "#3d8fa0");
      else { l.rect(7, 3, 3, 1, c[0]); l.rect(6, 11, 2, 1, c[0]); }
      return;
    }
    // seen along its length: the rail, and the heads of the posts one behind the other
    const step = b.name === "meadow" ? (look === 2 ? 5 : 4) : 8;
    l.rect(7, 0, 2, 16, c[1]); l.rect(7, 0, 1, 16, c[2]);
    for (let y = step === 8 ? 1 : 0; y < 16; y += step) { const h = Math.min(step - 1, 7); l.rect(6, y, 4, h, c[1]); l.rect(6, y, 1, h, c[2]); l.rect(9, y, 1, h, c[0]); l.rect(6, y, 4, step === 8 ? 2 : 1, c[2]); if (step === 8) l.rect(6, y + h - 1, 4, 1, c[0]); }
  });
  const light = lit(b, look);
  if (light && b.name !== "cave") for (let y = 0; y < 16; y += 1) if ((y + 7) % 8 > 1) g.rect(7, y, 1, 1, light);
  if (b.name === "cave" && look === 2) { g.rect(7, 2, 2, 1, light); g.rect(7, 10, 2, 1, light); }
  if (b.name === "snow") { g.rect(6, 1, 4, 3 + look, SNOW[2]); g.rect(6, 9, 4, 3, SNOW[2]); }
  return g;
}
const under = (g, src, x0, y0, x1, y1) => { for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) { const value = src.data[y * 16 + x]; if (value >>> 24) g.data[y * 16 + x] = value; } };
function fence(g, b, look, mask) {
  if (mask === (E | W)) return lengthwise(g, b, look);
  if (mask === (N | S)) return upright(g, b, look);
  const [flatwise, standing] = [lengthwise(picture(16, 16), b, look), upright(picture(16, 16), b, look)];
  if (mask & N) under(g, standing, 0, 0, 16, 8);
  if (mask & W) under(g, flatwise, 0, 0, 7, 16);
  if (mask & E) under(g, flatwise, 9, 0, 16, 16);
  if (mask & S) under(g, standing, 0, 9, 16, 16);
  const c = FENCES[b.name][look];
  g.part((l) => { l.rect(6, 2, 4, mask & S ? 11 : 12, c[1]); l.rect(6, 2, 1, mask & S ? 11 : 12, c[2]); l.rect(9, 2, 1, mask & S ? 11 : 12, c[0]); l.rect(6, 2, 4, 2, c[2]); });
  if (lit(b, look)) g.rect(7, 5, 2, 1, lit(b, look));
  if (b.name === "snow") g.rect(6, 1, 4, 2, SNOW[2]);
  return g;
}
// The post at the way in. It wears what the border beside it is made of, and says who lives here.
function gatepost(g, b, look, joins) {
  const [, of, bits] = /^([a-z]*)(\d+)$/.exec(joins);
  const mask = Number(bits);
  if (mask) {
    const styles = of === "hedge" ? HEDGES[b.name].length : FENCES[b.name].length;
    const src = (m) => (of === "hedge" ? hedge : fence)(picture(16, 16), b, look % styles, m);
    if (mask & N) under(g, src(N | S), 0, 0, 16, 8);
    if (mask & (E | W)) { const s = src(E | W); if (mask & W) under(g, s, 0, 0, 6, 16); if (mask & E) under(g, s, 10, 0, 16, 16); }
    if (mask & S) under(g, src(N | S), 0, 10, 16, 16);
  }
  if (!(mask & S)) groundShadow(g, 8.5, 13, 4, 1.4);
  const c = { meadow: ramp("#b0a898"), sand: ramp("#d8bc88"), snow: ramp("#7d5636"), neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#eef2f2", 0.3, 0.6), orbit: HULLS, cave: [CAVE[1], "#75678a", "#9a8bb0"], rift: PALE }[b.name];
  g.part((l) => { l.rect(6, 4, 4, 10, c[1]); l.rect(6, 4, 1, 10, c[2]); l.rect(9, 4, 1, 10, c[0]); l.rect(5, 12, 6, 2, c[1]); l.rect(5, 13, 6, 1, c[0]); });
  const alt = look & 1;
  if (look > 1) g.rect(7, 9, 2, 2, b.name === "sand" || b.name === "harbor" ? "#2f5fb3" : b.glow); // the number of the house
  switch (b.name) {
    case "meadow": g.part((l) => ball(l, 8, 2.8, 2.6, 2.4, alt ? ramp("#c8663a") : c)); if (alt) { g.rect(7, 0, 2, 1, "#5fa03c"); } return g;
    case "sand": return g.part((l) => { dome(l, 8, 4, 3, 3.6, alt ? ramp("#3d8fa0") : c); });
    case "snow": g.part((l) => { l.rect(5, 2, 6, 3, c[0]); }); g.rect(5, 1, 6, 2, SNOW[2]); return alt ? (g.rect(7, 7, 2, 2, "#ffd873"), halo(g, 8, 8, 5, "#ffd873", 0.2)) : g;
    case "neon": g.rect(7, 5, 2, 7, alt ? "#ff5fa2" : "#6ff0dc"); if (look > 1) g.rect(7, 8, 2, 2, "#ffe07a"); g.part((l) => l.rect(5, 2, 6, 2, c[2])); return halo(g, 8, 7, 6, alt ? "#ff5fa2" : "#6ff0dc", 0.18);
    case "rust": g.part((l) => { ring(l, 8, 3, 3, 3, alt ? "#c96a30" : "#aab1ba", 1.6); l.px(8, 0, "#aab1ba"); }); return g;
    case "harbor": g.part((l) => { ball(l, 8, 2.8, 2.6, 2.6, alt ? ramp("#e2604d") : ramp("#ffcf4d")); }); g.rect(6, 6, 4, 2, alt ? "#2f5fb3" : "#c8402e"); return g;
    case "orbit": g.part((l) => l.rect(6, 2, 4, 2, alt ? "#f08a3c" : "#8fe3ff")); return halo(g, 8, 3, 5, alt ? "#f08a3c" : "#8fe3ff", 0.24);
    case "cave": if (alt) g.part((l) => skull(l, 5, 0)); else { g.part((l) => { l.rect(6, 1, 4, 3, "#ffb54d"); l.rect(7, 1, 1, 2, "#fff1a8"); }); halo(g, 8, 3, 6, "#ffb54d", 0.26); } return g;
    default: g.part((l) => ball(l, 8, 2.2, 2.2, 2.2, alt ? HUES.rose : HUES.sun)); return halo(g, 8, 2, 5, alt ? "#ff9ad0" : "#ffe07a", 0.24);
  }
}

// ---------------------------------------------------------------- the yard

const ROOFS = { meadow: ["#b5482f", "#5f7d8c"], snow: ["#6a5548", "#5a4a4a"] };
const hen = (g, x, y, color, flip = false) => flat(g, (l) => { ball(l, x + 2.5, y + 3, 2.6, 2, ramp(color)); const h = flip ? x + 4 : x - 1; l.rect(h, y, 2, 3, color); l.px(h, y - 1, "#e2443f"); l.px(flip ? h + 2 : h - 1, y + 1, "#ffb54d"); });

const SHED = {
  meadow(g, b, look) {
    if (look === 1) { // for the hens
      const wood = ramp("#a8703a");
      g.part((l) => { for (const x of [3, 27]) l.rect(x, 22, 2, 8, DARKWOOD[1]); l.rect(3, 28, 26, 2, DARKWOOD[0]); });
      g.part((l) => { fill(l, 3, 12, 26, 12, boards(wood, 4, 3)); });
      g.part((l) => { l.rect(13, 14, 6, 8, "#2b1a14"); });
      for (const x of [5, 22]) { g.part((l) => l.rect(x, 15, 5, 5, "#e0b23f")); g.rect(x + 1, 17, 2, 2, "#fff6dc"); }
      g.part((l) => area(l, [[0, 14], [6, 4], [26, 4], [32, 14]], shingles(ramp("#5f8a4a"), 5, 5, 3)));
      g.part((l) => { for (let k = 0; k < 9; k += 1) l.rect(13, 21 + k, 6, 1, k % 3 ? "#c99355" : "#7a4a26"); });
      hen(g, 21, 25, "#f6ead0"); hen(g, 6, 24, "#c97a3a", true);
      return g;
    }
    const [wall, roof] = [ramp(look ? "#7a8f5a" : "#a8703a"), ramp(ROOFS.meadow[look ? 1 : 0])];
    g.part((l) => { fill(l, 3, 12, 26, 18, boards(wall, 4, 2 + look)); });
    tint(g, 25, 12, 4, 18, INK, 0.16);
    gate(g, 6, 14, 9, 16, ramp("#6b4a30"), { arch: false });
    dots(g, [[9, 18], [11, 18]], "#ffe07a"); g.rect(9, 19, 3, 1, "#ffe07a"); g.px(10, 20, "#ffe07a"); // a heart
    glass(g, 19, 16, 6, 5, "#ffe07a", wall[0]);
    g.part((l) => { l.rect(18, 22, 8, 2, "#8a5a30"); }); dots(g, [[19, 21], [21, 21], [23, 21], [25, 21]], "#ff7a9a"); dots(g, [[20, 21], [22, 21], [24, 21]], "#5fa03c");
    g.part((l) => area(l, [[0, 15], [6, 3], [26, 3], [32, 15]], shingles(roof, 7, 5, 3)));
    g.part((l) => { stroke(l, 28, 17, 29, 29, "#c99355"); l.rect(26, 15, 5, 2, "#8b919b"); });
    return g;
  },
  sand(g, b, look, frame) {
    if (look) { // a store of mud brick, jars on its roof
      const c = ramp("#dcbb84");
      g.part((l) => { for (const x of [5, 11, 24]) { ball(l, x + 1, 7, 3, 3.4, ramp(x === 11 ? "#3d8fa0" : "#c07a4a")); l.rect(x, 3, 2, 2, "#e0a878"); } });
      g.part((l) => { l.rect(3, 9, 26, 3, c[2]); fill(l, 3, 12, 26, 18, plaster(c, 6)); l.rect(3, 29, 26, 1, c[0]); });
      tint(g, 25, 12, 4, 18, INK, 0.13);
      g.part((l) => { for (let x = 6; x < 28; x += 5) l.rect(x, 13, 2, 2, "#7a4a26"); });
      gate(g, 6, 16, 8, 14, ramp("#2d6f7e"));
      g.part((l) => { for (let y = 0; y < 5; y += 1) for (let x = 0; x < 11; x += 1) l.px(17 + x + (y >> 2), 17 + y, (x >> 1) & 1 ? "#f6e6c8" : "#c8663a"); });
      g.part((l) => { l.rect(18, 23, 9, 7, "#a87a48"); l.rect(18, 23, 9, 1, "#d8b080"); }); dots(g, [[19, 22], [22, 22], [25, 22]], "#e8863a", 2, 1);
      return g;
    }
    // the oven, and tomorrow's bread
    const c = ramp("#d8a86e");
    g.part((l) => { l.rect(2, 26, 28, 4, c[0]); l.rect(2, 26, 28, 1, c[2]); });
    g.part((l) => { dome(l, 14, 27, 12, 17, c, plaster(c, 4)); }); g.part((l) => { l.rect(11, 6, 5, 6, c[1]); l.rect(11, 6, 5, 1, c[2]); l.rect(12, 7, 3, 1, "#2b1a14"); });
    g.part((l) => { ball(l, 13, 23, 5, 5, ["#2b1a14", "#2b1a14", "#4a2a1a"]); l.rect(8, 23, 10, 4, "#2b1a14"); });
    flame(g, 13, 26, frame, 0.9);
    g.part((l) => { l.rect(24, 21, 6, 9, "#a87a48"); l.rect(23, 20, 8, 2, "#d8b080"); }); g.part((l) => { ball(l, 26, 18.5, 2.4, 1.8, ramp("#d89a4a")); ball(l, 28.6, 18, 2, 1.6, ramp("#c98a3a")); });
    return smoke(g, 14, 6, frame, 4, { n: 3, color: "#e8dcc8", dx: 1.6, dy: 2.4 });
  },
  snow(g, b, look, frame) {
    const logs = ramp(look ? "#7a5236" : "#8f6238");
    if (look) { // firewood, dry under its roof
      g.part((l) => { l.rect(3, 14, 26, 16, "#2b1c18"); });
      for (let r = 0; r < 4; r += 1) for (let i = 0; i < 6; i += 1) g.part((l) => { const [x, y] = [6.5 + i * 3.9 + (r & 1) * 1.2, 27.4 - r * 3.4]; if (x < 28) ball(l, x, y, 2, 2, ["#8a5a34", "#d9ac78", "#f0cf9c"]); });
      g.part((l) => { for (const x of [2, 28]) { l.rect(x, 12, 3, 18, logs[1]); l.rect(x, 12, 1, 18, logs[2]); } });
      g.part((l) => { area(l, [[0, 15], [3, 5], [29, 5], [32, 15]], snowRoof(ramp(ROOFS.snow[1]), 5, 5, 15, 0.8)); });
      g.part((l) => { stroke(l, 25, 20, 30, 29, "#c99355"); l.rect(23, 18, 4, 3, "#aab1ba"); });
      return g;
    }
    g.part((l) => { fill(l, 3, 13, 26, 17, boards(logs, 4, 4, true)); for (let y = 14; y < 30; y += 4) for (const x of [2, 28]) ball(l, x + 1, y + 1.5, 1.8, 1.8, ["#c99a6a", "#c99a6a", "#e0b684"]); });
    gate(g, 7, 16, 8, 14, ramp("#a8703a"), { arch: false }); glass(g, 19, 17, 6, 5, "#ffb54d", logs[0]);
    g.part((l) => { l.rect(23, 0, 3, 9, "#4a4f5a"); l.rect(22, 0, 5, 1, "#6b7079"); });
    g.part((l) => { area(l, [[0, 16], [6, 4], [26, 4], [32, 16]], snowRoof(ramp(ROOFS.snow[0]), 3, 4, 16, 0.8)); });
    g.part((l) => { l.rect(23, 1, 3, 6, "#6b7079"); l.rect(23, 1, 1, 6, "#9aa1ad"); });
    g.part((l) => { l.rect(18, 24, 8, 2, "#c99a6a"); }); flat(g, (l) => { ball(l, 29, 30, 3, 1.4, SNOW); }, { outline: false });
    return smoke(g, 25, 2, frame, 4, { n: 2, dx: -2, dy: 1, r: 1.4 });
  },
  neon(g, b, look, frame) {
    const c = ramp("#544b86");
    g.part((l) => { block(l, 2, 6, 28, 24, 4, c); });
    if (look) { // parcels wait behind small lit doors
      for (let r = 0; r < 3; r += 1) for (let i = 0; i < 4; i += 1) { const n = hash8(i, r, 5); g.part((l) => l.rect(4 + i * 6, 12 + r * 6, 5, 5, n > 170 ? "#2c2749" : "#3b3460")); g.rect(5 + i * 6, 13 + r * 6, 3, 1, (n + frame) % 4 === 0 ? "#ffe07a" : n > 120 ? "#6ff0dc" : "#ff5fa2"); }
      g.part((l) => { l.rect(4, 2, 24, 6, "#1f1a3a"); }); word(g, "24H", 16, 3, frame & 1 ? "#ff5fa2" : "#ff9ac8"); return halo(g, 16, 5, 12, "#ff5fa2", 0.14);
    }
    // the power for the house, and what it's plugged into
    g.part((l) => { l.rect(5, 12, 10, 16, c[0]); l.rect(17, 12, 10, 10, "#1f1a3a"); });
    for (let y = 14; y < 27; y += 2) g.rect(6, y, 8, 1, c[1]);
    for (let i = 0; i < 4; i += 1) g.rect(18 + i * 2, 20 - ((hash8(i, frame, 3) % 6) + 1), 1, (hash8(i, frame, 3) % 6) + 1, i & 1 ? "#6ff0dc" : "#ffe07a");
    g.part((l) => { for (const [x, y] of [[9, 1], [21, 2]]) { l.rect(x, y, 2, 6, "#8b919b"); l.rect(x - 1, y, 4, 1, "#dfe4ea"); } }); stroke(g, 12, 3, 20, 4, "#ff5fa2");
    dots(g, [[18, 24], [21, 24], [24, 24]], "#6ff0dc", 2, 2); g.rect(18 + (frame % 3) * 3, 24, 2, 2, "#ffffff"); stroke(g, 28, 16, 30, 29, "#6ff0dc");
    return halo(g, 22, 17, 10, "#6ff0dc", 0.12);
  },
  rust(g, b, look) {
    if (look) { // a boiler nobody needed any more
      const c = ramp("#8f4a2c");
      g.part((l) => { for (let y = 6; y < 28; y += 1) { const k = (y - 17) / 11; const w = 14 * Math.sqrt(Math.max(0, 1 - k ** 4)); l.rect(Math.round(16 - w), y, Math.round(w * 2), 1, k < -0.5 ? c[2] : k > 0.45 ? c[0] : c[1]); } for (const x of [8, 22]) l.rect(x, 6, 1, 22, c[0]); });
      patches(g, 3, 8, 26, 18, ["#c96a30", "#a8501e", "#e08a4a"], 4, 0.4, 5);
      g.part((l) => { l.rect(2, 26, 6, 4, "#3a3f47"); l.rect(24, 26, 6, 4, "#3a3f47"); l.rect(8, 28, 16, 2, "#4a4f5a"); });
      gate(g, 11, 13, 10, 15, ramp("#5f6a74")); g.part((l) => { ball(l, 16, 19, 2.4, 2.4, ["#ffb54d", "#ffb54d", "#fff1a8"]); }); g.part((l) => { l.rect(24, 1, 3, 7, "#50545c"); l.rect(23, 1, 5, 1, "#8b919b"); });
      return g;
    }
    g.part((l) => { l.rect(4, 13, 24, 16, "#2a1a14"); }); // open at the front: a bench, a vice, something half repaired
    g.part((l) => { l.rect(6, 21, 20, 2, "#a8703a"); l.rect(8, 23, 2, 6, "#5f3f28"); l.rect(22, 23, 2, 6, "#5f3f28"); }); g.part((l) => { ring(l, 13, 17, 3.4, 3.4, "#c96a30", 1.6); l.rect(18, 17, 5, 4, "#6b7079"); l.rect(18, 17, 5, 1, "#aab1ba"); }); dots(g, [[7, 15], [9, 15], [21, 14]], "#8b919b", 1, 4); halo(g, 20, 15, 7, "#ffb54d", 0.24); g.rect(19, 13, 3, 1, "#ffcf4d");
    g.part((l) => { for (const x of [2, 28]) { l.rect(x, 12, 2, 18, "#6b7079"); l.rect(x, 12, 1, 18, "#aab1ba"); } });
    g.part((l) => { area(l, [[0, 14], [3, 5], [32, 8], [32, 15]], (x) => ["#8b919b", "#6b7079", "#50545c", "#6b7079"][x % 4]); }); patches(g, 1, 5, 30, 10, ["#c96a30", "#a8501e"], 7, 0.4, 5);
    return g;
  },
  harbor(g, b, look) {
    if (look) { // nets, floats and a door that never shuts
      const wall = ramp("#5f7f98");
      g.part((l) => { fill(l, 3, 11, 26, 19, boards(wall, 4, 4)); }); gate(g, 5, 14, 9, 16, ramp("#c8402e"), { arch: false });
      for (let y = 14; y < 27; y += 1) for (let x = 16; x < 29; x += 1) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) g.px(x, y, "#d8b67a");
      g.part((l) => { for (const [x, y, c] of [[18, 17, "#ff9a1a"], [23, 21, "#f2f7f8"], [27, 16, "#ff9a1a"]]) ball(l, x, y, 2, 2, ramp(c)); });
      return g.part((l) => area(l, [[0, 14], [3, 4], [29, 4], [32, 14]], shingles(ramp("#59636e"), 6, 5, 3)));
    }
    // half an old boat, stood on its end
    const c = ramp("#3f6fa8");
    g.part((l) => { for (let y = 1; y < 30; y += 1) { const w = 14 * Math.min(1, ((y + 1) / 20) ** 0.6); l.rect(Math.round(16 - w), y, Math.round(w * 2), 1, (y + 2) % 5 === 0 ? c[0] : c[1]); l.rect(Math.round(16 - w), y, 3, 1, "#f2f7f8"); l.rect(Math.round(16 + w) - 3, y, 3, 1, "#b4c0c5"); } });
    gate(g, 11, 13, 10, 17, ramp("#c98a4a")); g.part((l) => { ring(l, 16, 8.5, 3, 3, "#ffcf4d", 1.2); ball(l, 16, 8.5, 1.8, 1.8, ["#58b0c8", "#bfe6f5", "#ffffff"]); });
    g.part((l) => { stroke(l, 25, 12, 29, 29, "#c99355"); l.rect(23, 7, 3, 7, "#d9a86a"); });
    return g;
  },
  orbit(g, b, look) {
    if (look) { // air and water for a month
      g.part((l) => { l.rect(2, 26, 28, 4, HULLS[0]); l.rect(2, 26, 28, 1, HULLS[1]); });
      for (const [x, c] of [[4, "#3d7bd9"], [18, "#f08a3c"]]) { g.part((l) => { for (let y = 5; y < 27; y += 1) { const k = Math.min(1, Math.min(y - 4, 27 - y) / 3); const w = Math.round(5 * k ** 0.5); l.rect(x + 5 - w, y, w * 2, 1, HULLS[1]); l.rect(x + 5 - w, y, Math.max(1, w >> 1), 1, HULLS[2]); l.rect(x + 5 + w - 2, y, 2, 1, HULLS[0]); } }); g.rect(x, 12, 10, 3, c); g.rect(x + 3, 18, 4, 4, "#4a4f62"); g.px(x + 4, 19, "#8fe3ff"); }
      g.part((l) => { l.rect(8, 2, 2, 4, HULLS[0]); l.rect(22, 2, 2, 4, HULLS[0]); l.rect(8, 2, 16, 2, HULLS[1]); l.rect(15, 1, 3, 2, "#ff5a4a"); });
      return g;
    }
    g.part((l) => { dome(l, 16, 28, 14, 22, HULLS); for (const x of [9, 16, 23]) for (let y = 7; y < 28; y += 1) { const k = Math.sqrt(1 - ((28 - y) / 22) ** 2); l.px(Math.round(16 + (x - 16) * k), y, HULLS[0]); } });
    g.part((l) => { l.rect(2, 26, 28, 4, HULLS[1]); l.rect(2, 26, 28, 1, "#ffffff"); }); for (let x = 3; x < 29; x += 4) g.rect(x, 28, 2, 1, "#f08a3c");
    g.part((l) => { l.rect(11, 14, 10, 15, HULLS[0]); l.rect(12, 15, 8, 13, "#c9cdd8"); }); g.part((l) => { l.rect(14, 17, 4, 4, "#8fe3ff"); }); g.rect(18, 23, 1, 2, "#f08a3c"); g.rect(12, 12, 8, 1, "#3d7bd9");
    return g;
  },
  cave(g, b, look) {
    if (look) { shroom(g, { x: 16, base: 30, w: 31, h: 27, tones: ramp("#a84f5a"), glow: "#ffd8a8", sw: 22, seed: 6, flatCap: 0.42 }); g.part((l) => { l.rect(3, 26, 26, 4, CAVE[3]); l.rect(3, 26, 26, 1, CAVE[4]); }); gate(g, 11, 17, 9, 13, ramp("#8a5a30")); g.part((l) => ball(l, 24, 21, 1.8, 1.8, ["#ffb54d", "#ffcf6a", "#fff1a8"])); return halo(g, 24, 21, 6, "#ffb54d", 0.24); }
    g.part((l) => { area(l, [[2, 30], [3, 16], [8, 7], [18, 3], [26, 8], [30, 18], [30, 30]], rocky(CAVE, 6, 7, 3, (x) => (x < 12 ? 0.3 : x > 24 ? -0.4 : 0))); });
    g.part((l) => { l.rect(8, 12, 15, 3, "#8a6a4a"); l.rect(8, 15, 3, 15, "#7a5a42"); l.rect(20, 15, 3, 15, "#5f4632"); l.rect(11, 15, 9, 15, "#1a1422"); }); gate(g, 11, 16, 9, 14, ramp("#a86a3a"), { arch: false });
    g.part((l) => { l.rect(25, 13, 3, 4, "#ffb54d"); l.rect(25, 12, 3, 1, "#4a4f5a"); }); halo(g, 26, 15, 7, "#ffb54d", 0.26); shroom(g, { x: 5, base: 30, w: 5, h: 5, tones: HUES.teal, sw: 2, glow: "#a8fff0" });
    return g;
  },
  rift(g, b, look) {
    if (look) { // a box, larger inside
      g.part((l) => { area(l, [[3, 12], [16, 6], [29, 12], [16, 18]], "#ffffff"); area(l, [[3, 12], [16, 18], [16, 31], [3, 25]], "#d8ccf4"); area(l, [[16, 18], [29, 12], [29, 25], [16, 31]], "#8f7cc4"); });
      g.part((l) => { area(l, [[6, 15], [13, 18], [13, 28], [6, 25]], "#160c33"); }); dots(g, [[8, 18], [11, 21], [9, 24], [7, 21]], "#ffffff"); g.px(10, 19, "#ff8ad8");
      g.part((l) => ball(l, 22, 6, 3, 3, HUES.sun)); g.rect(20, 21, 5, 1, "#ffcf4d"); g.rect(22, 19, 1, 5, "#ffcf4d"); return halo(g, 9, 22, 8, "#ff8ad8", 0.14);
    }
    // somebody's shell, on loan
    const c = ["#d8559e", "#ff9ad0", "#ffe0f0"];
    g.part((l) => { ball(l, 13, 16, 11, 13, c); }); for (const [r, d] of [[9, 0], [5.4, -1.4], [2.4, -2.4]]) ring(g, 13 + d * 0.4, 16 + d, r, r * 1.1, c[0], 1);
    g.part((l) => { area(l, [[2, 30], [3, 25], [28, 22], [30, 30]], (x, y) => (y < 25 ? "#ffffff" : x > 24 ? "#8f7cc4" : "#d8ccf4")); }); gate(g, 18, 16, 9, 14, ramp("#ffcf4d")); g.part((l) => { stroke(l, 27, 22, 29, 15, "#d8ccf4", 1); ball(l, 29, 14, 1.6, 1.6, HUES.teal); });
    return g;
  },
};

// One bed: its frame, then what grows in it.
const plantRow = (n, paint) => { for (let r = 0; r < 2; r += 1) for (let i = 0; i < n; i += 1) paint(3 + (i + 0.5) * (26 / n) + (r ? 0 : 1), r ? 11.5 : 6.5, i + r * n); };
function bed(g, b, look) {
  const soil = { meadow: "#6b4a30", sand: "#8a6238", snow: "#5a4438", neon: "#241d42", rust: "#3b2413", harbor: "#5f4a38", orbit: "#4a4f62", cave: "#2f2620", rift: "#3a2266" }[b.name];
  const rim = { meadow: ramp("#a8784a"), sand: ramp("#d8bc88"), snow: ramp("#7d5636"), neon: ramp("#544b86"), rust: ramp("#8b919b"), harbor: ramp("#dfe6e6", 0.3, 0.5), orbit: HULLS, cave: ramp("#6a5a4a"), rift: PALE }[b.name];
  g.part((l) => { l.rect(1, 2, 30, 13, rim[1]); l.rect(1, 2, 30, 1, rim[2]); l.rect(1, 14, 30, 1, rim[0]); l.rect(2, 3, 28, 10, soil); for (let x = 3; x < 29; x += 1) for (const y of [5, 9]) if (hash8(x, y, look) > 90) l.px(x, y, mix(soil, INK, 0.3)); });
  const plant = (paint) => g.part((l) => paint(l));
  switch (b.name) {
    case "meadow":
      if (look === 0) plantRow(5, (x, y) => plant((l) => { ball(l, x, y - 0.5, 2.6, 2.3, ramp("#7fb85a")); l.px(Math.round(x), Math.round(y - 1), "#d8f0b0"); }));
      if (look === 1) plantRow(7, (x, y) => { const i = Math.round(x); g.rect(i, y - 4, 1, 4, "#5fa03c"); g.px(i - 1, y - 4, "#8fd06a"); g.px(i + 1, y - 3, "#4a8f38"); g.rect(i - 1, y, 2, 1, "#ff8a2a"); });
      if (look === 2) plantRow(5, (x, y, i) => { const k = Math.round(x); g.rect(k, y - 6, 1, 7, "#c99355"); plant((l) => ball(l, k + 0.5, y - 2, 2.2, 2.6, ramp("#4a8f38"), 0.6, i)); g.rect(k - 1, y - 2, 1, 1, "#ff5a3a"); g.rect(k + 1, y - 4, 1, 1, "#ff5a3a"); g.rect(k + 1, y - 1, 1, 1, "#ffb04a"); });
      if (look === 3) { for (const [x, y, r] of [[7, 9, 3.6], [16, 8, 4.4], [25, 10, 3.2]]) plant((l) => { ball(l, x, y, r, r * 0.8, ramp("#e8862a")); l.rect(Math.round(x), Math.round(y - r), 1, 2, "#4a8f38"); }); dots(g, [[11, 6], [12, 12], [20, 5], [21, 12], [3, 5]], "#5fa03c", 2, 1); }
      return g;
    case "sand": { // a channel of water between the rows
      g.rect(2, 8, 28, 2, "#3fa7a0"); g.rect(4, 8, 6, 1, "#7fd6cc"); g.rect(18, 8, 5, 1, "#7fd6cc");
      if (look === 0) for (const y of [5, 12]) for (let x = 3; x < 29; x += 4) { g.rect(x, y - 2, 1, 3, "#5f8f3a"); g.rect(x + 1, y - 3, 1, 4, "#8ab04a"); g.rect(x + 2, y - 1, 1, 2, "#4a7a30"); }
      if (look === 1) for (const [x, y] of [[6, 5], [16, 12], [25, 5], [9, 12]]) plant((l) => { ball(l, x, y, 3, 2.2, ramp("#5f9a3a")); l.rect(x - 1, y - 2, 1, 4, "#a8d070"); });
      if (look === 2) for (const y of [5, 12]) for (let x = 4; x < 29; x += 5) { g.rect(x, y - 1, 2, 2, "#d8559e"); g.rect(x, y - 3, 1, 2, "#8ab04a"); g.rect(x + 1, y - 2, 1, 1, "#5f8f3a"); }
      return g;
    }
    case "snow":
      if (look) { plantRow(5, (x, y) => plant((l) => { ball(l, x, y - 0.5, 2.4, 2, ramp("#5a7a8a")); l.rect(Math.round(x) - 1, Math.round(y) - 2, 3, 1, SNOW[2]); })); for (const [x, y, w] of [[2, 3, 7], [20, 3, 9], [12, 8, 6], [26, 11, 4]]) g.rect(x, y, w, 1, SNOW[2]); return g; }
      // a frame with glass over it
      plantRow(6, (x, y) => { g.rect(Math.round(x) - 1, y - 2, 3, 3, "#5fa03c"); g.px(Math.round(x), y - 2, "#a8e07a"); }); for (let y = 3; y < 13; y += 1) g.rect(2, y, 28, 1, withAlpha("#cfeaf8", 0.34)); g.part((l) => { for (const x of [1, 10, 20, 30]) l.rect(x, 2, 1, 12, "#dfe7ef"); }, { outline: "#8b95a5" }); stroke(g, 4, 10, 8, 4, "#ffffff"); stroke(g, 23, 10, 27, 4, "#ffffff"); g.rect(1, 1, 12, 2, SNOW[2]);
      return g;
    case "neon": { const c = ["#ff5fa2", "#6ff0dc", "#ffe07a"][look]; plantRow(5, (x, y, i) => { const k = Math.round(x); g.rect(k, y - 3, 1, 4, "#2a8f88"); g.rect(k - 1, y - 4, 3, 2, i & 1 ? c : mix(c, "#ffffff", 0.4)); g.px(k + 1, y - 1, "#3fd6c8"); }); g.rect(2, 13, 28, 1, c); return halo(g, 16, 8, 14, c, 0.14); }
    case "rust":
      for (let x = 2; x < 30; x += 4) g.rect(x, 2, 1, 12, rim[0]); g.part((l) => l.rect(3, 4, 26, 8, soil));
      if (look === 0) plantRow(5, (x, y, i) => plant((l) => ball(l, x, y - 0.8, 2.4, 1.8, ramp("#7a8a3a"), 0.8, i)));
      if (look === 1) { plantRow(4, (x, y, i) => { plant((l) => ball(l, x, y - 1, 2, 1.8, ramp("#5f8a3a"), 0.8, i)); g.rect(Math.round(x) + 2, y, 2, 1, "#d8a86a"); }); }
      if (look === 2) plantRow(6, (x, y) => { const k = Math.round(x); g.rect(k, y - 4, 1, 5, "#8a8a3a"); g.rect(k - 1, y - 5, 2, 2, "#e2443f"); });
      return g;
    case "harbor": {
      const plants = [["#5f8a6a", 0.9], ["#8a4a5a", 0.7], ["#7fa05a", 0.8]][look];
      plantRow(5, (x, y, i) => plant((l) => ball(l, x, y - 1, 2.6, 2.4, ramp(plants[0]), plants[1], i))); if (look === 1) dots(g, [[5, 11], [15, 11], [25, 11], [10, 6], [20, 6]], "#e2506f", 1, 2);
      dots(g, [[2, 14], [9, 14], [17, 14], [25, 14], [30, 9]], ["#ffffff", "#ffd0c0", "#ffffff"][look], 2, 1); return g;
    }
    case "orbit": { const c = ["#4fae7a", "#9cc65a", "#e08fb4"][look]; plantRow(6, (x, y, i) => { plant((l) => ball(l, x, y - 1, 2, 2, ramp(c), 0.6, i)); }); for (let y = 3; y < 13; y += 1) g.rect(2, y, 28, 1, withAlpha("#bfeaff", 0.24)); stroke(g, 5, 10, 9, 4, "#ffffff"); stroke(g, 21, 11, 26, 4, "#e8fbff"); g.rect(2, 14, 28, 1, look & 1 ? "#f08a3c" : "#3d7bd9"); return g; }
    case "cave": { const c = [HUES.teal, HUES.amber, HUES.violet, ["#a8483a", "#e8705a", "#ffd0c0"]][look]; g.part((l) => { for (const y of [5, 10]) { l.rect(2, y, 28, 3, "#6b4a30"); l.rect(2, y, 28, 1, "#93663f"); } }); plantRow(6, (x, y, i) => shroom(g, { x: Math.round(x), base: y + 1, w: 5, h: 4 + (hash8(i, look, 2) % 3), tones: c, sw: 1, seed: i })); return halo(g, 16, 8, 14, c[1], 0.12); }
    default: // rows of something that looks back
      if (look === 0) plantRow(5, (x, y, i) => { g.rect(Math.round(x), y - 2, 1, 3, "#3fd6c8"); plant((l) => { ball(l, x + 0.5, y - 3, 1.9, 1.9, ["#d8ccf4", "#ffffff", "#ffffff"]); }); g.px(Math.round(x) + (i & 1), Math.round(y - 3), "#d8559e"); });
      if (look === 1) plantRow(6, (x, y, i) => { const k = Math.round(x); g.rect(k, y - 2, 1, 3, "#3fd6c8"); g.rect(k - 1, y - 5, 3, 3, ["#ffcf4d", "#ff7ac0", "#8affea"][i % 3]); g.px(k, y - 5, "#ffffff"); });
      if (look === 2) plantRow(4, (x, y, i) => { g.rect(Math.round(x), y - 1, 1, 2, "#d8ccf4"); plant((l) => ball(l, x + 0.5, y - 3, 2.4, 2, i & 1 ? ["#d8559e", "#ff7ac0", "#ffd0ea"] : HUES.teal)); });
      return halo(g, 16, 8, 14, "#8affea", 0.1);
  }
}

// What hangs on the line. Each is painted from its two pegs down; sway: how far the wind has it.
const WASH = {
  shirt: (l, x, y, c, s) => { l.rect(x, y, 8, 3, c); l.rect(x + 1 + (s >> 1), y + 3, 6, 3, c); l.rect(x + 1 + s, y + 6, 6, 3, mix(c, INK, 0.12)); l.px(x + 3, y, mix(c, INK, 0.4)); l.px(x + 4, y, mix(c, INK, 0.4)); },
  striped: (l, x, y, c, s) => { WASH.shirt(l, x, y, "#f6f2ea", s); for (const k of [2, 4, 6, 8]) l.rect(x + 1 + (k > 5 ? s : s >> 1), y + k, 6, 1, c); },
  pants: (l, x, y, c, s) => { l.rect(x, y, 7, 3, c); l.rect(x + s, y + 3, 3, 7, c); l.rect(x + 4 + s, y + 3, 3, 7, mix(c, INK, 0.16)); },
  towel: (l, x, y, c, s) => { for (let k = 0; k < 9; k += 1) l.rect(x + (k > 4 ? s : 0), y + k, 7, 1, k % 4 === 2 ? mix(c, "#ffffff", 0.6) : c); },
  rug: (l, x, y, c, s) => { for (let k = 0; k < 11; k += 1) for (let i = 0; i < 9; i += 1) l.px(x + i + (k > 7 ? s : 0), y + k, k === 0 || k === 10 || i === 0 || i === 8 ? "#f1c25a" : Math.abs(i - 4) + Math.abs(k - 5) < 3 ? "#f6e6c8" : Math.abs(i - 4) + Math.abs(k - 5) === 4 ? "#2d6f7e" : c); },
  dress: (l, x, y, c, s) => { l.rect(x + 2, y, 4, 4, c); l.rect(x + 1 + (s >> 1), y + 4, 6, 3, c); l.rect(x + s, y + 7, 8, 3, mix(c, INK, 0.12)); l.rect(x + 2, y + 4, 4, 1, "#ffe07a"); },
  socks: (l, x, y, c, s) => { for (const k of [0, 4]) { l.rect(x + k, y, 2, 5, k ? mix(c, "#ffffff", 0.3) : c); l.rect(x + k + s, y + 4, 3, 2, c); } },
  fish: (l, x, y, c, s) => { for (const k of [0, 5]) { l.rect(x + k, y, 1, 1, "#8a7a6a"); l.rect(x + k, y + 1, 2, 1, mix(c, INK, 0.25)); l.rect(x + k + (s >> 1) - 1, y + 2, 4, 5, c); l.rect(x + k + (s >> 1) - 1, y + 2, 1, 5, mix(c, "#ffffff", 0.5)); l.px(x + k + 1 + (s >> 1), y + 3, OUTLINE); l.rect(x + k + s, y + 7, 2, 1, c); l.rect(x + k + s - 1, y + 8, 4, 2, mix(c, INK, 0.25)); } },
  suit: (l, x, y, c, s) => { l.rect(x + 2, y, 4, 3, "#8fe3ff"); l.rect(x, y + 3, 8, 4, "#e8ebf2"); l.rect(x + 1 + s, y + 7, 2, 4, "#e8ebf2"); l.rect(x + 5 + s, y + 7, 2, 4, "#c3c8d4"); l.rect(x + 3, y + 4, 2, 2, c); },
  herb: (l, x, y, c, s) => { for (const k of [0, 4]) { l.rect(x + k + 1, y, 1, 2, "#a88a58"); ball(l, x + k + 1.5 + s * 0.5, y + 5, 2, 3, ramp(k ? c : "#7f9a5a"), 0.8, x + k); } },
};
const HANGS = {
  meadow: [[["shirt", "#f6f2ea"], ["pants", "#4f6fa8"], ["dress", "#e2604d"]], [["towel", "#e8a0a8"], ["striped", "#c8402e"], ["socks", "#5f8a4a"]], [["dress", "#6fa8d8"], ["towel", "#f0d080"], ["shirt", "#8fb870"]]],
  sand: [[["rug", "#b5482f"], ["rug", "#3d6f8e"]], [["towel", "#e8b84a"], ["dress", "#c8663a"], ["towel", "#3d8fa0"]]],
  snow: [[["shirt", "#c0392f"], ["pants", "#c0392f"], ["socks", "#e8e0d0"]], [["fish", "#a8b8c4"], ["fish", "#98a8b8"], ["towel", "#d8c8a8"]]],
  neon: [[["shirt", "#ff5fa2"], ["pants", "#3f8a9a"], ["shirt", "#6ff0dc"]], [["dress", "#9d7bff"], ["towel", "#ffe07a"], ["socks", "#6ff0dc"]]],
  rust: [[["pants", "#5f7a9a"], ["shirt", "#c9a878"], ["pants", "#6b5a48"]], [["towel", "#a88a6a"], ["pants", "#4a5a74"], ["socks", "#d8c8a8"]]],
  harbor: [[["striped", "#2f5fb3"], ["pants", "#ffcf4d"], ["striped", "#c8402e"]], [["fish", "#9ab0b8"], ["fish", "#b0b8b0"], ["fish", "#9ab0b8"]], [["shirt", "#ffcf4d"], ["towel", "#4f80d6"], ["socks", "#f2f7f8"]]],
  orbit: [[["suit", "#f08a3c"], ["suit", "#3d7bd9"], ["towel", "#8fe3ff"]], [["socks", "#f08a3c"], ["suit", "#4fae7a"], ["shirt", "#d4d8e2"]]],
  cave: [[["herb", "#b0622e"], ["herb", "#8a62c0"], ["herb", "#a87a48"]], [["shirt", "#a88a6a"], ["herb", "#d8803a"], ["pants", "#6a5a72"]]],
  rift: [[["shirt", "#ff7ac0"], ["dress", "#3fd6c8"], ["towel", "#ffcf4d"]], [["socks", "#ffcf4d"], ["striped", "#9d7bdf"], ["pants", "#ff9ad0"]]],
};
function washing(g, b, look, frame) {
  const things = HANGS[b.name][look];
  const post = { meadow: WOODEN, sand: ramp("#a87f48"), snow: DARKWOOD, neon: ramp("#544b86"), rust: ramp("#6b7079"), harbor: ramp("#eef2f2", 0.3, 0.5), orbit: HULLS, cave: ramp("#7a5a42"), rift: PALE }[b.name];
  const up = b.name === "rift"; // there it hangs the other way
  for (const x of [3, 28]) groundShadow(g, x + 0.5, 21.5, 2.6, 1);
  g.part((l) => { for (const x of [2, 28]) { l.rect(x, up ? 14 : 2, 2, up ? 8 : 20, post[1]); l.rect(x, up ? 14 : 2, 1, up ? 8 : 20, post[2]); if (!up) l.rect(x - 1, 3, 4, 1, post[0]); } });
  const line = (x) => (up ? 16 : 4) + Math.round((1 - ((x - 15.5) / 12) ** 2) * (up ? -1 : 1.4));
  const wind = [0, 1, 1, 0][frame];
  const wide = 24 / things.length;
  things.forEach(([what, color], i) => {
    const x = Math.round(4 + i * wide + (wide - (what === "rug" ? 9 : 8)) / 2);
    const l = picture(32, 24);
    l.part((s) => WASH[what](s, x, up ? 4 : line(x + 3) + 1, color, (wind + (i & 1 && frame === 2 ? 1 : 0)) % 2));
    for (let y = 0; y < 24; y += 1) for (let k = 0; k < 32; k += 1) { const value = l.data[y * 32 + k]; const to = up ? 18 - (y - 1) : y; if (value >>> 24 && to >= 0 && to < 24) g.data[to * 32 + k] = value; }
  });
  for (let x = 4; x < 28; x += 1) if (up || !g.data[line(x) * 32 + x] || (g.data[line(x) * 32 + x] >>> 0) === 0xff1f1216) g.px(x, line(x), b.name === "neon" ? "#6ff0dc" : "#e8dcc4");
  if (b.name === "snow") dots(g, [[2, 1], [28, 1]], SNOW[2], 2, 1);
  return g;
}

const KENNEL = {
  meadow(g, b, look) { const c = ramp(["#b5482f", "#5f7d8c"][look]); g.part((l) => { fill(l, 3, 7, 10, 8, boards(ramp("#c99355"), 3, 3)); }); g.part((l) => { ball(l, 8, 11.5, 2.8, 3, ["#2b1a14", "#2b1a14", "#2b1a14"]); l.rect(5, 11, 6, 4, "#2b1a14"); }); g.part((l) => area(l, [[0, 9], [8, 1], [16, 9]], (x, y) => (y > 7 ? c[0] : x < 8 ? c[2] : c[1]))); g.part((l) => { ball(l, 8, 13, 2.2, 1.8, ramp(look ? "#e8d8c0" : "#a8703a")); }); dots(g, [[7, 12], [9, 12]], OUTLINE); g.px(8, 13, "#3a2a24"); },
  sand(g, b, look) { const c = ramp("#d8a86e"); g.part((l) => { ball(l, 8, 10, 6, 6, c); l.rect(2, 11, 12, 4, c[1]); l.rect(2, 14, 12, 1, c[0]); }); g.part((l) => ball(l, 8, 11.5, 3.4, 3.2, ["#3a2218", "#3a2218", "#3a2218"])); if (look) cat(g, 4, 9, "#c97a3a"); else { g.rect(3, 8, 10, 1, "#3d8fa0"); dots(g, [[7, 11], [10, 11]], "#b6f07a"); } },
  snow(g, b, look) { g.part((l) => { fill(l, 3, 7, 10, 8, boards(ramp("#8a5a34"), 3, 2, true)); l.rect(2, 14, 12, 1, DARKWOOD[0]); }); g.part((l) => { l.rect(5, 9, 6, 6, "#20161a"); }); g.part((l) => { ball(l, 8, 12.6, 2.4, 2, [look ? "#4a4f5a" : "#8b95a5", look ? "#6b7079" : "#c9d4e3", "#ffffff"]); l.rect(6, 9, 1, 2, "#8b95a5"); l.rect(9, 9, 1, 2, "#8b95a5"); }); dots(g, [[7, 12], [9, 12]], "#5fb0e8"); g.part((l) => area(l, [[0, 9], [5, 2], [11, 2], [16, 9]], snowRoof(ramp("#6a5548"), 3, 2, 9, 0.9))); },
  neon(g, b, look) { const c = look ? "#ff5fa2" : "#6ff0dc"; g.part((l) => { block(l, 2, 6, 12, 9, 2, ramp("#544b86")); }); g.part((l) => l.rect(4, 9, 8, 5, "#1f1a3a")); g.rect(3, 14, 10, 1, c); g.part((l) => { l.rect(5, 9, 6, 4, "#d4d8e2"); l.rect(6, 7, 1, 2, "#d4d8e2"); l.rect(9, 7, 1, 2, "#d4d8e2"); }); g.rect(6, 10, 1, 1, c); g.rect(9, 10, 1, 1, c); g.rect(7, 12, 2, 1, "#8b919b"); halo(g, 8, 10, 7, c, 0.16); },
  rust(g, b, look) { const c = ramp(look ? "#5f7a8a" : "#a8501e"); g.part((l) => { ball(l, 8, 9.5, 6.4, 5.6, c); l.rect(2, 12, 12, 3, "#5f3f28"); l.rect(2, 12, 12, 1, "#8a5a30"); }); g.part((l) => ball(l, 8, 9.5, 4.2, 3.8, ["#1f1510", "#1f1510", "#2a1a14"])); g.part((l) => { ball(l, 8, 11, 2.4, 2, ramp(look ? "#8a6a4a" : "#d8c8a8")); }); dots(g, [[7, 10], [9, 10]], OUTLINE); g.rect(3, 6, 2, 1, "#ffcf4d"); },
  harbor(g, b, look) { g.part((l) => { l.rect(2, 6, 12, 9, "#a87a48"); for (let x = 2; x < 14; x += 3) l.rect(x, 6, 2, 9, "#c99a62"); l.rect(2, 6, 12, 1, "#e0c08a"); l.rect(2, 14, 12, 1, "#7a5230"); }); g.part((l) => l.rect(4, 8, 8, 6, "#2a2018")); if (look) { g.part((l) => { ball(l, 8, 3.6, 3, 2, ["#b4c0c5", "#ffffff", "#ffffff"]); l.rect(4, 1, 2, 3, "#ffffff"); }); g.px(3, 2, "#ff9a1a"); g.px(4, 2, OUTLINE); dots(g, [[6, 11], [9, 11]], "#ffcf4d"); } else cat(g, 4, 8, "#e8dcc4"); },
  orbit(g, b, look) { const c = look ? "#f08a3c" : "#3d7bd9"; g.part((l) => { ball(l, 8, 9, 6.4, 5.4, HULLS); l.rect(2, 11, 12, 4, HULLS[1]); l.rect(2, 14, 12, 1, HULLS[0]); }); g.part((l) => { ball(l, 8, 10.6, 3.6, 3.2, ["#2a2f42", "#2a2f42", "#3a4056"]); }); g.part((l) => { l.rect(6, 9, 4, 3, "#d4d8e2"); }); g.rect(7, 10, 2, 1, c); g.rect(3, 13, 10, 1, c); g.rect(8, 1, 1, 3, "#8f95a6"); g.px(8, 0, "#ff5a4a"); },
  cave(g, b, look) { g.part((l) => area(l, [[2, 15], [2, 9], [5, 4], [11, 3], [14, 9], [14, 15]], rocky(CAVE, 4 + look, 5, 3))); g.part((l) => { ball(l, 8, 11, 3.4, 3.4, ["#120d1a", "#120d1a", "#120d1a"]); l.rect(5, 11, 7, 4, "#120d1a"); }); const e = look ? "#ffb54d" : "#6ff0dc"; dots(g, [[6, 11], [9, 11]], e, 1, 1); g.part((l) => { l.rect(4, 7, 8, 1, "#8a6a4a"); }); shroom(g, { x: 13, base: 15, w: 4, h: 4, tones: HUES.teal, sw: 1 }); },
  rift(g, b, look) { g.part((l) => { block(l, 2, 5, 12, 10, 3, PALE); }); g.part((l) => l.rect(4, 9, 8, 5, "#160c33")); dots(g, look ? [[5, 10], [8, 12], [10, 10]] : [[6, 11], [9, 11], [7, 9]], look ? "#ffcf4d" : "#8affea", 1, 1); g.part((l) => { stroke(l, 11, 13, 14, 9, look ? "#ff7ac0" : "#3fd6c8", 1); }); word(g, "?", 8.5, 0, "#ffcf4d"); },
};

const WELL = {
  meadow(g, b, look) { const st = ramp("#a8a196"); g.part((l) => round(l, 16, 20, 30, 10, 10, st, masonry(st, 4, 6, 4))); g.part((l) => { ball(l, 16, 20, 10, 4, [st[2], st[2], st[2]]); }); g.part((l) => { ball(l, 16, 20, 7, 2.4, ["#1d3a54", "#2f6a94", "#7db8e0"]); }); g.part((l) => { for (const x of [6, 23]) { l.rect(x, 8, 3, 14, WOODEN[1]); l.rect(x, 8, 1, 14, WOODEN[2]); } l.rect(8, 12, 16, 2, WOODEN[1]); }); g.rect(16, 13, 1, 4, "#d8c09a"); g.part((l) => { l.rect(14, 15, 5, 4, "#8a5a30"); l.rect(14, 16, 5, 1, "#8b919b"); }); g.part((l) => area(l, [[2, 11], [8, 2], [24, 2], [30, 11]], shingles(ramp(look ? "#5f7d8c" : "#b5482f"), 4, 5, 3))); if (look) g.part((l) => { ball(l, 7.5, 28, 2, 2, ramp("#4a8f38"), 0.8, 2); ball(l, 25, 28, 2, 2, ramp("#5fa03c"), 0.8, 3); }); },
  sand(g, b, look) { const c = ramp("#d8b076"); g.part((l) => round(l, 16, 20, 30, 10, 10, c, plaster(c, 3))); g.part((l) => ball(l, 16, 20, 10, 4, [c[2], c[2], c[2]])); g.part((l) => ball(l, 16, 20, 7, 2.4, ["#2c7f7a", "#3fa7a0", "#9fe0dc"])); g.rect(7, 25, 18, 1, "#3d8fa0"); g.part((l) => { l.rect(6, 5, 3, 17, "#a5743f"); l.rect(6, 5, 1, 17, "#c99355"); stroke(l, 3, 11, 25, 2, "#a5743f", 2); ball(l, 4, 11.5, 2.6, 2.4, ramp("#96938c")); }); g.rect(24, 4, 1, 11, "#d8c09a"); g.part((l) => { l.rect(22, 14, 5, 4, look ? "#3d8fa0" : "#c07a4a"); l.rect(22, 14, 5, 1, "#f1d28a"); }); },
  snow(g, b, look) { g.part((l) => { fill(l, 6, 18, 20, 12, boards(ramp("#7a5236"), 4, 5, true)); }); g.part((l) => { l.rect(6, 17, 20, 4, "#a87146"); l.rect(9, 18, 14, 2, "#1d3040"); }); g.part((l) => { for (const x of [6, 23]) { l.rect(x, 8, 3, 12, DARKWOOD[1]); l.rect(x, 8, 1, 12, DARKWOOD[2]); } tube(l, 9, 11, 14, 3, ramp("#a87146")); }); g.part((l) => { l.rect(14, 14, 5, 4, look ? "#c0392f" : "#6b7079"); }); g.part((l) => area(l, [[2, 11], [9, 1], [23, 1], [30, 11]], snowRoof(ramp("#6a5548"), 6 + look, 1, 11, 0.9))); dots(g, [[8, 21], [20, 21], [24, 21]], "#dff2fb", 1, 3); },
  neon(g, b, look, frame) { const c = look ? "#ff5fa2" : "#6ff0dc"; const m = ramp("#544b86"); g.part((l) => { block(l, 6, 24, 20, 6, 2, m); }); g.part((l) => { l.rect(9, 6, 14, 19, "#2a5a8f"); l.rect(9, 6, 3, 19, "#7db8f0"); l.rect(20, 6, 3, 19, "#1d3f6a"); }); for (let i = 0; i < 6; i += 1) g.rect(12 + ((i * 5) % 8), 22 - ((i * 5 + frame * 2) % 15), 1 + (i & 1), 1, "#dff6ff"); g.part((l) => { l.rect(8, 3, 16, 4, m[1]); l.rect(8, 3, 16, 1, m[2]); l.rect(13, 0, 6, 3, m[0]); }); g.rect(9, 6, 14, 1, c); g.rect(8, 27, 16, 1, c); g.part((l) => { l.rect(14, 25, 4, 2, "#dfe4ea"); }); halo(g, 16, 15, 12, c, 0.14); },
  rust(g, b, look) { const c = ramp(look ? "#5f7a6a" : "#a8501e"); g.part((l) => round(l, 16, 21, 30, 10, 10, ramp("#7d4629"))); g.part((l) => { l.rect(6, 24, 20, 1, "#5a3018"); }); g.part((l) => ball(l, 16, 21, 10, 3.4, ["#38432a", "#4d5a3a", "#7f8f55"])); g.part((l) => { tube(l, 13, 5, 5, 17, c); ball(l, 15.5, 4.5, 3.2, 3, c); l.rect(18, 9, 7, 2, c[1]); l.rect(23, 10, 2, 5, c[1]); stroke(l, 14, 4, 5, 8, "#aab1ba", 1); l.rect(3, 7, 3, 3, "#e2443f"); }); g.rect(24, 15, 1, 6, "#9fc0c8"); },
  harbor(g, b, look) { const c = ramp(look ? "#3f6fb3" : "#8a5a30"); g.part((l) => round(l, 16, 14, 30, 10, 10, c)); for (const y of [17, 25]) g.rect(6, y, 20, 1, look ? "#f2f7f8" : "#4a4f5a"); g.part((l) => ball(l, 16, 14, 10, 3.6, ["#154f69", "#1f6f8f", "#58b0c8"])); g.part((l) => { tube(l, 22, 0, 3, 13, STEEL); stroke(l, 23, 12, 19, 14, STEEL[1], 2); }); g.part((l) => { l.rect(13, 25, 4, 2, "#ffcf4d"); l.rect(14, 27, 2, 1, "#c9a030"); }); g.rect(14, 28, 1, 2, "#8fd8f0"); g.part((l) => { l.rect(5, 11, 3, 1, "#c99355"); l.rect(8, 8, 1, 5, "#c99355"); }); },
  orbit(g, b, look, frame) { const c = look ? "#f08a3c" : "#3d7bd9"; g.part((l) => { block(l, 6, 24, 20, 6, 2, HULLS); }); g.part((l) => { ball(l, 16, 15, 9, 9, ["#6fb8dc", "#bfeaff", "#ffffff"]); }); for (let y = 15; y < 24; y += 1) for (let x = 8; x < 24; x += 1) if (Math.hypot(x + 0.5 - 16, y + 0.5 - 15) < 7.6) g.px(x, y, y === 15 ? "#dff6ff" : "#3f9fd0"); g.part((l) => { area(l, [[12, 14], [15, 8], [20, 11], [19, 15]], (x, y) => (x + y < 27 ? "#ffffff" : "#cfeaf8")); }); dots(g, [[11, 20 - frame], [18, 21 - frame], [15, 22 - frame]], "#ffffff"); g.part((l) => { l.rect(13, 3, 6, 4, HULLS[1]); l.rect(13, 3, 6, 1, "#ffffff"); }); g.rect(8, 27, 16, 1, c); dots(g, [[8, 25], [11, 25]], "#4fae7a", 2, 1); },
  cave(g, b, look, frame) { const c = [HUES.teal, HUES.violet][look]; const st = [CAVE[1], "#75678a", "#9a8bb0"]; halo(g, 16, 18, 15, c[1], 0.16 + (frame & 1) * 0.03); g.part((l) => round(l, 16, 21, 30, 10, 10, st, masonry(st, 7, 6, 3))); g.part((l) => ball(l, 16, 21, 10, 4, [st[2], st[2], st[2]])); g.part((l) => ball(l, 16, 21, 7, 2.6, c)); for (const [x, h, d] of [[9, 9, -2], [23, 11, 2]]) g.part((l) => shard(l, x, 21, 4, h, d, c)); dots(g, [[14, 14 - frame], [18, 10 + frame], [16, 5 + ((frame * 2) % 5)]], c[2]); g.part((l) => { l.rect(12, 26, 7, 3, "#8a6a4a"); }); },
  rift(g, b, look, frame) { // the water goes the other way
    const c = look ? HUES.rose : HUES.teal; for (let y = 0; y < 20; y += 1) { const w = 2 + Math.round(Math.max(0, 6 - y) * 0.9); g.rect(16 - w, y, w * 2, 1, withAlpha((y + frame) % 4 === 0 ? "#ffffff" : c[1], 0.8)); } g.part((l) => round(l, 16, 20, 30, 10, 10, PALE, masonry(PALE, 3, 7, 4))); g.part((l) => ball(l, 16, 20, 10, 4, ["#ffffff", "#ffffff", "#ffffff"])); g.part((l) => ball(l, 16, 20, 7, 2.4, c)); g.rect(14, 15, 4, 6, withAlpha("#ffffff", 0.7)); for (let i = 0; i < 5; i += 1) g.rect(6 + ((i * 9) % 22), 18 - ((i * 7 + frame * 3) % 18), 1, 2, c[2]); dots(g, [[9, 26], [15, 27], [21, 26]], "#ffcf4d", 2, 1); },
};

function pileOf(g, b, look) {
  groundShadow(g, 17, 14, 14, 1.6);
  const logs = (ends, side, n = 6) => { for (let r = 0; r < 3; r += 1) for (let i = 0; i < n - r; i += 1) { const x = 4.5 + r * 2.4 + i * ((26 - 0) / n); g.part((l) => { ball(l, x, 12.6 - r * 3.8, 2.4, 2.4, [side, ends, mix(ends, "#ffffff", 0.3)]); l.px(Math.round(x) - 1, Math.round(12 - r * 3.8), side); }); } };
  const heap = (tones, seed, rough = 1) => g.part((l) => { ball(l, 9, 13, 7, 7, tones, rough, seed); ball(l, 22, 13, 8, 8.6, tones, rough, seed + 1); ball(l, 15, 11, 7, 7.4, tones, rough, seed + 2); l.rect(0, 15, 32, 1, "#00000000"); });
  const stones = (tones) => { for (const [x, y, rx, ry] of [[6, 12, 4, 2.8], [14, 12, 4.4, 2.8], [22, 12, 4, 2.8], [27, 12.4, 3, 2.4], [10, 8.6, 3.8, 2.8], [18, 8.4, 4.2, 3], [24, 9, 3, 2.4], [15, 5, 3.6, 2.6]]) g.part((l) => ball(l, x, y, rx, ry, tones, 0.3, x)); };
  const cut = () => { for (let x = 0; x < 32; x += 1) g.data[15 * 32 + x] = 0; for (let x = 2; x < 30; x += 1) if (g.data[14 * 32 + x] >>> 24 === 255) g.data[14 * 32 + x] = 0xff1f1216; };
  switch (b.name) {
    case "meadow": case "snow":
      if (look === 2) stones(ramp("#96938c")); else logs(look ? "#e8c896" : "#d9ac78", look ? "#8a6238" : "#7a4a26");
      if (b.name === "snow") for (let x = 4; x < 29; x += 1) for (let y = 0; y < 12; y += 1) if (g.data[y * 32 + x] >>> 24 === 255) { g.rect(x, y, 1, 2 + (hash8(x >> 1, look, 4) & 1), SNOW[2]); break; }
      return g;
    case "sand": if (look === 1) { heap(ramp("#a8854a"), 3, 1.3); for (let i = 0; i < 14; i += 1) stroke(g, 4 + i * 1.7, 12 - (i % 3), 6 + i * 1.8, 6 + (i % 4), i & 1 ? "#d8b878" : "#7a5a30"); cut(); return g; }
      for (let r = 0; r < 3; r += 1) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i += 1) g.part((l) => block(l, 2 + i * 7 + (r & 1) * 0 + (r === 2 ? 3 : 0), 11 - r * 4, 7, 4, 1, ramp(look ? "#c8885a" : hash8(i, r, 3) & 1 ? "#d8b076" : "#cda268"))); return g;
    case "neon": for (const [x, y, r, c] of [[7, 11, 5, "#3f3868"], [16, 10, 6, "#544b86"], [25, 11, 5, "#33254f"]]) { g.part((l) => { ball(l, x, y - 0.4, r, 4.4, ramp(c)); l.rect(x - 1, y - 6, 2, 2, ramp(c)[2]); }); } g.part((l) => { l.rect(look ? 3 : 20, 9, 8, 6, "#6b7079"); l.rect((look ? 3 : 20) + 1, 10, 5, 3, look === 2 ? "#ff5fa2" : "#6ff0dc"); }); stroke(g, 12, 13, 19, 12, "#ff5fa2"); return g;
    case "rust": if (look === 1) { heap(["#17141c", "#2c2833", "#565260"], 5, 1.4); cut(); return g; } heap(["#5a3018", "#8f4a1c", "#c96a30"], 6, 1.2); cut(); g.part((l) => { ring(l, 10, 7, 4, 4, "#8b919b", 1.8); l.rect(18, 4, 10, 2, "#aab1ba"); stroke(l, 20, 3, 27, 11, "#6b7079", 2); }); if (look) g.part((l) => { l.rect(14, 8, 6, 5, "#ffcf4d"); }); return g;
    case "harbor": if (look === 1) { for (const [x, y] of [[8, 11], [23, 11], [15.5, 7]]) g.part((l) => { ball(l, x, y, 6, 3.4, ramp("#c9a86c")); ring(l, x, y - 0.6, 4, 2, "#8a6a3a", 1); ball(l, x, y - 0.6, 1.6, 0.9, ["#3a2e20", "#3a2e20", "#3a2e20"]); }); return g; } heap(ramp(look ? "#5f8a7a" : "#b08a5a"), 5, 1.5); cut(); for (let y = 5; y < 14; y += 1) for (let x = 3; x < 29; x += 1) if (((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) && g.get(x, y) && g.get(x, y) !== OUTLINE) g.px(x, y, look ? "#a8d0c0" : "#e0c89a"); g.part((l) => { for (const [x, y, c] of [[7, 8, "#ff9a1a"], [16, 5, "#f2f7f8"], [25, 8, "#ff9a1a"]]) ball(l, x, y, 2.2, 2.2, ramp(c)); }); return g;
    case "orbit": if (look === 1) { for (const [x, c] of [[2, "#f08a3c"], [12, "#3d7bd9"], [21, "#4fae7a"]]) { g.part((l) => block(l, x, 6, 9, 9, 2, HULLS)); g.rect(x + 2, 10, 5, 2, c); } return g; } for (let r = 0; r < 3; r += 1) for (let i = 0; i < 4 - r; i += 1) g.part((l) => { ball(l, 6 + i * 6.8 + r * 3.4, 12 - r * 3.6, 3.8, 2.6, ramp(look ? "#a8a2a0" : "#8b8f9c")); l.rect(Math.round(5 + i * 6.8 + r * 3.4), Math.round(11 - r * 3.6), 2, 1, "#c6cad5"); }); return g;
    case "cave": if (look === 1) { for (const [x, h, w, d, c] of [[6, 9, 5, -1, 0], [13, 13, 6, 0, 1], [20, 10, 5, 1, 0], [26, 7, 5, 1, 2]]) g.part((l) => shard(l, x, 15, w, h, d, [HUES.teal, HUES.violet, HUES.amber][c])); g.part((l) => { l.rect(2, 12, 28, 3, "#7a5a42"); l.rect(2, 12, 28, 1, "#a07850"); }); return halo(g, 15, 8, 12, "#5fe0d0", 0.12); } if (look === 2) { logs("#d8c4ac", "#7a6a5a"); return g; } stones([CAVE[2], CAVE[3], CAVE[4]]); return g;
    default: { const cs = [HUES.rose, HUES.teal, HUES.sun, PALE, HUES.violet]; for (const [i, [x, y, w, h]] of [[2, 9, 9, 6], [11, 8, 9, 7], [20, 9, 10, 6], [6, 3, 9, 6], [16, 2, 8, 6]].entries()) g.part((l) => block(l, x, y, w, h, 2, [cs[(i + look) % 5][0], cs[(i + look) % 5][1], cs[(i + look) % 5][2]])); dots(g, [[5, 12], [15, 12], [24, 12], [9, 7]], "#ffffff"); if (look === 1) cat(g, 17, 0, "#f7f0ff"); return g; }
  }
}

// Something for the children. The frame stands on its two feet; what hangs in it moves.
function play(g, b, look, frame) {
  const sway = [0, 2, 0, -2][frame];
  groundShadow(g, 16.5, 27, 12, 1.8);
  const bars = (c, top = 3) => g.part((l) => { for (const [a, z] of [[6, 10], [25, 21]]) stroke(l, a, 27, z, top, c[1], 2); l.rect(8, top - 1, 16, 2, c[2]); });
  const hang = (c, seat) => { for (const x of [13, 19]) stroke(g, x, 4, x + sway, 20, c); g.part((l) => seat(l, 16 + sway)); };
  switch (b.name) {
    case "meadow": bars(ramp(look ? "#e2443f" : "#a8703a")); if (look) hang("#8b919b", (l, x) => { ball(l, x, 21, 5, 2, ["#1f1c24", "#34303a", "#565260"]); }); else hang("#d8c09a", (l, x) => { l.rect(x - 4, 20, 8, 2, "#c99355"); }); return g;
    case "sand": bars(ramp("#a5743f")); return hang("#d8c09a", (l, x) => { l.rect(x - 5, 17, 10, 4, look ? "#3d8fa0" : "#b5482f"); l.rect(x - 5, 20, 10, 1, "#f1c25a"); }), g;
    case "snow":
      if (look) { bars(DARKWOOD); hang("#d8c09a", (l, x) => { l.rect(x - 4, 20, 8, 2, "#c0392f"); }); g.rect(8, 1, 16, 1, SNOW[2]); return g; }
      g.part((l) => { area(l, [[6, 28], [7, 12], [13, 9], [17, 12], [26, 26], [26, 28]], (x, y) => (x + y * 0.4 < 14 ? "#ffffff" : y > 24 || x > 21 ? SNOW[0] : SNOW[1])); }); g.part((l) => { area(l, [[14, 12], [18, 13], [26, 26], [21, 27]], "#bfe0f2"); }); stroke(g, 16, 14, 22, 25, "#ffffff"); for (let k = 0; k < 4; k += 1) g.rect(7, 14 + k * 3, 4, 1, SNOW[0]); g.part((l) => { l.rect(9, 2, 1, 8, DARKWOOD[1]); l.rect(10, 2, 5 + (frame & 1), 3, "#c0392f"); }); return g;
    case "neon": { const c = look ? "#ff5fa2" : "#6ff0dc"; g.part((l) => { block(l, 6, 23, 20, 5, 2, ramp("#544b86")); }); g.rect(7, 26, 18, 1, c); for (let i = 0; i < 3; i += 1) { const y = 21 - ((i * 6 + frame * 2) % 18); ring(g, 16, y, 9 - i, 2.4, withAlpha(c, 0.8), 1); } const y = [12, 8, 6, 8][frame]; g.part((l) => ball(l, 16, y, 3.6, 3.6, look ? HUES.sun : ["#c23a78", "#ff5fa2", "#ffc0da"])); return halo(g, 16, 14, 13, c, 0.14); }
    case "rust": bars(ramp(look ? "#8b919b" : "#a8501e")); return hang("#4a4f5a", (l, x) => { ball(l, x, 19, 4.4, 4.4, ["#1f1c24", "#34303a", "#6d6878"]); ball(l, x, 19, 2, 2, [b.ground[2], b.ground[2], b.ground[2]]); }), g;
    case "harbor": if (look) { bars(ramp("#eef2f2", 0.3, 0.5)); return hang("#d8b67a", (l, x) => { ring(l, x, 19, 4.6, 4.6, "#e2604d", 2); }), g; }
      g.part((l) => { area(l, [[5, 19], [27, 17], [24, 28], [8, 28]], (x, y) => (y < 20 ? "#f2f7f8" : (y & 3) === 0 ? "#234a8e" : "#2f5fb3")); }); g.part((l) => { l.rect(15, 2, 2, 18, "#c99355"); area(l, [[17, 3], [17, 16], [26, 16]], "#ffcf4d"); }); area(g, [[17, 9], [17, 11], [23, 12], [21, 9]], "#ff9a1a"); g.rect(17, 1, 4 + (frame & 1), 2, "#c8402e"); return g;
    case "orbit": { const c = look ? "#f08a3c" : "#3d7bd9"; g.part((l) => { for (let k = 0; k < 7; k += 1) { const a = Math.PI + (k / 6) * Math.PI; stroke(l, 16 + Math.cos(a) * 9.5, 27, 16 + Math.cos(a) * 5, 9 + Math.abs(Math.cos(a)) * 3, k % 2 ? c : HULLS[1], 1); } for (const [y, r] of [[21, 9.6], [15, 7.6], [9, 4.6]]) l.rect(Math.round(16 - r), y, Math.round(r * 2), 1, "#ffffff"); }); const y = [5, 3, 2, 3][frame]; g.part((l) => ball(l, 16, y + 0.6, 2.2, 2.2, look ? HUES.teal : ramp("#ff5a4a"))); return g; }
    case "cave": if (look) { g.part((l) => { area(l, [[6, 28], [7, 13], [12, 8], [17, 11], [26, 25], [26, 28]], rocky(CAVE, 7, 6, 3)); }); g.part((l) => { area(l, [[13, 10], [17, 11], [26, 26], [20, 27]], "#8a7a9a"); }); stroke(g, 15, 12, 22, 25, "#c4b4d8"); shroom(g, { x: 9, base: 28, w: 6, h: 7, tones: HUES.teal, glow: "#a8fff0", sw: 2 }); g.rect(24 + (frame & 1), 8 + frame, 1, 1, "#8affea"); return g; } for (const x of [7, 25]) shroom(g, { x, base: 28, w: 13, h: 26, tones: x > 9 ? HUES.violet : HUES.teal, sw: 3, seed: x, glow: "#c8fff4" }); g.part((l) => stroke(l, 9, 9, 23, 9, "#a88a58", 1)); for (const x of [13, 19]) stroke(g, x, 9, x + sway, 20, "#d8c09a"); return g.part((l) => l.rect(12 + sway, 20, 8, 2, "#a07850"));
    default: // it hangs from nothing at all
      g.part((l) => { block(l, 6, 24, 20, 4, 2, PALE); }); for (const x of [12, 19]) for (let y = 0; y < 18; y += 1) g.px(Math.round(x + (sway * y) / 18), y, withAlpha(look ? "#ffcf4d" : "#8affea", 0.35 + y / 28)); g.part((l) => { const x = 16 + sway; if (look) { ball(l, x, 19, 4.4, 3, HUES.violet); l.rect(x - 4, 18, 8, 1, "#ffffff"); } else { ball(l, x - 1, 17, 5, 4.4, ["#e8b83a", "#ffe07a", "#ffffff"]); ball(l, x + 1.6, 15.4, 3.6, 3.4, ["#00000000", "#00000000", "#00000000"]); } }); dots(g, [[5, 6 + frame], [27, 12 - frame], [23, 3 + frame]], "#ffffff"); return g;
  }
}

function table(g, b, look) {
  groundShadow(g, 16.5, 13, 11, 1.8);
  const c = { meadow: ramp("#b07a42"), sand: ramp("#c98a4a"), snow: ramp("#8a5a34"), neon: ramp("#544b86"), rust: ramp("#8b919b"), harbor: ramp("#dfe6e6", 0.3, 0.5), orbit: HULLS, cave: [CAVE[1], "#75678a", "#9a8bb0"], rift: PALE }[b.name];
  const seat = { meadow: ramp("#a8703a"), sand: ramp(look ? "#3d8fa0" : "#b5482f"), snow: ramp("#c99a6a"), neon: ramp(look ? "#ff5fa2" : "#2a9f98"), rust: ramp("#a8501e"), harbor: ramp(look ? "#2f5fb3" : "#c8402e"), orbit: ramp(look ? "#f08a3c" : "#3d7bd9"), cave: HUES[look ? "violet" : "teal"], rift: HUES[look ? "sun" : "rose"] }[b.name];
  for (const x of [6, 22]) g.part((l) => { if (b.name === "sand") ball(l, x + 2, 12, 2.8, 2, seat); else if (b.name === "cave") { dome(l, x + 2, 11, 2.8, 3, seat); l.rect(x + 1, 11, 2, 3, "#d8c4ac"); } else { l.rect(x, 9, 4, 2, seat[1]); l.rect(x, 9, 4, 1, seat[2]); l.rect(x, 11, 1, 3, seat[0]); l.rect(x + 3, 11, 1, 3, seat[0]); } });
  g.part((l) => { if (b.name === "rust") { ball(l, 16, 6, 8, 3, ["#3a3f47", "#6b7079", "#aab1ba"]); l.rect(13, 8, 6, 5, "#4a4f5a"); ring(l, 16, 6, 5, 1.8, "#4a4f5a", 1); return; } l.rect(9, 6, 2, 7, c[0]); l.rect(21, 6, 2, 7, c[0]); l.rect(7, 4, 18, 4, c[2]); l.rect(7, 7, 18, 2, c[1]); l.rect(7, 8, 18, 1, c[0]); if (b.name === "cave" || b.name === "rift") l.rect(12, 9, 8, 4, c[1]); });
  const cup = (x, y, color) => { g.rect(x, y, 2, 2, color); g.px(x, y, "#ffffff"); };
  switch (b.name) {
    case "meadow": if (look) { for (let x = 7; x < 25; x += 1) for (let y = 4; y < 7; y += 1) g.px(x, y, (x >> 1) + y & 1 ? "#ffffff" : "#e2443f"); g.part((l) => ball(l, 16, 3, 3, 2, ramp("#d89a4a"))); } else { g.part((l) => { l.rect(14, 1, 4, 4, "#6fa8d8"); }); dots(g, [[14, 0], [16, 0], [17, 1]], "#ffcf4d"); } cup(10, 3, "#f6f2ea"); cup(21, 3, "#f6f2ea"); return g;
    case "sand": g.part((l) => { ball(l, 16, 3, 2.6, 2.2, ["#a8791a", "#e8b83a", "#fff1a8"]); l.rect(18, 1, 3, 1, "#e8b83a"); l.rect(15, 0, 2, 1, "#e8b83a"); }); cup(10, 4, "#c8402e"); cup(22, 4, "#c8402e"); if (look) dots(g, [[12, 5], [13, 4]], "#7a4a26", 2, 1); return g;
    case "snow": g.rect(7, 3, 7, 2, SNOW[2]); g.rect(20, 3, 5, 2, SNOW[2]); cup(15, 3, look ? "#c0392f" : "#3d6aa8"); g.px(15, 1, "#ffffff"); g.px(16, 0, "#dfe7ef"); return g;
    case "neon": g.rect(7, 4, 18, 1, look ? "#ff5fa2" : "#6ff0dc"); g.part((l) => { l.rect(13, 1, 5, 3, "#ffffff"); l.rect(13, 1, 5, 1, "#ff5fa2"); }); stroke(g, 17, 1, 20, -1, "#ffe07a"); cup(21, 2, "#ffe07a"); return halo(g, 16, 5, 11, look ? "#ff5fa2" : "#6ff0dc", 0.14);
    case "rust": cup(12, 4, "#e2443f"); cup(18, 3, "#dfe4ea"); if (look) dots(g, [[14, 6], [16, 6]], "#ffffff", 1, 1); return g;
    case "harbor": if (look) g.part((l) => { ball(l, 16, 4, 4, 1.4, ["#9ab0b8", "#c4d4d8", "#ffffff"]); l.rect(20, 3, 2, 2, "#9ab0b8"); }); else g.part((l) => { ball(l, 15, 3.4, 2.4, 1.8, ramp("#e2604d")); l.rect(18, 2, 2, 2, "#e2604d"); }); cup(10, 3, "#ffcf4d"); cup(22, 3, "#ffcf4d"); return g;
    case "orbit": g.part((l) => { ball(l, 16, 4, 3, 3, ["#6fb8dc", "#bfeaff", "#ffffff"]); }); g.rect(15, 4, 2, 2, "#4fae7a"); cup(10, 3, "#f08a3c"); cup(21, 3, "#3d7bd9"); return g;
    case "cave": candle(g, 15, 5, 0, 3); g.part((l) => { l.rect(19, 3, 4, 2, "#8a5a3a"); }); cup(10, 3, "#c98a3a"); return halo(g, 16, 2, 9, "#ffb54d", 0.22);
    default: cup(11, 3, "#ff7ac0"); g.part((l) => ball(l, 20, 1.6, 2, 1.6, look ? HUES.teal : HUES.sun)); g.part((l) => { l.rect(14, 1, 3, 3, "#ffffff"); }); dots(g, [[13, 0], [23, 3]], "#8affea"); return g;
  }
}

function letterbox(g, b, look) {
  groundShadow(g, 8.5, 13, 3.4, 1.2);
  const c = { meadow: WOODEN, sand: ramp("#d8b076"), snow: DARKWOOD, neon: ramp("#544b86"), rust: IRON, harbor: ramp("#eef2f2", 0.3, 0.5), orbit: HULLS, cave: ramp("#7a5a42"), rift: PALE }[b.name];
  g.part((l) => { l.rect(6, 6, 4, 8, c[1]); l.rect(6, 6, 1, 8, c[2]); l.rect(9, 6, 1, 8, c[0]); });
  const color = [["#c8402e", "#2f6fb3", "#4a8f38"], ["#3d8fa0", "#c8663a", "#3d8fa0"], ["#c0392f", "#3d6aa8", "#ffd873"], ["#ff5fa2", "#6ff0dc", "#ffe07a"], ["#ffcf4d", "#c96a30", "#8b919b"], ["#ffcf4d", "#c8402e", "#2f5fb3"], ["#f08a3c", "#3d7bd9", "#4fae7a"], ["#ffb54d", "#5fe0d0", "#a98be8"], ["#ff7ac0", "#ffcf4d", "#3fd6c8"]][["meadow", "sand", "snow", "neon", "rust", "harbor", "orbit", "cave", "rift"].indexOf(b.name)][look];
  const k = ramp(color);
  switch (b.name) {
    case "sand": g.part((l) => { l.rect(4, 3, 8, 8, c[1]); l.rect(4, 3, 8, 1, c[2]); dome(l, 8, 4, 4, 3.6, k); }); g.rect(6, 6, 4, 1, OUTLINE); g.px(look === 2 ? 5 : 10, 8, color); return g;
    case "snow": g.part((l) => { l.rect(4, 5, 8, 6, k[1]); l.rect(4, 5, 8, 1, k[2]); area(l, [[2, 6], [8, 0], [14, 6]], SNOW[1]); }); g.part((l) => ball(l, 8, 7.6, 1.4, 1.4, ["#20161a", "#20161a", "#20161a"])); g.rect(5, 2, 6, 1, SNOW[2]); return g;
    case "neon": g.part((l) => { l.rect(4, 1, 8, 9, c[1]); l.rect(4, 1, 8, 1, c[2]); l.rect(5, 3, 6, 4, "#1f1a3a"); }); g.rect(6, 4, 4, 1, color); g.rect(6, 6, 2, 1, color); g.rect(5, 8, 6, 1, color); return halo(g, 8, 5, 6, color, 0.2);
    case "rust": g.part((l) => { tube(l, 3, 2, 10, 7, k); l.rect(3, 4, 10, 1, k[0]); }); g.rect(5, 6, 5, 1, OUTLINE); g.px(12, 3, "#c96a30"); return g;
    case "orbit": g.part((l) => { block(l, 3, 3, 10, 7, 2, HULLS); }); g.rect(5, 6, 6, 1, OUTLINE); g.rect(3, 8, 10, 1, color); g.rect(11, 0, 1, 3, "#8f95a6"); g.px(11, 0, color); return g;
    case "cave": g.part((l) => { l.rect(3, 1, 10, 2, c[1]); }); g.part((l) => { ball(l, 8, 6.4, 3.4, 3.4, ["#a8791a", "#d9a13a", "#fff1a8"]); l.rect(4, 8, 8, 2, "#d9a13a"); }); g.rect(7, 10, 2, 1, color); g.px(5, 0, color); return halo(g, 8, 6, 5, color, 0.12);
    case "rift": g.part((l) => { ring(l, 8, 5, 5, 5, color, 1.8); }); g.part((l) => { l.rect(6, 4, 5, 3, "#ffffff"); }); g.px(8, 5, color); return halo(g, 8, 5, 6, color, 0.2);
    default: g.part((l) => { l.rect(3, 4, 10, 6, k[1]); l.rect(3, 4, 10, 1, k[2]); l.rect(4, 3, 8, 1, k[2]); l.rect(12, 5, 1, 5, k[0]); if (b.name === "harbor") l.rect(3, 7, 10, 1, "#f2f7f8"); }); g.rect(5, 6, 5, 1, OUTLINE); g.part((l) => { l.rect(13, look & 1 ? 1 : 4, 1, 4, "#ffcf4d"); }); if (look === 2) g.rect(6, 5, 3, 1, "#ffffff"); return g;
  }
}

function pot(g, b, look) {
  groundShadow(g, 8.5, 13.5, 4.6, 1.8);
  const clay = { meadow: ["#c8663a", "#d8c8a8", "#5f8aa8", "#c8663a"], sand: ["#c07a4a", "#3d8fa0", "#d8a86e", "#a3502a"], snow: ["#8a5a34", "#3d6aa8", "#a87146", "#6b7688"], neon: ["#544b86", "#3b3460", "#544b86", "#2c2749"], rust: ["#8b919b", "#a8501e", "#ffcf4d", "#6b7079"], harbor: ["#2f5fb3", "#f2f7f8", "#c8402e", "#d8b67a"], orbit: ["#d4d8e2", "#e8ebf2", "#d4d8e2", "#c3c8d4"], cave: ["#8a6a4a", "#75678a", "#b0622e", "#6a5a72"], rift: ["#f7f0ff", "#ff7ac0", "#3fd6c8", "#d8ccf4"] }[b.name][look];
  const c = ramp(clay);
  g.part((l) => { area(l, [[4, 9], [12, 9], [11, 15], [5, 15]], (x) => (x < 6 ? c[2] : x > 9 ? c[0] : c[1])); l.rect(3, 8, 10, 2, c[1]); l.rect(3, 8, 10, 1, c[2]); });
  const leaf = (color, seed = look) => g.part((l) => { ball(l, 8, 5, 5, 4, ramp(color), 0.9, seed); });
  switch (b.name) {
    case "meadow": if (look < 2) { leaf("#4a8f38"); dots(g, [[5, 4], [9, 3], [11, 6], [7, 6]], look ? "#b98be0" : "#e2443f", 2, 1); } else if (look === 2) g.part((l) => { ball(l, 8, 4, 3.4, 3.4, ramp("#3f8044"), 0.8, 2); l.rect(7, 6, 2, 3, "#7a4a26"); }); else for (const [x, h, k] of [[5, 6, "#ffcf4d"], [8, 8, "#ff9a1a"], [11, 6, "#ffcf4d"]]) { g.rect(x, 9 - h, 1, h, "#4a8f38"); g.rect(x - 1, 8 - h, 3, 2, k); } return g;
    case "sand": if (look === 1) { leaf("#8a9a5a"); dots(g, [[5, 5], [10, 4]], "#f1d28a"); } else if (look === 3) { g.rect(3, 11, 10, 1, "#f1d28a"); g.part((l) => ball(l, 8, 8, 4, 1.4, ["#e8b83a", "#e8b83a", "#fff1a8"])); } else { g.part((l) => { ball(l, 8, 5, look ? 3.4 : 2.4, 4.4, ramp("#5f9458")); if (!look) { l.rect(3, 3, 2, 3, "#5f9458"); l.rect(3, 5, 4, 1, "#5f9458"); l.rect(11, 1, 2, 4, "#5f9458"); l.rect(9, 4, 4, 1, "#5f9458"); } }); dots(g, [[7, 3], [9, 5], [7, 7]], "#f4eac0"); g.rect(7, 0, 2, 1, "#ff7a9a"); } return g;
    case "snow": if (look === 3) { g.part((l) => ball(l, 8, 6.4, 3.4, 2.8, SNOW)); return g; } g.part((l) => { for (let y = 0; y < 8; y += 1) { const w = 1 + ((y % 3) + (y >> 1)) * 0.8; l.rect(Math.round(8 - w), y, Math.round(w * 2), 1, look === 1 ? "#4a7a52" : "#355f4a"); } }); dots(g, [[8, 0], [6, 3], [9, 3], [5, 6], [10, 6]], SNOW[2], 2, 1); if (look === 2) dots(g, [[7, 2], [9, 5], [6, 5]], "#e2443f"); return g;
    case "neon": { const k = ["#6ff0dc", "#ff5fa2", "#ffe07a", "#9d7bff"][look]; for (const [x, h] of look & 1 ? [[5, 5], [8, 8], [11, 6]] : [[4, 7], [7, 5], [9, 8], [12, 4]]) { g.rect(x, 8 - h, 1, h, "#2a8f88"); g.rect(x - 1, 7 - h + 1, 2, 2, k); g.px(x, 8 - h, "#ffffff"); } g.rect(4, 11, 8, 1, k); return halo(g, 8, 4, 6, k, 0.22); }
    case "rust": if (look === 2) { g.part((l) => { stroke(l, 8, 8, 5, 2, "#8b919b"); stroke(l, 8, 8, 11, 3, "#8b919b"); ring(l, 5, 2.5, 2.4, 2.4, "#c96a30", 1); ring(l, 11.5, 3, 2, 2, "#ffcf4d", 1); }); return g; } leaf(look ? "#7a6a2a" : "#7a8a3a"); if (!look) dots(g, [[5, 4], [9, 3]], "#ffcf4d", 2, 1); return g;
    case "harbor": if (look === 3) { g.part((l) => ball(l, 8, 7, 4, 2, ramp("#c9a86c"))); return g; } leaf(["#6f9a62", "#4a8f58", "#8a9a58"][look]); dots(g, [[5, 4], [9, 3], [11, 6], [6, 7]], ["#8fa8f0", "#e2604d", "#ffffff"][look], 2, 1); return g;
    case "orbit": g.part((l) => { ball(l, 8, 5, 5, 5, ["#8fc8e0", "#cfeefa", "#ffffff"]); }); g.part((l) => { l.rect(7, 4, 1, 5, "#4fae7a"); ball(l, 8, 4, 2.6, 2, ramp(["#4fae7a", "#e08fb4", "#f08a3c", "#8b6fe0"][look])); }, { outline: "#4a7a8a" }); g.px(5, 3, "#ffffff"); g.rect(4, 12, 8, 1, look & 1 ? "#f08a3c" : "#3d7bd9"); return g;
    case "cave": if (look === 3) { for (const [x, h, d] of [[6, 7, -1], [10, 8, 1]]) g.part((l) => shard(l, x, 9, 4, h, d, HUES.teal)); return halo(g, 8, 5, 6, "#5fe0d0", 0.2); } shroom(g, { x: 8, base: 9, w: 9, h: 8, tones: [HUES.amber, HUES.violet, HUES.rose][look], glow: "#ffe0b0", sw: 2, seed: look }); return g;
    default: if (look === 0) { g.rect(7, 4, 1, 5, "#3fd6c8"); g.part((l) => ball(l, 8, 3.4, 3.4, 3, ["#d8ccf4", "#ffffff", "#ffffff"])); g.rect(8, 3, 2, 2, "#d8559e"); } else if (look === 1) { g.part((l) => { for (const [x, y] of [[4, 2], [8, 0], [12, 3]]) { stroke(l, 8, 9, x, y, "#3fd6c8", 1); ball(l, x, y + 1, 1.6, 1.6, HUES.sun); } }); } else if (look === 2) g.part((l) => { ball(l, 8, 4, 4.4, 4, ["#d8559e", "#ff7ac0", "#ffd0ea"]); }); else { dots(g, [[5, 5], [8, 2], [11, 4], [7, 6]], "#ffffff"); g.part((l) => ball(l, 8, 4.4, 2, 2, HUES.sun)); } return halo(g, 8, 4, 6, "#c8fff4", 0.16);
  }
}

const STONES = { meadow: "#a8a49c", sand: "#d8b888", snow: "#98a2b0", neon: "#4a4478", rust: "#6b5a50", harbor: "#a8b0b0", orbit: "#c3c8d4", cave: "#75678a", rift: "#d8ccf4" };
function grave(g, b, look) {
  groundShadow(g, 8.5, 13.2, 5.6, 1.8);
  const c = b.name === "rift" ? PALE : b.name === "orbit" ? HULLS : ramp(STONES[b.name]);
  const foot = (h = 2) => g.part((l) => { l.rect(3, 14 - h, 10, h, c[1]); l.rect(3, 14 - h, 10, 1, c[2]); l.rect(3, 13, 10, 1, c[0]); });
  const slabOf = (top = 3, w = 8, arch = true) => g.part((l) => { const x = 8 - w / 2; if (arch) dome(l, 8, top + w / 2, w / 2, w / 2, c); l.rect(x, top + (arch ? Math.floor(w / 2) : 0), w, 13 - top - (arch ? Math.floor(w / 2) : 0), c[1]); l.rect(x, top + (arch ? 3 : 0), 1, 13 - top - (arch ? 3 : 0), c[2]); l.rect(x + w - 1, top + (arch ? 3 : 0), 1, 13 - top - (arch ? 3 : 0), c[0]); if (!arch) l.rect(x, top, w, 1, c[2]); });
  const crossOf = (k, x = 8, top = 1) => g.part((l) => { l.rect(x - 1, top, 2, 13 - top, k[1]); l.rect(x - 4, top + 3, 8, 2, k[1]); l.rect(x - 1, top, 1, 13 - top, k[2]); l.rect(x - 4, top + 3, 8, 1, k[2]); });
  const lines = (color, y = 7) => { g.rect(6, y, 4, 1, color); g.rect(6, y + 2, 3, 1, color); };
  const blooms = (colors) => dots(g, [[4, 12], [10, 12]], colors[0], 2, 1) ?? dots(g, [[6, 13], [12, 13]], colors[1], 1, 1);
  switch (b.name) {
    case "meadow": case "harbor":
      if (look === 0) { slabOf(2); foot(); lines(c[0], 6); } else if (look === 1) { crossOf(b.name === "harbor" ? ramp("#eef2f2", 0.3, 0.5) : c); foot(3); } else if (look === 2) { slabOf(5, 10, false); foot(); lines(c[0], 7); } else if (b.name === "harbor") { g.part((l) => { l.rect(7, 2, 2, 10, "#6b7a88"); l.rect(5, 4, 6, 1, "#6b7a88"); ring(l, 8, 1.5, 1.6, 1.6, "#6b7a88", 1); stroke(l, 3, 8, 7, 11, "#6b7a88", 2); stroke(l, 12, 8, 9, 11, "#6b7a88", 2); }); foot(); } else { slabOf(2, 8); foot(); patches(g, 3, 3, 10, 11, ["#5f8a4a", "#4a7a3a"], 5, 0.5, 4); stroke(g, 6, 4, 9, 9, c[0]); }
      if (look !== 2 || b.name === "harbor") blooms(b.name === "harbor" ? ["#ffffff", "#e2604d"] : [["#e2443f", "#ffcf4d"], ["#ffffff", "#ffcf4d"], ["#e2443f", "#ffcf4d"], ["#b98be0", "#ffffff"]][look]); return g;
    case "sand": if (look === 0) { slabOf(1, 6, false); foot(3); g.part((l) => dome(l, 8, 3, 3, 2.6, ramp("#3d8fa0"))); lines(c[0], 6); } else if (look === 1) { slabOf(3, 8); foot(); g.rect(6, 6, 4, 1, "#3d8fa0"); g.rect(7, 8, 2, 2, "#3d8fa0"); } else if (look === 2) { g.part((l) => { area(l, [[3, 14], [5, 7], [11, 7], [13, 14]], (x) => (x < 6 ? c[2] : x > 9 ? c[0] : c[1])); }); g.rect(5, 10, 6, 1, "#c8663a"); } else { g.part((l) => { ball(l, 5.4, 12, 2.6, 2, c, 0.3, 1); ball(l, 10.6, 12, 2.6, 2, c, 0.3, 2); ball(l, 8, 9.4, 2.8, 2, c, 0.3, 3); ball(l, 8, 6.6, 1.8, 1.5, c); }); } return g;
    case "snow": if (look === 1) { slabOf(3); foot(); lines(c[0], 7); } else { const w = ramp(look === 2 ? "#5f4a3a" : "#8a5a34"); crossOf(w); g.part((l) => { stroke(l, 5, 9, 10, 10, w[1], 1); }); g.part((l) => area(l, [[3, 4], [8, 0], [13, 4]], (x, y) => (y < 3 ? SNOW[2] : w[0]))); foot(3); if (look === 3) { g.part((l) => { l.rect(7, 7, 3, 3, "#ffb54d"); }); halo(g, 8, 8, 6, "#ffb54d", 0.24); } } g.rect(3, 11, 5, 1, SNOW[2]); if (look === 1) g.rect(5, 2, 6, 2, SNOW[2]); flat(g, (l) => ball(l, 11, 14, 3, 1.2, SNOW), { outline: false }); return g;
    case "neon": { const k = ["#6ff0dc", "#ff5fa2", "#9d7bff", "#ffe07a"][look]; foot(3); for (let y = 1; y < 11; y += 1) g.rect(4, y, 8, 1, withAlpha(k, y % 3 === 0 ? 0.6 : 0.26)); g.rect(4, 1, 8, 1, k); g.rect(4, 1, 1, 10, k); g.rect(11, 1, 1, 10, k); if (look & 1) { g.rect(7, 3, 2, 6, "#ffffff"); g.rect(6, 4, 4, 1, "#ffffff"); } else { g.rect(6, 3, 4, 3, "#ffffff"); g.rect(5, 7, 6, 2, "#ffffff"); } g.rect(5, 12, 6, 1, k); return halo(g, 8, 6, 8, k, 0.2); }
    case "rust": if (look === 2) { slabOf(4, 8, false); foot(); lines("#ffcf4d", 6); } else { crossOf(ramp(look ? "#8b919b" : "#a8501e")); if (look !== 1) g.part((l) => { ring(l, 8, 4.5, 3.6, 3.6, look === 3 ? "#ffcf4d" : "#aab1ba", 1.6); }); foot(3); } if (look === 3) g.part((l) => { ball(l, 8, 1.8, 3, 1.8, ramp("#ffcf4d")); }); dots(g, [[4, 12], [11, 12]], "#c96a30"); return g;
    case "orbit": if (look === 1) { foot(3); g.part((l) => { ball(l, 8, 8, 3.6, 3.6, ["#8f95a6", "#f4f6fb", "#ffffff"]); ball(l, 8.6, 8.2, 2.2, 1.9, ["#2a4a6a", "#3d7bb0", "#8fe3ff"]); }); } else { slabOf(look ? 5 : 3, look === 2 ? 10 : 8, false); foot(); g.rect(5, look ? 7 : 5, 5, 1, "#3d7bd9"); g.rect(5, look ? 9 : 7, 4, 1, "#8f95a6"); if (look === 3) { g.part((l) => { l.rect(12, 0, 1, 12, "#c9cdd8"); l.rect(8, 0, 4, 3, "#f08a3c"); }); } } return g;
    case "cave": if (look === 0) { g.part((l) => { l.rect(3, 9, 10, 5, c[1]); l.rect(3, 9, 10, 1, c[2]); l.rect(3, 13, 10, 1, c[0]); }); g.part((l) => skull(l, 5, 3)); } else if (look === 1) { foot(3); for (const [x, h, d] of [[6, 8, -1], [10, 10, 1]]) g.part((l) => shard(l, x, 12, 4, h, d, HUES.violet)); halo(g, 8, 6, 7, "#a98be8", 0.18); } else if (look === 2) { slabOf(3); foot(); lines("#5fe0d0", 6); } else { g.part((l) => { ball(l, 8, 11, 5, 3, c, 0.4, 2); ball(l, 8, 7, 3.4, 2.4, c, 0.4, 3); ball(l, 8, 4, 2, 1.6, c); }); } candle(g, 12, 14, look, 3); if (look > 1) candle(g, 3, 14, 1, 2); return halo(g, 12, 10, 5, "#ffb54d", 0.22);
    default: { // the stone stays up a little, as if it were waiting
      const k = [HUES.sun, HUES.teal, HUES.rose, HUES.violet][look]; foot(); if (look & 1) g.part((l) => { area(l, [[8, 0], [12, 5], [8, 10], [4, 5]], (x, y) => (x < 8 ? (y < 5 ? "#ffffff" : "#d8ccf4") : "#8f7cc4")); }); else g.part((l) => { dome(l, 8, 4, 4, 4, PALE); l.rect(4, 4, 8, 6, "#d8ccf4"); l.rect(4, 4, 1, 6, "#ffffff"); l.rect(11, 4, 1, 6, "#8f7cc4"); }); g.rect(7, 4, 2, 2, k[1]); g.rect(5, 11, 6, 1, withAlpha(k[1], 0.8)); return halo(g, 8, 8, 7, k[1], 0.18); }
  }
}

const CRYPT = {
  meadow(g, b, look) { const st = ramp(look ? "#9a948a" : "#b0a99c"); g.part((l) => { fill(l, 5, 18, 38, 27, masonry(st, 4 + look, 8, 4)); l.rect(3, 42, 42, 4, st[1]); l.rect(3, 42, 42, 1, st[2]); }); tint(g, 36, 18, 7, 24, INK, 0.16); g.part((l) => { area(l, [[1, 20], [24, 5], [47, 20]], st[1]); area(l, [[1, 20], [24, 5], [24, 8], [7, 20]], st[2]); area(l, [[11, 18], [24, 10], [37, 18]], mix(st[1], st[0], 0.5)); }); g.part((l) => { l.rect(23, 0, 2, 7, st[2]); l.rect(21, 2, 6, 1, st[2]); }); g.part((l) => ball(l, 24, 15, 2.4, 2.4, ["#3d6aa8", "#8fb4d8", "#ffffff"])); g.part((l) => { for (const x of [7, 14, 31, 38]) { tube(l, x, 22, 4, 20, st); l.rect(x - 1, 20, 6, 2, st[2]); } }); gate(g, 19, 24, 10, 18, look ? ramp("#4f6a5a") : ramp("#5f4632")); g.part((l) => { ball(l, 21.5, 34, 1, 1, ["#ffcf4d", "#ffcf4d", "#ffcf4d"]); }); patches(g, 4, 8, 18, 34, ["#4a7a3a", "#5f9a45", "#3f6a34"], 7 + look, 0.42, 6); g.part((l) => { l.rect(17, 41, 14, 3, st[2]); }); for (const x of [10, 36]) { g.part((l) => { l.rect(x, 39, 4, 4, "#c8663a"); }); dots(g, [[x, 38], [x + 2, 37]], "#e2443f", 2, 1); } },
  sand(g, b, look) { const c = ramp("#dcbb84"); g.part((l) => { fill(l, 5, 22, 38, 23, plaster(c, 5)); l.rect(3, 41, 42, 5, c[1]); l.rect(3, 41, 42, 1, c[2]); }); tint(g, 36, 22, 7, 20, INK, 0.14); g.part((l) => { l.rect(3, 19, 42, 4, c[2]); l.rect(3, 22, 42, 1, c[0]); }); g.part((l) => { dome(l, 24, 20, 14, 15, ramp(look ? "#f0e0c0" : "#3d8fa0")); }); if (!look) for (const x of [16, 24, 32]) g.rect(x, 9 + Math.abs(x - 24) / 2, 1, 10, "#2d6f7e"); g.part((l) => { l.rect(23, 1, 2, 5, "#e8b83a"); ball(l, 24.5, 2, 2, 2, ["#a8791a", "#e8b83a", "#fff1a8"]); }); gate(g, 19, 26, 10, 16, ramp("#7a4a26")); for (const x of [8, 34]) { g.part((l) => { ball(l, x + 3, 31, 3, 3, ["#5a3a24", "#5a3a24", "#5a3a24"]); l.rect(x, 31, 6, 7, "#5a3a24"); }); for (let y = 31; y < 38; y += 2) g.rect(x + 1, y, 4, 1, c[1]); } g.rect(5, 39, 38, 1, "#3d8fa0"); },
  snow(g, b, look) { const st = ramp("#8b95a5"); g.part((l) => { fill(l, 5, 20, 38, 25, look ? boards(ramp("#6e4a34"), 4, 3, true) : masonry(st, 6, 8, 4)); l.rect(3, 42, 42, 4, st[1]); l.rect(3, 42, 42, 1, st[2]); }); tint(g, 36, 20, 7, 22, INK, 0.16); g.part((l) => { l.rect(16, 24, 16, 18, st[0]); }); gate(g, 19, 25, 10, 17, ramp("#5f4632")); g.part((l) => area(l, [[0, 23], [16, 6], [32, 6], [48, 23]], snowRoof(ramp("#5f6a78"), 8 + look, 6, 23, 0.95))); g.part((l) => { l.rect(23, 0, 2, 8, DARKWOOD[1]); l.rect(20, 2, 8, 2, DARKWOOD[1]); }); g.rect(20, 1, 8, 1, SNOW[2]); for (const x of [11, 35]) { g.part((l) => { l.rect(x, 28, 3, 5, "#ffb54d"); l.rect(x, 27, 3, 1, "#3a3f47"); }); halo(g, x + 1, 30, 8, "#ffb54d", 0.2); } dots(g, [[6, 24], [13, 24], [33, 24], [41, 24]], "#dff2fb", 1, 4); flat(g, (l) => { ball(l, 9, 46, 6, 1.8, SNOW); ball(l, 40, 46, 6, 1.8, SNOW); }, { outline: false }); },
  neon(g, b, look, frame) { const c = ramp("#4a4478"); const k = look ? "#ff5fa2" : "#6ff0dc"; g.part((l) => { block(l, 3, 14, 42, 32, 5, c); }); for (let r = 0; r < 3; r += 1) for (let i = 0; i < 5; i += 1) { if (i === 2 && r) continue; const [x, y] = [6 + i * 7.6, 22 + r * 7]; g.part((l) => l.rect(Math.round(x), y, 6, 5, "#1f1a3a")); g.rect(Math.round(x) + 1, y + 1, 4, 1, (i * 3 + r * 5 + frame) % 6 ? k : "#ffffff"); g.rect(Math.round(x) + 1, y + 3, 2, 1, mix(k, INK, 0.4)); } g.part((l) => { l.rect(19, 29, 10, 16, "#120e24"); }); g.rect(19, 29, 10, 1, k); for (let y = 30; y < 45; y += 1) g.rect(20, y, 8, 1, withAlpha(k, (y - 28) / 60)); for (let y = 0; y < 14; y += 1) { const w = 5 - Math.abs(y - 6) * 0.7; if (w > 0 && (y + frame) % 3) g.rect(Math.round(24 - w), y, Math.round(w * 2), 1, withAlpha(k, 0.7)); } halo(g, 24, 7, 12, k, 0.2); },
  rust(g, b, look) { const c = ramp("#7d4f38"); g.part((l) => { fill(l, 5, 18, 38, 27, masonry(c, 5 + look, 7, 4)); l.rect(3, 42, 42, 4, "#50545c"); l.rect(3, 42, 42, 1, "#8b919b"); }); tint(g, 36, 18, 7, 24, INK, 0.18); g.part((l) => { l.rect(2, 14, 44, 5, "#6b7079"); l.rect(2, 14, 44, 1, "#aab1ba"); for (let x = 5; x < 45; x += 6) l.px(x, 16, "#3a3f47"); }); g.part((l) => { ball(l, 24, 11, 8, 8, ["#8a4a1c", "#c96a30", "#ffb07a"]); for (let i = 0; i < 8; i += 1) { const a = (i * Math.PI) / 4; ball(l, 24 + Math.cos(a) * 8.6, 11 + Math.sin(a) * 8.6, 1.7, 1.7, ["#8a4a1c", "#c96a30", "#ffb07a"]); } ball(l, 24, 11, 3.4, 3.4, ["#1f1510", "#1f1510", "#1f1510"]); }); gate(g, 18, 24, 12, 18, ramp("#5f6a74")); g.part((l) => { ring(l, 24, 33, 3.4, 3.4, "#ffcf4d", 1.4); }); for (const x of [9, 35]) { g.part((l) => { l.rect(x, 25, 4, 5, "#ffb54d"); l.rect(x, 24, 4, 1, "#3a3f47"); }); halo(g, x + 2, 27, 8, "#ffb54d", 0.2); g.rect(x - 1, 34, 6, 1, "#b8734c"); g.rect(x - 1, 36, 5, 1, "#b8734c"); } if (look) g.part((l) => { l.rect(38, 5, 4, 12, "#50545c"); l.rect(37, 5, 6, 1, "#8b919b"); }); },
  harbor(g, b, look) { // an upturned hull keeps the rain off them
    const st = ramp("#a8b0b0"); const h = ramp(look ? "#3f6fa8" : "#b5402f"); g.part((l) => { fill(l, 5, 24, 38, 21, masonry(st, 6, 7, 4)); l.rect(3, 42, 42, 4, st[1]); l.rect(3, 42, 42, 1, st[2]); }); tint(g, 36, 24, 7, 18, INK, 0.14); g.part((l) => { for (let x = 0; x < 48; x += 1) { const k = (x + 0.5 - 24) / 24; const top = Math.round(9 + Math.abs(k) ** 2.6 * 14); for (let y = top; y < 27; y += 1) l.px(x, y, y < top + 2 ? h[2] : (y - 9) % 5 === 4 ? h[0] : y > 24 ? "#f2f7f8" : k > 0.6 ? h[0] : h[1]); } }); g.part((l) => { l.rect(6, 8, 36, 2, h[0]); }); gate(g, 19, 28, 10, 14, ramp("#5f4632")); g.part((l) => { l.rect(23, 0, 2, 9, "#4a5560"); l.rect(20, 2, 8, 1, "#4a5560"); }); for (const x of [11, 36]) { g.part((l) => { ring(l, x, 33, 3.6, 3.6, "#f2f7f8", 1.6); }); } word(g, look ? "SEA" : "1884", 24.5, 20, "#f2f7f8"); },
  orbit(g, b, look, frame) { const k = look ? "#f08a3c" : "#3d7bd9"; g.part((l) => { block(l, 3, 38, 42, 8, 3, HULLS); }); g.part((l) => { area(l, [[6, 40], [10, 16], [38, 16], [42, 40]], (x, y) => (x < 14 ? "#ffffff" : x > 35 ? "#9a9fb0" : (y & 7) === 0 ? "#aab0be" : "#d9dce6")); l.rect(10, 14, 28, 3, "#ffffff"); }); g.part((l) => { l.rect(14, 20, 20, 14, "#1a1f30"); }); for (let i = 0; i < 12; i += 1) g.px(15 + ((i * 7) % 18), 21 + ((i * 5) % 12), (i + frame) % 4 ? "#ffffff" : "#8fe3ff"); g.part((l) => ball(l, 28, 26, 3, 3, ["#1f6f8f", "#4a8fc4", "#9fd3f0"])); g.rect(18, 36, 12, 1, k); for (const [x, c] of [[9, "#f08a3c"], [39, "#3d7bd9"]]) g.part((l) => { l.rect(x, 26, 1, 14, "#c9cdd8"); l.rect(x - (x > 24 ? 0 : 4), 26, 5, 3, c); }); g.part((l) => { l.rect(22, 3, 4, 11, HULLS[1]); l.rect(22, 3, 1, 11, "#ffffff"); area(l, [[21, 5], [24, 0], [27, 5]], k); area(l, [[19, 14], [22, 9], [22, 14]], k); area(l, [[26, 14], [26, 9], [29, 14]], k); }); },
  cave(g, b, look, frame) { const st = ["#2d2637", "#75678a", "#a598bc"]; g.part((l) => area(l, [[3, 46], [4, 22], [10, 11], [20, 5], [31, 6], [41, 14], [45, 26], [45, 46]], rocky(CAVE, 9 + look, 9, 3.2, (x) => (x < 16 ? 0.25 : x > 38 ? -0.4 : 0)))); g.part((l) => { l.rect(11, 17, 26, 4, st[2]); l.rect(13, 21, 22, 24, st[1]); l.rect(13, 21, 1, 24, st[2]); l.rect(34, 21, 1, 24, st[0]); }); g.part((l) => { l.rect(17, 23, 14, 21, "#120d1a"); }); for (let y = 30; y < 44; y += 1) g.rect(18, y, 12, 1, withAlpha(look ? "#a98be8" : "#5fe0d0", (y - 28) / 50)); g.part((l) => skull(l, 21, 11)); g.part((l) => { l.rect(19, 37, 10, 6, "#8a5a3a"); l.rect(19, 37, 10, 1, "#b0784a"); l.rect(23, 38, 2, 4, "#c9a84a"); }); for (const [x, h] of [[7, 4], [10, 3], [37, 5], [40, 3]]) candle(g, x, 45, frame, h); halo(g, 9, 39, 8, "#ffb54d", 0.2); halo(g, 39, 39, 8, "#ffb54d", 0.2); for (const [x, y, h] of [[7, 24, 7], [40, 25, 8]]) g.part((l) => shard(l, x, y, 4, h, x > 20 ? 1 : -1, look ? HUES.violet : HUES.teal)); g.part((l) => { l.rect(15, 44, 18, 2, st[2]); }); },
  rift(g, b, look, frame) { const k = look ? HUES.rose : HUES.sun; const up = [0, 1, 2, 1][frame]; g.part((l) => { block(l, 3, 36, 42, 10, 4, PALE); }); for (const x of [8, 14, 32, 38]) g.rect(x, 42, 3, 1, k[1]); for (let y = 30; y < 37; y += 1) g.rect(14, y, 20, 1, withAlpha(k[1], (y - 28) / 14)); g.part((l) => { area(l, [[10, 10 - up + 2], [38, 10 - up + 2], [34, 32 - up], [14, 32 - up]], (x) => (x < 17 ? "#ffffff" : x > 31 ? "#8f7cc4" : "#d8ccf4")); l.rect(8, 9 - up + 2, 32, 3, "#ffffff"); }); g.part((l) => { l.rect(19, 17 - up, 10, 14, "#160c33"); }); dots(g, [[21, 20 - up], [26, 23 - up], [23, 27 - up], [27, 28 - up]], "#ffffff"); g.part((l) => { area(l, [[24, 0], [30, 6 - up + 2], [24, 11 - up], [18, 6 - up + 2]], (x) => (x < 24 ? k[2] : k[1])); }); halo(g, 24, 20, 20, k[1], 0.1); },
};

const each = (table) => (g, b, look, frame) => { groundShadow(g, g.w / 2 + 1, g.h - 2, g.w * 0.42, Math.max(1.6, g.h * 0.06)); table[b.name](g, b, look, frame); return g; };
const looksOf = (table) => Object.fromEntries(Object.entries(table).map(([place, list]) => [place, list.length]));
export const YARD_ART = {
  hedge: { looks: looksOf(HEDGES), joins: true, draw: (g, b, look, frame, shape) => hedge(g, b, look, Number(shape)) },
  hedgev: { looks: looksOf(HEDGES), joins: true, draw: (g, b, look, frame, shape) => hedge(g, b, look, Number(shape)) },
  fence: { looks: looksOf(FENCES), joins: true, draw: (g, b, look, frame, shape) => fence(g, b, look, Number(shape)) },
  fencev: { looks: looksOf(FENCES), joins: true, draw: (g, b, look, frame, shape) => fence(g, b, look, Number(shape)) },
  gatepost: { looks: 4, joins: true, draw: (g, b, look, frame, shape) => gatepost(g, b, look, shape) },
  shed: { looks: { meadow: 3 }, or: 2, frames: (place, look) => (place === "snow" && !look ? [0, 1, 2, 2] : place === "neon" || (place === "sand" && !look) ? 4 : 1), draw: each(SHED) },
  bed: { looks: { meadow: 4, sand: 3, snow: 2, cave: 4 }, or: 3, layer: 0.5, draw: bed },
  line: { looks: looksOf(HANGS), frames: [0, 1, 2, 0], slow: 2, draw: washing },
  kennel: { looks: 2, draw: each(KENNEL) },
  well: { looks: 2, frames: { neon: 4, orbit: 4, cave: 4, rift: 4 }, draw: each(WELL) },
  pile: { looks: 3, draw: pileOf },
  play: { looks: 2, frames: (place, look) => (place === "orbit" ? [0, 1, 2, 1] : (place === "snow" || place === "harbor") && !look ? 2 : place === "neon" || place === "rift" || (place === "cave" && look) ? 4 : [0, 1, 0, 3]), slow: 2, draw: play },
  table: { looks: 2, draw: table },
  post: { looks: 3, draw: letterbox },
  pot: { looks: 4, draw: pot },
  grave: { looks: 4, draw: grave },
  crypt: { looks: 2, frames: { neon: 4, orbit: 4, cave: 2, rift: [0, 1, 2, 1] }, slow: 2, draw: each(CRYPT) },
};
