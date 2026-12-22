// Loxper city: the things you interact with (the gate, Sveta's stand, the halls, the signs), every task's workshop and
// the site with its crane. Pure painting on a Surface, like world-art.js. Each of the seven environments builds them its
// own way: the shape says what a thing is, the materials and the architecture say where you are.

import { OUTLINE, STATUS_COLOR, box, gridSurface, hashString, hline, mix, noise, offsetSurface, outlinedText, shade, text, textWidth, vline, withAlpha } from "./world-art.js";
import { BIOMES, LOT, SITE, THING_SIZES } from "./city-kit.js";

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
  harbor: { wood: ["#a0815a", "#6f5638", "#c9ab80"], stone: ["#a9b4b8", "#7b878c", "#d6dfe2"], metal: ["#7d8a94", "#525e68", "#aebac3"], gold: ["#ffcf4d", "#b8861a", "#fff0a8"], cloth: ["#c8402e", "#f2f7f8"], plate: ["#f2f7f8", "#1f4a94", "#2f5fb3"] },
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
  s.rect(x + 1, y, w, 1, withAlpha(K, 0.38));
  for (let i = 1; i < h; i += 1) s.rect(x + 1 + i, y + i, w - i, 1, withAlpha(K, 0.3 - i * 0.05));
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
  for (let i = 0; i < 3; i += 1) {
    const p = (f / frames + i) / 3;
    const r = 1.5 + p * 3;
    oval(s, x + Math.round(Math.sin(p * 5 + 1) * 2 + p * 4), y - 1 - p * 15, r, r, withAlpha(color, 0.75 * (1 - p)));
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
  if (S.name === "harbor") box(s, x + 1, y + 1, w - 2, 7, null, rim);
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
    flag(s, S, 56, 0, 7, f, S.b.accent);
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
