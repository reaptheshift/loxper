/* Planning as one page: on the left the one thing to do now, on the right the board it's written on. An answer is chosen with a tap, and Next goes
   on: nobody is sent away from what they just chose */
import { $, $$, actions, appear, press, say } from "../dom.js";
import { hearing, hushAll, midway, openVoices, voiceNews } from "../voice.js";
import { answerOf, answers, here, isAnswered, left, listen, pickable, post, put, question, questions, room, round, save, single, ui, wall } from "./state.js";
import { asking, atStep, busy, canOpen, designIs, milestone, nowStep, openMilestone, plan } from "./steps.js";
import * as screens from "./screens.js";
import { papersThere } from "./screens.js";
import { drawWall, happen, keyOf, tell, wallNews } from "./wall.js";
import { speak, t } from "./words.js";

const stage = $(".stage"), helpBox = $(".help"), path = $(".path"), small = matchMedia("(max-width: 1180px)");
let shown = "", noted = "";
/* What the page shows follows from the state: something they opened, a round to answer, or one of the moments between two */
function moment() {
  if (!room) return "";
  if (ui.needs) return "needs";
  if (ui.change) return "change";
  if (ui.step) return "look";
  if (room.closed) return "over";
  if (!here) return "gone";
  if (asking()) return ui.at;
  if (room.sent && !room.read && !room.listening) return "unread";
  if (!room.round && !plan()) return "preparing";
  return ["idea", "rules"].includes(nowStep()) ? "reading" : "look";
}
const MOMENTS = {
  over: () => screens.big(t.over, room.closed === "That's all." ? t.overSay : room.closed), gone: () => screens.big(t.gone, t.goneSay),
  preparing: () => screens.big(t.preparing, room.doing || t.preparingSay, { working: true }), reading: () => screens.big(t.reading, room.doing || t.readingSay, { working: true }), unread: () => screens.big(t.unread, t.unreadSay),
  intro: screens.intro, ask: screens.ask, list: screens.list, look: screens.look, change: screens.change, needs: screens.neededFrom,
};
/* way: 1 forward, -1 back, 0 the same place. The same page isn't put there twice: that would only make it blink */
let stands = "";
function draw(way = 0) {
  const now = moment(); if (!MOMENTS[now]) return;
  const which = `${now} ${atStep()} ${ui.change}`, other = which !== shown, box = $(".question", stage), at = way || other ? 0 : box?.scrollTop ?? 0, field = document.activeElement?.matches?.(".stage textarea") && document.activeElement, where = field && [field.dataset.place, field.selectionStart, field.selectionEnd], had = stage.contains(document.activeElement) ? document.activeElement.dataset.do : "";
  if (other) hushAll();
  shown = which; const html = MOMENTS[now](); if (other || way || html !== stands) stage.innerHTML = stands = html; drawBar();
  document.documentElement.lang = /^sr/i.test(round()?.lang ?? "") ? "sr" : round()?.lang || "en"; document.title = `${$("h1", stage).textContent} · Studio`; document.body.dataset.at = now;
  if (ui.help === "what" && now !== "ask") showHelp("");
  drawAsk();
  $(".question", stage).scrollTop = at;
  if (other || way) { appear($(".turn", stage), { transform: way ? `translateX(${way * 28}px)` : "translateY(10px)" }, 220); $("h1", stage).focus({ preventScroll: true }); }
  else if (where) { const same = $(`textarea[data-place="${where[0]}"]`, stage); if (same) { same.focus({ preventScroll: true }); same.setSelectionRange(where[1], where[2]); } }
  else if (had) $(`[data-do="${CSS.escape(had)}"]`, stage)?.focus({ preventScroll: true });
  drawWall();
}
function drawBar() { const html = screens.bar(); if (path.dataset.now === html) return; const had = path.contains(document.activeElement) && document.activeElement.dataset.do; path.dataset.now = html; path.innerHTML = html; if (had) $(`[data-do="${CSS.escape(had)}"]`, path)?.focus(); const on = $("[aria-current]", path), row = $("ol", path); if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 20; }
const drawFoot = () => { const foot = $(".foot", stage); if (!foot || !shown.startsWith("ask")) return; foot.innerHTML = screens.foot(); stands = ""; drawWall(); };
const typeIn = (sel = ".question textarea") => { const f = $(sel); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); f.closest("li, .typed")?.scrollIntoView({ block: "nearest" }); } };
const show = (more, way = 1) => { showHelp(""); tidy(); showBoard(false); Object.assign(ui, { step: ui.step, needs: false, change: "" }, more); draw(way); };
/* "Something else" that was never written isn't an answer */
function tidy() { const q = asking() && question(), a = q && answers[q.id]; if (a?.own && !a.words.trim()) put(q, { own: false }); }

