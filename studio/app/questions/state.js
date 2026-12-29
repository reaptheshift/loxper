/* The round that's shown, the answers so far, and the line to Studio's server */
/* at: intro, ask or list, while a round is open. step: another step they opened to look at, null for where the project is. needs: what's needed from
   them is open. change: what they want changed (steps.js says of what). doc, m, task, thing: what's open on that step.
   help: "what" explains the question, "ask" is the whole talk with the AI. heard: the answers they've seen already. drafts: what's typed and not sent */
export const ui = { at: "intro", i: 0, help: "", heard: null, open: [], step: null, needs: false, change: "", doc: "", m: null, task: "", thing: null, wrong: "", boarded: false, drafts: new Map() };
export let room = null, here = false, answers = {}, wall = { plan: null, docs: [], rounds: [], design: { screens: 0, colors: [], flows: [], now: 0 }, game: false };
export const round = () => room?.round, questions = () => round()?.questions ?? [], question = () => questions()[ui.i], answerOf = (q) => ({ picks: [], words: "", own: false, unsure: false, taken: false, ...answers[q.id] });
export const isAnswered = (q) => { const a = answerOf(q); return a.unsure || (q.kind === "options" ? a.picks.length > 0 || (a.own && !!a.words.trim()) : q.kind === "read" ? a.picks.length > 0 || !!a.words.trim() : !!a.words.trim()); };
export const left = () => questions().filter((q) => !isAnswered(q)), pickable = () => left().filter((q) => q.pick.length);
/** One question alone needs no way in and no list of answers */
export const single = () => questions().length === 1;

export const post = (way, body = {}) => fetch("/api/" + way, { method: "POST", body: JSON.stringify({ name: room.name, ...body }) }).then((r) => r.json()).catch(() => ({ error: "gone" }));
let unsaved = new Set(), soon = 0;
export function save() { clearTimeout(soon); if (!unsaved.size || !here) return Promise.resolve(); const some = Object.fromEntries([...unsaved].map((id) => [id, answers[id]])), were = unsaved; unsaved = new Set(); return post("answers", { answers: some }).then((r) => { if (r.error === "gone") were.forEach((id) => unsaved.add(id)); }); }
export function put(q, change, wait = 0) { answers[q.id] = { ...answerOf(q), ...change }; unsaved.add(q.id); clearTimeout(soon); if (wait) soon = setTimeout(save, wait); else save(); }
addEventListener("pagehide", () => { if (unsaved.size) navigator.sendBeacon("/api/answers", JSON.stringify({ name: room.name, answers: Object.fromEntries([...unsaved].map((id) => [id, answers[id]])) })); });

let wallIs = 0;
const news = (now, run) => { if (now.wall === wallIs) return; wallIs = now.wall; fetch("/api/wall").then((r) => r.json()).then((fresh) => { const was = wall; wall = fresh; run({ was }); }).catch(() => (wallIs = 0)); };
/** Calls run(news) with what changed: round (another one, or it was changed), and always for the rest */
export function listen(run, onWall) {
  const ears = new EventSource("/api/events");
  ears.onmessage = (e) => {
    const now = JSON.parse(e.data), was = room, other = !was || was.name !== now.name || was.sent !== now.sent, changed = !other && JSON.stringify(was.round) !== JSON.stringify(now.round);
    room = now; here = true;
    if (other) { answers = structuredClone(now.answers); unsaved.clear(); } else save();
    run({ other, changed }); news(now, onWall);
  };
  ears.onerror = () => { if (!here) return; here = false; run({ other: false, changed: false }); };
}
