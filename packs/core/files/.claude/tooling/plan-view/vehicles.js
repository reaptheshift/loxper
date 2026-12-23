// Loxper city: what the owner drives. A bike to get around, a hauler with a trailer (prikolica) to carry many pieces;
// each looks different in every environment and drives the same everywhere. Pure: no DOM, same input → same pixels.
//
// The pictures come from small solid models (boxes, wedges, cylinders) that a tiny ray caster draws in flat tones, one
// ray per pixel, seen from the south and above like the rest of the city. So every heading is a true view of one thing
// (eight to drive in, eight more in between while it turns), and what is in front of the rider or the load covers them.

import { BIOMES, PERSON, TRAILER_CAPACITY, VEHICLE_RADIUS } from "./city-kit.js";
import { OUTLINE, gridSurface, mix, noise, withAlpha } from "./world-art.js";
import { RIDE_SEAT, paintCharacter, ramp } from "./player-art.js";
import { paintPiece } from "./build-blueprint.js";

const TAU = Math.PI * 2;
// How much of a ground pixel (north-south) and of a height pixel is seen: a camera about 33° above the ground.
const GROUND = 0.55;
const UP = 0.835;

// ---------------------------------------------------------------- solids

// Local axes: x forward, y to the right-hand side, z up; the origin is on the ground under the middle.
// A solid is planes (n·p ≤ d) and at most one quadric; a ray keeps the part inside all of them.
const plane = (x, y, z, d) => ({ n: [x, y, z], d });
// corners: points around it, only to know which pixels it can touch.
const solid = (planes, quadric, corners, paint, options = {}) => ({ planes, quadric, corners, paint, ...options });
const cornersOf = (x0, x1, y0, y1, z0, z1) => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z])));

const box = (x0, x1, y0, y1, z0, z1, paint, options) => solid([plane(1, 0, 0, x1), plane(-1, 0, 0, -x0), plane(0, 1, 0, y1), plane(0, -1, 0, -y0), plane(0, 0, 1, z1), plane(0, 0, -1, -z0)], null, cornersOf(x0, x1, y0, y1, z0, z1), paint, options);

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
const side = (points, y0, y1, paint, options) => solid(...extrude(points, 0, 2, 1, y0, y1), paint, options); // drawn from the side: [x, z]
const front = (points, x0, x1, paint, options) => solid(...extrude(points, 1, 2, 0, x0, x1), paint, options); // drawn from the front: [y, z]
const above = (points, z0, z1, paint, options) => solid(...extrude(points, 0, 1, 2, z0, z1), paint, options); // drawn from above: [x, y]
const ball = (x, y, z, rx, ry, rz, paint, options) => solid([], { c: [x, y, z], r: [rx, ry, rz] }, cornersOf(x - rx, x + rx, y - ry, y + ry, z - rz, z + rz), paint, options);
const drum = (axis, c, r, from, to, paint, options = {}) => {
  const n = [0, 0, 0];
  n[axis] = 1;
  const radius = [r, r, r];
  radius[axis] = Infinity;
  const [low, high] = [-1, 1].map((s) => c.map((v, i) => (i === axis ? (s < 0 ? from : to) : v + s * r)));
  return solid([{ n, d: to }, { n: n.map((v) => -v), d: -from }, ...(options.cut ?? [])], { c, r: radius }, cornersOf(low[0], high[0], low[1], high[1], low[2], high[2]), paint, options);
};
const mirrored = (make) => [make(1), make(-1)];

// ---------------------------------------------------------------- paint

// A paint gives a cell its colour from its tone (1 dark … 5 light) and place: (tone, x, y, z, n, frame) → colour.
const flat = (color) => {
  const tones = ramp(color);
  return (tone) => tones[tone];
};
const glow = (color) => () => color;
const striped = (color, axis, every, line = 1, by = 1) => {
  const tones = ramp(color);
  return (tone, x, y, z) => tones[Math.max(1, ((([x, y, z][axis] % every) + every) % every) < line ? tone - by : tone)];
};
const rusty = (color, rust = "#a8501e", seed = 3) => {
  const tones = ramp(color);
  const spots = ramp(rust);
  return (tone, x, y, z) => (noise(Math.floor(x / 2.2), Math.floor((y + z * 3) / 2.4), seed) > 0.72 ? spots : tones)[tone];
};
const hazard = (a, b, axis = 1) => {
  const [ta, tb] = [ramp(a), ramp(b)];
  return (tone, x, y, z) => ((Math.floor(([x, y, z][axis] + z) / 2) % 2 + 2) % 2 ? ta : tb)[tone];
};

