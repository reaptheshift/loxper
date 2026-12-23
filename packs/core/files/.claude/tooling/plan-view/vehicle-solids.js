// Loxper city: how everything on wheels is drawn. Small solid models (boxes, wedges, cylinders) that a tiny ray caster
// draws in flat tones, one ray per pixel, seen from the south and above like the rest of the city. So every heading is a
// true view of one thing (eight to drive in, eight more in between while it turns), and what is in front of the rider or
// the load covers them. The owner's bike and hauler: vehicles.js; everyone else's cars and buses: traffic-art.js.

import { PERSON } from "./city-kit.js";
import { OUTLINE, gridSurface, mix, noise, withAlpha } from "./world-art.js";
import { RIDE_SEAT, paintCharacter, ramp } from "./player-art.js";

export const TAU = Math.PI * 2;
// How much of a ground pixel (north-south) and of a height pixel is seen: a camera about 33° above the ground.
export const GROUND = 0.55;
export const UP = 0.835;

// ---------------------------------------------------------------- solids

// Local axes: x forward, y to the right-hand side, z up; the origin is on the ground under the middle.
// A solid is planes (n·p ≤ d) and at most one quadric; a ray keeps the part inside all of them.
export const plane = (x, y, z, d) => ({ n: [x, y, z], d });
// corners: points around it, only to know which pixels it can touch.
const solid = (planes, quadric, corners, paint, options = {}) => ({ planes, quadric, corners, paint, ...options });
const cornersOf = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z])));

export const box = (x0, x1, y0, y1, z0, z1, paint, options) => solid([plane(1, 0, 0, x1), plane(-1, 0, 0, -x0), plane(0, 1, 0, y1), plane(0, -1, 0, -y0), plane(0, 0, 1, z1), plane(0, 0, -1, -z0)], null, cornersOf(x0, x1, y0, y1, z0, z1), paint, options);

// The planes of a convex outline in two axes (a, b), pushed along the third.
function extrude(points, a, b, along, from, to) {
  const planes = [];
  const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    let nx = q[1] - p[1];
    let ny = p[0] - q[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    let d = nx * p[0] + ny * p[1];
    if (nx * cx + ny * cy > d) [nx, ny, d] = [-nx, -ny, -d];
    const n = [0, 0, 0];
    n[a] = nx;
    n[b] = ny;
    planes.push({ n, d });
  });
  const end = [0, 0, 0];
  end[along] = 1;
  planes.push({ n: end, d: to }, { n: end.map((v) => -v), d: -from });
  const corners = points.flatMap((p) => [from, to].map((v) => {
    const corner = [0, 0, 0];
    [corner[a], corner[b], corner[along]] = [p[0], p[1], v];
    return corner;
  }));
  return [planes, null, corners];
}
export const side = (points, y0, y1, paint, options) => solid(...extrude(points, 0, 2, 1, y0, y1), paint, options); // drawn from the side: [x, z]
export const front = (points, x0, x1, paint, options) => solid(...extrude(points, 1, 2, 0, x0, x1), paint, options); // drawn from the front: [y, z]
export const above = (points, z0, z1, paint, options) => solid(...extrude(points, 0, 1, 2, z0, z1), paint, options); // drawn from above: [x, y]
export const ball = (x, y, z, rx, ry, rz, paint, options) => solid([], { c: [x, y, z], r: [rx, ry, rz] }, cornersOf(x - rx, x + rx, y - ry, y + ry, z - rz, z + rz), paint, options);
export const drum = (axis, c, r, from, to, paint, options = {}) => {
  const n = [0, 0, 0];
  n[axis] = 1;
  const radius = [r, r, r];
  radius[axis] = Infinity;
  const [low, high] = [-1, 1].map((s) => c.map((v, i) => (i === axis ? (s < 0 ? from : to) : v + s * r)));
  return solid([{ n, d: to }, { n: n.map((v) => -v), d: -from }, ...(options.cut ?? [])], { c, r: radius }, cornersOf(low[0], high[0], low[1], high[1], low[2], high[2]), paint, options);
};
export const mirrored = (make) => [make(1), make(-1)];

