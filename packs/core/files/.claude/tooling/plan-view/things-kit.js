// Loxper city: what the painters of the things share: every place's materials, and how it builds a wall, a roof, a door, a
// sign or a lamp. city-things.js puts the things together from these, passage-art.js the ways to other places. Pure.

import { OUTLINE, box, gridSurface, hline, mix, noise, outlinedText, shade, text, textWidth, vline, withAlpha } from "./world-art.js";
import { BIOMES } from "./city-kit.js";
import { lightAt, pane } from "./city-lights.js";

export const K = OUTLINE;
export const FRAME_RATE = 4; // the page's animation clock: four pictures a second

// ---------------------------------------------------------------- materials

// [base, dark, light] per material and place.
export const tone = (color, amount = 0.3) => [color, shade(color, -amount), shade(color, amount)];
export const SKINS = {
  meadow: { wood: ["#8f5f34", "#61401f", "#bd8a4e"], stone: ["#b3aa9b", "#857c6e", "#dad2c3"], metal: ["#8b8f97", "#5c6068", "#bcc1c9"], gold: ["#d9a13a", "#9a6c1f", "#ffd76a"], cloth: ["#e2443f", "#f6e6c8"], plate: ["#6b4226", "#fff1c8", "#d9a13a"] },
  sand: { wood: ["#8a5730", "#5f3a1e", "#b67c48"], stone: ["#d8b57a", "#a9834e", "#f2dcab"], metal: ["#c08a3a", "#8a5c1f", "#f0c66a"], gold: ["#e0a83a", "#a3701f", "#ffe08a"], cloth: ["#c8663a", "#f8e6c2"], plate: ["#2d6f7e", "#fff0cc", "#e0a83a"] },
  snow: { wood: ["#7d5130", "#53331b", "#a87449"], stone: ["#8d98a8", "#626d7e", "#bcc7d6"], metal: ["#76818f", "#4d5764", "#a9b5c4"], gold: ["#e0a83a", "#9a6c1f", "#ffe08a"], cloth: ["#b5402f", "#f4f8fc"], plate: ["#4a2e1a", "#ffe9a8", "#cfdbe8"] },
  neon: { wood: ["#3b3460", "#221d3b", "#5d538f"], stone: ["#463d70", "#2a2447", "#6a5f9e"], metal: ["#4a4470", "#2c2749", "#7d74b0"], gold: ["#ff5fa2", "#a8326a", "#ffb0d2"], cloth: ["#ff5fa2", "#6ff0dc"], plate: ["#17132b", "#6ff0dc", "#ff5fa2"] },
  rust: { wood: ["#6b4a30", "#46301e", "#8f6a48"], stone: ["#8f5236", "#65371f", "#b8734c"], metal: ["#6b7079", "#43474f", "#9aa1ac"], gold: ["#ffcf4d", "#b8861a", "#fff0a8"], cloth: ["#ffcf4d", "#2b2b30"], plate: ["#33373f", "#ffcf4d", "#8b919b"] },
  harbor: { wood: ["#a0815a", "#6f5638", "#c9ab80"], stone: ["#a9b4b8", "#7b878c", "#d6dfe2"], metal: ["#7d8a94", "#525e68", "#aebac3"], gold: ["#ffcf4d", "#b8861a", "#fff0a8"], cloth: ["#c8402e", "#f2f7f8"], plate: ["#f2f7f8", "#1f4a94", "#c8402e"] },
  orbit: { wood: ["#b7bcc9", "#8389a0", "#e8ebf2"], stone: ["#c3c8d4", "#8e94a5", "#f4f6fb"], metal: ["#9aa0b0", "#666c7d", "#cfd4e0"], gold: ["#f08a3c", "#b05a1c", "#ffbe8a"], cloth: ["#f08a3c", "#f4f6fb"], plate: ["#24427a", "#c8f4ff", "#8fe3ff"] },
};
Object.assign(SKINS, {
  // carved stone, old beams, brass that has seen lamplight, rugs in the colours of glow
  cave: { wood: ["#7a5236", "#4e3322", "#a87a50"], stone: ["#8d7c74", "#61534f", "#b9a596"], metal: ["#8a6f4a", "#5a462e", "#c7a468"], gold: ["#e0a24a", "#9a6426", "#ffd28a"], cloth: ["#2f8f86", "#f0dcb4"], plate: ["#3d2e28", "#ffd28a", "#c98a3a"] },
  // glass, mother of pearl and light that keeps its shape
  rift: { wood: ["#b9a4ea", "#7f68bd", "#e6daff"], stone: ["#e6dcfb", "#a892d8", "#ffffff"], metal: ["#8f78cc", "#574293", "#cdbcf5"], gold: ["#ffcf4d", "#c48a1c", "#fff2b0"], cloth: ["#ff7ac0", "#8affea"], plate: ["#2a1850", "#c8fff4", "#ff8ad8"] },
});
for (const [name, skin] of Object.entries(SKINS)) Object.assign(skin, { name, b: BIOMES[name] });
export const skinOf = (biome) => SKINS[typeof biome === "string" ? biome : biome?.name] ?? SKINS.meadow;

// ---------------------------------------------------------------- the pen

// Copies a picture onto a surface in runs of one colour, so the browser's canvas gets few calls.
export function blit(s, g, x = 0, y = 0) {
  const { w, h, data } = g;
  for (let yy = 0; yy < h; yy += 1) {
    let start = 0;
    for (let xx = 1; xx <= w; xx += 1) {
      const from = yy * w + start;
      if (xx < w && data[yy * w + xx] === data[from]) continue;
      if (data[from] >>> 24) s.rect(x + start, y + yy, xx - start, 1, g.get(start, yy));
      start = xx;
    }
  }
}

// A one-pixel line all round whatever is on the picture (light and glows don't count).
export function edge(g, color = K) {
  const { w, h, bytes } = g;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && bytes[(y * w + x) * 4 + 3] > 200;
  const ring = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) ring.push(x, y);
  for (let i = 0; i < ring.length; i += 2) g.px(ring[i], ring[i + 1], color);
}

// Draws one part of a picture and gives it its outline. s is a grid (every painter here works on its own).
export function part(s, draw, ring = K) {
  const g = gridSurface(s.w, s.h);
  draw(g);
  if (ring) edge(g, ring);
  blit(s, g);
}

