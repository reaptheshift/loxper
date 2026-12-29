/* The left side: the one thing to do now. A question, the list of all of them, what they've said already, the plan, the design, a milestone, or
   what's needed from them. What it's about stands on the board (wall.js) */
import { esc } from "../dom.js";
import { logo, robot } from "../crew.js";
import { icon } from "../icons.js";
import { answerOf, here, isAnswered, left, pickable, question, questions, room, round, single, ui, wall } from "./state.js";
import { answers, atStep, busy, canOpen, canSay, counted, designIs, docs, isBuilt, inTheWay, milestone, milestones, needs, nowStep, onQuestion, openMilestone, openNeeds, plan, saidYes, start, steps, talkOf, waitsForYes } from "./steps.js";
import { serviceIcon } from "./services.js";
import { linked, rich } from "../rich.js";
import { voiced } from "../voice.js";
import { t } from "./words.js";

export const DOTS = `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;
const paragraphs = (text) => esc(text).split(/\n+/).map((p) => `<p>${p}</p>`).join(""), gap = `<span class="gap"></span>`, lead = (html, live = "") => (html ? `<p class="lead" ${live}>${html}</p>` : "");
const button = (kind, what, words, more = "") => `<button type="button" class="${kind}" data-do="${what}" ${more}>${words}</button>`, main = (...given) => button("main", ...given), second = (...given) => button("second", ...given), back = (what = "back") => second(what, `${icon("back")}<span>${t.back}</span>`);

/* ---- The bar on top: the five steps, and what's needed from them, which is no step */
export function bar() {
  const at = atStep(), now = steps().indexOf(nowStep()), wait = openNeeds().length;
  return `<span class="home">${logo()}<span>Studio</span></span><ol>${steps().map((id, n) => { const on = id === at && !ui.needs, over = n < now || (id === "build" && milestones().length > 0 && milestones().every(isBuilt)); return `<li><button type="button" data-do="step:${id}" class="${canOpen(id) ? "past" : ""}" ${on ? 'aria-current="step"' : ""} ${canOpen(id) ? "" : "disabled"}>${over ? icon("tick") : ""}<span>${t.steps[id]}</span>${id !== "design" || on ? "" : designIs() === "draws" ? DOTS : designIs() === "yours" ? `<i class="new"></i>` : ""}</button></li>`; }).join("")}</ol>${needs().length ? `<button type="button" class="yours" data-do="needs" aria-pressed="${ui.needs}"><span>${t.needed}</span>${wait ? `<i>${wait}</i>` : icon("tick")}</button>` : ""}`;
}

/* On every screen, always in the same place. A dot says that an answer came while the panel was closed */
export const unheard = () => room.chat.some((one) => one.state === "answered" && !ui.heard?.has(one.id));
const askButton = () => `<button type="button" class="ask-ai ${unheard() ? "came-in" : ""}" data-do="askAi" aria-expanded="${ui.help === "ask"}">${icon("sparkle")}<span>${t.askAi}</span></button>`;
/* ---- One page of the left side. more says what of the step it is, side is what stands at the end of that line */
const page = ({ kind = t.steps[atStep()], more = "", side = "", title, body = "", foot = "", id = "" }) => `<div class="ask ${id}"><main class="question"><div class="turn"><div class="kind"><b>${esc(kind)}</b><span class="more">${more}</span>${side}${here && !room.closed ? askButton() : ""}<button type="button" class="quiet to-board" data-do="board">${icon("pin")}<span>${t.seeBoard}</span></button></div><h1 tabindex="-1">${esc(title)}</h1>${body}</div></main><footer class="foot">${foot}</footer></div>`;
const goOn = () => (ui.step || ui.needs || ui.change ? main("on", asking() ? t.toQuestions : t.goOn) : ""), asking = () => !!round() && !room.sent && !room.closed;
/** Between two rounds, and at the end */
export const big = (title, words, { working = false } = {}) => page({ title, body: lead(`<span>${esc(words)}</span>${working ? DOTS : ""}`, 'aria-live="polite"'), foot: "" });

/* What a question belongs to: a milestone, or the whole app */
const about = (q) => { const m = milestone((q?.for || round()?.for || "").split("/")[0]), o = m?.objectives.find((one) => one.id === q?.for.split("/")[1]); return m ? { kind: t.milestone(m.id), more: esc(o?.title ?? m.title) } : { kind: round().step === "rules" ? t.wholeApp : t.steps[round().step], more: esc(q?.group ?? "") }; };
export function intro() {
  const n = questions().length, some = questions().some((q) => q.pick.length), first = !wall.rounds.some((r) => r.step === round().step), open = questions().every((q) => q.kind === "open");
  return page({ ...about(null), more: "", title: round().title, body: `${lead(esc(round().say))}${first && round().step === "rules" ? lead(t.aboutAll) : round().step === "build" ? lead(t.aboutOne) : ""}${lead(open ? t.how1 : t.how(n))}`, foot: `${some ? second("list", t.allPicks) : ""}${gap}${main("start", t.start)}` });
}

/* ---- One question */
/** Every place to type has the microphone under it and a name of its own, so what's said lands where it was said for */
export const field = (place, label, rows, value = "", hint = "") => `<textarea rows="${rows}" data-place="${place}" aria-label="${esc(label)}" ${hint ? `placeholder="${esc(hint)}"` : ""}>${esc(value)}</textarea>${voiced(place)}`;
export const placeOf = (q) => `answer:${room.name}/${q.id}`;
const typed = (place, label, rows = 4, hint = t.typeOrSay) => `<div class="typed alone">${field(place, label, rows, ui.drafts.get(place) ?? "", hint)}</div>`;
function option(q, o, a) {
  const on = a.picks.includes(o.id), ours = q.pick.includes(o.id);
  return `<li><button type="button" class="option" data-do="choose:${o.id}" aria-pressed="${on}"><span class="key" aria-hidden="true">${on ? icon("tick") : o.id.toUpperCase()}</span><span class="what"><b>${esc(o.label)}</b>${o.say ? `<span>${esc(o.say)}</span>` : ""}${ours ? `<span class="ours">${icon("star")}<span><b>${t.pick}${o.id === q.pick[0] ? ":" : ""}</b>${o.id === q.pick[0] ? ` ${esc(q.why)}` : ""}</span></span>` : ""}</span></button>${on && o.words ? `<div class="typed"><p>${esc(o.words)}</p>${field(placeOf(q), o.words, 2, a.words)}</div>` : ""}</li>`;
}
const choices = (q, a) => `${q.many ? `<p class="many">${t.many}</p>` : ""}<ul class="options" role="group" aria-label="${esc(q.ask)}">${q.options.map((o) => option(q, o, a)).join("")}
    <li><button type="button" class="option" data-do="own" aria-pressed="${a.own}"><span class="key" aria-hidden="true">${icon("write")}</span><span class="what"><b>${t.else}</b></span></button>${a.own ? `<div class="typed">${field(placeOf(q), t.elseSay, 3, a.words, t.typeOrSay)}</div>` : ""}</li></ul>`;
export const parts = (list) => list.map((p) => `<section>${p.title ? `<h4>${esc(p.title)}</h4>` : ""}${p.text ? paragraphs(p.text) : ""}${p.list.length ? `<ul class="has">${p.list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</section>`).join("");
/* What's to confirm stands on the board. Where there's no room for a board, it's here */
const reading = (q, a) => `<p class="lead beside">${t.onBoard}</p><div class="read">${parts(q.read)}</div>${a.own ? `<div class="typed alone">${field(placeOf(q), t.wrongWhat, 4, a.words, t.wrongWhat)}</div>` : ""}`;
const openly = (q, a) => `<div class="typed alone">${field(placeOf(q), t.yours, 5, a.words, t.typeOrSay)}</div>${q.example ? `<p class="example"><b>${t.example}</b> ${esc(q.example)}</p>` : ""}`;

