// Loxper city: the things you interact with (the gate, Sveta's stand, the halls, the signs), every task's workshop and
// the site with its crane. Pure painting on a Surface, like world-art.js. Each of the seven environments builds them its
// own way: the shape says what a thing is, the materials and the architecture say where you are.

import { OUTLINE, STATUS_COLOR, box, gridSurface, hashString, hline, mix, noise, outlinedText, shade, text, textWidth, vline, withAlpha, wrapText } from "./world-art.js";
import { BIOMES, LOT, SITE, THING_SIZES } from "./city-kit.js";
import { paintPiece } from "./build-blueprint.js";

const K = OUTLINE;
const FRAME_RATE = 4; // the page's animation clock: four pictures a second

// ---------------------------------------------------------------- materials

// [base, dark, light] per material and place.
const tone = (color, amount = 0.3) => [color, shade(color, -amount), shade(color, amount)];
const SKINS = {
  meadow: { wood: ["#8f5f34", "#61401f", "#bd8a4e"], stone: ["#b3aa9b", "#857c6e", "#dad2c3"], metal: ["#8b8f97", "#5c6068", "#bcc1c9"], gold: ["#d9a13a", "#9a6c1f", "#ffd76a"], cloth: ["#e2443f", "#f6e6c8"], plate: ["#6b4226", "#fff1c8", "#d9a13a"] },
  sand: { wood: ["#8a5730", "#5f3a1e", "#b67c48"], stone: ["#d8b57a", "#a9834e", "#f2dcab"], metal: ["#c08a3a", "#8a5c1f", "#f0c66a"], gold: ["#e0a83a", "#a3701f", "#ffe08a"], cloth: ["#c8663a", "#f8e6c2"], plate: ["#2d6f7e", "#fff0cc", "#e0a83a"] },
  snow: { wood: ["#7d5130", "#53331b", "#a87449"], stone: ["#8d98a8", "#626d7e", "#bcc7d6"], metal: ["#76818f", "#4d5764", "#a9b5c4"], gold: ["#e0a83a", "#9a6c1f", "#ffe08a"], cloth: ["#b5402f", "#f4f8fc"], plate: ["#4a2e1a", "#ffe9a8", "#cfdbe8"] },
  neon: { wood: ["#3b3460", "#221d3b", "#5d538f"], stone: ["#463d70", "#2a2447", "#6a5f9e"], metal: ["#4a4470", "#2c2749", "#7d74b0"], gold: ["#ff5fa2", "#a8326a", "#ffb0d2"], cloth: ["#ff5fa2", "#6ff0dc"], plate: ["#17132b", "#6ff0dc", "#ff5fa2"] },
  rust: { wood: ["#6b4a30", "#46301e", "#8f6a48"], stone: ["#8f5236", "#65371f", "#b8734c"], metal: ["#6b7079", "#43474f", "#9aa1ac"], gold: ["#ffcf4d", "#b8861a", "#fff0a8"], cloth: ["#ffcf4d", "#2b2b30"], plate: ["#33373f", "#ffcf4d", "#8b919b"] },
  harbor: { wood: ["#a0815a", "#6f5638", "#c9ab80"], stone: ["#a9b4b8", "#7b878c", "#d6dfe2"], metal: ["#7d8a94", "#525e68", "#aebac3"], gold: ["#ffcf4d", "#b8861a", "#fff0a8"], cloth: ["#c8402e", "#f2f7f8"], plate: ["#f2f7f8", "#1f4a94", "#c8402e"] },
  orbit: { wood: ["#b7bcc9", "#8389a0", "#e8ebf2"], stone: ["#c3c8d4", "#8e94a5", "#f4f6fb"], metal: ["#9aa0b0", "#666c7d", "#cfd4e0"], gold: ["#f08a3c", "#b05a1c", "#ffbe8a"], cloth: ["#f08a3c", "#f4f6fb"], plate: ["#24427a", "#c8f4ff", "#8fe3ff"] },
};
for (const [name, skin] of Object.entries(SKINS)) Object.assign(skin, { name, b: BIOMES[name] });
const skinOf = (biome) => SKINS[typeof biome === "string" ? biome : biome?.name] ?? SKINS.meadow;

// ---------------------------------------------------------------- the pen

// Copies a picture onto a surface in runs of one colour, so the browser's canvas gets few calls.
function blit(s, g, x = 0, y = 0) {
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
function edge(g, color = K) {
  const { w, h, bytes } = g;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && bytes[(y * w + x) * 4 + 3] > 200;
  const ring = [];
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) ring.push(x, y);
  for (let i = 0; i < ring.length; i += 2) g.px(ring[i], ring[i + 1], color);
}

// Draws one part of a picture and gives it its outline. s is a grid (every painter here works on its own).
function part(s, draw, ring = K) {
  const g = gridSurface(s.w, s.h);
  draw(g);
  if (ring) edge(g, ring);
  blit(s, g);
}

