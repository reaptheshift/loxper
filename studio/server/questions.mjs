/* Planning's questions: how a round is written (the agent writes it), what's kept while somebody answers, and how the answers are saved.
   A round is a file in docs/discovery/questions/. QUESTIONS.md in Studio's folder has the format, `loxper-studio ask format` prints it */
import fs from "node:fs";
import path from "node:path";
import { STUDIO } from "./app-folder.mjs";
import { readJson } from "./requests.mjs";

export const FOLDER = path.join("docs", "discovery", "questions"), LETTERS = "abcdef";
/** The papers an answer about the whole app can be written on: the product (PRD), how it's built (Tech), what it remembers (DB), how it looks */
export const PAPERS = ["product", "tech", "data", "look"];
export const formatText = () => fs.readFileSync(path.join(STUDIO, "QUESTIONS.md"), "utf8").trim();
const KNOWN = { round: ["title", "say", "lang", "heading", "bank", "known", "save", "for", "questions"], question: ["id", "for", "paper", "short", "group", "ask", "say", "options", "pick", "why", "explain", "many", "example", "read"], option: ["label", "say", "words"], part: ["title", "text", "list"] };
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v), text = (v) => typeof v === "string" && v.trim() !== "", list = (v) => (Array.isArray(v) ? v : []);
const letters = (pick) => list(Array.isArray(pick) ? pick : pick ? [pick] : []);

/** The round with everything filled in that may be left out, and what's wrong with it, in words */
export function readRound(given) {
  const wrong = [], odd = (what, of, at) => Object.keys(of).filter((k) => !KNOWN[what].includes(k)).forEach((k) => wrong.push(`${at}“${k}” isn't part of the format`));
  if (!isObject(given)) return { wrong: ["it isn't a round: { \"title\": …, \"questions\": [ … ] }"] };
  odd("round", given, "");
  if (!text(given.title)) wrong.push("title is missing: what this round is about, in a few words");
  if (!list(given.questions).length) wrong.push("questions is empty");
  if (given.save !== undefined && !/^docs\/(?!.*\.\.)[\w./-]+\.md$/.test(given.save)) wrong.push("save has to be a .md file in docs/");
  const seen = new Set(), place = (v, at) => { if (v !== undefined && !/^M\d{2,}(\/O\d{2,})?$/.test(v)) wrong.push(at + "for is a milestone, or an objective in it: M02, M02/O01"); return v ?? ""; }, whole = place(given.for, "");
  const questions = list(given.questions).map((q, i) => {
    const at = `question ${i + 1}: `;
    if (!isObject(q)) { wrong.push(at + "it isn't an object"); return null; }
    odd("question", q, at);
    const id = String(q.id ?? i + 1), kind = q.read ? "read" : q.options ? "options" : "open", pick = letters(q.pick);
    if (!/^[\w-]{1,40}$/.test(id) || ["__proto__", "constructor", "prototype"].includes(id)) wrong.push(at + "its id can have letters, numbers and - only");
    if (seen.has(id)) wrong.push(`${at}the id “${id}” is there twice`); seen.add(id);
    if (!text(q.ask)) wrong.push(at + "ask is missing: the question itself");
    if (q.paper !== undefined && !PAPERS.includes(q.paper)) wrong.push(`${at}paper is one of: ${PAPERS.join(", ")}`);
    if (q.short !== undefined && (!text(q.short) || q.short.length > 40)) wrong.push(at + "short is its name on the board, at most 40 letters");
    const options = list(q.options).map((o, n) => { const one = isObject(o) ? o : { label: o }; odd("option", one, `${at}option ${LETTERS[n]}: `); if (!text(one.label)) wrong.push(`${at}option ${LETTERS[n]} has no label`); return { id: LETTERS[n], label: String(one.label ?? ""), say: one.say ?? "", words: one.words ?? "" }; });
    if (kind === "options") {
      if (options.length < 2 || options.length > LETTERS.length) wrong.push(`${at}it needs 2 to ${LETTERS.length} options`);
      if (pick.some((p) => !options.some((o) => o.id === p))) wrong.push(`${at}pick is a letter of one of its options`);
      if (pick.length > 1 && !q.many) wrong.push(`${at}more than one pick needs "many": true`);
      if (pick.length && !text(q.why)) wrong.push(at + "a pick needs why: the reason, from what they said");
      if (!text(q.explain)) wrong.push(at + "explain is missing: what it means and what it changes, for somebody who has never built an app");
    }
    const read = list(q.read).map((p) => { odd("part", p, at + "read: "); return { title: p.title ?? "", text: p.text ?? "", list: list(p.list) }; });
    return { id, n: i + 1, kind, for: place(q.for, at), paper: q.paper ?? "", short: q.short ?? "", group: q.group ?? "", ask: q.ask ?? "", say: q.say ?? "", options, pick, why: q.why ?? "", explain: q.explain ?? "", many: !!q.many, example: q.example ?? "", read };
  });
  return { wrong, round: { title: given.title ?? "", say: given.say ?? "", lang: given.lang ?? "en", heading: given.heading || given.title, bank: given.bank ?? "", known: list(given.known), for: whole, save: given.save ?? "", questions: questions.filter(Boolean) } };
}

