// Loxper city: the big build. The blueprint format (docs/plan/blueprint.json), checking it, drawing it as pixel art,
// cutting it into one piece per task, and painting it: on the pedestal, as a loose piece, on blue paper.
// Pure: no DOM, no network, the same input always gives the same picture. Nothing here throws on a broken blueprint.
//
// How a blueprint works: parts lie on top of each other in assembly order (the first goes in first, later ones cover
// it), and every part is a list of shapes. Coordinates are pixels from the top left; the build stands on the bottom
// edge. BLUEPRINT_GUIDE at the end of this file explains the whole format to whoever writes one.

import { OUTLINE, createRandom, hashString, noise, parseColor, text, textWidth, wrapText } from "./world-art.js";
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
      else to = 0xff2c1046; // reds, oranges, yellows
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
  line: ["points", "width", "smooth", "x1", "y1", "x2", "y2"],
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

const ready = (blueprint) => (blueprint && checked.has(blueprint) ? blueprint : validateBlueprint(blueprint).blueprint);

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

// A line of some width with round ends. One pixel wide: a clean staircase, never a double step.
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
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / long));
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
    const wide = size + 1;
    const across = x + (row % 2 ? wide >> 1 : 0);
    const at = mod(across, wide);
    const down = mod(y, size);
    const tile = noise(Math.floor(across / wide), row, 13);
    const own = tile < 0.2 ? -0.5 : tile > 0.82 ? 0.5 : 0;
    if (kind === "scales") {
      const rim = Math.abs(at - (wide - 1) / 2) / (wide / 2);
      const edge = size - 1 - Math.round(rim * rim * (size - 1) * 0.9);
      return down === edge ? -1.25 : down < edge ? own + (down === 0 ? 0.5 : 0) : own - 0.5;
    }
    if (down === size - 1) return -1.25;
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
    const foot = Math.max(1, Math.round(long * 0.2));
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