// A straight limb from one point to another, square in section, ra thick (half) at the first and rb at the second: legs,
// necks, poles, spokes, anything that stands at an angle.
export function beam(a, b, ra, rb, paint, options) {
  const u = b.map((v, i) => v - a[i]);
  const long = Math.hypot(...u) || 1e-6;
  for (let i = 0; i < 3; i += 1) u[i] /= long;
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const unit = (p) => {
    const len = Math.hypot(...p) || 1;
    return p.map((v) => v / len);
  };
  const v = unit(Math.abs(u[1]) > 0.9 ? cross(u, [0, 0, 1]) : cross(u, [0, 1, 0]));
  const w = unit(cross(u, v));
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const planes = [{ n: u, d: dot(u, b) }, { n: u.map((k) => -k), d: -dot(u, a) }];
  const corners = [];
  for (const side of [v, w]) for (const s of [1, -1]) {
    const n = unit(side.map((k, i) => k * s * long + u[i] * (ra - rb)));
    planes.push({ n, d: dot(n, a.map((k, i) => k + side[i] * s * ra)) });
  }
  for (const [p, r] of [[a, ra], [b, rb]]) for (const s of [1, -1]) for (const q of [1, -1]) corners.push(p.map((k, i) => k + v[i] * s * r + w[i] * q * r));
  return solid(planes, null, corners, paint, options);
}

