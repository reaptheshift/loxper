/* Three places to try. Each is a function that draws one picture out of what's true now */
import { poseOf } from "./scene.js";
const K = "#16121f", GOLD = "#d9a13a", CREAM = "#f6e6c8", SAND = "#d6bf98", GROUPS = ["#2f8f80", "#e2743f", "#8b55c9", "#3d7bd9", "#d9a13a", "#c94f7c"];
const between = (a, b, p) => a + (b - a) * Math.max(0, Math.min(1, p)), soft = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;
/* The sky outside follows the clock on the wall */
const skyOf = (h) => (h < 5.5 || h >= 20.5 ? ["#141a3a", "#232a56", "night"] : h < 8 ? ["#7f8fd0", "#f2b98a", "dawn"] : h < 17 ? ["#6db7ea", "#bfe3f7", "day"] : ["#5a4a96", "#f08a5c", "dusk"]);
function sky(p, x, y, w, h, hour, t) {
  const [high, low, kind] = skyOf(hour), bands = 6;
  p.rect(x, y, w, h, high); p.g.save(); p.g.beginPath(); p.g.rect(x, y, w, h); p.g.clip();
  for (let i = 0; i < bands; i++) { p.g.globalAlpha = i / bands; p.rect(x, y + (h * i) / bands, w, h / bands + 1, low); } p.g.globalAlpha = 1;
  if (kind === "night") { for (let i = 0; i < w / 4; i++) if ((Math.floor(t * 1.5) + i * 7) % 11) p.rect(x + ((i * 37) % w), y + ((i * 23) % (h * 0.6)), 1, 1, "#e9e4ff"); p.rect(x + w * 0.72, y + 5, 7, 7, "#f4efd2"); p.rect(x + w * 0.72 + 2, y + 4, 6, 6, high); }
  else { p.rect(x + w * 0.7, y + (kind === "day" ? 5 : h * 0.42), 7, 7, kind === "day" ? "#fff1a8" : "#ffd08a"); for (const [i, s] of [[0, 1.1], [1, 0.7]]) { const cx = x + ((t * s + i * 41) % (w + 24)) - 20; p.rect(cx, y + 9 + i * 9, 15, 3, "#ffffff"); p.rect(cx + 3, y + 7 + i * 9, 8, 2, "#ffffff"); } }
  p.g.restore();
}
const latest = (now) => now.events.findLast((e) => e.kind === "answer" || e.kind === "all"), groupOf = (now, k) => Math.max(0, now.groups.findIndex((g) => g.includes(k)));
const spark = (p, x, y, age) => { if (age < 0 || age > 0.5) return; const r = 2 + age * 14; for (let i = 0; i < 6; i++) p.rect(x + Math.cos(i * 1.05) * r, y + Math.sin(i * 1.05) * r, i % 2 ? 1 : 2, i % 2 ? 1 : 2, "#ffe08a"); };
const dots = (p, x, y, t) => { for (let i = 0; i < 3; i++) p.rect(x + i * 5, y - (Math.floor(t * 4) % 3 === i ? 2 : 0), 3, 3, CREAM); };
const waves = (p, x, y, t) => { for (let i = 0; i < 3; i++) if ((Math.floor(t * 5) + i) % 3) { const r = 4 + i * 4; p.rect(x - r, y - r / 2, 1, r, "#fff1a8"); } };
const card = (p, x, y, c, w = 11, h = 8) => { p.thing(x, y, w, h, CREAM); p.rect(x + 1, y + 1, w - 2, 2, c); if (h > 6) p.rect(x + 2, y + 5, w - 5, 1, SAND); };

