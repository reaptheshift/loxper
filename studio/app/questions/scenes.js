/* Where the board stands. Every step of the plan has a place of its own, with its own sky, ground, things, traffic and work for the crew.
   back: far away. ground: from the street down. props: what stands there. air, road, live: what moves over the houses, on the street and in front.
   s: { W, H, bx, by, bw, bh, foot, base, square, back, front, n, level } in the picture's own pixels */
export const K = "#16121f";
export const pen = (g) => { const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }; return Object.assign(r, { g, box(x, y, w, h, c) { r(x, y, w, h, K); r(x + 1, y + 1, w - 2, h - 2, c); }, blob(x, y, w, h, c) { r(x + 1, y, w - 2, h, c); r(x, y + 1, w, h - 2, c); }, line(x, y, a, b, c, w = 1) { const n = Math.max(Math.abs(a - x), Math.abs(b - y), 1); for (let i = 0; i <= n; i++) r(x + ((a - x) * i) / n, y + ((b - y) * i) / n, w, w, c); }, disc(x, y, d, c) { for (let j = -d; j <= d; j++) { const w = Math.floor(Math.sqrt(d * d + d - j * j)); r(x - w, y + j, w * 2 + 1, 1, c); } } }); };
const chance = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
export const grain = (x, y) => BAYER[(y & 7) * 8 + (x & 7)] / 64, noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const any = (a) => a[Math.floor(Math.random() * a.length)], span = (a, b) => a + Math.random() * (b - a), go = (x, y) => ({ go: [x, y] }), act = (as, s, more) => ({ as, s, ...more });
const lane = (s) => span(s.back + 2, s.front - 2), wander = (s) => [go(span(84, s.W - 40), lane(s)), act("rest", span(1, 3))], TAKE = { take: 1 }, GIVE = { give: 1 };

/* ---- what several places share */
const sky = (r, s, colors, deep = s.base) => { const n = colors.length - 1; for (let y = 0; y < deep; y++) { const v = (y / deep) ** 0.8 * n, i = Math.floor(v); r(0, y, s.W, 1, colors[Math.min(n, i)]); if (i < n) for (let x = 0; x < s.W; x++) if (v - i > grain(x, y)) r(x, y, 1, 1, colors[i + 1]); } };
const glow = (r, cx, cy, rx, ry, c, power = 0.75) => { cx = Math.round(cx); cy = Math.round(cy); for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) { const d = (x / rx) ** 2 + (y / ry) ** 2; if (d < 1 && (1 - d) * power > grain(cx + x + 64, cy + y + 64)) r(cx + x, cy + y, 1, 1, c); } };
const stars = (r, s, many, seed) => { const n = chance(seed); for (let i = 0; i < many; i++) r(n() * s.W, n() * s.by * 2.4, 1, 1, n() > 0.6 ? "#fff1d6" : "#a98cc9"); };
const moon = (r, x, y) => { r.disc(x, y, 8, "#ffd995"); r.disc(x - 1, y - 1, 6, "#fff0cb"); for (const [a, b, w] of [[-4, -3, 3], [1, 2, 4], [-3, 4, 2], [3, -4, 2]]) r(x + a, y + b, w, 2, "#f0c98a"); };
const far = (r, s, c, seed = 77) => { const n = chance(seed); for (let x = -6, i = 0; x < s.W; i++) { const w = 18 + n() * 20; r(x, s.by - 4 + n() * 26, w, s.H, c); if (i % 3 === 0) r(x + w / 2, s.by - 12, 1, 20, c); x += w; } };
const clouds = (r, t, s, tones) => { for (const [i, y, w, v] of [[0, 9, 34, 1.6], [1, 19, 22, 2.6], [2, 4, 16, 1.1]]) { const x = ((t * v + y * 23) % (s.W + 60)) - 50; r.blob(x, y, w, 4, tones[i]); r.blob(x + 6, y - 3, w * 0.45, 5, tones[i]); } };
const birds = (r, t, s, c) => { for (let i = 0; i < 3; i++) { const x = ((t * 11 + i * 9 + (i === 2 ? 5 : 0)) % (s.W + 160)) - 40, y = 8 + i * 4 + Math.sin(t * 0.7 + i) * 3, up = Math.floor(t * 5 + i) % 2; r(x - 3, y - (up ? 1 : 0), 2, 1, c); r(x - 1, y, 3, 1, c); r(x + 2, y - (up ? 1 : 0), 2, 1, c); } };
const paving = (r, s, [a, b, c], seam, wide = 26) => { r(0, s.square, s.W, s.H - s.square, seam); for (let y = s.square, row = 0; y < s.H; y += 9 + row, row++) for (let x = (row % 2) * (-wide / 2); x < s.W; x += wide + row * 2) { const v = noise(x, row); r(x, y, wide - 1 + row * 2, 8 + row, v > 0.7 ? a : v < 0.2 ? b : c); } };
const rails = (r, s, bed, rail, tie) => { r(0, s.base, s.W, 15, bed); r(0, s.base + 6, s.W, 1, rail); r(0, s.base + 11, s.W, 1, rail); for (let x = 0; x < s.W; x += 7) r(x, s.base + 7, 2, 4, tie); };
/* A house of the city. light: [a lit window, its sill, a dark one] */
function house(r, s, x, w, top, c, dark, seed, shop, light = ["#ffd27a", "#e0a052", "#2c1c49"], lit = null) {
  const n = chance(seed), roof = Math.floor(n() * 4), base = s.base; r(x, top, w, base - top, dark); r(x + 1, top + 1, w - 2, base - top - 1, c); r(x + w - 4, top + 1, 3, base - top - 1, dark);
  if (roof === 0) { r(x + 3, top - 5, w - 12, 5, dark); r(x + 6, top - 11, 1, 6, dark); } else if (roof === 1) for (let i = 0; i < w / 2; i += 2) r(x + i, top - 1 - i / 2, w - i * 2, 1, dark); else if (roof === 2) { r(x + w / 2 - 6, top - 9, 11, 7, dark); r(x + w / 2 - 5, top - 2, 1, 2, dark); r(x + w / 2 + 3, top - 2, 1, 2, dark); r(x + w / 2 - 6, top - 10, 11, 1, c); } else { r(x + w - 9, top - 6, 5, 6, dark); r(x + 4, top - 3, 7, 3, dark); }
  for (let y = top + 6; y < base - (shop ? 26 : 8); y += 10) for (let a = x + 4; a < x + w - 8; a += 8) { const on = n(); r(a, y, 4, 6, on > 0.52 ? light[0] : light[2]); if (on > 0.52) r(a, y + 3, 4, 1, light[1]); if (on > 0.42) lit?.push([a, y, on]); }
  if (shop) { r(x + 2, base - 20, w - 6, 20, "#241538"); r(x + 4, base - 13, w - 18, 10, "#ffd98a"); for (let i = 0; i < 3; i++) r(x + 6 + i * 7, base - 8, 3, 5, ["#b8567a", "#5c8fb0", "#8b55c9"][i]); r(x + w - 12, base - 14, 6, 14, "#5b3488"); r(x + w - 8, base - 7, 1, 2, "#ffd98a"); for (let i = 0; i < w - 4; i += 4) { r(x + 1 + i, base - 21, 4, 6, (i / 4) % 2 ? "#f6e6c8" : shop); r(x + 2 + i, base - 15, 2, 1, (i / 4) % 2 ? "#f6e6c8" : shop); } }
}
const row = (s, draw) => { const m = chance(4242); for (let x = 14, i = 0; x < s.W; i++) { const w = 26 + Math.round(m() * 12), side = x + w < s.bx + 6 || x > s.bx + s.bw - 6; draw(x, w, Math.round((side ? s.by + 14 : s.by - 10) + m() * 26), i); x += w; } };
const AWNINGS = ["#c94f7c", "#2f8f80", "#d9a13a", "#3d7bd9"];
const wheel = (r, x, y) => { r.blob(x, y, 7, 7, K); r(x + 2, y + 2, 3, 3, "#8d7ba6"); };
function bike(r, x, y, t, coat, back) { const f = Math.floor(t * 8) % 2; for (const o of [0, 11]) { r.blob(x + o, y, 7, 7, K); r.blob(x + o + 1, y + 1, 5, 5, "#33254a"); r(x + o + 3 - f, y + 3 - f, 1 + f * 2, 1 + f * 2, "#8d7ba6"); } r(x + 4, y - 1, 9, 1, "#ffd76a"); r(x + 5, y - 9, 5, 8, coat); r(x + 6, y - 14, 4, 5, "#e8b48c"); r(x + 5, y - 15, 6, 2, "#e2443f"); r(x + 7, y - 1, 2, 4 + f, "#2c1c49"); if (back) { r.box(x - 6, y - 12, 11, 13, "#fffaf0"); r(x - 4, y - 10, 7, 5, back); r(x - 4, y - 3, 5, 1, "#8b7a68"); } }
/* Every turn seconds something passes, once from the left and once from the right */
const pass = (t, s, turn, takes, long) => { const k = (t % turn) / takes; if (k > 1) return null; const left = Math.floor(t / turn) % 2; return { x: Math.round(left ? s.W + 10 - k * (s.W + long + 20) : k * (s.W + long + 20) - long - 10), left }; };

