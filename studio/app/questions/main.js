/* Planning's questions, one on a screen: tap an answer and the next one comes */
import { $, actions, appear, press, say } from "../dom.js";
import { answerOf, here, isAnswered, left, listen, pickable, post, put, question, questions, room, round, save, single, ui } from "./state.js";
import * as screens from "./screens.js";
import { drawVoice, hushAll, voiceNews } from "./voice.js";
import { speak, t } from "./words.js";

const stage = $(".stage"), helpBox = $(".help");
let shown = "", turning = 0;
/* What the page shows follows from the state: a round to answer, or one of the moments between two */
function moment() {
  if (!room) return "";
  if (room.closed) return "over";
  if (!here) return "gone";
  if (!round()) return "preparing";
  if (room.sent) return room.read || room.listening ? "reading" : "unread";
  return ui.at;
}
const MOMENTS = {
  over: () => screens.big(t.over, room.closed === "That's all." ? t.overSay : room.closed), gone: () => screens.big(t.gone, t.goneSay, { poses: ["blink"] }),
  preparing: () => screens.big(t.preparing, room.doing || t.preparingSay, { busy: true }), reading: () => screens.big(t.reading, room.doing || t.readingSay, { busy: true, poses: ["look", "blink"] }), unread: () => screens.big(t.unread, t.unreadSay),
  intro: screens.intro, ask: screens.ask, list: screens.list,
};
/* way: 1 forward, -1 back, 0 the same place */
function draw(way = 0) {
  const now = moment(), other = now !== shown, box = $(".question", stage), at = way || other ? 0 : box?.scrollTop ?? 0;
  if (!MOMENTS[now]) return;
  shown = now; stage.innerHTML = MOMENTS[now]();
  document.documentElement.lang = /^sr/i.test(round()?.lang ?? "") ? "sr" : round()?.lang || "en";
  document.title = now === "intro" || now === "ask" ? `${single() ? question().ask : t.of(Math.min(ui.i + 1, questions().length), questions().length)} · Studio` : `${$("h1", stage)?.textContent} · Studio`;
  if (now !== "ask") showHelp(false); else stage.firstElementChild.classList.toggle("helped", ui.help);
  if ($(".question", stage)) $(".question", stage).scrollTop = at;
  if (other || way) { appear($(".words, .turn", stage), { transform: way ? `translateX(${way * 28}px)` : "translateY(10px)" }, 220); if (other) appear($(".close", stage), { transform: "translateY(24px)" }, 280); $("h1", stage).focus({ preventScroll: true }); }
}
const drawFoot = () => { const foot = $(".foot", stage); if (!foot || shown !== "ask") return; foot.innerHTML = screens.foot(); $(".cells", stage).innerHTML = single() ? "" : screens.progress(); };
const typeIn = (sel = '.question textarea') => { const f = $(sel); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); f.closest("li, .typed")?.scrollIntoView({ block: "nearest" }); } };

function go(i, way = 1) {
  clearTimeout(turning); hushAll(); showHelp(false);
  ui.at = "ask"; ui.i = Math.max(0, Math.min(questions().length - 1, i)); draw(way);
  if (question().kind === "open" && matchMedia("(hover: hover)").matches) typeIn();
}
/* After the last question, or when nothing is left, the list of answers */
function next() { save(); if (single()) return; const i = ui.i + 1; i < questions().length && left().length ? go(i) : showList(); }
function showList() { clearTimeout(turning); hushAll(); showHelp(false); ui.at = "list"; draw(1); }

function showHelp(on) {
  ui.help = on; $(".what-is", stage)?.setAttribute("aria-expanded", on); stage.firstElementChild?.classList.toggle("helped", on);
  if (helpBox.hidden === !on) return;
  helpBox.hidden = !on; if (!on) return void (helpBox.innerHTML = "");
  helpBox.innerHTML = screens.help(); appear(helpBox, { transform: matchMedia("(max-width: 860px)").matches ? "translateY(40px)" : "translateX(28px)" }, 220); $(".lines", helpBox).focus({ preventScroll: true });
}
function drawLines() { const box = $(".lines", helpBox); if (!box || !question()) return; const html = screens.lines(); if (box.dataset.now === html) return; const low = box.dataset.now !== undefined; box.dataset.now = html; box.innerHTML = html; if (low) box.scrollTop = box.scrollHeight; }

