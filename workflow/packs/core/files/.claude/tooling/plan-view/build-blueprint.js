// Loxper city: the big build. The blueprint format (docs/plan/blueprint.json), checking it, drawing it as pixel art,
// cutting it into one piece per task, and painting it: on the pedestal, as a loose piece, on blue paper.
// Pure: no DOM, no network, the same input always gives the same picture. Nothing here throws on a broken blueprint.
//
// How a blueprint works: parts lie on top of each other in assembly order (the first goes in first, later ones cover
// it), and every part is a list of shapes. Coordinates are pixels from the top left; the build stands on the bottom
// edge. BLUEPRINT_GUIDE at the end of this file explains the whole format to whoever draws one.

import { OUTLINE, createRandom, gridSurface, hashString, noise, parseColor, text, textWidth, wrapText } from "./world-art.js";
import { BIOME_NAMES } from "./city-kit.js";

export const BUILD_LIMITS = { minW: 96, maxW: 224, minH: 72, maxH: 144, parts: 40, shapes: 240, points: 160, repeat: 64, depth: 4, instances: 6000, area: 9_000_000 };
export const SHAPE_TYPES = ["rect", "ellipse", "poly", "line", "ring", "arc", "pixels", "text", "group"];
export const SHADES = ["flat", "lit", "round", "metal", "glass"];
export const TEXTURES = ["bricks", "stones", "planks", "boards", "shingles", "scales", "plates", "ribs", "slats", "stripes", "checks", "leaves", "thatch", "coil", "net"];

// ---------------------------------------------------------------- colours, packed as gridSurface keeps them (R lowest)

const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const packHex = (color) => pack(...parseColor(color));
const INK_LINE = packHex(OUTLINE);
const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function mixPacked(a, b, amount) {
  const keep = 1 - amount;
  return pack(
    clampByte((a & 255) * keep + (b & 255) * amount),
    clampByte(((a >>> 8) & 255) * keep + ((b >>> 8) & 255) * amount),
    clampByte(((a >>> 16) & 255) * keep + ((b >>> 16) & 255) * amount),
    a >>> 24,
  );
}