/* ---- 1. The idea: a hill above the city at night, a fire and a telescope */
const pine = (r, x, base, h, c, light) => { r(x - 1, base - 6, 3, 6, K); for (let i = 0; i < h - 4; i++) { const w = 2 + (i / h) * 15 + (i % 11) * 0.7; r(x - w / 2, base - h + i, w, 1, c); if (i % 11 > 7) r(x - w / 2, base - h + i, w * 0.3, 1, light); } };
const idea = {
  shade: "#211a3c", spots: (s) => ({ fire: Math.round(s.W * 0.42), scope: Math.round(s.W * 0.64), tent: s.W - 56 }),
  back(r, s) {
    sky(r, s, ["#120d29", "#1b133a", "#281b50", "#3d2768", "#5c3a7e", "#8d558b"]); stars(r, s, 120, 31); const n = chance(9);
    for (let i = 0; i < 420; i++) { const k = n(), off = (n() - 0.5) * (n() + 0.3) * 34; r(k * s.W, s.by * 1.5 - k * s.by * 1.7 + off, 1, 1, ["#46306f", "#5d4288", "#8069a8", "#cbb8ea"][Math.floor(n() * 3.3)]); }
    const x = s.W - 30, y = 14; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) if (a * a + b * b < 70 && (a - 4) ** 2 + (b + 2) ** 2 > 52) r(x + a, y + b, 1, 1, "#fff0cb");
    const m = chance(55); for (let a = 0; a < s.W; ) { const w = 7 + m() * 10, h = 5 + m() * 13; r(a, s.base - h, w, h, "#2a1a49"); for (let q = s.base - h + 2; q < s.base - 1; q += 3) for (let p = a + 1; p < a + w - 2; p += 3) if (m() > 0.55) r(p, q, 1, 1, "#ffd27a"); a += w + (m() > 0.8 ? 3 : 0); }
    pine(r, 24, s.base + 6, s.bh * 0.62, "#171532", "#252351"); pine(r, 38, s.base + 8, s.bh * 0.42, "#1d1b3e", "#2f2d62"); pine(r, s.W - 6, s.base + 6, s.bh * 0.72, "#171532", "#252351"); pine(r, s.W - 20, s.base + 8, s.bh * 0.3, "#1d1b3e", "#2f2d62");
  },
  ground(r, s) {
    for (let x = 0; x < s.W; x++) { const up = Math.round(Math.sin(x / 31) * 2 + Math.sin(x / 11)); r(x, s.base + 2 + up, 1, s.H, "#2f3a58"); r(x, s.base + 2 + up, 1, 1, "#4d6a74"); r(x, s.square + 2 + up, 1, s.H, "#363061"); }
    for (let i = 0; i < 520; i++) { const x = noise(i, 1) * s.W, y = s.square + 4 + noise(i, 2) * (s.H - s.square), v = noise(i, 3); if (v < 0.42) r(x, y, 5 + v * 14, 1, "#302a57"); else if (v < 0.86) { r(x, y - 2, 1, 3, "#4c7a6e"); r(x + 2, y - 1, 1, 2, "#3f6563"); } else { r(x, y - 2, 1, 3, "#4c7a6e"); r(x - 1, y - 4, 3, 2, v > 0.95 ? "#ffd76a" : v > 0.9 ? "#e98bb4" : "#a98cf0"); } }
    for (let i = 0; i < 260; i++) { const x = noise(i, 7) * s.W, y = s.base + 5 + noise(i, 8) * 11; r(x, y, 1, 2, i % 3 ? "#45616c" : "#263049"); }
    glow(r, s.fire, s.square + 23, 70, 24, "#7a4660", 0.8); glow(r, s.fire, s.square + 23, 40, 13, "#b0664f", 0.85); glow(r, s.tent + 20, s.square + 25, 34, 9, "#5e4470", 0.7);
    for (let x = 6; x < s.W; x += 17) { r.box(x, s.base - 3, 4, 17, "#6a4a5e"); } for (const y of [1, 7]) { r(0, s.base + y - 1, s.W, 4, K); r(0, s.base + y, s.W, 2, "#8a6272"); }
  },
  props(r, s) {
    const y = s.square + 25, f = s.fire; for (let i = 0; i < 7; i++) r.box(f - 14 + i * 4, y - 1 + (i % 2), 5, 4, i % 2 ? "#6e6380" : "#8d7ba6"); r.line(f - 8, y - 1, f + 7, y - 5, "#7a4a26", 2); r.line(f - 7, y - 5, f + 8, y - 1, "#5b3520", 2);
    r(f - 48, y + 3, 26, 2, "#211a3c"); r.box(f - 48, y - 5, 25, 8, "#8f5c31"); r(f - 47, y - 4, 23, 2, "#b57b45"); r.box(f - 26, y - 5, 6, 8, "#d9a066"); r(f - 24, y - 2, 2, 2, "#8f5c31");
    const x = s.scope; r(x - 9, y + 1, 22, 2, "#211a3c"); for (const [a, c] of [[-8, "#7a4a26"], [2, "#5b3520"], [11, "#7a4a26"]]) r.line(x + 2, y - 19, x + a, y, c, 2); for (const [d, c] of [[1, K], [0, "#d9a13a"]]) for (let i = 0; i < 22; i++) { const w = i > 15 ? 7 : i > 6 ? 5 : 3; r(x - 7 + i - d, y - 18 - i * 0.62 - w / 2 - d, 1 + d * 2, w + d * 2, i === 15 || i === 6 ? "#fff1a8" : c); } r(x + 15, y - 31, 1, 6, "#8fe0ff"); r.box(x - 1, y - 21, 5, 4, "#57486f");
    const a = s.tent; r(a - 2, y + 2, 46, 2, "#211a3c"); for (let i = 0; i < 35; i++) { const w = i * 0.62; r(a + 21 - w - 1, y - 33 + i, w * 2 + 3, 1, K); r(a + 21 - w, y - 33 + i, w, 1, "#e2743f"); r(a + 21, y - 33 + i, w + 1, 1, "#b9532c"); if (i > 11) { const q = (i - 11) * 0.34; r(a + 20 - q, y - 33 + i, q * 2 + 1, 1, "#ffd98a"); if (i > 20) r(a + 20 - q * 0.4, y - 33 + i, q * 0.8 + 1, 1, "#e0a052"); } } r(a + 20, y - 37, 2, 5, K); r.line(a - 6, y + 2, a + 3, y - 10, "#8d7ba6");
  },
  air(r, t, s) { const n = chance(31); for (let i = 0; i < 26; i++) { const x = n() * s.W, y = n() * s.by * 1.4; if (Math.sin(t * (1 + n() * 2) + i) > 0.72) { r(x - 1, y, 3, 1, "#cbb8ea"); r(x, y - 1, 1, 3, "#cbb8ea"); r(x, y, 1, 1, "#fff"); } } const k = (t % 11) / 0.9; if (k < 1) { const side = Math.floor(t / 11) % 3, x = s.W * (0.35 + side * 0.22) + k * 70, y = 3 + k * 22; for (let i = 0; i < 16; i++) r(x - i * 2, y - i * 0.62, 2, 1, i < 3 ? "#fff" : i < 9 ? "#cbb8ea" : "#5d4288"); } },
  road(r, t, s) { /* An owl on the fence. It looks around and blinks */ const x = Math.round(s.W * 0.27), y = s.base - 3, side = [0, 0, 1, 0, -1][Math.floor(t / 2.3) % 5]; r(x - 5, y - 12, 11, 12, K); r(x - 4, y - 11, 9, 10, "#8a6272"); r(x - 3, y - 5, 7, 4, "#cba27a"); r(x - 4, y - 14, 2, 3, K); r(x + 3, y - 14, 2, 3, K); for (const o of [-3, 1]) { r(x + o + side, y - 10, 3, 3, "#ffe08a"); if (t % 3.7 > 0.18) r(x + o + 1 + side, y - 9, 1, 1, K); else r(x + o + side, y - 10, 3, 2, "#8a6272"); } r(x + side, y - 7, 1, 2, "#d9a13a"); },
  live(r, t, s) {
    const x = s.fire, y = s.square + 21, rows = [1, 1, 3, 3, 5, 5, 7, 9, 9, 9, 7]; for (const [grow, cut, c] of [[1.15, 0, "#d4482a"], [0.75, 3, "#ffa23a"], [0.4, 6, "#fff1a8"]]) rows.forEach((w, i) => { if (i < cut) return; const sway = Math.sin(t * 9 + i * 0.8) * (1 - i / 11) * 2.6, jump = Math.sin(t * 13) * (i < 4 ? 1 : 0); r(x - (w * grow) / 2 + sway, y - 13 + i * 1.3 + jump, Math.max(1, w * grow), 2, c); });
    for (let i = 0; i < 6; i++) { const k = (t * 0.45 + i / 6) % 1; r(x + Math.sin(k * 7 + i * 2) * 7, y - 12 - k * 34, 1, 1, k < 0.5 ? "#ffd76a" : "#d9774a"); } for (let i = 0; i < 9; i++) { const a = s.W * noise(i, 4) + Math.sin(t * 0.5 + i) * 16, b = s.square + 4 + noise(i, 5) * 56 + Math.sin(t * 0.8 + i * 2) * 7; if (Math.sin(t * 1.9 + i * 1.3) > 0) { r(a, b, 1, 1, "#eaff9a"); if (Math.sin(t * 1.9 + i * 1.3) > 0.7) { r(a - 1, b, 3, 1, "#b6d977"); r(a, b, 1, 1, "#fff"); } } }
  },
  jobs: (s) => ({
    rade: [[go(s.fire - 19, s.back + 5), act("work", span(4, 7), { fx: "spark", at: [s.fire, s.square + 10] })], [go(s.tent - 8, s.back + 6), TAKE, go(s.fire - 19, s.back + 5), GIVE, act("work", 2)]],
    toma: [[go(s.scope - 14, s.back + 6), act("work", span(5, 9), { fx: "look" })], [go(s.scope - 14, s.back + 6), act("rest", 3), act("work", 4, { fx: "tick" })]],
    vida: [[go(s.fire + 20, s.back + 9), act("sip", 5)], [go(s.scope + 24, s.back + 4), act("work", 2), act("talk", 1.5, { fx: "look" })], wander(s)],
    spasa: [[go(s.tent - 2, s.back + 9), act("rest", 3), act("sip", 5)], [go(s.fire + 34, s.back + 3), act("rest", 5)], wander(s)],
    bojan: [[go(s.fire - 38, s.back + 12), act("work", span(5, 8))], [go(s.W * 0.55, s.front - 5), act("work", 4), act("rest", 2)]],
  }),
};