const paintOf = (color, x, y) => (typeof color === "function" ? color(x, y) : color);
export function shape(s, x0, y0, x1, y1, inside, color) {
  for (let y = Math.floor(y0); y < y1; y += 1) for (let x = Math.floor(x0); x < x1; x += 1) if (inside(x + 0.5, y + 0.5)) s.px(x, y, paintOf(color, x, y));
}
// An ellipse, lit from the top left when it gets three tones. top: only its upper half (a dome).
export function oval(s, cx, cy, rx, ry, color, { top = false } = {}) {
  const tones = Array.isArray(color) ? color : null;
  shape(s, cx - rx, cy - ry, cx + rx, top ? cy : cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, (x, y) => {
    if (!tones) return paintOf(color, x, y);
    const d = ((x + 0.5 - cx) / rx) * 0.62 + ((y + 0.5 - cy) / ry) * (top ? 0.45 : 0.62);
    return d < -0.5 ? tones[2] : d > (top ? 0.18 : 0.42) ? tones[1] : tones[0];
  });
}
export function ringShape(s, cx, cy, outer, inner, color) {
  shape(s, cx - outer, cy - outer, cx + outer, cy + outer, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d <= outer && d >= inner;
  }, color);
}
export function poly(s, points, color) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  shape(s, Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, color);
}
export function line(s, x0, y0, x1, y1, color, thick = 1) {
  const steps = Math.max(1, Math.abs(Math.round(x1) - Math.round(x0)), Math.abs(Math.round(y1) - Math.round(y0)));
  for (let i = 0; i <= steps; i += 1) s.rect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), thick, thick, paintOf(color, i, 0));
}
// A rope or a string of something that hangs between two points.
export function sag(x0, y0, x1, y1, depth, each) {
  const steps = Math.max(1, Math.abs(Math.round(x1 - x0)));
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    each(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * depth), i);
  }
}
// A doorway or window with a round (or pointed) top.
export function archShape(s, x, y, w, h, color, { pointed = false } = {}) {
  const r = w / 2;
  const cx = x + r;
  const spring = pointed ? y + r * 1.25 : y + r;
  shape(s, x, y, x + w, y + h, (px, py) => {
    if (py >= spring) return true;
    const u = (px - cx) / r;
    const v = (py - spring) / (spring - y);
    return pointed ? Math.abs(u) ** 1.5 + Math.abs(v) ** 1.25 <= 1 : u * u + v * v <= 1;
  }, color);
}
// Soft light (a glow round a lamp, a window at night).
export function glow(s, cx, cy, r, color, strength = 0.35, always = false) {
  if (!lightAt(s, cx, cy, r, color, strength, always)) return; // by day there's none (city-lights.js)
  shape(s, cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) <= r, (x, y) => withAlpha(color, strength * (1 - Math.floor((Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r) * 3) / 3)));
}
// The shadow a thing throws on the ground, to the bottom right.
export function shadow(s, x, y, w, h = 3) {
  for (let i = 0; i < h; i += 1) s.rect(x + 1 + i, y + i, w - 2 - i, 1, withAlpha(K, 0.38 - i * 0.08));
}
export const lit = (tones) => (x0, w) => (x) => (x - x0 < w * 0.28 ? tones[2] : x - x0 > w * 0.72 ? tones[1] : tones[0]);
// A round post, pipe or column: light on its left, dark on its right.
export function pillar(s, x, y, w, h, tones, ring = K) {
  if (ring) s.rect(x - 1, y - 1, w + 2, h + 2, ring);
  const at = lit(tones)(x, w);
  for (let xx = x; xx < x + w; xx += 1) vline(s, xx, y, h, at(xx));
}
export function gear(s, cx, cy, r, tones, turn = 0, hub = K) {
  part(s, (g) => {
    shape(g, cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2, (x, y) => {
      const d = Math.hypot(x - cx, y - cy);
      const a = Math.atan2(y - cy, x - cx) / (Math.PI * 2) + turn;
      return d <= r - 1 || (d <= r + 1.2 && (((a * 8) % 1) + 1) % 1 < 0.5);
    }, (x, y) => (x + y < cx + cy - r * 0.9 ? tones[2] : x + y > cx + cy + r * 0.7 ? tones[1] : tones[0]));
  });
  const q = Math.max(1, Math.round(r / 3));
  shape(s, cx - q, cy - q, cx + q, cy + q, (x, y) => Math.hypot(x - cx, y - cy) <= q, hub);
}
export function smoke(s, x, y, f, color = "#e8e4ee", frames = 4) {
  for (let i = 2; i >= 0; i -= 1) {
    const p = ((((f % frames) + frames) % frames) / frames + i) / 3;
    const r = 2 + p * 3.4;
    const cx = x + Math.round(p * p * 9);
    const cy = Math.round(y - 2 - p * 13);
    const alpha = 0.9 - p * 0.65;
    oval(s, cx, cy, r, r, withAlpha(shade(color, -0.16), alpha));
    oval(s, cx - 0.7, cy - 0.7, r - 1, r - 1, withAlpha(color, alpha));
  }
}

// ---------------------------------------------------------------- walls

export const WALL = {
  // half-timbered: cream plaster between dark beams, on a stone foot
  meadow(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[0]);
    s.rect(x + w - 3, y, 3, h, S.b.wall[1]);
    hline(s, x, y, w, S.b.wall[1]);
    const beam = S.b.trim;
    const bays = Math.max(1, Math.round(w / 15));
    for (let i = 0; i <= bays; i += 1) {
      const bx = x + Math.round((i * (w - 2)) / bays);
      s.rect(bx, y, 2, h, beam);
      vline(s, bx, y, h, shade(beam, 0.18));
    }
    s.rect(x, y + 1, w, 2, beam);
    if (h > 26) s.rect(x, y + Math.floor(h * 0.45), w, 2, beam);
    if (h > 12) {
      s.rect(x, y + h - 4, w, 4, S.stone[0]);
      hline(s, x, y + h - 4, w, S.stone[2]);
      for (let xx = x + 3; xx < x + w; xx += 6) vline(s, xx, y + h - 3, 3, S.stone[1]);
    }
  },
  // mud brick: smooth, beam ends in a row, a few bricks showing where the plaster fell off
  sand(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[0]);
    s.rect(x, y, 1, h, S.b.wall[2]);
    s.rect(x + w - 3, y, 3, h, S.b.wall[1]);
    for (let xx = x; xx < x + w; xx += 1) if (noise(xx, 3, w) < 0.6) s.rect(xx, y + h - 2, 1, 2, S.b.wall[1]);
    hline(s, x, y + h - 1, w, S.stone[1]);
    if (h > 14) for (let xx = x + 4; xx < x + w - 4; xx += 7) {
      s.rect(xx, y + 3, 2, 2, S.wood[1]);
      hline(s, xx, y + 5, 2, S.b.wall[1]);
    }
    for (let i = 0; i < Math.floor((w * h) / 380); i += 1) {
      const bx = x + 3 + Math.floor(noise(i, w, h) * (w - 12));
      const by = y + 8 + Math.floor(noise(h, i, w) * Math.max(1, h - 16));
      hline(s, bx, by, 4, S.stone[1]);
      hline(s, bx + 2, by + 2, 4, S.stone[1]);
    }
  },
  // stacked logs, their ends crossing at the corners
  snow(s, S, x, y, w, h) {
    for (let yy = 0; yy < h; yy += 1) hline(s, x, y + yy, w, [S.b.wall[2], S.b.wall[0], S.b.wall[0], S.b.wall[1]][yy % 4]);
    for (let yy = 0; yy + 3 < h; yy += 4) for (const ex of [x, x + w - 3]) {
      s.rect(ex, y + yy, 3, 3, "#c99a63");
      s.px(ex + 1, y + yy + 1, S.b.wall[1]);
      hline(s, ex, y + yy + 3, 3, S.b.trim);
    }
    hline(s, x, y + h - 1, w, S.b.trim);
  },
  // dark glass and slabs, lit rooms, a line of light along the top
  neon(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[1]);
    s.rect(x, y, 2, h, S.b.wall[0]);
    s.rect(x + w - 2, y, 2, h, "#211c38");
    for (let yy = y + 5; yy < y + h - 3; yy += 4) for (let xx = x + 4; xx < x + w - 5; xx += 5) {
      const n = noise(xx - x, yy - y, w + h);
      s.rect(xx, yy, 3, 2, n < 0.16 ? "#ffe07a" : n < 0.26 ? "#6ff0dc" : n < 0.33 ? "#ff5fa2" : "#241f3e");
    }
    hline(s, x, y + h - 1, w, "#191530");
  },
  // brick held by iron straps
  rust(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[0]);
    for (let yy = 0; yy < h; yy += 3) {
      hline(s, x, y + yy + 2, w, S.b.wall[1]);
      for (let xx = yy % 2 ? 1 : 4; xx < w; xx += 6) {
        vline(s, x + xx, y + yy, 2, S.b.wall[1]);
        if (noise(xx, yy, w) < 0.18) s.rect(x + xx + 1, y + yy, Math.min(5, w - xx - 1), 2, S.b.wall[2]);
      }
    }
    for (const bx of [x, x + w - 3]) {
      s.rect(bx, y, 3, h, S.metal[0]);
      vline(s, bx, y, h, S.metal[2]);
      for (let yy = y + 2; yy < y + h - 1; yy += 5) s.px(bx + 1, yy, S.metal[1]);
    }
    s.rect(x, y + h - 3, w, 3, S.metal[1]);
  },
  // white boards over a blue foot
  harbor(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[0]);
    for (let yy = y + 2; yy < y + h; yy += 3) hline(s, x, yy, w, S.b.wall[1]);
    for (let yy = y; yy < y + h; yy += 3) hline(s, x, yy, w, S.b.wall[2]);
    s.rect(x + w - 3, y, 3, h, S.b.wall[1]);
    if (h > 12) {
      s.rect(x, y + h - 5, w, 5, S.b.roof[0]);
      hline(s, x, y + h - 5, w, S.b.roof[2]);
      hline(s, x, y + h - 1, w, S.b.roof[1]);
    }
  },
  // pressed white panels, seams, one orange stripe
  orbit(s, S, x, y, w, h) {
    s.rect(x, y, w, h, S.b.wall[0]);
    s.rect(x, y, w, 2, S.b.wall[2]);
    s.rect(x + w - 3, y, 3, h, S.b.wall[1]);
    for (let xx = x + 11; xx < x + w - 4; xx += 12) vline(s, xx, y + 2, h - 2, S.b.wall[1]);
    if (h > 16) {
      s.rect(x, y + 4, w, 2, S.b.roof2[0]);
      hline(s, x, y + 6, w, S.b.wall[1]);
    }
    s.rect(x, y + h - 3, w, 3, S.metal[0]);
    hline(s, x, y + h - 1, w, S.metal[1]);
  },
  // dressed stone, no two blocks alike, a carved band under the eaves
  cave(s, S, x, y, w, h) {
    const [base, dark, light] = S.b.wall;
    for (let yy = 0; yy < h; yy += 1) {
      const row = Math.floor(yy / 6);
      const bw = 10 + ((row * 5) % 4);
      for (let xx = 0; xx < w; xx += 1) {
        const at = xx + ((row * 7) % bw);
        const u = at % bw;
        const n = noise(Math.floor(at / bw), row, w);
        const face = n < 0.22 ? mix(base, dark, 0.55) : n > 0.8 ? mix(base, light, 0.4) : base;
        s.px(x + xx, y + yy, yy % 6 === 5 || u === bw - 1 ? shade(dark, -0.16) : yy % 6 === 0 || u === 0 ? mix(face, light, 0.6) : face);
      }
    }
    for (let yy = 0; yy < h; yy += 1) for (const [dx, a] of [[1, 0.4], [2, 0.3], [3, 0.16]]) s.px(x + w - dx, y + yy, withAlpha(S.b.trim, a));
    if (h > 18) {
      s.rect(x, y + 1, w, 5, S.b.trim);
      for (let xx = 0; xx < w; xx += 1) {
        const zig = [0, 1, 2, 1][xx % 4];
        s.px(x + xx, y + 2 + zig, S.gold[0]);
        if (zig === 0) s.px(x + xx, y + 4, S.stone[1]);
      }
    }
    // moss that shines a little, where it's damp
    for (let xx = 0; xx < w; xx += 1) if (noise(xx, 4, w) < 0.2) s.px(x + xx, y + h - 1 - (xx % 2), xx % 3 ? S.b.park[1] : S.b.park[3]);
  },
  // panes of pearl that shift from pink to green, over a line of light: it doesn't quite touch the ground
  rift(s, S, x, y, w, h) {
    const [base, dark, light] = S.b.wall;
    for (let yy = 0; yy < h; yy += 1) for (let xx = 0; xx < w; xx += 1) {
      const k = (xx + yy) % 23;
      const sheen = mix("#ffd3ec", "#c4f6ee", (Math.sin(xx * 0.16 + yy * 0.1 + w) + 1) / 2);
      s.px(x + xx, y + yy, k < 4 ? light : k > 17 ? mix(base, sheen, 0.75) : (xx * 2 + 60 - yy) % 31 < 2 ? dark : mix(base, sheen, (yy / h) * 0.5));
    }
    s.rect(x + w - 3, y, 3, h, dark);
    for (let xx = x + 13; xx < x + w - 5; xx += 14) vline(s, xx, y, h, "#b6a0e4");
    if (h > 16) hline(s, x, y + 3, w, S.gold[0]);
    s.rect(x, y + h - 2, w, 2, S.b.glass);
    hline(s, x, y + h - 1, w, "#ffffff");
  },
};
// A wall with its outline; the light comes from the left.
export function wall(s, S, x, y, w, h) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  WALL[S.name](s, S, x, y, w, h);
}