// How far a step goes: lighter steps lift the colour, then warm it; darker ones sink it towards the shadow colour of its
// own family (reds to wine, greens to deep teal, blues to indigo). That shift is what makes flat colours look painted.
const DARKER = [0, 0.27, 0.48, 0.66, 0.8];
const LIGHTER = [0, 0.2, 0.44, 0.7, 0.88];
const along = (table, step) => {
  const at = Math.min(table.length - 1, Math.abs(step));
  const low = Math.floor(at);
  return low === at ? table[low] : table[low] + (table[low + 1] - table[low]) * (at - low);
};
const toneCache = new Map();
function tone(color, step) {
  if (!step) return color;
  const key = color * 64 + Math.round(step * 4) + 32;
  let out = toneCache.get(key);
  if (out !== undefined) return out;
  const r = color & 255;
  const g = (color >>> 8) & 255;
  const b = (color >>> 16) & 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const grey = max - min < 34;
  const cool = !grey && b >= r && b >= g * 0.92;
  if (step > 0) {
    const lift = 1 + 0.09 * Math.min(2, step);
    const lifted = pack(clampByte(r * lift + 4 * step), clampByte(g * lift + 4 * step), clampByte(b * lift + 4 * step));
    out = mixPacked(lifted, cool ? 0xfffff4e0 : grey ? 0xfff6fcff : 0xffc8f2ff, along(LIGHTER, step));
  } else {
    let to = 0xff4a1c1e; // indigo: greys and blues
    if (!grey && !cool) {
      if (g > r && g >= b) to = 0xff4c2c0c; // greens
      else if (r >= g && b > g) to = 0xff481034; // pinks
      else to = max - min < 80 ? 0xff381840 : 0xff2c1046; // creams; reds, oranges, yellows
    }
    out = mixPacked(color, to, along(DARKER, step));
  }
  if (toneCache.size > 20000) toneCache.clear();
  toneCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- checking a blueprint

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const NAMED_TONE = /^(#?[a-z0-9_]+?)([+-][1-4])?$/i;
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const words = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const slug = (value) => words(value, 40).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const COMMON_KEYS = ["type", "color", "color2", "shade", "axis", "texture", "grain", "outline", "light", "cut", "clip", "tone", "dither", "repeat", "mirror", "note"];
const KEYS = {
  rect: ["x", "y", "w", "h", "r", "rotate"],
  ellipse: ["cx", "cy", "rx", "ry", "r", "rotate"],
  poly: ["points", "smooth", "rotate"],
  line: ["points", "width", "smooth", "cap", "x1", "y1", "x2", "y2"],
  ring: ["cx", "cy", "rx", "ry", "r", "width", "rotate"],
  arc: ["cx", "cy", "rx", "ry", "r", "from", "to", "width", "fill"],
  pixels: ["x", "y", "rows", "colors"],
  text: ["x", "y", "text", "font"],
  group: ["shapes", "x", "y"],
};
const ALIASES = { circle: "ellipse", oval: "ellipse", polygon: "poly", polyline: "line", path: "poly", rectangle: "rect", sprite: "pixels", dome: "arc" };

const checked = new WeakSet(); // blueprints that came out of validateBlueprint

// value: the blueprint, or its JSON text. ok: nothing is wrong. blueprint: what can be drawn of it even when something
// is wrong (the broken shapes left out), or null. warnings: it draws, but it probably isn't what was meant.
export function validateBlueprint(value) {
  const errors = [];
  const warnings = [];
  const fail = (message) => void (errors.length < 60 && errors.push(message));
  const warn = (message) => void (warnings.length < 60 && warnings.push(message));
  let blueprint = null;
  try {
    blueprint = normalize(value, fail, warn);
  } catch (error) {
    fail(`The blueprint can't be read: ${error?.message ?? error}`);
  }
  if (blueprint) checked.add(blueprint);
  return { ok: errors.length === 0 && blueprint !== null, errors, warnings, blueprint };
}

function normalize(value, fail, warn) {
  if (typeof value === "string") {
    if (value.length > 2_000_000) return fail("The file is over 2 MB: a blueprint is a few hundred lines."), null;
    try {
      value = JSON.parse(value);
    } catch (error) {
      return fail(`Not valid JSON: ${error.message}`), null;
    }
  }
  if (!isObject(value)) return fail("The blueprint must be a JSON object: { version, name, what, size, palette, parts }."), null;
  if (value.version !== undefined && value.version !== 1) fail(`version: must be 1, not ${JSON.stringify(value.version)?.slice(0, 20)}`);
  const out = { version: 1, name: words(value.name, 48), what: words(value.what, 160) };
  if (!out.name) {
    fail('name: give the build a name, like "The Night Courier"');
    out.name = "The Build";
  }
  if (!out.what) fail('what: say plainly what it is, like "a delivery van"');
  if (words(value.why, 400)) out.why = words(value.why, 400);
  if (value.scene !== undefined && value.scene !== null) {
    if (BIOME_NAMES.includes(value.scene)) out.scene = value.scene;
    else fail(`scene: "${words(String(value.scene), 20)}" is not one of ${BIOME_NAMES.join(", ")}`);
  }
  if (words(value.kind, 32)) out.kind = words(value.kind, 32);

  const L = BUILD_LIMITS;
  let [w, h] = Array.isArray(value.size) ? value.size.map((n) => Math.round(Number(n))) : [];
  if (!(w >= L.minW && w <= L.maxW) || !(h >= L.minH && h <= L.maxH)) {
    fail(`size: must be [width, height] with width ${L.minW}-${L.maxW} and height ${L.minH}-${L.maxH}`);
    w = Math.min(L.maxW, Math.max(L.minW, w || 192));
    h = Math.min(L.maxH, Math.max(L.minH, h || 128));
  }
  out.size = [w, h];

  out.palette = {};
  if (value.palette !== undefined && !isObject(value.palette)) fail('palette: must be an object of names and colours, like { "body": "#c8402e" }');
  else {
    for (const [name, color] of Object.entries(value.palette ?? {}).slice(0, 80)) {
      if (!/^[a-z][a-z0-9_]*$/i.test(name)) fail(`palette: "${name.slice(0, 30)}" is not a usable name (letters, digits and _ only)`);
      else if (typeof color !== "string" || !HEX.test(color)) fail(`palette.${name}: must be a colour like "#c8402e"`);
      else out.palette[name] = color.toLowerCase();
    }
  }

  if (!Array.isArray(value.parts) || !value.parts.length) return fail("parts: a list of parts in assembly order, 8 to 16 of them"), null;
  if (value.parts.length > L.parts) fail(`parts: ${value.parts.length} is too many (at most ${L.parts})`);
  const budget = { instances: 0, area: 0, told: false, w, h };
  const seen = new Map();
  out.parts = [];
  value.parts.slice(0, L.parts).forEach((raw, index) => {
    const at = `parts[${index}]`;
    if (!isObject(raw)) return fail(`${at}: must be an object { id, name, shapes }`);
    let id = slug(raw.id ?? raw.name);
    if (!id) {
      fail(`${at}: needs an id and a name`);
      id = `part-${index + 1}`;
    }
    if (seen.has(id)) {
      fail(`${at}.id: "${id}" is already used by parts[${seen.get(id)}]`);
      id = `${id}-${index + 1}`;
    }
    seen.set(id, index);
    const part = { id, name: words(raw.name, 40) || id };
    if (raw.milestone !== undefined && raw.milestone !== null) {
      const milestone = words(String(raw.milestone), 12).toUpperCase();
      if (/^M\d+$/.test(milestone)) part.milestone = milestone;
      else fail(`${at}.milestone: must be a milestone ID like "M01", not "${milestone}"`);
    }
    if (raw.outline === true) part.outline = true;
    if (!Array.isArray(raw.shapes) || !raw.shapes.length) {
      fail(`${at}.shapes: "${part.name}" has no shapes`);
      return;
    }
    if (raw.shapes.length > L.shapes) fail(`${at}.shapes: ${raw.shapes.length} is too many (at most ${L.shapes}; use repeat)`);
    part.shapes = [];
    raw.shapes.slice(0, L.shapes).forEach((shape, k) => {
      const clean = cleanShape(shape, `${at}.shapes[${k}]`, out.palette, budget, 1, 1, fail, warn);
      if (clean) part.shapes.push(clean);
    });
    if (part.shapes.length) out.parts.push(part);
  });
  if (!out.parts.length) return fail("parts: nothing here can be drawn"), null;

  // Draw it once: only the picture shows an empty part, a floating build or a part nobody will ever see.
  checked.add(out);
  const raster = rasterize(out);
  const top = topLayers(raster);
  let bottom = 0;
  let left = w;
  let right = 0;
  let ceiling = h;
  for (let i = 0; i < top.length; i += 1) {
    if (top[i] < 0) continue;
    const y = Math.floor(i / w);
    const x = i - y * w;
    if (y > bottom) bottom = y;
    if (y < ceiling) ceiling = y;
    if (x < left) left = x;
    if (x > right) right = x;
  }
  raster.layers.forEach((layer) => {
    const name = `parts "${layer.id}"`;
    if (layer.count === 0) fail(`${name}: draws nothing inside the picture (is it off the edge, or cut away?)`);
    else {
      let visible = 0;
      for (let i = 0; i < top.length; i += 1) if (top[i] === layer.partIndex) visible += 1;
      if (visible < Math.min(12, layer.count * 0.04)) warn(`${name}: later parts cover all of it, so nobody sees it in the finished build. Move it or leave a gap over it.`);
    }
  });
  const kept = raster.layers.filter((layer) => layer.count > 0).map((layer) => out.parts[layer.partIndex]);
  if (!kept.length) return null;
  if (kept.length < out.parts.length) {
    checked.delete(out);
    rasters.delete(out);
    out.parts = kept;
  }
  if (bottom < h - 3) warn(`The build floats: its lowest pixel is at y ${bottom}, the ground is at ${h - 1}.`);
  if (right - left < w * 0.6 && bottom - ceiling < h * 0.6) warn(`The build is small in its picture (${right - left + 1}×${bottom - ceiling + 1} of ${w}×${h}): draw it bigger or make size smaller.`);
  if (out.parts.length < 6) warn(`Only ${out.parts.length} part${out.parts.length === 1 ? "" : "s"}: 8 to 16 make a build people enjoy putting together.`);
  return out;
}

function cleanShape(raw, at, palette, budget, copies, depth, fail, warn) {
  if (!isObject(raw)) return fail(`${at}: must be an object like { "type": "rect", "x": 10, "y": 20, "w": 30, "h": 8, "color": "body" }`), null;
  let type = typeof raw.type === "string" ? raw.type.toLowerCase() : "";
  type = ALIASES[type] ?? type;
  if (!SHAPE_TYPES.includes(type)) return fail(`${at}.type: "${words(String(raw.type), 20)}" is not one of ${SHAPE_TYPES.join(", ")}`), null;
  const unknown = Object.keys(raw).filter((key) => !COMMON_KEYS.includes(key) && !KEYS[type].includes(key));
  if (unknown.length) warn(`${at}: "${unknown.slice(0, 4).join('", "')}" does nothing on a ${type}`);
  const out = { type };
  let bad = false;
  const problem = (message) => {
    fail(`${at}${message}`);
    bad = true;
  };
  const number = (key, { min = -400, max = 600, fallback } = {}) => {
    const v = raw[key];
    if (v === undefined || v === null) {
      if (fallback === undefined) problem(`.${key}: a ${type} needs ${key}`);
      return fallback;
    }
    if (typeof v !== "number" || !Number.isFinite(v)) return problem(`.${key}: must be a number, not ${JSON.stringify(v)?.slice(0, 24)}`), fallback;
    if (v < min || v > max) return problem(`.${key}: ${v} is out of range (${min} to ${max})`), fallback;
    return v;
  };
  const optional = (key, range) => {
    if (raw[key] !== undefined && raw[key] !== null) out[key] = number(key, { ...range, fallback: 0 });
  };
  const color = (key, required) => {
    const v = raw[key];
    if (v === undefined || v === null) {
      if (required) problem(`.${key}: needs a colour (a palette name or "#rrggbb")`);
      return;
    }
    if (!resolveColor(v, palette)) problem(`.${key}: "${words(String(v), 24)}" is not in the palette${Object.keys(palette).length ? ` (${Object.keys(palette).slice(0, 14).join(", ")})` : ""} and not a colour like "#c8402e"`);
    else out[key] = v;
  };
  const points = (min) => {
    let list = raw.points;
    if (type === "line" && list === undefined && raw.x1 !== undefined) list = [[raw.x1, raw.y1], [raw.x2, raw.y2]];
    if (!Array.isArray(list) || list.length < min) return problem(`.points: a ${type} needs at least ${min} points, like [[10, 20], [30, 20], [20, 8]]`);
    if (list.length > BUILD_LIMITS.points) return problem(`.points: ${list.length} is too many (at most ${BUILD_LIMITS.points})`);
    const clean = [];
    for (const [k, p] of list.entries()) {
      if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || typeof p[0] !== "number" || typeof p[1] !== "number") return problem(`.points[${k}]: must be [x, y]`);
      if (Math.abs(p[0]) > 600 || Math.abs(p[1]) > 600) return problem(`.points[${k}]: [${p[0]}, ${p[1]}] is far outside the picture`);
      clean.push(p[2] ? [p[0], p[1], 1] : [p[0], p[1]]);
    }
    out.points = clean;
    if (raw.smooth) out.smooth = true;
  };
  const radii = () => {
    out.cx = number("cx");
    out.cy = number("cy");
    const r = raw.r !== undefined ? number("r", { min: 0.5, max: 300, fallback: 1 }) : undefined;
    out.rx = raw.rx !== undefined || r === undefined ? number("rx", { min: 0.5, max: 300 }) : r;
    out.ry = raw.ry !== undefined ? number("ry", { min: 0.5, max: 300 }) : (r ?? out.rx);
  };

  if (type === "rect") {
    out.x = number("x");
    out.y = number("y");
    out.w = number("w", { min: 1 });
    out.h = number("h", { min: 1 });
    if (raw.r !== undefined) {
      if (Array.isArray(raw.r) && raw.r.length === 4 && raw.r.every((n) => typeof n === "number" && n >= 0 && n <= 200)) out.r = [...raw.r];
      else if (typeof raw.r === "number" && raw.r >= 0 && raw.r <= 200) out.r = raw.r;
      else problem(".r: a corner radius, or four of them [top left, top right, bottom right, bottom left]");
    }
  } else if (type === "ellipse") radii();
  else if (type === "poly") points(3);
  else if (type === "line") {
    points(2);
    out.width = number("width", { min: 1, max: 60, fallback: 1 });
    if (raw.cap === "flat") out.cap = "flat";
    else if (raw.cap !== undefined && raw.cap !== "round") problem('.cap: "round" or "flat"');
  } else if (type === "ring") {
    radii();
    out.width = number("width", { min: 1, max: 200, fallback: 2 });
  } else if (type === "arc") {
    radii();
    out.from = number("from", { min: -720, max: 720 });
    out.to = number("to", { min: -720, max: 720 });
    if (raw.fill) out.fill = true;
    else out.width = number("width", { min: 1, max: 200, fallback: 1 });
  } else if (type === "pixels") {
    out.x = number("x");
    out.y = number("y");
    if (!Array.isArray(raw.rows) || !raw.rows.length || !raw.rows.every((row) => typeof row === "string")) problem('.rows: a list of strings, "." is empty, like [".rr.", "rrrr"]');
    else if (raw.rows.length > 160 || raw.rows.some((row) => row.length > 240)) problem(".rows: bigger than the picture");
    else if (!isObject(raw.colors)) problem('.colors: which colour each letter is, like { "r": "body" }');
    else {
      out.rows = [...raw.rows];
      out.colors = {};
      for (const ch of new Set(raw.rows.join("").replace(/[. ]/g, ""))) {
        if (resolveColor(raw.colors[ch], palette)) out.colors[ch] = raw.colors[ch];
        else problem(`.colors: "${ch}" has no colour`);
      }
    }
  } else if (type === "text") {
    out.x = number("x");
    out.y = number("y");
    out.text = words(String(raw.text ?? ""), 40);
    if (!out.text) problem(".text: what does it say?");
    if (raw.font === "5x7") out.font = "5x7";
  } else if (type === "group") {
    if (raw.x !== undefined) out.x = number("x", { fallback: 0 });
    if (raw.y !== undefined) out.y = number("y", { fallback: 0 });
  }
  optional("rotate", { min: -720, max: 720 });
  if (out.rotate !== undefined && !KEYS[type].includes("rotate")) delete out.rotate;

  if (raw.cut) out.cut = true;
  if (raw.clip) out.clip = true;
  if (raw.light) out.light = true;
  if (raw.dither) out.dither = true;
  if (raw.tone !== undefined) out.tone = number("tone", { min: -4, max: 4, fallback: 0 });
  if (type !== "pixels" && type !== "group") color("color", !out.cut && out.tone === undefined);
  color("color2", false);
  if (raw.shade !== undefined) {
    if (SHADES.includes(raw.shade)) out.shade = raw.shade;
    else problem(`.shade: "${words(String(raw.shade), 20)}" is not one of ${SHADES.join(", ")}`);
  }
  if (raw.axis !== undefined) {
    if (["x", "y", "ball"].includes(raw.axis)) out.axis = raw.axis;
    else problem('.axis: "x" (lies flat), "y" (stands up) or "ball"');
  }
  if (raw.texture !== undefined && raw.texture !== null) {
    if (TEXTURES.includes(raw.texture)) out.texture = raw.texture;
    else problem(`.texture: "${words(String(raw.texture), 20)}" is not one of ${TEXTURES.join(", ")}`);
  }
  if (raw.grain !== undefined) out.grain = Math.round(number("grain", { min: 2, max: 64, fallback: 4 }));
  if (raw.outline !== undefined) {
    if (typeof raw.outline === "boolean" || raw.outline === "soft") out.outline = raw.outline;
    else if (resolveColor(raw.outline, palette)) out.outline = raw.outline;
    else problem('.outline: true, false, "soft" (a dark tone of its own colour) or a colour');
  }
  if (raw.mirror !== undefined && raw.mirror !== null) out.mirror = number("mirror", { fallback: 0 });
  let count = 1;
  if (raw.repeat !== undefined && raw.repeat !== null) {
    const { dx = 0, dy = 0, count: times } = isObject(raw.repeat) ? raw.repeat : {};
    if (![dx, dy].every((n) => typeof n === "number" && Math.abs(n) <= 300) || !Number.isInteger(times) || times < 1 || times > BUILD_LIMITS.repeat) problem(`.repeat: must be { "dx": 12, "dy": 0, "count": 4 } with count 1 to ${BUILD_LIMITS.repeat}`);
    else {
      out.repeat = { dx, dy, count: times };
      count = times;
    }
  }
  if (out.mirror !== undefined) count *= 2;
  if (bad) return null;

  const total = copies * count;
  if (type === "group") {
    if (depth >= BUILD_LIMITS.depth) return fail(`${at}: groups inside groups go at most ${BUILD_LIMITS.depth - 1} deep`), null;
    if (!Array.isArray(raw.shapes) || !raw.shapes.length || raw.shapes.length > BUILD_LIMITS.shapes) return fail(`${at}.shapes: a group needs a list of shapes (at most ${BUILD_LIMITS.shapes})`), null;
    out.shapes = raw.shapes.map((shape, k) => cleanShape(shape, `${at}.shapes[${k}]`, palette, budget, total, depth + 1, fail, warn)).filter(Boolean);
    if (!out.shapes.length) return null;
  }
  // A hostile or careless file must not hang the page: count what drawing it would cost.
  const size = extent(out, budget.w, budget.h);
  budget.instances += total;
  budget.area += total * size;
  if (budget.instances > BUILD_LIMITS.instances || budget.area > BUILD_LIMITS.area) {
    if (!budget.told) fail(`${at}: too much to draw from here on (fewer repeats, or fewer big shapes)`);
    budget.told = true;
    return null;
  }
  return out;
}

// Roughly how many pixels one copy of a shape touches.
function extent(shape, w, h) {
  const whole = w * h;
  if (shape.type === "group") return shape.outline ? whole : 16;
  if (shape.type === "rect") return Math.min(whole, shape.w * shape.h) + 16;
  if (shape.type === "pixels") return Math.min(whole, shape.rows.length * shape.rows[0].length) + 16;
  if (shape.type === "text") return shape.text.length * 48;
  if (shape.points) {
    const xs = shape.points.map((p) => p[0]);
    const ys = shape.points.map((p) => p[1]);
    const box = Math.min(w, Math.max(...xs) - Math.min(...xs) + 4) * Math.min(h, Math.max(...ys) - Math.min(...ys) + 4);
    return box + (shape.type === "line" ? shape.points.length * (shape.smooth ? 8 : 1) * (shape.width + 8) ** 2 : shape.points.length * 8);
  }
  return Math.min(whole, 4 * shape.rx * shape.ry) + 16;
}

// "body", "body-1", "#c8402e", "#c8402e+2" → packed, or 0 when it isn't a colour.
function resolveColor(value, palette) {
  if (typeof value !== "string") return 0;
  const match = NAMED_TONE.exec(value);
  if (!match) return 0;
  const hex = match[1].startsWith("#") ? match[1] : Object.hasOwn(palette, match[1]) ? palette[match[1]] : null;
  if (!hex || !HEX.test(hex)) return 0;
  return tone(packHex(hex), match[2] ? Number(match[2]) : 0);
}

// A blueprint nobody checked yet is checked once and remembered: drawing it every frame must not check it every frame.
const cleaned = new WeakMap();
function ready(blueprint) {
  if (!isObject(blueprint)) return typeof blueprint === "string" ? validateBlueprint(blueprint).blueprint : null;
  if (checked.has(blueprint)) return blueprint;
  if (!cleaned.has(blueprint)) cleaned.set(blueprint, validateBlueprint(blueprint).blueprint);
  return cleaned.get(blueprint);
}

// ---------------------------------------------------------------- drawing: every shape becomes a mask, then gets its light

const RAD = Math.PI / 180;
const NO_MOVE = { sx: 1, tx: 0, ty: 0 };

// A curve through the points (a third number in a point keeps it a sharp corner).
function smoothPoints(points, closed) {
  const n = points.length;
  if (n < 3) return points;
  const out = [];
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const reach = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(2, Math.min(16, Math.ceil(reach / 3)));
    const slope = (a, b, sharp) => {
      if (sharp) return [p2[0] - p1[0], p2[1] - p1[1]];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      return [(dx / len) * reach, (dy / len) * reach];
    };
    const m1 = slope(p0, p2, p1[2] || (!closed && i === 0));
    const m2 = slope(p1, p3, p2[2] || (!closed && i === last - 1));
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const a = 2 * t3 - 3 * t2 + 1;
      const b = t3 - 2 * t2 + t;
      const c = -2 * t3 + 3 * t2;
      const d = t3 - t2;
      out.push([a * p1[0] + b * m1[0] + c * p2[0] + d * m2[0], a * p1[1] + b * m1[1] + c * p2[1] + d * m2[1]]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

const spin = (points, angle, cx, cy) => {
  const cos = Math.cos(angle * RAD);
  const sin = Math.sin(angle * RAD);
  return points.map(([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos]);
};

// One copy of a shape as a mask over a box that is clipped to the picture (plus one pixel, so its edge stays an edge).
// normal(x, y) → [nx, ny] says which way the surface faces there, for shapes that know (balls, tubes, tyres).
function maskOf(shape, move, W, H) {
  const X = (x) => move.sx * x + move.tx;
  const Y = (y) => y + move.ty;
  const { type } = shape;
  let box;
  let inside = null;
  let points = null;
  let normal = null;

  if (type === "rect") {
    if (shape.rotate) {
      const { x, y, w, h } = shape;
      points = spin([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], shape.rotate, x + w / 2, y + h / 2).map(([px, py]) => [X(px), Y(py)]);
    } else {
      const x = move.sx < 0 ? X(shape.x + shape.w) : X(shape.x);
      const y = Y(shape.y);
      const { w, h } = shape;
      box = [x, y, x + w, y + h];
      const most = Math.min(w, h) / 2;
      let r = Array.isArray(shape.r) ? shape.r : Array(4).fill(shape.r ?? 0);
      if (move.sx < 0) r = [r[1], r[0], r[3], r[2]];
      r = r.map((v) => Math.min(v, Array.isArray(shape.r) ? Math.min(w, h) : most));
      if (r.some((v) => v > 0)) {
        inside = (px, py) => {
          const left = px - x;
          const right = x + w - px;
          const up = py - y;
          const down = y + h - py;
          const corner = up < down ? (left < right ? r[0] : r[1]) : left < right ? r[3] : r[2];
          const dx = corner - Math.min(left, right);
          const dy = corner - Math.min(up, down);
          return dx <= 0 || dy <= 0 || dx * dx + dy * dy <= corner * corner;
        };
      } else inside = () => true;
    }
  } else if (type === "ellipse" || type === "ring" || type === "arc") {
    const cx = X(shape.cx);
    const cy = Y(shape.cy);
    const { rx, ry } = shape;
    const turn = (shape.rotate ?? 0) * move.sx * RAD;
    const cos = Math.cos(-turn);
    const sin = Math.sin(-turn);
    const reach = turn ? Math.max(rx, ry) : 0;
    box = [cx - (reach || rx), cy - (reach || ry), cx + (reach || rx), cy + (reach || ry)];
    const band = type === "ellipse" || shape.fill ? 0 : shape.width;
    const ix = rx - band;
    const iy = ry - band;
    let from = 0;
    let sweep = 360;
    if (type === "arc") {
      from = shape.from;
      sweep = shape.to - shape.from;
      if (sweep < 0) sweep += 360 * Math.ceil(-sweep / 360);
      if (sweep === 0) sweep = 360;
      if (move.sx < 0) from = 180 - from - sweep;
      from = ((from % 360) + 360) % 360;
    }
    const local = (px, py) => {
      const dx = px - cx;
      const dy = py - cy;
      return turn ? [dx * cos - dy * sin, dx * sin + dy * cos] : [dx, dy];
    };
    inside = (px, py) => {
      const [dx, dy] = local(px, py);
      if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1.0001) return false;
      if (band && ix > 0 && iy > 0 && (dx * dx) / (ix * ix) + (dy * dy) / (iy * iy) <= 1.0001) return false;
      if (sweep < 360) {
        const angle = (Math.atan2(dy / ry, dx / rx) / RAD - from + 720) % 360;
        if (angle > sweep) return false;
      }
      return true;
    };
    normal = (px, py) => {
      const [dx, dy] = local(px, py);
      let nx = dx / rx;
      let ny = dy / ry;
      if (band) {
        const len = Math.hypot(nx, ny) || 1;
        const middle = 1 - band / (rx + ry);
        const across = Math.max(-1, Math.min(1, (len - middle) / (band / (rx + ry) || 1)));
        nx = (nx / len) * across;
        ny = (ny / len) * across;
      }
      return turn ? [nx * cos + ny * sin, -nx * sin + ny * cos] : [nx, ny];
    };
  } else if (type === "poly") {
    let list = shape.points;
    if (shape.rotate) {
      const xs = list.map((p) => p[0]);
      const ys = list.map((p) => p[1]);
      const turned = spin(list, shape.rotate, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
      list = turned.map((p, k) => [...p, list[k][2] ?? 0]);
    }
    if (shape.smooth) list = smoothPoints(list, true);
    points = list.map(([x, y]) => [X(x), Y(y)]);
  } else if (type === "line") return strokeMask(shape, X, Y, W, H);
  else if (type === "pixels" || type === "text") return stampMask(shape, move, W, H);

  if (points) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const x0 = Math.max(-1, Math.floor(box[0]));
  const y0 = Math.max(-1, Math.floor(box[1]));
  const x1 = Math.min(W, Math.ceil(box[2]) - 1);
  const y1 = Math.min(H, Math.ceil(box[3]) - 1);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  if (w <= 0 || h <= 0) return null;
  const mask = new Uint8Array(w * h);
  if (points) {
    // Fill between the crossings of each pixel row's middle.
    for (let y = 0; y < h; y += 1) {
      const middle = y0 + y + 0.5;
      const hits = [];
      for (let k = 0; k < points.length; k += 1) {
        const [ax, ay] = points[k];
        const [bx, by] = points[(k + 1) % points.length];
        if (ay <= middle !== by <= middle) hits.push(ax + ((middle - ay) / (by - ay)) * (bx - ax));
      }
      hits.sort((a, b) => a - b);
      for (let k = 0; k + 1 < hits.length; k += 2) {
        const from = Math.max(0, Math.ceil(hits[k] - 0.5) - x0);
        const to = Math.min(w - 1, Math.ceil(hits[k + 1] - 0.5) - 1 - x0);
        for (let x = from; x <= to; x += 1) mask[y * w + x] = 1;
      }
    }
  } else {
    // Rects may sit on half pixels after a mirror: ask about the pixel's middle.
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const px = x0 + x + 0.5;
      const py = y0 + y + 0.5;
      if (px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3] && inside(px, py)) mask[y * w + x] = 1;
    }
  }
  return { x: x0, y: y0, w, h, mask, normal, flat: box[2] - box[0] >= box[3] - box[1], box };
}

// A line of some width with round ends (or flat ones: cap). One pixel wide: a clean staircase, never a double step.
function strokeMask(shape, X, Y, W, H) {
  const { width } = shape;
  const shift = width % 2 === 1 ? 0.5 : 0;
  const path = (shape.smooth ? smoothPoints(shape.points, false) : shape.points).map(([x, y]) => [X(x + 0) + shift, Y(y) + shift]);
  const reach = width / 2;
  const xs = path.map((p) => p[0]);
  const ys = path.map((p) => p[1]);
  const box = [Math.min(...xs) - reach, Math.min(...ys) - reach, Math.max(...xs) + reach, Math.max(...ys) + reach];
  const x0 = Math.max(-1, Math.floor(box[0]));
  const y0 = Math.max(-1, Math.floor(box[1]));
  const w = Math.min(W, Math.ceil(box[2])) - x0 + 1;
  const h = Math.min(H, Math.ceil(box[3])) - y0 + 1;
  if (w <= 0 || h <= 0) return null;
  const mask = new Uint8Array(w * h);
  const normals = new Float32Array(w * h * 2);
  if (width < 2) {
    for (let k = 0; k + 1 < path.length; k += 1) {
      let ax = Math.floor(path[k][0]);
      let ay = Math.floor(path[k][1]);
      const bx = Math.floor(path[k + 1][0]);
      const by = Math.floor(path[k + 1][1]);
      const dx = Math.abs(bx - ax);
      const dy = -Math.abs(by - ay);
      let error = dx + dy;
      for (let guard = 0; guard < 2000; guard += 1) {
        const px = ax - x0;
        const py = ay - y0;
        if (px >= 0 && py >= 0 && px < w && py < h) mask[py * w + px] = 1;
        if (ax === bx && ay === by) break;
        const twice = 2 * error;
        if (twice >= dy) {
          error += dy;
          ax += ax < bx ? 1 : -1;
        }
        if (twice <= dx) {
          error += dx;
          ay += ay < by ? 1 : -1;
        }
      }
    }
  } else {
    const nearest = new Float32Array(w * h).fill(reach - 0.01);
    for (let k = 0; k + 1 < path.length; k += 1) {
      const [ax, ay] = path[k];
      const [bx, by] = path[k + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const long = dx * dx + dy * dy || 1;
      const fromX = Math.max(0, Math.floor(Math.min(ax, bx) - reach) - x0);
      const toX = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + reach) - x0);
      const fromY = Math.max(0, Math.floor(Math.min(ay, by) - reach) - y0);
      const toY = Math.min(h - 1, Math.ceil(Math.max(ay, by) + reach) - y0);
      for (let y = fromY; y <= toY; y += 1) for (let x = fromX; x <= toX; x += 1) {
        const px = x0 + x + 0.5;
        const py = y0 + y + 0.5;
        const along = ((px - ax) * dx + (py - ay) * dy) / long;
        if (shape.cap === "flat" && ((k === 0 && along < 0) || (k === path.length - 2 && along > 1))) continue;
        const t = Math.max(0, Math.min(1, along));
        const ox = px - ax - dx * t;
        const oy = py - ay - dy * t;
        const far = Math.hypot(ox, oy);
        const i = y * w + x;
        if (far >= nearest[i]) continue;
        nearest[i] = far;
        mask[i] = 1;
        normals[i * 2] = ox / reach;
        normals[i * 2 + 1] = oy / reach;
      }
    }
  }
  const normal = (px, py) => {
    const i = (Math.floor(py) - y0) * w + Math.floor(px) - x0;
    return [normals[i * 2], normals[i * 2 + 1]];
  };
  return { x: x0, y: y0, w, h, mask, normal, stroke: true, flat: box[2] - box[0] >= box[3] - box[1], box };
}

// Pixels and lettering: placed as they are. Lettering is moved by a mirror but never written backwards.
const letterCache = new Map();
function stampMask(shape, move, W, H) {
  let rows;
  if (shape.type === "text") {
    const font = shape.font ?? "3x5";
    const key = `${font}:${shape.text}`;
    rows = letterCache.get(key);
    if (!rows) {
      const wide = textWidth(shape.text, font);
      const grid = Array.from({ length: font === "5x7" ? 10 : 5 }, () => Array(wide).fill("."));
      text({ px: (x, y) => grid[y]?.[x] && (grid[y][x] = "#"), rect: () => {} }, shape.text, 0, 0, "#ffffff", { font });
      rows = grid.map((row) => row.join(""));
      while (rows.length > 1 && !rows.at(-1).includes("#")) rows.pop();
      if (letterCache.size > 200) letterCache.clear();
      letterCache.set(key, rows);
    }
  } else rows = shape.rows;
  const wide = Math.max(...rows.map((row) => row.length));
  const x = Math.floor(move.sx < 0 ? move.tx - shape.x - wide : shape.x + move.tx);
  const y = Math.floor(shape.y + move.ty);
  const x0 = Math.max(-1, x);
  const y0 = Math.max(-1, y);
  const w = Math.min(W, x + wide - 1) - x0 + 1;
  const h = Math.min(H, y + rows.length - 1) - y0 + 1;
  if (w <= 0 || h <= 0) return null;
  const flip = move.sx < 0 && shape.type === "pixels";
  const letter = (px, py) => {
    const row = rows[py - y] ?? "";
    return row[flip ? wide - 1 - (px - x) : px - x] ?? ".";
  };
  const mask = new Uint8Array(w * h);
  for (let py = 0; py < h; py += 1) for (let px = 0; px < w; px += 1) {
    const ch = letter(x0 + px, y0 + py);
    if (ch !== "." && ch !== " ") mask[py * w + px] = 1;
  }
  return { x: x0, y: y0, w, h, mask, normal: null, stroke: true, letter, flat: true, box: [x, y, x + wide, y + rows.length] };
}

// ---------------------------------------------------------------- light and surface

// Light comes from the top left, a little towards the viewer.
const LIGHT = [-0.5, -0.66, 0.56];
function ballStep(nx, ny) {
  const flat = Math.min(1, nx * nx + ny * ny);
  const d = nx * LIGHT[0] + ny * LIGHT[1] + Math.sqrt(1 - flat) * LIGHT[2];
  return d > 0.955 ? 2 : d > 0.78 ? 1 : d > 0.34 ? 0 : d > -0.08 ? -1 : -2;
}
function chromeBall(nx, ny) {
  const flat = Math.min(1, nx * nx + ny * ny);
  const d = nx * LIGHT[0] + ny * LIGHT[1] + Math.sqrt(1 - flat) * LIGHT[2];
  return d > 0.96 ? 3 : d > 0.84 ? 1 : d > 0.6 ? 0 : d > 0.36 ? -2 : d > 0.05 ? -1 : d > -0.3 ? 0.5 : -1;
}
// p: how far across a tube, from the lit side (0) to the far side (1); long: how many pixels across it is.
function tubeStep(p, long) {
  if (long < 4) return p < 0.4 ? 1 : p < 0.75 ? 0 : -1;
  if (p < 0.09) return long > 13 ? 0 : 1;
  if (p > 0.17 && p < 0.27 && long > 8) return 2;
  if (p < 0.36) return 1;
  if (p < 0.62) return 0;
  if (p < 0.84) return -1;
  return long > 18 && p > 0.95 ? -1 : -2;
}
function chromeTube(p, long) {
  if (long < 4) return p < 0.35 ? 2 : p < 0.7 ? 0 : -1;
  if (p < 0.1) return -1;
  if (p < 0.2) return 1;
  if (p < 0.32) return 3;
  if (p < 0.44) return 1;
  if (p < 0.56) return 0;
  if (p < 0.72) return -2;
  if (p < 0.88) return -1;
  return 0.5;
}

const mod = (a, n) => ((a % n) + n) % n;
// What the surface is made of: a step added to the light at this pixel. Uses the picture's own coordinates, so two
// shapes with the same texture line up.
function textureStep(kind, x, y, g) {
  if (kind === "bricks") {
    const size = g || 4;
    const row = Math.floor(y / size);
    const across = x + (row % 2 ? size : 0);
    if (mod(y, size) === size - 1 || mod(across, size * 2) === size * 2 - 1) return -1;
    const n = noise(Math.floor(across / (size * 2)), row, 11);
    return n < 0.16 ? -0.5 : n > 0.86 ? 0.5 : 0;
  }
  if (kind === "stones") {
    const size = g || 7;
    const row = Math.floor(y / size);
    const wide = size + 3 + Math.floor(noise(row, 3, 5) * 3);
    let k = Math.floor(x / wide);
    const joint = (i) => i * wide + Math.floor(noise(i, row, 7) * wide * 0.45);
    if (x < joint(k)) k -= 1;
    else if (x >= joint(k + 1)) k += 1;
    if (mod(y, size) === size - 1 || x === joint(k)) return -1.25;
    const n = noise(k, row, 23);
    const own = n < 0.25 ? -0.5 : n > 0.75 ? 0.5 : 0;
    return mod(y, size) === 0 ? own + 0.5 : own;
  }
  if (kind === "planks" || kind === "boards") {
    const size = g || 5;
    const [along, across] = kind === "planks" ? [x, y] : [y, x];
    const row = Math.floor(across / size);
    if (mod(across, size) === size - 1) return -1;
    const wide = 26 + Math.floor(noise(row, 1, 3) * 14);
    if (mod(along + Math.floor(noise(row, 2, 3) * wide), wide) === 0) return -1;
    if (noise(along >> 2, across, 9) < 0.09) return -0.5;
    return mod(across, size) === 0 ? 0.5 : noise(row, 5, 3) < 0.3 ? -0.25 : 0;
  }
  if (kind === "shingles" || kind === "scales") {
    const size = g || (kind === "scales" ? 4 : 5);
    const row = Math.floor(y / size);
    const wide = kind === "scales" ? Math.round(size * 1.5) : size + 2;
    const across = x + (row % 2 ? wide >> 1 : 0);
    const at = mod(across, wide);
    const down = mod(y, size);
    const tile = noise(Math.floor(across / wide), row, 13);
    const own = tile < 0.2 ? -0.5 : tile > 0.84 ? 0.5 : 0;
    if (kind === "scales") {
      // A row of U shapes, every second row half a scale over.
      const rim = at === 0 || at === wide - 1 ? size - 2 : at === 1 || at === wide - 2 ? size - 1 : size;
      if (down === rim || (down === size - 1 && rim === size)) return -1.25;
      return down > rim ? -1 : own + (down === 0 && at > 1 && at < wide - 2 ? 0.75 : 0);
    }
    if (down === size - 1) return at === 0 ? -2 : -1.25;
    if (at === 0) return -1;
    return own + (down === 0 ? 0.5 : 0);
  }
  if (kind === "plates") {
    const size = g || 16;
    const high = Math.max(6, Math.round(size * 0.75));
    const row = Math.floor(y / high);
    const across = mod(x + (row % 2 ? size >> 1 : 0), size);
    const down = mod(y, high);
    if (across === 0 || down === 0) return -1;
    if (across === 1 || down === 1) return (across === 2 || down === 2) && size > 8 ? 0 : 0.25;
    if ((across === 3 || across === size - 3) && (down === 3 || down === high - 3) && size > 9) return -1.5;
    return 0;
  }
  if (kind === "ribs") {
    const size = g || 4;
    const at = mod(x, size);
    return at === 0 ? 0.75 : at === size - 1 ? -1.25 : at >= size / 2 ? -0.5 : 0;
  }
  if (kind === "slats") {
    const size = g || 3;
    const at = mod(y, size);
    return at === size - 1 ? -2 : at === 0 ? 0.5 : 0;
  }
  if (kind === "leaves") {
    const size = g || 4;
    const row = Math.floor(y / (size - 1));
    const across = x + mod(row * 3, size + 1);
    const at = mod(across, size + 1);
    const down = mod(y, size - 1);
    const n = noise(Math.floor(across / (size + 1)), row, 31);
    if (n < 0.34) return 0;
    if (down === 0 && at > 0 && at < size - 1) return n > 0.68 ? 1 : 0.5;
    if (down === size - 2 && at > 0) return -1;
    return 0;
  }
  if (kind === "thatch") {
    const n = noise(x, Math.floor(y / 4) + ((x * 7) % 3), 17);
    return mod(y, 9) === 8 ? -1 : n < 0.24 ? -1 : n > 0.8 ? 0.75 : 0;
  }
  if (kind === "coil") return mod(x + y, g || 4) === 0 ? -1.25 : mod(x + y, g || 4) === 1 ? 0.5 : 0;
  if (kind === "net") {
    const size = g || 8;
    return mod(x + y, size) === 0 || mod(x - y, size) === 0 ? -1 : 0;
  }
  return 0;
}

// ---------------------------------------------------------------- one layer per part

// lines: 1 where a pixel is an outline (the ghost, the primer and the blue sheet draw those differently).
const newLayer = (size) => ({ cells: new Uint32Array(size), lights: new Uint8Array(size), lines: new Uint8Array(size) });

function drawShapes(layer, shapes, palette, W, H, move, outlineDefault) {
  for (const shape of shapes) {
    const copies = shape.repeat?.count ?? 1;
    for (let k = 0; k < copies; k += 1) {
      const dx = (shape.repeat?.dx ?? 0) * k;
      const dy = (shape.repeat?.dy ?? 0) * k;
      drawOne(layer, shape, palette, W, H, { sx: move.sx, tx: move.tx + move.sx * dx, ty: move.ty + dy }, outlineDefault);
      // The mirror image: drawn again the other way round, so its light still comes from the top left.
      if (shape.mirror !== undefined) drawOne(layer, shape, palette, W, H, { sx: -move.sx, tx: move.tx + move.sx * (2 * shape.mirror - dx), ty: move.ty + dy }, outlineDefault);
    }
  }
}

function drawOne(layer, shape, palette, W, H, move, outlineDefault) {
  if (shape.type === "group") {
    const inner = { sx: move.sx, tx: move.tx + move.sx * (shape.x ?? 0), ty: move.ty + (shape.y ?? 0) };
    if (!shape.outline) return drawShapes(layer, shape.shapes, palette, W, H, inner, outlineDefault);
    // One outline around everything in the group: draw it on its own, trace it, lay it on the part.
    const own = newLayer(W * H);
    drawShapes(own, shape.shapes, palette, W, H, inner, false);
    traceLayer(own, W, H, shape.outline === true || shape.outline === "soft" ? INK_LINE : resolveColor(shape.outline, palette));
    for (let i = 0; i < own.cells.length; i += 1) {
      if (!own.cells[i] || (shape.clip && (!layer.cells[i] || layer.lines[i]))) continue;
      layer.cells[i] = own.cells[i];
      layer.lights[i] = own.lights[i];
      layer.lines[i] = own.lines[i];
    }
    return;
  }

  const region = maskOf(shape, move, W, H);
  if (!region) return;
  const { mask, w, h } = region;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x]);
  const stamped = shape.type === "pixels" || shape.type === "text";
  const outlined = shape.outline ?? (shape.tone !== undefined || shape.clip || stamped ? false : outlineDefault);

  // Lines, lettering and slivers are outlined around the outside; everything else keeps its size, its edge is the outline.
  let around = Boolean(region.stroke) || (shape.type === "ring" && shape.width < 3) || (shape.type === "arc" && !shape.fill && shape.width < 3);
  const inner = mask.slice();
  if (outlined && !around) {
    let left = 0;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (!mask[i]) continue;
      if (at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1)) left += 1;
      else inner[i] = 2;
    }
    if (!left) {
      around = true;
      inner.set(mask);
    }
  }

  const base = shape.color ? resolveColor(shape.color, palette) : 0;
  const base2 = shape.color2 ? resolveColor(shape.color2, palette) : 0;
  const lineColor = outlined === "soft" ? tone(base || INK_LINE, -3) : typeof outlined === "string" ? resolveColor(outlined, palette) : INK_LINE;
  const put = (x, y, color, light, line) => {
    const px = region.x + x;
    const py = region.y + y;
    if (px < 0 || py < 0 || px >= W || py >= H) return;
    const i = py * W + px;
    if (shape.clip && (!layer.cells[i] || layer.lines[i])) return;
    if (shape.dither && (px + py) % 2) return;
    layer.cells[i] = color;
    layer.lights[i] = light;
    layer.lines[i] = line;
  };

  if (shape.cut) {
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (mask[y * w + x] && !(shape.dither && (region.x + x + region.y + y) % 2)) {
      const px = region.x + x;
      const py = region.y + y;
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = py * W + px;
      layer.cells[i] = 0;
      layer.lights[i] = 0;
      layer.lines[i] = 0;
    }
    if (outlined) {
      const edge = typeof outlined === "string" && outlined !== "soft" ? lineColor : INK_LINE;
      for (let y = -1; y <= h; y += 1) for (let x = -1; x <= w; x += 1) {
        if (at(x, y) || !(at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) continue;
        const px = region.x + x;
        const py = region.y + y;
        if (px >= 0 && py >= 0 && px < W && py < H && layer.cells[py * W + px]) put(x, y, edge, 0, 1);
      }
    }
    return;
  }

  // A tone without a colour: a shadow or a shine on what is already there.
  if (!base && !region.letter) {
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const px = region.x + x;
      const py = region.y + y;
      if (!mask[y * w + x] || px < 0 || py < 0 || px >= W || py >= H || (shape.dither && (px + py) % 2)) continue;
      const i = py * W + px;
      if (layer.cells[i] && !layer.lines[i]) layer.cells[i] = tone(layer.cells[i], shape.tone ?? 0);
    }
    return;
  }

  const light = shape.light ? 1 : 0;
  const lift = shape.tone ?? 0;
  const step = lightOf(shape, region, inner);
  const grain = shape.grain ?? 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const state = inner[y * w + x];
    if (state === 0) continue;
    if (state === 2) {
      put(x, y, lineColor, 0, 1);
      continue;
    }
    const px = region.x + x;
    const py = region.y + y;
    let color = base;
    if (region.letter && shape.type === "pixels") color = resolveColor(shape.colors[region.letter(px, py)], palette);
    let total = lift + step(x, y);
    if (shape.texture === "stripes") {
      const size = grain || 6;
      const across = shape.axis === "x" ? py : px;
      if (Math.floor((across - (shape.axis === "x" ? region.box[1] : region.box[0])) / size) % 2) color = base2 || tone(base, -1);
    } else if (shape.texture === "checks") {
      const size = grain || 5;
      if ((Math.floor(px / size) + Math.floor(py / size)) % 2) color = base2 || tone(base, -1);
    } else if (shape.texture) total += textureStep(shape.texture, px, py, grain);
    put(x, y, total ? tone(color, Math.max(-4, Math.min(4, total))) : color, light, 0);
  }
  if (outlined && around) {
    for (let y = -1; y <= h; y += 1) for (let x = -1; x <= w; x += 1) {
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) put(x, y, lineColor, 0, 1);
    }
  }
}