const paintOf = (color, x, y) => (typeof color === "function" ? color(x, y) : color);
function shape(s, x0, y0, x1, y1, inside, color) {
  for (let y = Math.floor(y0); y < y1; y += 1) for (let x = Math.floor(x0); x < x1; x += 1) if (inside(x + 0.5, y + 0.5)) s.px(x, y, paintOf(color, x, y));
}
// An ellipse, lit from the top left when it gets three tones. top: only its upper half (a dome).
function oval(s, cx, cy, rx, ry, color, { top = false } = {}) {
  const tones = Array.isArray(color) ? color : null;
  shape(s, cx - rx, cy - ry, cx + rx, top ? cy : cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, (x, y) => {
    if (!tones) return paintOf(color, x, y);
    const d = ((x + 0.5 - cx) / rx) * 0.62 + ((y + 0.5 - cy) / ry) * (top ? 0.45 : 0.62);
    return d < -0.5 ? tones[2] : d > (top ? 0.18 : 0.42) ? tones[1] : tones[0];
  });
}
function ringShape(s, cx, cy, outer, inner, color) {
  shape(s, cx - outer, cy - outer, cx + outer, cy + outer, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    return d <= outer && d >= inner;
  }, color);
}
function poly(s, points, color) {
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
function line(s, x0, y0, x1, y1, color, thick = 1) {
  const steps = Math.max(1, Math.abs(Math.round(x1) - Math.round(x0)), Math.abs(Math.round(y1) - Math.round(y0)));
  for (let i = 0; i <= steps; i += 1) s.rect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), thick, thick, paintOf(color, i, 0));
}
// A rope or a string of something that hangs between two points.
function sag(x0, y0, x1, y1, depth, each) {
  const steps = Math.max(1, Math.abs(Math.round(x1 - x0)));
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    each(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * depth), i);
  }
}
// A doorway or window with a round (or pointed) top.
function archShape(s, x, y, w, h, color, { pointed = false } = {}) {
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
function glow(s, cx, cy, r, color, strength = 0.35) {
  shape(s, cx - r, cy - r, cx + r, cy + r, (x, y) => Math.hypot(x - cx, y - cy) <= r, (x, y) => withAlpha(color, strength * (1 - Math.floor((Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r) * 3) / 3)));
}
// The shadow a thing throws on the ground, to the bottom right.
function shadow(s, x, y, w, h = 3) {
  for (let i = 0; i < h; i += 1) s.rect(x + 1 + i, y + i, w - 2 - i, 1, withAlpha(K, 0.38 - i * 0.08));
}
const lit = (tones) => (x0, w) => (x) => (x - x0 < w * 0.28 ? tones[2] : x - x0 > w * 0.72 ? tones[1] : tones[0]);
// A round post, pipe or column: light on its left, dark on its right.
function pillar(s, x, y, w, h, tones, ring = K) {
  if (ring) s.rect(x - 1, y - 1, w + 2, h + 2, ring);
  const at = lit(tones)(x, w);
  for (let xx = x; xx < x + w; xx += 1) vline(s, xx, y, h, at(xx));
}
function gear(s, cx, cy, r, tones, turn = 0, hub = K) {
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
function smoke(s, x, y, f, color = "#e8e4ee", frames = 4) {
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

const WALL = {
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
};
// A wall with its outline; the light comes from the left.
function wall(s, S, x, y, w, h) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  WALL[S.name](s, S, x, y, w, h);
}

// ---------------------------------------------------------------- roofs (seen from the front and a little from above)

const ROOF = {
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
};
function roof(s, S, x, y, w, h, { alt = false } = {}) {
  ROOF[S.name](s, S, x, y, w, h, { alt });
}

// A gable that faces us: the wall runs up into the point, the roof is the thick edge on both sides.
function gable(s, S, x, y, w, h, { alt = false, thick = 4 } = {}) {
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

function win(s, S, x, y, w = 8, h = 8, { on = true } = {}) {
  const glass = on ? S.b.glass : mix(S.b.glass, "#20243a", 0.7);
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

function door(s, S, x, y, w = 14, h = 18) {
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
function post(s, S, x, y, h) {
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
    default:
      pillar(s, x, y, 2, h - 1, S.wood);
      s.px(x - 1, y + h - 1, "#73b352");
      s.px(x + 3, y + h - 2, "#73b352");
  }
}

// A board to write on. fill: the colour of its face (a sign's status); without it, the place's own material.
function board(s, S, x, y, w, h, fill = null) {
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
function plate(s, S, label, cx, y, { ink = null } = {}) {
  const [fill, pen, rim] = S.plate;
  const tw = textWidth(label, "3x5");
  const x = cx - Math.ceil(tw / 2) - 4;
  const w = tw + 8;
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
function lamp(s, S, x, y, { on = true, color = null } = {}) {
  const light = color ?? S.b.glow;
  if (on) glow(s, x + 0.5, y + 0.5, S.b.night ? 7 : 5, light, S.b.night ? 0.4 : 0.28);
  const body = on ? light : shade(light, -0.55);
  if (S.name === "neon" || S.name === "orbit") {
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

function flag(s, S, x, y, h, f = 0, color = null) {
  pillar(s, x, y, 1, h, S.name === "neon" ? S.metal : ["#d8d2c4", "#a59d8c", "#ffffff"]);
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

function scroll(s, cx, cy, seal = "#e2443f") {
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
function discDoor(s, S, cx, cy, r, f = 0) {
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
function spire(s, cx, y, w, h, tones, { rows = 4, flare = 0 } = {}) {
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
function dome(s, cx, base, rx, ry, tones, { tip = null, onion = false } = {}) {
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
function clock(s, cx, cy, r, rim, f = 0) {
  part(s, (g) => oval(g, cx, cy, r, r, rim));
  oval(s, cx, cy, r - 1.4, r - 1.4, "#fff8e4");
  const x = Math.floor(cx);
  const y = Math.floor(cy);
  vline(s, x, y - Math.floor(r * 0.55), Math.floor(r * 0.55) + 1, K);
  if (f % 2) hline(s, x, y, Math.floor(r * 0.5) + 1, "#b5402f");
  else line(s, x, y, x + Math.floor(r * 0.4), y + Math.floor(r * 0.35), "#b5402f");
}
function dish(s, cx, cy, r, tones, blink = false) {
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
function column(s, S, x, y, w, h, tones = S.stone) {
  pillar(s, x, y + 2, w, h - 4, tones);
  box(s, x - 2, y - 1, w + 4, 4, tones[0]);
  hline(s, x - 1, y, w + 2, tones[2]);
  box(s, x - 2, y + h - 3, w + 4, 4, tones[1]);
}
// Blocks of stone, a course at a time.
function blocks(s, x, y, w, h, tones, { bw = 10, bh = 5 } = {}) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  for (let yy = 0; yy < h; yy += 1) {
    const row = Math.floor(yy / bh);
    for (let xx = 0; xx < w; xx += 1) {
      const u = (xx + (row % 2 ? bw / 2 : 0)) % bw;
      s.px(x + xx, y + yy, yy % bh === bh - 1 || u === bw - 1 ? tones[1] : yy % bh === 0 || u === 0 ? tones[2] : tones[0]);
    }
  }
}
function steps(s, x, y, w, n, tones) {
  for (let i = 0; i < n; i += 1) {
    s.rect(x - i * 2 - 1, y + i * 2, w + i * 4 + 2, 3, K);
    hline(s, x - i * 2, y + i * 2, w + i * 4, tones[2]);
    hline(s, x - i * 2, y + i * 2 + 1, w + i * 4, tones[0]);
  }
}
// Iron plates with rivets.
function plates(s, x, y, w, h, tones, { size = 12 } = {}) {
  s.rect(x - 1, y - 1, w + 2, h + 2, K);
  s.rect(x, y, w, h, tones[0]);
  vline(s, x, y, h, tones[2]);
  hline(s, x, y, w, tones[2]);
  s.rect(x + w - 2, y, 2, h, tones[1]);
  for (let yy = y + size - 1; yy < y + h; yy += size) hline(s, x, yy, w, tones[1]);
  for (let yy = y + 2; yy < y + h - 1; yy += size) for (let xx = x + 2; xx < x + w - 2; xx += 5) s.px(xx, yy, tones[1]);
}
function pipe(s, points, tones) {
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
function chimney(s, x, y, w, h, tones, bands = 0) {
  pillar(s, x, y, w, h, tones);
  for (let yy = y + 5; bands && yy < y + h - 2; yy += bands) hline(s, x, yy, w, tones[1]);
  box(s, x - 2, y - 2, w + 4, 4, tones[0]);
  hline(s, x - 1, y - 1, w + 2, tones[2]);
}
function snowline(s, x, y, w) {
  for (let xx = x; xx < x + w; xx += 1) {
    const up = Math.round(1 + Math.sin(xx * 0.45) + Math.sin(xx * 0.17 + 2));
    if (up > 0) s.rect(xx, y - up, 1, up + 1, "#ffffff");
    s.px(xx, y + 1, "#c9d4e3");
  }
}
function bush(s, x, y, w, tones = ["#4a8636", "#33652a", "#73b352"]) {
  part(s, (g) => {
    oval(g, x + w * 0.3, y - 3, w * 0.32, 4, tones);
    oval(g, x + w * 0.68, y - 4, w * 0.34, 5, tones);
  });
}
// A string of small flags between two points.
function bunting(s, x0, y0, x1, y1, depth, colors, step = 6) {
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
const NAUTICAL = ["#e2443f", "#f2f7f8", "#2f5fb3", "#ffcf4d"];

// ---------------------------------------------------------------- the four halls

const CHARTER = {
  meadow(s, S, f) {
    shadow(s, 6, 92, 102, 4);
    for (const x of [8, 74]) wall(s, S, x, 60, 30, 32);
    for (const x of [4, 69]) roof(s, S, x, 39, 39, 21);
    for (const x of [14, 26, 79, 91]) win(s, S, x, 68, 8, 9);
    wall(s, S, 40, 34, 32, 58);
    spire(s, 56, 5, 42, 29, S.b.roof);
    flag(s, S, 56, 1, 8, f, S.b.accent);
    clock(s, 56, 45, 7, S.gold, f);
    scroll(s, 56, 58);
    door(s, S, 49, 76, 14, 16);
    plate(s, S, "CHARTER", 56, 66);
    steps(s, 46, 90, 20, 2, S.stone);
    bush(s, 8, 93, 14);
    bush(s, 90, 93, 14);
  },
  sand(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    wall(s, S, 8, 60, 96, 32);
    roof(s, S, 6, 46, 100, 15);
    for (const x of [18, 28, 76, 86]) win(s, S, x, 70, 7, 11);
    for (const x of [6, 99]) {
      pillar(s, x, 26, 7, 66, S.b.wall);
      for (const y of [32, 50, 70]) s.rect(x, y, 7, 2, S.b.roof[0]);
      box(s, x - 3, 24, 13, 4, S.b.wall[0]);
      dome(s, x + 3.5, 24, 5, 10, S.b.roof, { tip: S.gold, onion: true });
    }
    box(s, 37, 38, 38, 8, S.b.wall[1]);
    for (let x = 40; x < 74; x += 5) s.rect(x, 40, 2, 4, S.b.roof[1]);
    dome(s, 56, 39, 18, 31, S.b.roof, { tip: S.gold, onion: true });
    wall(s, S, 34, 47, 44, 45);
    s.rect(34, 47, 44, 3, S.b.roof[0]);
    for (let x = 35; x < 77; x += 4) s.rect(x, 48, 2, 1, S.gold[2]);
    part(s, (g) => archShape(g, 39, 50, 34, 42, S.b.roof2[1], { pointed: true }));
    archShape(s, 41, 53, 30, 39, mix(S.b.roof2[1], K, 0.35), { pointed: true });
    scroll(s, 56, 61);
    door(s, S, 49, 78, 14, 14);
    plate(s, S, "CHARTER", 56, 67);
    void f;
  },
  snow(s, S, f) {
    shadow(s, 4, 92, 106, 3);
    for (const x of [7, 77]) wall(s, S, x, 66, 28, 26);
    chimney(s, 88, 32, 8, 22, S.stone, 5);
    s.rect(86, 29, 12, 2, "#ffffff");
    smoke(s, 92, 30, f);
    for (const x of [2, 72]) roof(s, S, x, 48, 38, 19);
    for (const x of [12, 23, 82, 93]) win(s, S, x, 74, 7, 8);
    wall(s, S, 32, 54, 48, 38);
    gable(s, S, 31, 12, 50, 42, { thick: 6 });
    clock(s, 56, 36, 7, S.gold, f);
    hline(s, 34, 52, 44, S.b.trim);
    scroll(s, 56, 58);
    door(s, S, 49, 76, 14, 16);
    plate(s, S, "CHARTER", 56, 66);
    for (const x of [40, 72]) lamp(s, S, x, 78);
    snowline(s, 2, 93, 44);
    snowline(s, 66, 93, 44);
  },
  neon(s, S, f) {
    shadow(s, 4, 92, 106, 3);
    wall(s, S, 7, 62, 98, 30);
    roof(s, S, 4, 50, 104, 13);
    for (const x of [7, 104]) vline(s, x, 63, 29, S.b.sign);
    for (const x of [30, 80]) for (let i = 0; i < 3; i += 1) box(s, x - 14 + i * 9, 78, 7, 13, i % 2 ? "#ffe07a" : "#6ff0dc", "#17132b");
    wall(s, S, 22, 36, 68, 15);
    roof(s, S, 20, 27, 72, 10, { alt: true });
    wall(s, S, 40, 22, 32, 70);
    s.rect(40, 22, 32, 4, S.b.roof[2]);
    for (const x of [40, 71]) {
      vline(s, x, 22, 70, S.b.accent);
      vline(s, x === 40 ? 41 : 70, 22, 70, withAlpha(S.b.accent, 0.35));
    }
    // the charter itself, as light over the tower
    const y = 9 + (f % 2);
    for (let i = 0; i < 11; i += 1) hline(s, 56 - 5 - Math.floor(i / 2), 21 - i, 10 + i, withAlpha(S.b.accent, 0.1 + (f % 2) * 0.05));
    box(s, 45, y - 6, 23, 12, withAlpha(S.b.accent, 0.35), S.b.accent);
    for (const [dy, w] of [[-3, 15], [-1, 12], [1, 14], [3, 8]]) hline(s, 49, y + dy, w, "#e9fffb");
    s.rect(38, 56, 36, 1, S.b.sign);
    box(s, 44, 40, 24, 12, "#17132b", S.b.sign);
    scroll(s, 56, 46, S.b.sign);
    door(s, S, 48, 74, 16, 18);
    plate(s, S, "CHARTER", 56, 61);
    for (let i = 0; i < 3; i += 1) hline(s, 44 - i * 2, 92 + i, 24 + i * 4, withAlpha(S.b.sign, 0.5 - i * 0.14));
  },
  rust(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    wall(s, S, 8, 60, 96, 32);
    roof(s, S, 4, 42, 104, 19);
    for (const x of [15, 27, 78, 90]) win(s, S, x, 68, 8, 11);
    pipe(s, [[33, 88], [33, 34], [38, 34]], S.metal);
    plates(s, 40, 26, 32, 66, S.metal);
    spire(s, 56, 8, 40, 17, S.b.roof2, { rows: 3 });
    chimney(s, 54, 4, 4, 8, S.metal);
    gear(s, 56, 38, 10, S.gold, f / 32);
    clock(s, 56, 38, 7, S.metal, f);
    s.rect(42, 52, 28, 13, "#33373f");
    scroll(s, 56, 58);
    door(s, S, 48, 76, 16, 16);
    plate(s, S, "CHARTER", 56, 66);
    for (const x of [43, 69]) lamp(s, S, x, 80);
  },
  harbor(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    wall(s, S, 8, 62, 96, 30);
    roof(s, S, 4, 44, 104, 18);
    for (const x of [14, 25, 80, 91]) win(s, S, x, 69, 9, 9);
    // the lantern room over the roof
    wall(s, S, 48, 24, 16, 20);
    box(s, 45, 22, 22, 4, S.b.wall[2]);
    s.rect(49, 11, 14, 11, K);
    s.rect(50, 12, 12, 9, f % 2 ? "#fff6cf" : S.b.sign);
    for (const x of [53, 58]) vline(s, x, 12, 9, S.metal[1]);
    glow(s, 56, 16, 12, S.b.glow, f % 2 ? 0.35 : 0.18);
    dome(s, 56, 11, 9, 7, S.b.roof2, { tip: S.gold });
    bunting(s, 48, 24, 6, 46, 6, NAUTICAL);
    bunting(s, 64, 24, 106, 46, 6, NAUTICAL);
    wall(s, S, 37, 60, 38, 32);
    gable(s, S, 36, 40, 40, 20, { alt: true });
    scroll(s, 56, 57, S.b.roof2[0]);
    door(s, S, 49, 76, 14, 16);
    plate(s, S, "CHARTER", 56, 65);
    for (const x of [33, 77]) {
      pillar(s, x, 84, 4, 8, S.metal);
      box(s, x - 2, 82, 8, 3, S.metal[2]);
    }
  },
  orbit(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    for (const x of [6, 78]) wall(s, S, x, 68, 28, 24);
    roof(s, S, 3, 55, 36, 14, { alt: true });
    roof(s, S, 73, 55, 36, 14, { alt: true });
    for (const x of [12, 22, 83, 93]) win(s, S, x, 77, 7, 7);
    pillar(s, 55, 4, 2, 20, S.metal);
    for (const y of [9, 14, 19]) hline(s, 52, y, 8, S.metal[0]);
    lamp(s, S, 56, 4, { on: f % 2 === 0, color: "#ff6a4d" });
    dome(s, 56, 74, 33, 52, S.b.wall);
    // the band of windows round the dome
    for (let i = 0; i < 6; i += 1) {
      const x = 31 + i * 8.7;
      const y = 50 + Math.round(((x + 3 - 56) / 26) ** 2 * -3);
      box(s, Math.round(x), y, 7, 8, (i + f) % 6 === 0 ? "#ffffff" : S.b.glass);
      hline(s, Math.round(x) + 1, y + 6, 5, "#4aa9cc");
    }
    for (const x of [44, 56, 68]) vline(s, x, 30, 16, S.b.wall[1]);
    wall(s, S, 32, 66, 48, 26);
    s.rect(32, 66, 48, 2, S.b.roof2[0]);
    dish(s, 91, 45, 9, S.b.wall, f % 2 === 0);
    box(s, 44, 59, 24, 13, S.b.sign);
    scroll(s, 56, 65, S.b.accent);
    door(s, S, 48, 77, 16, 15);
    plate(s, S, "CHARTER", 56, 71);
  },
};

const WORKS = {
  // a water mill
  meadow(s, S, f) {
    shadow(s, 6, 92, 94, 4);
    chimney(s, 20, 20, 8, 22, S.stone, 5);
    smoke(s, 24, 18, f);
    blocks(s, 10, 60, 66, 32, S.stone, { bw: 11, bh: 6 });
    wall(s, S, 10, 44, 66, 18);
    roof(s, S, 5, 22, 76, 23, { alt: true });
    gable(s, S, 28, 18, 30, 18, { alt: true });
    win(s, S, 39, 30, 8, 7);
    win(s, S, 15, 49, 9, 8);
    win(s, S, 60, 49, 9, 8);
    gear(s, 43, 55, 8, S.gold, f / 32);
    door(s, S, 35, 76, 16, 16);
    plate(s, S, "WORKS", 43, 65);
    // the wheel, its trough and the stream it stands in
    s.rect(73, 88, 38, 7, S.b.water[2]);
    for (let y = 88; y < 95; y += 1) for (let x = 74; x < 111; x += 1) s.px(x, y, (x + y * 3 + f * 2) % 9 < 2 ? S.b.water[1] : S.b.water[0]);
    box(s, 62, 42, 34, 5, S.wood[0]);
    hline(s, 63, 43, 32, S.b.water[1]);
    const [cx, cy, r] = [90, 68, 20];
    part(s, (g) => ringShape(g, cx, cy, r, r - 4, S.wood[0]));
    for (let i = 0; i < 8; i += 1) {
      const a = ((i + f / 4) / 8) * Math.PI * 2;
      const at = (d) => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      line(s, ...at(3), ...at(r - 3), S.wood[1], 2);
      const [px, py] = at(r - 1);
      box(s, Math.round(px) - 3, Math.round(py) - 3, 6, 6, S.wood[2]);
    }
    ringShape(s, cx, cy, r - 1.5, r - 3, S.wood[2]);
    part(s, (g) => oval(g, cx, cy, 4, 4, S.metal));
    for (let i = 0; i < 5; i += 1) s.px(98 + ((i * 3 + f) % 6), 47 + ((i * 7 + f * 3) % 14), S.b.water[1]);
    for (let x = 80; x < 104; x += 3) s.px(x + (f % 2), 86 + (x % 2), "#ffffff");
  },
  // kilns and a wind tower
  sand(s, S, f) {
    shadow(s, 4, 92, 104, 4);
    wall(s, S, 26, 50, 48, 42);
    roof(s, S, 24, 38, 52, 14, { alt: true });
    // the wind tower catches the breeze for the fires
    wall(s, S, 6, 14, 20, 78);
    box(s, 3, 9, 26, 6, S.b.wall[0]);
    hline(s, 4, 10, 24, S.b.wall[2]);
    for (const x of [9, 15, 21]) for (const y of [18, 34]) {
      s.rect(x - 1, y - 1, 4, 14, K);
      s.rect(x, y, 2, 12, mix(S.b.wall[1], K, 0.55));
    }
    s.rect(6, 50, 20, 2, S.b.roof[0]);
    gear(s, 16, 68, 8, S.metal, f / 32);
    // two beehive kilns
    for (const [cx, r, h] of [[96, 13, 40], [77, 13, 34]]) {
      part(s, (g) => oval(g, cx, 92, r, h, S.b.roof2, { top: true }));
      for (let y = 92 - h + 6; y < 90; y += 5) {
        const half = Math.floor(r * Math.sqrt(1 - ((92 - y) / h) ** 2)) - 1;
        for (let x = cx - half; x < cx + half; x += 4) hline(s, x + (y % 2) * 2, y, 2, S.b.roof2[1]);
      }
      box(s, cx - 4, 92 - h - 1, 8, 4, S.b.roof2[1]);
      part(s, (g) => archShape(g, cx - 6, 77, 12, 15, S.b.roof2[2]));
      archShape(s, cx - 4, 80, 8, 12, "#3a1208");
      oval(s, cx, 90, 4, 5 + ((f + cx) % 2), ["#ff9a1a", "#e2443f", "#ffe07a"], { top: true });
      glow(s, cx, 88, 10, "#ff9a1a", 0.3);
      smoke(s, cx, 92 - h - 2, f + (cx % 3), "#8a7a6a");
    }
    // a striped awning over the door
    door(s, S, 36, 76, 14, 16);
    part(s, (g) => {
      for (let x = 0; x < 28; x += 1) g.rect(29 + x, 68 - (x < 2 || x > 25 ? 0 : 1), 1, 6, Math.floor(x / 4) % 2 ? S.cloth[1] : S.cloth[0]);
    });
    plate(s, S, "WORKS", 50, 55);
  },
  // a sawmill
  snow(s, S, f) {
    shadow(s, 4, 92, 104, 3);
    chimney(s, 14, 18, 9, 30, S.stone, 5);
    s.rect(12, 15, 13, 2, "#ffffff");
    smoke(s, 18, 15, f, "#8d98a8");
    wall(s, S, 7, 52, 62, 40);
    roof(s, S, 2, 28, 72, 26);
    gable(s, S, 26, 24, 26, 18, { thick: 5 });
    win(s, S, 35, 34, 8, 7);
    win(s, S, 13, 62, 8, 8);
    win(s, S, 55, 62, 8, 8);
    door(s, S, 31, 76, 15, 16);
    gear(s, 38, 55, 7, S.gold, f / 32);
    plate(s, S, "WORKS", 38, 64);
    // the saw shed: a blade, a log on its way through
    for (const x of [75, 103]) pillar(s, x, 52, 3, 40, S.wood);
    roof(s, S, 70, 36, 41, 17);
    s.rect(72, 56, 36, 2, S.b.trim);
    part(s, (g) => {
      shape(g, 78, 58, 102, 82, (x, y) => {
        const d = Math.hypot(x - 90, y - 71);
        const a = Math.atan2(y - 71, x - 90) / (Math.PI * 2) + f / 48;
        return d <= 9 || (d <= 11 && (((a * 12) % 1) + 1) % 1 < 0.55);
      }, (x, y) => (x + y < 154 ? S.metal[2] : x + y > 168 ? S.metal[1] : S.metal[0]));
    });
    part(s, (g) => oval(g, 90, 71, 2.5, 2.5, S.gold));
    box(s, 72, 76, 38, 16, S.wood[0]);
    hline(s, 73, 77, 36, S.wood[2]);
    for (const x of [77, 86, 95, 104]) vline(s, x, 78, 13, S.wood[1]);
    part(s, (g) => {
      g.rect(74 + f, 70, 13, 7, S.b.wall[2]);
      g.rect(74 + f, 75, 13, 2, S.b.wall[1]);
      oval(g, 75 + f, 73.5, 3, 3.5, "#e0b87a");
    });
    s.px(75 + f, 73, S.b.wall[1]);
    for (let i = 0; i < 6; i += 1) s.px(96 + ((i * 5 + f * 3) % 10), 70 + ((i * 3 + f * 2) % 7), "#f0d29a");
    snowline(s, 2, 93, 106);
  },
  // a reactor between two pylons
  neon(s, S, f) {
    shadow(s, 4, 92, 106, 3);
    wall(s, S, 7, 66, 98, 26);
    roof(s, S, 4, 56, 104, 11);
    for (const x of [12, 86]) {
      wall(s, S, x, 18, 14, 74);
      box(s, x - 2, 14, 18, 6, S.b.roof[2]);
      vline(s, x === 12 ? 25 : 86, 20, 46, S.b.accent);
      for (let y = 26; y < 60; y += 8) s.rect(x === 12 ? 22 : 88, y, 3, 3, (y / 8 + f) % 2 < 1 ? S.b.accent : S.b.sign);
      lamp(s, S, x + 7, 10, { on: f % 2 === (x === 12 ? 0 : 1), color: S.b.sign });
    }
    // the core: a ball of light, held by two rings that turn
    const [cx, cy] = [56, 34];
    glow(s, cx, cy, 29, S.b.accent, 0.3);
    for (const y of [cy - 6, cy + 5]) for (let x = 26; x < 87; x += 1) if (Math.abs(x - cx) > 12) s.px(x, y + Math.round(Math.sin(x * 0.9 + f * 1.6) * 1.5), Math.floor(x / 3 + f) % 3 ? S.b.accent : "#ffffff");
    part(s, (g) => oval(g, cx, cy, 13, 13, ["#6ff0dc", "#2aa79b", "#d8fff8"]), "#0f3a4a");
    oval(s, cx - 1, cy - 1, 7 - (f % 2), 7 - (f % 2), "#ffffff");
    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      const tilt = f * 0.4 - 0.6;
      const x = Math.cos(a) * 19;
      const y = Math.sin(a) * 6;
      if (Math.sin(a) > -0.35) s.rect(Math.round(cx + x * Math.cos(tilt) - y * Math.sin(tilt)), Math.round(cy + x * Math.sin(tilt) + y * Math.cos(tilt)), 2, 2, S.b.sign);
    }
    box(s, 44, 50, 24, 7, S.metal[0]);
    hline(s, 45, 51, 22, S.b.accent);
    gear(s, 56, 64, 7, [S.b.accent, "#2aa79b", "#ffffff"], f / 32, "#17132b");
    door(s, S, 48, 80, 16, 12);
    plate(s, S, "WORKS", 56, 70);
  },
  // the foundry
  rust(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    chimney(s, 12, 8, 9, 40, S.b.wall, 6);
    chimney(s, 28, 16, 8, 32, S.b.wall, 6);
    smoke(s, 16, 7, f, "#4a3a38");
    smoke(s, 32, 15, f + 2, "#4a3a38");
    wall(s, S, 8, 56, 96, 36);
    roof(s, S, 4, 36, 104, 21);
    // the casting door: molten metal runs into the mould
    plates(s, 66, 58, 36, 34, S.metal);
    part(s, (g) => archShape(g, 71, 63, 26, 29, "#4a1408"));
    glow(s, 84, 80, 15, "#ff9a1a", 0.35);
    part(s, (g) => {
      poly(g, [[76, 65], [92, 65], [89, 75], [79, 75]], S.metal[1]);
      hline(g, 76, 65, 16, S.metal[2]);
    });
    hline(s, 78, 66, 12, "#ffe07a");
    s.rect(83, 75, 3, 10, f % 2 ? "#ffcf4d" : "#ffe9a8");
    s.rect(75, 85, 19, 6, K);
    s.rect(76, 85, 17, 4, ["#ff9a1a", "#ffb54d", "#ffcf4d", "#ffb54d"][f]);
    for (let i = 0; i < 5; i += 1) s.px(78 + ((i * 5 + f * 3) % 14), 82 - ((i * 3 + f * 2) % 8), "#ffe9a8");
    gear(s, 24, 70, 13, S.gold, f / 32);
    gear(s, 43, 64, 7, S.metal, -f / 32 + 0.06);
    door(s, S, 42, 76, 16, 16);
    plate(s, S, "WORKS", 36, 45);
  },
  // the shipyard's hangar: a propeller waits inside
  harbor(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    for (const [x, y] of [[14, 14], [26, 20]]) {
      chimney(s, x, y, 7, 26, S.b.roof2);
      s.rect(x, y + 6, 7, 5, "#f2f7f8");
    }
    smoke(s, 17, 12, f, "#6b7079");
    wall(s, S, 8, 56, 96, 36);
    roof(s, S, 4, 32, 104, 25, { alt: true });
    part(s, (g) => archShape(g, 50, 40, 48, 52, S.b.wall[2]));
    archShape(s, 53, 43, 42, 49, "#26313c");
    for (let y = 50; y < 92; y += 7) hline(s, 54, y, 40, "#313e4b");
    line(s, 74, 45, 74, 54, S.metal[2]);
    // the propeller
    part(s, (g) => {
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + (f / 4) * ((Math.PI * 2) / 3) - 0.5;
        shape(g, 54, 48, 94, 88, (x, y) => {
          const along = (x - 74) * Math.cos(a) + (y - 68) * Math.sin(a);
          const across = (y - 68) * Math.cos(a) - (x - 74) * Math.sin(a);
          return ((along - 9.5) / 8.5) ** 2 + ((across - 1.5) / 4.6) ** 2 <= 1;
        }, (x, y) => ((y + 0.5 - 68) * Math.cos(a) - (x + 0.5 - 74) * Math.sin(a) > 1.5 ? S.gold[1] : x + y < 140 ? S.gold[2] : S.gold[0]));
      }
      oval(g, 74, 68, 4, 4, S.metal);
    });
    oval(s, 74, 68, 1.6, 1.6, K);
    // the gantry rail and its hook
    box(s, 46, 88, 56, 5, S.b.sign);
    for (let x = 47; x < 101; x += 6) s.rect(x, 89, 3, 3, K);
    door(s, S, 28, 75, 15, 17);
    win(s, S, 13, 74, 9, 9);
    gear(s, 35, 47, 8, S.gold, f / 32);
    plate(s, S, "WORKS", 28, 60);
  },
  // power for the base: a reactor drum and wings of solar cells
  orbit(s, S, f) {
    shadow(s, 4, 92, 106, 4);
    for (const [x, d] of [[4, 1], [78, -1]]) {
      pillar(s, x + 14, 46, 3, 20, S.metal);
      part(s, (g) => {
        poly(g, d > 0 ? [[x, 26], [x + 30, 18], [x + 30, 44], [x, 52]] : [[x, 18], [x + 30, 26], [x + 30, 52], [x, 44]], (px, py) => {
          const v = py - (d > 0 ? 26 - (px - x) * 0.267 : 18 + (px - x) * 0.267);
          return (px - x) % 7 === 6 || Math.floor(v) % 6 === 5 ? "#8fb4e8" : (px + py + f * 4) % 26 < 3 ? "#7dd3fc" : "#24427a";
        });
      });
    }
    wall(s, S, 7, 66, 98, 26);
    roof(s, S, 4, 55, 104, 12);
    // the drum, its core in a window
    pillar(s, 38, 22, 36, 70, S.b.wall);
    dome(s, 56, 23, 19, 13, S.b.wall);
    for (const y of [26, 60]) {
      s.rect(38, y, 36, 3, S.b.roof2[0]);
      hline(s, 38, y + 3, 36, S.b.roof2[1]);
    }
    part(s, (g) => archShape(g, 46, 33, 20, 23, S.metal[0]));
    archShape(s, 48, 35, 16, 20, "#0f2a4a");
    glow(s, 56, 45, 12, "#7dd3fc", 0.5);
    for (let y = 36; y < 55; y += 1) hline(s, 54 - (Math.floor((y + f * 2) / 3) % 2), y, 5, y % 2 ? "#e9fbff" : "#7dd3fc");
    for (const x of [13, 27, 79, 93]) win(s, S, x, 76, 7, 7);
    gear(s, 56, 64, 7, S.gold, f / 32);
    door(s, S, 48, 80, 16, 12);
    plate(s, S, "WORKS", 56, 71);
  },
};

const VAULT = {
  // a stone bank with columns
  meadow(s, S, f) {
    shadow(s, 3, 76, 92, 4);
    blocks(s, 8, 30, 80, 40, S.stone, { bw: 12, bh: 6 });
    part(s, (g) => poly(g, [[48, 6], [94, 26], [2, 26]], S.stone[0]));
    part(s, (g) => poly(g, [[48, 11], [82, 25], [14, 25]], S.stone[1]));
    box(s, 2, 25, 92, 6, S.stone[0]);
    hline(s, 3, 26, 90, S.stone[2]);
    part(s, (g) => oval(g, 48, 19, 5, 5, S.gold));
    vline(s, 48, 17, 5, S.gold[1]);
    for (const x of [10, 23, 67, 80]) column(s, S, x, 32, 6, 39);
    discDoor(s, S, 48, 51, 16, f);
    s.rect(4, 70, 88, 3, K);
    steps(s, 6, 70, 84, 3, S.stone);
    plate(s, S, "VAULT", 48, 68);
  },
  // a treasury cut into the cliff
  sand(s, S, f) {
    shadow(s, 3, 77, 92, 3);
    const cliff = ["#c98a56", "#99603a", "#e0a873"];
    part(s, (g) => poly(g, [[2, 77], [3, 40], [9, 28], [19, 24], [24, 12], [38, 7], [52, 3], [68, 8], [76, 20], [87, 27], [92, 42], [94, 77]], (x, y) => (noise(x >> 2, y >> 1, 5) < 0.16 ? cliff[2] : (y + Math.round(Math.sin(x * 0.16) * 2)) % 7 === 0 ? cliff[1] : x > 82 ? cliff[1] : cliff[0])));
    const cut = ["#ecbd8c", "#b87a4c", "#ffe0b4"];
    // the front: columns, a beam, an urn on top
    s.rect(15, 27, 66, 50, K);
    s.rect(16, 28, 64, 49, shade(cut[1], -0.35));
    part(s, (g) => poly(g, [[48, 17], [82, 30], [14, 30]], cut[0]));
    part(s, (g) => {
      oval(g, 48, 15, 5, 5, S.gold);
      g.rect(46, 8, 4, 4, S.gold[0]);
      g.rect(45, 7, 6, 1, S.gold[2]);
    });
    box(s, 13, 30, 70, 5, cut[0]);
    hline(s, 14, 31, 68, cut[2]);
    for (let x = 16; x < 80; x += 4) s.rect(x, 33, 2, 1, cut[1]);
    for (const x of [18, 28, 63, 73]) column(s, S, x, 36, 5, 40, cut);
    discDoor(s, S, 48, 53, 14, f);
    box(s, 11, 74, 74, 4, cut[0]);
    hline(s, 12, 75, 72, cut[2]);
    plate(s, S, "VAULT", 48, 67);
    part(s, (g) => {
      oval(g, 6, 74, 4, 4, S.b.roof);
      g.rect(5, 68, 3, 3, S.b.roof[0]);
      oval(g, 89, 73, 4, 5, S.b.roof2);
      g.rect(88, 66, 3, 3, S.b.roof2[0]);
    });
  },
  // a steel door in the mountain
  snow(s, S, f) {
    shadow(s, 3, 77, 92, 3);
    const rock = ["#76839a", "#525e75", "#9dabbf"];
    const top = [[2, 77], [6, 52], [16, 40], [22, 22], [34, 15], [42, 4], [54, 9], [62, 18], [74, 26], [80, 44], [90, 54], [94, 77]];
    part(s, (g) => poly(g, top, (x, y) => {
      const facet = Math.floor((x * 0.7 + y) / 13) + Math.floor((x - y * 0.6) / 17);
      return facet % 3 === 0 ? rock[2] : facet % 3 === 1 ? rock[0] : rock[1];
    }));
    // snow lies on its shoulders
    part(s, (g) => {
      poly(g, [[22, 22], [34, 14], [42, 3], [54, 8], [62, 17], [75, 26], [69, 29], [60, 24], [54, 27], [47, 19], [40, 26], [33, 22], [25, 32], [19, 30]], (x, y) => (x + y > 78 ? "#dce8f4" : "#ffffff"));
      poly(g, [[4, 56], [16, 39], [20, 40], [14, 50], [8, 62]], "#ffffff");
      poly(g, [[78, 41], [91, 55], [93, 66], [86, 58], [80, 52]], "#dce8f4");
    });
    part(s, (g) => archShape(g, 28, 32, 40, 45, rock[1]));
    part(s, (g) => archShape(g, 30, 34, 36, 43, S.metal[1]));
    discDoor(s, S, 48, 52, 16, f);
    for (const x of [32, 37, 44, 53, 59, 63]) vline(s, x, 33 + Math.round(Math.abs(x - 48) / 5), 3 + (x % 4), "#d3ecf8");
    for (const x of [22, 74]) {
      post(s, S, x - 1, 56, 21);
      lamp(s, S, x, 53);
    }
    plate(s, S, "VAULT", 48, 67);
    snowline(s, 2, 78, 26);
    snowline(s, 66, 78, 28);
  },
  // a stack of data drums
  neon(s, S, f) {
    shadow(s, 3, 76, 92, 3);
    wall(s, S, 6, 54, 84, 22);
    roof(s, S, 4, 45, 88, 10);
    for (let i = 2; i >= 0; i -= 1) {
      const y = 8 + i * 16;
      part(s, (g) => {
        g.rect(20, y + 6, 56, 13, S.metal[1]);
        oval(g, 48, y + 19, 28, 6, S.metal[1]);
        for (let x = 20; x < 76; x += 1) g.rect(x, y + 6, 1, 12 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 47.5) / 28) ** 2)) * 6), x < 34 ? S.metal[2] : x > 62 ? S.metal[1] : S.metal[0]);
        oval(g, 48, y + 6, 28, 6, S.b.roof[2]);
      });
      oval(s, 48, y + 6, 22, 4, i === 0 ? withAlpha(S.b.accent, 0.35) : S.b.roof[1]);
      for (let x = 21; x < 75; x += 1) {
        const low = y + 13 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 47.5) / 28) ** 2)) * 6);
        s.px(x, low, (Math.floor(x / 4) + f + i) % 4 === 0 ? "#ffffff" : i % 2 ? S.b.sign : S.b.accent);
        s.px(x, low + 1, withAlpha(i % 2 ? S.b.sign : S.b.accent, 0.4));
      }
    }
    for (let i = 0; i < 6; i += 1) s.rect(33 + i * 5, 10 + ((i * 3 + f) % 4), 2, 2, i % 2 ? S.b.sign : "#ffffff");
    discDoor(s, S, 48, 57, 14, f);
    glow(s, 48, 57, 20, S.b.accent, 0.14);
    for (const x of [14, 78]) for (let y = 58; y < 72; y += 4) s.rect(x, y, 5, 2, (y / 4 + f + x) % 3 < 1 ? S.b.accent : "#241f3e");
    plate(s, S, "VAULT", 48, 69);
  },
  // an iron safe as big as a house
  rust(s, S, f) {
    shadow(s, 3, 77, 92, 3);
    for (const x of [4, 79]) {
      blocks(s, x, 36, 13, 41, S.b.wall, { bw: 6, bh: 3 });
      box(s, x - 2, 32, 17, 5, S.metal[1]);
      hline(s, x - 1, 33, 15, S.metal[2]);
    }
    pipe(s, [[8, 32], [8, 22], [20, 22]], S.b.roof2);
    pipe(s, [[86, 32], [86, 18], [72, 18]], S.b.roof2);
    part(s, (g) => {
      g.rect(18, 12, 60, 64, S.metal[0]);
      g.rect(20, 10, 56, 2, S.metal[2]);
    });
    vline(s, 18, 12, 64, S.metal[2]);
    s.rect(75, 12, 3, 64, S.metal[1]);
    box(s, 22, 16, 52, 56, S.metal[0], S.metal[1]);
    for (const [x, y] of [[18, 11], [68, 11], [18, 66], [68, 66]]) {
      box(s, x, y, 10, 10, S.gold[0]);
      s.rect(x + 1, y + 1, 8, 1, S.gold[2]);
      s.rect(x + 4, y + 4, 2, 2, S.gold[1]);
    }
    for (let x = 32; x < 66; x += 6) for (const y of [13, 74]) s.px(x, y, S.metal[1]);
    for (const y of [32, 52]) box(s, 70, y, 9, 8, S.metal[2]);
    discDoor(s, S, 47, 43, 18, f);
    for (let x = 28; x < 68; x += 1) s.rect(x, 63, 1, 3, (x >> 2) % 2 ? K : S.gold[0]);
    plate(s, S, "VAULT", 48, 66);
  },
  // a strongroom between stacked containers
  harbor(s, S, f) {
    shadow(s, 3, 77, 92, 3);
    const boxes = [[3, 55, S.b.roof2], [3, 34, S.b.roof], [67, 55, tone("#e0a020")], [67, 34, S.b.roof2], [9, 13, tone("#3f8f6a")], [62, 13, S.b.roof]];
    for (const [x, y, c] of boxes) {
      box(s, x, y, 26, 22, c[0]);
      hline(s, x + 1, y + 1, 24, c[2]);
      for (let xx = x + 3; xx < x + 24; xx += 3) vline(s, xx, y + 3, 16, xx % 2 ? c[1] : c[2]);
      hline(s, x + 1, y + 20, 24, c[1]);
      for (const cx of [x + 1, x + 23]) for (const cy of [y + 1, y + 19]) s.rect(cx, cy, 2, 2, "#d5dde0");
    }
    pillar(s, 24, 22, 48, 55, S.b.wall);
    s.rect(24, 22, 48, 4, S.b.wall[2]);
    for (let x = 24; x < 72; x += 1) s.rect(x, 27, 1, 4, ((x + 1) >> 2) % 2 ? S.b.roof[0] : "#f2f7f8");
    box(s, 21, 18, 54, 6, S.metal[0]);
    hline(s, 22, 19, 52, S.metal[2]);
    lamp(s, S, 48, 14, { on: f % 2 === 0, color: "#ff9a1a" });
    s.rect(47, 16, 3, 2, K);
    discDoor(s, S, 48, 50, 17, f);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      s.rect(Math.round(48 + Math.cos(a) * 20) - 1, Math.round(50 + Math.sin(a) * 20) - 1, 2, 2, S.metal[1]);
    }
    plate(s, S, "VAULT", 48, 68);
  },
  // three pressure tanks, one with a lock
  orbit(s, S, f) {
    shadow(s, 3, 77, 92, 3);
    for (const x of [5, 71]) {
      pillar(s, x, 30, 20, 46, S.b.wall);
      dome(s, x + 10, 31, 11, 11, S.b.wall);
      for (const y of [36, 48, 60]) {
        s.rect(x, y, 20, 3, S.b.sign);
        hline(s, x, y + 3, 20, S.b.wall[1]);
      }
      for (let i = 0; i < 3; i += 1) s.rect(x + 5 + i * 4, 69, 2, 2, (i + f) % 3 === 0 ? "#4ADE80" : S.metal[1]);
      s.rect(x - 1, 73, 22, 4, K);
      s.rect(x, 73, 20, 3, S.metal[0]);
    }
    pipe(s, [[22, 40], [70, 40]], S.metal);
    pillar(s, 28, 20, 40, 56, S.b.wall);
    dome(s, 48, 21, 21, 15, S.b.wall);
    pillar(s, 47, 2, 2, 6, S.metal);
    s.rect(47, 2, 2, 2, f % 2 ? "#ff6a4d" : "#7a2a22");
    for (const y of [22, 30]) s.rect(28, y, 40, 2, S.b.roof2[0]);
    for (let i = 0; i < 5; i += 1) box(s, 31 + i * 7, 24, 5, 5, S.b.glass);
    discDoor(s, S, 48, 52, 17, f);
    s.rect(27, 72, 42, 5, K);
    s.rect(28, 72, 40, 4, S.metal[0]);
    plate(s, S, "VAULT", 48, 68);
  },
};

const CORNERSTONE = {
  // a little round temple over the first stone
  meadow(s, S) {
    shadow(s, 5, 76, 54, 4);
    steps(s, 8, 70, 48, 3, S.stone);
    s.rect(11, 28, 42, 42, mix(S.stone[1], K, 0.35));
    for (const x of [18, 41]) pillar(s, x, 32, 4, 38, [S.stone[1], shade(S.stone[1], -0.2), S.stone[0]]);
    // the stone itself, with its mark
    part(s, (g) => {
      g.rect(23, 46, 18, 22, S.gold[0]);
      g.rect(23, 46, 18, 3, S.gold[2]);
      g.rect(38, 49, 3, 19, S.gold[1]);
    });
    star(s, 32, 56, S.gold[1]);
    for (const x of [9, 50]) column(s, S, x, 30, 5, 41);
    box(s, 5, 25, 54, 6, S.stone[0]);
    hline(s, 6, 26, 52, S.stone[2]);
    dome(s, 32, 25, 24, 19, S.b.roof2, { tip: S.gold });
    plate(s, S, "CORNERSTONE", 32, 68);
  },
  // an obelisk with a gold point
  sand(s, S) {
    shadow(s, 5, 76, 54, 3);
    part(s, (g) => {
      poly(g, [[26, 16], [32, 16], [32, 58], [22, 58]], S.b.wall[2]);
      poly(g, [[32, 16], [38, 16], [42, 58], [32, 58]], S.b.wall[1]);
    });
    part(s, (g) => {
      poly(g, [[32, 4], [32, 17], [25, 17]], S.gold[2]);
      poly(g, [[32, 4], [39, 17], [32, 17]], S.gold[1]);
    });
    // carved signs down the front
    for (const [x, y, w] of [[27, 22, 3], [26, 26, 4], [27, 30, 2], [26, 34, 4], [25, 38, 3], [26, 42, 4], [25, 46, 5], [25, 50, 3]]) hline(s, x, y, w, S.b.roof[0]);
    for (const [x, y, w] of [[34, 23, 2], [34, 28, 3], [35, 33, 2], [34, 38, 4], [35, 43, 3], [34, 48, 4]]) hline(s, x, y, w, shade(S.b.wall[1], -0.28));
    for (const [x, y, w] of [[15, 57, 34], [10, 63, 44], [6, 69, 52]]) {
      box(s, x, y, w, 8, S.stone[0]);
      hline(s, x + 1, y + 1, w - 2, S.stone[2]);
      hline(s, x + 1, y + 6, w - 2, S.stone[1]);
    }
    for (const x of [7, 53]) {
      part(s, (g) => {
        g.rect(x, 60, 4, 9, S.stone[1]);
        g.rect(x - 1, 58, 6, 3, S.gold[0]);
      });
      oval(s, x + 2, 57, 2.6, 5, ["#ff9a1a", "#e2443f", "#ffe07a"], { top: true });
    }
    plate(s, S, "CORNERSTONE", 32, 68);
  },
  // a rune stone in the snow
  snow(s, S) {
    shadow(s, 6, 76, 52, 3);
    const rock = ["#76839a", "#525e75", "#a3b1c6"];
    part(s, (g) => poly(g, [[17, 72], [15, 34], [19, 18], [28, 8], [37, 6], [45, 14], [49, 32], [47, 72]], (x, y) => (x < 21 ? rock[2] : x > 42 ? rock[1] : noise(x >> 1, y >> 1, 9) < 0.12 ? rock[1] : rock[0])));
    part(s, (g) => poly(g, [[17, 26], [19, 17], [28, 7], [37, 5], [45, 13], [48, 24], [43, 18], [38, 21], [33, 14], [27, 20], [22, 17]], "#ffffff"));
    // runes, still warm
    const rune = "#8fe3ff";
    for (const [x, y] of [[26, 28], [35, 28], [26, 41], [35, 41]]) {
      vline(s, x, y, 9, rune);
      line(s, x, y + ((x + y) % 3), x + 4, y + 3 + ((x * y) % 3), rune);
      if ((x + y) % 2) line(s, x, y + 7, x + 4, y + 4, rune);
      else vline(s, x + 4, y + 2, 7, rune);
    }
    glow(s, 32, 39, 15, rune, 0.16);
    star(s, 32, 57, S.gold[2]);
    for (const [x, y, r] of [[13, 73, 6], [51, 73, 6], [22, 76, 5], [43, 76, 5]]) part(s, (g) => oval(g, x, y, r, r * 0.8, rock, { top: true }));
    for (const x of [6, 57]) {
      post(s, S, x - 1, 54, 22);
      lamp(s, S, x, 51);
    }
    snowline(s, 4, 77, 56);
    plate(s, S, "CORNERSTONE", 32, 68);
  },
  // a shard that floats in its light
  neon(s, S, f) {
    shadow(s, 6, 76, 52, 3);
    box(s, 8, 62, 48, 14, S.b.wall[0]);
    box(s, 5, 70, 54, 7, S.metal[1]);
    hline(s, 6, 70, 52, S.b.accent);
    part(s, (g) => oval(g, 32, 62, 19, 5, S.metal[1]));
    oval(s, 32, 62, 14, 3, S.b.accent);
    for (let y = 14; y < 62; y += 1) {
      const half = 13 - Math.floor((62 - y) / 8);
      hline(s, 32 - half, y, half * 2, withAlpha(S.b.accent, 0.05 + ((y - 14) / 48) * 0.24));
    }
    const up = [0, 1, 2, 1][f % 4];
    part(s, (g) => {
      poly(g, [[32, 4 + up], [32, 54 + up], [20, 26 + up]], "#8b6fe0");
      poly(g, [[32, 4 + up], [44, 26 + up], [32, 54 + up]], "#5a3fb8");
      poly(g, [[32, 4 + up], [27, 26 + up], [20, 26 + up]], "#c9b8ff");
      poly(g, [[32, 4 + up], [44, 26 + up], [37, 26 + up]], "#8b6fe0");
      poly(g, [[27, 26 + up], [37, 26 + up], [32, 50 + up]], "#a98cff");
    }, S.b.sign);
    star(s, 32, 27 + up, "#ffffff");
    for (let i = 0; i < 6; i += 1) s.rect(16 + ((i * 11) % 34), 54 - ((i * 13 + f * 5) % 40), 1, 2, i % 2 ? "#ffffff" : S.b.accent);
    plate(s, S, "CORNERSTONE", 32, 66);
  },
  // the first anvil
  rust(s, S) {
    shadow(s, 5, 76, 54, 3);
    blocks(s, 10, 50, 44, 26, S.b.wall, { bw: 8, bh: 4 });
    box(s, 6, 46, 52, 6, S.metal[0]);
    hline(s, 7, 47, 50, S.metal[2]);
    for (let x = 10; x < 56; x += 6) s.px(x, 49, S.metal[1]);
    part(s, (g) => {
      g.rect(18, 40, 28, 6, S.metal[1]);
      poly(g, [[22, 40], [26, 30], [40, 30], [43, 40]], S.metal[0]);
      g.rect(18, 20, 34, 10, S.metal[0]);
      poly(g, [[4, 20], [20, 20], [20, 29], [13, 27]], S.metal[0]);
      hline(g, 5, 20, 47, S.metal[2]);
      hline(g, 6, 21, 46, S.metal[2]);
      g.rect(48, 22, 4, 8, S.metal[1]);
    });
    star(s, 34, 26, S.gold[0]);
    // the hammer rests on it
    part(s, (g) => {
      line(g, 34, 17, 50, 6, "#d09a5c", 3);
      poly(g, [[26, 12], [32, 8], [39, 17], [32, 20]], S.gold[0]);
      line(g, 27, 12, 32, 9, S.gold[2]);
    });
    for (const [x, y] of [[18, 16], [22, 12], [16, 10]]) s.px(x, y, "#ffe9a8");
    plate(s, S, "CORNERSTONE", 32, 60);
  },
  // the first anchor
  harbor(s, S) {
    shadow(s, 5, 76, 54, 3);
    blocks(s, 12, 54, 40, 14, S.stone, { bw: 10, bh: 5 });
    box(s, 7, 66, 50, 11, S.stone[0]);
    hline(s, 8, 67, 48, S.stone[2]);
    const iron = ["#2f5fb3", "#1d3f7c", "#6b95e0"];
    part(s, (g) => {
      ringShape(g, 32, 9, 6, 3.2, iron[0]);
      g.rect(30, 14, 5, 36, iron[0]);
      g.rect(20, 18, 25, 4, iron[0]);
      ringShape(g, 32, 33, 20, 15, (x, y) => (y > 36 ? (x < 32 ? iron[2] : iron[0]) : "#00000000"));
      poly(g, [[8, 41], [13, 29], [21, 38]], iron[2]);
      poly(g, [[56, 41], [51, 29], [43, 38]], iron[0]);
    });
    vline(s, 30, 15, 34, iron[2]);
    hline(s, 21, 18, 23, iron[2]);
    vline(s, 34, 22, 28, iron[1]);
    // the rope round it
    sag(22, 24, 46, 40, 5, (x, y, i) => s.rect(x, y, 2, 2, i % 3 ? "#e9dcb4" : "#a8925c"));
    star(s, 32, 60, S.gold[0]);
    for (const x of [4, 57]) {
      pillar(s, x, 62, 3, 14, S.b.roof2);
      s.rect(x, 66, 3, 3, "#f2f7f8");
    }
    plate(s, S, "CORNERSTONE", 32, 68);
  },
  // where the first lander came down
  orbit(s, S, f) {
    shadow(s, 5, 76, 54, 3);
    part(s, (g) => oval(g, 32, 69, 30, 8, S.stone));
    for (const [x0, x1] of [[22, 9], [42, 55]]) {
      line(s, x0, 46, x1, 66, K, 4);
      line(s, x0 + 1, 46, x1 + 1, 66, S.metal[2], 2);
      box(s, x1 - 4, 65, 11, 4, S.metal[0]);
    }
    part(s, (g) => {
      poly(g, [[26, 54], [38, 54], [42, 64], [22, 64]], S.metal[1]);
    });
    part(s, (g) => {
      poly(g, [[18, 34], [46, 34], [50, 44], [46, 54], [18, 54], [14, 44]], (x, y) => (noise(x >> 1, y >> 1, 3) < 0.3 ? S.gold[2] : x > 38 ? S.gold[1] : S.gold[0]));
    });
    part(s, (g) => {
      poly(g, [[24, 16], [40, 16], [45, 24], [43, 34], [21, 34], [19, 24]], (x) => (x < 26 ? S.b.wall[2] : x > 38 ? S.b.wall[1] : S.b.wall[0]));
    });
    part(s, (g) => oval(g, 32, 25, 5, 5, [S.b.glass, "#4aa9cc", "#e9fbff"]));
    star(s, 32, 44, "#ffffff");
    pillar(s, 31, 8, 2, 8, S.metal);
    s.rect(31, 6, 2, 2, f % 2 ? "#ff6a4d" : "#7a2a22");
    pillar(s, 52, 30, 1, 34, S.metal);
    part(s, (g) => g.rect(53, 31, 9, 7, S.b.sign));
    s.rect(54, 33, 3, 3, "#ffffff");
    plate(s, S, "CORNERSTONE", 32, 68);
  },
};
function star(s, cx, cy, color) {
  s.rect(cx - 1, cy - 4, 2, 8, color);
  s.rect(cx - 4, cy - 1, 8, 2, color);
  s.rect(cx - 2, cy - 2, 4, 4, color);
}

// ---------------------------------------------------------------- the city gate

const signText = (s, label, cx, y, color, options) => outlinedText(s, label, cx - Math.ceil(textWidth(label) / 2), y, color, K, options);

const GATE = {
  meadow(s, S) {
    for (const x of [4, 49]) {
      shadow(s, x - 1, 62, 15, 2);
      blocks(s, x, 26, 11, 36, S.stone, { bw: 8, bh: 6 });
      box(s, x - 2, 57, 15, 5, S.stone[1]);
      hline(s, x - 1, 58, 13, S.stone[2]);
    }
    box(s, 0, 22, 64, 6, S.wood[0]);
    hline(s, 1, 23, 62, S.wood[2]);
    for (const [x0, x1] of [[16, 22], [47, 41]]) line(s, x0, 34, x1, 28, S.wood[0], 2);
    roof(s, S, 3, 1, 58, 9);
    board(s, S, 9, 10, 46, 13, "#5a7a3a");
    signText(s, "LOXPER", 32, 13, "#fff1c8");
    // ivy
    part(s, (g) => {
      for (const [x, y, r] of [[59, 28, 3], [57, 33, 3], [60, 38, 2.6], [58, 43, 2.4], [5, 27, 2.6], [4, 32, 2.2]]) oval(g, x, y, r, r, ["#4a8636", "#33652a", "#73b352"]);
    });
    for (const x of [20, 43]) lamp(s, S, x, 33);
    for (const [x, c] of [[17, "#e2443f"], [2, "#ffcf4d"], [46, "#f6e6c8"], [61, "#e2443f"]]) {
      s.rect(x, 60, 2, 2, c);
      s.px(x, 62, "#4a8636");
    }
  },
  sand(s, S, f) {
    // the wall between the towers, open below
    part(s, (g) => shape(g, 14, 17, 50, 62, (x, y) => {
      const u = Math.abs(x - 32) / 15;
      const v = (52 - y) / 17;
      return y < 52 && !(v < 0 || u ** 1.5 + Math.max(0, v) ** 1.25 <= 1);
    }, (x, y) => (y < 19 ? S.b.wall[2] : (x + 0.5 - 32) ** 2 / 300 + (y - 52) ** 2 / 380 < 1 ? S.b.roof[0] : S.b.wall[0])));
    for (const x of [2, 48]) {
      shadow(s, x - 1, 62, 17, 2);
      wall(s, S, x, 19, 14, 43);
      roof(s, S, x - 2, 9, 18, 11);
      s.rect(x + 5, 26, 4, 7, K);
      s.rect(x + 6, 27, 2, 5, mix(S.b.wall[1], K, 0.6));
      part(s, (g) => {
        g.rect(x + 3, 37, 8, 14, S.cloth[0]);
        g.rect(x + 3, 51, 3, 2, S.cloth[0]);
        g.rect(x + 8, 51, 3, 2, S.cloth[0]);
      });
      s.rect(x + 3, 39, 8, 1, S.gold[2]);
      star(s, x + 7, 45, S.gold[2]);
      flag(s, S, x + 5, 0, 10, f, S.b.roof[0]);
    }
    board(s, S, 10, 18, 44, 14, S.b.roof[1]);
    signText(s, "LOXPER", 32, 21, "#fff0cc");
  },
  snow(s, S) {
    for (const x of [5, 52]) {
      pillar(s, x, 14, 7, 48, S.wood);
      for (const y of [24, 40, 52]) hline(s, x, y, 7, S.wood[1]);
      for (const y of [30, 46]) s.rect(x + 1, y, 5, 3, y === 30 ? "#b5402f" : "#3d6aa8");
    }
    part(s, (g) => {
      for (let x = 1; x < 63; x += 1) {
        const up = Math.round(((x - 31.5) / 32) ** 2 * 4);
        g.rect(x, 12 - up, 1, 6, S.wood[0]);
        g.px(x, 17 - up, S.wood[1]);
      }
    });
    part(s, (g) => {
      for (let x = 1; x < 63; x += 1) {
        const up = Math.round(((x - 31.5) / 32) ** 2 * 4);
        g.rect(x, 7 - up, 1, 6 + (x % 7 < 3 ? 1 : 0), x > 54 ? "#dce8f4" : "#ffffff");
      }
    });
    for (let x = 14; x < 50; x += 4) vline(s, x, 18, 2 + (x % 3), "#a9d4ec");
    for (const x of [15, 48]) vline(s, x, 18, 4, S.metal[1]);
    board(s, S, 10, 21, 44, 14, "#4a2e1a");
    signText(s, "LOXPER", 32, 25, "#ffe9a8");
    for (const x of [18, 45]) {
      vline(s, x, 35, 3, S.metal[1]);
      lamp(s, S, x, 41);
    }
    for (const x of [8, 55]) part(s, (g) => oval(g, x, 63, 9, 5, ["#f4f8fc", "#c9d4e3", "#ffffff"], { top: true }));
  },
  neon(s, S, f) {
    // a curtain of light in the arch
    for (let y = 30; y < 62; y += 1) for (let x = 18; x < 46; x += 1) if ((x + y + f * 2) % 6 === 0) s.px(x, y, withAlpha(S.b.accent, 0.28));
    const tube = (r, w, color) => shape(s, 32 - r, 34 - r, 32 + r, 63, (x, y) => (y < 34 ? Math.abs(Math.hypot(x - 32, y - 34) - r + w / 2) <= w / 2 : Math.abs(Math.abs(x - 32) - r + w / 2) <= w / 2), color);
    tube(32, 14, withAlpha(S.b.sign, 0.13));
    tube(29, 8, K);
    tube(28, 2, S.b.sign);
    tube(28, 1, "#ffb0d2");
    tube(23, 2, S.b.accent);
    for (const x of [2, 48]) {
      box(s, x, 46, 14, 17, S.b.wall[0]);
      hline(s, x + 1, 47, 12, S.metal[2]);
      s.rect(x + 3, 51, 8, 2, f % 2 ? S.b.accent : "#2aa79b");
      s.rect(x + 3, 55, 8, 2, f % 2 ? "#a8326a" : S.b.sign);
      hline(s, x + 1, 61, 12, "#17132b");
    }
    board(s, S, 8, 10, 48, 15, S.b.sign);
    signText(s, "LOXPER", 32, 14, f === 3 ? "#ff9ac6" : "#ffffff");
  },
  rust(s, S, f) {
    for (const x of [3, 50]) {
      shadow(s, x - 2, 62, 15, 2);
      s.rect(x - 1, 20, 13, 42, K);
      s.rect(x, 20, 11, 42, "#3a2418");
      for (let y = 20; y < 60; y += 10) {
        line(s, x + 1, y, x + 8, y + 9, S.metal[1], 2);
        line(s, x + 8, y, x + 1, y + 9, S.metal[0], 2);
      }
      s.rect(x, 20, 2, 42, S.metal[2]);
      s.rect(x + 9, 20, 2, 42, S.metal[1]);
      box(s, x - 3, 57, 17, 6, S.metal[0]);
      hline(s, x - 2, 58, 15, S.metal[2]);
    }
    box(s, 0, 11, 64, 5, S.metal[0]);
    hline(s, 1, 12, 62, S.metal[2]);
    for (let x = 4; x < 62; x += 5) s.px(x, 14, S.metal[1]);
    gear(s, 8, 9, 6, S.gold, f / 32);
    gear(s, 55, 9, 6, S.b.roof2, -f / 32);
    board(s, S, 9, 14, 46, 15, "#2b2b30");
    signText(s, "LOXPER", 32, 18, "#ffcf4d");
    for (let x = 17; x < 47; x += 1) s.rect(x, 29, 1, 3, (x >> 2) % 2 ? K : S.gold[0]);
    hline(s, 17, 32, 30, K);
    for (const x of [21, 42]) lamp(s, S, x, 35);
  },
  harbor(s, S, f) {
    for (const [i, x] of [4, 51].entries()) {
      shadow(s, x - 2, 62, 14, 2);
      pillar(s, x, 22, 9, 40, S.b.wall);
      for (const y of [28, 42, 56]) {
        s.rect(x, y, 9, 7, S.b.roof2[0]);
        s.rect(x, y, 2, 7, S.b.roof2[2]);
        s.rect(x + 7, y, 2, 7, S.b.roof2[1]);
      }
      box(s, x - 3, 19, 15, 4, S.b.wall[2]);
      box(s, x, 11, 9, 9, (f + i) % 2 ? S.b.sign : "#fff6cf");
      vline(s, x + 4, 12, 7, S.metal[1]);
      dome(s, x + 4.5, 11, 6.5, 6, S.b.roof);
      vline(s, x + 4, 3, 3, K);
      if ((f + i) % 2 === 0) glow(s, x + 4.5, 15, 11, S.b.glow, 0.35);
    }
    sag(14, 20, 50, 20, 2, (x, y, i) => s.rect(x, y, 1, 2, i % 3 ? "#e9dcb4" : "#a8925c"));
    board(s, S, 10, 22, 44, 15, S.b.roof[1]);
    signText(s, "LOXPER", 32, 26, "#ffffff");
    bunting(s, 15, 38, 49, 38, 4, NAUTICAL);
  },
  orbit(s, S, f) {
    s.rect(8, 57, 48, 6, K);
    s.rect(9, 57, 46, 5, S.metal[0]);
    hline(s, 9, 57, 46, S.metal[2]);
    const [cx, cy] = [32, 34];
    part(s, (g) => ringShape(g, cx, cy, 30, 21.5, (x, y) => {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const a = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / (Math.PI * 2) + 1) % 1;
      if ((a * 8) % 1 < 0.07) return S.b.wall[1];
      if (Math.floor(a * 8) % 4 === 1 || Math.floor(a * 8) % 4 === 2) return d > 25.5 && d < 28 ? S.b.roof2[0] : d > 28 ? S.b.wall[0] : S.b.wall[1];
      return d > 28 ? S.b.wall[2] : d > 24 ? S.b.wall[0] : S.b.wall[1];
    }));
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      s.rect(Math.round(cx + Math.cos(a) * 23) - 1, Math.round(cy + Math.sin(a) * 23) - 1, 2, 2, (i + f) % 4 === 0 ? "#ffffff" : "#3d7bd9");
    }
    for (let y = 58; y < 62; y += 2) hline(s, 22, y, 20, S.metal[1]);
    board(s, S, 8, 6, 48, 15);
    signText(s, "LOXPER", 32, 10, "#c8f4ff");
  },
};
// The ring of light where you arrive.
function arrival(s, S, f) {
  const r = [9.5, 11, 12.5, 14][f % 4];
  const color = S.b.glow;
  shape(s, 16, 50, 48, 64, (x, y) => {
    const d = ((x - 32) / r) ** 2 + ((y - 58) / (r * 0.34)) ** 2;
    return d <= 1;
  }, (x, y) => {
    const d = ((x + 0.5 - 32) / r) ** 2 + ((y + 0.5 - 58) / (r * 0.34)) ** 2;
    return withAlpha(color, d > 0.62 ? [0.85, 0.75, 0.6, 0.4][f % 4] : 0.16);
  });
}