// A wheel standing on the ground at (x, y): tyre with a tread, a rim with spokes; both turn with `frame` (0–2).
function wheel(x, y, r, width, { tyre = "#2b2a33", rim = "#c9ced8", spokes = 5, rimSize = 0.62, lugs = 9, lit = null, z = r } = {}) {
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
function track(points, y0, y1, color = "#2b2a33") {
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

// solids seen at `angle` → a picture: { w, h, ox, oy (the origin in it), color[], near[] (how close to the viewer) }.
function cast(solids, angle, frame, { w, h, ox, oy }) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const color = new Array(w * h).fill(null);
  const near = new Float32Array(w * h).fill(-Infinity);
  const group = new Array(w * h).fill(null);
  const glass = new Array(w * h).fill(null);
  // towards the viewer: (0, UP, GROUND), in the vehicle's own axes
  const v = [UP * sin, UP * cos, GROUND];
  for (const item of solids) {
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    for (const [x, y, z] of item.corners) {
      const sx = x * cos - y * sin + ox;
      const sy = (x * sin + y * cos) * GROUND - z * UP + oy;
      [x0, x1, y0, y1] = [Math.min(x0, sx), Math.max(x1, sx), Math.min(y0, sy), Math.max(y1, sy)];
    }
    for (let py = Math.max(0, Math.floor(y0)); py < Math.min(h, Math.ceil(y1) + 1); py += 1)
      for (let px = Math.max(0, Math.floor(x0)); px < Math.min(w, Math.ceil(x1) + 1); px += 1) {
        const wx = px + 0.5 - ox;
        const wy = (py + 0.5 - oy) / GROUND;
        const o = [wx * cos + wy * sin, -wx * sin + wy * cos, 0];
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
        const tone = toneOf(normal[0] * cos - normal[1] * sin, normal[0] * sin + normal[1] * cos, normal[2]);
        color[at] = item.paint(tone, x, y, z, normal, frame);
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
  for (const at of lines) color[at] = mix(color[at], OUTLINE, 0.62);
  return { w, h, ox, oy, color, near, glass };
}

// ---------------------------------------------------------------- the bikes

const CHROME = "#c9ced8";
const DARK = "#2f2e3a";
const LAMP = "#fff1a8";
const TAIL = "#ff4b3a";
// A round lamp whose front half shines.
const lamp = (x, y, z, r, shell = CHROME, shine = LAMP) => {
  const tones = ramp(shell);
  return ball(x, y, z, r, r, r, (tone, px) => (px > x + r * 0.1 ? shine : tones[tone]));
};

const BIKES = {
  meadow: {
    name: "Classic motorbike",
    puff: "smoke",
    seat: { x: -2.6, z: 10.2 },
    rack: { x: -10, z: 11.4 },
    exhaust: { x: -11, y: 3, z: 3.6 },
    solids: () => [
      wheel(8.8, 0, 5, 2.6, { spokes: 6 }),
      wheel(-8.6, 0, 5, 3, { spokes: 6 }),
      drum(1, [8.8, 0, 5], 6, -1.8, 1.8, flat("#d63a34"), { cut: [plane(0.35, 0, -1, -5.2)] }),
      drum(1, [-8.6, 0, 5], 6.2, -2, 2, flat("#d63a34"), { cut: [plane(-0.3, 0, -1, -4.4)] }),
      ...mirrored((s) => side([[8.2, 4.6], [9.6, 4.6], [6.4, 14], [5, 14]], s > 0 ? 1.7 : -2.5, s > 0 ? 2.5 : -1.7, flat(CHROME))),
      box(-3.6, 3.4, -2.4, 2.4, 2.6, 7.8, striped("#8a8f9c", 2, 2, 1)),
      drum(1, [-0.4, 0, 4.4], 2.2, -3, 3, flat("#b4bac6")),
      drum(0, [0, 2.9, 3.2], 1.1, -11, 1, flat(CHROME)),
      side([[-6, 6], [4, 7], [4.5, 9.4], [-6.5, 9]], -1.6, 1.6, flat("#3a3a48")),
      ball(2.4, 0, 10.2, 4.6, 2.9, 2.7, (tone, x, y, z) => (z > 9.2 && z < 10.2 && x > -0.6 ? "#f6e6c8" : ramp("#d63a34")[tone])),
      side([[-8.6, 9.6], [-1.4, 9.2], [-1.4, 10.6], [-7.6, 11.4], [-9, 11.2]], -2.3, 2.3, flat("#5a3626")),
      box(3.6, 4.8, -5.4, 5.4, 13.4, 14.4, (tone, x, y) => (Math.abs(y) > 3.4 ? DARK : ramp(CHROME)[tone])),
      lamp(7.6, 0, 11.8, 2.2),
      box(-13.4, -8, -2.8, 2.8, 10.4, 11.2, flat("#8a8f9c")),
      box(-14, -13, -1.2, 1.2, 8, 9.6, glow(TAIL)),
    ],
  },
  sand: {
    name: "Dirt bike",
    puff: "dust",
    seat: { x: -2.4, z: 11.4 },
    rack: { x: -9.8, z: 13 },
    exhaust: { x: -11, y: 2.4, z: 9 },
    solids: () => [
      wheel(9.6, 0, 5.2, 2.4, { spokes: 7, lugs: 7, tyre: "#3a332e", rim: "#b9a88a" }),
      wheel(-8.8, 0, 5.2, 2.8, { spokes: 7, lugs: 7, tyre: "#3a332e", rim: "#b9a88a" }),
      side([[5, 11.6], [14.6, 11], [14, 12.2], [5.4, 13]], -1.6, 1.6, flat("#e0672a")),
      ...mirrored((s) => side([[8.8, 5], [10.4, 5], [6.6, 15], [5.2, 15]], s > 0 ? 1.5 : -2.3, s > 0 ? 2.3 : -1.5, flat("#e0c79a"))),
      side([[-8.6, 4.6], [-1, 5.4], [-1, 7], [-8.4, 6.2]], -1.9, 1.9, flat("#7a6a58")),
      box(-3.4, 3, -2.3, 2.3, 3.4, 8.4, striped("#6f655a", 2, 2, 1)),
      side([[-1, 8], [5.4, 9], [6.2, 13], [0.4, 12.4]], -2.8, 2.8, (tone, x, y, z) => ramp(z > 11 ? "#e0672a" : "#f2e2bc")[tone]),
      side([[-10.4, 11.6], [0.8, 11], [0.8, 12.6], [-10.8, 13]], -1.9, 1.9, flat("#4a3a30")),
      side([[-14.4, 12.4], [-8, 11], [-8, 12], [-14.6, 13.4]], -1.7, 1.7, flat("#e0672a")),
      drum(0, [0, 2.5, 8.6], 1.2, -12, -3, flat("#b9a88a")),
      ...mirrored((s) => box(-11.4, -6.4, s > 0 ? 2.4 : -4.6, s > 0 ? 4.6 : -2.4, 6.4, 11, striped("#a8804a", 2, 5, 1))),
      box(3.8, 5, -5.6, 5.6, 15, 16, (tone, x, y) => (Math.abs(y) > 3.6 ? DARK : ramp("#8a7f70")[tone])),
      side([[7.4, 11.4], [8.6, 11.4], [7.6, 16], [6.6, 16]], -2.6, 2.6, (tone, x, y, z, n) => (n[0] > 0.5 && Math.abs(y) < 1.5 && z < 14 ? LAMP : ramp("#f2e2bc")[tone])),
    ],
  },
  snow: {
    name: "Snowmobile",
    puff: "snow",
    seat: { x: -4, z: 9.2 },
    rack: { x: -12, z: 9.6 },
    exhaust: { x: -15, y: 0, z: 1 },
    solids: () => [
      ...mirrored((s) => box(2, 13, s * 5.4 - 1.3, s * 5.4 + 1.3, 0, 1.3, flat("#e2443f"), { group: `ski${s}` })),
      ...mirrored((s) => side([[12.4, 0], [13.6, 0], [16.4, 3], [15.6, 4], [12.4, 1.3]], s * 5.4 - 1.3, s * 5.4 + 1.3, flat("#e2443f"), { group: `ski${s}` })),
      ...mirrored((s) => box(7.6, 9, s > 0 ? 3 : -5.6, s > 0 ? 5.6 : -3, 1.2, 4.6, flat("#5b6478"))),
      track([[-15, 1.6], [-13, 0], [0, 0], [3, 3], [2, 5], [-14.4, 5]], -3, 3),
      side([[-4, 3.6], [11, 3], [14, 5.4], [12, 8], [3, 12.4], [-2, 10], [-4, 7]], -4.2, 4.2, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 6.4 && z < 8 ? "#f4f8fc" : ramp("#2f6fc4")[tone])),
      side([[-16, 5], [-2, 5], [-2, 9], [-14.6, 9.8]], -3, 3, flat("#38405a")),
      side([[3.4, 12], [5.2, 11.4], [2, 17], [1, 17]], -3.6, 3.6, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      ball(11.8, 0, 7, 2, 2.6, 1.3, (tone, x) => (x > 11.6 ? LAMP : ramp("#2f6fc4")[tone])),
      box(0.2, 1.4, -5, 5, 13, 14, (tone, x, y) => (Math.abs(y) > 3 ? DARK : ramp(CHROME)[tone])),
      box(-17, -16, -2, 2, 6.4, 8, glow(TAIL)),
    ],
  },
  neon: {
    name: "Light bike",
    puff: "spark",
    seat: { x: -3.4, z: 9.4 },
    rack: { x: -11, z: 11.6 },
    exhaust: { x: -12, y: 0, z: 5 },
    solids: () => [
      wheel(9.4, 0, 5.4, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.5 }),
      wheel(-9, 0, 5.4, 3.6, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#ff5fa2", rimSize: 0.5 }),
      side([[-7, 5], [5, 3], [7.4, 6.4], [4, 11], [-3, 9.6], [-8, 9]], -2.6, 2.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.abs(z - 5.6 - x * 0.18) < 0.75 ? "#6ff0dc" : ramp("#4a4182")[tone])),
      side([[4, 7.6], [13, 9.4], [12, 11.4], [6, 14.4], [1, 11.4]], -3, 3, (tone, x, y, z, n) => (n[0] > 0.4 && n[2] < 0.6 && z < 11 ? "#eafffb" : ramp("#544b96")[tone])),
      side([[5.4, 13.6], [8.6, 12.4], [4.6, 17], [3.8, 17]], -2.4, 2.4, glow("#6ff0dc"), { glass: "#6ff0dc" }),
      side([[-9.4, 9.4], [-2, 9], [-2, 10.4], [-13.6, 13.4], [-14, 12.4]], -2, 2, (tone, x, y, z, n) => (n[0] < -0.5 ? "#ff5fa2" : ramp(DARK)[tone])),
      box(3.4, 4.4, -4.6, 4.6, 12.4, 13.4, (tone, x, y) => (Math.abs(y) > 3 ? "#6ff0dc" : ramp("#544b86")[tone])),
    ],
  },
  rust: {
    name: "Iron chopper",
    puff: "smoke",
    seat: { x: -5, z: 8.6 },
    rack: { x: -13, z: 11.8 },
    exhaust: { x: -14, y: 3.4, z: 3.4 },
    solids: () => [
      wheel(12.6, 0, 5.2, 2.2, { spokes: 8, rim: "#a8b0ba" }),
      wheel(-8.6, 0, 5.8, 4.4, { spokes: 5, rim: "#a8b0ba" }),
      ...mirrored((s) => side([[12, 5], [13.4, 5], [4.6, 14], [3.2, 14]], s > 0 ? 1.4 : -2.2, s > 0 ? 2.2 : -1.4, flat(CHROME))),
      drum(1, [-8.6, 0, 5.8], 7, -2.8, 2.8, rusty("#4a4e57"), { cut: [plane(-0.2, 0, -1, -6)] }),
      box(-4.6, 3.6, -3, 3, 2.4, 7.2, striped("#a8b0ba", 0, 2, 1)),
      ...mirrored((s) => drum(0, [0, s * 3.4, 3.2], 1.2, -15, 1, flat("#d9b45a"))),
      side([[-5, 6.4], [5, 8], [5, 10], [-5, 8]], -1.4, 1.4, flat("#3a3f47")),
      ball(1.4, 0, 9.8, 4.4, 2.8, 2.4, rusty("#b5521e", "#7a3512", 9)),
      side([[-9, 8.6], [-2, 7.8], [-2, 9.2], [-8, 9.8], [-9.6, 12.4], [-10.4, 12]], -2.4, 2.4, flat("#4a2a1c")),
      ...mirrored((s) => box(2.6, 3.8, s > 0 ? 3.6 : -4.6, s > 0 ? 4.6 : -3.6, 12, 17, flat(CHROME))),
      box(1.4, 3.4, -5.8, 5.8, 16.4, 17.4, (tone, x, y) => (Math.abs(y) > 3.8 ? DARK : ramp(CHROME)[tone])),
      lamp(6.8, 0, 13, 2),
      box(-16.6, -10, -2.6, 2.6, 11, 11.6, flat("#50545c")),
      box(-16, -15, -1.2, 1.2, 8.4, 10, glow(TAIL)),
    ],
  },
  harbor: {
    name: "Port scooter",
    puff: "smoke",
    seat: { x: -4.4, z: 10.4 },
    rack: { x: -12, z: 11.6 },
    exhaust: { x: -12, y: 2.4, z: 2.4 },
    solids: () => [
      wheel(9, 0, 3.8, 2.6, { spokes: 0, rim: "#f2f7f8" }),
      wheel(-8.4, 0, 3.8, 2.8, { spokes: 0, rim: "#f2f7f8" }),
      side([[6.2, 4], [13, 4.4], [12.4, 7], [9.4, 8.6], [7, 8]], -2.2, 2.2, flat("#3fb5b0")),
      side([[5.6, 3.6], [7.6, 3.6], [6, 14.6], [4.4, 14.6]], -3.8, 3.8, (tone, x, y, z) => (Math.abs(y) < 0.9 && z > 6 ? "#f2f7f8" : ramp("#3fb5b0")[tone])),
      box(-3, 6, -3.2, 3.2, 3, 4.4, flat("#6b7079")),
      side([[-3, 3.4], [-1.4, 9], [-11, 9.4], [-13, 7], [-11.4, 4.6], [-5, 3.4]], -3.6, 3.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 7.4 ? "#f2f7f8" : ramp("#3fb5b0")[tone])),
      side([[-10.4, 9.2], [-1, 9], [-1, 10.6], [-10, 11]], -2.8, 2.8, flat("#8a5a3c")),
      box(3.4, 4.6, -5, 5, 14.6, 15.8, (tone, x, y) => (Math.abs(y) > 3.2 ? DARK : ramp("#3fb5b0")[tone])),
      lamp(5.4, 0, 15, 2, "#f2f7f8"),
      box(-15, -10.4, -2.6, 2.6, 10.4, 11.2, flat(CHROME)),
      box(-13.6, -12.6, -1.4, 1.4, 6.6, 8, glow(TAIL)),
    ],
  },
  orbit: {
    name: "Hover bike",
    puff: "ion",
    hover: 2.6,
    seat: { x: -3, z: 11.4 },
    rack: { x: -11, z: 12.6 },
    exhaust: { x: -14, y: 0, z: 7 },
    solids: () => [
      drum(2, [9, 0, 0], 4.6, 3.4, 6.6, (tone, x, y, z, n, frame) => (n[2] > 0.5 ? (Math.hypot(x - 9, y) < 2.6 ? ["#8fe3ff", "#c8f4ff", "#5fc0ee"][frame] : ramp("#e8ebf2")[tone]) : z < 4.4 ? "#8fe3ff" : ramp("#aab0be")[tone])),
      drum(2, [-9.6, 0, 0], 5, 3.4, 6.8, (tone, x, y, z, n, frame) => (n[2] > 0.5 ? (Math.hypot(x + 9.6, y) < 2.8 ? ["#8fe3ff", "#c8f4ff", "#5fc0ee"][frame] : ramp("#e8ebf2")[tone]) : z < 4.4 ? "#8fe3ff" : ramp("#aab0be")[tone])),
      side([[-9, 6.4], [6, 5.6], [8, 8], [4, 12], [-3, 10.6], [-10, 9.6]], -2.8, 2.8, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 7 && z < 8.6 ? "#f08a3c" : ramp("#e8ebf2")[tone])),
      side([[3, 9], [12, 8], [12.6, 9.4], [6, 14], [2, 12.6]], -2.4, 2.4, (tone, x, y, z, n) => (n[0] > 0.4 && z < 10.6 ? LAMP : ramp("#f08a3c")[tone])),
      side([[-10, 10.6], [-0.6, 10.6], [-0.6, 11.8], [-11, 12.6]], -2.2, 2.2, flat("#3a4a6a")),
      box(3.2, 4.4, -5, 5, 14, 15, (tone, x, y) => (Math.abs(y) > 3.2 ? DARK : ramp("#aab0be")[tone])),
      side([[-15, 11.4], [-10, 9.6], [-10, 11], [-15, 12.6]], -4, 4, (tone, x, y, z, n) => (n[0] < -0.5 ? "#ff7a3a" : ramp("#e8ebf2")[tone])),
    ],
  },
};

