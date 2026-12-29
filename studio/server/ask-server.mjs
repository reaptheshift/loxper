/* Planning as a page: the questions, and the board beside them. One tab stays open for all rounds: the agent writes a round into docs/discovery/questions/, the person
   answers it here, and Studio saves the answers into the project. In between they can ask the agent about any question */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { STUDIO } from "./app-folder.mjs";
import { openBuild } from "./build.mjs";
import { answer, bodyOf, bytesOf, dropKey, isAgent, json, openPages, sendFile, serve, TYPES, writeKey } from "./http.mjs";
import { cleanAnswer, currentRound, FOLDER, inShort, isAnswered, keepAnswers, readAnswers, saveRound } from "./questions.mjs";
import { openPlaces } from "./places.mjs";
import { openVoice, TEN_MINUTES } from "./voice.mjs";
import { placeOf, readWall } from "./wall.mjs";

const PLACES = [["/", path.join(STUDIO, "app"), Object.keys(TYPES)]], text = (v, n) => String(v ?? "").trim().slice(0, n);
export const askFolder = (project) => path.join(path.resolve(project), FOLDER);
/** The browser people use every day */
export function openInBrowser(address) {
  const [program, ...args] = { darwin: ["open"], win32: ["rundll32", "url.dll,FileProtocolHandler"] }[process.platform] ?? ["xdg-open"];
  const child = spawn(program, [...args, address], { stdio: "ignore", detached: true }); child.on("error", () => {}); child.unref();
}