// ---------------------------------------------------------------- Sveta's stand

// He floats behind it, so the middle stays low. live: he is conducting (somebody is at work).
const STAND = {
  // a village bandstand's podium with two horns
  meadow(s, S, f, live) {
    for (const [x, d] of [[13, 1], [50, -1]]) {
      vline(s, x, 14, 14, K);
      vline(s, x + 1, 14, 14, S.gold[1]);
      part(s, (g) => poly(g, [[x - d, 16], [x - d * 9, 3], [x + d * 5, 8]], S.gold[0]));
      line(s, x - d * 8, 4, x + d * 4, 8, S.gold[2]);
      if (live) for (let i = 0; i < 3; i += 1) note(s, x - d * (8 - i * 2), 5 - ((f + i * 2) % 4) * 1.5, "#fff1a8");
    }
    box(s, 9, 24, 46, 20, S.wood[0]);
    s.rect(10, 25, 44, 5, S.wood[2]);
    for (let x = 15; x < 54; x += 6) vline(s, x, 25, 5, S.wood[0]);
    for (let x = 10; x < 54; x += 1) {
      const u = (x - 10) % 11;
      s.rect(x, 31, 1, 4 + Math.round(Math.sin((u / 10) * Math.PI) * 4), Math.floor((x - 10) / 11) % 2 ? S.cloth[1] : S.cloth[0]);
    }
    hline(s, 10, 30, 44, S.gold[2]);
    s.rect(10, 41, 44, 2, S.wood[1]);
  },
  // a tiled dais with brass lanterns and a star dial
  sand(s, S, f, live) {
    for (const x of [11, 52]) {
      pillar(s, x, 8, 2, 20, S.metal);
      lamp(s, S, x, 8 + (live ? (f + x) % 2 : 0), { on: live });
      box(s, x - 2, 26, 6, 3, S.gold[1]);
    }
    part(s, (g) => {
      g.rect(14, 24, 36, 6, S.b.wall[2]);
      g.rect(10, 30, 44, 13, S.b.wall[0]);
    });
    for (let x = 12; x < 52; x += 8) {
      part(s, (g) => poly(g, [[x + 4, 31], [x + 8, 36], [x + 4, 41], [x, 36]], S.b.roof[(x / 4) % 3 | 0]), S.b.roof[1]);
      s.rect(x + 3, 35, 2, 2, live && (x / 8 + f) % 2 < 1 ? "#ffffff" : S.gold[2]);
    }
    s.rect(16, 25, 32, 3, S.cloth[0]);
    for (let x = 17; x < 48; x += 4) s.px(x, 26, S.gold[2]);
    part(s, (g) => oval(g, 32, 26, 6, 6, S.gold));
    ringShape(s, 32, 26, 4.4, 3.2, S.gold[1]);
    const a = live ? (f / 4) * Math.PI : 0.7;
    line(s, 32 - Math.cos(a) * 4, 26 - Math.sin(a) * 4, 32 + Math.cos(a) * 4, 26 + Math.sin(a) * 4, K);
  },
  // a log podium with a fur over it and a bell
  snow(s, S, f, live) {
    for (const x of [10, 52]) {
      post(s, S, x, 10, 34);
      lamp(s, S, x + 1, 6, { on: live || x === 10 });
    }
    s.rect(9, 25, 46, 18, K);
    for (let y = 26; y < 42; y += 4) {
      hline(s, 10, y, 44, S.b.wall[2]);
      s.rect(10, y + 1, 44, 2, S.b.wall[0]);
      hline(s, 10, y + 3, 44, S.b.wall[1]);
      for (const x of [10, 51]) s.rect(x, y, 3, 3, "#c99a63");
    }
    part(s, (g) => {
      g.rect(9, 22, 46, 4, "#ffffff");
      for (let x = 18; x < 46; x += 1) g.rect(x, 25, 1, 7 + (x % 3), x < 24 ? "#ffffff" : x > 40 ? "#cfd9e6" : "#e9f0f8");
    });
    part(s, (g) => {
      const swing = live ? [0, 1, 0, -1][f % 4] : 0;
      oval(g, 32 + swing, 40, 5, 7, S.gold, { top: true });
      g.rect(27 + swing, 39, 10, 2, S.gold[0]);
      g.rect(31 + swing * 2, 41, 2, 2, S.gold[1]);
    });
    if (live) for (const x of [23, 41]) line(s, x, 36, x + (x < 32 ? -2 : 2), 34 + (f % 2), "#fff1a8");
    snowline(s, 6, 45, 52);
  },
  // a deck with two platters and speakers
  neon(s, S, f, live) {
    for (const x of [6, 48]) {
      box(s, x, 9, 11, 35, "#241f3e", S.metal[1]);
      vline(s, x === 6 ? 6 : 58, 10, 33, S.b.sign);
      for (const [y, r] of [[17, 3.6], [30, 4.6]]) {
        const pump = live && f % 2 ? 0.8 : 0;
        oval(s, x + 5.5, y, r + pump, r + pump, S.metal[0]);
        oval(s, x + 5.5, y, r - 1.4 + pump, r - 1.4 + pump, "#17132b");
        s.px(x + 5, y - 1, live ? S.b.sign : S.metal[2]);
      }
    }
    box(s, 15, 24, 34, 20, S.b.wall[1], S.b.accent);
    s.rect(16, 25, 32, 7, S.b.wall[2]);
    for (const [i, x] of [22, 42].entries()) {
      oval(s, x, 28.5, 5, 3, "#17132b");
      const a = live ? f * 0.8 + i : 1;
      s.px(Math.round(x + Math.cos(a) * 3 - 0.5), Math.round(28 + Math.sin(a) * 1.6), S.b.sign);
      s.px(x - 1, 28, "#ffe07a");
    }
    s.rect(31, 27, 2, 4, S.b.accent);
    for (let i = 0; i < 9; i += 1) {
      const h = live ? 2 + Math.floor(noise(i, f, 4) * 8) : 2;
      s.rect(18 + i * 3 + 1, 42 - h, 2, h, i < 3 ? S.b.accent : i < 6 ? "#ffe07a" : S.b.sign);
    }
  },
  // levers, gauges and steam
  rust(s, S, f, live) {
    for (const x of [9, 51]) {
      pipe(s, [[x, 40], [x, 8]], S.b.roof2);
      box(s, x - 2, 5, 7, 4, S.metal[0]);
      if (live) smoke(s, x + 1, 6, f + (x === 9 ? 0 : 2), "#d8d2cc");
    }
    plates(s, 14, 24, 36, 20, S.metal, { size: 30 });
    s.rect(14, 24, 36, 3, S.metal[2]);
    for (const [i, x] of [20, 32, 44].entries()) {
      part(s, (g) => oval(g, x, 33, 5, 5, S.gold));
      oval(s, x, 33, 3.6, 3.6, "#fff6dc");
      const a = Math.PI + (live ? 0.5 + ((f + i) % 4) * 0.6 : 0.4);
      line(s, x, 33, x + Math.cos(a) * 3, 33 + Math.sin(a) * 3, "#e2443f");
    }
    for (const [i, x] of [26, 38].entries()) {
      const lean = live && (f + i) % 2 ? 2 : -2;
      line(s, x, 27, x + lean, 19, K, 3);
      line(s, x + 1, 27, x + lean + 1, 20, S.metal[2]);
      part(s, (g) => oval(g, x + lean + 1.5, 18, 2, 2, ["#e2443f", "#a02a2e", "#ff8a80"]));
    }
    for (let x = 15; x < 49; x += 1) s.rect(x, 40, 1, 3, (x >> 2) % 2 ? K : S.gold[0]);
  },
  // a ship's bridge
  harbor(s, S, f, live) {
    for (const x of [9, 53]) {
      pillar(s, x, 12, 2, 32, S.b.wall);
      if (x === 9) lamp(s, S, x, 9, { on: live });
    }
    flag(s, S, 53, 2, 12, live ? f : 0, S.b.accent);
    for (const y of [20, 28]) {
      hline(s, 11, y, 42, K);
      hline(s, 11, y + 1, 42, "#e9dcb4");
    }
    box(s, 13, 30, 38, 14, S.b.roof[0]);
    hline(s, 14, 31, 36, S.b.roof[2]);
    s.rect(14, 41, 36, 2, "#f2f7f8");
    part(s, (g) => {
      g.rect(42, 21, 5, 11, S.gold[1]);
      oval(g, 44.5, 21, 4, 4, S.gold);
    });
    s.rect(44, 19, 1, 3, live && f % 2 ? "#e2443f" : K);
    // the wheel
    const turn = live ? (f / 4) * (Math.PI / 4) : 0;
    part(s, (g) => {
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + turn;
        line(g, 28, 33, 28 + Math.cos(a) * 10, 33 + Math.sin(a) * 10, S.wood[0], 1);
      }
      ringShape(g, 28.5, 33.5, 8, 5.6, S.wood[2]);
      oval(g, 28.5, 33.5, 2.4, 2.4, S.gold);
    });
  },
  // mission control
  orbit(s, S, f, live) {
    pillar(s, 9, 14, 2, 28, S.metal);
    dish(s, 10, 9, 7, S.b.wall, live && f % 2 === 0);
    // a small world, turning in light
    box(s, 47, 27, 9, 4, S.metal[0]);
    glow(s, 51.5, 16, 9, "#7dd3fc", 0.35);
    oval(s, 51.5, 16, 6, 6, ["#5ab8e8", "#2f7fb8", "#c8f4ff"]);
    for (let i = 0; i < 3; i += 1) s.rect(47 + ((i * 4 + (live ? f : 0)) % 8), 13 + i * 3, 3, 1, "#e9fbff");
    part(s, (g) => {
      poly(g, [[10, 27], [54, 27], [58, 44], [6, 44]], (x, y) => (y < 30 ? S.b.wall[2] : x > 50 ? S.b.wall[1] : S.b.wall[0]));
    });
    for (const [i, x] of [12, 26, 40].entries()) {
      box(s, x, 31, 13, 8, "#132a50");
      for (let k = 0; k < 11; k += 1) s.px(x + 1 + k, 35 - Math.round(Math.sin(k * 0.9 + i * 2 + (live ? f * 1.6 : 0)) * (live ? 2 : 1)), i === 1 ? "#f08a3c" : "#8fe3ff");
    }
    for (let i = 0; i < 9; i += 1) s.rect(12 + i * 5, 41, 2, 1, live && (i + f) % 3 === 0 ? "#4ADE80" : S.b.roof2[0]);
  },
};
function note(s, x, y, color) {
  x = Math.round(x);
  y = Math.round(y);
  s.rect(x, y + 3, 2, 2, color);
  vline(s, x + 2, y, 4, color);
  s.px(x + 3, y + 1, color);
}

// ---------------------------------------------------------------- the plan table

// The table is the place's own; the plan on it is the same everywhere: nothing yet, a draft, an approved blueprint.
const TABLE = {
  meadow(s, S) {
    for (const x of [6, 39]) for (const d of [0, 1]) line(s, x + 1, 20, x + (d ? 4 : -2), 29, d ? K : S.wood[1], 2);
    box(s, 2, 10, 44, 14, S.wood[0]);
    s.rect(3, 11, 42, 8, S.wood[2]);
    for (const y of [13, 16]) hline(s, 3, y, 42, S.wood[0]);
    s.rect(3, 22, 42, 1, S.wood[1]);
  },
  sand(s, S) {
    s.rect(1, 25, 46, 6, K);
    s.rect(2, 26, 44, 4, S.cloth[0]);
    for (let x = 4; x < 45; x += 4) s.rect(x, 27, 2, 2, S.gold[2]);
    for (let x = 2; x < 46; x += 2) s.px(x, 30, S.cloth[1]);
    for (const x of [6, 39]) pillar(s, x, 20, 3, 8, S.wood);
    part(s, (g) => {
      oval(g, 24, 16, 21, 8, S.b.roof[0]);
      g.rect(3, 16, 42, 3, S.b.roof[1]);
    });
    oval(s, 24, 15, 19, 6, S.wood[2]);
    for (let x = 6; x < 43; x += 5) s.rect(x, 18 + Math.round((1 - ((x - 23) / 21) ** 2) * 4), 2, 1, S.gold[2]);
  },
  snow(s, S) {
    for (const x of [7, 36]) {
      pillar(s, x, 20, 5, 10, S.wood);
      s.rect(x - 1, 29, 7, 2, "#ffffff");
    }
    part(s, (g) => {
      for (let i = 0; i < 4; i += 1) {
        g.rect(2, 10 + i * 3, 44, 3, S.b.wall[0]);
        hline(g, 2, 10 + i * 3, 44, S.b.wall[2]);
      }
      g.rect(2, 22, 44, 2, S.b.wall[1]);
    });
    for (const x of [2, 43]) for (let y = 10; y < 22; y += 3) s.rect(x, y, 3, 2, "#c99a63");
    part(s, (g) => {
      g.rect(1, 8, 9, 4, "#ffffff");
      g.rect(39, 8, 8, 3, "#ffffff");
    });
  },
  neon(s, S) {
    part(s, (g) => poly(g, [[18, 22], [30, 22], [34, 30], [14, 30]], S.metal[0]));
    glow(s, 24, 18, 24, S.b.accent, 0.12);
    box(s, 2, 11, 44, 13, S.b.wall[1], S.b.accent);
    s.rect(4, 13, 40, 7, "#17132b");
    for (let x = 6; x < 43; x += 4) vline(s, x, 13, 7, withAlpha(S.b.accent, 0.3));
    hline(s, 4, 16, 40, withAlpha(S.b.accent, 0.3));
    hline(s, 3, 22, 42, S.b.sign);
  },
  rust(s, S) {
    for (const x of [5, 40]) {
      pillar(s, x, 20, 3, 10, S.metal);
      box(s, x - 2, 28, 7, 3, S.metal[0]);
    }
    box(s, 2, 10, 44, 14, S.metal[0]);
    s.rect(3, 11, 42, 8, S.metal[2]);
    for (let i = 0; i < 9; i += 1) s.px(5 + ((i * 11) % 38), 12 + ((i * 5) % 6), S.metal[0]);
    for (let x = 3; x < 45; x += 1) s.rect(x, 20, 1, 3, (x >> 2) % 2 ? K : S.gold[0]);
    part(s, (g) => {
      g.rect(39, 6, 5, 6, S.metal[1]);
      g.rect(36, 5, 10, 2, S.metal[0]);
    });
  },
  harbor(s, S) {
    for (const x of [5, 38]) {
      box(s, x - 1, 21, 7, 10, S.wood[0]);
      hline(s, x, 25, 5, S.wood[1]);
      vline(s, x, 22, 8, S.wood[2]);
    }
    box(s, 2, 10, 44, 14, S.b.roof[0]);
    s.rect(3, 11, 42, 8, S.wood[2]);
    for (const y of [13, 16]) hline(s, 3, y, 42, S.wood[0]);
    hline(s, 3, 20, 42, S.b.roof[2]);
    sag(3, 22, 45, 22, 3, (x, y, i) => s.px(x, y, i % 3 ? "#e9dcb4" : "#a8925c"));
    // a compass
    part(s, (g) => oval(g, 41, 11, 4, 3.4, S.gold));
    s.rect(40, 10, 2, 1, "#e2443f");
  },
  orbit(s, S) {
    part(s, (g) => {
      poly(g, [[20, 20], [28, 20], [30, 28], [18, 28]], S.metal[0]);
      g.rect(13, 28, 22, 3, S.metal[1]);
    });
    glow(s, 24, 16, 23, "#7dd3fc", 0.14);
    part(s, (g) => {
      g.rect(4, 10, 40, 13, S.b.wall[0]);
      g.rect(2, 12, 44, 9, S.b.wall[0]);
      hline(g, 4, 10, 40, "#ffffff");
      g.rect(3, 21, 42, 2, S.b.wall[1]);
    });
    s.rect(6, 12, 36, 7, "#1c3464");
    for (let x = 8; x < 42; x += 4) vline(s, x, 12, 7, "#24427a");
    for (const x of [4, 42]) s.rect(x, 20, 3, 1, S.b.roof2[0]);
  },
};
function planSheet(s, S, state) {
  if (state !== "draft" && state !== "approved") {
    // nothing planned: a clean sheet and a pencil
    part(s, (g) => poly(g, [[14, 8], [31, 6], [33, 16], [16, 18]], "#fffaf0"));
    line(s, 34, 17, 40, 12, "#ffcf4d", 2);
    s.rect(33, 18, 2, 2, K);
    return;
  }
  const done = state === "approved";
  const paper = done ? "#2f5fb3" : "#fff1cf";
  const pen = done ? "#c4e2fa" : "#b89a62";
  part(s, (g) => {
    g.rect(8, 3, 32, 16, paper);
    g.rect(6, 3, 3, 16, done ? "#234a8e" : "#e3cb95");
    g.rect(39, 3, 3, 16, done ? "#234a8e" : "#e3cb95");
  });
  hline(s, 9, 3, 30, shade(paper, 0.3));
  // the drawing: a small house of lines, a few notes
  for (const [x, y, w] of [[11, 8, 9], [11, 16, 9], [23, 5, 13], [23, 7, 9]]) hline(s, x, y, w, pen);
  for (const x of [11, 15, 19]) vline(s, x, 8, 8, pen);
  line(s, 11, 8, 15, 5, pen);
  line(s, 15, 5, 19, 8, pen);
  if (done) {
    part(s, (g) => oval(g, 32, 14, 5.5, 5.5, ["#4ADE80", "#22a05a", "#b8f8cf"]));
    tick(s, 29, 11, K);
  } else {
    box(s, 16, 10, 23, 9, "#fff1cf", "#e2443f");
    text(s, "DRAFT", 18, 12, "#e2443f", { font: "3x5" });
  }
}
// A 7×6 tick mark.
function tick(s, x, y, color) {
  for (const [dx, dy] of [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]) s.rect(x + dx, y + dy - 1, 1, 2, color);
}