/* ---- 2. How it works: the city's square at dusk, with the tram and a coffee stand */
const DUSK = ["#33225c", "#472f74", "#61408a", "#80529a", "#a4649f", "#c97c9f"];
function kiosk(r, x, y, steam) {
  r(x + 2, y, 40, 2, "#42315a"); r.box(x, y - 34, 40, 35, "#2f6f7a"); r(x + 1, y - 14, 38, 14, "#25596a"); for (let i = 4; i < 38; i += 6) r(x + i, y - 13, 1, 12, "#1d4757"); r(x + 3, y - 27, 34, 12, "#2a1a3f"); r(x + 4, y - 26, 32, 10, "#ffcf7d"); r(x + 6, y - 22, 6, 6, "#8b3f52"); r(x + 7, y - 24, 4, 2, "#aab1ba"); for (let i = 0; i < 3; i++) { r(x + 17 + i * 6, y - 20, 4, 4, "#f6e6c8"); r(x + 17 + i * 6, y - 20, 4, 1, "#7a4a26"); } r.box(x - 2, y - 16, 44, 4, "#d9a13a");
  awning(r, x, y, "#e2743f"); r.box(x + 13, y - 50, 14, 11, "#f6e6c8"); r(x + 16, y - 47, 6, 5, "#7a4a26"); r(x + 22, y - 46, 2, 1, "#7a4a26"); r(x + 23, y - 45, 1, 2, "#7a4a26"); r(x + 22, y - 43, 2, 1, "#7a4a26");
}
const awning = (r, x, y, c0) => { for (let i = 0; i < 44; i += 6) { const c = (i / 6) % 2 ? "#f6e6c8" : c0; r(x - 2 + i, y - 38, Math.min(6, 44 - i), 9, c); r(x - 1 + i, y - 29, Math.min(4, 43 - i), 2, c); } r(x - 2, y - 39, 44, 1, K); r(x - 3, y - 38, 1, 9, K); r(x + 42, y - 38, 1, 9, K); };
const lamp = (r, x, s) => { const y = s.square + 13, top = s.foot + 7; r.box(x - 4, y - 3, 9, 5, "#3b2f52"); r.box(x - 1, top + 6, 3, y - top - 8, "#57486f"); r.box(x - 5, top, 11, 8, "#ffe08a"); r(x - 3, top + 2, 3, 3, "#fff8dc"); r(x - 6, top - 1, 13, 2, K); };
const workbench = (r, x, y) => { r(x - 2, y, 32, 2, "#42315a"); r.box(x, y - 9, 4, 10, "#7a4a26"); r.box(x + 24, y - 9, 4, 10, "#7a4a26"); r.box(x - 2, y - 13, 32, 5, "#b57b45"); r(x - 1, y - 12, 30, 1, "#d9a066"); r.box(x + 17, y - 18, 11, 6, "#c0432f"); r.box(x + 20, y - 20, 5, 3, "#aab1ba"); };
const rules = {
  shade: "#42315a", spots: (s) => ({ lamp: Math.round(s.W * 0.49), bench: Math.round(s.W * 0.315), stand: Math.round(s.W * 0.64), kiosk: s.W - 50 }),
  back(r, s) { s.lit = []; sky(r, s, DUSK); stars(r, s, 40, 77); moon(r, s.W - 32, 14); far(r, s, "#5a3b7d"); row(s, (x, w, top, i) => house(r, s, x, w, top, ["#6b4791", "#5b3c80", "#7a4f94"][i % 3], ["#4c3170", "#412a63", "#573870"][i % 3], 900 + i * 31, AWNINGS[i % 4], undefined, s.lit)); },
  ground(r, s) { rails(r, s, "#33254a", "#8d7ba6", "#291c3d"); paving(r, s, ["#624c79", "#523e67", "#5c4772"], "#59456f"); glow(r, s.lamp, s.square + 14, 46, 13, "#8a6a86"); glow(r, s.kiosk + 18, s.square + 24, 36, 10, "#8a6a86"); },
  props(r, s) { lamp(r, s.lamp, s); kiosk(r, s.kiosk, s.square + 20); workbench(r, s.bench, s.square + 21); const x = s.stand, y = s.square + 23; r(x - 4, y, 24, 2, "#42315a"); r.box(x + 6, y - 14, 4, 15, "#57486f"); r.box(x - 4, y - 31, 24, 18, "#f6e6c8"); r(x - 2, y - 29, 9, 6, "#5cb6e8"); r(x + 9, y - 29, 9, 3, "#c94f7c"); r(x + 9, y - 24, 9, 2, "#8b7a68"); r(x - 2, y - 21, 20, 2, "#d9a13a"); r(x - 2, y - 17, 14, 1, "#8b7a68"); },
  air(r, t, s) { clouds(r, t, s, ["#6d4a93", "#7d579f", "#5a3b7d"]); for (const [x, y, on] of s.lit) if (Math.floor(t / 7 + on * 40) % 5 === 0) r(x, y, 4, 6, on > 0.52 ? "#2c1c49" : "#ffd27a"); },
  road(r, t, s) {
    const a = pass(t, s, 19, 11, 90), y = s.base - 8; if (a) { for (const o of [0, 45]) { const x = a.x + o; r.box(x, y - 13, 43, 24, "#c94f7c"); r(x + 1, y - 12, 41, 3, "#f6e6c8"); r(x + 1, y + 6, 41, 2, "#8f3259"); for (let i = 0; i < 4; i++) { r(x + 4 + i * 10, y - 7, 7, 8, "#ffe3a0"); if ((i + o) % 3) { r(x + 6 + i * 10, y - 4, 3, 5, "#4c3170"); r(x + 6 + i * 10, y - 5, 3, 1, "#7a4a26"); } } r(x + 6, y + 10, 6, 3, K); r(x + 30, y + 10, 6, 3, K); } r(a.x + 43, y - 6, 2, 12, "#33254a"); r(a.x + (a.left ? -1 : 87), y + 3, 2, 3, "#fff1a8"); r(a.x + 40, y - 17, 6, 1, K); r(a.x + 42, y - 16, 1, 3, K); }
    const k = (t % 19) - 13.4; if (k > 0) bike(r, Math.round(Math.floor(t / 19) % 2 ? s.W - k * 70 : k * 70 - 16), s.base + 1, t, "#3d7bd9");
  },
  live(r, t, s) { for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; r(s.kiosk + 9 + Math.sin(k * 6 + i) * 2, s.square - 7 - k * 7, 2, 2, "#cbb8dd"); } },
  jobs: (s) => ({
    rade: [[go(s.bench + 8, s.back + 3), act("work", span(4, 8), { fx: "spark", at: [s.bench + 7, s.back - 15] })], [go(s.bench - 6, s.back + 8), act("work", 3), TAKE, go(s.lamp + span(-20, 20), s.back + 6), GIVE]],
    toma: [[go(s.lamp - 26, s.back + 4), act("work", span(3, 5), { fx: "look" })], [TAKE, go(s.stand - 14, s.back + 8), act("work", 3, { fx: "look" }), GIVE], [go(s.bench + 34, s.back + 6), act("work", 3, { fx: "tick" })]],
    vida: [[go(s.cactus + 22, s.front - 1), act("work", 1.6), act("talk", 1.2, { fx: "ouch" })], [go(s.kiosk - 6, s.back + 5), act("work", 3), act("sip", 3)], wander(s)],
    spasa: [[go(s.lamp + 12, s.back), act("work", span(3, 6), { fx: "bolt", at: [s.lamp, s.foot + 12] })], [go(s.kiosk + 14, s.back + 6), act("sip", 4)], wander(s)],
    bojan: [[go(s.stand + 30, s.back + 5), act("work", span(4, 7))], [go(s.stand - 12, s.front - 6), act("rest", 3)], wander(s)],
  }),
};