// ---------------------------------------------------------------- the haulers

const grille = (color, bars = "#2f2e3a") => {
  const tones = ramp(color);
  return (tone, x, y, z, n) => (n[0] > 0.7 && Math.abs(y) < 3 && Math.floor(z * 1.01) % 2 ? bars : tones[tone]);
};
const driverSeat = (x, z, color = "#5a3626") => [box(x - 2.4, x + 2.6, -3.2, 3.2, z - 2, z, flat(color)), box(x - 4, x - 2.4, -3.2, 3.2, z - 2, z + 4.6, flat(color))];

const HAULERS = {
  meadow: {
    name: "Red tractor",
    puff: "smoke",
    seat: { x: -6.4, z: 13 },
    exhaust: { x: 8.4, y: -2.2, z: 25 },
    hitch: 16,
    solids: () => [
      ...mirrored((s) => wheel(-7, s * 8.2, 8.8, 4.6, { rim: "#f2c53d", rimSize: 0.6, spokes: 4, lugs: 9 })),
      ...mirrored((s) => wheel(11.6, s * 6.6, 5, 3, { rim: "#f2c53d", spokes: 4, lugs: 7 })),
      box(-12, 13, -3.2, 3.2, 4, 8, flat("#3f3f4c")),
      box(10.4, 12.6, -6, 6, 4, 6, flat("#3f3f4c")),
      side([[-0.6, 7], [17, 7.4], [17.6, 9], [17, 15], [14, 16], [-0.6, 17]], -4.2, 4.2, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z < 10 ? (Math.floor(x) % 3 && z < 9 && x > 3 && x < 14 ? "#3f3f4c" : ramp("#d63a34")[tone]) : grille("#d63a34")(tone, x, y, z, n))),
      ...mirrored((s) => lamp(16.6, s * 3, 13.2, 1.5, "#d63a34")),
      ...mirrored((s) => drum(1, [-7, 0, 8.8], 10.2, s > 0 ? 5.6 : -10.8, s > 0 ? 10.8 : -5.6, flat("#c2322e"), { cut: [plane(0.12, 0, -1, -14.4)] })),
      box(-12.4, 0, -5.6, 5.6, 8, 9.4, flat("#8f2a28")),
      ...driverSeat(-6.4, 13),
      side([[-1, 9], [0, 9], [-1.6, 18.4], [-2.6, 18]], -0.6, 0.6, flat("#3f3f4c")),
      ball(-2.6, 0, 18.4, 1.6, 3.2, 0.8, flat("#2f2e3a")),
      drum(2, [8.4, -2.2, 0], 1.1, 15, 25, (tone, x, y, z) => ramp(z > 23 ? "#8a8f9c" : "#3f3f4c")[tone]),
      box(-17, -12, -1.2, 1.2, 5, 6.4, flat("#3f3f4c")),
    ],
  },
  sand: {
    name: "Old pickup",
    puff: "dust",
    seat: { x: -3.4, z: 9.6 },
    exhaust: { x: -18, y: 5, z: 3 },
    hitch: 19,
    solids: () => {
      const body = rusty("#4f9aa6", "#b9692e", 5);
      return [
        ...mirrored((s) => wheel(11.4, s * 7, 5.4, 3.4, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e" })),
        ...mirrored((s) => wheel(-11.4, s * 7, 5.4, 3.4, { spokes: 0, rim: "#e6cd9a", tyre: "#3a332e" })),
        box(-18, 18, -5.4, 5.4, 4, 7, flat("#5a4a3a")),
        side([[5, 6.4], [18.4, 6.4], [18.8, 11], [17, 13], [5, 14]], -5.4, 5.4, (tone, x, y, z, n) => (n[0] > 0.7 && Math.abs(y) < 3 ? (Math.floor(y + 20) % 2 ? "#3a332e" : "#d9c9a4") : body(tone, x, y, z))),
        ...mirrored((s) => drum(1, [11.4, 0, 5.4], 7, s > 0 ? 4.6 : -8.8, s > 0 ? 8.8 : -4.6, body, { cut: [plane(0, 0, -1, -7.4)] })),
        ...mirrored((s) => drum(1, [-11.4, 0, 5.4], 7, s > 0 ? 4.6 : -8.8, s > 0 ? 8.8 : -4.6, body, { cut: [plane(0, 0, -1, -7.4)] })),
        ...mirrored((s) => lamp(18.2, s * 6, 10, 1.7, "#d9c9a4")),
        ...mirrored((s) => box(-6.6, 5.4, s > 0 ? 6 : -7.4, s > 0 ? 7.4 : -6, 5, 13.4, body)),
        box(-18, -6.4, -7, 7, 6.6, 8.4, flat("#8a6a44")),
        ...mirrored((s) => box(-18, -6.4, s > 0 ? 6 : -7.4, s > 0 ? 7.4 : -6, 8, 13, body)),
        box(-18.6, -17.4, -7.4, 7.4, 8, 13, body),
        box(-7.4, -6.2, -7, 7, 8, 14, body),
        ...driverSeat(-3.4, 9.6, "#a3502a"),
        box(18.4, 19.8, -7.4, 7.4, 4.4, 6.4, flat("#d9c9a4")),
        box(4.4, 5.6, -6.6, 6.6, 13.6, 20.4, flat("#d9c9a4"), { hole: (x, y, z) => Math.abs(y) < 5.6 && z < 19.4 }),
        box(4.8, 5.2, -5.6, 5.6, 13.6, 19.4, glow("#d8f0f4"), { glass: "#d8f0f4" }),
        ball(1.6, 0, 14.6, 1, 2.8, 1.6, flat("#3a332e")),
      ];
    },
  },
  snow: {
    name: "Snowcat",
    puff: "snow",
    seat: { x: -3, z: 12 },
    exhaust: { x: -14, y: 0, z: 2 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => track([[-15, 3], [-12.4, 0], [11, 0], [14.6, 3], [13, 6.6], [-13.4, 6.6]], s > 0 ? 5 : -10, s > 0 ? 10 : -5)),
      box(-14, 13, -5.6, 5.6, 4, 8.6, flat("#5b6478")),
      ...mirrored((s) => box(-14.6, 13.6, s > 0 ? 5 : -10.4, s > 0 ? 10.4 : -5, 7, 8.4, flat("#c4342e"))),
      side([[4, 8], [15, 8], [15, 11.4], [12.4, 13.4], [4, 14.4]], -6.4, 6.4, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 10 && z < 11.4 ? "#f4f8fc" : grille("#e2443f")(tone, x, y, z, n))),
      ...mirrored((s) => lamp(14.8, s * 5, 11.4, 1.6, "#f4f8fc")),
      ...mirrored((s) => box(-9.6, 4, s > 0 ? 6 : -7.2, s > 0 ? 7.2 : -6, 8.4, 14, flat("#e2443f"))),
      box(-14, -8.4, -6.8, 6.8, 8.4, 13.4, (tone, x, y, z) => ramp(z < 10 ? "#f4f8fc" : "#e2443f")[tone]),
      ...driverSeat(-3, 12, "#38405a"),
      box(3.4, 4.6, -6.8, 6.8, 14, 21, flat("#38405a"), { hole: (x, y, z) => Math.abs(y) < 5.8 && z < 20 }),
      box(3.8, 4.2, -5.8, 5.8, 14, 20, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      ...mirrored((s) => box(18, 19.4, s > 0 ? 0 : -10.4, s > 0 ? 10.4 : 0, 1, 8, (tone, x, y, z) => (z > 6.8 ? "#fff1a8" : ramp("#f2b23a")[tone]))),
      ...mirrored((s) => box(13, 18.4, s * 4 - 0.8, s * 4 + 0.8, 3.4, 4.8, flat("#5b6478"))),
      ball(-11, 4.4, 14.4, 1.4, 1.4, 1.6, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffd873" : "#ff9a1a")),
    ],
  },
  neon: {
    name: "Electric tug",
    puff: "spark",
    seat: { x: -2, z: 9.6 },
    exhaust: { x: -18, y: 0, z: 6 },
    hitch: 18,
    solids: () => [
      ...mirrored((s) => wheel(11, s * 7.4, 4.8, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.44 })),
      ...mirrored((s) => wheel(-10.6, s * 7.4, 4.8, 3, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#6ff0dc", rimSize: 0.44 })),
      box(-17, 17, -6, 6, 3, 6.4, flat("#2c2749")),
      side([[4.4, 5], [19, 4.6], [19.6, 8], [14, 11.4], [4.4, 14]], -8, 8, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 ? (z > 6.4 && z < 7.8 ? "#6ff0dc" : z < 6 && Math.hypot(x - 11, z - 4.8) < 6 ? "#17142a" : ramp("#5a4fa0")[tone]) : n[0] > 0.8 ? (z > 6 ? "#eafffb" : "#ff5fa2") : ramp("#5a4fa0")[tone])),
      ...mirrored((s) => box(-8, 4.6, s > 0 ? 6.6 : -8, s > 0 ? 8 : -6.6, 4, 12, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 6.4 && z < 7.8 ? "#6ff0dc" : ramp("#5a4fa0")[tone]))),
      box(-18, -7.4, -8, 8, 5.6, 10, (tone, x, y, z, n) => (n[0] < -0.7 && z > 6.6 && z < 8.6 ? "#ff5fa2" : Math.abs(n[1]) > 0.5 && z > 6.4 && z < 7.8 ? "#6ff0dc" : n[2] > 0.7 && Math.floor(x + 40) % 3 === 0 ? "#2c2749" : ramp("#453c7a")[tone])),
      ...driverSeat(-2, 9.6, "#ff5fa2"),
      side([[4.4, 13.8], [9, 12.4], [3, 19.4], [2, 19.4]], -7, 7, glow("#8ff8ea"), { glass: "#8ff8ea" }),
      box(1.4, 3, -7.4, 7.4, 19, 20.2, glow("#6ff0dc")),
      ...mirrored((s) => side([[2, 12], [3.4, 12], [3, 19.4], [1.6, 19.4]], s > 0 ? 6.6 : -7.4, s > 0 ? 7.4 : -6.6, flat("#5a4fa0"))),
    ],
  },
  rust: {
    name: "Iron diesel",
    puff: "smoke",
    seat: { x: -8, z: 13 },
    exhaust: { x: 11, y: 0, z: 26 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => wheel(-8, s * 8.2, 9.4, 4.4, { tyre: "#6b7079", rim: "#a8501e", rimSize: 0.74, spokes: 6, lugs: 8 })),
      ...mirrored((s) => wheel(11.4, s * 6.4, 5, 3, { tyre: "#6b7079", rim: "#a8501e", rimSize: 0.7, spokes: 5, lugs: 6 })),
      box(-13, 14, -3.4, 3.4, 4, 8, flat("#3a3f47")),
      drum(0, [0, 0, 12], 5.4, -1, 16, (tone, x, y, z) => (Math.abs(x - 3.4) < 0.7 || Math.abs(x - 10.6) < 0.7 ? ramp("#d9a13a")[tone] : rusty("#6b7079", "#a8501e", 7)(tone, x, y, z))),
      drum(0, [0, 0, 12], 4.2, 15, 17, (tone, x, y, z) => (Math.hypot(y, z - 12) < 2.2 ? "#ffcf4d" : ramp("#3a3f47")[tone])),
      drum(2, [11, 0, 0], 1.8, 16, 24, flat("#3a3f47")),
      drum(2, [11, 0, 0], 2.6, 24, 26, flat("#a8501e")),
      drum(1, [2.4, 0, 9], 4, 5, 6.6, (tone, x, y, z, n, frame) => (Math.floor((Math.atan2(z - 9, x - 2.4) / TAU + 1 + frame / 12) * 8) % 2 ? ramp("#d9a13a") : ramp("#7d5a1e"))[tone]),
      ...mirrored((s) => drum(1, [-8, 0, 9.4], 10.8, s > 0 ? 5.8 : -10.6, s > 0 ? 10.6 : -5.8, rusty("#8a4a26", "#5a2f18", 4), { cut: [plane(0.1, 0, -1, -15.4)] })),
      box(-13.6, -1, -5.8, 5.8, 8, 9.6, rusty("#50545c")),
      ...driverSeat(-8, 13, "#3a2a22"),
      side([[-3, 9], [-2, 9], [-3.6, 18.6], [-4.6, 18.2]], -0.6, 0.6, flat("#2f2e3a")),
      ball(-4.6, 0, 18.6, 1.6, 3.2, 0.8, flat("#d9a13a")),
      box(-18, -13, -1.2, 1.2, 5, 6.4, flat("#3a3f47")),
    ],
  },
  harbor: {
    name: "Port tug",
    puff: "smoke",
    seat: { x: 0, z: 11 },
    exhaust: { x: -8, y: -6, z: 20 },
    hitch: 17,
    solids: () => [
      ...mirrored((s) => wheel(11, s * 7, 5, 3.4, { spokes: 0, rim: "#d5dde0" })),
      ...mirrored((s) => wheel(-10.6, s * 7, 5, 3.4, { spokes: 0, rim: "#d5dde0" })),
      box(-17, 17, -6, 6, 3.6, 7, flat("#3d4650")),
      box(4, 18.4, -7.8, 7.8, 5.6, 13, (tone, x, y, z, n) => (n[0] > 0.7 ? (z < 7.6 ? hazard("#2f2e3a", "#f2b92a")(3, x, y, z) : Math.abs(y) < 3 && Math.floor(z) % 2 ? "#3d4650" : ramp("#f2b92a")[tone]) : Math.abs(n[1]) > 0.5 && Math.hypot(x - 11, z - 5) < 6 && z < 9.6 ? "#3d4650" : ramp("#f2b92a")[tone])),
      ...mirrored((s) => box(17.8, 19, s * 5.6 - 1.3, s * 5.6 + 1.3, 9.6, 12, glow(LAMP))),
      ...mirrored((s) => box(-5.6, 4.4, s > 0 ? 6.4 : -7.8, s > 0 ? 7.8 : -6.4, 5.6, 13, flat("#f2b92a"))),
      box(-7, -5.4, -7.8, 7.8, 5.6, 14.6, flat("#d99f1e")),
      box(-18, -6.4, -6.4, 6.4, 6.6, 8.6, hazard("#3d4650", "#59636e", 0)),
      ...driverSeat(0, 11, "#3d4650"),
      box(4, 5.2, -7.4, 7.4, 13, 21, flat("#3d4650"), { hole: (x, y, z) => Math.abs(y) < 6.4 && z < 20 }),
      box(4.4, 4.8, -6.4, 6.4, 13, 20, glow("#bfe6f5"), { glass: "#bfe6f5" }),
      box(-6.6, -5.6, -7.6, -6.6, 14, 21, flat("#3d4650")),
      ball(-6.1, -7.1, 22, 1.5, 1.5, 1.7, (tone, x, y, z, n, frame) => (frame === 1 ? "#ffe0a0" : "#ff9a1a")),
    ],
  },
  orbit: {
    name: "Six-wheel rover",
    puff: "dust",
    seat: { x: -2, z: 12.4 },
    exhaust: { x: -16, y: 0, z: 2 },
    hitch: 18,
    solids: () => [
      ...[13, 0, -13].flatMap((x) => mirrored((s) => wheel(x, s * 8, 4.8, 3.6, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }))),
      box(-16, 16, -5.6, 5.6, 5, 8.4, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && Math.floor(x + 40) % 4 < 2 ? ramp("#d9a13a")[tone] : ramp("#aab0be")[tone])),
      ...mirrored((s) => box(-16.4, 16.4, s > 0 ? 5.4 : -6.6, s > 0 ? 6.6 : -5.4, 8, 9.6, flat("#f08a3c"))),
      side([[5, 8], [17, 8], [17.6, 10], [15, 13], [6, 14.6]], -6, 6, (tone, x, y, z, n) => (n[0] > 0.8 && Math.abs(y) > 2.6 ? "#fff1a8" : n[2] > 0.6 && Math.abs(y) < 3 ? ["#3d7bd9", "#2f5fb3"][Math.floor(x + y + 40) % 2] : ramp("#e8ebf2")[tone])),
      ...driverSeat(-2, 12.4, "#3a4a6a"),
      box(-16, -9, -6, 6, 8, 12.6, (tone, x, y, z, n) => (Math.abs(n[1]) > 0.5 && z > 9.6 && z < 11 ? ramp("#f08a3c")[tone] : ramp("#e8ebf2")[tone])),
      drum(2, [-13.4, -4, 0], 0.7, 12, 21, flat("#aab0be")),
      ball(-13, -4, 22.6, 2, 3.4, 2.6, (tone, x) => (x > -12.6 ? ramp("#c3c8d4") : ramp("#ffffff"))[tone]),
      side([[4.6, 14], [6.4, 13.6], [4, 19.6], [3, 19.6]], -5, 5, glow("#8fe3ff"), { glass: "#8fe3ff" }),
      box(-18, -16, -1.2, 1.2, 5.4, 7, flat("#5d6170")),
    ],
  },
};

