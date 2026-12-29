/* How each screen is drawn: the way in, one question, the list of answers, and the moments in between */
import { esc } from "../dom.js";
import { logo } from "../crew.js";
import { icon } from "../icons.js";
import { answerOf, isAnswered, left, pickable, question, questions, room, round, single, ui, wall } from "./state.js";
import { voiced } from "./voice.js";
import { t } from "./words.js";

const home = () => `<span class="home">${logo()}<span>Studio</span></span>`;
const paragraphs = (text) => esc(text).split(/\n+/).map((p) => `<p>${p}</p>`).join("");
/* Where the wall has no room beside the question, this opens it */
const toPlan = () => `<button type="button" class="quiet to-plan" data-do="whole">${icon("pin")}<span>${t.plan}</span></button>`;
/* Which milestone a question is for, once there are milestones */
export const forWhat = (q) => { const [mid, oid] = (q.for || "").split("/"), m = wall.plan?.milestones.find((one) => one.id === mid), o = m?.objectives.find((one) => one.id === oid); return m ? `<b>${m.id}</b> ${esc([m.title, o?.title].filter(Boolean).join(" · "))}` : ""; };
const DOTS = `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;

/** What Sveta says before a round, while he reads, and at the end. Beside it is the plan wall (wall.js) */
export function big(title, lead, { buttons = "", busy = false } = {}) {
  return `<main class="moment"><header class="bar">${home()}<span class="gap"></span>${toPlan()}</header><div class="words"><h1 tabindex="-1">${esc(title)}</h1><p class="lead" aria-live="polite">${esc(lead)}${busy ? DOTS : ""}</p>${buttons ? `<div class="do">${buttons}</div>` : ""}</div></main>`;
}
export function intro() {
  const n = questions().length, some = questions().some((q) => q.pick.length);
  return big(round().title, [round().say, questions().every((q) => q.kind === "open") ? t.how1 : t.how(n)].filter(Boolean).join(" "), { buttons: `<button type="button" class="main" data-do="start">${t.start}</button>${some ? `<button type="button" class="second" data-do="list">${t.allPicks}</button>` : ""}` });
}

export const field = (place, label, rows, value, hint = "") => `<textarea rows="${rows}" data-place="${place}" aria-label="${esc(label)}" ${hint ? `placeholder="${esc(hint)}"` : ""}>${esc(value)}</textarea>${voiced(place)}`;
function option(q, o, a) {
  const on = a.picks.includes(o.id), ours = q.pick.includes(o.id), open = on && o.words;
  return `<li class="${open ? "open" : ""}"><button type="button" class="option" data-do="choose:${o.id}" aria-pressed="${on}"><span class="key" aria-hidden="true">${on ? icon("tick") : o.id.toUpperCase()}</span><span class="what"><b>${esc(o.label)}</b>${o.say ? `<span>${esc(o.say)}</span>` : ""}${ours ? `<span class="ours">${icon("star")}<span><b>${t.pick}${o.id === q.pick[0] ? ":" : ""}</b>${o.id === q.pick[0] ? ` ${esc(q.why)}` : ""}</span></span>` : ""}</span></button>${open ? `<div class="typed"><p>${esc(o.words)}</p>${field("answer", o.words, 2, a.words)}</div>` : ""}</li>`;
}
function choices(q, a) {
  return `${q.many ? `<p class="many">${t.many}</p>` : ""}<ul class="options" role="group" aria-label="${esc(q.ask)}">${q.options.map((o) => option(q, o, a)).join("")}
    <li class="${a.own ? "open" : ""}"><button type="button" class="option" data-do="own" aria-pressed="${a.own}"><span class="key" aria-hidden="true">${icon("write")}</span><span class="what"><b>${t.else}</b></span></button>${a.own ? `<div class="typed">${field("answer", t.elseSay, 3, a.words, t.elseSay)}</div>` : ""}</li></ul>`;
}
const reading = (q, a) => `<div class="read">${q.read.map((p) => `<section>${p.title ? `<h2>${esc(p.title)}</h2>` : ""}${p.text ? paragraphs(p.text) : ""}${p.list.length ? `<ul>${p.list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}</section>`).join("")}</div>
  ${a.own ? `<div class="typed alone">${field("answer", t.wrongWhat, 4, a.words, t.wrongWhat)}</div>` : ""}`;
const openly = (q, a) => `<div class="typed alone">${field("answer", t.yours, 5, a.words)}</div>${q.example ? `<p class="example"><b>${t.example}</b> ${esc(q.example)}</p>` : ""}`;

/** The buttons under a question. They change with the answer, the question above them doesn't */
export function foot() {
  const q = question(), a = answerOf(q), last = ui.i === questions().length - 1, on = isAnswered(q);
  const next = q.kind === "read" && !a.own ? `<button type="button" class="second" data-do="different">${t.notRight}</button><button type="button" class="main" data-do="right">${t.right}</button>`
    : single() ? `<button type="button" class="main" data-do="send" ${on ? "" : "disabled"}>${t.send}</button>`
    : `<button type="button" class="${on ? "main" : "second"}" data-do="next">${!on ? t.skip : last || !left().length ? t.done : t.next}</button>`;
  return `${ui.i ? `<button type="button" class="second" data-do="back">${icon("back")}<span>${t.back}</span></button>` : ""}<span class="gap"></span>${q.kind === "open" && !a.words.trim() ? `<button type="button" class="quiet" data-do="unsure" aria-pressed="${a.unsure}">${t.unsure}</button>` : ""}${next}`;
}
export const progress = () => questions().map((q, i) => `<i class="${isAnswered(q) ? "on" : ""} ${i === ui.i ? "now" : ""}"></i>`).join("");
export function ask() {
  const q = question(), a = answerOf(q), n = questions().length;
  return `<div class="ask"><div class="cells" aria-hidden="true">${single() ? "" : progress()}</div>
    <header class="bar">${home()}<span class="gap"></span>${single() ? "" : `<span class="count">${t.of(ui.i + 1, n)}</span><button type="button" class="quiet" data-do="list">${icon("list")}<span>${t.answers}</span></button>`}${toPlan()}</header>
    <main class="question"><div class="turn"><p class="for">${forWhat(q)}</p><h1 tabindex="-1">${esc(q.ask)}</h1>${q.say ? `<p class="lead">${esc(q.say)}</p>` : ""}
      ${q.kind === "read" ? "" : `<button type="button" class="quiet what-is" data-do="help" aria-expanded="${ui.help}">${icon("help")}<span>${q.explain ? t.what : t.talk}</span></button>`}
      ${q.kind === "options" ? choices(q, a) : q.kind === "read" ? reading(q, a) : openly(q, a)}</div></main>
    <footer class="foot">${foot()}</footer></div>`;
}

/** What the explanation says, and what was asked and answered about this question */
export function lines() {
  const q = question(), talk = room.talk.filter((one) => one.question === q.id && !one.voice);
  return `${q.explain ? `<div class="explain">${paragraphs(q.explain)}</div>` : ""}${talk.map((one) => `<div class="mine">${paragraphs(one.words)}</div><div class="hers">${one.answer ? paragraphs(one.answer) : room.listening || one.state === "working" ? `<p>${t.thinking}${DOTS}</p>` : `<p>${t.notNow}</p>`}</div>`).join("")}`;
}
export const help = () => `<header><h2>Sveta</h2><button type="button" class="quiet" data-do="help" aria-label="${t.closeHelp}">${icon("x")}</button></header><div class="lines" tabindex="0" aria-live="polite">${lines()}</div>
  <form class="write">${field("help", t.askMe, 2, "", t.askMe)}<button type="submit" class="main" disabled>${t.sendAsk}</button></form>`;

export const said = (q) => { const a = answerOf(q); return a.unsure ? t.unsure : [...(q.kind === "read" && a.picks.length ? [t.confirmed] : q.options.filter((o) => a.picks.includes(o.id)).map((o) => o.label)), a.words.trim()].filter(Boolean).join(". "); };
const ours = (q) => q.pick.map((id) => q.options.find((o) => o.id === id).label).join(". ");
/* What isn't answered yet comes first, each with what we'd take and why, so it can be read through and taken at once. One that's taken here
   stays where it is, so nothing moves under somebody's finger */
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
  const main = more ? `<button type="button" class="main" data-do="picks">${t.takeAll(more)}</button>` : rest.length ? `<button type="button" class="main" data-do="go:${rest[0].n - 1}">${t.left(rest.length)}</button>` : `<button type="button" class="main" data-do="send">${t.send}</button>`;
  return `<div class="ask all"><header class="bar">${home()}<span class="gap"></span>${toPlan()}</header><main class="question"><div class="turn">${open.length ? `<section class="waiting"><h1 tabindex="-1">${t.open}</h1><p class="lead">${questions().some((q) => q.pick.length) ? t.openSay : t.left(rest.length)}</p><ul>${waiting}</ul></section>` : ""}
    ${answered.length ? `<section class="rows"><${open.length ? "h2" : 'h1 tabindex="-1"'}>${t.list}</${open.length ? "h2" : "h1"}><p class="lead">${t.listSay}</p>${rows}</ul></section>` : ""}</div></main>
    <footer class="foot"><button type="button" class="second" data-do="back">${icon("back")}<span>${t.back}</span></button><span class="gap"></span>${main}</footer></div>`;
}
