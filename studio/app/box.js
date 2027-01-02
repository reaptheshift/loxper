/* Asking right where the thing is: the designer stands on a small box beside the part, and there's a place to type in it */
import { $, actions, calm, esc, FAST, small } from "./dom.js";
import { cam, onMove, view } from "./camera.js";
import { bojanOf, robot } from "./crew.js";
import { asking, focusWords, onAsk, redrawAsk, send, write } from "./ask.js";
import { frame as live, onSize, zoomOfLive } from "./live.js";
import { chatOf, requestOf, room } from "./room.js";
import { rich } from "./rich.js";
import { DESIGNER, onView, ui } from "./state.js";
import { answerTo, DOTS, isSend, markWords, targetLine, typing, UNHEARD, whichBojan } from "./words.js";

const box = $("form.box");
box.setAttribute("aria-label", `Ask ${DESIGNER}`);
const isOpen = () => !small.matches && !ui.guide && !!(asking.target?.f || asking.target?.live);
let drawn = "";
function draw() {
  const on = isOpen(), was = !box.hidden;
  box.hidden = !on; document.body.classList.toggle("boxing", on);
  if (!on) { drawn = box.innerHTML = ""; return; }
  const { target, sent, kept, unheard, problem } = asking, item = sent && requestOf(sent), busy = ["working", "heard"].includes(item?.state), now = [target.route, target.path, sent, kept, item?.state, item?.now, item?.answer, item?.doing, item?.chat, room.listening, room.chats.map((c) => c.id + room.items.some((i) => i.chat === c.id && i.state === "working")), asking.chat, unheard, problem].join("|");
  if (now !== drawn) {
    drawn = now;
    const { says, undo } = item ? answerTo(item, item.id) : {}, more = (text) => `<button type="button" data-do="more">${text}</button>`;
    box.innerHTML = `<span class="stands ${busy ? "paints" : "blinks"}">${robot(bojanOf(chatOf(item?.chat ?? asking.chat).place), busy ? ["work", "work2"] : ["rest", "blink"])}</span>${targetLine(true)}
      ${item ? `<div class="said"><p>${esc(item.words)}</p><div class="says" role="status">${rich(says)}${busy ? DOTS : ""}</div><div class="does">${undo}${more("Ask for something else")}</div></div>`
        : kept ? `<div class="said"><p class="says" role="status">Kept as note ${kept.slice(1)}. It goes into the plan.</p><div class="does">${more("Write something else")}</div></div>`
        : unheard ? `<div class="said"><p role="alert">${UNHEARD}</p><div class="does">${more("Back to my words")}</div></div>` : `${whichBojan()}${typing("box")}${problem ? `<p class="oops" role="alert">${esc(problem)}</p>` : ""}`}`;
    if (!item && !unheard && !kept && !box.contains(document.activeElement)) focusWords(box);
  } else if (!item && !unheard && !kept) { const field = $("textarea", box); if (field && field.value !== asking.words) { field.value = asking.words; markWords(box); } }
  place();
  if (was || calm.matches) return;
  box.animate([{ opacity: 0, transform: "scale(.95)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: FAST });
  $(".stands", box).animate([{ transform: "translateY(60%)" }, { transform: "none" }], { duration: 280, easing: FAST });
}
/* Beside the part when there's room, otherwise under or over it, and never outside the board */
const HEAD = 88, AWAY = 14;
function place() {
  if (box.hidden) return;
  const { target } = asking, area = (target.live ? live : view).getBoundingClientRect(), room = view.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, [rx, ry, rw, rh] = target.rect, z = target.live ? zoomOfLive() : cam.z;
  const x0 = area.left + (target.live ? 0 : cam.x + target.f.x * z) + rx * z, y0 = area.top + (target.live ? 0 : cam.y + target.f.y * z) + ry * z, pw = rw * z, ph = rh * z;
  const edge = ui.expanded || ui.full ? { left: 0, right: innerWidth, top: 0, bottom: innerHeight } : room, level = target.widest ? Math.max(edge.top, y0) + HEAD : y0 + ph / 2 - h / 2;
  const [x, y] = x0 + pw + AWAY + w < edge.right ? [x0 + pw + AWAY, level] : x0 - AWAY - w > edge.left ? [x0 - AWAY - w, level] : target.widest ? [edge.right, level] : [x0 + pw / 2 - w / 2, y0 + ph + HEAD + h < edge.bottom ? y0 + ph + HEAD : y0 - h - AWAY];
  box.style.left = `${Math.max(edge.left + AWAY, Math.min(edge.right - w - AWAY, x))}px`; box.style.top = `${Math.max(edge.top + HEAD, Math.min(edge.bottom - h - AWAY, y))}px`;
}
onAsk(draw); onView(draw); onMove(place); onSize(place); addEventListener("resize", () => draw());
/* It grows while it listens or asks for something */
new ResizeObserver(place).observe(box);
box.addEventListener("submit", (e) => { e.preventDefault(); send(); });
box.addEventListener("input", (e) => { write(e.target.value); markWords(box); });
box.addEventListener("keydown", (e) => {
  if (isSend(e)) { e.preventDefault(); send(); }
  if (e.key === "Escape") { e.stopPropagation(); actions.drop(); }
});
actions.more = () => { Object.assign(asking, { sent: "", kept: "", unheard: false }); redrawAsk(); };
