// Loxper world: pure painting. Every painter draws on a Surface ({ w, h, px, rect }), so the same code paints the
// canvas in the browser and a PNG in Node. Nothing here touches the DOM except canvasSurface(), which wraps a 2D context.

import { ROBOTS } from "./world-sprites.js";
import { BIOMES, BIOME_NAMES } from "./city-kit.js";

export { ROBOTS };

export const OUTLINE = "#16121f";
export const INK = "#f6e6c8";

// The status colours, in the order a task goes through them.
export const STATUS_COLOR = {
  TODO: "#475569",
  BUILDING: "#F59E0B",
  REVIEW: "#2DD4BF",
  REWORK: "#F87171",
  QA: "#A78BFA",
  DONE: "#4ADE80",
  BLOCKED: "#EF4444",
};
export const STATUS_LABEL = {
  TODO: "To do",
  BUILDING: "Being built",
  REVIEW: "In review",
  REWORK: "Rework",
  QA: "QA, waiting for you",
  DONE: "Done",
  BLOCKED: "Blocked",
};
export const STATUS_ORDER = ["TODO", "BUILDING", "REVIEW", "REWORK", "QA", "DONE", "BLOCKED"];

// The robots' colours (the README picture, src/ui.ts).
export const ROBOT_COLOR = { mira: "#d9a13a", bram: "#ff9a1a", toma: "#1f8f80", nixie: "#8b55c9", mendel: "#e2443f" };

// ---------------------------------------------------------------- colours

const colorCache = new Map();

// "#rgb", "#rrggbb" or "#rrggbbaa" → [r, g, b, a] (0-255).
export function parseColor(color) {
  let parsed = colorCache.get(color);
  if (parsed) return parsed;
  let hex = String(color).replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const value = Number.parseInt(hex.slice(0, 6), 16) || 0;
  const alpha = hex.length >= 8 ? Number.parseInt(hex.slice(6, 8), 16) : 255;
  parsed = [(value >> 16) & 255, (value >> 8) & 255, value & 255, alpha];
  colorCache.set(color, parsed);
  return parsed;
}

function toHex(r, g, b, a = 255) {
  const part = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}${a < 255 ? part(a) : ""}`;
}

// Mix two colours: amount 0 is `a`, 1 is `b`.
export function mix(a, b, amount) {
  const [r1, g1, b1] = parseColor(a);
  const [r2, g2, b2] = parseColor(b);
  return toHex(r1 + (r2 - r1) * amount, g1 + (g2 - g1) * amount, b1 + (b2 - b1) * amount);
}
export const shade = (color, amount) => (amount < 0 ? mix(color, "#000000", -amount) : mix(color, "#ffffff", amount));
export const withAlpha = (color, alpha) => {
  const [r, g, b] = parseColor(color);
  return toHex(r, g, b, alpha * 255);
};

// ---------------------------------------------------------------- seeded randomness

export function hashString(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRandom(seed) {
  let stateValue = seed >>> 0;
  return function nextRandom() {
    stateValue = (stateValue + 0x6d2b79f5) >>> 0;
    let mixed = stateValue;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// A cheap per-pixel hash for dithering and scattering (deterministic).
export function noise(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- surfaces

// The browser's surface: one fillRect per call. Use it for small things; big layers go through gridSurface.
export function canvasSurface(ctx) {
  let last = null;
  const fill = (color) => {
    if (color !== last) {
      ctx.fillStyle = color;
      last = color;
    }
  };
  return {
    w: ctx.canvas.width,
    h: ctx.canvas.height,
    px(x, y, color) {
      fill(color);
      ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    },
    rect(x, y, w, h, color) {
      if (w <= 0 || h <= 0) return;
      fill(color);
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    },
  };
}

// A surface in memory: one Uint32 per pixel, bytes R, G, B, A in memory order (so it is ImageData's layout).
export function gridSurface(w, h) {
  const data = new Uint32Array(w * h);
  const bytes = new Uint8Array(data.buffer);
  function put(index, r, g, b, a) {
    if (a >= 255) {
      bytes[index * 4] = r;
      bytes[index * 4 + 1] = g;
      bytes[index * 4 + 2] = b;
      bytes[index * 4 + 3] = 255;
      return;
    }
    if (a <= 0) return;
    const k = index * 4;
    const da = bytes[k + 3] / 255;
    const sa = a / 255;
    const outA = sa + da * (1 - sa);
    bytes[k] = (r * sa + bytes[k] * da * (1 - sa)) / outA;
    bytes[k + 1] = (g * sa + bytes[k + 1] * da * (1 - sa)) / outA;
    bytes[k + 2] = (b * sa + bytes[k + 2] * da * (1 - sa)) / outA;
    bytes[k + 3] = outA * 255;
  }
  const surface = {
    w,
    h,
    data,
    bytes,
    px(x, y, color) {
      x = Math.floor(x);
      y = Math.floor(y);
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const [r, g, b, a] = parseColor(color);
      put(y * w + x, r, g, b, a);
    },
    rect(x, y, rw, rh, color) {
      const x0 = Math.max(0, Math.floor(x));
      const y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(w, Math.floor(x) + Math.floor(rw));
      const y1 = Math.min(h, Math.floor(y) + Math.floor(rh));
      if (x1 <= x0 || y1 <= y0) return;
      const [r, g, b, a] = parseColor(color);
      if (a >= 255) {
        const packed = (255 << 24) | (b << 16) | (g << 8) | r;
        for (let yy = y0; yy < y1; yy += 1) data.fill(packed >>> 0, yy * w + x0, yy * w + x1);
        return;
      }
      for (let yy = y0; yy < y1; yy += 1) for (let xx = x0; xx < x1; xx += 1) put(yy * w + xx, r, g, b, a);
    },
    get(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      const k = (y * w + x) * 4;
      return bytes[k + 3] ? toHex(bytes[k], bytes[k + 1], bytes[k + 2], bytes[k + 3]) : null;
    },
    toPNG(scale = 1) {
      return encodePNG(bytes, w, h, Math.max(1, Math.floor(scale)));
    },
    toSvg({ scale = 1 } = {}) {
      const parts = [];
      for (let yy = 0; yy < h; yy += 1) {
        let runStart = 0;
        let runColor = null;
        for (let xx = 0; xx <= w; xx += 1) {
          const color = xx < w ? surface.get(xx, yy) : null;
          if (color !== runColor) {
            if (runColor) parts.push(`<rect x="${runStart}" y="${yy}" width="${xx - runStart}" height="1" fill="${runColor.slice(0, 7)}"${runColor.length > 7 ? ` fill-opacity="${(Number.parseInt(runColor.slice(7), 16) / 255).toFixed(2)}"` : ""}/>`);
            runStart = xx;
            runColor = color;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges">${parts.join("")}</svg>`;
    },
  };
  return surface;
}

