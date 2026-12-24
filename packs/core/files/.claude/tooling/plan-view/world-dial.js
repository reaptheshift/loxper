// Loxper world: the day and night dial. The sky of the hours to come moves past a sun that stays where it is, so one sees
// how far off the dark is; over it the day and the time, under it what comes next. Every place has its own sky and its own
// sun: a lantern under the mountain, the Earth over the moon. Pure painting.

import { box, noise, text, textWidth, OUTLINE, withAlpha } from "./world-art.js";
import { darkAt, nextChange } from "./world-day.js";

export const DIAL = { w: 80, h: 34 };
const MINUTES = 12; // a pixel of sky
const NOW = 17; // px from the strip's left edge
const STRIP = { x: 4, y: 12, w: 72, h: 11 };

// day, night: the sky · glow: between the two · sun, moon: which picture
const SKIES = {
  meadow: { day: "#8fd0f4", night: "#1c2452", glow: "#ff9a5c", sun: "sun", moon: "moon" },
  sand: { day: "#ffe2a4", night: "#1d2358", glow: "#f0693c", sun: "sun", moon: "moon" },
  snow: { day: "#cfe6fa", night: "#24346e", glow: "#f2a0b4", sun: "pale", moon: "moon" },
  neon: { day: "#b79ae6", night: "#181234", glow: "#ff5fa2", sun: "smog", moon: "moon" },
  rust: { day: "#e2b07a", night: "#2c1c34", glow: "#e2502c", sun: "smog", moon: "moon" },
  harbor: { day: "#9ddcec", night: "#16305c", glow: "#ffa46c", sun: "sun", moon: "moon" },
  orbit: { day: "#b4b8c6", night: "#141a3c", glow: "#6f78a8", sun: "star", moon: "earth" },
  cave: { day: "#b98a52", night: "#1a2440", glow: "#7a5a5e", sun: "lantern", moon: "crystal" },
  rift: { day: "#f2c8f4", night: "#2a1466", glow: "#ff7ac0", sun: "ring", moon: "spark" },
};
const INKS = { o: OUTLINE, y: "#ffd84a", Y: "#fff6c0", a: "#ff9a3c", w: "#ffffff", p: "#ffe9b8", P: "#ffd08a", r: "#ff7a4a", R: "#ffb08a", m: "#e8ecff", M: "#aab4e0", b: "#3d7bd9", B: "#8fd0ff", g: "#4ab06a", l: "#7a5230", t: "#5fe0d0", T: "#c8fff4", k: "#ffcf4d", v: "#c8fff4" };
const PICTURES = {
  sun: ["....a....", ".a.....a.", "...yyy...", "..yYYyy..", "a.yYyyy.a", "..yyyyy..", "...yyy...", ".a.....a.", "....a...."],
  pale: [".........", "...ppp...", "..pwwpp..", ".pwwpppp.", ".pwppppp.", ".ppppppP.", "..ppppP..", "...pPP...", "........."],
  smog: [".........", "...RRR...", "..RRRRR..", ".RRRRRRR.", ".rrrrrrr.", ".rRRRRRr.", "..rrrrr..", "...rrr...", "........."],
  star: ["....w....", "....w....", "...www...", "..wwwww..", "wwwwwwwww", "..wwwww..", "...www...", "....w....", "....w...."],
  lantern: ["...lll...", "..l...l..", "..lllll..", "..lkkkl..", "..kYYYk..", "..kYYYk..", "..lkkkl..", "..lllll..", "........."],
  ring: [".........", "...kkk...", "..k...k..", ".k.....k.", ".k..w..k.", ".k.....k.", "..k...k..", "...kkk...", "........."],
  earth: [".........", "...BBB...", "..BggBb..", ".BBggbbb.", ".BgBbbgb.", ".bbbbggb.", "..bbgbb..", "...bbb...", "........."],
  crystal: ["....T....", "...TTt...", "...Ttt...", "..TTttt..", "..Ttttt..", "..Ttttt..", "...ttt...", "..lllll..", "........."],
  spark: ["....v....", "....v....", "....v....", "...vwv...", "vvvwwwvvv", "...vwv...", "....v....", "....v....", "....v...."],
};
// The moon grows and wanes with the days: how many of its columns are lit, and from which side.
function moonOf(day) {
  const phase = (day + 2) % 8;
  const full = ["...mmm...", "..mmmmm..", ".mmmMmmm.", ".mMmmmmm.", ".mmmmmMm.", "..mMmmm..", "...mmm..."];
  const lit = [1, 3, 5, 7, 7, 5, 3, 2][phase];
  return [".........", ...full.map((row) => [...row].map((c, x) => (c === "." ? "." : (phase < 4 ? x > 7 - lit : x < 1 + lit) ? c : "n")).join("")), "........."];
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a, b, k) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * k));
function skyAt(place, hour) {
  const sky = SKIES[place] ?? SKIES.meadow;
  const dark = darkAt(place, ((hour % 24) + 24) % 24);
  const between = 1 - Math.abs(dark * 2 - 1);
  return { dark, top: mix(mix(sky.day, sky.night, dark), sky.glow, between * 0.35), low: mix(mix(sky.day, sky.night, dark), sky.glow, between * 0.95) };
}

