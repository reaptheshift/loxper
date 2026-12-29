/* What the board beside the questions shows: everything answered so far, the documents (PRD, Tech, DB), the milestones with their objectives and tasks, what's
   needed from the owner, and the design. It's read from the files the workflow writes (docs/constitution/, docs/plan/, docs/discovery/questions/,
   docs/design/), and nothing is written here */
import fs from "node:fs";
import path from "node:path";
import { IN_PROJECT } from "./app-folder.mjs";
import { comingIn } from "./coming.mjs";
import { cleanAnswer, FOLDER, isAnswered, readAnswers, readRound } from "./questions.mjs";
import { readJson } from "./requests.mjs";

const read = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return ""; } }, inside = (folder) => { try { return fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)); } catch { return []; } };
/* "# M02/O01 — Bookings" → "Bookings" */
const titleOf = (md, or) => (md.match(/^# (.+)$/m)?.[1] ?? or).replace(/^[MOT]\d+(?:\/O\d+)?\s*[—–:-]\s*/, "").trim();
/* "**Status:** 🔵 Approved · **Mode:** full" → "🔵 Approved" */
const field = (md, name) => md.split("\n").slice(0, 40).flatMap((l) => l.split(" · ")).map((s) => s.match(/^\s*\*\*([^*]+):\*\*\s*(.*)$/)).find((m) => m?.[1].toLowerCase() === name)?.[2].trim() ?? "";
const part = (md, name) => md.split(/^## /m).slice(1).find((s) => s.toLowerCase().startsWith(name))?.split("\n").slice(1).join("\n").trim() ?? "";
const plain = (md) => md.replace(/<!--[^]*?-->/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`{1,2}([^`]+)`{1,2}/g, "$1").replace(/\*{1,2}([^*]+)\*{1,2}/g, "$1").replace(/(?<![\w])_{1,2}([^_]+)_{1,2}(?!\w)/g, "$1").trim();
const firstWords = (md) => { const all = plain(md).split(/\n\s*\n/)[0].replace(/\s+/g, " "); return /^<.*>$/.test(all) ? "" : all.slice(0, 600); };
const bullets = (md) => md.split("\n").map((l) => l.match(/^[-*] (?:\[[ x]\] )?(.+)$/i)?.[1]).filter(Boolean).map(plain);
const ids = (text, kind) => [...new Set(text.match(new RegExp(`\\b${kind}\\d{2,}\\b`, "g")) ?? [])];

const TASK = /^(T\d{3,})_(.+)\.(TODO|REVIEW|REWORK|QA|DONE|BLOCKED)\.md$/, NOW = { TODO: "todo", REVIEW: "work", REWORK: "work", QA: "built", DONE: "built", BLOCKED: "stuck" };
const tasksIn = (folder, flying, objective = "") => inside(folder).map((f) => (f.isFile() ? f.name.match(TASK) : null)).filter(Boolean).map(([name, id, slug, status]) => {
  const md = read(path.join(folder, name));
  const proof = bullets(part(md, "acceptance criteria") || part(md, "done when")).map((l) => l.replace(/^AC\d+\s*[—–:-]\s*/, "").trim()).filter((l) => !isBlank(l) && l !== "...").slice(0, 8).map((l) => l.slice(0, 300));
  /* A robot has it now: every task is built in a copy of its own until it lands */
  const now = status === "TODO" && flying.has(id);
  return { id, objective, state: now ? "work" : NOW[status], is: now ? "now" : status.toLowerCase(), title: titleOf(md, slug.replace(/-/g, " ")), say: firstWords(part(md, "goal") || part(md, "task") || part(md, "context")), proof, after: ids(field(md, "depends on"), "T") };
});
/* What a milestone waits for is what somebody wants to know: can it be built now, and if not, why not */
function stateOf(status, tasks) {
  if (/done|🟢/i.test(status)) return "done";
  if (/verified|🟣/i.test(status) || (tasks.length && tasks.every((t) => t.state === "built"))) return "built";
  if (/approved|🔵/i.test(status)) return tasks.some((t) => t.state !== "todo") ? "work" : "ready";
  return tasks.length ? "yours" : "later";
}
/* What only the owner can do: an account, a key, a decision. "Started without" counts as settled. Every step can say what they see when it worked
   (→ you see: …), and "Checked" is what the agent that checks found, step by step: "2026-12-29 · 1 yes · 2 no: the key isn't in .env.local" */
const unfilled = (x) => /^(<[^>]*>|TBD|…)?\.?$/i.test(x.trim());
const stepOfNeed = (text, part = "") => { const [does, see = ""] = plain(text).replace(/\s+/g, " ").split(/\s*(?:→|->)\s*you(?:'ll|’ll)? see:\s*/i); return { text: does.trim(), see: unfilled(see) ? "" : see.trim(), part }; };
const numbered = (md) => md.split(/(?:^|\s)\d+\.\s+/).slice(1).filter((x) => !unfilled(x.split("→")[0]));
/* Longer than a few steps: the item has a guide of its own, in parts, and every part ends with what's there when it's done */
const guideSteps = (md) => plainer(md).split(/^## Part \d+\s*[—–:-]\s*/m).slice(1).flatMap((s) => {
  const own = s.split(/^## /m)[0], [title, ...rest] = own.split("\n"), body = rest.join("\n"), done = plain(body.match(/^\*\*Done when:\*\*(.*)$/m)?.[1] ?? "").trim(), steps = numbered("\n" + body.replace(/^\*\*(?:You'll see|You’ll see|Done when):\*\*.*$/gm, "")).map((x, i) => stepOfNeed(x, i ? "" : plain(title).trim()));
  if (steps.length && done && !isBlank(done)) steps.at(-1).see ||= done; return steps;
});
const checkedOf = (text) => { const [at, ...rest] = text.split(/\s+·\s+/); return /^\d{4}-\d\d-\d\d/.test(at ?? "") ? { at: at.slice(0, 16), steps: Object.fromEntries(rest.map((x) => x.match(/^(\d+)\s+(yes|no|you)\b[:,]?\s*([^]*)$/i)).filter(Boolean).map(([, n, is, why]) => [n, { is: is.toLowerCase(), say: why.trim().slice(0, 400) }])) } : null; };
const readNeeds = (md, guides) => plainer(md).split(/^### /m).slice(1).map((s) => {
  const [id] = s.match(/^P\d{2,}/) ?? [], own = s.split(/^## /m)[0], raw = (name) => own.match(new RegExp(`^- \\*\\*${name}:\\*\\*(.*(?:\\n(?:  .*|\\d+\\..*))*)`, "mi"))?.[1] ?? "", say = (name) => { const v = plain(raw(name)).replace(/\s*\n\s*/g, "\n"); return isBlank(v) ? "" : v; };
  if (!id || !/^- \[[ x]\]/im.test(own)) return null;
  const guide = raw("Steps").match(/\]\((?:\.\/)?guides\/([\w.-]+\.md)\)/)?.[1], goes = raw("Goes to"), long = guide ? guideSteps(read(path.join(guides, guide))) : [];
  return { id, name: own.split("\n")[0].replace(/^P\d+\s*[—–:-]\s*/, "").trim(), done: !/^- \[ \]/m.test(own) || /started without/i.test(own), by: ids(say("Needed by"), "M"), what: say("For").replace(/\s*\([^)]*\bTech\.md\b[^)]*\)/g, ""), who: say("Who"), cost: say("Plan and cost"), lead: /^none\b/i.test(say("Lead time")) ? "" : say("Lead time"),
    steps: long.length ? long : guide ? [] : numbered("\n" + raw("Steps")).map((x) => stepOfNeed(x)), names: [...new Set([...goes.matchAll(/`([A-Z][A-Z0-9_]{2,})`/g)].map((m) => m[1]))], where: goes.match(/\bin\s+`([^`]+)`/)?.[1] ?? "", checked: checkedOf(say("Checked")) };
}).filter(Boolean);
/* Can the build start, and if not, what's in the way. The whole project at once, unless the plan says one milestone after another */
function startOf(md, approved, needs, milestones) {
  const left = milestones.filter((m) => !["built", "done"].includes(m.state)); if (!left.length) return null;
  const single = /milestone by milestone/i.test(field(md, "build")), scope = single ? left.slice(0, 1) : left, built = new Set(milestones.flatMap((m) => m.tasks).filter((x) => x.state === "built").map((x) => x.id)), tasks = scope.flatMap((m) => m.tasks).filter((x) => x.state !== "built"), is = (state) => scope.filter((m) => m.state === state).map((m) => m.id);
  return { run: single ? scope[0].id : "all", milestones: scope.length, tasks: tasks.length, first: scope.filter((m) => !m.waits.length).flatMap((m) => m.tasks).filter((x) => x.state === "todo" && x.after.every((id) => built.has(id))).length,
    waits: { plan: !approved, needs: needs.filter((n) => !n.done && (!single || n.by.includes(scope[0].id))).map((n) => n.id), tasks: is("later"), yes: is("yours") } };
}