/* ---- 3. The plan: by the river at dawn. A press prints it, and the pages dry on a line */
const plan = {
  shade: "#4b3357", spots: (s) => ({ press: s.W - 58, desk: Math.round(s.W * 0.31), dry: Math.round(s.W * 0.49), dryTo: Math.round(s.W * 0.49) + 62, water: s.foot + 10 }),
  back(r, s) {
    sky(r, s, ["#35215c", "#553276", "#854c8b", "#b96c93", "#e59893", "#ffc6a0"], s.water + 2); stars(r, s, 14, 5); const top = 5, towers = [31, s.W - 13];
    for (const x of [towers[0] - 60, ...towers]) for (let k = 0; k <= 1; k += 0.004) { const wide = towers[1] - towers[0], a = x + k * wide, b = top + 3 + (1 - (2 * k - 1) ** 2) * s.bh * 0.55; r(a, b, 1, 1, "#e0a3a8"); if (Math.round(k * 250) % 6 === 0) r(a, b, 1, s.by + s.bh * 0.62 - b, "#a9668f"); }
    r(0, s.by + s.bh * 0.62, s.W, 6, "#4f2f6b"); r(0, s.by + s.bh * 0.62, s.W, 1, "#c98aa0"); for (const x of towers) { r(x - 5, top, 11, s.water - top + 4, "#4f2f6b"); r(x - 5, top, 3, s.water - top + 4, "#74488a"); r(x - 6, top - 2, 13, 4, "#74488a"); for (let y = top + 9; y < s.water - 10; y += 22) { r(x - 2, y, 5, 14, "#a4608e"); r(x - 1, y - 1, 3, 1, "#a4608e"); } }
    const m = chance(18); for (let x = 0; x < s.W; ) { const w = 9 + m() * 16; r(x, s.water - 3 - m() * 7, w, 20, "#7a4a86"); if (m() > 0.6) r(x + 3, s.water - 2, 1, 1, "#ffd27a"); x += w; } const x = Math.round(s.W * 0.58); r.disc(x, s.water, 9, "#ffdf9a"); r.disc(x, s.water, 6, "#fff4cf");
  },
  ground(r, s) {
    const w = s.water; r(0, w, s.W, s.square - w, "#6d4685"); for (let y = w; y < s.square; y++) for (let x = 0; x < s.W; x++) { const k = (y - w) / (s.square - w); if (k > grain(x, y) * 1.2) r(x, y, 1, 1, "#533771"); } for (let y = w; y < s.square - 4; y++) { const b = 10 - (y - w) * 0.2 + noise(y, 1) * 6; if ((y - w) % 3 !== 1) r(s.W * 0.58 - b / 2, y, b, 1, "#f0a08e"); }
    r(0, s.square - 3, s.W, 5, "#9a83ab"); r(0, s.square - 3, s.W, 1, "#c9b0cc"); r(0, s.square + 1, s.W, 1, "#5a3f62"); for (let x = 9; x < s.W; x += 24) r(x, s.square - 2, 1, 3, "#77618a"); r(0, s.square + 2, s.W, s.H, "#5c3f60");
    for (let y = s.square + 2, i = 0; y < s.H; y += 8 + i, i++) for (let x = -noise(i, 9) * 50; x < s.W; x += 62) { const v = noise(x, i); r(x, y, 61, 7 + i, v > 0.66 ? "#8a6180" : v < 0.3 ? "#775272" : "#80597a"); r(x + 1, y + 1, 59, 1, "#966c8a"); r(x + 2, y + 3, 1, 1, "#5c3f60"); r(x + 57, y + 3, 1, 1, "#5c3f60"); if (v > 0.4) r(x + 14 + v * 20, y + 4 + (i % 2), 12, 1, "#6d4a69"); }
    glow(r, s.W * 0.56, s.square + 10, 70, 9, "#c98a86", 0.5);
  },
  props(r, s) {
    for (const x of [96, s.W * 0.44, s.W - 96]) { r.box(x, s.square - 8, 7, 9, "#4b3357"); r(x - 1, s.square - 9, 9, 3, K); r(x, s.square - 8, 7, 1, "#8d7ba6"); } const y = s.square + 21, d = s.desk;
    r(d - 3, y, 40, 2, "#4b3357"); r.box(d, y - 11, 4, 12, "#7a4a26"); r.box(d + 28, y - 11, 4, 12, "#7a4a26"); r.box(d - 3, y - 15, 38, 5, "#b57b45"); r(d - 2, y - 14, 36, 1, "#d9a066"); r.box(d + 1, y - 23, 15, 9, "#2f8f80"); r(d + 3, y - 18, 11, 1, "#8fe0cf"); r(d + 3, y - 16, 11, 1, "#8fe0cf"); r(d + 3, y - 29, 11, 7, "#fffaf0"); r(d + 5, y - 27, 7, 1, "#8b7a68"); r(d + 5, y - 25, 5, 1, "#8b7a68"); for (let i = 0; i < 4; i++) r(d + 20 + (i % 2), y - 17 - i * 2, 11, 2, i % 2 ? "#e6d3ae" : "#fffaf0"); r(d + 20, y - 24, 11, 1, "#c94f7c");
    for (const [a, n] of [[s.dry - 16, 5], [s.dryTo + 12, 8]]) { r(a - 1, y + 2, 14, 2, "#4b3357"); r(a - 1, y + 2 - n * 2, 13, n * 2 + 1, K); for (let i = 0; i < n; i++) r(a + (i % 2), y + 1 - i * 2, 11, 2, i % 2 ? "#e6d3ae" : "#fffaf0"); r(a + 3, y + 3 - n * 2, 5, 1, "#8b55c9"); } for (const x of [s.dry, s.dryTo]) { r.box(x, s.foot + 9, 3, y - s.foot - 8, "#7a4a26"); r(x - 3, y, 9, 3, K); }
    const p = s.press; r(p - 2, y + 2, 50, 2, "#4b3357"); r.box(p, y - 20, 46, 22, "#5b4a9a"); r(p + 1, y - 19, 44, 2, "#8a78c8"); r.box(p + 4, y - 40, 38, 21, "#3f3373"); r.box(p + 6, y - 30, 34, 9, "#2a1a3f"); r.box(p + 31, y - 14, 11, 9, "#d9a13a"); r(p + 34, y - 11, 2, 2, "#c0432f"); r(p + 38, y - 11, 2, 2, "#2f8f80"); r(p + 5, y - 12, 20, 5, "#2a1a3f"); r.box(p - 9, y - 8, 14, 3, "#8d7ba6"); r(p + 15, y - 44, 14, 4, K); r(p + 16, y - 43, 12, 2, "#fffaf0");
  },
  air(r, t, s) { clouds(r, t, s, ["#a4608e", "#c47c98", "#74488a"]); birds(r, t, s, "#fff1d6"); },
  road(r, t, s) {
    for (let i = 0; i < 46; i++) { const y = s.water + 1 + noise(i, 2) * (s.square - s.water - 6), x = noise(i, 1) * s.W; if (Math.sin(t * 1.7 + i * 2.1) > 0.25) r(x + Math.sin(t * 0.6 + i) * 3, y, 3 + noise(i, 3) * 6, 1, i % 4 ? "#9a6a9f" : "#ffc6a0"); }
    const a = pass(t, s, 34, 25, 74); if (a) { const x = a.x, y = s.base + 4 + Math.round(Math.sin(t * 1.5)); r(x + 4, y + 7, 66, 1, "#c79ac0"); for (let i = 0; i < 9; i++) r(x + i * 0.8, y - 2 + i, 74 - i * 1.6, 1, i === 0 ? K : i < 3 ? "#f6e6c8" : i === 3 ? "#c94f7c" : "#3f2a5c"); r.box(x + (a.left ? 8 : 48), y - 13, 18, 12, "#f6e6c8"); for (let i = 0; i < 2; i++) r(x + (a.left ? 11 : 51) + i * 7, y - 10, 5, 5, "#5cb6e8"); r.box(x + (a.left ? 15 : 55), y - 17, 5, 5, "#c0432f"); for (let i = 0; i < 3; i++) r.box(x + (a.left ? 32 : 6) + i * 12, y - 7 - (i % 2) * 2, 11, 6 + (i % 2) * 2, "#e6d3ae"); for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; r(x + (a.left ? 17 : 57) + (a.left ? k : -k) * 14, y - 18 - k * 8, 3, 2, "#d7a9bd"); } }
    for (let i = 0; i < 3; i++) { const x = (((t * 4 + 60) % (s.W + 90)) - 20) - i * 11, y = s.base + 9 + (i % 2) * 2; r(x, y - 3, 7, 3, "#fffaf0"); r(x + 5, y - 6, 3, 4, i ? "#fffaf0" : "#2f8f80"); r(x + 8, y - 5, 2, 1, "#ffb23e"); r(x - 2, y, 11, 1, "#c79ac0"); }
  },
  live(r, t, s) {
    const top = s.foot + 13; for (let x = s.dry + 2; x < s.dryTo; x++) { const k = (x - s.dry) / (s.dryTo - s.dry); r(x, top + Math.sin(k * Math.PI) * 4, 1, 1, "#f6e6c8"); } for (let i = 0; i < 4; i++) { const k = (i + 0.7) / 4.4, x = s.dry + k * (s.dryTo - s.dry), y = top + Math.sin(k * Math.PI) * 4, sway = Math.sin(t * 1.9 + i * 0.9); for (let j = 0; j < 15; j++) { const o = Math.round((sway * j * j) / 90); r(x - 6 + o, y + j, 12, 1, K); r(x - 5 + o, y + j, 10, 1, j === 14 ? K : j < 4 && j > 1 ? ["#2f8f80", "#e2743f", "#3d7bd9", "#c94f7c"][i] : j > 5 && j % 2 && j < 13 ? "#cbb490" : "#fffaf0"); } r(x - 1, y - 1, 2, 3, "#d9774a"); }
    const p = s.press, y = s.square + 21, turn = Math.floor(t * 6) % 4; for (const [a, d] of [[14, 1], [24, 3], [34, 0]]) { r.disc(p + a, y - 26, 4, "#aab1ba"); const q = (turn + d) % 4; r(p + a - (q === 1 || q === 3 ? 3 : 0), y - 26 - (q === 1 || q === 3 ? 0 : 3), q === 1 || q === 3 ? 7 : 1, q === 1 || q === 3 ? 1 : 7, "#57486f"); } const out = (t * 0.6) % 1; r(p - 7 - out * 7, y - 11, 12, 3, "#fffaf0"); r(p - 5 - out * 7, y - 10, 7, 1, "#8b7a68"); r(p + 36, y - 11, 2, 2, Math.floor(t * 2) % 2 ? "#ff6a4a" : "#7a2a1c");
  },
  jobs: (s) => ({
    rade: [[go(s.press - 12, s.back + 7), act("work", span(3, 5)), TAKE, go(s.dry + span(10, 50), s.back + 2), act("work", 2), GIVE], [go(s.press + 14, s.back + 7), act("work", 5, { fx: "spark", at: [s.press + 24, s.square - 4] })]],
    toma: [[go(s.dry + 14, s.back + 2), act("work", span(3, 5), { fx: "look" }), go(s.dry + 44, s.back + 2), act("work", 3, { fx: "tick" })], [TAKE, go(s.desk + 40, s.back + 6), act("work", 4, { fx: "look" }), GIVE]],
    vida: [[go(s.desk + 6, s.back + 4), act("work", span(4, 7))], [TAKE, go(s.dry - 10, s.front - 8), act("talk", 1.4, { fx: "ouch" }), GIVE], wander(s)],
    spasa: [[go(s.press + 30, s.back + 8), act("work", span(4, 7), { fx: "bolt", at: [s.press + 34, s.square - 4] })], [go(s.W * 0.42, s.back + 1), act("sip", 5)], wander(s)],
    bojan: [[go(s.W * 0.42, s.back + 1), act("work", span(4, 7))], [go(s.dryTo + 20, s.front - 4), act("rest", 3)], wander(s)],
  }),
};

