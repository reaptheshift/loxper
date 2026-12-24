// Loxper city: the land on the map. What never moves in view 1, as an illustration of its own: the form of the land, the
// sea with its depths, hills and mountains, woods, roads, fields, and every house. Clearer than the ground seen from
// close by: at a tenth of the size only shapes and colours are left. Pure painting, no DOM.
//
//   mapLand(world, facts, { w, h, k, ox, oy })   a picture of w × h; a world px (x, y) lies at (ox + x·k, oy + y·k)

import { PROPS, SURFACE, TILE } from "./city-kit.js";
import { box, gridSurface, mix, OUTLINE } from "./world-art.js";
import { BAYER, P, blend, hash8, smooth, tones } from "./pixel-kit.js";
import { cropTint } from "./ground-looks.js";

const { GROUND, ROAD, WALK, PLAZA, PARK, WATER, LOT, ALLEY, BRIDGE, CROSSING, SITE: SLAB, EDGE, BEACH, CLIFF, HIGH, SNOWCAP, RAIL, FIELD, GARDEN, PATH } = SURFACE;

// water: from the shore to the deep. cliff: the face, its brink. peak: a mountain's shade, body, light and cap.
const LOOKS = {
  meadow: { ground: ["#77b552", "#6eac4b"], road: "#e6d2a6", paved: "#f0e3c6", park: "#5ba34a", garden: "#86c062", lot: "#b08a58", site: "#c4beb4", beach: "#f0dda6", path: "#d0a669", high: ["#8aa560", "#96b16a"], cap: ["#e3ecf5", "#f6fafd"], cliff: ["#5b5560", "#c9d29a"], rail: ["#4a3f3a", "#d9c7a4"], water: ["#c6ecf8", "#7cc0ea", "#4b98d8", "#3a80c4", "#2f6cae"], line: "#3c6a30", peak: ["#5d5a68", "#86828f", "#b7b3bd", "#ffffff"] },
  sand: { ground: ["#ebcb8e", "#e4c180"], road: "#c79c62", paved: "#f8ecc9", park: "#a3ba62", garden: "#c0b566", lot: "#cda86c", site: "#d8c8a4", beach: "#fbeec4", path: "#c99d5e", high: ["#d88f5c", "#e0a06c"], cap: ["#e8b483", "#f0c496"], cliff: ["#8f3f27", "#f0b884"], rail: ["#5a4030", "#e6cfa0"], water: ["#d6f6ee", "#86d8d2", "#48b4bd", "#2f97a6", "#25808f"], line: "#9a7440", peak: ["#a2583a", "#c97a4e", "#e6a878", "#f4c89c"] },
  snow: { ground: ["#f0f5fa", "#e6eef6"], road: "#a9b6ca", paved: "#cbd4e1", park: "#d6e6f2", garden: "#e0ebf4", lot: "#c2c6d2", site: "#b0b9c8", beach: "#cfd8e2", path: "#bccadb", high: ["#d3e0ed", "#dde8f3"], cap: ["#ffffff", "#f3f8fc"], cliff: ["#55688a", "#ffffff"], rail: ["#4f5a6c", "#dfe7f0"], water: ["#ffffff", "#c8e8f6", "#a2d5ec", "#86c2e2", "#6fb0d4"], line: "#8296b0", peak: ["#5a6c8c", "#8ea0bc", "#dbe5f0", "#ffffff"] },
  neon: { ground: ["#2a2450", "#251f48"], road: "#565ca0", paved: "#6a5caa", park: "#1f6a66", garden: "#29505f", lot: "#4f4878", site: "#525c74", beach: "#46427e", path: "#4a4384", high: ["#322c60", "#38316a"], cap: ["#443c7c", "#4c4488"], cliff: ["#120e26", "#7f6ad0"], rail: ["#ff5fae", "#3a1f58"], water: ["#8fc0ff", "#4a7ae0", "#2f58c4", "#2547a4", "#1f3a88"], line: "#131026", peak: ["#1a1536", "#2f2860", "#5a4fa0", "#8f7fe0"] },
  rust: { ground: ["#925a34", "#89522f"], road: "#38271c", paved: "#b68f66", park: "#80792f", garden: "#7f6e3c", lot: "#6f4426", site: "#949088", beach: "#9a7a54", path: "#b27a46", high: ["#a2683e", "#ac7248"], cap: ["#b8835a", "#c29066"], cliff: ["#38231a", "#cf955e"], rail: ["#1d1410", "#c2a27c"], water: ["#b4bf7c", "#84904e", "#6c7d4c", "#5a6a40", "#4b5a38"], line: "#4e2d18", peak: ["#38261e", "#5f4434", "#96705a", "#c8a084"] },
  harbor: { ground: ["#afc3ba", "#a6bbb3"], road: "#5f6c7c", paved: "#e6eae7", park: "#7fb868", garden: "#92c07a", lot: "#b8976a", site: "#b2b7bd", beach: "#eee0b6", path: "#c9ac7c", high: ["#8fb282", "#9bbd8c"], cap: ["#dbe6e6", "#eef4f4"], cliff: ["#4c5a66", "#d8e4c4"], rail: ["#3a424e", "#d2d8d8"], water: ["#c4f0f6", "#5fb4d2", "#2f8cb4", "#23759c", "#1a5f86"], line: "#6c7f79", peak: ["#4a5664", "#74828e", "#aab6bc", "#e8f0f0"] },
  orbit: { ground: ["#a8acba", "#9ea2b1"], road: "#565c6e", paved: "#e4e8ee", park: "#46a272", garden: "#5fae88", lot: "#868c9e", site: "#c0c4ce", beach: "#b8bcc8", path: "#d8dce6", high: ["#8f93a2", "#9a9eac"], cap: ["#b4b8c4", "#c0c4d0"], cliff: ["#4a4e5e", "#dfe2ea"], rail: ["#3f4454", "#d0d4de"], water: ["#c0aef6", "#6a55b4", "#4b3890", "#392a74", "#2c205e"], line: "#6d7282", peak: ["#5a5e6e", "#8a8e9c", "#c0c4ce", "#eef0f5"] },
  cave: { ground: ["#6a5c78", "#62556f"], road: "#b39572", paved: "#c4ad95", park: "#37997a", garden: "#4c7a68", lot: "#856e58", site: "#8f847c", beach: "#66717a", path: "#a68a68", high: ["#74667f", "#7d6f88"], cap: ["#8a7c96", "#9486a0"], cliff: ["#1c1626", "#8f7fa6"], rail: ["#2a2030", "#c4a888"], water: ["#9ffff0", "#3fc0c0", "#2394a0", "#1b7886", "#16636f"], line: "#15101c", peak: ["#2a2236", "#4a3f5a", "#7d6f92", "#6ff0dc"] },
  rift: { ground: ["#8656c2", "#7b4db4"], road: "#f0e9ff", paved: "#fbf6ff", park: "#2fb0aa", garden: "#4aa0b4", lot: "#b090e4", site: "#ddd2f6", beach: "#c2a2f0", path: "#ede4ff", high: ["#9a6cd4", "#a67adc"], cap: ["#c8aef0", "#d6c0f6"], cliff: ["#33205f", "#d8c4ff"], rail: ["#4a2f7c", "#ffcf4d"], water: ["#1f1248", "#1b0f42", "#170c39", "#130930", "#0f0727"], line: "#2a1858", peak: ["#5a3ca0", "#8a62d0", "#c8a8f4", "#ffffff"] },
};
const NIGHT = P("#0e1020");
const DARK = P(OUTLINE);
const [WHITE] = tones("#ffffff");
const TREES = new Set(["tree", "bigtree", "giantshroom"]);
const WATERY = (c) => c === WATER || c === BRIDGE;
const HARD = (c) => c === ROAD || c === CROSSING || c === WALK || c === PLAZA || c === SLAB || c === BRIDGE;
// Narrow things win over the wide ones beside them, or they'd break into pieces at this size.
const PULL = new Float32Array(32).fill(1);
for (const [code, much] of [[PATH, 2.3], [RAIL, 1.7], [CLIFF, 1.5], [ROAD, 1.25], [CROSSING, 1.25], [BRIDGE, 1.6]]) PULL[code] = much;
// How far the edge of what grew by itself wanders from its tiles, in tiles.
const LOOSE = new Float32Array(32).fill(0);
for (const code of [GROUND, PARK, WATER, EDGE, BEACH, CLIFF, HIGH, SNOWCAP]) LOOSE[code] = 1;