// ---------------------------------------------------------------- the trailers

// bed: where the load stands (x from the back to the front, y half width, z). The drawbar reaches x = DRAWBAR.
const DRAWBAR = 24;
const drawbar = (color, z = 5.4) => above([[14, 3.4], [DRAWBAR, 0.9], [DRAWBAR, -0.9], [14, -3.4]], z - 1, z + 0.6, flat(color));
const boards = (x0, x1, half, z0, z1, paint, thick = 1.3) => [
  box(x0, x1, half - thick, half, z0, z1, paint),
  box(x0, x1, -half, -half + thick, z0, z1, paint),
  box(x0, x0 + thick, -half, half, z0, z1, paint),
  box(x1 - thick, x1, -half, half, z0, z1, paint),
];
const TRAILERS = {
  meadow: {
    name: "Wooden prikolica",
    bed: { x0: -15, x1: 13, y: 7, z: 8 },
    solids: () => [
      ...mirrored((s) => wheel(-2, s * 10, 5.8, 3, { rim: "#d63a34", spokes: 4, lugs: 8 })),
      box(-3, -1, -9, 9, 5, 6.4, flat("#3f3f4c")),
      box(-17, 15, -8.6, 8.6, 6.4, 8, striped("#a8703a", 1, 3, 1)),
      ...boards(-17, 15, 8.6, 8, 14, (tone, x, y, z) => (Math.abs(Math.abs(x + 1) - 9) < 0.9 ? ramp("#6e4526")[tone] : ramp("#b87f45")[Math.max(1, Math.floor(z) % 3 === 2 ? tone - 1 : tone)])),
      drawbar("#3f3f4c"),
    ],
  },
  sand: {
    name: "Bazaar cart",
    bed: { x0: -14, x1: 12, y: 6.4, z: 9 },
    solids: () => [
      ...mirrored((s) => wheel(-1.4, s * 9.4, 7.4, 2, { tyre: "#7a4a26", rim: "#c99a5e", spokes: 4, rimSize: 0.8, lugs: 5 })),
      box(-2.4, -0.4, -9, 9, 6.4, 8, flat("#5a341a")),
      box(-15.6, 14, -7.8, 7.8, 7.6, 9, striped("#c99a5e", 1, 3, 1)),
      ...boards(-15.6, 14, 7.8, 9, 13, (tone, x, y, z) => ramp(z > 11.8 ? "#c8663a" : Math.floor(x + y + 60) % 4 < 2 ? "#ecd3a4" : "#3d8fa0")[tone], 1.2),
      ...mirrored((s) => above([[13, s * 5], [DRAWBAR, s * 0.9], [DRAWBAR, s * -0.2], [13, s * 3.6]], 7, 8.4, flat("#7a4a26"))),
    ],
  },
  snow: {
    name: "Cargo sled",
    bed: { x0: -15, x1: 12, y: 6.8, z: 6.4 },
    solids: () => [
      ...mirrored((s) => box(-18, 13, s * 7 - 1, s * 7 + 1, 0, 1.6, flat("#e2443f"), { group: `runner${s}` })),
      ...mirrored((s) => side([[12, 0], [13.4, 0], [18.6, 5], [17.6, 6.4], [12, 1.8]], s * 7 - 1, s * 7 + 1, flat("#e2443f"), { group: `runner${s}` })),
      ...[-13, -3, 7].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 7 - 0.7, s * 7 + 0.7, 1.4, 5, flat("#6e4526")))),
      box(-17, 14, -8.2, 8.2, 4.8, 6.4, striped("#b8855a", 0, 4, 1)),
      ...boards(-17, 14, 8.2, 6.4, 10.4, (tone, x, y, z) => ramp(z > 9 ? "#e0b88a" : Math.floor(x + y + 60) % 7 < 2 ? "#6e4526" : "#a87146")[tone], 1.1),
      drawbar("#5b6478", 4.4),
    ],
  },
  neon: {
    name: "Light flatbed",
    bed: { x0: -16, x1: 13, y: 7.4, z: 7.6 },
    solids: () => [
      ...[-10, -2].flatMap((x) => mirrored((s) => wheel(x, s * 7.6, 3.8, 2.6, { tyre: "#201d33", rim: "#3b3460", spokes: 3, lit: "#ff5fa2", rimSize: 0.4 }))),
      box(-18, 15, -8.8, 8.8, 5.4, 7.6, (tone, x, y, z, n) => (n[2] > 0.7 ? (Math.abs(y) > 7.8 || x > 14 || x < -17 ? "#6ff0dc" : Math.floor(x + 60) % 5 === 0 ? "#2c2749" : ramp("#453c7a")[tone]) : z > 6.2 && z < 7.4 ? "#6ff0dc" : ramp("#2c2749")[tone])),
      ...[-17, 13].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 8 - 0.7, s * 8 + 0.7, 7.6, 13, (tone, px, y, z) => (z > 11.6 ? "#ff5fa2" : ramp("#544b86")[tone])))),
      drawbar("#544b86"),
    ],
  },
  rust: {
    name: "Steel tub",
    bed: { x0: -14, x1: 12, y: 6.2, z: 9 },
    solids: () => {
      const steel = rusty("#737983", "#a8501e", 11);
      const wall = (tone, x, y, z) => (z > 14.2 ? ramp("#8b919b")[tone] : Math.floor(x + 60) % 6 === 0 && z > 10 && z < 11.4 ? "#d9a13a" : steel(tone, x, y, z));
      return [
        ...[-8, 4].flatMap((x) => mirrored((s) => wheel(x, s * 7.4, 4.6, 2.6, { tyre: "#3a3f47", rim: "#a8501e", spokes: 4 }))),
        front([[-6, 5], [6, 5], [7.4, 9], [-7.4, 9]], -15, 13, steel),
        ...mirrored((s) => front([[s * 6, 8.4], [s * 7.2, 8.4], [s * 9.4, 15.4], [s * 8, 15.4]], -16, 14, wall)),
        front([[-6.4, 8.4], [6.4, 8.4], [9, 15.4], [-9, 15.4]], -16.4, -15, wall),
        front([[-6.4, 8.4], [6.4, 8.4], [9, 15.4], [-9, 15.4]], 13, 14.4, wall),
        drawbar("#3a3f47"),
      ];
    },
  },
  harbor: {
    name: "Dock trailer",
    bed: { x0: -16, x1: 13, y: 7.4, z: 7.4 },
    solids: () => [
      ...[-11, 8].flatMap((x) => mirrored((s) => wheel(x, s * 7.2, 3.6, 3, { spokes: 0, rim: "#d5dde0" }))),
      box(-18, 15, -8.8, 8.8, 5, 7.4, (tone, x, y, z, n) => (n[2] > 0.7 ? (Math.floor(x + 60) % 4 === 0 ? "#8a8f98" : ramp("#a9b2b8")[tone === 4 ? 3 : tone]) : hazard("#2f2e3a", "#f2b92a", Math.abs(n[0]) > 0.5 ? 1 : 0)(tone, x, y, z))),
      ...[-18, 13.6].flatMap((x) => mirrored((s) => box(x, x + 1.4, s * 8 - 0.8, s * 8 + 0.8, 7.4, 13.4, flat("#f2b92a")))),
      drawbar("#3d4650"),
    ],
  },
  orbit: {
    name: "Cargo bogie",
    bed: { x0: -15, x1: 12, y: 6.8, z: 8.4 },
    solids: () => [
      ...[-10, 6].flatMap((x) => mirrored((s) => wheel(x, s * 8, 4.8, 3.4, { tyre: "#5d6170", rim: "#e8ebf2", spokes: 4, lugs: 7, rimSize: 0.55 }))),
      box(-17, 14, -6.4, 6.4, 6, 8.4, (tone, x, y, z, n) => (n[2] > 0.7 ? ramp(Math.floor(x + 60) % 6 === 0 ? "#8a8e9c" : "#c3c8d4")[tone === 4 ? 3 : tone] : ramp("#d9a13a")[tone])),
      ...boards(-17, 14, 8, 8.4, 12, (tone, x, y, z) => ramp(z < 10 ? "#f08a3c" : Math.floor(x + y + 60) % 8 === 0 ? "#8a8e9c" : "#e8ebf2")[tone], 1.2),
      drawbar("#5d6170"),
    ],
  },
};

