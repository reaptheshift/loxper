#!/usr/bin/env node
// The Loxper game's server: turns docs/plan/ and git into /state.json and serves the game (/), plus the workflow's plan
// overview (/overview, from /docs.json). This file only reads; what the game saves and the agents it talks to are in
// game-server.mjs (/api/*). Node 20+, built-in modules only.
//
//   node app/server.mjs [--port 4173] [--root <repo root> | --example]
//
// People start it with `loxper game` or `npx loxper-game`; both call startServer().

import http from "node:http";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createGame } from "./game-server.mjs";
import { listSongs, musicFolder, sendSong } from "./game-music.mjs";
import { agentsDirectoryOf, buildState, pathExists, runGit } from "./plan-state.mjs";
import { overviewHeaders, readOverviewDocs } from "./plan/overview-docs.mjs";

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
// The workflow's own files: the overview page and the sample plan. A copy: `pnpm sync` brings it up to date.
const PLAN_DIR = path.join(APP_DIR, "plan");

const PAGES = {
  "/": "world.html",
  "/world": "world.html",
  "/world.html": "world.html",
  "/overview": "overview.html",
  "/overview.html": "overview.html",
};
// The pages' own modules and styles: a plain name with .js or .css (never .mjs), next to this file or in plan/.
const MODULE_PATTERN = /^\/(?:plan\/)?([a-z0-9-]+\.(?:js|css))$/;
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8" };

async function findFile(pathname) {
  const name = PAGES[pathname] ?? pathname.match(MODULE_PATTERN)?.[1];
  if (!name) return null;
  for (const folder of [APP_DIR, PLAN_DIR]) if (await pathExists(path.join(folder, name))) return { name, file: path.join(folder, name) };
  return null;
}

// ---------------------------------------------------------------- arguments

const USAGE = `The Loxper game: your project as a city, with the crew at work in it.

  loxper-game [directory]          play the Loxper project in this folder (or the one it's inside of)
  loxper-game --example            play the sample project
  loxper-game blueprint <command>  the project's big build: guide, check, preview, list, random

  --port <number>   the first port to try (4173)
  --root <folder>   exactly this project, without looking for one
  --json            print the links as one line of JSON (for other programs)`;

class UsageError extends Error {}

function parseArguments(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { port: { type: "string", default: "4173" }, root: { type: "string" }, example: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } },
    });
  } catch (error) {
    throw new UsageError(error.message.split("\n")[0]);
  }
  const { values, positionals } = parsed;
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UsageError("--port needs a number between 1 and 65535");
  if (positionals.length > 1) throw new UsageError(`one folder at a time (got ${positionals.join(", ")})`);
  return { ...values, port, directory: positionals[0] };
}

// The Loxper project a folder is in: the folder itself, or the nearest one above it.
async function projectAround(directory) {
  for (let at = path.resolve(directory); ; at = path.dirname(at)) {
    if (await pathExists(path.join(at, ".loxper", "manifest.json"))) return at;
    if (path.dirname(at) === at) return null;
  }
}

// ---------------------------------------------------------------- http

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin" });
  response.end(JSON.stringify(body, null, 2));
}

// What each page may load and ask. The game can start agents: it runs only the scripts in this folder, and no page may
// show it in a frame and trick the owner into clicking there (VS Code's own browser is a frame too, and stays allowed).
// The overview takes libraries from a CDN, so it can't reach the game's side of the server at all.
const FRAMES = "frame-ancestors vscode-webview: vscode-file:";
function pageHeaders(fileName, port) {
  if (fileName === "overview.html") return overviewHeaders(port);
  if (fileName !== "world.html") return {};
  return {
    "content-security-policy": `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; ${FRAMES}`,
    "cross-origin-opener-policy": "noopener-allow-popups",
    "referrer-policy": "no-referrer",
  };
}

