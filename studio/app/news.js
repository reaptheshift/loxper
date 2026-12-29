/* The band at the bottom: that Bojan is still drawing, and what came out of a press that needs an answer. An answer stays for ten seconds and
   comes before the drawing */
import { $, appear, esc } from "./dom.js";
import { robot } from "./crew.js";
import { room } from "./room.js";
import { DESIGNER, screens } from "./state.js";

const band = $(".news"); let answer = null, over = 0, drawn = "";
export function drawNews() {
  const works = !answer && room.drawing, [title, words] = answer ? [answer.title ?? "", answer.bad ?? answer.words] : works ? [`${DESIGNER} is still drawing.`, room.coming.length ? `${screens.length - room.coming.length} of ${screens.length} screens are here. The others come up by themselves.` : "New screens come up here by themselves."] : ["", ""];
  const html = words ? `${robot("bojan", works ? ["work", "work2"] : ["rest", "blink"])}<p>${title ? `<b>${esc(title)}</b> ` : ""}${esc(words)}</p>` : "";
  if (html === drawn) return;
  drawn = band.innerHTML = html; band.hidden = !html; band.className = `news ${works ? "paints" : "blinks"}`;
  if (html) appear(band, { transform: "translateY(8px)" });
}
/** { title, words } or { bad: "why it didn't work" } */
export function tellThem(what) { answer = what; clearTimeout(over); over = setTimeout(() => { answer = null; drawNews(); }, 10000); drawNews(); }