function go(i, way = 1) {
  hushAll(); showHelp(""); tidy();
  Object.assign(ui, { at: "ask", i: Math.max(0, Math.min(questions().length - 1, i)), step: null, needs: false, change: "" }); draw(way);
  if (question().kind === "open" && matchMedia("(hover: hover)").matches) typeIn();
}
/* After the last question, or when nothing is left, the list of answers. In the middle of a sentence it's written down first */
function next() { if (hearing()) return midway(); save(); if (single()) return; words(); const i = ui.i + 1; i < questions().length && left().length ? go(i) : showList(); }
function showList() { hushAll(); showHelp(""); tidy(); ui.at = "list"; ui.open = left().map((q) => q.id); draw(1); }
/* Sveta writes it down where it's seen. short is what he says about it */
const short = (text) => (text.length > 64 ? text.slice(0, 62).trimEnd() + "…" : text);
function note(q, again) { const a = answerOf(q); if (!isAnswered(q)) return; const own = a.own || q.kind !== "options", ours = !own && q.pick.length && a.picks.join() === q.pick.join(); drawWall(); happen({ keys: again ? [] : [keyOf(q)], pin: q.n }, a.unsure ? t.later : own ? t.notedOwn : again ? t.changed(short(screens.said(q))) : ours ? t.notedOurs : t.noted(short(screens.said(q)))); }
/* What was typed is put away when they go on, not after every letter */
function words() { const q = question(), a = answerOf(q), now = `${q.id} ${a.words}`; if (a.words.trim() && now !== noted) { noted = now; note(q); } }

/* The newest answer from its beginning: a long one is read from the top, not from where it ends */
function toNewest(box) { const last = $$(".mine", box).at(-1); box.scrollTop = last ? last.offsetTop - box.offsetTop - 8 : 0; }
/** what: "bojan" is the talk with him, "what" explains the question, "ask" is the talk with the AI on any screen, "" closes it */
function showHelp(what) {
  if (ui.help === what) return; if (ui.help) hushAll(); const had = ui.help; ui.help = what; stage.firstElementChild?.classList.toggle("helped", !!what);
  $(".what-is", stage)?.setAttribute("aria-expanded", what === "what"); helpBox.hidden = !what; drawAsk(); if (!what) return void (helpBox.innerHTML = "");
  helpBox.innerHTML = screens.help(); const f = $("textarea", helpBox), box = $(".lines", helpBox); f.value = ui.drafts.get("help") ?? ""; $('[type="submit"]', helpBox).disabled = !f.value.trim(); if (what !== "what") toNewest(box);
  if (!had) appear(helpBox, { transform: small.matches ? "translateY(40px)" : "translateX(28px)" }, 220); (what !== "what" && matchMedia("(hover: hover)").matches ? f : box).focus({ preventScroll: true });
}
/* What's seen in the open panel has been heard. The rest puts a dot on the button */
function drawAsk() { if (!room) return; const done = room.chat.filter((one) => one.state === "answered").map((one) => one.id); if (!ui.heard) ui.heard = new Set(done); else if (ui.help) done.forEach((id) => ui.heard.add(id)); const b = $(".ask-ai", stage); if (b) { b.classList.toggle("came-in", screens.unheard()); b.setAttribute("aria-expanded", ui.help === "ask"); } }
/* What's in front of them, so whoever answers knows what "this" is */
const whereNow = () => ({ step: atStep(), ...(ui.help === "bojan" ? { who: "bojan" } : {}), ...(moment() === "ask" ? { round: room.name, question: question().id } : {}), ...(ui.needs ? { need: ui.thing || "" } : atStep() === "plan" ? { doc: ui.doc || papersThere()[0] || "" } : atStep() === "build" ? { milestone: openMilestone()?.id ?? "" } : {}) });
/* Where there's no room beside the text, the board opens over it */
function showBoard(on) { ui.boarded = on; document.body.classList.toggle("boarded", on); }
function drawLines() {
  drawAsk(); const box = $(".lines", helpBox); if (!box || (ui.help === "what" && !question())) return; const html = screens.lines(); if (box.dataset.now === html) return;
  /* A new question goes to the top, and its answer grows under it. Nothing moves while somebody reads */
  const many = $$(".mine", box).length, had = box.contains(document.activeElement) && document.activeElement.dataset.do; box.dataset.now = html; box.innerHTML = html; if ($$(".mine", box).length > many) toNewest(box); if (had) $(`[data-do="${CSS.escape(had)}"]`, box)?.focus({ preventScroll: true });
}

