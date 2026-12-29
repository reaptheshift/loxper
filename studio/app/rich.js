/* Words that come from an agent or from the project, as they are: addresses open beside this page, points become a list, and ** is bold.
   Everything else of it is only words */
import { esc } from "./dom.js";

export const linked = (text) => esc(text).replace(/https:\/\/[\w.-]*\w(?:\/[\w\-./?=%~+]*[\w\-/=%~+])?/g, (at) => `<a href="${at}" target="_blank" rel="noreferrer">${at.slice(8).replace(/\/$/, "")}</a>`);
export const rich = (text) => text.split(/\n+/).map((l) => l.trim()).filter(Boolean).reduce((all, l) => { const point = l.match(/^(?:[-*•]|\d+[.)])\s+(.+)/)?.[1], line = linked(point ?? l).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>"); if (point && all.at(-1)?.list) all.at(-1).list.push(line); else all.push(point ? { list: [line] } : { line }); return all; }, []).map((p) => (p.list ? `<ul class="has">${p.list.map((l) => `<li>${l}</li>`).join("")}</ul>` : `<p>${p.line}</p>`)).join("");
