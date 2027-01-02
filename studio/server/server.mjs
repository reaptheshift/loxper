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
import { openDesks } from "./desks.mjs";
import { openShots } from "./shots.mjs";
import { LOOK_FILE, openRequests, QUIET, readJson } from "./requests.mjs";
import { openVoice, TEN_MINUTES } from "./voice.mjs";

/* Where an address may lead: Studio's own page and shared modules, and in the app's folder only what a browser shows */
const PLACES = (folder) => [["/look/", path.join(STUDIO, "look"), [".mjs"]], ["/frame/", path.join(STUDIO, "frame"), [".html"]], ["/app/", folder, [".woff2", ".jpg", ".png", ".webp", ".svg"]], ["/", path.join(STUDIO, "app"), Object.keys(TYPES)]];

/* Between two files he thinks, and that can take a minute or two */
const STILL = 180000, VERSION = readJson(path.join(STUDIO, "package.json"), {}).version, TYPED = /\.(tsx?|css|json)$/;
export async function startServer(folder, { port: asked = 0, quiet = false, agents = true } = {}) {
  const token = randomUUID();
  let built = new Map(), uses = [], problem = "", building = null;
  const helper = agents ? openHelper(projectOf(folder) ?? folder, () => tell()) : null, desks = agents ? openDesks(folder, (id, name) => touch(id, name, desks.at(id))) : undefined, requests = openRequests(folder, (more) => tell(more?.changed ? { ...more, changed: changes.take() } : more), helper, { desks, builds: async (desk) => { readApp(desk); await bundle(desk); } }), changes = openChanges(folder), voice = openVoice(() => tell());
  /* Somebody writes in the folder and nobody asked for a change: Bojan is still drawing, and what's on the board isn't finished */
  let drew = 0, quietUntil = 0, settles = 0; const started = Date.now();
  const drawing = () => Date.now() - drew < STILL;
  const drawn = () => { if (Date.now() < quietUntil || requests.working().length) return; drew = Date.now(); clearTimeout(settles); settles = setTimeout(() => tell(), STILL + 50); settles.unref(); };
  /* The screens a change is made on now: the one it was asked for, and every one whose file is written meanwhile, at his desk or on the board. When
     nothing was heard of the agent for ten minutes, nobody is at it, and the screens are shown as they are */
  let coming = [], fades = 0; const touched = new Map();
  const textOf = (file) => { try { return fs.readFileSync(file, "utf8"); } catch { return undefined; } };
  const touch = (id, name, at = folder) => {
    name = name.split(path.sep).join("/"); if (!TYPED.test(name) || !requests.working().some((i) => i.id === id) || !requests.isWork(id, name, textOf(path.join(at, name)), at !== folder)) return;
    requests.alive(id); const mine = touched.get(id) ?? touched.set(id, new Set()).get(id), had = mine.size;
    try { drawnIn(at, readApp(at), name).forEach((r) => mine.add(r)); } catch { /* studio.json is being written */ } if (mine.size > had) tell();
  };
  /* Written right on the board, without a request: somebody asked in the terminal, or he's drawing. Whoever looks sees which screen it is, for as
     long as he may still be at it */
  const written = new Map(), WHILE = 30000; let ends = 0;
  const wrote = (name) => {
    if (Date.now() < quietUntil || requests.working().length) return;
    try { const had = written.size; for (const r of drawnIn(folder, readApp(folder), name.split(path.sep).join("/"))) written.set(r, Date.now()); if (written.size > had) tell(); } catch { /* studio.json is being written */ }
  };
  const writing = () => {
    const left = []; for (const [r, t] of written) if (Date.now() - t < WHILE) left.push(t); else written.delete(r);
    clearTimeout(ends); if (left.length) { ends = setTimeout(() => tell(), Math.min(...left) + WHILE - Date.now() + 50); ends.unref(); }
    return [...written.keys()];
  };
  /* Where everybody is: { today: "r7" } */
  const places = () => {
    const now = requests.working().filter((i) => i.heard + QUIET > Date.now()), at = {}; for (const id of touched.keys()) if (!now.some((i) => i.id === id)) touched.delete(id);
    clearTimeout(fades); if (!now.length) return at;
    fades = setTimeout(() => tell(), Math.min(...now.map((i) => i.heard + QUIET - Date.now())) + 50); fades.unref();
    for (const i of now) for (const route of [i.where.route, ...(touched.get(i.id) ?? [])]) if (route) at[route] ??= i.id;
    return at;
  };
  const state = (more) => ({ ...requests.state(), drawing: drawing(), writing: writing(), coming, ...((at) => ({ works: Object.keys(at), at }))(places()), talks: !!helper?.can(), problem, inProject: !!projectOf(folder), notes: readNotes(folder), voice: voice.state(), ...more });
  const pages = openPages(state), tell = pages.tell;
  /* The pictures the board shows from a distance. The look is read from where it's kept, so they're always of the one everybody sees */
  const shots = agents ? openShots(folder, { look: () => kept().changed, send: (what) => pages.send("shots", what) }) : null;

  /* A mistake in a file never empties the board: the last good version stays, and the page says what's wrong */
  const build = () => (building = (building ?? Promise.resolve()).then(async () => { try { const app = readApp(folder); changes.begins(); const made = await bundle(folder); ({ files: built, uses } = made); coming = comingIn(folder, app); changes.built(app, made); shots?.built(app, made, changes.prints()); problem = ""; } catch (e) { problem = e.message; } }));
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
    if (TYPED.test(name) && fs.statSync(path.join(folder, name), { throwIfNoEntry: false })?.mtimeMs > started) { const alone = requests.working().filter((i) => !touched.get(i.id)?.size || !desks?.has(i.id)); drawn(); wrote(name); for (const i of alone) touch(i.id, name); }
    clearTimeout(soon); soon = setTimeout(() => build().then(() => tell({ changed: changes.take() })), 120);
  });

  const agent = async (req, res, way) => {
    if (!isAgent(req, res, token)) return;
    if (way === "wait") {
      res.writeHead(200, { "content-type": "application/json" }); res.flushHeaders();
      const leave = requests.wait((item) => res.end(JSON.stringify(item)));
      return void req.on("close", leave);
    }
    if (way === "here") return json(res, { ok: true, version: VERSION });
    const body = await bodyOf(req);
    if (way === "say") return answer(res, requests.say(body.id, body.words));
    if (way === "done") {
      quietUntil = Date.now() + 3000; const came = await requests.land(body.id); if (came.error) return json(res, came, 409);
      quietUntil = Date.now() + 3000; await build();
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
    if (way === "look") { const did = plain(body.changed) ? keep({ changed: body.changed }) : { error: "There's no look in it" }; shots?.lookChanged(); return answer(res, did); }
    if (way === "shots") return json(res, shots?.ask(body) ?? { on: false });
    if (way === "ask") return answer(res, requests.ask({ words: body.words, where: body.where, html: body.html, look: body.look, chat: body.chat }));
    if (way === "chat") return answer(res, body.close ? requests.closeChat(body.close) : requests.openChat());
    if (way === "another") return answer(res, requests.toAnother(body.id));
    if (way === "note") return answer(res, addNote(folder, readApp(folder), "owner", body));
    if (way === "noteDrop") return answer(res, dropNote(folder, body.id));
    if (way === "noteAnswer") return answer(res, noteAnswered(body));
    if (way === "undo") {
      const fine = !problem, did = requests.undo(body.id); if (did.error) return answer(res, did);
      quietUntil = Date.now() + 3000; await build();
      if (fine && problem) { did.again(); await build(); return answer(res, { error: "A newer change needs this one. Undo that one first." }); }
      did.tells(); return json(res, { ok: true });
    }
    if (way === "cancel") return answer(res, requests.cancel(body.id));
    if (way === "confirm") {
      if (!plain(body.changed)) return answer(res, { error: "There's no look in it" });
      if (requests.working().length) return answer(res, { error: "Wait until the change that's being made is finished." });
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
  const file = (req, res, name) => { const ready = built.get(name) ?? shots?.file(name); ready ? send(req, res, path.extname(name), ready) : sendFile(req, res, name, PLACES(folder)); };

  const server = await serve({ agent, page, file }, asked);
  shots?.opened(server.address);
  /* One that only takes pictures or checks doesn't answer the agent, and leaves the key of the one people look at alone */
  if (agents) writeKey(folder, { port: server.port, token });
  if (problem && !quiet) console.error(problem);
  const close = () => { clearTimeout(settles); clearTimeout(fades); clearTimeout(ends); shots?.close(); helper?.close(); requests.close(); pages.close(); watcher.close(); server.close(); dropKey(folder); };
  return { port: server.port, close, address: server.address, problem: () => problem };
}
