/* The plan wall's room: the wall itself, the board's wood and cork, the floor, and the crew that works there. It fills its side of the page to
   the edges of the window, and where it meets the questions it crumbles into the page, pixel by pixel. The notes on the board are wall.js */
import { $, calm } from "../dom.js";
import { FRAMES } from "../crew.js";
import { CAST } from "./cast.js";

const K = "#16121f", PINS = ["#2f8f80", "#e2743f", "#8b55c9", "#3d7bd9", "#d9a13a", "#c94f7c"], FLOOR = 46, cast = { ...CAST, bojan: FRAMES.bojan };
export const pinOf = (i) => PINS[((i % 6) + 6) % 6];
let wall, board, paint, crew, said, times = 2.5, W = 0, H = 0, spots = [], events = [], quiet = 0, before = 0, view = () => null, drawn = "";
const pen = (g) => { const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }; return { g, rect, thing(x, y, w, h, c) { rect(x, y, w, h, K); rect(x + 1, y + 1, w - 2, h - 2, c); } }; };

/* Every pose is drawn once and kept */
const kept = new Map();
function pose(who, name, flip) {
  const key = who + name + flip; if (kept.has(key)) return kept.get(key);
  const r = cast[who], one = r[name] ?? r.rest, rows = typeof one === "string" ? one.split(" ") : one, c = document.createElement("canvas"), g = c.getContext("2d"); c.width = rows[0].length; c.height = rows.length;
  rows.forEach((row, y) => [...row].forEach((ink, x) => { if (r.ink[ink]) { g.fillStyle = r.ink[ink]; g.fillRect(flip ? c.width - 1 - x : x, y, 1, 1); } }));
  kept.set(key, c); return c;
}
const doing = (who, what, t) => (what === "work" ? (Math.floor(t * 6) % 2 ? "work" : "work2") : what === "talk" ? (Math.floor(t * 5) % 2 ? "talk" : "talk2") : what === "sip" ? "sip" : (t + who.length * 1.7) % 4.6 < 0.16 ? "blink" : "rest");

/* 8 × 8 steps from there to gone, the way pictures with few colors have always faded, and a bit of chance, so it crumbles in pieces */
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function crumble(g, side) {
  const deep = 26, step = 2, long = side === "left" ? H : W;
  for (let a = 0; a < deep; a += step) for (let b = 0; b < long; b += step) if (BAYER[((b / step) % 8) * 8 + ((a / step) % 8)] / 110 + noise(a >> 2, b >> 2) * 0.42 > ((a + 1) / deep) ** 1.1) side === "left" ? g.clearRect(a, b, step, step) : g.clearRect(b, a, step, step);
}
/* What doesn't move is drawn again only when the size changes */
function paintRoom() {
  const box = wall.getBoundingClientRect(); if (!box.width) return;
  times = innerHeight < 780 || box.width < 560 ? 2 : devicePixelRatio >= 2 ? 2.5 : 3; W = Math.ceil(box.width / times); H = Math.ceil(box.height / times);
  const at = board.getBoundingClientRect(), key = [W, H, at.left, at.width, at.height, wall.dataset.size].join(); if (key === drawn) return; drawn = key;
  for (const c of [paint, crew]) { c.width = W; c.height = H; c.style.width = W * times + "px"; c.style.height = H * times + "px"; }
  wall.style.setProperty("--px", times + "px");
  const p = pen(paint.getContext("2d")), floor = H - FLOOR;
  p.rect(0, 0, W, H, "#58406f"); for (let y = 0; y < floor; y += 12) for (let x = (y / 12) % 2 ? 8 : 0; x < W; x += 16) { p.rect(x, y, 1, 11, "#523b68"); if ((x * 7 + y * 13) % 9 === 0) p.rect(x + 1, y + 1, 15, 10, "#5e4576"); } for (let y = 11; y < floor; y += 12) p.rect(0, y, W, 1, "#523b68");
  p.rect(0, floor - 5, W, 5, "#3f2d52"); p.rect(0, floor - 5, W, 1, "#7a5b96"); p.rect(0, floor, W, FLOOR, "#3c4a55"); p.rect(0, floor, W, 1, "#2c3740"); for (let x = -8, i = 0; x < W; x += 24, i++) for (let y = 0; y < FLOOR; y += 16) p.rect(x + (y / 16 % 2) * 12, floor + y + 1, 23, 15, (i + y / 16) % 3 ? "#414f5b" : "#465562");
  if (board.offsetHeight) {
    const x = Math.round((at.left - box.left) / times), y = Math.round((at.top - box.top) / times), w = Math.round(at.width / times), h = Math.round(at.height / times);
    p.rect(x - 4, y + h + 5, w + 10, 3, "#46325a"); p.thing(x - 6, y - 6, w + 12, h + 12, "#7a4a26"); p.rect(x - 5, y - 5, w + 10, 1, "#a06c3c"); p.rect(x - 5, y - 5, 1, h + 10, "#8f5c31"); p.rect(x - 2, y - 2, w + 4, h + 4, "#4e2d15"); p.rect(x - 1, y - 1, w + 2, h + 2, "#cba06b"); p.rect(x - 1, y - 1, w + 2, 2, "#b98a54");
    for (let i = 0; i < (w * h) / 130; i++) { const a = x + ((i * i * 13 + i * 47) % w), b = y + 2 + ((i * i * 7 + i * 29) % (h - 4)); p.rect(a, b, i % 5 ? 1 : 2, 1, i % 3 ? "#bd915b" : "#d9b583"); }
    for (const [a, b] of [[x - 4, y - 4], [x + w + 2, y - 4], [x - 4, y + h + 2], [x + w + 2, y + h + 2]]) p.rect(a, b, 2, 2, "#d9a13a");
  }
  /* A plant on the right, and what the crew needs for work */
  const px = W - 20, py = H - 14; p.thing(px, py, 13, 11, "#c0673a"); p.rect(px, py + 2, 13, 1, K); for (const [x, y, w, h, c] of [[-3, -12, 7, 10, "#3f8a4c"], [9, -14, 7, 12, "#3f8a4c"], [3, -20, 7, 19, "#4f9a55"]]) p.thing(px + x, py + y, w, h, c);
  const edge = wall.dataset.edge; if (edge) crumble(p.g, edge);
  /* Who stands where: Sveta on the left with room around, the others share the rest */
  const from = edge === "left" ? 34 : 24, others = ["rade", "toma", "vida", "spasa", "bojan"], fits = Math.max(0, Math.min(5, Math.floor((W - from - 60) / 26))), gap = Math.min(wall.dataset.size === "whole" ? 84 : 40, (W - from - 62) / Math.max(1, fits));
  spots = [["sveta", from], ...others.slice(0, fits).map((who, i) => [who, from + 34 + gap * i + gap / 2])]; at0 = null;
}
let at0 = null;