const MODELS = { bike: BIKES, hauler: HAULERS, trailer: TRAILERS };
const modelOf = (kind, biome) => MODELS[kind][biome] ?? MODELS[kind].meadow;

// The look of a vehicle in an environment, for signs, the panel and the map.
export function vehicleSkin(biome, kind = "bike") {
  const model = modelOf(kind === "hauler" ? "hauler" : "bike", biome);
  return { kind, biome: BIOMES[biome] ? biome : "meadow", name: model.name, trailer: kind === "hauler" ? modelOf("trailer", biome).name : null, puff: model.puff };
}

// ---------------------------------------------------------------- one picture

// The picture's box and where the ground under the vehicle's middle is in it.
const FRAME = { bike: { w: 56, h: 58, ox: 28, oy: 42 }, hauler: { w: 60, h: 62, ox: 30, oy: 44 }, trailer: { w: 60, h: 60, ox: 30, oy: 40 } };
const SHADOW = withAlpha(OUTLINE, 0.34);
const WHEEL_TURN = 2.6; // px of road per wheel picture
const angleOf = (heading) => (heading * TAU) / 8;
// The art sees the ground from an angle, the map does not: a vehicle that moves at 45° on the map would point at 29° in
// a true view. So it is drawn turned a little further (54°): it points where it goes and still shows its side.
const LEAN = 1 / Math.tan((54 * Math.PI) / 180);
const viewOf = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle) * LEAN);
// A view is a picture's number, 0–15 clockwise from east: heading × 2, the odd ones only while turning.
const VIEWS = 16;
const seenAngle = (view) => viewOf((view * TAU) / VIEWS);
const unviewOf = (view) => Math.atan2(Math.sin(view) * LEAN, Math.cos(view));