// A surface that draws into another one, shifted (and optionally clipped to a box).
export function offsetSurface(surface, dx, dy, clip = null) {
  const inside = clip ? (x, y) => x >= clip.x && y >= clip.y && x < clip.x + clip.w && y < clip.y + clip.h : () => true;
  return {
    w: surface.w,
    h: surface.h,
    px(x, y, color) {
      if (inside(x, y)) surface.px(x + dx, y + dy, color);
    },
    rect(x, y, w, h, color) {
      if (clip) {
        const x0 = Math.max(x, clip.x);
        const y0 = Math.max(y, clip.y);
        const x1 = Math.min(x + w, clip.x + clip.w);
        const y1 = Math.min(y + h, clip.y + clip.h);
        if (x1 > x0 && y1 > y0) surface.rect(x0 + dx, y0 + dy, x1 - x0, y1 - y0, color);
        return;
      }
      surface.rect(x + dx, y + dy, w, h, color);
    },
  };
}

// ---------------------------------------------------------------- PNG (no packages: zlib when Node has it, else stored blocks)

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes) {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function zlibStored(raw) {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let o = 2;
  for (let i = 0; i < blocks; i += 1) {
    const start = i * 65535;
    const len = Math.min(65535, raw.length - start);
    out[o] = i === blocks - 1 ? 1 : 0;
    out[o + 1] = len & 255;
    out[o + 2] = len >> 8;
    out[o + 3] = ~len & 255;
    out[o + 4] = (~len >> 8) & 255;
    out.set(raw.subarray(start, start + len), o + 5);
    o += 5 + len;
  }
  const adler = adler32(raw);
  out[o] = adler >>> 24;
  out[o + 1] = (adler >>> 16) & 255;
  out[o + 2] = (adler >>> 8) & 255;
  out[o + 3] = adler & 255;
  return out;
}

function encodePNG(rgba, w, h, scale) {
  const W = w * scale;
  const H = h * scale;
  const raw = new Uint8Array((W * 4 + 1) * H);
  for (let y = 0; y < H; y += 1) {
    const row = y * (W * 4 + 1);
    raw[row] = 0;
    const sy = Math.floor(y / scale);
    for (let x = 0; x < W; x += 1) {
      const s = (sy * w + Math.floor(x / scale)) * 4;
      raw.set(rgba.subarray(s, s + 4), row + 1 + x * 4);
    }
  }
  const zlib = globalThis.process?.getBuiltinModule?.("node:zlib");
  const compressed = zlib ? new Uint8Array(zlib.deflateSync(raw)) : zlibStored(raw);
  const chunk = (type, body) => {
    const out = new Uint8Array(12 + body.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, body.length);
    for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
    out.set(body, 8);
    view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, W);
  iv.setUint32(4, H);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", compressed), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const png = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    png.set(p, o);
    o += p.length;
  }
  return globalThis.Buffer ? globalThis.Buffer.from(png.buffer, png.byteOffset, png.byteLength) : png;
}

// ---------------------------------------------------------------- sprites

