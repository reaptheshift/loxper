/* The board and what hangs on it: only what the open step is about. Its place, the crew and everything that moves are in city.js */
import { $, $$, actions, esc, say } from "../dom.js";
import { robot } from "../crew.js";
import { icon } from "../icons.js";
import { about, happen, isStill, openCity, pause, tell } from "./city.js";
import { parts, papersThere, said1 } from "./screens.js";
import { here, question, room, round, ui, wall } from "./state.js";
import { serviceIcon } from "./services.js";
import { answers, asking, atStep, busy, counted, designIs, docs, milestones, needs, nextUp, onQuestion, onTable, openMilestone, PAPERS, placeNow, plan, stageOf, talkOf, waves, whereIs } from "./steps.js";
import { talks } from "./talks.js";
import { t } from "./words.js";

const short = (text, n = 110) => (text.length > n ? text.slice(0, n).replace(/\s\S*$/, "") + "…" : text);
export const keyOf = (q) => `a:${q.key ?? `${room.name}/${q.id}`}`;

/* ---- Pieces of paper */
const paper = ({ title, say: words = "", body = "", kind = "", key = "" }) => `<article class="paper ${kind}" ${key ? `data-key="${esc(key)}"` : ""}><header><h3>${esc(title)}</h3>${words ? `<p>${esc(words)}</p>` : ""}</header>${body}</article>`, sheets = (list) => `<div class="sheets">${list.join("")}</div>`;
const fact = (key, name, words, kind = "") => `<li class="${kind}" data-key="${esc(key)}"><span>${esc(name)}</span><b>${esc(words)}</b></li>`;
/* An answer, or the place where it's going to be while they decide */
const row = (q) => { const now = q.live && onQuestion() && q.id === question().id; return q.on ? fact(keyOf(q), q.short || q.ask, short(said1(q)), now ? "now" : "") : now ? fact(keyOf(q), t.deciding, q.short || q.ask, "slot") : ""; };
const facts = (list) => list.map(row).join(""), nothing = `<li class="empty"><b>${t.nothingYet}</b></li>`;
/* What they said about it, and what came back */
const heard = (key) => talkOf(key).slice(-2).map((one) => `<div class="heard"><b>${t.youSaid} ${esc(one.words)}</b><span>${one.answer ? esc(one.answer) : room.listening || one.state === "working" ? t.thinking : t.notNow}</span></div>`).join("");

