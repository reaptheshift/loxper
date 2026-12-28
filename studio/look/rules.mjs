/* The rules an agent reads before it builds any screen. The style guide shows them, people add their own and take away what doesn't fit,
   and confirming writes them down. An app brings its own in studio.json (rules), and one with the same id replaces ours */
const RULES = [
  { id: "parts", kind: "always", rule: "Build every screen from the parts in this style guide", why: "If one is missing, it's made from these, and the owner says yes before it stays." },
  { id: "names", kind: "always", rule: "Use colors, sizes and corners by their names", why: "A number written inside a screen is a mistake, even when it's the right number." },
  { id: "one", kind: "always", rule: "One main button on a screen", why: "Everything else is a quiet button or a link." },
  { id: "states", kind: "always", rule: "Draw the empty, the waiting and the failed screen too", why: "Each says what happened and what comes next." },
  { id: "waits", kind: "always", rule: "While content loads, gray shapes stand exactly where it will be", why: "After 0.3 seconds, never sooner, and never for what was already seen. A pressed button shows at once that it works." },
  { id: "new", kind: "never", rule: "No new colors, letters, sizes, corners or shadows", why: "Not even a slightly lighter blue." },
  { id: "dividers", kind: "never", rule: "No dividers", why: (look) => { const lined = [look.table === "lines" && "tables", look.faq === "lines" && "the accordion"].filter(Boolean); return `Empty space separates things.${lined.length ? ` Only ${lined.join(" and ")} ${lined.length === 1 && lined[0] !== "tables" ? "has" : "have"} lines.` : ""}`; } },
  { id: "effects", kind: "never", rule: "No gradients, glass, glow or shadows for decoration", why: (look) => `${["soft", "key"].includes(look.button) ? "Only the main button may have its shadow. " : ""}Everything ${["soft", "key"].includes(look.button) ? "else " : "here "}is flat.` },
  { id: "edges", kind: "never", rule: "No line around something that already has a color", why: "And no card inside a card." },
  { id: "icons", kind: "never", rule: "No icons just to fill a space, and no emoji", why: "An icon stands next to a word, or on a button everyone knows." },
  { id: "browser", kind: "never", rule: "Nothing the browser draws by itself", why: "Lists, checkboxes and date fields are always ours." },
  { id: "moves", kind: "never", rule: "Nothing moves on its own", why: (look) => `Things move when someone presses them${look.wait === "still" ? "" : ", and the gray shapes while something loads"}.` },
];
const listOf = (text) => { try { const list = JSON.parse(text || "[]"); return Array.isArray(list) ? list.filter((x) => typeof x === "string") : []; } catch { return []; } };
const textOf = (list) => (list.length ? JSON.stringify(list) : "");

/* Every rule there is for this app, also the ones somebody took away */
export function allRules(app, look) {
  const own = app.rules ?? [], ours = RULES.map((r) => own.find((o) => o.id === r.id) ?? r);
  return [...ours, ...own.filter((o) => !RULES.some((r) => r.id === o.id))].map((r) => ({ ...r, why: typeof r.why === "function" ? r.why(look) : (r.why ?? "") }));
}
export const rulesOf = (app, look) => { const off = listOf(look.norules); return allRules(app, look).filter((r) => !off.includes(r.id)); };
export const takenAway = (app, look) => { const off = listOf(look.norules); return allRules(app, look).filter((r) => off.includes(r.id)); };
export const withoutRule = (look, id) => textOf([...new Set([...listOf(look.norules), id])]), withRuleBack = (look, id) => textOf(listOf(look.norules).filter((x) => x !== id));
/* The person's own */
export const ownRules = (look) => listOf(look.rules);
export const withOwnRule = (look, text) => textOf([...listOf(look.rules), text]), withoutOwnRule = (look, i) => textOf(listOf(look.rules).filter((_, k) => k !== i));
