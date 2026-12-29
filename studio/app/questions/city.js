/* The board and the crew that lives around it. Where they are comes from scenes.js: another place for every step of the plan.
   Three layers: far away and the ground, the board on its posts, and whoever walks in front. Twelve pictures a second. It has a clock of its own,
   so it can be paused where it is: then what's decided is there at once, and nothing moves */
import { $, calm, store } from "../dom.js"; import { FRAMES } from "../crew.js"; import { CAST } from "./cast.js"; import { act, any, go, grain, K, pen, SCENES, span } from "./scenes.js";
const cast = { ...CAST, bojan: FRAMES.bojan }, PINS = ["#2f8f80", "#e2743f", "#8b55c9", "#3d7bd9", "#d9a13a", "#c94f7c"]; export const pinOf = (i) => PINS[((i % 6) + 6) % 6];
let wall, stand, board, paint, crew, talk, px = 2.5, W = 0, H = 0, layers = null, mask, drawn = "", places = {}, jobs = {}, view = () => ({}), scene = {}, place = SCENES.idea, before = 0, now = 20, leaving = null, stale = true;
/* Whoever asked their computer for less movement starts with a still picture. A press on Play or Pause is remembered and wins */
let still = store("scene still") ?? calm.matches;
const sheet = (draw) => { const c = document.createElement("canvas"); c.width = W; c.height = H; draw(pen(c.getContext("2d"))); return c; };
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }, real = () => performance.now() / 1000;

/* ---- the place and the board in it */
const postsOf = (x, w) => [x + 26, x + w - 62];
function boardOn(r, s) {
  const { bx, by, bw, bh, foot, square } = s; for (const x of postsOf(bx, bw)) { r(x + 9, square + 6, 12, 3, s.shade); r.box(x, foot + 2, 9, square + 7 - foot, "#8f5c31"); r(x + 1, foot + 3, 2, square + 5 - foot, "#b57b45"); r(x - 2, square + 5, 13, 5, K); r(x - 1, square + 6, 11, 3, "#6e6380"); }
  r.box(bx - 6, by - 6, bw + 12, bh + 12, "#8f5c31"); r(bx - 5, by - 5, bw + 10, 1, "#b57b45"); r(bx - 5, foot + 4, bw + 10, 1, "#643d1e"); r(bx - 2, by - 2, bw + 4, bh + 4, "#4e2d15"); r(bx, by, bw, bh, "#cba06b");
  for (let i = 0; i < (bw * bh) / 130; i++) { const a = bx + ((i * i * 13 + i * 47) % bw), b = by + ((i * i * 7 + i * 29) % bh); r(a, b, i % 5 ? 1 : 2, 1, i % 3 ? "#bd915b" : "#d9b583"); }
  for (const f of [0.2, 0.5, 0.8]) { const x = Math.round(bx + bw * f); r(x - 1, by - 13, 3, 8, K); r(x, by - 12, 1, 7, "#8d7ba6"); r.box(x - 6, by - 17, 13, 5, "#2f8f80"); r(x - 4, by - 12, 9, 1, "#fff1a8"); }
}
function paintAll() {
  const w0 = wall.getBoundingClientRect(); if (!w0.width) return; px = innerHeight < 780 ? 2 : devicePixelRatio >= 2 ? 2.5 : 3; document.documentElement.style.setProperty("--bit", px + "px"); W = Math.ceil(w0.width / px); H = Math.ceil(w0.height / px);
  const q = stand.getBoundingClientRect(), look = view(), size = [W, H, q.left, q.top, q.width, q.height, px].join(), where = look.scene + (look.n ?? ""), key = [size, where, look.level].join(); if (key === drawn) return; const moved = scene.where !== where, first = !drawn, resized = scene.size !== size; drawn = key;
  if (resized) for (const c of [paint, crew]) { c.width = W; c.height = H; c.style.width = W * px + "px"; c.style.height = H * px + "px"; }
  /* The old picture falls apart in small squares, from the left to the right, and the new one is behind it */
  leaving = !first && moved && !resized && !still && layers ? { at: now, from: 0, was: Object.assign(document.createElement("canvas"), { width: W, height: H }) } : resized ? null : leaving; if (leaving?.at === now) leaving.was.getContext("2d").drawImage(paint, 0, 0);
  scene = { ...look, where, size }; place = SCENES[look.scene]; const bx = Math.round((q.left - w0.left) / px), by = Math.round((q.top - w0.top) / px), bw = Math.round(q.width / px), bh = Math.round(q.height / px), foot = by + bh, base = foot + 20, square = base + 15;
  places = { W, H, bx, by, bw, bh, foot, base, square, back: square + 22, front: H - 9, cactus: 48, shade: place.shade, n: look.n ?? 0, level: look.level ?? 0 }; Object.assign(places, place.spots(places));
  const same = layers && !resized && !moved; layers = { back: same ? layers.back : sheet((r) => place.back(r, places)), ground: same ? layers.ground : sheet((r) => place.ground(r, places)), things: sheet((r) => { boardOn(r, places); place.props(r, places); }) };
  if (resized) mask = sheet((r) => { for (let a = 0; a < 26; a += 2) for (let b = 0; b < H; b += 2) if (grain(a >> 1, b >> 1) * 0.58 + noise(a >> 2, b >> 2) * 0.42 > ((a + 1) / 26) ** 1.1) r(a, b, 2, 2, "#000"); });
  jobs = place.jobs(places); stale = true; if (!actors.length) cue(); else for (const a of actors) { a.x = Math.min(a.x, W - 12); a.y = Math.max(places.back, Math.min(places.front, a.y)); if ((moved || resized) && !a.meet) { a.todo = []; a.note = a.fx = null; } } if (still) settle();
}
const tiles = []; const tile = (k) => (tiles[k] ??= (() => { const c = document.createElement("canvas"); c.width = c.height = 16; const r = pen(c.getContext("2d")); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (grain(x, y) * 16 < k) r(x * 2, y * 2, 2, 2, "#000"); return c; })());
function fallApart(g) { const k = (now - leaving.at) / 0.95; if (k >= 1) return void (leaving = null); const c = leaving.was.getContext("2d"); c.globalCompositeOperation = "destination-out"; for (let x = 0; x < W; x += 16) { const here = Math.max(0, Math.min(16, Math.ceil((k * 1.7 - (x / W) * 0.7) * 16))); if (here) { c.fillStyle = c.createPattern(tile(here), "repeat"); c.fillRect(x, 0, 16, H); } } g.drawImage(leaving.was, 0, 0); }