// rows: strings; "." is transparent, any other character a key of `colors`. recolor: { char: colour } on top.
export function sprite(s, rows, colors, x, y, { flipX = false, recolor = null, tint = null, alpha = 1 } = {}) {
  const width = rows[0]?.length ?? 0;
  for (let ry = 0; ry < rows.length; ry += 1) {
    const row = rows[ry];
    for (let rx = 0; rx < row.length; rx += 1) {
      const ch = row[rx];
      if (ch === ".") continue;
      let color = (recolor && recolor[ch]) || colors[ch];
      if (!color) continue;
      if (tint) color = mix(color, tint.color, tint.amount);
      if (alpha < 1) color = withAlpha(color, alpha);
      s.px(x + (flipX ? width - 1 - rx : rx), y + ry, color);
    }
  }
}

export function paintRobot(s, key, frame, x, y, options = {}) {
  const robot = ROBOTS[key];
  const rows = robot.frames[frame] ?? robot.frames.rest;
  sprite(s, rows, robot.colors, x, y, options);
}

// A 16×16 crop of the robot's head, for the dialogue box and the chat.
const PORTRAIT_TOP = { mira: 4, bram: 0, toma: 0, nixie: 0, mendel: 0 };
export function portrait(robotKey, frame = "rest") {
  const robot = ROBOTS[robotKey];
  if (!robot) return null;
  const rows = robot.frames[frame] ?? robot.frames.rest;
  const x0 = Math.max(0, Math.floor((robot.w - 16) / 2));
  const y0 = PORTRAIT_TOP[robotKey] ?? 0;
  const out = [];
  for (let y = y0; y < y0 + 16; y += 1) out.push((rows[y] ?? "".padEnd(robot.w, ".")).slice(x0, x0 + 16).padEnd(16, "."));
  return out;
}

// ---------------------------------------------------------------- the pixel fonts (drawn by code, no system fonts)

