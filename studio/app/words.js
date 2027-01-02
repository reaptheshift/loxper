/* The pieces that the panel and the box beside a part have in common: what it's about, the place to type, and what the designer says */
import { esc } from "./dom.js";
import { icon } from "./icons.js";
import { asking, wordsFor } from "./ask.js";
import { bojanOf, robot } from "./crew.js";
import { atWork, hisName, isBusy, numbered, room } from "./room.js";
import { DESIGNER } from "./state.js";
import { voiced } from "./voice.js";

export const LISTEN = "“Listen to the Studio.”";
export const UNHEARD = "Studio was closed, but your words are still here. Tell your agent in VS Code: “Open Loxper Studio.”";
export const about = (where) => (where?.name ? `<b>${esc(where.name)}${where.text ? ` “${esc(where.text)}”` : ""}</b><small>${esc(where.screen)}${where.device && where.device !== "Desktop" ? `, ${esc(where.device.toLowerCase())}` : ""}</small>` : "<b>The whole app</b>");
export function targetLine(closes = false) {
  const { target } = asking;
  return `<div class="to"><p>${about(target)}</p>${target && !target.part && !target.widest ? `<button type="button" data-do="wider" aria-label="Choose the bigger part around it" title="Choose the bigger part around it">${icon("wider")}</button>` : ""}${target ? `<button type="button" data-do="drop" aria-label="${closes ? "Close" : "Ask about the whole app instead"}">${icon("x")}</button>` : ""}</div>`;
}
/* Two ways to say it: as a note that stays for the plan, or to the designer, who changes it now */
const keepIt = (chat) => (asking.target?.route && chat === asking.chat ? `<button type="button" class="keep" data-do="keep" ${wordsFor(chat).trim() ? "" : "disabled"}>${icon("pin")}<span>Keep as a note</span></button>` : "");
/* place: which of the two it is, so what's said comes to the right one */
export const typing = (place, beside = "", chat = asking.chat) => `<textarea rows="3" data-place="${place}" aria-label="Ask ${DESIGNER}, or say what should change" placeholder="Ask me, or tell me what to change">${esc(wordsFor(chat))}</textarea><div class="row">${keepIt(chat) || beside}${voiced(place)}<button type="submit" class="send" aria-label="Ask ${DESIGNER}" title="Ask ${DESIGNER}" ${wordsFor(chat).trim() ? "" : "disabled"}>${icon("send")}</button></div>`;
export const DOTS = `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;
/* What the designer says about one request, and what can still be done with it */
/* Beside a part: which of them gets it */
export const whichBojan = () => (numbered() ? `<div class="which" role="group" aria-label="Who does it">${room.chats.map((c) => { const busy = !!atWork(c.id); return `<button type="button" data-do="turnTo:${c.id}" aria-pressed="${c.id === asking.chat}" class="${busy ? "paints" : ""}">${robot(bojanOf(c.place), busy ? ["work", "work2"] : ["rest"])}<span>${hisName(c.id)}</span>${busy ? `<span class="sr">, at work</span>` : ""}</button>`; }).join("")}</div>` : "");
export function answerTo(item, newest) {
  const later = `I draw it as soon as your agent is free. If nothing happens, tell it: ${LISTEN}`;
  const says = { heard: item.answer || (item.doing === "web" ? "Looking it up" : "Let me look"), asked: [item.said || (room.listening ? "" : "I have it."), room.listening ? "It's next in line." : later].filter(Boolean).join("\n\n"), working: item.now || "Working on it", undone: "Undone. It's as it was before." }[item.state] ?? item.answer ?? "";
  const undo = item.state === "done" && item.id === newest ? `<button type="button" data-do="undo:${item.id}">Undo</button>` : item.state === "asked" ? `<button type="button" data-do="cancel:${item.id}">Take it back</button>${canGo(item) ? `<button type="button" data-do="another:${item.id}">Another ${DESIGNER} does it now</button>` : ""}` : "";
  return { says, undo };
}
/* It waits only because this one is busy, and there's room for somebody else */
const canGo = (item) => !!atWork(item.chat) && !item.voice && (room.chats.length < 3 || room.chats.some((c) => !isBusy(c.id)));
/* What can be pressed only once there are words */
export const markWords = (el, chat = asking.chat) => { for (const b of el.querySelectorAll(".send, .keep")) b.disabled = !wordsFor(chat).trim(); };
/* Enter sends, Shift and Enter starts a new line */
export const isSend = (e) => e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.matches("textarea");