// Casting is the slow part (a few ms), and the same view comes back with every blink: keep the last ones.
const CASTS = new Map();
function castOf(kind, biome, view, frame) {
  const key = `${kind}:${MODELS[kind][biome] ? biome : "meadow"}:${view}:${frame}`;
  let picture = CASTS.get(key);
  if (!picture) {
    const model = modelOf(kind, biome);
    model.parts ??= model.solids();
    picture = cast(model.parts, seenAngle(view), frame, FRAME[kind]);
    if (CASTS.size > 320) CASTS.delete(CASTS.keys().next().value);
    CASTS.set(key, picture);
  }
  return picture;
}

// Some views don't show the wheels turn: those frames are the first one, so one picture has one key.
const FRAMES = new Map();
function frameOf(kind, place, view, wheel) {
  const frame = Math.floor(wheel / WHEEL_TURN) % 3;
  const key = `${kind}:${place}:${view}:${frame}`;
  if (!FRAMES.has(key)) {
    const { color } = castOf(kind, place, view, frame);
    let same = 0;
    while (same < frame && !castOf(kind, place, view, same).color.every((cell, i) => cell === color[i])) same += 1;
    FRAMES.set(key, same);
  }
  return FRAMES.get(key);
}

// The vehicle, what stands on it (each hidden where the vehicle is in front), the outline and the shadow.
// An item is a flat picture at a point of the vehicle (x, y, z): the rider, a piece. (ax, ay): its cell on that point.
function compose(s, picture, angle, items, { lift = 0, shadow = null } = {}) {
  const { w, h, ox, oy, near, glass } = picture;
  const out = picture.color.slice();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const placed = items.map((item) => ({ ...item, wx: item.x * cos - (item.y ?? 0) * sin, wy: item.x * sin + (item.y ?? 0) * cos })).sort((a, b) => a.wy - b.wy || a.z - b.z);
  const front = new Float32Array(w * h).fill(-Infinity);
  const owned = new Uint8Array(w * h);
  for (const item of placed) {
    const left = Math.round(ox + item.wx) - item.ax;
    const top = Math.round(oy + item.wy * GROUND - item.z * UP) - item.ay;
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
        owned[at] = 1;
      }
  }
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

// Which way the rider is drawn in each view.
const RIDER_DIR = ["right", "right", "right", "down", "down", "down", "left", "left", "left", "left", "up", "up", "up", "up", "up", "right"];

function riderItem(rider, model, view, { step, bounce }) {
  const cells = gridSurface(PERSON.w, PERSON.h);
  paintCharacter(cells, rider, { dir: RIDER_DIR[view], pose: "ride", step });
  return { cells, ax: RIDE_SEAT.x, ay: RIDE_SEAT.y - bounce, x: model.seat.x, y: 0, z: model.seat.z, bias: 4.6 };
}

