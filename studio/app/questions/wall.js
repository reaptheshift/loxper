/* What hangs on the plan wall: the idea with every answer so far, the milestones with their objectives (when there are any) and tasks, and the
   place for the design. Beside a question one of them is open at a time. The whole plan shows all of them next to each other */
import { $, $$, actions, appear, esc, say } from "../dom.js";
import { robot } from "../crew.js";
import { icon } from "../icons.js";
import { happen, pinOf, repaint, tellIt } from "./scene.js";
import { field, said } from "./screens.js";
import { answerOf, isAnswered, post, question, questions, room, round, ui, wall } from "./state.js";
import { t } from "./words.js";

const box = document.createElement("section"); box.className = "wall"; box.dataset.size = "side"; box.dataset.edge = "left";
box.innerHTML = `<canvas class="paint" aria-hidden="true"></canvas><header class="signs"></header><div class="board"></div><canvas class="crew" aria-hidden="true"></canvas><p class="says" aria-hidden="true"></p><aside class="sheet" hidden></aside>`;
document.body.insertBefore(box, $(".help")); export { box as wallBox };
const board = $(".board", box), sheet = $(".sheet", box), signs = $(".signs", box), wide = matchMedia("(min-width: 861px)"), beside = matchMedia("(min-width: 1081px)");

const plan = () => wall.plan, milestones = () => plan()?.milestones ?? [], milestone = (id) => milestones().find((m) => m.id === id);
/** Is somebody being asked right now */
export const asking = () => !!round() && !room.sent && !room.closed;
/* Every question with its answer: the rounds that were sent, and the one that's open, which changes with every tap */
function answers() {
  const old = wall.rounds.filter((r) => r.name !== room?.name || room.sent), open = round() && !old.some((r) => r.name === room.name);
  return [...old.flatMap((r) => r.questions.map((q) => ({ ...q, key: `${r.name}/${q.id}`, round: r.name, title: r.title, live: false }))),
    ...(open ? questions().map((q) => ({ id: q.id, n: q.n, for: q.for, group: q.group, ask: q.ask, key: `${room.name}/${q.id}`, round: room.name, title: round().title, live: true, on: isAnswered(q), said: said(q), unsure: answerOf(q).unsure, right: q.kind === "read" && answerOf(q).picks.length > 0 })) : [])];
}
const partOf = (q) => { const id = q?.for?.split("/")[0]; return id && milestone(id) ? id : "idea"; };
const nextUp = () => milestones().find((m) => ["yours", "ready", "work"].includes(m.state)) ?? milestones().find((m) => !["built", "done"].includes(m.state)) ?? milestones()[0];
const chosen = () => (ui.part && (["idea", "design"].includes(ui.part) || milestone(ui.part)) ? ui.part : asking() ? partOf(question()) : nextUp()?.id ?? "idea");

const NEWS = { later: "wait", yours: "you", ready: "go", waits: "wait", work: "go", built: "ok", done: "ok" };
const counted = (m) => m.tasks.filter((x) => x.state === "built").length;
const inShort = (m) => (m.state === "ready" && m.needs.length ? t.needs(m.needs.length) : m.state === "waits" ? t.after(m.waits.join(", ")) : m.state === "work" ? t.work(counted(m), m.tasks.length) : m.state === "later" && !plan().approved ? t.draft : t.states[m.state]);
const inFull = (m) => (m.state === "waits" ? t.waitsSay(m.waits.join(", ")) : m.state === "yours" ? t.yoursSay(m.tasks.length) : m.state === "later" ? (plan().approved ? t.laterSay : t.draftSay) : m.state === "work" ? t.workSay(counted(m), m.tasks.length) : t.long[m.state === "ready" && m.needs.length ? "needs" : m.state]);
const mark = (m) => `<span class="state ${m.state === "ready" && m.needs.length ? "you" : NEWS[m.state]}">${NEWS[m.state] === "ok" ? icon("tick") : "<i></i>"}<span>${esc(inShort(m))}</span></span>`;