// ---------------------------------------------------------------- roofs (seen from the front and a little from above)

export const ROOF = {
  // rows of clay tiles
  meadow(s, S, x, y, w, h, { alt }) {
    const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
    part(s, (g) => {
      const inset = Math.min(8, Math.floor(h * 0.45));
      for (let yy = 0; yy < h; yy += 1) {
        const cutIn = Math.round(inset * (1 - yy / Math.max(1, h - 1)));
        const row = yy % 4;
        for (let xx = x + cutIn; xx < x + w - cutIn; xx += 1) {
          const joint = (xx + (Math.floor(yy / 4) % 2) * 2) % 4 === 0;
          g.px(xx, y + yy, yy < 2 ? light : row === 3 ? dark : row === 0 && !joint ? light : joint ? dark : base);
        }
      }
      hline(g, x + inset, y, w - inset * 2, shade(light, 0.2));
    });
    hline(s, x, y + h, w, K);
  },
  // a flat roof behind a wall with teeth
  sand(s, S, x, y, w, h, { alt }) {
    part(s, (g) => {
      g.rect(x + 2, y + 2, w - 4, h - 2, S.b.wall[1]);
      g.rect(x + 3, y + 3, w - 7, Math.max(1, h - 9), mix(S.b.wall[1], S.stone[1], 0.35));
      g.rect(x, y + h - 6, w, 6, S.b.wall[0]);
      hline(g, x, y + h - 6, w, S.b.wall[2]);
      for (let xx = x; xx < x + w - 2; xx += 6) {
        g.rect(xx, y + h - 9, 4, 3, S.b.wall[0]);
        hline(g, xx, y + h - 9, 4, S.b.wall[2]);
      }
      if (alt) for (let xx = x + 1; xx < x + w - 2; xx += 4) g.rect(xx, y + h - 3, 2, 2, S.b.roof[0]);
      hline(g, x, y + h - 1, w, S.b.wall[1]);
    });
  },
  // a hand of snow on dark boards, icicles at the eaves
  snow(s, S, x, y, w, h) {
    part(s, (g) => {
      const inset = Math.min(9, Math.floor(h * 0.5));
      for (let yy = 0; yy < h - 2; yy += 1) {
        const cutIn = Math.round(inset * (1 - yy / Math.max(1, h - 3)));
        for (let xx = x + cutIn; xx < x + w - cutIn; xx += 1) g.px(xx, y + yy, yy < 2 ? "#ffffff" : noise(xx >> 2, yy >> 1, w) < 0.14 ? S.b.roof[1] : S.b.roof[0]);
      }
      for (let xx = x; xx < x + w; xx += 1) {
        const low = Math.round(Math.sin(xx * 0.55) + Math.sin(xx * 0.23 + 1));
        g.rect(xx, y + h - 3, 1, 2 + low, S.b.roof[1]);
        g.px(xx, y + h - 1 + Math.max(0, low), S.b.trim);
      }
    });
    for (let xx = x + 3; xx < x + w - 2; xx += 5 + (xx % 3)) vline(s, xx, y + h + 1, 1 + (xx % 3), "#d3ecf8");
  },
  // a flat top with machines on it and a lit edge
  neon(s, S, x, y, w, h, { alt }) {
    part(s, (g) => {
      const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
      g.rect(x, y, w, h, light);
      g.rect(x + 2, y + 2, w - 4, Math.max(1, h - 5), base);
      g.rect(x + 2, y + 2, w - 4, 1, dark);
      if (h > 9) {
        g.rect(x + 6, y + 4, 8, 4, S.metal[0]);
        hline(g, x + 7, y + 5, 6, S.metal[2]);
        g.rect(x + w - 16, y + 3, 5, 5, S.metal[1]);
      }
    });
    hline(s, x, y + h - 2, w, alt ? S.b.sign : S.b.accent);
    hline(s, x, y + h - 1, w, withAlpha(alt ? S.b.sign : S.b.accent, 0.45));
  },
  // a sawtooth roof, glass on the steep side
  rust(s, S, x, y, w, h, { alt }) {
    const teeth = Math.max(1, Math.round(w / 22));
    const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
    part(s, (g) => {
      for (let i = 0; i < teeth; i += 1) {
        const x0 = x + Math.round((i * w) / teeth);
        const x1 = x + Math.round(((i + 1) * w) / teeth);
        const glassW = Math.min(7, Math.floor((x1 - x0) / 3));
        poly(g, [[x0, y + h], [x0, y + h - 3], [x1 - glassW, y], [x1, y + 2], [x1, y + h]], (px, py) => ((px - x0) % 4 === 3 ? dark : base));
        line(g, x0, y + h - 4, x1 - glassW - 1, y, light);
        for (let yy = y + 1; yy < y + h; yy += 1) for (let xx = x1 - glassW; xx < x1; xx += 1) if (yy - y > (xx - x1 + glassW) * 0.3) g.px(xx, yy, xx === x1 - glassW || xx === x1 - 1 || (yy - y) % 5 === 4 ? dark : yy - y < h * 0.5 ? "#ffd98a" : S.b.glass);
      }
    });
    hline(s, x, y + h - 1, w, S.metal[1]);
    hline(s, x, y + h, w, K);
  },
  // corrugated sheet, bent over
  harbor(s, S, x, y, w, h, { alt }) {
    const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
    part(s, (g) => {
      for (let yy = 0; yy < h; yy += 1) {
        const cutIn = yy < 4 ? [5, 3, 2, 1][yy] : 0;
        for (let xx = x + cutIn; xx < x + w - cutIn; xx += 1) {
          const rib = (xx - x) % 4;
          g.px(xx, y + yy, yy < h * 0.3 ? (rib === 3 ? base : light) : yy > h - 3 ? dark : rib === 3 ? dark : rib === 0 && yy < h * 0.7 ? light : base);
        }
      }
    });
    hline(s, x, y + h - 1, w, "#f2f7f8");
    hline(s, x, y + h, w, K);
  },
  // a pressure hull: a long white tube, ribs, a row of small lights
  orbit(s, S, x, y, w, h, { alt }) {
    part(s, (g) => {
      const r = Math.min(8, Math.floor(h * 0.7));
      for (let yy = 0; yy < h; yy += 1) {
        const cutIn = yy < r ? Math.round(r - Math.sqrt(r * r - (r - yy - 0.5) ** 2)) : 0;
        const u = yy / h;
        hline(g, x + cutIn, y + yy, w - cutIn * 2, u < 0.18 ? "#ffffff" : u < 0.62 ? S.b.roof[0] : u < 0.86 ? S.b.roof[1] : S.metal[1]);
      }
      for (let xx = x + 12; xx < x + w - 8; xx += 14) {
        vline(g, xx, y, h, S.metal[1]);
        vline(g, xx + 1, y, h, "#ffffff");
      }
      if (alt) g.rect(x + 1, y + Math.floor(h * 0.45), w - 2, 3, S.b.roof2[0]);
    });
  },
  // the rock itself, left hanging over the house; or split logs lashed with rope
  cave(s, S, x, y, w, h, { alt }) {
    if (alt) {
      const [base, dark, light] = S.b.roof2;
      part(s, (g) => {
        for (let yy = 0; yy < h; yy += 1) {
          const row = yy % 5;
          const cutIn = Math.round((1 - yy / h) * Math.min(6, h * 0.4)) + (Math.floor(yy / 5) % 2 ? 0 : 1);
          for (let xx = x + cutIn; xx < x + w - cutIn; xx += 1) g.px(xx, y + yy, row === 4 ? dark : row === 0 ? light : noise(xx >> 2, Math.floor(yy / 5), w) < 0.2 ? mix(base, dark, 0.5) : base);
        }
      });
      for (let xx = x + 9; xx < x + w - 6; xx += Math.max(12, Math.round(w / 5))) for (let yy = y + 1; yy < y + h; yy += 1) s.rect(xx, yy, 2, 1, yy % 2 ? "#d8b074" : "#a07c48");
      hline(s, x, y + h - 1, w, dark);
      hline(s, x, y + h, w, K);
      return;
    }
    const [base, dark, light] = S.b.roof;
    rock(s, S, (g, tone) => {
      for (let xx = 0; xx < w; xx += 1) {
        const side = Math.min(xx, w - 1 - xx);
        const round = side < 7 ? Math.round((7 - side) ** 2 * 0.13 * Math.min(1, h / 16)) : 0;
        const top = y + round + Math.round(noise(xx >> 2, w, 3) * 2.4);
        const drip = (xx + w) % 9;
        const low = y + h - 1 + (drip === 4 ? 3 : drip === 3 || drip === 5 ? 1 : 0) - (side < 2 ? 1 : 0);
        for (let yy = top; yy <= low; yy += 1) g.px(x + xx, yy, yy < top + 2 ? light : yy > y + h - 3 ? dark : tone(xx, yy - y, [base, dark, light]));
      }
    });
    // a few crystals grow in it
    for (let i = 0; i < Math.floor(w / 26); i += 1) {
      const cx = x + 9 + i * 26 + Math.floor(noise(i, w, 2) * 8);
      const low = y + Math.round(h * 0.7);
      crystal(s, cx + 4, low, 4, Math.min(5, h - 5));
      crystal(s, cx, low + 1, 4, Math.min(8, h - 3));
    }
  },
  // a shell, its ribs spread like a fan; a line of light where the wall should carry it
  rift(s, S, x, y, w, h, { alt }) {
    const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
    const cx = x + w / 2;
    part(s, (g) => {
      const deep = h * 1.5 + w * 0.12; // the fan opens from below the eaves
      for (let xx = 0; xx < w; xx += 1) {
        const u = (xx + 0.5 - w / 2) / (w / 2);
        const top = y + Math.round((1 - Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3))) * h * 0.8);
        for (let yy = top; yy < y + h - 2; yy += 1) {
          const a = Math.atan2(x + xx + 0.5 - cx, y + deep - yy) * (4 + w / 22);
          const rib = ((a % 1) + 1) % 1;
          g.px(x + xx, yy, yy === top ? "#ffffff" : rib < 0.16 ? dark : rib < 0.42 ? light : yy > y + h - 5 ? mix(base, dark, 0.5) : base);
        }
      }
    });
    hline(s, x + 1, y + h - 1, w - 2, "#ffffff");
    hline(s, x + 1, y + h, w - 2, withAlpha(S.b.glow, 0.75));
  },
};
// Broken stone in three tones: draw(g, tone) paints with tone(x, y, [base, dark, light]). Every piece of it is lit from the
// top left and ends in a crack.
const PIECE = 9; // px
function facet(x, y) {
  let [near, next, dx, dy, id] = [99, 99, 0, 0, 0];
  const [cx, cy] = [Math.floor(x / PIECE), Math.floor(y / PIECE)];
  for (let j = cy - 1; j <= cy + 1; j += 1) for (let i = cx - 1; i <= cx + 1; i += 1) {
    const [px, py] = [(i + noise(i, j, 21)) * PIECE, (j + noise(i, j, 22)) * PIECE];
    const d = Math.hypot((x - px) * 0.86, y - py);
    if (d < near) [next, near, dx, dy, id] = [near, d, x - px, y - py, noise(i, j, 23)];
    else if (d < next) next = d;
  }
  if (next - near < 0.9) return -1;
  return Math.max(0, Math.min(1, 0.5 - (dx + dy) * 0.07 + (id - 0.5) * 0.5));
}
export function rock(s, S, draw, ring = K) {
  part(s, (g) => draw(g, (x, y, [base, dark, light]) => {
    const k = facet(x, y);
    return k < 0 ? mix(base, dark, 0.95) : k > 0.74 ? mix(base, light, 0.6) : k > 0.34 ? base : mix(base, dark, 0.6);
  }), ring);
}
// A crystal that shines, standing on (x, y).
export function crystal(s, x, y, w, h, [dark, base, light] = ["#1f8f8a", "#5fe0d0", "#d8fff8"], ring = K) {
  part(s, (g) => {
    for (let yy = 0; yy < h; yy += 1) {
      const half = yy < w * 0.7 ? Math.max(1, Math.ceil(((yy + 1) / (w * 0.7)) * (w / 2))) : w / 2;
      const x0 = Math.round(x + w / 2 - half);
      const x1 = Math.round(x + w / 2 + half);
      for (let xx = x0; xx < x1; xx += 1) g.px(xx, y - h + yy, xx === x0 ? light : xx >= x1 - Math.max(1, w * 0.34) ? dark : base);
    }
  }, ring);
}
export function roof(s, S, x, y, w, h, { alt = false } = {}) {
  ROOF[S.name](s, S, x, y, w, h, { alt });
}