// A one-pixel line around everything in a layer (outside it).
function traceLayer(layer, W, H, color) {
  const { cells, lines } = layer;
  const edge = [];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = y * W + x;
    if (cells[i]) continue;
    if ((x > 0 && cells[i - 1]) || (x < W - 1 && cells[i + 1]) || (y > 0 && cells[i - W]) || (y < H - 1 && cells[i + W])) edge.push(i);
  }
  for (const i of edge) {
    cells[i] = color;
    lines[i] = 1;
  }
}

// How light each pixel of a shape is: a step (0 its colour, + lighter, - darker) by its shade mode.
function lightOf(shape, region, inner) {
  const { w, h, normal } = region;
  const mode = shape.shade ?? "flat";
  if (mode === "flat") return () => 0;
  if ((mode === "round" || mode === "metal") && (shape.axis === "ball" || (normal && !shape.axis))) {
    const [x0, y0, x1, y1] = region.box;
    const facing = normal ?? ((px, py) => [((px - x0) / (x1 - x0 || 1)) * 2 - 1, ((py - y0) / (y1 - y0 || 1)) * 2 - 1]);
    const pick = mode === "metal" ? chromeBall : ballStep;
    // Too small for five tones: a lit corner and a dark one.
    const small = Math.min(x1 - x0, y1 - y0) < 6 && !region.stroke;
    return (x, y) => {
      const [nx, ny] = facing(region.x + x + 0.5, region.y + y + 0.5);
      if (small) return nx + ny < -0.45 ? 1 : nx + ny > 0.55 ? -1 : 0;
      return pick(nx, ny);
    };
  }
  // Everything else is lit along runs of pixels, so the light follows the silhouette.
  const lies = shape.axis ? shape.axis === "x" : region.flat;
  const start = new Int16Array(w * h);
  const length = new Int16Array(w * h);
  const runs = (vertical, begin, long) => {
    const outer = vertical ? w : h;
    const reach = vertical ? h : w;
    for (let a = 0; a < outer; a += 1) {
      let from = -1;
      for (let b = 0; b <= reach; b += 1) {
        const i = vertical ? b * w + a : a * w + b;
        const on = b < reach && inner[i] === 1;
        if (on && from < 0) from = b;
        else if (!on && from >= 0) {
          for (let c = from; c < b; c += 1) {
            const j = vertical ? c * w + a : a * w + c;
            begin[j] = from;
            long[j] = b - from;
          }
          from = -1;
        }
      }
    }
  };
  if (mode === "round" || mode === "metal") {
    runs(lies, start, length);
    const pick = mode === "metal" ? chromeTube : tubeStep;
    return (x, y) => {
      const i = y * w + x;
      return pick(((lies ? y : x) - start[i] + 0.5) / length[i], length[i]);
    };
  }
  runs(true, start, length);
  const rowStart = new Int16Array(w * h);
  const rowLength = new Int16Array(w * h);
  runs(false, rowStart, rowLength);
  if (mode === "glass") {
    // A pane: light top left, dark foot, one broad glint and a thin one on the diagonal.
    const [x0, y0, x1, y1] = region.box;
    const across = x1 - x0 + (y1 - y0);
    const wide = Math.max(1, Math.round(across * 0.1));
    const from = Math.round(across * 0.3);
    return (x, y) => {
      const i = y * w + x;
      const d = Math.round(region.x + x - x0 + (region.y + y - y0));
      if (across > 9 && d >= from && d < from + wide + 1) return 2;
      if (across > 18 && d >= from + wide + 3 && d < from + wide + 3 + Math.max(1, wide >> 1)) return 1;
      if (y - start[i] === 0) return across > 9 ? -0.5 : 1;
      if (length[i] > 4 && y - start[i] >= length[i] * 0.72) return -1;
      return 0;
    };
  }
  // lit: a bright top edge, a shaded foot, a hint of light on the left side and shadow on the right.
  return (x, y) => {
    const i = y * w + x;
    const down = y - start[i];
    const long = length[i];
    const right = rowLength[i] - 1 - (x - rowStart[i]);
    const foot = Math.max(1, Math.min(5, Math.round(long * 0.2)));
    if (down < (long > 30 ? 2 : 1) && long > 2) return 1;
    if (long - 1 - down < foot && long > 2) return right < 1 && rowLength[i] > 6 ? -2 : -1;
    if (rowLength[i] > 6 && x === rowStart[i]) return 0.75;
    if (rowLength[i] > 6 && right < (rowLength[i] > 26 ? 2 : 1)) return -1;
    return 0;
  };
}