/** The buttons under a question. They change with the answer, the question above them doesn't */
export function foot() {
  const q = question(), a = answerOf(q), last = ui.i === questions().length - 1, on = isAnswered(q);
  const next = q.kind === "read" && !a.own ? `${second("different", t.notRight)}${main("right", t.right)}`
    : single() ? main("send", t.send, on ? "" : "disabled")
    : button(on ? "main" : "second", "next", !on ? t.skip : last || !left().length ? t.done : t.next);
  return `${ui.i ? back() : ""}${gap}${q.kind === "open" && !a.words.trim() ? button("quiet", "unsure", t.unsure, `aria-pressed="${a.unsure}"`) : ""}${next}`;
}
export function ask() {
  const q = question(), a = answerOf(q), n = questions().length, { kind, more } = about(q);
  return page({ kind, id: ui.help ? "helped" : "", more: [more, single() ? "" : `<span class="count">${t.of(ui.i + 1, n)}</span>`].filter(Boolean).join(" · "), side: single() ? "" : `<button type="button" class="quiet" data-do="list">${icon("list")}<span>${t.answers}</span></button>`, title: q.ask,
    body: `${lead(esc(q.say))}${q.explain ? `<button type="button" class="quiet what-is" data-do="help" aria-expanded="${ui.help === "what"}">${icon("help")}<span>${t.what}</span></button>` : ""}${q.kind === "options" ? choices(q, a) : q.kind === "read" ? reading(q, a) : openly(q, a)}`, foot: foot() });
}