// The surface at every pixel: the four tiles around it vote.
function sample(facts, { w: W, h: H, k, ox, oy }) {
  const { w, h, code, seed } = facts;
  const cls = new Uint8Array(W * H);
  const step = 1 / (k * TILE);
  const laid = facts.biome.name === "neon" || facts.biome.name === "harbor" ? 0 : 1;
  const col = (v, max) => (v < 0 ? 0 : v > max ? max : v);
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      let u = (x + 0.5 - ox) * step - 0.5;
      let v = (y + 0.5 - oy) * step - 0.5;
      const here = code[col(Math.round(v), h - 1) * w + col(Math.round(u), w - 1)];
      if (u < -1 || v < -1 || u > w || v > h) {
        // outside the sheet only what runs on is drawn: the sea, the rock of the caves, a road, the rails
        cls[y * W + x] = here === WATER || here === ROAD || here === RAIL || (here === CLIFF && facts.biome.name === "cave") ? here : GROUND;
        continue;
      }
      if (LOOSE[here] && (laid || here !== WATER)) {
        const far = here === HIGH || here === SNOWCAP ? 2.4 : 1.1;
        u += (smooth(x, y, 5, seed + 61) - 0.5) * far;
        v += (smooth(x, y, 5, seed + 67) - 0.5) * far;
      }
      const tx = Math.floor(u);
      const ty = Math.floor(v);
      const x0 = col(tx, w - 1);
      const x1 = col(tx + 1, w - 1);
      const y0 = col(ty, h - 1) * w;
      const y1 = col(ty + 1, h - 1) * w;
      const [a, b, c, d] = [code[y0 + x0], code[y0 + x1], code[y1 + x0], code[y1 + x1]];
      if (a === b && a === c && a === d) {
        cls[y * W + x] = a;
        continue;
      }
      const fx = u - tx;
      const fy = v - ty;
      const share = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      const four = [a, b, c, d];
      let best = a;
      let most = 0;
      for (let i = 0; i < 4; i += 1) {
        let sum = 0;
        for (let j = 0; j < 4; j += 1) if (four[j] === four[i]) sum += share[j];
        sum *= PULL[four[i]];
        if (sum > most) {
          most = sum;
          best = four[i];
        }
      }
      cls[y * W + x] = best;
    }
  return cls;
}