// A thin plate between three or four corners (in order, lying in one plane or nearly): wings, sails, fins, flaps.
export function slab(points, thick, paint, options) {
  const minus = (p, q) => p.map((v, i) => v - q[i]);
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const unit = (p) => p.map((v) => v / (Math.hypot(...p) || 1));
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const middle = [0, 1, 2].map((i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);
  const n = unit(cross(minus(points[1], points[0]), minus(points[2], points[0])));
  const planes = [{ n, d: dot(n, middle) + thick / 2 }, { n: n.map((v) => -v), d: thick / 2 - dot(n, middle) }];
  points.forEach((p, i) => {
    let out = unit(cross(minus(points[(i + 1) % points.length], p), n));
    if (dot(out, minus(middle, p)) > 0) out = out.map((v) => -v);
    planes.push({ n: out, d: dot(out, p) });
  });
  return solid(planes, null, points.flatMap((p) => [1, -1].map((s) => p.map((v, i) => v + (n[i] * s * thick) / 2))), paint, options);
}
// The joint between a hip and a foot (each [x, z]) of a leg with these two lengths; bend: 1 or -1, which way it folds.
export function jointOf([hx, hz], [fx, fz], upper, lower, bend) {
  const d = Math.max(Math.abs(upper - lower) + 0.01, Math.min(upper + lower - 0.01, Math.hypot(fx - hx, fz - hz)));
  const a = Math.acos(Math.max(-1, Math.min(1, (upper * upper + d * d - lower * lower) / (2 * upper * d))));
  const base = Math.atan2(fz - hz, fx - hx) + bend * a;
  return [hx + Math.cos(base) * upper, hz + Math.sin(base) * upper];
}

// ---------------------------------------------------------------- paint

// A paint gives a cell its colour from its tone (1 dark … 5 light) and place: (tone, x, y, z, n, frame) → colour.
export const flat = (color) => {
  const tones = ramp(color);
  return (tone) => tones[tone];
};
// A colour that no light changes: it shines by itself, by day and by night.
export const glow = (color) => Object.assign(() => color, { shines: true });
export const striped = (color, axis, every, line = 1, by = 1) => {
  const tones = ramp(color);
  return (tone, x, y, z) => tones[Math.max(1, ((([x, y, z][axis] % every) + every) % every) < line ? tone - by : tone)];
};
export const rusty = (color, rust = "#a8501e", seed = 3) => {
  const tones = ramp(color);
  const spots = ramp(rust);
  return (tone, x, y, z) => (noise(Math.floor(x / 2.2), Math.floor((y + z * 3) / 2.4), seed) > 0.72 ? spots : tones)[tone];
};
export const hazard = (a, b, axis = 1) => {
  const [ta, tb] = [ramp(a), ramp(b)];
  return (tone, x, y, z) => ((Math.floor(([x, y, z][axis] + z) / 2) % 2 + 2) % 2 ? ta : tb)[tone];
};

// A wheel standing on the ground at (x, y): tyre with a tread, a rim with spokes; both turn with `frame` (0–2).
export function wheel(x, y, r, width, { tyre = "#2b2a33", rim = "#c9ced8", spokes = 5, rimSize = 0.62, lugs = 9, lit = null, z = r } = {}) {
  const rubber = ramp(tyre);
  const metal = ramp(rim);
  return drum(1, [x, 0, z], r, y - width / 2, y + width / 2, (tone, px, py, pz, n, frame) => {
    const angle = Math.atan2(pz - z, px - x) / TAU + 0.5 + frame / 3 / lugs;
    if (Math.abs(n[1]) < 0.5) return lit && Math.abs(py - y) < width * 0.22 ? lit : rubber[Math.floor(angle * lugs * 2) % 2 ? Math.min(4, tone + 1) : Math.max(1, tone - 1)];
    const at = Math.hypot(px - x, pz - z) / r;
    if (lit && at > rimSize && at < rimSize + 0.24) return lit;
    if (at > rimSize) return rubber[at > 0.88 && Math.floor(angle * lugs * 2) % 2 ? 2 : pz > z && px < x ? 4 : 3];
    if (at < 0.2) return metal[2];
    const spin = Math.atan2(pz - z, px - x) / TAU + 0.5 + frame / 3 / spokes;
    return spokes ? (Math.floor(spin * spokes * 2) % 2 ? metal[4] : metal[1]) : metal[at > rimSize - 0.2 ? 2 : 4];
  }, { group: `wheel${x}${y}` });
}
// A caterpillar track (or a snowmobile's belt) along one side.
export function track(points, y0, y1, color = "#2b2a33") {
  const rubber = ramp(color);
  return side(points, y0, y1, (tone, x, y, z, n, frame) => {
    const along = Math.abs(n[1]) > 0.5 ? (z < 2 ? x + frame : z > 4.6 ? x - frame : null) : x + (n[2] > 0 ? -frame : frame);
    if (along === null) return rubber[(((Math.round(x + frame) % 6) + 6) % 6) < 3 ? 4 : 2];
    return rubber[(((Math.floor(along) % 3) + 3) % 3) === 0 ? 1 : Math.min(4, tone + 1)];
  });
}

// ---------------------------------------------------------------- the ray caster

const LIGHT = [-0.5, 0.36, 0.79];
function toneOf(nx, ny, nz) {
  const light = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
  return light > 0.97 ? 5 : light > 0.7 ? 4 : light > 0.22 ? 3 : light > -0.22 ? 2 : 1;
}

// Which way a vehicle's own axes point in the world: forward, to its right, up. tilt: roll leans it to its right, pitch
// lifts its nose (radians), both about the ground under its middle.
function axesOf(angle, tilt) {
  const { roll = 0, pitch = 0 } = tilt ?? {};
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [cp, sp, cr, sr] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const f = [cos * cp, sin * cp, sp];
  const u = [-cos * sp, -sin * sp, cp];
  const r = [-sin, cos, 0];
  return { f, r: r.map((v, i) => v * cr - u[i] * sr), u: u.map((v, i) => v * cr + r[i] * sr) };
}

// solids seen at `angle` → a picture: { w, h, ox, oy (the origin in it), color[], near[] (how close to the viewer), axes }.
function cast(solids, angle, frame, { w, h, ox, oy }, tilt) {
  const axes = axesOf(angle, tilt);
  const { f, r: right, u } = axes;
  const color = new Array(w * h).fill(null);
  const near = new Float32Array(w * h).fill(-Infinity);
  const group = new Array(w * h).fill(null);
  const glass = new Array(w * h).fill(null);
  const bright = new Uint8Array(w * h); // painted with glow()
  // towards the viewer: (0, UP, GROUND), in the vehicle's own axes
  const v = [f, right, u].map((axis) => axis[1] * UP + axis[2] * GROUND);
  for (const item of solids) {
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    for (const [x, y, z] of item.corners) {
      const sx = x * f[0] + y * right[0] + z * u[0] + ox;
      const sy = (x * f[1] + y * right[1] + z * u[1]) * GROUND - (x * f[2] + y * right[2] + z * u[2]) * UP + oy;
      [x0, x1, y0, y1] = [Math.min(x0, sx), Math.max(x1, sx), Math.min(y0, sy), Math.max(y1, sy)];
    }
    for (let py = Math.max(0, Math.floor(y0)); py < Math.min(h, Math.ceil(y1) + 1); py += 1)
      for (let px = Math.max(0, Math.floor(x0)); px < Math.min(w, Math.ceil(x1) + 1); px += 1) {
        const wx = px + 0.5 - ox;
        const wy = (py + 0.5 - oy) / GROUND;
        const o = [wx * f[0] + wy * f[1], wx * right[0] + wy * right[1], wx * u[0] + wy * u[1]];
        const at = py * w + px;
        let lo = -1e9;
        let hi = 1e9;
        let normal = null;
        for (const { n, d } of item.planes) {
          const a = n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
          const b = d - (n[0] * o[0] + n[1] * o[1] + n[2] * o[2]);
          if (Math.abs(a) < 1e-9) {
            if (b < 0) hi = -Infinity;
          } else if (a > 0) {
            if (b / a < hi) {
              hi = b / a;
              normal = n;
            }
          } else if (b / a > lo) lo = b / a;
          if (hi < lo) break;
        }
        if (hi < lo) continue;
        if (item.quadric) {
          const { c, r } = item.quadric;
          let A = 0;
          let B = 0;
          let C = -1;
          for (let i = 0; i < 3; i += 1) {
            const k = 1 / (r[i] * r[i]);
            const f = o[i] - c[i];
            if (!k) continue;
            A += v[i] * v[i] * k;
            B += 2 * v[i] * f * k;
            C += f * f * k;
          }
          const D = B * B - 4 * A * C;
          if (A < 1e-9 ? C > 0 : D < 0) continue;
          if (A >= 1e-9) {
            const root = Math.sqrt(D);
            lo = Math.max(lo, (-B - root) / (2 * A));
            const far = (-B + root) / (2 * A);
            if (far < hi) {
              hi = far;
              normal = [0, 1, 2].map((i) => (o[i] + v[i] * far - c[i]) / (r[i] * r[i]));
              const len = Math.hypot(...normal) || 1;
              normal = normal.map((value) => value / len);
            }
          }
          if (hi < lo) continue;
        }
        if (!normal) continue;
        const [x, y, z] = [o[0] + v[0] * hi, o[1] + v[1] * hi, o[2] + v[2] * hi];
        if (item.hole?.(x, y, z, normal)) continue;
        if (item.glass) {
          if (!glass[at] || hi > glass[at].near) glass[at] = { near: hi, color: item.glass };
          continue;
        }
        if (hi <= near[at]) continue;
        near[at] = hi;
        group[at] = item.group ?? item;
        const [nx, ny, nz] = normal;
        const tone = toneOf(nx * f[0] + ny * right[0] + nz * u[0], nx * f[1] + ny * right[1] + nz * u[1], nx * f[2] + ny * right[2] + nz * u[2]);
        color[at] = item.paint(tone, x, y, z, normal, frame);
        bright[at] = item.paint.shines ? 1 : 0;
      }
  }
  // where one part stands clearly in front of another, the one behind gets a dark line
  const lines = [];
  for (let at = 0; at < color.length; at += 1) {
    if (!color[at]) continue;
    const x = at % w;
    for (const to of [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w])
      if (to >= 0 && to < color.length && color[to] && group[to] !== group[at] && near[to] - near[at] > 2.2) {
        lines.push(at);
        break;
      }
  }
  for (const at of lines) {
    color[at] = mix(color[at], OUTLINE, 0.62);
    bright[at] = 0;
  }
  return { w, h, ox, oy, color, near, glass, axes, bright };
}

export const CHROME = "#c9ced8";
export const DARK = "#2f2e3a";
export const LAMP = "#fff1a8";
export const TAIL = "#ff4b3a";
// A round lamp whose front half shines.
export const lamp = (x, y, z, r, shell = CHROME, shine = LAMP) => {
  const tones = ramp(shell);
  return ball(x, y, z, r, r, r, (tone, px) => (px > x + r * 0.1 ? shine : tones[tone]));
};
// ---------------------------------------------------------------- one picture

const SHADOW = withAlpha(OUTLINE, 0.34);
// The art sees the ground from an angle, the map does not: a vehicle that moves at 45° on the map would point at 29° in
// a true view. So it is drawn turned a little further (54°): it points where it goes and still shows its side.
const LEAN = 1 / Math.tan((54 * Math.PI) / 180);
export const viewOf = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle) * LEAN);
// A view is a picture's number, 0–15 clockwise from east: heading × 2, the odd ones only while turning.
export const VIEWS = 16;
export const seenAngle = (view) => viewOf((view * TAU) / VIEWS);
export const unviewOf = (view) => Math.atan2(Math.sin(view) * LEAN, Math.cos(view));

