/* The few things every part of the page needs */
export const $ = (sel, el = document) => el.querySelector(sel), $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const calm = matchMedia("(prefers-reduced-motion: reduce)"), small = matchMedia("(max-width: 860px)");
export const FAST = "cubic-bezier(.22, 1, .36, 1)";

/* This browser remembers it. When it may not, the page works the same, it only forgets */
export const store = (key, value) => {
  const name = `studio ${key}`;
  try { return value === undefined ? JSON.parse(localStorage.getItem(name)) : localStorage.setItem(name, JSON.stringify(value)); } catch { return null; }
};
/* For people who hear the page instead of seeing it */
export const say = (text) => { $("#status").textContent = text; };
/* A soft way in for something that just appeared. Never for people who asked for less movement */
export const appear = (el, from, time = 180) => calm.matches ? undefined : el?.animate([{ opacity: 0, ...from }, { opacity: 1, transform: "none" }], { duration: time, easing: FAST });

/* Every button says what it does in data-do="name:detail", and the part that owns it signs up for the name here */
export const actions = {};
export const press = (what, el, e) => { const at = what.indexOf(":"); return actions[at < 0 ? what : what.slice(0, at)]?.(at < 0 ? "" : what.slice(at + 1), el, e); };