/* ---- the cactus, in a pot, from the side. It sways, and its flower opens when something is decided */
let bloom = 0;
function cactus(r, t) {
  const x = places.cactus, y = places.front, lean = Math.round(Math.sin(t * 1.3) * 1.1), arm = Math.round(Math.sin(t * 2.1 + 1)), top = y - 42;
  r(x - 12, y - 1, 30, 2, places.shade);
  const parts = (d, c) => { const e = d * 2; r.blob(x - 5 - d + lean, top - d, 11 + e, 16 + e, c); r.blob(x - 5 - d, top + 13 - d, 11 + e, 18 + e, c); r.blob(x - 14 - d, top + 14 - d, 11 + e, 6 + e, c); r.blob(x - 14 - d + (arm > 0 ? 0 : 0), top + 5 - d - arm, 6 + e, 15 + arm + e, c); r.blob(x + 4 - d, top + 10 - d, 11 + e, 6 + e, c); r.blob(x + 10 - d, top - d + arm, 6 + e, 16 - arm + e, c); };
  parts(1, K); parts(0, "#3f9a5a"); r(x - 3 + lean, top + 1, 2, 14, "#6cc47c"); r(x - 3, top + 15, 2, 14, "#6cc47c"); r(x + 3 + lean, top + 2, 2, 13, "#2c7547"); r(x + 3, top + 15, 2, 14, "#2c7547"); r(x - 13, top + 6 - arm, 1, 12 + arm, "#6cc47c"); r(x - 10, top + 7 - arm, 1, 8 + arm, "#2c7547"); r(x + 11, top + 1 + arm, 1, 12 - arm, "#6cc47c"); r(x + 14, top + 2 + arm, 1, 10 - arm, "#2c7547");
  for (let i = 0; i < 7; i++) { const l = i < 4 ? lean : 0; r(x + l, top + 2 + i * 4, 1, 1, "#fff1c8"); if (i % 2) { r(x - 6 + l, top + 3 + i * 4, 1, 1, "#fff1c8"); r(x + 6 + l, top + 1 + i * 4, 1, 1, "#fff1c8"); } } r(x - 15, top + 10 - arm, 1, 1, "#fff1c8"); r(x + 16, top + 6 + arm, 1, 1, "#fff1c8");
  const open = Math.max(0, bloom - now) > 0 ? 2 : 1, fx = x + lean, fy = top - 2; r(fx - 1 - open, fy - 2, 3 + open * 2, 3, "#ff7fae"); r(fx - 1, fy - 2 - open, 3, 3 + open * 2, "#ff7fae"); r(fx - open, fy - 1, 1 + open * 2, 1, "#ffb3cf"); r(fx, fy - 1, 1, 1, "#ffd76a"); r(x + 12, top - 3 + arm, 3, 3, "#ff9cc0"); r(x + 13, top - 2 + arm, 1, 1, "#ffd76a");
  r.box(x - 10, y - 13, 21, 5, "#d9774a"); r(x - 9, y - 12, 19, 1, "#f09a6a"); r(x - 8, y - 9, 17, 9, K); r(x - 7, y - 9, 15, 8, "#c0623a"); r(x - 6, y - 8, 2, 6, "#e08858"); r(x + 5, y - 9, 2, 8, "#97492b"); for (let i = -5; i < 7; i += 4) { r(x + i, y - 5, 2, 1, "#f6e6c8"); r(x + i + 2, y - 6, 2, 1, "#f6e6c8"); }
  /* A bird comes by, sits on it for a while and flies on */
  const b = t % 34, sits = b > 4 && b < 15, goes = b < 4 ? 1 - b / 4 : (b - 15) / 4; if (b < 19) { const bx = sits ? x - 11 : x - 11 + (b < 4 ? 1 : 1) * goes * 170, by = (sits ? top + 1 - arm : top + 1 - goes * 60), flap = !sits && Math.floor(t * 9) % 2; r(bx - 3, by - 5, 7, 4, K); r(bx - 2, by - 4, 5, 2, "#5cb6e8"); r(bx + (Math.floor(t * 1.3) % 3 || !sits ? -4 : 3), by - 4, 2, 1, "#ffb23e"); r(bx - 1, by - 4, 1, 1, K); if (!sits) r(bx - 1, by - (flap ? 9 : 2), 3, 4, "#8fd0f2"); }
}function cat(r, t) { const b = t % 41, x = b < 9 ? W - 6 - b * 13 : b < 26 ? W - 123 : W - 123 + (b - 26) * 15, y = places.front + 5, walks = b < 9 || b > 26, f = Math.floor(t * 7) % 2; if (x > W + 10) return; if (walks) { const d = b < 9 ? -1 : 1; r(x - 6, y - 7, 12, 5, K); r(x - 5 + (f ? 1 : 0), y - 3, 2, 3, K); r(x + 3 - (f ? 1 : 0), y - 3, 2, 3, K); r(x + d * 7 - 3, y - 11, 6, 6, K); r(x + d * 7 - 3, y - 13, 2, 2, K); r(x + d * 7 + 1, y - 13, 2, 2, K); r(x + d * 7 + d, y - 9, 1, 1, "#ffd76a"); r(x - d * 8 - 1, y - 12 + f, 2, 7, K); } else { r(x - 4, y - 8, 8, 8, K); r(x - 4, y - 13, 7, 6, K); r(x - 4, y - 15, 2, 2, K); r(x + 1, y - 15, 2, 2, K); if (t % 4 > 0.3) { r(x - 2, y - 11, 1, 1, "#ffd76a"); r(x + 1, y - 11, 1, 1, "#ffd76a"); } r(x + 4, y - 2 - (Math.floor(t * 2) % 2), 5, 2, K); } }

