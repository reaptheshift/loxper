/* Where the board is looked at from. Everything that moves the board goes through move() */
import { $, calm } from "./dom.js";

export const view = $(".view"), world = $(".world"), cam = { x: 0, y: 0, z: 0.3 }, bounds = { w: 1, h: 1 };
const moved = new Set(), rested = new Set();
export const onMove = (run) => moved.add(run), onRest = (run) => rested.add(run);

const MARGIN = 160, CLOSEST = 1;
const smallest = () => Math.min(0.12, everything().z), within = (n, low, high) => Math.min(high, Math.max(low, n));
let drawing = 0, flying = 0, resting = 0, going = false, sharp = 0, far = 0;

export function move(to) {
  const z = within(to.z, smallest(), CLOSEST);
  cam.z = z;
  cam.x = within(to.x, MARGIN - bounds.w * z, view.clientWidth - MARGIN);
  cam.y = within(to.y, MARGIN - bounds.h * z, view.clientHeight - MARGIN);
  drawing ||= requestAnimationFrame(() => {
    drawing = 0;
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
    if (!going) { going = true; world.style.willChange = "transform"; world.classList.add("going"); }
    clearTimeout(resting); resting = setTimeout(rest, 140);
    if (Math.abs(Math.log(cam.z / (sharp || 1e-9))) > 0.3) sharpen();
    moved.forEach((run) => run());
  });
}
/* While the board moves, the browser moves one finished picture of it. When it stops, everything is drawn sharp again */
function rest() { going = false; world.style.willChange = ""; world.classList.remove("going"); sharpen(); rested.forEach((run) => run()); }
function sharpen() {
  if (sharp === cam.z) return;
  sharp = cam.z;
  world.style.setProperty("--z", cam.z.toFixed(3));
  world.classList.toggle("tiny", cam.z < 0.16);
  /* The browser keeps the finished pictures of far screens as they were drawn. At another size they're made again, once */
  world.classList.remove("still-far"); clearTimeout(far); if (cam.z < 0.16) far = setTimeout(() => world.classList.add("still-far"), 60);
  $("#percent").textContent = Math.round(cam.z * 100) + "%";
}
export const isGoing = () => going, stop = () => cancelAnimationFrame(flying);

/* Zoom and place arrive together, so it feels like one move */
export function fly(to) {
  stop();
  if (calm.matches) return move(to);
  const from = { ...cam }, began = performance.now();
  const step = (now) => {
    const part = Math.min(1, (now - began) / 300), e = 1 - (1 - part) ** 3, z = from.z * (to.z / from.z) ** e;
    const k = to.z === from.z ? e : (z - from.z) / (to.z - from.z);
    move({ z, x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
    if (part < 1) flying = requestAnimationFrame(step);
  };
  flying = requestAnimationFrame(step);
}
/* The point under the mouse or between the fingers stays where it is */
export function zoomAt(z, px, py, from = cam) {
  z = within(z, smallest(), CLOSEST);
  const k = z / from.z;
  return { z, x: px - (px - from.x) * k, y: py - (py - from.y) * k };
}
export function everything() {
  const w = view.clientWidth, h = view.clientHeight - 50, z = Math.min(CLOSEST, (w - 60) / bounds.w, (h - 60) / bounds.h);
  return { z, x: (w - bounds.w * z) / 2, y: (h - bounds.h * z) / 2 };
}
export const toWorld = (x, y) => { const v = view.getBoundingClientRect(); return [(x - v.left - cam.x) / cam.z, (y - v.top - cam.y) / cam.z]; };

const STEP = 140;
export function byKey(key) {
  const w = view.clientWidth / 2, h = view.clientHeight / 2, closer = () => zoomAt(cam.z * 1.4, w, h), back = () => zoomAt(cam.z / 1.4, w, h);
  const to = { ArrowLeft: () => ({ ...cam, x: cam.x + STEP }), ArrowRight: () => ({ ...cam, x: cam.x - STEP }), ArrowUp: () => ({ ...cam, y: cam.y + STEP }), ArrowDown: () => ({ ...cam, y: cam.y - STEP }), "+": closer, "=": closer, "-": back, 0: everything }[key];
  if (to) fly(to());
  return !!to;
}
