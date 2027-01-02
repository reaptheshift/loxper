/* What Studio's two servers have in common (the board in server.mjs, the questions in ask-server.mjs): who may talk to them, how a file
   goes out, and which port they take. Only this computer can open them, and nothing leaves it */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { readJson, roomOf } from "./requests.mjs";

export const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
const SAFE = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'self'; form-action 'none'" };

export const json = (res, body, code = 200) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
/** What went well, or why it didn't */
export const answer = (res, result) => json(res, result, result.error ? 409 : 200);
export const bytesOf = (req, most) => new Promise((ok, no) => { const parts = []; let size = 0; req.on("data", (c) => { size += c.length; if (size > most) { no(new Error("Too long")); req.destroy(); } else parts.push(c); }); req.on("end", () => ok(Buffer.concat(parts))); req.on("error", no); });
export const bodyOf = async (req) => JSON.parse((await bytesOf(req, 60000)).toString("utf8") || "{}");
export const send = (req, res, kind, bytes) => { res.writeHead(200, { "content-type": TYPES[kind], "cache-control": /js|css|html/.test(kind) ? "no-cache" : "max-age=3600", ...SAFE }); res.end(req.method === "HEAD" ? undefined : bytes); };
/** A file from the first place its address belongs to: [start of the address, folder, kinds of files it may give] */
export function sendFile(req, res, name, places) {
  const [at, root, kinds] = places.find(([start]) => name.startsWith(start)), found = path.join(root, path.normalize(name === "/" ? "index.html" : name.slice(at.length)));
  if (!found.startsWith(root + path.sep) || !kinds.includes(path.extname(found)) || !fs.existsSync(found) || !fs.realpathSync(found).startsWith(fs.realpathSync(root) + path.sep)) return json(res, { error: "Not found" }, 404);
  send(req, res, path.extname(found), fs.readFileSync(found));
}

/* Where the agent finds the server that's running for a folder, and the key that says it's the agent */
export const keyFile = (folder) => path.join(roomOf(folder), "key.json");
export const writeKey = (folder, key) => { fs.mkdirSync(roomOf(folder), { recursive: true, mode: 0o700 }); fs.writeFileSync(keyFile(folder), JSON.stringify({ ...key, pid: process.pid }), { mode: 0o600 }); };
export const dropKey = (folder) => { if (readJson(keyFile(folder), {}).pid === process.pid) fs.rmSync(keyFile(folder), { force: true }); };
export const isAgent = (req, res, token) => req.headers["x-studio-key"] === token || void json(res, { error: "Only the agent on this computer" }, 403);

/** Everyone who has the page open hears what's new at once */
export function openPages(state) {
  const pages = new Set(), alive = setInterval(() => { for (const p of pages) p.write(": here\n\n"); }, 20000); alive.unref();
  return {
    add(req, res) { res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" }); res.write(`data: ${JSON.stringify(state())}\n\n`); pages.add(res); req.on("close", () => pages.delete(res)); },
    tell(more) { const line = `data: ${JSON.stringify(state(more))}\n\n`; for (const page of pages) page.write(line); },
    /* Something of its own, that doesn't say again how everything stands */
    send(name, what) { const line = `event: ${name}\ndata: ${JSON.stringify(what)}\n\n`; for (const page of pages) page.write(line); },
    close: () => clearInterval(alive),
  };
}

/** routes: agent(req, res, way), page(req, res, way) and file(req, res, name). A page's request has to come from this very page:
    another site open in the same browser can't ask for anything */
export async function serve({ agent, page, file }, asked) {
  let port = 0;
  const server = http.createServer(async (req, res) => {
    const host = req.headers.host ?? "", mine = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!mine.includes(host)) return json(res, { error: "Not here" }, 403);
    try {
      const { pathname } = new URL(req.url, "http://" + host);
      if (pathname.startsWith("/agent/")) return await agent(req, res, pathname.slice(7));
      if (pathname.startsWith("/api/")) {
        if (req.method !== "GET" && (req.method !== "POST" || !mine.some((m) => req.headers.origin === "http://" + m))) return json(res, { error: "Not from here" }, 403);
        return await page(req, res, pathname.slice(5));
      }
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, { error: "No" }, 405);
      await file(req, res, decodeURIComponent(pathname));
    } catch (e) { if (!res.headersSent) json(res, { error: e.message || "That didn't work" }, 400); }
  });
  port = await listen(server, asked);
  return { port, address: `http://127.0.0.1:${port}/`, close() { server.closeAllConnections(); server.close(); } };
}
/* A port someone named has to be free. Otherwise the first free one from 4640 on. Windows refuses whole blocks of ports (EACCES): then a long step */
const listen = (server, asked, next = asked || 4640) => new Promise((ok, no) => {
  const failed = (e) => { server.off("listening", ready); const step = { EADDRINUSE: 1, EACCES: 100 }[e.code]; step && !asked && next + step < 65536 ? ok(listen(server, 0, next + step)) : no(e); }, ready = () => { server.off("error", failed); ok(server.address().port); };
  server.once("error", failed); server.once("listening", ready); server.listen(next, "127.0.0.1");
});