// A gable that faces us: the wall runs up into the point, the roof is the thick edge on both sides.
export function gable(s, S, x, y, w, h, { alt = false, thick = 4 } = {}) {
  const cx = x + w / 2;
  const [base, dark, light] = alt ? S.b.roof2 : S.b.roof;
  part(s, (g) => poly(g, [[cx, y], [x + w, y + h], [x, y + h]], S.b.wall[1]));
  part(s, (g) => {
    const inner = gridSurface(s.w, s.h);
    WALL[S.name](inner, S, x, y, w, h + 8);
    shape(g, x, y, x + w, y + h, (px, py) => Math.abs(px - cx) / (w / 2) <= (py - y) / h, (px, py) => inner.get(px, py) ?? S.b.wall[0]);
  });
  part(s, (g) => {
    const over = 3;
    for (let xx = x - over; xx < x + w + over; xx += 1) {
      const top = Math.round(y - 3 + (Math.abs(xx + 0.5 - cx) / (w / 2)) * h);
      for (let i = 0; i < thick; i += 1) g.px(xx, top + i, i === 0 ? light : i === thick - 1 ? dark : xx < cx ? base : mix(base, dark, 0.5));
    }
  });
}

// ---------------------------------------------------------------- windows, doors, posts, boards, name plates, lamps

