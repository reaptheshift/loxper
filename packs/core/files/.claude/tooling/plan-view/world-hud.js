// Loxper world: what lies over the picture: the bars, the prompt with the keys, the arrow to the next place, notes and
// banners. Pure painting on the 480×270 surface.

import { VIEW } from "./world-art.js";
import { OUTLINE, INK, box, hline, vline, text, textWidth, outlinedText, shade, withAlpha, wrapText } from "./world-art.js";

const DIM = "#93a1b2";
const GLASS = "#16121fdd";
const TONES = { good: "#4ADE80", warn: "#ffb54d", tip: "#6ff0dc" };

function chip(s, x, label, { fill = GLASS, ink = INK, dot = null, border = null } = {}) {
  const w = textWidth(label, "3x5") + (dot ? 14 : 8);
  box(s, x, 4, w, 13, fill, border);
  if (dot) s.rect(x + 4, 8, 4, 5, dot);
  text(s, label, x + (dot ? 10 : 4), 8, ink, { font: "3x5" });
  return x + w + 3;
}

// hud: { title, demo, connection, waiting, ready (pieces to fetch), build: { name, placed, total }, load: { n, max } | null,
//        view, near (label), keys: [[key, label]…], t }
export function paintHud(s, hud) {
  const t = hud.t ?? 0;
  const title = hud.title ?? "";
  const tw = Math.min(170, textWidth(title));
  box(s, 4, 4, tw + 10, 13, GLASS, null);
  text(s, title, 9, 7, INK, { maxWidth: 172, maxLines: 1 });
  let x = tw + 17;
  const down = hud.connection === "error";
  if (hud.demo) x = chip(s, x, "DEMO", { fill: "#d9a13a", ink: OUTLINE, border: OUTLINE });
  else x = chip(s, x, down ? "SERVER NOT REACHABLE" : "LIVE", { ink: down ? "#EF4444" : "#4ADE80", dot: down ? "#EF4444" : Math.floor(t * 2) % 2 ? "#4ADE80" : "#2c9a56" });
  if (hud.waiting) x = chip(s, x, `${hud.waiting} FOR YOU`, { fill: "#ffcf4d", ink: OUTLINE, border: OUTLINE });
  if (hud.ready) x = chip(s, x, `${hud.ready} PIECE${hud.ready === 1 ? "" : "S"} READY`, { ink: "#c9b8ff", dot: "#A78BFA" });
  if (hud.load) x = chip(s, x, `TRAILER ${hud.load.n}/${hud.load.max}`, { ink: "#ffcf4d" });

  // top right: the build and the views
  let kx = VIEW.w - 4;
  const keys = [["1 MAP", 1], ["2 YARD", 2], ["3 WALK", 3], ["B BLUEPRINT", 4]];
  for (const [label, view] of keys.reverse()) {
    const w = textWidth(label, "3x5") + 6;
    kx -= w + 2;
    const active = hud.view === view;
    box(s, kx, 4, w, 11, active ? "#fff1a8" : GLASS, active ? OUTLINE : null);
    text(s, label, kx + 3, 7, active ? OUTLINE : DIM, { font: "3x5" });
  }
  if (hud.build?.total) {
    const label = `${hud.build.name.toUpperCase().slice(0, 34)} ${hud.build.placed}/${hud.build.total}`;
    const w = Math.max(70, textWidth(label, "3x5") + 8);
    box(s, VIEW.w - 6 - w, 18, w, 13, GLASS, null);
    text(s, label, VIEW.w - 2 - w, 20, "#6ff0dc", { font: "3x5" });
    s.rect(VIEW.w - 2 - w, 27, w - 8, 2, "#24406e");
    s.rect(VIEW.w - 2 - w, 27, Math.round(((w - 8) * hud.build.placed) / hud.build.total), 2, "#6ff0dc");
  }
  paintPrompt(s, hud.near, hud.keys ?? []);
}

// The line at the bottom: where the owner is and what the keys do there.
export function paintPrompt(s, near, keys) {
  if (!near && !keys.length) return;
  const name = near ? (textWidth(near) > 200 ? `${near.slice(0, 36).trimEnd()}…` : near) : "";
  const keyWidth = ([key, label]) => textWidth(key, "3x5") + 6 + 4 + textWidth(label) + 10;
  const w = (name ? textWidth(name) + 12 : 4) + keys.reduce((sum, k) => sum + keyWidth(k), 0);
  let x = Math.max(4, Math.round((VIEW.w - w) / 2));
  const y = VIEW.h - 21;
  box(s, x, y, Math.min(w, VIEW.w - 8), 16, "#16121ff0", "#fff1a8");
  x += 6;
  if (name) {
    text(s, name, x, y + 4, INK);
    x += textWidth(name) + 8;
  }
  for (const [key, label] of keys) {
    const kw = textWidth(key, "3x5") + 6;
    box(s, x, y + 3, kw, 10, "#fff1a8", OUTLINE);
    hline(s, x + 1, y + 11, kw - 2, "#c9a85a");
    text(s, key, x + 3, y + 5, OUTLINE, { font: "3x5" });
    text(s, label, x + kw + 4, y + 4, key === "SPACE" ? "#fff1a8" : DIM);
    x += kw + 4 + textWidth(label) + 10;
  }
}

