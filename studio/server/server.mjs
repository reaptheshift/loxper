/* Studio's server. Only this computer can open it, and nothing leaves it. It serves Studio's page, the app's screens, and carries what the
   person asks for to the agent and its answer back */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { projectOf, readApp, STUDIO } from "./app-folder.mjs";
import { bundle } from "./bundle.mjs";
import { confirmGuide } from "./confirm.mjs";
import { addNote, answerNote, dropNote, NOTES_FILE, openNotes, readNotes } from "./notes.mjs";
import { LOOK_FILE, openRequests, readJson, roomOf } from "./requests.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
const SAFE = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'self'; form-action 'none'" };
/* Where an address may lead: Studio's own page and shared modules, and in the app's folder only what a browser shows */
const PLACES = (folder) => [["/look/", path.join(STUDIO, "look"), [".mjs"]], ["/frame/", path.join(STUDIO, "frame"), [".html"]], ["/app/", folder, [".woff2", ".jpg", ".png", ".webp", ".svg"]], ["/", path.join(STUDIO, "app"), Object.keys(TYPES)]];

export const keyFile = (folder) => path.join(roomOf(folder), "key.json");
const json = (res, body, code = 200) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const bodyOf = (req) => new Promise((ok, no) => { let text = ""; req.setEncoding("utf8"); req.on("data", (c) => { text += c; if (text.length > 60000) { no(new Error("Too long")); req.destroy(); } }); req.on("end", () => { try { ok(JSON.parse(text || "{}")); } catch (e) { no(e); } }); req.on("error", no); });