export function win(s, S, x, y, w = 8, h = 8, { on = true } = {}) {
  const glass = on ? S.b.glass : mix(S.b.glass, "#20243a", 0.7);
  if (on) pane(s, x, y, w, h, glass, S.name === "harbor" || S.name === "orbit" ? "#ffe9b0" : null);
  switch (S.name) {
    case "sand":
      part(s, (g) => archShape(g, x, y, w, h, glass, { pointed: true }));
      for (let xx = x + 2; xx < x + w - 1; xx += 3) vline(s, xx, y + 2, h - 2, S.wood[1]);
      hline(s, x - 1, y + h, w + 2, S.b.roof[0]);
      break;
    case "neon":
      box(s, x - 1, y - 1, w + 2, h + 2, glass);
      hline(s, x, y, w, "#ffffff");
      hline(s, x, y + Math.floor(h / 2), w, shade(glass, -0.35));
      break;
    case "rust":
      part(s, (g) => archShape(g, x, y, w, h, (px, py) => (py > y + h * 0.55 ? shade(S.b.glass, -0.18) : glass)));
      vline(s, x + Math.floor(w / 2), y, h, S.metal[1]);
      hline(s, x, y + Math.floor(h / 2), w, S.metal[1]);
      break;
    case "harbor": {
      const r = Math.min(w, h) / 2;
      part(s, (g) => oval(g, x + r, y + r, r + 1, r + 1, "#ffffff"));
      oval(s, x + r, y + r, r - 0.4, r - 0.4, [glass, shade(glass, -0.25), "#f4fcff"]);
      break;
    }
    case "orbit":
      part(s, (g) => {
        g.rect(x + 1, y, w - 2, h, glass);
        g.rect(x, y + 1, w, h - 2, glass);
      });
      line(s, x + 1, y + h - 3, x + h - 3, y + 1, "#ffffff");
      hline(s, x + 1, y + h - 1, w - 2, shade(glass, -0.35));
      break;
    case "cave":
      part(s, (g) => archShape(g, x - 1, y - 1, w + 2, h + 2, S.stone[2]));
      archShape(s, x, y, w, h, S.b.trim);
      archShape(s, x + 1, y + 1, w - 2, h - 1, (px, py) => (py < y + h * 0.45 ? shade(glass, 0.35) : glass));
      vline(s, x + Math.floor(w / 2), y + 1, h - 1, S.b.trim);
      hline(s, x - 1, y + h, w + 2, S.stone[0]);
      if (on) glow(s, x + w / 2, y + h / 2, w, S.b.glow, 0.18);
      break;
    case "rift": {
      // a lens, standing on its point
      const lens = (inset) => (px, py) => Math.abs((px - x - w / 2) / (w / 2 + 1 - inset)) <= 1 - ((py - y - h / 2) / (h / 2 + 2 - inset)) ** 2;
      part(s, (g) => shape(g, x - 1, y - 2, x + w + 1, y + h + 2, lens(0), S.gold[0]));
      shape(s, x, y - 1, x + w, y + h + 1, lens(1.2), (px, py) => (px < x + w * 0.4 ? "#e6fffb" : py > y + h * 0.7 ? shade(glass, -0.25) : glass));
      break;
    }
    default: {
      const frame = S.name === "snow" ? "#c99a63" : S.b.trim;
      box(s, x - 1, y - 1, w + 2, h + 2, frame);
      s.rect(x + 1, y + 1, w - 2, h - 2, glass);
      s.px(x + 1, y + 1, "#ffffff");
      vline(s, x + Math.floor(w / 2), y + 1, h - 2, frame);
      hline(s, x + 1, y + Math.floor(h / 2), w - 2, frame);
      if (S.name === "snow") hline(s, x - 1, y - 2, w + 2, "#ffffff");
      else for (let xx = x - 1; xx < x + w + 1; xx += 1) s.px(xx, y + h, ["#e2443f", "#4a8636", "#ffcf4d", "#4a8636"][(xx - x + 5) % 4]);
      if (S.name === "snow") hline(s, x - 1, y + h, w + 2, "#ffffff");
    }
  }
}

export function door(s, S, x, y, w = 14, h = 18) {
  const wood = tone(S.b.door);
  switch (S.name) {
    case "meadow":
    case "snow":
      part(s, (g) => archShape(g, x, y, w, h, (px) => ((px - x) % 4 === 3 ? wood[1] : px < x + 2 ? wood[2] : wood[0])), S.b.trim);
      s.rect(x + w - 4, y + Math.floor(h * 0.6), 2, 2, S.gold[2]);
      hline(s, x, y + Math.floor(h * 0.4), w - 5, S.metal[1]);
      break;
    case "sand":
      part(s, (g) => archShape(g, x - 2, y - 3, w + 4, h + 3, S.b.roof[2], { pointed: true }));
      archShape(s, x, y, w, h, (px, py) => ((px - x) % 5 === 4 ? wood[1] : (py - y) % 6 === 5 ? wood[1] : wood[0]), { pointed: true });
      vline(s, x + Math.floor(w / 2), y + 1, h - 1, K);
      s.px(x + Math.floor(w / 2) - 2, y + Math.floor(h * 0.6), S.gold[2]);
      s.px(x + Math.floor(w / 2) + 2, y + Math.floor(h * 0.6), S.gold[2]);
      break;
    case "neon":
      box(s, x - 1, y - 1, w + 2, h + 1, S.b.door);
      s.rect(x + 1, y + 1, w - 2, h - 2, "#1a1530");
      for (let yy = y + 2; yy < y + h - 1; yy += 1) hline(s, x + 1, yy, w - 2, withAlpha(S.b.door, 0.08 + (0.5 * (yy - y)) / h));
      vline(s, x + Math.floor(w / 2), y + 1, h - 2, "#ffb0d2");
      break;
    case "rust":
      box(s, x - 1, y - 1, w + 2, h + 1, S.metal[0]);
      for (let yy = y + 1; yy < y + h - 1; yy += 3) hline(s, x + 1, yy, w - 2, S.metal[1]);
      for (let xx = x; xx < x + w; xx += 1) s.rect(xx, y + h - 4, 1, 3, ((xx - x) >> 1) % 2 ? K : S.gold[0]);
      vline(s, x, y, h - 1, S.metal[2]);
      break;
    case "harbor":
      box(s, x - 1, y - 1, w + 2, h + 1, wood[0]);
      vline(s, x, y, h - 1, wood[2]);
      vline(s, x + w - 1, y, h - 1, wood[1]);
      vline(s, x + Math.floor(w / 2), y, h - 1, wood[1]);
      s.rect(x + 2, y + 3, 3, 4, S.b.glass);
      s.rect(x + w - 5, y + 3, 3, 4, S.b.glass);
      break;
    case "cave":
      // round planks in a stone ring, iron across
      part(s, (g) => archShape(g, x - 2, y - 2, w + 4, h + 2, (px, py) => ((px + py) % 5 === 0 ? S.stone[1] : S.stone[2])));
      part(s, (g) => archShape(g, x, y, w, h, (px) => ((px - x) % 4 === 3 ? wood[1] : (px - x) % 4 === 0 ? wood[2] : wood[0])));
      for (const yy of [y + Math.floor(h * 0.34), y + Math.floor(h * 0.72)]) hline(s, x, yy, w, S.b.trim);
      s.rect(x + w - 5, y + Math.floor(h * 0.5), 2, 2, S.gold[2]);
      break;
    case "rift":
      // nothing in it but the dark and a few stars
      part(s, (g) => archShape(g, x - 2, y - 3, w + 4, h + 3, (px) => (px < x + w / 2 ? S.gold[2] : S.gold[0]), { pointed: true }));
      archShape(s, x, y, w, h, (px, py) => (noise(px, py, 77) < 0.07 ? "#ffffff" : mix(S.b.water[0], "#ff8ad8", Math.max(0, (py - y) / h - 0.35) * 0.95)), { pointed: true });
      break;
    default:
      part(s, (g) => archShape(g, x - 1, y - 1, w + 2, h + 1, S.metal[2]));
      archShape(s, x + 1, y + 1, w - 2, h - 1, (px) => (px < x + w / 2 ? "#5a93e6" : wood[0]));
      vline(s, x + Math.floor(w / 2), y + 2, h - 2, K);
      s.rect(x + Math.floor(w / 2) - 3, y + 5, 2, 3, S.b.glass);
      s.rect(x + Math.floor(w / 2) + 2, y + 5, 2, 3, S.b.glass);
  }
  hline(s, x - 1, y + h - 1, w + 2, K);
}