/* ---- 4. The design: the painters' street in the afternoon. Everything here has been painted by somebody */
const AFTERNOON = ["#5f43a0", "#7d59b6", "#a578c8", "#cf99cd", "#f0bcc4", "#ffdcb8"], PAINTS = ["#e2443f", "#ffb23e", "#2f8f80", "#3d7bd9", "#c94f7c", "#8b55c9"];
const splat = (r, x, y, c, i) => { r.blob(x - 5, y - 2, 11 + (i % 3) * 2, 5, c); r(x - 8 - (i % 4), y + 1, 2, 1, c); r(x + 9 + (i % 5), y - 2, 2, 1, c); r(x + 2, y + 4, 2, 1, c); r(x - 3, y - 4, 1, 1, c); };
const design = {
  shade: "#7d5f92", spots: (s) => ({ easel: Math.round(s.W * 0.56), pots: Math.round(s.W * 0.3), shop: s.W - 52 }),
  back(r, s) {
    sky(r, s, AFTERNOON); far(r, s, "#a578c0"); row(s, (x, w, top, i) => { const c = [["#e58a72", "#c06a5c"], ["#8f70d0", "#7055ac"], ["#efbb66", "#cf964a"], ["#62ada2", "#478a83"], ["#d9729c", "#b4557d"]][i % 5]; house(r, s, x, w, top, c[0], c[1], 900 + i * 31, null, ["#fff1d6", "#ffffff", "#5b4590"]); r(x + 2, s.base - 21, w - 6, 21, "#4b3578"); r(x + 1, s.base - 21, w - 4, 3, "#fff1d6"); for (let k = 0; k < 2; k++) { const a = x + 4 + k * 13; if (a + 11 > x + w - 4) break; r(a, s.base - 15, 11, 11, "#d9a13a"); r(a + 1, s.base - 14, 9, 9, PAINTS[(i * 2 + k) % 6]); r(a + 2 + k * 3, s.base - 12, 3, 3, "#fff1a8"); r(a + 1, s.base - 8, 9, 3, PAINTS[(i + k * 3 + 2) % 6]); } for (let y = top + 13; y < s.base - 30; y += 20) for (let a = x + 4; a < x + w - 8; a += 8) { r(a - 1, y, 6, 2, "#478a4f"); r(a + (y % 3), y - 1, 2, 1, "#ff9cc0"); } });
    for (const [y, dip] of [[4, 9], [1, 5]]) for (let x = 0; x < s.W; x++) { const k = (x % 96) / 96, b = y + Math.sin(k * Math.PI) * dip; r(x, b, 1, 1, "#4b3578"); if (dip > 6 && x % 11 === 4) for (let i = 0; i < 6; i++) r(x - 3 + i / 2, b + 1 + i, 7 - i, 1, PAINTS[Math.floor(x / 11) % 6]); }
  },
  ground(r, s) {
    r(0, s.base, s.W, 15, "#8d73a8"); r(0, s.base, s.W, 1, "#c3a6cb"); for (let x = 0; x < s.W; x += 9) for (let y = 2; y < 14; y += 4) r(x + (y % 8 ? 0 : 4), s.base + y, 8, 3, noise(x, y) > 0.5 ? "#957bb0" : "#866ca1");
    const from = Math.round(s.W * 0.33); PAINTS.concat(PAINTS).forEach((c, i) => { r(from + i * 9, s.base + 1, 6, 13, c); for (let k = 0; k < 5; k++) r(from + i * 9 + noise(i, k) * 6, s.base + 1 + noise(k, i) * 12, 2, 1, "#8d73a8"); });
    paving(r, s, ["#b99cc2", "#a98cb4", "#b194bb"], "#9d80aa", 30); for (let i = 0; i < 15; i++) splat(r, 30 + noise(i, 21) * (s.W - 60), s.square + 8 + noise(i, 22) * (s.H - s.square - 14), PAINTS[i % 6], i);
  },
  props(r, s) {
    const y = s.square + 23; s.pots0 = y; PAINTS.slice(0, 4).forEach((c, i) => { const x = s.pots + i * 13, b = y + (i % 2) * 3; r(x - 1, b + 1, 13, 2, "#7d5f92"); r.box(x, b - 9, 11, 11, "#d8d2e4"); r(x + 1, b - 8, 9, 3, c); r(x + 2 + i, b - 5, 2, 3 + (i % 3), c); r(x + 1, b - 1, 9, 1, "#aaa2bd"); r(x + 1, b - 12, 1, 3, "#57486f"); r(x + 9, b - 12, 1, 3, "#57486f"); r(x + 2, b - 13, 7, 1, "#57486f"); });
    const e = s.easel; r(e - 6, y + 4, 52, 2, "#7d5f92"); r.box(e - 1, s.foot + 8, 4, y - s.foot - 3, "#7a4a26"); r.box(e + 37, s.foot + 8, 4, y - s.foot - 3, "#7a4a26"); r.box(e - 5, s.foot + 11, 50, y - s.foot - 21, "#fffaf0"); r.box(e - 6, y - 10, 52, 4, "#b57b45");
    const g = s.shop; r(g - 2, y + 1, 48, 2, "#7d5f92"); r.box(g, y - 35, 40, 37, "#7055ac"); r(g + 1, y - 13, 38, 14, "#5b4590"); awning(r, g, y, "#e2443f"); for (const [a, b, w, h, c, d] of [[3, -27, 14, 13, "#3d7bd9", "#ffd76a"], [20, -25, 17, 11, "#c94f7c", "#fff1d6"], [6, -11, 11, 10, "#2f8f80", "#ff9cc0"], [22, -11, 12, 10, "#ffb23e", "#8b55c9"]]) { r.box(g + a, y + b, w, h, "#d9a13a"); r(g + a + 2, y + b + 2, w - 4, h - 4, c); r(g + a + 3, y + b + 3, 3, 3, d); r(g + a + 2, y + b + h - 4, w - 4, 2, d); }
  },
  air(r, t, s) { clouds(r, t, s, ["#e6c2e4", "#f6dcec", "#bd98d6"]); const x = ((t * 3.2 + s.W * 0.7) % (s.W + 90)) - 30, y = 5 + Math.sin(t * 0.5) * 3; r.disc(x, y + 6, 8, K); for (let i = -7; i <= 7; i++) { const h = Math.floor(Math.sqrt(56 - i * i)); r(x + i, y + 6 - h, 1, h * 2 + 1, ["#e2443f", "#fff1d6", "#ffb23e"][Math.floor((i + 7) / 3) % 3]); } r(x - 3, y + 14, 1, 4, K); r(x + 3, y + 14, 1, 4, K); r.box(x - 3, y + 18, 7, 5, "#8f5c31"); },
  road(r, t, s) { const a = pass(t, s, 15, 6, 26); if (a) bike(r, a.x + 8, s.base + 1, t, "#8b55c9", PAINTS[Math.floor(t / 15) % 6]); },
  live(r, t, s) {
    const x = s.easel - 3, top = s.foot + 13, w = 46, h = s.square + 23 - s.foot - 25, k = (t * 0.55) % 15, part = (at, long) => Math.max(0, Math.min(1, (k - at) / long)); r(x, top, w * part(0, 2), h * 0.55, "#8b55c9"); r(x, top + h * 0.55, w * part(1.6, 1.6), h * 0.45, "#2f8f80"); const sun = part(3, 1.2); if (sun > 0) r.disc(x + 34, top + 8, Math.round(sun * 5), "#ffd76a"); for (let i = 0; i < 4; i++) { const g = part(4.5 + i * 0.7, 0.8) * (6 + ((i * 5) % 8)); r(x + 4 + i * 7, top + h * 0.62 - g, 6, g, PAINTS[(i * 2 + 4) % 6]); if (g > 5) r(x + 6 + i * 7, top + h * 0.62 - g + 2, 2, 2, "#fff1a8"); } r(x + 3, top + h - 5, 26 * part(8, 1), 2, "#fff1d6");
    for (let i = 0; i < 3; i++) { const a = s.W * (0.3 + i * 0.22) + Math.sin(t * 0.6 + i * 2) * 26, b = s.square + 22 + i * 12 + Math.sin(t * 1.3 + i) * 9, f = Math.floor(t * 8 + i) % 2, c = ["#fff1a8", "#ff9cc0", "#8fd0f2"][i]; r(a, b, 1, 3, K); r(a - (f ? 3 : 1), b, f ? 3 : 1, 3, c); r(a + 1, b, f ? 3 : 1, 3, c); }
  },
  jobs: (s) => ({
    bojan: [[go(s.easel + 50, s.back + 6), act("work", span(5, 9)), go(s.easel - 10, s.back + 6), act("work", span(4, 7))], [go(s.easel + 20, s.front - 6), act("rest", 3)]],
    rade: [[go(s.pots + 16, s.back + 6), act("work", span(4, 7), { fx: "spark", at: [s.pots + 18, s.square + 11] })], [go(s.pots + 30, s.back + 9), TAKE, go(s.easel - 14, s.back + 8), GIVE, act("rest", 2)]],
    toma: [[go(s.easel + 8, s.front - 9), act("work", span(3, 5), { fx: "look" })], [go(s.shop - 8, s.back + 7), act("work", 4, { fx: "tick" })]],
    vida: [[TAKE, go(s.shop + 12, s.back + 8), GIVE, act("work", 3)], [go(s.pots - 8, s.front - 5), act("work", 2), act("talk", 1.3, { fx: "ouch" })], wander(s)],
    spasa: [[go(s.shop + 24, s.back + 6), act("sip", 4)], [go(s.pots + 52, s.back + 3), act("work", 4)], wander(s)],
  }),
};