// Each glyph: "<width> <row>…", a row as hex bits, bit 0 the leftmost column. 5x7: rows 0-6 above the baseline,
// 7-8 the descender. 3x5: capitals only (lower case is drawn as capitals).
const GLYPHS_5 = {" ":"3 0 0 0 0 0 0 0","A":"5 e 11 11 1f 11 11 11","B":"5 f 11 11 f 11 11 f","C":"5 e 11 1 1 1 11 e","D":"5 f 11 11 11 11 11 f","E":"5 1f 1 1 f 1 1 1f","F":"5 1f 1 1 f 1 1 1","G":"5 e 11 1 1d 11 11 1e","H":"5 11 11 11 1f 11 11 11","I":"3 7 2 2 2 2 2 7","J":"5 1c 8 8 8 8 9 6","K":"5 11 9 5 3 5 9 11","L":"5 1 1 1 1 1 1 1f","M":"5 11 1b 15 15 11 11 11","N":"5 11 11 13 15 19 11 11","O":"5 e 11 11 11 11 11 e","P":"5 f 11 11 f 1 1 1","Q":"5 e 11 11 11 15 9 16","R":"5 f 11 11 f 5 9 11","S":"5 1e 1 1 e 10 10 f","T":"5 1f 4 4 4 4 4 4","U":"5 11 11 11 11 11 11 e","V":"5 11 11 11 11 11 a 4","W":"5 11 11 11 15 15 15 a","X":"5 11 11 a 4 a 11 11","Y":"5 11 11 a 4 4 4 4","Z":"5 1f 10 8 4 2 1 1f","a":"4 0 0 6 8 e 9 e","b":"4 1 1 7 9 9 9 7","c":"3 0 0 6 1 1 1 6","d":"4 8 8 e 9 9 9 e","e":"4 0 0 6 9 f 1 6","f":"4 c 2 7 2 2 2 2","g":"4 0 0 e 9 9 e 8 8 6","h":"4 1 1 7 9 9 9 9","i":"1 1 0 1 1 1 1 1","j":"3 4 0 4 4 4 4 4 4 3","k":"4 1 1 9 5 3 5 9","l":"2 1 1 1 1 1 1 2","m":"5 0 0 f 15 15 15 15","n":"4 0 0 7 9 9 9 9","o":"4 0 0 6 9 9 9 6","p":"4 0 0 7 9 9 7 1 1 1","q":"4 0 0 e 9 9 e 8 8 8","r":"3 0 0 5 3 1 1 1","s":"3 0 0 6 1 2 4 3","t":"3 2 2 7 2 2 2 4","u":"4 0 0 9 9 9 9 e","v":"5 0 0 11 11 a a 4","w":"5 0 0 11 15 15 15 a","x":"4 0 0 9 9 6 9 9","y":"4 0 0 9 9 9 e 8 8 6","z":"4 0 0 f 8 6 1 f","0":"5 e 11 19 15 13 11 e","1":"3 2 3 2 2 2 2 7","2":"5 e 11 10 8 4 2 1f","3":"5 f 10 10 e 10 10 f","4":"5 8 c a 9 1f 8 8","5":"5 1f 1 f 10 10 11 e","6":"5 e 1 1 f 11 11 e","7":"5 1f 10 8 4 2 2 2","8":"5 e 11 11 e 11 11 e","9":"5 e 11 11 1e 10 10 e",".":"1 0 0 0 0 0 0 1",",":"2 0 0 0 0 0 2 2 1",":":"1 0 0 1 0 0 1 0",";":"2 0 0 2 0 0 2 2 1","!":"1 1 1 1 1 1 0 1","?":"5 e 11 10 8 4 0 4","'":"1 1 1 0 0 0 0 0","\"":"3 5 5 0 0 0 0 0","-":"4 0 0 0 f 0 0 0","_":"5 0 0 0 0 0 0 1f","+":"5 0 4 4 1f 4 4 0","=":"4 0 0 f 0 f 0 0","/":"5 10 8 8 4 2 2 1","\\":"5 1 2 2 4 8 8 10","(":"2 2 1 1 1 1 1 2",")":"2 1 2 2 2 2 2 1","[":"2 3 1 1 1 1 1 3","]":"2 3 2 2 2 2 2 3","<":"4 8 4 2 1 2 4 8",">":"4 1 2 4 8 4 2 1","#":"5 a a 1f a 1f a a","%":"5 13 13 8 4 2 19 19","&":"5 6 9 5 2 15 9 16","*":"5 0 4 15 e 15 4 0","@":"5 e 11 1d 15 1d 1 e","$":"5 4 1e 5 e 14 f 4","|":"1 1 1 1 1 1 1 1","`":"2 1 2 0 0 0 0 0","~":"5 0 0 12 d 0 0 0","^":"5 4 a 11 0 0 0 0","{":"3 4 2 2 1 2 2 4","}":"3 1 2 2 4 2 2 1","…":"5 0 0 0 0 0 0 15","—":"6 0 0 0 3f 0 0 0","–":"5 0 0 0 1f 0 0 0","→":"6 0 8 10 3f 10 8 0","←":"6 0 4 2 3f 2 4 0","·":"1 0 0 0 1 0 0 0","✓":"5 0 10 18 d 7 2 0","✕":"5 0 11 a 4 a 11 0","★":"5 4 4 1f e a 11 0","é":"4 4 2 6 9 f 1 6","Č":"5 a 4 e 11 1 11 e","Ć":"5 8 4 e 11 1 11 e","Š":"5 a 4 1e 1 e 10 f","Ž":"5 a 4 1f 8 4 2 1f","Đ":"6 1e 22 22 27 22 22 1e","č":"3 5 2 6 1 1 1 6","ć":"3 4 2 6 1 1 1 6","š":"3 5 2 6 1 2 4 3","ž":"4 9 6 f 8 6 1 f","đ":"4 c 8 e 9 9 9 e"};
const GLYPHS_3 = {" ":"2 0 0 0 0 0","A":"3 2 5 7 5 5","B":"3 3 5 3 5 3","C":"3 6 1 1 1 6","D":"3 3 5 5 5 3","E":"3 7 1 3 1 7","F":"3 7 1 3 1 1","G":"3 6 1 5 5 6","H":"3 5 5 7 5 5","I":"3 7 2 2 2 7","J":"3 4 4 4 5 2","K":"3 5 5 3 5 5","L":"3 1 1 1 1 7","M":"3 5 7 7 5 5","N":"3 3 5 5 5 5","O":"3 2 5 5 5 2","P":"3 3 5 3 1 1","Q":"3 2 5 5 3 6","R":"3 3 5 3 5 5","S":"3 6 1 2 4 3","T":"3 7 2 2 2 2","U":"3 5 5 5 5 7","V":"3 5 5 5 2 2","W":"3 5 5 7 7 5","X":"3 5 5 2 5 5","Y":"3 5 5 2 2 2","Z":"3 7 4 2 1 7","0":"3 7 5 5 5 7","1":"3 2 3 2 2 7","2":"3 3 4 2 1 7","3":"3 3 4 2 4 3","4":"3 5 5 7 4 4","5":"3 7 1 3 4 3","6":"3 6 1 7 5 7","7":"3 7 4 2 2 2","8":"3 7 5 7 5 7","9":"3 7 5 7 4 3",".":"1 0 0 0 0 1",",":"1 0 0 0 1 1",":":"1 0 1 0 1 0","!":"1 1 1 1 0 1","?":"3 3 4 2 0 2","-":"3 0 0 7 0 0","+":"3 0 2 7 2 0","/":"3 4 4 2 1 1","(":"2 2 1 1 1 2",")":"2 1 2 2 2 1","'":"1 1 1 0 0 0","\"":"3 5 5 0 0 0","#":"3 5 7 5 7 5","%":"3 5 4 2 1 5","&":"3 2 5 2 5 6","*":"3 5 2 5 0 0","=":"3 0 7 0 7 0","<":"3 4 2 1 2 4",">":"3 1 2 4 2 1","_":"3 0 0 0 0 7","…":"5 0 0 0 0 15","—":"4 0 0 f 0 0","–":"3 0 0 7 0 0","·":"1 0 0 1 0 0","→":"4 0 4 f 4 0","←":"4 0 2 f 2 0","✓":"3 0 4 4 5 2","✕":"3 0 5 2 5 0","[":"2 3 1 1 1 3","]":"2 3 2 2 2 3","|":"1 1 1 1 1 1","@":"3 7 5 5 1 6","$":"3 6 3 2 6 3","★":"3 2 7 2 5 0"};