// The post most signs stand on. Its foot is at y + h.
export function post(s, S, x, y, h) {
  switch (S.name) {
    case "sand":
      pillar(s, x, y, 2, h - 1, S.wood);
      for (let yy = y + 3; yy < y + h - 2; yy += 5) hline(s, x, yy, 2, S.stone[2]);
      break;
    case "snow":
      pillar(s, x, y, 3, h - 1, S.wood);
      s.rect(x - 1, y - 2, 5, 2, "#ffffff");
      s.rect(x - 2, y + h - 2, 7, 2, "#ffffff");
      break;
    case "neon":
      pillar(s, x, y, 2, h - 1, S.metal);
      vline(s, x, y + 2, h - 5, S.b.accent);
      break;
    case "rust":
      pillar(s, x, y, 2, h - 1, S.metal);
      s.rect(x - 2, y + h - 3, 6, 3, K);
      hline(s, x - 1, y + h - 2, 4, S.metal[2]);
      break;
    case "harbor":
      pillar(s, x, y, 2, h - 1, ["#f2f7f8", "#b4c0c5", "#ffffff"]);
      for (let yy = y + 2; yy < y + h - 2; yy += 6) s.rect(x, yy, 2, 3, S.b.accent === "#ff9a1a" ? S.b.door : S.b.accent);
      break;
    case "orbit":
      pillar(s, x, y, 2, h - 1, S.stone);
      s.rect(x - 2, y + h - 2, 6, 2, K);
      hline(s, x - 1, y + h - 2, 4, S.metal[0]);
      break;
    case "cave":
      // a prop with rope round it, wedged between stones
      pillar(s, x, y, 3, h - 1, S.wood);
      for (let yy = y + 3; yy < y + h - 4; yy += 7) {
        hline(s, x, yy, 3, "#e0bd84");
        hline(s, x, yy + 1, 3, "#a07c48");
      }
      part(s, (g) => {
        g.rect(x - 2, y + h - 3, 3, 3, S.stone[0]);
        g.rect(x + 2, y + h - 2, 3, 2, S.stone[1]);
      });
      break;
    case "rift":
      // pieces of a post, each a little above the next
      for (let yy = 0; yy < h - 2; yy += 5) {
        s.rect(x - 1, y + yy, 4, Math.min(5, h - 2 - yy), K);
        s.rect(x, y + yy, 2, Math.min(4, h - 2 - yy), S.stone[0]);
        vline(s, x, y + yy, Math.min(4, h - 2 - yy), "#ffffff");
        if (yy) hline(s, x, y + yy - 1, 2, S.b.glass);
      }
      hline(s, x - 2, y + h - 1, 6, withAlpha(S.b.glass, 0.7));
      break;
    default:
      pillar(s, x, y, 2, h - 1, S.wood);
      s.px(x - 1, y + h - 1, "#73b352");
      s.px(x + 3, y + h - 2, "#73b352");
  }
}