/** What they want changed goes to the agent: an earlier answer, a document, a milestone, or a thing they've done */
async function change(what, text) { const [kind, id] = what.split(":"), slash = what.indexOf("/"), about = kind === "doc" ? { doc: id } : kind === "m" ? { milestone: id } : kind === "need" ? { need: id } : { round: what.slice(0, slash), question: what.slice(slash + 1) }; const r = await post("change", { ...about, words: text }); if (r.error) tell(r.error === "gone" ? t.gone : r.error); else happen({ keys: [what] }, t.gotIt); return !r.error; }

Object.assign(actions, {
  start: () => go(0), next, list: showList,
  back: () => (ui.at === "list" ? go(ui.i, -1) : ui.i ? go(ui.i - 1, -1) : 0),
  go: (i) => go(+i, 1),
  /* The step they're asked about brings the question back. Any other one opens to look at */
  step(id) { if (canOpen(id)) show({ step: id === nowStep() && !room.closed && here && (asking() || id !== "build") ? null : id, m: id === "build" ? "" : ui.m, doc: "" }); },
  on: () => show({ step: null, m: null, doc: "" }), needs() { show({ needs: !ui.needs, thing: null }); }, thing(id) { ui.thing = ui.thing === id || (ui.thing === null && $(`[data-do="thing:${id}"][aria-expanded="true"]`, stage)) ? "" : id; draw(); },
  open(id) { show({ step: asking() || room.closed || !here || nowStep() !== "build" ? "build" : ui.step, m: id }); }, all() { show({ step: asking() || room.closed || !here ? "build" : ui.step, m: "" }, -1); },
  doc(id) { ui.doc = id; draw(); showBoard(small.matches); }, task(id) { ui.task = ui.task === id ? "" : id; drawWall(); }, board() { showBoard(!ui.boarded); drawWall(); (ui.boarded ? $(".to-text") : $("h1", stage))?.focus({ preventScroll: true }); },
  /* The one button that starts everything. The server looks once more whether anything is in the way */
  async build(_, el) { el.disabled = true; ui.wrong = ""; const r = await post("build"); if (r.error) { ui.wrong = r.error === "gone" ? t.gone : r.error; draw(); tell(ui.wrong); } else happen({ keys: [] }, t.build.started); },
  async attach(_, el) { el.disabled = true; const r = await post("attach"); el.disabled = false; if (r.error) tell(r.error); },
  async copy(words, el) { try { await navigator.clipboard.writeText(words); } catch { getSelection().selectAllChildren(el.previousElementSibling); return; } el.textContent = t.build.copied; say(t.build.copied); setTimeout(() => el.isConnected && (el.textContent = t.build.copy), 1600); },
  change(what) { show({ change: what }); if (matchMedia("(hover: hover)").matches) typeIn(); }, noChange: () => show({}, -1),
  async sendChange(_, el) { const what = ui.change, place = screens.CHANGE(what), text = ui.drafts.get(place)?.trim(); if (midway() || !text) return; el.disabled = true; if (!(await change(what, text))) return void (el.disabled = false); ui.drafts.delete(place); if (/^(doc|m):/.test(what)) show({}, -1); else draw(); },
  async did(id, el) { el.disabled = true; if (!(await change(`need:${id}`, t.didItSay))) el.disabled = false; },
  choose(id) {
    const q = question(), a = answerOf(q), o = q.options.find((one) => one.id === id); if (!o) return;
    const again = isAnswered(q) && !q.many, picks = q.many ? (a.picks.includes(id) ? a.picks.filter((p) => p !== id) : [...a.picks, id]) : [id], words = q.options.some((one) => one.words && picks.includes(one.id)) || (q.many && a.own) ? a.words : "";
    put(q, { picks, words, own: q.many && a.own, unsure: false, taken: false }); draw();
    $(`[data-do="choose:${id}"]`, stage)?.focus({ preventScroll: true });
    if (picks.includes(id) && (!again || picks[0] !== a.picks[0])) note(q, again);
    if (o.words && picks.includes(id)) typeIn();
  },
  own() { const q = question(), a = answerOf(q), own = !a.own; put(q, { own, picks: q.many ? a.picks : [], unsure: false, taken: false, words: own && !a.picks.length ? a.words : "" }); draw(); if (own) typeIn(); },
  unsure() { put(question(), { unsure: !answerOf(question()).unsure }); note(question()); answerOf(question()).unsure && !single() ? next() : drawFoot(); },
  right() { put(question(), { picks: ["a"], words: "", own: false }); note(question()); single() ? actions.send() : next(); },
  different() { put(question(), { own: true, picks: [] }); draw(); typeIn(); },
  picks() { const all = pickable(); for (const q of all) put(q, { picks: [...q.pick], words: "", own: false, taken: true }, 1); save(); draw(); happen({ keys: all.map(keyOf) }, t.notedAll(all.length)); $(".foot .main", stage).focus({ preventScroll: true }); },
  take(id) { const q = questions().find((one) => one.id === id), on = isAnswered(q); put(q, { picks: on ? [] : [...q.pick], words: "", own: false, unsure: false, taken: false }); draw(); if (!on) note(q); $(`[data-do="take:${id}"]`, stage)?.focus({ preventScroll: true }); },
  help: () => showHelp(ui.help === "what" || !question()?.explain ? "" : "what"), askAi: () => showHelp(ui.help === "ask" ? "" : "ask"), bojan: () => showHelp(ui.help === "bojan" ? "" : "bojan"), closeHelp() { const from = { what: ".what-is", bojan: "[data-do=bojan]" }[ui.help] ?? ".ask-ai"; showHelp(""); $(from, stage)?.focus(); },
  async pass(id, el) { el.disabled = true; const r = await post("pass", { id }); if (r.error) { el.disabled = false; tell(r.error === "gone" ? t.gone : r.error); } },
  /* Their yes, to the plan or to the tasks. The server looks once more whether there's anything to say yes to */
  async yes(what, el) { el.disabled = true; const r = await post("yes", what === "plan" ? { plan: true } : { milestone: what }); if (r.error) { el.disabled = false; tell(r.error === "gone" ? t.gone : r.error); } else { happen({ keys: what === "plan" ? papersThere().map((id) => `doc:${id}`) : [] }, t.yesGot); say(t.yesGot); } },
  async send() { hushAll(); await save(); ui.m = openMilestone()?.id ?? ui.m; const r = await post("send"); if (r.missing) go(questions().findIndex((q) => q.id === r.missing[0])); },
});
document.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) press(b.dataset.do, b, e); });