/* What came back is read as text: words in bold, lists, and addresses that open beside this page. Nothing else of it is ever a tag */
/* What they decided while asking goes on only after a press, in the words they see */
const offer = (one) => { const back = talkOf(`ask:${one.id}`).at(-1); return typeof one.change !== "string" || !one.change ? "" : `<div class="offer"><p>${esc(one.change)}</p>${one.passed ? `<p class="passed">${back?.answer ? esc(back.answer) : t.passed}</p>` : canSay(here) ? `<button type="button" class="main" data-do="pass:${one.id}">${t.changeIt}</button>` : ""}</div>`; };
const reply = (one) => (one.answer ? rich(one.answer) + (one.state === "thinking" ? "" : offer(one)) : one.state === "thinking" || one.state === "working" || room.listening ? `<p>${one.doing === "web" ? t.lookingUp : one.doing === "files" ? t.readingIt : t.thinking}${DOTS}</p>` : `<p>${t.notNow}</p>`);
const answerLines = (list) => list.map((one) => `<div class="mine">${paragraphs(one.words)}</div><div class="hers">${reply(one)}</div>`).join("");
/** The explanation of a question with what was asked about it, or everything that was asked so far */
export function lines() {
  const q = ui.help === "what" ? question() : null, bojan = ui.help === "bojan", mine = q ? room.chat.filter((one) => one.round === room.name && one.question === q.id) : room.chat.filter((one) => !bojan || one.who === "bojan");
  return `${q ? `<div class="explain">${paragraphs(q.explain)}</div>` : mine.length ? "" : `<p class="first-words">${bojan ? t.bojanFirst : t.askFirst}</p>`}${answerLines(mine)}`;
}
export const help = () => `<header>${ui.help === "bojan" ? robot("bojan", ["rest", "blink"], [0, 0, 19, 14]) : icon("sparkle")}<h2>${ui.help === "bojan" ? "Bojan" : t.askAi}</h2><button type="button" class="quiet" data-do="closeHelp" aria-label="${t.closeHelp}">${icon("x")}</button></header><div class="lines" tabindex="0" aria-live="polite">${lines()}</div>
  <form class="write">${field("help", t.askMe, 1, "", t.askMe)}<button type="submit" class="main" disabled>${t.sendAsk}</button></form>`;

/* ---- All the questions of a round. What isn't answered yet comes first, each with what we'd take and why, so it can be read through and taken at
   once. One that's taken here stays where it is, so nothing moves under somebody's finger */