// How deep the water is there, in tiles from the shore, soft between the tiles.
function depthAt({ w, h, depth }, u, v) {
  const tx = Math.floor(u);
  const ty = Math.floor(v);
  const at = (x, y) => depth[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)];
  const [fx, fy] = [u - tx, v - ty];
  return (at(tx, ty) * (1 - fx) + at(tx + 1, ty) * fx) * (1 - fy) + (at(tx, ty + 1) * (1 - fx) + at(tx + 1, ty + 1) * fx) * fy;
}

export function mapLand(world, facts, view) {
  const { w: W, h: H, k, ox, oy } = view;
  const name = facts.biome.name;
  const look = LOOKS[name];
  const near = k * TILE > 1.6; // the closer map: a tile is more than a pixel
  const g = gridSurface(W, H);
  const cls = sample(facts, view);
  const X = (x) => Math.round(ox + x * k);
  const Y = (y) => Math.round(oy + y * k);
  const step = 1 / (k * TILE);
  const { seed } = facts;

  // ---- colours
  const [ga, gb] = tones(...look.ground);
  const gLight = blend(ga, WHITE, name === "neon" ? 0.05 : 0.1);
  const [ha, hb] = tones(...look.high);
  const [ca, cb] = tones(...look.cap);
  const [face, brink] = tones(...look.cliff);
  const [sleeper, bed] = tones(...look.rail);
  const water = tones(...look.water);
  const fields = facts.fields.length ? facts.fields.map((field) => P(cropTint(name, field.id))) : tones(look.garden);
  const furrow = fields.map((color) => blend(color, DARK, 0.2));
  const salt = tones("#8fb58b", "#9bc094", "#abcb9f");
  const line = P(look.line);
  const [road, paved] = tones(look.road, look.paved);
  const flat = { [ROAD]: road, [CROSSING]: near ? blend(road, WHITE, 0.3) : road, [WALK]: paved, [PLAZA]: blend(paved, WHITE, 0.25), [PARK]: P(look.park), [LOT]: P(look.lot), [ALLEY]: P(mix(look.lot, look.ground[0], 0.4)), [SLAB]: P(look.site), [BEACH]: P(look.beach), [GARDEN]: P(look.garden), [PATH]: P(look.path), [BRIDGE]: P({ rift: "#c9b4ff", neon: "#7f86d0", orbit: "#c8ccd8" }[name] ?? mix(look.road, "#7a4a26", 0.5)) };
  const wild = tones(mix(look.ground[0], look.line, 0.34), mix(look.ground[1], look.line, 0.42));
  const rift = name === "rift";
  const cave = name === "cave";
  const under = tones("#6a4ab4", "#4a3090", "#33206a");
  const starry = tones("#ffffff", "#c8fff4", "#ff9ad8", "#8f7ae0");
  const nebula = tones("#3a1a5c", "#143a5a");
  const terrace = facts.terrace;
  const { w, h } = facts;

  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x;
      const c = cls[i];
      const up = y ? cls[i - W] : c;
      const left = x ? cls[i - 1] : c;
      const down = y < H - 1 ? cls[i + W] : c;
      const right = x < W - 1 ? cls[i + 1] : c;
      const q = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
      const v = smooth(x, y, near ? 38 : 18, seed + 5) + q * 0.16;
      const u = (x + 0.5 - ox) * step - 0.5;
      const t = (y + 0.5 - oy) * step - 0.5;
      let color;
      if (c === WATER) {
        const deep = depthAt(facts, u, t);
        if (rift) {
          // nothing below: the island's underside right under its edge, then stars
          let drop = 0;
          const fall = near ? 7 : 4;
          while (drop < fall && y - drop - 1 >= 0 && cls[i - (drop + 1) * W] === WATER) drop += 1;
          const land = y - drop - 1 >= 0 && drop < fall;
          const cloud = smooth(x, y, near ? 60 : 30, seed + 41) * smooth(x, y, near ? 23 : 12, seed + 43);
          color = water[Math.min(4, 1 + Math.floor(Math.max(0, deep / 4 + q)))];
          if (cloud > 0.36) color = blend(color, nebula[smooth(x, y, 70, seed + 44) > 0.5 ? 0 : 1], Math.min(0.7, (cloud - 0.36) * 3 + q * 0.12));
          if (land && drop < fall - (hash8(x, 1, seed + 45) % (fall - 1))) color = under[Math.min(2, Math.floor((drop * 3) / fall))];
          else if (hash8(x, y, seed + 46) < 3) color = starry[hash8(x, y, 5) & 3];
        } else {
          const wet = deep * 0.5 + (smooth(x, y, near ? 22 : 11, seed + 47) - 0.5) * 1.1 + q * 0.9;
          color = water[wet < 1 ? 1 : wet < 2.4 ? 2 : wet < 5 ? 3 : 4];
          if ((up !== WATER && up !== BRIDGE) || (left !== WATER && left !== BRIDGE) || (right !== WATER && right !== BRIDGE) || (down !== WATER && down !== BRIDGE)) color = water[0];
        }
      } else if (c === CLIFF && cave) {
        // the rock between the halls: a wall above a floor, a thin light rim at every other side
        color = v > 0.55 ? face : blend(face, DARK, 0.35);
        const floor = (n) => y + n < H && cls[i + n * W] !== CLIFF;
        if (floor(1)) color = blend(brink, face, 0.35);
        else if (floor(2) || (near && floor(3))) color = blend(brink, face, 0.62);
        else if (up !== CLIFF || left !== CLIFF || right !== CLIFF) color = brink;
      } else if (c === CLIFF) {
        const top = up !== CLIFF;
        const foot = down !== CLIFF;
        color = top && !(foot && !near) ? brink : foot ? blend(face, DARK, 0.4) : hash8(x >> (near ? 1 : 0), y >> 1, seed + 51) > 150 ? blend(face, brink, 0.16) : face;
      } else if (c === HIGH || c === SNOWCAP) {
        const level = terrace ? terrace[Math.max(0, Math.min(h - 1, Math.round(t))) * w + Math.max(0, Math.min(w - 1, Math.round(u)))] : 1;
        const slope = smooth(x + 2, y + 2, near ? 15 : 8, seed + 53) - smooth(x - 1, y - 1, near ? 15 : 8, seed + 53);
        color = c === HIGH ? (v > 0.5 ? hb : ha) : v > 0.42 ? ca : cb;
        color = blend(color, WHITE, Math.min(0.18, level * 0.05));
        if (slope + q * 0.16 > 0.12) color = blend(color, line, c === HIGH ? 0.16 : 0.12);
        else if (slope + q * 0.16 < -0.14) color = blend(color, WHITE, 0.14);
      } else if (c === RAIL) {
        const along = left === RAIL && right === RAIL ? x : y;
        const middle = (left === RAIL && right === RAIL ? up === RAIL && down === RAIL : left === RAIL && right === RAIL) || !near;
        color = middle ? (along % 3 ? sleeper : bed) : sleeper;
      } else if (c === FIELD) {
        const kind = facts.fieldOf[Math.max(0, Math.min(h - 1, Math.round(t))) * w + Math.max(0, Math.min(w - 1, Math.round(u)))];
        color = (y & 1 ? furrow : fields)[Math.max(0, kind)];
        if (up !== FIELD || left !== FIELD) color = blend(color, WHITE, 0.2);
      } else if (c === GROUND) {
        color = v > 0.66 ? gLight : v > 0.45 ? ga : gb;
        if (facts.paved && facts.paved[Math.max(0, Math.min(h - 1, Math.round(t))) * w + Math.max(0, Math.min(w - 1, Math.round(u)))] + v * 2 > 4.5) color = v > 0.6 ? salt[2] : v > 0.42 ? salt[1] : salt[0];
        if (!rift && hash8(x, y, seed + 55) < 9) color = blend(color, line, 0.22);
      } else if (c === EDGE) color = v > 0.5 ? wild[0] : wild[1];
      else color = flat[c] ?? ga;
      // what stands higher throws a thin shadow; everything built has a dark lower edge
      if (c !== WATER && !HARD(c) && c !== CLIFF) {
        if (up === CLIFF && !cave) color = blend(color, DARK, 0.26);
        else if (HARD(up) || up === PATH) color = blend(color, line, up === PATH ? 0.24 : name === "neon" ? 0.5 : 0.42);
        else if (WATERY(down) || WATERY(right)) color = blend(color, rift ? WHITE : line, rift ? 0.3 : 0.45);
        else if (c === PARK && down !== PARK && !HARD(down)) color = blend(color, line, 0.34);
      } else if ((c === WALK || c === PLAZA) && (down === WATER || right === WATER)) color = blend(color, DARK, 0.4);
      else if (c === ROAD && (up === WALK || up === PLAZA)) color = blend(color, DARK, 0.12);
      g.data[i] = color;
    }
  if (name === "neon") glow(g, cls, W, H);

  // ---- little pictures, from the back to the front
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : cls[y * W + x]);
  const list = [];
  // nothing grows over what has a sign
  const kept = [...(world.spots ?? []).filter(Boolean).map((spot) => [X(spot.x + spot.w / 2), Y(spot.y + spot.h / 2)]), ...(world.exits ?? []).filter((exit) => exit?.at).map((exit) => [X(exit.at.x), Y(exit.at.y)])];
  const free = (x, y, far) => !kept.some(([kx, ky]) => Math.abs(kx - x) < far && Math.abs(ky - y) < far);
  const [cw, ch] = near ? [23, 15] : [13, 9];
  for (let gy = 0; gy < H / ch; gy += 1)
    for (let gx = 0; gx < W / cw; gx += 1) {
      const a = hash8(gx, gy, seed + 77);
      const x = gx * cw + (a % cw);
      const y = gy * ch + ((a >> 3) % ch);
      const c = at(x, y);
      const size = near ? 7 + (a & 3) : 4 + (a & 1);
      if (x < X(0) || y < Y(0) || x > X(w * TILE) || y > Y(h * TILE)) continue;
      if ((c === HIGH || c === SNOWCAP) && name !== "orbit" && a > 70 && free(x, y, size + 5) && [[-size, 0], [size, 0], [0, -size], [-size + 1, -size + 2], [size - 1, -size + 2], [0, 2], [size, 2], [-size, 2]].every(([dx, dy]) => at(x + dx, y + dy) === c)) list.push([y, () => paintPeak(g, look.peak, x, y, size, c === SNOWCAP || name === "snow", name === "sand" || name === "rust")]);
      else if (c === WATER && !rift && at(x - 5, y) === WATER && at(x + 5, y) === WATER && at(x, y - 3) === WATER && at(x, y + 3) === WATER && a > 128 && name !== "snow" && name !== "orbit") {
        const crest = mix(look.water[2], look.water[0], 0.42);
        list.push([y, () => {
          g.rect(x - 2, y, 2, 1, crest);
          g.rect(x, y - 1, 2, 1, crest);
          if (a & 1) g.rect(x + 2, y, 2, 1, crest);
        }]);
      }
    }
  const cell = near ? 5 : 3;
  const stand = new Set();
  for (const p of world.props ?? []) {
    if (!p || !TREES.has(p.kind)) continue;
    const x = X(p.x + PROPS[p.kind].w / 2);
    const y = Y(p.y + PROPS[p.kind].h);
    const spot = Math.floor(y / cell) * 4096 + Math.floor(x / cell);
    if (stand.has(spot) || at(x, y) < 0 || !free(x, y, near ? 0 : 5)) continue;
    stand.add(spot);
    list.push([y, () => paintTree(g, name, x, y, hash8(x, y, 3), near, p.kind !== "tree")]);
  }
  for (const b of world.buildings ?? []) {
    if (!b) continue;
    const y = Y(b.y + b.h);
    const x = X(b.x);
    if (at(x, y) >= 0) list.push([y, () => paintHouse(g, facts.biome, x, y, Math.max(near ? 6 : 4, Math.round(b.w * k)), Math.max(near ? 7 : 5, Math.round(Math.min(b.h, 190) * k * (near ? 0.95 : 1.1))), hash8(b.seed, b.variant, 7))]);
  }
  for (const thing of world.things ?? []) {
    if (!thing || !OURS.has(thing.kind) || !(thing.w > 0)) continue;
    const y = Y(thing.y + thing.h);
    const built = !PLANS.has(thing.kind) || thing.state === "built";
    list.push([y, () => paintHall(g, X(thing.x), y, Math.max(6, Math.round(thing.w * k)), Math.max(6, Math.round(thing.h * k)), built, PLANS.has(thing.kind))]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (const [, paint] of list) paint();
  frame(g, X(0), Y(0), X(facts.w * TILE), Y(facts.h * TILE), world);
  return g;
}

// The town's own: what a project has, not what every street has.
const PLANS = new Set(["charter", "works", "vault", "cornerstone"]);
const OURS = new Set([...PLANS, "gate", "depot", "dock"]);

// Lit streets shine onto what's beside them.
function glow(g, cls, W, H) {
  const [cyan, pink] = tones("#4fd8e8", "#e85fb8");
  for (let y = 1; y < H - 1; y += 1)
    for (let x = 1; x < W - 1; x += 1) {
      const i = y * W + x;
      if (cls[i] !== GROUND && cls[i] !== EDGE) continue;
      if (cls[i - 1] === ROAD || cls[i + 1] === ROAD) g.data[i] = blend(g.data[i], cyan, 0.5);
      else if (cls[i - W] === ROAD || cls[i + W] === ROAD) g.data[i] = blend(g.data[i], pink, 0.5);
    }
}

// Outside the land's edge the map fades, and a double line runs around it, like on a printed sheet.
function frame(g, x0, y0, x1, y1, world) {
  if (x0 <= 0 && y0 <= 0 && x1 >= g.w && y1 >= g.h) return;
  for (let y = 0; y < g.h; y += 1)
    for (let x = 0; x < g.w; x += 1) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue;
      const i = y * g.w + x;
      const far = Math.max(x0 - x, x - x1 + 1, y0 - y, y - y1 + 1);
      g.data[i] = blend(g.data[i], NIGHT, far < 3 ? 0.62 : Math.min(0.9, 0.7 + far * 0.004) + ((BAYER[(y & 3) * 4 + (x & 3)] / 16) - 0.5) * 0.05);
    }
  const night = world.biome === "neon" || world.biome === "cave" || world.biome === "rift";
  box(g, x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, null, OUTLINE);
  box(g, x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6, null, night ? "#8f7fe0" : "#e8d5a4");
}