// → { w, h, layers: [{ partIndex, id, name, milestone, cells, lights, lines, count }] }, one per part, first to last.
const rasters = new WeakMap();
export function rasterize(blueprint) {
  const clean = ready(blueprint);
  if (!clean) return { w: BUILD_LIMITS.minW, h: BUILD_LIMITS.minH, layers: [] };
  let raster = rasters.get(clean);
  if (raster) return raster;
  const [w, h] = clean.size;
  raster = {
    w,
    h,
    layers: clean.parts.map((part, partIndex) => {
      const layer = newLayer(w * h);
      drawShapes(layer, part.shapes, clean.palette, w, h, NO_MOVE, !part.outline);
      if (part.outline) traceLayer(layer, w, h, INK_LINE);
      let count = 0;
      for (let i = 0; i < layer.cells.length; i += 1) if (layer.cells[i]) count += 1;
      return { partIndex, id: part.id, name: part.name, milestone: part.milestone ?? null, ...layer, count };
    }),
  };
  rasters.set(clean, raster);
  return raster;
}

// Which layer is on top at each pixel of the finished build (-1: none).
function topLayers({ w, h, layers }) {
  const top = new Int16Array(w * h).fill(-1);
  layers.forEach((layer, index) => {
    for (let i = 0; i < top.length; i += 1) if (layer.cells[i]) top[i] = index;
  });
  return top;
}

// The finished picture: { w, h, data } with data packed like gridSurface's.
export function finishedPicture(blueprint) {
  const { w, h, layers } = rasterize(blueprint);
  const data = new Uint32Array(w * h);
  for (const layer of layers) for (let i = 0; i < data.length; i += 1) if (layer.cells[i]) data[i] = layer.cells[i];
  return { w, h, data };
}

// ---------------------------------------------------------------- cutting it into pieces

// A set of pixels is a list of codes: layer * (w * h) + pixel. What the finished build shows counts for more than what
// ends up covered, so every piece changes something you can see.
const SEEN = 14;
const HIDDEN = 1;

const cuts = new WeakMap(); // blueprint → Map(plan → cut)

// plan: [{ id, title, objectives: [{ key, title, taskIds }], taskIds }], see planOf().
export function cutPieces(blueprint, plan = []) {
  const clean = ready(blueprint);
  const milestones = cleanPlan(plan);
  if (!clean) return emptyCut(milestones);
  const planKey = JSON.stringify(milestones);
  let known = cuts.get(clean);
  if (!known) cuts.set(clean, (known = new Map()));
  if (known.has(planKey)) return known.get(planKey);
  const cut = makeCut(clean, milestones, planKey);
  if (known.size > 5) known.delete(known.keys().next().value);
  known.set(planKey, cut);
  return cut;
}

const emptyCut = (milestones) => ({
  id: "empty",
  w: BUILD_LIMITS.minW,
  h: BUILD_LIMITS.minH,
  raster: { w: BUILD_LIMITS.minW, h: BUILD_LIMITS.minH, layers: [] },
  top: new Int16Array(BUILD_LIMITS.minW * BUILD_LIMITS.minH).fill(-1),
  taskIds: [],
  owners: [],
  zoneOf: [],
  pieces: new Map(),
  zones: milestones.map((m) => ({ milestoneId: m.id, title: m.title, parts: [], bounds: { x: 0, y: 0, w: 1, h: 1 }, anchor: { x: 0, y: 0 }, taskIds: m.taskIds, objectives: m.objectives.map((o) => ({ ...o, bounds: { x: 0, y: 0, w: 1, h: 1 } })) })),
});

// Broken or doubled entries never reach the cutting: a task belongs to the first place that names it.
function cleanPlan(plan) {
  const used = new Set();
  const ids = new Set();
  const take = (list) => (Array.isArray(list) ? list : []).filter((id) => (typeof id === "string" || typeof id === "number") && !used.has(String(id)) && used.add(String(id))).map(String);
  const out = [];
  for (const milestone of Array.isArray(plan) ? plan : []) {
    if (!isObject(milestone) || !milestone.id || ids.has(String(milestone.id))) continue;
    ids.add(String(milestone.id));
    const objectives = (Array.isArray(milestone.objectives) ? milestone.objectives : []).filter(isObject).map((objective, index) => ({
      key: String(objective.key ?? `${milestone.id}/${objective.id ?? index + 1}`),
      title: String(objective.title ?? objective.id ?? ""),
      taskIds: take(objective.taskIds),
    }));
    const loose = take(milestone.taskIds);
    out.push({ id: String(milestone.id), title: String(milestone.title ?? milestone.id), objectives, loose, taskIds: [...objectives.flatMap((o) => o.taskIds), ...loose] });
  }
  return out;
}

function makeCut(blueprint, milestones, planKey) {
  const raster = rasterize(blueprint);
  const { w, h, layers } = raster;
  const size = w * h;
  const top = topLayers(raster);
  const tools = { w, h, size, top, grid: new Int32Array(size), weight: (code) => (top[code % size] === Math.floor(code / size) ? SEEN : HIDDEN) };
  const whole = (layer, index) => {
    const cells = [];
    for (let i = 0; i < size; i += 1) if (layer.cells[i]) cells.push(index * size + i);
    return makeChunk(cells, tools);
  };

  // 1. Milestones → zones. Only the milestones and the blueprint decide this, never the tasks, so a zone stays where
  // it is when some other milestone gets its tasks.
  const zones = milestones.map((milestone) => ({ milestone, chunks: [] }));
  const free = [];
  layers.forEach((layer, index) => {
    const zone = zones.find((z) => z.milestone.id.toUpperCase() === layer.milestone);
    const chunk = whole(layer, index);
    chunk.order = index;
    if (zone) zone.chunks.push(chunk);
    else free.push(chunk);
  });
  if (zones.length) {
    const needy = zones.filter((zone) => !zone.chunks.length);
    if (free.length && needy.length) divide(free, needy.map(() => ({ share: 1, need: 1 })), tools, 0.3).forEach((chunks, k) => (needy[k].chunks = chunks));
    else if (free.length) {
      // Every milestone has its own parts already: a part nobody named goes with the part it is mounted after.
      for (const chunk of free) {
        const near = zones.map((zone) => ({ zone, far: Math.min(...zone.chunks.map((c) => Math.abs(c.order - chunk.order) + (c.order > chunk.order ? 0.5 : 0))) }));
        near.sort((a, b) => a.far - b.far);
        near[0].zone.chunks.push(chunk);
        near[0].zone.chunks.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      }
    } else {
      for (const zone of needy) {
        const richest = zones.filter((z) => z.chunks.length).reduce((a, b) => (sum(b.chunks) > sum(a.chunks) ? b : a));
        const [keep, give] = divide(richest.chunks, [{ share: 1, need: 1 }, { share: 1, need: 1 }], tools, 0.3);
        richest.chunks = keep;
        zone.chunks = give;
      }
    }
  }

  // 2. Inside a zone: objectives, then tasks.
  const taskIds = milestones.flatMap((m) => m.taskIds);
  const owners = layers.map(() => new Int16Array(size).fill(-1));
  const zoneOf = layers.map(() => new Int16Array(size).fill(-1));
  const pieces = new Map();
  const outZones = zones.map(({ milestone, chunks }, zoneIndex) => {
    for (const chunk of chunks) for (const code of chunk.cells) zoneOf[Math.floor(code / size)][code % size] = zoneIndex;
    const groups = [...milestone.objectives.filter((o) => o.taskIds.length), ...(milestone.loose.length ? [{ key: null, taskIds: milestone.loose }] : [])];
    const shares = divide(chunks, groups.map((group) => ({ share: group.taskIds.length, need: group.taskIds.length })), tools, 0.55);
    const boundsOf = new Map();
    groups.forEach((group, g) => {
      const mine = shares[g];
      boundsOf.set(group.key, boundsOfCodes(mine.flatMap((c) => c.cells), tools));
      const sets = showAll(divide(mine, group.taskIds.map(() => ({ share: 1, need: 1 })), tools, 0.5), tools);
      group.taskIds.forEach((taskId, k) => {
        let codes = sets[k].flatMap((c) => c.cells);
        const shared = !codes.length;
        // More tasks than pixels: this one shows the same spot as a neighbour, but it still has something to carry.
        if (shared) codes = (sets.find((set, j) => j < k && sum(set) > 0) ?? mine).flatMap((c) => c.cells).slice(0, 4);
        if (!codes.length) codes = chunks.flatMap((c) => c.cells).slice(0, 4);
        const index = taskIds.indexOf(taskId);
        if (!shared) for (const code of codes) owners[Math.floor(code / size)][code % size] = index;
        pieces.set(taskId, makePiece(taskId, index, milestone.id, group.key, codes, shared, raster, tools));
      });
    });
    const all = chunks.flatMap((c) => c.cells);
    const bounds = boundsOfCodes(all, tools);
    return {
      milestoneId: milestone.id,
      title: milestone.title,
      parts: partNames(all, raster, tools),
      bounds,
      anchor: anchorOf(all, tools),
      taskIds: milestone.taskIds,
      objectives: milestone.objectives.map((o) => ({ key: o.key, title: o.title, bounds: boundsOf.get(o.key) ?? bounds, taskIds: o.taskIds })),
    };
  });
  const id = hashString(`${JSON.stringify(blueprint)}|${planKey}`).toString(36);
  return { id, w, h, raster, top, taskIds, owners, zoneOf, pieces, zones: outZones };
}

// A piece that ends up behind the others changes nothing you can see when it's placed. Such a set is put together with
// the one that shows most in the same objective, and the two are cut again.
function showAll(sets, tools) {
  const shows = (set) => set.reduce((n, chunk) => n + chunk.cells.reduce((m, code) => m + (tools.weight(code) === SEEN ? 1 : 0), 0), 0);
  const seen = sets.map(shows);
  const bySight = { ...tools, weight: (code) => (tools.weight(code) === SEEN ? SEEN : 0.05) }; // half of what you see each
  for (let round = 0; round < sets.length; round += 1) {
    const poor = seen.findIndex((n, k) => n < 20 && sets[k].length);
    if (poor < 0) break;
    const rich = seen.indexOf(Math.max(...seen));
    if (seen[rich] < 60) break;
    const cells = [...sets[poor], ...sets[rich]].flatMap((chunk) => chunk.cells);
    const [a, b] = saw(cells, 0.5, 1, 1, bySight, poor).map((codes) => [makeChunk(codes, tools)]);
    if (Math.min(shows(a), shows(b)) < 20) break;
    [sets[poor], sets[rich]] = [a, b];
    [seen[poor], seen[rich]] = [shows(a), shows(b)];
  }
  return sets;
}