export async function startServer(folder, { port: asked = 0, quiet = false, agents = true } = {}) {
  const pages = new Set(), token = randomUUID();
  let port = 0, built = new Map(), uses = [], problem = "", building = null;
  const requests = openRequests(folder, (more) => tell(more));
  const state = (more) => ({ ...requests.state(), problem, inProject: !!projectOf(folder), notes: readNotes(folder), ...more });
  const tell = (more) => { const line = `data: ${JSON.stringify(state(more))}\n\n`; for (const page of pages) page.write(line); };

  /* A mistake in a file never empties the board: the last good version stays, and the page says what's wrong */
  const build = () => (building = (building ?? Promise.resolve()).then(async () => { try { readApp(folder); ({ files: built, uses } = await bundle(folder)); problem = ""; } catch (e) { problem = e.message; } }));
  await build();
  /* The look isn't kept in the browser, so everyone who opens this app's Studio sees the same one, also an agent */
  const lookFile = path.join(folder, LOOK_FILE), plain = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const kept = () => { const now = readJson(lookFile, {}); return { changed: plain(now?.changed) ?? {}, confirmed: plain(now?.confirmed) }; };
  const keep = (more) => { try { fs.writeFileSync(lookFile, JSON.stringify({ ...kept(), ...more }, null, 2) + "\n"); return { ok: true }; } catch (e) { return { error: `The look can't be kept: ${e.message}` }; } };
  let soon = 0;
  const watcher = fs.watch(folder, { recursive: true }, (_, name) => {
    if (name === NOTES_FILE) return void tell();
    if (!name || name === LOOK_FILE || /(^|[\\/])(\.|ready[\\/]|node_modules[\\/])/.test(name)) return;
    clearTimeout(soon); soon = setTimeout(() => build().then(() => tell({ changed: true })), 120);
  });

  const agent = async (req, res, way) => {
    if (req.headers["x-studio-key"] !== token) return json(res, { error: "Only the agent on this computer" }, 403);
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
  const answer = (res, result) => json(res, result, result.error ? 409 : 200);
  const page = async (req, res, way, mine) => {
    if (way === "events" && req.method === "GET") { res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }); res.write(`data: ${JSON.stringify(state())}\n\n`); pages.add(res); return void req.on("close", () => pages.delete(res)); }
    if (way === "app" && req.method === "GET") return !built.size ? json(res, { error: problem }) : json(res, { app: readApp(folder), kept: kept(), uses, sample: folder === path.join(STUDIO, "sample") });
    /* Only this page may ask for something: another site open in the same browser can't */
    if (req.method !== "POST" || !mine.some((m) => req.headers.origin === "http://" + m)) return json(res, { error: "Not from here" }, 403);
    const body = await bodyOf(req);
    if (way === "look") return answer(res, plain(body.changed) ? keep({ changed: body.changed }) : { error: "There's no look in it" });
    if (way === "ask") return answer(res, requests.ask(body));
    if (way === "note") return answer(res, addNote(folder, readApp(folder), "owner", body));
    if (way === "noteDrop") return answer(res, dropNote(folder, body.id));
    if (way === "noteAnswer") return answer(res, noteAnswered(body));
    if (way === "undo") return answer(res, requests.undo(body.id));
    if (way === "cancel") return answer(res, requests.cancel(body.id));
    if (way === "confirm") {
      if (!plain(body.changed)) return answer(res, { error: "There's no look in it" });
      if (requests.state().items.some((i) => i.state === "working")) return answer(res, { error: "Wait until the change that's being made is finished." });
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
    if (note?.answer) requests.ask({ words: `About your note “${note.words}”: ${note.answer}`, look, where: { route: note.route, screen: readApp(folder).flows.flatMap((f) => f.screens).find(([r]) => r === note.route)?.[1], device: "Desktop", name: note.name || "The whole screen", text: note.text, path: note.at } });
    return result;
  };
  const file = (req, res, name) => {
    const ready = built.get(name);
    if (ready) return send(req, res, path.extname(name), ready);
    const [at, root, kinds] = PLACES(folder).find(([start]) => name.startsWith(start)), found = path.join(root, path.normalize(name === "/" ? "index.html" : name.slice(at.length)));
    if (!found.startsWith(root + path.sep) || !kinds.includes(path.extname(found)) || !fs.existsSync(found) || !fs.realpathSync(found).startsWith(fs.realpathSync(root) + path.sep)) return json(res, { error: "Not found" }, 404);
    send(req, res, path.extname(found), fs.readFileSync(found));
  };
  const send = (req, res, kind, bytes) => { res.writeHead(200, { "content-type": TYPES[kind], "cache-control": /js|css|html/.test(kind) ? "no-cache" : "max-age=3600", ...SAFE }); res.end(req.method === "HEAD" ? undefined : bytes); };

  const server = http.createServer(async (req, res) => {
    const host = req.headers.host ?? "", mine = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!mine.includes(host)) return json(res, { error: "Not here" }, 403);
    try {
      const { pathname } = new URL(req.url, "http://" + host);
      if (pathname.startsWith("/agent/")) return await agent(req, res, pathname.slice(7));
      if (pathname.startsWith("/api/")) return await page(req, res, pathname.slice(5), mine);
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, { error: "No" }, 405);
      file(req, res, decodeURIComponent(pathname));
    } catch (e) { if (!res.headersSent) json(res, { error: e.message || "That didn't work" }, 400); }
  });
  port = await listen(server, asked);
  /* One that only takes pictures or checks doesn't answer the agent, and leaves the key of the one people look at alone */
  if (agents) fs.writeFileSync(keyFile(folder), JSON.stringify({ port, token, pid: process.pid }), { mode: 0o600 });
  const alive = setInterval(() => { for (const p of pages) p.write(": here\n\n"); }, 20000); alive.unref();
  if (problem && !quiet) console.error(problem);
  const close = () => { clearInterval(alive); watcher.close(); server.closeAllConnections(); server.close(); if (readJson(keyFile(folder), {}).pid === process.pid) fs.rmSync(keyFile(folder), { force: true }); };
  return { port, close, address: `http://127.0.0.1:${port}/`, problem: () => problem };
}
/* A port someone named has to be free. Otherwise the first free one from 4640 on. Windows refuses whole blocks of ports (EACCES): then a long step */
const listen = (server, asked, next = asked || 4640) => new Promise((ok, no) => {
  const failed = (e) => { server.off("listening", ready); const step = { EADDRINUSE: 1, EACCES: 100 }[e.code]; step && !asked && next + step < 65536 ? ok(listen(server, 0, next + step)) : no(e); }, ready = () => { server.off("error", failed); ok(server.address().port); };
  server.once("error", failed); server.once("listening", ready); server.listen(next, "127.0.0.1");
});
