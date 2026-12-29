/* Studio's server. Only this computer can open it, and nothing leaves it. It serves Studio's page, the app's screens, and carries what the
   person asks for to the agent and its answer back */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { projectOf, readApp, STUDIO } from "./app-folder.mjs";
import { openHelper } from "./ask-ai.mjs";
import { bundle } from "./bundle.mjs";
import { openChanges } from "./changed.mjs";
import { comingIn, drawnIn } from "./coming.mjs";
import { confirmGuide } from "./confirm.mjs";
import { answer, bodyOf, bytesOf, dropKey, isAgent, json, openPages, send, sendFile, serve, TYPES, writeKey } from "./http.mjs";
import { addNote, answerNote, dropNote, NOTES_FILE, openNotes, readNotes } from "./notes.mjs";
import { LOOK_FILE, openRequests, readJson } from "./requests.mjs";
import { openVoice, TEN_MINUTES } from "./voice.mjs";

/* Where an address may lead: Studio's own page and shared modules, and in the app's folder only what a browser shows */
const PLACES = (folder) => [["/look/", path.join(STUDIO, "look"), [".mjs"]], ["/frame/", path.join(STUDIO, "frame"), [".html"]], ["/app/", folder, [".woff2", ".jpg", ".png", ".webp", ".svg"]], ["/", path.join(STUDIO, "app"), Object.keys(TYPES)]];