const soft = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3, between = (a, b, p) => a + (b - a) * p;
const note = (p, x, y, c) => { p.thing(x - 6, y - 4, 12, 9, "#f6e6c8"); p.rect(x - 5, y - 3, 10, 2, c); p.rect(x - 3, y + 1, 6, 1, "#d6bf98"); };
const spark = (p, x, y, age) => { if (age < 0 || age > 0.5) return; for (let i = 0; i < 8; i++) { const r = 5 + age * 26; p.rect(x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r, i % 2 ? 1 : 2, i % 2 ? 1 : 2, "#ffe08a"); } };
/* Where a note hangs, in this world's pixels. One that's scrolled out of sight is pinned at the edge of the board */
function spotOf(key) {
  const el = board.querySelector(`[data-key="${CSS.escape(key)}"]`); if (!el) return null;
  const r = el.getBoundingClientRect(), b = board.getBoundingClientRect(), o = crew.getBoundingClientRect(), y = Math.max(b.top + 10, Math.min(b.bottom - 10, r.top + Math.min(r.height / 2, 30)));
  return { x: (Math.max(b.left, Math.min(b.right, r.left + r.width / 2)) - o.left) / times, y: (y - o.top) / times, w: r.width / times };
}
function step(ms) {
  requestAnimationFrame(step);
  /* Twelve pictures a second is what this world moves at, and it leaves the computer alone */
  if (document.hidden || ms - before < 80 || !spots.length || !wall.getClientRects().length) return; before = ms;
  const now = view(); if (!now) return;
  const g = crew.getContext("2d"), p = pen(g), t = calm.matches ? 0 : ms / 1000, stand = H - 9; g.clearRect(0, 0, W, H);
  events = events.filter((e) => ms / 1000 - e.at < 2.6); const e = calm.matches ? null : events.at(-1), age = e ? ms / 1000 - e.at : 9, one = e && e.keys.length === 1 && age < 1.15 ? spotOf(e.keys[0]) : null;
  spots.slice(1).forEach(([who, x], i) => {
    /* Now and then somebody walks a few steps with a note */
    const turn = (t + i * 9) % 45, out = turn < 1.6 ? turn / 1.6 : turn < 5 ? 1 : turn < 6.6 ? (6.6 - turn) / 1.6 : 0, walks = out > 0 && out < 1, dx = out * (i % 2 ? -9 : 9);
    const pic = pose(who, walks ? "rest" : doing(who, now.mode === "read" ? "work" : e && age > 0.9 && (e.keys.length > 1 || i === e.keys[0].length % 5) ? "talk" : (t + i * 5) % 23 < 2.5 ? "sip" : "rest", t), i % 2 ? out <= 0 : out > 0);
    g.drawImage(pic, Math.round(x + dx - pic.width / 2), Math.round(stand - (i % 2) * 7 - pic.height - (walks && Math.floor(t * 8) % 2 ? 1 : 0)));
  });
  /* He floats up to the place, pins the note and comes down again */
  const home = [spots[0][1], stand], goal = one ? [one.x - Math.min(18, one.w / 2 + 4) , one.y + 22] : home; at0 ??= home; if (!calm.matches) at0 = at0.map((v, i) => v + (goal[i] - v) * 0.36); else at0 = home;
  const [sx, sy] = at0, high = sy < stand - 8;
  if (high) for (let i = 0; i < 4; i++) p.rect(sx - 6 + i * 4, sy + 1 + (Math.floor(t * 9 + i * 1.7) % 4) * 2, 2, 2, i % 2 ? "#ffe08a" : "#f0a63c");
  const pic = pose("sveta", doing("sveta", high || now.mode === "read" ? "work" : now.mode === "help" ? "talk" : (t % 31) > 28 ? "sip" : "rest", t), false); g.drawImage(pic, Math.round(sx - pic.width / 2), Math.round(sy - pic.height - (Math.floor(t * 1.4) % 2)));
  if (one) note(p, sx + 9, sy - pic.height + 2, pinOf(e.pin)); if (e && e.keys.length === 1 && age > 1) { const s = spotOf(e.keys[0]); if (s) spark(p, s.x, s.y, age - 1.05); }
  /* Many at once: he throws them, and each one flies to its place */
  if (e && e.keys.length > 1) e.keys.slice(0, 14).forEach((key, i) => { const f = (age - i * 0.06) / 0.7, s = f > 0 && f < 1.4 ? spotOf(key) : null; if (!s) return; if (f < 1) note(p, between(sx + 8, s.x, soft(f)), between(sy - 20, s.y, soft(f)) - Math.sin(soft(f) * Math.PI) * 24, pinOf(i)); else spark(p, s.x, s.y, (f - 1) * 0.7); });
  if (now.mode === "think") for (let i = 0; i < 3; i++) p.rect(sx - 7 + i * 5, sy - 38 - (Math.floor(t * 4) % 3 === i ? 2 : 0), 3, 3, "#f6e6c8");
  if (now.mode === "hear") for (let i = 0; i < 3; i++) if ((Math.floor(t * 5) + i) % 3) { const r = 5 + i * 5; p.rect(sx + 9 + i * 4, sy - 20 - r / 2, 1, r, "#fff1a8"); }
}

