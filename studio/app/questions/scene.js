/* The place beside the questions, where the answers go. It moves with what really happens: an answer is written down and put away, somebody
   asks, speaks, or the agent reads. Drawn small, in the game's pixels, and shown two or three times as big */
import { $, calm } from "../dom.js";
import { FRAMES } from "../crew.js";
import { CAST } from "./cast.js";
import { SCENES } from "./scenes.js";

export const W = 168, H = 164;
const cast = { ...CAST, bojan: FRAMES.bojan }, box = document.createElement("figure"), canvas = document.createElement("canvas"), said = document.createElement("p"), g = canvas.getContext("2d");
box.className = "scene"; box.setAttribute("aria-hidden", "true"); canvas.width = W; canvas.height = H; box.append(said, canvas); document.body.prepend(box);
const shown = { which: "", events: [], last: null, quiet: 0 }, rows = new Map();
export const pen = {
  g, rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  /* A thing with the dark outline everything in the world has */
  thing(x, y, w, h, c, ring = "#16121f") { pen.rect(x, y, w, h, ring); pen.rect(x + 1, y + 1, w - 2, h - 2, c); },
  line(x0, y0, x1, y1, c, sag = 0) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) pen.rect(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + Math.sin((Math.PI * i) / n) * sag, 1, 1, c); },
  /* x is the middle, y where they stand */
  robot(who, pose, x, y, { flip = false, cut = 0 } = {}) {
    const r = cast[who], key = who + pose, one = r[pose] ?? r.rest, all = rows.get(key) ?? rows.set(key, typeof one === "string" ? one.split(" ") : one).get(key), w = all[0].length, left = Math.round(x - w / 2), top = Math.round(y - all.length);
    for (let j = 0; j < all.length - cut; j++) for (let i = 0; i < w; i++) { const c = r.ink[all[j][i]]; if (c) { g.fillStyle = c; g.fillRect(left + (flip ? w - 1 - i : i), top + j, 1, 1); } }
  },
};
const blink = (t, who) => (t + who.length * 1.7) % 4.6 < 0.16;
/* How somebody stands now: working, talking, listening, or just there */
export const poseOf = (who, doing, t) => (doing === "work" ? (Math.floor(t * 6) % 2 ? "work" : "work2") : doing === "talk" ? (Math.floor(t * 5) % 2 ? "talk" : "talk2") : doing === "sip" ? "sip" : blink(t, who) ? "blink" : "rest");

/** What happened: { kind: "answer", k: number of the question, ours, own } or { kind: "all" }. words is what Sveta says about it */
export function happen(event, words = "") { if (event) shown.events.push({ ...event, at: performance.now() / 1000 }); if (shown.events.length > 3) shown.events.shift(); if (words) tellIt(words); }
export function tellIt(words, stays = false) { said.textContent = words; said.classList.toggle("on", !!words); clearTimeout(shown.quiet); if (words && !stays) shown.quiet = setTimeout(() => said.classList.remove("on"), 3200); }

let view = () => null;
/** view() is what's true now: { n, done, groups: [[k, …], …], now, mode }. mode: ask, help, think, hear, read, over */
export function stageScene(which, look) {
  view = look;
  if (shown.which === which) return;
  shown.which = which; shown.scene = SCENES[which](); fit();
}
/* The question keeps at least 640 pixels, and the place beside it takes what's left, up to three times its size */
const fit = () => { const room = Math.min((innerWidth - 768) / W, (innerHeight - 190) / H); document.documentElement.style.setProperty("--times", Math.max(1.5, Math.min(3, Math.floor(room * 2) / 2))); };
addEventListener("resize", fit);
let before = 0;
function step(ms) {
  requestAnimationFrame(step);
  /* Twelve pictures a second is what this world moves at, and it leaves the computer alone */
  if (!shown.scene || document.hidden || ms - before < 80 || !box.getClientRects().length) return; before = ms;
  const now = view(); if (!now) return;
  const t = ms / 1000; shown.events = shown.events.filter((e) => t - e.at < 2.4);
  g.clearRect(0, 0, W, H); shown.scene(pen, { ...now, t: calm.matches ? 0 : t, hour: new Date().getHours() + new Date().getMinutes() / 60, events: calm.matches ? [] : shown.events.map((e) => ({ ...e, age: t - e.at })) });
}
requestAnimationFrame(step);
