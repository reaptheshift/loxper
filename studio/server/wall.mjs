/* What hangs on the plan wall: everything answered so far, the milestones with their objectives and tasks, and the design. It's read from the
   files the workflow writes (docs/plan/, docs/discovery/questions/, docs/design/), and nothing is written here */
import fs from "node:fs";
import path from "node:path";
import { IN_PROJECT } from "./app-folder.mjs";
import { cleanAnswer, FOLDER, isAnswered, readAnswers, readRound } from "./questions.mjs";
import { readJson } from "./requests.mjs";

const read = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } }, inside = (folder) => { try { return fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)); } catch { return []; } };
/* "# M02/O01 — Bookings" → "Bookings" */
const titleOf = (md, or) => (md.match(/^# (.+)$/m)?.[1] ?? or).replace(/^[MOT]\d+(?:\/O\d+)?\s*[—–:-]\s*/, "").trim();
/* "**Status:** 🔵 Approved · **Mode:** full" → "🔵 Approved" */
const field = (md, name) => md.split("\n").slice(0, 40).flatMap((l) => l.split(" · ")).map((s) => s.match(/^\s*\*\*([^*]+):\*\*\s*(.*)$/)).find((m) => m?.[1].toLowerCase() === name)?.[2].trim() ?? "";
const part = (md, name) => md.split(/^## /m).slice(1).find((s) => s.toLowerCase().startsWith(name))?.split("\n").slice(1).join("\n").trim() ?? "";
const plain = (md) => md.replace(/<!--[^]*?-->/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]{1,2}([^*_`]+)[*_`]{1,2}/g, "$1").trim();
const firstWords = (md) => { const all = plain(md).split(/\n\s*\n/)[0].replace(/\s+/g, " "); return /^<.*>$/.test(all) ? "" : all.slice(0, 600); };
const bullets = (md) => md.split("\n").map((l) => l.match(/^[-*] (?:\[[ x]\] )?(.+)$/i)?.[1]).filter(Boolean).map(plain);
const ids = (text, kind) => [...new Set(text.match(new RegExp(`\\b${kind}\\d{2,}\\b`, "g")) ?? [])];

const TASK = /^(T\d{3,})_(.+)\.(TODO|REVIEW|REWORK|QA|DONE|BLOCKED)\.md$/, NOW = { TODO: "todo", REVIEW: "work", REWORK: "work", QA: "built", DONE: "built", BLOCKED: "stuck" };
const tasksIn = (folder, objective = "") => inside(folder).map((f) => (f.isFile() ? f.name.match(TASK) : null)).filter(Boolean).map(([name, id, slug, status]) => {
  const md = read(path.join(folder, name));
  return { id, objective, state: NOW[status], title: titleOf(md, slug.replace(/-/g, " ")), say: firstWords(part(md, "goal") || part(md, "task") || part(md, "context")), after: ids(field(md, "depends on"), "T") };
});
/* What a milestone waits for is what somebody wants to know: can it be built now, and if not, why not */
function stateOf(status, tasks) {
  if (/done|🟢/i.test(status)) return "done";
  if (/verified|🟣/i.test(status) || (tasks.length && tasks.every((t) => t.state === "built"))) return "built";
  if (/approved|🔵/i.test(status)) return tasks.some((t) => t.state !== "todo") ? "work" : "ready";
  return tasks.length ? "yours" : "later";
}
function readPlan(project) {
  const folder = path.join(project, "docs", "plan"), md = read(path.join(folder, "PLAN.md"));
  if (!md) return null;
  const open = new Map(read(path.join(folder, "PREREQUISITES.md")).split(/^### /m).slice(1).map((s) => [s.match(/^P\d+/)?.[0], s]).filter(([id, s]) => id && /^- \[ \]/m.test(s) && !/started without/i.test(s))
    .map(([id, s]) => [id, { by: ids(s.match(/\*\*Needed by:\*\*(.*)/)?.[1] ?? "", "M"), name: s.split("\n")[0].replace(/^P\d+\s*[—–:-]\s*/, "").trim() }]));
  const milestones = inside(folder).filter((d) => d.isDirectory() && /^M\d+/.test(d.name)).map((d) => {
    const at = path.join(folder, d.name), own = read(path.join(at, "MILESTONE.md")), objectives = inside(at).filter((o) => o.isDirectory() && /^O\d+/.test(o.name)).map((o) => ({ id: o.name.match(/^O\d+/)[0], title: titleOf(read(path.join(at, o.name, "OBJECTIVE.md")), o.name.replace(/^O\d+_?/, "").replace(/-/g, " ")), folder: path.join(at, o.name) }));
    const tasks = [...objectives.flatMap((o) => tasksIn(o.folder, o.id)), ...tasksIn(at)];
    return { id: d.name.match(/^M\d+/)[0], title: titleOf(own, d.name.replace(/^M\d+_?/, "").replace(/-/g, " ")), say: firstWords(part(own, "goal")), has: bullets(part(own, "includes")), state: stateOf(field(own, "status"), tasks), after: ids(field(own, "depends on"), "M"), needs: ((asked) => [...open].filter(([p, { by }]) => asked.includes(p) || by.includes(d.name.match(/^M\d+/)[0])).map(([, { name }]) => name))(ids(part(own, "prerequisites"), "P")), objectives: objectives.map(({ id, title }) => ({ id, title })), tasks };
  });
  /* Approved, but it uses something that isn't there yet */
  const there = new Set(milestones.filter((m) => ["built", "done"].includes(m.state)).map((m) => m.id));
  for (const m of milestones) { m.waits = m.after.filter((id) => id !== m.id && !there.has(id)); if (m.state === "ready" && m.waits.length) m.state = "waits"; }
  return { title: titleOf(md, "").replace(/^Plan:\s*/i, ""), approved: /approved|🔵/i.test(field(md, "status")), milestones };
}

/** What a round or a question is about: "M02", "M02/O01", or "" for the idea itself. m02-o01.json says it in its name */
const about = (name) => name.match(/^m(\d{2,})(?:-o(\d{2,}))?(?!\d)/i)?.slice(1).map((n, i) => n && "MO"[i] + n).filter(Boolean).join("/") ?? "";
export const placeOf = (name, round) => ({ ...round, questions: round.questions.map((q) => ({ ...q, for: q.for || round.for || about(name) })) });
const said = (q, a) => [...(q.kind === "read" ? [] : q.options.filter((o) => a.picks?.includes(o.id)).map((o) => o.label)), a.words?.trim()].filter(Boolean).join(". ").slice(0, 1200);
const readRounds = (folder) => inside(folder).filter((f) => f.isFile() && /^[\w-]+\.json$/.test(f.name)).map((f) => ({ name: f.name.slice(0, -5), given: readJson(path.join(folder, f.name), null) })).filter((r) => r.given && !readRound(r.given).wrong.length).map(({ name, given }) => {
  const round = placeOf(name, readRound(given).round), { answers, sent } = readAnswers(folder, name);
  return { name, title: round.title, sent, questions: round.questions.map((q) => { const a = cleanAnswer(q, answers?.[q.id]); return { id: q.id, n: q.n, for: q.for, group: q.group, ask: q.ask, on: isAnswered(q, a), said: said(q, a), right: q.kind === "read" && !!a.picks?.length, unsure: !!a.unsure, ours: q.pick.length > 0 && !a.words && q.pick.join() === a.picks?.join() }; }) };
}).filter((r) => r.sent).sort((a, b) => a.sent.localeCompare(b.sent));

function readDesign(project) {
  const folder = path.join(project, IN_PROJECT), app = readJson(path.join(folder, "studio.json"), null), style = readJson(path.join(project, "docs", "design", "style.json"), {}) ?? {}, hex = (v) => /^#[0-9a-f]{6}$/i.test(v ?? "");
  const colors = ["primary", "background", "foreground", "secondary", "accent"].map((n) => style.colors?.[n]?.light ?? style.colors?.[n]).filter((v) => typeof v === "string" && hex(v)), look = { ...app?.look, ...readJson(path.join(folder, "look.json"), {})?.changed };
  /* It's another design when a file of it changed: then the picture on the wall is taken again */
  const now = app ? Math.max(0, ...inside(folder).filter((f) => f.isFile()).map((f) => fs.statSync(path.join(folder, f.name)).mtimeMs)) : 0;
  const flows = Array.isArray(app?.flows) ? app.flows : [];
  return { open: !!app, name: String(app?.name ?? ""), confirmed: !!style.confirmed, screens: flows.reduce((n, f) => n + (Array.isArray(f?.screens) ? f.screens.length : 0), 0), colors: colors.length ? colors : [look.color, look.second].filter(hex), now: Math.round(now) };
}

export function readWall(project) {
  return { plan: readPlan(project), rounds: readRounds(path.join(project, FOLDER)), design: readDesign(project), game: fs.existsSync(path.join(project, ".claude", "tooling", "game.mjs")) };
}
