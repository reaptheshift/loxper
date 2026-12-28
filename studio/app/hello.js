/* The way in, once: what we understood, then why we recommend this look, then the board. One robot leads each step. What it says is in
   studio.json (about); an app without it opens on the board at once */
import { $, $$, actions, appear, esc, store } from "./dom.js";
import { logo, robot } from "./crew.js";
import { signOf } from "./list.js";
import { app, frameAddress, redraw, screens, ui } from "./state.js";

const page = $(".hello"), { about } = app, others = () => $$("body > :not(.hello, script)");
const CLOSE = { sveta: [0, -1, 16, 31], bojan: [0, 0, 19, 18] }, STRIP = { sveta: [2, 5, 12, 8], bojan: [1, 0, 15, 12] };
const figure = (who, poses) => `<figure class="close ${who}" aria-hidden="true"><span class="wide blinks">${robot(who, poses, CLOSE[who])}</span><span class="strip blinks">${robot(who, poses, STRIP[who])}</span></figure>`;
const words = (html) => `<header><span class="home">${logo()}<span>Studio</span></span></header><div class="words">${html}</div>`;

function first() {
  return `<div class="step">${words(`<h1 id="hello-title" tabindex="-1">Here's how we understood ${esc(app.name)}</h1><p class="lead">${esc(about.say)}</p>
    <ul class="people">${about.people.map((p) => `<li>${signOf(p)}<div><h2>${esc(p.name)}</h2><p>${esc(p.say)}</p></div></li>`).join("")}</ul>
    <div class="do"><button type="button" class="main" data-do="hello:2">Show me the look</button></div>`)}${figure("sveta", ["rest", "blink", "look"])}</div>`;
}
function second() {
  return `<div class="step">${words(`<h1 id="hello-title" tabindex="-1">${about.given ? "Here's what we read from your design" : "Here's what we recommend"}</h1><ul class="people why">${about.why.map(([name, say]) => `<li><div><h2>${esc(name)}</h2><p>${esc(say)}</p></div></li>`).join("")}</ul>
    <p class="lead">First you see the whole app: ${screens.length} screens, and all of them work. Then comes the style guide, with every part they're made of.</p>
    <div class="do"><button type="button" class="main" data-do="begin">See the whole app</button><button type="button" class="second" data-do="hello:1">Back</button></div>`)}
    <div class="peek" aria-hidden="true"><iframe tabindex="-1" title="" src="${frameAddress(about.show ?? app.home, "still=900&")}"></iframe></div></div>`;
}
const PEEK = 1180;
const sizePeek = () => { const peek = $(".peek", page); if (peek) $("iframe", peek).style.transform = `scale(${peek.clientWidth / PEEK})`; };
export function greet(step = 1) {
  page.hidden = false; others().forEach((el) => (el.inert = true));
  page.innerHTML = +step === 2 && about.why?.length ? second() : first();
  sizePeek(); appear($(".words", page), { transform: "translateY(10px)" }, 280); appear($(".close, .peek", page), { transform: "translateY(24px)" }, 280);
  $("#hello-title").focus();
}
export function begin() {
  store("hello " + app.name, true);
  page.hidden = true; page.innerHTML = ""; others().forEach((el) => (el.inert = false));
  redraw(); if (!ui.open) $(".view").focus({ preventScroll: true });
}
export const greets = () => !!about && !page.hidden, firstTime = () => !!about && !store("hello " + app.name);
Object.assign(actions, { hello: greet, begin });
addEventListener("resize", sizePeek);
