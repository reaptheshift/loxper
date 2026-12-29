/* Where somebody is in planning. Five steps, one after the other: the idea, how it works, the plan, the design and the milestones. A step opens
   when there's something in it. What only they can do stands apart from all of them */
import { answerOf, isAnswered, question, questions, room, round, ui, wall } from "./state.js";

export const STEPS = ["idea", "rules", "plan", "design", "build"], PAPERS = ["product", "tech", "data", "look"];
export const plan = () => wall.plan, docs = () => wall.docs, needs = () => plan()?.needs ?? [], milestones = () => plan()?.milestones ?? [], milestone = (id) => milestones().find((m) => m.id === id);
export const isBuilt = (m) => ["built", "done"].includes(m.state), nextUp = () => { const by = (...states) => milestones().find((m) => states.includes(m.state)); return by("work") ?? by("yours") ?? by("built") ?? by("ready", "waits", "later"); }, counted = (m) => m.tasks.filter((x) => x.state === "built").length, openNeeds = () => needs().filter((n) => !n.done);
/** The design: "" not yet, "draws" while Bojan is at it, "yours" when it's open for them, "yes" after Confirm */
export const designIs = () => room?.design?.is ?? "";
/** They pressed Approve, and the agent hasn't written it down yet, or the plan waits for the screens. id: plan, or a milestone */
export const saidYes = (id) => (id === "plan" && !!plan()?.yes) || room.talk.some((one) => one.yes?.includes(id) && one.state !== "answered");
/** Milestones whose tasks wait for a yes */
export const waitsForYes = () => milestones().filter((m) => m.state === "yours" && !saidYes(m.id));
/** Is somebody being asked right now */
export const asking = () => !!round() && !room.sent && !room.closed;
/** The question is on the screen now, not another step */
export const onQuestion = () => asking() && !ui.step && !ui.needs && !ui.change && ui.at === "ask";
const lastSent = () => wall.rounds.at(-1), begun = () => !!plan() && (plan().approved || milestones().some((m) => m.state === "work" || isBuilt(m)));

/** The step the project is at: the one that's asked about, or what its files say */
export function nowStep() {
  if (asking()) return round().step;
  if (begun()) return "build";
  if (["draws", "yours"].includes(designIs()) && plan()) return "design";
  /* While the plan is being written, its papers come one by one */
  const last = lastSent(); if (plan() || (last?.step === "rules" && docs().some((d) => d.now > Date.parse(last.sent)))) return "plan";
  return last?.step === "rules" ? "rules" : "idea";
}
export const atStep = () => ui.step ?? nowStep();
export const steps = () => STEPS.filter((id) => id !== "design" || designIs() || !begun());
export const canOpen = (id) => ({ idea: true, rules: wall.rounds.some((r) => r.step === "rules") || (asking() && round().step !== "idea") || !!plan(), plan: !!plan() || nowStep() === "plan", design: !!designIs(), build: begun() || nowStep() === "build" })[id];
/** Nobody is asked anything, and there's nothing to look at yet: the agent is at work */
export const busy = () => !asking() && !room.closed && !room.look;

/** The milestone that's open, or null for all of them. "" in ui.m: they went back to the list */
export function openMilestone() {
  if (atStep() !== "build") return null;
  const about = round()?.step === "build" && !ui.step ? milestone((round().for || question()?.for || "").split("/")[0]) : null;
  return ui.m ? milestone(ui.m) ?? null : asking() && !ui.step ? about ?? null : ui.m === "" ? null : (busy() && about) || (["work", "yours", "built"].includes(nextUp()?.state) ? nextUp() : null);
}
/** Can the build start, and what's in the way (server/wall.mjs). null when everything is built */
export const start = () => plan()?.start ?? null, inTheWay = () => { const w = start()?.waits; return !!w && (w.plan || w.needs.length + w.tasks.length + w.yes.length > 0); };
/** The milestone whose tasks stand on the board: the open one, or the next one */
export const onTable = () => openMilestone() ?? nextUp() ?? milestones().at(-1) ?? null;
/** Milestones side by side in the order they're built: what stands under each other is built at the same time */
export function waves() {
  const all = milestones(), depth = new Map(), of = (m, seen = []) => { if (depth.has(m.id)) return depth.get(m.id); const n = seen.includes(m.id) ? 0 : Math.max(0, ...m.after.map((id) => { const before = all.find((one) => one.id === id && one !== m); return before ? of(before, [...seen, m.id]) + 1 : 0; })); depth.set(m.id, n); return n; };
  return all.reduce((list, m) => { (list[of(m)] ??= []).push(m); return list; }, []).filter(Boolean);
}
/** Where a task is, in one of eight words (words.js, taskIs) */
export const whereIs = (x, m) => (x.is === "todo" && ["ready", "work"].includes(m.state) && !m.needs.length && x.after.every((id) => milestones().every((one) => one.tasks.every((y) => y.id !== id || y.state === "built"))) ? "next" : x.is);

/** How far a milestone is on its own five steps: questions, tasks, their yes, built, they try it */
export const stageOf = (m) => ({ later: asking() && round().step === "build" && questions().some((q) => q.for.startsWith(m.id)) ? 0 : answers().some((q) => q.for.startsWith(m.id)) ? 1 : 0, yours: 2, ready: 3, waits: 3, work: 3, built: 4, done: 5 })[m.state];

const said = (q) => { const a = answerOf(q); return [...(q.kind === "read" ? [] : q.options.filter((o) => a.picks.includes(o.id)).map((o) => o.label)), a.words.trim()].filter(Boolean).join(". "); };
/** Every question with its answer: the rounds that were sent, and the one that's open, which changes with every tap */
export function answers() {
  const old = wall.rounds.filter((r) => r.name !== room?.name || room.sent);
  return [...old.flatMap((r) => r.questions.map((q) => ({ ...q, key: `${r.name}/${q.id}`, step: r.step, round: r.name, title: r.title, live: false }))),
    ...(asking() && !old.some((r) => r.name === room.name) ? questions().map((q) => ({ ...q, key: `${room.name}/${q.id}`, step: round().step, round: room.name, title: round().title, live: true, on: isAnswered(q), said: said(q), unsure: answerOf(q).unsure, right: q.kind === "read" && answerOf(q).picks.length > 0 })) : [])];
}
/** What they wrote about a document, a milestone or a thing only they can do, and what came back */
export const talkOf = (key) => room.talk.filter((one) => one.key === key);
/** Can the agent be told anything: it hears through the page's own rounds */
export const canSay = (connected) => connected && !!room.name && !room.closed;

/** The place the board stands in, and how far the building is: 0 to 5, whatever number of milestones there is */
export function placeNow() {
  const scene = ui.needs ? "needs" : atStep(); if (scene !== "build" || !milestones().length) return { scene, n: 0, level: 0 };
  const all = milestones(), part = (m) => (isBuilt(m) ? 1 : m.state === "work" && m.tasks.length ? (counted(m) / m.tasks.length) * 0.98 : 0), level = (all.reduce((n, m) => n + part(m), 0) / all.length) * 5;
  return { scene, n: all.every(isBuilt) ? 5 : Math.min(4, Math.floor(level + 1e-6)), level: all.every(isBuilt) ? 5 : Math.min(4.98, level) };
}
