/* The arrows: out of the button, beside the screen, along the strip above the row, and into the screen it opens */
import { $$, esc, store } from "./dom.js";
import { cam, isGoing, onMove, toWorld, view, world } from "./camera.js";
import { columns, frames, NAME, onLay, rows, strip as stripHeight, watch, wiresDevice } from "./frames.js";
import { links, ui } from "./state.js";
import { isDragging } from "./hands.js";

const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
svg.setAttribute("class", "wires"); svg.setAttribute("aria-hidden", "true"); world.append(svg);
const AWAY = 10, ROUND = 9, CORNER = 14, LANE = 38;
let drawn = [], soon = 0;
export let arrows = store("arrows") !== false;
export function showArrows(on) { arrows = on; store("arrows", on); draw(); }
export const drawSoon = () => { cancelAnimationFrame(soon); soon = requestAnimationFrame(draw); };
export const wires = () => drawn;

/* Lines that would lie on top of each other get lanes of their own. Gives how many there are */
function lanes(lines) {
  const ends = [];
  for (const line of lines.sort((a, b) => a.low - b.low || a.high - b.high)) {
    let k = ends.findIndex((end) => end < line.low - 40);
    if (k < 0) k = ends.length;
    ends[k] = line.high; line.lane = k;
  }
  return ends.length;
}
const between = (p, q) => ({ low: Math.min(p, q), high: Math.max(p, q) });
/* The points as one line with straight runs and small corners */
function path(points) {
  const p = points.filter((a, i) => !i || Math.hypot(a[0] - points[i - 1][0], a[1] - points[i - 1][1]) > 1);
  return p.map((c, i) => {
    if (!i) return `M${c[0]} ${c[1]}`;
    const next = p[i + 1], before = p[i - 1];
    if (!next) return `L${c[0]} ${c[1]}`;
    const d1 = Math.hypot(c[0] - before[0], c[1] - before[1]), d2 = Math.hypot(next[0] - c[0], next[1] - c[1]), r = Math.min(CORNER, d1 / 2, d2 / 2);
    return `L${c[0] - ((c[0] - before[0]) / d1) * r} ${c[1] - ((c[1] - before[1]) / d1) * r}Q${c[0]} ${c[1]} ${c[0] + ((next[0] - c[0]) / d2) * r} ${c[1] + ((next[1] - c[1]) / d2) * r}`;
  }).join("");
}

/* Which button leads where, and on which side its line goes out: the one that makes the shorter way */
function findWires() {
  const device = ui.device === "all" ? wiresDevice.now : ui.device, at = (route) => frames.find((f) => f.on && f.device === device && f.route === route), list = [];
  if (!arrows) return list;
  for (const [route, sel, to] of links) {
    const a = at(route), b = at(to), spot = a?.spots?.[sel];
    if (!spot || !b) continue;
    const x = a.x + spot[0], y = a.y + spot[1], w = Math.min(spot[2], a.w - spot[0]), h = spot[3], goal = b.col;
    const cost = (gap, inside) => inside + Math.abs(columns[gap][0] - columns[goal][0]) * 0.6, right = cost(a.col + 1, a.x + a.w - x - w) <= cost(a.col, x - a.x), out = right ? a.col + 1 : a.col;
    list.push({ a, b, sel, x, y, w, h, leaves: y + h / 2, right, out, goal, near: out === goal && a.row === b.row });
  }
  return list;
}
/* Buttons side by side: the one nearest the edge goes straight out, the others leave from below or above, so no line runs through a button */
function leaveButtons(list) {
  for (const group of Map.groupBy(list, (l) => `${l.a.route} ${l.right}`).values()) {
    group.sort((m, n) => (m.right ? n.x + n.w - m.x - m.w : m.x - n.x));
    group.forEach((l, i) => {
      const before = group.slice(0, i).filter((o) => Math.abs(o.y + o.h / 2 - l.y - l.h / 2) < (o.h + l.h) / 2 + 10).length;
      if (!before) return;
      const mid = l.x + l.w / 2, low = l.y + l.h + 10 + before * 30;
      const blocked = list.some((o) => o !== l && o.a === l.a && ((o.x < mid + 14 && o.x + o.w > mid - 14 && o.y < low + 14 && o.y + o.h > l.y + l.h) || ((l.right ? o.x + o.w > mid : o.x < mid) && o.y - 14 < low && o.y + o.h + 14 > low)));
      l.from = blocked ? "above" : "below"; l.leaves = blocked ? l.y - 10 - before * 30 : low;
    });
  }
}
/* Several arrows into one screen arrive one under another */
function arrive(list) {
  for (const l of list) l.end = l.near ? Math.min(l.b.y + l.b.h - 90, Math.max(l.b.y + 90, l.leaves)) : l.b.y + 90;
  for (const group of Map.groupBy(list, (l) => l.b).values()) group.sort((m, n) => m.end - n.end).forEach((l, i) => { if (i) l.end = Math.max(l.end, group[i - 1].end + 74); });
}
/* The long runs: down beside a column, and across in the strip above a row */
function giveLanes(list) {
  const down = new Map(), over = new Map(), add = (to, key, line) => { to.set(key, [...(to.get(key) ?? []), line]); return line; }, strip = (row) => rows[row].y + NAME, high = stripHeight();
  for (const l of list) {
    if (l.near) { if (Math.abs(l.leaves - l.end) > 1) l.first = add(down, l.out, between(l.leaves, l.end)); continue; }
    if (l.out === l.goal) { l.first = add(down, l.out, between(l.leaves, l.end)); continue; }
    const middle = strip(l.b.row) + high / 2;
    l.first = add(down, l.out, between(l.leaves, middle));
    l.last = add(down, l.goal, between(middle, l.end));
    l.across = add(over, l.b.row, between(columns[l.out][0], columns[l.goal][0]));
  }
  const place = (lines, start, room) => { const n = lanes(lines), step = Math.min(LANE, room / Math.max(1, n - 1)); for (const line of lines) line.at = start + (room - step * (n - 1)) / 2 + line.lane * step; };
  for (const [gap, lines] of down) place(lines, columns[gap][0] - columns[gap][1] + 45, columns[gap][1] - 130);
  for (const [row, lines] of over) place(lines, strip(row) + 30, high - 50);
}
function pointsOf(l) {
  const side = l.right ? l.x + l.w + AWAY : l.x - AWAY, mid = l.x + l.w / 2;
  const points = l.from ? [[mid, l.from === "above" ? l.y - AWAY : l.y + l.h + AWAY], [mid, l.leaves]] : [[side, l.leaves]];
  if (l.first) points.push([l.first.at, l.leaves]);
  if (l.across) points.push([l.first.at, l.across.at], [l.last.at, l.across.at], [l.last.at, l.end]);
  else if (l.first) points.push([l.first.at, l.end]);
  points.push([l.b.x - 6, l.end]);
  return points;
}
const TIP = (id) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M.5 .8 9.5 5 .5 9.2z"/></marker>`;
function draw() {
  const list = findWires();
  leaveButtons(list); arrive(list); giveLanes(list);
  svg.innerHTML = `<defs>${TIP("tip")}${TIP("tip-on")}</defs>` + list.map((l, i) => {
    l.i = i; l.points = pointsOf(l);
    const d = path(l.points), box = `x="${l.x - ROUND}" y="${l.y - ROUND}" width="${l.w + 2 * ROUND}" height="${l.h + 2 * ROUND}"`;
    return `<g data-i="${i}" data-from="${esc(l.a.route)}" data-to="${esc(l.b.route)}"><path class="under" d="${d}"/><path class="line" d="${d}"/><rect class="under" ${box}/><rect class="line" ${box}/></g>`;
  }).join("");
  drawn = list; lit = "-"; aim();
}