// ---------------------------------------------------------------- the notice board

const NOTE_COLORS = {
  meadow: ["#fffaf0", "#ffe07a", "#cfe8b8"], sand: ["#fff6dc", "#ffd08a", "#bfe4e0"], snow: ["#ffffff", "#ffe9a8", "#c9dcf0"], neon: ["#6ff0dc", "#ff8fbd", "#ffe07a"],
  rust: ["#e8ddc8", "#ffcf4d", "#c9ced6"], harbor: ["#ffffff", "#ffe07a", "#bfe6f5"], orbit: ["#8fe3ff", "#ffbe8a", "#c8f4ff"],
};
function noticeBoard(s, S, count) {
  const n = Math.max(0, Math.min(99, Math.floor(Number(count) || 0)));
  for (const x of [8, 37]) post(s, S, x, 26, 13);
  const top = S.name === "meadow" || S.name === "harbor" ? 6 : 4;
  board(s, S, 1, top, 46, 27 - top + 3);
  if (S.name === "meadow") roof(s, S, 1, 0, 46, 6);
  if (S.name === "harbor") roof(s, S, 1, 0, 46, 6);
  if (S.name === "rust") for (const x of [12, 35]) lamp(s, S, x, 3);
  if (S.name === "neon") for (const x of [3, 44]) s.rect(x, 1, 1, 3, S.b.sign);
  if (S.name === "orbit") lamp(s, S, 24, 3, { on: n > 0, color: "#f08a3c" });
  if (S.name === "sand") s.rect(22, 3, 4, 1, S.gold[2]);
  const colors = NOTE_COLORS[S.name];
  if (!n) {
    // all clear: a tick on an empty board
    part(s, (g) => oval(g, 24, 18, 7, 7, ["#4ADE80", "#22a05a", "#b8f8cf"]));
    tick(s, 21, 15, K);
    return;
  }
  const shown = Math.min(8, n);
  const cols = shown <= 3 ? shown : 4;
  const left = 24 - Math.round((cols * 10) / 2);
  for (let i = 0; i < shown; i += 1) {
    const row = shown <= 3 ? 0.5 : Math.floor(i / 4);
    const x = left + (i % cols) * 10 + 1;
    const y = Math.round(top + 4 + row * 10 + (noise(i, 3, 7) < 0.5 ? 0 : 1));
    box(s, x, y, 8, 9, colors[i % 3]);
    for (const [dy, w] of [[4, 4], [6, 3]]) hline(s, x + 2, y + dy, w, shade(colors[i % 3], -0.45));
    s.rect(x + 3, y + 1, 2, 2, S.name === "neon" || S.name === "orbit" ? "#ffffff" : "#e2443f");
  }
  if (n > 8) {
    const label = `${n}`;
    const w = textWidth(label, "3x5") + 6;
    box(s, 47 - w, top - 3, w, 9, "#e2443f");
    text(s, label, 50 - w, top - 1, "#ffffff", { font: "3x5" });
  }
}

// ---------------------------------------------------------------- the checkpoint (what you still have to bring)

const BOOTH = {
  meadow(s, S) {
    wall(s, S, 4, 18, 22, 26);
    s.rect(4, 38, 22, 6, S.stone[0]);
    spire(s, 15, 4, 28, 14, S.b.roof);
    win(s, S, 10, 23, 10, 7);
  },
  sand(s, S) {
    wall(s, S, 5, 14, 20, 30);
    roof(s, S, 3, 5, 24, 11, { alt: true });
    win(s, S, 11, 22, 8, 9);
    part(s, (g) => {
      for (let x = 0; x < 22; x += 1) g.rect(4 + x, 17, 1, 4, Math.floor(x / 4) % 2 ? S.cloth[1] : S.cloth[0]);
    });
  },
  snow(s, S) {
    wall(s, S, 4, 20, 22, 24);
    gable(s, S, 4, 7, 22, 13, { thick: 5 });
    win(s, S, 10, 24, 10, 7);
    snowline(s, 1, 45, 28);
  },
  neon(s, S) {
    s.rect(4, 11, 22, 33, K);
    s.rect(5, 12, 20, 31, S.b.wall[0]);
    s.rect(5, 12, 20, 3, S.b.roof[2]);
    for (const x of [4, 25]) vline(s, x, 11, 33, S.b.accent);
    hline(s, 4, 11, 22, S.b.accent);
    box(s, 8, 17, 14, 12, "#17132b", S.b.sign);
    glow(s, 15, 23, 8, S.b.sign, 0.3);
    hline(s, 5, 42, 20, S.b.sign);
  },
  rust(s, S) {
    plates(s, 5, 14, 20, 30, S.metal, { size: 15 });
    part(s, (g) => poly(g, [[2, 14], [2, 10], [24, 5], [28, 5], [28, 14]], (x) => (x % 4 === 3 ? S.b.roof2[1] : S.b.roof2[0])));
    win(s, S, 11, 19, 9, 9);
    pipe(s, [[1, 40], [1, 16]], S.b.roof2);
  },
  harbor(s, S) {
    wall(s, S, 5, 16, 20, 28);
    for (let y = 16; y < 44; y += 1) for (const x of [5, 6, 23, 24]) if (((y >> 2) + (x > 10 ? 0 : 0)) % 2) s.px(x, y, S.b.roof2[0]);
    roof(s, S, 2, 6, 26, 10, { alt: true });
    box(s, 9, 20, 12, 8, S.b.glass);
    line(s, 11, 26, 15, 22, "#ffffff");
  },
  orbit(s, S) {
    pillar(s, 5, 16, 20, 28, S.b.wall);
    dome(s, 15, 17, 12, 11, S.b.wall);
    s.rect(5, 17, 20, 2, S.b.roof2[0]);
    box(s, 8, 21, 14, 8, S.b.glass);
    line(s, 10, 27, 15, 22, "#ffffff");
    box(s, 3, 41, 24, 4, S.metal[0]);
  },
};
// What closes the way, hinged at (31, 30). open: it stands up (or is off).
const BARRIER = {
  meadow(s, S, open) {
    boom(s, open, ["#fff1c8", "#e2443f"], S.wood);
  },
  sand(s, S, open) {
    // a rope with cloths, or the rope let down
    for (const x of [30, 59]) {
      pillar(s, x, 24, 3, 20, S.wood);
      part(s, (g) => oval(g, x + 1.5, 23, 2.6, 2.6, S.gold));
    }
    sag(33, 27, 59, 27, open ? 15 : 3, (x, y, i) => {
      s.rect(x, y, 1, 2, i % 4 < 2 ? "#f2dcab" : "#a9834e");
      if (!open && i % 7 === 3) part(s, (g) => g.rect(x - 1, y + 2, 4, 6, (i / 7) % 2 < 1 ? S.cloth[0] : S.b.roof[0]));
    });
  },
  snow(s, S, open) {
    boom(s, open, ["#ffffff", "#3d6aa8"], S.wood, true);
    snowline(s, 28, 45, 8);
  },
  neon(s, S, open, f) {
    for (const x of [30, 58]) {
      box(s, x - 1, 20, 6, 25, S.metal[1]);
      vline(s, x + 1, 22, 20, open ? "#4ADE80" : S.b.sign);
      vline(s, x + 2, 22, 20, open ? "#b8f8cf" : "#ffb0d2");
    }
    if (open) hline(s, 35, 43, 22, withAlpha("#4ADE80", 0.7));
    else for (const y of [24, 30, 36]) {
      s.rect(35, y - 1, 22, 3, withAlpha("#ff5fa2", 0.3));
      hline(s, 35, y, 22, (f + y / 6) % 2 ? "#ffffff" : "#ff5fa2");
    }
  },
  rust(s, S, open) {
    boom(s, open, ["#ffcf4d", "#2b2b30"], S.metal);
    if (!open) for (let x = 38; x < 60; x += 6) vline(s, x, 32, 8, S.metal[0]);
  },
  harbor(s, S, open) {
    boom(s, open, ["#ffffff", "#c8402e"], S.metal);
    part(s, (g) => ringShape(g, 34, 40, 4.4, 1.8, (x, y) => ((Math.floor((Math.atan2(y - 39.5, x - 33.5) / Math.PI) * 2 + 4) % 2) ? "#ffffff" : "#ff7a2a")));
  },
  orbit(s, S, open, f) {
    for (const x of [30, 58]) {
      pillar(s, x, 18, 4, 26, S.b.wall);
      s.rect(x, 20, 4, 3, open ? "#4ADE80" : "#f08a3c");
      box(s, x - 2, 42, 8, 3, S.metal[0]);
    }
    if (!open) for (let y = 24; y < 41; y += 1) for (let x = 35; x < 57; x += 1) s.px(x, y, withAlpha("#7dd3fc", (x + y * 2 + f * 3) % 6 < 2 ? 0.62 : 0.26));
  },
};
function boom(s, open, colors, tones, snow = false) {
  pillar(s, 31, 26, 4, 18, tones);
  part(s, (g) => {
    for (let i = 0; i < 29; i += 1) {
      const c = colors[Math.floor(i / 5) % 2];
      if (open) g.rect(32 + Math.round(i * 0.28), 26 - Math.round(i * 0.82), 3, 2, c);
      else {
        g.rect(33 + i, 27, 1, 3, c);
        g.px(33 + i, 29, shade(c, -0.25));
      }
    }
  });
  part(s, (g) => oval(g, 33, 28.5, 3, 3, tones));
  if (snow && !open) for (let x = 38; x < 62; x += 1) if (x % 9 < 6) s.px(x, 26, "#ffffff");
  if (!open) pillar(s, 58, 32, 2, 12, tones);
}
function checkpoint(s, S, state, count, f) {
  const open = state === "ticked";
  shadow(s, 3, 44, 24, 3);
  BARRIER[S.name](s, S, open, f);
  BOOTH[S.name](s, S);
  lamp(s, S, 15, S.name === "neon" ? 7 : 3, { on: state !== "none", color: state === "none" ? "#8a90a0" : open ? "#4ADE80" : f % 2 ? "#EF4444" : "#ff8a80" });
  const label = countLabel(count);
  if (label) plate(s, S, label, 15, 32, { ink: open ? (S.name === "harbor" ? "#16803c" : "#4ADE80") : null });
  else if (open) {
    part(s, (g) => oval(g, 15, 35, 5, 5, ["#4ADE80", "#22a05a", "#b8f8cf"]));
    tick(s, 12, 32, K);
  }
}
const countLabel = (count) => (count && Number.isFinite(Number(count.total)) && Number.isFinite(Number(count.provided)) ? `${count.provided}/${count.total}` : null);

// ---------------------------------------------------------------- the depot (one piece of goods per piece of technology)

// 12×13 px, standing on (x + 6, y + 13). i picks its colour.
const GOODS = {
  meadow(s, S, x, y, i) {
    const c = tone(["#b98548", "#a56a35", "#c9985c", "#9a6c3a"][i % 4], 0.28);
    box(s, x, y + 2, 12, 11, c[0]);
    hline(s, x + 1, y + 3, 10, c[2]);
    box(s, x + 1, y + 4, 10, 8, null, c[1]);
    line(s, x + 2, y + 5, x + 8, y + 11, c[1], 1);
  },
  sand(s, S, x, y, i) {
    const c = [S.b.roof2, S.b.roof, S.stone, tone("#a35a8a")][i % 4];
    if (i % 3 === 2) {
      // a basket of spice
      part(s, (g) => {
        g.rect(x + 1, y + 7, 10, 5, S.wood[2]);
        oval(g, x + 6, y + 7, 4.6, 5, ["#e0a83a", "#c8663a", "#ffe08a"], { top: true });
      });
      for (let k = 2; k < 11; k += 3) vline(s, x + k, y + 8, 4, S.wood[0]);
      return;
    }
    part(s, (g) => {
      oval(g, x + 6, y + 8, 5, 4.6, c);
      g.rect(x + 4, y + 2, 4, 3, c[0]);
      g.rect(x + 3, y + 1, 6, 1, c[2]);
    });
    hline(s, x + 2, y + 8, 8, S.cloth[1]);
  },
  snow(s, S, x, y, i) {
    if (i % 3 === 0) {
      part(s, (g) => oval(g, x + 6, y + 7, 5, 5.6, S.wood));
      for (const yy of [y + 5, y + 9]) hline(s, x + 2, yy, 8, S.metal[1]);
      return;
    }
    const c = tone(["#b5402f", "#3d6aa8", "#5a7a3a", "#c98a3a"][i % 4]);
    box(s, x, y + 3, 12, 10, c[0]);
    hline(s, x + 1, y + 4, 10, c[2]);
    vline(s, x + 5, y + 4, 8, "#ffe9a8");
    hline(s, x + 1, y + 8, 10, "#ffe9a8");
  },
  neon(s, S, x, y, i) {
    const c = ["#6ff0dc", "#ff5fa2", "#ffe07a", "#8b6fe0"][i % 4];
    box(s, x, y + 2, 12, 11, "#17132b", c);
    s.rect(x + 2, y + 4, 8, 7, withAlpha(c, 0.4));
    s.rect(x + 4, y + 6, 4, 3, c);
    s.px(x + 4, y + 6, "#ffffff");
  },
  rust(s, S, x, y, i) {
    if (i % 2) {
      const c = [tone("#c96a30"), tone("#5f7d8c")][(i >> 1) % 2];
      pillar(s, x + 2, y + 2, 9, 10, c);
      for (const yy of [y + 4, y + 8]) hline(s, x + 2, yy, 9, c[1]);
      return;
    }
    // ingots
    for (const [dx, dy] of [[0, 8], [6, 8], [3, 3]]) {
      box(s, x + dx, y + dy, 7, 5, i % 4 ? S.gold[0] : S.metal[2]);
      hline(s, x + dx + 1, y + dy + 1, 5, i % 4 ? S.gold[2] : "#d8dde4");
    }
  },
  harbor(s, S, x, y, i) {
    const c = [S.b.roof2, S.b.roof, tone("#e0a020"), tone("#3f8f6a")][i % 4];
    box(s, x - 1, y + 2, 14, 11, c[0]);
    hline(s, x, y + 3, 12, c[2]);
    for (let k = 2; k < 12; k += 3) vline(s, x + k, y + 5, 6, c[1]);
    hline(s, x, y + 11, 12, c[1]);
  },
  orbit(s, S, x, y, i) {
    const c = ["#f08a3c", "#3d7bd9", "#4ADE80", "#8b6fe0"][i % 4];
    part(s, (g) => {
      g.rect(x + 2, y + 2, 8, 11, S.b.wall[0]);
      g.rect(x + 1, y + 4, 10, 8, S.b.wall[0]);
      vline(g, x + 2, y + 3, 9, "#ffffff");
      vline(g, x + 9, y + 3, 9, S.b.wall[1]);
    });
    s.rect(x + 1, y + 6, 10, 3, c);
    s.px(x + 3, y + 7, "#ffffff");
  },
};
function depot(s, S, count) {
  const n = Math.max(0, Math.min(12, Math.floor(Number(count) || 0)));
  shadow(s, 2, 61, 92, 3);
  // the frame and the back of the store
  s.rect(3, 20, 90, 42, K);
  const back = mix(S.name === "orbit" ? "#5d6476" : S.b.wall[1], K, S.name === "neon" ? 0.35 : 0.55);
  s.rect(4, 21, 88, 40, back);
  for (let x = 8; x < 92; x += 8) vline(s, x, 21, 40, shade(back, -0.2));
  s.rect(4, 21, 88, 5, shade(back, -0.4));
  for (const x of [4, 87]) {
    if (S.name === "neon") {
      s.rect(x, 21, 5, 40, S.b.wall[0]);
      vline(s, x + 2, 21, 40, S.b.accent);
    } else {
      const tones = S.name === "sand" ? S.b.wall : S.name === "rust" || S.name === "harbor" ? S.metal : S.name === "orbit" ? S.b.wall : S.wood;
      pillar(s, x, 21, 5, 40, tones);
    }
  }
  // two shelves
  const shelf = { sand: S.stone, neon: [S.b.sign, "#a8326a", "#ffb0d2"], rust: S.metal, harbor: S.metal, orbit: S.b.wall }[S.name] ?? S.wood;
  for (const y of [41, 58]) {
    box(s, 8, y, 80, 4, shelf[0]);
    hline(s, 9, y + 1, 78, shelf[2]);
  }
  for (let i = 0; i < n; i += 1) GOODS[S.name](s, S, 11 + (i % 6) * 13, i < 6 ? 45 : 28, i);
  if (!n) for (let i = 0; i < 6; i += 1) box(s, 12 + i * 13, 50, 10, 8, null, withAlpha(S.b.wall[2], 0.35));
  // the roof
  if (S.name === "meadow") {
    roof(s, S, 0, 4, 96, 18);
    gable(s, S, 36, 5, 24, 13);
    part(s, (g) => g.rect(43, 12, 10, 6, "#e0b84a"));
    for (let x = 43; x < 53; x += 2) s.px(x, 13 + (x % 3), "#b8923a");
  } else if (S.name === "sand") {
    roof(s, S, 1, 4, 94, 13, { alt: true });
    part(s, (g) => {
      for (let x = 0; x < 92; x += 1) g.rect(2 + x, 17, 1, 6 + (Math.floor(x / 6) % 2 ? 0 : 2), Math.floor(x / 6) % 2 ? S.cloth[1] : [S.cloth[0], S.b.roof[0]][Math.floor(x / 12) % 2]);
    });
  } else if (S.name === "snow") {
    roof(s, S, 0, 2, 96, 20);
  } else if (S.name === "neon") {
    roof(s, S, 1, 9, 94, 13);
    for (const x of [14, 72]) part(s, (g) => oval(g, x + 5, 9, 5, 4, S.metal));
    vline(s, 84, 1, 8, S.metal[2]);
    s.rect(83, 0, 3, 2, S.b.sign);
  } else if (S.name === "rust") roof(s, S, 0, 4, 96, 18, { alt: true });
  else if (S.name === "harbor") {
    roof(s, S, 0, 5, 96, 17);
    // the crane beam over the door
    box(s, 66, 0, 5, 9, S.b.sign);
  } else {
    roof(s, S, 0, 5, 96, 17, { alt: true });
    dish(s, 82, 6, 5, S.b.wall);
  }
  plate(s, S, "DEPOT", 48, S.name === "sand" ? 8 : 18);
}

// ---------------------------------------------------------------- the dock (where idle robots rest)

// Four places in the crew's colours (Rade, Toma, Vida, Spasa stand in front of them at x 14, 34, 54, 74) and a fifth.
const BAYS = ["#ff9a1a", "#1f8f80", "#8b55c9", "#e2443f", "#d9a13a"];
const BAY_X = [14, 34, 54, 74, 90];
function dock(s, S, f) {
  // the mat they stand on
  const mat = { meadow: S.wood[1], sand: "#a3502a", snow: "#9c4a34", neon: "#17132b", rust: "#33291f", harbor: "#59636e", orbit: "#6b7079" }[S.name];
  s.rect(2, 34, 92, 9, withAlpha(mat, 0.75));
  for (const [i, x] of BAY_X.entries()) if (i < 4) s.rect(x - 7, 41, 14, 1, BAYS[i]);
  shadow(s, 1, 32, 94, 3);
  const plug = (x, y, i) => {
    box(s, x - 3, y, 7, 6, K, BAYS[i]);
    s.rect(x - 2, y + 1, 5, 4, (i + f) % 2 ? BAYS[i] : shade(BAYS[i], 0.45));
  };
  switch (S.name) {
    case "meadow":
      // a long bench under a small roof
      for (const x of [3, 24, 44, 64, 90]) pillar(s, x, 8, 2, 24, S.wood);
      box(s, 2, 15, 92, 7, S.wood[0]);
      hline(s, 3, 16, 90, S.wood[2]);
      box(s, 2, 25, 92, 5, S.wood[2]);
      hline(s, 3, 28, 90, S.wood[0]);
      roof(s, S, 0, 1, 96, 11);
      for (const [i, x] of BAY_X.entries()) if (i < 4) plug(x, 16, i);
      break;
    case "sand":
      for (const x of [2, 91]) pillar(s, x, 6, 3, 26, S.wood);
      wall(s, S, 5, 20, 86, 12);
      for (const [i, x] of BAY_X.entries()) if (i < 4) part(s, (g) => {
        g.rect(x - 8, 18, 16, 5, [S.b.roof2[0], S.b.roof[0]][i % 2]);
        g.rect(x - 8, 18, 16, 1, S.gold[2]);
      });
      part(s, (g) => {
        for (let x = 0; x < 94; x += 1) g.rect(1 + x, 4 + Math.round(Math.sin((x / 94) * Math.PI * 4) ** 2 * 3), 1, 7, Math.floor(x / 6) % 2 ? S.cloth[1] : S.cloth[0]);
      });
      for (const [i, x] of BAY_X.entries()) if (i < 4) plug(x, 25, i);
      break;
    case "snow":
      s.rect(3, 16, 90, 16, K);
      for (let y = 17; y < 31; y += 5) {
        s.rect(4, y, 88, 4, S.b.wall[0]);
        hline(s, 4, y, 88, S.b.wall[2]);
        for (const x of [4, 89]) s.rect(x, y, 3, 4, "#c99a63");
      }
      part(s, (g) => {
        for (let x = 2; x < 94; x += 1) g.rect(x, 12 - Math.round(Math.sin(x * 0.3) + 1), 1, 6 + (x % 5 === 0 ? 1 : 0), x > 80 ? "#dce8f4" : "#ffffff");
      });
      for (const x of [24, 64]) {
        post(s, S, x - 1, 4, 14);
        lamp(s, S, x, 2);
      }
      for (const [i, x] of BAY_X.entries()) if (i < 4) plug(x, 20, i);
      break;
    case "neon":
      box(s, 2, 14, 92, 18, S.b.wall[1], S.b.accent);
      s.rect(3, 15, 90, 3, S.b.wall[2]);
      for (const [i, x] of BAY_X.entries()) if (i < 4) {
        glow(s, x, 20, 11, BAYS[i], 0.35);
        box(s, x - 8, 6, 16, 24, withAlpha("#17132b", 0.6), BAYS[i]);
        for (let y = 24; y > 24 - 3 * (2 + ((f + i) % 3)); y -= 3) hline(s, x - 5, y, 10, BAYS[i]);
        plug(x, 8, i);
      }
      break;
    case "rust":
      pipe(s, [[2, 12], [90, 12]], S.b.roof2);
      plates(s, 3, 18, 90, 14, S.metal, { size: 30 });
      for (let x = 4; x < 92; x += 1) s.rect(x, 29, 1, 3, (x >> 2) % 2 ? K : S.gold[0]);
      for (const [i, x] of BAY_X.entries()) if (i < 4) {
        pipe(s, [[x - 1, 24], [x - 1, 12]], S.metal);
        part(s, (g) => oval(g, x, 8, 5, 5, S.gold));
        oval(s, x, 8, 3.4, 3.4, "#fff6dc");
        line(s, x, 8, x + ((f + i) % 2 ? 2 : -2), 6, "#e2443f");
        plug(x, 21, i);
      }
      break;
    case "harbor":
      for (const x of [3, 24, 44, 64, 89]) {
        pillar(s, x, 8, 3, 24, S.wood);
        s.rect(x, 8, 3, 2, "#f2f7f8");
      }
      box(s, 1, 22, 94, 9, S.wood[0]);
      for (let x = 5; x < 94; x += 6) vline(s, x, 23, 7, S.wood[1]);
      hline(s, 2, 23, 92, S.wood[2]);
      for (let i = 0; i < 4; i += 1) sag([6, 27, 47, 67][i], 12, [24, 44, 64, 89][i], 12, 5, (x, y, k) => s.rect(x, y, 1, 2, k % 3 ? "#e9dcb4" : "#a8925c"));
      for (const [i, x] of BAY_X.entries()) if (i < 4) part(s, (g) => ringShape(g, x + 0.5, 23.5, 6, 2.8, (px, py) => (Math.floor(((Math.atan2(py + 0.5 - 23.5, px + 0.5 - x - 0.5) / Math.PI) * 4 + 9) / 2) % 2 ? "#ffffff" : BAYS[i])));
      for (const [i, x] of BAY_X.entries()) if (i < 4) s.rect(x - 1, 14 + ((i + f) % 2), 3, 3, BAYS[i]);
      break;
    default:
      box(s, 1, 20, 94, 12, S.b.wall[0]);
      hline(s, 2, 21, 92, "#ffffff");
      s.rect(2, 28, 92, 3, S.metal[0]);
      for (const [i, x] of BAY_X.entries()) if (i < 4) {
        part(s, (g) => archShape(g, x - 9, 3, 18, 28, S.b.wall[0]));
        part(s, (g) => archShape(g, x - 6, 6, 12, 24, "#1c3464"));
        for (let y = 9; y < 28; y += 4) hline(s, x - 4, y + (f % 2) * 2, 8, withAlpha(BAYS[i], 0.8));
        s.rect(x - 2, 4, 4, 1, BAYS[i]);
      }
  }
  // the fifth place: the power unit
  const x = 90;
  if (S.name === "sand" || S.name === "meadow") part(s, (g) => {
    oval(g, x - 1, 27, 5, 5, S.name === "sand" ? S.b.roof2 : S.wood);
    g.rect(x - 3, 20, 4, 3, S.name === "sand" ? S.b.roof2[0] : S.wood[2]);
  });
  else {
    box(s, x - 5, 13, 10, 19, S.metal[0]);
    vline(s, x - 4, 14, 17, S.metal[2]);
    box(s, x - 3, 16, 6, 8, "#17132b");
    for (let i = 0; i < 3; i += 1) hline(s, x - 2, 22 - i * 2, 4, i <= f % 3 ? "#4ADE80" : "#24503a");
    s.rect(x - 2, 27, 4, 2, S.gold[0]);
  }
}

// ---------------------------------------------------------------- signs: a district, a street

const STAGE = { draft: "#d6bf98", approved: "#3d7bd9", verified: "#2DD4BF", done: "#4ADE80" };
function yardSign(s, S, state, extra) {
  const fill = STAGE[state] ?? STAGE.draft;
  for (const x of [9, 36]) post(s, S, x, 24, 14);
  board(s, S, 1, 3, 46, 25, fill);
  const id = String(extra?.id ?? "").slice(0, 6);
  const label = String(extra?.label ?? "").slice(0, 10);
  if (id) signText(s, id, 24, label ? 7 : 11, "#ffffff");
  if (label) {
    const ink = S.name === "neon" ? shade(fill, 0.6) : state === "approved" ? "#ffffff" : K;
    text(s, label, 24 - Math.ceil(textWidth(label, "3x5") / 2), 18, ink, { font: "3x5" });
  }
  // the stage again as a mark, for who doesn't see the colour
  if (state === "done" || state === "verified") {
    part(s, (g) => oval(g, 42, 5, 4.6, 4.6, tone(fill)));
    tick(s, 39, 2, K);
  }
}
function laneSign(s, S, extra) {
  const id = String(extra?.id ?? "").slice(0, 6);
  const w = Math.max(16, textWidth(id, "3x5") + 9);
  const x = 16 - Math.ceil(w / 2);
  post(s, S, S.name === "snow" ? 14 : 15, 11, 12);
  const [fill, pen] = S.plate;
  if (S.name === "neon") {
    board(s, S, x, 3, w, 11, S.b.sign);
  } else if (S.name === "meadow" || S.name === "sand") {
    // a finger post
    part(s, (g) => poly(g, [[x, 3], [x + w - 3, 3], [x + w + 1, 7.5], [x + w - 3, 12], [x, 12]], (px, py) => (py < 4 ? shade(fill, 0.3) : fill)));
  } else if (S.name === "snow") {
    box(s, x, 3, w, 11, fill);
    part(s, (g) => g.rect(x, 1, w, 3, "#ffffff"));
  } else if (S.name === "orbit") {
    part(s, (g) => {
      g.rect(x + 1, 2, w - 2, 11, fill);
      g.rect(x, 3, w, 9, fill);
    });
    s.rect(x + 1, 11, w - 2, 1, S.b.roof2[0]);
  } else {
    box(s, x, 2, w, 11, fill);
    if (S.name === "rust") for (const px of [x + 1, x + w - 2]) for (const py of [3, 11]) s.px(px, py, S.metal[2]);
    else box(s, x + 1, 3, w - 2, 9, null, "#2f5fb3");
  }
  text(s, id, 16 - Math.ceil(textWidth(id, "3x5") / 2), S.name === "snow" || S.name === "neon" ? 6 : 5, S.name === "neon" ? "#ffffff" : pen, { font: "3x5" });
}

// ---------------------------------------------------------------- the way out: the signpost, the bus stop, a free plot

// Where the arms point: the other places, each in its own colour. (The seven names fit an arm; what's painted here is
// always four of the other six.)
const PLACE_ARMS = { meadow: ["MEADOW", "#4f8a3c"], snow: ["SNOW", "#5f93c8"], sand: ["DESERT", "#c98a2e"], neon: ["CITY", "#c23f86"], rust: ["WORKS", "#a04e22"], harbor: ["PORT", "#2f5fb3"], orbit: ["MOON", "#6a7192"] };