/* ---- Needed from you: the station and its post office. Things come in here, and one of them only the owner can bring */
const needs = {
  shade: "#3b3560", spots: (s) => ({ post: s.W - 54, box: Math.round(s.W * 0.6), pile: Math.round(s.W * 0.31), cart: Math.round(s.W * 0.45) }),
  back(r, s) {
    sky(r, s, ["#272052", "#322b6a", "#3f3a82", "#504d98", "#6a64ac", "#8a7dbc"]); for (let x = -20; x < s.W; x += 40) { for (let i = 0; i <= 40; i++) { const y = 25 - Math.sin((i / 40) * Math.PI) * 17; r(x + i, y, 1, 2, "#1d1640"); } r.line(x, 25, x + 20, 8, "#2b2258"); r.line(x + 20, 8, x + 40, 25, "#2b2258"); r(x + 20, 8, 1, 17, "#2b2258"); } r(0, 25, s.W, 3, "#1d1640"); r(0, 28, s.W, 1, "#5a4f94");
    r(0, 29, s.W, s.base - 29, "#4a3f7c"); for (let y = 29; y < s.base; y += 5) for (let x = (y % 2) * 5; x < s.W; x += 11) if (noise(x, y) > 0.55) r(x, y, 10, 4, noise(y, x) > 0.5 ? "#514688" : "#443a73"); for (const x of [14, s.W - 34]) for (let y = 50; y < s.foot - 36; y += 62) { r(x, y, 26, 44, "#2a2254"); for (let j = 0; j < 40; j++) { const w = j < 11 ? Math.sqrt(121 - (11 - j) ** 2) : 11; r(x + 13 - w, y + 2 + j, w * 2, 1, j < 26 ? "#9fb0ea" : "#7f8bd0"); } r(x + 12, y + 2, 2, 40, "#2a2254"); r(x + 1, y + 20, 24, 2, "#2a2254"); r(x + 4, y + 8, 3, 9, "#dfe6ff"); }
    for (const x of [33, s.W - 9]) { r(x - 3, 28, 7, s.base - 28, "#211a48"); r(x - 3, 28, 2, s.base - 28, "#5a4f94"); r(x - 6, 28, 13, 4, "#211a48"); r(x - 5, s.base - 7, 11, 7, "#211a48"); }
    for (let x = 70; x < s.W; x += 52) { r(x, s.foot + 4, 30, 15, "#2a2254"); r(x + 1, s.foot + 5, 28, 13, ["#c94f7c", "#2f8f80", "#d9a13a", "#8b55c9"][Math.floor(x / 52) % 4]); r(x + 4, s.foot + 8, 12, 2, "#f6e6c8"); r(x + 4, s.foot + 12, 8, 1, "#f6e6c8"); r.disc(x + 22, s.foot + 11, 3, "#fff1a8"); }
  },
  ground(r, s) { r(0, s.base, s.W, 15, "#2c2547"); for (let i = 0; i < 260; i++) r(noise(i, 1) * s.W, s.base + noise(i, 2) * 14, 2, 1, i % 2 ? "#3c345c" : "#211b38"); rails(r, s, "rgba(0,0,0,0)", "#a9a2cf", "#4a3a4a"); r(0, s.square - 2, s.W, 3, "#1d1640"); r(0, s.square, s.W, s.H, "#544d7a"); r(0, s.square, s.W, 2, "#8d86b8"); for (let x = 0; x < s.W; x += 8) r(x, s.square + 4, 5, 3, "#ffd76a"); for (let y = s.square + 9, i = 0; y < s.H; y += 11 + i, i++) for (let x = (i % 2) * -10; x < s.W; x += 21 + i) { const v = noise(x, y); r(x, y, 20 + i, 10 + i, v > 0.65 ? "#625b8a" : v < 0.25 ? "#544d7a" : "#5b5482"); } glow(r, s.post + 20, s.square + 25, 38, 9, "#8a7a9c"); glow(r, s.W * 0.48, s.square + 20, 60, 11, "#6f6896", 0.6); },
  props(r, s) {
    const y = s.square + 22, x = s.post; r(x - 2, y, 46, 2, "#3b3560"); r.box(x, y - 34, 40, 35, "#d9a13a"); r(x + 1, y - 14, 38, 14, "#b57d28"); r(x + 3, y - 27, 34, 12, "#2a1a3f"); r(x + 4, y - 26, 32, 10, "#ffe3a0"); for (let i = 0; i < 4; i++) { r(x + 6 + i * 7, y - 25, 1, 3, "#57486f"); r.box(x + 5 + i * 7, y - 23, 4, 4, ["#e2443f", "#3d7bd9", "#2f8f80", "#8b55c9"][i]); r(x + 6 + i * 7, y - 19, 1, 3, "#7a4a26"); } r.box(x - 2, y - 16, 44, 4, "#f6e6c8"); awning(r, x, y, "#3d7bd9"); r.box(x + 11, y - 51, 18, 12, "#fffaf0"); r.line(x + 12, y - 50, x + 20, y - 44, "#57486f"); r.line(x + 28, y - 50, x + 20, y - 44, "#57486f");
    const b = s.box; r(b - 2, y + 1, 18, 2, "#3b3560"); r.box(b + 3, y - 8, 7, 9, "#57486f"); r.box(b, y - 27, 13, 20, "#c0432f"); r(b + 1, y - 26, 11, 2, "#e8705a"); r(b + 3, y - 21, 7, 2, K); r(b + 3, y - 16, 7, 5, "#f6e6c8"); r(b + 5, y - 14, 3, 1, "#8b7a68");
    const p = s.pile; r(p - 2, y + 1, 38, 2, "#3b3560"); for (const [a, h, w, q, c] of [[0, 0, 17, 12, "#c98f55"], [17, 0, 16, 10, "#b57b45"], [4, 12, 15, 9, "#d9a066"], [20, 10, 10, 8, "#c98f55"], [8, 21, 9, 7, "#b57b45"]]) { r.box(p + a, y - h - q + 1, w, q, c); r(p + a + w / 2 - 1, y - h - q + 2, 2, q - 2, "#f0d9a8"); r(p + a + 2, y - h - 3, 3, 1, "#7a4a26"); }
    const c = s.cart; r(c - 2, y + 2, 34, 2, "#3b3560"); r.box(c, y - 5, 30, 3, "#aab1ba"); wheel(r, c + 2, y - 4); wheel(r, c + 21, y - 4); r.box(c + 27, y - 24, 3, 21, "#aab1ba"); r.box(c + 2, y - 15, 15, 11, "#2f8f80"); r(c + 3, y - 11, 13, 1, "#1d5f56"); r(c + 7, y - 17, 5, 2, K); r.box(c + 5, y - 22, 12, 8, "#e2743f"); r(c + 9, y - 24, 4, 2, K);
    r(s.W - 62, 0, 1, 5, K); const m = s.W - 34; r(m - 1, 0, 3, 5, K); r.disc(m, 15, 11, K); r.disc(m, 15, 9, "#fffaf0"); for (let i = 0; i < 12; i++) r(m + Math.round(Math.sin((i / 6) * Math.PI) * 8), 15 - Math.round(Math.cos((i / 6) * Math.PI) * 8), 1, 1, i % 3 ? "#8b7a68" : K);
  },
  air(r, t, s) { for (let i = 0; i < 2; i++) { const k = (t * 0.09 + i * 0.5) % 1, x = -20 + k * (s.W + 40), y = 12 + Math.sin(k * 14 + i) * 6, up = Math.floor(t * 7) % 2; r(x - 3, y, 7, 2, "#cfd6f4"); r(x - 1, y - (up ? 3 : -2), 3, 3, "#aeb8e4"); } },
  road(r, t, s) {
    /* The train slows down, stands for a while and leaves */
    const k = t % 30, long = 330, stop = s.W * 0.5 - long * 0.5, x = Math.round(k < 6 ? stop + (1 - k / 6) ** 2 * (s.W + long) : k < 16 ? stop : stop - ((k - 16) / 6) ** 2 * (s.W + long)); if (k > 23) return; const y = s.foot + 7, h = s.base + 6 - y;
    for (let c = 0; c < 4; c++) { const a = x + c * 83; r.box(a, y, 81, h, c ? "#3d7bd9" : "#e2743f"); r(a + 1, y + 1, 79, 2, "#f6e6c8"); r(a + 1, y + h - 5, 79, 2, "#24488a"); for (let i = 0; i < 5; i++) { if (i === 2) { const open = k > 7 && k < 14.5 ? 4 : 0; r(a + 34, y + 4, 13, h - 5, "#1d2d5a"); r(a + 35 - open, y + 5, 5, h - 7, "#8fd0f2"); r(a + 41 + open, y + 5, 5, h - 7, "#8fd0f2"); if (open) r(a + 38, y + 5, 5, h - 7, "#ffe3a0"); continue; } r(a + 5 + i * 15, y + 5, 11, 8, "#ffe3a0"); if ((i + c) % 2) { r(a + 9 + i * 15, y + 8, 4, 5, "#4c3170"); r(a + 9 + i * 15, y + 6, 4, 3, "#c98a6a"); } } r(a + 9, y + h, 9, 4, K); r(a + 62, y + h, 9, 4, K); } r(x - 1, y + 12, 2, 3, "#fff8dc");
  },
  live(r, t, s) {
    /* The hour is the real one */
    const d = new Date(), m = s.W - 34, min = (d.getMinutes() / 30) * Math.PI, h = ((d.getHours() % 12) / 6) * Math.PI + min / 12; r.line(m, 15, m + Math.sin(h) * 4, 15 - Math.cos(h) * 4, K); r.line(m, 15, m + Math.sin(min) * 7, 15 - Math.cos(min) * 7, "#c0432f");
    for (let i = 0; i < 4; i++) { const x = s.W * 0.5 + i * 13 + Math.floor(t / 3 + i * 0.7) % 4 * 5, y = s.front + 3 + (i % 2) * 4, peck = Math.floor(t * 3 + i * 1.7) % 4 === 0; r(x - 3, y - 4, 6, 3, "#8d8fc0"); r(x + 2, y - (peck ? 3 : 7), 3, 3, "#6d70a8"); r(x + 5, y - (peck ? 1 : 6), 1, 1, "#ffb23e"); r(x - 1, y - 1, 1, 1, "#e2743f"); r(x + 1, y - 1, 1, 1, "#e2743f"); }
  },
  jobs: (s) => ({
    rade: [[go(s.pile + 38, s.back + 5), TAKE, act("work", 1.5), go(s.cart + 36, s.back + 7), GIVE, act("work", 2)], [go(s.pile + 12, s.back + 9), act("work", span(3, 6))]],
    toma: [[go(s.box - 9, s.back + 6), act("work", span(3, 5), { fx: "look" })], [go(s.pile + 24, s.back + 8), act("work", 4, { fx: "tick" })]],
    vida: [[go(s.cart + 10, s.back + 8), act("work", 2), act("talk", 1.3, { fx: "ouch" })], [go(s.box + 22, s.back + 5), act("rest", 4)], wander(s)],
    spasa: [[go(s.post + 10, s.back + 8), act("work", span(3, 5))], [TAKE, go(s.box - 8, s.back + 7), GIVE, act("rest", 2)], [go(s.post - 8, s.back + 5), act("sip", 4)]],
    bojan: [[go(s.W * 0.53, s.front - 8), act("work", span(4, 7))], wander(s)],
  }),
};

