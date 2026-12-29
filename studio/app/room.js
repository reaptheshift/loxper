/* What comes from Studio's server: what was asked and answered, and that a file of the app changed */
import { store } from "./dom.js";
import { app, change, pick, uses } from "./state.js";

export let room = { listening: false, talks: false, drawing: false, items: [], problem: "" }, here = false;
const hearers = new Set();
/* Called with what's new: changed (files), fresh (this request is answered), undone, back (Studio is there again) */
export const onRoom = (run) => hearers.add(run);
const tellAll = (news) => hearers.forEach((run) => run(news));
export const requests = () => room.items.filter((i) => i.state !== "canceled"), requestOf = (id) => room.items.find((i) => i.id === id), atWork = () => room.items.find((i) => i.state === "working");

const onlyKnown = (look) => Object.fromEntries(Object.entries(look ?? {}).filter(([k, v]) => k in pick && typeof v === typeof pick[k]));
/* The flows, colors, fonts or links of the app are something else now: the board starts again, and stands where it stood */
const isSomethingElse = async () => { const now = await fetch("/api/app").then((r) => r.json()).catch(() => null); return !!now && !now.error && JSON.stringify([now.app, now.uses]) !== JSON.stringify([app, uses]); };

const ears = new EventSource("/api/events");
ears.onmessage = async (e) => {
  const { changed, fresh, undone, ...state } = JSON.parse(e.data), back = !here;
  here = true; room = state;
  const answered = fresh && requestOf(fresh), taken = undone && requestOf(undone);
  if (answered?.look) change(onlyKnown(answered.look));
  if (taken?.look) change(Object.fromEntries(Object.keys(onlyKnown(taken.look)).map((k) => [k, k in taken.had ? taken.had[k] : pick[k]])));
  if (changed && !room.problem && (await isSomethingElse())) { store("again", Date.now()); return setTimeout(() => location.reload(), 350); }
  tellAll({ changed: changed && !room.problem, fresh, undone, back });
};
ears.onerror = () => { if (!here) return; here = false; room = { ...room, listening: false }; tellAll({}); };