// One arm. dir: 1 points right, -1 left; it hangs from the post at x.
function arm(s, S, x, y, dir, [label, color]) {
  const w = textWidth(label, "3x5") + 9;
  const [a, b] = dir > 0 ? [x, x + w] : [x - w, x];
  const h = 9;
  const tip = dir > 0 ? b + 1 : a - 1;
  const ink = "#ffffff";
  const at = dir > 0 ? a + 3 : a + 5;
  if (S.name === "neon") {
    const light = shade(color, 0.35);
    for (let i = 2; i > 0; i -= 1) s.rect(a - i, y - i, w + i * 2, h + i * 2, withAlpha(light, 0.13));
    box(s, a, y, w, h, "#17132b", light);
    for (let i = 0; i < 3; i += 1) vline(s, dir > 0 ? b - 2 - i : a + 1 + i, y + 2 + i, h - 4 - i * 2, light);
    text(s, label, dir > 0 ? a + 2 : a + 6, y + 2, light, { font: "3x5" });
    return;
  }
  if (S.name === "rust") {
    box(s, a, y, w, h, color);
    hline(s, a + 1, y + 1, w - 2, shade(color, 0.3));
    for (const px of [a + 1, b - 2]) for (const py of [y + 1, y + h - 2]) s.px(px, py, S.metal[2]);
    part(s, (g) => poly(g, dir > 0 ? [[b - 1, y + 1], [b + 4, y + 4.5], [b - 1, y + 8]] : [[a + 1, y + 1], [a - 4, y + 4.5], [a + 1, y + 8]], color));
  } else if (S.name === "orbit") {
    part(s, (g) => {
      g.rect(a + 1, y, w - 2, h, S.b.wall[0]);
      g.rect(a, y + 1, w, h - 2, S.b.wall[0]);
      g.rect(a + 2, y + 2, w - 4, h - 4, color);
    });
    s.rect(dir > 0 ? b - 2 : a + 1, y + 3, 1, 3, S.b.roof2[0]);
  } else {
    part(s, (g) => poly(g, dir > 0 ? [[a, y], [b - 2, y], [tip + 1, y + h / 2], [b - 2, y + h], [a, y + h]] : [[b, y], [a + 2, y], [tip, y + h / 2], [a + 2, y + h], [b, y + h]], (px, py) => (py < y + 1 ? shade(color, 0.35) : py >= y + h - 1 ? shade(color, -0.25) : color)));
    if (S.name === "snow") {
      hline(s, dir > 0 ? a : a + 3, y - 1, w - 3, "#ffffff");
      hline(s, dir > 0 ? a + 2 : a + 5, y - 2, w - 9, "#ffffff");
    }
    if (S.name === "sand") for (let px = a + 3; px < b - 4; px += 3) s.px(px, y + h - 1, S.gold[2]);
  }
  text(s, label, at, y + 2, ink, { font: "3x5" });
}

// What grows, lies or shines on the island round its foot.
function islandOf(s, S, f) {
  if (S.name === "sand") {
    for (const [x, y] of [[8, 58], [47, 60], [15, 65], [40, 54]]) part(s, (g) => oval(g, x + 3, y, 4, 2.6, S.stone));
    for (const x of [22, 44]) for (const [dx, h] of [[-2, 5], [0, 7], [2, 4]]) vline(s, x + dx, 64 - h, h, "#5f8f3a");
  } else if (S.name === "snow") {
    for (const [x, y, r] of [[14, 62, 7], [47, 62, 8], [32, 66, 9]]) part(s, (g) => oval(g, x, y, r, 3.4, ["#e7edf5", "#c4d4e4", "#ffffff"], { top: true }), "#8fa6bd");
  } else if (S.name === "neon") {
    for (const x of [10, 50]) {
      box(s, x, 56, 6, 8, S.metal[0]);
      s.rect(x + 1, 57, 4, 2, (x + f) % 4 < 2 ? S.b.accent : S.b.sign);
    }
    hline(s, 18, 67, 28, S.b.accent);
    hline(s, 18, 68, 28, withAlpha(S.b.accent, 0.4));
  } else if (S.name === "rust") {
    part(s, (g) => gear(g, 14, 61, 6, S.metal, 0.2));
    part(s, (g) => gear(g, 49, 62, 5, ["#a8501e", "#6b3412", "#d97a3a"], 0.5));
    hline(s, 20, 67, 24, "#6b3412");
  } else if (S.name === "harbor") {
    // an anchor on one side, a coil of rope on the other
    part(s, (g) => {
      g.rect(13, 52, 2, 12, "#4a5560");
      g.rect(10, 54, 8, 2, "#4a5560");
      for (const [x, y] of [[8, 60], [9, 62], [11, 64], [16, 64], [18, 62], [19, 60]]) g.rect(x, y, 2, 2, "#4a5560");
    });
    for (const [r, c] of [[6, "#c9a86a"], [4, "#e9dcb4"], [2, "#a8925c"]]) part(s, (g) => oval(g, 48, 62, r, r * 0.6, c), r === 6 ? K : null);
  } else if (S.name === "orbit") {
    for (const [x, y, r] of [[12, 62, 4], [50, 63, 5], [42, 58, 3]]) part(s, (g) => oval(g, x, y, r, r * 0.7, ["#8d92a2", "#666b7c", "#b4b9c8"], { top: true }));
  } else {
    const petals = ["#ff7fb0", "#ffd84a", "#ffffff", "#e2443f", "#b58cff"];
    for (let i = 0; i < 13; i += 1) {
      const x = 7 + ((i * 17) % 50);
      const y = 55 + ((i * 7) % 12);
      if (x > 26 && x < 38 && y < 64) continue;
      vline(s, x, y + 1, 3, "#3a7a34");
      s.rect(x - 1, y - 1, 3, 2, petals[i % 5]);
      s.px(x, y - 1, "#fff6c8");
    }
  }
}

function signpost(s, S, f) {
  shadow(s, 20, 66, 24, 4);
  islandOf(s, S, f);
  const all = Object.keys(PLACE_ARMS);
  const others = all.map((_, i) => all[(all.indexOf(S.name) + 1 + i) % all.length]).filter((name) => name !== S.name).slice(0, 4).map((name) => PLACE_ARMS[name]);
  if (S.name === "neon") {
    // a gantry over the roundabout: two legs, four lit boards
    for (const x of [29, 34]) {
      pillar(s, x, 6, 2, 60, S.metal);
      vline(s, x, 8, 56, f % 2 ? S.b.accent : S.b.sign);
    }
    box(s, 26, 62, 13, 5, S.metal[1]);
  } else if (S.name === "rust") {
    pillar(s, 30, 8, 4, 58, S.metal);
    for (let y = 12; y < 64; y += 6) s.px(31, y, S.metal[2]);
    part(s, (g) => { g.rect(25, 61, 14, 6, S.metal[1]); g.rect(27, 58, 10, 3, S.metal[0]); });
    for (const x of [27, 32, 36]) s.px(x, 64, S.metal[2]);
  } else if (S.name === "harbor") {
    pillar(s, 30, 4, 4, 62, ["#f2f7f8", "#b4c0c5", "#ffffff"]);
    for (let y = 8; y < 64; y += 10) s.rect(30, y, 4, 5, "#2f5fb3");
    part(s, (g) => g.rect(26, 63, 12, 4, S.stone[0]));
  } else if (S.name === "orbit") {
    part(s, (g) => poly(g, [[28, 66], [30, 8], [34, 8], [36, 66]], (x) => (x < 31 ? "#ffffff" : x > 33 ? S.stone[1] : S.stone[0])));
    part(s, (g) => g.rect(24, 63, 16, 4, S.metal[0]));
  } else {
    pillar(s, 30, 8, 4, 58, S.wood);
    for (let y = 14; y < 62; y += 9) s.px(31 + (y % 2), y, S.wood[1]);
    if (S.name === "sand") part(s, (g) => oval(g, 32, 65, 8, 2.8, S.stone));
    if (S.name === "snow") s.rect(27, 64, 10, 3, "#ffffff");
  }
  // four arms, two each way; the bright side of the post stays free
  others.forEach((place, i) => arm(s, S, i % 2 ? 28 : 36, 13 + i * 10, i % 2 ? -1 : 1, place));
  // its top
  if (S.name === "meadow") {
    part(s, (g) => poly(g, [[23, 8], [32, 1], [41, 8]], S.b.roof[0]));
    s.px(32, 1, S.gold[2]);
  } else if (S.name === "sand") {
    part(s, (g) => { g.rect(29, 6, 6, 2, S.gold[0]); oval(g, 32, 4, 2.6, 2.6, S.gold); });
    sag(33, 8, 52, 10, 3, (x, y, k) => { s.px(x, y, S.wood[1]); if (k % 5 === 2) s.rect(x, y + 1, 2, 3, S.cloth[(k / 5) & 1]); });
    lamp(s, S, 14, 14);
    line(s, 14, 10, 30, 8, S.wood[1]);
  } else if (S.name === "snow") {
    part(s, (g) => { g.rect(26, 5, 12, 3, "#ffffff"); g.rect(28, 3, 8, 2, "#ffffff"); });
    line(s, 34, 10, 44, 7, S.wood[1]);
    lamp(s, S, 45, 11);
  } else if (S.name === "neon") {
    box(s, 25, 2, 15, 6, "#17132b", S.b.sign);
    text(s, "OUT", 27, 3, f % 4 ? "#ffffff" : S.b.sign, { font: "3x5" });
  } else if (S.name === "rust") {
    part(s, (g) => gear(g, 32, 6, 5.4, S.gold, (f % 4) * 0.2));
  } else if (S.name === "harbor") flag(s, S, 32, 0, 6, f);
  else {
    pillar(s, 32, 3, 1, 6, S.metal);
    if (f % 2) glow(s, 32, 2, 5, S.b.accent, 0.5);
    part(s, (g) => g.rect(31, 1, 3, 3, f % 2 ? "#ff5a4a" : "#7a2a26"));
  }
}

// A little roof, a bench under it and a sign with a bus on it.
function busStop(s, S, f) {
  shadow(s, 4, 36, 32, 3);
  for (const x of [5, 33]) post(s, S, x, 13, 24);
  // the bench
  const seat = S.name === "neon" || S.name === "orbit" ? S.metal : S.wood;
  part(s, (g) => { g.rect(9, 27, 22, 3, seat[0]); g.rect(9, 32, 22, 2, seat[1]); g.rect(11, 30, 2, 7, seat[1]); g.rect(27, 30, 2, 7, seat[1]); });
  hline(s, 9, 27, 22, seat[2]);
  roof(s, S, 1, 5, 38, 9);
  // the sign: a bus, in the colours everybody knows
  const [x, y] = [13, 14];
  box(s, x, y, 14, 11, S.name === "neon" ? "#17132b" : "#2f5fb3", S.name === "neon" ? S.b.accent : K);
  const ink = S.name === "neon" ? S.b.accent : "#ffffff";
  s.rect(x + 3, y + 2, 8, 6, ink);
  s.rect(x + 4, y + 3, 6, 2, S.name === "neon" ? "#17132b" : "#2f5fb3");
  for (const dx of [4, 8]) s.rect(x + dx, y + 8, 2, 1, ink);
  if (S.b.night && f % 2) glow(s, x + 7, y + 5, 7, S.b.glow, 0.25);
}

function plotSign(s, S) {
  shadow(s, 7, 37, 36, 2);
  for (const x of [9, 36]) post(s, S, x, 24, 14);
  board(s, S, 1, 3, 46, 25, "#d6bf98");
  signText(s, "FREE", 24, 7, "#ffffff");
  text(s, "PLOT", 24 - Math.ceil(textWidth("PLOT", "3x5") / 2), 18, S.name === "neon" ? "#ffffff" : K, { font: "3x5" });
}

// ---------------------------------------------------------------- a hall that isn't written yet

const HALLS = { charter: CHARTER, works: WORKS, vault: VAULT, cornerstone: CORNERSTONE };
const HALL_NAMES = { charter: "CHARTER", works: "WORKS", vault: "VAULT", cornerstone: "CORNERSTONE" };

// A roped-off plot: its stakes and rope in the place's own way, and the hall that will stand there as thin lines.
function staked(s, S, kind) {
  const { w, h, solids } = THING_SIZES[kind];
  const solid = solids[0];
  const bottom = solid.y + solid.h;
  const top = solid.y;
  const [x0, x1] = [solid.x + 2, solid.x + solid.w - 2];
  // the ground, dug over
  const [dirt, dirt2] = S.b.dirt;
  s.rect(x0, top + 2, x1 - x0, bottom - top - 3, withAlpha(dirt2, 0.85));
  for (let y = top + 2; y < bottom - 1; y += 1) for (let x = x0; x < x1; x += 1) {
    const n = noise(x, y, 31);
    if (n < 0.12) s.px(x, y, dirt);
    else if (n > 0.95) s.px(x, y, shade(dirt, 0.25));
  }
  // the footings
  for (const [x, y, fw, fh] of [[x0 + 6, top + 6, x1 - x0 - 12, 2], [x0 + 6, bottom - 9, x1 - x0 - 12, 2], [x0 + 6, top + 6, 2, bottom - top - 13], [x1 - 8, top + 6, 2, bottom - top - 13]]) {
    s.rect(x, y, fw, fh, shade(dirt2, -0.4));
    s.rect(x, y + fh, fw, 1, shade(dirt, 0.22));
  }
  // what will stand here, in dashed light
  const g = gridSurface(w, h);
  HALLS[kind][S.name](g, S, 0);
  const lineColor = { meadow: "#ffffff", sand: "#7a4a26", snow: "#3d6aa8", neon: "#6ff0dc", rust: "#ffcf4d", harbor: "#ffffff", orbit: "#c8f4ff" }[S.name];
  const there = (x, y) => x >= 0 && y >= 0 && x < w && y < h && g.bytes[(y * w + x) * 4 + 3] > 200;
  for (let y = 0; y < bottom - 6; y += 1) for (let x = 0; x < w; x += 1) {
    if (!there(x, y)) continue;
    const rim = !there(x - 1, y) || !there(x + 1, y) || !there(x, y - 1);
    if (rim && (x + y) % 4 < 2) s.px(x, y, withAlpha(lineColor, 0.85));
  }
  stakes(s, S, x0, top, x1, bottom);
  // raw material, waiting
  GOODS[S.name](s, S, x0 + 5, bottom - 20, 0);
  if (w > 70) GOODS[S.name](s, S, x0 + 19, bottom - 20, 1);
  const mid = Math.floor((x0 + x1) / 2);
  for (const x of [mid - 13, mid + 11]) post(s, S, x, bottom - 14, 14);
  plate(s, S, HALL_NAMES[kind], mid + 1, bottom - 21);
  plate(s, S, "NOT WRITTEN", mid + 1, bottom - 12, { ink: S.name === "harbor" ? "#c8402e" : "#ffb0a0" });
}
function stakes(s, S, x0, y0, x1, y1) {
  const rope = { meadow: ["#e9d3a0", "#a8875a"], sand: ["#f8e6c2", "#c8663a"], snow: ["#b5402f", "#ffffff"], neon: ["#ff5fa2", "#ff5fa2"], rust: ["#ffcf4d", "#2b2b30"], harbor: ["#e9dcb4", "#ff9a1a"], orbit: ["#7dd3fc", "#f08a3c"] }[S.name];
  const run = (ax, ay, bx, by) => {
    const long = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 0; i <= long; i += 1) {
      const x = Math.round(ax + ((bx - ax) * i) / long);
      const y = Math.round(ay + ((by - ay) * i) / long + (S.name === "neon" || S.name === "orbit" || ax === bx ? 0 : Math.sin((i / long) * Math.PI * Math.max(1, Math.round(long / 30))) ** 2 * 2));
      const c = rope[Math.floor(i / (S.name === "rust" ? 4 : S.name === "meadow" ? 2 : 7)) % 2];
      s.px(x, y, c);
      if (S.name === "rust") s.px(x, y + 1, c);
      if (S.name === "neon" || S.name === "orbit") s.px(x, y + 1, withAlpha(c, 0.35));
      if ((S.name === "sand" || S.name === "snow") && ax !== bx && i % 9 === 4) s.rect(x, y + 1, 3, 3, rope[(i / 9) % 2 < 1 ? 1 : 0]);
      if (S.name === "harbor" && ax !== bx && i % 14 === 7) part(s, (g) => oval(g, x, y + 1, 2.2, 2.2, ["#ff9a1a", "#c46a10", "#ffc46a"]));
    }
  };
  run(x0 + 1, y0 + 2, x1 - 2, y0 + 2);
  for (const x of [x0 + 1, x1 - 2]) run(x, y0 + 2, x, y1 - 6);
  run(x0 + 1, y1 - 6, x1 - 2, y1 - 6);
  const mid = Math.floor((x0 + x1) / 2);
  for (const [x, y] of [[x0, y0 - 2], [x1 - 3, y0 - 2], [x0, y1 - 11], [x1 - 3, y1 - 11], ...(x1 - x0 > 70 ? [[mid - 1, y0 - 2]] : [])]) {
    if (S.name === "neon" || S.name === "orbit") {
      box(s, x, y + 2, 4, 9, S.metal[0]);
      s.rect(x + 1, y + 3, 2, 2, rope[0]);
    } else post(s, S, x, y, 11);
  }
}

// ---------------------------------------------------------------- the things, put together

const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const HALL_FRAMES = { charter: { meadow: 4, snow: 4, neon: 2, rust: 4, harbor: 2, orbit: 2 }, works: 4, vault: 4, cornerstone: { neon: 4, orbit: 2 } };
// How a thing is painted: what its picture depends on (its key) and how many pictures a movement has.
const THINGS = {
  gate: () => ({ look: "", frames: 4, paint: (s, S, f) => { GATE[S.name](s, S, f); arrival(s, S, f); } }),
  stand: (state) => {
    const live = state === "conducting";
    return { look: live ? "live" : "", frames: live ? 4 : 1, paint: (s, S, f) => { STAND[S.name](s, S, f, live); if (live) motes(s, f); } };
  },
  plantable: (state) => {
    const look = state === "draft" || state === "approved" ? state : "none";
    return { look, paint: (s, S) => { shadow(s, 3, 29, 42, 3); TABLE[S.name](s, S); planSheet(s, S, look); } };
  },
  board: (state) => {
    const n = Math.max(0, Math.min(99, Math.floor(num(state))));
    return { look: `${n}`, paint: (s, S) => { shadow(s, 6, 38, 38, 2); noticeBoard(s, S, n); } };
  },
  checkpoint: (state, extra) => {
    const look = state === "waiting" || state === "ticked" ? state : "none";
    return { look: `${look}:${countLabel(extra?.count) ?? ""}`, frames: look === "waiting" ? 2 : 1, rate: 2, paint: (s, S, f) => checkpoint(s, S, look, extra?.count, f) };
  },
  depot: (state) => {
    const n = Math.max(0, Math.min(12, Math.floor(num(state))));
    return { look: `${n}`, paint: (s, S) => depot(s, S, n) };
  },
  dock: () => ({ look: "", frames: 2, rate: 1, paint: (s, S, f) => dock(s, S, f) }),
  yardsign: (state, extra) => {
    const look = STAGE[state] ? state : "draft";
    return { look: `${look}:${String(extra?.id ?? "").slice(0, 6)}:${String(extra?.label ?? "").slice(0, 10)}`, paint: (s, S) => { shadow(s, 7, 37, 36, 2); yardSign(s, S, look, extra); } };
  },
  lanesign: (state, extra) => ({ look: String(extra?.id ?? "").slice(0, 6), paint: (s, S) => laneSign(s, S, extra) }),
  wayout: (state, extra, S) => ({ look: "", frames: { neon: 4, rust: 4, harbor: 4, orbit: 2 }[S.name] ?? 1, rate: { orbit: 1, neon: 2 }[S.name], paint: signpost }),
  busstop: (state, extra, S) => ({ look: "", frames: S.b.night ? 2 : 1, rate: 1, paint: busStop }),
  plotsign: () => ({ look: "", paint: plotSign }),
};
for (const kind of Object.keys(HALLS)) THINGS[kind] = (state, extra, S) => {
  if (state !== "built") return { look: "staked", paint: (s) => staked(s, S, kind) };
  const frames = typeof HALL_FRAMES[kind] === "number" ? HALL_FRAMES[kind] : (HALL_FRAMES[kind][S.name] ?? 1);
  return { look: "built", frames, rate: frames === 2 ? 1 : kind === "vault" ? 2 : 4, paint: (s, _, f) => HALLS[kind][S.name](s, S, f) };
};
// Gold motes over the stand while Sveta conducts.
function motes(s, f) {
  for (let i = 0; i < 6; i += 1) {
    const a = ((i + f / 4) / 6) * Math.PI * 2;
    s.rect(Math.round(31 + Math.cos(a) * 14), Math.round(12 + Math.sin(a) * 6), i % 2 ? 1 : 2, i % 2 ? 1 : 2, i % 2 ? "#ffffff" : "#ffd76a");
  }
}
const frameAt = (t, frames = 1, rate = FRAME_RATE) => (frames > 1 ? Math.floor(Math.max(0, num(t)) * rate) % frames : 0);
const isObject = (value) => value !== null && typeof value === "object";

// One thing of the city. state and extra come from the world unless the page says otherwise.
export function thingDrawable(thing, world, { state = thing?.state, t = 0, extra = thing?.extra } = {}) {
  const kind = THINGS[thing?.kind] ? thing.kind : "lanesign";
  const S = skinOf(world?.biome);
  const { w, h, solids } = THING_SIZES[kind];
  const more = isObject(extra) ? extra : {};
  const { look, frames = 1, rate, paint } = THINGS[kind](state, more, S);
  const f = frameAt(t, frames, rate);
  const y = num(thing?.y);
  const feet = solids[solids.length - 1];
  return {
    key: `thing:${kind}:${S.name}:${look}:${f}`,
    x: num(thing?.x),
    y,
    w,
    h,
    sortY: y + feet.y + feet.h,
    layer: 1,
    paint: (s) => framed(s, w, h, (g) => paint(g, S, f)),
  };
}
// Every picture is made on a grid of its own size first: nothing can leave its box.
function framed(s, w, h, draw) {
  const g = gridSurface(w, h);
  draw(g);
  blit(s, g);
}

// ---------------------------------------------------------------- a task's workshop: the shed

// The shed's picture is 64×50 and starts 18 px above its plot; its feet are at y 46. A street of them never looks
// stamped: the seed picks one of the place's four roofs, one of six trades, the colours and the side the sign hangs on.
const SHED = { w: 64, h: 50, up: 18 };
const TRADES = ["carpenter", "smith", "glass", "electronics", "painter", "clocks"];
// Four tasks in a row get the four roofs, in an order of their own, so neighbours never look alike.
const shedLook = (seed, taskId, city) => {
  const n = Math.abs(Math.floor(num(seed))) % 1000003;
  const dice = (k) => noise(n % 1009, k + Math.floor(n / 1009), 17);
  const digits = /(\d+)$/.exec(String(taskId ?? ""));
  const turn = digits ? Number(digits[1]) % 100000 : n;
  const order = [0, 1, 2, 3].map((roof) => [noise(Math.floor(turn / 4), roof, Math.abs(Math.floor(num(city))) % 997), roof]).sort((a, b) => a[0] - b[0]);
  return { roof: order[turn % 4][1], trade: TRADES[Math.floor(dice(1) * TRADES.length)], alt: dice(2) < 0.5, flip: dice(3) < 0.5 };
};

// Roofs, four per place, over x 3-61 with their eaves at y 21.
const SHED_ROOFS = {
  meadow: [
    (s, S, alt) => roof(s, S, 2, 4, 60, 18, { alt }),
    (s, S, alt) => gable(s, S, 6, 6, 52, 16, { alt, thick: 5 }),
    // thatch
    (s, S, alt) => {
      const straw = alt ? ["#b99a58", "#8f7238", "#d8bd7c"] : ["#d8b24e", "#a8842e", "#f0d27c"];
      part(s, (g) => {
        for (let y = 0; y < 18; y += 1) {
          const cut = y < 7 ? Math.round(7 - Math.sqrt(49 - (7 - y) ** 2)) : 0;
          for (let x = 2 + cut; x < 62 - cut; x += 1) g.px(x, 4 + y + (y > 15 && x % 3 === 0 ? 1 : 0), noise(x, y >> 2, 4) < 0.24 ? straw[1] : y < 4 || noise(x, y >> 1, 8) < 0.2 ? straw[2] : straw[0]);
        }
        g.rect(8, 3, 48, 3, straw[1]);
        for (let x = 9; x < 56; x += 4) g.rect(x, 3, 2, 3, straw[2]);
      });
    },
    // a low roof with a little bell tower
    (s, S, alt) => {
      roof(s, S, 2, 10, 60, 12, { alt });
      wall(s, S, 42, 7, 10, 7);
      s.rect(45, 8, 4, 5, S.gold[0]);
      spire(s, 47, 0, 16, 7, alt ? S.b.roof2 : S.b.roof, { rows: 3 });
    },
  ],
  sand: [
    (s, S, alt) => roof(s, S, 2, 7, 60, 15, { alt }),
    (s, S, alt) => {
      dome(s, alt ? 42 : 22, 15, 13, 13, alt ? S.b.roof2 : S.b.roof, { tip: null });
      roof(s, S, 2, 10, 60, 12, { alt: true });
    },
    // a striped cloth on two poles
    (s, S, alt) => {
      const [a, b] = alt ? [S.b.roof[0], S.cloth[1]] : S.cloth;
      for (const x of [4, 58]) pillar(s, x, 2, 2, 20, S.wood);
      part(s, (g) => {
        for (let x = 2; x < 62; x += 1) {
          const dip = Math.round(Math.sin(((x - 2) / 60) * Math.PI) * 5);
          const c = Math.floor((x - 2) / 6) % 2 ? b : a;
          for (let y = 3 + dip; y < 20 + ((x - 2) % 12 < 6 ? 2 : 1); y += 1) g.px(x, y, y < 6 + dip ? shade(c, 0.2) : y > 17 ? shade(c, -0.22) : c);
        }
      });
    },
    // palm leaves
    (s, S, alt) => {
      const leaf = alt ? ["#a89a4a", "#7a6e2e", "#ccbd6c"] : ["#7f9a4a", "#58702e", "#a8c06a"];
      part(s, (g) => {
        for (let row = 0; row < 3; row += 1) for (let x = 0; x < 60; x += 1) {
          const tip = [0, 1, 3, 4, 3, 1][x % 6];
          g.rect(2 + x, 5 + row * 5, 1, 7 + tip, x % 6 === 3 ? leaf[1] : x % 6 < 3 ? leaf[2] : leaf[0]);
        }
        g.rect(4, 4, 56, 2, S.wood[0]);
      });
      for (const x of [14, 32, 50]) line(s, x, 2, x + 2, 6, S.wood[1], 2);
    },
  ],
  snow: [
    (s, S) => roof(s, S, 2, 3, 60, 19),
    (s, S) => gable(s, S, 6, 6, 52, 16, { thick: 7 }),
    // a round turf roof under snow, a stove pipe
    (s, S, alt) => {
      chimney(s, alt ? 14 : 46, 0, 5, 10, S.metal);
      part(s, (g) => {
        oval(g, 32, 22, 30, 17, S.wood, { top: true });
        for (let x = 3; x < 61; x += 1) {
          const y = 22 - Math.sqrt(Math.max(0, 1 - ((x - 31.5) / 30) ** 2)) * 17;
          g.rect(x, Math.round(y), 1, 8 + Math.round(Math.sin(x * 0.7)), x > 48 ? "#dce8f4" : "#ffffff");
        }
      });
      for (const x of [16, 25, 38, 47]) vline(s, x, 21, 2 + (x % 2), "#d3ecf8");
    },
    // a tarpaulin, snow in its folds
    (s, S, alt) => {
      const c = tone(alt ? "#b5402f" : "#3d6aa8", 0.25);
      part(s, (g) => {
        poly(g, [[4, 4], [60, 11], [62, 22], [2, 22]], (x, y) => ((x + Math.round(y * 0.4)) % 12 < 2 ? c[1] : (x + Math.round(y * 0.4)) % 12 < 4 ? c[2] : c[0]));
      });
      part(s, (g) => poly(g, [[4, 2], [40, 6], [60, 9], [60, 12], [38, 11], [22, 12], [4, 7]], "#ffffff"));
      for (let x = 6; x < 60; x += 9) s.rect(x, 20, 2, 2, "#ffe9a8");
    },
  ],
  neon: [
    (s, S, alt) => {
      vline(s, 50, 1, 10, S.metal[2]);
      s.rect(49, 0, 3, 2, S.b.sign);
      roof(s, S, 2, 9, 60, 13, { alt });
    },
    // a screen on the roof
    (s, S, alt) => {
      const c = alt ? S.b.accent : S.b.sign;
      for (const x of [20, 42]) s.rect(x, 11, 2, 5, S.metal[1]);
      box(s, 14, 0, 36, 12, "#17132b", c);
      for (let i = 0; i < 7; i += 1) s.rect(17 + i * 4 + (i % 2), 9 - Math.floor(noise(i, 2, alt ? 9 : 5) * 6), 3, 1 + Math.floor(noise(i, 2, alt ? 9 : 5) * 6), i % 3 ? c : "#ffe07a");
      roof(s, S, 2, 14, 60, 8, { alt: !alt });
    },
    // tilted cells
    (s, S, alt) => {
      const c = alt ? "#8b6fe0" : "#3d6ad9";
      part(s, (g) => poly(g, [[10, 4], [62, 4], [54, 21], [2, 21]], (x, y) => ((x + Math.round(y * 0.47)) % 10 === 0 || y % 6 === 3 ? shade(c, 0.45) : (x + y) % 17 < 3 ? shade(c, 0.2) : shade(c, -0.45))));
      hline(s, 2, 21, 53, S.b.accent);
      line(s, 10, 3, 61, 3, S.b.accent);
    },
    // ribs of light over a tunnel roof
    (s, S, alt) => {
      const c = alt ? S.b.sign : S.b.accent;
      part(s, (g) => oval(g, 32, 22, 30, 18, S.b.wall, { top: true }));
      for (const r of [29, 21, 13]) for (let a = 0; a <= 60; a += 1) {
        const u = (a / 60) * Math.PI;
        s.px(Math.round(31.5 - Math.cos(u) * r), Math.round(21 - Math.sin(u) * (17 * (r / 29) ** 0.4)), a % 6 < 5 ? c : "#ffffff");
      }
    },
  ],
  rust: [
    (s, S, alt) => roof(s, S, 2, 4, 60, 18, { alt }),
    // one long slope and a chimney
    (s, S, alt) => {
      const c = alt ? S.b.roof : S.b.roof2;
      chimney(s, 48, 0, 6, 14, S.b.wall, 5);
      part(s, (g) => poly(g, [[2, 21], [2, 16], [62, 5], [62, 21]], (x, y) => (x % 5 === 4 ? c[1] : y < 19 - x * 0.18 ? c[2] : c[0])));
      hline(s, 2, 20, 60, S.metal[1]);
    },
    // a bent iron sheet with patches
    (s, S, alt) => {
      const c = alt ? S.b.roof2 : S.metal;
      part(s, (g) => oval(g, 32, 22, 30, 17, c, { top: true }));
      for (let x = 6; x < 60; x += 5) {
        const y = Math.round(22 - Math.sqrt(Math.max(0, 1 - ((x - 31.5) / 30) ** 2)) * 17);
        vline(s, x, y + 1, 20 - y, c[1]);
      }
      box(s, 14, 10, 11, 8, alt ? S.metal[0] : S.b.roof2[0]);
      for (const [x, y] of [[15, 11], [23, 11], [15, 16], [23, 16]]) s.px(x, y, "#ffe9a8");
    },
    // a gable with a fan in it
    (s, S, alt) => {
      gable(s, S, 6, 5, 52, 17, { alt, thick: 4 });
      part(s, (g) => oval(g, 32, 16, 5, 5, S.metal));
      oval(s, 32, 16, 3.6, 3.6, "#2b2b30");
      line(s, 29, 16, 34, 16, S.metal[2]);
      line(s, 32, 13, 32, 18, S.metal[2]);
    },
  ],
  harbor: [
    (s, S, alt) => roof(s, S, 2, 6, 60, 16, { alt }),
    (s, S, alt) => gable(s, S, 6, 6, 52, 16, { alt, thick: 5 }),
    // a shipping container for a roof
    (s, S, alt) => {
      const c = alt ? tone("#e0a020") : tone("#3f8f6a");
      box(s, 1, 3, 62, 19, c[0]);
      hline(s, 2, 4, 60, c[2]);
      for (let x = 5; x < 61; x += 3) vline(s, x, 6, 13, x % 2 ? c[1] : c[2]);
      hline(s, 2, 20, 60, c[1]);
      for (const x of [2, 60]) for (const y of [4, 19]) s.rect(x, y, 2, 2, "#d5dde0");
    },
    // a sail stretched between two masts
    (s, S, alt) => {
      const c = alt ? S.b.roof2[0] : S.b.roof[0];
      for (const x of [3, 59]) pillar(s, x, 1, 2, 22, S.wood);
      part(s, (g) => {
        for (let x = 3; x < 61; x += 1) {
          const u = (x - 3) / 58;
          const y0 = 4 + Math.round(Math.sin(u * Math.PI) * 4);
          const y1 = 21 - Math.round(Math.sin(u * Math.PI) * 1);
          for (let y = y0; y <= y1; y += 1) g.px(x, y, Math.floor((y - y0) / 4) % 2 ? c : y > 17 ? "#d5dde0" : "#ffffff");
        }
      });
    },
  ],
  orbit: [
    (s, S, alt) => roof(s, S, 2, 6, 60, 16, { alt }),
    (s, S, alt) => {
      dome(s, 32, 22, 29, 18, S.b.wall);
      part(s, (g) => oval(g, 32, 6, 5, 3, alt ? S.b.roof2 : [S.b.sign, "#24427a", "#7da8ee"]));
      for (const x of [17, 46]) vline(s, x, 12, 8, S.b.wall[1]);
    },
    // solar cells on the hull
    (s, S, alt) => {
      roof(s, S, 2, 11, 60, 11, { alt });
      for (const x of [12, 40]) {
        s.rect(x + 5, 8, 2, 5, S.metal[0]);
        part(s, (g) => poly(g, [[x, 1], [x + 14, 1], [x + 12, 9], [x - 2, 9]], (px, py) => ((px - x) % 4 === 3 || py === 5 ? "#8fb4e8" : "#24427a")));
      }
    },
    // a greenhouse
    (s, S, alt) => {
      part(s, (g) => oval(g, 32, 22, 29, 18, alt ? "#9fe8d0" : "#a8e0f4", { top: true }));
      for (const [x, y, r] of [[14, 20, 6], [24, 17, 8], [36, 18, 7], [47, 20, 7]]) oval(s, x, y, r, r, ["#489a77", "#2f6d53", "#6cc49c"], { top: true });
      for (const x of [11, 22, 32, 42, 53]) vline(s, x, Math.round(22 - Math.sqrt(1 - ((x - 31.5) / 29) ** 2) * 18), 18, withAlpha("#ffffff", 0.75));
      s.rect(3, 19, 58, 3, S.metal[0]);
      hline(s, 3, 19, 58, S.metal[2]);
    },
  ],
};