// The pictures of a set of models. Casting is the slow part (a fraction of a ms), and the same view comes back with every
// blink: the last ones are kept. model(kind, look) → { solids(frame), cycle?, box? }; frames: each kind's picture box and where
// the ground under the middle is in it. cycle: how many pictures its movement has, when its solids themselves move (legs,
// wings); wheels only turn their paint, in three pictures. lean: the name of a tilt { roll, pitch }, from leanOf.
const WHEEL_TURN = 2.6; // px of road per wheel picture
export const blinkOf = (wheel) => Math.floor(wheel / WHEEL_TURN) % 3;
export function pictureBook(model, frames, most = 320) {
  const casts = new Map();
  const same = new Map();
  const seen = new Map();
  const tilts = new Map([[0, null]]);
  function castOf(kind, look, view, frame, lean = 0) {
    const key = `${kind}:${look}:${view}:${frame}:${lean}`;
    let picture = casts.get(key);
    if (picture) casts.delete(key); // the ones in use stay
    else {
      const it = model(kind, look);
      it.parts ??= [];
      const parts = (it.parts[it.cycle ? frame : 0] ??= it.solids(frame));
      picture = cast(parts, seenAngle(view), frame, it.box ?? frames[kind], tilts.get(lean));
      if (casts.size > most) casts.delete(casts.keys().next().value);
    }
    casts.set(key, picture);
    return picture;
  }
  // Some views don't show the wheels turn: such a frame is the first one that looked the same, so one picture has one key.
  function frameOf(kind, look, view, frame, lean = 0) {
    const place = `${kind}:${look}:${view}:${lean}`;
    const key = `${place}:${frame}`;
    let first = same.get(key);
    if (first === undefined) {
      const looks = castOf(kind, look, view, frame, lean).color.join();
      let known = seen.get(place);
      if (!known) seen.set(place, (known = new Map()));
      first = known.get(looks) ?? frame;
      known.set(looks, first);
      same.set(key, first);
    }
    return first;
  }
  // A tilt as a whole number, in steps small enough that nobody sees them. 0: upright.
  function leanOf(tilt) {
    const [roll, pitch] = [Math.round((tilt?.roll ?? 0) * 25), Math.round((tilt?.pitch ?? 0) * 25)];
    const name = roll * 100 + pitch;
    if (!tilts.has(name)) tilts.set(name, { roll: roll / 25, pitch: pitch / 25 });
    return name;
  }
  return { castOf, frameOf, leanOf };
}