export const said = (q) => { const a = answerOf(q); return a.unsure ? t.unsure : [...(q.kind === "read" && a.picks.length ? [t.confirmed] : q.options.filter((o) => a.picks.includes(o.id)).map((o) => o.label)), a.words.trim()].filter(Boolean).join(". "); };
const ours = (q) => q.pick.map((id) => q.options.find((o) => o.id === id).label).join(". ");
export function list() {
  const open = questions().filter((q) => ui.open.includes(q.id)), answered = questions().filter((q) => !ui.open.includes(q.id)), more = pickable().length, rest = left(); let group = null;
  const waiting = open.map((q) => {
    const on = isAnswered(q), says = on ? `<span class="ours">${icon("tick")}<span>${esc(said(q))}</span></span>` : q.pick.length ? `<span class="ours">${icon("star")}<span><b>${esc(ours(q))}</b> ${esc(q.why)}</span></span>` : `<span class="ours none"><span>${q.kind === "open" ? t.ownWords : t.choose}</span></span>`;
    return `<li class="${on ? "taken" : ""}"><button type="button" class="row" data-do="go:${q.n - 1}"><span class="n">${q.n}</span><span class="what"><b>${esc(q.ask)}</b>${says}</span></button>${q.pick.length ? `<button type="button" class="take" data-do="take:${q.id}" aria-pressed="${on}" aria-label="${esc(`${t.take}: ${ours(q)}`)}">${on ? t.taken : t.take}</button>` : ""}</li>`;
  }).join("");
  const rows = answered.map((q) => {
    const start = q.group !== group ? `${group === null ? "" : "</ul>"}${(group = q.group) ? `<h3>${esc(group)}</h3>` : ""}<ul>` : "", mine = q.pick.length && answerOf(q).picks.join() === q.pick.join();
    return `${start}<li><button type="button" class="row two" data-do="go:${q.n - 1}"><span class="n">${q.n}</span><span>${esc(q.ask)}</span><b>${mine ? icon("star") : ""}<span>${esc(said(q))}</span></b></button></li>`;
  }).join("");
  const go = more ? main("picks", t.takeAll(more)) : rest.length ? main(`go:${rest[0].n - 1}`, t.left(rest.length)) : main("send", t.send), { kind } = about(null);
  return page({ kind, title: open.length ? t.open : t.list, body: `${open.length ? `<section class="waiting">${lead(questions().some((q) => q.pick.length) ? t.openSay : t.left(rest.length))}<ul>${waiting}</ul></section>` : ""}${answered.length ? `<section class="rows">${open.length ? `<h2>${t.list}</h2>` : ""}${lead(t.listSay)}${rows}</ul></section>` : ""}`, foot: `${back()}${gap}${go}` });
}

/* ---- Looking at a step nobody is asked about now */
function told() {
  const mine = answers().filter((q) => q.step === atStep() && !q.live), rounds = [...new Set(mine.map((q) => q.round))];
  return page({ more: t.decidedState, title: atStep() === "idea" ? t.told : t.decided, body: rounds.map((name) => { const some = mine.filter((q) => q.round === name); return `<section class="rows">${rounds.length > 1 ? `<h3>${esc(some[0].title)}</h3>` : ""}<ul>${some.map((q) => `<li><button type="button" class="row two" data-do="change:${esc(q.key)}"><span class="n">${q.n}</span><span>${esc(q.ask)}</span><b>${q.ours ? icon("star") : ""}<span>${esc(said1(q))}</span></b></button></li>`).join("")}</ul></section>`; }).join("") || lead(t.nothingYet), foot: `${gap}${goOn()}` });
}
export const said1 = (q) => (q.unsure ? t.unsure : [q.right ? t.confirmed : "", q.said].filter(Boolean).join(". "));
const ICONS = { prd: "text", tech: "work", db: "box", ms: "map" };
export const papersThere = () => [...docs().map((d) => d.id), ...(milestones().length ? ["ms"] : [])];
function thePlan() {
  const p = plan(), works = busy() && !p?.approved && designIs() !== "draws", there = papersThere(), open = ui.doc || (works ? "" : there[0]), yes = !!p && !p.approved && saidYes("plan"), can = !!p && !p.approved && !yes && !works && milestones().length > 0;
  const says = works ? `${esc(room.doing || t.writingSay)}${DOTS}` : yes ? `${wall.design.confirmed ? t.yesSay : t.yesEarly}${room.listening || p.yes ? "" : ` ${t.yesWaits}`}` : p?.approved ? t.approvedSay : wall.design.confirmed ? t.afterDesign : designIs() === "draws" ? t.draftDraws : room.doing && !ui.step ? esc(room.doing) : t.draftSay;
  const go = goOn(), approve = can && canSay(here) ? main("yes:plan", t.approve) : "";
  return page({ more: p?.approved ? t.approved : yes ? t.youSaidYes : t.draft, title: works ? t.writingPlan : wall.design.confirmed && !p?.approved && !yes ? t.isThisPlan : t.readPlan, body: `${lead(says, 'aria-live="polite"')}<div class="contents">${there.map((id) => `<button type="button" data-do="doc:${id}" aria-pressed="${id === open}">${icon(ICONS[id])}<span><b>${t.docs[id][0]}</b><span>${t.docs[id][1]}</span></span></button>`).join("")}</div>`,
    foot: `${open && canSay(here) ? second(`change:doc:${open}`, t.wrongHere) : ""}${gap}${approve ? go.replace('class="main"', 'class="second"') : go}${approve}` });
}
/* While Bojan draws, the page says so, and how far he is: what he reads, what he prepares, and the screens on his list */
function drawing() {
  const d = wall.design, at = d.screens ? 2 : d.begun ? 1 : 0, since = room.design.since ? new Date(room.design.since).toTimeString().slice(0, 5) : "";
  return page({ more: since ? t.bojanSince(since) : "", title: t.bojanDraws, id: "drawing", body: `<div class="bojan"><span class="paints">${robot("bojan", ["work", "work2"])}</span><p>${t.bojanSay}</p></div>
    <ol class="way" aria-live="polite">${t.bojanWay.map(([title, now], i) => `<li class="${i < at ? "ok" : i === at ? "at" : ""}"><span class="mark">${i < at ? icon("tick") : i + 1}</span><span><b>${title}${i === at ? DOTS : ""}</b>${i === at ? `<span>${i === 2 ? (d.coming ? t.bojanSoFar(d.screens - d.coming, d.screens) : t.bojanList(d.screens)) : now}</span>` : ""}</span></li>`).join("")}</ol>${room.doing && !room.look ? lead(esc(room.doing)) : ""}`, foot: `${second("step:plan", t.readMeanwhile)}${gap}${main("bojan", t.talkBojan)}` });
}
const theDesign = () => (designIs() === "draws" ? drawing() : page({ more: [wall.design.confirmed ? t.confirmedLook : "", wall.design.screens ? t.screens(wall.design.screens) : ""].filter(Boolean).join(" · "), title: t.lookAt, body: `${room.doing && !ui.step ? lead(`${esc(room.doing)}${busy() ? DOTS : ""}`, 'aria-live="polite"') : ""}${lead(wall.design.confirmed ? t.designYes : t.lookSay)}`, foot: `${goOn() ? goOn().replace('class="main"', 'class="second"') : second("bojan", t.talkBojan)}${gap}<a class="main" href="/design" target="_blank">${t.openDesign}</a>` }));