// What the trade has on its back wall, in the open front (x 13-51, y 26-45).
const TRADE = {
  carpenter(s, S) {
    s.rect(15, 28, 9, 4, "#c9ced6");
    for (let x = 15; x < 24; x += 2) s.px(x, 32, "#c9ced6");
    s.rect(24, 28, 3, 4, S.wood[2]);
    vline(s, 41, 27, 6, S.wood[2]);
    s.rect(39, 27, 5, 2, "#9aa1ac");
    for (const [i, x] of [46, 48, 50].entries()) s.rect(x, 29 + i * 2, 2, 16 - i * 2, [S.wood[2], S.wood[0], "#d9b078"][i]);
    s.rect(13, 41, 5, 3, "#d9b078");
  },
  smith(s, S) {
    part(s, (g) => archShape(g, 13, 31, 9, 14, S.stone[1]));
    archShape(s, 15, 35, 5, 10, "#4a1408");
    s.rect(15, 41, 5, 4, "#ff9a1a");
    s.rect(16, 39, 3, 3, "#ffe07a");
    glow(s, 17, 41, 10, "#ff9a1a", 0.3);
    vline(s, 42, 27, 7, S.wood[2]);
    s.rect(40, 27, 5, 3, "#9aa1ac");
    for (const [x, y] of [[47, 28], [50, 28], [47, 29], [50, 29], [47, 30], [50, 30], [48, 31], [49, 31]]) s.px(x, y, "#c9ced6");
    s.rect(46, 41, 5, 4, "#6b7079");
  },
  glass(s, S) {
    for (const y of [32, 39]) s.rect(13, y, 38, 1, S.wood[2]);
    for (const [i, x] of [14, 19, 24, 40, 45, 49].entries()) {
      const c = ["#5ab8e8", "#e2645a", "#7fd68a", "#ffcf4d", "#b78cf0", "#5ab8e8"][i];
      s.rect(x, 28, 3, 4, c);
      s.px(x + 1, 27, c);
      s.px(x, 28, "#ffffff");
      s.rect(x, 36, 2, 3, ["#ffcf4d", "#7fd68a", "#e2645a"][i % 3]);
    }
  },
  electronics(s) {
    for (const [x, w, c] of [[14, 10, "#6ff0dc"], [40, 10, "#ffcf4d"]]) {
      box(s, x, 27, w, 7, "#10202c");
      for (let k = 0; k < w - 2; k += 1) s.px(x + 1 + k, 30 + Math.round(Math.sin(k * 1.3) * 1.5), c);
    }
    line(s, 15, 35, 19, 44, "#e2443f");
    line(s, 18, 35, 16, 44, "#5ab8e8");
    for (let y = 37; y < 44; y += 2) s.rect(47, y, 3, 1, y % 4 === 1 ? "#4ADE80" : "#ff9a1a");
  },
  painter(s, S) {
    box(s, 38, 26, 12, 9, "#fff6dc", S.wood[2]);
    s.rect(40, 30, 8, 3, "#5ab8e8");
    s.rect(43, 28, 3, 3, "#e2443f");
    for (const [i, c] of ["#e2443f", "#ffcf4d", "#5ab8e8", "#7fd68a"].entries()) {
      s.rect(13 + (i % 2) * 5, 38 + Math.floor(i / 2) * 4 - 1, 4, 3, "#c9ced6");
      hline(s, 13 + (i % 2) * 5, 37 + Math.floor(i / 2) * 4, 4, c);
    }
    for (const [x, c] of [[15, "#e2443f"], [18, "#5ab8e8"], [21, "#ffcf4d"]]) {
      vline(s, x, 27, 5, S.wood[2]);
      s.rect(x, 32, 1, 2, c);
    }
  },
  clocks(s, S, f) {
    clock(s, 18, 32, 4.6, S.gold, f);
    gear(s, 46, 31, 3, S.metal, 0);
    s.rect(47, 37, 3, 8, S.wood[2]);
    s.px(48, 39, S.gold[2]);
    s.rect(14, 40, 4, 4, S.gold[0]);
    s.rect(15, 41, 2, 2, "#fff6dc");
  },
};
// The sign that hangs beside the door, 11×11.
function tradeSign(s, S, trade, x, y) {
  vline(s, x + 5, y - 2, 2, K);
  board(s, S, x, y, 11, 11, S.name === "neon" ? S.b.sign : S.name === "orbit" ? "#1c3464" : null);
  const ink = S.name === "orbit" || S.name === "neon" ? "#e9fbff" : S.name === "rust" || S.name === "snow" ? "#fff0a8" : "#3a2418";
  const rows = {
    carpenter: ["....#", "..###", ".##.#", "##...", "#...."],
    smith: ["#####", ".####", "..##.", ".####", "....."],
    glass: ["..#..", "..#..", ".###.", ".#.#.", ".###."],
    electronics: ["...#.", "..#..", ".###.", "..#..", ".#..."],
    painter: ["...##", "...##", "..#..", ".#...", "#...."],
    clocks: [".###.", "#.#.#", "#.###", "#...#", ".###."],
  }[trade];
  rows.forEach((row, ry) => [...row].forEach((ch, rx) => ch === "#" && s.px(x + 3 + rx, y + 3 + ry, ink)));
}

// mode: "open" (work goes on), "dark" (nobody started), "closed" (its piece is on the build).
function shed(s, S, { roof: kind, trade, alt, flip }, mode, statusColor) {
  shadow(s, 5, 46, 54, 3);
  wall(s, S, 6, 21, 52, 25);
  const back = S.name === "orbit" ? "#4d5468" : S.name === "neon" ? "#1c1733" : mix(S.wood[1], K, 0.35);
  const mouth = (g, inset, color) => {
    if (S.name === "sand") archShape(g, 12 + inset, 23 + inset, 40 - inset * 2, 24, color);
    else shape(g, 12 + inset, 24 + inset, 52 - inset, 46, (x, y) => S.name !== "orbit" || y > 26 + inset || (x > 14 + inset && x < 50 - inset), color);
  };
  mouth(s, -1, K);
  if (mode === "closed") {
    // the shutter is down: work is over here
    const c = tone(S.name === "neon" ? "#544b86" : S.name === "orbit" ? "#aab0be" : S.name === "rust" ? "#6b7079" : S.b.door, 0.25);
    mouth(s, 0, (x, y) => ((y + 1) % 4 === 0 ? c[1] : y % 4 === 0 ? c[2] : c[0]));
    s.rect(28, 43, 8, 2, c[1]);
    part(s, (g) => oval(g, 32, 34, 6, 6, ["#4ADE80", "#22a05a", "#b8f8cf"]));
    tick(s, 29, 31, K);
  } else {
    const inside = mode === "open" ? mix(back, S.b.glow, 0.2) : back;
    mouth(s, 0, (x, y) => (y > 42 ? shade(inside, 0.12) : x % 8 === 5 ? shade(inside, -0.18) : inside));
    const g = gridSurface(s.w, s.h);
    TRADE[trade](g, S, 0);
    blit(s, g);
    if (mode === "dark") mouth(s, 0, withAlpha(K, 0.42));
    else {
      // a lamp hangs in the light it makes
      glow(s, 32, 28, 15, S.b.glow, 0.25);
      vline(s, 32, 24, 2, K);
      s.rect(31, 26, 3, 2, S.b.glow);
    }
  }
  SHED_ROOFS[S.name][kind](s, S, alt);
  const at = flip ? 53 : 0;
  tradeSign(s, S, trade, at, 27);
  // the status lamp on the other side
  const lx = flip ? 5 : 57;
  box(s, lx - 1, 22, 5, 3, S.metal[1]);
  glow(s, lx + 1.5, 28, 7, statusColor, 0.45);
  part(s, (g) => oval(g, lx + 1.5, 27.5, 3, 3.5, [statusColor, shade(statusColor, -0.3), shade(statusColor, 0.55)]));
}

// ---------------------------------------------------------------- a task's workshop: the bench and what lies on it

// Bench pictures cover the plot itself (64×58, no offset): the table's top is at y 37-44, where a part stands.
const BENCH = { w: 64, h: 58 };
const BENCHES = {
  meadow(s, S) {
    for (const x of [19, 42]) pillar(s, x, 45, 3, 5, S.wood);
    box(s, 16, 36, 32, 11, S.wood[0]);
    s.rect(17, 37, 30, 6, S.wood[2]);
    hline(s, 17, 40, 30, S.wood[0]);
    box(s, 13, 39, 5, 6, S.metal[0]);
  },
  sand(s, S) {
    s.rect(12, 46, 40, 6, K);
    s.rect(13, 47, 38, 4, S.cloth[0]);
    for (let x = 14; x < 50; x += 4) s.rect(x, 48, 2, 2, S.gold[2]);
    box(s, 16, 37, 32, 10, S.stone[0]);
    s.rect(17, 38, 30, 5, S.stone[2]);
    for (let x = 18; x < 47; x += 4) s.rect(x, 44, 2, 2, S.b.roof[0]);
  },
  snow(s, S) {
    for (const x of [19, 40]) part(s, (g) => g.rect(x, 44, 6, 6, S.wood[1]));
    part(s, (g) => {
      g.rect(16, 37, 32, 6, S.b.wall[2]);
      g.rect(16, 42, 32, 4, S.b.wall[1]);
      oval(g, 16, 41.5, 3, 4.5, "#e0b87a");
    });
    hline(s, 20, 40, 26, S.b.wall[0]);
    s.rect(38, 36, 9, 2, "#ffffff");
  },
  neon(s, S) {
    glow(s, 32, 46, 22, S.b.accent, 0.16);
    box(s, 16, 37, 32, 11, S.b.wall[0], S.b.accent);
    s.rect(18, 39, 28, 4, "#17132b");
    for (let x = 20; x < 46; x += 4) vline(s, x, 39, 4, withAlpha(S.b.accent, 0.5));
    hline(s, 17, 45, 30, S.b.sign);
  },
  rust(s, S) {
    for (const x of [18, 43]) pillar(s, x, 45, 3, 5, S.metal);
    box(s, 16, 36, 32, 11, S.metal[0]);
    s.rect(17, 37, 30, 6, S.metal[2]);
    for (let x = 17; x < 47; x += 1) s.rect(x, 44, 1, 2, (x >> 2) % 2 ? K : S.gold[0]);
  },
  harbor(s, S) {
    for (const x of [20, 43]) part(s, (g) => {
      line(g, x - 1, 44, x - 4, 50, S.wood[2]);
      line(g, x + 1, 44, x + 4, 50, S.wood[0]);
    });
    box(s, 15, 37, 34, 9, S.b.roof[0]);
    s.rect(16, 38, 32, 5, S.wood[2]);
    hline(s, 16, 40, 32, S.wood[0]);
  },
  orbit(s, S) {
    part(s, (g) => poly(g, [[25, 44], [39, 44], [42, 50], [22, 50]], S.metal[0]));
    part(s, (g) => {
      g.rect(17, 37, 30, 9, S.b.wall[0]);
      g.rect(15, 39, 34, 5, S.b.wall[0]);
      hline(g, 17, 37, 30, "#ffffff");
      g.rect(16, 43, 32, 2, S.b.wall[1]);
    });
    s.rect(19, 39, 26, 3, "#1c3464");
    for (let x = 20; x < 45; x += 5) s.rect(x, 44, 2, 1, S.b.roof2[0]);
  },
};
// What a finished part waits on, ready to be lifted.
const PALLETS = {
  neon(s, S) {
    part(s, (g) => oval(g, 32, 45, 18, 5, S.metal[1]), S.b.accent);
    oval(s, 32, 44.5, 14, 3, S.b.accent);
  },
  orbit(s, S) {
    part(s, (g) => {
      oval(g, 32, 45, 18, 5, S.b.wall[1]);
      oval(g, 32, 44, 18, 4.4, S.b.wall[0]);
    });
    oval(s, 32, 44, 13, 2.6, "#7dd3fc");
  },
  sand(s, S) {
    part(s, (g) => {
      g.rect(14, 41, 36, 8, S.cloth[0]);
      g.rect(14, 41, 36, 1, "#e08455");
    });
    for (let x = 16; x < 49; x += 4) s.rect(x, 46, 2, 2, S.gold[2]);
    for (const x of [13, 50]) for (let y = 42; y < 49; y += 2) s.px(x, y, S.cloth[1]);
  },
};
function pallet(s, S) {
  if (PALLETS[S.name]) return PALLETS[S.name](s, S);
  const tones = S.name === "rust" ? S.metal : S.wood;
  for (const x of [16, 29, 42]) box(s, x, 45, 6, 5, tones[1]);
  box(s, 13, 40, 38, 7, tones[0]);
  for (const y of [41, 44]) hline(s, 14, y, 36, tones[2]);
  hline(s, 14, 43, 36, tones[1]);
  return null;
}

// What a task starts from: something to cut, melt, bend or carve.
const RAW = {
  meadow(s, S) {
    for (const [y, x] of [[40, 34], [37, 35], [34, 33]]) {
      box(s, x, y, 13, 4, "#d9b078");
      hline(s, x + 1, y + 1, 11, "#f0d29a");
    }
  },
  sand(s) {
    part(s, (g) => oval(g, 40, 43, 6, 7, ["#c8663a", "#a34f2a", "#e08455"], { top: true }));
    hline(s, 37, 39, 3, "#f0a07a");
  },
  snow(s) {
    part(s, (g) => {
      g.rect(35, 34, 11, 9, "#a9d4ec");
      poly(g, [[35, 34], [38, 32], [47, 32], [46, 34]], "#e9f7ff");
    });
    line(s, 37, 41, 41, 36, "#ffffff");
  },
  neon(s) {
    part(s, (g) => {
      poly(g, [[36, 43], [38, 33], [41, 31], [42, 43]], "#8b6fe0");
      poly(g, [[42, 43], [43, 36], [46, 38], [46, 43]], "#5a3fb8");
    });
    vline(s, 39, 34, 7, "#c9b8ff");
  },
  rust(s, S) {
    for (const [x, y] of [[33, 39], [41, 39], [37, 35]]) {
      box(s, x, y, 8, 5, S.metal[2]);
      hline(s, x + 1, y + 1, 6, "#e2e6ea");
    }
  },
  harbor(s) {
    part(s, (g) => ringShape(g, 40, 38.5, 6, 2.4, (x, y) => ((x + y) % 3 ? "#e9dcb4" : "#a8925c")));
  },
  orbit(s) {
    part(s, (g) => oval(g, 40, 39, 6, 5, ["#9aa0b0", "#666c7d", "#cfd4e0"]));
    for (const [x, y] of [[38, 38], [42, 40]]) s.rect(x, y, 2, 1, "#666c7d");
  },
};
function rolledPlan(s, x, y) {
  part(s, (g) => {
    g.rect(x, y, 13, 5, "#3d7bd9");
    g.rect(x, y, 13, 1, "#8db4ee");
    g.rect(x, y + 4, 13, 1, "#2a559a");
  });
  oval(s, x + 1.5, y + 2.5, 1.5, 2.5, "#c4e2fa");
  s.rect(x + 7, y, 1, 5, "#e2443f");
}

// ---------------------------------------------------------------- the part itself

// Without a blueprint there are no cut pieces yet: a plain machine part stands in, by the task's kind.
const standIns = new Map();
function standIn(kind) {
  const name = { schema: "schema", ui: "ui", research: "research" }[kind] ?? "piece";
  if (standIns.has(name)) return standIns.get(name);
  const g = gridSurface(24, 24);
  const tones = tone("#c9a25a");
  if (name === "schema") part(g, (p) => {
    for (const y of [16, 10, 4]) {
      p.rect(3, y, 18, 4, tones[0]);
      oval(p, 12, y + 4, 9, 3, tones[1]);
      oval(p, 12, y, 9, 3, tones[2]);
    }
  });
  else if (name === "ui") {
    box(g, 2, 3, 20, 15, tones[0]);
    g.rect(4, 5, 16, 11, "#24427a");
    for (const [y, w] of [[7, 10], [9, 13], [11, 7]]) hline(g, 6, y, w, "#8fe3ff");
    box(g, 7, 18, 10, 4, tones[1]);
  } else if (name === "research") {
    part(g, (p) => {
      ringShape(p, 10, 10, 8, 5.4, tones[0]);
      line(p, 15, 15, 20, 20, tones[1], 3);
    });
    oval(g, 10, 10, 5.4, 5.4, ["#a8e0f4", "#7fc4e0", "#ffffff"]);
  } else gear(g, 12, 12, 9, tones, 0.03);
  const picture = { w: 24, h: 24, data: g.data, name };
  standIns.set(name, picture);
  return picture;
}
// The loose piece as a grid with its own outline, never bigger than the bench's place for it.
const pieceCache = new WeakMap();
function pieceGrid(piece, kind, primer, max = LOT.bench.h) {
  const owner = isObject(piece) && piece.picture ? piece : standIn(kind);
  let made = pieceCache.get(owner);
  if (!made) pieceCache.set(owner, (made = {}));
  const slot = `${primer ? "primer" : "paint"}${max}`;
  if (made[slot]) return made[slot];
  let g;
  if (owner === piece) {
    const room = gridSurface(max + 8, max + 8);
    const size = paintPiece(room, piece, 0, 0, { max, primer }) ?? { w: room.w, h: room.h };
    g = gridSurface(Math.max(1, Math.min(room.w, Math.ceil(size.w))), Math.max(1, Math.min(room.h, Math.ceil(size.h))));
    for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) g.data[y * g.w + x] = room.data[y * room.w + x];
  } else {
    g = gridSurface(owner.w, owner.h);
    g.data.set(owner.data);
    if (primer) for (let i = 0; i < g.w * g.h; i += 1) {
      const c = g.data[i] && g.get(i % g.w, Math.floor(i / g.w));
      if (c && c !== K) g.px(i % g.w, Math.floor(i / g.w), mix(c, "#cdd2d8", 0.55));
    }
  }
  let hash = 2166136261;
  for (const v of g.data) hash = Math.imul(hash ^ v, 16777619);
  g.id = `${g.w}x${g.h}.${(hash >>> 0).toString(36)}`;
  made[slot] = g;
  return g;
}
// Stands the part on the bench, seen through `see(color, x, y, g)` (null: leave the pixel out).
const partPlace = (g) => ({ x: Math.round(32 - g.w / 2), y: 44 - g.h });
function putPart(s, g, see = (color) => color) {
  const at = partPlace(g);
  for (let y = 0; y < g.h; y += 1) for (let x = 0; x < g.w; x += 1) {
    const color = g.get(x, y);
    const out = color && see(color, x, y, g);
    if (out) s.px(at.x + x, at.y + y, out);
  }
  return at;
}
// The outline of a part in light: what it will become, or "take me".
function halo(s, g, color, grow = 1) {
  const at = partPlace(g);
  const there = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.data[y * g.w + x] >>> 24 > 200;
  for (let y = -grow; y < g.h + grow; y += 1) for (let x = -grow; x < g.w + grow; x += 1) {
    if (there(x, y)) continue;
    let close = false;
    for (let dy = -grow; dy <= grow && !close; dy += 1) for (let dx = -grow; dx <= grow && !close; dx += 1) if (Math.abs(dx) + Math.abs(dy) <= grow && there(x + dx, y + dy)) close = true;
    if (close) s.px(at.x + x, at.y + y, color);
  }
}
function sparkle(s, x, y, size, color = "#ffffff") {
  hline(s, x - size, y, size * 2 + 1, color);
  vline(s, x, y - size, size * 2 + 1, color);
  if (size > 1) s.rect(x - 1, y - 1, 3, 3, color);
}

const STEPS = 12; // how finely the picture follows a task's progress
// Everything on and round the bench. look is already cleaned (see lotDrawables).
function bench(s, S, look, g, f) {
  const { status, at, step, seed, inFlight, bar } = look;
  const color = STATUS_COLOR[status];
  const done = status === "QA" || status === "DONE";
  if (done && (at === "bench" || at === "away")) {
    shadow(s, 13, 50, 38, 3);
    pallet(s, S);
    if (at === "away") {
      // the part is on its way: only the marks where it stood
      for (const [x, y, dx, dy] of [[20, 36, 1, 1], [43, 36, -1, 1], [20, 43, 1, -1], [43, 43, -1, -1]]) {
        hline(s, dx > 0 ? x : x - 3, y, 4, "#fff1a8");
        vline(s, x, dy > 0 ? y : y - 3, 4, "#fff1a8");
      }
      return;
    }
    const top = 44 - g.h;
    glow(s, 32, Math.round((44 + top) / 2), 21, "#ffe07a", f % 2 ? 0.5 : 0.4);
    halo(s, g, withAlpha("#ffcf4d", 0.45), 3);
    halo(s, g, f % 2 ? "#fff6cf" : "#ffcf4d", 1);
    putPart(s, g);
    const spots = [[-3, 2], [g.w + 2, 5], [Math.floor(g.w / 2) + 3, -4], [g.w + 1, g.h - 4], [-4, g.h - 6]];
    for (let i = 0; i < 2; i += 1) {
      const [dx, dy] = spots[(f + i * 2) % spots.length];
      sparkle(s, partPlace(g).x + dx, top + dy, i ? 1 : 2, i ? "#ffffff" : "#fff6cf");
    }
    return;
  }
  shadow(s, 15, 50, 34, 3);
  BENCHES[S.name](s, S);
  if (at === "placed") {
    // the day is over: the tools are put away, somebody left flowers
    part(s, (p) => {
      p.rect(28, 38, 7, 5, "#c8663a");
      p.rect(27, 37, 9, 2, "#e08455");
    });
    for (const [x, y, c] of [[28, 32, "#e2443f"], [32, 30, "#ffcf4d"], [35, 33, "#f6e6c8"]]) {
      line(s, x, y + 1, 31, 37, "#4a8636");
      part(s, (p) => oval(p, x + 0.5, y + 0.5, 1.8, 1.8, c));
    }
    return;
  }
  if (status === "TODO") {
    RAW[S.name](s, S);
    rolledPlan(s, 18, 38);
    return;
  }
  // the marks of the work on the part
  const line0 = Math.round(g.h * (1 - step / STEPS)); // building: the part grows from the bottom up
  if (status === "BUILDING" || status === "BLOCKED") {
    halo(s, g, withAlpha("#7dd3fc", 0.75));
    putPart(s, g, (c, x, y) => (y >= line0 ? c : (x + y) % 3 === 0 ? withAlpha("#7dd3fc", 0.4) : withAlpha("#24427a", 0.42)));
    const place = partPlace(g);
    if (step > 0 && step < STEPS) hline(s, place.x - 1, place.y + line0, g.w + 2, "#e9fbff");
  } else putPart(s, g);
  if (status === "BUILDING") {
    // the jig that holds it
    const tones = S.name === "neon" ? S.metal : S.name === "orbit" ? S.b.wall : S.name === "rust" || S.name === "harbor" ? S.metal : S.wood;
    for (const x of [13, 49]) pillar(s, x, 15, 2, 34, tones);
    const place = partPlace(g);
    const y = Math.max(15, Math.min(36, place.y + line0 - 3));
    box(s, 12, y, 41, 3, tones[2]);
    if (inFlight) for (let i = 0; i < 6; i += 1) {
      const a = noise(i, f, 3) * Math.PI;
      const r = 3 + ((f + i) % 4) * 2;
      s.rect(Math.round(place.x + 4 - Math.cos(a) * r), Math.round(place.y + line0 - Math.sin(a) * r), i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 2 ? "#ffffff" : "#ffcf4d");
    }
  } else if (status === "REVIEW") {
    // under the inspection lamp
    for (let y = 14; y < 45; y += 1) {
      const half = 5 + Math.floor((y - 14) * 0.42);
      hline(s, 32 - half, y, half * 2, withAlpha("#9ff5e6", 0.24));
    }
    if (inFlight) {
      const y = 18 + [0, 8, 16, 8][f % 4] + (f === 3 ? 3 : 0);
      hline(s, 16, y, 32, "#e9fffb");
      hline(s, 16, y + 1, 32, withAlpha("#2DD4BF", 0.6));
    }
    pillar(s, 49, 12, 2, 37, S.metal);
    line(s, 33, 10, 50, 11, K, 4);
    line(s, 34, 11, 50, 12, S.metal[2], 2);
    part(s, (p) => {
      poly(p, [[29, 8], [35, 8], [39, 14], [25, 14]], S.metal[0]);
      p.rect(26, 13, 12, 2, "#e9fffb");
    });
  } else if (status === "REWORK") {
    const left = 1 - step / STEPS;
    const place = partPlace(g);
    // the crack closes as the mending goes on
    let cx = Math.floor(g.w * 0.62);
    const long = Math.round(g.h * left);
    let lean = noise(0, seed, 7) < 0.5 ? -1 : 1;
    for (let y = 1; y < long; y += 1) {
      // a few pixels one way, then back: a crack, not a scribble
      if (noise(y, seed, 7) < 0.38) lean = -lean;
      cx = Math.max(2, Math.min(g.w - 3, cx + lean));
      if (g.data[y * g.w + cx] >>> 24 > 200) {
        s.px(place.x + cx, place.y + y, K);
        s.px(place.x + cx + 1, place.y + y, "#ffd0c4");
      }
    }
    // red chalk: here, and here
    const [mx, my] = [place.x + Math.floor(g.w * 0.34), place.y + Math.floor(g.h * 0.5)];
    for (let a = 0; a < 22; a += 1) {
      const u = (a / 22) * Math.PI * 2;
      s.px(Math.round(mx + Math.cos(u) * 4.5), Math.round(my + Math.sin(u) * 4), "#ff3b3b");
    }
    for (let i = -2; i <= 2; i += 1) for (const d of [i, -i]) s.px(place.x + g.w + 3 + i, place.y + 3 + d, "#ff3b3b");
    // a clamp on it
    part(s, (p) => {
      p.rect(place.x - 4, 34, 3, 10, S.metal[0]);
      p.rect(place.x - 4, 34, 7, 2, S.metal[2]);
    });
    if (inFlight) for (let i = 0; i < 5; i += 1) {
      const a = noise(i, f, 9) * Math.PI * 2;
      s.px(Math.round(place.x + cx + Math.cos(a) * (3 + f)), Math.round(place.y + long - Math.sin(a) * (2 + f)), i % 2 ? "#ffffff" : "#ff8a6a");
    }
  } else if (status === "BLOCKED") {
    // red tape right across the front
    const tape = (x0, y0, x1, y1) => {
      const steps = x1 - x0;
      for (let i = 0; i <= steps; i += 1) {
        const y = Math.round(y0 + ((y1 - y0) * i) / steps);
        s.rect(x0 + i, y - 1, 1, 6, K);
      }
      for (let i = 0; i <= steps; i += 1) s.rect(x0 + i, Math.round(y0 + ((y1 - y0) * i) / steps), 1, 4, Math.floor(i / 5) % 2 ? "#fff1e8" : "#EF4444");
    };
    tape(7, 16, 56, 40);
    tape(7, 38, 56, 15);
    part(s, (p) => poly(p, [[32, 20], [40, 34], [24, 34]], "#ffcf4d"));
    s.rect(31, 24, 2, 5, K);
    s.rect(31, 31, 2, 2, K);
  } else if (done) {
    // finished and checked, not free to take yet
    part(s, (p) => oval(p, 47, 40, 4.6, 4.6, tone(color)));
    tick(s, 44, 37, K);
  }
  if (bar) {
    s.rect(15, 51, 34, 5, K);
    s.rect(16, 52, 32, 3, "#2b2b36");
    s.rect(16, 52, Math.round((32 * step) / STEPS), 3, color);
    hline(s, 16, 52, Math.round((32 * step) / STEPS), shade(color, 0.4));
  }
}

