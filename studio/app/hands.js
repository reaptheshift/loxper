/* Moving around the board: drag, scroll, pinch, keys */
import { byKey, cam, fly, move, stop, view, zoomAt } from "./camera.js";
import { frameCam } from "./frames.js";

const fingers = new Map(), FAR_ENOUGH = 5;
let drag = null, pinch = null, moved = false;
export const wasDragged = () => moved, isDragging = () => moved && fingers.size > 0;
const middle = ([a, b]) => ({ apart: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 });
const inView = (x, y) => { const r = view.getBoundingClientRect(); return [x - r.left, y - r.top]; };

view.addEventListener("pointerdown", (e) => {
  if (e.button > 1 || e.target.closest(".zoom")) return;
  stop(); fingers.set(e.pointerId, [e.clientX, e.clientY]); moved = false;
  if (fingers.size === 2) { pinch = { ...middle([...fingers.values()]), cam: { ...cam } }; moved = true; }
  else drag = { x: e.clientX, y: e.clientY, cam: { ...cam } };
});
addEventListener("pointermove", (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && fingers.size === 2) {
    const now = middle([...fingers.values()]), to = zoomAt((pinch.cam.z * now.apart) / pinch.apart, ...inView(pinch.x, pinch.y), pinch.cam);
    return move({ z: to.z, x: to.x + now.x - pinch.x, y: to.y + now.y - pinch.y });
  }
  if (!drag) return;
  const x = e.clientX - drag.x, y = e.clientY - drag.y;
  if (!moved && Math.hypot(x, y) < FAR_ENOUGH) return;
  moved = true; view.classList.add("held");
  move({ z: cam.z, x: drag.cam.x + x, y: drag.cam.y + y });
});
function lift(e) {
  fingers.delete(e.pointerId); pinch = drag = null; view.classList.remove("held");
  if (fingers.size === 1) { const [[x, y]] = fingers.values(); drag = { x, y, cam: { ...cam } }; }
}
addEventListener("pointerup", lift); addEventListener("pointercancel", lift);

view.addEventListener("wheel", (e) => {
  e.preventDefault(); stop();
  const lines = e.deltaMode === 1 ? 18 : 1;
  if (e.ctrlKey || e.metaKey) return move(zoomAt(cam.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * lines)) * 0.008), ...inView(e.clientX, e.clientY)));
  const sideways = e.shiftKey && !e.deltaX;
  move({ z: cam.z, x: cam.x - (sideways ? e.deltaY : e.deltaX) * lines, y: cam.y - (sideways ? 0 : e.deltaY) * lines });
}, { passive: false });
/* Safari has its own pinch */
let began = 1;
view.addEventListener("gesturestart", (e) => { e.preventDefault(); stop(); began = cam.z; });
view.addEventListener("gesturechange", (e) => { e.preventDefault(); move(zoomAt(began * e.scale, ...inView(e.clientX, e.clientY))); });

/* With the keyboard the board goes to the screen that's chosen */
view.addEventListener("focusin", (e) => {
  const f = e.target.closest(".frame")?.f;
  view.scrollTop = view.scrollLeft = 0;
  if (!f || !e.target.matches(":focus-visible")) return;
  const left = f.x * cam.z + cam.x, top = f.y * cam.z + cam.y;
  if (left < 0 || top < 0 || left + f.w * cam.z > view.clientWidth || top > view.clientHeight - 80) fly(frameCam(f));
});
export const onBoardKey = (e) => !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest(".panel, .top, .list, .box, .zoom") && byKey(e.key);