/* ---- 5. The milestones: a building site. With every one that's built the house is a floor higher and the day a bit older */
const DAY = [
  { sky: ["#3a2a68", "#5d3c84", "#985c97", "#cf899b", "#f2b6a2", "#ffd8b2"], far: "#7d4f8c", wall: ["#9a639c", "#865590"], cloud: ["#b6709a", "#d58f9f", "#7d4f8c"], tint: "#ffd9d2" },
  { sky: ["#6350b4", "#806cc8", "#a08cd8", "#c2aee4", "#e2cdec", "#f8e4e6"], far: "#a08acb", wall: ["#b49ad6", "#9c82c4"], cloud: ["#e2d4f2", "#f4ebfa", "#b9a6e0"], tint: "#f4eaff" },
  { sky: ["#5a62c8", "#7780d8", "#979ee6", "#b8baf0", "#d6d3f6", "#efe8fb"], far: "#9a96d8", wall: ["#b2abe4", "#9890d0"], cloud: ["#eceafc", "#ffffff", "#c4c6f2"], tint: "#ffffff" },
  { sky: AFTERNOON, far: "#a578c0", wall: ["#c08bc4", "#a470b0"], cloud: ["#e6c2e4", "#f6dcec", "#bd98d6"], tint: "#ffe6cf" },
  { sky: DUSK, far: "#5a3b7d", wall: ["#6b4791", "#573870"], cloud: ["#6d4a93", "#7d579f", "#5a3b7d"], tint: "#b9a0d2", dark: true },
  { sky: ["#140f2e", "#1e1542", "#2d1e58", "#432b70", "#633f86", "#8d558f"], far: "#33215a", wall: ["#4a3272", "#392560"], cloud: ["#2f2055", "#3b2965", "#251a48"], tint: "#8f7cc0", dark: true } ];