// The task's ID on the eaves, a strip in its status colour under it.
function idSign(s, S, id, color, highlight) {
  const w = s.w;
  box(s, 0, 0, w, 13, highlight ? "#fff1a8" : "#2b2b36");
  hline(s, 1, 1, w - 2, highlight ? "#ffffff" : "#4a4a5a");
  text(s, id, Math.floor((w - textWidth(id, "3x5")) / 2), 3, highlight ? K : "#fff6dc", { font: "3x5" });
  s.rect(1, 9, w - 2, 3, color);
  hline(s, 1, 9, w - 2, shade(color, 0.35));
}
// A bobbing arrow (15×17): gold over a part you can take, in its own colour for landing and findings.
function arrow(s, color, f) {
  const y = [0, 1, 3, 2][f % 4];
  part(s, (g) => {
    g.rect(5, y + 1, 5, 5, color);
    poly(g, [[1, y + 6], [14, y + 6], [7.5, y + 12.5]], color);
  });
  vline(s, 5, y + 1, 5, shade(color, 0.6));
  hline(s, 2, y + 6, 4, shade(color, 0.6));
  hline(s, 5, y + 1, 5, shade(color, 0.6));
}
function cross(s) {
  box(s, 0, 0, 13, 13, "#fff1e8");
  for (let i = 0; i < 7; i += 1) for (const x of [3 + i, 9 - i]) s.rect(x, 3 + i, 1, 1, "#e2443f");
  for (let i = 0; i < 6; i += 1) for (const x of [4 + i, 9 - i]) s.px(x, 3 + i, "#e2443f");
}

const STATUSES = Object.keys(STATUS_COLOR);
// One task's plot. look: { status, kind, schemaChange, inFlight, progress 0-1, landing, finding, crossAt, highlight,
// piece, at }. The shed is shared by every workshop that looks the same, so a big plan costs few pictures.
export function lotDrawables(lot, world, look, t = 0) {
  const S = skinOf(world?.biome);
  const l = isObject(look) ? look : {};
  const [x, y] = [num(lot?.x), num(lot?.y)];
  const id = String(lot?.taskId ?? "").slice(0, 8);
  const seed = Number.isFinite(lot?.seed) ? lot.seed : hashString(id);
  const status = STATUSES.includes(l.status) ? l.status : "TODO";
  const done = status === "QA" || status === "DONE";
  // a piece can only be away or placed once its task is finished
  const at = done && ["bench", "away", "placed"].includes(l.at) ? l.at : "none";
  const color = STATUS_COLOR[status];
  const variant = shedLook(seed, id, world?.seed);
  if (S.name === "snow" && variant.roof < 2) variant.alt = false; // under snow both roofs are white
  const mode = at === "placed" ? "closed" : status === "TODO" || at === "away" ? "dark" : "open";
  const out = [];

  if (l.highlight) out.push({
    key: "lot:ring", x: x + 1, y: y + 1, w: 62, h: 62, sortY: y, layer: 0.6,
    paint: (s) => {
      for (let i = 0; i < 62; i += 1) if (i % 6 < 4) for (const [px, py] of [[i, 0], [61 - i, 61], [0, 61 - i], [61, i]]) s.rect(Math.min(60, px), Math.min(60, py), 2, 2, "#fff1a8");
    },
  });
  out.push({
    key: `shed:${S.name}:${variant.roof}:${variant.trade}:${variant.alt ? 1 : 0}${variant.flip ? 1 : 0}:${mode}:${status}`,
    x, y: y - SHED.up, w: SHED.w, h: SHED.h, sortY: y + 28, layer: 1,
    paint: (s) => framed(s, SHED.w, SHED.h, (g) => shed(g, S, variant, mode, color)),
  });
  if (id) {
    const w = Math.max(20, textWidth(id, "3x5") + 6);
    out.push({ key: `lotid:${id}:${status}:${l.highlight ? 1 : 0}`, x: x + 32 - Math.ceil(w / 2), y: y - 11, w, h: 13, sortY: y + 28.2, layer: 1, paint: (s) => framed(s, w, 13, (g) => idSign(g, S, id, color, Boolean(l.highlight))) });
  }

  // the bench: a part in primer until the owner's tour is over (DONE)
  const inFlight = Boolean(l.inFlight) && !(done && at !== "none");
  const works = status === "BUILDING" || status === "BLOCKED" || status === "REWORK" || status === "REVIEW" || (done && at === "none");
  const shows = works || (done && at === "bench");
  const g = shows ? pieceGrid(l.piece, l.kind ?? (l.schemaChange ? "schema" : "piece"), status !== "DONE") : null;
  const raw = Number.isFinite(Number(l.progress)) && l.progress !== null && l.progress !== undefined ? Number(l.progress) : status === "BUILDING" || status === "BLOCKED" ? 0.35 : 0;
  const step = works && !(done && !inFlight) && (inFlight || status !== "REVIEW") ? Math.round(Math.max(0, Math.min(1, raw)) * STEPS) : 0;
  const busy = inFlight && (status === "BUILDING" || status === "REVIEW" || status === "REWORK");
  const bar = inFlight && works && step > 0;
  const f = busy || at === "bench" ? frameAt(t, 4) : 0;
  const cracked = status === "REWORK" && step < STEPS ? seed % 97 : 0;
  const state = { status, at, step, seed: cracked, inFlight: busy, bar };
  out.push({
    key: `bench:${S.name}:${done && at !== "none" ? at : status}:${g ? g.id : ""}:${step}:${cracked}:${busy ? 1 : 0}${bar ? 1 : 0}:${f}`,
    x, y, w: BENCH.w, h: BENCH.h, sortY: y + 46, layer: 1,
    paint: (s) => framed(s, BENCH.w, BENCH.h, (p) => bench(p, S, state, g, f)),
  });

  const point = (name, tint, px, py) => {
    const k = frameAt(t, 4);
    out.push({ key: `arrow:${name}:${k}`, x: px, y: py, w: 15, h: 17, sortY: y + 64, layer: 2, paint: (s) => framed(s, 15, 17, (p) => arrow(p, tint, k)) });
  };
  if (at === "bench") {
    // light on the ground first, so it's seen from across the street
    out.push({
      key: `lot:light:${S.name === "sand" ? "pale" : "gold"}`, x: x + 2, y: y + 30, w: 60, h: 32, sortY: y + 1, layer: 0.6,
      paint: (s) => framed(s, 60, 32, (p) => {
        const light = S.name === "sand" ? "#fffbe8" : "#ffe07a";
        oval(p, 30, 16, 30, 16, withAlpha(light, 0.24));
        oval(p, 30, 16, 22, 11, withAlpha(light, 0.3));
      }),
    });
    point("take", "#ffcf4d", x + 25, y + Math.max(2, 44 - g.h - 19));
  }
  if (l.landing) point("landing", "#DDD6FE", x + 25, y - 36);
  if (l.finding) point("finding", "#F87171", x + (l.landing ? 42 : 25), y - 36);
  if (l.crossAt !== null && l.crossAt !== undefined && num(t) - num(l.crossAt) >= 0 && num(t) - num(l.crossAt) < 2.6) out.push({ key: "lot:cross", x: x + 44, y: y + 14, w: 13, h: 13, sortY: y + 47, layer: 1, paint: (s) => framed(s, 13, 13, cross) });
  return out;
}

// ---------------------------------------------------------------- the site: what the build stands on

const PLINTH = { x: 40, y: 166, w: 272, h: 54 }; // the pedestal's picture on the site; its top is y 172-197, its face y 197-214
// The base: its top, its face, its rim. Everything else on it (the plaque, the steps) is shared.
const BASES = {
  meadow(s, S, w) {
    blocks(s, 4, 31, w - 8, 17, S.stone, { bw: 14, bh: 6 });
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) {
      const u = (x + (Math.floor((y - 8) / 8) % 2) * 9) % 18;
      s.px(x, y, (y - 8) % 8 === 7 || u === 17 ? S.stone[1] : (y - 8) % 8 === 0 || u === 0 ? "#ece5d8" : S.stone[2]);
    }
    s.rect(3, 29, w - 6, 3, S.stone[0]);
    hline(s, 3, 29, w - 6, "#f4eee2");
    for (const x of [12, 34, 226, 251]) {
      for (const [dx, c] of [[0, "#e2443f"], [3, "#ffcf4d"], [6, "#f6e6c8"]]) {
        vline(s, x + dx, 45, 4, "#4a8636");
        s.rect(x + dx - 1, 43, 3, 2, c);
      }
    }
  },
  sand(s, S, w) {
    s.rect(3, 31, w - 6, 18, K);
    s.rect(4, 32, w - 8, 16, S.stone[0]);
    for (let x = 6; x < w - 8; x += 8) {
      part(s, (g) => poly(g, [[x + 4, 35], [x + 8, 40], [x + 4, 45], [x, 40]], (x >> 3) % 2 ? S.b.roof[0] : S.b.roof[2]), S.b.roof[1]);
    }
    hline(s, 4, 32, w - 8, S.stone[2]);
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) s.px(x, y, (x + y * 2) % 26 === 0 || y === 19 ? S.stone[0] : noise(x >> 1, y >> 1, 6) < 0.08 ? "#e6cc98" : S.stone[2]);
    s.rect(3, 28, w - 6, 3, S.gold[0]);
    hline(s, 3, 28, w - 6, S.gold[2]);
  },
  snow(s, S, w) {
    blocks(s, 4, 31, w - 8, 17, S.stone, { bw: 16, bh: 8 });
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) s.px(x, y, (x + y) % 34 < 2 || (x * 2 + y * 3) % 71 < 2 ? "#ffffff" : noise(x >> 3, y >> 2, 6) < 0.3 ? "#b9dcee" : "#cfe8f5");
    part(s, (g) => {
      for (let x = 2; x < w - 2; x += 1) g.rect(x, 28, 1, 5 + Math.round(Math.sin(x * 0.4) + Math.sin(x * 0.13 + 2)), x > w * 0.75 ? "#dce8f4" : "#ffffff");
    });
    for (let x = 9; x < w - 6; x += 11) vline(s, x, 35, 2 + (x % 3), "#d3ecf8");
  },
  neon(s, S, w) {
    s.rect(3, 31, w - 6, 18, K);
    s.rect(4, 32, w - 8, 16, S.b.wall[1]);
    for (let x = 8; x < w - 8; x += 6) s.rect(x, 43, 4, 2, (x / 6) % 5 < 1 ? S.b.sign : "#241f3e");
    s.rect(3, 7, w - 6, 25, K);
    s.rect(4, 8, w - 8, 23, "#1d1836");
    for (let x = 12; x < w - 4; x += 16) line(s, x + 5, 8, x - 5, 30, withAlpha(S.b.accent, 0.3));
    for (const y of [13, 20]) hline(s, 4, y, w - 8, withAlpha(S.b.accent, 0.3));
    box(s, 3, 7, w - 6, 25, null, S.b.accent);
    hline(s, 3, 31, w - 6, "#d8fff8");
    hline(s, 4, 32, w - 8, withAlpha(S.b.accent, 0.5));
    hline(s, 4, 47, w - 8, S.b.sign);
  },
  rust(s, S, w) {
    plates(s, 4, 32, w - 8, 16, S.metal, { size: 16 });
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) s.px(x, y, (x % 6 === 0 && y % 4 < 2) || (x % 6 === 3 && y % 4 > 1) ? S.metal[2] : x % 40 === 0 ? S.metal[1] : S.metal[0]);
    for (let i = 0; i < 9; i += 1) s.rect(12 + ((i * 53) % (w - 30)), 10 + ((i * 7) % 16), 5, 2, "#a8501e");
    for (let x = 4; x < w - 4; x += 1) s.rect(x, 28, 1, 4, ((x + 100) >> 2) % 2 ? K : S.gold[0]);
  },
  harbor(s, S, w) {
    s.rect(3, 31, w - 6, 18, K);
    s.rect(4, 32, w - 8, 16, S.stone[0]);
    s.rect(4, 42, w - 8, 6, S.b.roof[0]);
    hline(s, 4, 42, w - 8, S.b.roof[2]);
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) s.px(x, y, (y - 8) % 6 === 5 ? S.wood[1] : (x + Math.floor((y - 8) / 6) * 17) % 40 === 0 ? S.wood[1] : (y - 8) % 6 === 0 ? S.wood[2] : S.wood[0]);
    s.rect(3, 28, w - 6, 4, "#f2f7f8");
    hline(s, 3, 31, w - 6, S.stone[1]);
    for (const x of [14, 36, 230, 252]) part(s, (g) => ringShape(g, x, 39, 6, 2.6, "#3a3f47"));
  },
  orbit(s, S, w) {
    s.rect(3, 31, w - 6, 18, K);
    s.rect(4, 32, w - 8, 16, S.b.wall[1]);
    for (let x = 4; x < w - 4; x += 20) vline(s, x, 32, 16, S.metal[1]);
    for (let x = 12; x < w - 12; x += 20) s.rect(x, 38, 6, 5, "#5d6476");
    s.rect(3, 7, w - 6, 25, K);
    for (let y = 8; y < 31; y += 1) for (let x = 4; x < w - 4; x += 1) {
      const u = (x + (Math.floor((y - 8) / 12) % 2) * 12) % 24;
      s.px(x, y, (y - 8) % 12 === 11 || u === 23 ? S.b.wall[1] : u === 0 || (y - 8) % 12 === 0 ? "#ffffff" : S.b.wall[0]);
    }
    s.rect(3, 28, w - 6, 3, S.b.roof2[0]);
    for (let x = 9; x < w - 6; x += 12) s.rect(x, 29, 3, 1, "#c8f4ff");
  },
};
const count = (value) => Math.max(0, Math.floor(num(value)));
function pedestal(s, S, name, placed, total) {
  const { w } = PLINTH;
  s.rect(6, 49, w - 8, 3, withAlpha(K, 0.35));
  BASES[S.name](s, S, w);
  // the steps, in the middle
  const tread = S.name === "neon" ? [S.b.wall[0], S.b.wall[1], S.b.accent] : S.name === "rust" ? S.metal : S.name === "orbit" ? S.b.wall : S.name === "harbor" ? S.wood : S.name === "snow" ? ["#d5e0ec", "#9fb2c8", "#ffffff"] : S.stone;
  for (let i = 0; i < 4; i += 1) {
    const y = 30 + i * 5;
    s.rect(113 - i * 2, y, 46 + i * 4, 6, K);
    s.rect(114 - i * 2, y + 1, 44 + i * 4, 2, tread[2]);
    s.rect(114 - i * 2, y + 3, 44 + i * 4, 2, tread[1]);
  }
  // the plaque with its name on the left, how far it is on the right
  const [fill, pen, rim] = S.plate;
  const label = name || "The build";
  const small = textWidth(label) > 92;
  const pw = small ? 100 : Math.max(56, textWidth(label) + 12);
  box(s, 56 - Math.floor(pw / 2), 32, pw, 15, fill, S.name === "neon" ? rim : K);
  hline(s, 57 - Math.floor(pw / 2), 33, pw - 2, mix(fill, rim, 0.55));
  if (small) {
    // a long name goes on two rows of small letters
    const rows = wrapText(label, "3x5", 94).slice(0, 2);
    rows.forEach((row, i) => text(s, row, 56 - Math.floor(textWidth(row, "3x5") / 2), (rows.length > 1 ? 34 : 37) + i * 7, pen, { font: "3x5" }));
  } else text(s, label, 56 - Math.floor(textWidth(label) / 2), 36, pen);
  const n = `${placed}/${total}`;
  box(s, 168, 32, 96, 15, fill, S.name === "neon" ? rim : K);
  const tw = textWidth(n, "3x5");
  text(s, n, 260 - tw, 37, pen, { font: "3x5" });
  const bar = 84 - tw - 4;
  s.rect(172, 36, bar, 7, K);
  s.rect(173, 37, bar - 2, 5, "#2b2b36");
  const long = total ? Math.round(((bar - 2) * Math.min(placed, total)) / total) : 0;
  s.rect(173, 37, long, 5, placed >= total && total ? "#4ADE80" : "#ffcf4d");
  hline(s, 173, 37, long, "#ffffff");
}
// Short lights at the front corners of the pedestal.
function cornerLight(s, S, complete) {
  if (S.name === "sand" || S.name === "meadow" || S.name === "snow") {
    pillar(s, 5, 10, 5, 17, S.stone);
    box(s, 3, 8, 9, 4, S.stone[2]);
    lamp(s, S, 7, 4);
  } else {
    pillar(s, 6, 9, 3, 18, S.name === "harbor" ? S.b.roof2 : S.metal);
    box(s, 4, 25, 7, 4, S.metal[1]);
    lamp(s, S, 7, 5, { color: complete ? "#4ADE80" : null });
  }
}

// ---------------------------------------------------------------- the scaffold in front of the build

// Thin on purpose: the build has to be seen through it. box: { x0, x1, top } on the site; it stands on y 200.
const FRAMES = {
  meadow: { pole: "wood", deck: "wood", tie: "#e9d3a0" }, sand: { pole: ["#c9a25a", "#94702e", "#ecd08c"], deck: "wood", tie: "#c8663a" }, snow: { pole: "wood", deck: "wood", tie: "#ffffff" },
  neon: { pole: ["#6ff0dc", "#2aa79b", "#d8fff8"], deck: ["#ff5fa2", "#a8326a", "#ffb0d2"], tie: "#ffffff" }, rust: { pole: "metal", deck: ["#a8501e", "#843c14", "#c96a30"], tie: "#ffcf4d" },
  harbor: { pole: ["#ff9a1a", "#c46a10", "#ffc46a"], deck: "wood", tie: "#f2f7f8" }, orbit: { pole: "stone", deck: "metal", tie: "#7dd3fc" },
};
const FOOT = 200;
function scaffold(s, S, { x0, x1, top }) {
  const kit = FRAMES[S.name];
  const [pole, deck] = [kit.pole, kit.deck].map((m) => (typeof m === "string" ? S[m] : m));
  const light = S.name === "neon";
  const bays = Math.max(2, Math.round((x1 - x0) / 52));
  const xs = Array.from({ length: bays + 1 }, (_, i) => Math.round(x0 + (i * (x1 - x0 - 3)) / bays));
  const ys = [];
  for (let y = FOOT - 32; y > top + 12; y -= 32) ys.push(y);
  // braces first, faint
  for (let i = 0; i < bays; i += 1) for (const [k, y] of ys.entries()) if ((i + k) % 2 === 0) line(s, xs[i] + 2, y + 30, xs[i + 1] + 1, y + 4, withAlpha(light ? kit.tie : pole[1], light ? 0.28 : 0.5));
  // decks
  for (const [k, y] of ys.entries()) {
    if (light) {
      s.rect(x0, y - 1, x1 - x0, 4, withAlpha(deck[0], 0.22));
      hline(s, x0, y, x1 - x0, deck[0]);
      hline(s, x0, y + 1, x1 - x0, withAlpha(deck[2], 0.6));
    } else {
      s.rect(x0 - 2, y - 1, x1 - x0 + 4, 5, K);
      hline(s, x0 - 1, y, x1 - x0 + 2, deck[2]);
      s.rect(x0 - 1, y + 1, x1 - x0 + 2, 2, deck[0]);
      for (let x = x0 + 9; x < x1; x += 15) vline(s, x, y, 3, deck[1]);
      if (S.name === "snow") for (let x = x0; x < x1; x += 1) if ((x + k * 7) % 23 < 14) s.px(x, y - 1, "#ffffff");
    }
    // the rail
    hline(s, x0, y - 11, x1 - x0, withAlpha(kit.tie, light ? 0.4 : 0.65));
  }
  for (const x of xs) {
    if (light) {
      s.rect(x - 1, top, 5, FOOT - top, withAlpha(pole[0], 0.14));
      vline(s, x + 1, top, FOOT - top, pole[0]);
      for (const y of [top, ...ys]) box(s, x - 1, y - 2, 5, 5, "#17132b", pole[0]);
    } else {
      s.rect(x - 1, top - 1, 4, FOOT - top + 2, K);
      vline(s, x, top, FOOT - top, pole[2]);
      vline(s, x + 1, top, FOOT - top, pole[1]);
      for (const y of ys) {
        s.rect(x - 1, y - 2, 4, 1, kit.tie);
        s.rect(x - 1, y + 4, 4, 1, kit.tie);
      }
      s.rect(x - 2, FOOT - 1, 6, 2, K);
    }
  }
  // ladders, one per storey, from side to side
  for (const [k, y] of ys.entries()) {
    const bay = k % 2 ? bays - 1 : 0;
    const x = xs[bay] + 14;
    for (let yy = y - 6; yy < y + 32; yy += 1) for (const dx of [0, 8]) s.px(x + dx, yy, light ? "#ffffff" : pole[1]);
    for (let yy = y - 4; yy < y + 31; yy += 4) hline(s, x + 1, yy, 7, light ? withAlpha("#ffffff", 0.6) : pole[2]);
  }
  // what the crew left up there
  const deckAt = (k, x) => [x, ys[Math.min(k, ys.length - 1)]];
  if (ys.length) {
    const [ax, ay] = deckAt(1, x1 - 40);
    const [bx, by] = deckAt(0, x0 + 58);
    const [cx, cy] = deckAt(2, x0 + 30);
    if (light) for (const [x, y, c] of [[ax, ay, "#ffe07a"], [bx, by, S.b.accent], [cx, cy, S.b.sign]]) box(s, x, y - 7, 7, 6, withAlpha(c, 0.45), c);
    else {
      part(s, (g) => poly(g, [[ax, ay - 7], [ax + 7, ay - 7], [ax + 6, ay - 1], [ax + 1, ay - 1]], S.name === "harbor" || S.name === "orbit" ? "#5a93e6" : S.metal[0]));
      hline(s, ax + 1, ay - 7, 5, S.b.accent);
      GOODS[S.name](s, S, bx, by - 14, 0);
      for (let i = 0; i < 3; i += 1) box(s, cx + i * 2, cy - 3 - i * 2, 14 - i * 3, 3, deck[2]);
    }
    // a cloth, a net or a flag at the top corner says who builds here
    if (S.name === "meadow" || S.name === "sand") bunting(s, x0 + 2, top + 2, x1 - 2, top + 2, 6, S.name === "sand" ? [S.cloth[0], S.b.roof[0], S.cloth[1]] : [S.cloth[0], S.gold[0], S.cloth[1]], 9);
    if (S.name === "snow" || S.name === "rust") for (const x of [xs[1], xs[xs.length - 2]]) lamp(s, S, x + 1, top - 4);
    if (S.name === "harbor") for (const x of [xs[0], xs[xs.length - 1]]) s.rect(x - 1, top - 4, 4, 4, "#e2443f");
    if (S.name === "orbit") for (const x of xs) s.rect(x - 1, top - 3, 4, 3, "#7dd3fc");
  }
}

// ---------------------------------------------------------------- the crane

