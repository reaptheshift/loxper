// Loxper world: what lies over the picture: the bars, the prompt with the keys, the arrow to the next place, notes and
// banners. Pure painting, as wide and high as the view is.

import { VIEW } from "./world-art.js";
import { OUTLINE, INK, box, hline, vline, text, textWidth, outlinedText, shade, withAlpha, wrapText } from "./world-art.js";

const DIM = "#93a1b2";
const GLASS = "#16121fdd";
const TONES = { good: "#4ADE80", warn: "#ffb54d", tip: "#6ff0dc" };

// A name cut to at most `most` letters, after a whole word when there is one.
export function shortName(name, most) {
  if (name.length <= most) return name;
  const cut = name.slice(0, most + 1);
  const space = cut.lastIndexOf(" ");
  return (space > most / 3 ? cut.slice(0, space) : name.slice(0, most)).replace(/[\s,;:&-]+$/, "");
}

const chipWidth = (label, dot) => textWidth(label, "3x5") + (dot ? 14 : 8);
function chip(s, x, y, label, { fill = GLASS, ink = INK, dot = null, border = null } = {}) {
  box(s, x, y, chipWidth(label, dot), 13, fill, border);
  if (dot) s.rect(x + 4, y + 4, 4, 5, dot);
  text(s, label, x + (dot ? 10 : 4), y + 4, ink, { font: "3x5" });
}

// hud: { title, demo, visiting (a place's name), connection, waiting, ready (pieces to fetch), build: { name, placed, total }, load: { n, max } | null,
//        view, near (label), keys: [[key, label]…], t }
// Answers where the notes can begin: chips that don't fit beside the views go to the next line.
export function paintHud(s, hud) {
  const t = hud.t ?? 0;
  const title = hud.title ?? "";
  const views = [["1 MAP", 1], ["2 YARD", 2], ["3 WALK", 3], ["B BLUEPRINT", 4], ["C COLLECTION", 5]].map(([label, view]) => [VIEW.w < 400 ? label.slice(0, 1) : label, view]);
  const viewsWidth = views.reduce((sum, [label]) => sum + textWidth(label, "3x5") + 8, 4);
  const buildLabel = hud.build?.total ? `${shortName(hud.build.name, VIEW.w < 400 ? 18 : 34).toUpperCase()} ${hud.build.placed}/${hud.build.total}` : "";
  const buildWidth = buildLabel ? Math.max(70, textWidth(buildLabel, "3x5") + 8) : 0;
  const tw = Math.min(170, VIEW.w - viewsWidth - 24, textWidth(title));
  box(s, 4, 4, tw + 10, 13, GLASS, null);
  text(s, title, 9, 7, INK, { maxWidth: tw + 2, maxLines: 1 });
  let x = tw + 17;
  let row = 0;
  const room = [VIEW.w - viewsWidth - 4, VIEW.w - buildWidth - 12];
  const put = (label, look = {}) => {
    const w = chipWidth(label, look.dot);
    if (x + w > (room[row] ?? VIEW.w - 4)) {
      row += 1;
      x = 4;
    }
    chip(s, x, 4 + row * 15, label, look);
    x += w + 3;
  };
  const down = hud.connection === "error";
  if (hud.demo) put("DEMO", { fill: "#d9a13a", ink: OUTLINE, border: OUTLINE });
  else put(down ? "SERVER NOT REACHABLE" : "LIVE", { ink: down ? "#EF4444" : "#4ADE80", dot: down ? "#EF4444" : Math.floor(t * 2) % 2 ? "#4ADE80" : "#2c9a56" });
  if (hud.visiting) {
    put(`VISITING ${hud.visiting.toUpperCase()}`, { fill: "#6ff0dc", ink: OUTLINE, border: OUTLINE });
    put("P: HOME, OR ON", { ink: "#6ff0dc" });
  }
  if (hud.waiting) put(`${hud.waiting} FOR YOU`, { fill: "#ffcf4d", ink: OUTLINE, border: OUTLINE });
  if (hud.ready) put(`${hud.ready} PIECE${hud.ready === 1 ? "" : "S"} READY`, { ink: "#c9b8ff", dot: "#A78BFA" });
  if (hud.load) put(`TRAILER ${hud.load.n}/${hud.load.max}`, { ink: "#ffcf4d" });

  // top right: the build and the views
  let kx = VIEW.w - 4;
  for (const [label, view] of views.reverse()) {
    const w = textWidth(label, "3x5") + 6;
    kx -= w + 2;
    const active = hud.view === view;
    box(s, kx, 4, w, 11, active ? "#fff1a8" : GLASS, active ? OUTLINE : null);
    text(s, label, kx + 3, 7, active ? OUTLINE : DIM, { font: "3x5" });
  }
  if (buildLabel) {
    const label = buildLabel;
    const w = buildWidth;
    box(s, VIEW.w - 6 - w, 18, w, 13, GLASS, null);
    text(s, label, VIEW.w - 2 - w, 20, "#6ff0dc", { font: "3x5" });
    s.rect(VIEW.w - 2 - w, 27, w - 8, 2, "#24406e");
    s.rect(VIEW.w - 2 - w, 27, Math.round(((w - 8) * hud.build.placed) / hud.build.total), 2, "#6ff0dc");
  }
  paintPrompt(s, hud.near, hud.keys ?? []);
  return 21 + row * 15;
}