// A piece as it stands on the bike's rack or in the trailer: painted by build-blueprint's paintPiece, shrunk to `max`,
// then cut to what was painted, so it stands on its bottom edge whatever margin the painter leaves.
const PIECES = new WeakMap();
function pieceItem(piece, max, at) {
  let known = PIECES.get(piece);
  if (!known) PIECES.set(piece, (known = new Map()));
  let cells = known.get(max);
  if (!cells) {
    const room = max + 8;
    const sheet = gridSurface(room, room);
    (piece.picture ? paintPiece : paintCrate)(sheet, piece, 4, 4, { max });
    let [x0, y0, x1, y1] = [room, room, -1, -1];
    for (let y = 0; y < room; y += 1)
      for (let x = 0; x < room; x += 1)
        if (sheet.get(x, y)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    cells = x1 < 0 ? { w: 0, h: 0, get: () => null } : { w: x1 - x0 + 1, h: y1 - y0 + 1, get: (x, y) => sheet.get(x + x0, y + y0) };
    known.set(max, cells);
  }
  return { cells, ax: cells.w >> 1, ay: cells.h - 1, ...at };
}

// A piece without a picture of its own travels as a crate.
function paintCrate(s, piece, x, y, { max = 14 } = {}) {
  const size = Math.max(6, Math.min(max, 14));
  const seed = [...String(piece?.taskId ?? "")].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const tones = ramp(["#b87f45", "#5f8fb8", "#c8663a", "#6aa05a", "#8b72b8"][seed % 5]);
  s.rect(x, y, size, size, OUTLINE);
  s.rect(x + 1, y + 1, size - 2, size - 2, tones[3]);
  s.rect(x + 1, y + 1, size - 2, 2, tones[4]);
  s.rect(x + size - 3, y + 3, 2, size - 4, tones[2]);
  for (let i = 0; i < size - 4; i += 1) s.px(x + 2 + i, y + size - 3 - i, tones[1]);
}

// A short name for a piece's picture: two pieces that look different never share it.
const PIECE_KEYS = new WeakMap();
function pieceKey(piece) {
  if (!piece || typeof piece !== "object") return String(piece);
  let key = PIECE_KEYS.get(piece);
  if (!key) {
    let sum = 2166136261;
    for (const cell of piece.picture?.data ?? []) sum = Math.imul(sum ^ cell, 16777619);
    key = `${piece.taskId}/${piece.picture?.w ?? 0}x${piece.picture?.h ?? 0}/${(sum >>> 0).toString(36)}`;
    PIECE_KEYS.set(piece, key);
  }
  return key;
}

// Where the pieces stand in the trailer: two rows, two high, the far row a little ahead so that it shows.
const LOAD_SLOTS = Array.from({ length: TRAILER_CAPACITY }, (_, i) => {
  const low = i < TRAILER_CAPACITY / 2;
  const far = i % 2 === 0;
  const ahead = i % 4 < 2;
  return { along: (ahead ? 0.73 : 0.27) + (far ? 0.06 : -0.05), row: far ? -1 : 1, up: low ? 0 : 9 };
});

// ---------------------------------------------------------------- driving

// px, seconds, radians. accel: how it pulls away (less and less towards its top speed); coast: how it slows when you let
// go; brake: when you hold the other way. turn: how fast it comes around; grip: how fast it stops sliding sideways (low =
// drift).
export const DRIVE = {
  bike: { top: 230, boost: 300, loaded: 0.86, accel: 380, coast: 430, brake: 760, turn: 8, grip: 7.5, hitch: 0 },
  hauler: { top: 140, boost: 170, loaded: 0.72, accel: 210, coast: 250, brake: 460, turn: 4.4, grip: 14, hitch: 17 },
};
const TRAILER_LENGTH = DRAWBAR; // from the hitch to the trailer's middle
const FOLD = (100 * Math.PI) / 180; // a trailer folds this far against its hauler, no more
const STEP = 3; // px per movement step: far less than a wall is thick
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const nearest = (angle, count) => ((Math.round((angle / TAU) * count) % count) + count) % count;
const headingOf = (angle) => nearest(angle, 8);
const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
const DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

// The hitch and the trailer are placed as the pictures show them: a length that points north or south looks shorter.
const behind = (x, y, view, length) => ({ x: x - Math.cos(view) * length, y: y - Math.sin(view) * length * GROUND });
const hitchAt = (v) => behind(v.x, v.y, viewOf(v.angle), DRIVE.hauler.hitch);

// kind "bike" or "hauler" (which brings its trailer). dir: a heading 0–7, or "right", "down", "left", "up".
export function createVehicle(kind, { x = 0, y = 0, dir = 0 } = {}) {
  const angle = wrap(typeof dir === "string" ? DIR_ANGLE[dir] ?? 0 : angleOf(finite(dir)));
  const vehicle = { kind: kind === "hauler" ? "hauler" : "bike", x: finite(x), y: finite(y), vx: 0, vy: 0, angle, heading: headingOf(angle), view: nearest(angle, VIEWS), speed: 0, wheel: 0 };
  if (vehicle.kind === "hauler") {
    const hook = hitchAt(vehicle);
    vehicle.trailer = { ...behind(hook.x, hook.y, viewOf(angle), TRAILER_LENGTH), angle, heading: headingOf(angle), view: nearest(angle, VIEWS), wheel: 0 };
  }
  return vehicle;
}

// The trailer hangs on the hitch at a fixed distance and turns by being pulled; it passes over whatever is in the way.
function pullTrailer(v, before) {
  const hook = hitchAt(v);
  const [dx, dy] = [hook.x - before.x, (hook.y - before.y) / GROUND];
  let view = Math.hypot(dx, dy) < 1e-6 ? viewOf(before.angle) : Math.atan2(dy, dx);
  const own = viewOf(v.angle);
  const fold = wrap(view - own);
  if (Math.abs(fold) > FOLD) view = own + Math.sign(fold) * FOLD;
  const at = behind(hook.x, hook.y, view, TRAILER_LENGTH);
  const angle = unviewOf(view);
  return { ...at, angle, heading: steady(angle, before.heading), view: steady(angle, viewNow(before), VIEWS), wheel: before.wheel + Math.hypot(at.x - before.x, at.y - before.y) };
}

// The drawn heading changes only when the angle is clearly past the border, so it never flickers between two pictures.
const steady = (angle, now, count = 8) => (Math.abs(wrap(angle - (now * TAU) / count)) < (TAU / count / 2) * 1.16 ? now : nearest(angle, count));
// The view goes with the heading, also when only the heading was set (a saved or parked vehicle).
function viewNow({ heading = 0, view }) {
  const off = Math.abs((view ?? 99) - heading * 2);
  return off <= 1 || off === VIEWS - 1 ? view : heading * 2;
}

// One moment of driving. input: { dx, dy, boost }, dx and dy from the arrow keys (any length). blocked(x, y, radius) says
// where it can't be. load: how many pieces it carries. Returns a new vehicle; the old one stays as it was.
export function stepVehicle(vehicle, input = {}, dt = 0, blocked = () => false, { load: pieces = input.load ?? 0 } = {}) {
  const v = { ...vehicle, x: finite(vehicle.x), y: finite(vehicle.y), vx: finite(vehicle.vx), vy: finite(vehicle.vy), angle: finite(vehicle.angle, angleOf(vehicle.heading ?? 0)), wheel: finite(vehicle.wheel) };
  const drive = DRIVE[v.kind];
  const radius = VEHICLE_RADIUS[v.kind];
  const time = Math.max(0, Math.min(0.1, finite(dt)));
  const dx = finite(input.dx);
  const dy = finite(input.dy);
  const load = Math.max(0, finite(pieces));
  const pushing = Math.hypot(dx, dy) > 0.01;
  const free = (x, y) => !blocked(x, y, radius);
  // The world may change under a parked vehicle: put it on the nearest free ground.
  if (!free(v.x, v.y)) Object.assign(v, nearestFree(v.x, v.y, free) ?? {});

  let speed = Math.hypot(v.vx, v.vy);
  const top = (input.boost ? drive.boost : drive.top) * (v.kind === "bike" ? (load ? drive.loaded : 1) : 1 - (1 - drive.loaded) * Math.min(1, load / TRAILER_CAPACITY));
  if (pushing) {
    const want = Math.atan2(dy, dx);
    const off = wrap(want - v.angle);
    // it comes around quickly, quicker when slow; when it stands still it turns on the spot
    const rate = drive.turn * (1.7 - 0.7 * Math.min(1, speed / drive.top)) * time;
    v.angle = wrap(v.angle + Math.max(-rate, Math.min(rate, off)));
    const left = Math.abs(wrap(want - v.angle));
    const goal = top * Math.max(left > 2 ? 0 : 0.3, Math.cos(Math.min(left, Math.PI / 2)));
    speed = speed < goal ? Math.min(goal, speed + drive.accel * (1.2 - 0.85 * Math.min(1, speed / top)) * time) : Math.max(goal, speed - drive.brake * time);
  } else speed = Math.max(0, speed - drive.coast * time);
  // the motion follows the nose, a moment later: that moment is the drift
  const grip = 1 - Math.exp(-drive.grip * time);
  const moving = Math.hypot(v.vx, v.vy);
  let ux = Math.cos(v.angle);
  let uy = Math.sin(v.angle);
  if (moving > 1) {
    const mx = v.vx / moving + (ux - v.vx / moving) * grip;
    const my = v.vy / moving + (uy - v.vy / moving) * grip;
    const len = Math.hypot(mx, my);
    if (len > 1e-3) [ux, uy] = [mx / len, my / len];
  }
  v.vx = ux * speed;
  v.vy = uy * speed;

  const from = { x: v.x, y: v.y };
  const steps = Math.max(1, Math.ceil((speed * time) / STEP));
  for (let i = 0; i < steps; i += 1) {
    const mx = (v.vx * time) / steps;
    const my = (v.vy * time) / steps;
    if (free(v.x + mx, v.y + my)) {
      v.x += mx;
      v.y += my;
      continue;
    }
    // along the wall
    const canX = Math.abs(mx) > 1e-6 && free(v.x + mx, v.y);
    const canY = Math.abs(my) > 1e-6 && free(v.x, v.y + my);
    if (canX && (!canY || Math.abs(mx) >= Math.abs(my))) {
      v.x += mx;
      if (!pushing || Math.abs(mx) > Math.abs(my) * 0.3) v.vy *= 0.5;
      continue;
    }
    if (canY) {
      v.y += my;
      if (!pushing || Math.abs(my) > Math.abs(mx) * 0.3) v.vx *= 0.5;
      continue;
    }
    // head on: around a corner when there is a way past it close by, else stop
    const around = pushing ? pastCorner(v, mx, my, radius, free) : null;
    if (!around) {
      v.vx = 0;
      v.vy = 0;
      break;
    }
    v.x = around.x;
    v.y = around.y;
  }
  const gone = Math.hypot(v.x - from.x, v.y - from.y);
  if (time > 0 && gone < speed * time * 0.5) {
    // held back by a wall: the speed is what it really does
    const real = gone / time;
    const now = Math.hypot(v.vx, v.vy);
    if (now > real && now > 1e-6) {
      v.vx *= Math.max(real, Math.min(now, 24)) / now;
      v.vy *= Math.max(real, Math.min(now, 24)) / now;
    }
  }
  v.speed = Math.hypot(v.vx, v.vy);
  if (v.speed < 1) Object.assign(v, { vx: 0, vy: 0, speed: 0 });
  v.wheel += gone;
  v.heading = steady(v.angle, vehicle.heading ?? headingOf(v.angle));
  v.view = steady(v.angle, viewNow(vehicle), VIEWS);
  if (v.trailer) v.trailer = pullTrailer(v, vehicle.trailer);
  return v;
}

// A small step sideways when that opens the way: corners never hold you.
function pastCorner(v, mx, my, radius, free) {
  const len = Math.hypot(mx, my);
  if (len < 1e-6) return null;
  const [ux, uy] = [mx / len, my / len];
  for (let d = 2; d <= radius + 5; d += 2)
    for (const s of [1, -1]) {
      const [sx, sy] = [-uy * s, ux * s];
      if (!free(v.x + sx * d + ux * 2, v.y + sy * d + uy * 2)) continue;
      const slide = Math.min(len, d);
      if (free(v.x + sx * slide, v.y + sy * slide)) return { x: v.x + sx * slide, y: v.y + sy * slide };
    }
  return null;
}

function nearestFree(x, y, free, reach = 160) {
  for (let r = 4; r <= reach; r += 4)
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU;
      const at = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
      if (free(at.x, at.y)) return at;
    }
  return null;
}

// ---------------------------------------------------------------- places on a vehicle (world px)

// Where the rider sits: { x, y } on the ground under them, top: the row above their head (name tags, bubbles).
export function seat(vehicle, biome = "meadow") {
  const model = modelOf(vehicle.kind, biome);
  const at = behind(vehicle.x, vehicle.y, viewOf(vehicle.angle), -model.seat.x);
  return { ...at, top: at.y - model.seat.z * UP - RIDE_SEAT.y };
}
export const hitch = (vehicle) => (vehicle.kind === "hauler" ? hitchAt(vehicle) : null);
export const trailerCentre = (vehicle) => (vehicle.trailer ? { x: vehicle.trailer.x, y: vehicle.trailer.y } : null);