const CRANE = { lift: 24, mast: { x: 312, w: 60, h: 206 }, jib: { x: 48, w: 336, h: 44 }, rail: 6, park: 318 };
// The mast's picture starts 24 px above the site: its foot is at y 196 there, the jib hangs at y 22-30.
const MASTS = {
  meadow(s, S) {
    lattice(s, 20, 26, 16, 150, S.wood, 18);
    // the wheel two people walk in to lift
    part(s, (g) => ringShape(g, 28, 168, 20, 15, S.wood[0]));
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI + 0.3;
      line(s, 28 - Math.cos(a) * 16, 168 - Math.sin(a) * 16, 28 + Math.cos(a) * 16, 168 + Math.sin(a) * 16, S.wood[1], 2);
    }
    ringShape(s, 28, 168, 19, 17.5, S.wood[2]);
    part(s, (g) => oval(g, 28, 168, 4, 4, S.metal));
    box(s, 11, 187, 36, 9, S.stone[0]);
    hline(s, 12, 188, 34, S.stone[2]);
    spire(s, 28, 6, 24, 14, S.b.roof);
  },
  sand(s, S) {
    for (const d of [-1, 1]) {
      line(s, 28 + d * 15, 190, 28 + d * 2, 24, K, 6);
      line(s, 29 + d * 15, 190, 29 + d * 2, 24, d < 0 ? S.wood[2] : S.wood[0], 4);
    }
    for (let y = 44; y < 180; y += 22) {
      const half = 3 + Math.round(((y - 24) / 166) * 13);
      box(s, 28 - half, y, half * 2 + 4, 4, S.wood[0]);
      hline(s, 29 - half, y + 1, half * 2 + 2, S.stone[2]);
    }
    part(s, (g) => oval(g, 30, 176, 9, 9, S.wood));
    for (let r = 2; r < 8; r += 2) ringShape(s, 30, 176, r + 0.6, r, "#e9d3a0");
    box(s, 8, 188, 42, 8, S.b.wall[0]);
    for (let x = 11; x < 48; x += 5) s.rect(x, 191, 3, 2, S.b.roof[0]);
    part(s, (g) => poly(g, [[31, 4], [46, 9], [31, 14]], S.cloth[0]));
    vline(s, 30, 3, 20, K);
  },
  snow(s, S) {
    pillar(s, 21, 24, 14, 168, S.wood);
    for (let y = 40; y < 190; y += 18) {
      s.rect(21, y, 14, 3, S.metal[1]);
      hline(s, 21, y, 14, S.metal[2]);
    }
    for (const d of [-1, 1]) line(s, 28 + d * 8, 150, 28 + d * 17, 190, S.wood[1], 4);
    wall(s, S, 14, 154, 28, 22);
    win(s, S, 22, 160, 11, 9);
    roof(s, S, 10, 142, 36, 13);
    box(s, 9, 187, 40, 9, S.stone[0]);
    snowline(s, 6, 197, 46);
    part(s, (g) => oval(g, 28, 24, 10, 6, ["#ffffff", "#dce8f4", "#ffffff"], { top: true }));
  },
  neon(s, S) {
    part(s, (g) => poly(g, [[22, 18], [34, 18], [40, 192], [16, 192]], (x) => (x < 24 ? S.b.wall[2] : x > 32 ? S.b.wall[1] : S.b.wall[0])));
    line(s, 22, 20, 16, 191, S.b.accent);
    line(s, 34, 20, 40, 191, S.b.accent);
    for (let y = 40; y < 180; y += 14) s.rect(27, y, 3, 7, (y / 14) % 3 < 1 ? S.b.sign : S.b.accent);
    glow(s, 28, 26, 13, S.b.accent, 0.4);
    box(s, 10, 186, 38, 10, S.b.wall[1], S.b.sign);
  },
  rust(s, S) {
    lattice(s, 18, 26, 20, 146, S.metal, 20);
    plates(s, 12, 152, 32, 38, S.b.roof2, { size: 13 });
    win(s, S, 17, 158, 10, 9);
    gear(s, 36, 164, 7, S.gold, 0);
    chimney(s, 38, 130, 5, 22, S.metal);
    box(s, 8, 187, 42, 9, S.metal[1]);
    for (let x = 9; x < 49; x += 1) s.rect(x, 190, 1, 4, (x >> 2) % 2 ? K : S.gold[0]);
    lamp(s, S, 28, 16);
  },
  harbor(s, S) {
    const steel = ["#ffcf4d", "#c8901a", "#ffe99a"];
    lattice(s, 19, 24, 18, 166, steel, 18);
    wall(s, S, 30, 34, 16, 16);
    s.rect(33, 37, 12, 7, S.b.glass);
    line(s, 34, 43, 39, 38, "#ffffff");
    box(s, 28, 30, 20, 4, S.b.roof[0]);
    box(s, 9, 185, 40, 11, S.stone[0]);
    for (let x = 10; x < 48; x += 1) s.rect(x, 189, 1, 4, (x >> 2) % 2 ? S.b.roof2[0] : "#f2f7f8");
    lamp(s, S, 28, 14, { color: "#ff6a4d" });
  },
  orbit(s, S) {
    pillar(s, 21, 24, 14, 160, S.b.wall);
    for (const y of [46, 96, 146]) {
      part(s, (g) => oval(g, 28, y, 11, 8, S.b.wall));
      s.rect(19, y - 1, 18, 3, S.b.roof2[0]);
    }
    for (let y = 60; y < 90; y += 7) s.rect(27, y, 2, 4, "#7dd3fc");
    for (let y = 110; y < 140; y += 7) s.rect(27, y, 2, 4, "#7dd3fc");
    part(s, (g) => poly(g, [[18, 180], [38, 180], [46, 196], [10, 196]], S.metal[0]));
    part(s, (g) => oval(g, 28, 22, 9, 9, S.b.wall));
    s.rect(25, 19, 4, 3, "#ff6a4d");
  },
};
function lattice(s, x, y, w, h, tones, step) {
  s.rect(x - 1, y - 1, w + 2, h + 2, withAlpha(K, 0.35));
  for (let yy = y; yy < y + h; yy += step) {
    const y1 = Math.min(y + h - 2, yy + step - 1);
    line(s, x + 2, yy, x + w - 4, y1, tones[1], 2);
    line(s, x + w - 4, yy, x + 2, y1, tones[0], 2);
    s.rect(x, yy, w, 2, tones[0]);
    hline(s, x, yy + 2, w, K);
  }
  for (const [px, c] of [[x, tones[2]], [x + w - 4, tones[1]]]) {
    s.rect(px - 1, y - 1, 5, h + 2, K);
    s.rect(px, y, 3, h, tones[0]);
    vline(s, px, y, h, c);
  }
}
// The lever stands at the crane's foot, to the right: you work it from (340, 186).
function leverBox(s, S) {
  box(s, 38, 182, 14, 14, S.name === "neon" ? "#17132b" : S.metal[0], S.name === "neon" ? S.b.sign : K);
  hline(s, 39, 183, 12, S.metal[2]);
  s.rect(41, 189, 8, 3, "#2b2b36");
  s.rect(42, 190, 2, 1, "#4ADE80");
  s.rect(46, 190, 2, 1, "#EF4444");
  line(s, 44, 183, 49, 174, K, 3);
  line(s, 45, 183, 50, 175, "#d5dde0");
  part(s, (g) => oval(g, 51, 173, 3, 3, ["#e2443f", "#a02a2e", "#ff8a80"]));
}
function mast(s, S, complete, f) {
  s.rect(10, 196, 42, 4, withAlpha(K, 0.35));
  MASTS[S.name](s, S);
  leverBox(s, S);
  if (complete) flag(s, S, 28, 0, 18, f, "#4ADE80");
}
// The arm over the build, with its stays and the weight at its back. Its foot is at x 292 of its own picture.
function jib(s, S) {
  const [y, x0, x1] = [22, 6, 330];
  const stay = { meadow: "#e9d3a0", sand: "#e9d3a0", snow: "#e9d3a0", neon: S.b.accent, rust: S.metal[2], harbor: "#525e68", orbit: "#ffffff" }[S.name];
  for (const to of [70, 180, 318]) {
    line(s, 292, 4, to, y - 1, K, 2);
    line(s, 292, 4, to, y - 1, stay);
  }
  const beam = (tones) => {
    box(s, x0, y, x1 - x0, 7, tones[0]);
    hline(s, x0 + 1, y + 1, x1 - x0 - 2, tones[2]);
    hline(s, x0 + 1, y + 5, x1 - x0 - 2, tones[1]);
  };
  if (S.name === "rust" || S.name === "harbor") {
    const steel = S.name === "rust" ? S.metal : ["#ffcf4d", "#c8901a", "#ffe99a"];
    for (const yy of [y - 3, y + 5]) {
      s.rect(x0 - 1, yy - 1, x1 - x0 + 2, 4, K);
      hline(s, x0, yy, x1 - x0, steel[2]);
      hline(s, x0, yy + 1, x1 - x0, steel[0]);
    }
    for (let x = x0 + 2; x < x1 - 8; x += 12) {
      line(s, x, y - 1, x + 6, y + 4, steel[0]);
      line(s, x + 6, y + 4, x + 12, y - 1, steel[1]);
    }
  } else if (S.name === "neon") {
    s.rect(x0 - 2, y - 2, x1 - x0 + 4, 11, withAlpha(S.b.sign, 0.18));
    box(s, x0, y, x1 - x0, 7, "#17132b", S.b.sign);
    for (let x = x0 + 5; x < x1 - 6; x += 10) hline(s, x, y + 3, 5, "#ffb0d2");
  } else if (S.name === "orbit") {
    beam(S.b.wall);
    for (let x = x0 + 14; x < x1 - 10; x += 34) s.rect(x, y + 1, 8, 5, S.b.roof2[0]);
  } else {
    beam(S.wood);
    for (let x = x0 + 16; x < x1 - 8; x += 26) s.rect(x, y, 3, 7, S.name === "snow" ? S.metal[0] : "#e9d3a0");
    if (S.name === "snow") for (let x = x0; x < x1; x += 1) if ((x * 7) % 61 < 44) s.rect(x, y - 1 - (x % 11 < 6 ? 1 : 0), 1, 2, "#ffffff");
    if (S.name === "snow") for (let x = x0 + 9; x < x1; x += 13) vline(s, x, y + 7, 2 + (x % 3), "#d3ecf8");
  }
  // the weight
  if (S.name === "sand") {
    part(s, (g) => oval(g, 319, 33, 11, 8, S.wood));
    for (const [x, r] of [[313, 4], [320, 5], [326, 3]]) part(s, (g) => oval(g, x, 27, r, 3, S.stone));
  } else {
    const tones = S.name === "neon" ? [S.b.wall[0], S.b.wall[1], S.b.sign] : S.name === "orbit" ? S.b.roof2 : S.name === "meadow" || S.name === "snow" ? S.stone : S.metal;
    box(s, 308, 21, 24, 18, tones[0]);
    hline(s, 309, 22, 22, tones[2]);
    vline(s, 319, 23, 15, tones[1]);
    hline(s, 309, 37, 22, tones[1]);
  }
}
// Where the slings hold a load: its highest point near each side.
function slingPoints(g) {
  return [0, 1].map((right) => {
    let best = [right ? g.w - 1 : 0, g.h];
    for (let i = Math.floor(g.w * 0.12); i <= g.w * 0.38; i += 1) {
      const x = right ? g.w - 1 - i : i;
      let y = 0;
      while (y < g.h && !g.data[y * g.w + x]) y += 1;
      if (y < best[1]) best = [x, y];
    }
    return best;
  }).filter(([, y]) => y < g.h);
}
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
// Where the hook is, in site coordinates. from and to are the middle of the piece: in the trailer, on the build.
function craneAt(at, from, to, high) {
  const x = Math.max(60, Math.min(372, from.x + (to.x - from.x) * ease((at - 0.24) / 0.46)));
  const raw = at < 0.28 ? from.y + (high - from.y) * ease(at / 0.28) : at > 0.66 ? high + (to.y - high) * ease((at - 0.66) / 0.34) : high;
  return { x, y: Math.max(high - 26, Math.min(SITE.h + 32, raw)) };
}
// The trolley, the rope and the hook, painted straight onto the frame: it moves every frame. (x, y) is the hook's tip.
function hook(s, S, x, railY, y, slings = []) {
  const rope = S.name === "neon" ? S.b.accent : S.name === "orbit" ? "#ffffff" : S.name === "rust" || S.name === "harbor" ? "#2b2b30" : "#e9d3a0";
  s.rect(x - 7, railY, 14, 7, K);
  s.rect(x - 6, railY + 1, 12, 3, S.metal[2]);
  s.rect(x - 6, railY + 4, 12, 2, S.metal[1]);
  for (const dx of [-5, 3]) s.rect(x + dx, railY - 1, 3, 3, K);
  const long = Math.max(0, y - 10 - railY - 7);
  for (const dx of [-3, 2]) {
    if (S.name !== "neon") s.rect(x + dx - 1, railY + 7, 3, long, withAlpha(K, 0.55));
    s.rect(x + dx, railY + 7, 1, long, rope);
  }
  for (const [sx, sy] of slings) {
    line(s, x - 1, y - 1, sx, sy, withAlpha(K, 0.7), 3);
    line(s, x, y, sx + 1, sy + 1, rope);
  }
  s.rect(x - 5, y - 11, 10, 6, K);
  s.rect(x - 4, y - 10, 8, 4, S.gold[0]);
  s.rect(x - 4, y - 10, 8, 1, S.gold[2]);
  s.rect(x - 2, y - 5, 4, 3, K);
  s.rect(x - 1, y - 5, 2, 3, S.metal[2]);
  s.rect(x - 4, y - 2, 7, 3, K);
  s.rect(x - 3, y - 2, 5, 2, S.metal[2]);
  s.rect(x - 4, y - 4, 3, 3, K);
  s.px(x - 3, y - 3, S.metal[2]);
}

// ---------------------------------------------------------------- the blueprint stand, the floor

function plansStand(s, S) {
  shadow(s, 3, 34, 27, 2);
  for (const x of [5, 25]) post(s, S, x, 18, 17);
  board(s, S, 0, 2, 32, 24, "#2f5fb3");
  // white lines on blue: a big thing on a base, its parts numbered
  s.rect(4, 6, 24, 16, "#2f5fb3");
  for (let x = 7; x < 28; x += 4) vline(s, x, 6, 16, "#3a6cc2");
  for (let y = 9; y < 22; y += 4) hline(s, 4, y, 24, "#3a6cc2");
  const pen = "#e4f2ff";
  hline(s, 6, 20, 20, pen);
  line(s, 9, 19, 9, 13, pen);
  line(s, 22, 19, 22, 13, pen);
  line(s, 9, 13, 15, 8, pen);
  line(s, 16, 8, 22, 13, pen);
  hline(s, 9, 14, 14, pen);
  ringShape(s, 16, 17, 2.6, 1.4, pen);
  for (const [x, y] of [[24, 8], [6, 10]]) s.rect(x, y, 2, 2, "#ffcf4d");
}
// Paint on the floor: the way from the bay to the steps, and the trailer in its place.
function floorMarks(s, S) {
  const paint = { meadow: "#fff6dc", sand: "#a3502a", snow: "#3d6aa8", neon: "#6ff0dc", rust: "#ffcf4d", harbor: "#ffffff", orbit: "#f08a3c" }[S.name];
  const wash = (x, y, w, h, a = 0.8) => {
    for (let yy = y; yy < y + h; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (noise(xx, yy, 21) > 0.12) s.px(xx, yy, withAlpha(paint, a));
  };
  // a trailer from the side, in the middle of the bay (the bay is x 300-372, y 212-272; here y starts at 208)
  const [bx, by] = [318, 28];
  wash(bx, by, 28, 2);
  wash(bx, by + 2, 2, 7);
  wash(bx + 26, by + 2, 2, 7);
  wash(bx, by + 9, 28, 3);
  wash(bx + 28, by + 9, 7, 2);
  for (const x of [bx + 5, bx + 16]) ringShape(s, x + 3, by + 15, 4, 2, withAlpha(paint, 0.8));
  for (const [x, w] of [[bx + 5, 6], [bx + 13, 9]]) wash(x, by + 4, w, 4, 0.5);
  // arrows to the steps
  for (let i = 0; i < 5; i += 1) {
    const x = 274 - i * 20;
    for (let k = 0; k < 6; k += 1) {
      wash(x + k, 30 - k, 4, 1, 0.55);
      wash(x + k, 30 + k, 4, 1, 0.55);
    }
  }
  for (let k = 0; k < 6; k += 1) for (const y of [16, 26]) {
    wash(176 - k * 2, y + k, 3, 1, 0.55);
    wash(173 + k * 2, y + k, 3, 1, 0.55);
  }
}

// ---------------------------------------------------------------- the party when the build stands

function dressing(s, S, f) {
  // two masts beside the build and what hangs between them; y starts 24 px above the site, x at 40
  const [lx, rx] = [6, 263];
  for (const x of [lx, rx]) {
    if (S.name === "neon") {
      s.rect(x - 1, 50, 4, 156, "#17132b");
      vline(s, x, 50, 156, f % 2 ? S.b.sign : S.b.accent);
      for (let i = 0; i < 4; i += 1) box(s, x - 3, 60 + i * 38, 8, 5, "#17132b", (i + f) % 2 ? S.b.accent : S.b.sign);
    } else {
      pillar(s, x, 50, 3, 154, S.name === "orbit" ? S.b.wall : S.name === "harbor" ? ["#f2f7f8", "#b4c0c5", "#ffffff"] : S.name === "rust" ? S.metal : S.wood);
      part(s, (g) => oval(g, x + 1.5, 48, 3, 3, S.gold));
    }
    flag(s, S, x + 1, 36, 11, f, S.b.accent);
  }
  const string = (y0, depth) => sag(lx + 3, y0, rx, y0, depth, (x, y, i) => {
    if (S.name === "meadow" || S.name === "harbor") {
      s.px(x, y, K);
      const colors = S.name === "harbor" ? NAUTICAL : ["#e2443f", "#ffcf4d", "#5ab8e8", "#fff6dc"];
      if (i % 11 < 7) {
        const c = colors[Math.floor(i / 11) % 4];
        if (S.name === "harbor") s.rect(x, y + 1, 1, 7, i % 11 === 6 ? shade(c, -0.3) : c);
        else s.rect(x, y + 1, 1, 7 - Math.abs((i % 11) - 3) * 2, i % 11 < 3 ? shade(c, 0.2) : c);
      }
    } else if (S.name === "sand") {
      s.px(x, y, "#7a4a26");
      if (i % 22 === 11) {
        const c = ["#ff9a1a", "#3d8fa0", "#e2443f"][Math.floor(i / 22) % 3];
        glow(s, x, y + 7, 8, (Math.floor(i / 22) + f) % 2 ? "#ffe2a0" : c, 0.4);
        part(s, (g) => oval(g, x + 0.5, y + 6.5, 3.6, 4.6, tone(c)));
        s.rect(x - 1, y + 5, 2, 3, "#fff0cc");
      }
    } else if (S.name === "rust") {
      s.rect(x, y, 1, 2, "#2b2b30");
      if (i % 16 === 8) lamp(s, S, x, y + 5, { on: (Math.floor(i / 16) + f) % 2 === 0 });
    } else {
      s.px(x, y, S.name === "neon" ? S.b.accent : "#5d6476");
      if (i % 9 === 4) {
        const c = S.name === "neon" ? [S.b.accent, S.b.sign, "#ffe07a"][Math.floor(i / 9) % 3] : S.name === "orbit" ? ["#7dd3fc", "#f08a3c", "#ffffff"][Math.floor(i / 9) % 3] : ["#ffd873", "#e2443f", "#5ab8e8", "#7fd68a"][Math.floor(i / 9) % 4];
        const on = (Math.floor(i / 9) + f) % 2 === 0;
        if (on) glow(s, x + 0.5, y + 3, 5, c, 0.45);
        s.rect(x - 1, y + 1, 3, 4, K);
        s.rect(x, y + 1, 1, 3, on ? "#ffffff" : c);
        s.rect(x - 1, y + 2, 3, 2, c);
      }
    }
  });
  string(50, 12);
}
// One burst a corner, eight pictures long. What flies fits the place: rockets, lanterns, snow, sparks, water, comets.
function fireworks(s, S, f) {
  const u = f / 8;
  if (S.name === "neon") for (const [x, lean] of [[24, 60], [248, -60], [60, 10], [212, -10]]) {
    const swing = Math.sin(u * Math.PI * 2 + x) * 16;
    for (let y = 20; y < 170; y += 1) {
      const k = (170 - y) / 150;
      s.rect(Math.round(x + (lean + swing) * k - 1 - k * 4), y, Math.round(2 + k * 8), 1, withAlpha(x % 48 ? S.b.accent : S.b.sign, 0.17 * (1 - k * 0.6)));
    }
  }
  if (S.name === "harbor") for (const [x, d] of [[8, 1], [264, -1]]) for (let i = 0; i < 26; i += 1) {
    const k = ((i / 26 + u) % 1) * 1.05;
    s.rect(Math.round(x + d * k * 62), Math.round(168 - Math.sin(k * Math.PI) * 74), 2, 2, i % 3 ? "#bfe6f5" : "#ffffff");
  }
  if (S.name === "rust") for (const x of [10, 262]) for (let i = 0; i < 22; i += 1) {
    const k = (i / 22 + u) % 1;
    const side = noise(i, x, 3) * 2 - 1;
    s.rect(Math.round(x + side * k * 34), Math.round(166 - Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.75) * (40 + noise(x, i, 5) * 46)), 2, k < 0.5 ? 3 : 1, k < 0.4 ? "#fff6cf" : k < 0.7 ? "#ffcf4d" : "#ff7a2a");
  }
  if (S.name === "snow") for (let i = 0; i < 34; i += 1) {
    const k = (noise(i, 2, 9) + u) % 1;
    s.rect(Math.round(noise(i, 1, 9) * 268 + Math.sin(k * 7 + i) * 3), Math.round(k * 160), i % 4 ? 1 : 2, i % 4 ? 1 : 2, "#ffffff");
  }
  if (S.name === "sand") for (let i = 0; i < 7; i += 1) {
    const k = (noise(i, 4, 3) + u) % 1;
    const x = Math.round(14 + i * 40 + Math.sin(k * 6 + i) * 5);
    const y = Math.round(150 - k * 140);
    glow(s, x + 2.5, y + 3, 7, "#ffb54d", 0.4 * (1 - k));
    s.rect(x, y, 5, 6, withAlpha("#ff9a1a", 1 - k * 0.7));
    s.rect(x + 1, y + 3, 3, 3, withAlpha("#ffe9a8", 1 - k * 0.7));
  }
  if (S.name === "orbit") for (const [i, y] of [16, 48, 90].entries()) {
    const k = (u + i * 0.37) % 1;
    const x = Math.round(-20 + k * 310);
    for (let d = 0; d < 26; d += 1) s.rect(x - d, y + Math.round((x - d) * 0.12), 2, d < 3 ? 2 : 1, withAlpha(d < 3 ? "#ffffff" : i % 2 ? "#f08a3c" : "#7dd3fc", 1 - d / 26));
  }
  const bursts = { meadow: [["#e2443f", 40, 34], ["#ffcf4d", 226, 24], ["#5ab8e8", 136, 16]], neon: [["#ff5fa2", 70, 26], ["#6ff0dc", 206, 30]], snow: [["#5ab8e8", 52, 28], ["#e2443f", 222, 34]], harbor: [["#ffcf4d", 60, 26], ["#e2443f", 214, 22]], orbit: [["#7dd3fc", 214, 28]], sand: [["#e2443f", 136, 14]], rust: [["#ffcf4d", 136, 18]] }[S.name];
  for (const [i, [color, cx, cy]] of bursts.entries()) {
    const k = (u + i / bursts.length) % 1;
    const r = 4 + k * 20;
    for (let a = 0; a < 16; a += 1) {
      const angle = (a / 16) * Math.PI * 2;
      for (const d of [r, r * 0.62]) s.rect(Math.round(cx + Math.cos(angle) * d), Math.round(cy + Math.sin(angle) * d + k * k * 8), k < 0.6 ? 2 : 1, k < 0.6 ? 2 : 1, withAlpha(a % 2 ? color : "#ffffff", 1 - k * 0.85));
    }
  }
}

// ---------------------------------------------------------------- the site, put together

// look: { crane: { t: 0-1, carrying, primer, fx, fy, tx, ty } | null, complete, name, placed, total, size: [w, h] }.
// fx, fy and tx, ty are world px: the middle of the piece in the trailer (the bay, when left out) and on the build.
// size: the build's own, so the scaffold hugs it; without it the scaffold is as big as the biggest build.
export function siteDrawables(world, look, t = 0) {
  const site = world?.site;
  if (!site) return [];
  const S = skinOf(world.biome);
  const l = isObject(look) ? look : {};
  const [x, y] = [num(site.x), num(site.y)];
  const [placed, total] = [count(l.placed), count(l.total)];
  const complete = Boolean(l.complete);
  const name = String(l.name ?? "").slice(0, 40);
  const b = S.name;
  const out = [];
  const add = (key, dx, dy, w, h, sortY, layer, paint) => out.push({ key: `site:${b}:${key}`, x: x + dx, y: y + dy, w, h, sortY: y + sortY, layer, paint: (s) => framed(s, w, h, paint) });

  add("floor", 0, 208, SITE.w, 72, 0, 0, (s) => floorMarks(s, S));
  add(`base:${name}:${placed}/${total}`, PLINTH.x, PLINTH.y, PLINTH.w, PLINTH.h, 216, 0, (s) => pedestal(s, S, name, placed, total));
  const lit = complete && !["meadow", "sand", "snow"].includes(b);
  for (const dx of [40, 298]) add(`light:${lit ? 1 : 0}`, dx, 188, 15, 30, 215, 1, (s) => cornerLight(s, S, lit));

  const [bw, bh] = Array.isArray(l.size) ? l.size.map(num) : [SITE.build.w, SITE.build.h];
  if (!complete) {
    const wide = Math.max(96, Math.min(SITE.climb.w - 8, (bw || SITE.build.w) + 32));
    const high = Math.max(72, Math.min(SITE.build.h, bh || SITE.build.h)) + 8;
    const frame = { x0: Math.round(SITE.w - wide) / 2, x1: 0, top: 0 };
    // the build stands in the middle of its place, not of the site
    const middle = SITE.build.x + SITE.build.w / 2;
    const h = high + FOOT - SITE.pedestal.y + 14;
    Object.assign(frame, { x0: 6, x1: wide - 6, top: 12 });
    add(`scaffold:${wide}x${high}`, Math.round(middle - wide / 2), FOOT + 2 - h, wide, h, 200, 0.55, (s) => {
      // drawn with its feet at y 200, moved up into a picture of its own height
      const g = gridSurface(wide, FOOT + 4);
      scaffold(g, S, { ...frame, top: FOOT + 2 - h + 12 });
      for (let yy = 0; yy < h; yy += 1) for (let xx = 0; xx < wide; xx += 1) {
        const from = (yy + FOOT + 2 - h) * wide + xx;
        if (g.data[from]) s.data[yy * wide + xx] = g.data[from];
      }
    });
  } else {
    const f = frameAt(t, 2, 2);
    add(`dressing:${f}`, 40, -24, 272, 232, 200, 0.55, (s) => dressing(s, S, f));
    const k = frameAt(t, 8, 6);
    add(`party:${k}`, 40, -40, 272, 180, 300, 2, (s) => fireworks(s, S, k));
  }

  // the crane: its mast stands, its arm hangs over everything
  const mf = complete ? frameAt(t, 4) : 0;
  add(`mast:${complete ? 1 : 0}:${mf}`, CRANE.mast.x, -CRANE.lift, CRANE.mast.w, CRANE.mast.h, 172, 1, (s) => mast(s, S, complete, mf));
  add("jib", CRANE.jib.x, -CRANE.lift, CRANE.jib.w, CRANE.jib.h, 290, 2, (s) => jib(s, S));
  const c = isObject(l.crane) ? l.crane : null;
  const place = (value, base, other) => (value === null || value === undefined || !Number.isFinite(Number(value)) ? other : Number(value) - base);
  let at;
  let load = null;
  if (c) {
    const step = Math.max(0, Math.min(1, num(c.t)));
    const from = { x: place(c.fx, x, SITE.bay.x + SITE.bay.w / 2), y: place(c.fy, y, SITE.bay.y + SITE.bay.h / 2) };
    const to = { x: place(c.tx, x, SITE.build.x + SITE.build.w / 2), y: place(c.ty, y, SITE.build.y + SITE.build.h / 2) };
    // a tall part travels lower, so it never touches the arm
    at = craneAt(step, from, to, Math.max(58, 32 + num(c.carrying?.h) / 2));
    if (c.carrying) {
      // in the trailer it's small like everything there; over the build it has its real size
      const real = Math.max(num(c.carrying.w), num(c.carrying.h), 16) + 4;
      const small = Math.min(28, real);
      const size = real <= small ? small : Math.round(small + ((real - small) * Math.round(ease((step - 0.2) / 0.5) * 6)) / 6);
      load = pieceGrid(c.carrying, "piece", Boolean(c.primer), size);
    }
  } else {
    // idle: the hook sways in the wind
    at = { x: CRANE.park + [0, 1, 0, -1][frameAt(t, 4, 1)], y: 44 };
  }
  const hx = Math.round(x + at.x);
  const [lx, ly] = load ? [Math.round(x + at.x - load.w / 2), Math.round(y + at.y - load.h / 2)] : [0, 0];
  const slings = load ? slingPoints(load).map(([sx, sy]) => [lx + sx, ly + sy]) : [];
  const tip = load ? ly - 5 : Math.round(y + at.y);
  const rail = y - CRANE.lift + 22 + CRANE.rail;
  const left = Math.min(hx - 8, lx || Infinity);
  const low = Math.max(tip + 4, ...slings.map(([, sy]) => sy + 3));
  out.push({ key: null, x: left, y: rail - 2, w: Math.max(16, (hx - left) * 2), h: Math.max(26, low - rail + 2), sortY: y + 291, layer: 2, paint: (s) => hook(s, S, hx, rail, Math.max(rail + 20, tip), slings) });
  if (load) out.push({ key: `site:load:${load.id}`, x: lx, y: ly, w: load.w, h: load.h, sortY: y + 290.5, layer: 2, paint: (s) => blit(s, load) });

  add("plans", SITE.plans.x, SITE.plans.y, SITE.plans.w, SITE.plans.h, SITE.plans.solid.y + SITE.plans.solid.h, 1, (s) => plansStand(s, S));
  return out;
}

// ---------------------------------------------------------------- a small picture for the dialogue box

const ICON = 32;
// The top left corner of the 32×32 window that says best what a thing is, on its own picture. Some places need another.
const VIEWS = {
  gate: { at: [0, 6], sand: [0, 14], snow: [2, 10], harbor: [0, 10], orbit: [2, 2] },
  stand: { at: [16, 13] }, plantable: { at: [8, 0] }, board: { at: [8, 2] }, checkpoint: { at: [0, 2] }, depot: { at: [32, 25] }, dock: { at: [30, 4] },
  charter: { at: [40, 34], neon: [40, 30], orbit: [40, 46] },
  works: { at: [27, 38], sand: [0, 52], snow: [22, 39], neon: [40, 47], rust: [8, 54], harbor: [19, 31], orbit: [40, 48] },
  vault: { at: [32, 36], neon: [32, 40], rust: [32, 31] }, cornerstone: { at: [16, 20] }, yardsign: { at: [8, 4] }, lanesign: { at: [0, 0] },
  wayout: { at: [16, 8] }, busstop: { at: [4, 4] }, plotsign: { at: [8, 2] },
};
// Paints what somebody talks about: a thing of the city, a workshop ({ kind: "lot", taskId, status, piece, at }) or the site.
export function paintThingIcon(s, thing, biome, x = 0, y = 0) {
  const S = skinOf(biome);
  const world = { biome: S.name, site: { x: 0, y: 0 } };
  const it = isObject(thing) ? thing : {};
  const g = gridSurface(ICON, ICON);
  const [ground, ground2] = S.b.ground;
  for (let py = 0; py < ICON; py += 1) for (let px = 0; px < ICON; px += 1) g.px(px, py, noise(px >> 2, py >> 2, 5) < 0.4 ? ground2 : ground);
  let from = [0, 0];
  let list;
  if (it.kind === "lot") {
    list = lotDrawables({ x: 0, y: 0, taskId: it.taskId, seed: it.seed }, world, it).filter((d) => d.layer <= 1 && !d.key.startsWith("lotid"));
    from = [16, 17];
  } else if (it.kind === "site") {
    // the crane's hook over a part
    const load = pieceGrid(null, "piece", false);
    list = [{ x: 0, y: 0, w: ICON, h: ICON, paint: (p) => {
      blocks(p, 1, 25, 30, 7, S.name === "neon" || S.name === "orbit" ? S.b.wall : S.stone, { bw: 9, bh: 6 });
      hook(p, S, 16, 0, 12);
      blit(p, load, Math.round(16 - load.w / 2), 25 - load.h);
    } }];
  } else {
    const kind = THINGS[it.kind] ? it.kind : "lanesign";
    const view = VIEWS[kind];
    list = [thingDrawable({ ...it, kind, x: 0, y: 0 }, world)];
    from = view[S.name] ?? view.at;
    // a hall nobody wrote yet: its signs
    if (HALLS[kind] && it.state !== "built") from = [THING_SIZES[kind].w / 2 - 16, THING_SIZES[kind].solids[0].y + THING_SIZES[kind].solids[0].h - 30];
  }
  for (const d of list) {
    const picture = gridSurface(d.w, d.h);
    d.paint(picture);
    blit(g, picture, d.x - from[0], d.y - from[1]);
  }
  if (it.kind === "lot") {
    // its status, as on the sign
    g.rect(0, 28, ICON, 4, K);
    g.rect(0, 29, ICON, 3, STATUS_COLOR[it.status] ?? STATUS_COLOR.TODO);
  }
  blit(s, g, x, y);
}