const inWords = ({ to, hours }) => (hours < 1 ? `${to} in ${Math.max(5, Math.round((hours * 60) / 5) * 5)} min` : `${to} in ${Math.round(hours)} h`).toUpperCase();

/** time: world.time · place · x, y: the panel's corner. */
export function paintDial(s, time, place, x, y) {
  const sky = SKIES[place] ?? SKIES.meadow;
  box(s, x, y, DIAL.w, DIAL.h, "#16121fdd", null);
  text(s, `DAY ${time.day}`, x + 4, y + 4, "#fff1a8", { font: "3x5" });
  text(s, time.text, x + DIAL.w - 4 - textWidth(time.text, "3x5"), y + 4, "#ffffff", { font: "3x5" });
  const [sx, sy] = [x + STRIP.x, y + STRIP.y];
  box(s, sx - 1, sy - 1, STRIP.w + 2, STRIP.h + 2, OUTLINE, null);
  const now = Math.floor((time.hour * 60) / MINUTES);
  for (let i = 0; i < STRIP.w; i += 1) {
    const column = now + i - NOW; // of the sky, so its stars move with it
    const { dark, top, low } = skyAt(place, (column * MINUTES) / 60);
    s.rect(sx + i, sy, 1, 6, top);
    s.rect(sx + i, sy + 6, 1, 5, low);
    if (dark > 0.7) {
      const n = ((column % 120) + 120) % 120;
      const star = noise(n, 3, 17);
      if (star < 0.2) s.px(sx + i, sy + 1 + Math.floor(noise(n, 8, 5) * 8), place === "cave" ? "#3f9c98" : star < 0.06 ? "#ffffff" : "#8f9ad0");
    }
    if (((column % 30) + 30) % 30 === 0) s.rect(sx + i, sy + STRIP.h - 2, 1, 2, withAlpha("#ffffff", 0.55)); // every six hours
  }
  const night = time.dark >= 0.5;
  const picture = night && sky.moon === "moon" ? moonOf(time.day) : PICTURES[night ? sky.moon : sky.sun];
  picture.forEach((row, j) => [...row].forEach((c, i) => {
    if (c !== ".") s.px(sx + NOW - 4 + i, sy + 1 + j, c === "n" ? "#39406e" : INKS[c]);
  }));
  const words = inWords(nextChange(place, time.hour));
  text(s, words, x + Math.round((DIAL.w - textWidth(words, "3x5")) / 2), y + 26, night ? "#aab4e0" : "#93a1b2", { font: "3x5" });
}