function createRequestHandler(root, example, game) {
  return async function handleRequest(request, response) {
    let pathname = "/";
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      pathname = url.pathname;
      if (await game.handle(request, response, url)) return;
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { allow: "GET, HEAD" });
        response.end();
        return;
      }
      // A foreign name that points to this computer must not read the plan.
      if (pathname.endsWith(".json") && !(game.isOurHost(request) && game.isOwnPage(request))) {
        sendJson(response, 403, { error: "This server only answers its own address." });
        return;
      }
      if (pathname === "/state.json") {
        sendJson(response, 200, await buildState(root, { example, savedCrew: await game.savedCrew() }));
        return;
      }
      if (pathname === "/docs.json") {
        sendJson(response, 200, { ...(await readOverviewDocs(root)), game: true });
        return;
      }
      if (pathname === "/music.json") {
        sendJson(response, 200, { songs: await listSongs(), folder: musicFolder().replace(os.homedir(), "~") });
        return;
      }
      const songMatch = pathname.match(/^\/music\/([a-z0-9.-]+)$/);
      if (songMatch && game.isOurHost(request) && game.isOwnPage(request) && (await sendSong(request, response, songMatch[1]))) return;
      const found = await findFile(pathname);
      if (found) {
        if (found.name === "world.html" && game.isOwnPage(request)) game.warmUp(); // looks for the agents' tools while the page loads
        const body = await readFile(found.file);
        response.writeHead(200, { "content-type": TYPES[found.name.split(".").at(-1)], "cache-control": "no-store", "x-content-type-options": "nosniff", ...pageHeaders(found.name, request.socket.localPort) });
        response.end(request.method === "HEAD" ? undefined : body);
        return;
      }
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
    } catch (error) {
      if (error.code === "ERR_INVALID_URL") {
        sendJson(response, 400, { error: "That isn't an address." });
        return;
      }
      console.error(`loxper-game: ${pathname} failed:`, error);
      if (response.headersSent) response.end();
      else sendJson(response, 500, { error: error.message });
    }
  };
}

// Tries the requested port, then the next ones, on 127.0.0.1 only.
// Windows keeps whole blocks of ports for itself and refuses them (EACCES): then it's a long step, out of the block.
export function listenOnFreePort(server, firstPort, attempts = 30) {
  return new Promise((resolve, reject) => {
    let port = firstPort;
    let left = attempts;
    function handleListenError(error) {
      const step = error.code === "EADDRINUSE" ? 1 : error.code === "EACCES" && port > 1023 ? 100 : 0;
      if (step && left > 0 && port + step <= 65535) {
        left -= 1;
        port += step;
        tryListen();
      } else reject(error);
    }
    function tryListen() {
      server.once("error", handleListenError);
      server.listen(port, "127.0.0.1", () => {
        server.off("error", handleListenError);
        resolve(port);
      });
    }
    tryListen();
  });
}

// Starts the game for a project (or the sample one in plan/example/) and says where it is. The key lets this computer's owner,
// and nobody else on it, save the game and write to the agents; the page keeps it.
export async function startServer({ root, example = false, port: firstPort = 4173 } = {}) {
  const folder = example ? path.join(PLAN_DIR, "example") : root;
  const game = createGame({
    root: folder,
    example,
    agentsDirectory: agentsDirectoryOf(folder, example),
    toolDirectory: APP_DIR,
    port: () => server.address()?.port,
    readState: () => buildState(folder, { example }),
    firstCommit: async () => (example ? null : (await runGit(folder, ["rev-list", "--max-parents=0", "HEAD"])).trim().split("\n").at(-1) || null),
  });
  const server = http.createServer(createRequestHandler(folder, example, game));
  const port = await listenOnFreePort(server, firstPort);

  // The agents go with the server, however it ends.
  function shutDown() {
    void Promise.all([game.close(), new Promise((resolve) => server.close(resolve))]).then(() => process.exit(0));
    setTimeout(() => process.exit(0), 500);
  }
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, shutDown);
  process.on("exit", () => game.close({ now: true }));

  const address = `http://127.0.0.1:${port}`;
  return { game: `${address}/#k=${await game.key()}`, overview: `${address}/overview` };
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArguments(argv);
  if (options.help) return void console.log(USAGE);
  const asked = path.resolve(options.root ?? options.directory ?? ".");
  if (!(await pathExists(asked))) throw new UsageError(`there's no folder ${asked}`);
  const root = options.example ? null : options.root ? asked : await projectAround(asked);
  const links = await startServer({ root, example: !root, port: options.port });
  if (options.json) return void console.log(JSON.stringify({ ...links, root, pid: process.pid }));
  if (!root && !options.example) console.log("Loxper: there's no Loxper project in this folder, so this is the sample one.");
  console.log(`Loxper: the game: ${links.game}`);
  console.log(`Loxper: the plan overview: ${links.overview}`);
  console.log(`Loxper: Ctrl+C stops it (or: kill ${process.pid}). The game's link holds your key, so don't share it.`);
}

export function fail(error) {
  console.error("loxper-game:", error instanceof UsageError ? `${error.message}\n\n${USAGE}` : error);
  process.exit(error instanceof UsageError ? 2 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(fail);