const answersFile = (folder, name) => path.join(folder, name + ".answers.json");
/** What somebody has answered so far. It's written after every tap, so nothing is lost when a computer goes to sleep */
export const readAnswers = (folder, name) => ({ answers: {}, talk: [], sent: "", ...readJson(answersFile(folder, name), {}) });
export function keepAnswers(folder, name, kept) { const file = answersFile(folder, name); fs.writeFileSync(file + ".new", JSON.stringify(kept, null, 1) + "\n"); fs.renameSync(file + ".new", file); }

/** The round that's open now: the newest that wasn't sent yet, or the last one sent */
export function currentRound(folder) {
  const rounds = (fs.existsSync(folder) ? fs.readdirSync(folder) : []).filter((f) => /^[\w-]+\.json$/.test(f)).map((f) => ({ name: f.slice(0, -5), at: fs.statSync(path.join(folder, f)).mtimeMs }));
  const all = rounds.map((r) => ({ ...r, kept: readAnswers(folder, r.name) })).sort((a, b) => b.at - a.at);
  const open = all.find((r) => !r.kept.sent) ?? all.sort((a, b) => b.kept.sent.localeCompare(a.kept.sent))[0];
  if (!open) return null;
  let given;
  try { given = JSON.parse(fs.readFileSync(path.join(folder, open.name + ".json"), "utf8")); } catch (e) { return { name: open.name, kept: open.kept, wrong: [`it isn't valid JSON: ${e.message}`] }; }
  return { name: open.name, kept: open.kept, ...readRound(given) };
}

/** Only what belongs to the question is kept of what the page sends */
export function cleanAnswer(q, given) {
  const picks = (q.kind === "read" ? ["a"] : q.options.map((o) => o.id)).filter((id) => list(given?.picks).includes(id)), words = String(given?.words ?? "").slice(0, 20000);
  return { picks: q.many || picks.length < 2 ? picks : [picks[0]], words, own: q.kind !== "open" && !!given?.own, unsure: !!given?.unsure, taken: !!given?.taken && picks.length > 0 };
}
export const isAnswered = (q, a) => !!a && (a.unsure || (q.kind === "options" ? a.picks.length > 0 || (a.own && a.words.trim() !== "") : q.kind === "read" ? a.picks.length > 0 || a.words.trim() !== "" : a.words.trim() !== ""));

const quote = (words) => words.trim().split("\n").map((l) => `> ${l}`.trimEnd()).join("\n");
/** The answers as the workflow's other files read them (discovery-questions, "Saving answers"). Their words stay word for word */
export function asMarkdown(round, answers, date) {
  const taken = round.questions.filter((q) => answers[q.id]?.taken).map((q) => q.n), lines = [`# ${round.heading}`, "", [`_Captured: ${date}, in Studio_`, round.bank && `_Question bank: ${round.bank}_`].filter(Boolean).join(" · ")];
  if (round.known.length) lines.push(`_Already decided (not asked): ${round.known.join(", ")}_`);
  if (taken.length) lines.push(`_★ taken for all of these at once, without looking at each: ${taken.join(", ")}_`);
  let group = "";
  for (const q of round.questions) {
    const a = answers[q.id] ?? {};
    if (q.group && q.group !== group) lines.push("", `## ${(group = q.group)}`);
    lines.push("", `**${q.n}. ${q.ask}**`);
    if (q.kind === "options") for (const o of q.options) lines.push(`- (${o.id}) ${o.label}${q.pick.includes(o.id) ? " ★" : ""}${a.picks?.includes(o.id) ? " ← chosen" : ""}`);
    if (q.kind === "read") for (const p of q.read) lines.push(...[p.title && `- **${p.title}**${p.text ? `: ${p.text}` : ""}`, !p.title && p.text && `- ${p.text}`, ...p.list.map((l) => `  - ${l}`)].filter(Boolean));
    if (a.unsure) lines.push("← doesn't know yet");
    else if (q.kind === "read") lines.push(...(a.words?.trim() ? ["", "← corrected:", quote(a.words)] : ["", "← confirmed"]));
    else if (a.words?.trim()) lines.push(...(q.kind === "open" ? ["", quote(a.words)] : ["", a.picks?.length ? "← and in their words:" : "← custom:", quote(a.words)]));
  }
  return lines.join("\n") + "\n";
}
/** Writes the answers into the project. A file that's already there is never written over: the answers go to its end */
export function saveRound(project, name, round, answers, date) {
  const save = round.save || `docs/discovery/${name}.md`, file = path.join(project, ...save.split("/")), all = asMarkdown(round, answers, date);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8").trim()) fs.appendFileSync(file, "\n" + all); else fs.writeFileSync(file, all);
  return save;
}
/** What the agent gets back: short, because the whole round is in the file */
export const inShort = (round, answers) => Object.fromEntries(round.questions.map((q) => { const a = answers[q.id] ?? {}; return [q.id, a.unsure ? "doesn't know yet" : [a.picks?.length ? (q.kind === "read" ? "confirmed" : a.picks.map((p) => `${p}: ${q.options.find((o) => o.id === p).label}${q.pick.includes(p) ? " ★" : ""}`).join(" + ")) : "", a.words?.trim()].filter(Boolean).join(" · ")]; }));