/* ---- the crew */
const kept = new Map();
function pose(who, name, flip, leg = 0) {
  const key = who + name + flip + leg; if (kept.has(key)) return kept.get(key); const c0 = cast[who], one = c0[name] ?? c0.rest, rows = typeof one === "string" ? one.split(" ") : one, c = document.createElement("canvas"), g = c.getContext("2d"), n = rows.length, wide = rows[0].length; c.width = wide; c.height = n;
  rows.forEach((row, y) => [...row].forEach((ink, x) => { if (!c0.ink[ink]) return; const up = leg && y > n - 6 && (leg === 1 ? x < wide / 2 : x >= wide / 2) ? 1 : 0; if (up && y === n - 5) return; g.fillStyle = c0.ink[ink]; g.fillRect(flip ? wide - 1 - x : x, y - up, 1, 1); })); kept.set(key, c); return c;
}
let actors = [], meeting = null, nextMeet = 22, script = [], turn = 0, flying = [], events = [], own = null, sveta = null;
const lane = () => span(places.back + 2, places.front - 2);
/* The first thing each of them does here says where they stand when nothing moves */
const cue = () => { actors = Object.keys(jobs).map((who) => ({ who, x: 0, y: 0, flip: false, todo: [], note: null, as: "rest" })); sveta = { x: 82, y: places.back + 16, hx: 82, hy: places.back + 16, next: now + 6 }; settle(); };
function settle() { for (const a of actors) { const todo = jobs[a.who][0], to = todo.find((s) => s.go).go, does = todo.find((s) => s.as); a.x = Math.max(38, Math.min(W - 12, to[0])); a.y = to[1]; a.as = does.as === "work" ? "work" : "rest"; a.todo = []; a.fx = a.note = null; a.meet = false; } meeting = null; flying = []; sveta.x = sveta.hx; sveta.y = sveta.hy = places.back + 16; }
const CARRY = ["#2f8f80", "#e2743f", "#3d7bd9", "#c94f7c"];
function live(a, dt) {
  if (a.meet) return; let s = a.todo[0]; if (!s) { a.todo = (scene.mode === "write" ? [{ take: 1 }, go(span(60, W - 40), places.back + 2), act("talk", 0.6), { fling: 1 }, go(span(50, W - 30), lane())] : any(place.jobs(places)[a.who])).map((one) => ({ ...one })); s = a.todo[0]; }
  if (s.go) { const fast = scene.mode === "write" ? 58 : scene.mode === "work" ? 44 : 30, to = [Math.max(38, Math.min(W - 12, s.go[0])), s.go[1]], dx = to[0] - a.x, dy = to[1] - a.y, d = Math.hypot(dx, dy); a.as = "walk"; if (Math.abs(dx) > 2) a.flip = dx > 0; if (d < fast * dt) { [a.x, a.y] = to; a.todo.shift(); } else { a.x += (dx / d) * fast * dt; a.y += (dy / d) * fast * dt; } return; }
  if (s.take) a.note = any(CARRY); if (s.give) a.note = null; if (s.fling) { flying.push({ x: a.x, y: a.y - 26, tx: span(places.bx + 20, places.bx + places.bw - 20), ty: places.foot - span(10, 70), c: a.note ?? CARRY[0], at: now }); a.note = null; } if (s.take || s.give || s.fling) return void a.todo.shift();
  a.as = s.as; s.t = (s.t ?? 0) + dt; a.fx = s.fx; a.fxAt = s.at; if (s.at && Math.abs(s.at[0] - a.x) > 3) a.flip = s.at[0] > a.x; if (s.t >= s.s) { a.todo.shift(); a.fx = null; }
}
/* Two of them meet and talk. What they say comes from what's going on in the plan */
function meet() {
  if (meeting) {
    const m = meeting, [a, b] = m.who; if (m.phase === "walk") { let there = 0; const v = 42 / 12; for (const [one, tx] of [[a, m.x - 12 * m.side], [b, m.x + 12 * m.side]]) { const d = Math.hypot(tx - one.x, m.y - one.y); if (d < v) { one.as = "rest"; one.flip = m.x > one.x; there++; } else { one.as = "walk"; one.flip = tx > one.x; one.x += ((tx - one.x) / d) * v; one.y += ((m.y - one.y) / d) * v; } } if (there === 2) { m.phase = "talk"; m.at = now; m.i = 0; } return; }
    const line = m.lines[m.i], s = Math.max(1.9, 0.9 + line[1].length * 0.05); for (const one of m.who) one.as = one.who === line[0] ? "talk" : "rest"; if (now - m.at > s) { m.i++; m.at = now; if (m.i >= m.lines.length) { for (const one of m.who) { one.meet = false; one.todo = []; } if (a.note) a.note = null; meeting = null; nextMeet = now + span(2.5, 5); } } return;
  }
  if (now < nextMeet || !script.length || scene.mode === "write") return; const lines = script[turn++ % script.length], who = [...new Set(lines.map((l) => l[0]))].map((n) => actors.find((a) => a.who === n)); if (who.length < 2 || who.some((a) => !a)) return; for (const a of who) { a.meet = true; a.fx = null; } /* They go where there's room */ const free = [[0.36, 5], [0.49, 3], [0.62, 6], [0.76, 4]].map(([x, up]) => [W * x, places.front - up]).sort((p, q) => crowd(q, who) - crowd(p, who))[0]; meeting = { who, lines, phase: "walk", at: now, x: free[0], y: free[1], side: who[0].x < who[1].x ? 1 : -1 }; }