/* A milestone that waits for them: its questions, their yes, or their tour. The rest of its way is the build's */
function theMilestone(m) {
  const all = second("all", t.allMilestones), make = (title, says, foot = "") => page({ kind: t.milestone(m.id), more: esc(m.title), title, body: `${doing()}${says}`, foot: `${all}${gap}${foot || goOn()}` }), wrong = (words) => (canSay(here) ? second(`change:m:${m.id}`, words) : "");
  if (m.state === "later") return busy() && !ui.step && round()?.step === "build" ? make(t.plansTasks, lead(`${t.plansSay}${DOTS}`)) : make(t.laterTitle, lead(t.laterSay));
  if (m.state === "yours") return saidYes(m.id) ? make(t.youSaidYes, lead(`${t.yesSay}${room.listening ? "" : ` ${t.yesWaits}`}`)) : make(t.yoursTitle, lead(t.yoursSay(m.tasks.length)), `${wrong(t.wrongHere)}${canSay(here) ? main(`yes:${m.id}`, t.approveTasks(1)) : ""}`);
  if (m.state === "built") return make(t.builtTitle, lead(t.builtSay), wrong(t.found));
  return make(t.doneTitle(m.title), lead(t.doneSay));
}
const doing = () => (room.doing && !ui.step ? lead(`${esc(room.doing)}${busy() ? DOTS : ""}`, 'aria-live="polite"') : "");
const command = (words) => `<div class="command"><code>${esc(words)}</code><button type="button" class="second" data-do="copy:${esc(words)}">${t.build.copy}</button></div>`;
/* Everything that has to be there before the button works. What's left comes first, and says what to do about it */
function before(w) {
  const rows = [["plan", !w.plan, t.build.plan, w.plan ? t.build.planSay : t.build.ok, "step:plan"], ["needs", !w.needs.length, t.build.needs, w.needs.length ? t.build.needsSay(w.needs.length) : t.build.needsOk, "needs"], ["tasks", !w.tasks.length, t.build.tasks, w.tasks.length ? t.build.tasksSay(w.tasks.join(", ")) : t.build.tasksOk, w.tasks.length ? `open:${w.tasks[0]}` : ""], ["yes", !w.yes.length && !w.tasks.length, t.build.yes, w.yes.length ? (waitsForYes().length ? t.build.yesSay(w.yes.join(", ")) : t.youSaidYes) : w.tasks.length ? "" : t.build.ok, w.yes.length ? `open:${w.yes[0]}` : ""]].filter(([id]) => id !== "needs" || needs().length);
  return `<ul class="before">${rows.map(([, ok, title, says, to]) => { const inside = `<span class="mark">${ok ? icon("tick") : ""}</span><span><b>${title}</b>${says ? `<span>${esc(says)}</span>` : ""}</span>`; return `<li class="${ok ? "ok" : ""}">${ok || !to ? `<div>${inside}</div>` : `<button type="button" data-do="${to}">${inside}${icon("next")}</button>`}</li>`; }).join("")}</ul>`;
}
/* Everything is planned and only their yes is missing: one press for all of it */
const approveAll = () => { const all = waitsForYes(); return all.length && !start().waits.tasks.length && canSay(here) ? main("yes:all", t.approveTasks(all.length)) : ""; };
/* The whole build: what's in the way, the button, and how it's going */
function theBuild() {
  const s = start(), b = room.build, w = t.build, all = milestones().flatMap((m) => m.tasks), a = all.filter((x) => x.state === "built").length, make = (title, body, foot = "") => page({ more: esc(plan()?.title ?? ""), title, body: `${doing()}${body}`, foot: `${foot}${gap}${goOn().replace('class="main"', 'class="second"')}` });
  if (!s) return make(t.allBuilt, lead(t.allBuiltSay));
  /* What's in somebody's hands this minute */
  const hands = all.filter((x) => ["now", "review", "rework"].includes(x.is)).slice(0, 6), busyWith = hands.length ? `<ul class="hands">${hands.map((x) => `<li><span class="id">${x.id}</span><span>${esc(x.title)}<small>${t.taskIs[x.is]}</small></span></li>`).join("")}</ul>` : "";
  const again = inTheWay() ? "" : second("build", w.again), attach = `${lead(w.orType)}${command(`claude attach ${b.id}`)}`;
  if (b.is === "starts") return make(w.works, lead(`${w.starting}${DOTS}`, 'aria-live="polite"'));
  if (b.is === "works") return make(w.works, `${lead(w.worksSay(a, all.length), 'aria-live="polite"')}${busyWith}${attach}`, second("attach", w.open));
  if (b.is === "waits") return make(w.waits, `${lead(w.waitsSay, 'aria-live="polite"')}${attach}`, main("attach", w.open));
  if (b.is === "over") return make(w.over, `${lead(w.overSay(a, all.length), 'aria-live="polite"')}${attach}`, main("attach", w.open) + again);
  if (hands.length) return make(w.works, `${lead(w.worksSay(a, all.length), 'aria-live="polite"')}${busyWith}`);
  if (inTheWay()) return make(w.before, `${lead(w.beforeSay)}${before(s.waits)}`, approveAll() || main("build", w.start, "disabled"));
  const run = `/autopilot ${s.run}`, says = lead(w.readySay(s.tasks, s.milestones, s.first));
  if (!b.can) return make(w.ready, `${says}${lead(w.noClaude)}${command(run)}`);
  return make(w.ready, `${says}${lead(w.alone)}${ui.wrong ? `<p class="came wrong" role="alert">${esc(ui.wrong)}</p>` : ""}${lead(w.codeSay)}`, `${main("build", w.start)}<a class="second" href="vscode://anthropic.claude-code/open?prompt=${encodeURIComponent(run)}">${w.inCode}</a>`);
}
const theMilestones = () => { const m = openMilestone(); return m && !["ready", "waits", "work"].includes(m.state) ? theMilestone(m) : theBuild(); };
export const look = () => ({ idea: told, rules: told, plan: thePlan, design: theDesign, build: theMilestones })[atStep()]();