// A board to write on. fill: the colour of its face (a sign's status); without it, the place's own material.
export function board(s, S, x, y, w, h, fill = null) {
  switch (S.name) {
    case "meadow":
      box(s, x, y, w, h, S.wood[0]);
      hline(s, x + 1, y + 1, w - 2, S.wood[2]);
      s.rect(x + 2, y + 2, w - 4, h - 4, fill ?? "#e8d3a4");
      if (!fill) for (let yy = y + 5; yy < y + h - 3; yy += 5) hline(s, x + 2, yy, w - 4, "#d6bc88");
      for (const [cx, cy] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) s.px(cx, cy, S.gold[2]);
      break;
    case "sand":
      part(s, (g) => {
        g.rect(x + 1, y + 1, w - 2, h - 2, S.b.roof[0]);
        for (let xx = x + 3; xx < x + w - 4; xx += 4) for (const yy of [y + 1, y + h - 2]) g.rect(xx, yy, 2, 1, S.gold[2]);
        g.rect(x + 3, y + 3, w - 6, h - 6, fill ?? "#f3dfb2");
        g.rect(x + Math.floor(w / 2) - 3, y - 1, 6, 2, S.gold[0]);
      });
      break;
    case "snow":
      box(s, x, y, w, h, S.wood[0]);
      hline(s, x + 1, y + h - 2, w - 2, S.wood[1]);
      s.rect(x + 2, y + 2, w - 4, h - 4, fill ?? "#a87449");
      if (!fill) for (let yy = y + 5; yy < y + h - 3; yy += 4) hline(s, x + 2, yy, w - 4, S.wood[0]);
      part(s, (g) => {
        g.rect(x, y - 1, w, 2, "#ffffff");
        g.rect(x + 3, y - 2, w - 9, 1, "#ffffff");
        for (let xx = x + 1; xx < x + w - 1; xx += 1) if (noise(xx >> 1, 2, w) < 0.5) g.px(xx, y + 1, "#dce8f4");
      });
      break;
    case "neon":
      for (let i = 2; i > 0; i -= 1) box(s, x - i, y - i, w + i * 2, h + i * 2, null, withAlpha(fill ?? S.b.accent, 0.16 * (3 - i)));
      box(s, x, y, w, h, "#17132b", fill ?? S.b.accent);
      hline(s, x + 1, y, w - 2, shade(fill ?? S.b.accent, 0.5));
      if (fill) s.rect(x + 2, y + 2, w - 4, h - 4, mix("#17132b", fill, 0.35));
      break;
    case "rust":
      box(s, x, y, w, h, S.metal[0]);
      hline(s, x + 1, y + 1, w - 2, S.metal[2]);
      vline(s, x + w - 2, y + 1, h - 2, S.metal[1]);
      if (fill) s.rect(x + 3, y + 3, w - 6, h - 6, fill);
      else {
        s.rect(x + 3, y + 3, w - 6, h - 6, S.metal[1]);
        s.rect(x + 3, y + h - 4, w - 6, 1, "#a8501e");
      }
      for (const [cx, cy] of [[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + h - 3], [x + w - 3, y + h - 3]]) {
        s.rect(cx, cy, 2, 2, "#c96a30");
        s.px(cx, cy, "#ffb06a");
      }
      break;
    case "harbor":
      part(s, (g) => {
        g.rect(x + 1, y + 1, w - 2, h - 2, S.b.roof[0]);
        g.rect(x + 3, y + 3, w - 6, h - 6, fill ?? "#f2f7f8");
      });
      for (let xx = x + 2; xx < x + w - 2; xx += 4) for (const yy of [y + 1, y + h - 2]) hline(s, xx, yy, 2, "#e9dcb4");
      break;
    case "cave":
      // a slab, its corners broken off, runes cut into its rim
      part(s, (g) => {
        for (let yy = 0; yy < h; yy += 1) {
          const bite = yy < 3 ? 3 - yy : yy > h - 3 ? yy - h + 3 : 0;
          for (let xx = bite; xx < w - Math.max(0, bite - 1); xx += 1) g.px(x + xx, y + yy, yy === 0 || xx === bite ? S.stone[2] : yy > h - 2 || xx > w - 3 ? S.stone[1] : S.stone[0]);
        }
      });
      s.rect(x + 3, y + 3, w - 6, h - 6, fill ?? "#4b3f3c");
      hline(s, x + 3, y + 3, w - 6, fill ? shade(fill, -0.3) : "#352b2a");
      for (let xx = x + 5; xx < x + w - 5; xx += 5) for (const yy of [y + 1, y + h - 2]) s.rect(xx, yy, 1 + ((xx >> 1) % 2), 1, S.b.accent);
      break;
    case "rift": {
      // a pane in the air, four golden corners that don't touch it
      part(s, (g) => {
        g.rect(x + 2, y + 1, w - 4, h - 2, "#f0e8ff");
        g.rect(x + 1, y + 2, w - 2, h - 4, "#f0e8ff");
        g.rect(x + 2, y + 2, w - 4, h - 4, fill ?? "#2a1850");
      });
      if (!fill) for (let i = 0; i < Math.floor((w * h) / 70); i += 1) s.px(x + 3 + Math.floor(noise(i, w, 3) * (w - 6)), y + 3 + Math.floor(noise(h, i, 5) * (h - 6)), i % 3 ? "#8f78cc" : "#ffffff");
      else for (let xx = 0; xx < 5; xx += 1) line(s, x + 4 + xx, y + 2, x + 4 + xx - Math.min(4, h - 5), y + 2 + Math.min(4, h - 5), withAlpha("#ffffff", 0.35));
      for (const [cx, cy, dx, dy] of [[x - 1, y - 1, 1, 1], [x + w, y - 1, -1, 1], [x - 1, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        hline(s, dx > 0 ? cx : cx - 3, cy, 4, S.gold[0]);
        vline(s, cx, dy > 0 ? cy : cy - 3, 4, S.gold[0]);
        s.px(cx, cy, S.gold[2]);
      }
      break;
    }
    default:
      part(s, (g) => {
        g.rect(x + 2, y + 1, w - 4, h - 2, S.b.wall[0]);
        g.rect(x + 1, y + 2, w - 2, h - 4, S.b.wall[0]);
        hline(g, x + 2, y + 1, w - 4, "#ffffff");
        g.rect(x + 3, y + 3, w - 6, h - 6, fill ?? "#1c3464");
      });
      if (!fill) for (let yy = y + 4; yy < y + h - 4; yy += 3) hline(s, x + 3, yy, w - 6, "#24427a");
      s.rect(x + w - 6, y + h - 2, 3, 1, S.b.roof2[0]);
  }
}

// The small name plate on a building, in the 3x5 font, centred on cx.
export function plate(s, S, label, cx, y, { ink = null } = {}) {
  const [fill, pen, rim] = S.plate;
  const tw = textWidth(label, "3x5");
  const x = cx - Math.ceil(tw / 2) - 4;
  const w = tw + 8;
  if (S.name === "rift") {
    part(s, (g) => {
      g.rect(x + 1, y, w - 2, 9, rim);
      g.rect(x, y + 1, w, 7, rim);
    });
    s.rect(x + 1, y + 1, w - 2, 7, fill);
    return text(s, label, cx - Math.ceil(tw / 2), y + 2, ink ?? pen, { font: "3x5" });
  }
  box(s, x, y, w, 9, fill, S.name === "neon" ? rim : K);
  if (S.name === "harbor") for (const px of [x + 1, x + w - 3]) s.rect(px, y + 1, 2, 7, rim);
  else if (S.name === "neon") hline(s, x + 1, y + 9, w - 2, withAlpha(rim, 0.4));
  else {
    hline(s, x + 1, y + 1, w - 2, mix(fill, rim, 0.55));
    for (const px of [x + 1, x + w - 2]) s.px(px, y + 4, rim);
  }
  if (S.name === "snow") {
    hline(s, x, y - 1, w, "#ffffff");
    s.rect(x + 2, y, w - 6, 1, "#ffffff");
  }
  text(s, label, cx - Math.ceil(tw / 2), y + 2, ink ?? pen, { font: "3x5" });
}

// A lamp head with its light; y is the lamp's middle.
export function lamp(s, S, x, y, { on = true, color = null } = {}) {
  const light = color ?? S.b.glow;
  if (on) glow(s, x + 0.5, y + 0.5, S.b.night ? 7 : 5, light, S.b.night ? 0.4 : 0.28);
  const body = on ? light : shade(light, -0.55);
  if (S.name === "rift") {
    part(s, (g) => oval(g, x + 0.5, y + 0.5, 2.5, 2.5, body));
    s.rect(x - 1, y - 1, 2, 2, on ? "#ffffff" : shade(body, 0.3));
    for (const [dx, dy] of [[-4, 1], [-3, 2], [3, -1], [4, -2]]) s.px(x + dx, y + dy, S.b.water[1]);
  } else if (S.name === "cave") {
    // a miner's lantern
    part(s, (g) => {
      g.rect(x - 1, y - 3, 3, 1, S.metal[2]);
      g.rect(x - 2, y - 2, 5, 1, S.metal[0]);
      g.rect(x - 2, y - 1, 5, 3, body);
      g.rect(x - 2, y + 2, 5, 1, S.metal[1]);
    });
    vline(s, x, y - 1, 3, on ? "#fff6dc" : body);
    s.px(x - 2, y, S.metal[1]);
    s.px(x + 2, y, S.metal[1]);
  } else if (S.name === "neon" || S.name === "orbit") {
    box(s, x - 2, y - 2, 5, 5, body);
    s.px(x - 1, y - 1, "#ffffff");
  } else if (S.name === "harbor" || S.name === "rust") {
    part(s, (g) => {
      g.rect(x - 2, y - 2, 5, 2, S.metal[0]);
      g.rect(x - 1, y, 3, 2, body);
    });
    s.px(x - 1, y - 2, S.metal[2]);
  } else {
    part(s, (g) => {
      g.rect(x - 1, y - 2, 3, 5, body);
      g.rect(x, y - 3, 1, 1, S.wood[1]);
    });
    hline(s, x - 1, y - 2, 3, S.name === "sand" ? S.gold[0] : S.wood[1]);
    s.px(x - 1, y, "#ffffff");
  }
}

export function flag(s, S, x, y, h, f = 0, color = null) {
  pillar(s, x, y, 1, h, S.name === "neon" ? S.metal : S.name === "cave" ? S.wood : ["#d8d2c4", "#a59d8c", "#ffffff"]);
  const cloth = color ?? S.b.accent;
  part(s, (g) => {
    for (let xx = 0; xx < 10; xx += 1) {
      const wave = Math.round(Math.sin((xx + f * 3) * 0.75) * (xx / 9));
      g.rect(x + 1 + xx, y + 1 + wave, 1, 6, xx % 5 === 4 ? shade(cloth, -0.25) : cloth);
      g.px(x + 1 + xx, y + 1 + wave, shade(cloth, 0.3));
    }
  });
}

// ---------------------------------------------------------------- the marks: scroll (what we build), disc door (data)

export function scroll(s, cx, cy, seal = "#e2443f") {
  part(s, (g) => {
    g.rect(cx - 7, cy - 4, 14, 9, "#fff6dc");
    g.rect(cx - 9, cy - 5, 3, 11, "#e9d3a0");
    g.rect(cx + 6, cy - 5, 3, 11, "#e9d3a0");
  });
  for (const [yy, w] of [[-2, 9], [0, 7], [2, 4]]) hline(s, cx - 5, cy + yy, w, "#b89a62");
  s.rect(cx + 1, cy + 2, 3, 3, seal);
  s.px(cx + 1, cy + 2, shade(seal, 0.4));
}

// The strongroom's round door: three rings of stored discs and a wheel in the middle.
export function discDoor(s, S, cx, cy, r, f = 0) {
  part(s, (g) => oval(g, cx, cy, r, r, S.metal));
  shape(s, cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) <= r - 2.4, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d > r - 3.4) return K;
    return Math.floor(d) % 3 === 2 ? "#234a8e" : x + y < cx + cy - 2 ? "#5a93e6" : "#3d7bd9";
  });
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + (f / 4) * (Math.PI / 3);
    s.rect(Math.round(cx + Math.cos(a) * (r * 0.52) - 1), Math.round(cy + Math.sin(a) * (r * 0.52) - 1), 2, 2, "#c8f4ff");
  }
  part(s, (g) => oval(g, cx, cy, 2.6, 2.6, S.gold));
}

// ---------------------------------------------------------------- bigger building parts