const sum = (chunks) => chunks.reduce((total, chunk) => total + chunk.weight, 0);
function makeChunk(cells, tools) {
  let weight = 0;
  for (const code of cells) weight += tools.weight(code);
  return { cells, weight };
}
function boundsOfCodes(codes, { w, size }) {
  if (!codes.length) return { x: 0, y: 0, w: 1, h: 1 };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = 0;
  let y1 = 0;
  for (const code of codes) {
    const i = code % size;
    const x = i % w;
    const y = (i - x) / w;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
// The zone's parts by name, the ones it only has a sliver of left out.
function partNames(codes, { layers }, { size }) {
  const counts = new Map();
  for (const code of codes) counts.set(Math.floor(code / size), (counts.get(Math.floor(code / size)) ?? 0) + 1);
  const names = [...counts].sort((a, b) => a[0] - b[0]).filter(([index, count]) => count >= layers[index].count * 0.08 || count >= codes.length * 0.2).map(([index]) => layers[index].name);
  return [...new Set(names)];
}
// Where a callout line can point: a pixel people can see, as near the middle of the visible ones as there is.
function anchorOf(codes, { w, size, top }) {
  let list = codes.filter((code) => top[code % size] === Math.floor(code / size));
  if (!list.length) list = codes;
  if (!list.length) return { x: 0, y: 0 };
  let mx = 0;
  let my = 0;
  for (const code of list) {
    mx += (code % size) % w;
    my += Math.floor((code % size) / w);
  }
  mx /= list.length;
  my /= list.length;
  let best = null;
  for (const code of list) {
    const x = (code % size) % w;
    const y = Math.floor((code % size) / w);
    const far = (x - mx) ** 2 + (y - my) ** 2;
    if (!best || far < best.far) best = { x, y, far };
  }
  return { x: best.x, y: best.y };
}

// Shares chunks (in assembly order) out over groups: [{ share, need }] → one list of chunks per group. Whole chunks stay
// whole where that comes out fair; big ones are sawn, tiny ones go along with a neighbour.
function divide(chunks, groups, tools, fair) {
  if (!groups.length) return [];
  if (groups.length === 1) return [chunks];
  let list = chunks.filter((chunk) => chunk.cells.length);
  if (!list.length) return groups.map(() => []);
  const total = sum(list);
  const shares = groups.reduce((n, g) => n + g.share, 0);
  const unit = total / shares;
  const smallest = Math.min(...groups.map((g) => g.share)) * unit;
  const cellsWanted = groups.reduce((n, g) => n + g.need, 0);
  const cellsThere = list.reduce((n, c) => n + c.cells.length, 0);
  const tight = cellsThere < cellsWanted * 3;

  // Slivers join the nearest neighbour in the order.
  for (;;) {
    if (list.length < 2) break;
    const index = list.findIndex((chunk) => chunk.weight < smallest * 0.4);
    if (index < 0) break;
    const before = index > 0 ? gap(list[index - 1], list[index], tools) : Infinity;
    const after = index < list.length - 1 ? gap(list[index], list[index + 1], tools) : Infinity;
    const from = before <= after ? index - 1 : index;
    list.splice(from, 2, { ...makeChunk([...list[from].cells, ...list[from + 1].cells], tools), order: list[from].order });
  }

  for (let round = 0; ; round += 1) {
    const { result, worst } = groups.length <= list.length ? joinChunks(list, groups, unit, tools) : splitChunks(list, groups, unit, tools);
    if ((worst >= fair && !tight) || round >= 14 || (tight && groups.length > list.length)) return result;
    // Unfair: saw the biggest chunk in two and share out again.
    let big = 0;
    list.forEach((chunk, k) => {
      if (chunk.weight > list[big].weight) big = k;
    });
    if (list[big].cells.length < 8) return result;
    const [a, b] = saw(list[big].cells, 0.5, 1, 1, tools, 0);
    list.splice(big, 1, { ...makeChunk(a, tools), order: list[big].order }, { ...makeChunk(b, tools), order: list[big].order });
  }
}

function gap(a, b, tools) {
  a.box ??= boundsOfCodes(a.cells, tools);
  b.box ??= boundsOfCodes(b.cells, tools);
  const dx = Math.max(0, Math.max(a.box.x, b.box.x) - Math.min(a.box.x + a.box.w, b.box.x + b.box.w));
  const dy = Math.max(0, Math.max(a.box.y, b.box.y) - Math.min(a.box.y + a.box.h, b.box.y + b.box.h));
  return Math.hypot(dx, dy);
}

const off = (weight, target) => Math.abs(Math.log(Math.max(1, weight) / Math.max(1, target)));

// The best way to cut a list of `count` things into runs, one run per group. cost(group, from, to) with to exclusive.
function bestRuns(count, groups, cost) {
  const best = Array.from({ length: groups + 1 }, () => new Float64Array(count + 1).fill(Infinity));
  const back = Array.from({ length: groups + 1 }, () => new Int32Array(count + 1));
  best[0][0] = 0;
  for (let g = 1; g <= groups; g += 1) for (let to = g; to <= count - (groups - g); to += 1) for (let from = g - 1; from < to; from += 1) {
    if (best[g - 1][from] === Infinity) continue;
    const price = best[g - 1][from] + cost(g - 1, from, to);
    if (price < best[g][to]) {
      best[g][to] = price;
      back[g][to] = from;
    }
  }
  const runs = [];
  for (let g = groups, to = count; g > 0; g -= 1) {
    runs.unshift([back[g][to], to]);
    to = back[g][to];
  }
  return runs;
}

function joinChunks(list, groups, unit, tools) {
  const weightTo = [0];
  const cellsTo = [0];
  const gapTo = [0];
  list.forEach((chunk, k) => {
    weightTo.push(weightTo[k] + chunk.weight);
    cellsTo.push(cellsTo[k] + chunk.cells.length);
    gapTo.push(gapTo[k] + (k ? gap(list[k - 1], chunk, tools) : 0));
  });
  const runs = bestRuns(list.length, groups.length, (g, from, to) => {
    const short = cellsTo[to] - cellsTo[from] < groups[g].need ? 50 : 0;
    return off(weightTo[to] - weightTo[from], groups[g].share * unit) ** 2 + (gapTo[to] - gapTo[from + 1]) / 60 + short;
  });
  let worst = 1;
  runs.forEach(([from, to], g) => {
    worst = Math.min(worst, (weightTo[to] - weightTo[from]) / (groups[g].share * unit));
    if (cellsTo[to] - cellsTo[from] < groups[g].need) worst = 0;
  });
  return { result: runs.map(([from, to]) => list.slice(from, to)), worst };
}

function splitChunks(list, groups, unit, tools) {
  const shareTo = [0];
  const needTo = [0];
  groups.forEach((group, k) => {
    shareTo.push(shareTo[k] + group.share);
    needTo.push(needTo[k] + group.need);
  });
  const runs = bestRuns(groups.length, list.length, (c, from, to) => {
    const short = list[c].cells.length < needTo[to] - needTo[from] ? 50 : 0;
    return off(list[c].weight, (shareTo[to] - shareTo[from]) * unit) ** 2 * (to - from) + short;
  });
  const result = [];
  runs.forEach(([from, to], c) => {
    for (const cells of sawAll(list[c].cells, groups.slice(from, to), tools, from + 1)) result.push([{ ...makeChunk(cells, tools), order: list[c].order }]);
  });
  return { result, worst: 1 };
}

// Saws a set of pixels into one set per group, halving it again and again.
function sawAll(cells, groups, tools, seed) {
  if (groups.length === 1) return [cells];
  const total = groups.reduce((n, g) => n + g.share, 0);
  let middle = 1;
  let first = groups[0].share;
  while (middle < groups.length - 1 && Math.abs(first + groups[middle].share - total / 2) <= Math.abs(first - total / 2)) {
    first += groups[middle].share;
    middle += 1;
  }
  const left = groups.slice(0, middle);
  const right = groups.slice(middle);
  const need = (list) => list.reduce((n, g) => n + g.need, 0);
  const [a, b] = saw(cells, first / total, need(left), need(right), tools, seed);
  return [...sawAll(a, left, tools, seed * 2 + 1), ...sawAll(b, right, tools, seed * 2 + 2)];
}

// Which pixels hang together (corners count), as an index per pixel. Works on a scratch grid, cleaned up after.
function islands(cells, { w, h, size, grid }) {
  for (const code of cells) {
    const i = code % size;
    grid[i] = -1;
  }
  const groups = [];
  const stack = [];
  for (const code of cells) {
    const seedPixel = code % size;
    if (grid[seedPixel] !== -1) continue;
    const id = groups.length + 1;
    groups.push(0);
    grid[seedPixel] = id;
    stack.push(seedPixel);
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (grid[j] === -1) {
          grid[j] = id;
          stack.push(j);
        }
      }
    }
  }
  const sets = groups.map(() => []);
  for (const code of cells) sets[grid[code % size] - 1].push(code);
  for (const code of cells) grid[code % size] = 0;
  return sets;
}

// One cut: the first set gets about `ratio` of the weight. Separate things (two wheels) are told apart before anything
// is sawn; a saw line wobbles like the edge of a panel and has a jigsaw knob where there's room for one.
function saw(cells, ratio, needA, needB, tools, seed) {
  if (cells.length < 2) return [cells, []];
  const { w, size } = tools;
  const box = boundsOfCodes(cells, tools);
  const lies = box.w >= box.h;
  const X = (code) => (code % size) % w;
  const Y = (code) => Math.floor((code % size) / w);
  // Along the longer side: left to right, or from the ground up.
  const along = lies ? X : (code) => -Y(code);
  const across = lies ? Y : X;
  let total = 0;
  for (const code of cells) total += tools.weight(code);

  const sets = islands(cells, tools);
  if (sets.length > 1) {
    const sorted = sets.map((set) => ({ set, weight: set.reduce((n, code) => n + tools.weight(code), 0), at: set.reduce((n, code) => n + along(code), 0) / set.length }));
    sorted.sort((a, b) => a.at - b.at);
    let best = null;
    let weight = 0;
    let count = 0;
    for (let k = 0; k < sorted.length - 1; k += 1) {
      weight += sorted[k].weight;
      count += sorted[k].set.length;
      if (count < needA || cells.length - count < needB) continue;
      const wrong = Math.abs(weight / total - ratio);
      if (!best || wrong < best.wrong) best = { wrong, k, weight };
    }
    if (best && best.weight / total > ratio * 0.62 && (total - best.weight) / total > (1 - ratio) * 0.62) {
      return [sorted.slice(0, best.k + 1).flatMap((s) => s.set), sorted.slice(best.k + 1).flatMap((s) => s.set)];
    }
  }

  // Where the straight cut would be, then the same with a wobble (and a knob in the middle of the seam).
  const random = createRandom(hashString(`${box.x},${box.y},${box.w},${box.h},${seed}`));
  const straight = threshold(cells, along, () => 0, across, ratio, total, needA, needB, tools).at;
  let v0 = Infinity;
  let v1 = -Infinity;
  for (const code of cells) if (Math.abs(along(code) - straight) <= 1) {
    v0 = Math.min(v0, across(code));
    v1 = Math.max(v1, across(code));
  }
  const seam = v1 - v0 + 1;
  const room = (lies ? box.w : box.h) * Math.min(ratio, 1 - ratio);
  const shift = new Map();
  let step = 0;
  let next = 0;
  for (let v = v0 - 2; v <= v1 + 2; v += 1) {
    if (next <= 0) {
      step = room > 7 ? Math.floor(random() * 3) - 1 : 0;
      next = 3 + Math.floor(random() * 5);
    }
    next -= 1;
    shift.set(v, step);
  }
  if (seam >= 13 && room >= 11) {
    const radius = seam >= 26 && room >= 18 ? 3 : 2;
    const middle = Math.round(v0 + seam * (0.38 + random() * 0.24));
    const way = random() < 0.5 ? -1 : 1;
    const knob = radius === 3 ? [2, 4, 5, 5, 5, 4, 2] : [2, 3, 3, 3, 2];
    knob.forEach((deep, k) => shift.set(middle - radius + k, way * deep));
  }
  const { inA } = threshold(cells, along, (v) => shift.get(v) ?? 0, across, ratio, total, needA, needB, tools);
  let a = [];
  let b = [];
  cells.forEach((code, k) => (inA[k] ? a : b).push(code));
  // Crumbs the saw left on the wrong side go back to where they hang on.
  [a, b] = sweep(a, b, needA, tools);
  [b, a] = sweep(b, a, needB, tools);
  return [a, b];
}

// Sorts pixels by how far along they are (bucket by bucket, so a seam stays a clean line) and cuts at the ratio.
function threshold(cells, along, shiftOf, across, ratio, total, needA, needB, tools) {
  const keys = new Int32Array(cells.length);
  let low = Infinity;
  let high = -Infinity;
  cells.forEach((code, k) => {
    const key = along(code) - shiftOf(across(code));
    keys[k] = key;
    if (key < low) low = key;
    if (key > high) high = key;
  });
  const weights = new Float64Array(high - low + 2);
  const counts = new Int32Array(high - low + 2);
  cells.forEach((code, k) => {
    weights[keys[k] - low] += tools.weight(code);
    counts[keys[k] - low] += 1;
  });
  const target = ratio * total;
  let weight = 0;
  let count = 0;
  let best = null;
  for (let b = 0; b < weights.length - 1; b += 1) {
    weight += weights[b];
    count += counts[b];
    if (count < needA || cells.length - count < needB) continue;
    const wrong = Math.abs(weight - target);
    if (!best || wrong < best.wrong) best = { wrong, bucket: b };
  }
  const inA = new Uint8Array(cells.length);
  if (best && best.wrong <= Math.min(target, total - target) * 0.3) {
    for (let k = 0; k < cells.length; k += 1) inA[k] = keys[k] - low <= best.bucket ? 1 : 0;
    return { at: best.bucket + low, inA };
  }
  // Too coarse (a handful of pixels, or a wall one step deep): cut inside a row instead, pixel by pixel.
  const order = [...keys.keys()].sort((a, b) => keys[a] - keys[b] || across(cells[a]) - across(cells[b]) || cells[a] - cells[b]);
  weight = 0;
  let k = 0;
  while (k < order.length && (k < needA || (weight < target && order.length - k > needB))) {
    weight += tools.weight(cells[order[k]]);
    inA[order[k]] = 1;
    k += 1;
  }
  return { at: keys[order[Math.max(0, k - 1)]], inA };
}

function sweep(from, to, need, tools) {
  const sets = islands(from, tools);
  if (sets.length < 2) return [from, to];
  const { grid, w, size } = tools;
  for (const code of to) grid[code % size] = 1;
  const biggest = Math.max(...sets.map((set) => set.length));
  const keep = [];
  const move = [];
  let left = from.length;
  for (const set of sets) {
    const small = set.length < biggest && set.length < Math.max(6, from.length * 0.14) && left - set.length >= need;
    const touches = small && set.some((code) => {
      const i = code % size;
      return grid[i] || grid[i - 1] || grid[i + 1] || grid[i - w] || grid[i + w];
    });
    if (touches) {
      left -= set.length;
      move.push(...set);
    } else keep.push(...set);
  }
  for (const code of to) grid[code % size] = 0;
  return move.length ? [keep, [...to, ...move]] : [from, to];
}

function makePiece(taskId, index, milestoneId, objectiveKey, codes, shared, raster, tools) {
  const { size, w, top } = tools;
  const box = boundsOfCodes(codes, tools);
  const data = new Uint32Array(box.w * box.h);
  const lights = new Uint8Array(box.w * box.h);
  const share = new Map();
  let visible = 0;
  for (const code of [...codes].sort((a, b) => a - b)) {
    const layer = Math.floor(code / size);
    const i = code % size;
    const at = (Math.floor(i / w) - box.y) * box.w + (i % w) - box.x;
    data[at] = raster.layers[layer].cells[i];
    lights[at] = raster.layers[layer].lights[i];
    const seen = top[i] === layer;
    if (seen) visible += 1;
    share.set(layer, (share.get(layer) ?? 0) + (seen ? SEEN : HIDDEN));
  }
  const layerIndex = [...share].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const picture = { w: box.w, h: box.h, data };
  return {
    taskId,
    index,
    milestoneId,
    objectiveKey,
    part: raster.layers[layerIndex].name,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    cx: box.x + box.w / 2,
    cy: box.y + box.h / 2,
    layerIndex,
    layers: [...share.keys()].sort((a, b) => a - b),
    visible,
    shared,
    picture,
    lights,
    carry: carryPicture(picture),
    key: hashString(`${box.w}x${box.h}:${data.join(",")}`).toString(36),
  };
}

// /state.json → the plan the cutting wants: the same lanes as the world's yards (an objective's tasks, then the tasks
// without one; a light milestone is one lane).
export function planOf(state) {
  const out = [];
  for (const milestone of Array.isArray(state?.milestones) ? state.milestones : []) {
    if (!milestone?.id) continue;
    const tasks = (Array.isArray(milestone.tasks) ? milestone.tasks : []).filter((task) => task?.id);
    const title = milestone.title ?? milestone.id;
    const objectives = [];
    const placed = new Set();
    if (milestone.mode === "full" && milestone.objectives?.length) {
      for (const objective of milestone.objectives) {
        const ids = new Set(objective.taskIds ?? []);
        const mine = tasks.filter((task) => !placed.has(task.id) && (ids.has(task.id) || task.objective === objective.id));
        for (const task of mine) placed.add(task.id);
        objectives.push({ key: objective.key ?? `${milestone.id}/${objective.id}`, title: objective.title ?? objective.id, taskIds: mine.map((task) => task.id) });
      }
    }
    const loose = tasks.filter((task) => !placed.has(task.id));
    if (loose.length) objectives.push({ key: `${milestone.id}/-`, title: objectives.length ? "No objective" : title, taskIds: loose.map((task) => task.id) });
    out.push({ id: milestone.id, title, objectives, taskIds: tasks.map((task) => task.id) });
  }
  return out;
}