// A mountain as maps have always drawn them: lit from the left, dark on the right, snow on top. flat: a table of rock.
function paintPeak(g, colors, x, y, size, snowy, flat) {
  const [dk, md, lt, cap] = colors;
  const top = flat ? Math.ceil(size * 0.55) : 0;
  for (let i = -1; i <= size; i += 1) {
    const wide = flat ? top + Math.round(i * 0.55) : Math.round(i * 0.95);
    const yy = y - size + i;
    if (i < 0) g.rect(x - (flat ? top : 0), yy, flat ? top * 2 + 1 : 1, 1, OUTLINE);
    else {
      g.px(x - wide - 1, yy, OUTLINE);
      g.px(x + wide + 1, yy, OUTLINE);
      const ridge = x + Math.round(Math.sin(i * 1.3) * 0.8);
      for (let xx = x - wide; xx <= x + wide; xx += 1) g.px(xx, yy, xx <= ridge - 2 ? (i < size * 0.45 && (snowy || flat) ? cap : lt) : xx <= ridge ? (i < size * 0.4 && snowy ? cap : md) : dk);
    }
  }
}

function paintTree(g, name, x, y, n, near, big) {
  const tall = near ? 1 : 0;
  if (name === "snow") {
    g.rect(x - 1 - tall, y - 1, 3 + tall * 2, 1, "#3f6b60");
    g.rect(x - 1, y - 2 - tall, 3, 1 + tall, "#4f8374");
    g.rect(x, y - 4 - tall * 2, 1, 2 + tall, "#ffffff");
    if (near) g.px(x - 1, y - 3, "#ffffff");
    g.px(x, y, "#5f3f28");
    return;
  }
  if (name === "sand") {
    g.rect(x, y - 2 - tall, 1, 3 + tall, "#8a5a30");
    g.rect(x - 1 - tall, y - 3 - tall, 3 + tall * 2, 1, "#5f8f3a");
    g.px(x, y - 4 - tall, "#7fae4a");
    if (near) { g.px(x - 3, y - 3, "#4f7d32"); g.px(x + 3, y - 3, "#4f7d32"); }
    return;
  }
  const [dk, md, lt] = {
    meadow: [["#2f6d33", "#4a9440", "#86c65c"], ["#275f36", "#3c8042", "#68aa52"], ["#9c5a22", "#cf8132", "#f0b45c"]][n % 11 > 9 ? 2 : n & 1],
    neon: [["#1b5a60", "#2a8f8a", "#6ff0dc"], ["#6a2f64", "#a84a90", "#ff8ac0"]][n & 1],
    rust: ["#4c3f22", "#6f5f2e", "#948440"], harbor: ["#36704a", "#4f8f5c", "#84ba74"], orbit: ["#2f7a5a", "#4aa27a", "#bfeaff"],
    cave: [["#5a3a5c", "#a05f86", "#e09ac0"], ["#1f5f5c", "#38a094", "#8ff8e4"]][n & 1], rift: [["#8a3a80", "#c85aa8", "#ffa8dc"], ["#1f7f86", "#3fbcb4", "#a0fff0"]][n & 1],
  }[name];
  if (!near) {
    g.rect(x - 1, y - 2, 3, 2, dk);
    g.rect(x - 1, y - 3, 2, 2, md);
    g.px(x - 1, y - 3, lt);
    if (big) g.px(x, y - 4, lt);
    return;
  }
  const r = big ? 1 : 0;
  g.rect(x, y - 1, 1, 2, "#4a3426");
  g.rect(x - 2 - r, y - 4 - r, 5 + r * 2, 3 + r, dk);
  g.rect(x - 1 - r, y - 5 - r, 3 + r * 2, 1, md);
  g.rect(x - 2 - r, y - 4 - r, 3 + r, 2 + r, md);
  g.rect(x - 1 - r, y - 4 - r, 2, 1 + r, lt);
}