const WIDE = 74, TALL = 47;
/* The finished house, always drawn whole: how much of it is seen says how far it is */
function cinema(r, x, y, on) {
  r(x, y - 38, WIDE, 38, K); r(x + 1, y - 37, WIDE - 2, 36, "#c94f7c"); for (let j = 0; j < 36; j += 4) for (let i = (j % 8) / 2; i < WIDE - 6; i += 8) if (noise(i, j) > 0.45) r(x + 2 + i, y - 36 + j, 6, 3, noise(j, i) > 0.5 ? "#b8456f" : "#d65e8a"); r(x + 1, y - 4, WIDE - 2, 3, "#6e6380");
  r.box(x + 27, y - 17, 20, 17, "#3b2759"); for (const a of [29, 38]) { r(x + a, y - 15, 7, 14, on ? "#ffe3a0" : "#5cb6e8"); r(x + a + (a < 30 ? 5 : 1), y - 8, 1, 2, "#7a4a26"); } for (const a of [5, 53]) { r.box(x + a, y - 16, 16, 11, "#f6e6c8"); r(x + a + 2, y - 14, 12, 7, a < 9 ? "#2f8f80" : "#8b55c9"); r(x + a + 4, y - 12, 4, 4, "#ffd76a"); }
  r.box(x - 4, y - 25, WIDE + 8, 8, "#ffd76a"); r(x - 3, y - 24, WIDE + 6, 1, "#fff1a8"); for (let i = 0; i < 6; i++) r(x + 16 + i * 7, y - 22, 5, 3, "#3b2759");
  for (let i = 0; i < 4; i++) { const a = x + 5 + i * 18; r.box(a, y - 35, 11, 9, on ? "#ffe3a0" : "#5cb6e8"); r(a + 5, y - 34, 1, 7, K); } r.box(x - 2, y - 41, WIDE + 4, 5, "#f6e6c8"); for (let i = 0; i < 12; i++) { const w = WIDE - 26 - i * 0; if (i < 6) r(x + 13 + i * 3, y - 42 - i, w - i * 6, 1, i === 5 ? K : "#8b55c9"); }
}
const build = {
  shade: "#3d2c4e", spots: (s) => ({ house: Math.round(s.W * 0.35), bricks: Math.round(s.W * 0.67), mixer: s.W - 46 }),
  back(r, s) {
    const d = DAY[s.n]; sky(r, s, d.sky); if (d.dark) { stars(r, s, s.n === 5 ? 100 : 40, 77); moon(r, s.W - 38, 20); } else { const y = [27, 19, 12, 20][s.n], x = [54, 90, s.W * 0.45, s.W * 0.7][s.n]; r.disc(x, y, 8, "#ffe9a8"); r.disc(x, y, 6, "#fffbe4"); } far(r, s, d.far);
    row(s, (x, w, top, i) => house(r, s, x, w, top + 26, d.wall[i % 2], d.wall[1], 900 + i * 31, null, d.dark ? undefined : ["#fdf4ff", "#ffffff", d.far]));
    /* Scaffolding on the left, the crane on the right and over everything */
    for (let y = s.by + 40; y < s.base; y += 24) { r(18, y, 26, 3, K); r(18, y, 26, 2, "#d9a066"); r.line(19, y + 23, 42, y + 2, "#8d7ba6"); } for (const x of [19, 30, 41]) r(x, s.by + 26, 2, s.base, "#aab1ba"); const x = s.W - 15; for (const a of [x, x + 8]) r(a, 6, 2, s.base, "#e2a53a"); for (let y = 14; y < s.base; y += 9) { r.line(x + 1, y, x + 9, y + 9, "#b57d28"); r(x, y, 10, 1, "#e2a53a"); }
  },
  ground(r, s) {
    const d = DAY[s.n], g = r.g; r(0, s.foot + 8, s.W, 14, K); for (let x = 0, i = 0; x < s.W; x += 13, i++) { r(x, s.foot + 9, 12, 12, i % 6 === 2 ? "#ffd76a" : i % 6 === 5 ? "#c94f7c" : "#7f5bb0"); r(x, s.foot + 9, 12, 1, "#a883d6"); if (i % 6 === 2) { r.line(x + 3, s.foot + 18, x + 8, s.foot + 11, "#3b2759", 2); } } r(0, s.base, s.W, 15, "#7a5a6e"); r(0, s.base, s.W, 1, "#9a7888"); for (const y of [5, 10]) for (let x = 0; x < s.W; x += 6) r(x, s.base + y, 4, 2, "#654859");
    r(0, s.square, s.W, s.H, "#a07a86"); for (let i = 0; i < 420; i++) { const v = noise(i, 3), x = noise(i, 1) * s.W, y = s.square + noise(i, 2) * (s.H - s.square); r(x, y, 3 + v * 12, 1 + (v > 0.7), v > 0.55 ? "#92707e" : v > 0.2 ? "#ad8790" : "#c39c9c"); } for (let x = 60; x < s.W; x += 31) { r(x, s.H - 21, 30, 9, K); r(x, s.H - 20, 30, 7, "#c98f55"); r(x + 1, s.H - 19, 28, 1, "#dfae76"); r(x + 3, s.H - 17, 1, 1, "#7a4a26"); r(x + 26, s.H - 17, 1, 1, "#7a4a26"); }
    g.save(); g.globalCompositeOperation = "multiply"; r(0, s.foot + 8, s.W, s.H, d.tint); g.restore(); if (s.n === 5) { glow(r, s.house + WIDE / 2, s.square + 22, 84, 20, "#c98a86", 0.7); glow(r, s.house + WIDE / 2, s.square + 20, 50, 11, "#ffcf9a", 0.7); }
  },
  props(r, s) {
    const x = s.house, y = s.square + 20, g = r.g, h = Math.round((s.level / 5) * TALL), full = s.level >= 5; r(x - 6, y - 1, WIDE + 12, 4, K); r(x - 5, y, WIDE + 10, 2, "#aaa2bd");
    if (h) { g.save(); g.beginPath(); for (let i = -5; i < WIDE + 5; i += 5) g.rect(x + i, y - h - (full ? 9 : noise(i, 2) > 0.5 ? 2 : 0), 5, h + 9); g.clip(); cinema(r, x, y, DAY[s.n].dark); g.restore(); } else for (const a of [6, 26, 46, 66]) { r(x + a, y - 9, 2, 9, "#b57b45"); r(x + a - 1, y - 10, 4, 2, "#e2443f"); }
    if (!full) { const top = Math.max(s.foot + 9, y - h - 13); for (const a of [-7, 23, 50, WIDE + 5]) r(x + a, top, 2, y - top + 1, "#d8d2e4"); for (let q = y - 13; q > top; q -= 13) { r(x - 9, q, WIDE + 18, 3, K); r(x - 9, q, WIDE + 18, 2, "#d9a066"); } } else { r.box(x - 14, y - 8, 9, 9, "#2f6f7a"); r(x - 13, y - 13, 7, 5, "#478a4f"); r(x - 11, y - 15, 3, 2, "#ff9cc0"); r.box(x + WIDE + 5, y - 8, 9, 9, "#2f6f7a"); r(x + WIDE + 6, y - 13, 7, 5, "#478a4f"); r(x + WIDE + 8, y - 15, 3, 2, "#ff9cc0"); for (let i = 0; i < 9; i++) r(x + 27 - i * 0.7, y + 2 + i, 20 + i * 1.4, 1, i ? "#c0432f" : K); return kiosk(r, s.W - 50, s.square + 22); }
    const b = s.bricks, z = s.square + 23; r(b - 2, z + 1, 32, 2, "#3d2c4e"); for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j > 2 ? 2 : 0); i++) r.box(b + i * 7 + (j % 2) * 2, z - 4 - j * 5, 8, 6, (i + j) % 2 ? "#d65e8a" : "#b8456f");
    const m = s.mixer; r(m - 4, z + 2, 34, 2, "#3d2c4e"); r.line(m + 2, z, m + 12, z - 14, "#57486f", 2); r.line(m + 24, z, m + 14, z - 14, "#57486f", 2); r.box(m - 1, z - 2, 28, 4, "#57486f"); wheel(r, m + 19, z - 4); const c = s.W * 0.61; for (let i = 0; i < 10; i++) r(c + 4 - i * 0.42, z - 9 + i, 1 + i * 0.84, 1, i % 4 > 1 ? "#fffaf0" : "#e2743f"); r(c, z + 1, 10, 2, "#e2743f");
  },
  air(r, t, s) {
    const d = DAY[s.n]; clouds(r, t, s, d.cloud); if (!d.dark) birds(r, t, s, "#4b3578"); if (s.n < 5) return; /* All five are built */
    for (let i = 0; i < 5; i++) { const k = (t * 0.42 + i * 0.2) % 1, w = Math.floor(t * 0.42 + i * 0.2), x = 40 + noise(w, i) * (s.W - 60), y = 6 + noise(i, w) * 20, c = ["#ffd76a", "#ff7fae", "#8fe0ff", "#b6f09a", "#ffb23e"][(w + i) % 5]; if (k < 0.12) r(x, y + (0.12 - k) * 240, 1, 5, "#fff1a8"); else if (k < 0.62) { const a = (k - 0.12) * 44; for (let j = 0; j < 14; j++) for (const [q, tone] of [[1, c], [0.72, "#fff8dc"]]) if (k < 0.5 || (j + Math.floor(t * 12)) % 2) r(x + Math.cos((j / 7) * Math.PI) * a * q, y + Math.sin((j / 7) * Math.PI) * a * q * 0.8 + (k - 0.12) ** 2 * 26, 1 + (q === 1), 1, tone); } }
  },
  /* The crane's hook goes along its arm and lets a crate down behind the board */
  over(r, t, s) { r(26, 3, s.W, 2, "#e2a53a"); r(26, 9, s.W, 1, "#e2a53a"); for (let x = 26; x < s.W; x += 8) r.line(x, 3, x + 4, 9, "#b57d28"); if (s.n === 5) return; const k = (Math.sin(t * 0.22) + 1) / 2, x = Math.round(46 + k * (s.W - 110)), down = 5 + Math.round((Math.sin(t * 0.7) + 1) * 3); r.box(x - 5, 7, 11, 5, "#57486f"); r(x, 12, 1, down, K); r.box(x - 6, 12 + down, 13, 8, ["#c98f55", "#d65e8a", "#5cb6e8"][Math.floor(t / 28) % 3]); r(x - 3, 11 + down, 7, 1, K); },
  road(r, t, s) { const a = pass(t, s, 21, 9, 50); if (!a) return; const x = a.x, y = s.base + 9 - (Math.floor(t * 7) % 2 ? 1 : 0), m = a.left; r.box(x + (m ? 0 : 34), y - 16, 15, 16, "#e2743f"); r(x + (m ? 2 : 41), y - 13, 6, 6, "#8fd0f2"); r.box(x + (m ? 15 : 0), y - 14, 34, 11, "#8b55c9"); for (let i = 0; i < 5; i++) r.box(x + (m ? 17 : 2) + i * 6, y - 18 - (i % 2) * 2, 7, 5, i % 2 ? "#d65e8a" : "#b8456f"); r(x + 1, y - 3, 47, 3, K); for (const o of [5, 22, 38]) wheel(r, x + o, y - 3); },
  live(r, t, s) {
    const x = s.mixer + 13, y = s.square + 6; if (s.n < 5) { r.disc(x, y, 9, K); r.disc(x, y, 8, "#e2a53a"); for (let i = 0; i < 3; i++) { const a = t * 2.4 + (i / 3) * Math.PI * 2; r.line(x + Math.cos(a) * 2, y + Math.sin(a) * 2, x + Math.cos(a) * 7, y + Math.sin(a) * 7, "#b57d28", 2); } r.disc(x, y, 2, "#57486f"); return; } const h = s.house, b = s.square + 20; for (let i = 0; i < 14; i++) { r(h - 2 + i * 6, b - 26, 2, 2, (i + Math.floor(t * 4)) % 3 ? "#fff8dc" : "#e2743f"); }
  },
  jobs: (s) => {
    const side = [s.house - 14, s.house + WIDE + 14], up = (x) => [x + (x < s.house ? 8 : -8), s.square + 14 - (s.level / 5) * 30];
    return s.n >= 5 ? { rade: [[go(s.house + 20, s.front - 10), act("rest", 5)], wander(s)], toma: [[go(s.house + 40, s.front - 6), act("work", 4, { fx: "tick" })], wander(s)], vida: [[go(s.house + 58, s.front - 11), act("talk", 3)], wander(s)], spasa: [[go(side[1], s.back + 8), act("sip", 5)], wander(s)], bojan: [[go(side[0], s.back + 9), act("work", 5)], wander(s)] } : {
      rade: [[go(side[0], s.back + 1), act("work", span(4, 7), { fx: "spark", at: up(side[0]) })], [go(s.bricks - 4, s.back + 7), TAKE, go(side[1], s.back + 2), GIVE, act("work", span(3, 5), { fx: "spark", at: up(side[1]) })]],
      toma: [[go(s.house + 18, s.back + 6), act("work", span(3, 5), { fx: "look" })], [go(s.house + 56, s.back + 7), act("work", 3, { fx: "tick" })]],
      vida: [[go(s.house + 37, s.back + 8), act("work", 2), act("talk", 1.3, { fx: "ouch" })], [go(s.bricks + 14, s.back + 8), act("work", 3)], wander(s)],
      spasa: [[go(s.mixer - 4, s.back + 7), act("work", span(4, 6), { fx: "bolt", at: [s.mixer + 14, s.square + 4] })], [go(side[0], s.back + 5), act("work", 3)], [go(s.W * 0.6, s.front - 7), act("sip", 4)]],
      bojan: [[go(s.house + 6, s.front - 8), act("work", span(4, 7))], [go(s.house + 60, s.front - 6), act("rest", 3)], wander(s)],
    }; },
};
export const SCENES = { idea, rules, plan, design, needs, build };
