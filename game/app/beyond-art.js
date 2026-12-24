// Loxper city: the street furniture of the two places that follow their own rules: the town under the mountain and the
// other side. Trees and rocks: tree-art.js; hedges and fences: yard-art.js. Pure painting, no DOM.
//
//   BEYOND[place][kind] = { looks, frames, slow, flips, layer, draw(g, b, look, frame) }     city-props.js makes the drawables

import { mix, OUTLINE, withAlpha } from "./world-art.js";
import { halo } from "./city-lights.js";
import { IRON, STEEL, ball, block, groundShadow, hash8, poly, ramp, ring, smooth, stroke, tube } from "./pixel-kit.js";
import { CAVE, HUES, area, backWord, candle, cat, dome, drum, fill, gate, glass, masonry, patches, rocky, shard, shroom, skull, word } from "./sight-art.js";

const PALE = ["#8f7cc4", "#d8ccf4", "#ffffff"];
const STONES = [CAVE[1], "#75678a", "#9a8bb0"];
const PROP = ramp("#8a6242"); // the timber that holds the roof up
const glint = (g, x, y, color = "#ffffff") => { g.rect(x - 1, y, 3, 1, color); g.rect(x, y - 1, 1, 3, color); };
const lantern = (g, x, y, color = "#ffb54d", reach = 7) => { g.part((l) => { l.rect(x, y, 5, 6, color); l.rect(x, y, 5, 1, IRON[1]); l.rect(x, y + 5, 5, 1, IRON[1]); l.rect(x + 1, y - 1, 3, 1, IRON[2]); l.rect(x + 2, y + 1, 1, 3, "#fff6dc"); }); halo(g, x + 2.5, y + 3, reach, color, 0.24); };
const wheelOf = (l, x, y, r, hub = "#9aa1ad") => { ball(l, x, y, r, r, ["#2b2b36", "#3a3a48", "#6b7079"]); ball(l, x, y, r * 0.42, r * 0.42, ramp(hub)); };
const waves = (g, color, frame) => { for (let i = 0; i < 3; i += 1) { g.rect(4 + i * 4 + frame, 36 + i, 16 - i * 2, 1, color); g.rect(36 - i * 2 - frame, 36 + i, 20 - i * 3, 1, color); } };

// A box and what's in it, for one crate and for a stack.
function caveBox(g, look, x, y, w, h) {
  const top = Math.max(3, Math.round(h * 0.28));
  const n = look % 3;
  const c = [ramp("#a8432f"), PROP, ramp("#7a6a5a")][n];
  g.part((l) => {
    block(l, x, y, w, h, top, c);
    for (let i = x + 4; i < x + w - 1; i += 4) l.rect(i, y + top, 1, h - top - 1, c[0]);
    l.rect(x, y + top + 1, w, 2, c[2]);
    l.rect(x, y + h - 3, w, 1, c[2]);
  });
  if (n === 0) { g.rect(x + 1, y + top + 2, w - 2, 7, "#f1e0c4"); word(g, "TNT", x + w / 2 + 0.5, y + top + 3, "#8f2f22"); }
  if (n === 1) for (const [dx, tall, hue] of [[3, 6, HUES.teal], [w - 5, 5, HUES.violet], [w / 2, 7, HUES.teal]]) g.part((l) => shard(l, x + dx, y + top, 4, tall - 1, dx > w / 2 ? 1 : -1, hue));
  if (n === 2) { g.part((l) => { l.rect(x + w / 2 - 3, y + top + 3, 5, 4, "#d8a05a"); }); g.rect(x + w / 2 - 2, y + top + 4, 3, 1, "#7a4a26"); }
  return g;
}
function riftBox(g, look, x, y, w, h) {
  const n = look % 3;
  const c = [HUES.rose, PALE, HUES.teal][n];
  const top = Math.max(3, Math.round(h * 0.3));
  g.part((l) => { block(l, x, y, w, h, top, c); l.rect(x + 1, y + 1, w - 2, 1, mix(c[2], "#ffffff", 0.6)); });
  const [cx, cy] = [Math.round(x + w / 2), Math.round(y + top + (h - top) / 2)];
  if (n === 0) { g.rect(cx - 2, cy - 1, 4, 2, "#ffcf4d"); g.rect(cx - 1, cy - 2, 2, 4, "#ffcf4d"); g.rect(cx - 1, cy - 1, 2, 2, "#ffffff"); }
  if (n === 1) { g.part((l) => ball(l, cx, cy, 3, 2.2, ["#ffffff", "#ffffff", "#ffffff"])); g.rect(cx - 1, cy - 1, 2, 2, "#d8559e"); }
  if (n === 2) for (let i = 0; i < 5; i += 1) g.px(x + 2 + ((i * 5) % (w - 4)), y + top + 2 + ((i * 3) % Math.max(1, h - top - 4)), i & 1 ? "#ffcf4d" : "#ffffff");
  return g;
}

// ---------------------------------------------------------------- under the mountain