// A pointed roof on a tower: its left side in the light, rows of tiles.
export function spire(s, cx, y, w, h, tones, { rows = 4, flare = 0 } = {}) {
  part(s, (g) => {
    for (let yy = 0; yy < h; yy += 1) {
      const u = (yy + 1) / h;
      const half = Math.max(0.5, (w / 2) * (flare ? u ** (1 + flare) : u));
      for (let xx = Math.round(cx - half); xx < Math.round(cx + half); xx += 1) {
        const side = xx < cx - half * 0.45 ? tones[2] : xx < cx + half * 0.15 ? tones[0] : tones[1];
        g.px(xx, y + yy, rows && yy % rows === rows - 1 ? shade(side, -0.22) : side);
      }
    }
  });
}
// An onion or half dome on its drum, with a gold tip.
export function dome(s, cx, base, rx, ry, tones, { tip = null, onion = false } = {}) {
  part(s, (g) => {
    if (!onion) return oval(g, cx, base, rx, ry, tones, { top: true });
    for (let yy = 0; yy < ry; yy += 1) {
      const u = (yy + 0.5) / ry; // 0 at the tip
      const half = Math.max(0.6, rx * (u < 0.62 ? Math.sin((u / 0.62) * Math.PI * 0.5) ** 1.35 * 1.06 : 1.06 - (u - 0.62) * 0.55));
      for (let xx = Math.round(cx - half); xx < Math.round(cx + half); xx += 1) {
        const v = (xx + 0.5 - cx) / rx;
        const rib = Math.abs(((v * 3.2) % 1) + 0.0) < 0.12;
        g.px(xx, base - ry + yy, v < -0.45 && u > 0.2 ? tones[2] : v > 0.35 ? tones[1] : rib ? tones[1] : tones[0]);
      }
    }
  });
  if (tip) {
    const top = base - ry;
    part(s, (g) => {
      g.rect(cx, top - 5, 1, 5, tip[0]);
      g.rect(cx - 1, top - 3, 3, 2, tip[2]);
    });
  }
}
export function clock(s, cx, cy, r, rim, f = 0) {
  part(s, (g) => oval(g, cx, cy, r, r, rim));
  oval(s, cx, cy, r - 1.4, r - 1.4, "#fff8e4");
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  vline(s, x, y - Math.floor(r * 0.55), Math.floor(r * 0.55) + 1, K);
  if (f % 2) hline(s, x, y, Math.floor(r * 0.5) + 1, "#b5402f");
  else line(s, x, y, x + Math.floor(r * 0.4), y + Math.floor(r * 0.35), "#b5402f");
}
export function dish(s, cx, cy, r, tones, blink = false) {
  part(s, (g) => {
    line(g, cx, cy, cx + 1, cy + r + 3, tones[1], 2);
    shape(g, cx - r, cy - r, cx + r, cy + r, (x, y) => {
      const a = (x - cx) * 0.7 + (y - cy) * 0.7;
      const b = (x - cx) * 0.7 - (y - cy) * 0.7;
      return (a / (r * 0.5)) ** 2 + (b / r) ** 2 <= 1;
    }, (x, y) => (x + y < cx + cy ? tones[2] : tones[0]));
    line(g, cx, cy, cx - r * 0.6, cy - r * 0.6, tones[1]);
  });
  s.px(Math.round(cx - r * 0.6), Math.round(cy - r * 0.6), blink ? "#ff6a4d" : "#7a2a22");
}
export function column(s, S, x, y, w, h, tones = S.stone) {
  pillar(s, x, y + 2, w, h - 4, tones);
  box(s, x - 2, y - 1, w + 4, 4, tones[0]);
  hline(s, x - 1, y, w + 2, tones[2]);
  box(s, x - 2, y + h - 3, w + 4, 4, tones[1]);
}
// Blocks of stone, a course at a time.
export function blocks(s, x, y, w, h, tones, { bw = 10, bh = 5 } = {}) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  for (let yy = 0; yy < h; yy += 1) {
    const row = Math.floor(yy / bh);
    for (let xx = 0; xx < w; xx += 1) {
      const u = (xx + (row % 2 ? bw / 2 : 0)) % bw;
      s.px(x + xx, y + yy, yy % bh === bh - 1 || u === bw - 1 ? tones[1] : yy % bh === 0 || u === 0 ? tones[2] : tones[0]);
    }
  }
}
export function steps(s, x, y, w, n, tones) {
  for (let i = 0; i < n; i += 1) {
    s.rect(x - i * 2 - 1, y + i * 2, w + i * 4 + 2, 3, K);
    hline(s, x - i * 2, y + i * 2, w + i * 4, tones[2]);
    hline(s, x - i * 2, y + i * 2 + 1, w + i * 4, tones[0]);
  }
}
// Iron plates with rivets.
export function plates(s, x, y, w, h, tones, { size = 12 } = {}) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  s.rect(x, y, w, h, tones[0]);
  vline(s, x, y, h, tones[2]);
  hline(s, x, y, w, tones[2]);
  s.rect(x + w - 2, y, 2, h, tones[1]);
  for (let yy = y + size - 1; yy < y + h; yy += size) hline(s, x, yy, w, tones[1]);
  for (let yy = y + 2; yy < y + h - 1; yy += size) for (let xx = x + 2; xx < x + w - 2; xx += 5) s.px(xx, yy, tones[1]);
}
export function pipe(s, points, tones) {
  part(s, (g) => {
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const flat = y0 === y1;
      g.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + 3, Math.abs(y1 - y0) + 3, tones[0]);
      if (flat) {
        hline(g, Math.min(x0, x1), y0, Math.abs(x1 - x0) + 3, tones[2]);
        hline(g, Math.min(x0, x1), y0 + 2, Math.abs(x1 - x0) + 3, tones[1]);
      } else {
        vline(g, x0, Math.min(y0, y1), Math.abs(y1 - y0) + 3, tones[2]);
        vline(g, x0 + 2, Math.min(y0, y1), Math.abs(y1 - y0) + 3, tones[1]);
      }
    }
  });
}
export function chimney(s, x, y, w, h, tones, bands = 0) {
  pillar(s, x, y, w, h, tones);
  for (let yy = y + 5; bands && yy < y + h - 2; yy += bands) hline(s, x, yy, w, tones[1]);
  box(s, x - 2, y - 2, w + 4, 4, tones[0]);
  hline(s, x - 1, y - 1, w + 2, tones[2]);
}
export function snowline(s, x, y, w) {
  for (let xx = x; xx < x + w; xx += 1) {
    const up = Math.round(1 + Math.sin(xx * 0.45) + Math.sin(xx * 0.17 + 2));
    if (up > 0) s.rect(xx, y - up, 1, up + 1, "#ffffff");
    s.px(xx, y + 1, "#c9d4e3");
  }
}
export function bush(s, x, y, w, tones = ["#4a8636", "#33652a", "#73b352"]) {
  part(s, (g) => {
    oval(g, x + w * 0.3, y - 3, w * 0.32, 4, tones);
    oval(g, x + w * 0.68, y - 4, w * 0.34, 5, tones);
  });
}
// A string of small flags between two points.
export function bunting(s, x0, y0, x1, y1, depth, colors, step = 6) {
  sag(x0, y0, x1, y1, depth, (x, y, i) => {
    s.px(x, y, K);
    if (i % step === 2) {
      const c = colors[Math.floor(i / step) % colors.length];
      s.rect(x, y + 1, 4, 2, c);
      s.rect(x + 1, y + 3, 2, 1, c);
      s.px(x, y + 1, shade(c, 0.35));
    }
  });
}
export const NAUTICAL = ["#e2443f", "#f2f7f8", "#2f5fb3", "#ffcf4d"];

// ---------------------------------------------------------------- small marks, odds and ends

export function star(s, cx, cy, color) {
  s.rect(cx - 1, cy - 4, 2, 8, color);
  s.rect(cx - 4, cy - 1, 8, 2, color);
  s.rect(cx - 2, cy - 2, 4, 4, color);
}
export function note(s, x, y, color) {
  x = Math.round(x);
  y = Math.round(y);
  s.rect(x, y + 3, 2, 2, color);
  vline(s, x + 2, y, 4, color);
  s.px(x + 3, y + 1, color);
}
export function tick(s, x, y, color) {
  for (const [dx, dy] of [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]) s.rect(x + dx, y + dy - 1, 1, 2, color);
}
export const signText = (s, label, cx, y, color, options) => outlinedText(s, label, cx - Math.ceil(textWidth(label) / 2), y, color, K, options);
export const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
export const isObject = (value) => value !== null && typeof value === "object";
export function sparkle(s, x, y, size, color = "#ffffff") {
  hline(s, x - size, y, size * 2 + 1, color);
  vline(s, x, y - size, size * 2 + 1, color);
  if (size > 1) s.rect(x - 1, y - 1, 3, 3, color);
}