// ---------------------------------------------------------------- painting the build

// Puts a packed picture on any Surface: straight into the memory of a gridSurface, in runs of one colour elsewhere.
const cssCache = new Map();
function css(color) {
  let out = cssCache.get(color);
  if (out) return out;
  const hex = (v) => (v & 255).toString(16).padStart(2, "0");
  const a = color >>> 24;
  out = `#${hex(color)}${hex(color >>> 8)}${hex(color >>> 16)}${a < 255 ? hex(a) : ""}`;
  if (cssCache.size > 20000) cssCache.clear();
  cssCache.set(color, out);
  return out;
}
export function paintPicture(s, picture, x = 0, y = 0, scale = 1) {
  const { w, h, data } = picture;
  x = Math.floor(x);
  y = Math.floor(y);
  const direct = scale === 1 && s.data instanceof Uint32Array && s.bytes && s.data.length === s.w * s.h;
  for (let row = 0; row < h; row += 1) {
    let from = 0;
    while (from < w) {
      const color = data[row * w + from];
      let to = from + 1;
      while (to < w && data[row * w + to] === color) to += 1;
      if (color >>> 24) {
        if (direct && color >>> 24 === 255) {
          if (y + row >= 0 && y + row < s.h) {
            const a = Math.max(0, x + from);
            const b = Math.min(s.w, x + to);
            if (b > a) s.data.fill(color, (y + row) * s.w + a, (y + row) * s.w + b);
          }
        } else s.rect(x + from * scale, y + row * scale, (to - from) * scale, scale, css(color));
      }
      from = to;
    }
  }
}

export const GHOST = "#6ff0dc";
const GHOST_LINE = packHex("#6ff0dce6");
const GHOST_SEAM = packHex("#6ff0dc5c");
const GHOST_OVER = packHex("#6ff0dc");
const GHOST_FILL = packHex("#24508ea6");
const PRIMER = packHex("#c9c2b4");
const PRIMER_LINE = packHex("#4c4660");

// Primer: the piece is on, the owner hasn't seen it yet. The same shapes, chalky and without shine.
function primed(color, line, light) {
  if (line) return mixPacked(color, PRIMER_LINE, 0.62);
  const grey = clampByte((color & 255) * 0.32 + ((color >>> 8) & 255) * 0.52 + ((color >>> 16) & 255) * 0.16);
  const dull = mixPacked(color, pack(grey, grey, grey), 0.42);
  return mixPacked(dull, light ? 0xff6b5a52 : PRIMER, light ? 0.6 : 0.46);
}

const lookOf = (look) => (typeof look?.status === "function" ? look.status : () => "missing");
// One letter per task, so two builds that look the same have the same key.
const statusLetters = (cut, look) => {
  const status = lookOf(look);
  let out = "";
  for (const taskId of cut.taskIds) {
    const value = status(taskId);
    out += value === "done" ? "d" : value === "primer" ? "p" : "-";
  }
  return out;
};
// Names the still picture of the build: the same key always is the same picture. Keep the picture under this key and
// draw only paintBuildOverlay every frame.
export const buildKey = (cut, look) => `build:${cut.id}:${hashString(statusLetters(cut, look)).toString(36)}`;

// Which pixels of a layer are an edge of it (2), or a seam between two pieces (1).
function edgesOf(cut, index) {
  cut.edges ??= [];
  if (cut.edges[index]) return cut.edges[index];
  const { w, h } = cut;
  const { cells } = cut.raster.layers[index];
  const owner = cut.owners[index];
  const zone = cut.zoneOf[index];
  const edges = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x;
    if (!cells[i]) continue;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !cells[i - 1] || !cells[i + 1] || !cells[i - w] || !cells[i + w]) edges[i] = 2;
    else if ((cells[i + 1] && (owner[i + 1] !== owner[i] || zone[i + 1] !== zone[i])) || (cells[i + w] && (owner[i + w] !== owner[i] || zone[i + w] !== zone[i]))) edges[i] = 1;
  }
  cut.edges[index] = edges;
  return edges;
}

// The still picture: what's placed in its colours, blueprint lines where something is missing. Kept for the last look.
export function buildPicture(cut, look) {
  const letters = statusLetters(cut, look);
  if (cut.still?.letters === letters) return cut.still;
  const { w, h, raster } = cut;
  const data = new Uint32Array(w * h);
  const shining = []; // lit pixels of finished pieces nothing covers
  const count = raster.layers.length;
  const edges = raster.layers.map((_, index) => edgesOf(cut, index));
  for (let i = 0; i < data.length; i += 1) {
    if (cut.top[i] < 0) continue;
    let missing = -1;
    let color = 0;
    for (let index = count - 1; index >= 0; index -= 1) {
      const layer = raster.layers[index];
      if (!layer.cells[i]) continue;
      const owner = cut.owners[index][i];
      const state = owner < 0 ? "-" : letters[owner];
      if (state === "-") {
        if (missing < 0) missing = index;
        continue;
      }
      color = state === "d" ? layer.cells[i] : primed(layer.cells[i], layer.lines[i], layer.lights[i]);
      if (state === "d" && layer.lights[i] && missing < 0) shining.push(i);
      break;
    }
    if (missing >= 0) {
      const edge = edges[missing][i];
      if (color) {
        // Something under it is already there: keep that readable, with the missing part's edge drawn over it.
        if (edge === 2) color = mixPacked(color, GHOST_OVER, 0.6);
        else if (raster.layers[missing].lines[i]) color = mixPacked(color, GHOST_OVER, 0.18);
      } else if (edge === 2) color = GHOST_LINE;
      else if (edge === 1 || raster.layers[missing].lines[i]) color = GHOST_SEAM;
      else if ((i + Math.floor(i / w) * (1 - (w % 2))) % 2 === 0) color = GHOST_FILL;
    }
    data[i] = color;
  }
  cut.still = { key: buildKey(cut, look), letters, w, h, data, lamps: lampsOf(shining, data, w, h) };
  return cut.still;
}

// Lit pixels that touch make one lamp; each lamp has its own rhythm and a glow around it.
function lampsOf(pixels, data, w, h) {
  const inside = new Set(pixels);
  const seen = new Set();
  const lamps = [];
  for (const start of pixels) {
    if (seen.has(start)) continue;
    const cells = [];
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      const i = stack.pop();
      cells.push(i);
      for (const j of [i - 1, i + 1, i - w, i + w]) if (inside.has(j) && !seen.has(j) && Math.abs((j % w) - (i % w)) <= 1) {
        seen.add(j);
        stack.push(j);
      }
    }
    const glow = new Map();
    for (const i of cells) {
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -3; dy <= 3; dy += 1) for (let dx = -3; dx <= 3; dx += 1) {
        const far = Math.abs(dx) + Math.abs(dy);
        const nx = x + dx;
        const ny = y + dy;
        if (far === 0 || far > 3 || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (!inside.has(j) && (glow.get(j) ?? 9) > far) glow.set(j, far);
      }
    }
    let r = 0;
    let g = 0;
    let b = 0;
    for (const i of cells) {
      r += data[i] & 255;
      g += (data[i] >>> 8) & 255;
      b += (data[i] >>> 16) & 255;
    }
    const color = tone(pack(clampByte(r / cells.length), clampByte(g / cells.length), clampByte(b / cells.length)), 1);
    lamps.push({ cells, glow: [...glow], color, phase: noise(start % w, Math.floor(start / w), 77) * 6.28 });
  }
  return lamps;
}

// Everything that moves, drawn over the still picture every frame: lamps, and the place the carried piece belongs to.
export function paintBuildOverlay(s, cut, look = {}) {
  const { t = 0, scale = 1, highlight = null } = look;
  const { w } = cut;
  const still = buildPicture(cut, look);
  const run = ([x, y, long], color, dx = 0, dy = 0) => s.rect((x + dx) * scale, (y + dy) * scale, long * scale, scale, color);
  for (const lamp of still.lamps) {
    lamp.runs ??= { cells: runsOf(lamp.cells, w), glow: [1, 2, 3].map((far) => runsOf(lamp.glow.filter((g) => g[1] === far).map((g) => g[0]), w)) };
    const beat = 0.5 + 0.5 * Math.sin(t * 1.9 + lamp.phase);
    if (Math.sin(t * 5.3 + lamp.phase * 3) > 0.965) continue; // a blink now and then
    const base = lamp.color & 0xffffff;
    [70 + 50 * beat, 34 + 34 * beat, 12 + 20 * beat].forEach((alpha, k) => {
      const color = css(((Math.round(alpha) << 24) | base) >>> 0);
      for (const r of lamp.runs.glow[k]) run(r, color);
    });
    if (beat > 0.55) {
      const shine = css(((Math.round((beat - 0.55) * 190) << 24) | 0xe6fcff) >>> 0);
      for (const r of lamp.runs.cells) run(r, shine);
    }
  }
  const piece = highlight === null ? null : cut.pieces.get(String(highlight));
  if (!piece) return;
  // The place to put it: the piece itself, see-through, in a gold edge that breathes, with corners that close in.
  // Near enough to let go (look.close): green, steady, the corners tight around it.
  const near = Boolean(look.close);
  const beat = 0.5 + 0.5 * Math.sin(t * (near ? 9 : 5));
  const place = placeOf(piece);
  const gold = near ? css(mixPacked(packHex("#5fd86a"), packHex("#d8ffd0"), beat)) : css(mixPacked(packHex("#ffb52e"), packHex("#fff6cf"), beat));
  const wash = css(((Math.round(near ? 60 + 40 * beat : 60 + 80 * beat) << 24) | (near ? 0xa0ffb0 : 0x8ae2ff)) >>> 0);
  for (const [color, runs] of place.body) for (const r of runs) run(r, color, piece.x, piece.y);
  for (const r of place.inside) run(r, wash, piece.x, piece.y);
  for (const r of place.edge) run(r, gold, piece.x, piece.y);
  for (const r of place.rim) run(r, OUTLINE, piece.x, piece.y);
  const rect = (x, y, rw, rh, color) => s.rect(x * scale, y * scale, rw * scale, rh * scale, color);
  const air = near ? 3 : 3 + Math.round((1 - beat) * 2);
  const x0 = piece.x - air;
  const y0 = piece.y - air;
  const x1 = piece.x + piece.w + air - 1;
  const y1 = piece.y + piece.h + air - 1;
  const arm = Math.max(3, Math.min(7, Math.round(Math.min(piece.w, piece.h) * 0.3)));
  for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    for (const [grow, color] of [[1, OUTLINE], [0, gold]]) {
      rect(Math.min(cx, cx + dx * (arm - 1)) - grow, cy - grow, arm + grow * 2, 1 + grow * 2, color);
      rect(cx - grow, Math.min(cy, cy + dy * (arm - 1)) - grow, 1 + grow * 2, arm + grow * 2, color);
    }
  }
}

// Pixels as horizontal runs [x, y, length]: what a canvas draws every frame has to be few rectangles.
function runsOf(cells, w) {
  const out = [];
  let last = null;
  for (const i of [...cells].sort((a, b) => a - b)) {
    const x = i % w;
    const y = (i - x) / w;
    if (last && last[1] === y && last[0] + last[2] === x) last[2] += 1;
    else out.push((last = [x, y, 1]));
  }
  return out;
}
const places = new WeakMap();
function placeOf(piece) {
  let place = places.get(piece);
  if (place) return place;
  const { w, h, data } = piece.picture;
  const W = w + 2; // one pixel of room all round for the rim
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? data[y * w + x] : 0);
  const edge = [];
  const rim = [];
  const inside = [];
  const colors = new Map();
  for (let y = -1; y <= h; y += 1) for (let x = -1; x <= w; x += 1) {
    const code = (y + 1) * W + x + 1;
    const around = at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1);
    if (!at(x, y)) {
      if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) rim.push(code);
    } else if (!around) edge.push(code);
    else {
      inside.push(code);
      const color = css(((150 << 24) | (at(x, y) & 0xffffff)) >>> 0);
      if (!colors.has(color)) colors.set(color, []);
      colors.get(color).push(code);
    }
  }
  const runs = (cells) => runsOf(cells, W).map(([x, y, long]) => [x - 1, y - 1, long]);
  place = { edge: runs(edge), rim: runs(rim), inside: runs(inside), body: [...colors].map(([color, cells]) => [color, runs(cells)]) };
  places.set(piece, place);
  return place;
}

// Both together, for a one-off picture. A page that draws every frame keeps the still picture instead (see buildKey).
export function paintBuild(s, cut, look = {}) {
  paintPicture(s, buildPicture(cut, look), 0, 0, look.scale ?? 1);
  paintBuildOverlay(s, cut, look);
}

// The build, the finished one or the still one of buildPicture, small enough for a card: whole pixels are left out, two or
// three to one, and the blueprint's thin lines stay.
export function fitPicture(picture, wide, high) {
  const k = Math.ceil(Math.max(picture.w / wide, picture.h / high));
  if (k <= 1) return picture;
  const w = Math.ceil(picture.w / k);
  const h = Math.ceil(picture.h / k);
  const data = new Uint32Array(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const votes = new Map();
    let line = 0;
    let there = 0;
    for (let dy = 0; dy < k; dy += 1) for (let dx = 0; dx < k; dx += 1) {
      const color = x * k + dx < picture.w ? picture.data[(y * k + dy) * picture.w + x * k + dx] : 0;
      if (!color) continue;
      there += 1;
      if (color === GHOST_LINE || color === GHOST_OVER) line = color;
      votes.set(color, (votes.get(color) ?? 0) + (color === INK_LINE ? 0.9 : 1));
    }
    if (line) data[y * w + x] = line;
    else if (there * 2 >= k * k) data[y * w + x] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
  return { w, h, data };
}

// ---------------------------------------------------------------- a loose piece

// A picture with a line all round and a little thickness under it, so a cut-out reads as a thing you can hold.
// The picture itself sits at (1, 1) in it.
function carryPicture({ w, h, data }) {
  const W = w + 2;
  const H = h + 4;
  const out = new Uint32Array(W * H);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) out[(y + 1) * W + x + 1] = data[y * w + x];
  const body = out.slice();
  for (let x = 1; x <= w; x += 1) {
    for (let y = 1; y <= h; y += 1) {
      const i = y * W + x;
      if (!body[i] || body[i + W]) continue;
      let color = body[i];
      for (let up = i; up > W && color === INK_LINE && body[up]; up -= W) color = body[up];
      out[i + W] = color === INK_LINE ? INK_LINE : tone(color, -2);
    }
  }
  const solid = out.slice();
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = y * W + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < H - 1 && solid[i + W])) out[i] = INK_LINE;
  }
  return { w: W, h: H, data: out };
}

// Smaller, still pixel art: each new pixel takes the commonest colour of the ones it stands for (lines only when they
// are most of it, or a shrunk piece would turn into a black blob).
function shrinkPicture({ w, h, data }, max) {
  const factor = Math.max(w, h) / max;
  if (factor <= 1) return { w, h, data };
  const W = Math.max(1, Math.round(w / factor));
  const H = Math.max(1, Math.round(h / factor));
  const out = new Uint32Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const x0 = Math.floor((x * w) / W);
    const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / W));
    const y0 = Math.floor((y * h) / H);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / H));
    const votes = new Map();
    let all = 0;
    let there = 0;
    let ink = 0;
    for (let sy = y0; sy < y1; sy += 1) for (let sx = x0; sx < x1; sx += 1) {
      const color = data[sy * w + sx];
      all += 1;
      if (!color) continue;
      there += 1;
      if (color === INK_LINE) ink += 1;
      else votes.set(color, (votes.get(color) ?? 0) + 1);
    }
    if (there < all * 0.35) continue;
    if (ink > there * 0.72 || !votes.size) out[y * W + x] = INK_LINE;
    else out[y * W + x] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
  if (!out.some(Boolean)) out[Math.floor(H / 2) * W + Math.floor(W / 2)] = data.find(Boolean) ?? 0; // a thread: at least a dot
  return { w: W, h: H, data: out };
}