const cave = {
  bush: { looks: 5, draw(g, b, look) {
    groundShadow(g, 8, 13, 6.5, 2.4);
    if (look === 1 || look === 4) { // a fern that never saw green
      const c = look === 1 ? ["#6a7a68", "#a8c0a0", "#e0f0d0"] : ["#5a4a80", "#9a88c0", "#dcd0f4"];
      return g.part((l) => { for (const [ex, ey] of [[1, 7], [15, 7], [3, 3], [13, 3], [8, 1], [1, 12], [15, 12]]) { stroke(l, 8, 13, (8 + ex) / 2, ey + 1, c[ex < 8 ? 2 : 1], 2); stroke(l, (8 + ex) / 2, ey + 1, ex, ey + 2, c[ex < 8 ? 2 : 0], 2); } ball(l, 8, 12, 4, 2, c); });
    }
    if (look === 3) { for (const [x, w, h, t] of [[5, 7, 9, 0], [11, 8, 11, 1], [8, 6, 5, 2], [3, 4, 4, 1], [13, 4, 4, 0]]) shroom(g, { x, base: 14, w, h, tones: [HUES.teal, HUES.violet, HUES.rose][t], sw: 2, glow: "#d8fff6", seed: x }); return halo(g, 8, 6, 8, "#5fe0d0", 0.14); }
    const c = look ? ["#4a3a6a", "#7a62a8", "#b8a0e0"] : ["#1f5a50", "#2f8a78", "#6fd8b8"];
    g.part((l) => { ball(l, 5, 10, 3.6, 3.6, c, 0.8, look); ball(l, 11, 10, 3.6, 3.6, c, 0.8, look + 3); ball(l, 8, 8, 4.8, 4.6, c, 0.8, look + 5); });
    for (const [x, y] of [[4, 8], [8, 5], [11, 9], [7, 11], [13, 11]]) g.px(x, y, look ? "#ffd0ff" : "#c8fff0");
    return halo(g, 8, 8, 8, c[2], 0.14);
  } },
  flowers: { looks: 4, layer: 0.5, draw(g, b, look) {
    if (look === 0) { for (const [x, y, w] of [[3, 8, 4], [8, 6, 4], [13, 9, 4], [11, 14, 4], [5, 14, 5]]) shroom(g, { x, base: y, w, h: 4, tones: HUES.teal, sw: 1 }); return halo(g, 8, 9, 8, "#5fe0d0", 0.14); }
    if (look === 3) { for (const [x, y, h] of [[3, 9, 5], [7, 7, 6], [12, 10, 5], [9, 14, 5]]) g.part((l) => shard(l, x, y, 3, h, x & 1 ? 1 : -1, x > 8 ? HUES.violet : HUES.teal)); return g; }
    for (const [x, y] of [[3, 10], [6, 6], [10, 9], [13, 5], [8, 13], [13, 12]]) {
      g.rect(x, y, 1, 3, look === 1 ? "#4a7a70" : "#8a7a9a");
      if (look === 1) { g.rect(x - 1, y - 2, 3, 2, "#7fb0ff"); g.px(x - 1, y, "#5f8ae0"); g.px(x + 1, y, "#5f8ae0"); g.px(x, y - 2, "#dff0ff"); } else { g.rect(x - 1, y - 1, 3, 1, "#ffd28a"); g.rect(x, y - 2, 1, 3, "#ffd28a"); g.px(x, y - 1, "#ffffff"); }
      halo(g, x + 0.5, y - 0.5, 3, look === 1 ? "#7fb0ff" : "#ffd28a", 0.2);
    }
    return g;
  } },
  lamp: { looks: 3, flips: 1, frames: (_, look) => (look === 2 ? 2 : 1), slow: 1.5, draw(g, b, look, frame) {
    groundShadow(g, 8, 29.5, 4, 1.8);
    if (look === 0) { g.part((l) => { tube(l, 6, 3, 4, 27, PROP); l.rect(5, 28, 6, 2, PROP[0]); l.rect(6, 3, 9, 2, PROP[1]); l.rect(6, 3, 9, 1, PROP[2]); stroke(l, 9, 9, 12, 5, PROP[1], 1); }); g.rect(13, 5, 1, 2, "#aab1ba"); lantern(g, 11, 8); return g; }
    if (look === 1) { g.part((l) => { tube(l, 7, 13, 2, 17, IRON); l.rect(5, 28, 6, 2, IRON[1]); stroke(l, 8, 15, 4, 11, IRON[1], 1); stroke(l, 8, 15, 11, 11, IRON[0], 1); }); g.part((l) => shard(l, 8, 14, 6, 12, 0, HUES.teal)); return halo(g, 8, 8, 8, "#5fe0d0", 0.26); }
    g.part((l) => { for (let y = 12; y < 30; y += 1) { const r = 1.8 + ((y - 12) / 18) ** 2 * 1.6; l.rect(Math.round(8 - r), y, Math.round(r * 2), 1, y % 4 ? CAVE[3] : CAVE[2]); l.px(Math.round(8 - r), y, CAVE[4]); } l.rect(4, 11, 8, 2, CAVE[4]); });
    for (const [x, h] of [[4, 3], [7, 5], [10, 2]]) candle(g, x, 11, frame + x, h);
    return halo(g, 8, 6, 8, "#ffb54d", 0.26);
  } },
  bench: { looks: 3, flips: 1, draw(g, b, look) {
    groundShadow(g, 12, 13.5, 11, 2.4);
    if (look === 0) { g.part((l) => { block(l, 1, 6, 22, 5, 3, STONES); l.rect(3, 11, 4, 3, STONES[0]); l.rect(17, 11, 4, 3, STONES[0]); }); g.part((l) => { l.rect(6, 5, 9, 5, "#a8432f"); l.rect(6, 5, 9, 1, "#d8785a"); }); for (let x = 7; x < 15; x += 2) g.px(x, 10, "#f1d28a"); return g; }
    if (look === 1) { g.part((l) => { l.rect(3, 10, 2, 4, PROP[0]); l.rect(19, 10, 2, 4, PROP[0]); l.rect(1, 8, 22, 3, PROP[1]); l.rect(1, 8, 22, 1, PROP[2]); l.rect(1, 3, 22, 2, PROP[1]); l.rect(1, 3, 22, 1, PROP[2]); l.rect(3, 3, 2, 6, PROP[0]); l.rect(19, 3, 2, 6, PROP[0]); }); return g; }
    for (const x of [4, 12, 20]) shroom(g, { x, base: 14, w: 9, h: 8, tones: x === 12 ? ["#6a4a2a", "#a87a48", "#dcb47a"] : ["#7a2f3a", "#b5485a", "#e88a8a"], sw: 4, seed: x, flatCap: 0.4 });
    return g;
  } },
  bin: { looks: 2, draw(g, b, look) {
    groundShadow(g, 8, 13.5, 5.5, 2);
    if (look) { const c = ramp("#a86a4a"); g.part((l) => { ball(l, 8, 9.6, 4.6, 4.8, c); l.rect(5, 12, 6, 2, c[0]); l.rect(5, 4, 6, 2, c[2]); l.rect(7, 2, 2, 2, c[1]); }); g.rect(4, 8, 8, 1, "#5fe0d0"); return g; }
    g.part((l) => { area(l, [[3, 5], [13, 5], [12, 14], [4, 14]], (x) => (x < 5 ? IRON[2] : x > 10 ? IRON[0] : IRON[1])); l.rect(3, 5, 10, 1, "#aab1ba"); }); g.part((l) => ball(l, 8, 5, 4, 2.4, ["#17141c", "#34303a", "#6d6878"], 1.4, 3)); stroke(g, 3, 5, 8, 1, "#8b919b"); stroke(g, 8, 1, 12, 5, "#8b919b"); g.rect(4, 9, 8, 1, IRON[0]); return g;
  } },
  crate: { looks: 3, draw(g, b, look) { groundShadow(g, 8.5, 13.5, 7, 2); return caveBox(g, look, 1, look === 1 ? 4 : 1, 14, look === 1 ? 11 : 14); } },
  crates: { looks: 3, flips: 1, draw(g, b, look) { groundShadow(g, 17, 28.5, 15, 3); caveBox(g, look + 2, 1, 14, 15, 16); caveBox(g, look, 16, 13, 15, 17); caveBox(g, look + 1, 8 - look * 2, 5, 15, 11); return g; } },
  barrel: { looks: 3, draw(g, b, look) {
    groundShadow(g, 8.5, 13.5, 6, 2);
    const c = [PROP, ramp("#a8432f"), ramp("#6a5a72")][look];
    g.part((l) => { tube(l, 3, 3, 10, 12, c); l.rect(2, 6, 12, 5, c[1]); l.rect(2, 6, 2, 5, c[2]); l.rect(12, 6, 2, 5, c[0]); for (const y of [5, 11]) l.rect(2, y, 12, 1, "#4a4f5a"); l.rect(4, 2, 8, 2, look === 2 ? "#5fe0d0" : c[2]); });
    if (look === 0) { shroom(g, { x: 10, base: 4, w: 5, h: 4, tones: HUES.teal, sw: 1 }); shroom(g, { x: 5, base: 3, w: 4, h: 3, tones: HUES.violet, sw: 1 }); }
    if (look === 1) { g.part((l) => skull(l, 5, 6)); stroke(g, 8, 2, 11, 0, "#d8c09a"); g.px(12, 0, "#ffcf4d"); }
    if (look === 2) { g.rect(5, 2, 3, 1, "#d8fff6"); halo(g, 8, 3, 6, "#5fe0d0", 0.2); g.rect(4, 12, 1, 2, "#5fe0d0"); }
    return g;
  } },
  hydrant: { looks: 2, draw(g, b, look) {
    groundShadow(g, 8, 13.5, 4.5, 1.8);
    if (look) { g.part((l) => { l.rect(5, 4, 6, 10, STONES[1]); l.rect(5, 4, 6, 1, STONES[2]); l.rect(5, 4, 1, 10, STONES[2]); l.rect(10, 4, 1, 10, STONES[0]); dome(l, 8, 5, 3, 3, STONES); }); g.part((l) => l.rect(7, 7, 3, 2, "#c9a84a")); g.rect(8, 9, 1, 4, "#8fe8f0"); g.rect(6, 13, 4, 1, "#5fb0c8"); return g; }
    g.part((l) => { tube(l, 6, 5, 4, 9, ramp("#b0622e")); l.rect(5, 12, 6, 2, IRON[1]); l.rect(4, 3, 8, 2, IRON[1]); l.rect(4, 3, 8, 1, IRON[2]); ring(l, 8, 8, 3, 3, "#ffcf4d", 1); }); g.rect(3, 1, 1, 3, "#8b919b"); g.rect(2, 1, 3, 1, "#c8402e"); return g;
  } },
  planter: { looks: 3, draw(g, b, look) {
    groundShadow(g, 16, 13.5, 15, 2.2);
    if (look === 1) for (const [x, h, d, n] of [[5, 7, -1, 0], [11, 9, 0, 1], [17, 7, 1, 0], [23, 9, -1, 1], [28, 6, 1, 0]]) g.part((l) => shard(l, x, 11, 5, h, d, n ? HUES.violet : HUES.teal));
    else for (const [i, x] of [4, 10, 16, 22, 28].entries()) shroom(g, { x, base: 11, w: 7 - (i & 1), h: 8 + (hash8(i, look, 3) % 3), tones: look ? [HUES.rose, HUES.amber][i & 1] : [HUES.teal, HUES.violet][i & 1], sw: 2, seed: i, glow: "#e8fff8" });
    halo(g, 16, 6, 13, ["#5fe0d0", "#a98be8", "#ffb54d"][look], 0.1);
    return g.part((l) => { l.rect(1, 8, 30, 2, STONES[2]); fill(l, 1, 10, 30, 5, masonry(STONES, 6 + look, 7, 3)); l.rect(1, 14, 30, 1, STONES[0]); });
  } },
  bollard: { looks: 2, draw(g, b, look) {
    groundShadow(g, 8, 13, 3.6, 1.6);
    if (look) { g.part((l) => { tube(l, 6, 4, 4, 9, IRON); l.rect(5, 3, 6, 2, IRON[2]); }); g.rect(6, 7, 4, 1, "#ffb54d"); return g; }
    g.part((l) => { for (let y = 3; y < 13; y += 1) { const r = 0.8 + ((y - 3) / 10) * 1.8; l.rect(Math.round(8 - r), y, Math.max(1, Math.round(r * 2)), 1, y % 3 ? CAVE[3] : CAVE[2]); l.px(Math.round(8 - r), y, CAVE[4]); } }); g.rect(7, 2, 2, 2, "#8affea"); return halo(g, 8, 3, 5, "#5fe0d0", 0.26);
  } },
  stall: { looks: 3, draw(g, b, look) { // a counter of stone under the hat of a mushroom
    const cap = [["#7a2f3a", "#b5485a", "#e88a8a"], ["#2a5f78", "#3f8fa0", "#8fd8d8"], ["#6a4a2a", "#b0803f", "#e8c080"]][look];
    groundShadow(g, 25, 36.5, 22, 3);
    g.part((l) => { for (const x of [4, 40]) { l.rect(x, 12, 4, 24, "#d8c4ac"); l.rect(x, 12, 1, 24, "#fff4dc"); l.rect(x + 3, 12, 1, 24, "#a8927e"); } l.rect(8, 15, 32, 8, "#1a1422"); });
    for (let i = 0; i < 5; i += 1) { const x = 11 + i * 6; g.rect(x, 15, 1, 2, "#8a7a6a"); if (look === 0) g.part((l) => ball(l, x + 0.5, 19, 1.8, 2, ramp(["#e0b48a", "#c0563a", "#f1e0c4"][i % 3]))); else if (look === 1) g.part((l) => shard(l, x, 21, 3, 5, 0, [HUES.teal, HUES.violet, HUES.amber][i % 3])); else g.rect(x - 1, 17, 3, 3 + (i & 1), ["#aab1ba", "#c96a30", "#8b919b"][i % 3]); }
    g.part((l) => { l.rect(2, 22, 44, 5, STONES[2]); fill(l, 2, 27, 44, 11, masonry(STONES, 4 + look, 9, 4)); l.rect(2, 37, 44, 1, STONES[0]); });
    for (let i = 0; i < 3; i += 1) { const x = 5 + i * 14; g.part((l) => l.rect(x, 22, 11, 4, "#5f4632")); for (let k = 0; k < 4; k += 1) { if (look === 1) g.part((l) => shard(l, x + 2 + k * 2.4, 25, 2, 4, 0, [HUES.teal, HUES.violet, HUES.rose][i])); else g.part((l) => ball(l, x + 1.6 + k * 2.6, 23, 1.6, 1.4, ramp([["#e0b48a", "#c0563a", "#d8a05a"], [], ["#8b919b", "#c96a30", "#ffcf4d"]][look][i]))); } }
    g.part((l) => { ball(l, 24, 13, 23, 3, ["#a8927e", "#ffe8d0", "#ffe8d0"]); dome(l, 24, 13, 23.5, 12, cap); }); for (const [x, y, w] of [[12, 7, 4], [22, 3, 3], [31, 6, 5], [18, 9, 2], [38, 10, 3]]) g.rect(x, y, w, 2, "#fff0dc");
    lantern(g, 9, 28, "#ffb54d", 9); g.part((l) => l.rect(21, 29, 22, 7, "#5f4632")); word(g, ["SOUP", "GEMS", "NAILS"][look], 32.5, 30, "#ffe0a0"); return halo(g, 24, 16, 18, cap[2], 0.08);
  } },
  fountain: { looks: 1, frames: 4, slow: 1.4, draw(g, b, look, frame) { // the spring the town was built around
    groundShadow(g, 34, 56, 29, 4);
    const st = STONES;
    g.part((l) => { drum(l, 32, 43, 28, 11, 6, st, st[2]); }); g.part((l) => { ball(l, 32, 43, 24, 8.6, ["#1f6f7a", "#2f98a0", "#5fe0d0"]); });
    for (let i = 0; i < 9; i += 1) g.rect(12 + ((i * 11 + frame * 2) % 38), 39 + ((i * 5) % 10), 4, 1, i % 3 ? "#8ff0e4" : "#d8fff6");
    for (const [x, y, w, h, d, n] of [[24, 44, 9, 25, -5, 1], [41, 44, 9, 22, 5, 1], [32, 47, 13, 42, 0, 0], [18, 45, 6, 12, -3, 0], [47, 45, 6, 11, 3, 0], [37, 48, 7, 15, 2, 1]]) g.part((l) => shard(l, x, y, w, h, d, n ? HUES.violet : HUES.teal));
    ring(g, 32, 46, 16 + frame, 5 + frame * 0.5, withAlpha("#d8fff6", 0.6 - frame * 0.13), 1);
    halo(g, 32, 28, 28, "#5fe0d0", 0.1 + (frame & 1) * 0.02); const [gx, gy] = [[29, 18], [34, 30], [24, 30], [41, 32]][frame]; glint(g, gx, gy);
    for (const [x, h] of [[8, 4], [12, 3], [50, 3], [54, 5]]) candle(g, x, 51 + (x > 10 && x < 52 ? 2 : 0), frame, h);
    for (let x = 8; x < 58; x += 7) g.rect(x, 53 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 32) / 28) ** 2)) * 4), 3, 1, st[0]);
    return g;
  } },
  statue: { looks: 2, draw(g, b, look) {
    groundShadow(g, 18, 44, 12, 2.6);
    g.part((l) => { block(l, 4, 32, 24, 14, 4, STONES); l.rect(6, 38, 20, 5, STONES[0]); }); word(g, look ? "MOLE" : "1ST", 16.5, 38, "#ffd28a");
    const c = ramp(look ? "#6a6078" : "#c98a3a");
    if (look) { // the mole that found the way
      g.part((l) => { ball(l, 16, 23, 9, 11, c); ball(l, 16, 13, 7, 6.6, c); l.rect(8, 30, 6, 3, c[0]); l.rect(18, 30, 6, 3, c[0]); }); g.part((l) => { ball(l, 16, 15, 3, 2, ["#d8859a", "#ffb0c0", "#ffd8e0"]); }); g.rect(12, 11, 2, 1, OUTLINE); g.rect(19, 11, 2, 1, OUTLINE); g.part((l) => { area(l, [[6, 9], [8, 4], [24, 4], [26, 9]], "#ffcf4d"); l.rect(14, 2, 4, 4, "#fff6dc"); }); halo(g, 16, 4, 7, "#ffe07a", 0.24); g.part((l) => { for (const x of [7, 21]) { ball(l, x + 2, 23, 3, 2.4, ["#d8859a", "#ffb0c0", "#ffd8e0"]); } }); g.part((l) => shard(l, 16, 28, 6, 10, 0, HUES.teal)); return g;
    }
    g.part((l) => { l.rect(11, 24, 4, 9, c[1]); l.rect(17, 24, 4, 9, c[0]); area(l, [[9, 13], [23, 13], [22, 25], [10, 25]], (x) => (x < 13 ? c[2] : x > 19 ? c[0] : c[1])); ball(l, 16, 9, 4, 4.4, c); l.rect(11, 5, 10, 2, c[2]); ball(l, 16, 5, 4, 3, c); });
    g.part((l) => { stroke(l, 22, 15, 26, 20, c[0], 3); stroke(l, 25, 31, 27, 10, "#a87a48", 2); stroke(l, 22, 11, 31, 8, "#aab1ba", 2); }); g.part((l) => stroke(l, 10, 15, 5, 11, c[2], 3)); lantern(g, 2, 3, "#ffcf6a", 9); return g;
  } },
  billboard: { looks: 3, draw(g, b, look) {
    groundShadow(g, 33, 53, 28, 2);
    g.part((l) => { for (const x of [6, 54]) { tube(l, x, 6, 4, 47, PROP); l.rect(x - 1, 50, 6, 4, PROP[0]); } l.rect(3, 4, 58, 4, PROP[1]); l.rect(3, 4, 58, 1, PROP[2]); });
    for (const x of [16, 46]) for (let y = 8; y < 14; y += 2) g.rect(x + ((y >> 1) & 1), y, 2, 2, "#8b919b");
    g.part((l) => { area(l, [[11, 14], [53, 13], [54, 39], [12, 41]], masonry([STONES[0], "#6a5c7e", STONES[1]], 3 + look, 14, 9)); }); g.part((l) => { area(l, [[14, 17], [50, 16], [51, 36], [15, 38]], "#2a2236"); }, { outline: STONES[2] });
    const [one, two, c] = [["DEEP", "MARKET", "#ffd28a"], ["MIND", "YOUR HEAD", "#ff9a8a"], ["ECHO", "CONCERT", "#8ff0e4"]][look];
    word(g, one, 33, 20, c); word(g, two, look === 1 ? 33 : 33, 28, mix(c, "#ffffff", 0.3));
    if (look === 1) g.part((l) => { area(l, [[22, 40], [25, 50], [28, 40]], CAVE[3]); });
    lantern(g, 1, 10, "#ffb54d", 9); lantern(g, 58, 10, "#ffb54d", 9); shroom(g, { x: 14, base: 54, w: 7, h: 8, tones: HUES.teal, sw: 2, glow: "#d8fff6" }); shroom(g, { x: 49, base: 54, w: 6, h: 6, tones: HUES.violet, sw: 2 }); return g;
  } },
  landmark: { looks: 2, frames: 6, slow: 2, draw(g, b, look, frame) {
    groundShadow(g, 34, 91, 26, 3.4);
    if (look === 0) { // a pillar that holds up the mountain, and the people who live in it
      const half = (y) => 11 + Math.abs((y - 44) / 48) ** 1.7 * 13 + smooth(y, 3, 7, 4) * 3;
      g.part((l) => { for (let y = 1; y < 94; y += 1) { const r = Math.min(24, half(y)); for (let x = Math.round(32 - r); x < Math.round(32 + r); x += 1) l.px(x, y, rocky(CAVE, 11, 8, 3.2, (i) => (i < 32 - r * 0.45 ? 0.4 : i > 32 + r * 0.45 ? -0.5 : 0))(x, y)); } });
      for (let i = 0; i < 22; i += 1) { const y = 88 - i * 3.4; const k = Math.sin(i * 0.52); if (Math.cos(i * 0.52) > -0.25) { const x = 32 + k * (half(y) - 1); g.part((l) => { l.rect(x - 3, y, 7, 2, PROP[2]); l.rect(x - 3, y + 2, 7, 1, PROP[0]); }); } }
      for (const [i, [x, y]] of [[28, 20], [36, 31], [25, 40], [34, 52], [24, 62], [40, 66], [30, 10]].entries()) { const on = (i + frame) % 6 !== 0; glass(g, x, y, 4, 5, on ? "#ffbf5f" : "#5a4a50", "#3d2e28", false); if (on) halo(g, x + 2, y + 2, 6, "#ffb54d", 0.2); }
      gate(g, 27, 77, 10, 16, ramp("#b0622e")); g.part((l) => { l.rect(24, 74, 16, 3, PROP[1]); }); lantern(g, 41, 77); lantern(g, 18, 77);
      for (const [x, y, w] of [[13, 94, 9], [52, 94, 8], [47, 94, 5]]) shroom(g, { x, base: y, w, h: w + 1, tones: w > 7 ? HUES.teal : HUES.violet, sw: 2, glow: "#d8fff6" });
      return g;
    }
    // the lamp of the underworld: one crystal, as tall as a church
    const c = HUES.teal; const p = [0, 0.03, 0.06, 0.08, 0.06, 0.03][frame];
    halo(g, 32, 38, 32, c[1], 0.12 + p);
    g.part((l) => { shard(l, 21, 70, 11, 34, -7, HUES.violet); }); g.part((l) => { shard(l, 44, 70, 11, 30, 7, HUES.violet); }); g.part((l) => { shard(l, 32, 74, 23, 71, 0, c); }); g.part((l) => shard(l, 40, 74, 9, 19, 3, c)); g.part((l) => shard(l, 24, 75, 8, 15, -3, HUES.rose));
    g.part((l) => { drum(l, 32, 75, 24, 7, 12, STONES, STONES[2]); }); for (const [x, y, w, h, d, n] of [[22, 77, 7, 14, -2, 0], [42, 77, 7, 12, 2, 1], [32, 79, 9, 17, 0, 1]]) g.part((l) => shard(l, x, y, w, h, d, n ? c : HUES.violet));
    for (let i = 0; i < 7; i += 1) { const x = 12 + i * 6.6; const y = 85 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 32) / 24) ** 2)) * 5); g.rect(Math.round(x), y, 3, 1, (i + frame) % 3 ? "#5fe0d0" : "#ffffff"); }
    for (let i = 0; i < 6; i += 1) { const y = 70 - ((i * 17 + frame * 3) % 66); g.rect(8 + ((i * 19) % 50), y, 1, 1, "#d8fff6"); } glint(g, [28, 32, 36, 30, 34, 27][frame], [16, 28, 40, 52, 22, 36][frame]); return g;
  } },
  boat: { looks: 3, frames: 2, slow: 2, flips: 1, layer: 0.5, draw(g, b, look, frame) { // it knows the way
    const y = 25 + frame; waves(g, withAlpha("#8ff0e4", 0.6), frame);
    const c = [ramp("#5f4636"), ramp("#3f5a6a"), ramp("#6a3f4a")][look];
    g.part((l) => { area(l, [[2, y - 6], [7, y], [56, y], [62, y - 8], [59, y + 5], [52, y + 9], [11, y + 9], [5, y + 4]], (x, j) => (j < y + 2 ? c[2] : j > y + 6 ? c[0] : (j - y) % 3 === 0 ? c[0] : c[1])); });
    g.part((l) => { for (const x of [18, 32, 46]) l.rect(x, y - 2, 5, 3, PROP[1]); }); g.part((l) => { stroke(l, 58, y - 4, 58, y - 17, PROP[1], 2); stroke(l, 58, y - 17, 53, y - 17, PROP[1], 1); }); lantern(g, 50, y - 16, ["#ffb54d", "#5fe0d0", "#a98be8"][look], 11);
    g.part((l) => stroke(l, 10, 2 + frame, 14, y + 1, "#a07850", 1)); if (look === 0) g.part((l) => { l.rect(24, y - 7, 7, 6, "#8a6a4a"); l.rect(24, y - 7, 7, 2, "#c09a6a"); }); if (look === 1) for (const x of [25, 29, 34]) g.part((l) => shard(l, x, y - 1, 5, 9, x > 28 ? 1 : -1, HUES.teal)); if (look === 2) { g.part((l) => { ball(l, 30, y - 4, 6, 4, ramp("#8a5a7a")); }); g.rect(26, y - 5, 9, 1, "#d8a0c0"); }
    halo(g, 53, 34, 9, "#ffb54d", 0.12); return g;
  } },
  parked: { looks: 3, flips: 1, words: 1, draw(g, b, look, frame, back) {
    groundShadow(g, 24, 28.5, 22, 2.6);
    if (look === 1) { // a snail that carries the shopping; it isn't in a hurry
      const s = ["#6a3f5a", "#a8628a", "#e0a0c0"]; const f = ramp("#b8a878"); g.part((l) => { area(l, [[2, 30], [5, 25], [32, 24], [38, 14], [42, 13], [45, 17], [44, 24], [46, 30]], (x, y) => (y > 27 ? f[0] : y < 18 || y < 26 ? f[2] : f[1])); stroke(l, 41, 14, 40, 7, f[1], 1); stroke(l, 43, 14, 46, 8, f[1], 1); }); g.part((l) => { ball(l, 40, 6.6, 1.6, 1.6, ["#fff6dc", "#fff6dc", "#ffffff"]); ball(l, 46, 7.6, 1.6, 1.6, ["#fff6dc", "#fff6dc", "#ffffff"]); });
      g.rect(42, 20, 2, 1, OUTLINE); g.part((l) => ball(l, 20, 16, 14, 11.6, s)); for (const [r, d] of [[10.6, 0], [6.6, 1.2], [3, 2.2]]) ring(g, 20 + d, 16.6 + d * 0.6, r, r * 0.84, s[0], 1.4); g.part((l) => { l.rect(12, 3, 9, 5, "#8a6a4a"); l.rect(12, 3, 9, 2, "#c09a6a"); }); lantern(g, 24, 3, "#ffb54d", 7); return g;
    }
    if (look === 2) { // the crawler that dug the high street
      const c = ramp("#d89a2a"); g.part((l) => { l.rect(3, 21, 30, 9, "#2b2b36"); for (let x = 5; x < 32; x += 5) ball(l, x + 1, 25.5, 2.2, 2.6, STEEL); l.rect(3, 21, 30, 1, "#6b7079"); }); g.part((l) => { l.rect(4, 11, 26, 10, c[1]); l.rect(4, 11, 26, 2, c[2]); l.rect(4, 19, 26, 2, c[0]); l.rect(8, 4, 13, 8, c[1]); l.rect(8, 4, 13, 1, c[2]); }); g.rect(10, 6, 9, 5, "#5a4a50"); g.rect(10, 6, 4, 2, "#c4a8a0"); g.part((l) => { area(l, [[31, 12], [46, 20], [31, 28]], (x, y) => ((x + y) % 5 < 2 ? STEEL[0] : y < 18 ? STEEL[2] : STEEL[1])); l.rect(29, 11, 3, 18, "#6b7079"); }); g.part((l) => { l.rect(24, 1, 2, 10, IRON[1]); }); lantern(g, 26, 5, "#ffe07a", 8); for (let x = 5; x < 29; x += 6) g.rect(x, 16, 3, 1, OUTLINE); return g;
    }
    g.part((l) => { for (const x of [5, 35]) l.rect(x, 29, 9, 1, "#8b919b"); area(l, [[2, 10], [46, 10], [41, 25], [7, 25]], (x, y) => (y < 12 ? IRON[2] : x < 9 ? IRON[2] : x > 38 ? IRON[0] : (x - 2) % 9 === 0 ? IRON[0] : IRON[1])); }); g.part((l) => { ball(l, 13, 9, 7, 5, CAVE.slice(2, 5), 1, 3); ball(l, 24, 7, 8, 5.4, CAVE.slice(2, 5), 1, 4); ball(l, 36, 9, 7, 5, CAVE.slice(2, 5), 1, 5); }); for (const [x, y, h, n] of [[14, 8, 7, 0], [25, 5, 5, 1], [34, 8, 7, 0]]) g.part((l) => shard(l, x, y, 4, h - 1, x > 20 ? 1 : -1, n ? HUES.amber : HUES.teal)); g.part((l) => { l.rect(1, 11, 46, 3, IRON[1]); l.rect(1, 11, 46, 1, IRON[2]); }); g.rect(19, 17, 10, 6, "#ffcf4d"); (back ? backWord : word)(g, "12", 24, 18, OUTLINE); for (const x of [13, 35]) g.part((l) => wheelOf(l, x + 0.5, 25.5, 4.4)); return patches(g, 4, 14, 40, 10, ["#a8501e", "#8a4a26"], 4, 0.26, 4);
  } },
};