const ROOFS = { meadow: ["#c4523a", "#5f7d8c", "#a8703c", "#6f9058", "#cfa450", "#b0524a"], sand: ["#e8c490", "#cf6e3e", "#3da6b8", "#f4e2bc"], snow: ["#ffffff", "#f4f8fc"], neon: ["#6a5cc0", "#4a68b0", "#8a56b0"], rust: ["#b85c2e", "#6f8a80", "#7f858f", "#5f4e4c"], harbor: ["#d04632", "#3a6cc0", "#5c6876", "#b8944e", "#549474"], orbit: ["#f6f8fc", "#ece6d8", "#e2e8f2"], cave: ["#d0a878", "#b0805a", "#9a86a8"], rift: ["#ff7ac0", "#3fd6c8", "#ffcf4d"] };
const WALLS = { meadow: ["#f0e2c4", "#e9d3a0"], sand: ["#ecd3a4", "#f0dcb8"], snow: ["#8a5a34", "#7a4a30"], neon: ["#3a3268", "#33406c"], rust: ["#a8623e", "#8f4f33"], harbor: ["#f0ece0", "#c8402f", "#e0b23f", "#4a80b5"], orbit: ["#c9cdd8", "#bcc2d0"], cave: ["#ecd2ae", "#d8b890"], rift: ["#f7f0ff", "#d8c8f5"] };

