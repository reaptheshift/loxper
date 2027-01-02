/* The pictures of the screens, which the server takes (server/shots.mjs). From a distance the board shows them instead of the running pages.
   They lie under the real screen, and stay there while it comes, so nothing is ever empty */
import { changes, onLook, post } from "./state.js";
import { onShots } from "./room.js";

let on = false, look = "", mine = JSON.stringify(changes()); // the look they were taken in, and the one that's worn here
const shots = new Map(), due = new Set(), lost = new Set(), hearers = new Set();
export const idOf = (f) => `${f.device} ${f.route}`;
export const onPictures = (run) => hearers.add(run);
export const hasPictures = () => on;
/* Taken, and only has to be painted: nobody opens the screen for that moment */
export const isArriving = (f) => on && look === mine && !due.has(idOf(f)) && shots.has(idOf(f)) && f.key !== shotOf(f).key && (f.failed ?? 0) < 3;
/* At the very start nobody knows yet whether there are any. Studio always answers, so the time is only for when it doesn't */
let known = false; export const isKnown = () => known;
setTimeout(() => { if (!known) { known = true; hearers.forEach((run) => run([])); } }, 4000);
export const shotOf = (f) => shots.get(idOf(f));
/* It shows the screen as it is now */
export const isFine = (f) => on && look === mine && !due.has(idOf(f)) && shots.has(idOf(f)) && f.key === shotOf(f).key;
/* One is on its way, so nobody has to open the screen only to measure it */
export const isComingSoon = (f) => on && (look !== mine || due.has(idOf(f)));
export const isDoing = (device) => on && (look !== mine || [...due].some((id) => id.startsWith(device + " ")));
onLook(() => { mine = JSON.stringify(changes()); });

function take({ on: can, whole, look: wears, set, due: waits, lost: gone }) {
  known = true; on = !!can; if (!on) { shots.clear(); due.clear(); }
  else {
    look = wears; if (whole) { due.clear(); lost.clear(); }
    for (const id of waits) { due.add(id); lost.delete(id); } for (const [id, one] of Object.entries(set)) { shots.set(id, one); due.delete(id); lost.delete(id); } for (const id of gone) { due.delete(id); lost.add(id); shots.delete(id); }
  }
  hearers.forEach((run) => run(Object.keys(set ?? {})));
}
/* While everything is being asked for, the news is kept too. What's newer than the answer is put on over it, and what's older is already in it */
let asking = 0, news = [];
onShots((what) => { if (asking) news.push(what); if (known || !what.on) take(what); });
function takeAll(all) { take(all); for (const one of news) if (one.n > all.n) take(one); if (!asking) news = []; }
/* Which size everybody sees, and what's in sight: that comes first */
let said = "", saying = 0, size = "";
export function wantPictures(all, seen, again = false) {
  const first = seen.map(idOf), now = JSON.stringify([all, first]); if (now === said && !again) return;
  said = now; if (again) size = "";
  clearTimeout(saying); saying = setTimeout(async () => { const whole = size !== all; size = all; if (whole) asking++; const came = await post("shots", { all, first, whole }); if (whole) asking--; if (came.error) { said = size = ""; if (!known) take({ on: false }); } else if (whole) takeAll({ set: {}, due: [], lost: [], ...came }); }, known ? 120 : 0);
}

/* Every screen has a small picture, always. The large one lies over it where somebody is near enough to see the difference. A new one is put in
   when it's ready to be painted, and the one before it leaves after that: from one moment to the next, without a gap */
let getting = 0; const AT_ONCE = 8, LARGE = 24, SMALL = 0.25;
export const isRoom = () => getting < AT_ONCE;
/* The small one isn't sharp enough from here on */
export const needsLarge = (z) => z * devicePixelRatio > SMALL * 1.3;
const coming = (f) => shotOf(f) && f.asks === shotOf(f).key;
export const isNew = (f) => !!shotOf(f) && f.key !== shotOf(f).key && !coming(f);
export const wantsLarge = (f) => isCurrent(f) && !f.large && !f.asksLarge;
const isCurrent = (f) => !!shotOf(f) && f.key === shotOf(f).key;
async function image(src, kind) { const img = new Image(); img.className = `shot ${kind}`; img.alt = ""; img.decoding = "sync"; img.draggable = false; img.src = "/shot/" + src; await img.decode(); return img; }
const swap = (old, img, place) => { place(img); if (old) requestAnimationFrame(() => requestAnimationFrame(() => old.remove())); };
export async function put(f, then) {
  const { key, src, small } = shotOf(f), both = !!f.large; getting++; f.asks = key;
  try {
    const [a, b] = await Promise.all([image(small, "small"), both && image(src, "large")]);
    if (shotOf(f)?.key !== key) return;
    const { pic, large } = f; f.pic = a; f.key = key; swap(pic, a, (img) => f.el.querySelector(".paper").prepend(img));
    f.large = b && large === f.large ? b : null; if (large) f.large ? swap(large, b, (img) => large.after(img)) : requestAnimationFrame(() => large.remove());
  } catch { setTimeout(() => { if ((f.failed = (f.failed ?? 0) + 1) < 3) { f.asks = ""; then(); } }, 1000); } finally { getting--; then(); }
}
export async function putLarge(f, then) {
  const { key, src } = shotOf(f); getting++; f.asksLarge = true;
  try { const img = await image(src, "large"); if (f.key === key && !f.large) { f.large = img; f.pic.after(img); } } catch { /* the small one stays */ } finally { f.asksLarge = false; getting--; then(); }
}
/* The ones somebody was near the longest ago go first */
export function dropLarge(frames) { const all = frames.filter((f) => f.large); if (all.length > LARGE) all.filter((f) => !f.near).sort((a, b) => a.last - b.last).slice(0, all.length - LARGE).forEach((f) => { f.large.remove(); f.large = null; }); }