// Where to stand after getting off: beside it, wherever there is room. blocked(x, y) is the walker's own test.
export function getOffSpot(vehicle, blocked = () => false) {
  const r = VEHICLE_RADIUS[vehicle.kind] + 7;
  for (const reach of [r, r + 6, r + 14, r + 24])
    for (const turn of [0.5, -0.5, 0.35, -0.35, 0.65, -0.65, 0, 1]) {
      const a = vehicle.angle + turn * Math.PI;
      const at = { x: Math.round(vehicle.x + Math.cos(a) * reach), y: Math.round(vehicle.y + Math.sin(a) * reach) };
      if (!blocked(at.x, at.y)) return at;
    }
  return { x: Math.round(vehicle.x), y: Math.round(vehicle.y) };
}

// ---------------------------------------------------------------- drawables

const FOOT = { bike: { x: 13, y: 3 }, hauler: { x: 17, y: 9 }, trailer: { x: 15, y: 9 } };
const footOf = (kind, angle) => (Math.abs(Math.sin(angle)) * FOOT[kind].x + Math.abs(Math.cos(angle)) * FOOT[kind].y) * GROUND;

// What to draw for a vehicle. rider: a character or null · load: the trailer's pieces · piece: the one on the bike's rack ·
// step: the rider's step (3 blinks) · night: the lamp lights the road · reducedMotion: no puffs, no bounce.
export function vehicleDrawables(vehicle, { biome = "meadow", t = 0, rider = null, load = [], piece = null, step = 0, night = Boolean(BIOMES[biome]?.night), reducedMotion = false } = {}) {
  const out = [];
  const { kind } = vehicle;
  const view = viewNow(vehicle);
  const place = MODELS[kind][biome] ? biome : "meadow";
  const model = modelOf(kind, place);
  const moving = vehicle.speed > 8;
  const angle = seenAngle(view);
  const frame = frameOf(kind, place, view, vehicle.wheel);
  const box = FRAME[kind];
  const x = Math.round(vehicle.x) - box.ox;
  const y = Math.round(vehicle.y) - box.oy;
  const hover = model.hover ? (reducedMotion ? 1 : 1 + Math.round(0.5 + 0.5 * Math.sin(t * 3))) : 0;
  const bounce = rider && moving && !reducedMotion && !model.hover && Math.floor(vehicle.wheel / WHEEL_TURN) % 3 === 1 ? 1 : 0;
  const riderStep = rider && ((step % 4) + 4) % 4 === 3 ? 3 : 0; // the other steps of a rider look the same
  const carried = kind === "bike" ? piece : null;

  if (night) out.push(lightDrawable(vehicle, model, angle));

  out.push({
    key: `vehicle:${kind}:${place}:${view}:${frame}:${hover}:${bounce}:${rider ? `${riderStep}:${JSON.stringify(rider)}` : "-"}:${carried ? pieceKey(carried) : "-"}`,
    x,
    y,
    w: box.w,
    h: box.h,
    sortY: vehicle.y + footOf(kind, angle),
    layer: 1,
    paint: (s) => {
      const items = [];
      if (rider) items.push(riderItem(rider, model, view, { step: riderStep, bounce }));
      if (carried) items.push(pieceItem(carried, 14, { x: model.rack.x, y: 0, z: model.rack.z, bias: 2 }));
      compose(s, castOf(kind, place, view, frame), angle, items, { lift: hover, shadow: { x0: -FOOT[kind].x, x1: FOOT[kind].x, y: FOOT[kind].y } });
    },
  });

  if (vehicle.trailer) {
    const { trailer } = vehicle;
    const cart = modelOf("trailer", place);
    const pieces = load.filter(Boolean).slice(0, TRAILER_CAPACITY);
    const cartView = viewNow(trailer);
    const turned = frameOf("trailer", place, cartView, trailer.wheel ?? 0);
    const cartAngle = seenAngle(cartView);
    // the pictures turn in steps, the trailer doesn't: hang the drawn bar on the drawn hitch, so they never part
    const hook = behind(Math.round(vehicle.x), Math.round(vehicle.y), angle, DRIVE.hauler.hitch);
    const at = behind(hook.x, hook.y, cartAngle, TRAILER_LENGTH);
    const room = FRAME.trailer;
    out.push({
      key: `trailer:${place}:${cartView}:${turned}:${pieces.map(pieceKey).join(",") || "-"}`,
      x: Math.round(at.x) - room.ox,
      y: Math.round(at.y) - room.oy,
      w: room.w,
      h: room.h,
      sortY: at.y + footOf("trailer", cartAngle),
      layer: 1,
      paint: (s) => {
        const { bed } = cart;
        const items = pieces.map((item, i) => {
          const slot = LOAD_SLOTS[i];
          return pieceItem(item, 13, { x: bed.x0 + (bed.x1 - bed.x0) * slot.along, y: slot.row * bed.y * 0.5, z: bed.z + slot.up, bias: 0.6 });
        });
        compose(s, castOf("trailer", place, cartView, turned), cartAngle, items, { shadow: { x0: -FOOT.trailer.x - 2, x1: FOOT.trailer.x, y: FOOT.trailer.y } });
      },
    });
  }
  if (!reducedMotion) out.push(...puffs(vehicle, model, moving, t, Boolean(rider)));
  return out;
}

// At night the lamp throws a cone on the road, under everything that stands.
function lightDrawable(vehicle, model, angle) {
  const size = 128;
  return {
    key: `vehicle-light:${vehicle.kind}:${viewNow(vehicle)}`,
    x: Math.round(vehicle.x) - size / 2,
    y: Math.round(vehicle.y) - size / 2,
    w: size,
    h: size,
    sortY: vehicle.y - 1,
    layer: 0,
    paint: (s) => {
      const nose = vehicle.kind === "bike" ? 13 : 18;
      const wide = vehicle.kind === "bike" ? 3 : 8;
      for (let py = 0; py < size; py += 1)
        for (let px = 0; px < size; px += 1) {
          const gx = px + 0.5 - size / 2;
          const gy = (py + 0.5 - size / 2) / GROUND;
          const along = gx * Math.cos(angle) + gy * Math.sin(angle) - nose;
          const across = Math.abs(-gx * Math.sin(angle) + gy * Math.cos(angle));
          const far = Math.hypot(along, across);
          const edge = wide + along * 0.34;
          if (along < 0 || far > 42 || across > edge) continue;
          // three soft steps, the borders between them broken up
          const strength = (1 - far / 42) * Math.min(1, (edge - across) / 4 + 0.35) + ((px + py) % 2 ? 0.06 : -0.06);
          const step = strength > 0.6 ? 0.22 : strength > 0.32 ? 0.13 : strength > 0.08 ? 0.06 : 0;
          if (step) s.px(px, py, withAlpha("#fff1a8", step));
        }
    },
  };
}

const PUFF = {
  smoke: { colors: ["#8d8a98", "#b9b6c2", "#d9d6de"], rise: 10, count: 3 },
  dust: { colors: ["#e6cd9a", "#d8b98a", "#c9a878"], rise: 3, count: 4 },
  snow: { colors: ["#ffffff", "#e7edf5", "#c9dcee"], rise: 4, count: 5 },
  spark: { colors: ["#6ff0dc", "#ff5fa2", "#fff1a8"], rise: 1, count: 4 },
  ion: { colors: ["#c8f4ff", "#8fe3ff", "#5fc0ee"], rise: 1, count: 4 },
};
// What it leaves in the air: drawn straight on the frame, a few squares that grow and fade.
function puffs(vehicle, model, moving, t, running) {
  const kind = PUFF[model.puff];
  const stack = model.puff === "smoke";
  if (!moving && !(running && stack)) return [];
  const cos = Math.cos(viewOf(vehicle.angle));
  const sin = Math.sin(viewOf(vehicle.angle));
  const { x: ex, y: ey, z: ez } = model.exhaust;
  const wx = vehicle.x + ex * cos - ey * sin;
  const wy = vehicle.y + (ex * sin + ey * cos) * GROUND;
  const { colors } = kind;
  return [{
    key: null,
    sortY: vehicle.y + footOf(vehicle.kind, vehicle.angle) + (Math.sin(vehicle.angle) < -0.3 ? 1 : -1),
    layer: 1,
    paint: (s) => {
      const count = moving ? kind.count : 2;
      for (let i = 0; i < count; i += 1) {
        const clock = t * (moving ? 2.2 : 0.9) + i / count;
        const age = clock - Math.floor(clock);
        const wob = noise(i, Math.floor(clock), 7) - 0.5;
        const back = moving ? age * Math.min(20, vehicle.speed * 0.09) : 0;
        const px = Math.round(wx - cos * back + wob * 6 * age * (model.puff === "smoke" ? 0.6 : 1.4));
        const py = Math.round(wy - ez * UP - sin * back * GROUND - age * kind.rise);
        const size = model.puff === "spark" || model.puff === "ion" ? 1 : age < 0.3 ? 1 : age < 0.75 ? 2 : 3;
        s.rect(px - (size >> 1), py - (size >> 1), size, size, withAlpha(colors[(i + Math.floor(clock)) % colors.length], 0.85 * (1 - age * 0.8)));
      }
    },
  }];
}