function decodeGlyphs(table) {
  const out = new Map();
  for (const [ch, spec] of Object.entries(table)) {
    const [width, ...rows] = spec.split(" ");
    out.set(ch, { w: Number(width), rows: rows.map((r) => Number.parseInt(r, 16)) });
  }
  return out;
}
const FONTS = {
  "5x7": { glyphs: decodeGlyphs(GLYPHS_5), height: 7, lineHeight: 10, gap: 1, space: 3 },
  "3x5": { glyphs: decodeGlyphs(GLYPHS_3), height: 5, lineHeight: 7, gap: 1, space: 2 },
};
const FOLD = { "’": "'", "‘": "'", "“": '"', "”": '"', "×": "x", "✔": "✓", "✗": "✕", "•": "·", "❗": "!", "Č": "C", "Ć": "C", "Š": "S", "Ž": "Z", "Đ": "D" };

// The fonts have Latin letters only. Cyrillic is written with them, letter by letter as Serbian does it, so a title in
// Cyrillic can still be read.
const LATIN = Object.fromEntries("а-a б-b в-v г-g д-d ђ-đ е-e ж-ž з-z и-i ј-j к-k л-l љ-lj м-m н-n њ-nj о-o п-p р-r с-s т-t ћ-ć у-u ф-f х-h ц-c ч-č џ-dž ш-š й-j щ-šč ъ- ы-y ь- э-e ю-ju я-ja ё-jo і-i ї-ji є-je ґ-g ў-u".split(" ").map((pair) => pair.split("-")));
const CYRILLIC = /[\u0400-\u04ff]/;
function legible(str) {
  const value = String(str);
  if (!CYRILLIC.test(value)) return value;
  return [...value].map((ch, index, all) => {
    const small = ch.toLowerCase();
    const latin = LATIN[small];
    if (latin === undefined) return ch;
    if (ch === small) return latin;
    const loud = [all[index - 1], all[index + 1]].some((next) => next && next !== next.toLowerCase()); // "ЉУБАВ" is "LJUBAV", "Љубав" is "Ljubav"
    return loud ? latin.toUpperCase() : latin.slice(0, 1).toUpperCase() + latin.slice(1);
  }).join("");
}

function glyphFor(font, ch) {
  const f = FONTS[font];
  if (font === "3x5") ch = ch.toUpperCase();
  let glyph = f.glyphs.get(ch) ?? f.glyphs.get(FOLD[ch]);
  if (!glyph && font === "3x5") glyph = f.glyphs.get(ch.normalize("NFD")[0]?.toUpperCase());
  if (!glyph) glyph = f.glyphs.get(ch.normalize("NFD")[0]) ?? f.glyphs.get("?");
  return glyph;
}

export function textWidth(str, font = "5x7") {
  const f = FONTS[font];
  let width = 0;
  for (const ch of legible(str)) width += (ch === " " ? f.space : glyphFor(font, ch).w) + f.gap;
  return Math.max(0, width - f.gap);
}

// Splits text into lines no wider than maxWidth, on words (a word too long for a line is cut).
export function wrapText(str, font = "5x7", maxWidth = Infinity) {
  const lines = [];
  for (const paragraph of legible(str).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/ +/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, font) <= maxWidth || !line) {
        if (textWidth(candidate, font) > maxWidth && !line) {
          let cut = word;
          while (cut.length > 1 && textWidth(cut, font) > maxWidth) cut = cut.slice(0, -1);
          lines.push(cut);
          line = word.slice(cut.length);
        } else line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Draws text; wraps on words when maxWidth is given. Returns { w, h } of what was drawn.
// shadow: a colour drawn one pixel below (and right) for legibility on busy ground.
export function text(s, str, x, y, color, { font = "5x7", maxWidth = Infinity, lineHeight = null, shadow = null, maxLines = Infinity } = {}) {
  const f = FONTS[font];
  const lh = lineHeight ?? f.lineHeight;
  let lines = wrapText(str, font, maxWidth);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last && textWidth(`${last}…`, font) > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  let widest = 0;
  lines.forEach((line, index) => {
    let cx = x;
    const cy = y + index * lh;
    for (const ch of line) {
      if (ch === " ") {
        cx += f.space + f.gap;
        continue;
      }
      const glyph = glyphFor(font, ch);
      for (let ry = 0; ry < glyph.rows.length; ry += 1) {
        const bits = glyph.rows[ry];
        if (!bits) continue;
        for (let rx = 0; rx < glyph.w; rx += 1) {
          if (!(bits & (1 << rx))) continue;
          if (shadow) s.px(cx + rx + 1, cy + ry + 1, shadow);
          s.px(cx + rx, cy + ry, color);
        }
      }
      cx += glyph.w + f.gap;
    }
    widest = Math.max(widest, cx - x - f.gap);
  });
  return { w: Math.max(0, widest), h: lines.length ? (lines.length - 1) * lh + f.height : 0, lines: lines.length };
}

// Text with a one-pixel outline all round (signs and tags over busy ground).
export function outlinedText(s, str, x, y, color, outline = OUTLINE, options = {}) {
  const ring = { px: (px, py, c) => s.px(px, py, c), rect: s.rect };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) text(offsetSurface(ring, dx, dy), str, x, y, outline, options);
  return text(s, str, x, y, color, options);
}

