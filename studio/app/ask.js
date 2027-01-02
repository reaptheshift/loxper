/* What's being asked: the words, what they're about, and sending them. The panel (talk.js) and the box beside a part (box.js) show the same */
import { $, store } from "./dom.js";
import { cam, fly } from "./camera.js";
import { frameCam, frameOf } from "./frames.js";
import { choose, showGuide } from "./guide.js";
import { frame as live, use } from "./live.js";
import { app, changes, DEVICES, post, tell, ui } from "./state.js";
import { here, room, screensOf } from "./room.js";
import { setDevice } from "./top.js";
import { midway } from "./voice.js";

const WORDS = "words " + app.name, drafts = store(WORDS + " chats") ?? { c1: store(WORDS) || "" };
/* target: the chosen part, on a screen of the board (f), on the one in use (live), or a part of the style guide (part). sent: the request
   the box is showing. kept: the note it just became. unheard: they tried to send, and Studio isn't there. chat: whom they're talking to now.
   words: what's typed for him and not sent yet, and every conversation keeps its own */
export const asking = { target: null, sent: "", kept: "", unheard: false, problem: "", chat: store("chat " + app.name) || "c1", get words() { return wordsFor(asking.chat); } };
export const wordsFor = (chat) => drafts[chat] ?? "";
const hearers = new Set();
export const onAsk = (run) => hearers.add(run);
export const redrawAsk = () => hearers.forEach((run) => run());
export const write = (words, chat = asking.chat) => { drafts[chat] = words; store(WORDS + " chats", drafts); };
/** From now on they talk to this one. false when they did already */
export function turnTo(chat) { if (asking.chat === chat || !room.chats.some((c) => c.id === chat)) return false; asking.chat = chat; asking.problem = ""; store("chat " + app.name, chat); return true; }

export async function send() {
  const { chat } = asking, words = asking.words.trim();
  if (midway() || !words) return;
  asking.problem = "";
  if (!here) { asking.unheard = true; return redrawAsk(); }
  const { f, live: _, rect: __, widest: ___, ...where } = asking.target ?? {};
  write(""); redrawAsk();
  const answer = await post("ask", { words, where, look: changes(), chat });
  if (answer.error) { write(words, chat); asking.problem = answer.error; } else asking.sent = answer.id;
  redrawAsk();
}

/* Goes to where something was changed, and shows it for a moment */
export function see(item) {
  /* While he's at it, that's the screen he's on */
  const where = item.where.route || item.where.part || item.state !== "working" ? item.where : { route: screensOf(item)[0] };
  if (where.part) { showGuide(true); return choose(where.part, "", true); }
  if (!where.route) return;
  if (ui.open) { if (ui.open !== where.route) use(where.route, ui.openDevice); return void setTimeout(() => tell(live, { flash: where.path, zoom: 1 }), 350); }
  showGuide(false);
  const device = Object.keys(DEVICES).find((d) => DEVICES[d].name === where.device);
  if (device && ui.device !== "all" && ui.device !== device) setDevice(device);
  const f = frameOf(where.route, device) ?? frameOf(where.route);
  if (!f) return;
  if (!f.seen || cam.z < 0.25) fly(frameCam(f));
  let tries = 0;
  const flash = () => { if (f.state === "ready") setTimeout(() => tell(f.frame, { flash: where.path, zoom: cam.z }), 350); else if (tries++ < 40) setTimeout(flash, 100); };
  flash();
}
export const focusWords = (el) => $("textarea", el)?.focus({ preventScroll: true });