/* Every place to type has a name. An answer's says of which question it is, so nothing lands in another one */
const questionOf = (place) => { const [name, id] = place.replace(/^answer:/, "").split("/"); return place.startsWith("answer:") && name === room.name && !room.sent ? questions().find((q) => q.id === id) : null; };
document.addEventListener("input", (e) => {
  const place = e.target.dataset?.place, q = place && questionOf(place); if (!place) return;
  if (q) { put(q, { words: e.target.value, unsure: false, taken: false }, 400); return q === question() ? drawFoot() : undefined; }
  ui.drafts.set(place, e.target.value); const ready = !!e.target.value.trim();
  if (place === "help") $('[type="submit"]', helpBox).disabled = !ready; else if (place.startsWith("change:")) { const b = $('[data-do="sendChange"]', stage); if (b) b.disabled = !ready; }
});
/* Said for a place that isn't on the page any more: it's kept there, and it's seen when they come back */
const land = (place, words) => { const q = questionOf(place), add = (old) => [old.trimEnd(), words].filter(Boolean).join(" "); if (q) { const a = answerOf(q); put(q, { words: add(a.words), own: q.kind !== "open" && !a.picks.length ? true : a.own, unsure: false, taken: false }); draw(); happen({ keys: [keyOf(q)], pin: q.n }, t.notedOwn); } else ui.drafts.set(place, add(ui.drafts.get(place) ?? "")); return true; };
openVoices({ voice: () => room.voice, waits: () => room.talk.some((one) => one.voice && one.state !== "answered"), setUp: () => post("ask", { voice: true }), land });