// The vehicle's cells with what stands on it, each hidden where the vehicle is in front. of[at]: 0 the vehicle's own cell,
// 1 something on it, 2 something on it that shines.
function layered(picture, items) {
  const { w, h, ox, oy, near } = picture;
  const out = picture.color.slice();
  const { f, r, u } = picture.axes;
  const on = ({ x, y = 0, z }, i) => x * f[i] + y * r[i] + z * u[i];
  const placed = items.map((item) => ({ ...item, wx: on(item, 0), wy: on(item, 1), wz: on(item, 2) })).sort((a, b) => a.wy - b.wy || a.wz - b.wz);
  const front = new Float32Array(w * h).fill(-Infinity);
  const of = new Uint8Array(w * h);
  for (const item of placed) {
    const left = Math.round(ox + item.wx) - item.ax;
    const top = Math.round(oy + item.wy * GROUND - item.wz * UP) - item.ay;
    for (let y = 0; y < item.cells.h; y += 1)
      for (let x = 0; x < item.cells.w; x += 1) {
        const color = item.cells.get(x, y);
        const px = left + x;
        const py = top + y;
        if (!color || px < 0 || py < 0 || px >= w || py >= h) continue;
        const at = py * w + px;
        const depth = (item.wy - (py + 0.5 - oy) / GROUND) / UP;
        if (near[at] > depth + (item.bias ?? 3)) continue;
        out[at] = color;
        front[at] = depth;
        of[at] = item.shines ? 2 : 1;
      }
  }
  return { out, front, of };
}

