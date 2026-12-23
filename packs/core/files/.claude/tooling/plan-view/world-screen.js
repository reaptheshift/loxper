// Loxper world: the screen. How many of the game's pixels a window of any shape shows, the browser's full screen, and
// the title the game opens with. fitView and paintTitle are pure; createFullScreen talks to the browser.

import { OUTLINE, INK, ROBOTS, box, hline, noise, outlinedText, paintRobot, text, textWidth, withAlpha } from "./world-art.js";

const IDEAL = 480 * 270; // about this much of the world is seen, whatever the window's shape
const LEAST = { wide: { w: 420, h: 228 }, tall: { w: 300, h: 300 } }; // what the bars and the dialogue need

// The window in the screen's own pixels → the view in the game's pixels, and how many screen pixels each of them is.
// Always a whole number, so every pixel is equally big; the view is rounded up, so no edge stays empty.
export function fitView(width, height) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const least = w >= h ? LEAST.wide : LEAST.tall;
  let best = null;
  for (let scale = 1; scale <= 64; scale += 1) {
    const view = { w: Math.ceil(w / scale), h: Math.ceil(h / scale), scale };
    if (best && (view.w < least.w || view.h < least.h)) break;
    const off = Math.abs(Math.log((view.w * view.h) / IDEAL));
    if (!best || off < best.off) best = { ...view, off };
  }
  return { w: best.w, h: best.h, scale: best.scale };
}

// ---------------------------------------------------------------- full screen

// closeTop(): closes the window on top and says whether there was one. onChange(on): went in or out.
//
// Esc belongs to the browser: in full screen it leaves, whatever is open. Chrome and Edge let the page have it (then it
// closes one window at a time, as always). In the others the game closes that window too, and the next key or click
// goes back in: whoever pressed Esc on an open window wanted the window gone, not the game.
export function createFullScreen({ closeTop = () => false, onChange = () => {} } = {}) {
  const root = document.documentElement;
  const request = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
  const isOn = () => Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
  let leaving = false;
  let comeBack = false;

  // Only works right after a key or a click, and not inside another page's frame. Answers whether it's on.
  async function enter() {
    comeBack = false;
    if (isOn()) return true;
    if (!request) return false;
    try {
      await request.call(root, { navigationUI: "hide" });
    } catch {
      return false;
    }
    try {
      await navigator.keyboard?.lock?.(["Escape"]);
    } catch {
      // the browser keeps Esc for itself
    }
    return isOn();
  }
  async function leave() {
    comeBack = false;
    if (!isOn()) return;
    leaving = true;
    try {
      navigator.keyboard?.unlock?.();
      await exit.call(document);
    } catch {
      leaving = false;
    }
  }
  const changed = () => {
    const on = isOn();
    if (!on && !leaving) comeBack = closeTop();
    if (!on) leaving = false;
    onChange(on);
  };
  for (const name of request === root.requestFullscreen ? ["fullscreenchange"] : ["webkitfullscreenchange"]) document.addEventListener(name, changed);
  const again = (event) => {
    if (comeBack && event.code !== "Escape") void enter();
  };
  window.addEventListener("keydown", again, { capture: true });
  window.addEventListener("pointerdown", again, { capture: true });
  return { isOn, enter, leave, possible: Boolean(request) };
}

// ---------------------------------------------------------------- the title

const LETTERS = {
  L: ["#....", "#....", "#....", "#....", "#####"],
  O: [".###.", "#...#", "#...#", "#...#", ".###."],
  X: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
  P: ["####.", "#...#", "####.", "#....", "#...."],
  E: ["#####", "#....", "####.", "#....", "#####"],
  R: ["####.", "#...#", "####.", "#..#.", "#...#"],
};
const GOLD = ["#fff1a8", "#ffe07a", "#ffcf4d", "#f5b53a", "#e89b2c"]; // light from the top, as in the README's picture
const CREW = ["bram", "toma", "mira", "nixie", "mendel"];

