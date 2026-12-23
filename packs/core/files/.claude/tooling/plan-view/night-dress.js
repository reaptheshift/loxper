// Loxper city: what street furniture, yards and sights put on for the night: lanterns under a stall's awning, torches at a
// gate, a lit screen, a mushroom that glows. Runs after a picture is painted (city-props.js). Pure painting, no DOM.
//
//   DRESS[kind](g, { b, place, look, frame, night, beat })     night: paint too; otherwise only say where the lights are
//
// What's said without night also goes out by day (city-lights.js); what's painted only at night isn't there by day at all.

import { mix, withAlpha } from "./world-art.js";
import { ball, hexOf } from "./pixel-kit.js";
import { halo, lightAt, pane, shineAt } from "./city-lights.js";
import { flame } from "./sight-art.js";

/** The colour of a lantern in every place. */
export const LANTERN = { meadow: "#ffd873", sand: "#ffc25a", snow: "#ffd873", neon: "#ff5fa2", rust: "#ffb54d", harbor: "#ffe07a", orbit: "#9fe8ff", cave: "#ffb54d", rift: "#8affea" };

// A small lantern that hangs with its top at x, y.
export function hang(g, x, y, color, { r = 8, amount = 0.3 } = {}) {
  g.part((l) => { l.rect(x - 1, y + 1, 3, 4, color); l.rect(x, y, 1, 1, "#6b4a2a"); });
  g.rect(x, y + 2, 1, 2, mix(color, "#ffffff", 0.7));
  halo(g, x + 0.5, y + 3, r, color, amount);
}
// A lamp no bigger than a point: a warning light, a bulb on a wire.
const point = (g, x, y, color, r = 6, amount = 0.34) => { g.rect(x, y, 2, 2, color); g.px(x, y, mix(color, "#ffffff", 0.6)); halo(g, x + 1, y + 1, r, color, amount); };
// A window that is only lit at night: what was dark glass in x, y, w, h fills with light.
const lit = (g, x, y, w, h, color) => {
  for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) {
    const value = g.data[j * g.w + i];
    if (value >>> 24 && Math.max(value & 255, (value >> 8) & 255) < 235) g.px(i, j, j < y + h * 0.4 ? mix(color, "#ffffff", 0.25) : color);
  }
  pane(g, x, y, w, h, color);
};
const torch = (g, x, y, beat, size = 0.8) => { g.part((l) => l.rect(x - 1, y, 2, 7, "#6b4a2a")); flame(g, x, y - 1, beat, size); };
// A light on the ground that shines up at something.
const uplight = (g, x, y, color, high = 26) => {
  g.rect(x - 1, y, 3, 2, color);
  for (let k = 0; k < high; k += 1) { const w = 1 + k * 0.28; const a = 0.26 * (1 - k / high); for (let i = Math.round(x - w); i <= x + w; i += 1) { const at = (y - 1 - k) * g.w + i; if (y - 1 - k >= 0 && i >= 0 && i < g.w && g.data[at] >>> 24 > 200) g.px(i, y - 1 - k, withAlpha(color, Math.round(a * 20) / 20)); } }
  halo(g, x + 0.5, y, 7, color, 0.24);
};
// Dots of light on dark water, and the water lit from below.
const inWater = (g, spots, color) => { for (const [x, y] of spots) { g.rect(x, y, 2, 1, mix(color, "#ffffff", 0.6)); halo(g, x + 1, y + 0.5, 6, color, 0.3); } };
const vivid = (g, color, k = 0.55, power = 0.4, least = 70) => shineAt(g, 0, 0, g.w, g.h, color, { vivid: least, k, power });

// The strongest colour of a picture: what grows on the other side or in the caves shines in its own.
function colorOf(g) {
  let best = [0, "#8affea"];
  for (let i = 0; i < g.data.length; i += 7) {
    const v = g.data[i];
    if (v >>> 24 < 250) continue;
    const c = [v & 255, (v >> 8) & 255, (v >> 16) & 255];
    const n = Math.max(...c) - Math.min(...c) + Math.max(...c) * 0.4;
    if (n > best[0]) best = [n, hexOf(v)];
  }
  return best[1].slice(0, 7);
}
const grown = (k, power) => (g, { place, night }) => { if ((place === "cave" || place === "rift") && night) vivid(g, colorOf(g), k, power); };