const crowd = ([x, y], not) => Math.min(...actors.filter((a) => !not.includes(a)).map((a) => Math.hypot(a.x - x, (a.y - y) * 2))) + Math.random() * 30;
/* Nobody stands in somebody else */
function apart() { const all = [...actors, sveta]; for (const a of actors) { if (a.meet || a.as === "walk") continue; for (const b of all) if (b !== a && Math.abs(a.x - b.x) < 17 && Math.abs(a.y - b.y) < 9) a.x = Math.max(40, Math.min(W - 14, a.x + (a.x < b.x || (a.x === b.x && a.who < b.who) ? -0.9 : 0.9))); } }
function drawOne(r, a, t) {
  const moving = a.as === "walk", step = Math.floor(t * 8 + a.x) % 2, slow = a.who.length * 1.7, name = moving ? "rest" : a.as === "work" ? (Math.floor(t * 5 + slow) % 2 ? "work" : "work2") : a.as === "talk" ? (Math.floor(t * 5) % 2 ? "talk" : "talk2") : a.as === "sip" ? (Math.floor(t * 0.8) % 2 ? "sip" : "mid") : (t + slow) % 4.6 < 0.16 ? "blink" : "rest", p = pose(a.who, name, a.flip, moving ? 1 + step : 0), x = Math.round(a.x - p.width / 2), y = Math.round(a.y - p.height - (moving && step ? 1 : 0));
  r(a.x - 8, a.y - 1, 17, 2, places.shade); r.g.drawImage(p, x, y); if (a.note) paper(r, a.x + (a.flip ? 9 : -9), y + 10, a.note);
  const f = a.fx, k = (t * 2 + slow) % 1; if (f === "spark" && a.as === "work" && k < 0.4) for (let i = 0; i < 5; i++) r(a.fxAt[0] + (i - 2) * (2 + k * 9), a.fxAt[1] - k * 16 + Math.abs(i - 2) * 2, 1, 1, i % 2 ? "#ffe08a" : "#ffb23e"); if (f === "bolt" && k < 0.3) { r(a.fxAt[0] - 8, a.fxAt[1] - 6, 3, 1, "#8fe0ff"); r(a.fxAt[0] + 7, a.fxAt[1] - 3, 3, 1, "#8fe0ff"); r(a.fxAt[0] + 5, a.fxAt[1] - 9, 1, 3, "#fff"); } if (f === "look" || f === "tick" || f === "ouch") sign(r, a.x, y - 3, f);
}
const paper = (r, x, y, c) => { r.box(x - 6, y - 4, 12, 9, "#f6e6c8"); r(x - 5, y - 3, 10, 2, c); r(x - 3, y + 1, 6, 1, "#d6bf98"); };
function sign(r, x, y, what) { x = Math.round(x); y = Math.round(y); r(x - 6, y - 12, 13, 11, K); r(x - 5, y - 11, 11, 9, "#fffaf0"); r(x - 1, y - 2, 3, 2, "#fffaf0"); r(x, y, 1, 1, "#fffaf0"); if (what === "tick") { for (const [a, b] of [[-3, -7], [-2, -6], [-1, -5], [0, -6], [1, -7], [2, -8]]) r(x + a, y + b, 2, 2, "#1f8f5f"); } else if (what === "ouch") { r(x, y - 10, 2, 5, "#d4541f"); r(x, y - 4, 2, 1, "#d4541f"); } else { r(x - 3, y - 10, 5, 5, "#3d7bd9"); r(x - 2, y - 9, 3, 3, "#fffaf0"); r(x + 2, y - 5, 2, 2, "#3d7bd9"); } }
const spark = (r, x, y, age) => { if (age < 0 || age > 0.5) return; for (let i = 0; i < 8; i++) { const d = 5 + age * 26; r(x + Math.cos(i * 0.785) * d, y + Math.sin(i * 0.785) * d, i % 2 ? 1 : 2, i % 2 ? 1 : 2, "#ffe08a"); } };
function spotOf(key) { const el = stand.querySelector(`[data-key="${CSS.escape(key)}"]`); if (!el) return null; const q = el.getBoundingClientRect(), b = board.getBoundingClientRect(), o = crew.getBoundingClientRect(), y = Math.max(b.top + 10, Math.min(b.bottom - 10, q.top + Math.min(q.height / 2, 30))); return { x: (q.left + Math.min(q.width / 2, 220) - o.left) / px, y: (y - o.top) / px, w: q.width / px }; }