function paintHouse(g, b, x, foot, w, h, n) {
  const { name } = b;
  const y = foot - h;
  const roofH = Math.max(2, Math.round(h * 0.45));
  const roof = ROOFS[name][n % ROOFS[name].length];
  const wall = WALLS[name][(n >> 3) % WALLS[name].length];
  const light = name === "neon" ? ["#ffe07a", "#ff7fb8", "#6ff0dc"][n % 3] : "#ffe07a";
  box(g, x - 1, y - 1, w + 2, h + 2, null, name === "neon" ? "#0e0b1e" : OUTLINE);
  g.rect(x, y, w, h, wall);
  g.rect(x, y, w, roofH, roof);
  g.rect(x, y, w, 1, mix(roof, "#ffffff", 0.4));
  if (h > 6) g.rect(x, y + roofH, w, 1, mix(wall, OUTLINE, 0.35));
  if (name === "sand" && n % 3 === 1 && w > 5) {
    g.rect(x + (w >> 1) - 1, y - 2, 3, 2, roof);
    g.px(x + (w >> 1), y - 3, "#ffcf4d");
  }
  if (w < 6) {
    g.px(x + 1, foot - 2, name === "neon" || name === "cave" ? light : mix(wall, OUTLINE, 0.55));
    if (name === "neon") g.px(x + w - 1, foot - 1, light);
    return;
  }
  for (let yy = y + roofH + 2; yy < foot - 1; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 3) g.rect(xx, yy, 1, 1, hash8(xx, yy, n) > 90 ? light : mix(wall, OUTLINE, 0.5));
  g.rect(x + (w >> 1), foot - 2, 1, 2, name === "neon" ? light : "#5a341a");
}

// The Gate, the archive, the depot: gold roofs, so they're found at once. Not written yet: only their outline.
function paintHall(g, x, foot, w, h, built, big) {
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