// The line at the bottom: where the owner is and what the keys do there.
export function paintPrompt(s, near, keys) {
  if (!near && !keys.length) return;
  const keyWidth = ([key, label]) => textWidth(key, "3x5") + 6 + 4 + textWidth(label) + 10;
  // the keys always fit; the name gets what they leave
  const most = Math.min(210, VIEW.w - 24 - keys.reduce((sum, k) => sum + keyWidth(k), 0));
  let name = most > 30 ? near ?? "" : "";
  if (textWidth(name) > most) {
    while (name && textWidth(`${name}…`) > most) name = name.slice(0, -1);
    name = `${name.trimEnd()}…`;
  }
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

// Where to go: a bobbing arrow at the screen's edge that points to it. target: { x, y, kind: "place" | "piece", label?, up? };
// up: how high over the spot an arrow points down at it once it's in the picture.
export function paintGuide(s, target, cam, t, still = false) {
  const color = target.kind === "place" ? "#6ff0dc" : "#c9b8ff";
  const sx = Math.round(target.x - cam.x);
  const sy = Math.round(target.y - cam.y);
  const bob = still ? 0 : Math.round(Math.sin(t * 5) * 2);
  const m = 16;
  // in the picture already: the glowing place and the arrow over a ready piece say it better
  if (sx > m && sx < VIEW.w - m && sy > 40 && sy < VIEW.h - 30) {
    if (target.up) pointer(s, sx, sy - target.up + bob, Math.PI / 2, color);
    return;
  }
  const cx = VIEW.w / 2;
  const cy = VIEW.h / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const k = Math.min((cx - m) / Math.max(0.001, Math.abs(Math.cos(angle))), (cy - 40) / Math.max(0.001, Math.abs(Math.sin(angle))));
  pointer(s, Math.round(cx + Math.cos(angle) * (k + bob)), Math.round(cy + Math.sin(angle) * (k + bob)), angle, color);
  const steps = Math.round(Math.hypot(target.x - cam.x - cx, target.y - cam.y - cy) / 16);
  const label = `${target.label ?? (target.kind === "place" ? "BUILD" : "PIECE")} ${steps}M`;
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
// notes: [{ text, tone, age, life }], the newest at the top. Answers where they end.
export function paintNotes(s, notes, top = 21) {
  const max = 176;
  let y = top;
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
  return y;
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

// The name of a place one comes into (a graveyard, the old pyramids), or of the way there: over the picture, there and gone.
export function paintPlace(s, title, age, life, y = 46) {
  const show = Math.min(1, age * 2.5, (life - age) * 2);
  if (show <= 0) return;
  const label = title.toUpperCase();
  const w = textWidth(label);
  const x = Math.round((VIEW.w - w) / 2);
  const line = Math.round((w / 2 + 14) * show);
  const ink = withAlpha("#fff1a8", show);
  outlinedText(s, label, x, y, ink);
  hline(s, Math.round(VIEW.w / 2) - line, y + 12, line * 2, withAlpha("#ffcf4d", 0.8 * show));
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