// The vehicle, what stands on it, the outline and the shadow.
// An item is a flat picture at a point of the vehicle (x, y, z): the rider, a piece. (ax, ay): its cell on that point.
export function compose(s, picture, angle, items, { lift = 0, shadow = null } = {}) {
  const { w, h, ox, oy, near, glass } = picture;
  const { out, front, of: owned } = layered(picture, items);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const { color } = picture;
  for (let at = 0; at < out.length; at += 1) {
    const pane = glass[at];
    if (!pane || pane.near < Math.max(near[at], front[at])) continue;
    out[at] = out[at] ? mix(out[at], pane.color, 0.3) : withAlpha(pane.color, 0.42);
  }
  for (let at = 0; at < out.length; at += 1) {
    const x = at % w;
    const y = Math.floor(at / w);
    let value = out[at];
    if (!value || (value.length > 7 && !color[at])) {
      const touches = (x > 0 && color[at - 1]) || (x < w - 1 && color[at + 1]) || (y > 0 && color[at - w]) || (y < h - 1 && color[at + w]);
      if (touches && !owned[at]) value = OUTLINE;
    }
    if (!value && shadow) {
      const gx = x + 0.5 - ox - 1;
      const gy = (y + 0.5 - oy) / GROUND - 1;
      const lx = (gx * cos + gy * sin - (shadow.x0 + shadow.x1) / 2) / ((shadow.x1 - shadow.x0) / 2);
      const ly = (-gx * sin + gy * cos) / shadow.y;
      if (lx ** 4 + ly ** 4 <= 1) value = SHADOW;
    }
    if (value) s.px(x, y - (value === SHADOW ? 0 : lift), value);
  }
}

// ---------------------------------------------------------------- in the dark