/* 1. Sveta's room: he writes every answer on a card and puts it into the drawer it belongs to. The plan on the wall grows with them */
function desk() {
  const TOP = 116, FLOOR = 148;
  return (p, now) => {
    const { t, hour, groups, done, mode } = now, e = latest(now), count = done.filter(Boolean).length, night = skyOf(hour)[2] === "night";
    p.thing(0, 0, 168, 164, "#3b4878"); p.rect(1, 1, 166, 3, "#4a5890"); for (let x = 9; x < 166; x += 18) p.rect(x, 4, 1, 92, "#36426f");
    p.rect(1, 96, 166, 40, "#2b3560"); p.rect(1, 96, 166, 2, "#55649f"); p.rect(1, 134, 166, 29, "#8a5a30"); p.rect(1, 134, 166, 2, "#5f3f28"); for (let y = 141; y < 163; y += 7) p.rect(1, y, 166, 1, "#74491f"); for (const [x, y] of [[30, 136], [96, 136], [60, 142], [140, 142], [22, 149], [110, 149], [75, 156]]) p.rect(x, y, 1, 6, "#74491f");
    p.thing(12, 18, 46, 42, "#5f3f28"); sky(p, 15, 21, 40, 36, hour, t); p.rect(34, 21, 2, 36, "#5f3f28"); p.rect(15, 38, 40, 2, "#5f3f28"); p.thing(9, 59, 52, 4, "#8a5a30");
    /* The plan: a floor plan that gets its lines one after another */
    p.thing(68, 16, 48, 36, SAND); p.rect(70, 18, 44, 32, "#1f4a8c"); const lines = [[73, 21, 111, 21], [111, 21, 111, 46], [111, 46, 73, 46], [73, 46, 73, 21], [88, 21, 88, 34], [73, 34, 96, 34], [96, 28, 111, 28], [100, 34, 100, 46], [80, 38, 80, 46], [104, 21, 104, 28]], part = (count / Math.max(1, now.n)) * lines.length;
    lines.forEach(([a, b, c, d], i) => { const f = Math.min(1, part - i); if (f > 0) p.line(a, b, a + (c - a) * f, b + (d - b) * f, "#cfe4ff"); });
    /* A shelf with last year's projects, and a plant that somebody waters */
    p.thing(68, 72, 48, 3, "#8a5a30"); for (let i = 0; i < 9; i++) { const bh = 9 + ((i * 5) % 4); if (i !== 5) p.thing(70 + i * 5, 73 - bh, 5, bh, GROUPS[(i * 2 + 1) % 6]); }
    p.thing(10, 118, 11, 12, "#c0673a"); p.rect(10, 120, 11, 1, K); for (const [x, y, w, h] of [[7, 101, 6, 9], [13, 96, 6, 14], [18, 103, 6, 8], [10, 109, 12, 9]]) p.thing(x, y, w, h, x === 13 ? "#4f9a55" : "#3f8a4c");
    p.rect(8, 130, 15, 5, "#5f3f28"); p.rect(8, 130, 15, 1, "#a06c3c");
    /* The cabinet: a drawer for every part of the conversation, a light for every question */
    const n = Math.max(1, Math.min(6, groups.length)), dh = Math.floor(84 / n), cx = 124, cy = 146 - dh * n; p.thing(cx - 1, cy - 4, 40, dh * n + 6, "#5f3f28"); p.rect(cx, cy - 3, 38, 2, "#a06c3c");
    const g0 = e?.kind === "answer" ? groupOf(now, e.k) : -1;
    for (let i = 0; i < n; i++) {
      const y = cy + i * dh, out = i === g0 && e.age > 0.7 && e.age < 1.55 ? 4 : 0, at = groups[i] ?? [];
      p.thing(cx + 1 - out, y, 36 + out, dh - 1, out ? "#b07a45" : "#9a6636"); p.rect(cx + 2 - out, y + 1, 34 + out, 1, "#c08a52"); p.thing(cx + 14 - out, y + Math.min(8, dh - 8), 9, 4, GOLD);
      const each = Math.min(5, 32 / Math.max(1, at.length)); at.forEach((k, j) => p.rect(cx + 3 - out + j * each, y + 3, Math.max(2, each - 2), 2, done[k] && !(e?.kind === "answer" && e.k === k && e.age < 1.4) ? "#ffe08a" : "#4b2f18"));
    }
    if (e?.kind === "all") spark(p, cx + 18, cy + 8, e.age - 0.4); if (g0 >= 0) spark(p, cx + 6, cy + g0 * dh + 4, e.age - 1.4);
    /* Sveta at his desk */
    const writes = e && e.age < 0.8, doing = mode === "read" || writes ? "work" : mode === "help" ? "talk" : (t % 19) > 16.5 && !e ? "sip" : "rest";
    p.robot("sveta", poseOf("sveta", doing, t), 70, TOP + 6 - (Math.floor(t * 1.4) % 2), { cut: 5 });
    if (mode === "think") dots(p, 63, TOP - 34, t); if (mode === "hear") waves(p, 56, TOP - 12, t);
    p.thing(20, TOP, 92, 6, "#a06c3c"); p.rect(21, TOP + 1, 90, 1, "#c79057"); p.thing(24, TOP + 5, 84, 27, "#7a4a26"); p.rect(28, TOP + 10, 30, 16, "#693d1e"); p.rect(74, TOP + 10, 30, 16, "#693d1e"); p.thing(24, TOP + 31, 5, 8, "#5f3f28"); p.thing(103, TOP + 31, 5, 8, "#5f3f28");
    /* What's still open lies on the left, and gets lower */
    const left = now.n - count; for (let i = 0; i < Math.min(9, Math.ceil(left / Math.max(1, now.n / 9))); i++) p.thing(25 + (i % 2), TOP - 3 - i * 2, 14, 4, i % 2 ? CREAM : "#fffaf0");
    p.rect(97, TOP - 18, 2, 18, K); p.thing(94, TOP - 2, 8, 3, GOLD); p.thing(90, TOP - 24, 13, 7, night ? "#ffd76a" : GOLD); if (night || mode === "read") { p.g.globalAlpha = 0.16; for (const r of [14, 22, 30]) p.rect(96 - r, TOP - 17, r * 2, 17, "#ffe9a0"); p.g.globalAlpha = 1; }
    if (writes || mode === "read") { card(p, 50, TOP - 4, GROUPS[Math.max(0, g0) % 6], 14, 6); }
    if (e?.kind === "answer" && e.age >= 0.8 && e.age < 1.4) { const f = soft((e.age - 0.8) / 0.55); card(p, between(50, cx + 2, f), between(TOP - 6, cy + g0 * dh - 2, f) - Math.sin(f * Math.PI) * 26, GROUPS[g0 % 6]); }
    if (e?.kind === "all") for (let i = 0; i < 6; i++) { const f = soft((e.age - i * 0.12) / 0.6); if (f > 0 && f < 1) card(p, between(50, cx + 2, f), between(TOP - 6, cy + (i % n) * dh, f) - Math.sin(f * Math.PI) * 30, GROUPS[i % 6]); }
    visitor(p, t, FLOOR + 13, mode === "read");
  };
}
/* Now and then one of the others brings something. When the agent works, they come more often */
function visitor(p, t, y, busy) {
  const each = busy ? 9 : 24, turn = Math.floor(t / each), at = t % each, who = ["bojan", "rade", "toma", "vida", "spasa"][turn % 5]; if (at > 8 || t === 0) return;
  const x = at < 2.5 ? between(-10, 36, at / 2.5) : at < 5.5 ? 36 : between(36, -10, (at - 5.5) / 2.5), walks = at < 2.5 || at >= 5.5;
  p.robot(who, walks ? "rest" : poseOf(who, "talk", t), x, y - (walks && Math.floor(t * 6) % 2 ? 1 : 0), { flip: at < 5.5 }); if (at < 4) card(p, x + 6, y - 14, GROUPS[turn % 6]);
}