/* What one of them says is real text over the picture, so it's sharp and in the page's letters */
function speak(who, words, r) {
  if (!words) return void (talk.hidden = true); if (talk.dataset.now !== who.who + words) { talk.dataset.now = who.who + words; talk.textContent = words; } talk.hidden = false;
  const w = talk.offsetWidth, h = talk.offsetHeight, x = Math.max(px * 30, Math.min(W * px - w - 8, who.x * px - w / 2)), y = Math.max((places.foot + 7) * px, (who.y - who.tall) * px - h - px * 4); talk.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; r(who.x - 2, who.y - who.tall - 4, 5, 2, "#fffaf0"); r(who.x - 1, who.y - who.tall - 2, 3, 1, "#fffaf0"); r(who.x, who.y - who.tall - 1, 1, 1, "#fffaf0");
}
function step(ms) {
  setTimeout(() => requestAnimationFrame(step), still ? 120 : 68); if (document.hidden) return; const dt = Math.min(0.2, (ms - before) / 1000); before = ms; paintAll(); if (!layers) return; if (own && real() > own.until) { own = null; stale = true; }
  if (still) { if (!stale) return; } else now += dt; stale = false; const t = now, g = paint.getContext("2d"), r = pen(g);
  g.drawImage(layers.back, 0, 0); place.air?.(r, t, places); place.over?.(r, t, places); g.drawImage(layers.ground, 0, 0); g.save(); g.beginPath(); g.rect(0, places.foot + 6, W, H); g.clip(); place.road?.(r, t, places); g.restore(); g.drawImage(layers.things, 0, 0); place.live?.(r, t, places); if (leaving) fallApart(g);
  g.globalCompositeOperation = "destination-out"; g.drawImage(mask, 0, 0); g.globalCompositeOperation = "source-over";
  const c = crew.getContext("2d"), f = pen(c), mode = scene.mode; c.clearRect(0, 0, W, H); if (!still) { meet(); for (const a of actors) live(a, dt); apart(); }
  const order = [...actors.map((a) => [a.y, () => drawOne(f, a, t)]), [places.front, () => cactus(f, t)], [places.front + 5, () => cat(f, t)]].sort((a, b) => a[0] - b[0]); for (const [, draw] of order) draw();
  /* Sveta floats a little above the ground, and up to the board when there's something to pin */
  events = events.filter((e) => now - e.at < 2.8); const e = still ? null : events.at(-1), age = e ? now - e.at : 9, one = e && e.keys.length === 1 && age < 1.2 ? spotOf(e.keys[0]) : null; if (!still && now > sveta.next && !one) { sveta.next = now + span(5, 9); sveta.hx = any([78, W * 0.43, W * 0.72]); }
  const goal = one ? [one.x - Math.min(18, one.w / 2 + 4), one.y + 22] : [sveta.hx, sveta.hy], quick = one || sveta.y < places.square - 6 ? 0.36 : 0.06; if (!still) { sveta.x += (goal[0] - sveta.x) * quick; sveta.y += (goal[1] - sveta.y) * quick; } const high = sveta.y < places.square - 4, p = pose("sveta", high || mode === "write" ? (Math.floor(t * 6) % 2 ? "work" : "work2") : own ? (Math.floor(t * 5) % 2 ? "talk" : "talk2") : t % 4.4 < 0.16 ? "blink" : "rest", false), up = 4 + Math.round(Math.sin(t * 2) * 1.4); if (!high) f(sveta.x - 6, sveta.y - 1, 13, 2, places.shade); for (let i = 0; i < 3; i++) f(sveta.x - 5 + i * 4, sveta.y - up + 1 + (Math.floor(t * 9 + i * 1.7) % 3), 2, 2, i % 2 ? "#ffe08a" : "#f0a63c"); c.drawImage(p, Math.round(sveta.x - p.width / 2), Math.round(sveta.y - p.height - up));
  if (one) paper(f, sveta.x + 9, sveta.y - p.height - up + 2, pinOf(e.pin)); if (e && e.keys.length === 1) { const s = spotOf(e.keys[0]); if (s) spark(f, s.x, s.y, age - 1.05); } if (e && e.keys.length > 1) e.keys.slice(0, 14).forEach((key, i) => { const k = (age - i * 0.08) / 0.7, s = k > 0 && k < 1.4 ? spotOf(key) : null; if (!s) return; const q = 1 - (1 - Math.min(1, k)) ** 3; if (k < 1) paper(f, sveta.x + 8 + (s.x - sveta.x - 8) * q, sveta.y - 24 + (s.y - sveta.y + 24) * q - Math.sin(q * Math.PI) * 24, pinOf(i)); else spark(f, s.x, s.y, (k - 1) * 0.7); });
  flying = flying.filter((n) => now - n.at < 0.9); for (const n of flying) { const q = (now - n.at) / 0.9; paper(f, n.x + (n.tx - n.x) * q, n.y + (n.ty - n.y) * q - Math.sin(q * Math.PI) * 14, n.c); }
  if (own) speak({ who: "sveta", x: Math.max(60, sveta.x), y: high ? places.square + 40 : sveta.y, tall: 38 }, own.words, f); else if (!still && meeting?.phase === "talk") { const [n, words] = meeting.lines[meeting.i] ?? [], a = actors.find((q) => q.who === n); if (a) speak({ who: n, x: a.x, y: a.y, tall: pose(n, "rest", false).height + 1 }, words, f); else speak(null, ""); } else speak(null, "");
}
/** Something is put on the board. keys: what it's about (data-key), words: what Sveta says about it */
export function happen({ keys = [], pin = 0 }, words = "") { bloom = now + 2.4; stale = true; if (words) tell(words); if (!keys.length || still) return; events = [{ keys, pin, at: now }]; keys.forEach((key, i) => stand.querySelector(`[data-key="${CSS.escape(key)}"]`)?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: keys.length > 1 ? 700 + i * 80 : 1050 })); }
export const tell = (words, s = 3.6) => { own = words ? { words, until: real() + s } : null; stale = true; };
/** What the crew talks about now: a list of conversations, each a list of [who, words] */
export const about = (list) => { if (list === script) return; script = list; if (meeting) { for (const a of meeting.who) { a.meet = false; a.todo = []; } meeting = null; } turn = 0; nextMeet = Math.min(nextMeet, now + 1.5); };
export const isStill = () => still;
/** Pause and Play. It stops where it is and goes on from there */
export function pause(on) { still = on; store("scene still", on); if (on) { for (const e of stand.querySelectorAll("[data-key]")) e.getAnimations().forEach((one) => one.finish()); events = []; flying = []; leaving = null; } document.documentElement.toggleAttribute("data-still", on); stale = true; }
export function openCity(box, look) { wall = box; view = look; [stand, board, paint, crew, talk] = [".stand", ".board", ".paint", ".crew", ".talk"].map((s) => $(s, box)); document.documentElement.toggleAttribute("data-still", still); new ResizeObserver(paintAll).observe(box); new ResizeObserver(paintAll).observe(stand); requestAnimationFrame(step); }
