/* What comes from Studio's server: what was asked and answered, and that a file of the app changed */
import { store } from "./dom.js";
import { app, change, links, nowUses, pick } from "./state.js";

export let room = { listening: false, talks: false, drawing: false, coming: [], works: [], items: [], problem: "" }, here = false;
const hearers = new Set();
/* Called with what's new: changed (the screens that are different now, and whether the style guide is: { routes, guide }), fresh (this request is answered), undone, back (Studio is there again) */
export const onRoom = (run) => hearers.add(run);
const tellAll = (news) => hearers.forEach((run) => run(news));
export const requests = () => room.items.filter((i) => i.state !== "canceled"), requestOf = (id) => room.items.find((i) => i.id === id), atWork = () => room.items.find((i) => i.state === "working");
/* A screen that isn't drawn yet, and one that's being changed right now */
export const isComing = (route) => room.coming.includes(route), isChanging = (route) => !isComing(route) && room.works.includes(route);

const onlyKnown = (look) => Object.fromEntries(Object.entries(look ?? {}).filter(([k, v]) => k in pick && typeof v === typeof pick[k]));
/* The flows, colors or fonts of the app are something else now: the board starts again, and stands where it stood. Only another part or another
   arrow is taken in without that */
const without = ({ links: _, ...rest }) => JSON.stringify(rest);
async function isSomethingElse() {
  const now = await fetch("/api/app").then((r) => r.json()).catch(() => null);
  if (!now || now.error) return false;
  if (without(now.app) !== without(app)) return true;
  nowUses(now.uses); links.splice(0, links.length, ...(now.app.links ?? []));
  return false;
}

const ears = new EventSource("/api/events");
ears.onmessage = async (e) => {
  const { changed, fresh, undone, ...state } = JSON.parse(e.data), back = !here;
  here = true; room = state;
  const answered = fresh && requestOf(fresh), taken = undone && requestOf(undone);
  if (answered?.look) change(onlyKnown(answered.look));
  if (taken?.look) change(Object.fromEntries(Object.keys(onlyKnown(taken.look)).map((k) => [k, k in taken.had ? taken.had[k] : pick[k]])));
  if (changed && !room.problem && (await isSomethingElse())) { store("again", Date.now()); return setTimeout(() => location.reload(), 350); }
  tellAll({ changed: (!room.problem && changed) || null, fresh, undone, back });
};
ears.onerror = () => { if (!here) return; here = false; room = { ...room, listening: false }; tellAll({}); };