/* 2. The plan wall: every answer is a card that Sveta pins up, and thread ties the ones that belong together */
function wall() {
  let sx = 24, sy = 158;
  return (p, now) => {
    const { t, groups, done, mode } = now, e = latest(now), n = Math.max(1, Math.min(6, groups.length)), rh = Math.floor(88 / n), spots = [];
    p.thing(0, 0, 168, 164, "#58406f"); p.rect(1, 1, 166, 3, "#6b4f86"); p.rect(1, 128, 166, 35, "#3c4a55"); p.rect(1, 128, 166, 2, "#2c3740"); for (let x = 1; x < 166; x += 21) p.rect(x, 130, 1, 33, "#33404a"); p.rect(1, 146, 166, 1, "#33404a");
    p.thing(8, 10, 152, 102, "#7a4a26"); p.rect(9, 11, 150, 2, "#a06c3c"); p.thing(12, 14, 144, 94, "#c99a63"); for (let i = 0; i < 90; i++) p.rect(14 + ((i * i * 13 + i * 47) % 140), 16 + ((i * i * 7 + i * 29) % 90), 1, 1, i % 3 ? "#b98750" : "#dcb27e");
    for (let i = 0; i < n; i++) { const at = groups[i] ?? [], gap = Math.min(24, 136 / Math.max(1, at.length)), first = 84 - (gap * at.length) / 2 + gap / 2; at.forEach((k, j) => (spots[k] = [first + j * gap, 17 + i * rh + rh / 2 + (j % 2 ? 2 : -2), i])); }
    const flying = e?.kind === "answer" && e.age < 1.1 ? e.k : -1, up = (k) => done[k] && k !== flying;
    groups.slice(0, n).forEach((at, i) => { const have = at.filter(up); for (let j = 1; j < have.length; j++) p.line(spots[have[j - 1]][0], spots[have[j - 1]][1] - 3, spots[have[j]][0], spots[have[j]][1] - 3, "#e2443f", 3); });
    spots.forEach(([x, y, i], k) => { if (up(k)) { card(p, x - 5, y - 4, GROUPS[i]); p.rect(x, y - 5, 2, 2, "#e2443f"); } else { const now0 = k === now.now && Math.floor(t * 2) % 2; for (const [a, b, w, h] of [[-5, -4, 11, 1], [-5, 3, 11, 1], [-5, -4, 1, 8], [5, -4, 1, 8]]) p.rect(x + a, y + b, w, h, now0 ? CREAM : "#a87843"); } });
    ["rade", "toma", "vida", "spasa", "bojan"].forEach((who, i) => p.robot(who, poseOf(who, mode === "read" ? "work" : e && (e.kind === "all" || spots[e.k]?.[2] === i) && e.age > 1 ? "talk" : (t + i * 5) % 23 < 2.5 ? "sip" : "rest", t), 60 + i * 23, 158 - (i % 2) * 5, { flip: i > 2 }));
    /* He floats up to the place, pins the card and comes down again */
    const goal = flying >= 0 && spots[flying] ? [spots[flying][0] + (spots[flying][0] < 30 ? 14 : -11), spots[flying][1] + 24] : [30, 159]; sx += (goal[0] - sx) * 0.34; sy += (goal[1] - sy) * 0.34;
    const high = sy < 150; if (high) { p.g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) p.rect(sx - 6 + i * 4, sy + 1 + (Math.floor(t * 8 + i) % 4) * 2, 2, 2, "#ffe08a"); p.g.globalAlpha = 1; }
    p.robot("sveta", poseOf("sveta", high || mode === "read" ? "work" : mode === "help" ? "talk" : "rest", t), sx, sy - (Math.floor(t * 1.4) % 2)); if (flying >= 0) card(p, sx + 5, sy - 34, GROUPS[spots[flying]?.[2] ?? 0]);
    if (e?.kind === "answer" && spots[e.k]) spark(p, spots[e.k][0], spots[e.k][1], e.age - 1.05); if (mode === "think") dots(p, sx - 7, sy - 36, t); if (mode === "hear") waves(p, sx - 9, sy - 20, t);
  };
}