// ---------------------------------------------------------------- small drawing helpers

// A filled box with a one-pixel outline; with fill null, only the outline.
export function box(s, x, y, w, h, fill, outline = OUTLINE) {
  if (outline && fill) s.rect(x, y, w, h, outline);
  else if (outline) {
    s.rect(x, y, w, 1, outline);
    s.rect(x, y + h - 1, w, 1, outline);
    s.rect(x, y, 1, h, outline);
    s.rect(x + w - 1, y, 1, h, outline);
  }
  if (fill) s.rect(x + (outline ? 1 : 0), y + (outline ? 1 : 0), w - (outline ? 2 : 0), h - (outline ? 2 : 0), fill);
}
export const hline = (s, x, y, w, c) => s.rect(x, y, w, 1, c);
export const vline = (s, x, y, h, c) => s.rect(x, y, 1, h, c);

// ---------------------------------------------------------------- biomes

// One per project, picked from the plan title's hash. ground: [base, alt, dark, light]; road: [a, b, edge];
// yard: [lane A, lane B, path]; ink: text on the ground; deco: what grows or lies around.
export { BIOMES, BIOME_NAMES };

// ---------------------------------------------------------------- effects

// kind: spark | beam | smoke | bang | scan | ping | dust. x, y: the effect's anchor (feet for a beam).
export function paintFx(s, kind, x, y, t, color = "#fff1a8") {
  switch (kind) {
    case "spark": {
      const phase = (t * 6) % 1;
      for (let i = 0; i < 5; i += 1) {
        const a = noise(i, Math.floor(t * 6), 3) * Math.PI * 2;
        const r = 2 + phase * 6;
        s.px(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r) - Math.round(phase * 2), i % 2 ? "#ffffff" : color);
      }
      break;
    }
    case "beam": {
      // a column of light: t from 0 (just cast) to 1 (gone)
      const fade = Math.max(0, 1 - Math.abs(t - 0.5) * 2);
      const height = 90;
      for (let yy = 0; yy < height; yy += 1) {
        const a = fade * (0.25 + 0.5 * (yy / height));
        s.rect(x - 6, y - height + yy, 12, 1, withAlpha(color, a * 0.6));
        s.rect(x - 2, y - height + yy, 4, 1, withAlpha("#ffffff", a * 0.8));
      }
      for (let i = 0; i < 6; i += 1) s.px(x - 6 + Math.floor(noise(i, 9, Math.floor(t * 20)) * 12), y - Math.floor(noise(9, i, Math.floor(t * 20)) * height), withAlpha("#ffffff", fade));
      break;
    }
    case "smoke":
      for (let i = 0; i < 3; i += 1) {
        const p = (t * 0.6 + i / 3) % 1;
        const r = 1 + Math.floor(p * 3);
        s.rect(x - r + Math.round(Math.sin(p * 6 + i) * 2), y - 2 - Math.floor(p * 14), r * 2, r * 2, withAlpha("#b9a7d9", 0.7 * (1 - p)));
      }
      break;
    case "bang":
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        for (let r = 4; r < 8; r += 1) s.px(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r), i % 2 ? color : "#ffffff");
      }
      break;
    case "scan": {
      const sweep = Math.floor(((Math.sin(t * 3) + 1) / 2) * 22);
      s.rect(x, y + sweep, 26, 1, withAlpha(color, 0.9));
      s.rect(x, y + sweep - 1, 26, 1, withAlpha(color, 0.35));
      s.rect(x, y + sweep + 1, 26, 1, withAlpha(color, 0.35));
      break;
    }
    case "ping": {
      const r = 3 + Math.floor((t % 1) * 8);
      for (let a = 0; a < 24; a += 1) s.px(x + Math.round(Math.cos((a / 24) * Math.PI * 2) * r), y + Math.round(Math.sin((a / 24) * Math.PI * 2) * r), withAlpha(color, 1 - (t % 1)));
      break;
    }
    case "heart": {
      // t from 0 (just now) to 1 (gone)
      const top = y - Math.round(t * 12);
      const c = withAlpha("#ff5f8a", Math.min(1, (1 - t) * 2));
      s.rect(x - 3, top, 2, 2, c);
      s.rect(x + 1, top, 2, 2, c);
      s.rect(x - 3, top + 1, 6, 2, c);
      s.rect(x - 2, top + 3, 4, 1, c);
      s.rect(x - 1, top + 4, 2, 1, c);
      s.px(x - 2, top + 1, withAlpha("#ffffff", Math.min(1, (1 - t) * 2)));
      break;
    }
    case "dust":
      for (let i = 0; i < 4; i += 1) s.px(x - 6 + i * 4, y - Math.floor((t * 8) % 3), withAlpha("#d6bf98", 0.6));
      break;
    default:
  }
}

