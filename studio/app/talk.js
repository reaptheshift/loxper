/* The conversation with the designer. The page only carries words: Studio's server hands them to the agent, and brings back its answer */
import { $, actions, esc, say, small } from "./dom.js";
import { robot } from "./crew.js";
import { icon } from "./icons.js";
import { asking, focusWords, onAsk, redrawAsk, see, send, write } from "./ask.js";
import { dropTarget } from "./pointing.js";
import { atWork, here, onRoom, requestOf, requests, room } from "./room.js";
import { rich } from "./rich.js";
import { DESIGNER, onView, post, redraw, ui } from "./state.js";
import { about, answerTo, DOTS, isSend, LISTEN, markWords, targetLine, typing, UNHEARD } from "./words.js";

const box = $(".say");
box.innerHTML = `<div class="him"></div><div class="lines"></div><form class="write" aria-label="Ask ${DESIGNER}"></form>`;
const him = $(".him", box), lines = $(".lines", box), form = $(".write", box);
const newest = () => requests().findLast((i) => i.state === "done")?.id;

function drawHim() {
  const busy = atWork(), state = !here ? "Not here yet" : busy ? busy.now || "Working on it" : room.listening || room.talks ? "Ask me anything" : "Not listening yet", now = `${!!busy} ${state}`;
  if (him.dataset.now === now) return;
  him.dataset.now = now;
  him.innerHTML = `<span class="${busy ? "paints" : room.listening || room.talks ? "blinks" : ""}">${robot("bojan", busy ? ["work", "work2"] : room.listening || room.talks ? ["rest", "blink"] : ["blink"])}</span><div><h2>${DESIGNER}</h2><p>${esc(state)}</p></div>`;
}
function line(item) {
  const { says, undo } = answerTo(item, newest()), show = item.state === "done" && (item.where.route || item.where.part) ? `<button type="button" data-do="see:${item.id}">Show me</button>` : "";
  return `<li class="${item.state}"><div class="mine">${about(item.where)}<p>${esc(item.words)}</p></div><div class="his">${rich(says)}${["working", "heard"].includes(item.state) ? DOTS : ""}${show || undo ? `<div class="does">${show}${undo}</div>` : ""}</div></li>`;
}
function drawLines() {
  const all = requests(), low = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 60;
  const how = asking.unheard || !here ? UNHEARD : !room.listening && !room.talks && !atWork() ? `I can't hear you yet. Tell your agent in VS Code: ${LISTEN} You can write already, I'll read it then.` : all.length ? "" : ui.guide ? "Press any part, and tell me what should be different. I change it everywhere. Or just ask me something." : "Press anything on a screen, and tell me what should be different. I change only that. Or just ask me something.";
  box.classList.toggle("first", !all.length);
  lines.innerHTML = `${all.length ? `<ul>${all.map(line).join("")}</ul>` : ""}${how ? `<p class="how">${esc(how)}</p>` : ""}${asking.problem ? `<p class="oops" role="alert">${esc(asking.problem)}</p>` : ""}`;
  /* A long answer is read from the question down, not from where it ends */
  const last = $("li:last-child", lines);
  if (low || asking.problem) lines.scrollTop = asking.problem || !last ? lines.scrollHeight : Math.min(lines.scrollHeight, last.offsetTop - lines.offsetTop - 8);
}
/* What somebody is typing is never drawn over: only the line above it and the button change */
let written = "";
function drawForm() {
  const now = ui.guide, kind = `${now} ${!!asking.target?.route}`;
  if (written !== kind || !form.innerHTML) { written = kind; form.innerHTML = `<div class="about"></div>${typing("talk", now ? "" : `<button type="button" class="point" data-do="point">${icon("point")}<span>Point at a part</span></button>`)}`; }
  $(".about", form).innerHTML = targetLine();
  const field = $("textarea", form); if (field.value !== asking.words) field.value = asking.words;
  markWords(form); $(".point", form)?.setAttribute("aria-pressed", ui.pointing);
}
const draw = () => { if (!ui.talking) return; drawHim(); drawLines(); drawForm(); };
onAsk(draw); onView(draw);
form.addEventListener("submit", (e) => { e.preventDefault(); send(); });
form.addEventListener("input", (e) => { write(e.target.value); markWords(form); });
form.addEventListener("keydown", (e) => {
  if (isSend(e)) { e.preventDefault(); send(); }
  if (e.key === "Escape") { e.stopPropagation(); e.target.blur(); if (ui.pointing) actions.point(); }
});

onRoom((news) => {
  if (news.fresh) {
    const item = requestOf(news.fresh), mine = asking.sent === news.fresh;
    /* Its screen loads again, so the part that was chosen isn't there anymore */
    if (news.changed && !mine && asking.target && !asking.target.part) dropTarget();
    if (item?.state === "done" && (ui.talking || mine)) setTimeout(() => see(item), news.changed ? 500 : 60);
    if (item) say(`${DESIGNER}: ${item.answer}`);
  }
  if (news.back) asking.unheard = false;
  redrawAsk();
});
const wanted = async (way, id, el) => { asking.problem = ""; if (el) el.disabled = true; const answer = await post(way, { id }); if (answer.error) { asking.problem = answer.error; redrawAsk(); } };
Object.assign(actions, {
  talk: () => {
    ui.talking = true; ui.noting = false;
    if (small.matches) document.body.classList.add("looking"); else ui.pointing = !ui.guide;
    redraw(); lines.scrollTop = lines.scrollHeight;
    if (!small.matches) focusWords(form);
  },
  see: (id) => { document.body.classList.remove("looking"); see(requestOf(id)); },
  undo: (id, el) => wanted("undo", id, el), cancel: (id, el) => wanted("cancel", id, el),
});