// What shines of a vehicle at night: lamps, lit lines and signs, in the colours their paints give them, place by place.
// Everything painted with glow() does anyway.
const SHINES = {
  any: [LAMP, TAIL, "#fff1c8", "#eafffb"],
  neon: ["#6ff0dc", "#ff5fa2", "#8ff8ea", "#ff8ac0", "#ffcf4d", "#fff6cc", "#ffffff"],
  rust: ["#ffb54d", "#ff6a2a", "#c23a1a"],
  cave: ["#ffd28a", "#ffe0a0", "#ffc46b", "#fff6cc", "#ffbf5f", "#8affea", "#5fe0d0", "#b98af0"],
  rift: ["#8affea", "#c8fff4", "#3fd6c8", "#fff6cc", "#ffffff"],
  orbit: ["#c8f4ff", "#8fe3ff"],
};
// Glass with somebody behind it who has the light on: what each tone of a pane turns into.
const PANES = { "#4f7f96": "#a8672f", "#7fb4cc": "#f2b24e", "#bfe6f5": "#ffe39a", "#ffcf6b": "#ffcf6b", "#fff1a8": "#fff1a8", "#7a4a2a": "#a8672f", "#ffb54d": "#ffb54d", "#ffe0a0": "#ffe0a0", "#dff8ff": "#dff8ff", "#8fe3ff": "#8fe3ff", "#2f6f96": "#3f86ad" };
const tables = new Map();
// cosy: people sit behind its windows. more: other colours that shine on this one.
function tableOf(place, { cosy = false, shines = [] }) {
  const key = `${place}:${cosy}:${shines}`;
  if (!tables.has(key)) {
    const table = new Map([...SHINES.any, ...(SHINES[place] ?? []), ...shines].map((color) => [color, color]));
    if (cosy) for (const [pane, light] of Object.entries(PANES)) if (!table.has(pane)) table.set(pane, light);
    tables.set(key, table);
  }
  return tables.get(key);
}
const STOP = "#ff9a7a"; // a tail light while it brakes
/** Only what shines of a vehicle, on the same cells as compose(). model: { cosy, shines }. */
export function composeGlow(s, picture, items, { place, model, lift = 0, brakes = false }) {
  const { w, h, color, bright } = picture;
  const { out, of } = layered(picture, items);
  const table = tableOf(place, model);
  const lit = new Array(w * h).fill(null);
  for (let at = 0; at < lit.length; at += 1) {
    if (!out[at] || of[at] === 1) continue;
    lit[at] = of[at] === 2 ? (LANTERN_LIT.has(out[at]) ? out[at] : null) : bright[at] ? out[at] : table.get(out[at]) ?? null;
    if (brakes && out[at] === TAIL) lit[at] = STOP;
  }
  const edge = place === "rift"; // over there everything has a line of light round it at night
  for (let at = 0; at < lit.length; at += 1) {
    const x = at % w;
    const y = Math.floor(at / w);
    let value = lit[at];
    if (!value) {
      const beside = [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w].filter((k) => k >= 0 && k < lit.length);
      // the air right around a lamp is bright too; not around a window
      const lamp = beside.find((k) => lit[k] && lit[k] === (out[k] === TAIL && brakes ? STOP : out[k]) && !(out[k] in PANES && model.cosy));
      if (lamp !== undefined) value = withAlpha(lit[lamp], 0.3);
      else if (edge && !out[at] && beside.some((k) => color[k])) value = y < picture.oy - 6 ? "#c9b4ffb0" : "#8f7cf099";
    }
    if (value) s.px(x, y - lift, value);
  }
}
// A small lantern somebody hung on it when it got dark: an item for compose(), at a point of the vehicle.
const LANTERN = ["..k..", ".kck.", "kcccK", "KllLK", "KlwLK", "KllLK", "kcccK", ".kkk."];
const LANTERN_COLORS = { k: OUTLINE, K: OUTLINE, c: "#8a5a30", l: "#ffc46b", L: "#ffe0a0", w: "#fffbe6" };
const LANTERN_LIT = new Set([LANTERN_COLORS.l, LANTERN_COLORS.L, LANTERN_COLORS.w]);
let lanternCells = null;
export function lanternItem({ x, y = 0, z }) {
  if (!lanternCells) {
    lanternCells = gridSurface(5, LANTERN.length);
    LANTERN.forEach((row, py) => [...row].forEach((c, px) => c !== "." && lanternCells.px(px, py, LANTERN_COLORS[c])));
  }
  return { cells: lanternCells, ax: 2, ay: LANTERN.length - 1, x, y, z, bias: 3.4, shines: true };
}

// Which way the rider is drawn in each view.
const RIDER_DIR = ["right", "right", "right", "down", "down", "down", "left", "left", "left", "left", "up", "up", "up", "up", "up", "right"];

// model.pose: "ride" (sits, the hands on something) or "stand" (across the board, as on a skateboard; with `ahead`: looking
// where it goes).
export function riderItem(rider, model, view, { step, bounce }) {
  const cells = gridSurface(PERSON.w, PERSON.h);
  const stands = model.pose === "stand";
  paintCharacter(cells, rider, { dir: RIDER_DIR[stands && !model.ahead ? (view + 4) % VIEWS : view], pose: stands ? "stand" : "ride", step });
  return { cells, ax: RIDE_SEAT.x, ay: (stands ? PERSON.h - 1 : RIDE_SEAT.y) - bounce, x: model.seat.x, y: model.seat.y ?? 0, z: model.seat.z, bias: model.seat.bias ?? 4.6 };
}
