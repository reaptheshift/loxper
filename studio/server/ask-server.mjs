/* Planning's questions as a page. One tab stays open for all rounds: the agent writes a round into docs/discovery/questions/, the person
   answers it here, and Studio saves the answers into the project. In between they can ask the agent about any question */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { STUDIO } from "./app-folder.mjs";
import { answer, bodyOf, bytesOf, dropKey, isAgent, json, openPages, sendFile, serve, TYPES, writeKey } from "./http.mjs";
import { cleanAnswer, currentRound, FOLDER, inShort, isAnswered, keepAnswers, saveRound } from "./questions.mjs";
import { openVoice } from "./voice.mjs";

const PLACES = [["/", path.join(STUDIO, "app"), Object.keys(TYPES)]], text = (v, n) => String(v ?? "").trim().slice(0, n), TEN_MINUTES = 20e6;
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
  const pages = openPages(() => state()), tell = () => pages.tell(), voice = openVoice(tell);
  const look = () => { now = currentRound(folder); if (now?.round && !now.wrong.length) shown = { name: now.name, round: now.round }; else if (shown && now?.name !== shown.name) shown = null; };
  look();
  const working = () => now?.kept.talk.find((t) => t.state === "working");
  const state = () => ({ name: shown?.name ?? "", round: shown?.round ?? null, answers: now?.kept.answers ?? {}, talk: now?.kept.talk ?? [], sent: !!now?.kept.sent, read: !!now?.kept.read, listening: waiting.length > 0 || !!working() || Date.now() - heard < 8000, doing, closed, voice: voice.state(), project: path.basename(path.resolve(project)) });
  const keep = () => { keepAnswers(folder, now.name, now.kept); tell(); };

  let soon = 0;
  const watcher = fs.watch(folder, (_, file) => {
    if (file && (!file.endsWith(".json") || file.endsWith(".answers.json"))) return;
    clearTimeout(soon); soon = setTimeout(() => { const before = now?.name; look(); if (now?.name !== before) doing = ""; tell(); hand(); }, 150);
  });

  /* What the agent gets next: a mistake in its file, then what somebody asks, then the answers */
  function next() {
    if (now?.wrong?.length) return { problem: `docs/discovery/questions/${now.name}.json isn't shown yet:\n${now.wrong.map((w) => "- " + w).join("\n")}` };
    const item = working() ?? now?.kept.talk.find((t) => t.state === "asked");
    if (item) { item.state = "working"; keep(); const q = now.round.questions.find((one) => one.id === item.question); return { id: item.id, about: item.voice ? "voice" : q ? `${q.n}. ${q.ask}` : "the whole round", words: item.words, next: item.voice ? "They want to speak their answers. See what's missing: loxper-studio ask voice" : "Answer it: loxper-studio ask done <id> \"…\". Then wait again." }; }
    if (now?.kept.sent && !now.kept.read) { now.kept.read = true; keep(); return { answered: now.name, file: now.kept.file, answers: inShort(shown.round, now.kept.answers), asked: now.kept.talk.filter((t) => t.answer && !t.voice).map((t) => `${t.question}: ${t.words}`), next: "Say what you're doing now (loxper-studio ask say \"…\"), write the next round, or end: loxper-studio ask close \"…\"." }; }
    return null;
  }
  const hand = () => { if (!waiting.length) return; const given = next(); if (given) { heard = Date.now(); waiting.shift()(given); tell(); setTimeout(tell, 8200).unref(); } };

  const agent = async (req, res, way) => {
    if (!isAgent(req, res, token)) return;
    if (way === "wait") {
      res.writeHead(200, { "content-type": "application/json" }); res.flushHeaders();
      const give = (item) => res.end(JSON.stringify(item));
      look(); waiting.push(give); tell(); hand();
      return void req.on("close", () => { if (waiting.includes(give)) heard = 0; waiting = waiting.filter((w) => w !== give); setTimeout(tell, 400).unref(); });
    }
    const body = await bodyOf(req);
    if (way === "here") return json(res, { ok: true });
    if (way === "say") { doing = text(body.words, 140); tell(); return json(res, { ok: true }); }
    if (way === "done") {
      const item = now?.kept.talk.find((t) => t.id === body.id && t.state === "working");
      if (!item) return answer(res, { error: "Nobody asked that, or it's answered already." });
      Object.assign(item, { state: "answered", answer: text(body.words, 4000) }); heard = Date.now(); keep(); setTimeout(tell, 8200).unref();
      return json(res, { ok: true });
    }
    if (way === "close") { closed = text(body.words, 600) || "That's all."; tell(); json(res, { ok: true }); return void setTimeout(close, 700); }
    json(res, { error: "Not found" }, 404);
  };
  /* While a round is shown, only that round takes answers: one that was sent is part of the project */
  const open = (name) => (now && shown && name === now.name && name === shown.name && !now.kept.sent ? shown.round : null);
  const page = async (req, res, way) => {
    if (way === "events" && req.method === "GET") return pages.add(req, res);
    if (req.method !== "POST") return json(res, { error: "Not from here" }, 403);
    if (way === "voice") {
      const wav = await bytesOf(req, TEN_MINUTES);
      return answer(res, await voice.write(wav, { latin: !/[\u0400-\u04ff]/.test(JSON.stringify(shown?.round ?? "")) }));
    }
    const body = await bodyOf(req);
    if (way === "model") { voice.download(); return json(res, { ok: true }); }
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
      now.kept.sent = at.toISOString(); doing = ""; keep(); hand();
      return json(res, { ok: true });
    }
    json(res, { error: "Not found" }, 404);
  };
  const file = (req, res, name) => sendFile(req, res, name === "/" ? "/questions.html" : name, PLACES);
  const server = await serve({ agent, page, file }, asked);
  writeKey(folder, { port: server.port, token });
  let over = false;
  const close = () => { if (over) return; over = true; pages.close(); watcher.close(); server.close(); dropKey(folder); onClosed(); };
  return { port: server.port, address: server.address, close, problem: () => now?.wrong?.join("\n") ?? "" };
}
