/* The conversations with the designer. There can be three, each with a Bojan of its own, and they all work at the same time. Next to each other
   when the window has room for it, otherwise one after another. The page only carries words: Studio's server hands them to the agent, and brings
   back its answer */
import { $, actions, esc, say, small } from "./dom.js";
import { bojanOf, robot } from "./crew.js";
import { icon } from "./icons.js";
import { asking, focusWords, onAsk, redrawAsk, see, send, turnTo, wordsFor, write } from "./ask.js";
import { dropTarget } from "./pointing.js";
import { atWork, chatOf, here, hisName, isBusy, numbered, onRoom, requestOf, requests, room, screensOf } from "./room.js";
import { rich } from "./rich.js";
import { DESIGNER, nameOf, onView, post, redraw, ui } from "./state.js";
import { about, answerTo, DOTS, isSend, LISTEN, markWords, targetLine, typing, UNHEARD } from "./words.js";

const box = $(".say"), MOST = 3;
box.innerHTML = `<div class="tabs-b" role="group" aria-label="Who you're talking to" hidden></div><div class="chats"></div>`;
const tabs = $(".tabs-b", box), all = $(".chats", box), chats = new Map();
const saidIn = (chat) => requests().filter((i) => i.chat === chat), newest = (chat) => saidIn(chat).findLast((i) => i.state === "done")?.id;
const awake = () => room.listening || room.talks;

/* ---- Next to each other, or one at a time ---- */
const WIDE = 300, BOARD = 480;
/* The list of screens steps aside when that makes the room. In the style guide it stays, because the parts are chosen there */
function room4All() {
  const n = room.chats.length, list = innerWidth > 1240 ? 264 : innerWidth > 1080 ? 204 : 0, left = innerWidth - n * WIDE - BOARD;
  return !ui.talking || small.matches || n < 2 ? null : left >= list ? { n } : left >= 0 && !ui.guide ? { n, alone: true } : null;
}
let laid = "";
function layOut() {
  const to = room4All(), now = JSON.stringify(to), b = document.body; if (now === laid) return;
  laid = now; b.classList.toggle("side-by-side", !!to); b.classList.toggle("no-list", !!to?.alone); b.style.setProperty("--n", to?.n ?? 1);
  /* The board got narrower or wider, and stays where it was */
  dispatchEvent(new Event("resize"));
}