function noteOf(q, pin) {
  const now = q.live && asking() && q.id === question()?.id, words = q.unsure ? t.unsure : [q.right ? t.confirmed : "", q.right && q.live ? "" : q.said].filter(Boolean).join(". ");
  return `<li><button type="button" class="note ${q.on ? "" : "blank"} ${now ? "now" : ""}" style="--pin:${pinOf(pin)}" data-key="q:${esc(q.key)}" data-do="note:${esc(q.key)}" ${now ? 'aria-current="true"' : ""}>${q.on ? `<b>${esc(words)}</b>` : ""}<span>${q.on ? "" : `<i>${q.n}</i>`}${esc(q.ask)}</span></button></li>`;
}
/* Answers stand under the heading they were asked under */
function notes(list, from = 0) {
  const groups = new Map(); for (const q of list) groups.set(q.group, [...(groups.get(q.group) ?? []), q]);
  return [...groups].map(([name, some], i) => `<section class="group">${name ? `<h4>${esc(name)}</h4>` : ""}<ul class="notes">${some.map((q) => noteOf(q, i + from)).join("")}</ul></section>`).join("");
}
/* The rounds before are piles, so the board isn't full of what's settled. The last one is open */
function idea(all) {
  const mine = all.filter((q) => partOf(q) === "idea"), rounds = [...new Set(mine.map((q) => q.round))]; if (!rounds.length) return `<p class="empty">${t.noAnswers}</p>`;
  return rounds.map((name, i) => {
    const some = mine.filter((q) => q.round === name), open = ui.piles.has(name) !== (i === rounds.length - 1);
    return rounds.length === 1 ? notes(some) : `<section class="pile"><button type="button" class="fold" data-do="pile:${esc(name)}" aria-expanded="${open}">${icon("fold")}<b>${esc(some[0].title)}</b><span>${t.answered(some.filter((q) => q.on).length)}</span></button>${open ? notes(some, i) : ""}</section>`;
  }).join("");
}
const taskOf = (m) => (x) => `<li><button type="button" class="task ${x.state}" data-key="t:${x.id}" data-do="task:${m.id}/${x.id}"><span class="id">${x.state === "built" ? icon("tick") : x.id}</span><span>${esc(x.title)}</span></button></li>`;
/* With objectives the tasks stand under them. A small project has none, and its tasks hang right under the milestone */
function inside(m, all) {
  const mine = all.filter((q) => partOf(q) === m.id), tasks = (list) => (list.length ? `<ul class="tasks">${list.map(taskOf(m)).join("")}</ul>` : ""), known = new Set(m.objectives.map((o) => `${m.id}/${o.id}`));
  const parts = m.objectives.map((o, i) => `<section class="goal"><h4><span class="id">${o.id}</span>${esc(o.title)}</h4>${tasks(m.tasks.filter((x) => x.objective === o.id))}${notes(mine.filter((q) => q.for === `${m.id}/${o.id}`), i)}</section>`).join("");
  const own = m.tasks.filter((x) => !x.objective), rest = mine.filter((q) => !known.has(q.for)), empty = !m.tasks.length && !m.objectives.length;
  const asked = asking() && partOf(question()) === m.id, settled = rest.length ? notes(rest) : "";
  return `${asked ? settled : ""}${empty && m.has.length ? `<section class="group"><h4>${t.has}</h4><ul class="has">${m.has.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}${own.length ? `<section class="goal"><h4>${t.tasks}</h4>${tasks(own)}</section>` : ""}${parts}${asked ? "" : settled}`;
}
const about = (m) => `<p class="how">${esc(inFull(m))}</p>${m.needs.length && !["built", "done"].includes(m.state) ? `<div class="needs-you"><b>${t.fromYou}</b><ul>${m.needs.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}${m.say ? `<p>${esc(m.say)}</p>` : ""}`;
function design() {
  const d = wall.design, inIt = d.open ? `<span class="swatches">${d.colors.map((c) => `<i style="background:${c}"></i>`).join("")}</span><img src="/design.png?${d.now}" alt="">` : `<span class="nothing">${robot("bojan")}</span>`;
  return `<div class="frame ${d.open ? "" : "waiting"}">${inIt}</div><p>${d.open ? `${d.screens ? t.screens(d.screens) + " " : ""}${d.confirmed ? t.designYes : t.designOpen}` : t.designLater}</p>${d.open ? `<a class="go-to" href="/design" target="_blank">${icon("wide")}<span>${t.openDesign}</span></a>` : ""}`;
}
/* The heading of each part. It's also what's pressed to open it */
function head(id, all, open) {
  const m = milestone(id), mine = all.filter((q) => partOf(q) === id), here = asking() && partOf(question()) === id, press = ui.whole && wide.matches ? (m ? `about:${id}` : "") : `part:${id}`;
  const inIt = `<span class="name">${m ? `<span class="id">${id}</span>` : ""}<b>${esc(m ? m.title : id === "idea" ? t.idea : t.design)}</b></span>${m ? mark(m) : id === "idea" ? `<span class="state ${mine.length && mine.every((q) => q.on) ? "ok" : "wait"}">${mine.length && mine.every((q) => q.on) ? icon("tick") : "<i></i>"}<span>${t.answered(mine.filter((q) => q.on).length)}</span></span>` : `<span class="state ${wall.design.confirmed ? "ok" : wall.design.open ? "you" : "wait"}">${wall.design.confirmed ? icon("tick") : "<i></i>"}<span>${wall.design.confirmed ? t.confirmedDesign : wall.design.open ? t.toSee : t.comesLater}</span></span>`}${here ? `<span class="here">${t.here}</span>` : ""}`;
  return press ? `<button type="button" class="part" data-key="m:${id}" data-do="${press}" ${press.startsWith("part") ? `aria-pressed="${open}"` : ""}>${inIt}</button>` : `<div class="part" data-key="m:${id}">${inIt}</div>`;
}
/* Before there's a plan, its place is there already, and says when it's filled */
const later = () => `<div class="part soon"><span class="name"><b>${t.milestones}</b></span><span class="state wait"><i></i><span>${t.comesLater}</span></span></div>`;
function drawBoard() {
  const all = answers(), ids = ["idea", ...milestones().map((m) => m.id), "design"];
  if (ui.whole && wide.matches) return `<div class="columns">${ids.map((id) => `<section class="column ${id === "idea" && !milestones().length ? "broad" : ""}" data-roll="${id}">${head(id, all)}<div class="inside">${id === "idea" ? idea(all) : id === "design" ? design() : inside(milestone(id), all) || `<p class="empty">${esc(milestone(id).say)}</p>`}</div></section>${id === "idea" && !milestones().length ? `<section class="column">${later()}<p class="empty">${t.milestonesLater}</p></section>` : ""}`).join("")}</div>`;
  const id = chosen(), m = milestone(id);
  return `<div class="parts">${ids.map((one) => head(one, all, one === id) + (one === "idea" && !milestones().length ? later() : "")).join("")}</div><div class="open" data-roll="${id}">${m ? (asking() && partOf(question()) === id ? inside(m, all) : `<div class="about">${about(m)}</div>${inside(m, all)}`) : id === "design" ? design() : idea(all)}</div>`;
}
function overall() {
  const list = milestones(), can = list.filter((m) => m.state === "ready" && !m.needs.length).map((m) => m.id), yours = list.filter((m) => m.state === "yours").map((m) => m.id), at = list.filter((m) => m.state === "work").map((m) => m.id), first = list.filter((m) => m.state === "ready" && m.needs.length).map((m) => m.id);
  return !plan() ? t.noPlan : !plan().approved ? t.draftSay : list.length && list.every((m) => ["built", "done"].includes(m.state)) ? t.allBuilt : [at.length && t.atWork(at.join(", ")), can.length && t.canBuild(can.join(", ")), first.length && t.needFirst(first.join(", ")), yours.length && t.waitYou(yours.join(", "))].filter(Boolean).join(" ") || t.nextPlan;
}
const drawSigns = () => `${ui.whole ? `<div class="title"><h2 tabindex="-1">${esc(plan()?.title || t.plan)}</h2><p>${esc(overall())}</p></div>` : ""}<span class="gap"></span>${wall.design.open ? `<a class="sign" href="/design" target="_blank">${icon("color")}<span>${t.design}</span></a>` : ""}${wall.game ? `<a class="sign" href="/game" target="_blank">${icon("map")}<span>${t.game}</span></a>` : ""}${ui.whole ? `<button type="button" class="sign on" data-do="whole">${icon(asking() ? "back" : "smaller")}<span>${asking() ? t.toQuestions : t.smaller}</span></button>` : `<button type="button" class="sign" data-do="whole">${icon("full")}<span>${t.wholePlan}</span></button>`}`;

/* One note, one task or one milestone, read in peace */
function drawSheet() {
  const [kind, ...rest] = (ui.sheet ?? "").split(":"), id = rest.join(":"), top = (small, title) => `<header><div><p>${small}</p><h2 tabindex="-1">${esc(title)}</h2></div><button type="button" class="quiet" data-do="shut" aria-label="${t.closeHelp}">${icon("x")}</button></header>`;
  if (kind === "about" && milestone(id)) { const m = milestone(id); return `${top(m.id, m.title)}<div class="text">${mark(m)}${about(m)}${m.has.length ? `<h3>${t.has}</h3><ul class="has">${m.has.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div>`; }
  if (kind === "task") { const [mid, tid] = id.split("/"), m = milestone(mid), x = m?.tasks.find((one) => one.id === tid), o = m?.objectives.find((one) => one.id === x?.objective); return x ? `${top(`${esc(x.id)} · ${esc([m.title, o?.title].filter(Boolean).join(" · "))}`, x.title)}<div class="text"><p class="how">${t.taskIs[x.state]}</p>${x.say ? `<p>${esc(x.say)}</p>` : ""}${x.after.length ? `<h3>${t.uses}</h3><ul class="has">${x.after.map((a) => { const other = milestones().flatMap((one) => one.tasks).find((one) => one.id === a); return `<li>${esc(a)} ${esc(other?.title ?? "")}</li>`; }).join("")}</ul>` : ""}</div>` : ""; }
  const q = kind === "note" && answers().find((one) => one.key === id); if (!q) return "";
  const talk = room.talk.filter((one) => one.key === q.key);
  return `${top(esc([milestone(partOf(q))?.title, q.group || q.title].filter(Boolean).join(" · ")), q.ask)}<div class="text"><p class="mine">${esc(q.unsure ? t.unsure : [q.right ? t.confirmed : "", q.said].filter(Boolean).join(". "))}</p>${talk.map((one) => `<div class="asked"><p><b>${t.youAsked}</b> ${esc(one.words)}</p><p>${one.answer ? esc(one.answer) : room.listening || one.state === "working" ? t.thinking : t.notNow}</p></div>`).join("")}</div>${room.closed ? "" : `<form class="write">${field("change", t.changeSay, 2, "", t.changeSay)}<button type="submit" class="main">${t.change}</button></form>`}`;
}
function showSheet(what) {
  const was = ui.sheet; ui.sheet = what; const html = what ? drawSheet() : "";
  if (!html) { ui.sheet = null; sheet.hidden = true; sheet.innerHTML = ""; sheet.dataset.now = ""; if (was) $(`[data-key="${CSS.escape(was.replace(/^note:/, "q:").replace(/^about:/, "m:").replace(/^task:.*\//, "t:"))}"]`, board)?.focus({ preventScroll: true }); return; }
  if (sheet.dataset.now === html) return;
  const typed = $("textarea", sheet)?.value; sheet.dataset.now = html; sheet.hidden = false; sheet.innerHTML = html; if (was === what && typed) $("textarea", sheet).value = typed; if (was !== what) { appear(sheet, { transform: "translateY(16px)" }, 180); $("h2", sheet).focus({ preventScroll: true }); }
}
const put = (el, html) => { if (el.dataset.now === html) return false; const at = new Map($$("[data-roll]", el).map((r) => [r.dataset.roll, r.scrollTop])), across = $(".columns", el)?.scrollLeft, had = el.contains(document.activeElement) && document.activeElement.dataset.do; el.dataset.now = html; el.innerHTML = html; for (const r of $$("[data-roll]", el)) r.scrollTop = at.get(r.dataset.roll) ?? 0; if (across) $(".columns", el).scrollLeft = across; if (had) $(`[data-do="${CSS.escape(had)}"]`, el)?.focus({ preventScroll: true }); return true; };
let seenAt = "", wasWhole = false;
/** Everything on the wall as it is now. The note of the question that's open is always in sight */
export function drawWall() {
  if (!room) return;
  const small = !beside.matches; box.dataset.size = ui.whole ? "whole" : "side"; box.dataset.edge = ui.whole ? "" : small ? "top" : "left"; box.setAttribute("aria-label", t.plan); document.body.classList.toggle("whole", ui.whole); $(".stage").inert = ui.whole;
  put(signs, drawSigns()); put(board, drawBoard()); if (ui.sheet) showSheet(ui.sheet); repaint();
  if (ui.whole !== wasWhole) { wasWhole = ui.whole; for (const [row, el] of [[$(".columns", board), $(".column:has(.here)", board)], [$(".parts", board), $('.part[aria-pressed="true"]', board)]]) if (row && el) row.scrollLeft = Math.max(0, el.offsetLeft - row.offsetLeft - 60); }
  const here = `${ui.whole} ${ui.part} ${question()?.id}`, now = $(".note.now", board), roll = now?.closest("[data-roll]"); if (here !== seenAt && now && roll) { seenAt = here; const a = now.getBoundingClientRect(), b = roll.getBoundingClientRect(); if (a.top < b.top + 40 || a.bottom > b.bottom - 20) roll.scrollTop += a.top - b.top - b.height / 3; }
}
export const keyOf = (q) => `q:${room.name}/${q.id}`, pinFor = (q) => [...new Set(questions().map((one) => one.group))].indexOf(q.group);
/** The project's files changed. What's new is put up in front of their eyes */
export function wallNews({ was }) {
  const before = new Set((was.plan?.milestones ?? []).flatMap((m) => [`m:${m.id}`, ...m.tasks.map((x) => `t:${x.id}`)])), first = drawWall.done !== true; drawWall.done = true; drawWall(); if (first) return;
  const fresh = milestones().flatMap((m) => [`m:${m.id}`, ...m.tasks.map((x) => `t:${x.id}`)]).filter((k) => !before.has(k)), ms = fresh.filter((k) => k[0] === "m"), yes = milestones().filter((m) => ["ready", "waits"].includes(m.state) && ["later", "yours"].includes(was.plan?.milestones.find((o) => o.id === m.id)?.state));
  const words = ms.length ? t.newMilestones(ms.length) : fresh.length ? t.newTasks(fresh.length) : yes.length ? t.newYes(yes.map((m) => m.id).join(", ")) : wall.design.confirmed && !was.design.confirmed ? t.newLook : wall.design.open && !was.design.open ? t.newDesign : "";
  if (words) { happen({ keys: fresh.length ? fresh : yes.length ? yes.map((m) => `m:${m.id}`) : ["m:design"] }, words); say(words); }
}
export const shut = () => { if (ui.sheet) return showSheet(null), true; if (ui.whole) return actions.whole(), true; return false; };
Object.assign(actions, {
  whole() { ui.whole = !ui.whole; showSheet(null); if (!ui.whole) ui.part = null; tellIt(""); drawWall(); appear(board, { transform: "translateY(10px)" }, 220); (ui.whole ? $("h2", signs) : $("h1"))?.focus({ preventScroll: true }); },
  part(id) { ui.part = id; drawWall(); appear($(".open", board), { transform: "translateY(8px)" }, 180); },
  pile(name) { ui.piles.has(name) ? ui.piles.delete(name) : ui.piles.add(name); drawWall(); },
  note(key) { const q = answers().find((one) => one.key === key); if (!q) return; if (q.live && asking()) { if (ui.whole) actions.whole(); return actions.go(q.n - 1); } showSheet(`note:${key}`); },
  task: (id) => showSheet(`task:${id}`), about: (id) => showSheet(`about:${id}`), shut: () => showSheet(null),
});
sheet.addEventListener("submit", async (e) => { e.preventDefault(); const f = $("textarea", sheet), words = f.value.trim(), [name, id] = ui.sheet.slice(5).split("/"); if (!words) return f.focus(); f.value = ""; const r = await post("change", { round: name, question: id, words }); if (r.error) { f.value = words; tellIt(r.error === "gone" ? t.gone : r.error); } });
for (const m of [wide, beside]) m.addEventListener("change", drawWall);
