// Loxper city: random builds. One generator per kind of thing; each makes a blueprint (see build-blueprint.js) with its
// own proportions, colours, sub-kinds and extras, so two projects hardly ever build the same. Pure: a seed is a build.
//
// Conventions: the build stands on y = H, faces right when it has a front, and its parts come in the order you'd
// really put them together. Colours are palette names (MATERIALS plus the build's own paint); "wood-1" is one step darker.

import { createRandom, hashString } from "./world-art.js";
import { BIOME_NAMES } from "./city-kit.js";

// ---------------------------------------------------------------- shapes, short

const R = (x, y, w, h, color, more) => ({ type: "rect", x, y, w, h, color, ...more });
const E = (cx, cy, rx, ry, color, more) => ({ type: "ellipse", cx, cy, rx, ry, color, ...more });
const P = (points, color, more) => ({ type: "poly", points, color, ...more });
const S = (points, color, more) => ({ type: "poly", points, color, smooth: true, ...more });
const L = (points, width, color, more) => ({ type: "line", points, width, color, ...more });
const O = (cx, cy, r, width, color, more) => ({ type: "ring", cx, cy, rx: r, ry: r, width, color, ...more });
const A = (cx, cy, rx, ry, from, to, width, color, more) => ({ type: "arc", cx, cy, rx, ry, from, to, width, color, ...more });
const D = (cx, cy, rx, ry, color, more) => ({ type: "arc", cx, cy, rx, ry, from: 180, to: 360, fill: true, color, ...more }); // a dome on y = cy
const G = (shapes, more) => ({ type: "group", shapes: shapes.flat(Infinity).filter(Boolean), ...more });
const X = (x, y, w, h, more) => ({ type: "rect", x, y, w, h, cut: true, ...more });
const TXT = (x, y, string, color, more) => ({ type: "text", x, y, text: string, color, ...more });
const dim = (x, y, w, h, tone = -1, more) => ({ type: "rect", x, y, w, h, tone, ...more }); // a shadow (or a shine) on what's there
const B = { outline: false }; // bare: no line around it
const lit = { shade: "lit" };
const round = { shade: "round" };
const metal = { shade: "metal" };
const glass = { shade: "glass" };
const glow = { light: true, outline: false };
const part = (id, name, ...shapes) => ({ id, name, shapes: shapes.flat(Infinity).filter(Boolean) });

// ---------------------------------------------------------------- materials and paint

const MATERIALS = {
  steel: "#9aa5b4", iron: "#5b6272", dark: "#363a4a", rubber: "#2f2f3d", brass: "#dca63e", copper: "#c4713d", gold: "#f2bd42",
  wood: "#a3673a", oak: "#7f4c2c", pine: "#c8935a", stone: "#aaa49a", slate: "#6c7488", brick: "#b5563c", plaster: "#f0e3c6",
  glass: "#8ed2ee", night: "#2b3558", lamp: "#ffdf70", red: "#e2473c", green: "#57c46a", ember: "#ff8f3a", cream: "#f5e9cc", white: "#eef1f5",
  leaf: "#569d43", pine2: "#2f7350", rope: "#d6b67c", canvas: "#e9dcbc", leather: "#8a4a30", grass: "#6fae4c", earth: "#8a5f3a", sea: "#3f8fc0",
};
// main, second, accent: paint that goes together.
const PAINT = [
  ["#c8402e", "#f3e6c8", "#f2bd42"], ["#2f5fb3", "#f3e6c8", "#e2473c"], ["#1f8f80", "#f5ecd6", "#ff9a3c"], ["#e0a030", "#6b3f2a", "#f5ecd6"],
  ["#3f7d4a", "#f3e6c8", "#e0a030"], ["#7a4fb0", "#f4d3e4", "#f2bd42"], ["#5aa9d6", "#f4f6f8", "#e2473c"], ["#4a5064", "#ff9a3c", "#c9d2dc"],
  ["#7cc7a8", "#f8f4e6", "#ec6f5e"], ["#8c2f3f", "#ecc56a", "#f3e6c8"], ["#ec7a2c", "#f7f2e4", "#2f4f8f"], ["#e8ecf2", "#2f5fb3", "#e2473c"],
  ["#3b3b4c", "#f2bd42", "#e2473c"], ["#e07a9a", "#fbf3e6", "#2f8f95"], ["#7f8a3f", "#e6d3a0", "#c8402e"], ["#a48ad0", "#f6efdc", "#5b3b86"],
  ["#d8553f", "#3f4a63", "#f3e6c8"], ["#2f8fa8", "#fff1cf", "#f2bd42"],
];
const ROOFS = ["#b5482f", "#8f3a4a", "#4f6d86", "#3f7d6a", "#6b4a86", "#c07a32", "#5a5f74", "#a8432c", "#2f6f8f"];
const WALLS = ["#f0e3c6", "#e8c9a0", "#f4f1e8", "#d9a07a", "#b9d0c4", "#e9d9a0", "#d7b6b0", "#bfcbd8", "#e2b45a"];

function dice(seed) {
  const n = createRandom(seed);
  const r = {
    n,
    int: (a, b) => a + Math.floor(n() * (b - a + 1)),
    pick: (list) => list[Math.floor(n() * list.length)],
    chance: (p) => n() < p,
    some: (list, count) => {
      const rest = [...list];
      const out = [];
      while (rest.length && out.length < count) out.push(rest.splice(Math.floor(n() * rest.length), 1)[0]);
      return out;
    },
  };
  return r;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const polar = (cx, cy, r, degrees) => [Math.round(cx + r * Math.cos((degrees * Math.PI) / 180)), Math.round(cy + r * Math.sin((degrees * Math.PI) / 180))];

// ---------------------------------------------------------------- things many builds share

const dots = (x, y, dx, dy, count, color = "dark") => R(x, y, 1, 1, color, { ...B, repeat: { dx, dy, count } });

function wheel(cx, cy, r, { tyre = "rubber", rim = "steel", spokes = 0, band = null, hub = "steel+1", fat = 0.4 } = {}) {
  const inner = Math.max(3, Math.round(r * (1 - fat)));
  const out = [E(cx, cy, r, r, tyre, round)];
  if (band) out.push(E(cx, cy, inner + 2, inner + 2, band, B));
  out.push(E(cx, cy, inner, inner, rim, metal));
  for (let k = 0; k < spokes; k += 1) out.push(L([polar(cx, cy, Math.max(1, r * 0.15), (360 / spokes) * k - 90), polar(cx, cy, inner - 2, (360 / spokes) * k - 90)], 1, `${rim}-3`, B));
  const knob = Math.max(2, Math.round(r * 0.18));
  out.push(E(cx, cy, knob, knob, hub, round));
  return out;
}
// An open wheel you can look through: carts, trains, carousels.
function spokeWheel(cx, cy, r, { color = "wood", rim = 3, spokes = 8, hub = color, turn = 0, shade = "round" } = {}) {
  const out = [];
  for (let k = 0; k < spokes; k += 1) out.push(L([[cx, cy], polar(cx, cy, r - 1, (360 / spokes) * k + turn)], r > 13 ? 2 : 1, color, { shade }));
  out.push(O(cx, cy, r, rim, color, { shade }));
  const knob = Math.max(2, Math.round(r * 0.22));
  out.push(E(cx, cy, knob, knob, hub, round));
  return out;
}
function gear(cx, cy, r, teeth, color, { hole = "dark", spokes = 0 } = {}) {
  const points = [];
  const step = 360 / teeth;
  for (let k = 0; k < teeth; k += 1) for (const [at, far] of [[-0.3, r - 3], [-0.2, r], [0.2, r], [0.3, r - 3]]) {
    const a = ((k + at) * step * Math.PI) / 180;
    points.push([Math.round((cx + far * Math.cos(a)) * 2) / 2, Math.round((cy + far * Math.sin(a)) * 2) / 2]);
  }
  const out = [P(points, color, { shade: "round", axis: "ball" })];
  if (r > 9) out.push(O(cx, cy, r - 5, 1, `${color}-1`, B));
  for (let k = 0; k < spokes; k += 1) {
    const [hx, hy] = polar(cx, cy, r * 0.52, (360 / spokes) * k + 20);
    out.push(E(hx, hy, Math.max(1.5, r * 0.14), Math.max(1.5, r * 0.14), hole, B));
  }
  out.push(E(cx, cy, Math.max(2, Math.round(r * 0.22)), Math.max(2, Math.round(r * 0.22)), hole, { outline: "soft" }));
  return out;
}
// A window with a frame, a cross and a sill. on: the light is on inside.
function pane(x, y, w, h, { frame = "cream", on = true, cross = true, sill = true, arch = false, color = on ? "lamp" : "glass" } = {}) {
  const inside = on ? { light: true, shade: "flat", outline: "soft" } : { shade: "glass", outline: "soft" };
  const out = [];
  if (arch) {
    const r = w / 2;
    out.push(P(archPoints(x, y, w, h), frame, lit));
    out.push(P(archPoints(x + 2, y + 2, w - 4, h - 3), color, inside));
    if (cross && w > 7) out.push(R(x + Math.floor(r) - (w % 2 ? 0 : 1), y + 2, w % 2 ? 1 : 2, h - 3, frame, B));
  } else {
    out.push(R(x, y, w, h, frame, lit));
    out.push(R(x + 1, y + 1, w - 2, h - 2, color, inside));
    if (cross) {
      if (w >= 8) out.push(R(x + Math.floor(w / 2) - (w % 2 ? 0 : 1), y + 1, w % 2 ? 1 : 2, h - 2, frame, B));
      if (h >= 9) out.push(R(x + 1, y + Math.floor(h / 2) - 1, w - 2, 1, frame, B));
    }
  }
  if (sill) out.push(R(x - 1, y + h - 1, w + 2, 3, frame, lit));
  return out;
}
function archPoints(x, y, w, h) {
  const r = w / 2;
  const up = Math.min(r, h - 1);
  const out = [[x, y + h]];
  for (let k = 0; k <= 8; k += 1) {
    const a = Math.PI + (Math.PI * k) / 8;
    out.push([x + r + r * Math.cos(a), y + up + up * Math.sin(a)]);
  }
  out.push([x + w, y + h]);
  return out;
}
const flag = (x, y, long, high, color, way = 1) => [
  L([[x, y], [x, y + high + 12]], 1, "iron"),
  S([[x + way, y, 1], [x + way * long * 0.4, y - 1], [x + way * long, y + 2, 1], [x + way * long * 0.82, y + high * 0.55, 1], [x + way * long, y + high + 1, 1], [x + way * long * 0.4, y + high - 1], [x + way, y + high, 1]], color, lit),
];
function ladder(x, y0, y1, wide, color = "steel") {
  const rungs = Math.max(1, Math.floor((y1 - y0 - 2) / 5));
  return [R(x + 1, y0 + 3, wide - 2, 2, color, { outline: "soft", repeat: { dx: 0, dy: 5, count: rungs } }), R(x, y0, 3, y1 - y0, color), R(x + wide - 3, y0, 3, y1 - y0, color)];
}
// Bushy leaves: a few balls under one outline.
function crown(cx, cy, rx, ry, color, r) {
  const balls = [E(cx, cy, rx * 0.72, ry * 0.74, color, { ...round, texture: "leaves" })];
  const count = Math.max(5, Math.round((rx + ry) / 6));
  for (let k = 0; k < count; k += 1) {
    const a = (Math.PI * 2 * k) / count + r.n() * 0.5;
    const size = 0.34 + r.n() * 0.14;
    balls.push(E(Math.round(cx + Math.cos(a) * rx * 0.62), Math.round(cy + Math.sin(a) * ry * 0.58), Math.round(rx * size), Math.round(ry * size * 1.1), color, { ...round, texture: "leaves", tone: Math.sin(a) > 0.4 ? -1 : 0 }));
  }
  balls.push(E(Math.round(cx - rx * 0.16), Math.round(cy - ry * 0.22), Math.round(rx * 0.44), Math.round(ry * 0.42), color, { ...round, texture: "leaves" }));
  return G(balls, { outline: true });
}

// ---------------------------------------------------------------- vehicles

function car(r) {
  const style = r.pick(["sedan", "coupe", "wagon", "van", "pickup", "beetle", "hotrod", "cabrio"]);
  const [main, second, accent] = r.pick(PAINT);
  const shape = {
    sedan: { rear: 0.13, back: 0.27, front: 0.55, screen: 0.7, roof: 29, belt: 34 },
    coupe: { rear: 0.08, back: 0.36, front: 0.5, screen: 0.7, roof: 25, belt: 31 },
    wagon: { rear: 0.02, back: 0.06, front: 0.55, screen: 0.7, roof: 29, belt: 34 },
    van: { rear: 0.01, back: 0.03, front: 0.74, screen: 0.88, roof: 42, belt: 40 },
    pickup: { rear: 0.4, back: 0.43, front: 0.6, screen: 0.72, roof: 31, belt: 36 },
    beetle: { rear: 0.12, back: 0.34, front: 0.55, screen: 0.69, roof: 30, belt: 34 },
    hotrod: { rear: 0.1, back: 0.13, front: 0.4, screen: 0.47, roof: 27, belt: 36 },
    cabrio: { rear: 0.3, back: 0.32, front: 0.6, screen: 0.66, roof: 24, belt: 32 },
  }[style];
  const W = 224;
  const wr = style === "hotrod" ? 23 : r.int(18, 21);
  const fr = style === "hotrod" ? 16 : wr;
  const x0 = 10;
  const x1 = 214;
  const long = x1 - x0;
  const roofHigh = shape.roof + r.int(-2, 3);
  const extra = r.pick({ sedan: ["rack", "taxi", "none"], coupe: ["spoiler", "none", "stripe"], wagon: ["rack", "surf", "rack"], van: ["surf", "awning", "rack"], pickup: ["cargo", "cargo", "lamps"], beetle: ["rack", "surf", "none"], hotrod: ["flames"], cabrio: ["none", "stripe", "surf"] }[style]);
  const over = { rack: 18, taxi: 11, surf: 11, spoiler: 4, lamps: 8 }[extra] ?? 3;
  const H = clamp(12 + shape.belt + roofHigh + over + 6, 80, 144);
  const floor = H - 12;
  const belt = floor - shape.belt;
  const roof = belt - roofHigh;
  const at = (f) => Math.round(x0 + long * f);
  const rearWheel = at(style === "van" ? 0.18 : style === "hotrod" ? 0.16 : 0.2);
  const frontWheel = at(style === "van" ? 0.8 : style === "hotrod" ? 0.85 : 0.79);
  const wy = H - wr;
  const fy = H - fr;
  const { rear, back, front, screen } = shape;
  const open = style === "cabrio";
  const curvy = style === "beetle";
  const body = {
    sedan: [[x0, floor, 1], [x0 - 2, belt + 14], [x0 + 3, belt + 3], [at(0.1), belt], [at(0.7), belt], [at(0.88), belt + 4], [x1 - 4, belt + 10], [x1, belt + 20], [x1 - 2, floor, 1]],
    coupe: [[x0 + 2, floor, 1], [x0 - 2, belt + 12], [x0, belt + 2, 1], [at(0.12), belt - 2], [at(0.68), belt], [at(0.9), belt + 7], [x1, belt + 17], [x1 - 4, floor, 1]],
    wagon: [[x0, floor, 1], [x0 - 2, belt + 14], [x0, belt, 1], [at(0.7), belt], [at(0.9), belt + 4], [x1 - 1, belt + 12], [x1, belt + 22], [x1 - 2, floor, 1]],
    van: [[x0, floor, 1], [x0 - 1, belt, 1], [at(0.87), belt, 1], [at(0.96), belt + 6], [x1, belt + 16], [x1 + 1, floor, 1]],
    pickup: [[x0, floor, 1], [x0, belt + 4, 1], [at(0.39), belt + 4, 1], [at(0.4), belt, 1], [at(0.72), belt], [at(0.93), belt + 3], [x1, belt + 10], [x1, floor, 1]],
    beetle: [[x0 + 8, floor, 1], [x0, belt + 24], [x0 + 8, belt + 9], [at(0.2), belt], [at(0.68), belt], [at(0.86), belt + 5], [x1 - 4, belt + 17], [x1 - 4, floor, 1]],
    hotrod: [[at(0.05), floor - 4, 1], [at(0.03), belt + 12], [at(0.08), belt, 1], [at(0.47), belt, 1], [at(0.48), belt + 6, 1], [at(0.93), belt + 8, 1], [at(0.94), floor - 4, 1]],
    cabrio: [[x0, floor, 1], [x0 - 3, belt + 12], [x0 + 4, belt + 1], [at(0.16), belt - 3], [at(0.3), belt], [at(0.64), belt], [at(0.88), belt + 5], [x1, belt + 16], [x1 - 2, floor, 1]],
  }[style];
  const roofLine = curvy
    ? [[at(rear) - 6, belt + 3, 1], [at(rear) + 8, roof + 13], [at(back), roof + 1], [at(front) - 14, roof], [at(front) + 6, roof + 8], [at(screen), belt + 3, 1]]
    : [[at(rear), belt + 3, 1], [at(back) - 2, roof + 5], [at(back) + 6, roof], [at(front) - 6, roof], [at(front) + 3, roof + 4], [at(screen), belt + 3, 1]];
  const pillar = Math.round((at(back) + at(front)) / 2 + (style === "van" ? 34 : 6));
  const windowTop = roof + 5;
  const slope = (y, a, b) => a + ((belt - y) / (belt - roof)) * (b - a);
  const rearEdge = (y) => slope(y, at(rear) + 7, at(back) + 3);
  const frontEdge = (y) => slope(y, at(screen) - 8, at(front) - 2);
  const doorL = Math.max(rearWheel + wr + 4, pillar - (style === "van" ? 6 : 40));
  const doorR = Math.min(frontWheel - fr - 6, at(screen) - 4);
  const two = doorR - doorL > 64;

  const seats = [[pillar - (style === "pickup" || style === "hotrod" ? 16 : 24), belt - 14]];
  if (style !== "pickup" && style !== "hotrod") seats.push([pillar + 7, belt - 14]);

  const windows = [];
  if (!open) {
    const low = belt - 1;
    const split = style === "pickup" || style === "hotrod" ? null : pillar;
    const quad = (a, b, c, d) => P([[a, low], [b, windowTop], [c, windowTop], [d, low]], "glass", glass);
    if (split) windows.push(quad(rearEdge(low), rearEdge(windowTop), split - 2, split - 2), quad(split + 2, split + 2, frontEdge(windowTop), frontEdge(low)));
    else windows.push(quad(rearEdge(low), rearEdge(windowTop), frontEdge(windowTop), frontEdge(low)));
  }
  const twoTone = !open && r.chance(0.45);
  const strip = r.chance(0.5);
  const spokes = r.pick([0, 5, 6, 8]);
  const band = r.chance(0.4) ? "cream" : null;
  const rim = r.chance(0.25) ? "accent" : "steel";

  const parts = [
    part("frame", "Frame and axles", R(x0 + 8, floor - 8, long - 18, 9, "iron", metal), R(x0 + 16, floor, long - 30, 4, "dark", lit), E(rearWheel, wy, wr + 3, wr + 3, "dark-1", B), E(frontWheel, fy, fr + 3, fr + 3, "dark-1", B)),
    part(
      "engine",
      style === "hotrod" ? "Blown V8" : "Engine",
      style === "hotrod"
        ? [R(at(0.5), belt - 2, 52, 26, "steel", { ...metal, r: 2 }), R(at(0.52), belt - 12, 44, 11, "iron", { shade: "metal", texture: "ribs" }), R(at(0.56), belt - 22, 28, 11, "accent", { ...lit, r: 3 }), E(at(0.58) + 3, belt - 23, 5, 3, "steel", metal), E(at(0.58) + 15, belt - 23, 5, 3, "steel", metal)]
        : [R(at(0.72), belt + 13, 38, 16, "steel", metal), R(at(0.74), belt + 8, 26, 6, "accent", lit), curvy || open ? null : R(at(0.77), belt - 3, 18, 12, "accent", { ...lit, r: [5, 2, 0, 0] })],
      { type: "ellipse", cx: frontWheel, cy: fy, rx: fr + 3, ry: fr + 3, cut: true, ...B },
      L([[at(0.3), floor + 3], [at(0.06), floor + 3], [x0 - 4, floor + 2]], 3, "steel", metal),
    ),
    part("seats", open ? "Leather seats" : "Seats and wheel", seats.map(([x, y]) => R(x, y, 13, 20, "leather", { ...round, axis: "y", r: 4 })), L([[at(screen) - 17, belt - 8], [at(screen) - 11, belt + 4]], 2, "dark")),
    part(
      "shell",
      "Body shell",
      S(body, "main", { shade: "lit" }),
      { type: "ellipse", cx: rearWheel, cy: wy, rx: wr + 2, ry: wr + 2, cut: true },
      { type: "ellipse", cx: frontWheel, cy: fy, rx: fr + 2, ry: fr + 2, cut: true },
      dim(x0, floor - 6, long, 6, -1),
      dim(x0 + 6, belt + 3, long - 26, 2, 1),
    ),
  ];
  if (style === "hotrod") parts.at(-1).shapes.push(dim(at(0.56), belt + 14, 2, 12, -2, { repeat: { dx: 5, dy: 0, count: 8 } }), dim(at(0.1), belt + 3, 2, 10, -1));
  if (style === "pickup") parts.push(part("bed", "Cargo bed", R(x0 - 1, belt, at(0.39) - x0 + 2, 6, "main", lit), R(x0 + 5, belt + 10, at(0.36) - x0 - 6, 13, "main-1", { shade: "lit", outline: "soft", texture: "ribs", grain: 6 }), { type: "ellipse", cx: rearWheel, cy: wy, rx: wr + 2, ry: wr + 2, cut: true }));
  const door = (a, b, k) => [
    P([[a, belt + 2], [b, belt + 2], [b, floor - 5], [a + (k ? 0 : 3), floor - 5]], "main", { ...lit }),
    dim(a + 1, belt + 13, b - a - 2, 1, -1),
    dim(a + 1, floor - 11, b - a - 2, 5, -1),
    R(k ? b - 10 : b - 11, belt + 7, 7, 3, "steel+1", { outline: "soft" }),
  ];
  parts.push(part("doors", two ? "Doors" : "Door", two ? [door(doorL, Math.round((doorL + doorR) / 2), 0), door(Math.round((doorL + doorR) / 2) - 1, doorR, 1)] : door(doorL, doorR, 0)));
  if (style !== "van") {
    const from = style === "hotrod" ? at(0.47) : at(screen) - 2;
    if (style !== "hotrod") parts.push(part("bonnet", "Bonnet", S([[from, belt + 9, 1], [from, belt - 1, 1], [at(0.86), belt + (curvy ? 4 : 2)], [x1 - 7, belt + 11], [x1 - 4, belt + 17, 1], [frontWheel + 6, belt + 11, 1]], "main", lit), L([[from + 8, belt + 5], [at(0.88), belt + 8]], 1, "main+1", B)));
    else parts.push(part("firewall", "Cowl and radiator", R(at(0.45), belt - 1, 6, 30, "main", lit), R(at(0.92), belt - 1, 13, 38, "steel", { ...metal, r: 3 }), R(at(0.92) + 3, belt + 4, 7, 28, "dark", { texture: "slats", outline: "soft" })));
  }
  if (!open) {
    parts.push(part("roof", style === "van" ? "Van body" : "Roof", S(roofLine, twoTone ? "second" : "main", lit), windows.map((w) => ({ ...w, cut: true, color: undefined, shade: undefined }))));
    parts.push(part("windows", "Windows", windows, seats.map(([x, y]) => X(x + 1, y + 1, 11, 13, { r: [4, 4, 0, 0], ...B })), L([[at(screen) - 4, belt - 3], [at(screen) + 2, belt - 4]], 3, "main", lit)));
  } else {
    parts.push(part("screen", "Windscreen", P([[at(screen) - 2, belt + 2], [at(front) + 2, roof + 8], [at(front) + 6, roof + 7], [at(screen) + 5, belt + 2]], "glass", glass), L([[at(front) + 3, roof + 7], [at(screen) + 5, belt + 1]], 1, "steel+1")));
    parts.push(part("hood", "Folded roof", S([[at(0.12), belt + 1, 1], [at(0.13), belt - 9], [at(0.22), belt - 11], [at(0.29), belt - 5], [at(0.29), belt + 1, 1]], "second", { ...round, texture: "ribs", grain: 7 })));
  }
  parts.push(part("wheels", "Wheels", wheel(rearWheel, wy, wr, { spokes, band, rim }), wheel(frontWheel, fy, fr, { spokes, band, rim })));
  parts.push(
    part(
      "bumpers",
      "Bumpers and grille",
      style === "hotrod" ? null : R(x1 - 9, belt + 15, 10, 13, "steel", { ...metal, texture: "slats" }),
      R(x1 - 14, floor - 6, 20, 6, "steel", { ...metal, r: 2 }),
      R(x0 - 6, floor - 6, 20, 6, "steel", { ...metal, r: 2 }),
      strip ? R(rearWheel + wr + 4, belt + 17, frontWheel - rearWheel - wr - fr - 8, 2, "steel+1", { outline: "soft" }) : null,
    ),
  );
  parts.push(part("lights", "Lights", E(x1 - (style === "hotrod" ? 6 : 5), belt + (style === "hotrod" ? 6 : 11), 6, 6, "steel", metal), E(x1 - (style === "hotrod" ? 4 : 3), belt + (style === "hotrod" ? 6 : 11), 4, 4, "lamp", { light: true, outline: "soft" }), R(x0 - 2, belt + 9, 6, 8, "red", { light: true })));
  if (extra === "rack") {
    const a = at(back) + 6;
    const wide = at(front) - at(back) - 14;
    parts.push(part("rack", "Luggage on the rack", R(a, roof - 3, wide, 3, "steel", metal), R(a + 3, roof - 16, Math.round(wide * 0.45), 14, "leather", { ...lit, r: 2 }), R(a + 5 + Math.round(wide * 0.45), roof - 12, Math.round(wide * 0.4), 10, "accent", { ...lit, r: 2 }), R(a + 3 + Math.round(wide * 0.2), roof - 16, 3, 14, "brass", { outline: "soft" })));
  } else if (extra === "surf") parts.push(part("board", "Surfboard", R(at(0.36), roof - (open ? -14 : 4), 3, open ? 12 : 5, "steel"), S([[at(0.02), belt - (open ? 14 : 0) - (open ? 0 : roofHigh + 5), 1], [at(0.2), (open ? belt - 18 : roof - 9)], [at(0.55), (open ? belt - 18 : roof - 9)], [at(0.7), (open ? belt - 13 : roof - 4), 1], [at(0.5), (open ? belt - 12 : roof - 3)], [at(0.15), (open ? belt - 12 : roof - 3)]], "second", lit), L([[at(0.1), open ? belt - 15 : roof - 6], [at(0.62), open ? belt - 15 : roof - 6]], 1, "accent", B)));
  else if (extra === "taxi") parts.push(part("sign", "Taxi sign", R(at((back + front) / 2) - 14, roof - 10, 28, 11, "lamp", { light: true, r: 2 }), TXT(at((back + front) / 2) - 7, roof - 7, "TAXI", "dark")));
  else if (extra === "spoiler") parts.push(part("spoiler", "Spoiler", R(at(0.04), belt - 8, 4, 10, "dark"), P([[x0 - 6, belt - 12], [at(0.13), belt - 9], [at(0.13), belt - 5], [x0 - 6, belt - 7]], "accent", lit)));
  else if (extra === "awning") parts.push(part("awning", "Camping awning", R(at(0.1), roof + 2, at(0.6) - at(0.1), 6, "accent", { shade: "round", r: 3 }), R(at(0.1) + 6, roof + 3, 3, 4, "steel", { outline: "soft", repeat: { dx: Math.round((at(0.5) - at(0.1)) / 2), dy: 0, count: 3 } })));
  else if (extra === "cargo") parts.push(part("cargo", "Cargo", R(x0 + 8, belt - 17, 22, 18, "pine", { ...lit, texture: "planks" }), R(x0 + 31, belt - 11, 17, 12, "wood", { ...lit, texture: "planks" }), E(x0 + 60, belt - 6, 8, 8, "leaf", round)));
  else if (extra === "lamps") parts.push(part("lamps", "Roll bar lamps", R(at(0.41), roof - 4, 32, 4, "dark"), E(at(0.41) + 7, roof - 6, 4, 4, "lamp", { light: true }), E(at(0.41) + 17, roof - 6, 4, 4, "lamp", { light: true }), E(at(0.41) + 27, roof - 6, 4, 4, "lamp", { light: true })));
  if (extra === "flames") parts.push(part("flames", "Flame paint", S([[at(0.46), belt + 26, 1], [at(0.46), belt + 6, 1], [at(0.36), belt + 9], [at(0.4), belt + 12, 1], [at(0.28), belt + 13], [at(0.36), belt + 18, 1], [at(0.2), belt + 20, 1], [at(0.34), belt + 26]], "gold", { outline: "ember" })));
  else if (extra === "stripe" || r.chance(0.3)) parts.push(part("number", "Race number", E(Math.round((doorL + doorR) / 2), belt + 14, 9, 9, "cream", { outline: "soft" }), TXT(Math.round((doorL + doorR) / 2) - 5, belt + 11, String(r.int(2, 99)).padStart(2, "0"), "dark", { font: "5x7" })));
  const what = { sedan: "a family car", coupe: "a sports coupé", wagon: "an estate car", van: "a camper van", pickup: "a pickup truck", beetle: "a little round car", hotrod: "a hot rod", cabrio: "an open-top car" }[style];
  return { size: [W, H], what, paint: { main, second, accent }, parts, name: ["The Night Courier", "Sunday Driver", "Gravel Queen", "The Long Way Home", "Second Gear", "Old Faithful", "Milk Run", "Coast Road", "The Getaway", "Loose Change"] };
}

function racer(r) {
  const style = r.pick(["grandprix", "formula", "record"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const number = String(r.int(1, 99));
  const parts = [];
  let H;
  let what;
  if (style === "grandprix") {
    H = 80;
    what = "a vintage grand prix car";
    const wr = r.int(20, 23);
    const rear = 48;
    const front = 178;
    const y = H - wr;
    const top = H - 52;
    const nose = r.pick([6, 10, 14]);
    parts.push(part("frame", "Ladder frame", R(18, H - 22, 186, 7, "iron", metal), L([[rear, y], [rear + 40, H - 18]], 3, "steel", round), L([[front, y], [front - 40, H - 18]], 3, "steel", round)));
    parts.push(part("engine", "Straight-eight engine", R(118, top + 8, 62, 26, "steel", metal), R(124, top - 5, 50, 14, "accent", { ...lit, r: 3 }), R(128, top - 9, 5, 6, "steel", { ...metal, repeat: { dx: 11, dy: 0, count: 4 } })));
    parts.push(part("seat", "Cockpit", R(70, top - 9, 13, 26, "leather", { ...round, axis: "y", r: 5 }), E(103, top - 6, 3, 8, "dark", { shade: "round" }), R(82, top + 4, 26, 12, "dark")));
    parts.push(part("tail", "Tail and fuel tank", S([[6, H - 32, 1], [22, top + 4], [48, top - 7], [70, top - 8, 1], [84, top + 5, 1], [84, H - 18, 1], [40, H - 18], [12, H - 26]], "main", lit), E(38, top + 2, 4, 3, "steel", metal), dim(24, H - 24, 60, 4, -1)));
    parts.push(part("body", "Bodywork", S([[78, H - 18, 1], [78, top + 6, 1], [100, top + 8, 1], [106, top - 1, 1], [150, top + 1], [186, top + 6], [212, top + nose + 2], [214, top + nose + 16], [196, H - 18, 1]], "main", lit), dim(80, H - 24, 126, 4, -1), R(128, top + 10, 2, 11, "main-3", { ...B, repeat: { dx: 6, dy: 0, count: 8 } })));
    parts.push(part("strap", "Bonnet strap", R(121, top - 1, 4, H - 18 - top, "leather", { outline: "soft" }), R(121, top + 12, 4, 4, "brass", { outline: "soft" })));
    parts.push(part("grille", "Radiator nose", S([[204, top + nose - 2, 1], [213, top + nose + 2], [216, top + nose + 12], [210, H - 22, 1], [203, H - 22, 1]], "steel", { ...metal, texture: "slats" })));
    parts.push(part("pipes", "Exhaust pipes", L([[172, top + 18], [160, top + 27], [60, top + 29], [14, top + 28]], 5, "steel", metal), L([[156, top + 20], [150, top + 26]], 3, "steel", metal), L([[140, top + 20], [134, top + 26]], 3, "steel", metal)));
    parts.push(part("screen", "Little windscreen", S([[106, top, 1], [112, top - 12, 1], [118, top - 11], [120, top, 1]], "glass", glass)));
    parts.push(part("wheels", "Wire wheels", [rear, front].flatMap((x) => [E(x, y, wr, wr, "rubber", round), E(x, y, wr - 6, wr - 6, "dark", { outline: "soft" }), spokeWheel(x, y, wr - 5, { color: "steel", rim: 2, spokes: 12, hub: "brass" })])));
    parts.push(part("number", "Race number", E(58, top + 11, 11, 11, "cream", { outline: "soft" }), TXT(58 - (number.length === 2 ? 6 : 3), top + 8, number, "dark", { font: "5x7" })));
    if (r.chance(0.6)) parts.push(part("stripe", "Nose stripe", { type: "rect", x: 187, y: top + 3, w: 6, h: H - 22 - top, color: "second", outline: "soft", clip: false }));
    parts.push(part("mirror", "Mirror and flag", L([[110, top - 1], [107, top - 8]], 1, "steel"), E(106, top - 10, 4, 3, "steel", metal), r.chance(0.6) ? flag(14, top - 24, 22, 13, "accent", -1) : null));
  } else if (style === "formula") {
    H = 76;
    what = "a formula racing car";
    const wr = 21;
    const y = H - wr;
    const band = r.pick(["#e2473c", "#f2bd42", "#eef1f5", "#57c46a"]);
    parts.push(part("floor", "Carbon floor", P([[34, H - 7], [196, H - 7], [190, H - 13], [40, H - 13]], "dark", metal), R(60, H - 5, 110, 3, "accent", B)));
    parts.push(part("engine", "Turbo engine", R(50, H - 42, 50, 28, "steel", { ...metal, r: 3 }), L([[56, H - 40], [40, H - 42], [22, H - 36]], 6, "steel", metal), E(88, H - 40, 7, 7, "copper", metal)));
    parts.push(part("cockpit", "Cockpit", R(108, H - 46, 26, 24, "dark", lit), R(110, H - 45, 9, 16, "leather", round), L([[132, H - 44], [127, H - 38]], 2, "steel")));
    parts.push(part("tub", "Survival cell", S([[96, H - 14, 1], [98, H - 40, 1], [108, H - 34, 1], [132, H - 34, 1], [140, H - 40, 1], [170, H - 34], [212, H - 22], [218, H - 17], [214, H - 14, 1]], "main", lit), S([[140, H - 36, 1], [176, H - 29], [212, H - 20], [176, H - 24], [140, H - 28, 1]], "second", { ...B, clip: true })));
    parts.push(part("cover", "Engine cover", S([[36, H - 24, 1], [52, H - 36], [76, H - 48], [94, H - 63], [104, H - 65], [108, H - 58, 1], [106, H - 36, 1], [92, H - 24, 1]], "main", lit), E(103, H - 58, 4, 6, "dark", { shade: "flat" }), S([[60, H - 38, 1], [92, H - 56], [97, H - 50], [70, H - 32, 1]], "second", { ...B, clip: true })));
    parts.push(part("pods", "Side pods", S([[52, H - 14, 1], [56, H - 26], [80, H - 34], [122, H - 34], [130, H - 30, 1], [128, H - 14, 1]], "main", lit), R(121, H - 31, 8, 14, "dark", { r: 2 }), TXT(76, H - 27, r.pick(["LOXPER", "TURBO", "NITRO", "VOLTA"]), "second", { font: "5x7" })));
    parts.push(part("halo", "Halo", A(120, H - 38, 22, 13, 185, 350, 4, "dark", metal)));
    parts.push(part("rearwing", "Rear wing", R(17, H - 56, 5, 26, "dark", lit), L([[19, H - 32], [40, H - 26]], 3, "dark"), P([[4, H - 66], [38, H - 62], [38, H - 56], [4, H - 58]], "accent", lit), P([[4, H - 66], [10, H - 66], [12, H - 44], [4, H - 44]], "main", lit)));
    parts.push(part("frontwing", "Front wing", P([[182, H - 8], [220, H - 12], [222, H - 5], [184, H - 4]], "accent", lit), P([[214, H - 20], [222, H - 18], [223, H - 4], [212, H - 4]], "main", lit)));
    parts.push(part("wheels", "Slick tyres", [46, 176].flatMap((x) => [E(x, y, wr, wr, "rubber", round), O(x, y, wr - 5, 2, "band", B), wheel(x, y, 11, { fat: 0.1, spokes: 5, rim: "iron" })])));
    parts.push(part("number", "Race number", E(152, H - 25, 8, 8, "cream", { outline: "soft" }), TXT(152 - (number.length === 2 ? 5 : 2), H - 28, number, "dark", { font: "5x7" })));
    parts.push(part("camera", "Camera and rain light", R(98, H - 70, 9, 5, "accent", lit), R(32, H - 26, 5, 7, "red", { light: true })));
    return { size: [W, H], what, paint: { main, second, accent, band }, parts, name: ["Pole Position", "The Last Lap", "Number One Fan", "Late Braker", "Slipstream", "The Purple Sector"] };
  } else {
    H = 90;
    what = "a land speed record car";
    const top = H - 46;
    parts.push(part("frame", "Spine frame", R(20, H - 20, 176, 8, "iron", metal)));
    parts.push(part("jet", "Jet engine", R(18, top + 4, 74, 26, "steel", { ...metal, r: 6 }), R(4, top + 7, 18, 20, "iron", { ...metal, r: 3 }), E(5, top + 17, 4, 8, "ember", { light: true }), R(36, top + 4, 2, 26, "steel-2", { ...B, repeat: { dx: 9, dy: 0, count: 6 } })));
    parts.push(part("seat", "Pilot's seat", R(118, top - 6, 14, 22, "leather", { ...round, r: 4 }), R(132, top + 2, 14, 8, "dark")));
    parts.push(part("body", "Bullet body", S([[30, top + 2, 1], [70, top - 4], [108, top - 2], [112, top + 6, 1], [150, top + 6, 1], [178, top + 9], [206, top + 18], [221, top + 27], [204, top + 34], [160, H - 12], [40, H - 12], [30, top + 30, 1]], "main", lit), S([[30, top + 18, 1], [120, top + 16], [221, top + 26], [120, top + 24], [30, top + 27, 1]], "second", { ...B, clip: true, shade: "lit" }), dim(30, H - 18, 190, 6, -1)));
    parts.push(part("intake", "Air intake", S([[74, top - 1, 1], [88, top - 13], [106, top - 14, 1], [108, top + 1, 1]], "main", lit), E(106, top - 6, 3, 6, "dark", B)));
    parts.push(part("canopy", "Canopy", S([[108, top + 7, 1], [116, top - 8], [130, top - 11], [146, top - 4], [156, top + 8, 1]], "glass", glass), X(119, top - 5, 12, 11, { r: [4, 4, 0, 0], ...B })));
    parts.push(part("fin", "Tail fin", P([[18, top + 6], [8, top - 38], [28, top - 38], [58, top], [58, top + 4]], "accent", lit), TXT(22, top - 22, number, "dark", { font: "5x7" })));
    parts.push(part("winglets", "Winglets", P([[36, H - 18], [78, H - 18], [58, H - 28], [28, H - 30]], "accent", lit), P([[176, H - 20], [208, H - 22], [196, H - 27], [172, H - 27]], "accent", lit)));
    parts.push(part("wheels", "Solid wheels", [56, 98, 168].flatMap((x) => [E(x, H - 13, 13, 13, "steel", metal), E(x, H - 13, 5, 5, "dark", round), E(x, H - 13, 2, 2, "steel+2", B)])));
    parts.push(part("spats", "Wheel spats", [56, 98, 168].map((x) => S([[x - 20, H - 12, 1], [x - 14, H - 24], [x, H - 29], [x + 14, H - 24], [x + 20, H - 12, 1]], "main", lit))));
    parts.push(part("probe", "Nose probe", L([[212, top + 26], [222, top + 26]], 2, "steel", metal), E(204, top + 24, 4, 3, "lamp", { light: true })));
    parts.push(part("name", "Team lettering", TXT(119, top + 17, r.pick(["COMET", "ARROW", "BLITZ", "DUSTY"]), "dark", { font: "5x7" })));
  }
  return { size: [W, H], what, paint: { main, second, accent }, parts, name: ["The Silver Whisper", "Fastest Lap", "Thunder on Thursday", "The Dusty Champion", "Quick Silver", "Flat Out Fanny", "The Salt Arrow"] };
}

function truck(r) {
  const style = r.pick(["food", "food", "fire", "tanker", "dump", "cargo"]);
  let [main, second, accent] = r.pick(PAINT);
  if (style === "fire") [main, second, accent] = r.pick([["#d2382c", "#f3e6c8", "#f2bd42"], ["#d8d23a", "#e2473c", "#eef1f5"], ["#c8402e", "#c9d2dc", "#2f5fb3"]]);
  const W = 224;
  const nose = style !== "food" && r.chance(0.5);
  const bodyHigh = { food: 72, fire: 58, tanker: 50, dump: 50, cargo: 76 }[style] + r.int(-3, 4);
  const over = { food: 31, fire: 24, tanker: 8, dump: 26, cargo: 4 }[style];
  const cabHigh = nose ? 58 : 62;
  const H = clamp(Math.max(22 + bodyHigh + over, 41 + cabHigh), 72, 144);
  const floor = H - 20;
  const cabTop = floor - cabHigh;
  const c0 = nose ? 134 : 158;
  const b1 = c0 - 5;
  const top = floor - bodyHigh;
  const wr = 16;
  const axles = style === "food" ? [46, 190] : [34, 68, nose ? 194 : 190];
  const parts = [];
  parts.push(part("chassis", "Chassis", R(6, floor, 208, 8, "iron", metal), R(12, floor + 7, 196, 3, "dark"), axles.map((x) => E(x, H - wr, wr + 3, wr + 3, "dark-1", B))));
  parts.push(part("engine", "Diesel engine", R(nose ? 176 : 164, floor - 16, 36, 22, "steel", metal), R(c0 - 32, floor + 5, 26, 11, "steel", { ...metal, r: 4 }), L([[c0 - 1, floor + 2], [c0 - 1, cabTop - 12], [c0 - 5, cabTop - 17]], 4, "steel", metal)));
  // the cab
  const cab = nose
    ? [[c0 + 2, floor + 4, 1], [c0 + 2, cabTop + 3], [c0 + 8, cabTop], [c0 + 34, cabTop, 1], [c0 + 42, floor - 32, 1], [c0 + 78, floor - 29], [c0 + 85, floor - 20], [c0 + 85, floor + 4, 1]]
    : [[c0 + 2, floor + 4, 1], [c0 + 2, cabTop + 4], [c0 + 8, cabTop], [c0 + 38, cabTop], [c0 + 47, cabTop + 8], [c0 + 55, floor - 24], [c0 + 57, floor - 10], [c0 + 57, floor + 4, 1]];
  const front = axles.at(-1);
  parts.push(part("cab", "Driver's cab", S(cab, "main", lit), R(c0 + 3, floor - 14, 90, 3, "second", { ...B, clip: true }), { type: "ellipse", cx: front, cy: H - wr, rx: wr + 2, ry: wr + 2, cut: true }));
  const winL = c0 + 9;
  const winR = nose ? c0 + 34 : c0 + 42;
  parts.push(part("door", "Door and window", R(winL - 3, cabTop + 7, nose ? 27 : 26, floor - cabTop - 4, "main", lit), P([[winL, cabTop + 10], [winL + 20, cabTop + 10], [winL + 20, floor - 28], [winL, floor - 28]], "glass", glass), R(winL + 13, floor - 22, 7, 3, "steel+1", { outline: "soft" })));
  if (!nose) parts.push(part("windscreen", "Windscreen", P([[winR - 6, cabTop + 9], [winR + 1, cabTop + 9], [winR + 9, floor - 28], [winR - 6, floor - 28]], "glass", glass), L([[winR + 4, cabTop + 10], [winR + 12, cabTop + 14], [winR + 13, cabTop + 24]], 2, "dark")));
  else parts.push(part("bonnet", "Bonnet", S([[c0 + 41, floor - 14, 1], [c0 + 41, floor - 33, 1], [c0 + 78, floor - 30], [c0 + 86, floor - 20], [c0 + 86, floor - 14, 1]], "main", lit), dim(c0 + 50, floor - 26, 2, 9, -2, { repeat: { dx: 4, dy: 0, count: 6 } })));

  let what;
  let name;
  if (style === "food") {
    const dish = r.pick([["TACOS", "taco"], ["DONUTS", "donut"], ["COFFEE", "cup"], ["GELATO", "cone"], ["HOTDOGS", "dog"], ["NOODLES", "bowl"], ["PIZZA", "pizza"]]);
    what = `${{ taco: "a taco", donut: "a donut", cup: "a coffee", cone: "an ice cream", dog: "a hot dog", bowl: "a noodle", pizza: "a pizza" }[dish[1]]} truck`;
    name = ["The Midnight Kitchen", "Lunch O'Clock", "The Hungry Mile", "Second Helping", "Crumbs & Co", "The Last Napkin"];
    const hatch = { x: 26, y: top + 20, w: 86, h: 28 };
    parts.push(part("kitchen", "Kitchen", R(hatch.x - 4, hatch.y - 4, hatch.w + 8, hatch.h + 8, "dark", lit), R(hatch.x, hatch.y + 9, hatch.w, 2, "pine", B), ["red", "green", "gold", "sea", "ember", "white"].map((c, k) => R(hatch.x + 6 + k * 13, hatch.y + 3 + (k % 2), 5, 6 - (k % 2), c, { outline: "soft" })), R(hatch.x + 8, hatch.y + 15, 18, 13, "steel", metal), R(hatch.x + 32, hatch.y + 18, 14, 10, "copper", metal), E(hatch.x + 66, hatch.y + 18, 7, 7, "cream", round), R(hatch.x + 60, hatch.y + 6, 12, 8, "white", { ...lit, r: 3 }), R(hatch.x + 58, hatch.y + 23, 17, 8, "white", lit), dots(hatch.x + 64, hatch.y + 17, 4, 0, 2)));
    parts.push(part("body", "Van body", R(6, top, b1 - 2, bodyHigh + 3, "main", { ...lit, r: [6, 6, 0, 0] }), R(7, floor - 18, b1 - 4, 5, "second", { outline: "soft" }), X(hatch.x, hatch.y, hatch.w, hatch.h), { type: "ellipse", cx: 46, cy: H - wr, rx: wr + 2, ry: wr + 2, cut: true }));
    parts.push(part("counter", "Serving counter", R(hatch.x - 5, hatch.y + hatch.h - 2, hatch.w + 10, 5, "pine", { ...lit }), R(hatch.x + 1, hatch.y + hatch.h - 9, 5, 8, "red", { ...round, outline: "soft" }), R(hatch.x + 8, hatch.y + hatch.h - 9, 5, 8, "gold", { ...round, outline: "soft" }), R(hatch.x + hatch.w - 13, hatch.y + hatch.h - 8, 9, 7, "white", { outline: "soft" })));
    parts.push(part("awning", "Awning", P([[hatch.x - 3, hatch.y - 6], [hatch.x + hatch.w + 3, hatch.y - 6], [hatch.x + hatch.w + 9, hatch.y + 7], [hatch.x - 9, hatch.y + 7]], "accent", { ...lit, texture: "stripes", grain: 9, color2: "cream" }), E(hatch.x - 4, hatch.y + 7, 5, 3, "accent", { outline: "soft", repeat: { dx: 9.4, dy: 0, count: 11 } })));
    parts.push(part("sign", "Sign", R(hatch.x + 6, top + 2, hatch.w - 12, 12, "dark", { ...lit, r: 2 }), TXT(hatch.x + Math.round((hatch.w - dish[0].length * 6) / 2) + 1, top + 4, dish[0], "lamp", { font: "5x7", light: true })));
    parts.push(part("wheels", "Wheels", axles.map((x) => wheel(x, H - wr, wr, { spokes: 5, band: "cream" }))));
    parts.push(part("topper", "The big one on the roof", foodTopper(dish[1], 70, top + 1)));
    parts.push(part("bulbs", "String of lights", L([[b1 - 3, top + 1], [c0 + 6, cabTop + 6]], 1, "dark"), E(14, top + 17, 1.5, 1.5, "lamp", { light: true, repeat: { dx: 9, dy: 0, count: 14 } })));
  } else if (style === "fire") {
    what = "a fire engine";
    name = ["Big Sirene", "The Cat Rescuer", "Engine Company One", "Hot Stuff", "The Brave Bucket"];
    parts.push(part("tank", "Water tank", R(10, top + 8, b1 - 10, 30, "steel", { ...metal, r: 4 })));
    parts.push(part("body", "Equipment body", R(6, top + 12, b1 - 2, bodyHigh - 9, "main", { ...lit, r: 2 }), R(7, floor - 14, b1 - 4, 4, "second", { outline: "soft" }), axles.slice(0, 2).map((x) => ({ type: "ellipse", cx: x, cy: H - wr, rx: wr + 2, ry: wr + 2, cut: true }))));
    parts.push(part("lockers", "Lockers", R(12, top + 18, 32, 20, "steel", { ...lit, texture: "slats" }), R(47, top + 18, 32, 20, "steel", { ...lit, texture: "slats" }), R(82, top + 17, b1 - 90, 30, "dark", lit)));
    parts.push(part("hose", "Hose reel", O(82 + (b1 - 90) / 2, top + 32, 12, 5, "canvas", { shade: "round" }), E(82 + (b1 - 90) / 2, top + 32, 5, 5, "red", round), L([[82 + (b1 - 90) / 2 + 9, top + 40], [b1 - 6, top + 50], [b1 - 8, floor - 2]], 3, "canvas", round)));
    parts.push(part("ladder", "Turntable ladder", R(18, top + 4, 20, 9, "iron", metal), L([[26, top + 5], [198, top - 16]], 3, "steel", metal), L([[26, top - 3], [198, top - 24]], 3, "steel", metal), L([[36, top - 4], [36, top + 4]], 2, "steel", { ...B, repeat: { dx: 12, dy: -1.47, count: 14 } })));
    parts.push(part("wheels", "Wheels", axles.map((x) => wheel(x, H - wr, wr, { spokes: 6, rim: "steel" }))));
    parts.push(part("monitor", "Water cannon", R(b1 - 28, top + 5, 10, 8, "iron", metal), L([[b1 - 22, top + 5], [b1 - 6, top - 5]], 5, "brass", metal)));
    parts.push(part("beacon", "Beacons and horn", R(c0 + 12, cabTop - 7, 9, 8, "sea", { light: true, r: [3, 3, 0, 0] }), R(c0 + 24, cabTop - 7, 9, 8, "red", { light: true, r: [3, 3, 0, 0] })));
    parts.push(part("number", "Engine number", R(c0 + 10, floor - 11, 15, 11, "second", { outline: "soft" }), TXT(c0 + 12, floor - 9, String(r.int(10, 99)), "dark", { font: "5x7" })));
  } else if (style === "tanker") {
    what = `a ${r.pick(["milk", "fuel", "water"])} tanker`;
    name = ["The Thirsty Beetle", "Slow and Shiny", "Full to the Brim", "The Milky Way", "Long Haul Lotte"];
    parts.push(part("cradle", "Tank cradle", R(14, floor - 8, b1 - 20, 9, "iron", lit), P([[22, floor], [32, floor], [38, floor - 14], [16, floor - 14]], "iron", { ...lit, repeat: { dx: 40, dy: 0, count: 3 } })));
    parts.push(part("tank", "Tank", R(5, top, b1 - 3, bodyHigh - 7, r.chance(0.5) ? "steel" : "second", { shade: "metal", r: 16 })));
    parts.push(part("bands", "Tank bands", R(26, top - 1, 4, bodyHigh - 5, "main", { shade: "round", axis: "x", repeat: { dx: 32, dy: 0, count: 3 } })));
    parts.push(part("stripe", "Painted stripe", R(8, top + 18, b1 - 9, 9, "main", { outline: "soft" }), TXT(36, top + 19, r.pick(["LOXPER", "MILK CO", "H2O 24H", "SPLASH"]), "cream", { font: "5x7" })));
    parts.push(part("hatches", "Hatches and rail", R(20, top - 5, b1 - 34, 2, "steel"), R(36, top - 4, 12, 6, "iron", { ...metal, r: 2, repeat: { dx: 32, dy: 0, count: 3 } })));
    parts.push(part("ladder", "Ladder", ladder(12, top - 5, floor, 11)));
    parts.push(part("valves", "Pump and valves", R(88, floor - 4, 22, 14, "copper", metal), E(99, floor + 3, 4, 4, "red", round), L([[110, floor + 4], [124, floor + 4]], 4, "copper", metal)));
    parts.push(part("wheels", "Wheels", axles.map((x) => wheel(x, H - wr, wr, { spokes: 5 }))));
    parts.push(part("lamps", "Roof lamps", E(c0 + 12, cabTop - 1, 3, 2, "lamp", { light: true, repeat: { dx: 9, dy: 0, count: 3 } })));
  } else if (style === "dump") {
    what = "a tipper truck";
    name = ["The Gravel Baron", "Heap of Trouble", "Rock Bottom", "Moving Mountains", "Big Appetite"];
    const load = r.pick([["Gravel load", "stone", null], ["Load of earth", "earth", "leaf"], ["Load of gold", "gold", null], ["Load of coal", "dark", null]]);
    parts.push(part("ram", "Lifting ram", L([[54, floor + 2], [86, floor - 16]], 6, "steel", metal), L([[50, floor + 3], [66, floor - 7]], 8, "accent", metal)));
    const rocks = [];
    for (let k = 0; k < 22; k += 1) {
      const f = k / 21;
      const x = Math.round(18 + f * (b1 - 34));
      const mound = Math.sin(f * Math.PI) * 13;
      rocks.push(E(x, Math.round(top + 7 - mound * (0.4 + r.n() * 0.7)), r.int(6, 9), r.int(5, 7), r.chance(0.3) ? `${load[1]}-1` : load[1], round));
    }
    parts.push(part("load", load[0], rocks, R(14, top + 4, b1 - 24, 14, load[1], lit), load[2] ? crown(60, top - 8, 11, 9, load[2], r) : null));
    parts.push(part("tub", "Tipper tub", P([[2, top + 6], [b1 - 2, top + 6], [b1 - 8, floor - 4], [18, floor - 4], [8, floor - 18]], "accent", lit), R(1, top + 3, b1 + 14, 6, "accent", lit), P([[20, top + 9], [25, top + 9], [25, floor - 5], [20, floor - 5]], "accent-1", { shade: "lit", repeat: { dx: 21, dy: 0, count: Math.floor((b1 - 26) / 21) } })));
    parts.push(part("shield", "Cab shield", P([[b1 - 6, top + 3], [c0 + 34, top + 3], [c0 + 38, top - 2], [b1 - 6, top - 3]], "accent", lit)));
    parts.push(part("flaps", "Mud flaps", R(12, floor + 6, 5, 11, "dark", lit), R(88, floor + 6, 5, 11, "dark", lit)));
    parts.push(part("wheels", "Wheels", axles.map((x) => wheel(x, H - wr, wr, { spokes: 6, rim: "accent" }))));
    parts.push(part("stripes", "Warning stripes", R(4, floor - 2, 10, 6, "gold", { texture: "stripes", grain: 3, color2: "dark" }), E(c0 + 14, cabTop - 2, 5, 4, "ember", { light: true })));
  } else {
    what = "a delivery lorry";
    name = ["Express-ish", "Handle With Care", "This Side Up", "The Night Mail", "Signed, Sealed"];
    parts.push(part("floor", "Loading floor", R(6, floor - 5, b1 - 2, 8, "wood", { ...lit, texture: "planks" })));
    parts.push(part("box", "Cargo box", R(5, top, b1 - 2, bodyHigh - 3, "second", { ...lit, r: 2 }), R(5, floor - 16, b1 - 2, 12, "main", { ...lit })));
    parts.push(part("ribs", "Side ribs", R(18, top + 4, 2, bodyHigh - 22, "second-1", { ...B, repeat: { dx: 15, dy: 0, count: Math.floor((b1 - 24) / 15) + 1 } }), R(5, top, b1 - 2, 5, "main", { ...lit, r: [2, 2, 0, 0] })));
    const cx = Math.round(b1 / 2) + 2;
    const cy = top + 32;
    parts.push(part("logo", "Painted logo", r.pick([[E(cx, cy, 21, 21, "accent", lit), S([[cx - 12, cy + 4, 1], [cx - 4, cy + 10], [cx + 13, cy - 9, 1], [cx - 3, cy + 1], [cx - 9, cy - 3]], "cream", { outline: "soft" })], [P(starPoints(cx, cy, 24, 10), "accent", { shade: "lit" })], [R(cx - 22, cy - 13, 44, 28, "accent", { ...lit, r: 3 }), P([[cx - 21, cy - 11], [cx + 21, cy - 11], [cx, cy + 5]], "accent+1", { outline: "soft" })]])));
    parts.push(part("lift", "Tail lift", R(1, floor - 4, 12, 5, "steel", metal), R(1, floor - 38, 5, 36, "steel", metal)));
    parts.push(part("boxes", "Parcels on the roof", R(22, top - 1, 1, 1, "dark"), R(c0 + 8, cabTop - 9, 16, 10, "pine", { ...lit, texture: "planks" }), R(c0 + 25, cabTop - 6, 11, 7, "pine-1", lit)));
    parts.push(part("wheels", "Wheels", axles.map((x) => wheel(x, H - wr, wr, { spokes: 5, band: r.chance(0.5) ? "cream" : null }))));
  }
  parts.push(part("bumper", "Bumper and headlamp", R(c0 + (nose ? 70 : 42), floor + 1, 18, 8, "steel", { ...metal, r: 2 }), E(c0 + (nose ? 82 : 53), floor - 7, 5, 5, "lamp", { light: true }), R(2, floor - 1, 6, 6, "red", { light: true })));
  return { size: [W, H], what, paint: { main, second, accent }, parts, name };
}
function starPoints(cx, cy, far, near, tips = 5) {
  const out = [];
  for (let k = 0; k < tips * 2; k += 1) {
    const a = (Math.PI * k) / tips - Math.PI / 2;
    out.push([Math.round(cx + Math.cos(a) * (k % 2 ? near : far)), Math.round(cy + Math.sin(a) * (k % 2 ? near : far))]);
  }
  return out;
}
// The giant snack on a food truck's roof; y is the roof.
function foodTopper(dish, x, y) {
  if (dish === "donut") return [R(x - 8, y - 4, 16, 6, "steel", metal), E(x, y - 16, 21, 14, "pine", round), S([[x - 19, y - 18], [x - 8, y - 29], [x + 10, y - 29], [x + 19, y - 18], [x + 12, y - 13], [x + 6, y - 17], [x - 2, y - 11], [x - 9, y - 16], [x - 15, y - 12]], "#ec7fb0", { shade: "round", axis: "ball" }), E(x, y - 19, 6, 3, "pine-3", { outline: "soft" }), dots(x - 13, y - 21, 5, -2, 3, "lamp"), dots(x + 7, y - 25, 4, 3, 3, "white"), dots(x - 5, y - 26, 6, 0, 2, "sea")];
  if (dish === "cup") return [R(x - 14, y - 3, 28, 5, "white", lit), O(x + 13, y - 14, 7, 3, "white", round), P([[x - 14, y - 25], [x + 14, y - 25], [x + 10, y - 2], [x - 10, y - 2]], "white", { shade: "round", axis: "y" }), E(x, y - 25, 14, 4, "white", lit), E(x, y - 25, 11, 2, "oak", B), R(x - 13, y - 17, 25, 5, "accent", { outline: "soft" })];
  if (dish === "cone") return [P([[x - 11, y - 14], [x + 11, y - 14], [x + 2, y + 1], [x - 2, y + 1]], "pine", { ...lit, texture: "net", grain: 5 }), E(x - 6, y - 17, 9, 8, "#ec9fc0", round), E(x + 6, y - 17, 9, 8, "cream", round), E(x, y - 23, 8, 7, "#8fd3b0", round), E(x + 1, y - 28, 2, 2, "red", { outline: "soft" })];
  if (dish === "dog") return [R(x - 9, y - 5, 18, 7, "steel", metal), S([[x - 30, y - 10], [x - 20, y - 4], [x + 20, y - 4], [x + 30, y - 10], [x + 22, y - 20], [x - 22, y - 20]], "pine", { shade: "round", axis: "x" }), L([[x - 29, y - 17], [x - 12, y - 14], [x + 12, y - 14], [x + 29, y - 17]], 9, "red-1", { shade: "round", smooth: true }), L([[x - 24, y - 18], [x - 16, y - 15], [x - 8, y - 19], [x, y - 15], [x + 8, y - 19], [x + 16, y - 15], [x + 24, y - 18]], 2, "lamp", { ...B, smooth: true })];
  if (dish === "bowl") return [L([[x + 6, y - 14], [x + 24, y - 28]], 2, "oak"), L([[x + 2, y - 15], [x + 18, y - 29]], 2, "oak"), E(x, y - 15, 20, 7, "lamp", { shade: "round" }), L([[x - 15, y - 15], [x - 9, y - 18], [x - 3, y - 14], [x + 3, y - 18], [x + 9, y - 14], [x + 15, y - 17]], 2, "lamp-1", { ...B, smooth: true }), E(x - 7, y - 18, 5, 4, "white", round), E(x - 7, y - 18, 2, 2, "ember", B), { type: "arc", cx: x, cy: y - 14, rx: 21, ry: 15, from: 0, to: 180, fill: true, color: "red", shade: "round" }, R(x - 8, y - 1, 16, 3, "red-1")];
  if (dish === "pizza") return [R(x - 3, y - 6, 6, 8, "steel", metal), P([[x - 24, y - 28], [x + 24, y - 28], [x, y - 3]], "lamp", { ...lit }), S([[x - 27, y - 28], [x - 24, y - 32], [x + 24, y - 32], [x + 27, y - 28], [x + 23, y - 25], [x - 23, y - 25]], "pine", round), E(x - 9, y - 20, 4, 4, "red", round), E(x + 9, y - 20, 4, 4, "red", round), E(x, y - 12, 3, 3, "red", round), dots(x - 1, y - 21, 2, 1, 2, "leaf"), dots(x + 3, y - 15, -7, 1, 2, "leaf")];
  return [R(x - 9, y - 4, 18, 6, "steel", metal), E(x, y - 12, 26, 9, "leaf", { ...round, texture: "leaves" }), E(x - 12, y - 17, 5, 4, "red", round), E(x + 4, y - 19, 5, 4, "red", round), E(x + 15, y - 16, 5, 4, "red", round), { type: "arc", cx: x, cy: y - 2, rx: 27, ry: 20, from: 180, to: 360, fill: true, color: "gold", shade: "round" }, dots(x - 14, y - 9, 7, -2, 3, "gold-2"), dots(x + 4, y - 15, 6, 5, 3, "gold-2")];
}

function motorbike(r) {
  const style = r.pick(["chopper", "cafe", "scooter", "tourer"]);
  const [main, second, accent] = r.pick(PAINT);
  const parts = [];
  const spokes = r.pick([0, 5, 6, 12]);
  const big = (x, y, rad, thick = 0.3) =>
    spokes === 12 ? [E(x, y, rad, rad, "rubber", round), { type: "ellipse", cx: x, cy: y, rx: rad - 7, ry: rad - 7, cut: true }, spokeWheel(x, y, rad - 6, { color: "steel", rim: 3, spokes: 14, hub: "iron" })] : wheel(x, y, rad, { fat: thick, spokes, rim: spokes === 6 ? "accent" : "steel" });
  if (style === "scooter") {
    const W = 176;
    const H = 124;
    const wr = 20;
    const y = H - wr;
    parts.push(part("frame", "Frame", L([[40, y], [62, H - 24], [106, H - 20], [126, 40]], 5, "iron", round)));
    parts.push(part("engine", "Little engine", R(30, y - 14, 40, 22, "steel", { ...metal, r: 4 }), R(34, y - 10, 2, 12, "steel-2", { ...B, repeat: { dx: 4, dy: 0, count: 6 } }), L([[60, H - 14], [22, H - 12], [8, H - 14]], 6, "steel", metal)));
    parts.push(part("back", "Back wheel", big(42, y, wr)));
    parts.push(part("board", "Footboard", S([[66, H - 18, 1], [66, H - 28, 1], [104, H - 30], [118, H - 40, 1], [126, H - 34], [112, H - 17], [90, H - 13]], "main", lit), dim(74, H - 26, 26, 1, -2, { repeat: { dx: 0, dy: 3, count: 2 } })));
    parts.push(part("tail", "Tail bodywork", S([[8, y - 16, 1], [14, 56], [30, 46], [66, 46, 1], [74, 66], [72, H - 22, 1], [62, H - 16, 1], [60, y - 12], [42, y - 24], [24, y - 14]], "main", lit), S([[22, 66], [44, 58], [64, 64], [60, 76], [40, 74], [24, 78]], "second", { outline: "soft", shade: "lit" })));
    parts.push(part("seat", "Seat", S([[14, 46, 1], [18, 38], [40, 35], [66, 36], [76, 42], [72, 48, 1]], "leather", { shade: "round", axis: "x" })));
    parts.push(part("fork", "Front fork", L([[140, y], [128, 44]], 6, "steel", metal)));
    parts.push(part("front", "Front wheel", big(140, y, wr)));
    parts.push(part("fender", "Front mudguard", A(140, y, wr + 5, wr + 5, 195, 330, 8, "main", round)));
    parts.push(part("shield", "Leg shield", S([[114, 42, 1], [128, 38], [134, 50], [130, 76], [122, H - 32], [112, H - 24, 1], [108, H - 30, 1], [114, 80]], "main", lit), S([[118, 50], [126, 47], [126, 66], [120, 78]], "second", { outline: "soft" })));
    parts.push(part("bars", "Handlebars", R(106, 30, 12, 5, "rubber", round), L([[112, 32], [128, 30], [132, 40]], 4, "steel", metal), S([[118, 26, 1], [134, 24], [140, 32], [134, 42], [120, 42, 1]], "main", lit), L([[122, 27], [114, 14]], 1, "steel"), E(113, 12, 5, 4, "steel", metal)));
    parts.push(part("lamp", "Headlamp", E(139, 33, 5, 6, "lamp", { light: true }), R(5, y - 24, 7, 6, "red", { light: true, r: 2 })));
    parts.push(part("extra", r.chance(0.5) ? "Top box" : "Rack and hamper", R(4, 40, 14, 3, "steel"), R(2, 22, 24, 19, r.chance(0.5) ? "accent" : "pine", { ...lit, r: 3, texture: r.chance(0.5) ? "net" : undefined }), R(2, 28, 24, 2, "dark", B)));
    if (r.chance(0.6)) parts.push(part("screen", "Windshield", S([[132, 26, 1], [126, 8], [130, 3], [140, 26, 1]], "glass", glass)));
    return { size: [W, H], what: "a scooter", paint: { main, second, accent }, parts, name: ["Espresso Express", "The Buzzing Bee", "Two Tickets to Town", "La Piccola", "Zip Code"] };
  }
  const W = style === "chopper" ? 224 : 208;
  const H = style === "tourer" ? 132 : 122;
  const wr = style === "chopper" ? 27 : 30;
  const fr = style === "chopper" ? 29 : 30;
  const y = H - wr;
  const fy = H - fr;
  const back = 40;
  const front = W - fr - 6;
  const headX = style === "chopper" ? 140 : 146;
  const headY = H - (style === "cafe" ? 82 : 84);
  parts.push(part("frame", "Tube frame", L([[back, y], [82, H - 26], [126, H - 26], [headX, headY + 8]], 5, "iron", round), L([[back, y], [74, H - 64], [headX, headY + 6]], 5, "iron", round)));
  parts.push(part("back", "Back wheel", big(back, y, wr, style === "chopper" ? 0.42 : 0.3)));
  parts.push(part("gearbox", "Gearbox and chain", R(80, H - 44, 28, 20, "steel", { ...metal, r: 5 }), L([[back, y - 5], [88, H - 38]], 2, "dark"), L([[back, y + 5], [88, H - 27]], 2, "dark"), E(90, H - 33, 7, 7, "iron", metal)));
  const vee = style !== "cafe";
  parts.push(
    part(
      "engine",
      vee ? "V-twin engine" : "Twin engine",
      R(96, H - 42, 32, 22, "iron", { ...metal, r: 6 }),
      vee
        ? [P([[92, H - 60], [106, H - 65], [114, H - 40], [102, H - 36]], "steel", { shade: "metal", texture: "slats" }), P([[118, H - 65], [133, H - 60], [124, H - 36], [112, H - 40]], "steel", { shade: "metal", texture: "slats" }), P([[89, H - 64], [106, H - 70], [109, H - 63], [92, H - 57]], "accent", lit), P([[118, H - 70], [136, H - 64], [133, H - 57], [116, H - 63]], "accent", lit)]
        : [R(104, H - 64, 20, 26, "steel", { shade: "metal", texture: "slats" }), R(102, H - 69, 24, 8, "accent", { ...lit, r: 2 })],
      E(112, H - 31, 7, 7, "accent", round),
    ),
  );
  parts.push(part("pipes", "Exhaust pipes", L([[122, H - 52], [130, H - 36], [118, H - 17], [70, H - 15], [style === "chopper" ? 6 : 18, H - (style === "chopper" ? 18 : 24)]], 6, "steel", metal), style === "chopper" ? L([[100, H - 50], [96, H - 24], [70, H - 23], [10, H - 27]], 5, "steel", metal) : L([[62, H - 15], [14, H - 25]], 9, "steel", metal)));
  const rake = style === "chopper" ? 8 : 4;
  parts.push(part("fork", "Front fork", L([[front, fy], [headX - rake + 4, headY - 6]], 6, "steel", metal), L([[front - 12, fy - (style === "chopper" ? 16 : 24)], [front, fy]], 8, "iron", round)));
  parts.push(part("front", "Front wheel", big(front, fy, fr)));
  parts.push(part("guards", "Mudguards", A(back, y, wr + 5, wr + 5, 185, style === "cafe" ? 285 : 315, 8, "main", round), A(front, fy, fr + 5, fr + 5, 215, 300, 7, "main", round)));
  const tankY = headY + 1;
  parts.push(
    part(
      "tank",
      "Fuel tank",
      S(style === "chopper" ? [[84, tankY + 17, 1], [92, tankY + 3], [116, tankY - 6], [136, tankY - 2], [140, tankY + 9, 1], [118, tankY + 17]] : [[82, tankY + 18, 1], [86, tankY + 4], [104, tankY - 5], [134, tankY - 4], [144, tankY + 6], [138, tankY + 17, 1]], "main", { shade: "round", axis: "x" }),
      S([[92, tankY + 12, 1], [106, tankY + 3], [128, tankY + 2], [134, tankY + 8, 1], [112, tankY + 10]], "second", { outline: "soft", shade: "lit" }),
      E(112, tankY - 5, 4, 2, "steel", metal),
    ),
  );
  parts.push(
    part(
      "seat",
      style === "cafe" ? "Racing seat" : "Saddle",
      style === "cafe" ? S([[30, H - 72, 1], [34, H - 84], [48, H - 80], [84, H - 74, 1], [86, H - 66, 1], [40, H - 64, 1]], "leather", { shade: "round", axis: "x" }) : S([[32, H - 62, 1], [30, H - 78], [44, H - 76], [58, H - 66], [80, H - 74], [92, H - 70, 1], [86, H - 60, 1], [50, H - 56]], "leather", { shade: "round", axis: "x" }),
      style === "chopper" && r.chance(0.7) ? [L([[34, H - 66], [22, H - 104], [27, H - 108], [38, H - 70]], 2, "steel", metal), R(21, H - 102, 7, 16, "leather", { ...round, r: 3 })] : null,
    ),
  );
  if (style === "chopper") parts.push(part("bars", "Ape hangers", L([[headX - 4, headY - 4], [headX - 14, headY - 32], [headX - 28, headY - 30]], 4, "steel", metal), R(headX - 40, headY - 33, 14, 6, "rubber", { ...round, r: 2 })));
  else if (style === "cafe") parts.push(part("bars", "Clip-on bars", L([[headX, headY - 6], [headX - 14, headY - 4]], 4, "steel", metal), R(headX - 26, headY - 7, 14, 6, "rubber", { ...round, r: 2 })));
  else parts.push(part("bars", "Handlebars and screen", S([[headX + 2, headY - 4, 1], [headX - 4, headY - 34], [headX + 2, headY - 37], [headX + 18, headY - 6, 1]], "glass", glass), L([[headX, headY - 6], [headX - 12, headY - 14], [headX - 20, headY - 13]], 4, "steel", metal), R(headX - 32, headY - 16, 14, 6, "rubber", { ...round, r: 2 })));
  parts.push(part("lamp", "Headlamp", E(headX + 12, headY + 2, 9, 9, "steel", metal), E(headX + 16, headY + 2, 5, 7, "lamp", { light: true }), R(back - wr - 8, y - 18, 7, 7, "red", { light: true, r: 2 })));
  if (style === "tourer" || r.chance(0.4)) parts.push(part("bags", "Saddlebags", S([[34, H - 62, 1], [72, H - 62, 1], [74, H - 38], [66, H - 30], [38, H - 30], [32, H - 40]], style === "tourer" ? "main" : "leather", lit), R(46, H - 63, 4, 22, "dark", { outline: "soft" }), R(60, H - 63, 4, 22, "dark", { outline: "soft" }), R(46, H - 45, 4, 4, "brass", { outline: "soft" }), R(60, H - 45, 4, 4, "brass", { outline: "soft" })));
  if (style === "tourer") parts.push(part("top", "Top box", R(14, H - 90, 28, 20, "main", { ...lit, r: 4 }), R(14, H - 82, 28, 3, "second", { outline: "soft" })));
  if (style === "cafe") parts.push(part("number", "Number plate", E(72, H - 53, 11, 9, "cream", { outline: true }), TXT(67, H - 56, String(r.int(10, 99)), "dark", { font: "5x7" })));
  else parts.push(part("flame", "Tank badge", P(starPoints(112, tankY + 7, 6, 3), "accent", { outline: "soft" })));
  return { size: [W, H], what: { chopper: "a chopper motorbike", cafe: "a café racer", tourer: "a touring motorbike" }[style], paint: { main, second, accent }, parts, name: ["Rolling Thunder", "The Black Kettle", "Open Road", "Iron Pony", "Wind in the Wires", "The Loud Neighbour", "Highway Hymn"] };
}

function locomotive(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const H = r.int(116, 128);
  const rail = H - 6;
  const tender = r.chance(0.45);
  const c0 = tender ? 62 : 12;
  const cabWide = tender ? 36 : 46;
  const b0 = c0 + cabWide - 4;
  const b1 = 198;
  const big = tender ? r.int(15, 17) : r.int(17, 20);
  const drivers = tender ? [b0 + 6, b0 + 42] : [b0 - 8, b0 + 32, b0 + 72];
  const radius = r.int(17, 20);
  const middle = rail - big * 2 + 2 - radius + 3;
  const funnel = r.pick(["straight", "diamond", "crown"]);
  const wheelColor = r.pick(["red", "accent", "main"]);
  const parts = [];
  parts.push(part("track", "Rails", R(0, rail, W, 3, "steel", metal), R(4, rail + 2, 12, 4, "oak", { ...lit, repeat: { dx: 17, dy: 0, count: 13 } })));
  parts.push(part("frame", "Frame", R(c0 + 2, rail - big - 9, 206 - c0, 9, "iron", metal), R(206, rail - big - 11, 8, 14, "red", lit), tender ? R(4, rail - 17, 54, 7, "iron", metal) : null, tender ? L([[56, rail - 13], [66, rail - 13]], 3, "steel", metal) : R(2, rail - big - 8, 12, 8, "iron", metal)));
  if (tender) {
    parts.push(part("tender", "Coal tender", [14, 32, 48].map((x) => spokeWheel(x, rail - 8, 8, { color: wheelColor, rim: 2, spokes: 6 })), R(3, rail - 46, 54, 30, "main", { ...lit, r: 2 }), R(8, rail - 41, 44, 20, "main", { outline: "second", shade: "lit" }), dots(6, rail - 43, 0, 6, 4, "brass"), dots(53, rail - 43, 0, 6, 4, "brass")));
    parts.push(part("coal", "Coal", G([0, 1, 2, 3, 4, 5, 6].map((k) => E(9 + k * 7, rail - 48 - Math.round(Math.sin((k / 6) * Math.PI) * 6 + r.n() * 3), 6, 5, "dark", { ...round, outline: "soft" })), { outline: true }), R(3, rail - 48, 54, 5, "main", lit)));
  }
  parts.push(part("wheels", "Driving wheels", drivers.map((x) => spokeWheel(x, rail - big, big, { color: wheelColor, rim: 4, spokes: 10, turn: 18, hub: "steel" })), spokeWheel(b1 - 22, rail - 9, 9, { color: wheelColor, rim: 2, spokes: 6 }), spokeWheel(b1 + 2, rail - 9, 9, { color: wheelColor, rim: 2, spokes: 6 })));
  parts.push(part("firebox", "Firebox", R(b0 - 10, middle - radius + 2, 34, radius * 2 + 12, "iron", { ...metal, axis: "x", r: 3 }), R(b0 + 2, middle + radius - 1, 14, 9, "ember", { light: true })));
  parts.push(part("boiler", "Boiler", R(b0 - 4, middle - radius, b1 - b0 - 14, radius * 2, "main", { shade: "round", axis: "x" }), dots(b0 + 16, middle - radius + 4, 0, 6, 5, "brass"), R(b0 + 10, middle - radius - 1, 4, radius * 2 + 2, "brass", { shade: "metal", axis: "x", repeat: { dx: Math.round((b1 - b0 - 44) / 3), dy: 0, count: 3 } })));
  parts.push(part("smokebox", "Smokebox", R(b1 - 26, middle - radius - 1, 32, radius * 2 + 2, "dark", { shade: "round", axis: "x", r: [2, 7, 7, 2] }), R(b1 + 4, middle - 7, 5, 14, "brass", { ...metal, r: 2 }), dots(b1 - 22, middle - radius + 3, 0, 5, 7, "steel")));
  const fx = b1 - 10;
  const ft = middle - radius;
  const fh = r.int(22, 27);
  parts.push(
    part(
      "funnel",
      "Funnel",
      funnel === "straight"
        ? [R(fx - 6, ft - fh, 12, fh + 3, "dark", { shade: "round", axis: "y" }), R(fx - 9, ft - fh - 3, 18, 6, "brass", { ...metal, r: 1 }), R(fx - 9, ft - 3, 18, 5, "dark", { shade: "round", axis: "x" })]
        : funnel === "diamond"
          ? [R(fx - 5, ft - fh + 10, 10, fh - 8, "dark", { shade: "round", axis: "y" }), P([[fx - 6, ft - fh + 14], [fx - 15, ft - fh + 3], [fx - 9, ft - fh - 5], [fx + 9, ft - fh - 5], [fx + 15, ft - fh + 3], [fx + 6, ft - fh + 14]], "dark", { shade: "round", axis: "y" }), R(fx - 10, ft - fh - 7, 20, 4, "accent", lit), R(fx - 9, ft - 3, 18, 5, "dark", { shade: "round", axis: "x" })]
          : [P([[fx - 6, ft + 2], [fx - 8, ft - fh + 4], [fx + 8, ft - fh + 4], [fx + 6, ft + 2]], "main", { shade: "round", axis: "y" }), P([[fx - 8, ft - fh + 5], [fx - 13, ft - fh - 5], [fx - 6, ft - fh - 1], [fx, ft - fh - 6], [fx + 6, ft - fh - 1], [fx + 13, ft - fh - 5], [fx + 8, ft - fh + 5]], "brass", metal), R(fx - 9, ft - 3, 18, 5, "dark", { shade: "round", axis: "x" })],
    ),
  );
  const d1 = b0 + Math.round((b1 - b0) * 0.28);
  const d2 = b0 + Math.round((b1 - b0) * 0.56);
  parts.push(part("domes", "Steam domes", S([[d1 - 11, ft + 4, 1], [d1 - 9, ft - 8], [d1, ft - 14], [d1 + 9, ft - 8], [d1 + 11, ft + 4, 1]], "brass", { shade: "metal", axis: "ball" }), S([[d2 - 9, ft + 4, 1], [d2 - 8, ft - 6], [d2, ft - 11], [d2 + 8, ft - 6], [d2 + 9, ft + 4, 1]], r.chance(0.5) ? "brass" : "accent", { shade: "metal", axis: "ball" }), R(d1 - 2, ft - 19, 4, 6, "brass", metal)));
  const cabTop = ft - 14;
  const w1 = cabWide > 40 ? c0 + 9 : c0 + 13;
  parts.push(part("cab", "Cab", R(c0 + 2, cabTop, cabWide, rail - big - 6 - cabTop, "main", { ...lit }), R(c0 + 5, middle + 6, cabWide - 6, rail - big - 12 - middle - 2, "main", { outline: "second", shade: "lit" }), X(w1, cabTop + 7, 14, 18, { r: [5, 5, 0, 0] }), cabWide > 40 ? X(c0 + 27, cabTop + 7, 14, 18, { r: [5, 5, 0, 0] }) : null));
  parts.push(part("cabwindows", "Cab window and controls", R(w1, cabTop + 7, 14, 18, "lamp", { light: true, r: [5, 5, 0, 0], outline: "soft" }), cabWide > 40 ? R(c0 + 27, cabTop + 7, 14, 18, "glass", { ...glass, r: [5, 5, 0, 0], outline: "soft" }) : null, TXT(c0 + Math.round(cabWide / 2) - 4, middle + 11, String(r.int(10, 99)), "second", { font: "5x7" })));
  parts.push(part("roof", "Cab roof", S([[c0 - 5, cabTop + 3, 1], [c0 - 4, cabTop - 4], [c0 + cabWide / 2, cabTop - 9], [c0 + cabWide + 8, cabTop - 4], [c0 + cabWide + 9, cabTop + 3, 1]], "second", lit)));
  const rod = rail - big;
  parts.push(part("rods", "Pistons and rods", R(b1 - 26, rod - 15, 28, 16, "steel", { ...metal, r: 3 }), R(b1 - 29, rod - 12, 4, 10, "brass", metal), L([[b1 - 28, rod - 7], [drivers.at(-1), rod + 6]], 4, "steel", metal), L([[drivers[0], rod + 6], [drivers.at(-1), rod + 6]], 4, "steel", metal), drivers.map((x) => E(x, rod + 6, 3, 3, "brass", metal)), L([[b0 + 4, middle - 4], [b1 - 28, middle - 4]], 1, "brass"), L([[d1 + 6, middle + radius - 6], [b1 - 30, middle + radius - 6], [b1 - 18, rod - 14]], 3, "copper", metal)));
  parts.push(part("catcher", "Cowcatcher", P([[206, rail - 15], [213, rail - 15], [223, rail], [204, rail]], "red", lit), dim(209, rail - 13, 1, 12, -2, { repeat: { dx: 4, dy: 3, count: 3 } })));
  parts.push(part("lamp", "Headlamp and bell", R(b1 - 2, ft - 13, 13, 14, "brass", { ...metal, r: 2 }), E(b1 + 9, ft - 6, 4, 5, "lamp", { light: true }), A(d2 + 20, ft - 3, 7, 9, 180, 360, 2, "steel"), D(d2 + 20, ft - 1, 5, 7, "brass", metal)));
  return { size: [W, H], what: "a steam locomotive", paint: { main, second, accent }, parts, name: ["The Slow Express", "Old Number Nine", "The Copper Duchess", "Kettle on Wheels", "The Midnight Whistle", "Aunt Matilda", "Up the Hill Again"] };
}

// Timber blocks under anything with a round belly: a build on the pedestal has to stand on something.
const cradle = (x0, x1, y, H, count = 3, lean = 7) => {
  const out = [R(x0, H - 6, x1 - x0, 6, "oak", { ...lit, texture: "planks", grain: 6 })];
  for (let k = 0; k < count; k += 1) {
    const x = Math.round(x0 + 12 + (k * (x1 - x0 - 24)) / Math.max(1, count - 1));
    out.push(P([[x - lean, H - 5], [x + lean, H - 5], [x + 4, y], [x - 4, y]], "wood", lit));
  }
  return out;
};
// A sail between two yards, full of wind: its middle bellies out and its foot curves up.
const sail = (cx, y, top, foot, high, color, more) =>
  S([[cx - top, y, 1], [cx + top, y, 1], [cx + foot + 2, y + high * 0.55], [cx + foot, y + high, 1], [cx, y + high - 5], [cx - foot, y + high, 1], [cx - foot - 2 + 4, y + high * 0.5]], color, { shade: "round", axis: "y", ...more });

function ship(r) {
  const style = r.pick(["galleon", "galleon", "longship", "sloop", "junk"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const H = 144;
  const parts = [];
  const cloth = r.pick(["canvas", "canvas", "second", "main"]);
  parts.push(part("cradle", "Launching cradle", style === "sloop" ? cradle(48, 172, 118, H, 3) : cradle(34, 184, 124, H, 4)));
  let what;
  let name;
  if (style === "galleon") {
    const ports = r.pick(["guns", "round", "square"]);
    const planks = r.pick(["planks", "boards"]);
    const banner = r.pick([undefined, "stripes", undefined]);
    what = "a three-masted sailing ship";
    name = ["The Stubborn Gull", "Salt and Biscuits", "The Merry Mistake", "Queen of Tuesday", "The Paper Moon", "The Late Tide"];
    const masts = [[62, 22, 0.86], [112, 10, 1], [160, 24, 0.84]];
    const hull = [[16, 82, 1], [18, 104], [30, 124], [52, 133], [142, 133], [174, 124], [196, 104], [206, 88, 1], [178, 97], [130, 101], [72, 100, 1], [66, 82, 1]];
    parts.push(part("keel", "Keel and ribs", S([[24, 116], [44, 134], [100, 137], [150, 136], [186, 118], [160, 120], [60, 120]], "oak", lit)));
    parts.push(part("hull", "Hull", S(hull, "wood", { ...lit, texture: planks, grain: 5 }), R(0, 122, W, 14, "main", { ...B, clip: true, shade: "lit" }), R(0, 120, W, 2, "second", { ...B, clip: true }), R(66, 103, 150, 5, "second", { ...B, clip: true })));
    parts.push(part("stern", "Stern castle", P([[12, 70], [58, 74], [66, 90], [66, 100], [20, 100]], "main", lit), R(10, 67, 50, 5, "accent", { ...lit, rotate: 5 }), [0, 1, 2].map((k) => R(21 + k * 14, 80, 9, 10, "lamp", { light: true, r: [3, 3, 0, 0] })), R(17, 93, 48, 3, "accent", { outline: "soft" })));
    parts.push(part("deck", "Deck and rail", L([[66, 97], [130, 98], [180, 93], [206, 84]], 3, "pine", { smooth: true }), R(76, 88, 2, 9, "pine", { outline: true, repeat: { dx: 12, dy: 0.1, count: 9 } }), L([[70, 87], [130, 88], [184, 84]], 2, "pine")));
    parts.push(part("masts", "Masts", masts.map(([x, y]) => R(x - 2, y, 5, 98 - y, "wood", { shade: "round", axis: "y" })), L([[196, 90], [222, 70]], 4, "wood", round)));
    parts.push(part("nest", "Crow's nest", masts.slice(1, 2).map(([x, y]) => [R(x - 9, y + 6, 19, 8, "wood", { ...lit, texture: "boards", grain: 4 }), R(x - 11, y + 4, 23, 3, "pine", lit)])));
    const set = (x, y, f, k) => [sail(x + 2, y + (k === 1 ? 16 : 10), 13 * f, 17 * f, 23 * f, cloth), sail(x + 2, y + (k === 1 ? 42 : 34), 18 * f, 23 * f, 30 * f, cloth, { texture: banner, grain: 7, color2: "accent" })];
    masts.forEach(([x, y, f], k) => {
      parts.push(part(`sails-${k + 1}`, ["Mizzen sails", "Main sails", "Fore sails"][k], set(x, y, f, k), k === 1 ? r.pick([[E(x + 3, y + 57, 8, 8, "accent", { outline: "soft" })], [P(starPoints(x + 3, y + 57, 10, 4), "accent", { outline: "soft" })], [R(x - 2, y + 48, 9, 19, "accent", B), R(x - 8, y + 53, 21, 8, "accent", B)]]) : null, R(x - 14 * f, y + (k === 1 ? 14 : 8), 32 * f, 3, "wood"), R(x - 19 * f, y + (k === 1 ? 40 : 32), 42 * f, 3, "wood")));
    });
    parts.push(part("jib", "Jib", S([[176, 44, 1], [184, 66], [217, 75, 1], [196, 78], [180, 82, 1]], cloth, lit)));
    parts.push(part("rigging", "Rigging", L([[112, 12], [66, 90]], 1, "rope", B), L([[160, 26], [221, 71]], 1, "rope", B), L([[62, 24], [16, 70]], 1, "rope", B), L([[160, 26], [112, 14]], 1, "rope", B)));
    parts.push(part("cannons", { guns: "Gun ports", round: "Portholes", square: "Cabin windows" }[ports], [84, 104, 124, 144, 164].map((x) => (ports === "round" ? [E(x + 4, 113, 5, 5, "brass", metal), E(x + 4, 113, 3, 3, "lamp", { light: true, outline: false })] : ports === "square" ? [R(x, 108, 10, 9, "pine", lit), R(x + 2, 110, 6, 5, "lamp", { light: true, outline: false })] : [R(x, 109, 9, 8, "accent", lit), R(x + 2, 111, 6, 4, "dark", B)]))));
    parts.push(part("figurehead", "Figurehead and anchor", S([[200, 92, 1], [208, 82], [215, 80], [213, 88], [206, 98, 1]], "gold", { shade: "round", axis: "ball" }), L([[184, 100], [184, 116]], 2, "iron"), A(184, 111, 6, 6, 10, 170, 2, "iron")));
    parts.push(part("flags", "Flags and lantern", masts.map(([x, y], k) => S([[x + 1, y - 9, 1], [x - 7, y - 10], [x - 17, y - 7, 1], [x - 13, y - 5, 1], [x - 17, y - 1, 1], [x - 7, y - 3], [x + 1, y - 2, 1]], k === 1 ? "accent" : "main", { ...lit })), masts.map(([x, y]) => R(x, y - 10, 2, 12, "wood")), R(10, 58, 7, 9, "lamp", { light: true, r: 2 })));
  } else if (style === "longship") {
    what = "a longship";
    name = ["The Cold Neighbour", "Grandfather's Axe", "The Loud Oar", "Fjord Cat", "Sven's Bad Idea"];
    parts.push(part("ribs", "Ribs and benches", S([[30, 104, 1], [66, 122], [152, 122], [188, 104, 1], [170, 112], [50, 112]], "oak", lit), R(60, 106, 10, 5, "pine", { ...lit, repeat: { dx: 18, dy: 0, count: 6 } })));
    parts.push(part("hull", "Clinker hull", S([[9, 82, 1], [32, 103], [70, 111], [148, 111], [188, 103], [213, 80, 1], [206, 112], [162, 137], [60, 137], [16, 114]], "wood", { ...lit, texture: "planks", grain: 5 })));
    parts.push(part("stems", "Stem and stern post", L([[34, 118], [16, 100], [8, 78], [9, 60], [18, 51], [26, 56], [22, 63]], 6, "main", { shade: "round", smooth: true }), L([[186, 118], [204, 100], [212, 78], [211, 56]], 8, "main", { shade: "round", smooth: true })));
    parts.push(part("head", "Dragon head", S([[206, 62, 1], [203, 48], [196, 42, 1], [207, 36], [219, 38], [223, 45, 1], [214, 48], [221, 53, 1], [216, 57], [216, 64, 1]], "main", lit), E(211, 43, 1.5, 1.5, "lamp", { light: true, outline: "soft" }), P([[204, 41], [198, 30], [210, 36]], "accent", lit), P([[205, 50], [195, 52], [206, 58]], "accent", lit)));
    parts.push(part("mast", "Mast", R(106, 12, 6, 98, "wood", { shade: "round", axis: "y" }), E(109, 12, 4, 4, "gold", round)));
    parts.push(part("yard", "Yard", R(50, 23, 120, 4, "wood", { shade: "round", axis: "x" })));
    parts.push(part("sail", "Striped sail", S([[52, 27, 1], [168, 27, 1], [176, 58], [170, 92, 1], [110, 82], [50, 92, 1], [46, 58]], "second", { ...lit, texture: "stripes", grain: 13, color2: "main" }), r.chance(0.6) ? [E(110, 55, 17, 17, "accent", { outline: "soft" }), L([[101, 58], [106, 50], [113, 60], [118, 51]], 3, "second", B)] : null));
    parts.push(part("ropes", "Ropes", L([[109, 14], [16, 60]], 1, "rope", B), L([[109, 14], [206, 58]], 1, "rope", B), L([[51, 91], [38, 106]], 1, "rope", B), L([[170, 91], [184, 104]], 1, "rope", B)));
    parts.push(part("shields", "Shields", [0, 1, 2, 3, 4, 5, 6].map((k) => { const x = 50 + k * 20; const y = 110 + [-3, 0, 1, 1, 1, 0, -3][k]; return [E(x, y, 9, 9, k % 2 ? "main" : "accent", round), O(x, y, 9, 2, "steel", B), E(x, y, 3, 3, "steel", metal)]; })));
    parts.push(part("oars", "Oars", [0, 1, 2, 3, 4].map((k) => L([[62 + k * 22, 119], [52 + k * 22, 139]], 2, "pine")), [0, 1, 2, 3, 4].map((k) => E(51 + k * 22, 139, 3, 4, "pine", lit))));
    parts.push(part("lantern", "Stern lantern", L([[8, 54], [8, 42]], 2, "iron"), R(4, 34, 9, 10, "lamp", { light: true, r: 2 })));
  } else if (style === "sloop") {
    what = "a sailing yacht";
    name = ["The Second Wind", "Slippery Eel", "Weekend Again", "Mostly Harmless", "The Tilted Teacup"];
    parts.push(part("keel", "Fin keel and rudder", P([[92, 116], [130, 116], [124, 138], [98, 138]], "iron", metal), P([[38, 110], [52, 112], [50, 130], [40, 130]], "iron", metal)));
    parts.push(part("hull", "Hull", S([[20, 92, 1], [24, 106], [44, 118], [120, 122], [170, 114], [214, 90, 1]], "main", lit), S([[10, 111, 1], [90, 113], [214, 104, 1], [214, 130, 1], [10, 130, 1]], "second", { ...B, clip: true, shade: "lit" }), L([[20, 96], [120, 98], [210, 92]], 2, "accent", { ...B, clip: true })));
    parts.push(part("deck", "Teak deck", P([[18, 89], [216, 87], [210, 93], [20, 94]], "pine", { ...lit })));
    parts.push(part("cabin", "Cabin", S([[70, 90, 1], [74, 80], [122, 78], [146, 88, 1]], "white", lit), [0, 1, 2].map((k) => R(80 + k * 16, 82, 10, 5, "glass", { ...glass, r: 2 }))));
    parts.push(part("mast", "Mast and boom", R(116, 5, 4, 84, "steel", { shade: "metal", axis: "y" }), L([[116, 80], [34, 82]], 4, "steel", metal)));
    parts.push(part("mainsail", "Mainsail", S([[114, 8, 1], [114, 77, 1], [36, 79, 1], [58, 54], [88, 26]], cloth, lit), dim(40, 60, 74, 1, -0.75), dim(60, 42, 54, 1, -0.75), dim(80, 25, 34, 1, -0.75), r.chance(0.6) ? E(98, 50, 9, 9, "accent", { outline: "soft" }) : TXT(90, 47, String(r.int(100, 999)), "accent", { font: "5x7" })));
    parts.push(part("jib", "Genoa", S([[122, 12, 1], [212, 84, 1], [160, 82], [124, 84, 1], [134, 50]], r.chance(0.5) ? "accent" : cloth, lit)));
    parts.push(part("stays", "Stays", L([[118, 6], [215, 88]], 1, "steel+1", B), L([[117, 6], [20, 88]], 1, "steel+1", B)));
    parts.push(part("wheel", "Helm", O(46, 82, 7, 2, "wood"), R(45, 84, 3, 7, "wood"), R(26, 82, 12, 8, "accent", { ...lit, r: 2 })));
    parts.push(part("rail", "Rail and lifebuoy", L([[150, 80], [186, 80], [210, 84]], 1, "steel+1"), R(160, 80, 2, 8, "steel+1", { ...B, repeat: { dx: 16, dy: 0, count: 3 } }), O(29, 98, 6, 3, "white", round)));
    parts.push(part("flag", "Pennant", S([[118, 4, 1], [104, 1], [94, 5, 1], [104, 8], [118, 9, 1]], "accent", lit), E(208, 84, 3, 3, "lamp", { light: true })));
  } else {
    what = "a junk with battened sails";
    name = ["The Patient Dragon", "Nine Lanterns", "The Tea Runner", "Jade Whisper"];
    parts.push(part("hull", "Hull", S([[10, 74, 1], [16, 104], [36, 130], [150, 134], [186, 122], [214, 86, 1], [180, 100], [130, 106], [70, 104], [58, 102, 1], [54, 78, 1]], "wood", { ...lit, texture: "planks", grain: 5 }), R(0, 118, W, 20, "main", { ...B, clip: true, shade: "lit" }), E(196, 104, 5, 5, "white", { outline: true }), E(197, 104, 2, 2, "dark", B)));
    parts.push(part("house", "Stern house", R(12, 58, 40, 24, "main", { ...lit }), [0, 1].map((k) => R(19 + k * 15, 65, 9, 11, "lamp", { light: true })), R(9, 80, 48, 4, "pine", lit)));
    parts.push(part("roof", "Stern roof", S([[2, 54, 1], [12, 54], [22, 44], [42, 44], [52, 54], [63, 53, 1], [58, 61, 1], [8, 61, 1]], "accent", { ...lit, texture: "ribs" })));
    parts.push(part("masts", "Masts", R(72, 20, 5, 86, "wood", { shade: "round", axis: "y" }), R(122, 6, 5, 100, "wood", { shade: "round", axis: "y" }), R(170, 26, 5, 74, "wood", { shade: "round", axis: "y" })));
    const fan = (x, y, wide, high, steps) => {
      const out = [S([[x - wide * 0.55, y + 8, 1], [x + wide * 0.2, y, 1], [x + wide * 0.75, y + high * 0.2], [x + wide * 0.86, y + high * 0.6], [x + wide * 0.62, y + high, 1], [x - wide * 0.5, y + high - 2, 1]], cloth === "canvas" ? "accent" : cloth, lit)];
      for (let k = 1; k < steps; k += 1) out.push(L([[x - wide * 0.53, Math.round(y + 8 + (k * (high - 10)) / steps)], [x + wide * 0.82, Math.round(y + (k * high) / steps)]], 2, "pine", { outline: "soft" }));
      return out;
    };
    parts.push(part("sail-1", "Stern sail", fan(74, 24, 30, 60, 5)));
    parts.push(part("sail-2", "Great sail", fan(124, 10, 42, 82, 7)));
    parts.push(part("sail-3", "Fore sail", fan(172, 30, 28, 56, 5)));
    parts.push(part("rail", "Rail", L([[58, 98], [120, 101], [180, 95], [212, 82]], 3, "accent", { smooth: true })));
    parts.push(part("lanterns", "Lanterns", [[62, 88], [104, 92], [148, 91], [188, 86]].map(([x, y]) => [L([[x, y - 6], [x, y]], 1, "dark"), E(x, y + 3, 4, 5, "red", { ...round, light: true })])));
    parts.push(part("rudder", "Rudder", P([[8, 96], [18, 98], [24, 128], [10, 128]], "oak", { ...lit, texture: "boards" })));
    parts.push(part("flags", "Pennants", [[74, 20], [124, 6], [172, 26]].map(([x, y]) => S([[x, y - 5, 1], [x - 8, y - 6], [x - 18, y - 3, 1], [x - 8, y], [x, y + 1, 1]], "gold", lit))));
  }
  return { size: [W, H], what, paint: { main, second, accent }, parts, name };
}

function submarine(r) {
  const style = r.pick(["nautilus", "yellow", "mini"]);
  let [main, second, accent] = r.pick(PAINT);
  const parts = [];
  if (style === "mini") {
    const W = 184;
    const H = 136;
    const cy = 74;
    parts.push(part("skids", "Landing skids", L([[26, 130], [140, 130], [152, 124]], 5, "iron", metal), R(44, 112, 6, 18, "iron", metal), R(112, 112, 6, 18, "iron", metal), R(20, H - 4, 130, 4, "dark")));
    parts.push(part("ballast", "Ballast tanks", R(28, 100, 104, 18, "accent", { shade: "metal", axis: "x", r: 9 }), R(48, 99, 4, 20, "dark", { ...lit, repeat: { dx: 28, dy: 0, count: 3 } })));
    parts.push(part("motor", "Motors", R(8, 62, 30, 24, "iron", { ...metal, r: 4 }), E(7, 74, 4, 18, "brass", metal), R(1, 71, 10, 6, "brass", metal)));
    parts.push(part("cabin", "Crew sphere", S([[60, 36, 1], [104, 32], [104, 116, 1], [60, 114, 1], [30, 98], [22, 74], [32, 50]], "main", { shade: "round", axis: "x" }), E(104, cy, 46, 44, "main", round), dots(66, 44, 0, 9, 8, "main-3")));
    parts.push(part("panel", "Side panel", R(40, 62, 30, 26, "second", { ...lit, r: 4 }), TXT(45, 71, `N${r.int(10, 99)}`, "dark", { font: "5x7" })));
    parts.push(part("window", "Great window", E(118, cy, 33, 33, "brass", metal), E(118, cy, 27, 27, "sea-1", { ...glass, light: true }), E(118, cy + 10, 7, 8, "night", B), R(108, cy + 15, 20, 10, "night", { ...B, r: 4 }), Array.from({ length: 8 }, (_, k) => { const [x, y] = polar(118, cy, 30, k * 45 + 22); return E(x, y, 1.5, 1.5, "brass-2", B); })));
    parts.push(part("hatch", "Hatch", R(74, 20, 34, 16, "main", { shade: "round", axis: "y", r: 3 }), R(70, 16, 42, 7, "second", { ...lit, r: 3 }), O(91, 12, 7, 2, "iron")));
    parts.push(part("lamps", "Floodlights", L([[108, 30], [146, 24]], 4, "iron", round), E(148, 26, 8, 8, "iron", metal), E(152, 26, 5, 7, "lamp", { light: true }), E(130, 34, 6, 6, "iron", metal), E(133, 34, 4, 5, "lamp", { light: true })));
    parts.push(part("arm", "Grabbing arm", L([[122, 114], [150, 104], [166, 88]], 6, "accent", round), E(150, 104, 5, 5, "iron", metal), L([[166, 88], [178, 84]], 3, "steel"), L([[166, 88], [176, 96]], 3, "steel"), E(166, 88, 4, 4, "iron", metal)));
    parts.push(part("fins", "Fins", P([[34, 48], [14, 26], [38, 26], [58, 42]], "accent", lit), P([[34, 98], [12, 112], [32, 114], [48, 104]], "accent", lit)));
    parts.push(part("mast", "Antenna and flag", L([[82, 17], [82, 3]], 2, "steel"), flag(62, 17, 16, 10, "accent", -1)));
    return { size: [W, H], what: "a deep-sea explorer", paint: { main, second, accent }, parts, name: ["The Curious Squid", "Bubble Trouble", "Deep Thoughts", "The Pocket Whale", "Hello Down There"] };
  }
  const W = 224;
  const H = 136;
  const cy = 84;
  if (style === "yellow") [main, second, accent] = r.pick([["#f0b92e", "#f5ecd6", "#e2473c"], ["#ec7a2c", "#f5ecd6", "#2f8fa8"], ["#e07a9a", "#fbf3e6", "#2f8f95"], ["#7cc7a8", "#f8f4e6", "#ec6f5e"]]);
  else [main, second, accent] = r.pick([["#b98a3c", "#6b4a2e", "#2f8f80"], ["#5b6b78", "#b98a3c", "#e2473c"], ["#3f6a5c", "#dca63e", "#c8402e"], ["#7a4a3a", "#dca63e", "#8ed2ee"]]);
  const brassy = style === "nautilus";
  parts.push(part("cradle", "Dry dock cradle", cradle(38, 186, 108, H, 4, 9)));
  parts.push(part("engine", "Electric engine", R(20, cy - 10, 32, 20, "iron", metal), R(4, cy - 3, 24, 6, "steel", metal)));
  parts.push(part("stern", "Stern", S([[18, cy - 5, 1], [44, cy - 20], [74, cy - 29, 1], [74, cy + 27, 1], [44, cy + 18], [18, cy + 5, 1]], "main", { shade: "round", axis: "x", texture: "plates", grain: 18 })));
  parts.push(part("midships", "Midships", R(72, cy - 30, 78, 58, "main", { shade: "round", axis: "x", texture: "plates", grain: 18 }), R(72, cy - 30, 5, 58, "second", { shade: "round", axis: "x" }), R(146, cy - 30, 5, 58, "second", { shade: "round", axis: "x" })));
  parts.push(
    part(
      "bow",
      "Bow",
      brassy
        ? [S([[149, cy - 29, 1], [176, cy - 24], [204, cy - 8], [220, cy, 1], [204, cy + 8], [176, cy + 22], [149, cy + 27, 1]], "main", { shade: "round", axis: "x", texture: "plates", grain: 18 }), P([[200, cy - 6], [223, cy], [200, cy + 6]], "steel", metal)]
        : S([[149, cy - 29, 1], [180, cy - 25], [204, cy - 14], [213, cy], [204, cy + 14], [180, cy + 24], [149, cy + 27, 1]], "main", { shade: "round", axis: "x" }),
    ),
  );
  parts.push(part("stripe", "Waterline", S([[26, cy + 8, 1], [110, cy + 11], [203, cy + 9, 1], [198, cy + 14, 1], [110, cy + 18], [40, cy + 14, 1]], "second", { outline: "soft", shade: "lit" })));
  const ports = brassy ? [90, 114, 134] : [92, 112, 132];
  const eye = [brassy ? 172 : 176, cy - 6, brassy ? 13 : 12];
  parts.push(part("portholes", "Portholes", ports.map((x) => [E(x, cy - 7, 8, 8, "brass", metal), E(x, cy - 7, 5, 5, "lamp", { light: true, outline: "soft" })])));
  parts.push(part("eye", "Observation window", E(eye[0], eye[1], eye[2], eye[2], "brass", metal), E(eye[0], eye[1], eye[2] - 4, eye[2] - 4, "glass", { ...glass, light: true, outline: "soft" }), brassy ? [L([[eye[0] - 9, eye[1]], [eye[0] + 9, eye[1]]], 2, "brass", B), L([[eye[0], eye[1] - 9], [eye[0], eye[1] + 9]], 2, "brass", B)] : null));
  const tower = r.int(82, 98);
  parts.push(part("tower", "Conning tower", S([[tower, cy - 27, 1], [tower + 4, cy - 54], [tower + 12, cy - 58], [tower + 36, cy - 58], [tower + 46, cy - 50], [tower + 54, cy - 27, 1]], "main", { shade: "round", axis: "y" }), R(tower + 1, cy - 61, 44, 6, "second", { ...lit, r: 2 }), E(tower + 17, cy - 43, 5, 5, "brass", metal), E(tower + 17, cy - 43, 3, 3, "lamp", glow), E(tower + 33, cy - 43, 5, 5, "brass", metal), E(tower + 33, cy - 43, 3, 3, "lamp", glow)));
  parts.push(part("periscope", "Periscope", R(tower + 16, 5, 5, 21, "steel", { shade: "metal", axis: "y" }), R(tower + 16, 3, 13, 7, "steel", { ...metal, r: 2 }), R(tower + 27, 4, 3, 5, "glass", { ...B, light: true }), R(tower + 30, 11, 3, 14, "iron")));
  parts.push(part("fins", brassy ? "Dorsal fin and spines" : "Rudder and dive planes", brassy ? [[0, 1, 2, 3].map((k) => P([[34 + k * 12, cy - 16 - k * 4], [30 + k * 12, cy - 30 - k * 6], [45 + k * 12, cy - 19 - k * 4]], "accent", lit)), P([[24, cy - 8], [10, cy - 32], [32, cy - 28], [44, cy - 18]], "accent", lit), P([[26, cy + 6], [12, cy + 26], [34, cy + 24], [46, cy + 16]], "accent", lit)] : [P([[22, cy - 6], [12, cy - 30], [32, cy - 30], [46, cy - 18]], "accent", lit), P([[24, cy + 6], [14, cy + 26], [34, cy + 26], [48, cy + 16]], "accent", lit), P([[162, cy + 14], [188, cy + 12], [180, cy + 24], [158, cy + 24]], "accent", lit)]));
  parts.push(part("propeller", "Propeller", E(8, cy - 13, 5, 12, "brass", metal), E(8, cy + 13, 5, 12, "brass", metal), E(8, cy, 5, 5, "brass", metal)));
  parts.push(part("rail", "Rail and anchor", L([[tower + 56, cy - 40], [tower + 86, cy - 36]], 1, "steel+1"), R(tower + 58, cy - 40, 2, 12, "steel+1", { ...B, repeat: { dx: 12, dy: 1, count: 3 } }), L([[72, cy + 2], [72, cy + 20]], 3, "iron"), A(72, cy + 14, 8, 8, 10, 170, 3, "iron"), O(72, cy, 3, 2, "iron")));
  return { size: [W, H], what: brassy ? "a brass submarine" : "a round-nosed submarine", paint: { main, second, accent }, parts, name: brassy ? ["The Brass Leviathan", "Captain's Folly", "The Iron Whale", "Twenty Leagues Late", "The Quiet Monster"] : ["The Yellow Pickle", "Sardine Class", "Down Periscope", "The Happy Haddock", "Glub"] };
}

function airship(r) {
  const style = r.pick(["zeppelin", "galley"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const H = 144;
  const parts = [];
  const cx = 112;
  const cy = style === "zeppelin" ? 48 : 44;
  const ry = style === "zeppelin" ? r.int(34, 38) : 34;
  const rx = style === "zeppelin" ? 104 : 92;
  const x0 = cx - rx;
  const skin = r.pick(["main", "canvas", "steel", "second"]);
  const other = skin === "main" ? "second" : "main";
  const shape = style === "zeppelin" ? [[x0, cy], [x0 + 18, cy - ry * 0.55], [x0 + 60, cy - ry * 0.94], [cx + 24, cy - ry], [cx + rx * 0.72, cy - ry * 0.74], [cx + rx, cy], [cx + rx * 0.72, cy + ry * 0.74], [cx + 24, cy + ry], [x0 + 60, cy + ry * 0.94], [x0 + 18, cy + ry * 0.55]] : [[x0, cy], [x0 + 20, cy - ry * 0.7], [cx, cy - ry], [cx + rx - 20, cy - ry * 0.7], [cx + rx, cy], [cx + rx - 20, cy + ry * 0.7], [cx, cy + ry], [x0 + 20, cy + ry * 0.7]];
  const seam = (f) => {
    const x = cx + f * rx;
    const h = ry * Math.sqrt(Math.max(0, 1 - f * f)) + 3;
    return S([[x - 5, cy - h, 1], [x + 5, cy - h, 1], [x + 5 + f * 5, cy], [x + 5, cy + h, 1], [x - 5, cy + h, 1], [x - 5 + f * 5, cy]], other, { ...B, clip: true, shade: "round", axis: "x" });
  };
  const envelope = [S(shape, skin, { shade: "round", axis: "x" })];
  const pattern = r.pick(["bands", "belt", "ribs"]);
  if (pattern === "bands") envelope.push([-0.72, -0.24, 0.24, 0.72].map(seam));
  else if (pattern === "belt") envelope.push(R(0, cy - 5, W, 11, other, { ...B, clip: true, shade: "lit" }), R(0, cy - 7, W, 2, "accent", { ...B, clip: true }), R(0, cy + 6, W, 2, "accent", { ...B, clip: true }));
  envelope.push([-0.8, -0.5, -0.17, 0.17, 0.5, 0.8].map((f) => {
    const x = Math.round(cx + f * rx);
    const h = Math.round(ry * Math.sqrt(1 - f * f)) + 2;
    return { type: "line", points: [[x, cy - h], [Math.round(x + f * 6), cy], [x, cy + h]], width: 1, smooth: true, color: `${skin}-1`, ...B, clip: true };
  }));
  if (style === "zeppelin") {
    const gy = cy + ry;
    parts.push(part("stand", "Mooring trestle", cradle(66, 158, 126, H, 3, 9)));
    parts.push(part("frame", "Gondola frame", R(70, gy + 14, 84, 26, "oak", { ...lit, r: [2, 2, 8, 8] }), L([[78, gy + 16], [66, gy - 6]], 3, "iron"), L([[146, gy + 16], [158, gy - 6]], 3, "iron"), L([[100, gy + 14], [100, gy - 2]], 3, "iron"), L([[124, gy + 14], [124, gy - 2]], 3, "iron")));
    parts.push(part("gondola", "Gondola", S([[62, gy + 14, 1], [150, gy + 14, 1], [164, gy + 22], [158, gy + 36], [146, gy + 42, 1], [78, gy + 42, 1], [66, gy + 34]], "wood", { ...lit, texture: "planks" }), R(60, gy + 11, 98, 5, "accent", { ...lit, r: 2 })));
    parts.push(part("windows", "Cabin windows", R(74, gy + 19, 10, 10, "lamp", { light: true, r: 2, repeat: { dx: 14, dy: 0, count: 5 } }), P([[146, gy + 18], [154, gy + 18], [160, gy + 25], [146, gy + 28]], "glass", glass)));
    parts.push(part("ballast", "Sandbags", [72, 86, 134, 148].map((x) => [L([[x, gy + 40], [x, gy + 46]], 1, "rope", B), E(x, gy + 48, 4, 4, "canvas-1", round)])));
    parts.push(part("back", "Rear envelope", envelope, X(cx - 28, 0, W, H, B)));
    parts.push(part("envelope", "Front envelope", envelope, X(0, 0, cx - 28, H, B), r.chance(0.7) ? TXT(cx - 17, cy - 3, r.pick(["LOXPER", "AURORA", "NIMBUS", "CIRRUS", "ZEPHYR"]), "dark", { font: "5x7" }) : P(starPoints(cx, cy, 14, 6), "accent", { outline: "soft" })));
    parts.push(part("fins", "Tail fins", P([[x0 + 36, cy - ry * 0.66], [x0 - 4, cy - 38], [x0 + 6, cy - 6], [x0 + 18, cy - 10]], "accent", lit), P([[x0 + 36, cy + ry * 0.66], [x0 - 4, cy + 38], [x0 + 6, cy + 6], [x0 + 18, cy + 10]], "accent", lit), P([[x0 + 40, cy - 4], [x0 - 6, cy - 7], [x0 - 6, cy + 7], [x0 + 40, cy + 4]], "accent", lit)));
    parts.push(part("nose", "Nose cone", S([[cx + rx - 16, cy - 15, 1], [cx + rx - 4, cy - 9], [cx + rx + 2, cy], [cx + rx - 4, cy + 9], [cx + rx - 16, cy + 15, 1]], "brass", { shade: "metal", axis: "x" })));
    parts.push(part("engines", "Engines", [[44, gy + 6], [174, gy + 4]].map(([x, y]) => [L([[x, y], [x + (x < 100 ? 10 : -10), y - 14]], 3, "iron"), R(x - 11, y - 5, 24, 12, "steel", { shade: "metal", axis: "x", r: 5 })])));
    parts.push(part("propellers", "Propellers", [[44, gy + 6], [174, gy + 4]].map(([x, y]) => [E(x - 13, y - 9, 2.5, 9, "wood", lit), E(x - 13, y + 11, 2.5, 9, "wood", lit), E(x - 13, y + 1, 3, 3, "brass", metal)])));
    parts.push(part("rope", "Mooring rope and flag", L([[cx + rx - 4, cy + 4], [204, 96], [208, H - 8]], 2, "rope", { smooth: true }), R(202, H - 10, 13, 10, "stone", lit)));
    return { size: [W, H], what: "an airship", paint: { main, second, accent }, parts, name: ["The Floating Hotel", "Cloud Nine and a Half", "The Gentle Giant", "Lady Nimbus", "The Lazy Comet"] };
  }
  // a wooden ship hanging under a balloon
  const deck = 104;
  parts.push(part("stand", "Slipway", cradle(52, 176, 128, H, 4, 8)));
  parts.push(part("hull", "Wooden hull", S([[26, 86, 1], [30, 106], [50, 126], [150, 130], [184, 118], [208, 88, 1], [178, 100], [120, deck], [70, deck - 2], [60, 100, 1], [56, 86, 1]], "wood", { ...lit, texture: "planks", grain: 5 }), S([[30, 108, 1], [120, 116], [200, 102, 1], [196, 108, 1], [120, 122], [32, 114, 1]], "main", { ...B, clip: true, shade: "lit" })));
  parts.push(part("cabin", "Captain's cabin", R(28, 72, 34, 30, "main", { ...lit }), R(34, 79, 9, 12, "lamp", { light: true, r: [3, 3, 0, 0] }), R(48, 79, 9, 12, "lamp", { light: true, r: [3, 3, 0, 0] }), P([[22, 73], [68, 73], [62, 66], [28, 66]], "accent", lit)));
  parts.push(part("deck", "Deck rail", L([[62, 94], [120, 97], [180, 92], [208, 82]], 3, "pine", { smooth: true }), R(74, 95, 2, 8, "pine", { ...B, repeat: { dx: 13, dy: 0, count: 8 } })));
  parts.push(part("boiler", "Boiler and funnel", R(92, 84, 26, 18, "copper", { shade: "metal", axis: "x", r: 6 }), R(98, 70, 6, 16, "iron", { shade: "metal", axis: "y" }), E(110, 92, 4, 4, "ember", { light: true })));
  parts.push(part("ropes", "Suspension ropes", [[34, 66, 40], [64, 94, 78], [120, 96, 112], [160, 94, 146], [200, 84, 184]].map(([x, y, tx]) => L([[x, y], [tx, cy + 18]], 2, "rope"))));
  parts.push(part("back", "Rear balloon", envelope, X(cx - 10, 0, W, H, B)));
  parts.push(part("envelope", "Front balloon", envelope, X(0, 0, cx - 10, H, B)));
  parts.push(part("net", "Rope net", L([[x0 + 10, cy + 16], [cx, cy + 26], [cx + rx - 10, cy + 16]], 3, "rope", { smooth: true }), [-0.6, -0.2, 0.2, 0.6].map((f) => R(cx + f * rx - 3, cy + 12 + Math.round((1 - Math.abs(f)) * 9), 6, 6, "brass", metal))));
  parts.push(part("tail", "Tail fan", P([[x0 + 26, cy - 18], [x0 - 14, cy - 34], [x0 - 18, cy], [x0 - 14, cy + 34], [x0 + 26, cy + 18], [x0 + 8, cy]], "accent", { ...lit, texture: "ribs" })));
  parts.push(part("propeller", "Propeller", R(14, 104, 20, 7, "steel", metal), E(14, 94, 3.5, 13, "brass", metal), E(14, 120, 3.5, 13, "brass", metal), E(14, 107, 4, 4, "brass", metal)));
  parts.push(part("wings", "Steering wings", S([[110, 112, 1], [142, 108], [168, 116, 1], [150, 122], [120, 122, 1]], "accent", { ...lit, texture: "ribs", grain: 7 })));
  parts.push(part("bow", "Bowsprit and lantern", L([[204, 88], [222, 78]], 4, "wood", round), L([[212, 84], [212, 92]], 1, "iron"), R(208, 92, 9, 10, "lamp", { light: true, r: 2 })));
  return { size: [W, H], what: "a flying ship", paint: { main, second, accent }, parts, name: ["The Wandering Whale", "Windward Wanda", "The Sky Pirate's Apology", "High Tide", "The Drifting Duchess"] };
}

function balloon(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 160;
  const H = 144;
  const cx = 80;
  const parts = [];
  const pattern = r.pick(["gores", "bands", "star", "zigzag", "face", "checks"]);
  const wide = r.int(46, 60); // half its width, where it is widest
  const at = r.int(34, 42); // and how high that is
  const end = 92;
  const half = (y) => (y < at ? wide * Math.sqrt(Math.max(0, 1 - ((at - y) / (at - 3)) ** 2)) : wide - ((y - at) / (end - at)) ** 1.45 * (wide - 11));
  const outline = [];
  for (let y = 3; y <= end; y += 1) outline.push([cx + half(y), y]);
  for (let y = end; y >= 3; y -= 1) outline.push([cx - half(y), y]);
  const gore = (a, b, color) => {
    const points = [];
    for (let y = 2; y <= end; y += 5) points.push([cx + half(Math.max(3, y)) * a, y]);
    for (let y = end; y >= 2; y -= 5) points.push([cx + half(Math.max(3, y)) * b, y]);
    return P(points, color, { ...B, clip: true, shade: "flat" });
  };
  const slim = outline.filter((_, k) => k % 3 === 0 || k === outline.length - 1);
  const envelope = [P(slim, "main")];
  const sides = [-1.05, -0.86, -0.5, 0, 0.5, 0.86, 1.05];
  const clip = { ...B, clip: true };
  if (pattern === "gores") [1, 3, 5].forEach((k) => envelope.push(gore(sides[k - 1], sides[k], "second")));
  if (pattern === "bands") envelope.push(R(0, 24, W, 14, "second", clip), R(0, 38, W, 10, "accent", clip), R(0, 48, W, 14, "second", clip));
  if (pattern === "zigzag") {
    const zig = (y, high) => {
      const up = [];
      const down = [];
      for (let k = 0; k <= 8; k += 1) {
        up.push([20 + k * 15, y + (k % 2 ? 14 : 0)]);
        down.unshift([20 + k * 15, y + high + (k % 2 ? 14 : 0)]);
      }
      return [...up, ...down];
    };
    envelope.push(P(zig(26, 16), "second", clip), P(zig(42, 8), "accent", clip));
  }
  if (pattern === "star") envelope.push(P(starPoints(cx, 44, 28, 12), "second", clip));
  if (pattern === "checks") envelope.push(R(0, 20, W, 44, "second", { ...clip, texture: "checks", grain: 11, color2: "main" }));
  if (pattern === "face") envelope.push(E(cx, 44, 34, 30, "second", clip), A(cx - 14, 42, 6, 6, 180, 360, 2, "dark", clip), A(cx + 14, 42, 6, 6, 180, 360, 2, "dark", clip), A(cx, 48, 9, 8, 15, 165, 2, "dark", clip), E(cx - 23, 50, 5, 3, "accent", clip), E(cx + 23, 50, 5, 3, "accent", clip));
  // The light on a ball that size: tones laid over the pattern.
  const crescent = (from, to, tone) => {
    const points = [];
    for (let y = 2; y <= end; y += 5) points.push([cx + half(Math.max(3, y)) * from + (y / end) * 4, y]);
    for (let y = end; y >= 2; y -= 5) points.push([cx + half(Math.max(3, y)) * to + 1, y]);
    return { type: "poly", points, tone };
  };
  envelope.push(crescent(0.5, 1.1, -1), crescent(0.8, 1.1, -1), S([[cx - wide * 0.62, 15], [cx - wide * 0.3, 7], [cx - wide * 0.48, 22], [cx - wide * 0.72, 46], [cx - wide * 0.86, 38]], undefined, { tone: 1 }));
  envelope.push(sides.slice(1, 6).map((f) => {
    const points = [];
    for (let y = 4; y <= end; y += 6) points.push([Math.round(cx + half(y) * f), y]);
    return { type: "line", points, width: 1, tone: -1 };
  }));
  parts.push(part("pad", "Launch pad", R(28, H - 5, 104, 5, "wood", { ...lit, texture: "planks" })));
  parts.push(part("basket", "Basket", P([[cx - 17, H - 28], [cx + 17, H - 28], [cx + 14, H - 5], [cx - 14, H - 5]], "pine", { ...lit, texture: "bricks", grain: 3 })));
  parts.push(part("rim", "Padded rim", R(cx - 19, H - 31, 38, 6, "leather", { shade: "round", axis: "x", r: 3 }), R(cx - 16, H - 9, 32, 4, "leather", { shade: "round", axis: "x" })));
  parts.push(part("burner", "Burner", R(cx - 13, H - 36, 26, 4, "steel", metal), R(cx - 7, H - 41, 5, 6, "copper", metal), R(cx + 2, H - 41, 5, 6, "copper", metal)));
  parts.push(part("flame", "Flame", S([[cx - 5, H - 41, 1], [cx - 6, H - 47], [cx - 2, H - 58], [cx + 3, H - 50], [cx + 5, H - 41, 1]], "ember", { light: true, outline: "red" }), S([[cx - 2, H - 41, 1], [cx - 2, H - 46], [cx, H - 51], [cx + 2, H - 41, 1]], "lamp", glow)));
  parts.push(part("poles", "Poles and ropes", [-1, 1].map((k) => L([[cx + k * 15, H - 31], [cx + k * 12, end + 2]], 2, "wood"))));
  parts.push(part("lower", "Lower envelope", envelope, X(0, 0, W, 58, B)));
  parts.push(part("upper", "Upper envelope", envelope, X(0, 58, W, H, B)));
  parts.push(part("skirt", "Skirt", P([[cx - 13, end - 6], [cx + 13, end - 6], [cx + 12, end + 2], [cx - 12, end + 2]], "accent", { ...lit, texture: "ribs", grain: 5 })));
  parts.push(part("crown", "Crown ring", S([[cx - 16, 9, 1], [cx, 2], [cx + 16, 9, 1], [cx + 10, 13], [cx - 10, 13]], "accent", lit), E(cx, 3, 3, 2, "brass", metal)));
  const line = (dx) => 62 + Math.round((1 - (dx / wide) ** 2) * 9);
  parts.push(part("bunting", "Bunting", L([-1, -0.5, 0, 0.5, 1].map((f) => [Math.round(cx + f * half(62)), line(f * half(62))]), 1, "rope", { ...B, smooth: true }), [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map((k, n) => {
    const dx = Math.round((k * half(66)) / 4);
    return P([[cx + dx - 4, line(dx)], [cx + dx + 4, line(dx)], [cx + dx, line(dx) + 8]], n % 2 ? "accent" : "second", lit);
  })));
  parts.push(part("bags", "Sandbags", [cx - 21, cx - 13, cx + 13, cx + 21].map((x, k) => [L([[x, H - 28], [x, H - 21]], 1, "rope", B), E(x, H - 18 + (k % 2), 4, 5, "canvas-1", round)])));
  parts.push(part("anchor", "Mooring lines", L([[cx - 16, H - 14], [32, H - 7]], 1, "rope"), L([[cx + 16, H - 14], [128, H - 7]], 1, "rope"), R(29, H - 11, 5, 8, "iron", lit), R(126, H - 11, 5, 8, "iron", lit), flag(38, H - 26, 14, 9, "accent", 1), flag(120, H - 26, 14, 9, "accent", -1)));
  return { size: [W, H], what: "a hot-air balloon", paint: { main, second, accent }, parts, name: ["Up She Goes", "The Big Onion", "Full of Hot Air", "Uncle Montgolfier", "Cloud Picnic", "The Slow Goodbye"] };
}

function plane(r) {
  const style = r.pick(["biplane", "biplane", "triplane", "seaplane", "racer", "mail"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const H = style === "seaplane" ? 126 : style === "triplane" ? 124 : 112;
  const parts = [];
  const y = style === "seaplane" ? 62 : style === "triplane" ? 70 : H - 48;
  const sea = style === "seaplane";
  const single = style === "racer" || style === "mail";
  parts.push(part("frame", "Fuselage frame", L([[30, y - 2], [180, y - 10]], 3, "pine"), L([[30, y + 6], [180, y + 14]], 3, "pine"), L([[60, y - 4], [80, y + 8], [100, y - 6], [120, y + 10], [140, y - 8], [160, y + 12]], 2, "pine")));
  parts.push(part("engine", style === "mail" || style === "biplane" || sea ? "Radial engine" : "Engine", E(188, y + 1, 12, 17, "iron", metal), [-14, -7, 0, 7, 14].map((d) => R(180, y - 2 + d, 14, 5, "steel", { ...metal })), L([[182, y + 15], [164, y + 20], [150, y + 20]], 4, "steel", metal)));
  parts.push(part("fuselage", "Fuselage", S([[10, y - 4, 1], [60, y - 9], [92, y - 14, 1], [122, y - 13, 1], [138, y - 16], [178, y - 15, 1], [178, y + 16, 1], [130, y + 18], [70, y + 12], [14, y + 4, 1]], "main", { shade: "round", axis: "x" }), S([[10, y - 1, 1], [90, y - 1], [178, y - 3, 1], [178, y + 4, 1], [90, y + 5], [10, y + 2, 1]], "second", { ...B, clip: true })));
  parts.push(part("cowling", "Engine cowling", S([[166, y - 16, 1], [184, y - 17], [194, y - 11], [194, y + 13], [184, y + 18], [166, y + 17, 1]], "accent", { shade: "round", axis: "x" }), E(193, y + 1, 3, 9, "dark", B)));
  parts.push(part("cockpit", style === "mail" ? "Cabin" : "Cockpit", style === "mail" ? [S([[104, y - 13, 1], [112, y - 30], [140, y - 31], [158, y - 15, 1]], "main", lit), P([[112, y - 15], [116, y - 26], [130, y - 27], [130, y - 15]], "glass", glass), P([[133, y - 15], [133, y - 27], [141, y - 27], [152, y - 15]], "glass", glass)] : [E(104, y - 12, 13, 4, "leather", lit), E(105, y - 22, 6, 7, "leather", round), R(105, y - 24, 7, 4, "glass", { outline: true }), S([[100, y - 16, 1], [90, y - 20], [80, y - 16], [84, y - 13], [98, y - 12, 1]], "red", lit), S([[118, y - 13, 1], [122, y - 25, 1], [130, y - 14, 1]], "glass", glass)]));
  parts.push(part("tail", "Tailplane and rudder", S([[10, y - 3, 1], [4, y - 22], [12, y - 33], [24, y - 28], [38, y - 7, 1]], "accent", lit), P([[2, y - 5], [44, y - 8], [38, y - 1], [4, y + 2]], "main", lit), E(18, y - 18, 5, 5, "second", { outline: "soft" })));
  const lowWing = (yy, a = 78, b = 176) => [P([[a, yy], [b, yy - 5], [b + 8, yy + 1], [b - 2, yy + 6], [a + 4, yy + 9], [a - 6, yy + 5]], "second", lit), dim(a + 6, yy - 4, 1, 14, -1, { repeat: { dx: 14, dy: 0, count: 7 } })];
  if (!single) {
    parts.push(part("lower", "Lower wing", lowWing(y + 12)));
    if (style === "triplane") parts.push(part("middle", "Middle wing", lowWing(y - 14, 100, 182)));
    const top = style === "triplane" ? y - 44 : y - 42;
    parts.push(part("struts", "Struts and wires", [92, 120, 150, 172].map((x) => L([[x, y + 13], [x + 3, top + 4]], 2, "pine")), L([[93, y + 12], [152, top + 5]], 1, "steel+1", B), L([[95, top + 5], [150, y + 12]], 1, "steel+1", B)));
    parts.push(part("upper", "Upper wing", P([[72, top + 1], [182, top - 6], [192, top + 1], [180, top + 8], [76, top + 12], [64, top + 7]], "accent", lit), dim(82, top - 6, 1, 20, -1, { repeat: { dx: 14, dy: 0, count: 8 } }), E(94, top + 4, 6, 3.5, "second", { outline: "soft" })));
  } else {
    const wy = style === "mail" ? y - 33 : y + 8;
    parts.push(part("wing", style === "mail" ? "High wing" : "Low wing", P([[78, wy + 2], [170, wy - 6], [184, wy], [172, wy + 7], [82, wy + 13], [68, wy + 8]], "accent", lit), dim(88, wy - 6, 1, 20, -1, { repeat: { dx: 15, dy: 0, count: 6 } }), E(98, wy + 4, 7, 3.5, "second", { outline: "soft" })));
    parts.push(part("struts", style === "mail" ? "Wing struts" : "Racing exhausts", style === "mail" ? [L([[96, wy + 8], [130, y + 14]], 3, "steel", metal), L([[156, wy + 4], [146, y + 14]], 3, "steel", metal)] : [L([[172, y - 8], [160, y - 6]], 4, "steel", metal), L([[172, y - 2], [158, y]], 4, "steel", metal), L([[172, y + 4], [156, y + 6]], 4, "steel", metal)]));
  }
  if (sea) parts.push(part("floats", "Floats", L([[108, y + 16], [100, y + 45]], 3, "steel", metal), L([[152, y + 16], [160, y + 45]], 3, "steel", metal), L([[110, y + 43], [156, y + 18]], 2, "steel"), S([[58, y + 45, 1], [66, y + 41], [170, y + 41], [200, y + 47, 1], [178, y + 60], [120, y + 64], [70, y + 58]], "main", { shade: "round", axis: "x" }), R(60, y + 49, 140, 4, "second", { ...B, clip: true })));
  else {
    const wheelY = H - 13;
    parts.push(part("gear", "Landing gear", L([[132, y + 16], [148, wheelY]], 4, "iron", metal), L([[164, y + 15], [150, wheelY]], 4, "iron", metal), L([[24, y + 3], [16, H - 6]], 3, "iron"), E(16, H - 6, 5, 5, "rubber", round)));
    parts.push(part("wheels", style === "racer" ? "Wheels in spats" : "Wheels", wheel(150, wheelY, 13, { rim: style === "racer" ? "steel" : "accent", fat: 0.35 }), style === "racer" ? S([[126, wheelY + 4, 1], [136, wheelY - 13], [156, wheelY - 17], [170, wheelY - 4], [168, wheelY + 4, 1]], "accent", lit) : null));
  }
  parts.push(part("propeller", "Propeller", S([[199, y - 1, 1], [198, y - 18], [201, y - 37], [207, y - 36], [207, y - 16], [205, y, 1]], "wood", lit), S([[199, y + 2, 1], [197, y + 18], [198, y + 36], [204, y + 38], [207, y + 18], [205, y + 2, 1]], "wood", lit), R(201, y - 36, 5, 5, "gold", { ...B, clip: true }), R(198, y + 32, 6, 5, "gold", { ...B, clip: true }), S([[194, y - 7, 1], [204, y - 6], [212, y + 1], [204, y + 8], [194, y + 9, 1]], "accent", { shade: "metal", axis: "x" })));
  parts.push(part("badge", r.chance(0.5) ? "Squadron badge" : "Registration", r.chance(0.5) ? P(starPoints(66, y + 2, 8, 4), "accent", { outline: "soft" }) : TXT(50, y - 2, `L-${r.int(100, 999)}`, "dark", { font: "5x7" }), R(12, y - 36, 4, 4, "red", { light: true })));
  const what = { biplane: "a biplane", triplane: "a triplane", seaplane: "a seaplane", racer: "an air racer", mail: "a mail plane" }[style];
  return { size: [W, H], what, paint: { main, second, accent }, parts, name: ["The Paper Goose", "Loop the Loop", "Aunt Amelia", "The Barnstormer", "Wing and a Prayer", "Chocks Away", "The Sunday Pilot"] };
}

function helicopter(r) {
  const style = r.pick(["bubble", "rescue", "cargo"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const parts = [];
  if (style === "cargo") {
    const H = 116;
    const square = r.chance(0.5);
    const load = r.pick(["hook", "crate", "tank"]);
    parts.push(part("wheels", "Undercarriage", [[52, 12], [78, 12], [172, 10]].map(([x, rad]) => [L([[x, H - 28], [x, H - rad]], 4, "iron", metal), wheel(x, H - rad, rad, { fat: 0.45 })])));
    parts.push(part("engines", "Twin engines", R(20, 42, 52, 18, "steel", { shade: "metal", axis: "x", r: 6 }), E(20, 51, 4, 7, "ember", { light: true })));
    parts.push(part("cargo", "Cargo hold", S([[18, 58, 1], [40, 46], [150, 44], [186, 48], [206, 62], [210, 78], [196, 90], [170, 94, 1], [48, 94, 1], [22, 76]], "main", lit), S([[14, 70, 1], [120, 72], [212, 68, 1], [212, 75, 1], [120, 79], [14, 77, 1]], "second", { ...B, clip: true })));
    parts.push(part("windows", "Round windows", [66, 84, 102, 120, 138].map((x) => [square ? [R(x - 6, 56, 12, 12, "steel", { ...metal, r: 2 }), R(x - 4, 58, 8, 8, "lamp", { light: true, outline: "soft" })] : [E(x, 62, 6, 6, "steel", metal), E(x, 62, 4, 4, "lamp", { light: true, outline: "soft" })]])));
    parts.push(part("cockpit", "Cockpit glass", S([[172, 50, 1], [188, 50], [204, 62], [208, 74, 1], [190, 74, 1], [172, 66, 1]], "glass", glass), L([[190, 51], [190, 73]], 2, "main")));
    parts.push(part("door", "Loading door", R(146, 60, 20, 32, "main", { ...lit, r: 2 }), R(150, 64, 12, 9, "glass", glass)));
    parts.push(part("rear", "Rear pylon", S([[16, 60, 1], [20, 24], [30, 20], [46, 22], [66, 48, 1]], "main", lit), dim(28, 28, 12, 2, -1, { repeat: { dx: 0, dy: 5, count: 4 } })));
    parts.push(part("front", "Front pylon", S([[150, 46, 1], [158, 32], [176, 30], [186, 36], [190, 50, 1]], "main", lit)));
    parts.push(part("masts", "Rotor masts", R(29, 10, 8, 14, "steel", { shade: "metal", axis: "y" }), R(166, 18, 8, 15, "steel", { shade: "metal", axis: "y" })));
    parts.push(part("rotor-a", "Rear rotor", R(2, 8, 104, 4, "dark", lit), R(2, 8, 10, 4, "accent", lit), R(96, 8, 10, 4, "accent", lit), E(33, 9, 6, 5, "iron", metal)));
    parts.push(part("rotor-b", "Front rotor", R(112, 17, 110, 4, "dark", lit), R(112, 17, 10, 4, "accent", lit), R(212, 17, 10, 4, "accent", lit), E(170, 18, 6, 5, "iron", metal)));
    parts.push(part("hook", "Winch and lamps", E(204, 82, 4, 4, "lamp", { light: true }), L([[110, 94], [110, 106]], 1, "steel"), load === "crate" ? R(100, 101, 20, 15, "pine", { ...lit, texture: "planks", grain: 5 }) : load === "tank" ? R(94, 102, 32, 13, "accent", { shade: "round", axis: "x", r: 6 }) : A(110, 107, 4, 4, 270, 520, 2, "accent"), R(20, 28, 5, 5, "red", { light: true })));
    parts.push(part("name", "Lettering", TXT(86, 82, r.pick(["LOXPER", "HEAVY", "RESCUE 7", "ATLAS"]), "second", { font: "5x7" })));
    return { size: [W, H], what: "a twin-rotor cargo helicopter", paint: { main, second, accent }, parts, name: ["The Flying Banana", "Double Trouble", "Big Lift Bertha", "The Loud Elephant"] };
  }
  const H = 120;
  const bubble = style === "bubble";
  const under = r.pick(["skids", "floats", "wheels"]);
  const tail = r.pick(["rotor", "ring"]);
  const twin = r.chance(0.3); // two rotors on one mast
  const lattice = bubble && r.chance(0.7);
  const struts = [L([[122, 86], [112, H - 10]], 4, "iron", metal), L([[162, 86], [172, H - 10]], 4, "iron", metal)];
  if (under === "floats") parts.push(part("floats", "Floats", struts, S([[82, H - 10], [92, H - 16], [186, H - 16], [206, H - 14, 1], [192, H - 2], [170, H], [96, H], [84, H - 3]], "second", { shade: "round", axis: "x" }), R(100, H - 9, 90, 3, "accent", { ...B, clip: true })));
  else if (under === "wheels") parts.push(part("wheels", "Wheels", struts, wheel(112, H - 9, 9, { fat: 0.45 }), wheel(172, H - 9, 9, { fat: 0.45 }), L([[40, 58], [36, H - 34]], 3, "iron", metal), E(36, H - 32, 5, 5, "rubber", round)));
  else parts.push(part("skids", "Skids", L([[92, H - 5], [186, H - 5], [200, H - 12]], 4, "iron", metal), L([[122, 86], [112, H - 6]], 4, "iron", metal), L([[162, 86], [172, H - 6]], 4, "iron", metal)));
  parts.push(part("engine", "Turbine", R(96, 40, 40, 22, "steel", { shade: "metal", axis: "x", r: 5 }), R(88, 45, 12, 10, "iron", metal)));
  if (lattice) {
    const truss = [];
    for (let k = 0; k < 7; k += 1) truss.push(L([[22 + k * 13, 48 - k * 0.4 + (k % 2 ? 0 : 10)], [35 + k * 13, 48 + (k % 2 ? 11 : 0)]], 2, "accent"));
    parts.push(part("boom", "Lattice tail boom", truss, L([[10, 46], [114, 50]], 3, "accent"), L([[12, 58], [114, 70]], 3, "accent")));
  } else parts.push(part("boom", "Tail boom", S([[8, 48, 1], [60, 48], [116, 44, 1], [116, 72, 1], [60, 62], [8, 57, 1]], "main", { shade: "round", axis: "x" }), S([[8, 52, 1], [116, 58, 1], [116, 63, 1], [8, 55, 1]], "second", { ...B, clip: true })));
  parts.push(part("seats", "Seats and stick", R(146, 58, 12, 26, "leather", { ...round, axis: "y", r: 4 }), R(146, 78, 24, 8, "leather", { ...round, axis: "x", r: 3 }), L([[180, 84], [176, 68]], 2, "dark"), R(182, 72, 10, 14, "iron", lit)));
  if (bubble) {
    parts.push(part("cabin", "Cabin floor", S([[104, 58, 1], [138, 54, 1], [140, 86, 1], [186, 88, 1], [178, 96], [118, 96], [104, 82]], "main", lit)));
    parts.push(part("bubble", "Glass bubble", { type: "ellipse", cx: 168, cy: 68, rx: 33, ry: 30, color: "glass", shade: "glass" }, E(170, 72, 24, 20, undefined, { cut: true, outline: false }), A(168, 68, 33, 30, 0, 360, 3, "glass", { ...B, shade: "flat" }), O(168, 68, 30, 1, "glass+2", B)));
  } else {
    parts.push(part("cabin", "Cabin", S([[100, 62, 1], [112, 46], [140, 40], [172, 44], [196, 62], [204, 78], [192, 92], [120, 94], [102, 82]], "main", lit), R(98, 78, 110, 6, "second", { ...B, clip: true }), X(143, 50, 18, 26, { r: 3 }), { type: "poly", points: [[167, 49, 1], [178, 52], [192, 64], [197, 73, 1], [167, 73, 1]], smooth: true, cut: true }));
    parts.push(part("glass", "Windows", R(143, 50, 18, 26, "glass", { ...glass, r: 3 }), S([[167, 49, 1], [178, 52], [192, 64], [197, 73, 1], [167, 73, 1]], "glass", glass), X(147, 60, 10, 15, { r: [4, 4, 0, 0], ...B })));
    parts.push(part("cross", "Rescue badge", E(124, 66, 10, 10, "white", { outline: "soft" }), R(122, 59, 4, 14, "red", B), R(117, 64, 14, 4, "red", B)));
  }
  parts.push(part("mast", "Rotor mast", R(126, 14, 8, 28, "steel", { shade: "metal", axis: "y" }), S([[108, 46, 1], [116, 36], [144, 36], [152, 46, 1]], bubble ? "accent" : "main", lit)));
  parts.push(part("fin", "Tail fin", P([[20, 50], [2, 26], [14, 26], [38, 49]], "accent", lit), P([[16, 58], [6, 72], [16, 72], [28, 59]], "accent", lit)));
  if (tail === "ring") parts.push(part("tailrotor", "Ring tail", O(14, 52, 13, 4, "accent", round), L([[14, 42], [14, 62]], 2, "steel", B), L([[5, 52], [23, 52]], 2, "steel", B), E(14, 52, 3, 3, "iron", metal)));
  else parts.push(part("tailrotor", "Tail rotor", E(13, 40, 2.5, 13, "steel", lit), E(13, 64, 2.5, 13, "steel", lit), E(13, 52, 4, 4, "iron", metal)));
  parts.push(part("rotor", "Main rotor", R(38, 12, 184, 4, "dark", lit), R(38, 12, 14, 4, "accent", lit), R(208, 12, 14, 4, "accent", lit), R(114, 10, 32, 8, "iron", { ...metal, r: 3 }), E(130, 9, 5, 4, "brass", metal)));
  if (twin) parts.push(part("rotor-low", "Second rotor", R(56, 24, 148, 4, "dark", lit), R(56, 24, 12, 4, "second", lit), R(192, 24, 12, 4, "second", lit), R(120, 22, 20, 7, "iron", { ...metal, r: 2 })));
  parts.push(part("lamps", "Search light and beacon", E(196, 92, 6, 5, "steel", metal), E(199, 92, 3, 4, "lamp", { light: true, outline: "soft" }), E(20, 45, 2, 2, "red", { light: true })));
  const extra = r.pick(["gear", "gear", "horn", "camera"]);
  if (extra === "horn") parts.push(part("extra", "Loudspeakers", P([[186, 88], [204, 82], [204, 100], [186, 95]], "steel", metal), E(204, 91, 3, 9, "dark", lit), R(178, 87, 9, 9, "iron", lit)));
  else if (extra === "camera") parts.push(part("extra", "Camera ball", R(148, 92, 16, 5, "iron", lit), E(156, 102, 8, 8, "steel", metal), E(158, 103, 4, 4, "dark", lit), E(158, 103, 1.5, 1.5, "red", { light: true, outline: false })));
  else parts.push(part("extra", bubble ? "Side basket" : "Winch", bubble ? [R(108, 88, 36, 12, "pine", { ...lit, texture: "net", grain: 4 }), E(118, 87, 6, 4, "canvas", round), E(130, 87, 7, 5, "accent", round)] : [R(150, 38, 22, 6, "iron", metal), L([[170, 42], [170, 60]], 1, "steel"), A(170, 62, 3, 3, 270, 520, 2, "accent")]));
  return { size: [W, H], what: bubble ? "a little bubble helicopter" : "a rescue helicopter", paint: { main, second, accent }, parts, name: ["The Dizzy Dragonfly", "Hover Dover", "Whirly Shirley", "The Egg Beater", "Straight Up"] };
}

// A lattice tower: two legs, rungs and crossed braces.
function lattice(x, y, w, h, color = "red", step = 14) {
  const count = Math.max(1, Math.floor(h / step));
  const tall = h / count;
  const out = [];
  for (let k = 0; k < count; k += 1) {
    const a = Math.round(y + k * tall);
    const b = Math.round(y + (k + 1) * tall);
    out.push(L([[x + 2, a], [x + w - 3, b]], 1, `${color}-1`), L([[x + w - 3, a], [x + 2, b]], 1, `${color}-1`));
  }
  out.push(R(x, y, w, 3, color, { ...lit, repeat: { dx: 0, dy: tall, count: count + 1 } }), R(x, y, 4, h, color, lit), R(x + w - 4, y, 4, h, color, lit));
  return out;
}
const porthole = (x, y, rad, frame = "brass", on = true) => [E(x, y, rad, rad, frame, metal), E(x, y, rad - 3, rad - 3, on ? "lamp" : "glass", on ? { light: true, outline: "soft" } : { ...glass, outline: "soft" })];

function rocket(r) {
  const style = r.pick(["retro", "stack", "shuttle"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 176;
  const H = 144;
  const parts = [];
  const tower = r.pick(["red", "iron", "accent"]);
  const code = `${r.pick(["LX", "RK", "SV", "TX"])}-${r.int(1, 9)}`;
  const letters = (x, y, string, color) => [...string].map((ch, k) => TXT(x, y + k * 9, ch, color, { font: "5x7" }));
  parts.push(part("pad", "Launch pad", R(14, H - 7, 148, 7, "stone", { ...lit, texture: "plates", grain: 20 }), R(14, H - 7, 148, 2, "gold", { outline: "soft", texture: "stripes", grain: 5, color2: "dark" })));
  if (style === "retro") {
    const cx = 98;
    const fat = r.int(24, 29);
    const top = 6;
    const foot = 112;
    const width = (y) => {
      const t = (y - top) / (foot - top);
      return fat * Math.sin(Math.min(1, t * 1.55 + 0.04) * (Math.PI / 2)) * (t > 0.62 ? 1 - ((t - 0.62) / 0.38) ** 2 * 0.42 : 1);
    };
    const slab = (y0, y1, color, more) => {
      const points = [];
      for (let y = y0; y <= y1; y += 3) points.push([cx + width(y), y]);
      points.push([cx + width(y1), y1]);
      for (let y = y1; y >= y0; y -= 3) points.push([cx - width(y), y]);
      points.push([cx - width(y0), y0]);
      return P(points, color, { shade: "round", axis: "y", ...more });
    };
    const checks = r.chance(0.5);
    const n1 = r.int(34, 40);
    const n2 = r.int(76, 82);
    parts.push(part("tower", "Launch tower", lattice(22, 16, 20, H - 22, tower), R(18, 12, 28, 5, tower, lit)));
    parts.push(part("nozzle", "Rocket nozzle", P([[cx - 10, foot - 3], [cx + 10, foot - 3], [cx + 15, foot + 12], [cx - 15, foot + 12]], "iron", { ...metal, axis: "y" }), E(cx, foot + 12, 13, 3, "ember", { light: true })));
    parts.push(part("tail", "Engine section", slab(n2, foot, "main")));
    parts.push(part("middle", "Crew section", slab(n1, n2 + 1, "second", checks ? { texture: "checks", grain: 10, color2: "main" } : {})));
    parts.push(part("nosecone", "Nose cone", slab(top, n1 + 1, "main"), R(cx - 40, n1 - 4, 80, 3, "accent", { ...B, clip: true, shade: "round", axis: "y" })));
    const fin = [[cx - fat + 5, 78, 1], [cx - fat - 12, 96], [cx - fat - 22, 118], [cx - fat - 21, H - 7, 1], [cx - fat - 13, H - 7, 1], [cx - fat - 8, 120], [cx - 15, 109, 1]];
    parts.push(part("fin-left", "Left fin", S(fin, "accent", lit)));
    parts.push(part("fin-right", "Right fin", S(fin.map(([x, y, c]) => [2 * cx - x, y, c ?? 0]), "accent", lit)));
    parts.push(part("fin-middle", "Middle fin", S([[cx - 3, 82, 1], [cx + 3, 82, 1], [cx + 5, 110], [cx + 4, H - 7, 1], [cx - 4, H - 7, 1], [cx - 5, 110]], "accent", lit)));
    parts.push(part("windows", "Portholes", porthole(cx, n1 + 13, 10, "brass", r.chance(0.6)), porthole(cx, n1 + 33, 6, "brass")));
    parts.push(part("door", "Hatch and rivets", R(cx - 6, n2 + 5, 12, 17, "second", { ...lit, r: [6, 6, 1, 1] }), dots(cx - fat + 6, n2 + 4, 3, 0, 4, "dark"), dots(cx + fat - 15, n2 + 4, 3, 0, 4, "dark")));
    parts.push(part("arm", "Access arm", R(40, n1 + 26, cx - 40 - fat + 2, 5, tower, { ...lit }), L([[41, n1 + 40], [cx - fat - 4, n1 + 30]], 2, tower), R(cx - fat - 9, n1 + 18, 11, 14, "steel", metal)));
    parts.push(part("spike", "Antenna", R(cx - 1, 0, 2, 9, "steel"), E(cx, 8, 4, 3, "brass", metal), E(32, 9, 3, 3, "red", { light: true })));
    parts.push(part("lamps", "Floodlights", L([[156, H - 7], [156, H - 34]], 2, "iron"), R(149, H - 39, 12, 7, "lamp", { light: true, r: 2 })));
    return { size: [W, H], what: "a retro moon rocket", paint: { main, second, accent }, parts, name: ["To the Moon, Please", "The Red Pencil", "Destination Tuesday", "Professor's Pride", "The Checkered Comet", "Next Stop: Up"] };
  }
  if (style === "stack") {
    const cx = 106;
    const wide = r.int(15, 18);
    const slim = wide - r.int(2, 4);
    const y1 = 118;
    const y2 = r.int(68, 76);
    const y3 = r.int(36, 42);
    const boosters = r.chance(0.6);
    parts.push(part("tower", "Launch tower", lattice(20, 14, 26, H - 20, tower, 13), R(16, 10, 34, 5, tower, lit)));
    parts.push(part("engines", "Main engines", [-1, 0, 1].map((k) => P([[cx + k * 10 - 4, y1 - 2], [cx + k * 10 + 4, y1 - 2], [cx + k * 10 + 7, y1 + 14], [cx + k * 10 - 7, y1 + 14]], "iron", { ...metal, axis: "y" }))));
    parts.push(part("stage-1", "First stage", R(cx - wide, y2, wide * 2, y1 - y2, "main", { shade: "round", axis: "y" }), R(cx - wide, y1 - 7, wide * 2, 4, "second", { ...B, clip: true, shade: "round", axis: "y" }), R(cx - wide, y2 + 6, wide * 2, 4, "accent", { ...B, clip: true, shade: "round", axis: "y" })));
    parts.push(part("stage-2", "Second stage", P([[cx - slim, y2 - 7], [cx + slim, y2 - 7], [cx + wide, y2 + 1], [cx - wide, y2 + 1]], "dark", { shade: "round", axis: "y", texture: "ribs" }), R(cx - slim, y3, slim * 2, y2 - y3 - 6, "second", { shade: "round", axis: "y" })));
    parts.push(part("capsule", "Capsule", P([[cx - 6, y3 - 15], [cx + 6, y3 - 15], [cx + slim, y3 + 1], [cx - slim, y3 + 1]], "accent", { shade: "round", axis: "y" }), E(cx + 1, y3 - 6, 3, 3, "lamp", { light: true, outline: true })));
    parts.push(part("escape", "Escape tower", L([[cx - 5, y3 - 15], [cx, y3 - 25]], 1, "red"), L([[cx + 5, y3 - 15], [cx, y3 - 25]], 1, "red"), R(cx - 2, y3 - 34, 4, 12, "white", { shade: "round", axis: "y" }), P([[cx - 2, y3 - 33], [cx, y3 - 38], [cx + 2, y3 - 33]], "red")));
    if (boosters) parts.push(part("boosters", "Boosters", [-1, 1].map((k) => { const x = cx + k * (wide + 9); return [P([[x - 5, y1 + 2], [x + 5, y1 + 2], [x + 7, y1 + 12], [x - 7, y1 + 12]], "iron", { ...metal, axis: "y" }), R(x - 8, y2 + 16, 16, y1 - y2 - 12, "second", { shade: "round", axis: "y" }), S([[x - 8, y2 + 17, 1], [x - 5, y2 + 6], [x, y2 + 1], [x + 5, y2 + 6], [x + 8, y2 + 17, 1]], "accent", { shade: "round", axis: "y" }), R(x - 8, y1 - 10, 16, 5, "accent", { outline: "soft", shade: "round", axis: "y" })]; })));
    else parts.push(part("fins", "Fins", P([[cx - wide + 1, y1 - 26], [cx - wide - 18, y1 - 2], [cx - wide - 18, y1 + 8], [cx - wide + 1, y1 - 2]], "accent", lit), P([[cx + wide - 1, y1 - 26], [cx + wide + 18, y1 - 2], [cx + wide + 18, y1 + 8], [cx + wide - 1, y1 - 2]], "accent", lit)));
    parts.push(part("letters", "Lettering", letters(cx - 3, y2 + 13, code.replace("-", ""), "second")));
    parts.push(part("arms", "Access arms", R(44, y3 + 8, cx - slim - 44, 5, tower, lit), R(44, y2 + 8, cx - wide - 44, 5, tower, lit), R(cx - slim - 8, y3 + 1, 9, 13, "steel", metal)));
    parts.push(part("pipes", "Fuel lines", L([[46, y2 + 26], [58, y2 + 34], [cx - wide - (boosters ? 16 : 0), y2 + 28]], 3, "dark", { smooth: true }), L([[46, y1 - 20], [56, y1 - 12], [cx - wide - (boosters ? 16 : 0), y1 - 18]], 3, "dark", { smooth: true })));
    parts.push(part("clamps", "Clamps", [-1, 1].map((k) => P([[cx + k * (wide + 1), y1 + 12], [cx + k * (wide + 6), y1 + 4], [cx + k * (wide + 14), H - 6], [cx + k * (wide + 2), H - 6]], "steel", metal))));
    parts.push(part("lamps", "Tower lights", E(33, 8, 3, 3, "red", { light: true }), [0, 1, 2, 3].map((k) => E(33, 27 + k * 26, 2, 2, "lamp", { light: true })), L([[150, H - 7], [150, H - 34]], 2, "iron"), R(143, H - 39, 12, 7, "lamp", { light: true, r: 2 })));
    return { size: [W, H], what: "a moon rocket on its launch pad", paint: { main, second, accent }, parts, name: ["Heavy Dreams", "The Tall Order", "One Giant Leap Year", "Stage Fright", "The Long Goodbye", "Big Candle"] };
  }
  const cx = 104;
  parts.push(part("tower", "Launch tower", lattice(18, 16, 28, H - 22, tower, 13), R(14, 12, 36, 5, tower, lit)));
  parts.push(part("tank", "Fuel tank", S([[cx - 20, 124, 1], [cx - 20, 40, 1], [cx - 16, 24], [cx - 6, 10], [cx, 6], [cx + 6, 10], [cx + 16, 24], [cx + 20, 40, 1], [cx + 20, 124, 1]], "#c8692f", { shade: "round", axis: "y" }), dim(cx - 20, 56, 40, 1, -0.75, { repeat: { dx: 0, dy: 16, count: 4 } })));
  parts.push(part("boosters", "Solid boosters", [-1, 1].map((k) => { const x = cx + k * 30; return [P([[x - 6, 124], [x + 6, 124], [x + 9, 134], [x - 9, 134]], "iron", { ...metal, axis: "y" }), R(x - 8, 34, 16, 92, "white", { shade: "round", axis: "y" }), P([[x - 8, 35], [x, 17], [x + 8, 35]], "white", { shade: "round", axis: "y" }), R(x - 8, 50, 16, 5, "accent", { outline: "soft", shade: "round", axis: "y" }), R(x - 8, 106, 16, 5, "accent", { outline: "soft", shade: "round", axis: "y" })]; })));
  parts.push(part("nozzles", "Orbiter engines", [-1, 1].map((k) => P([[cx + k * 8 - 4, 120], [cx + k * 8 + 4, 120], [cx + k * 8 + 6, 132], [cx + k * 8 - 6, 132]], "iron", { ...metal, axis: "y" })), E(cx - 8, 132, 5, 2, "ember", glow), E(cx + 8, 132, 5, 2, "ember", glow)));
  parts.push(part("wings", "Delta wings", P([[cx - 12, 72], [cx - 22, 92], [cx - 46, 112], [cx - 46, 121], [cx - 10, 121]], "white", lit), P([[cx + 12, 72], [cx + 22, 92], [cx + 46, 112], [cx + 46, 121], [cx + 10, 121]], "white", lit), P([[cx - 46, 116], [cx - 12, 116], [cx - 12, 121], [cx - 46, 121]], "dark", lit), P([[cx + 46, 116], [cx + 12, 116], [cx + 12, 121], [cx + 46, 121]], "dark", lit)));
  parts.push(part("orbiter", "Orbiter", S([[cx - 14, 122, 1], [cx - 14, 56, 1], [cx - 11, 42], [cx, 32], [cx + 11, 42], [cx + 14, 56, 1], [cx + 14, 122, 1]], "white", { shade: "round", axis: "y" })));
  parts.push(part("doors", "Cargo doors", R(cx - 10, 62, 20, 44, "second", { ...lit }), R(cx - 1, 62, 1, 44, "dark", B), dim(cx - 9, 76, 18, 1, -1, { repeat: { dx: 0, dy: 14, count: 2 } })));
  parts.push(part("cockpit", "Cockpit windows", P([[cx - 9, 50], [cx - 6, 44], [cx + 6, 44], [cx + 9, 50], [cx + 7, 53], [cx - 7, 53]], "night", glass), R(cx - 1, 44, 1, 9, "white", B), S([[cx - 6, 40, 1], [cx, 33], [cx + 6, 40, 1]], "dark", lit)));
  parts.push(part("rudder", "Tail fin", P([[cx - 2, 100], [cx + 2, 100], [cx + 4, 124], [cx - 4, 124]], "accent", lit), R(cx - 11, 110, 6, 14, "main", { shade: "round", axis: "y", r: 2 }), R(cx + 5, 110, 6, 14, "main", { shade: "round", axis: "y", r: 2 })));
  parts.push(part("arm", "Access arm", R(44, 52, cx - 57 - 1, 5, tower, lit), L([[46, 66], [70, 57]], 2, tower), R(cx - 22, 45, 9, 14, "steel", metal)));
  parts.push(part("marks", "Markings", TXT(cx - 34 + 1, 66, "L", "main", { font: "5x7" }), TXT(cx - 33, 76, "X", "main", { font: "5x7" }), TXT(cx + 27, 66, String(r.int(1, 9)), "main", { font: "5x7" }), R(cx - 7, 65, 14, 8, "main", { outline: "soft" })));
  parts.push(part("lamps", "Tower lights", E(32, 9, 3, 3, "red", { light: true }), [0, 1, 2, 3].map((k) => E(32, 29 + k * 26, 2, 2, "lamp", { light: true })), L([[156, H - 7], [156, H - 34]], 2, "iron"), R(149, H - 39, 12, 7, "lamp", { light: true, r: 2 })));
  return { size: [W, H], what: "a space shuttle on its launch pad", paint: { main, second, accent }, parts, name: ["The Return Ticket", "White Elephant", "Orbit and Back by Tea", "The Patient Shuttle", "Starling"] };
}

function rover(r) {
  const style = r.pick(["science", "cabin", "lander"]);
  const [main, second, accent] = r.pick(PAINT);
  const parts = [];
  const foil = r.pick(["gold", "gold", "copper", "steel"]);
  if (style === "lander") {
    const W = 184;
    const H = 140;
    const cx = 92;
    parts.push(part("legs", "Landing legs", [-1, 1].map((k) => [L([[cx + k * 30, 92], [cx + k * 66, H - 6]], 5, "steel", metal), L([[cx + k * 34, 112], [cx + k * 56, H - 22]], 3, "steel", metal), L([[cx + k * 18, 114], [cx + k * 62, H - 10]], 2, "iron")])));
    parts.push(part("pads", "Foot pads", [-1, 1].map((k) => [E(cx + k * 70, H - 3, 15, 4, foil, metal), E(cx + k * 68, H - 7, 4, 3, "steel", metal)])));
    parts.push(part("engine", "Descent engine", P([[cx - 9, 112], [cx + 9, 112], [cx + 16, 128], [cx - 16, 128]], "iron", { ...metal, axis: "y" }), E(cx, 128, 14, 3, "ember", { light: true })));
    parts.push(part("base", "Descent stage", P([[cx - 40, 80], [cx + 40, 80], [cx + 46, 88], [cx + 46, 104], [cx + 38, 114], [cx - 38, 114], [cx - 46, 104], [cx - 46, 88]], foil, { ...lit, texture: "net", grain: 9 }), R(cx - 20, 82, 2, 31, `${foil}-2`, { ...B, repeat: { dx: 39, dy: 0, count: 2 } })));
    parts.push(part("hatchway", "Porch and ladder", R(cx - 14, 80, 28, 5, "steel", metal), ladder(cx - 6, 84, H - 8, 12)));
    parts.push(part("cabin", "Crew cabin", P([[cx - 26, 40], [cx + 26, 40], [cx + 38, 54], [cx + 38, 70], [cx + 28, 81], [cx - 28, 81], [cx - 38, 70], [cx - 38, 54]], "main", lit), dim(cx - 38, 60, 76, 1, -1)));
    parts.push(part("tanks", "Side tanks", E(cx - 40, 62, 13, 13, "second", round), E(cx + 40, 62, 13, 13, "second", round)));
    parts.push(part("windows", "Windows", P([[cx - 24, 48], [cx - 8, 48], [cx - 12, 60], [cx - 22, 58]], "lamp", { light: true }), P([[cx + 24, 48], [cx + 8, 48], [cx + 12, 60], [cx + 22, 58]], "lamp", { light: true })));
    parts.push(part("door", "Hatch", R(cx - 8, 63, 16, 17, "second", { ...lit, r: 4 }), E(cx + 3, 71, 1.5, 1.5, "dark", B)));
    parts.push(part("top", "Docking ring", R(cx - 14, 32, 28, 9, "steel", metal), R(cx - 9, 26, 18, 7, "iron", metal)));
    parts.push(part("dish", "Dish antenna", L([[cx + 26, 40], [cx + 38, 24]], 2, "steel"), S([[cx + 28, 12], [cx + 46, 28], [cx + 44, 34], [cx + 30, 28], [cx + 24, 16]], "white", { shade: "round", axis: "ball" }), L([[cx + 36, 22], [cx + 46, 12]], 1, "steel"), E(cx + 47, 11, 2, 2, "red", { light: true })));
    parts.push(part("thrusters", "Thrusters", [-1, 1].map((k) => [L([[cx + k * 36, 48], [cx + k * 54, 44]], 2, "steel"), P([[cx + k * 52, 38], [cx + k * 58, 36], [cx + k * 58, 52], [cx + k * 52, 50]], "accent", lit)])));
    parts.push(part("flag", "Flag and antenna", flag(18, H - 48, 24, 16, "accent", 1), R(16, H - 24, 3, 22, "steel"), L([[cx - 24, 40], [cx - 30, 14]], 1, "steel+1")));
    return { size: [W, H], what: "a moon lander", paint: { main, second, accent }, parts, name: ["The Eagle's Cousin", "Soft Landing", "The Gold Spider", "Tranquility Bus", "Small Step"] };
  }
  const W = style === "cabin" ? 216 : 200;
  const H = 128;
  const wr = style === "cabin" ? 20 : 15;
  const y = H - wr;
  const xs = style === "cabin" ? [34, 84, 134, 184] : [30, 92, 152];
  const body = H - (style === "cabin" ? 40 : 46);
  const tyre = (x) => [E(x, y, wr, wr, "iron", round), ...Array.from({ length: 10 }, (_, k) => { const [a, b] = polar(x, y, wr - 2, k * 36); return E(a, b, 2, 2, "dark", B); }), E(x, y, wr - 6, wr - 6, foil, metal), E(x, y, 3, 3, "dark", { outline: "soft" })];
  if (style === "science") {
    parts.push(part("bogie", "Rocker arms", L([[30, y], [58, body + 8], [92, y]], 5, "steel", metal), L([[58, body + 8], [118, body + 6], [152, y]], 5, "steel", metal), E(58, body + 8, 5, 5, "iron", metal), E(118, body + 6, 5, 5, "iron", metal)));
    parts.push(part("wheels", "Wheels", xs.map(tyre)));
    parts.push(part("chassis", "Warm box", P([[34, body - 20], [146, body - 20], [152, body - 12], [146, body + 6], [40, body + 6], [30, body - 8]], foil, { ...lit, texture: "net", grain: 8 })));
    parts.push(part("deck", "Deck", R(28, body - 26, 126, 8, "main", { ...lit, r: 2 })));
    const power = r.pick(["pack", "wings", "sail"]);
    const gadget = r.pick(["tubes", "drone", "drill"]);
    const face = r.pick(["eyes", "round", "slab"]);
    parts.push(part("battery", "Power pack", P([[10, body - 40], [34, body - 32], [34, body - 10], [10, body - 18]], "iron", { ...lit, texture: "slats", grain: 4 }), L([[34, body - 22], [42, body - 16]], 3, "steel")));
    if (power === "sail") parts.push(part("panels", "Solar sail", L([[58, body - 26], [58, body - 40]], 4, "steel", metal), P([[26, body - 74], [66, body - 68], [84, body - 34], [44, body - 38]], "night", lit), [0.25, 0.5, 0.75].map((f) => L([[26 + 40 * f, body - 74 + 6 * f], [44 + 40 * f, body - 38 + 4 * f]], 1, "night+2", B)), L([[35, body - 56], [75, body - 51]], 1, "night+2", B)));
    else {
      const x1 = power === "wings" ? 118 : 104;
      parts.push(part("panels", "Solar panels", P([[40, body - 42], [x1, body - 42], [x1 + 6, body - 27], [34, body - 27]], power === "wings" ? "second" : "night", { ...lit }), dim(40, body - 38, x1 - 36, 1, 1.5), dim(36, body - 33, x1 - 32, 1, 1.5), [52, 65, 78, 91].map((x) => dim(x, body - 42, 1, 15, 1.5))));
    }
    parts.push(part("mast", "Camera mast", R(132, body - 66, 6, 42, "steel", { shade: "metal", axis: "y" }), R(129, body - 30, 12, 6, "iron", metal)));
    const eye = (x, rad) => [E(x, body - 73, rad, rad, "dark", round), E(x, body - 73, rad / 2, rad / 2, "sea", glow)];
    parts.push(part("head", "Camera head", face === "round" ? [E(137, body - 72, 13, 10, "main", round), eye(141, 6)] : face === "slab" ? [R(116, body - 80, 42, 12, "accent", { ...lit, r: 2 }), eye(124, 4), eye(136, 4), eye(149, 5)] : [R(120, body - 82, 34, 17, "white", { ...lit, r: 3 }), eye(131, 5), eye(145, 6)]));
    parts.push(part("dish", "Dish", L([[84, body - 42], [84, body - 56]], 2, "steel"), E(82, body - 60, 14, 11, "white", { ...round }), E(80, body - 62, 8, 6, "white-1", { outline: "soft", shade: "round" }), L([[82, body - 61], [94, body - 72]], 1, "steel"), E(95, body - 73, 2, 2, "accent", { light: true })));
    parts.push(part("arm", "Sample arm", L([[150, body - 14], [176, body - 30], [188, body + 2]], 5, "accent", round), E(176, body - 30, 5, 5, "iron", metal), E(150, body - 14, 5, 5, "iron", metal), P([[180, body], [196, body], [198, body + 12], [190, body + 8], [180, body + 13]], "steel", metal)));
    if (gadget === "drone") parts.push(part("drone", "Little helicopter", L([[108, body - 26], [111, body - 33]], 1, "iron"), L([[124, body - 26], [121, body - 33]], 1, "iron"), R(109, body - 40, 14, 8, foil, { ...metal, r: 2 }), R(115, body - 47, 2, 8, "steel"), R(97, body - 46, 38, 2, "dark", { outline: "soft" }), R(100, body - 50, 32, 2, "dark", { outline: "soft" })));
    else if (gadget === "drill") parts.push(part("drill", "Rock drill", R(112, body - 44, 10, 20, "second", { ...lit, r: 2 }), R(115, body - 26, 4, 30, "steel", { shade: "metal", axis: "y" }), P([[112, body + 3], [122, body + 3], [117, body + 20]], "steel", { shade: "metal", axis: "y", texture: "coil", grain: 4 })));
    else parts.push(part("tubes", "Sample tubes", [0, 1, 2, 3].map((k) => R(104 + k * 7, body - 34, 5, 9, ["red", "sea", "green", "gold"][k], { ...round, light: k % 2 === 0 }))));
    parts.push(part("flag", "Flag and whip antenna", flag(22, body - 70, 20, 13, "accent", -1), L([[22, body - 45], [22, body - 24]], 1, "iron"), TXT(60, body - 12, `L${r.int(10, 99)}`, "dark", { font: "5x7" })));
    return { size: [W, H], what: "a planet rover", paint: { main, second, accent }, parts, name: ["Curious George the Fifth", "Dusty", "Opportunity Knocks", "The Pebble Collector", "Six Wheels Good", "Little Wanderer"] };
  }
  parts.push(part("frame", "Truck frame", R(16, H - 32, 184, 8, "iron", metal), xs.map((x) => L([[x, H - 28], [x, y]], 5, "steel", metal))));
  parts.push(part("battery", "Batteries", R(56, H - 30, 14, 12, "accent", { ...lit, repeat: { dx: 50, dy: 0, count: 3 } })));
  parts.push(part("cabin", "Pressure cabin", S([[14, body + 6, 1], [12, body - 28], [22, body - 46, 1], [150, body - 46, 1], [186, body - 36], [206, body - 10], [206, body + 6, 1]], "main", lit), R(0, body - 6, W, 6, "second", { ...B, clip: true, shade: "lit" })));
  parts.push(part("cockpit", "Cockpit glass", S([[150, body - 42, 1], [178, body - 34], [198, body - 10, 1], [150, body - 10, 1]], "glass", glass), L([[172, body - 38], [174, body - 10]], 2, "main")));
  parts.push(part("wheels", "Wheels", xs.map(tyre)));
  parts.push(part("guards", "Mudguards", xs.map((x) => A(x, y, wr + 6, wr + 5, 200, 340, 5, "accent", round))));
  parts.push(part("windows", "Side windows", porthole(108, body - 25, 9, "steel"), porthole(132, body - 25, 9, "steel")));
  parts.push(part("door", "Airlock", R(58, body - 38, 28, 40, "second", { ...lit, r: 4 }), O(72, body - 18, 7, 2, "steel"), R(66, body - 34, 12, 5, "glass", { ...glass, r: 2 })));
  parts.push(part("suits", "Suit ports", [24, 40].map((x) => [R(x, body - 34, 13, 24, "white", { ...round, axis: "y", r: 4 }), E(x + 6.5, body - 34, 6, 6, "white", round), E(x + 7, body - 34, 4, 3, "gold", metal)])));
  parts.push(part("panels", "Solar roof", P([[30, body - 58], [122, body - 58], [130, body - 48], [22, body - 48]], "night", lit), dim(26, body - 53, 102, 1, 1.5), [44, 60, 76, 92, 108].map((x) => dim(x, body - 58, 1, 10, 1.5))));
  parts.push(part("dish", "Dish", L([[144, body - 46], [144, body - 60]], 3, "steel"), S([[132, body - 82], [150, body - 72], [156, body - 58], [146, body - 56], [134, body - 66]], "white", { shade: "round", axis: "ball" }), L([[145, body - 68], [156, body - 78]], 1, "steel"), E(157, body - 79, 2, 2, "accent", { light: true })));
  parts.push(part("lamps", "Floodlights", E(168, body - 47, 4, 4, "lamp", { light: true, repeat: { dx: 10, dy: 5, count: 2 } }), E(206, body + 1, 4, 4, "lamp", { light: true })));
  parts.push(part("arm", "Crane and flag", L([[20, body - 46], [20, body - 74], [40, body - 80]], 4, "accent", round), L([[40, body - 79], [40, body - 66]], 1, "steel+1"), R(36, body - 66, 9, 7, foil, lit)));
  return { size: [W, H], what: "a moon camper", paint: { main, second, accent }, parts, name: ["Craters & Breakfast", "The Moon Camper", "Regolith Rosie", "Home on Eight Wheels", "The Far Side Bus"] };
}

// A house that got up and left: a cottage or a pod on legs.
function walker(r) {
  const [main, second, accent] = r.pick(PAINT);
  const roofColor = r.pick(ROOFS);
  const style = r.pick(["cottage", "pod", "cottage"]);
  const legs = r.pick(["bird", "machine", "spider"]);
  const W = legs === "spider" ? 208 : 176;
  const H = 144;
  const cx = Math.round(W / 2);
  const metalLeg = r.pick(["iron", "steel", "copper", "accent"]);
  const parts = [];
  const base = legs === "spider" ? 100 : 94;
  const bird = r.pick(["#e0a030", "#d9774a", "#e8c04a"]);
  if (legs === "bird") {
    for (const [id, name, k] of [["leg-left", "Left leg", -1], ["leg-right", "Right leg", 1]]) {
      const x = cx + k * 24;
      parts.push(part(id, name, E(x, base + 1, 14, 10, "feather", { ...round, texture: "scales" }), L([[x, base + 6], [x - 9, base + 22], [x + 1, H - 7]], 5, "bird", round), E(x - 8, base + 22, 4, 4, "bird", round), L([[x, H - 6], [x + 17, H - 4]], 4, "bird", round), L([[x, H - 6], [x + 9, H - 3]], 4, "bird", round), L([[x, H - 6], [x - 11, H - 4]], 4, "bird", round)));
    }
  } else if (legs === "machine") {
    for (const [id, name, k] of [["leg-left", "Left leg", -1], ["leg-right", "Right leg", 1]]) {
      const x = cx + k * 26;
      parts.push(part(id, name, E(x, base + 2, 9, 9, "iron", metal), L([[x, base + 4], [x - 10, base + 22]], 9, metalLeg, metal), L([[x - 10, base + 22], [x + 2, H - 11]], 7, metalLeg, metal), L([[x + 4, base + 6], [x + 1, H - 16]], 3, "brass", metal), E(x - 10, base + 22, 6, 6, "brass", metal), P([[x - 12, H - 10], [x + 12, H - 10], [x + 18, H], [x - 14, H]], "iron", metal)));
    }
  } else {
    for (const [id, name, list] of [["leg-back", "Back legs", [-0.5, 0.5]], ["leg-front", "Front legs", [-1, 1]]]) {
      parts.push(part(id, name, list.map((k) => { const wide = Math.abs(k) === 1; const x0 = cx + k * 44; const knee = [cx + k * (wide ? 82 : 70), base - (wide ? 24 : 16)]; const foot = [cx + k * (wide ? 98 : 78), H - 3]; const color = wide ? metalLeg : `${metalLeg}-1`; return [L([[x0, base - 2], knee], wide ? 8 : 6, color, metal), L([knee, foot], wide ? 6 : 5, color, metal), E(knee[0], knee[1], wide ? 6 : 5, wide ? 6 : 5, "brass", metal), E(foot[0], H - 3, 6, 3, "iron", metal)]; })));
    }
  }
  const half = 44;
  parts.push(part("belly", "Belly deck", legs === "bird" ? S([[cx - 50, base - 9, 1], [cx + 50, base - 9, 1], [cx + 40, base + 4], [cx, base + 9], [cx - 40, base + 4]], "feather", { ...lit, texture: "scales" }) : [S([[cx - 52, base - 9, 1], [cx + 52, base - 9, 1], [cx + 40, base + 5], [cx, base + 9], [cx - 40, base + 5]], "iron", { ...metal, texture: "plates" }), dots(cx - 42, base - 4, 12, 0, 8, "brass")], R(cx - 54, base - 12, 108, 5, "pine", { ...lit, texture: "planks" })));
  if (style === "cottage") {
    const wall = base - 12;
    const high = r.int(34, 40);
    const top = wall - high;
    const lean = r.int(-6, 6);
    parts.push(part("walls", "Walls", P([[cx - half + 4, wall], [cx - half, top], [cx + half, top], [cx + half - 4, wall]], "wall", { ...lit, texture: r.pick(["boards", "bricks", "planks"]) }), R(cx - half + 1, top + 14, half * 2 - 2, 3, "oak", { outline: "soft" })));
    parts.push(part("window", "Windows", pane(cx - 36, top + 7, 16, 16, { frame: "second" }), pane(cx + 20, top + 7, 16, 16, { frame: "second" })));
    parts.push(part("door", "Front door", R(cx - 10, wall - 25, 20, 25, "main", { ...lit, texture: "boards", r: [9, 9, 0, 0] }), E(cx + 5, wall - 11, 1.5, 1.5, "gold", { outline: "soft" }), E(cx, wall - 18, 3, 3, "lamp", { light: true, outline: "soft" })));
    parts.push(part("steps", "Rope ladder", L([[cx - 7, wall + 4], [cx - 8, H - 16]], 1, "rope"), L([[cx + 7, wall + 4], [cx + 6, H - 16]], 1, "rope"), R(cx - 9, wall + 11, 18, 3, "pine", { ...lit, repeat: { dx: 0, dy: 8, count: 4 } })));
    parts.push(part("roof", "Crooked roof", S([[cx - half - 12, top + 6, 1], [cx - half + 6, top - 12], [cx - 14 + lean, top - 37, 1], [cx + 10 + lean, top - 38, 1], [cx + half - 4, top - 12], [cx + half + 12, top + 6, 1], [cx, top + 2]], "roof", { ...lit, texture: "shingles" })));
    parts.push(part("attic", "Attic window", E(cx + 1, top - 15, 8, 8, "second", lit), E(cx + 1, top - 15, 5, 5, "lamp", { light: true, outline: "soft" }), R(cx, top - 20, 2, 10, "second", B)));
    parts.push(part("chimney", "Crooked chimney", L([[cx + 28, top - 15], [cx + 28, top - 28], [cx + 34, top - 38]], 9, "brick", { ...round, texture: "bricks" }), R(cx + 28, Math.max(1, top - 46), 14, 6, "stone", lit)));
    parts.push(part("porch", "Porch lamp and washing", L([[cx + half - 1, top + 10], [cx + half + 13, top + 10]], 2, "iron"), R(cx + half + 8, top + 11, 9, 11, "lamp", { light: true, r: 2 }), L([[cx - half - 4, top + 14], [cx - half - 18, top + 12]], 2, "oak"), P([[cx - half - 16, top + 13], [cx - half - 6, top + 14], [cx - half - 7, top + 26], [cx - half - 15, top + 25]], "accent", lit)));
    parts.push(part("vane", "Weathercock", R(cx - 4 + lean, Math.max(2, top - 54), 2, 18, "iron"), S([[cx - 12 + lean, Math.max(6, top - 52)], [cx - 4 + lean, Math.max(3, top - 58)], [cx + 8 + lean, Math.max(4, top - 55)], [cx + 2 + lean, Math.max(8, top - 49)]], "gold", lit)));
    if (r.chance(0.6)) parts.push(part("pots", "Flower boxes", [cx - 28, cx + 28].map((x) => [R(x - 9, top + 23, 18, 5, "brick", lit), E(x - 5, top + 22, 3, 3, "leaf", round), E(x + 1, top + 21, 3, 3, "accent", round), E(x + 6, top + 22, 3, 3, "leaf", round)])));
  } else {
    const cy = base - 44;
    parts.push(part("boiler", "Engine and tanks", R(cx - 60, base - 40, 20, 28, "copper", { shade: "metal", axis: "y", r: 5 }), R(cx + 40, base - 40, 20, 28, "copper", { shade: "metal", axis: "y", r: 5 }), L([[cx - 50, base - 40], [cx - 50, base - 54], [cx - 36, base - 58]], 4, "copper", metal)));
    parts.push(part("pod", "Pod", E(cx, cy, 46, 38, "main", round), R(0, cy + 14, W, 5, "second", { ...B, clip: true, shade: "round", axis: "x" }), dots(cx - 30, cy + 24, 10, 0, 7, "main-3")));
    parts.push(part("eye", "Big window", E(cx + 6, cy - 3, 25, 22, "brass", metal), E(cx + 6, cy - 3, 20, 17, "glass", { ...glass, light: true, outline: "soft" })));
    parts.push(part("pilot", "Pilot's chair", R(cx, cy - 4, 13, 18, "leather", { ...round, axis: "y", r: 4 }), E(cx + 6, cy - 7, 5, 5, "cream", round), R(cx + 1, cy - 12, 11, 4, "accent", { ...lit, r: 2 })));
    parts.push(part("side", "Side hatch", E(cx - 32, cy + 1, 8, 10, "second", lit), E(cx - 32, cy - 1, 4, 5, "lamp", { light: true, outline: "soft" })));
    parts.push(part("hat", "Lookout", R(cx - 22, cy - 48, 40, 14, "second", { ...lit, r: [4, 4, 0, 0] }), R(cx - 16, cy - 45, 7, 8, "lamp", { light: true, repeat: { dx: 11, dy: 0, count: 3 } }), S([[cx - 28, cy - 46, 1], [cx - 2, cy - 48 - (cy - 48 > 8 ? 6 : 1)], [cx + 24, cy - 46, 1]], "roof", lit)));
    parts.push(part("arms", "Grabbing arms", [-1, 1].map((k) => [L([[cx + k * 44, cy + 4], [cx + k * 66, cy + 10], [cx + k * 74, cy + 30]], 6, metalLeg, metal), E(cx + k * 66, cy + 10, 5, 5, "brass", metal), A(cx + k * 75, cy + 38, 7, 8, k > 0 ? 140 : 280, k > 0 ? 400 : 540, 3, "steel", metal)])));
    parts.push(part("funnel", "Funnel", R(cx + 30, cy - 50, 9, 28, "iron", { shade: "round", axis: "y" }), R(cx + 28, cy - 52, 13, 5, "accent", lit)));
    parts.push(part("lamps", "Headlamps", E(cx - 18, cy + 27, 5, 5, "steel", metal), E(cx - 18, cy + 27, 3, 3, "lamp", glow), E(cx + 26, cy + 27, 5, 5, "steel", metal), E(cx + 26, cy + 27, 3, 3, "lamp", glow)));
  }
  return {
    size: [W, H],
    what: style === "pod" ? "a walking machine" : { bird: "a cottage on chicken legs", machine: "a cottage on mechanical legs", spider: "a cottage on spider legs" }[legs],
    paint: { main, second, accent, roof: roofColor, wall: r.pick(WALLS), bird, feather: r.pick(["#8a5a3a", "#c89a5a", "#e8dcc0", "#5a6a8a", "#a8482f"]) },
    parts,
    name: style === "pod" ? ["The Strider", "Stilts", "Mister Stompy", "The Long Legs of the Law", "Puddle Jumper"] : ["Granny's Shortcut", "The Runaway Cottage", "Home Is Where It Walks", "Yaga's Folly", "No Fixed Address"],
  };
}

// ---------------------------------------------------------------- buildings

const bush = (x, y, rx, ry, color = "leaf") => E(x, y, rx, ry, color, { ...round, texture: "leaves" });
const fence = (x0, x1, y, color = "white") => [R(x0, y - 9, x1 - x0, 3, color, { outline: "soft" }), R(x0, y - 4, x1 - x0, 2, color, { outline: "soft" }), P([[x0, y], [x0, y - 11], [x0 + 2, y - 14], [x0 + 4, y - 11], [x0 + 4, y]], color, { repeat: { dx: 7, dy: 0, count: Math.max(1, Math.floor((x1 - x0) / 7)) } })];
// Battlements along the top of a wall that starts at y.
function battlements(x, y, w, color, texture = "stones") {
  const count = Math.max(2, Math.round((w + 4) / 11));
  const step = (w + 4 - 7) / (count - 1);
  return [R(x - 2, y - 8, 7, 8, color, { ...lit, repeat: { dx: step, dy: 0, count } }), R(x - 2, y - 3, w + 4, 7, color, { ...lit, texture })];
}
const coneRoof = (cx, y, half, high, color, more) => P([[cx - half, y], [cx - Math.round(half * 0.42), y - Math.round(high * 0.52)], [cx, y - high], [cx + Math.round(half * 0.42), y - Math.round(high * 0.52)], [cx + half, y], [cx, y + 3]], color, { shade: "round", axis: "y", texture: "shingles", ...more });

function lighthouse(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = r.int(20, 23) * 8;
  const H = 144;
  const cx = r.pick([58, W - 62]);
  const side = cx < W / 2 ? 1 : -1;
  const parts = [];
  const foot = 118;
  const top = r.int(44, 50);
  const wideFoot = r.int(19, 23);
  const wideTop = r.int(11, 14);
  const w = (y) => wideTop + ((y - top) / (foot - top)) * (wideFoot - wideTop);
  const slab = (y0, y1, color, more) => P([[cx - w(y0), y0], [cx + w(y0), y0], [cx + w(y1), y1], [cx - w(y1), y1]], color, { shade: "round", axis: "y", ...more });
  const paint = r.pick(["bands", "spiral", "plain", "half"]);
  const build = r.pick([undefined, "bricks", undefined]);
  const rock = [[4, H, 1], [10, 130], [22, 124], [34, 117], [W - 40, 116], [W - 22, 122], [W - 8, 131], [W - 3, H, 1]];
  parts.push(part("rock", "Rock", S(rock, "stone", { ...lit, texture: "stones", grain: 9 }), S([[0, H, 1], [6, 138], [20, 141], [40, 136], [62, 141], [W / 2, 137], [W - 50, 141], [W - 30, 136], [W - 10, 140], [W, H, 1]], "sea", { ...lit }), S([[10, H - 3], [30, H - 5], [50, H - 3], [30, H - 2]], "white", { ...B, clip: true }), S([[W - 60, H - 3], [W - 40, H - 5], [W - 20, H - 3], [W - 40, H - 2]], "white", { ...B, clip: true })));
  parts.push(part("base", "Foundation ring", P([[cx - wideFoot - 5, foot + 6], [cx - wideFoot - 3, foot - 5], [cx + wideFoot + 3, foot - 5], [cx + wideFoot + 5, foot + 6]], "stone", { shade: "round", axis: "y", texture: "stones", grain: 5 })));
  const levels = [foot - 3, Math.round(top + (foot - top) * 0.66), Math.round(top + (foot - top) * 0.33), top];
  const colors = paint === "bands" ? ["main", "second", "main"] : paint === "half" ? ["second", "second", "main"] : ["second", "second", "second"];
  ["Lower tower", "Middle tower", "Upper tower"].forEach((name, k) => {
    const [y1, y0] = [levels[k], levels[k + 1]];
    const shapes = [slab(y0, y1 + 1, colors[k], { texture: build })];
    if (paint === "spiral") {
      const high = (foot - top) / 3;
      for (let n = -1; n < 4; n += 1) {
        const y = top + n * high;
        shapes.push(P([[cx - 30, y + 16], [cx + 30, y - 6], [cx + 30, y + 7], [cx - 30, y + 29]], "main", { ...B, clip: true, shade: "round", axis: "y" }));
      }
    }
    parts.push(part(`tower-${k + 1}`, name, shapes));
  });
  const hx = side > 0 ? cx + wideFoot + 4 : cx - wideFoot - 4 - 62;
  const roofTop = 74;
  parts.push(part("cottage", "Keeper's cottage", R(hx, 92, 62, 28, "wall", { ...lit, texture: r.pick(["bricks", "boards", undefined]) }), R(hx, 115, 62, 6, "stone", { ...lit, texture: "stones", grain: 5 })));
  parts.push(part("cottage-roof", "Cottage roof and chimney", R(side > 0 ? hx + 44 : hx + 10, roofTop - 8, 9, 22, "brick", { ...lit, texture: "bricks" }), R(side > 0 ? hx + 42 : hx + 8, roofTop - 11, 13, 4, "stone", lit), P([[hx - 5, 95], [hx + 6, roofTop], [hx + 56, roofTop], [hx + 67, 95]], "roof", { ...lit, texture: "shingles" })));
  parts.push(part("cottage-door", "Cottage door and windows", R(hx + 25, 99, 12, 21, "accent", { ...lit, texture: "boards" }), E(hx + 34, 110, 1, 1, "gold", B), pane(hx + 7, 100, 11, 11), pane(hx + 44, 100, 11, 11)));
  parts.push(part("door", "Tower door", P(archPoints(cx - 7, foot - 24, 14, 24), "stone", lit), P(archPoints(cx - 5, foot - 21, 10, 21), "accent", { ...lit, texture: "boards" }), R(cx - 10, foot - 1, 20, 4, "stone", lit), R(cx - 13, foot + 3, 26, 4, "stone", lit)));
  parts.push(part("windows", "Tower windows", [0.22, 0.5].map((f, k) => { const y = Math.round(top + (foot - top) * f); return pane(cx - 4 + (k ? -3 : 3), y, 8, 12, { arch: true, frame: "stone", cross: false }); })));
  parts.push(part("gallery", "Gallery", P([[cx - wideTop, top + 4], [cx - wideTop - 8, top - 4], [cx + wideTop + 8, top - 4], [cx + wideTop, top + 4]], "dark", { shade: "round", axis: "y" }), R(cx - wideTop - 9, top - 7, wideTop * 2 + 18, 4, "stone", lit)));
  parts.push(part("lamp", "The great lamp", R(cx - 9, top - 29, 18, 23, "glass", { light: true, shade: "glass" }), E(cx, top - 18, 7, 8, "lamp", { light: true, outline: "soft" }), E(cx, top - 18, 3, 4, "white", glow)));
  parts.push(part("lantern", "Lantern room", R(cx - 10, top - 10, 20, 5, "main", { shade: "round", axis: "y" }), R(cx - 11, top - 31, 3, 22, "main"), R(cx + 8, top - 31, 3, 22, "main"), L([[cx - wideTop - 8, top - 14], [cx + wideTop + 8, top - 14]], 1, "steel+1"), R(cx - wideTop - 8, top - 14, 1, 8, "steel+1", { repeat: { dx: (wideTop * 2 + 16) / 6, dy: 0, count: 7 } })));
  parts.push(part("dome", "Dome", S([[cx - 14, top - 30, 1], [cx - 11, top - 38], [cx, top - 44], [cx + 11, top - 38], [cx + 14, top - 30, 1]], "main", { shade: "round", axis: "ball" }), R(cx - 1, Math.max(0, top - 50), 2, 8, "iron")));
  const farX = side > 0 ? W - 14 : 14;
  parts.push(part("jetty", "Jetty and boat", R(side > 0 ? W - 44 : 6, 126, 38, 4, "pine", { ...lit, texture: "planks" }), R(side > 0 ? W - 40 : 10, 129, 4, 12, "oak", { ...lit, repeat: { dx: 14, dy: 0, count: 3 } }), S([[farX - 13, 130, 1], [farX + 13, 130, 1], [farX + 8, 139], [farX - 8, 139]], "accent", { ...lit, texture: "planks", grain: 3 })));
  parts.push(part("garden", "Flagpole and bushes", flag(side > 0 ? hx + 66 : hx - 5, 70, 16, 10, "accent", side), R(side > 0 ? hx + 66 : hx - 5, 90, 1, 30, "iron"), bush(hx + 6, 118, 7, 5), bush(hx + 55, 118, 8, 5)));
  return { size: [W, H], what: "a lighthouse", paint: { main, second, accent, wall: r.pick(WALLS), roof: r.pick(ROOFS) }, parts, name: ["The Last Light", "Old Winker", "Gull's Rest", "The Foggy Candle", "Keep Left", "The Patient Lamp"] };
}

function house(r) {
  const style = r.pick(["cottage", "manor", "townhouse", "barn"]);
  const [main, second, accent] = r.pick(PAINT);
  const roofTexture = r.pick(["shingles", "shingles", "shingles", "thatch"]);
  const roof = roofTexture === "thatch" ? r.pick(["#c99a4a", "#b5843c", "#d8b060"]) : r.pick(ROOFS);
  const wall = r.pick(WALLS);
  const wallTexture = r.pick(["bricks", "boards", "planks", undefined, undefined]);
  const timber = !wallTexture && r.chance(0.6);
  const W = 208;
  const H = 144;
  const ground = H - 8;
  const parts = [];
  const paint = { main, second, accent, wall, roof };
  parts.push(part("ground", "Garden plot", R(4, ground - 1, W - 8, 9, "grass", { ...lit, texture: "leaves" }), S([[W / 2 - 12, ground], [W / 2 + 12, ground], [W / 2 + 20, H - 1, 1], [W / 2 - 20, H - 1, 1]], "stone", { outline: "soft", shade: "flat", texture: "stones", grain: 5 })));
  let what;
  let name;
  const beams = (x, y, w, h) => (timber ? [R(x, y, w, 3, "oak", { outline: "soft" }), R(x, y + h - 3, w, 3, "oak", { outline: "soft" }), R(x, y, 3, h, "oak", { outline: "soft" }), R(x + w - 3, y, 3, h, "oak", { outline: "soft" })] : []);
  const gable = (x0, x1, y, high, over = 7) => P([[x0 - over, y + 4], [(x0 + x1) / 2 - 3, y - high], [(x0 + x1) / 2 + 3, y - high], [x1 + over, y + 4], [x1 + over - 9, y + 4], [(x0 + x1) / 2, y - high + 13], [x0 - over + 9, y + 4]], "roof", { ...lit, texture: roofTexture });
  if (style === "cottage") {
    what = "a cottage";
    name = ["Honeysuckle Corner", "The Crooked Kettle", "Mossy Doorstep", "Number Seven", "The Sleepy Chimney"];
    const x0 = 46;
    const x1 = 150;
    const eaves = ground - 40;
    const ridge = eaves - r.int(48, 56);
    parts.push(part("foundation", "Stone foundation", R(x0 - 3, ground - 7, x1 - x0 + 6, 8, "stone", { ...lit, texture: "stones", grain: 6 })));
    parts.push(part("walls", "Walls", R(x0, eaves - 2, x1 - x0, ground - eaves - 4, "wall", { ...lit, texture: wallTexture }), beams(x0, eaves - 2, x1 - x0, ground - eaves - 4)));
    parts.push(part("chimney", "Chimney", R(118, ridge - 12, 14, 44, "brick", { ...lit, texture: "bricks" }), R(115, ridge - 15, 20, 5, "stone", lit), R(120, ridge - 20, 4, 6, "brick-1", lit), R(127, ridge - 20, 4, 6, "brick-1", lit)));
    parts.push(part("roof", "Roof", S([[x0 - 14, eaves + 6, 1], [x0 - 2, eaves - 14], [x0 + 16, ridge + 4], [x0 + 24, ridge, 1], [x1 - 24, ridge, 1], [x1 - 16, ridge + 4], [x1 + 2, eaves - 14], [x1 + 14, eaves + 6, 1], [98, eaves + 2]], "roof", { ...lit, texture: roofTexture })));
    parts.push(part("dormers", "Dormers", [72, 124].map((x) => [R(x - 11, eaves - 30, 22, 20, "wall", lit), pane(x - 6, eaves - 27, 12, 14, { frame: "second" }), P([[x - 16, eaves - 28], [x, eaves - 44], [x + 16, eaves - 28], [x + 12, eaves - 25], [x, eaves - 36], [x - 12, eaves - 25]], "roof", { ...lit, texture: roofTexture })])));
    parts.push(part("door", "Front door", P(archPoints(88, ground - 31, 20, 28), "stone", lit), P(archPoints(91, ground - 28, 14, 25), "main", { ...lit, texture: "boards" }), E(101, ground - 14, 1.5, 1.5, "gold", { outline: "soft" }), R(84, ground - 4, 28, 5, "stone", lit)));
    parts.push(part("windows", "Windows and shutters", [54, 118].map((x) => [pane(x + 5, ground - 32, 15, 16, { frame: "second" }), R(x - 1, ground - 32, 6, 16, "main", { ...lit, texture: "slats" }), R(x + 20, ground - 32, 6, 16, "main", { ...lit, texture: "slats" })])));
    parts.push(part("wing", "Lean-to shed", R(x1 - 1, ground - 26, 32, 26, "pine", { ...lit, texture: "boards" }), R(x1 + 9, ground - 18, 12, 18, "oak", { ...lit, texture: "boards" }), P([[x1 - 2, ground - 36], [x1 + 36, ground - 27], [x1 + 36, ground - 22], [x1 - 2, ground - 29]], "roof", { ...lit, texture: roofTexture })));
    parts.push(part("tree", "Apple tree", L([[22, ground], [21, ground - 30]], 6, "wood", round), L([[21, ground - 22], [32, ground - 36]], 3, "wood", round), crown(24, ground - 48, 21, 19, "leaf", r), [[14, 50], [27, 57], [34, 44], [20, 40]].map(([x, up]) => E(x, ground - up, 2.5, 2.5, "red", { ...round, outline: "soft" }))));
    parts.push(part("fence", "Garden fence", fence(4, 46, ground + 6), bush(58, ground, 8, 6), E(56, ground - 3, 1.5, 1.5, "accent", B), E(61, ground - 1, 1.5, 1.5, "second", B), bush(136, ground, 8, 6), E(133, ground - 2, 1.5, 1.5, "accent", B), E(139, ground - 3, 1.5, 1.5, "second", B)));
    parts.push(part("lamp", "Lamp and letterbox", R(112, ground - 26, 7, 9, "lamp", { light: true, r: 2 }), R(111, ground - 28, 9, 3, "iron"), L([[182, ground + 4], [182, ground - 10]], 2, "oak"), R(176, ground - 17, 14, 9, "accent", { ...lit, r: [4, 4, 0, 0] }), R(188, ground - 19, 2, 6, "red", B)));
  } else if (style === "manor") {
    what = "an old manor house";
    name = ["Bramblewick Hall", "The Creaky Staircase", "Seven Chimneys", "Lady Quill's House", "Upper Muddle"];
    const eaves = ground - 62;
    parts.push(part("foundation", "Foundation", R(20, ground - 7, 168, 8, "stone", { ...lit, texture: "stones", grain: 6 })));
    parts.push(part("middle", "Main walls", R(56, eaves, 96, ground - eaves - 6, "wall", { ...lit, texture: wallTexture }), beams(56, eaves, 96, 30)));
    parts.push(part("chimneys", "Chimneys", [74, 124].map((x) => [R(x, eaves - 42, 11, 30, "brick", { ...lit, texture: "bricks" }), R(x - 2, eaves - 45, 15, 5, "stone", lit)])));
    parts.push(part("roof", "Main roof", P([[46, eaves + 4], [68, eaves - 30], [140, eaves - 30], [162, eaves + 4]], "roof", { ...lit, texture: roofTexture })));
    parts.push(part("wings", "Side wings", [24, 142].map((x) => [P([[x, ground - 6], [x, eaves + 4], [x + 21, eaves - 26], [x + 42, eaves + 4], [x + 42, ground - 6]], "wall", { ...lit, texture: wallTexture }), timber ? [R(x + 1, eaves + 2, 40, 3, "oak", { outline: "soft" }), L([[x + 6, eaves + 3], [x + 21, eaves - 18], [x + 35, eaves + 3]], 2, "oak", { outline: "soft" })] : []])));
    parts.push(part("gables", "Gable roofs", gable(24, 66, eaves, 31), gable(142, 184, eaves, 31)));
    parts.push(part("upper", "Upper windows", [38, 156].map((x) => pane(x, eaves + 7, 14, 16, { frame: "second" })), [76, 118].map((x) => pane(x, eaves + 7, 13, 15, { frame: "second" })), [45, 163].map((x) => [E(x, eaves - 8, 5, 5, "second", lit), E(x, eaves - 8, 3, 3, "lamp", { light: true, outline: "soft" })])));
    parts.push(part("lower", "Bay windows", [33, 151].map((x) => [R(x - 1, ground - 32, 26, 26, "second", lit), pane(x + 1, ground - 30, 10, 18, { frame: "second", sill: false }), pane(x + 13, ground - 30, 10, 18, { frame: "second", sill: false }), P([[x - 4, ground - 31], [x + 2, ground - 38], [x + 22, ground - 38], [x + 28, ground - 31]], "roof", lit)])));
    parts.push(part("porch", "Porch", R(84, ground - 36, 40, 5, "second", lit), P([[80, ground - 35], [104, ground - 50], [128, ground - 35]], "roof", { ...lit, texture: roofTexture }), R(85, ground - 32, 5, 28, "second", { ...round, axis: "y" }), R(118, ground - 32, 5, 28, "second", { ...round, axis: "y" }), R(80, ground - 5, 48, 6, "stone", lit)));
    parts.push(part("door", "Double door", R(93, ground - 31, 22, 27, "main", { ...lit, texture: "boards" }), R(103, ground - 31, 2, 27, "dark", B), E(101, ground - 17, 1, 1, "gold", B), E(107, ground - 17, 1, 1, "gold", B), R(95, ground - 29, 18, 5, "lamp", { light: true, outline: "soft" })));
    parts.push(part("balcony", "Balcony", pane(97, eaves + 4, 14, 20, { frame: "second", arch: true, sill: false }), R(90, eaves + 23, 28, 3, "stone", lit), R(91, eaves + 14, 2, 9, "second", { outline: "soft", repeat: { dx: 6, dy: 0, count: 5 } }), R(90, eaves + 13, 28, 2, "second", { outline: "soft" })));
    parts.push(part("hedges", "Hedges and trees", [12, 196].map((x) => [R(x - 2, ground - 12, 4, 12, "wood"), S([[x - 9, ground - 8, 1], [x - 10, ground - 24], [x, ground - 48], [x + 10, ground - 24], [x + 9, ground - 8, 1]], "pine2", { ...round, axis: "y", texture: "leaves" })]), bush(66, ground - 2, 10, 6), bush(142, ground - 2, 10, 6)));
    parts.push(part("lamps", "Lamps and weather vane", [78, 130].map((x) => [L([[x, ground + 2], [x, ground - 16]], 2, "iron"), R(x - 4, ground - 24, 8, 9, "lamp", { light: true, r: 2 })]), L([[104, eaves - 30], [104, eaves - 44]], 1, "iron"), P([[96, eaves - 42], [112, eaves - 42], [108, eaves - 46]], "gold")));
  } else if (style === "townhouse") {
    what = "a row of town houses";
    name = ["The Leaning Neighbours", "Baker, Tailor, Cat", "Canal Street 12", "Three Doors Down", "Skinny Row"];
    const colors = r.some(["#c8553d", "#e0a030", "#4f7f8f", "#7f9a5a", "#e8c9a0", "#a8506a", "#5f6fa0", "#f0e3c6"], 3);
    colors.forEach((color, k) => (paint[`house${k + 1}`] = color));
    parts.push(part("foundation", "Quay", R(16, ground - 5, 176, 10, "stone", { ...lit, texture: "stones", grain: 6 })));
    [[20, 54], [74, 60], [134, 54]].forEach(([x, w], k) => {
      const top = ground - r.int(74, 88);
      const shape = r.pick(["step", "bell", "point"]);
      const mid = x + w / 2;
      const crest =
        shape === "step"
          ? [[x, top + 4], [x, top - 6], [x + 8, top - 6], [x + 8, top - 16], [x + 16, top - 16], [x + 16, top - 26], [x + w - 16, top - 26], [x + w - 16, top - 16], [x + w - 8, top - 16], [x + w - 8, top - 6], [x + w, top - 6], [x + w, top + 4]]
          : shape === "point"
            ? [[x - 2, top + 4], [x - 2, top], [mid - 3, top - 30], [mid + 3, top - 30], [x + w + 2, top], [x + w + 2, top + 4]]
            : [[x, top + 4], [x + 2, top - 6], [x + 12, top - 11], [x + 15, top - 22], [mid, top - 29], [x + w - 15, top - 22], [x + w - 12, top - 11], [x + w - 2, top - 6], [x + w, top + 4]];
      const color = `house${k + 1}`;
      const texture = r.pick(["bricks", "bricks", undefined]);
      const floors = [];
      for (let y = top + 8; y < ground - 42; y += 24) floors.push(pane(x + 7, y, 13, 17, { frame: "second", on: r.chance(0.75) }), pane(x + w - 20, y, 13, 17, { frame: "second", on: r.chance(0.75) }));
      parts.push(part(`house-${k + 1}`, ["Left house", "Middle house", "Right house"][k], R(x, top, w, ground - top - 4, color, { ...lit, texture })));
      parts.push(part(`gable-${k + 1}`, ["Left gable", "Middle gable", "Right gable"][k], P(crest, color, { ...lit, texture }), R(x - 1, top + 1, w + 2, 4, "second", lit), E(mid, top - 9, 5, 5, "second", lit), E(mid, top - 9, 3, 3, "lamp", { light: true, outline: "soft" })));
      parts.push(part(`front-${k + 1}`, ["Left shop front", "Middle shop front", "Right shop front"][k], floors, R(x + 5, ground - 33, 12, 28, "main", { ...lit, texture: "boards" }), R(x + 6, ground - 32, 10, 6, "lamp", { light: true, outline: "soft" }), R(x + 21, ground - 29, w - 27, 18, "second", lit), R(x + 23, ground - 27, w - 31, 14, "lamp", { light: true, outline: "soft" }), k === 1 ? [P([[x + 19, ground - 35], [x + w - 4, ground - 35], [x + w - 1, ground - 27], [x + 16, ground - 27]], "accent", { ...lit, texture: "stripes", grain: 5, color2: "second" })] : R(x + 21, ground - 34, w - 27, 5, "accent", lit)));
    });
    parts.push(part("street", "Street lamps", [14, 194].map((x) => [L([[x, ground + 2], [x, ground - 30]], 2, "iron"), R(x - 4, ground - 39, 8, 10, "lamp", { light: true, r: 2 }), R(x - 5, ground - 41, 10, 3, "iron")]), E(72, ground - 3, 5, 5, "leaf", round), R(68, ground - 1, 8, 5, "brick", lit), E(134, ground - 3, 5, 5, "leaf", round), R(130, ground - 1, 8, 5, "brick", lit)));
  } else {
    what = "a red barn";
    name = ["Hay Hay", "The Cow's Opinion", "Early Rooster", "Three Hens Farm", "The Big Red"];
    Object.assign(paint, { wall: r.pick(["#b5402f", "#a8432c", "#c25a3a", "#5a7a5a", "#d9a04a"]), roof: r.pick(["#5a5f74", "#4a4a58", "#7a4a3a"]) });
    const eaves = ground - 48;
    const top = eaves - 46;
    parts.push(part("foundation", "Stone footing", R(48, ground - 6, 112, 7, "stone", { ...lit, texture: "stones", grain: 6 })));
    parts.push(part("silo", "Silo", R(14, 34, 32, ground - 34, "steel", { shade: "round", axis: "y", texture: "slats", grain: 9 }), D(30, 36, 17, 17, "roof", round)));
    parts.push(part("walls", "Barn walls", P([[52, ground - 5], [52, eaves], [66, eaves - 27], [104, top], [142, eaves - 27], [156, eaves], [156, ground - 5]], "wall", { ...lit, texture: "boards", grain: 6 })));
    parts.push(part("loft", "Hay loft", R(92, eaves - 24, 24, 22, "dark", lit), E(98, eaves - 5, 7, 5, "gold", { ...round, texture: "thatch" }), E(109, eaves - 4, 7, 5, "gold", { ...round, texture: "thatch" }), R(90, eaves - 26, 28, 3, "white", lit), R(90, eaves - 3, 28, 3, "white", lit)));
    parts.push(part("roof", "Gambrel roof", P([[44, eaves + 5], [61, eaves - 30], [104, top - 7], [147, eaves - 30], [164, eaves + 5], [156, eaves + 5], [142, eaves - 25], [104, top + 4], [66, eaves - 25], [52, eaves + 5]], "roof", { ...lit, texture: "shingles" })));
    parts.push(part("doors", "Barn doors", R(82, ground - 40, 44, 36, "wall-1", { ...lit, texture: "boards" }), R(82, ground - 40, 44, 3, "white", { outline: "soft" }), R(82, ground - 7, 44, 3, "white", { outline: "soft" }), R(102, ground - 40, 4, 36, "white", { outline: "soft" }), L([[84, ground - 37], [101, ground - 8]], 2, "white", { outline: "soft" }), L([[124, ground - 37], [107, ground - 8]], 2, "white", { outline: "soft" })));
    parts.push(part("windows", "Windows", pane(60, ground - 34, 13, 14, { frame: "white" }), pane(135, ground - 34, 13, 14, { frame: "white" })));
    parts.push(part("cupola", "Cupola and rooster", R(97, top - 20, 14, 15, "white", { ...lit, texture: "slats" }), P([[93, top - 19], [104, top - 29], [115, top - 19]], "roof", lit), L([[104, top - 29], [104, top - 38]], 1, "iron"), S([[97, top - 38], [101, top - 41], [106, top - 40], [110, top - 44], [111, top - 38], [104, top - 35]], "gold", lit)));
    parts.push(part("shed", "Tractor shed", R(158, ground - 28, 40, 28, "pine", { ...lit, texture: "boards" }), R(163, ground - 22, 30, 22, "dark"), P([[154, ground - 28], [160, ground - 37], [202, ground - 32], [202, ground - 26]], "roof", { ...lit, texture: "shingles" })));
    parts.push(part("tractor", "Little tractor", R(168, ground - 13, 18, 7, "accent", lit), R(167, ground - 20, 9, 9, "accent", lit), E(171, ground - 5, 6, 6, "rubber", round), E(171, ground - 5, 3, 3, "gold", B), E(185, ground - 4, 4, 4, "rubber", round), E(185, ground - 4, 2, 2, "gold", B), E(188, ground - 11, 1.5, 1.5, "lamp", { light: true, outline: "soft" })));
    parts.push(part("hay", "Hay bales", E(60, ground - 3, 9, 8, "gold", { ...round, texture: "thatch" }), E(60, ground - 3, 4, 3, "gold-1", B), E(143, ground - 2, 8, 7, "gold", { ...round, texture: "thatch" }), E(143, ground - 2, 3, 3, "gold-1", B)));
    parts.push(part("fence", "Fence and lamp", fence(4, 50, ground + 6, "white"), R(100, ground - 48, 8, 6, "lamp", { light: true, r: [3, 3, 0, 0] })));
  }
  return { size: [W, H], what, paint, parts, name };
}

function castle(r) {
  const [main, second, accent] = r.pick(PAINT);
  const stone = r.pick(["#a9a49c", "#c9b48a", "#8f97a8", "#b8a0a0", "#d8d2c4", "#7f8a80"]);
  const roof = r.pick(ROOFS);
  const pointed = r.chance(0.6);
  const W = 224;
  const H = 144;
  const ground = H - 10;
  const parts = [];
  const grain = r.int(5, 7);
  const cut = { ...lit, texture: "stones", grain };
  const slit = (x, y) => R(x - 2, y, 4, 10, "lamp", { light: true, r: [2, 2, 0, 0] });
  const tower = (x, w, top, foot, cone, high) => [
    R(x, top, w, foot - top, "stone", { shade: "round", axis: "y", texture: "stones", grain }),
    cone ? [R(x - 3, top - 4, w + 6, 6, "stone", { ...lit }), coneRoof(x + w / 2, top - 3, w / 2 + 6, high, "roof")] : battlements(x - 2, top, w + 4, "stone"),
  ];
  const outer = r.int(26, 32);
  const [leftHigh, rightHigh] = [r.int(34, 42), r.int(34, 42)];
  const rightCone = r.chance(0.8) ? pointed : !pointed;
  const lt = r.int(56, 70);
  const rt = r.chance(0.35) ? lt : r.int(48, 74);
  const keepW = r.int(50, 62);
  const keepTop = r.int(42, 50);
  const kx = 112 - keepW / 2;
  parts.push(part("rock", "Castle hill", S([[2, H, 1], [8, ground - 1], [30, ground - 6], [112, ground - 5], [194, ground - 6], [216, ground - 1], [222, H, 1]], "grass", { ...lit, texture: "leaves" }), S([[90, ground - 6, 1], [134, ground - 6, 1], [146, H, 1], [78, H, 1]], "earth", { outline: "soft", texture: "stones", grain: 5 })));
  parts.push(part("keep", "Great keep", R(kx, keepTop, keepW, ground - keepTop - 8, "stone", cut), battlements(kx, keepTop, keepW, "stone")));
  parts.push(part("keep-tower", "High tower", R(kx + keepW / 2 - 12, keepTop - 22, 24, 30, "stone", { shade: "round", axis: "y", texture: "stones", grain }), pointed ? [R(kx + keepW / 2 - 15, keepTop - 25, 30, 5, "stone", lit), coneRoof(kx + keepW / 2, keepTop - 23, 17, Math.min(keepTop - 26, 22), "roof")] : battlements(kx + keepW / 2 - 13, keepTop - 20, 26, "stone")));
  parts.push(part("keep-windows", "Keep windows", [-0.27, 0.27].map((f) => pane(Math.round(112 + f * keepW) - 5, keepTop + 14, 10, 15, { arch: true, frame: "stone+1", cross: true })), pane(107, keepTop - 14, 10, 12, { arch: true, frame: "stone+1", cross: false, sill: false })));
  parts.push(part("inner", "Inner towers", tower(kx - 17, 20, keepTop + 14, ground - 10, pointed, 26), tower(kx + keepW - 3, 20, keepTop + 14, ground - 10, pointed, 26), slit(kx - 7, keepTop + 26), slit(kx + keepW + 7, keepTop + 26)));
  const wallTop = ground - 36;
  parts.push(part("wall-left", "Left wall", R(34, wallTop, 58, ground - wallTop - 4, "stone", cut), battlements(36, wallTop, 54, "stone")));
  parts.push(part("wall-right", "Right wall", R(132, wallTop, 58, ground - wallTop - 4, "stone", cut), battlements(134, wallTop, 54, "stone")));
  parts.push(part("tower-left", "Left tower", tower(12, outer, lt, ground - 2, pointed, leftHigh), slit(12 + outer / 2, lt + 14), slit(12 + outer / 2, lt + 38)));
  parts.push(part("tower-right", "Right tower", tower(212 - outer, outer, rt, ground - 2, rightCone, rightHigh), slit(212 - outer / 2, rt + 14), slit(212 - outer / 2, rt + 38)));
  const gt = wallTop - 10;
  parts.push(part("gatehouse", "Gatehouse", R(82, gt, 60, ground - gt - 3, "stone", cut), battlements(82, gt, 60, "stone")));
  parts.push(part("gate", "Gate and portcullis", P(archPoints(97, ground - 38, 30, 35), "stone+1", lit), P(archPoints(100, ground - 35, 24, 32), "dark", lit), R(104, ground - 30, 2, 18, "steel", { ...B, clip: true, repeat: { dx: 5, dy: 0, count: 4 } }), R(101, ground - 24, 22, 2, "steel", { ...B, clip: true, repeat: { dx: 0, dy: 7, count: 2 } })));
  parts.push(part("bridge", "Drawbridge", P([[99, ground - 5], [125, ground - 5], [132, H - 2], [92, H - 2]], "wood", { ...lit, texture: "planks", grain: 4 }), L([[100, ground - 22], [93, H - 4]], 1, "iron"), L([[124, ground - 22], [131, H - 4]], 1, "iron")));
  parts.push(part("banners", "Banners", [88, 130].map((x) => [P([[x, gt + 8], [x + 7, gt + 8], [x + 7, gt + 26], [x + 3.5, gt + 22], [x, gt + 26]], "main", lit), E(x + 3.5, gt + 14, 2, 2, "second", B)])));
  const flagOn = (x, tip, color, way) => [L([[x, tip + 5], [x, tip - 9]], 1, "iron"), P([[x + way, tip - 9], [x + way * 14, tip - 6], [x + way, tip - 2]], color, lit)];
  const crest = (top, cone, high) => Math.max(10, cone ? top - 3 - high : top - 8);
  parts.push(part("flags", "Flags", flagOn(12 + outer / 2, crest(lt, pointed, leftHigh), "accent", 1), flagOn(212 - outer / 2, crest(rt, rightCone, rightHigh), "accent", 1), flagOn(112, crest(keepTop - 20, pointed, Math.min(keepTop - 26, 22) + 1), "main", 1)));
  parts.push(part("torches", "Torches and trees", [94, 130].map((x) => [R(x - 1, ground - 24, 3, 8, "oak"), E(x + 0.5, ground - 27, 3, 4, "ember", { light: true })]), [7, 217].map((x) => S([[x - 6, ground, 1], [x - 7, ground - 12], [x, ground - 32], [x + 7, ground - 12], [x + 6, ground, 1]], "pine2", { ...round, axis: "y", texture: "leaves" })), bush(54, ground - 3, 9, 6), bush(172, ground - 3, 9, 6)));
  return { size: [W, H], what: "a castle", paint: { main, second, accent, stone, roof }, parts, name: ["Castle Halfway", "The Draughty Crown", "Fort Biscuit", "Ravenhill", "The King's Spare", "Moat Point"] };
}

function windmill(r) {
  const style = r.pick(["dutch", "dutch", "island", "brick"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 176;
  const H = 144;
  const cx = r.pick([76, 88, 98]);
  const ground = H - 8;
  const parts = [];
  const top = 52;
  const wideTop = style === "island" ? 22 : 16;
  const wideFoot = style === "island" ? 25 : r.int(27, 31);
  const foot = ground - 2;
  const w = (y) => wideTop + ((y - top) / (foot - top)) * (wideFoot - wideTop);
  const slab = (y0, y1, color, more) => P([[cx - w(y0), y0], [cx + w(y0), y0], [cx + w(y1), y1], [cx - w(y1), y1]], color, { shade: "round", axis: "y", ...more });
  const skin = style === "island" ? ["plaster", undefined] : style === "brick" ? ["brick", "bricks"] : ["body", r.pick(["boards", "thatch", "shingles"])];
  parts.push(part("ground", "Mill hill", S([[4, H, 1], [10, ground], [50, ground - 3], [126, ground - 3], [166, ground], [172, H, 1]], "grass", { ...lit, texture: "leaves" })));
  parts.push(part("base", style === "island" ? "Stone base" : "Brick base", slab(ground - 30, foot + 2, style === "island" ? "stone" : "brick", { texture: style === "island" ? "stones" : "bricks", grain: style === "island" ? 6 : 4 })));
  parts.push(part("lower", "Lower mill", slab(84, ground - 29, skin[0], { texture: skin[1] })));
  parts.push(part("upper", "Upper mill", slab(top, 85, skin[0], { texture: skin[1] })));
  parts.push(part("door", "Mill door", P(archPoints(cx - 9, foot - 23, 18, 24), "stone", lit), P(archPoints(cx - 6, foot - 20, 12, 21), "accent", { ...lit, texture: "boards" }), R(cx - 12, foot, 24, 4, "stone", lit)));
  if (style !== "island") parts.push(part("stage", "Gallery", P([[cx - w(ground - 30) - 14, ground - 33], [cx + w(ground - 30) + 14, ground - 33], [cx + w(ground - 30) + 12, ground - 28], [cx - w(ground - 30) - 12, ground - 28]], "pine", { ...lit, texture: "planks" }), [-1, 1].map((k) => L([[cx + k * (w(ground - 30) + 11), ground - 28], [cx + k * w(ground - 16), ground - 16]], 2, "wood")), R(cx - w(ground - 30) - 13, ground - 43, 2, 10, "white", { outline: "soft", repeat: { dx: (w(ground - 30) * 2 + 24) / 8, dy: 0, count: 9 } }), R(cx - w(ground - 30) - 14, ground - 44, w(ground - 30) * 2 + 28, 3, "white", { outline: "soft" })));
  parts.push(part("windows", "Windows", pane(cx - 5, 70, 10, 13, { frame: "white" }), pane(cx - 15, 90, 9, 11, { frame: "white" }), pane(cx + 6, 90, 9, 11, { frame: "white" })));
  parts.push(
    part(
      "cap",
      "Cap",
      style === "island"
        ? coneRoof(cx, top + 4, wideTop + 7, 30, "straw", { texture: "thatch" })
        : S([[cx - wideTop - 5, top + 4, 1], [cx - wideTop - 4, top - 10], [cx - 6, top - 23], [cx + 8, top - 22], [cx + wideTop + 6, top - 10], [cx + wideTop + 5, top + 4, 1]], "roof", { shade: "round", axis: "ball", texture: "shingles" }),
      style === "island" ? null : R(cx - wideTop - 6, top + 1, wideTop * 2 + 12, 4, "white", lit),
    ),
  );
  // the sails: four (or eight) arms around the hub, turned by some angle
  const hub = [cx, 56];
  const long = 54;
  const turn = r.int(12, 78);
  const arm = (degrees, sailing) => {
    const [ux, uy] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const at = (along, across) => [Math.round(hub[0] + ux * along - uy * across), Math.round(hub[1] + uy * along + ux * across)];
    if (style === "island") return [L([hub, at(long, 0)], 1, "wood"), P([at(10, 0), at(long - 2, 0), at(long - 10, 18)], sailing % 2 ? "main" : "white", lit)];
    const out = [P([at(15, 0), at(long, 0), at(long, 13), at(15, 11)], "sailcloth", { ...lit })];
    for (let k = 0; k < 5; k += 1) out.push(L([at(19 + k * 8, 1), at(19 + k * 8, 11)], 1, "wood-1", B));
    out.push(L([at(16, 6), at(long - 1, 7)], 1, "wood-1", B), L([hub, at(long + 1, 0)], 3, "wood", { shade: "round" }));
    return out;
  };
  const arms = style === "island" ? 8 : 4;
  const list = Array.from({ length: arms }, (_, k) => k);
  parts.push(part("sails-1", "First pair of sails", list.filter((k) => k % 2 === 0).map((k) => arm(turn + (360 / arms) * k, k / 2))));
  parts.push(part("sails-2", "Second pair of sails", list.filter((k) => k % 2 === 1).map((k) => arm(turn + (360 / arms) * k, (k - 1) / 2))));
  if (style === "island") parts.push(part("rope", "Sail rope", list.map((k) => { const p = (n) => polar(hub[0], hub[1], long, turn + 45 * n); return L([p(k), p(k + 1)], 1, "rope", B); })));
  parts.push(part("hub", "Hub", E(hub[0], hub[1], 6, 6, "iron", metal), E(hub[0], hub[1], 2, 2, "gold", B)));
  const left = cx > 88;
  const bx = left ? 10 : W - 52;
  parts.push(part("store", "Grain store", R(bx, ground - 24, 40, 24, "wall", { ...lit, texture: "boards" }), R(bx + 14, ground - 17, 12, 17, "accent", { ...lit, texture: "boards" }), pane(bx + 4, ground - 17, 8, 8, { sill: false }), P([[bx - 4, ground - 22], [bx + 8, ground - 38], [bx + 32, ground - 38], [bx + 44, ground - 22]], "roof", { ...lit, texture: "shingles" })));
  const sx = left ? W - 40 : 16;
  parts.push(part("sacks", "Flour sacks and cart", E(sx, ground - 3, 6, 7, "canvas", round), E(sx + 11, ground - 3, 6, 7, "canvas", round), E(sx + 5, ground - 12, 6, 6, "canvas", round), R(sx + 18, ground - 9, 16, 7, "pine", { ...lit, texture: "planks", grain: 3 }), spokeWheel(sx + 26, ground - 1, 5, { color: "wood", rim: 2, spokes: 6 })));
  const flowers = ["red", "gold", "accent", "white"];
  parts.push(part("tulips", "Tulips and lantern", Array.from({ length: 9 }, (_, k) => { const x = (left ? 58 : 46) + k * 7; return Math.abs(x - cx) < 16 ? null : [L([[x, H - 3], [x, H - 8]], 1, "leaf-1", B), E(x + 0.5, H - 10, 2, 2.5, flowers[k % 4], { ...round, outline: "soft" })]; }), R(cx + (left ? -20 : 13), foot - 21, 7, 9, "lamp", { light: true, r: 2 })));
  return { size: [W, H], what: { dutch: "a wooden windmill", brick: "a brick windmill", island: "an island windmill" }[style], paint: { main, second, accent, body: r.pick(["#6b4a35", "#4f6a5a", "#8a5a3a", "#5a5f74", "#a87a4a"]), roof: r.pick(ROOFS), wall: r.pick(WALLS), sailcloth: r.pick(["#f0e6cc", "#e8c9a0", "#d9776a", "#f4f1e8"]), straw: "#c99a4a" }, parts, name: ["The Lazy Giant", "Four Arms Waving", "Flour Power", "Grandpa's Fan", "The Whispering Mill", "Tilting Permitted"] };
}

function treehouse(r) {
  const [main, second, accent] = r.pick(PAINT);
  const leafy = r.pick(["#569d43", "#6fae4c", "#c8743a", "#d9a03c", "#d98aa8", "#3f8a6a", "#8fae3c"]);
  const W = 208;
  const H = 144;
  const cx = r.int(98, 110);
  const flip = r.chance(0.5);
  const parts = [];
  parts.push(part("roots", "Roots and meadow", S([[14, H, 1], [26, 136], [70, 133], [140, 133], [184, 136], [196, H, 1]], "grass", { ...lit, texture: "leaves" }), S([[cx - 15, 112, 1], [cx - 22, 126], [cx - 44, 138], [cx - 14, 135], [cx, 139], [cx + 16, 135], [cx + 44, 138], [cx + 24, 126], [cx + 15, 112, 1]], "bark", { ...lit })));
  parts.push(part("trunk", "Trunk", S([[cx - 16, 124, 1], [cx - 13, 96], [cx - 16, 66], [cx - 12, 40, 1], [cx + 12, 40, 1], [cx + 15, 66], [cx + 13, 96], [cx + 17, 124, 1]], "bark", { shade: "round", axis: "y", texture: "boards", grain: 5 }), E(cx - 1, 111, 6, 8, "bark-2", lit), E(cx, 110, 2, 2, "lamp", { light: true, outline: "soft" })));
  parts.push(part("branches", "Branches", L([[cx - 6, 80], [cx - 40, 66], [cx - 74, 40]], 8, "bark", { shade: "round", smooth: true }), L([[cx + 6, 74], [cx + 42, 60], [cx + 72, 42]], 8, "bark", { shade: "round", smooth: true }), L([[cx, 50], [cx - 22, 24]], 7, "bark", round), L([[cx, 50], [cx + 26, 22]], 7, "bark", round)));
  parts.push(part("crown-back", "Back leaves", crown(cx - 58, 38, 38, 25, "foliage-1", r), crown(cx + 60, 38, 38, 25, "foliage-1", r)));
  const cabin = (id, title, x, y, w, high, color, texture) => {
    const out = [];
    out.push(part(`${id}-deck`, `${title} platform`, R(x - 8, y, w + 16, 5, "pine", { ...lit, texture: "planks" }), L([[x + (x < cx ? 2 : w - 2), y + 5], [x < cx ? cx - 13 : cx + 13, y + 28]], 4, "wood", round), R(x - 7, y - 10, 2, 10, "wood", { outline: "soft", repeat: { dx: (w + 12) / 7, dy: 0, count: 8 } }), R(x - 8, y - 11, w + 16, 2, "pine", { outline: "soft" })));
    out.push(part(`${id}-walls`, `${title}`, R(x, y - high, w, high + 1, color, { ...lit, texture }), R(x + 4, y - 21, 11, 21, "accent", { ...lit, texture: "boards", r: [5, 5, 0, 0] }), E(x + 12, y - 10, 1, 1, "gold", B), pane(x + w - 15, y - 20, 11, 11, { frame: "cream" })));
    return out;
  };
  const roofs = ["gable", "cone", "hat"];
  const roofOf = (x, y, w, kind, color) => {
    const m = x + w / 2;
    if (kind === "cone") return coneRoof(m, y + 3, w / 2 + 8, 28, color);
    if (kind === "hat") return S([[x - 9, y + 4, 1], [x + 3, y - 12], [m - 1, y - 24], [m + 10, y - 28, 1], [m + 7, y - 16], [x + w - 1, y - 8], [x + w + 9, y + 4, 1], [m, y + 1]], color, { ...lit, texture: "shingles" });
    return P([[x - 8, y + 4], [m, y - 21], [x + w + 8, y + 4]], color, { ...lit, texture: "shingles" });
  };
  const big = { x: flip ? cx + 18 : cx - 60, y: 84, w: 42, h: 28 };
  const small = { x: flip ? cx - 66 : cx + 32, y: 74, w: 34, h: 26 };
  parts.push(...cabin("main", "Main cabin", big.x, big.y, big.w, big.h, "wall", r.pick(["planks", "boards"])));
  parts.push(part("main-roof", "Main roof", roofOf(big.x, big.y - big.h, big.w, r.pick(roofs), "roof"), R(big.x + big.w - 12, big.y - big.h - 18, 6, 14, "stone", { ...lit, texture: "stones", grain: 4 })));
  parts.push(...cabin("small", "Lookout", small.x, small.y, small.w, small.h, "second", r.pick(["planks", "boards"])));
  parts.push(part("small-roof", "Lookout roof", roofOf(small.x, small.y - small.h, small.w, r.pick(roofs), "main")));
  parts.push(part("crown", "Leaves", crown(cx - 34, 20, 32, 19, "foliage", r), crown(cx + 32, 19, 34, 19, "foliage", r), crown(cx - 1, 20, 33, 18, "foliage", r)));
  const lx = big.x + 6;
  parts.push(part("ladder", "Ladder", ladder(lx, big.y + 5, 138, 13, "pine")));
  const sx = small.x + small.w / 2;
  if (r.chance(0.5)) parts.push(part("swing", "Tyre swing", L([[sx, small.y + 5], [sx, small.y + 34]], 1, "rope"), O(sx, small.y + 42, 9, 5, "rubber", round)));
  else {
    const way = flip ? -1 : 1;
    const from = flip ? small.x - 5 : small.x + small.w + 5;
    const path = [[from - way * 4, small.y + 1], [from + way * 6, small.y + 14], [from + way * 12, 118], [from + way * 26, 137]];
    parts.push(part("slide", "Slide", L(path, 10, "accent", { shade: "round", smooth: true }), L(path, 4, "accent", { ...B, smooth: true, tone: -1 })));
  }
  parts.push(part("lanterns", "Lanterns", L([[big.x + big.w / 2, 58], [cx, 66], [small.x + small.w / 2, 50]], 1, "rope", { ...B, smooth: true }), [0.2, 0.4, 0.6, 0.8].map((f, k) => { const x = Math.round(big.x + big.w / 2 + (small.x + small.w / 2 - big.x - big.w / 2) * f); return E(x, 65 - Math.round(f * 6), 3, 4, ["red", "lamp", "accent", "lamp"][k], { ...round, light: true }); }), [cx - 72, cx + 74].map((x) => [L([[x, 56], [x, 64]], 1, "iron"), R(x - 3, 64, 7, 9, "lamp", { light: true, r: 2 })])));
  parts.push(part("pulley", "Pulley and mushrooms", L([[cx + (flip ? -24 : 24), 62], [cx + (flip ? -24 : 24), 112]], 1, "rope"), P([[cx + (flip ? -29 : 19), 112], [cx + (flip ? -19 : 29), 112], [cx + (flip ? -21 : 27), 121], [cx + (flip ? -27 : 21), 121]], "wood", { ...lit, texture: "boards" }), [[34, 134], [44, 137], [176, 135]].map(([x, y], k) => [R(x - 1, y - 2, 4, 6, "cream", lit), S([[x - 5, y - 1, 1], [x - 3, y - 6], [x + 1, y - 8], [x + 5, y - 6], [x + 7, y - 1, 1]], k === 1 ? "accent" : "red", { shade: "round", axis: "ball" })])));
  return { size: [W, H], what: "a tree house", paint: { main, second, accent, foliage: leafy, bark: r.pick(["#7f5534", "#6b4a3a", "#8a6a4a"]), wall: r.pick(WALLS), roof: r.pick(ROOFS) }, parts, name: ["The High Office", "No Grown-ups", "Squirrel Heights", "The Upstairs Garden", "Acorn Lodge", "Branch Manager"] };
}

function observatory(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 216;
  const H = 140;
  const ground = H - 8;
  const cx = r.pick([88, 108, 126]);
  const rad = r.int(42, 47);
  const drum = r.int(26, 32);
  const base = ground - drum - 16;
  const dome = r.pick(["copper", "steel", "main", "patina", "white"]);
  const wall = r.pick(["plaster", "stone", "wall"]);
  const parts = [];
  parts.push(part("hill", "Hilltop", S([[4, H, 1], [12, ground], [60, ground - 5], [156, ground - 5], [204, ground], [212, H, 1]], "ground", { ...lit, texture: "stones", grain: 9 })));
  parts.push(part("terrace", "Terrace", R(cx - rad - 16, ground - 16, rad * 2 + 32, 15, "stone", { ...lit, texture: "stones", grain: 7 }), P([[cx - 14, ground - 16], [cx + 14, ground - 16], [cx + 22, H - 2], [cx - 22, H - 2]], "stone", { ...lit, texture: "slats", grain: 4 })));
  const way = cx > 108 ? -1 : cx < 100 ? 1 : r.pick([-1, 1]);
  const wx = way > 0 ? cx + rad - 4 : cx - rad + 4 - 48;
  parts.push(part("wing", "Library wing", R(wx, ground - 42, 48, 28, wall, { ...lit, texture: "bricks" }), R(wx - 2, ground - 46, 52, 6, "second", lit)));
  parts.push(part("small-dome", "Little dome", R(wx + 12, ground - 53, 24, 8, wall, { shade: "round", axis: "y" }), D(wx + 24, ground - 52, 14, 13, dome, { shade: "round" }), E(wx + 24, ground - 66, 2, 2, "gold", round)));
  parts.push(part("drum", "Round hall", R(cx - rad, base, rad * 2, drum + 2, wall, { shade: "round", axis: "y", texture: r.pick(["bricks", undefined]) })));
  parts.push(part("columns", "Columns", R(cx - rad + 5, base + 5, 7, drum - 4, "white", { shade: "round", axis: "y", repeat: { dx: (rad * 2 - 17) / 5, dy: 0, count: 6 } }), R(cx - rad - 3, base - 2, rad * 2 + 6, 7, "second", { shade: "round", axis: "y" })));
  // the telescope looks out of the slit
  const angle = r.int(38, 56) * way;
  const dir = [Math.sin((angle * Math.PI) / 180), -Math.cos((angle * Math.PI) / 180)];
  const on = (d, off = 0) => [cx + dir[0] * d - dir[1] * off, base - 6 + dir[1] * d + dir[0] * off];
  parts.push(part("mount", "Telescope mount", R(cx - 12, base - 22, 24, 21, "iron", metal), gear(cx, base - 18, 12, 12, "brass")));
  parts.push(part("telescope", "Great telescope", L([on(4), on(rad + 24)], 15, "accent", { ...metal, cap: "flat" }), L([on(rad + 14), on(rad + 27)], 19, "brass", { ...metal, cap: "flat" }), L([on(rad + 6), on(rad + 9)], 17, "brass", { ...metal, cap: "flat" }), L([on(rad + 27, -7), on(rad + 27, 7)], 3, "glass", { light: true })));
  const slit = 10;
  parts.push(part("dome", "Dome", D(cx, base - 1, rad, rad - 2, dome, { shade: "round" }), [-0.62, 0.05, 0.62].map((f) => ({ type: "arc", cx, cy: base - 1, rx: Math.max(2, Math.abs(f) * rad), ry: rad - 3, from: f < 0 ? 180 : 270, to: f < 0 ? 270 : 360, width: 1, tone: -1 })), R(cx - rad, base - 14, rad * 2, 1, undefined, { tone: -1 }), L([on(8), on(rad + 8)], slit * 2 + 1, "dark", { cut: true, cap: "flat" })));
  parts.push(part("shutter", "Shutter rails", L([on(6, -slit - 2), on(rad - 1, -slit - 2)], 3, "steel", metal), L([on(6, slit + 2), on(rad - 1, slit + 2)], 3, "steel", metal), R(cx - rad - 2, base - 5, rad * 2 + 4, 5, "steel", { shade: "metal", axis: "x" })));
  parts.push(part("door", "Bronze door", P(archPoints(cx - 11, base + drum - 25, 22, 26), "second", lit), P(archPoints(cx - 8, base + drum - 22, 16, 23), "copper", { ...lit, texture: "boards" }), P(starPoints(cx, base + drum - 12, 4, 2), "gold", B)));
  parts.push(part("windows", "Windows", [-0.62, 0.62].map((f) => pane(Math.round(cx + f * rad) - 5, base + 9, 10, 15, { arch: true, frame: "second", cross: true })), [8, 30].map((d) => pane(wx + d, ground - 35, 10, 14, { arch: true, frame: "second", cross: true }))));
  const ex = way > 0 ? Math.max(18, cx - rad - 22) : Math.min(W - 20, cx + rad + 22);
  parts.push(part("instruments", "Weather mast", L([[ex, ground], [ex, ground - 62]], 3, "iron"), L([[ex - 9, ground - 52], [ex + 9, ground - 52]], 1, "iron"), E(ex - 10, ground - 53, 3, 3, "red", round), E(ex + 10, ground - 53, 3, 3, "red", round), O(ex, ground - 36, 7, 2, "brass"), L([[ex - 9, ground - 40], [ex + 9, ground - 32]], 1, "brass"), E(ex, ground - 63, 2.5, 2.5, "red", { light: true })));
  parts.push(part("lamps", "Lamps and bushes", [cx - 27, cx + 27].map((x) => [L([[x, ground - 2], [x, ground - 22]], 2, "iron"), E(x, ground - 25, 4, 4, "lamp", { light: true })]), bush(wx + 8, ground - 13, 9, 6), bush(wx + 40, ground - 13, 9, 6), bush(cx + way * -rad, ground - 14, 9, 6)));
  return { size: [W, H], what: "an observatory", paint: { main, second, accent, wall: r.pick(WALLS), patina: "#5fae96", ground: r.pick(["#6fae4c", "#8a8f9c", "#a8895a"]) }, parts, name: ["The Night Owl", "Starry Seat", "The Curious Eye", "Counting to Orion", "Professor Vega's Attic", "Up There Somewhere"] };
}

function clocktower(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = r.int(18, 21) * 8;
  const H = 144;
  const cx = W / 2;
  const ground = H - 6;
  const stone = r.pick(["#c9b48a", "#b8a0a0", "#a9a49c", "#d8c8a8", "#b5563c", "#8f97a8"]);
  const texture = stone === "#b5563c" ? "bricks" : r.pick(["stones", "bricks", undefined]);
  const cap = r.pick(["spire", "dome", "gable"]);
  const half = r.int(20, 24);
  const parts = [];
  const face = 62;
  parts.push(part("square", "Paving", R(4, ground - 1, W - 8, 7, "stone", { ...lit, texture: "stones", grain: 6 })));
  const wing = r.int(28, 36);
  const wh = r.int(34, 42);
  parts.push(part("wings", "Side halls", [cx - half - wing, cx + half].map((x) => R(x, ground - wh, wing, wh, "wall", { ...lit, texture: r.chance(0.5) ? "bricks" : undefined })), R(cx - half - wing - 2, ground - 5, wing * 2 + half * 2 + 4, 6, "stone", lit)));
  parts.push(part("wing-roofs", "Hall roofs", [-1, 1].map((k) => P([[cx + k * (half - 1), ground - wh + 3], [cx + k * (half - 1), ground - wh - 18], [cx + k * (half + wing - 9), ground - wh - 18], [cx + k * (half + wing + 5), ground - wh + 3]], "roof", { ...lit, texture: "shingles" }))));
  parts.push(part("shaft", "Tower shaft", R(cx - half, 78, half * 2, ground - 78, "body", { ...lit, texture, grain: texture === "stones" ? 6 : undefined }), [-1, 1].map((k) => R(k < 0 ? cx - half - 2 : cx + half - 5, 78, 7, ground - 78, "body+1", { ...lit, outline: "soft" }))));
  parts.push(part("clock-stage", "Clock stage", R(cx - half - 3, 40, half * 2 + 6, 42, "body", { ...lit, texture, grain: texture === "stones" ? 6 : undefined }), R(cx - half - 6, 80, half * 2 + 12, 5, "second", lit), R(cx - half - 6, 37, half * 2 + 12, 5, "second", lit)));
  const marks = Array.from({ length: 12 }, (_, k) => { const [x, y] = polar(cx, face - 1, 13, k * 30); return k % 3 === 0 ? E(x, y, 1.5, 1.5, "dark", B) : R(x, y, 1, 1, "dark", B); });
  const hour = r.int(0, 11);
  parts.push(part("face", "Clock face", E(cx, face - 1, 19, 19, "gold", metal), E(cx, face - 1, 16, 16, "cream", { light: true, outline: "soft" }), marks));
  parts.push(part("hands", "Clock hands", L([[cx, face - 1], polar(cx, face - 1, 7, hour * 30 - 90)], 2, "dark", B), L([[cx, face - 1], polar(cx, face - 1, 12, r.int(0, 11) * 30 - 90)], 1, "dark", B), E(cx, face - 1, 2, 2, "red", { outline: "soft" })));
  const bt = 20;
  parts.push(part("belfry", "Belfry", [-1, 1].map((k) => R(k < 0 ? cx - half + 1 : cx + half - 8, bt, 7, 18, "body", { ...lit })), R(cx - 3, bt, 6, 18, "body", lit), R(cx - half - 1, bt - 3, half * 2 + 2, 5, "second", lit)));
  parts.push(part("bells", "Bells", [-1, 1].map((k) => { const x = cx + k * (half / 2 - 1); return [L([[x, bt + 2], [x, bt + 6]], 1, "iron"), S([[x - 5, bt + 16, 1], [x - 3, bt + 8], [x, bt + 5], [x + 3, bt + 8], [x + 5, bt + 16, 1]], "brass", { shade: "metal", axis: "y" })]; })));
  parts.push(
    part(
      "cap",
      { spire: "Spire", dome: "Dome", gable: "Steep roof" }[cap],
      cap === "dome" ? [S([[cx - half - 3, bt - 2, 1], [cx - half + 1, bt - 12], [cx, bt - 18], [cx + half - 1, bt - 12], [cx + half + 3, bt - 2, 1]], "roof", { shade: "round", axis: "ball", texture: "scales" })] : cap === "spire" ? [P([[cx - half - 4, bt - 1], [cx - 8, bt - 11], [cx, bt - 19], [cx + 8, bt - 11], [cx + half + 4, bt - 1]], "roof", { shade: "round", axis: "y", texture: "shingles" })] : [P([[cx - half - 4, bt - 1], [cx - half + 6, bt - 16], [cx + half - 6, bt - 16], [cx + half + 4, bt - 1]], "roof", { ...lit, texture: "shingles" })],
      E(cx, 3, 2, 2, "gold", round),
    ),
  );
  parts.push(part("windows", "Tower windows", pane(cx - 5, 89, 10, 15, { arch: true, frame: "second" }), [-1, 1].map((k) => E(cx + k * (half - 9), 97, 3, 3, "lamp", { light: true }))));
  parts.push(part("door", "Great door", P(archPoints(cx - 11, ground - 28, 22, 28), "second", lit), P(archPoints(cx - 8, ground - 25, 16, 25), "main", { ...lit, texture: "boards" }), R(cx, ground - 24, 1, 24, "dark", B), R(cx - 14, ground - 3, 28, 4, "stone", lit)));
  parts.push(part("hall-windows", "Hall windows", [-1, 1].flatMap((k) => [0.28, 0.72].map((f) => pane(Math.round(cx + k * (half + wing * f)) - 5, ground - wh + 9, 10, 17, { arch: true, frame: "second" })))));
  parts.push(part("statues", "Clock figures", [-1, 1].map((k) => { const x = cx + k * (half + 10); return [R(x - 4, 75, 8, 5, "second", lit), R(x - 3, 65, 6, 11, "accent", { ...round, axis: "y" }), E(x, 62, 3, 3, "cream", round), L([[x, 67], [x - k * 6, 62]], 2, "accent"), E(x - k * 7, 61, 2, 2, "gold", round)]; }), [-1, 1].map((k) => L([[cx + k * half, 83], [cx + k * (half + 14), 80]], 3, "second"))));
  parts.push(part("flags", "Flags and lamps", [-1, 1].map((k) => { const x = cx + k * (half + wing - 6); return [L([[x, ground - wh - 17], [x, ground - wh - 36]], 1, "iron"), P([[x + 1, ground - wh - 36], [x + 14, ground - wh - 32], [x + 1, ground - wh - 27]], "accent", lit)]; }), [cx - 19, cx + 19].map((x) => R(x - 3, ground - 22, 7, 9, "lamp", { light: true, r: 2 }))));
  return { size: [W, H], what: "a clock tower", paint: { main, second, accent, body: stone, wall: r.pick(WALLS), roof: r.pick(ROOFS) }, parts, name: ["Five Minutes Late", "Big Bertha", "Half Past Something", "The Town's Alarm", "Tick and Tock", "Noon, Roughly"] };
}

function ferriswheel(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 176;
  const H = 144;
  const cx = 88;
  const cy = 66;
  const rad = 52;
  const count = r.pick([8, 8, 10, 12]);
  const cabin = r.pick(["bucket", "ball", "box", "umbrella"]);
  const colors = ["main", "accent", "second", "sea", "ember", "leaf"].slice(0, r.int(2, 6));
  const parts = [];
  parts.push(part("deck", "Boarding deck", R(14, H - 9, 148, 9, "pine", { ...lit, texture: "planks" }), R(14, H - 9, 148, 3, "accent", { outline: "soft" })));
  parts.push(part("back-legs", "Back legs", L([[cx, cy], [cx - 34, H - 9]], 5, "iron", metal), L([[cx, cy], [cx + 34, H - 9]], 5, "iron", metal)));
  const spokes = Array.from({ length: count }, (_, k) => k * (360 / count) + 90 + 180 / count);
  parts.push(part("spokes", "Spokes", spokes.map((a) => L([[cx, cy], polar(cx, cy, rad - 2, a)], 2, "steel", { shade: "round" })), O(cx, cy, 24, 2, "steel")));
  parts.push(part("rim-in", "Inner rim", O(cx, cy, rad - 9, 3, "main", round)));
  parts.push(part("rim-out", "Outer rim", O(cx, cy, rad, 4, "main", round)));
  const wide = count > 10 ? 6 : 8;
  const car = (a, k) => {
    const [x, y] = polar(cx, cy, rad - 1, a);
    const c = colors[k % colors.length];
    const hang = [L([[x, y], [x, y + 5]], 1, "iron"), E(x, y, 2, 2, "brass", round)];
    if (cabin === "ball") return [hang, E(x, y + 11, wide, wide, c, round), R(x - wide + 2, y + 8, wide * 2 - 4, 4, "lamp", { light: true, outline: "soft" })];
    if (cabin === "box") return [hang, R(x - wide, y + 4, wide * 2, 14, c, { ...lit, r: 2 }), R(x - wide + 2, y + 7, wide * 2 - 4, 5, "lamp", { light: true, outline: "soft" })];
    if (cabin === "umbrella") return [hang, D(x, y + 8, wide + 1, 6, c, round), L([[x, y + 8], [x, y + 13]], 1, "iron"), S([[x - wide, y + 12, 1], [x + wide, y + 12, 1], [x + wide - 2, y + 19], [x - wide + 2, y + 19]], c, lit)];
    return [hang, L([[x - wide + 1, y + 12], [x, y + 4]], 1, "iron"), L([[x + wide - 2, y + 12], [x, y + 4]], 1, "iron"), S([[x - wide, y + 10, 1], [x + wide, y + 10, 1], [x + wide - 2, y + 19], [x - wide + 2, y + 19]], c, lit)];
  };
  const third = Math.ceil(count / 3);
  [["First cabins", 0, third], ["More cabins", third, third * 2], ["Last cabins", third * 2, count]].forEach(([title, a, b], n) => {
    parts.push(part(`cabins-${n + 1}`, title, spokes.slice(a, b).map((angle, k) => car(angle, a + k))));
  });
  parts.push(part("front-legs", "Front legs", L([[cx, cy], [cx - 46, H - 9]], 7, "accent", metal), L([[cx, cy], [cx + 46, H - 9]], 7, "accent", metal), R(cx - 29, 104, 58, 4, "accent", metal)));
  parts.push(part("hub", "Star hub", E(cx, cy, 13, 13, "main", round), P(starPoints(cx, cy, 11, 5), "gold", { outline: "soft" }), E(cx, cy, 3, 3, "lamp", { light: true, outline: "soft" })));
  parts.push(part("bulbs", "Rim lights", Array.from({ length: count * 2 }, (_, k) => { const [x, y] = polar(cx, cy, rad - 2, spokes[0] + (k + 0.5) * (180 / count)); return E(x, y, 1.5, 1.5, "lamp", { light: true, outline: "soft" }); })));
  parts.push(part("booth", "Ticket booth", R(18, H - 36, 26, 28, "second", { ...lit }), R(22, H - 29, 18, 10, "lamp", { light: true }), R(20, H - 19, 22, 3, "pine"), P([[14, H - 35], [31, H - 49], [48, H - 35]], "main", { ...lit, texture: "stripes", grain: 5, color2: "second" }), R(20, H - 17, 22, 8, "cream", { outline: "soft" }), TXT(23, H - 15, "FUN!", "dark")));
  parts.push(part("machine", "Motor house", R(132, H - 28, 28, 20, "iron", { ...lit, texture: "plates" }), E(146, H - 19, 6, 6, "brass", metal), E(146, H - 19, 3, 3, "red", { light: true, outline: "soft" })));
  parts.push(part("steps", "Steps and gate", R(cx - 14, H - 14, 28, 6, "pine", { ...lit, texture: "planks" }), [cx - 16, cx + 14].map((x) => [R(x, H - 26, 3, 18, "white"), E(x + 1.5, H - 28, 3, 3, "lamp", { light: true })])));
  parts.push(part("flags", "Flags", flag(31, H - 66, 16, 9, "accent", 1), flag(150, H - 46, 14, 9, "main", 1)));
  return { size: [W, H], what: "a Ferris wheel", paint: { main, second, accent }, parts, name: ["The Slow Sky", "Round and Round", "Grandma's Favourite", "The Big Hello", "View for Two"] };
}

function carousel(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 208;
  const H = 144;
  const cx = 104;
  const parts = [];
  const deck = H - 14;
  const eaves = 52;
  const coats = r.some(["#f3e6c8", "#8a5a3a", "#4a4a5e", "#e8ecf2", "#d99a5a", "#c88aa8", "#7fb0c8"], 4);
  const riders = ["horse", r.pick(["horse", "swan", "fish"]), r.pick(["horse", "pig", "cup", "fish"]), r.pick(["horse", "swan", "pig"])];
  const roof = r.pick(["cone", "dome", "swoop"]);
  const crest = r.pick(["crown", "ball", "flag"]);
  const middle = r.pick(["mirrors", "organ", "stars"]);
  const lace = r.pick(["round", "point", "square"]);
  parts.push(part("base", "Round base", S([[12, deck + 2, 1], [196, deck + 2, 1], [190, H - 3], [cx, H], [18, H - 3]], "oak", { ...lit, texture: "boards", grain: 6 }), S([[10, deck, 1], [cx, deck - 5], [198, deck, 1], [cx, deck + 6]], "pine", { ...lit })));
  parts.push(part("core", "Middle drum", R(cx - 24, eaves - 2, 48, deck - eaves + 2, "second", { shade: "round", axis: "y" }), R(cx - 24, deck - 14, 48, 5, "accent", { shade: "round", axis: "y", outline: "soft" })));
  if (middle === "organ") parts.push(part("organ", "Fairground organ", R(cx - 20, 92, 40, 24, "wood", { ...lit }), [0, 1, 2, 3, 4, 5, 6].map((k) => { const long = 20 + 5 * (3 - Math.abs(k - 3)); return R(cx - 20 + k * 6, 94 - long, 5, long, "brass", { shade: "metal", axis: "y" }); }), R(cx - 15, 99, 30, 6, "cream", { texture: "ribs", grain: 3 }), E(cx, 111, 3, 3, "lamp", { light: true })));
  else if (middle === "stars") parts.push(part("stars", "Painted stars", [[-12, 70, 8], [11, 84, 9], [-10, 102, 7]].map(([dx, y, far]) => P(starPoints(cx + dx, y, far, far * 0.45), "gold", { light: true })), [[10, 66], [-14, 86], [13, 104]].map(([dx, y]) => E(cx + dx, y, 2, 2, "lamp", { light: true, outline: "soft" }))));
  else parts.push(part("mirrors", "Mirrors", [-15, 0, 15].map((dx) => [E(cx + dx, 78, 6, 13, "gold", metal), E(cx + dx, 78, 4, 10, "glass", { ...glass, outline: "soft" })]), [-15, 0, 15].map((dx) => E(cx + dx, 101, 3, 3, "lamp", { light: true }))));
  const spots = [[36, 96, -1], [74, 104, 1], [134, 100, 1], [172, 94, -1]];
  parts.push(part("poles", "Brass poles", spots.map(([x]) => L([[x, eaves], [x, deck - 1]], 3, "brass", { shade: "metal" })), [17, 191].map((x) => R(x - 2, eaves, 5, deck - eaves, "white", { shade: "round", axis: "y", texture: "coil", grain: 5 }))));
  const horse = (x, y, coat, saddle) =>
    G([
      S([[x + 15, y - 12, 1], [x + 13, y - 24], [x + 17, y - 30], [x + 24, y - 27], [x + 29, y - 20, 1], [x + 25, y - 17], [x + 21, y - 19], [x + 19, y - 6], [x + 14, y + 4]], coat, { shade: "round", axis: "ball" }),
      S([[x - 18, y - 4], [x - 12, y - 11], [x + 4, y - 9], [x + 16, y - 13], [x + 21, y - 4], [x + 14, y + 6], [x, y + 6], [x - 13, y + 7]], coat, { shade: "round", axis: "x" }),
      L([[x + 13, y + 3], [x + 23, y + 7], [x + 19, y + 14]], 4, coat, round), L([[x + 10, y + 4], [x + 13, y + 13], [x + 21, y + 17]], 4, `${coat}-1`, B),
      L([[x - 12, y + 3], [x - 18, y + 11], [x - 14, y + 18]], 4, coat, round), L([[x - 8, y + 4], [x - 9, y + 12], [x - 17, y + 19]], 4, `${coat}-1`, B),
      S([[x - 17, y - 6, 1], [x - 26, y - 4], [x - 28, y + 6], [x - 24, y + 10, 1], [x - 22, y + 2], [x - 15, y - 1, 1]], "gold", { shade: "lit" }),
      S([[x + 14, y - 10, 1], [x + 9, y - 22], [x + 14, y - 31], [x + 18, y - 31, 1], [x + 15, y - 22], [x + 17, y - 12, 1]], "gold", { shade: "lit" }),
      S([[x - 8, y - 12, 1], [x - 4, y - 14], [x + 7, y - 13, 1], [x + 7, y + 1, 1], [x - 6, y + 1, 1]], saddle, { shade: "lit", outline: "soft" }),
      R(x + 22, y - 25, 1, 2, "dark", B),
    ], { outline: true });
  const bird = (x, y, coat, saddle) =>
    G([S([[x - 24, y - 6, 1], [x - 14, y + 2], [x + 6, y - 2], [x + 14, y - 4], [x + 18, y + 6], [x + 6, y + 15], [x - 14, y + 13]], coat, { shade: "round", axis: "ball" }), L([[x + 13, y + 2], [x + 20, y - 10], [x + 14, y - 22], [x + 20, y - 27]], 6, coat, { ...round, smooth: true }), P([[x + 22, y - 29], [x + 30, y - 25], [x + 22, y - 23]], "ember", lit), S([[x - 16, y - 2], [x - 2, y - 8], [x + 4, y + 2], [x - 6, y + 8]], saddle, { shade: "lit", outline: "soft" }), R(x + 20, y - 28, 1, 2, "dark", B)], { outline: true });
  const fish = (x, y, coat, saddle) =>
    G([S([[x - 14, y, 1], [x - 28, y - 12, 1], [x - 25, y], [x - 28, y + 11, 1]], saddle, lit), S([[x - 18, y], [x - 6, y - 12], [x + 12, y - 11], [x + 25, y - 1], [x + 14, y + 10], [x - 6, y + 11]], coat, { shade: "round", axis: "ball", texture: "scales", grain: 5 }), S([[x - 6, y - 10, 1], [x + 1, y - 20], [x + 11, y - 10, 1]], saddle, lit), S([[x, y + 2, 1], [x - 9, y + 9], [x + 2, y + 8, 1]], saddle, lit), E(x + 16, y - 3, 3, 3, "white", B), R(x + 16, y - 4, 2, 2, "dark", B)], { outline: true });
  const pig = (x, y, coat, saddle) =>
    G([L([[x - 11, y + 6], [x - 13, y + 17]], 5, coat, round), L([[x + 9, y + 6], [x + 13, y + 16]], 5, coat, round), E(x - 1, y, 20, 12, coat, { shade: "round", axis: "ball" }), E(x + 17, y - 5, 10, 9, coat, round), R(x + 24, y - 6, 6, 7, coat, { ...lit, tone: -1 }), P([[x + 11, y - 12], [x + 12, y - 20], [x + 19, y - 13]], coat, lit), R(x + 19, y - 8, 2, 2, "dark", B), L([[x - 20, y - 3], [x - 25, y - 7], [x - 24, y - 2]], 2, coat, B), S([[x - 8, y - 12, 1], [x + 6, y - 12, 1], [x + 7, y + 2, 1], [x - 8, y + 2, 1]], saddle, { shade: "lit", outline: "soft" })], { outline: true });
  const cup = (x, y, coat, saddle) =>
    G([O(x + 21, y + 1, 7, 3, coat, round), S([[x - 21, y - 10, 1], [x + 21, y - 10, 1], [x + 18, y + 8], [x + 8, y + 16], [x - 8, y + 16], [x - 18, y + 8]], coat, { shade: "round", axis: "y" }), R(x - 20, y - 4, 40, 4, saddle, { ...B, clip: true, shade: "lit" }), E(x, y + 18, 19, 3, saddle, lit), E(x - 8, y + 6, 3, 3, saddle, B), E(x + 5, y + 6, 3, 3, saddle, B)], { outline: true });
  const make = { horse, swan: bird, fish, pig, cup };
  const order = ["First", "Second", "Third", "Fourth"];
  spots.forEach(([x, y], k) => {
    const rider = riders[k];
    const coat = rider === "swan" ? "white" : `coat${k + 1}`;
    const reach = { horse: 13, swan: 6, fish: 10, pig: 12, cup: 10 }[rider];
    parts.push(part(`rider-${k + 1}`, rider === "horse" ? `${order[k]} horse` : { swan: "The swan", fish: "The fish", pig: "The pig", cup: "The teacup" }[rider], make[rider](x, y, coat, k % 2 ? "main" : "accent"), L([[x, y - reach], [x, y - reach - 2]], 3, "brass", metal)));
  });
  const canopy = {
    cone: [[6, eaves - 6, 1], [40, 34], [cx - 14, 12, 1], [cx + 14, 12, 1], [168, 34], [202, eaves - 6, 1], [cx, eaves]],
    dome: [[6, eaves - 6, 1], [14, 32], [44, 17], [cx - 14, 11, 1], [cx + 14, 11, 1], [164, 17], [194, 32], [202, eaves - 6, 1], [cx, eaves]],
    swoop: [[6, eaves - 6, 1], [48, 41], [82, 28], [cx - 11, 10, 1], [cx + 11, 10, 1], [126, 28], [160, 41], [202, eaves - 6, 1], [cx, eaves]],
  }[roof];
  parts.push(part("canopy", "Striped canopy", S(canopy, "main", { ...lit, texture: "stripes", grain: r.pick([9, 14, 20]), color2: "second" })));
  parts.push(part("rounding", "Rounding boards", [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const x = 6 + k * 24.5; const y = eaves - 8 + Math.round(4 * Math.sin(((k + 0.5) / 8) * Math.PI)); return lace === "round" ? S([[x, y, 1], [x + 24.5, y, 1], [x + 24.5, y + 8, 1], [x + 12, y + 14], [x, y + 8, 1]], k % 2 ? "accent" : "second", lit) : lace === "point" ? P([[x, y], [x + 24.5, y], [x + 24.5, y + 6], [x + 12, y + 15], [x, y + 6]], k % 2 ? "accent" : "second", lit) : R(x, y, 25, 12, k % 2 ? "accent" : "second", { ...lit, r: [0, 0, 3, 3] }); })));
  parts.push(part("bulbs", "Light bulbs", [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const x = 18 + k * 24.5; const y = eaves - 3 + Math.round(4 * Math.sin(((k + 0.5) / 8) * Math.PI)); return E(Math.round(x), y, 2.5, 2.5, "lamp", { light: true, outline: "soft" }); }), (roof === "swoop" ? [[62, 41], [84, 34], [124, 34], [146, 41]] : [[40, 39], [72, 31], [136, 31], [168, 39]]).map(([x, y]) => E(x, y, 2, 2, "lamp", { light: true, outline: "soft" }))));
  if (crest === "ball") parts.push(part("top", "Golden ball", R(cx - 11, 10, 22, 5, "gold", metal), E(cx, 6, 6, 6, "gold", round)));
  else if (crest === "flag") parts.push(part("top", "Top flag", R(cx - 11, 11, 22, 5, "gold", metal), R(cx - 1, 0, 2, 12, "gold"), S([[cx + 1, 0, 1], [cx + 10, 2], [cx + 20, 0, 1], [cx + 16, 4, 1], [cx + 20, 8, 1], [cx + 10, 8], [cx + 1, 8, 1]], "accent", lit)));
  else parts.push(part("top", "Golden crown", P([[cx - 15, 14], [cx - 15, 4], [cx - 8, 9], [cx, 1], [cx + 8, 9], [cx + 15, 4], [cx + 15, 14]], "gold", metal), E(cx, 11, 2, 2, "red", { light: true, outline: "soft" })));
  parts.push(part("step", "Steps and flags", R(cx - 18, H - 8, 36, 8, "accent", { ...lit, texture: "slats", grain: 4 }), flag(38, 17, 14, 9, "accent", -1), flag(170, 17, 14, 9, "accent", 1)));
  return { size: [W, H], what: "a carousel", paint: { main, second, accent, coat1: coats[0], coat2: coats[1], coat3: coats[2], coat4: coats[3] }, parts, name: ["The Merry Mix-up", "Last Ride", "Painted Ponies", "Giddy Up", "The Golden Spin", "Round About Midnight"] };
}

// ---------------------------------------------------------------- machines and wonders

const gauge = (x, y, rad, turn = 0) => [E(x, y, rad, rad, "brass", metal), E(x, y, rad - 2, rad - 2, "cream", { outline: "soft" }), L([[x, y], polar(x, y, rad - 3, -120 + turn)], 1, "red", B)];

function engine(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 216;
  const H = 140;
  const style = r.pick(["pistons", "tubes", "beam"]);
  const block = r.pick(["main", "iron", "steel"]);
  const parts = [];
  const floor = H - 10;
  parts.push(part("bed", "Engine bed", R(8, floor, 200, 10, "iron", { ...lit, texture: "plates", grain: 20 }), R(8, floor, 200, 3, "gold", { outline: "soft", texture: "stripes", grain: 5, color2: "dark" })));
  const count = r.int(3, 5);
  const fx = 42;
  const fr = r.int(30, 36);
  const fy = floor - fr + 4;
  if (style === "beam") {
    parts.push(part("firebox", "Furnace", R(148, floor - 50, 52, 50, "brick", { ...lit, texture: "bricks" }), P(archPoints(162, floor - 28, 24, 28), "dark", lit), P(archPoints(165, floor - 22, 18, 22), "ember", { light: true }), P([[168, floor], [174, floor - 14], [178, floor - 6], [181, floor - 11], [182, floor]], "lamp", glow)));
    parts.push(part("boiler", "Boiler", R(140, floor - 90, 68, 42, "copper", { shade: "metal", axis: "x", r: 18 }), R(154, floor - 91, 4, 44, "brass", { shade: "metal", axis: "x", repeat: { dx: 30, dy: 0, count: 2 } })));
    parts.push(part("chimney", "Chimney", R(180, 4, 14, floor - 92, "iron", { shade: "round", axis: "y" }), R(177, 2, 20, 6, "brass", metal)));
    parts.push(part("cylinder", "Steam cylinder", R(108, floor - 48, 26, 46, "main", { shade: "round", axis: "y" }), R(105, floor - 51, 32, 6, "brass", metal), R(105, floor - 6, 32, 6, "brass", metal), dim(108, floor - 36, 26, 1, -1, { repeat: { dx: 0, dy: 8, count: 4 } })));
    parts.push(part("rod", "Piston rod", R(119, 34, 5, floor - 84, "steel", { shade: "metal", axis: "y" })));
    parts.push(part("columns", "Columns", R(76, 40, 10, floor - 40, "second", { shade: "round", axis: "y" }), R(72, 36, 18, 6, "accent", lit), R(72, floor - 6, 18, 6, "accent", lit)));
    parts.push(part("flywheel", "Great flywheel", spokeWheel(fx, fy, fr, { color: "accent", rim: 6, spokes: 8, turn: r.int(0, 44), hub: "brass" })));
    parts.push(part("beam", "Rocking beam", P([[24, 34], [80, 22], [136, 24], [138, 31], [80, 38], [24, 42]], "main", lit), P([[44, 34], [80, 27], [118, 28], [80, 33]], "main-1", { outline: "soft" }), E(81, 30, 7, 7, "brass", metal), E(121, 29, 4, 4, "brass", metal), E(30, 38, 4, 4, "brass", metal)));
    parts.push(part("crank", "Crank rod", L([[30, 38], [fx + 10, fy - 8]], 4, "steel", metal), E(fx + 10, fy - 8, 4, 4, "brass", metal)));
    parts.push(part("pipes", "Steam pipes", L([[150, floor - 70], [134, floor - 70], [128, floor - 50]], 6, "copper", metal), L([[142, floor - 60], [138, floor - 20], [134, floor - 14]], 4, "copper", metal)));
    parts.push(part("governor", "Governor", R(96, floor - 40, 3, 38, "brass", { shade: "metal", axis: "y" }), L([[97, floor - 40], [89, floor - 26]], 1, "steel"), L([[97, floor - 40], [106, floor - 26]], 1, "steel"), E(89, floor - 24, 4, 4, "red", round), E(106, floor - 24, 4, 4, "red", round)));
    parts.push(part("gauges", "Gauges", gauge(160, floor - 70, 8, r.int(0, 200)), gauge(181, floor - 70, 8, r.int(0, 200)), R(168, floor - 104, 6, 14, "brass", { shade: "metal", axis: "y" }), E(171, floor - 105, 4, 3, "brass", metal)));
    parts.push(part("lamps", "Warning lamps", E(82, 14, 5, 5, "red", { light: true }), R(79, 17, 7, 5, "iron"), E(20, floor - 4, 3, 3, "green", { light: true, repeat: { dx: 180, dy: 0, count: 2 } })));
    return { size: [W, H], what: "a beam engine", paint: { main, second, accent }, parts, name: ["Mister Pump", "The Nodding Donkey", "Old Reliable", "Steam and Stubbornness", "The Big Heartbeat"] };
  }
  const bx = 82;
  const bw = 102;
  const by = floor - 50;
  parts.push(part("sump", "Oil sump", P([[bx + 4, floor - 14], [bx + bw - 4, floor - 14], [bx + bw - 14, floor + 1], [bx + 14, floor + 1]], "dark", lit), E(bx + bw - 24, floor - 6, 2, 2, "brass", { outline: "soft" })));
  parts.push(part("crank", "Crankshaft", R(fx, fy - 5, 156, 10, "steel", { shade: "metal", axis: "x" }), E(196, fy, 9, 9, "iron", metal), E(196, fy, 3, 3, "brass", metal)));
  parts.push(part("block", "Engine block", R(bx, by, bw, 40, block, { ...lit, r: 3 }), R(bx + 5, by + 6, bw - 10, 14, block, { shade: "lit", outline: "soft" }), dots(bx + 5, by + 26, (bw - 12) / 9, 0, 10, "steel+1"), dots(bx + 5, by + 34, (bw - 12) / 9, 0, 10, "steel+1")));
  const step = bw / count;
  const cylinders = [];
  const pistons = [];
  for (let k = 0; k < count; k += 1) {
    const x = Math.round(bx + step * k + 2);
    const w = Math.floor(step - 4);
    if (style === "tubes") {
      const color = r.pick(["sea", "ember", "green", "accent"]);
      cylinders.push(R(x + 1, by - 6, w - 2, 9, "brass", { shade: "metal", axis: "y" }), R(x + 3, by - 38, w - 6, 33, color, { light: true, shade: "glass", r: [6, 6, 0, 0] }), R(x + Math.floor(w / 2) - 1, by - 32, 2, 26, "lamp", glow), R(x + 1, by - 44, w - 2, 9, "brass", { shade: "metal", axis: "y", r: [4, 4, 0, 0] }));
      pistons.push(L([[x + w / 2, by - 44], [x + w / 2, by - 54]], 3, "copper", metal));
    } else {
      const up = [0, -6, -10, -5, -8][(k * 2) % 5];
      pistons.push(R(x + Math.floor(w / 2) - 2, by - 58 + up, 5, 28 - up, "steel", { shade: "metal", axis: "y" }), R(x + 2, by - 62 + up, w - 4, 9, "accent", { shade: "round", axis: "y", r: 3 }));
      cylinders.push(R(x, by - 34, w, 36, "steel", { shade: "metal", axis: "y" }), R(x - 1, by - 32, w + 2, 2, "steel-2", { ...B, repeat: { dx: 0, dy: 4, count: 7 } }), R(x - 1, by - 38, w + 2, 6, "brass", metal));
    }
  }
  parts.push(part("cylinders", style === "tubes" ? "Plasma tubes" : "Cylinders", cylinders));
  parts.push(part("pistons", style === "tubes" ? "Ignition leads" : "Pistons", pistons, style === "tubes" ? R(bx + 6, by - 58, bw - 12, 6, "iron", metal) : null));
  parts.push(part("intake", "Intake pipes", L([[bx + 8, by - 2], [bx - 6, by - 12], [bx - 6, by - 46], [bx - 16, by - 58]], 8, "copper", { ...metal, smooth: true }), P([[bx - 28, by - 72], [bx - 10, by - 66], [bx - 14, by - 50], [bx - 24, by - 52]], "copper", metal), E(bx - 20, by - 69, 9, 4, "dark", lit)));
  parts.push(part("exhaust", "Exhaust stacks", [0, 1].map((k) => L([[bx + bw - 6, by + 8 + k * 10], [bx + bw + 9 + k * 11, by - 4 + k * 4], [bx + bw + 10 + k * 11, 26 + k * 10]], 7, "steel", { ...metal, smooth: true })), [0, 1].map((k) => R(bx + bw + 5 + k * 11, 20 + k * 10, 11, 7, "iron", metal))));
  parts.push(part("flywheel", "Flywheel", r.chance(0.5) ? spokeWheel(fx, fy, fr, { color: "accent", rim: 6, spokes: 6, turn: r.int(0, 50), hub: "brass" }) : gear(fx, fy, fr, 18, "accent", { spokes: 6 })));
  parts.push(part("gears", "Timing gears", gear(bx + 18, by + 28, 13, 12, "brass", { spokes: 4 }), gear(bx + 39, by + 19, 10, 10, "steel"), gear(bx + 56, by + 29, 9, 9, "copper")));
  parts.push(part("panel", "Control panel", R(bx + 64, by + 8, 34, 26, "dark", { ...lit, r: 2 }), gauge(bx + 73, by + 17, 6, r.int(0, 200)), gauge(bx + 88, by + 17, 6, r.int(0, 200)), ["red", "green", "lamp"].map((c, k) => R(bx + 69 + k * 9, by + 26, 5, 4, c, { light: true, outline: "soft" }))));
  parts.push(part("fan", "Cooling fan", E(196, fy, 17, 17, "iron", { ...metal }), E(196, fy, 14, 14, "dark", { outline: "soft" }), [0, 60, 120, 180, 240, 300].map((a) => { const [x, y] = polar(196, fy, 8, a); return E(x, y, 4, 4, "accent", round); }), E(196, fy, 4, 4, "brass", metal)));
  parts.push(part("tank", "Fuel tank", R(10, 18, 40, 22, "second", { shade: "round", axis: "x", r: 9 }), R(18, 17, 3, 24, "steel", { shade: "metal", axis: "x", repeat: { dx: 20, dy: 0, count: 2 } }), L([[30, 40], [30, 52], [40, 58], [bx - 8, 58]], 3, "copper", { ...metal, smooth: true }), R(25, 12, 10, 7, "brass", metal)));
  parts.push(part("lamps", "Beacon and badge", E(bx + bw - 14, by - (style === "tubes" ? 62 : 44) + 2, 4, 5, "red", { light: true }), R(bx + 12, by - 4 + 12, 40, 10, "cream", { outline: "soft" }), TXT(bx + 15, by + 10, r.pick(["LOXPER", "MODEL 7", "TYPE X", "1200 HP"]), "dark")));
  return { size: [W, H], what: style === "tubes" ? "a plasma engine" : "a great piston engine", paint: { main, second, accent }, parts, name: ["The Thumper", "Thousand Horses", "The Humming Heart", "Loud and Clear", "Number One Engine", "The Polite Volcano"] };
}

function robot(r) {
  const [main, second, accent] = r.pick(PAINT);
  const W = 176;
  const H = 144;
  const cx = 88;
  const head = r.pick(["box", "dome", "bucket", "screen", "bulb"]);
  const eyes = r.pick(["two", "visor", "one"]);
  const torso = r.pick(["box", "barrel", "wedge"]);
  const legs = r.pick(["pillars", "treads", "springs"]);
  const arms = r.pick(["tube", "plate", "rings"]);
  const hands = [r.pick(["claw", "fist", "drill", "hammer"]), r.pick(["claw", "fist", "claw"])];
  const chest = r.pick(["reactor", "gauge", "door", "heart"]);
  const joint = r.pick(["iron", "steel", "brass"]);
  const light = r.pick(["lamp", "sea", "green", "red"]);
  const parts = [];
  const hip = legs === "treads" ? 106 : 100;
  const neck = 42;
  const both = (make) => [-1, 1].map((k) => make(k, (x) => cx + k * x));
  if (legs === "treads") {
    parts.push(part("tracks", "Tracks", both((k, x) => [R(Math.min(x(12), x(46)), H - 32, 34, 32, "rubber", { ...lit, r: 10 }), R(Math.min(x(12), x(46)), H - 28, 34, 3, "iron", { ...B, clip: true, repeat: { dx: 0, dy: 6, count: 5 } })])));
    parts.push(part("axles", "Track wheels", both((k, x) => [E(x(29), H - 16, 8, 8, "steel", metal), E(x(29), H - 16, 3, 3, "accent", round)])));
  } else {
    [["leg-left", "Left leg", -1], ["leg-right", "Right leg", 1]].forEach(([id, name, k]) => {
      const x = cx + k * 19;
      parts.push(
        part(
          id,
          name,
          legs === "pillars"
            ? [R(x - 8, hip - 2, 16, 20, joint, { shade: "metal", axis: "y" }), R(x - 11, hip + 12, 22, 24, "main", { shade: "round", axis: "y", r: 3 }), R(x - 11, hip + 17, 22, 4, "second", { ...B, clip: true, shade: "round", axis: "y" })]
            : [R(x - 3, hip, 6, 36, "steel", { shade: "metal", axis: "y" }), E(x, hip + 5, 9, 3, joint, { ...metal, repeat: { dx: 0, dy: 6, count: 5 } })],
          S([[x - 14, H, 1], [x - 14, H - 7], [x - 7, H - 13], [x + 7, H - 13], [x + 14, H - 7], [x + 14, H, 1]], "accent", lit),
        ),
      );
    });
  }
  parts.push(part("hips", "Hips", R(cx - 28, hip - 9, 56, 13, joint, { shade: "metal", axis: "x", r: 5 }), E(cx, hip - 2, 7, 7, "accent", round)));
  parts.push(part("spine", "Back pack", both((k, x) => R(Math.min(x(22), x(36)), neck + 2, 14, 34, "copper", { shade: "metal", axis: "y", r: 5 })), both((k, x) => L([[x(30), neck + 4], [x(32), neck - 14]], 5, "iron", metal))));
  const shape = {
    box: [[cx - 34, neck + 6, 1], [cx - 30, neck, 1], [cx + 30, neck, 1], [cx + 34, neck + 6, 1], [cx + 34, hip - 12, 1], [cx + 30, hip - 6, 1], [cx - 30, hip - 6, 1], [cx - 34, hip - 12, 1]],
    barrel: [[cx - 26, neck, 1], [cx + 26, neck, 1], [cx + 36, neck + 14], [cx + 37, neck + 34], [cx + 28, hip - 6, 1], [cx - 28, hip - 6, 1], [cx - 37, neck + 34], [cx - 36, neck + 14]],
    wedge: [[cx - 42, neck + 4, 1], [cx - 36, neck, 1], [cx + 36, neck, 1], [cx + 42, neck + 4, 1], [cx + 38, neck + 24, 1], [cx + 24, hip - 6, 1], [cx - 24, hip - 6, 1], [cx - 38, neck + 24, 1]],
  }[torso];
  parts.push(part("body", "Body", S(shape, "main", torso === "barrel" ? { shade: "round", axis: "y" } : lit), R(cx - 45, hip - 18, 90, 5, "second", { ...B, clip: true, shade: "lit" }), dots(cx - 28, neck + 4, 8, 0, 8, "main-3")));
  const cy = neck + 22;
  const middle = {
    reactor: [E(cx, cy, 15, 15, "steel", metal), E(cx, cy, 11, 11, light, { light: true }), E(cx, cy, 6, 6, "white", glow), [0, 60, 120, 180, 240, 300].map((a) => { const [x, y] = polar(cx, cy, 13, a); return E(x, y, 1, 1, "dark", B); })],
    gauge: [R(cx - 24, cy - 13, 48, 25, "dark", { ...lit, r: 3 }), gauge(cx - 12, cy - 1, 9, r.int(0, 200)), ["red", "lamp", "green"].map((c, k) => E(cx + 5 + k * 7, cy - 5, 2.5, 2.5, c, { light: true, outline: "soft" })), R(cx + 2, cy + 2, 19, 6, light, { light: true, outline: "soft" })],
    door: [R(cx - 17, cy - 14, 34, 32, "second", { ...lit, r: 3 }), R(cx - 11, cy - 8, 22, 12, "lamp", { light: true, r: 2 }), dim(cx - 11, cy + 9, 22, 1, -2, { repeat: { dx: 0, dy: 3, count: 2 } }), E(cx + 12, cy + 10, 2, 2, "gold", { outline: "soft" })],
    heart: [R(cx - 18, cy - 14, 36, 30, "dark", { ...lit, r: 4 }), S([[cx, cy + 12, 1], [cx - 12, cy], [cx - 11, cy - 8], [cx - 5, cy - 9], [cx, cy - 4, 1], [cx + 5, cy - 9], [cx + 11, cy - 8], [cx + 12, cy]], "red", { light: true })],
  }[chest];
  parts.push(part("chest", { reactor: "Reactor", gauge: "Control panel", door: "Pilot's door", heart: "Heart" }[chest], middle));
  [["arm-left", "Left arm", -1, 0], ["arm-right", "Right arm", 1, 1]].forEach(([id, name, k, n]) => {
    const out = [];
    const sx = cx + k * (torso === "wedge" ? 50 : 46);
    const ex = cx + k * 58;
    const ey = 78;
    const hy = 98;
    if (arms === "tube") out.push(L([[sx, neck + 12], [ex, ey], [ex + k * 2, hy]], 9, joint, { ...metal }), E(ex, ey, 6, 6, "accent", round));
    else if (arms === "rings") for (let q = 0; q < 6; q += 1) out.push(E(Math.round(sx + (ex - sx) * (q / 5)), neck + 16 + q * 8, 8, 5, q % 2 ? "second" : joint, metal));
    else out.push(L([[sx, neck + 12], [ex, ey]], 7, joint, metal), R(ex - 9, ey - 8, 18, 27, "main", { shade: "round", axis: "y", r: 4 }), R(ex - 9, ey + 8, 18, 4, "second", { ...B, clip: true, shade: "round", axis: "y" }));
    const hx = ex + k * 2;
    const hand = hands[n];
    if (hand === "claw") out.push(R(hx - 6, hy - 3, 12, 8, "iron", metal), A(hx, hy + 14, 11, 12, 125, 415, 5, "accent", metal));
    else if (hand === "fist") out.push(R(hx - 10, hy - 2, 20, 18, "accent", { ...lit, r: 5 }), dim(hx - 5, hy + 7, 1, 8, -2, { repeat: { dx: 5, dy: 0, count: 3 } }), R(hx - (k > 0 ? 13 : -7), hy + 2, 7, 9, "accent", { ...lit, r: 3 }));
    else if (hand === "drill") out.push(R(hx - 9, hy - 3, 18, 8, "iron", metal), P([[hx - 9, hy + 5], [hx + 9, hy + 5], [hx, hy + 28]], "steel", { shade: "metal", axis: "y", texture: "coil", grain: 5 }));
    else out.push(R(hx - 3, hy - 4, 6, 14, "wood", { shade: "round", axis: "y" }), R(hx - 14, hy + 8, 28, 15, "iron", { ...metal, r: 2 }));
    parts.push(part(id, name, out));
  });
  parts.push(part("shoulders", "Shoulders", both((k, x) => [E(x(torso === "wedge" ? 49 : 45), neck + 9, 13, 12, "accent", round), E(x(torso === "wedge" ? 49 : 45), neck + 9, 4, 4, "brass", metal)])));
  const hy = 21;
  const headShape = {
    box: [R(cx - 21, hy - 13, 42, 31, "main", { ...lit, r: 4 })],
    dome: [S([[cx - 22, hy + 18, 1], [cx - 23, hy], [cx - 14, hy - 13], [cx, hy - 17], [cx + 14, hy - 13], [cx + 23, hy], [cx + 22, hy + 18, 1]], "main", { shade: "round", axis: "ball" })],
    bucket: [P([[cx - 17, hy - 13], [cx + 17, hy - 13], [cx + 23, hy + 18], [cx - 23, hy + 18]], "main", { shade: "round", axis: "y" }), R(cx - 19, hy - 16, 38, 5, "second", lit)],
    screen: [R(cx - 27, hy - 14, 54, 33, "main", { ...lit, r: 6 }), R(cx - 21, hy - 9, 42, 23, "night", { ...glass, r: 4 })],
    bulb: [E(cx, hy, 24, 19, "glass", { shade: "glass", light: true }), R(cx - 19, hy + 11, 38, 8, "brass", metal)],
  }[head];
  parts.push(part("head", "Head", R(cx - 9, hy + 15, 18, 9, joint, { shade: "metal", axis: "x" }), headShape));
  const eyeShapes = {
    two: both((k, x) => [E(x(9), hy, 6, 6, "dark", lit), E(x(9), hy, 4, 4, light, { light: true, outline: false })]),
    visor: [R(cx - 17, hy - 5, 34, 10, "dark", { ...lit, r: 4 }), R(cx - 14, hy - 2, 28, 4, light, glow)],
    one: [E(cx, hy, 10, 10, "dark", metal), E(cx, hy, 7, 7, light, { light: true, outline: false }), E(cx, hy, 3, 3, "dark", B), E(cx - 2, hy - 3, 1.5, 1.5, "white", B)],
  }[eyes];
  parts.push(part("face", "Eyes and mouth", eyeShapes, head === "screen" ? A(cx, hy + 3, 8, 7, 20, 160, 2, light, glow) : R(cx - 10, hy + 9, 20, 5, "dark", { texture: "ribs", grain: 3, outline: "soft" })));
  parts.push(part("ears", r.chance(0.5) ? "Antennas" : "Ear pieces", both((k, x) => { const e = head === "screen" ? 28 : head === "bulb" ? 24 : 22; return [E(x(e), hy + 2, 5, 7, "accent", round), L([[x(e + 1), hy - 4], [x(e + 5), hy - 16]], 2, "steel"), E(x(e + 5), hy - 17, 3, 3, light, { light: true })]; })));
  parts.push(part("crest", "Top knot", head === "dome" || head === "bulb" ? [R(cx - 2, 0, 4, 6, "steel"), E(cx, 2, 3, 2, "accent", round)] : [R(cx - 7, hy - 19, 14, 6, "accent", { ...lit, r: 2 })]));
  return { size: [W, H], what: "a giant robot", paint: { main, second, accent }, parts, name: ["Big Boris", "Unit Zero", "The Gentle Giant", "Clank", "Mister Bolt", "The Overtime Machine", "Tin Titan"] };
}

function coffee(r) {
  const [main, second, accent] = r.pick(PAINT);
  const style = r.pick(["lever", "tower", "pot"]);
  const parts = [];
  const cup = (x, y, w = 14, color = "white") => [O(x + w + 1, y - 7, 4, 2, color), P([[x, y - 11], [x + w, y - 11], [x + w - 2, y], [x + 2, y]], color, { shade: "round", axis: "y" }), R(x + 2, y - 11, w - 4, 2, "oak", B), R(x - 2, y - 1, w + 4, 3, color, lit)];
  if (style === "pot") {
    const W = 152;
    const H = 144;
    const cx = 70;
    parts.push(part("stove", "Stove", R(14, H - 16, 116, 16, "dark", { ...lit, r: 3 }), R(24, H - 19, 96, 4, "iron", metal), E(32, H - 7, 4, 4, "accent", round), E(112, H - 7, 4, 4, "accent", round), TXT(60, H - 10, "MOKA", "steel+1")));
    parts.push(part("flame", "Flame", [-26, -13, 0, 13, 26].map((d) => S([[cx + d - 5, H - 18, 1], [cx + d - 3, H - 24], [cx + d, H - 29], [cx + d + 3, H - 24], [cx + d + 5, H - 18, 1]], "sea", { light: true, outline: "soft" }))));
    parts.push(part("water", "Water chamber", P([[cx - 34, 76], [cx + 34, 76], [cx + 44, H - 24], [cx - 44, H - 24]], "main", { shade: "metal", axis: "y" }), dim(cx - 13, 76, 1, 46, -1.5), dim(cx + 13, 76, 1, 46, -1.5)));
    parts.push(part("valve", "Safety valve", E(cx - 24, 98, 6, 6, "brass", metal), E(cx - 24, 98, 2, 2, "red", { light: true, outline: "soft" })));
    parts.push(part("filter", "Filter and beans", R(cx - 31, 66, 62, 12, "oak", { shade: "round", axis: "x" }), dots(cx - 26, 69, 6, 0, 9, "oak-2")));
    parts.push(part("ring", "Screw ring", R(cx - 37, 71, 74, 9, "steel", { shade: "metal", axis: "y", texture: "ribs", grain: 5 })));
    parts.push(part("jug", "Coffee jug", P([[cx - 41, 24], [cx + 41, 24], [cx + 33, 67], [cx - 33, 67]], "main", { shade: "metal", axis: "y" }), P([[cx - 41, 24], [cx - 58, 26], [cx - 38, 44]], "main", lit), dim(cx - 15, 24, 1, 43, -1.5), dim(cx + 15, 24, 1, 43, -1.5)));
    parts.push(part("window", "Sight glass", R(cx - 9, 32, 18, 28, "glass", { ...glass, r: 8 }), R(cx - 7, 44, 14, 14, "oak", { outline: false, light: false, r: [0, 0, 6, 6] })));
    parts.push(part("handle", "Handle", L([[cx + 38, 28], [cx + 62, 30], [cx + 62, 58], [cx + 54, 78]], 9, "accent", { shade: "round", smooth: true })));
    parts.push(part("lid", "Lid", P([[cx - 43, 25], [cx - 24, 13], [cx + 24, 13], [cx + 43, 25]], "second", { shade: "metal", axis: "y" })));
    parts.push(part("knob", "Knob", E(cx, 8, 8, 7, "accent", round), R(cx - 4, 12, 8, 3, "steel", metal)));
    parts.push(part("cup", "Cup", cup(112, H - 18, 20, "white"), S([[118, H - 34], [122, H - 40], [118, H - 46], [122, H - 52]], "white", { outline: "soft" })));
    parts.push(part("badge", "Badge", E(cx, 100, 14, 14, "second", lit), P(starPoints(cx, 100, 10, 4), "accent", { outline: "soft" })));
    return { size: [W, H], what: "a giant moka pot", paint: { main, second, accent }, parts, name: ["The Morning Volcano", "Nonna's Rocket", "First Things First", "The Gurgler"] };
  }
  if (style === "tower") {
    const W = 144;
    const H = 144;
    const cx = 72;
    parts.push(part("base", "Marble base", R(14, H - 14, 116, 14, "white", { ...lit, r: 2 }), R(20, H - 17, 104, 4, "brass", metal)));
    parts.push(part("tray", "Drip tray", R(22, H - 24, 100, 8, "steel", { ...metal, texture: "ribs", grain: 5 })));
    parts.push(part("boiler", "Boiler", R(cx - 24, 40, 48, H - 62, "main", { shade: "metal", axis: "y" })));
    parts.push(part("bands", "Brass bands", R(cx - 27, 42, 54, 6, "brass", { shade: "metal", axis: "y" }), R(cx - 27, 76, 54, 5, "brass", { shade: "metal", axis: "y" }), R(cx - 27, H - 30, 54, 7, "brass", { shade: "metal", axis: "y" })));
    parts.push(part("dome", "Dome", D(cx, 42, 27, 22, "main", { shade: "metal" }), R(cx - 28, 40, 56, 4, "brass", metal)));
    parts.push(part("eagle", "Golden eagle", R(cx - 6, 17, 12, 5, "gold", metal), S([[cx, 17], [cx - 6, 11], [cx - 22, 2, 1], [cx - 18, 11], [cx - 10, 16]], "gold", { shade: "round", axis: "ball" }), S([[cx, 17], [cx + 6, 11], [cx + 22, 2, 1], [cx + 18, 11], [cx + 10, 16]], "gold", { shade: "round", axis: "ball" }), E(cx, 12, 5, 7, "gold", round), E(cx + 1, 5, 3, 3, "gold", round), P([[cx + 3, 4], [cx + 8, 6], [cx + 3, 7]], "ember")));
    parts.push(part("groups", "Brew groups", [-1, 1].map((k) => [L([[cx + k * 22, 88], [cx + k * 36, 88]], 9, "brass", metal), R(cx + k * 38 - 8, 84, 16, 12, "steel", { ...metal, r: 2 })])));
    parts.push(part("handles", "Filter handles", [-1, 1].map((k) => [R(cx + k * 38 - 9, 95, 18, 5, "iron", metal), L([[cx + k * 44, 97], [cx + k * 60, 101]], 6, "wood", round), R(cx + k * 38 - 3, 100, 6, 4, "iron")])));
    parts.push(part("levers", "Levers", [-1, 1].map((k) => [L([[cx + k * 38, 85], [cx + k * 46, 58]], 4, "steel", metal), E(cx + k * 47, 54, 5, 6, "accent", round)])));
    parts.push(part("wands", "Steam wands", [-1, 1].map((k) => L([[cx + k * 22, 70], [cx + k * 58, 72], [cx + k * 60, 84], [cx + k * 55, 112]], 3, "steel", { ...metal, smooth: true }))));
    parts.push(part("gauges", "Pressure gauges", gauge(cx - 9, 60, 8, r.int(0, 200)), gauge(cx + 10, 60, 8, r.int(0, 200))));
    parts.push(part("badge", "Name plate", R(cx - 20, 96, 40, 14, "cream", { ...lit, r: 3 }), TXT(cx - 12, 100, r.pick(["LOXPER", "ROMA", "BELLA", "AURORA"]).slice(0, 6), "dark"), E(cx - 9, 86, 3, 3, "red", { light: true }), E(cx, 86, 3, 3, "lamp", { light: true }), E(cx + 9, 86, 3, 3, "green", { light: true })));
    parts.push(part("cups", "Cups", cup(26, H - 25, 13, "white"), cup(103, H - 25, 13, "accent")));
    return { size: [W, H], what: "an old espresso tower", paint: { main, second, accent }, parts, name: ["The Brass Eagle", "Duchess of Roma", "Double Shot", "The Hissing Lady", "Buongiorno"] };
  }
  const W = 208;
  const H = 128;
  const groups = r.int(2, 3);
  parts.push(part("counter", "Counter", R(4, H - 14, 200, 14, "wood", { ...lit, texture: "planks", grain: 6 }), R(2, H - 17, 204, 5, "white", lit)));
  parts.push(part("boiler", "Boiler", R(24, 34, 120, 40, "copper", { shade: "metal", axis: "x", r: 14 }), R(40, 33, 4, 42, "brass", { shade: "metal", axis: "x", repeat: { dx: 42, dy: 0, count: 3 } })));
  parts.push(part("frame", "Frame and feet", R(16, 70, 138, 12, "steel", metal), R(18, H - 24, 10, 8, "iron", lit), R(142, H - 24, 10, 8, "iron", lit), R(16, 80, 9, H - 102, "main", lit), R(145, 80, 9, H - 102, "main", lit)));
  parts.push(part("tray", "Drip tray", R(14, H - 32, 142, 10, "steel", { ...metal, texture: "ribs", grain: 5 })));
  parts.push(part("body", "Body panel", S([[10, 82, 1], [10, 48], [18, 38, 1], [152, 38, 1], [160, 48], [160, 82, 1]], "main", lit), R(0, 72, W, 4, "second", { ...B, clip: true }), X(44, 67, 9, 4, { repeat: { dx: 15, dy: 0, count: 6 } })));
  const gx = Array.from({ length: groups }, (_, k) => Math.round(28 + ((k + 0.5) * 114) / groups));
  parts.push(part("groups", "Brew groups", gx.map((x) => [R(x - 10, 78, 20, 11, "steel", { ...metal, r: 2 }), R(x - 7, 87, 14, 5, "iron", metal)])));
  parts.push(part("handles", "Filter handles", gx.map((x) => [R(x - 9, 91, 18, 5, "steel", metal), L([[x + 6, 93], [x + 21, 95]], 5, "wood", round), R(x - 3, 96, 6, 3, "iron")])));
  parts.push(part("levers", "Levers", gx.map((x) => [L([[x, 78], [x, 44 - 14]], 4, "steel", metal), R(x - 4, 18, 8, 15, "accent", { shade: "round", axis: "y", r: 4 })])));
  parts.push(part("badge", "Name in lights", R(42, 46, 86, 18, "dark", { ...lit, r: 6 }), TXT(52, 52, r.pick(["ESPRESSO", "CAFFE BAR", "LOXPER BAR", "BARISTA"]), "lamp", { font: "5x7", light: true })));
  parts.push(part("wands", "Steam wands", L([[12, 66], [6, 74], [8, 102]], 3, "steel", { ...metal, smooth: true }), L([[158, 66], [164, 76], [162, 102]], 3, "steel", { ...metal, smooth: true }), E(12, 64, 5, 5, "accent", round), E(158, 64, 5, 5, "accent", round)));
  parts.push(part("rail", "Cup rail", R(16, 34, 138, 5, "steel", metal), [0, 1, 2, 3, 4, 5].map((k) => (gx.some((x) => Math.abs(x - (26 + k * 21)) < 9) ? null : cup(20 + k * 21, 33, 11, k % 2 ? "white" : "second")))));
  parts.push(part("grinder", "Grinder", R(174, 66, 24, H - 84, "accent", { ...lit, r: 2 }), R(170, H - 22, 32, 6, "iron", metal), R(178, 74, 16, 4, "steel", metal), L([[186, 78], [186, 88]], 6, "iron", metal), P([[178, 90], [194, 90], [192, 98], [180, 98]], "wood", lit)));
  parts.push(part("beans", "Bean hopper", P([[168, 32], [204, 32], [196, 66], [176, 66]], "glass", glass), P([[171, 42], [201, 42], [195, 64], [177, 64]], "oak", { outline: "soft", texture: "scales", grain: 3 }), R(166, 27, 40, 7, "dark", { ...lit, r: 2 })));
  parts.push(part("cups", "Two coffees", gx.slice(0, 2).map((x, k) => cup(x - 7, H - 32, 13, k ? "accent" : "white"))));
  parts.push(part("gauges", "Gauges and lamps", gauge(26, 56, 8, r.int(0, 200)), gauge(144, 56, 8, r.int(0, 200)), ["red", "green"].map((c, k) => E(135 + k * 9, 69, 2.5, 2.5, c, { light: true, outline: "soft" }))));
  return { size: [W, H], what: "an espresso machine", paint: { main, second, accent }, parts, name: ["The Early Bird", "Extra Shot", "Decaf Is a Lie", "The Milk Whisperer", "Bar Number One", "Steam Dream"] };
}

function telescope(r) {
  const style = r.pick(["refractor", "dish", "refractor"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 216;
  const H = 144;
  const parts = [];
  if (style === "dish") {
    const cx = 116;
    parts.push(part("pad", "Concrete pad", R(26, H - 9, 176, 9, "stone", { ...lit, texture: "plates", grain: 20 })));
    parts.push(part("rail", "Turning rail", E(cx, H - 11, 58, 6, "iron", metal), E(cx, H - 13, 50, 4, "stone-1", { outline: "soft" })));
    parts.push(part("legs", "Lattice legs", [-1, 1].map((k) => [L([[cx + k * 46, H - 13], [cx + k * 8, 78]], 5, "accent", metal), L([[cx + k * 12, H - 13], [cx + k * 8, 78]], 3, "accent", metal)]), [0, 1, 2].map((k) => L([[cx - 40 + k * 10, H - 26 - k * 16], [cx + 40 - k * 10, H - 26 - k * 16]], 2, "accent")), [0, 1].map((k) => [L([[cx - 40 + k * 10, H - 26 - k * 16], [cx + 30 - k * 10, H - 42 - k * 16]], 1, "accent-1"), L([[cx + 40 - k * 10, H - 26 - k * 16], [cx - 30 + k * 10, H - 42 - k * 16]], 1, "accent-1")])));
    parts.push(part("wheels", "Rail wheels", [-46, -14, 14, 46].map((d) => [E(cx + d, H - 13, 5, 5, "iron", metal), E(cx + d, H - 13, 2, 2, "brass", B)])));
    parts.push(part("cabin", "Control cabin", R(cx - 18, 78, 36, 20, "main", { ...lit, r: 2 }), [0, 1, 2].map((k) => R(cx - 14 + k * 10, 83, 7, 8, "lamp", { light: true }))));
    parts.push(part("counter", "Counterweight", L([[cx + 4, 72], [cx + 46, 92]], 6, "steel", metal), R(cx + 40, 84, 20, 18, "iron", { ...lit, texture: "plates", grain: 9 })));
    // the bowl, seen from a little below, looking up left
    const bowl = [[cx - 72, 84], [cx - 36, 96], [cx + 6, 80], [cx + 34, 42], [cx + 32, 6]];
    parts.push(part("back", "Dish frame", S([[cx - 74, 80, 1], ...bowl.slice(1, 4), [cx + 30, 3, 1], [cx + 16, 40], [cx - 16, 68]], "iron", { ...lit, texture: "net", grain: 9 })));
    parts.push(part("dish", "Reflector dish", { type: "ellipse", cx: cx - 22, cy: 42, rx: 65, ry: 27, rotate: -37, color: "white", shade: "round" }, { type: "ellipse", cx: cx - 23, cy: 41, rx: 56, ry: 21, rotate: -37, color: "white", shade: "flat", tone: -0.75, outline: "soft" }, { type: "ellipse", cx: cx - 19, cy: 46, rx: 40, ry: 13, rotate: -37, color: "white", shade: "flat", tone: -0.25, outline: false }));
    parts.push(part("panels", "Dish panels", [-40, -20, 0, 20, 40].map((d) => { const a = (-37 * Math.PI) / 180; const mx = cx - 22 + Math.cos(a) * d; const my = 42 + Math.sin(a) * d; const reach = 24 * Math.sqrt(1 - (d / 62) ** 2); return L([[Math.round(mx + Math.sin(a) * reach), Math.round(my - Math.cos(a) * reach)], [Math.round(mx - Math.sin(a) * reach), Math.round(my + Math.cos(a) * reach)]], 1, "steel", B); }), { type: "ring", cx: cx - 22, cy: 42, rx: 34, ry: 13, width: 1, rotate: -37, color: "steel", outline: false }));
    parts.push(part("struts", "Receiver struts", L([[cx - 66, 78], [cx - 62, 14]], 2, "steel", metal), L([[cx + 20, 10], [cx - 62, 14]], 2, "steel", metal), L([[cx - 18, 46], [cx - 62, 14]], 2, "steel", metal)));
    parts.push(part("receiver", "Receiver", { type: "rect", x: cx - 72, y: 6, w: 20, h: 14, rotate: -37, color: "accent", shade: "lit" }, E(cx - 65, 9, 4, 4, "red", { light: true })));
    parts.push(part("stairs", "Stairs and lamp", ladder(cx + 66, H - 60, H - 9, 11, "steel"), R(cx + 50, H - 62, 30, 4, "steel", metal), R(34, H - 32, 26, 23, "second", { ...lit }), R(39, H - 26, 8, 8, "lamp", { light: true }), R(50, H - 26, 7, 17, "main"), P([[30, H - 31], [64, H - 31], [58, H - 38], [36, H - 38]], "main", lit)));
    parts.push(part("mast", "Signal mast", L([[196, H - 9], [196, 60]], 2, "iron"), L([[188, 72], [204, 72]], 1, "iron"), L([[190, 84], [202, 84]], 1, "iron"), E(196, 58, 3, 3, "red", { light: true })));
    return { size: [W, H], what: "a radio telescope", paint: { main, second, accent }, parts, name: ["The Big Ear", "Hello, Anyone?", "Static and Stars", "The Listening Post", "Signal From Tuesday"] };
  }
  const angle = r.int(24, 33);
  const a = (-angle * Math.PI) / 180;
  const [ux, uy] = [Math.cos(a), Math.sin(a)];
  const px = 100;
  const py = 72;
  const at = (d, off = 0) => [Math.round((px + ux * d - uy * off) * 2) / 2, Math.round((py + uy * d + ux * off) * 2) / 2];
  const tube = r.pick(["brass", "main", "copper", "white"]);
  const fat = r.int(24, 30);
  const wooden = r.chance(0.5);
  parts.push(part("deck", "Viewing deck", R(12, H - 12, 192, 12, "wood", { ...lit, texture: "planks", grain: 6 }), R(10, H - 15, 196, 5, "pine", lit)));
  if (wooden) parts.push(part("tripod", "Tripod", L([[px, 86], [px - 42, H - 15]], 7, "oak", round), L([[px, 86], [px + 44, H - 15]], 7, "oak", round), L([[px, 86], [px + 2, H - 15]], 7, "wood", round), L([[px - 24, 114], [px + 25, 114]], 2, "brass")));
  else parts.push(part("pier", "Iron pier", P([[px - 12, 84], [px + 12, 84], [px + 20, H - 14], [px - 20, H - 14]], "iron", { shade: "round", axis: "y", texture: "plates", grain: 14 }), R(px - 27, H - 21, 54, 7, "iron", metal)));
  parts.push(part("gears", "Turning gears", gear(px, 86, 17, 16, "brass", { spokes: 5 }), gear(px + 24, 98, 9, 10, "steel"), E(px - 22, 98, 7, 7, "brass", metal), O(px - 22, 98, 7, 2, "wood")));
  parts.push(part("weight", "Counterweight", L([[px + 4, 78], [px + 34, 108]], 5, "steel", metal), L([[px + 26, 100], [px + 38, 112]], 17, "iron", { ...metal, cap: "flat" })));
  parts.push(part("eyepiece", "Eyepiece", L([at(-88), at(-68)], 7, "brass", { ...metal, cap: "flat" }), L([at(-93), at(-86)], 12, "dark", { ...metal, cap: "flat" })));
  parts.push(part("lower", "Lower tube", L([at(-70), at(-10)], fat - 10, tube, { ...metal, cap: "flat" })));
  parts.push(part("middle", "Middle tube", L([at(-14), at(44)], fat - 3, tube, { ...metal, cap: "flat" })));
  parts.push(part("upper", "Upper tube", L([at(42), at(88)], fat + 4, tube, { ...metal, cap: "flat" })));
  parts.push(part("rings", "Brass rings", [[-70, fat - 6], [-13, fat], [15, fat], [42, fat + 6]].map(([d, w]) => L([at(d - 2.5), at(d + 2.5)], w, tube === "brass" ? "accent" : "brass", { ...metal, cap: "flat" }))));
  parts.push(part("lens", "Great lens", L([at(86), at(95)], fat + 10, tube === "brass" ? "accent" : "brass", { ...metal, cap: "flat" }), { type: "ellipse", cx: at(95)[0], cy: at(95)[1], rx: 5, ry: Math.round(fat / 2) + 2, rotate: -angle, color: "sea", shade: "glass", light: true }));
  parts.push(part("finder", "Finder scope", L([at(-40, -fat / 2 - 5), at(18, -fat / 2 - 7)], 7, "accent", { ...metal, cap: "flat" }), L([at(16, -fat / 2 - 7), at(22, -fat / 2 - 7)], 10, "steel", { ...metal, cap: "flat" }), L([at(-26, -fat / 2 - 5), at(-26, -fat / 2 + 6)], 3, "steel"), L([at(6, -fat / 2 - 7), at(6, -fat / 2 + 4)], 3, "steel")));
  parts.push(part("chair", "Observer's chair", R(12, H - 44, 5, 30, "oak", { shade: "round", axis: "y" }), R(36, H - 32, 4, 18, "oak"), R(12, H - 36, 30, 7, "accent", { shade: "round", axis: "x", r: 3 }), R(10, H - 58, 8, 24, "accent", { shade: "round", axis: "y", r: 3 })));
  parts.push(part("steps", "Steps and star chart", R(152, H - 24, 22, 10, "pine", { ...lit, texture: "planks" }), R(174, H - 32, 22, 18, "pine", { ...lit, texture: "planks" }), R(150, H - 62, 32, 24, "night", lit), [[156, 58], [162, 52], [169, 55], [175, 47]].map(([x, up]) => R(x, H - up, 1, 1, "lamp", glow)), L([[156, H - 58], [162, H - 52], [169, H - 55], [175, H - 47]], 1, "sea", B), L([[166, H - 38], [166, H - 24]], 2, "oak")));
  parts.push(part("lamp", "Lantern and globe", R(px + 52, H - 27, 9, 12, "lamp", { light: true, r: 2 }), R(px + 51, H - 29, 11, 3, "iron"), E(58, H - 27, 9, 9, "sea", round), S([[52, H - 31], [57, H - 34], [60, H - 29], [56, H - 25]], "leaf", { ...B, clip: true }), R(54, H - 19, 9, 4, "brass", metal)));
  return { size: [W, H], what: "a great telescope", paint: { main, second, accent }, parts, name: ["The Far Seer", "Look Up", "The Long Eye", "Saturn's Neighbour", "Closer, Please", "The Stargazer"] };
}

function jukebox(r) {
  const [main, second, accent] = r.pick(PAINT);
  const style = r.pick(["arch", "arch", "gramophone", "arcade"]);
  const parts = [];
  const neon = r.some(["#ff5fa2", "#6ff0dc", "#ffcf4d", "#8b6fe0", "#7ff08a", "#ff8f3a"], 3);
  const paint = { main, second, accent, neon1: neon[0], neon2: neon[1], neon3: neon[2] };
  if (style === "gramophone") {
    const W = 160;
    const H = 144;
    parts.push(part("table", "Little table", R(20, H - 26, 120, 7, "wood", { ...lit }), R(28, H - 20, 7, 20, "wood", { shade: "round", axis: "y" }), R(125, H - 20, 7, 20, "wood", { shade: "round", axis: "y" }), R(30, H - 9, 100, 4, "wood", lit)));
    parts.push(part("box", "Oak box", R(34, H - 58, 92, 33, "main", { ...lit }), R(30, H - 62, 100, 6, "second", lit), R(30, H - 30, 100, 6, "second", lit)));
    parts.push(part("motor", "Clockwork window", R(44, H - 53, 40, 20, "dark", { ...lit, r: 2 }), gear(56, H - 43, 8, 10, "brass"), gear(71, H - 42, 7, 9, "copper")));
    parts.push(part("panel", "Front panel", R(90, H - 52, 29, 18, "accent", { ...lit, r: 2 }), P(starPoints(104.5, H - 43, 7, 3), "gold", { outline: "soft" })));
    parts.push(part("platter", "Turntable", E(66, H - 64, 38, 6, "steel", metal)));
    parts.push(part("record", "Record", E(66, H - 67, 36, 6, "dark", metal), E(66, H - 67, 24, 4, "dark+1", B), E(66, H - 67, 22, 3, "dark", B), E(66, H - 67, 10, 2, "red", B)));
    parts.push(part("arm", "Tone arm", L([[116, H - 62], [116, H - 80], [100, H - 80], [82, H - 71]], 5, "brass", { ...metal, smooth: true }), E(82, H - 71, 5, 4, "brass", metal), E(116, H - 62, 6, 4, "brass", metal)));
    parts.push(part("neck", "Horn neck", L([[116, H - 78], [122, H - 92], [116, H - 104], [98, H - 106]], 9, "brass", { ...metal, smooth: true })));
    const flower = r.chance(0.5);
    const ribs = r.pick(["ribs", undefined, "stripes"]);
    parts.push(part("horn", "Great horn", S([[106, H - 113, 1], [106, H - 98, 1], [78, H - 84], [46, H - 74], [14, H - 74, 1], [8, H - 142, 1], [48, H - 136], [82, H - 124]], "accent", { shade: "round", axis: "x", texture: ribs, grain: 9, color2: "second" })));
    parts.push(part("mouth", "Horn mouth", flower ? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const [x, y] = polar(16, 36, 1, k * 45 + 22); return E(16 + (x - 16) * 10, 36 + (y - 36) * 28, 6, 8, "accent", round); }) : null, E(16, 36, 14, 35, "brass", metal), E(17, 36, 10, 30, "accent", { shade: "round" }), E(20, 36, 5, 17, "dark", { outline: "soft" })));
    parts.push(part("petals", "Horn ribs", [[-0.5, 118], [0, 108], [0.5, 98]].map(([f, y]) => L([[28, 36 + f * 46], [100, H - y]], 1, "accent-2", B))));
    parts.push(part("crank", "Crank", L([[126, H - 46], [142, H - 46], [142, H - 58]], 4, "brass", metal), E(142, H - 62, 4, 6, "wood", round)));
    parts.push(part("notes", "Notes and lamp", [[132, 28], [146, 50]].map(([x, y], k) => [E(x, y + 11, 4, 3, `neon${k + 1}`, { light: true }), R(x + 2, y, 2, 11, `neon${k + 1}`, { light: true }), R(x + 2, y - 1, 8, 3, `neon${k + 1}`, { light: true })]), R(24, H - 40, 8, 13, "lamp", { light: true, r: 2 }), R(23, H - 42, 10, 3, "iron")));
    return { size: [W, H], what: "a gramophone", paint, parts, name: ["The Singing Flower", "His Loud Master", "Needle and Noise", "Sunday Waltz", "The Brass Whisper"] };
  }
  if (style === "arcade") {
    const W = 128;
    const H = 144;
    const cx = 64;
    const body = [[24, H - 4], [24, 36], [30, 20], [98, 20], [104, 36], [104, H - 4]];
    parts.push(part("feet", "Feet and kick plate", R(26, H - 6, 12, 6, "dark"), R(90, H - 6, 12, 6, "dark"), R(28, H - 22, 72, 17, "dark", { ...lit, texture: "slats" })));
    parts.push(part("cabinet", "Cabinet", P(body, "main", lit), R(20, 92, 88, 8, "main", lit)));
    parts.push(part("tube", "Picture tube", R(33, 38, 62, 50, "dark", { ...lit, r: 5 })));
    const game = r.pick(["aliens", "road", "maze", "bats"]);
    const screen = {
      road: [P([[60, 56], [68, 56], [88, 83], [40, 83]], "iron", { outline: false, light: true }), [0, 1, 2].map((k) => R(63, 59 + k * 8, 2, 4, "lamp", glow)), E(80, 50, 4, 4, "neon3", glow), R(57, 73, 13, 6, "neon1", { light: true, r: 2 }), R(59, 70, 9, 4, "neon2", glow)],
      maze: [[0, 1, 2, 3].map((k) => R(42, 47 + k * 9, 44, 2, "neon2", { light: true, outline: false })), [50, 66, 78].map((x, k) => X(x, 47 + k * 9, 6, 2, B)), dots(44, 52, 5, 0, 5, "lamp"), E(74, 52, 3, 3, "lamp", glow), P([[74, 52], [79, 49], [79, 55]], "night", B), E(54, 70, 3, 3, "neon1", glow), E(70, 79, 3, 3, "neon3", glow)],
      bats: [R(42, 54, 3, 12, "white", glow), R(83, 64, 3, 12, "white", glow), R(66, 60, 3, 3, "lamp", glow), R(63, 44, 1, 3, "neon2", { ...glow, repeat: { dx: 0, dy: 6, count: 7 } }), TXT(52, 46, "7", "neon1", { light: true }), TXT(73, 46, "4", "neon3", { light: true })],
    }[game];
    const alien = ["..a..a..", "...aa...", "..aaaa..", ".aa..aa.", "aaaaaaaa", "a.aaaa.a", "a.a..a.a", "...aa..."];
    parts.push(part("game", "The game", R(38, 43, 52, 40, "night", { light: true, r: 3, outline: "soft" }), screen ? screen : [[0, 1, 2].map((k) => ({ type: "pixels", x: 43 + k * 15, y: 47, rows: alien, colors: { a: `neon${k + 1}` }, light: true })), P([[60, 80], [64, 74], [68, 80]], "white", glow), R(63, 62, 2, 7, "lamp", glow), [[42, 60], [82, 66], [50, 70], [76, 58]].map(([x, y]) => R(x, y, 1, 1, "white", glow))]));
    parts.push(part("bezel", "Bezel", P([[27, 36], [38, 43], [38, 83], [27, 91]], "second", lit), P([[101, 36], [90, 43], [90, 83], [101, 91]], "second", lit)));
    parts.push(part("deck", "Control deck", P([[22, 90], [106, 90], [112, 102], [16, 102]], "accent", lit), R(16, 101, 96, 5, "dark", lit)));
    parts.push(part("sticks", "Joystick and buttons", R(37, 85, 3, 9, "steel"), E(38.5, 83.5, 4, 4, "red", round), [0, 1, 2].map((k) => E(68 + k * 10, 95 - (k % 2), 3.5, 2.5, `neon${k + 1}`, { light: true }))));
    parts.push(part("door", "Coin door", R(48, 109, 32, 12, "iron", { ...lit, r: 2 }), R(54, 112, 2, 6, "ember", { light: true }), R(72, 112, 2, 6, "ember", { light: true })));
    parts.push(part("art", "Side art", P([[24, 124], [44, 124], [24, 108]], "neon1", { ...B, clip: true }), P([[104, 124], [84, 124], [104, 108]], "neon2", { ...B, clip: true }), R(26, 106, 5, 16, "neon1", { outline: "soft" }), R(97, 106, 5, 16, "neon2", { outline: "soft" }), P(starPoints(36, 115, 6, 3), "neon3", { outline: "soft" }), P(starPoints(92, 115, 6, 3), "neon3", { outline: "soft" })));
    const title = r.pick(["LOXPER", "ZAPPER", "COSMO", "TURBO", "PIXELS"]);
    parts.push(part("marquee", "Marquee", P([[26, 8], [102, 8], [106, 28], [22, 28]], "neon1", { light: true }), TXT(cx - Math.round((title.length * 6 - 1) / 2), 14, title, "dark", { font: "5x7" })));
    parts.push(part("top", "Top and lamps", R(24, 3, 80, 7, "main", { ...lit, r: [3, 3, 0, 0] }), E(34, 2, 3, 2, "neon2", { light: true, repeat: { dx: 20, dy: 0, count: 4 } }), R(24, 27, 80, 4, "steel", metal)));
    if (r.chance(0.4)) parts.push(part("machine", "Ticket machine", R(107, H - 46, 18, 46, "accent", { ...lit, r: [3, 3, 0, 0] }), R(110, H - 40, 12, 7, "lamp", { light: true }), R(111, H - 27, 10, 3, "dark", B), S([[112, H - 26, 1], [119, H - 26, 1], [119, H - 16], [122, H - 10, 1], [115, H - 10, 1], [112, H - 16]], "cream", { outline: "soft" })));
    else parts.push(part("stool", "Stool", E(116, H - 40, 10, 4, "red", round), R(114, H - 38, 4, 34, "steel", { shade: "metal", axis: "y" }), E(116, H - 3, 10, 3, "steel", metal)));
    return { size: [W, H], what: "an arcade machine", paint, parts, name: ["Insert Coin", "High Score", "One More Game", "Player Two", "The Quarter Eater"] };
  }
  const W = 128;
  const H = 144;
  const cx = 64;
  const arch = (half, top, foot, color, more) => {
    const out = [[cx - half, foot]];
    for (let k = 0; k <= 12; k += 1) {
      const a = Math.PI + (Math.PI * k) / 12;
      out.push([cx + half * Math.cos(a), top + half + half * Math.sin(a)]);
    }
    out.push([cx + half, foot]);
    return P(out, color, more);
  };
  parts.push(part("feet", "Feet", R(18, H - 9, 20, 9, "dark", lit), R(90, H - 9, 20, 9, "dark", lit), R(14, H - 14, 100, 7, "brass", metal)));
  parts.push(part("cabinet", "Cabinet", arch(52, 3, H - 12, "main", { shade: "round", axis: "y" })));
  parts.push(part("tubes", "Bubble tubes", arch(46, 9, H - 16, "neon1", { light: true, shade: "round", axis: "y" }), arch(39, 16, H - 16, "neon2", { light: true, shade: "round", axis: "y" }), [[-42, 118], [-43, 96], [-42, 74], [42, 110], [43, 88], [42, 66], [-34, 30], [34, 30]].map(([d, y]) => E(cx + d, y, 1.5, 1.5, "white", glow))));
  parts.push(part("core", "Inner cabinet", arch(34, 21, H - 16, "second", { ...lit })));
  parts.push(part("window", "Record window", arch(28, 27, 72, "night", { light: true }), dim(cx - 24, 60, 48, 1, 1)));
  parts.push(part("records", "Records", [0, 1, 2, 3, 4, 5, 6].map((k) => [R(cx - 23 + k * 7, 44, 3, 25, "dark", { outline: "soft" }), R(cx - 23 + k * 7, 53, 3, 6, ["red", "gold", "sea", "green", "ember", "accent", "white"][k], B)])));
  parts.push(part("player", "Turntable", E(cx, 66, 21, 4, "steel", metal), E(cx, 63, 18, 4, "dark", metal), E(cx, 63, 6, 1.5, "red", B), L([[cx + 23, 60], [cx + 16, 52], [cx + 7, 60]], 2, "brass", metal)));
  parts.push(part("arm", "Selector arm", R(cx - 1, 33, 3, 12, "brass", { shade: "metal", axis: "y" }), E(cx + 0.5, 33, 4, 3, "brass", metal)));
  parts.push(part("panel", "Button panel", P([[cx - 34, 74], [cx + 34, 74], [cx + 38, 88], [cx - 38, 88]], "steel", metal), [0, 1, 2, 3, 4, 5, 6, 7].map((k) => R(cx - 30 + k * 8, 78, 5, 6, k % 3 ? "cream" : "red", { light: k % 3 === 0, outline: "soft" }))));
  parts.push(part("grille", "Speaker grille", P([[cx - 31, 92], [cx + 31, 92], [cx + 31, H - 20], [cx + 18, H - 16], [cx - 18, H - 16], [cx - 31, H - 20]], "oak", { ...lit, texture: r.pick(["net", "slats", "ribs"]), grain: 5 }), [-1, 0, 1].map((k) => L([[cx + k * 20, 92], [cx + k * 8, H - 17]], 3, "brass", metal))));
  parts.push(part("badge", "Star badge", E(cx, 108, 11, 11, "accent", round), P(starPoints(cx, 108, 9, 4), "gold", { outline: "soft" })));
  const crest = r.pick(["shell", "star", "bulbs"]);
  if (crest === "star") parts.push(part("crown", "Crown star", R(cx - 14, 9, 28, 7, "brass", metal), P(starPoints(cx, 10, 10, 4.5), "neon3", { light: true })));
  else if (crest === "bulbs") parts.push(part("crown", "Crown lights", [-3, -2, -1, 0, 1, 2, 3].map((k) => { const [x, y] = polar(cx, 56, 50, k * 15 - 90); return E(x, y, 3, 3, k % 2 ? "neon3" : "lamp", { light: true }); })));
  else parts.push(part("crown", "Crown shell", S([[cx - 15, 13, 1], [cx - 9, 3], [cx, 0], [cx + 9, 3], [cx + 15, 13, 1], [cx, 17]], "brass", metal), E(cx, 8, 4, 4, "neon3", { light: true })));
  const sides = r.pick(["tubes", "fins", "bells"]);
  if (sides === "fins") parts.push(part("sides", "Side fins", [-1, 1].map((k) => [0, 1, 2].map((q) => S([[cx + k * 47, 68 + q * 20, 1], [cx + k * 59, 72 + q * 20], [cx + k * 59, 82 + q * 20], [cx + k * 47, 86 + q * 20, 1]], q % 2 ? "second" : "accent", lit)))));
  else if (sides === "bells") parts.push(part("sides", "Little loudspeakers", [-1, 1].map((k) => [E(cx + k * 50, 78, 9, 9, "accent", metal), E(cx + k * 50, 78, 5, 5, "dark", { outline: "soft" }), R(cx + k * 50 - 4, 90, 8, H - 106, "brass", { shade: "metal", axis: "y", r: 3 })])));
  else parts.push(part("sides", "Side pillars", [-1, 1].map((k) => [R(cx + k * 50 - 5, 66, 10, H - 82, "accent", { shade: "round", axis: "y", r: 3 }), R(cx + k * 50 - 2, 72, 4, H - 96, "neon3", { light: true, outline: "soft" })])));
  parts.push(part("coins", "Coin slot", R(cx + 24, 91, 12, 11, "brass", { ...metal, r: 2 }), R(cx + 29, 93, 2, 7, "dark", B)));
  return { size: [W, H], what: "a jukebox", paint, parts, name: ["Saturday Night", "The Bubbling Baritone", "B-Side", "Five Songs for a Coin", "Neon Lullaby", "The Slow Dance"] };
}

function beast(r) {
  const style = r.pick(["dragon", "elephant", "snail", "whale"]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 224;
  const H = 144;
  const skin = r.pick(["main", "copper", "brass", "main"]);
  const parts = [];
  const plate = { shade: "round", texture: "plates", grain: 16 };
  const bolt = (x, y, rad = 5) => [E(x, y, rad, rad, "brass", metal), E(x, y, Math.max(1, rad - 3), Math.max(1, rad - 3), "dark", B)];
  if (style === "whale") {
    const hide = r.pick(["plates", "scales", "boards", "ribs"]);
    const house = r.pick(["tower", "garden", "sail"]);
    const smile = r.pick(["teeth", "grate"]);
    parts.push(part("stand", "Two wave stands", [[66, 30, 32], [146, 34, 24]].map(([x, wide, high]) => S([[x - wide, H, 1], [x - wide + 4, H - 10], [x - 10, H - high], [x + 10, H - high], [x + wide - 4, H - 10], [x + wide, H, 1]], "sea", { ...lit, texture: "ribs", grain: 6 }))));
    parts.push(part("tail", "Tail", [0, 1, 2, 3, 4].map((k) => { const [x, y, a, b] = [[58, 88, 26, 25], [42, 76, 19, 19], [31, 63, 14, 14], [24, 52, 10, 10], [20, 43, 8, 8]][k]; return E(x, y, a, b, k % 2 ? "steel" : skin, metal); }), S([[20, 42, 1], [6, 40], [0, 24, 1], [14, 28], [20, 36, 1], [26, 27], [42, 20, 1], [36, 38]], "accent", lit)));
    parts.push(part("body", "Body", S([[44, 90], [62, 62], [104, 48], [158, 48], [196, 62], [214, 86], [208, 108], [180, 122], [112, 126], [64, 116]], skin, { ...round, axis: "ball", texture: hide, grain: hide === "plates" ? 18 : 7 })));
    parts.push(part("belly", "Belly", S([[64, 114], [120, 104], [196, 98, 1], [212, 98, 1], [206, 110], [180, 121], [112, 125], [70, 118]], "cream", { shade: "lit", texture: "slats", grain: 5 })));
    parts.push(part("mouth", smile === "teeth" ? "Smile" : "Brass grate", L([[213, 96], [186, 99], [164, 92]], 3, smile === "teeth" ? "dark" : "brass", { smooth: true }), smile === "teeth" ? R(170, 97, 4, 4, "white", { repeat: { dx: 7, dy: 0, count: 6 } }) : R(170, 98, 3, 9, "brass", { shade: "metal", axis: "y", repeat: { dx: 7, dy: 0, count: 6 } })));
    parts.push(part("eye", "Eye", E(180, 80, 9, 9, "brass", metal), E(180, 80, 6, 6, "lamp", { light: true, outline: "soft" }), E(182, 80, 2.5, 3, "dark", B), A(180, 76, 10, 8, 200, 340, 3, "accent", B)));
    parts.push(part("windows", "Portholes", [88, 110, 132].map((x) => porthole(x, 78, 8))));
    parts.push(part("heart", "Boiler door", E(110, 101, 11, 11, "brass", metal), E(110, 101, 7, 7, "ember", { light: true }), R(104, 98, 13, 1, "dark", { ...B, repeat: { dx: 0, dy: 3, count: 3 } })));
    parts.push(part("fin", "Fin", S([[128, 100, 1], [156, 104, 1], [146, 122], [126, 136], [112, 137, 1], [122, 118]], "accent", { ...lit, texture: "ribs", grain: 7 }), bolt(142, 105, 5)));
    parts.push(part("gears", "Tail gears", gear(62, 84, 13, 14, "brass", { spokes: 5 }), gear(44, 96, 9, 10, "copper")));
    if (house === "tower") parts.push(part("house", "Bridge", R(112, 26, 40, 24, "second", { ...lit, texture: "boards" }), R(108, 21, 48, 7, "main", lit), [0, 1, 2].map((k) => R(116 + k * 12, 31, 8, 9, "lamp", { light: true })), R(144, 6, 8, 16, "iron", { shade: "round", axis: "y" }), R(142, 4, 12, 4, "accent", lit)));
    else if (house === "garden") parts.push(part("house", "Garden on its back", R(90, 44, 74, 9, "pine", { ...lit, texture: "planks" }), crown(112, 28, 18, 13, "leaf", r), R(110, 36, 4, 9, "wood"), R(136, 30, 22, 15, "second", lit), P([[131, 31], [147, 17], [163, 31]], "accent", { ...lit, texture: "shingles" }), R(143, 34, 7, 7, "lamp", { light: true })));
    else parts.push(part("house", "Mast and sail", R(118, 2, 5, 48, "wood", { shade: "round", axis: "y" }), S([[124, 6, 1], [160, 34, 1], [124, 40, 1], [130, 24]], "canvas", lit), S([[116, 10, 1], [94, 38, 1], [116, 42, 1]], "accent", lit)));
    parts.push(part("spout", "Spout", R(172, 42, 12, 13, "brass", { shade: "metal", axis: "y" }), S([[175, 42, 1], [174, 28], [164, 18], [156, 24, 1], [160, 10], [172, 12], [178, 20], [184, 12], [197, 10], [202, 24, 1], [193, 18], [183, 28], [182, 42, 1]], "sea", { shade: "lit", light: true })));
    parts.push(part("lantern", "Bow lantern", L([[204, 72], [218, 62]], 3, "iron"), R(212, 62, 9, 12, "lamp", { light: true, r: 2 }), R(211, 60, 11, 3, "iron")));
    return { size: [W, H], what: "a clockwork whale", paint: { main, second, accent }, parts, name: ["Humphrey", "The Iron Lullaby", "Big Blue Gears", "Captain's Regret", "The Friendly Leviathan"] };
  }
  if (style === "elephant") {
    const load = r.pick(["howdah", "clock", "balloon"]);
    const hide = r.pick(["plates", "scales", "ribs", undefined]);
    plate.texture = hide;
    plate.grain = hide === "scales" ? 8 : hide === "ribs" ? 9 : 16;
    if (r.chance(0.4)) parts.push(part("deck", "Rails", R(10, H - 4, 200, 4, "steel", metal), R(14, H - 9, 188, 6, "wood", { ...lit, texture: "planks" })));
    else parts.push(part("deck", "Rolling deck", R(18, H - 10, 176, 6, "iron", metal), E(34, H - 4, 5, 4, "rubber", { ...round, repeat: { dx: 24, dy: 0, count: 7 } })));
    parts.push(part("far-legs", "Far legs", [66, 128].map((x) => [R(x - 9, 84, 18, 42, `${skin}-1`, { shade: "round", axis: "y" }), R(x - 11, 122, 22, 12, "iron", { ...metal, r: 2 })])));
    parts.push(part("body", "Body", S([[36, 74], [46, 52], [82, 42], [126, 44], [152, 58], [154, 82], [136, 98], [96, 104], [56, 100], [38, 90]], skin, { ...plate, axis: "ball" })));
    parts.push(part("heart", "Clockwork heart", E(96, 76, 17, 17, "brass", metal), E(96, 76, 13, 13, "dark", { outline: "soft" }), gear(92, 74, 8, 10, "gold"), gear(103, 80, 6, 8, "copper"), E(92, 74, 2, 2, "ember", glow)));
    parts.push(part("near-legs", "Near legs", [50, 144].map((x) => [R(x - 11, 82, 22, 24, skin, { ...plate, axis: "y", r: [10, 10, 0, 0] }), R(x - 8, 104, 16, 16, "steel", { shade: "metal", axis: "y" }), R(x - 12, 118, 24, 16, skin, { shade: "round", axis: "y", r: [4, 4, 0, 0] }), dim(x - 8, 131, 3, 2, 2, { repeat: { dx: 6, dy: 0, count: 3 } }), bolt(x, 104, 6)])));
    parts.push(part("tail", "Tail", L([[40, 66], [26, 74], [24, 96]], 4, "steel", { ...metal, smooth: true }), E(24, 99, 4, 6, "accent", round)));
    parts.push(part("head", "Head", S([[144, 44], [160, 32], [182, 34], [194, 50], [192, 70], [176, 82], [156, 78], [146, 64]], skin, { ...plate, axis: "ball" }), E(182, 52, 5, 5, "brass", metal), E(182, 52, 3, 3, "lamp", glow)));
    parts.push(part("trunk", "Trunk", [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const [x, y] = [[190, 66], [196, 76], [200, 87], [202, 98], [203, 109], [207, 118], [213, 122], [218, 118]][k]; const rad = [10, 9, 8, 8, 7, 6, 5, 4][k]; return E(x, y, rad, rad, k % 2 ? "steel" : skin, metal); })));
    parts.push(part("tusks", "Tusks", L([[182, 74], [194, 88], [212, 86]], 5, "cream", { shade: "round", smooth: true })));
    parts.push(part("ear", "Ear", S([[158, 40, 1], [142, 34], [128, 44], [128, 68], [142, 84], [156, 74], [162, 56]], "accent", { ...lit, texture: "ribs", grain: 7 }), bolt(156, 46, 4)));
    parts.push(part("blanket", "Blanket", S([[70, 42, 1], [122, 42, 1], [126, 66, 1], [114, 62], [96, 70], [78, 62], [66, 66, 1]], "second", lit), L([[68, 63], [80, 59], [96, 66], [112, 59], [125, 63]], 2, "gold", { ...B, smooth: true })));
    if (load === "clock") {
      parts.push(part("howdah", "Clock tower", R(80, 14, 34, 32, "wood", { ...lit, texture: "boards" }), E(97, 28, 12, 12, "brass", metal), E(97, 28, 9, 9, "cream", { light: true, outline: "soft" }), L([[97, 28], [97, 22]], 1, "dark", B), L([[97, 28], [102, 31]], 1, "dark", B)));
      parts.push(part("roof", "Tower roof", P([[75, 16], [97, 0], [119, 16]], "accent", { ...lit, texture: "shingles" })));
    } else if (load === "balloon") {
      parts.push(part("howdah", "Basket", R(80, 31, 34, 14, "pine", { ...lit, texture: "net", grain: 4 }), R(78, 29, 38, 4, "wood", lit), L([[82, 30], [78, 18]], 1, "rope"), L([[112, 30], [116, 18]], 1, "rope")));
      parts.push(part("roof", "Little balloon", E(97, 11, 28, 11, "accent", { shade: "round", axis: "ball", texture: "stripes", grain: 8, color2: "second" }), R(92, 24, 9, 6, "ember", { light: true })));
    } else {
      parts.push(part("howdah", "Howdah", R(74, 34, 46, 10, "wood", { ...lit, texture: "planks" }), R(76, 12, 3, 24, "gold"), R(115, 12, 3, 24, "gold"), R(84, 24, 26, 11, "accent", { ...round, axis: "x", r: 3 })));
      parts.push(part("roof", "Howdah roof", S([[68, 15, 1], [80, 9], [97, 1], [114, 9], [126, 15, 1], [97, 17]], "main", { ...lit, texture: "stripes", grain: 7, color2: "second" }), R(84, 17, 5, 6, "lamp", { light: true, repeat: { dx: 21, dy: 0, count: 2 } })));
    }
    parts.push(part("crown", "Headdress", S([[154, 34, 1], [166, 26], [180, 28], [190, 40, 1], [174, 38]], "gold", metal), P([[164, 28], [170, 14], [176, 28]], "accent", lit), E(170, 14, 2.5, 2.5, "red", { light: true })));
    return { size: [W, H], what: "a clockwork elephant", paint: { main, second, accent }, parts, name: ["Never Forgets", "The Grand Ellie", "Sultan's Surprise", "Tonne of Fun", "Trunk Call"] };
  }
  if (style === "snail") {
    const coil = r.pick(["ribs", "scales", "shingles", "plates"]);
    const top = r.pick(["balcony", "mill", "turret"]);
    parts.push(part("foot", "Long foot", S([[10, H - 2, 1], [28, H - 16], [60, H - 26], [150, H - 28], [180, H - 42], [198, H - 40], [206, H - 24], [204, H - 2, 1]], "steel", { shade: "metal", axis: "x" }), dim(24, H - 9, 176, 1, -2), R(30, H - 8, 4, 6, "iron", { outline: "soft", repeat: { dx: 12, dy: 0, count: 14 } })));
    parts.push(part("neck", "Neck", S([[146, H - 22, 1], [160, H - 44], [168, H - 72], [184, H - 86], [204, H - 78], [208, H - 60], [200, H - 40], [204, H - 18, 1]], skin, { ...plate, axis: "y" })));
    parts.push(part("shell-back", "Shell frame", E(90, 72, 63, 58, "iron", metal)));
    parts.push(part("shell-1", "Outer coil", E(90, 72, 58, 53, "main", { ...round, texture: coil, grain: 8 }), E(96, 78, 40, 37, undefined, { cut: true })));
    parts.push(part("shell-2", "Middle coil", E(96, 78, 40, 37, "second", { ...round, texture: coil, grain: 7 }), E(92, 74, 25, 23, undefined, { cut: true })));
    parts.push(part("shell-3", "Inner coil", E(92, 74, 25, 23, "accent", round), E(92, 74, 15, 14, "brass", metal), E(92, 74, 11, 10, "lamp", { light: true, outline: "soft" }), R(91, 64, 2, 20, "brass", B), R(82, 73, 20, 2, "brass", B)));
    parts.push(part("windows", "Round windows", [205, 245, 290, 335].map((a) => { const x = Math.round(92 + 49 * Math.cos((a * Math.PI) / 180)); const y = Math.round(74 + 45 * Math.sin((a * Math.PI) / 180)); return porthole(x, y, 7); })));
    parts.push(part("door", "Little door", P(archPoints(48, H - 47, 17, 25), "brass", metal), P(archPoints(51, H - 44, 11, 22), "accent", { ...lit, texture: "boards" }), E(59, H - 32, 1, 1, "gold", B), R(44, H - 23, 26, 4, "pine", lit)));
    if (top === "mill") parts.push(part("chimney", "Little windmill", P([[80, 20], [84, 4], [96, 4], [100, 20]], "white", lit), [20, 110, 200, 290].map((a) => { const [x, y] = polar(90, 9, 20, a); return L([[90, 9], [x, Math.max(1, y)]], 4, "accent", lit); }), E(90, 9, 3, 3, "brass", metal)));
    else if (top === "turret") parts.push(part("chimney", "Turret", R(78, 9, 26, 12, "stone", { ...lit, texture: "stones" }), battlements(76, 4, 30, "stone"), R(87, 11, 7, 8, "lamp", { light: true, r: [3, 3, 0, 0] }), flag(110, 0, 12, 8, "accent", 1), R(109, 0, 1, 18, "iron")));
    else parts.push(part("chimney", "Chimney and balcony", R(56, 6, 9, 22, "brick", { ...lit, texture: "bricks" }), R(53, 3, 15, 5, "stone", lit), R(75, 13, 34, 5, "pine", lit), R(76, 5, 2, 9, "white", { outline: "soft", repeat: { dx: 6, dy: 0, count: 6 } }), R(75, 4, 34, 2, "white", { outline: "soft" })));
    parts.push(part("head", "Face", E(198, H - 68, 18, 16, skin, round), A(203, H - 64, 8, 6, 20, 150, 2, "dark", B), E(192, H - 62, 4, 2.5, "red", B)));
    parts.push(part("eyes", "Eye stalks", [[188, 176, 34], [202, 206, 30]].map(([x0, x1, y]) => [L([[x0, H - 80], [x1, y + 6]], 4, skin, round), E(x1, y, 8, 8, "brass", metal), E(x1, y, 5, 5, "lamp", { light: true, outline: "soft" }), E(x1 + 1, y, 2, 2, "dark", B)])));
    parts.push(part("saddle", "Driver's seat", R(154, H - 60, 14, 8, "leather", { ...round, axis: "x", r: 3 }), R(150, H - 74, 7, 20, "leather", { ...round, axis: "y", r: 3 }), L([[172, H - 58], [178, H - 72]], 2, "iron"), O(180, H - 74, 5, 2, "wood")));
    parts.push(part("gears", "Gears", gear(140, H - 24, 11, 12, "brass", { spokes: 5 }), gear(122, H - 20, 8, 9, "copper")));
    parts.push(part("flag", "Flag and lantern", flag(28, 24, 18, 11, "accent", -1), L([[28, 46], [36, 54]], 1, "iron"), L([[202, H - 50], [215, H - 53]], 2, "iron"), R(210, H - 52, 9, 11, "lamp", { light: true, r: 2 })));
    return { size: [W, H], what: "a clockwork snail with a house on its back", paint: { main, second, accent }, parts, name: ["No Hurry", "Sheldon", "The Slow Mail", "Home at All Times", "Arriving Eventually"] };
  }
  const base = r.pick(["rock", "wagon", "hoard"]);
  const hide = r.pick(["scales", "plates", "ribs", undefined]);
  const breath = r.pick(["fire", "steam"]);
  const tip = r.pick(["arrow", "club", "lamp"]);
  const heart = r.pick(["furnace", "gears", "clock"]);
  if (base === "wagon") parts.push(part("plinth", "Flat wagon", R(32, H - 14, 164, 9, "wood", { ...lit, texture: "planks" }), E(52, H - 5, 6, 5, "iron", { ...metal, repeat: { dx: 24, dy: 0, count: 6 } })));
  else if (base === "hoard") parts.push(part("plinth", "Treasure", S([[26, H, 1], [44, H - 10], [90, H - 14], [150, H - 13], [184, H - 9], [200, H, 1]], "gold", { ...lit, texture: "scales", grain: 5 }), R(166, H - 19, 20, 14, "wood", { ...lit, texture: "boards" }), R(164, H - 22, 24, 5, "brass", metal), E(36, H - 5, 5, 4, "red", round), E(196, H - 4, 4, 4, "sea", round)));
  else parts.push(part("plinth", "Rock", S([[30, H, 1], [40, H - 9], [90, H - 13], [160, H - 12], [186, H - 7], [194, H, 1]], "stone", { ...lit, texture: "stones", grain: 7 })));
  parts.push(part("tail", "Tail", [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const [x, y] = [[70, 100], [58, 108], [45, 113], [32, 113], [21, 106], [14, 95], [13, 83], [18, 73], [26, 67]][k]; const rad = [13, 12, 10, 9, 8, 7, 6, 5, 4][k]; return E(x, y, rad, rad, k % 2 ? "steel" : skin, metal); }), tip === "club" ? [E(31, 63, 9, 8, "iron", metal), P([[36, 56], [44, 50], [40, 61]], "accent", lit), P([[27, 56], [30, 47], [34, 56]], "accent", lit)] : tip === "lamp" ? [L([[26, 67], [35, 58]], 2, "iron"), R(31, 47, 10, 13, "lamp", { light: true, r: 2 }), R(30, 45, 12, 3, "iron")] : P([[24, 70], [40, 58], [34, 74]], "accent", lit)));
  parts.push(part("far-wing", "Far wing", S([[116, 62, 1], [108, 34], [120, 8], [136, 2, 1], [142, 18, 1], [156, 16, 1], [156, 34, 1], [168, 38, 1], [150, 58], [134, 68, 1]], "second", { ...lit, tone: -1 }), L([[118, 62], [122, 30], [136, 3]], 3, "iron", metal), L([[121, 36], [155, 17]], 1, "iron"), L([[120, 48], [166, 38]], 1, "iron")));
  parts.push(part("far-legs", "Far legs", [[86, 100], [146, 98]].map(([x, y]) => [L([[x, y], [x + 6, y + 18], [x, H - 13]], 9, `${skin}-1`, round), S([[x - 8, H - 9, 1], [x - 6, H - 16], [x + 8, H - 16], [x + 14, H - 9, 1]], "iron", metal)])));
  parts.push(part("body", "Body", S([[62, 92], [72, 74], [100, 66], [134, 66], [156, 76], [160, 96], [146, 112], [110, 118], [78, 114]], skin, { ...round, axis: "ball", texture: hide, grain: hide === "plates" ? 14 : 6 }), S([[80, 112], [110, 106], [146, 104], [142, 113], [110, 120], [84, 117]], "second", { ...B, clip: true, shade: "lit", texture: "ribs", grain: 7 })));
  parts.push(part("furnace", { furnace: "Furnace heart", gears: "Clockwork heart", clock: "Clock heart" }[heart], E(112, 90, 14, 14, "brass", metal), heart === "gears" ? [E(112, 90, 11, 11, "dark", { outline: "soft" }), gear(109, 88, 7, 9, "gold"), gear(118, 94, 5, 7, "copper"), E(109, 88, 2, 2, "ember", glow)] : heart === "clock" ? [E(112, 90, 11, 11, "cream", { light: true, outline: "soft" }), L([[112, 90], [112, 82]], 1, "dark", B), L([[112, 90], [118, 93]], 1, "red", B)] : [E(112, 90, 10, 10, "ember", { light: true }), R(103, 86, 18, 1, "dark", { ...B, repeat: { dx: 0, dy: 4, count: 3 } })]));
  parts.push(part("near-legs", "Near legs", [[78, 100], [140, 100]].map(([x, y]) => [E(x, y, 14, 13, skin, { ...round, texture: hide, grain: hide === "plates" ? 14 : 5 }), L([[x, y + 8], [x - 7, y + 20], [x + 2, H - 12]], 8, "steel", metal), bolt(x - 6, y + 20, 5), S([[x - 9, H - 5, 1], [x - 7, H - 14], [x + 8, H - 14], [x + 16, H - 5, 1]], skin, metal), P([[x + 8, H - 9], [x + 14, H - 9], [x + 17, H - 4]], "cream", { repeat: { dx: -7, dy: 0, count: 3 } })])));
  parts.push(part("neck", "Neck", [0, 1, 2, 3, 4, 5].map((k) => { const [x, y] = [[152, 82], [162, 72], [169, 61], [172, 50], [173, 40], [176, 31]][k]; const rad = [15, 13, 12, 11, 10, 10][k]; return E(x, y, rad, rad, k % 2 ? "steel" : skin, metal); })));
  parts.push(part("jaw", "Lower jaw", S([[178, 40, 1], [198, 42], [216, 38, 1], [210, 48], [190, 52], [178, 48, 1]], skin, lit), P([[194, 42], [198, 42], [196, 37]], "cream", { repeat: { dx: 7, dy: -0.5, count: 3 } })));
  parts.push(part("head", "Head", S([[166, 26, 1], [174, 14], [190, 12], [204, 20], [221, 26], [220, 34, 1], [200, 38], [180, 42], [168, 36]], skin, { ...round, axis: "ball" }), E(190, 23, 5, 4, "dark", lit), E(191, 23, 3, 2.5, "lamp", glow), E(216, 28, 1.5, 1, "dark", B), P([[204, 36], [208, 36], [206, 41]], "cream", { repeat: { dx: 6, dy: -1, count: 2 } })));
  parts.push(part("horns", "Horns and crest", L([[176, 16], [166, 8], [154, 7]], 5, "brass", { ...metal, smooth: true }), L([[182, 13], [174, 4], [162, 1]], 4, "brass", { ...metal, smooth: true })));
  parts.push(part("wing", "Great wing", S([[126, 72, 1], [98, 48], [84, 10], [68, 2, 1], [62, 22, 1], [44, 22, 1], [46, 42, 1], [30, 48, 1], [44, 62], [70, 70], [104, 82, 1]], "accent", lit), L([[122, 72], [92, 40], [69, 3]], 5, "brass", metal), L([[94, 42], [46, 23]], 3, "brass", metal), L([[102, 54], [33, 48]], 3, "brass", metal), bolt(119, 71, 7)));
  parts.push(part("spines", "Back spines", [[70, 80, -14], [84, 71, -5], [140, 67, 5], [152, 72, 10], [160, 58, 20], [163, 44, 18]].map(([x, y, lean]) => P([[x - 5, y + 2], [x + 5, y + 2], [x - lean * 0.6, y - 11]], "accent", lit))));
  if (breath === "steam") parts.push(part("fire", "Puffs of steam", G([E(214, 49, 6, 5, "white", round), E(207, 57, 7, 6, "white", round), E(216, 62, 6, 5, "white", round), E(210, 69, 4, 3, "white", round)], { outline: true })));
  else parts.push(part("fire", "Fire breath", S([[212, 40, 1], [219, 44], [223, 54], [214, 52], [216, 62], [208, 52], [204, 44]], "ember", { light: true, outline: "red" }), S([[211, 43], [217, 47], [216, 52], [210, 48]], "lamp", glow)));
  return { size: [W, H], what: "a clockwork dragon", paint: { main, second, accent }, parts, name: ["Ember the Punctual", "Sir Smokes-a-Lot", "The Copper Wyrm", "Old Rattlewing", "The Gentle Furnace", "Clockwork Karl"] };
}

// ---------------------------------------------------------------- what only grows under the mountain, or on the other side

// Light that has a colour: crystal, the spots of a mushroom, a gate's inside. base, bright, deep.
const GLOWS = [["#4fd8c8", "#d4fff6", "#1f7f86"], ["#a77bff", "#ecdcff", "#5a35a8"], ["#ff8ad8", "#ffe2f4", "#a83a86"], ["#ffbf5a", "#fff2c4", "#b0651c"], ["#7fd05a", "#ecffc8", "#3a7f3a"], ["#6fb4ff", "#e2f2ff", "#2f5fb3"]];
const cavern = { rock: "#7d6e6a", rock2: "#5d504f", moss: "#5f9a5a", beam: "#8a5c38", pearl: "#e6dcfb", bone: "#ecdcc0" };
// A crystal standing on (x, y), leaning by `lean` px at its tip: a lit side, a dark side, a bright edge.
const gemstone = (x, y, wide, high, color, lean = 0) => {
  const half = wide / 2;
  const [tx, ty] = [x + lean, y - high];
  const neck = Math.min(high * 0.4, wide * 0.9);
  const [lx, rx, my] = [x - half + lean * 0.75, x + half + lean * 0.75, ty + neck];
  return [
    P([[x - half, y], [lx, my], [tx, ty], [rx, my], [x + half, y]], color, { light: true }),
    P([[x + half * 0.2, y], [tx + half * 0.24, my + 1], [tx + 1, ty + 2], [rx - 1, my], [x + half - 1, y]], undefined, { tone: -1.4, clip: true }),
    L([[x - half * 0.36, y - 2], [lx + half * 0.5, my + 1], [tx, ty + 3]], 1, "shine", { ...B, clip: true }),
  ];
};

function drill(r) {
  const [main, second, accent] = r.pick(PAINT);
  const [glowing, shine] = r.pick(GLOWS);
  const W = 224;
  const H = r.int(126, 132);
  const drive = r.pick(["tracks", "tracks", "wheels"]);
  const bit = r.pick(["cone", "cone", "steps", "trio"]);
  const back = r.pick(["hopper", "boiler", "boiler"]);
  const floor = H - 2;
  const cy = floor - r.int(50, 53);
  const nose = 150;
  const fat = r.int(30, 33);
  const parts = [];
  const track = drive === "tracks";
  parts.push(part("far-side", track ? "Far track" : "Far wheels", track ? [R(40, floor - 34, 128, 31, "dark", { ...lit, r: 15 }), R(52, floor - 28, 108, 19, "iron-1", { outline: "soft", r: 9 }), E(154, floor - 18, 7, 7, "steel-1", metal), R(48, floor - 34, 4, 4, "iron", { outline: "soft", repeat: { dx: 9, dy: 0, count: 13 } })] : [62, 108, 153].map((x) => wheel(x, floor - 18, 16, { spokes: 5 }))));
  if (back === "hopper") parts.push(part("hopper", "Ore bin", P([[4, cy - 26], [58, cy - 26], [52, cy + 16], [16, cy + 16]], "second", { ...lit, texture: "plates", grain: 12 }), R(2, cy - 30, 60, 6, "steel", metal)));
  else parts.push(part("hopper", "Boiler", R(6, cy - 24, 58, 42, "copper", { ...metal, axis: "x", r: 14 }), [18, 34, 50].map((x) => R(x, cy - 24, 3, 42, "brass", { shade: "metal", axis: "x" })), gauge(27, cy - 3, 7, 20)));
  parts.push(part("load", back === "hopper" ? "First crystals" : "Steam dome", back === "hopper" ? [gemstone(16, cy - 28, 9, 17, "glowing", -3), gemstone(28, cy - 28, 12, 25, "glowing", 0), gemstone(41, cy - 28, 10, 19, "glowing", 3), gemstone(51, cy - 28, 7, 12, "glowing", 4), E(22, cy - 29, 6, 5, "rock", round), E(46, cy - 29, 7, 5, "rock2", round)] : [D(26, cy - 21, 10, 13, "brass", round), R(41, cy - 40, 9, 20, "iron", { ...metal, axis: "y" }), R(38, cy - 44, 15, 6, "brass", metal)]));
  parts.push(part("hull", "Hull", S([[44, cy - 24, 1], [60, cy - 32], [112, cy - fat - 2], [nose + 2, cy - fat + 4, 1], [nose + 2, cy + 24, 1], [104, cy + 28], [44, cy + 26, 1]], "main", { ...round, axis: "x", texture: "plates", grain: 22 })));
  parts.push(part("stripe", "Stripe and rivets", S([[46, cy + 6, 1], [100, cy + 9], [nose, cy + 5, 1], [nose, cy + 13, 1], [100, cy + 17], [46, cy + 14, 1]], "second", { ...B, clip: true }), dots(50, cy - 20, 8, -0.7, 12, "main-2"), dots(50, cy + 21, 8, 0, 12, "main-3")));
  const cab = r.int(88, 100);
  parts.push(part("cabin", "Driver's cabin", S([[cab - 20, cy - fat + 6, 1], [cab - 17, cy - fat - 20], [cab - 6, cy - fat - 26], [cab + 14, cy - fat - 25], [cab + 24, cy - fat - 10], [cab + 27, cy - fat + 6, 1]], "main", { ...lit }), R(cab - 22, cy - fat + 1, 52, 5, "accent", { shade: "metal", axis: "x" })));
  parts.push(part("windows", "Cabin windows", S([[cab + 3, cy - fat - 3, 1], [cab + 3, cy - fat - 20, 1], [cab + 12, cy - fat - 20], [cab + 20, cy - fat - 9], [cab + 22, cy - fat - 3, 1]], "lamp", { light: true }), R(cab - 13, cy - fat - 19, 12, 16, "lamp", { light: true, r: 3 }), E(cab - 7, cy - fat - 10, 3, 3, "dark", B), R(cab - 11, cy - fat - 7, 8, 4, "dark", B)));
  parts.push(part("portholes", "Portholes", [62, 124].map((x) => porthole(x, cy - 9, 8, "brass")), r.chance(0.5) ? TXT(80, cy - 13, r.pick(["NO.7", "DIG!", "MOLE", "ORE", "13"]), "cream", { font: "5x7" }) : [E(94, cy - 9, 8, 8, "second", lit), P(starPoints(94, cy - 9, 6, 3), "gold", B)]));
  parts.push(part("collar", "Drill collar", R(nose - 2, cy - 31, 9, 58, "iron", { ...metal, axis: "x" }), R(nose + 7, cy - 27, 8, 50, "brass", { ...metal, axis: "x" }), dots(nose + 1, cy - 24, 0, 8, 7, "steel+2")));
  const tip = W - 3;
  const from = nose + 14;
  const screw = (x0, x1, y, half, n) => Array.from({ length: n }, (_, k) => {
    const u = (k + 0.35) / n;
    const x = x0 + (x1 - x0) * u;
    const h = half * (1 - u);
    return L([[x, y - h], [x + (x1 - x0) * 0.16, y + half * (1 - Math.min(1, u + 0.16))]], 3, k % 2 ? "steel+2" : "steel-3", { ...B, clip: true });
  });
  if (bit === "trio") parts.push(part("bit", "Three drills", [[-15, 15], [16, 14], [0, 18]].map(([dy, half]) => [P([[from, cy - 2 + dy - half], [from + 8, cy - 2 + dy - half], [tip - Math.abs(dy) * 0.5, cy - 2 + dy], [from + 8, cy - 2 + dy + half], [from, cy - 2 + dy + half]], "steel", { ...metal, axis: "x" }), screw(from, tip - 4, cy - 2 + dy, half, 5)])));
  else if (bit === "steps") parts.push(part("bit", "Stepped drill", [[0, 24], [14, 18], [28, 12], [41, 6]].map(([dx, half], k) => [R(from + dx, cy - 2 - half, 16, half * 2, k % 2 ? "brass" : "steel", { ...metal, axis: "x" }), P([[from + dx + 11, cy - 2 - half - 3], [from + dx + 16, cy - 2 - half], [from + dx + 16, cy - 2 + half], [from + dx + 11, cy - 2 + half + 3]], "steel-1", { ...metal, axis: "x" })]), P([[from + 53, cy - 8], [tip, cy - 2], [from + 53, cy + 4]], "steel+1", lit)));
  else parts.push(part("bit", "Great drill", P([[from, cy - 29], [from + 9, cy - 27], [tip, cy - 2], [from + 9, cy + 23], [from, cy + 25]], "steel", { ...metal, axis: "x" }), screw(from + 4, tip, cy - 2, 26, 7)));
  parts.push(part("near-side", track ? "Near track" : "Near wheels", track ? [R(20, floor - 31, 130, 31, "rubber", { ...lit, r: 15 }), R(27, floor - 25, 116, 19, "iron", { ...lit, r: 9 }), R(30, floor - 31, 4, 4, "steel", { outline: "soft", repeat: { dx: 9, dy: 0, count: 13 } }), R(30, floor - 4, 4, 4, "steel", { outline: "soft", repeat: { dx: 9, dy: 0, count: 13 } })] : [36, 84, 130].map((x) => wheel(x, floor - 20, 20, { band: "accent", spokes: 6 }))));
  if (track) parts.push(part("rollers", "Track rollers", [38, 63, 85, 107, 132].map((x, k) => (k % 4 === 0 ? gear(x, floor - 16, 11, 10, "brass", { spokes: 4 }) : [E(x, floor - 15, 8, 8, "steel", metal), E(x, floor - 15, 3, 3, "dark", { outline: "soft" })]))));
  else parts.push(part("rollers", "Mudguards", [36, 84, 130].map((x) => A(x, floor - 20, 24, 24, 200, 340, 5, "accent", metal))));
  parts.push(part("pipes", "Exhausts", [0, 1].map((k) => [L([[70 - k * 11, cy - 26], [70 - k * 11, cy - 52 - k * 7]], 7, "copper", { ...metal, cap: "flat" }), R(65 - k * 11, cy - 57 - k * 7, 10, 5, "brass", metal)])));
  parts.push(part("lamps", "Head lamps", [[nose - 12, cy - fat - 4], [cab + 2, cy - fat - 30]].map(([x, y]) => [R(x - 3, y, 7, 8, "iron", metal), E(x + 2, y - 3, 8, 7, "brass", metal), E(x + 5, y - 3, 4, 5, "lamp", { light: true })])));
  parts.push(part("tools", "Pick, rope and rail", L([[64, cy + 23], [104, cy + 19]], 3, "pine"), S([[100, cy + 9, 1], [106, cy + 17], [106, cy + 28, 1], [102, cy + 20]], "steel", lit), O(126, cy + 17, 9, 4, "rope", { ...round }), R(cab + 32, cy - fat - 6, 2, 9, "steel", { repeat: { dx: 7, dy: 0.5, count: 3 } }), R(cab + 30, cy - fat - 8, 20, 3, "steel", metal)));
  return { size: [W, H], what: "a drilling machine", paint: { main, second, accent, glowing, shine, ...cavern }, parts, name: ["The Polite Mole", "Straight Down", "Grandpa Digger", "The Deep End", "Knock Knock", "Bottoms Up", "The Humming Tunnel"] };
}

function mushroom(r) {
  const [cap, shine, deep] = r.pick([...GLOWS, ["#d8463c", "#fff0dc", "#8c2430"], ["#c87a3a", "#ffe6b8", "#7a4220"]]);
  const [main, second, accent] = r.pick(PAINT);
  const W = 208;
  const H = 144;
  const form = r.pick(["bell", "wide", "twin", "hat"]);
  const way = r.pick([-1, 1]);
  const cx = 104 - way * 18;
  const floor = H - 7;
  const rx = form === "hat" ? 60 : r.int(66, 74);
  const eave = r.int(66, 72);
  const top = form === "twin" ? 26 : 4;
  const parts = [];
  parts.push(part("mound", "Mossy mound", S([[4, H, 1], [14, floor - 1], [60, floor - 7], [150, floor - 7], [196, floor - 1], [204, H, 1]], "moss", { ...lit, texture: "leaves", grain: 5 }), [[24, 8], [178, 9], [160, 6]].map(([x, rr]) => E(x, floor - 1, rr, rr * 0.6, "rock", round))));
  // the small one beside it, with a room for guests
  const sx = cx + way * 72;
  parts.push(part("little-stem", "Little stem", S([[sx - 9, floor - 1, 1], [sx - 7, floor - 26], [sx - 8, floor - 46, 1], [sx + 8, floor - 46, 1], [sx + 7, floor - 26], [sx + 10, floor - 1, 1]], "bone", { shade: "round", axis: "y" }), P(archPoints(sx - 5, floor - 22, 10, 20), "second", { ...lit, texture: "boards" })));
  parts.push(part("little-cap", "Little cap", D(sx, floor - 43, 25, r.int(20, 26), "cap2", round), R(sx - 25, floor - 44, 50, 4, "deep2", { ...round, r: 2 }), E(sx - 9, floor - 54, 5, 3.5, "shine", { light: true, outline: "soft" }), E(sx + 9, floor - 51, 4, 3, "shine", { light: true, outline: "soft" }), E(sx + 1, floor - 61, 3, 2, "shine", { light: true, outline: "soft" })));
  parts.push(part("stem", "The house", S([[cx - 37, floor - 2, 1], [cx - 31, floor - 24], [cx - 28, eave + 2, 1], [cx + 28, eave + 2, 1], [cx + 31, floor - 24], [cx + 38, floor - 2, 1]], "bone", { shade: "round", axis: "y" }), [-17, 0, 16].map((d) => L([[cx + d * 1.2, floor - 8], [cx + d, eave + 8]], 1, undefined, { tone: -0.7, outline: false }))));
  parts.push(part("roots", "Roots", [-1, 1].map((k) => [S([[cx + k * 28, floor - 18], [cx + k * 42, floor - 9], [cx + k * 56, floor - 1, 1], [cx + k * 30, floor, 1]], "bone", round)])));
  parts.push(part("gills", "Gills", { type: "ellipse", cx, cy: eave, rx: rx - 4, ry: 9, color: "deep", shade: "round" }, Array.from({ length: 11 }, (_, k) => L([[cx + (k - 5) * 5, eave + 1], [cx + (k - 5) * 12, eave - 1 + (5 - Math.abs(k - 5)) * 0.4]], 1, "shine", { ...B, clip: true }))));
  const shape = {
    bell: [[cx - rx, eave + 1, 1], [cx - rx + 5, eave - 22], [cx - 36, top + 12], [cx - 4, top], [cx + 32, top + 11], [cx + rx - 5, eave - 22], [cx + rx, eave + 1, 1]],
    wide: [[cx - rx, eave + 1, 1], [cx - rx + 2, eave - 16], [cx - 48, eave - 42], [cx, eave - 52], [cx + 48, eave - 42], [cx + rx - 2, eave - 16], [cx + rx, eave + 1, 1]],
    twin: [[cx - rx, eave + 1, 1], [cx - rx + 6, eave - 18], [cx - 30, eave - 34], [cx, eave - 37], [cx + 30, eave - 34], [cx + rx - 6, eave - 18], [cx + rx, eave + 1, 1]],
    hat: [[cx - rx, eave + 1, 1], [cx - rx + 8, eave - 10], [cx - 30, eave - 26], [cx - 12, top + 14], [cx + way * 12, top, 1], [cx + 20, top + 30], [cx + 36, eave - 24], [cx + rx - 8, eave - 10], [cx + rx, eave + 1, 1]],
  }[form];
  parts.push(part("cap", "Great cap", S(shape, "cap", { ...round, axis: "ball" }), R(cx - rx + 1, eave - 3, rx * 2 - 2, 4, "deep", { ...B, clip: true })));
  const high = form === "wide" ? 48 : form === "twin" ? 33 : 52;
  const spots = [[-0.62, 0.3, 7], [-0.3, 0.62, 9], [0.1, 0.36, 10], [0.5, 0.56, 7], [0.72, 0.24, 6], [-0.1, 0.84, 5], [-0.36, 0.2, 5], [0.34, 0.16, 4]];
  const fits = (dx, up) => form !== "hat" || Math.abs(dx) < 0.86 - up * 0.72;
  parts.push(part("spots", "Glowing spots", spots.filter(([dx, up]) => fits(dx, up)).map(([dx, up, size]) => E(Math.round(cx + dx * rx * (1 - up * 0.32)), Math.round(eave - 4 - up * high), size + (r.chance(0.4) ? 1 : 0), Math.round(size * 0.72), "shine", { light: true, outline: "soft" }))));
  if (form === "twin") parts.push(part("upper", "Upper cap", R(cx - 9, eave - 46, 18, 15, "bone", { shade: "round", axis: "y" }), S([[cx - 34, eave - 42, 1], [cx - 27, eave - 56], [cx, eave - 66], [cx + 27, eave - 56], [cx + 34, eave - 42, 1]], "cap", { ...round, axis: "ball" }), [[-15, 50, 5], [3, 57, 5], [17, 49, 4]].map(([dx, up, size]) => E(cx + dx, eave - up, size, size * 0.7, "shine", { light: true, outline: "soft" }))));
  const cxs = cx - way * 30;
  parts.push(part("chimney", "Crooked chimney", L([[cxs, eave - 26], [cxs - way * 2, eave - 44], [cxs - way * 8, eave - 54]], 9, "stone", { ...lit, texture: "bricks", cap: "flat" }), L([[cxs - way * 4, eave - 55], [cxs - way * 13, eave - 53]], 6, "stone-1", { ...lit })));
  parts.push(part("door", "Round door", E(cx - way * 8, floor - 17, 15, 16, "stone", { ...lit, texture: "stones", grain: 5 }), E(cx - way * 8, floor - 16, 11, 13, "main", { ...lit, texture: "boards" }), E(cx - way * 8, floor - 20, 4, 4, "lamp", { light: true, outline: "soft" }), E(cx - way * 8 + 7, floor - 14, 1.5, 1.5, "gold", B)));
  parts.push(part("windows", "Windows", [[cx + way * 15, floor - 32, 7], [cx - way * 13, floor - 47, 5], [cx + way * 8, floor - 53, 5]].map(([x, y, rad]) => [E(x, y, rad + 2, rad + 2, "beam", lit), E(x, y, rad, rad, "lamp", { light: true, outline: "soft" }), L([[x, y - rad], [x, y + rad]], 1, "beam", B), L([[x - rad, y], [x + rad, y]], 1, "beam", B)])));
  const bx = cx + way * 27;
  parts.push(part("balcony", "Balcony", R(Math.min(bx, bx + way * 26), eave + 23, 26, 4, "beam", { ...lit, texture: "planks" }), L([[bx + way * 4, eave + 38], [bx + way * 20, eave + 26]], 3, "beam"), R(Math.min(bx + way * 2, bx + way * 24), eave + 13, 2, 11, "beam", { outline: "soft", repeat: { dx: 6, dy: 0, count: 4 } }), L([[bx + way, eave + 13], [bx + way * 26, eave + 13]], 3, "beam")));
  const lx = cx - way * 66;
  parts.push(part("lantern", "Lantern and steps", L([[lx, floor], [lx, floor - 36], [lx + way * 12, floor - 38]], 3, "beam", { smooth: true }), R(lx + way * 12 - 5, floor - 36, 10, 13, "lamp", { light: true, r: 2 }), R(lx + way * 12 - 6, floor - 38, 12, 4, "iron", metal), [0, 1, 2].map((k) => R(cx - way * 8 - 15 - k * 5, floor - 3 + k * 3, 30 + k * 10, 4, "stone", lit))));
  parts.push(part("garden", "Garden", [[lx + way * 25, 9], [lx + way * 33, 13], [sx + way * 21, 11]].map(([x, h], k) => [R(x - 1, floor - h, 3, h, "bone", { shade: "round", axis: "y" }), D(x + 0.5, floor - h + 1, 6, 6, k % 2 ? "cap" : "cap2", { light: true })]), S([[14, floor - 1], [20, floor - 14], [26, floor - 1]], "moss", { ...round, texture: "leaves" })));
  const other = r.pick(GLOWS.filter(([c]) => c !== cap));
  return { size: [W, H], what: "a glowing mushroom house", paint: { main, second, accent, cap, shine, deep, cap2: other[0], deep2: other[2], ...cavern }, parts, name: ["The Soft Roof", "Number Nine, Spore Lane", "Under the Big Cap", "The Glowing Guesthouse", "Aunt Truffle's", "Damp but Lovely", "The Night Light"] };
}

function organ(r) {
  const [main, second, accent] = r.pick(PAINT);
  const [a, b] = r.some(GLOWS, 2);
  const W = 208;
  const H = 144;
  const cx = 104;
  const floor = H - 8;
  const frame = r.pick(["wood", "rock", "pearl"]);
  const line = r.pick(["peak", "valley", "wave", "stairs"]);
  const many = r.pick([9, 11, 13]);
  const parts = [];
  parts.push(part("stage", "Stone stage", R(6, floor, 196, 8, "rock", { ...lit, texture: "stones", grain: 7 }), R(18, floor - 5, 172, 6, "rock2", lit)));
  const wide = 150 / many;
  const high = (k) => { const u = (k / (many - 1)) * 2 - 1; return { peak: 88 - Math.abs(u) * 40, valley: 50 + Math.abs(u) * 38, wave: 68 + Math.sin(u * 5) * 19, stairs: 50 + ((u + 1) / 2) * 40 }[line]; };
  const pipes = Array.from({ length: many }, (_, k) => ({ x: Math.round(29 + wide * (k + 0.5)), h: Math.round(high(k)), k }));
  const base = floor - 32;
  parts.push(part("back", "Carved back", S([[20, base + 10, 1], [22, base - 34], [40, base - 62], [cx, base - 82], [168, base - 62], [186, base - 34], [188, base + 10, 1]], frame, { ...lit, texture: frame === "wood" ? "boards" : undefined, grain: 9, tone: -1 }), S([[30, base + 8, 1], [32, base - 32], [48, base - 54], [cx, base - 71], [160, base - 54], [176, base - 32], [178, base + 8, 1]], "night", { outline: "soft" }), [[60, 40], [146, 34], [cx, 62], [80, 58], [128, 54]].map(([x, up]) => R(x, base - up, 1, 1, "shine", glow))));
  const row = (list, id, name) => part(id, name, list.map(({ x, h, k }) => gemstone(x, base + 3, Math.max(8, Math.round(wide * (k % 2 ? 0.86 : 0.98))), h, k % 3 === 1 ? "glow2" : "glow1", 0)));
  parts.push(row(pipes.filter(({ k }) => k % 2 === 1), "far-pipes", "Deep crystals"));
  parts.push(row(pipes.filter(({ k }) => k % 2 === 0 && k <= many / 2), "left-pipes", "Left crystals"));
  parts.push(row(pipes.filter(({ k }) => k % 2 === 0 && k > many / 2), "right-pipes", "Right crystals"));
  parts.push(part("rail", "Golden rail", S([[24, base - 8, 1], [64, base - 14], [cx, base - 16], [144, base - 14], [184, base - 8, 1], [184, base, 1], [144, base - 6], [cx, base - 8], [64, base - 6], [24, base, 1]], "gold", metal), pipes.map(({ x }) => R(x - 1, base - 10 - Math.round(5 * (1 - ((x - cx) / 80) ** 2)), 2, 2, "accent", B))));
  parts.push(part("chest", "Wind chest", R(24, base - 1, 160, 31, frame, { ...lit, texture: frame === "wood" ? "boards" : frame === "rock" ? "stones" : undefined, grain: 9 }), R(21, base - 4, 166, 6, "second", lit), [32, 52, 144, 164].map((x) => [R(x, base + 7, 13, 18, "dark", { outline: "soft" }), R(x + 2, base + 10, 9, 2, "accent", { ...B, repeat: { dx: 0, dy: 4, count: 4 } })])));
  parts.push(part("towers", "Side towers", [-1, 1].map((k) => { const x = cx + k * 88; return [R(x - 9, base - 30, 18, floor - base + 26, frame, { shade: "round", axis: "y" }), R(x - 11, base - 34, 22, 6, "gold", metal), D(x, base - 33, 9, 11, "second", round), E(x, base - 45, 2.5, 2.5, "gold", round), E(x, base - 14, 5, 5, "glow2", { light: true })]; })));
  parts.push(part("desk", "Player's desk", R(cx - 32, base + 4, 64, 34, "main", { ...lit, r: [6, 6, 0, 0] }), R(cx - 36, base + 17, 72, 5, "gold", metal), R(cx - 25, base + 23, 5, 14, "gold", { shade: "metal", axis: "y" }), R(cx + 20, base + 23, 5, 14, "gold", { shade: "metal", axis: "y" })));
  parts.push(part("keys", "Keys", [0, 1].map((k) => [R(cx - 28 + k * 2, base + 8 + k * 6, 56 - k * 4, 5, "cream", lit), R(cx - 25 + k * 2, base + 8 + k * 6, 1, 3, "dark", { ...B, repeat: { dx: 4, dy: 0, count: 13 - k } })]), R(cx - 12, base - 6, 24, 13, "cream", { ...lit }), [0, 1, 2].map((k) => R(cx - 10, base - 3 + k * 3, 20, 1, "dark+2", B)), [[-7, -2], [-1, 1], [5, -1]].map(([x, y]) => R(cx + x, base + y, 2, 2, "dark", B))));
  parts.push(part("pedals", "Pedals and stool", R(cx - 17, floor - 3, 5, 3, "brass", { ...metal, repeat: { dx: 7, dy: 0, count: 5 } }), R(cx - 16, floor - 15, 32, 5, "accent", { ...round, axis: "x", r: 2 }), L([[cx - 12, floor - 10], [cx - 14, floor + 4]], 3, "oak"), L([[cx + 12, floor - 10], [cx + 14, floor + 4]], 3, "oak")));
  const side = r.pick([-1, 1]);
  parts.push(part("lamps", "Candles", [-1, 1].map((k) => { const x = cx + k * 45; return [L([[x, base + 6], [x, base - 9]], 2, "brass"), [-6, 0, 6].map((d) => [L([[x, base - 4], [x + d, base - 7]], 2, "brass"), R(x + d - 1, base - 15, 3, 8, "cream", { outline: "soft" }), E(x + d + 0.5, base - 18, 1.5, 2.5, "lamp", { light: true, outline: "soft" })])]; })));
  parts.push(part("crown", "Crown crystal", gemstone(cx, base - 74, 13, 25, "glow2", 0), [-1, 1].map((k) => gemstone(cx + k * 13, base - 70, 9, 15, "glow1", k * 4)), R(cx - 20, base - 78, 40, 7, "gold", metal)));
  parts.push(part("cluster", "Wild crystals", [[-86, 20, 5], [-76, 12, -3], [-94, 10, -3]].map(([d, h, lean]) => gemstone(cx + side * d, floor + 1, 8, h, d === -86 ? "glow1" : "glow2", side * lean))));
  return { size: [W, H], what: "a crystal organ", paint: { main, second, accent, glow1: a[0], glow2: b[0], shine: "#ffffff", ...cavern }, parts, name: ["The Mountain Hums", "Eleven Bright Notes", "Echo's Own", "The Long Low Song", "Quartz in C Major", "Sing Softly, Rock"] };
}

function worldgate(r) {
  const [main, second, accent] = r.pick(PAINT);
  const [lightc, shine, deep] = r.pick(GLOWS);
  const W = 208;
  const H = 144;
  const cx = 104;
  const floor = H - 6;
  const form = r.pick(["ring", "ring", "arch", "diamond"]);
  const view = r.pick(["sea", "stars", "hills", "town"]);
  const body = r.pick(["rock", "pearl", "copper", "iron"]);
  const cy = 60;
  const rad = 55;
  const parts = [];
  parts.push(part("steps", "Steps", R(18, floor - 4, 172, 10, "rock", { ...lit, texture: "stones", grain: 7 }), R(34, floor - 12, 140, 9, "rock", { ...lit, texture: "stones", grain: 6 }), R(48, floor - 20, 112, 9, "rock2", { ...lit, texture: "stones", grain: 6 })));
  const hole = (more, k = 0) => (form === "ring" ? E(cx, cy, rad - 11 - k, rad - 11 - k, more.color, more) : form === "arch" ? P(archPoints(cx - 40 + k, cy - 44 + k, 80 - k * 2, 104 - k), more.color, more) : P([[cx, cy - 47 + k], [cx + 47 - k, cy + 5], [cx + 30 - k * 0.6, floor - 18], [cx - 30 + k * 0.6, floor - 18], [cx - 47 + k, cy + 5]], more.color, more));
  // what one sees through it
  const inside = { clip: true, outline: false };
  const far = {
    sea: [hole({ color: "#8fd8f0", light: true }), E(cx + 14, cy - 12, 9, 9, "#fff6d0", inside), R(cx - 50, cy + 8, 100, 60, "#2f86b0", inside), R(cx - 40, cy + 12, 16, 1, "#c8f4ff", { ...inside, repeat: { dx: 21, dy: 6, count: 4 } }), R(cx - 30, cy + 26, 12, 1, "#c8f4ff", { ...inside, repeat: { dx: 25, dy: 5, count: 3 } }), P([[cx - 14, cy + 10], [cx - 14, cy - 8], [cx - 2, cy + 8]], "#ffffff", inside), P([[cx - 22, cy + 10], [cx + 2, cy + 10], [cx - 3, cy + 16], [cx - 18, cy + 16]], "#8a4a2a", inside)],
    stars: [hole({ color: "#17123a", light: true }), E(cx + 10, cy - 4, 17, 17, "#e08a5a", inside), R(cx - 10, cy - 8, 40, 3, "#ffc48a", { ...inside, repeat: { dx: 0, dy: 8, count: 2 } }), { type: "ellipse", cx: cx + 10, cy: cy - 3, rx: 29, ry: 5, rotate: -18, color: "#ffe2a8", ...inside }, [[-28, -14], [-20, 12], [-8, 28], [24, 30], [-32, 6], [2, -34], [-14, -30], [30, 18]].map(([x, y], k) => R(cx + x, cy + y, k % 3 ? 1 : 2, k % 3 ? 1 : 2, "#ffffff", inside))],
    hills: [hole({ color: "#ffd0b0", light: true }), E(cx - 14, cy - 8, 11, 11, "#fff4d0", inside), S([[cx - 60, cy + 14], [cx - 24, cy - 2], [cx + 8, cy + 12], [cx + 34, cy - 6], [cx + 64, cy + 10], [cx + 60, cy + 90], [cx - 60, cy + 90]], "#c88ac0", inside), S([[cx - 60, cy + 30], [cx - 20, cy + 18], [cx + 24, cy + 28], [cx + 64, cy + 16], [cx + 60, cy + 90], [cx - 60, cy + 90]], "#7f9a5a", inside), S([[cx - 6, cy + 24], [cx + 6, cy + 24], [cx - 4, cy + 40], [cx + 18, cy + 70], [cx - 20, cy + 70], [cx - 12, cy + 38]], "#f0dcaa", inside)],
    town: [hole({ color: "#2b1c58", light: true }), E(cx + 18, cy - 18, 8, 8, "#ffd0e4", inside), [[-46, 20, 16], [-28, 38, 14], [-12, 26, 15], [5, 46, 13], [20, 30, 14], [36, 18, 14]].map(([x, h, w], k) => [R(cx + x, cy + 30 - h, w, h + 50, k % 2 ? "#120e2a" : "#1c1540", inside), R(cx + x + 3, cy + 34 - h, 2, 2, k % 2 ? "#ffd76a" : "#6ff0dc", { ...inside, repeat: { dx: 5, dy: 0, count: 2 } }), R(cx + x + 3, cy + 42 - h, 2, 2, k % 2 ? "#ff7ab2" : "#ffd76a", { ...inside, repeat: { dx: 5, dy: 0, count: 2 } }), R(cx + x + 3, cy + 50 - h, 2, 2, "#ffd76a", { ...inside, repeat: { dx: 5, dy: 0, count: 2 } })])],
  }[view];
  parts.push(part("view", "The other place", far, form === "ring" ? O(cx, cy, rad - 11, 3, "lightc", { light: true, outline: false, clip: true }) : [-1, 1].map((k) => L([[cx + k * (form === "arch" ? 39 : 45), cy + 5], [cx + k * (form === "arch" ? 39 : 29), floor - 18]], 3, "lightc", { light: true, outline: false, clip: true }))));
  const marks = (n, at) => Array.from({ length: n }, (_, k) => at(k));
  if (form === "ring") {
    const arcOf = (from, to) => A(cx, cy, rad + 2, rad + 2, from, to, 13, "body", { shade: "round", axis: "ball" });
    parts.push(part("left-ring", "Left half of the ring", arcOf(90, 270)));
    parts.push(part("right-ring", "Right half of the ring", arcOf(270, 450)));
    parts.push(part("signs", "Signs that glow", marks(12, (k) => { const [x, y] = polar(cx, cy, rad - 4, k * 30 + 15); return [E(x, y, 3.5, 3.5, "deep", { outline: "soft" }), E(x, y, 2, 2, "shine", { light: true, outline: false })]; })));
  } else if (form === "arch") {
    parts.push(part("left-ring", "Left pillar", R(cx - 54, cy - 4, 16, floor - cy - 14, "body", { shade: "round", axis: "y" }), R(cx - 57, floor - 25, 22, 7, "second", lit), R(cx - 57, cy - 8, 22, 6, "second", lit)));
    parts.push(part("right-ring", "Right pillar", R(cx + 38, cy - 4, 16, floor - cy - 14, "body", { shade: "round", axis: "y" }), R(cx + 35, floor - 25, 22, 7, "second", lit), R(cx + 35, cy - 8, 22, 6, "second", lit)));
    parts.push(part("signs", "Arch of signs", A(cx, cy - 6, 54, 52, 180, 360, 15, "body", { shade: "round", axis: "ball" }), marks(7, (k) => { const [x, y] = polar(cx, cy - 6, 46, 180 + 15 + k * 25); return E(x, y, 3, 3, "shine", { light: true, outline: "soft" }); })));
  } else {
    parts.push(part("left-ring", "Left blades", L([[cx - 2, cy - 53], [cx - 53, cy + 5], [cx - 34, floor - 16]], 11, "body", { ...metal, cap: "flat" })));
    parts.push(part("right-ring", "Right blades", L([[cx + 2, cy - 53], [cx + 53, cy + 5], [cx + 34, floor - 16]], 11, "body", { ...metal, cap: "flat" })));
    parts.push(part("signs", "Signs that glow", [-1, 1].flatMap((k) => [[14, -39], [27, -24], [41, -8], [48, 19], [42, 36]].map(([x, y]) => E(cx + k * x, cy + y, 3, 3, "shine", { light: true, outline: "soft" })))));
  }
  parts.push(part("keystone", "Keystone", P([[cx - 9, 13], [cx - 12, 2], [cx + 12, 2], [cx + 9, 13], [cx, 21]], "gold", metal), P([[cx, 5], [cx + 5, 10], [cx, 16], [cx - 5, 10]], "lightc", { light: true })));
  const kinds = r.pick([["gems", "gems"], ["coil", "gems"], ["coil", "coil"]]);
  parts.push(part("posts", "Power posts", [-1, 1].map((k, i) => { const x = cx + k * 78; return [R(x - 8, floor - 42, 16, 39, "second", { shade: "round", axis: "y" }), R(x - 11, floor - 8, 22, 6, "main", lit), kinds[i] === "coil" ? [R(x - 4, floor - 72, 8, 32, "iron", { shade: "round", axis: "y" }), R(x - 9, floor - 68, 18, 4, "copper", { shade: "round", axis: "x", repeat: { dx: 0, dy: 6, count: 5 } }), E(x, floor - 76, 6, 6, "lightc", { light: true })] : [R(x - 10, floor - 46, 20, 5, "gold", metal), gemstone(x, floor - 45, 13, 32, "lightc", 0)]]; })));
  parts.push(part("cables", "Cables", [-1, 1].map((k) => [L([[cx + k * 74, floor - 26], [cx + k * 62, floor - 14], [cx + k * 48, floor - 26]], 4, "accent", { ...round, smooth: true }), R(cx + k * 78 - 3, floor - 32, 6, 9, "dark", { outline: "soft" }), R(cx + k * 78 - 1, floor - 30, 2, 5, "shine", glow)])));
  const side = r.pick([-1, 1]);
  parts.push(part("desk", "Control desk", P([[cx + side * 38, floor - 3], [cx + side * 41, floor - 21], [cx + side * 60, floor - 21], [cx + side * 63, floor - 3]], "main", { ...lit }), P([[cx + side * 38, floor - 20], [cx + side * 43, floor - 29], [cx + side * 63, floor - 29], [cx + side * 62, floor - 20]], "steel", metal), [0, 1, 2].map((k) => E(cx + side * (45 + k * 6), floor - 24, 2, 2, ["red", "lamp", "green"][k], { light: true, outline: "soft" })), gauge(cx + side * 51, floor - 12, 5, 30)));
  parts.push(part("carpet", "Way in", P([[cx - 15, floor - 20], [cx + 15, floor - 20], [cx + 25, H], [cx - 25, H]], "accent", { ...lit }), P([[cx - 11, floor - 20], [cx + 11, floor - 20], [cx + 18, H], [cx - 18, H]], "accent+1", B), [0, 1].map((k) => L([[cx - 15 - k * 4, floor - 12 + k * 8], [cx + 15 + k * 4, floor - 12 + k * 8]], 1, undefined, { tone: -1.4, outline: false }))));
  parts.push(part("guard", "Sign and lamp", L([[cx - side * 52, floor - 3], [cx - side * 52, floor - 32]], 3, "beam"), R(cx - side * 52 - 15, floor - 39, 30, 13, "beam", { ...lit, texture: "planks" }), TXT(cx - side * 52 - textWide(view), floor - 35, SEES[view], "cream")));
  return { size: [W, H], what: "a gate between worlds", paint: { main, second, accent, lightc, shine, deep, body: cavern[body] ?? MATERIALS[body], ...cavern }, parts, name: ["Mind the Gap", "Elsewhere, Please", "The Other Door", "Back by Dinner", "The Long Shortcut", "Next Stop: Somewhere"] };
}
const SEES = { sea: "SEA", stars: "STARS", hills: "HILLS", town: "TOWN" };
const textWide = (view) => SEES[view].length * 2;

function impossible(r) {
  const [main, second, accent] = r.pick(PAINT);
  const [lightc, shine, deep] = r.pick(GLOWS);
  const W = 192;
  const H = 144;
  const cx = 96;
  const floor = H - 6;
  const form = r.pick(["triangle", "triangle", "glass"]);
  const hours = r.pick([13, 13, 11, 7]);
  const parts = [];
  parts.push(part("base", "Checkered base", R(16, floor - 6, 160, 12, "night", { ...lit }), { type: "rect", x: 18, y: floor - 4, w: 156, h: 7, color: "cream", texture: "checks", grain: 7, color2: "main", outline: "soft" }, R(30, floor - 15, 132, 10, "second", { ...lit })));
  const dial = (x, y, rad, count, turn, big) => [
    E(x, y, rad, rad, "gold", metal), E(x, y, rad - (big ? 4 : 2), rad - (big ? 4 : 2), "cream", { light: true, outline: "soft" }),
    Array.from({ length: count }, (_, k) => { const [px, py] = polar(x, y, rad - (big ? 8 : 4), (360 / count) * k - 90 + turn); return big ? R(px - 1, py - 1, 2, 2, k ? "dark" : "red", B) : R(px, py, 1, 1, "dark", B); }),
  ];
  const hands = (x, y, a, b, long, short) => [L([[x, y], polar(x, y, long, a)], 2, "dark", B), L([[x, y], polar(x, y, short, b)], 3, "dark", B), E(x, y, 2, 2, "red", { outline: "soft" })];
  const [cy, rad] = form === "triangle" ? [78, 22] : [40, 27];
  if (form === "triangle") {
    // three beams that meet where they can't
    const T = [[96, 2], [26, 124], [166, 124]];
    const w = 15;
    parts.push(part("beam-left", "First beam", P([[T[0][0] - 9, 6], [T[0][0] + 1, 6], [T[0][0] + 9, 20], [50, 110], [32, 110], [24, 124], [18, 113]], "main", { ...lit }), L([[89, 14], [27, 119]], 1, "main+2", B)));
    parts.push(part("beam-floor", "Second beam", P([[24, 124], [32, 109], [130, 109], [141, 124]], "accent", { ...lit }), P([[24, 124], [168, 124], [174, 113], [165, 109], [140, 109], [134, 116], [30, 116]], "accent", { ...lit, tone: -1 })));
    parts.push(part("beam-right", "Third beam", P([[T[0][0] - 1, 6], [T[0][0] + 9, 6], [174, 113], [168, 124], [158, 124], [96, 20], [104, 20]], "second", { ...lit }), P([[96, 22], [104, 35], [58, 110], [50, 110]], "main", { ...lit, tone: -1.6 }), L([[105, 10], [171, 113]], 1, "second+2", B)));
    parts.push(part("ropes", "Chains", [[-14, 56, -9], [14, 56, 9]].map(([d, y, e]) => L([[cx + d * 0.6, 40], [cx + d, y + 5]], 2, "brass")), L([[cx - 21, cy + 7], [cx - 38, 108]], 2, "brass"), L([[cx + 21, cy + 7], [cx + 38, 108]], 2, "brass")));
  } else {
    // a glass whose sand goes up
    parts.push(part("beam-left", "Upper glass", S([[cx - 40, 14, 1], [cx - 37, 44], [cx - 7, 70, 1], [cx + 7, 70, 1], [cx + 37, 44], [cx + 40, 14, 1]], "glass", { ...glass }), S([[cx - 38, 24, 1], [cx - 34, 44], [cx - 6, 68, 1], [cx + 6, 68, 1], [cx + 34, 44], [cx + 38, 24, 1]], "lightc", { light: true, outline: "soft", clip: true })));
    parts.push(part("beam-floor", "Lower glass", S([[cx - 7, 68, 1], [cx - 37, 96], [cx - 40, floor - 16, 1], [cx + 40, floor - 16, 1], [cx + 37, 96], [cx + 7, 68, 1]], "glass", { ...glass }), S([[cx - 36, floor - 17, 1], [cx - 16, floor - 25], [cx, floor - 36], [cx + 16, floor - 25], [cx + 36, floor - 17, 1]], "lightc", { light: true, outline: "soft" }), R(cx - 1, 70, 2, floor - 104, "shine", glow)));
    parts.push(part("beam-right", "Frame", R(cx - 50, 6, 100, 9, "main", { ...lit }), [-1, 1].map((k) => [R(cx + k * 45 - 4, 14, 8, floor - 29, "main", { shade: "round", axis: "y" }), E(cx + k * 45, 69, 7, 7, "accent", round)]), R(cx - 12, 65, 24, 8, "gold", metal)));
    parts.push(part("ropes", "Feet and finials", [-1, 1].map((k) => [E(cx + k * 45, 4, 5, 4, "gold", round), R(cx + k * 45 - 8, floor - 20, 16, 6, "gold", metal)])));
  }
  // cogs that turn each other the wrong way
  parts.push(part("cogs", "Cogs", gear(cx - 62, floor - 30, 15, 12, "brass", { spokes: 5 }), gear(cx - 40, floor - 23, 9, 9, "copper"), gear(cx + 58, floor - 28, 13, 11, "steel", { spokes: 4 })));
  parts.push(part("dial", `A face with ${hours} hours`, dial(cx, cy, rad, hours, 0, true)));
  parts.push(part("hands", "Hands", hands(cx, cy, r.int(0, 11) * 30, r.int(0, 11) * 30, rad - 8, rad - 13), r.chance(0.5) ? L([[cx, cy], polar(cx, cy, rad - 7, r.int(0, 11) * 30)], 1, "red", B) : TXT(cx - 5, cy + 5, "XIII".slice(0, 3), "dark+1")));
  // smaller ones, each with a time of its own
  const spots = form === "triangle" ? [[cx, 17, 9], [38, 113, 10], [156, 113, 10]] : [[cx - 62, 58, 13], [cx + 63, 44, 14], [cx, 69, 7]];
  parts.push(part("dials", "Smaller faces", form === "glass" ? [L([[cx - 45, 42], [cx - 62, 58]], 3, "brass", metal), L([[cx + 45, 30], [cx + 63, 44]], 3, "brass", metal)] : [], spots.map(([x, y, s], k) => [dial(x, y, s, 8, k * 20, false), L([[x, y], polar(x, y, s - 4, r.int(0, 11) * 30)], 1, "dark", B), L([[x, y], polar(x, y, s - 6, r.int(0, 11) * 30)], 1, "red", B)])));
  // a face that got tired
  const mx = form === "triangle" ? 152 : 158;
  const my = form === "triangle" ? 60 : 88;
  parts.push(part("melted", "The melted one", L([[mx + 16, floor - 14], [mx + 16, my + 2], [mx - 14, my]], 4, "beam", { ...round }), S([[mx - 17, my - 5], [mx - 2, my - 9], [mx + 13, my - 5], [mx + 16, my + 6], [mx + 14, my + 21], [mx + 9, my + 23], [mx + 6, my + 8], [mx - 4, my + 5], [mx - 8, my + 13], [mx - 14, my + 11], [mx - 18, my + 3]], "gold", { ...round, axis: "ball" }), S([[mx - 13, my - 3], [mx - 2, my - 6], [mx + 10, my - 3], [mx + 13, my + 6], [mx + 11, my + 15], [mx + 8, my + 4], [mx - 4, my + 2], [mx - 10, my + 7], [mx - 14, my + 2]], "cream", { light: true, outline: "soft" }), L([[mx - 1, my - 2], [mx + 7, my - 2], [mx + 11, my + 7]], 1, "dark", { ...B, smooth: true })));
  // a stair one can climb for ever
  const side = 34;
  parts.push(part("stairs", "Stairs without an end", [0, 1, 2, 3, 4, 5].map((k) => [R(side - 26 + k * 7, floor - 11 - k * 7, 9, 5 + k * 7, "pearl", { ...lit }), R(side - 26 + k * 7, floor - 12 - k * 7, 9, 2, "accent", B)]).slice(0, 4), P(archPoints(side - 3, floor - 57, 14, 20), "beam", lit), P(archPoints(side - 1, floor - 54, 10, 17), "lightc", { light: true, outline: "soft" })));
  parts.push(part("pendulum", "Pendulum", L([[cx, cy + rad - 2], [cx + 12, floor - 21]], 2, "brass"), E(cx + 12, floor - 19, 8, 8, "gold", metal), E(cx + 12, floor - 19, 4, 4, "lightc", { light: true, outline: "soft" })));
  parts.push(part("birds", "Cuckoo and keys", R(cx + 34, floor - 26, 20, 17, "beam", { ...lit, texture: "boards" }), P([[cx + 30, floor - 25], [cx + 44, floor - 36], [cx + 58, floor - 25]], "main", lit), E(cx + 44, floor - 18, 5, 5, "dark", { outline: "soft" }), E(cx + 48, floor - 18, 4, 3, "accent", round), P([[cx + 51, floor - 20], [cx + 56, floor - 18], [cx + 51, floor - 16]], "lamp", lit), O(cx - 18, floor - 19, 5, 2, "gold", metal), R(cx - 14, floor - 20, 13, 3, "gold", metal), R(cx - 5, floor - 18, 3, 4, "gold")));
  return { size: [W, H], what: "an impossible clock", paint: { main, second, accent, lightc, shine, deep, ...cavern }, parts, name: ["Half Past Never", "Yesterday, Sharp", "The Thirteenth Hour", "Later Than It Was", "Time Off", "Any Minute Then"] };
}

// ---------------------------------------------------------------- the list

const EVERYWHERE = BIOME_NAMES.filter((name) => name !== "rift"); // the other side has no roads
const KINDS = {
  car: { label: "Car", scenes: EVERYWHERE, make: car },
  racer: { label: "Racing car", scenes: ["meadow", "sand", "neon", "harbor", "rust", "orbit"], make: racer },
  truck: { label: "Truck", scenes: ["meadow", "sand", "neon", "harbor", "rust", "snow"], make: truck },
  motorbike: { label: "Motorbike", scenes: ["meadow", "sand", "neon", "rust", "harbor"], make: motorbike },
  locomotive: { label: "Steam locomotive", scenes: ["meadow", "snow", "rust", "sand", "harbor", "cave"], make: locomotive },
  ship: { label: "Sailing ship", scenes: ["harbor", "sand", "meadow", "snow"], make: ship },
  submarine: { label: "Submarine", scenes: ["harbor", "neon", "rust", "orbit", "cave"], make: submarine },
  airship: { label: "Airship", scenes: ["meadow", "sand", "snow", "rust", "neon", "harbor", "rift"], make: airship },
  balloon: { label: "Hot-air balloon", scenes: ["meadow", "sand", "snow", "harbor", "rift"], make: balloon },
  plane: { label: "Propeller plane", scenes: ["meadow", "sand", "snow", "harbor", "rust"], make: plane },
  helicopter: { label: "Helicopter", scenes: ["meadow", "neon", "harbor", "snow", "sand"], make: helicopter },
  rocket: { label: "Rocket", scenes: ["orbit", "sand", "neon", "meadow", "rust", "rift"], make: rocket },
  rover: { label: "Moon rover", scenes: ["orbit", "sand", "rust", "snow"], make: rover },
  walker: { label: "Walking house", scenes: ["meadow", "snow", "rust", "sand", "neon", "orbit", "cave", "rift"], make: walker },
  lighthouse: { label: "Lighthouse", scenes: ["harbor", "snow", "sand", "meadow"], make: lighthouse },
  house: { label: "House", scenes: ["meadow", "snow", "harbor", "sand"], make: house },
  castle: { label: "Castle", scenes: ["meadow", "snow", "sand", "harbor", "cave", "rift"], make: castle },
  windmill: { label: "Windmill", scenes: ["meadow", "sand", "harbor", "snow"], make: windmill },
  treehouse: { label: "Tree house", scenes: ["meadow", "snow", "harbor", "neon"], make: treehouse },
  observatory: { label: "Observatory", scenes: ["snow", "sand", "orbit", "meadow", "neon", "rift"], make: observatory },
  clocktower: { label: "Clock tower", scenes: ["meadow", "snow", "neon", "harbor", "rust"], make: clocktower },
  ferriswheel: { label: "Ferris wheel", scenes: ["meadow", "neon", "harbor", "sand"], make: ferriswheel },
  carousel: { label: "Carousel", scenes: ["meadow", "neon", "harbor", "snow", "rift"], make: carousel },
  engine: { label: "Great engine", scenes: ["rust", "neon", "orbit", "harbor", "snow", "cave"], make: engine },
  robot: { label: "Giant robot", scenes: ["neon", "rust", "orbit", "sand", "meadow", "cave"], make: robot },
  coffee: { label: "Coffee machine", scenes: ["neon", "harbor", "meadow", "rust", "snow"], make: coffee },
  telescope: { label: "Telescope", scenes: ["orbit", "snow", "sand", "neon", "meadow", "rift"], make: telescope },
  jukebox: { label: "Music machine", scenes: ["neon", "harbor", "rust", "meadow", "cave", "rift"], make: jukebox },
  beast: { label: "Clockwork beast", scenes: ["rust", "sand", "snow", "meadow", "neon", "orbit", "cave", "rift"], make: beast },
  // these belong to one or both of the last two places only: what the others build stays what it was
  drill: { label: "Drilling machine", scenes: ["cave"], make: drill },
  mushroom: { label: "Mushroom house", scenes: ["cave", "rift"], make: mushroom },
  organ: { label: "Crystal organ", scenes: ["cave", "rift"], make: organ },
  worldgate: { label: "Gate between worlds", scenes: ["rift", "cave"], make: worldgate },
  impossible: { label: "Impossible clock", scenes: ["rift"], make: impossible },
};
export const BUILD_KINDS = Object.fromEntries(Object.entries(KINDS).map(([id, { label, scenes }]) => [id, { label, scenes }]));

const kindsIn = (place) => Object.keys(KINDS).filter((id) => !place || KINDS[id].scenes.includes(place));

// What a project builds when it moves to another place: the same thing when that belongs there too, otherwise what the
// new place would have picked. from: the place the project had by itself.
export function kindFor(seed, place, from = place) {
  const own = randomBlueprint(seed, { scene: from }).kind;
  return KINDS[own].scenes.includes(place) ? own : randomBlueprint(seed, { scene: place }).kind;
}

// The same seed always gives the same build. kind: one of BUILD_KINDS; scene: only builds that suit that environment.
export function randomBlueprint(seed, { kind, scene } = {}) {
  const start = typeof seed === "number" && Number.isFinite(seed) ? seed >>> 0 : hashString(String(seed ?? "loxper"));
  const r = dice(hashString(`build:${start}`));
  const place = BIOME_NAMES.includes(scene) ? scene : null;
  const picked = r.pick(kindsIn(place)); // drawn also when the kind is given: the rest of the dice, so its name, stays the same
  const chosen = Object.hasOwn(KINDS, kind ?? "") ? kind : picked;
  const made = KINDS[chosen].make(dice(hashString(`${chosen}:${start}`)));
  const used = JSON.stringify(made.parts);
  const palette = {};
  for (const [name, color] of Object.entries({ ...MATERIALS, ...made.paint })) if (new RegExp(`"${name}(?:[+-]\\d)?"`).test(used)) palette[name] = color;
  return {
    version: 1,
    name: Array.isArray(made.name) ? r.pick(made.name) : made.name,
    what: made.what,
    kind: chosen,
    scene: place ?? r.pick(KINDS[chosen].scenes),
    size: made.size,
    palette,
    parts: made.parts.filter((p) => p.shapes.length),
  };
}