/* ---- One conversation ---- */
function make(id) {
  const el = document.createElement("section"); el.className = "chat"; el.dataset.chat = id;
  el.innerHTML = `<div class="him"></div><div class="lines"></div><form class="write"></form>`; all.append(el);
  const one = { id, el, him: $(".him", el), lines: $(".lines", el), form: $(".write", el), kind: "", drawn: "" };
  /* Whoever they type to is the one they're talking to, and what they point at goes to him */
  for (const how of ["pointerdown", "focusin"]) el.addEventListener(how, () => { if (turnTo(id)) redrawAsk(); });
  one.form.addEventListener("submit", (e) => { e.preventDefault(); turnTo(id); send(); });
  one.form.addEventListener("input", (e) => { write(e.target.value, id); markWords(one.form, id); });
  one.form.addEventListener("keydown", (e) => {
    if (isSend(e)) { e.preventDefault(); turnTo(id); send(); }
    if (e.key === "Escape") { e.stopPropagation(); e.target.blur(); if (ui.pointing) actions.point(); }
  });
  chats.set(id, one); return one;
}
const poses = (busy) => (busy ? ["work", "work2"] : awake() ? ["rest", "blink"] : ["blink"]);
function drawHim({ id, him, el }) {
  const busy = atWork(id), on = busy ? screensOf(busy).map(nameOf) : [], state = !here ? "Not here yet" : busy ? (on.length ? `On ${on.slice(0, 2).join(", ")}${on.length > 2 ? ` and ${on.length - 2} more` : ""}` : "Working on it") : awake() ? "Ask me anything" : "Not listening yet", last = room.chats.at(-1).id === id;
  const does = `${numbered() && !isBusy(id) ? `<button type="button" data-do="endChat:${id}" aria-label="Close ${hisName(id)}" title="Close">${icon("x")}</button>` : ""}${here && last && room.chats.length < MOST && (numbered() || saidIn(id).length) ? `<button type="button" class="more-b" data-do="newChat" title="A second one works at the same time">${icon("plus")}<span>Another ${DESIGNER}</span></button>` : ""}`;
  const html = `<span class="${busy ? "paints" : awake() ? "blinks" : ""}">${robot(bojanOf(chatOf(id).place), poses(busy))}</span><div><h2>${hisName(id)}</h2><p>${esc(state)}</p></div>${does ? `<div class="with-him">${does}</div>` : ""}`;
  el.setAttribute("aria-label", hisName(id));
  if (him.dataset.now === html) return;
  const had = him.contains(document.activeElement) && document.activeElement.dataset.do; him.dataset.now = html; him.innerHTML = html; if (had) $(`[data-do="${had}"]`, him)?.focus({ preventScroll: true });
}
function line(item, last) {
  const { says, undo } = answerTo(item, last), there = item.state === "done" ? item.where.route || item.where.part : item.state === "working" && screensOf(item).length, show = there ? `<button type="button" data-do="see:${item.id}">Show me</button>` : "";
  return `<li class="${item.state}"><div class="mine">${about(item.where)}<p>${esc(item.words)}</p></div><div class="his">${rich(says)}${["working", "heard"].includes(item.state) ? DOTS : ""}${show || undo ? `<div class="does">${show}${undo}</div>` : ""}</div></li>`;
}
function drawLines(one) {
  const { id, el, lines } = one, said = saidIn(id), mine = id === asking.chat, low = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 60, problem = mine ? asking.problem : "";
  const how = (mine && asking.unheard) || !here ? UNHEARD : !awake() && !atWork() ? `I can't hear you yet. Tell your agent in VS Code: ${LISTEN} You can write already, I'll read it then.` : said.length ? "" : numbered() && room.chats[0].id !== id ? "Tell me what to change while the others are busy. We all work at the same time." : ui.guide ? "Press any part, and tell me what should be different. I change it everywhere. Or just ask me something." : "Press anything on a screen, and tell me what should be different. I change only that. Or just ask me something.";
  el.classList.toggle("first", !said.length);
  const last = newest(id), html = `${said.length ? `<ul>${said.map((item) => line(item, last)).join("")}</ul>` : ""}${how ? `<p class="how">${esc(how)}</p>` : ""}${problem ? `<p class="oops" role="alert">${esc(problem)}</p>` : ""}`;
  if (html === one.drawn) return;
  one.drawn = lines.innerHTML = html;
  /* A long answer is read from the question down, not from where it ends */
  const end = $("li:last-child", lines);
  if (low || problem) lines.scrollTop = problem || !end ? lines.scrollHeight : Math.min(lines.scrollHeight, end.offsetTop - lines.offsetTop - 8);
}
/* What somebody is typing is never drawn over: only the line above it and the button change */
function drawForm(one) {
  const { id, form } = one, mine = id === asking.chat, now = ui.guide, kind = `${now} ${mine && !!asking.target?.route}`;
  form.setAttribute("aria-label", `Ask ${hisName(id)}`);
  if (one.kind !== kind) {
    const typed = $("textarea", form), at = typed && document.activeElement === typed && [typed.selectionStart, typed.selectionEnd]; one.kind = kind;
    form.innerHTML = `<div class="about"></div>${typing("talk-" + id, now ? "" : `<button type="button" class="point" data-do="point">${icon("point")}<span>Point<span> at a part</span></span></button>`, id)}`;
    if (at) { const field = $("textarea", form); field.focus({ preventScroll: true }); field.setSelectionRange(...at); }
  }
  $(".about", form).innerHTML = mine ? targetLine() : "";
  const field = $("textarea", form), words = wordsFor(id); if (field.value !== words) field.value = words;
  markWords(form, id); $(".point", form)?.setAttribute("aria-pressed", ui.pointing && mine);
}
function draw() {
  if (!room.chats.some((c) => c.id === asking.chat)) turnTo(room.chats[0].id);
  layOut(); if (!ui.talking) return;
  for (const [id, one] of chats) if (!room.chats.some((c) => c.id === id)) { one.el.remove(); chats.delete(id); }
  const beside = document.body.classList.contains("side-by-side");
  for (const { id } of room.chats) { const one = chats.get(id) ?? make(id); one.el.hidden = !beside && id !== asking.chat; one.el.classList.toggle("turned", beside && id === asking.chat); if (!one.el.hidden) { drawHim(one); drawLines(one); drawForm(one); } }
  tabs.hidden = beside || !numbered();
  const html = tabs.hidden ? "" : room.chats.map(({ id, place }) => { const busy = !!atWork(id); return `<button type="button" data-do="turnTo:${id}" aria-pressed="${id === asking.chat}" class="${busy ? "paints" : ""}">${robot(bojanOf(place), busy ? ["work", "work2"] : ["rest"])}<span>${hisName(id)}</span>${busy ? `<span class="sr">, at work</span>` : ""}</button>`; }).join("");
  if (tabs.dataset.now !== html) { tabs.dataset.now = html; tabs.innerHTML = html; }
}
onAsk(draw); onView(draw);
let sizing = 0; addEventListener("resize", () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(draw); });
const nowIn = () => chats.get(asking.chat), type = () => { if (!small.matches && nowIn() && $("form.box").hidden) focusWords(nowIn().form); };