// ---------------------------------------------------------------- the other side

const FOLD = [0, 1, 2, 1];
const rift = {
  bush: { looks: 5, draw(g, b, look) {
    groundShadow(g, 8, 13, 6.5, 2.4);
    if (look === 0 || look === 3) { const c = look ? HUES.teal : HUES.rose; return g.part((l) => { for (const [ex, ey] of [[2, 9], [4, 4], [8, 1], [12, 4], [14, 9], [6, 6], [10, 6]]) { stroke(l, 8, 13, ex, ey, c[ex < 8 ? 1 : ex > 8 ? 0 : 1], 2); ball(l, ex, ey, 1.8, 1.8, [c[1], c[2], "#ffffff"]); } l.rect(3, 12, 10, 2, c[0]); }); }
    if (look === 1) { for (const [x, y, r] of [[5, 10, 3.6], [11, 10, 3.8], [8, 6, 4], [13, 5, 1.8], [3, 4, 1.6]]) { g.part((l) => ball(l, x, y, r, r, ["#8f7cc4", "#c8b8f0", "#e8fbff"])); g.px(Math.round(x - r * 0.4), Math.round(y - r * 0.4), "#ffffff"); } return g; }
    if (look === 2) { g.part((l) => { for (const [x, h, d] of [[3, 7, -1], [5, 11, 0], [8, 13, 1], [10, 10, 0], [12, 8, 1]]) stroke(l, x, 13, x + d, 14 - h, x & 1 ? "#3fd6c8" : "#27a89e", 2); l.rect(2, 12, 12, 2, "#1f7f7a"); }); for (const [x, y] of [[2, 6], [5, 2], [9, 1], [10, 4], [13, 6]]) { g.px(x, y, "#ffffff"); g.px(x + 1, y, "#ffcf4d"); } return halo(g, 8, 6, 8, "#8affea", 0.16); }
    return g.part((l) => { ball(l, 5, 10, 4, 3.6, ["#d8a0d8", "#ffd0ee", "#ffffff"]); ball(l, 11, 10, 4, 3.6, ["#d8a0d8", "#ffd0ee", "#ffffff"]); ball(l, 8, 7, 4.8, 4.2, ["#d8a0d8", "#ffd0ee", "#ffffff"]); });
  } },
  flowers: { looks: 4, layer: 0.5, frames: (place, look) => (look === 2 ? 2 : look === 3 ? [0, 1, 2, 0] : 4), slow: 2, draw(g, b, look, frame) {
    for (const [i, [x, y]] of [[3, 9], [7, 6], [12, 9], [9, 13], [14, 4]].entries()) {
      const up = look === 1 ? FOLD[(frame + i) % 4] : 0;
      g.rect(x, y, 1, 3, "#3fd6c8");
      if (look === 0) { g.part((l) => ball(l, x + 0.5, y - 1.5, 2, 2, ["#ffffff", "#ffffff", "#ffffff"]), { outline: "#3a2266" }); g.px(x + ((frame + i) % 4 === 1 ? 1 : 0), y - 2 + ((frame >> 1) & 1), "#d8559e"); }
      if (look === 1) { g.rect(x - 1, y - 3 - up, 3, 1, "#ffcf4d"); g.rect(x, y - 4 - up, 1, 3, "#ffcf4d"); g.px(x, y - 3 - up, "#ffffff"); }
      if (look === 2) { for (const [dx, dy] of (frame + i) & 1 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.px(x + dx, y - 2 + dy, i & 1 ? "#ff7ac0" : "#8affea"); g.px(x, y - 2, "#ffffff"); }
      if (look === 3) { g.rect(x - 1, y - 3, 3, 3, i & 1 ? "#ff7ac0" : "#b98be8"); g.px(x - 1, y - 3, "#ffffff"); g.px(x + 1, y, "#ffffff"); g.px(x + ((frame + i) % 3) - 1, y - 5, "#ffcf4d"); }
    }
    return halo(g, 8, 8, 8, ["#ffffff", "#ffe07a", "#8affea", "#ff9ad0"][look], 0.08);
  } },
  lamp: { looks: 3, flips: 1, frames: (place, look) => (look === 0 ? [0, 0, 2, 0] : look === 1 ? 2 : 4), slow: 2, draw(g, b, look, frame) {
    groundShadow(g, 8, 29.5, 4, 1.8);
    const up = FOLD[frame];
    g.part((l) => { tube(l, 7, look === 0 ? 8 : 15, 2, look === 0 ? 21 : 14, PALE); l.rect(5, 28, 6, 2, PALE[1]); l.rect(5, 28, 6, 1, PALE[2]); if (look === 0) stroke(l, 8, 8, 11, 4, PALE[1], 1); });
    if (look === 0) { g.part((l) => { for (let y = 0; y < 13; y += 1) for (let x = 3; x < 16; x += 1) { const d = Math.hypot(x + 0.5 - 9, y + 0.5 - 6.5); if (d < 5.6 && Math.hypot(x + 0.5 - 12, y + 0.5 - 5.4) > 4.6) l.px(x, y, d > 4.6 ? "#e8b83a" : "#fff1a8"); } }); g.px(12, 5 + (up >> 1), "#ffffff"); return halo(g, 8, 7, 8, "#ffe07a", 0.24); }
    if (look === 1) { g.part((l) => ring(l, 8, 8, 6, 6, PALE[1], 1.6)); g.part((l) => poly(l, [[8, 4], [10, 7], [12, 8], [10, 10], [8, 13], [6, 10], [4, 8], [6, 7]], frame & 1 ? "#ffffff" : "#ffcf4d")); g.rect(7, 7, 2, 3, "#ffffff"); return halo(g, 8, 8, 8, "#ffcf4d", 0.2 + (frame & 1) * 0.04); }
    g.part((l) => dome(l, 8, 9 - up, 5, 6, ["#1f8f88", "#6ff0dc", "#e8fffb"])); for (const x of [4, 7, 10]) for (let y = 0; y < 6; y += 1) g.px(x + (((y + frame) >> 1) & 1), 9 - up + y, withAlpha("#8affea", 0.9 - y * 0.12)); return halo(g, 8, 7, 8, "#8affea", 0.24);
  } },
  bench: { looks: 3, flips: 1, draw(g, b, look) {
    groundShadow(g, 12, 13.5, 11, 2.4);
    if (look === 1) return g.part((l) => { for (const [x, y, r] of [[5, 9, 4.4], [19, 9, 4.4], [12, 6, 6], [12, 11, 7]]) ball(l, x, y, r, r * 0.76, ["#d8a0d8", "#ffe0f4", "#ffffff"]); l.rect(2, 11, 20, 3, "#e8b8e0"); l.rect(2, 13, 20, 1, "#c088c0"); });
    g.part((l) => { area(l, [[1, 14], [2, 6], [6, 5], [7, 9], [17, 9], [18, 5], [22, 6], [23, 14], [18, 14], [16, 12], [8, 12], [6, 14]], (x, y) => (y < 8 ? PALE[2] : x > 18 || y > 11 ? PALE[0] : PALE[1])); }); g.part((l) => { l.rect(7, 7, 10, 3, look ? "#ffcf4d" : "#3fd6c8"); l.rect(7, 7, 10, 1, look ? "#fff1a8" : "#c0fff4"); }); if (look === 2) cat(g, 8, 1, "#c8b0f0"); return g;
  } },
  bin: { looks: 2, frames: (place, look) => (look === 1 ? [0, 1, 2, 0] : 4), draw(g, b, look, frame) {
    groundShadow(g, 8, 13.5, 5.5, 2);
    if (look) { const open = frame === 1 ? 2 : frame === 2 ? 1 : 0; const c = HUES.rose; g.part((l) => { ball(l, 8, 9.4, 5, 5, c); l.rect(4, 11, 8, 3, c[0]); }); g.rect(5, 8, 7, 1 + open, "#3a1a3a"); g.rect(6, 8, 1, 1, "#ffffff"); g.rect(9, 8, 1, 1, "#ffffff"); g.part((l) => { l.rect(4, 4 - open, 3, 3, "#ffffff"); l.rect(9, 4 - open, 3, 3, "#ffffff"); }); g.px(5, 5 - open, OUTLINE); g.px(10, 5 - open, OUTLINE); return g; }
    g.part((l) => { l.rect(4, 9, 8, 5, PALE[1]); l.rect(4, 9, 1, 5, PALE[2]); l.rect(11, 9, 1, 5, PALE[0]); }); g.part((l) => ball(l, 8, 6, 5.6, 4, ["#0c0716", "#160c33", "#3a2266"])); for (let i = 0; i < 9; i += 1) { const a = i * 0.7 + frame * 0.4; const r = 1 + i * 0.5; g.px(Math.round(7.5 + Math.cos(a) * r), Math.round(5.5 + Math.sin(a) * r * 0.66), i > 5 ? "#ff8ad8" : "#ffffff"); } return g;
  } },
  crate: { looks: 3, draw(g, b, look) { groundShadow(g, 8.5, 13.5, 7, 2); return riftBox(g, look, 1, 1, 14, 14); } },
  crates: { looks: 3, flips: 1, frames: [0, 1, 2, 1], slow: 2, draw(g, b, look, frame) { groundShadow(g, 17, 28.5, 15, 3); riftBox(g, look, 1, 14, 17, 16); riftBox(g, look + 1, 19, 18, 12, 12); riftBox(g, look + 2, 11 - look * 2, 3 - FOLD[frame], 11, 11); return halo(g, 17, 14, 7, "#ffcf4d", 0.12); } },
  barrel: { looks: 3, frames: 4, slow: 2, draw(g, b, look, frame) { // jars: a small sky, a storm, the last of summer
    groundShadow(g, 8.5, 13.5, 6, 2);
    const [dk, md, lt] = [["#160c33", "#3a2266", "#6b45a0"], ["#2a4a6a", "#4a7aa0", "#8fc0d8"], ["#b5782a", "#ffb84a", "#fff1a8"]][look];
    g.part((l) => { tube(l, 3, 4, 10, 11, [dk, md, lt]); l.rect(4, 14, 8, 1, dk); }, { outline: "#d8ccf4" }); g.part((l) => { l.rect(4, 1, 8, 3, look === 2 ? "#ff7ac0" : "#ffcf4d"); });
    for (let i = 0; i < 5; i += 1) g.px(4 + ((i * 5 + (look === 1 ? frame : 0)) % 8), 6 + ((i * 3) % 8), (i + frame) % 4 ? "#ffffff" : lt); if (look === 0) g.part((l) => ball(l, 8, 9, 2, 2, HUES.sun)); if (look === 1 && frame === 1) { g.rect(8, 6, 1, 3, "#ffffff"); g.rect(7, 9, 2, 1, "#ffffff"); g.rect(7, 10, 1, 3, "#ffffff"); } g.rect(4, 5, 1, 8, withAlpha("#ffffff", 0.8)); return look === 2 ? halo(g, 8, 9, 7, "#ffcf4d", 0.2) : g;
  } },
  hydrant: { looks: 2, frames: 2, draw(g, b, look, frame) {
    groundShadow(g, 8, 13.5, 4.5, 1.8); const c = look ? HUES.sun : HUES.teal;
    g.part((l) => { l.rect(6, 6, 4, 8, PALE[1]); l.rect(6, 6, 1, 8, PALE[2]); l.rect(9, 6, 1, 8, PALE[0]); l.rect(5, 12, 6, 2, PALE[1]); l.rect(5, 12, 6, 1, PALE[2]); l.rect(10, 7, 3, 2, c[1]); l.rect(12, 5, 2, 3, c[1]); ball(l, 8, 5, 2.4, 2, c); }); for (const k of [0, 2]) { const y = 4 - ((frame + k) % 4); if (y >= 0) g.rect(12, y, 2, 1, "#c8fff4"); } return g; // it drips upwards
  } },
  planter: { looks: 3, draw(g, b, look) {
    groundShadow(g, 16, 13.5, 15, 2.2);
    for (const [i, x] of [4, 9, 14, 19, 24, 28].entries()) { const h = 5 + (hash8(i, look, 3) % 4); if (look === 1) { g.part((l) => { stroke(l, x, 10, x + (i & 1 ? 1 : -1), 10 - h, "#27a89e", 1); ball(l, x + (i & 1 ? 1 : -1), 10 - h, 2.2, 2.2, i & 1 ? HUES.sun : HUES.rose); }); } else if (look === 2) g.part((l) => { ball(l, x, 7, 3, 2.8, [["#d8559e", "#ff9ad0", "#ffe0f0"], HUES.teal][i & 1]); }); else { g.rect(x, 10 - h, 1, h, "#3fd6c8"); g.part((l) => ball(l, x + 0.5, 9.5 - h, 1.9, 1.9, ["#ffffff", "#ffffff", "#ffffff"])); g.px(x + (i & 1), 9 - h, "#6b45a0"); } }
    g.part((l) => { block(l, 1, 8, 30, 7, 2, PALE); }); for (let x = 4; x < 30; x += 6) g.rect(x, 12, 3, 1, ["#ffcf4d", "#ff7ac0", "#3fd6c8"][look]); return halo(g, 16, 5, 13, "#c8fff4", 0.08);
  } },
  bollard: { looks: 2, draw(g, b, look) { groundShadow(g, 8, 13, 3.6, 1.6); const c = look ? HUES.rose : HUES.teal; g.part((l) => { area(l, [[6, 13], [7, 7], [9, 7], [10, 13]], (x) => (x < 8 ? PALE[2] : PALE[0])); }); g.part((l) => ball(l, 8, 3.6, 2.2, 2.2, c)); return halo(g, 8, 4, 5, c[1], 0.26); } },
  stall: { looks: 3, frames: 4, slow: 2, draw(g, b, look, frame) {
    const up = FOLD[frame]; const c = [HUES.rose, HUES.teal, HUES.sun][look];
    groundShadow(g, 25, 36.5, 22, 3);
    g.part((l) => { block(l, 2, 23, 44, 15, 6, PALE); for (let x = 5; x < 44; x += 10) l.rect(x, 31, 6, 4, PALE[0]); }); for (let i = 0; i < 4; i += 1) g.rect(6 + i * 10, 32, 4, 2, (i + frame) % 4 ? c[1] : "#ffffff");
    // the goods don't lie on the counter, they hover over it
    for (let i = 0; i < 6; i += 1) { const [x, y] = [7 + i * 7, 20 - ((FOLD[(frame + i) % 4]) >> 1) - (i & 1) * 2]; g.rect(x - 1, 25, 3, 1, withAlpha(OUTLINE, 0.25)); if (look === 0) g.part((l) => ball(l, x, y, 2.4, 2.4, [HUES.teal, HUES.sun, HUES.violet][i % 3])); else if (look === 1) { g.part((l) => { l.rect(x - 2, y - 2, 4, 5, ["#ffcf4d", "#ff7ac0", "#ffffff"][i % 3]); }); g.px(x, y, OUTLINE); } else g.part((l) => { ball(l, x, y, 2.6, 2.2, ["#ffffff", "#ffffff", "#ffffff"]); l.rect(x - 1, y - 1, 2, 2, ["#d8559e", "#27a89e", "#6b45a0"][i % 3]); }); }
    // a cloth that floats, held down by nobody
    g.part((l) => { for (let x = 1; x < 47; x += 1) { const top = 5 - up + Math.round(Math.sin(x * 0.2 + frame * 1.57) * 1.4 + Math.abs(x - 24) * 0.12); const h = 7 + (x % 6 === 0 || x % 6 === 5 ? 0 : 1); l.rect(x, top, 1, h, Math.floor(x / 6) & 1 ? "#f7f0ff" : c[1]); l.rect(x, top, 1, 1, "#ffffff"); l.rect(x, top + h - 2, 1, 2, Math.floor(x / 6) & 1 ? "#c6b8ec" : c[0]); } }); for (const x of [5, 42]) for (let y = 14 - up; y < 23; y += 1) g.px(x, y, withAlpha("#ffcf4d", 0.8));
    word(g, ["MOONS", "YESTERDAY", "LOOKS"][look], look === 1 ? 24 : 24.5, 26, ["#8f3a78", "#1f7f7a", "#8a5a1a"][look]); return halo(g, 24, 20, 20, c[1], 0.08);
  } },
  fountain: { looks: 1, frames: 4, slow: 1.4, draw(g, b, look, frame) { // the water rises, looks around and stays
    groundShadow(g, 34, 56, 29, 4); const up = FOLD[frame];
    g.part((l) => { drum(l, 32, 44, 28, 10, 6, PALE, PALE[2]); }); g.part((l) => ball(l, 32, 44, 24, 7.6, ["#090518", "#160c33", "#2a1656"])); for (let i = 0; i < 16; i += 1) { const [x, y] = [12 + ((i * 13) % 40), 39 + ((i * 7) % 10)]; if ((i + frame) % 5) g.px(x, y, i % 4 ? "#ffffff" : "#ff8ad8"); }
    for (const [dx, c] of [[-7, "#ff8ad8"], [7, "#8affea"], [0, "#ffffff"]]) for (let y = 20; y < 46; y += 1) { const x = 32 + dx * Math.sin((y - 20) / 9 + frame * 0.4 + dx) * ((y - 18) / 30) + dx * 0.3; g.rect(Math.round(x), y, 2, 1, withAlpha(c, (y + frame) % 5 ? 0.9 : 0.5)); }
    g.part((l) => ball(l, 32, 15 - up, 12, 11.6, ["#27a89e", "#5fe6d8", "#d8fff8"])); for (const [x, y, w] of [[25, 11, 5], [34, 18, 6], [28, 21, 4]]) g.rect(x, y - up, w, 1, "#ffffff"); g.part((l) => { l.rect(33, 13 - up, 4, 2, "#ff7ac0"); area(l, [[36, 14 - up], [39, 12 - up], [39, 16 - up]], "#ff7ac0"); }); g.px(33, 13 - up, OUTLINE);
    g.part((l) => { for (let i = 0; i < 40; i += 1) { const a = (i / 40) * Math.PI * 2; if (Math.sin(a) > -0.3) l.rect(Math.round(32 + Math.cos(a) * 17), Math.round(16 - up + Math.sin(a) * 4), 2, 1, "#ffcf4d"); } }); for (let i = 0; i < 6; i += 1) g.rect(10 + ((i * 17) % 46), 36 - ((i * 9 + frame * 3) % 34), 1, 2, "#c8fff4");
    for (let i = 0; i < 7; i += 1) { const x = 10 + i * 7; g.rect(x, 48 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 32) / 28) ** 2)) * 8), 3, 1, i & 1 ? "#ffcf4d" : "#ff7ac0"); } return halo(g, 32, 16, 20, "#8affea", 0.14);
  } },
  statue: { looks: 2, frames: (place, look) => (look ? [0, 0, 2, 3] : [0, 1, 2, 1]), slow: 2, draw(g, b, look, frame) {
    const up = FOLD[frame]; groundShadow(g, 18, 44, 12, 2.6); g.part((l) => { block(l, 4, 33, 24, 13, 4, PALE); }); g.rect(8, 40, 16, 1, look ? "#ff7ac0" : "#ffcf4d"); g.rect(11, 42, 10, 1, look ? "#ff7ac0" : "#ffcf4d");
    if (look) { // the cat that was first
      g.part((l) => { area(l, [[8, 35], [9, 24], [13, 18], [20, 18], [23, 25], [24, 35]], (x) => (x < 13 ? PALE[2] : x > 20 ? PALE[0] : PALE[1])); stroke(l, 24, 33, 28, 28, PALE[1], 2); stroke(l, 28, 28, 26, 23, PALE[1], 2); }); g.part((l) => { ball(l, 16, 14, 6.6, 5.6, PALE); area(l, [[9, 13], [10, 5], [15, 9]], PALE[2]); area(l, [[17, 9], [22, 5], [23, 13]], PALE[1]); }); for (const x of [12, 18]) { g.rect(x, 13, 3, 2, frame === 3 ? "#8f7cc4" : "#ffcf4d"); if (frame !== 3) g.rect(x + 1, 13, 1, 2, OUTLINE); } g.part((l) => ball(l, 16, 9, 1.8, 1.4, HUES.teal)); g.rect(15, 16, 2, 1, "#ff7ac0"); ring(g, 16, 3 - (up >> 1), 6, 1.8, "#ffcf4d", 1); return halo(g, 16, 6, 9, "#ffe07a", 0.16);
    }
    // an open hand, and what it never closes on
    g.part((l) => { area(l, [[11, 35], [11, 29], [8, 24], [9, 20], [23, 20], [24, 25], [21, 30], [21, 35]], (x) => (x < 12 ? PALE[2] : x > 19 ? PALE[0] : PALE[1])); for (const [x, y] of [[9, 13], [13, 11], [17, 11], [21, 13]]) { l.rect(x, y, 3, 10, PALE[1]); l.rect(x, y, 1, 10, PALE[2]); } stroke(l, 23, 27, 27, 21, PALE[0], 3); }); g.part((l) => ball(l, 16, 5.6 - up, 4.4, 4.4, HUES.sun)); g.rect(9, 6 - up, 14, 1, "#ff7ac0"); return halo(g, 16, 6, 10, "#ffe07a", 0.24);
  } },
  billboard: { looks: 3, frames: 4, slow: 3, draw(g, b, look, frame) {
    const up = FOLD[frame] >> 1; const c = [HUES.rose, HUES.teal, HUES.sun][look]; groundShadow(g, 33, 53, 28, 2);
    g.part((l) => { block(l, 6, 46, 52, 8, 3, PALE); }); for (let x = 10; x < 56; x += 8) g.rect(x, 51, 4, 1, c[1]); for (let y = 38; y < 46; y += 1) g.rect(14, y, 36, 1, withAlpha(c[1], (y - 34) / 26));
    g.part((l) => { l.rect(4, 5 - up, 56, 33, PALE[1]); l.rect(4, 5 - up, 56, 2, PALE[2]); l.rect(58, 7 - up, 2, 31, PALE[0]); l.rect(4, 36 - up, 56, 2, PALE[0]); }); g.part((l) => { fill(l, 8, 9 - up, 48, 25, (x, y) => { const n = smooth(x + frame * 3, y + up, 9, 5 + look); return n > 0.64 ? mix(c[0], "#160c33", 0.3) : n < 0.3 ? "#2a1656" : "#160c33"; }); });
    [[11, 12], [15, 18], [50, 11], [54, 19], [48, 17], [12, 31], [24, 32], [39, 31], [52, 32]].forEach(([x, y], i) => g.px(x, y - up, (i + frame) % 4 ? "#ffffff" : c[2])); const lines = [["YOU ARE", "HERE AGAIN"], ["TOMORROW", "WAS NICE"], ["UP IS", "OPTIONAL"]][look]; word(g, lines[0], 32, 14 - up, "#ffffff"); word(g, lines[1], 32, 23 - up, c[1]); g.part((l) => ball(l, 57, 6 - up, 3, 3, HUES.sun)); return halo(g, 32, 22, 28, c[1], 0.06);
  } },
  landmark: { looks: 2, frames: 8, slow: 2, draw(g, b, look, frame) {
    groundShadow(g, 34, 91, 26, 3.4); const up = Math.round(Math.sin((frame / 8) * Math.PI * 2) * 1.5);
    g.part((l) => { block(l, 8, 80, 48, 14, 4, PALE); }); for (let x = 12; x < 54; x += 7) g.rect(x, 89, 4, 1, ["#ffcf4d", "#ff7ac0", "#3fd6c8"][(x + frame) % 3]);
    if (look) { // a planet somebody left on a cushion
      g.part((l) => ball(l, 32, 77, 21, 7, ["#a83a78", "#ff7ac0", "#ffd0ea"])); for (const x of [16, 48]) g.part((l) => ball(l, x, 78, 2, 2, HUES.sun)); const [cx, cy, r] = [32, 36 + up, 24]; g.part((l) => { for (let y = cy - r; y <= cy + r; y += 1) for (let x = cx - r; x <= cx + r; x += 1) { const [dx, dy] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r]; if (dx * dx + dy * dy > 1) continue; const band = smooth(x + frame * 3, y * 4, 14, 6) + dy * 0.2; const col = band > 0.72 ? "#ffcf4d" : band > 0.5 ? "#3fd6c8" : band > 0.3 ? "#6b45a0" : "#27a89e"; const lum = -dx * 0.6 - dy * 0.6; l.px(x, y, lum > 0.55 ? mix(col, "#ffffff", 0.4) : lum < -0.35 ? mix(col, "#160c33", 0.5) : col); } });
      g.part((l) => { for (let i = 0; i < 150; i += 1) { const a = (i / 150) * Math.PI * 2; const [x, y] = [cx + Math.cos(a) * 31, cy + Math.sin(a) * 7 + Math.cos(a) * -4]; if (Math.sin(a) > 0 || Math.abs(Math.cos(a)) > 0.8) l.rect(Math.round(x), Math.round(y), 1, 2, i % 9 ? "#f7f0ff" : "#ff9ad0"); } }); const a = (frame / 8) * Math.PI * 2; g.part((l) => ball(l, cx + Math.cos(a) * 26, 8 + Math.sin(a) * 4, 3, 3, PALE)); return halo(g, 32, 36, 32, "#8affea", 0.08);
    }
    // a tower in pieces: every floor has its own idea of where up is
    const floors = [[14, 62, 36, 16, HUES.rose], [18, 45, 28, 14, HUES.teal], [16, 28, 30, 14, HUES.violet], [23, 14, 19, 11, HUES.sun]];
    for (const [i, [x, y, w, h, c]] of floors.entries()) { const dy = i ? Math.round(Math.sin((frame / 8) * Math.PI * 2 + i * 1.4) * 1.4) : 2; const dx = i ? Math.round(Math.cos((frame / 8) * Math.PI * 2 + i) * 1.2) : 0; for (let k = 0; k < 4; k += 1) g.rect(x + 6 + dx, y + h + dy + k, w - 12, 1, withAlpha(c[2], 0.5 - k * 0.1)); g.part((l) => { block(l, x + dx, y + dy, w, h, 4, PALE); l.rect(x + dx, y + dy + 4, w, 2, c[1]); l.rect(x + dx, y + dy, w, 1, c[2]); }); for (let k = 0; k < (w > 24 ? 3 : 2); k += 1) { const wx = x + dx + 4 + k * Math.round((w - 6) / (w > 24 ? 3 : 2)); g.part((l) => { l.rect(wx, y + dy + 7, 4, h - 9, (k + i + (frame >> 1)) % 4 ? "#8affea" : "#ffcf4d"); }); } }
    g.part((l) => { area(l, [[32, 0 + (up > 0 ? 1 : 0)], [38, 8], [32, 13], [26, 8]], (x) => (x < 32 ? "#ffffff" : "#ffcf4d")); }); gate(g, 27, 69, 10, 11, ramp("#ffcf4d")); for (let i = 0; i < 6; i += 1) { const a = (frame / 8) * Math.PI * 2 + i * 1.05; const [x, y] = [32 + Math.cos(a) * 28, 40 + Math.sin(a) * 30]; g.part((l) => l.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, [HUES.sun, HUES.rose, HUES.teal][i % 3][1])); } return halo(g, 32, 36, 32, "#ff9ad0", 0.07);
  } },
  boat: { looks: 3, frames: 2, slow: 2, flips: 1, layer: 0.5, draw(g, b, look, frame) {
    const y = 24 + frame; waves(g, withAlpha("#ff8ad8", 0.7), frame); for (let i = 0; i < 8; i += 1) g.px(6 + i * 7, 35 + ((i * 3 + frame) % 5), "#ffffff");
    if (look === 1) { // a swan with a seat in it
      g.part((l) => { ball(l, 28, y + 2, 21, 9, PALE); l.rect(0, y + 11, 64, 9, "#00000000"); area(l, [[8, y - 2], [2, y - 9], [16, y - 5]], PALE[2]); }); g.part((l) => { stroke(l, 46, y, 51, y - 8, PALE[1], 5); stroke(l, 51, y - 8, 48, y - 17, PALE[2], 4); ball(l, 50, y - 18, 4.4, 3.6, PALE); area(l, [[53, y - 20], [60, y - 17], [53, y - 15]], "#ffcf4d"); }); g.rect(51, y - 19, 1, 1, OUTLINE); g.part((l) => { l.rect(20, y - 8, 16, 7, "#ff7ac0"); l.rect(20, y - 8, 16, 2, "#ffd0ea"); }); return g;
    }
    if (look === 2) { // half a nutshell, a leaf for a sail
      const c = ramp("#b5782a"); g.part((l) => { area(l, [[6, y - 1], [58, y - 1], [52, y + 8], [40, y + 11], [24, y + 11], [12, y + 8]], (x, j) => (j < y + 1 ? c[2] : smooth(x, j, 5, 3) > 0.6 ? c[0] : c[1])); }); g.part((l) => { l.rect(31, 6 + frame, 2, y - 6, "#27a89e"); area(l, [[33, 5 + frame], [52, 10 + frame], [50, 20 + frame], [33, 21 + frame]], (x, j) => ((j - 13 - frame) === 0 ? "#c0fff4" : (x + j) % 7 === 0 ? "#27a89e" : "#3fd6c8")); }); g.part((l) => ball(l, 16, y - 4, 4, 3.6, HUES.rose)); return halo(g, 42, 13, 14, "#8affea", 0.08);
    }
    // folded from a letter
    g.part((l) => { area(l, [[3, y - 8], [32, y + 1], [61, y - 8], [51, y + 10], [13, y + 10]], (x, j) => (x < 32 ? (j < y - 1 ? PALE[2] : "#f0e8ff") : PALE[1])); area(l, [[32, 1 + frame], [47, y - 3], [32, y + 1], [17, y - 3]], (x) => (x < 32 ? "#ffffff" : PALE[0])); }); for (const [x, w] of [[14, 12], [16, 9], [18, 11]]) g.rect(x + 2, y + (x - 14) * 1.5 + 2, w - 2, 1, "#8f7cc4"); g.part((l) => ball(l, 44, y + 5, 2.4, 2.4, HUES.rose)); return g;
  } },
  parked: { looks: 3, flips: 1, words: 1, frames: (place, look) => [[0, 0, 2, 0], [0, 1, 2, 1], 4][look], slow: 2, draw(g, b, look, frame, back) {
    const up = FOLD[frame] >> 1; groundShadow(g, 24, 28.5, 22, 2.6);
    if (look === 1) { // a ray, asleep on its mat
      g.part((l) => { block(l, 2, 24, 44, 6, 3, PALE); }); g.part((l) => { area(l, [[1, 21], [10, 14], [20, 8 - up], [30, 8 - up], [38, 14], [47, 21], [34, 23], [28, 26], [20, 26], [14, 23]], (x, y) => (y < 13 ? "#8f9ff0" : x > 30 ? "#4a4aa8" : (x * 3 + y * 5) % 17 === 0 ? "#c8d0ff" : "#6a74d8")); }); g.rect(19, 13 - up, 3, 1, OUTLINE); g.rect(27, 13 - up, 3, 1, OUTLINE); g.part((l) => stroke(l, 26, 25, 36, 28, "#4a4aa8", 1)); (back ? backWord : word)(g, "Z", 37 + (frame & 1), 6 - up, "#ffffff"); (back ? backWord : word)(g, "Z", 42, 1 + (frame & 1), "#c8d0ff"); g.part((l) => { l.rect(20, 17, 9, 4, "#ffcf4d"); l.rect(20, 17, 9, 1, "#fff1a8"); }); return g;
    }
    if (look === 2) { // one wheel is enough if you believe in it
      g.part((l) => { ring(l, 24, 16, 13.6, 13.6, PALE[1], 4); ring(l, 24, 16, 13.6, 13.6, PALE[2], 1.2); }); for (let i = 0; i < 8; i += 1) { const a = i * 0.785 + 0.2; g.rect(Math.round(23 + Math.cos(a) * 11.6), Math.round(15 + Math.sin(a) * 11.6), 2, 2, (i + frame) % 4 ? "#ff7ac0" : "#ffffff"); } g.part((l) => { l.rect(15, 18, 18, 3, "#ffcf4d"); l.rect(15, 18, 18, 1, "#fff1a8"); l.rect(13, 11, 3, 9, "#ffcf4d"); }); g.part((l) => { block(l, 2, 26, 44, 4, 2, PALE); }); return halo(g, 24, 16, 15, "#ff9ad0", 0.08);
    }
    // a bubble for two
    for (let i = 0; i < 3; i += 1) g.rect(8 + i * 2, 27 + i, 32 - i * 4, 1, withAlpha("#8affea", 0.7 - i * 0.18)); g.part((l) => { ball(l, 24, 13 - up, 14, 11.6, ["#8fd0e8", "#c8f0fa", "#ffffff"]); }); g.rect(17, 13 - up, 6, 6, "#ff7ac0"); g.rect(26, 13 - up, 6, 6, "#ff7ac0"); g.rect(17, 13 - up, 6, 1, "#ffd0ea"); g.rect(26, 13 - up, 6, 1, "#ffd0ea"); g.rect(15, 6 - up, 5, 2, "#ffffff"); g.part((l) => { area(l, [[2, 18 - up], [46, 18 - up], [41, 29], [7, 29]], (x, y) => (y < 20 - up ? PALE[2] : y > 25 ? PALE[0] : PALE[1])); }); for (const x of [9, 20, 31]) g.rect(x, 23, 6, 1, "#ffcf4d"); g.part((l) => { l.rect(2, 27, 7, 3, PALE[0]); l.rect(39, 27, 7, 3, PALE[0]); ball(l, 44, 20 - up, 1.8, 1.8, HUES.sun); }); return g;
  } },
};

export const BEYOND = { cave, rift };