const words = (list) => list.map((p) => `<p class="plain">${esc(p)}</p>`).join(""), points = (list) => (list.length ? `<ul class="has">${list.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "");
const rows = (list, things) => (!list.length ? "" : things ? `<ul class="things">${list.map(([name, what]) => `<li><b>${esc(name)}</b><span>${esc(what)}</span></li>`).join("")}</ul>` : `<ul class="pairs">${list.map(([name, what, more]) => `<li><b>${esc(name)}</b><span>${esc(what)}${more ? `<small>${esc(more)}</small>` : ""}</span></li>`).join("")}</ul>`);
function documentOf(id) {
  if (id === "ms") return paper({ title: t.docs.ms[0], say: t.docs.ms[1], kind: "big", key: "doc:ms", body: `${heard("doc:ms")}<ul class="pairs">${milestones().map((m) => `<li data-key="m:${m.id}"><b>${m.id} ${esc(m.title)}</b><span>${esc(m.say)}</span></li>`).join("")}</ul>` });
  const d = docs().find((one) => one.id === id); if (!d) return "";
  return paper({ title: t.docs[id][0], say: d.file.split("/").at(-1), kind: "big", key: `doc:${id}`, body: `${heard(`doc:${id}`)}${d.parts.map((p) => `<section><h4>${esc(t.parts[p.title.toLowerCase()] ?? p.title)}</h4>${words(p.text)}${rows(p.rows, id === "db")}${points(p.list)}</section>`).join("")}` });
}

/* ---- What hangs there on each step: [its name, a line under it, the board, more in its heading] */
function idea() {
  const mine = answers().filter((q) => q.step === "idea"), read = mine.findLast((q) => q.kind === "read" || q.read?.length);
  if (read && !(asking() && !ui.step && !read.live)) return paper({ title: t.understood, kind: "big", key: keyOf(read), body: `${read.said ? `<div class="heard"><b>${t.youSaid} ${esc(read.said)}</b></div>` : ""}${parts(read.read)}` });
  return paper({ title: t.told, kind: "big", body: `<ul class="facts">${facts(mine) || nothing}</ul>` });
}
function rules() {
  const mine = answers().filter((q) => q.step === "rules"), now = onQuestion() ? question().paper : "";
  if (onQuestion() && question().kind === "read") return paper({ title: question().ask, kind: "big", body: parts(question().read) });
  return sheets(PAPERS.map((id) => paper({ title: t.papers[id][0], say: t.papers[id][1], key: `paper:${id}`, kind: id === now ? "now" : "", body: `<ul class="facts">${facts(mine.filter((q) => q.paper === id)) || nothing}</ul>` })));
}
function thePlan() {
  const there = papersThere(), open = ui.doc || (busy() && !plan()?.approved ? "" : there[0]);
  return open ? documentOf(open) : there.length ? sheets(there.map((id) => paper({ title: t.docs[id][0], say: t.docs[id][1], kind: "now", key: `doc:${id}` }))) : rules();
}
/* The design as it was when it stood still for a while: somebody who draws saves every few seconds, and every picture needs a browser of its
   own. The old one stays until the new one is there */
let taken = 0, asks = 0, wants = 0;
function takePicture() {
  const shot = $(".shot img", board), now = wall.design.now; if (!shot || now === taken || now === wants) return;
  wants = now; clearTimeout(asks);
  asks = setTimeout(async () => { const fresh = new Image(); fresh.src = `/design.png?${now}`; try { await fresh.decode(); } catch { return; } if (wants !== now) return; taken = now; const seen = $(".shot img", board); if (seen) { seen.src = fresh.src; board.dataset.now = onBoard()[2]; } }, taken ? 6000 : 0);
}
/* Each of his screens as a small sheet: gray while it's still to come, and with a tick once it's drawn */
const drawnSoFar = (f) => `<ul class="drawn">${f.screens.map((name) => (f.coming.includes(name) ? `<li><i class="gray"></i><span>${esc(name)}</span></li>` : `<li class="ok"><i>${icon("tick")}</i><span>${esc(name)}</span></li>`)).join("")}</ul>`;
function design() {
  const d = wall.design;
  /* Nothing to look at yet: what he draws from, and then his list, flow by flow. What's still to come is on top */
  if (designIs() === "draws") { const look = answers().filter((q) => q.paper === "look" && q.on); return d.flows.length ? sheets([...d.flows].sort((a, b) => !!b.coming.length - !!a.coming.length).map((f) => paper({ title: f.name, body: d.coming ? drawnSoFar(f) : points(f.screens) }))) : paper({ title: t.bojanFrom, kind: "big", body: `<ul class="facts">${facts(look) || nothing}</ul>` }); }
  return `<div class="shot"><div><span class="nothing">${d.colors.length ? `<span class="swatches">${d.colors.map((c) => `<i style="background:${esc(c)}"></i>`).join("")}</span>` : robot("bojan")}</span><img alt="" ${taken ? `src="/design.png?${taken}"` : ""}></div></div>`;
}
const stages = (m) => { const n = stageOf(m); return `<ul class="steps">${t.stages.map((name, i) => `<li class="${n > i ? "ok" : n === i ? "at" : ""}">${n > i ? icon("tick") : ""}${name}</li>`).join("")}</ul>`; };
const inShort = (m) => (m.state === "ready" && m.needs.length ? t.needsFirst : m.state === "waits" ? t.after(m.waits.join(", ")) : m.state === "work" ? t.beingBuilt : m.state === "later" && m !== nextUp() ? (m.after.length ? t.after(m.after.join(", ")) : "") : t.states[m.state]);
const far = (m) => (m.tasks.length ? `<span class="far" style="--n:${counted(m) / m.tasks.length}"><i></i><span>${t.ofTasks(counted(m), m.tasks.length)}</span></span>` : "");
const stop = (m, at) => `<li><button type="button" class="stop ${m === nextUp() ? "next" : ""} ${m.state}" data-do="open:${m.id}" data-key="m:${m.id}" aria-pressed="${m === at}"><span class="no">${m.id}</span><span class="is">${esc(inShort(m))}</span><b>${esc(m.title)}</b>${far(m)}</button></li>`;
/* The milestones as a map: from left to right in the order they're built, and what can be built at the same time stands under each other */
const theMap = (at) => `<div class="map">${waves().map((some) => `<ul>${some.map((m) => stop(m, at)).join("")}</ul>`).join(icon("next"))}</div>`;
/* The tasks as a table. A row opens to what the task says, and what has to be true for it to be done */
const SIGNS = { next: "play", now: "work", review: "search", rework: "tune", qa: "person", done: "tick", blocked: "lost" };
const row1 = (x, m) => { const open = ui.task === x.id, is = whereIs(x, m); return `<tr class="${is}" data-key="t:${x.id}"><th scope="row"><button type="button" data-do="task:${x.id}" aria-expanded="${open}"><span class="id">${x.id}</span><span>${esc(x.title)}</span></button></th><td>${esc(x.after.join(", "))}</td><td><span class="is">${SIGNS[is] ? icon(SIGNS[is]) : ""}${t.taskIs[is] ?? ""}</span></td></tr>${open ? `<tr class="more"><td colspan="3">${x.say ? `<p>${esc(x.say)}</p>` : ""}${x.proof.length ? `<h5>${t.proof}</h5>${points(x.proof)}` : ""}</td></tr>` : ""}`; };
function tableOf(m) {
  const goals = [...m.objectives.map((o) => [o, m.tasks.filter((x) => x.objective === o.id)]), [null, m.tasks.filter((x) => !m.objectives.some((o) => o.id === x.objective))]].filter(([o, list]) => o || list.length);
  return !m.tasks.length && !m.objectives.length ? "" : `<table class="tasks"><thead><tr>${t.table.map((name) => `<th scope="col">${name}</th>`).join("")}</tr></thead>${goals.map(([o, list]) => `<tbody>${o ? `<tr class="goal"><th colspan="3" scope="rowgroup"><span class="id">${o.id}</span> ${esc(o.title)}</th></tr>` : ""}${list.map((x) => row1(x, m)).join("")}</tbody>`).join("")}</table>`;
}
function oneMilestone(m) {
  const mine = answers().filter((q) => q.for.split("/")[0] === m.id), live = mine.some((q) => q.live);
  const asked = mine.length ? `<section><h4>${live ? t.youDecide : t.youDecided}</h4><ul class="facts">${mine.map((q) => row(q) || fact(keyOf(q), t.notAnswered, q.short || q.ask, "empty")).join("")}</ul></section>` : "";
  return paper({ title: `${m.id} ${m.title}`, say: m.say, kind: "big", key: `one:${m.id}`, body: `${["later", "yours", "built"].includes(m.state) || live ? stages(m) : ""}${heard(`m:${m.id}`)}${live ? asked : ""}${tableOf(m) || (live ? "" : `<p class="plain">${t.noTasks}</p>`)}${m.has.length && !m.tasks.length ? `<section><h4>${t.has}</h4>${points(m.has)}</section>` : ""}${live ? "" : asked}` });
}
const needed = () => sheets(milestones().filter((m) => needs().some((n) => n.by.includes(m.id))).map((m) => paper({ title: `${m.id} ${m.title}`, say: m.needs.length ? t.cantBuild : t.hasAll, kind: m.needs.length ? "" : "now", body: `<ul class="services">${needs().filter((n) => n.by.includes(m.id)).map((n) => `<li class="${n.done ? "ok" : ""}" data-key="n:${n.id}">${serviceIcon(n)}<span>${esc(n.name)}</span>${n.done ? icon("tick") : ""}</li>`).join("")}</ul>` })));

function onBoard() {
  if (ui.needs) return [t.waitsFor, "", needed()];
  const at = atStep(), m = openMilestone(), link = (to, sign, name) => `<a class="sign" href="${to}" target="_blank">${icon(sign)}<span>${name}</span></a>`;
  if (at === "idea") return [t.steps.idea, t.ideaSay, idea()];
  if (at === "rules") return [t.papersTitle, t.papersSay, rules()];
  if (at === "plan") return [t.steps.plan, plan()?.approved ? t.approved : t.draft, thePlan()];
  if (at === "design") return [t.steps.design, designIs() === "draws" ? (wall.design.coming ? t.bojanSoFar(wall.design.screens - wall.design.coming, wall.design.screens) : wall.design.screens ? t.bojanBoard(wall.design.screens) : "") : wall.design.confirmed ? t.confirmedLook : t.designSay, design()];
  if (onQuestion() && question().kind === "read") return [t.steps.build, "", paper({ title: question().ask, kind: "big", body: parts(question().read) })];
  if (m && asking() && !ui.step) return [`${m.id} ${m.title}`, "", oneMilestone(m)];
  const at1 = onTable(); return [t.steps.build, waves().some((some) => some.length > 1) ? t.sameSteps : "", at1 ? `${theMap(at1)}${oneMilestone(at1)}` : paper({ title: t.nothingYet, kind: "big" }), wall.game ? link("/game", "map", t.game) : ""];
}

/* ---- Drawn again only where something changed. What they're deciding is always in sight */
const board = $(".board"), plate = $(".plate"), stillButton = $(".still"); let named = "";
const put = (el, html) => { if (el.dataset.now === html) return; const had = el.contains(document.activeElement) ? document.activeElement.dataset.do : ""; el.dataset.now = html; el.innerHTML = html; if (had) $(`[data-do="${CSS.escape(had)}"]`, el)?.focus({ preventScroll: true }); };
export function drawWall() {
  if (!room) return;
  /* The build is a plan with a table, so it gets the wider side */
  document.body.classList.toggle("wide", atStep() === "build" && !ui.needs && !(asking() && !ui.step));
  const [name, line, body, more = ""] = onBoard(), which = `${name} ${ui.doc} ${ui.needs}`, top = which === named ? board.scrollTop : 0; named = which;
  put(plate, `<div><h2>${esc(name)}</h2>${line ? `<p>${esc(line)}</p>` : ""}</div>${more}<button type="button" class="to-text" data-do="board">${icon("back")}<span>${t.toText}</span></button>`); put(board, body); board.scrollTop = top; takePicture();
  put(stillButton, `${icon(isStill() ? "play" : "pause")}<span>${isStill() ? t.play : t.pause}</span>`);
  const now = $(".slot, .facts .now", board); if (now) { const a = now.getBoundingClientRect(), b = board.getBoundingClientRect(); if (a.bottom > b.bottom - 12) board.scrollTop += a.bottom - b.bottom + 24; else if (a.top < b.top + 8) board.scrollTop -= b.top - a.top + 24; }
  const all = talks(round()?.lang), scene = placeNow(); about(scene.scene === "build" ? (scene.n === 5 ? all.done : milestones().some((m) => m.state === "work") ? all.work : all.build) : scene.scene === "design" && designIs() === "draws" ? all.draws : all[scene.scene]);
}
openCity($(".wall"), () => ({ ...placeNow(), mode: !room || !here ? "live" : busy() && room.round && !ui.step && ["rules", "plan", "build"].includes(atStep()) ? "write" : milestones().some((m) => m.state === "work") ? "work" : "live" }));
Object.assign(actions, { still() { pause(!isStill()); drawWall(); } });

/** The project's files changed. What's new is put up in front of their eyes */
let first = true;
export function wallNews(was) {
  drawWall(); if (first) return void (first = false);
  const before = (list, id) => list?.find((one) => one.id === id), old = was.plan?.milestones ?? [], papers = docs().filter((d) => !before(was.docs, d.id)), fresh = milestones().filter((m) => !before(old, m.id)), up = milestones().flatMap((m) => m.tasks).filter((x) => !old.some((m) => before(m.tasks, x.id)));
  const done = milestones().flatMap((m) => m.tasks).filter((x) => x.state === "built" && old.some((m) => before(m.tasks, x.id) && before(m.tasks, x.id).state !== "built")), yes = milestones().filter((m) => ["ready", "waits"].includes(m.state) && ["later", "yours"].includes(before(old, m.id)?.state)), ticked = needs().filter((n) => n.done && before(was.plan?.needs, n.id)?.done === false);
  const [keys, words] = papers.length ? [papers.map((d) => `doc:${d.id}`), t.newPaper(t.docs[papers.at(-1).id][0])] : fresh.length ? [[atStep() === "plan" ? "doc:ms" : `m:${fresh[0].id}`], t.newMilestones(fresh.length)] : up.length ? [up.map((x) => `t:${x.id}`), t.newTasks(up.length)] : done.length ? [done.map((x) => `t:${x.id}`), t.newBuilt(done.at(-1).id)] : ticked.length ? [ticked.map((n) => `n:${n.id}`), t.newTick] : yes.length ? [yes.map((m) => `m:${m.id}`), t.newYes(yes.map((m) => m.id).join(", "))] : wall.design.confirmed && !was.design.confirmed ? [[], t.newLook] : [[], ""];
  if (words) { happen({ keys }, words); say(words); }
}
export { happen, tell };