export const FLAMES = new Set(["keep", "smallpyramid", "sphinx", "columns", "landmark", "crypt", "menhir", "grave", "oldhouse", "scarecrow"]);

export const DRESS = {
  tree: grown(0.6, 0.34),
  bigtree: grown(0.6, 0.4),
  bush: grown(0.6, 0.22),
  flowers: grown(0.8, 0.2),
  planter: grown(0.6, 0.2),
  crates: (g, o) => { if (o.place === "rift") grown(0.5, 0.16)(g, o); },
  orecart: grown(0.6, 0.2),
  giantshroom: grown(0.75, 0.6),
  glowshroom: grown(0.9, 0.5),
  bigcrystal: grown(0.9, 0.6),
  floater: grown(0.7, 0.5),
  eye: grown(0.8, 0.5),
  tendril: grown(0.7, 0.3),
  lamp(g, { place, look, night }) { // the city's are tubes, not lamps: they say nothing by themselves
    if (place !== "neon") return;
    const c = look & 1 ? "#ff5fa2" : "#6ff0dc";
    lightAt(g, 10, 5, 8, c, 0.34);
    if (night) shineAt(g, 6, 7, 1, 19, c, { k: 0.85, power: 0 });
  },
  statue(g, { b, place, night }) {
    if (!night || place === "neon" || place === "cave" || place === "rift") return;
    for (const x of [7, 25]) uplight(g, x, 36, LANTERN[b.name]);
  },
  stall(g, { place, look, night }) {
    if (!night || place === "neon") return;
    const c = LANTERN[place];
    shineAt(g, 5, 16, 38, 11, c, { k: place === "cave" ? 0.35 : 0.62, power: 0 });
    const other = { sand: "#6fd6c8", rift: "#ff9ad0", harbor: "#ff9a6a" }[place] ?? c;
    for (const [x, y, k] of [[4, 13, 0], [24, 13, 1], [43, 13, 0]]) hang(g, x, y, (k + look) & 1 ? other : c, { r: 9 });
  },
  fountain(g, { place, night }) {
    if (place === "rust") return shineAt(g, 6, 30, 52, 26, "#ff9a1a", { vivid: 110, k: 0.95, power: 0.8 });
    if (!night || ["neon", "cave", "rift"].includes(place)) return undefined;
    const c = { meadow: "#8fe3ff", sand: "#7ff0dc", snow: "#cfe8ff", harbor: "#8fe3ff", orbit: "#b9a4ff" }[place];
    shineAt(g, 8, 28, 48, 22, c, { vivid: 40, k: 0.4, power: 0.6 });
    return inWater(g, [[14, 38], [24, 43], [38, 43], [48, 38], [30, 21]], c);
  },
  billboard(g, { place, night }) {
    if (!night) return;
    if (place === "cave") { shineAt(g, 0, 44, 64, 11, "#5fe0d0", { vivid: 80, k: 0.9, power: 0.3 }); return; }
    const glass = place === "orbit" || place === "neon" || place === "rift";
    shineAt(g, 5, 6, 54, 30, glass ? "#8fe3ff" : LANTERN[place], { k: glass ? 0.85 : 0.62, power: 0.4 });
    if (!glass) for (const x of [12, 32, 52]) halo(g, x + 0.5, 3, 8, LANTERN[place], 0.3);
  },
  landmark(g, { place, look, frame, night, beat }) {
    switch (place) {
      case "meadow": for (const [x, y] of [[32, 53], [41, 61], [25, 65]]) pane(g, x, y, 7, 7, "#ffe07a"); if (night) hang(g, 41, 76, LANTERN.meadow); break;
      case "sand": if (night) { for (const x of [28, 32, 36]) lit(g, x, 23, 2, 6, "#ffc25a"); for (const [x, y] of [[28, 44], [34, 47], [29, 51], [36, 44]]) lit(g, x, y, 2, 3, "#ffc25a"); halo(g, 33, 26, 12, "#ffc25a", 0.34); for (const x of [19, 44]) lit(g, x + 1, 83, 2, 5, "#ffc25a"); hang(g, 25, 80, "#ffc25a"); hang(g, 41, 80, "#ffc25a"); } break;
      case "snow": if (night) { point(g, 31, 16, "#ff5a4a"); hang(g, 32, 83, LANTERN.snow, { r: 10 }); shineAt(g, 26, 57, 14, 11, "#ffd873", { k: 0.5, power: 0 }); } break;
      case "neon": shineAt(g, 12, 80, 42, 8, "#6ff0dc", { vivid: 60, k: 1, power: 0.5 }); break;
      case "rust": shineAt(g, 28, 81, 11, 14, "#ff9a1a", { vivid: 90, k: 1, power: 0.7 }); if (night) { point(g, 25, 25, "#ff5a4a"); point(g, 41, 25, "#ff5a4a"); halo(g, 33, 88, 13, "#ff9a1a", 0.22 + (beat & 1) * 0.06); } break;
      case "harbor": pane(g, 24, 19, 14, 9, "#fff1a8"); if (night) { halo(g, 32, 23, 16, "#fff1a8", 0.4); lit(g, 32, 47, 3, 5, "#ffe07a"); hang(g, 48, 77, LANTERN.harbor); } break;
      case "orbit": if (night) { point(g, 34, 62, look ? "#ffb06a" : "#8fe3ff", 7); if (frame & 2) point(g, 31, 5, "#ff5a4a", 7, 0.5); for (const [x, y] of [[16, 85], [24, 89], [33, 90], [41, 89], [48, 85]]) { g.rect(x, y, 4, 1, "#c8f4ff"); halo(g, x + 2, y, 5, look ? "#f08a3c" : "#5aa8ff", 0.3); } } break;
      case "cave": if (!look && night) shineAt(g, 0, 84, 64, 10, "#5fe0d0", { vivid: 90, k: 0.9, power: 0.4 }); break;
      default: if (night) vivid(g, look ? "#5fe6d8" : "#ff8ad8", 0.75, 0.5);
    }
  },
  boat(g, { place, look, night }) {
    if (place === "neon") return shineAt(g, 6, 2, 52, 28, "#ff5fa2", { vivid: 90, k: 1, power: 0.4 });
    if (!night || place === "snow") return undefined;
    if (place === "harbor") { lit(g, 36, 18, 4, 4, "#ffe07a"); lit(g, 42, 18, 4, 4, "#ffe07a"); point(g, 23, 4, "#ffffff", 4); return point(g, 57, 24, "#7aff9a", 4); }
    if (place === "rust") { lit(g, 51, 18, 4, 4, "#ff9a1a"); return halo(g, 53, 20, 9, "#ff9a1a", 0.3); }
    if (place === "orbit") return shineAt(g, 26, 12, 24, 16, "#8fe3ff", { k: 0.7, power: 0.4 });
    if (place === "cave") return undefined;
    if (place === "rift") return vivid(g, look === 1 ? "#ff8ad8" : "#8affea", 0.5, 0.4, 24);
    return hang(g, 8, 18, LANTERN[place], { r: 9 });
  },
  shed(g, { place, look, night }) {
    if (place === "rift") return night ? vivid(g, colorOf(g), 0.55, 0.34) : undefined;
    if (!night || ["neon", "cave", "rust"].includes(place) || (place === "sand" && !look)) return undefined;
    if (place === "orbit") return look ? point(g, 15, 9, "#8fe3ff") : lit(g, 17, 16, 4, 5, "#9fe8ff");
    return hang(g, { meadow: 4, sand: 16, snow: 3, harbor: look ? 14 : 13 }[place], { meadow: 14, sand: 13, snow: 13, harbor: look ? 14 : 6 }[place], LANTERN[place], { r: 7 });
  },
  well(g, { place, look, night }) {
    if (!night || place === "neon") return undefined;
    if (place === "cave" || place === "rift") return vivid(g, colorOf(g), 0.8, 0.4);
    if (place === "orbit") return shineAt(g, 8, 4, 16, 17, "#8fe3ff", { k: 0.6, power: 0.3 });
    return place === "meadow" || place === "snow" ? hang(g, look & 1 ? 23 : 9, 12, LANTERN[place], { r: 7, amount: 0.26 }) : undefined;
  },
  // every second look only: a street of them would be a runway
  gatepost(g, { place, look, night }) {
    if (!night || !(look & 1) || ["snow", "neon", "orbit", "cave", "rift"].includes(place)) return;
    g.rect(7, 4, 2, 2, LANTERN[place]);
    halo(g, 8, 5, 5, LANTERN[place], 0.3);
  },
  table(g, { place, look, night }) {
    if (!night || look & 1 || place === "neon") return;
    const c = place === "rift" ? "#ffcf4d" : place === "orbit" ? "#9fe8ff" : "#ffd873";
    g.part((l) => l.rect(10, 3, 1, 3, "#fff6dc"));
    g.rect(10, 1, 1, 2, c);
    halo(g, 10.5, 2, 7, c, 0.3);
  },
  // a candle that somebody lit
  grave(g, { place, look, night, beat }) {
    if (!night || ["neon", "rift", "orbit"].includes(place) || look % 3 !== 1) return;
    const c = place === "cave" ? "#8affc8" : "#ff6a4a";
    g.part((l) => l.rect(2, 11, 2, 3, c));
    g.px(2 + (beat & 1), 10, "#fff1a8");
    halo(g, 3, 12, 5, c, 0.28 + (beat & 1) * 0.06);
  },
  crypt(g, { place, night, beat }) {
    if (!night || !["meadow", "sand", "harbor", "orbit"].includes(place)) return;
    if (place === "orbit") { shineAt(g, 15, 17, 24, 15, "#8fe3ff", { k: 0.9, power: 0.4 }); return; }
    const [y, xs] = { meadow: [24, [14, 33]], sand: [23, [15, 32]], harbor: [23, [18, 30]] }[place];
    for (const x of xs) hang(g, x, y, LANTERN[place], { r: 7, amount: 0.24 + (beat & 1) * 0.05 });
  },
  barn(g, { night }) { if (night) { lit(g, 44, 60, 14, 24, "#c98a3a"); hang(g, 39, 52, LANTERN.meadow, { r: 10 }); hang(g, 76, 52, LANTERN.meadow, { r: 10 }); } },
  chapel(g, { place, night }) { if (night) { if (place === "meadow") { for (const x of [27, 33, 39]) lit(g, x, 29, 4, 9, "#ffd873"); shineAt(g, 28, 58, 11, 10, "#8fc4ff", { k: 0.95, power: 0.2 }); } hang(g, 27, 72, LANTERN[place]); hang(g, 40, 72, LANTERN[place]); } },
  idol(g, { place, look, night }) { if (night && place === "cave") shineAt(g, 12, 30, 34, 9, look ? "#ffb54d" : "#5fe0d0", { vivid: 90, k: 1, power: 0.4 }); },
  menhir(g, { night, beat }) { if (night) shineAt(g, 5, 8, 9, 14, "#7affc8", { k: 0.3 + (beat & 1) * 0.08, power: 0.34 }); },
  scarecrow(g, { night, beat }) { if (night && beat !== 2) { g.px(14, 9, "#ffcf4d"); g.px(17, 9, "#ffcf4d"); halo(g, 16, 9, 4, "#ffcf4d", 0.2); } },
  // nobody lives there any more
  oldhouse(g, { night, beat }) { if (night) { lit(g, 48, 34, 9, 10, ["#8a4a1c", "#a85a20", "#8a4a1c", "#6b3a1a"][beat & 3]); halo(g, 52, 39, 9, "#ff9a1a", 0.12 + (beat & 1) * 0.08); } },
  keep(g, { night, beat }) { if (night) { for (const [x, y] of [[26, 38], [34, 60], [24, 82]]) lit(g, x, y, 4, 9, "#ffb54d"); for (const x of [57, 78, 97]) shineAt(g, x, 53, 8, 15, "#ffd873", { k: 0.6, power: 0 }); torch(g, 68, 92, beat, 1); torch(g, 104, 92, beat + 2, 1); } },
  watermill(g, { night }) { if (night) hang(g, 58, 60, LANTERN.meadow, { r: 10 }); },
  treehouse(g, { night }) { if (night) for (const [x, y, c] of [[14, 50, "#ffd873"], [24, 53, "#ff9a6a"], [46, 53, "#8fe3a8"], [54, 50, "#ffd873"]]) hang(g, x, y, c, { r: 7 }); },
  smallpyramid(g, { look, night, beat }) { if (night && look < 3) for (const x of [32, 52]) torch(g, look === 2 ? x - 26 : x, 55, beat + x, 0.7); },
  sphinx(g, { night, beat }) { if (night) { for (const x of [8, 66]) { g.part((l) => ball(l, x, 70, 4.4, 2.6, ["#5a3a24", "#8a5a34", "#b07a42"])); flame(g, x, 67, beat + x, 1.2); } for (let y = 12; y < 52; y += 1) for (let x = 28; x < 68; x += 1) if (g.data[y * g.w + x] >>> 24 > 250) g.px(x, y, withAlpha("#ff9a1a", y > 36 ? 0.2 : 0.1)); shineAt(g, 28, 4, 40, 50, "#ffb54d", { k: 0.35, power: 0 }); } },
  obelisk(g, { night }) { if (night) { shineAt(g, 11, 0, 11, 9, "#ffcf6b", { k: 0.95, vivid: 60, power: 0 }); uplight(g, 6, 73, LANTERN.sand, 40); uplight(g, 25, 73, LANTERN.sand, 40); } },
  columns(g, { night, beat }) { if (night) { flame(g, 58, 22, beat, 1.2); flame(g, 102, 16, beat + 1, 1); } },
  pylon(g, { night }) { if (night) point(g, 15, 9, "#ff5a4a", 7, 0.44); },
  icefall(g, { night }) { if (night) shineAt(g, 26, 10, 44, 74, "#8fd8ff", { k: 0.42, power: 0.5 }); },
  monastery(g, { night }) { if (night) { for (const x of [93, 99, 105]) lit(g, x, 32, 4, 10, "#ffd873"); halo(g, 98, 78, 9, "#ffd873", 0.24); pane(g, 66, 74, 76, 16, "#ffd873"); lit(g, 144, 45, 13, 13, "#c98a3a"); } },
  lighthouse(g, { night }) { shineAt(g, 17, 12, 14, 14, "#ffe9a0", { k: 1, vivid: 0, power: 0 }); if (night) { halo(g, 24, 19, 15, "#fff1b8", 0.4); lit(g, 23, 44, 4, 6, "#ffe07a"); hang(g, 17, 98, LANTERN.harbor, { r: 8 }); } },
  oldtrain(g, { look, night }) { if (night && !look) { lit(g, 85, 11, 14, 9, "#ffb54d"); halo(g, 9, 13, 12, "#ffe07a", 0.4); g.rect(7, 11, 4, 4, "#fff1a8"); } },
  pitwheel(g, { night }) { if (night) { point(g, 40, 0, "#ff5a4a", 7, 0.5); pane(g, 20, 87, 18, 3, "#ffcf4d"); hang(g, 62, 84, LANTERN.rust); } },
  tanks(g, { place, night }) { if (night) { point(g, 25, 5, "#ff5a4a"); hang(g, 44, 46, LANTERN[place], { r: 10 }); shineAt(g, 49, 34, 22, 10, "#ffcf4d", { k: 0.5, power: 0 }); } },
  gantry(g, { place, night }) { if (night) { lit(g, 27, 32, 10, 5, "#ffe07a"); point(g, 63, 0, "#ff5a4a", 7, 0.5); for (const x of [12, 112]) { g.rect(x, 29, 4, 2, "#fff6dc"); halo(g, x + 2, 32, 12, LANTERN[place], 0.36); } g.rect(58, 34, 6, 2, "#fff6dc"); halo(g, 61, 38, 14, "#fff6dc", 0.3); } },
  digger(g, { night }) { if (night) { lit(g, 72, 51, 13, 9, "#ffe07a"); hang(g, 96, 78, LANTERN.rust, { r: 10 }); } },
  scrapheap(g, { place, frame, night }) { if (night && place === "rust") for (let i = 0; i < 4; i += 1) g.px(24 + ((i * 11 + frame * 5) % 22), 16 + ((i * 7 + frame * 3) % 16), "#ffb54d"); },
  containers(g, { night }) { if (night) { halo(g, 77, 14, 12, "#fff1a8", 0.4); g.rect(75, 12, 4, 3, "#fff6dc"); } },
  drydock(g, { night }) { if (night) { for (let i = 0; i < 7; i += 1) lit(g, 71 + i * 10, 45, 5, 4, "#ffe07a"); for (const x of [100, 107, 114, 121]) lit(g, x, 9, 5, 6, "#ffe07a"); point(g, 63, 5, "#ffffff", 8); for (const x of [22, 88, 158]) { g.rect(x, 88, 4, 3, "#fff6dc"); halo(g, x + 2, 90, 12, LANTERN.harbor, 0.4); } } },
  buoy(g, { frame, night }) { if (night && !(frame & 1)) { g.rect(10, 1, 3, 3, "#ff8a7a"); halo(g, 11, 4, 9, "#ff5a4a", 0.5); } },
  bigdish(g, { frame, night }) { if (night) { if (frame & 1) point(g, 31, 10, "#ff5a4a", 9, 0.5); for (const x of [30, 44, 58]) { g.rect(x, 89, 3, 2, "#ffcf8a"); halo(g, x + 1, 90, 6, "#f08a3c", 0.34); } } },
  greenhouse(g, { night }) { shineAt(g, 8, 6, 82, 44, "#ff9ae0", { k: night ? 0.85 : 0.6, power: 0.7 }); },
  solar(g, { night }) { if (night) point(g, 4, 5, "#7dd3fc", 5); },
  monolith(g, { place, night }) { if (night && place === "orbit") shineAt(g, 6, 4, 20, 68, "#8fa8ff", { k: 0.5, power: 0.3 }); },
  oldrover(g, { frame, night }) { if (night && !frame) point(g, 28, 2, "#7aff9a", 5); },
  crashed(g, { night }) { if (night) shineAt(g, 17, 28, 24, 16, "#8fe3ff", { vivid: 90, k: 0.4, power: 0 }); },
  wallgraves(g, { night }) { if (night) shineAt(g, 0, 40, 96, 22, "#5fe0d0", { vivid: 80, k: 0.9, power: 0.4 }); },
  arch(g, { place, night }) { if (night && place === "rift") shineAt(g, 28, 18, 58, 66, "#ff8ad8", { k: 0.85, power: 0.6 }); },
  mirror(g, { night }) { if (night) shineAt(g, 5, 4, 22, 32, "#bfe6ff", { k: 0.95, power: 0.5 }); },
  clockface(g, { night }) { if (night) { shineAt(g, 12, 6, 40, 42, "#e6dcff", { k: 0.8, power: 0.6 }); halo(g, 32, 26, 27, "#e6dcff", 0.16); } },
  door(g, { night }) { if (night) shineAt(g, 6, 5, 12, 41, "#ffe0a0", { k: 0.9, power: 0.6 }); },
};