/* What's under the mouse, exactly: a button lights up its own arrow, a line lights up itself, and a screen the arrows that start in it, or
   when none do, the ones that lead to it. Asked again when the board moves under a still mouse */
let mouse = null, lit = "";
export const mouseAt = () => mouse;
const awayFrom = (points, x, y) => {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1], [c, d] = points[i], k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
    best = Math.min(best, Math.hypot(x - a - k * (c - a), y - b - k * (d - b)));
  }
  return best;
};
const ofScreen = (f) => { const out = drawn.filter((l) => l.a === f); return out.length ? out : drawn.filter((l) => l.b === f); };
export function aim() {
  let on = [], screen = null, exact = false;
  const byKeyboard = document.activeElement?.matches?.(".cover:focus-visible") ? document.activeElement.parentElement.f : null, quiet = ui.open || ui.pointing;
  if (mouse && !quiet && !isDragging()) {
    const [x, y] = toWorld(...mouse), near = 9;
    screen = frames.find((f) => f.on && x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) ?? null;
    if (ui.device === "all" && screen && screen.device !== wiresDevice.now) { wiresDevice.now = screen.device; drawSoon(); return watch(); }
    const button = drawn.filter((l) => l.a === screen && x >= l.x - near && x <= l.x + l.w + near && y >= l.y - near && y <= l.y + l.h + near).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    const [away, line] = button ? [] : (drawn.map((l) => [awayFrom(l.points, x, y), l]).sort((a, b) => a[0] - b[0])[0] ?? []);
    exact = !!button;
    on = button ? [button] : line && away < (screen ? 6 : 10) / cam.z ? [line] : screen ? ofScreen(screen) : [];
  } else if (byKeyboard && !quiet) on = ofScreen(byKeyboard);
  view.classList.toggle("aimed", !!mouse && on.length === 1 && !(screen && ofScreen(screen).length === 1 && !exact));
  const now = on.map((l) => l.i).join();
  if (now === lit) return;
  lit = now;
  svg.classList.toggle("some", on.length > 0);
  for (const g of $$("g", svg)) g.classList.toggle("on", on.some((l) => l.i === +g.dataset.i));
  const goal = on.length === 1 ? on[0].b : null;
  for (const f of frames) f.el?.classList.toggle("goal", f === goal);
}
view.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; mouse = e.target.closest(".zoom, .acts") ? null : [e.clientX, e.clientY]; if (!isGoing()) aim(); });
view.addEventListener("pointerleave", () => { mouse = null; aim(); });
world.addEventListener("focusin", aim); world.addEventListener("focusout", () => requestAnimationFrame(aim));
onLay(drawSoon); onMove(aim);