const loose = new WeakMap();
// The picture of a loose piece: { w, h, data }. max: no wider and no higher than this many pixels.
export function piecePicture(piece, { primer = false, max = Infinity } = {}) {
  let made = loose.get(piece);
  if (!made) loose.set(piece, (made = new Map()));
  const key = `${primer ? "p" : "d"}${max}`;
  let out = made.get(key);
  if (out) return out;
  let picture = piece.picture;
  if (primer) picture = { ...picture, data: picture.data.map((color, i) => (color ? primed(color, color === INK_LINE, piece.lights[i]) : 0)) };
  const room = Math.max(1, Math.floor(max) - 4);
  out = Math.max(picture.w, picture.h) > room ? carryPicture(shrinkPicture(picture, room)) : picture === piece.picture ? piece.carry : carryPicture(picture);
  made.set(key, out);
  return out;
}
// Draws the loose piece with its top left corner at x, y; returns the { w, h } it took.
export function paintPiece(s, piece, x, y, { scale = 1, primer = false, max = Infinity } = {}) {
  if (!piece) return { w: 0, h: 0 };
  const picture = piecePicture(piece, { primer, max });
  paintPicture(s, picture, x, y, scale);
  return { w: picture.w * scale, h: picture.h * scale };
}

// ---------------------------------------------------------------- the blueprint sheet

const PAPER = { base: "#1d3f7a", deep: "#17346a", light: "#234a8a", grid: "#24498a", strong: "#2d5899", line: "#dbeeff", soft: "#8fb8ea", faint: "#5b8aca", ink: "#0f2550" };
// One colour per milestone, bright enough to read on blue. More than twelve milestones start over.
export const ZONE_TINTS = ["#ffd166", "#ff8fa3", "#7ff0b8", "#c9a6ff", "#ffab66", "#8fe3ff", "#f27fd0", "#c3f070", "#ffc8b0", "#a0b4ff", "#f4f18b", "#5fe0d0"];
const tintOf = (index) => ZONE_TINTS[index % ZONE_TINTS.length];

// The whole plan on blue paper: lines where something is missing, colour where it's placed, a callout per milestone and
// the one under the cursor in detail. The still part is kept, so calling this every frame is cheap on a gridSurface.
export const SHEET = { w: 600, h: 270 }; // the biggest one; a bigger view shows the table round it
export function paintBlueprintSheet(s, blueprint, cut, { x = 0, y = 0, w = 480, h = 270, status, cursor = 0, t = 0 } = {}) {
  const clean = ready(blueprint);
  w = Math.max(120, Math.min(SHEET.w, Math.floor(w)));
  h = Math.max(90, Math.min(SHEET.h, Math.floor(h)));
  if (!clean || !cut) return;
  const letters = statusLetters(cut, { status });
  const chosen = cut.zones.length ? (((Math.floor(cursor) || 0) % cut.zones.length) + cut.zones.length) % cut.zones.length : -1;
  const key = `${letters}|${chosen}|${w}x${h}`;
  if (cut.sheet?.key !== key) cut.sheet = { key, ...drawSheet(clean, cut, { w, h, letters, chosen }) };
  const sheet = cut.sheet;
  paintPicture(s, sheet, x, y);
  if (chosen < 0) return;
  // What moves: the chosen milestone's edge breathes, and marching dashes run along its line.
  const beat = 0.5 + 0.5 * Math.sin(t * 4);
  const bright = css(mixPacked(packHex(tintOf(chosen)), 0xffffffff, 0.15 + 0.5 * beat));
  for (const [rx, ry, long] of sheet.edge) s.rect(x + rx, y + ry, long, 1, bright);
  sheet.leader.forEach(([lx, ly], k) => {
    if ((k + 6 - (Math.floor(t * 8) % 6)) % 6 < 3) s.px(x + lx, y + ly, "#ffffff");
  });
  if (sheet.dot) {
    const [dx, dy] = sheet.dot;
    const r = 3 + Math.round(beat * 2);
    for (const [ax, ay] of [[-r, 0], [r, 0], [0, -r], [0, r]]) s.px(x + dx + ax, y + dy + ay, bright);
  }
}

// The drawing table round a sheet that doesn't fill the view: dark boards, and the sheet's shadow on them.
export function paintBlueprintTable(s, { x, y, w, h }) {
  for (let row = 0; row * 18 < s.h; row += 1) {
    s.rect(0, row * 18, s.w, 18, row % 2 ? "#2a1d1a" : "#2e201c");
    s.rect(0, row * 18, s.w, 1, "#1c1311");
    for (let k = 0; k < 9; k += 1) s.rect(Math.floor(noise(row, k, 3) * s.w), row * 18 + 4 + Math.floor(noise(row, k, 8) * 11), 14 + Math.floor(noise(row, k, 5) * 40), 1, "#251916");
  }
  s.rect(x + 3, y + 4, w, h, "#0000007a");
}

const progressOf = (cut, letters, ids) => {
  let placed = 0;
  let approved = 0;
  for (const id of ids) {
    const letter = letters[cut.pieces.get(id)?.index ?? -1];
    if (letter === "d" || letter === "p") placed += 1;
    if (letter === "d") approved += 1;
  }
  return { placed, approved, all: ids.length };
};

function drawSheet(blueprint, cut, { w, h, letters, chosen }) {
  const g = gridSurface(w, h);
  const wide = w >= 440 && h >= 250;
  const small = { font: "3x5" };
  const write = (str, x, y, color, options) => text(g, str, x, y, color, options);
  const right = (str, x, y, color, options = small) => text(g, str, x - textWidth(str, options.font), y, color, options);
  const short = (str, font, max) => {
    if (textWidth(str, font) <= max) return str;
    let out = str;
    while (out && textWidth(`${out}…`, font) > max) out = out.slice(0, -1);
    return `${out.trimEnd()}…`;
  };
  const frame = (x, y, fw, fh, color) => {
    g.rect(x, y, fw, 1, color);
    g.rect(x, y + fh - 1, fw, 1, color);
    g.rect(x, y, 1, fh, color);
    g.rect(x + fw - 1, y, 1, fh, color);
  };

  // The paper: a grid, darker towards the edges, creased where it was folded.
  g.rect(0, 0, w, h, PAPER.base);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
    if (edge < 26 && noise(x, y, 5) > 0.25 + edge / 30) g.px(x, y, PAPER.deep);
    else if (noise(x, y, 9) > 0.985) g.px(x, y, PAPER.light);
  }
  const ox = Math.floor(w / 2) % 8;
  for (let x = ox; x < w; x += 8) g.rect(x, 0, 1, h, (x - ox) % 40 === 0 ? PAPER.strong : PAPER.grid);
  for (let y = 6; y < h; y += 8) g.rect(0, y, w, 1, (y - 6) % 40 === 0 ? PAPER.strong : PAPER.grid);
  for (const x of wide ? [Math.floor(w / 3), Math.floor((w * 2) / 3)] : []) {
    g.rect(x, 0, 1, h, "#ffffff1c");
    g.rect(x + 1, 0, 1, h, "#0b1c4038");
  }
  // The border, with the letters and numbers a big drawing is found by.
  frame(3, 3, w - 6, h - 6, PAPER.faint);
  frame(9, 9, w - 18, h - 18, PAPER.line);
  if (wide) {
    for (let k = 0; k < 8; k += 1) {
      const x = 9 + Math.round(((w - 18) * k) / 8);
      const middle = x + Math.round((w - 18) / 16) - 1;
      if (k) for (const y of [4, h - 9]) g.rect(x, y, 1, 5, PAPER.faint);
      // too narrow for letters: a tick in the middle of each field
      for (const y of [6, h - 7]) g.rect(middle, y, 3, 1, PAPER.soft);
    }
    for (let k = 1; k < 5; k += 1) {
      const y = 9 + Math.round(((h - 18) * k) / 5);
      for (const x of [4, w - 9]) g.rect(x, y, 5, 1, PAPER.faint);
    }
  }

  const total = progressOf(cut, letters, cut.taskIds);
  const ground = wide ? 189 : h - 42;
  const left = Math.floor((w - cut.w) / 2);
  const above = ground - cut.h;

  // The drawing itself.
  const scale = wide ? 1 : Math.min(1, (w - 32) / cut.w, (ground - 26) / cut.h);
  const dw = Math.round(cut.w * scale);
  const dh = Math.round(cut.h * scale);
  const dx = wide ? left : Math.floor((w - dw) / 2);
  const dy = wide ? above : ground - dh;
  const drawing = lineDrawing(cut, letters, chosen);
  for (let y = 0; y < dh; y += 1) for (let x = 0; x < dw; x += 1) {
    const color = drawing.data[Math.floor(y / scale) * cut.w + Math.floor(x / scale)];
    if (color) g.px(dx + x, dy + y, css(color));
  }
  // The ground it stands on: a line with hatching under it.
  g.rect(dx - 8, ground, dw + 16, 1, PAPER.line);
  for (let x = dx - 8; x < dx + dw + 6; x += 4) for (let k = 0; k < 3; k += 1) g.px(x + 3 - k, ground + 1 + k, PAPER.faint);

  const leader = [];
  let dot = null;
  const ids = chosen < 0 ? [] : cut.zones[chosen].taskIds;

  if (wide) {
    // The name, as large as it fits.
    const loud = textWidth(blueprint.name, "5x7") * 2 <= 236;
    const middle = Math.floor(w / 2);
    if (loud) {
      const wideName = textWidth(blueprint.name, "5x7");
      const stamp = gridSurface(wideName + 1, 10);
      text(stamp, blueprint.name, 0, 0, "#ffffff");
      const x0 = middle - wideName;
      for (const [move, color] of [[2, PAPER.ink], [0, "#ffffff"]]) for (let y = 0; y < 10; y += 1) for (let x = 0; x <= wideName; x += 1) if (stamp.data[y * (wideName + 1) + x]) g.rect(x0 + x * 2 + move, 14 + y * 2 + move, 2, 2, color);
    } else write(short(blueprint.name, "5x7", 236), middle - Math.floor(Math.min(236, textWidth(blueprint.name, "5x7")) / 2), 17, "#ffffff", { shadow: PAPER.ink });
    const what = short(blueprint.what || "the big build", "3x5", 230);
    // Clear of a tall build: its top may reach right under the name.
    if (above > 40 || !drawing.data.subarray(0, cut.w * 6).some(Boolean)) write(what, middle - Math.floor(textWidth(what, "3x5") / 2), 34, PAPER.soft, small);

    // How big it is, between two arrows.
    const size = `${(cut.w / 16).toFixed(1)} M`;
    const sizeWide = textWidth(size, "3x5");
    const sy = ground + 9;
    g.rect(left, sy - 3, 1, 7, PAPER.soft);
    g.rect(left + cut.w - 1, sy - 3, 1, 7, PAPER.soft);
    g.rect(left + 1, sy, Math.floor((cut.w - sizeWide) / 2) - 5, 1, PAPER.faint);
    g.rect(middle + Math.ceil(sizeWide / 2) + 4, sy, left + cut.w - 1 - middle - Math.ceil(sizeWide / 2) - 4, 1, PAPER.faint);
    for (const k of [1, 2]) {
      g.rect(left + 1 + k, sy - k, 1, k * 2 + 1, PAPER.soft);
      g.rect(left + cut.w - 2 - k, sy - k, 1, k * 2 + 1, PAPER.soft);
    }
    write(size, middle - Math.floor(sizeWide / 2), sy - 2, PAPER.soft, small);

    callouts();
    detail(14, 208, 280, 48);
    titleBlock(300, 204, w - 310, h - 214);
  } else {
    write(short(blueprint.name, "5x7", w - 30), 14, 13, "#ffffff", { shadow: PAPER.ink });
    if (chosen >= 0) {
      const zone = cut.zones[chosen];
      const p = progressOf(cut, letters, ids);
      const count = p.all ? `${p.placed}/${p.all}` : "NO TASKS YET";
      g.rect(14, h - 32, w - 28, 19, "#0f2550b0");
      g.rect(14, h - 32, 2, 19, tintOf(chosen));
      right(count, w - 18, h - 29, tintOf(chosen));
      write(short(`${zone.milestoneId} ${zone.title}`, "3x5", w - 44 - textWidth(count, "3x5")), 20, h - 29, "#ffffff", small);
      bar(20, h - 20, w - 40, 3, p, tintOf(chosen));
    }
  }

  function bar(x, y, long, high, { placed, approved, all }, tint) {
    g.rect(x, y, long, high, PAPER.ink);
    if (!all) return;
    g.rect(x, y, Math.round((long * placed) / all), high, css(mixPacked(packHex(tint), packHex(PAPER.base), 0.45)));
    g.rect(x, y, Math.round((long * approved) / all), high, tint);
  }

  // Names on both sides: the leftmost zones left, the others right, each side in the order of what they point at, so
  // the lines hardly cross.
  function callouts() {
    const zones = cut.zones.map((zone, index) => ({ zone, index }));
    if (!zones.length) return;
    const top = 14;
    const room = 196 - top;
    const full = Math.floor(room / 24);
    const compact = zones.length > full * 2;
    const step = compact ? 13 : 24;
    const fits = Math.floor(room / step) * 2;
    let shown = zones;
    let hidden = 0;
    if (zones.length > fits) {
      const from = Math.max(0, Math.min(zones.length - (fits - 1), chosen - Math.floor(fits / 2)));
      shown = zones.slice(from, from + fits - 1);
      hidden = zones.length - shown.length;
    }
    const sorted = [...shown].sort((a, b) => a.zone.anchor.x - b.zone.anchor.x || a.index - b.index);
    const half = Math.ceil(sorted.length / 2);
    const columns = [sorted.slice(0, half), sorted.slice(half)];
    columns.forEach((list, side) => {
      list.sort((a, b) => a.zone.anchor.y - b.zone.anchor.y || a.index - b.index);
      const wideColumn = 104;
      const x = side ? w - 14 - wideColumn : 14;
      // Each as level with its place as the others leave it.
      const spots = [];
      list.forEach(({ zone }, k) => spots.push(Math.max(top + k * step, (spots[k - 1] ?? -Infinity) + step, Math.min(above + zone.anchor.y - 8, 196 - (list.length - k) * step))));
      list.forEach(({ zone, index }, k) => {
        const y = spots[k];
        const on = index === chosen;
        const tint = tintOf(index);
        const p = progressOf(cut, letters, zone.taskIds);
        const count = p.all ? `${p.placed}/${p.all}` : "-";
        const high = compact ? 11 : 21;
        g.rect(x - 2, y - 2, wideColumn + 4, high, on ? "#0b1c40e0" : "#122c5cb8");
        if (on) frame(x - 2, y - 2, wideColumn + 4, high, tint);
        g.rect(side ? x + wideColumn : x - 2, y - 2, 2, high, tint);
        const ink = on ? "#ffffff" : PAPER.line;
        if (compact) {
          write(zone.milestoneId, x + 3, y + 1, tint, small);
          const idWide = textWidth(zone.milestoneId, "3x5") + 4;
          right(count, x + wideColumn - 3, y + 1, tint);
          write(short(zone.title, "3x5", wideColumn - 12 - idWide - textWidth(count, "3x5")), x + 3 + idWide, y + 1, ink, small);
        } else {
          write(zone.milestoneId, x + 3, y, tint, small);
          right(count, x + wideColumn - 3, y, tint);
          write(short(zone.title, "5x7", wideColumn - 6), x + 3, y + 7, ink);
          bar(x + 3, y + 16, wideColumn - 6, 1, p, tint);
        }
        // The line: out of the box, then straight to the place.
        const from = [side ? x - 3 : x + wideColumn + 2, y + Math.floor(high / 2) - 2];
        const elbow = [from[0] + (side ? -7 : 7), from[1]];
        const to = [left + zone.anchor.x, above + zone.anchor.y];
        const line = [...walk(from, elbow), ...walk(elbow, to)];
        for (const [px, py] of line) g.px(px, py, on ? tint : css(((120 << 24) | (packHex(tint) & 0xffffff)) >>> 0));
        g.rect(to[0] - 2, to[1] - 2, 5, 5, PAPER.ink);
        g.rect(to[0] - 1, to[1] - 1, 3, 3, tint);
        if (on) {
          leader.push(...line);
          dot = to;
        }
      });
    });
    if (hidden) right(`+${hidden} MORE`, w - 16, 199, PAPER.soft);
  }

  // The milestone under the cursor: what of the build it is, and how far its objectives are.
  function detail(x, y, dwide, dhigh) {
    g.rect(x, y, dwide, dhigh, "#0f2550b8");
    frame(x, y, dwide, dhigh, PAPER.faint);
    if (chosen < 0) {
      write("NO MILESTONES YET", x + 8, y + 8, PAPER.line);
      write("Plan the project and every milestone gets its part of this build.", x + 8, y + 20, PAPER.soft, { font: "3x5", maxWidth: dwide - 16 });
      return;
    }
    const zone = cut.zones[chosen];
    const tint = tintOf(chosen);
    const p = progressOf(cut, letters, ids);
    g.rect(x, y, 3, dhigh, tint);
    const count = p.all ? `${p.placed} OF ${p.all} PLACED` : "NO TASKS YET";
    const idWide = textWidth(zone.milestoneId, "5x7");
    write(zone.milestoneId, x + 8, y + 5, tint);
    right(count, x + dwide - 6, y + 6, tint);
    write(short(zone.title, "5x7", dwide - 30 - idWide - textWidth(count, "3x5")), x + 13 + idWide, y + 5, "#ffffff");
    const parts = `YOU BUILD: ${zone.parts.join(", ")}`;
    write(parts, x + 8, y + 16, PAPER.line, { font: "3x5", maxWidth: dwide - 16, maxLines: 1 });
    const lanes = zone.objectives.filter((o) => o.taskIds.length).slice(0, 6);
    if (!lanes.length) return bar(x + 8, y + 27, dwide - 16, 3, p, tint);
    const each = Math.floor((dwide - 16) / (lanes.length > 3 ? 3 : lanes.length));
    lanes.forEach((lane, k) => {
      const lx = x + 8 + (k % 3) * each;
      const ly = y + 25 + Math.floor(k / 3) * 11;
      const q = progressOf(cut, letters, lane.taskIds);
      const n = `${q.placed}/${q.all}`;
      write(short(lane.title || "Tasks", "3x5", each - 12 - textWidth(n, "3x5")), lx, ly, q.placed === q.all ? tint : PAPER.soft, small);
      right(n, lx + each - 6, ly, PAPER.soft);
      bar(lx, ly + 6, each - 6, 2, q, tint);
    });
  }

  // The box every real drawing has in its corner.
  function titleBlock(x, y, bw, bh) {
    g.rect(x, y, bw, bh, "#0f2550d8");
    frame(x, y, bw, bh, PAPER.line);
    const row = y + bh - 13;
    write(short(blueprint.name, "5x7", bw - 12), x + 6, y + 5, "#ffffff");
    const why = blueprint.why || blueprint.what || "";
    write(why, x + 6, y + 16, PAPER.soft, { font: "3x5", maxWidth: bw - 12, maxLines: 2, lineHeight: 7 });
    const many = (n, word) => `${n} ${word}${n === 1 ? "" : "S"}`;
    write(short(`${many(blueprint.parts.length, "PART")}, ${many(cut.zones.length, "MILESTONE")}, ${many(cut.taskIds.length, "PIECE")}`, "3x5", bw - 12), x + 6, row - 13, PAPER.line, small);
    bar(x + 6, row - 6, bw - 12, 3, total, "#ffd166");
    g.rect(x, row, bw, 1, PAPER.line);
    const number = `LX-${String(hashString(blueprint.name) % 9000 + 1000)}`;
    const cells = [["DWG", number], ["SCALE", "1:16"], ["BUILT", total.all ? `${Math.floor((total.placed / total.all) * 100)}%` : "0%"]];
    const cw = Math.floor(bw / 3);
    cells.forEach(([label, value], k) => {
      if (k) g.rect(x + k * cw, row, 1, 13, PAPER.line);
      write(label, x + k * cw + 4, row + 4, PAPER.faint, small);
      right(value, x + (k + 1) * cw - 3 + (k === 2 ? bw - cw * 3 : 0), row + 4, PAPER.line);
    });
  }

  const edge = scale === 1 ? drawing.edge.map(([rx, ry, long]) => [rx + dx, ry + dy, long]) : [];
  return { w, h, data: g.data, edge, leader, dot };
}