async function askAi() { const f = $("textarea", helpBox), words = f.value.trim(); if (midway() || !words) return; f.value = ""; ui.drafts.delete("help"); $('[type="submit"]', helpBox).disabled = true; const r = await post("ask", { at: whereNow(), words }); if (r.error) { f.value = words; $('[type="submit"]', helpBox).disabled = false; } else f.focus(); }
helpBox.addEventListener("submit", (e) => { e.preventDefault(); askAi(); });
document.addEventListener("keydown", (e) => {
  if (e.isComposing || e.altKey) return;
  const typing = e.target.matches("textarea"), all = e.metaKey || e.ctrlKey, pressed = e.target.closest("button, a");
  if (e.key === "Escape") { if (typing) e.target.blur(); else if (ui.boarded) actions.board(); else if (ui.help) actions.closeHelp(); else if (ui.change) actions.noChange(); else if (ui.needs) actions.needs(); return; }
  if (e.target.dataset?.place === "help") { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askAi(); } return; }
  if (typing) { if (e.key !== "Enter" || !all) return; e.preventDefault(); if (ui.change) $('[data-do="sendChange"]:not(:disabled)', stage)?.click(); else if (shown.startsWith("ask") && isAnswered(question())) single() ? actions.send() : next(); return; }
  if (all) return;
  if (e.key === " " && !pressed) { e.preventDefault(); return actions.still(); }
  if (!shown.startsWith("ask") || e.target.closest(".wall, .path")) return;
  const at = "abcdef".indexOf(e.key.toLowerCase()), n = at >= 0 && e.key.length === 1 ? at : +e.key - 1, q = question();
  if (q.kind === "options" && Number.isInteger(n) && n >= 0 && n <= q.options.length) { e.preventDefault(); n === q.options.length ? actions.own() : actions.choose(q.options[n].id); }
  else if (e.key === "ArrowLeft") actions.back(); else if (e.key === "ArrowRight" && !single()) next(); else if (e.key === "?") actions.help();
  else if (e.key === "Enter" && (!pressed || e.target.closest("[data-do^=choose][aria-pressed=true]"))) { if (isAnswered(q) && !single()) { e.preventDefault(); next(); } }
});

/* What the look pages show follows the files and what the agent says. A page somebody is typing on isn't drawn again under their fingers */
const stageIs = () => JSON.stringify([shown, room.build, room.doing, room.look, room.listening, room.talk, room.design, here, { ...wall, design: { ...wall.design, now: 0 } }]);
let was = "", opened = false, drew = null;
/* Bojan started, or his screens are ready. Somebody in the middle of a document stays in it, and hears it from the crew */
function designNews(before) { const is = designIs(); if (drew !== null && is !== drew && ["draws", "yours"].includes(is)) { if (before === "plan" && ui.doc && ui.step === null && nowStep() === "design") ui.step = "plan"; const words = is === "draws" ? t.bojanStarts : t.newDesign; happen({ keys: [] }, words); say(words); } drew = is; }
let stepWas = "";
function refresh(force) { const now = stageIs(), other = `${moment()} ${atStep()} ${ui.change}` !== shown; if (force || other || (now !== was && !["ask", "intro", "list"].includes(moment()))) { if (force || other || !document.activeElement?.matches(".stage textarea")) draw(); } was = stageIs(); drawBar(); drawWall(); }
listen(({ other, changed }) => {
  if (round()) speak(round().lang);
  designNews(stepWas); stepWas = nowStep();
  if (other && round() && !room.sent) {
    /* Somebody who comes back goes on where they stopped */
    const some = questions().some(isAnswered), first = questions().indexOf(left()[0]);
    Object.assign(ui, { at: single() ? "ask" : !some ? "intro" : first < 0 ? "list" : "ask", i: Math.max(0, first), step: null, needs: false, change: "", m: null }); showBoard(false); say(round().title);
  }
  if (changed) ui.i = Math.min(ui.i, questions().length - 1);
  refresh(other || changed); drawLines(); voiceNews();
}, (news) => {
  /* loxper-studio plan: they came to see the plan, not to answer */
  if (!opened) { opened = true; if (new URLSearchParams(location.search).has("plan") && plan() && nowStep() !== "build" && nowStep() !== "design") ui.step = "plan"; }
  designNews(stepWas); stepWas = nowStep(); refresh(); wallNews(news.was);
});
small.addEventListener("change", () => { showBoard(false); drawWall(); });