// Where to go: a bobbing arrow over the spot when it's on screen, at the screen's edge pointing to it when it isn't.
export function paintGuide(s, target, cam, t, still = false) {
  const color = target.kind === "place" ? "#6ff0dc" : "#c9b8ff";
  const sx = Math.round(target.x - cam.x);
  const sy = Math.round(target.y - cam.y);
  const bob = still ? 0 : Math.round(Math.sin(t * 5) * 2);
  const m = 16;
  // in the picture already: the glowing place and the arrow over a ready piece say it better
  if (sx > m && sx < VIEW.w - m && sy > 40 && sy < VIEW.h - 30) return;
  const cx = VIEW.w / 2;
  const cy = VIEW.h / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const k = Math.min((cx - m) / Math.max(0.001, Math.abs(Math.cos(angle))), (cy - 40) / Math.max(0.001, Math.abs(Math.sin(angle))));
  pointer(s, Math.round(cx + Math.cos(angle) * (k + bob)), Math.round(cy + Math.sin(angle) * (k + bob)), angle, color);
  const steps = Math.round(Math.hypot(target.x - cam.x - cx, target.y - cam.y - cy) / 16);
  const label = `${target.kind === "place" ? "BUILD" : "PIECE"} ${steps}M`;
  const half = textWidth(label, "3x5") / 2;
  const back = 13 + half * Math.abs(Math.cos(angle));
  const lx = Math.max(4, Math.min(VIEW.w - 4 - half * 2, Math.round(cx + Math.cos(angle) * (k - back) - half)));
  outlinedText(s, label, lx, Math.round(cy + Math.sin(angle) * (k - back)) - 2, color, OUTLINE, { font: "3x5" });
}

// A filled arrowhead, 13 px long, turned to `angle`, with the dark outline of everything here.
function pointer(s, x, y, angle, color) {
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  const inside = (px, py, grow) => {
    const along = px * c + py * n;
    const side = Math.abs(-px * n + py * c);
    return along > -5 - grow && along < 7 + grow * 1.6 && side < (7 - along) * 0.62 + grow;
  };
  for (let py = -11; py <= 11; py += 1) for (let px = -11; px <= 11; px += 1) {
    if (inside(px, py, 0)) s.px(x + px, y + py, px * c + py * n > 1 ? shade(color, 0.25) : color);
    else if (inside(px, py, 1.2)) s.px(x + px, y + py, OUTLINE);
  }
}

// Short notes, under the title: there they never cover the owner, the road ahead or the build.
// notes: [{ text, tone, age, life }], the newest at the top
export function paintNotes(s, notes) {
  const max = 176;
  let y = 21;
  for (const note of [...notes].reverse()) {
    const fade = Math.min(1, note.age * 8, (note.life - note.age) * 3);
    if (fade <= 0) continue;
    const color = TONES[note.tone] ?? INK;
    const lines = wrapText(note.text, "5x7", max).slice(0, 4);
    const w = Math.max(...lines.map((line) => textWidth(line))) + 14;
    const h = lines.length * 10 + 5;
    const x = 4 - Math.round((1 - Math.min(1, note.age * 8)) * 12);
    box(s, x, y, w, h, GLASS, null);
    vline(s, x, y, h, color);
    vline(s, x + 1, y, h, color);
    lines.forEach((line, i) => text(s, line, x + 8, y + 4 + i * 10, note.tone === "tip" ? "#c8f4ee" : INK));
    y += h + 2;
  }
}

// A part, a milestone or the whole build is finished.
export function paintBanner(s, banner, t) {
  const { title, sub, age, life } = banner;
  const open = Math.min(1, age * 5, (life - age) * 4);
  if (open <= 0) return;
  const h = Math.round(40 * open);
  const y = 58 - Math.round(h / 2);
  s.rect(0, y, VIEW.w, h, "#16121fe6");
  hline(s, 0, y, VIEW.w, "#ffcf4d");
  hline(s, 0, y + h - 1, VIEW.w, "#ffcf4d");
  if (open < 1) return;
  const label = title.length > 42 ? `${title.slice(0, 41).trimEnd()}…` : title;
  bigText(s, label, y + 8);
  const small = sub.toUpperCase();
  text(s, small, Math.round((VIEW.w - textWidth(small, "3x5")) / 2), y + 29, "#6ff0dc", { font: "3x5" });
  for (let i = 0; i < 14; i += 1) {
    const px = (i * 37 + Math.floor(t * 30)) % VIEW.w;
    s.rect(px, y + 3 + ((i * 7) % 5), 2, 1, withAlpha(["#ffcf4d", "#ff5fa2", "#6ff0dc", "#4ADE80"][i % 4], 0.8));
    s.rect(VIEW.w - px, y + h - 5 - ((i * 5) % 4), 2, 1, withAlpha(["#6ff0dc", "#ffcf4d", "#A78BFA"][i % 3], 0.8));
  }
}

function bigText(s, label, y) {
  const width = textWidth(label) * 2;
  const twice = width <= VIEW.w - 20;
  if (!twice) return outlinedText(s, label, Math.round((VIEW.w - width / 2) / 2), y + 4, "#fff1a8");
  const x0 = Math.round((VIEW.w - width) / 2);
  const double = (dx, dy, color) => text({ px: (px, py) => s.rect(x0 + px * 2 + dx, y + py * 2 + dy, 2, 2, color), rect: (px, py, w, h) => s.rect(x0 + px * 2 + dx, y + py * 2 + dy, w * 2, h * 2, color) }, label, 0, 0, color);
  double(1, 2, "#7a4a12");
  double(0, 0, "#fff1a8");
  return null;
}