/* 3. The town: every answer builds something. What's still empty has a stake in it, and when all are answered the lights go on */
const HOUSES = [["#e2743f", "#f6e6c8", 15, 13], ["#3d7bd9", "#f2d7b0", 13, 17], ["#2f8f80", "#fff3dc", 17, 11], ["#c94f7c", "#e8d2ec", 13, 15], ["#8b55c9", "#f6e6c8", 14, 20], ["#d9a13a", "#cfe0d8", 18, 12]];
function build(p, kind, x, y, lit, t) {
  const type = kind % 8;
  if (type === 3) { p.rect(x - 1, y - 8, 3, 8, "#7a4a26"); p.thing(x - 7, y - 20, 15, 13, "#3f8a4c"); p.rect(x - 5, y - 18, 6, 3, "#63b06a"); return; }
  if (type === 6) { p.thing(x - 7, y - 5, 15, 5, "#aab1ba"); p.thing(x - 2, y - 11, 5, 7, "#d5dae0"); const f = Math.floor(t * 6) % 3; p.rect(x - 4 - f, y - 11 + f * 2, 1, 2, "#8fd3ff"); p.rect(x + 4 + f, y - 11 + f * 2, 1, 2, "#8fd3ff"); p.rect(x, y - 14 + f, 1, 2, "#8fd3ff"); return; }
  if (type === 7) { p.thing(x - 5, y - 32, 11, 32, "#e8d9bb"); p.thing(x - 7, y - 36, 15, 5, "#8a3b2f"); p.thing(x - 3, y - 42, 7, 7, "#8a3b2f"); p.thing(x - 3, y - 28, 7, 7, "#ffffff"); p.rect(x, y - 26, 1, 3, K); p.rect(x, y - 24, 2, 1, K); p.thing(x - 2, y - 8, 5, 8, "#5f3f28"); return; }
  const [roof, front, w, h] = HOUSES[kind % 6], l = Math.round(x - w / 2), glass = lit ? "#ffd76a" : "#5b7fa6";
  p.thing(l, y - h, w, h, front); for (let i = 0; i < 6; i++) p.rect(l - 2 + i * (w / 14), y - h - 1 - i, w + 4 - i * (w / 7), 1, i === 5 ? K : roof); p.rect(l - 2, y - h, w + 4, 1, K); p.thing(l + 2, y - 7, 5, 7, "#7a4a26"); p.thing(l + w - 7, y - 8, 5, 5, glass); if (h > 14) { p.thing(l + 2, y - h + 2, 5, 5, glass); p.thing(l + w - 7, y - h + 2, 5, 5, glass); }
}
function town() {
  return (p, now) => {
    const { t, hour, n, done, mode } = now, e = latest(now), all = n > 0 && done.every(Boolean), night = ["night", "dusk"].includes(skyOf(hour)[2]);
    p.thing(0, 0, 168, 164, K); sky(p, 1, 1, 166, 74, hour, t); for (let x = 1; x < 167; x++) { const a = 58 - Math.sin(x / 23) * 8 - Math.sin(x / 9) * 2, b = 66 - Math.sin(x / 15 + 2) * 5; p.rect(x, a, 1, 80 - a, night ? "#34406a" : "#7fb08f"); p.rect(x, b, 1, 80 - b, night ? "#2c4a50" : "#5f9a6a"); }
    p.rect(1, 74, 166, 89, night ? "#2f5a45" : "#69a852"); for (let i = 0; i < 60; i++) p.rect(3 + ((i * 53) % 160), 78 + ((i * 29) % 82), 2, 1, night ? "#3a6b50" : "#7cbc62");
    const rowsN = n > 14 ? 3 : 2, per = Math.ceil(n / rowsN), spot = (k) => { const r = Math.floor(k / per), inRow = Math.min(per, n - r * per); return [12 + ((k % per) + 0.5) * (144 / inRow), rowsN === 3 ? 90 + r * 18 : 90 + r * 30]; };
    for (let r = 0; r < rowsN; r++) { const y = spot(r * per)[1]; p.rect(1, y + 1, 166, 5, "#cbb48a"); p.rect(1, y + 6, 166, 1, "#a98f63"); }
    let site = null;
    for (let k = 0; k < n; k++) {
      const [x, y] = spot(k), fresh = e?.kind === "answer" ? e.k === k && e.age : e?.kind === "all" && e.age - (k % per) * 0.08, rise = fresh === false || fresh === undefined ? 1 : soft((fresh - 0.35) / 0.8);
      if (!done[k]) { p.rect(x - 5, y - 1, 11, 2, "#8a6a40"); p.rect(x, y - 9, 1, 9, "#7a4a26"); p.rect(x + 1, y - 9, 5, 4, k === now.now ? (Math.floor(t * 3) % 2 ? "#ffd76a" : "#e2443f") : "#c9c2b2"); if (k === now.now) site = [x, y]; continue; }
      p.g.save(); p.g.beginPath(); p.g.rect(0, 0, 168, y + 1); p.g.clip(); build(p, k * 5 + (k >> 2), x, y + (1 - rise) * 44, all || night, t); p.g.restore();
      if (rise < 1) { site = [x, y]; for (let i = 0; i < 5; i++) p.rect(x - 11 + i * 5 + (Math.floor(t * 9 + i) % 3), y - (Math.floor(t * 7 + i * 2) % 5), 3, 2, "#e8dcc0"); }
    }
    if (site) p.robot("rade", poseOf("rade", e && e.age < 1.2 ? "work" : "rest", t), Math.max(12, site[0] - 14), site[1] + 5);
    /* Sveta on his stand, with the plan */
    p.thing(4, 150, 34, 9, "#8a5a30"); p.rect(5, 151, 32, 2, "#b07a45"); p.robot("sveta", poseOf("sveta", mode === "read" || (e && e.age < 1.2) ? "work" : mode === "help" ? "talk" : "rest", t), 21, 151 - (Math.floor(t * 1.4) % 2)); if (mode === "think") dots(p, 14, 115, t); if (mode === "hear") waves(p, 12, 133, t);
    const at = (t * 6) % 240, x = at < 120 ? 180 - at : at - 60; p.robot(["vida", "toma", "spasa", "bojan"][Math.floor((t * 6) / 240) % 4], "rest", x, 160 - (Math.floor(t * 5) % 2), { flip: at >= 120 });
  };
}
export const SCENES = { room: desk, wall, town };