/* ---- Something they want changed, in their words. The agent does it, and says what it would take */
export const CHANGE = (what) => `change:${what}`;
export function change() {
  const what = ui.change, [kind, id] = what.split(":"), place = CHANGE(what), send = `${back("noChange")}${gap}${main("sendChange", t.sendIt, ui.drafts.get(place)?.trim() ? "" : "disabled")}`;
  if (kind === "doc") return page({ more: t.docs[id][0], title: t.whatWrong, body: typed(place, t.whatWrong), foot: send });
  if (kind === "m") { const m = milestone(id), title = m && isBuilt(m) ? t.whatFound : t.whatWrong; return page({ kind: t.milestone(id), more: esc(m?.title ?? ""), title, body: typed(place, title), foot: send }); }
  const q = answers().find((one) => one.key === what); if (!q) return look();
  const talk = talkOf(q.key); return page({ more: esc(q.group || q.title), title: q.ask, body: `<p class="was">${esc(said1(q)).replace(/\n/g, "<br>")}</p>${talk.length ? `<div class="talked">${answerLines(talk)}</div>` : ""}${canSay(here) ? typed(place, t.changeSay, 3, t.changeSay) : ""}`, foot: canSay(here) ? send : back("noChange") });
}

/* ---- What only they can do. It's a list of its own, apart from the questions, and the agent ticks it after it has checked */
/* Every step has its own sign that it worked, and after a check what was found there */
const step = (n) => (s, i) => { const found = n.checked?.steps[i + 1], is = n.done ? "yes" : found?.is ?? ""; return `${s.part ? `<li class="part">${esc(s.part)}</li>` : ""}<li class="${is}"><span class="mark">${is === "yes" ? icon("tick") : is === "no" ? icon("x") : i + 1}</span><span>${linked(s.text)}${s.see ? `<small>${t.youSee} ${esc(s.see)}</small>` : ""}${is === "no" ? `<em>${t.notYet}. ${esc(found.say)}</em>` : is === "you" ? `<em>${t.askYou}. ${esc(found.say)}</em>` : ""}</span></li>`; };
function howTo(n) {
  const asked = talkOf(`need:${n.id}`).at(-1), waits = asked && asked.state !== "answered";
  return `<div class="how">${n.steps.length ? `<ol>${n.steps.map(step(n)).join("")}</ol>` : n.done ? "" : `<p>${t.askHow}</p>`}${n.names.length ? `<div class="names"><p>${t.goesTo(esc(n.where))}</p>${n.names.map((one) => `<code>${esc(one)}</code>`).join("")}</div>` : ""}${n.cost ? `<p><b>${t.cost}</b> ${esc(n.cost)}</p>` : ""}${n.lead ? `<p><b>${t.lead}</b> ${esc(n.lead)}</p>` : ""}${asked?.answer && !n.done ? `<p class="came">${esc(asked.answer)}</p>` : ""}${!n.done && canSay(here) ? main(`did:${n.id}`, waits && room.listening ? `${t.checking}${DOTS}` : t.didIt, waits ? "disabled" : "") : ""}${waits && !room.listening ? `<p>${t.notNow}</p>` : ""}</div>`;
}
export function neededFrom() {
  const open = [...openNeeds()].sort((a, b) => !!b.lead - !!a.lead), all = needs(), wait = open.length, thing = ui.thing ?? open[0]?.id;
  return page({ kind: t.needed, more: t.thereNow(all.length - wait, all.length), title: wait ? t.needsLeft(wait) : t.allHere, body: `${lead(wait ? t.needsLead : t.allHereSay)}<ul class="howto">${[...open, ...all.filter((n) => n.done)].map((n) => {
    const on = thing === n.id, bad = !n.done && Object.values(n.checked?.steps ?? {}).some((x) => x.is === "no");
    return `<li class="${n.done ? "done" : bad ? "bad" : ""}"><button type="button" class="line" data-do="thing:${n.id}" aria-expanded="${on}"><span class="logo-of">${serviceIcon(n)}</span><span><b>${esc(n.name)}</b><span>${n.done ? (n.checked ? t.checkedOn(n.checked.at.slice(0, 10)) : t.isHere) : esc(n.what.charAt(0).toUpperCase() + n.what.slice(1))}</span></span><span class="when">${n.done ? icon("tick") : bad ? t.notYet : n.by.length ? t.before(n.by[0]) : ""}</span></button>${on ? howTo(n) : ""}</li>`; }).join("")}</ul>`, foot: `${gap}${goOn()}` });
}