function paintLogo(s, word, x, y, size) {
  const cells = (paint) => [...word].forEach((letter, i) => LETTERS[letter].forEach((row, r) => [...row].forEach((c, k) => c === "#" && paint(x + (i * 6 + k) * size, y + r * size, r))));
  cells((px, py) => s.rect(px - 1, py - 1, size + 2, size + 4, OUTLINE));
  cells((px, py) => s.rect(px, py + size, size, 2, "#7a4a12"));
  cells((px, py, r) => {
    s.rect(px, py, size, size, GOLD[r]);
    if (size > 3) s.rect(px, py, size, 1, withAlpha("#ffffff", 0.35));
  });
}

// info: { title, build, full (goes to full screen), sound, demo }, over the city that goes on behind it.
export function paintTitle(s, info, t = 0, still = false) {
  const { w, h } = s;
  // Darker towards the edges and behind the words, in the game's own dots.
  for (let y = 0; y < h; y += 1) {
    const edge = Math.min(y, h - 1 - y) / (h / 2);
    s.rect(0, y, w, 1, withAlpha("#0b0a12", 0.5 + 0.28 * (1 - edge)));
  }
  const size = Math.max(4, Math.min(9, Math.floor((w * 0.62) / 35)));
  const wide = 35 * size;
  const top = Math.round(h / 2 - 5 * size - 26);
  paintLogo(s, "LOXPER", Math.round((w - wide) / 2), top, size);

  // The crew under it, Sveta in the middle; they breathe, and now and then somebody blinks.
  const floor = top + 5 * size + 38;
  const step = Math.min(44, Math.floor(wide / 5));
  CREW.forEach((who, i) => {
    const robot = ROBOTS[who];
    const beat = still ? 0 : t + i * 1.7;
    const frame = still ? "rest" : beat % 5 < 0.15 ? "blink" : Math.floor(beat * 1.1) % 2 ? "breathe" : "rest";
    const x = Math.round(w / 2 + (i - 2) * step - robot.w / 2);
    s.rect(x + 1, floor - 1, robot.w - 2, 2, withAlpha(OUTLINE, 0.6));
    paintRobot(s, who, frame, x, floor - robot.h, {});
  });

  const middle = (label, y, color, font = "5x7") => outlinedText(s, label, Math.round((w - textWidth(label, font)) / 2), y, color, OUTLINE, { font });
  const fits = (label, font = "5x7") => {
    let out = label;
    while (out.length > 4 && textWidth(`${out}…`, font) > w - 24) out = out.slice(0, -1);
    return out === label ? label : `${out.trimEnd()}…`;
  };
  if (info.title) middle(fits(info.title), floor + 10, INK);
  if (info.build) middle(fits(info.build.toUpperCase(), "3x5"), floor + 23, "#6ff0dc", "3x5");
  const press = "PRESS SPACE";
  if (still || Math.floor(t * 1.6) % 4 !== 3) {
    const pw = textWidth(press) + 16;
    const px = Math.round((w - pw) / 2);
    box(s, px, floor + 36, pw, 15, "#fff1a8", OUTLINE);
    hline(s, px + 1, floor + 49, pw - 2, "#c9a85a");
    text(s, press, px + 8, floor + 40, OUTLINE);
  }
  const options = [["F", `FULL SCREEN ${info.full ? "ON" : "OFF"}`], ["N", `SOUND ${info.sound ? "ON" : "OFF"}`]];
  const each = ([key, label]) => textWidth(key, "3x5") + 6 + 4 + textWidth(label, "3x5");
  let x = Math.round((w - options.reduce((sum, o) => sum + each(o), 0) - 14) / 2);
  const y = Math.min(h - 16, floor + 62);
  for (const option of options) {
    const kw = textWidth(option[0], "3x5") + 6;
    box(s, x, y, kw, 10, "#3a3266", OUTLINE);
    text(s, option[0], x + 3, y + 3, "#fff1a8", { font: "3x5" });
    text(s, option[1], x + kw + 4, y + 3, "#c3b5de", { font: "3x5" });
    x += each(option) + 14;
  }
  // a few sparks rise past the title
  if (!still) for (let i = 0; i < 18; i += 1) {
    const px = Math.floor(noise(i, 3, 11) * w);
    const py = h - ((t * (6 + (i % 5) * 3) + noise(i, 7, 5) * h) % h);
    s.rect(px, Math.round(py), 1, 1, withAlpha(GOLD[i % 5], 0.7));
  }
}