Object.assign(actions, {
  start: () => go(0), next, list: showList,
  back: () => (ui.at === "list" ? go(ui.i, -1) : ui.i ? go(ui.i - 1, -1) : 0),
  go: (i) => go(+i, 1),
  choose(id) {
    const q = question(), a = answerOf(q), o = q.options.find((one) => one.id === id); if (!o) return;
    const picks = q.many ? (a.picks.includes(id) ? a.picks.filter((p) => p !== id) : [...a.picks, id]) : [id], words = q.options.some((one) => one.words && picks.includes(one.id)) || (q.many && a.own) ? a.words : "";
    put(q, { picks, words, own: q.many && a.own, unsure: false, taken: false }); clearTimeout(turning); draw();
    $(`[data-do="choose:${id}"]`, stage)?.focus({ preventScroll: true });
    if (o.words && picks.includes(id)) return typeIn();
    if (!q.many && !single()) turning = setTimeout(next, 260);
  },
  own() { const q = question(), a = answerOf(q), own = !a.own; put(q, { own, picks: q.many ? a.picks : [], unsure: false, taken: false, words: own && !a.picks.length ? a.words : "" }); clearTimeout(turning); draw(); if (own) typeIn(); },
  unsure() { put(question(), { unsure: !answerOf(question()).unsure }); answerOf(question()).unsure && !single() ? next() : drawFoot(); },
  right() { put(question(), { picks: ["a"], words: "", own: false }); single() ? actions.send() : next(); },
  different() { put(question(), { own: true, picks: [] }); draw(); typeIn(); },
  picks() { for (const q of pickable()) put(q, { picks: [...q.pick], words: "", own: false, taken: true }, 1); save(); showList(); },
  help: () => showHelp(!ui.help),
  async send() { hushAll(); await save(); const r = await post("send"); if (r.missing) go(questions().findIndex((q) => q.id === r.missing[0])); },
});
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) press(b.dataset.do, b, e); });
document.addEventListener("input", (e) => {
  const place = e.target.dataset?.place;
  if (place === "answer") { put(question(), { words: e.target.value, unsure: false, taken: false }, 400); drawFoot(); }
  if (place === "help") $('[type="submit"]', helpBox).disabled = !e.target.value.trim();
});
async function askSveta() { const f = $("textarea", helpBox), words = f.value.trim(); if (!words) return; f.value = ""; $('[type="submit"]', helpBox).disabled = true; const r = await post("ask", { question: question().id, words }); if (r.error) { f.value = words; $('[type="submit"]', helpBox).disabled = false; } else f.focus(); }
helpBox.addEventListener("submit", (e) => { e.preventDefault(); askSveta(); });
document.addEventListener("keydown", (e) => {
  if (e.isComposing || e.altKey) return;
  const typing = e.target.matches("textarea"), all = e.metaKey || e.ctrlKey;
  if (e.key === "Escape") { if (typing) e.target.blur(); else if (ui.help) { showHelp(false); $(".what-is", stage)?.focus(); } return; }
  if (e.target.dataset?.place === "help") { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askSveta(); } return; }
  if (shown !== "ask") return;
  if (typing) { if (e.key === "Enter" && all && isAnswered(question())) { e.preventDefault(); single() ? actions.send() : next(); } return; }
  if (all) return;
  const at = "abcdef".indexOf(e.key.toLowerCase()), n = at >= 0 && e.key.length === 1 ? at : +e.key - 1, q = question();
  if (q.kind === "options" && Number.isInteger(n) && n >= 0 && n <= q.options.length) { e.preventDefault(); n === q.options.length ? actions.own() : actions.choose(q.options[n].id); }
  else if (e.key === "ArrowLeft") actions.back(); else if (e.key === "ArrowRight" && !single()) next(); else if (e.key === "?") actions.help();
  else if (e.key === "Enter" && !e.target.closest("button")) { if (isAnswered(q) && !single()) next(); }
});

listen(({ other, changed }) => {
  if (round()) speak(round().lang);
  if (other && round() && !room.sent) {
    /* Somebody who comes back goes on where they stopped */
    const some = questions().some(isAnswered), first = questions().indexOf(left()[0]);
    Object.assign(ui, { at: single() ? "ask" : !some ? "intro" : first < 0 ? "list" : "ask", i: Math.max(0, first), help: false }); say(round().title);
  }
  if (changed) ui.i = Math.min(ui.i, questions().length - 1);
  const now = moment();
  if (other || changed || now !== shown) draw(); else if (now === "reading" || now === "preparing") { const lead = $(".lead", stage), words = room.doing || (now === "reading" ? t.readingSay : t.preparingSay); if (lead.firstChild.textContent !== words) lead.firstChild.textContent = words; }
  drawLines(); voiceNews();
});