/* Between two files he thinks, and that can take a minute or two */
const STILL = 180000, QUIET = 600000, TYPED = /\.(tsx?|css|json)$/;
export async function startServer(folder, { port: asked = 0, quiet = false, agents = true } = {}) {
  const token = randomUUID();
  let built = new Map(), uses = [], problem = "", building = null;
  const helper = agents ? openHelper(projectOf(folder) ?? folder, () => tell()) : null, requests = openRequests(folder, (more) => tell(more?.changed ? { ...more, changed: changes.take() } : more), helper), changes = openChanges(folder), voice = openVoice(() => tell());
  /* Somebody writes in the folder and nobody asked for a change: Bojan is still drawing, and what's on the board isn't finished */
  let drew = 0, quietUntil = 0, settles = 0; const started = Date.now();
  const drawing = () => Date.now() - drew < STILL;
  const drawn = () => { if (Date.now() < quietUntil || requests.state().items.some((i) => i.state === "working")) return; drew = Date.now(); clearTimeout(settles); settles = setTimeout(() => tell(), STILL + 50); settles.unref(); };
  /* The screens a change is made on now: the one it was asked for, and every one whose file is written meanwhile. When nothing was heard of
     the agent for ten minutes, nobody is at it, and the screens are shown as they are */
  let coming = [], touched = { by: "", routes: new Set() }, fades = 0;
  const changing = () => requests.state().items.find((i) => i.state === "working");
  const touch = (name) => { const item = changing(); if (!item || !(fs.statSync(path.join(folder, name), { throwIfNoEntry: false })?.mtimeMs > item.began)) return; if (touched.by !== item.id) touched = { by: item.id, routes: new Set() }; touched.at = Date.now(); try { drawnIn(folder, readApp(folder), name).forEach((r) => touched.routes.add(r)); } catch { /* studio.json is being written */ } };
  const works = () => {
    const item = changing(), mine = touched.by === item?.id, left = item ? Math.max(item.heard ?? 0, mine ? touched.at : 0) + QUIET - Date.now() : 0;
    clearTimeout(fades); if (left <= 0) return [];
    fades = setTimeout(() => tell(), left + 50); fades.unref();
    return [...new Set([item.where.route, ...(mine ? touched.routes : [])])].filter(Boolean);
  };
  const state = (more) => ({ ...requests.state(), drawing: drawing(), coming, works: works(), talks: !!helper?.can(), problem, inProject: !!projectOf(folder), notes: readNotes(folder), voice: voice.state(), ...more });
  const pages = openPages(state), tell = pages.tell;

  /* A mistake in a file never empties the board: the last good version stays, and the page says what's wrong */
  const build = () => (building = (building ?? Promise.resolve()).then(async () => { try { const app = readApp(folder); changes.begins(); const made = await bundle(folder); ({ files: built, uses } = made); coming = comingIn(folder, app); changes.built(app, made); problem = ""; } catch (e) { problem = e.message; } }));
  await build();
  /* The look isn't kept in the browser, so everyone who opens this app's Studio sees the same one, also an agent */
  const lookFile = path.join(folder, LOOK_FILE), plain = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const kept = () => { const now = readJson(lookFile, {}); return { changed: plain(now?.changed) ?? {}, confirmed: plain(now?.confirmed) }; };
  const keep = (more) => { try { fs.writeFileSync(lookFile, JSON.stringify({ ...kept(), ...more }, null, 2) + "\n"); return { ok: true }; } catch (e) { return { error: `The look can't be kept: ${e.message}` }; } };
  let soon = 0;
  const watcher = fs.watch(folder, { recursive: true }, (_, name) => {
    if (name === NOTES_FILE) return void tell();
    if (!name || name === LOOK_FILE || /(^|[\\/])(\.|(ready|node_modules)([\\/]|$))/.test(name)) return;
    /* The system also tells about what happened just before we started, and about folders */
    if (TYPED.test(name) && fs.statSync(path.join(folder, name), { throwIfNoEntry: false })?.mtimeMs > started) { drawn(); touch(name); }
    clearTimeout(soon); soon = setTimeout(() => build().then(() => tell({ changed: changes.take() })), 120);
  });

  const agent = async (req, res, way) => {
    if (!isAgent(req, res, token)) return;
    if (way === "wait") {
      res.writeHead(200, { "content-type": "application/json" }); res.flushHeaders();
      const leave = requests.wait((item) => res.end(JSON.stringify(item)));
      return void req.on("close", leave);
    }
    const body = await bodyOf(req);
    if (way === "say") return answer(res, requests.say(body.id, body.words));
    if (way === "done") {
      await build();
      if (problem) return json(res, { error: `It isn't shown yet, there's a mistake in it:\n${problem}` }, 409);
      return answer(res, requests.done(body.id, body));
    }
    json(res, { error: "Not found" }, 404);
  };
  const page = async (req, res, way) => {
    if (way === "events" && req.method === "GET") return pages.add(req, res);
    if (way === "app" && req.method === "GET") return !built.size ? json(res, { error: problem }) : json(res, { app: readApp(folder), kept: kept(), uses, sample: folder === path.join(STUDIO, "sample") });
    if (req.method !== "POST") return json(res, { error: "Not from here" }, 403);
    if (way === "voice") return answer(res, await voice.write(await bytesOf(req, TEN_MINUTES)));
    const body = await bodyOf(req);
    if (way === "model") { voice.download(); return json(res, { ok: true }); }
    if (way === "speaking") return requests.state().items.some((i) => i.voice && ["asked", "working"].includes(i.state)) ? json(res, { ok: true }) : answer(res, requests.ask({ words: "I'd like to speak instead of typing.", voice: true, next: "See what's missing on this computer: loxper-studio ask voice. Say in the chat what would be installed and with which command, and install it only after a yes. Then: loxper-studio done <id> \"…\" --only-words" }));
    if (way === "look") return answer(res, plain(body.changed) ? keep({ changed: body.changed }) : { error: "There's no look in it" });
    if (way === "ask") return answer(res, requests.ask({ words: body.words, where: body.where, html: body.html, look: body.look }));
    if (way === "note") return answer(res, addNote(folder, readApp(folder), "owner", body));
    if (way === "noteDrop") return answer(res, dropNote(folder, body.id));
    if (way === "noteAnswer") return answer(res, noteAnswered(body));
    if (way === "undo") quietUntil = Date.now() + 3000;
    if (way === "undo") return answer(res, requests.undo(body.id));
    if (way === "cancel") return answer(res, requests.cancel(body.id));
    if (way === "confirm") {
      if (!plain(body.changed)) return answer(res, { error: "There's no look in it" });
      if (requests.state().items.some((i) => i.state === "working")) return answer(res, { error: "Wait until the change that's being made is finished." });
      if (coming.length) return answer(res, { error: coming.length === 1 ? "One screen isn't drawn yet. Confirm when it's here." : `${coming.length} screens aren't drawn yet. Confirm when they're all here.` });
      const done = await confirmGuide(folder, readApp(folder), body.changed, uses);
      if (done.error) return answer(res, done);
      const kept = keep({ changed: body.changed, confirmed: body.changed });
      requests.news({ confirmed: true, openNotes: openNotes(folder).length, next: "The owner confirmed the screens and the style guide. Read the notes (loxper-studio notes) and go on with the plan." });
      return answer(res, { ...done, ...kept });
    }
    json(res, { error: "Not found" }, 404);
  };
  /* "Not quite" is a correction, and the designer gets it as a request right away */
  const noteAnswered = ({ id, words, look }) => {
    const { note, ...result } = answerNote(folder, id, words);
    if (note?.answer) requests.ask({ now: true, words: `About your note “${note.words}”: ${note.answer}`, look, where: { route: note.route, screen: readApp(folder).flows.flatMap((f) => f.screens).find(([r]) => r === note.route)?.[1], device: "Desktop", name: note.name || "The whole screen", text: note.text, path: note.at } });
    return result;
  };
  const file = (req, res, name) => { const ready = built.get(name); ready ? send(req, res, path.extname(name), ready) : sendFile(req, res, name, PLACES(folder)); };

  const server = await serve({ agent, page, file }, asked);
  /* One that only takes pictures or checks doesn't answer the agent, and leaves the key of the one people look at alone */
  if (agents) writeKey(folder, { port: server.port, token });
  if (problem && !quiet) console.error(problem);
  const close = () => { clearTimeout(settles); clearTimeout(fades); helper?.close(); pages.close(); watcher.close(); server.close(); dropKey(folder); };
  return { port: server.port, close, address: server.address, problem: () => problem };
}
