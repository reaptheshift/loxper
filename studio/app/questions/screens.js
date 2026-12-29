/* How each screen is drawn: the way in, one question, the list of answers, and the moments in between */
import { esc } from "../dom.js";
import { logo, robot } from "../crew.js";
import { icon } from "../icons.js";
import { answerOf, isAnswered, left, pickable, question, questions, room, round, single, ui } from "./state.js";
import { voiced } from "./voice.js";
import { t } from "./words.js";

const CLOSE = [0, -1, 16, 31], STRIP = [2, 5, 12, 8], home = () => `<span class="home">${logo()}<span>Studio</span></span>`;
const paragraphs = (text) => esc(text).split(/\n+/).map((p) => `<p>${p}</p>`).join("");
const DOTS = `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;

/** Sveta close up, and what she says next to her: before a round, while she reads, at the end */
export function big(title, lead, { buttons = "", busy = false, poses = ["rest", "blink", "look"] } = {}) {
  return `<main class="step">${`<header>${home()}</header><div class="words"><h1 tabindex="-1">${esc(title)}</h1><p class="lead" aria-live="polite">${esc(lead)}${busy ? DOTS : ""}</p>${buttons ? `<div class="do">${buttons}</div>` : ""}</div>`}
    <figure class="close" aria-hidden="true"><span class="wide blinks">${robot("sveta", poses, CLOSE)}</span><span class="strip blinks">${robot("sveta", poses, STRIP)}</span></figure></main>`;
}
export function intro() {
  const n = questions().length, some = questions().some((q) => q.pick.length);
  return big(round().title, [round().say, questions().every((q) => q.kind === "open") ? t.how1 : t.how(n)].filter(Boolean).join(" "), { buttons: `<button type="button" class="main" data-do="start">${t.start}</button>${some ? `<button type="button" class="second" data-do="picks">${t.allPicks}</button>` : ""}` });
}

const field = (place, label, rows, value, hint = "") => `<textarea rows="${rows}" data-place="${place}" aria-label="${esc(label)}" ${hint ? `placeholder="${esc(hint)}"` : ""}>${esc(value)}</textarea>${voiced(place)}`;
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
  const q = question(), a = answerOf(q), last = ui.i === questions().length - 1, rest = pickable().filter((one) => one !== q || !isAnswered(q)).length, on = isAnswered(q);
  const next = q.kind === "read" && !a.own ? `<button type="button" class="second" data-do="different">${t.notRight}</button><button type="button" class="main" data-do="right">${t.right}</button>`
    : single() ? `<button type="button" class="main" data-do="send" ${on ? "" : "disabled"}>${t.send}</button>`
    : `<button type="button" class="${on ? "main" : "second"}" data-do="next">${!on ? t.skip : last || !left().length ? t.done : t.next}</button>`;
  return `${ui.i ? `<button type="button" class="second" data-do="back">${icon("back")}<span>${t.back}</span></button>` : ""}<span class="gap"></span>${rest > 0 && (questions().length > 2) ? `<button type="button" class="quiet" data-do="picks">${icon("star")}<span>${t.rest(rest)}</span></button>` : ""}${q.kind === "open" && !a.words.trim() ? `<button type="button" class="quiet" data-do="unsure" aria-pressed="${a.unsure}">${t.unsure}</button>` : ""}${next}`;
}
export const progress = () => questions().map((q, i) => `<i class="${isAnswered(q) ? "on" : ""} ${i === ui.i ? "now" : ""}"></i>`).join("");
export function ask() {
  const q = question(), a = answerOf(q), n = questions().length;
  return `<div class="ask"><div class="cells" aria-hidden="true">${single() ? "" : progress()}</div>
    <header class="bar">${home()}<span class="gap"></span>${single() ? "" : `<span class="count">${t.of(ui.i + 1, n)}</span><button type="button" class="quiet" data-do="list">${icon("list")}<span>${t.answers}</span></button>`}</header>
    <main class="question"><div class="turn"><h1 tabindex="-1">${esc(q.ask)}</h1>${q.say ? `<p class="lead">${esc(q.say)}</p>` : ""}
      ${q.kind === "read" ? "" : `<button type="button" class="quiet what-is" data-do="help" aria-expanded="${ui.help}">${icon("help")}<span>${q.explain ? t.what : t.talk}</span></button>`}
      ${q.kind === "options" ? choices(q, a) : q.kind === "read" ? reading(q, a) : openly(q, a)}</div></main>
    <figure class="beside" aria-hidden="true"><span class="blinks">${robot("sveta", ["rest", "blink"], CLOSE)}</span></figure>
    <footer class="foot">${foot()}</footer></div>`;
}

/** What the explanation says, and what was asked and answered about this question */
export function lines() {
  const q = question(), talk = room.talk.filter((one) => one.question === q.id && !one.voice);
  return `${q.explain ? `<div class="explain">${paragraphs(q.explain)}</div>` : ""}${talk.map((one) => `<div class="mine">${paragraphs(one.words)}</div><div class="hers">${one.answer ? paragraphs(one.answer) : room.listening || one.state === "working" ? `<p>${t.thinking}${DOTS}</p>` : `<p>${t.notNow}</p>`}</div>`).join("")}`;
}
export const help = () => `<header><span class="blinks">${robot("sveta", ["rest", "blink"], [2, 4, 12, 8])}</span><h2>Sveta</h2><button type="button" class="quiet" data-do="help" aria-label="${t.closeHelp}">${icon("x")}</button></header><div class="lines" tabindex="0" aria-live="polite">${lines()}</div>
  <form class="write">${field("help", t.askMe, 2, "", t.askMe)}<button type="submit" class="main" disabled>${t.sendAsk}</button></form>`;

const said = (q) => { const a = answerOf(q); return a.unsure ? t.unsure : [...(q.kind === "read" && a.picks.length ? [t.confirmed] : q.options.filter((o) => a.picks.includes(o.id)).map((o) => o.label)), a.words.trim()].filter(Boolean).join(". "); };
export function list() {
  const open = left().length; let group = null;
  const rows = questions().map((q, i) => {
    const start = q.group !== group ? `${group === null ? "" : "</ul>"}${(group = q.group) ? `<h2>${esc(group)}</h2>` : ""}<ul>` : "", on = isAnswered(q), ours = on && q.pick.length && answerOf(q).picks.join() === q.pick.join();
    return `${start}<li><button type="button" class="row ${on ? "" : "empty"}" data-do="go:${i}"><span class="n">${q.n}</span><span>${esc(q.ask)}</span><b>${ours ? icon("star") : ""}<span>${esc(on ? said(q) : t.none)}</span></b></button></li>`;
  }).join("");
  return `<div class="ask all"><header class="bar">${home()}<span class="gap"></span></header><main class="question"><div class="turn"><h1 tabindex="-1">${t.list}</h1><p class="lead">${t.listSay} ${questions().some((q) => q.pick.length) ? `<span class="ours">${icon("star")}${t.pick}</span>` : ""}</p><div class="rows">${rows}</ul></div></div></main>
    <footer class="foot"><button type="button" class="second" data-do="back">${icon("back")}<span>${t.back}</span></button><span class="gap"></span>${open ? `<button type="button" class="main" data-do="go:${questions().indexOf(left()[0])}">${t.left(open)}</button>` : `<button type="button" class="main" data-do="send">${t.send}</button>`}</footer></div>`;
}
