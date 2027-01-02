/* The small samples next to a choice are the app's own parts. One frame nobody sees draws them once (frame/guide/samples.tsx), and here each
   one stands in a shadow root: it wears the app's styles, and Studio's never reach it */
import { $$, esc } from "./dom.js";
import { KINDS } from "/look/look.mjs";
import { bitsCss } from "/look/parts.mjs";
import { valuesCss } from "/look/values.mjs";
import { app, frameAddress, hear, look, onLook } from "./state.js";
import { PREVIEW_CSS, PREVIEWS } from "./previews.js";

const parts = new CSSStyleSheet(), worn = new CSSStyleSheet(), own = new CSSStyleSheet(), everywhere = new CSSStyleSheet();
own.replaceSync(PREVIEW_CSS);
/* Letters and registered values only work when the whole page knows them, so these two kinds of rules go there */
document.adoptedStyleSheets = [...document.adoptedStyleSheets, everywhere];
async function readStyles() {
  const css = (await Promise.all(["fonts", "app"].map((name) => fetch(`/built/${name}.css`).then((r) => r.text())))).join("\n");
  everywhere.replaceSync((css.match(/@(font-face|property[^{]*)\s*\{[^}]*\}/g) ?? []).join("\n"));
  parts.replaceSync(css.replaceAll(":root", ".root"));
}
const wear = () => worn.replaceSync(valuesCss(app, look, ".root") + bitsCss(look));

let samples = {}, frame = null;
const waiting = new Set();
export const onSamples = (run) => waiting.add(run);
function askForSamples() {
  frame?.remove();
  frame = Object.assign(document.createElement("iframe"), { src: frameAddress("", `samples=1&v=${Date.now()}&`), tabIndex: -1, className: "unseen", title: "" });
  frame.setAttribute("aria-hidden", "true"); document.body.append(frame);
}
hear((m, from) => {
  if (!frame || from !== frame.contentWindow || !m.samples) return;
  samples = m.samples; frame.remove(); frame = null; waiting.forEach((run) => run());
});
export function renewSamples() { readStyles(); askForSamples(); }
renewSamples(); wear(); onLook(wear);

/* The place for one sample. size "wide" is for bars and lists, "large" for a drawing that fills it */
export const sampleBox = (part, key, value, size = "") => `<span class="pic" data-part-of="${esc(part)}" data-key="${esc(key)}" data-value="${esc(value)}" data-size="${esc(size)}"></span>`;
const ways = [...KINDS, ...(app.own ?? []).map((o) => o.key).filter(Boolean)];
export function fillSamples(root) {
  for (const box of $$(".pic", root)) {
    const { partOf, key, value, size } = box.dataset, html = samples[`${partOf}.${key}`] ?? samples[key] ?? PREVIEWS[key]?.(value, look) ?? "", shadow = box.shadowRoot ?? box.attachShadow({ mode: "open" });
    if (!shadow.adoptedStyleSheets.length) shadow.adoptedStyleSheets = [parts, worn, own];
    const all = { ...look, [key]: value };
    shadow.innerHTML = `<div class="root ${look.dark ? "dark" : ""} ${size === "large" ? "fill" : size}" inert ${ways.map((k) => `data-${k}="${esc(all[k])}"`).join(" ")}>${html}</div>`;
  }
}