/** Something was put on the wall. keys: the notes it's about (data-key), pin: which color, words: what Sveta says. The notes appear when he's there */
export function happen({ keys = [], pin = 0 }, words = "") {
  if (words) tellIt(words); if (!keys.length || calm.matches || !wall?.getClientRects().length) return;
  events = [{ keys, pin, at: performance.now() / 1000 }]; const some = new Set(keys);
  keys.forEach((key, i) => { const el = board.querySelector(`[data-key="${CSS.escape(key)}"]`); if (el) el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: some.size > 1 ? 700 + Math.min(i, 13) * 60 : 1050 }); });
}
export function tellIt(words, stays = false) { if (!said) return; said.textContent = words; said.classList.toggle("on", !!words); clearTimeout(quiet); if (words && !stays) quiet = setTimeout(() => said.classList.remove("on"), 3400); }
/** look() is what's true now: { mode }. mode: ask, help, think, hear, read, over */
export function openRoom(box, look) {
  wall = box; view = look; [board, paint, crew, said] = [".board", ".paint", ".crew", ".says"].map((s) => $(s, box));
  new ResizeObserver(paintRoom).observe(box); new ResizeObserver(paintRoom).observe(board); requestAnimationFrame(step);
}
export const repaint = () => { if (wall) paintRoom(); };