/* ---- The documents, in short parts somebody can read: words, lists, and tables as pairs. What only an agent needs stays in the file */
const plainer = (md) => md.replace(/<!--[^]*?-->/g, "").replace(/^[ \t]*```[^]*?^[ \t]*```$/gm, ""), isBlank = (v) => !v || /^(TBD|—|-|none yet)\.?$/i.test(v) || /<[^>]*[a-z][^>]*>/i.test(v);
const DOCS = [["prd", "PRD.md", null], ["tech", "Tech.md", /^(tech stack|where work runs|main flows|external services)/i], ["db", "DB.md", /^(tables$|core tables|rules )/i]], SKIPPED = /^(version|status)$/i;
function blocksOf(md) {
  const text = [], list = [], rows = []; let head = null;
  for (const l of md.split("\n")) {
    if (/^\s*\|/.test(l)) { const cells = l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => plain(c.replace(/\\\|/g, "|"))); if (cells.every((c) => /^:?-+:?$/.test(c))) continue; if (!head) { head = cells; continue; } const use = cells.filter((c, i) => i && !SKIPPED.test(head[i] ?? "") && !isBlank(c)); if (!isBlank(cells[0]) && use.length) rows.push([cells[0], ...use.slice(0, 2)]); continue; }
    head = null; const point = l.match(/^\s*(?:[-*]|\d+\.) (?:\[[ x]\] )?(.+)$/i)?.[1];
    if (point) { const p = plain(point); if (!isBlank(p)) list.push(p); } else if (l.startsWith(">")) continue; else text.push(l);
  }
  const words = plain(text.join("\n")).split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => !isBlank(p) && !/^(Status:|Live is in production\.)/.test(p));
  return { text: words.slice(0, 6).map((p) => p.slice(0, 900)), list: list.slice(0, 40).map((p) => p.slice(0, 400)), rows: rows.slice(0, 60) };
}
function readDocs(project) {
  return DOCS.map(([id, file, wanted]) => {
    const at = path.join(project, "docs", "constitution", file), md = plainer(read(at)); if (!md || /template/i.test(field(md, "status"))) return null;
    const all = md.split(/^#{2,3} /m).slice(1).map((s) => { const [title, ...rest] = s.split("\n"); return { title: plain(title).replace(/^\d+(\.\d+)*\.?\s*/, "").trim(), ...blocksOf(rest.join("\n")) }; }).filter((p) => p.text.length || p.list.length || p.rows.length);
    const some = wanted ? all.filter((p) => wanted.test(p.title)) : all, parts = some.length ? some : all;
    return parts.length ? { id, file: `docs/constitution/${file}`, now: Math.round(fs.statSync(at).mtimeMs), parts } : null;
  }).filter(Boolean);
}

function readPlan(project) {
  const folder = path.join(project, "docs", "plan"), md = read(path.join(folder, "PLAN.md"));
  if (!md) return null;
  const flying = new Set(inside(path.join(project, ".claude", "worktrees")).map((d) => d.name));
  const needs = readNeeds(read(path.join(folder, "PREREQUISITES.md")), path.join(folder, "guides"));
  const milestones = inside(folder).filter((d) => d.isDirectory() && /^M\d+/.test(d.name)).map((d) => {
    const at = path.join(folder, d.name), own = read(path.join(at, "MILESTONE.md")), objectives = inside(at).filter((o) => o.isDirectory() && /^O\d+/.test(o.name)).map((o) => ({ id: o.name.match(/^O\d+/)[0], title: titleOf(read(path.join(at, o.name, "OBJECTIVE.md")), o.name.replace(/^O\d+_?/, "").replace(/-/g, " ")), folder: path.join(at, o.name) }));
    const tasks = [...objectives.flatMap((o) => tasksIn(o.folder, flying, o.id)), ...tasksIn(at, flying)];
    return { id: d.name.match(/^M\d+/)[0], title: titleOf(own, d.name.replace(/^M\d+_?/, "").replace(/-/g, " ")), say: firstWords(part(own, "goal")), has: bullets(part(own, "includes")), state: stateOf(field(own, "status"), tasks), after: ids(field(own, "depends on"), "M"), asks: ids(part(own, "prerequisites"), "P"), objectives: objectives.map(({ id, title }) => ({ id, title })), tasks };
  });
  /* Which milestone waits for which thing is written on both sides: in the list, and in the milestone */
  for (const m of milestones) { for (const n of needs) if (m.asks.includes(n.id) && !n.by.includes(m.id)) n.by.push(m.id); delete m.asks; m.needs = needs.filter((n) => !n.done && n.by.includes(m.id)).map((n) => n.id); }
  /* Approved, but it uses something that isn't there yet */
  const there = new Set(milestones.filter((m) => ["built", "done"].includes(m.state)).map((m) => m.id));
  for (const m of milestones) { m.waits = m.after.filter((id) => id !== m.id && !there.has(id)); if (m.state === "ready" && m.waits.length) m.state = "waits"; }
  const approved = /approved|🔵/i.test(field(md, "status"));
  /* A yes that came before the screens stands on the status line until the plan follows them */
  return { title: titleOf(md, "").replace(/^Plan:\s*/i, ""), approved, yes: field(md, "yes"), needs, milestones, start: startOf(md, approved, needs, milestones) };
}

/** What a round or a question is about: "M02", "M02/O01", or "" for the idea itself. m02-o01.json says it in its name */
const about = (name) => name.match(/^m(\d{2,})(?:-o(\d{2,}))?(?!\d)/i)?.slice(1).map((n, i) => n && "MO"[i] + n).filter(Boolean).join("/") ?? "";
/* Which step of planning a round belongs to: the idea, how the whole app works, or a milestone */
const stepOf = (name, round) => (round.for || about(name) ? "build" : /^(start|intake|playback|shape|description)/i.test(name) ? "idea" : "rules");
/* Which paper an answer about the whole app is written on. The look has rounds of its own */
const paperOf = (name, q) => q.paper || (/^(brand|look)/i.test(name) ? "look" : "product");
export const placeOf = (name, round) => ({ ...round, step: stepOf(name, round), questions: round.questions.map((q) => ({ ...q, for: q.for || round.for || about(name), paper: paperOf(name, q) })) });
const said = (q, a) => [...(q.kind === "read" ? [] : q.options.filter((o) => a.picks?.includes(o.id)).map((o) => o.label)), a.words?.trim()].filter(Boolean).join(". ").slice(0, 1200);
const readRounds = (folder) => inside(folder).filter((f) => f.isFile() && /^[\w-]+\.json$/.test(f.name)).map((f) => ({ name: f.name.slice(0, -5), given: readJson(path.join(folder, f.name), null) })).filter((r) => r.given && !readRound(r.given).wrong.length).map(({ name, given }) => {
  const round = placeOf(name, readRound(given).round), { answers, sent } = readAnswers(folder, name);
  return { name, title: round.title, step: round.step, sent, questions: round.questions.map((q) => { const a = cleanAnswer(q, answers?.[q.id]); return { id: q.id, n: q.n, for: q.for, paper: q.paper, short: q.short, group: q.group, ask: q.ask, read: q.read, on: isAnswered(q, a), said: said(q, a), right: q.kind === "read" && !!a.picks?.length, unsure: !!a.unsure, ours: q.pick.length > 0 && !a.words && q.pick.join() === a.picks?.join() }; }) };
}).filter((r) => r.sent).sort((a, b) => a.sent.localeCompare(b.sent));

function readDesign(project) {
  const folder = path.join(project, IN_PROJECT), app = readJson(path.join(folder, "studio.json"), null), style = readJson(path.join(project, "docs", "design", "style.json"), {}) ?? {}, hex = (v) => /^#[0-9a-f]{6}$/i.test(v ?? "");
  const colors = ["primary", "background", "foreground", "secondary", "accent"].map((n) => style.colors?.[n]?.light ?? style.colors?.[n]).filter((v) => typeof v === "string" && hex(v)), look = { ...app?.look, ...readJson(path.join(folder, "look.json"), {})?.changed };
  /* It's another design when a file of it changed: then the picture on the board is taken again */
  const now = app ? Math.max(0, ...inside(folder).filter((f) => f.isFile()).map((f) => fs.statSync(path.join(folder, f.name)).mtimeMs)) : 0;
  const flows = Array.isArray(app?.flows) ? app.flows : [], begun = fs.existsSync(folder);
  /* Which ones only stand in for what's coming. While none do, nobody knows how far he is, and then the page doesn't say */
  let coming = []; try { coming = app ? comingIn(folder, app) : []; } catch { /* studio.json is being written */ }
  return { open: !!app, begun, coming: coming.length, since: begun ? Math.round(fs.statSync(folder).birthtimeMs) : 0, tried: fs.existsSync(path.join(folder, "look.json")), flows: flows.slice(0, 40).map((f) => ({ name: String(f?.name ?? ""), screens: (Array.isArray(f?.screens) ? f.screens : []).map((s) => String(s?.[1] ?? "")).filter(Boolean), coming: (Array.isArray(f?.screens) ? f.screens : []).filter((s) => coming.includes(s?.[0])).map((s) => String(s?.[1] ?? "")) })), name: String(app?.name ?? ""), confirmed: !!style.confirmed, screens: flows.reduce((n, f) => n + (Array.isArray(f?.screens) ? f.screens.length : 0), 0), colors: colors.length ? colors : [look.color, look.second].filter(hex), now: Math.round(now) };
}

export function readWall(project) {
  return { plan: readPlan(project), docs: readDocs(project), rounds: readRounds(path.join(project, FOLDER)), design: readDesign(project), game: fs.existsSync(path.join(project, ".claude", "tooling", "game.mjs")) };
}