onRoom((news) => {
  if (news.fresh) {
    const item = requestOf(news.fresh), mine = asking.sent === news.fresh;
    /* Its screen loads again, so the part that was chosen isn't there anymore. Another one's change leaves it where it is */
    if (news.changed && !mine && asking.target?.route && news.changed.routes.includes(asking.target.route)) dropTarget();
    /* Nobody is taken away from what they're looking at because one of several is finished */
    if (item?.state === "done" && (mine || (ui.talking && !numbered()))) setTimeout(() => see(item), news.changed ? 500 : 60);
    if (item) say(`${hisName(item.chat)}: ${item.answer}`);
  }
  if (news.back) asking.unheard = false;
  redrawAsk();
});
const wanted = async (way, data, el) => { asking.problem = ""; if (el) el.disabled = true; const answer = await post(way, data); if (answer.error) { asking.problem = answer.error; redrawAsk(); } return answer; };
/* It's there as soon as the server says so, and that can be before or after its answer */
const whenThere = (id, run, tries = 20) => { if (room.chats.some((c) => c.id === id)) run(); else if (tries) setTimeout(() => whenThere(id, run, tries - 1), 50); };
Object.assign(actions, {
  talk: () => {
    ui.talking = true; ui.noting = false;
    if (small.matches) document.body.classList.add("looking"); else ui.pointing = !ui.guide;
    redraw(); const lines = nowIn()?.lines; if (lines) lines.scrollTop = lines.scrollHeight;
    type();
  },
  turnTo: (id) => { turnTo(id); redrawAsk(); type(); },
  newChat: async (_, el) => { const { id } = await wanted("chat", {}, el); if (id) whenThere(id, () => { turnTo(id); redrawAsk(); type(); say(`${hisName(id)} is here.`); }); },
  endChat: async (id, el) => { if (!(await wanted("chat", { close: id }, el)).error) { write("", id); say("Closed."); } },
  another: async (id, el) => { const { chat } = await wanted("another", { id }, el); if (chat) whenThere(chat, () => { turnTo(chat); redrawAsk(); say(`${hisName(chat)} does it now.`); }); },
  see: (id) => { document.body.classList.remove("looking"); see(requestOf(id)); },
  undo: (id, el) => wanted("undo", { id }, el), cancel: (id, el) => wanted("cancel", { id }, el),
});