function walk([x0, y0], [x1, y1]) {
  const out = [];
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k < n; k += 1) out.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n)]);
  return out;
}

// The build as an engineer draws it: pale lines, the milestone's colour hatched in, the real thing where it's placed.
// edge: the chosen milestone's outline, dashed where other parts will cover it.
function lineDrawing(cut, letters, chosen) {
  const { w, h, raster } = cut;
  const data = new Uint32Array(w * h);
  const count = raster.layers.length;
  const edges = raster.layers.map((_, index) => edgesOf(cut, index));
  const line = packHex(PAPER.line);
  const inner = packHex(PAPER.soft);
  const paper = packHex("#1a3a72");
  const tints = cut.zones.map((_, index) => packHex(tintOf(index)));
  for (let i = 0; i < data.length; i += 1) {
    if (cut.top[i] < 0) continue;
    const x = i % w;
    const y = (i - x) / w;
    let missing = -1;
    let color = 0;
    for (let index = count - 1; index >= 0; index -= 1) {
      const layer = raster.layers[index];
      if (!layer.cells[i]) continue;
      const state = letters[cut.owners[index][i]] ?? "-";
      if (state === "-") {
        if (missing < 0) missing = index;
        continue;
      }
      color = state === "d" ? layer.cells[i] : primed(layer.cells[i], layer.lines[i], layer.lights[i]);
      break;
    }
    if (missing >= 0) {
      const zone = cut.zoneOf[missing][i];
      const tint = zone < 0 ? inner : tints[zone];
      const edge = edges[missing][i];
      const mine = zone === chosen;
      if (color) color = edge === 2 ? mixPacked(color, tint, 0.7) : (x + y) % 4 === 0 ? mixPacked(color, tint, 0.25) : color;
      else if (edge === 2) color = mixPacked(line, tint, 0.35);
      else if (raster.layers[missing].lines[i]) color = mixPacked(paper, inner, mine ? 0.85 : 0.6);
      else if (edge === 1) color = mixPacked(paper, tint, 0.5);
      else color = mixPacked(paper, tint, (x + y) % 4 === 0 ? (mine ? 0.6 : 0.34) : mine ? 0.26 : 0.1);
    }
    data[i] = color;
  }
  const outline = [];
  if (chosen >= 0) {
    const inside = new Uint8Array(w * h);
    cut.zoneOf.forEach((zone, index) => {
      for (let i = 0; i < inside.length; i += 1) if (zone[i] === chosen) inside[i] = Math.max(inside[i], cut.top[i] === index ? 2 : 1);
    });
    for (let i = 0; i < inside.length; i += 1) {
      if (!inside[i]) continue;
      const x = i % w;
      const y = (i - x) / w;
      const rim = x === 0 || y === 0 || x === w - 1 || y === h - 1 || !inside[i - 1] || !inside[i + 1] || !inside[i - w] || !inside[i + w];
      if (rim && (inside[i] === 2 || (x + y) % 6 < 3)) outline.push(i);
    }
  }
  return { data, edge: runsOf(outline, w) };
}

// ---------------------------------------------------------------- the format, for whoever draws one

// A small whole blueprint: the guide's example, and a test keeps it valid.
export const BLUEPRINT_EXAMPLE = {
  version: 1,
  name: "The Slow Boil",
  what: "a teapot house on wheels",
  why: "The project is a tea shop's ordering page: warm, small, and it comes to you.",
  scene: "meadow",
  size: [160, 120],
  palette: { pot: "#3f8f8a", band: "#f2d9a0", wood: "#8a5a34", iron: "#4a5060", brass: "#d9a441", glow: "#ffd76a", roof: "#c8503a" },
  parts: [
    { id: "cart", name: "The cart", milestone: "M01", shapes: [
      { type: "line", points: [[14, 97], [4, 88]], width: 4, color: "wood", shade: "round" },
      { type: "rect", x: 14, y: 94, w: 122, h: 9, color: "wood", shade: "lit", texture: "planks" },
    ] },
    { id: "wheels", name: "The wheels", milestone: "M01", shapes: [
      { type: "ring", cx: 38, cy: 105, r: 15, width: 4, color: "wood", shade: "round", repeat: { dx: 74, dy: 0, count: 2 } },
      { type: "line", points: [[38, 95], [38, 115]], width: 2, color: "wood", repeat: { dx: 74, dy: 0, count: 2 } },
      { type: "line", points: [[28, 105], [48, 105]], width: 2, color: "wood", repeat: { dx: 74, dy: 0, count: 2 } },
      { type: "ellipse", cx: 38, cy: 105, r: 4, color: "brass", shade: "metal", repeat: { dx: 74, dy: 0, count: 2 } },
    ] },
    { id: "handle", name: "The handle", milestone: "M02", shapes: [
      { type: "arc", cx: 32, cy: 64, rx: 20, ry: 22, from: 80, to: 280, width: 7, color: "brass", shade: "metal" },
    ] },
    { id: "spout", name: "The spout", milestone: "M02", shapes: [
      { type: "poly", smooth: true, points: [[104, 60], [124, 54], [132, 34], [150, 26, 1], [154, 33, 1], [143, 46], [134, 70], [106, 84]], color: "pot", shade: "round", axis: "x" },
    ] },
    { id: "pot", name: "The pot", milestone: "M02", shapes: [
      { type: "poly", smooth: true, points: [[46, 34], [96, 34], [118, 62], [112, 88], [98, 95, 1], [44, 95, 1], [30, 88], [24, 62]], color: "pot", shade: "round", axis: "ball" },
      { type: "rect", x: 0, y: 66, w: 160, h: 5, color: "band", shade: "lit", clip: true },
      { type: "ellipse", cx: 34, cy: 68, r: 1.5, color: "roof", clip: true, repeat: { dx: 10, dy: 0, count: 9 } },
    ] },
    { id: "door", name: "The front door", milestone: "M03", shapes: [
      { type: "rect", x: 74, y: 70, w: 16, h: 25, r: [8, 8, 0, 0], color: "roof", shade: "lit", texture: "boards" },
      { type: "ellipse", cx: 86, cy: 84, r: 1, color: "glow", outline: false },
      { type: "rect", x: 71, y: 94, w: 22, h: 4, color: "band", shade: "lit" },
    ] },
    { id: "windows", name: "The round windows", milestone: "M03", shapes: [
      { type: "ellipse", cx: 52, cy: 52, r: 9, color: "brass", shade: "metal" },
      { type: "ellipse", cx: 52, cy: 52, r: 6, color: "glow", light: true, outline: "soft" },
      { type: "rect", x: 51, y: 46, w: 2, h: 12, color: "brass", outline: false },
      { type: "ellipse", cx: 88, cy: 52, r: 6, color: "brass", shade: "metal" },
      { type: "ellipse", cx: 88, cy: 52, r: 4, color: "glow", light: true, outline: "soft" },
    ] },
    { id: "lid", name: "The roof", milestone: "M03", shapes: [
      { type: "rect", x: 88, y: 6, w: 9, h: 24, color: "iron", shade: "round", axis: "y" },
      { type: "rect", x: 86, y: 4, w: 13, h: 4, color: "iron", shade: "metal" },
      { type: "poly", points: [[36, 36], [56, 18], [86, 18], [106, 36]], color: "roof", shade: "lit", texture: "shingles" },
      { type: "ellipse", cx: 71, cy: 14, r: 6, color: "brass", shade: "metal" },
    ] },
  ],
};

// One shape per line: easy to read and to change by hand.
export function blueprintText(blueprint) {
  const flat = (value) => (Array.isArray(value) ? `[${value.map(flat).join(", ")}]` : isObject(value) ? `{ ${Object.entries(value).filter(([, v]) => v !== undefined).map(([key, v]) => `${JSON.stringify(key)}: ${flat(v)}`).join(", ")} }` : JSON.stringify(value));
  const head = Object.entries(blueprint).filter(([key, value]) => key !== "parts" && value !== undefined).map(([key, value]) => `  ${JSON.stringify(key)}: ${flat(value)},`);
  const parts = blueprint.parts.map(({ shapes, ...part }) => {
    const about = Object.entries(part).filter(([, value]) => value !== undefined).map(([key, value]) => `${JSON.stringify(key)}: ${flat(value)}`).join(", ");
    return `    { ${about}, "shapes": [\n${shapes.map((shape) => `      ${flat(shape)}`).join(",\n")}\n    ] }`;
  });
  return `{\n${head.join("\n")}\n  "parts": [\n${parts.join(",\n")}\n  ]\n}\n`;
}

export const BLUEPRINT_GUIDE = `A blueprint is one thing seen from the side, drawn as pixel art from simple shapes. The shading does the work: you say
"a round copper rect", the painter adds light from the top left, shadows and a dark outline.

{ "version": 1, "name": "The Night Courier", "what": "a delivery van", "why": "one sentence", "scene": "harbor",
  "size": [208, 120], "palette": { "body": "#c8402e" },
  "parts": [ { "id": "frame", "name": "The frame", "milestone": "M01", "shapes": [ … ] } ] }

- size: [width, height], ${BUILD_LIMITS.minW}-${BUILD_LIMITS.maxW} by ${BUILD_LIMITS.minH}-${BUILD_LIMITS.maxH} pixels. Fill it. x goes right, y goes DOWN, [0, 0] is the top left corner. The
  thing stands on the bottom edge: its feet, wheels or rock reach y = height.
- name: playful. what: plain words. why: why this thing suits the project. scene (optional): ${BIOME_NAMES.join(", ")}.
- palette: your colours by name, 6 to 12 of them. Anywhere a colour goes: "body", "#c8402e", or a step lighter or darker,
  "body+1" … "body+4", "body-1" … "body-4". Never use the outline's near-black as a material: "#2c2f3a" is dark enough.
- parts: 8 to 16, in the order they are put together. A later part COVERS an earlier one, so what is inside goes first (the
  engine, then the bonnet) and small things on top go last. Every task becomes a piece cut out of a part, so parts are big and
  mostly visible; don't make a part of one thin line. milestone: which milestone builds it.

SHAPES
rect     x, y, w, h, r (corner radius, or [top left, top right, bottom right, bottom left])
ellipse  cx, cy, r (or rx, ry)
poly     points [[x, y], …], smooth: true for curves (a point [x, y, 1] stays a sharp corner)
line     points, width, smooth, cap "round" | "flat": pipes, poles, ropes, arms, legs
ring     cx, cy, r (or rx, ry), width (inwards from r): tyres, wheels, hoops
arc      cx, cy, r (or rx, ry), from, to, width; or fill: true for a slice. Degrees: 0 right, 90 DOWN, 180 left, 270 up,
         so from 180 to 360 is the upper half (a mudguard, a dome with fill)
pixels   x, y, rows ["..aa..", ".aaaa."], colors { "a": "body" }: a face, a badge, a cat
text     x, y, text, font "3x5" | "5x7"
group    shapes, x, y (moves them); outline: true draws one line round all of them together (a tree crown, a cloud)

HOW A SHAPE LOOKS
color    needed on every shape, except with cut or tone.
shade    "flat" (default): lettering, small marks. "lit": flat panels, walls, boxes; a light edge on top, shadow below.
         "round": tubes, barrels, balls, cloth. "metal": chrome, brass, copper, with sharp bands. "glass": windows, with a glint.
         Use lit, round or metal on almost everything big; flat looks unfinished.
axis     which way a round or metal shape lies: "x" a lying tube (light above, shadow under), "y" a standing one (light on the
         left, shadow on the right), "ball" bulges both ways. Left out, it follows the longer side.
texture  ${TEXTURES.join(" ")}. grain: how big, in pixels.
         stripes and checks use color2.
outline  true (default): a dark line inside the edge. "soft": a darker tone of its own colour, for details within a part.
         false: none, for marks and highlights. Or a colour.
light    true: it glows once it is built. Windows, lamps, fire, screens, in warm yellow or cyan.
clip     true: only where this part already has pixels, never over its outline: a stripe round a hull, a belly, dirt.
tone     without color: lightens (1, 2) or darkens (-1, -2) what the part has there: seams, panel lines, shadows under an edge.
cut      true: removes pixels from this part, so what is behind shows: window holes, wheel arches, a gap in a fence.
repeat   { dx, dy, count }: rivets, windows, railings, planks. count includes the first one.
mirror   x: draws it a second time, mirrored around that x. The light stays top left.

HOW TO MAKE IT GOOD
1. Silhouette first: the big shapes alone must say what it is. Use poly with smooth for bodies; three rects are not a car.
2. Big, then middle, then small: a body, its panels and stripe, then handles, bolts and a badge. Every big surface gets a
   seam, a stripe, a texture or a window; no large area stays empty, and no area is noise.
3. One main colour, one that contrasts, one accent, and materials: wood "#8a5a34", iron "#4a5060", steel "#9aa3b2", brass "#d9a441",
   copper "#c0703c", rubber "#2c2f3a", glass "#8fd3ee", lamp "#ffd76a", cream "#f2e6c8", stone "#9a9a94", brick "#a84e38", leaf "#4f8f3a".
4. Everything touches something: no floating pieces. A thing with a round belly gets a cradle, legs or wheels to stand on.
5. Overlap generously. A roof overhangs its walls, a wheel sits in its arch, a pipe starts inside the tank.
6. Not symmetrical: a chimney on one side, a ladder, a flag, a cat.

A SMALL WHOLE EXAMPLE (yours has more parts and more detail)
${blueprintText(BLUEPRINT_EXAMPLE)}`;
