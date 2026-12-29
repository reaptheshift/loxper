#!/usr/bin/env node
// The plan overview: a small local server that draws the plan's Markdown as one page, for the owner to review and
// approve. It only reads. Node 20+, built-in modules only.
//
//   node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root> | --example]

import http from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { overviewHeaders, readOverviewDocs } from "./overview-docs.mjs";

const TOOL_DIR = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8" };
/** The page and its own modules and styles: a plain name next to this file, never this server. */
const FILE_PATTERN = /^\/([a-z0-9-]+\.(?:js|css))$/;

const fail = (message) => {
  console.error(`plan-view: ${message}`);
  process.exit(2);
};

/** The project this tool is installed in: the nearest folder above the current one with a plan or Loxper in it. */
function projectAround(directory) {
  for (let at = path.resolve(directory); ; at = path.dirname(at)) {
    if (existsSync(path.join(at, ".loxper")) || existsSync(path.join(at, "docs", "plan"))) return at;
    if (path.dirname(at) === at) return path.resolve(directory);
  }
}

function send(request, response, status, type, body, headers = {}) {
  response.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers });
  response.end(request.method === "HEAD" ? undefined : body);
}

function requestHandler(root) {
  return async function handle(request, response) {
    const { localPort } = request.socket;
    const plain = "text/plain; charset=utf-8";
    try {
      if (request.method !== "GET" && request.method !== "HEAD") return send(request, response, 405, plain, "Only GET", { allow: "GET, HEAD" });
      const pathname = request.url.split("?")[0];
      if (pathname === "/docs.json") {
        // A foreign page, or a foreign name that points to this computer, must not read the plan.
        const ours = [`127.0.0.1:${localPort}`, `localhost:${localPort}`].includes(String(request.headers.host ?? "").toLowerCase());
        if (!ours || ![undefined, "same-origin", "none"].includes(request.headers["sec-fetch-site"])) return send(request, response, 403, plain, "This server only answers its own address.");
        return send(request, response, 200, "application/json; charset=utf-8", JSON.stringify(await readOverviewDocs(root), null, 2), { "cross-origin-resource-policy": "same-origin" });
      }
      const page = ["/", "/overview", "/overview.html"].includes(pathname);
      const name = page ? "overview.html" : pathname.match(FILE_PATTERN)?.[1];
      if (!name || !existsSync(path.join(TOOL_DIR, name))) return send(request, response, 404, plain, "Not found");
      return send(request, response, 200, TYPES[name.split(".").at(-1)], await readFile(path.join(TOOL_DIR, name)), page ? overviewHeaders(localPort) : {});
    } catch (error) {
      console.error("plan-view:", error);
      if (response.headersSent) response.end();
      else send(request, response, 500, plain, error.message);
    }
  };
}

/** Listens on the first free port from `port` on, on this computer only. Windows refuses whole blocks of ports (EACCES): then a long step. */
function listen(server, port, attempts = 30) {
  return new Promise((resolve, reject) => {
    server.once("error", (error) => {
      const step = error.code === "EADDRINUSE" ? 1 : error.code === "EACCES" && port > 1023 ? 100 : 0;
      if (step && attempts > 0 && port + step <= 65535) resolve(listen(server, port + step, attempts - 1));
      else reject(error);
    });
    server.listen(port, "127.0.0.1", () => {
      server.removeAllListeners("error");
      resolve(port);
    });
  });
}

let options;
try {
  options = parseArgs({ options: { port: { type: "string", default: "4173" }, root: { type: "string" }, example: { type: "boolean" }, help: { type: "boolean", short: "h" } } }).values;
} catch (error) {
  fail(error.message.split("\n")[0]);
}
if (options.help) {
  console.log("Usage: node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root> | --example]");
  process.exit(0);
}
const wanted = Number(options.port);
if (!Number.isInteger(wanted) || wanted < 1 || wanted > 65535) fail("--port needs a number between 1 and 65535");
const root = options.example ? path.join(TOOL_DIR, "example") : options.root ? path.resolve(options.root) : projectAround(".");
if (!existsSync(root)) fail(`there's no folder ${root}`);

const port = await listen(http.createServer(requestHandler(root)), wanted);
console.log(`Loxper: the plan overview: http://127.0.0.1:${port}/overview`);
console.log(`Loxper: Ctrl+C stops it (or: kill ${process.pid}).`);