// ---------------------------------------------------------------- talk, tags, alerts, boxes

// A speech bubble whose tail points at (x, y). within: { x, y, w } it stays inside, as long as its speaker is there.
// Returns { x, y, w, h } of the box.
export function paintBubble(s, x, y, str, border = "#fff1a8", { maxWidth = 150, within = null } = {}) {
  const lines = wrapText(str, "5x7", maxWidth).slice(0, 3);
  const w = Math.max(...lines.map((line) => textWidth(line))) + 8;
  const h = lines.length * 10 + 5;
  let bx = Math.round(x - w / 2);
  if (within && x > within.x - 8 && x < within.x + within.w + 8) {
    bx = Math.max(within.x, Math.min(bx, within.x + within.w - w));
    x = Math.max(bx + 6, Math.min(x, bx + w - 7)); // the tail stays on the bubble
    if (y > within.y) y = Math.max(y, within.y + h + 4);
  }
  const by = y - h - 4;
  box(s, bx, by, w, h, "#fff6e4", OUTLINE);
  hline(s, bx + 1, by + h - 2, w - 2, mix("#fff6e4", border, 0.35));
  s.rect(bx + 1, by + 1, 2, h - 3, border);
  for (let i = 0; i < 4; i += 1) {
    hline(s, x - 3 + i, by + h - 1 + i, 7 - i * 2, i === 3 ? OUTLINE : "#fff6e4");
    s.px(x - 4 + i, by + h - 1 + i, OUTLINE);
    s.px(x + 4 - i, by + h - 1 + i, OUTLINE);
  }
  lines.forEach((line, index) => text(s, line, bx + 5, by + 3 + index * 10, OUTLINE));
  return { x: bx, y: by, w, h: h + 4 };
}

export function paintTag(s, cx, y, label, color) {
  const tw = textWidth(label, "3x5");
  box(s, cx - Math.ceil(tw / 2) - 2, y, tw + 4, 8, "#16121f", null);
  hline(s, cx - Math.ceil(tw / 2) - 2, y + 7, tw + 4, color);
  text(s, label, cx - Math.ceil(tw / 2), y + 1, color, { font: "3x5" });
}

// The "!" that hangs over whoever has something waiting for the owner.
export function paintAlert(s, cx, y, t = 0) {
  const bob = Math.round(Math.sin(t * 5));
  box(s, cx - 4, y + bob, 9, 11, "#ffcf4d");
  s.rect(cx, y + 2 + bob, 1, 5, OUTLINE);
  s.px(cx, y + 8 + bob, OUTLINE);
}

// A window frame for the dialogue box and the map views.
export function paintPanel(s, x, y, w, h, { fill = "#16121f", border = "#f6e6c8", accent = null } = {}) {
  s.rect(x + 1, y + 1, w - 2, h - 2, fill);
  hline(s, x + 2, y, w - 4, border);
  hline(s, x + 2, y + h - 1, w - 4, border);
  vline(s, x, y + 2, h - 4, border);
  vline(s, x + w - 1, y + 2, h - 4, border);
  s.px(x + 1, y + 1, border);
  s.px(x + w - 2, y + 1, border);
  s.px(x + 1, y + h - 2, border);
  s.px(x + w - 2, y + h - 2, border);
  if (accent) hline(s, x + 3, y + 2, w - 6, accent);
}

// The small tools drawn beside a working robot: Rade's sparks, Toma's lens glint, Spasa's wrench sparks, Vida's
// staff glow, Sveta's motes. Overlays only; the bodies are the README's.
export function paintTool(s, actor, robot, t) {
  const left = Math.round(actor.x - robot.w / 2);
  const top = Math.round(actor.y - robot.h);
  const side = actor.flipX ? robot.w + 1 : -2;
  switch (actor.tool) {
    case "hammer":
      if (Math.floor(t * 2.5) % 2 === 0) paintFx(s, "spark", left + side + (actor.flipX ? 2 : -2), top + 12, t, "#ffcf4d");
      break;
    case "lens":
      if (Math.floor(t * 3) % 3 === 0) {
        s.px(left + (actor.flipX ? robot.w - 2 : 1), top + 3, "#ffffff");
        s.px(left + (actor.flipX ? robot.w - 3 : 2), top + 2, withAlpha("#6ff0dc", 0.8));
      }
      break;
    case "wrench":
      if (Math.floor(t * 4) % 2 === 0) paintFx(s, "spark", left + side, top + 14, t, "#F87171");
      break;
    case "staff":
      for (let i = 0; i < 3; i += 1) s.px(left + (actor.flipX ? robot.w - 2 : 1) + Math.round(Math.sin(t * 4 + i * 2) * 2), top + 6 + Math.round(Math.cos(t * 4 + i * 2) * 2), withAlpha("#a6ef5a", 0.8));
      break;
    case "motes":
      for (let i = 0; i < 4; i += 1) {
        const a = t * 1.5 + (i * Math.PI) / 2;
        s.px(Math.round(actor.x + Math.cos(a) * 11), Math.round(top + 10 + Math.sin(a) * 5), withAlpha("#fff1a8", 0.85));
      }
      break;
    default:
  }
}