export async function startQuestions(project, { port: asked = 0, onClosed = () => {} } = {}) {
  const folder = askFolder(project), token = randomUUID();
  fs.mkdirSync(folder, { recursive: true });
  /* round: what's shown. A mistake in a file never empties the page: the last good version of it stays */
  let now = currentRound(folder), shown = null, doing = "", closed = "", waiting = [], heard = 0;
  /* There's something to look at: the plan is written, or the tasks are. Until then the page says what the agent is doing */
  let look = !!now?.kept.read;
  let wall = readWall(project), seen = JSON.stringify(wall), wallNow = 1;
  const places = openPlaces(project), pages = openPages(() => state()), tell = () => pages.tell(), voice = openVoice(tell), build = openBuild(project, folder, tell);
  const lookAtRounds = () => {
    const before = now; now = currentRound(folder);
    if (now?.round && !now.wrong.length) shown = { name: now.name, round: placeOf(now.name, now.round) }; else if (shown && now?.name !== shown.name) shown = null;
    /* What somebody wants changed belongs to the whole planning, so it goes along to the next round */
    const goes = before && now && before.name !== now.name ? before.kept.talk.filter((t) => t.change) : [];
    if (goes.length) { before.kept.talk = before.kept.talk.filter((t) => !t.change); keepAnswers(folder, before.name, before.kept); now.kept.talk.push(...goes); keepAnswers(folder, now.name, now.kept); }
  };
  /* The wall follows the project's files: a milestone hangs there as soon as it's written */
  const lookAtWall = () => { const fresh = readWall(project), text = JSON.stringify(fresh); if (text === seen) return false; [wall, seen] = [fresh, text]; wallNow++; return true; };
  lookAtRounds();
  const working = () => now?.kept.talk.find((t) => t.state === "working");
  const state = () => ({ name: shown?.name ?? "", round: shown?.round ?? null, answers: now?.kept.answers ?? {}, talk: now?.kept.talk ?? [], sent: !!now?.kept.sent, read: !!now?.kept.read, listening: waiting.length > 0 || !!working() || Date.now() - heard < 8000, doing, look, closed, wall: wallNow, voice: voice.state(), build: build.state(), project: path.basename(path.resolve(project)) });
  const keep = () => { keepAnswers(folder, now.name, now.kept); tell(); };

  let soon = 0;
  const watcher = fs.watch(folder, (_, file) => {
    if (file && (!file.endsWith(".json") || file.endsWith(".answers.json"))) return;
    clearTimeout(soon); soon = setTimeout(() => { const before = now?.name; lookAtRounds(); if (now?.name !== before) { doing = ""; look = false; } tell(); hand(); }, 150);
  });

  let later = 0;
  const wallWatcher = fs.watch(path.join(path.resolve(project), "docs"), { recursive: true }, (_, file) => { if (file && !/^(plan|design|constitution|discovery[\\/]questions)([\\/]|$)/.test(file)) return; clearTimeout(later); later = setTimeout(() => lookAtWall() && tell(), 250); });
  wallWatcher.on("error", () => {});
  /* Which task a robot has in its hands shows outside docs/, so while something is built we look again by ourselves */
  const again = setInterval(() => { if (build.state().is === "works" && lookAtWall()) tell(); }, 5000); again.unref();

  /* What the agent gets next: a mistake in its file, then what somebody asks, then the answers */
  function next() {
    if (now?.wrong?.length) return { problem: `docs/discovery/questions/${now.name}.json isn't shown yet:\n${now.wrong.map((w) => "- " + w).join("\n")}` };
    const item = working() ?? now?.kept.talk.find((t) => t.state === "asked");
    if (item) { item.state = "working"; keep(); const q = now.round?.questions.find((one) => one.id === item.question); if (item.change?.about) return { id: item.id, ...item.change, words: item.words, next: `${item.change.next} Then: loxper-studio ask done <id> "…", and wait again.` }; if (item.change) return { id: item.id, about: "an earlier answer", ...item.change, words: item.words, next: "They want this answer changed. Put it into its file under the old one, with the date, and correct what was built on it. An approved milestone stays as it is: say what it would take. Then: loxper-studio ask done <id> \"…\", and wait again." }; return { id: item.id, about: item.voice ? "voice" : q ? `${q.n}. ${q.ask}` : "the whole round", words: item.words, next: item.voice ? "They want to speak their answers. See what's missing: loxper-studio ask voice" : "Answer it: loxper-studio ask done <id> \"…\". Then wait again." }; }
    if (now?.kept.sent && !now.kept.read) { now.kept.read = true; keep(); return { answered: now.name, file: now.kept.file, answers: inShort(shown.round, now.kept.answers), asked: now.kept.talk.filter((t) => t.answer && !t.voice && !t.change).map((t) => `${t.question}: ${t.words}`), next: "Say what you're doing now (loxper-studio ask say \"…\"), write the next round, or end: loxper-studio ask close \"…\"." }; }
    return null;
  }
  const hand = () => { if (!waiting.length) return; const given = next(); if (given) { heard = Date.now(); waiting.shift()(given); tell(); setTimeout(tell, 8200).unref(); } };

  const agent = async (req, res, way) => {
    if (!isAgent(req, res, token)) return;
    if (way === "wait") {
      res.writeHead(200, { "content-type": "application/json" }); res.flushHeaders();
      const give = (item) => res.end(JSON.stringify(item));
      lookAtRounds(); waiting.push(give); tell(); hand();
      return void req.on("close", () => { if (waiting.includes(give)) heard = 0; waiting = waiting.filter((w) => w !== give); setTimeout(tell, 400).unref(); });
    }
    const body = await bodyOf(req);
    if (way === "here") return json(res, { ok: true });
    if (way === "say" || way === "show") { doing = text(body.words, way === "show" ? 300 : 140); look = way === "show"; tell(); return json(res, { ok: true }); }
    if (way === "done") {
      const item = now?.kept.talk.find((t) => t.id === body.id && t.state === "working");
      if (!item) return answer(res, { error: "Nobody asked that, or it's answered already." });
      Object.assign(item, { state: "answered", answer: text(body.words, 4000) }); heard = Date.now(); keep(); setTimeout(tell, 8200).unref();
      return json(res, { ok: true });
    }
    if (way === "close") { closed = text(body.words, 600) || "That's all."; tell(); json(res, { ok: true }); return void setTimeout(close, 700); }
    json(res, { error: "Not found" }, 404);
  };
  /* What they say about something that isn't an answer: a document or the list of milestones, a milestone, or a thing only they can do */
  const about = ({ doc, need, milestone }) => {
    const paper = wall.docs.find((d) => d.id === doc), n = wall.plan?.needs.find((one) => one.id === need), m = wall.plan?.milestones.find((one) => one.id === milestone);
    if (paper || (doc === "ms" && wall.plan)) return { key: `doc:${doc}`, change: { about: "the plan", file: paper?.file ?? "docs/plan/PLAN.md", next: "They read it and say what's wrong. Correct it there and everywhere it's repeated. An approved milestone stays as it is: say what the change would take." } };
    if (n) return { key: `need:${n.id}`, change: { about: "needed from them", item: `${n.id} ${n.name}`, file: "docs/plan/PREREQUISITES.md", next: `They say it's done. Don't take anybody's word for it: launch the \`prerequisite-verifier\` agent with “${n.id}”. It checks every step, writes what it found on the item, and ticks it only when all of it works. Tell them in plain words what works and what's still missing. A key or a password never goes through this page.` } };
    if (m) return { key: `m:${m.id}`, change: { about: m.id, milestone: m.title, next: m.state === "built" || m.state === "done" ? "They tried it and found this. Take it like anything they find on their tour (/qa)." : "It's about this milestone's tasks. Correct them, or say why they're right. Their yes to it is given in the chat, never here." } };
    return null;
  };
  /* While a round is shown, only that round takes answers: one that was sent is part of the project */
  const open = (name) => (now && shown && name === now.name && name === shown.name && !now.kept.sent ? shown.round : null);
  const page = async (req, res, way) => {
    if (way === "events" && req.method === "GET") return pages.add(req, res);
    if (way === "wall" && req.method === "GET") return json(res, wall);
    if (req.method !== "POST") return json(res, { error: "Not from here" }, 403);
    if (way === "voice") {
      const wav = await bytesOf(req, TEN_MINUTES);
      return answer(res, await voice.write(wav, { latin: !/[\u0400-\u04ff]/.test(JSON.stringify(shown?.round ?? "")) }));
    }
    const body = await bodyOf(req);
    if (way === "model") { voice.download(); return json(res, { ok: true }); }
    /* The build starts only here, after a press on the page, and only when nothing is in the way: not the plan's yes, not one thing they still have to do */
    if (way === "build") {
      lookAtWall(); const start = wall.plan?.start, w = start?.waits;
      if (!start) return answer(res, { error: "There's nothing to build." });
      if (w.plan || w.needs.length || w.tasks.length || w.yes.length) { tell(); return answer(res, { error: "Something is still in the way. It's on the list." }); }
      return answer(res, await build.start(start.run).catch((e) => ({ error: e.message })));
    }
    if (way === "attach") return answer(res, await build.open().catch((e) => ({ error: e.message })));
    if (way === "change") {
      const words = text(body.words, 2000), round = wall.rounds.find((r) => r.name === body.round), q = round?.questions.find((one) => one.id === body.question), other = about(body);
      if ((!q && !other) || !now) return answer(res, { error: "That isn't here any more." });
      if (!words) return answer(res, { error: "Nothing was written." });
      const id = "c" + Date.now().toString(36) + now.kept.talk.length;
      if (other) { now.kept.talk.push({ id, question: "", words, state: "asked", answer: "", ...other }); keep(); hand(); return json(res, { ok: true }); }
      now.kept.talk.push({ id, question: "", words, state: "asked", answer: "", change: { round: round.name, question: `${q.n}. ${q.ask}`, answered: q.right ? "confirmed" : q.unsure ? "doesn't know yet" : q.said, file: readAnswers(folder, round.name).file ?? "" }, key: `${round.name}/${q.id}` });
      keep(); hand(); return json(res, { ok: true });
    }
    const round = open(body.name);
    if (!round) return answer(res, { error: "These questions were sent already." });
    if (way === "answers") {
      for (const q of round.questions) if (body.answers && Object.hasOwn(body.answers, q.id)) now.kept.answers[q.id] = cleanAnswer(q, body.answers[q.id]);
      keep(); return json(res, { ok: true });
    }
    if (way === "ask") {
      const words = text(body.words, 2000), q = round.questions.find((one) => one.id === body.question);
      if (!words && !body.voice) return answer(res, { error: "Nothing was written." });
      if (body.voice && now.kept.talk.some((t) => t.voice && t.state !== "answered")) return json(res, { ok: true });
      now.kept.talk.push({ id: "t" + (now.kept.talk.length + 1), question: q?.id ?? "", words: words || "I'd like to speak my answers. Set it up on this computer, please.", voice: !!body.voice, state: "asked", answer: "" });
      keep(); hand(); return json(res, { ok: true });
    }
    if (way === "send") {
      const missing = round.questions.filter((q) => !isAnswered(q, now.kept.answers[q.id]));
      if (missing.length) return answer(res, { error: "Not everything is answered yet.", missing: missing.map((q) => q.id) });
      const at = new Date(), day = [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
      now.kept.file = saveRound(project, now.name, round, now.kept.answers, day);
      now.kept.sent = at.toISOString(); doing = ""; look = false; keepAnswers(folder, now.name, now.kept); lookAtWall(); tell(); hand();
      return json(res, { ok: true });
    }
    json(res, { error: "Not found" }, 404);
  };
  /* The doors on the board. Only a press on this page opens them */
  const file = async (req, res, name) => {
    if (name === "/design.png") {
      const at = req.headers["sec-fetch-site"] === "same-origin" && wall.design.open ? await places.picture(wall.design.now) : "";
      return at ? sendFile(req, res, "/" + path.basename(at), [["/", path.dirname(at), [".png"]]]) : json(res, { error: "Not found" }, 404);
    }
    if (name === "/design" || name === "/game") {
      if (req.headers["sec-fetch-site"] !== "same-origin") return json(res, { error: "Not from here" }, 403);
      const at = await places[name.slice(1)](); res.writeHead(302, { location: at, "cache-control": "no-store", "referrer-policy": "no-referrer" }); return void res.end();
    }
    sendFile(req, res, name === "/" ? "/questions.html" : name, PLACES);
  };
  const server = await serve({ agent, page, file }, asked);
  writeKey(folder, { port: server.port, token });
  let over = false;
  const close = () => { if (over) return; over = true; clearTimeout(later); clearInterval(again); pages.close(); watcher.close(); wallWatcher.close(); places.close(); build.close(); server.close(); dropKey(folder); onClosed(); };
  return { port: server.port, address: server.address, close, problem: () => now?.wrong?.join("\n") ?? "" };
}
