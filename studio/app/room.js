/* What comes from Studio's server: what was asked and answered, and that a file of the app changed */
import { store } from "./dom.js";
import { app, change, DESIGNER, links, nameOf, nowUses, pick } from "./state.js";

export let room = { listening: false, talks: false, drawing: false, writing: [], coming: [], works: [], at: {}, chats: [{ id: "c1", place: 1 }], items: [], problem: "" }, here = false;
const hearers = new Set();
/* Called with what's new: changed (the screens that are different now, and whether the style guide and the styles are: { routes, guide, styles }), fresh (this request is answered), undone, back (Studio is there again) */
export const onRoom = (run) => hearers.add(run);
const tellAll = (news) => hearers.forEach((run) => run(news));
export const requests = () => room.items.filter((i) => i.state !== "canceled"), requestOf = (id) => room.items.find((i) => i.id === id), atWork = (chat) => room.items.find((i) => i.state === "working" && (!chat || i.chat === chat));
/* Up to three conversations, each with a Bojan of its own. With more than one they have numbers */
export const chatOf = (id) => room.chats.find((c) => c.id === id) ?? room.chats[0], numbered = () => room.chats.length > 1, hisName = (chat) => (numbered() ? `${DESIGNER} ${chatOf(chat).place}` : DESIGNER);
export const isBusy = (chat) => room.items.some((i) => i.chat === chat && ["heard", "asked", "working"].includes(i.state));
/* Who's on this screen now, and the screens somebody is on */
export const whoIsOn = (route) => requestOf(room.at[route]), screensOf = (item) => Object.keys(room.at).filter((r) => room.at[r] === item.id && nameOf(r));
/* A screen that isn't drawn yet, and one that's being changed right now */
export const isComing = (route) => room.coming.includes(route), isChanging = (route) => !isComing(route) && room.works.includes(route);
/* One he writes right on the board. What's finished of it is seen all the time */
export const isWriting = (route) => !isComing(route) && !isChanging(route) && !!room.writing?.includes(route);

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
/* The pictures of the screens come on their own (pictures.js) */
export const onShots = (run) => ears.addEventListener("shots", (e) => run(JSON.parse(e.data)));
ears.onerror = () => { if (!here) return; here = false; room = { ...room, listening: false }; tellAll({}); };