// ---------------------------------------------------------------- the views drawn as maps (1 and 2), the HUD, the dialogue

// How much of the world the window shows, in the game's pixels. The page changes it to fit the window (world-screen.js).
export const VIEW = { w: 480, h: 270 };
export const STAGE_COLOR = { draft: "#d6bf98", approved: "#3d7bd9", verified: "#2DD4BF", done: "#4ADE80" };
export const STAGE_LABEL = { draft: "Draft", approved: "Approved", verified: "Verified", done: "Done" };

// The dialogue box. dlg: { speaker, color, portrait (rows) | null, robot, lines, page, typed (chars shown),
// options, choice, ask: { prompt, note, copied } | null, you: { rows, colors } | null }
export function paintDialogue(s, dlg, t = 0, thingIcon = null) {
  // Never wider than what's easy to read, and as high as the page needs.
  const w = Math.min(VIEW.w - 12, 500);
  const x = Math.floor((VIEW.w - w) / 2);
  const room = w - 58 - (dlg.you ? 34 : 0);
  const h = Math.max(70, 18 + 10 * Math.min(12, dlg.ask ? 0 : wrapText(dlg.lines?.[dlg.page] ?? "", "5x7", room).length));
  const y = VIEW.h - h - 6;
  paintPanel(s, x, y, w, h, { fill: "#16121f", border: "#f6e6c8" });
  // portrait
  box(s, x + 6, y + 8, 36, 36, "#2b2b36", dlg.color ?? "#f6e6c8");
  if (dlg.portrait && dlg.robot) {
    const robot = ROBOTS[dlg.robot];
    sprite(offsetSurface({ px: (px, py, c) => s.rect(x + 8 + px * 2, y + 10 + py * 2, 2, 2, c), rect: () => {} }, 0, 0), dlg.portrait, robot.colors, 0, 0);
  } else if (thingIcon) thingIcon(s, x + 8, y + 10);
  // name tag
  const name = dlg.speaker ?? "";
  const nw = textWidth(name) + 10;
  box(s, x + 4, y - 9, nw, 12, dlg.color ?? "#f6e6c8");
  text(s, name, x + 9, y - 7, OUTLINE);
  // the text, typed out
  const tx = x + 50;
  const maxWidth = room;
  if (dlg.ask) {
    text(s, dlg.ask.note, tx, y + 8, "#93a1b2", { maxWidth });
    box(s, tx - 2, y + 20, maxWidth + 4, 28, "#0f1419", "#6ff0dc");
    text(s, dlg.ask.prompt, tx + 2, y + 23, "#6ff0dc", { maxWidth: maxWidth - 6, maxLines: 2 });
    text(s, dlg.ask.copied ? "Copied. Paste it into Claude Code." : "Select it in the bar below the map and copy it.", tx, y + 54, dlg.ask.copied ? "#4ADE80" : "#ffcf4d", { maxWidth });
    text(s, "SPACE CLOSE", x + w - 8 - textWidth("SPACE CLOSE", "3x5"), y + h - 10, "#93a1b2", { font: "3x5" });
  } else {
    const page = dlg.lines[dlg.page] ?? "";
    const shown = page.slice(0, dlg.typed ?? page.length);
    text(s, shown, tx, y + 8, INK, { maxWidth, maxLines: 12, lineHeight: 10 });
    const more = dlg.page < dlg.lines.length - 1;
    const done = (dlg.typed ?? page.length) >= page.length;
    if (done && more && Math.floor(t * 3) % 2) for (let i = 0; i < 4; i += 1) hline(s, x + w - 14 + i, y + h - 12 + i, 7 - i * 2, "#fff1a8");
    if (done && !more && dlg.options?.length) {
      const ow = Math.max(...dlg.options.map((o) => textWidth(o.label))) + 22;
      const oh = dlg.options.length * 11 + 8;
      const ox = x + w - ow;
      const oy = y - oh - 4;
      paintPanel(s, ox, oy, ow, oh, { fill: "#16121f", border: dlg.color ?? "#f6e6c8" });
      dlg.options.forEach((option, index) => {
        const sel = index === dlg.choice;
        if (sel) for (let i = 0; i < 4; i += 1) vline(s, ox + 6 + i, oy + 6 + index * 11 + i, 7 - i * 2, "#fff1a8");
        text(s, option.label, ox + 14, oy + 5 + index * 11, sel ? "#fff1a8" : INK);
      });
    }
  }
  if (dlg.you) {
    const px = x + w - 38;
    box(s, px, y + 8, 30, 30, "#2b2b36", "#6b7079");
    sprite(s, dlg.you.rows, dlg.you.colors, px + 3, y + 11);
    text(s, "YOU", px + 9, y + 41, "#93a1b2", { font: "3x5" });
  }
}
